// Stationen kennenlernen, selbst fliegen, Signale: alles, was der Spieler auf der Sektorkarte selbst tut.
import { describe, expect, it } from 'vitest';
import { begegnung, MORGENROT, nachSpiel } from '../src/data/begegnungen';
import { grussZeilen, personAn, PERSONEN } from '../src/data/personen';
import type { Zeile } from '../src/data/gespraeche';
import { NPC_STATIONS, SECTORS, marketInfo } from '../src/data/sectors';
import { AB, besuch, bitte, stationsPlus, stufe } from '../src/engine/kontakte';
import { knows } from '../src/engine/intel';
import { ladeEin } from '../src/engine/bergung';
import { rueckJob } from '../src/engine/rueckladung';
import { step } from '../src/engine/sim';
import { neuesSignal, signalState, treibgut, type SignalArt } from '../src/engine/signale';
import { deserialize, newGame, serialize } from '../src/engine/state';
import { dockeAn, dockNah, gibFrei, schickeZu, uebernimm } from '../src/engine/steuern';
import type { GameState, Ship } from '../src/engine/types';
import { setTradeRoute } from '../src/engine/actions';

const lauf = (s: GameState, sek: number): void => { for (let t = 0; t < sek; t += 10) step(s, 10); };
/** Freier Transporter in Zhin, Führung abgeschlossen */
function spiel(seed = 5): { s: GameState; t: Ship } {
  const s = newGame(seed, 'trading');
  delete s.guide;
  s.credits = 1e6;
  const t = s.ships[0];
  Object.assign(t, { home: '', job: null, cargo: null, orders: [], mode: 'auto', sectorOrder: undefined, route: undefined, sector: 'zhin', x: 0, z: 0, path: [], phase: 'idle' });
  signalState(s).uhr = 1e9;
  return { s, t };
}

describe('Stationen kennenlernen', () => {
  it('jede Station hat eine Person mit eigener Begrüßung', () => {
    for (const k of [...SECTORS.map((x) => x.id), ...NPC_STATIONS.map((x) => x.id)]) { expect(personAn(k).name, k).toBeTruthy(); expect(grussZeilen(k).length, k).toBeGreaterThan(0); }
    expect(Object.keys(PERSONEN).length).toBeGreaterThan(20);
  });

  it('erster Besuch, Stammkunde, vertraut – und wer vertraut ist, wird um etwas gebeten', () => {
    const { s } = spiel(), key = 'zhin-huette';
    expect(stufe(s, key)).toBe(0);
    besuch(s, key);
    expect(stufe(s, key)).toBe(1);
    expect(s.gruss?.some((g) => g.key === key && g.art === 'neu')).toBe(true);
    besuch(s, key);
    expect(s.gruss!.filter((g) => g.key === key).length).toBe(1);
    stationsPlus(s, key, AB[2]);
    expect(stufe(s, key)).toBe(2);
    stationsPlus(s, key, AB[3]);
    expect(stufe(s, key)).toBe(3);
    lauf(s, 3600);
    const c = bitte(s);
    if (c) { expect(c.bitte).toBeTruthy(); expect(c.reward).toBeGreaterThan(0); }
    // Ein Kontakt geht mit dem Spielstand mit
    expect(stufe(deserialize(serialize(s)), key)).toBe(3);
  }, 30000);
});

describe('Selbst fliegen', () => {
  it('Schiff folgt dem Stick, dockt an und macht danach mit seiner Arbeit weiter', () => {
    const { s, t } = spiel();
    expect(uebernimm(s, t.id)).toBe(true);
    s.steuer!.dx = 1; s.steuer!.dz = 0;
    lauf(s, 20);
    expect(t.x).toBeGreaterThan(5);
    expect(Math.abs(t.z)).toBeLessThan(6);
    // gegen den Rand: bleibt im Sektor oder geht durch ein Tor
    s.steuer!.dx = 0; s.steuer!.dz = 1;
    lauf(s, 600);
    expect(Number.isFinite(t.x) && Number.isFinite(t.z)).toBe(true);
    const key = 'zhin-werft', o = marketInfo(key);
    Object.assign(t, { sector: 'zhin', x: o.x + 3, z: o.z + 2 });
    s.steuer!.dx = s.steuer!.dz = 0;
    expect(dockNah(t)).toBe(key);
    dockeAn(s, t, key);
    expect(knows(s, key)).toBe(true);
    expect(stufe(s, key)).toBe(1);
    gibFrei(s);
    expect(s.steuer).toBeUndefined();
    lauf(s, 60);
    expect(t.status).not.toBe('Du fliegst selbst');
  }, 30000);

  it('eine laufende Lieferung kommt nach dem Umweg trotzdem an', () => {
    const { s, t } = spiel();
    t.cargo = { ware: 'energycells', amount: 200 };
    t.job = { ware: 'energycells', amount: 200, from: { kind: 'market', sector: 'zhin' }, to: { kind: 'market', sector: 'zhin' }, stage: 'deliver' };
    lauf(s, 20);
    uebernimm(s, t.id);
    s.steuer!.dx = -1;
    lauf(s, 60);
    gibFrei(s);
    lauf(s, 900);
    expect(t.cargo).toBeNull();
    expect(t.trips).toBeGreaterThan(0);
  }, 30000);
});

describe('Signale', () => {
  const ARTEN: SignalArt[] = ['container', 'havarie', 'kapsel', 'falle', 'schmuggler', 'logbuch', 'ader', 'boje', 'spaeher', 'fahrgast'];
  /** Spielt ein Gespräch durch und nimmt an jeder Stelle die Antwort mit der Nummer `n` */
  function rede(s: GameState, zeilen: Zeile[], n: number, tiefe = 0): string[] {
    const t: string[] = [];
    for (const z of zeilen) {
      t.push(z.text);
      if (z.wahl?.length && tiefe < 6) { const w = z.wahl[Math.min(n, z.wahl.length - 1)]; t.push(w.text); const mehr = w.tat?.(s); t.push(...rede(s, [...w.dann, ...(mehr ?? [])], n, tiefe + 1)); }
    }
    return t;
  }
  for (const art of ARTEN) it(`${art}: jede Antwort führt zu einem Ende`, () => {
    for (let n = 0; n < 4; n++) {
      const { s, t } = spiel(5 + n);
      lauf(s, 60);
      Object.assign(t, { cargo: null, job: null, x: 10, z: 10 });
      const sig = neuesSignal(s, art, 'zhin', { x: 12, z: 11 }), txt = rede(s, begegnung(s, sig, t), n);
      expect(txt.length).toBeGreaterThan(2);
      expect(txt.join(' ')).not.toMatch(/undefined|NaN|\[object/);
      if (signalState(s).spiel) for (const sterne of [0, 3]) { const q = structuredClone(s); expect(rede(q, nachSpiel(q, sterne), 0).join(' ')).not.toMatch(/undefined|NaN/); }
      signalState(s).spiel = undefined;
      expect(s.signale!.list.includes(sig), `Antwort ${n + 1}: Signal bleibt stehen`).toBe(false);
      expect(Number.isFinite(s.credits)).toBe(true);
      lauf(s, 600);
    }
  }, 30000);

  it('Logbuch der „Morgenrot“ geht Seite für Seite weiter', () => {
    const { s, t } = spiel();
    for (let i = 0; i < MORGENROT.length; i++) { rede(s, begegnung(s, neuesSignal(s, 'logbuch', 'zhin', { x: 12, z: 11 }), t), 0); expect(signalState(s).log).toBe(i + 1); }
  });

  it('Schiff fliegt hin, wartet dort und kehrt um, wenn das Signal erlischt', () => {
    const { s, t } = spiel(), sig = neuesSignal(s, 'boje', 'zhin', { x: 20, z: 15 }, 900);
    expect(schickeZu(s, t.id, sig)).toBe(true);
    lauf(s, 200);
    expect(t.anflug?.warten).toBe(true);
    lauf(s, 1000);
    // Solange dein Schiff dort ist, bleibt das Signal etwas länger stehen – aber nicht für immer
    expect(s.signale!.list.length).toBe(1);
    lauf(s, 1200);
    expect(s.signale!.list.length).toBe(0);
    expect(t.anflug).toBeUndefined();
  }, 30000);

  it('Ladung eines verlorenen Händlers treibt noch herum; nach einer Weile kommen von selbst neue Signale', () => {
    const { s } = spiel();
    treibgut(s, 'zhin', 10, 10, 'microchips', 50, 'Lange Weile', 'zhin');
    expect(s.signale!.list[0]).toMatchObject({ art: 'container', ware: 'microchips', n: 30 });
    s.signale = undefined;
    lauf(s, 40 * 60);
    expect(s.signale!.list.length + s.signale!.erlebt).toBeGreaterThan(0);
  }, 30000);
});

describe('Fracht unterwegs', () => {
  it('Fundstück auf einem Schiff mit fester Strecke wird verkauft, danach geht die Strecke weiter', () => {
    const { s, t } = spiel();
    const r = setTradeRoute(s, t.id, { ware: 'hullparts', from: { kind: 'market', sector: 'zhin', market: 'zhin-huette' }, to: { kind: 'market', sector: 'zhin', market: 'zhin-werft' }, minMargin: -1 } as never);
    expect(r.ok, r.msg).toBe(true);
    t.job = null; t.cargo = null; t.phase = 'idle';
    expect(ladeEin(s, t, 'medicalsupplies', 60)).toBe(60);
    lauf(s, 2400);
    expect((t.cargo as Ship['cargo'])?.ware).not.toBe('medicalsupplies');
    expect(t.route).toBeTruthy();
  }, 30000);

  it('Rückladung ist immer eine andere Strecke, die sich lohnt', () => {
    const { s, t } = spiel();
    setTradeRoute(s, t.id, { ware: 'hullparts', from: { kind: 'market', sector: 'zhin', market: 'zhin-huette' }, to: { kind: 'market', sector: 'zhin', market: 'zhin-werft' }, rueck: true } as never);
    for (const k of Object.keys(s.markets)) if (marketInfo(k).sector === 'zhin') besuch(s, k);
    const o = marketInfo('zhin-werft');
    Object.assign(t, { x: o.x, z: o.z, job: null, cargo: null });
    const j = rueckJob(s, t);
    if (j) { expect(j.rueck).toBe(true); expect(j.ware === 'hullparts' && (j.to as { market?: string }).market === 'zhin-werft').toBe(false); }
    lauf(s, 3600);
    expect(Number.isFinite(s.credits)).toBe(true);
  }, 30000);
});
