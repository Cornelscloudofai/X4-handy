/**
 * „Stille Fahrt“: macht aus dem Spielstand ein Bild. Schiffe mit Türmen und Schilden, Geschosse, Torpedos, Feuer, Rauch,
 * Einschläge und Untergänge. Zeichnet selbst nichts, sondern füllt die Listen für gl.ts. Alle Maße in Metern.
 */
import { enemySprite, projectileSprite, shipSprite, turretSprite, type EngineDef } from '../../render/shipArt';
import { Batch, type Frame, type Item, type Light, type SceneGL, type View } from './gl';
import { CLASSES, type Class4 } from './ships';
import { spot, type Contact, type SEvent, type Sim, type Unit } from './sim';

type V3 = [number, number, number];
const R = Math.random, clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v), rad = 6.2832;
export const hexv = (c: string, k = 1): V3 => { const n = parseInt(c.slice(1), 16); return [((n >> 16) & 255) / 255 * k, ((n >> 8) & 255) / 255 * k, (n & 255) / 255 * k]; };
export const K = { glow: 0, fire: 1, smoke: 2, spark: 3, ring: 4, jet: 5, bolt: 6, chunk: 7, star: 8, wave: 9 } as const;
interface Pt { k: number; x: number; y: number; vx: number; vy: number; t: number; life: number; s0: number; s1: number; asp: number; rot: number; vr: number; seed: number; c: V3; a: number; drag: number; under: boolean }
interface Fire { u: number; v: number; s: number; t: number; max: number; /** Bruchstück, an dem es hängt */ p?: number }
interface Look { hits: { u: number; v: number; t: number; k: number }[]; fires: Fire[]; real: number; x: number; y: number; ang: number; seen: boolean; boom: number; broke: boolean; next: number; pieces: { x: number; y: number; vx: number; vy: number; r: number; vr: number }[]; cuts: number[]; warm: number; nav: number; hurtT: number; /** Lichter an Bord bei schweren Schäden: 1 = an, wie lange noch so */ lit: number; litT: number }
interface Img { img: HTMLImageElement; eng: EngineDef }
const HEG_SH: V3 = [0.42, 0.62, 1.15], OWN_SH: V3 = [0.25, 1, 0.85];

/** Bild und Triebwerke einer Schiffsklasse */
export function picOf(c: Class4): Img | null {
  if (c.side) { const s = enemySprite(c.art, c.side); return s ? { img: s.img, eng: s.engines } : null; }
  if (c.art.startsWith('split-') && !c.art.endsWith('-ki')) { const s = shipSprite(c.art, c.art); return s && !s.pending ? { img: s.img, eng: s.engines } : null; }
  const im = projectileSprite(c.art); return im ? { img: im, eng: { xs: [], y: 0.45, color: '#ffb070' } } : null;
}
interface Tur { img: HTMLImageElement; px: number; py: number; /** Bildkante im Verhältnis zum Sockelhalbmesser */ k: number }
function turOf(c: Class4, art: string): Tur | null {
  if (art === 'puls' || art === 'boson') { const s = turretSprite(art, c.art); return s ? { img: s.img, px: s.px, py: s.py, k: 2 / s.d } : null; }
  const s = enemySprite(art, 'heg'); return s ? { img: s.img, px: 0.5, py: 0.5 + s.oy, k: s.scale } : null;
}

const wrapA = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export class Stage {
  pts: Pt[] = []; lights: (Light & { t: number; life: number; k0: number })[] = []; readonly under = new Batch(); readonly over = new Batch(); private readonly looks = new Map<number, Look>(); items: Item[] = []; shake = 0; flash: Frame['flash'] = null; private flashT = 6; private t = 0; private trailT = 0; hurt = 0;
  constructor(private readonly s: Sim, public gl: SceneGL | null) {}

  look(u: Unit): Look { let l = this.looks.get(u.id); if (!l) { l = { hits: [], fires: [], real: u.side === 'own' ? 1 : 0, x: u.x, y: u.y, ang: u.ang, seen: u.side === 'own', boom: 0, broke: false, next: 0, pieces: [], cuts: [], warm: 0, nav: R(), hurtT: 9, lit: 1, litT: 0 }; this.looks.set(u.id, l); } return l; }
  add(k: number, x: number, y: number, o: Partial<Pt> = {}): void { if (this.pts.length > 6000) this.pts.splice(0, 300); this.pts.push({ k, x, y, vx: 0, vy: 0, t: 0, life: 1, s0: 20, s1: 40, asp: 1, rot: R() * rad, vr: 0, seed: R(), c: [1, 1, 1], a: 1, drag: 0, under: false, ...o }); }
  light(x: number, y: number, r: number, k: number, life: number, c: V3): void { this.lights.push({ x, y, r, k, k0: k, c, t: 0, life }); if (this.lights.length > 60) this.lights.shift(); }
  /** ist dieses fremde Schiff gerade wirklich zu sehen? */
  sees(u: Unit): boolean { if (u.side === 'own' || u.cls.id === 'tor') return true; const c = this.s.contacts.get(u.id); return !!c && c.k >= 3 && (u.dead ? u.deadT < 60 || c.now : c.now && c.err < 420); }

  /** abgerissene Türme treiben davon */
  private readonly loose: { img: HTMLImageElement; x: number; y: number; vx: number; vy: number; a: number; va: number; size: number; t: number; smoke: number }[] = [];
  private torn(e: Extract<SEvent, { t: 'abriss' }>, quiet: boolean): void {
    const u = this.s.get(e.id)!, D = u.cls.mounts[e.i], T = turOf(u.cls, D.art), S = u.cls.L / (2 * u.cls.hl); this.gl?.stamp(u.id, 0.5 + D.u, 0.5 + D.v, Math.max(0.03, D.r * 1.9), 1, 1, quiet ? 0 : 1); if (quiet || !this.sees(u)) return;
    const q = spot(u, D.u, D.v), side = Math.sign(D.u) || 1, a = u.ang + side * (1.2 + 0.7 * R()), v = 34 + 46 * R(); this.boom(q.x, q.y, 1.9, u.vx, u.vy, true); this.burn(u, 0.5 + D.u, 0.5 + D.v, 0.05, 40); if (T) this.loose.push({ img: T.img, x: q.x, y: q.y, vx: u.vx + Math.cos(a) * v, vy: u.vy + Math.sin(a) * v, a: u.ang + u.mounts[e.i].ang, va: (R() - 0.5) * 1.9, size: D.r * S * T.k, t: 0, smoke: 0 });
    for (let i = 0; i < 26; i++) { const b = a + (R() - 0.5) * 1.3, w = 60 + 380 * R(); this.add(K.spark, q.x, q.y, { vx: u.vx + Math.cos(b) * w, vy: u.vy + Math.sin(b) * w, rot: b, s0: 34, s1: 5, asp: 0.1, life: 0.7 + 1.2 * R(), drag: 1.1, c: [2.8, 1.5, 0.55] }); }
  }
  /** beim Nachrechnen eines gespeicherten Einsatzes: nur, was bleibt (Krater, abgerissene Türme, Wracks) */
  past(e: SEvent): void {
    if (e.t === 'treffer' && !e.shield) { const u = this.s.get(e.id)!, k = Math.sqrt(clamp(e.dmg / 40, 0.35, 4)); this.gl?.stamp(u.id, e.u, e.v, clamp((34 + 38 * k) / (u.cls.L / u.cls.hl / 2), 0.018, 0.15), clamp(0.5 + k * k * 0.35, 0, 1), 0.85, 0); }
    else if (e.t === 'abriss') this.torn(e, true); else if (e.t === 'tot') { const u = this.s.get(e.id)!, l = this.look(u); if (u.cls.id !== 'staffel') { this.split(u, l); l.boom = 60; l.pieces.forEach((p) => { p.x = p.vx * 40; p.y = p.vy * 40; p.r = p.vr * 40; }); } }
  }

  // ---------- Ereignisse ----------

  on(e: SEvent): void {
    const s = this.s;
    if (e.t === 'schuss') {
      const u = s.get(e.id)!, m = e.pd ? 0.5 : clamp(e.big / 34, 0.45, 3.4), c = hexv(e.color), ca = Math.cos(e.a), sa = Math.sin(e.a); this.look(u).warm = 1;
      this.add(K.star, e.x, e.y, { s0: 34 * m, s1: 62 * m, life: 0.13 + 0.05 * m, c: [c[0] * 1.8, c[1] * 1.8, c[2] * 1.8], a: 1.2 }); this.add(K.jet, e.x + ca * 34 * m, e.y + sa * 34 * m, { s0: 46 * m, s1: 80 * m, asp: 0.34, rot: e.a, life: 0.16 + 0.06 * m, c: [c[0] * 2, c[1] * 1.6, c[2] * 1.4] });
      if (!e.pd && e.big > 26) { for (let i = 0; i < 3 + m * 2; i++) this.add(K.smoke, e.x + ca * R() * 60 * m, e.y + sa * R() * 60 * m, { vx: u.vx + ca * (30 + 90 * R()) * m + (R() - 0.5) * 26 * m, vy: u.vy + sa * (30 + 90 * R()) * m + (R() - 0.5) * 26 * m, s0: 12 * m, s1: 46 * m, life: 1.4 + R(), drag: 1.6, c: [0.42, 0.42, 0.45], a: 0.34 }); for (let i = 0; i < 4 * m; i++) { const a = e.a + (R() - 0.5) * 0.7, v = (200 + 500 * R()) * m; this.add(K.spark, e.x, e.y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: a, s0: 22 * m, s1: 6, asp: 0.12, life: 0.3 + 0.3 * R(), drag: 3, c: [2, 1.3, 0.6] }); } }
      this.light(e.x, e.y, 170 + 210 * m, 0.8 + 0.7 * m, 0.16 + 0.06 * m, [c[0] * 1.5 + 0.4, c[1] * 1.3 + 0.2, c[2] * 1.2 + 0.1]); if (u.side === 'own' && e.bow) this.shake = Math.max(this.shake, 0.1 * m);
    } else if (e.t === 'treffer') this.strike(e);
    else if (e.t === 'schildweg') { const u = s.get(e.id)!; if (!this.sees(u)) return; const a = u.ang + [0, 1.571, 3.1416, -1.571][e.sec], L = u.cls.L * (e.sec % 2 ? 0.22 : 0.5), x = u.x + Math.cos(a) * L, y = u.y + Math.sin(a) * L, c = u.side === 'own' ? OWN_SH : HEG_SH; for (let i = 0; i < 34; i++) { const b = a + (R() - 0.5) * 2.4, v = 60 + 260 * R(); this.add(K.spark, x + (R() - 0.5) * u.cls.L * 0.3, y + (R() - 0.5) * u.cls.L * 0.3, { vx: u.vx + Math.cos(b) * v, vy: u.vy + Math.sin(b) * v, rot: b, s0: 26, s1: 5, asp: 0.13, life: 0.5 + 0.8 * R(), drag: 1.5, c: [c[0] * 2, c[1] * 2, c[2] * 2] }); } this.add(K.ring, x, y, { s0: 60, s1: u.cls.L * 0.8, life: 0.7, c, a: 1.4 }); this.light(x, y, u.cls.L, 1.6, 0.4, c); }
    else if (e.t === 'ausfall') { const u = s.get(e.id)!; if (!this.sees(u)) return; const p = u.cls.at[e.sys]; if (!p) return; const q = spot(u, p[0] - 0.5, p[1] - 0.5); this.boom(q.x, q.y, 1.5, u.vx, u.vy); this.burn(u, p[0], p[1], 0.05, 26); }
    else if (e.t === 'abriss') this.torn(e, false);
    else if (e.t === 'kollaps') { const u = s.get(e.id)!; if (!this.sees(u)) return; const c = u.side === 'own' ? OWN_SH : HEG_SH, L = u.cls.L; for (let i = 0; i < 90; i++) { const a = R() * rad, v = 90 + 420 * R(), x = u.x + Math.cos(a) * L * 0.42, y = u.y + Math.sin(a) * L * 0.42; this.add(K.spark, x, y, { vx: u.vx + Math.cos(a) * v, vy: u.vy + Math.sin(a) * v, rot: a, s0: 44, s1: 6, asp: 0.1, life: 0.6 + 1.1 * R(), drag: 1.3, c: [c[0] * 2.4, c[1] * 2.4, c[2] * 2.4] }); } for (const k of [0.7, 1.5]) this.add(K.ring, u.x, u.y, { s0: L * 0.4, s1: L * k, life: 0.5 + 0.5 * k, c, a: 1.6 }); this.light(u.x, u.y, L * 1.8, 2.4, 0.7, c); if (u.side === 'own') this.shake = Math.max(this.shake, 0.7); }
    else if (e.t === 'ueberrascht') { const u = s.get(e.id)!, p = e.sys && u.cls.at[e.sys]; const q = p ? spot(u, p[0] - 0.5, p[1] - 0.5) : u; this.boom(q.x, q.y, 3.4, u.vx, u.vy, true); if (p) this.burn(u, p[0], p[1], 0.06, 34); this.shake = Math.max(this.shake, 0.5); }
    else if (e.t === 'gestoert') { const u = s.get(e.id)!; if (!this.sees(u) || !u.cls.at.bug) return; const q = spot(u, u.cls.at.bug[0] - 0.5, u.cls.at.bug[1] - 0.5); this.boom(q.x, q.y, 1.6, u.vx, u.vy); for (let i = 0; i < 40; i++) { const a = R() * rad, v = 80 + 460 * R(); this.add(K.spark, q.x, q.y, { vx: u.vx + Math.cos(a) * v, vy: u.vy + Math.sin(a) * v, rot: a, s0: 40, s1: 5, asp: 0.09, life: 0.5 + R(), drag: 1.6, c: [1.2, 1.9, 3] }); } }
    else if (e.t === 'buendeln') { const u = s.get(e.id)!; if (e.sec == null || !this.sees(u)) return; const c = u.side === 'own' ? OWN_SH : HEG_SH, a = u.ang + [0, 1.571, 3.1416, -1.571][e.sec]; for (let i = 0; i < 36; i++) { const b = R() * rad, x = u.x + Math.cos(b) * u.cls.L * 0.5, y = u.y + Math.sin(b) * u.cls.L * 0.5, tx = u.x + Math.cos(a) * u.cls.L * 0.55 - x, ty = u.y + Math.sin(a) * u.cls.L * 0.55 - y; this.add(K.glow, x, y, { vx: u.vx + tx * 0.55, vy: u.vy + ty * 0.55, s0: 26, s1: 12, life: 1.6 + 0.6 * R(), c, a: 0.9 }); } }
    else if (e.t === 'feuer') { const u = s.get(e.id)!, w = u.cls.w * u.cls.hl * 2; this.burn(u, 0.5 + (R() - 0.5) * w * 1.1, 0.5 + (R() - 0.5) * u.cls.hl * 1.3, 0.035 + R() * 0.025, 40); }
    else if (e.t === 'geloescht') { const l = this.look(s.get(e.id)!); if (l.fires.length) l.fires[0].max = Math.min(l.fires[0].max, l.fires[0].t + 2); }
    else if (e.t === 'felsen') { const m = clamp(e.big / 30, 0.5, 3); this.add(K.star, e.x, e.y, { s0: 40 * m, s1: 70 * m, life: 0.18, c: [2, 1.4, 0.8] }); this.light(e.x, e.y, 260 * m, 1, 0.2, [1.4, 1, 0.6]); for (let i = 0; i < 7 * m; i++) { const a = R() * rad, v = 30 + 130 * R(); this.add(K.chunk, e.x, e.y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, s0: 6 + 14 * R() * m, s1: 6 + 8 * R() * m, vr: (R() - 0.5) * 3, life: 2 + 2 * R(), c: [0.3, 0.27, 0.24] }); } for (let i = 0; i < 4; i++) { const a = R() * rad; this.add(K.smoke, e.x, e.y, { vx: Math.cos(a) * 26, vy: Math.sin(a) * 26, s0: 30 * m, s1: 110 * m, life: 2.4, c: [0.34, 0.31, 0.29], a: 0.45, drag: 0.6 }); } }
    else if (e.t === 'stein') { const u = s.get(e.id)!, a = R() * rad, x = u.x + Math.cos(a) * u.cls.L * 0.2, y = u.y + Math.sin(a) * u.cls.L * 0.2; this.shake = Math.max(this.shake, 0.55); for (let i = 0; i < 18; i++) { const b = R() * rad, v = 40 + 140 * R(); this.add(K.chunk, x, y, { vx: Math.cos(b) * v, vy: Math.sin(b) * v, s0: 5 + 14 * R(), s1: 5, vr: 3, life: 2.4, c: [0.36, 0.33, 0.3] }); } this.add(K.star, x, y, { s0: 50, s1: 90, life: 0.2, c: [2, 1.5, 0.9] }); this.gl?.stamp(u.id, 0.5 + (R() - 0.5) * 0.1, 0.3 + 0.4 * R(), 0.045, 0.45, 0.5, 0.2); }
    else if (e.t === 'boom') this.boom(e.x, e.y, 2.6 * e.big, 0, 0, true);
    else if (e.t === 'torptot') this.boom(e.x, e.y, 0.9, 0, 0);
    else if (e.t === 'torpstart') { const u = s.get(e.id)!; for (let i = 0; i < 14; i++) { const a = u.ang + (R() - 0.5) * 0.9; this.add(K.smoke, u.x + Math.cos(u.ang) * u.cls.L * 0.42, u.y + Math.sin(u.ang) * u.cls.L * 0.42, { vx: u.vx + Math.cos(a) * 60 * R(), vy: u.vy + Math.sin(a) * 60 * R(), s0: 14, s1: 66, life: 1.8 + R(), c: [0.6, 0.63, 0.68], a: 0.4, drag: 1 }); } }
    else if (e.t === 'bomber') { const u = s.get(e.id)!; this.boom(u.x + (R() - 0.5) * 300, u.y + (R() - 0.5) * 300, 1.1, u.vx, u.vy); }
    else if (e.t === 'sprung') { this.add(K.star, e.x, e.y, { s0: 400, s1: 2600, life: 1.1, c: [1.2, 1.9, 3.2], a: 1.6 }); this.add(K.ring, e.x, e.y, { s0: 200, s1: 4200, life: 1.6, c: [0.7, 1.3, 2.4] }); this.add(K.ring, e.x, e.y, { s0: 100, s1: 2400, life: 2.4, c: [0.5, 0.9, 1.8] }); this.light(e.x, e.y, 4200, 3.4, 1.2, [0.8, 1.3, 2.2]); this.shake = 0.8; for (let i = 0; i < 80; i++) { const a = R() * rad, v = 300 + 1500 * R(); this.add(K.spark, e.x, e.y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: a, s0: 120, s1: 20, asp: 0.06, life: 0.8 + R(), drag: 1.2, c: [1, 1.7, 2.8] }); } }
    else if (e.t === 'tot') { const u = s.get(e.id)!; if (u.cls.id === 'staffel') { for (let i = 0; i < u.n; i++) this.boom(u.x + (R() - 0.5) * 260, u.y + (R() - 0.5) * 260, 1.2, u.vx, u.vy); } else this.look(u).boom = 0.001; }
  }
  private burn(u: Unit, a: number, b: number, s: number, max: number, p?: number): void { this.look(u).fires.push({ u: a, v: b, s, t: 0, max, ...(p == null ? {} : { p }) }); }
  private strike(e: Extract<SEvent, { t: 'treffer' }>): void {
    const u = this.s.get(e.id)!, l = this.look(u), m = clamp(e.dmg / 40, 0.35, 4), back = e.a + Math.PI; if (!this.sees(u) && u.side !== 'own') { this.add(K.glow, e.x, e.y, { s0: 60 * m, s1: 120 * m, life: 0.3, c: [1, 0.8, 0.5] }); return; } l.hurtT = 0; if (u.side === 'own') { this.hurt = Math.min(1, this.hurt + (e.shield ? 0.06 : 0.16) * m); this.shake = Math.max(this.shake, clamp((e.shield ? 0.1 : 0.22) * m, 0, 1)); }
    if (e.shield) { l.hits.push({ u: e.u, v: e.v, t: 0, k: clamp(0.5 + m * 0.4, 0.5, 1.7) }); if (l.hits.length > 8) l.hits.shift(); const c = u.side === 'own' ? OWN_SH : HEG_SH; this.add(K.star, e.x, e.y, { s0: 30 * m, s1: 70 * m, life: 0.2, c: [c[0] * 2 + 0.5, c[1] * 2 + 0.5, c[2] * 2 + 0.5] }); this.light(e.x, e.y, 300 * Math.sqrt(m), 0.7 * m, 0.22, c); for (let i = 0; i < 5 * m; i++) { const a = back + (R() - 0.5) * 2, v = 80 + 260 * R(); this.add(K.spark, e.x, e.y, { vx: u.vx + Math.cos(a) * v, vy: u.vy + Math.sin(a) * v, rot: a, s0: 20, s1: 4, asp: 0.13, life: 0.25 + 0.4 * R(), drag: 2.5, c: [c[0] * 2.2, c[1] * 2.2, c[2] * 2.2] }); } return; }
    // Rumpftreffer: Blitz, Feuerball, Funkenregen, Splitter, Rauch, Krater mit glühendem Rand
    const k = Math.sqrt(m); this.gl?.stamp(u.id, e.u, e.v, clamp((34 + 38 * k) / (u.cls.L / u.cls.hl / 2), 0.018, 0.15), clamp(0.5 + m * 0.35, 0, 1), 0.85, 1); this.add(K.star, e.x, e.y, { s0: 60 * k, s1: 130 * k, life: 0.2, c: [2.6, 1.9, 1.1], a: 1.3 }); this.light(e.x, e.y, 330 * k, 1.5 * k, 0.4, [2, 1.1, 0.45]);
    for (let i = 0; i < 3 + 3 * k; i++) { const a = back + (R() - 0.5) * 2.2, v = 20 + 80 * R() * k; this.add(K.fire, e.x, e.y, { vx: u.vx + Math.cos(a) * v, vy: u.vy + Math.sin(a) * v, s0: 22 * k, s1: (55 + 40 * R()) * k, life: 0.55 + 0.5 * R(), vr: R() - 0.5, drag: 1.4 }); }
    for (let i = 0; i < 9 * k; i++) { const a = back + (R() - 0.5) * 1.9, v = (120 + 520 * R()) * k; this.add(K.spark, e.x, e.y, { vx: u.vx + Math.cos(a) * v, vy: u.vy + Math.sin(a) * v, rot: a, s0: 30 * k, s1: 5, asp: 0.1, life: 0.4 + 0.8 * R(), drag: 1.7, c: [2.6, 1.5, 0.6] }); }
    for (let i = 0; i < 3 * k; i++) { const a = back + (R() - 0.5) * 2, v = 40 + 150 * R(); this.add(K.chunk, e.x, e.y, { vx: u.vx + Math.cos(a) * v, vy: u.vy + Math.sin(a) * v, s0: 5 + 10 * R() * k, s1: 4 + 7 * R() * k, vr: (R() - 0.5) * 7, life: 2.5 + 3 * R(), c: [0.32, 0.31, 0.32] }); }
    for (let i = 0; i < 2 + k; i++) { const a = back + (R() - 0.5) * 1.6; this.add(K.smoke, e.x, e.y, { vx: u.vx * 0.8 + Math.cos(a) * 34, vy: u.vy * 0.8 + Math.sin(a) * 34, s0: 26 * k, s1: 105 * k, life: 1.8 + 1.4 * R(), c: [0.16, 0.15, 0.15], a: 0.6, drag: 0.7 }); }
  }
  /** Explosion im Raum: Größe 1 = Bauteil, 3 = Torpedo, 8 = Schiff */
  boom(x: number, y: number, m: number, vx: number, vy: number, ring = false): void {
    const k = Math.sqrt(m), n = Math.pow(m, 0.8); this.add(K.star, x, y, { s0: 90 * n, s1: 200 * n, life: 0.22 + 0.06 * k, c: [2.6, 2, 1.4], a: 1.3 }); this.add(K.glow, x, y, { s0: 130 * n, s1: 260 * n, life: 0.6 + 0.2 * k, c: [1.2, 0.45, 0.12], a: 0.55 }); if (ring || m > 2) this.add(K.ring, x, y, { s0: 40 * m, s1: 330 * m, life: 0.9 + 0.2 * k, c: [1.6, 1.1, 0.8], a: 1.1 }); this.light(x, y, 480 * m, 1.6 * k, 0.5 + 0.3 * k, [2.2, 1.2, 0.5]);
    for (let i = 0; i < 7 + 4.5 * m; i++) { const a = R() * rad, v = (20 + 95 * R()) * k; this.add(K.fire, x + Math.cos(a) * 22 * m * R(), y + Math.sin(a) * 22 * m * R(), { vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, s0: 34 * k, s1: (80 + 90 * R()) * k, life: 0.8 + 0.7 * R() + 0.14 * m, vr: (R() - 0.5) * 1.2, drag: 1.1, a: m > 3 ? 0.72 : 1 }); }
    for (let i = 0; i < 14 + 12 * m; i++) { const a = R() * rad, v = (140 + 720 * R() * R()) * k; this.add(K.spark, x, y, { vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, rot: a, s0: 34 * k, s1: 6, asp: 0.09, life: 0.6 + 1.4 * R(), drag: 1, c: [2.8, 1.5, 0.55] }); }
    for (let i = 0; i < 4 + 5 * m; i++) { const a = R() * rad, v = (30 + 170 * R()) * k; this.add(K.chunk, x, y, { vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, s0: (4 + 13 * R() ** 2) * k, s1: (3 + 10 * R() ** 2) * k, vr: (R() - 0.5) * 6, life: 4 + 5 * R(), c: [0.3, 0.29, 0.31] }); }
    for (let i = 0; i < 3 + 2 * m; i++) { const a = R() * rad; this.add(K.smoke, x, y, { vx: vx + Math.cos(a) * 34 * k, vy: vy + Math.sin(a) * 34 * k, s0: 50 * k, s1: (160 + 120 * R()) * k, life: 2.6 + 2.4 * R(), c: [0.13, 0.12, 0.13], a: 0.6, drag: 0.6 }); }
  }

  // ---------- je Bild ----------

  /** dt: vergangene Zeit (s), wall: echte Zeit für Blinken und Flackern */
  update(dt: number, wall: number): void {
    const s = this.s; this.t = wall; this.shake = Math.max(0, this.shake - dt * 1.5); this.hurt = Math.max(0, this.hurt - dt * 0.8); let n = 0;
    for (const p of this.pts) { p.t += dt; if (p.t >= p.life) continue; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; this.pts[n++] = p; } this.pts.length = n; this.lights = this.lights.filter((l) => { l.t += dt; l.k = l.k0 * Math.max(0, 1 - l.t / l.life) ** 1.4; return l.t < l.life; });
    // Blitze in den Ionenwolken
    this.flashT -= dt; if (this.flash) { this.flash.k *= Math.exp(-dt * 5); if (R() < dt * 5) this.flash.k = Math.max(this.flash.k, 0.7); if (this.flash.k < 0.03) this.flash = null; } if (this.flashT <= 0) { this.flashT = 2 + R() * 6; const L = s.zones.map((z, i) => [z, i] as const).filter(([z]) => z.kind === 'wolke'); if (L.length) this.flash = { zone: L[Math.floor(R() * L.length)][1], x: (R() - 0.5) * 1.1, y: (R() - 0.5) * 1.1, k: 1 }; }
    for (const u of s.units) { const l = this.look(u); l.hurtT += dt; l.warm = Math.max(0, l.warm - dt * 0.8); for (const h of l.hits) h.t += dt; l.hits = l.hits.filter((h) => h.t < 1.1); if (u.gone && !u.dead) continue; const vis = this.sees(u), h = u.hull / u.hullMax; if (h < 0.4 && !u.dead) { l.litT -= dt; if (l.litT <= 0) { l.lit = l.lit < 0.5 ? 1 : R() < 0.55 ? 0 : 0.35; l.litT = l.lit < 0.5 ? 0.04 + 0.2 * R() : (0.15 + 2.6 * R()) * (0.3 + h * 2); } } else l.lit = 1; if (vis) { l.real = Math.min(1, l.real + dt * 1.6); l.seen = true; } else l.real = Math.max(0, l.real - dt * 0.9); this.flames(u, l, dt, vis); if (l.boom && dt) this.dying(u, l, dt, vis); }
    for (let i = this.loose.length - 1; i >= 0; i--) { const q = this.loose[i]; q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt; q.smoke -= dt; if (q.smoke <= 0 && q.t < 9 && dt) { q.smoke = 0.09; this.add(K.smoke, q.x, q.y, { vx: q.vx * 0.3, vy: q.vy * 0.3, s0: q.size * 0.2, s1: q.size * 0.8, life: 2 + R(), c: [0.14, 0.13, 0.14], a: 0.5 * (1 - q.t / 9) }); if (q.t < 3) this.add(K.fire, q.x, q.y, { vx: q.vx * 0.5, vy: q.vy * 0.5, s0: q.size * 0.12, s1: q.size * 0.36, life: 0.5, a: 0.6 }); } if (q.t > 90) this.loose.splice(i, 1); }
    // Torpedos ziehen eine Rauchspur
    this.trailT += dt; if (this.trailT > 0.045) { this.trailT = 0; for (const k of s.torps) { if (!k.seen && k.side === 'heg') continue; const b = k.ang + Math.PI; this.add(K.smoke, k.x + Math.cos(b) * 44, k.y + Math.sin(b) * 44, { vx: Math.cos(b) * 24 + (R() - 0.5) * 12, vy: Math.sin(b) * 24 + (R() - 0.5) * 12, s0: 8, s1: 34 + 22 * R(), life: 2.6 + 1.4 * R(), c: [0.46, 0.47, 0.52], a: 0.34, under: true }); } }
  }
  private flames(u: Unit, l: Look, dt: number, vis: boolean): void {
    if (!l.fires.length) return; if (!u.dead && u.beaten !== 'ergeben') l.fires.slice(0, Math.max(0, l.fires.length - u.fires - 1)).forEach((f) => { if (f.max - f.t > 6) f.max = f.t + 5; }); for (const f of l.fires) { f.t += dt; if (!vis || R() > dt * 16) continue; const q = spot(u, f.u - 0.5, f.v - 0.5), z = f.s * (u.cls.L / u.cls.hl / 2), a = R() * rad, P = f.p == null ? null : l.pieces[f.p]; if (P) { q.x += P.x; q.y += P.y; } this.add(K.fire, q.x + (R() - 0.5) * z * 0.9, q.y + (R() - 0.5) * z * 0.9, { a: P ? 0.4 : 0.42, vx: u.vx + Math.cos(a) * 12, vy: u.vy + Math.sin(a) * 12, s0: z * 0.3, s1: z * (0.7 + 0.8 * R()), life: 0.45 + 0.6 * R(), vr: (R() - 0.5) * 2 }); if (R() < 0.5) this.add(K.smoke, q.x, q.y, { vx: u.vx * 0.55 + Math.cos(a) * 14, vy: u.vy * 0.55 + Math.sin(a) * 14, s0: z * 0.6, s1: z * (2.4 + 1.6 * R()), life: 3 + 2.4 * R(), c: [0.1, 0.095, 0.1], a: 0.55 }); if (R() < 0.08) this.light(q.x, q.y, z * 6, 0.35, 0.3, [1.8, 0.7, 0.2]); } l.fires = l.fires.filter((f) => f.t < f.max);
  }
  /** Untergang: erst eine Kette von Explosionen über den Rumpf, dann zerbricht das Schiff */
  private dying(u: Unit, l: Look, dt: number, vis: boolean): void {
    const big = clamp(u.cls.L / 420, 0.6, 5.5), T = 1.1 + 0.55 * big; l.boom += dt; if (l.boom < T) { l.next -= dt; if (l.next <= 0) { l.next = 0.1 + 0.22 * R(); if (vis) { const su = (R() - 0.5) * u.cls.w * u.cls.hl * 2.6, sv = (R() - 0.5) * u.cls.hl * 1.7, q = spot(u, su, sv); this.boom(q.x, q.y, 0.8 + big * 0.45 * R(), u.vx, u.vy); this.gl?.stamp(u.id, 0.5 + su, 0.5 + sv, 0.05 + 0.04 * R(), 1, 0.9, 1); this.shake = Math.max(this.shake, 0.35); } } return; }
    if (!l.broke) { l.broke = true; if (vis || u.side === 'own') { this.boom(u.x, u.y, 2.4 + big * 1.05, u.vx, u.vy, true); this.add(K.ring, u.x, u.y, { s0: 200, s1: 1500 * Math.sqrt(big), life: 2.2, c: [1.2, 0.9, 0.7], a: 0.9 }); this.light(u.x, u.y, 2600 * Math.sqrt(big), 3, 1.5, [2.3, 1.3, 0.6]); this.shake = Math.min(1.2, 0.6 + big * 0.12); for (let i = 0; i < 4 + 2 * big; i++) { const q = spot(u, (R() - 0.5) * u.cls.w, (R() - 0.5) * u.cls.hl * 1.6); this.boom(q.x, q.y, 1 + big * 0.5 * R(), u.vx, u.vy); } }
      this.split(u, l); }
    for (const p of l.pieces) { p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; }
  }
  private split(u: Unit, l: Look): void {
    l.broke = true; { const n = u.cls.L > 700 ? 3 : 2; l.cuts = n === 3 ? [0, 0.36 + 0.06 * R(), 0.62 + 0.06 * R(), 1] : [0, 0.46 + 0.1 * R(), 1]; for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2, a = u.ang + Math.PI + (R() - 0.5) * 1.4, v = -k * (14 + 10 * R()); l.pieces.push({ x: 0, y: 0, vx: Math.cos(a) * v * -1 + (R() - 0.5) * 9, vy: Math.sin(a) * v * -1 + (R() - 0.5) * 9, r: 0, vr: (R() - 0.5) * 0.05 }); for (let j = 0; j < 4; j++) { const up = i === 0 ? false : i === n - 1 ? true : j % 2 === 0; this.burn(u, 0.5 + (R() - 0.5) * u.cls.w * u.cls.hl * 2.6, clamp(l.cuts[i + (up ? 0 : 1)] + (up ? 1 : -1) * (0.02 + 0.05 * R()), 0.06, 0.94), 0.018 + 0.026 * R(), 22 + 26 * R(), i); } } }
  }

  /** Listen für die Grafikkarte füllen; ghosts: Funkbilder unklarer Kontakte mitzeichnen */
  build(V: View, sel: Set<number>): Item[] {
    const s = this.s, U = this.under, O = this.over, L: Item[] = (this.items = []); U.clear(); O.clear(); const t = this.t;
    for (const p of this.pts) { const k = p.t / p.life, e = p.k === K.glow || p.k === K.star ? 1 - k : 1, sz = p.s0 + (p.s1 - p.s0) * (p.k === K.ring || p.k === K.fire || p.k === K.smoke ? 1 - (1 - k) ** 2 : k); (p.under ? U : O).add(p.x, p.y, sz, sz * p.asp, p.rot, p.k, k, p.seed, p.c[0], p.c[1], p.c[2], p.a * e); }
    const order = [...s.units].sort((a, b) => b.cls.L - a.cls.L);
    for (const u of order) { if (u.gone && !(u.dead)) continue; const l = this.look(u), c = s.contacts.get(u.id); if (u.cls.id === 'koeder' && (u.side === 'own' || l.real > 0.4)) { this.jets(u, 1, t); O.add(u.x, u.y, 40, 40, 0, K.star, 0, 0, 0.3, 1.5, 1.2, 0.5 + 0.5 * Math.sin(t * 6)); } if (u.side === 'own' || u.cls.id === 'tor' || l.real > 0.01) this.ship(u, l, V, L, u.side === 'own' || u.cls.id === 'tor' ? 1 : l.real); if (u.side !== 'own' && c && u.cls.id !== 'tor') this.ghost(u, c, l, L, sel.has(u.id)); }
    for (const q of this.loose) L.push({ img: q.img, x: q.x, y: q.y, a: q.a, size: q.size, small: true, char: 0.6, dark: 1, alpha: clamp((90 - q.t) / 10, 0, 1) });
    for (const p of s.shells) { const m = clamp(p.big / 34, 0.5, 3.6), a = Math.atan2(p.vy, p.vx), c = hexv(p.color), ln = p.pd != null ? 46 : 64 + 48 * m; O.add(p.x - Math.cos(a) * ln * 0.6, p.y - Math.sin(a) * ln * 0.6, ln, (p.pd != null ? 5 : 7 + 5 * m), a, K.bolt, 0, 0, c[0] * 2, c[1] * 1.8, c[2] * 1.7, p.pd != null ? 0.75 : 1.1); if (m > 0.9) U.add(p.x, p.y, 70 * m, 70 * m, 0, K.glow, 0, 0, c[0] * 0.35, c[1] * 0.3, c[2] * 0.3, 0.6); }
    const T1 = projectileSprite('heg-torpedo-ki'), T2 = projectileSprite('split-rakete-ki'); for (const k of s.torps) { if (!k.seen && k.side === 'heg') continue; const im = k.side === 'heg' ? T1 : T2; if (im) L.push({ img: im, x: k.x, y: k.y, a: k.ang, size: k.small ? 80 : 125, small: true }); const b = k.ang + Math.PI; U.add(k.x + Math.cos(b) * 74, k.y + Math.sin(b) * 74, 52, 10, b, K.jet, 0, k.id % 7, 2.2, 1.2, 0.5, 1.2); O.add(k.x + Math.cos(b) * 42, k.y + Math.sin(b) * 42, 36, 36, 0, K.star, 0, 0, 1.6, 0.8, 0.35, 0.8); }
    for (const p of s.probes) { O.add(p.x, p.y, 46, 46, 0, K.star, 0, 0, 0.5, 1.6, 1.9, 0.45 + 0.55 * Math.max(0, Math.sin(t * 3.4))); if (p.t < 32) U.add(p.x - p.vx * 0.12, p.y - p.vy * 0.12, 40, 7, Math.atan2(-p.vy, -p.vx), K.jet, 0, 1, 0.8, 1.5, 1.9, 0.7); }
    for (const w of s.waves) { const k = 1 - w.r / Math.max(w.max, w.own ? 0 : 20000); if (w.r > 60) O.add(w.x, w.y, w.r, w.r, 0, K.wave, 0, 0, w.own ? 0.2 : 0.95, w.own ? 0.95 : 0.32, w.own ? 1 : 0.24, Math.max(0, k) * 0.8 + 0.05); }
    return L;
  }
  private jets(u: Unit, a: number, t: number): void {
    const P = picOf(u.cls); if (!P || u.thr < 0.02 || u.dead) return; const S = u.cls.L / (2 * u.cls.hl), e = P.eng, c = hexv(e.color, 1.5), out = u.sys.antrieb?.out ? 0.35 : 1, k = u.thr * out * (u.energy === 'antrieb' ? 1.25 : 1), w = (e.w ?? 1 / 26) * S * 1.05, ln = (0.05 + 0.2 * k) * S * (u.cls.L > 1000 ? 0.75 : 1), b = u.ang + Math.PI;
    e.xs.forEach((x, i) => { const q = spot(u, x, e.y), f = out < 1 ? (Math.sin(t * 23 + i) > 0 ? 1 : 0.2) : 1; this.under.add(q.x + Math.cos(b) * ln * 0.92, q.y + Math.sin(b) * ln * 0.92, ln, w, b, K.jet, 0, i * 1.7 + (u.id % 5), c[0], c[1], c[2], a * f * (0.45 + 0.85 * k)); this.over.add(q.x, q.y, w * 1.7, w * 1.7, 0, K.glow, 0, 0, c[0] * 0.6, c[1] * 0.6, c[2] * 0.6, a * f * k * 0.75); });
  }
  private ship(u: Unit, l: Look, V: View, L: Item[], real: number): void {
    const P = picOf(u.cls); if (!P) return; const c = u.cls, S = c.L / (2 * c.hl), hurt = 1 - u.hull / u.hullMax, own = u.side === 'own', t = this.t, dead = u.dead; let x = u.x, y = u.y, a = u.ang;
    if (c.id === 'staffel') { for (let i = 0; i < u.n; i++) { const o = [[0, 0], [-150, 150], [-150, -150], [-300, 0]][i], ca = Math.cos(a), sa = Math.sin(a), bx = x + ca * o[0] - sa * o[1], by = y + sa * o[0] + ca * o[1]; L.push({ img: P.img, x: bx, y: by, a: a + 0.05 * Math.sin(t * 1.3 + i), size: S, alpha: real, small: true }); for (const e of P.eng.xs) { const r = e * S, b = a + Math.PI, ex = bx - ca * P.eng.y * S - sa * r, ey = by - sa * P.eng.y * S + ca * r; this.under.add(ex + Math.cos(b) * 42, ey + Math.sin(b) * 42, 44, 9, b, K.jet, 0, i, 0.8, 1.6, 2, real); } } return; }
    if (c.id === 'koeder') { L.push({ img: P.img, x, y, a, size: S, small: true }); return; } if (own) { l.x = x; l.y = y; l.ang = a; }
    if (c.v) this.jets(u, real, t);
    const it: Item = { img: P.img, x, y, a, size: S, dmg: u.id, alpha: real, char: dead ? Math.min(0.55, 0.2 + u.deadT * 0.05) : clamp(hurt * 0.4 - 0.05, 0, 0.35), dark: dead ? 1 : u.beaten === 'ergeben' ? 0.85 : u.side === 'frei' && c.id === 'wrack' ? 1 : own ? 1 - 0.75 * u.ready - 0.25 * (u.lever ? 1 : 0) : (u.battle ? 0 : u.lever ? 0.25 : 0.75), grey: c.tint === 'stahl' ? 0.82 : 0 }; if (l.lit < 1 && !dead) it.dark = Math.max(it.dark ?? 0, 1 - l.lit);
    if (dead && l.broke) { l.pieces.forEach((p, i) => L.push({ ...it, x: u.x + p.x, y: u.y + p.y, a: a + p.r, cut: [l.cuts[i] === 0 ? -1 : l.cuts[i], l.cuts[i + 1] === 1 ? 2 : l.cuts[i + 1], (u.id * 0.37) % 1], burn: clamp(1.4 - (l.boom - 2) / 26, 0, 1.4) })); return; }
    const sh = u.shield.map((v) => v / Math.max(1, u.shMax)), on = u.shMax > 0 ? (own ? u.ready : u.battle ? 1 : 0.35) * real : 0; if (on > 0.02 || l.hits.length) it.shield = { sec: sh.map((v) => (v <= 0.01 ? 0 : 0.18 + 0.82 * v)).map((v, i) => (u.foc == null ? v : i === u.foc ? v + (0.5 + 0.6 * v) * u.focT : v * (1 - u.focT))), on: on * (0.5 + 0.5 * Math.min(1, V.z * S / 260)), col: own ? OWN_SH : HEG_SH, hits: l.hits }; L.push(it);
    // Türme sitzen auf dem Rumpf und schwenken
    if (S * V.z > 40) for (let i = 0; i < u.mounts.length; i++) { const D = c.mounts[i], m = u.mounts[i], T = m.off ? null : turOf(c, D.art); if (!T) continue; const size = D.r * S * T.k, q = spot(u, D.u, D.v), b = a + m.ang, out = !!u.sys[D.sys]?.out; if (size * V.z < 5) continue; const rec = m.rec * size * 0.05; if (real <= 0.01) continue; L.push({ img: T.img, x: q.x - Math.cos(b) * rec, y: q.y - Math.sin(b) * rec, a: b, size, piv: [T.px - 0.5, T.py - 0.5], small: true, alpha: real, char: out ? 0.75 : 0, dark: it.dark, grey: it.grey }); if (out && R() < 0.04 && real > 0.6) this.add(K.spark, q.x, q.y, { vx: (R() - 0.5) * 120, vy: (R() - 0.5) * 120, s0: 14, s1: 3, asp: 0.14, life: 0.4, c: [1.4, 1.8, 2.6] }); }
    // Positionslichter: rot an Backbord, grün an Steuerbord, weiß am Heck; in Tarnfahrt aus
    if (!dead && c.v && real > 0.5 && u.beaten !== 'ergeben' && (own ? u.ready > 0.1 || u.lever > 1 : true)) { const w = c.w * c.hl * 1.5, bl = Math.max(0, Math.sin(t * 2.1 + l.nav * 6)) ** 8, z = 7 + c.L * 0.007; for (const [su, sv, cl] of [[-w, 0.05, [2.4, 0.25, 0.2]], [w, 0.05, [0.25, 2.2, 0.6]], [0, c.hl * 0.78, [1.6, 1.8, 2.2]]] as [number, number, V3][]) { const q = spot(u, su, sv); this.over.add(q.x, q.y, z * 1.7, z * 1.7, 0, K.glow, 0, 0, cl[0], cl[1], cl[2], (0.18 + bl) * real * 0.7); } }
    // Rohre laden: Licht sammelt sich in den Mündungen, immer heller und unruhiger
    if (u.charge && !dead) { const k = Math.min(1, u.charge.t / u.charge.max), g = own ? [2.3, 1.1, 0.4] : [0.9, 1.3, 2.4], M: [number, number][] = c.bow ? c.bow.at : c.mounts.flatMap((D, i): [number, number][] => (D.size === 'xl' ? [[D.u + Math.sin(u.mounts[i].ang) * D.r * 0.9, D.v - Math.cos(u.mounts[i].ang) * D.r * 0.9]] : [])), z = (26 + c.L * 0.075) * (0.35 + 0.65 * k) * (0.9 + 0.12 * Math.sin(t * (12 + 26 * k))); for (const [su, sv] of M) { const q = spot(u, su, sv); this.over.add(q.x, q.y, z, z, 0, K.glow, 0, 0, g[0], g[1], g[2], (0.25 + 0.85 * k) * real); this.over.add(q.x, q.y, z * (0.6 + 0.9 * k), z * (0.6 + 0.9 * k), t * 0.7, K.star, 0, 0, g[0], g[1], g[2], k * k * real); if (real > 0.5 && R() < 0.1 + 0.5 * k) { const b = R() * rad, w = z * (2 + 2 * R()); this.add(K.spark, q.x + Math.cos(b) * w, q.y + Math.sin(b) * w, { vx: u.vx - Math.cos(b) * w * 2.4, vy: u.vy - Math.sin(b) * w * 2.4, rot: b, s0: 16, s1: 4, asp: 0.16, life: 0.4, c: [g[0], g[1], g[2]], a: 0.9 }); } } const q = spot(u, 0, -c.hl * 0.6); if (R() < 0.3) this.light(q.x, q.y, 160 + c.L * 0.6 * k, 0.5 * k * real, 0.12, [g[0] * 0.6, g[1] * 0.6, g[2] * 0.6]); }
    // Ausweichschub: Stichflammen quer aus dem Rumpf
    if (u.dash > 0 && !dead) { const b = u.dashA + Math.PI, side = Math.sign(Math.sin(wrapA(b - a))) || 1, k = Math.min(1, u.dash * 1.4); for (const sv of [-0.6, -0.3, 0.3, 0.6]) { const q = spot(u, side * c.w * c.hl * 1.5, sv * c.hl), n = c.L * 0.2 * (0.8 + 0.35 * R()); this.over.add(q.x + Math.cos(b) * n * 0.9, q.y + Math.sin(b) * n * 0.9, n, c.L * 0.028, b, K.jet, 0, sv * 7, 1.3, 1.9, 2.4, k * real); } if (R() < 0.5) { const q = spot(u, side * c.w * c.hl * 1.5, (R() - 0.5) * c.hl); this.add(K.smoke, q.x, q.y, { vx: Math.cos(b) * 120, vy: Math.sin(b) * 120, s0: 14, s1: 60, life: 1.2, c: [0.4, 0.45, 0.5], a: 0.25 }); } }
    // glühende Mündungen nach dem Schuss
    if (l.warm > 0 && c.bow) for (const [su, sv] of c.bow.at) { const q = spot(u, su, sv); this.over.add(q.x, q.y, 16, 16, 0, K.glow, 0, 0, 1.8, 0.6, 0.15, l.warm * 0.8 * real); }
    if (c.id === 'tor') { this.over.add(x, y, 620, 620, t * 0.2, K.star, 0, 0, 0.25, 0.7, 1.4, 0.55 + 0.15 * Math.sin(t * 1.3)); this.over.add(x, y, 900, 900, 0, K.glow, 0, 0, 0.1, 0.35, 0.8, 0.6); }
    if (c.id === 'boje' && !dead) this.over.add(x, y, 70, 70, 0, K.star, 0, 0, 1.8, 0.3, 0.2, 0.3 + 0.9 * Math.max(0, Math.sin(t * 2.6)) ** 6);
  }
  /** Kontakt, der nur gemessen und nicht gesehen wird: Funkbild am vermuteten Ort */
  private ghost(u: Unit, c: Contact, l: Look, L: Item[], sel: boolean): void {
    if (c.k < 2 || l.real > 0.95 || u.dead) return; const W = u.guise ? CLASSES[u.guise] : u.cls, P = picOf(W); if (!P) return; const a = (1 - l.real) * (c.now ? 0.9 : 0.55) * (sel ? 1.1 : 1), foe = u.side === 'heg' && c.k >= 3; L.push({ img: P.img, x: c.x, y: c.y, a: c.ang, size: W.L / (2 * W.hl), holo: 1, tint: foe ? [1.3, 0.42, 0.34] : [0.75, 0.95, 1.05], alpha: a });
  }
}
/** alle Bilder des Einsatzes schon während der Besprechung auf die Grafikkarte bringen, eines je Bildaufbau, damit nichts stockt */
export function warm(s: Sim, gl: SceneGL): boolean {
  let ok = true, left = 1; const need = (im: HTMLImageElement | null | undefined): void => { if (!im) { ok = false; return; } if (gl.has(im)) return; ok = false; if (left-- > 0) gl.texOf(im); };
  for (const u of s.units) { need(picOf(u.cls)?.img); for (const m of u.cls.mounts) need(turOf(u.cls, m.art)?.img); } if (s.mission.id === 'urmeter') need(picOf(CLASSES.staffel)?.img); need(projectileSprite('heg-torpedo-ki')); need(projectileSprite('split-rakete-ki')); return ok;
}
