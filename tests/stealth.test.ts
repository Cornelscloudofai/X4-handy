import { describe, expect, it } from 'vitest';
import { CAUGHT_R, HEAVIES, SCAN_R, StealthSim, type HeavyId, type Lever } from '../src/minigames/stealthSim';
import { playStealth, rush, sneak } from './stealthBot';

/** freier Raum ohne Felder und Wolken, der Mond weit weg, niemand außer den gewünschten */
function open(level: 1 | 3 = 3, ship: HeavyId = 'sturmfregatte'): StealthSim {
  const s = new StealthSim(level, 4, ship); s.zones.splice(1); Object.assign(s.zones[0], { x: 0, y: 23000, r: 1000 });
  for (const q of s.foes) { q.x = 24000; q.y = -24000 + q.id * 100; q.to = null; q.lever = 0; q.mood = 'liegt'; } Object.assign(s.p, { x: 0, y: 0, vx: 0, vy: 0, to: null, route: [], lever: 0, thr: 0 }); return s;
}
const run = (s: StealthSim, t: number) => { for (let i = 0; i < t * 20; i++) s.update(0.05); };

describe('Befehle', () => {
  it('Kurs: das Schiff fährt hin, hält dort an und schaltet den Antrieb ab', () => {
    const s = open(); s.course(4000, 1500); s.setLever(3); run(s, 120); expect(Math.hypot(s.p.x - 4000, s.p.y - 1500)).toBeLessThan(150); expect(s.p.lever).toBe(0); expect(s.p.to).toBeNull();
  });
  it('gezeichnete Strecke: alle Punkte der Reihe nach', () => {
    const s = open(1, 'dragon'), P = [{ x: 3000, y: 0 }, { x: 3000, y: 3000 }, { x: 0, y: 3000 }], near = P.map(() => 1e9); s.follow(P); s.setLever(3);
    for (let i = 0; i < 20 * 160; i++) { s.update(0.05); P.forEach((q, k) => { near[k] = Math.min(near[k], Math.hypot(s.p.x - q.x, s.p.y - q.y)); }); } for (const d of near) expect(d).toBeLessThan(900); expect(s.p.to).toBeNull();
  });
  it('ohne Antrieb gleitet es weiter, leise', () => { const s = open(); s.course(20000, 0); s.setLever(3); run(s, 40); const loud = s.seenR; s.setLever(0); run(s, 10); const v = s.p.vx, x = s.p.x; run(s, 20); expect(s.p.vx).toBeCloseTo(v); expect(s.p.x).toBeGreaterThan(x + 1500); expect(s.seenR).toBeLessThan(loud / 4); });
  it('fährt um den Mond herum statt hinein', () => { const s = open(1, 'dragon'); Object.assign(s.zones[0], { x: 6000, y: 0, r: 2500 }); s.course(12000, 100); s.setLever(3); let min = 1e9; for (let i = 0; i < 20 * 220; i++) { s.update(0.05); min = Math.min(min, Math.hypot(s.p.x - 6000, s.p.y)); } expect(min).toBeGreaterThan(2600); expect(Math.hypot(s.p.x - 12000, s.p.y)).toBeLessThan(400); });
});
describe('Sehen und gesehen werden', () => {
  it('der Ring wächst mit jeder Fahrstufe; Felder und Wolken dämpfen; schwere Schiffe sind lauter', () => {
    const s = open(), R = ([0, 1, 2, 3] as Lever[]).map((l) => s.ringAt(l)); for (let i = 1; i < 4; i++) expect(R[i]).toBeGreaterThan(R[i - 1]);
    s.zones.push({ kind: 'feld', x: 0, y: 0, r: 2000, seed: 1 }); expect(s.ringAt(3)).toBeLessThan(R[3] * 0.6); expect(open(3, 'klapperschlange').ringAt(3)).toBeGreaterThan(open(3, 'dragon').ringAt(3));
  });
  it('genau im Ring wird man bemerkt, außerhalb nicht, hinter dem Mond auch nicht', () => {
    const aware = (d: number, moon = false) => { const s = open(), W = s.foes.find((q) => q.kind === 'streife')!; s.p.lever = 3; s.p.thr = 1; if (moon) Object.assign(s.zones[0], { x: d / 2, y: 0, r: 900 }); Object.assign(W, { x: d, y: 0 }); (s as unknown as { movePlayer: () => void }).movePlayer = () => {}; run(s, 4); return W.aware; }; const R = (() => { const s = open(); s.p.thr = 1; return s.seenR; })();
    expect(aware(R * 0.7)).toBeGreaterThan(0.4); expect(aware(R * 1.1)).toBe(0); expect(aware(R * 0.7, true)).toBe(0);
  });
  it('ein Scan zeigt alles in der Nähe und macht selbst weithin sichtbar', () => { const s = open(); Object.assign(s.target, { x: 8000, y: 0 }); expect(s.contacts.size).toBe(0); expect(s.scan()).toBe(true); expect(s.scan()).toBe(false); expect(s.seenR).toBeGreaterThan(SCAN_R * 0.9); run(s, 2); expect(s.contacts.get(0)!.k).toBe(4); });
  it('Lauschen: erst ein ungenaues Geräusch, näher heran immer mehr', () => { const s = open(), T = s.foes[1]; Object.assign(T, { x: 9500, y: 0, lever: 3, thr: 1, mood: 'faehrt', to: { x: 9500, y: 40000 } }); run(s, 1); const c = s.contacts.get(1)!; expect(c.k).toBeLessThan(2); expect(c.err).toBeGreaterThan(500); Object.assign(T, { x: 2500, y: -2000 }); run(s, 25); expect(c.k).toBeGreaterThanOrEqual(3); expect(c.err).toBeLessThan(500); });
  it('eine Sonde hört, was das Schiff nicht hört, und verrät es nicht', () => { const s = open(1); Object.assign(s.target, { x: 9000, y: 0, mood: 'tankt' }); s.fuelT = 1; s.p.x = -9000; s.p.ang = 0; s.p.to = { x: 0, y: 0 }; const R = s.seenR; expect(s.probe()).toBe(true); run(s, 32); expect(s.contacts.get(0)).toBeTruthy(); expect(s.probesLeft).toBe(2); expect(s.seenR).toBeCloseTo(R, -2); });
  it('Feuer frei nur in Reichweite, erkannt und unbemerkt', () => { const s = open(); Object.assign(s.target, { x: HEAVIES.sturmfregatte.reach! + 900, y: 0, mood: 'tankt' }); s.scan(); run(s, 2); expect(s.canStrike).toBe(false); s.target.x = 3000; s.target.aware = 0; expect(s.canStrike).toBe(true); s.target.aware = 1; expect(s.canStrike).toBe(false); s.target.aware = 0; expect(s.strike()).toBe(true); expect(s.outcome).toBe('ueberfall'); });
});
describe('Der Einsatz als Ganzes', () => {
  it('Verstecken wirkt: entdeckt, dann still hinter dem Mond, geben sie die Suche auf', () => { const s = new StealthSim(3, 21, 'dragon'), W = s.foes.find((q) => q.kind === 'streife')!; W.x = s.p.x + 500; W.y = s.p.y; W.aware = 1; run(s, 0.2); expect(s.alarm).toBeTruthy(); const M = s.moon, a = Math.atan2(M.y - W.y, M.x - W.x); s.p.x = M.x + Math.cos(a) * (M.r + 500); s.p.y = M.y + Math.sin(a) * (M.r + 500); s.p.vx = s.p.vy = 0; s.setLever(0); let calm = false; for (let i = 0; i < 20 * 260 && !s.outcome; i++) { s.update(0.05); calm ||= s.events.splice(0).some((e) => e.t === 'ruhig'); } expect(calm || s.alarms > 1).toBe(true); });
  it('Schleichen lohnt sich, Losstürmen nicht; die Runde endet immer', () => {
    const n = 14, wins = (b: typeof rush, ship: HeavyId) => Array.from({ length: n }, (_, i) => playStealth(1, 11 + i * 37, ship, b as never)).filter((s) => s.outcome === 'ueberfall').length;
    expect(wins(sneak as never, 'dragon')).toBeGreaterThanOrEqual(8); expect(wins(rush, 'dragon')).toBeLessThanOrEqual(1);
    const idle = new StealthSim(5, 3); while (!idle.outcome && idle.t < 1500) idle.update(0.1); expect(idle.outcome).toBe('weg');
  }, 60000);
  it('Aufbau: Start weit weg von allen Gegnern, der Treffpunkt liegt nicht im Mond', () => { for (let i = 0; i < 40; i++) { const s = new StealthSim(((i % 5) + 1) as 1, i * 91 + 5); expect(Math.hypot(s.meet.x - s.p.x, s.meet.y - s.p.y)).toBeGreaterThan(15000); expect(Math.hypot(s.meet.x - s.moon.x, s.meet.y - s.moon.y)).toBeGreaterThan(s.moon.r + CAUGHT_R * 0.2); for (const q of s.foes) if (q.kind === 'streife') expect(Math.hypot(q.x - s.p.x, q.y - s.p.y)).toBeGreaterThan(5000); } });
});
