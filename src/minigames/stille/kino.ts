/**
 * „Stille Fahrt“: Kameramomente. Zeigt Einschläge, Salven und Untergänge aus der Nähe, ohne dass der Überblick verloren geht:
 * Das ganze Bild gehört dem Moment nur, wenn gerade niemand die eigenen Schiffe bedroht, und dann steht die Zeit fast still.
 * Sonst läuft er in einem kleinen Fenster, und die Karte bleibt sichtbar und bedienbar. Antippen beendet ihn sofort.
 */
import type { P2 } from './sim';

export type KinoMode = 'auto' | 'fenster' | 'aus';
/** Einstellung: wohin die Kamera schaut (Ort, sichtbare Breite in m), wie lange (s, echte Zeit), wann sie früher endet */
export interface Shot { d: number; at: () => (P2 & { size: number }) | null; until?: () => boolean; /** langsam heran (> 0) oder zurück */ push?: number }
export interface Offer { /** Rang: höhere lösen niedrigere ab */ prio: number; /** Schiff, um das es geht */ id: number; cap: string; shots: Shot[]; /** darf das ganze Bild bekommen */ big: boolean; /** so schnell läuft die Zeit im Fenster */ slow?: number; /** so schnell laufen Feuer und Trümmer im ganzen Bild, während die Schiffe fast stehen */ fx?: number }
interface Take extends Offer { i: number; t: number; full: boolean; x: number; y: number; size: number; cut: boolean }

/** Tempo der Zeit, solange der Moment das ganze Bild füllt; Pausen zwischen zwei Momenten (s) */
export const KINO = { full: 0.14, gapFull: 25, gapWin: 8, gapTop: 5 };
const KEY = 'x4-sektorbau-stille-kamera';
export function kinoMode(): KinoMode { try { const v = globalThis.localStorage?.getItem(KEY); return v === 'fenster' || v === 'aus' ? v : 'auto'; } catch { return 'auto'; } }
export function setKinoMode(m: KinoMode): void { try { globalThis.localStorage?.setItem(KEY, m); } catch { /* Speicher nicht verfügbar */ } }

export class Kino {
  take: Take | null = null; mode: KinoMode = kinoMode(); private lastFull = -99; private lastWin = -99; private now = 0;
  /** free: darf ein Moment gerade das ganze Bild bekommen? */
  constructor(private readonly free: (id: number) => boolean) {}
  get full(): boolean { return !!this.take?.full; }
  /** Zeitlupe des laufenden Moments */
  get pace(): number { const T = this.take; return !T ? 1 : T.full ? KINO.full : T.slow ?? 1; }
  /** Tempo von Feuer, Funken und Trümmern */
  get fx(): number { const T = this.take; return !T ? 1 : T.full ? T.fx ?? 0.45 : T.slow ?? 1; }
  offer(o: Offer): boolean {
    if (this.mode === 'aus') return false; const T = this.take, big = o.big && this.mode === 'auto' && this.free(o.id) && this.now - this.lastFull > (o.prio >= 4 ? KINO.gapTop : KINO.gapFull);
    // derselbe Gegner: Der laufende Moment geht weiter, mit neuer Unterschrift und, wenn es sich lohnt, im ganzen Bild
    if (T && T.id === o.id && o.prio >= T.prio) { const full = T.full || big; if (full && !T.full) this.lastFull = this.now; this.take = { ...o, i: 0, t: 0, full, x: T.x, y: T.y, size: T.size, cut: false }; return true; }
    if (T ? o.prio <= T.prio : !big && this.now - this.lastWin < (o.prio >= 4 ? KINO.gapTop : KINO.gapWin)) return false;
    const a = o.shots[0]?.at(); if (!a) return false; this.take = { ...o, i: 0, t: 0, full: big, ...a, cut: true }; if (big) this.lastFull = this.now; this.lastWin = this.now; return true;
  }
  /** ganzes Bild auf Wunsch */
  enlarge(): void { if (this.take && !this.take.full) { this.take.full = true; this.lastFull = this.now; } }
  stop(): void { if (this.take) { this.take = null; this.lastWin = this.now; } }
  /** dt: echte Zeit */
  step(dt: number): void {
    this.now += dt; const T = this.take; if (!T) return; T.t += dt; if (T.full && !this.free(T.id)) T.full = false;
    let S = T.shots[T.i], a = S?.at() ?? null; if (!S || !a || T.t >= S.d || S.until?.()) { T.i++; T.t = 0; S = T.shots[T.i]; a = S?.at() ?? null; if (!S || !a) { this.stop(); return; } T.cut = !T.full && Math.hypot(a.x - T.x, a.y - T.y) > T.size * 2; }
    const z = a.size * (1 - (S.push ?? 0.14) * Math.min(1, T.t / S.d)), k = T.cut ? 1 : 1 - Math.exp(-dt * 9); T.cut = false; T.x += (a.x - T.x) * k; T.y += (a.y - T.y) * k; T.size *= Math.exp(Math.log(z / T.size) * (k === 1 ? 1 : 1 - Math.exp(-dt * 4)));
  }
}
