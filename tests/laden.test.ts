// Be- und Entladen der Frachter, Abbaudrohnen der eigenen Station
import { describe, expect, it } from 'vitest';
import { setTradeRoute } from '../src/engine/actions';
import { SHIP_MAP, amDock, ladeZeit } from '../src/data/ships';
import { WARES } from '../src/data/wares';
import { ladeText, sonder } from '../src/engine/einsatz';
import { ABBAU, drohnenStation, fieldLevel, ladeStand, mineRate } from '../src/engine/fleet';
import { step } from '../src/engine/sim';
import { deserialize, newGame, serialize } from '../src/engine/state';
import type { GameState, Ship } from '../src/engine/types';

/** Ein Transporter fliegt Energiezellen vom Handelsposten zur Metallhütte */
function route(cls = 'tuatara'): { s: GameState; t: Ship } {
  const s = newGame(5, 'trading');
  delete s.guide;
  s.credits = 5e6;
  const t = s.ships[0];
  Object.assign(t, { cls, home: '', job: null, cargo: null, orders: [], sector: 'zhin', x: 0, z: 0, path: [], phase: 'idle' });
  expect(setTradeRoute(s, t.id, { ware: 'energycells', from: { kind: 'market', sector: 'zhin' }, to: { kind: 'market', sector: 'zhin', market: 'zhin-huette' } }).ok).toBe(true);
  return { s, t };
}
const bis = (s: GameState, f: () => boolean, max = 4000): number => { let t = 0; for (; t < max && !f(); t++) step(s, 1); expect(f()).toBe(true); return t; };

describe('Be- und Entladen', () => {
  it('dauert je nach Menge 30 Sekunden bis 2 Minuten', () => {
    expect(ladeZeit(0)).toBe(0);
    expect(ladeZeit(1)).toBeGreaterThanOrEqual(30);
    expect(ladeZeit(1)).toBeLessThan(32);
    const voll = ['tuatara', 'boa', 'buffalo'].map((c) => ladeZeit(SHIP_MAP[c].capacity));
    expect(voll).toEqual([...voll].sort((a, b) => a - b));
    expect(voll[0]).toBeGreaterThan(45);
    expect(voll[2]).toBeCloseTo(120, 0);
    expect(ladeZeit(1e6)).toBe(120);
  });

  it('die Ware wechselt erst nach dem Laden den Besitzer, der Fortschritt ist zu sehen', () => {
    const { s, t } = route();
    bis(s, () => t.phase === 'docking');
    expect(ladeStand(t)).toBeNull(); // legt erst an
    bis(s, () => ladeStand(t) != null);
    expect(t.status).toBe('Lädt Energiezellen');
    expect(ladeText(t)).toMatch(/^lädt [\d.]+ Energiezellen$/);
    expect(t.cargo).toBeNull();
    const m3 = t.lade!.n * WARES.energycells.volume, rest = bis(s, () => !!t.cargo);
    expect(Math.abs(rest - ladeZeit(m3))).toBeLessThan(4);
    bis(s, () => ladeStand(t) != null);
    expect(t.status).toBe('Entlädt Energiezellen');
    const vorher = s.credits;
    step(s, 5);
    expect(s.credits).toBeLessThanOrEqual(vorher); // bezahlt wird erst am Ende
    bis(s, () => !t.cargo);
    expect(t.lade).toBeUndefined();
  });

  it('gespeichert wird auch mitten im Laden; ein alter Spielstand ohne Ladeangabe läuft weiter', () => {
    const { s, t } = route();
    bis(s, () => ladeStand(t) != null);
    const neu = deserialize(serialize(s))!, a = neu.ships.find((x) => x.id === t.id)!;
    expect(ladeStand(a)).toBeCloseTo(ladeStand(t)!, 5);
    a.lade = undefined;
    a.timer = 20;
    expect(ladeStand(a)).toBeNull();
    bis(neu, () => !!a.cargo, 60);
  });

  it('ein Lieferauftrag zeigt am Dock, was bewegt wird und wie lange noch', () => {
    const { s, t } = route();
    bis(s, () => ladeStand(t) != null);
    t.job!.contract = 99;
    const o = sonder(s, t)!;
    expect(o).toMatchObject({ art: 'auftrag', was: 'fertig' });
    expect(o.text).toContain('lädt');
    expect(o.rest).toBeLessThanOrEqual(amDock(SHIP_MAP.tuatara));
  });
});

describe('Abbaudrohnen', () => {
  it('helfen nur, wenn die eigene Station den Rohstoff verarbeitet', () => {
    const s = newGame(5, 'mining');
    const m = s.ships.find((x) => SHIP_MAP[x.cls].role === 'miner')!, cls = SHIP_MAP[m.cls];
    const st = s.stations[0] ?? null;
    if (st) {
      m.home = st.id;
      st.modules = [];
      expect(drohnenStation(s, m, 'ore')).toBeUndefined();
      st.modules = [{ id: 'x', def: 'prod_refinedmetals', running: false, util: 0, stall: null } as never];
      expect(drohnenStation(s, m, 'ore')).toBe(st);
      expect(drohnenStation(s, m, 'silicon')).toBeUndefined();
      m.sellKey = 'zhin'; // fördert gerade für den Verkauf
      expect(drohnenStation(s, m, 'ore')).toBeUndefined();
    }
    expect(fieldLevel(s, 'zhin-ore')).toBe(1);
    expect(mineRate(s, cls, 'zhin-ore', true) / mineRate(s, cls, 'zhin-ore')).toBeCloseTo(ABBAU.drohnen / ABBAU.tempo, 5);
  });
});
