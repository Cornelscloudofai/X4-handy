// @ts-nocheck – Kommandanten der Stillen Fahrt: Gewohnheiten, Täuschkörper, Gedächtnis im Feldzug
import { describe, expect, it } from 'vitest';
import { heirsOf, newFeldzug, outlook, settle, startOf, equip } from '../src/minigames/stille/feldzug';
import { CHIEFS4, HABITS, chiefOf } from '../src/minigames/stille/kommandanten';
import { MISSIONS, missionOf } from '../src/minigames/stille/missions';
import { Sim, armed, dist, wrap } from '../src/minigames/stille/sim';

/** Zweikampf mit einem bestimmten Kommandanten */
function meet(ship: string, own = 'sturmfregatte', d = 5000, sec = 120, level = 3) {
  const c = chiefOf(ship)!, s: any = new Sim(missionOf('jagd'), level, 7, [own]); s.units = s.units.filter((u) => u.side === 'own'); s.zones = []; s.regie.finds = []; s.regie.event = () => false; s.flags = { n: 9 }; s.mission = { ...s.mission, tick() {} };
  const u = s.own[0], F = s.add(c.cls, 'heg', `Prüfling ${ship}`, d, 0, { role: 'wache', ang: Math.PI, tag: 'ziel' }); s.crew(F); u.x = u.y = 0; u.ang = 0; u.battle = true; u.ready = 1; u.shield.fill(u.shMax); u.fire = false; u.man = 'kurs'; u.lever = 0; s.learn(F, 4, 0); const E: any[] = [], D: number[] = [], A: number[] = [], foc: any[] = [];
  for (let i = 0; i < sec * 20 && !F.beaten; i++) { u.hull = u.hullMax; u.shield.fill(u.shMax); s.tracks.set(u.id, { x: u.x, y: u.y, vx: 0, vy: 0, t: s.t }); s.update(0.05); s.learn(F, 4, 0); for (const e of s.events.splice(0)) E.push({ ...e, at: s.t }); if (i > sec * 10) { D.push(dist(u, F)); A.push(Math.abs(wrap(Math.atan2(F.y - u.y, F.x - u.x) - u.ang))); foc.push(F.foc); } }
  const m = (L: number[]) => L.reduce((a, b) => a + b, 0) / L.length; return { s, u, F, E, d: m(D), rear: m(A), foc };
}
describe('Kommandanten', () => {
  it('jedes große Schiff der Einsätze hat einen Kommandanten, alle Texte sind vollständig', () => {
    for (const M of MISSIONS) for (const l of [1, 3, 5]) for (const u of new Sim(M, l as any, 40 + l, ['sturmfregatte', 'cobra', 'dragon'].slice(0, M.ships) as any).units) if (u.side === 'heg' && armed(u) && ['korvette', 'fregatte', 'zerstoerer'].includes(u.cls.id) && u.name !== 'Urmeter') { expect(chiefOf(u.name)?.cls, u.name).toBe(u.cls.id); expect(u.habit).toBeTruthy(); }
    expect(new Set(CHIEFS4.map((c) => c.last)).size).toBe(CHIEFS4.length); for (const c of CHIEFS4) { for (const t of [c.hallo, c.wieder, c.ergibt]) expect(t.length).toBeGreaterThan(15); expect(HABITS[c.habit].tip.length).toBeGreaterThan(20); }
  });
  it('Gewohnheiten sind messbar: dicht heran, Abstand, hinter das Heck, gebündelter Schild', () => {
    const nah = meet('Winkelmaß'), weit = meet('Streichmaß'), heck = meet('Schublehre', 'sturmfregatte', 4200, 200); expect(nah.d).toBeLessThan(weit.d * 0.7); expect(heck.rear).toBeGreaterThan(2.2); expect(nah.foc.every((f) => f == null)).toBe(true); expect(meet('Waagschale').foc.filter((f) => f != null).length).toBeGreaterThan(200);
    for (const q of [nah, weit, heck]) { expect(q.E.filter((e) => e.t === 'gruss').length).toBe(1); expect(q.E.filter((e) => e.t === 'art').length).toBe(1); }
  });
  it('Vierling legt sich auf die Lauer, sobald er uns verliert', () => { const { s, u, F } = meet('Richtmaß', 'cobra', 5000, 20); s.tracks.set(u.id, { x: 0, y: 0, vx: 0, vy: 0, t: s.t - 15 }); u.x = -20000; u.battle = false; u.flash = u.scanLoud = u.bang = 0; F.aw.clear(); for (let i = 0; i < 60; i++) s.update(0.05); expect(F.mood).toBe('sucht'); for (let i = 0; i < 20 * 30; i++) { s.tracks.set(-5, { x: 0, y: 0, vx: 0, vy: 0, t: s.t - 20 }); s.update(0.05); } expect(F.lever).toBe(0); expect(F.thr).toBeLessThan(0.05); });
  it('Täuschkörper sehen von weitem wie ein großes Schiff aus und lenken Torpedos ab', () => {
    const { s, u, F } = meet('Senkblei', 'cobra', 6000, 10); F.shield.fill(0); F.sys.schild.out = true; for (let i = 0; i < 40; i++) { s.tracks.set(u.id, { x: u.x, y: u.y, vx: 0, vy: 0, t: s.t }); s.update(0.05); } const K = s.units.find((q) => q.cls.id === 'koeder' && q.side === 'heg')!; expect(K).toBeTruthy(); expect(K.guise).toBe('fregatte'); expect(s.foes).not.toContain(K); K.x = u.x + 9000; K.y = u.y; for (let i = 0; i < 400; i++) { K.x = u.x + 9000; K.y = u.y; s.update(0.05); } expect(s.contacts.get(K.id)?.k ?? 0).toBeLessThan(3); for (let i = 0; i < 200; i++) { K.x = u.x + 2500; K.y = u.y; s.update(0.05); } expect(s.contacts.get(K.id)!.k).toBeGreaterThanOrEqual(3);
  });
});
describe('Gedächtnis im Feldzug', () => {
  const rep = (met: any[]) => ({ win: true, how: 'alle', stars: 2, alarms: 1, time: 300, ships: [{ hull: 0.8, torps: 1, lost: false, kills: [] }], beaten: [], flags: {}, saved: false, met });
  it('Überlebende lernen dazu, Besiegte werden durch ein anderes Schiff ersetzt', () => {
    const z = newFeldzug(3, ['sturmfregatte', 'cobra'], 5); z.at = 2; settle(z, 'geleitzug', [1], rep([{ ship: 'Winkelmaß', cls: 'korvette', state: 'zerstört' }, { ship: 'Richtmaß', cls: 'korvette', state: 'frei', learn: 'abwehr' }]) as any);
    expect(z.rivals!.Winkelmaß.state).toBe('zerstört'); expect(z.rivals!.Richtmaß.learn).toBe('abwehr'); expect(heirsOf(z).Winkelmaß).toBe('Reißnadel'); expect(z.log.some((l) => /Vierling.*Torpedoabwehr/.test(l.text))).toBe(true); expect(outlook(z, 'keinschuss').some((o) => /Vierling/.test(o.text))).toBe(true);
    const F = startOf(z, 'urmeter', [1], () => []), s = new Sim(missionOf('urmeter'), 3, 9, ['sturmfregatte']); s.add('korvette', 'heg', 'Korvette Richtmaß', 0, 0); equip(s, F, 9); const N = s.units.map((u) => u.name); expect(N).toContain('Korvette Reißnadel'); expect(N).not.toContain('Korvette Winkelmaß'); expect(s.units.find((u) => u.name === 'Korvette Reißnadel')!.habit).toBe('lauert'); expect(s.units.find((u) => u.name === 'Korvette Richtmaß')!.guns4).toBe(2);
    // auch die Vertretung ist besiegt: das nächste Schiff rückt nach, und die Zuordnung bleibt sonst gleich
    settle(z, 'jagd', [1], rep([{ ship: 'Reißnadel', cls: 'korvette', state: 'frei', learn: 'wache' }]) as any); expect(heirsOf(z).Winkelmaß).toBe('Reißnadel'); settle(z, 'jagd', [1], rep([{ ship: 'Reißnadel', cls: 'korvette', state: 'ergeben' }]) as any); expect(heirsOf(z).Winkelmaß).toBe('Streichmaß'); expect(z.rivals!.Reißnadel.met).toBe(2);
  });
});
describe('Bewegte Räume', () => {
  it('Felder treiben, bleiben im Raum, und ein stehendes Schiff treibt mit', () => {
    const s: any = new Sim(missionOf('jagd'), 2, 11, ['cobra']), Z = s.zones.filter((z) => z.kind !== 'mond'), at = Z.map((z) => [z.x, z.y]); expect(Z.length).toBeGreaterThan(1); s.regie.finds = []; s.regie.event = () => false; const u = s.own[0], z = Z[0]; for (const q of s.foes) { q.x += 90000; q.cls = { ...q.cls, ear: 0 }; } u.x = z.x; u.y = z.y; u.vx = 60; s.brake([u]); for (let i = 0; i < 20 * 200; i++) { s.update(0.05); s.events.length = 0; } expect(u.lever).toBe(0); expect(Math.hypot(u.vx - z.vx, u.vy - z.vy)).toBeLessThan(0.5); expect(s.zoneAt(u)).toBe(z);
    Z.forEach((q, i) => { const d = Math.hypot(q.x - at[i][0], q.y - at[i][1]); expect(d).toBeGreaterThan(300); expect(Math.max(Math.abs(q.x), Math.abs(q.y))).toBeLessThan(s.H); }); const h: any = new Sim(missionOf('horchposten'), 2, 11, ['cobra']); expect(h.zones.every((q) => !q.vx && !q.vy)).toBe(true);
  });
  it('das Wrack eines großen Schiffs schluckt Signale und fängt Geschosse ab', () => {
    const s: any = new Sim(missionOf('jagd'), 2, 5, ['cobra']); s.units = s.units.filter((u) => u.side === 'own'); s.zones = []; const W = s.add('fregatte', 'heg', 'Fregatte Tara', 3000, 0), a = { x: 0, y: 0 }, b = { x: 6000, y: 0 }; expect(s.way(a, b)).toBeCloseTo(6000, 0); s.kill(W, 0); W.vx = W.vy = 0; W.deadT = 10; s.t += 1; expect(s.way(a, b)).toBeGreaterThan(7500);
  });
});
describe('Andere Völker', () => {
  const at = (id: string) => { const s: any = new Sim(missionOf(id), 2, 21, ['sturmfregatte']); s.storm = 0; const u = s.own[0]; u.x = u.y = 0; s.zones = []; u.vx = u.vy = 0; u.thr = 0; u.battle = false; return { s, u }; };
  it('Xenon bemerken Strom, Kha’ak Bewegung', () => {
    const x = at('kerne'), k = at('nest'); x.u.thr = 1; x.u.vx = 130; const fahrt = x.s.seenR(x.u); x.u.thr = 0; x.u.vx = 0; x.u.battle = true; const strom = x.s.seenR(x.u); expect(strom).toBeGreaterThan(fahrt * 2.5);
    k.u.battle = true; const steht = k.s.seenR(k.u); k.u.vx = 130; expect(k.s.seenR(k.u)).toBeGreaterThan(steht * 6); k.u.scanLoud = 8; k.u.vx = 0; expect(k.s.seenR(k.u)).toBe(steht); expect(k.s.why(k.u)).toContain('Bewegung');
    // mit einem treibenden Feld mitfahren zählt als Stillstand
    k.s.zones = [{ kind: 'feld', x: 0, y: 0, r: 3000, seed: 1, vx: 12, vy: 5 }]; k.u.vx = 12; k.u.vy = 5; expect(k.s.seenR(k.u)).toBe(steht);
  });
  it('Piraten geben sich als Wracks aus: Eine Sonde entlarvt sie, zu nah schnappt die Falle zu', () => {
    const s: any = new Sim(missionOf('zoll'), 2, 21, ['cobra']), W = s.units.filter((u) => u.tag.startsWith('lauer')), u = s.own[0]; expect(W.length).toBe(3); expect(W.every((w) => w.name === 'Altes Wrack' && w.side === 'frei')).toBe(true); s.regie.event = () => false; const run = (t: number) => { for (let i = 0; i < t * 20; i++) { s.update(0.05); s.events.length = 0; if (s.question) s.answer(0); } };
    s.probes.push({ x: W[0].x + 900, y: W[0].y, vx: 0, vy: 0, t: 40 }); run(6); const A = s.units.find((q) => q.tag === 'bande 0'); expect(A?.cls.id).toBe('rate'); expect(s.flags.falle).toBeUndefined(); expect(s.naive(A.id)).toBe(true); u.x = W[1].x + 1500; u.y = W[1].y; run(1); expect(s.flags.falle).toBe(1); expect(s.units.find((q) => q.tag === 'bande 1').battle).toBe(true); run(12); expect(s.units.filter((q) => q.tag.startsWith('bande')).length).toBe(3);
  });
  it('Xenon geben nie auf, Kha’ak springen hinter das Heck', () => {
    const s: any = new Sim(missionOf('nest'), 3, 5, ['sturmfregatte']); s.zones = []; const u = s.own[0], K = s.units.find((q) => q.cls.id === 'kristall'); for (const q of s.units) if (q.side === 'heg' && q !== K) q.gone = true; K.x = u.x + Math.cos(u.ang) * 4000; K.y = u.y + Math.sin(u.ang) * 4000; K.mood = 'kampf'; K.battle = true; K.ready = 1; K.hopCd = 0; K.shield.fill(0); u.fire = false; const E: any[] = []; for (let i = 0; i < 20 * 6; i++) { s.tracks.set(u.id, { x: u.x, y: u.y, vx: 0, vy: 0, t: s.t }); s.learn(K, 4, 0); K.shield.fill(0); s.update(0.05); E.push(...s.events.splice(0)); } expect(E.some((e) => e.t === 'flimmer')).toBe(true); const j = E.find((e) => e.t === 'kasprung')!; expect(Math.abs(wrap(Math.atan2(j.b.y - u.y, j.b.x - u.x) - u.ang))).toBeGreaterThan(2.2);
    const x: any = new Sim(missionOf('kerne'), 3, 5, ['sturmfregatte']), P = x.units.find((q) => q.cls.id === 'xenonp'); P.hull = 10; P.sys.antrieb.out = true; x.breaks(P); expect(P.beaten).toBe('');
  });
});
