import { describe, expect, it } from 'vitest';
import { BREAK_DMG, DuelSim, RELOAD_T, facing, sideAt, sysOf, toWorld, type DEvent, type DInput } from '../src/minigames/duelSim';
import { NO_PAST, remember } from '../src/minigames/duelMemory';
import { play } from './duelBot';

const still: DInput = { mx: 0, my: 0, aim: null, charge: false };
/** Lage zum Prüfen: Gegner im Abstand d über dem Spieler, beide stehen, keine Wracks, Gefecht läuft */
function setup(d = 330, level: 1 | 3 | 5 = 3): DuelSim {
  const s = new DuelSim(level, 5);
  s.cover = []; s.p.x = 0; s.p.y = 0; s.e.x = 0; s.e.y = -d; s.p.ang = -Math.PI / 2; s.e.ang = Math.PI / 2;
  s.open = true; s.mode = 'erholen';
  return s;
}
const run = (s: DuelSim, secs: number, inp: DInput | ((s: DuelSim) => DInput) = still): DEvent[] => {
  const ev: DEvent[] = [];
  for (let i = 0; i < secs * 60; i++) { s.update(1 / 60, typeof inp === 'function' ? inp(s) : inp); ev.push(...s.events.splice(0)); }
  return ev;
};
/** Gegner festhalten: denkt nicht, treibt nicht */
const freeze = (s: DuelSim) => { (s as unknown as { think: () => void }).think = () => { s.e.vx = s.e.vy = s.e.spin = 0; }; };

describe('Schweres Gefecht', () => {
  it('Schildseiten: Bug, Steuerbord, Heck und Backbord liegen, wo sie hingehören', () => {
    const s = setup();
    const at = (f: number, r: number) => sideAt(s.p, f * s.p.hl, r * s.p.hw);
    expect([at(1, 0), at(0, 1), at(-1, 0), at(0, -1)]).toEqual([0, 1, 2, 3]);
    // Bug nach oben: rechts im Bild ist Steuerbord
    expect(facing(s.p, 100, 0)).toBe(1);
    expect(toWorld(s.p, 10, 0)[1]).toBeCloseTo(-10);
  });

  it('Salve: halten lädt, loslassen feuert, danach wird nachgeladen; zu kurz geladen verpufft', () => {
    const s = setup(); freeze(s);
    let ev = run(s, 0.3, { ...still, aim: -Math.PI / 2, charge: true });
    ev = run(s, 0.1, { ...still, aim: -Math.PI / 2 });
    expect(ev.some((e) => e.t === 'dud')).toBe(true);
    expect(s.stats.salvos).toBe(0);
    ev = run(s, 2.2, { ...still, aim: -Math.PI / 2, charge: true });
    expect(ev.filter((e) => e.t === 'charged').length).toBe(1);
    ev = run(s, 0.4, { ...still, aim: -Math.PI / 2 });
    expect(ev.filter((e) => e.t === 'shot').length).toBe(6);
    expect(s.reload).toBeGreaterThan(RELOAD_T - 0.6);
    // beim Nachladen lädt nichts
    run(s, 0.5, { ...still, aim: -Math.PI / 2, charge: true });
    expect(s.charge).toBe(0);
  });

  it('volle Salve schlägt eine Schildseite ein, der Einschlag schiebt das Schiff; die anderen Seiten stehen noch', () => {
    const s = setup(); freeze(s);
    s.e.shield = [60, 165, 165, 165];
    (s as unknown as { think: () => void }).think = () => undefined;
    run(s, 2, { ...still, aim: -Math.PI / 2, charge: true });
    const ev = run(s, 1.2, { ...still, aim: -Math.PI / 2 });
    expect(ev.some((e) => e.t === 'sideDown' && e.who === 'e' && e.side === 0)).toBe(true);
    expect(s.e.hull).toBeLessThan(s.e.hullMax);
    expect(s.e.shield.slice(1)).toEqual([165, 165, 165]);
    expect(s.e.vy).toBeLessThan(-10);
  });

  it('zusammengebrochene Seite kommt nach Ruhe schwächer wieder; ohne Generator gar nicht', () => {
    for (const gen of [true, false]) {
      const s = setup(); freeze(s);
      s.e.shield[1] = 1; if (!gen) sysOf(s.e, 'schild').hp = 0;
      (s as unknown as { hurt: (a: unknown, x: number, y: number, d: number, k: string) => void }).hurt(s.e, ...toWorld(s.e, 0, s.e.hw), 20, 'salve');
      expect(s.e.shield[1]).toBe(0);
      run(s, 8);
      expect(s.e.shield[1]).toBe(0);
      run(s, 30);
      if (gen) { expect(s.e.shield[1]).toBeGreaterThan(100); expect(s.e.shield[1]).toBeLessThan(s.e.shMax * 0.83); } else expect(s.e.shield[1]).toBe(0);
    }
  });

  it('jeder Angriff kündigt sich an; schwerer Schaden in der Vorwarnung unterbricht ihn', () => {
    const s = setup(330, 5);
    (s as unknown as { pause: number }).pause = 0; s.mode = 'lauern';
    let ev: DEvent[] = [];
    for (let i = 0; i < 600 && !s.act; i++) ev = run(s, 1 / 60);
    expect(ev.some((e) => e.t === 'windup')).toBe(true);
    expect(s.act!.dur).toBeGreaterThan(0.9);
    // während der Vorwarnung fliegt noch nichts
    expect(s.bolts.length + s.torps.length).toBe(0);
    const hurt = (s as unknown as { hurt: (a: unknown, x: number, y: number, d: number, k: string) => void }).hurt.bind(s);
    hurt(s.e, ...toWorld(s.e, 0, s.e.hw), BREAK_DMG + 1, 'salve');
    ev = run(s, 0.1);
    expect(ev.some((e) => e.t === 'interrupt')).toBe(true);
    expect(s.act).toBeNull();
    expect(s.mode).toBe('taumeln');
  });

  it('Ausweichstoß versetzt das Schiff aus der festen Schusslinie der Bugkanonen', () => {
    const go = (dodge: boolean) => {
      const s = setup(340); s.mode = 'angriff'; s.p.vx = s.p.vy = 0;
      s.act = { kind: 'speer', t: 0, dur: 1.7, aim: Math.PI / 2, locked: false, taken: 0, side: 0, fired: 0, next: 0, run: 0, guess: 0, feint: false };
      let done = false;
      run(s, 3.2, (q) => { if (dodge && !done && q.act?.locked) { done = true; q.dodge(1, 0); } return { ...still, mx: done ? 1 : 0 }; });
      return s.stats.taken;
    };
    expect(go(false)).toBeGreaterThan(120);
    expect(go(true)).toBeLessThan(60);
  });

  /** ein Angriff mit den Bugkanonen, dem man zur Seite dir (Welt, ±1) ausweicht (0: gar nicht) */
  const volley = (s: DuelSim, dir: number, guess = 0): number => {
    const before = s.stats.taken;
    s.p.x = s.p.y = s.p.vx = s.p.vy = s.p.burstCd = 0; s.p.shield = [150, 150, 150, 150]; s.e.x = s.e.vx = s.e.vy = 0; s.e.y = -340; s.e.ang = Math.PI / 2; s.bolts = [];
    s.mode = 'angriff'; s.act = { kind: 'speer', t: 0, dur: 1.7, aim: Math.PI / 2, locked: false, taken: 0, side: 0, fired: 0, next: 0, run: 0, guess, feint: false };
    let done = false;
    run(s, 2.9, (q) => { if (dir && !done && q.act?.locked) { done = true; q.dodge(dir, 0); } return { ...still, mx: done ? dir : 0 }; });
    return s.stats.taken - before;
  };

  it('sie lernt die Ausweichseite und hält dorthin vor; die andere Seite führt sie in die Irre', () => {
    const s = setup(340);
    volley(s, 1); volley(s, 1);
    expect(s.habit.n).toBe(2);
    expect(Math.abs(s.habit.side)).toBeGreaterThan(0.6);
    const g = Math.sign(s.habit.side);
    const same = volley(s, 1, g), other = volley(s, -1, g);
    expect(same).toBeGreaterThan(40);
    expect(other).toBeLessThan(same);
    expect(s.stats.fooled).toBe(1);
    // danach ist sie unsicher
    expect(Math.abs(s.habit.side)).toBeLessThan(0.6);
  });

  it('Finte: ist die Salve draußen, folgt der echte Angriff mit kurzer Vorwarnung', () => {
    const s = setup(340, 5);
    s.mode = 'angriff'; s.reload = 1.5;
    s.act = { kind: 'breitseite', t: 0, dur: 1.2, aim: Math.PI / 2, locked: false, taken: 0, side: 1, fired: 0, next: 0, run: 0, guess: 0, feint: true };
    const ev = run(s, 0.9);
    expect(ev.some((e) => e.t === 'feint')).toBe(true);
    expect(s.bolts.some((b) => b.kind === 'plasma')).toBe(false);
    expect(s.act?.kind).toBe('speer');
    expect(s.act!.feint).toBe(false);
    expect(s.act!.dur).toBeGreaterThan(0.8);
  });

  it('Gedächtnis: Rumpfnummer, Narben, Verrat und Gewohnheit wirken im nächsten Gefecht', () => {
    let q = remember(NO_PAST, { how: 'entkommen', dishonor: false, side: 0.9, breaks: 4, broken: ['turmL'] });
    expect(q).toMatchObject({ n: 1, won: 1, lost: 0, scars: ['turmL'] });
    const s = new DuelSim(3, 5, q), l = sysOf(s.e, 'turmL');
    expect(l.hp).toBeLessThan(l.max);
    expect(s.habit.side).toBeGreaterThan(0.6);
    const ev = run(s, 2);
    expect(ev.find((e) => e.t === 'say')).toMatchObject({ text: expect.stringContaining('geflickten Platten') });
    q = remember(q, { how: 'zerstoert', dishonor: true, side: 0, breaks: 0, broken: ['bug'] });
    expect(q).toMatchObject({ n: 2, lost: 1, dishonor: true, scars: [] });
    const v = new DuelSim(3, 5, q);
    run(v, 2); v.answer(0);
    expect(v.mood).toBe('gereizt');
    expect(remember(q, { how: 'aufgebracht', dishonor: false, side: 0, breaks: 0, broken: [] }).dishonor).toBe(false);
  });

  it('Notreparatur braucht Ersatzteile und Ruhe: ein Rumpftreffer bricht sie ab', () => {
    const s = setup(); freeze(s);
    expect(s.repair()).toBe(false);
    sysOf(s.p, 'bug').hp = 0;
    expect(s.repair()).toBe(true);
    s.p.shield = [0, 0, 0, 0];
    (s as unknown as { hurt: (a: unknown, x: number, y: number, d: number, k: string) => void }).hurt(s.p, 0, 0, 20, 'speer');
    expect(s.repairT).toBe(-1);
    expect(s.kits).toBe(2);
    s.repair(); run(s, 5);
    expect(sysOf(s.p, 'bug').hp).toBeGreaterThan(0);
    expect(s.kits).toBe(1);
  });

  it('Übergabe: annehmen beendet das Gefecht, weiterschießen gilt als Verrat', () => {
    const make = () => { const s = setup(); s.mood = 'respekt'; s.e.hull = 1; s.e.sys.forEach((q) => { if (q.id !== 'antrieb') q.hp = 0; }); (s as unknown as { torpLeft: number }).torpLeft = 0; run(s, 0.1); return s; };
    const a = make();
    expect(a.mode).toBe('ergeben');
    a.answer(0);
    expect(a.outcome).toBe('aufgebracht');
    const b = make();
    b.answer(1);
    expect(b.dishonor).toBe(true);
    expect(b.mode).toBe('lauern');
  });

  it('ein Duell dauert ein bis vier Minuten und ist auf mittlerer Stufe zu gewinnen, auf Stufe 5 auch zu verlieren', () => {
    const three = Array.from({ length: 10 }, (_, i) => play(3, 300 + i, 0.6)), five = Array.from({ length: 10 }, (_, i) => play(5, 300 + i, 0.6));
    const secs = three.map((s) => s.t - s.openAt).sort((a, b) => a - b);
    expect(secs[5]).toBeGreaterThan(80);
    expect(secs[5]).toBeLessThan(240);
    expect(three.every((s) => s.outcome)).toBe(true);
    expect(three.filter((s) => s.outcome !== 'verloren').length).toBeGreaterThanOrEqual(6);
    expect(five.filter((s) => s.outcome === 'verloren').length).toBeGreaterThanOrEqual(2);
  }, 60000);
});
