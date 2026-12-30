// Rohstoffe sind je Sektor gebündelt, jede Ware hat einen Hersteller, und die Ketten laufen über mehrere Sektoren
import { describe, expect, it, vi } from 'vitest';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
vi.hoisted(() => { (globalThis as any).window ??= globalThis; (globalThis as any).addEventListener ??= () => {}; (globalThis as any).document ??= { createElement: () => ({ content: {} }), addEventListener() {}, documentElement: { classList: { contains: () => false } } }; });
import { FELDER_NEU, NPC_MAP, NPC_STATIONS, SECTORS, SECTOR_MAP } from '../src/data/sectors';
import { PERSONEN } from '../src/data/personen';
import { WARES } from '../src/data/wares';
import { NPC_FACTORIES, buendeleRohstoffe, schrottFuhre } from '../src/engine/npcEconomy';
import { step } from '../src/engine/sim';
import { deserialize, newGame, serialize } from '../src/engine/state';
import { feldHinweis, felderTeil, rohstoffe, schwerpunktZeile, vonAnderswo } from '../src/ui/schwerpunkt';

/** Stellt nur der Spieler her: die besonderen Waren aus den Grenzsektoren */
const NUR_SELBST = ['sonnenkern', 'ascheglas', 'neutronenstahl'];
const NEU = Object.keys(FELDER_NEU);

describe('Schwerpunkte der Sektoren', () => {
  it('neue Spiele: höchstens drei Rohstoffe je Sektor, und jeder Rohstoff hat höchstens zwei große Quellen', () => {
    const s = newGame(5, 'trading');
    expect(s.alteFelder).toEqual([]);
    for (const id of NEU) { expect(rohstoffe(id).length, id).toBeGreaterThan(0); expect(rohstoffe(id).length, id).toBeLessThanOrEqual(3); }
    for (const w of Object.values(WARES).filter((x) => x.mined && x.id !== 'rawscrap')) {
      const orte = NEU.filter((id) => rohstoffe(id).includes(w.id)), gross = NEU.filter((id) => SECTOR_MAP[id].fields.some((f) => f.ware === w.id && f.richness >= 1.3));
      expect(orte.length, w.id).toBeGreaterThan(0);
      expect(gross.length, w.id).toBeLessThanOrEqual(2);
    }
    expect(schwerpunktZeile(s, 'cascade')).toContain('Helium');
  });

  it('jede Ware, die nicht aus einem Feld kommt, hat einen Hersteller, und der bekommt seine Vorprodukte irgendwo her', () => {
    newGame(5, 'trading');
    const macht = new Set(NPC_FACTORIES.flatMap((n) => n.makes!)), roh = new Set(NEU.flatMap(rohstoffe));
    for (const w of Object.values(WARES)) if (!w.mined && !NUR_SELBST.includes(w.id)) {
      expect(macht.has(w.id), `${w.id} hat keinen Hersteller`).toBe(true);
      for (const i of w.inputs) expect(macht.has(i.ware) || roh.has(i.ware) || i.ware === 'rawscrap', `${w.id} braucht ${i.ware}`).toBe(true);
    }
  });

  it('in jedem Sektor brauchen die Fabriken etwas von anderswo', () => {
    const s = newGame(5, 'trading');
    for (const x of SECTORS) if (NEU.includes(x.id) && !s.sectors.includes(x.id)) s.sectors.push(x.id);
    for (const id of NEU) {
      const f = vonAnderswo(s, id);
      expect(f.flatMap(([, w]) => w).length, id).toBeGreaterThan(0);
      expect(f.some(([sec]) => sec === id), id).toBe(false);
    }
    expect(vonAnderswo(s, 'cascade').flatMap(([, w]) => w)).toContain('siliconwafers');
    expect(felderTeil(s, 'helium')).toContain('Cascade');
    expect(feldHinweis(s, 'helium', 'zhin')).toContain('Cascade');
  });

  it('laufende Spielstände: Sektoren mit eigener Station behalten ihre Felder, die anderen bekommen die neuen', () => {
    const s = newGame(5);
    s.start = 'trading'; s.time = 3600; s.stations.push({ ...structuredClone(s.stations[0]), id: 'st-tkr', sector: 'tkr' });
    buendeleRohstoffe(s);
    expect(s.alteFelder).toContain(s.stations[0].sector);
    expect(s.alteFelder).toContain('tkr');
    expect(s.alteFelder).not.toContain('hoa');
    expect(rohstoffe('tkr')).toContain('ice');
    expect(rohstoffe('hoa').sort()).toEqual(['ice', 'methane']);
    expect(schwerpunktZeile(s, 'tkr')).toBe('');
    const t = deserialize(serialize(s));
    expect(t.alteFelder).toEqual(s.alteFelder);
  });

  it('Rohschrott kommt nur aus Schiffen: Fuhre fliegt zum Legierungswerk und wird dort eingeschmolzen', () => {
    const s = newGame(5, 'trading'), m = s.markets['tkr-legierung'];
    m.rawscrap.stock = 0;
    schrottFuhre(s, 'zhin', 25);
    const f = s.npcs.find((n) => n.home === 'schrott')!;
    expect(f.ware).toBe('rawscrap');
    for (let i = 0; i < 120 && s.npcs.includes(f); i++) step(s, 60);
    expect((m.rawscrap.stock > 0) || (s.npcEco!['tkr-legierung'].made?.scrapmetal ?? 0) > 0).toBe(true);
  });

  it('jede neue Fabrik hat eine eigene Person und einen eigenen Platz', () => {
    const namen = Object.values(PERSONEN).map((p) => p.name);
    expect(new Set(namen).size).toBe(namen.length);
    for (const id of ['tkr-legierung', 'cascade-labor', 'ravine-halbleiter', 'ravine-hof', 'rhy-brennerei', 'hoa-algen', 'zyarth-garten']) {
      expect(PERSONEN[id], id).toBeTruthy();
      const a = NPC_MAP[id];
      for (const b of NPC_STATIONS) if (b.id !== id && NPC_MAP[b.id].sector === a.sector) expect(Math.hypot(a.x - b.x, a.z - b.z), `${id} / ${b.id}`).toBeGreaterThan(14);
    }
  });
});
