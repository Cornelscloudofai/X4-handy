// Bindeglied zwischen Hangar-Ansicht (HTML) und 3D-Halle (src/hangar3d): lädt sie erst bei Bedarf, hängt ihr Bild in das
// Fenster, übersetzt Ziehen und Spreizen und blendet die Bedienung beim ersten Betreten und beim Umsehen aus.
// Ohne WebGL 2 oder bei einem Ladefehler bleibt das gemalte Hallenbild stehen.
import type { Blick, Halle } from '../hangar3d/szene';

/** Schiffe, die es schon in 3D gibt (Probe: Mamba) */
export const HALLE_3D: ReadonlySet<string> = new Set(['mamba']);

const AUGE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
/** Platz für das 3D-Bild; data-static: der Abgleich lässt den Inhalt in Ruhe */
export const halle3dHtml = (schiff: string) => (HALLE_3D.has(schiff) && !fehler ? `<div class="hgr-3d" data-key="h3d-${schiff}" data-static></div>` : '');
export const auge3dHtml = (schiff: string) => (HALLE_3D.has(schiff) && !fehler ? `<button class="hgr-iconbtn h3d-auge" data-h3d="auge" aria-label="In der Halle umsehen">${AUGE}</button>` : '');

let halle: Halle | null = null, laeuft: Promise<void> | null = null, geladen = '', fehler = false, besucht = false, frei = false, ende = 0;
const gehoert = new WeakSet<Element>();
/** die Halle füllt den ganzen Bildschirm: die Karte dahinter muss nicht gezeichnet werden */
export const halle3dDeckt = () => !!halle && halle.flaeche.classList.contains('h3d-an') && halle.flaeche.isConnected && halle.messung.b >= window.innerWidth - 1;
/** nur für Messungen und Browserprüfungen */
export const halle3dStand = () => ({ geladen, fehler, frei, messung: halle?.messung ?? null, amZiel: () => halle?.amZiel() });
(globalThis as { __halle3d?: unknown }).__halle3d = halle3dStand;

const kannWebgl2 = () => { try { return typeof DecompressionStream !== 'undefined' && !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };

function aufraeumen(): void { halle?.weg(); halle = null; geladen = ''; laeuft = null; frei = false; }

/**
 * Nach jedem Zeichnen des Hangars aufrufen. Gibt die laufende Halle zurück oder null, solange noch das gemalte Bild steht.
 * blick: worauf die Kamera schaut; ruhig: weniger Bewegung gewünscht; neu: Halle ist fertig, Ansicht noch einmal ordnen
 */
export function halle3d(hgr: HTMLElement, blick: Blick, ruhig: boolean, neu: () => void): Halle | null {
  const platz = hgr.querySelector<HTMLElement>('.hgr-3d'); if (!platz || fehler) return null;
  const schiff = platz.dataset.key!.slice(4); window.clearTimeout(ende);
  if (!halle && !laeuft) {
    if (!kannWebgl2()) { fehler = true; return null; }
    let anteil = 0; const zeigt = () => { const l = document.querySelector<HTMLElement>('.hgr-3d .h3d-lade i'); if (l) l.style.transform = `scaleX(${anteil})`; };
    laeuft = import('../hangar3d/szene').then(async (m) => {
      const h = new m.Halle(); h.flaeche.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fehler = halle === h; if (halle === h) { h.halt(); h.flaeche.remove(); halle = null; } });
      await h.lade(schiff, (a) => { anteil = a; zeigt(); }); halle = h; geladen = schiff; ende = window.setTimeout(aufraeumen, 20_000); neu(); // wer inzwischen weitergeblättert hat, braucht sie nicht
    }).catch((e) => { console.warn('3D-Halle:', e); fehler = true; halle = null; platz.replaceChildren(); neu(); });
  }
  const h = halle; if (!h || geladen !== schiff) { if (!platz.firstElementChild) platz.innerHTML = '<div class="h3d-lade"><small>Die Halle wird hergerichtet</small><b><i></i></b></div>'; return null; }
  if (h.flaeche.parentElement !== platz) {
    platz.append(h.flaeche); const l = platz.querySelector('.h3d-lade'); if (l) { l.classList.add('h3d-weg'); window.setTimeout(() => l.remove(), 900); } h.groesse(platz.clientWidth, platz.clientHeight); frei = false; h.flaeche.className = 'h3d-bild';
    new ResizeObserver((_, o) => { if (!platz.isConnected) o.disconnect(); else if (halle) halle.groesse(platz.clientWidth, platz.clientHeight); }).observe(platz);
    const mess = document.createElement('span'); mess.className = 'h3d-mess'; platz.append(mess); // nur beim Umsehen zu sehen: wie flüssig läuft es auf diesem Gerät?
    const waechter = () => { if (!h.imAuftritt) h.flaeche.classList.remove('h3d-kino'); const m = h.messung; if (m.ms) mess.textContent = `${Math.round(1000 / m.ms)} Bilder je Sekunde · ${Math.round(m.b * m.aufl)} × ${Math.round(m.h * m.aufl)} Bildpunkte`; if (h.flaeche.isConnected) return; h.halt(); window.clearInterval(uhr); ende = window.setTimeout(aufraeumen, 20_000); }, uhr = window.setInterval(waechter, 400); // Fenster zu: anhalten, nach 20 s den Speicher freigeben
    if (!besucht && !ruhig) { h.auftritt(5.6); h.flaeche.classList.add('h3d-kino'); }
    besucht = true; h.start(); requestAnimationFrame(() => h.flaeche.classList.add('h3d-an'));
  }
  h.ruhig = ruhig; h.flaeche.classList.toggle('h3d-frei', frei); h.zeige(frei ? { art: 'frei' } : blick, frei ? 0.5 : hgr.classList.contains('open') ? 0.25 : 0.355);
  const buehne = hgr.querySelector<HTMLElement>('.hgr-stage')!;
  if (!gehoert.has(buehne)) { gehoert.add(buehne); bedienung(buehne); }
  const auge = hgr.querySelector<HTMLElement>('.h3d-auge');
  if (auge && !gehoert.has(auge)) { gehoert.add(auge); auge.addEventListener('click', () => { frei = !frei; neu(); }); }
  return h;
}

function bedienung(b: HTMLElement): void {
  const darf = (e: Event) => halle && halle.flaeche.isConnected && !(e.target as HTMLElement).closest('button, .hgr-hots');
  b.addEventListener('pointerdown', (e) => { if (!darf(e)) return; if (halle!.imAuftritt) { halle!.abkuerzen(); halle!.flaeche.classList.remove('h3d-kino'); return; } b.setPointerCapture(e.pointerId); halle!.runter(e.pointerId, e.clientX, e.clientY); });
  b.addEventListener('pointermove', (e) => halle?.zieh(e.pointerId, e.clientX, e.clientY));
  for (const n of ['pointerup', 'pointercancel'] as const) b.addEventListener(n, (e) => halle?.hoch(e.pointerId));
  b.addEventListener('wheel', (e) => { if (!darf(e)) return; e.preventDefault(); halle!.rad(e.deltaY); }, { passive: false });
}
