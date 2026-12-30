// Der ganze Kreislauf der neuen Spiele in einem Schritt: Bewohner, Werften, Streifen, Händler
import type { GameState } from './types';
import { stepFlotten } from './flotten';
import { stepHaendler } from './haendler';
import { stepKontakte } from './kontakte';
import { stepSignale } from './signale';
import { ordneMaerkte, stepVerbrauch } from './verbrauch';
import { buendeleRohstoffe, richteHallen } from './npcEconomy';
import { stepWerften } from './werften';

/** Fassung der Märkte: Spielstände mit einer älteren werden beim ersten Schritt umgestellt */
const FASSUNG = 3;
/** Märkte, Werften, Streifen und Händler einrichten: bei neuen Spielen sofort, bei älteren Spielständen beim ersten Schritt */
export function richteEin(state: GameState): void {
  state.fluss = FASSUNG;
  buendeleRohstoffe(state);
  richteHallen(state);
  ordneMaerkte(state);
  state.werftT = 10;
  stepWerften(state, 0);
  stepFlotten(state, 0);
  stepHaendler(state, 0);
}
export function stepWarenfluss(state: GameState, dt: number): void {
  if (!state.start) return;
  if (state.fluss !== FASSUNG) richteEin(state);
  stepVerbrauch(state, dt);
  stepWerften(state, dt);
  stepFlotten(state, dt);
  stepHaendler(state, dt);
  stepKontakte(state, dt);
  stepSignale(state, dt);
}
