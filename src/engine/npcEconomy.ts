// NPC-Wirtschaft: Die Fabriken der Fraktionen produzieren nach den X4-Rezepten, verbrauchen dabei echte Vorprodukte
// und wachsen langsam. Sie versorgen sich nur zu einem kleinen Teil selbst (wenige eigene Frachter) – den Rest
// müssen andere liefern, vor allem der Spieler. Ihre Produkte verkaufen sie an der Station und bringen einen Teil
// zum Handelsposten.
import { AUSBAU, FACTIONS, FELDER_NEU, NPC_MAP, NPC_STATIONS, SECTORS, SECTOR_MAP, SECTOR_RADIUS, gatesOf, sector, sectorPath, sektorKurz } from '../data/sectors';
import { UNTRADED_WARES, WARES } from '../data/wares';
import { baseDemand, factoryReserve, hasDockFor, manufactured, marketPrice, marketRoom, npcStoreCaps, tradeRule } from './economy';
import { dockPoint, sellableStock, wanted } from './logistics';
import { endOf, recordFlow } from './flows';
import { stepNachschub } from './nachschub';
import { makeNpc } from './npc';
import type { GameState, Market, NpcEco, NpcStationDef, Station } from './types';
import { emit, log, rand } from './util';
import { book } from './ledger';
import { arbeitskraft } from './verbrauch';

/** Anteil des Vorproduktbedarfs (bei voller Produktion), den die Fraktion mit eigenen Frachtern heranschafft */
export const SELF_SHARE = 0.35;
/**
 * Rohstoffe holen die Familien in neuen Spielen zum größeren Teil selbst. Mit nur 35 % standen alle Schmelzen und Siliziumwerke zwei Drittel der
 * Zeit still, der ganzen Kette dahinter fehlte das Material, und keine Fabrik wurde je ausgebaut. Was darüber hinausgeht, zahlt sie gut.
 */
const ROH_SHARE = 0.7;
export const selfShare = (state: GameState, id: string): number => (state.start && WARES[id].mined ? ROH_SHARE : SELF_SHARE);
/** Anteil der Produktion, den eigene Frachter zum Handelsposten bringen */
export const EXPORT_SHARE = 0.5;
/** Größte Zahl an Produktionsmodulen je NPC-Fabrik */
export const MAX_MODULES = 12;
/**
 * Hallen zu Beginn eines neuen Spiels, wo zwei, zwei und eine nicht passen. Gerechnet nach dem, was Bewohner, Werften und Fabriken wirklich brauchen:
 * Früchte und Fleisch kommen nur aus der Zuchtstation, Graphen und Mikrochips stecken in fast jeder höheren Ware, Weizen braucht dagegen kaum jemand.
 */
export const HALLEN: Record<string, Record<string, number>> = {
  'hoa-farm': { water: 4, cheltmeat: 4, scruffinfruit: 3 },
  'rhy-farm': { wheat: 1, spices: 1, medicalsupplies: 1, meat: 2, foodrations: 2 },
  'hoa-chemie': { graphene: 4, plasmaconductors: 2, quantumtubes: 1, fieldcoils: 1, siliconcarbide: 1 },
  'cascade-elektronik': { claytronics: 2, microchips: 4, quantumtubes: 2, advancedelectronics: 1, superfluidcoolant: 2 },
  'ravine-verbund': { advancedcomposites: 1, missilecomponents: 3, antimatterconverters: 1 },
  'zhin-silizium': { siliconwafers: 3 },
  'zyarth-ruestung': { shieldcomponents: 2, weaponscomponents: 2, turretcomponents: 2 },
  'rhy-raffinerie': { antimattercells: 2, engineparts: 2 },
  'rhy-sonne': { energycells: 3 },
  'zyarth-sonne': { energycells: 4 },
  'tkr-schmiede': { hullparts: 2, refinedmetals: 4, scanningarrays: 1, dronecomponents: 1 },
  'tkr-legierung': { teladianium: 1, metallicmicrolattice: 1, scrapmetal: 1 },
  'cascade-labor': { stimulants: 1, computronicsubstrate: 1 },
  'ravine-halbleiter': { siliconwafers: 2, microchips: 1, smartchips: 2 },
  'ravine-hof': { swampplant: 1, spaceweed: 1, majadust: 1 },
  'rhy-brennerei': { spacefuel: 1, nostropoil: 1, sunriseflowers: 1 },
  'hoa-algen': { bofu: 1, bogas: 1, plankton: 1, proteinpaste: 1, terranmre: 1 },
  'zyarth-garten': { sojabeans: 1, majasnails: 1, sojahusk: 1 },
};
/** Neue Spiele beginnen genau mit diesen Hallen; laufende Spiele bekommen dazu, was fehlt, und verlieren nichts */
export function richteHallen(state: GameState): void {
  for (const [id, soll] of Object.entries(HALLEN)) {
    const prod = state.npcEco?.[id]?.prod;
    if (prod) for (const [w, n] of Object.entries(soll)) prod[w] = state.time > 0 ? Math.max(prod[w] ?? 0, n) : n;
  }
}
/** Ausbau: Prüfung alle 6 Spielstunden, je Fraktion höchstens ein Modul pro Spieltag, nur bei guter Auslastung */
const GROW_CHECK = 6 * 3600;
const FACTION_GROW_GAP = 24 * 3600;
export const GROW_UTIL = 0.7;
/** Ladung eines NPC-Frachters (m³) */
const HAUL_M3 = 6000;
/** So viele Frachter einer Fabrik holen gleichzeitig Vorprodukte */
const HOLT = 3;

type Factory = NpcStationDef & { sector: string };

/** Fabriken aus den Sektordaten (Spielbeginn) */
export const NPC_FACTORIES: Factory[] = NPC_STATIONS.filter((n) => n.makes?.length);

/** Alle NPC-Fabriken, auch die im Spiel gegründeten */
export function npcFactories(): Factory[] {
  return NPC_STATIONS.filter((n) => n.makes?.length);
}


/** Neue Fabriken: je Fraktion frühestens nach einem Spieltag, dann alle zweieinhalb Tage eine, höchstens drei. In neuen Spielen nach 8 Stunden, dann täglich */
const FOUND_FIRST = 24 * 3600, FOUND_FIRST_NEU = 8 * 3600;
const FOUND_GAP = 60 * 3600, FOUND_GAP_NEU = 24 * 3600;
export const FOUND_MAX = 3;
/** Kurzname des Ortes für neue Fabriken (wie bei den bestehenden NPC-Stationen) */
const PLACE: Record<string, string> = { zhin: 'Zhin', tkr: 'Tkr', cascade: 'Kaskaden', ravine: 'Schlucht', rhy: 'Rhy', hoa: 'Acrimony', zyarth: 'Zyarth' };
/** Höchstens so viele NPC-Stationen je Sektor */
const SECTOR_MAX = 7;

/** Verbrauch je Sekunde einer Ware bei voller Produktion */
export function inputRate(eco: NpcEco, id: string): number {
  let r = 0;
  for (const [w, n] of Object.entries(eco.prod)) for (const i of WARES[w].inputs) if (i.ware === id) r += (n * i.amount) / WARES[w].cycle;
  return r;
}

/** Produktion je Sekunde einer Ware bei voller Auslastung */
export function outputRate(eco: NpcEco, id: string): number {
  const n = eco.prod[id] ?? 0;
  return n ? (n * charge(eco, id)) / WARES[id].cycle : 0;
}

/** Stück je Durchgang eines Moduls; ein Solarkraftwerk liefert nach dem Sonnenlicht im Sektor */
const charge = (eco: NpcEco, id: string): number => WARES[id].batch * (id === 'energycells' ? (eco.sun ?? 100) / 100 : 1);

/** Anteil der Produktion, den eigene Frachter zum Handelsposten bringen: Sonnenwerke liefern alles dorthin */
export const exportShare = (id: string): number => (WARES[id].inputs.length ? EXPORT_SHARE : 1);

/** Alle Vorprodukte der Fabrik (auch selbst hergestellte Zwischenprodukte) */
export function factoryInputs(eco: NpcEco): string[] {
  return [...new Set(Object.keys(eco.prod).flatMap((w) => WARES[w].inputs.map((i) => i.ware)))];
}

/** Lager der Fabrik passend zur Größe: Vorprodukte für 3 Stunden, Produkte für 4 Stunden (neue Spiele: S-/M-Lager) */
function ensureMarket(state: GameState, n: Factory): void {
  const eco = state.npcEco![n.id];
  const m = (state.markets[n.id] ??= {});
  const want = new Map<string, number>();
  for (const id of factoryInputs(eco)) want.set(id, inputRate(eco, id) * 3 * 3600);
  for (const id of Object.keys(eco.prod)) want.set(id, Math.max(want.get(id) ?? 0, outputRate(eco, id) * 4 * 3600));
  // Lager für Baumaterial: was für ein weiteres Modul nötig ist
  if (state.start) for (const [id, menge] of Object.entries(AUSBAU)) if (!want.has(id)) m[id] ??= { stock: 0, cap: menge, eq: 0 };
  const small = state.start ? npcStoreCaps([...want.keys()], Object.values(eco.prod).reduce((a, b) => a + b, 0), eco) : null;
  for (const [id, size] of want) {
    const cap = small ? small[id] : Math.max(baseDemand(id) * 2, size);
    // Neue Spiele: Rohstoffe knapp – die Fabrik wartet auf Lieferungen
    const fill = state.start && WARES[id].mined ? 0.1 : 0.3;
    if (!m[id]) m[id] = { stock: cap * fill, cap, eq: fill };
    else m[id].cap = Math.max(m[id].cap, cap);
  }
}

/** Ladung eines NPC-Frachters (Einheiten): höchstens die Hälfte des Lagerplatzes der Ware */
function haulLoad(m: Market | undefined, id: string): number {
  return Math.min(HAUL_M3 / WARES[id].volume, (m?.[id]?.cap ?? Infinity) * 0.5);
}

/**
 * Gegründete Fabriken in die Sektordaten eintragen (Karte, Märkte, Händler sehen sie dann wie alle anderen).
 * Vorher eingetragene eines anderen Spielstands werden entfernt.
 */
export function syncFounded(state: GameState): void {
  for (let i = NPC_STATIONS.length - 1; i >= 0; i--) if (NPC_STATIONS[i].founded) NPC_STATIONS.splice(i, 1);
  for (const id of Object.keys(NPC_MAP)) if (NPC_MAP[id].founded) delete NPC_MAP[id];
  for (const sec of SECTORS) sec.npcStations = sec.npcStations.filter((n) => !n.founded);
  for (const n of state.npcFounded ?? []) {
    NPC_STATIONS.push(n);
    NPC_MAP[n.id] = n;
    SECTOR_MAP[n.sector].npcStations.push(n);
  }
}

/** Alle Rohstofffelder laut Sektordaten (auch die nur in alten Spielständen vorhandenen) */
const ALL_FIELDS = Object.fromEntries(SECTORS.map((s) => [s.id, [...s.fields]]));

/** Felder passend zum Spielstand: neue Karte, wo der Spielstand sie hat, sonst die alte (mit Startwahl ohne die Altfelder) */
export function syncFields(state: GameState): void {
  for (const s of SECTORS) {
    const neu = state.start && state.alteFelder && !state.alteFelder.includes(s.id) ? FELDER_NEU[s.id] : undefined;
    s.fields = neu ? [...neu] : (ALL_FIELDS[s.id] ?? s.fields).filter((f) => !state.start || !f.legacy);
  }
}

/** Arbeitet hier eine eigene Station oder ein eigener Miner, oder gehört dem Spieler das Schürfrecht oder ein ausgebautes Feld? */
function genutzt(state: GameState, sec: string): boolean {
  const felder = (ALL_FIELDS[sec] ?? []).map((f) => f.id);
  return state.stations.some((x) => x.sector === sec) || state.ships.some((x) => x.sectorOrder?.sector === sec || felder.includes(x.miningField))
    || !!state.mineRights?.some((x) => x.startsWith(sec + ':')) || felder.some((id) => state.fieldUp?.[id]);
}
/**
 * Laufende Spielstände auf die neue Rohstoffkarte bringen: Sektoren, in denen der Spieler schon arbeitet, behalten ihre Felder, damit keine
 * Station und kein Miner plötzlich leer ausgeht. Überall sonst fördern die Familien nur noch dort, wo es sich lohnt.
 */
export function buendeleRohstoffe(state: GameState): void {
  if (!state.start || state.alteFelder) return;
  state.alteFelder = state.time > 0 ? Object.keys(FELDER_NEU).filter((x) => genutzt(state, x)) : [];
  syncFields(state);
  const neu = Object.keys(FELDER_NEU).filter((x) => !state.alteFelder!.includes(x));
  if (state.time > 0 && neu.length) log(state, `Die Familien haben kleine Rohstofffelder aufgegeben und fördern nur noch dort, wo viel liegt: ${neu.map((x) => `${sektorKurz(x)} (${SECTOR_MAP[x].schwerpunkt})`).join(', ')}. In Sektoren, in denen du eine Station oder einen Miner hast, bleibt alles, wie es war.`, 'info', true, { kind: 'sector', id: neu[0] });
}

/** Legt die Fabrikdaten an (neue Spiele und alte Spielstände) */
const PLATZ: Record<string, { x: number; z: number }> = {};

export function initNpcEconomy(state: GameState): void {
  state.npcEco ??= {};
  state.npcGrow ??= {};
  state.npcFound ??= {};
  syncFields(state);
  syncFounded(state);
  for (const n of npcFactories()) {
    // Neue Werke in alten Spielständen: Steht dort schon eine eigene Station, weichen sie aus
    if (n.ausweich) {
      const def = SECTOR_MAP[n.sector].npcStations.find((x) => x.id === n.id)!, platz = PLATZ[n.id] ??= { x: n.x, z: n.z };
      const zu = state.stations.some((st) => st.sector === n.sector && Math.hypot(st.x - platz.x, st.z - platz.z) < 35);
      for (const x of [n, def, NPC_MAP[n.id]]) Object.assign(x, zu ? n.ausweich : platz);
    }
    if (!state.npcEco[n.id]) {
      // Start: die ersten beiden Produkte mit je zwei Modulen, das dritte mit einem
      const prod = state.start && HALLEN[n.id] ? { ...HALLEN[n.id] } : Object.fromEntries(n.makes!.map((w, i) => [w, i < 2 ? 2 : 1]));
      state.npcEco[n.id] = { prod, t: {}, util: {}, grown: state.time, supply: {}, export: {} };
    }
    // Produkte, die die Fabrik laut Sektordaten nicht mehr herstellt (z. B. Siliziumscheiben, jetzt im Siliziumwerk), entfallen
    const eco = state.npcEco[n.id];
    eco.sun = sector(n.sector).sunlight;
    for (const w of Object.keys(eco.prod)) if (!n.makes!.includes(w)) delete eco.prod[w];
    // Neu hinzugekommene Produkte (z. B. Kühlmittel im Elektronikwerk) starten mit einem Modul
    for (const w of n.makes!) eco.prod[w] ??= 1;
    ensureMarket(state, n);
  }
}

export function isNpcFactory(state: GameState, key: string): boolean {
  return !!state.npcEco?.[key];
}

/** Durchschnittliche Auslastung einer NPC-Fabrik */
export function factoryUtil(eco: NpcEco): number {
  const ids = Object.keys(eco.prod);
  return ids.length ? ids.reduce((s, w) => s + (eco.util[w] ?? 0), 0) / ids.length : 0;
}

function produce(state: GameState, n: Factory, eco: NpcEco, dt: number): void {
  const m = state.markets[n.id], kraft = arbeitskraft(state, n.sector);
  for (const [w, count] of Object.entries(eco.prod)) {
    const def = WARES[w];
    const out = m[w];
    const possible = (dt * count * kraft) / def.cycle;
    eco.t[w] = (eco.t[w] ?? 0) + possible;
    let done = 0;
    while (eco.t[w] >= 1) {
      const ok = def.inputs.every((i) => (m[i.ware]?.stock ?? 0) >= i.amount) && out.stock + charge(eco, w) <= out.cap;
      // fehlt etwas, steht das Modul – die Zeit ist verloren
      if (!ok) { eco.t[w] = Math.min(eco.t[w], 1); break; }
      for (const i of def.inputs) m[i.ware].stock -= i.amount;
      out.stock += charge(eco, w);
      eco.t[w] -= 1;
      done++;
    }
    if (done) (eco.made ??= {})[w] = (eco.made[w] ?? 0) + done * charge(eco, w);
    // Auslastung: tatsächlich gelaufene Zyklen gegenüber möglichen, über etwa zwei Stunden gemittelt
    const k = Math.min(1, dt / 7200);
    eco.util[w] = Math.max(0, Math.min(1, (eco.util[w] ?? 0) + (done / Math.max(possible, 1e-9) - (eco.util[w] ?? 0)) * k));
  }
}

/** Eigener S-Sammler einer Fabrik: Ladung (m³) und Dauer einer Runde (s) – Feld anfliegen, sammeln, zurück */
export const OWN_MINER_LOAD_M3 = 2000;
export const OWN_MINER_TRIP = 9 * 60;

/** Fabrik mit eigenem Sammler: bringt den Rohstoff aus einem Feld im Sektor, solange Platz im Lager ist */
function ownMiner(state: GameState, n: Factory, eco: NpcEco, dt: number): void {
  if (!n.miner) return;
  const w = WARES[n.miner.ware];
  const m = state.markets[n.id];
  const f = sector(n.sector).fields.find((x) => x.ware === w.id);
  if (!w || !m?.[w.id] || !f) return;
  eco.minerT = (eco.minerT ?? 0) + dt;
  if (eco.minerT < OWN_MINER_TRIP) return;
  if (state.npcs.some((x) => x.kind === 'haul' && x.home === n.id && x.ware === w.id && x.phase !== 'out')) return;
  eco.minerT = 0;
  const amount = Math.min(OWN_MINER_LOAD_M3 / w.volume, m[w.id].cap - m[w.id].stock);
  if (amount < 1) return;
  const npc = makeNpc(state, { sector: n.sector, kind: 'haul', tx: n.x, tz: n.z, station: n.id, ware: w.id, amount, home: n.id });
  npc.x = f.x; npc.z = f.z;
  state.npcs.push(npc);
}

/** Eigene Frachter: Vorprodukte vom Handelsposten holen (höchstens drei zugleich), Produkte dorthin bringen (einer) */
function haul(state: GameState, n: Factory, eco: NpcEco, dt: number): void {
  const m = state.markets[n.id];
  const post = state.markets[n.sector];
  const ts = sector(n.sector).tradeStation;
  // unterwegs = auf dem Hinflug oder angedockt; auf dem Rückweg zählt der Frachter nicht mehr
  const inFlight = (to: string) => state.npcs.some((x) => x.kind === 'haul' && x.home === n.id && x.station === to && x.phase !== 'out');
  const own = new Set(Object.keys(eco.prod));
  // Vorprodukte (nur, was die Fabrik nicht selbst herstellt)
  for (const id of factoryInputs(eco)) {
    if (own.has(id)) continue;
    const load = haulLoad(m, id);
    eco.supply[id] = Math.min(load * 2, (eco.supply[id] ?? 0) + selfShare(state, id) * inputRate(eco, id) * dt);
  }
  // Neue Spiele: mehrere Frachter – eine Fabrik mit fünf Vorprodukten kommt mit einem Schiff nicht aus. Je Ware fliegt nur einer, sperrige Rohstoffe
  // dürfen mehrere holen
  const bringt = state.npcs.filter((x) => x.kind === 'haul' && x.home === n.id && x.station === n.id && x.phase !== 'out').map((x) => x.ware);
  if (bringt.length < (state.start ? HOLT : 1)) {
    // zuerst, was am knappsten ist (volle Lager nicht weiter auffüllen)
    const fill = (id: string) => (m[id] ? m[id].stock / m[id].cap : 1);
    const fehlt = Object.entries(eco.supply)
      .filter(([id, b]) => fill(id) < 0.8 && b >= haulLoad(m, id) * 0.4 && (WARES[id].mined || !bringt.includes(id)))
      .sort((a, b) => fill(a[0]) - fill(b[0]));
    // Ist das Knappste gerade nirgends zu haben, holt der Frachter das Nächste, statt zu warten
    for (const [id, budget] of fehlt) {
      const load = haulLoad(m, id);
      // Eigene Station mit Verkaufsorder, die nicht mehr verlangt als der Handelsposten: dort kauft der Frachter direkt
      const room0 = m[id] ? m[id].cap - m[id].stock : 0;
      const offer = bestSellOrder(state, n.sector, id, Math.min(load * 0.4, room0));
      if (offer && room0 >= load * 0.4 && offer.price <= marketPrice(state, n.sector, id)) {
        const amount = Math.min(budget, load, room0, sellableStock(offer.st, id));
        offer.st.inventory[id] -= amount;
        const value = amount * offer.price;
        book(state, value, 'station', `Verkaufsorder ${WARES[id].name}: ${n.name} holt an ${offer.st.name}`, { kind: 'station', id: offer.st.id }, amount);
        state.totals.sold += value;
        offer.st.income += value;
        eco.supply[id] = budget - amount;
        const npc = makeNpc(state, { sector: n.sector, kind: 'haul', tx: n.x, tz: n.z, station: n.id, ware: id, amount, home: n.id });
        npc.x = offer.st.x; npc.z = offer.st.z;
        state.npcs.push(npc);
        recordFlow(state, endOf(state, { kind: 'station', id: offer.st.id }), endOf(state, { kind: 'market', sector: n.sector, market: n.id }), id, amount, 'npc');
        emit({ type: 'sale', station: offer.st.id, sector: offer.st.sector, x: offer.st.x, z: offer.st.z, value });
        break;
      }
      // Bezug vom eigenen Handelsposten oder – wenn dort zu wenig liegt – von einem Nachbarsektor
      // (so kommen z. B. Siliziumscheiben aus Zhin zum Elektronikwerk in Tharka's Cascade)
      const room = m[id] ? m[id].cap - m[id].stock : 0;
      const src = [n.sector, ...sector(n.sector).links].filter((k) => state.markets[k]?.[id])
        .map((k) => ({ k, amount: Math.min(budget, load, state.markets[k][id].stock * 0.5, room) }))
        .sort((a, b) => Number(b.k === n.sector && b.amount >= load * 0.4) - Number(a.k === n.sector && a.amount >= load * 0.4) || b.amount - a.amount)[0];
      // erst losfliegen, wenn sich die Fahrt lohnt (mindestens 40 % einer Ladung)
      if (src && src.amount >= load * 0.4) {
        const amount = src.amount;
        state.markets[src.k][id].stock -= amount;
        eco.supply[id] = budget - amount;
        const npc = makeNpc(state, { sector: n.sector, kind: 'haul', tx: n.x, tz: n.z, station: n.id, ware: id, amount, home: n.id });
        const g = src.k === n.sector ? null : gatesOf(n.sector).find((x) => x.to === src.k);
        if (g) { npc.x = g.x * 0.96; npc.z = g.z * 0.96; } else { npc.x = ts.x; npc.z = ts.z; }
        state.npcs.push(npc);
        break;
      }
    }
  }
  // Produkte zum Handelsposten
  for (const id of own) {
    const load = haulLoad(m, id);
    // unabhängig von der Auslastung, sonst bleibt eine volle Fabrik für immer stehen
    eco.export[id] = Math.min(load * 2, (eco.export[id] ?? 0) + exportShare(id) * outputRate(eco, id) * dt);
  }
  if (!inFlight(n.sector) && post) {
    // zuerst das Produkt mit dem vollsten Lager
    const full = (id: string) => (m[id] ? m[id].stock / m[id].cap : 0);
    // Abgegeben wird nur der Überschuss: Zwischenprodukte, die die Fabrik selbst weiterverarbeitet, bleiben im Lager
    const spare = (id: string) => Math.max(0, (m[id]?.stock ?? 0) - factoryReserve(state, n.id, id));
    // Energie nur, bis der Posten seinen üblichen Vorrat hat – mehr braucht dort niemand
    // Fabrikwaren: Ist das Lager am Posten gut gefüllt, bleibt die Ware im Werk, bis ein Händler sie holt
    const satt = (id: string) => !!post[id] && post[id].stock >= (manufactured(id) ? (state.start ? 0.55 : 9) : post[id].eq) * post[id].cap;
    const pick = Object.entries(eco.export)
      .filter(([id, b]) => !satt(id) && b >= haulLoad(m, id) * 0.4 && spare(id) >= haulLoad(m, id) * 0.4)
      .sort((a, b) => full(b[0]) - full(a[0]))[0];
    if (pick) {
      const [id, budget] = pick;
      const load = haulLoad(m, id);
      const amount = Math.min(budget, load, spare(id));
      // Ziel: wer am meisten zahlt – eine eigene Station mit Kauforder über dem Preis des Handelspostens bekommt die Ladung direkt
      const order = bestBuyOrder(state, n.sector, id, amount * 0.5);
      if (amount >= load * 0.5 && order && order.price > marketPrice(state, n.sector, id)) {
        m[id].stock -= amount;
        eco.export[id] = budget - amount;
        const dp = dockPoint(order.st, 'npc' + state.nextId);
        const npc = makeNpc(state, { sector: n.sector, kind: 'haul', tx: dp.x, tz: dp.z, station: order.st.id, ware: id, amount, home: n.id, price: order.price });
        npc.x = n.x; npc.z = n.z;
        state.npcs.push(npc);
      } else if (amount >= load * 0.5 && post[id]) {
        m[id].stock -= amount;
        eco.export[id] = budget - amount;
        // Handelsposten: der eigene oder ein Nachbarsektor, wenn die Ware dort deutlich knapper ist (≥ 10 % teurer) –
        // so kommt z. B. Claytronik aus Tharka's Cascade auch nach Zhin
        const own = marketPrice(state, n.sector, id);
        const far = sector(n.sector).links.filter((l) => manufactured(id) && state.markets[l]?.[id] && marketRoom(state, l, id) >= amount)
          .map((l) => ({ l, p: marketPrice(state, l, id) })).sort((a, b) => b.p - a.p)[0];
        if (far && far.p >= own * 1.1) {
          const fts = sector(far.l).tradeStation;
          const g = gatesOf(far.l).find((x) => x.to === n.sector);
          const npc = makeNpc(state, { sector: far.l, kind: 'haul', tx: fts.x, tz: fts.z, station: far.l, ware: id, amount, home: n.id });
          if (g) { npc.x = g.x * 0.96; npc.z = g.z * 0.96; }
          state.npcs.push(npc);
        } else {
          const npc = makeNpc(state, { sector: n.sector, kind: 'haul', tx: ts.x, tz: ts.z, station: n.sector, ware: id, amount, home: n.id });
          npc.x = n.x; npc.z = n.z;
          state.npcs.push(npc);
        }
      }
    }
  }
}

/** Eigene Station im Sektor mit der günstigsten Verkaufsorder für die Ware (braucht Dock und Vorrat über dem Behalten-Anteil) */
export function bestSellOrder(state: GameState, sec: string, id: string, min: number): { st: Station; price: number } | null {
  let best: { st: Station; price: number } | null = null;
  for (const st of state.stations) {
    if (st.sector !== sec || !hasDockFor(st, 'M')) continue;
    const rule = tradeRule(st, id);
    if (!rule.sell || rule.sellPrice == null || sellableStock(st, id) < Math.max(1, min)) continue;
    if (!best || rule.sellPrice < best.price) best = { st, price: rule.sellPrice };
  }
  return best;
}

/** Eigene Station im Sektor mit der höchsten Kauforder für die Ware (braucht Dock und Bedarf) */
export function bestBuyOrder(state: GameState, sec: string, id: string, min: number): { st: Station; price: number } | null {
  let best: { st: Station; price: number } | null = null;
  for (const st of state.stations) {
    if (st.sector !== sec || !hasDockFor(st, 'M')) continue;
    const rule = tradeRule(st, id);
    if (!rule.buy || rule.price == null) continue;
    if (wanted(state, st, id, false, true) < min || state.credits < rule.price * min) continue;
    if (!best || rule.price > best.price) best = { st, price: rule.price };
  }
  return best;
}

/** Schmelzofen, der Verschnitt der Werften und Wracks aufkauft */
const SCHMELZE = 'tkr-legierung';
/** Was beim Bauen abfällt oder nach einem Gefecht herumtreibt, bringt ein Schlepper zum Ofen nach Tkr (Stück Rohschrott) */
export function schrottFuhre(state: GameState, sec: string, stueck: number): void {
  const n = NPC_MAP[SCHMELZE];
  if (!state.start || !state.markets[SCHMELZE]?.rawscrap || stueck < 1) return;
  const weg = sectorPath(sec, n.sector), g = weg.length > 1 ? gatesOf(n.sector).find((x) => x.to === weg[weg.length - 2]) : undefined;
  const npc = makeNpc(state, { sector: n.sector, kind: 'haul', tx: n.x, tz: n.z, station: n.id, ware: 'rawscrap', amount: Math.round(stueck), home: 'schrott' });
  if (g) { npc.x = g.x * 0.96; npc.z = g.z * 0.96; }
  state.npcs.push(npc);
}

/** Liegt genug Baumaterial für ein weiteres Modul bereit? */
export const ausbauBereit = (state: GameState, key: string): boolean => Object.entries(AUSBAU).every(([id, menge]) => (state.markets[key]?.[id]?.stock ?? 0) >= menge * 0.98);

/** Ausbau: gut ausgelastete Fabriken bekommen ein Modul für das Produkt, das am Handelsposten am meisten fehlt */
function grow(state: GameState, n: Factory, eco: NpcEco): void {
  if (state.time - eco.grown < GROW_CHECK) return;
  eco.grown = state.time;
  const total = Object.values(eco.prod).reduce((s, v) => s + v, 0);
  // Neue Spiele: Es genügt, wenn eine der Waren gut läuft – ausgebaut wird dann genau diese
  const gut = Object.keys(eco.prod).filter((x) => !state.start || (eco.util[x] ?? 0) >= 0.6);
  if (total >= MAX_MODULES || !gut.length || (!state.start && factoryUtil(eco) < GROW_UTIL)) return;
  // Ein Sonnenwerk wächst nur, wenn am Handelsposten wirklich Energie fehlt
  if (eco.prod.energycells && (state.markets[n.sector]?.energycells?.stock ?? 0) > (state.markets[n.sector]?.energycells?.cap ?? 0) * 0.3) return;
  const f = sector(n.sector).faction;
  if (state.time - (state.npcGrow![f] ?? -Infinity) < (state.start ? FACTION_GROW_GAP / 3 : FACTION_GROW_GAP)) return;
  // Neue Spiele: Ohne Baumaterial kein Ausbau – jemand muss es liefern
  const lager = state.markets[n.id];
  if (state.start) {
    if (!ausbauBereit(state, n.id)) return;
    for (const [id, menge] of Object.entries(AUSBAU)) lager[id].stock = Math.max(0, lager[id].stock - menge);
  }
  const post = state.markets[n.sector];
  const ratio = (w: string) => (post?.[w] ? post[w].stock / post[w].cap : 0.5);
  const w = gut.sort((a, b) => ratio(a) - ratio(b) || a.localeCompare(b))[0];
  eco.prod[w]++;
  state.npcGrow![f] = state.time;
  ensureMarket(state, n);
  log(state, `${n.name} baut ein weiteres Modul für ${WARES[w].name} aus.`, 'info', true, { kind: 'market', key: n.id });
}

/** Waren, die eine neue Fabrik herstellen könnte: gefertigt (keine Rohstoffe, keine Energie), Vorprodukte erhältlich */
function foundable(): string[] {
  return Object.values(WARES).filter((w) => w.cycle > 0 && w.inputs.length && !w.mined && w.id !== 'energycells' && !UNTRADED_WARES.has(w.id) && w.tier >= 1 && w.tier <= 3).map((w) => w.id);
}

/** Freier Platz im Sektor: Abstand zu Stationen, Handelsposten und Toren */
function freeSpot(state: GameState, sec: string): { x: number; z: number } | null {
  const s = sector(sec);
  const taken = [
    { x: s.tradeStation.x, z: s.tradeStation.z },
    ...s.npcStations.map((n) => ({ x: n.x, z: n.z })),
    ...gatesOf(sec).map((g) => ({ x: g.x, z: g.z })),
    ...state.stations.filter((st) => st.sector === sec).map((st) => ({ x: st.x, z: st.z })),
    ...s.fields.map((f) => ({ x: f.x, z: f.z, r: f.r })),
  ];
  for (let i = 0; i < 60; i++) {
    const a = rand(state) * Math.PI * 2, r = SECTOR_RADIUS * (0.2 + rand(state) * 0.5);
    const p = { x: Math.round(Math.cos(a) * r), z: Math.round(Math.sin(a) * r) };
    if (taken.every((t) => Math.hypot(t.x - p.x, t.z - p.z) > 45 + ('r' in t ? (t.r as number) : 0))) return p;
  }
  return null;
}

/**
 * Gründung: Eine Fraktion baut langsam neue Fabriken für Waren, die in ihren Sektoren fehlen und noch keine ihrer
 * Fabriken herstellt – bevorzugt, was ihre Sektoren als Bedarf melden oder an ihren Handelsposten teuer ist.
 */
function found(state: GameState): void {
  const erst = state.start ? FOUND_FIRST_NEU : FOUND_FIRST, abstand = state.start ? FOUND_GAP_NEU : FOUND_GAP;
  if (state.time < erst) return;
  for (const f of Object.keys(FACTIONS) as (keyof typeof FACTIONS)[]) {
    const mine = (state.npcFounded ?? []).filter((n) => sector(n.sector).faction === f);
    if (mine.length >= FOUND_MAX) continue;
    if (state.time - (state.npcFound![f] ?? erst - abstand) < abstand) continue;
    const secs = SECTORS.filter((s) => s.faction === f && s.npcStations.length < SECTOR_MAX);
    if (!secs.length) continue;
    state.npcFound![f] = state.time;
    const made = new Set(npcFactories().filter((n) => sector(n.sector).faction === f).flatMap((n) => n.makes!));
    const score = (w: string) => {
      let v = 0;
      for (const s of SECTORS.filter((x) => x.faction === f)) {
        if (s.demand.includes(w)) v += 2;
        const m = state.markets[s.id]?.[w];
        if (m) v += 1 - m.stock / m.cap;
      }
      return v;
    };
    // Rohstoffe sind schwer und billig: Verarbeitet wird, wo sie liegen, höchstens einen Sektor weiter
    const roh = (x: string) => WARES[x].inputs.filter((i) => WARES[i.ware].mined).map((i) => i.ware);
    const hat = (s: { fields: { ware: string }[] }, x: string) => s.fields.some((q) => q.ware === x);
    const geht = (x: string) => secs.some((s) => roh(x).every((y) => hat(s, y) || s.links.some((l) => hat(sector(l), y))) && (!roh(x).length || roh(x).some((y) => hat(s, y))));
    const w = foundable().filter((x) => !made.has(x) && geht(x)).sort((a, b) => score(b) - score(a) || a.localeCompare(b))[0];
    if (!w) continue;
    // Sektor: der mit den meisten eigenen Rohstoffen dafür, dann der mit dem größten Bedarf an der Ware, sonst der mit den wenigsten NPC-Stationen
    const liegt = (s: (typeof secs)[number]) => roh(w).filter((y) => hat(s, y)).length;
    const sec = [...secs].sort((a, b) => liegt(b) - liegt(a) || Number(b.demand.includes(w)) - Number(a.demand.includes(w)) || a.npcStations.length - b.npcStations.length || a.id.localeCompare(b.id))[0];
    const spot = freeSpot(state, sec.id);
    if (!spot) continue;
    const buys = [...new Set([...WARES[w].inputs.map((i) => i.ware), 'energycells', ...Object.keys(AUSBAU).filter((x) => x !== w)])];
    const n: Factory = { id: `npc-${sec.id}-${w}`, name: `${PLACE[sec.id] ?? sec.name}-Werk für ${WARES[w].name}`, kind: 'factory', x: spot.x, z: spot.z, buys, makes: [w], founded: true, sector: sec.id };
    if (NPC_MAP[n.id]) continue;
    (state.npcFounded ??= []).push(n);
    syncFounded(state);
    state.npcEco![n.id] = { prod: { [w]: 2 }, t: {}, util: {}, grown: state.time, supply: {}, export: {} };
    ensureMarket(state, n);
    log(state, `${FACTIONS[f].name}: neue Fabrik „${n.name}“ in ${sec.name} – stellt ${WARES[w].name} her und kauft ${buys.filter((b) => b !== 'energycells').map((b) => WARES[b].name).join(', ')}.`, 'info', true, { kind: 'market', key: n.id });
  }
}

export function stepNpcEconomy(state: GameState, dt: number): void {
  if (!state.npcEco) initNpcEconomy(state);
  for (const n of npcFactories()) {
    const eco = state.npcEco![n.id];
    if (!eco) continue;
    produce(state, n, eco, dt);
    haul(state, n, eco, dt);
    ownMiner(state, n, eco, dt);
    grow(state, n, eco);
  }
  stepNachschub(state, dt);
  found(state);
}
