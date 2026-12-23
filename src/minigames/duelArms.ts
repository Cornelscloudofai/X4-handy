/**
 * Echte Waffen der Gegner und Prisen im Schweren Gefecht: feste Rohre im Bug und drehbare Türme, an den Stellen, an denen
 * sie auf dem Schiffsbild sitzen, mit den Waffen, die dieselben Schiffe im Welleneinsatz tragen. Jeder Schuss verlässt
 * eine Mündung in Richtung ihres Rohrs; ein Turm muss dafür erst dorthin schwenken.
 */
import type { DuelShip, SysId } from './duelSim';

const wrapAng = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export type ArmId = 'xl' | 'zwilling' | 'lkanone' | 'drehturm' | 'repeater' | 'kristall' | 'drilling' | 'bugkanone' | 'gatling' | 'bugrohr' | 'spitze';
export interface Arm {
  name: string; color: string;
  /** Turmbild (shipArt), Rohre quer, Mündung vor dem Drehpunkt (Anteile der gezeichneten Turmgröße), Schwenk (rad/s) */
  sprite?: string; scale: number; lat: number[]; fwd: number; turn: number;
  /** Tempo und Schaden im Verhältnis zu den anderen Türmen */ v: number; dmg: number;
  /** Geschoss: Länge, Kern, Hof, Form (0 Leuchtspur, 5 Kugel), Mündungsfeuer, Klang */ L: number; core: number; halo: number; form: number; flash: number; sound: string;
}
export const ARMS: Record<ArmId, Arm> = {
  // Hegemonie: M-Zwillingsgeschütz und L-Zwillingskanone (Maße wie HEG_M_LAT … LG_FWD in shooter.ts)
  zwilling: { name: 'Zwillingsgeschütz', color: '#ffd27a', sprite: 'turret-splitter', scale: 2 / 0.628, lat: [-0.044, 0.044], fwd: 0.658, turn: 1.7, v: 1, dmg: 1, L: 34, core: 3, halo: 6.5, form: 0, flash: 15, sound: 'hetzer' },
  lkanone: { name: 'L-Zwillingskanone', color: '#ff7a3a', sprite: 'turret-lgun', scale: 2 / (684 / 1402), lat: [-54.5 / 1402, 54.5 / 1402], fwd: 982 / 1402, turn: 0.95, v: 1.12, dmg: 1.7, L: 58, core: 4.6, halo: 10, form: 0, flash: 27, sound: 'massdriver' },
  // XL-Drillingsturm des Zerstörers (Maße wie XL_LAT, XL_FWD in shooter.ts): feuert nur als angekündigte Hauptsalve
  xl: { name: 'XL-Drillingsturm', color: '#a8dcff', sprite: 'turret-xl', scale: 2 / 0.636, lat: [-0.1445, 0, 0.1445], fwd: 0.737, turn: 0.55, v: 1, dmg: 1, L: 120, core: 7, halo: 18, form: 0, flash: 46, sound: 'massdriver' },
  drehturm: { name: 'Drehturm', color: '#ffb84a', sprite: 'turret', scale: 2.4, lat: [-0.1, 0.1], fwd: 0.47, turn: 1.5, v: 0.95, dmg: 1, L: 28, core: 4, halo: 7.5, form: 0, flash: 19, sound: 'bolzen' },
  repeater: { name: 'Laser-Repeater', color: '#ff3b4a', sprite: 'turret-m', scale: 5, lat: [-0.027, 0.027], fwd: 0.585, turn: 2.3, v: 1.2, dmg: 1, L: 46, core: 2.6, halo: 7, form: 0, flash: 12, sound: 'puls' },
  // Kha’ak: der Kristall selbst, nichts dreht sich
  kristall: { name: 'Kristall', color: '#c77dff', scale: 0, lat: [0], fwd: 0, turn: 9, v: 1.1, dmg: 1.4, L: 40, core: 3.4, halo: 10, form: 0, flash: 16, sound: 'tau' },
  // Kanonenboot der Piraten: drei feste Rohre im Bug
  drilling: { name: 'Bugdrilling', color: '#ffb84a', scale: 0, lat: [0], fwd: 0, turn: 1.2, v: 0.95, dmg: 1, L: 34, core: 4.6, halo: 8, form: 0, flash: 20, sound: 'bolzen' },
  bugkanone: { name: 'Bugkanone', color: '#ffb46a', scale: 0, lat: [0], fwd: 0, turn: 0, v: 1, dmg: 1, L: 70, core: 5, halo: 9, form: 0, flash: 24, sound: 'boson' },
  gatling: { name: 'L-Gatling', color: '#ffcf6a', scale: 0, lat: [0], fwd: 0, turn: 0, v: 1.15, dmg: 1, L: 52, core: 3, halo: 6, form: 0, flash: 20, sound: 'puls' },
  bugrohr: { name: 'Bugrohr', color: '#ff9a4a', scale: 0, lat: [0], fwd: 0, turn: 0, v: 0.95, dmg: 1, L: 54, core: 7, halo: 11, form: 0, flash: 30, sound: 'plasma' },
  spitze: { name: 'Bugspitze', color: '#ff4a55', scale: 0, lat: [0], fwd: 0, turn: 0, v: 1.1, dmg: 1, L: 96, core: 4, halo: 11, form: 0, flash: 22, sound: 'boson' },
};
/** Turmplatz: Bildanteile (Mitte = 0), Halbmesser des Sockels, zugehöriges System */
export interface TurDef { u: number; v: number; sys: SysId; arm: ArmId; r: number; /** fest eingebaut nach vorn, lässt sich nur so weit richten (rad) */ fix?: number }
/** feste Bugbewaffnung: Schüsse je Angriff, Abstand (s), Schaden je Schuss; die Mündungen stehen in Foe.guns */
export interface Bow { arm: ArmId; n: number; gap: number; dmg: number }
/** Turm im Gefecht: Winkel zum eigenen Bug, Wunschrichtung (Welt), Eile, Rückstoß (1 = eben gefeuert) */
export interface Mount { def: TurDef; rel: number; want: number | null; fast: number; rec: number }

type Spot = Pick<TurDef, 'u' | 'fix'>;
const arcOf = (d: Spot): number => d.fix ?? 1.95, centre = (d: Spot): number => (d.fix || Math.abs(d.u) < 0.03 ? 0 : Math.sign(d.u) * (Math.PI / 2));
/** Türme auf der Mittelachse drehen ringsum, seitliche nicht über das eigene Schiff hinweg */
const round = (d: Spot): boolean => !d.fix && Math.abs(d.u) < 0.03;
export const newMounts = (T: TurDef[]): Mount[] => T.map((def) => ({ def, rel: centre(def) * 0.6, want: null, fast: 1, rec: 0 }));
/** kann der Turm in diese Weltrichtung feuern? */
export const bears = (s: { ang: number }, d: Spot, a: number): boolean => round(d) || Math.abs(wrapAng(a - s.ang - centre(d))) < arcOf(d);
export const mountAng = (s: { ang: number }, m: Mount): number => s.ang + m.rel;
/** steht das Rohr auf seine Wunschrichtung? */
export const onTarget = (s: { ang: number }, m: Mount, tol = 0.07): boolean => m.want != null && Math.abs(wrapAng(m.want - s.ang - m.rel)) < tol;
/** Schwenk für einen Zeitschritt; ohne Ziel zurück in Ruhelage */
export function turnMounts(s: { ang: number }, M: Mount[], dt: number): void {
  for (const m of M) {
    const d = m.def, c = centre(d), v = ARMS[d.arm].turn * m.fast * dt, want = m.want == null ? c * 0.6 : wrapAng(m.want - s.ang);
    if (round(d)) m.rel = wrapAng(m.rel + Math.max(-v, Math.min(v, wrapAng(want - m.rel))));
    // seitliche Türme schwenken um ihre Außenseite herum, nie durch den eigenen Rumpf
    else { const a = wrapAng(m.rel - c), b = Math.max(-arcOf(d), Math.min(arcOf(d), wrapAng(want - c))); m.rel = c + a + Math.max(-v, Math.min(v, b - a)); }
    m.rec = Math.max(0, m.rec - dt * 7);
  }
}
/** Mündung von Rohr b in der Welt (0,5: zwischen den Rohren); size: Bildgröße des Schiffs */
export function muzzle(s: Pick<DuelShip, 'x' | 'y' | 'ang' | 'size'>, d: { u: number; v: number; r: number; arm: ArmId }, ang: number, b: number): [number, number] {
  const A = ARMS[d.arm], w = d.r * s.size * A.scale, c = Math.cos(s.ang), n = Math.sin(s.ang), f = -d.v * s.size, q = d.u * s.size, l = (A.lat[b % A.lat.length] ?? 0) * w, h = A.fwd * w, ca = Math.cos(ang), sa = Math.sin(ang);
  return [s.x + f * c - q * n + ca * h - sa * l, s.y + f * n + q * c + sa * h + ca * l];
}
/** Richtungen eines Fächers auf die Türme verteilen: jeder streicht seinen eigenen Abschnitt ab, keiner kreuzt den anderen */
export function fanOut(s: Pick<DuelShip, 'x' | 'y' | 'ang' | 'size'>, T: { def: TurDef; i: number }[], aim: number, dirs: number[]): Map<number, number[]> {
  const side = (d: TurDef) => { const [x, y] = [-d.v, d.u], a = aim - s.ang; return -Math.sin(a) * x + Math.cos(a) * y; };
  // schwere Türme bekommen nur eine Richtung
  const L = [...T].sort((a, b) => side(a.def) - side(b.def)), w = L.map((q) => (q.def.arm === 'lkanone' ? 0.45 : 1)), sum = w.reduce((a, b) => a + b, 0), out = new Map<number, number[]>();
  let at = 0, acc = 0;
  L.forEach((q, k) => { acc += w[k]; const to = k === L.length - 1 ? dirs.length : Math.round((acc / sum) * dirs.length); out.set(q.i, dirs.slice(at, to)); at = Math.max(at, to); });
  return out;
}
