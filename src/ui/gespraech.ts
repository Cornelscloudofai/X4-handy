// Funkgespräche: zeigt die Schritte der Führung (fuehrung.ts) nacheinander. Oben steht, wer spricht und was gesagt wird,
// weiter geht es immer erst mit einem Tipp. Antworten stehen unten beim Daumen. Bittet jemand um etwas, bleibt der Satz stehen,
// bis es getan ist; ein Rahmen zeigt auf das Ziel. Antippen klappt die Bitte zu einem kleinen Namensschild zusammen.
import type { Wer, Zeile } from '../data/gespraeche';
import { TEILE, oeffne, type Teil } from '../engine/guide';
import { currentMission } from '../engine/story';
import type { GameState } from '../engine/types';
import type { Camera } from '../render/camera';
import { kopfBild } from '../render/portraits';
import { esc, morph } from './dom';
import { fragen, imAnfang, namen, NAMEN, satz, schritteVon, type Bitte, type Lage, type Schritt } from './fuehrung';
import type { UIState } from './uistate';

interface Ctx {
  state: () => GameState;
  ui: UIState;
  cam: Camera;
  refresh: () => void;
  save: () => void;
  hudScale: () => number;
  sfx: { funk: (wer: string) => void };
}
let c: Ctx;
let kasten: HTMLElement, antworten: HTMLElement, ring: HTMLElement;

/** Laufender Schritt; `zeilen` leer = es wird um etwas gebeten */
let jetzt: { kap: string; schritt: Schritt; zeilen: Zeile[]; i: number } | null = null;
/** „Vesh fragen“ und Nachklang: wird vor allem anderen gezeigt */
let zusatz: Zeile[] = [];
let bitte: Bitte | null = null, bitteText = '', zu = false, gescrollt = '', rollt = 0, rollBis = 0;
let stufe = 0, stufeKap = '';
let gezeigt = '';
/** gehört zu diesem Spielstand – nach Laden oder Neubeginn von vorn schauen */
let fuer: GameState | null = null;

export function initGespraech(ctx: Ctx, app: HTMLElement): void {
  c = ctx;
  const el = (id: string): HTMLElement => { const d = document.createElement('div'); d.id = id; d.hidden = true; app.append(d); return d; };
  kasten = el('funk');
  kasten.setAttribute('aria-live', 'polite');
  antworten = el('funkwahl');
  ring = el('funkring');
}

const gehoert = (s: GameState, id: string): boolean => !!s.funk?.includes(id);
const zeile = (): Zeile | null => zusatz[0] ?? jetzt?.zeilen[jetzt.i] ?? null;

/** Gehört der laufende Schritt zu dem Fenster, das gerade offen ist (z. B. die Liste der Module)? Dann wird darüber weitergeredet */
const imFenster = (): boolean => !!c.ui.modal && jetzt?.schritt.fenster === c.ui.modal.type;
/** Solange etwas anderes den Bildschirm füllt, wartet der Funk */
const verdeckt = (): boolean => (!!c.ui.modal && !imFenster()) || !!c.ui.placing || c.ui.panel?.type === 'more' || c.ui.view === 'galaxy' || /\b(banner-on|sc-on|sc-map|cine-on|intro-on)\b/.test(document.body.className);

function fertig(): void {
  const s = c.state(), j = jetzt;
  if (!j) return;
  jetzt = null;
  s.funk = [...(s.funk ?? []), j.schritt.id];
  j.schritt.danach?.(s);
  c.save();
}

/** Nächsten Schritt suchen und beginnen, erfüllte Bitten abhaken */
function weiter(): void {
  const s = c.state(), ui = c.ui, l: Lage = { fp: ui.fp ?? null, panel: ui.panel?.type ?? null, tab: ui.panel?.tab, sektorenkarte: ui.view === 'galaxy', fenster: ui.modal?.type ?? null, reiter: ui.modal?.type === 'modules' ? ui.modal.cat : undefined, suche: ui.search.modules ?? '', folge: ui.modulFolge };
  let vorher: Bitte | null = null;
  for (let n = 0; n < 8; n++) {
    const kap = currentMission(s)?.id;
    if (!kap) { jetzt = null; break; }
    if (jetzt && jetzt.kap !== kap) {
      // Lohn schon über „Aufträge“ abgeholt: Das Abschlussgespräch wird trotzdem noch geführt
      const rest = jetzt.zeilen.slice(jetzt.i);
      if (rest.length && jetzt.schritt.id.endsWith('-zu')) zusatz.push(...rest);
      jetzt = null;
    }
    if (!jetzt) {
      const q = schritteVon(s, kap).find((x) => !gehoert(s, x.id));
      if (!q || (q.ab && !q.ab(s, l))) { vorher = q?.vorher?.(s, l) ?? null; break; }
      schalteEin(q.oeffnet);
      q.beginn?.(s);
      jetzt = { kap, schritt: q, zeilen: q.rede?.(s, l) ?? [], i: 0 };
      zu = false;
    }
    // Wer im Fenster schon weiter ist, als gerade erklärt wird, muss sich den Rest nicht anhören
    if (jetzt.schritt.fenster && jetzt.schritt.bis?.(s, l)) { fertig(); continue; }
    if (jetzt.i < jetzt.zeilen.length) break;
    if (!jetzt.schritt.bis || jetzt.schritt.bis(s, l)) { fertig(); continue; }
    break;
  }
  bitte = jetzt && jetzt.i >= jetzt.zeilen.length ? jetzt.schritt.bitte?.(s, l) ?? null : jetzt ? null : vorher;
}

/** Teile der Oberfläche einschalten; das neue Feld in der Leiste leuchtet eine Weile */
function schalteEin(teile?: Teil[]): void {
  const s = c.state(), neu = teile?.filter((t) => s.guide && !s.guide.open.includes(t)) ?? [];
  if (!neu.length) return;
  oeffne(s, ...neu);
  c.ui.neuAn = neu;
  setTimeout(() => { if (c.ui.neuAn === neu) { c.ui.neuAn = undefined; c.refresh(); } }, 9000);
}

/** Kurzes Gemurmel in der Stimmlage der Figur, je länger der Satz, desto mehr Silben */
let silben: number[] = [];
function sprich(wer: string, text: string): void {
  silben.forEach(clearTimeout);
  silben = Array.from({ length: Math.min(9, 2 + Math.round(text.length / 22)) }, (_, i) => window.setTimeout(() => c.sfx.funk(wer), i * 115));
}

/** Bei jedem Zeichnen der Oberfläche */
export function zeichneFunk(): void {
  const s = c.state();
  if (s !== fuer) { if (fuer) Object.assign(c.ui, { fp: null, fpLetzt: undefined, fpOft: undefined, neuAn: undefined }); fuer = s; jetzt = null; zusatz = []; bitte = null; stufe = 0; gezeigt = ''; }
  weiter();
  const z = zeile(), offen = !verdeckt(), klein = !z && !!bitte && zu;
  if (!z && bitte && bitte.text !== bitteText) { bitteText = bitte.text; zu = false; }
  const wer: Wer | undefined = z?.wer ?? bitte?.wer, text = z?.text ?? bitte?.text ?? '';
  let html = '';
  if (offen && wer) {
    const n = z?.name ? { farbe: z.farbe ?? '#9fc3ff' } : NAMEN[wer], name = z?.name ?? namen(s, wer), bild = kopfBild(name, 'fu-bild');
    html = klein && zu
      ? `<button class="fu klein" data-act="funk-auf" style="--f:${n.farbe}" aria-label="${esc(name)}: Bitte wieder zeigen"><i class="fu-welle" aria-hidden="true"><s></s><s></s><s></s><s></s></i><b>${esc(name)}</b></button>`
      : `<button class="fu ${z ? 'rede' : 'bitte'}${bild ? ' mit-bild' : ''}" data-act="${z ? (z.wahl ? 'funk-nichts' : 'funk-weiter') : 'funk-zu'}" style="--f:${n.farbe}" data-key="${esc(name + text.slice(0, 40))}">
        ${bild}<span class="fu-kopf"><i class="fu-welle" aria-hidden="true"><s></s><s></s><s></s><s></s></i><b>${esc(name)}</b></span>
        <span class="fu-text">${esc(satz(s, text))}</span>${z && !z.wahl ? '<em class="fu-weiter" aria-label="Weiter"></em>' : ''}</button>`;
  }
  const neu = offen && wer ? wer + text : '';
  if (neu !== gezeigt) { gezeigt = neu; if (neu && z) sprich((z.name ?? namen(s, wer!)).toLowerCase(), text); }
  morph(kasten, html);
  kasten.hidden = !html;
  const wahl = offen && z?.wahl ? z.wahl.map((w, i) => `<button data-act="funk-wahl" data-i="${i}" data-key="${esc(w.text)}">${esc(w.text)}</button>`).join('') : '';
  morph(antworten, wahl);
  antworten.hidden = !wahl;
  document.body.classList.toggle('funk-wahl-an', !!wahl);
  document.body.classList.toggle('funk-fenster', !!html && !!c.ui.modal);
  const h = html && !(klein && zu) ? kasten.offsetHeight : 0;
  // Höhe der Leiste unten, damit in jedem Blatt der letzte Knopf darüber stehen bleibt
  const leiste = document.getElementById('nav')?.offsetHeight ?? 0;
  if (leiste && ring.dataset.leiste !== String(leiste)) { ring.dataset.leiste = String(leiste); document.documentElement.style.setProperty('--nav-h', `${leiste}px`); }
  if (kasten.dataset.h !== String(h)) { kasten.dataset.h = String(h); document.documentElement.style.setProperty('--funk-h', h ? `${h + 6}px` : '0px'); }
  richteFunk();
}

/** Letzte Berührung des Bildschirms und Zahl der Flüge zum gesuchten Schiff */
let griff = 0, fluege = 0, flugZu = '';
for (const e of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) window.addEventListener(e, () => { griff = performance.now(); }, { capture: true, passive: true });

/**
 * Liegt das gesuchte Schiff am Rand oder hinter Kasten und Leiste, rückt die Karte es ins freie Feld. Erledigt ist das erst,
 * wenn es dort wirklich steht: Ein Tipp während des Flugs bricht ihn ab, dann geht es kurz danach weiter.
 */
function insBild(k: string, wx: number, wz: number, x: number, y: number, g: number): void {
  if (gescrollt === k || c.cam.fliegt) return;
  if (flugZu !== k) { flugZu = k; fluege = 0; }
  const oben = Math.max(kasten.firstElementChild?.getBoundingClientRect().bottom ?? 0, 60) + g;
  const unten = Math.min(...['objective', 'nav'].map((id) => document.getElementById(id)?.getBoundingClientRect()).map((q) => (q?.height ? q.top : innerHeight)), innerHeight) - g;
  if (y > oben && y < unten && x > g && x < c.cam.w - g) { gescrollt = k; return; }
  // quer bleibt zwischen Kasten und Zielanzeige kaum Platz: dann rechts daneben über der Leiste
  const leiste = document.getElementById('nav')?.getBoundingClientRect().top ?? innerHeight, eng = unten - oben < g * 2;
  const zy = eng ? (oben + leiste - g) / 2 : (oben + unten) / 2, zx = eng ? c.cam.w * 0.68 : c.cam.w / 2;
  if (Math.hypot(x - zx, y - zy) < 4 || fluege >= 4) { gescrollt = k; return; }
  if (fluege && performance.now() - griff < 600) return;
  fluege++;
  c.cam.flyTo(wx - (zx - c.cam.w / 2) / c.cam.zoom, wz - (zy - c.cam.h / 2) / c.cam.zoom);
}

/** Ziel, das im letzten Bild zu finden war: taucht es neu auf (Blatt geschlossen und wieder geöffnet), wird wieder hingescrollt */
let zielDa = '';

/** Leuchtender Rahmen um das, was gemeint ist (jedes Bild, damit er beim Scrollen und Verschieben mitgeht) */
export function richteFunk(): void {
  if (!ring) return;
  const b = verdeckt() || zusatz.length ? null : bitte;
  let r: [number, number, number, number] | null = null, rund = false;
  if (!b?.ziel) zielDa = '';
  if (b?.schiff && !c.ui.panel && !c.ui.fp) {
    const s = c.state().ships.find((x) => x.id === b.schiff);
    if (s && s.sector === c.ui.sector) {
      const [x, y] = c.cam.toScreen(s.x, s.z), g = 27 * c.hudScale();
      const karte = document.getElementById('card')?.getBoundingClientRect();
      if (karte?.width && x > karte.left && x < karte.right && y > karte.top && y < karte.bottom) {
        // Eine offene Info-Karte liegt über dem Schiff: erst einmal auf ihren Schließen-Knopf zeigen
        const q = document.querySelector('#card [data-act="select-clear"]')?.getBoundingClientRect();
        if (q?.width) { r = [q.left - 4, q.top - 4, q.width + 8, q.height + 8]; rund = true; }
      } else {
        insBild(s.id + b.text, s.x, s.z, x, y, g);
        r = [x - g, y - g, g * 2, g * 2]; rund = true;
      }
    }
  } else if (b?.ziel) {
    const el = document.querySelector<HTMLElement>(b.ziel), q = el?.getBoundingClientRect(), da = q?.width ? b.ziel + b.text : '';
    if (da !== zielDa) { zielDa = da; gescrollt = ''; rollt = rollBis = 0; }
    if (el && q?.width) {
      // hinscrollen, wenn das Ziel im offenen Blatt weiter unten steht. Die Bewegung kann unterbrochen werden (neue Trefferliste, Tastatur geht zu):
      // dann noch einmal, bis das Ziel einmal ganz zu sehen war – danach scrollt der Spieler, wohin er will
      const blatt = el.closest('.sheet-body, #card > .card')?.getBoundingClientRect(), unten = el.closest('#modal, #card') ? 0 : document.getElementById('nav')?.offsetHeight ?? 80;
      if (blatt && gescrollt !== b.ziel + b.text) {
        const zeit = performance.now();
        if ((q.top >= blatt.top && q.bottom <= blatt.bottom - unten - 8) || rollt >= 4) gescrollt = b.ziel + b.text;
        else if (zeit > rollBis) { rollt++; rollBis = zeit + 700; el.scrollIntoView({ block: blatt.height < 420 ? 'nearest' : 'center', behavior: c.ui.reducedMotion ? 'auto' : 'smooth' }); }
      }
      if (!blatt || (q.bottom > blatt.top + 8 && q.top < blatt.bottom)) r = [q.left - 5, q.top - 5, q.width + 10, q.height + 10];
    }
  }
  if (ring.hidden === !!r) ring.hidden = !r;
  if (!r) return;
  ring.className = rund ? 'rund' : '';
  ring.style.transform = `translate(${r[0].toFixed(1)}px, ${r[1].toFixed(1)}px)`;
  ring.style.width = `${r[2].toFixed(1)}px`;
  ring.style.height = `${r[3].toFixed(1)}px`;
}

/** Tipp in den Kreis auf der Karte: gemeint ist immer das Schiff, auch wenn es vor einer Station steht */
export function funkSchiff(sx: number, sy: number): string | null {
  if (!bitte?.schiff || ring.hidden) return null;
  const s = c.state().ships.find((x) => x.id === bitte!.schiff);
  if (!s || s.sector !== c.ui.sector) return null;
  const [x, y] = c.cam.toScreen(s.x, s.z);
  return Math.hypot(sx - x, sy - y) < 40 * c.hudScale() ? s.id : null;
}

/** Klicks des Funks; true = erledigt */
export function funkKlick(a: string, d: DOMStringMap): boolean {
  if (!a.startsWith('funk-') && a !== 'fp-rat') return false;
  const s = c.state();
  const los = (): void => { if (zusatz.length) zusatz.shift(); else if (jetzt) jetzt.i++; };
  switch (a) {
    case 'funk-weiter': los(); break;
    case 'funk-wahl': {
      const w = zeile()?.wahl?.[Number(d.i)];
      if (!w) break;
      const mehr = w.tat?.(s);
      if (mehr?.length) w.dann = [...w.dann, ...mehr];
      if (w.tat) c.save();
      if (zusatz.length) zusatz.splice(0, 1, ...w.dann);
      else if (jetzt) jetzt.zeilen = [...jetzt.zeilen.slice(0, jetzt.i), ...w.dann, ...jetzt.zeilen.slice(jetzt.i + 1)];
      break;
    }
    case 'funk-zu': zu = true; break;
    // Kasten wieder aufgeklappt: das gesuchte Schiff noch einmal zeigen, falls die Karte inzwischen woanders steht
    case 'funk-auf': zu = false; gescrollt = flugZu = ''; break;
    case 'funk-fragen': case 'fp-rat': {
      if (bitte && a === 'funk-fragen') { zu = false; c.ui.panel = null; break; }
      const kap = currentMission(s)?.id ?? '';
      if (kap !== stufeKap) { stufeKap = kap; stufe = 0; }
      const q = fragen(s, stufe++);
      if (q && !zeile()) { zusatz = [q]; if (c.ui.panel?.type === 'missions') c.ui.panel = null; }
      break;
    }
    default: break;
  }
  c.refresh();
  return true;
}

/** Ein Gespräch von außerhalb der Kampagne anfangen (Stationsleute, Begegnungen). false = es redet schon jemand */
export function rede(zeilen: Zeile[]): boolean {
  if (zeile() || !zeilen.length) return false;
  zusatz = [...zeilen];
  return true;
}
/** Spricht gerade jemand oder steht eine Bitte offen? */
export const funkAn = (): boolean => !kasten.hidden;
/** Stehen unten Antworten zur Wahl? */
export const funkWahl = (): boolean => !!zeile()?.wahl && !verdeckt();
/** Im Flugplan steht „Vesh fragen“, wenn gerade niemand von selbst etwas sagt */
export const ratImPlan = (): boolean => imAnfang(c.state()) && !zeile() && !bitte;

/** Felder der Leiste, die noch dunkel sind, und was man dazu sagt */
export const FELD: Record<string, Teil> = { stations: 'stationen', station: 'stationen', fleet: 'flotte', ship: 'flotte', planner: 'planer', missions: 'auftraege', market: 'handel', ware: 'handel', sector: 'galaxie', galaxy: 'galaxie' };
export const nochZu = (t: Teil): string => `${TEILE[t]}: Das kommt mit einer der nächsten Aufgaben dazu. Im Menü kannst du auch gleich alles einschalten.`;
