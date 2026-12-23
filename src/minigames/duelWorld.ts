/**
 * Verbindung zwischen Schwerem Gefecht und großem Spiel: Was die Sektorkarte dem Gefecht mitgibt (Schiff, Schäden,
 * Gegner, Begleitung) und was es zurückmeldet. Nur Angaben; die Folgen rechnet engine/heavy.ts.
 */
import type { Job } from './duelCrew';
import type { Prize, PrizeId } from './duelFleet';
import type { Setup } from './duelFoe';
import type { DuelPast } from './duelMemory';
import type { DuelShipId, Odds } from './duelShip';
import type { Outcome, SysId } from './duelSim';

export interface DuelReport {
  /** abgebrochen: abgedreht, beide Seiten behalten ihre Schäden */
  how: Outcome | 'abgebrochen';
  /** eigene Hülle (0 … 1); durchs Sprungtor entkommen */ hull: number; through: boolean;
  foe: { hull: number; scars: SysId[]; torps: number };
  /** Entscheidung nach der Übergabe und wer das Beuteschiff führt */ deal: 'prise' | 'teil' | 'frei' | null; captain: Job | null;
  /** mitgeflogenes Beuteschiff: Hülle danach, zerstört */ ally: { hull: number; lost: boolean } | null;
  /** eingelöste Schuld */ paid: PrizeId | null;
  /** Besatzung und Gedächtnis nach dem Gefecht */ past: DuelPast;
  /** abgeschossene Begleiter */ wings: number;
}
export interface DuelWorld {
  ship: DuelShipId; /** Name des eigenen Schiffs auf der Karte */ shipName: string; setup: Setup; past: DuelPast; odds: Odds; ally: Prize | null; captain: Job; room: boolean; debts: PrizeId[];
  /** Ort und Lage für die Startkarte */ place: string; note: string;
  /** Folgen eintragen; liefert Zeilen für die Auswertung */ done: (r: DuelReport) => [string, string][];
}
