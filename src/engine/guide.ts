// Geführter Anfang: Welche Teile der Oberfläche schon eingeschaltet sind. Am Anfang gibt es nur die Karte und den Flugplan;
// mit jeder Aufgabe kommt etwas dazu. Alte Spielstände und Spiele „ohne Einführung“ haben kein `guide` – dort ist alles offen.
import type { GameState } from './types';

export const TEILE = {
  /** Flugplan: „immer wieder“ statt nur „einmal“ */
  oft: 'Schiffe fliegen von selbst immer wieder',
  /** Balken der nächsten Fahrten und Füllstand der Lager auf der Karte */
  lager: 'Füllstand der Lager auf der Karte',
  flotte: 'Flotte',
  handel: 'Handel',
  /** mehrere Käufer in einem Plan */
  kaeufer: 'Mehrere Käufer in einem Flugplan',
  ketten: 'Warenketten',
  auftraege: 'Aufträge',
  /** Der Flugplan trägt den besten Weg gleich ein */
  vorschlag: 'Der Flugplan schlägt den besten Weg vor',
  /** Veshs Heft: daraus wird der Handelscomputer */
  forschung: 'Forschung',
  mehr: 'Weitere Möglichkeiten im Flugplan',
  galaxie: 'Sektorenkarte',
  stationen: 'Stationen',
  planer: 'Planer',
  /** Vorfälle, Marktnachrichten, Überfälle */
  vorfaelle: 'Ereignisse',
} as const;
export type Teil = keyof typeof TEILE;

export const gefuehrt = (state: GameState): boolean => !!state.guide;
export const offen = (state: GameState, teil: Teil): boolean => !state.guide || state.guide.open.includes(teil);
export function oeffne(state: GameState, ...teile: Teil[]): void {
  if (state.guide) state.guide.open = [...new Set([...state.guide.open, ...teile])];
}
/** „Alles einschalten“: alle Teile offen, Gespräche und Aufgaben laufen weiter */
export const oeffneAlles = (state: GameState): void => oeffne(state, ...(Object.keys(TEILE) as Teil[]));
export const allesOffen = (state: GameState): boolean => !state.guide || (Object.keys(TEILE) as Teil[]).every((t) => state.guide!.open.includes(t));
