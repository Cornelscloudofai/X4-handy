import { describe, expect, it } from 'vitest';
import type { Level } from '../src/minigames/common';
import { MISSIONS, missionOf, type MissionId } from '../src/minigames/stille/missions';
import { CLASSES, type OwnId } from '../src/minigames/stille/ships';
import { armed, dist, secOf, Sim, type SEvent, type Unit } from '../src/minigames/stille/sim';
import { command, play } from './stilleBot';

const make = (id: MissionId = 'versorger', squad: OwnId[] = ['sturmfregatte'], level: Level = 2, seed = 7): Sim => new Sim(missionOf(id), level, seed, squad);
const run = (s: Sim, sec: number, each?: () => void): SEvent[] => { const E: SEvent[] = [], T = s.t + sec; while (s.t < T && !s.outcome) { if (s.question) s.answer(0); each?.(); s.update(0.05); E.push(...s.events.splice(0)); } return E; };
/** Gegner allein im Raum, mit genauem Wissen über ihn */
function duel(squad: OwnId[], foe: 'korvette' | 'fregatte' | 'zerstoerer', d: number, level: Level = 2, seed = 5): { s: Sim; F: Unit } {
  const s = make('jagd', squad, level, seed); s.units = s.units.filter((u) => u.side === 'own'); s.zones = []; s.tracks.clear(); s.contacts.clear(); s.regie.finds = []; s.flags = { n: 9 };
  s.own.forEach((u, i) => { u.x = 0; u.y = i * 1500; u.ang = 0; }); const F = s.add(foe, 'heg', 'Prüfling', d, 0, { role: 'wache', ang: Math.PI, tag: 'ziel stur' }); s.learn(F, 4, 0); return { s, F };
}

describe('Stille Fahrt: Aufbau', () => {
  it('jeder Einsatz lässt sich auf jeder Stufe aufbauen, alle Orte liegen frei und die Texte sind vollständig', () => {
    for (const m of MISSIONS) for (const level of [1, 3, 5] as Level[]) for (const seed of [1, 22, 333]) {
      const s = new Sim(m, level, seed, (['klapperschlange', 'dragon', 'cobra'] as OwnId[]).slice(0, m.ships)); expect(s.own.filter(armed).length).toBe(m.ships); expect(s.foes.length + s.units.filter((u) => u.tag.startsWith('lauer')).length).toBeGreaterThan(0); expect(s.goals.length).toBeGreaterThan(0);
      for (const u of s.units) { expect(Number.isFinite(u.x + u.y + u.ang)).toBe(true); const M = s.moon; if (M && u.cls.v) expect(dist(u, M), `${m.id} ${u.name}`).toBeGreaterThan(M.r); }
      // niemand steht gleich zu Beginn im Ring
      for (const q of s.foes) if (q.cls.ear) for (const o of s.own) expect(dist(q, o), `${m.id} ${level} ${q.name}`).toBeGreaterThan(s.seenR(o) * q.cls.ear);
      const E = run(s, 20); expect(JSON.stringify(E)).not.toMatch(/undefined|NaN/);
    }
    for (const m of MISSIONS) { expect(m.brief.length).toBeGreaterThan(0); expect(m.stars.length).toBe(3); expect(m.win.length && m.lose.length).toBeTruthy(); }
  });
});

describe('Stille Fahrt: bemerken und lauschen', () => {
  it('schnellere Fahrt, Gefechtsbereitschaft und Schüsse vergrößern das Signal, Felder verkleinern es', () => {
    const s = make(), u = s.own[0]; s.zones = []; expect(s.ringAt(u, 0)).toBeLessThan(s.ringAt(u, 1)); expect(s.ringAt(u, 1)).toBeLessThan(s.ringAt(u, 2)); expect(s.ringAt(u, 2)).toBeLessThan(s.ringAt(u, 3));
    const calm = s.ringAt(u, 1); u.battle = true; expect(s.ringAt(u, 1)).toBeGreaterThan(calm); u.battle = false; const R = s.ringAt(u, 3); s.zone('feld', u.x, u.y, 3000); expect(s.mean(u, R)).toBeLessThan(R * 0.7); s.zones = []; s.t++; s.zone('feld', u.x + 3000, u.y, 1500); expect(s.ray(u, 0, R)).toBeLessThan(R * 0.75); expect(s.ray(u, Math.PI, R)).toBe(R);
    u.flash = 4; expect(s.seenR(u)).toBeGreaterThan(12000);
  });
  it('ein Scan zeigt alles im Umkreis, verrät aber den Absender', () => {
    const { s, F } = duel(['cobra'], 'fregatte', 9000); s.contacts.clear(); expect(s.scan(s.own[0])).toBe(true); expect(s.scan(s.own[0])).toBe(false); run(s, 6); expect(s.contacts.get(F.id)!.k).toBe(4); expect(s.alarms).toBe(1);
  });
  it('ein Täuschkörper zieht die Suche auf sich, eine Sonde bleibt unbemerkt', () => {
    const { s, F } = duel(['dragon'], 'korvette', 12000); s.decoy(s.own[0], { x: 9000, y: 9000 }); s.probe(s.own[0], { x: 9000, y: -9000 }); run(s, 45);
    expect([...s.tracks.keys()].every((id) => s.get(id)!.cls.id === 'koeder')).toBe(true); expect(s.tracks.size).toBe(1); expect(F.mood === 'kampf' || F.mood === 'sucht').toBe(true); expect(s.alarms).toBe(0); expect(s.probes.length).toBe(1);
  });
  it('der Mond verdeckt Sicht und Geschosse', () => { const s = make(); s.zones = []; s.zone('mond', 0, 0, 3000); expect(s.los({ x: -5000, y: 0 }, { x: 5000, y: 0 })).toBe(false); expect(s.los({ x: -5000, y: 4000 }, { x: 5000, y: 4000 })).toBe(true); });
});

describe('Stille Fahrt: Befehle', () => {
  it('Kurs und Strecke: das Schiff kommt an und hält, eine Gruppe behält ihre Aufstellung', () => {
    const { s } = duel(['klapperschlange', 'dragon'], 'korvette', 40000), O = s.own, gap = dist(O[0], O[1]); s.course(O, -9000, -4000); s.setLever(O, 3); run(s, 55); expect(Math.abs(Math.hypot(O[1].vx, O[1].vy) - Math.hypot(O[0].vx, O[0].vy))).toBeLessThan(30); const E = run(s, 200); expect(E.filter((e) => e.t === 'da').length).toBe(2); expect(dist(O[0], { x: -9000, y: -4000 })).toBeLessThan(1500); expect(Math.abs(dist(O[0], O[1]) - gap)).toBeLessThan(500); expect(O.every((u) => u.lever === 0)).toBe(true);
    s.follow([O[0]], [{ x: -6000, y: -6000 }, { x: -3000, y: -3000 }, { x: 0, y: 0 }]); expect(O[0].route.length).toBe(2);
  });
  it('Angreifen macht klar, dreht den Bug zum Gegner und schießt; Feuer halten schweigt', () => {
    const { s, F } = duel(['sturmfregatte'], 'fregatte', 5000), u = s.own[0]; u.ang = 2; s.attack([u], F.id); expect(u.battle).toBe(true); const E = run(s, 40); expect(E.some((e) => e.t === 'bereit')).toBe(true); expect(secOf(u, F.x, F.y)).toBe(0); expect(s.shots).toBeGreaterThan(8); expect(s.hits).toBeGreaterThan(1);
    u.fire = false; run(s, 1); const n = s.shots; run(s, 12); expect(s.shots).toBe(n);
  });
  it('ohne Ziel nehmen die Geschütze den nächsten Angreifer, nach „Angriff abbrechen“ nicht', () => {
    const { s, F } = duel(['sturmfregatte'], 'korvette', 5000), u = s.own[0]; F.mood = 'kampf'; F.battle = true; s.setBattle([u], true); run(s, 2, () => s.learn(F, 4, 0)); expect(u.target).toBe(F.id); s.cease([u]); run(s, 2, () => s.learn(F, 4, 0)); expect(u.target).toBe(null);
  });
  it('Absetzen vergrößert den Abstand', () => { const { s, F } = duel(['cobra'], 'fregatte', 5000), u = s.own[0]; s.attack([u], F.id); run(s, 10); const d = dist(u, F); s.manoeuvre([u], 'ab'); run(s, 40); expect(dist(u, F)).toBeGreaterThan(d + 800); });
});

describe('Stille Fahrt: Gefecht', () => {
  it('Schildseiten halten Treffer ab, danach leiden Rumpf und Bauteile; gezieltes Feuer trifft das Bauteil', () => {
    const { s, F } = duel(['klapperschlange', 'sturmfregatte'], 'zerstoerer', 5200, 1); for (const u of s.own) { s.attack([u], F.id); } s.aimAt(s.own, F.id, 'antrieb'); const E = run(s, 150); expect(E.some((e) => e.t === 'treffer' && e.shield && e.id === F.id)).toBe(true); expect(E.some((e) => e.t === 'schildweg' && e.id === F.id)).toBe(true); expect(F.hull).toBeLessThan(F.hullMax * 0.8); expect(F.sys.antrieb!.hp / F.sys.antrieb!.max).toBeLessThan(F.sys.schild!.hp / F.sys.schild!.max);
  });
  it('Überraschung lohnt sich: gegen einen ahnungslosen Gegner bleibt mehr Rumpf übrig', () => {
    const left = (ready: boolean): number => { let a = 0; for (const seed of [3, 8, 21, 34]) { const { s, F } = duel(['sturmfregatte'], 'fregatte', 5200, 3, seed), u = s.own[0]; u.battle = true; u.ready = 1; u.shield.fill(u.shMax); if (ready) { F.battle = true; F.ready = 1; F.shield.fill(F.shMax); } s.attack([u], F.id); run(s, 60); a += u.hull / u.hullMax - F.hull / F.hullMax; } return a; };
    expect(left(false)).toBeGreaterThan(left(true));
  });
  it('Torpedos aus der Tarnfahrt verraten nicht, treffen schwer und lassen sich abschießen', () => {
    const { s, F } = duel(['dragon'], 'fregatte', 7000), u = s.own[0]; u.target = F.id; expect(s.torpedo(u)).toBe(true); expect(u.flash).toBe(0); const E = run(s, 40); expect(E.some((e) => e.t === 'boom') || E.some((e) => e.t === 'torptot')).toBe(true); expect(u.torps).toBe(CLASSES.dragon.torps - 2);
    let shot = 0; for (const seed of [1, 2, 3, 4, 5, 6]) { const q = duel(['dragon'], 'fregatte', 7000, 5, seed); q.s.own[0].target = q.F.id; q.F.battle = true; q.F.ready = 1; q.s.torpedo(q.s.own[0]); shot += run(q.s, 40).filter((e) => e.t === 'torptot').length; } expect(shot).toBeGreaterThan(0);
  });
  it('Bomber starten, werfen ihre Torpedos und kehren um', () => { const { s, F } = duel(['cobra'], 'zerstoerer', 12000), q = s.launch(F, 'Bomberstaffel Rot'), u = s.own[0]; u.lever = 3; u.to = { x: 3000, y: 0 }; s.scan(u); const E = run(s, 70); expect(E.some((e) => e.t === 'torpstart' && e.id === q.id) || q.dead).toBe(true); });
  it('angeschlagene Gegner geben auf oder fliehen, eigene Schiffe machen sich nach dem ersten Treffer von selbst klar', () => {
    const { s, F } = duel(['klapperschlange'], 'korvette', 4500, 1); F.tag = ''; s.attack(s.own, F.id); const E = run(s, 200); expect(['ergeben', 'zerstört', 'entkommen']).toContain(F.beaten); expect(E.some((e) => e.t === 'ergeben' || e.t === 'flucht' || e.t === 'tot')).toBe(true);
    const q = duel(['sturmfregatte'], 'fregatte', 4200, 3); q.F.battle = true; q.F.ready = 1; q.F.mood = 'kampf'; q.s.own[0].lever = 3; q.s.own[0].to = { x: 4000, y: 3000 }; run(q.s, 60); expect(q.s.own[0]?.battle ?? true).toBe(true);
  });
});

describe('Stille Fahrt: Einsätze', () => {
  const Q: [MissionId, OwnId[]][] = [['horchposten', ['sturmfregatte']], ['geleitzug', ['sturmfregatte', 'dragon']], ['keinschuss', ['dragon']], ['heimweg', ['sturmfregatte', 'cobra']], ['urmeter', ['klapperschlange', 'sturmfregatte', 'dragon']], ['jagd', ['sturmfregatte', 'cobra']]];
  for (const [id, squad] of Q) it(`${id} ist mit einfachen Befehlen auf Stufe 1 zu schaffen`, () => { const R = [100, 107].map((k) => play(id, 1, k, squad)); expect(R.some((r) => r.win), JSON.stringify(R)).toBe(true); }, 40000);
  it('Senkblei: Aufgabe mit Entscheidung, Bordrechner nur in der Nähe', () => {
    const s = make(); run(s, 3); const S = s.tagged('senk')!, u = s.own[0]; S.hull = S.hullMax * 0.1; S.shield.fill(0); s.update(0.05); expect(S.beaten).toBe('ergeben'); expect(s.question?.opts.length).toBe(2); s.answer(1); expect(s.goals.length).toBe(3); run(s, 20); expect(s.outcome).toBe(null); u.x = S.x + 1500; u.y = S.y; run(s, 52); expect(s.outcome?.win).toBe(true); expect(s.flags.daten).toBeTruthy();
  });
  it('Senkblei fährt nach dem Betanken ab, wenn niemand kommt', () => { const s = make('versorger', ['sturmfregatte'], 5); run(s, 900); expect(s.outcome).toEqual({ win: false, how: 'weg' }); });
  it('Urmeter: braucht nach dem Alarm Zeit zum Ablegen und springt, wenn ihr Antrieb heil bleibt', () => {
    const s = make('urmeter', ['klapperschlange', 'cobra', 'dragon']), U = s.units.find((u) => u.name === 'Urmeter')!; run(s, 2); U.taken = 500; run(s, 30); expect(U.battle).toBe(false); run(s, 60); expect(U.battle).toBe(true); U.hull = U.hullMax * 0.3; for (const u of s.own) u.mute = true; run(s, 100); expect(s.outcome).toEqual({ win: false, how: 'sprung' });
  });
  it('Lage von der Sektorkarte: echte Namen und Hülle, Entscheidung über das Beuteschiff', () => {
    const s = new Sim(missionOf('lage'), 2, 4, ['dragon', 'cobra'], { names: ['Dragon NYA-1', 'Cobra NYA-2'], hulls: [0.6, 1], foe: { cls: 'fregatte', name: 'Senkblei', hull: 0.8, scars: ['antrieb'] }, guards: 2, sky: 'eis', place: 'Zhin', after: () => [] });
    expect(s.own[0].name).toBe('Dragon NYA-1'); expect(s.own[0].hull / s.own[0].hullMax).toBeCloseTo(0.6); const B = s.units.find((u) => u.tag.startsWith('ziel'))!; expect(B.sys.antrieb!.out).toBe(true); run(s, 1); B.hull = B.hullMax * 0.15; s.update(0.05); expect(s.question?.opts.length).toBe(3); s.answer(0); run(s, 8); expect(s.outcome).toEqual({ win: true, how: 'aufgegeben' }); expect(s.flags.deal).toBe(1);
  });
  it('zwei gleiche Starts verlaufen gleich', () => { const go = (): string => { const s = make('jagd', ['cobra', 'dragon'], 3, 99); let n = 0; run(s, 120, () => { if (n++ % 20 === 0) command(s); }); return JSON.stringify(s.units.map((u) => [Math.round(u.x), Math.round(u.y), Math.round(u.hull)])); }; expect(go()).toBe(go()); });
});
