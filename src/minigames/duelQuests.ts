/**
 * Aufgaben je Schiff im Schweren Gefecht: zwei je Schiff, jede bringt eine neue Fähigkeit (Wirkung in duelTricks.ts).
 * Sie zählen in jedem Schweren Gefecht, im Simulator, in der Jagd und auf der Karte, und gelten danach überall.
 */
import type { Level } from './common';
import type { FoeId } from './duelFoe';
import { DUEL_SHIPS, type DuelShipId, type Special } from './duelShip';
import type { Outcome } from './duelSim';

/** was nach einem Gefecht feststeht */
export interface DuelFacts {
  ship: DuelShipId; foe: FoeId; level: Level; how: Outcome; /** durchs Sprungtor entkommen */ through: boolean;
  /** eigene Hülle am Ende (0 … 1); Dauer ab dem ersten Schuss (s) */ hull: number; time: number;
  /** eigene Türme und Module, die ausfielen; zerstörte des Gegners; sein Antrieb fiel aus */ lost: number; parts: number; drive: boolean;
  /** abgeschossene Begleiter, eigene Salven aus den Bugkanonen, Enterversuche */ wings: number; salvos: number; boards: number;
  /** ohne Beuteschiff an der Seite */ alone: boolean;
}
export interface Quest { id: string; ship: DuelShipId; foe: FoeId; min: Level; title: string; /** was zu tun ist, ein Satz */ task: string; gives: Special; ok: (f: DuelFacts) => boolean }
const q = (id: string, ship: DuelShipId, foe: FoeId, min: Level, gives: Special, title: string, task: string, ok: Quest['ok'] = () => true): Quest => ({ id, ship, foe, min, gives, title, task, ok });
export const QUESTS: Quest[] = [
  q('mamba1', 'mamba', 'richtmass', 3, 'trugbild', 'Kaum ein Kratzer', 'Besiege die Korvette Richtmaß. Am Ende muss die Mamba noch mindestens 70 % Hülle haben.', (f) => f.hull >= 0.7),
  q('mamba2', 'mamba', 'senkblei', 1, 'stille', 'Klein gegen groß', 'Besiege die Fregatte Senkblei mit der Mamba.'),
  q('balaur1', 'balaur', 'richtmass', 2, 'kehre', 'Immer am Heck', 'Zerstöre den Antrieb der Korvette Richtmaß und besiege sie danach.', (f) => f.drive),
  q('balaur2', 'balaur', 'rate', 3, 'sporn', 'Kurzer Prozess', 'Besiege die Piratenfregatte Letzte Rate in weniger als zwei Minuten.', (f) => f.time < 120),
  q('chimera1', 'chimera', 'xenon', 3, 'fang', 'Fels in der Brandung', 'Besiege den Xenon P mit der Chimera.'),
  q('chimera2', 'chimera', 'senkblei', 1, 'brand', 'Stück für Stück', 'Zerstöre mindestens sechs Türme oder Module der Fregatte Senkblei und besiege sie.', (f) => f.parts >= 6),
  q('dragon1', 'dragon', 'rate', 2, 'bohrer', 'Alles bleibt heil', 'Besiege die Piratenfregatte Letzte Rate, ohne dass an der Dragon ein Turm oder Modul ausfällt.', (f) => f.lost === 0),
  q('dragon2', 'dragon', 'senkblei', 2, 'streu', 'Schwere Beute', 'Besiege die Fregatte Senkblei mit der Dragon.'),
  q('cobra1', 'cobra', 'khaak', 3, 'punkt', 'Ins Nest', 'Besiege den Gegner der Kha’ak mit der Cobra.'),
  q('cobra2', 'cobra', 'richtmass', 4, 'sperrfeuer', 'Vier Türme, vier Jäger', 'Kämpfe gegen die Korvette Richtmaß mit drei oder mehr Begleitjägern (Auswahl „Begleitung“). Schieße mindestens drei Jäger ab und besiege sie.', (f) => f.wings >= 3),
  q('waran1', 'sturmfregatte', 'senkblei', 3, 'haken', 'Dicke Haut', 'Besiege die Fregatte Senkblei. Am Ende muss der Waran noch mindestens 75 % Hülle haben.', (f) => f.hull >= 0.75),
  q('waran2', 'sturmfregatte', 'urmeter', 3, 'spiegel', 'Gegen den Riesen', 'Besiege den 950 Meter langen Zerstörer Urmeter mit dem Waran.'),
  q('klapper1', 'klapperschlange', 'urmeter', 3, 'welle', 'Zerstörer gegen Zerstörer', 'Besiege den Zerstörer Urmeter mit der Klapperschlange.'),
  q('klapper2', 'klapperschlange', 'reissbrett', 4, 'strahl', 'Kein Jäger entkommt', 'Schieße mindestens zwölf Jäger oder Bomber des Trägers Reißbrett ab und besiege ihn.', (f) => f.wings >= 12),
];
export const questsOf = (ship: DuelShipId): Quest[] => QUESTS.filter((k) => k.ship === ship);

const KEY = 'x4-sektorbau-aufgaben';
let mem: Record<string, string> | null = null;
function load(): Record<string, string> {
  if (mem) return mem;
  try { mem = (JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') ?? {}) as Record<string, string>; } catch { mem = {}; }
  return mem;
}
/** Tag, an dem die Aufgabe geschafft wurde */
export const questDone = (id: string): string | null => load()[id] ?? null;
/** Erfüllt dieses Gefecht die Aufgabe? Besiegt heißt: zerstört, aufgegeben oder freigekauft, nicht geflohen */
export const fulfils = (k: Quest, f: DuelFacts): boolean => f.ship === k.ship && f.foe === k.foe && f.level >= k.min && f.alone && !f.through && ['zerstoert', 'aufgebracht', 'loesegeld'].includes(f.how) && k.ok(f);
/** Gefecht auswerten: neu geschaffte Aufgaben */
export function settleQuests(f: DuelFacts, day: string): Quest[] {
  const D = load(), won = QUESTS.filter((k) => !D[k.id] && fulfils(k, f));
  if (won.length) { for (const k of won) D[k.id] = day; try { globalThis.localStorage?.setItem(KEY, JSON.stringify(D)); } catch { /* Speicher nicht verfügbar */ } }
  return won;
}
/** Fähigkeiten, die das Schiff mitnehmen kann: seine eigene und die verdienten */
export const specialsOf = (ship: DuelShipId): Special[] => [DUEL_SHIPS[ship].special, ...questsOf(ship).filter((k) => questDone(k.id)).map((k) => k.gives)];
/** Nur für Tests */
export function resetQuests(done: string[] = []): void { mem = Object.fromEntries(done.map((id) => [id, '2026-12-23'])); }
