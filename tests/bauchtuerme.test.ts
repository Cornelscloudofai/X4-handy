import { describe, expect, it } from 'vitest';
import { amBauch, bisZumRand, GROSS } from '../src/data/turmplaetze';
import { DUEL_SHIPS } from '../src/minigames/duelShip';
import { CLASSES } from '../src/minigames/stille/ships';
import { SHIPS } from '../src/minigames/loadout';

describe('Bauchtürme der großen Schiffe', () => {
  it('jeder Schuss kommt am Rumpfrand heraus: nicht schon unter dem Rumpf und nicht weit draußen', () => {
    for (const id of ['waran', 'klapperschlange', 'raptor'] as const) {
      const { plaetze, umriss } = GROSS[id], breit = Math.max(...umriss);
      for (const [u, v, , k] of plaetze.filter((p) => amBauch(p[3]))) for (let a = 0; a < 2 * Math.PI; a += 0.26) {
        const dx = Math.cos(a), dy = Math.sin(a), d = bisZumRand(id, u, v, dx, dy), x = u + dx * d, y = v + dy * d;
        const i = Math.floor((y + 0.5) * umriss.length);
        expect(Math.abs(k)).toBeGreaterThan(110);
        expect(d).toBeGreaterThan(0);
        expect(d).toBeLessThan(1);
        expect(i < 0 || i >= umriss.length || Math.abs(x) >= umriss[i]).toBe(true);
        expect(Math.abs(x)).toBeLessThan(breit + 0.02);
      }
    }
  });
  it('dieselben Türme im Welleneinsatz, im Schweren Gefecht und in Stille Fahrt', () => {
    for (const [spiel, duell] of [['sturmfregatte', 'sturmfregatte'], ['klapperschlange', 'klapperschlange']] as const) {
      const S = SHIPS[spiel], D = DUEL_SHIPS[duell], C = CLASSES[duell];
      expect(D.tur.length).toBe(S.turrets.length + (S.lMounts?.length ?? 0));
      expect(D.tur.filter((t) => t.belly).length).toBe(S.belly!.filter(Boolean).length);
      expect(C.mounts.filter((m) => m.belly).length).toBe(4);
      // jede Gruppe ist besetzt
      D.groups.forEach((_, g) => expect(D.tur.some((t) => t.g === g)).toBe(true));
    }
  });
  it('schwere Türme der Klapperschlange sitzen in der Bordwand und decken vorn, querab und hinten ab', () => {
    const L = SHIPS.klapperschlange.lMounts!;
    expect(L.length).toBe(4);
    expect(L.filter((m) => m.x < 0).length).toBe(2);
    for (const m of L) { expect(m.min).toBeLessThan(0); expect(m.max).toBeGreaterThan(150); expect(m.cover.length).toBeGreaterThan(8); }
  });
});
