/**
 * Flugbuch: mit welchem Schiff welcher Einsatz auf welcher Stufe geflogen wurde und wie es ausging. Eigener Speicher neben
 * den Bestwerten (records.ts), die weiter für alle Schiffe zusammen gelten und Stufe 4 und 5 freischalten.
 */
import type { GameResult, Level, Mode } from './common';

const KEY = 'x4-sektorbau-flugbuch';
export interface Flight {
  /** beste Runde: Sterne, Punkte, Resthülle (0 … 1) */ stars: number; points: number; hull: number | null;
  /** Flüge, davon geschafft */ n: number; wins: number;
  /** wie oft es wie ausging („Gegner zerstört“, „geschafft“ …) */ how: Record<string, number>;
  /** Tag des ersten Erfolgs und des letzten Flugs (JJJJ-MM-TT) */ first: string | null; last: string;
}
/** „mamba|pirates@station|3|normal“ → Eintrag */
type Book = Record<string, Flight>;
let mem: Book | null = null;
function load(): Book {
  if (mem) return mem;
  try { mem = (JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') ?? {}) as Book; } catch { mem = {}; }
  return mem;
}
function save(): void { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(load())); } catch { /* Speicher nicht verfügbar */ } }
const id = (ship: string, key: string, level: Level, mode: Mode): string => `${ship}|${key}|${level}|${mode === 'daily' ? 'normal' : mode}`;

export interface FlightNews { /** erster Erfolg mit diesem Schiff */ first: boolean; /** mehr Sterne als bisher mit diesem Schiff */ better: boolean; /** neuer Rang des Schiffs */ rank: string | null }
export function logFlight(ship: string, key: string, level: Level, mode: Mode, r: Pick<GameResult, 'success' | 'stars' | 'points'> & { how?: string; hullLeft?: number }, day: string): FlightNews {
  const B = load(), k = id(ship, key, level, mode), q = B[k], was = rankOf(ship).name, how = r.how ?? (r.success ? 'geschafft' : 'gescheitert');
  const best = !q || r.stars > q.stars || (r.stars === q.stars && r.points > q.points);
  const first = r.success && !q?.wins, better = r.stars > (q?.stars ?? 0);
  B[k] = {
    stars: Math.max(q?.stars ?? 0, r.stars), points: Math.max(q?.points ?? 0, r.points), hull: best ? r.hullLeft ?? null : q!.hull,
    n: (q?.n ?? 0) + 1, wins: (q?.wins ?? 0) + (r.success ? 1 : 0), how: { ...q?.how, [how]: (q?.how[how] ?? 0) + 1 },
    first: q?.first ?? (r.success ? day : null), last: day,
  };
  save(); version++;
  const now = rankOf(ship).name;
  return { first, better, rank: now !== was ? now : null };
}
let version = 0;
/** steigt mit jedem Eintrag */
export const bookVersion = (): number => version;
export const flight = (ship: string, key: string, level: Level, mode: Mode = 'normal'): Flight | null => load()[id(ship, key, level, mode)] ?? null;
export interface Row extends Flight { ship: string; key: string; level: Level; mode: Mode }
export function flights(of: { ship?: string; key?: string } = {}): Row[] {
  return Object.entries(load()).map(([k, f]) => { const [ship, key, level, mode] = k.split('|'); return { ...f, ship, key, level: Number(level) as Level, mode: mode as Mode }; })
    .filter((q) => (!of.ship || q.ship === of.ship) && (!of.key || q.key === of.key));
}
/** Sterne eines Schiffs, über alles oder für einen Einsatz */
export const starsOf = (ship: string, key?: string): number => flights({ ship, key }).reduce((a, q) => a + (q.mode === 'normal' ? q.stars : 0), 0);
/** das Schiff mit dem besten Ergebnis auf dieser Stufe */
export function champion(key: string, level: Level): Row | null {
  return flights({ key }).filter((q) => q.level === level && q.mode === 'normal' && q.stars > 0).sort((a, b) => b.stars - a.stars || b.points - a.points)[0] ?? null;
}
/** Rang eines Schiffs nach seinen Sternen */
export const RANKS: { at: number; name: string }[] = [{ at: 0, name: 'Neu im Dock' }, { at: 1, name: 'Eingeflogen' }, { at: 10, name: 'Erprobt' }, { at: 25, name: 'Kampferfahren' }, { at: 50, name: 'Veteran' }, { at: 90, name: 'Legende' }];
export function rankOf(ship: string): { name: string; stars: number; next: { at: number; name: string } | null; from: number } {
  const stars = starsOf(ship), i = RANKS.reduce((a, q, k) => (stars >= q.at ? k : a), 0);
  return { name: RANKS[i].name, stars, next: RANKS[i + 1] ?? null, from: RANKS[i].at };
}
/** Nur für Tests */
export function resetLogbook(): void { mem = {}; version++; }
