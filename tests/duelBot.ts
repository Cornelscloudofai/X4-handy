import { DuelSim, MIN_CHARGE, alive, facing, toLocal, toWorld, wrap, type DInput } from '../src/minigames/duelSim';
import { DEFAULT_GEAR, GUNS, type DuelGear, type GunId } from '../src/minigames/duelGear';
import type { Setup } from '../src/minigames/duelFoe';
import { NO_PAST } from '../src/minigames/duelMemory';
import { rng } from '../src/minigames/common';

/** Durchschnittlicher Spieler für Messungen: hält Abstand, sucht die offene Seite, lädt voll, weicht mitunter aus */
export function bot(seed: number, skill = 0.6, ionen = false): (s: DuelSim) => DInput {
  const r = rng(seed * 7 + 3);
  let dir = 1, dirT = 0, holdT = 0, seenAct: unknown = null, will = false, err = 0, errT = 0;
  return (s) => {
    const { p } = s, F = s.forts.find((f) => f.hp > 0 && Math.hypot(f.x - p.x, f.y - p.y) < 640), e = s.e, aimAt = F ?? e, dt = 1 / 60, dx = aimAt.x - p.x, dy = aimAt.y - p.y, d = Math.hypot(dx, dy), brg = Math.atan2(dy, dx);
    const small0 = p.hl < 40;
    dirT -= dt; errT -= dt;
    if (errT <= 0) { errT = 0.8; err = (r() - 0.5) * 0.36 * (1.3 - skill); }
    if (dirT <= 0) {
      dirT = small0 ? 0.8 : 3 + r() * 3;
      // zur schwächsten Seite des Gegners fliegen
      const f = facing(e, p.x, p.y), l = e.shield[((f + 3) % 4) as 0], q = e.shield[((f + 1) % 4) as 0];
      dir = l === q ? (r() < 0.5 ? 1 : -1) : l < q ? 1 : -1;
      if (small0) dir = wrap(e.ang + Math.PI - Math.atan2(p.y - e.y, p.x - e.x)) > 0 ? 1 : -1;
    }
    // treibt sie ohne Antrieb, längsseits gehen und entern
    const near = !alive(e, 'antrieb') && s.free.length > 1 && p.hull > p.hullMax * 0.35;
    // kleines Schiff: enger und ans Heck, wo keine Rohre hinzeigen
    const small = p.hl < 40, R = near ? 74 + p.hw + e.hw : small ? 130 + Math.hypot(Math.cos(brg - e.ang) * e.hl, Math.sin(brg - e.ang) * e.hw) : 330 + Math.max(0, p.hl - 86) * 0.9 + Math.max(0, e.hl - 90) * Math.abs(Math.cos(brg - e.ang)), k = Math.max(-1, Math.min(1, (d - R) / 140)), a = brg + (dir * Math.PI) / 2;
    let mx = Math.cos(a) * (1 - Math.abs(k) * 0.6) + Math.cos(brg) * k, my = Math.sin(a) * (1 - Math.abs(k) * 0.6) + Math.sin(brg) * k;
    // treibend: von Hand in den Bereich neben der offenen Flanke, um Bug oder Heck herum, dort Fahrt raus
    if (near && s.mayBoard && s.adrift && (e.shield[1] <= 0 || e.shield[3] <= 0)) {
      const [f, r] = toLocal(e, p.x, p.y), L = s.lane, sd = (e.shield[1] <= 0) === (e.shield[3] <= 0) ? (r >= 0 ? 1 : -1) : e.shield[1] <= 0 ? 1 : -1, mid = (L.r0 + L.r1) / 2 + 12, out = e.hl + p.hl * 0.8 + 40;
      const to: [number, number] = r * sd > L.r0 ? [Math.max(-L.f * 0.6, Math.min(L.f * 0.6, f)), sd * mid] : Math.abs(f) > out * 0.9 ? [Math.sign(f) * out, sd * mid] : [(f >= 0 ? 1 : -1) * out, (r >= 0 ? 1 : -1) * Math.max(Math.abs(r), mid)], [x, y] = toWorld(e, ...to);
      const ax = (x - p.x) * 0.7 - (p.vx - e.vx), ay = (y - p.y) * 0.7 - (p.vy - e.vy), l = Math.max(60, Math.hypot(ax, ay)); mx = ax / l; my = ay / l;
    }
    if (s.act && s.act !== seenAct) { seenAct = s.act; will = r() < skill; }
    if (s.act?.locked && will && s.act.t > s.act.dur - 0.25 + 0.15 * r()) {
      const w = s.act.aim + (Math.PI / 2) * (wrap(brg + Math.PI - s.act.aim) >= 0 ? 1 : -1);
      s.dodge(Math.cos(w), Math.sin(w)); will = false;
    }
    if (s.torps.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 130) && r() < skill * dt * 6) s.dodge(mx, my);
    if (s.ask && s.ask.id !== 'anruf') s.answer(s.ask.id === 'loesegeld' ? 1 : 0);
    if (s.canBoard && r() < 0.02) s.startBoard();
    // passendste Waffe zur Lage: gegen den Schild oder den offenen Rumpf (mit ionen zuerst den Antrieb lahmlegen)
    const up = e.shield[facing(e, p.x, p.y)] > 40;
    const worth = (id: GunId): number => { const g = GUNS[id]; if (g.ion) return !up && ionen && alive(e, 'antrieb') ? 9 : 0.1; return ((up ? g.sh * (1 - g.pierce) * 1.3 + g.hu * g.pierce * 1.6 : g.hu) * g.tot) / (0.55 * g.charge + 0.45 * g.reload); };
    // Torpedo und Raketen: gegen die offene Seite (Störraketen gegen den Schild), mit etwas Zögern
    const line = (s.open || s.scene === 'ruhe') && Math.abs(wrap(brg - p.ang)) < 0.5 && d < 520 && r() < skill * dt * 2.5;
    const faced = s.open && d < 560 + (s.vast ? s.span : 0) && Math.abs(wrap(brg - p.ang)) < 0.5, inc = s.bolts.filter((q) => q.from === 'e' && Math.hypot(q.x - p.x, q.y - p.y) < 220).length, id = s.spc;
    if (id === 'torpedo' || id === 'streu' ? line && (!up || id === 'streu') : id === 'bohrer' ? line
      : id === 'nachbrenner' ? s.torps.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 260) || d > 620
      : id === 'stille' ? s.open && (s.act?.locked || s.charge >= 1) : id === 'trugbild' || id === 'spiegel' || id === 'sperrfeuer' ? s.open && (!!s.act || inc > 1)
      : id === 'fang' ? inc > 1 || !!s.act?.locked : id === 'sporn' ? s.open && d < 260 + e.hw && Math.abs(wrap(brg - p.ang)) < 0.25 && !s.act?.locked
      : id === 'kehre' ? s.open && s.reload > 0.5 && d < 480 : id === 'welle' ? s.open && (d < 420 + p.hl + e.hw || s.torps.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 380)) : faced) s.special();
    if (s.gear.missile === 'stoer' ? (s.mode === 'loesen' || s.mode === 'flucht') && Math.abs(wrap(brg - p.ang)) < 0.9 && r() < skill * dt * 3 : line && (!up || s.gear.missile === 'lenk')) s.launch('missile');
    const want = s.gear.guns.map((_, i) => i).sort((a, b) => worth(s.gear.guns[b]) - worth(s.gear.guns[a]))[0];
    if (s.charge < 0.1 && s.pair !== want && s.gun !== s.gear.guns[want]) s.nextGun(want);
    const order = s.torps.length || s.mines.length || s.wings.length ? 'abwehr' : up ? 'nieder' : 'system';
    if (s.order !== order) s.setOrder(order);
    if (s.broken && !s.act && (s.mode === 'loesen' || s.mode === 'taumeln')) s.repair();
    const far = s.vast ? s.span : 0, on = Math.abs(wrap(brg - p.ang)) < 0.2 && d < 620 + far;
    // laden, halten, bis der Bug steht, dann loslassen
    let charge = s.reload <= 0 && (!!s.open || s.scene === 'ruhe');
    // Minen voraus: seitlich vorbei
    for (const m of s.mines) { const q = Math.hypot(m.x - p.x, m.y - p.y), a2 = Math.atan2(m.y - p.y, m.x - p.x); if (q < 210 && Math.abs(wrap(a2 - Math.atan2(my, mx))) < 0.9) { const sd = wrap(Math.atan2(my, mx) - a2) >= 0 ? 1 : -1; mx = Math.cos(a2 + sd * 1.6); my = Math.sin(a2 + sd * 1.6); } }
    if (s.vast) { const k9 = Math.max(-1, Math.min(1, (d - far - 300) / 160)); mx = Math.cos(a) * (1 - Math.abs(k9) * 0.6) + Math.cos(brg) * k9; my = Math.sin(a) * (1 - Math.abs(k9) * 0.6) + Math.sin(brg) * k9; }
    if (s.mode === 'anflug') charge = false;
    if (s.mode === 'ergeben') charge = false;
    if (s.charge >= 1 && on) { holdT += dt; if (holdT > 0.15 + 0.3 * (1 - skill)) { charge = false; holdT = 0; } } else holdT = 0;
    if (s.act && s.charge > MIN_CHARGE + 0.3 && s.act.t > s.act.dur * 0.6 && on && r() < skill * dt * 5) charge = false;
    if (s.mode === 'ergeben') { mx = 0; my = 0; }
    return { mx, my, aim: brg + err, charge };
  };
}

/** Ungeübter Spieler: zielt oft daneben, lässt zu früh los, macht Pausen und fliegt nur mit halber Entschlossenheit */
export function clumsy(seed: number): (s: DuelSim) => DInput {
  const b = bot(seed, 0.1), r = rng(seed * 13 + 1); let t = 0, idle = false, off = 0, drop = 0;
  return (s) => {
    t -= 1 / 60; drop -= 1 / 60;
    if (t <= 0) { t = 1.2 + r() * 1.8; idle = r() < 0.35; off = r() < 0.45 ? (r() < 0.5 ? -1 : 1) * (0.32 + r() * 0.3) : 0; }
    if (s.charge > 0.5 && drop <= 0 && r() < 0.012) drop = 0.3;
    const q = b(s);
    return { mx: q.mx * 0.85, my: q.my * 0.85, aim: q.aim == null ? null : q.aim + off, charge: q.charge && !idle && drop <= 0, turn: 0.8 };
  };
}

export function play(level: 1 | 2 | 3 | 4 | 5, seed: number, skill = 0.6, max = 420, ionen = false, gear: DuelGear = DEFAULT_GEAR, setup: Setup = {}): DuelSim {
  const s = new DuelSim(level, seed, NO_PAST, gear, setup), b = skill < 0 ? clumsy(seed) : bot(seed, skill, ionen);
  for (let i = 0; i < max * 60 && !s.done; i++) { s.update(1 / 60, b(s)); s.events.length = 0; }
  return s;
}
