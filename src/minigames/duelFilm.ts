/**
 * Vorspann des Schweren Gefechts: Kamerafahrt am Gegner entlang, Schwenk zum eigenen Schiff mit der Besatzung, dann auf
 * Gefechtsabstand. Beim ersten Treffen mit einem Gegner ganz, danach kurz; Antippen überspringt. Rechnet nur Kamera und
 * Zeiten, gezeichnet wird in duel.ts.
 */
import { clamp } from './common';
import { toWorld, type DuelShip } from './duelSim';

export interface Cam { x: number; y: number; z: number }
const KEY = 'x4-sektorbau-duell-film';
type Seen = Record<string, number>;
const load = (): Seen | 'aus' => { try { const q = globalThis.localStorage?.getItem(KEY); return q === 'aus' ? 'aus' : (JSON.parse(q ?? '{}') as Seen); } catch { return {}; } };
/** Vorspann ganz abschalten (Einstellung auf der Spielseite) */
export const filmOff = (): boolean => load() === 'aus';
export function setFilmOff(off: boolean): void { try { if (off) globalThis.localStorage?.setItem(KEY, 'aus'); else globalThis.localStorage?.removeItem(KEY); } catch { /* Speicher nicht verfügbar */ } }

const ease = (k: number): number => { const q = clamp(k, 0, 1); return q * q * (3 - 2 * q); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

export class DuelFilm {
  t = 0;
  /** Ende von: Gegner, Schwenk, eigenes Schiff, Rückfahrt */
  readonly cut: [number, number, number, number];
  constructor(readonly full: boolean) { this.cut = full ? [3.1, 3.9, 6.6, 7.7] : [1.7, 1.7, 1.7, 2.7]; }
  /** Vorspann für diesen Gegner, oder null (abgeschaltet oder Bewegung reduziert) */
  static start(foe: string): DuelFilm | null {
    const q = load();
    if (q === 'aus' || (typeof document !== 'undefined' && document.documentElement?.classList.contains('calm'))) return null;
    const n = q[foe] ?? 0;
    try { globalThis.localStorage?.setItem(KEY, JSON.stringify({ ...q, [foe]: n + 1 })); } catch { /* dann jedes Mal ganz */ }
    return new DuelFilm(n === 0);
  }
  get done(): boolean { return this.t >= this.cut[3]; }
  /** zur Rückfahrt springen */
  skip(): void { this.t = Math.max(this.t, this.cut[2]); }
  /** 0 … 1: Einblendung der Tafel zum Gegner bzw. zum eigenen Schiff */
  get foeK(): number { return clamp(Math.min((this.t - 0.35) / 0.5, (this.cut[0] - this.t) / 0.3), 0, 1); }
  get ownK(): number { return this.full ? clamp(Math.min((this.t - this.cut[1] + 0.25) / 0.5, (this.cut[2] - this.t) / 0.3), 0, 1) : 0; }
  /** Zeit seit Beginn der Tafel zum eigenen Schiff */
  get ownT(): number { return this.t - this.cut[1] + 0.25; }
  /** schwarze Balken oben und unten (0 … 1) */
  get bars(): number { return clamp(Math.min(this.t / 0.35, (this.cut[3] - this.t) / 0.6), 0, 1); }

  /** Kamera zu diesem Zeitpunkt; from: Blickfang der Lage (Sprungtor, Minen), end: Einstellung, mit der das Gefecht beginnt */
  cam(p: DuelShip, e: DuelShip, h: number, end: Cam, from?: { x: number; y: number }): Cam {
    const [a, b, c, d] = this.cut, near = (s: DuelShip) => clamp((h * 0.58) / (s.hl * 2), 0.75, 2.6);
    const foe = (k: number): Cam => {
      const q = ease(k), z = near(e), [x0, y0] = from ? [from.x, from.y] : toWorld(e, -e.hl * 0.75, e.hw * 0.7), [x1, y1] = toWorld(e, e.hl * 0.3, 0), g = from ? ease(k * 1.5) : q;
      return { x: mix(x0, x1, g), y: mix(y0, y1, g) + (h * 0.04) / z, z: from ? z * mix(0.6, 1, g) : z * mix(1.08, 0.94, q) };
    };
    const own = (k: number): Cam => { const z = near(p) * 0.9, [x, y] = toWorld(p, p.hl * mix(0.45, -0.15, ease(k)), 0); return { x, y: y + (h * 0.13) / z, z: z * mix(1, 0.92, k) }; };
    const blend = (u: Cam, v: Cam, k: number, dip: number): Cam => { const q = ease(k); return { x: mix(u.x, v.x, q), y: mix(u.y, v.y, q), z: Math.exp(mix(Math.log(u.z), Math.log(v.z), q)) * (1 - dip * Math.sin(Math.PI * q)) }; };
    if (this.t < a) return foe(this.t / a);
    if (this.t < b) return blend(foe(1), own(0), (this.t - a) / (b - a), 0.55);
    if (this.t < c) return own((this.t - b) / (c - b));
    return blend(this.full ? own(1) : foe(1), end, (this.t - c) / (d - c), 0);
  }
}
