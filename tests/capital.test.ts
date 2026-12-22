// Großkampfschiffe als zerlegbare Ziele: Schildgeneratoren, Brücke, Antrieb, Hangar, Reaktor, Untergang
import { beforeEach, describe, expect, it } from 'vitest';
import { ShooterGame } from '../src/minigames/shooter';
import { coverHit, type Wreck } from '../src/minigames/cover';
import { CAPITALS, CORE_AT, CORE_K, REBOOT, segSeg, type CapState, type SysKind } from '../src/minigames/capital';

type E = { kind: string; x: number; y: number; r: number; ang: number; vx: number; vy: number; hp: number; max: number; sh: number; shMax: number; shielded?: boolean; parent?: E; sys?: SysKind; weapon?: string; cap?: CapState; cd: number; target?: string; launchT?: number };
type G = {
  update(dt: number): void; resize(w: number, h: number): void; enemies: E[]; reinforce: unknown[]; clusters: Map<number, unknown>; px: number; py: number; hull: number; shield: number; shieldMax: number; wave: number;
  spawnBoss(mini?: boolean, from?: number, carrier?: boolean): void; killEnemy(e: E, by: boolean): void; damageEnemy(e: E, d: number, bypass?: number): void;
  capDrive(e: E): number; capPace(e: E): number; spine(e: E): [number, number, number, number]; capSize(e: E): number;
  bullets: { x: number; y: number }[]; dying: unknown[]; mines: unknown[]; makeEnemy(k: string, x: number, y: number): E; choosing: unknown;
  capPanel(): { at(u: number, v: number): [number, number] } | null; pointerDown(id: number, x: number, y: number): void; sysMark: E | null; joy: unknown;
  pickTarget(x: number, y: number, range: number, order: string): E | null; r(): number;
};
const DT = 1 / 60;
const game = (side: string, level = 3, mini = false, carrier = false): { g: G; b: E; sys(k: SysKind): E[]; run(s: number): void } => {
  const g = new ShooterGame({ level, seed: 3, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false } as never, side as never) as unknown as G;
  g.resize(390, 780);
  for (let i = 0; i < 300 && !g.enemies.length; i++) g.update(DT);
  g.enemies.length = 0; g.reinforce.length = 0; g.clusters.clear();
  g.spawnBoss(mini, 0, carrier);
  const b = g.enemies.find((e) => e.kind === 'boss')!;
  // Geschütze schweigen, das eigene Schiff steht abseits
  for (const q of g.enemies) if (q.parent === b && !q.sys) q.cd = 1e9;
  const run = (s: number) => { for (let t = 0; t < s; t += DT) { g.hull = 100; g.shield = g.shieldMax; g.px = b.x + 2600; g.py = b.y; g.update(DT); } };
  return { g, b, sys: (k) => g.enemies.filter((e) => e.parent === b && e.sys === k), run };
};

describe('Großkampfschiffe: Schiffssysteme', () => {
  beforeEach(() => { try { globalThis.localStorage?.clear(); } catch { /* ohne Speicher */ } });

  it('jedes Schiff trägt die Systeme seines Bauplans an der richtigen Stelle', () => {
    for (const [side, mini, key] of [['xenon', false, 'xenon'], ['pirate', false, 'pirat-t'], ['pirate', true, 'pirat-f'], ['khaak', false, 'khaak-b'], ['khaak', true, 'khaak-z']] as const) {
      const { g, b } = game(side, 3, mini), def = CAPITALS[key], size = g.capSize(b);
      const have = g.enemies.filter((e) => e.parent === b && e.sys) as (E & { ox: number; oy: number })[];
      expect(b.cap!.key).toBe(key);
      expect(have.map((e) => e.sys).sort()).toEqual(def.sys.map((d) => d.kind).sort());
      for (const [i, d] of def.sys.entries()) { expect(have[i].ox).toBeCloseTo((d.x - 0.5) * size, 3); expect(have[i].oy).toBeCloseTo((d.y - 0.5) * size, 3); }
    }
  });

  it('Rumpf geschützt, bis der letzte Schildgenerator fällt – auch wenn noch alle Geschütze stehen', () => {
    const { g, b, sys, run } = game('xenon');
    run(0.1);
    const hp = b.hp;
    expect(b.shielded).toBe(true);
    g.damageEnemy(b, 500);
    expect(b.hp).toBe(hp);
    const [s1, s2] = sys('schild');
    g.killEnemy(s1, true); run(0.05);
    expect(b.shielded).toBe(true);
    // das gesprengte Teil reißt den Rumpf mit auf
    expect(b.hp).toBeLessThan(hp);
    g.killEnemy(s2, true); run(0.05);
    expect(b.shielded).toBe(false);
    expect(g.enemies.some((e) => e.parent === b && !e.sys)).toBe(true);
    const h1 = b.hp;
    g.damageEnemy(b, 50);
    expect(b.hp).toBeLessThan(h1);
  });

  it('Xenon: der Rechenkern startet einen Schildknoten einmal neu – ohne Rechenkern nicht', () => {
    for (const withCore of [true, false]) {
      const { g, b, sys, run } = game('xenon');
      if (!withCore) g.killEnemy(sys('bruecke')[0], true);
      for (const s of sys('schild')) g.killEnemy(s, true);
      run(REBOOT - 2);
      expect(b.shielded).toBe(false);
      run(3);
      expect(b.shielded).toBe(withCore);
      if (!withCore) continue;
      for (const s of sys('schild')) g.killEnemy(s, true);
      run(REBOOT + 3);
      expect(b.shielded).toBe(false);
    }
  });

  it('Antrieb: ein Triebwerk weniger bremst, ohne Triebwerke treibt das Schiff; ohne Brücke langsamerer Takt', () => {
    const { g, b, sys } = game('pirate');
    expect(g.capDrive(b)).toBe(1);
    const e = sys('antrieb');
    g.killEnemy(e[0], true);
    expect(g.capDrive(b)).toBeLessThan(1);
    expect(g.capDrive(b)).toBeGreaterThan(0.5);
    for (const q of e.slice(1)) g.killEnemy(q, true);
    expect(g.capDrive(b)).toBe(0);
    expect(g.capPace(b)).toBe(1);
    g.killEnemy(sys('bruecke')[0], true);
    expect(g.capPace(b)).toBeCloseTo(0.6);
  });

  it('Piratenträger: zerstörte Startbahn – es startet kein Jäger mehr', () => {
    const { g, b, sys, run } = game('pirate');
    b.launchT = 0.1; run(1);
    expect(g.enemies.some((e) => e.kind === 'jaeger')).toBe(true);
    g.enemies = g.enemies.filter((e) => e === b || e.parent === b);
    g.killEnemy(sys('hangar')[0], true);
    b.launchT = 0.1; run(12);
    expect(g.enemies.some((e) => e.kind === 'jaeger')).toBe(false);
  });

  it('unter einem Drittel Rumpf liegt der Reaktor offen: Treffer dort zählen doppelt und vernichten das Schiff', () => {
    const { g, b, sys, run } = game('xenon');
    for (const s of sys('schild')) g.killEnemy(s, true);
    expect(sys('kern').length).toBe(0);
    b.hp = b.max * (CORE_AT - 0.02);
    run(0.05);
    const k = sys('kern')[0];
    expect(k).toBeTruthy();
    const h0 = b.hp;
    g.damageEnemy(k, 10, 1);
    expect(h0 - b.hp).toBeCloseTo(10 * CORE_K, 3);
    g.damageEnemy(k, b.max, 1);
    expect(g.enemies.includes(b)).toBe(false);
    expect(g.enemies.some((e) => e.parent === b)).toBe(false);
    expect(g.dying.length).toBe(1);
  });

  it('Geschosse treffen erst die Teile, dann den Rumpf am Rückgrat', () => {
    const { g, b, sys, run } = game('xenon');
    for (const s of sys('schild')) g.killEnemy(s, true);
    run(0.05);
    const [x0, y0, x1, y1] = g.spine(b), mx = x0 + (x1 - x0) * 0.3, my = y0 + (y1 - y0) * 0.3, l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l, ny = (x1 - x0) / l;
    const shot = (ox: number, oy: number) => { g.bullets.length = 0; g.bullets.push({ x: ox + nx * 30, y: oy + ny * 30, vx: -nx * 3000, vy: -ny * 3000, dmg: 5, from: 'p', life: 1, color: '#fff', w: 1, pierce: 0 } as never); g.update(DT); };
    let hp = b.hp + b.sh;
    shot(mx, my);
    expect(b.hp + b.sh).toBeLessThan(hp);
    // weit neben dem Rückgrat, aber über dem Rumpf: kein Rumpftreffer
    hp = b.hp + b.sh;
    shot(mx + nx * 90, my + ny * 90);
    expect(b.hp + b.sh).toBe(hp);
    // auf die Brücke gezielt: die Brücke nimmt den Schaden
    const br = sys('bruecke')[0], h = br.hp + br.sh;
    shot(br.x, br.y);
    expect(br.hp + br.sh).toBeLessThan(h);
    expect(b.hp + b.sh).toBe(hp);
  });

  it('Schwerpunkt: Antippen auf dem Schiffsriss, Türme nehmen ihn zuerst, danach folgt das nächste gleiche System', () => {
    const { g, b, sys, run } = game('xenon');
    for (let i = 0; i < 5; i++) { g.px = b.x + 900; g.py = b.y; g.update(DT); }
    const P = g.capPanel()!;
    expect(P).toBeTruthy();
    const d = CAPITALS.xenon.sys[0];
    g.pointerDown(5, ...P.at(d.x, d.y));
    const [s1, s2] = sys('schild');
    expect(g.sysMark).toBe(s1);
    expect(g.joy).toBeFalsy();
    expect(g.pickTarget(g.px, g.py, 5000, 'alle')).toBe(s1);
    // der Befehl „zuerst S-Schiffe“ bleibt stehen
    expect(g.pickTarget(g.px, g.py, 5000, 'S')).not.toBe(s1);
    g.killEnemy(s1, true);
    expect(g.sysMark).toBe(s2);
    g.killEnemy(s2, true);
    expect(g.sysMark).toBeNull();
    // offener Reaktor: der Schwerpunkt springt dorthin
    b.hp = b.max * 0.3; run(0.05);
    expect(g.sysMark).toBe(sys('kern')[0]);
  });

  it('Untergang: die Druckwelle reißt nahe Jäger mit, kostet dich höchstens Schild', () => {
    const { g, b, sys } = game('xenon');
    for (const s of sys('schild')) g.killEnemy(s, true);
    const near = g.makeEnemy('n', b.x + 60, b.y), far = g.makeEnemy('n', b.x + 6000, b.y);
    g.enemies.push(near, far);
    g.px = b.x + 300; g.py = b.y; g.hull = 100;
    g.killEnemy(b, true);
    let low = 100;
    for (let i = 0; i < 60 * 8 && g.dying.length; i++) { near.x = b.x + 60; near.y = b.y; near.cd = far.cd = 9; g.px = b.x + 300; g.py = b.y; g.shield = g.shieldMax; g.update(DT); low = Math.min(low, g.hull); }
    expect(g.dying.length).toBe(0);
    expect(g.enemies.includes(near)).toBe(false);
    expect(g.enemies.includes(far)).toBe(true);
    expect(low).toBe(100);
    expect(g.shield).toBeLessThan(g.shieldMax);
  });

  it('Bruchstücke bleiben als echte Wracks: halten Schüsse auf, treiben langsam und verschwinden nicht', () => {
    const { g, b, sys, run } = game('xenon');
    const G = g as unknown as { cover: Wreck[] };
    g.wave = 0; g.reinforce.push({ t: 1e9, kinds: ['n'], from: 0 });
    const n0 = G.cover.length;
    for (const s of sys('schild')) g.killEnemy(s, true);
    g.killEnemy(b, true);
    run(7);
    const parts = G.cover.slice(n0);
    expect(parts.length).toBeGreaterThanOrEqual(2);
    expect(parts.length).toBeLessThanOrEqual(4);
    for (const w of parts) {
      expect(w.piece).toBeTruthy();
      expect(w.ghost).toBe(false);
      expect(coverHit([w], w.x - 2000, w.y, w.x + 2000, w.y)).not.toBeNull();
    }
    run(60);
    expect(G.cover.length).toBe(n0 + parts.length);
    for (const w of parts) expect(Math.hypot(w.piece!.vx, w.piece!.vy)).toBeLessThan(12);
  });

  it('ein Bruchstück wird erst fest, wenn dein Schiff nicht mehr darin steckt', () => {
    const { g, b, sys } = game('xenon');
    const G = g as unknown as { cover: Wreck[] };
    g.wave = 0; g.reinforce.push({ t: 1e9, kinds: ['n'], from: 0 });
    for (const s of sys('schild')) g.killEnemy(s, true);
    g.killEnemy(b, true);
    while (g.dying.length) { g.px = b.x + 2600; g.py = b.y; g.hull = 100; g.update(DT); }
    const w = G.cover.at(-1)!;
    for (let i = 0; i < 120; i++) { g.px = w.x; g.py = w.y; g.hull = 100; g.update(DT); }
    expect(w.ghost).toBe(true);
    for (let i = 0; i < 5; i++) { g.px = w.x + w.size * 2; g.py = w.y; g.hull = 100; g.update(DT); }
    expect(w.ghost).toBe(false);
  });

  it('Streckenabstand: Kreuzung 0, sonst kürzester Weg', () => {
    expect(segSeg(0, 0, 10, 0, 5, -5, 5, 5)).toBe(0);
    expect(segSeg(0, 0, 10, 0, 0, 3, 10, 3)).toBeCloseTo(3);
    expect(segSeg(0, 0, 10, 0, 13, 4, 20, 4)).toBeCloseTo(5);
  });
});
