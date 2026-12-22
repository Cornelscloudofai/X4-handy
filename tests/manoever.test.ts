// Gezeichnete Staffelmanöver im Kampf: Befehlsmodus, Deutung der Striche, Flug und Wirkung
import { beforeEach, describe, expect, it } from 'vitest';
import { ShooterGame } from '../src/minigames/shooter';
import { DEFAULT_LOADOUT } from '../src/minigames/loadout';
import { CMD_SLOW, STURM_CD } from '../src/minigames/gestures';

type E = { kind: string; x: number; y: number; vx: number; vy: number; hp: number; max: number; sh: number; r: number; cd: number };
type W = { id: number; state: string; x: number; y: number; a: number; tgt: E | null; hp: number };
type M = { kind: string; go: boolean; set: E[]; paths: unknown[]; at: Map<number, { p: number; done: boolean }> };
type G = {
  update(dt: number): void; resize(w: number, h: number): void; pointerDown(id: number, x: number, y: number): void; pointerMove(id: number, x: number, y: number): void; pointerUp(id: number): void;
  wings: W[]; enemies: E[]; reinforce: unknown[]; clusters: Map<unknown, unknown>; px: number; py: number; pvx: number; pvy: number; hull: number; shield: number; time: number; wave: number;
  ws(x: number, y: number): [number, number]; cmd: unknown; man: M | null; orders: { w: string }; wingFocus: E | null; sturmCd: number; cmdSlow: number;
  orderBtns: [string, number, number, number][]; makeEnemy(k: string, x: number, y: number): E; setWingOrder(o: string): void; eMissiles: { x: number; y: number }[]; bullets: { src?: string }[];
};
const DT = 1 / 60;
const game = (n = 4): { g: G; run(s: number, keep?: boolean): void; foe(dx: number, dy: number, kind?: string): E } => {
  const g = new ShooterGame({ level: 1, seed: 5, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, ship: 'dragon', wing: { jaguar: n } } } as never, 'pirate') as unknown as G;
  g.resize(390, 780);
  for (let i = 0; i < 300 && g.wave < 0; i++) g.update(DT);
  g.enemies.length = 0; g.reinforce.length = 0; g.reinforce.push({ t: 1e9, kinds: ['jaeger'], from: 0 }); g.clusters.clear();
  const x = g.px, y = g.py;
  const run = (s: number) => { for (let t = 0; t < s; t += DT) { g.px = x; g.py = y; g.pvx = g.pvy = 0; g.hull = 100; g.shield = 100; for (const w of g.wings) w.hp = 100; g.update(DT); } };
  // zähes, stillstehendes Ziel
  const foe = (dx: number, dy: number, kind = 'kanone') => { const e = g.makeEnemy(kind, g.px + dx, g.py + dy); e.hp = e.max = 1e5; e.cd = 1e9; Object.defineProperty(e, 'vx', { get: () => 0, set: () => {} }); Object.defineProperty(e, 'vy', { get: () => 0, set: () => {} }); g.enemies.push(e); return e; };
  g.setWingOrder('schutz');
  return { g, run, foe };
};
/** Befehlsmodus öffnen: Knopf antippen */
const open = (g: G) => { const b = g.orderBtns.find(([k]) => k === 'w')!; g.pointerDown(1, b[1], b[2]); g.pointerUp(1); };
/** Strich in Weltpunkten relativ zu dir */
const draw = (g: G, id: number, pts: [number, number][]) => {
  pts.forEach(([dx, dy], i) => { const [x, y] = g.ws(g.px + dx, g.py + dy); if (i) g.pointerMove(id, x, y); else g.pointerDown(id, x, y); });
};
const line = (a: [number, number], b: [number, number], n = 20): [number, number][] => Array.from({ length: n + 1 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
const circle = (cx: number, cy: number, r: number): [number, number][] => Array.from({ length: 30 }, (_, k) => [cx + Math.cos((k / 29) * 6.3) * r, cy + Math.sin((k / 29) * 6.3) * r]);

describe('Staffelmanöver zeichnen', () => {
  beforeEach(() => { try { globalThis.localStorage?.clear(); } catch { /* ohne Speicher */ } });

  it('Antippen öffnet den Befehlsmodus mit Zeitlupe, nochmal schließt ihn; der Vorrat füllt sich wieder', () => {
    const { g } = game();
    open(g);
    expect(g.cmd).toBeTruthy();
    const t0 = g.time;
    for (let i = 0; i < 60; i++) g.update(DT);
    expect(g.time - t0).toBeLessThan(0.3);
    expect(g.cmdSlow).toBeLessThan(CMD_SLOW - 0.9);
    open(g);
    expect(g.cmd).toBeNull();
    for (let i = 0; i < 600; i++) g.update(DT);
    expect(g.cmdSlow).toBeCloseTo(CMD_SLOW);
  });

  it('kurz wischen gibt weiter den Dauerbefehl, weit ziehen zeichnet sofort', () => {
    const { g } = game(), b = g.orderBtns.find(([k]) => k === 'w')!;
    g.pointerDown(1, b[1], b[2]); g.pointerMove(1, b[1], b[2] - 45); g.pointerUp(1);
    expect(g.orders.w).toBe('angriff');
    expect(g.cmd).toBeNull();
    g.pointerDown(1, b[1], b[2]);
    for (let k = 1; k <= 20; k++) g.pointerMove(1, b[1] + k * 12, b[2] - k * 6);
    expect(g.cmd).toBeTruthy();
    g.pointerUp(1);
    for (let i = 0; i < 60; i++) g.update(DT);
    expect(g.man?.kind).toBe('bahn');
  });

  it('Linie: die Staffel fliegt die Bahn ab, trifft was daneben liegt und kämpft danach weiter wie vorher', () => {
    const { g, run, foe } = game();
    const e = foe(150, -420);
    open(g); draw(g, 2, line([-60, -80], [80, -900])); g.pointerUp(2);
    run(0.9);
    expect(g.cmd).toBeNull();
    expect(g.man?.kind).toBe('bahn');
    let far = 0;
    for (let i = 0; i < 60 * 12 && g.man; i++) { run(DT); far = Math.max(far, ...g.wings.map((w) => g.py - w.y)); }
    expect(far).toBeGreaterThan(750);
    expect(e.hp + e.sh).toBeLessThan(e.max);
    expect(g.man).toBeNull();
    expect(g.orders.w).toBe('schutz');
  });

  it('zwei Linien: Zange – beide Hälften auf eigenen Bahnen', () => {
    const { g, run } = game();
    open(g);
    draw(g, 2, line([-100, -100], [-300, -700])); g.pointerUp(2);
    draw(g, 3, line([100, -100], [300, -700])); g.pointerUp(3);
    run(0.1);
    expect(g.man?.kind).toBe('zange');
    expect([...g.man!.at.values()].map((q) => q.p).sort()).toEqual([0, 0, 1, 1]);
  });

  it('Gegner umkreisen: erst rundum aufstellen, dann Zugriff auf alle im Kessel', () => {
    const { g, run, foe } = game();
    const a = foe(-60, -520), b = foe(80, -560), out = foe(700, 300);
    open(g); draw(g, 2, circle(10, -540, 200)); g.pointerUp(2);
    run(0.1);
    expect(g.man?.kind).toBe('kessel');
    expect(g.man!.set).toEqual(expect.arrayContaining([a, b]));
    expect(g.man!.set).not.toContain(out);
    for (let i = 0; i < 60 * 5 && !g.man!.go; i++) run(DT);
    expect(g.man!.go).toBe(true);
    // aus verschiedenen Richtungen: größte Lücke zwischen zwei Begleitern deutlich unter einem Halbkreis
    const ang = g.wings.map((w) => Math.atan2(w.y - (g.py - 540), w.x - (g.px + 10))).sort((p, q) => p - q), gap = Math.max(...ang.map((v, i) => (i ? v - ang[i - 1] : v + Math.PI * 2 - ang[ang.length - 1])));
    expect(gap).toBeLessThan(Math.PI * 0.95);
    run(2);
    expect(new Set(g.wings.map((w) => w.tgt)).size).toBe(2);
    expect(g.wings.every((w) => w.tgt === a || w.tgt === b)).toBe(true);
  });

  it('dich selbst umkreisen: Schutzring dicht um dein Schiff, bleibt bis zum nächsten Befehl', () => {
    const { g, run } = game();
    open(g); draw(g, 2, circle(0, 0, 160)); g.pointerUp(2);
    run(8);
    expect(g.man?.kind).toBe('ring');
    for (const w of g.wings) { const d = Math.hypot(w.x - g.px, w.y - g.py); expect(d).toBeGreaterThan(60); expect(d).toBeLessThan(330); }
    g.setWingOrder('angriff');
    expect(g.man).toBeNull();
  });

  it('Zickzack: Sturmangriff mit Abklingzeit; ohne Ziel passiert nichts', () => {
    const { g, run, foe } = game();
    const zz = (x: number, y: number): [number, number][] => [...line([x - 90, y - 60], [x + 90, y - 30]), ...line([x + 90, y - 30], [x - 90, y + 20]), ...line([x - 90, y + 20], [x + 90, y + 60])];
    open(g); draw(g, 2, zz(0, -500)); g.pointerUp(2); run(0.05);
    expect(g.man).toBeNull();
    expect(g.sturmCd).toBe(0);
    const e = foe(0, -500);
    open(g); draw(g, 2, zz(0, -500)); g.pointerUp(2); run(0.05);
    expect(g.man?.kind).toBe('sturm');
    expect(g.sturmCd).toBeGreaterThan(STURM_CD - 1);
    run(0.5);
    expect(g.wings.every((w) => w.tgt === e)).toBe(true);
    run(8);
    expect(g.man).toBeNull();
    open(g); draw(g, 2, zz(0, -500)); g.pointerUp(2); run(0.05);
    expect(g.man).toBeNull();
  });

  it('Linie zu dir: Rückruf; Gegner antippen: Ziel für alle', () => {
    const { g, run, foe } = game();
    const e = foe(-150, -450);
    open(g); draw(g, 2, [[-150, -450]]); g.pointerUp(2); run(0.05);
    expect(g.wingFocus).toBe(e);
    expect(g.orders.w).toBe('angriff');
    open(g); draw(g, 2, line([200, -500], [0, 0])); g.pointerUp(2); run(0.05);
    expect(g.orders.w).toBe('landen');
    expect(g.wingFocus).toBeNull();
  });
});
