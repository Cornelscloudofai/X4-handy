import { DuelSim, MIN_CHARGE, facing, wrap, type DInput } from '../src/minigames/duelSim';
import { rng } from '../src/minigames/common';

/** Durchschnittlicher Spieler für Messungen: hält Abstand, sucht die offene Seite, lädt voll, weicht mitunter aus */
export function bot(seed: number, skill = 0.6): (s: DuelSim) => DInput {
  const r = rng(seed * 7 + 3);
  let dir = 1, dirT = 0, holdT = 0, seenAct: unknown = null, will = false, err = 0, errT = 0;
  return (s) => {
    const { p, e } = s, dt = 1 / 60, dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy), brg = Math.atan2(dy, dx);
    dirT -= dt; errT -= dt;
    if (errT <= 0) { errT = 0.8; err = (r() - 0.5) * 0.36 * (1.3 - skill); }
    if (dirT <= 0) {
      dirT = 3 + r() * 3;
      // zur schwächsten Seite des Gegners fliegen
      const f = facing(e, p.x, p.y), l = e.shield[((f + 3) % 4) as 0], q = e.shield[((f + 1) % 4) as 0];
      dir = l === q ? (r() < 0.5 ? 1 : -1) : l < q ? 1 : -1;
    }
    const R = 330, k = Math.max(-1, Math.min(1, (d - R) / 140)), a = brg + (dir * Math.PI) / 2;
    let mx = Math.cos(a) * (1 - Math.abs(k) * 0.6) + Math.cos(brg) * k, my = Math.sin(a) * (1 - Math.abs(k) * 0.6) + Math.sin(brg) * k;
    if (s.act && s.act !== seenAct) { seenAct = s.act; will = r() < skill; }
    if (s.act?.locked && will && s.act.t > s.act.dur - 0.25 + 0.15 * r()) {
      const w = s.act.aim + (Math.PI / 2) * (wrap(brg + Math.PI - s.act.aim) >= 0 ? 1 : -1);
      s.dodge(Math.cos(w), Math.sin(w)); will = false;
    }
    if (s.torps.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 130) && r() < skill * dt * 6) s.dodge(mx, my);
    if (s.ask) { if (s.ask.id === 'ergeben') s.answer(0); }
    if (s.broken && !s.act && (s.mode === 'loesen' || s.mode === 'taumeln')) s.repair();
    const on = Math.abs(wrap(brg - p.ang)) < 0.2 && d < 620;
    // laden, halten, bis der Bug steht, dann loslassen
    let charge = s.reload <= 0 && !!s.open;
    if (s.mode === 'anflug') charge = false;
    if (s.mode === 'ergeben') charge = false;
    if (s.charge >= 1 && on) { holdT += dt; if (holdT > 0.15 + 0.3 * (1 - skill)) { charge = false; holdT = 0; } } else holdT = 0;
    if (s.act && s.charge > MIN_CHARGE + 0.3 && s.act.t > s.act.dur * 0.6 && on && r() < skill * dt * 5) charge = false;
    if (s.mode === 'ergeben') { mx = 0; my = 0; }
    return { mx, my, aim: brg + err, charge };
  };
}

export function play(level: 1 | 2 | 3 | 4 | 5, seed: number, skill = 0.6, max = 420): DuelSim {
  const s = new DuelSim(level, seed), b = bot(seed, skill);
  for (let i = 0; i < max * 60 && !s.done; i++) { s.update(1 / 60, b(s)); s.events.length = 0; }
  return s;
}
