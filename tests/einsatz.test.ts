// Sonderaufträge: Schiffe zu Stationen schicken, reparieren lassen, zuständige Schiffe für Lieferaufträge
import { describe, expect, it } from 'vitest';
import { courierOrder, exploreOrder, setTradeRoute, sonderAbbruch } from '../src/engine/actions';
import { hullOf } from '../src/engine/battle';
import { setCombatOrder } from '../src/engine/combat';
import { besuchKandidaten, helfer, sonder, unterwegsZu } from '../src/engine/einsatz';
import { stufe } from '../src/engine/kontakte';
import { reparaturOrte, reparieren, teileFuer } from '../src/engine/reparatur';
import { signalState } from '../src/engine/signale';
import { step } from '../src/engine/sim';
import { deserialize, newGame, newShip, serialize } from '../src/engine/state';
import type { Contract, GameState, Ship, Station } from '../src/engine/types';

// Die Anzeigen brauchen beim Laden ein document (Vorlage für den Bildvergleich), sonst nichts vom Browser
(globalThis as Record<string, unknown>).document ??= { createElement: () => ({}) };
const { auftragSchiffe, danach, hinschickenModal, reparaturModal, schadenKasten, sonderKasten } = await import('../src/ui/einsatzTeile');

const lauf = (s: GameState, sek: number, bis?: () => boolean): void => { for (let t = 0; t < sek && !bis?.(); t += 5) step(s, 5); };
/** Zwei Transporter und eine freie Mamba in Zhin, Führung abgeschlossen */
function spiel(): { s: GameState; t: Ship; m: Ship } {
  const s = newGame(5, 'trading');
  delete s.guide;
  s.credits = 1e6;
  signalState(s).uhr = 1e9;
  for (const x of s.ships) Object.assign(x, { home: '', job: null, cargo: null, orders: [], mode: 'auto', route: null, sector: 'zhin', x: 0, z: 0, path: [], phase: 'idle' });
  const m = newShip(s, 'mamba', { id: '' } as Station, { sector: 'zhin', x: 10, z: 10 });
  if (!s.ships.includes(m)) s.ships.push(m);
  return { s, t: s.ships[0], m };
}
const ZIEL = 'zhin-huette';

describe('Schiff zu einer Station schicken', () => {
  it('Kampfschiffe dürfen hin, lernen die Station kennen und kehren zu ihrer Aufgabe zurück', () => {
    const { s, m } = spiel();
    setCombatOrder(s, m.id, { kind: 'patrol', sector: 'zhin', x: 0, z: 0, r: 40 });
    expect(exploreOrder(s, m.id, ZIEL).ok).toBe(true);
    expect(sonder(s, m)).toMatchObject({ art: 'besuch', was: 'da' });
    expect(unterwegsZu(s, ZIEL)).toBe(m);
    expect(danach(s, m, sonder(s, m)!)).toContain('Patrouille');
    lauf(s, 1200, () => !m.anflug);
    expect(stufe(s, ZIEL)).toBe(1);
    expect(m.combat?.kind).toBe('patrol');
    expect(sonder(s, m)).toBeNull();
  });

  it('wer Zeit hat, steht vorn; wer arbeitet, danach', () => {
    const { s, t, m } = spiel(), andere = s.ships[1];
    expect(setTradeRoute(s, t.id, { ware: 'energycells', from: { kind: 'market', sector: 'zhin' }, to: { kind: 'market', sector: 'zhin', market: ZIEL } }).ok).toBe(true);
    const k = besuchKandidaten(s, ZIEL);
    expect(k.find((x) => x.ship === m)?.frei).toBe(true);
    expect(k.find((x) => x.ship === andere)?.frei).toBe(true);
    expect(k[k.length - 1]).toMatchObject({ ship: t, frei: false });
    const h = hinschickenModal(s, ZIEL).body;
    expect(h.indexOf(m.name)).toBeLessThan(h.indexOf('Hat gerade zu tun'));
    expect(h.indexOf(t.name)).toBeGreaterThan(h.indexOf('Hat gerade zu tun'));
  });

  it('lässt sich abbrechen, und ein neuer Kampfbefehl geht vor', () => {
    const { s, t, m } = spiel();
    exploreOrder(s, m.id, ZIEL);
    setCombatOrder(s, m.id, { kind: 'move', sector: 'zhin', x: 5, z: 5 });
    expect(m.anflug).toBeUndefined();
    exploreOrder(s, m.id, ZIEL);
    expect(sonderAbbruch(s, m.id).ok).toBe(true);
    expect(sonder(s, m)).toBeNull();
    exploreOrder(s, t.id, ZIEL);
    lauf(s, 10);
    expect(sonder(s, t)?.art).toBe('besuch');
    expect(sonderAbbruch(s, t.id).ok).toBe(true);
    expect(sonder(s, t)).toBeNull();
  });
});

describe('Reparieren', () => {
  it('in der Werft gegen Geld und mit deren Hüllenteilen, danach geht die Arbeit weiter', () => {
    const { s, m } = spiel();
    m.hp = 0.3;
    s.markets['zhin-werft'].hullparts.stock = 300;
    setCombatOrder(s, m.id, { kind: 'patrol', sector: 'zhin', x: 0, z: 0, r: 40 });
    const o = reparaturOrte(s, m).find((x) => x.id === 'zhin-werft')!, n = teileFuer(m), geld = s.credits;
    expect(o.nein).toBeUndefined();
    expect(o.kosten).toBeGreaterThan(1000);
    expect(schadenKasten(s, m)).toContain('Reparieren');
    expect(reparaturModal(s, m).body).toContain('Zhin-Werft');
    expect(reparieren(s, m.id, 'zhin-werft').ok).toBe(true);
    lauf(s, 1200, () => !!m.anflug?.dran);
    expect(sonder(s, m)).toMatchObject({ art: 'reparatur', was: 'fertig' });
    expect(sonderKasten(s, m)).toContain('Reparatur');
    // Bezahlt ist bezahlt: Abbrechen geht nicht, ein neuer Befehl gilt nach der Reparatur
    expect(sonderAbbruch(s, m.id).ok).toBe(false);
    expect(exploreOrder(s, m.id, ZIEL).ok).toBe(false);
    setCombatOrder(s, m.id, { kind: 'patrol', sector: 'zhin', x: 5, z: 5, r: 30 });
    expect(m.anflug?.dran).toBe(true);
    // Mitten in der Reparatur gespeichert, geht es nach dem Laden weiter
    const s2 = deserialize(serialize(s)), m2 = s2.ships.find((x) => x.id === m.id)!;
    lauf(s2, 1200, () => !m2.anflug);
    expect(hullOf(m2)).toBe(1);
    lauf(s, 1200, () => !m.anflug);
    expect(hullOf(m)).toBe(1);
    expect(m.combat?.kind).toBe('patrol');
    const zahlte = (s.ledger ?? []).filter((x) => x.text.startsWith('Reparatur')).reduce((x, q) => x - q.amount, 0);
    expect(zahlte).toBeGreaterThan(0);
    expect(zahlte).toBeLessThan(geld);
    expect(n).toBeGreaterThan(10);
  });

  it('ohne Teile oder Geld wird nichts angeboten; eigene Stationen reparieren kostenlos', () => {
    const { s, m } = spiel();
    m.hp = 0.5;
    s.markets['zhin-werft'].hullparts.stock = 0;
    expect(reparaturOrte(s, m).find((x) => x.id === 'zhin-werft')!.nein).toContain('keine Hüllenteile');
    expect(reparieren(s, m.id, 'zhin-werft').ok).toBe(false);
    s.markets['zhin-werft'].hullparts.stock = 300;
    s.credits = 100;
    expect(reparaturOrte(s, m).find((x) => x.id === 'zhin-werft')!.nein).toContain('Geld');
    const e = newGame(3, 'mining'), st = e.stations[0];
    if (!st) return;
    delete e.guide;
    const j = newShip(e, 'mamba', { id: '' } as Station, { sector: st.sector, x: st.x + 30, z: st.z });
    if (!e.ships.includes(j)) e.ships.push(j);
    j.hp = 0.6;
    st.inventory.hullparts = 200;
    const vor = e.credits;
    expect(reparieren(e, j.id, `st:${st.id}`).ok).toBe(true);
    lauf(e, 1200, () => !j.anflug);
    expect(hullOf(j)).toBe(1);
    expect(e.stations[0].inventory.hullparts).toBeLessThan(200);
    expect((e.ledger ?? []).some((x) => x.text.startsWith('Reparatur'))).toBe(false);
    expect(vor).toBeGreaterThan(0);
  });

  it('meldet ein schwer beschädigtes Kampfschiff ohne Heimat genau einmal', () => {
    const { s, m } = spiel();
    m.hp = 0.4;
    lauf(s, 60);
    expect(s.log.filter((l) => l.text.includes(m.name) && l.text.includes('% Hülle')).length).toBe(1);
  });
});

describe('Wer kümmert sich um den Lieferauftrag', () => {
  it('ohne Schiff, mit Schiff auf dem Weg und mit fehlender Restmenge', () => {
    const { s, t } = spiel();
    const c: Contract = { id: s.nextId++, sector: 'zhin', market: ZIEL, ware: 'energycells', amount: 4000, delivered: 0, reward: 90000, rep: 1, deadline: s.time + 7200, duration: 7200, status: 'active', title: 'Nachschub', size: 'M' };
    s.contracts.push(c);
    expect(auftragSchiffe(s, c)).toMatchObject({ da: false });
    expect(auftragSchiffe(s, c).html).toContain('Noch kümmert sich kein Schiff');
    const r = courierOrder(s, t.id, c.id);
    expect(r.ok, r.msg).toBe(true);
    lauf(s, 10);
    // Der zweite freie Transporter darf von selbst mithelfen
    const h = helfer(s, c).find((x) => x.ship === t);
    expect(h?.rest).toBeGreaterThan(0);
    expect(auftragSchiffe(s, c).html).toContain(t.name);
    expect(sonder(s, t)).toMatchObject({ art: 'auftrag', auftrag: c.id });
  });
});
