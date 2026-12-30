import { expect, it } from 'vitest';
import { SHIP_MAP } from '../src/data/ships';
import { ABLEGEN, antriebStand, fliege, flugText, flugzeit, restFlugzeit, type Fliegend } from '../src/engine/flug';

const start = (cls: string, km: number): Fliegend => ({ cls, sector: 'zhin', x: 0, z: 0, heading: 0, path: [{ sector: 'zhin', x: km, z: 0 }] });
const dauer = (s: Fliegend, dt: number): number => { let t = 0; while (!fliege(s, dt)) { t += dt; if (t > 5000) throw new Error('kommt nie an'); } return t + dt; };

it('Werte wie in X4 9.00: Boa 293 m/s, im Reiseflug 1.689 m/s, Antrieb lädt 7 s', () => {
  const b = SHIP_MAP.boa;
  expect([b.maxSpeed, b.speed, b.reise!.laden, b.capacity]).toEqual([293, 1.689, 7, 7500]);
  expect(SHIP_MAP.tuatara.reise!.laden).toBe(5);
  expect(SHIP_MAP.buffalo.reise!.laden).toBe(15);
  expect(SHIP_MAP.mamba.reise).toBeUndefined();
});

it('Reihenfolge: ablegen, Reiseantrieb laden, beschleunigen, Reiseflug, bremsen', () => {
  const s = start('boa', 200), texte: (string | null)[] = [];
  let voll = 0;
  fliege(s, 0.01);
  expect(s.x).toBe(0);
  for (;;) {
    const t = flugText(s);
    if (texte[texte.length - 1] !== t) texte.push(t);
    voll = Math.max(voll, antriebStand(s) ?? 0);
    if (fliege(s, 0.25)) break;
  }
  expect(texte).toEqual(['Legt ab', 'Reiseantrieb lädt', 'Beschleunigt', null, 'Bremst']);
  expect(voll).toBeGreaterThan(0.9);
  expect(s.flug).toBeUndefined();
});

it('Die angezeigte Flugzeit stimmt mit dem Flug überein – auf jeder Strecke, für jedes Schiff und auch bei großen Zeitschritten', () => {
  for (const cls of ['tuatara', 'boa', 'buffalo', 'alligator_min', 'wyvern_gas']) for (const km of [0.5, 3, 12, 40, 90, 250]) {
    const soll = flugzeit(SHIP_MAP[cls], km);
    for (const dt of [0.1, 1, 10]) expect(Math.abs(dauer(start(cls, km), dt) - soll), `${cls} ${km} km, Schritt ${dt}`).toBeLessThan(Math.max(1.5, soll * 0.03) + dt);
  }
});

it('Restzeit läuft gleichmäßig herunter', () => {
  const s = start('boa', 150);
  let alt = restFlugzeit(s);
  while (!fliege(s, 1)) { const neu = restFlugzeit(s); expect(alt - neu).toBeGreaterThan(0.7); expect(alt - neu).toBeLessThan(1.3); alt = neu; }
});

it('Kurze Wege fliegt es ohne Reiseantrieb, Kampfschiffe fliegen weiter mit festem Tempo', () => {
  expect(flugzeit(SHIP_MAP.boa, 3)).toBeCloseTo(ABLEGEN.M + 3 / 0.293, 5);
  expect(flugzeit(SHIP_MAP.mamba, 100)).toBeCloseTo(100 / SHIP_MAP.mamba.speed, 5);
});
