/**
 * Beute des Schweren Gefechts: Teile aus besiegten Schiffen. Jedes bringt etwas und kostet etwas; sie wirken über dieselben
 * Werte wie die Mods der Werkstatt. Ein Fund, den man schon hat, verbessert sein Stück (Vorteile bis zum Anderthalbfachen).
 */
import type { FoeId } from './duelFoe';
import { DUEL_SHIPS, isFighter, type DuelShipId } from './duelShip';
import type { Outcome } from './duelSim';
import { modStats, type ModStat, type ModStats } from './mods';

export type PartId = 'kreisel' | 'spule' | 'panzer' | 'verschluss' | 'brenner' | 'lader' | 'kern' | 'keramik' | 'kristall' | 'splitter' | 'zuender' | 'eichplatte' | 'dampf' | 'leitstrahl';
export interface Part { name: string; from: FoeId; text: string; plus: ModStats; minus: ModStats; /** nur für Schiffe mit */ needs?: 'tur' | 'missiles' }
export const PARTS: Record<PartId, Part> = {
  kreisel: { name: 'Feuerleitkreisel 7', from: 'richtmass', text: 'Läuft auch ausgebaut noch elf Stunden nach.', plus: { velocity: 0.25, spread: 0.5 }, minus: { turn: -0.1 } },
  spule: { name: 'Schildspule, Blatt 3', from: 'richtmass', text: 'Dreimal gemahnt, einmal geliefert. Jetzt bei uns.', plus: { regen: 0.4, delay: 0.15 }, minus: { shield: -0.12 } },
  panzer: { name: 'Splitterpanzer', from: 'senkblei', text: 'Vierzig Platten, jede mit Prüfstempel und Gewicht: 212 Kilo.', plus: { hull: 0.3 }, minus: { speed: -0.14 } },
  verschluss: { name: 'Batterieverschluss', from: 'senkblei', text: 'Für ein Rohr gebaut, das doppelt so lang ist wie unseres.', plus: { dmg: 0.2 }, minus: { rate: -0.12 } },
  brenner: { name: 'Zusatzbrenner, geflickt', from: 'rate', text: 'Kantor hat ihn selbst geschweißt. Man sieht es.', plus: { speed: 0.2, turn: 0.1 }, minus: { hull: -0.12 } },
  lader: { name: 'Schwarzmarktlader', from: 'rate', text: 'Die Seriennummer ist abgefeilt, die Rechnung lag dabei.', plus: { mreload: 0.3, mdmg: 0.15 }, minus: { delay: -0.15 }, needs: 'missiles' },
  kern: { name: 'Rechenkern P', from: 'xenon', text: 'Vom Netz getrennt und in Blei gepackt. Zielt trotzdem.', plus: { trate: 0.3, tturn: 0.4 }, minus: { shield: -0.1 }, needs: 'tur' },
  keramik: { name: 'Xenon-Keramik', from: 'xenon', text: 'Lässt sich nicht bohren. Wir haben sie geklebt.', plus: { hull: 0.16, shield: 0.1 }, minus: { speed: -0.08, turn: -0.1 } },
  kristall: { name: 'Strahlkristall', from: 'khaak', text: 'Warm, auch ohne Strom. Orrek fasst ihn nur mit Handschuhen an.', plus: { rate: 0.22 }, minus: { regen: -0.2 } },
  splitter: { name: 'Sprungsplitter', from: 'khaak', text: 'Liegt morgens manchmal in einem anderen Fach.', plus: { special: 0.35, speed: 0.08 }, minus: { hull: -0.1 } },
  zuender: { name: 'Zündkreis B', from: 'urmeter', text: 'Drei gab es, einer davon war nur zur Prüfung der anderen da. Den haben wir.', plus: { dmg: 0.28 }, minus: { regen: -0.18, turn: -0.06 } },
  eichplatte: { name: 'Eichplatte', from: 'urmeter', text: 'Genau ein Meter auf genau einen Meter. Dicker als alles, was wir sonst verbauen.', plus: { hull: 0.24, shield: 0.14 }, minus: { speed: -0.12 } },
  dampf: { name: 'Katapultkessel', from: 'reissbrett', text: 'Hat Jäger in unter einer Sekunde von Deck geworfen. Jetzt schiebt er uns.', plus: { speed: 0.16, special: 0.3 }, minus: { shield: -0.12 } },
  leitstrahl: { name: 'Leitstrahlsender', from: 'reissbrett', text: 'Meldet sich noch alle vier Minuten bei der Flugleitung. Wir haben ihm die Antenne gekürzt.', plus: { trate: 0.22, trange: 0.25 }, minus: { hull: -0.1 }, needs: 'tur' },
};
export const PART_IDS = Object.keys(PARTS) as PartId[];
/** Zustand je Stufe: Name und Faktor der Vorteile */
export const GRADE = [{ name: 'angeschlagen', k: 1 }, { name: 'instand gesetzt', k: 1.25 }, { name: 'wie neu', k: 1.5 }];
/** Plätze für Beute */
export const lootSlots = (ship: DuelShipId): number => (isFighter(ship) ? 1 : 2);
export const partFits = (id: PartId, ship: DuelShipId): boolean => { const n = PARTS[id].needs, D = DUEL_SHIPS[ship]; return !n || (n === 'tur' ? D.tur.length > 0 : D.missiles); };

const KEY = 'x4-sektorbau-duell-beute';
export interface Loot { /** Stufe je Teil (1 … 3) */ have: Partial<Record<PartId, number>>; fit: Partial<Record<DuelShipId, PartId[]>> }
let mem: Loot = { have: {}, fit: {} };
export function loot(): Loot {
  try { const q = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null') as Loot | null; if (q?.have && q.fit) return q; } catch { /* Speicher nicht verfügbar */ }
  return structuredCopy(mem);
}
const structuredCopy = <T,>(q: T): T => JSON.parse(JSON.stringify(q)) as T;
function save(l: Loot): void { mem = l; try { globalThis.localStorage?.setItem(KEY, JSON.stringify(l)); } catch { /* bleibt bis zum Neuladen */ } }
export function fitted(ship: DuelShipId): PartId[] { const l = loot(); return (l.fit[ship] ?? []).filter((id) => l.have[id] && partFits(id, ship)).slice(0, lootSlots(ship)); }
/** ein- oder ausbauen; sind alle Plätze belegt, weicht das älteste Teil */
export function togglePart(ship: DuelShipId, id: PartId): void {
  const l = loot(); if (!l.have[id] || !partFits(id, ship)) return;
  const cur = fitted(ship); l.fit[ship] = cur.includes(id) ? cur.filter((q) => q !== id) : [...cur, id].slice(-lootSlots(ship)); save(l);
}
/** Vor- und Nachteile eines Teils in seinem Zustand */
export function partStats(id: PartId, grade: number): [ModStat, number][] {
  const P = PARTS[id], k = GRADE[Math.min(3, Math.max(1, grade)) - 1].k;
  return [...(Object.entries(P.plus) as [ModStat, number][]).map(([s, v]): [ModStat, number] => [s, v * k]), ...(Object.entries(P.minus) as [ModStat, number][])];
}
/** Werkstatt-Mods und eingebaute Beute zusammen */
export function duelMods(ship: DuelShipId): ModStats {
  const out: ModStats = { ...modStats(ship) }, l = loot();
  for (const id of fitted(ship)) for (const [s, v] of partStats(id, l.have[id]!)) out[s] = (out[s] ?? 0) + v;
  return out;
}
const CHANCE: Partial<Record<Outcome, number>> = { aufgebracht: 1, zerstoert: 0.5, loesegeld: 0.35 };
/** Fund nach dem Sieg: Übergabe bringt immer ein Teil, ein Wrack jedes zweite Mal; am liebsten eines, das noch fehlt */
export function salvage(foe: FoeId, how: Outcome, r: () => number): { id: PartId; grade: number; isNew: boolean } | null {
  if (r() >= (CHANCE[how] ?? 0)) return null;
  const l = loot(), pool = PART_IDS.filter((id) => PARTS[id].from === foe && (l.have[id] ?? 0) < 3);
  if (!pool.length) return null;
  const fresh = pool.filter((id) => !l.have[id]), list = fresh.length && r() < 0.75 ? fresh : pool, id = list[Math.floor(r() * list.length)], was = l.have[id] ?? 0;
  l.have[id] = was + 1; save(l);
  return { id, grade: was + 1, isNew: !was };
}
