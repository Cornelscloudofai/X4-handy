import { expect, it } from 'vitest';
import { SECTORS } from '../src/data/sectors';
import { setFlugplan } from '../src/engine/actions';
import { ladungsFaktor, priceAt } from '../src/engine/economy';
import { rechne } from '../src/engine/fahrt';
import { angemeldet, lohnendeMenge } from '../src/engine/menge';
import { newGame, newShip } from '../src/engine/state';
import { step } from '../src/engine/sim';

const gewinn = (w: string, a: number, ca: number, b: number, cb: number, n: number): number => n * (priceAt(w, b / cb) * ladungsFaktor(w, b, cb, n) - priceAt(w, a / ca) * ladungsFaktor(w, a, ca, -n));

it('Lädt nur so viel, wie sich lohnt: Mehr und weniger bringen beide weniger Gewinn', () => {
  const w = 'claytronics', von = { stand: 500, cap: 900, faktor: 1 }, nach = { stand: 100, cap: 500, faktor: 1 };
  const n = lohnendeMenge(w, von, nach, 312), g = (k: number): number => gewinn(w, von.stand, von.cap, nach.stand, nach.cap, k);
  expect(n).toBeGreaterThan(40);
  expect(n).toBeLessThan(312);
  expect(g(n)).toBeGreaterThan(g(n * 1.4));
  expect(g(n)).toBeGreaterThan(g(n * 0.6));
});

it('Bei großem Preisunterschied wird der Laderaum voll, Energiezellen haben einen festen Preis je Ladung', () => {
  expect(lohnendeMenge('hullparts', { stand: 9000, cap: 10_000, faktor: 1 }, { stand: 1000, cap: 10_000, faktor: 1 }, 625)).toBe(625);
  expect(lohnendeMenge('energycells', { stand: 500, cap: 900, faktor: 1 }, { stand: 400, cap: 900, faktor: 1 }, 300)).toBe(300);
});

function lage() {
  const s = newGame(7, 'trading');
  delete s.guide;
  s.sectors = SECTORS.map((x) => x.id);
  s.credits = 5_000_000;
  const sh = newShip(s, 'boa', s.stations[0]);
  s.ships = [sh];
  s.haendler = []; s.npcs = [];
  for (const [k, voll] of [['zhin', 0.85], ['rhy', 0.1]] as const) { const m = s.markets[k].hullparts; m.cap = 1200; m.stock = 1200 * voll; }
  for (const k in s.markets) (s.intel ??= {})[k] = { t: s.time, stock: Object.fromEntries(Object.entries(s.markets[k]).map(([i, m]) => [i, m.stock])) };
  return { s, sh, f: { ware: 'hullparts', von: 'zhin', nach: ['rhy'] } };
}

it('Der Flugplan rechnet ein, was andere Schiffe schon zu diesem Abnehmer bringen', () => {
  const { s, sh, f } = lage(), frei = rechne(s, sh, f)!;
  s.haendler = [{ id: 1, name: 'X', cls: 'boa', sector: 'zhin', x: 0, z: 0, heading: 0, path: [], phase: 'bringt', warte: 0, ware: 'hullparts', n: 600, von: 'zhin', nach: 'rhy', spanne: 0.2, fahrten: 0 }];
  expect(angemeldet(s, 'rhy', 'hullparts', sh.id)).toBe(600);
  const voll = rechne(s, sh, f)!;
  expect(voll.andere).toBe(600);
  expect(voll.n).toBeLessThan(frei.n);
  expect(voll.gewinn).toBeLessThan(frei.gewinn);
});

it('Selbst gewählte Menge bleibt, wie der Spieler sie will', () => {
  const { s, sh, f } = lage();
  s.markets.rhy.hullparts.stock = s.intel!.rhy.stock.hullparts = 700;
  const von_selbst = rechne(s, sh, f)!, gewaehlt = rechne(s, sh, { ...f, menge: 400 })!;
  expect(von_selbst.grenze).toBe('lohnt');
  expect(gewaehlt.n).toBe(400);
  expect(von_selbst.gewinn).toBeGreaterThan(gewaehlt.gewinn);
});

it('Auf der Strecke lädt das Schiff die lohnende Menge und bekommt etwa, was der Flugplan verspricht', () => {
  const { s, sh, f } = lage(), r = rechne(s, sh, f)!;
  sh.sector = 'zhin';
expect(setFlugplan(s, sh.id, { ware: f.ware, von: { kind: 'market', sector: 'zhin' }, nach: [{ kind: 'market', sector: 'rhy' }], oft: false, pct: 0, low: 'pause' }).ok).toBe(true);
  for (let t = 0; t < 3600 && !(sh.fahrten?.length); t++) step(s, 1);
  expect(sh.fahrten?.length).toBe(1);
  expect(Math.abs(sh.fahrten![0] / r.gewinn - 1)).toBeLessThan(0.25);
});
