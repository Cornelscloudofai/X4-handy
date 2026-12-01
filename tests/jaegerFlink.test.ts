// S-Jäger flink seitwärts; Zielhaltung: Bug bleibt auf dem Ziel, rechts feuert eine Fadenkreuz-Taste
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ShooterGame } from '../src/minigames/shooter';
import { DEFAULT_LOADOUT, type ShipId } from '../src/minigames/loadout';

const DT = 1 / 60;
type E = { x: number; y: number; vx: number; vy: number; hp: number; max: number; sh: number; shMax: number; r: number };
type G = {
  update(dt: number): void; resize(w: number, h: number): void; px: number; py: number; pvx: number; pvy: number; aimA: number; hull: number; shield: number;
  w: number; h: number; enemies: E[]; clusters: Map<unknown, unknown>; cover: unknown[]; rocks: unknown[]; fireId: number | null; bullets: { src?: string }[];
  joy: { id: number; ox: number; oy: number; kx: number; ky: number } | null; hold: E | null; holdPad: unknown; btnHold: [number, number, number];
  lock: { e: E; ok: boolean } | null; makeEnemy(k: string, x: number, y: number): E; pointerDown(id: number, x: number, y: number): void; pointerUp(id: number): void;
};
let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
});
afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

const game = (ship: ShipId): G => {
  const g = new ShooterGame({ level: 1, seed: 2, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, controls: 'zwei', loadout: { ...DEFAULT_LOADOUT, wing: {}, ship } } as never, 'pirate') as unknown as G;
  g.resize(390, 780);
  g.update(DT);
  g.enemies.length = 0; g.clusters.clear(); g.cover.length = 0; g.rocks.length = 0;
  return g;
};
/** Endtempo bei vollem Stick in Richtung (kx, ky) aus Sicht des Schiffs, Bug fest nach oben */
const topSpeed = (ship: ShipId, kx: number, ky: number): number => {
  const g = game(ship);
  for (let i = 0; i < 60 * 6; i++) { g.enemies.length = 0; g.aimA = -Math.PI / 2; g.px = g.py = 2000; g.joy = { id: 1, ox: 100, oy: 600, kx, ky }; g.update(DT); g.hull = g.shield = 100; }
  return Math.hypot(g.pvx, g.pvy);
};

describe('Steuerdüsen je Klasse', () => {
  it('Jäger gleiten fast mit vollem Tempo seitwärts, der Zerstörer nur träge', () => {
    const s = topSpeed('mamba', 1, 0) / topSpeed('mamba', 0, -1), l = topSpeed('klapperschlange', 1, 0) / topSpeed('klapperschlange', 0, -1);
    expect(s).toBeGreaterThan(0.6);
    expect(s).toBeLessThan(0.8);
    expect(l).toBeLessThan(0.3);
  });
});

describe('Zielhaltung', () => {
  const setup = () => {
    const g = game('mamba');
    const e = g.makeEnemy('kanone', g.px, g.py - 300);
    e.hp = e.max = 1e6; e.sh = e.shMax = 0;
    g.enemies.push(e);
    g.aimA = -Math.PI / 2;
    for (let i = 0; i < 5; i++) { e.x = g.px; e.y = g.py - 300; e.vx = e.vy = 0; g.update(DT); }
    return { g, e };
  };

  it('ohne grün erfasstes Ziel hält sie nichts', () => {
    const g = game('mamba');
    const [x, y] = g.btnHold;
    g.pointerDown(3, x, y); g.pointerUp(3);
    expect(g.hold).toBe(null);
  });

  it('Bug bleibt beim Seitwärtsflug auf dem Ziel, die Fadenkreuz-Taste feuert, nochmal tippen löst', () => {
    const { g, e } = setup();
    expect(g.lock?.ok).toBe(true);
    const [x, y] = g.btnHold;
    g.pointerDown(3, x, y); g.pointerUp(3);
    expect(g.hold).toBe(e);
    // seitwärts fliegen (linker Stick nach rechts), rechts den Finger auflegen
    g.pointerDown(4, g.w * 0.72, g.h * 0.5);
    expect(g.fireId).toBe(4);
    let shots = 0, worst = 0;
    for (let i = 0; i < 60 * 3; i++) {
      e.vx = e.vy = 0; g.hull = g.shield = 100; e.hp = 1e6;
      g.joy = { id: 1, ox: 100, oy: 600, kx: 1, ky: 0 };
      const n0 = new Set(g.bullets);
      g.update(DT);
      shots += g.bullets.filter((b) => !n0.has(b) && b.src === 'gun').length;
      if (i > 30) worst = Math.max(worst, Math.abs(Math.atan2(Math.sin(Math.atan2(e.y - g.py, e.x - g.px) - g.aimA), Math.cos(Math.atan2(e.y - g.py, e.x - g.px) - g.aimA))));
    }
    expect(Math.hypot(g.pvx, g.pvy)).toBeGreaterThan(50);
    expect(worst).toBeLessThan(0.12);
    expect(shots).toBeGreaterThan(3);
    g.pointerUp(4);
    expect(g.fireId).toBe(null);
    g.pointerDown(3, x, y); g.pointerUp(3);
    expect(g.hold).toBe(null);
  });

  it('endet, wenn das Ziel zerstört ist', () => {
    const { g, e } = setup();
    const [x, y] = g.btnHold;
    g.pointerDown(3, x, y); g.pointerUp(3);
    g.enemies.splice(g.enemies.indexOf(e), 1);
    g.update(DT);
    expect(g.hold).toBe(null);
  });
});
