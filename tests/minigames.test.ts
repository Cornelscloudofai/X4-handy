import { describe, expect, it } from 'vitest';
import { bits, consumers, generate, par, power, rotCW, rotate, turnsTo } from '../src/minigames/pipesLogic';
import { GasGame } from '../src/minigames/gas';
import { CargoGame } from '../src/minigames/cargo';
import { HighwayGame } from '../src/minigames/highway';
import { OrbitGame, elements } from '../src/minigames/orbit';
import { MODS, QUALITY, START_PARTS, craft, earnParts, modRange, modState, modStats, partsFor, refundOf, remove as removeMod, resetMods, shipMods, slotCount } from '../src/minigames/mods';
import { OreGame } from '../src/minigames/ore';
import { PipesGame } from '../src/minigames/pipes';
import { ShooterGame, clusterLayout, clusterSlots, jaegerClusters, khaakClusters } from '../src/minigames/shooter';
import { turretArtName } from '../src/render/shipArt';
import { SHIPS, SHIP_IDS, TURRET_IDS, WEAPON_IDS, setSizeScale, type Loadout } from '../src/minigames/loadout';

// Lagen und Maße in diesen Tests beziehen sich auf die alten Größen (vor dem X4-Maßstab)
setSizeScale('bisher', false);
import { Score, pickGoals, rng, type GameResult, type Level, type MiniGame, type Mode } from '../src/minigames/common';
import { recordResult, resetRecords, totalStars, unlocked, badgeCount } from '../src/minigames/records';

const W = 390, H = 780, DT = 1 / 60;

/** Spiel laufen lassen, bis ein Ergebnis da ist */
function run(g: MiniGame, each: (t: number) => void = () => {}, max = 400): GameResult {
  let t = 0;
  while (!g.result() && t < max) {
    each(t);
    g.update(DT);
    t += DT;
  }
  const r = g.result();
  expect(r).not.toBeNull();
  return r!;
}

const cfg = (level: Level, seed: number, extra: { mutator?: string | null; mode?: Mode; gear?: 1 | 2 | 3 } = {}) => ({
  level, seed, mutator: extra.mutator ?? null, mode: extra.mode ?? 'normal' as Mode, fog: false,
  gear: extra.gear ? { weapon: extra.gear, shield: extra.gear, engine: extra.gear } : undefined,
});

describe('Rohr-Puzzle: Logik', () => {
  it('Drehung: viermal ergibt das Ausgangsstück', () => {
    for (let m = 0; m < 16; m++) expect(rotCW(rotCW(rotCW(rotCW(m))))).toBe(m);
    expect(bits(rotCW(0b0011))).toBe(2);
  });

  const variants = [
    { n: 5, o: {} },
    { n: 6, o: { blocked: 2, bridges: true, valves: 1 } },
    { n: 7, o: { blocked: 3, bridges: true, valves: 2, two: true, fixed: 2 } },
    { n: 8, o: { blocked: 5, bridges: true, valves: 3, two: true } },
  ];

  it('erzeugt lösbare, verdrehte Rätsel – auch mit Brücken, Ventilen, Sperren und zwei Waren', () => {
    let bridges = 0, groups = 0;
    for (const { n, o } of variants) for (let seed = 1; seed < 40; seed++) {
      const b = generate(n, seed, o);
      const solved = { ...b, mask: b.solution.slice() };
      expect(power(solved).solved).toBe(true);
      expect(power(b).solved).toBe(false);
      expect(par(b)).toBeGreaterThan(2);
      expect(consumers(b).length).toBeGreaterThanOrEqual(2);
      for (const s of b.sources) expect(b.locked[s]).toBe(true);
      bridges += b.bridge.filter(Boolean).length;
      groups += new Set(b.group.filter((g) => g >= 0)).size;
      // Bei zwei Waren braucht jede ihre Module
      if (o.two) for (const c of [0, 1]) expect(consumers(b).some((k) => b.owner[k] === c)).toBe(true);
    }
    expect(bridges).toBeGreaterThan(10);
    expect(groups).toBeGreaterThan(40);
  });

  it('gleicher Startwert, gleiches Rätsel', () => {
    expect(generate(7, 42, variants[2].o).mask).toEqual(generate(7, 42, variants[2].o).mask);
  });

  it('mit der Mindestzahl Drehungen gelöst (Ventile drehen gemeinsam)', () => {
    for (let seed = 1; seed < 20; seed++) {
      const b = generate(7, seed, variants[2].o);
      const need = par(b);
      let taps = 0;
      for (let guard = 0; guard < 400 && !power(b).solved; guard++) {
        const i = b.mask.findIndex((m, k) => !b.locked[k] && m !== b.solution[k]);
        if (i < 0) break;
        rotate(b, i);
        taps++;
      }
      expect(power(b).solved).toBe(true);
      expect(taps).toBeLessThanOrEqual(need + 3 * b.mask.length);
      expect(turnsTo(b.mask[0], b.solution[0])).toBe(0);
    }
  });

  it('vermischte Waren werden erkannt', () => {
    const b = generate(7, 3, variants[2].o);
    b.mask = b.solution.slice();
    expect(power(b).mixed.length).toBe(0);
    // ein Feld neben einem Kern zum anderen Netz hin verdrehen, bis sich etwas vermischt oder leckt
    let found = false;
    for (let i = 0; i < b.mask.length && !found; i++) {
      if (b.locked[i]) continue;
      for (let k = 0; k < 3; k++) { rotate(b, i); const p = power(b); if (p.mixed.length || p.leaks.length) found = true; }
      rotate(b, i);
    }
    expect(found).toBe(true);
  });
});

describe('Rohr-Puzzle: Spiel', () => {
  it('Lösen bringt Punkte, Sterne und Abzeichen-Ziele', () => {
    const g = new PipesGame(cfg(2, 11));
    g.resize(W, H);
    g.debugSolve(1);
    for (let k = 0; k < 8 && g.debugWrongCell() >= 0; k++) g.tap(g.debugWrongCell());
    const r = run(g);
    expect(r.success).toBe(true);
    expect(r.points).toBeGreaterThan(1000);
    expect(r.stars).toBeGreaterThan(0);
    expect(r.goals.length).toBe(3);
  });

  it('Kette: gelöste Netze verlängern die Zeit', () => {
    const g = new PipesGame(cfg(1, 5, { mode: 'chain' }));
    g.resize(W, H);
    let solved = 0;
    const r = run(g, () => {
      const n = (g as unknown as { boards: number; won: number }).boards;
      if (n > solved) solved = n;
      if (solved < 5 && (g as unknown as { won: number }).won < 0) {
        g.debugSolve(1);
        const i = g.debugWrongCell();
        if (i >= 0) g.tap(i);
      }
    }, 600);
    expect(solved).toBeGreaterThanOrEqual(3);
    expect(r.stars).toBeGreaterThanOrEqual(1);
  });

  it('ohne Züge: Zeit oder Druck laufen ab', () => {
    const r = run(new PipesGame(cfg(3, 2)), () => {}, 400);
    expect(r.success).toBe(false);
  });
});

describe('Bergbau (Erz)', () => {
  function play(level: Level, skilled: boolean, mutator: string | null = null, seed = 1234): { r: GameResult; g: OreGame } {
    const g = new OreGame(cfg(level, seed, { mutator }));
    g.resize(W, H);
    let holding = false;
    const r = run(g, () => {
      const a = g as unknown as { heat: number; overheated: boolean };
      const touch = g.debugVeinTouch();
      if (a.heat > 90 && !a.overheated) g.flush();
      if (skilled && touch && !a.overheated && a.heat < 85) {
        if (!holding) { g.pointerDown(1, ...touch); holding = true; } else g.pointerMove(1, ...touch);
      } else if (holding) { g.pointerUp(1); holding = false; }
    });
    return { r, g };
  }

  it('wer den Adern folgt, schafft Sterne und Punkte', () => {
    const a = play(1, true).r;
    expect(a.stars).toBeGreaterThanOrEqual(2);
    expect(a.points).toBeGreaterThan(1000);
    expect(play(3, true).r.stars).toBeGreaterThanOrEqual(1);
    expect(play(5, true).r.stars).toBeGreaterThanOrEqual(1);
  });

  it('ausgebeutete Asteroiden zerbrechen und ein neuer erscheint', () => {
    const { g } = play(1, true, 'rich');
    expect((g as unknown as { asteroids: number }).asteroids).toBeGreaterThanOrEqual(0);
    const { g: g2 } = play(1, true, null, 7);
    expect((g2 as unknown as { mined: number }).mined).toBeGreaterThan(0);
  });

  it('ohne Abbau keine Sterne', () => {
    const r = play(1, false).r;
    expect(r.stars).toBe(0);
    expect(r.success).toBe(false);
  });

  type OreInt = {
    heat: number; stress: number; collapses: number; lost: number; mined: number; vented: number; pocketHits: number; coreOpen: boolean; coresDone: number;
    mode: 'wide' | 'fine'; aim: [number, number]; total: number; astTotal: number;
    veins: { x: number; y: number; a: number }[][]; core: { x: number; y: number; a: number }[];
    pockets: { x: number; y: number; alive: boolean; press: number; vent: number }[];
    crystals: { x: number; y: number }[]; toLocal(x: number, y: number): [number, number];
  };
  const fresh = (level: Level, seed = 1234, mutator: string | null = null) => {
    const g = new OreGame(cfg(level, seed, { mutator }));
    g.resize(W, H);
    return { g, a: g as unknown as OreInt };
  };
  /** Gesteinspunkt fern von Adern, Taschen und Kristallen */
  function rockSpot(a: OreInt): [number, number] {
    for (let r = 0.2; r < 0.7; r += 0.05) for (let k = 0; k < 24; k++) {
      const x = Math.cos(k / 24 * Math.PI * 2) * r, y = Math.sin(k / 24 * Math.PI * 2) * r;
      const far = (pts: { x: number; y: number }[], d: number) => pts.every((p) => Math.hypot(p.x - x, p.y - y) > d);
      if (a.veins.every((v) => far(v, 0.15)) && far(a.core, 0.15) && far(a.pockets, 0.25) && far(a.crystals, 0.12)) return [x, y];
    }
    throw new Error('kein Gesteinspunkt');
  }

  it('Bohren im Gestein lässt die Spannung steigen – bis zum Einsturz', () => {
    const { g, a } = fresh(3);
    a.mined = 10; // etwas Ladung an Bord
    const [x, y] = rockSpot(a);
    g.pointerDown(1, ...g.debugTouchAt(x, y));
    let t = 0;
    while (a.collapses === 0 && t < 30) {
      if (a.heat > 80) a.heat = 0; // Hitze ausblenden: hier geht es um die Spannung
      g.pointerMove(1, ...g.debugTouchAt(x, y));
      g.update(DT);
      t += DT;
    }
    expect(a.collapses).toBe(1);
    expect(a.lost).toBeGreaterThan(0);
    expect(a.stress).toBe(0);
    // Ohne Bohren entspannt sich das Gestein wieder
    const b = fresh(3).a;
    b.stress = 60;
    for (let k = 0; k < 120; k++) (b as unknown as OreGame).update(DT);
    expect(b.stress).toBeLessThan(60);
  });

  it('feiner, kühler Laser lässt Gastaschen ab; breiter Laser sprengt sie und setzt Nachbarn unter Druck', () => {
    const { g, a } = fresh(4);
    expect(a.pockets.length).toBeGreaterThan(1);
    const p = a.pockets[0];
    g.toggleMode();
    expect(a.mode).toBe('fine');
    g.pointerDown(1, ...g.debugTouchAt(p.x, p.y));
    for (let k = 0; k < 90 && p.alive; k++) { a.heat = 0; g.pointerMove(1, ...g.debugTouchAt(p.x, p.y)); g.update(DT); }
    g.pointerUp(1);
    expect(p.alive).toBe(false);
    expect(a.vented).toBeGreaterThanOrEqual(1);
    expect(a.pocketHits).toBe(0);

    const w = fresh(4);
    const q = w.a.pockets[0];
    const near = w.a.pockets.filter((o) => o !== q && Math.hypot(o.x - q.x, o.y - q.y) < 0.32);
    w.g.pointerDown(1, ...w.g.debugTouchAt(q.x, q.y));
    w.g.update(DT);
    expect(q.alive).toBe(false);
    expect(w.a.pocketHits).toBeGreaterThanOrEqual(1);
    expect(w.a.stress).toBeGreaterThan(15);
    for (const o of near) expect(!o.alive || o.press > 0.3).toBe(true);
  });

  it('Druck baut sich auf, wenn nebenan gebohrt wird; volle Taschen explodieren von selbst', () => {
    const { g, a } = fresh(4);
    const p = a.pockets[0];
    p.press = 0.99;
    a.pockets.forEach((o) => { if (o !== p) o.alive = false; });
    // knapp daneben bohren
    g.pointerDown(1, ...g.debugTouchAt(p.x + 0.12, p.y));
    for (let k = 0; k < 30 && p.alive; k++) g.update(DT);
    expect(p.alive).toBe(false);
    expect(a.pocketHits).toBe(1);
  });

  it('Kernader liegt erst nach der Hälfte frei und zählt mehrfach', () => {
    const { g, a } = fresh(1);
    expect(a.coreOpen).toBe(false);
    for (const v of a.veins) for (const p of v) p.a = 0.3;
    g.update(DT);
    expect(a.coreOpen).toBe(true);
    const before = a.mined;
    const c = a.core[0];
    g.pointerDown(1, ...g.debugTouchAt(c.x, c.y));
    for (let k = 0; k < 30; k++) { a.heat = 0; g.update(DT); }
    expect(a.mined - before).toBeGreaterThan(1);
  });

  it('wer an Gastaschen fein bohrt, stürzt seltener ein', () => {
    const go = (smart: boolean) => {
      let col = 0, pts = 0;
      for (const seed of [1234, 7, 99, 5]) {
        const { g, a } = fresh(5, seed);
        let holding = false;
        let pos: [number, number] | null = null;
        const r = run(g, () => {
          const touch = g.debugVeinTouch();
          if (a.heat > 90) g.flush();
          if (smart) {
            const [lx, ly] = a.toLocal(...a.aim);
            const near = a.pockets.some((p) => p.alive && Math.hypot(p.x - lx, p.y - ly) < 0.22);
            if (near !== (a.mode === 'fine')) g.toggleMode();
          }
          if (touch && a.heat < 85) {
            pos ??= touch;
            const dx = touch[0] - pos[0], dy = touch[1] - pos[1], d = Math.hypot(dx, dy), st = 500 * DT;
            pos = d <= st ? touch : [pos[0] + (dx / d) * st, pos[1] + (dy / d) * st];
            if (!holding) { g.pointerDown(1, ...pos); holding = true; } else g.pointerMove(1, ...pos);
          } else if (holding) { g.pointerUp(1); holding = false; }
        });
        col += a.collapses;
        pts += r.points;
      }
      return { col, pts };
    };
    const naive = go(false), smart = go(true);
    expect(smart.col).toBeLessThan(naive.col);
    expect(smart.col).toBeLessThanOrEqual(1);
  });
});

describe('Gasströme', () => {
  function play(level: Level, auto: boolean, seed = 99, mutator: string | null = null): GameResult {
    const g = new GasGame(cfg(level, seed, { mutator }));
    g.resize(W, H);
    return run(g, () => { if (auto) g.autopilot(); });
  }

  it('mit gutem Fangen und Entladen Sterne, ohne Steuerung keine', () => {
    for (const level of [1, 2, 3, 4, 5] as const) expect(play(level, true).stars).toBeGreaterThanOrEqual(1);
    expect(play(1, true).stars).toBeGreaterThanOrEqual(2);
    expect(play(1, false).stars).toBe(0);
  });

  it('Besonderheiten verändern die Runde', () => {
    for (const m of ['gold', 'leak', 'smog', 'storm', 'fast']) expect(play(2, true, 99, m).points).toBeGreaterThan(0);
  });

  type GasInt = {
    x: number; y: number; vx: number; vy: number; tank: number; tankValue: number; foreign: number; secured: number; hits: number; cap: number;
    charge: number; funnel: number; time: number; mother: [number, number];
    flakes: { x: number; y: number; u: number; kind: string; s: unknown }[];
    storms: { state: string; t: number }[];
    stormPos(s: unknown): [number, number]; strikeR(s: unknown): number; funnelR(): number;
  };
  const fresh = (level: Level, mutator: string | null = null) => {
    const g = new GasGame(cfg(level, 99, { mutator }));
    g.resize(W, H);
    return { g, a: g as unknown as GasInt };
  };

  it('zwei Sticks: links fliegt der Sammler, rechts ändert sich die Trichtergröße', () => {
    const { g, a } = fresh(1);
    const x0 = a.x, f0 = a.funnel;
    g.pointerDown(1, 80, 600);
    g.pointerMove(1, 80 + 60, 600);
    g.pointerDown(2, 320, 600);
    g.pointerMove(2, 320, 540); // nach oben: größer
    for (let k = 0; k < 30; k++) g.update(DT);
    expect(a.x).toBeGreaterThan(x0 + 30);
    expect(a.funnel).toBeGreaterThan(f0);
    g.pointerUp(2);
    const f1 = a.funnel;
    for (let k = 0; k < 30; k++) g.update(DT);
    expect(a.funnel).toBe(f1); // bleibt beim Loslassen
    g.pointerDown(3, 320, 600);
    g.pointerMove(3, 320, 660); // nach unten: kleiner
    for (let k = 0; k < 30; k++) g.update(DT);
    expect(a.funnel).toBeLessThan(f1);
  });

  it('großer Trichter fängt mehr als kleiner – und macht den Sammler träge', () => {
    const catchWith = (size: number) => {
      const { g, a } = fresh(1);
      a.funnel = size;
      let caught = 0;
      for (let k = 0; k < 600; k++) {
        // mitten in den dichtesten Strom stellen
        const b = g.debugBestBlob();
        if (b && k % 30 === 0) { a.x = b[0]; a.y = b[1]; }
        a.vx = 0; a.vy = 0;
        const before = a.tank;
        g.update(DT);
        caught += Math.max(0, a.tank - before);
        a.tank = 0; a.tankValue = 0; a.foreign = 0;
      }
      return caught;
    };
    expect(catchWith(1)).toBeGreaterThan(catchWith(0) * 1.5);
    const speed = (size: number) => {
      const { g, a } = fresh(1);
      a.funnel = size;
      g.pointerDown(1, 80, 600);
      g.pointerMove(1, 80 + 64, 600);
      for (let k = 0; k < 60; k++) g.update(DT);
      return Math.hypot(a.vx, a.vy);
    };
    expect(speed(0)).toBeGreaterThan(speed(1) * 1.4);
  });

  it('Funken laden auf – bei voller Ladung Überschlag mit Ladungsverlust', () => {
    const { g, a } = fresh(3);
    a.tank = 4; a.tankValue = 4;
    a.funnel = 1;
    a.charge = 0.95;
    a.flakes.length = 0;
    a.flakes.push({ x: a.x, y: a.y, u: 0.5, kind: 'spark', s: { speed: 0, len: 100, p: [[0, 0], [0, 0], [0, 0]], width: 1, ph: 0 } } as never);
    g.update(DT);
    expect(a.hits).toBe(1);
    expect(a.tank).toBeLessThan(2.6);
    expect(a.charge).toBe(0);
  });

  it('Fremdgas verdünnt die Ladung: weniger gesichert als mit reinem Gas', () => {
    const unload = (dirty: boolean) => {
      const { g, a } = fresh(2);
      a.tank = 4; a.tankValue = dirty ? 2 : 4; a.foreign = dirty ? 2 : 0;
      for (let k = 0; k < 120; k++) { const [mx, my] = a.mother; a.x = mx; a.y = my; a.vx = 0; a.vy = 0; g.update(DT); }
      return a.secured;
    };
    const pure = unload(false), dirty = unload(true);
    expect(pure).toBeGreaterThan(4);
    expect(dirty).toBeLessThan(pure / 2);
  });

  it('zu schnell am Mutterschiff: kein Entladen', () => {
    const { g, a } = fresh(1);
    a.tank = 3; a.tankValue = 3;
    for (let k = 0; k < 20; k++) { const [mx, my] = a.mother; a.x = mx; a.y = my; a.vx = 300; a.vy = 0; g.update(DT); }
    expect(a.secured).toBe(0);
  });

  it('angekündigter Blitz: im Ring halbe Ladung weg, außerhalb nichts', () => {
    const hit = (inside: boolean) => {
      const { g, a } = fresh(3);
      const s = a.storms[0];
      s.state = 'charge'; s.t = 0.01;
      a.tank = 4; a.tankValue = 4;
      const [sx, sy] = a.stormPos(s);
      a.x = sx + (inside ? 5 : a.strikeR(s) + 40); a.y = sy;
      g.update(DT);
      return a;
    };
    const i = hit(true);
    expect(i.hits).toBe(1);
    expect(i.tank).toBeLessThan(2.2);
    expect(hit(false).hits).toBe(0);
  });
});

describe('Frachtraum', () => {
  function play(level: Level, auto: boolean, seed = 99, mutator: string | null = null): GameResult {
    const g = new CargoGame(cfg(level, seed, { mutator }));
    g.resize(W, H);
    return run(g, () => { if (auto) g.autopilot(); });
  }

  it('mit Autopilot Sterne auf allen Stufen, ohne Schuss keine', () => {
    for (const level of [1, 2, 3, 4, 5] as const) expect(play(level, true).stars).toBeGreaterThanOrEqual(1);
    expect(play(1, true).stars).toBe(3);
    expect(play(1, false).stars).toBe(0);
    for (const m of ['bouncy', 'drift', 'dark', 'weak']) expect(play(2, true, 99, m).points).toBeGreaterThan(0);
  });

  type CBox = { x: number; y: number; vx: number; vy: number; mass: number; state: string; cw: number; ch: number; shots: number; c0: number; r0: number; stop: number };
  type CInt = {
    boxes: CBox[]; lost: number; time: number; target: [number, number] | null; rows: number; cols: number;
    step(h: number, t: number): void; comOffset(): number; swaps(): number; shoot(b: CBox, jx: number, jy: number): void;
    predict(b: CBox, vx: number, vy: number, horizon: number): { pts: [number, number][]; caught: boolean };
  };
  const fresh = (level: Level = 1) => {
    const g = new CargoGame(cfg(level, 99));
    g.resize(W, H);
    const a = g as unknown as CInt;
    for (const b of a.boxes) b.state = 'queue';
    a.target = null;
    return { g, a };
  };
  const place = (b: CBox, x: number, y: number) => { b.state = 'float'; b.x = x; b.y = y; b.vx = 0; b.vy = 0; };
  const sim = (a: CInt, n: number) => { for (let k = 0; k < n; k++) a.step(1 / 120, k / 120); };

  it('gleicher Schuss: v = J / m – der schwere Container kommt kaum in Fahrt', () => {
    const { a } = fresh();
    const [l, h] = a.boxes;
    place(l, 1, 1); place(h, 3, 1);
    l.mass = 1; h.mass = 5;
    a.shoot(l, 2, 0); a.shoot(h, 2, 0);
    expect(l.vx).toBeCloseTo(2);
    expect(h.vx).toBeCloseTo(0.4);
  });

  it('keine Reibung: ohne Magnetfeld fliegt ein Container gleichförmig weiter', () => {
    const { a } = fresh();
    const b = a.boxes[0];
    place(b, 2, 1);
    b.vy = 0.5;
    sim(a, 120);
    expect(b.vy).toBeCloseTo(0.5);
    expect(b.y).toBeCloseTo(1.5, 1);
  });

  it('Magnetfeld am Ziel: langsam wird eingefangen, zu schnell fliegt durch', () => {
    const go = (v: number) => {
      const { a } = fresh();
      const b = a.boxes[0];
      b.cw = 1; b.ch = 1; b.mass = 1;
      a.target = [1, 3];
      place(b, 1.5, 1.2);
      b.vy = v;
      sim(a, 360);
      return b.state;
    };
    expect(go(1.5)).toBe('clamped');
    expect(go(7)).not.toBe('clamped');
  });

  it('Bahnvorhersage stimmt mit der echten Bahn überein', () => {
    const { a } = fresh();
    const b = a.boxes[0];
    b.cw = 1; b.ch = 1; b.mass = 2;
    a.target = [3, 4];
    place(b, 0.6, 0.6);
    const p = a.predict(b, 2.2, 1.1, 2);
    b.vx = 2.2; b.vy = 1.1;
    sim(a, 239);
    const [px, py] = p.pts[p.pts.length - 1];
    if (b.state === 'float') { expect(b.x).toBeCloseTo(px, 1); expect(b.y).toBeCloseTo(py, 1); }
    else expect(p.caught).toBe(true);
  });

  it('Schwerpunkt seitlich und Umräumungen werden richtig gezählt', () => {
    const { a } = fresh(3);
    const [l, r, top, low] = a.boxes;
    for (const [b, c, rr] of [[l, 0, 4], [r, 4, 4]] as const) { b.state = 'clamped'; b.cw = 1; b.c0 = c; b.r0 = rr; b.x = c + 0.5; b.y = rr + 0.5; }
    l.mass = 2; r.mass = 2;
    expect(Math.abs(a.comOffset())).toBeLessThan(0.01);
    r.mass = 6;
    expect(a.comOffset()).toBeGreaterThan(10);
    for (const [b, rr, st] of [[top, 1, 2], [low, 3, 0]] as const) { b.state = 'clamped'; b.cw = 1; b.c0 = 2; b.r0 = rr; b.x = 2.5; b.y = rr + 0.5; b.stop = st; }
    expect(a.swaps()).toBe(1);
  });

  it('unten offen: wer hinaustreibt, kostet Zeit und kommt zurück in die Warteschlange', () => {
    const { a } = fresh();
    const b = a.boxes[0];
    place(b, 2, a.rows - 0.2);
    b.vy = 2;
    const t0 = a.time;
    sim(a, 60);
    expect(a.lost).toBe(1);
    expect(b.state).toBe('queue');
    expect(a.time).toBeGreaterThan(t0 + 5);
  });
});

describe('Superhighway', () => {
  function play(level: Level, auto: boolean, seed = 99, mutator: string | null = null): GameResult {
    const g = new HighwayGame(cfg(level, seed, { mutator }));
    g.resize(W, H);
    return run(g, () => { if (auto) g.autopilot(); });
  }

  it('mit Autopilot Sterne, ohne Steuern keine (Ausfahrt verpasst, Kollisionen)', () => {
    for (const level of [1, 2, 3] as const) expect(play(level, true).stars).toBeGreaterThanOrEqual(1);
    expect(play(1, true).stars).toBeGreaterThanOrEqual(2);
    expect(play(1, false).stars).toBe(0);
    for (const m of ['dense', 'lowfuel', 'ion', 'heavy']) expect(play(2, true, 99, m).points).toBeGreaterThan(0);
  });

  type HInt = { me: { x: number; vx: number; vy: number; y: number; mass: number }; traffic: unknown[]; fuel: number; touches: Map<number, number>; field(x: number): number; stopPoint(): number };
  const fresh = (mutator: string | null = null) => {
    const g = new HighwayGame(cfg(1, 99, { mutator }));
    g.resize(W, H);
    const a = g as unknown as HInt;
    a.traffic.length = 0;
    return { g, a };
  };

  it('Feldprofil: in der Mitte am schnellsten', () => {
    const { a } = fresh();
    expect(a.field(2.5)).toBeGreaterThan(a.field(1.5));
    expect(a.field(1.5)).toBeGreaterThan(a.field(0.5));
    expect(a.field(0.5)).toBeCloseTo(a.field(4.5));
  });

  it('quer keine Reibung: nach dem Schub driftet das Schiff weiter, Gegenschub stoppt es', () => {
    const { g, a } = fresh();
    g.pointerDown(1, W - 40, 600); // rechts
    for (let k = 0; k < 15; k++) g.update(DT);
    g.pointerUp(1);
    const v = a.me.vx;
    expect(v).toBeGreaterThan(0.4);
    for (let k = 0; k < 30; k++) g.update(DT);
    expect(a.me.vx).toBeCloseTo(v, 5); // treibt ungebremst weiter
    // Haltepunkt: v² / 2a voraus
    const stop = a.stopPoint();
    g.pointerDown(2, 40, 600); // links = Gegenschub
    let k = 0;
    while (a.me.vx > 0 && k++ < 120) g.update(DT);
    g.pointerUp(2);
    expect(Math.abs(a.me.x - stop)).toBeLessThan(0.08);
  });

  it('beide Daumen bremsen nach vorn und kosten Δv; schwere Ladung halbiert den Seitenschub', () => {
    const { g, a } = fresh();
    const v0 = a.me.vy, f0 = a.fuel;
    g.pointerDown(1, 40, 600); g.pointerDown(2, W - 40, 600);
    for (let k = 0; k < 20; k++) g.update(DT);
    expect(a.me.vy).toBeLessThan(v0 - 40);
    expect(a.fuel).toBeLessThan(f0);
    const lat = (m: string | null) => {
      const h = fresh(m);
      h.g.pointerDown(1, W - 40, 600);
      for (let k = 0; k < 20; k++) h.g.update(DT);
      return h.a.me.vx;
    };
    expect(lat('heavy')).toBeCloseTo(lat(null) / 2, 2);
  });

  it('Feldverstärker: genau durch die Mitte gibt Tempo und Δv, daneben nichts', () => {
    const pass = (dx: number) => {
      const { g, a } = fresh();
      const h = g as unknown as { gates: { x: number; y: number; state: number }[] };
      a.fuel = 10;
      h.gates.length = 0;
      h.gates.push({ x: a.me.x + dx, y: a.me.y + 30, state: 0, t: 0 } as never);
      const v0 = a.me.vy;
      for (let k = 0; k < 6; k++) g.update(DT);
      return { state: h.gates[0].state, dv: a.me.vy - v0, fuel: a.fuel };
    };
    const hit = pass(0), miss = pass(0.6);
    expect(hit.state).toBe(1);
    expect(hit.dv).toBeGreaterThan(150);
    expect(hit.fuel).toBeGreaterThan(miss.fuel + 2);
    expect(miss.state).toBe(-1);
    expect(miss.dv).toBeLessThan(10);
  });

  it('Feldschatten: hinter einem Frachter fließt das Feld langsamer, daneben nicht', () => {
    const { g, a } = fresh();
    const h = g as unknown as { wake(x: number, y: number): number };
    a.traffic.push({ x: 2.5, y: a.me.y + 120, vx: 0, vy: 520, mass: 9, w: 0.9, l: 104, k: 1, sprite: 'wyvern_min', goal: 2.5, blink: 0, hit: 0, warn: 0 });
    expect(h.wake(2.5, a.me.y)).toBeGreaterThan(0.15);
    expect(h.wake(4.5, a.me.y)).toBe(0);
    expect(h.wake(2.5, a.me.y + 400)).toBe(0); // vor dem Frachter
    // das eigene Schiff wird im Schatten langsamer als im freien Feld
    for (let k = 0; k < 60; k++) g.update(DT);
    expect((g as unknown as { crashes: number }).crashes).toBe(0);
    expect(a.me.vy).toBeLessThan(a.field(a.me.x) * 0.92);
  });

  it('ab Stufe 2 fädeln Schiffe aus den Feldschleusen ein', () => {
    const g = new HighwayGame(cfg(2, 99));
    g.resize(W, H);
    const h = g as unknown as { traffic: { merge?: boolean; x: number }[] };
    let seen = false, inside = false;
    for (let k = 0; k < 60 * 30 && !inside; k++) {
      g.autopilot();
      g.update(DT);
      const m = h.traffic.find((o) => o.merge);
      if (m) seen = true;
      else if (seen) inside = true;
    }
    expect(seen).toBe(true);
    expect(inside).toBe(true);
  });
});

describe('Orbit-Andocken', () => {
  function play(level: Level, auto: boolean, seed = 3, mutator: string | null = null): GameResult {
    const g = new OrbitGame(cfg(level, seed, { mutator }));
    g.resize(W, H);
    return run(g, () => { if (auto) g.autopilot(); }, 600);
  }

  it('mit Autopilot angedockt (Sterne), ohne Steuern Andockfenster verpasst', () => {
    let docked = 0;
    for (const level of [1, 2, 3, 4, 5] as const) for (const seed of [1, 2]) if (play(level, true, seed).success) docked++;
    expect(docked).toBeGreaterThanOrEqual(9);
    expect(play(1, true, 4).stars).toBeGreaterThanOrEqual(2);
    expect(play(1, false).stars).toBe(0);
    for (const m of ['lowfuel', 'weak', 'atmo', 'debris']) expect(play(2, true, 4, m).points).toBeGreaterThan(0);
  });

  type OInt = { ship: { x: number; y: number; vx: number; vy: number }; station: { x: number; y: number }; fuel: number; t: number; dist: number; predict(h: number): { pts: number[] } };
  const fresh = (level: Level = 1, seed = 5) => {
    const g = new OrbitGame(cfg(level, seed, { mutator: null }));
    g.resize(W, H);
    return { g, a: g as unknown as OInt };
  };
  const coast = (g: OrbitGame, sec: number) => { for (let k = 0; k < sec * 60; k++) g.update(DT); };
  const burn = (g: OrbitGame, x: number, sec: number) => { g.pointerDown(1, x, H - 62); coast(g, sec); g.pointerUp(1); };

  it('Kepler: Kreisbahn bleibt stabil, Energie bleibt erhalten', () => {
    const { g, a } = fresh();
    const e0 = elements(a.ship);
    coast(g, 15);
    const e1 = elements(a.ship);
    expect(Math.abs(e1.energy - e0.energy) / Math.abs(e0.energy)).toBeLessThan(0.002);
    expect(e1.e).toBeLessThan(0.01);
  });

  it('Bremsen senkt die Bahn und verkürzt den Umlauf (tiefer ist schneller); Schub hebt sie', () => {
    const lo = fresh(), hi = fresh();
    const a0 = elements(lo.a.ship).a, f0 = lo.a.fuel;
    burn(lo.g, 40, 1); // links = bremsen
    burn(hi.g, W - 40, 1); // rechts = Schub
    const el = elements(lo.a.ship), eh = elements(hi.a.ship);
    expect(el.a).toBeLessThan(a0 - 0.05);
    expect(eh.a).toBeGreaterThan(a0 + 0.05);
    expect(lo.a.fuel).toBeLessThan(f0);
    // Apozentrum der gehobenen Bahn liegt gegenüber dem Zündpunkt
    expect(eh.a * (1 + eh.e)).toBeGreaterThan(a0 * 1.05);
  });

  it('Vorhersage stimmt mit dem tatsächlichen Flug überein', () => {
    const { g, a } = fresh(4, 2);
    const p = a.predict(10).pts;
    // Punkte alle 0,1 s: Index 100 = nach 10 s
    const px = p[200], py = p[201];
    coast(g, 10);
    expect(Math.hypot(a.ship.x - px, a.ship.y - py)).toBeLessThan(0.01);
  });

  it('Andockcomputer nur im Nahbereich; dort bringt er das Schiff an die Station', () => {
    const { g, a } = fresh();
    g.pointerDown(1, W / 2, H - 62);
    coast(g, 0.5);
    g.pointerUp(1);
    expect(a.fuel).toBeGreaterThan(0);
    // Schiff neben die Station setzen
    const st = a.station as { x: number; y: number; vx: number; vy: number };
    Object.assign(a.ship, { x: st.x + 0.15, y: st.y, vx: st.vx + 0.01, vy: st.vy - 0.02 });
    const f0 = a.fuel;
    g.pointerDown(2, W / 2, H - 62);
    let k = 0;
    while (!g.result() && k++ < 60 * 40) g.update(DT);
    expect(g.result()?.success).toBe(true);
    expect(a.fuel).toBeLessThan(f0);
  });
});

describe('Schiffsmodifikationen', () => {
  it('Bau kostet Modteile, würfelt den Wert in der Spanne, höhere Güte bringt Zusatzeffekte', () => {
    resetMods();
    expect(modState().parts).toBe(START_PARTS);
    const r = rng(7);
    const m1 = craft('mamba', 'verstaerker', 1, undefined, r)!;
    expect(modState().parts).toBe(START_PARTS - QUALITY[1].cost);
    const [lo1, hi1] = modRange('verstaerker', 1);
    expect(m1.value).toBeGreaterThanOrEqual(lo1);
    expect(m1.value).toBeLessThanOrEqual(hi1);
    expect(m1.bonus.length).toBe(0);
    // zu wenig Teile: nichts passiert
    expect(craft('mamba', 'zellen', 3, undefined, r)).toBeNull();
    earnParts(40);
    const m3 = craft('mamba', 'zellen', 3, undefined, r)!;
    expect(m3.bonus.length).toBe(2);
    expect(m3.bonus.every((b) => b.stat !== 'shield')).toBe(true);
    // ein neuer Mod ersetzt den alten im selben Sockel – der alte wird zerlegt, seine Modteile kommen zurück
    const pBefore = modState().parts;
    craft('mamba', 'kuehlung', 2, 0, r);
    expect(shipMods('mamba').weapon?.[0]?.id).toBe('kuehlung');
    expect(modState().parts).toBe(pBefore - QUALITY[2].cost + refundOf(1));
    // Rumpfmods haben ihren Preis
    craft('mamba', 'panzer', 1, undefined, r);
    const st = modStats('mamba');
    expect(st.hull).toBeGreaterThan(0.1);
    expect(st.speed).toBeLessThan(0);
    // Mods gelten nur für ihr Schiff
    expect(modStats('asp').hull).toBeUndefined();
    // Zerlegen gibt Modteile zurück (Testphase: alle)
    const p0 = modState().parts;
    expect(removeMod('mamba', 'chassis', 0)).toBe(refundOf(1));
    expect(modState().parts).toBe(p0 + refundOf(1));
    expect(shipMods('mamba').chassis?.[0]).toBeNull();
    expect(partsFor(3, 'normal')).toBe(3);
    expect(partsFor(2, 'daily')).toBe(4);
    for (const d of Object.values(MODS)) for (const q of [1, 2, 3] as const) expect(d.range[q][0]).toBeLessThan(d.range[q][1]);
    for (const id of Object.keys(MODS)) for (const q of [1, 2] as const) expect(modRange(id, q)[1]).toBeLessThanOrEqual(modRange(id, (q + 1) as 2 | 3)[1]);
    resetMods();
  });

  it('Sockel je Schiff: nur passende Arten, große Schiffe mehrere', () => {
    // Jäger ohne Werfer und Türme: kein Raketen- und kein Turmsockel; Mamba mit Werfer: Raketensockel
    expect(slotCount('jaguar', 'missile')).toBe(0);
    expect(slotCount('jaguar', 'turret')).toBe(0);
    expect(slotCount('mamba', 'missile')).toBe(1);
    expect(slotCount('mamba', 'weapon')).toBe(1);
    // Fregatte: zwei Waffen-, zwei Turmsockel; Raptor (keine Bordwaffen): drei Turm-, zwei Hangarsockel
    expect(slotCount('cobra', 'weapon')).toBe(2);
    expect(slotCount('cobra', 'turret')).toBe(2);
    expect(slotCount('raptor', 'weapon')).toBe(0);
    expect(slotCount('raptor', 'turret')).toBe(3);
    expect(slotCount('raptor', 'hangar')).toBe(2);
    expect(slotCount('klapperschlange', 'shield')).toBe(2);
    // ein Raketenmod lässt sich auf einem Schiff ohne Werfer nicht bauen
    resetMods();
    earnParts(40);
    expect(craft('jaguar', 'magazin', 1)).toBeNull();
    // zweiter Waffensockel der Cobra
    craft('cobra', 'verstaerker', 1, 0);
    craft('cobra', 'kuehlung', 1, 1);
    expect(shipMods('cobra').weapon?.map((x) => x?.id)).toEqual(['verstaerker', 'kuehlung']);
    expect((modStats('cobra').dmg ?? 0) > 0 && (modStats('cobra').rate ?? 0) > 0).toBe(true);
    resetMods();
  });

  it('Umstellung: alte Mods (für alle Schiffe) werden ausgebaut, ihr voller Preis gutgeschrieben', () => {
    // Speicher wie im Browser (im Arbeitsspeicher)
    const had = 'localStorage' in globalThis, store = new Map<string, string>();
    if (!had) (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
    resetMods();
    localStorage.setItem('x4-sektorbau-mods', JSON.stringify({ parts: 5, earned: 30, slots: { weapon: { id: 'verstaerker', q: 3, value: 0.6, roll: 0.5, bonus: [] }, shield: { id: 'zellen', q: 1, value: 0.2, roll: 0.5, bonus: [] } } }));
    resetMods(null, false);
    const s = modState();
    expect(s.parts).toBe(5 + QUALITY[3].cost + QUALITY[1].cost);
    expect(s.refunded).toBe(QUALITY[3].cost + QUALITY[1].cost);
    expect(Object.keys(s.ships)).toEqual([]);
    resetMods();
    if (!had) delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it('wirken im Kampf: Tempo, Schild, Hülle, Schaden und Raketen', () => {
    const mk = (mods: Record<string, number>) => {
      const g = new ShooterGame({ ...cfg(1, 5), loadout: { ship: 'mamba', weapon: 'puls', turret: 'puls', shield: 'leicht' }, mods }, 'pirate');
      g.resize(W, H);
      return g as unknown as { speed: number; shieldMax: number; damage: number; ammo: number; dashCdMax: number; wpn: { range: number } };
    };
    const a = mk({}), b = mk({ speed: 0.2, shield: 0.3, dmg: 0.25, missiles: 3, special: 0.2, velocity: 0.3 });
    expect(b.speed).toBeCloseTo(a.speed * 1.2, 5);
    expect(b.shieldMax).toBeCloseTo(a.shieldMax * 1.3, 5);
    expect(b.damage).toBeCloseTo(a.damage * 1.25, 5);
    expect(b.ammo).toBe(a.ammo + 3);
    expect(b.dashCdMax).toBeCloseTo(a.dashCdMax * 0.8, 5);
    expect(b.wpn.range).toBeCloseTo(a.wpn.range * 1.3, 5);
  });
});

describe('Kampf', () => {
  function play(side: 'pirate' | 'xenon', level: Level, gear: 1 | 2 | 3, auto: boolean, seed = 5, mode: Mode = 'normal', mutator: string | null = null, max = 600): { r: GameResult; g: ShooterGame } {
    const g = new ShooterGame(cfg(level, seed, { gear, mode, mutator }), side);
    g.resize(W, H);
    const r = run(g, () => { if (auto) g.autopilot(); else if (g.state.choosing) g.chooseCard(0); }, max);
    return { r, g };
  }

  it('Grundausstattung, Stufe 1: mit Autopilot zu gewinnen – inklusive Boss', () => {
    let wins = 0;
    for (let seed = 1; seed <= 4; seed++) {
      if (play('pirate', 1, 1, true, seed).r.success) wins++;
      if (play('xenon', 1, 1, true, seed).r.success) wins++;
    }
    // die gegnerischen Türme sind bewusst stark: der einfache Autopilot schafft etwa jede vierte Runde (Spieler besser)
    expect(wins).toBeGreaterThanOrEqual(2);
  });

  it('bessere Ausrüstung schont den Frachter', () => {
    let weak = 0, strong = 0;
    for (let seed = 1; seed <= 6; seed++) {
      // verlorene Runden zählen als verlorener Frachter (fällt der eigene Jäger früh, steht der Frachter noch heil da)
      const w = play('pirate', 2, 1, true, seed), s = play('pirate', 2, 3, true, seed);
      weak += w.r.success ? w.g.state.fHull : 0;
      strong += s.r.success ? s.g.state.fHull : 0;
    }
    expect(strong).toBeGreaterThanOrEqual(weak);
  });

  it('ohne aktives Fliegen deutlich schlechter, auf Stufe 3 verloren', () => {
    let idle = 0, auto = 0;
    for (let seed = 1; seed <= 4; seed++) { idle += play('pirate', 1, 1, false, seed).r.points; auto += play('pirate', 1, 1, true, seed).r.points; }
    expect(idle).toBeLessThan(auto);
    expect(play('pirate', 3, 1, false).r.success).toBe(false);
  });

  it('eine Runde dauert rund eine Minute oder länger', () => {
    const { g } = play('xenon', 1, 3, true);
    expect(g.state.time).toBeGreaterThan(45);
  });

  it('Endlos-Modus: mehrere Wellen, Wertung nach Wellen', () => {
    // Endlos dauert, bis der Frachter fällt – mit Schadensbremse und vollen Verbesserungen je nach Zufall 20 bis 60+
    // Wellen. Geprüft wird nur der Ablauf: ab der dritten Welle fällt der Frachter, dann muss nach Wellen gewertet werden.
    const g = new ShooterGame(cfg(1, 3, { gear: 3, mode: 'endless' }), 'pirate');
    g.resize(W, H);
    const wards = (g as unknown as { wards: { hull: number }[] }).wards;
    const r = run(g, () => { g.autopilot(); if (g.state.wave >= 3) for (const w of wards) w.hull = 0; }, 2400);
    expect(g.state.wave).toBeGreaterThanOrEqual(3);
    expect(r.lines[0][0]).toBe('Wellen');
  });

  // je Schiff ein Test (zusammen gut eine Minute, im Parallellauf mehr), am Ende die Bilanz über alle
  const tally = { wins: 0, rounds: 0 };
  it.each(SHIP_IDS)('alle Waffen, Türme und Schilde sind spielbar: %s', (ship) => {
    for (const [i, weapon] of WEAPON_IDS.entries()) {
      // ohne Bordkanonen (Träger) spielt die Waffe keine Rolle: eine Runde reicht
      if (!SHIPS[ship].x4.weapons && i > 0) continue;
      const lo = { ship, weapon, turret: TURRET_IDS[i % TURRET_IDS.length], shield: i % 2 ? 'schwer' : 'leicht' } as Loadout;
      const g = new ShooterGame({ ...cfg(1, 3), loadout: lo }, 'xenon');
      g.resize(W, H);
      const r = run(g, () => g.autopilot(), 600);
      expect(r.points).toBeGreaterThan(0);
      tally.rounds++;
      if (r.success) tally.wins++;
    }
  }, 120000);
  it('gut ein Drittel der Zusammenstellungen schafft auch der einfache Autopilot (die Türme sind bewusst stark)', () => {
    if (tally.rounds) expect(tally.wins).toBeGreaterThanOrEqual(tally.rounds * 0.3);
  });

  it('Zwei Sticks: rechts zielen und feuern, links Schub auch rückwärts', () => {
    const g = new ShooterGame({ ...cfg(1, 3), controls: 'zwei' }, 'xenon');
    g.resize(W, H);
    const a = g as unknown as { pvx: number; pvy: number; aimA: number; fireId: number | null; bullets: { from: string }[] };
    // rechter Stick nach oben bis über den Feuerring ausgelenkt: Blick nach oben, Bordkanonen feuern
    g.pointerDown(1, W * 0.65, H * 0.6);
    g.pointerMove(1, W * 0.65, H * 0.6 - 92);
    // linker Stick nach unten: Schub rückwärts, der Jäger blickt weiter nach oben
    g.pointerDown(2, W * 0.2, H * 0.6);
    g.pointerMove(2, W * 0.2, H * 0.6 + 70);
    for (let i = 0; i < 60; i++) g.update(DT);
    expect(a.fireId).toBe(1);
    expect(a.bullets.some((b) => b.from === 'p')).toBe(true);
    expect(Math.abs(a.aimA + Math.PI / 2)).toBeLessThan(0.2);
    expect(a.pvy).toBeGreaterThan(40);
    // loslassen: der Jäger driftet weiter
    g.pointerUp(2);
    g.pointerUp(1);
    const v0 = a.pvy;
    for (let i = 0; i < 30; i++) g.update(DT);
    expect(a.pvy).toBeGreaterThan(v0 * 0.6);
    expect(a.fireId).toBeNull();
  });

  it('Zwei Sticks: rechter Stick bleibt ganz im Bild und wandert nicht mit', () => {
    const g = new ShooterGame({ ...cfg(1, 3), controls: 'zwei' }, 'xenon');
    g.resize(W, H);
    const a = g as unknown as { aim: { ox: number; oy: number; kx: number } | null; fireId: number | null };
    // Daumen setzt dicht am rechten Rand auf: Mitte rückt so weit ein, dass der Kreis ganz im Bild liegt
    g.pointerDown(1, W - 20, H * 0.6);
    const ox = a.aim!.ox;
    expect(ox + 96).toBeLessThanOrEqual(W);
    // weit nach rechts über den Rand hinaus gezogen: die Mitte bleibt stehen, der Ausschlag ist voll, es wird gefeuert
    g.pointerMove(1, W + 200, H * 0.6);
    g.update(DT);
    expect(a.aim!.ox).toBe(ox);
    expect(a.aim!.kx).toBeCloseTo(1);
    expect(a.fireId).toBe(1);
    // zurück zur Mitte: kein Ausschlag mehr
    g.pointerMove(1, ox, H * 0.6);
    expect(Math.abs(a.aim!.kx)).toBeLessThan(0.05);
  });

  it('Zwei Sticks: rechter Stick lenkt stufenlos, voll am mittleren Ring ohne zu feuern, erst außen feuern', () => {
    const turned = (px: number) => {
      const g = new ShooterGame({ ...cfg(1, 3), controls: 'zwei' }, 'xenon');
      g.resize(W, H);
      const a = g as unknown as { aimA: number; fireId: number | null };
      a.aimA = -Math.PI / 2;
      // nach rechts auslenken: Drehung im Uhrzeigersinn, je weiter desto schneller
      g.pointerDown(1, W * 0.65, H * 0.6);
      g.pointerMove(1, W * 0.65 + px, H * 0.6);
      for (let i = 0; i < 6; i++) g.update(DT);
      return { d: a.aimA + Math.PI / 2, fire: a.fireId };
    };
    const small = turned(22), full = turned(68), edge = turned(92);
    expect(small.d).toBeGreaterThan(0);
    expect(full.d).toBeGreaterThan(small.d * 2);
    expect(full.fire).toBeNull();
    expect(edge.fire).toBe(1);
    expect(Math.abs(edge.d - full.d)).toBeLessThan(full.d * 0.05);
  });

  it('Klapperschlange: L-Türme schwenken nur in ihrem Bereich, auch spitz nach vorn über den Bug', () => {
    const g = new ShooterGame({ ...cfg(1, 3), loadout: { ship: 'klapperschlange', weapon: 'puls', turret: 'puls', shield: 'leicht', lturret: 'tau' } }, 'xenon');
    g.resize(W, H);
    const a = g as unknown as { px: number; py: number; aimA: number; enemies: { x: number; y: number; vx: number; vy: number; kind: string; hp: number; max: number }[]; pL: { rel: number; cd: number; flash: number }[]; bullets: { from: string }[] };
    expect(a.pL.length).toBe(4);
    // bis die ersten Gegner da sind
    for (let i = 0; i < 2000 && !a.enemies.length; i++) g.update(DT);
    const e = a.enemies[0];
    // unverwundbar festhalten, alle anderen Gegner entfernen
    const hold = (x: number, y: number) => { a.aimA = -Math.PI / 2; e.x = x; e.y = y; e.vx = e.vy = 0; e.hp = e.max = 1e9; a.enemies.length = 0; a.enemies.push(e); };
    // Ziel genau voraus: die Türme schwenken nach innen (negativ) und feuern
    let fired = false;
    for (let i = 0; i < 240; i++) { hold(a.px, a.py - 320); g.update(DT); fired ||= a.pL.some((t) => t.flash > 0); }
    expect(a.pL.every((t) => t.rel < -0.02 && t.rel >= (-25 * Math.PI) / 180 - 1e-9)).toBe(true);
    expect(fired).toBe(true);
    // Ziel genau hinter dem Schiff: außerhalb des Bereichs, die Türme kehren in Ruhestellung zurück
    for (let i = 0; i < 400; i++) { hold(a.px, a.py + 260); g.update(DT); }
    expect(a.pL.every((t) => Math.abs(t.rel) < 0.05)).toBe(true);
  });

  it('Turmbilder passen farblich zum Rumpf', () => {
    for (const t of ['puls', 'neutron', 'tau', 'plasma', 'boson']) {
      expect(turretArtName(t, 'split-dragon')).toContain('-hell-');
      expect(turretArtName(t, 'split-cobra')).toContain('-mittel');
    }
  });

  it('Bosonenlanze trifft sofort als Strahl', () => {
    const g = new ShooterGame({ ...cfg(1, 3), loadout: { ship: 'mamba', weapon: 'boson', turret: 'puls', shield: 'leicht' } }, 'xenon');
    g.resize(W, H);
    const a = g as unknown as { rails: unknown[]; bullets: { from: string }[] };
    const [fx, fy] = (g as unknown as { btnFire: [number, number] }).btnFire;
    g.pointerDown(1, fx, fy);
    g.update(DT);
    expect(a.rails.length).toBeGreaterThan(0);
    expect(a.bullets.some((b) => b.from === 'p')).toBe(false);
  });

  it('Besonderheiten laufen fehlerfrei', () => {
    for (const m of ['swarm', 'glass', 'ion', 'mines', 'bounty']) expect(play('xenon', 2, 2, true, 8, 'normal', m).r.points).toBeGreaterThan(0);
  });
});

describe('Rahmen: Punkte, Ziele, Rekorde', () => {
  it('Kombo und Punkte', () => {
    const s = new Score(1.5, 3);
    s.bump(); s.bump(); s.bump(); s.bump(); s.bump();
    expect(s.combo).toBe(3);
    expect(s.add(100)).toBe(450);
    s.update(3);
    expect(s.combo).toBe(1);
  });

  it('Ziele mit gleichem Startwert gleich', () => {
    const pool = [{ id: 'a', text: '' }, { id: 'b', text: '' }, { id: 'c', text: '' }, { id: 'd', text: '' }];
    expect(pickGoals(pool, rng(5)).map((g) => g.id)).toEqual(pickGoals(pool, rng(5)).map((g) => g.id));
  });

  it('Rekorde, Abzeichen und Freischalten', () => {
    resetRecords();
    expect(unlocked('ore', 4)).toBe(false);
    const res = (stars: 0 | 1 | 2 | 3, points: number, done: boolean): GameResult => ({ success: true, stars, score: 0, points, headline: '', lines: [], goals: [{ id: 'x', text: '', done }] });
    expect(recordResult('ore', 1, 'normal', res(3, 500, true)).newRecord).toBe(true);
    expect(recordResult('ore', 1, 'normal', res(2, 400, false)).newRecord).toBe(false);
    recordResult('ore', 2, 'normal', res(3, 900, false));
    expect(totalStars('ore')).toBe(6);
    expect(unlocked('ore', 4)).toBe(true);
    expect(unlocked('ore', 5)).toBe(false);
    expect(badgeCount('ore')).toBe(1);
  });
});

describe('Wertung: Sterne und Punkte nachvollziehbar', () => {
  it('Aufschlüsselung ergibt genau die Punkte (Kombo, Besonderheit, Bonus, Abzug)', () => {
    const s = new Score(1.3, 4);
    s.add(100, 'Abschüsse');
    s.bump(0.5);
    s.add(55, 'Abschüsse');
    s.add(17, 'Kristalle');
    s.bonus(33.3, 'Zeitbonus');
    s.penalty(20, 'Einstürze');
    const rows = s.breakdown();
    expect(rows.reduce((a, [, v]) => a + v, 0)).toBe(s.points);
    expect(rows.map(([k]) => k)).toEqual(['Abschüsse', 'Kristalle', 'Zeitbonus', 'Einstürze', 'Kombo-Bonus', 'Besonderheit ×1,3']);
    expect(rows.find(([k]) => k === 'Einstürze')![1]).toBe(-20);
  });

  it('jedes Spiel nennt drei Sterne-Bedingungen und schlüsselt die Punkte auf', () => {
    const games: MiniGame[] = [
      new PipesGame(cfg(1, 3)), new PipesGame(cfg(1, 3, { mode: 'chain' })), new OreGame(cfg(1, 3)), new GasGame(cfg(1, 3)),
      new CargoGame(cfg(1, 3)), new HighwayGame(cfg(1, 3)), new OrbitGame(cfg(1, 3)),
      new ShooterGame(cfg(1, 3), 'pirate'), new ShooterGame(cfg(1, 3, { mode: 'endless' }), 'xenon'),
    ];
    for (const g of games) {
      g.resize(W, H);
      expect(g.rules?.stars.length).toBe(3);
      expect(g.rules!.points.length).toBeGreaterThan(1);
      for (let i = 0; i < 600; i++) g.update(DT);
      const r = g.abort();
      expect(r.starRules?.length).toBe(3);
      expect((r.breakdown ?? []).reduce((a, [, v]) => a + v, 0)).toBe(r.points);
    }
  });

  it('Kampf: Sterne-Haken passen zu den vergebenen Sternen', () => {
    const g = new ShooterGame({ ...cfg(1, 5) }, 'xenon');
    g.resize(W, H);
    const r = run(g, () => g.autopilot(), 600);
    expect(r.starRules!.filter((q) => q.ok).length).toBe(r.stars);
    expect(r.breakdown!.some(([k]) => k === 'Abschüsse')).toBe(true);
  }, 30000);
});

describe('Schwere Hauptbatterie und Strahlenturm', () => {
  it('L-Hauptbatterie reicht mindestens doppelt so weit wie M (höchstens 1.500 × Reichweitenfaktor)', async () => {
    const { WEAPONS: W8, WEAPON_IDS: IDS, weaponGun, gameRange, RANGE_X } = await import('../src/minigames/loadout');
    for (const id of IDS) {
      const w = W8[id];
      if (w.group === 'schwer') continue;
      const m = gameRange(w.m, w.beam), l = gameRange(weaponGun(w, 'l'), w.beam);
      expect(l).toBeGreaterThanOrEqual(Math.min(2 * m, 1400 * RANGE_X));
      expect(l).toBeLessThanOrEqual(1501 * RANGE_X);
    }
  });

  it('schwere Waffen nur auf L-Plätzen; die Salve feuert drei Schuss, dann Pause', () => {
    const g = new ShooterGame({ ...cfg(1, 3), loadout: { ship: 'mamba', weapon: 'plasmasalve', turret: 'puls', shield: 'leicht' } }, 'xenon');
    expect((g as unknown as { wpnId: string }).wpnId).toBe('puls');
    const k = new ShooterGame({ ...cfg(1, 3), loadout: { ship: 'klapperschlange', weapon: 'plasmasalve', turret: 'puls', shield: 'leicht' } }, 'xenon');
    k.resize(W, H);
    const a = k as unknown as { wpn: { mag: number; interval: number; reload: number; range: number } };
    expect(a.wpn.mag).toBe(3);
    expect(a.wpn.interval).toBeCloseTo(1 / 3, 2);
    expect(a.wpn.reload).toBeCloseTo(3, 2);
    expect(a.wpn.range).toBeGreaterThan(1100);
  });

  it('Strahlenturm trifft als Dauerstrahl', () => {
    const g = new ShooterGame({ ...cfg(1, 3), loadout: { ship: 'cobra', weapon: 'puls', turret: 'strahl', shield: 'leicht' } }, 'xenon');
    g.resize(W, H);
    const a = g as unknown as { px: number; py: number; enemies: { x: number; y: number; vx: number; vy: number; hp: number; max: number }[]; tBeams: unknown[] };
    for (let i = 0; i < 2000 && !a.enemies.length; i++) g.update(DT);
    const e = a.enemies[0];
    let beams = 0;
    for (let i = 0; i < 120; i++) { e.x = a.px + 150; e.y = a.py; e.vx = e.vy = 0; e.hp = e.max = 1e6; a.enemies.length = 0; a.enemies.push(e); g.update(DT); beams += a.tBeams.length ? 1 : 0; }
    expect(beams).toBeGreaterThan(30);
    expect(e.hp).toBeLessThan(1e6);
  });
});

describe('Turmbefehle', () => {
  it('M-Türme greifen bei „M“ zuerst das Boot an, auch wenn ein Jäger näher ist; Wischen setzt den Befehl', () => {
    const g = new ShooterGame({ ...cfg(1, 3), loadout: { ship: 'cobra', weapon: 'puls', turret: 'puls', shield: 'leicht' } }, 'pirate');
    g.resize(W, H);
    const a = g as unknown as { px: number; py: number; aimA: number; enemies: { kind: string; x: number; y: number; vx: number; vy: number; hp: number; max: number }[]; pTur: { a: number }[]; orders: { m: string; g: string[] }; orderBtns: [string, number, number, number][] };
    for (let i = 0; i < 2000 && a.enemies.length < 2; i++) g.update(DT);
    const [e1, e2] = a.enemies;
    e1.kind = 'jaeger'; e2.kind = 'kanone';
    // die Cobra hat zwei Turmgruppen mit je eigenem Knopf: auf beiden per Wischen „M“ setzen
    for (const [k, bx, by] of a.orderBtns.filter(([q]) => q === 'g0' || q === 'g1')) {
      g.pointerDown(7, bx, by);
      g.pointerMove(7, bx + 60, by);
      g.pointerUp(7);
      expect(a.orders.g[Number(k.slice(1))]).toBe('M');
    }
    for (let i = 0; i < 90; i++) {
      Object.assign(e1, { x: a.px + 120, y: a.py, vx: 0, vy: 0, hp: 1e6, max: 1e6 });
      Object.assign(e2, { x: a.px - 200, y: a.py, vx: 0, vy: 0, hp: 1e6, max: 1e6 });
      a.enemies.length = 0; a.enemies.push(e1, e2);
      g.update(DT);
    }
    // Türme zeigen nach links (zum Boot), nicht nach rechts (zum Jäger)
    expect(a.pTur.every((t) => Math.cos(t.a) < -0.5)).toBe(true);
    g.setOrder('g0', 'alle'); g.setOrder('g1', 'alle');
  });

  it('„Strukturen“: Türme nehmen zuerst einen Geschützturm, auch wenn ein Jäger näher ist; Wischen schräg nach oben', () => {
    const g = new ShooterGame({ ...cfg(1, 3), loadout: { ship: 'cobra', weapon: 'puls', turret: 'puls', shield: 'leicht' } }, 'pirate');
    g.resize(W, H);
    const a = g as unknown as { px: number; py: number; enemies: { kind: string; x: number; y: number; vx: number; vy: number; hp: number; max: number }[]; pTur: { a: number }[]; orders: { m: string; g: string[] }; orderBtns: [string, number, number, number][] };
    for (let i = 0; i < 2000 && a.enemies.length < 2; i++) g.update(DT);
    const [e1, e2] = a.enemies;
    e1.kind = 'jaeger'; e2.kind = 'turret';
    // die Cobra hat zwei Turmgruppen mit je eigenem Knopf: auf beiden per Wischen „struktur“ setzen
    for (const [k, bx, by] of a.orderBtns.filter(([q]) => q === 'g0' || q === 'g1')) {
      g.pointerDown(7, bx, by);
      g.pointerMove(7, bx + 40, by - 40);
      g.pointerUp(7);
      expect(a.orders.g[Number(k.slice(1))]).toBe('struktur');
    }
    for (let i = 0; i < 90; i++) {
      Object.assign(e1, { x: a.px + 120, y: a.py, vx: 0, vy: 0, hp: 1e6, max: 1e6 });
      Object.assign(e2, { x: a.px - 200, y: a.py, vx: 0, vy: 0, hp: 1e6, max: 1e6 });
      a.enemies.length = 0; a.enemies.push(e1, e2);
      g.update(DT);
    }
    expect(a.pTur.every((t) => Math.cos(t.a) < -0.5)).toBe(true);
    g.setOrder('g0', 'alle'); g.setOrder('g1', 'alle');
  });

  it('Befehlsknöpfe sitzen ganz am linken Rand – auch mit Sicherheitsrand des Geräts – und die Auswahl bleibt im Bild', () => {
    for (const ship of ['cobra', 'klapperschlange', 'raptor'] as const) for (const safeL of [0, 44]) {
      const g = new ShooterGame({ ...cfg(1, 3), loadout: { ship, weapon: 'puls', turret: 'puls', shield: 'leicht' } }, 'pirate');
      (g as unknown as { safeL: number }).safeL = safeL;
      g.resize(W, H);
      const btns = (g as unknown as { orderBtns: [string, number, number, number][] }).orderBtns;
      expect(btns.length).toBeGreaterThan(0);
      for (const [, x, , r] of btns) {
        expect(x - r).toBeGreaterThanOrEqual(safeL + 4);
        expect(x - r).toBeLessThanOrEqual(safeL + 8);
        // aufgeklappte Auswahl fächert nur nach oben, rechts und unten: die Kreise direkt über und unter dem Knopf
        // (die am weitesten links) ragen nicht über den Rand
        expect(x - (r < 18 ? 17 : 19)).toBeGreaterThanOrEqual(safeL);
      }
    }
  });

  it('Träger: je Feuergruppe ein eigener Befehlsknopf; jede Gruppe folgt ihrem Befehl', () => {
    const g = new ShooterGame({ ...cfg(1, 3), loadout: { ship: 'raptor', weapon: 'puls', turret: 'puls', shield: 'leicht' } }, 'pirate');
    g.resize(W, H);
    const a = g as unknown as { px: number; py: number; aimA: number; enemies: { kind: string; x: number; y: number; vx: number; vy: number; hp: number; max: number }[]; pTur: { a: number; g?: number }[]; orders: { g: string[] }; orderBtns: [string, number, number, number][] };
    expect(a.orderBtns.map(([k]) => k)).toEqual(['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8', 'g9', 'g10']);
    for (let i = 0; i < 3000 && a.enemies.length < 2; i++) g.update(DT);
    const [e1, e2] = a.enemies;
    e1.kind = 'jaeger'; e2.kind = 'kanone';
    // Bug-Cluster (g0): M-Schiffe zuerst; die anderen alle
    g.setOrder('g0', 'M');
    for (let k = 1; k < 11; k++) g.setOrder(`g${k}`, 'alle');
    a.aimA = -Math.PI / 2;
    for (let i = 0; i < 120; i++) {
      // Jäger nah rechts am Bug, Boot weiter links am Bug
      Object.assign(e1, { x: a.px + 120, y: a.py - 520, vx: 0, vy: 0, hp: 1e6, max: 1e6 });
      Object.assign(e2, { x: a.px - 260, y: a.py - 520, vx: 0, vy: 0, hp: 1e6, max: 1e6 });
      a.enemies.length = 0; a.enemies.push(e1, e2);
      g.update(DT);
    }
    const bow = a.pTur.filter((t) => t.g === 0);
    expect(bow.every((t) => Math.cos(t.a) < -0.3)).toBe(true);
    expect(a.orders.g[0]).toBe('M');
    g.setOrder('g0', 'alle');
  });
});

describe('Entwicklungswerkzeug Gegnerstärke', () => {
  it('Faktor wirkt auf Hülle und Schild getrennt, ×1 entspricht den Grundwerten', async () => {
    const { enemyStats, enemyStatTable } = await import('../src/minigames/shooter');
    const base = enemyStats('jaeger', 1, { tune: { hull: 1, shield: 1 } });
    expect(Math.round(base.hp)).toBe(33);
    expect(Math.round(base.sh)).toBe(13);
    const t = enemyStats('jaeger', 1, { tune: { hull: 2.5, shield: 0.5 } });
    expect(t.hp).toBeCloseTo(base.hp * 2.5, 6);
    expect(t.sh).toBeCloseTo(base.sh * 0.5, 6);
    const boss = enemyStatTable(5, { hull: 1, shield: 1 }).find((r) => r.name === 'Boss')!;
    expect(Math.round(boss.hp)).toBe(792);
  });

  it('gemerkter Faktor wird begrenzt und gilt für neue Gegner', async () => {
    const { setEnemyTune, enemyTune, TUNE_MAX } = await import('../src/minigames/loadout');
    const had = 'localStorage' in globalThis, store = new Map<string, string>();
    if (!had) (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) };
    setEnemyTune({ hull: 500, shield: 2 });
    expect(enemyTune()).toEqual({ hull: TUNE_MAX, shield: 2 });
    setEnemyTune({ hull: 1, shield: 1 });
    expect(enemyTune()).toEqual({ hull: 1, shield: 1 });
    if (!had) delete (globalThis as { localStorage?: unknown }).localStorage;
  });

  it('Regler läuft logarithmisch von ×0,25 bis ×100, ×1 und ×100 genau erreichbar', async () => {
    const { tuneFromSlider, tuneToSlider } = await import('../src/minigames/loadout');
    expect(tuneFromSlider(0)).toBe(0.25);
    expect(tuneFromSlider(1000)).toBe(100);
    expect(tuneFromSlider(tuneToSlider(1))).toBeCloseTo(1, 6);
    expect(tuneFromSlider(tuneToSlider(10))).toBeCloseTo(10, 6);
    expect(tuneFromSlider(tuneToSlider(37.5))).toBeCloseTo(37.5, 6);
  });

  it('im laufenden Kampf verstellt: Gegner im Feld passen sich anteilig an', async () => {
    const { setEnemyTune } = await import('../src/minigames/loadout');
    const had = 'localStorage' in globalThis, store = new Map<string, string>();
    if (!had) (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) };
    setEnemyTune({ hull: 1, shield: 1 });
    const g = new ShooterGame(cfg(1, 7), 'pirate');
    const a = g as unknown as { enemies: { hp: number; max: number; sh: number; shMax: number }[] };
    for (let i = 0; i < 3000 && !a.enemies.length; i++) g.update(DT);
    const e = a.enemies[0];
    e.hp = e.max / 2;
    const max0 = e.max, sh0 = e.shMax;
    setEnemyTune({ hull: 3, shield: 0.5 });
    g.retune();
    expect(e.max).toBeCloseTo(max0 * 3, 6);
    expect(e.hp / e.max).toBeCloseTo(0.5, 6);
    expect(e.shMax).toBeCloseTo(sh0 * 0.5, 6);
    setEnemyTune({ hull: 1, shield: 1 });
    if (!had) delete (globalThis as { localStorage?: unknown }).localStorage;
  });
});

describe('Kampf: Schwärme kleiner Schiffe', () => {
  const make = (ship: 'mamba' | 'cobra' | 'klapperschlange', side: 'pirate' | 'xenon') =>
    new ShooterGame({ ...cfg(3, 5), loadout: { ship, weapon: 'puls', turret: 'puls', shield: 'leicht', lturret: 'tau' } } as never, side);
  it('Mamba gegen Piraten ohne eigenen Schwarm (Xenon schicken von Anfang an einen), stärkere Schiffe mit wachsenden Schwärmen', () => {
    expect(make('mamba', 'pirate').swarmSize(0)).toBe(0);
    expect(make('mamba', 'xenon').swarmSize(0)).toBeGreaterThanOrEqual(6);
    const z = make('klapperschlange', 'xenon');
    expect(z.swarmSize(0)).toBeGreaterThanOrEqual(10);
    expect(z.swarmSize(4)).toBeGreaterThan(z.swarmSize(0));
    expect(z.swarmSize(9)).toBeLessThanOrEqual(40);
    expect(make('cobra', 'pirate').swarmSize(0)).toBeGreaterThanOrEqual(6);
  });
  it('starke Schiffe: mehrere Schwärme gleichzeitig aus verschiedenen Richtungen, je mindestens sechs Schiffe', () => {
    const z = make('klapperschlange', 'xenon');
    expect(z.swarms(0).length).toBeGreaterThanOrEqual(2);
    expect(z.swarms(4).length).toBeGreaterThanOrEqual(3);
    for (const i of [0, 2, 4]) { expect(z.swarms(i).reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(z.swarmSize(i)); expect(Math.min(...z.swarms(i))).toBeGreaterThanOrEqual(6); }
    expect(make('mamba', 'pirate').swarms(0)).toEqual([]);
    // im Spiel: die Schwärme stehen gemeinsam in der Warteschlange, alle innerhalb von zwei Sekunden, verschiedene Richtungen
    const g = z as unknown as { update(dt: number): void; reinforce: { t: number; from: number; swarm?: boolean }[]; wave: number };
    for (let k = 0; k < 4000 && g.wave < 0; k++) g.update(DT);
    const sw = g.reinforce.filter((r) => r.swarm);
    expect(sw.length).toBe(z.swarms(0).length);
    expect(Math.max(...sw.map((r) => r.t)) - Math.min(...sw.map((r) => r.t))).toBeLessThan(2);
    expect(new Set(sw.map((r) => r.from)).size).toBe(sw.length);
  });
  it('Zerstörer gegen Xenon: in der ersten Welle mehr Xenon N als Xenon M', () => {
    const g = make('klapperschlange', 'xenon') as unknown as { waveKinds(i: number): string[]; swarmSize(i: number): number };
    const k = g.waveKinds(0), n = k.filter((x) => x === 'n').length + g.swarmSize(0), m = k.filter((x) => x === 'm').length;
    expect(n).toBeGreaterThan(m * 2);
  });
});

describe('Kampf: PC-Steuerung mit Maus und Tastatur', () => {
  it('Schiff dreht zur Maus, W fliegt vorwärts, A seitwärts, Linksklick feuert, Berührung schaltet zurück', () => {
    const g = new ShooterGame(cfg(1, 3), 'pirate');
    g.resize(1280, 800);
    const a = g as unknown as { px: number; py: number; pvx: number; pvy: number; aimA: number; camX: number; camY: number; zoom: number; pc: boolean; fireId: number | null };
    g.update(DT);
    // Maus rechts vom Schiff (Bildschirmkoordinaten aus Weltposition)
    const sx = (a.px + 400 - a.camX) * a.zoom, sy = (a.py - a.camY) * a.zoom;
    g.mouse('move', sx, sy, -1);
    expect(a.pc).toBe(true);
    for (let i = 0; i < 120; i++) { g.mouse('move', (a.px + 400 - a.camX) * a.zoom, (a.py - a.camY) * a.zoom, -1); g.update(DT); }
    expect(Math.abs(a.aimA)).toBeLessThan(0.15);
    expect(g.key('KeyW', true, false)).toBe(true);
    for (let i = 0; i < 40; i++) g.update(DT);
    expect(a.pvx).toBeGreaterThan(40);
    g.key('KeyW', false, false);
    const vy0 = a.pvy;
    g.key('KeyA', true, false);
    for (let i = 0; i < 40; i++) g.update(DT);
    g.key('KeyA', false, false);
    expect(a.pvy).toBeLessThan(vy0 - 10); // links strafen bei Blick nach rechts = nach oben
    g.mouse('down', sx, sy, 0);
    g.update(DT);
    expect(a.fireId).not.toBeNull();
    g.mouse('up', sx, sy, 0);
    g.update(DT);
    expect(a.fireId).toBeNull();
    expect(g.key('KeyQ', true, false)).toBe(false);
    g.pointerDown(1, 100, 600);
    expect(a.pc).toBe(false);
  });
});

describe('Schiffsmodifikationen: Testphase', () => {
  it('außergewöhnlich bis +100 % (weniger-ist-besser bis −75 %), Zerlegen gibt alles zurück', async () => {
    const { MOD_TEST, REFUND } = await import('../src/minigames/mods');
    if (!MOD_TEST) return;
    expect(REFUND).toBe(1);
    expect(modRange('verstaerker', 3)).toEqual([0.5, 1]);
    expect(modRange('fokus', 3)[1]).toBe(0.75);
    expect(refundOf(3)).toBe(QUALITY[3].cost);
  });
});

describe('Kampf: Raketen, Raketenarten und der Bomber Wolf', () => {
  type M = { x: number; y: number; vx: number; vy: number; target: unknown; life: number; dmg: number; mini?: boolean; def: { name: string } };
  type E = { x: number; y: number; vx: number; vy: number; hp: number; max: number; sh: number; shMax: number; shT: number; kind: string; r: number };
  type G = {
    update(dt: number): void; ammo: number; ammoMax: number; missileCd: number; missileCdMax: number; missiles: M[]; enemies: E[]; launchers: number[];
    missileDmg: number; damage: number; fireMissiles(free?: boolean): boolean; doSpecial(): void; dashCd: number; pickups: { x: number; y: number; kind: string; life: number }[];
    px: number; py: number; spawnWave(): void; wave: number; power: number;
  };
  const make = (lo: Partial<Loadout>, side: 'pirate' | 'xenon' = 'pirate') => {
    const g = new ShooterGame({ ...cfg(1, 4), loadout: { ship: 'mamba', weapon: 'puls', turret: 'puls', shield: 'leicht', ...lo } } as never, side);
    g.resize(390, 844);
    return g as unknown as G;
  };
  // Gegner, der still vor dem Jäger steht
  const dummy = (g: G, kind = 'jaeger', dx = 0, dy = -160): E => {
    for (let i = 0; i < 3000 && !g.enemies.length; i++) g.update(DT);
    const e = g.enemies[0];
    g.enemies.length = 0;
    (g as unknown as { eMissiles: unknown[] }).eMissiles.length = 0;
    Object.assign(e, { kind, x: g.px + dx, y: g.py + dy, vx: 0, vy: 0, hp: 1e6, max: 1e6, sh: 100, shMax: 100, shT: 0, mslCd: 1e9 });
    g.enemies.push(e);
    g.missileCd = 0;
    return e;
  };

  it('eine Lenkrakete trifft etwa so hart wie die Bosonenlanze (S) – deutlich mehr als bisher (34)', () => {
    const g = make({ missile: 'lenk' });
    const boson = make({ weapon: 'boson' });
    expect(g.missileDmg).toBeGreaterThan(100);
    expect(g.missileDmg / boson.damage).toBeGreaterThan(0.8);
    expect(g.missileDmg / boson.damage).toBeLessThan(1.25);
    // mit besserer Ausrüstung mehr
    const top = new ShooterGame({ ...cfg(1, 4, { gear: 3 }), loadout: { ship: 'mamba', weapon: 'puls', turret: 'puls', shield: 'leicht' } } as never, 'pirate') as unknown as G;
    expect(top.missileDmg).toBeGreaterThan(g.missileDmg * 1.5);
  });

  it('Fundstücke: Raketen +50 % (mindestens 4), Munitionskiste füllt das Lager; Nachschub je Welle +25 %', () => {
    const g = make({ ship: 'wolf' });
    expect(g.ammoMax).toBe(40);
    g.ammo = 0;
    g.pickups.push({ x: g.px, y: g.py, kind: 'missile', life: 5 });
    g.update(DT);
    expect(g.ammo).toBe(20);
    g.pickups.push({ x: g.px, y: g.py, kind: 'ammo', life: 5 });
    g.update(DT);
    expect(g.ammo).toBe(40);
    g.ammo = 0;
    for (let i = 0; i < 3000 && g.wave < 0; i++) g.update(DT);
    g.spawnWave();
    expect(g.ammo).toBe(10);
  });

  it('Wolf: drei Werfer, sechs Raketen je Salve, halbe Nachladezeit, Raketenschwarm feuert zwölf ohne zu warten', () => {
    const g = make({ ship: 'wolf' });
    const mamba = make({});
    expect(g.launchers).toHaveLength(3);
    expect(g.missileCdMax).toBeCloseTo(mamba.missileCdMax / 2, 6);
    dummy(g);
    expect(g.fireMissiles()).toBe(true);
    expect(g.missiles).toHaveLength(6);
    expect(g.ammo).toBe(34);
    expect(g.fireMissiles()).toBe(false); // lädt nach
    g.dashCd = 0;
    g.doSpecial();
    expect(g.missiles).toHaveLength(18);
    expect(g.ammo).toBe(22);
    // starke Raketen zählen bei der Gegnerstärke mit
    expect(g.power).toBeGreaterThan(1);
  });

  it('Raketenarten: schwere (2 Plätze, Druckwelle), Schwarm (zerfällt in 4), Stör (Schild aus und bleibt 5 s unten)', () => {
    const heavy = make({ ship: 'wolf', missile: 'schwer' });
    const e = dummy(heavy);
    heavy.fireMissiles();
    expect(heavy.ammo).toBe(40 - 12);
    const near = { ...e, x: e.x + 30, hp: 1e6, max: 1e6 };
    heavy.enemies.push(near as E);
    for (let i = 0; i < 200 && heavy.missiles.length; i++) heavy.update(DT);
    expect(near.hp + near.sh).toBeLessThan(1e6 + 100); // Druckwelle hat den Nachbarn getroffen

    const sw = make({ ship: 'wolf', missile: 'schwarm' });
    dummy(sw, 'jaeger', 0, -600);
    sw.fireMissiles();
    expect(sw.missiles).toHaveLength(6);
    for (let i = 0; i < 25; i++) sw.update(DT);
    expect(sw.missiles.filter((m) => m.mini).length).toBe(24);

    const st = make({ missile: 'stoer' });
    const t = dummy(st);
    st.fireMissiles();
    for (let i = 0; i < 200 && st.missiles.length; i++) st.update(DT);
    expect(t.sh).toBe(0);
    for (let i = 0; i < Math.round(3.5 / DT); i++) st.update(DT);
    expect(t.sh).toBe(0); // nach 3,5 s noch immer unten (normal: lädt nach 3 s wieder)
  });

  it('jede Rakete hat ihre Rolle: Reichweite, Zielwahl, Zielklassen, Schilde, Störung', async () => {
    const { MISSILES } = await import('../src/minigames/loadout');
    const reach = (id: keyof typeof MISSILES) => MISSILES[id].v * MISSILES[id].life;
    expect(reach('lenk')).toBeGreaterThan(reach('schwarm') * 3);
    expect(reach('lenk')).toBeGreaterThan(reach('schwer'));
    // Lenkrakete nimmt das Ziel vor dem Bug, auch wenn ein anderes näher (hinter dem Schiff) ist
    const g = make({ missile: 'lenk' }) as unknown as G & { aimA: number };
    const far = dummy(g, 'jaeger', 0, -1500);
    const behind = { ...far, x: g.px, y: g.py + 200 } as E;
    g.enemies.push(behind);
    g.aimA = -Math.PI / 2;
    g.fireMissiles();
    expect(g.missiles.every((m) => m.target === far)).toBe(true);
    // schwere Rakete: gegen Jäger schwach, gegen Boote stark
    const hv = make({ missile: 'schwer', ship: 'wolf' });
    const jg = dummy(hv, 'jaeger', 0, -200);
    jg.sh = 0;
    hv.fireMissiles();
    for (let i = 0; i < 300 && hv.missiles.length; i++) hv.update(DT);
    const vsS = 1e6 - jg.hp;
    const hv2 = make({ missile: 'schwer', ship: 'wolf' });
    const kb = dummy(hv2, 'kanone', 0, -200);
    kb.sh = 0;
    hv2.fireMissiles();
    for (let i = 0; i < 300 && hv2.missiles.length; i++) hv2.update(DT);
    // wie viele Raketen der Salve den Jäger treffen, hängt etwas vom Zufall ab: deutlich mehr gegen Boote reicht
    expect(1e6 - kb.hp).toBeGreaterThan(vsS * 2);
    // Störrakete stört die Waffen
    const st = make({ missile: 'stoer' });
    const t = dummy(st) as E & { cd: number };
    st.fireMissiles();
    for (let i = 0; i < 300 && st.missiles.length; i++) st.update(DT);
    expect(t.cd).toBeGreaterThan(2);
  });

  it('Lenkung auf Abfangkurs: Lenkraketen treffen ein quer fliegendes Ziel zügig, statt es zu umkreisen', () => {
    for (const [missile, maxT] of [['lenk', 2.5], ['stoer', 2.5]] as const) {
      const g = make({ ship: 'wolf', missile });
      const e = dummy(g, 'jaeger', -300, -500);
      // Ziel fliegt quer mit Jäger-Tempo
      const hits: number[] = [];
      g.fireMissiles();
      const n0 = g.missiles.length;
      let t = 0;
      for (let i = 0; i < 400 && g.missiles.length; i++) {
        e.x += 180 * DT;
        e.vx = 180; e.vy = 0;
        const before = g.missiles.length;
        g.update(DT);
        t += DT;
        for (let k = g.missiles.length; k < before; k++) hits.push(t);
      }
      expect(hits.length, missile).toBe(n0);
      expect(Math.max(...hits), missile).toBeLessThan(maxT);
    }
  });

  it('Wolf ist wählbar und gilt als S-Schiff mit Bild-Werferlagen', async () => {
    const { SHIPS } = await import('../src/minigames/loadout');
    expect(SHIP_IDS).toContain('wolf');
    expect(SHIPS.wolf.cls).toBe('S');
    expect(SHIPS.wolf.special).toBe('salvo');
    expect(SHIPS.wolf.launcherPos).toHaveLength(SHIPS.wolf.x4.launchers);
  });
});

describe('Kampf: Kha’ak', () => {
  type E = { kind: string; x: number; y: number; vx: number; vy: number; hp: number; max: number; sh: number; shMax: number; shT: number; cl?: number; kyT?: number; jumpCd?: number; ang: number; r: number; weapon?: string; parent?: unknown; target: string; brood?: number; broodT?: number; cd: number };
  type G = {
    resize(w: number, h: number): void; update(dt: number): void; swarmSize(i: number): number;
    enemies: E[]; clusters: Map<number, unknown>; px: number; py: number; fx1: number; fy1: number; shield: number; shieldMax: number;
    damageEnemy(e: E, dmg: number): void; fireKyon(e: E, a: number, dmg: number): void;
    spawnBoss(mini?: boolean): void; spawnCluster(n: number, x: number, y: number, kind?: string): void; rails: { color: string }[]; enemyDmg: number; dashT: number;
  };
  const make = (level: Level = 1) => {
    const g = new ShooterGame(cfg(level, 4), 'khaak') as unknown as G;
    g.resize(W, H);
    for (let i = 0; i < 3000 && !g.enemies.length; i++) g.update(DT);
    g.enemies.length = 0;
    g.clusters.clear();
    return g;
  };

  it('eigener Titel und eigene Regeln (im Menü: siehe e2e)', () => {
    const g = new ShooterGame(cfg(1, 3), 'khaak');
    expect(g.eyebrow).toBe('Kha’ak');
    expect(g.rules.points[0]).toContain('Späher');
  });

  it('Grundausstattung, Stufe 1: die Wellen vor dem Brutschiff sind mit Autopilot zu überstehen', () => {
    // Das Brutschiff selbst ist bewusst ein Prüfstein für den Spieler (Späherstrom, bis die Kammern zerstört sind) – der
    // einfache Autopilot ist dafür kein Maßstab. Geprüft wird, dass man bis zur letzten Welle kommt.
    let reached = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const g = new ShooterGame(cfg(1, seed), 'khaak') as unknown as { resize(w: number, h: number): void; update(dt: number): void; autopilot(): void; result(): unknown; wave: number; nWaves: number };
      g.resize(W, H);
      for (let t = 0; t < 400 && !g.result() && g.wave < g.nWaves - 1; t += DT) { g.autopilot(); g.update(DT); }
      if (g.wave >= g.nWaves - 1) reached++;
    }
    expect(reached).toBeGreaterThanOrEqual(4);
  });

  it('Brutschiff: Kyon-Türme mit großer Reichweite und doppelter Stärke, zähe Brutkapseln; Zerstörer: vier Türme einfach', () => {
    type T = { kind: string; parent?: { mini?: boolean }; weapon?: string; max: number; beamLen?: number; beamK?: number };
    const g = make(3) as unknown as { spawnBoss(mini?: boolean): void; enemies: T[] };
    g.spawnBoss(false);
    const lasers = g.enemies.filter((e) => e.weapon === 'laser'), pods = g.enemies.filter((e) => e.weapon === 'brut');
    expect(lasers.length).toBe(2);
    expect(lasers.every((e) => e.beamK === 2 && e.beamLen! > 1.5 * 600)).toBe(true);
    const plain = make(3) as unknown as typeof g;
    plain.spawnBoss(true);
    const z = plain.enemies.filter((e) => e.weapon === 'laser');
    expect(z.length).toBe(4);
    // zwei Türme am Brutschiff zusammen so stark wie vier am Zerstörer, und weiter reichend
    expect(lasers.reduce((a, e) => a + e.beamK!, 0)).toBe(z.reduce((a, e) => a + (e.beamK ?? 1), 0));
    expect(lasers[0].beamLen!).toBeGreaterThan(z[0].beamLen!);
    const turret = plain.enemies.find((e) => e.kind === 'turret' && e.weapon === 'laser')!;
    expect(pods[0].max).toBeGreaterThan(turret.max * 1.8);
  });

  it('nur Kha’ak-Schiffe, Späher immer in Clustern', () => {
    const g = new ShooterGame(cfg(1, 4), 'khaak') as unknown as G;
    g.resize(W, H);
    for (let i = 0; i < 60 * 12; i++) g.update(DT);
    expect(g.enemies.length).toBeGreaterThan(0);
    for (const e of g.enemies) expect(['ks', 'kj', 'ka', 'kk']).toContain(e.kind);
    expect(g.swarmSize(0)).toBeGreaterThanOrEqual(4);
  });

  it('Cluster-Größen: Späher 4, 9 oder 25, Jäger höchstens 9 – lückenlos gefüllte Dreiecke', () => {
    for (const n of [4, 9, 25]) {
      const lay = clusterLayout(n, 10), p = lay.ships;
      expect(p).toHaveLength(n);
      // keine Lücke: alle umgedrehten Felder sind mit (rückwärts fliegenden) Schiffen besetzt
      expect(lay.mass).toHaveLength(0);
      const k = Math.sqrt(n);
      expect(p.filter((q) => q.flip)).toHaveLength((k * (k - 1)) / 2);
      expect(Math.abs(p.reduce((a, q) => a + q.y, 0) / n)).toBeLessThan(1e-9);
      // Spitze vorn: genau ein Schiff ganz vorn, mittig, vorwärts
      const front = Math.min(...p.map((q) => q.y));
      const tip = p.filter((q) => Math.abs(q.y - front) < 1e-6);
      expect(tip).toHaveLength(1);
      expect(Math.abs(tip[0].x)).toBeLessThan(1e-9);
      expect(tip[0].flip).toBe(false);
      // symmetrisch und dicht: Nachbarn berühren sich, überlappen aber nicht
      for (const a of p) expect(p.some((b) => Math.abs(b.x + a.x) < 1e-6 && Math.abs(b.y - a.y) < 1e-6 && b.flip === a.flip)).toBe(true);
      for (const [i, a] of p.entries()) for (const b of p.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(10 / Math.sqrt(3) - 1e-6);
      for (const a of p) expect(Math.min(...p.filter((b) => b !== a).map((b) => Math.hypot(a.x - b.x, a.y - b.y)))).toBeLessThan(10 / Math.sqrt(3) + 1e-6);
    }
    expect(clusterSlots(4, 10).filter((q) => q[2])).toHaveLength(1);
    // andere Anzahlen: übrige Felder füllt Kristallmasse
    expect(clusterLayout(7, 10).mass).toHaveLength(2);
    expect(khaakClusters(40, 3, true)).toEqual([25, 9, 4]);
    expect(khaakClusters(40, 3, false)).toEqual([9, 9, 9]);
    expect(khaakClusters(5, 2)).toEqual([4]);
    for (const n of [3, 4, 9, 14, 20, 30]) for (const c of jaegerClusters(n)) expect([4, 9]).toContain(c);
    expect(jaegerClusters(20)).toEqual([9, 9]);
    expect(jaegerClusters(8)).toEqual([4, 4]);
  });

  it('Größen im Verhältnis zur Mamba: Späher etwa ein Drittel, Jäger gut zwei Drittel', () => {
    const g = make();
    g.spawnCluster(4, g.px, g.py - 900);
    g.spawnCluster(4, g.px, g.py - 1200, 'kj' as never);
    const ks = g.enemies.find((e) => e.kind === 'ks')!, kj = g.enemies.find((e) => e.kind === 'kj')!;
    expect(ks.r).toBeLessThan(kj.r);
    // Bildgröße: Späher ~ ein Drittel, Jäger ~ zwei Drittel bis drei Viertel der Mamba (Bild 40 px, Schiff ~34 px)
    expect(ks.r * 2.25 * 0.73).toBeGreaterThan(34 / 3 - 2);
    expect(ks.r * 2.25 * 0.73).toBeLessThan(34 / 3 + 3);
    expect(kj.r * 2.6 * 0.93).toBeGreaterThan(34 * 0.66);
    expect(kj.r * 2.6 * 0.93).toBeLessThan(34 * 0.8);
  });

  it('starke Schiffe: Jäger in Clustern zu höchstens 9, mehrere zugleich', () => {
    const g = new ShooterGame({ ...cfg(3, 5), loadout: { ship: 'klapperschlange', weapon: 'puls', turret: 'puls', shield: 'leicht', lturret: 'tau' } } as never, 'khaak') as unknown as G & { reinforce: { kinds: string[]; swarm?: boolean; t: number }[]; spawnWave(): void };
    g.resize(W, H);
    g.spawnWave(); g.spawnWave(); g.spawnWave();
    const jc = g.reinforce.filter((q) => q.swarm && q.kinds[0] === 'kj');
    expect(jc.length).toBeGreaterThanOrEqual(2);
    for (const q of jc) expect([4, 9]).toContain(q.kinds.length);
    const sc = g.reinforce.filter((q) => q.swarm && q.kinds[0] === 'ks');
    for (const q of sc) expect([4, 9, 25]).toContain(q.kinds.length);
  });

  it('Cluster fliegt geschlossen und feuert nicht; ein Treffer lässt ihn aufbrechen', () => {
    const g = make();
    g.spawnCluster(7, g.px, g.py - 1500);
    expect(g.enemies.filter((e) => e.cl != null)).toHaveLength(7);
    const before = g.enemies.map((e) => Math.hypot(e.x - g.enemies[0].x, e.y - g.enemies[0].y));
    for (let i = 0; i < 60; i++) g.update(DT);
    // Abstände in der Wabe bleiben (bis auf die Drehung) gleich
    const after = g.enemies.map((e) => Math.hypot(e.x - g.enemies[0].x, e.y - g.enemies[0].y));
    for (const [i, d] of before.entries()) expect(Math.abs(after[i] - d)).toBeLessThan(6);
    expect(g.enemies.every((e) => e.cl != null)).toBe(true);
    g.damageEnemy(g.enemies[3], 1);
    expect(g.enemies.every((e) => e.cl == null)).toBe(true);
    expect(g.clusters.size).toBe(0);
  });

  it('Cluster bricht kurz vor dem Ziel von selbst auf', () => {
    const g = make();
    g.spawnCluster(5, g.fx1, g.fy1 - 600);
    for (let i = 0; i < 60 * 6 && g.clusters.size; i++) g.update(DT);
    expect(g.clusters.size).toBe(0);
    expect(g.enemies.some((e) => e.cl != null)).toBe(false);
  });

  it('Kyon-Strahl trifft sofort entlang der Linie und brennt Schilde 1,5-mal so schnell', () => {
    const g = make();
    g.dashT = 0;
    g.spawnCluster(1, g.px, g.py - 200);
    const e = g.enemies[0];
    e.cl = undefined;
    const sh0 = g.shield;
    g.fireKyon(e, Math.atan2(g.py - e.y, g.px - e.x), 10);
    expect(sh0 - g.shield).toBeCloseTo(10 * g.enemyDmg * 1.5, 5);
    expect(g.rails.at(-1)!.color).toBe('#b45cff');
    // daneben: kein Treffer
    const sh1 = g.shield;
    g.fireKyon(e, Math.atan2(g.py - e.y, g.px - e.x) + 0.6, 10);
    expect(g.shield).toBe(sh1);
  });

  it('Kha’ak-Jäger lädt den Strahl erst sichtbar auf, bevor er trifft', () => {
    const g = make();
    g.spawnCluster(1, g.px, g.py - 150);
    const e = g.enemies[0];
    Object.assign(e, { kind: 'kj', cl: undefined, ang: Math.PI / 2, cd: 0, target: 'p', hp: 1e6, max: 1e6 });
    let charged = false;
    for (let i = 0; i < 60 && !g.rails.length; i++) { g.update(DT); if (e.kyT != null) charged = true; }
    expect(charged).toBe(true);
  });

  it('Abfangjäger springt nach einem Treffer per Phasensprung zur Seite', () => {
    const g = make();
    g.spawnCluster(1, g.px, g.py - 250);
    const e = g.enemies[0];
    Object.assign(e, { kind: 'ka', cl: undefined, hp: 1e6, max: 1e6, sh: 0, jumpCd: 0 });
    const x0 = e.x, y0 = e.y;
    g.damageEnemy(e, 1);
    g.update(DT);
    expect(Math.hypot(e.x - x0, e.y - y0)).toBeGreaterThan(80);
    expect(e.jumpCd).toBeGreaterThan(3);
  });

  it('Korvette entlässt aus ihren Brutkästen einen Vierer-Cluster Späher', () => {
    const g = make();
    g.spawnCluster(1, g.px + 900, g.py - 900);
    const e = g.enemies[0];
    Object.assign(e, { kind: 'kk', cl: undefined, hp: 1e6, max: 1e6, broodT: 0.01 });
    g.update(DT);
    expect(g.enemies.filter((q) => q.kind === 'ks').length).toBe(4);
    expect(g.clusters.size).toBe(1);
    expect(e.brood).toBe(1);
  });

  it('Brutschiff: Kyon-Türme und Brutkammern, die laufend Späher ausbrüten (mit Obergrenze)', () => {
    const g = make();
    g.spawnBoss();
    const turrets = g.enemies.filter((e) => e.parent && !(e as { sys?: string }).sys);
    expect(turrets.map((t) => t.weapon).sort()).toEqual(['brut', 'brut', 'laser', 'laser']);
    const scouts = () => g.enemies.filter((e) => e.kind === 'ks').length;
    const s0 = scouts();
    for (const t of turrets) if (t.weapon === 'brut') t.cd = 0;
    g.update(DT);
    // jede Kammer: ein oder zwei Späher
    expect(scouts() - s0).toBeGreaterThanOrEqual(2);
    expect(scouts() - s0).toBeLessThanOrEqual(4);
    // ein Strom: nach 20 s Dutzende Späher der Brut – aber nie mehr als die Obergrenze (Stufe 1: 40)
    const bred = () => g.enemies.filter((e) => e.kind === 'ks' && (e as { bred?: boolean }).bred).length;
    let most = 0;
    for (let i = 0; i < 60 * 20; i++) { g.update(DT); most = Math.max(most, bred()); }
    expect(most).toBeGreaterThanOrEqual(25);
    expect(most).toBeLessThanOrEqual(40);
  });

  it('Zerstörer als Großziel: vier Kyon-Türme auf den Sockellöchern an Bug und Heck', () => {
    const g = make();
    g.spawnBoss(true);
    const t = g.enemies.filter((e) => e.parent && !(e as { sys?: string }).sys) as unknown as { weapon: string; ox: number; oy: number }[];
    expect(t.map((q) => q.weapon)).toEqual(['laser', 'laser', 'laser', 'laser']);
    // je zwei links und rechts der Mittellinie, zwei vorn und zwei hinten
    expect(t.filter((q) => q.ox < 0).length).toBe(2);
    expect(t.filter((q) => q.oy < 0).length).toBe(2);
  });
});

describe('Kampf: Nachladen, Thermal-Desintegrator, Turmreichweite', () => {
  type T = { wpn: { reload: number }; enemies: { kind: string; hp: number; max: number; sh: number; shMax: number; x: number; y: number; r: number }[]; damageEnemy(e: unknown, d: number, b?: number, h?: number): void; makeEnemy(k: string, x: number, y: number): { hp: number; sh: number; x: number; y: number } };
  const mk = (weapon: string) => new ShooterGame({ ...cfg(1, 3), loadout: { ship: 'mamba', weapon, turret: 'puls', shield: 'leicht' } as Loadout }, 'pirate') as unknown as T;

  it('Nachladen dauert im Spiel etwa so lange wie in X4 (nicht mehr um den Spieltakt gestreckt)', () => {
    // Schrotbatterie S: im Spiel bewusst kürzer als in X4 (2,8 s statt 5 s – sonst zu behäbig) → gut 2,6 s
    expect(mk('schrot').wpn.reload).toBeLessThan(3);
    expect(mk('schrot').wpn.reload).toBeGreaterThan(2);
    expect(mk('tau').wpn.reload).toBeLessThan(4);
  });

  it('Thermal-Desintegrator: 40 % gehen am Schild vorbei sofort auf die Hülle', () => {
    const g = mk('thermal');
    const e = g.makeEnemy('kanone', 0, 0);
    e.sh = 100; e.hp = 100;
    g.damageEnemy(e, 50, 0.3, 0.4);
    expect(e.hp).toBeCloseTo(80); // 20 auf die Hülle
    expect(e.sh).toBeCloseTo(70); // 30 auf den Schild
    // normale Waffe: alles erst auf den Schild
    const f = g.makeEnemy('kanone', 0, 0);
    f.sh = 100; f.hp = 100;
    g.damageEnemy(f, 50);
    expect(f.hp).toBe(100);
  });

  it('gegnerische Türme schießen weiter als der Pulslaser reicht', () => {
    const g = new ShooterGame(cfg(1, 3), 'xenon') as unknown as T & { update(dt: number): void; resize(w: number, h: number): void; spawnBoss(): void; px: number; py: number; bullets: { from: string; life: number; vx: number; vy: number }[]; hull: number };
    g.resize(W, H);
    for (let i = 0; i < 60; i++) g.update(DT);
    g.enemies = [];
    g.spawnBoss();
    const boss = g.enemies.find((e) => e.kind === 'boss')!;
    // Jäger 500 Punkte entfernt: Laser- oder Plasmatürme feuern trotzdem
    let fired = false;
    for (let i = 0; i < 60 * 8 && !fired; i++) {
      g.px = boss.x; g.py = boss.y + 500; g.hull = 100;
      g.update(DT);
      fired = g.bullets.some((b) => b.from === 'e' && Math.hypot(b.vx, b.vy) * b.life > 480) || (g.enemies as unknown as { beamT?: number }[]).some((q) => (q.beamT ?? 0) > 0);
    }
    expect(fired).toBe(true);
  });
});

describe('Staffel', () => {
  type W = { state: string; x: number; y: number; hp: number; max: number; t: number; tgt: unknown; slot: number };
  type G = { px: number; py: number; aimA: number; wings: W[]; enemies: { kind: string; x: number; y: number; vx: number; vy: number; hp: number; max: number }[]; bullets: { from: string }[]; orderBtns: [string, number, number, number][]; orders: { w: string }; wave: number; onHull(x: number, y: number, p: number): boolean };

  it('Träger: Staffel startet aus dem Hangar über das Flugdeck, kämpft, landet beschädigt, wird repariert und startet neu', () => {
    const g = new ShooterGame({ ...cfg(1, 3), loadout: { ship: 'raptor', weapon: 'puls', turret: 'puls', shield: 'leicht', wing: { mamba: 4, dragon: 1 } } }, 'pirate');
    g.resize(W, H);
    const a = g as unknown as G;
    g.setWingOrder('angriff');
    expect(a.wings.length).toBe(5);
    expect(a.wings.every((w) => w.state === 'dock')).toBe(true);
    expect(a.orderBtns.some(([k]) => k === 'w')).toBe(true);
    // Start nacheinander: erst auf dem Deck, dann im Flug
    const seen = new Set<string>();
    for (let i = 0; i < 1200 && a.wings.some((w) => w.state !== 'fly'); i++) { g.update(DT); for (const w of a.wings) seen.add(w.state); }
    expect(seen.has('out')).toBe(true);
    expect(a.wings.every((w) => w.state === 'fly')).toBe(true);
    // Gegner da: die Staffel feuert
    for (let i = 0; i < 3000 && !a.enemies.length; i++) g.update(DT);
    let shots = 0;
    for (let i = 0; i < 600; i++) { g.update(DT); if (a.wings.some((w) => w.tgt)) shots++; }
    expect(shots).toBeGreaterThan(0);
    // ein Schiff schwer beschädigt: fliegt heim, landet, wird repariert und startet wieder
    const w0 = a.wings.find((w) => w.state === 'fly')!;
    w0.hp = w0.max * 0.2;
    const states: string[] = [];
    // zwischen den Wellen steht die Zeit, bis eine Verbesserungskarte gewählt ist
    const step = () => { if ((g as unknown as { state: { choosing: boolean } }).state.choosing) (g as unknown as { chooseCard(i: number): void }).chooseCard(0); g.update(DT); };
    for (let i = 0; i < 60 * 60 && states.at(-1) !== 'fly-again'; i++) {
      step();
      if (states.at(-1) !== w0.state) states.push(w0.state);
      if (states.includes('dock') && w0.state === 'fly') states.push('fly-again');
    }
    expect(states).toEqual(expect.arrayContaining(['home', 'in', 'dock', 'out', 'fly-again']));
    expect(w0.hp).toBeGreaterThanOrEqual(w0.max * 0.95);
    // Befehl „Landen“: alle zurück in den Hangar
    g.setWingOrder('landen');
    for (let i = 0; i < 60 * 60 && a.wings.some((w) => w.state !== 'dock' && w.state !== 'dead'); i++) step();
    expect(a.wings.filter((w) => w.state !== 'dead').every((w) => w.state === 'dock')).toBe(true);
    g.setWingOrder('angriff');
  });

  it('ohne Träger: Flügelleute fliegen in Formation neben dir; „Schutz“ hält sie beim Schiff', () => {
    const g = new ShooterGame({ ...cfg(1, 3), loadout: { ship: 'cobra', weapon: 'puls', turret: 'puls', shield: 'leicht', wing: { mamba: 2, asp: 5 } } }, 'xenon');
    g.resize(W, H);
    const a = g as unknown as G;
    // höchstens vier Flügelleute
    expect(a.wings.length).toBe(4);
    expect(a.wings.every((w) => w.state === 'fly')).toBe(true);
    g.setWingOrder('schutz');
    for (let i = 0; i < 240; i++) g.update(DT);
    expect(a.wings.every((w) => Math.hypot(w.x - a.px, w.y - a.py) < 900)).toBe(true);
    g.setWingOrder('angriff');
  });
});
