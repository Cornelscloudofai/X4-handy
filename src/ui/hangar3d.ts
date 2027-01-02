// Bindeglied zwischen Hangar-Ansicht (HTML) und 3D-Halle (src/hangar3d): lädt sie erst bei Bedarf, hängt ihr Bild in das
// Fenster, zeigt beim Laden einen Kasten mit Balken, übersetzt Ziehen und Spreizen und blendet die Bedienung beim ersten Betreten
// und beim Umsehen aus. Geht unterwegs etwas schief (Verbindung, Grafikkarte), wird neu versucht oder die Halle neu aufgebaut;
// das gemalte Hallenbild bleibt nur ohne WebGL 2 stehen oder wenn der Aufbau mehrmals hintereinander scheitert.
import type { Blick, Halle } from '../hangar3d/szene';
import { SHIP_IDS, SHIPS, type ShipId } from '../minigames/loadout';
import { sfx } from './sound';

/** Schiffe, die es in 3D gibt: alle S-Jäger der Split in der Jägerbucht, Dragon und Cobra auf der Plattform, die großen Schiffe an ihren Liegeplätzen im Dock */
export const HALLE_3D: ReadonlySet<string> = new Set(['jaguar', 'mamba', 'asp', 'balaur', 'chimera', 'wolf', 'dragon', 'cobra', 'sturmfregatte', 'klapperschlange', 'raptor']);

const AUGE = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
/** Platz für das 3D-Bild; data-static: der Abgleich lässt den Inhalt in Ruhe, auch beim Blättern zum nächsten Schiff */
export const halle3dHtml = (schiff: string) => (HALLE_3D.has(schiff) && !nur2d() ? `<div class="hgr-3d" data-key="h3d" data-static></div>` : '');
export const auge3dHtml = (schiff: string) => (HALLE_3D.has(schiff) && !nur2d() ? `<button class="hgr-iconbtn h3d-auge" data-h3d="auge" aria-label="In der Halle umsehen">${AUGE}</button>` : '');

/** halle: fertig und zu sehen; bau: wird gerade zum ersten Mal hergerichtet */
let halle: Halle | null = null, bau: Halle | null = null, laeuft = false, besucht = false, frei = false, nah = false, zurueck = false, turmblick = false, turmnr = -1, ordne: () => void = () => undefined;
/** Das Gerät kann kein WebGL 2; nach wiederholtem Scheitern: so lange (Zeitpunkt) bleibt es beim gemalten Bild */
let kein3d = false, sperre = 0, brueche = 0, letzterBruch = 0, wieder = 0, uhr = 0, ende = 0;
const gehoert = new WeakSet<Element>(), gesehen = new Set<string>();
const nur2d = (): boolean => kein3d || Date.now() < sperre;
/** die Halle füllt den ganzen Bildschirm: die Karte dahinter muss nicht gezeichnet werden */
export const halle3dDeckt = () => !!halle && halle.flaeche.classList.contains('h3d-an') && halle.flaeche.isConnected && halle.messung.b >= window.innerWidth - 1;
/** nur für Messungen und Browserprüfungen */
export const halle3dStand = () => ({ geladen: !!halle, steht: halle?.steht ?? '', hebt: !!halle?.hebt, wo: halle?.wo ?? '', tuerme: halle?.turmarten ?? [], naehe: halle?.naehe ?? 0, fehler: nur2d(), frei, messung: halle?.messung ?? null, ladung: (halle ?? bau)?.ladung ?? null, lager: halle?.lagerstand ?? null, amZiel: () => halle?.amZiel() });
(globalThis as { __halle3d?: unknown }).__halle3d = halle3dStand;

const kannWebgl2 = () => { try { return typeof DecompressionStream !== 'undefined' && typeof createImageBitmap !== 'undefined' && !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };

/** Halle abbauen und die Grafikkarte freigeben. Die geholten Dateien bleiben im Arbeitsspeicher, der nächste Aufbau geht schnell */
function aufraeumen(): void { const h = halle; halle = null; frei = false; h?.weg(); window.clearInterval(ende); }
/** Hangar verlassen: Die Halle bleibt noch drei Minuten stehen, aber nur, bis ein Einsatz die Grafikkarte braucht */
function nachlauf(): void { window.clearInterval(ende); const bis = Date.now() + 180_000; ende = window.setInterval(() => { if (!halle || Date.now() > bis || document.querySelector('.mg')) aufraeumen(); }, 1000); }

/** Ohne diese Halle geht es nicht weiter (Grafikkarte weg, etwa nach längerer Zeit im Hintergrund): neu aufbauen, sobald die Seite zu sehen ist */
function bruch(h: Halle | null, e?: unknown): void {
  if (h && h !== halle && h !== bau) return; console.info('3D-Halle wird neu aufgebaut:', e ?? 'Grafikkarte verloren'); const alt = h ?? bau ?? halle; halle = bau = null; laeuft = false; alt?.weg(); const t = Date.now(); brueche = t - letzterBruch < 90_000 ? brueche + 1 : 1; letzterBruch = t; if (brueche > 4) { sperre = t + 60_000; brueche = 0; }
  const los = () => { if (document.hidden) document.addEventListener('visibilitychange', los, { once: true }); else { wieder = 0; ordne(); } }; window.clearTimeout(wieder); wieder = window.setTimeout(los, 500 * Math.max(1, brueche));
}
document.addEventListener('visibilitychange', () => { if (document.hidden) halle?.entlaste(); else if (halle?.flaeche.isConnected) void halle.vorladen(); }); // im Hintergrund wenig belegen: Sonst nimmt das Telefon der Seite die Grafikkarte weg

function richteHer(schiff: string, tuerme: string[]): void {
  laeuft = true; import('../hangar3d/szene').then(async (m) => {
    const h = (bau = new m.Halle()); h.leiste = SHIP_IDS.filter((id) => HALLE_3D.has(id)); h.tuerme(tuerme); h.beimBruch = () => bruch(h); h.flaeche.addEventListener('webglcontextlost', (e) => { e.preventDefault(); bruch(h); });
    await h.lade(schiff); if (bau !== h) return; halle = h; bau = null; laeuft = false; if (!document.querySelector('.hgr-3d')) nachlauf(); ordne(); // wer inzwischen weitergeblättert hat, braucht sie nicht
  }).catch((e) => { if (laeuft) bruch(bau, e); });
}

let vorgeholt = '';
/** Der Simulator ist offen, der Hangar einen Tipp entfernt: seine Dateien schon im Hintergrund holen */
export function halle3dVorab(schiff: string): void {
  if (halle || laeuft || vorgeholt === schiff || nur2d() || !HALLE_3D.has(schiff) || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return; vorgeholt = schiff;
  const offen = () => !!document.querySelector('#modal:not([hidden])') && !document.querySelector('.mg'); window.setTimeout(() => { if (!offen()) { vorgeholt = ''; return; } void import('../hangar3d/szene').then((m) => m.vorab(schiff, offen)).catch(() => undefined); }, 1500);
}

// ---------- Ladekasten ----------
/** ab: Stand beim Erscheinen; was schon vorgeladen war, zählt nicht mit, der Balken beginnt immer links */
const last = { schiff: '', anteil: 0, ab: 0, seit: 0, sichtbar: 0 };
/** „Bitte warten“ mit Balken, solange wirklich etwas lädt. Liegt alles bereit, erscheint er nicht: Dann dauert nur die Fahrt der Scheibe */
function zeigeLadung(platz: HTMLElement): void {
  const h = halle ?? bau, l = h ? h.ladung : laeuft || wieder ? { anteil: 0, fehlt: true, liegt: false, stockt: false } : null, jetzt = performance.now(), schiff = platz.closest<HTMLElement>('.hgr')?.dataset.schiff ?? ''; let k = platz.querySelector<HTMLElement>('.h3d-lade:not(.h3d-weg)');
  if (schiff !== last.schiff) Object.assign(last, { schiff, anteil: 0, seit: 0 }); const wartet = !!l && (!halle || l.fehlt || halle.wartet); if (!wartet) last.seit = 0; else if (!last.seit) last.seit = jetzt;
  if (!k && wartet && (!halle || jetzt - last.seit > (l.fehlt ? 120 : l.liegt ? 1200 : 300))) { k = document.createElement('div'); k.className = 'h3d-lade'; k.setAttribute('role', 'status'); k.innerHTML = '<strong>Bitte warten</strong><small></small><b><i></i></b><em></em>'; platz.append(k); last.sichtbar = jetzt; last.ab = halle ? Math.min(0.9, l!.anteil) : 0; }
  platz.classList.toggle('h3d-laedt', !!k); if (!k) return;
  if (!l) { if (jetzt - last.sichtbar < 600) return; k.querySelector('i')!.style.transform = 'scaleX(1)'; k.querySelector('em')!.textContent = '100 %'; k.classList.add('h3d-weg'); const q = k; window.setTimeout(() => q.remove(), 700); return; }
  last.anteil = Math.max(last.anteil, (l.anteil - last.ab) / (1 - last.ab)); const text = l.stockt ? 'Die Verbindung stockt, es wird weiter versucht' : halle ? `${SHIPS[schiff as ShipId]?.name ?? 'Das Schiff'} wird bereitgestellt` : 'Die Halle wird hergerichtet', s = k.querySelector('small')!; if (s.textContent !== text) s.textContent = text;
  k.querySelector('i')!.style.transform = `scaleX(${Math.max(0.02, last.anteil).toFixed(3)})`; k.querySelector('em')!.textContent = `${Math.round(Math.min(0.99, last.anteil) * 100)} %`;
}
/** läuft, solange der Hangar mit einem 3D-Schiff offen ist */
function takt(): void {
  const platz = document.querySelector<HTMLElement>('.hgr-3d'), h = halle; if (!platz) { window.clearInterval(uhr); uhr = 0; if (h) { h.halt(); h.entlaste(); nachlauf(); } return; }
  zeigeLadung(platz); if (!h) return; platz.classList.toggle('h3d-wartet', h.wartet); const ruf = platz.querySelector('.h3d-ruf'), mess = platz.querySelector('.h3d-mess'), m = h.messung; if (h.wartet && ruf) ruf.textContent = h.ansage; if (!h.imAuftritt) h.flaeche.classList.remove('h3d-kino');
  if (m.ms && mess) mess.textContent = `${Math.round(1000 / m.ms)} Bilder je Sekunde · ${Math.round(m.b * m.aufl)} × ${Math.round(m.h * m.aufl)} Bildpunkte`;
}

/**
 * Nach jedem Zeichnen des Hangars aufrufen. Gibt die laufende Halle zurück oder null, solange noch das gemalte Bild steht.
 * blick: worauf die Kamera schaut; ruhig: weniger Bewegung gewünscht; anteil: Länge des Schiffs im
 * gemalten Bild (Anteil der Bildhöhe); neu: Halle ist fertig, Ansicht noch einmal ordnen
 */
export function halle3d(hgr: HTMLElement, schiff: string, blick: Blick, ruhig: boolean, anteil: number, neu: () => void): Halle | null {
  const platz = hgr.querySelector<HTMLElement>('.hgr-3d'); if (!platz || nur2d()) return null; const gewaehlt = (hgr.dataset.tuerme ?? '').split(',');
  ordne = neu; window.clearInterval(ende); if (!uhr) uhr = window.setInterval(takt, 120);
  if (!halle && !laeuft && !wieder) { if (!kannWebgl2()) { kein3d = true; return null; } richteHer(schiff, gewaehlt); }
  const h = halle; if (!h) { bau?.umentscheiden(schiff); zeigeLadung(platz); return null; }
  h.anteil = anteil; const anders = h.tuerme(gewaehlt), fremd = h.flaeche.parentElement !== platz; if (h.wunsch !== schiff) { nah = false; h.zeige({ art: 'halle' }, 0.355, true); h.wechsle(schiff, fremd); zeigeLadung(platz); }
  if (fremd) {
    platz.prepend(h.flaeche); for (const q of platz.querySelectorAll('.h3d-ruf, .h3d-mess')) q.remove(); h.groesse(platz.clientWidth, platz.clientHeight); frei = nah = false; h.flaeche.className = 'h3d-bild'; h.beimHub = (was) => {
      if (was === 'los') sfx.valve(); else if (was === 'flug') sfx.boost(); else if (was === 'turm') sfx.place(); else sfx.dock();
      if (was === 'flug' && !gesehen.has(h.ansage)) { gesehen.add(h.ansage); h.flaeche.classList.add('h3d-kino'); } // der erste Flug zu jedem Ort gehört der Kamera; antippen holt die Bedienung zurück
    };
    new ResizeObserver((_, o) => { if (!platz.isConnected) o.disconnect(); else if (halle) halle.groesse(platz.clientWidth, platz.clientHeight); }).observe(platz);
    const ruf = document.createElement('span'), mess = document.createElement('span'); ruf.className = 'h3d-ruf'; ruf.textContent = h.ansage; mess.className = 'h3d-mess'; platz.append(ruf, mess); // nur beim Umsehen zu sehen: wie flüssig läuft es auf diesem Gerät?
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
  // Auge: Bedienung weg und umsehen; beim Umsehen oder nach dem Zoomen zurück zur Übersicht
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
