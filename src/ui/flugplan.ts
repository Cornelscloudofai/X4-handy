// Der Flugplan: ein Satz sagt, was ein Schiff tun soll („Bringt Energiezellen vom Handelsposten zum Siliziumwerk, immer
// wieder“). Jedes farbige Wort ist ein Knopf. Orte tippt man auf der Karte an – dort stehen die Preise als Schilder an den
// Stationen. Er ersetzt die früheren Fenster für Kauf, Verkauf, Route, Lieferauftrag, Laderaum und Sektorbefehl.
import { SECTOR_MAP, gatesOf } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { WARES } from '../data/wares';
import type { Flugplan } from '../engine/actions';
import { abnehmer, auftragVon, ausblick, besterWeg, felder, fuellung, istEigen, minenKaeufer, ortPlatz, ortZiel, quellen, rechne, rechneMiner, zielOrt, type Fahrt, type Ort, type Rechnung, type Stelle } from '../engine/fahrt';
import { expectedCargo } from '../engine/fleet';
import { knownSectors, stationById } from '../engine/logistics';
import type { GameState, Ship } from '../engine/types';
import { classSpriteUrl } from '../render/shipArt';
import { mengeText, rechnerHtml } from './computer';
import { esc } from './dom';
import { fmtDur, fmtInt } from './format';
import { icon } from './icons';
import { vermutet } from '../engine/intel';
import { aufzaehlung, der, gross, kurz, vom, zum } from './orte';
import { wenFragen } from './fuehrung';
import { offen } from '../engine/guide';
import type { UIState } from './uistate';
import { act, angeboteFuer, ansicht, cr, feldLeiste, feldListe, minenAngeboteFuer, ortListe, plus, sektorLeiste, warenListe } from './flugplanListen';
import { SEITEN, verteile, type Platz, type Schildmass } from './schildPlatz';

export { fliegtSchon, gebraucht, geschaefteFuer } from './flugplanListen';

export interface FlugplanUI {
  ship: string;
  ware: string | null;
  von: Ort | null;
  nach: Ort[];
  oft: boolean;
  pct: number;
  low: 'pause' | 'end';
  /** Rückladung mitnehmen, wenn sie sich lohnt */
  rueck?: boolean;
  menge?: number;
  auftrag?: number;
  /** Die Ware liegt schon im Laderaum */
  ladung?: boolean;
  /** Miner: Sektor des Felds */
  feld?: string | null;
  /** alle Waren zeigen, auch ohne Gewinn */
  alle?: boolean;
  /** weitere Möglichkeiten aufgeklappt */
  mehr?: boolean;
  /** Liste der Schiffe offen */
  wahl?: boolean;
  /** Der Plan ist fertig, aber dieser Ort wird gerade noch einmal ausgesucht; der bisherige gilt, bis ein anderer angetippt ist */
  suche?: 'von' | 'nach';
  /** Der nächste Käufer kommt zu den bisherigen dazu, statt sie zu ersetzen */
  dazu?: boolean;
  /** Schild, das nur als Punkt zu sehen war und angetippt wurde: steht jetzt ausgeschrieben da */
  zeig?: Ort;
  /** Was vor dem Wechsel der Ware im Plan stand (für „Zurück“) */
  vorher?: Pick<FlugplanUI, 'ware' | 'von' | 'nach' | 'menge' | 'feld' | 'oft'>;
}

/** Was gerade zu tun ist. Danach richtet sich, wie viel Platz Karte und Plan bekommen und welche Schilder zu sehen sind */
export type PlanSchritt = 'schiff' | 'ware' | 'feld' | 'von' | 'nach' | 'fertig';
export function schrittVon(state: GameState, fp: FlugplanUI): PlanSchritt {
  const s = flugplanShip(state, fp);
  if (fp.wahl) return 'schiff';
  if (s && istMiner(s)) return !fp.ware || !fp.feld ? 'feld' : fp.suche === 'nach' ? 'nach' : 'fertig';
  if (!fp.ware) return 'ware';
  if (!fp.ladung && (!fp.von || fp.suche === 'von')) return 'von';
  return !fp.nach.length || fp.suche === 'nach' ? 'nach' : 'fertig';
}
export const suchtOrt = (p: PlanSchritt): boolean => p === 'von' || p === 'nach' || p === 'feld';

/** Aussehen: „klar“ (feine Linien auf Glas) oder „bord“ (alter Bordrechner mit Leuchtschrift) */
export type FlugplanStil = 'klar' | 'bord';
const STIL_KEY = 'x4-sektorbau-flugplan-stil';
let stil: FlugplanStil = (() => { try { return globalThis.localStorage?.getItem(STIL_KEY) === 'bord' ? 'bord' : 'klar'; } catch { return 'klar'; } })();
export const flugplanStil = (): FlugplanStil => stil;
export function setFlugplanStil(s: FlugplanStil): void {
  stil = s;
  try { globalThis.localStorage?.setItem(STIL_KEY, s); } catch { /* Speicher nicht verfügbar */ }
}

export const flugplanShip = (state: GameState, fp: FlugplanUI): Ship | undefined => state.ships.find((s) => s.id === fp.ship);
export const istMiner = (s: Ship): boolean => SHIP_MAP[s.cls].role === 'miner';
export const kannFlugplan = (s: Ship): boolean => !s.disabled && ['miner', 'trader'].includes(SHIP_MAP[s.cls].role);
/** In den ersten Aufgaben sucht man die Orte selbst auf der Karte; später schlägt der Plan den besten Weg gleich vor */
const schlaegtVor = (state: GameState): boolean => offen(state, 'vorschlag');

// ---------- Öffnen und Ergänzen ----------

/** Im zweiten Kapitel stellt man selbst von „einmal“ auf „immer wieder“ um */
const lerntOft = (state: GameState): boolean => !!state.guide && state.story.id === 'z-immer' && !state.ships.some((s) => s.route);

export function neuerFlugplan(state: GameState, ui: UIState, shipId: string, vor: Partial<FlugplanUI> = {}): FlugplanUI | null {
  const s = state.ships.find((x) => x.id === shipId);
  if (!s || !kannFlugplan(s)) return null;
  const fp: FlugplanUI = { ship: s.id, ware: null, von: null, nach: [], oft: ui.fpOft ?? (offen(state, 'oft') && !lerntOft(state)), pct: 10, low: 'pause', rueck: offen(state, 'mehr'), ...vor };
  if (istMiner(s)) {
    const o = s.sectorOrder;
    if (o) { fp.ware = o.ware; fp.feld = o.sector; fp.nach = o.to ? [o.to] : []; }
    fp.oft = true;
    return fp;
  }
  const leer = !fp.ware && fp.auftrag == null;
  const cargo = leer ? expectedCargo(s) : null;
  if (cargo) { fp.ladung = true; fp.ware = cargo.ware; fp.menge = cargo.amount; fp.oft = false; }
  else if (leer && s.mode === 'route' && s.route) {
    const r = s.route;
    Object.assign(fp, { ware: r.ware, von: zielOrt(r.from), nach: [r.to, ...(r.alt ?? [])].map(zielOrt), oft: true, pct: Math.round((r.minMargin ?? 0) * 100), low: r.onLow ?? 'pause', rueck: !!r.rueck });
  }
  // Einmalige Fahrt ist vorbei: Der letzte Plan steht wieder da, meistens will man ihn nur leicht ändern
  else if (leer && ui.fpLetzt?.[s.id]) Object.assign(fp, ui.fpLetzt[s.id], { nach: [...ui.fpLetzt[s.id].nach] });
  ergaenze(state, fp);
  return fp;
}

/** Was sich von selbst ergibt: einziger Verkäufer, einziger Käufer, sonst (nach den ersten Aufgaben) der beste Weg */
export function ergaenze(state: GameState, fp: FlugplanUI): void {
  const s = flugplanShip(state, fp);
  if (!s || istMiner(s)) return;
  const c = auftragVon(state, fp);
  if (c) { fp.ware = c.ware; fp.nach = [c.market ?? c.sector]; fp.oft = false; }
  if (!fp.ware) return;
  if (!fp.ladung) {
    const q = quellen(state, s, fp.ware);
    if (fp.von && !q.some((x) => x.ort === fp.von) && s.route?.ware !== fp.ware) fp.von = null;
    if (!fp.von && q.length === 1) fp.von = q[0].ort;
    if (!fp.von && schlaegtVor(state)) fp.von = besterWeg(state, s, fp.ware, null, fp.nach[0] ?? null, fp.auftrag)?.von ?? null;
    if (!fp.von) { if (!c) fp.nach = []; return; }
  }
  if (c) return;
  const v = abnehmer(state, s, fp.ware, fp.von);
  fp.nach = fp.nach.filter((o) => o !== fp.von);
  if (!fp.nach.length && v.length === 1) fp.nach = [v[0].ort];
  if (!fp.nach.length && schlaegtVor(state)) { const b = fp.ladung ? v.find((x) => !x.eigen)?.ort : besterWeg(state, s, fp.ware, fp.von, null)?.nach; if (b) fp.nach = [b]; }
}

/** Lassen sich noch Käufer dazunehmen? Bis zu drei; das Schiff fliegt dann zu dem, der gerade am meisten zahlt */
export function darfDazu(state: GameState, fp: FlugplanUI): boolean {
  const s = flugplanShip(state, fp);
  return !!s && !istMiner(s) && !!fp.ware && fp.oft && fp.auftrag == null && !fp.ladung && offen(state, 'kaeufer') && fp.nach.length > 0 && fp.nach.length < 3 && !fp.nach.some(istEigen)
    && abnehmer(state, s, fp.ware, fp.von).some((x) => !x.eigen && !fp.nach.includes(x.ort));
}

/** Tippen auf ein Schild, eine Zeile der Liste oder eine Station, solange der Plan offen ist */
export function tippOrt(state: GameState, ui: UIState, fp: FlugplanUI, ort: string): boolean {
  const s = flugplanShip(state, fp);
  if (!s) return false;
  const schritt = schrittVon(state, fp), gewaehlt = (): true => { fp.suche = undefined; fp.dazu = undefined; fp.zeig = undefined; return true; };
  if (ort.startsWith('feld:')) {
    if (schritt === 'fertig') { Object.assign(fp, { vorher: merke(fp), ware: null, feld: null, nach: [] }); return true; }
    const f = felder(state, s).find((x) => x.id === ort.slice(5));
    if (!f || !f.frei) return false;
    fp.ware = f.ware; fp.feld = f.sector; fp.nach = [];
    return gewaehlt();
  }
  if (ort.startsWith('tor:')) { ui.sector = ort.slice(4); return true; }
  if (!fp.ware) return false;
  // Fertiger Plan: Ein Tipp auf eins der beiden Schilder heißt „das möchte ich ändern“
  if (schritt === 'fertig') {
    if (ort === fp.von && quellen(state, s, fp.ware).length > 1) { fp.suche = 'von'; return true; }
    if (fp.nach.includes(ort) && fp.auftrag == null) { fp.suche = 'nach'; return true; }
    return false;
  }
  if (istMiner(s)) {
    if (!fp.feld || !minenKaeufer(state, s, fp.feld, fp.ware).some((x) => x.ort === ort)) return false;
    fp.nach = [ort];
    return gewaehlt();
  }
  if (schritt === 'von') {
    if (!quellen(state, s, fp.ware).some((x) => x.ort === ort)) return false;
    fp.von = ort;
    if (fp.auftrag == null) { const v = abnehmer(state, s, fp.ware, ort); fp.nach = fp.nach.filter((o) => v.some((x) => x.ort === o)); }
    ergaenze(state, fp);
    return gewaehlt();
  }
  const v = abnehmer(state, s, fp.ware, fp.von).find((x) => x.ort === ort);
  if (!v) { if (ort !== fp.von || quellen(state, s, fp.ware).length < 2) return false; fp.suche = 'von'; return true; }
  // Noch einmal angetippt: von mehreren Käufern fällt dieser weg, der einzige bleibt
  if (fp.nach.includes(ort)) { if (fp.nach.length > 1) fp.nach = fp.nach.filter((o) => o !== ort); return gewaehlt(); }
  if (fp.dazu || (fp.nach.length > 1 && !v.eigen)) {
    if (v.eigen || !darfDazu(state, fp)) return false;
    fp.nach = [...fp.nach, ort];
  } else fp.nach = [ort];
  return gewaehlt();
}
export const merke = (fp: FlugplanUI): FlugplanUI['vorher'] => ({ ware: fp.ware, von: fp.von, nach: [...fp.nach], menge: fp.menge, feld: fp.feld, oft: fp.oft });

export const fahrtVon = (fp: FlugplanUI): Fahrt => ({ ware: fp.ware!, von: fp.von, nach: fp.nach, auftrag: fp.auftrag, ladung: fp.ladung, menge: fp.oft ? undefined : fp.menge, oft: fp.oft });
export const planVon = (fp: FlugplanUI): Flugplan => ({ ware: fp.ware!, von: fp.von ? ortZiel(fp.von) : null, nach: fp.nach.map(ortZiel), oft: fp.oft, pct: fp.pct, low: fp.low, rueck: fp.rueck, menge: fp.menge, auftrag: fp.auftrag, ladung: fp.ladung });
export function rechnungVon(state: GameState, fp: FlugplanUI): Rechnung | null {
  const s = flugplanShip(state, fp);
  return s && fp.ware && !istMiner(s) && fp.nach.length && (fp.von || fp.ladung) ? rechne(state, s, fahrtVon(fp)) : null;
}

/** Bliebe von einer „immer wieder“-Strecke schon jetzt weniger übrig als verlangt? Dann stünde das Schiff gleich wieder */
export function gleichPause(fp: FlugplanUI, r: Rechnung | null): number | null {
  if (!fp.oft || !r || r.kosten <= 0 || istEigen(r.ziel) || fp.nach.some(istEigen)) return null;
  const p = Math.floor((r.gewinn / r.kosten) * 100);
  return p < fp.pct ? p : null;
}

// ---------- Der Satz ----------

/** Was ein Schiff gerade dauerhaft tut, in einem Satz; null = es hat keinen Plan und wartet */
export function planSatz(state: GameState, s: Ship): string | null {
  const c = SHIP_MAP[s.cls], sec = s.sector;
  if (c.role === 'miner') {
    const o = s.sectorOrder;
    if (o) return `Baut ${WARES[o.ware].name} in ${SECTOR_MAP[o.sector].name} ab und bringt es ${o.to ? zum(state, o.to, o.sector) : 'dem besten Käufer'}.`;
    const h = stationById(state, s.home);
    return h ? `Baut ab, was ${h.name} braucht.` : null;
  }
  if (c.role !== 'trader') return null;
  if (s.mode === 'route' && s.route) {
    const r = s.route, ziele = [r.to, ...(r.alt ?? [])].map((e) => zum(state, zielOrt(e), sec));
    return `Bringt ${WARES[r.ware].name} ${vom(state, zielOrt(r.from), sec)} ${ziele.join(' oder ')}, immer wieder${r.rueck ? ', und nimmt auf dem Rückweg Fracht mit' : ''}.`;
  }
  const j = s.job ?? s.orders?.[0];
  if (j?.manual && !j.explore && !j.hold) return `Bringt ${fmtInt(j.amount)} ${WARES[j.ware].name} ${j.fromHold ? '' : vom(state, zielOrt(j.from), sec) + ' '}${zum(state, zielOrt(j.to), sec)}, einmal.`;
  if (s.sectorOrder) return `Handelt selbst mit ${WARES[s.sectorOrder.ware].name} in ${SECTOR_MAP[s.sectorOrder.sector].name}.`;
  const h = stationById(state, s.home);
  if (h) return `Arbeitet für ${h.name}: holt, was fehlt, und verkauft, was übrig ist.`;
  if (s.cargo && s.holdCargo) return `Wartet mit ${fmtInt(s.cargo.amount)} ${WARES[s.cargo.ware].name} an Bord.`;
  return null;
}
/** Wartet dieses Schiff auf den Spieler? */
export const wartet = (state: GameState, s: Ship): boolean => kannFlugplan(s) && !s.job && !s.anflug && state.steuer?.ship !== s.id && !s.orders?.length && (planSatz(state, s) == null || !!s.holdCargo);

/** Warum die Strecke gerade ruht – in Alltagssprache statt „Route pausiert: Gewinn 7 % unter 10 %“ */
export function pausenGrund(state: GameState, s: Ship): string | null {
  if (s.mode !== 'route' || !s.route || s.job || !s.routeNote?.startsWith('Route pausiert')) return null;
  const m = s.routeNote.match(/Gewinn (-?\d+) %/);
  const p = m ? Number(m[1]) : 0, ware = WARES[s.route.ware].name, von = zielOrt(s.route.from), nach = zielOrt(s.route.to);
  // Zwei Gründe gibt es: Der Käufer hat genug, oder der Verkäufer hat kaum noch etwas und verlangt mehr
  const teuer = !istEigen(von) && !istEigen(nach) && fuellung(state, nach, s.route.ware) < 0.5 && fuellung(state, von, s.route.ware) < 0.5;
  return `Macht Pause, weil gerade ${p <= 0 ? 'nichts' : `kaum etwas (${p} %)`} übrig bleibt. ${teuer ? `${gross(der(state, von, s.sector))} verlangt zu viel für ${ware}.` : `${gross(der(state, nach, s.sector))} hat genug ${ware}.`}`;
}

function wort(k: string, text: string | null, leer: string, jetzt: boolean, art = ''): string {
  // kein <button>: Knöpfe brechen im Fließtext nicht um
  return `<span role="button" tabindex="0" class="fw ${text ? art : 'leer'} ${jetzt ? 'jetzt' : ''}" ${act('fp-wort', { k })}>${esc(text ?? leer)}</span>`;
}

function satz(state: GameState, fp: FlugplanUI, s: Ship, schritt: PlanSchritt): string {
  const sec = s.sector;
  if (istMiner(s)) {
    const f = fp.ware && fp.feld ? `${WARES[fp.ware].name} in ${SECTOR_MAP[fp.feld].name}` : null;
    return `Baut ${wort('ware', f, 'welchen Rohstoff?', !f, 'k')} ab und bringt es ${wort('nach', !f ? null : fp.nach[0] ? zum(state, fp.nach[0], fp.feld!) : 'dem besten Käufer', 'wohin?', false, 'v')}.`;
  }
  const w = fp.ware ? WARES[fp.ware].name : null, sucht = suchtOrt(schritt);
  const ziele = fp.nach.map((o) => zum(state, o, sec)).join(' oder ');
  const kopf = fp.ladung ? `Bringt die Ladung, <b>${fmtInt(fp.menge ?? 0)} ${esc(w ?? '')}</b>,` : `Bringt ${wort('ware', w, 'welche Ware?', !w)} ${wort('von', fp.von && vom(state, fp.von, sec), 'von wo?', schritt === 'von', 'k')}`;
  let t = `${kopf} ${wort('nach', ziele || null, 'wohin?', schritt === 'nach', 'v')}`;
  // Beim Aussuchen eines Orts zählt nur dieser Teil, der Rest des Satzes macht der Karte Platz
  if (sucht) return t + '.';
  if (fp.auftrag == null && !fp.ladung && offen(state, 'oft')) {
    t += `, ${wort('oft', fp.oft ? 'immer wieder' : 'einmal', '', false, 'o')}`;
    if (schritt === 'fertig' && fp.oft && !fp.nach.some(istEigen) && !(fp.von && istEigen(fp.von))) t += `, solange ${wort('pct', `${fp.pct}\u00a0%`, '', false, 'o')} Gewinn übrig bleiben`;
    if (schritt === 'fertig' && fp.oft && offen(state, 'mehr')) t += `. Zurück fliegt es ${wort('rueck', fp.rueck ? 'mit Fracht, wenn sich etwas lohnt' : 'leer', '', false, 'o')}`;
  }
  return t + '.';
}

// ---------- Teile des Bildschirms ----------

function grenzText(state: GameState, fp: FlugplanUI, s: Ship, r: Rechnung): string {
  const p = gleichPause(fp, r);
  if (p != null && r.gewinn >= 0) return `<span class="warnt">Das sind nur ${p} % Gewinn. Das Schiff würde gleich Pause machen, bis sich die Preise erholt haben.</span>`;
  if (!r.grenze) return '';
  const soll = Math.min(fp.menge ?? r.passt, r.passt), q = `${fmtInt(r.n)} von ${fmtInt(soll)} Stück`;
  if (r.grenze === 'geld') return `Dein Geld reicht für ${q}.${soll === r.passt ? ' Der Rest vom Laderaum bleibt leer.' : ''}`;
  if (r.grenze === 'bestand') return `${gross(der(state, fp.von!, s.sector))} kann dir gerade nur ${q} abgeben.`;
  if (r.grenze === 'lohnt') return `Es lädt nur ${q}. Bei jedem weiteren würde der Preis so weit fallen, dass nichts übrig bleibt.${r.andere >= 1 ? ` Andere Schiffe bringen auch schon ${fmtInt(r.andere)} Stück dorthin.` : ''}`;
  return `${gross(der(state, r.ziel, s.sector))} hat ${r.andere >= 1 ? `bei deiner Ankunft nur noch Platz für ${q}, weil andere Schiffe schon ${fmtInt(r.andere)} Stück dorthin bringen` : `gerade nur Platz für ${q}`}.`;
}

/** Was der Abnehmer daraus macht („Die Metallhütte macht daraus Hüllenteile“) */
export function wirdZu(state: GameState, ort: Ort, ware: string): string[] {
  const eco = state.npcEco?.[ort];
  return eco ? Object.keys(eco.prod).filter((w) => WARES[w].inputs.some((i) => i.ware === ware)) : [];
}

function kurs(state: GameState, fp: FlugplanUI, s: Ship, r: Rechnung): string {
  const stueck = (o: Ort, art: 'kauf' | 'verkauf'): string => { const t = fp.auftrag == null ? mengeText(state, o, fp.ware!, art) : ''; return t ? `<span>${esc(t)}</span>` : ''; };
  const fremd = [fp.ladung ? null : fp.von, r.ziel].filter((o): o is string => !!o && !istEigen(o) && vermutet(state, o));
  const eigenZiel = istEigen(r.ziel), nEinheit = `<b>${fmtInt(r.n)}</b> Stück`;
  const von = fp.ladung ? `<div class="fp-halt k"><i></i><b>Im Laderaum</b></div>`
    : `<div class="fp-halt k"><i></i><b>${esc(kurz(state, fp.von!, s.sector))}</b><em>${r.kosten > 0 ? cr(-r.kosten) : 'eigenes Lager'}</em>${stueck(fp.von!, 'kauf')}</div>`;
  return `<div class="fp-kurs">${von}<div class="fp-strecke"><i></i><span>${nEinheit}</span><span>${fmtDur(r.sek)}</span></div>
    <div class="fp-halt v"><i></i><b>${esc(kurz(state, r.ziel, s.sector))}</b><em>${eigenZiel ? 'ins eigene Lager' : plus(r.erloes)}</em>${stueck(r.ziel, 'verkauf')}</div></div>
    ${eigenZiel ? '' : `<div class="fp-rest ${r.gewinn < 0 ? 'minus' : ''}"><span>${r.gewinn < 0 ? 'Du zahlst drauf' : 'Bleibt für dich übrig'}</span><b>${plus(r.gewinn)}</b></div>`}${fremd.length ? `<p class="fp-geschaetzt">Bei ${esc(aufzaehlung(fremd.map((o) => kurz(state, o, s.sector))))} warst du noch nie. Preis und Menge sind geschätzt, genau weißt du es nach dem Andocken.</p>` : ''}`;
}

/** Balken der nächsten Fahrten: Das Lager des Käufers füllt sich, der Preis sinkt */
export function ausblickHtml(state: GameState, s: Ship, f: Fahrt, pct: number): string {
  const a = ausblick(state, s, f, pct / 100);
  if (!a) return '';
  const top = Math.max(1, ...a.gewinne), n = a.gewinne.length;
  if (!n) return `<div class="fp-aus"><p>Das lohnt sich gerade nicht. Das Schiff wartet, bis wieder mehr Gewinn übrig bleibt.</p></div>`;
  const wer = a.ende === 'leer' ? `gibt ${der(state, f.von!, s.sector)} nichts mehr billig ab` : f.nach.length > 1 ? 'haben alle Käufer genug' : `hat ${der(state, f.nach[0], s.sector)} genug`;
  const text = a.ende ? `${n === 1 ? 'Nach der ersten Fahrt' : `Nach etwa ${n} Fahrten`} ${wer}.` : 'Das geht noch lange so weiter.';
  return `<div class="fp-aus"><div class="fp-balken" aria-hidden="true">${a.gewinne.map((g) => `<i style="--h:${Math.max(6, Math.round((g / top) * 100))}%"></i>`).join('')}</div>
    <p>${a.gewinne[n - 1] < a.gewinne[0] * 0.97 ? `Von Fahrt zu Fahrt weniger: zuletzt noch ${cr(a.gewinne[n - 1])}. ` : ''}${text}</p></div>`;
}

function minerKurs(state: GameState, fp: FlugplanUI, s: Ship): string {
  const r = rechneMiner(state, s, fp.feld!, fp.ware!, fp.nach[0] ?? null);
  if (!r) return '<p class="fp-hilf">Dafür gibt es gerade keinen Käufer.</p>';
  const zu = wirdZu(state, r.ziel, fp.ware!);
  return `<div class="fp-kurs"><div class="fp-halt k"><i></i><b>${esc(WARES[fp.ware!].name)}feld</b><em>kostet nichts</em></div><div class="fp-strecke"><i></i><span><b>${fmtInt(r.n)}</b> Stück</span><span>${fmtDur(r.sek)}</span></div>
    <div class="fp-halt v"><i></i><b>${esc(kurz(state, r.ziel, fp.feld!))}</b><em>${istEigen(r.ziel) ? 'ins eigene Lager' : plus(r.erloes)}</em></div></div>
    ${zu.length ? `<p class="fp-hilf">${gross(der(state, r.ziel, fp.feld!))} macht daraus ${aufzaehlung(zu.map((w) => esc(WARES[w].name)))}.</p>` : ''}`;
}

/** Schiffe, die für diesen Plan infrage kommen: wartende zuerst, dann nach Laderaum */
export function planSchiffe(state: GameState, ware: string | null, miner = false): Ship[] {
  return state.ships.filter((s) => kannFlugplan(s) && istMiner(s) === miner && (!ware || SHIP_MAP[s.cls].storage === WARES[ware].storage))
    .sort((a, b) => Number(wartet(state, b)) - Number(wartet(state, a)) || SHIP_MAP[b.cls].capacity - SHIP_MAP[a.cls].capacity);
}

function schiffWahl(state: GameState, s: Ship, ware: string | null): string {
  return `<div class="fp-schiffe">${planSchiffe(state, ware, istMiner(s)).map((x) => {
    const url = classSpriteUrl(x.cls);
    return `<button class="${x.id === s.id ? 'an' : ''}" data-key="${x.id}" ${act('fp-nimm', { id: x.id })}>${url ? `<img src="${url}" alt="">` : ''}<span><b>${esc(x.name)}</b><small>${esc(planSatz(state, x) ?? 'Wartet auf dich.')}</small></span></button>`;
  }).join('')}</div>`;
}

function mehrTeil(state: GameState, fp: FlugplanUI, s: Ship): string {
  if (!offen(state, 'mehr')) return '';
  const z: string[] = [];
  const passt = fp.ware && !istMiner(s) ? Math.floor(SHIP_MAP[s.cls].capacity / WARES[fp.ware].volume) : 0;
  const menge = Math.max(1, Math.min(fp.menge ?? (rechnungVon(state, fp)?.n || passt), passt));
  if (passt && !fp.oft && !fp.ladung && fp.auftrag == null) z.push(`<label class="fp-menge"><span>Menge: <b>${fmtInt(menge)}</b> von ${fmtInt(passt)}${fp.menge == null && menge < passt ? ' (so viel lohnt sich)' : ''}</span><input type="range" data-change="fp-menge" min="1" max="${passt}" step="1" value="${menge}" aria-label="Menge"></label>`);
  if (fp.oft && !istMiner(s)) z.push(`<button ${act('fp-low')}>Wenn der Gewinn darunter fällt: <b>${fp.low === 'pause' ? 'warten' : 'aufhören'}</b></button>`);
  if (!istMiner(s) && !s.home && fp.ware && fp.auftrag == null && !fp.ladung) z.push(`<button ${act('fp-selbst')}>In ${esc(SECTOR_MAP[s.sector].name)} selbst den besten Käufer für ${esc(WARES[fp.ware].name)} suchen lassen</button>`);
  if (fp.ware && fp.von && !istEigen(fp.von) && fp.auftrag == null && !fp.oft) z.push(`<button ${act('fp-nurkauf')}>Nur einkaufen und mit der Ladung warten</button>`);
  z.push(`<button ${act('home-modal', { id: s.id })}>${s.home ? `Arbeitet für ${esc(stationById(state, s.home)?.name ?? '')}. Ändern` : 'Für eine deiner Stationen arbeiten lassen'}</button>`);
  if (s.orders?.length) z.push(`<button ${act('open-ship', { id: s.id })}>Vorher stehen noch ${s.orders.length} Befehle an. Ansehen</button>`);
  return `<div class="fp-liste">${z.join('')}</div>`;
}

/** Karte und Liste nebeneinander haben nur quer Platz; hochkant schaltet man um. In den ersten Aufgaben gibt es nur die Karte */
export const zeigtListe = (state: GameState, schritt: PlanSchritt, quer: boolean): boolean => suchtOrt(schritt) && offen(state, 'handel') && (quer || ansicht.sicht === 'liste');

/** Ort aussuchen: unter der großen Karte nur das Nötigste, oder die Liste */
function ortWahl(state: GameState, ui: UIState, fp: FlugplanUI, s: Ship, schritt: PlanSchritt, liste: boolean): string {
  if (schritt === 'feld') {
    if (!felder(state, s).some((f) => f.frei)) return '<p class="fp-hilf">Hier gibt es kein Feld, das dieses Schiff abbauen darf.</p>';
    return liste ? feldListe(state, s) : `<p class="fp-hilf">Tippe auf der Karte ein Feld an.</p>${feldLeiste(state, s, ui.sector)}`;
  }
  const art = schritt === 'von' ? 'kauf' : 'verkauf', ware = WARES[fp.ware!].name;
  const l = istMiner(s) ? minenAngeboteFuer(state, s, fp.feld!, fp.ware!)
    : angeboteFuer(state, s, { ...fahrtVon(fp), ...(schritt === 'von' && fp.auftrag == null ? { nach: [] } : {}) }, art).filter((a) => !fp.dazu || !a.q.eigen);
  if (!l.length) return `<p class="fp-hilf">${art === 'kauf' ? `Gerade verkauft niemand, den du kennst, ${esc(ware)}.` : 'Gerade nimmt niemand diese Ware.'}</p>${mehrTeil(state, fp, s)}`;
  const gewaehlt = schritt === 'von' ? (fp.von ? [fp.von] : []) : fp.nach;
  const beste = istMiner(s) && fp.nach.length ? `<button class="fp-neben" ${act('fp-beste')}>Immer dem besten Käufer bringen</button>` : '';
  const mehrere = schritt === 'nach' && fp.nach.length > 1;
  const hilf = mehrere ? `Tippe einen deiner Käufer an, um ihn zu streichen${fp.nach.length < 3 ? ', oder einen neuen, um ihn dazuzunehmen' : '. Mehr als drei gehen nicht'}.` : fp.dazu ? 'Such noch einen Käufer aus. Das Schiff fliegt dann immer zu dem, der gerade am meisten zahlt.' : art === 'kauf' ? 'Tippe auf ein <b class="k">grünes Schild</b>. Dort wird eingekauft.' : 'Tippe auf ein <b class="v">gelbes Schild</b>. Dorthin geht die Ware.';
  if (liste) return `${fp.dazu || mehrere ? `<p class="fp-hilf">${hilf}</p>` : ''}${beste}${ortListe(state, s, fp.ware!, l, art, gewaehlt)}`;
  // Wer schon eine Weile dabei ist, sieht am blinkenden Wort im Satz, was fehlt; der Platz gehört der Karte
  return `${fp.dazu || mehrere || !offen(state, 'handel') ? `<p class="fp-hilf">${hilf}</p>` : ''}${beste}${sektorLeiste(state, l, art, ui.sector, s.sector)}`;
}

/** Die Strecke steht: was sie kostet und bringt */
function ergebnis(state: GameState, fp: FlugplanUI, s: Ship, r: Rechnung | null): string {
  if (istMiner(s)) return minerKurs(state, fp, s);
  if (!r || r.n < 1) return `<p class="fp-hilf">${r?.grenze === 'geld' ? 'Dafür reicht dein Geld nicht.' : r?.grenze === 'platz' ? `${gross(der(state, r.ziel, s.sector))} nimmt gerade nichts mehr an.` : 'Hier ist gerade nichts zu holen.'}${fp.oft ? ' Das Schiff wartet, bis es wieder geht.' : ''}</p>`;
  const g = grenzText(state, fp, s, r), zu = offen(state, 'ketten') ? wirdZu(state, r.ziel, fp.ware!) : [];
  return kurs(state, fp, s, r)
    + (g ? `<p class="fp-hilf">${g}</p>` : '')
    + (zu.length ? `<p class="fp-hilf">${gross(der(state, r.ziel, s.sector))} macht daraus ${aufzaehlung(zu.map((w) => esc(WARES[w].name)))}.</p>` : '')
    + (istEigen(r.ziel) ? `<p class="fp-hilf">Die Ware gehört dir und liegt dann in deinem Lager. Geld gibt es dafür nicht.</p>` : '')
    + (fp.oft && offen(state, 'lager') ? ausblickHtml(state, s, fahrtVon(fp), fp.pct) + rechnerHtml(state, s, fahrtVon(fp), fp.pct, darfDazu(state, fp)) : '');
}

export function flugplanHtml(state: GameState, ui: UIState, rat = false, quer = false): string {
  const fp = ui.fp, s = fp && flugplanShip(state, fp);
  if (!fp || !s) return '';
  const miner = istMiner(s), r = rechnungVon(state, fp), schritt = schrittVon(state, fp), sucht = suchtOrt(schritt), liste = zeigtListe(state, schritt, quer);
  const mitte = schritt === 'schiff' ? `<div class="fp-rollt" data-key="schiffe">${schiffWahl(state, s, fp.ware)}</div>`
    : schritt === 'ware' ? warenListe(state, fp, s, schlaegtVor(state))
      : sucht ? ortWahl(state, ui, fp, s, schritt, liste) : ergebnis(state, fp, s, r);
  const plan = planSatz(state, s), hatPlan = s.mode === 'route' || !!s.sectorOrder, url = classSpriteUrl(s.cls), c = auftragVon(state, fp);
  const geht = miner ? !!fp.ware && !!fp.feld : !!r && r.n >= 1;
  let unten = '', neben = '';
  if (schritt === 'fertig') {
    const schlecht = !miner && fp.auftrag == null && !fp.nach.some(istEigen) && (!r || r.gewinn <= 0 || gleichPause(fp, r) != null);
    neben = (schlecht ? `<button class="fp-neben" ${act('fp-wort', { k: 'nach' })}>Anderen Käufer suchen</button>` : '') + (darfDazu(state, fp) ? `<button class="fp-neben" ${act('fp-dazu')}>${icon('plus', 16)}Weiterer Käufer</button>` : '')
      + (offen(state, 'mehr') && !fp.mehr ? `<button class="fp-neben" ${act('fp-mehr')}>Mehr Möglichkeiten</button>` : '');
    neben = (neben ? `<div class="fp-neben-reihe">${neben}</div>` : '') + (fp.mehr ? mehrTeil(state, fp, s) : '');
    unten = `<div class="fp-fuss">${hatPlan && offen(state, 'mehr') ? `<button class="fp-halten" ${act('fp-halt')}>Anhalten</button>` : ''}<button class="fp-los" ${geht || fp.oft ? '' : 'disabled'} ${act('fp-los')}>${c?.status === 'offer' ? 'Annehmen und losfliegen' : s.cargo && !fp.ladung ? 'Danach so weiterfliegen' : 'Losfliegen'}</button></div>`;
  } else if (schritt === 'ware' && offen(state, 'mehr')) unten = `<button class="fp-heim" ${act('home-modal', { id: s.id })}>${s.home ? `Arbeitet für ${esc(stationById(state, s.home)?.name ?? '')}. Ändern` : 'Für eine Station arbeiten lassen'}</button>`;
  // Zurück geht es immer einen Schritt: zum fertigen Plan, zur vorherigen Ware oder zum Ort davor
  const zurueck = schritt === 'schiff' || !!fp.suche || (schritt === 'ware' || schritt === 'feld' ? !!fp.vorher : schritt === 'von' ? fp.auftrag == null : schritt === 'nach' && !fp.ladung);
  const sicht = sucht && !quer && offen(state, 'handel') ? `<div class="fp-sicht" role="group" aria-label="Orte zeigen als">${(['karte', 'liste'] as const).map((k) => `<button class="${(k === 'liste') === liste ? 'an' : ''}" aria-pressed="${(k === 'liste') === liste}" ${act('fp-sicht', { k })}>${k === 'karte' ? 'Karte' : 'Liste'}</button>`).join('')}</div>` : '';
  const name = planSchiffe(state, fp.ladung ? null : fp.ware, miner).length > 1 && !fp.ladung ? `<button class="fp-name" ${act('fp-schiff')} aria-expanded="${!!fp.wahl}"><small>Flugplan</small>${esc(s.name)}${icon('down', 16)}</button>` : `<span class="fp-name"><small>Flugplan</small>${esc(s.name)}</span>`;
  return `<section class="fp s-${schritt} ${(liste || schritt === 'ware') && offen(state, 'handel') ? 'voll' : ''} ${sucht ? 'sucht' : ''}" data-key="${s.id}" aria-label="Flugplan">
    <header class="fp-kopf">${zurueck ? `<button class="fp-zurueck" ${act('fp-zurueck')} aria-label="Zurück">${icon('back', 20)}</button>` : url ? `<img src="${url}" alt="">` : ''}${name}
      ${rat ? `<button class="fp-rat" ${act('fp-rat')}>${esc(wenFragen(state))} fragen</button>` : ''}${sicht}${sucht ? '' : `<button class="fp-stil" ${act('fp-stil')} aria-label="Anderes Aussehen: ${stil === 'klar' ? 'alter Bordrechner' : 'klare Anzeige'}">${icon('terminal', 19)}</button>`}<button class="fp-zu" ${act('fp-zu')} aria-label="Schließen">${icon('close', 20)}</button></header>
    ${c && !sucht ? `<p class="fp-hilf">Lieferauftrag: ${esc(gross(der(state, c.market ?? c.sector, s.sector)))} braucht ${fmtInt(c.amount - c.delivered)} ${esc(WARES[c.ware].name)} und zahlt ${cr(c.reward / c.amount)} je Stück.${plan && hatPlan ? ' Danach geht es mit dem bisherigen Plan weiter.' : ''}</p>` : ''}
    <p class="fp-satz">${satz(state, fp, s, schritt)}</p>
    <div class="fp-mitte" data-key="${schritt}">${mitte}${neben}</div>${unten}
  </section>`;
}

// ---------- Schilder auf der Karte ----------

export interface Schild {
  id: string;
  art: 'kauf' | 'verkauf' | 'eigen' | 'feld' | 'tor' | 'ort';
  /** Lage in Weltkoordinaten des gezeigten Sektors */
  x: number;
  z: number;
  name: string;
  wert: string;
  /** Was da ist oder noch hineinpasst („12.400 da“) */
  menge?: string;
  /** Lagerfüllung 0…1 */
  voll?: number | null;
  gewaehlt?: boolean;
  leise?: boolean;
  /** Preis stammt von früher */
  alt?: string;
  preis?: number;
  /** 1 = bestes Angebot, danach aufsteigend */
  rang?: number;
}

/**
 * Schilder für den gezeigten Sektor. Nur was zum Schritt gehört: beim Einkauf die Verkäufer, beim Verkauf die Käufer, beim
 * fertigen Plan allein die Strecke. Liegt ein Halt in einem anderen Sektor, hängt sein Schild am Sprungtor dorthin.
 */
export function schilder(state: GameState, ui: UIState): Schild[] {
  const fp = ui.fp, s = fp && flugplanShip(state, fp);
  if (!fp || !s) return [];
  const sec = ui.sector, out: Schild[] = [], belegt = new Set<string>(), fern = new Set<string>();
  const lager = offen(state, 'lager'), schritt = schrittVon(state, fp), miner = istMiner(s);
  const setze = (q: Stelle, art: 'kauf' | 'verkauf', gewaehlt: boolean): void => {
    let p = ortPlatz(state, q.ort);
    if (!p) return;
    const hier = p.sector === sec;
    if (!hier) {
      const g = torNach(state, sec, p.sector);
      if (!g) return;
      if (!gewaehlt || schritt !== 'fertig') { fern.add(g.to); return; }
      p = { sector: sec, x: g.x, z: g.z };
    }
    belegt.add(q.ort);
    out.push({ id: q.ort, art: q.eigen ? 'eigen' : art, x: p.x, z: p.z, name: kurz(state, q.ort, sec), wert: q.eigen ? (art === 'kauf' ? `${fmtInt(q.menge)} im Lager` : 'dein Lager') : (q.vermutet ? 'etwa ' : '') + cr(q.preis), voll: lager && !q.eigen && !q.vermutet ? q.voll : null, menge: lager && !q.eigen && fp.auftrag == null ? mengeText(state, q.ort, fp.ware!, art) : undefined, gewaehlt, preis: q.eigen ? undefined : q.preis, alt: q.vermutet ? 'geschätzt' : q.alter > 600 ? `vor ${fmtDur(q.alter)}` : undefined });
  };
  if (miner && schritt === 'feld') for (const f of felder(state, s)) {
    if (f.sector !== sec) { const g = f.frei && torNach(state, sec, f.sector); if (g) fern.add(g.to); continue; }
    out.push({ id: 'feld:' + f.id, art: 'feld', x: f.x, z: f.z, name: WARES[f.ware].name, wert: f.frei ? `${Math.round(f.vorrat * 100)} % voll` : 'kein Schürfrecht', leise: !f.frei });
  } else if (miner && fp.ware && fp.feld) {
    const f = SECTOR_MAP[fp.feld].fields.find((x) => x.ware === fp.ware);
    if (f && fp.feld === sec) out.push({ id: 'feld:' + f.id, art: 'feld', x: f.x, z: f.z, name: WARES[f.ware].name, wert: 'abbauen', gewaehlt: true });
    const l = minenKaeufer(state, s, fp.feld, fp.ware);
    for (const q of schritt === 'nach' ? l : l.filter((x) => x.ort === (fp.nach[0] ?? l[0].ort))) setze(q, 'verkauf', schritt !== 'nach' || fp.nach[0] === q.ort);
  } else if (fp.ware) {
    if (!fp.ladung) for (const q of quellen(state, s, fp.ware)) if (schritt === 'von' || q.ort === fp.von) setze(q, 'kauf', q.ort === fp.von);
    if (schritt !== 'von') for (const q of abnehmer(state, s, fp.ware, fp.von, fp.auftrag)) if (q.ort !== fp.von && (schritt === 'nach' ? !fp.dazu || !q.eigen : fp.nach.includes(q.ort))) setze(q, 'verkauf', fp.nach.includes(q.ort));
  }
  // Das beste Angebot behält immer Name und Preis
  const offene = out.filter((q) => !q.gewaehlt && q.preis != null && (q.art === 'kauf' || q.art === 'verkauf'));
  offene.sort((a, b) => (schritt === 'von' ? a.preis! - b.preis! : b.preis! - a.preis!));
  offene.forEach((q, i) => { q.rang = i + 1; });
  for (const q of out) if (q.id === fp.zeig) q.rang = -1;
  for (const to of fern) { const g = gatesOf(sec).find((x) => x.to === to)!; out.push({ id: 'tor:' + to, art: 'tor', x: g.x, z: g.z, name: SECTOR_MAP[to].name, wert: '' }); }
  return [...out, ...ortsnamen(state, sec, belegt)];
}

/** Namen der Stationen ohne Schild */
export function ortsnamen(state: GameState, sec: string, belegt = new Set<string>()): Schild[] {
  const d = SECTOR_MAP[sec], keys: Ort[] = [sec, ...d.npcStations.map((n) => n.id), ...state.stations.filter((x) => x.sector === sec).map((x) => 'st:' + x.id)];
  return keys.filter((k) => !belegt.has(k)).map((k) => { const p = ortPlatz(state, k)!; return { id: k, art: 'ort' as const, x: p.x, z: p.z, name: kurz(state, k, sec), wert: '' }; });
}

/** Tor im Sektor `sec`, durch das der kürzeste Weg nach `to` führt */
function torNach(state: GameState, sec: string, to: string): ReturnType<typeof gatesOf>[number] | undefined {
  const bekannt = new Set(knownSectors(state)), vor = new Map<string, string>([[sec, '']]), q = [sec];
  while (q.length) {
    const a = q.shift()!;
    if (a === to) break;
    for (const n of SECTOR_MAP[a].links) if (!vor.has(n) && (bekannt.has(n) || n === to)) { vor.set(n, a); q.push(n); }
  }
  let x = to;
  while (vor.get(x) && vor.get(x) !== sec) x = vor.get(x)!;
  return vor.get(x) === sec ? gatesOf(sec).find((g) => g.to === x) : undefined;
}

export function schilderHtml(list: Schild[]): string {
  return `<svg class="sl-linien" aria-hidden="true"><path class="an"/><path class="hof"/><path class="weg"/></svg><i class="sl-ich"></i>` + list.map((q) => q.art === 'ort'
    ? `<span class="sl-ort" data-key="${esc(q.id)}" data-sid="${esc(q.id)}">${esc(q.name)}</span>`
    : `<button class="sl ${q.art} ${q.gewaehlt ? 'gew' : ''} ${q.rang === 1 ? 'best' : ''} ${q.leise ? 'leise' : ''} ${q.alt ? 'alt' : ''}" data-key="${esc(q.id)}" data-sid="${esc(q.id)}" ${act('fp-ort', { k: q.id })} aria-label="${esc(q.art === 'tor' ? `Sprungtor nach ${q.name}` : `${q.name}: ${q.art === 'kauf' ? 'kaufen für ' : q.art === 'verkauf' ? 'zahlt ' : ''}${q.wert}${q.menge ? ', ' + q.menge : ''}`)}">${q.voll != null ? `<i class="sl-lager" style="--f:${Math.round(q.voll * 100)}%"></i>` : ''}<small>${esc(q.name)}</small>${q.wert ? `<b>${esc(q.wert)}</b>` : ''}${q.menge ? `<span class="sl-mg">${esc(q.menge)}</span>` : ''}${q.alt ? `<em>${esc(q.alt)}</em>` : ''}</button>`).join('');
}

const masse = new Map<string, Schildmass>();
let gemessen = '', plaetze = new Map<string, Platz>();
/** Größe jedes Schilds ganz und verkleinert: nur neu gemessen, wenn sich Schilder oder Schrift geändert haben */
export function messeSchilder(host: HTMLElement, list: Schild[]): void {
  const key = [stil, document.fonts?.status, getComputedStyle(host).zoom, ...list.map((q) => q.id + q.name + q.wert + (q.menge ?? '') + (q.alt ? 1 : 0) + (q.voll != null ? 1 : 0))].join('|');
  if (key === gemessen) return;
  gemessen = key;
  masse.clear();
  const els = [...host.querySelectorAll<HTMLElement>('[data-sid]')];
  els.forEach((e) => e.classList.remove('klein', 'punkt'));
  const gross = els.map((e): [number, number] => [e.offsetWidth, e.offsetHeight]);
  els.forEach((e) => e.classList.add('klein'));
  els.forEach((e, i) => masse.set(e.dataset.sid!, { gross: gross[i], klein: [e.offsetWidth, e.offsetHeight] }));
  els.forEach((e) => e.classList.remove('klein'));
}

/** Ist dieses Schild gerade nur ein Punkt, weil der Platz nicht reicht? */
export const nurPunkt = (id: string): boolean => plaetze.get(id)?.form === 'punkt';

/**
 * Schilder an ihre Stationen setzen (jedes Bild); wohin und wie groß, rechnet `verteile`. `oben`/`unten`/`b`: freier Bereich
 * zwischen Kopfzeile (oder Funk) und Flugplan.
 */
export function setzeSchilder(host: HTMLElement, list: Schild[], zuBild: (x: number, z: number) => [number, number], k: number, b: number, oben: number, unten: number): void {
  const els = new Map([...host.querySelectorAll<HTMLElement>('[data-sid]')].map((e) => [e.dataset.sid!, e])), B = b / k, O = oben / k, U = unten / k;
  plaetze = verteile(list.filter((q) => masse.has(q.id)).map((q) => {
    const [px, py] = zuBild(q.x, q.z), tor = q.art === 'tor', name = q.art === 'ort';
    return {
      id: q.id, mass: masse.get(q.id)!, muss: !tor && !name, abstand: name ? 10 : 15, rang: q.rang === -1 ? -1 : q.gewaehlt ? 0 : name ? 200 : tor ? 100 : q.rang ?? (q.leise ? 60 : 50),
      // Tore und die gewählte Strecke bleiben am Rand stehen, auch wenn sie gerade außerhalb liegen
      x: tor || q.gewaehlt ? Math.max(10, Math.min(B - 10, px / k)) : px / k, y: tor || q.gewaehlt ? Math.max(O + 8, Math.min(U - 8, py / k)) : py / k,
    };
  }), { l: 0, o: O, r: B, u: U }, plaetze);
  for (const [id, p] of plaetze) {
    const el = els.get(id);
    if (!el) continue;
    el.style.visibility = p.form === 'weg' ? 'hidden' : '';
    el.classList.toggle('klein', p.form === 'klein');
    el.classList.toggle('punkt', p.form === 'punkt');
    if (p.form === 'weg') continue;
    el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    const q = SEITEN[p.seite], [px] = zuBild(...(((l) => [l.x, l.z]) as (l: Schild) => [number, number])(list.find((x) => x.id === id)!));
    el.style.setProperty('--px', `${Math.max(9, Math.min(p.w - 9, px / k - p.x)).toFixed(1)}px`);
    el.classList.toggle('oben', !q.neben && !q.unten);
    el.classList.toggle('neben', !!q.neben);
  }
}
