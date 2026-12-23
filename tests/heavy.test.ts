import { describe, expect, it } from 'vitest';
import { newGame, newShip, serialize, deserialize } from '../src/engine/state';
import { SHIP_CLASSES, SHIP_MAP } from '../src/data/ships';
import { setCombatOrder } from '../src/engine/combat';
import { stepShip } from '../src/engine/fleet';
import { INCIDENT_CHAPTER, pauseIncidents } from '../src/engine/incidents';
import { hostileState, stepHostiles, type Hostile } from '../src/engine/hostiles';
import { fightersAt, repairAtHome, stepBattles, wrecksOf } from '../src/engine/battle';
import { catchUp } from '../src/engine/sim';
import { SURVEY, bigDoing, bigs, bindWings, duelWorld, freeFire, heavyState, payOff, ransomOf, spawnBig, stepBigSpawn, takeTale, talePick, taleState, bountyOf } from '../src/engine/heavy';
import { TALE_NAME, tale, type TaleCtx, type TaleId } from '../src/data/tales';
import { NO_PAST } from '../src/minigames/duelMemory';
import type { DuelReport } from '../src/minigames/duelWorld';
import type { FoeId } from '../src/minigames/duelFoe';
import type { GameState, Ship } from '../src/engine/types';

function setup(cls = 'dragon'): { s: GameState; me: Ship } {
  const s = newGame(41, 'trading');
  s.story.index = INCIDENT_CHAPTER; s.credits = 1e6; pauseIncidents(s);
  hostileState(s).next = Number.MAX_SAFE_INTEGER; heavyState(s).next = Number.MAX_SAFE_INTEGER;
  const me = newShip(s, cls, s.stations[0]); s.ships.push(me);
  return { s, me };
}
function run(s: GameState, seconds: number, ships: Ship[] = [], dt = 1): void {
  for (let t = 0; t < seconds; t += dt) { s.time += dt; for (const f of ships) stepShip(s, f, dt); stepHostiles(s, dt); stepBattles(s, dt); }
}
/** hinfliegen lassen, bis das Schiff in Schussweite ist */
function meet(s: GameState, h: Hostile, ...ships: Ship[]): void {
  for (const f of ships) expect(setCombatOrder(s, f.id, { kind: 'attack', hostile: h.id }).ok).toBe(true);
  run(s, 400, ships);
  expect(fightersAt(s, h).length).toBe(ships.length);
}
const report = (o: Partial<DuelReport>): DuelReport => ({ how: 'zerstoert', hull: 0.6, through: false, foe: { hull: 0, scars: [], torps: 3 }, deal: null, captain: null, ally: null, paid: null, past: JSON.parse(JSON.stringify(NO_PAST)), wings: 0, ...o });

describe('Großschiffe auf der Karte', () => {
  it('Letzte Rate: kassiert am Tor Zoll, die Zollkasse kommt nach dem Sieg zurück', () => {
    const { s, me } = setup();
    const h = spawnBig(s, 'rate', 'zhin')!;
    run(s, 400); expect(h.phase).toBe('attack');
    const t = s.ships.find((q) => SHIP_MAP[q.cls].role === 'trader')!;
    t.cargo = { ware: 'hullparts', amount: 200 }; t.x = h.x + 5; t.z = h.z; t.path = [{ sector: 'zhin', x: 0, z: 0 }];
    const c0 = s.credits; run(s, 10);
    const toll = h.big!.took; expect(toll).toBeGreaterThan(400); expect(s.credits).toBe(c0 - toll);
    run(s, 60); expect(h.big!.took).toBe(toll); // je Schiff nur einmal
    meet(s, h, me);
    const c1 = s.credits, lines = duelWorld(s, h, me).done(report({ deal: 'prise', how: 'aufgebracht', captain: 'funk' }));
    expect(s.credits).toBe(c1 + toll + 30_000);
    expect(lines.some(([a]) => a === 'Zollkasse')).toBe(true);
    const p = s.ships.find((q) => q.prize)!;
    expect(p.name).toBe('Bezahlt'); expect(p.prize!.captain).toBe('funk'); expect(p.hp).toBeCloseTo(0.45); expect(me.hp).toBeCloseTo(0.6);
    expect(bigs(s).length).toBe(0);
    // Spielstand mit Beuteschiff übersteht Speichern und Laden
    const b = deserialize(serialize(s)); expect(b.ships.find((q) => q.prize)?.cls).toBe('beute_rate'); expect(b.heavy!.won).toBe(1);
  });
  it('Kantor nimmt Ablöse und bleibt danach weg', () => {
    const { s } = setup(); const h = spawnBig(s, 'rate', 'zhin')!; run(s, 300);
    const c = s.credits, n = ransomOf(h); expect(payOff(s, h.id).ok).toBe(true); expect(s.credits).toBe(c - n);
    run(s, 600); expect(bigs(s).length).toBe(0); expect(heavyState(s).away.rate!).toBeGreaterThan(s.time);
  });
  it('Wachen greifen ein Großschiff nicht von selbst an, und ohne Freigabe fällt kein Schuss', () => {
    const { s, me } = setup(); const h = spawnBig(s, 'richtmass', 'zhin')!;
    run(s, 900, [me]); expect(h.phase).toBe('attack'); expect(me.engage).toBeUndefined(); expect(h.fighting).toBeFalsy();
    meet(s, h, me); expect(h.big!.met).toBe(true); expect(me.hp ?? 1).toBe(1); expect(h.hp ?? h.power).toBe(h.power);
    expect(freeFire(s, h.id).ok).toBe(true); run(s, 6, [me]); expect(h.fighting).toBe(true); expect(h.hp!).toBeLessThan(h.power); expect(me.hp!).toBeLessThan(1);
  });
  it('Richtmaß: ungestört vermisst sie die Station, flieht und ruft die Senkblei', () => {
    const { s } = setup(); const h = spawnBig(s, 'richtmass', 'zhin')!;
    run(s, 400, [], 2); expect(bigDoing(s, h)).toMatch(/vermisst Station Alpha/);
    run(s, SURVEY, [], 2); expect(h.big!.run).toBe(true);
    run(s, 600, [], 2); expect(bigs(s).length).toBe(0);
    const v = heavyState(s); expect(v.due?.station).toBe(s.stations[0].id);
    s.time = v.due!.at + 1; run(s, 2); expect(bigs(s)[0].big!.id).toBe('senkblei'); expect(v.due).toBeUndefined();
  });
  it('Richtmaß auf der Flucht: Kampf vor dem Sprungtor, wer sie vertreibt, bevor sie fertig ist, hat Ruhe', () => {
    const { s, me } = setup(); const h = spawnBig(s, 'richtmass', 'zhin')!;
    meet(s, h, me); h.big!.run = true; expect(duelWorld(s, h, me).setup.scene).toBe('tor');
    h.big!.run = false; h.big!.work = 0.4; const W = duelWorld(s, h, me); expect(W.setup.scene).toBe('offen');
    W.done(report({ how: 'entkommen', foe: { hull: 0.4, scars: [], torps: 1 } })); expect(heavyState(s).due).toBeUndefined(); expect(bigs(s).length).toBe(0);
  });
  it('Senkblei beschlagnahmt Ware und gibt sie nach der Niederlage zurück', () => {
    const { s, me } = setup(); const st = s.stations[0]; st.inventory = { energycells: 3000 };
    const h = spawnBig(s, 'senkblei', 'zhin')!; expect(h.big!.level).toBeGreaterThanOrEqual(2);
    run(s, 1200, [], 2); const gone = h.big!.goods.energycells; expect(gone).toBeGreaterThan(200); expect(st.inventory.energycells).toBe(3000 - gone);
    meet(s, h, me); duelWorld(s, h, me).done(report({ how: 'zerstoert' }));
    expect(st.inventory.energycells).toBe(3000); expect(wrecksOf(s)[0].scrap).toBe(2600);
  });
  it('Xenon P trifft Frachter: kleine verlieren Ladung und Hülle, große bleiben liegen', () => {
    const { s } = setup(); const t = s.ships.find((q) => SHIP_MAP[q.cls].role === 'trader')!; t.cargo = { ware: 'energycells', amount: 1000 };
    const L = newShip(s, 'buffalo', s.stations[0]); s.ships.push(L); s.ships = s.ships.filter((q) => q === t || q === L);
    spawnBig(s, 'xenon', 'zhin'); run(s, 2400);
    expect(t.cargo!.amount).toBeLessThan(500); expect(t.hp).toBeCloseTo(0.35); expect(L.disabled).toBe(true);
  });
  it('Kha’ak leeren das Feld', () => {
    const { s } = setup(); const m = newShip(s, 'tuatara_min', s.stations[0]); m.miningField = 'x'; s.ships.push(m);
    expect(spawnBig(s, 'khaak', 'zhin')).toBeNull(); // Feld gibt es nicht: kein Ziel
    const f = 'zhin-ore'; const at = { x: 10, z: 10, field: f }; s.fieldStock = { [f]: 1 };
    spawnBig(s, 'khaak', 'zhin', { at }); run(s, 1800); expect(s.fieldStock[f]).toBeLessThan(0.75);
  });
  it('Niederlage: die Dragon wird zum Wrack, der Gegner behält seine Schäden; Abdrehen rettet das Schiff', () => {
    const { s, me } = setup(); const h = spawnBig(s, 'rate', 'zhin')!; meet(s, h, me);
    duelWorld(s, h, me).done(report({ how: 'abgebrochen', hull: 0.3, foe: { hull: 0.5, scars: ['bug'], torps: 2 } }));
    expect(s.ships.includes(me)).toBe(true); expect(me.hp).toBeCloseTo(0.3); expect(me.combat!.kind).toBe('guard'); expect(h.hp).toBeCloseTo(h.power * 0.5);
    me.hp = 1; me.repair = false; meet(s, h, me); const W = duelWorld(s, h, me); expect(W.setup.foeHull!).toBeLessThan(0.7); expect(W.setup.foeScars).toEqual(['bug']);
    W.done(report({ how: 'verloren', hull: 0, foe: { hull: 0.4, scars: [], torps: 0 } }));
    expect(s.ships.includes(me)).toBe(false); expect(wrecksOf(s).length).toBe(1); expect(bigs(s).length).toBe(1);
  });
  it('Beuteschiff fliegt mit, weitere Kampfschiffe binden Begleiter', () => {
    const { s, me } = setup(); const h = spawnBig(s, 'richtmass', 'zhin', { level: 4 })!;
    const p = newShip(s, 'beute_rate', s.stations[0]); p.name = 'Bezahlt'; p.prize = { id: 'rate', captain: 'maschine', xp: 2 }; const m = newShip(s, 'mamba', s.stations[0]); s.ships.push(p, m);
    meet(s, h, me, p, m); const W = duelWorld(s, h, me);
    expect(W.ally).toEqual({ id: 'rate', hull: 1, xp: 2 }); expect(W.captain).toBe('maschine'); expect(W.setup.wing).toBe(h.big!.wing[0] - 1); expect(W.note).toMatch(/bindet einen Begleiter/);
    W.done(report({ how: 'aufgebracht', deal: 'teil', ally: { hull: 0, lost: true } })); expect(s.ships.includes(p)).toBe(false);
    expect(bindWings([4, 2, 1], [m, me])).toEqual({ left: [3, 2, 0], bound: 2 });
  });
  it('Ausschlachten bringt Bauteile in die eigene Werft, ohne Werft bleibt ein Wrack', () => {
    const { s, me } = setup(); const st = s.stations[0], h = spawnBig(s, 'richtmass', 'zhin')!; meet(s, h, me);
    expect(duelWorld(s, h, me).done(report({ how: 'aufgebracht', deal: 'teil' })).find(([a]) => a === 'Ausgeschlachtet')![1]).toMatch(/Ohne eigene Werft/); expect(wrecksOf(s).length).toBe(1);
    st.modules.push({ uid: 999, def: 'yard_m', t: 0, running: false, stall: '', util: 0 }); me.hp = 1; me.repair = false; const h2 = spawnBig(s, 'richtmass', 'zhin')!; meet(s, h2, me); const n0 = st.inventory.hullparts ?? 0;
    duelWorld(s, h2, me).done(report({ how: 'aufgebracht', deal: 'teil' })); expect(st.inventory.hullparts ?? 0).toBeGreaterThan(n0);
  });
  it('Auftauchen: erst ab Kapitel 5, Hegemonie erst mit eigener Werft, immer nur eines', () => {
    const { s } = setup(); const v = heavyState(s), seen = new Set<FoeId>();
    const go = (n: number) => { for (let i = 0; i < n; i++) { hostileState(s).list = []; s.time += 6 * 3600; v.next = s.time; stepBigSpawn(s); for (const h of bigs(s)) seen.add(h.big!.id); stepBigSpawn(s); expect(bigs(s).length).toBeLessThanOrEqual(1); } };
    const extra = newShip(s, 'tuatara', s.stations[0]); s.ships.push(extra);
    s.story.index = 1; go(5); expect(seen.size).toBe(0);
    s.story.index = INCIDENT_CHAPTER; go(40); expect(seen.has('rate')).toBe(true); expect(seen.has('xenon')).toBe(true); expect(seen.has('richtmass')).toBe(false);
    s.story.index = 99; go(40); expect(seen.has('richtmass')).toBe(true); expect(seen.has('senkblei')).toBe(false);
  });
  it('Abwesenheit: ein Großschiff ruht, seine Frist verschiebt sich', () => {
    const { s } = setup(); const h = spawnBig(s, 'senkblei', 'zhin')!, st = s.stations[0]; run(s, 600, [], 2); st.modules = []; st.inventory = { hullparts: 1000 }; const until = h.until;
    catchUp(s, 5 * 3600); expect(bigs(s)[0]).toBe(h); expect(h.until).toBe(until + 5 * 3600); expect(h.big!.hits).toBe(0);
  });
  it('Erzählung: jeder Teil läuft einmal, zur richtigen Zeit', () => {
    const { s } = setup(); const h = spawnBig(s, 'richtmass', 'zhin')!; run(s, 400, [], 2);
    expect(takeTale(s)!.id).toBe('messung'); expect(takeTale(s)).toBeNull();
    h.big!.work = 1; run(s, 700, [], 2); expect(bigs(s).length).toBe(0); expect(takeTale(s)!.id).toBe('gemessen');
    const n = s.ships.length; expect(talePick(s, 'gemessen', 'mambas')).toMatch(/Zhin 1/); expect(s.ships.length).toBe(n + 2); expect(talePick(s, 'gemessen', 'mambas')).toBe(''); expect(s.ships.length).toBe(n + 2);
    s.time = heavyState(s).due!.at + 1; run(s, 600, [], 2); expect(takeTale(s)!.id).toBe('depot');
    hostileState(s).list = []; const h2 = spawnBig(s, 'richtmass', 'zhin')!; run(s, 400, [], 2); expect(h2.phase).toBe('attack'); expect(takeTale(s)).toBeNull();
  });
  it('Wahl in der Szene wirkt: Kopfgeld, Tempo, Schildgenerator, Beschlagnahme, Nachspiel', () => {
    const go = (pick: string) => { const { s, me } = setup(); const h = spawnBig(s, 'richtmass', 'zhin')!; run(s, 400, [], 2); takeTale(s); talePick(s, 'messung', pick); return { s, me, h }; };
    expect(bountyOf(go('anruf').h)).toBe(135_000);
    const b = go('blenden'), w = b.h.big!.work; run(b.s, 600, [], 2); expect(b.h.big!.work - w).toBeCloseTo(600 / SURVEY / 2, 2); expect(b.h.big!.wing[0]).toBe(2);
    const m = go('mitschreiben'); meet(m.s, m.h, m.me); expect(duelWorld(m.s, m.h, m.me).setup.foeScars).toEqual(['schild']);
    duelWorld(m.s, m.h, m.me).done(report({ how: 'zerstoert' })); expect(takeTale(m.s)!.id).toBe('aufgehalten'); expect(heavyState(m.s).due).toBeUndefined();
    talePick(m.s, 'aufgehalten', 'antworten'); expect(heavyState(m.s).due!.at).toBeGreaterThan(m.s.time + 7 * 3600);
    const q = setup(); taleState(q.s).picks.gemessen = 'schweissen'; q.s.stations[0].inventory = { energycells: 10000 }; spawnBig(q.s, 'senkblei', 'zhin'); run(q.s, 700, [], 2); expect(bigs(q.s)[0].big!.goods.energycells).toBe(400);
  });
  it('Texte: jeder Teil lässt sich mit und ohne Schiff auf der Karte bauen, jede Wahl hat eine Folge', () => {
    const c: TaleCtx = { station: 'Station Alpha', sector: 'Familie Zhin', clock: 'Tag 3 · 14:06', mods: 4, funk: 'Nilai Rhy', work: 0.4, plan: [] };
    for (const id of Object.keys(TALE_NAME) as TaleId[]) for (const q of [c, { ...c, mods: 31, foe: { sector: 'zhin', x: 1, z: 2 }, home: { sector: 'zhin', x: 5, z: 5 } }]) {
      const sc = tale(id, q); expect(sc.steps.length).toBeGreaterThan(3); expect(JSON.stringify(sc)).not.toMatch(/undefined|NaN/);
      for (const st of sc.steps) if (st.kind === 'choice') for (const o of st.options) { const { s } = setup(); if (id === 'messung') spawnBig(s, 'richtmass', 'zhin'); expect(talePick(s, id, o.id!)).not.toBe(''); expect(o.hint).toBeTruthy(); }
    }
  });
  it('Waran ist zu bauen, Beuteschiffe nicht; ein Beuteschiff wird zu Hause repariert', () => {
    expect(SHIP_CLASSES.some((c) => c.id === 'sturmfregatte')).toBe(true); expect(SHIP_CLASSES.some((c) => c.id.startsWith('beute_'))).toBe(false);
    const { s } = setup(); const st = s.stations[0], p = newShip(s, 'beute_richtmass', st); p.hp = 0.45; s.ships.push(p); st.inventory.hullparts = 5000;
    expect(repairAtHome(s, p, 60)).toBe(true); expect(p.hp!).toBeGreaterThan(0.45);
  });
});
