/**
 * Gesichter im Funk: Porträts der Besatzung und der gegnerischen Kommandanten. Bilder liegen als src/assets/crew/<name>.webp
 * (Import: scripts/import-crew.mjs) und erscheinen von selbst, sobald es sie gibt. Bis dahin steht dort ein Umriss im
 * Gegenlicht; Xenon und Kha’ak haben kein Gesicht, sie zeigen ihr eigenes Signal.
 */
import { storyImg } from '../data/scenes';

const FILES = import.meta.glob('../assets/crew/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export type FaceKind = 'split' | 'mensch' | 'xenon' | 'khaak';
export interface Face { /** Dateiname ohne Endung, aus dem Namen gebildet */ id: string; kind: FaceKind; color: string }

export const slug = (name: string): string => name.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** dieselbe Person unter zwei Namen: Kommandanten, die im „Schweren Gefecht“ und in der „Stillen Fahrt“ vorkommen */
const DOPPELT: Record<string, string> = { 'kommandant-vierling': 'kommandant-richtmass', 'kommandant-tals': 'kommandant-senkblei' };
export const faceUrl = (id: string): string | undefined => FILES[`../assets/crew/${id}.webp`] ?? (DOPPELT[id] ? FILES[`../assets/crew/${DOPPELT[id]}.webp`] : undefined);
/** Kurznamen aus Funk und Szenen und das Szenenbild, das bis zu einem eigenen Porträt einspringt */
const FIGUR: Record<string, { id: string; szene?: string }> = {
  sae: { id: 'sae-zhin', szene: 'sae-ungeduldig' }, 'sae-zhin': { id: 'sae-zhin', szene: 'sae-ungeduldig' }, kerra: { id: 'kerra-zhin', szene: 'kerra-ruhig' },
  tevka: { id: 'tevka-rhy' }, dravo: { id: 'dravo-rhy' },
};
/** Bild einer Figur nach ihrem Namen im Spiel („Sae“, „Tar Zhin“, „Ollis, Frachter …“); undefined, solange es keins gibt */
export function figurBild(name: string): string | undefined {
  const s = slug(name.split(',')[0]), f = FIGUR[s];
  return faceUrl(f?.id ?? s) ?? (f?.szene ? storyImg(f.szene) : undefined);
}
/** Hauptfiguren sind bis zur Hüfte gemalt (Hochformat 2:3), alle anderen nur Kopf und Schultern (quadratisch). Davon hängt der Ausschnitt ab */
export const HOCH: readonly string[] = ['vesh', 'nim', 'dren', 'tevka-rhy', 'dravo-rhy', 'ollo'];
/** Kleines Bild mit dem Gesicht, der Ausschnitt füllt den Rahmen mit dem Kopf; leer, wenn es noch kein Bild gibt */
export function kopfBild(name: string, cls: string): string {
  const u = figurBild(name), s = slug(name.split(',')[0]), id = FIGUR[s]?.id ?? s;
  return u ? `<span class="kopfbild ${!faceUrl(id) || HOCH.includes(id) ? 'hoch ' : ''}${cls}"><img src="${u}" alt="" decoding="async"></span>` : '';
}
const cache = new Map<string, HTMLImageElement | null>();
function faceImg(id: string): HTMLImageElement | null {
  let im = cache.get(id);
  if (im === undefined) { const u = faceUrl(id); im = u && typeof Image !== 'undefined' ? new Image() : null; if (im) im.src = u!; cache.set(id, im); }
  return im && im.complete && im.naturalWidth ? im : null;
}
const hex = (c: string, a: number): string => { const n = parseInt(c.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const num = (s: string): number => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Kopf und Schultern in Einheiten der Kantenlänge (0 … 1); Split länglich mit Schädelkamm, Menschen rund mit Kragen */
function bust(c: CanvasRenderingContext2D, kind: FaceKind, v: number): void {
  const w = kind === 'split' ? 0.155 + 0.02 * v : 0.17 + 0.015 * v, top = kind === 'split' ? 0.13 : 0.19, chin = 0.62;
  c.beginPath();
  c.moveTo(0.02, 1); c.bezierCurveTo(0.06, 0.84, 0.2, 0.79, 0.37, 0.74); c.lineTo(0.405, chin);
  c.bezierCurveTo(0.5 - w * 0.95, 0.56, 0.5 - w * 1.12, 0.42, 0.5 - w, 0.31);
  c.bezierCurveTo(0.5 - w * 0.9, top + 0.03, 0.5 - w * 0.4, top, 0.5, top - (kind === 'split' ? 0.025 : 0));
  c.bezierCurveTo(0.5 + w * 0.4, top, 0.5 + w * 0.9, top + 0.03, 0.5 + w, 0.31);
  c.bezierCurveTo(0.5 + w * 1.12, 0.42, 0.5 + w * 0.95, 0.56, 0.595, chin); c.lineTo(0.63, 0.74);
  c.bezierCurveTo(0.8, 0.79, 0.94, 0.84, 0.98, 1); c.closePath();
}

export interface FaceLook { t: number; /** spricht gerade (0 … 1) */ talk?: number; /** verletzt bzw. tot */ state?: 'ok' | 'verletzt' | 'tot' }
/** Porträt als Funkbild: x, y linke obere Ecke, s Kantenlänge */
export function drawFace(c: CanvasRenderingContext2D, f: Face, x: number, y: number, s: number, o: FaceLook): void {
  const { t, talk = 0, state = 'ok' } = o, im = faceImg(f.id), v = num(f.id) % 3;
  c.save();
  c.beginPath(); c.roundRect(x, y, s, s, s * 0.12); c.clip();
  c.translate(x, y); c.scale(s, s);
  c.fillStyle = '#060b11'; c.fillRect(0, 0, 1, 1);
  if (im) {
    // ruhig atmen, beim Sprechen etwas näher
    const hoch = im.naturalHeight > im.naturalWidth * 1.2, z = (hoch ? 1.5 : 1.04) + 0.015 * Math.sin(t * 0.9 + v) + 0.02 * talk, k = Math.max(1 / im.naturalWidth, 1 / im.naturalHeight) * z, w = im.naturalWidth * k, h = im.naturalHeight * k;
    c.drawImage(im, 0.5 - w / 2, hoch ? -0.03 * h : Math.min(0, 0.42 - h * 0.42), w, h);
  } else if (f.kind === 'xenon') {
    // kein Gesicht: ein Auge aus Messlinien, das springt, statt zu schweifen
    const g = c.createRadialGradient(0.5, 0.5, 0.02, 0.5, 0.5, 0.6); g.addColorStop(0, hex(f.color, 0.55)); g.addColorStop(0.3, hex(f.color, 0.16)); g.addColorStop(1, hex(f.color, 0)); c.fillStyle = g; c.fillRect(0, 0, 1, 1);
    c.strokeStyle = hex(f.color, 0.75); c.lineWidth = 0.012;
    for (let i = 1; i < 5; i++) { const a = Math.floor(t * (0.7 + i * 0.4)) * 1.7 * (i % 2 ? 1 : -1); c.beginPath(); c.arc(0.5, 0.5, 0.09 * i, a, a + 2.2 + i * 0.5); c.stroke(); }
    c.fillStyle = '#ffe0da'; c.beginPath(); c.arc(0.5 + 0.03 * Math.sin(Math.floor(t * 2) * 2.4), 0.5 + 0.03 * Math.cos(Math.floor(t * 2) * 3.1), 0.035, 0, 7); c.fill();
  } else if (f.kind === 'khaak') {
    // Knistern: Kristallsplitter, die im Takt aufleuchten
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 + 0.35, r = 0.2 + 0.13 * ((i * 7) % 4) / 3, l = 0.16 + 0.1 * ((i * 5) % 3), k = Math.max(0.12, Math.sin(t * 2.6 + i * 1.9)) ** 2, px = 0.5 + Math.cos(a) * r, py = 0.5 + Math.sin(a) * r;
      c.save(); c.translate(px, py); c.rotate(a + 1.57); c.fillStyle = hex(f.color, 0.18 + 0.65 * k); c.beginPath(); c.moveTo(0, -l); c.lineTo(0.045, 0); c.lineTo(0, l * 0.55); c.lineTo(-0.045, 0); c.closePath(); c.fill(); c.strokeStyle = hex('#ffffff', 0.35 * k); c.lineWidth = 0.008; c.stroke(); c.restore();
    }
  } else {
    // Umriss im Gegenlicht: heller Hof hinter dem Kopf, Lichtkante an einer Seite
    const g = c.createRadialGradient(0.62, 0.34, 0.03, 0.56, 0.42, 0.68); g.addColorStop(0, hex(f.color, 0.62)); g.addColorStop(0.45, hex(f.color, 0.2)); g.addColorStop(1, hex(f.color, 0.03)); c.fillStyle = g; c.fillRect(0, 0, 1, 1);
    c.fillStyle = '#04070b'; bust(c, f.kind, v); c.fill();
    c.save(); bust(c, f.kind, v); c.clip(); c.strokeStyle = hex(f.color, 0.85); c.lineWidth = 0.045; c.translate(-0.018, 0.012); bust(c, f.kind, v); c.stroke(); c.fillStyle = '#04070b'; c.translate(-0.012, 0.008); bust(c, f.kind, v); c.fill(); c.restore();
    if (f.kind === 'split') { c.strokeStyle = hex(f.color, 0.28); c.lineWidth = 0.008; for (const d of [-0.05, 0, 0.05]) { c.beginPath(); c.moveTo(0.5 + d, 0.17 + Math.abs(d) * 0.5); c.quadraticCurveTo(0.5 + d * 1.25, 0.24, 0.5 + d * 1.1, 0.31); c.stroke(); } }
  }
  // Funkbild: Zeilen, ein wandernder heller Streifen, leichtes Flackern beim Sprechen
  if (state === 'tot') { c.fillStyle = 'rgba(8,8,10,0.72)'; c.fillRect(0, 0, 1, 1); }
  c.fillStyle = 'rgba(0,0,0,0.13)'; for (let i = 0; i < 1; i += 0.05) c.fillRect(0, i, 1, 0.02);
  const b = (t * 0.22 + v * 0.3) % 1.3 - 0.15, g = c.createLinearGradient(0, b - 0.1, 0, b + 0.1); g.addColorStop(0, hex(f.color, 0)); g.addColorStop(0.5, hex(f.color, 0.1)); g.addColorStop(1, hex(f.color, 0)); c.fillStyle = g; c.fillRect(0, b - 0.1, 1, 0.2);
  if (talk > 0) { c.fillStyle = hex(f.color, 0.05 + 0.04 * Math.sin(t * 31) * talk); c.fillRect(0, 0, 1, 1); }
  c.restore();
  c.save(); c.strokeStyle = state === 'verletzt' ? '#ffc070' : state === 'tot' ? '#ff6a5a' : hex(f.color, 0.55 + 0.35 * talk); c.lineWidth = 1.4; c.beginPath(); c.roundRect(x, y, s, s, s * 0.12); c.stroke(); c.restore();
}

/** dasselbe als HTML für Menüs */
export function faceHtml(f: Face, alt: string, cls = ''): string {
  const u = faceUrl(f.id);
  if (u) return `<span class="face ${cls}" style="--c:${f.color}"><img src="${u}" alt="${alt}"></span>`;
  if (f.kind === 'khaak') return `<span class="face crys ${cls}" style="--c:${f.color}" role="img" aria-label="${alt}"><svg viewBox="0 0 100 100" aria-hidden="true">${[...Array(11).keys()].map((i) => { const a = (i / 11) * 360 + 20, r = 17 + 7 * ((i * 7) % 4), l = 15 + 6 * ((i * 5) % 3); return `<path style="animation-delay:${(-0.37 * i).toFixed(2)}s" transform="translate(50 50) rotate(${a.toFixed(0)}) translate(0 ${-r})" d="M0 ${-l}L4.500 0L0 ${(l * 0.55).toFixed(1)}L-4.500 0Z" fill="var(--c)"/>`; }).join('')}</svg></span>`;
  const head = f.kind === 'split' ? 'M2 100C6 84 20 79 37 74L40.500 62C35 56 33 42 34.500 31C36 16 44 13 50 10.500C56 13 64 16 65.500 31C67 42 65 56 59.500 62L63 74C80 79 94 84 98 100Z' : 'M2 100C6 84 20 79 37 74L40.500 62C34 56 31 42 33 31C35 22 43 19 50 19C57 19 65 22 67 31C69 42 66 56 59.500 62L63 74C80 79 94 84 98 100Z';
  return `<span class="face ${cls}" style="--c:${f.color}" role="img" aria-label="${alt}"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${head}" fill="#04070b" stroke="var(--c)" stroke-width="1.6"/></svg></span>`;
}
