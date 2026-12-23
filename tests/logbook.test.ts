import { beforeEach, expect, test, vi } from 'vitest';
vi.hoisted(() => { (globalThis as any).window ??= globalThis; (globalThis as any).addEventListener ??= () => {}; (globalThis as any).document ??= { createElement: () => ({ content: {} }), addEventListener() {}, documentElement: { classList: { contains: () => false } } }; });
import { champion, flight, flights, logFlight, rankOf, resetLogbook, starsOf } from '../src/minigames/logbook';
import { TASKS, board, flugbuchHtml, parseKey } from '../src/ui/logbookView';
import { simGameHtml } from '../src/ui/simView';
import { loadout, setLoadout, SHIPS } from '../src/minigames/loadout';

const r = (stars: 0 | 1 | 2 | 3, points: number, x = {}) => ({ success: stars > 0, stars, points, ...x });
beforeEach(resetLogbook);

test('Flugbuch: je Schiff getrennt, bestes Ergebnis bleibt, Ausgänge werden gezählt', () => {
  expect(logFlight('mamba', 'pirates@station', 2, 'normal', r(2, 900, { hullLeft: 0.6 }), '2026-12-01')).toEqual({ first: true, better: true, rank: 'Eingeflogen' });
  expect(logFlight('mamba', 'pirates@station', 2, 'normal', r(0, 200, { hullLeft: 0 }), '2026-12-02')).toEqual({ first: false, better: false, rank: null });
  logFlight('dragon', 'pirates@station', 2, 'normal', r(3, 1200), '2026-12-03');
  expect(flight('mamba', 'pirates@station', 2)).toEqual({ stars: 2, points: 900, hull: 0.6, n: 2, wins: 1, how: { geschafft: 1, gescheitert: 1 }, first: '2026-12-01', last: '2026-12-02' });
  expect([starsOf('mamba'), starsOf('dragon'), starsOf('cobra')]).toEqual([2, 3, 0]);
  expect(champion('pirates@station', 2)?.ship).toBe('dragon');
  expect(board('pirates@station').map((q) => q.ship)).toEqual(['dragon', 'mamba']);
});
test('erst gescheitert, dann geschafft: zählt als erster Erfolg; Endlos zählt keine Sterne', () => {
  logFlight('asp', 'xenon', 1, 'normal', r(0, 0), '2026-12-01');
  expect(logFlight('asp', 'xenon', 1, 'normal', r(1, 10), '2026-12-02').first).toBe(true);
  logFlight('asp', 'xenon', 3, 'endless', r(3, 9000), '2026-12-02');
  expect(starsOf('asp')).toBe(1); expect(flights({ ship: 'asp' })).toHaveLength(2); expect(rankOf('asp').next?.name).toBe('Erprobt');
});
test('jeder Schlüssel lässt sich zurücklesen, keiner doppelt', () => {
  expect(new Set(TASKS.map((t) => t.key)).size).toBe(TASKS.length);
  for (const t of TASKS) { const q = parseKey(t.key); expect(t.group === 'einsatz' ? q.mission : t.group === 'jagd' ? q.hunt : q.foe, t.key).toBeTruthy(); }
});
test('Ansicht: leer, mit Einträgen und in beiden Richtungen', () => {
  expect(flugbuchHtml({ type: 'flugbuch', view: 'schiff', ship: 'mamba' })).toContain('noch nichts eingetragen');
  logFlight('dragon', 'duell@senkblei', 3, 'normal', r(3, 4100, { hullLeft: 0.71, how: 'aufgebracht' }), '2026-12-05');
  const h = flugbuchHtml({ type: 'flugbuch', view: 'schiff', ship: 'dragon', row: 'duell@senkblei' });
  for (const t of ['Senkblei', 'Gegner hat aufgegeben', 'Hülle 71 %', '5.12.2026', 'Eingeflogen']) expect(h).toContain(t);
  expect(flugbuchHtml({ type: 'flugbuch', view: 'einsatz', ship: 'dragon' })).toContain('Stufe 3');
});
test('Einsatzauswahl zeigt die Sterne des gewählten Schiffs', () => {
  const was = loadout().ship;
  setLoadout({ ship: 'mamba' });
  logFlight('dragon', 'pirates@station', 1, 'normal', r(3, 1200), '2026-12-03');
  const page = () => simGameHtml({ type: 'mgGame', kind: 'pirates', mission: 'station', level: 1 }).body;
  expect(page()).toContain('0 von 3 Sternen mit diesem Schiff, insgesamt 3');
  expect(page()).toContain(`Bestes Schiff: ${SHIPS.dragon.name}`);
  setLoadout({ ship: 'dragon' });
  expect(page()).toContain('3 von 3 Sternen mit diesem Schiff"');
  setLoadout({ ship: was });
});
