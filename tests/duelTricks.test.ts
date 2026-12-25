import { beforeEach, describe, expect, it } from 'vitest';
import { DuelSim, alive, sysOf, type DInput } from '../src/minigames/duelSim';
import { NO_PAST } from '../src/minigames/duelMemory';
import { START, TURS, duelGear, setDuelGear } from '../src/minigames/duelGear';
import { DUEL_SHIPS, DUEL_SHIP_IDS, SPECIAL, type DuelShipId, type Special } from '../src/minigames/duelShip';
import { QUESTS, fulfils, questsOf, resetQuests, settleQuests, specialsOf, type DuelFacts } from '../src/minigames/duelQuests';
import type { FoeId } from '../src/minigames/duelFoe';

const idle: DInput = { mx: 0, my: 0, aim: null, charge: false };
/** Gegner liegt quer vor dem Bug, nichts im Weg, niemand greift an */
function mk(ship: DuelShipId, special: Special, foe: FoeId = 'richtmass'): DuelSim {
  const s = new DuelSim(3, 5, NO_PAST, { ...START[ship], special }, { foe });
  s.cover = []; s.veils = []; s.mines = []; s.open = true; s.ask = null; s.mode = 'lauern'; (s as unknown as { pause: number }).pause = 99; (s as unknown as { said: Set<string> }).said.add('anruf');
  s.e.x = 0; s.e.y = 0; s.e.ang = 0; s.p.x = 0; s.p.y = 200 + s.p.hl + s.e.hw; s.p.ang = -Math.PI / 2; s.p.vx = s.p.vy = 0;
  return s;
}
const run = (s: DuelSim, t: number, inp: DInput = idle) => { for (let i = 0; i < t * 60; i++) s.update(1 / 60, inp); };
/** Geschoss des Gegners, das in 0,2 s am Bug einschlägt */
const shoot = (s: DuelSim, dmg = 30) => s.bolts.push({ x: s.p.x, y: s.p.y - s.p.hl - 80, vx: 0, vy: 400, dmg, from: 'e', kind: 'speer', life: 2, seed: 0, volley: 0 });
beforeEach(() => resetQuests());

describe('Fähigkeiten', () => {
  it('Antrieb aus: gleitet ohne Bremse, der Gegner sieht nichts, der erste Schuss beendet es', () => {
    const s = mk('mamba', 'stille'); s.p.vx = 120; expect(s.special()).toBe(true); run(s, 2); expect(s.p.vx).toBeGreaterThan(105);
    expect((s as unknown as { spots: () => boolean }).spots()).toBe(false); s.charge = 1; run(s, 0.1); expect(s.on('stille')).toBe(false);
  });
  it('Trugbild: Gegner und Torpedos nehmen das Bild, das eigene Schiff bleibt heil', () => {
    const s = mk('mamba', 'trugbild'); s.special(); expect(s.prey).toBe(s.tr.ghost); expect(s.prey).not.toBe(s.p); const h = s.p.hull; run(s, 8); expect(s.tr.ghost).toBeNull(); expect(s.prey).toBe(s.p); expect(s.p.hull).toBe(h);
  });
  it('Kehrtwende: Bug steht nach einer halben Sekunde auf dem Gegner', () => {
    const s = mk('balaur', 'kehre'); s.p.ang = Math.PI / 2; s.special(); run(s, 0.45, { ...idle, charge: true }); expect(Math.abs(s.p.ang + Math.PI / 2)).toBeLessThan(0.25); expect(s.charge).toBe(1);
  });
  it('Rammsporn: schadet nur dem Gegner', () => {
    const s = mk('balaur', 'sporn'), h = s.p.hull, sh = [...s.p.shield], e = s.e.hull + s.e.shield.reduce((a, b) => a + b, 0); s.special(); run(s, 1.2);
    expect(s.e.hull + s.e.shield.reduce((a, b) => a + b, 0)).toBeLessThan(e - 120); expect(s.p.hull).toBe(h); expect(s.p.shield).toEqual(sh);
  });
  it('Auffangen: kein Schaden, dafür eine stärkere Salve', () => {
    const s = mk('chimera', 'fang'); s.special(); shoot(s, 60); run(s, 0.6); expect(s.p.shield[0]).toBe(s.p.shMax); expect(s.tr.bank).toBeGreaterThan(50); run(s, 3.6, { ...idle, charge: true }); expect(s.charge).toBe(1);
  });
  it('Brandladung: das Feuer frisst am Rumpf, obwohl der Schild steht', () => {
    const s = mk('chimera', 'brand'); s.special(); run(s, 0.1); run(s, 2.5); expect(s.tr.burnT).toBeGreaterThan(0); const h = s.e.hull; run(s, 3); expect(s.e.hull).toBeLessThan(h - 15);
  });
  it('Bohrtorpedo geht durch den Schild, Streutorpedo beschädigt mehrere Teile', () => {
    const a = mk('dragon', 'bohrer'), b = mk('dragon', 'streu'); for (const s of [a, b]) { for (const q of s.e.sys) if (q.id.startsWith('turm')) q.off = 99; s.special(); run(s, 4); }
    expect(a.e.hull).toBeLessThan(a.e.hullMax - 100); expect(b.e.sys.flatMap((q) => q.parts).filter((q) => q.hp < q.max).length).toBeGreaterThanOrEqual(3); expect(a.torp.left).toBe(DUEL_SHIPS.dragon.torps - 1);
  });
  it('Punktfeuer nimmt ein Teil auseinander, Sperrfeuer räumt Geschosse ab', () => {
    const s = mk('cobra', 'punkt'); s.special(); const T = s.tr.spot!; run(s, 7); expect(T.lost + (T.hp < T.max ? 1 : 0)).toBeGreaterThan(0);
    const g = mk('cobra', 'sperrfeuer'); g.special(); for (let i = 0; i < 3; i++) shoot(g); run(g, 0.5); expect(g.p.shield[0]).toBe(g.p.shMax);
  });
  it('Fanghaken hält fest, geht aber nur in Reichweite; Abpraller schickt Geschosse zurück', () => {
    const s = mk('sturmfregatte', 'haken', 'senkblei'); s.e.vx = 90; s.special(); run(s, 2); expect(Math.abs(s.e.vx)).toBeLessThan(40);
    const w = mk('sturmfregatte', 'haken', 'senkblei'); w.p.y = 3000; expect(w.special()).toBe(false); expect(w.spec.cd).toBe(0);
    const b = mk('sturmfregatte', 'spiegel', 'senkblei'); b.special(); shoot(b); run(b, 0.6); expect(b.p.shield[0]).toBe(b.p.shMax); expect(b.by.get('Abpraller')?.shots).toBe(1);
  });
  it('Druckwelle räumt rundum auf, Bugstrahl trifft, solange der Bug auf dem Gegner steht', () => {
    const s = mk('klapperschlange', 'welle', 'urmeter'); shoot(s); s.torps.push({ x: s.p.x + 200, y: s.p.y, ang: 0, v: 90, hp: 100, t: 1 }); const sh = s.e.shield[1]; s.special(); expect(s.bolts.length).toBe(0); expect(s.torps[0].hp).toBe(0); expect(Math.min(...s.e.shield)).toBeLessThan(sh);
    const l = mk('klapperschlange', 'strahl', 'urmeter'); l.special(); run(l, 2); expect(l.tr.lance?.hit).toBe(true); expect(l.by.get('Bugstrahl')!.dmg).toBeGreaterThan(300); run(l, 2.5); expect(l.tr.lance).toBeNull();
  });
});

describe('Aufgaben', () => {
  const base: DuelFacts = { ship: 'mamba', foe: 'senkblei', level: 3, how: 'zerstoert', through: false, hull: 1, time: 60, lost: 0, parts: 20, drive: true, wings: 20, salvos: 5, boards: 0, alone: true };
  it('jedes Schiff hat zwei, jede mit eigener, beschriebener Fähigkeit', () => {
    for (const id of DUEL_SHIP_IDS) { expect(questsOf(id)).toHaveLength(2); expect(specialsOf(id)).toEqual([DUEL_SHIPS[id].special]); }
    expect(new Set(QUESTS.map((q) => q.gives)).size).toBe(QUESTS.length); for (const q of QUESTS) { expect(SPECIAL[q.gives].text.length).toBeGreaterThan(20); expect(fulfils(q, { ...base, ship: q.ship, foe: q.foe, level: 5 }), q.id).toBe(true); expect(fulfils(q, { ...base, ship: q.ship, foe: q.foe, level: 5, how: 'entkommen' }), q.id).toBe(false); }
  });
  it('zählt nur mit dem richtigen Schiff, ab der Stufe und ohne Beuteschiff; einmal', () => {
    expect(settleQuests({ ...base, ship: 'dragon', level: 1 }, 'x')).toHaveLength(0); expect(settleQuests({ ...base, alone: false }, 'x')).toHaveLength(0);
    expect(settleQuests(base, '2026-12-23').map((q) => q.gives)).toEqual(['stille']); expect(settleQuests(base, 'x')).toHaveLength(0); expect(specialsOf('mamba')).toContain('stille');
  });
  it('nur verdiente Fähigkeiten lassen sich einbauen, ohne Wahl gilt die des Schiffs', () => {
    const store: Record<string, string> = {}, old = globalThis.localStorage; Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } } });
    try {
      setDuelGear('special', 'haken', 'sturmfregatte'); expect(duelGear('sturmfregatte').special).toBeUndefined(); resetQuests(['waran1']); setDuelGear('special', 'haken', 'sturmfregatte'); expect(duelGear('sturmfregatte').special).toBe('haken');
      expect(new DuelSim(3, 1, NO_PAST, duelGear('sturmfregatte')).spc).toBe('haken'); expect(new DuelSim(3, 1, NO_PAST, START.sturmfregatte).spc).toBe('durchbrand');
    } finally { Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: old }); }
  });
  it('eigene Verluste werden mitgezählt', () => { const s = mk('dragon', 'torpedo'); s.damageSys(s.p, 0.5, 0.2, 9999); expect(s.stats.own).toBe(1); expect(alive(s.p, 'bug') && sysOf(s.p, 'bug').hp > 0).toBe(false); });
});

describe('Reichweite der Türme', () => {
  it('auf Gefechtsabstand kommt jede Turmgruppe zum Schuss, auch die am Heck großer Schiffe', () => {
    for (const [ship, foe] of [['dragon', 'richtmass'], ['cobra', 'senkblei'], ['sturmfregatte', 'senkblei'], ['klapperschlange', 'senkblei'], ['klapperschlange', 'urmeter']] as [DuelShipId, FoeId][]) {
      const s = mk(ship, DUEL_SHIPS[ship].special, foe), shot = new Set<number>(); s.setOrder('nieder'); s.p.y = s.foe.dist[0] + Math.max(0, s.p.hl - 86) * 0.9; s.p.x = 0; s.p.ang = -Math.PI / 2 + 0.7;
      for (const d of [0.7, -0.7]) { s.p.ang = -Math.PI / 2 + d; s.p.spin = 0; for (let i = 0; i < 60 * 6; i++) { s.e.x = s.e.y = 0; s.e.hull = s.e.hullMax; s.p.hull = s.p.hullMax; s.p.shield = s.p.shield.map(() => s.p.shMax) as typeof s.p.shield; for (const q of s.p.sys) q.hp = q.max; s.p.y = s.foe.dist[0] + Math.max(0, s.p.hl - 86) * 0.9; s.p.ang = -Math.PI / 2 + d; s.update(1 / 60, idle); for (const e of s.events) if (e.t === 'tur') shot.add(s.me.tur[e.i].g); s.events.length = 0; } }
      expect([...shot].sort(), ship).toEqual(s.me.groups.map((_, i) => i));
    }
  });
});
describe('Gleiches Recht für den Gegner', () => {
  it('seine Türme und seine Breitseite reichen bis zu großen Schiffen auf Gefechtsabstand, die Geschosse behalten ihr Tempo', () => {
    for (const [ship, foe] of [['dragon', 'richtmass'], ['sturmfregatte', 'senkblei'], ['klapperschlange', 'urmeter']] as [DuelShipId, FoeId][]) {
      const s = mk(ship, DUEL_SHIPS[ship].special, foe); s.setOrder('nieder'); const speeds = new Set<number>(); let shots = 0;
      for (let i = 0; i < 60 * 14; i++) { s.p.hull = s.p.hullMax; s.e.hull = s.e.hullMax; s.p.y = s.foe.dist[0] + 110 + Math.max(0, s.p.hl - 86) * 0.9; s.p.x = 0; s.p.vx = s.p.vy = 0; s.p.ang = -Math.PI / 2 + 0.7; s.update(1 / 60, idle); for (const b of s.bolts) if (b.from === 'p' && b.tid === s.gear.tur[0]) speeds.add(Math.round(Math.hypot(b.vx, b.vy))); shots += s.events.filter((e) => e.t === 'shot' && e.who === 'e' && e.kind === 'batterie').length; s.events.length = 0; }
      expect(shots, ship).toBeGreaterThan(3); expect(s.batRange).toBeGreaterThan(s.p.y); expect([...speeds].every((v) => v === TURS[s.gear.tur[0]].v), `${ship} ${[...speeds]}`).toBe(true);
    }
  });
});
