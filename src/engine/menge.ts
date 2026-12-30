// Wie viel soll ein Frachter mitnehmen? Mit jedem gekauften Stück wird die Ware beim Verkäufer teurer, mit jedem gelieferten beim Abnehmer
// billiger. Ab einer bestimmten Menge kostet das nächste Stück mehr, als es bringt – dann ist Schluss, auch wenn noch Platz im Laderaum ist.
// Dazu zählt, was andere schon gebucht haben: Wer erst in zehn Minuten ankommt, findet das Lager voller vor als jetzt.
import { manufactured, priceAt } from './economy';
import type { GameState, TradeJob } from './types';

/** Lager an einem Ende der Fahrt: Bestand, Größe und Preisfaktor des Orts (Rabatte, Ereignisse) */
export interface Lager { stand: number; cap: number; faktor: number }

/** Das letzte Stück soll wenigstens so viel mehr einbringen, wie es kostet */
const MEHRWERT = 1.02;

/** Größte Menge bis `max`, bei der auch das letzte Stück noch etwas einbringt. Lohnt sich schon das erste nicht, bleibt es bei `max` – die Rechnung zeigt dann den Verlust */
export function lohnendeMenge(ware: string, von: Lager, nach: Lager, max: number): number {
  if (!(max > 0) || !manufactured(ware)) return Math.max(0, max);
  const gut = (n: number): boolean => priceAt(ware, (nach.stand + n) / nach.cap) * nach.faktor >= priceAt(ware, (von.stand - n) / von.cap) * von.faktor * MEHRWERT;
  if (gut(max) || !gut(0)) return max;
  let a = 0, b = max;
  for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (gut(m)) a = m; else b = m; }
  return a;
}

/** Was gerade schon zu diesem Abnehmer unterwegs ist (andere Händler, Frachter der Stationen, eigene Schiffe außer `ohne`) */
export function angemeldet(state: GameState, key: string, ware: string, ohne?: string): number {
  let n = 0;
  for (const h of state.haendler ?? []) if (h.nach === key && h.ware === ware && h.phase !== 'frei') n += h.n ?? 0;
  for (const x of state.npcs) if (x.kind === 'haul' && x.station === key && x.ware === ware && x.phase === 'in') n += x.amount;
  for (const s of state.ships) if (s.id !== ohne && s.job?.ware === ware && !s.job.explore && s.job.to.kind === 'market' && (s.job.to.market ?? s.job.to.sector) === key) n += s.cargo?.amount ?? s.job.amount;
  return n;
}

/** Was andere hier gleich abholen */
export function vorgemerkt(state: GameState, key: string, ware: string, ohne?: string): number {
  let n = 0;
  for (const h of state.haendler ?? []) if (h.von === key && h.ware === ware && (h.phase === 'holt' || h.phase === 'laedt')) n += h.n ?? 0;
  for (const s of state.ships) if (s.id !== ohne && s.job?.ware === ware && s.job.stage === 'pickup' && !s.cargo && s.job.from.kind === 'market' && (s.job.from.market ?? s.job.from.sector) === key) n += s.job.amount;
  return n;
}

/** Fahrt von Markt zu Markt, bei der das Schiff selbst entscheidet, wie viel es lädt? */
export const freieMenge = (state: GameState, j: TradeJob): boolean =>
  !!state.start && !j.fest && !j.hold && j.contract == null && j.from.kind === 'market' && j.to.kind === 'market';
