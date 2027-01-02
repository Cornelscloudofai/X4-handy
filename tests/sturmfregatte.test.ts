// Sturmfregatte (eigener Entwurf) mit Reißzahn (Bugwaffen-Paar), Hetzer (M-Jagdrepeater) und Schlächter (L-Schneidstrahl)
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ShooterGame } from '../src/minigames/shooter';
import { DEFAULT_LOADOUT, SHIPS, LTURRETS, TURRETS, WEAPONS, isNative, nativeK, setLoadout, sustainedDps, turretOf, type Loadout } from '../src/minigames/loadout';

const DT = 1 / 60;
const JITTER = 3 * (Math.PI / 180);
type E = { kind: string; x: number; y: number; hp: number; sh: number; max: number; shMax: number; vx: number; vy: number };
type T = { a: number; cd: number; L?: boolean; g?: number; type?: string; seq?: number; barrel?: number; burn?: number; cut?: number; cutE?: E | null };
type G = {
  update(dt: number): void; resize(w: number, h: number): void; px: number; py: number; pvx: number; pvy: number; aimA: number; hull: number; shield: number;
  fireId: number | null; staggered: boolean; tempo: number; enemies: E[]; clusters: Map<unknown, unknown>; cover: unknown[]; rocks: unknown[];
  bullets: { x: number; y: number; vx: number; vy: number; src?: string }[]; pTur: T[]; ship: { turrets: [number, number][] };
  makeEnemy(k: string, x: number, y: number): E;
};
let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
});
afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

const lo = (extra: Partial<Loadout> = {}): Loadout => ({ ...DEFAULT_LOADOUT, wing: {}, ship: 'sturmfregatte', weapon: 'reisszahn', ...extra });
const game = (extra: Partial<Loadout> = {}): G => {
  const g = new ShooterGame({ level: 1, seed: 7, mutator: null, mode: 'normal', mission: 'ueberleben', fog: false, loadout: lo(extra) } as never, 'pirate') as unknown as G;
  g.resize(390, 780);
  g.update(DT);
  g.enemies.length = 0; g.clusters.clear(); g.cover.length = 0; g.rocks.length = 0;
  return g;
};
/** Schiff steht still, Bug nach oben, Gegner der Welle bleiben fern */
const still = (g: G, keep: E[] = []) => {
  g.aimA = -Math.PI / 2; g.pvx = g.pvy = 0; g.hull = g.shield = 100;
  g.enemies.splice(0, g.enemies.length, ...g.enemies.filter((e) => keep.includes(e)));
};
const wrapA = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Weltlage eines Turms bei Bug nach oben */
const turPos = (g: G, i: number): [number, number] => [g.px + g.ship.turrets[i][0], g.py + g.ship.turrets[i][1]];

describe('Sturmfregatte', () => {
  it('Grundausstattung: Hetzer vorn und hinten, Schlächter mittschiffs, zwei L-Bugwaffen', () => {
    const d = SHIPS.sturmfregatte;
    expect(d.cls).toBe('L');
    expect(d.gunSize).toBe('l');
    expect(d.guns.length).toBe(2);
    expect(d.turrets.length).toBe(10);
    const ids = d.turrets.map((_, i) => turretOf(lo(), d, i).id);
    expect(ids.filter((q) => q === 'schlaechter').length).toBe(2);
    expect(ids.filter((q) => q === 'hetzer').length).toBe(8);
    // vier kleine Türme sitzen am Bauch und bilden eine eigene Gruppe
    expect(d.belly!.filter(Boolean).length).toBe(4);
    expect(d.turretGroup!.every((g, i) => (g === 3) === d.belly![i])).toBe(true);
    // Sockel liegen spiegelbildlich
    for (let i = 0; i < 10; i += 2) expect(Math.abs(d.turrets[i][0] + d.turrets[i + 1][0])).toBeLessThan(d.size * 0.01);
    // der Schlächter passt nicht an die Türme in der Bordwand des Zerstörers (eigene Strahllogik nur für Türme auf Sockeln)
    expect(LTURRETS.schlaechter.cutter).toBeTruthy();
  });
});

describe('Werftwaffen', () => {
  it('beim ersten Auswählen eingebaut: Reißzahn, Hetzer und Schlächter – auch nach einem Zerstörer mit eigener Wahl', () => {
    setLoadout({ ship: 'klapperschlange' });
    setLoadout({ weapon: 'plasmasalve', groups: ['flak', 'neutron', 'tau'] });
    const l = setLoadout({ ship: 'sturmfregatte' });
    expect(l.weapon).toBe('reisszahn');
    expect(l.groups).toEqual(['hetzer', 'schlaechter', 'hetzer', 'hetzer']);
    // gespeicherte Ausrüstung aus der Zeit mit drei Gruppen: die Wahl bleibt, die Bauchtürme kommen dazu
    expect(setLoadout({ groups: ['flak', 'plasma', 'tau'] }).groups).toEqual(['flak', 'plasma', 'tau', 'hetzer']);
    setLoadout({ groups: ['hetzer', 'schlaechter', 'hetzer', 'hetzer'] });
    // eigene Wahl bleibt beim Schiff, auch nach einem Wechsel
    setLoadout({ weapon: 'plasmasalve' });
    setLoadout({ ship: 'klapperschlange' });
    expect(setLoadout({ ship: 'sturmfregatte' }).weapon).toBe('plasmasalve');
  });

  it('auf ihrem Schiff stärker, auf anderen nicht', () => {
    const d = SHIPS.sturmfregatte, k = 1 + d.native!.bonus;
    for (const id of ['reisszahn', 'hetzer', 'schlaechter']) { expect(isNative(d, id)).toBe(true); expect(nativeK(d, id)).toBe(k); }
    expect(nativeK(d, 'plasmasalve')).toBe(1);
    expect(nativeK(SHIPS.klapperschlange, 'reisszahn')).toBe(1);
    expect(nativeK(SHIPS.cobra, 'hetzer')).toBe(1);
  });
});

describe('Reißzahn', () => {
  /** Schüsse der Bordkanonen bei Dauerfeuer: Zeit und Seite (−1 links, +1 rechts) */
  const volley = (g: G, secs: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i < Math.round(secs / DT); i++) {
      still(g);
      const old = new Set(g.bullets);
      g.fireId = 1; g.update(DT);
      for (const b of g.bullets.filter((q) => !old.has(q))) if (b.src === 'gun') out.push([i * DT, Math.sign(b.x - g.px)]);
    }
    return out;
  };

  it('feuert als zeitversetztes Paar – erst ein Rohr, dann das andere, danach Abkühlpause', () => {
    const g = game();
    const s = volley(g, 8);
    expect(s.length).toBeGreaterThanOrEqual(6);
    // nie zwei Schüsse im selben Bild, Seiten wechseln sich ab
    for (let i = 1; i < s.length; i++) {
      expect(s[i][0]).toBeGreaterThan(s[i - 1][0]);
      expect(s[i][1]).toBe(-s[i - 1][1]);
    }
    // Abstand im Paar etwa 0,15 s, zwischen den Paaren etwa 1,45 s (Abkühlen 1,3 s nach dem zweiten Schuss; × Spieltempo)
    const gaps = s.slice(1).map((x, i) => x[0] - s[i][0]);
    const inPair = gaps.filter((_, i) => i % 2 === 0), between = gaps.filter((_, i) => i % 2 === 1);
    for (const d of inPair) expect(d / g.tempo).toBeGreaterThan(0.1), expect(d / g.tempo).toBeLessThan(0.2);
    for (const d of between) expect(d / g.tempo).toBeGreaterThan(1.2), expect(d / g.tempo).toBeLessThan(1.7);
  });

  it('bleibt ein Paar, auch wenn für die Waffe „gebündelt“ gemerkt ist', () => {
    store.set('x4-sektorbau-feuerart', JSON.stringify({ reisszahn: 'gebuendelt' }));
    const s = volley(game(), 3);
    expect(s.length).toBeGreaterThanOrEqual(2);
    expect(s[1][0]).toBeGreaterThan(s[0][0]);
    expect(s[1][1]).toBe(-s[0][1]);
  });

  it('kein künstlicher Schildbruch: gewöhnliches Geschoss, keine Durchschlagskraft gegen den Schild', () => {
    const w = WEAPONS.reisszahn;
    expect(w.hullPierce ?? 0).toBe(0);
    expect(w.shieldK ?? 1).toBe(1);
    expect(w.hullK ?? 1).toBe(1);
    expect(w.group).toBe('schwer');
  });
});

describe('Hetzer', () => {
  it('Läufe wechseln sich ab, die Kette streut zunehmend und sitzt nach einer Pause wieder eng', () => {
    const g = game();
    const e = g.makeEnemy('kanone', g.px, g.py - 500);
    e.hp = e.max = 1e7; e.sh = e.shMax = 0;
    g.enemies.push(e);
    const i0 = g.pTur.findIndex((t) => t.type === 'hetzer');
    const t = g.pTur[i0];
    const early: number[] = [], late: number[] = [], barrels: number[] = [];
    let restarts = 0;
    for (let f = 0; f < 60 * 12; f++) {
      still(g, [e]);
      e.x = g.px; e.y = g.py - 500; e.vx = e.vy = 0; e.hp = 1e7;
      // nur dieser Turm schießt
      g.pTur.forEach((q, k) => { if (k !== i0) q.cd = 1e9; });
      const seq0 = t.seq ?? 0, old = new Set(g.bullets);
      g.update(DT);
      if ((t.seq ?? 0) === seq0) continue;
      if (t.seq === 1 && seq0 > 1) restarts++;
      barrels.push(t.barrel ?? -1);
      // Geschoss dieses Turms: das nächste an seinem Sockel
      const [tx, ty] = turPos(g, i0);
      const b = g.bullets.filter((q) => !old.has(q)).filter((q) => q.src === `g${t.g}`).sort((p, q) => Math.hypot(p.x - tx, p.y - ty) - Math.hypot(q.x - tx, q.y - ty))[0];
      expect(b).toBeTruthy();
      const dev = Math.abs(wrapA(Math.atan2(b.vy, b.vx) - t.a));
      if (t.seq! <= 3) early.push(dev); else if (t.seq! >= 9) late.push(dev);
    }
    const sp = TURRETS.hetzer.spreadUp!, a0 = TURRETS.hetzer.gun.angle;
    // die ersten drei Schüsse jeder Kette liegen eng (höchstens Grundstreuung + zwei Stufen)
    expect(early.length).toBeGreaterThan(5);
    expect(Math.max(...early)).toBeLessThanOrEqual((a0 + 2 * sp.grow) * JITTER + 1e-9);
    // später streut er weiter (begrenzt)
    expect(late.length).toBeGreaterThan(5);
    expect(Math.max(...late)).toBeGreaterThan((a0 + 2 * sp.grow) * JITTER);
    expect(Math.max(...late)).toBeLessThanOrEqual((a0 + sp.max) * JITTER + 1e-9);
    // nach dem Nachladen beginnt eine neue, enge Kette
    expect(restarts).toBeGreaterThanOrEqual(2);
    // abwechselnd links und rechts
    for (let k = 1; k < barrels.length; k++) expect(barrels[k]).not.toBe(barrels[k - 1]);
  });
});

describe('Schlächter', () => {
  /** Nur die L-Türme schießen; Ziel steht vor dem Schiff in Reichweite. Liefert den Schaden je Bild am Ziel. */
  const run = (dt: number, secs: number, swap?: { at: number; to: E }) => {
    const g = game();
    const mk = () => { const e = g.makeEnemy('kanone', g.px, g.py - 350); e.hp = e.max = 1e7; e.sh = e.shMax = 0; return e; };
    let e = mk();
    const other = swap ? mk() : null;
    g.enemies.push(e);
    const L = g.pTur.filter((t) => t.L);
    const per: { t: number; dmg: number; burn: number; cut: number; tgt: E | null }[] = [];
    for (let f = 0; f < Math.round(secs / dt); f++) {
      const now = f * dt;
      if (swap && other && now >= swap.at && e !== other) { e.x = g.px + 4000; e = other; g.enemies.push(other); }
      still(g, [e]);
      e.x = g.px; e.y = g.py - 350; e.vx = e.vy = 0;
      g.pTur.forEach((q) => { if (!q.L) q.cd = 1e9; });
      const h0 = e.hp;
      g.update(dt);
      per.push({ t: now, dmg: h0 - e.hp, burn: L[0].burn ?? 0, cut: L[0].cut ?? 0, tgt: L[0].cutE ?? null });
      e.hp = 1e7;
    }
    return { g, per, L };
  };

  it('Feuerstoß etwa eine Sekunde, dann Abkühlen; die Wirkung wächst mit der Kontaktzeit', () => {
    const { g, per } = run(DT, 6);
    const on = per.filter((p) => p.dmg > 0);
    expect(on.length).toBeGreaterThan(10);
    // erster Stoß: zusammenhängende Bilder mit Schaden
    const i0 = per.findIndex((p) => p.dmg > 0);
    let i1 = i0; while (i1 < per.length && per[i1].dmg > 0) i1++;
    const len = (i1 - i0) * DT / g.tempo;
    expect(len).toBeGreaterThan(0.85);
    expect(len).toBeLessThan(1.15);
    // danach Pause von etwa zwei Sekunden
    let i2 = i1; while (i2 < per.length && per[i2].dmg === 0) i2++;
    expect(i2).toBeLessThan(per.length);
    expect((i2 - i1) * DT / g.tempo).toBeGreaterThan(1.7);
    expect((i2 - i1) * DT / g.tempo).toBeLessThan(2.4);
    // Ende des Stoßes trifft deutlich härter als der Anfang (Aufbau von 0,5 auf 1,5)
    const head = per.slice(i0, i0 + 6).reduce((a, p) => a + p.dmg, 0), tail = per.slice(i1 - 6, i1).reduce((a, p) => a + p.dmg, 0);
    expect(tail / head).toBeGreaterThan(2);
  });

  it('Zielwechsel beginnt den Aufbau von vorn', () => {
    const { per } = run(DT, 1.6, { at: 0.5, to: null as never });
    const before = per.filter((p) => p.t < 0.5 && p.burn > 0).at(-1)!, after = per.find((p) => p.t >= 0.5 && p.burn > 0)!;
    expect(before.cut).toBeGreaterThan(0.1);
    expect(after.tgt).not.toBe(before.tgt);
    expect(after.cut).toBeLessThan(0.05);
  });

  it('unabhängig von der Bildrate: gleicher Schaden je Feuerstoß bei 30 und 120 Bildern', () => {
    const total = (dt: number) => { const { per } = run(dt, 2.2); return per.reduce((a, p) => a + p.dmg, 0); };
    const a = total(1 / 30), b = total(1 / 120);
    expect(a).toBeGreaterThan(0);
    expect(Math.abs(a - b) / b).toBeLessThan(0.08);
  });

  it('Dauerleistung für Anzeige und Ausgleich berücksichtigt Pausen und Aufbau', () => {
    const d = LTURRETS.schlaechter, c = d.cutter!;
    expect(sustainedDps(d.gun, true)).toBeCloseTo((d.gun.dmg * ((c.start + c.peak) / 2) * c.on) / (c.on + c.cool), 5);
  });
});

describe('Durchbrand (Waran)', () => {
  /** Zwei Jäger hintereinander vor dem linken Bugrohr; Treffer nach einer Salve */
  const shoot = (special: boolean): [number, number] => {
    const g = game() as G & { doSpecial(): void; guns: number[]; speerT: number; dashCd: number };
    const gx = g.guns[0];
    const a = g.makeEnemy('jaeger', g.px + gx, g.py - 260), b = g.makeEnemy('jaeger', g.px + gx, g.py - 420);
    for (const e of [a, b]) { e.hp = e.max = 1e6; e.sh = e.shMax = 0; }
    g.enemies.push(a, b);
    if (special) { g.dashCd = 0; g.doSpecial(); expect(g.speerT).toBeGreaterThan(0); }
    for (let i = 0; i < 60; i++) {
      still(g, [a, b]);
      [a, b].forEach((e, k) => { e.x = g.px + gx; e.y = g.py - (k ? 420 : 260); e.vx = e.vy = 0; });
      g.fireId = i < 3 ? 1 : null;
      g.pTur.forEach((t) => { t.cd = 1e9; });
      g.update(DT);
    }
    return [1e6 - a.hp, 1e6 - b.hp];
  };

  it('ohne Durchbrand bleibt das Geschoss im ersten Jäger stecken', () => {
    const [a, b] = shoot(false);
    expect(a).toBeGreaterThan(0);
    expect(b).toBe(0);
  });

  it('mit Durchbrand schlägt es durch und trifft den zweiten mit voller Wucht', () => {
    const [a, b] = shoot(true);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeCloseTo(a, -1);
  });

  it('heißt Waran, Kennung bleibt sturmfregatte', () => {
    expect(SHIPS.sturmfregatte.name).toBe('Waran');
    expect(SHIPS.sturmfregatte.special).toBe('speer');
  });
});
