/**
 * Bundesgenosse im Schweren Gefecht: eine Prise unter eigener Flagge oder jemand, der eine Schuld begleicht. Fliegt und
 * schießt selbst, nach einem von drei Befehlen. Jeder Befehl hat sein eigenes Zusammenspiel mit dem eigenen Schiff:
 *   flanke   legt sich auf die Gegenseite. Liegt der Gegner zwischen beiden, versorgt sein Generator zwei Fronten (Zange)
 *   ziel     bleibt neben dir und feuert mit deiner vollen Salve. Trifft beides dieselbe Seite, zählt es mehr (Doppeltreffer)
 *   deckung  schiebt sich dazwischen, zieht Feuer auf sich, fängt Torpedos; dahinter laden deine Schilde eher (Windschatten)
 */
import { clamp } from './common';
import type { Mate } from './duelCrew';
import { CAPTAIN, PRIZES, type Prize, type PrizeId } from './duelFleet';
import { FOES, type Foe } from './duelFoe';
import { TURS } from './duelGear';
import { ARMS, bears, mountAng, muzzle, onTarget } from './duelArms';
import { drivePrize } from './duelBridge';
import { STUNT_CD, hullGap } from './duelOrders';
import type { Pt } from './gestures';
import type { DuelShip, DuelSim, Escort } from './duelSim';

export type AllyOrder = 'flanke' | 'ziel' | 'deckung';
export const ALLY_ORDERS: AllyOrder[] = ['flanke', 'ziel', 'deckung'];
export const ALLY_ORDER: Record<AllyOrder, { name: string; text: string }> = {
  flanke: { name: 'Flanke', text: 'In die Zange: Liegt der Gegner zwischen euch, laden seine Schilde kaum' },
  ziel: { name: 'Mein Ziel', text: 'Feuert mit deiner vollen Salve. Dieselbe Seite getroffen: Doppeltreffer' },
  deckung: { name: 'Deckung', text: 'Stellt sich vor dich und fängt Torpedos. In ihrem Schatten laden deine Schilde eher' },
};
/** so oft nimmt der Gegner den Bundesgenossen aufs Korn */
const DRAW: Record<AllyOrder, number> = { flanke: 0.4, ziel: 0.28, deckung: 0.72 };

/**
 * Gezeichnetes Manöver, geht dem Dauerbefehl vor und endet von selbst:
 *   bahn   fliegt die Linie, danach halten (hält dort eine Weile die Stellung)
 *   sturm  sieben Sekunden dicht heran, doppelte Feuerkraft, zieht alles auf sich
 *   ramme  Rammstoß: bringt den Gegner aus dem Tritt, kostet eigene Hülle
 *   jagd   nimmt sich das Geleit vor; holen: Kiste oder Kapsel einsammeln
 */
export interface AllyMan { kind: 'bahn' | 'halten' | 'sturm' | 'ramme' | 'jagd' | 'holen'; path: Pt[]; i: number; t: number; wings?: Escort[]; pod?: { x: number; y: number } }
export const HOLD_T = 14, STURM_T = 7;
export const newMan = (kind: AllyMan['kind'], path: Pt[] = [], more: Partial<AllyMan> = {}): AllyMan => ({ kind, path, i: 0, t: 0, ...more });
export interface Ally {
  s: DuelShip; id: PrizeId; F: Foe; name: string; order: AllyOrder;
  /** Prisenkommandant (null: fremder Kommandant, der eine Schuld begleicht) */ who: Mate | null; loan: boolean;
  /** Zeiten: schwere Salve, Raketen, Türme, wartende Salve */ cd: number; rcd: number; tcd: number[]; fire: number; left: number; at: number;
  asked: boolean; /** setzt sich ab: Rest bis zum Sprung */ leave: number | null; k: number;
  /** Pause des Griffs, Stärke der laufenden Salve (von Hand geladen: mehr) */ trick: number; power: number;
  man: AllyMan | null; /** Pause bis zum nächsten Sturmangriff oder Rammstoß */ stunt: number;
}
export const newAlly = (s: DuelShip, prize: Pick<Prize, 'id' | 'hull' | 'xp'>, who: Mate | null, loan: boolean): Ally => {
  const F = FOES[prize.id], P = PRIZES[prize.id];
  s.hull = s.hullMax * clamp(prize.hull, 0.15, 1);
  return { s, id: prize.id, F, name: loan ? P.was : P.name, order: loan ? 'flanke' : 'ziel', who, loan, cd: 4, rcd: 8, tcd: F.turrets.map((_, i) => 1 + i * 0.4), fire: 0, left: 0, at: 0, asked: false, leave: null, man: null, stunt: 0, trick: 0, power: 1, k: (1 + 0.04 * Math.min(5, prize.xp)) * (who?.job === 'geschuetz' ? 1.25 : 1) };
};
export const drawChance = (a: Ally, bridge = false): number => (bridge ? 0.5 : a.man?.kind === 'sturm' ? 0.95 : a.man?.kind === 'halten' ? 0.5 : DRAW[a.order]);
export { CAPTAIN };

/** so weit lassen sich die festen Bugrohre schwenken; weiter muss das ganze Schiff drehen */
const BOW = 0.3;
/** Manöver vorbei? */
function ended(sim: DuelSim, a: Ally, m: AllyMan): boolean {
  if (m.kind === 'halten') return m.t > HOLD_T; if (m.kind === 'sturm') return m.t > STURM_T; if (m.kind === 'bahn') return m.t > 30;
  if (m.kind === 'holen') return m.t > 25 || !sim.pods.includes(m.pod as never);
  if (m.kind === 'jagd') return m.t > 40 || !m.wings!.some((w) => sim.wings.includes(w));
  if (m.t > 11) { sim.allySay(a, 'Wir kommen nicht heran. Rammstoß abgebrochen.'); return true; }
  return false;
}
/** Bug an Bordwand? Dann kracht es */
function ram(sim: DuelSim, a: Ally): boolean {
  const s = a.s, e = sim.e, [x, y] = [s.x + Math.cos(s.ang) * s.hl * 0.9, s.y + Math.sin(s.ang) * s.hl * 0.9], hit = Math.min(hullGap(e, x, y), hullGap(e, s.x, s.y) - s.hw);
  if (hit > 6) return false;
  a.man = null; a.stunt = STUNT_CD; sim.allyRam(a, x, y); return true;
}

/** Kurs, Türme und Salven für einen Zeitschritt */
export function updateAlly(sim: DuelSim, a: Ally, dt: number): void {
  const { p, e } = sim, s = a.s, P = PRIZES[a.id], wake = !sim.open && sim.scene !== 'offen', done = sim.over || sim.mode === 'ergeben' || sim.mode === 'tot';
  // Ziel: in der Flanke nimmt sie sich zuerst ein zweites großes Schiff vor
  a.stunt = Math.max(0, a.stunt - dt); a.trick = Math.max(0, a.trick - dt);
  const over = sim.bridge === 'a'; if (over && a.man && Math.hypot(sim.inp.mx, sim.inp.my) > 0.25) a.man = null;
  let m = a.man; if (m) { m.t += dt; if (done || ended(sim, a, m)) m = a.man = null; }
  if (m?.kind === 'jagd') m.wings = m.wings!.filter((w) => sim.wings.includes(w)).sort((q, w) => Math.hypot(q.x - s.x, q.y - s.y) - Math.hypot(w.x - s.x, w.y - s.y));
  const prey = m?.kind === 'jagd' ? m.wings![0] : undefined, boat = prey ?? (a.order === 'flanke' && !m ? sim.wings.find((w) => w.W.kind === 'boot') : undefined), tg = boat ?? e, tl = boat ? boat.W.m * 0.55 : e.hl;
  const brg = Math.atan2(tg.y - s.y, tg.x - s.x), d = Math.hypot(tg.x - s.x, tg.y - s.y) || 1, pb = Math.atan2(e.y - p.y, e.x - p.x), rush = m?.kind === 'sturm', fast = (a.who?.job === 'steuer' ? 1.3 : 1) * (m ? { bahn: 1.45, halten: 1, sturm: 1.7, ramme: 2.3, jagd: 1.4, holen: 1.5 }[m.kind] : 1);
  const manual = over && !m; let tx: number, ty: number, face = brg;
  if (a.leave !== null) {
    a.leave -= dt; tx = s.x + (s.x - e.x); ty = s.y + (s.y - e.y); face = Math.atan2(ty - s.y, tx - s.x);
    if (a.leave <= 0) { sim.allyGone(a, 'abgesetzt'); return; }
  } else if (wake || done) { tx = p.x + Math.cos(pb + 2.2) * (p.hl + s.hl + 60); ty = p.y + Math.sin(pb + 2.2) * (p.hl + s.hl + 60); face = p.ang; }
  else if (m?.kind === 'bahn') {
    // ein Stück voraus auf der Linie, der Bug bleibt beim Gegner, solange es geht
    while (m.i < m.path.length - 1 && Math.hypot(m.path[m.i][0] - s.x, m.path[m.i][1] - s.y) < 46) m.i++;
    [tx, ty] = m.path[m.i]; const tr = Math.atan2(ty - s.y, tx - s.x); face = Math.abs(Math.atan2(Math.sin(brg - tr), Math.cos(brg - tr))) < 2 && d < 700 + tl ? brg : tr;
    if (m.i >= m.path.length - 1 && Math.hypot(tx - s.x, ty - s.y) < 40) a.man = newMan('halten', [m.path[m.path.length - 1]]);
  } else if (m?.kind === 'halten') { [tx, ty] = m.path[0]; }
  else if (m?.kind === 'holen') { tx = m.pod!.x; ty = m.pod!.y; }
  else if (m?.kind === 'ramme') { tx = e.x + e.vx * 0.6; ty = e.y + e.vy * 0.6; }
  else if (rush || prey) { const R = tl + s.hl * 0.5 + (prey ? 120 : 95), k = brg + Math.PI + 0.35 * Math.sin(sim.t * 0.9); tx = tg.x + Math.cos(k) * R; ty = tg.y + Math.sin(k) * R; }
  else if (a.order === 'flanke') { const q = boat ? Math.atan2(boat.y - p.y, boat.x - p.x) : pb, R = 230 + tl + s.hl * 0.6, k = q + 0.45 * Math.sin(sim.t * 0.13 + 1); tx = tg.x + Math.cos(k) * R; ty = tg.y + Math.sin(k) * R; /* quer für die Türme, zur Salve den Bug herum */ face = a.cd < 2.2 || a.left ? brg : brg + 0.55; }
  else if (a.order === 'ziel') { const sd = (s.x - p.x) * -Math.sin(pb) + (s.y - p.y) * Math.cos(pb) >= 0 ? 1 : -1, R = p.hw + s.hw + 70; tx = p.x - Math.sin(pb) * sd * R + Math.cos(pb) * 30; ty = p.y + Math.cos(pb) * sd * R + Math.sin(pb) * 30; }
  else { const R = p.hl + s.hw + 74; tx = p.x + Math.cos(pb) * R; ty = p.y + Math.sin(pb) * R; face = pb + Math.PI / 2; if (Math.abs(Math.atan2(Math.sin(face - s.ang), Math.cos(face - s.ang))) > 1.6) face += Math.PI; }
  // nicht quer durch den Gegner oder das eigene Schiff: außen herum
  const go = Math.atan2(ty - s.y, tx - s.x); let ang = go; const far = Math.hypot(tx - s.x, ty - s.y);
  for (const o of m?.kind === 'ramme' ? [p] : [e, p]) { const g = Math.hypot(o.x - s.x, o.y - s.y), m = o.hl + s.hl * 0.7 + 50, b = Math.atan2(o.y - s.y, o.x - s.x), off = Math.atan2(Math.sin(go - b), Math.cos(go - b)); if (g < m + 120 && far > g * 0.6 && Math.abs(off) < 0.9) ang = b + (off >= 0 ? 1 : -1) * 1.25; const near = o.hw + s.hw + 34; if (g < near && !manual) { const k = (near - g) * 3 * dt; s.vx -= Math.cos(b) * k; s.vy -= Math.sin(b) * k; s.x -= Math.cos(b) * (near - g) * dt * 2; s.y -= Math.sin(b) * (near - g) * dt * 2; } }
  if (m?.kind === 'ramme' && ram(sim, a)) return;
  if (manual) { const k = drivePrize(sim, a, sim.inp, dt); if (k != null) { a.power = k; a.left = a.F.bow.n; a.at = 0; } }
  else sim.steer(s, far > 260 && m?.kind !== 'bahn' ? ang : face, m ? 1.5 : 1.1, dt); if (!manual) sim.thrust(s, Math.cos(ang), Math.sin(ang), clamp(far / 90, 0, 1), fast, dt);
  if (a.who?.job === 'maschine' && !done && s.hull < s.hullMax * 0.85) s.hull += s.hullMax * 0.0035 * dt;
  if (done || wake || !sim.open || a.leave !== null || sim.board) return;
  // Türme: Torpedos zuerst (in Deckung weit draußen), dann Jäger, dann der Gegner
  const cover = m ? m.kind === 'halten' : a.order === 'deckung', reach = cover ? 520 : 330, T = TURS.puls, tor = sim.torps.filter((q) => q.hp > 0 && q.t > 0.3 && Math.hypot(q.x - s.x, q.y - s.y) < reach).sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y));
  const small = prey ?? sim.wings.find((w) => w.W.kind === 'jaeger' && Math.hypot(w.x - s.x, w.y - s.y) < 300);
  // Schwerpunkt: aufs angetippte System statt auf die Mitte
  const [fx, fy] = sim.focusAt() ?? [e.x, e.y], spot = { x: fx, y: fy, vx: e.vx, vy: e.vy };
  a.F.turrets.forEach((q, i) => {
    a.tcd[i] -= dt;
    const m = sim.mounts.a[i], A = ARMS[q.arm], [x, y] = sim.world(s, -q.v * s.size, q.u * s.size), q0 = tor[i % Math.max(1, tor.length)], o = small ?? (tg === e ? spot : tg), g = q0 ? { x: q0.x, y: q0.y, vx: Math.cos(q0.ang) * q0.v, vy: Math.sin(q0.ang) * q0.v } : o, { vx, vy } = g;
    let t = Math.hypot(g.x - x, g.y - y) / T.v; if (!q0 && !small && t * T.v > 470 + tl) return;
    t = Math.hypot(g.x + vx * t - x, g.y + vy * t - y) / T.v; const an = Math.atan2(g.y + vy * t - y, g.x + vx * t - x) , gap = (tor.length ? 0.5 : 1.15) * (rush ? 0.55 : 1);
    if (!bears(s, q, an)) return;
    // erst schwenken, dann aus beiden Rohren in genau diese Richtung
    m.want = an; m.fast = q0 ? 2.4 : 1.5; if (a.tcd[i] > 0 || !onTarget(s, m, 0.09)) return;
    a.tcd[i] = gap; m.rec = 1; const ga = mountAng(s, m), n = A.lat.length;
    for (let b = 0; b < n; b++) { const [mx, my] = muzzle(s, q, ga, b); sim.allyShot(a, 'turm', mx, my, ga + (sim.rnd() - 0.5) * 0.04, T.v, (P.tur * a.k * 1.25) / a.F.turrets.length / n, 0.95, q.arm); }
  });
  // schwere Salve: im Takt mit dem Spieler, sonst nach eigener Uhr
  a.cd -= dt; if (!over && !a.left) a.power = 1; if (a.fire > 0) { a.fire -= dt; if (a.fire <= 0 && Math.abs(Math.atan2(Math.sin(brg - s.ang), Math.cos(brg - s.ang))) > BOW && a.cd > 1) a.fire = 0.04; if (a.fire <= 0) { a.left = a.F.bow.n; a.at = 0; } }
  const on = Math.abs(Math.atan2(Math.sin(brg - s.ang), Math.cos(brg - s.ang))) < BOW && d < 560 + tl && sim.clear(s.x, s.y, tg.x, tg.y);
  if (!over && (a.order !== 'ziel' || m) && a.cd <= 0 && on && !a.left) { a.left = a.F.bow.n; a.at = 0; a.cd = rush ? 2.6 : m?.kind === 'bahn' ? 5.5 : 8.5; }
  if (a.left) { a.at -= dt; while (a.left > 0 && a.at <= 0) { const B = a.F.bow, [u, v] = a.F.guns[(B.n - a.left) % a.F.guns.length], [x, y] = sim.world(s, s.size * v, s.size * u), z = tg === e ? spot : tg, t = Math.hypot(z.x - x, z.y - y) / 700, an = Math.atan2(z.y + z.vy * t - y, z.x + z.vx * t - x); sim.allyShot(a, 'speer', x, y, s.ang + clamp(Math.atan2(Math.sin(an - s.ang), Math.cos(an - s.ang)), -BOW - 0.04, BOW + 0.04) + (B.n > 8 ? (sim.rnd() - 0.5) * 0.035 : 0), 700, (P.salvo * a.k * a.power) / B.n, 1.3, B.arm); a.left--; a.at += B.n > 8 ? B.gap : 0.11; } }
  // Bezahlt: Raketenschwarm
  if (a.id === 'rate' && !over) { a.rcd -= dt; if (a.rcd <= 0 && d < 620) { a.rcd = 13; sim.allySwarm(a, brg); } }
  // angeschlagen: sie fragt, ob sie sich absetzen darf
  if (!over && !a.asked && s.hull < s.hullMax * 0.3 && !sim.ask) { a.asked = true; if (a.loan) { a.leave = 3.5; sim.allySay(a, 'Mehr war ich Ihnen nicht schuldig. Ich setze mich ab.'); } else sim.askLeave(a); }
}
