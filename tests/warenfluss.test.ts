// Der Kreislauf hinter dem Handel: Werften bauen aus Teilen echte Schiffe, Streifen verlieren sie wieder, Leute verbrauchen Waren.
import { describe, expect, it } from 'vitest';
import { NPC_STATIONS, SECTORS, gatesOf, marketInfo } from '../src/data/sectors';
import { SHIP_MAP } from '../src/data/ships';
import { WARES } from '../src/data/wares';
import { flottePlatz, sollStark, starteRaid, streifeIn, streifen, streifeStark } from '../src/engine/flotten';
import { step } from '../src/engine/sim';
import { deserialize, newGame, serialize } from '../src/engine/state';
import type { GameState } from '../src/engine/types';
import { beitrag, fortschritt, werft } from '../src/engine/werften';
import { vorhaben } from '../src/engine/vorhaben';
import { outputRate } from '../src/engine/npcEconomy';
import { leute, verbrauch } from '../src/engine/verbrauch';

const lauf = (s: GameState, std: number): void => { for (let i = 0; i < std * 12; i++) step(s, 300); };

describe('Warenfluss', () => {
  it('Werft: ohne Pflichtteile steht der Bau, mit deinen Teilen wird das Schiff fertig und fliegt', () => {
    const s = newGame(5, 'trading'), key = 'zhin-werft', w = werft(s, key), m = s.markets[key];
    // eine Lücke in der Streife, damit die Werft etwas zu bauen hat
    streifeIn(s, 'zhin')!.ships.splice(0, 2);
    expect(flottePlatz(s, 'zhin')).toBeGreaterThan(0);
    const leer = (): void => { for (const id of Object.keys(m)) m[id].stock = 0; };
    for (let i = 0; i < 60 && !w.bau; i++) step(s, 60);
    expect(w.bau).toBeTruthy();
    const nr = w.bau!.nr;
    for (let i = 0; i < 90; i++) { leer(); step(s, 60); }
    expect(w.bau?.nr, 'ohne Teile darf nichts vom Stapel laufen').toBe(nr);
    const vorher = fortschritt(w.bau!);
    for (const [id, n] of Object.entries(w.bau!.need)) { m[id].stock = Math.min(m[id].cap, n); beitrag(s, key, id, n); }
    let ab = -1;
    const cls = w.bau!.cls;
    for (let i = 0; i < 240 && ab < 0; i++) {
      if (w.bau?.nr === nr) for (const [id, n] of Object.entries(w.bau.need)) m[id].stock = Math.max(m[id].stock, n);
      step(s, 30);
      if (w.bau?.nr !== nr) ab = i;
    }
    expect(vorher).toBeLessThan(1);
    expect(ab, 'mit allen Teilen läuft das Schiff vom Stapel').toBeGreaterThan(0);
    const dein = streifen(s).flatMap((q) => q.ships).find((x) => x.dein);
    expect(dein?.cls).toBe(cls);
  }, 60000);

  it('Streife vertreibt eine Rotte und verliert dabei Kraft; ohne Streife wird die Station geplündert', () => {
    const s = newGame(6, 'trading');
    lauf(s, 1);
    const q = streifeIn(s, 'zhin')!, vorher = streifeStark(q);
    expect(vorher).toBeLessThanOrEqual(sollStark('zhin') + 0.01);
    const h = starteRaid(s, 'zhin', 0.5);
    let weg = false;
    for (let i = 0; i < 200 && !weg; i++) { step(s, 30); weg = !s.hostiles!.list.includes(h); }
    expect(weg).toBe(true);
    const t = newGame(6, 'trading');
    lauf(t, 1);
    t.streifen = t.streifen!.filter((x) => x.fuer !== 'zhin');
    const r = starteRaid(t, 'zhin', 1), key = r.raid!.key, summe = (): number => Object.entries(t.markets[key]).reduce((a, [id, m]) => a + m.stock * WARES[id].price.avg, 0);
    const davor = summe();
    for (let i = 0; i < 120 && t.hostiles!.list.includes(r); i++) { t.streifen = t.streifen!.filter((x) => x.fuer !== 'zhin'); step(t, 30); }
    expect(summe()).toBeLessThan(davor);
  }, 60000);

  it('bleibt über einen Tag in Bewegung: Schiffe gebaut und verloren, Leute versorgt, Preise nicht festgefahren', () => {
    const s = newGame(7, 'trading');
    lauf(s, 24);
    const gebaut = Object.values(s.werften ?? {}).reduce((a, w) => a + w.gebaut, 0);
    expect(gebaut).toBeGreaterThan(8);
    expect(s.haendler!.length).toBeGreaterThan(6);
    for (const sec of ['zhin', 'tkr', 'rhy', 'hoa']) expect(leute(s, sec).satt, sec).toBeGreaterThan(0.4);
    // Mittlerer Abstand zwischen billigster und teuerster Station: ein Geschäft, aber kein Geldregen
    const sp: number[] = [];
    for (const w of Object.keys(WARES)) {
      const ks = Object.keys(s.markets).filter((k) => s.markets[k][w]?.cap);
      if (ks.length > 2) { const f = ks.map((k) => s.markets[k][w].stock / s.markets[k][w].cap); sp.push(Math.max(...f) - Math.min(...f)); for (const x of f) expect(Number.isFinite(x) && x >= -0.001 && x <= 1.2, w).toBe(true); }
    }
    expect(sp.length).toBeGreaterThan(10);
    for (const q of streifen(s)) { expect(Number.isFinite(q.x) && Number.isFinite(q.z)).toBe(true); for (const x of q.ships) expect(SHIP_MAP[x.cls]).toBeTruthy(); }
    // Speichern und Laden ändert nichts am Kreislauf
    const t = deserialize(serialize(s));
    expect(t.werften).toEqual(s.werften);
    expect(t.streifen).toEqual(s.streifen);
    step(t, 300);
    // Jede Station kann sagen, woran sie arbeitet
    for (const k of Object.keys(s.markets)) for (const v of vorhaben(s, k)) { expect(v.satz.length, k).toBeGreaterThan(10); expect(v.satz).not.toMatch(/undefined|NaN/); }
  }, 60000);

  it('Spielstand von vor dem Kreislauf wird beim Laden umgestellt, alte Spiele ohne Startart bleiben, wie sie sind', () => {
    const s = newGame(8, 'mining');
    lauf(s, 1);
    for (const k of ['fluss', 'werften', 'streifen', 'haendler', 'leute', 'kontakte', 'signale'] as const) delete (s as unknown as Record<string, unknown>)[k];
    delete s.markets['rhy-farm'];
    const t = deserialize(serialize(s));
    step(t, 60);
    expect(t.fluss).toBeTruthy();
    expect(t.streifen?.length).toBeGreaterThan(2);
    expect(t.markets['rhy-farm']).toBeTruthy();
    const alt = newGame(9);
    if (!alt.start) { step(alt, 600); expect(alt.streifen).toBeUndefined(); expect(alt.haendler).toBeUndefined(); }
  }, 60000);

  it('die Hallen reichen für das, was die Leute essen, und laufende Spiele bekommen die fehlenden dazu', () => {
    const s = newGame(7, 'trading');
    for (const w of ['cheltmeat', 'scruffinfruit', 'water', 'foodrations', 'medicalsupplies', 'meat']) {
      let bedarf = 0, kann = 0;
      for (const k of Object.keys(s.markets)) bedarf += verbrauch(s, k, w);
      for (const e of Object.values(s.npcEco!)) kann += outputRate(e, w) * 3600;
      expect(bedarf / kann, w).toBeLessThan(0.75);
    }
    const farm = s.npcEco!['hoa-farm'].prod;
    Object.assign(farm, { water: 5, cheltmeat: 2, scruffinfruit: 1 });
    s.time = 50_000;
    s.fluss = 1;
    step(s, 1);
    expect(farm).toMatchObject({ water: 5, cheltmeat: 4, scruffinfruit: 3 });
  });

  it('keine Station liegt auf einem Tor oder einer anderen Station', () => {
    for (const sec of SECTORS) {
      const p = [{ id: sec.id, ...sec.tradeStation }, ...sec.npcStations];
      for (const a of sec.npcStations) {
        for (const b of p) if (b.id !== a.id) expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.id} – ${b.id}`).toBeGreaterThan(12);
        for (const g of gatesOf(sec.id)) expect(Math.hypot(a.x - g.x, a.z - g.z), `${a.id} – Tor`).toBeGreaterThan(8);
      }
    }
    for (const n of NPC_STATIONS) expect(marketInfo(n.id).name).toBe(n.name);
  });
});
