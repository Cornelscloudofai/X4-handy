import { describe, expect, it } from 'vitest';
import { DuelSim, type DInput } from '../src/minigames/duelSim';
import { START } from '../src/minigames/duelGear';
import { NO_PAST } from '../src/minigames/duelMemory';
import { wingSetup, FOE_IDS, type Setup } from '../src/minigames/duelFoe';
import { BRIDGE, BRIDGE_CD } from '../src/minigames/duelBridge';
import { readOrder } from '../src/minigames/duelOrders';
import type { PrizeId } from '../src/minigames/duelFleet';
import { bot } from './duelBot';

const idle: DInput = { mx: 0, my: 0, aim: null, charge: false };
const make = (id: PrizeId = 'richtmass', q: Setup = {}): DuelSim => {
  const s = new DuelSim(3, 5, NO_PAST, START.dragon, { foe: 'senkblei', ally: { id, hull: 1, xp: 0 }, ...q });
  for (let i = 0; i < 3600 && !s.open; i++) { if (s.ask) s.answer(0); s.update(1 / 60, idle); }
  s.cover = []; s.p.x = 60; s.p.y = 330; s.p.ang = -1.57; s.e.x = 0; s.e.y = -200; s.e.ang = 0; s.ally!.s.x = -110; s.ally!.s.y = 330; s.ally!.s.ang = -1.57; s.events.length = 0; return s;
};
const run = (s: DuelSim, secs: number, inp: Partial<DInput> = {}, each: () => void = () => {}): void => { for (let i = 0; i < secs * 60; i++) { each(); if (s.ask) s.answer(s.ask.opts.length - 1); s.update(1 / 60, { ...idle, ...inp }); } };
/** Testspieler, der das Schiff steuert, auf dessen Brücke er steht */
const view = (s: DuelSim): DuelSim => new Proxy(s, { get: (t, k) => { if (k === 'p') return t.flag; const v = Reflect.get(t, k, t) as unknown; return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(t) : v; } });

describe('Brückenwechsel', () => {
  it('Steuer, Bug und Salve gehören der Prise, das eigene Schiff hält sich daneben und feuert keine Salven', () => {
    const s = make(), a = s.ally!; expect(s.flag).toBe(s.p); expect(s.switchBridge()).toBe(true); expect(s.flag).toBe(a.s); expect(s.switchBridge()).toBe(false);
    const x = a.s.x; run(s, 2, { mx: -1 }, () => { s.p.hull = s.p.hullMax; }); expect(a.s.x).toBeLessThan(x - 40); expect(Math.hypot(s.p.x - a.s.x, s.p.y - a.s.y)).toBeLessThan(420);
    s.bolts = []; s.events.length = 0; run(s, 2.4, { charge: true, aim: Math.atan2(s.e.y - a.s.y, s.e.x - a.s.x) }); expect(s.charge).toBe(1); run(s, 0.8);
    const shots = s.events.filter((e) => e.t === 'shot'); expect(shots.filter((e) => e.t === 'shot' && e.who === 'a' && e.kind === 'speer')).toHaveLength(4); expect(shots.some((e) => e.t === 'shot' && e.who === 'p' && e.kind === 'salve')).toBe(false); expect(s.reload).toBeGreaterThan(1);
    run(s, BRIDGE_CD, {}, () => { s.p.hull = s.p.hullMax; a.s.hull = a.s.hullMax; }); expect(s.switchBridge()).toBe(true); expect(s.flag).toBe(s.p);
  });
  it('voll geladen trifft die Prise härter als von allein', () => {
    const power = (k: number) => { const s = make(); s.switchBridge(); s.reload = 0; s.slow = 0; run(s, BRIDGE.richtmass.charge * k, { charge: true, aim: -1.4 }); run(s, 0.05); return s.ally!.power; };
    expect(power(0.5)).toBeGreaterThan(0.8); expect(power(1.1)).toBeCloseTo(2.6, 1);
  });
  it('Ausweichstoß und Griff je Prise; die Tasten des eigenen Schiffs bleiben dort', () => {
    for (const id of ['rate', 'richtmass', 'senkblei'] as const) {
      const s = make(id), a = s.ally!; s.switchBridge(); if (id === 'senkblei') { a.s.ang = 0; run(s, 2.5, {}, () => { a.s.ang = 0; a.s.hull = a.s.hullMax; }); }
      const mis = s.mis.left; expect(s.launch('missile')).toBe(false); expect(s.mis.left).toBe(mis); expect(s.canBoard).toBe(false);
      const v = Math.hypot(a.s.vx, a.s.vy); expect(s.dodge(-1, 0)).toBe(true); expect(Math.hypot(a.s.vx, a.s.vy)).toBeGreaterThan(v + 30); expect(s.dodgeCd).toBeGreaterThan(3); expect(s.dodge(1, 0)).toBe(false);
      const n = [s.fish.length, s.bolts.length]; expect(s.special(), id).toBe(true); expect(s.special()).toBe(false); expect(a.trick).toBe(BRIDGE[id].trick.cd);
      if (id === 'rate') expect(s.fish.length).toBe(n[0] + 5); if (id === 'richtmass') expect(s.survey).toBe(8); if (id === 'senkblei') expect(s.bolts.length).toBeGreaterThan(n[1] + 3);
    }
  });
  it('eigenes Schiff zerstört: Besatzung geht hinüber, es geht auf der Prise weiter; erst wenn beide weg sind, ist es verloren', () => {
    for (const first of [true, false]) {
      const s = make(), a = s.ally!; if (first) s.switchBridge(); s.p.hull = 1; s.p.shield = [0, 0, 0, 0]; (s as unknown as { hurt(...q: unknown[]): void }).hurt(s.p, s.p.x, s.p.y, 500, 'torpedo');
      expect([s.wreck, s.outcome, s.bridge, s.flag === a.s]).toEqual([true, null, 'a', true]); expect(s.events.some((e) => e.t === 'abandon')).toBe(true); expect(s.switchBridge()).toBe(false);
      run(s, 12, {}, () => { a.s.hull = a.s.hullMax; }); expect(s.outcome).toBeNull(); expect(s.prey).toBe(a.s); expect(s.p.hull).toBe(0);
      a.s.hull = 0; run(s, 0.1); expect([s.outcome, s.allyLost]).toEqual(['verloren', true]);
    }
  });
  it('gewonnen auf der Prise: das eigene Schiff kommt ins Schlepp und kann weiter jagen', () => {
    const s = make(); s.p.hull = 0; (s as unknown as { kill(q: unknown): void }).kill(s.p); (s as unknown as { kill(q: unknown): void }).kill(s.e); expect(s.outcome).toBe('zerstoert'); expect(s.carry.hull).toBe(0.12); expect(Object.values(s.carry.sys).every((v) => v === 0.3)).toBe(true);
  });
  it('ohne eigene Prise bleibt es wie bisher; stirbt die Prise unter einem, steht man wieder auf der eigenen Brücke', () => {
    const kill = (q: DuelSim) => (q as unknown as { kill(k: unknown): void }).kill(q.p), n = new DuelSim(3, 5, NO_PAST, START.dragon, { foe: 'xenon' }); expect(n.switchBridge()).toBe(false); kill(n); expect([n.wreck, n.outcome]).toEqual([false, 'verloren']);
    const l = make(); l.ally!.loan = true; expect(l.canSwitch).toBe(false); kill(l); expect(l.outcome).toBe('verloren');
    const s = make(); s.switchBridge(); s.ally!.s.hull = 0; run(s, 0.1); expect([s.bridge, s.flag === s.p, s.outcome, s.pods.length]).toEqual(['p', true, null, 1]);
  });
  it('Linie von Schiff zu Schiff wechselt, auf der Prise lenken Striche das eigene Schiff', () => {
    const s = make(), a = s.ally!, st = (p: [number, number][]) => { const w: [number, number][] = []; for (let i = 1; i < p.length; i++) for (let k = 0; k <= 12; k++) w.push([p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * k) / 12, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * k) / 12]); return [{ w, s: w }]; }, there: [number, number][] = [[s.p.x, s.p.y], [a.s.x, a.s.y]];
    expect(readOrder(st(there), s, 1)).toMatchObject({ kind: 'bruecke' }); expect(s.command(readOrder(st(there), s, 1)!)).toBe(true); expect(s.bridge).toBe('a'); expect(readOrder(st(there.slice().reverse()), s, 1)).toMatchObject({ kind: 'bruecke', bad: true });
    const d = readOrder(st([[250, 250], [330, 100], [300, -60]]), s, 1)!; expect(d.kind).toBe('kurs'); s.command(d); expect(s.helm!.kind).toBe('kurs'); expect(a.man).toBeNull(); run(s, 1, { mx: 1 }); expect(s.helm).not.toBeNull();
    expect(readOrder(st([[a.s.x, a.s.y], [-300, 100], [-260, -100]]), s, 1)!.kind).toBe('bahn');
  });
  it('ganze Gefechte mit Wechseln laufen ohne Fehler zu Ende, gegen jeden Gegner', () => {
    let wrecks = 0; for (const foe of FOE_IDS) for (let g = 0; g < 4; g++) {
      const s = new DuelSim(4, 20 + g * 9, NO_PAST, START.dragon, { foe, ...wingSetup(g % 2 ? 9 : 0, foe), ally: { id: (['rate', 'richtmass', 'senkblei'] as const)[g % 3], hull: 0.8, xp: 0 } }), b = bot(20 + g, 0.6), v = view(s);
      for (let i = 0; i < (s.vast ? 700 : 400) * 60 && !s.done; i++) { if (i % 900 === 899) s.switchBridge(); if (s.bridge === 'a' && i % 200 === 0) s.special(); s.update(1 / 60, b(v)); s.events.length = 0; for (const q of [s.p, s.e, s.flag]) if (![q.x, q.y, q.ang, q.hull].every(Number.isFinite)) throw new Error(`${foe} ${g} ${i}`); }
      expect(s.outcome, `${foe} ${g}`).toBeTruthy(); if (s.wreck) wrecks++;
    }
    expect(wrecks).toBeGreaterThan(0);
  }, 60000);
});
