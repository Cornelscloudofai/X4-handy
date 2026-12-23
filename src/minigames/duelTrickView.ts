/** Bild und Ton der verdienten Fähigkeiten (Wirkung in duelTricks.ts), dazu ihre Zeichen für Knopf, Hangar und Flugbuch */
import { sfx } from '../ui/sound';
import { rgba, type Particles } from './common';
import type { Part } from './duelParts';
import { SPECIAL, type Special } from './duelShip';
import { toWorld, type DuelSim } from './duelSim';
import { waveR } from './duelTricks';

/** Zeichen als Linien in einem Feld von −12 bis 12 */
export const TRICK_ICON: Record<string, string[]> = {
  stille: ['M0-10 5 2 0-1-5 2Z', 'M-4 6h8', 'M-2.5 10h5'],
  trugbild: ['M-3-9 2 5-3 2-8 5Z', 'M5-7 9 5 5.5 3'],
  kehre: ['M-7 9V-1A7 7 0 0 1 7-1V5', 'M3 2 7 7 11 2'],
  sporn: ['M0-11 4-1H-4Z', 'M-8 3-4 9M8 3 4 9M0 3V10'],
  fang: ['M-9-6A11 11 0 0 1 9-6', 'M0-3V6M-4 2 0 7 4 2', 'M-8 10H8'],
  brand: ['M0-11C2-5 8-2 6 5A6.3 6.3 0 0 1-6 5C-7 1-3 0-3-4-1-3 1-6 0-11Z'],
  bohrer: ['M0-11 4-3V7L0 11-4 7V-3Z', 'M-4 0 4-3M-4 4 4 1M-4 8 4 5'],
  streu: ['M0 11V2', 'M0 2-8-8M0 2-3-10M0 2 3-10M0 2 8-8'],
  punkt: ['M-10-10 -3-3M10-10 3-3M-10 10-3 3M10 10 3 3', 'M0-3A3 3 0 1 1 0 3 3 3 0 1 1 0-3'],
  sperrfeuer: ['M-9 6A10 10 0 0 1 9 6', 'M0 8V0M-6 9-8-7M6 9 8-7', 'M-2-8 2-4M2-8-2-4'],
  haken: ['M0-11V4A5 5 0 0 1-10 4', 'M-10 4-12 0M-10 4-7 1', 'M-3-11H3'],
  spiegel: ['M-10-1A11 11 0 0 1 10-1', 'M-6 11-1 0 5 10', 'M5 10 5.5 5.5M5 10 1 8.5'],
  welle: ['M0-2A2 2 0 1 1 0 2 2 2 0 1 1 0-2', 'M-4.5-4.5A6.4 6.4 0 0 1 4.5-4.5M4.5 4.5A6.4 6.4 0 0 1-4.5 4.5', 'M-8-8A11.3 11.3 0 0 1 8-8M8 8A11.3 11.3 0 0 1-8 8'],
  strahl: ['M-2 11V-10M2 11V-10', 'M-7 11 -3 5M7 11 3 5', 'M-6-7 0-11 6-7'],
};
/** dieselben Zeichen für Menüs; die Grundfähigkeiten bekommen einen schlichten Blitz */
export const trickSvg = (id: Special): string => `<svg viewBox="-13 -13 26 26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(TRICK_ICON[id] ?? ['M2-11-6 1H0L-2 11 6-1H0Z']).map((d) => `<path d="${d}"/>`).join('')}</svg>`;

interface Stage { fx: Particles; sim: DuelSim; flare: (x: number, y: number, r: number, color: string, max: number, k?: number) => void; shake: (v: number) => void; pan: (x: number) => number }
/** Auslösen: true, wenn es dafür eine eigene Wirkung gibt */
export function trickFx(id: Special, S: Stage): boolean {
  const { fx, sim: s } = S, p = s.p, R = Math.random, back = p.ang + Math.PI, [bx, by] = toWorld(p, -p.hl * 0.85, 0), c = SPECIAL[id].color;
  const jet = (n: number, v: number) => { for (let i = 0; i < n; i++) { const q = v * (0.4 + R()), b = back + (R() - 0.5) * 0.4; fx.add({ x: bx, y: by, vx: Math.cos(b) * q, vy: Math.sin(b) * q, kind: i % 3 ? 'spark' : 'fire', color: i % 2 ? '#ffd9a0' : c, size: i % 3 ? 1.8 : 8, max: 0.25 + R() * 0.4, drag: 2.2 }); } };
  if (id === 'stille') { sfx.toggle(false); for (let i = 0; i < 14; i++) fx.add({ x: bx, y: by, vx: p.vx * 0.6 + (R() - 0.5) * 60, vy: p.vy * 0.6 + (R() - 0.5) * 60, kind: 'smoke', color: '#6f8299', size: 7 + R() * 6, max: 0.8 + R() * 0.6, alpha: 0.4 }); }
  else if (id === 'trugbild') { sfx.toggle(true); for (let i = 0; i < 26; i++) { const [x, y] = toWorld(p, (R() - 0.5) * p.hl * 2, (R() - 0.5) * p.hw * 2); fx.add({ x, y, vx: p.vx + (R() - 0.5) * 90, vy: p.vy + (R() - 0.5) * 90, kind: 'spark', color: c, size: 1.6, max: 0.5 + R() * 0.5 }); } }
  else if (id === 'kehre') { for (const sd of [-1, 1]) { const [x, y] = toWorld(p, -p.hl * 0.6 * sd, p.hw * sd); for (let i = 0; i < 9; i++) { const b = p.ang - (sd * Math.PI) / 2 + (R() - 0.5) * 0.5; fx.add({ x, y, vx: p.vx + Math.cos(b) * (120 + R() * 160), vy: p.vy + Math.sin(b) * (120 + R() * 160), kind: 'spark', color: '#ffe6b8', size: 1.8, max: 0.35, drag: 2 }); } } sfx.boost(); }
  else if (id === 'sporn') { jet(40, 420); S.shake(0.35); sfx.boost(); }
  else if (id === 'fang') { sfx.toggle(true); sfx.accept(); }
  else if (id === 'brand') { sfx.heavyShot('plasma', S.pan(p.x)); sfx.tick(); }
  else if (id === 'haken') { sfx.heavyShot('massdriver', S.pan(p.x)); S.shake(0.3); }
  else if (id === 'welle') {
    const r = waveR(s); S.shake(1); sfx.explosion(3, S.pan(p.x)); S.flare(p.x, p.y, r * 1.5, c, 0.6, 1);
    for (let i = 0; i < 90; i++) { const b = R() * 6.283, v = r * (0.9 + R() * 0.5); fx.add({ x: p.x + Math.cos(b) * p.hw, y: p.y + Math.sin(b) * p.hw, vx: Math.cos(b) * v, vy: Math.sin(b) * v, kind: i % 4 ? 'spark' : 'smoke', color: i % 4 ? '#dff2ff' : '#7f95ab', size: i % 4 ? 2 : 14, max: 0.6 + R() * 0.4, drag: 1.2, ...(i % 4 ? {} : { alpha: 0.35 }) }); }
  } else if (id === 'strahl') { S.shake(0.5); sfx.heavyShot('boson', S.pan(p.x)); }
  else if (id === 'punkt' || id === 'sperrfeuer' || id === 'spiegel') { sfx.accept(); sfx.toggle(true); }
  else return false;
  return true;
}

type Ctx = CanvasRenderingContext2D;
interface LookLike { img: HTMLImageElement | null; sheet: { pick: (px: number) => HTMLCanvasElement } | null }
/** alles, was während der Wirkung zu sehen ist (Spielkoordinaten) */
export function drawTricks(ctx: Ctx, s: DuelSim, t: number, look: LookLike, at: (q: Part) => [number, number]): void {
  if (s.over && !s.tr.fires.length) return;
  const T = s.tr, { p, e } = s, c = SPECIAL[s.spc].color;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const g = T.ghost, img = look.img;
  if (g && img?.complete && img.naturalWidth) {
    const left = Math.min(1, s.spec.t / 0.8), flick = Math.sin(t * 47) * Math.sin(t * 13) > 0.72 ? 0.35 : 1, S = g.size;
    ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.ang + Math.PI / 2); ctx.globalAlpha = 0.62 * left * flick; ctx.drawImage(look.sheet?.pick(S * 2) ?? img, -S / 2, -S / 2, S, S);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3 * left * flick; ctx.drawImage(img, -S / 2 + 2, -S / 2, S, S);
    // eine helle Zeile wandert über das Bild
    const y = -g.hl + ((t * 0.7) % 1) * 2 * g.hl; ctx.globalAlpha = 0.7 * left; ctx.strokeStyle = c; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-g.hw, y); ctx.lineTo(g.hw, y); ctx.stroke(); ctx.restore();
  }
  if (s.on('fang') || (T.bank > 0 && s.spc === 'fang')) {
    const k = Math.min(1, T.bank / 72), act = s.on('fang'); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang); ctx.globalCompositeOperation = 'lighter';
    const G = ctx.createRadialGradient(0, 0, p.hw * 0.6, 0, 0, p.hl * 1.45); G.addColorStop(0, rgba(c, 0)); G.addColorStop(0.75, rgba(c, (act ? 0.2 : 0.06) + 0.3 * k)); G.addColorStop(1, rgba(c, 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(0, 0, p.hl * 1.45, 0, 7); ctx.fill();
    if (act) { ctx.strokeStyle = rgba('#e8f6ff', 0.55 + 0.35 * Math.sin(t * 11)); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, p.hl * 1.22, 0, 7); ctx.stroke(); }
    ctx.restore();
  }
  if (s.on('sporn') || s.on('spiegel')) {
    const w = s.on('sporn') ? 0.7 : 1.05, r = p.hl * (s.on('sporn') ? 1.12 : 1.16), hot = Math.max(0, 1 - (s.t - T.bounce) / 0.25);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang); ctx.globalCompositeOperation = 'lighter'; ctx.scale(1, Math.max(0.45, (p.hw * 2.1) / p.hl));
    for (const [lw, a] of [[9, 0.16 + 0.4 * hot], [3, 0.75]] as const) { ctx.strokeStyle = rgba(c, a); ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(0, 0, r, -w, w); ctx.stroke(); } ctx.restore();
  }
  if (T.spot && s.on('punkt')) { const [x, y] = at(T.spot), r = 17 + 2 * Math.sin(t * 9); ctx.strokeStyle = c; ctx.lineWidth = 2.4; for (let i = 0; i < 4; i++) { const a = t * 1.6 + i * 1.571; ctx.beginPath(); ctx.arc(x, y, r, a, a + 0.8); ctx.stroke(); } ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.stroke(); }
  if (s.on('sperrfeuer')) { const r = 210 + p.hl; ctx.strokeStyle = rgba(c, 0.3); ctx.lineWidth = 2; ctx.setLineDash([10, 16]); ctx.lineDashOffset = -t * 40; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
  if (s.on('haken')) {
    const [x, y] = toWorld(p, p.hl * 0.6, 0), a = Math.atan2(y - e.y, x - e.x), rel = a - e.ang, r = 1 / Math.hypot(Math.cos(rel) / (e.hl * 0.8), Math.sin(rel) / (e.hw * 0.8)), hx = e.x + Math.cos(a) * r, hy = e.y + Math.sin(a) * r, k = Math.min(1, (SPECIAL.haken.dur - s.spec.t) / 0.25), ex = x + (hx - x) * k, ey = y + (hy - y) * k, nx = -(hy - y), ny = hx - x, l = Math.hypot(nx, ny) || 1, sag = Math.sin(t * 23) * 5 * (1 - Math.min(1, (SPECIAL.haken.dur - s.spec.t) / 1.2));
    for (const [lw, col] of [[5, 'rgba(12,10,8,0.7)'], [2.6, '#8f8577'], [0.9, rgba(c, 0.95)]] as const) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo((x + ex) / 2 + (nx / l) * sag, (y + ey) / 2 + (ny / l) * sag, ex, ey); ctx.stroke(); }
    if (k >= 1) { ctx.strokeStyle = '#d8c9ae'; ctx.lineWidth = 3; for (const d of [-0.7, 0, 0.7]) { ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(a + Math.PI + d) * 13, hy + Math.sin(a + Math.PI + d) * 13); ctx.stroke(); } }
  }
  if (T.wave) { const k = T.wave.t / 0.9, r = T.wave.r * (1 - (1 - k) ** 3); ctx.globalCompositeOperation = 'lighter'; for (const [d, lw, a] of [[0, 14, 0.3], [0, 4, 0.9], [-34, 8, 0.2]] as const) { ctx.strokeStyle = rgba(c, a * (1 - k)); ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(T.wave.x, T.wave.y, Math.max(1, r + d), 0, 7); ctx.stroke(); } ctx.globalCompositeOperation = 'source-over'; }
  const L = T.lance;
  if (L) {
    const w = 1 + 0.12 * Math.sin(t * 61) + 0.08 * Math.sin(t * 37), k = Math.min(1, (SPECIAL.strahl.dur - s.spec.t) / 0.2, s.spec.t / 0.25);
    ctx.globalCompositeOperation = 'lighter';
    for (const [lw, col, a] of [[46, '#ff7a30', 0.1], [26, '#ff8a3a', 0.24], [13, '#ffc27a', 0.65], [5.5, '#fff6e4', 1]] as const) { ctx.strokeStyle = rgba(col, a * k); ctx.lineWidth = lw * w; ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.lineTo(L.x2, L.y2); ctx.stroke(); }
    for (const [x, y, r] of [[L.x, L.y, 46], [L.x2, L.y2, L.hit ? 90 : 40]] as const) { const G = ctx.createRadialGradient(x, y, 0, x, y, r * w); G.addColorStop(0, rgba('#fff2d8', 0.9 * k)); G.addColorStop(0.35, rgba('#ff9a4a', 0.5 * k)); G.addColorStop(1, rgba('#ff7a30', 0)); ctx.fillStyle = G; ctx.beginPath(); ctx.arc(x, y, r * w, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}
/** Brand, Bugstrahl: Funken und Flammen je Bild */
export function trickSparks(fx: Particles, s: DuelSim, dt: number, at: (u: number, v: number) => [number, number]): void {
  const R = Math.random, T = s.tr;
  for (const f of T.fires) if (R() < dt * 34) { const [x, y] = at(f.u - 0.5, f.v - 0.5); fx.add({ x: x + (R() - 0.5) * 12, y: y + (R() - 0.5) * 12, vx: s.e.vx * 0.7 + (R() - 0.5) * 40, vy: s.e.vy * 0.7 + (R() - 0.5) * 40, kind: R() < 0.7 ? 'fire' : 'smoke', color: R() < 0.5 ? '#ffb04a' : '#ff6a2a', size: 9 + R() * 10, max: 0.45 + R() * 0.5 }); }
  const L = T.lance;
  if (L?.hit) for (let i = 0; i < 3; i++) { const b = s.p.ang + Math.PI + (R() - 0.5) * 2.4, v = 120 + R() * 320; fx.add({ x: L.x2, y: L.y2, vx: Math.cos(b) * v, vy: Math.sin(b) * v, kind: 'spark', color: R() < 0.5 ? '#ffe2b0' : '#ff9a4a', size: 2, max: 0.25 + R() * 0.4 }); }
}
