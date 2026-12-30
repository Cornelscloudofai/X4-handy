// Ortsnamen im Satz: „vom Handelsposten“, „zur Metallhütte“, „zu Station Alpha“
import { marketInfo } from '../data/sectors';
import { istEigen, ortName, type Ort } from '../engine/fahrt';
import type { GameState } from '../engine/types';

const DIE = /(werft|hütte|schmiede|station|raffinerie|bastion|wacht|fabrik|anlage|halle|gießerei|brennerei)$/i;
const DAS = /(werk|arsenal|habitat|lager|labor)$|werk für /i;

/** Kurzer Name: im eigenen Sektor ohne den Sektor davor („Zhin-Metallhütte“ → „Metallhütte“) */
export function kurz(state: GameState, ort: Ort, sektor: string): string {
  const n = ortName(state, ort);
  if (istEigen(ort) || marketInfo(ort).sector !== sektor) return n;
  const k = n.replace(/^(Zhin|Tkr|Tharka|Kaskaden|Rhy|Zyarth)-/, '').replace(/ Zhin$/, '');
  return k.charAt(0).toUpperCase() + k.slice(1);
}

const eigenname = (state: GameState, ort: Ort): boolean => istEigen(ort) && !!ortName(state, ort);
export const vom = (state: GameState, ort: Ort, sektor: string): string => { const n = kurz(state, ort, sektor); return `${eigenname(state, ort) ? 'von' : DIE.test(n) ? 'von der' : 'vom'} ${n}`; };
export const zum = (state: GameState, ort: Ort, sektor: string): string => { const n = kurz(state, ort, sektor); return `${eigenname(state, ort) ? 'zu' : DIE.test(n) ? 'zur' : 'zum'} ${n}`; };
/** „der Handelsposten“, „die Werft“, „das Siliziumwerk“ – eigene Stationen ohne Artikel */
export const der = (state: GameState, ort: Ort, sektor: string): string => { const n = kurz(state, ort, sektor); return eigenname(state, ort) ? n : `${DIE.test(n) ? 'die' : DAS.test(n) ? 'das' : 'der'} ${n}`; };
export const den = (state: GameState, ort: Ort, sektor: string): string => der(state, ort, sektor).replace(/^der /, 'den ');
export const gross = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** „Erz“, „Erz und Silizium“, „Erz, Silizium und Helium“ */
export const aufzaehlung = (l: string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} und ${l[l.length - 1]}`);
