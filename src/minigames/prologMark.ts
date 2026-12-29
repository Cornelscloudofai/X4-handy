// Spielbarer Anfang: was sich das Spiel davon merkt. Während man spielt, ein Lesezeichen je Akt (damit niemand nach einer
// Unterbrechung eine Viertelstunde von vorn anfängt); danach die Folgen, über die Kerra und Sae später sprechen.

import type { GameState } from '../engine/types';

/** Folgen: eigene Abschüsse, Name von Rumpf 31, Alarm vor dem Angriff, Karrak entkommen, Gerettete aus Dock 2 */
export type PrologFacts = NonNullable<GameState['prolog']>;
export interface PrologMark { akt: number; facts: PrologFacts }

export const AKTE = ['Nachtwache', 'Das Klopfen', 'Das Tor geht auf', 'Zehn', 'Elf', 'Neun Stunden'] as const;
/** Namen, die man Rumpf 31 geben kann; der erste gilt, wenn man nichts sagt */
export const RUMPF_NAMEN = ['Morgenschicht', 'Dickkopf', 'Zhins Antwort'] as const;

const KEY = 'x4-sektorbau-prolog', KEY_END = 'x4-sektorbau-prolog-fertig';

export function readPrologMark(): PrologMark | null {
  try {
    const m = JSON.parse(localStorage.getItem(KEY) ?? 'null') as PrologMark | null;
    if (!m || !Number.isInteger(m.akt) || m.akt < 2 || m.akt > AKTE.length || typeof m.facts?.kills !== 'number') return null;
    return m;
  } catch { return null; }
}
/**
 * Der Anfang ist gespielt, das neue Spiel aber noch nicht begonnen (Szene danach, Schiffswahl): Wer hier die Seite schließt,
 * muss die Nachtwache nicht noch einmal fliegen. seen: Die Szene „Elf Wochen später“ ist schon gelaufen
 */
export interface PrologEnd { facts: PrologFacts; seen: boolean }
let end: PrologEnd | null = null;
export function readPrologEnd(): PrologEnd | null {
  if (end) return end;
  try {
    const e = JSON.parse(localStorage.getItem(KEY_END) ?? 'null') as PrologEnd | null;
    return typeof e?.facts?.kills === 'number' ? { facts: e.facts, seen: !!e.seen } : null;
  } catch { return null; }
}
export function setPrologEnd(e: PrologEnd | null): void {
  end = e;
  try { if (e) localStorage.setItem(KEY_END, JSON.stringify(e)); else localStorage.removeItem(KEY_END); } catch { /* gilt dann nur bis zum Schließen */ }
}
export function setPrologMark(m: PrologMark | null): void {
  try { if (m) localStorage.setItem(KEY, JSON.stringify(m)); else localStorage.removeItem(KEY); } catch { /* ohne Speicher geht es nur von vorn */ }
}
