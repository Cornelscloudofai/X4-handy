// Ware aus Begegnungen in den Laderaum nehmen bzw. abgeben: Sie liegt dort wie ein einmaliger Einkauf und wartet auf einen Verkauf.
import { SHIP_MAP } from '../data/ships';
import { WARES } from '../data/wares';
import type { GameState, Ship } from './types';

/** Lädt höchstens, was hineinpasst; gibt die geladene Menge zurück */
export function ladeEin(state: GameState, s: Ship, ware: string, n: number): number {
  const g = Math.floor(Math.min(n, SHIP_MAP[s.cls].capacity / WARES[ware].volume));
  // Eine leere Anfahrt lässt sich abbrechen, die feste Strecke bleibt bestehen und geht nach dem Verkauf weiter
  if (s.job && !s.cargo) s.job = null;
  s.cargo = { ware, amount: g };
  // Wer eine feste Strecke fliegt, verkauft das Fundstück unterwegs selbst; ein freies Schiff wartet, was der Spieler damit vorhat
  s.holdCargo = !(s.mode === 'route' && s.route);
  s.einkauf = 0;
  void state;
  return g;
}
export function clearLoad(_state: GameState, s: Ship): void { s.cargo = null; s.holdCargo = false; }
