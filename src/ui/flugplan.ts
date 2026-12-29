// Der Flugplan: ein Satz sagt, was ein Schiff tun soll („Bringt Energiezellen vom Handelsposten zum Siliziumwerk, immer
// wieder“). Jedes farbige Wort ist ein Knopf. Orte tippt man auf der Karte an – dort stehen die Preise als Schilder an den
// Stationen. Er ersetzt die früheren Fenster für Kauf, Verkauf, Route, Lieferauftrag, Laderaum und Sektorbefehl.
import { SECTOR_MAP, gatesOf } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { UNTRADED_WARES, WARES } from '../data/wares';
import type { Flugplan } from '../engine/actions';
import { buildMissing, hasDockFor } from '../engine/economy';
import { incoming } from '../engine/logistics';
import { abnehmer, auftragVon, ausblick, besterWeg, felder, fuellung, geschaefte, istEigen, minenKaeufer, ortPlatz, ortZiel, quellen, rechne, rechneMiner, zielOrt, type Fahrt, type Geschaeft, type Ort, type Rechnung, type Stelle } from '../engine/fahrt';
import { expectedCargo } from '../engine/fleet';
import { knownSectors, stationById } from '../engine/logistics';
import type { GameState, Ship } from '../engine/types';
import { classSpriteUrl } from '../render/shipArt';
import { esc } from './dom';
import { fmtCr, fmtDur, fmtInt } from './format';
import { icon } from './icons';
import { der, gross, kurz, vom, zum } from './orte';
import { wenFragen } from './fuehrung';
import { offen } from '../engine/guide';
import type { UIState } from './uistate';
import { wareIcon } from './wareIcons';

export interface FlugplanUI {
  ship: string;
  ware: string | null;
  von: Ort | null;
  nach: Ort[];
  oft: boolean;
  pct: number;
  low: 'pause' | 'end';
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
}

/** Aussehen: „klar“ (feine Linien auf Glas) oder „bord“ (alter Bordrechner mit Leuchtschrift) */
export type FlugplanStil = 'klar' | 'bord';
const STIL_KEY = 'x4-sektorbau-flugplan-stil';
let stil: FlugplanStil = (() => { try { return globalThis.localStorage?.getItem(STIL_KEY) === 'bord' ? 'bord' : 'klar'; } catch { return 'klar'; } })();
export const flugplanStil = (): FlugplanStil => stil;
export function setFlugplanStil(s: FlugplanStil): void {
  stil = s;
  try { globalThis.localStorage?.setItem(STIL_KEY, s); } catch { /* Speicher nicht verfügbar */ }
}

const act = (a: string, data: Record<string, string | number> = {}) =>
  `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
const cr = (n: number): string => `${n < 0 ? '−' : ''}${fmtInt(Math.abs(n))} Cr`;
const plus = (n: number): string => (n > 0 ? '+' : '') + cr(n);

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
  const fp: FlugplanUI = { ship: s.id, ware: null, von: null, nach: [], oft: ui.fpOft ?? (offen(state, 'oft') && !lerntOft(state)), pct: 10, low: 'pause', ...vor };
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
    Object.assign(fp, { ware: r.ware, von: zielOrt(r.from), nach: [r.to, ...(r.alt ?? [])].map(zielOrt), oft: true, pct: Math.round((r.minMargin ?? 0) * 100), low: r.onLow ?? 'pause' });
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
    if (!fp.von && (schlaegtVor(state) || c)) fp.von = besterWeg(state, s, fp.ware, null, fp.nach[0] ?? null, fp.auftrag)?.von ?? null;
    if (!fp.von) { if (!c) fp.nach = []; return; }
  }
  if (c) return;
  const v = abnehmer(state, s, fp.ware, fp.von);
  fp.nach = fp.nach.filter((o) => o !== fp.von);
  if (!fp.nach.length && v.length === 1) fp.nach = [v[0].ort];
  if (!fp.nach.length && schlaegtVor(state)) { const b = fp.ladung ? v.find((x) => !x.eigen)?.ort : besterWeg(state, s, fp.ware, fp.von, null)?.nach; if (b) fp.nach = [b]; }
}

/** Tippen auf ein Schild oder eine Station, solange der Plan offen ist */
export function tippOrt(state: GameState, ui: UIState, fp: FlugplanUI, ort: string): boolean {
  const s = flugplanShip(state, fp);
  if (!s) return false;
  if (ort.startsWith('feld:')) {
    const f = felder(state, s).find((x) => x.id === ort.slice(5));
    if (!f || !f.frei) return false;
    fp.ware = f.ware; fp.feld = f.sector; fp.nach = [];
    return true;
  }
  if (ort.startsWith('tor:')) { ui.sector = ort.slice(4); return true; }
  if (!fp.ware) return false;
  if (istMiner(s)) {
    if (!fp.feld || !minenKaeufer(state, s, fp.feld, fp.ware).some((x) => x.ort === ort)) return false;
    fp.nach = fp.nach[0] === ort ? [] : [ort];
    return true;
  }
  const q = fp.ladung ? [] : quellen(state, s, fp.ware);
  if (!fp.ladung && !fp.von) {
    if (!q.some((x) => x.ort === ort)) return false;
    fp.von = ort;
    ergaenze(state, fp);
    return true;
  }
  if (ort === fp.von) {
    if (q.length < 2) return false;
    fp.von = null;
    if (fp.auftrag == null) fp.nach = [];
    return true;
  }
  // Beim Lieferauftrag steht der Abnehmer fest, angetippt wird ein anderer Verkäufer
  if (fp.auftrag != null) { if (!q.some((x) => x.ort === ort)) return false; fp.von = ort; return true; }
  const v = abnehmer(state, s, fp.ware, fp.von).find((x) => x.ort === ort);
  if (!v) return false;
  if (fp.nach.includes(ort)) { if (fp.nach.length > 1) fp.nach = fp.nach.filter((o) => o !== ort); return true; }
  // „Immer wieder“: bis zu drei Käufer, verkauft wird an den, der gerade am meisten zahlt
  if (fp.oft && offen(state, 'kaeufer') && !v.eigen && fp.nach.length && fp.nach.length < 3 && !fp.nach.some(istEigen)) fp.nach = [...fp.nach, ort];
  else fp.nach = [ort];
  return true;
}

const fahrtVon = (fp: FlugplanUI): Fahrt => ({ ware: fp.ware!, von: fp.von, nach: fp.nach, auftrag: fp.auftrag, ladung: fp.ladung, menge: fp.oft ? undefined : fp.menge, oft: fp.oft });
export const planVon = (fp: FlugplanUI): Flugplan => ({ ware: fp.ware!, von: fp.von ? ortZiel(fp.von) : null, nach: fp.nach.map(ortZiel), oft: fp.oft, pct: fp.pct, low: fp.low, menge: fp.menge, auftrag: fp.auftrag, ladung: fp.ladung });
export function rechnungVon(state: GameState, fp: FlugplanUI): Rechnung | null {
  const s = flugplanShip(state, fp);
  return s && fp.ware && !istMiner(s) && fp.nach.length && (fp.von || fp.ladung) ? rechne(state, s, fahrtVon(fp)) : null;
}

/** Soll die Karte trotz fertiger Strecke alle Käufer zeigen? Ja, wenn sich die Strecke nicht (mehr) lohnt oder Vesh gerade um einen zweiten Käufer bittet */
export function suchtKaeufer(state: GameState, fp: FlugplanUI): boolean {
  if (fp.auftrag != null || !fp.nach.length || fp.nach.some(istEigen)) return false;
  if (state.guide && state.story.id === 'z-voll' && fp.oft && fp.nach.length < 2) return true;
  const r = rechnungVon(state, fp);
  return !!r && (r.gewinn <= 0 || gleichPause(fp, r) != null);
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
    return `Bringt ${WARES[r.ware].name} ${vom(state, zielOrt(r.from), sec)} ${ziele.join(' oder ')}, immer wieder.`;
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
export const wartet = (state: GameState, s: Ship): boolean => kannFlugplan(s) && !s.job && !s.orders?.length && (planSatz(state, s) == null || !!s.holdCargo);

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

function satz(state: GameState, fp: FlugplanUI, s: Ship): string {
  const sec = s.sector;
  if (istMiner(s)) {
    const f = fp.ware && fp.feld ? `${WARES[fp.ware].name} in ${SECTOR_MAP[fp.feld].name}` : null;
    return `Baut ${wort('ware', f, 'welchen Rohstoff?', !f, 'k')} ab und bringt es ${wort('nach', !f ? null : fp.nach[0] ? zum(state, fp.nach[0], fp.feld!) : 'dem besten Käufer', 'wohin?', false, 'v')}.`;
  }
  const w = fp.ware ? WARES[fp.ware].name : null;
  const ziele = fp.nach.map((o) => zum(state, o, sec)).join(' oder ');
  const kopf = fp.ladung ? `Bringt die Ladung, <b>${fmtInt(fp.menge ?? 0)} ${esc(w ?? '')}</b>,` : `Bringt ${wort('ware', w, 'welche Ware?', !w)} ${wort('von', fp.von && vom(state, fp.von, sec), 'von wo?', !!w && !fp.von, 'k')}`;
  let t = `${kopf} ${wort('nach', ziele || null, 'wohin?', !!w && (!!fp.von || !!fp.ladung) && !ziele, 'v')}`;
  if (fp.auftrag == null && !fp.ladung && offen(state, 'oft')) {
    t += `, ${wort('oft', fp.oft ? 'immer wieder' : 'einmal', '', false, 'o')}`;
    if (fp.oft && !fp.nach.some(istEigen) && !(fp.von && istEigen(fp.von))) t += `, solange ${wort('pct', `${fp.pct} %`, '', false, 'o')} Gewinn übrig bleiben`;
  }
  return t + '.';
}

// ---------- Teile des Bildschirms ----------

let merk: { t: number; key: string; list: Geschaeft[] } = { t: 0, key: '', list: [] };
/** Gute Geschäfte für dieses Schiff, höchstens alle 3 Sekunden neu gerechnet */
export function geschaefteFuer(state: GameState, s: Ship, oft = offen(state, 'oft')): Geschaeft[] {
  const now = performance.now(), key = s.id + ':' + state.seed + ':' + oft + ':' + Math.round(state.credits / 5000);
  if (merk.key !== key || now - merk.t > 3000) merk = { t: now, key, list: geschaefte(state, s, oft) };
  return merk.list;
}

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

function kachel(ware: string, unten: string, data: Record<string, string>, cls = ''): string {
  return `<button class="fk ${cls}" data-key="${esc(ware)}${data.st ?? ''}" ${act('fp-ware', { ware, ...data })}><i style="color:${WARES[ware].color}">${wareIcon(ware, 26)}</i><span>${esc(WARES[ware].name)}</span>${unten}</button>`;
}

/** Fliegt ein anderes eigenes Schiff diese Ware schon dauerhaft? Zwei auf derselben Strecke füllen das Lager doppelt so schnell */
export const fliegtSchon = (state: GameState, s: Ship, ware: string): boolean => state.ships.some((x) => x.id !== s.id && (x.route?.ware === ware || (x.sectorOrder?.kind === 'trade' && x.sectorOrder.ware === ware)));

function warenWahl(state: GameState, fp: FlugplanUI, s: Ship): string {
  if (istMiner(s)) {
    const best = [...new Map(felder(state, s).filter((f) => f.frei).map((f) => [f.sector + f.ware, f])).values()]
      .map((f) => ({ f, r: rechneMiner(state, s, f.sector, f.ware, null) })).sort((a, b) => (b.r ? b.r.erloes / b.r.sek : 0) - (a.r ? a.r.erloes / a.r.sek : 0));
    if (!best.length) return '<p class="fp-hilf">Hier gibt es kein Feld, das dieses Schiff abbauen darf.</p>';
    return `<p class="fp-hilf">Tippe auf der Karte ein Feld an oder such dir hier etwas aus.</p><div class="fp-waren">${best.map(({ f, r }) => kachel(f.ware, `<b>${r ? plus(r.erloes) : 'kein Käufer'}</b>${r ? `<small>je Ladung, ${fmtDur(r.sek)}</small>` : ''}`, { feld: f.sector })).join('')}</div>`;
  }
  const list = geschaefteFuer(state, s, fp.oft), brauch = offen(state, 'stationen') ? gebraucht(state, s) : [];
  const c = SHIP_MAP[s.cls];
  const rest = fp.alle ? Object.values(WARES).filter((w) => w.storage === c.storage && !UNTRADED_WARES.has(w.id) && !list.some((g) => g.ware === w.id)).sort((a, b) => a.name.localeCompare(b.name, 'de')) : [];
  const kacheln = [
    ...brauch.map((b) => kachel(b.ware, `<b class="b">${fmtInt(b.n)} fehlen</b><small>für ${esc(b.name)}</small>`, { st: b.st }, 'bau')),
    ...list.map((g) => kachel(g.ware, `<b>${plus(g.r.gewinn)}</b><small>${fliegtSchon(state, s, g.ware) ? 'fliegt schon ein Schiff' : `in ${fmtDur(g.r.sek)}`}</small>`, {})),
    ...rest.map((w) => kachel(w.id, '<small>gerade kein Gewinn</small>', {}, 'aus')),
  ];
  const mehr = !fp.alle && offen(state, 'handel') ? `<button class="fk mehr" data-key="alle" ${act('fp-alle')}>${icon('plus', 20)}<span>Alle Waren</span></button>` : '';
  return `<p class="fp-hilf">${list.length ? 'Vorn steht, was dir gerade am meisten einbringt.' : 'Gerade ist mit nichts Gewinn zu machen.'}</p><div class="fp-waren ${fp.alle ? 'alle' : ''}">${kacheln.join('')}${mehr}</div>`;
}

function grenzText(state: GameState, fp: FlugplanUI, s: Ship, r: Rechnung): string {
  const p = gleichPause(fp, r);
  if (p != null && r.gewinn >= 0) return `<span class="warnt">Das sind nur ${p} % Gewinn. Das Schiff würde gleich Pause machen, bis sich die Preise erholt haben.</span>`;
  if (!r.grenze) return '';
  const soll = Math.min(fp.menge ?? r.passt, r.passt), q = `${fmtInt(r.n)} von ${fmtInt(soll)} Stück`;
  if (r.grenze === 'geld') return `Dein Geld reicht für ${q}.${soll === r.passt ? ' Der Rest vom Laderaum bleibt leer.' : ''}`;
  if (r.grenze === 'bestand') return `${gross(der(state, fp.von!, s.sector))} kann dir gerade nur ${q} abgeben.`;
  return `${gross(der(state, r.ziel, s.sector))} hat gerade nur Platz für ${q}.`;
}

/** Was der Abnehmer daraus macht („Die Metallhütte macht daraus Hüllenteile“) */
export function wirdZu(state: GameState, ort: Ort, ware: string): string[] {
  const eco = state.npcEco?.[ort];
  return eco ? Object.keys(eco.prod).filter((w) => WARES[w].inputs.some((i) => i.ware === ware)) : [];
}

function kurs(state: GameState, fp: FlugplanUI, s: Ship, r: Rechnung): string {
  const eigenZiel = istEigen(r.ziel), nEinheit = `${fmtInt(r.n)} Stück`;
  const von = fp.ladung ? `<div class="fp-halt k"><i></i><b>Im Laderaum</b><span>${nEinheit}</span></div>`
    : `<div class="fp-halt k"><i></i><b>${esc(kurz(state, fp.von!, s.sector))}</b><span>${nEinheit}</span><em>${r.kosten > 0 ? cr(-r.kosten) : 'eigenes Lager'}</em></div>`;
  return `<div class="fp-kurs">${von}<div class="fp-strecke"><i></i><span>${fmtDur(r.sek)}</span></div>
    <div class="fp-halt v"><i></i><b>${esc(kurz(state, r.ziel, s.sector))}</b><span>${nEinheit}</span><em>${eigenZiel ? 'ins eigene Lager' : plus(r.erloes)}</em></div></div>
    ${eigenZiel ? '' : `<div class="fp-rest ${r.gewinn < 0 ? 'minus' : ''}"><span>${r.gewinn < 0 ? 'Du zahlst drauf' : 'Bleibt für dich übrig'}</span><b>${plus(r.gewinn)}</b></div>`}`;
}

/** Balken der nächsten Fahrten: Das Lager des Käufers füllt sich, der Preis sinkt */
export function ausblickHtml(state: GameState, s: Ship, f: Fahrt, pct: number): string {
  const a = ausblick(state, s, f, pct / 100);
  if (!a) return '';
  const top = Math.max(1, ...a.gewinne), n = a.gewinne.length;
  if (!n) return `<div class="fp-aus"><p>Das lohnt sich gerade nicht. Das Schiff wartet, bis wieder mehr Gewinn übrig bleibt.</p></div>`;
  const wer = a.ende === 'leer' ? `gibt ${der(state, f.von!, s.sector)} nichts mehr billig ab` : f.nach.length > 1 ? 'haben alle Käufer genug' : `hat ${der(state, f.nach[0], s.sector)} genug`;
  const text = a.ende ? `${n === 1 ? 'Nach der ersten Fahrt' : `Nach etwa ${n} Fahrten`} ${wer}.` : 'Das geht noch lange so weiter.';
  return `<div class="fp-aus"><div class="fp-balken" aria-hidden="true">${a.gewinne.map((g) => `<i style="--h:${Math.max(4, Math.round((g / top) * 100))}%"></i>`).join('')}</div>
    <p>So viel bringen die nächsten Fahrten: erst ${cr(a.gewinne[0])}${n > 1 ? `, zuletzt ${cr(a.gewinne[n - 1])}` : ''}. ${text}</p></div>`;
}

function minerKurs(state: GameState, fp: FlugplanUI, s: Ship): string {
  const r = rechneMiner(state, s, fp.feld!, fp.ware!, fp.nach[0] ?? null);
  if (!r) return '<p class="fp-hilf">Dafür gibt es gerade keinen Käufer.</p>';
  const zu = wirdZu(state, r.ziel, fp.ware!);
  return `<div class="fp-kurs"><div class="fp-halt k"><i></i><b>${esc(WARES[fp.ware!].name)}feld</b><span>${fmtInt(r.n)} Stück</span><em>kostet nichts</em></div><div class="fp-strecke"><i></i><span>${fmtDur(r.sek)}</span></div>
    <div class="fp-halt v"><i></i><b>${esc(kurz(state, r.ziel, fp.feld!))}</b><span>${fmtInt(r.n)} Stück</span><em>${istEigen(r.ziel) ? 'ins eigene Lager' : plus(r.erloes)}</em></div></div>
    ${zu.length ? `<p class="fp-hilf">${gross(der(state, r.ziel, fp.feld!))} macht daraus ${zu.map((w) => esc(WARES[w].name)).join(' und ')}.</p>` : ''}`;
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
  if (!fp.mehr) return `<button class="fp-mehr" ${act('fp-mehr')}>Weitere Möglichkeiten</button>`;
  const z: string[] = [];
  const passt = fp.ware && !istMiner(s) ? Math.floor(SHIP_MAP[s.cls].capacity / WARES[fp.ware].volume) : 0;
  if (passt && !fp.oft && !fp.ladung && fp.auftrag == null) z.push(`<label class="fp-menge"><span>Menge: <b>${fmtInt(Math.min(fp.menge ?? passt, passt))}</b> von ${fmtInt(passt)}</span><input type="range" data-change="fp-menge" min="1" max="${passt}" step="1" value="${Math.min(fp.menge ?? passt, passt)}" aria-label="Menge"></label>`);
  if (fp.oft && !istMiner(s)) z.push(`<button ${act('fp-low')}>Wenn der Gewinn darunter fällt: <b>${fp.low === 'pause' ? 'warten' : 'aufhören'}</b></button>`);
  if (!istMiner(s) && !s.home && fp.ware && fp.auftrag == null && !fp.ladung) z.push(`<button ${act('fp-selbst')}>In ${esc(SECTOR_MAP[s.sector].name)} selbst den besten Käufer für ${esc(WARES[fp.ware].name)} suchen lassen</button>`);
  if (fp.ware && fp.von && !istEigen(fp.von) && fp.auftrag == null && !fp.oft) z.push(`<button ${act('fp-nurkauf')}>Nur einkaufen und mit der Ladung warten</button>`);
  z.push(`<button ${act('home-modal', { id: s.id })}>${s.home ? `Arbeitet für ${esc(stationById(state, s.home)?.name ?? '')}. Ändern` : 'Für eine deiner Stationen arbeiten lassen'}</button>`);
  if (s.orders?.length) z.push(`<button ${act('open-ship', { id: s.id })}>Vorher stehen noch ${s.orders.length} Befehle an. Ansehen</button>`);
  return `<div class="fp-liste">${z.join('')}</div>`;
}

export function flugplanHtml(state: GameState, ui: UIState, rat = false): string {
  const fp = ui.fp, s = fp && flugplanShip(state, fp);
  if (!fp || !s) return '';
  const miner = istMiner(s), r = rechnungVon(state, fp);
  const fertig = miner ? !!fp.ware && !!fp.feld : !!r && r.n >= 1;
  let mitte: string;
  if (fp.wahl) mitte = schiffWahl(state, s, fp.ware);
  else if (!fp.ware) mitte = warenWahl(state, fp, s);
  else if (miner) mitte = minerKurs(state, fp, s);
  else if (!fp.ladung && !fp.von) mitte = `<p class="fp-hilf">${quellen(state, s, fp.ware).length ? 'Tippe auf der Karte auf ein <b class="k">grünes Schild</b>. Dort wird eingekauft.' : `Gerade verkauft niemand, den du kennst, ${esc(WARES[fp.ware].name)}.`}</p>`;
  else if (!fp.nach.length) mitte = `<p class="fp-hilf">${abnehmer(state, s, fp.ware, fp.von).length ? 'Tippe auf der Karte auf ein <b class="v">gelbes Schild</b>. Dorthin geht die Ware.' : 'Gerade nimmt niemand diese Ware.'}</p>`;
  else if (!r || r.n < 1) mitte = `<p class="fp-hilf">${r?.grenze === 'geld' ? 'Dafür reicht dein Geld nicht.' : r?.grenze === 'platz' ? `${gross(der(state, r.ziel, s.sector))} nimmt gerade nichts mehr an.` : 'Hier ist gerade nichts zu holen.'}${fp.oft ? ' Das Schiff wartet, bis es wieder geht.' : ''}</p>`;
  else {
    const g = grenzText(state, fp, s, r), zu = offen(state, 'ketten') ? wirdZu(state, r.ziel, fp.ware) : [];
    mitte = kurs(state, fp, s, r)
      + (g ? `<p class="fp-hilf">${g}</p>` : '')
      + (zu.length ? `<p class="fp-hilf">${gross(der(state, r.ziel, s.sector))} macht daraus ${zu.map((w) => esc(WARES[w].name)).join(' und ')}.</p>` : '')
      + (istEigen(r.ziel) ? `<p class="fp-hilf">Die Ware gehört dir und liegt dann in deinem Lager. Geld gibt es dafür nicht.</p>` : '')
      + (fp.oft && offen(state, 'lager') ? ausblickHtml(state, s, fahrtVon(fp), fp.pct) : '');
  }
  const plan = planSatz(state, s), hatPlan = s.mode === 'route' || !!s.sectorOrder;
  const url = classSpriteUrl(s.cls);
  const c = auftragVon(state, fp);
  const los = !fp.wahl && fp.ware && (miner || fp.nach.length || fp.von || fp.ladung) ? `<div class="fp-fuss">${hatPlan && offen(state, 'mehr') ? `<button class="fp-halten" ${act('fp-halt')}>Anhalten</button>` : ''}<button class="fp-los" ${fertig || (fp.oft && fp.von && fp.nach.length) ? '' : 'disabled'} ${act('fp-los')}>${c?.status === 'offer' ? 'Annehmen und losfliegen' : s.cargo && !fp.ladung ? 'Danach so weiterfliegen' : 'Losfliegen'}</button></div>` : '';
  return `<section class="fp" data-key="${s.id}" aria-label="Flugplan">
    <header class="fp-kopf">${url ? `<img src="${url}" alt="">` : ''}${planSchiffe(state, fp.ladung ? null : fp.ware, miner).length > 1 && !fp.ladung ? `<button class="fp-name" ${act('fp-schiff')} aria-expanded="${!!fp.wahl}"><small>Flugplan</small>${esc(s.name)}${icon('down', 16)}</button>` : `<span class="fp-name"><small>Flugplan</small>${esc(s.name)}</span>`}
      ${rat ? `<button class="fp-rat" ${act('fp-rat')}>${esc(wenFragen(state))} fragen</button>` : ''}<button class="fp-stil" ${act('fp-stil')} aria-label="Anderes Aussehen: ${stil === 'klar' ? 'alter Bordrechner' : 'klare Anzeige'}">${icon('terminal', 19)}</button><button class="fp-zu" ${act('fp-zu')} aria-label="Schließen">${icon('close', 20)}</button></header>
    ${c ? `<p class="fp-hilf">Lieferauftrag: ${esc(gross(der(state, c.market ?? c.sector, s.sector)))} braucht ${fmtInt(c.amount - c.delivered)} ${esc(WARES[c.ware].name)} und zahlt ${cr(c.reward / c.amount)} je Stück.${plan && hatPlan ? ' Danach geht es mit dem bisherigen Plan weiter.' : ''}</p>` : ''}
    <p class="fp-satz">${satz(state, fp, s)}</p>
    <div class="fp-mitte">${mitte}</div>
    ${fp.wahl ? '' : mehrTeil(state, fp, s)}${los}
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
  /** Lagerfüllung 0…1 */
  voll?: number | null;
  gewaehlt?: boolean;
  leise?: boolean;
  /** Preis stammt von früher */
  alt?: string;
}

/** Schilder für den gezeigten Sektor; Käufer und Verkäufer in anderen Sektoren hängen am Sprungtor dorthin */
export function schilder(state: GameState, ui: UIState): Schild[] {
  const fp = ui.fp, s = fp && flugplanShip(state, fp);
  if (!fp || !s) return [];
  const sec = ui.sector, out: Schild[] = [], belegt = new Set<string>();
  const fern = new Map<string, { k: number; v: number; best: number }>();
  // Wird noch ein Käufer gesucht, leuchten alle in voller Farbe, sonst treten die nicht gewählten zurück
  const lager = offen(state, 'lager'), sucht = suchtKaeufer(state, fp);
  const setze = (q: Stelle, art: 'kauf' | 'verkauf', gewaehlt: boolean, leise: boolean): void => {
    const p = ortPlatz(state, q.ort);
    if (!p) return;
    if (p.sector !== sec) {
      const e = fern.get(p.sector) ?? { k: 0, v: 0, best: art === 'kauf' ? Infinity : 0 };
      e[art === 'kauf' ? 'k' : 'v']++;
      if (!q.eigen) e.best = art === 'kauf' ? Math.min(e.best, q.preis) : Math.max(e.best, q.preis);
      fern.set(p.sector, e);
      return;
    }
    belegt.add(q.ort);
    out.push({ id: q.ort, art: q.eigen ? 'eigen' : art, x: p.x, z: p.z, name: kurz(state, q.ort, sec), wert: q.eigen ? (art === 'kauf' ? `${fmtInt(q.menge)} im Lager` : 'dein Lager') : cr(q.preis), voll: lager ? q.voll : null, gewaehlt, leise, alt: q.alter > 600 ? `vor ${fmtDur(q.alter)}` : undefined });
  };
  if (istMiner(s)) {
    if (!fp.ware || !fp.feld) for (const f of felder(state, s)) {
      if (f.sector !== sec) { const e = fern.get(f.sector) ?? { k: 0, v: 0, best: 0 }; if (f.frei) e.k++; if (e.k) fern.set(f.sector, e); continue; }
      out.push({ id: 'feld:' + f.id, art: 'feld', x: f.x, z: f.z, name: WARES[f.ware].name, wert: f.frei ? `${Math.round(f.vorrat * 100)} % voll` : 'kein Schürfrecht', leise: !f.frei });
    } else {
      const f = SECTOR_MAP[fp.feld].fields.find((x) => x.ware === fp.ware);
      if (f && fp.feld === sec) out.push({ id: 'feld:' + f.id, art: 'feld', x: f.x, z: f.z, name: WARES[f.ware].name, wert: 'abbauen', gewaehlt: true });
      for (const q of minenKaeufer(state, s, fp.feld, fp.ware)) setze(q, 'verkauf', fp.nach[0] === q.ort, !!fp.nach[0] && fp.nach[0] !== q.ort);
    }
  } else if (fp.ware) {
    const q = fp.ladung ? [] : quellen(state, s, fp.ware);
    if (!fp.ladung && (!fp.von || fp.auftrag != null)) for (const x of q) setze(x, 'kauf', x.ort === fp.von, !!fp.von && x.ort !== fp.von);
    else { const x = q.find((y) => y.ort === fp.von); if (x) setze(x, 'kauf', true, false); }
    if (fp.von || fp.ladung || fp.auftrag != null) for (const x of abnehmer(state, s, fp.ware, fp.von, fp.auftrag)) if (!belegt.has(x.ort)) setze(x, 'verkauf', fp.nach.includes(x.ort), !sucht && fp.nach.length > 0 && !fp.nach.includes(x.ort));
  }
  for (const [to, e] of fern) {
    const g = torNach(state, sec, to);
    if (!g) continue;
    const da = out.find((x) => x.id === 'tor:' + g.to);
    const text = e.v ? `${e.v} Käufer, bis ${fmtCr(e.best)}` : istMiner(s) ? `${e.k} ${e.k === 1 ? 'Feld' : 'Felder'}` : e.best < Infinity ? `ab ${fmtCr(e.best)}` : 'dein Lager';
    if (da) { da.wert = 'mehrere Angebote'; continue; }
    out.push({ id: 'tor:' + g.to, art: 'tor', x: g.x, z: g.z, name: SECTOR_MAP[to].name, wert: text });
  }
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
    : `<button class="sl ${q.art} ${q.gewaehlt ? 'gew' : ''} ${q.leise ? 'leise' : ''} ${q.alt ? 'alt' : ''}" data-key="${esc(q.id)}" data-sid="${esc(q.id)}" ${act('fp-ort', { k: q.id })} aria-label="${esc(`${q.name}: ${q.art === 'kauf' ? 'kaufen für ' : q.art === 'verkauf' ? 'zahlt ' : ''}${q.wert}`)}">${q.voll != null ? `<i class="sl-lager" style="--f:${Math.round(q.voll * 100)}%"></i>` : ''}<small>${esc(q.name)}</small><b>${esc(q.wert)}</b>${q.alt ? `<em>${esc(q.alt)}</em>` : ''}</button>`).join('');
}

const seite = new Map<string, number>();
/** Mögliche Plätze eines Schilds: unter oder über der Station, dabei mittig oder nach links bzw. rechts versetzt */
const PLATZ: [unten: boolean, anteil: number][] = [[true, 0.5], [false, 0.5], [true, 0.16], [true, 0.84], [false, 0.16], [false, 0.84]];
/**
 * Schilder an ihre Stationen setzen (jedes Bild). Überlappt ein Schild ein anderes, nimmt es einen anderen Platz an seiner
 * Station. Der einmal gewählte Platz bleibt, solange er passt – sonst springen Schilder beim Verschieben hin und her.
 * `oben`/`unten`: Bereich zwischen Kopfzeile und Flugplan, der frei ist.
 */
export function setzeSchilder(host: HTMLElement, list: Schild[], zuBild: (x: number, z: number) => [number, number], k: number, b: number, oben: number, unten: number): void {
  const bel: [number, number, number, number][] = [];
  const els = new Map([...host.querySelectorAll<HTMLElement>('[data-sid]')].map((e) => [e.dataset.sid!, e]));
  const reihe = [...list].sort((a, c) => Number(!!c.gewaehlt) - Number(!!a.gewaehlt) || Number(a.art === 'ort') - Number(c.art === 'ort') || Number(!!a.leise) - Number(!!c.leise));
  // Die Stationen selbst freihalten
  const punkte = list.filter((q) => q.art !== 'ort').map((q) => zuBild(q.x, q.z)), B = b / k, O = oben / k, U = unten / k;
  for (const q of reihe) {
    const el = els.get(q.id);
    if (!el) continue;
    const w = el.offsetWidth, hh = el.offsetHeight, [px, py] = zuBild(q.x, q.z), tor = q.art === 'tor';
    // Schilder zu anderen Sektoren bleiben am Rand stehen, auch wenn das Tor gerade außerhalb liegt
    const X = tor ? Math.max(10, Math.min(B - 10, px / k)) : px / k, Y = tor ? Math.max(O + 8, Math.min(U - 8, py / k)) : py / k;
    const da = tor || X > -20 && X < B + 20 && Y > O - 30 && Y < U + 20;
    el.style.visibility = da ? '' : 'hidden';
    if (!da) continue;
    const ort = q.art === 'ort', abstand = ort ? 11 : 16;
    // Preisschilder bleiben ganz zwischen Funk und Flugplan, Ortsnamen dürfen am Rand verschwinden
    const hoehe = (y: number): number => (ort || tor ? y : Math.max(O + 5, Math.min(U - hh - 5, y)));
    const kasten = (i: number): [number, number, number, number] => [Math.max(4, Math.min(B - w - 4, X - w * PLATZ[i][1])), hoehe(PLATZ[i][0] ? Y + abstand : Y - abstand - hh), w, hh];
    const stoert = (r: [number, number, number, number]): number => {
      let n = (Math.max(0, r[1] + r[3] - U) + Math.max(0, O - r[1])) * r[2];
      for (const o of bel) n += Math.max(0, Math.min(r[0] + r[2], o[0] + o[2]) - Math.max(r[0], o[0]) + 3) * Math.max(0, Math.min(r[1] + r[3], o[1] + o[3]) - Math.max(r[1], o[1]) + 3);
      for (const [ax, ay] of punkte) if (ax / k > r[0] - 4 && ax / k < r[0] + r[2] + 4 && ay / k > r[1] - 4 && ay / k < r[1] + r[3] + 4) n += 400;
      return n;
    };
    let s = seite.get(q.id) ?? 0, wert = stoert(kasten(s));
    for (let i = 0; i < PLATZ.length && wert > 0; i++) { const v = i === s ? wert : stoert(kasten(i)); if (v < wert - 20) { s = i; wert = v; } }
    seite.set(q.id, s);
    if (ort && wert > 60) { el.style.visibility = 'hidden'; continue; }
    const r = kasten(s);
    bel.push(r);
    el.style.transform = `translate(${r[0].toFixed(1)}px, ${r[1].toFixed(1)}px)`;
    el.style.setProperty('--px', `${Math.max(9, Math.min(w - 9, X - r[0])).toFixed(1)}px`);
    el.classList.toggle('oben', !PLATZ[s][0]);
  }
}
