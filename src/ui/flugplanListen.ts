// Listen im Flugplan: Waren, Orte und Abbaufelder zum Aussuchen, jeweils mit eigener Sortierung. Dazu die Leiste der Sektoren
// unter der Karte. Geordnet wird in engine/angebote.ts.
import { SECTOR_MAP } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { WARES } from '../data/wares';
import { angebote, jeSektor, minenAngebote, ordneOrte, ordneWaren, type Angebot, type Gruppe, type OrtSort, type WarenSort, type WarenZeile } from '../engine/angebote';
import { buildMissing, hasDockFor } from '../engine/economy';
import { felder, geschaefte, rechneMiner, type Fahrt, type Feld, type Geschaeft, type Ort } from '../engine/fahrt';
import { offen } from '../engine/guide';
import { incoming } from '../engine/logistics';
import type { GameState, Ship } from '../engine/types';
import { mengeText, umsatzText } from './computer';
import { esc } from './dom';
import type { FlugplanUI } from './flugplan';
import { fmtCr, fmtDur, fmtInt } from './format';
import { icon } from './icons';
import { kurz } from './orte';
import { wareIcon } from './wareIcons';

// ---------- Gemerkte Ansicht ----------

interface Ansicht { waren: WarenSort; orte: OrtSort; sicht: 'karte' | 'liste' }
const KEY = 'x4-sektorbau-flugplan-ansicht';
export const ansicht: Ansicht = (() => {
  const a: Ansicht = { waren: 'minute', orte: 'gewinn', sicht: 'karte' };
  try { return { ...a, ...JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') }; } catch { return a; }
})();
export function setAnsicht(n: Partial<Ansicht>): void {
  Object.assign(ansicht, n);
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(ansicht)); } catch { /* Speicher nicht verfügbar */ }
}

export const act = (a: string, data: Record<string, string | number> = {}): string =>
  `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
export const cr = (n: number): string => `${n < 0 ? '−' : ''}${fmtInt(Math.abs(n))} Cr`;
export const plus = (n: number): string => (n > 0 ? '+' : '') + cr(n);

/** Reihe von Knöpfen, von denen einer gilt */
function wahlReihe(a: string, jetzt: string, l: [id: string, name: string][], titel: string): string {
  return `<div class="fp-sort" role="group" aria-label="${titel}">${l.map(([k, n]) => `<button class="${k === jetzt ? 'an' : ''}" aria-pressed="${k === jetzt}" ${act(a, { k })}>${n}</button>`).join('')}</div>`;
}

// ---------- Rechnen, höchstens alle 3 Sekunden neu ----------

const merk = new Map<string, { t: number; key: string; v: unknown }>();
function gemerkt<T>(was: string, key: string, neu: () => T): T {
  const now = performance.now(), m = merk.get(was);
  if (m && m.key === key && now - m.t < 3000) return m.v as T;
  const v = neu();
  merk.set(was, { t: now, key, v });
  return v;
}

/**
 * Solange eine Liste offen ist, behalten ihre Zeilen den Platz, auch wenn sich die Preise ändern: Sonst rutscht einem beim
 * Antippen eine andere Ware unter den Finger. Neue Zeilen kommen ans Ende ihrer Gruppe.
 */
const reihen = new Map<string, string[]>();
export const ordnungNeu = (): void => reihen.clear();
function ruhig<T>(key: string, l: Gruppe<T>[], id: (z: T) => string): Gruppe<T>[] {
  const alt = reihen.get(key);
  if (!alt) { reihen.set(key, l.flatMap((g) => g.zeilen.map(id))); return l; }
  const platz = new Map(alt.map((x, i) => [x, i]));
  for (const z of l.flatMap((g) => g.zeilen)) if (!platz.has(id(z))) { platz.set(id(z), alt.length); alt.push(id(z)); }
  return l.map((g) => ({ ...g, zeilen: [...g.zeilen].sort((a, b) => platz.get(id(a))! - platz.get(id(b))!) }));
}
const kopf = (state: GameState, s: Ship): string => `${s.id}:${s.sector}:${state.seed}:${Math.round(state.credits / 5000)}`;

/** Gute Geschäfte für dieses Schiff */
export const geschaefteFuer = (state: GameState, s: Ship, oft = offen(state, 'oft')): Geschaeft[] => gemerkt('gut', `${kopf(state, s)}:${oft}`, () => geschaefte(state, s, oft));
/** Orte für den nächsten Halt */
export const angeboteFuer = (state: GameState, s: Ship, f: Fahrt, art: 'kauf' | 'verkauf'): Angebot[] => gemerkt(art, `${kopf(state, s)}:${JSON.stringify(f)}`, () => angebote(state, s, f, art));

export const minenAngeboteFuer = (state: GameState, s: Ship, feld: string, ware: string): Angebot[] => gemerkt('mine', `${kopf(state, s)}:${feld}:${ware}`, () => minenAngebote(state, s, feld, ware));

/** Eingereihte, noch nicht begonnene Fahrten mit dieser Ware zu einer eigenen Station */
const bestellt = (state: GameState, st: string, ware: string): number => state.ships.reduce((n, x) => n + (x.orders ?? []).reduce((m, o) => m + (o.ware === ware && o.to.kind === 'station' && o.to.id === st ? o.amount : 0), 0), 0);

/** Baumaterial, das eigene Stationen noch brauchen und das dieses Schiff tragen kann */
export function gebraucht(state: GameState, s: Ship): { ware: string; st: string; name: string; n: number }[] {
  const c = SHIP_MAP[s.cls];
  return state.stations.filter((st) => hasDockFor(st, c.size)).flatMap((st) => Object.entries(buildMissing(st))
    .map(([ware, n]) => ({ ware, st: st.id, name: st.name, n: Math.ceil(n - incoming(state, st.id, ware) - bestellt(state, st.id, ware)) }))
    // was schon unterwegs ist, muss niemand noch einmal holen
    .filter((x) => x.n >= 1 && WARES[x.ware].storage === c.storage));
}

/** Fliegt ein anderes eigenes Schiff diese Ware schon dauerhaft? Zwei auf derselben Strecke füllen das Lager doppelt so schnell */
export const fliegtSchon = (state: GameState, s: Ship, ware: string): boolean => state.ships.some((x) => x.id !== s.id && (x.route?.ware === ware || (x.sectorOrder?.kind === 'trade' && x.sectorOrder.ware === ware)));

// ---------- Waren ----------

const gruppen = <T>(l: Gruppe<T>[], zeile: (z: T) => string): string => l.map((g) => (g.titel ? `<h4 class="fp-gr" data-key="g-${esc(g.titel)}">${esc(g.titel)}</h4>` : '') + g.zeilen.map(zeile).join('')).join('');

function warenZeile(ware: string, klein: string, rechts: string, data: Record<string, string>, cls = ''): string {
  return `<button class="fk ${cls}" data-key="${esc(ware)}${data.st ?? data.feld ?? ''}" ${act('fp-ware', { ware, ...data })}><i style="color:${WARES[ware].color}">${wareIcon(ware, 24)}</i><span><b>${esc(WARES[ware].name)}</b>${klein}</span><em>${rechts}</em></button>`;
}

const SORT_WAREN: [WarenSort, string][] = [['minute', 'Je Minute'], ['fahrt', 'Je Fahrt'], ['nah', 'Nähe'], ['name', 'A bis Z'], ['art', 'Art']];

/** Liste der Waren; der Plan ist dabei hoch, die Karte wird noch nicht gebraucht */
export function warenListe(state: GameState, fp: FlugplanUI, s: Ship, vorschlag: boolean): string {
  const ordnen = offen(state, 'handel'), sort: WarenSort = ordnen ? ansicht.waren : 'minute';
  const l = gemerkt('waren', `${kopf(state, s)}:${sort}:${fp.oft}:${!!fp.alle}`, () => ruhig(`w:${s.id}:${sort}:${fp.oft}:${!!fp.alle}`, ordneWaren(state, s, sort, fp.oft, fp.alle), (z) => z.ware));
  const brauch = offen(state, 'stationen') ? gebraucht(state, s) : [], vorher = fp.vorher?.ware;
  const zeile = ({ ware, g, sek, jeMin }: WarenZeile): string => {
    if (!g) return warenZeile(ware, '<small>gerade kein Gewinn</small>', '', {}, `aus ${ware === vorher ? 'an' : ''}`);
    const dauer = `${fp.oft ? 'Runde ' : 'in '}${fmtDur(sek)}`;
    // Solange man die Orte selbst suchen soll, verrät die Liste sie nicht
    const weg = vorschlag ? `<small>${esc(kurz(state, g.von, s.sector))} → ${esc(kurz(state, g.nach, s.sector))}</small>` : '';
    return warenZeile(ware, weg + (fliegtSchon(state, s, ware) ? '<small class="schon">fliegt schon ein Schiff</small>' : ''),
      sort === 'minute' && ordnen ? `${plus(jeMin)}<small>je Minute</small>` : `${plus(g.r.gewinn)}<small>${dauer}</small>`,
      vorschlag ? { von: g.von, nach: g.nach } : {}, ware === vorher ? 'an' : '');
  };
  const bau = brauch.length ? `<h4 class="fp-gr" data-key="g-bau">Dafür warten deine Stationen</h4>${brauch.map((b) => warenZeile(b.ware, `<small>für ${esc(b.name)}</small>`, `${fmtInt(b.n)}<small>fehlen</small>`, { st: b.st }, 'bau')).join('')}${l.length && !l[0].titel ? '<h4 class="fp-gr" data-key="g-handel">Zum Handeln</h4>' : ''}` : '';
  const mehr = ordnen && !fp.alle && sort !== 'name' && sort !== 'art' ? `<button class="fp-alle" data-key="alle" ${act('fp-alle')}>${icon('plus', 18)} Auch Waren ohne Gewinn zeigen</button>` : '';
  return `${ordnen ? wahlReihe('fp-sort', sort, SORT_WAREN, 'Waren ordnen') : ''}<div class="fp-rollt" data-key="w-${sort}">${bau}${l.length ? gruppen(l, zeile) : '<p class="fp-hilf">Gerade ist mit nichts Gewinn zu machen.</p>'}${mehr}</div>`;
}

// ---------- Orte ----------

export function ortZeile(state: GameState, s: Ship, ware: string, a: Angebot, art: 'kauf' | 'verkauf', an: boolean, mitSektor: boolean): string {
  const { q } = a, teile = [mitSektor && a.sector !== s.sector ? SECTOR_MAP[a.sector].name : '', fmtDur(a.sek), mengeText(state, q.ort, ware, art), q.vermutet ? 'Preis geschätzt' : q.alter > 600 ? `Preis von vor ${fmtDur(q.alter)}` : ''].filter(Boolean);
  const rechts = q.eigen ? (art === 'kauf' ? `${fmtInt(q.menge)}<small>in deinem Lager</small>` : 'dein Lager') : `${cr(q.preis)}<small>${a.gewinn == null ? 'gerade nichts möglich' : `${plus(a.gewinn)} Gewinn`}</small>`;
  const takt = umsatzText(state, q.ort, ware, art);
  return `<button class="fz ${q.eigen ? 'eigen' : art} ${an ? 'an' : ''} ${a.gewinn != null && a.gewinn <= 0 ? 'minus' : ''}" data-key="${esc(q.ort)}" aria-pressed="${an}" ${act('fp-ort', { k: q.ort, liste: 1 })}><i class="sl-lager" style="--f:${Math.round((q.voll ?? 0) * 100)}%"></i><span><b>${esc(kurz(state, q.ort, s.sector))}</b><small>${esc(teile.join(' · '))}</small>${takt ? `<small class="takt">${esc(takt)}</small>` : ''}</span><em>${rechts}</em></button>`;
}

const SORT_ORTE: [OrtSort, string][] = [['gewinn', 'Gewinn'], ['preis', 'Preis'], ['nah', 'Nähe'], ['name', 'A bis Z']];

export function ortListe(state: GameState, s: Ship, ware: string, l: Angebot[], art: 'kauf' | 'verkauf', gewaehlt: Ort[]): string {
  const g = ruhig(`o:${s.id}:${art}:${ansicht.orte}`, ordneOrte(state, l, ansicht.orte, art, s.sector), (a) => a.q.ort);
  return `${wahlReihe('fp-sort-ort', ansicht.orte, SORT_ORTE, 'Orte ordnen')}<div class="fp-rollt" data-key="o-${art}-${ansicht.orte}">${gruppen(g, (a) => ortZeile(state, s, ware, a, art, gewaehlt.includes(a.q.ort), ansicht.orte !== 'nah'))}</div>`;
}

/** Leiste unter der Karte: In welchem Sektor gibt es etwas? Tippen zeigt ihn */
export function sektorLeiste(state: GameState, l: Angebot[], art: 'kauf' | 'verkauf', zeigt: string, hier: string): string {
  const sek = jeSektor(state, l, art, hier);
  if (sek.length < 2 && sek.every((x) => x.sector === zeigt)) return '';
  if (!sek.some((x) => x.sector === zeigt)) sek.unshift({ sector: zeigt, n: 0, best: null });
  return `<div class="fp-sektoren" role="group" aria-label="Sektor zeigen">${sek.map((x) => `<button class="${x.sector === zeigt ? 'an' : ''}" data-key="${x.sector}" aria-pressed="${x.sector === zeigt}" ${act('fp-sektor', { k: x.sector })}><b>${esc(SECTOR_MAP[x.sector].name)}</b><small>${!x.n ? 'nichts' : x.best == null ? 'dein Lager' : `${x.n} ${art === 'kauf' ? 'Verkäufer, ab' : 'Käufer, bis'} ${fmtCr(x.best)}`}</small></button>`).join('')}</div>`;
}

// ---------- Abbaufelder ----------

export interface FeldAngebot { f: Feld; r: ReturnType<typeof rechneMiner> }
/** Je Sektor und Rohstoff ein Feld, dazu Felder ohne Schürfrecht als Hinweis */
export const feldAngebote = (state: GameState, s: Ship): FeldAngebot[] => gemerkt('feld', kopf(state, s), () => [...new Map(felder(state, s).map((f) => [f.sector + f.ware, f])).values()].map((f) => ({ f, r: f.frei ? rechneMiner(state, s, f.sector, f.ware, null) : null })));

/** Leiste unter der Karte für Miner: In welchem Sektor darf dieses Schiff abbauen? */
export function feldLeiste(state: GameState, s: Ship, zeigt: string): string {
  const n = new Map<string, number>([[zeigt, 0]]);
  for (const { f } of feldAngebote(state, s)) if (f.frei) n.set(f.sector, (n.get(f.sector) ?? 0) + 1);
  return n.size < 2 ? '' : `<div class="fp-sektoren" role="group" aria-label="Sektor zeigen">${[...n].map(([id, z]) => `<button class="${id === zeigt ? 'an' : ''}" data-key="${id}" aria-pressed="${id === zeigt}" ${act('fp-sektor', { k: id })}><b>${esc(SECTOR_MAP[id].name)}</b><small>${!z ? 'nichts' : z === 1 ? '1 Rohstoff' : `${z} Rohstoffe`}</small></button>`).join('')}</div>`;
}

const SORT_FELD: [WarenSort, string][] = [['minute', 'Je Minute'], ['nah', 'Nähe'], ['name', 'A bis Z']];
export function feldListe(state: GameState, s: Ship): string {
  const sort: WarenSort = ansicht.waren === 'nah' || ansicht.waren === 'name' ? ansicht.waren : 'minute';
  const l = [...feldAngebote(state, s)], min = (a: FeldAngebot): number => (a.r ? a.r.erloes / a.r.sek : -1);
  l.sort((a, b) => (sort === 'name' ? WARES[a.f.ware].name.localeCompare(WARES[b.f.ware].name, 'de') || min(b) - min(a) : min(b) - min(a)));
  const g: Gruppe<FeldAngebot>[] = sort !== 'nah' ? [{ titel: '', zeilen: l }] : [...new Set([s.sector, ...l.map((x) => x.f.sector)])].map((sec) => ({ titel: SECTOR_MAP[sec].name, zeilen: l.filter((x) => x.f.sector === sec) })).filter((x) => x.zeilen.length);
  return `${wahlReihe('fp-sort', sort, SORT_FELD, 'Felder ordnen')}<div class="fp-rollt" data-key="f-${sort}">${gruppen(g, ({ f, r }) => warenZeile(f.ware, `<small>${sort === 'nah' ? '' : `${esc(SECTOR_MAP[f.sector].name)} · `}${f.frei ? `Feld ${Math.round(f.vorrat * 100)} % voll` : 'kein Schürfrecht'}</small>`, !f.frei ? '' : r ? (sort === 'minute' ? `${plus((r.erloes * 60) / r.sek)}<small>je Minute</small>` : `${plus(r.erloes)}<small>in ${fmtDur(r.sek)}</small>`) : '<small>kein Käufer</small>', { feld: f.sector }, f.frei ? '' : 'aus'))}</div>`;
}
