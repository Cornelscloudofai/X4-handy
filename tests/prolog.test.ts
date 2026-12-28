// Spielbarer Anfang „Der Angriff auf Zhin“: läuft auch ohne Zutun bis zum Ende, elf Kontakte, niemand fällt vor der Zeit
import { describe, expect, it } from 'vitest';
import { ShooterGame } from '../src/minigames/shooter';
import { DEFAULT_LOADOUT } from '../src/minigames/loadout';
import type { Prolog } from '../src/minigames/prolog';
import { SCENES, afterProlog, sceneFor, type Scene } from '../src/data/scenes';

type E = { kind: string; parent?: object; x: number; y: number; sh: number };
type G = {
  update(dt: number): void; resize(w: number, h: number): void; hull: number; wave: number; enemies: E[]; prolog: Prolog | null; cine: boolean; quiet: boolean;
  wards: { name: string; dead: boolean; hull: number }[]; px: number; py: number; zoom: number; killEnemy(e: object, by: boolean): void;
  result(): { success: boolean; stars: number; points: number; prolog?: { kills: number; skipped: boolean } } | null;
  abort(): { prolog?: { kills: number; skipped: boolean } }; pointerDown(id: number, x: number, y: number): void; joy: unknown;
};
const DT = 1 / 60;
const make = (): G => {
  const g = new ShooterGame({ level: 1, seed: 7, mutator: null, mode: 'normal', mission: 'station', fog: false, prolog: true, controls: 'zwei', loadout: { ...DEFAULT_LOADOUT, wing: {} } } as never, 'xenon') as unknown as G;
  g.resize(390, 780);
  return g;
};

describe('Spielbarer Anfang', () => {
  it('läuft ohne Zutun durch: elf Kontakte, Dock 2 und 3 fallen, der Jäger überlebt', () => {
    const g = make();
    let t = 0, max = 0, low = 100, first = 0, kAt = 0, stillAt = 0;
    for (; t < 260 && !g.result(); t += DT) {
      g.update(DT);
      const p = g.prolog!;
      if (!p.still) low = Math.min(low, g.hull);
      max = Math.max(max, p.contacts);
      if (!first && p.contacts) first = t;
      if (!kAt && g.enemies.some((e) => e.kind === 'boss')) kAt = t;
      if (!stillAt && p.still) stillAt = t;
      expect(Number.isFinite(g.px + g.py + g.zoom)).toBe(true);
    }
    // Reihenfolge und Takt: erst Ruhe, dann der Angriff, zuletzt das elfte Schiff und die Stille
    expect(first).toBeGreaterThan(20);
    expect(first).toBeLessThan(45);
    expect(kAt).toBeGreaterThan(first + 30);
    expect(stillAt).toBeGreaterThan(kAt + 10);
    expect(max).toBe(11);
    expect(low).toBeGreaterThan(5);
    expect(g.wave).toBe(-1);
    expect(g.wards.map((w) => w.dead)).toEqual([false, false, true, true]);
    const r = g.result()!;
    // Abschüsse der Werfttürme zählen nicht als eigene
    expect(r.prolog).toEqual({ kills: 0, skipped: false });
    expect(r.points).toBe(0);
    expect(t).toBeGreaterThan(90);
    expect(t).toBeLessThan(190);
  });

  it('am Anfang ist die Steuerung gesperrt, danach frei; eigene Abschüsse zählen, Türme nicht', () => {
    const g = make();
    g.update(DT);
    g.pointerDown(1, 60, 600);
    expect(g.joy).toBeNull();
    expect(g.quiet && g.cine).toBe(true);
    let t = 0;
    for (; t < 60 && !g.enemies.length; t += DT) g.update(DT);
    expect(g.prolog!.locked).toBe(false);
    const e = g.enemies[0];
    g.killEnemy(e, true);
    g.killEnemy(g.enemies[1], false);
    expect(g.prolog!.kills).toBe(1);
    expect(g.abort().prolog).toEqual({ kills: 1, skipped: true });
  });

  it('das elfte Schiff lässt sich nicht vor seinem Schuss aufhalten', () => {
    const g = make();
    for (let t = 0; t < 260 && !g.result(); t += DT) {
      g.update(DT);
      for (const e of [...g.enemies]) if (e.kind !== 'boss' && !e.parent) g.killEnemy(e, true);
      for (const e of [...g.enemies]) if (e.kind === 'boss' && !g.prolog!.still) (e as unknown as { hp: number }).hp = 1;
    }
    expect(g.result()!.prolog!.kills).toBe(10);
    expect(g.wards[2].dead).toBe(true);
  });

  it('danach: Kerra nennt die Zahl der Abschüsse, Kapitel 1 wiederholt den Angriff nicht', () => {
    const say = (k: number) => afterProlog(k).steps.flatMap((s) => (s.kind === 'say' ? [s.text] : [])).join(' ');
    expect(say(4)).toContain('Vier von elf');
    expect(say(10)).toContain('Zehn von elf');
    expect(say(0)).not.toContain('Keinen von elf');
    expect(sceneFor('refinery', false)).toBe('refinery');
    const s = sceneFor('refinery', true) as Scene;
    expect(s.steps.some((q) => q.kind === 'page')).toBe(false);
    expect(s.steps.at(-1)).toBe(SCENES.refinery.steps.at(-1));
  });
});
