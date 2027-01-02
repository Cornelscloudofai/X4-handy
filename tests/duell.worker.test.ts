// Messlauf für scripts/duell-messen.mjs (nicht Teil der normalen Testreihe: ohne DUELL wird er übersprungen).
// Der geübte Testspieler fliegt ein Schiff gegen einen Gegner, je Zufallsstart ein Duell; Ausgang, Resthülle und Dauer gehen als JSON hinaus.
import { it } from 'vitest';
// @ts-expect-error – Node-Typen sind im Projekt nicht eingebunden (läuft nur unter vitest/Node)
import { writeFileSync } from 'node:fs';
declare const process: { env: Record<string, string | undefined> };
import { START } from '../src/minigames/duelGear';
import type { DuelShipId } from '../src/minigames/duelShip';
import type { FoeId } from '../src/minigames/duelFoe';
import { play } from './duelBot';

it.skipIf(!process.env.DUELL)('Messlauf', () => {
  const o = JSON.parse(process.env.DUELL!) as { ship: DuelShipId; foes: FoeId[]; seeds: number[]; level: 1 | 2 | 3 | 4 | 5; out: string };
  const r: Record<string, { sieg: number; huelle: number; dauer: number }[]> = {};
  for (const foe of o.foes) r[foe] = o.seeds.map((seed) => {
    const s = play(o.level, seed, 0.6, 420, false, START[o.ship], { foe });
    return { sieg: s.p.hull > 0 && s.done ? 1 : 0, huelle: (100 * Math.max(0, s.p.hull)) / s.p.hullMax, dauer: s.t };
  });
  writeFileSync(o.out, JSON.stringify(r));
}, 600000);
