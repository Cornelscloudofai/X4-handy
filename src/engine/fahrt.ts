// Eine Fahrt durchrechnen: Wo gibt es die Ware, wer nimmt sie ab, was bleibt übrig, wie lange dauert es – und wie viele
// Fahrten lohnen sich, bis das Lager des Abnehmers voll ist? Grundlage für den Flugplan (ui/flugplan.ts) und die Geschäftsliste.
import { SECTOR_MAP, marketInfo } from '../data/sectors';
import { DOCK_TIME, SHIP_MAP, amDock } from '../data/ships';
import { UNTRADED_WARES, WARES } from '../data/wares';
import { wareBuyers, wareSellers } from './contracts';
import { REVERT_SECONDS, abfluss, factoryReserve, hasDockFor, ladungsFaktor, manufactured, marketPrice, npcMade, postShare, priceAt, roomAt, spendable, wareLimit } from './economy';
import { fieldLevel, inTransitForContract, marketEndpoint, mineRate, openContractAt, shipPlace, verarbeitet } from './fleet';
import { offen } from './guide';
import { intelAge, isLive, seenPrice, seenRoom, seenStock, wohlDa } from './intel';
import { flugzeit } from './flug';
import { endpointName, knownSectors, marketKey, sellableStock, stationById, travelDistance, type Place } from './logistics';
import { angemeldet, lohnendeMenge, vorgemerkt, type Lager } from './menge';
import { canMine } from './mineRights';
import { zulauf } from './nachschub';
import { exportShare, outputRate, selfShare } from './npcEconomy';
import { marketFactor } from './phenomena';
import { activeOpportunity, relationBonus, zuliefererRabatt } from './trading';
import { verbrauch as vonBewohnern } from './verbrauch';
import { verbaut } from './werften';
import type { Contract, GameState, NpcEco, Ship, TradeEndpoint } from './types';

/** Ort einer Fahrt als kurzer Schlüssel: Marktschlüssel (Handelsposten = Sektor, NPC-Station = Kennung) oder „st:“ + eigene Station */
export type Ort = string;

export const istEigen = (ort: Ort): boolean => ort.startsWith('st:');
export const ortZiel = (ort: Ort): TradeEndpoint => (istEigen(ort) ? { kind: 'station', id: ort.slice(3) } : marketEndpoint(ort));
export const zielOrt = (ep: TradeEndpoint): Ort => (ep.kind === 'station' ? 'st:' + ep.id : marketKey(ep));

export function ortPlatz(state: GameState, ort: Ort): Place | null {
  if (istEigen(ort)) return stationById(state, ort.slice(3)) ?? null;
  const m = marketInfo(ort);
  return m && SECTOR_MAP[m.sector] ? { sector: m.sector, x: m.x, z: m.z } : null;
}
export const ortName = (state: GameState, ort: Ort): string => endpointName(state, ortZiel(ort));

/** Eine Stelle, an der man die Ware bekommt oder loswird */
export interface Stelle {
  ort: Ort;
  /** Preis je Stück; eigene Station 0 */
  preis: number;
  /** Quelle: Bestand, Abnehmer: freier Platz */
  menge: number;
  /** Lagerfüllung 0…1 (null: eigene Station) */
  voll: number | null;
  /** Alter der Auskunft in Sekunden (0 = gerade gesehen) */
  alter: number;
  eigen: boolean;
  /** noch nie dort gewesen: Preis und Menge sind geschätzt */
  vermutet?: boolean;
  /** Sonderangebot des Verkäufers (Stück zum Sonderpreis) oder offener Lieferauftrag dort */
  extra?: number;
  /** Preis ohne Sonderangebot */
  normal?: number;
}

export interface Fahrt {
  ware: string;
  von: Ort | null;
  nach: Ort[];
  /** Lieferauftrag: fester Abnehmer mit festem Preis */
  auftrag?: number;
  /** Die Ware liegt schon im Laderaum */
  ladung?: boolean;
  menge?: number;
  /** „immer wieder“: lässt dem Verkäufer ein Fünftel im Lager und hält mehr Geld zurück (wie routeJob) */
  oft?: boolean;
}

export interface Rechnung {
  /** Stück, die mitfliegen, und wie viele in den Laderaum passen */
  n: number;
  passt: number;
  kosten: number;
  erloes: number;
  gewinn: number;
  sek: number;
  /** Warum nicht mehr mitfliegt („lohnt“: jedes weitere Stück würde nichts mehr einbringen) */
  grenze: 'geld' | 'bestand' | 'platz' | 'lohnt' | null;
  /** So viele Stück bringen andere Schiffe schon zu diesem Abnehmer */
  andere: number;
  /** Abnehmer, der gerade am besten zahlt */
  ziel: Ort;
}

export const fuellung = (state: GameState, key: string, ware: string): number => wohlDa(state, key, ware) / Math.max(1, state.markets[key]?.[ware]?.cap ?? 1);

/** Wo ein Schiff die Ware laden kann: eigene Lager, Handelsposten, Fabriken (nur, was sie abgeben) – günstigste zuerst */
export function quellen(state: GameState, ship: Ship, ware: string): Stelle[] {
  const out: Stelle[] = [];
  const size = SHIP_MAP[ship.cls].size;
  for (const st of state.stations) {
    const n = sellableStock(st, ware);
    if (n >= 1 && hasDockFor(st, size)) out.push({ ort: 'st:' + st.id, preis: 0, menge: n, voll: null, alter: 0, eigen: true });
  }
  for (const s of wareSellers(state, ware, '', true)) {
    const opp = activeOpportunity(state, s.key, ware, 'supply');
    const n = s.stock - factoryReserve(state, s.key, ware), billiger = 1 - zuliefererRabatt(state, s.key);
    if (n >= 1) out.push({ ort: s.key, preis: s.price * billiger * (opp?.mult ?? 1), menge: n, voll: fuellung(state, s.key, ware), alter: intelAge(state, s.key) ?? 0, eigen: false, extra: opp?.left, normal: opp && s.price * billiger, vermutet: s.vermutet });
  }
  return out.sort((a, b) => a.preis - b.preis);
}

export function auftragVon(state: GameState, f: Pick<Fahrt, 'auftrag'>): Contract | undefined {
  return f.auftrag == null ? undefined : state.contracts.find((c) => c.id === f.auftrag);
}

/** Wer die Ware nimmt: bester Preis zuerst, eigene Stationen mit Platz am Ende. Beim Lieferauftrag nur der Auftraggeber */
export function abnehmer(state: GameState, ship: Ship, ware: string, von: Ort | null, auftrag?: number): Stelle[] {
  const c = auftragVon(state, { auftrag });
  if (c) {
    const key = c.market ?? c.sector;
    return [{ ort: key, preis: c.reward / c.amount, menge: Math.max(0, c.amount - c.delivered - inTransitForContract(state, c.id)), voll: fuellung(state, key, ware), alter: 0, eigen: false }];
  }
  const out: Stelle[] = [];
  for (const b of wareBuyers(state, ware, von && !istEigen(von) ? von : '', true)) {
    // Ein offener Lieferauftrag dort zahlt den vereinbarten Lohn
    const open = openContractAt(state, b.key, ware);
    out.push({
      ort: b.key, preis: open ? open.reward / open.amount : b.price * (1 + relationBonus(state, b.key)), menge: b.room + (open ? open.amount - open.delivered : 0),
      voll: fuellung(state, b.key, ware), alter: intelAge(state, b.key) ?? 0, eigen: false, extra: open && open.amount - open.delivered, vermutet: b.vermutet,
    });
  }
  out.sort((a, b) => b.preis - a.preis);
  const size = SHIP_MAP[ship.cls].size;
  // Im geführten Anfang kommt die eigene Station erst dazu, wenn dort etwas gebaut wird
  if (offen(state, 'stationen')) for (const st of state.stations) {
    if ('st:' + st.id === von || !hasDockFor(st, size) || wareLimit(st, ware) <= 0) continue;
    const n = roomAt(st, ware, von && istEigen(von) ? 'own' : 'market');
    if (n >= 1) out.push({ ort: 'st:' + st.id, preis: 0, menge: n, voll: null, alter: 0, eigen: true });
  }
  return out;
}

const wege = new Map<string, number>();
/** Strecke zwischen zwei Orten; zwischen Märkten ändert sie sich nie und wird gemerkt */
function strecke(state: GameState, a: Ort, b: Ort): number {
  const k = a + '>' + b;
  let d = wege.get(k);
  if (d == null) {
    const p = ortPlatz(state, a), q = ortPlatz(state, b);
    if (!p || !q) return Infinity;
    d = travelDistance(p, q);
    if (!istEigen(a) && !istEigen(b)) wege.set(k, d);
  }
  return d;
}

/** Dauer einer Fahrt in Sekunden, mit Laden und Entladen: ab dem Schiff (erste Fahrt) oder als Runde hin und zurück. m3 = Menge (sonst voller Laderaum) */
export function dauer(state: GameState, ship: Ship, von: Ort | null, nach: Ort, runde = false, m3?: number): number {
  const c = SHIP_MAP[ship.cls], dock = amDock(c, m3);
  const p = von ? ortPlatz(state, von) : null, q = ortPlatz(state, nach);
  if (!q) return Infinity;
  if (!von || !p) return flugzeit(c, travelDistance(shipPlace(ship), q)) + dock;
  const d = strecke(state, von, nach);
  return (runde ? flugzeit(c, d) : flugzeit(c, travelDistance(shipPlace(ship), p))) + flugzeit(c, d) + dock * 2;
}

/** Preis der ganzen Ladung im Verhältnis zum Preis des ersten Stücks (n < 0: Einkauf); feste Preise und eigene Lager ändern sich nicht */
function anteilig(state: GameState, s: Stelle, ware: string, n: number, fest = false): number {
  const m = state.markets[s.ort]?.[ware];
  return !state.start || s.eigen || fest || !m || !manufactured(ware) ? 1 : ladungsFaktor(ware, wohlDa(state, s.ort, ware), m.cap, n);
}

/** Lager eines Markts, wie es ein ankommendes Schiff vorfindet. `preis` ist der Preis, der jetzt dort gilt */
const lagerVon = (state: GameState, ort: Ort, ware: string, preis: number, stand: number): Lager => {
  const cap = state.markets[ort][ware].cap;
  return { stand, cap, faktor: preis / priceAt(ware, wohlDa(state, ort, ware) / cap) };
};

interface Handel { n: number; kosten: number; erloes: number; grenze: Rechnung['grenze']; andere: number }
/**
 * Ein Geschäft durchrechnen: höchstens `soll` Stück von q nach v, Ankunft in `sek` Sekunden. Neue Spiele rechnen mit dem Lager bei der Ankunft
 * (was andere bis dahin bringen und was dort verbraucht wird) und nehmen nur so viel mit, wie sich lohnt; `genau` = der Spieler hat die Menge gewählt.
 */
function handel(state: GameState, ship: Ship, ware: string, q: Stelle, v: Stelle, soll: number, geld: number, sek: number, auftrag: boolean, genau: boolean, oft = false): Handel {
  const start = !!state.start, fix = auftrag || !!v.extra;
  const von = start && !q.eigen && state.markets[q.ort]?.[ware] ? lagerVon(state, q.ort, ware, q.preis, wohlDa(state, q.ort, ware)) : null;
  const weg = von ? vorgemerkt(state, q.ort, ware, ship.id) : 0;
  if (von) von.stand = Math.max(0, von.stand - weg);
  let nach: Lager | null = null, andere = 0;
  if (start && !fix && !v.eigen && state.markets[v.ort]?.[ware]) {
    andere = angemeldet(state, v.ort, ware, ship.id);
    const cap = state.markets[v.ort][ware].cap;
    nach = lagerVon(state, v.ort, ware, v.preis, bestandNach(state, v.ort, ware, Math.min(cap, wohlDa(state, v.ort, ware) + andere), sek));
  }
  const da = Math.max(0, q.menge - weg) * (oft && !q.eigen ? 0.8 : 1), platz = nach ? Math.min(v.vermutet ? v.menge : Infinity, nach.cap - nach.stand) : v.menge;
  const kann = Math.floor(Math.min(soll, da, platz, q.preis > 0 ? geld / q.preis : Infinity));
  const n = von && nach && !genau ? Math.floor(lohnendeMenge(ware, von, nach, kann)) : kann;
  const grenze = n >= Math.floor(soll) ? null : n < kann ? 'lohnt' : n >= Math.floor(platz) ? 'platz' : n >= Math.floor(da) ? 'bestand' : 'geld';
  const ek = q.normal && n > q.extra! ? (q.extra! * q.preis + (n - q.extra!) * q.normal) / n : q.preis;
  const kosten = n * ek * (von && manufactured(ware) ? ladungsFaktor(ware, von.stand, von.cap, -n) * (priceAt(ware, von.stand / von.cap) * von.faktor / q.preis) : 1);
  const erloes = !nach ? n * v.preis * anteilig(state, v, ware, n, fix) : n * priceAt(ware, nach.stand / nach.cap) * nach.faktor * (manufactured(ware) ? ladungsFaktor(ware, nach.stand, nach.cap, n) : 1);
  return { n, kosten, erloes, grenze, andere };
}

/** Was bringt eine Fahrt? null, wenn noch etwas fehlt oder gerade nichts zu holen ist */
export function rechne(state: GameState, ship: Ship, f: Fahrt): Rechnung | null {
  const passt = Math.floor(SHIP_MAP[ship.cls].capacity / WARES[f.ware].volume);
  const ziele = abnehmer(state, ship, f.ware, f.von, f.auftrag).filter((x) => f.nach.includes(x.ort));
  if (!ziele.length) return null;
  // Eigene Stationen haben wie bei einer Route Vorrang
  const ziel = ziele.find((x) => x.eigen) ?? ziele[0];
  if (f.ladung) {
    const n = Math.floor(ship.cargo?.amount ?? f.menge ?? 0);
    const m = Math.min(n, ziel.menge);
    const erloes = m * ziel.preis * anteilig(state, ziel, f.ware, m, f.auftrag != null || !!ziel.extra);
    return { n: m, passt: n, kosten: 0, erloes, gewinn: erloes, sek: dauer(state, ship, null, ziel.ort, false, n * WARES[f.ware].volume), grenze: m < n ? 'platz' : null, andere: 0, ziel: ziel.ort };
  }
  const q = f.von ? quellen(state, ship, f.ware).find((x) => x.ort === f.von) : undefined;
  if (!q) return null;
  const soll = Math.min(f.menge ?? passt, passt), auftrag = f.auftrag != null;
  const h = handel(state, ship, f.ware, q, ziel, soll, spendable(state, f.oft ? 50_000 : 10_000), dauer(state, ship, f.von, ziel.ort), auftrag, f.menge != null, f.oft);
  return { n: h.n, passt, kosten: h.kosten, erloes: h.erloes, gewinn: h.erloes - h.kosten, sek: dauer(state, ship, f.von, ziel.ort, false, h.n * WARES[f.ware].volume), grenze: h.grenze, andere: h.andere, ziel: ziel.ort };
}

// ---------- Wie es weitergeht ----------

/** Auslastung der Fabrik für den Verbrauch einer Ware: gewichtet nach den Produkten, die sie brauchen (Stück je Sekunde) */
function verbrauch(eco: NpcEco, id: string): number {
  let r = 0;
  for (const [w, n] of Object.entries(eco.prod)) for (const i of WARES[w].inputs) if (i.ware === id) r += ((n * i.amount) / WARES[w].cycle) * Math.max(0.1, eco.util[w] ?? 0.3);
  return r;
}

/** Lagerstand eines Markts nach `t` Sekunden, wenn niemand sonst handelt (wie stepMarkets und npcEconomy, vereinfacht) */
export function bestandNach(state: GameState, key: string, ware: string, stand: number, t: number): number {
  const m = state.markets[key]?.[ware];
  if (!m) return stand;
  const eco = state.npcEco?.[key];
  if (eco) {
    const braucht = verbrauch(eco, ware);
    let r = -braucht;
    if (braucht && !eco.prod[ware] && stand < m.cap * 0.8) r += (selfShare(state, ware) * braucht) / 2;
    if (eco.prod[ware]) r += outputRate(eco, ware) * (eco.util[ware] ?? 0) * (1 - exportShare(ware));
    return Math.max(0, Math.min(m.cap, stand + r * t));
  }
  const post = !!SECTOR_MAP[key];
  if (state.start) {
    // Neue Spiele: Fabrikwaren verbrauchen Bewohner, Werften und Wachen; Energie und Rohstoffe kommen bis zum üblichen Vorrat nach
    if (manufactured(ware)) return Math.min(stand, Math.max(m.cap * 0.03, stand - ((vonBewohnern(state, key, ware) + verbaut(state, key, ware)) * t) / 3600));
    const { rest, sek } = abfluss(key, ware, m);
    if (stand > rest) return rest + (stand - rest) * Math.exp(-t / sek);
    return post ? Math.min(rest, stand + zulauf(state, key, ware) * t) : stand;
  }
  const target = m.eq * (post ? postShare(ware, npcMade(state)) : 1) * m.cap;
  return stand + (target - stand) * (1 - Math.exp(-t / REVERT_SECONDS));
}

export interface Ausblick {
  /** Gewinn der nächsten Fahrten */
  gewinne: number[];
  /** Warum danach Schluss ist: Abnehmer hat genug, Verkäufer hat zu wenig; null = noch kein Ende in Sicht */
  ende: 'satt' | 'leer' | null;
}

/** Die nächsten Fahrten derselben Strecke: Mit jeder Ladung füllt sich das Lager beim Abnehmer, und der Preis sinkt */
export function ausblick(state: GameState, ship: Ship, f: Fahrt, mindest = 0.1, max = 16): Ausblick | null {
  const nach = f.nach.filter((o) => !istEigen(o));
  if (!f.von || istEigen(f.von) || !nach.length || f.auftrag != null) return null;
  const mk = state.markets[f.von]?.[f.ware];
  if (!mk) return null;
  const passt = SHIP_MAP[ship.cls].capacity / WARES[f.ware].volume;
  const preis = (k: string, st: number) => priceAt(f.ware, st / state.markets[k][f.ware].cap) * marketFactor(k, f.ware);
  let vorrat = wohlDa(state, f.von, f.ware), geld = state.credits;
  const lager = nach.filter((k) => state.markets[k]?.[f.ware]).map((k) => ({ k, st: wohlDa(state, k, f.ware) }));
  const gewinne: number[] = [];
  const reserve = factoryReserve(state, f.von, f.ware), billiger = 1 - zuliefererRabatt(state, f.von);
  // Woran es am Ende liegt: ob eher der Einkauf teurer oder der Verkauf billiger geworden ist
  const ek0 = preis(f.von, vorrat) * billiger, vk0 = Math.max(...lager.map((l) => preis(l.k, l.st)));
  for (let i = 0; i < max; i++) {
    const ek = preis(f.von, vorrat) * billiger;
    const best = lager.map((l) => ({ l, p: preis(l.k, l.st) * (1 + relationBonus(state, l.k)), platz: state.markets[l.k][f.ware].cap - l.st })).filter((x) => x.platz >= Math.min(passt * 0.2, 100)).sort((a, b) => b.p - a.p)[0];
    const da = Math.max(0, vorrat - reserve) * 0.8;
    if (da < Math.min(passt * 0.2, 100)) return { gewinne, ende: 'leer' };
    if (!best || (best.p - ek) / ek < mindest) return { gewinne, ende: best && ek - ek0 > vk0 - best.p ? 'leer' : 'satt' };
    const kann = Math.min(passt, da, best.platz, Math.max(0, geld - Math.min(50_000, geld * 0.2)) / ek);
    const n = state.start ? lohnendeMenge(f.ware, { stand: vorrat, cap: mk.cap, faktor: marketFactor(f.von, f.ware) * billiger }, { stand: best.l.st, cap: state.markets[best.l.k][f.ware].cap, faktor: marketFactor(best.l.k, f.ware) * (1 + relationBonus(state, best.l.k)) }, kann) : kann;
    const fk = state.start && manufactured(f.ware) ? ladungsFaktor(f.ware, vorrat, mk.cap, -n) : 1, fv = state.start && manufactured(f.ware) ? ladungsFaktor(f.ware, best.l.st, state.markets[best.l.k][f.ware].cap, n) : 1;
    gewinne.push(n * (best.p * fv - ek * fk));
    geld += n * (best.p * fv - ek * fk);
    const t = dauer(state, ship, f.von, best.l.k, true);
    vorrat = bestandNach(state, f.von, f.ware, vorrat - n, t);
    for (const l of lager) l.st = bestandNach(state, l.k, f.ware, l.st + (l === best.l ? n : 0), t);
  }
  return { gewinne, ende: null };
}

// ---------- Gute Geschäfte finden ----------

export interface Geschaeft { ware: string; von: Ort; nach: Ort; r: Rechnung }

/** Beste Fahrt je Ware für dieses Schiff, nach Gewinn je Minute sortiert; `nur` beschränkt auf bestimmte Orte (z. B. den eigenen Sektor) */
export function geschaefte(state: GameState, ship: Ship, oft = false, nur: (ort: Ort) => boolean = () => true): Geschaeft[] {
  const c = SHIP_MAP[ship.cls];
  if (c.role !== 'trader') return [];
  const geld = spendable(state, 10_000);
  const out: Geschaeft[] = [];
  for (const w of Object.values(WARES)) {
    if (w.storage !== c.storage || UNTRADED_WARES.has(w.id)) continue;
    const kauf = quellen(state, ship, w.id).filter((x) => !x.vermutet && nur(x.ort)).slice(0, 5), verk = abnehmer(state, ship, w.id, null).filter((x) => !x.eigen && !x.vermutet && nur(x.ort)).slice(0, 6);
    const passt = Math.floor(c.capacity / w.volume);
    let best: { von: Ort; nach: Ort; wert: number } | null = null;
    for (const q of kauf) for (const v of verk) {
      if (q.ort === v.ort || v.preis <= q.preis) continue;
      const h = handel(state, ship, w.id, q, v, passt, geld, dauer(state, ship, q.ort, v.ort), false, false);
      if (h.n < 1) continue;
      const wert = (h.erloes - h.kosten) / (dauer(state, ship, q.ort, v.ort, true) + 60);
      if (!best || wert > best.wert) best = { von: q.ort, nach: v.ort, wert };
    }
    const r = best && rechne(state, ship, { ware: w.id, von: best.von, nach: [best.nach], oft });
    if (best && r && r.gewinn > 0) out.push({ ware: w.id, von: best.von, nach: best.nach, r });
  }
  return out.sort((a, b) => b.r.gewinn / (b.r.sek + 60) - a.r.gewinn / (a.r.sek + 60));
}

/** Bester Weg für eine Ware; `von` und `nach` lassen sich vorgeben (Lieferauftrag: fester Abnehmer) */
export function besterWeg(state: GameState, ship: Ship, ware: string, von: Ort | null, nach: Ort | null, auftrag?: number): { von: Ort; nach: Ort } | null {
  const passt = Math.floor(SHIP_MAP[ship.cls].capacity / WARES[ware].volume), geld = spendable(state, 10_000);
  let best: { von: Ort; nach: Ort; wert: number } | null = null;
  for (const q of quellen(state, ship, ware)) {
    if (von ? q.ort !== von : q.vermutet) continue;
    for (const v of abnehmer(state, ship, ware, q.ort, auftrag)) {
      if (v.ort === q.ort || (nach ? v.ort !== nach : v.eigen || v.vermutet)) continue;
      const h = handel(state, ship, ware, q, v, passt, geld, dauer(state, ship, q.ort, v.ort), auftrag != null, false);
      const wert = (h.erloes - h.kosten) / (dauer(state, ship, q.ort, v.ort, true) + 60);
      if (!best || wert > best.wert) best = { von: q.ort, nach: v.ort, wert };
    }
  }
  return best;
}

// ---------- Was fehlt einer Fabrik? ----------

export interface Mangel { ware: string; hat: number; braucht: number }

/** Vorprodukte einer Fabrik für ein Produkt: Bestand und Bedarf für einen Durchgang aller Module, das Knappste zuerst */
export function vorprodukte(state: GameState, key: string, produkt: string): Mangel[] {
  const n = state.npcEco?.[key]?.prod[produkt] ?? 1;
  return WARES[produkt].inputs.map((i) => ({ ware: i.ware, hat: seenStock(state, key, i.ware) ?? 0, braucht: i.amount * n })).sort((a, b) => a.hat / a.braucht - b.hat / b.braucht);
}

/** Aktueller (bekannter) Preis und freier Platz eines Markts für Anzeigen */
export function marktLage(state: GameState, key: string, ware: string): { preis: number; platz: number; live: boolean } {
  return { preis: seenPrice(state, key, ware) ?? marketPrice(state, key, ware), platz: seenRoom(state, key, ware) ?? 0, live: isLive(state, key) };
}

// ---------- Miner ----------

export interface Feld { id: string; ware: string; sector: string; x: number; z: number; vorrat: number; frei: boolean }

/** Felder, die ein Miner abbauen kann (bekannte Sektoren, passende Lagerart); frei = Schürfrecht vorhanden */
export function felder(state: GameState, ship: Ship): Feld[] {
  const c = SHIP_MAP[ship.cls];
  return knownSectors(state).flatMap((sec) => SECTOR_MAP[sec].fields.filter((f) => WARES[f.ware].storage === c.storage)
    .map((f) => ({ id: f.id, ware: f.ware, sector: sec, x: f.x, z: f.z, vorrat: fieldLevel(state, f.id), frei: canMine(state, sec, f.ware) })));
}

/** Eine Runde des Miners: abbauen, hinfliegen, verkaufen (an den besten Käufer im Sektor oder an `nach`) */
export function rechneMiner(state: GameState, ship: Ship, sec: string, ware: string, nach: Ort | null): { n: number; erloes: number; sek: number; ziel: Ort } | null {
  const c = SHIP_MAP[ship.cls], f = SECTOR_MAP[sec]?.fields.find((x) => x.ware === ware);
  if (!f) return null;
  const ziele = minenKaeufer(state, ship, sec, ware);
  const z = nach ? ziele.find((x) => x.ort === nach) : ziele[0];
  if (!z) return null;
  const n = Math.floor(Math.min(c.capacity / WARES[ware].volume, z.menge)), p = ortPlatz(state, z.ort);
  if (!p) return null;
  const st = istEigen(z.ort) ? stationById(state, z.ort.slice(3)) : undefined, drohnen = !!st && verarbeitet(st, ware);
  const weg = travelDistance({ sector: sec, x: f.x, z: f.z }, p);
  return { n, erloes: n * z.preis, sek: flugzeit(c, weg) * 2 + c.capacity / (mineRate(state, c, f.id, drohnen) * f.richness) + DOCK_TIME[c.size], ziel: z.ort };
}

/** Wer dem Miner den Rohstoff abnimmt: Käufer im Sektor des Felds, dazu eigene Stationen mit Platz */
export function minenKaeufer(state: GameState, ship: Ship, sec: string, ware: string): Stelle[] {
  return abnehmer(state, ship, ware, null).filter((x) => x.eigen || marketInfo(x.ort).sector === sec);
}
