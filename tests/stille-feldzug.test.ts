import { beforeEach, describe, expect, it } from 'vitest';
import type { Level } from '../src/minigames/common';
import { FLEET, MAX_UPS, SHIP_COST, UPS, addShip, buildShip, buyUp, delay, equip, feldzug, maxTorps, newFeldzug, nextId, outlook, rank, restDay, saveFeldzug, settle, slots, startOf, tuned, upCost, type Feldzug, type FzReport } from '../src/minigames/stille/feldzug';
import { MISSIONS, missionOf, type MissionId } from '../src/minigames/stille/missions';
import { CLASSES } from '../src/minigames/stille/ships';
import { Sim, armed } from '../src/minigames/stille/sim';
import { command } from './stilleBot';

const rep = (n: number, o: Partial<FzReport> = {}): FzReport => ({ win: true, how: 'x', stars: 3, alarms: 0, time: 300, ships: Array.from({ length: n }, () => ({ hull: 0.6, torps: 1, lost: false, kills: [] })), beaten: [], flags: {}, saved: false, ...o });
const uids = (z: Feldzug): number[] => z.ships.slice(0, slots(nextId(z))).map((s) => s.uid);
const step = (z: Feldzug, o: Partial<FzReport> = {}): void => { const U = uids(z); settle(z, nextId(z), U, rep(U.length, o)); };
/** Einsatz des Feldzugs mit dem Testspieler wirklich ausspielen */
function fight(z: Feldzug, id: MissionId, seed: number): boolean {
  const U = uids(z), q = startOf(z, id, U, (r) => settle(z, id, U, r)), s = new Sim(missionOf(id), z.level, seed, q.ships.map((k) => k.id)); equip(s, q, seed); let n = 0; while (!s.outcome && s.t < 1500) { if (n++ % 20 === 0) command(s, false, true); s.update(0.05); s.events.length = 0; if (s.question) command(s); }
  const own = s.units.filter((u) => u.side === 'own' && armed(u)), win = !!s.outcome?.win; q.done({ win, how: s.outcome?.how ?? 'zeit', stars: win ? 1 : 0, alarms: s.alarms, time: s.t, ships: own.map((u) => ({ hull: u.dead ? 0 : u.hull / u.hullMax, torps: u.torps, lost: u.dead, kills: [] })), beaten: s.units.filter((u) => u.side === 'heg' && (u.beaten === 'ergeben' || u.beaten === 'zerstört')).map((u) => ({ cls: u.cls.id, name: u.name, how: u.beaten })), flags: s.flags, saved: false }); return win;
}

describe('Stille Fahrt: Feldzug', () => {
  beforeEach(() => saveFeldzug(null));
  it('Schäden, Torpedos und Erfahrung gehen mit, wer im Dock bleibt, wird repariert', () => {
    const z = newFeldzug(3, ['sturmfregatte', 'cobra'], 1); expect(z.ships.length).toBe(2); addShip(z, 'dragon', 0.4); const U = [z.ships[0].uid, z.ships[1].uid]; settle(z, 'horchposten', U, rep(2, { ships: [{ hull: 0.5, torps: 0, lost: false, kills: ['fregatte|Senkblei'] }, { hull: 0.9, torps: 2, lost: false, kills: [] }] }));
    expect(z.ships[0].hull).toBeCloseTo(0.5); expect(z.ships[0].torps).toBe(0); expect(z.ships[0].xp).toBe(4); expect(rank(z.ships[0].xp).name).toBe('eingespielt'); expect(z.ships[2].hull).toBeCloseTo(0.7); expect(z.day).toBe(2); expect(z.at).toBe(1); expect(z.stars[0]).toBe(3); restDay(z); expect(z.ships[0].hull).toBeCloseTo(0.8);
  });
  it('Zeit bringt der Hegemonie Verstärkung, und sie steht wirklich im Raum', () => {
    const z = newFeldzug(2, ['sturmfregatte', 'cobra'], 1); expect(delay(z).extra).toBe(0); restDay(z); expect(delay(z)).toMatchObject({ late: 1, extra: 1 }); for (let i = 0; i < 9; i++) restDay(z); expect(delay(z).extra).toBe(3);
    for (const m of MISSIONS.slice(0, 6)) { z.at = m.nr - 1; z.day = 1; const n = (): number => { const U = uids(z), q = startOf(z, m.id, U, () => []), s = new Sim(m, 2, 5, q.ships.map((k) => k.id)); equip(s, q, 5); for (const u of s.units) expect(Number.isFinite(u.x + u.y + u.hull + u.shMax), m.id).toBe(true); for (let i = 0; i < 200; i++) s.update(0.05); return s.units.filter((u) => u.side === 'heg').length; }, few = n(); z.day = 30; expect(n(), m.id).toBeGreaterThan(few); }
  });
  it('Ausbauten kosten Teile, ändern die Werte und sind auf drei begrenzt; Beute halbiert den Preis', () => {
    const z = newFeldzug(2, ['sturmfregatte', 'cobra'], 1), s = z.ships[0]; z.parts = 10; expect(buyUp(z, s.uid, 'schild')).toBe(false); z.parts = 1000; const c = CLASSES.sturmfregatte; expect(buyUp(z, s.uid, 'schild')).toBe(true); expect(buyUp(z, s.uid, 'schild')).toBe(false); expect(tuned(s).shield).toBeCloseTo(c.shield * 1.3); expect(CLASSES.sturmfregatte.shield).toBe(c.shield); expect(upCost(z, 'rohre')).toBe(UPS.rohre.cost); z.f.rohr = 1; expect(upCost(z, 'rohre')).toBe(UPS.rohre.cost / 2);
    expect(buyUp(z, s.uid, 'rohre')).toBe(true); expect(tuned(s).bow!.range).toBeGreaterThan(c.bow!.range); expect(buyUp(z, s.uid, 'torp')).toBe(true); expect(maxTorps(s)).toBe(c.torps + 3); expect(s.ups.length).toBe(MAX_UPS); expect(buyUp(z, s.uid, 'trupp')).toBe(false); const d = z.day, p = z.parts; expect(buildShip(z, 'dragon')).toBe(true); expect(z.parts).toBe(p - SHIP_COST.dragon); expect(z.day).toBe(d + 1); buildShip(z, 'dragon'); expect(z.ships.length).toBe(FLEET); expect(buildShip(z, 'dragon')).toBe(false);
  });
  it('Folgen: Was in einem Einsatz passiert, ändert die späteren', () => {
    const a = newFeldzug(2, ['sturmfregatte', 'cobra'], 1), b = newFeldzug(2, ['sturmfregatte', 'cobra'], 1), F = (k: string, name: string): FzReport['beaten'][number] => ({ cls: k, name, how: 'ergeben' });
    step(a); step(a, { beaten: [F('fregatte', 'Senkblei')], flags: { daten: 1 } }); expect(startOf(a, 'geleitzug', uids(a), () => []).plan).toBe(true); step(a, { beaten: [1, 2, 3].map((i) => F('versorger', `Elle-${i}`)) }); step(a); const n = a.ships.length; step(a); expect(a.ships.length).toBe(n + 1);
    for (const o of [{ win: false, stars: 0 }, { win: false, stars: 0 }, { win: false, stars: 0 }, { win: false, stars: 0, alarms: 2 }, { win: false, stars: 0 }]) step(b, o); expect(nextId(a)).toBe('urmeter'); expect(nextId(b)).toBe('urmeter');
    const A = startOf(a, 'urmeter', uids(a), () => []), B = startOf(b, 'urmeter', uids(b), () => []); expect(A.xl).toBeGreaterThan(B.xl); expect(A.dock).toBeGreaterThan(B.dock); expect(B.senk).toBeGreaterThan(0); expect(B.wings).toBe(1); expect(outlook(a, 'urmeter').every((o) => o.good)).toBe(true); expect(outlook(b, 'urmeter').some((o) => o.good)).toBe(false); expect(outlook(b, 'urmeter').length).toBeGreaterThan(2);
    const s = new Sim(missionOf('urmeter'), 2, 3, B.ships.map((k) => k.id)); equip(s, B, 3); expect(s.units.some((u) => u.name === 'Senkblei')).toBe(true); expect(a.parts).toBeGreaterThan(b.parts);
  });
  it('keine Sackgasse: auch nach lauter Niederlagen bleibt ein fahrbereites Schiff, am Ende steht ein Ergebnis', () => {
    for (const level of [1, 2, 3, 5] as Level[]) { const z = newFeldzug(level, ['dragon', 'cobra'], 4); let n = 0; while (!z.end && n++ < 12) { const U = uids(z); expect(U.length).toBeGreaterThan(0); settle(z, nextId(z), U, rep(U.length, { win: false, stars: 0, ships: U.map(() => ({ hull: 0, torps: 0, lost: true, kills: [] })) })); if (!z.end) expect(z.ships.some((s) => s.hull >= 0.35), `Stufe ${level}`).toBe(true); expect(JSON.stringify(z)).not.toMatch(/undefined|NaN/); } expect(z.end).toBe('verloren'); expect(n).toBe(7); }
    const z = newFeldzug(2, ['dragon', 'cobra'], 4); for (let i = 0; i < 6; i++) step(z); expect(z.end).toBe('gewonnen');
  });
  it('Spielstand bleibt erhalten', () => { const z = newFeldzug(2, ['dragon', 'cobra'], 4); saveFeldzug(z); expect(feldzug()).toEqual(z); saveFeldzug(null); expect(feldzug()).toBe(null); });
  it('der ganze Feldzug ist auf Stufe 1 mit einfachen Befehlen zu gewinnen', () => { const z = newFeldzug(1, ['sturmfregatte', 'cobra'], 7); let n = 0; while (!z.end && n++ < 8) { while (z.ships.every((s) => s.hull < 0.6) || (z.ships.length < 3 && buildShip(z, 'cobra'))) restDay(z); z.ships.sort((a, b) => b.hull * CLASSES[b.id].hull - a.hull * CLASSES[a.id].hull); for (const s of z.ships) for (const u of ['schild', 'lader', 'platten'] as const) if (z.at > 2) buyUp(z, s.uid, u); fight(z, nextId(z), 40 + n); } expect(z.end, JSON.stringify(z.log)).toBe('gewonnen'); }, 60000);
});
