/**
 * Brückenwechsel im Schweren Gefecht: Man führt die Prise selbst, die eigene Besatzung hält so lange das eigene Schiff
 * daneben. Wird das eigene Schiff aufgegeben, geht es auf der Prise weiter; verloren ist erst, wer beide verliert.
 * Selbst gesteuert lädt die Prise ihre Bugwaffe, weicht aus und hat einen eigenen Griff; das eigene Schiff feuert in der
 * Zeit nur aus den Türmen.
 */
import { clamp } from './common';
import { ARMS, bears, mountAng, muzzle } from './duelArms';
import type { Ally } from './duelAlly';
import { PRIZES, type PrizeId } from './duelFleet';
import { STUNT_CD, hullGap } from './duelOrders';
import type { DInput, DuelSim } from './duelSim';

export interface BridgeDef { /** Name der Bugwaffe auf der Taste */ gun: string; text: string; /** laden, nachladen (s) */ charge: number; reload: number; /** Ausweichstoß */ dodge: number; dodgeCd: number; trick: { name: string; short: string; text: string; color: string; cd: number; dur: number } }
export const BRIDGE: Record<PrizeId, BridgeDef> = {
  rate: { gun: 'Bugrohr', text: 'vier schwere Schüsse aus einem Rohr', charge: 1.3, reload: 3.4, dodge: 165, dodgeCd: 5.5, trick: { name: 'Raketenschwarm', short: 'Schwarm', text: 'fünf Raketen auf einmal, suchen selbst', color: '#ffb84a', cd: 12, dur: 0 } },
  richtmass: { gun: 'Bugkanonen', text: 'vier Rohre, genau eingeschossen', charge: 1.4, reload: 3.6, dodge: 150, dodgeCd: 6, trick: { name: 'Vermessen', short: 'Messen', text: 'acht Sekunden lang trifft alles, was wir abfeuern, ein Viertel härter', color: '#8fb8ff', cd: 24, dur: 8 } },
  senkblei: { gun: 'L-Gatlings', text: 'eine Garbe aus zwei Rohrbündeln', charge: 1.8, reload: 4.6, dodge: 70, dodgeCd: 11, trick: { name: 'Volle Breitseite', short: 'Breitseite', text: 'alle Türme, die auf ihm liegen, zugleich', color: '#ff7a3a', cd: 15, dur: 0 } },
};
/** Pause zwischen zwei Wechseln (s) */
export const BRIDGE_CD = 8;

/** Prise von Hand: Fahrt, Bug, Salve. Liefert die Stärke der Salve, sobald eine losgeht */
export function drivePrize(sim: DuelSim, a: Ally, inp: DInput, dt: number): number | null {
  const s = a.s, e = sim.e, D = BRIDGE[a.id], m = Math.min(1, Math.hypot(inp.mx, inp.my)), fast = a.who?.job === 'steuer' ? 1.3 : 1.1;
  sim.steer(s, inp.aim == null ? null : sim.assist(inp.aim), 1.35 * (inp.turn ?? 1) * (sim.charge > 0 ? 0.85 : 1), dt);
  sim.thrust(s, inp.mx, inp.my, m, fast * (sim.charge > 0 ? 0.8 : 1), dt);
  // Bordwand an Bordwand: mit Fahrt und dem Bug voraus ist das ein Rammstoß, sonst schiebt man sich nur ab
  const x = s.x + Math.cos(s.ang) * s.hl * 0.9, y = s.y + Math.sin(s.ang) * s.hl * 0.9, v = (s.vx - e.vx) * Math.cos(s.ang) + (s.vy - e.vy) * Math.sin(s.ang);
  if (hullGap(e, x, y) < 6 && v > 70 && a.stunt <= 0 && sim.open && !sim.over) { a.stunt = STUNT_CD; sim.allyRam(a, x, y); return null; }
  const b = Math.atan2(e.y - s.y, e.x - s.x), g = Math.min(hullGap(e, x, y), hullGap(e, s.x, s.y) - s.hw);
  if (g < 14) { const k = (14 - g) * 3; s.vx -= Math.cos(b) * k * dt * 6; s.vy -= Math.sin(b) * k * dt * 6; s.x -= Math.cos(b) * (14 - g) * dt * 3; s.y -= Math.sin(b) * (14 - g) * dt * 3; }
  if (sim.over || sim.mode === 'ergeben') { sim.charge = 0; return null; }
  if (sim.reload > 0) sim.reload -= dt;
  if (inp.charge && sim.reload <= 0 && !a.left) { const was = sim.charge; sim.charge = Math.min(1, was + dt / D.charge); if (sim.charge >= 1 && was < 1) sim.events.push({ t: 'charged' }); return null; }
  if (sim.charge <= 0) return null;
  const k = sim.charge; sim.charge = 0;
  if (k < 0.35) { sim.events.push({ t: 'dud' }); return null; }
  sim.reload = D.reload; sim.stats.salvos++; if (k >= 1) sim.stats.full++;
  return 0.7 + 1.9 * k;
}
/** Griff der Prise */
export function prizeTrick(sim: DuelSim, a: Ally): boolean {
  const T = BRIDGE[a.id].trick; if (a.trick > 0 || sim.over || !sim.open || sim.mode === 'ergeben' || sim.mode === 'tot') return false;
  if (a.id === 'rate') sim.allySwarm(a, a.s.ang);
  else if (a.id === 'richtmass') sim.survey = T.dur;
  else {
    const s = a.s, P = PRIZES[a.id], e = sim.e; let n = 0;
    sim.mounts.a.forEach((m) => { const A = ARMS[m.def.arm], g = mountAng(s, m), w = Math.atan2(e.y - s.y, e.x - s.x), off = Math.atan2(Math.sin(w - g), Math.cos(w - g)); if (!bears(s, m.def, w) || Math.abs(off) > 0.3) return; n++; m.rec = 1; for (let b = 0; b < A.lat.length; b++) { const [x, y] = muzzle(s, m.def, g, b); sim.allyShot(a, 'speer', x, y, g, 620, (P.tur * a.k * 2.6 * A.dmg) / A.lat.length, 1.4, m.def.arm); } });
    if (!n) return false;
    const w = Math.atan2(e.y - s.y, e.x - s.x), j = clamp(24 / s.mass, 2, 12); s.vx -= Math.cos(w) * j; s.vy -= Math.sin(w) * j;
  }
  a.trick = T.cd; sim.events.push({ t: 'trick', id: a.id }); return true;
}
