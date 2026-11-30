// Zwei Sticks: beide bleiben fest, wo der Daumen aufgesetzt hat – auch wenn er weit darüber hinaus zieht
import { describe, expect, it } from 'vitest';
import { ShooterGame } from '../src/minigames/shooter';
import { DEFAULT_LOADOUT } from '../src/minigames/loadout';

type S = { id: number; ox: number; oy: number; kx: number; ky: number };
type G = { resize(w: number, h: number): void; update(dt: number): void; pointerDown(id: number, x: number, y: number): void; pointerMove(id: number, x: number, y: number): void; joy: S | null; aim: S | null; ctrl: string; camMode: string };

describe('Sticks bleiben fest', () => {
  const game = () => {
    const g = new ShooterGame({ level: 1, seed: 4, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {} } } as never, 'pirate') as unknown as G;
    g.resize(390, 780);
    g.update(1 / 60);
    g.ctrl = 'zwei'; g.camMode = 'schiff';
    return g;
  };
  it('linker Stick: die Mitte wandert beim Ziehen nicht mit; weit darüber hinaus zählt voller Ausschlag', () => {
    const g = game();
    g.pointerDown(1, 120, 600);
    const { ox, oy } = g.joy!;
    g.pointerMove(1, 360, 200);
    expect(g.joy!.ox).toBe(ox);
    expect(g.joy!.oy).toBe(oy);
    expect(Math.hypot(g.joy!.kx, g.joy!.ky)).toBeCloseTo(1, 2);
  });
  it('linker Stick am Rand: die Mitte rückt so weit herein, dass der ganze Kreis erreichbar bleibt', () => {
    const g = game();
    g.pointerDown(1, 4, 776);
    expect(g.joy!.ox).toBeGreaterThan(60);
    expect(g.joy!.oy).toBeLessThan(700);
  });
});
