// Sticks: Größe, Deckkraft und Zonen einstellbar; ein neuer Finger übernimmt hängende Sticks; freie Sicht lässt unten Platz
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ShooterGame } from '../src/minigames/shooter';
import { DEFAULT_LOADOUT } from '../src/minigames/loadout';
import { STICK_DEFAULT, resetStickSettings, setStickSettings, stickSettings, validSticks } from '../src/minigames/stickSettings';

const DT = 1 / 60;
type G = {
  update(dt: number): void; resize(w: number, h: number): void; w: number; h: number; fireId: number | null; enemies: unknown[]; clusters: Map<unknown, unknown>;
  joy: { id: number; ox: number; oy: number } | null; aim: { id: number; ox: number; oy: number } | null; joyR: number; aimR: number; camMode: string;
  pointerDown(id: number, x: number, y: number): void; pointerMove(id: number, x: number, y: number): void; pointerUp(id: number): void;
};
let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
  resetStickSettings();
});
afterEach(() => { resetStickSettings(); delete (globalThis as { localStorage?: unknown }).localStorage; });

const game = (): G => {
  const g = new ShooterGame({ level: 1, seed: 2, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, controls: 'zwei', loadout: { ...DEFAULT_LOADOUT, wing: {} } } as never, 'pirate') as unknown as G;
  g.resize(390, 780);
  g.update(DT);
  g.enemies.length = 0; g.clusters.clear();
  return g;
};
/** rechten Stick um den Anteil k seines Radius nach oben auslenken; feuert er? */
const firesAt = (g: G, k: number): boolean => {
  const x = g.w * 0.72, y = g.h * 0.5;
  g.pointerDown(2, x, y);
  const a = g.aim!;
  g.pointerMove(2, a.ox, a.oy - g.aimR * k);
  g.update(DT);
  const on = g.fireId === 2;
  g.pointerUp(2);
  return on;
};

describe('Stick-Einstellungen', () => {
  it('Grenzen und Abstand zwischen Lenk- und Feuerzone', () => {
    expect(validSticks({})).toEqual(STICK_DEFAULT);
    const v = validSticks({ full: 0.8, fire: 0.75, size: 9, alpha: 0 });
    expect(v.fire - v.full).toBeGreaterThanOrEqual(0.1 - 1e-9);
    expect(v.size).toBe(1.4);
    expect(v.alpha).toBe(0.3);
  });

  it('werden gemerkt und wirken im Kampf: Größe und Feuerzone', () => {
    setStickSettings({ size: 1.3, fire: 0.96 });
    expect(JSON.parse(store.get('x4-sektorbau-sticks')!).size).toBe(1.3);
    const g = game();
    expect(g.aimR).toBeCloseTo(96 * 1.3);
    expect(g.joyR).toBeCloseTo(78 * 1.3);
    expect(firesAt(g, 0.93)).toBe(false);
    expect(firesAt(g, 0.99)).toBe(true);
    resetStickSettings();
    expect(firesAt(game(), 0.93)).toBe(true);
    expect(stickSettings()).toEqual(STICK_DEFAULT);
  });
});

describe('Sticks bleiben bedienbar', () => {
  it('ein neuer Finger übernimmt den linken Stick, auch wenn der alte nie losgelassen wurde', () => {
    const g = game();
    g.pointerDown(1, 80, g.h * 0.8);
    expect(g.joy?.id).toBe(1);
    // Loslassen von Finger 1 ging verloren – Finger 3 setzt neu auf
    g.pointerDown(3, 120, g.h * 0.7);
    expect(g.joy?.id).toBe(3);
  });

  it('freie Sicht: in der unteren Hälfte entstehen weiter die Sticks', () => {
    const g = game();
    g.camMode = 'frei';
    g.pointerDown(1, 80, g.h * 0.66);
    expect(g.joy?.id).toBe(1);
  });
});

describe('Sticks im Editor „Tasten und Sticks“', () => {
  type L = G & { layoutEdit(on: boolean): void; layoutItems: { id: string; a: [number, number] }[]; laySel: string | null; layPanel: { x: number; y: number; w: number; h: number }; layRows: { key: string }[] };
  it('beide Sticks wählbar; Regler stellen Größe und Feuerzone sofort ein, nicht verschiebbar', () => {
    const g = game() as L;
    g.layoutEdit(true);
    const ids = g.layoutItems.map((i) => i.id);
    expect(ids).toContain('stickL');
    expect(ids).toContain('stickR');
    // rechten Stick antippen
    const r = g.layoutItems.find((i) => i.id === 'stickR')!;
    g.pointerDown(1, r.a[0], r.a[1]);
    g.pointerMove(1, r.a[0] - 80, r.a[1] - 80);
    g.pointerUp(1);
    expect(g.laySel).toBe('stickR');
    expect(g.layoutItems.find((i) => i.id === 'stickR')!.a).toEqual(r.a);
    expect(g.layRows.map((q) => q.key)).toEqual(['size', 'alpha', 'full', 'fire']);
    // Feuerzone ganz nach rechts, Größe ganz nach links
    const p = g.layPanel, rowY = (k: number) => p.y + 57 + k * 34;
    g.pointerDown(2, p.x + p.w - 20, rowY(3)); g.pointerUp(2);
    expect(stickSettings().fire).toBeCloseTo(0.97, 2);
    const p2 = g.layPanel;
    g.pointerDown(3, p2.x + 60, p2.y + 57); g.pointerUp(3);
    expect(stickSettings().size).toBeCloseTo(0.7, 2);
    expect(g.aimR).toBeCloseTo(96 * 0.7, 1);
  });
});
