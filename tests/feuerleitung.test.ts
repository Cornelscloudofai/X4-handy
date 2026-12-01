// Feuerleitung der Cobra: alle Türme auf dein Ziel, markiert (+20 %), Folgeziel derselben Art
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ShooterGame } from '../src/minigames/shooter';
import { DEFAULT_LOADOUT, SHIPS } from '../src/minigames/loadout';

const DT = 1 / 60;
type E = { kind: string; x: number; y: number; hp: number; sh: number; max: number; shMax: number; vx: number; vy: number; r: number };
type G = {
  update(dt: number): void; resize(w: number, h: number): void; px: number; py: number; pvx: number; pvy: number; aimA: number; hull: number; shield: number;
  enemies: E[]; clusters: Map<unknown, unknown>; cover: unknown[]; rocks: unknown[]; dashCd: number; flT: number; flE: E | null;
  lock: { e: E; x: number; y: number; ok: boolean; off: number } | null; pTur: { tgt?: unknown; cd: number }[];
  makeEnemy(k: string, x: number, y: number): E; doSpecial(): void; damageEnemy(e: E, dmg: number): void;
};
let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
});
afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

const game = (): G => {
  const g = new ShooterGame({ level: 1, seed: 4, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {}, ship: 'cobra', turret: 'puls', groups: ['puls', 'puls'] } } as never, 'pirate') as unknown as G;
  g.resize(390, 780);
  g.update(DT);
  g.enemies.length = 0; g.clusters.clear(); g.cover.length = 0; g.rocks.length = 0;
  return g;
};
const tough = (e: E) => { e.hp = e.max = 1e6; e.sh = e.shMax = 0; return e; };
const hold = (g: G, list: [E, number, number][]) => { g.aimA = -Math.PI / 2; g.pvx = g.pvy = 0; g.hull = g.shield = 100; for (const [e, x, y] of list) { e.x = g.px + x; e.y = g.py + y; e.vx = e.vy = 0; } };

describe('Feuerleitung (Cobra)', () => {
  it('ersetzt den Begleitjäger', () => {
    expect(SHIPS.cobra.special).toBe('feuerleitung');
  });

  it('alle Türme nehmen das erfasste Ziel – auch einen Jäger, an dem ein anderer näher vorbeifliegt', () => {
    const g = game();
    const j = tough(g.makeEnemy('jaeger', g.px + 200, g.py - 300)), near = tough(g.makeEnemy('jaeger', g.px - 60, g.py - 120));
    g.enemies.push(j, near);
    hold(g, [[j, 200, -300], [near, -60, -120]]);
    g.lock = { e: j, x: j.x, y: j.y, ok: true, off: 0 };
    g.dashCd = 0; g.doSpecial();
    expect(g.flE).toBe(j);
    let hitJ = 0, hitN = 0;
    for (let i = 0; i < 90; i++) {
      hold(g, [[j, 200, -300], [near, -60, -120]]);
      const a = j.hp, b = near.hp;
      g.update(DT);
      hitJ += a - j.hp; hitN += b - near.hp; j.hp = near.hp = 1e6;
    }
    expect(hitJ).toBeGreaterThan(0);
    expect(hitN).toBe(0);
    expect(g.pTur.every((t) => t.tgt === j)).toBe(true);
  });

  it('markiertes Ziel nimmt 20 % mehr Schaden', () => {
    const g = game();
    const a = tough(g.makeEnemy('kanone', g.px, g.py - 300)), b = tough(g.makeEnemy('kanone', g.px + 300, g.py - 300));
    g.enemies.push(a, b);
    g.lock = { e: a, x: a.x, y: a.y, ok: true, off: 0 };
    g.dashCd = 0; g.doSpecial();
    g.damageEnemy(a, 100); g.damageEnemy(b, 100);
    expect((1e6 - a.hp) / (1e6 - b.hp)).toBeCloseTo(1.2, 5);
  });

  it('fällt das Ziel, folgt das nächste derselben Art – nicht der nähere Jäger', () => {
    const g = game();
    const a = tough(g.makeEnemy('kanone', g.px, g.py - 300)), b = tough(g.makeEnemy('kanone', g.px + 320, g.py - 320)), j = tough(g.makeEnemy('jaeger', g.px + 40, g.py - 300));
    g.enemies.push(a, b, j);
    const pos: [E, number, number][] = [[a, 0, -300], [b, 320, -320], [j, 40, -300]];
    hold(g, pos);
    g.lock = { e: a, x: a.x, y: a.y, ok: true, off: 0 };
    g.dashCd = 0; g.doSpecial();
    expect(g.flE).toBe(a);
    g.enemies.splice(g.enemies.indexOf(a), 1);
    hold(g, pos); g.update(DT);
    expect(g.flE).toBe(b);
    // ohne weitere Kanonenboote: dieselbe Klasse fehlt, dann das nächstgelegene überhaupt
    g.enemies.splice(g.enemies.indexOf(b), 1);
    hold(g, pos); g.update(DT);
    expect(g.flE).toBe(j);
  });

  it('endet nach acht Sekunden', () => {
    const g = game();
    const a = tough(g.makeEnemy('kanone', g.px, g.py - 300));
    g.enemies.push(a);
    g.lock = { e: a, x: a.x, y: a.y, ok: true, off: 0 };
    g.dashCd = 0; g.doSpecial();
    for (let i = 0; i < 60 * 8 + 5; i++) { hold(g, [[a, 0, -300]]); g.update(DT); a.hp = 1e6; }
    expect(g.flT).toBe(0);
    expect(g.flE).toBe(null);
  });
});
