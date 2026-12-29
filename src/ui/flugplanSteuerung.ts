// Flugplan bedienen: Ebenen #flugplan und #schilder, Tippen, Kamera, Linien auf der Karte
import { SECTOR_MAP, gatesOf } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { WARES } from '../data/wares';
import * as A from '../engine/actions';
import { ortPlatz, ortZiel, quellen } from '../engine/fahrt';
import { jeSektor, type OrtSort, type WarenSort } from '../engine/angebote';
import { activeOpportunity } from '../engine/trading';
import { offen } from '../engine/guide';
import type { GameState, Ship } from '../engine/types';
import type { Camera } from '../render/camera';
import { morph } from './dom';
import { ergaenze, fahrtVon, flugplanHtml, flugplanShip, flugplanStil, gebraucht, istMiner, kannFlugplan, merke, messeSchilder, neuerFlugplan, nurPunkt, planSatz, planSchiffe, planVon, schilder, schilderHtml, schrittVon, setFlugplanStil, setzeSchilder, tippOrt, zeigtListe, type FlugplanUI, type Schild } from './flugplan';
import { angeboteFuer, ordnungNeu, setAnsicht } from './flugplanListen';
import type { UIState } from './uistate';

interface Ctx {
  state: () => GameState;
  ui: UIState;
  cam: Camera;
  refresh: () => void;
  toast: (t: string, k?: 'good' | 'info' | 'warn' | 'bad') => void;
  hudScale: () => number;
  sfx: { tap: () => void; launch: () => void; warn: () => void };
}
let c: Ctx;
let ebene: HTMLElement, karte: HTMLElement;
let liste: Schild[] = [];
/** Wohin die Kamera zuletzt gestellt wurde (Schiff, Ware, Ausgangsort, Sektor): Nur bei einem neuen Schritt fliegt sie wieder */
let blick = '';
let blickAlt: { x: number; z: number; zoom: number; sector: string } | null = null;

export function initFlugplan(ctx: Ctx, app: HTMLElement): void {
  c = ctx;
  karte = document.createElement('div');
  karte.id = 'schilder';
  ebene = document.createElement('div');
  ebene.id = 'flugplan';
  app.append(karte, ebene);
  // Wörter im Satz sind keine echten Knöpfe: Eingabetaste und Leertaste lösen sie aus
  ebene.addEventListener('keydown', (e) => { const t = e.target as HTMLElement; if ((e.key === 'Enter' || e.key === ' ') && t.classList.contains('fw')) { e.preventDefault(); t.click(); } });
  wendeStilAn();
}
export const wendeStilAn = (): void => { document.body.dataset.terminal = flugplanStil(); };

/** Flugplan für ein Schiff öffnen; ohne Schiff wird das passendste genommen (wartende zuerst) */
export function oeffneFlugplan(shipId: string | null, vor: Partial<FlugplanUI> = {}): boolean {
  const state = c.state(), s = shipId ? state.ships.find((x) => x.id === shipId) : planSchiffe(state, vor.ware ?? null)[0];
  if (!s) { c.toast(vor.ware ? `Du hast kein Schiff, das ${WARES[vor.ware].name} laden kann.` : 'Dafür fehlt dir ein Transporter.', 'warn'); return false; }
  const fp = neuerFlugplan(state, c.ui, s.id, vor);
  if (!fp) { c.toast('Dieses Schiff kann keine Waren fliegen.', 'warn'); return false; }
  if (!c.ui.fp) blickAlt = { x: c.cam.x, z: c.cam.z, zoom: c.cam.zoom, sector: c.ui.sector };
  Object.assign(c.ui, { fp, panel: null, modal: null, selection: null, placing: null, order: null, view: 'sector', follow: undefined, layerMenu: false });
  c.ui.sector = s.sector;
  zeigeSektor(state, fp, true);
  blick = '';
  ordnungNeu();
  c.refresh();
  return true;
}

export function schliesseFlugplan(zurueck = true): void {
  c.ui.fp = null;
  if (zurueck && blickAlt && blickAlt.sector === c.ui.sector) c.cam.flyTo(blickAlt.x, blickAlt.z, blickAlt.zoom);
  blickAlt = null;
  c.refresh();
}

/** Was nach „Losfliegen“ passiert (die Führung hört mit) */
export const nachStart: ((s: Ship, fp: FlugplanUI) => void)[] = [];

/** Lohnt der gezeigte Sektor für diesen Schritt? Sonst zeigt die Karte den nächsten, in dem es etwas gibt */
function zeigeSektor(state: GameState, fp: FlugplanUI, neu = false): void {
  const { ui } = c, s = flugplanShip(state, fp)!, schritt = schrittVon(state, fp), sek = (o: string | null | undefined): string | undefined => (o ? ortPlatz(state, o)?.sector : undefined);
  if (schritt === 'von' || schritt === 'nach') {
    if (istMiner(s)) { ui.sector = fp.feld!; return; }
    const art = schritt === 'von' ? 'kauf' as const : 'verkauf' as const;
    const l = jeSektor(state, angeboteFuer(state, s, { ...fahrtVon(fp), ...(art === 'kauf' && fp.auftrag == null ? { nach: [] } : {}) }, art), art, s.sector);
    const jetzt = fp.dazu ? undefined : sek(art === 'kauf' ? fp.von : fp.nach[0]);
    if (jetzt) ui.sector = jetzt;
    else if (!l.some((x) => x.sector === ui.sector) && l.length) ui.sector = l[0].sector;
  } else if (schritt === 'fertig') {
    const start = fp.feld ?? sek(fp.von) ?? s.sector;
    if (neu || ![start, ...fp.nach.map(sek)].includes(ui.sector)) ui.sector = start;
  }
}

const PROZENT = [5, 10, 15, 20, 30];

/** Klicks des Flugplans; true = erledigt */
export function flugplanKlick(a: string, d: DOMStringMap): boolean {
  if (!a.startsWith('fp-')) return false;
  const state = c.state(), ui = c.ui;
  if (a === 'fp-auf') {
    const vor: Partial<FlugplanUI> = {};
    if (d.ware) vor.ware = d.ware;
    if (d.von) vor.von = d.von;
    if (d.nach) vor.nach = [d.nach];
    if (d.einmal) vor.oft = false;
    if (d.oft) vor.oft = true;
    if (d.auftrag) vor.auftrag = Number(d.auftrag);
    if (d.auftrag) vor.ware = state.contracts.find((x) => x.id === vor.auftrag)?.ware ?? null;
    oeffneFlugplan(d.id || null, vor);
    return true;
  }
  if (a === 'fp-stil') { setFlugplanStil(flugplanStil() === 'klar' ? 'bord' : 'klar'); wendeStilAn(); c.refresh(); return true; }
  const fp = ui.fp, s = fp && flugplanShip(state, fp);
  if (!fp || !s) return true;
  const schritt = schrittVon(state, fp);
  switch (a) {
    case 'fp-zu': schliesseFlugplan(); break;
    case 'fp-schiff': fp.wahl = !fp.wahl; break;
    case 'fp-zurueck':
      if (fp.wahl) fp.wahl = false;
      else if (fp.suche) Object.assign(fp, { suche: undefined, dazu: undefined, zeig: undefined });
      else if (fp.vorher && (schritt === 'ware' || schritt === 'feld')) Object.assign(fp, fp.vorher, { vorher: undefined });
      else if (schritt === 'nach' && quellen(state, s, fp.ware!).length > 1) fp.von = null;
      else if (fp.auftrag == null) Object.assign(fp, { ware: null, von: null, nach: [], menge: undefined, vorher: undefined });
      break;
    case 'fp-dazu': Object.assign(fp, { suche: 'nach', dazu: true }); break;
    case 'fp-beste': Object.assign(fp, { nach: [], suche: undefined }); break;
    case 'fp-sektor': ui.sector = d.k!; fp.zeig = undefined; c.refresh(); return true;
    case 'fp-sicht': setAnsicht({ sicht: d.k as 'karte' | 'liste' }); blick = ''; break;
    case 'fp-sort': setAnsicht({ waren: d.k as WarenSort }); ordnungNeu(); break;
    case 'fp-sort-ort': setAnsicht({ orte: d.k as OrtSort }); ordnungNeu(); break;
    case 'fp-nimm': { const n = neuerFlugplan(state, ui, d.id!, fp.ware && !fp.ladung ? { ware: fp.ware, von: fp.von, nach: fp.nach, oft: fp.oft, pct: fp.pct, low: fp.low, rueck: fp.rueck, auftrag: fp.auftrag } : {}); if (n) ui.fp = n; break; }
    case 'fp-ware':
      Object.assign(fp, { ware: d.ware!, von: d.von ?? null, nach: d.st ? ['st:' + d.st] : d.nach ? [d.nach] : [], feld: d.feld ?? null, alle: false, menge: undefined, vorher: undefined, suche: undefined });
      // Baumaterial: einmal fliegen und nur so viel holen, wie noch fehlt
      if (d.st) { fp.oft = false; fp.menge = gebraucht(state, s).find((x) => x.st === d.st && x.ware === d.ware)?.n; }
      ergaenze(state, fp);
      zeigeSektor(state, fp, true);
      break;
    case 'fp-wort':
      fp.wahl = false;
      // Die bisherige Wahl gilt weiter, bis etwas anderes angetippt ist; „Zurück“ lässt alles, wie es war
      if (d.k === 'ware') { if (fp.auftrag == null && !fp.ladung && fp.ware) Object.assign(fp, { vorher: schritt === 'fertig' ? merke(fp) : undefined, ware: null, von: null, nach: [], feld: null, menge: undefined, suche: undefined, dazu: undefined }); }
      else if (d.k === 'von') { if (fp.von) fp.suche = 'von'; }
      else if (d.k === 'nach') { if (fp.auftrag == null && fp.ware && (fp.nach.length || fp.feld)) Object.assign(fp, { suche: 'nach', dazu: undefined }); }
      else if (d.k === 'rueck') fp.rueck = !fp.rueck;
      else if (d.k === 'oft') { fp.oft = ui.fpOft = !fp.oft; if (!fp.oft) fp.nach = fp.nach.slice(0, 1); }
      else if (d.k === 'pct') fp.pct = PROZENT[(PROZENT.indexOf(fp.pct) + 1) % PROZENT.length];
      break;
    case 'fp-ort': waehle(state, fp, d.k!, schritt, !!d.liste); break;
    case 'fp-alle': fp.alle = true; break;
    case 'fp-mehr': fp.mehr = true; break;
    case 'fp-low': fp.low = fp.low === 'pause' ? 'end' : 'pause'; break;
    case 'fp-halt': { const r = A.clearFlugplan(state, s.id); c.toast(r.msg, r.ok ? 'info' : 'warn'); schliesseFlugplan(); break; }
    case 'fp-nurkauf': {
      const r = A.holdBuyOrder(state, s.id, fp.ware!, ortZiel(fp.von!), Math.min(fp.menge ?? Infinity, Math.floor(SHIP_MAP[s.cls].capacity / WARES[fp.ware!].volume)), activeOpportunity(state, fp.von!, fp.ware!, 'supply')?.id);
      c.toast(r.ok ? `${s.name} kauft ein und wartet dann mit der Ladung auf dich.` : r.msg, r.ok ? 'good' : 'warn');
      if (r.ok) schliesseFlugplan();
      break;
    }
    case 'fp-selbst': {
      const r = A.setSectorOrder(state, s.id, { sector: s.sector, ware: fp.ware! });
      c.toast(r.ok ? `${s.name}: ${planSatz(state, s) ?? ''}` : r.msg, r.ok ? 'good' : 'warn');
      if (r.ok) schliesseFlugplan();
      break;
    }
    case 'fp-los': {
      const r = fp.feld ? A.setMinerPlan(state, s.id, fp.feld, fp.ware!, fp.nach[0]) : A.setFlugplan(state, s.id, planVon(fp));
      if (!r.ok) { c.toast(r.msg, 'warn'); break; }
      c.sfx.launch();
      const p = { ...fp };
      if (fp.ware && fp.auftrag == null && !fp.ladung) (ui.fpLetzt ??= {})[s.id] = { ware: fp.ware, von: fp.von, nach: [...fp.nach] };
      schliesseFlugplan(false);
      if (nachStart.length) for (const f of nachStart) f(s, p);
      break;
    }
    default: return false;
  }
  if (ui.fp && schrittVon(state, ui.fp) !== schritt) { ordnungNeu(); zeigeSektor(state, ui.fp); }
  c.refresh();
  return true;
}

/** Ein Ort ist angetippt. War er auf der Karte nur ein Punkt, steht zuerst sein Schild ausgeschrieben da: Niemand soll blind wählen */
function waehle(state: GameState, fp: FlugplanUI, ort: string, schritt: string, ausListe: boolean): void {
  if (!ausListe && nurPunkt(ort) && fp.zeig !== ort) { fp.zeig = ort; c.sfx.tap(); }
  else if (!tippOrt(state, c.ui, fp, ort)) { c.sfx.warn(); if (schritt === 'nach' && fp.nach.length > 2) c.toast('Mehr als drei Käufer gehen nicht. Streich erst einen.', 'info'); }
}

/** Tippen auf die Karte bei offenem Plan: Station oder Feld in der Nähe des Fingers; leerer Raum tut nichts */
export function flugplanTipp(sx: number, sy: number): boolean {
  const fp = c.ui.fp;
  if (!fp || c.ui.view !== 'sector') return false;
  const nah = liste.map((q) => { const [x, y] = c.cam.toScreen(q.x, q.z); return { q, r: Math.hypot(x - sx, y - sy) }; }).filter((x) => x.r < 46 * c.hudScale()).sort((a, b) => a.r - b.r)[0];
  if (nah && nah.q.art !== 'ort') flugplanKlick('fp-ort', { k: nah.q.id });
  return true;
}

/** Quer gehalten oder breiter Bildschirm: Der Plan steht rechts neben der Karte (gleiche Bedingung wie in flugplan.css) */
const QUER = matchMedia('(orientation: landscape) and (max-height: 560px), (min-width: 900px)');

/** Zeichnen: nur wenn sich an der Oberfläche etwas ändert (aus renderUI) */
export function zeichneFlugplan(rat = false): void {
  const { ui } = c, state = c.state();
  if (ui.fp && (!flugplanShip(state, ui.fp) || !kannFlugplan(flugplanShip(state, ui.fp)!))) ui.fp = null;
  const an = !!ui.fp && ui.view === 'sector' && !ui.panel && !ui.modal;
  document.body.classList.toggle('plan-on', an);
  const quer = QUER.matches, nurListe = an && !quer && zeigtListe(state, schrittVon(state, ui.fp!), false);
  const html = an ? flugplanHtml(state, ui, rat, quer) : '';
  morph(ebene, html);
  ebene.hidden = !html;
  // Hochkant deckt die Liste die Karte zu
  liste = an && !nurListe ? schilder(state, ui) : [];
  if (karte.hidden !== !an) karte.hidden = !an;
  morph(karte, an ? schilderHtml(liste) : '');
  if (an) { messeSchilder(karte, liste); messe(); if (!nurListe) stelleKamera(); richteAus(); }
}

/** Freier Teil der Karte in Bildpunkten: unter der Kopfzeile (und dem Funk), über oder links neben dem Plan */
const frei = { oben: 0, unten: 0, rechts: 0 };
function messe(): void {
  const r = ebene.getBoundingClientRect(), neben = r.left > c.cam.w * 0.35, funk = document.getElementById('funk');
  frei.oben = funk && !funk.hidden ? funk.getBoundingClientRect().bottom : document.getElementById('hud')?.getBoundingClientRect().bottom ?? 70;
  frei.unten = neben ? c.cam.h : r.top;
  frei.rechts = neben ? r.left : c.cam.w;
}

/** Karte so einstellen, dass alle Schilder zwischen Kopfzeile (oder Funk) und Plan liegen; wird der Funk oder der Plan höher, rückt sie nach */
function stelleKamera(): void {
  const { ui, cam } = c, state = c.state(), fp = ui.fp!, s = flugplanShip(state, fp)!;
  const schritt = schrittVon(state, fp);
  // Beim Aussuchen der Ware wird die Karte nicht gebraucht
  if (schritt === 'ware' || schritt === 'schiff') return;
  const key = [schritt, fp.ship, fp.ware, fp.von, schritt === 'fertig' ? fp.nach.join() : '', ui.sector, fp.feld, ebene.offsetHeight > 0, Math.round(frei.oben / 40), Math.round(frei.unten / 40)].join('|');
  if (key === blick) return;
  blick = key;
  const k = c.hudScale(), oben = frei.oben + 58 * k, unten = cam.h - frei.unten + 56 * k;
  const breit = Math.max(80, frei.rechts - 104 * k), hoch = Math.max(120, cam.h - oben - unten), fit = cam.fitZoom || 1;
  const passe = (l: Schild[]): { x: number; z: number; zoom: number } => {
    const xs = l.map((q) => q.x), zs = l.map((q) => q.z);
    if (s.sector === ui.sector && (!fp.von || l.length < 2)) { xs.push(s.x); zs.push(s.z); }
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    return { x: (x0 + x1) / 2, z: (z0 + z1) / 2, zoom: Math.min(fit * 2.2, breit / Math.max(8, x1 - x0), hoch / Math.max(8, z1 - z0)) };
  };
  const mit = liste.filter((q) => q.art !== 'ort' && q.art !== 'tor'), alle = mit.length ? mit : liste.filter((q) => q.art === 'ort');
  const p = passe(alle);
  cam.followPos = null;
  cam.flyTo(p.x + (cam.w - frei.rechts) / 2 / p.zoom, p.z + (unten - oben) / 2 / p.zoom, p.zoom);
}

/** Jedes Bild: Schilder und Linien an die Kamera anlegen */
export function richteAus(): void {
  if (karte.hidden || !c.ui.fp) return;
  const k = c.hudScale(), zuBild = (x: number, z: number): [number, number] => c.cam.toScreen(x, z);
  setzeSchilder(karte, liste, zuBild, k, frei.rechts, frei.oben, frei.unten);
  const svg = karte.querySelector<SVGSVGElement>('.sl-linien'), ich = karte.querySelector<HTMLElement>('.sl-ich'), s = flugplanShip(c.state(), c.ui.fp);
  if (!svg || !ich || !s) return;
  ich.hidden = s.sector !== c.ui.sector;
  { const [x, y] = zuBild(s.x, s.z); ich.style.transform = `translate(${(x / k).toFixed(1)}px, ${(y / k).toFixed(1)}px)`; }
  const { an, weg } = linien(c.state(), c.ui);
  const pfad = (p: [number, number][][]): string => p.map((l) => l.map(([x, z], i) => { const [a, b] = zuBild(x, z); return `${i ? 'L' : 'M'}${(a / k).toFixed(1)} ${(b / k).toFixed(1)}`; }).join('')).join('');
  const [p1, hof, p2] = svg.querySelectorAll('path');
  p1.setAttribute('d', pfad(an));
  const w = pfad(weg);
  hof.setAttribute('d', w);
  p2.setAttribute('d', w);
}

/** Lage eines Orts im gezeigten Sektor; liegt er in einem anderen, das Tor dorthin */
function lage(state: GameState, sec: string, p: { sector: string; x: number; z: number } | null): [number, number] | null {
  if (!p) return null;
  if (p.sector === sec) return [p.x, p.z];
  const g = gatesOf(sec).find((x) => x.to === p.sector) ?? gatesOf(sec).find((x) => SECTOR_MAP[x.to].links.includes(p.sector) && state.sectors.includes(x.to));
  return g ? [g.x, g.z] : null;
}
function linien(state: GameState, ui: UIState): { an: [number, number][][]; weg: [number, number][][] } {
  const fp = ui.fp!, s = flugplanShip(state, fp), an: [number, number][][] = [], weg: [number, number][][] = [];
  if (!s || !fp.ware) return { an, weg };
  const da = lage(state, ui.sector, s), feld = fp.feld ? SECTOR_MAP[fp.feld].fields.find((f) => f.ware === fp.ware) : null;
  const von = fp.feld ? (feld ? lage(state, ui.sector, { sector: fp.feld, x: feld.x, z: feld.z }) : null) : fp.ladung ? da : fp.von ? lage(state, ui.sector, ortPlatz(state, fp.von)) : null;
  if (da && von && !fp.ladung) an.push([da, von]);
  if (von) for (const o of fp.nach) { const n = lage(state, ui.sector, ortPlatz(state, o)); if (n && (n[0] !== von[0] || n[1] !== von[1])) weg.push([von, n]); }
  return { an, weg };
}

export const flugplanOffen = (): boolean => !!c?.ui.fp;
export const darfFlugplan = (state: GameState, s: Ship): boolean => kannFlugplan(s) && (!s.home || offen(state, 'mehr'));
