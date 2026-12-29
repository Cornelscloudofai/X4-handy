// Forschung (Handelscomputer) und die Rechnung dahinter: Was braucht eine Station je Stunde, und passt eine Strecke dazu?
import { describe, expect, it } from 'vitest';
import { besterWeg, ortZiel, type Fahrt } from '../src/engine/fahrt';
import { computerStufe, forsche, forschungOffen, naechste, stepForschung } from '../src/engine/forschung';
import { step } from '../src/engine/sim';
import { deserialize, newGame, newShip, serialize } from '../src/engine/state';
import type { GameState, Ship } from '../src/engine/types';
import { fuellBei, luecken, schonUnterwegs, umsatz, urteil } from '../src/engine/umsatz';

const neu = (): GameState => { const s = newGame(7, 'zhin'); s.credits = 1e6; return s; };
const frachter = (s: GameState): Ship => { const x = newShip(s, 'tuatara', s.stations[0], { sector: 'zhin', x: 0, z: 0 }); Object.assign(x, { home: '' }); s.ships.push(x); return x; };

describe('Forschung', () => {
  it('Handelscomputer: erst Lieferungen, dann Geld, dann Zeit', () => {
    const s = neu();
    expect(computerStufe(s)).toBe(0);
    expect(naechste(s).map((f) => f.id)).toEqual(['computer']);
    s.totals.fahrten = 3;
    expect(forsche(s, 'computer')).toMatch(/10 Lieferungen/);
    s.totals.fahrten = 12; s.credits = 100;
    expect(forsche(s, 'computer')).toMatch(/Geld/);
    s.credits = 50_000;
    expect(forsche(s, 'funk')).toMatch(/Handelscomputer/);
    expect(forsche(s, 'computer')).toBeNull();
    expect(s.credits).toBe(35_000);
    expect(forsche(s, 'computer')).toBeTruthy();
    s.time += 599; stepForschung(s);
    expect(computerStufe(s)).toBe(0);
    s.time += 2; stepForschung(s);
    expect(computerStufe(s)).toBe(1);
    expect(naechste(s).map((f) => f.id)).toEqual(['funk']);
    expect(s.log.at(-1)?.text ?? s.log[0].text).toContain('Handelscomputer');
  });

  it('läuft im Spiel mit und übersteht Speichern und Laden', () => {
    const s = neu();
    s.totals.fahrten = 40;
    forsche(s, 'computer');
    const t = deserialize(serialize(s));
    expect(t.forschung?.laeuft?.id).toBe('computer');
    step(t, 601);
    expect(computerStufe(t)).toBe(1);
  });

  it('ohne Führung (alte Spielstände, freier Start) ist die Forschung gleich da', () => {
    const s = newGame(7);
    delete s.guide;
    expect(forschungOffen(s)).toBe(true);
  });
});

describe('Handelscomputer', () => {
  it('Umsatz: Werft und Wache brauchen dauernd etwas, eine Fabrik nennt, was sie bremst', () => {
    const s = neu();
    expect(umsatz(s, 'zhin-werft', 'hullparts')!.bedarf).toBeGreaterThan(50);
    const e = s.npcEco!['zhin-huette'];
    for (const [id, m] of Object.entries(s.markets['zhin-huette'])) m.stock = e.prod[id] ? 0 : m.cap;
    s.markets['zhin-huette'].energycells.stock = 0;
    const u = umsatz(s, 'zhin-huette', 'ore')!;
    expect(u.bremse).toEqual({ art: 'fehlt', ware: 'energycells' });
    expect(u.bedarfFrei).toBeGreaterThan(u.bedarf * 2);
    s.markets['zhin-huette'].energycells.stock = s.markets['zhin-huette'].energycells.cap;
    expect(umsatz(s, 'zhin-huette', 'ore')!.bremse).toBeNull();
  });

  it('Füllstand zum Preis: höherer Mindestpreis, leereres Lager', () => {
    expect(fuellBei('zhin', 'hullparts', 200)).toBeLessThan(fuellBei('zhin', 'hullparts', 160));
  });

  it('Urteil: Ein Schiff passt noch, zehn sind zu viel', () => {
    const s = neu(), ich = frachter(s);
    s.sectors = ['zhin'];
    const w = besterWeg(s, ich, 'hullparts', null, 'zhin-werft')!;
    const f: Fahrt = { ware: 'hullparts', von: w.von, nach: ['zhin-werft'], oft: true } as Fahrt;
    const eins = urteil(s, ich, f, 10)!;
    expect(eins.bringt).toBeGreaterThan(0);
    expect(eins.schon).toBe(0);
    for (let i = 0; i < 10; i++) Object.assign(frachter(s), { mode: 'route', route: { ware: 'hullparts', from: ortZiel(w.von), to: ortZiel('zhin-werft'), minMargin: 0.1 } });
    expect(schonUnterwegs(s, 'zhin-werft', 'hullparts', ich.id)).toBeGreaterThan(eins.bringt * 5);
    const zehn = urteil(s, ich, f, 10)!;
    // zu viel für die Werft oder mehr, als der Verkäufer nachbekommt: Beides sagt „nicht noch ein Schiff“
    expect(['voll', 'leer']).toContain(zehn.art);
    expect(zehn.bis).not.toBeNull();
  });

  it('Lücken: nur bekannte Stationen, jede Strecke hat Bedarf und bringt etwas ein', () => {
    const s = neu(), ich = frachter(s);
    const l = luecken(s, ich);
    expect(l.length).toBeGreaterThan(0);
    for (const x of l) { expect(x.offen).toBeGreaterThan(0); expect(x.jeStunde).toBeGreaterThan(0); }
    expect([...l].sort((a, b) => b.jeStunde - a.jeStunde)).toEqual(l);
  });
});
