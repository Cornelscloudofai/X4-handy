// Flugplan bedienen: Ebenen #flugplan und #schilder, Tippen, Kamera, Linien auf der Karte
import { SECTOR_MAP, gatesOf } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { WARES } from '../data/wares';
import * as A from '../engine/actions';
import { ortPlatz, ortZiel } from '../engine/fahrt';
import { activeOpportunity } from '../engine/trading';
import { offen } from '../engine/guide';
import type { GameState, Ship } from '../engine/types';
import type { Camera } from '../render/camera';
import { morph } from './dom';
import { ergaenze, flugplanHtml, flugplanShip, flugplanStil, kannFlugplan, neuerFlugplan, planSatz, planSchiffe, gebraucht, planVon, schilder, schilderHtml, setFlugplanStil, setzeSchilder, suchtKaeufer, tippOrt, type FlugplanUI, type Schild } from './flugplan';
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
  c.ui.sector = (fp.von && ortPlatz(state, fp.von)?.sector) || (fp.feld ?? s.sector);
  blick = '';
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
    if (d.auftrag) vor.auftrag = Number(d.auftrag);
    if (d.auftrag) vor.ware = state.contracts.find((x) => x.id === vor.auftrag)?.ware ?? null;
    oeffneFlugplan(d.id || null, vor);
    return true;
  }
  if (a === 'fp-stil') { setFlugplanStil(flugplanStil() === 'klar' ? 'bord' : 'klar'); wendeStilAn(); c.refresh(); return true; }
  const fp = ui.fp, s = fp && flugplanShip(state, fp);
  if (!fp || !s) return true;
  switch (a) {
    case 'fp-zu': schliesseFlugplan(); break;
    case 'fp-schiff': fp.wahl = !fp.wahl; break;
    case 'fp-nimm': { const n = neuerFlugplan(state, ui, d.id!, fp.ware && !fp.ladung ? { ware: fp.ware, von: fp.von, nach: fp.nach, oft: fp.oft, pct: fp.pct, low: fp.low, auftrag: fp.auftrag } : {}); if (n) ui.fp = n; break; }
    case 'fp-ware':
      Object.assign(fp, { ware: d.ware!, von: null, nach: d.st ? ['st:' + d.st] : [], feld: d.feld ?? null, alle: false, menge: undefined });
      // Baumaterial: einmal fliegen und nur so viel holen, wie noch fehlt
      if (d.st) { fp.oft = false; fp.menge = gebraucht(state, s).find((x) => x.st === d.st && x.ware === d.ware)?.n; }
      if (d.feld) ui.sector = d.feld;
      ergaenze(state, fp);
      break;
    case 'fp-wort':
      fp.wahl = false;
      if (d.k === 'ware') { if (fp.auftrag == null) Object.assign(fp, { ware: null, von: null, nach: [], menge: undefined }); }
      else if (d.k === 'von') { fp.von = null; if (fp.auftrag == null) fp.nach = []; ui.sector = s.sector; }
      else if (d.k === 'nach') { if (fp.auftrag == null) fp.nach = []; }
      else if (d.k === 'oft') { fp.oft = ui.fpOft = !fp.oft; if (!fp.oft) fp.nach = fp.nach.slice(0, 1); }
      else if (d.k === 'pct') fp.pct = PROZENT[(PROZENT.indexOf(fp.pct) + 1) % PROZENT.length];
      break;
    case 'fp-ort': if (!tippOrt(state, ui, fp, d.k!)) c.sfx.warn(); break;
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
  c.refresh();
  return true;
}

/** Tippen auf die Karte bei offenem Plan: Station oder Feld in der Nähe des Fingers; leerer Raum tut nichts */
export function flugplanTipp(sx: number, sy: number): boolean {
  const fp = c.ui.fp;
  if (!fp || c.ui.view !== 'sector') return false;
  const nah = liste.map((q) => { const [x, y] = c.cam.toScreen(q.x, q.z); return { q, r: Math.hypot(x - sx, y - sy) }; }).filter((x) => x.r < 46 * c.hudScale()).sort((a, b) => a.r - b.r)[0];
  if (nah && nah.q.art !== 'ort' && tippOrt(c.state(), c.ui, fp, nah.q.id)) { c.sfx.tap(); c.refresh(); }
  return true;
}

/** Zeichnen: nur wenn sich an der Oberfläche etwas ändert (aus renderUI) */
export function zeichneFlugplan(rat = false): void {
  const { ui } = c, state = c.state();
  if (ui.fp && (!flugplanShip(state, ui.fp) || !kannFlugplan(flugplanShip(state, ui.fp)!))) ui.fp = null;
  const an = !!ui.fp && ui.view === 'sector' && !ui.panel && !ui.modal;
  document.body.classList.toggle('plan-on', an);
  const html = an ? flugplanHtml(state, ui, rat) : '';
  morph(ebene, html);
  ebene.hidden = !html;
  liste = an ? schilder(state, ui) : [];
  if (karte.hidden !== !an) karte.hidden = !an;
  morph(karte, an ? schilderHtml(liste) : '');
  if (an) { messe(); stelleKamera(); richteAus(); }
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
  const sucht = suchtKaeufer(state, fp);
  const key = [fp.ship, fp.ware, fp.von, fp.nach.length > 0, sucht, ui.sector, fp.feld, ebene.offsetHeight > 0, Math.round(frei.oben / 40), Math.round(frei.unten / 40)].join('|');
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
  let p = passe(alle);
  // Steht die Strecke fest und passt nicht alles gut lesbar ins Bild, zeigt die Karte nur die Strecke (außer es wird noch ein Käufer gesucht)
  const strecke = mit.filter((q) => q.gewaehlt);
  if (strecke.length && !sucht && p.zoom < fit * 0.95) { const q = passe(strecke); if (q.zoom > p.zoom) p = { ...q, zoom: Math.min(q.zoom, fit * 1.5) }; }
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
