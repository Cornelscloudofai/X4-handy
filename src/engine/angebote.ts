// Waren und Orte für den Flugplan ordnen: nach Gewinn, Nähe, Namen oder Art. Reine Rechnung, gezeichnet wird in
// ui/flugplanListen.ts.
import { SECTOR_MAP } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { GROUP_LABEL, UNTRADED_WARES, WARES } from '../data/wares';
import { abnehmer, besterWeg, dauer, geschaefte, minenKaeufer, ortName, ortPlatz, quellen, rechne, rechneMiner, type Fahrt, type Geschaeft, type Ort, type Stelle } from './fahrt';
import { shipPlace } from './fleet';
import { flugzeit } from './flug';
import { knownSectors, sectorDistanceHint, travelDistance } from './logistics';
import type { GameState, Ship, WareGroup } from './types';

/** Gewinn je Minute, Gewinn je Fahrt, Nähe zum Schiff, Name, Warenart */
export type WarenSort = 'minute' | 'fahrt' | 'nah' | 'name' | 'art';
export type OrtSort = 'gewinn' | 'preis' | 'nah' | 'name';

export interface WarenZeile {
  ware: string;
  /** Beste Fahrt mit dieser Ware; null = gerade kein Gewinn */
  g: Geschaeft | null;
  /** Dauer: einmal ab dem Schiff, bei „immer wieder“ eine ganze Runde */
  sek: number;
  jeMin: number;
}
export interface Gruppe<T> { titel: string; zeilen: T[] }

const ART_REIHE = Object.keys(GROUP_LABEL) as WareGroup[];
const nachName = (a: { ware: string }, b: { ware: string }): number => WARES[a.ware].name.localeCompare(WARES[b.ware].name, 'de');

/** Waren für dieses Schiff in Gruppen. `alle` nimmt auch Waren dazu, an denen gerade nichts zu verdienen ist (bei Name und Art immer) */
export function ordneWaren(state: GameState, ship: Ship, sort: WarenSort, oft: boolean, alle = false): Gruppe<WarenZeile>[] {
  const zeile = (g: Geschaeft): WarenZeile => {
    const sek = oft ? dauer(state, ship, g.von, g.nach, true) : g.r.sek;
    return { ware: g.ware, g, sek, jeMin: (g.r.gewinn * 60) / Math.max(30, sek) };
  };
  const minute = (a: WarenZeile, b: WarenZeile): number => b.jeMin - a.jeMin;
  const gute = geschaefte(state, ship, oft).map(zeile), hat = new Set(gute.map((z) => z.ware));
  const lager = SHIP_MAP[ship.cls].storage;
  const ohne = (alle || sort === 'name' || sort === 'art'
    ? Object.values(WARES).filter((w) => w.storage === lager && !UNTRADED_WARES.has(w.id) && !hat.has(w.id)).map((w): WarenZeile => ({ ware: w.id, g: null, sek: 0, jeMin: 0 })) : []).sort(nachName);
  const fertig = (l: Gruppe<WarenZeile>[]): Gruppe<WarenZeile>[] => l.filter((x) => x.zeilen.length);
  const rest: Gruppe<WarenZeile> = { titel: 'Gerade ohne Gewinn', zeilen: ohne };
  switch (sort) {
    case 'name': return fertig([{ titel: '', zeilen: [...gute, ...ohne].sort(nachName) }]);
    case 'art': return fertig(ART_REIHE.map((g) => ({ titel: GROUP_LABEL[g], zeilen: [...gute.sort(minute), ...ohne].filter((z) => WARES[z.ware].group === g) })));
    case 'fahrt': return fertig([{ titel: '', zeilen: gute.sort((a, b) => b.g!.r.gewinn - a.g!.r.gewinn) }, rest]);
    case 'nah': {
      // Je Umkreis die beste Fahrt, die ganz darin bleibt: Was es hier gibt, steht oben, auch wenn es weiter weg mehr bringt
      const hier = shipPlace(ship).sector, nachbarn = new Set([hier, ...SECTOR_MAP[hier].links]);
      const da = new Set<string>(), sektor = (o: Ort): string => ortPlatz(state, o)?.sector ?? '';
      const kreis = (titel: string, drin: (sec: string) => boolean): Gruppe<WarenZeile> => {
        const zeilen = geschaefte(state, ship, oft, (o) => drin(sektor(o))).filter((g) => !da.has(g.ware)).map(zeile).sort(minute);
        zeilen.forEach((z) => da.add(z.ware));
        return { titel, zeilen };
      };
      return fertig([kreis(`Hier in ${SECTOR_MAP[hier].name}`, (x) => x === hier), kreis('Einen Sektor weiter', (x) => nachbarn.has(x)), kreis('Weiter weg', () => true), rest]);
    }
    default: return fertig([{ titel: '', zeilen: gute.sort(minute) }, rest]);
  }
}

export interface Angebot {
  q: Stelle;
  sector: string;
  /** Flugzeit: Verkäufer ab dem Schiff, Käufer die ganze Fahrt */
  sek: number;
  /** Gewinn der Fahrt über diesen Ort; null = gerade keine Fahrt möglich oder eigenes Lager */
  gewinn: number | null;
}

/** Alle Orte, an denen der nächste Halt sein kann, mit Flugzeit und dem, was am Ende übrig bleibt */
export function angebote(state: GameState, ship: Ship, f: Fahrt, art: 'kauf' | 'verkauf'): Angebot[] {
  const c = SHIP_MAP[ship.cls];
  if (art === 'kauf') return quellen(state, ship, f.ware).flatMap((q) => {
    const p = ortPlatz(state, q.ort);
    if (!p) return [];
    const nach = f.nach.length ? f.nach : [besterWeg(state, ship, f.ware, q.ort, null)?.nach].filter((x): x is Ort => !!x);
    const r = nach.length ? rechne(state, ship, { ...f, von: q.ort, nach }) : null;
    return [{ q, sector: p.sector, sek: flugzeit(c, travelDistance(shipPlace(ship), p)), gewinn: r && r.n >= 1 ? r.gewinn : null }];
  });
  return abnehmer(state, ship, f.ware, f.von, f.auftrag).flatMap((q) => {
    const p = ortPlatz(state, q.ort);
    if (!p || q.ort === f.von) return [];
    const r = q.eigen ? null : rechne(state, ship, { ...f, nach: [q.ort] });
    return [{ q, sector: p.sector, sek: dauer(state, ship, f.ladung ? null : f.von, q.ort), gewinn: r && r.n >= 1 ? r.gewinn : null }];
  });
}

/** Dasselbe für einen Miner: Wohin mit dem Rohstoff aus diesem Feld? Die Zeit gilt für Abbau und Flug */
export const minenAngebote = (state: GameState, ship: Ship, feld: string, ware: string): Angebot[] => minenKaeufer(state, ship, feld, ware).flatMap((q) => {
  const p = ortPlatz(state, q.ort), r = rechneMiner(state, ship, feld, ware, q.ort);
  return p ? [{ q, sector: p.sector, sek: r?.sek ?? 0, gewinn: q.eigen || !r ? null : r.erloes }] : [];
});

const gut = (a: Angebot): number => a.gewinn ?? -Infinity;
/** Orte ordnen; nach Nähe stehen sie unter ihrem Sektor, der nächste zuerst */
export function ordneOrte(state: GameState, list: Angebot[], sort: OrtSort, art: 'kauf' | 'verkauf', hier: string): Gruppe<Angebot>[] {
  const l = [...list], name = (a: Angebot): string => ortName(state, a.q.ort);
  if (sort === 'nah') {
    const sek = new Map<string, Angebot[]>();
    for (const a of l.sort((x, y) => x.sek - y.sek)) sek.set(a.sector, [...(sek.get(a.sector) ?? []), a]);
    return [...sek].sort(([a], [b]) => weite(state, hier, a) - weite(state, hier, b) || sek.get(a)![0].sek - sek.get(b)![0].sek).map(([id, zeilen]) => ({ titel: SECTOR_MAP[id].name, zeilen }));
  }
  if (sort === 'name') l.sort((a, b) => name(a).localeCompare(name(b), 'de'));
  // Eigene Lager haben keinen Preis und stehen hinten
  else if (sort === 'preis') l.sort((a, b) => Number(a.q.eigen) - Number(b.q.eigen) || (art === 'kauf' ? a.q.preis - b.q.preis : b.q.preis - a.q.preis));
  else l.sort((a, b) => gut(b) - gut(a) || b.q.preis - a.q.preis);
  return l.length ? [{ titel: '', zeilen: l }] : [];
}

const weite = (state: GameState, a: string, b: string): number => (a === b ? 0 : knownSectors(state).includes(b) ? sectorDistanceHint(a, b) : 99);

export interface SektorAngebot { sector: string; n: number; /** bester Preis dort; null = nur eigene Lager */ best: number | null }
/** Zusammenfassung je Sektor, der eigene zuerst, dann nach Entfernung */
export function jeSektor(state: GameState, list: Angebot[], art: 'kauf' | 'verkauf', hier: string): SektorAngebot[] {
  const m = new Map<string, SektorAngebot>();
  for (const a of list) {
    const e = m.get(a.sector) ?? { sector: a.sector, n: 0, best: null };
    e.n++;
    if (!a.q.eigen) e.best = e.best == null ? a.q.preis : art === 'kauf' ? Math.min(e.best, a.q.preis) : Math.max(e.best, a.q.preis);
    m.set(a.sector, e);
  }
  return [...m.values()].sort((a, b) => weite(state, hier, a.sector) - weite(state, hier, b.sector) || SECTOR_MAP[a.sector].name.localeCompare(SECTOR_MAP[b.sector].name, 'de'));
}
