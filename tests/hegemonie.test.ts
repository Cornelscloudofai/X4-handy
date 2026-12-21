// Neue Fraktion (Arbeitsname Hegemonie), Testgegner: Zerstörer mit zehn Zwillingsgeschützen (Splittergranate)
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ShooterGame } from '../src/minigames/shooter';
import { LG_GAP, sqSlot } from '../src/minigames/shooter';
import { DEFAULT_LOADOUT, SHIPS, scaledLength, sizeScale, type ShipId } from '../src/minigames/loadout';

const DT = 1 / 60;
type E = { kind: string; x: number; y: number; r: number; hp: number; sh: number; max: number; parent?: E; weapon?: string; model?: string; ang: number; cd: number; salvo?: number; vx: number; vy: number };
type B = { from: string; split?: number; shard?: boolean; dmg: number; x: number; y: number; vx: number; vy: number };
type G = {
  update(dt: number): void; resize(w: number, h: number): void; enemies: E[]; bullets: B[]; reinforce: unknown[];
  px: number; py: number; pvx: number; pvy: number; hull: number; shield: number; wave: number; clusters: Map<unknown, unknown>;
};
let store: Map<string, string>;
beforeEach(() => {
  store = new Map([['x4-sektorbau-hegemonie-test', '1']]);
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
});
afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

const game = (ship: ShipId = 'dragon'): { g: G; b: E } => {
  const g = new ShooterGame({ level: 3, seed: 4, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {}, ship } } as never, 'pirate') as unknown as G;
  g.resize(390, 780);
  for (let i = 0; i < 60 * 20 && !g.enemies.some((e) => e.model === 'heg'); i++) g.update(DT);
  const b = g.enemies.find((e) => e.model === 'heg')!;
  // nur der Zerstörer bleibt
  g.enemies = g.enemies.filter((e) => e === b || e.parent === b); g.reinforce.length = 0; g.clusters.clear();
  return { g, b };
};
/** eigenes Schiff in Abstand d vor den Bug stellen und festhalten */
const hold = (g: G, b: E, d: number) => { g.px = b.x + Math.cos(b.ang) * d; g.py = b.y + Math.sin(b.ang) * d; g.pvx = g.pvy = 0; };

describe('Zerstörer der Hegemonie (Test)', () => {
  it('erscheint mit dem Test-Schalter: etwa 950 m lang, zehn Zwillingsgeschütze (dazu drei XL-Türme) auf dem Rumpf, Rumpf geschützt', () => {
    const { b, g } = game();
    expect(b).toBeTruthy();
    const tur = g.enemies.filter((e) => e.parent === b && e.weapon === 'splitter');
    expect(tur.length).toBe(10);
    expect(tur.every((t) => t.weapon === 'splitter')).toBe(true);
    // Bildgröße 4,7 × Trefferradius; der Rumpf füllt 1 976 von 1 983 Bildpunkten
    expect(b.r * 4.7 * (1976 / 1983)).toBeCloseTo(scaledLength(950, sizeScale()), 0);
    // alle Geschütze liegen auf dem Rumpf (innerhalb der halben Länge)
    for (const t of tur) expect(Math.hypot(t.x - b.x, t.y - b.y)).toBeLessThan(b.r * 4.7 * 0.5);
    expect(g.enemies.find((e) => e === b) && (b as unknown as { shielded: boolean }).shielded).toBe(true);
  });

  it('Zwillingsgeschütz so groß wie sein M-Sockel und wie die M-Türme der Dragon, nicht wie ein L-Turm', () => {
    const { g, b } = game();
    const t = g.enemies.find((e) => e.parent === b)!;
    // Drehsockel im Bild: 2 × Trefferradius; Sockelring im Rumpfbild: 36 von 1 976 px Rumpflänge
    const disc = 2 * t.r, ring = (36 / 1976) * b.r * 4.7 * (1976 / 1983);
    expect(disc / ring).toBeGreaterThan(0.85);
    expect(disc / ring).toBeLessThan(1.15);
    const d = SHIPS.dragon, dragonDisc = d.size * (d.turretD ?? 0.1);
    expect(disc / dragonDisc).toBeLessThan(1.4);
  });

  it('ohne Test-Schalter kein Zerstörer', () => {
    store.delete('x4-sektorbau-hegemonie-test');
    const g = new ShooterGame({ level: 3, seed: 4, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {} } } as never, 'pirate') as unknown as G;
    g.resize(390, 780);
    for (let i = 0; i < 60 * 6; i++) g.update(DT);
    expect(g.enemies.some((e) => e.model === 'heg')).toBe(false);
  });

  it('Feuerrhythmus: zwei kurze Stöße (je zwei Schuss), dann eine deutliche Pause', () => {
    const { g, b } = game();
    const t = g.enemies.find((e) => e.parent === b)!;
    for (const q of g.enemies) if (q.parent === b && q !== t) q.cd = 1e9;
    t.cd = 0;
    const times: number[] = [];
    for (let i = 0; i < 60 * 6; i++) {
      hold(g, b, 1100);
      const n0 = g.bullets.filter((x) => x.split != null).length;
      g.update(DT); g.hull = g.shield = 100;
      const n1 = g.bullets.filter((x) => x.split != null).length;
      if (n1 > n0) for (let k = 0; k < n1 - n0; k++) times.push(i * DT);
    }
    expect(times.length).toBeGreaterThanOrEqual(4);
    const gaps = times.slice(1).map((x, i) => x - times[i]);
    // erster Zyklus: kurz, länger (zweiter Stoß), kurz – dann Pause von über zwei Sekunden
    expect(gaps[0]).toBeLessThan(0.12);
    expect(gaps[1]).toBeGreaterThan(gaps[0]);
    expect(gaps[1]).toBeLessThan(0.4);
    expect(gaps[2]).toBeLessThan(0.12);
    // Pause: Grundwert 2,5 s geteilt durch das Turmtempo der Stufe (Stufe 3 rund 1,4)
    expect(gaps.length).toBeGreaterThan(3);
    expect(gaps[3]).toBeGreaterThan(1.5);
  });

  it('Splittergranate: zerlegt sich vor dem Ziel in acht Splitter, die im Kegel weiterfliegen', () => {
    const { g, b } = game();
    for (const q of g.enemies) if (q.parent === b) q.cd = 1e9;
    const t = g.enemies.find((e) => e.parent === b)!;
    t.cd = 0;
    let shell: B | undefined, shards: B[] = [];
    for (let i = 0; i < 60 * 3 && !shards.length; i++) {
      hold(g, b, 1100);
      g.update(DT); g.hull = g.shield = 100;
      shell ??= g.bullets.find((x) => x.split != null);
      shards = g.bullets.filter((x) => x.shard);
    }
    expect(shell).toBeTruthy();
    expect(shards.length).toBeGreaterThanOrEqual(8);
    // Splitter nach vorn gerichtet, in einem schmalen Kegel
    const a = shards.slice(0, 8).map((s) => Math.atan2(s.vy, s.vx)), mid = Math.atan2(shell!.vy, shell!.vx);
    for (const x of a) expect(Math.abs(Math.atan2(Math.sin(x - mid), Math.cos(x - mid)))).toBeLessThan(0.25);
    // zerlegt, bevor sie das Ziel erreicht
    const s0 = shards[0];
    expect(Math.hypot(s0.x - g.px, s0.y - g.py)).toBeGreaterThan(20);
  });

  it('Splitter treffen Jäger voll, Korvetten nur zu einem Drittel', () => {
    const hit = (ship: ShipId) => {
      const { g, b } = game(ship);
      for (const q of g.enemies) if (q.parent === b) q.cd = 1e9;
      // gemessen wird der Schaden, der beim eigenen Schiff ankommt (vor Schild und Hülle)
      let got = 0;
      const G = g as unknown as { damagePlayer(d: number, ...r: unknown[]): void };
      G.damagePlayer = (d: number) => { got += d; };
      g.bullets.push({ x: g.px, y: g.py - 2, vx: 0, vy: 60, dmg: 6, from: 'e', life: 1, color: '#fff', w: 1, pierce: 0, shard: true } as unknown as B);
      g.update(DT);
      return got;
    };
    const s = hit('mamba'), m = hit('dragon');
    expect(SHIPS.mamba.cls).toBe('S');
    expect(s).toBeGreaterThan(0);
    expect(m / s).toBeCloseTo(1 / 3, 2);
  });
});

describe('XL-Drillingsturm', () => {
  type X = E & { aimA?: number; xlCharge?: number; xlFired?: number; xlLock?: number; xlT?: number };
  const xl = (g: G, b: E) => g.enemies.filter((e) => e.parent === b && e.weapon === 'xl') as X[];
  it('drei Drillingstürme auf den XL-Sockeln, ein Viertel größer als ihr Sockel', () => {
    const { g, b } = game();
    const t = xl(g, b);
    expect(t.length).toBe(3);
    const ring = (196 / 1976) * b.r * 4.7 * (1976 / 1983);
    for (const q of t) { expect((2 * q.r) / ring).toBeGreaterThan(1.1); expect((2 * q.r) / ring).toBeLessThan(1.4); }
  });
  it('schießt nicht auf Jäger (S)', () => {
    const { g, b } = game('mamba');
    for (const q of g.enemies) if (q.parent === b && q.weapon === 'splitter') q.cd = 1e9;
    for (const q of xl(g, b)) q.xlCharge = 1;
    let shots = 0;
    for (let i = 0; i < 60 * 8; i++) { hold(g, b, 900); g.update(DT); g.hull = g.shield = 100; shots += g.bullets.filter((x) => (x as unknown as { xl?: boolean }).xl).length; }
    expect(shots).toBe(0);
  });
  it('gegen ein L-Schiff: ausrichten mit Ziellinie (1 s), dann Rohr 1 – 2 – 3 im Abstand 0,4 s, danach lange Ladepause', () => {
    const { g, b } = game('klapperschlange');
    (b as unknown as { hold: boolean }).hold = true;
    for (const q of g.enemies) if (q.parent === b && q.weapon === 'splitter') q.cd = 1e9;
    const ts = xl(g, b), t = ts[0];
    for (const q of ts) if (q !== t) q.xlCharge = -1e9;
    t.xlCharge = 1;
    let lockAt = -1;
    const shots: number[] = [];
    const seen = new Set<unknown>();
    for (let i = 0; i < 60 * 20; i++) {
      hold(g, b, 900);
      g.update(DT); g.hull = g.shield = 100;
      if (t.xlLock != null && lockAt < 0) lockAt = i * DT;
      for (const x of g.bullets) if ((x as unknown as { xl?: boolean }).xl && !seen.has(x)) { seen.add(x); shots.push(i * DT); }
      if (shots.length >= 3 && i * DT > shots[2] + 3) break;
    }
    expect(lockAt).toBeGreaterThanOrEqual(0);
    expect(shots.length).toBe(3);
    expect(shots[0] - lockAt).toBeCloseTo(1, 1);
    expect(shots[1] - shots[0]).toBeCloseTo(0.4, 1);
    expect(shots[2] - shots[1]).toBeCloseTo(0.4, 1);
    // danach lädt der Turm wieder (von vorn)
    expect(t.xlCharge!).toBeLessThan(0.5);
  });
});


describe('L-Zwillingskanone', () => {
  const lg = (g: G, b: E) => g.enemies.filter((e) => e.parent === b && e.weapon === 'lgun');
  const quiet = (g: G, b: E, keep?: E) => { for (const q of g.enemies) if (q.parent === b && q !== keep) { q.cd = 1e9; (q as unknown as { xlCharge: number }).xlCharge = -1e9; } };
  it('sechs Kanonen auf den L-Sockeln, ein Viertel größer als ihr Sockel', () => {
    const { g, b } = game();
    const t = lg(g, b);
    expect(t.length).toBe(6);
    const ring = (70 / 1976) * b.r * 4.7 * (1976 / 1983);
    for (const q of t) { expect((2 * q.r) / ring).toBeGreaterThan(1.15); expect((2 * q.r) / ring).toBeLessThan(1.35); }
  });
  it('Zielvorrang: Klasse M vor L vor Jägern; auf Jäger nur ohne anderes Ziel', () => {
    const { g, b } = game('mamba');
    const t = lg(g, b)[0];
    const G = g as unknown as { lgTarget(e: E, r: number): { cls: string; foe?: E } | null; hegTargets(e: E, r: number): { cls: string }[] };
    hold(g, b, 700);
    // allein mit einem Jäger: der wird beschossen
    expect(G.lgTarget(t, 5000)?.cls).toBe('S');
    // Frachter/Station (L) geht vor
    const list = (cls: string[]) => { G.hegTargets = () => cls.map((c, i) => ({ x: 0, y: 0, vx: 0, vy: 0, r: 5, cls: c, d: 100 - i * 10 })); return G.lgTarget(t, 5000)?.cls; };
    expect(list(['S', 'L'])).toBe('L');
    expect(list(['L', 'S', 'M'])).toBe('M');
    expect(list(['XL', 'S'])).toBe('XL');
  });
  it('gegen ein M-Schiff: abwechselnd links und rechts im festen Takt, ohne Salvenpause, aus den Mündungen', () => {
    const { g, b } = game('dragon');
    (b as unknown as { hold: boolean }).hold = true;
    const t = lg(g, b)[0] as E & { aimA?: number };
    quiet(g, b, t);
    // lange ohne Schuss (Wartezeit aufgelaufen): der Takt beginnt trotzdem sauber neu
    t.cd = -5;
    const shots: { t: number; lat: number }[] = [];
    const seen = new Set<unknown>();
    for (let i = 0; i < 60 * 12; i++) {
      hold(g, b, 700);
      g.update(DT); g.hull = g.shield = 100;
      for (const x of g.bullets) if ((x as unknown as { ap?: boolean }).ap && !seen.has(x)) {
        seen.add(x);
        // seitlicher Versatz zur Rohrrichtung: links negativ, rechts positiv
        const a = t.aimA!, dx = x.x - t.x, dy = x.y - t.y;
        shots.push({ t: i * DT, lat: -Math.sin(a) * dx + Math.cos(a) * dy });
      }
    }
    expect(shots.length).toBeGreaterThanOrEqual(6);
    const gaps = shots.slice(1).map((s, i) => s.t - shots[i].t);
    for (const x of gaps.slice(2)) expect(x).toBeCloseTo(LG_GAP, 1);
    // Rohre wechseln sich ab
    for (let i = 1; i < shots.length; i++) expect(Math.sign(shots[i].lat)).toBe(-Math.sign(shots[i - 1].lat));
    // aus der Mündung: weit vor dem Drehpunkt
    expect(shots.every((s) => Math.abs(s.lat) > t.r * 0.05)).toBe(true);
  });
});

describe('Splittergranate: Annäherungszünder', () => {
  const burstGap = (dist: number, vx = 0) => {
    const { g, b } = game('mamba');
    for (const q of g.enemies) if (q.parent === b) { q.cd = 1e9; (q as unknown as { xlCharge: number }).xlCharge = -1e9; }
    const t = g.enemies.find((e) => e.parent === b && e.weapon === 'splitter')!;
    t.cd = 0;
    let gap = -1;
    const G = g as unknown as { splitShell(b: B): void; gapOr(x: number, y: number, r: number): number; ship: { r: number } };
    const orig = G.splitShell.bind(g);
    G.splitShell = (s: B) => { if (gap < 0) gap = G.gapOr(s.x, s.y, G.ship.r); orig(s); };
    for (let i = 0; i < 60 * 4 && gap < 0; i++) { hold(g, b, dist); g.pvx = vx; g.update(DT); g.hull = g.shield = 100; }
    return gap;
  };
  it('zerlegt sich kurz vor der Hülle – unabhängig von der Entfernung beim Abschuss', () => {
    for (const d of [800, 1000, 1200]) {
      const gap = burstGap(d);
      expect(gap).toBeGreaterThan(0);
      expect(gap).toBeLessThan(80);
    }
  });
});

describe('Fraktionen gegeneinander (Test)', () => {
  it('ohne Schalter treffen Hegemonie-Geschosse keine anderen Gegner', () => {
    const { g, b } = game();
    const other = { ...b, cap: undefined, model: undefined, parent: undefined, kind: 'm', x: b.x + 3000, y: b.y, r: 20, hp: 50, max: 50, sh: 0 } as unknown as E;
    g.enemies.push(other);
    g.bullets.push({ x: other.x - 30, y: other.y, vx: 900, vy: 0, dmg: 10, from: 'e', life: 1, color: '#fff', w: 1, pierce: 0, fac: 'heg' } as unknown as B);
    g.update(DT);
    expect(other.hp).toBe(50);
  });
  it('mit Schalter: Hegemonie-Geschosse treffen andere Gegner, deren Geschosse die Türme der Hegemonie', () => {
    store.set('x4-sektorbau-fraktionen-feinde', '1');
    const { g, b } = game();
    for (const q of g.enemies) if (q.parent === b) { q.cd = 1e9; (q as unknown as { xlCharge: number }).xlCharge = -1e9; }
    const other = { ...b, cap: undefined, model: undefined, parent: undefined, kind: 'm', x: b.x + 3000, y: b.y, r: 20, hp: 50, max: 50, sh: 0, shMax: 0, vx: 0, vy: 0 } as unknown as E;
    g.enemies.push(other);
    g.bullets.push({ x: other.x - 30, y: other.y, vx: 900, vy: 0, dmg: 10, from: 'e', life: 1, color: '#fff', w: 1, pierce: 0, fac: 'heg' } as unknown as B);
    g.update(DT);
    expect(other.hp).toBeLessThan(50);
    const t = g.enemies.find((e) => e.parent === b && e.weapon === 'lgun')!;
    const hp0 = t.hp + t.sh;
    g.bullets.push({ x: t.x - 30, y: t.y, vx: 900, vy: 0, dmg: 10, from: 'e', life: 1, color: '#fff', w: 1, pierce: 0 } as unknown as B);
    g.update(DT);
    expect(t.hp + t.sh).toBeLessThan(hp0);
  });
  it('mit Schalter: Hegemonie-Türme nehmen andere Gegner ins Ziel', () => {
    store.set('x4-sektorbau-fraktionen-feinde', '1');
    const { g, b } = game('dragon');
    const t = g.enemies.find((e) => e.parent === b && e.weapon === 'lgun')!;
    g.px = b.x + 20000; g.py = b.y;
    const other = { ...b, cap: undefined, model: undefined, parent: undefined, kind: 'm', x: t.x + 400, y: t.y, r: 20, hp: 50, max: 50, sh: 0, shMax: 0, vx: 0, vy: 0 } as unknown as E;
    g.enemies.push(other);
    g.update(DT);
    const G = g as unknown as { lgTarget(e: E, r: number): { foe?: E } | null };
    expect(G.lgTarget(t, 5000)?.foe).toBe(other);
  });
});

describe('Korvette und Fregatte der Hegemonie', () => {
  const spawn = (mode: string, ship: ShipId = 'dragon') => {
    store.set('x4-sektorbau-hegemonie-test', mode);
    const g = new ShooterGame({ level: 3, seed: 4, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {}, ship } } as never, 'pirate') as unknown as G;
    g.resize(390, 780);
    for (let i = 0; i < 60 * 20 && !g.enemies.some((e) => e.model?.startsWith('heg')); i++) g.update(DT);
    return g;
  };
  it('Korvette: etwa 150 m, vier M-Zwillingsgeschütze, Rumpf direkt verwundbar', () => {
    const g = spawn('k');
    const b = g.enemies.find((e) => e.model === 'heg-k')!;
    expect(b).toBeTruthy();
    expect(b.r * 4.7 * (1967 / 2060)).toBeCloseTo(scaledLength(150, sizeScale()), 0);
    const t = g.enemies.filter((e) => e.parent === b);
    expect(t.length).toBe(4);
    expect(t.every((q) => q.weapon === 'splitter')).toBe(true);
    g.update(DT);
    expect((b as unknown as { shielded: boolean }).shielded).toBe(false);
  });
  it('Fregatte: etwa 420 m, vier M und zwei L, L-Kanone so groß wie beim Zerstörer', () => {
    const g = spawn('f');
    const b = g.enemies.find((e) => e.model === 'heg-f')!;
    expect(b.r * 4.7 * (1889 / 1983)).toBeCloseTo(scaledLength(420, sizeScale()), 0);
    const t = g.enemies.filter((e) => e.parent === b);
    expect(t.filter((q) => q.weapon === 'splitter').length).toBe(4);
    expect(t.filter((q) => q.weapon === 'lgun').length).toBe(2);
    const z = spawn('z'), zb = z.enemies.find((e) => e.model === 'heg')!;
    const zl = z.enemies.find((e) => e.parent === zb && e.weapon === 'lgun')!;
    expect(t.find((q) => q.weapon === 'lgun')!.r).toBeCloseTo(zl.r, 3);
  });
  it('Verband: Zerstörer, Fregatte und zwei Korvetten', () => {
    const g = spawn('alle');
    for (let i = 0; i < 5; i++) g.update(DT);
    const m = g.enemies.filter((e) => e.model && e.model !== 'heg-j').map((e) => e.model).sort();
    expect(m).toEqual(['heg', 'heg-f', 'heg-k', 'heg-k']);
    expect(g.enemies.filter((e) => e.model === 'heg-j').length).toBe(6);
  });
  for (const [mode, model, n] of [['k', 'heg-k', 4], ['f', 'heg-f', 2]] as const) {
    it(`Bugwaffen (${mode === 'k' ? 'Korvette: vier Geschütze' : 'Fregatte: zwei L-Gatlings'}) feuern aus den Mündungen nach vorn`, () => {
      const g = spawn(mode);
      const b = g.enemies.find((e) => e.model === model)!;
      g.enemies = g.enemies.filter((e) => e === b); g.reinforce.length = 0; g.clusters.clear();
      (b as unknown as { hold: boolean }).hold = true;
      const muz = new Set<string>();
      let shots = 0;
      for (let i = 0; i < 60 * 6; i++) {
        g.px = b.x + Math.cos(b.ang) * 400; g.py = b.y + Math.sin(b.ang) * 400; g.pvx = g.pvy = 0;
        const n0 = g.bullets.length;
        g.update(DT); g.hull = g.shield = 100;
        for (const x of g.bullets.slice(n0)) if (x.from === 'e') {
          shots++;
          // Lage relativ zum Bug: vor der Mitte, seitlich versetzt
          const c = Math.cos(b.ang), sn = Math.sin(b.ang), dx = x.x - b.x, dy = x.y - b.y;
          expect(dx * c + dy * sn).toBeGreaterThan(b.r);
          muz.add((-dx * sn + dy * c).toFixed(0));
        }
      }
      expect(shots).toBeGreaterThan(5);
      expect(muz.size).toBeGreaterThanOrEqual(n);
    });
  }
});

describe('Hegemonie-Jäger in Staffeln', () => {
  type J = E & { sq?: number };
  const staffel = () => {
    store.set('x4-sektorbau-hegemonie-test', 'j');
    const g = new ShooterGame({ level: 3, seed: 4, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {}, ship: 'dragon' } } as never, 'pirate') as unknown as G;
    g.resize(390, 780);
    for (let i = 0; i < 60 * 20 && !g.enemies.some((e) => e.model === 'heg-j'); i++) g.update(DT);
    const j = g.enemies.filter((e) => e.model === 'heg-j') as J[];
    g.enemies = [...j]; g.reinforce.length = 0; g.clusters.clear();
    return { g, j };
  };
  it('Dreieck: 6, 10 und 15 Plätze füllen 3, 4 und 5 Reihen vollständig', () => {
    for (const [n, rows] of [[6, 3], [10, 4], [15, 5]]) {
      const s = Array.from({ length: n }, (_, i) => sqSlot(i));
      expect(Math.max(...s.map((q) => q.row)) + 1).toBe(rows);
      // letzte Reihe voll besetzt
      expect(s.filter((q) => q.row === rows - 1).length).toBe(rows);
    }
  });
  it('eine Staffel aus 10 Jägern fliegt geschlossen im Dreieck und greift gebündelt an', () => {
    const { g, j } = staffel();
    expect(j.length).toBe(10);
    expect(new Set(j.map((q) => q.sq)).size).toBe(1);
    // eine Weile fliegen lassen: die Staffel bleibt beisammen (alle nahe beim Führer)
    let shots = 0;
    for (let i = 0; i < 60 * 12; i++) { g.update(DT); g.hull = g.shield = 100; shots += g.bullets.filter((b) => b.from === 'e').length; }
    const live = g.enemies.filter((e) => e.model === 'heg-j');
    const cx = live.reduce((a, q) => a + q.x, 0) / live.length, cy = live.reduce((a, q) => a + q.y, 0) / live.length;
    for (const q of live) expect(Math.hypot(q.x - cx, q.y - cy)).toBeLessThan(live[0].r * 4.6 * 4);
    expect(shots).toBeGreaterThan(0);
  });
  it('fällt der Staffelführer, übernimmt der nächste – die Staffel fliegt weiter zusammen', () => {
    const { g, j } = staffel();
    const lead = j[0];
    (g as unknown as { killEnemy(e: E, p: boolean): void }).killEnemy(lead, true);
    for (let i = 0; i < 60 * 4; i++) { g.update(DT); g.hull = g.shield = 100; }
    const live = g.enemies.filter((e) => e.model === 'heg-j') as J[];
    expect(live.length).toBe(9);
    const sqs = (g as unknown as { hegSqs: Map<number, { m: E[] }> }).hegSqs;
    expect(sqs.get(live[0].sq!)!.m[0]).toBe(j[1]);
    const cx = live.reduce((a, q) => a + q.x, 0) / live.length, cy = live.reduce((a, q) => a + q.y, 0) / live.length;
    for (const q of live) expect(Math.hypot(q.x - cx, q.y - cy)).toBeLessThan(live[0].r * 4.6 * 4);
  });
});

describe('Hegemonie als Gegnerfraktion', () => {
  const run = (level: number, ship: ShipId = 'dragon') => {
    store.clear();
    const g = new ShooterGame({ level, seed: 7, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {}, ship } } as never, 'heg') as unknown as G & { reinforce: { hegSq?: number; heg?: string }[]; hegSqs: Map<number, { m: E[] }> };
    g.resize(390, 780);
    for (let i = 0; i < 60 * 3; i++) g.update(DT);
    return g;
  };
  it('Stufe 1: erste Welle eine Staffel aus 6 Jägern im Dreieck, keine anderen Gegner', () => {
    const g = run(1, 'mamba');
    const j = g.enemies.filter((e) => e.model === 'heg-j');
    expect(j.length).toBe(6);
    expect(g.enemies.length).toBe(6);
    expect(g.reinforce.length).toBe(0);
  });
  it('Stufe 5: mehrere Staffeln (nur 6, 10 oder 15 groß), dazu Nachschub', () => {
    const g = run(5);
    const sizes = [...g.hegSqs.values()].map((s) => s.m.length).concat((g.reinforce as { hegSq?: number }[]).filter((r) => r.hegSq).map((r) => r.hegSq!));
    expect(sizes.length).toBeGreaterThanOrEqual(3);
    for (const n of sizes) expect([6, 10, 15]).toContain(n);
  });
  it('alle Schiffe der Wellen gehören zur Hegemonie (keine Piraten, Xenon oder Kha’ak)', () => {
    const g = run(4);
    for (let i = 0; i < 60 * 40; i++) { g.update(DT); g.hull = g.shield = 100; }
    expect(g.enemies.length).toBeGreaterThan(0);
    for (const e of g.enemies) expect(e.model ?? e.parent?.model).toMatch(/^heg/);
  });
});

describe('Träger, Bomber und Torpedo der Hegemonie', () => {
  type C = { e: E; slots: { type: string; state: string; t: number; sq?: number }[] };
  type X = G & { carriers: C[]; hegSqs: Map<number, { m: E[]; n0: number; home?: boolean; bomber?: boolean }>; eMissiles: { torp?: boolean; drop?: number; hp: number; x: number; y: number; vx: number; vy: number; life: number }[]; waveCleared: boolean; killEnemy(e: E, p: boolean): void };
  const traeger = (ship: ShipId = 'dragon') => {
    store.set('x4-sektorbau-hegemonie-test', 'c');
    const g = new ShooterGame({ level: 3, seed: 4, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {}, ship } } as never, 'pirate') as unknown as X;
    g.resize(390, 780);
    for (let i = 0; i < 60 * 20 && !g.carriers.length; i++) g.update(DT);
    const c = g.carriers[0];
    // nur Träger und seine Türme behalten – dazu eine regungslose Boje weit draußen, damit die Welle nicht endet
    const keep = g.enemies.find((e) => !e.parent && e !== c.e)!;
    Object.assign(keep, { boje: true, x: 30, y: 30, hp: 1e9, max: 1e9 });
    g.enemies = g.enemies.filter((e) => e === c.e || e.parent === c.e || e === keep); g.reinforce.length = 0; g.clusters.clear();
    return { g, c };
  };
  const step = (g: X, s: number) => { for (let i = 0; i < 60 * s; i++) { g.update(DT); g.hull = g.shield = 100; } };
  it('Träger: verborgen am Kartenrand, acht Flaktürme, zählt nicht für das Ende der Welle', () => {
    const { g, c } = traeger();
    expect((c.e as unknown as { unseen?: boolean }).unseen).toBe(true);
    expect(g.enemies.filter((e) => e.parent === c.e && e.weapon === 'splitter').length).toBe(8);
    expect(Math.hypot(c.e.x - g.px, c.e.y - g.py)).toBeGreaterThan(1500);
    expect(g.enemies.filter((e) => !e.parent && e !== c.e).every((e) => (e as unknown as { boje?: boolean }).boje)).toBe(true);
  });
  it('schickt drei Jägerstaffeln und eine Bomberstaffel gleichzeitig (Staffeln zählen nicht für die Welle)', () => {
    const { g, c } = traeger();
    step(g, 10);
    const out = c.slots.filter((s) => s.state === 'out');
    expect(out.filter((s) => s.type === 'j').length).toBe(3);
    expect(out.filter((s) => s.type === 'b').length).toBe(1);
    const b = g.enemies.filter((e) => e.model === 'heg-b');
    expect([3, 6]).toContain(b.length);
    // ohne die Boje wäre die Welle vorbei: Träger und Trägerstaffeln zählen nicht
    g.enemies = g.enemies.filter((e) => !(e as unknown as { boje?: boolean }).boje);
    expect(g.waveCleared).toBe(true);
  });
  it('gegen einen Jäger (S) bleibt die Bomberstaffel daheim', () => {
    const { g, c } = traeger('mamba');
    step(g, 10);
    expect(c.slots.find((s) => s.type === 'b')!.state).not.toBe('out');
    expect(g.enemies.some((e) => e.model === 'heg-b')).toBe(false);
  });
  it('Staffel auf ein Drittel geschrumpft: fliegt heim, landet, wird nach der Pause voll neu gestartet', () => {
    const { g, c } = traeger();
    step(g, 6);
    const s = c.slots.find((q) => q.type === 'j' && q.state === 'out')!;
    const sq = g.hegSqs.get(s.sq!)!, n0 = sq.n0;
    for (const q of sq.m.slice(0, Math.ceil((n0 * 2) / 3))) g.killEnemy(q, true);
    step(g, 0.2);
    expect(s.state).toBe('home');
    // heimfliegen lassen (bis gelandet)
    for (let i = 0; i < 60 * 60 && s.state === 'home'; i++) { g.update(DT); g.hull = g.shield = 100; }
    expect(s.state).toBe('refit');
    for (let i = 0; i < 60 * 30 && s.state !== 'out'; i++) { g.update(DT); g.hull = g.shield = 100; }
    expect(s.state).toBe('out');
    expect(g.hegSqs.get(s.sq!)!.m.length).toBe(n0);
  });
  it('vernichtete Staffel wird erst nach längerer Zeit ersetzt; fällt der Träger, gibt es keinen Ersatz', () => {
    const { g, c } = traeger();
    step(g, 6);
    const s = c.slots.find((q) => q.type === 'j' && q.state === 'out')!;
    for (const q of [...g.hegSqs.get(s.sq!)!.m]) g.killEnemy(q, true);
    step(g, 0.2);
    expect(s.state).toBe('rebuild');
    expect(s.t).toBeGreaterThan(30);
    g.killEnemy(c.e, true);
    step(g, 60);
    expect(g.carriers.length).toBe(0);
  });
  it('Bomber: je Anflug genau ein Torpedo je Bomber; Torpedo wird ausgestoßen, zündet dann und ist abschießbar', () => {
    const { g, c } = traeger('klapperschlange');
    let first: number | undefined, sq: { m: E[] } | undefined;
    for (let i = 0; i < 60 * 60 && first == null; i++) {
      g.update(DT); g.hull = g.shield = 1e6;
      const n = g.eMissiles.filter((m) => m.torp).length;
      if (n) { first = n; sq = [...g.hegSqs.values()].find((q) => q.bomber); }
    }
    expect(first).toBe(sq!.m.length);
    for (const b of sq!.m) expect((b as unknown as { torps: number }).torps).toBe(3);
    const t = g.eMissiles.find((m) => m.torp)!;
    expect(t.drop!).toBeGreaterThan(0);
    // abschießbar: die Türme der Klapperschlange holen Torpedos herunter – für den Rest des Tests unverwundbar machen
    const hp0 = t.hp;
    t.hp = 1e9;
    expect(hp0).toBeGreaterThan(6);
    for (let i = 0; i < 60; i++) { g.update(DT); g.hull = g.shield = 1e6; }
    expect(t.drop!).toBeLessThanOrEqual(0);
    expect(Math.hypot(t.vx, t.vy)).toBeGreaterThan(100);
    void c;
  });
});

describe('Hegemonie: kein Leerlauf beim Nachschub', () => {
  it('Korvetten und Fregatten kommen ohne Wartezeit nacheinander, der verborgene Träger blockiert nichts', () => {
    store.clear();
    const g = new ShooterGame({ level: 3, seed: 2, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {}, ship: 'dragon' } } as never, 'heg') as unknown as G & { reinforce: { t: number; kinds: string[]; from: number; heg?: string }[]; spawnCarrier(): void; waveT: number };
    g.resize(390, 780);
    for (let i = 0; i < 60; i++) g.update(DT);
    g.spawnCarrier();
    g.reinforce.push({ t: 0, kinds: ['boss'], from: 0, heg: 'k' }, { t: 0, kinds: ['boss'], from: 1, heg: 'k' }, { t: 0, kinds: ['boss'], from: 2, heg: 'f' });
    for (let i = 0; i < 60 * 2; i++) { g.update(DT); g.hull = g.shield = 100; }
    expect(g.enemies.filter((e) => e.model === 'heg-k').length).toBe(2);
    expect(g.enemies.filter((e) => e.model === 'heg-f').length).toBe(1);
    // nah genug, dass man sie nicht lange suchen muss
    for (const e of g.enemies.filter((q) => q.model === 'heg-k')) expect(Math.hypot(e.x - g.px, e.y - g.py)).toBeLessThan(3000);
  });
});

describe('Hegemonie: Bomber in den Wellen, Torpedoreichweite', () => {
  type R = { t: number; hegSq?: number; hegBomb?: boolean };
  it('ab der zweiten Welle kommen Bomberstaffeln auch ohne Träger vom Kartenrand (gegen ein Schiff ab M)', () => {
    store.clear();
    const g = new ShooterGame({ level: 3, seed: 3, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {}, ship: 'dragon' } } as never, 'heg') as unknown as G & { reinforce: R[]; carrierSpawned: boolean; spawnWave(): void; wave: number };
    g.resize(390, 780);
    g.carrierSpawned = true;
    for (let i = 0; i < 60; i++) g.update(DT);
    g.enemies = []; g.reinforce.length = 0; g.wave = 1;
    (g as unknown as { hegWave(i: number, b: boolean): void }).hegWave(1, false);
    const b = (g.reinforce as R[]).filter((r) => r.hegBomb);
    expect(b.length).toBeGreaterThanOrEqual(1);
    for (const r of b) expect([3, 6]).toContain(r.hegSq);
  });
  it('gegen einen Jäger (S) ohne Frachter keine Bomberstaffeln in den Wellen', () => {
    store.clear();
    const g = new ShooterGame({ level: 5, seed: 3, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {}, ship: 'mamba' } } as never, 'heg') as unknown as G & { reinforce: R[] };
    g.resize(390, 780);
    for (let i = 0; i < 60; i++) g.update(DT);
    g.reinforce.length = 0;
    (g as unknown as { hegWave(i: number, b: boolean): void }).hegWave(3, false);
    expect((g.reinforce as R[]).some((r) => r.hegBomb)).toBe(false);
  });
  it('Torpedos werden aus etwa 1,5 km ausgestoßen', () => {
    store.clear();
    const g = new ShooterGame({ level: 3, seed: 3, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {}, ship: 'dragon' } } as never, 'heg') as unknown as G & { torpRange: number };
    expect(g.torpRange).toBeCloseTo(scaledLength(1500, sizeScale()), 0);
  });
});

describe('Lenken großer Schiffe', () => {
  it('Klapperschlange pendelt nicht, wenn der Daumen am rechten Stick leicht zittert', () => {
    store.clear();
    const g = new ShooterGame({ level: 1, seed: 3, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {}, ship: 'klapperschlange' } } as never, 'pirate') as unknown as G & { aim: unknown; joy: unknown; aimA: number; yawV: number; ctrl: string; fireId: unknown };
    g.resize(390, 780);
    g.ctrl = 'zwei';
    let flips = 0, last = 0;
    for (let i = 0; i < 60 * 8; i++) {
      const t = i * DT, a = Math.PI / 2 + 0.05 * Math.sin(t * 37) + 0.03 * Math.sin(t * 23);
      g.joy = null; g.aim = { id: 2, kx: Math.cos(a) * 0.5, ky: Math.sin(a) * 0.5 };
      g.update(DT); g.hull = g.shield = 1e6; g.enemies = [];
      if (t > 4) { const s = Math.abs(g.yawV) > 0.005 ? Math.sign(g.yawV) : 0; if (s && last && s !== last) flips++; if (s) last = s; }
    }
    expect(flips).toBe(0);
    expect(Math.abs(Math.atan2(Math.sin(Math.PI / 2 - g.aimA), Math.cos(Math.PI / 2 - g.aimA)))).toBeLessThan(0.06);
  });
});

describe('Ausgleich gegen große Schiffe (Klapperschlange, Stufe 3)', () => {
  const cap = (g: unknown) => { const q = g as { shieldMax: number; ship: { hull: number } }; return q.shieldMax + q.ship.hull; };
  it('ein XL-Treffer nimmt einen kleinen Teil (eine volle Salve aller drei Türme gut die Hälfte); die Türme feuern versetzt', () => {
    const { g, b } = game('klapperschlange');
    const t = g.enemies.filter((e) => e.parent === b && e.weapon === 'xl') as (E & { aimA?: number })[];
    const G = g as unknown as { xlShot(e: E, i: number, r: number): void };
    const n0 = g.bullets.length;
    t[0].aimA = 0;
    G.xlShot(t[0], 0, 1000);
    const dmg = g.bullets[n0].dmg, k = dmg / cap(g);
    expect(k).toBeGreaterThan(0.03);
    expect(k * 9).toBeLessThan(0.8);
    // zwei Türme voll geladen und ausgerichtet: der zweite wartet den Abstand ab
    (b as unknown as { hold: boolean }).hold = true;
    for (const q of g.enemies) if (q.parent === b && q.weapon !== 'xl') q.cd = 1e9;
    for (const q of t) (q as unknown as { xlCharge: number }).xlCharge = 1;
    const locks: number[] = [];
    const seen = new Set<unknown>();
    for (let i = 0; i < 60 * 8; i++) {
      hold(g, b, 900); g.update(DT); g.hull = 1; g.shield = 1e6;
      for (const q of t) if ((q as unknown as { xlLock?: number }).xlLock != null && !seen.has(q)) { seen.add(q); locks.push(i * DT); }
    }
    expect(locks.length).toBeGreaterThanOrEqual(2);
    expect(locks[1] - locks[0]).toBeGreaterThanOrEqual(2.9);
  });
  it('Torpedo: hält etwas aus (M-Türme fangen nicht alle ab) und trifft große Schiffe spürbar', () => {
    store.clear();
    const g = new ShooterGame({ level: 3, seed: 3, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: { ...DEFAULT_LOADOUT, wing: {}, ship: 'klapperschlange' } } as never, 'heg') as unknown as G & { eMissiles: { torp?: boolean; hp: number; dmg: number }[]; dropTorpedo(e: E, t: { x: number; y: number }): void };
    g.resize(390, 780);
    const e = { x: g.px + 2000, y: g.py, vx: 0, vy: 0, r: 15, ang: Math.PI, torps: 1 } as unknown as E;
    g.dropTorpedo(e, { x: g.px, y: g.py });
    const t = g.eMissiles.find((m) => m.torp)!;
    expect(t.hp).toBeGreaterThanOrEqual(60);
    // Schaden beim Einschlag (Gegnerstärke der Stufe dazu) gegen ein L-Schiff: mindestens 5 % von Schild und Hülle
    expect((t.dmg * 1.15) / cap(g)).toBeGreaterThan(0.05);
  });
});
