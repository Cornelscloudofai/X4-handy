import { describe, expect, it } from 'vitest';
import type { Level } from '../src/minigames/common';
import { missionOf } from '../src/minigames/stille/missions';
import type { ClassId, OwnId } from '../src/minigames/stille/ships';
import { cut } from '../src/minigames/stille/funkzeile';
import { wheelHtml, wheelOf } from '../src/minigames/stille/rad';
import { FOC, SHOCK, armed, dist, secOf, Sim, type SEvent, type Unit } from '../src/minigames/stille/sim';

type Pol = (s: Sim, u: Unit) => void;
const one = (s: Sim, u: Unit): number | null => { const S = new Set(s.foes.filter((q) => armed(q) && dist(q, u) < 9500).map((q) => secOf(u, q.x, q.y))); return S.size === 1 ? [...S][0] : null; };
const P = {
  nichts: (): void => undefined, breit: ((s, u) => { if (u.man !== 'breit') s.manoeuvre([u], 'breit'); }) as Pol, heck: ((s, u) => { if (u.man !== 'heck') s.manoeuvre([u], 'heck'); u.energy = 'antrieb'; }) as Pol, nah: ((_s, u) => { u.dist = u.cls.pref * 0.45; }) as Pol, schild: ((_s, u) => { u.energy = 'schild'; }) as Pol, waffe: ((_s, u) => { u.energy = 'waffe'; }) as Pol,
  buendeln: ((s, u) => { const g = one(s, u); if (u.foc !== g && !u.over) s.bundle([u], (g ?? u.foc) as 0); }) as Pol, ausweichen: ((s, u) => { if (s.aimed(u)?.charge?.at) s.evade([u]); }) as Pol, schwer: ((s, u) => { if (s.canLoad(u)) s.load([u]); }) as Pol,
};
/** Kampf in freiem Raum, alle gefechtsbereit; amb: Gegner ahnungslos, sein Heck zeigt zu uns, wenn 'heck' */
function duel(own: OwnId[], foes: ClassId[], level: Level, seed: number, pol: Pol, amb: '' | 'front' | 'heck' = '', aim: Unit['aim'] = null): { win: boolean; own: number; foe: number; E: SEvent[] } {
  const base = missionOf('jagd'), s = new Sim({ ...base, setup(q) { q.H = 24000; q.deploy(-3200, 0, 0); foes.forEach((f, i) => { const k = q.add(f, 'heg', f, 2600, (i - (foes.length - 1) / 2) * 1800, { role: 'wache', ang: amb === 'heck' ? 0 : Math.PI, tag: 'ziel' }); if (!amb) { k.battle = true; k.ready = 1; k.shield.fill(k.shMax); } }); for (const u of q.own) { u.battle = true; u.ready = 1; u.shield.fill(u.shMax); } q.goals = [{ text: '', done: false }]; }, tick(q) { if (q.units.every((u) => u.side !== 'heg' || u.beaten)) q.end(true, 'x'); } }, level, seed, own), E: SEvent[] = [];
  s.regie.finds = []; for (const q of s.units) if (q.side === 'heg') s.learn(q, 4, 0); let n = 0; while (!s.outcome && s.t < 700) { if (n++ % 20 === 0) for (const u of s.own) { const T = s.get(u.target); if ((!T || T.beaten) && s.foes.length) { s.attack([u], [...s.foes].sort((a, b) => dist(a, u) - dist(b, u))[0].id); if (aim) u.aim = aim; } pol(s, u); } s.update(0.05); E.push(...s.events.splice(0)); }
  const O = s.units.filter((u) => u.side === 'own'), F = s.units.filter((u) => u.side === 'heg'), m = (L: Unit[]): number => L.reduce((a, u) => a + Math.max(0, u.hull) / u.hullMax, 0) / L.length; return { win: !!s.outcome?.win, own: m(O), foe: m(F), E };
}
/** Vorteil: eigener Rumpf minus gegnerischer, über mehrere Starts */
const edge = (own: OwnId[], foes: ClassId[], level: Level, pol: Pol, amb: '' | 'front' | 'heck' = '', aim: Unit['aim'] = null, n = 6): number => { const R = Array.from({ length: n }, (_, i) => 5 + 31 * i).map((k) => duel(own, foes, level, k, pol, amb, aim)); return R.reduce((a, r) => a + r.own - r.foe, 0) / R.length; };

describe('Stille Fahrt: Jeder Befehl hat seinen Moment', () => {
  it('Schild bündeln und Ausweichen halten gegen einen einzelnen starken Gegner länger durch', () => { const std = edge(['dragon', 'cobra'], ['fregatte'], 3, P.nichts); expect(edge(['dragon', 'cobra'], ['fregatte'], 3, P.buendeln)).toBeGreaterThan(std); expect(edge(['dragon', 'cobra'], ['fregatte'], 3, P.ausweichen)).toBeGreaterThan(std); });
  it('Ans Heck hängen schlägt den Zerstörer mit kleinen Schiffen, von vorn geht es schief', () => { const a = edge(['dragon', 'cobra'], ['zerstoerer'], 2, P.heck, 'heck'); expect(a).toBeGreaterThan(edge(['dragon', 'cobra'], ['zerstoerer'], 2, P.nichts, 'heck') + 0.3); });
  it('Breitseite schützt gegen mehrere kleine Schiffe am besten, gegen einen Zerstörer ist sie falsch', () => { const F: ClassId[] = ['korvette', 'korvette', 'korvette']; expect(edge(['klapperschlange'], F, 4, P.breit, '', null, 14)).toBeGreaterThan(edge(['klapperschlange'], F, 4, P.nichts, '', null, 14) + 0.02); expect(edge(['klapperschlange'], ['zerstoerer'], 3, P.breit)).toBeLessThan(edge(['klapperschlange'], ['zerstoerer'], 3, P.nichts)); });
  it('Nah heran lohnt sich gegen zwei Fregatten, nicht gegen den Zerstörer', () => { expect(edge(['klapperschlange'], ['fregatte', 'fregatte'], 3, P.nah)).toBeGreaterThan(edge(['klapperschlange'], ['fregatte', 'fregatte'], 3, P.nichts)); expect(edge(['klapperschlange'], ['zerstoerer'], 3, P.nah)).toBeLessThan(edge(['klapperschlange'], ['zerstoerer'], 3, P.nichts)); });
  it('Der erste Schlag auf ein ahnungsloses Schiff entscheidet: Schildgenerator aus, lange nicht kampfbereit', () => { expect(edge(['sturmfregatte'], ['fregatte'], 4, P.nichts, 'front', 'schild')).toBeGreaterThan(edge(['sturmfregatte'], ['fregatte'], 4, P.nichts) + 0.2); const r = duel(['sturmfregatte'], ['fregatte'], 3, 5, P.nichts, 'front', 'antrieb'), e = r.E.find((q) => q.t === 'ueberrascht'); expect(e).toMatchObject({ sys: 'antrieb' }); expect(SHOCK).toBeGreaterThan(10); });
  it('Salven sind angekündigt: laden, Ziel festlegen, feuern; ein Bugtreffer oder Torpedo bricht die Ladung ab', () => {
    const r = duel(['sturmfregatte', 'cobra'], ['fregatte', 'korvette'], 3, 5, P.nichts); expect(r.E.some((e) => e.t === 'laden')).toBe(true); expect(r.E.some((e) => e.t === 'salve')).toBe(true); expect([5, 36, 67, 98].some((k) => duel(['sturmfregatte', 'cobra'], ['fregatte', 'korvette'], 3, k, P.nichts, '', 'bug').E.some((e) => e.t === 'gestoert'))).toBe(true);
  });
  it('gebündelter Schild: eine Seite zehrt von allen, die anderen sind offen, leer bricht er zusammen und startet neu', () => {
    const s = new Sim(missionOf('jagd'), 3, 5, ['sturmfregatte']), u = s.own[0], hurt = (s as unknown as { hurt: (u: Unit, d: number, at: { x: number; y: number }, dir: number, by: number, aim: null, t: boolean) => void }).hurt.bind(s), hit = (a: number, d: number): void => hurt(u, d, { x: u.x + Math.cos(u.ang + a) * 300, y: u.y + Math.sin(u.ang + a) * 300 }, 0, -1, null, false); u.battle = true; u.ready = 1; u.shield.fill(u.shMax); s.bundle([u], 0); u.focT = 1; const h = u.hull; hit(0, 100); expect(u.hull).toBe(h); expect(u.shield[1]).toBeLessThan(u.shMax); expect(u.shield[1]).toBeCloseTo(u.shield[2]); hit(Math.PI / 2, 100); expect(u.hull).toBeLessThan(h);
    s.events.length = 0; for (let i = 0; i < 40 && u.foc != null; i++) hit(0, 100); expect(s.events.some((e) => e.t === 'kollaps')).toBe(true); expect(u.over).toBe(FOC.over); expect(Math.max(...u.shield)).toBe(0); s.bundle([u], 1); expect(u.foc).toBe(null);
  });
});

describe('Stille Fahrt: Sicht und Fundstellen', () => {
  it('Schatten: Mond hält alles auf, Felder und Wolken verkürzen die Reichweite nur dahinter', () => { const s = new Sim(missionOf('jagd'), 2, 5, ['cobra']); s.zones = []; s.t = 1; const o = { x: 0, y: 0 }; expect(s.mean(o, 6000)).toBeCloseTo(6000); s.zone('mond', 4000, 0, 1000); s.zone('feld', 0, 3000, 1000); s.t = 2; expect(s.ray(o, 0, 6000)).toBeCloseTo(3000, 0); expect(s.way(o, { x: 6000, y: 0 })).toBe(Infinity); expect(s.ray(o, Math.PI, 6000)).toBe(6000); expect(s.ray(o, Math.PI / 2, 6000)).toBeCloseTo(4000, 0); expect(s.way(o, { x: 0, y: 5000 })).toBeCloseTo(7000, 0); expect(s.area(o, 6000, 90).length).toBe(90); });
  it('Fundstellen: jede Art lässt sich bergen oder nutzen, die Falle lockt nur dorthin', () => {
    const got = new Set<string>(); for (let seed = 1; seed < 40 && got.size < 5; seed++) {
      const s = new Sim(missionOf('jagd'), 2, seed, ['sturmfregatte']), f = s.regie.finds[0], u = s.own[0]; if (!f || got.has(f.kind)) continue; got.add(f.kind); const q = s.get(f.id)!; for (const k of s.units) if (k.side === 'heg') { k.mute = false; } s.learn(q, 1, 900); u.x = q.x + 900; u.y = q.y; u.lever = 0; const before = { t: u.torps, p: s.probesLeft, i: s.regie.intel.size, c: u.cls.crews }; s.regie.quiet = -99;
      for (let i = 0; i < 60 && !s.question && f.state === 'offen'; i++) s.update(0.05); if (f.kind === 'falle') { expect(f.state).toBe('fertig'); expect(s.alarms).toBe(0); continue; } expect(s.question, f.kind).not.toBe(null); s.answer(0); for (let i = 0; i < 1200 && f.state === 'arbeit'; i++) { u.x = q.x + 900; u.y = q.y; s.update(0.05); if (s.question) s.answer(1); } expect(f.state, f.kind).toBe('fertig');
      if (f.kind === 'wrack') expect(u.torps).toBe(before.t + 2); if (f.kind === 'vorrat') expect(s.probesLeft).toBe(before.p + 2); if (f.kind === 'boot') expect(u.cls.crews).toBeGreaterThan(before.c); if (f.kind === 'relais') expect(s.regie.intel.size).toBeGreaterThanOrEqual(before.i);
    } expect(got.size).toBe(5);
  });
  it('Ruhe dauert nicht lange: Wer nur wartet, erlebt höchstens alle anderthalb Minuten eine Pause ohne Ereignis', () => { for (const seed of [3, 9]) { const s = new Sim(missionOf('versorger'), 2, seed, ['cobra']); let last = 0, max = 0; for (let i = 0; i < 9000 && !s.outcome; i++) { if (s.question) s.answer(1); s.update(0.05); if (s.events.length) { max = Math.max(max, s.t - last); last = s.t; } s.events.length = 0; } expect(max).toBeLessThan(90); } });
});

describe('Stille Fahrt: Bedienung', () => {
  it('Auswahlrad: jedes System hat in jeder Lage höchstens sieben Felder, vollständige Texte und nur gültige Befehle', () => {
    const T = ['fahrt', 'haltung', 'waffen', 'ziel', 'technik', 'schild', 'trupp', 'signal'] as const, C = /^(lever:[0-3]|brake|route|evade|man:(kurs|bug|breit|heck|ab)|dist:\d+|fire:[01]|use:(bug|tur)|torp|heavy|tab:\w+|attack|cease|aim:\w*|en:\w+|bundle:[0-3]?|focus:\w+|scan|sonde|koeder)$/;
    for (const squad of [['dragon'], ['klapperschlange', 'cobra', 'dragon']] as OwnId[][]) for (const krieg of [false, true]) { const s = new Sim(missionOf('jagd'), 2, 5, squad), F = s.foes.find((q) => armed(q))!; if (krieg) { s.learn(F, 4, 0); s.attack(s.own, F.id); s.own[0].sys.antrieb!.out = true; s.own[0].fires = 2; } for (const t of T) { const w = wheelOf(t, s, s.own, krieg ? F.id : null, null), h = wheelHtml(w, w.outer[0].cmd); expect(w.outer.length, t).toBeLessThan(8); expect(w.inner.length, t).toBeLessThan(5); for (const o of [...w.outer, ...w.inner]) expect(o.cmd, t).toMatch(C); expect(h).not.toMatch(/undefined|NaN|null/); } }
  });
  it('Funk kommt in kurzen Stücken, ohne dass Text verloren geht', () => { for (const t of ['Ja.', '„Hier Wachboot Eichstrich. Wir fahren die Runde noch einmal, der Kapitän hat sich verzählt.“ Die Kontrollpunkte haben sie gleich mitgeschickt. Die Strecke ist auf der Karte.', 'Die Sonne wirft einen Sturm aus. In zehn Sekunden sind alle Empfänger gestört: 45 Sekunden lang bemerkt uns kaum jemand, aber wir sehen selbst auch weniger. Gute Zeit für volle Fahrt.']) { const L = cut(t); expect(L.join(' ').replace(/\s+/g, ' ')).toBe(t); expect(Math.max(...L.map((q) => q.length))).toBeLessThan(110); } });
});
