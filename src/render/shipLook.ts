/**
 * Aussehen der eigenen Schiffe: Striche am Rumpf für besiegte Großschiffe und Bemalungen, die ein Schiff mit seinen Sternen
 * freischaltet (Flugbuch). Bemalt wird das Schiffsbild selbst, einmal je Aussehen; Karte, Hangar und alle Gefechte zeigen
 * dasselbe Bild (shipArt.ts fragt hier nach).
 */
import { SHIPS, SHIP_IDS, type ShipId } from '../minigames/loadout';
import { bookVersion, flights, starsOf } from '../minigames/logbook';
import { setLooks, shipSprite, type Look } from './shipArt';

export type PaintId = 'werk' | 'streifen' | 'nacht' | 'elfenbein' | 'gold';
export interface Paint { id: PaintId; name: string; at: number; text: string; /** Triebwerksfeuer (fehlt: wie ab Werk) */ jet?: string }
/** ab so vielen Sternen des Schiffs, passend zu den Rängen in logbook.ts */
export const PAINTS: Paint[] = [
  { id: 'werk', name: 'Ab Werk', at: 0, text: 'so, wie das Schiff aus der Werft kommt' },
  { id: 'streifen', name: 'Helle Streifen', at: 10, text: 'zwei helle Streifen über den ganzen Rumpf' },
  { id: 'nacht', name: 'Nachtblau', at: 25, text: 'dunkelblauer Rumpf, blaues Triebwerksfeuer', jet: '#6fb4ff' },
  { id: 'elfenbein', name: 'Elfenbein', at: 50, text: 'heller Rumpf mit roten Streifen, grünes Triebwerksfeuer', jet: '#7dffb0' },
  { id: 'gold', name: 'Schwarz und Gold', at: 90, text: 'schwarzer Rumpf mit goldenen Streifen, goldweißes Triebwerksfeuer', jet: '#ffe08a' },
];
const KEY = 'x4-sektorbau-bemalung';
let pick: Partial<Record<ShipId, PaintId>> | null = null, seen = '', memo = new Map<string, Look | null>();
const picks = () => { if (!pick) { try { pick = (JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') ?? {}) as Partial<Record<ShipId, PaintId>>; } catch { pick = {}; } } return pick; };
/** gewählte Bemalung; ohne eigene Wahl die beste, die das Schiff sich verdient hat */
export function paintOf(id: ShipId): Paint {
  const s = starsOf(id), have = PAINTS.filter((p) => s >= p.at), q = picks()[id];
  return have.find((p) => p.id === q) ?? have[have.length - 1];
}
export function setPaint(id: ShipId, p: PaintId): void { picks()[id] = p; memo.clear(); try { globalThis.localStorage?.setItem(KEY, JSON.stringify(pick)); } catch { /* Speicher nicht verfügbar */ } }
const WON = ['Gegner zerstört', 'Gegner hat aufgegeben', 'Lösegeld bekommen', 'zerstört', 'aufgebracht', 'freigekauft'];
/** besiegte Großschiffe (Schwere Gefechte): ein Strich für jedes */
export const bigKills = (id: ShipId): number => flights({ ship: id }).filter((f) => f.key.startsWith('duell@') && !f.key.includes('@jagd-')).reduce((a, f) => a + WON.reduce((n, w) => n + (f.how[w] ?? 0), 0), 0);

type G = CanvasRenderingContext2D;
/** Rumpfton der Bemalungen, die das ganze Schiff umfärben: Farbe, dunkler, heller */
const TONE: Partial<Record<PaintId, [string, number, number]>> = { nacht: ['#3b67a8', 0.3, 0], elfenbein: ['#dccfb4', 0, 1], gold: ['#3a3f49', 0.42, 0] };
/** Kopie des Bilds in einem Farbton; Licht und Schatten der Vorlage bleiben. deep: dunkler, lift: heller */
function tinted(img: CanvasImageSource, w: number, h: number, col: string, deep: number, lift: number): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d')!;
  g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h);
  const fill = (op: GlobalCompositeOperation, c: string, a: number) => { g.globalCompositeOperation = op; g.globalAlpha = a; g.fillStyle = c; g.fillRect(0, 0, w, h); };
  fill('color', col, 0.92); if (lift) fill('soft-light', '#ffffff', Math.min(1, lift)); if (lift > 0.5) fill('screen', col, lift * 0.3); if (deep) fill('multiply', '#000814', deep);
  g.globalAlpha = 1; g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0, w, h);
  return cv;
}
/** Rumpf in einer Bildzeile: Mitte und halbe Breite (Bildpunkte), nur der zusammenhängende Teil um die Mitte */
function hullRow(d: Uint8ClampedArray, w: number, y: number): [number, number] {
  const a = (x: number) => d[(y * w + x) * 4 + 3] > 140; let l = Math.round(w / 2), r = l; while (l > 0 && a(l)) l--; while (r < w - 1 && a(r)) r++; return [(l + r) / 2, (r - l) / 2];
}
function paint(img: HTMLImageElement, id: PaintId, kills: number): HTMLCanvasElement {
  const w = img.naturalWidth, h = img.naturalHeight, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, w, h).data;
  let top = 0, bot = h - 1; while (top < h && !d[(top * w + (w >> 1)) * 4 + 3]) top++; while (bot > 0 && !d[(bot * w + (w >> 1)) * 4 + 3]) bot--;
  const L = bot - top, rows = [0.3, 0.4, 0.5, 0.6, 0.7].map((k) => hullRow(d, w, Math.round(top + L * k))[1]).sort((a, b) => a - b), half = Math.max(w * 0.03, rows[2]), cx = w / 2;
  // Streifen längs, vorn zu einem Winkel geschlossen
  const bands = (q: G, a: number, b: number) => { q.beginPath(); for (const s of [-1, 1]) { const x0 = cx + s * half * a, x1 = cx + s * half * b, y0 = top + L * 0.2, y1 = top + L * 0.9; q.moveTo(x0, y0); q.lineTo(x1, y0 + Math.abs(x1 - x0) * 1.6); q.lineTo(x1, y1); q.lineTo(x0, y1); q.closePath(); } q.moveTo(cx - half * b, top + L * 0.17); q.lineTo(cx, top + L * 0.1); q.lineTo(cx + half * b, top + L * 0.17); q.lineTo(cx + half * b, top + L * 0.205); q.lineTo(cx, top + L * 0.135); q.lineTo(cx - half * b, top + L * 0.205); q.closePath(); };
  const over = (src: CanvasImageSource, a: number, b: number) => { g.save(); bands(g, a, b); g.clip(); g.drawImage(src, 0, 0); g.restore(); };
  if (id === 'streifen') over(tinted(img, w, h, '#e6d6b8', 0, 0.85), 0.3, 0.52);
  else if (id === 'nacht') { g.clearRect(0, 0, w, h); g.drawImage(tinted(img, w, h, ...TONE.nacht!), 0, 0); over(tinted(img, w, h, '#a9cbf2', 0, 0.7), 0.36, 0.47); }
  else if (id === 'elfenbein') { g.clearRect(0, 0, w, h); g.drawImage(tinted(img, w, h, ...TONE.elfenbein!), 0, 0); over(img, 0.28, 0.54); }
  else if (id === 'gold') { g.clearRect(0, 0, w, h); g.drawImage(tinted(img, w, h, ...TONE.gold!), 0, 0); over(tinted(img, w, h, '#f0ae2c', 0, 0.9), 0.3, 0.5); }
  if (kills) {
    // Striche wie an einer Zellenwand, je fünf ein Bündel, auf der linken Seite hinter der Mitte
    const [mx, mh] = hullRow(d, w, Math.round(top + L * 0.6)), s = Math.max(mh * 0.2, w * 0.011), gap = s * 0.42, n = Math.min(40, kills);
    g.save(); g.globalCompositeOperation = 'source-atop'; g.lineCap = 'round';
    for (const [col, lw, o] of [['rgba(20,8,4,0.55)', s * 0.26, s * 0.07], [id === 'elfenbein' ? '#5a1710' : '#f3e7cc', s * 0.17, 0]] as const) {
      g.strokeStyle = col; g.lineWidth = lw;
      for (let i = 0; i < n; i++) {
        const five = Math.floor(i / 5), k = i % 5, row = Math.floor(five / 2), x = mx - mh * 0.74 + (five % 2) * gap * 5.6 + o, y = top + L * 0.56 + row * s * 1.55 + o, j = Math.sin(i * 12.9) * s * 0.06;
        g.beginPath(); if (k < 4) { g.moveTo(x + k * gap + j, y); g.lineTo(x + k * gap - j, y + s); } else { g.moveTo(x - gap * 0.5, y + s * 0.82); g.lineTo(x + gap * 3.5, y + s * 0.16); } g.stroke();
      }
    }
    g.restore();
  }
  return cv;
}
const SHIP_OF = new Map<string, ShipId>(SHIP_IDS.map((id) => [`${SHIPS[id].sprite}-ki`, id]));
/** Name des Schiffsbilds → sein Aussehen, null: wie ab Werk */
function look(name: string): Look | null {
  if (!SHIP_OF.has(name)) return null;
  const v = String(bookVersion()); if (v !== seen) { seen = v; memo.clear(); }
  if (!memo.has(name)) {
    const id = SHIP_OF.get(name)!, p = paintOf(id), n = bigKills(id);
    memo.set(name, p.id === 'werk' && !n ? null : { key: `${p.id}-${Math.min(40, n)}`, jet: p.jet, paint: (img) => paint(img, p.id, n), ...(TONE[p.id] ? { turret: (img: HTMLImageElement) => tinted(img, img.naturalWidth, img.naturalHeight, ...TONE[p.id]!) } : {}) });
  }
  return memo.get(name)!;
}
/** einmal beim Start: Aussehen anmelden und die bemalten Bilder in Ruhe vorbereiten; ready: ein Bild ist fertig */
export function initLooks(ready: () => void): void {
  setLooks(look, ready);
  const list = SHIP_IDS.filter((id) => look(`${SHIPS[id].sprite}-ki`));
  let tries = 0;
  const step = () => { const id = list[0]; if (!id) return; const s = shipSprite(SHIPS[id].sprite, SHIPS[id].sprite); if ((s && !s.pending) || ++tries > 40) { list.shift(); tries = 0; } setTimeout(step, 250); };
  setTimeout(step, 1500);
}
