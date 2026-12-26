/** Testspieler für die „Stille Fahrt“: gibt nur Befehle, wie ein Mensch es täte (vorsichtig, nicht besonders klug) */
import { CLASSES, type OwnId } from '../src/minigames/stille/ships';
import { armed, dist, mid, secOf, Sim, type P2, type Unit } from '../src/minigames/stille/sim';
import { missionOf, type MissionId } from '../src/minigames/stille/missions';
import type { Level } from '../src/minigames/common';

export interface BotLog { win: boolean; how: string; t: number; stars: number; alarms: number; hull: number; losses: number; acc: number }
const prey = (s: Sim): Unit[] => {
  const F = s.foes.filter((q) => (s.contacts.get(q.id)?.k ?? 0) >= 1), id = s.mission.id, big = (q: Unit): boolean => q.cls.id === 'zerstoerer' || q.cls.id === 'fregatte' || q.cls.id === 'korvette';
  if (id === 'horchposten') return F.filter((q) => q.tag === 'posten'); if (id === 'versorger') return F.filter((q) => q.tag === 'senk'); if (id === 'geleitzug') return F.filter((q) => q.cls.id === 'versorger'); if (id === 'urmeter') return F.filter((q) => q.name === 'Urmeter'); if (id === 'jagd') return F.filter(big); return [];
};
/** nutzt, was die Kampfregeln hergeben: Schild bündeln, ausweichen, Energie nach Lage, schwere Salve auf offene Seiten, ans Heck großer Schiffe */
export function wise(s: Sim, u: Unit): void {
  const S = new Set(s.foes.filter((q) => armed(q) && dist(q, u) < 9500 && (s.contacts.get(q.id)?.k ?? 0) >= 1).map((q) => secOf(u, q.x, q.y))), goal = S.size === 1 ? [...S][0] : null; if (u.foc !== goal && !u.over) s.bundle([u], goal ?? u.foc);
  if (s.aimed(u)?.charge?.at) s.evade([u]); u.focus = u.fires > 1 ? 'feuer' : null; const T = s.get(u.target); if (!T) return;
  const all = u.shield.reduce((a, b) => a + b, 0) / u.shMax / 4, sec = secOf(T, u.x, u.y), open = T.over > 0 || (T.foc == null ? T.shield[sec] < T.shMax * 0.1 : T.foc !== sec);
  u.energy = all < 0.3 ? 'schild' : 'waffe'; if (T.over > 9 && s.canLoad(u) && u.bow.cd < 3) s.load([u]); if (s.canTorp(u) && open) s.torpedo(u);
  if (u.hull < u.hullMax * 0.3 && s.own.filter(armed).length > 1 && u.man !== 'ab') s.manoeuvre([u], 'ab');
}
/** ein Zug: Befehle geben */
export function command(s: Sim, rush = false, smart = false): void {
  if (s.question) { s.answer(0); return; }
  if (smart) for (const u of s.own) if (armed(u) && u.battle) wise(s, u);
  const O = s.own.filter(armed); if (!O.length) return; const c = mid(O), id = s.mission.id, near = (q: Unit): number => { const k = s.contacts.get(q.id)!; return dist(c, k); };
  const shooters = s.foes.filter((q) => armed(q) && q.mood === 'kampf' && (s.contacts.get(q.id)?.k ?? 0) >= 2).sort((a, b) => near(a) - near(b));
  const goTo = (q: P2, l: 1 | 2 | 3): void => { const g = O[0].to; if (!g || dist(g, q) > 1200) s.course(O, q.x, q.y); s.setLever(O, l); };
  if (id === 'heimweg') { const F = s.tagged('kessel')!, G = s.tagged('tor')!; if (!F.to && dist(F, G) > 1400) s.course([F], G.x, G.y); const close = s.foes.some((q) => (s.contacts.get(q.id)?.k ?? 0) >= 1 && dist(s.contacts.get(q.id)!, F) < 9000); s.setLever([F], s.hunted ? 3 : close ? 1 : 2); if (shooters.length) { for (const u of O) if (u.target == null || s.get(u.target)?.beaten) s.attack([u], shooters[0].id); } else { s.setBattle(O, s.hunted); goTo({ x: F.x + (G.x - F.x) * 0.12, y: F.y + (G.y - F.y) * 0.12 }, 2); } if (s.decoysLeft && s.tracks.has(F.id) && !s.units.some((u) => u.cls.id === 'koeder' && !u.gone)) s.decoy(F, { x: 2 * F.x - G.x, y: F.y + (F.x - G.x) }); return; }
  // fremde Völker: Kerne holen, ohne Strom zu zeigen; langsam zum Nest; Wracks aus drei Kilometern ansehen
  if (id === 'kerne') { const K = [0, 1, 2].filter((i) => !s.flags[`kern${i}`]).map((i) => s.tagged(`kern${i}`)!).sort((a, b) => dist(a, c) - dist(b, c))[0]; if (O.some((u) => s.aimed(u)?.charge?.at)) s.evade(O); const X = s.tagged('k stur')!; if (shooters.length && !(X.mood === 'kampf' && dist(X, c) < 9500)) { for (const u of O) { const T = s.get(u.target); if (!T || T.beaten || !u.battle) s.attack([u], shooters[0].id); if (s.canTorp(u)) s.torpedo(u); } return; } if (O.some((u) => u.battle && !u.dash)) s.setBattle(O, false); if (!K) { goTo({ x: s.flags.ex, y: s.flags.ey }, 3); return; } const d = dist(O[0], K); if (d < 900) s.brake(O); else goTo(K, d < 2600 ? 1 : 3); return; }
  if (id === 'nest' && !shooters.length) { const B = s.tagged('brut stur')!, d = dist(c, B); if (d < 9000) s.setBattle(O, true); if (d > Math.min(...O.map((u) => s.reach(u))) * 0.8) { goTo(B, 1); return; } for (const u of O) if (u.target !== B.id) s.attack([u], B.id); return; }
  if (id === 'zoll' && !shooters.length) { const G = s.foes.filter((q) => (s.contacts.get(q.id)?.k ?? 0) >= 2).sort((a, b) => near(a) - near(b))[0]; if (!G) { const W = s.units.filter((u) => u.cls.id === 'wrack' && !u.gone && (s.contacts.get(u.id)?.k ?? 0) < 4).sort((a, b) => dist(a, c) - dist(b, c))[0]; if (!W) { s.scan(O[0]); return; } const d = Math.min(...O.map((u) => dist(u, W))); const L = O.reduce((a, b) => (dist(a, W) < dist(b, W) ? a : b)); if (d < 2900) s.brake([L]); else { s.course([L], W.x + ((L.x - W.x) / d) * 2650, W.y + ((L.y - W.y) / d) * 2650); s.setLever([L], d < 4200 ? 1 : 3); } return; } for (const u of O) if (u.target !== G.id) { u.target = G.id; if (s.canTorp(u)) s.torpedo(u); s.attack([u], G.id); } return; }
  // entdeckt und es geht ums Verstecken: Täuschkörper, absetzen, Antrieb aus, sobald niemand mehr nah ist
  if (id === 'keinschuss' && s.hunted) { const close = s.foes.some((q) => q.mood === 'kampf' && dist(q, c) < 12000 && [...s.tracks.values()].some((k) => s.t - k.t < 6)); if (close) { for (const u of O) if (u.man !== 'ab') s.manoeuvre([u], 'ab'); if (s.decoysLeft && !s.units.some((u) => u.cls.id === 'koeder' && !u.gone)) s.decoy(O[0], { x: 0, y: 0 }); if (O.some((u) => s.aimed(u)?.charge?.at)) s.evade(O); } else { s.halt(O); s.setLever(O, 0); s.setBattle(O, false); } return; }
  if (id === 'keinschuss') { const L = ['sig1', 'sig2', 'sig3'].map((t) => s.tagged(t)!).filter((q) => !q.gone && s.contacts.has(q.id) && s.contacts.get(q.id)!.k < 3); if (!L.length) { goTo({ x: s.flags.ex, y: s.flags.ey }, s.hunted ? 3 : 1); return; } const T = L.sort((a, b) => near(b) - near(a)).pop()!; const k = s.contacts.get(T.id)!; if (dist(c, k) < 11000 && s.probesLeft && s.probes.length < 5 - s.probesLeft && !s.probes.some((p) => dist({ x: p.x + p.vx * Math.max(0, 32 - p.t), y: p.y + p.vy * Math.max(0, 32 - p.t) }, k) < 5000)) s.probe(O[0], k); goTo(k, s.hunted ? 3 : 1); return; }
  if (id === 'horchposten' && s.tagged('posten')!.dead && !shooters.length) { s.setBattle(O, false); const b = O[0]; goTo({ x: b.x < 0 ? -14000 : 13000, y: 13500 }, 2); return; }
  if (s.flags.won && (O.some((u) => u.hull < u.hullMax * 0.55) || s.losses)) { s.end(true, 'fertig'); return; }
  const P = prey(s).sort((a, b) => near(a) - near(b))[0];
  if (shooters.length && (!P || s.mission.id !== 'geleitzug' || shooters[0] === P)) { const close = shooters[0]; for (const u of O) { const T = s.get(u.target); if (!T || T.beaten || T.dead || T.gone || (near(close) < near(T) * 0.6 && T.mood !== 'kampf')) s.attack([u], close.id); if (s.canTorp(u)) s.torpedo(u); } return; }
  if (!P) { const T = id === 'versorger' ? s.contacts.get(s.tagged('tank')!.id) : null; const wp = [{ x: 0, y: 6500 }, { x: 8000, y: 0 }, { x: 0, y: -8000 }, { x: -8000, y: 0 }]; const g = T && T.k >= 1 ? { x: T.x + T.vx * 60, y: T.y + T.vy * 60 } : id === 'jagd' ? wp[Math.floor(s.t / 90) % 4] : id === 'geleitzug' ? { x: -1500, y: 3500 } : { x: c.x * 0.6, y: c.y * 0.6 }; goTo(g, rush ? 3 : id === 'geleitzug' && dist(c, g) < 3000 ? 0 as 1 : T ? 2 : 1); return; }
  const k = s.contacts.get(P.id)!, reach = Math.min(...O.map((u) => s.reach(u))) * 0.78, d = dist(c, k);
  if (d < reach && k.k >= 2) { for (const u of O) { if (u.target !== P.id) { u.target = P.id; if (s.canTorp(u)) s.torpedo(u); s.attack([u], P.id); if (P.cls.id === 'versorger' || s.flags.sprung) s.aimAt([u], P.id, 'antrieb'); } else if (s.canTorp(u)) s.torpedo(u); } } else { if (s.fired && O.some((u) => u.battle)) { for (const u of O) if (u.target !== P.id) s.attack([u], P.id); } else goTo({ x: k.x, y: k.y }, rush ? 3 : d > 10500 ? 2 : 1); }
}
export function play(id: MissionId, level: Level, seed: number, squad: OwnId[], o: { rush?: boolean; smart?: boolean; max?: number } = {}): BotLog {
  const s = new Sim(missionOf(id), level, seed, squad); let n = 0; while (!s.outcome && s.t < (o.max ?? 1500)) { if (n % 20 === 0) command(s, o.rush, o.smart); s.update(0.05); s.events.length = 0; n++; if (s.question) command(s); }
  const own = s.units.filter((u) => u.side === 'own' && armed(u)), [a, b] = s.mission.rate(s), win = !!s.outcome?.win; void CLASSES;
  return { win, how: s.outcome?.how ?? 'zeit', t: Math.round(s.t), stars: win ? 1 + (a ? 1 : 0) + (b ? 1 : 0) : 0, alarms: s.alarms, hull: own.reduce((q, u) => q + u.hull / u.hullMax, 0) / own.length, losses: s.losses, acc: s.shots ? s.hits / s.shots : 0 };
}
