import { beforeEach, describe, expect, it } from 'vitest';
import { DuelSim } from '../src/minigames/duelSim';
import { START } from '../src/minigames/duelGear';
import { NO_PAST } from '../src/minigames/duelMemory';
import { SQUAD, oddsOf, squadOf, type Setup } from '../src/minigames/duelFoe';
import { fleet, fleetAfter, hasRoom, mendPrize, oweUs, sailing, saveFleet, scrapPrize, setSail, takePrize, type Prize } from '../src/minigames/duelFleet';
import { bot } from './duelBot';

const EMPTY = { ships: [], sail: null, captain: 'steuer', debts: [], lost: 0 } as const;
const RATE: Prize = { id: 'rate', hull: 1, xp: 0 };
const make = (q: Setup = {}, seed = 5): DuelSim => new DuelSim(3, seed, NO_PAST, START.dragon, { foe: 'richtmass', ...q });
const idle = { mx: 0, my: 0, aim: 0, charge: false };
/** laufen lassen, bis die Bedingung gilt; Fragen im Funk mit der ersten Antwort */
function until(s: DuelSim, ok: () => boolean, secs = 60, each: () => void = () => {}): boolean { for (let i = 0; i < secs * 60; i++) { if (ok()) return true; if (s.ask) s.answer(0); each(); s.update(1 / 60, idle); } return ok(); }
const open = (s: DuelSim): void => { expect(until(s, () => !!s.open)).toBe(true); };

describe('Verband: Dock', () => {
  beforeEach(() => saveFleet({ ...EMPTY, ships: [], debts: [] }));
  it('Prise nehmen, mitfliegen lassen, zerlegen; von jeder Art höchstens eine', () => {
    expect(hasRoom('rate')).toBe(true); expect(hasRoom('xenon')).toBe(false); expect(hasRoom('khaak')).toBe(false);
    takePrize('rate', 'funk'); expect(sailing()).toMatchObject({ id: 'rate', hull: 0.45 }); expect(fleet().captain).toBe('funk'); expect(hasRoom('rate')).toBe(false);
    takePrize('rate', 'steuer'); expect(fleet().ships).toHaveLength(1);
    setSail(null); expect(sailing()).toBeNull(); setSail('senkblei'); expect(sailing()).toBeNull(); setSail('rate'); expect(sailing()!.id).toBe('rate');
    expect([scrapPrize('rate'), scrapPrize('rate'), fleet().sail]).toEqual([true, false, null]);
  });
  it('nach dem Gefecht: Schäden bleiben, im Dock wird geflickt, Verlust und eingelöste Schuld werden eingetragen', () => {
    takePrize('richtmass', 'steuer'); takePrize('rate', 'steuer'); oweUs('senkblei'); oweUs('senkblei'); expect(fleet().debts).toEqual(['senkblei']);
    fleetAfter({ hull: 0.3, lost: false, paid: 'senkblei' });
    expect(fleet().ships.map((q) => [q.id, +q.hull.toFixed(2), q.xp])).toEqual([['richtmass', 0.75, 0], ['rate', 0.36, 1]]); expect(fleet().debts).toEqual([]);
    mendPrize(0.5); expect(sailing()!.hull).toBeCloseTo(0.86); mendPrize(-3); expect(sailing()!.hull).toBe(0.12);
    fleetAfter({ hull: 0, lost: true, paid: null }); expect([fleet().ships.map((q) => q.id), fleet().sail, fleet().lost]).toEqual([['richtmass'], null, 1]);
  });
  it('Kräfteverhältnis: Geschwader eine Stufe schwerer, Prise eine leichter', () => {
    expect(oddsOf('dragon', 'richtmass', 9)).toBe('ausgeglichen'); expect(oddsOf('dragon', 'richtmass', SQUAD)).toBe('gewagt'); expect(oddsOf('dragon', 'richtmass', SQUAD, true)).toBe('ausgeglichen'); expect(oddsOf('mamba', 'senkblei', SQUAD)).toBe('tollkühn'); expect(oddsOf('sturmfregatte', 'rate', 0, true)).toBe('überlegen');
    for (const id of ['richtmass', 'rate', 'xenon', 'khaak', 'senkblei'] as const) expect(squadOf(id).reduce((a, b) => a + b, 0), id).toBeGreaterThan(5);
  });
});

describe('Verband: im Gefecht', () => {
  it('der Kommandant fehlt auf seinem Platz, die Prise schießt mit und gehorcht', () => {
    const s = make({ ally: RATE, captain: 'geschuetz' }); expect(s.mate('geschuetz').away).toBe(true); expect(s.ally!.who!.job).toBe('geschuetz');
    open(s); const hp = s.e.hull + s.e.shield.reduce((a, b) => a + b, 0); until(s, () => false, 12); expect(s.e.hull + s.e.shield.reduce((a, b) => a + b, 0)).toBeLessThan(hp);
    const o = s.ally!.order; s.setAllyOrder(); expect(s.ally!.order).not.toBe(o); s.setAllyOrder('deckung'); expect(s.ally!.order).toBe('deckung');
  });
  it('in der Zange: Gegner zwischen beiden Schiffen, sonst nicht', () => {
    const s = make({ ally: RATE }); open(s); s.e.x = 0; s.e.y = 0; s.p.x = -300; s.p.y = 0;
    s.ally!.s.x = 300; s.ally!.s.y = 20; expect(s.pincer).toBe(true); s.ally!.s.x = -280; s.ally!.s.y = 90; expect(s.pincer).toBe(false);
  });
  it('zerstörte Prise: Kapsel mit dem Kommandanten, geborgen oder verloren', () => {
    for (const save of [true, false]) {
      const s = make({ ally: RATE, captain: 'maschine' }); open(s); s.e.x = 4000; s.e.y = 4000;
      s.ally!.s.hull = 0; s.update(1 / 60, idle); expect([s.ally, s.allyLost, s.pods.length]).toEqual([null, true, 1]); expect(s.pods[0].mate!.job).toBe('maschine');
      expect(until(s, () => s.stats.rescued > 0 || s.pods.every((q) => !q.mate || q.t <= 0), 40, () => { s.e.x = 4000; s.e.y = 4000; s.p.hull = s.p.hullMax; if (save && s.pods[0]) { s.p.x = s.pods[0].x; s.p.y = s.pods[0].y; } })).toBe(true);
      expect([s.stats.rescued, s.mate('maschine').state === 'tot']).toEqual(save ? [1, false] : [0, true]);
    }
  });
  it('wer verschont wurde, kommt einmal zurück, wenn es eng wird', () => {
    const s = make({ debts: ['rate'] }); open(s); expect(until(s, () => !!s.ally, 40, () => { s.p.hull = s.p.hullMax * 0.38; })).toBe(true);
    expect([s.ally!.loan, s.paid, s.ally!.who]).toEqual([true, 'rate', null]);
    const t = make({}); open(t); expect(until(t, () => !!t.ally, 40, () => { t.p.hull = t.p.hullMax * 0.38; })).toBe(false);
  });
  it('der Frachter schiebt sich dazwischen und wirft eine Kiste ab', () => {
    const s = make({ friend: 'Frachter Sulka Tann' }); open(s); let seen = false, crate = false;
    until(s, () => false, 60, () => { s.p.hull = s.p.hullMax; if (s.friend) { seen = true; expect(s.friend.name).toBe('Frachter Sulka Tann'); } if (s.pods.some((q) => q.crate)) crate = true; }); expect([seen, crate]).toEqual([true, true]);
  });
  it('Übergabe: behalten, zerlegen oder ziehen lassen', () => {
    const ask = (q: Setup): DuelSim => { const s = make(q); open(s); s.mode = 'ergeben'; (s as unknown as { takeOver(): void }).takeOver(); return s; };
    const a = ask({ foe: 'rate', room: true }); expect(a.ask!.id).toBe('prise'); a.answer(0); expect(a.ask!.id).toBe('kapitaen'); const who = a.mates.find((m) => a.ask!.opts[1].includes(m.name.split(' ')[0]))!.job; a.answer(1); expect([a.deal, a.prizeBy, a.outcome]).toEqual(['prise', who, 'aufgebracht']);
    const b = ask({ foe: 'rate', room: true }); b.answer(1); expect(b.deal).toBe('teil'); const c = ask({ foe: 'rate', room: true }); c.answer(2); expect(c.deal).toBe('frei');
    // kein Platz im Dock: nur zerlegen oder ziehen lassen
    const d = ask({ foe: 'rate', room: false }); d.answer(1); expect(d.deal).toBe('frei');
  });
  it('mit Prise steht man ein Gefecht öfter durch, der Doppeltreffer kommt vor', () => {
    const run = (ally: Prize | null) => { let w = 0, combos = 0; for (let i = 0; i < 6; i++) { const s = new DuelSim(3, 40 + i * 9, NO_PAST, START.dragon, { foe: 'senkblei', ally }), b = bot(40 + i * 9, 0.6); s.setAllyOrder('ziel'); for (let k = 0; k < 420 * 60 && !s.done; k++) { s.update(1 / 60, b(s)); s.events.length = 0; } if (s.outcome !== 'verloren') w++; combos += s.stats.combos; } return [w, combos]; };
    const [w0, c0] = run(null), [w1, c1] = run({ id: 'richtmass', hull: 1, xp: 0 }); expect(w1).toBeGreaterThan(w0); expect(c0).toBe(0); expect(c1).toBeGreaterThan(5);
  }, 60000);
});
