import { beforeEach, expect, test, vi } from 'vitest';
vi.hoisted(() => { (globalThis as any).window ??= globalThis; (globalThis as any).addEventListener ??= () => {}; (globalThis as any).document ??= { createElement: () => ({ content: {} }), addEventListener() {}, documentElement: { classList: { contains: () => false } } }; });
import { bestWave, recordResult, resetRecords } from '../src/minigames/records';
import { recordKey } from '../src/minigames/missions';
import { MISSION_LIST, duelRow, endlessHtml, foeCards, huntCards, missionCards, missionInfo, waveRow } from '../src/ui/battleView';
import { FILMS, filmList, filmPic, type FilmId } from '../src/ui/films';
import { simGameHtml } from '../src/ui/simView';

const flug = (points: number, wave?: number) => ({ success: true, stars: 1 as const, points, goals: [], ...(wave ? { wave } : {}) }) as unknown as Parameters<typeof recordResult>[3];
const heil = (h: string): void => { expect(h).not.toMatch(/undefined|NaN|\[object|src=""|\?\.</); };
beforeEach(resetRecords);

test('Endlos: der Rekord nennt die weiteste Welle, alte Rekorde nur Punkte', () => {
  const key = recordKey('xenon', 'ueberleben');
  expect(waveRow()).toContain('Neu: beginne mit');
  recordResult(key, 3, 'endless', flug(8000)); expect(bestWave(key)).toBe(0); expect(endlessHtml('ueberleben', 'xenon')).toMatch(/Bester Flug: 8\.000 Punkte/); expect(waveRow()).toContain('8.000 Punkte');
  recordResult(key, 3, 'endless', flug(9000, 12)); recordResult(key, 3, 'endless', flug(9500, 9));
  expect(bestWave(key)).toBe(12); expect(endlessHtml('ueberleben', 'xenon')).toContain('Bester Flug: Welle 12'); expect(waveRow()).toContain('Welle 12');
});

test('Kampfseiten: jede Karte hat ihr Bild, eingeschränkte Einsätze nennen ihre Gegner', () => {
  for (const h of [waveRow(), duelRow(), missionCards('ueberleben'), endlessHtml('geleit', 'pirates'), foeCards(), huntCards('richtmass')]) heil(h);
  for (const id of MISSION_LIST) { const n = missionInfo(id).sides.length; expect(missionCards(id).split('<button').find((c) => c.includes(`data-id="${id}"`))!.includes('Nur gegen')).toBe(n < 4); }
  for (const view of ['endless', 'missions'] as const) heil(simGameHtml({ type: 'mgGame', kind: 'pirates', level: 1, view } as never).body);
  for (const view of ['foe', 'hunt', 'ship'] as const) heil(simGameHtml({ type: 'mgGame', kind: 'duell', level: 1, view } as never).body);
});

test('Filme: fünf Einträge mit Bild und Länge, ohne eigene Adresse kein Knopf', () => {
  for (const id of Object.keys(FILMS) as FilmId[]) { expect(filmPic(id)).toMatch(/\.webp/); expect(FILMS[id].sec).toBeGreaterThan(30); }
  expect(filmList()).toBe('');
});
