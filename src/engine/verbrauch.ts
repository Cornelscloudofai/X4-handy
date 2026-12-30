// Wohin die Waren am Ende fließen (neue Spiele). Drei Dinge verbrauchen wirklich etwas:
//   Menschen  – Bewohner essen, trinken, werden krank und flicken ihre Häuser (hier)
//   Krieg     – Werften bauen Schiffe, Wachen halten sie in Schuss, Gefechte kosten beides (werften.ts, flotten.ts)
//   Ausbau    – Fabriken wachsen nur mit geliefertem Baumaterial (npcEconomy.ts)
// Alles andere ist Durchgang: Der Handelsposten lagert nur, was Händler (haendler.ts) weitertragen.
import { BEDARF, EINWOHNER, GRUND, SIEDLUNG, sortiment } from '../data/sortiment';
import { NPC_MAP, NPC_STATIONS, SECTORS, SECTOR_MAP, marketInfo } from '../data/sectors';
import { UNTRADED_WARES, WARES } from '../data/wares';
import { manufactured } from './economy';
import { inputRate, outputRate } from './npcEconomy';
import type { GameState } from './types';
import { clamp, log } from './util';

const STUNDE = 3600;
/** So lange soll das Lager eines Handelspostens bzw. einer Station reichen, wenn es voll ist (h) */
const VORRAT_POSTEN = 14, VORRAT_STATION = 9;
/** Was kein Bewohner und keine Fabrik im Sektor braucht, geht in kleinen Mengen mit dem Fernhandel weg (Cr je Stunde und Ware) */
const FERNHANDEL = 5000;
/** Mehr Stück je Stunde nimmt der Fernhandel nicht, auch wenn die Ware billig ist (Raketenteile) */
const FERNHANDEL_STUECK = 300;
/**
 * So viel mal mehr verbrauchen Bewohner, Wachen und Fernhandel als in der ersten Fassung. Damals gingen in allen Sektoren zusammen nur 16 Ladungen
 * eines M-Frachters je Stunde weg, verteilt auf 50 Waren: Die Fabriken standen mit vollen Lagern still, und große Frachter fanden keine volle Ladung.
 */
const VERBRAUCH = 2.5;
/** Darunter gibt niemand den letzten Rest her */
const BODEN = 0.03;

export interface Leute { n: number; satt: number }

/** Einwohner oder Besatzung eines Orts (0 = dort wohnt niemand) */
export function leute(state: GameState, key: string): Leute {
  const l = state.leute?.[key];
  return l ?? { n: EINWOHNER[key] ?? 0, satt: 0.6 };
}

/** Jenseits der alten Tore: kleine Außenposten ohne eigene Zahlen */
const kopf = (state: GameState, key: string): number => leute(state, key).n || (SECTOR_MAP[key] ? 1500 : 0);

/**
 * Verbrauch einer Ware an einem Ort in Stück je Stunde, solange dort genug liegt. Nur, was wirklich verschwindet: Essen, Reparaturen,
 * Fernhandel. Was Werften verbauen und Fabriken verarbeiten, rechnen werften.ts und npcEconomy.ts selbst ab.
 */
export function verbrauch(state: GameState, key: string, ware: string): number {
  if (!manufactured(ware) || state.npcEco?.[key]) return 0;
  const n = kopf(state, key) / 1000, post = !!SECTOR_MAP[key], def = NPC_MAP[key];
  let r = n * (BEDARF[ware] ?? 0);
  if (post) {
    r += n * (SIEDLUNG[ware] ?? 0);
    if (!r) r = Math.min(FERNHANDEL_STUECK, FERNHANDEL / WARES[ware].price.avg);
    // Gefragtes geht in diesem Sektor schneller weg
    if (SECTOR_MAP[key].demand.includes(ware)) r *= 1.5;
  } else if (def?.kind === 'defence') r += WACHE[ware] ?? 0;
  return r * VERBRAUCH;
}
/** Wachstationen: Übungen, Wartung und Verschleiß je Stunde – Gefechte kommen dazu (flotten.ts) */
export const WACHE: Record<string, number> = { missilecomponents: 220, weaponscomponents: 9, turretcomponents: 9, shieldcomponents: 14, foodrations: 60 };

/** Durchsatz der Fabriken im Sektor an ihrem Handelsposten (Stück je Stunde bei halber Kraft): bestimmt die Lagergröße für Vor- und Zwischenprodukte */
function durchsatz(state: GameState, sec: string, ware: string): number {
  let r = 0;
  for (const n of NPC_STATIONS) { const eco = n.sector === sec ? state.npcEco?.[n.id] : undefined; if (eco) r += inputRate(eco, ware) + outputRate(eco, ware); }
  return r * STUNDE * 0.5;
}
/** Anteil am Umschlag der Nachbarsektoren, der hier durchgereicht wird: Ketten laufen über mehrere Sektoren, dafür braucht der Posten dazwischen Platz */
const DURCHREISE = 0.4;

/** Lagergröße einer Ware: passend zu dem, was dort verbraucht und umgeschlagen wird. Kleine Lager sind schnell voll – dann sinkt der Preis */
export function lagerGroesse(state: GameState, key: string, ware: string): number {
  const v = WARES[ware].volume;
  if (SECTOR_MAP[key]) return Math.round(Math.max(verbrauch(state, key, ware) * VORRAT_POSTEN + (durchsatz(state, key, ware) + DURCHREISE * SECTOR_MAP[key].links.reduce((a, l) => a + durchsatz(state, l, ware), 0)) * 4, 12_000 / v, 25));
  return Math.round(Math.max(verbrauch(state, key, ware) * VORRAT_STATION, 4000 / v, 12));
}

/** Handelsposten auf ihr Sortiment und die passende Lagergröße bringen; Waren, die ein eigenes Schiff dort gerade handelt, bleiben */
export function ordneMaerkte(state: GameState): void {
  if (!state.start) return;
  const genutzt = new Set<string>();
  for (const s of state.ships) {
    if (s.route) for (const e of [s.route.from, s.route.to, ...(s.route.alt ?? [])]) if (e.kind === 'market') genutzt.add(`${e.market ?? e.sector}:${s.route.ware}`);
    if (s.cargo) for (const x of SECTORS) genutzt.add(`${x.id}:${s.cargo.ware}`);
  }
  for (const c of state.contracts) if (c.status === 'offer' || c.status === 'active') genutzt.add(`${c.market ?? c.sector}:${c.ware}`);
  for (const s of SECTORS) {
    const m = state.markets[s.id], liste = sortiment(s.id);
    if (!m || !liste) continue;
    for (const id of Object.keys(m)) if (!liste.has(id) && !genutzt.has(`${s.id}:${id}`)) delete m[id];
    for (const id of liste) {
      if (UNTRADED_WARES.has(id) || !WARES[id]) continue;
      if (!manufactured(id)) { m[id] ??= { stock: 0, cap: 4000, eq: 0.5 }; continue; }
      const cap = lagerGroesse(state, s.id, id), alt = m[id];
      if (!alt) m[id] = { stock: cap * 0.2, cap, eq: 0.3 };
      else if (alt.cap > cap * 1.05 || alt.cap < cap * 0.95) { alt.stock = Math.min(alt.stock, cap * 0.9); alt.cap = cap; }
    }
  }
  for (const n of NPC_STATIONS) {
    const m = state.markets[n.id];
    if (!m || state.npcEco?.[n.id]) continue;
    for (const id of n.buys) {
      if (!WARES[id]) continue;
      const cap = Math.max(lagerGroesse(state, n.id, id), n.kind === 'wharf' ? 6500 / WARES[id].volume : 0);
      m[id] ??= { stock: cap * 0.15, cap, eq: 0.2 };
      if (m[id].cap < cap) m[id].cap = Math.round(cap);
    }
  }
}

const TAKT = 20;
/** Bewohner verbrauchen ihre Vorräte; wer satt ist, bekommt Kinder und Zuzug, wer hungert, zieht fort */
export function stepVerbrauch(state: GameState, dt: number): void {
  if (!state.start) return;
  state.verbrauchT = (state.verbrauchT ?? 0) + dt;
  if (state.verbrauchT < TAKT) return;
  const t = state.verbrauchT;
  state.verbrauchT = 0;
  for (const key of [...SECTORS.map((s) => s.id), ...NPC_STATIONS.map((n) => n.id)]) {
    const m = state.markets[key];
    if (!m || state.npcEco?.[key]) continue;
    let da = 0, soll = 0;
    for (const id in m) {
      const r = verbrauch(state, key, id);
      if (!r) continue;
      const boden = m[id].cap * BODEN, weg = Math.min(Math.max(0, m[id].stock - boden), (r * t) / STUNDE);
      m[id].stock -= weg;
      if (GRUND.includes(id)) { soll++; da += clamp((m[id].stock - boden) / Math.max(1, r * 4), 0, 1); }
    }
    if (soll) wachse(state, key, da / soll, t);
  }
}

/** Je Tag höchstens so viel mehr bzw. weniger Einwohner */
const WACHSTUM = 0.03, ABWANDERUNG = 0.05;
function wachse(state: GameState, key: string, satt: number, t: number): void {
  const basis = EINWOHNER[key];
  if (!basis) return;
  const l = ((state.leute ??= {})[key] ??= { n: basis, satt: 0.6 });
  const vorher = l.satt;
  l.satt += (satt - l.satt) * Math.min(1, t / (3 * STUNDE));
  const d = l.satt > 0.6 ? WACHSTUM * ((l.satt - 0.6) / 0.4) : -ABWANDERUNG * ((0.6 - l.satt) / 0.6);
  l.n = clamp(l.n * (1 + (d * t) / 86400), basis * 0.4, basis * 2.5);
  const name = marketInfo(key).name;
  if (vorher >= 0.25 && l.satt < 0.25) log(state, `${name}: Die Vorräte sind fast weg, die ersten Familien packen. Gesucht: ${mangel(state, key).slice(0, 2).map((w) => WARES[w].name).join(' und ')}.`, 'warn', false, { kind: 'market', key });
  if (vorher < 0.8 && l.satt >= 0.8 && NPC_MAP[key]?.kind === 'habitat') log(state, `${name}: Die Regale sind voll. Es ziehen wieder Leute zu.`, 'good', false, { kind: 'market', key });
}

/** Grundnahrung, die an einem Ort knapp ist, das Knappste zuerst */
export function mangel(state: GameState, key: string): string[] {
  const m = state.markets[key];
  if (!m) return [];
  const h = (id: string): number => (m[id].stock - m[id].cap * BODEN) / Math.max(0.01, verbrauch(state, key, id));
  return GRUND.concat('foodrations').filter((id) => m[id] && verbrauch(state, key, id) > 0 && h(id) < 3).sort((a, b) => h(a) - h(b));
}

/** Wer hungert, arbeitet langsamer: Tempo der Fabriken im Sektor (0,8 … 1) */
export const arbeitskraft = (state: GameState, sec: string): number => (state.start && EINWOHNER[sec] ? 0.8 + 0.2 * clamp(leute(state, sec).satt / 0.6, 0, 1) : 1);
