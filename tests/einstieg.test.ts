import { describe, expect, it } from 'vitest';
import { buyShip, clearFlugplan, queueModule, setFlugplan, setMinerPlan, setShipHome } from '../src/engine/actions';
import { HUETTE, WERFT, graphenDa, huetteHatVorrat, huetteOhneGraphen, saeAuftrag, zweiteTuatara } from '../src/engine/anfang';
import { abnehmer, ausblick, geschaefte, ortZiel, quellen, rechne } from '../src/engine/fahrt';
import { expectedCargo, routeMargin } from '../src/engine/fleet';
import { allesOffen, offen, oeffne, oeffneAlles } from '../src/engine/guide';
import { buildMissing } from '../src/engine/economy';
import { step } from '../src/engine/sim';
import { newGame } from '../src/engine/state';
import type { GameState } from '../src/engine/types';

const E = 'energycells';
function run(s: GameState, seconds: number, until?: () => boolean): void {
  for (let t = 0; t < seconds && !until?.(); t += 15) step(s, 15);
}

describe('Geführter Anfang', () => {
  it('beginnt mit einem freien Schiff, und nur die Karte ist eingeschaltet', () => {
    const s = newGame(7, 'zhin');
    expect(s.ships).toHaveLength(1);
    expect(s.ships[0].home).toBe('');
    expect(s.story.id).toBe('z-erste');
    expect(offen(s, 'flotte')).toBe(false);
    oeffne(s, 'flotte');
    expect(offen(s, 'flotte')).toBe(true);
    expect(allesOffen(s)).toBe(false);
    oeffneAlles(s);
    expect(allesOffen(s)).toBe(true);
  });

  it('ohne Einführung und in alten Spielständen ist alles eingeschaltet', () => {
    for (const kind of ['trading', 'mining', undefined] as const) {
      const s = newGame(7, kind);
      expect(s.guide).toBeUndefined();
      expect(allesOffen(s)).toBe(true);
    }
  });

  it('die erste Fahrt mit Energiezellen lohnt sich und bringt, was der Flugplan sagt', () => {
    const s = newGame(7, 'zhin'), sh = s.ships[0], vorher = s.credits;
    const nach = abnehmer(s, sh, E, 'zhin')[0].ort;
    const r = rechne(s, sh, { ware: E, von: 'zhin', nach: [nach] })!;
    expect(r.gewinn).toBeGreaterThan(8000);
    expect(setFlugplan(s, sh.id, { ware: E, von: ortZiel('zhin'), nach: [ortZiel(nach)], oft: false, pct: 10, low: 'pause' }).ok).toBe(true);
    run(s, 1800, () => !sh.job && s.credits > vorher);
    // Unterwegs ändern sich die Preise ein wenig
    expect((s.credits - vorher) / r.gewinn).toBeGreaterThan(0.75);
    expect((s.credits - vorher) / r.gewinn).toBeLessThan(1.25);
  });

  it('dieselbe Strecke lohnt sich mit jeder Fahrt weniger, bis der Käufer genug hat', () => {
    const s = newGame(7, 'zhin'), sh = s.ships[0], nach = abnehmer(s, sh, E, 'zhin')[0].ort;
    const a = ausblick(s, sh, { ware: E, von: 'zhin', nach: [nach], oft: true })!;
    expect(a.gewinne.length).toBeGreaterThan(1);
    expect(a.gewinne.length).toBeLessThan(16);
    expect(a.ende).toBe('satt');
    expect(a.gewinne.at(-1)!).toBeLessThan(a.gewinne[0]);
  });

  it('das eigene Lager ist erst ein Ziel, wenn dort gebaut wird', () => {
    const s = newGame(7, 'zhin'), sh = s.ships[0], eigen = () => abnehmer(s, sh, 'claytronics', 'zhin').some((x) => x.eigen);
    queueModule(s, s.stations[0].id, 'prod_refinedmetals');
    expect(eigen()).toBe(false);
    oeffne(s, 'stationen');
    expect(eigen()).toBe(true);
  });

  it('Sae schickt genau ein zweites Schiff; ein gekauftes wartet ebenfalls frei auf den Flugplan', () => {
    const s = newGame(7, 'zhin'), zwei = zweiteTuatara(s)!;
    expect(zwei.home).toBe('');
    expect(zweiteTuatara(s)).toBeNull();
    s.credits = 1_000_000;
    expect(buyShip(s, 'tuatara', s.stations[0].id).ok).toBe(true);
    expect(s.ships.at(-1)!.home).toBe('');
    oeffne(s, 'stationen');
    expect(buyShip(s, 'tuatara', s.stations[0].id).ok).toBe(true);
    expect(s.ships.at(-1)!.home).toBe(s.stations[0].id);
  });

  it('die Metallhütte läuft erst wieder an, wenn der Spieler selbst Graphen bringt', () => {
    const s = newGame(7, 'zhin');
    s.story.id = 'z-huette';
    huetteOhneGraphen(s);
    s.markets[HUETTE].graphene.stock = 400; // ein fremder Händler war da
    step(s, 15);
    expect(s.markets[HUETTE].graphene.stock).toBeLessThanOrEqual(12);
    expect(graphenDa(s)).toBe(false);
    (s.totals.lieferung ??= {})[`${HUETTE}:graphene`] = 50;
    s.markets[HUETTE].graphene.stock = 400;
    step(s, 15);
    expect(graphenDa(s)).toBe(true);
    expect(s.markets[HUETTE].graphene.stock).toBeGreaterThan(12);
  });

  it('für das zweite Schiff gibt es eine zweite Ware, die sich lohnt', () => {
    const s = newGame(7, 'zhin'), zwei = zweiteTuatara(s)!;
    s.credits = 60_000;
    huetteHatVorrat(s);
    expect(geschaefte(s, zwei, true).some((g) => g.ware !== E && g.r.gewinn > 1000)).toBe(true);
  });

  it('Saes Lieferauftrag passt in eine Fahrt und zahlt mehr als der Markt', () => {
    const s = newGame(7, 'zhin'), c = saeAuftrag(s), sh = s.ships[0];
    expect(saeAuftrag(s)).toBe(c);
    c.status = 'active';
    const q = quellen(s, sh, c.ware)[0];
    const r = rechne(s, sh, { ware: c.ware, von: q.ort, nach: [WERFT], auftrag: c.id, menge: c.amount })!;
    expect(r.passt).toBeGreaterThanOrEqual(c.amount);
    expect(c.reward / c.amount).toBeGreaterThan(q.preis);
  });
});

describe('Flugplan', () => {
  it('ein neuer Plan ersetzt den alten, Anhalten lässt das Schiff warten', () => {
    const s = newGame(7, 'trading'), sh = s.ships[0], nach = abnehmer(s, sh, E, 'zhin').filter((x) => !x.eigen);
    const plan = (ort: string, oft: boolean) => setFlugplan(s, sh.id, { ware: E, von: ortZiel('zhin'), nach: [ortZiel(ort)], oft, pct: 10, low: 'pause' });
    expect(plan(nach[0].ort, true).ok).toBe(true);
    expect(sh.mode).toBe('route');
    expect(sh.route?.minMargin).toBeCloseTo(0.1);
    expect(plan(nach[1].ort, false).ok).toBe(true);
    expect(sh.route).toBeNull();
    expect((sh.job ? 1 : 0) + (sh.orders?.length ?? 0)).toBe(1);
    clearFlugplan(s, sh.id);
    expect(sh.job).toBeNull();
    expect(sh.orders ?? []).toHaveLength(0);
  });

  it('lehnt unsinnige Pläne ab: gleicher Ort, falsche Ware, Miner als Frachter', () => {
    const s = newGame(7, 'trading'), sh = s.ships[0], p = { von: ortZiel('zhin'), oft: false, pct: 10, low: 'pause' as const };
    expect(setFlugplan(s, sh.id, { ...p, ware: E, nach: [ortZiel('zhin')] }).ok).toBe(false);
    expect(setFlugplan(s, sh.id, { ...p, ware: 'ore', nach: [ortZiel(WERFT)] }).ok).toBe(false);
    const m = newGame(7, 'mining'), min = m.ships[0];
    expect(setFlugplan(m, min.id, { ...p, ware: 'ore', nach: [ortZiel(HUETTE)] }).ok).toBe(false);
    expect(setMinerPlan(m, min.id, 'zhin', 'ore').ok).toBe(true);
    expect(min.home).toBe('');
    expect(min.sectorOrder?.ware).toBe('ore');
  });

  it('der Mindestgewinn rechnet mit, was die Werft Stammkunden mehr zahlt', () => {
    const s = newGame(7, 'trading'), sh = s.ships[0];
    const f = { ware: E, von: 'zhin', nach: [WERFT] }, r = rechne(s, sh, { ...f, menge: 100 })!;
    const m = routeMargin(s, { ware: E, from: ortZiel('zhin'), to: ortZiel(WERFT) } as never)!;
    expect(m).toBeCloseTo(r.gewinn / r.kosten, 2);
  });
});

describe('Bauen mit wenig Geld', () => {
  it('Rohstoffe für die neue Halle werden erst gekauft, wenn das Baumaterial da ist', () => {
    const s = newGame(7, 'trading'), st = s.stations[0];
    s.credits = 150_000;
    queueModule(s, st.id, 'prod_refinedmetals');
    const fehlt = () => Object.values(buildMissing(st)).some((n) => n >= 1);
    let zuFrueh = 0;
    run(s, 6 * 3600, () => { if (fehlt()) zuFrueh = Math.max(zuFrueh, st.inventory.ore ?? 0); return st.modules.some((m) => m.def === 'prod_refinedmetals'); });
    expect(zuFrueh).toBe(0);
    expect(st.modules.some((m) => m.def === 'prod_refinedmetals')).toBe(true);
  });

  it('Ladung, die gerade zum Käufer fliegt, gilt nicht als übrig', () => {
    const s = newGame(7, 'zhin'), sh = s.ships[0];
    setFlugplan(s, sh.id, { ware: E, von: ortZiel('zhin'), nach: [ortZiel('zhin-silizium')], oft: true, pct: 10, low: 'pause' });
    run(s, 1800, () => !!sh.cargo);
    expect(sh.cargo?.ware).toBe(E);
    expect(expectedCargo(sh)).toBeNull();
    sh.job = null;
    expect(expectedCargo(sh)?.ware).toBe(E);
  });

  /** Halle für Veredelte Metalle steht, 400.000 Cr auf dem Konto */
  function mitHalle(): GameState {
    const s = newGame(7, 'zhin'), st = s.stations[0];
    oeffneAlles(s);
    s.credits = 5_000_000;
    queueModule(s, st.id, 'prod_refinedmetals');
    run(s, 12 * 3600, () => st.modules.some((m) => m.def === 'prod_refinedmetals'));
    s.credits = 400_000;
    return s;
  }

  it('die fertige Halle verbraucht nicht das ganze Geld für Vorräte', () => {
    const s = mitHalle();
    let tief = s.credits;
    run(s, 3 * 3600, () => { tief = Math.min(tief, s.credits); return false; });
    expect(s.totals.produced.refinedmetals).toBeGreaterThan(2500);
    expect(tief).toBeGreaterThan(20_000);
  });

  it('ein freies Schiff, das für die Station arbeiten soll, gibt seinen Flugplan auf und holt Baumaterial', () => {
    const s = mitHalle(), st = s.stations[0], sh = s.ships[0];
    s.credits = 5_000_000;
    setFlugplan(s, sh.id, { ware: E, von: ortZiel('zhin'), nach: [ortZiel(WERFT)], oft: true, pct: 10, low: 'pause' });
    expect(setShipHome(s, sh.id, st.id).ok).toBe(true);
    expect(sh.route).toBeNull();
    queueModule(s, st.id, 'storage_liquid');
    run(s, 4 * 3600, () => st.modules.some((m) => m.def === 'storage_liquid'));
    expect(st.modules.some((m) => m.def === 'storage_liquid')).toBe(true);
  });
});
