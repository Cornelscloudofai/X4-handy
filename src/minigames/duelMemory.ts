/**
 * Gedächtnis der „Richtmaß“: was sie aus früheren Gefechten über den Spieler weiß. Gemerkt im Browser; ohne Speicher
 * beginnt jede Begegnung von vorn.
 */
import type { Outcome, SysId } from './duelSim';
import { NEW_CREW, crewAfter, type CrewFile, type Mate } from './duelCrew';

export interface DuelPast {
  /** Begegnungen, davon gewonnen; Rümpfe, die sie schon verloren hat */
  n: number; won: number; lost: number;
  last: Outcome | null;
  /** auf sie geschossen, nachdem sie sich ergeben hatte (bis zur nächsten angenommenen Übergabe) */
  dishonor: boolean;
  /** Gewohnheiten: Seite des Ausweichens (−1 … 1), unterbrochene Angriffe im letzten Gefecht */
  side: number; breaks: number;
  /** geflickte Systeme aus dem letzten Gefecht, wenn sie es überstanden hat */
  scars: SysId[];
  /** Besatzung der Dragon und geborgene Datenkerne */
  crew: CrewFile; data: number;
}
export const NO_PAST: DuelPast = { n: 0, won: 0, lost: 0, last: null, dishonor: false, side: 0, breaks: 0, scars: [], crew: NEW_CREW, data: 0 };
const KEY = 'x4-sektorbau-richtmass';

export function duelPast(): DuelPast {
  try { return { ...NO_PAST, ...(JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') as Partial<DuelPast>) }; } catch { return { ...NO_PAST }; }
}
/** Ausgang eines Gefechts in das Gedächtnis übernehmen */
export function remember(q: DuelPast, r: { how: Outcome; dishonor: boolean; side: number; breaks: number; broken: SysId[]; mates: Mate[]; data: boolean }): DuelPast {
  return {
    n: q.n + 1, won: q.won + (r.how === 'verloren' ? 0 : 1), lost: q.lost + (r.how === 'zerstoert' ? 1 : 0), last: r.how,
    dishonor: r.dishonor || (q.dishonor && r.how !== 'aufgebracht'),
    crew: crewAfter(q.crew, r.mates, r.how === 'verloren'), data: q.data + (r.data ? 1 : 0),
    side: r.side, breaks: r.breaks, scars: r.how === 'zerstoert' ? [] : r.broken,
  };
}
/** Gegner, die einen nicht kennen: ohne Vorgeschichte, aber mit derselben Besatzung */
export const strangerTo = (q: DuelPast): DuelPast => ({ ...NO_PAST, crew: q.crew });
/** nach einem Gefecht gegen andere ändert sich nur die Besatzung */
export const crewOnly = (q: DuelPast, mates: Mate[], lost: boolean): DuelPast => ({ ...q, crew: crewAfter(q.crew, mates, lost) });
export function savePast(q: DuelPast): void { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(q)); } catch { /* Speicher nicht verfügbar */ } }
