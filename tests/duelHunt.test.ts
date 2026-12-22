import { beforeEach, describe, expect, it } from 'vitest';
import { afterFight, canPatch, choices, decide, foeAt, newHunt, onward, patch, readyOf, saveHunt, setupOf, stopAt, travel, type Hunt } from '../src/minigames/duelHunt';
import { FRESH } from '../src/minigames/duelFoe';
import { DEFAULT_GEAR } from '../src/minigames/duelGear';
import { NO_PAST } from '../src/minigames/duelMemory';
import { DuelSim } from '../src/minigames/duelSim';
import { rng } from '../src/minigames/common';

const clean = /undefined|NaN|\[object/;
const WON = { carry: { ...FRESH, hull: 0.6 }, foe: { hull: 0.2, scars: [], torps: 1 }, loot: false };
/** eine Jagd mit zufälligen Entscheidungen bis zum Ende spielen */
function run(seed: number, see: (h: Hunt) => void, how: () => 'zerstoert' | 'entkommen' | 'verloren' | 'aufgebracht' | 'loesegeld'): Hunt {
  const r = rng(seed); let h = newHunt(3, seed);
  for (let i = 0; i < 60 && h.phase !== 'ende'; i++) {
    see(h);
    if (h.phase === 'karte') h = travel(h, Math.floor(r() * h.cols[h.route.length].length));
    else if (h.phase === 'folge') h = onward(h);
    else {
      const list = choices(h).map((c, k) => [c, k] as const).filter(([c]) => !c.no), [c, k] = list[Math.floor(r() * list.length)];
      if (!c.fight) { h = decide(h, k); continue; }
      const w = how(); h = afterFight(h, { ...WON, how: w === 'loesegeld' && c.fight !== 'rate' ? 'zerstoert' : w });
    }
  }
  see(h);
  return h;
}

describe('Die Jagd', () => {
  beforeEach(() => saveHunt(null));

  it('jede Jagd kommt zu einem Ende, Werte bleiben im Rahmen, Texte ohne Lücken', () => {
    const r = rng(9), kinds = new Set<string>();
    for (let seed = 1; seed <= 150; seed++) {
      const h = run(seed, (q) => {
        expect(q.lead).toBeGreaterThanOrEqual(0); expect(q.lead).toBeLessThanOrEqual(12);
        expect(q.ship.hull).toBeGreaterThan(0); expect(q.ship.hull).toBeLessThanOrEqual(1);
        expect(q.ship.kits).toBeGreaterThanOrEqual(0); expect(q.ship.torp).toBeLessThanOrEqual(7); expect(q.ship.mis).toBeLessThanOrEqual(1);
        expect(JSON.stringify([q.note, q.gains, q.log, stopAt(q), choices(q)])).not.toMatch(clean);
        const s = stopAt(q); if (s) kinds.add(s.kind);
      }, () => (['zerstoert', 'entkommen', 'aufgebracht', 'loesegeld'] as const)[Math.floor(r() * 4)]);
      expect(h.phase, `Jagd ${seed}`).toBe('ende');
    }
    expect([...kinds].sort()).toEqual(['dock', 'frachter', 'funk', 'rate', 'richtmass', 'schleier', 'wrack', 'xenon']);
  });

  it('Vorsprung entscheidet, wie sie dasteht: überrascht, gefechtsklar, verstärkt', () => {
    const h = newHunt(3, 1), at = (lead: number) => readyOf({ ...h, lead });
    expect([at(1).name, at(5).name, at(9).name]).toEqual(['überrascht', 'gefechtsklar', 'verstärkt']);
    expect(at(1).hull).toBeLessThan(at(5).hull); expect(at(9).torps).toBeGreaterThan(at(5).torps);
  });

  it('Schäden, Vorräte und Verletzte gehen ins nächste Gefecht mit', () => {
    let h: Hunt = { ...newHunt(3, 2), ship: { hull: 0.5, sys: { ...FRESH.sys, schild: 0 }, kits: 1, mis: 0.5, torp: 2, hurt: [false, true, false, false] } };
    h = { ...h, route: [h.cols[0].findIndex((q) => q.kind === 'rate')], phase: 'halt' };
    expect(foeAt(h)).toBe('rate');
    const s = new DuelSim(3, 1, NO_PAST, DEFAULT_GEAR, setupOf(h)!);
    expect([s.p.hull / s.p.hullMax, s.kits, s.mis.left, s.torp.left, s.broken, s.mate('maschine').state]).toEqual([0.5, 1, 4, 2, 'schild', 'verletzt']);
    expect(s.carry).toEqual(h.ship);
    // Flicksatz auf der Karte: alles läuft wieder
    expect(canPatch(h)).toBe(true);
    const q = patch(h);
    expect([q.ship.kits, q.ship.hull, q.ship.sys.schild]).toEqual([0, 0.75, 0.75]);
  });

  it('entkommt die Richtmaß, geht die Jagd einmal weiter und sie bleibt angeschlagen', () => {
    let h: Hunt = { ...newHunt(3, 3), route: [0, 0, 0, 0], phase: 'halt' };
    h = afterFight(h, { ...WON, how: 'entkommen', foe: { hull: 0.25, scars: ['bug'], torps: 1 } });
    expect([h.phase, h.cols.length, h.foe.met]).toEqual(['folge', 6, 1]);
    h = travel(onward(h), 0); h = decide(h, choices(h).length - 1); h = travel(onward(h), 0);
    expect(setupOf(h)).toMatchObject({ foe: 'richtmass', foeHull: 0.5, foeScars: ['bug'], foeTorps: 1 });
    h = afterFight(h, { ...WON, how: 'entkommen' });
    expect([h.phase, h.won]).toEqual(['ende', false]);
  });

  it('entkommt die Letzte Rate, ist die Richtmaß gewarnt', () => {
    const h: Hunt = { ...newHunt(3, 4), phase: 'halt' }; h.route = [h.cols[0].findIndex((q) => q.kind === 'rate')];
    expect(afterFight(h, { ...WON, how: 'entkommen' }).lead).toBeGreaterThan(h.lead);
    expect(afterFight(h, { ...WON, how: 'aufgebracht' }).lead).toBe(h.lead);
  });
});
