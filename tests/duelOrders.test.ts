import { describe, expect, it } from 'vitest';
import { DuelSim } from '../src/minigames/duelSim';
import { START } from '../src/minigames/duelGear';
import { NO_PAST } from '../src/minigames/duelMemory';
import type { Setup } from '../src/minigames/duelFoe';
import { readOrder, STUNT_CD, type Drawn, type OrderKind, type Stroke } from '../src/minigames/duelOrders';
import type { Pt } from '../src/minigames/gestures';
import { rng } from '../src/minigames/common';

const idle = { mx: 0, my: 0, aim: null, charge: false }, r = rng(5), Z = 0.6;
const PRIZE = { id: 'richtmass', hull: 1, xp: 0 } as const;
const world = (q: Setup = {}, ally = true): DuelSim => {
  const s = new DuelSim(3, 5, NO_PAST, START.dragon, { foe: 'richtmass', ...(ally ? { ally: PRIZE } : {}), ...q });
  for (let i = 0; i < 3600 && !s.open; i++) { if (s.ask) s.answer(0); s.update(1 / 60, idle); }
  s.p.x = 0; s.p.y = 300; s.p.ang = -1.57; s.e.x = 0; s.e.y = -150; s.e.ang = 0.3; if (s.ally) { s.ally.s.x = -200; s.ally.s.y = 260; } s.cover = [];
  return s;
};
/** Strich mit wackligem Finger: Weltpunkte, der Bildschirm ist um Z verkleinert */
const draw = (p: Pt[]): Stroke => { const w: Pt[] = []; for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 14)); for (let k = i > 1 ? 1 : 0; k <= n; k++) w.push([ax + ((bx - ax) * k) / n + (r() - 0.5) * 5, ay + ((by - ay) * k) / n + (r() - 0.5) * 5]); } if (p.length === 1) w.push(p[0]); return { w, s: w.map(([x, y]) => [x * Z, y * Z]) }; };
const ring = (x: number, y: number, R: number, a0 = 0): Pt[] => [...Array(25).keys()].map((i) => [x + Math.cos(a0 + (i / 24) * 6.1) * R, y + Math.sin(a0 + (i / 24) * 6.1) * R]);
const read = (s: DuelSim, ...st: Pt[][]): Drawn | null => readOrder(st.map(draw), s, 1 / Z);
const run = (s: DuelSim, secs: number, each: () => void = () => {}, inp: object = idle): void => { for (let i = 0; i < secs * 60; i++) { each(); if (s.ask) s.answer(s.ask.opts.length - 1); s.update(1 / 60, inp as typeof idle); } };

describe('Gezeichnete Befehle: Deutung', () => {
  it('wo man ansetzt, entscheidet, wer fliegt; was darunter liegt, entscheidet den Befehl', () => {
    const s = world({ wing: 2 }); s.wings.forEach((w, i) => { w.x = 420 + i * 40; w.y = 100; });
    const cases: [OrderKind, Pt[][]][] = [
      ['kurs', [[[0, 300], [160, 180], [260, 20]]]], ['bahn', [[[-200, 200], [-320, 0], [-260, -200]]]],
      ['ramme', [[[-260, 200], [-160, 0], [0, -150]]]], ['seite', [[[-260, 60], [-120, 180], [0, 295]]]],
      ['flanke', [ring(0, -150, 190)]], ['deckung', [ring(0, 300, 150)]], ['jagd', [ring(440, 100, 90)]], ['jagd', [[[420, 100]]]],
      ['sturm', [[[-120, -230], [120, -190], [-120, -140], [120, -90]]]], ['zange', [[[-200, 200], [-320, 0], [-260, -200]], [[20, 290], [240, 150], [260, -100]]]],
      ['bogen', [[[0, 270], ...ring(0, -150, 260, 1.57), [0, 240]]]],
    ];
    for (const [k, st] of cases) for (let i = 0; i < 6; i++) { const d = read(s, ...st); expect(d?.kind, k).toBe(k); expect(d!.bad, k).toBeFalsy(); }
    // zwei Linien: jedes Schiff bekommt die nähere, egal in welcher Reihenfolge gezeichnet
    const A: Pt[] = [[-200, 200], [-320, 0], [-260, -200]], B: Pt[] = [[20, 290], [240, 150], [260, -100]];
    for (const d of [read(s, A, B)!, read(s, B, A)!]) { expect(d.path![0][0]).toBeLessThan(-150); expect(d.own!.at(-1)![0]).toBeGreaterThan(150); }
  });
  it('ohne Verbündeten gilt alles dem eigenen Schiff; leere Kreise und Sturm ohne Ziel sagen, warum nicht', () => {
    const s = world({}, false);
    expect(read(s, [[-200, 200], [-320, 0], [-260, -200]])!.kind).toBe('kurs'); expect(read(s, ring(0, -150, 200))!.kind).toBe('bogen');
    expect(read(s, [[-120, -230], [120, -190], [-120, -140], [120, -90]])).toMatchObject({ kind: 'sturm', bad: true }); expect(read(s, ring(800, 600, 90))!.bad).toBe(true);
    expect(read(s, [[600, 600]])).toBeNull(); expect(world().command(read(world(), ring(800, 600, 90))!)).toBe(false);
  });
  it('System antippen: jedes ist zu treffen, ausgefallene nicht', () => {
    const s = world(); for (const q of s.e.sys) q.parts.forEach((k, i) => { const p = s.world(s.e, (0.5 - k.v) * s.e.size, (k.u - 0.5) * s.e.size); expect(read(s, [p])).toMatchObject({ kind: 'system', sys: q.id, part: i }); });
    const q = s.e.sys.find((k) => k.id === 'antrieb')!, p = s.world(s.e, (0.5 - q.v) * s.e.size, (q.u - 0.5) * s.e.size); q.hp = 0; expect(read(s, [p])?.sys).not.toBe('antrieb');
  });
});

describe('Gezeichnete Befehle: Wirkung', () => {
  it('Angriffsbahn: die Prise fliegt die Linie ab, hält dort die Stellung und kehrt zum Dauerbefehl zurück', () => {
    const s = world({ foe: 'senkblei' }), L: Pt[] = [[-200, 200], [-420, 60], [-480, -200], [-380, -380]]; s.command(read(s, L)!); const a = s.ally!, left = L.slice(1).map(() => Infinity); expect(a.man!.kind).toBe('bahn');
    const keep = () => { s.e.x = 0; s.e.y = -150; s.e.vx = s.e.vy = 0; s.p.hull = s.p.hullMax; a.s.hull = a.s.hullMax; };
    for (let i = 0; i < 25 && a.man?.kind === 'bahn'; i++) run(s, 1, () => { keep(); L.slice(1).forEach(([x, y], k) => { left[k] = Math.min(left[k], Math.hypot(a.s.x - x, a.s.y - y)); }); });
    for (const d of left) expect(d, JSON.stringify(left)).toBeLessThan(75); expect(a.man!.kind).toBe('halten'); run(s, 16, keep); expect([a.man, a.order]).toEqual([null, 'ziel']);
  });
  it('Rammstoß: unterbricht Angriff und Sprung, kostet eigene Hülle, danach Pause', () => {
    const s = world(), a = s.ally!; expect(s.command(read(s, [[-260, 200], [-160, 0], [0, -150]])!)).toBe(true); s.mode = 'flucht'; s.jump = 0.2; const hp = s.e.hull + s.e.shield.reduce((x, y) => x + y, 0);
    for (let i = 0; i < 12 && !s.stats.rams; i++) run(s, 1, () => { s.p.hull = s.p.hullMax; if (s.mode === 'flucht') s.jump = Math.min(s.jump, 0.6); });
    expect([s.stats.rams, a.man]).toEqual([1, null]); expect(s.jump).toBe(0); expect(a.s.hull).toBeLessThan(a.s.hullMax); expect(s.e.hull + s.e.shield.reduce((x, y) => x + y, 0)).toBeLessThan(hp); expect(a.stunt).toBeGreaterThan(STUNT_CD - 3);
    expect(read(s, [[s.e.x - 300, s.e.y + 300], [s.e.x - 100, s.e.y + 90], [s.e.x, s.e.y]])).toMatchObject({ kind: 'ramme', bad: true });
  });
  it('Sturmangriff: mehr Schaden als sonst in derselben Zeit, zieht das Feuer auf sich', () => {
    const dealt = (go: boolean) => { let sum = 0; for (let k = 0; k < 4; k++) { const s = world({ foe: 'senkblei' }); s.setAllyOrder('flanke'); s.ally!.s.x = -260 + k * 20; s.ally!.s.y = -40; if (go) s.command({ kind: 'sturm', note: '' }); const was = s.stats.dealt; run(s, 7, () => { s.p.hull = s.p.hullMax; }); sum += s.stats.dealt - was; } return sum; };
    expect(dealt(true)).toBeGreaterThan(dealt(false) * 1.4);
  });
  it('eigener Kurs und Umkreisen: die Brücke fliegt, bis der linke Stick greift', () => {
    const s = world({ foe: 'senkblei' }), keep = () => { s.p.hull = s.p.hullMax; }, L: Pt[] = [[0, 300], [220, 200], [330, 20]]; s.command(read(s, L)!); expect(s.helm!.kind).toBe('kurs'); let near = Infinity;
    for (let i = 0; i < 20 && s.helm; i++) run(s, 1, () => { keep(); near = Math.min(near, Math.hypot(s.p.x - 330, s.p.y - 20)); }); expect(near).toBeLessThan(45); expect(s.helm).toBeNull();
    s.command(read(s, ring(s.e.x, s.e.y, 480, 0))!.kind === 'flanke' ? { kind: 'bogen', dir: 1, note: '' } : { kind: 'bogen', dir: 1, note: '' }); let turn = 0, was = Math.atan2(s.p.y - s.e.y, s.p.x - s.e.x);
    run(s, 14, () => { keep(); const b = Math.atan2(s.p.y - s.e.y, s.p.x - s.e.x); turn += Math.atan2(Math.sin(b - was), Math.cos(b - was)); was = b; }); expect(turn).toBeGreaterThan(0.9); expect(s.helm!.kind).toBe('bogen');
    s.update(1 / 60, { ...idle, mx: 1 } as never); expect(s.helm).toBeNull();
  });
  it('Schwerpunkt: das angetippte System leidet mehr als ohne', () => {
    const hurt = (f: boolean) => { let sum = 0; for (let k = 0; k < 4; k++) { const s = world(); s.ally!.s.x = -220 + 30 * k; if (f) s.command({ kind: 'system', sys: 'turmL', note: '' }); else s.setOrder('system'); s.e.shield = [0, 0, 0, 0]; const q = s.e.sys.find((z) => z.id === 'turmL')!; run(s, 12, () => { s.p.hull = s.p.hullMax; s.e.hull = s.e.hullMax; s.e.shield = [0, 0, 0, 0]; }); sum += 1 - q.hp / q.max; } return sum; };
    expect(hurt(true)).toBeGreaterThan(hurt(false));
  });
  it('Geleit jagen und Kiste bergen enden von selbst', () => {
    const s = world({ wing: 2, foe: 'senkblei' }); s.command({ kind: 'jagd', wings: s.wings.slice(), note: '' }); expect(s.ally!.man!.kind).toBe('jagd'); s.wings.forEach((w) => { w.hp = 0; }); run(s, 0.2); expect(s.ally!.man).toBeNull();
    const pod = { x: -320, y: 420, vx: 0, vy: 0, t: 25, max: 25, mate: null, crate: true }; s.pods.push(pod); const kits = s.kits; s.command({ kind: 'holen', pod, note: '' }); run(s, 20, () => { s.p.hull = s.p.hullMax; s.p.x = 300; s.p.y = 300; s.ally!.s.hull = s.ally!.s.hullMax; }); expect(s.kits).toBe(kits + 1); expect(s.ally!.man).toBeNull();
  });
});
