// Spielbarer Anfang „Der Angriff auf Zhin“: läuft auch ohne Zutun bis zum Ende, elf Kontakte, niemand fällt vor der Zeit
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ShooterGame } from '../src/minigames/shooter';
import { DEFAULT_LOADOUT } from '../src/minigames/loadout';
import type { Prolog } from '../src/minigames/prolog';
import { RUMPF_NAMEN, readPrologMark, setPrologMark, type PrologFacts, type PrologMark } from '../src/minigames/prologMark';
import { SCENES, afterProlog, sceneFor, type Scene, type Step } from '../src/data/scenes';

type E = { kind: string; parent?: object; x: number; y: number; sh: number };
type G = {
  update(dt: number): void; resize(w: number, h: number): void; hull: number; wave: number; enemies: E[]; prolog: Prolog | null; cine: boolean; quiet: boolean;
  wards: { name: string; dead: boolean; hull: number }[]; px: number; py: number; zoom: number; killEnemy(e: object, by: boolean): void; autopilot(): void;
  result(): { success: boolean; stars: number; points: number; prolog?: PrologFacts & { skipped: boolean } } | null;
  abort(): { prolog?: PrologFacts & { skipped: boolean } }; pointerDown(id: number, x: number, y: number): void; joy: unknown;
};
const DT = 1 / 60;
const make = (mark?: PrologMark, seed = 7): G => {
  const g = new ShooterGame({ level: 1, seed, mutator: null, mode: 'normal', mission: 'station', fog: false, prolog: true, prologMark: mark, controls: 'zwei', loadout: { ...DEFAULT_LOADOUT, wing: {} } } as never, 'xenon') as unknown as G;
  g.resize(390, 780);
  g.update(DT);
  return g;
};
/** weiterspielen, bis ok gilt; auto: der Autopilot fliegt, blinkt und antwortet mit */
const until = (g: G, ok: () => boolean, max: number, auto = false): number => {
  let t = 0;
  for (; t < max && !ok() && !g.result(); t += DT) { if (auto && g.prolog && !g.prolog.locked) g.autopilot(); g.update(DT); }
  return t;
};
const texts = (steps: Step[]): string[] => steps.flatMap((s) => (s.kind === 'say' ? [s.text] : s.kind === 'choice' ? [s.ask ?? '', ...s.options.flatMap((o) => [o.text, ...texts(o.then)])] : s.kind === 'image' ? [s.text ?? ''] : []));

describe('Spielbarer Anfang', () => {
  it('läuft ohne Zutun durch: elf Kontakte, Dock 2 und 3 fallen, der Jäger überlebt', () => {
    const g = make();
    let t = 0, max = 0, low = 100, first = 0, kAt = 0, stillAt = 0;
    const said = new Set<string>(), speak = g.prolog!.hud as unknown as { say: { text: string } | null };
    for (; t < 900 && !g.result(); t += DT) {
      g.update(DT);
      const p = g.prolog!;
      if (speak.say) said.add(speak.say.text);
      if (!p.still) low = Math.min(low, g.hull);
      max = Math.max(max, p.contacts);
      if (!first && p.contacts) first = t;
      if (!kAt && g.enemies.some((e) => e.kind === 'boss')) kAt = t;
      if (!stillAt && p.still) stillAt = t;
      if (!Number.isFinite(g.px + g.py + g.zoom)) throw new Error(`Lage unbestimmt bei ${t}`);
    }
    // Reihenfolge und Takt: erst die ruhige Nacht und das Klopfen, dann der Angriff, zuletzt das elfte Schiff und die Stille
    expect(first).toBeGreaterThan(240);
    expect(first).toBeLessThan(450);
    expect(kAt).toBeGreaterThan(first + 120);
    expect(stillAt).toBeGreaterThan(kAt + 10);
    expect(max).toBe(11);
    expect(low).toBeGreaterThan(5);
    expect(g.wave).toBe(-1);
    expect(g.wards.slice(0, 4).map((w) => w.dead)).toEqual([false, false, true, true]);
    const r = g.result()!;
    // Abschüsse der Werfttürme und von Dren zählen nicht als eigene; wer schweigt, bekommt den Namen der Morgenschicht und keinen Alarm
    expect(r.prolog).toMatchObject({ kills: 0, skipped: false, name: RUMPF_NAMEN[0], alarm: false });
    expect(r.points).toBe(0);
    expect(t).toBeGreaterThan(600);
    expect(t).toBeLessThan(860);
    // jede Funkzeile passt ins Funkfeld (vier Zeilen im Hochformat)
    expect(said.size).toBeGreaterThan(40);
    for (const s of said) expect(s.length, s).toBeLessThan(175);
  }, 60000);

  it('am Anfang ist die Steuerung gesperrt; im Kampf zählen eigene Abschüsse, die der Türme nicht', () => {
    const g = make();
    g.pointerDown(1, 60, 600);
    expect(g.joy).toBeNull();
    expect(g.quiet && g.cine).toBe(true);
    const k = make({ akt: 3, facts: { kills: 0, name: 'Dickkopf', alarm: false } });
    const free = () => k.enemies.filter((e) => !e.parent && !k.prolog!.keeps.has(e as never));
    until(k, () => free().length >= 2, 90);
    expect(k.prolog!.locked).toBe(false);
    const before = k.prolog!.kills, [a, b] = free();
    (k as unknown as { logSrc: string }).logSrc = 'gun'; // der letzte Treffer davor kann von einem Werftturm stammen
    k.killEnemy(a, true); k.killEnemy(b, false);
    expect(k.prolog!.kills).toBe(before + 1);
    expect(k.abort().prolog).toMatchObject({ kills: before + 1, skipped: true, name: 'Dickkopf' });
  });

  it('das elfte Schiff lässt sich nicht vor seinem Schuss aufhalten', () => {
    const g = make({ akt: 5, facts: { kills: 9, name: 'Dickkopf', alarm: true, karrak: true } });
    let boss = false;
    for (let t = 0; t < 300 && !g.result(); t += DT) {
      g.update(DT);
      for (const e of [...g.enemies]) if (e.kind === 'boss') { boss = true; if (!g.prolog!.still) (e as unknown as { hp: number }).hp = 1; } else if (!e.parent) g.killEnemy(e, true);
    }
    expect(boss).toBe(true);
    expect(g.wards[2].dead).toBe(true);
    // was vorher geschah, bleibt erhalten; dazu kommt die Zahl der Geretteten
    expect(g.result()!.prolog).toMatchObject({ kills: 9, name: 'Dickkopf', alarm: true, karrak: true, skipped: false });
    expect(g.result()!.prolog!.saved! % 4).toBe(0);
  }, 60000);

  it('Antworten haben Folgen: Name von Rumpf 31 und Alarm', () => {
    const g = make();
    g.prolog!.prefer = 1;
    until(g, () => !!g.prolog!.facts.name, 240, true);
    expect(g.prolog!.facts.name).toBe('Dickkopf');
    const k = make({ akt: 2, facts: { kills: 0, name: 'Dickkopf' } });
    k.prolog!.prefer = 0;
    until(k, () => k.prolog!.facts.alarm !== undefined, 240, true);
    expect(k.prolog!.facts.alarm).toBe(true);
  }, 60000);

  it('wer spielt, bringt die Karrak durch', () => {
    const g = make({ akt: 3, facts: { kills: 0, name: 'Morgenschicht', alarm: true } }, 3);
    until(g, () => g.prolog!.facts.karrak !== undefined, 200, true);
    expect(g.prolog!.facts.karrak).toBe(true);
    expect(g.prolog!.kills).toBeGreaterThan(1);
  }, 60000);
});

describe('Lesezeichen je Akt', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('merkt sich Akt und Folgen, lehnt Unsinn ab', () => {
    const m = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
    expect(readPrologMark()).toBeNull();
    const mark: PrologMark = { akt: 3, facts: { kills: 0, name: 'Dickkopf', alarm: true } };
    setPrologMark(mark);
    expect(readPrologMark()).toEqual(mark);
    for (const bad of ['{', '{"akt":1,"facts":{"kills":0}}', '{"akt":9,"facts":{"kills":0}}', '{"akt":3}']) { m.set('x4-sektorbau-prolog', bad); expect(readPrologMark()).toBeNull(); }
    setPrologMark(null);
    expect(m.size).toBe(0);
  });
});

describe('Elf Wochen später', () => {
  const say = (f: PrologFacts) => texts(afterProlog(f).steps).join(' ');
  it('spricht über das, was in der Nacht wirklich geschehen ist', () => {
    const gut = say({ kills: 4, name: 'Dickkopf', alarm: true, karrak: true, saved: 32 });
    expect(gut).toContain('Vier Schiffe');
    expect(gut).toContain('„Dickkopf“');
    expect(gut).toContain('Halle 3');
    expect(gut).toContain('Vesh');
    expect(gut).toContain('alle zweiunddreißig');
    const schlecht = say({ kills: 0, name: 'Morgenschicht', alarm: false, karrak: false, saved: 12 });
    expect(schlecht).toContain('keinen von ihnen erwischt');
    expect(schlecht).toContain('zwölf von zweiunddreißig');
    expect(schlecht).toContain('sechs von der Karrak');
    expect(schlecht).not.toContain('Halle 3');
    expect(schlecht).not.toContain('Frühstück');
  });
  it('wer übersprungen hat, hört nichts von Dren, dem Schild oder dem Klopfen', () => {
    const s = say({ kills: 0 });
    for (const w of ['Dren', 'Schild', 'klopft', 'Karrak']) expect(s).not.toContain(w);
  });
  it('kommt für jede Kombination ohne Lücken aus', () => {
    for (const kills of [0, 1, 3, 7, 10]) for (const alarm of [undefined, true, false]) for (const karrak of [undefined, true, false]) for (const saved of [undefined, 4, 20, 32]) {
      expect(say({ kills, name: 'Dickkopf', alarm, karrak, saved })).not.toMatch(/undefined|NaN|\$\{/);
    }
  });
  it('Kapitel 1 wiederholt den Angriff danach nicht', () => {
    expect(sceneFor('refinery', false)).toBe('refinery');
    const s = sceneFor('refinery', true) as Scene;
    expect(s.steps.some((q) => q.kind === 'page')).toBe(false);
    expect(s.steps.at(-1)).toBe(SCENES.refinery.steps.at(-1));
  });
});
