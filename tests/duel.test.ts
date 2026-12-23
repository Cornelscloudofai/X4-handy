import { describe, expect, it } from 'vitest';
import { alive, BREAK_DMG, DuelSim, RELOAD_T, facing, shipStick, sideAt, sysOf, toWorld, wrap, type DEvent, type DInput } from '../src/minigames/duelSim';
import { NEW_CREW as CREW, crewAfter } from '../src/minigames/duelCrew';
import { DEFAULT_GEAR, FISH, GUNS, GUN_IDS, MIS_IDS, TURS, TUR_IDS, duelGear, gunsFor, homeK, tursFor, type GunId } from '../src/minigames/duelGear';
import { NO_PAST, remember } from '../src/minigames/duelMemory';
import { DUEL_M, DUEL_SHIPS, DUEL_SHIP_IDS } from '../src/minigames/duelShip';
import { PARTS, PART_IDS, duelMods, fitted, loot, lootSlots, partFits, salvage, togglePart } from '../src/minigames/duelLoot';
import { FOES, FOE_IDS, GROUP, canScene, groupText, wingSetup } from '../src/minigames/duelFoe';
import { LTURRET_IDS, MISSILE_IDS, TURRET_IDS, WEAPON_IDS, X4_LENGTH } from '../src/minigames/loadout';
import { ENEMY_X4 } from '../src/minigames/shooterData';
import type { ModStats } from '../src/minigames/mods';
import { DuelFilm, setFilmOff } from '../src/minigames/duelFilm';
import { rng } from '../src/minigames/common';
import { slug } from '../src/render/portraits';
import { bot, play } from './duelBot';

const NEW_CREW_SLUGS = CREW.mates.map((m) => slug(m.name));

const still: DInput = { mx: 0, my: 0, aim: null, charge: false };
/** Seitenbatterien schweigen */
const hush = (s: DuelSim) => { (s as unknown as { battery: () => void }).battery = () => {}; };
/** Lage zum Prüfen: Gegner im Abstand d über dem Spieler, beide stehen, keine Wracks, Gefecht läuft */
function setup(d = 330, level: 1 | 3 | 5 = 3): DuelSim {
  const s = new DuelSim(level, 5);
  s.cover = []; s.p.x = 0; s.p.y = 0; s.e.x = 0; s.e.y = -d; s.p.ang = -Math.PI / 2; s.e.ang = Math.PI / 2;
  s.open = true; s.mode = 'erholen'; hush(s);
  return s;
}
const run = (s: DuelSim, secs: number, inp: DInput | ((s: DuelSim) => DInput) = still): DEvent[] => {
  const ev: DEvent[] = [];
  for (let i = 0; i < secs * 60; i++) { s.update(1 / 60, typeof inp === 'function' ? inp(s) : inp); ev.push(...s.events.splice(0)); }
  return ev;
};
/** Gegner festhalten: denkt nicht, treibt nicht */
const freeze = (s: DuelSim) => { (s as unknown as { think: () => void }).think = () => { s.e.vx = s.e.vy = s.e.spin = 0; }; hush(s); };

describe('Schweres Gefecht', () => {
  it('Schildseiten: Bug, Steuerbord, Heck und Backbord liegen, wo sie hingehören', () => {
    const s = setup();
    const at = (f: number, r: number) => sideAt(s.p, f * s.p.hl, r * s.p.hw);
    expect([at(1, 0), at(0, 1), at(-1, 0), at(0, -1)]).toEqual([0, 1, 2, 3]);
    // Bug nach oben: rechts im Bild ist Steuerbord
    expect(facing(s.p, 100, 0)).toBe(1);
    expect(toWorld(s.p, 10, 0)[1]).toBeCloseTo(-10);
  });

  it('linker Stick aus Sicht des Schiffs: oben geradeaus, rechts nach Steuerbord, in jeder Lage', () => {
    for (const ang of [-Math.PI / 2, 0, Math.PI / 2, 2.4, -2.9]) {
      const q = { x: 0, y: 0, ang }, up = shipStick(ang, 0, -1), right = shipStick(ang, 1, 0), down = shipStick(ang, 0, 1);
      const [ux, uy] = toWorld(q, 1, 0), [rx, ry] = toWorld(q, 0, 1);
      expect(up[0]).toBeCloseTo(ux); expect(up[1]).toBeCloseTo(uy);
      expect(right[0]).toBeCloseTo(rx); expect(right[1]).toBeCloseTo(ry);
      expect(down[0]).toBeCloseTo(-ux);
    }
    expect(Math.hypot(...shipStick(1, 0.08, 0.05))).toBe(0);
  });

  it('Seitwärtsflug: der linke Stick schiebt quer, ohne den Bug zu drehen, und fast so schnell wie vorwärts', () => {
    const go = (mx: number, my: number) => { const s = setup(900); freeze(s); s.p.ang = -Math.PI / 2; run(s, 4, { ...still, mx, my }); return s.p; };
    const side = go(1, 0), fwd = go(0, -1), back = go(0, 1);
    expect(side.ang).toBeCloseTo(-Math.PI / 2, 5);
    expect(side.x).toBeGreaterThan(Math.abs(fwd.y) * 0.85);
    expect(Math.abs(side.y)).toBeLessThan(1);
    expect(back.y).toBeGreaterThan(Math.abs(fwd.y) * 0.6);
    expect(side.lat).toBeGreaterThan(0.9);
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
    s.e.shield = [40, 235, 235, 235]; s.pair = 1;
    (s as unknown as { think: () => void }).think = () => undefined;
    run(s, 2, { ...still, aim: -Math.PI / 2, charge: true });
    const ev = run(s, 1.2, { ...still, aim: -Math.PI / 2 });
    expect(ev.some((e) => e.t === 'sideDown' && e.who === 'e' && e.side === 0)).toBe(true);
    expect(s.e.hull).toBeLessThan(s.e.hullMax);
    expect(s.e.shield.slice(1)).toEqual([235, 235, 235]);
    expect(s.e.vy).toBeLessThan(-10);
  });

  it('zusammengebrochene Seite kommt nach Ruhe schwächer wieder; ohne Generator gar nicht', () => {
    for (const gen of [true, false]) {
      const s = setup(); freeze(s);
      s.e.shield[1] = 1; if (!gen) { sysOf(s.e, 'schild').hp = 0; sysOf(s.e, 'schild').parts[0].gone = true; }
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
    let q = remember(NO_PAST, { how: 'entkommen', dishonor: false, side: 0.9, breaks: 4, broken: ['turmL'], mates: [], data: false });
    expect(q).toMatchObject({ n: 1, won: 1, lost: 0, scars: ['turmL'] });
    const s = new DuelSim(3, 5, q), l = sysOf(s.e, 'turmL');
    expect(l.hp).toBeLessThan(l.max);
    expect(s.habit.side).toBeGreaterThan(0.6);
    const ev = run(s, 2);
    expect(ev.find((e) => e.t === 'say')).toMatchObject({ text: expect.stringContaining('geflickten Platten') });
    q = remember(q, { how: 'zerstoert', dishonor: true, side: 0, breaks: 0, broken: ['bug'], mates: [], data: false });
    expect(q).toMatchObject({ n: 2, lost: 1, dishonor: true, scars: [] });
    const v = new DuelSim(3, 5, q);
    run(v, 2); v.answer(0);
    expect(v.mood).toBe('gereizt');
    expect(remember(q, { how: 'aufgebracht', dishonor: false, side: 0, breaks: 0, broken: [], mates: [], data: false }).dishonor).toBe(false);
  });

  it('Notreparatur braucht Ersatzteile und Ruhe: ein Rumpftreffer bricht sie ab', () => {
    const s = setup(); freeze(s);
    expect(s.repair()).toBe(false);
    sysOf(s.p, 'bug').hp = 0;
    expect(s.repair()).toBe(true);
    // die Besatzung fragt, wer gehen soll; die Maschine steht oben
    expect(s.ask?.opts[0]).toContain('Maschine');
    s.answer(0);
    expect(s.mate('maschine').away).toBe(true);
    s.p.shield = [0, 0, 0, 0];
    (s as unknown as { hurt: (a: unknown, x: number, y: number, d: number, k: string) => void }).hurt(s.p, 0, 0, 20, 'speer');
    expect(s.repairT).toBe(-1);
    expect(s.kits).toBe(2);
    s.repair(); s.answer(0); run(s, 5);
    expect(s.mate('maschine').away).toBe(false);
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

  const hit = (s: DuelSim, who: 'p' | 'e', f: number, r: number, dmg: number, gun?: GunId) => { const q = s[who], [x, y] = toWorld(q, f, r); (s as unknown as { hurt: (a: unknown, x: number, y: number, d: number, k: string, full?: boolean, m?: unknown) => void }).hurt(q, x, y, dmg, 'salve', false, gun && GUNS[gun]); };

  it('Waffenrollen: Pulslaser bricht Schilde, Bolzen den Rumpf, Störblitz legt ein System lahm, den Antrieb am längsten', () => {
    const shield = (m: GunId) => { const s = setup(); hit(s, 'e', 0, s.e.hw, 60, m); return s.e.shMax - s.e.shield[1]; };
    expect(shield('puls')).toBeGreaterThan(shield('bolzen') * 3);
    // Ionen taugen nicht gegen Schilde
    expect(shield('puls')).toBeGreaterThan(shield('stoerblitz') * 5);
    const n = setup(); hit(n, 'e', 0, n.e.hw, 60, 'puls');
    expect(n.e.shield[0]).toBeLessThan(n.e.shMax); expect(n.e.shield[2]).toBeLessThan(n.e.shMax); expect(n.e.shield[3]).toBe(n.e.shMax);
    const hull = (m: GunId) => { const s = setup(); s.e.shield = [0, 0, 0, 0]; hit(s, 'e', 0, s.e.hw, 60, m); return s.e.hullMax - s.e.hull; };
    expect(hull('bolzen')).toBeGreaterThan(hull('puls') * 1.5);
    const s = setup(); freeze(s); s.e.shield = [0, 0, 0, 0];
    hit(s, 'e', -s.e.hl, 0, 60, 'stoerblitz');
    expect(sysOf(s.e, 'antrieb').off).toBeGreaterThan(7);
    run(s, 10); expect(sysOf(s.e, 'antrieb').off).toBeGreaterThan(0);
    const ev = run(s, 1.8);
    expect(sysOf(s.e, 'antrieb').off).toBe(0);
    expect(ev.some((e) => e.t === 'sysUp' && e.id === 'antrieb')).toBe(true);
  });

  it('jede Dragon-Waffe feuert, trifft und wird gezählt; Thermal und Plasma kommen am Schild vorbei, die Lanze trifft sofort', () => {
    for (const id of GUN_IDS) {
      const s = new DuelSim(3, 5, NO_PAST, { ...DEFAULT_GEAR, guns: [id, id, id] });
      s.cover = []; s.veils = []; s.p.x = 0; s.p.y = 0; s.e.x = 0; s.e.y = -250; s.p.ang = -Math.PI / 2; s.e.ang = 0; s.open = true; s.mode = 'erholen'; freeze(s);
      run(s, 3.4, { ...still, aim: -Math.PI / 2, charge: true });
      expect(s.charge, id).toBe(1);
      const ev = run(s, 0.05, { ...still, aim: -Math.PI / 2 });
      if (id === 'boson') expect(s.stats.hits).toBe(1);
      ev.push(...run(s, 2.4, { ...still, aim: -Math.PI / 2 }));
      expect(ev.filter((e) => e.t === 'shot' || e.t === 'beam').length, id).toBeGreaterThanOrEqual(GUNS[id].n);
      expect(s.by.get(GUNS[id].name)!.dmg, id).toBeGreaterThan(60);
      expect(s.e.hull < s.e.hullMax, id).toBe(GUNS[id].pierce > 0 || s.e.down.some((d) => d >= 0));
    }
  });

  it('Raketen und Torpedos: starten ohne Laden, treffen, laden nach und gehen zur Neige', () => {
    for (const id of MIS_IDS) {
      const s = new DuelSim(3, 5, NO_PAST, { ...DEFAULT_GEAR, missile: id });
      s.cover = []; s.veils = []; s.p.x = 0; s.p.y = 0; s.e.x = 60; s.e.y = -380; s.p.ang = -Math.PI / 2; s.open = true; s.mode = 'erholen'; sysOf(s.e, 'turmL').hp = 0; sysOf(s.e, 'turmR').hp = 0; freeze(s);
      expect(s.launch('missile'), id).toBe(true); expect(s.launch('missile'), id).toBe(false);
      expect(s.fish).toHaveLength(FISH[id].n);
      run(s, 4);
      expect(s.by.get(FISH[id].name)!.hits, id).toBe(FISH[id].n);
      run(s, FISH[id].cd); expect(s.launch('missile'), id).toBe(true);
    }
    const s = setup(380); freeze(s); sysOf(s.e, 'turmL').hp = 0; sysOf(s.e, 'turmR').hp = 0;
    let n = 0; for (let i = 0; i < 8; i++) { if (s.launch('torpedo')) n++; run(s, FISH.torpedo.cd + 0.5); s.e.hull = s.e.hullMax; }
    expect(n).toBe(FISH.torpedo.stock); expect(s.launch('torpedo')).toBe(false);
  });

  it('Störrakete: schnell, kaum Schaden; bricht Angriff, Rückzug und Sprung ab und legt Antrieb und Generator lahm', () => {
    const mk = () => { const s = new DuelSim(3, 5, NO_PAST, { ...DEFAULT_GEAR, missile: 'stoer' }); s.cover = []; s.open = true; s.p.x = 0; s.p.y = 700; s.p.ang = -Math.PI / 2; s.e.x = 0; s.e.y = 0; s.e.ang = -Math.PI / 2; return s; };
    const fly = (s: DuelSim): number => { s.launch('missile'); let t = 0; while (!s.events.some((q) => q.t === 'jam') && t < 5) { s.update(1 / 60, still); t += 1 / 60; } return t; };
    for (const mode of ['loesen', 'flucht'] as const) {
      const s = mk(); s.mode = mode; if (mode === 'flucht') s.jump = 0.6;
      const hull = s.e.hull, t = fly(s), ev = s.events.find((q) => q.t === 'jam');
      expect(t, mode).toBeLessThan(1.6);
      expect(ev, mode).toMatchObject({ caught: true });
      expect([s.jump, s.mode, alive(s.e, 'antrieb'), alive(s.e, 'schild')], mode).toEqual([0, 'taumeln', false, false]);
      expect(hull - s.e.hull).toBeLessThan(15);
      for (let i = 0; i < 60 * 8; i++) s.update(1 / 60, still);
      expect(alive(s.e, 'antrieb')).toBe(true);
      expect(['loesen', 'flucht']).not.toContain(s.mode);
    }
    const s = mk(); s.mode = 'angriff'; s.act = { kind: 'speer', t: 0, dur: 6, aim: 0, locked: false, taken: 0, side: 0, fired: 0, next: 0, run: 0, guess: 0, feint: false };
    fly(s);
    expect(s.act).toBeNull(); expect(s.stats.breaks).toBe(1);
  });

  it('Gegner: der Xenon schweigt, lässt sich von Schaden nicht stören und gibt nie auf; die Letzte Rate bietet Lösegeld und flieht', () => {
    const x = new DuelSim(3, 4, NO_PAST, DEFAULT_GEAR, { foe: 'xenon' }); let asked = false;
    for (let i = 0; i < 60 * 40; i++) { x.p.hull = x.p.hullMax; x.update(1 / 60, still); if (x.ask) asked = true; if (x.act && !x.act.run && x.act.taken < 300) x.act.taken = 300; }
    expect([asked, x.stats.breaks]).toEqual([false, 0]);
    x.e.sys.forEach((q) => { q.hp = 0; }); x.act = null; x.mode = 'lauern'; x.update(1 / 60, still);
    expect(x.mode).not.toBe('ergeben');
    const r = new DuelSim(3, 4, NO_PAST, DEFAULT_GEAR, { foe: 'rate' });
    r.open = true; r.mode = 'lauern'; r.e.hull = r.e.hullMax * 0.4; r.update(1 / 60, still);
    expect([r.mode, r.ask?.id]).toEqual(['flucht', 'loesegeld']);
    r.answer(1); expect(r.over).toBe(false);
    const q = new DuelSim(3, 4, NO_PAST, DEFAULT_GEAR, { foe: 'rate' });
    q.open = true; q.mode = 'lauern'; q.e.hull = q.e.hullMax * 0.4; q.update(1 / 60, still); q.answer(0);
    expect(q.outcome).toBe('loesegeld');
  });

  it('am Tanker: ohne Schuss passiert nichts, mit dem ersten läuft die Zeit, dann ist sie wach', () => {
    const s = new DuelSim(3, 7, NO_PAST, DEFAULT_GEAR, { scene: 'ruhe' });
    run(s, 10); expect([s.mode, s.cold, s.open, alive(s.e, 'bug')]).toEqual(['kalt', 14, false, false]);
    s.launch('torpedo'); run(s, 6); expect(s.mode).toBe('kalt'); expect(s.e.hull).toBeLessThan(s.e.hullMax);
    run(s, 9); expect(s.mode).not.toBe('kalt'); expect(alive(s.e, 'bug')).toBe(true); expect(alive(s.e, 'antrieb')).toBe(false);
    run(s, 6); expect(alive(s.e, 'antrieb')).toBe(true);
    const n = new DuelSim(3, 7, NO_PAST, DEFAULT_GEAR, { scene: 'ruhe', close: true }); run(n, 1); expect(n.canBoard).toBe(true);
  });

  it('Hinterhalt: Minen zünden verzögert und reißen Nachbarn mit, der Turm fällt und hinterlässt einen Flicksatz', () => {
    const s = new DuelSim(3, 7, NO_PAST, DEFAULT_GEAR, { scene: 'falle' });
    expect(s.mines.length).toBeGreaterThan(12); expect(new DuelSim(3, 7, NO_PAST, DEFAULT_GEAR, { scene: 'falle', lane: true }).mines.length).toBeLessThan(s.mines.length);
    s.mines = [{ x: s.p.x + 60, y: s.p.y, hp: 40, fuse: -1, seed: 0 }, { x: s.p.x + 170, y: s.p.y, hp: 40, fuse: -1, seed: 0 }]; s.cover = [];
    const sh = s.p.shield[1] + s.p.hull; run(s, 0.3); expect(s.mines).toHaveLength(2); run(s, 1); expect(s.mines).toHaveLength(0); expect(s.p.shield[1] + s.p.hull).toBeLessThan(sh);
    const f = s.forts[0], kits = s.kits; s.p.x = f.x; s.p.y = f.y + 300; s.p.vx = s.p.vy = 0; s.p.ang = -Math.PI / 2;
    for (let i = 0; i < 8 && f.hp > 0; i++) { s.p.hull = s.p.hullMax; const at = () => Math.atan2(f.y - s.p.y, f.x - s.p.x); run(s, 2, () => ({ ...still, aim: at(), charge: true })); run(s, 2.5, () => ({ ...still, aim: at() })); }
    expect(f.hp).toBeLessThanOrEqual(0); expect(s.kits).toBe(kits + 1);
  });

  it('Sprungtor: ungestört ist sie durch, ein zerstörter Antrieb beendet die Flucht und das Gefecht geht weiter', () => {
    const s = new DuelSim(3, 7, NO_PAST, DEFAULT_GEAR, { scene: 'tor' });
    for (let i = 0; i < 60 * 160 && !s.over; i++) s.update(1 / 60, still);
    expect([s.outcome, s.through]).toEqual(['entkommen', true]); expect(s.t).toBeGreaterThan(85);
    const n = new DuelSim(3, 7, NO_PAST, DEFAULT_GEAR, { scene: 'tor' }), slow = new DuelSim(3, 7, NO_PAST, DEFAULT_GEAR, { scene: 'tor' });
    sysOf(slow.e, 'antrieb').hp *= 0.3; run(n, 12); run(slow, 12); expect(slow.e.y).toBeGreaterThan(n.e.y + 150);
    sysOf(n.e, 'antrieb').hp = 0; run(n, 1); expect([n.gate, n.through, n.over]).toEqual([null, false, false]);
    run(n, 21); expect(alive(n.e, 'antrieb')).toBe(true);
  });

  it('auch ein ungeübter Spieler hält sie auf Stufe 3 meist vor dem Tor auf, ohne Störrakete', () => {
    const R = Array.from({ length: 10 }, (_, i) => play(3, 200 + i, -1, 130, false, DEFAULT_GEAR, { scene: 'tor' }));
    expect(R.filter((s) => s.stopAt > 0).length).toBeGreaterThanOrEqual(7);
  });

  it('Schiffe: jedes feuert aus allen Plätzen, hat seine Fähigkeit und kann gewinnen', () => {
    for (const id of DUEL_SHIP_IDS) {
      const D = DUEL_SHIPS[id], gear = duelGear(id), s = new DuelSim(3, 5, NO_PAST, gear); freeze(s); s.cover = []; s.open = true; s.p.x = 0; s.p.y = 300; s.p.ang = -Math.PI / 2; s.e.x = s.e.y = 0;
      expect([gear.guns.length, gear.tur.length, s.tur.length], id).toEqual([D.slots.length, D.groups.length, D.tur.length]);
      gear.guns.forEach((_, i) => { s.nextGun(i); run(s, 4, { ...still, aim: -Math.PI / 2, charge: true }); run(s, 3); });
      expect(s.stats.salvos, id).toBe(gear.guns.length);
      expect(s.special(), id).toBe(true); expect(s.special(), id).toBe(false);
      expect(s.launch('missile'), id).toBe(D.missiles);
      expect(s.canBoard).toBe(false); expect(s.broken).toBeNull();
      const won = Array.from({ length: 6 }, (_, i) => play(2, 60 + i, 0.6, 400, false, gear)).filter((q) => q.outcome && q.outcome !== 'verloren').length;
      expect(won, id).toBeGreaterThanOrEqual(id === 'mamba' ? 2 : 4);
    }
  }, 60000);

  it('Maßstab: alle Schiffe stehen im selben Verhältnis zueinander wie im Welleneinsatz', () => {
    const len = (q: { size: number; hl: number }) => (2 * q.hl * q.size) / DUEL_M;
    for (const id of DUEL_SHIP_IDS) expect(len(DUEL_SHIPS[id].body) / X4_LENGTH[id], id).toBeCloseTo(1, 1);
    for (const id of FOE_IDS) expect(len(FOES[id].ship) / FOES[id].m, id).toBeCloseTo(1, 1);
    expect([FOES.rate.m, FOES.xenon.m, FOES.khaak.m]).toEqual([ENEMY_X4['pirate:boss-mini'].m, ENEMY_X4.p.m, ENEMY_X4.kk.m]);
    for (const id of FOE_IDS) { const s = new DuelSim(3, 1, NO_PAST, DEFAULT_GEAR, { foe: id, wing: 2 }), W = FOES[id].wing; expect(s.wings).toHaveLength(FOES[id].deck?.first ?? 2); expect((2 * W.hl * s.wings[0].size) / DUEL_M / W.m, id).toBeCloseTo(1, 1); }
    // der Gegner ist derselbe, gleich womit man kommt
    const e = DUEL_SHIP_IDS.map((id) => { const s = new DuelSim(3, 1, NO_PAST, duelGear(id)); return [s.e.hullMax, s.e.shMax, s.e.size]; });
    for (const q of e) expect(q).toEqual(e[0]);
    expect([canScene('sturmfregatte', 'tor'), canScene('mamba', 'tor'), canScene('sturmfregatte', 'falle')]).toEqual([false, true, true]);
  });

  it('Geleitjäger: greifen an, treffen, fallen durch Türme und Salven; ist ihr Schiff verloren, drehen sie ab', () => {
    const s = new DuelSim(3, 7, NO_PAST, DEFAULT_GEAR, { wing: 3 }); s.cover = []; s.veils = [];
    let shots = 0;
    for (let i = 0; i < 60 * 60 && s.stats.wings < 2; i++) { if (s.ask) s.answer(0); s.update(1 / 60, still); shots += s.events.filter((e) => e.t === 'shot' && e.kind === 'jaeger').length; s.events.length = 0; }
    expect(shots).toBeGreaterThan(8); expect(s.stats.wings).toBeGreaterThanOrEqual(2);
    // ohne Türme: eine Salve genau auf den Jäger
    const g = new DuelSim(3, 7, NO_PAST, duelGear('mamba'), { wing: 1 }); g.cover = []; g.veils = []; g.open = true; g.ask = null; g.mode = 'lauern'; g.p.x = g.p.y = 0; g.p.vx = g.p.vy = 0; g.p.ang = -Math.PI / 2; g.e.x = 900; g.e.y = 900;
    const w = g.wings[0]; for (let i = 0; i < 200; i++) { w.x = 0; w.y = -200; w.vx = w.vy = 0; g.update(1 / 60, { ...still, aim: -Math.PI / 2, charge: g.charge < 1 }); if (!g.wings.length) break; }
    expect(g.stats.wings).toBe(1);
    const q = new DuelSim(3, 7, NO_PAST, DEFAULT_GEAR, { wing: 2 }); q.cover = []; q.open = true; q.ask = null; q.e.hull = 0; (q as unknown as { kill(e: unknown): void }).kill(q.e);
    const d = () => Math.min(...q.wings.map((k) => Math.hypot(k.x - q.p.x, k.y - q.p.y))), d0 = d(); run(q, 3); expect(d()).toBeGreaterThan(d0);
  });

  it('Senkblei wehrt sich auch gegen ein ebenso langes Schiff: Breitseiten, Feuerwalze, Batterien, nie lange Ruhe', () => {
    const n: Record<string, number> = {}; let still0 = 0, longest = 0, T = 0;
    for (let k = 0; k < 4; k++) {
      const s = new DuelSim(3, 100 + k * 17, NO_PAST, duelGear('sturmfregatte'), { foe: 'senkblei' }), b = bot(100 + k * 17, 0.6); still0 = 0;
      for (let i = 0; i < 60 * 90 && !s.over; i++) {
        s.update(1 / 60, b(s)); if (s.open && s.mode !== 'ergeben') { still0 += 1 / 60; T += 1 / 60; }
        for (const e of s.events) { if (e.t === 'windup') n[e.act] = (n[e.act] ?? 0) + 1; if (e.t === 'shell') n.shell = (n.shell ?? 0) + 1; if ((e.t === 'shot' && e.who === 'e') || (e.t === 'launch' && !e.kind)) { if (e.t === 'shot') n[e.kind] = (n[e.kind] ?? 0) + 1; longest = Math.max(longest, still0); still0 = 0; } }
        s.events.length = 0;
      }
    }
    const t = JSON.stringify(n); expect(n.breitseite, t).toBeGreaterThan(2); expect(n.walze, t).toBeGreaterThan(2); expect(n.shell, t).toBeGreaterThan(20); expect(n.batterie / T, t).toBeGreaterThan(0.4); expect(longest).toBeLessThan(25);
  });

  it('Feuerwalze: wer liegen bleibt, wird getroffen, wer quer herausfährt, kommt davon', () => {
    const go = (side: number): number => {
      const s = new DuelSim(3, 5, NO_PAST, duelGear('cobra'), { foe: 'senkblei' }); s.cover = []; s.veils = []; s.open = true; s.ask = null; hush(s); s.p.x = 0; s.p.y = 420; s.p.ang = -Math.PI / 2; s.e.x = s.e.y = 0; s.e.ang = 0;
      (s as unknown as { begin(...a: unknown[]): void }).begin('walze', 0, 1, 1); let hit = 0;
      for (let i = 0; i < 60 * 5; i++) { s.update(1 / 60, { ...still, mx: side }); if (s.mode !== 'angriff') { s.mode = 'erholen'; (s as unknown as { modeT: number }).modeT = 0; } hit += s.events.filter((e) => e.t === 'impact' && e.who === 'p').length; s.events.length = 0; }
      return hit;
    };
    expect(go(0)).toBeGreaterThan(2); expect(go(1)).toBeLessThan(go(0));
  });

  it('Kampfgruppe: Bomber werfen Torpedos aus der Ferne, das Boot legt sich in die Flanke und kündigt seine Salven an', () => {
    for (const id of FOE_IDS) {
      const set = wingSetup(GROUP, id), n = FOES[id].group, s = new DuelSim(3, 11, NO_PAST, DEFAULT_GEAR, { foe: id, ...set }); s.cover = []; s.veils = [];
      expect(s.wings.map((w) => w.W.kind)).toEqual([...Array(n[0]).fill('jaeger'), ...Array(n[1]).fill(FOES[id].bomber.kind), ...Array(n[2]).fill('boot')]); expect(groupText(id)).not.toMatch(/undefined|0 /);
      (s as unknown as { think: () => void }).think = () => {}; hush(s); s.open = true; s.ask = null; s.mode = 'lauern'; s.p.x = 0; s.p.y = 380; s.p.ang = -Math.PI / 2; s.e.x = s.e.y = 0; for (const w of s.wings) w.hp = w.max = 1e6;
      let torps = 0, aims = 0, plasma = 0; for (let i = 0; i < 60 * (s.vast ? 55 : 30); i++) { s.p.hull = s.p.hullMax; s.update(1 / 60, still); s.ask = null; for (const e of s.events) { if (e.t === 'launch' && !e.kind) torps++; if (e.t === 'fortAim') aims++; if (e.t === 'shot' && e.kind === 'plasma') plasma++; } s.events.length = 0; }
      if (n[1] && FOES[id].bomber.kind === 'bomber') expect(torps, id).toBeGreaterThan(0);
      if (n[2]) { expect(aims, id).toBeGreaterThan(1); expect(plasma, id).toBeGreaterThanOrEqual(4); const w = s.wings.find((k) => k.W.kind === 'boot')!; expect(Math.hypot(w.x - s.p.x, w.y - s.p.y), id).toBeGreaterThan(150); expect(Math.hypot(w.x - s.e.x, w.y - s.e.y), id).toBeGreaterThan(120); }
    }
    // ein Boot fällt durch Salven und zählt mehr als ein Jäger
    const s = new DuelSim(3, 11, NO_PAST, DEFAULT_GEAR, { foe: 'senkblei', boots: 1 }); s.cover = []; s.wings[0].hp = 1; (s as unknown as { strike(w: unknown, d: number): void }).strike(s.wings[0], 5); s.update(1 / 60, still); expect([s.wings.length, s.stats.bounty]).toEqual([0, 700]);
  });

  it('Arsenal vollständig: alles aus dem Welleneinsatz, was auf diese Schiffe passt, gibt es auch hier', () => {
    expect([...GUN_IDS].sort()).toEqual([...WEAPON_IDS].sort());
    // Vierling und Silo tragen nur Klapperschlange und Raptor
    expect([...TUR_IDS].sort()).toEqual([...new Set([...TURRET_IDS, ...LTURRET_IDS])].filter((id) => id !== 'rakete' && id !== 'silo').sort());
    expect([...MIS_IDS].sort()).toEqual([...MISSILE_IDS].sort());
    expect(gunsFor('sturmfregatte')).toContain('reisszahn'); expect(gunsFor('dragon')).not.toContain('reisszahn');
    expect([...tursFor('sturmfregatte', 1)].sort()).toEqual(LTURRET_IDS.filter((id) => id !== 'silo').sort()); expect(tursFor('sturmfregatte', 0)).not.toContain('schlaechter');
    expect([homeK('sturmfregatte', 'reisszahn'), homeK('sturmfregatte', 'schlaechter'), homeK('sturmfregatte', 'plasma')]).toEqual([1.15, 1.15, 1]);
    // Reißzahn: beide Bugrohre, Schuss für Schuss versetzt
    const s = new DuelSim(3, 5, NO_PAST, duelGear('sturmfregatte')); freeze(s); s.cover = []; s.open = true; s.p.x = 0; s.p.y = 420; s.p.ang = -Math.PI / 2; s.e.x = s.e.y = 0;
    run(s, 2.6, { ...still, aim: -Math.PI / 2, charge: true }); const at: number[] = [], xs: number[] = [];
    for (let i = 0; i < 40; i++) { s.update(1 / 60, { ...still, aim: -Math.PI / 2 }); for (const e of s.events.splice(0)) if (e.t === 'shot' && e.gun === 'reisszahn') { at.push(i); xs.push(e.x); } }
    expect(at).toHaveLength(2); expect(at[1] - at[0]).toBeGreaterThan(6); expect(Math.sign(xs[0])).not.toBe(Math.sign(xs[1]));
  });

  it('Kha’ak: Strahl folgt und reißt nach hartem Treffer ab, ein Wrack hält ihn auf, sie springt ins Heck, Kristalle wachsen nach', () => {
    const mk = () => { const s = new DuelSim(3, 5, NO_PAST, DEFAULT_GEAR, { foe: 'khaak' }); s.cover = []; s.veils = []; s.open = true; s.ask = null; s.mode = 'lauern'; s.p.x = 0; s.p.y = 280; s.p.ang = -Math.PI / 2; s.e.x = s.e.y = 0; s.e.ang = Math.PI / 2; return s; };
    type In = { begin(...a: unknown[]): void; hurt(...a: unknown[]): void; blinkCd: number };
    let s = mk(), q = s as unknown as In; q.blinkCd = 99; q.begin('strahl', Math.PI / 2, 0, 1); let hit = 0; for (let i = 0; i < 60 * 3; i++) { s.update(1 / 60, still); if (s.rays.some((r) => r.hit)) hit++; }
    expect(hit).toBeGreaterThan(60); expect(s.stats.taken).toBeGreaterThan(40);
    s = mk(); q = s as unknown as In; q.blinkCd = 99; q.begin('strahl', Math.PI / 2, 0, 1); run(s, 1.8); expect(s.rays.length).toBe(3); q.hurt(s.e, 0, 30, BREAK_DMG + 10, 'salve'); run(s, 0.05); expect([s.rays.length, s.stats.breaks, s.mode]).toEqual([0, 1, 'taumeln']);
    s = mk(); q = s as unknown as In; q.blinkCd = 0; s.e.shield[1] = 0; s.e.shT[1] = 0; const ev = run(s, 1.3); expect(ev.some((e) => e.t === 'blinkSoon')).toBe(true); expect(ev.some((e) => e.t === 'blink')).toBe(true); expect(s.e.y).toBeGreaterThan(s.p.y + 60);
    s = mk(); q = s as unknown as In; q.blinkCd = 99; hush(s); sysOf(s.e, 'bug').hp = 0; run(s, 14); expect(sysOf(s.e, 'bug').hp).toBeGreaterThan(0);
  });

  it('Beute: jedes Teil hat Vor- und Nachteil, Übergabe bringt sicher eines, doppelte Funde verbessern, Plätze sind begrenzt', () => {
    const store: Record<string, string> = {}, had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'); Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } }, configurable: true });
    try {
      for (const id of PART_IDS) { const P = PARTS[id]; expect(Object.values(P.plus).every((v) => v > 0) && Object.keys(P.plus).length > 0, id).toBe(true); expect(Object.values(P.minus).every((v) => v < 0) && Object.keys(P.minus).length > 0, id).toBe(true); }
      for (const f of FOE_IDS) expect(PART_IDS.filter((id) => PARTS[id].from === f), f).toHaveLength(2);
      expect(salvage('khaak', 'verloren', () => 0)).toBeNull(); expect(salvage('khaak', 'entkommen', () => 0)).toBeNull(); expect(salvage('khaak', 'zerstoert', () => 0.6)).toBeNull();
      let r = 0; const rnd = () => ((r = (r + 0.37) % 1)); let n = 0; for (let i = 0; i < 12; i++) if (salvage('richtmass', 'aufgebracht', rnd)) n++;
      expect(n).toBe(6); expect([loot().have.kreisel, loot().have.spule]).toEqual([3, 3]);
      togglePart('mamba', 'kreisel'); togglePart('mamba', 'spule'); expect(fitted('mamba')).toEqual(['spule']); expect(lootSlots('mamba')).toBe(1);
      expect(duelMods('mamba').regen).toBeCloseTo(0.6); expect(duelMods('mamba').shield).toBeCloseTo(-0.12); togglePart('mamba', 'spule'); expect(duelMods('mamba').regen ?? 0).toBe(0);
      togglePart('dragon', 'kern'); expect(fitted('dragon')).toEqual([]); expect([partFits('kern', 'mamba'), partFits('lader', 'cobra'), partFits('lader', 'mamba')]).toEqual([false, false, true]);
    } finally { if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete (globalThis as { localStorage?: unknown }).localStorage; }
  });

  it('Vorspann: Kamera bleibt gültig und endet auf der Gefechtseinstellung, beim zweiten Mal kurz, abschaltbar', () => {
    const store: Record<string, string> = {}, had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'); Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } }, configurable: true });
    try {
      for (const foe of FOE_IDS) {
        const s = new DuelSim(3, 5, NO_PAST, DEFAULT_GEAR, { foe }), a = DuelFilm.start(foe)!, b = DuelFilm.start(foe)!, end = { x: 11, y: 22, z: 0.6 }; expect([a.full, b.full], foe).toEqual([true, false]);
        for (const f of [a, b]) { let last = f.cam(s.p, s.e, 844, end); for (; !f.done; f.t += 1 / 60) { const c = f.cam(s.p, s.e, 844, end); expect([c.x, c.y, c.z].every(Number.isFinite)).toBe(true); expect(c.z).toBeGreaterThan(0.15); expect(c.z).toBeLessThan(3.2); expect(Math.hypot(c.x - last.x, c.y - last.y), `${foe} Sprung bei ${f.t.toFixed(2)}`).toBeLessThan(90); last = c; } const c = f.cam(s.p, s.e, 844, end); expect(Math.hypot(c.x - 11, c.y - 22)).toBeLessThan(1); expect(c.z).toBeCloseTo(0.6, 2); }
      }
      setFilmOff(true); expect(DuelFilm.start('rate')).toBeNull(); setFilmOff(false); const f = DuelFilm.start('rate')!; expect(f.full).toBe(true); f.skip(); expect(f.t).toBe(f.cut[2]);
    } finally { if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete (globalThis as { localStorage?: unknown }).localStorage; }
  });

  it('Besatzung spricht mit Namen: der Genannte oder der zuständige Platz, Tote schweigen', () => {
    const s = setup(), q = s as unknown as { crew(t: string): void }, say = (t: string) => { s.events.length = 0; q.crew(t); const e = s.events[0]; return e.t === 'say' ? e.job : null; }, m = s.mate('steuer');
    expect([say('Reaktor läuft wieder rund. Volle Leistung.'), say('Das war der letzte Torpedo.'), say(`${m.name}: Wir kommen zurück.`), say('Nur Knistern auf allen Kanälen.')]).toEqual(['maschine', 'geschuetz', 'steuer', 'funk']);
    s.mate('maschine').state = 'tot'; expect(say('Reaktor läuft wieder rund.')).not.toBe('maschine');
    for (const n of ['orrek-zhin', 'vaska-zhin']) expect(NEW_CREW_SLUGS).toContain(n);
  });

  it('Notlagen: höchstens eine, jede Antwort hat ihren Preis', () => {
    const mk = (id: 'feuer' | 'reaktor'): DuelSim => { const s = setup(); freeze(s); s.mode = 'lauern'; s.p.y = 300; Object.assign(s, { due: { id, u: 0, v: 0.2 }, hadCrisis: true }); s.update(1 / 60, still); expect([s.ask?.id, s.ask?.opts.length, s.crisis?.id]).toEqual([id, 3, id]); return s; };
    const sys = (s: DuelSim, id: 'schild' | 'antrieb' | 'bug') => sysOf(s.p, id);
    let s = mk('feuer'); s.answer(0); expect(s.crisis).toBeNull(); expect(alive(s.p, 'schild')).toBe(false); run(s, 10); expect(alive(s.p, 'schild')).toBe(true);
    s = mk('feuer'); s.answer(1); expect(s.mate('maschine').away).toBe(true); run(s, 8); expect([s.crisis, s.mate('maschine').away, s.stats.saved]).toEqual([null, false, 1]); expect(s.p.hull).toBeLessThan(s.p.hullMax);
    s = mk('feuer'); s.answer(2); run(s, 16); expect(s.crisis).toBeNull(); expect(s.p.sys.some((q) => q.hp <= 0)).toBe(true); expect(s.p.hull / s.p.hullMax).toBeLessThan(0.9);
    const r0 = mk('reaktor').chargeRate; s = mk('reaktor'); s.answer(0); expect(s.chargeRate).toBeLessThan(r0 * 0.5); run(s, 10.5); expect(s.crisis).toBeNull(); expect(s.stats.saved).toBe(1);
    // ablassen: die Salve trägt den Druck hinaus und trifft härter; zu spät reißt es die Verschlüsse heraus
    s = mk('reaktor'); s.answer(1); run(s, 1.4, { ...still, aim: -Math.PI / 2, charge: true }); const hard = run(s, 0.5, { ...still, aim: -Math.PI / 2 }); expect(hard.some((e) => e.t === 'crisisEnd' && e.ok)).toBe(true);
    s = mk('reaktor'); s.answer(1); run(s, 7.2); expect([sys(s, 'bug').hp, s.stats.saved]).toEqual([0, 0]);
    s = mk('reaktor'); s.answer(2); run(s, 11.5); expect(sys(s, 'antrieb').hp).toBe(0); expect(s.p.hull).toBeGreaterThan(0);
  });

  it('Fähigkeiten: Nachbrenner beschleunigt und schüttelt Torpedos ab, Durchbrand lädt sofort, Feuerleitung verdoppelt den Takt', () => {
    const mk = (id: (typeof DUEL_SHIP_IDS)[number]) => { const s = new DuelSim(3, 5, NO_PAST, duelGear(id)); freeze(s); s.cover = []; s.veils = []; s.open = true; s.p.x = 0; s.p.y = 260; s.p.ang = -Math.PI / 2; s.e.x = s.e.y = 0; return s; };
    const go = { ...still, my: -1 }, a = mk('mamba'), b = mk('mamba'); a.p.y = b.p.y = 1200; a.e.y = b.e.y = -1400; b.special(); run(a, 2.5, go); run(b, 2.5, go); expect(b.p.y).toBeLessThan(a.p.y - 80);
    const w = mk('sturmfregatte'); w.special(); expect([w.charge, w.reload]).toEqual([1, 0]);
    const shots = (on: boolean) => { const c = mk('cobra'); c.setOrder('nieder'); if (on) c.special(); return run(c, 7).filter((e) => e.t === 'tur').length; };
    expect(shots(true)).toBeGreaterThan(shots(false) * 1.4);
  });

  it('Modifikationen aus der Werkstatt wirken', () => {
    const at = (mods: ModStats) => new DuelSim(3, 5, NO_PAST, DEFAULT_GEAR, { mods }), o = at({}), m = at({ hull: 0.4, shield: 0.3, speed: 0.2, turn: 0.3, rate: 0.2, special: 0.4, mreload: 0.3, missiles: 5 });
    expect(m.p.hullMax).toBeCloseTo(o.p.hullMax * 1.4); expect(m.p.shMax).toBeCloseTo(o.p.shMax * 1.3); expect(m.p.vmax).toBeCloseTo(o.p.vmax * 1.2);
    expect(m.chargeRate).toBeCloseTo(o.chargeRate * 1.2); expect(m.reloadT('puls')).toBeCloseTo(o.reloadT('puls') / 1.2);
    expect(m.cdOf('missile')).toBeCloseTo(o.cdOf('missile') * 0.7); expect(m.cdOf('torpedo')).toBeCloseTo(o.cdOf('torpedo') * 0.6); expect(m.misMax).toBe(o.misMax + 3);
    const dealt = (mods: ModStats) => { const s = at(mods); freeze(s); s.cover = []; s.open = true; s.p.x = 0; s.p.y = 260; s.p.ang = -Math.PI / 2; s.e.x = s.e.y = 0; for (const q of s.tur) q.cd = 1e9; run(s, 2.2, { ...still, aim: -Math.PI / 2, charge: true }); run(s, 1.5); return s.stats.dealt; };
    expect(dealt({ dmg: 0.3 })).toBeCloseTo(dealt({}) * 1.3, 0);
  });

  it('Torpedoabwehr: die Flak räumt die meisten einer Dreiersalve ab, mehr als andere Türme; ein Einzelner kommt an keinem vorbei', () => {
    const rate = (tur: (typeof TUR_IDS)[number], n: number): number => {
      let hits = 0; const N = 24;
      for (let i = 0; i < N; i++) {
        const s = new DuelSim(3, i, NO_PAST, { ...DEFAULT_GEAR, tur: [tur, tur] }); freeze(s); s.cover = []; s.veils = []; s.open = true; s.p.x = s.p.y = 0; s.p.ang = 0; s.e.x = s.e.y = 4000; s.p.hull = s.p.hullMax = 1e6; for (const q of s.tur) q.cd = (i % 10) / 10;
        for (let k = 0; k < n; k++) s.torps.push({ x: 460 + k * 45, y: (k - 1) * 30, ang: Math.PI, v: 120, hp: 100, t: 0 });
        hits += run(s, 7).filter((e) => e.t === 'impact' && e.who === 'p' && e.kind === 'torpedo').length;
      }
      return 1 - Math.min(1, hits / N / n);
    };
    for (const id of TUR_IDS) if (id !== 'plasma') expect(rate(id, 1), id).toBeGreaterThan(0.85);
    expect(rate('flak', 3)).toBeGreaterThan(0.75); expect(rate('flak', 3)).toBeGreaterThan(rate('puls', 3) + 0.2);
  });

  it('Türme: Niederhalten verhindert das Nachladen, Systeme nur durch die offene Seite, Abwehr räumt Torpedos', () => {
    for (const id of TUR_IDS) {
      const mk = (order: 'abwehr' | 'nieder' | 'system') => { const s = new DuelSim(3, 5, NO_PAST, { ...DEFAULT_GEAR, tur: [id, id] }); s.cover = []; s.veils = []; s.p.x = 0; s.p.y = 0; s.e.x = 220; s.e.y = 0; s.p.ang = -Math.PI / 2; s.e.ang = -Math.PI / 2; s.open = true; s.mode = 'erholen'; s.setOrder(order); freeze(s); return s; };
      const a = mk('nieder'); a.e.shield[3] = 120; run(a, 14);
      expect(a.e.shield[3], id).toBeLessThan(121);
      const b = mk('system'); run(b, 8); expect(b.by.size, id).toBe(0);
      b.e.shield = [0, 0, 0, 0]; b.e.wear = [0, 0, 0, 0]; run(b, 8); expect(b.e.sys.some((q) => q.hp < q.max), id).toBe(true);
      const c = mk('abwehr'); run(c, 1.8); c.torps.push({ x: 260, y: 40, ang: Math.PI, v: 60, hp: 100, t: 1 }); run(c, 0.3); expect(c.by.get(TURS[id].name)?.shots, id).toBeGreaterThan(0);
    }
    // ein ausgefallener Turm schweigt, auf seiner Seite hilft der andere nicht
    const s = setup(); s.e.x = 220; s.e.y = 0; freeze(s); s.setOrder('nieder'); sysOf(s.p, 'turmR').hp = 0; run(s, 6);
    expect(s.by.size).toBe(0);
  });

  it('Schwerer Schild: mehr Kraft, lädt später', () => {
    const l = new DuelSim(3, 5), h = new DuelSim(3, 5, NO_PAST, { ...DEFAULT_GEAR, shield: 'schwer' });
    expect(h.p.shMax).toBe(l.p.shMax * 1.5);
    for (const s of [l, h]) { s.p.shield[0] = 40; s.p.shT[0] = 0; freeze(s); run(s, 6); }
    expect(h.p.shield[0]).toBeLessThan(l.p.shield[0]);
  });

  /** Dragon längsseits an der Steuerbordseite, Seite offen, Antrieb zerstört */
  const beside = (): DuelSim => { const s = setup(); s.p.x = 0; s.p.y = 0; s.e.x = 95; s.e.y = 0; s.e.ang = Math.PI / 2; sysOf(s.e, 'antrieb').hp = 0; s.e.shield[facing(s.e, 0, 0)] = 0; s.p.shield = [9e9, 9e9, 9e9, 9e9]; s.mode = 'lauern'; return s; };
  it('Entern: nur längsseits mit offener Seite und stehendem Antrieb; Brücke zwingt zur Übergabe', () => {
    const no = setup(); expect(no.canBoard).toBe(false);
    const s = beside();
    expect(s.canBoard).toBe(true);
    s.startBoard(); s.answer(0); expect(s.ask?.id).toBe('wer'); s.answer(0);
    expect(s.mode).toBe('geentert');
    expect(s.mates.filter((m) => m.away).length).toBe(1);
    // drüben: Kanonen schweigen, unterwegs eine Entscheidung
    run(s, 8, { ...still, aim: 0, charge: true });
    expect(s.charge).toBe(0);
    run(s, 30, (q) => { if (q.ask?.id === 'weiter') q.answer(0); return still; });
    expect(['aufgebracht', null]).toContain(s.outcome);
    if (s.outcome) expect(s.mates.every((m) => !m.away)).toBe(true);
  });
  it('Entern: Generator nimmt die Schilde, Datenkern bringt einen Fund, Ausweichstoß bricht ab', () => {
    for (const [i, id] of [[1, 'generator'], [2, 'daten']] as const) {
      const s = beside(); s.startBoard(); s.answer(i); s.answer(0); s.board!.step = 2; s.board!.heat = 0;
      expect(s.board!.goal).toBe(id);
      run(s, 15);
      expect(s.board).toBeNull();
      if (id === 'daten') expect(s.data).toBe(true); else { expect(s.e.shield).toEqual([0, 0, 0, 0]); expect(sysOf(s.e, 'schild').hp).toBe(0); }
    }
    const s = beside(); s.startBoard(); s.answer(0); s.answer(0); run(s, 1);
    expect(s.dodge(1, 0)).toBe(true);
    expect(s.board).toBeNull(); expect(s.mode).toBe('taumeln');
  });

  /** treibender Gegner mit offener Backbordseite, eigenes Schiff ruht an der Stelle (f, r) neben ihm */
  const drifting = (f: number, r: number): DuelSim => { const s = setup(); s.open = true; s.mode = 'lauern'; s.cover = []; s.p.shield = [9e9, 9e9, 9e9, 9e9]; s.p.hull = s.p.hullMax = 9e9; s.e.x = s.e.y = 0; s.e.ang = 0.4; sysOf(s.e, 'antrieb').hp = 0; s.e.shield[3] = 0; s.e.down[3] = 0; [s.p.x, s.p.y] = toWorld(s.e, f, r); return s; };
  it('Entern von Hand: nur im Bereich neben der offenen Seite und langsam; der Gegner dreht nicht mehr, das Loch bleibt offen', () => {
    const r = drifting(0, 0).lane.r1 - 20, s = drifting(0, -r);
    expect(s.inLane).toBe(3); expect(s.canBoard).toBe(true);
    s.p.vx = 130; expect(s.canBoard).toBe(false);
    expect(drifting(0, r).canBoard).toBe(false); expect(drifting(0, -r - 60).canBoard).toBe(false); expect(drifting(s.e.hl, -r).canBoard).toBe(false);
    const q = drifting(-60, -r - 120); run(q, 0.5); const ang = q.e.ang; run(q, 20);
    expect(Math.abs(wrap(q.e.ang - ang))).toBeLessThan(0.02); expect(q.e.shield[3]).toBe(0);
  });
  it('Notantrieb: springt nach der Frist an, nach jedem weiteren Ausfall später', () => {
    const s = drifting(0, -700); s.e.hull = s.e.hullMax = 9e9; run(s, 5); expect(s.adrift).toBe(true); expect(s.spare).toBeLessThan(s.spareMax); const first = s.spareMax;
    run(s, s.spare + 1); expect(s.adrift).toBe(false);
    hitPart(s, 'antrieb', 0); run(s, 1); hitPart(s, 'antrieb', 0); expect(s.adrift).toBe(true); run(s, 0.1); expect(s.spareMax).toBeGreaterThan(first * 1.4);
  });
  /** ein bestimmtes Teil des Gegners mit einem Schlag zerstören */
  const hitPart = (s: DuelSim, id: 'antrieb' | 'turmL' | 'turmR' | 'bug' | 'schild', i: number): void => { const p = sysOf(s.e, id).parts[i]; if (p.hp > 0) (s as unknown as { damageSys: (...a: unknown[]) => void }).damageSys(s.e, p.u, p.v, 99999); };
  it('Türme fallen einzeln aus: nur dieser schweigt, der Rumpf reißt mit auf; Trupps flicken nacheinander und jedes Mal langsamer', () => {
    const s = new DuelSim(3, 5, NO_PAST, DEFAULT_GEAR, { foe: 'richtmass' }); freeze(s); s.cover = []; s.open = true; s.mode = 'lauern'; s.p.x = 0; s.p.y = 700; s.p.hull = s.p.hullMax = 9e9; s.e.x = s.e.y = 0; s.setOrder('abwehr');
    const L = sysOf(s.e, 'turmL').parts, T = FOES.richtmass.turrets, at = (k: number) => T[L[k].tur], hull = s.e.hull; expect(L.length).toBe(2);
    hitPart(s, 'turmL', 0); expect([s.up(at(0)), s.up(at(1)), alive(s.e, 'turmL')]).toEqual([false, true, true]); expect(s.e.hull).toBeLessThan(hull); expect(s.events.some((e) => e.t === 'partDown')).toBe(true);
    hitPart(s, 'turmL', 1); expect(alive(s.e, 'turmL')).toBe(false); expect(s.events.some((e) => e.t === 'sysDown' && e.id === 'turmL')).toBe(true);
    run(s, 0.1); expect(L.filter((p) => p.work).length).toBe(1); const one = L[0].repMax; expect(L[1].rep).toBe(L[1].repMax);
    run(s, one + 1); expect(L.filter((p) => p.hp > 0).length).toBe(1); expect(L.find((p) => p.hp > 0)!.hp).toBeLessThan(L[0].max * 0.7); run(s, one + 1); expect(L.every((p) => p.hp > 0)).toBe(true);
    hitPart(s, 'turmL', 0); run(s, 0.1); expect(L[0].repMax).toBeGreaterThan(one * 1.4);
    // große Schiffe flicken mehreres zugleich, ein Triebwerk von dreien bremst nur
    const u = new DuelSim(3, 5, NO_PAST, DEFAULT_GEAR, { foe: 'urmeter' }); freeze(u); u.open = true; u.mode = 'lauern'; u.p.hull = u.p.hullMax = 9e9; for (const i of [0, 1, 2, 3, 4]) hitPart(u, 'turmL', i); hitPart(u, 'antrieb', 0); run(u, 0.1);
    expect(u.adrift).toBe(false); expect(sysOf(u.e, 'turmL').parts.filter((p) => p.work).length).toBe(3); expect(sysOf(u.e, 'antrieb').parts[0].work).toBe(true);
  });
  it('eigene Türme: jeder für sich, die Maschine flickt einen nach dem anderen, das Bugrohr nicht', () => {
    const s = new DuelSim(3, 5, NO_PAST, duelGear('cobra')); freeze(s); s.cover = []; s.open = true; s.mode = 'lauern'; s.e.y = -5000; const hit = (id: 'turmL' | 'bug') => { const p = sysOf(s.p, id).parts[0]; (s as unknown as { damageSys: (...a: unknown[]) => void }).damageSys(s.p, p.u, p.v, 99999); };
    hit('turmL'); hit('bug'); expect(s.mine(sysOf(s.p, 'turmL').parts[0].tur)).toBe(false); expect(s.mine(sysOf(s.p, 'turmL').parts[1].tur)).toBe(true); run(s, 45); expect(s.mine(sysOf(s.p, 'turmL').parts[0].tur)).toBe(true); expect(alive(s.p, 'bug')).toBe(false); expect(s.broken).toBe('bug');
  });
  it('Gegenwehr: eine heile Besatzung wirft das Kommando oft hinaus, eine zerschossene selten; der sichere Weg schont Leute', () => {
    const go = (hull: number, how: 0 | 1) => { let won = 0, men = 0; for (let i = 0; i < 40; i++) { const s = beside(); (s as unknown as { r: () => number }).r = rng(900 + i); s.e.hull = s.e.hullMax * hull; s.p.hull = s.p.hullMax = 9e9; s.startBoard(); s.answer(0); s.answer(0); run(s, 45, (q) => { if (q.ask?.id === 'weiter') q.answer(how); return still; }); if (s.mode === 'ergeben' || s.outcome === 'aufgebracht') won++; men += s.marines; } return { won, men: men / 40 }; };
    const full = go(1, 0), half = go(0.5, 0), low = go(0.2, 0), calm = go(0.5, 1);
    expect(full.won).toBeLessThan(24); expect(full.won).toBeGreaterThan(4); expect(half.won).toBeGreaterThan(full.won); expect(low.won).toBeGreaterThan(35); expect(calm.men).toBeGreaterThan(half.men);
  });

  it('Urmeter: die Hauptsalve lädt sichtbar, zielt auf drei Punkte und trifft nur, wer den Kurs hält', () => {
    const go = (dodge: boolean) => { const s = new DuelSim(3, 5, NO_PAST, DEFAULT_GEAR, { foe: 'urmeter' }); s.open = true; s.mode = 'lauern'; s.cover = []; s.veils = []; s.e.x = 0; s.e.y = 0; s.e.ang = 0; s.p.x = 0; s.p.y = 560; s.p.ang = -Math.PI / 2; s.p.vx = 60; s.p.hull = s.p.hullMax = 9e9; (s as unknown as { batT: number }).batT = 99; (s as unknown as { begin: (...a: unknown[]) => void }).begin('haupt', 0, 1, 1);
      const pts = s.mainAim(s.act!); expect(pts.length).toBe(3); expect(new Set(pts.map((q) => Math.round(q.tx))).size).toBe(3);
      const h = s.p.hull + s.p.shield.reduce((x, y) => x + y, 0); s.p.shield = [0, 0, 0, 0]; s.p.down = [0, 0, 0, 0]; const h0 = 9e9; void h; let hits = 0;
      for (let i = 0; i < 60 * 6; i++) { if (dodge && s.act?.locked) { s.p.vx = -150; s.p.vy = 90; } else if (!dodge) s.p.vx = 60; (s as unknown as { batT: number }).batT = 99; (s as unknown as { pause: number }).pause = 99; s.update(1 / 60, still); for (const e of s.events) if (e.t === 'impact' && e.who === 'p' && e.kind === 'speer') hits++; s.events.length = 0; }
      expect(s.p.hull).toBeLessThanOrEqual(h0); return hits; };
    const stay = go(false), away = go(true); expect(stay).toBeGreaterThan(2); expect(away).toBeLessThan(stay);
  });
  it('Reißbrett: startet Rotten aus den Buchten, bis das Startdeck ausfällt oder leer ist', () => {
    const s = new DuelSim(3, 5, NO_PAST, DEFAULT_GEAR, { foe: 'reissbrett' }); s.open = true; s.mode = 'lauern'; s.p.hull = s.p.hullMax = 9e9; expect(s.wings.length).toBe(4); s.wings = [];
    const n = s.deck!.fighters; run(s, 40); expect(s.deck!.fighters).toBeLessThan(n); expect(s.wings.length).toBeGreaterThan(2);
    s.wings = []; sysOf(s.e, 'bug').hp = 0; s.act = null; s.mode = 'lauern'; const left = s.deck!.fighters; run(s, 30); expect(s.deck!.fighters).toBe(left); expect(s.part('bug')).toBe('Startdeck');
  });
  it('Klapperschlange: Schultertürme schwenken nur unter ihren Platten hervor und feuern aus der Rohrmündung; kein Schlächter', () => {
    const D = DUEL_SHIPS.klapperschlange, W = D.tur.flatMap((q, i) => (q.wing ? [[q, i] as const] : [])); expect(W.length).toBe(4); expect(tursFor('klapperschlange', 1)).not.toContain('schlaechter'); expect(tursFor('klapperschlange', 1)).toContain(duelGear('klapperschlange').tur[1]);
    const s = new DuelSim(3, 5, NO_PAST, duelGear('klapperschlange')); freeze(s); s.cover = []; s.open = true; s.mode = 'lauern'; s.setOrder('nieder'); s.p.x = s.p.y = 0; s.p.ang = 0; const shots = new Set<number>();
    for (const [x, y] of [[900, 0], [300, 420], [-300, 420], [-900, 0], [-300, -420], [300, -420]]) for (let i = 0; i < 60 * 5; i++) {
      s.e.x = x; s.e.y = y; s.p.x = s.p.y = s.p.vx = s.p.vy = s.p.spin = 0; s.p.ang = 0; s.e.hull = 9e9; s.update(1 / 60, still);
      for (const [q, k] of W) { const a = (wrap(s.tur[k].ang - s.p.ang) * Math.sign(q.u) * 180) / Math.PI; expect(a).toBeGreaterThan(q.wing!.min - 0.5); expect(a).toBeLessThan(q.wing!.max + 0.5); }
      for (const e of s.events) if (e.t === 'tur' && W.some(([, k]) => k === e.i)) { shots.add(e.i); const q = D.tur[e.i], [px, py] = toWorld(s.p, -q.v * s.p.size, q.u * s.p.size); expect(Math.hypot(e.x - px, e.y - py)).toBeGreaterThan(s.p.size * 0.09); } s.events.length = 0;
    }
    expect(shots.size).toBe(4);
  });
  it('neue Fähigkeiten: Vollsalve feuert aus allen Plätzen, Stoß trägt nach vorn, Überladung lädt doppelt so schnell', () => {
    const mk = (id: 'chimera' | 'balaur' | 'klapperschlange') => { const s = new DuelSim(3, 5, NO_PAST, duelGear(id)); freeze(s); s.cover = []; s.open = true; s.p.x = 0; s.p.y = 420; s.p.ang = -Math.PI / 2; s.e.x = s.e.y = 0; return s; }, fire = (s: DuelSim) => { const g = new Set<string>(); for (let i = 0; i < 60 * 4; i++) { s.update(1 / 60, { ...still, aim: -Math.PI / 2, charge: s.charge < 1 && !s.stats.salvos }); for (const e of s.events) if (e.t === 'shot' && e.who === 'p') g.add(e.gun!); s.events.length = 0; } return g; };
    expect(fire(mk('chimera')).size).toBe(1); const c = mk('chimera'); expect(c.special()).toBe(true); expect(fire(c).size).toBe(3);
    const b = mk('balaur'), y = b.p.y; b.special(); expect(b.charge).toBe(1); run(b, 0.6); expect(b.p.y).toBeLessThan(y - 120);
    const k = mk('klapperschlange'), r = k.chargeRate, t = k.reloadT(); k.special(); expect(k.chargeRate).toBeCloseTo(r * 2); expect(k.reloadT()).toBeCloseTo(t / 2);
  });

  it('Wracks: eine Salve setzt sie in Bewegung, sie treffen wie ein Rammstoß', () => {
    const s = new DuelSim(3, 5); freeze(s); s.open = true;
    const w = s.cover[s.cover.length - 1]; s.cover = [w]; s.veils = [];
    w.x = 0; w.y = 0; w.size = 380; s.p.x = 0; s.p.y = 400; s.p.ang = -Math.PI / 2; s.e.x = 0; s.e.y = -300; s.pair = 1;
    run(s, 2.4, { ...still, aim: -Math.PI / 2, charge: true });
    const y = w.y, ev = run(s, 5, { ...still, aim: -Math.PI / 2 });
    expect(w.y).toBeLessThan(y - 60);
    expect(ev.some((e) => e.t === 'crash')).toBe(true);
    expect(s.stats.shoved).toBeGreaterThan(0);
  });

  it('Ionenschleier: Schilde laden nicht und bluten aus', () => {
    const s = setup(); freeze(s); s.veils = [{ x: 0, y: 0, r: 200, seed: 0 }];  for (const q of s.tur) q.cd = 1e9;
    run(s, 5); expect(s.p.shield[0]).toBeLessThan(140);
    expect(s.e.shield[0]).toBe(s.e.shMax);
  });

  it('Besatzung: Gefallene werden ersetzt, Überlebende lernen; mit dem Schiff gehen Verletzte unter', () => {
    const s = new DuelSim(3, 5); for (const q of s.tur) q.cd = 1e9;
    s.mates[0].state = 'tot'; s.mates[1].state = 'verletzt';
    const win = crewAfter(CREW, s.mates, false);
    expect(win.mates[0].name).not.toBe(CREW.mates[0].name);
    expect(win.mates[1]).toMatchObject({ name: CREW.mates[1].name, xp: 1 });
    expect(win.fallen).toEqual([CREW.mates[0].name]);
    expect(crewAfter(CREW, s.mates, true).fallen).toHaveLength(2);
    // leerer Platz: es geht langsamer
    const full = s.man('steuer'); s.mate('steuer').away = true;
    expect(s.man('steuer')).toBeLessThan(full);
  });

  it('ein Duell dauert ein bis vier Minuten und ist auf mittlerer Stufe zu gewinnen, auf Stufe 5 auch zu verlieren', () => {
    const three = Array.from({ length: 10 }, (_, i) => play(3, 300 + i, 0.6)), five = Array.from({ length: 10 }, (_, i) => play(5, 300 + i, 0.3));
    const secs = three.map((s) => s.t - s.openAt).sort((a, b) => a - b);
    expect(secs[5]).toBeGreaterThan(80);
    expect(secs[5]).toBeLessThan(240);
    expect(three.every((s) => s.outcome)).toBe(true);
    expect(three.filter((s) => s.outcome !== 'verloren').length).toBeGreaterThanOrEqual(6);
    expect(five.filter((s) => s.outcome === 'verloren').length).toBeGreaterThanOrEqual(2);
  }, 60000);

  it('Zielhilfe bremst statt einzurasten: jede Bewegung des Sticks bewegt den Bug, ein Jäger vor dem Schiff zählt zuerst', () => {
    const s = setup(340), A = s as unknown as { assist(w: number): number }; s.forts = []; s.p.x = s.p.y = 0; s.e.x = 340; s.e.y = 0; s.e.vx = s.e.vy = 0;
    // stetig und streng steigend: nirgends ein Sprung, nirgends bleibt er kleben
    let was = A.assist(-0.4); for (let w = -0.398; w <= 0.4; w += 0.002) { const q = A.assist(w); expect(q - was).toBeGreaterThan(0.0003); expect(q - was).toBeLessThan(0.006); was = q; }
    expect(A.assist(0.16)).toBe(0.16); expect(Math.abs(A.assist(0.05))).toBeLessThan(0.03);
    // Jäger 11 Grad neben dem Gegner: der Bug folgt dem Finger zum Jäger, nicht zum Schiff
    const w = { ...new DuelSim(3, 5, NO_PAST, DEFAULT_GEAR, { foe: 'richtmass', wing: 1 }).wings[0], x: 250 * Math.cos(0.2), y: 250 * Math.sin(0.2), vx: 0, vy: 0 }; s.wings = [w];
    for (const a of [0.12, 0.16, 0.2, 0.24]) expect(Math.abs(A.assist(a) - 0.2)).toBeLessThanOrEqual(Math.abs(a - 0.2) + 1e-9);
  });
});
