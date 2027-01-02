// Bindeglied zwischen Hangar-Ansicht (HTML) und 3D-Halle (src/hangar3d): lädt sie erst bei Bedarf, hängt ihr Bild in das
// Fenster, übersetzt Ziehen und Spreizen und blendet die Bedienung beim ersten Betreten und beim Umsehen aus.
// Ohne WebGL 2 oder bei einem Ladefehler bleibt das gemalte Hallenbild stehen.
import type { Blick, Halle } from '../hangar3d/szene';
import { sfx } from './sound';

/** Schiffe, die es in 3D gibt: alle S-Jäger der Split in der Jägerbucht, Dragon und Cobra auf der Plattform, die großen Schiffe an ihren Liegeplätzen im Dock */
export const HALLE_3D: ReadonlySet<string> = new Set(['jaguar', 'mamba', 'asp', 'balaur', 'chimera', 'wolf', 'dragon', 'cobra', 'sturmfregatte', 'klapperschlange', 'raptor']);

const AUGE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
/** Platz für das 3D-Bild; data-static: der Abgleich lässt den Inhalt in Ruhe, auch beim Blättern zum nächsten Schiff */
export const halle3dHtml = (schiff: string) => (HALLE_3D.has(schiff) && !fehler ? `<div class="hgr-3d" data-key="h3d" data-static></div>` : '');
export const auge3dHtml = (schiff: string) => (HALLE_3D.has(schiff) && !fehler ? `<button class="hgr-iconbtn h3d-auge" data-h3d="auge" aria-label="In der Halle umsehen">${AUGE}</button>` : '');

let halle: Halle | null = null, laeuft: Promise<void> | null = null, fehler = false, besucht = false, frei = false, nah = false, zurueck = false, turmblick = false, turmnr = -1, ende = 0, ordne: () => void = () => undefined;
const gehoert = new WeakSet<Element>(), gesehen = new Set<string>();
/** die Halle füllt den ganzen Bildschirm: die Karte dahinter muss nicht gezeichnet werden */
export const halle3dDeckt = () => !!halle && halle.flaeche.classList.contains('h3d-an') && halle.flaeche.isConnected && halle.messung.b >= window.innerWidth - 1;
/** nur für Messungen und Browserprüfungen */
export const halle3dStand = () => ({ geladen: !!halle, steht: halle?.steht ?? '', hebt: !!halle?.hebt, wo: halle?.wo ?? '', tuerme: halle?.turmarten ?? [], naehe: halle?.naehe ?? 0, fehler, frei, messung: halle?.messung ?? null, amZiel: () => halle?.amZiel() });
(globalThis as { __halle3d?: unknown }).__halle3d = halle3dStand;

const kannWebgl2 = () => { try { return typeof DecompressionStream !== 'undefined' && !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };

function aufraeumen(): void { halle?.weg(); halle = null; laeuft = null; frei = false; }

/**
 * Nach jedem Zeichnen des Hangars aufrufen. Gibt die laufende Halle zurück oder null, solange noch das gemalte Bild steht.
 * blick: worauf die Kamera schaut; ruhig: weniger Bewegung gewünscht; anteil: Länge des Schiffs im
 * gemalten Bild (Anteil der Bildhöhe); neu: Halle ist fertig, Ansicht noch einmal ordnen
 */
export function halle3d(hgr: HTMLElement, schiff: string, blick: Blick, ruhig: boolean, anteil: number, neu: () => void): Halle | null {
  const platz = hgr.querySelector<HTMLElement>('.hgr-3d'); if (!platz || fehler) return null;
  window.clearTimeout(ende);
  if (!halle && !laeuft) {
    if (!kannWebgl2()) { fehler = true; return null; }
    let fertig = 0; const zeigt = () => { const l = document.querySelector<HTMLElement>('.hgr-3d .h3d-lade i'); if (l) l.style.transform = `scaleX(${fertig})`; };
    laeuft = import('../hangar3d/szene').then(async (m) => {
      const h = new m.Halle(); h.tuerme((hgr.dataset.tuerme ?? '').split(',')); h.flaeche.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fehler = halle === h; if (halle === h) { h.halt(); h.flaeche.remove(); halle = null; } });
      await h.lade(schiff, (a) => { fertig = Math.max(fertig, a); zeigt(); }); halle = h; ende = window.setTimeout(aufraeumen, 20_000); neu(); // wer inzwischen weitergeblättert hat, braucht sie nicht
    }).catch((e) => { console.warn('3D-Halle:', e); fehler = true; halle = null; platz.replaceChildren(); neu(); });
  }
  const h = halle; if (!h) { if (!platz.firstElementChild) platz.innerHTML = '<div class="h3d-lade"><small>Die Halle wird hergerichtet</small><b><i></i></b></div>'; return null; }
  h.anteil = anteil; const anders = h.tuerme((hgr.dataset.tuerme ?? '').split(',')), fremd = h.flaeche.parentElement !== platz; if (h.wunsch !== schiff) { nah = false; h.zeige({ art: 'halle' }, 0.355, true); h.wechsle(schiff, fremd).catch((e) => { console.warn('3D-Halle:', e); fehler = true; h.halt(); h.flaeche.remove(); if (halle === h) halle = null; platz.replaceChildren(); neu(); }); }
  if (fremd) {
    platz.append(h.flaeche); const l = platz.querySelector('.h3d-lade'); if (l) { l.classList.add('h3d-weg'); window.setTimeout(() => l.remove(), 900); } h.groesse(platz.clientWidth, platz.clientHeight); frei = nah = false; h.flaeche.className = 'h3d-bild'; h.beimHub = (was) => {
      if (was === 'los') sfx.valve(); else if (was === 'flug') sfx.boost(); else if (was === 'turm') sfx.place(); else sfx.dock();
      if (was === 'flug' && !gesehen.has(h.ansage)) { gesehen.add(h.ansage); h.flaeche.classList.add('h3d-kino'); } // der erste Flug zu jedem Ort gehört der Kamera; antippen holt die Bedienung zurück
    };
    new ResizeObserver((_, o) => { if (!platz.isConnected) o.disconnect(); else if (halle) halle.groesse(platz.clientWidth, platz.clientHeight); }).observe(platz);
    const ruf = document.createElement('span'), mess = document.createElement('span'); ruf.className = 'h3d-ruf'; ruf.textContent = h.ansage; mess.className = 'h3d-mess'; platz.append(ruf, mess); // nur beim Umsehen zu sehen: wie flüssig läuft es auf diesem Gerät?
    const waechter = () => { platz.classList.toggle('h3d-wartet', h.wartet); if (h.wartet) ruf.textContent = h.ansage; if (!h.imAuftritt) h.flaeche.classList.remove('h3d-kino'); const m = h.messung; if (m.ms) mess.textContent = `${Math.round(1000 / m.ms)} Bilder je Sekunde · ${Math.round(m.b * m.aufl)} × ${Math.round(m.h * m.aufl)} Bildpunkte`; if (h.flaeche.isConnected) return; h.halt(); window.clearInterval(uhr); ende = window.setTimeout(aufraeumen, 20_000); }, uhr = window.setInterval(waechter, 400); // Fenster zu: anhalten, nach 20 s den Speicher freigeben
    if (!besucht && !ruhig) { h.auftritt(5.6); h.flaeche.classList.add('h3d-kino'); }
    besucht = true; h.start(); requestAnimationFrame(() => h.flaeche.classList.add('h3d-an'));
  }
  // Türme gewählt: sie zeigen kurz, was sie können. Die Kamera schaut auf den Platz, an dem gerade getauscht wird
  const offen = hgr.classList.contains('open') ? hgr.dataset.view : '', tuerme = offen === 'turret' || offen === 'lturret'; if (!tuerme) turmnr = -1; else if (anders >= 0) turmnr = anders; else if (turmnr < 0) turmnr = Math.max(0, (hgr.dataset.tuerme ?? '').split(',').findIndex((a) => a.startsWith('l-') === (offen === 'lturret'))); if (tuerme && !turmblick) h.turmprobe(); turmblick = tuerme;
  const dort = tuerme ? h.turmort(turmnr) : null; if (dort) blick = { art: 'teil', punkt: dort, nah: true, turm: turmnr };
  h.ruhig = ruhig; h.flaeche.classList.toggle('h3d-frei', frei || nah); h.zeige(frei ? { art: 'frei' } : blick, frei || nah ? 0.5 : hgr.classList.contains('open') ? 0.25 : 0.355, zurueck); zurueck = false;
  const buehne = hgr.querySelector<HTMLElement>('.hgr-stage')!;
  if (!gehoert.has(buehne)) { gehoert.add(buehne); bedienung(buehne); }
  const auge = hgr.querySelector<HTMLElement>('.h3d-auge');
  ordne = neu; // Auge: Bedienung weg und umsehen; beim Umsehen oder nach dem Zoomen zurück zur Übersicht
  if (auge && !gehoert.has(auge)) { gehoert.add(auge); auge.addEventListener('click', () => { if (frei || nah) { frei = nah = false; zurueck = true; } else frei = true; ordne(); }); }
  return h;
}

/** Wer deutlich heran- oder hinauszoomt, will schauen: Bedienung ausblenden, bei normalem Abstand wieder zeigen */
function schaut(b: HTMLElement): void {
  if (!halle || frei) return; const n = halle.naehe, offen = !!b.closest('.hgr.open'), spiel = nah ? 0.06 : 0, jetzt = n < (offen ? 0.5 : 0.8) + spiel || n > 1.18 - spiel; if (jetzt !== nah) { nah = jetzt; ordne(); }
}

function bedienung(b: HTMLElement): void {
  const darf = (e: Event) => halle && halle.flaeche.isConnected && !(e.target as HTMLElement).closest('button, .hgr-hots');
  let ab: { x: number; y: number; t: number; id: number } | null = null, tipp = { x: 0, y: 0, t: 0 };
  b.addEventListener('pointerdown', (e) => { if (!darf(e)) return; if (halle!.imAuftritt) { halle!.abkuerzen(); halle!.flaeche.classList.remove('h3d-kino'); return; } b.setPointerCapture(e.pointerId); halle!.runter(e.pointerId, e.clientX, e.clientY); ab = ab ? null : { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId }; });
  b.addEventListener('pointermove', (e) => { halle?.zieh(e.pointerId, e.clientX, e.clientY); if (ab && Math.hypot(e.clientX - ab.x, e.clientY - ab.y) > 12) ab = null; if (e.buttons) schaut(b); });
  for (const n of ['pointerup', 'pointercancel'] as const) b.addEventListener(n, (e) => {
    halle?.hoch(e.pointerId); const kurz = n === 'pointerup' && ab?.id === e.pointerId && e.timeStamp - ab.t < 260; ab = null; if (!kurz || !halle) return;
    if (e.timeStamp - tipp.t < 340 && Math.hypot(e.clientX - tipp.x, e.clientY - tipp.y) < 44) { halle.doppelt(e.clientX, e.clientY); tipp.t = 0; schaut(b); } else tipp = { x: e.clientX, y: e.clientY, t: e.timeStamp }; // zweimal tippen: heran oder zurück
  });
  b.addEventListener('wheel', (e) => { if (!darf(e)) return; e.preventDefault(); halle!.rad(e.deltaY, e.clientX, e.clientY); schaut(b); }, { passive: false });
}
