import { beforeEach, describe, expect, it } from 'vitest';
import { afterFight, canPatch, choices, decide, escortOf, foeAt, gainOf, guarded, lateAt, newHunt, onward, patch, prepare, readyOf, saveHunt, setupOf, stopAt, stopText, travel, type Hunt } from '../src/minigames/duelHunt';
import { FRESH } from '../src/minigames/duelFoe';
import { DEFAULT_GEAR } from '../src/minigames/duelGear';
import { NO_PAST } from '../src/minigames/duelMemory';
import { DuelSim } from '../src/minigames/duelSim';
import { DUEL_SHIPS, DUEL_SHIP_IDS } from '../src/minigames/duelShip';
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
    expect([...kinds].sort()).toEqual(['dock', 'frachter', 'funk', 'khaak', 'rate', 'richtmass', 'schleier', 'wrack', 'xenon']);
  });

  it('Vorsprung entscheidet das Schlussgefecht, alle vier kommen in Jagden wirklich vor', () => {
    const h = newHunt(3, 1), at = (lead: number) => readyOf({ ...h, lead }).scene;
    expect([0, 2, 3, 5, 6, 8, 9, 12].map(at)).toEqual(['ruhe', 'ruhe', 'offen', 'offen', 'falle', 'falle', 'tor', 'tor']);
    const n: Record<string, number> = {};
    for (let seed = 1; seed <= 300; seed++) run(seed, (q) => { if (q.phase === 'halt' && stopAt(q)!.kind === 'richtmass' && !q.alarm) { const k = readyOf(q).scene; n[k] = (n[k] ?? 0) + 1; } }, () => 'zerstoert');
    expect(Object.keys(n).sort(), JSON.stringify(n)).toEqual(['falle', 'offen', 'ruhe', 'tor']);
    for (const k of Object.keys(n)) expect(n[k], JSON.stringify(n)).toBeGreaterThan(12);
  });

  const final = (lead: number): Hunt => { const h = newHunt(3, 5); return { ...h, lead, route: [0, 0, 0, 0], phase: 'halt' }; };
  it('am Tanker: feuern, entern oder Übergabe verlangen; abgelehnt ist sie gewarnt', () => {
    const h = final(1), list = choices(h);
    expect(list).toHaveLength(3);
    expect(setupOf(prepare(h, 0))).toMatchObject({ scene: 'ruhe', close: false }); expect(setupOf(prepare(h, 1))).toMatchObject({ scene: 'ruhe', close: true });
    const out = new Set<string>();
    for (let seed = 1; seed < 40; seed++) { const n = decide({ ...h, seed }, 2); out.add(n.phase); if (n.phase === 'halt') expect(setupOf(n)).toMatchObject({ scene: 'offen', foeHull: 0.9 }); else expect([n.won, n.cargo]).toEqual([true, 'ganz']); }
    expect([...out].sort()).toEqual(['ende', 'halt']);
  });

  it('durchs Tor: die Ladung ist weg, aber man kann hinterher oder heil umkehren', () => {
    const h = final(10);
    expect(setupOf(h)).toMatchObject({ scene: 'tor' });
    const n = afterFight(h, { ...WON, how: 'entkommen', through: true });
    expect([n.phase, n.beyond, choices(n).length]).toEqual(['halt', true, 2]);
    expect(setupOf(n)).toMatchObject({ scene: 'falle' });
    expect(afterFight(n, { ...WON, how: 'zerstoert' })).toMatchObject({ phase: 'ende', won: true, cargo: 'weg' });
    expect(decide(n, 1)).toMatchObject({ phase: 'ende', won: false });
    // vor dem Tor gestellt ist die Ladung noch an Bord, im Hinterhalt nur die Hälfte
    expect(afterFight(h, { ...WON, how: 'zerstoert' }).cargo).toBe('ganz'); expect(afterFight(final(7), { ...WON, how: 'zerstoert' }).cargo).toBe('halb');
  });

  it('Halte verfallen: wer trödelt, findet beim Notruf niemanden mehr', () => {
    const h = newHunt(3, 6), i = h.cols[1].findIndex((q) => q.kind === 'frachter'), go = (hours: number) => travel({ ...h, route: [0], hours }, i);
    expect(stopText(go(2))).toContain('Notruf'); expect(stopText(go(5))).toContain('Kanal 9 ist still');
    expect(decide(go(2), 0).lane).toBe(true);
    // Warten am Halt selbst macht ihn nicht nachträglich zu spät
    expect(lateAt(stopAt(go(4))!, go(4).come!)).toBe(false);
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

  it('Jagd mit jedem Schiff: Vorräte passen zum Schiff, Hinweise nennen nur, was es wirklich bekommt', () => {
    for (const id of DUEL_SHIP_IDS) {
      const D = DUEL_SHIPS[id];
      for (let seed = 1; seed < 25; seed++) {
        let h = newHunt(3, seed, id); expect(h.ship.torp).toBe(D.torps); expect(Object.keys(h.ship.sys).sort()).toEqual(Object.keys(D.body.at).sort());
        for (let i = 0; i < 40 && h.phase !== 'ende'; i++) {
          const list = choices(h).map((c, k) => [c, k] as const).filter(([c]) => !c.no);
          if (h.phase === 'karte') h = travel(h, (seed + i) % h.cols[h.route.length].length); else if (h.phase === 'folge') h = onward(h);
          else {
            for (const [c] of list) { if (!D.torps) expect(c.hint, id).not.toMatch(/Torpedo/); if (!D.missiles) expect(c.hint, id).not.toMatch(/Rakete/); expect(c.hint).not.toMatch(/§/); }
            const [c, k] = list[(seed + i) % list.length]; h = c.fight ? afterFight(h, { ...WON, how: 'zerstoert', carry: h.ship }) : decide(h, k);
          }
          if (!D.torps) expect(h.ship.torp, id).toBe(0);
        }
        expect(h.phase).toBe('ende');
      }
    }
  });

  it('jedes Schiff jagt anders: die Mamba holt auf und überrascht, den Waran erwarten Geleit und die Senkblei', () => {
    const at = (id: (typeof DUEL_SHIP_IDS)[number], lead: number): Hunt => ({ ...newHunt(3, 5, id), lead, route: [0, 0, 0, 0], phase: 'halt' }), way = { kind: 'funk', name: '', way: 2 } as const;
    expect(DUEL_SHIP_IDS.map((id) => gainOf(at(id, 5), way))).toEqual(DUEL_SHIP_IDS.map((id) => ({ mamba: 2, dragon: 1, cobra: 1, sturmfregatte: 0 })[id]));
    expect([escortOf(at('mamba', 9)), escortOf(at('dragon', 5)), escortOf(at('sturmfregatte', 5))].map((q) => q + 0)).toEqual([0, 0, 4]);
    expect(setupOf(at('mamba', 5))).toMatchObject({ scene: 'offen', wing: 0 }); expect(setupOf(at('sturmfregatte', 5))).toMatchObject({ scene: 'falle', wing: 4 });
    for (let l = 0; l <= 12; l++) expect(setupOf(at('sturmfregatte', l))!.scene ?? 'offen').not.toBe('tor');
    // erst die Fregatte, dann die Richtmaß, allein
    let h = at('sturmfregatte', 10); expect([guarded(h), foeAt(h)]).toEqual([true, 'senkblei']); expect(setupOf(h)).toMatchObject({ foe: 'senkblei', wing: 2 });
    h = afterFight(h, { ...WON, how: 'zerstoert' }); expect([h.phase, foeAt(h), h.ship.hull]).toEqual(['halt', 'richtmass', 0.6]); expect(setupOf(h)).toMatchObject({ foe: 'richtmass', wing: 0 });
    const n = afterFight(h, { ...WON, how: 'zerstoert' }); expect([n.phase, n.won, n.cargo]).toEqual(['ende', true, 'halb']);
    expect(guarded(at('dragon', 12))).toBe(false);
  });

  it('Vorsprung verteilt sich je Schiff anders, jede Lage kommt vor', () => {
    const n: Record<string, Record<string, number>> = {};
    for (const id of DUEL_SHIP_IDS) for (let seed = 1; seed <= 200; seed++) {
      const r = rng(seed * 7); let h = newHunt(3, seed, id);
      for (let i = 0; i < 40 && h.phase !== 'ende' && !(h.phase === 'halt' && stopAt(h)!.kind === 'richtmass'); i++) {
        if (h.phase === 'karte') h = travel(h, Math.floor(r() * h.cols[h.route.length].length)); else if (h.phase === 'folge') h = onward(h);
        else { const list = choices(h).map((c, k) => [c, k] as const).filter(([c]) => !c.no), [c, k] = list[Math.floor(r() * list.length)]; h = c.fight ? afterFight(h, { ...WON, how: 'zerstoert', carry: h.ship }) : decide(h, k); }
        expect(h.ship.kits, id).toBeLessThanOrEqual(DUEL_SHIPS[id].kits);
      }
      if (h.phase !== 'ende') { const q = readyOf(h).name; (n[id] ??= {})[q] = (n[id][q] ?? 0) + 1; }
    }
    const t = JSON.stringify(n);
    expect(n.mamba['am Tanker'], t).toBeGreaterThan(80); expect(n.mamba['am Tanker'], t).toBeLessThan(170); expect(n.sturmfregatte['hinter der Senkblei'], t).toBeGreaterThan(60); expect(n.sturmfregatte['am Tanker'] ?? 0, t).toBeLessThan(20);
  });

  it('entkommt die Letzte Rate, ist die Richtmaß gewarnt', () => {
    const h: Hunt = { ...newHunt(3, 4), phase: 'halt' }; h.route = [h.cols[0].findIndex((q) => q.kind === 'rate')];
    expect(afterFight(h, { ...WON, how: 'entkommen' }).lead).toBeGreaterThan(h.lead);
    expect(afterFight(h, { ...WON, how: 'aufgebracht' }).lead).toBe(h.lead);
  });
});
