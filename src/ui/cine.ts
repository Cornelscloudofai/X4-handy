// Kinoansicht: Die Kamera folgt einem eigenen Schiff – weich nachgeführt, mit leichtem Vorhalt in Flugrichtung und
// langsam atmendem Zoom. Alle Anzeigen sind ausgeblendet, oben und unten schmale Balken. Beim Sprung durch ein Tor
// ein heller Übergang, danach blendet der neue Sektor mit Namen ein. Steht das Schiff lange still (angedockt), wechselt
// die Regie zum nächsten Schiff, das gerade unterwegs ist. Antippen zeigt Foto, Nächstes Schiff, Beenden.
import { SECTOR_MAP } from '../data/sectors';
import { FRONTIER_MAP } from '../data/frontier';
import type { GameState, Ship } from '../engine/types';
import type { Camera } from '../render/camera';
import type { UIState } from './uistate';

interface Host {
  state: () => GameState;
  ui: UIState;
  cam: Camera;
  canvas: HTMLCanvasElement;
  refresh: () => void;
  toast: (text: string, kind?: 'info' | 'good' | 'warn' | 'bad') => void;
}

let host: Host | null = null;
let cur: { ship: string; t: number; sector: string; still: number; lx: number; lz: number; ctlT: number } | null = null;
let photoPending = false;
let el: HTMLElement | null = null;

export function cineInit(h: Host): void { host = h; }
export function cineActive(): boolean { return !!cur; }

const sectorName = (id: string) => SECTOR_MAP[id]?.name ?? FRONTIER_MAP[id]?.name ?? '';

function overlay(): HTMLElement {
  if (el) return el;
  el = document.createElement('div');
  el.id = 'cine';
  el.innerHTML = `<div class="cine-bar top"></div><div class="cine-bar bot"></div><div class="cine-flash"></div>
    <div class="cine-cap"><small></small><b></b><span></span></div>
    <div class="cine-ctl"><button data-c="photo">Foto</button><button data-c="next">Nächstes Schiff</button><button data-c="stop">Beenden</button></div>`;
  el.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b) {
      e.stopPropagation();
      const c = b.dataset.c;
      if (c === 'photo') photoPending = true;
      else if (c === 'next') nextShip(false);
      else cineStop();
      if (cur) cur.ctlT = 5;
      return;
    }
    // Antippen: Bedienleiste zeigen bzw. verbergen
    if (cur) { cur.ctlT = el!.classList.contains('ctl-on') ? 0 : 5; el!.classList.toggle('ctl-on', cur.ctlT > 0); }
  });
  document.body.appendChild(el);
  return el;
}

/** Bildunterschrift: Sektor, Schiff, was es gerade tut – blendet nach einigen Sekunden aus */
function caption(s: Ship): void {
  const o = overlay(), cap = o.querySelector('.cine-cap')!;
  cap.querySelector('small')!.textContent = sectorName(s.sector).toUpperCase();
  cap.querySelector('b')!.textContent = s.name;
  cap.querySelector('span')!.textContent = s.status;
  cap.classList.remove('on');
  void (cap as HTMLElement).offsetWidth;
  cap.classList.add('on');
}

function moving(s: Ship): boolean { return s.path.length > 0 || s.phase === 'mining'; }

function nextShip(auto: boolean): void {
  if (!host || !cur) return;
  const ships = host.state().ships;
  const i = ships.findIndex((x) => x.id === cur!.ship);
  // ab dem aktuellen weiter: zuerst eines, das unterwegs ist
  for (let k = 1; k <= ships.length; k++) {
    const s = ships[(i + k) % ships.length];
    if (s && s.id !== cur.ship && (moving(s) || !auto)) { switchTo(s); return; }
  }
}

function switchTo(s: Ship): void {
  if (!host || !cur) return;
  cur.ship = s.id; cur.still = 0; cur.lx = s.x; cur.lz = s.z;
  if (cur.sector !== s.sector) flash();
  cur.sector = s.sector;
  host.ui.follow = s.id;
  caption(s);
}

function flash(): void {
  const f = overlay().querySelector('.cine-flash')!;
  f.classList.remove('go');
  void (f as HTMLElement).offsetWidth;
  f.classList.add('go');
}

export function cineStart(id: string): void {
  if (!host) return;
  const s = host.state().ships.find((x) => x.id === id);
  if (!s) return;
  const { ui } = host;
  ui.selection = null;
  ui.panel = null;
  ui.follow = id;
  ui.cine = true;
  cur = { ship: id, t: 0, sector: s.sector, still: 0, lx: s.x, lz: s.z, ctlT: 0 };
  overlay().classList.remove('ctl-on');
  document.body.classList.add('cine-on');
  host.cam.followK = 2.2;
  caption(s);
  host.refresh();
}

export function cineStop(): void {
  if (!host || !cur) return;
  cur = null;
  document.body.classList.remove('cine-on');
  el?.classList.remove('ctl-on');
  host.ui.follow = undefined;
  host.ui.cine = false;
  host.cam.followPos = null;
  host.cam.followK = 8;
  host.refresh();
}

/** Je Bild vor dem Nachführen der Kamera: Regie, Zoom, Übergänge; liefert den Kamerapunkt (mit Vorhalt) */
export function cineTick(dt: number): { x: number; z: number } | null {
  if (!host || !cur) return null;
  const { ui, cam } = host;
  if (ui.view !== 'sector' || ui.modal) { cineStop(); return null; }
  let s = host.state().ships.find((x) => x.id === cur!.ship);
  if (!s) { nextShip(false); s = host.state().ships.find((x) => x.id === cur!.ship); if (!s) { cineStop(); return null; } }
  cur.t += dt;
  // steht das Schiff lange (angedockt, wartet), wechselt die Regie zu einem, das unterwegs ist
  const v = Math.hypot(s.x - cur.lx, s.z - cur.lz) / Math.max(1e-3, dt);
  cur.lx = s.x; cur.lz = s.z;
  cur.still = v < 0.02 ? cur.still + dt : 0;
  if (cur.still > 12) { cur.still = 0; nextShip(true); }
  if (s.sector !== cur.sector) { cur.sector = s.sector; flash(); caption(s); }
  ui.follow = s.id;
  // langsam atmender Zoom, nah genug, dass Schiff und Stationen als Bild zu sehen sind
  // nah am Schiff (es soll als Bild zu sehen sein), Zoom atmet langsam zwischen nah und etwas Umgebung
  const goal = Math.min(cam.maxZoom, (cam.fitZoom || 1) * (24 + 7 * Math.sin(cur.t / 11)));
  cam.zoom *= Math.pow(goal / cam.zoom, 1 - Math.exp(-dt * (cur.t < 3 ? 1.4 : 0.6)));
  if (cur.ctlT > 0) { cur.ctlT -= dt; if (cur.ctlT <= 0) el?.classList.remove('ctl-on'); }
  // Vorhalt in Flugrichtung: das Schiff fliegt ins Bild hinein
  const lead = moving(s) ? (Math.min(cam.w, cam.h) * 0.18) / cam.zoom : 0;
  return { x: s.x + Math.cos(s.heading) * lead, z: s.z + Math.sin(s.heading) * lead };
}

/** Nach dem Zeichnen: angefordertes Foto aus allen Ebenen (Hintergrund, Karte, Effekte) zusammensetzen und teilen */
export function cineAfterDraw(): void {
  if (!photoPending || !host) return;
  photoPending = false;
  const c2 = host.canvas, parent = c2.parentElement;
  if (!parent) return;
  const out = document.createElement('canvas');
  out.width = c2.width;
  out.height = c2.height;
  const g = out.getContext('2d')!;
  g.fillStyle = '#03060c';
  g.fillRect(0, 0, out.width, out.height);
  for (const c of Array.from(parent.querySelectorAll('canvas'))) {
    if (c.style.visibility === 'hidden' || !c.width || getComputedStyle(c).display === 'none') continue;
    g.drawImage(c, 0, 0, out.width, out.height);
  }
  const name = `sektorbau-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
  out.toBlob(async (blob) => {
    if (!blob) return;
    const file = new File([blob], name, { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
    try {
      if (nav.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
    } catch { /* abgebrochen – dann herunterladen */ }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    host?.toast('Foto gespeichert', 'good');
  }, 'image/png');
}
