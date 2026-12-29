// Geführter Anfang: was die Kapitel im Spiel auslösen (zweites Schiff, stille Metallhütte, Saes Lieferauftrag, Baumaterial).
// Die Gespräche dazu stehen in src/ui/fuehrung.ts
import { WARES } from '../data/wares';
import { marketPrice } from './economy';
import { initIntel, noteMarket } from './intel';
import { newShip } from './state';
import type { Contract, GameState, Ship } from './types';
import { log } from './util';

export const HUETTE = 'zhin-huette', WERFT = 'zhin-werft';

/** Merker der Führung (z. B. Preis beim Beginn eines Kapitels) */
export const merke = (state: GameState, k: string, v: number): void => { if (state.guide) (state.guide.werte ??= {})[k] = v; };
export const wert = (state: GameState, k: string): number | undefined => state.guide?.werte?.[k];

/** Sae schickt das zweite Schiff: frei, wartet auf einen Flugplan */
export function zweiteTuatara(state: GameState): Ship | null {
  const st = state.stations[0];
  if (!st || state.ships.length > 1) return null;
  const s = newShip(state, 'tuatara', st, { sector: 'zhin', x: 74, z: 28 });
  s.home = '';
  state.ships.push(s);
  log(state, `Sae hat ${s.name} repariert. Das Schiff wartet auf deinen Flugplan.`, 'good', false, { kind: 'ship', id: s.id });
  return s;
}

/** Zum zweiten Schiff gehört eine zweite Strecke, die sich lohnt: Die Metallhütte hat gerade genug Hüllenteile auf dem Hof, und
 * Sae kennt die Preise von heute früh */
export function huetteHatVorrat(state: GameState): void {
  const m = state.markets[HUETTE]?.hullparts;
  if (m) m.stock = Math.max(m.stock, m.cap * 0.55);
  initIntel(state, 'zhin');
}

/** Der Metallhütte geht das Graphen aus: Ihr Vorrat reicht nicht einmal mehr für eine Runde Hüllenteile */
export function huetteOhneGraphen(state: GameState): void {
  const m = state.markets[HUETTE]?.graphene;
  if (m) m.stock = Math.min(m.stock, 12);
  merke(state, 'huelle', Math.round(marketPrice(state, HUETTE, 'hullparts')));
  merke(state, 'graphen', graphenGeliefert(state));
}

/** Graphen, das der Spieler bisher selbst zur Hütte gebracht hat */
export const graphenGeliefert = (state: GameState): number => state.totals.lieferung?.[`${HUETTE}:graphene`] ?? 0;
/** Hat er in diesem Kapitel schon welches gebracht? */
export const graphenDa = (state: GameState): boolean => graphenGeliefert(state) > (wert(state, 'graphen') ?? 0);

/** Solange der Spieler nichts gebracht hat, hilft auch kein fremder Händler aus: Die Hütte soll nicht von selbst wieder angehen */
export function stepAnfang(state: GameState): void {
  if (!state.guide || state.story.id !== 'z-huette' || wert(state, 'graphen') == null || graphenDa(state)) return;
  const m = state.markets[HUETTE]?.graphene;
  if (m && m.stock > 12) m.stock = 12;
}

/** Saes erster Lieferauftrag: eine Ladung Hüllenteile für die Werft, die ein kleiner Transporter auf einmal schafft */
export function saeAuftrag(state: GameState): Contract {
  const da = state.contracts.find((c) => c.market === WERFT && c.ware === 'hullparts' && c.status === 'offer');
  if (da) return da;
  const n = 80, preis = Math.max(marketPrice(state, WERFT, 'hullparts'), WARES.hullparts.price.avg);
  noteMarket(state, WERFT);
  const c: Contract = {
    id: state.nextId++, sector: 'zhin', ware: 'hullparts', amount: n, delivered: 0, reward: Math.round((n * preis * 1.45) / 100) * 100, rep: 1,
    deadline: state.time + 6 * 3600, duration: 3 * 3600, status: 'offer', title: 'Lieferung: Hüllenteile für Sae', market: WERFT, size: 'S',
  };
  state.contracts.push(c);
  return c;
}
