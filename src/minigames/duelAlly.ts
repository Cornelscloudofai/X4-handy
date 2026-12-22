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
import type { DuelShip, DuelSim } from './duelSim';

export type AllyOrder = 'flanke' | 'ziel' | 'deckung';
export const ALLY_ORDERS: AllyOrder[] = ['flanke', 'ziel', 'deckung'];
export const ALLY_ORDER: Record<AllyOrder, { name: string; text: string }> = {
  flanke: { name: 'Flanke', text: 'In die Zange: Liegt der Gegner zwischen euch, laden seine Schilde kaum' },
  ziel: { name: 'Mein Ziel', text: 'Feuert mit deiner vollen Salve. Dieselbe Seite getroffen: Doppeltreffer' },
  deckung: { name: 'Deckung', text: 'Stellt sich vor dich und fängt Torpedos. In ihrem Schatten laden deine Schilde eher' },
};
/** so oft nimmt der Gegner den Bundesgenossen aufs Korn */
const DRAW: Record<AllyOrder, number> = { flanke: 0.4, ziel: 0.28, deckung: 0.72 };

export interface Ally {
  s: DuelShip; id: PrizeId; F: Foe; name: string; order: AllyOrder;
  /** Prisenkommandant (null: fremder Kommandant, der eine Schuld begleicht) */ who: Mate | null; loan: boolean;
  /** Zeiten: schwere Salve, Raketen, Türme, wartende Salve */ cd: number; rcd: number; tcd: number[]; fire: number; left: number; at: number;
  asked: boolean; /** setzt sich ab: Rest bis zum Sprung */ leave: number | null; k: number;
}
export const newAlly = (s: DuelShip, prize: Pick<Prize, 'id' | 'hull' | 'xp'>, who: Mate | null, loan: boolean): Ally => {
  const F = FOES[prize.id], P = PRIZES[prize.id];
  s.hull = s.hullMax * clamp(prize.hull, 0.15, 1);
  return { s, id: prize.id, F, name: loan ? P.was : P.name, order: loan ? 'flanke' : 'ziel', who, loan, cd: 4, rcd: 8, tcd: F.turrets.map((_, i) => 1 + i * 0.4), fire: 0, left: 0, at: 0, asked: false, leave: null, k: (1 + 0.04 * Math.min(5, prize.xp)) * (who?.job === 'geschuetz' ? 1.25 : 1) };
};
export const drawChance = (a: Ally): number => DRAW[a.order];
export { CAPTAIN };

/** Kurs, Türme und Salven für einen Zeitschritt */
export function updateAlly(sim: DuelSim, a: Ally, dt: number): void {
  const { p, e } = sim, s = a.s, P = PRIZES[a.id], wake = !sim.open && sim.scene !== 'offen', done = sim.over || sim.mode === 'ergeben' || sim.mode === 'tot';
  // Ziel: in der Flanke nimmt sie sich zuerst ein zweites großes Schiff vor
  const boat = a.order === 'flanke' ? sim.wings.find((w) => w.W.kind === 'boot') : undefined, tg = boat ?? e, tl = boat ? boat.W.m * 0.55 : e.hl;
  const brg = Math.atan2(tg.y - s.y, tg.x - s.x), d = Math.hypot(tg.x - s.x, tg.y - s.y) || 1, pb = Math.atan2(e.y - p.y, e.x - p.x), fast = a.who?.job === 'steuer' ? 1.3 : 1;
  let tx: number, ty: number, face = brg;
  if (a.leave !== null) {
    a.leave -= dt; tx = s.x + (s.x - e.x); ty = s.y + (s.y - e.y); face = Math.atan2(ty - s.y, tx - s.x);
    if (a.leave <= 0) { sim.allyGone(a, 'abgesetzt'); return; }
  } else if (wake || done) { tx = p.x + Math.cos(pb + 2.2) * (p.hl + s.hl + 60); ty = p.y + Math.sin(pb + 2.2) * (p.hl + s.hl + 60); face = p.ang; }
  else if (a.order === 'flanke') { const q = boat ? Math.atan2(boat.y - p.y, boat.x - p.x) : pb, R = 230 + tl + s.hl * 0.6, k = q + 0.45 * Math.sin(sim.t * 0.13 + 1); tx = tg.x + Math.cos(k) * R; ty = tg.y + Math.sin(k) * R; face = brg + 0.55; }
  else if (a.order === 'ziel') { const sd = (s.x - p.x) * -Math.sin(pb) + (s.y - p.y) * Math.cos(pb) >= 0 ? 1 : -1, R = p.hw + s.hw + 70; tx = p.x - Math.sin(pb) * sd * R + Math.cos(pb) * 30; ty = p.y + Math.cos(pb) * sd * R + Math.sin(pb) * 30; }
  else { const R = p.hl + s.hw + 74; tx = p.x + Math.cos(pb) * R; ty = p.y + Math.sin(pb) * R; face = pb + Math.PI / 2; if (Math.abs(Math.atan2(Math.sin(face - s.ang), Math.cos(face - s.ang))) > 1.6) face += Math.PI; }
  // nicht quer durch den Gegner oder das eigene Schiff: außen herum
  const go = Math.atan2(ty - s.y, tx - s.x); let ang = go; const far = Math.hypot(tx - s.x, ty - s.y);
  for (const o of [e, p]) { const g = Math.hypot(o.x - s.x, o.y - s.y), m = o.hl + s.hl * 0.7 + 50, b = Math.atan2(o.y - s.y, o.x - s.x), off = Math.atan2(Math.sin(go - b), Math.cos(go - b)); if (g < m + 120 && far > g * 0.6 && Math.abs(off) < 0.9) ang = b + (off >= 0 ? 1 : -1) * 1.25; const near = o.hw + s.hw + 34; if (g < near) { const k = (near - g) * 3 * dt; s.vx -= Math.cos(b) * k; s.vy -= Math.sin(b) * k; s.x -= Math.cos(b) * (near - g) * dt * 2; s.y -= Math.sin(b) * (near - g) * dt * 2; } }
  sim.steer(s, far > 260 ? ang : face, 1.1, dt); sim.thrust(s, Math.cos(ang), Math.sin(ang), clamp(far / 90, 0, 1), fast, dt);
  if (a.who?.job === 'maschine' && !done && s.hull < s.hullMax * 0.85) s.hull += s.hullMax * 0.0035 * dt;
  if (done || wake || !sim.open || a.leave !== null || sim.board) return;
  // Türme: Torpedos zuerst (in Deckung weit draußen), dann Jäger, dann der Gegner
  const reach = a.order === 'deckung' ? 520 : 330, T = TURS.puls, tor = sim.torps.filter((q) => q.hp > 0 && q.t > 0.3 && Math.hypot(q.x - s.x, q.y - s.y) < reach).sort((x, y) => Math.hypot(x.x - p.x, x.y - p.y) - Math.hypot(y.x - p.x, y.y - p.y));
  const small = sim.wings.find((w) => w.W.kind === 'jaeger' && Math.hypot(w.x - s.x, w.y - s.y) < 300);
  a.F.turrets.forEach((q, i) => {
    a.tcd[i] -= dt; if (a.tcd[i] > 0) return;
    const [x, y] = sim.world(s, -q.v * s.size, q.u * s.size), q0 = tor[i % Math.max(1, tor.length)], o = small ?? tg, g = q0 ? { x: q0.x, y: q0.y, vx: Math.cos(q0.ang) * q0.v, vy: Math.sin(q0.ang) * q0.v } : o, { vx, vy } = g;
    let t = Math.hypot(g.x - x, g.y - y) / T.v; if (g === tg && t * T.v > 470 + tl) { a.tcd[i] = 0.3; return; }
    t = Math.hypot(g.x + vx * t - x, g.y + vy * t - y) / T.v; const an = Math.atan2(g.y + vy * t - y, g.x + vx * t - x) + (sim.rnd() - 0.5) * 0.05, gap = tor.length ? 0.5 : 1.15;
    a.tcd[i] = gap; sim.allyShot(a, 'turm', x + Math.cos(an) * 10, y + Math.sin(an) * 10, an, T.v, (P.tur * a.k * 1.15) / a.F.turrets.length, 0.95);
  });
  // schwere Salve: im Takt mit dem Spieler, sonst nach eigener Uhr
  a.cd -= dt; if (a.fire > 0) { a.fire -= dt; if (a.fire <= 0) { a.left = 4; a.at = 0; } }
  const on = Math.abs(Math.atan2(Math.sin(brg - s.ang), Math.cos(brg - s.ang))) < 1.1 && d < 560 + tl && sim.clear(s.x, s.y, tg.x, tg.y);
  if (a.order !== 'ziel' && a.cd <= 0 && on && !a.left) { a.left = 4; a.at = 0; a.cd = 8.5; }
  if (a.left) { a.at -= dt; while (a.left > 0 && a.at <= 0) { const [u, v] = a.F.guns[4 - a.left], [x, y] = sim.world(s, s.size * v, s.size * u), t = Math.hypot(tg.x - x, tg.y - y) / 700, an = Math.atan2(tg.y + tg.vy * t - y, tg.x + tg.vx * t - x); sim.allyShot(a, 'speer', x, y, an, 700, (P.salvo * a.k) / 4, 1.3); a.left--; a.at += 0.11; } }
  // Bezahlt: Raketenschwarm
  if (a.id === 'rate') { a.rcd -= dt; if (a.rcd <= 0 && d < 620) { a.rcd = 13; sim.allySwarm(a, brg); } }
  // angeschlagen: sie fragt, ob sie sich absetzen darf
  if (!a.asked && s.hull < s.hullMax * 0.3 && !sim.ask) { a.asked = true; if (a.loan) { a.leave = 3.5; sim.allySay(a, 'Mehr war ich Ihnen nicht schuldig. Ich setze mich ab.'); } else sim.askLeave(a); }
}
