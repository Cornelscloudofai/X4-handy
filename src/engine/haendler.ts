// Freie Händler (neue Spiele): Sie sehen dieselben Preisunterschiede wie der Spieler und fliegen sie. Niemand drückt Preise von Hand –
// eine große Spanne verschwindet, weil jemand liefert. Verdienen sie gut, rüsten ihre Familien ein weiteres Schiff aus (und die Werft hat zu
// tun); werden sie überfallen, fehlt eines.
import { NPC_STATIONS, SECTORS, marketInfo, sectorPath, sektorKurz } from '../data/sectors';
import { SHIP_MAP, amDock } from '../data/ships';
import { UNTRADED_WARES, WARES } from '../data/wares';
import { addWreck } from './battle';
import { buyableStock, ladungsFaktor, manufactured, marketPrice, priceAt } from './economy';
import { offen } from './guide';
import { hostileState } from './hostiles';
import { fliege, flugzeit, type Flug } from './flug';
import { planPath, travelDistance } from './logistics';
import { lohnendeMenge } from './menge';
import { treibgut } from './signale';
import type { GameState, TradeEndpoint } from './types';
import { emit, log } from './util';

export interface Haendler {
  id: number;
  name: string;
  cls: string;
  sector: string; x: number; z: number; heading: number;
  path: { sector: string; x: number; z: number; gateTo?: string }[];
  phase: 'frei' | 'holt' | 'laedt' | 'bringt' | 'loescht';
  warte: number;
  /** Stand des Reiseantriebs, solange es fliegt */
  flug?: Flug;
  ware?: string; n?: number; von?: string; nach?: string; ek?: number;
  /** letzte Gewinnspannen, geglättet: danach entscheidet die Familie, ob sich ein weiteres Schiff lohnt */
  spanne: number;
  fahrten: number;
}

/** So viele Schiffe gibt es zu Beginn, und so viele werden es höchstens */
const ANFANG = 18, HOECHSTENS = 36, MINDESTENS = 14;
/** So oft überlegen die Familien, ob sich ein weiterer Frachter lohnt (s) */
const BESTELLT = 1.5 * 3600;
/** Darunter fliegt keiner los */
const LOHNT = 0.11;
const NAMEN = ['Kehrwieder', 'Alte Rechnung', 'Zweiter Versuch', 'Tante Orsha', 'Halbe Fracht', 'Nachtschicht', 'Grauer Hoakh', 'Guter Wille', 'Letzte Rate', 'Rostiger Sho', 'Lange Weile', 'Kleingedrucktes', 'Drei Töchter', 'Ohne Gewähr', 'Rückenwind', 'Dicke Luft', 'Magere Jahre', 'Schöner Schein'];

const zufall = (state: GameState, k: number): number => { const x = Math.sin(k * 91.17 + Math.floor(state.time) * 0.37 + (state.seed % 991)) * 43758.5453; return x - Math.floor(x); };

export function neuerHaendler(state: GameState, ort: { sector: string; x: number; z: number }, cls = 'boa'): Haendler {
  const liste = (state.haendler ??= []), frei = NAMEN.filter((n) => !liste.some((h) => h.name === n));
  const h: Haendler = { id: state.nextId++, name: frei[Math.floor(zufall(state, state.nextId) * frei.length)] ?? `Frachter ${state.nextId}`, cls, sector: ort.sector, x: ort.x, z: ort.z, heading: 0, path: [], phase: 'frei', warte: 20 + zufall(state, state.nextId + 3) * 200, spanne: 0.2, fahrten: 0 };
  liste.push(h);
  return h;
}

interface Ort { key: string; preis: number; menge: number }

/** Solange der geführte Anfang läuft, halten sich die Händler aus dem Heimatsektor heraus: Dort soll der Spieler lernen, was seine Fahrten bewirken */
const gesperrt = (state: GameState, sec: string): boolean => sec === 'zhin' && !offen(state, 'mehr');

/** Beste Fahrt für einen Händler: dieselbe Rechnung wie im Flugplan, nur ohne Rabatte und mit etwas Eigensinn */
export function suche(state: GameState, h: Haendler): { ware: string; von: string; nach: string; n: number; spanne: number } | null {
  const laderaum = SHIP_MAP[h.cls].capacity, c = SHIP_MAP[h.cls], unterwegs = new Map<string, number>(), holen = new Map<string, number>();
  for (const x of state.haendler!) if (x !== h && x.ware && x.phase !== 'frei') {
    unterwegs.set(x.nach + ':' + x.ware, (unterwegs.get(x.nach + ':' + x.ware) ?? 0) + (x.n ?? 0));
    if (x.phase === 'holt') holen.set(x.von + ':' + x.ware, (holen.get(x.von + ':' + x.ware) ?? 0) + (x.n ?? 0));
  }
  // Lieferungen des Spielers sind angemeldet wie alle anderen: Niemand schnappt ihm unterwegs den Platz oder die Ware weg
  for (const x of state.ships) {
    const j = x.job;
    if (!j || j.explore) continue;
    const n = x.cargo?.amount ?? j.amount, zu = (e: TradeEndpoint): string | null => (e.kind === 'market' ? `${e.market ?? e.sector}:${j.ware}` : null), a = zu(j.to), b = j.stage === 'pickup' && !x.cargo ? zu(j.from) : null;
    if (a) unterwegs.set(a, (unterwegs.get(a) ?? 0) + n);
    if (b) holen.set(b, (holen.get(b) ?? 0) + n);
  }
  const lager = (key: string, w: string): { stock: number; cap: number } => state.markets[key][w];
  const kauf = new Map<string, Ort[]>(), verkauf = new Map<string, Ort[]>();
  const rein = (m: Map<string, Ort[]>, w: string, o: Ort): void => { const l = m.get(w); if (l) l.push(o); else m.set(w, [o]); };
  const orte = [...SECTORS.map((s) => ({ key: s.id, sec: s.id, makes: null as string[] | null, buys: null as string[] | null })), ...NPC_STATIONS.map((n) => ({ key: n.id, sec: n.sector, makes: n.makes ?? [], buys: n.buys }))];
  for (const o of orte) {
    const m = state.markets[o.key];
    if (!m || gesperrt(state, o.sec) || sectorPath(h.sector, o.sec).length > 4) continue;
    for (const w in m) {
      if (WARES[w].storage !== 'Container' || UNTRADED_WARES.has(w)) continue;
      const p = marketPrice(state, o.key, w), min = 0.3 * laderaum / WARES[w].volume;
      // Am Handelsposten bleibt immer etwas für die Leute und für Bauherren liegen
      if (!o.makes || o.makes.includes(w)) {
        const da = buyableStock(state, o.key, w) - (o.makes ? 0 : m[w].cap * (manufactured(w) ? 0.3 : 0.15)) - (holen.get(o.key + ':' + w) ?? 0);
        if (da >= Math.min(min, 400)) rein(kauf, w, { key: o.key, preis: p, menge: da });
      }
      if (!o.buys || o.buys.includes(w)) {
        const platz = m[w].cap * 0.85 - m[w].stock - (unterwegs.get(o.key + ':' + w) ?? 0);
        if (platz > 0) rein(verkauf, w, { key: o.key, preis: p, menge: platz });
      }
    }
  }
  const beste: { ware: string; von: string; nach: string; n: number; spanne: number; wert: number }[] = [];
  for (const [w, q] of kauf) {
    const v = verkauf.get(w);
    if (!v) continue;
    q.sort((a, b) => a.preis - b.preis); v.sort((a, b) => b.preis - a.preis);
    let top: (typeof beste)[number] | null = null;
    for (const a of q.slice(0, 4)) for (const b of v.slice(0, 6)) {
      if (a.key === b.key) continue;
      if (b.preis / a.preis - 1 < LOHNT) continue;
      const pa = marketInfo(a.key), pb = marketInfo(b.key), la = lager(a.key, w), lb = lager(b.key, w), fest = !manufactured(w);
      const dort = lb.stock + (unterwegs.get(b.key + ':' + w) ?? 0), fa = a.preis / priceAt(w, la.stock / la.cap), fb = b.preis / priceAt(w, lb.stock / lb.cap);
      const n = Math.floor(lohnendeMenge(w, { stand: la.stock, cap: la.cap, faktor: fa }, { stand: dort, cap: lb.cap, faktor: fb }, Math.min(laderaum / WARES[w].volume, a.menge, b.menge)));
      if (n < 1) continue;
      const ek = a.preis * (fest ? 1 : ladungsFaktor(w, la.stock, la.cap, -n)), vk = fb * priceAt(w, dort / lb.cap) * (fest ? 1 : ladungsFaktor(w, dort, lb.cap, n)), spanne = vk / ek - 1;
      if (spanne < LOHNT) continue;
      const sek = flugzeit(c, travelDistance(h, pa)) + flugzeit(c, travelDistance(pa, pb)) + 180, wert = (n * (vk - ek)) / sek;
      if (!top || wert > top.wert) top = { ware: w, von: a.key, nach: b.key, n, spanne, wert };
    }
    if (top && top.n * WARES[w].volume > 250) beste.push(top);
  }
  if (!beste.length) return null;
  beste.sort((a, b) => b.wert - a.wert);
  // Nicht jeder kennt das allerbeste Geschäft
  return beste[Math.floor(zufall(state, h.id) ** 1.6 * Math.min(6, beste.length))];
}

function zuOrt(h: Haendler, key: string): void {
  const o = marketInfo(key);
  h.path = planPath(h, { sector: o.sector, x: o.x + ((h.id % 5) - 2), z: o.z + ((h.id % 3) - 1) * 1.5 });
}

export function stepHaendler(state: GameState, dt: number): void {
  if (!state.start) return;
  if (!state.haendler) {
    state.haendler = [];
    const orte = SECTORS.filter((s) => s.id !== 'zhin').slice(0, 6);
    for (let i = 0; i < ANFANG; i++) { const s = orte[i % orte.length]; neuerHaendler(state, { sector: s.id, x: s.tradeStation.x, z: s.tradeStation.z }, i % 3 === 2 ? 'tuatara' : 'boa'); }
  }
  for (const h of state.haendler) step(state, h, dt);
  // Lohnt sich der Handel gut, bestellt eine Familie ein weiteres Schiff bei der Werft
  state.haendlerT = (state.haendlerT ?? BESTELLT) - dt;
  if (state.haendlerT <= 0) {
    state.haendlerT = BESTELLT;
    const n = state.haendler.length + (state.haendlerWunsch ?? 0), mittel = state.haendler.reduce((a, h) => a + h.spanne, 0) / Math.max(1, state.haendler.length);
    if (n < MINDESTENS || (n < HOECHSTENS && mittel > 0.2)) state.haendlerWunsch = (state.haendlerWunsch ?? 0) + 1;
  }
}

function step(state: GameState, h: Haendler, dt: number): void {
  if (h.phase === 'frei' || h.phase === 'laedt' || h.phase === 'loescht') {
    if ((h.warte -= dt) > 0) return;
    if (h.phase === 'frei') {
      const j = suche(state, h);
      if (!j) { h.warte = 240 + zufall(state, h.id + 9) * 240; return; }
      Object.assign(h, { ware: j.ware, n: j.n, von: j.von, nach: j.nach, phase: 'holt' });
      zuOrt(h, j.von);
    } else if (h.phase === 'laedt') {
      const m = state.markets[h.von!]?.[h.ware!], n = Math.min(h.n!, m ? buyableStock(state, h.von!, h.ware!) : 0);
      // Schneller war jemand anderes: neu suchen
      if (!m || n < h.n! * 0.25) { h.phase = 'frei'; h.ware = undefined; h.warte = 30; return; }
      h.ek = marketPrice(state, h.von!, h.ware!); h.n = n; m.stock -= n;
      h.phase = 'bringt';
      zuOrt(h, h.nach!);
    } else {
      const m = state.markets[h.nach!]?.[h.ware!];
      if (m) {
        const n = Math.min(h.n!, Math.max(0, m.cap - m.stock));
        h.spanne += (marketPrice(state, h.nach!, h.ware!) / h.ek! - 1 - h.spanne) * 0.25;
        m.stock += n;
      }
      h.fahrten++;
      Object.assign(h, { phase: 'frei', ware: undefined, n: undefined, von: undefined, nach: undefined, warte: 30 + zufall(state, h.id) * 120 });
    }
    return;
  }
  // Zu nah an einer Rotte: Der Händler ist Beute
  const boese = h.phase === 'bringt' ? hostileState(state).list.find((x) => !x.big && x.phase !== 'leave' && x.sector === h.sector && !x.streife && Math.hypot(x.x - h.x, x.z - h.z) < 2.5) : undefined;
  if (boese) { verloren(state, h); return; }
  if (fliege(h, dt)) { h.phase = h.phase === 'holt' ? 'laedt' : 'loescht'; h.warte = amDock(SHIP_MAP[h.cls], (h.n ?? 0) * WARES[h.ware!].volume); }
}

function verloren(state: GameState, h: Haendler): void {
  state.haendler = state.haendler!.filter((x) => x !== h);
  state.haendlerWunsch = (state.haendlerWunsch ?? 0) + 1;
  emit({ type: 'boom', sector: h.sector, x: h.x, z: h.z, big: true });
  treibgut(state, h.sector, h.x, h.z, h.ware!, h.n!, h.name, h.nach!);
  addWreck(state, h.sector, h.x, h.z, `${SHIP_MAP[h.cls].name} „${h.name}“`, (SHIP_MAP[h.cls].materials.hullparts ?? 0) * 0.4);
  if (state.ships.some((s) => s.sector === h.sector) || state.stations.some((s) => s.sector === h.sector)) log(state, `Händler „${h.name}“ in ${sektorKurz(h.sector)} überfallen. An Bord: ${Math.round(h.n ?? 0).toLocaleString('de-DE')} ${WARES[h.ware!].name}. Die fehlen jetzt bei ${marketInfo(h.nach!).name}.`, 'warn', false, { kind: 'market', key: h.nach! });
}

/** Was der Händler gerade tut, in einem Satz (Karte) */
export function haendlerText(h: Haendler): string {
  if (!h.ware) return 'sucht Fracht';
  const w = WARES[h.ware].name;
  return h.phase === 'holt' || h.phase === 'laedt' ? `holt ${w} bei ${marketInfo(h.von!).name}` : `bringt ${Math.round(h.n!).toLocaleString('de-DE')} ${w} nach ${marketInfo(h.nach!).name}`;
}
