/**
 * Gezeichnete Befehle im Schweren Gefecht: Deutung der Striche nach dem, was unter ihnen liegt. Die Formen erkennt
 * gestures.ts (wie im Welleneinsatz), hier steht nur, was sie für zwei große Schiffe bedeuten.
 *
 * Grundregel: Wo du ansetzt, entscheidet, wer fliegt. Ein Strich ab dem eigenen Schiff ist ein Kurs für die eigene
 * Brücke, jeder andere gilt dem Verbündeten. Ohne Verbündeten gelten alle Striche dem eigenen Schiff.
 */
import { distTo, inside, manIcon, recognize, resample, smooth, type Pt } from './gestures';
import type { DuelSim, Escort, Part, SysId } from './duelSim';

export type OrderKind = 'kurs' | 'bogen' | 'bahn' | 'zange' | 'flanke' | 'deckung' | 'seite' | 'sturm' | 'ramme' | 'holen' | 'jagd' | 'system' | 'bruecke';
export const ORDER_INFO: Record<OrderKind, { name: string; how: string }> = {
  kurs: { name: 'Kurs', how: 'Linie ab dir' }, bogen: { name: 'Umkreisen', how: 'ab dir um den Gegner' },
  bahn: { name: 'Angriffsbahn', how: 'Linie ziehen' }, zange: { name: 'Zangenangriff', how: 'zwei Linien' },
  flanke: { name: 'Flanke', how: 'Gegner umkreisen' }, deckung: { name: 'Deckung', how: 'dich umkreisen' }, seite: { name: 'Mein Ziel', how: 'Linie zu dir' },
  sturm: { name: 'Sturmangriff', how: 'Zickzack auf Gegner' }, ramme: { name: 'Rammstoß', how: 'Linie in den Gegner' },
  holen: { name: 'Bergen', how: 'Kiste antippen' }, jagd: { name: 'Geleit jagen', how: 'Geleit umkreisen' }, system: { name: 'Schwerpunkt', how: 'System antippen' },
  bruecke: { name: 'Brücke wechseln', how: 'Linie von Schiff zu Schiff' },
};
/** Merkzettel mit und ohne Verbündeten */
export const HELP_ALLY: OrderKind[] = ['bahn', 'zange', 'ramme', 'flanke', 'deckung', 'seite', 'sturm', 'system', 'kurs', 'bruecke'];
/** auf der Prise: gezeichnet wird für das eigene Schiff */
export const HELP_OVER: OrderKind[] = ['kurs', 'bogen', 'system', 'bahn', 'bruecke'];
export const HELP_SOLO: OrderKind[] = ['kurs', 'bogen', 'system'];
/** Pause nach Sturmangriff oder Rammstoß; Tempo, mit dem der Vorrat an Zeitlupe nachlädt (Sekunden je Sekunde) */
export const STUNT_CD = 30, SLOW_REGEN = 0.2;

export interface Drawn {
  kind: OrderKind; /** Bahn des Verbündeten, Kurs des eigenen Schiffs (Welt) */ path?: Pt[]; own?: Pt[]; dir?: 1 | -1;
  sys?: SysId; /** Nummer des Teils im System */ part?: number; wings?: Escort[]; pod?: { x: number; y: number }; /** Zeile unter dem Namen */ note: string; /** geht gerade nicht */ bad?: boolean;
}
export interface Stroke { /** Bildschirm, Welt */ s: Pt[]; w: Pt[] }

const clean = (p: Pt[]): Pt[] => smooth(resample(p, 18), 3);
/** Abstand eines Punkts zum Rumpf (Strecke entlang der Längsachse), negativ innerhalb */
export function hullGap(s: { x: number; y: number; ang: number; hl: number; hw: number }, x: number, y: number): number {
  const c = Math.cos(s.ang), n = Math.sin(s.ang), f = (x - s.x) * c + (y - s.y) * n, r = -(x - s.x) * n + (y - s.y) * c, k = Math.max(0, Math.abs(f) - s.hl * 0.9);
  return Math.hypot(k, r) - s.hw;
}

/** Was die Striche bedeuten, auch schon beim Zeichnen; px: Weltpunkte je Bildschirmpunkt */
export function readOrder(st: Stroke[], sim: DuelSim, px: number): Drawn | null {
  if (!st.length) return null;
  const { p, e } = sim, there = sim.ally && sim.ally.leave === null ? sim.ally : null, over = sim.bridge === 'a', a = over ? null : there, me = (x: number, y: number) => hullGap(p, x, y) < Math.max(12, 26 * px), foe = (x: number, y: number) => hullGap(e, x, y) < 8 * px;
  // von Schiff zu Schiff: hinübergehen
  if (there && !sim.wreck && st.length === 1 && recognize(st[0].s) === 'linie') {
    const q = st[0].w, near = (s: typeof p, [x, y]: Pt) => hullGap(s, x, y) < Math.max(12, 26 * px), from = over ? there.s : p, to = over ? p : there.s;
    if (near(from, q[0]) && near(to, q[q.length - 1])) return { kind: 'bruecke', note: there.loan ? 'dort hat jemand anderes das Kommando' : sim.bridgeCd > 0 ? `in ${Math.ceil(sim.bridgeCd)} s wieder` : over ? `zurück auf die ${sim.me.name}` : `du führst die ${there.name}`, ...(there.loan || sim.bridgeCd > 0 ? { bad: true } : {}) };
    if (over && near(there.s, q[0])) return { kind: 'bahn', path: clean(q), note: 'das Beuteschiff fliegt sie, bis du steuerst' };
  }
  if (over && sim.wreck && st.length === 1 && recognize(st[0].s) !== 'tipp') return recognize(st[0].s) === 'linie' ? { kind: 'bahn', path: clean(st[0].w), note: 'das Beuteschiff fliegt sie, bis du steuerst' } : null;
  const wingAt = (x: number, y: number) => sim.wings.find((w) => Math.hypot(w.x - x, w.y - y) < Math.max(w.size * 0.5, 30 * px)), podAt = (x: number, y: number) => sim.pods.find((q) => Math.hypot(q.x - x, q.y - y) < 40 * px + 20);
  const stunt = a && a.stunt > 0 ? { note: `lädt noch ${Math.ceil(a.stunt)} s`, bad: true } : null, lines: Pt[][] = [];
  for (const q of st) {
    const shape = recognize(q.s), [x0, y0] = q.w[0], [ex, ey] = q.w[q.w.length - 1], own = !a || me(x0, y0);
    if (shape === 'tipp') {
      const w = a ? wingAt(ex, ey) : undefined, pod = a ? podAt(ex, ey) : undefined;
      if (pod) return { kind: 'holen', pod, note: 'das Beuteschiff holt sie' };
      if (hullGap(e, ex, ey) < 22 * px) {
        let best: Part | undefined, bd = Math.max(34 * px, e.size * 0.09);
        for (const k of e.sys.flatMap((q) => q.parts)) { if (k.hp <= 0) continue; const [x, y] = sim.world(e, (0.5 - k.v) * e.size, (k.u - 0.5) * e.size), d = Math.hypot(x - ex, y - ey); if (d < bd) { bd = d; best = k; } }
        if (best) { const P = e.sys.find((q) => q.id === best.sys)!.parts; return { kind: 'system', sys: best.sys, part: P.indexOf(best), note: P.length > 1 ? best.name : sim.part(best.sys) }; }
      }
      if (w) return { kind: 'jagd', wings: [w], note: w.W.name };
      if (a && me(ex, ey)) return { kind: 'seite', note: 'neben dir, feuert mit deiner Salve' };
      continue;
    }
    // ab dem eigenen Schiff fast ganz um den Gegner herum: umkreisen, auch wenn die Form eher eine Schlinge ist
    const wind = own && shape !== 'zickzack' ? windOf(q.w, e.x, e.y) : 0;
    if (Math.abs(wind) > 4.6 && !inside(q.w, p.x, p.y)) return { kind: 'bogen', dir: wind > 0 ? 1 : -1, note: 'dein Schiff kreist, bis du selbst steuerst' };
    if (shape === 'kreis') {
      const n = q.w.length, cx = q.w.reduce((s, k) => s + k[0], 0) / n, cy = q.w.reduce((s, k) => s + k[1], 0) / n, inP = inside(q.w, p.x, p.y), inE = inside(q.w, e.x, e.y), dir = turnOf(q.w), ws = sim.wings.filter((w) => inside(q.w, w.x, w.y));
      // ein Kreis, der am eigenen Schiff ansetzt und um den Gegner führt, ist der eigene Weg
      if (inE && (!a || (own && !inP))) return { kind: 'bogen', dir, note: 'dein Schiff kreist, bis du selbst steuerst' };
      if (a && inP && (!inE || Math.hypot(cx - p.x, cy - p.y) < Math.hypot(cx - e.x, cy - e.y))) return { kind: 'deckung', note: 'fängt Torpedos, gibt Windschatten' };
      if (a && inE) return { kind: 'flanke', note: 'auf die Gegenseite, in die Zange' };
      if (a && ws.length) return { kind: 'jagd', wings: ws, note: ws.length === 1 ? ws[0].W.name : `${ws.length} Schiffe` };
      const pod = a ? sim.pods.find((k) => inside(q.w, k.x, k.y)) : undefined;
      if (pod) return { kind: 'holen', pod, note: 'das Beuteschiff holt sie' };
      return { kind: a ? 'flanke' : 'bogen', note: 'kein Ziel im Kreis', bad: true };
    }
    if (shape === 'zickzack') {
      if (!a) return { kind: 'sturm', note: 'dafür brauchst du ein zweites Schiff', bad: true };
      return { kind: 'sturm', note: 'sieben Sekunden aus allen Rohren', ...(distTo(q.w, e.x, e.y) > e.hl + 130 * px ? { note: 'kein Ziel getroffen', bad: true } : stunt ?? {}) };
    }
    if (own) { if (st.length === 1) return { kind: 'kurs', own: stopAt(clean(q.w), sim), note: 'die Brücke fliegt ihn, bis du steuerst' }; }
    else if (st.length === 1) {
      const pod = podAt(ex, ey);
      if (me(ex, ey)) return { kind: 'seite', note: 'neben dir, feuert mit deiner Salve' };
      if (pod) return { kind: 'holen', pod, note: 'das Beuteschiff holt sie' };
      if (foe(ex, ey)) return { kind: 'ramme', path: clean(q.w), note: 'bringt ihn aus dem Tritt, kostet Hülle', ...(stunt ?? {}) };
    }
    lines.push(q.w);
  }
  if (!lines.length) return null;
  if (!a) return { kind: 'kurs', own: stopAt(clean(lines[0]), sim), note: over ? 'dein eigenes Schiff fliegt ihn' : 'die Brücke fliegt ihn, bis du steuerst' };
  if (lines.length === 1) return { kind: 'bahn', path: clean(lines[0]), note: 'hält am Ende die Stellung' };
  // zwei Linien: jedes Schiff nimmt die, deren Anfang ihm näher liegt
  const g = (s: { x: number; y: number }, l: Pt[]) => Math.hypot(s.x - l[0][0], s.y - l[0][1]), swap = g(p, lines[0]) + g(a.s, lines[1]) < g(p, lines[1]) + g(a.s, lines[0]);
  return { kind: 'zange', own: stopAt(clean(lines[swap ? 0 : 1]), sim), path: clean(lines[swap ? 1 : 0]), note: 'beide Schiffe, eine Linie für jedes' };
}
/** überstrichener Winkel um einen Punkt */
function windOf(p: Pt[], x: number, y: number): number { let w = 0; for (let i = 1; i < p.length; i++) { const d = Math.atan2(p[i][1] - y, p[i][0] - x) - Math.atan2(p[i - 1][1] - y, p[i - 1][0] - x); w += Math.atan2(Math.sin(d), Math.cos(d)); } return w; }
/** Drehsinn eines geschlossenen Strichs */
const turnOf = (p: Pt[]): 1 | -1 => (p.reduce((s, q, i) => { const k = p[(i + 1) % p.length]; return s + q[0] * k[1] - k[0] * q[1]; }, 0) >= 0 ? 1 : -1);
/** eigener Kurs endet vor der Bordwand des Gegners, nicht in ihr */
function stopAt(l: Pt[], sim: DuelSim): Pt[] { const i = l.findIndex(([x, y]) => hullGap(sim.e, x, y) < sim.p.hw + 26); return i < 0 ? l : l.slice(0, Math.max(2, i)); }

/** Zeichen zum Befehl */
export function orderIcon(ctx: CanvasRenderingContext2D, k: OrderKind, x: number, y: number, s: number): void {
  if (k === 'bruecke') { ctx.beginPath(); for (const d of [-1, 1]) { const w = y + d * s * 0.38; ctx.moveTo(x - d * s, w); ctx.lineTo(x + d * s, w); ctx.moveTo(x + d * s * 0.5, w - s * 0.42); ctx.lineTo(x + d * s, w); ctx.lineTo(x + d * s * 0.5, w + s * 0.42); } ctx.stroke(); return; }
  if (k === 'ramme') { ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(x + s * 0.25, y); ctx.moveTo(x - s * 0.15, y - s * 0.4); ctx.lineTo(x + s * 0.25, y); ctx.lineTo(x - s * 0.15, y + s * 0.4); for (const d of [-0.9, 0, 0.9]) { ctx.moveTo(x + s * 0.5, y + d * s * 0.35); ctx.lineTo(x + s, y + d * s * 0.85); } ctx.stroke(); return; }
  manIcon(ctx, ({ kurs: 'bahn', bogen: 'kessel', bahn: 'bahn', zange: 'zange', flanke: 'kessel', deckung: 'ring', seite: 'heim', sturm: 'sturm', holen: 'heim', jagd: 'kessel', system: 'ziel', bruecke: 'heim' } as const)[k], x, y, s);
}
