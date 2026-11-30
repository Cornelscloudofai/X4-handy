// Dragon-Torpedo: Lenkflugkörper mit Zielerfassung per Halten der Spezialtaste
import { describe, expect, it } from 'vitest';
import { ShooterGame } from '../src/minigames/shooter';
import { DEFAULT_LOADOUT } from '../src/minigames/loadout';

type E = { kind: string; x: number; y: number; vx: number; vy: number; r: number; hp: number; max: number; sh: number };
type G = {
  update(dt: number): void; resize(w: number, h: number): void; pointerDown(id: number, x: number, y: number): void; pointerMove(id: number, x: number, y: number): void; pointerUp(id: number): void;
  enemies: E[]; missiles: { target: E | null; def: { name: string } }[]; px: number; py: number; aimA: number; zoom: number; camX: number; camY: number;
  dashCd: number; makeEnemy(k: string, x: number, y: number): E; btnDash: [number, number, number];
  torpAim: { on: boolean; pick: E | null; rx: number; ry: number } | null;
};
const DT = 1 / 60;
const game = (): G => {
  const g = new ShooterGame({ level: 1, seed: 7, mutator: null, mode: 'normal', fog: false, loadout: { ...DEFAULT_LOADOUT, ship: 'dragon', wing: {} } } as never, 'pirate') as unknown as G;
  g.resize(390, 780);
  for (let i = 0; i < 30; i++) g.update(DT);
  g.enemies = g.enemies.filter((e) => e.kind === 'cargo');
  return g;
};

describe('Dragon-Torpedo', () => {
  it('lenkt in ein seitlich stehendes Ziel und trifft mit hohem Schaden', () => {
    const g = game();
    g.aimA = -Math.PI / 2;
    const e = g.makeEnemy('kanone', g.px + 500, g.py - 200);
    e.vx = e.vy = 0;
    g.enemies.push(e);
    const hp0 = e.hp + e.sh;
    (g as unknown as { fireTorpedo(t: E | null): void }).fireTorpedo(e);
    expect(g.missiles.some((m) => m.def.name === 'Torpedo' && m.target === e)).toBe(true);
    for (let i = 0; i < 60 * 5 && g.missiles.length; i++) { e.x = g.px + 500; e.y = g.py - 200; e.vx = e.vy = 0; g.update(DT); }
    expect(g.enemies.includes(e) ? hp0 - (e.hp + e.sh) : hp0).toBeGreaterThan(hp0 * 0.5);
  });

  it('Taste halten: der Knüppel zeigt auf die Stelle, das Ziel rastet ein, Loslassen feuert darauf', () => {
    const g = game();
    g.aimA = -Math.PI / 2;
    const e = g.makeEnemy('jaeger', g.px - 350, g.py - 150);
    e.vx = e.vy = 0;
    g.enemies.push(e);
    const [bx, by] = g.btnDash;
    g.pointerDown(5, bx, by);
    // der Knüppel zeigt dorthin, wo der Kreis liegen soll (Richtung vom Schiff aus, Ausschlag = Entfernung): zum Ziel
    // links oben zeigen – das Ziel rastet im Fangradius ein
    const L = Math.hypot(350, 150);
    g.pointerMove(5, bx - (350 / L) * 40, by - (150 / L) * 40);
    for (let i = 0; i < 60 * 3 && g.torpAim?.pick !== e; i++) { e.x = g.px - 350; e.y = g.py - 150; e.vx = e.vy = 0; g.update(DT); }
    expect(g.torpAim?.on).toBe(true);
    expect(g.torpAim?.pick).toBe(e);
    g.pointerUp(5);
    expect(g.torpAim).toBeNull();
    expect(g.missiles.some((m) => m.def.name === 'Torpedo' && m.target === e)).toBe(true);
    expect(g.dashCd).toBeGreaterThan(0);
  });

  it('kurz tippen feuert sofort (aufs erfasste Ziel oder geradeaus)', () => {
    const g = game();
    const [bx, by] = g.btnDash;
    g.pointerDown(6, bx, by);
    g.pointerUp(6);
    expect(g.missiles.some((m) => m.def.name === 'Torpedo')).toBe(true);
  });
});

describe('Torpedo zielen: Lage statt Tempo', () => {
  it('gleicher Ausschlag landet immer an derselben Stelle (der Kreis wandert nicht weiter)', () => {
    const g = game();
    const [bx, by] = g.btnDash;
    g.pointerDown(5, bx, by);
    g.pointerMove(5, bx + 40, by);
    for (let i = 0; i < 60; i++) g.update(DT);
    const a = { x: g.torpAim!.rx - g.px, y: g.torpAim!.ry - g.py };
    for (let i = 0; i < 120; i++) g.update(DT);
    const b = { x: g.torpAim!.rx - g.px, y: g.torpAim!.ry - g.py };
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(5);
    // rechts vom Schiff
    expect(b.x).toBeGreaterThan(100);
    expect(Math.abs(b.y)).toBeLessThan(30);
  });
});

describe('Torpedo zielen: Zeitlupe', () => {
  it('drei Sekunden (echte Zeit) läuft das Spiel auf ein Viertel verlangsamt, danach wieder normal', () => {
    const g = game() as unknown as G & { time: number; torpSlow: number };
    const [bx, by] = g.btnDash;
    g.pointerDown(5, bx, by);
    g.pointerMove(5, bx + 40, by);
    g.update(DT);
    const t0 = g.time;
    for (let i = 0; i < 60; i++) g.update(DT);
    expect(g.time - t0).toBeCloseTo(0.25, 1);
    for (let i = 0; i < 60 * 3; i++) g.update(DT);
    const t1 = g.time;
    for (let i = 0; i < 60; i++) g.update(DT);
    expect(g.time - t1).toBeCloseTo(1, 1);
    g.pointerUp(5);
  });
});

describe('Torpedo zielen am rechten Rand', () => {
  it('nach rechts reicht der Platz bis zum Bildrand für vollen Ausschlag', () => {
    const g = game() as unknown as G & { w: number; torpAim: { kx: number; ky: number } | null };
    const [bx, by] = g.btnDash;
    g.pointerDown(5, bx, by);
    // bis kurz vor den rechten Rand ziehen
    g.pointerMove(5, g.w - 4, by);
    expect(g.torpAim!.kx).toBeGreaterThan(0.95);
    // nach links weiter wie bisher: 72 px für vollen Ausschlag
    g.pointerMove(5, bx - 36, by);
    expect(g.torpAim!.kx).toBeCloseTo(-0.5, 1);
    g.pointerUp(5);
  });
});
