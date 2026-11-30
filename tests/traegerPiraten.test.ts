// Piratenträger: startet, solange er lebt, Jäger von seiner Startbahn – paarweise, mit Obergrenze für gleichzeitig
import { describe, expect, it } from 'vitest';
import { ShooterGame } from '../src/minigames/shooter';
import { DEFAULT_LOADOUT } from '../src/minigames/loadout';

type E = { kind: string; launchedBy?: E; hp: number };
type G = { resize(w: number, h: number): void; update(dt: number): void; enemies: E[]; reinforce: unknown[]; hull: number; shield: number; spawnBoss(mini: boolean, from: number, carrier: boolean, side: boolean): void; killEnemy(e: E, p: boolean): void };

describe('Piratenträger startet Jäger', () => {
  it('paarweise, höchstens 2 + Stufe eigene zugleich, insgesamt 4 + 2 × Stufe; fallen sie, kommen neue nach', () => {
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
    const g = new ShooterGame({ level: 3, seed: 2, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {}, ship: 'dragon' } } as never, 'pirate') as unknown as G;
    g.resize(390, 780);
    for (let i = 0; i < 60; i++) g.update(1 / 60);
    g.enemies = []; g.reinforce.length = 0;
    g.spawnBoss(false, 0, false, false);
    const b = g.enemies.find((e) => e.kind === 'boss')!;
    const own = () => g.enemies.filter((e) => e.launchedBy === b);
    // erstes Paar nach gut 6 s
    for (let i = 0; i < 60 * 8; i++) { g.update(1 / 60); g.hull = g.shield = 1e6; }
    expect(own().length).toBe(2);
    // eine Minute: nie mehr als 2 + Stufe eigene zugleich; die Türme des eigenen Schiffs holen welche herunter, es kommen
    // neue nach – insgesamt mehr als die früheren höchstens sechs
    let most = 0;
    for (let i = 0; i < 60 * 60; i++) { g.update(1 / 60); g.hull = g.shield = 1e6; most = Math.max(most, own().length); }
    expect(most).toBeLessThanOrEqual(5);
    expect((b as unknown as { launched: number }).launched).toBeGreaterThan(6);
    expect((b as unknown as { launched: number }).launched).toBeLessThanOrEqual(10);
  });
});
