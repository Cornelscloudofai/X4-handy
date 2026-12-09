// Einsatz „Ins Innere des Hives“: Schlauch-Geometrie, Aufbau, Wände, Flucht
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ShooterGame } from '../src/minigames/shooter';
import { DEFAULT_LOADOUT } from '../src/minigames/loadout';
import { MISSIONS } from '../src/minigames/missions';
import { rng } from '../src/minigames/common';
import { HIVE_CHAMBER, HIVE_CHOKE, gateClose, inTube, makeTube, tubeClamp, tubeCx, tubeHw, tubeHw0 } from '../src/minigames/hive';

const DT = 1 / 60;
type E = { x: number; y: number; hp: number; sh: number; max: number; nest?: boolean; hive?: unknown; plat?: unknown; parent?: unknown; sleep?: { guard: boolean } };
type G = {
  update(dt: number): void; resize(w: number, h: number): void; result(): { success: boolean } | null; px: number; py: number; pvx: number; pvy: number; hull: number; shield: number;
  enemies: E[]; rocks: { x: number; y: number }[]; bullets: { x: number; y: number; vx: number; vy: number; from: string }[]; tube: ReturnType<typeof makeTube>; hiveEsc: boolean; collapseY: number | null;
  wallHits: number; outcome: string | null; wave: number; killEnemy?: unknown; damageEnemy(e: E, d: number): void;
  unrest: number; speed: number; relics: { x: number; y: number; kind: string; got: boolean }[]; logShow: { text: string } | null; stir(v: number): void;
  nodes: { x: number; y: number; step: number; lit: boolean }[]; pocketOpen: boolean[]; spores: { x: number; y: number }[]; coreWeak: boolean; sideAt(y: number, s: -1 | 1): number;
};
let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
});
afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

const game = (seed = 3): G => {
  const g = new ShooterGame({ level: 1, seed, mutator: null, mode: 'normal', mission: 'hive', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {}, ship: 'mamba' } } as never, 'khaak') as unknown as G;
  g.resize(390, 780);
  for (let i = 0; i < 70; i++) g.update(DT);
  return g;
};

describe('Schlauch', () => {
  const t = makeTube(rng(5));
  it('durchgehend befahrbar: überall breit genug für einen Jäger, Engstellen schmal, Kammer weit', () => {
    for (let y = t.coreY; y <= t.entryY; y += 10) expect(tubeHw0(t, y)).toBeGreaterThan(120);
    for (const c of t.chokes) expect(tubeHw0(t, c)).toBeLessThan(HIVE_CHOKE + 20);
    expect(tubeHw0(t, t.coreY)).toBeCloseTo(HIVE_CHAMBER, 0);
    expect(tubeHw0(t, t.capY)).toBeLessThan(5);
    // Windungen bleiben im Feld
    for (let y = t.capY; y <= t.entryY; y += 50) { expect(tubeCx(t, y) - tubeHw0(t, y)).toBeGreaterThan(0); expect(tubeCx(t, y) + tubeHw0(t, y)).toBeLessThan(t.WW); }
  });

  it('Schließmuskel zieht sich im Takt zu und öffnet wieder', () => {
    const g0 = t.gates[0];
    const ks = Array.from({ length: 100 }, (_, i) => gateClose(g0, (i / 100) * g0.period));
    expect(Math.max(...ks)).toBe(1);
    expect(Math.min(...ks)).toBe(0);
    const closed = (i: number) => tubeHw(t, g0.y, (i / 100) * g0.period);
    expect(Math.min(...ks.map((_, i) => closed(i)))).toBeLessThan(tubeHw0(t, g0.y) * 0.2);
  });

  it('Einsturz: oberhalb der Front zu, darunter frei', () => {
    const y = (t.coreY + t.entryY) / 2;
    expect(tubeHw(t, y - 50, 0, y)).toBe(0);
    expect(tubeHw(t, y + 600, 0, y)).toBeCloseTo(tubeHw(t, y + 600, 0), 5);
  });

  it('Kollision drückt in den Schlauch zurück', () => {
    const y = (t.coreY + t.entryY) / 2, hw = (yy: number) => tubeHw0(t, yy);
    const c = tubeClamp(t, tubeCx(t, y) + 2000, y, 10, hw);
    expect(c.hit).toBe(1);
    expect(inTube(t, c.x, c.y, 9, hw)).toBe(true);
    // unten durch die Außenhülle nur, wenn offen (Flucht)
    expect(tubeClamp(t, tubeCx(t, t.entryY), t.entryY + 100, 10, hw).y).toBeLessThan(t.entryY);
    expect(tubeClamp(t, tubeCx(t, t.entryY), t.entryY + 100, 10, hw, true).y).toBe(t.entryY + 100);
  });
});

describe('Einsatz', () => {
  it('nur für Kha’ak und nur mit S-Jägern', () => {
    expect(MISSIONS.hive.sides).toEqual(['khaak']);
    expect(MISSIONS.hive.only).toBe('S');
  });

  it('Aufbau: Start an der Öffnung, Kern oben, Brutsäcke, Wandtürme und Kristallsperren', () => {
    const g = game();
    const t = g.tube;
    expect(g.py).toBeGreaterThan(t.entryY - 400);
    expect(g.enemies.find((e) => e.nest)!.y).toBeCloseTo(t.coreY, 0);
    expect(g.enemies.filter((e) => e.hive).length).toBe(t.sacs.length);
    expect(g.enemies.filter((e) => e.plat).length).toBe(t.turrets.length);
    for (const c of t.chokes) expect(g.rocks.filter((r) => Math.abs(r.y - c) < 60).length).toBeGreaterThanOrEqual(5);
  });

  it('Wand: der Jäger prallt ab, nimmt Schaden, die Berührung wird gezählt', () => {
    const g = game();
    const y = g.py;
    g.px = tubeCx(g.tube, y) + 1500; g.pvx = 300;
    const h0 = g.hull + g.shield;
    g.update(DT);
    expect(Math.abs(g.px - tubeCx(g.tube, g.py))).toBeLessThan(tubeHw0(g.tube, g.py));
    expect(g.pvx).toBeLessThan(0);
    expect(g.wallHits).toBe(1);
    expect(g.hull + g.shield).toBeLessThan(h0);
  });

  it('Geschosse schlagen in die Wand ein', () => {
    const g = game();
    g.bullets.push({ x: g.px, y: g.py, vx: 2000, vy: 0, from: 'p' } as never);
    const b = g.bullets[g.bullets.length - 1];
    Object.assign(b, { dmg: 1, life: 5, color: '#fff', w: 1, pierce: 0 });
    for (let i = 0; i < 30; i++) g.update(DT);
    expect(g.bullets.includes(b)).toBe(false);
  });

  it('Kern zerstört: Flucht – die Front holt den Trödler ein, wer hinaus fliegt, gewinnt', () => {
    const run = (escape: boolean) => {
      const g = game();
      const core = g.enemies.find((e) => e.nest)!;
      g.enemies = g.enemies.filter((e) => e === core);
      g.px = tubeCx(g.tube, g.tube.coreY + 300); g.py = g.tube.coreY + 300;
      // Kern direkt zerstören (Brutöffnungen sind schon weg)
      for (let i = 0; i < 200 && g.enemies.includes(core); i++) { g.damageEnemy(core, 1e6); g.update(DT); }
      expect(g.hiveEsc).toBe(true);
      for (let i = 0; i < 60 * 90 && !g.outcome; i++) {
        g.rocks.length = 0;
        if (escape) { g.py = Math.min(g.py + 9, g.tube.entryY + 200); g.px = tubeCx(g.tube, Math.min(g.py, g.tube.entryY)); g.hull = g.shield = 100; }
        g.update(DT);
      }
      return g;
    };
    const ok = run(true);
    expect(ok.outcome).toBe('win');
    const slow = run(false);
    expect(slow.outcome).not.toBe('win');
    expect(slow.collapseY!).toBeGreaterThan(slow.tube.coreY);
  });
});

describe('Der schlafende Hive', () => {
  it('Schläfer bleiben reglos, solange es ruhig ist', () => {
    const g = game();
    const sl = g.enemies.filter((e) => e.sleep);
    // Wandschläfer, Schläfernest (2) und Kernwache (2 auf Stufe 1)
    expect(sl.length).toBe(g.tube.sleepers.length + 2 + 2);
    const at = sl.map((e) => [e.x, e.y]);
    for (let i = 0; i < 60 * 3; i++) { g.hull = g.shield = 100; g.update(DT); }
    for (const [i, e] of sl.entries()) { expect(e.sleep).toBeTruthy(); expect(e.x).toBeCloseTo(at[i][0], 5); expect(e.y).toBeCloseTo(at[i][1], 5); }
  });

  it('Wandberührung macht unruhig, Ruhe lässt die Unruhe abklingen; unruhig wecken nahe Schläfer auf', () => {
    const g = game();
    g.px = tubeCx(g.tube, g.py) + 1500; g.pvx = 200;
    g.update(DT);
    expect(g.unrest).toBeGreaterThanOrEqual(8);
    const u = g.unrest;
    for (let i = 0; i < 60 * 6; i++) { g.px = tubeCx(g.tube, g.py); g.pvx = 0; g.pvy = -40; g.update(DT); }
    expect(g.unrest).toBeLessThan(u);
    // unruhig: ein Schläfer in der Nähe erwacht
    const s = g.enemies.find((e) => e.sleep && !e.sleep.guard)!;
    g.py = s.y + 300; g.px = tubeCx(g.tube, g.py);
    g.stir(50);
    g.update(DT);
    expect(s.sleep).toBeFalsy();
  });

  it('getroffene Schläfer erwachen', () => {
    const g = game();
    const s = g.enemies.find((e) => e.sleep && !e.sleep.guard)!;
    g.damageEnemy(s, 1);
    g.update(DT);
    expect(s.sleep).toBeFalsy();
  });

  it('Funde: Kristallnest bringt Punkte, das Wrack zeigt sein Logbuch', () => {
    const g = game();
    const w = g.relics.find((q) => q.kind === 'log')!;
    g.px = w.x; g.py = w.y;
    g.update(DT);
    expect(w.got).toBe(true);
    expect(g.logShow?.text).toContain('Kreuzotter');
  });

  it('Logbuch lesen: die Zeit steht, bis man tippt', () => {
    const g = game() as G & { time: number; pointerDown(id: number, x: number, y: number): void };
    const w = g.relics.find((q) => q.kind === 'log')!;
    g.px = w.x; g.py = w.y;
    g.update(DT);
    const t0 = g.time, y0 = g.py;
    g.pvy = -200;
    for (let i = 0; i < 30; i++) g.update(DT);
    expect(g.time).toBe(t0);
    expect(g.py).toBe(y0);
    g.pointerDown(1, 10, 10);
    for (let i = 0; i < 30; i++) g.update(DT);
    expect(g.time).toBeGreaterThan(t0);
    expect(g.logShow).toBeNull();
  });

  it('halbes Tempo für alle im Hive', () => {
    const g = game();
    const s = new ShooterGame({ level: 1, seed: 3, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {}, ship: 'mamba' } } as never, 'khaak') as unknown as G;
    expect(g.speed / s.speed).toBeCloseTo(0.5, 5);
  });
});

describe('Tiefe: Kammern, Rätsel, Sporen, Fragmente', () => {
  const shoot = (g: G, x: number, y: number) => { g.bullets.push({ x, y: y + 30, vx: 0, vy: -900, from: 'p', dmg: 1, life: 1, color: '#fff', w: 1, pierce: 0 } as never); for (let i = 0; i < 4; i++) g.update(DT); };
  it('verschlossene Kammer: Leuchtknoten in falscher Reihenfolge erlöschen, in richtiger öffnen sie die Membran', () => {
    const g = game();
    const lk = g.tube.pockets.findIndex((p) => p.locked), p = g.tube.pockets[lk];
    expect(g.pocketOpen[lk]).toBe(false);
    const side = p.side, before = g.sideAt(p.y, side);
    const order = [...g.nodes].sort((a, b) => a.step - b.step);
    // falsch: mit dem zweiten anfangen
    g.px = order[1].x - side * 120; g.py = order[1].y + 100;
    shoot(g, order[1].x, order[1].y);
    expect(g.nodes.some((q) => q.lit)).toBe(false);
    // richtig
    for (const nd of order) { g.px = nd.x - side * 120; g.py = nd.y + 100; shoot(g, nd.x, nd.y); }
    expect(g.nodes.every((q) => q.lit)).toBe(true);
    expect(g.pocketOpen[lk]).toBe(true);
    expect(g.sideAt(p.y, side)).toBeGreaterThan(before + 100);
  });

  it('Sporenwolke dämpft die Unruhe', () => {
    const g = game();
    g.stir(60);
    const sp = g.spores[1];
    g.px = sp.x; g.py = sp.y; g.pvx = g.pvy = 0;
    g.update(DT);
    expect(g.unrest).toBeLessThan(40);
  });

  it('alle fünf Fragmente: Schwachstelle des Kerns bekannt, er nimmt mehr Schaden', () => {
    const g = game();
    const core = g.enemies.find((e) => e.nest)!;
    // (die verschlossene Kammer erst öffnen – vorher schiebt ihre Membran den Jäger hinaus)
    g.pocketOpen.fill(true);
    for (const rl of g.relics.filter((q) => q.kind === 'log')) { g.px = rl.x; g.py = rl.y; g.update(DT); g.logShow = null; }
    expect(g.coreWeak).toBe(true);
    // Brutöffnungen weg (sonst schützt ein Schild den Kern)
    g.enemies = g.enemies.filter((e) => !e.parent);
    g.update(DT);
    const h0 = core.hp + core.sh;
    g.damageEnemy(core, 100);
    expect(h0 - (core.hp + core.sh)).toBeGreaterThan(100 * 1.3);
  });

  it('jeder Flug anders: Länge und Lage der Kammern hängen vom Zufall ab', () => {
    const a = makeTube(rng(1)), b = makeTube(rng(2));
    expect(a.entryY).not.toBe(b.entryY);
    expect(a.pockets.map((p) => p.content).join()).not.toBe('') ;
    expect(a.pockets.length).toBe(3);
    expect(a.relics.filter((r) => r.kind === 'log').length).toBe(5);
  });
});
