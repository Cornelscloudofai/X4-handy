// Bekanntschaften (neue Spiele): Aus der Ferne weiß man nur, womit eine Station handelt. Beim ersten Andocken begrüßt dich jemand, und du kennst
// die Mengen. Wer oft liefert, wird Stammkunde und bekommt laufend frische Zahlen. Wer fast dazugehört, wird um Gefallen gebeten.
import { NPC_MAP, SECTOR_MAP, marketInfo } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { UNTRADED_WARES, WARES } from '../data/wares';
import { wareSellers } from './contracts';
import { marketPrice, marketRoom } from './economy';
import { offen } from './guide';
import type { Contract, GameState } from './types';
import { fehlt } from './werften';

export interface Kontakt { seit: number; pkt: number; /** erreichte Stufe, damit jede Meldung nur einmal kommt */ stufe: Stufe }
export type Stufe = 0 | 1 | 2 | 3;
export const STUFEN = ['Noch nie dort gewesen', 'Bekannt', 'Stammkunde', 'Vertraut'] as const;
/** Punkte für Stammkunde und Vertraut: eine volle Ladung zählt etwa einen Punkt */
export const AB = [0, 0, 6, 20] as const;
export interface Gruss { key: string; art: 'neu' | 'stamm' | 'freund' | 'bitte'; auftrag?: number }

export const kontakt = (state: GameState, key: string): Kontakt | undefined => state.kontakte?.[key];
export const stufe = (state: GameState, key: string): Stufe => state.kontakte?.[key]?.stufe ?? 0;
/** Weg zur nächsten Stufe (0 … 1) */
export function weiterAnteil(state: GameState, key: string): number {
  const k = kontakt(state, key);
  if (!k || k.stufe === 3) return k ? 1 : 0;
  const von = AB[k.stufe], bis = AB[k.stufe + 1];
  return Math.min(1, Math.max(0, (k.pkt - von) / (bis - von)));
}
export const istStation = (key: string): boolean => !!NPC_MAP[key] || !!SECTOR_MAP[key];

const melde = (state: GameState, g: Gruss): void => { (state.gruss ??= []).push(g); if (state.gruss.length > 6) state.gruss.shift(); };

/** Ein eigenes Schiff hat angedockt */
export function besuch(state: GameState, key: string): void {
  // Im geführten Anfang erzählen Vesh und Sae genug; bekannt macht man sich danach
  if (!state.start || !istStation(key) || !offen(state, 'mehr')) return;
  const k = (state.kontakte ??= {});
  if (k[key]) return;
  k[key] = { seit: state.time, pkt: 0, stufe: 1 };
  melde(state, { key, art: 'neu' });
}

/** Lieferungen, erfüllte Bitten und Hilfe im Gefecht zählen dauerhaft */
export function stationsPlus(state: GameState, key: string, n: number): void {
  const k = state.kontakte?.[key];
  if (!k) return;
  k.pkt = Math.max(0, k.pkt + n);
  const neu = (k.pkt >= AB[3] ? 3 : k.pkt >= AB[2] ? 2 : 1) as Stufe;
  // Einmal erreicht, bleibt erreicht: Freunde vergessen einen nicht wegen einer schlechten Woche
  if (neu <= k.stufe) return;
  k.stufe = neu;
  melde(state, { key, art: neu === 3 ? 'freund' : 'stamm' });
}

const TAKT = 12 * 60;
/** Ab und zu bittet jemand, der dir vertraut, direkt um eine Ladung – bevor es auf der Tafel steht */
export function stepKontakte(state: GameState, dt: number): void {
  if (!state.kontakte) return;
  state.bitteT = (state.bitteT ?? TAKT) - dt;
  if (state.bitteT > 0) return;
  state.bitteT = TAKT;
  if (state.contracts.some((c) => c.bitte && (c.status === 'offer' || c.status === 'active'))) return;
  const c = bitte(state);
  if (!c) return;
  state.contracts.push(c);
  melde(state, { key: c.market ?? c.sector, art: 'bitte', auftrag: c.id });
  state.bitteT = TAKT * 3;
}

/** Größter Engpass bei jemandem, der dir vertraut, passend zu deinem größten Frachter */
export function bitte(state: GameState): Contract | null {
  const schiffe = state.ships.map((s) => SHIP_MAP[s.cls]).filter((c) => c.role === 'trader' && c.storage === 'Container');
  if (!schiffe.length) return null;
  const cls = schiffe.reduce((a, b) => (b.capacity > a.capacity ? b : a));
  let best: { key: string; ware: string; n: number; wert: number } | null = null;
  for (const [key, k] of Object.entries(state.kontakte ?? {})) {
    const m = state.markets[key];
    if (k.stufe < 3 || !m) continue;
    const bau = state.werften?.[key]?.bau, dringend = new Set(bau ? fehlt(state, key, bau).filter((x) => x.pflicht).map((x) => x.ware) : []);
    for (const w of NPC_MAP[key]?.buys ?? Object.keys(m)) {
      if (!m[w] || UNTRADED_WARES.has(w) || WARES[w].storage !== 'Container') continue;
      const leer = 1 - m[w].stock / m[w].cap, n = Math.floor(Math.min(cls.capacity / WARES[w].volume, marketRoom(state, key, w)));
      if (leer < 0.7 && !dringend.has(w)) continue;
      const q = wareSellers(state, w, key).find((x) => x.stock >= n * 0.4), wert = n * WARES[w].price.avg * (dringend.has(w) ? 3 : 1) * leer;
      if (!q || q.price > marketPrice(state, key, w) || n < 1) continue;
      if (!best || wert > best.wert) best = { key, ware: w, n, wert };
    }
  }
  if (!best) return null;
  const o = marketInfo(best.key), preis = marketPrice(state, best.key, best.ware);
  return {
    id: state.nextId++, sector: o.sector, market: SECTOR_MAP[best.key] ? undefined : best.key, ware: best.ware, amount: best.n, delivered: 0,
    reward: Math.round((best.n * preis * 1.25) / 100) * 100, rep: 1, deadline: state.time + 90 * 60, duration: 2 * 3600, status: 'offer', title: `Bitte: ${WARES[best.ware].name}`, size: cls.size, bitte: true,
  };
}
