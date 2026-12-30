// Neue Spiele: Handelsposten bekommen nichts aus dem Nichts. Energie kommt aus Sonnenwerken, Rohstoffe aus Feldern oder vom Nachbarn.
import { verbrauch } from '../src/engine/verbrauch';
import { describe, expect, it } from 'vitest';
import { NPC_MAP, SECTORS, SECTOR_MAP } from '../src/data/sectors';
import { WARES } from '../src/data/wares';
import { TRICKLE, abfluss, manufactured, marketEvent, stepMarkets } from '../src/engine/economy';
import { stepNachschub, zulauf } from '../src/engine/nachschub';
import { stepNpcs } from '../src/engine/npc';
import { initNpcEconomy, stepNpcEconomy } from '../src/engine/npcEconomy';
import { setFlugplan } from '../src/engine/actions';
import { ortZiel, quellen } from '../src/engine/fahrt';
import { step } from '../src/engine/sim';
import { deserialize, newGame, newShip, serialize } from '../src/engine/state';
import { zuliefererRabatt } from '../src/engine/trading';
import type { GameState } from '../src/engine/types';

const neu = (): GameState => newGame(7, 'zhin');
const lauf = (s: GameState, sek: number, dt = 5): void => { for (let t = 0; t < sek; t += dt) { s.time += dt; stepNpcs(s, dt); stepNpcEconomy(s, dt); stepMarkets(s, dt); } };

describe('Nachschub der Handelsposten', () => {
  it('neue Spiele: Lager wachsen ohne Lieferung nie von selbst', () => {
    const s = neu();
    for (const sec of SECTORS) for (const m of Object.values(s.markets[sec.id])) m.stock = m.cap * 0.05;
    const vor = JSON.stringify(s.markets);
    for (let t = 0; t < 3600; t += 10) stepMarkets(s, 10);
    const alt = JSON.parse(vor) as GameState['markets'];
    for (const key in s.markets) for (const id in s.markets[key]) {
      if (TRICKLE[id]) continue;
      expect(s.markets[key][id].stock, `${key} ${id}`).toBeLessThanOrEqual(alt[key][id].stock + 1e-6);
    }
  });

  it('Notreserve: Claytronik kommt nur, wenn sie nirgends mehr hergestellt wird', () => {
    const s = neu(), m = s.markets.zhin.claytronics;
    for (const e of Object.values(s.npcEco!)) e.util = {};
    m.stock = 0;
    for (let t = 0; t < 6 * 3600; t += 60) stepMarkets(s, 60);
    expect(m.stock).toBeGreaterThan(1);
    expect(m.stock).toBeLessThanOrEqual(TRICKLE.claytronics.upTo);
    m.stock = 0;
    s.npcEco!['cascade-elektronik'].util.claytronics = 0.2;
    for (let t = 0; t < 6 * 3600; t += 60) stepMarkets(s, 60);
    expect(m.stock).toBe(0);
  });

  it('alte Spielstände behalten ihren großzügigen Handelsposten', () => {
    const s = newGame(7), m = s.markets.zhin.energycells;
    delete s.start;
    m.stock = 0;
    for (let t = 0; t < 3600; t += 10) { stepMarkets(s, 10); stepNachschub(s, 10); }
    expect(m.stock).toBeGreaterThan(m.cap * 0.05);
    expect(s.nachschub).toBeUndefined();
  });

  it('Sonnenwerke füllen den Handelsposten mit Energie, mehr Sonne gibt mehr', () => {
    const s = neu(), m = s.markets.zhin.energycells;
    m.stock = 0;
    lauf(s, 4 * 3600);
    expect(m.stock).toBeGreaterThan(3000);
    const werk = (k: string): number => { const e = s.npcEco![k]; return (e.sun ?? 0) / SECTOR_MAP[NPC_MAP[k].sector].sunlight; };
    for (const k of ['zhin-sonne', 'rhy-sonne', 'zyarth-sonne']) expect(werk(k), k).toBe(1);
  }, 30000);

  it('Miner holen Rohstoffe aus dem Feld im Sektor, ohne Feld gibt der Nachbar etwas ab', () => {
    const s = neu();
    s.npcs = [];
    const erz = SECTORS.find((x) => x.fields.some((f) => f.ware === 'ore' && !f.legacy))!;
    for (const m of Object.values(s.markets[erz.id])) m.stock = m.cap;
    s.markets[erz.id].ore.stock = 0;
    for (let t = 0; t <= 600; t += 5) stepNachschub(s, 5);
    const flug = s.npcs.find((n) => n.home?.startsWith(`post:${erz.id}:`) && n.ware === 'ore')!; // je Feld ein eigener Miner
    expect(flug).toMatchObject({ kind: 'haul', ware: 'ore', sector: erz.id, station: erz.id });
    expect(flug.amount * WARES.ore.volume).toBeLessThanOrEqual(20_000);
    // Ohne Feld: aus dem Lager des Nachbarn, genau die Menge
    const paar = SECTORS.flatMap((a) => Object.keys(s.markets[a.id]).filter((w) => WARES[w].mined && !a.fields.some((f) => f.ware === w)).flatMap((w) => a.links.filter((l) => s.markets[l]?.[w]).map((l) => [a.id, l, w])))[0];
    const [hier, dort, ware] = paar;
    for (const k of Object.keys(s.markets)) if (SECTOR_MAP[k]) for (const m of Object.values(s.markets[k])) m.stock = m.cap;
    s.npcs = []; s.nachschub = {};
    s.markets[hier][ware].stock = 0;
    const summe = (): number => SECTORS.reduce((n, x) => n + (s.markets[x.id][ware]?.stock ?? 0), 0), vor = summe();
    for (let t = 0; t <= 600; t += 5) stepNachschub(s, 5);
    const f2 = s.npcs.find((n) => n.home === 'post:' + hier && n.ware === ware)!;
    expect(f2, `${hier} aus ${dort}: ${ware}`).toBeTruthy();
    expect(summe()).toBeCloseTo(vor - f2.amount, 3);
  });

  it('Ereignisse legen nichts ins Lager', () => {
    const s = neu();
    for (const k in s.markets) for (const m of Object.values(s.markets[k])) m.stock = m.cap * 0.3;
    const summe = (): number => Object.values(s.markets).reduce((n, x) => n + Object.values(x).reduce((a, m) => a + m.stock, 0), 0);
    for (let i = 0; i < 200; i++) { const vor = summe(); marketEvent(s); expect(summe()).toBeLessThanOrEqual(vor + 1e-6); }
  });

  it('Abfluss und Zulauf: Fabrikwaren verbrauchen die Bewohner, Energie kommt nur mit Sonnenwerk schnell nach', () => {
    const s = neu();
    for (const id of Object.keys(s.markets.zhin)) {
      const m = s.markets.zhin[id];
      // Ein volles Lager reicht mehrere Stunden, aber nicht ewig
      if (manufactured(id)) { expect(m.cap / verbrauch(s, 'zhin', id)).toBeGreaterThan(5); expect(m.cap / verbrauch(s, 'zhin', id)).toBeLessThan(700); }
      else { const a = abfluss('zhin', id, m); expect(a.sek).toBeGreaterThan(3600); expect(a.rest).toBeLessThan(m.cap); }
    }
    expect(zulauf(s, 'zhin', 'energycells')).toBeGreaterThan(zulauf(s, 'cascade', 'energycells') * 2);
  });

  it('steht die eigene Station schon auf dem Platz des Sonnenwerks, weicht das Werk aus', () => {
    const platz = { x: NPC_MAP['zhin-sonne'].x, z: NPC_MAP['zhin-sonne'].z };
    const s = newGame(7);
    delete s.npcEco!['zhin-sonne'];
    delete s.markets['zhin-sonne'];
    s.stations.push({ ...structuredClone(s.stations[0]), id: 'st-weg', sector: 'zhin', x: platz.x + 3, z: platz.z });
    const t = deserialize(serialize(s));
    expect(t.npcEco!['zhin-sonne']).toBeTruthy();
    expect(t.markets['zhin-sonne']?.energycells).toBeTruthy();
    expect(Math.hypot(NPC_MAP['zhin-sonne'].x - platz.x, NPC_MAP['zhin-sonne'].z - platz.z)).toBeGreaterThan(35);
    // Ein anderer Spielstand ohne Station dort: wieder am alten Platz
    initNpcEconomy(neu());
    expect(NPC_MAP['zhin-sonne']).toMatchObject(platz);
  });
});

describe('Zulieferer', () => {
  it('wer eine Fabrik oft beliefert, kauft dort billiger: im Flugplan und an der Kasse', () => {
    const s = neu(), ich = newShip(s, 'tuatara', s.stations[0], { sector: 'zhin', x: 0, z: 0 });
    ich.home = '';
    s.ships = [ich]; s.credits = 1e6;
    const m = s.markets['zhin-huette'].hullparts;
    m.stock = m.cap * 0.9;
    const preis = (): number => quellen(s, ich, 'hullparts').find((q) => q.ort === 'zhin-huette')!.preis, vorher = preis();
    expect(zuliefererRabatt(s, 'zhin-huette')).toBe(0);
    (s.relations ??= {})['zhin-huette'] = { pts: 12, t: s.time };
    expect(zuliefererRabatt(s, 'zhin-huette')).toBeCloseTo(0.1);
    // Handelsposten stellen nichts her und geben deshalb keinen Rabatt
    s.relations.zhin = { pts: 12, t: s.time };
    expect(zuliefererRabatt(s, 'zhin')).toBe(0);
    expect(preis()).toBeCloseTo(vorher * 0.9, 3);
    expect(setFlugplan(s, ich.id, { ware: 'hullparts', von: ortZiel('zhin-huette'), nach: [ortZiel('zhin-werft')], oft: true, pct: 1, low: 'pause' }).ok).toBe(true);
    for (let t = 0; t < 3600 && !s.ledger?.some((l) => l.text.startsWith('Zuliefererrabatt')); t += 5) step(s, 5);
    expect(s.totals.bought, ich.status).toBeGreaterThan(0);
    expect(s.ledger?.some((l) => l.text.startsWith('Zuliefererrabatt') && l.amount > 0)).toBe(true);
  }, 30000);
});
