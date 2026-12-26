/** Stille Fahrt: angefangene Einsätze zum Weiterspielen, je einer für den Feldzug und die einzelnen Einsätze (ohne die Regeln zu laden) */
import type { Level } from '../common';
import type { FzStart } from './feldzug';
import type { MissionId } from './missions';
import type { OwnId } from './ships';

export type Slot = 'einzeln' | 'feldzug';
export interface Weiter {
  v: 1; mission: MissionId; squad: OwnId[]; level: Level; seed: number; /** Schiffe und Lage im Feldzug (die Rückmeldung wird beim Fortsetzen neu gebildet) */ feld?: Omit<FzStart, 'done'>;
  /** Befehle, Zahl der Rechenschritte, Prüfzahl */ log: unknown[]; n: number; sum: string; /** Zustand der eigenen Schiffe, falls der Einsatz abgebrochen wird */ own: { hull: number; torps: number; lost: boolean; kills: string[] }[]; /** Spielzeit (s), gespeichert am */ t: number; at: number;
  /** Anzeige: Auswahl, Ziel, Funk, schon Gesagtes */ ui: { picked: number[]; sel: number | null; log: { who: string; text: string; color: string }[]; told: string[]; guide: number; lost: string[]; goals: [string, boolean][] };
  /** neuer Versuch aus dem Rückblick: ohne Wertung */ probe?: boolean;
}
const KEY = 'x4-sektorbau-stille-weiter';
let mem: Partial<Record<Slot, Weiter>> | null = null;
function all(): Partial<Record<Slot, Weiter>> { if (mem) return mem; try { mem = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') as Partial<Record<Slot, Weiter>>; for (const k of ['einzeln', 'feldzug'] as const) if (mem[k] && (mem[k]!.v !== 1 || !Array.isArray(mem[k]!.log) || (k === 'feldzug' && !mem[k]!.feld))) delete mem[k]; } catch { mem = {}; } return (mem ??= {}); }
function store(): void { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(mem ?? {})); } catch { /* Speicher nicht verfügbar */ } }
export const weiter = (k: Slot): Weiter | null => all()[k] ?? null;
export function keepWeiter(k: Slot, w: Weiter): void { all()[k] = w; store(); }
export function dropWeiter(k: Slot): void { if (all()[k]) { delete all()[k]; store(); } }
