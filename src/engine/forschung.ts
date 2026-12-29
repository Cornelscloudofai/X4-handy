// Forschung: Dinge, die man sich ausdenken und bauen lässt. Jede Stufe kostet Geld und Zeit und braucht Erfahrung (eigene Lieferungen).
// Es läuft immer nur eine. Bisher: der Handelscomputer, der aus Veshs Lieferheft entsteht (umsatz.ts rechnet, ui/computer.ts zeigt).
import { offen } from './guide';
import { book } from './ledger';
import type { GameState } from './types';
import { log } from './util';

export interface Forschungsziel {
  id: string;
  name: string;
  /** Was man danach auf dem Bildschirm sieht */
  bringt: string;
  /** Wie es dazu kommt (Spielwelt) */
  text: string;
  kosten: number;
  /** Spielzeit (s) */
  dauer: number;
  /** so viele eigene Lieferungen müssen im Heft stehen */
  lieferungen: number;
  nach?: string;
}

export const FORSCHUNG: Forschungsziel[] = [
  {
    id: 'computer', name: 'Handelscomputer',
    bringt: 'Du siehst bei jeder Station, wie viel sie ungefähr in der Stunde braucht und herstellt. Der Flugplan sagt dir, ob ein Schiff dafür reicht.',
    text: 'In Veshs Heft steht jede Lieferung der letzten elf Jahre: wann, wohin und wie viel. Nim will daraus ausrechnen, wer wie schnell wieder etwas braucht.',
    kosten: 15_000, dauer: 10 * 60, lieferungen: 10,
  },
  {
    id: 'funk', name: 'Mithören am Dockfunk', nach: 'computer',
    bringt: 'Die Zahlen werden genau. Unter Handel steht dann, wem auf Dauer etwas fehlt und wie viele Schiffe dafür passen.',
    text: 'Jeder Frachter meldet beim Andocken, was er geladen hat. Nim möchte eine Antenne aufstellen und das mitschreiben. Sae sagt, verboten ist das nicht, nur neugierig.',
    kosten: 120_000, dauer: 30 * 60, lieferungen: 40,
  },
];
const ZIEL = Object.fromEntries(FORSCHUNG.map((f) => [f.id, f]));

/** Ist die Forschung überhaupt schon da? Im geführten Anfang kommt sie mit Veshs Heft (fuehrung.ts) */
export const forschungOffen = (state: GameState): boolean => offen(state, 'forschung') || offen(state, 'galaxie');
export const erforscht = (state: GameState, id: string): boolean => !!state.forschung?.fertig.includes(id);
/** 0 = kein Handelscomputer, 1 = ungefähre Zahlen, 2 = genaue Zahlen und offener Bedarf */
export const computerStufe = (state: GameState): 0 | 1 | 2 => (erforscht(state, 'funk') ? 2 : erforscht(state, 'computer') ? 1 : 0);

export const lieferungen = (state: GameState): number => Math.max(state.totals.fahrten ?? 0, state.ships.reduce((n, s) => n + s.trips, 0));
/** Was als Nächstes erforscht werden kann */
export const naechste = (state: GameState): Forschungsziel[] => FORSCHUNG.filter((f) => !erforscht(state, f.id) && (!f.nach || erforscht(state, f.nach)));

export function forsche(state: GameState, id: string): string | null {
  const f = ZIEL[id];
  if (!f || erforscht(state, id) || state.forschung?.laeuft) return 'Es wird gerade schon an etwas gearbeitet.';
  if (f.nach && !erforscht(state, f.nach)) return `Zuerst kommt „${ZIEL[f.nach].name}“.`;
  if (lieferungen(state) < f.lieferungen) return `Dafür müssen erst ${f.lieferungen} Lieferungen im Heft stehen.`;
  if (state.credits < f.kosten) return 'Dafür reicht dein Geld nicht.';
  book(state, -f.kosten, 'other', `Forschung ${f.name}`);
  state.forschung = { fertig: state.forschung?.fertig ?? [], laeuft: { id, bis: state.time + f.dauer } };
  return null;
}

export function stepForschung(state: GameState): void {
  const l = state.forschung?.laeuft;
  if (!l || state.time < l.bis) return;
  state.forschung = { fertig: [...state.forschung!.fertig, l.id] };
  const f = ZIEL[l.id];
  if (!f) return;
  log(state, `Fertig: ${f.name}. ${f.bringt}`, 'good', true);
}
