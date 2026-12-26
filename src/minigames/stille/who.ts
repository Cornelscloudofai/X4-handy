/** „Stille Fahrt“: wer spricht – Name, Farbe, Gesicht (Bild aus src/assets/story oder gezeichnetes Porträt) */
import { faceHtml, type Face } from '../../render/portraits';
import { chiefOf } from './kommandanten';
import type { Who } from './sim';

const PICS = import.meta.glob('../../assets/story/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const storyPic = (n: string | undefined): string | undefined => (n ? PICS[`../../assets/story/${n}.webp`] : undefined);
export const WHO: Record<Who, { name: string; color: string; face: Face; pic?: string }> = {
  funk: { name: 'Funk', color: '#8fd8ff', face: { id: 'stille-funk', kind: 'split', color: '#8fd8ff' } }, steuer: { name: 'Steuer', color: '#3fe0c5', face: { id: 'stille-steuer', kind: 'split', color: '#3fe0c5' } }, geschuetz: { name: 'Geschütze', color: '#ffb547', face: { id: 'stille-geschuetz', kind: 'split', color: '#ffb547' } }, maschine: { name: 'Maschinenraum', color: '#ff9a6a', face: { id: 'stille-maschine', kind: 'split', color: '#ff9a6a' } },
  kerra: { name: 'Kerra Zhin', color: '#ff8a6a', face: { id: 'kerra-zhin', kind: 'split', color: '#ff8a6a' }, pic: 'kerra-ruhig' }, sae: { name: 'Sae Zhin', color: '#ffc27a', face: { id: 'sae-zhin', kind: 'split', color: '#ffc27a' }, pic: 'sae-ungeduldig' }, tevka: { name: 'Tevka Rhy', color: '#8fe8d8', face: { id: 'tevka-rhy', kind: 'split', color: '#8fe8d8' } }, dravo: { name: 'Dravo Rhy', color: '#d8c08a', face: { id: 'dravo-rhy', kind: 'split', color: '#d8c08a' } },
  stimme: { name: 'HG-1', color: '#9fb8ff', face: { id: 'stimme', kind: 'mensch', color: '#9fb8ff' }, pic: 'stimme-ernst' }, gegner: { name: 'Hegemonie', color: '#b8c8ff', face: { id: 'kommandant-senkblei', kind: 'mensch', color: '#b8c8ff' } }, kantor: { name: 'Bo Kantor', color: '#ffa04a', face: { id: 'bo-kantor', kind: 'mensch', color: '#ffa04a' } }, frachter: { name: 'Frachter', color: '#d8c08a', face: { id: 'frachter', kind: 'split', color: '#d8c08a' } },
};
/** Stimme eines Funkspruchs; from: Schiff eines Kommandanten der Hegemonie */
export const voice = (who: Who, from?: string): { name: string; color: string; face: Face; pic?: string } => { const c = from ? chiefOf(from) : undefined; return c ? { name: `${c.rank} ${c.last}`, color: '#b8c8ff', face: { id: `kommandant-${c.last.toLowerCase()}`, kind: 'mensch', color: '#b8c8ff' }, pic: `kommandant-${c.last.toLowerCase()}` } : WHO[who]; };
export const portrait = (who: Who, pic?: string, cls = '', from?: string): string => { const w = voice(who, from), u = storyPic(pic ?? w.pic); return u ? `<span class="sf-face ${cls}" style="--c:${w.color}"><img src="${u}" alt=""></span>` : `<span class="sf-face ${cls}" style="--c:${w.color}">${faceHtml(w.face, w.name)}</span>`; };
