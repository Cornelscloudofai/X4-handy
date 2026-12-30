// Schauplatz des spielbaren Anfangs „Der Angriff auf Zhin“: Anbindung an den Kampf (shooter.ts), Lage der Werft und des Tors,
// Bilder und kleine Zeichenhelfer. Das Drehbuch steht in prolog.ts, Funk und Anzeigen in prologHud.ts.
import { hush, ready } from '../render/ladestand';
import { setImgSrc } from '../render/imgPack';
import { storyImg } from '../data/scenes';
import { faceUrl } from '../render/portraits';
import { projectileSprite, warmSprites } from '../render/shipArt';
import { hullMaskOf } from './hullMask';
import { wreckHalves } from './prologWreck';
import type { Particles } from './common';
import type { ControlMode } from './loadout';

// ---------- Anbindung an den Kampf ----------

export interface PrologTower { ox: number; oy: number; cd: number; a: number; hp: number; max: number }
/** Schutzziel (Kern der Werft und die drei Docks) */
export interface PrologWard {
  kind: 'station'; name: string; ox: number; oy: number; hull: number; max: number; flash: number; dead: boolean; ph: number;
  tur: PrologTower[]; size: number; spr: string; rot: number;
  /** kann verloren gehen (Frachter auf der Flucht); die Teile der Werft fallen nur nach Drehbuch */
  mortal?: boolean;
}
export interface PrologFoe {
  kind: string; x: number; y: number; vx: number; vy: number; ang: number; r: number; parent?: object; hp: number; max: number; sh: number; shMax: number; cd: number; wd?: unknown;
  /** fliegt nach Drehbuch und schießt nicht */
  regie?: boolean;
}
/** Flügelmann (Begleitschiff des Kampfes) */
export interface PrologWing { x: number; y: number; vx: number; vy: number; a: number; hp: number; max: number }
/** Treibgut, das man abschießen kann */
export interface PrologRock { x: number; y: number; r: number; vx: number; vy: number }
export interface PrologHost {
  px: number; py: number; pvx: number; pvy: number; aimA: number; thrust: number; hull: number;
  /** Mitte der Werft */
  readonly cx: number; readonly cy: number;
  readonly w: number; readonly h: number; readonly top: number; readonly quer: boolean;
  readonly ctrl: ControlMode; readonly pc: boolean;
  readonly joy: boolean; readonly aim: boolean; readonly btnFire: [number, number, number];
  /** Platz der Raketentaste: solange Frieden ist, sitzt dort die Lampe */
  readonly btnLamp: [number, number, number];
  readonly rocks: PrologRock[];
  /** Türme eines Gegners, die noch stehen */
  guns(e: PrologFoe): number;
  /** Welt → Bildschirm */
  screen(x: number, y: number): [number, number];
  /** fliegende Gegner ohne Türme */
  readonly foes: PrologFoe[];
  readonly wards: PrologWard[];
  readonly fx: Particles;
  spawn(kind: 'n' | 'm' | 'p', x: number, y: number, ang: number, v: number, ward?: PrologWard): PrologFoe;
  /** Gegner entfernen (nicht als eigener Abschuss) */
  kill(e: PrologFoe): void;
  /** Schutzziel, das sich bewegt (Frachter), an die Liste anhängen */
  addWard(w: PrologWard): void;
  /** Dren als Flügelmann: Stelle und Blickrichtung; null = nicht mehr da */
  wingman(at: [number, number, number] | null): PrologWing | null;
  /** Dren schießt (sonst fliegt er nur mit) */
  wingFire(on: boolean): void;
  /** Pause zwischen zwei Schüssen der Werfttürme (s) */
  towers(cd: number): void;
  scrap(x: number, y: number, r: number, spr: string): void;
  /** das elfte Schiff: Xenon K mit allen Türmen */
  spawnK(x: number, y: number, ang: number): PrologFoe;
  /** Gegner samt Türmen an eine Stelle setzen */
  put(e: PrologFoe, x: number, y: number, ang: number): void;
  boom(x: number, y: number, size: number, rad: number, o?: { quiet?: boolean; xenon?: boolean }): void;
  /** Bild zerbricht (Dock, Frachter): brennt kurz, dann Bruchstücke */
  breakUp(img: HTMLImageElement, size: number, x: number, y: number, ang: number, vx: number, vy: number): void;
  beam(x1: number, y1: number, x2: number, y2: number, color: string): void;
  shake(k: number): void;
  /** Kampfkamera auf Dauer weiter weg (k < 1) */
  wide(k: number): void;
  /** Musik: leise Unruhe, Kampf oder nichts */
  music(what: 'unruhe' | 'kampf' | null, fade?: number): void;
  /** Unruhe 0 … 1 */
  tension(v: number): void;
  buzz(ms: number): void;
  /** Sticks, Feuer und Tasten loslassen, fliegende Schüsse entfernen */
  release(): void;
  charred(img: HTMLImageElement): HTMLCanvasElement | null;
}

// ---------- Schauplatz ----------

export const CORE = 420, ARM = 200;
/** Teile der Werft an den sechs Armen des Kerns: Winkel des Arms, Bild, Größe; dock = Nummer (Schutzziel) */
export const PARTS: { a: number; spr: string; size: number; dock?: 1 | 2 | 3 }[] = [
  { a: -30, spr: 'split-werft-m-ki', size: 600, dock: 2 },
  { a: 150, spr: 'split-werft-m-ki', size: 460, dock: 1 },
  { a: 210, spr: 'split-werft-m-ki', size: 500, dock: 3 },
  { a: 30, spr: 'split-habitat-ki', size: 330 },
  { a: 90, spr: 'split-lager-container-ki', size: 330 },
  { a: -90, spr: 'split-dock-ki', size: 280 },
];
export const rad = (d: number) => (d * Math.PI) / 180;
export const partPos = (p: (typeof PARTS)[number]): [number, number, number] => {
  const a = rad(p.a), d = ARM + p.size * 0.485;
  return [Math.cos(a) * d, Math.sin(a) * d, a + Math.PI / 2];
};
/** Lage des Tors nach Tharka gegenüber der Werft, Größe */
export const GATE = { x: 260, y: -2150, size: 1180 };

/** Schutzziele des Einsatzes: der Kern mit sechs Türmen und die drei Docks (Nummer = Platz in der Liste) */
export function prologWards(hull: number, towerHp: number): PrologWard[] {
  const tur = Array.from({ length: 6 }, (_, k) => { const a = rad(-90 + k * 60); return { ox: Math.cos(a) * CORE * 0.3, oy: Math.sin(a) * CORE * 0.3, cd: k * 0.1, a, hp: towerHp, max: towerHp }; });
  const w = (name: string, ox: number, oy: number, size: number, spr: string, rot: number, t: PrologTower[]): PrologWard => ({ kind: 'station', name, ox, oy, hull, max: hull, flash: 0, dead: false, ph: 0, tur: t, size, spr, rot });
  const docks = [1, 2, 3].map((n) => { const p = PARTS.find((q) => q.dock === n)!, [x, y, r] = partPos(p); return w(`Dock ${n}`, x, y, p.size, p.spr, r, []); });
  return [w('Werft', 0, 0, CORE, 'split-station-kern-kasten-ki', 0, tur), ...docks];
}

/** Versorger „Ilva“ (treibt am Tor) und die losen Streben bei Dock 3 */
export const WRECK = 'wrack-frachter-3', SCRAP = 'wrack-geruest';
/** Funkbilder; eine Stimmung steht hinter dem Namen („sae:besorgt“) */
export const FACE: Record<string, string> = { sae: 'sae-ungeduldig', 'sae:besorgt': 'sae-besorgt', 'sae:wuetend': 'sae-wuetend', 'sae:zufrieden': 'sae-zufrieden', kerra: 'kerra-ernst', ...(faceUrl('dren') ? { dren: 'dren' } : {}), ...(faceUrl('vesh') ? { vesh: 'vesh' } : {}) };

export const ease = (q: number) => (q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const wrap = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

/** Sprungtor nach Tharka: Ring und roter Wirbel aus dem vorhandenen Bild */
export class GateArt {
  private ringCv: HTMLCanvasElement | null = null;
  private coreCv: HTMLCanvasElement | null = null;
  private glutCv: HTMLCanvasElement | null = null;
  /** einmal gerechnet, für jeden Lauf dasselbe Tor; warmArt rechnet es schon hinter dem Ladebild */
  static readonly shared = new GateArt();
  /** Tor aus dem vorhandenen Bild: der Ring ohne den Wirbel und der Wirbel für sich, ins Rote umgefärbt */
  bake(): boolean {
    if (this.ringCv) return true;
    const img = projectileSprite('sprungtor-ki');
    if (!img || typeof document === 'undefined') return false;
    const n = img.naturalWidth, mk = () => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
    const cut = (g: CanvasRenderingContext2D, op: GlobalCompositeOperation, r0: number, r1: number) => {
      const q = g.createRadialGradient(n / 2, n / 2, r0 * n, n / 2, n / 2, r1 * n);
      q.addColorStop(0, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalCompositeOperation = op; g.fillStyle = q; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'source-over';
    };
    const ring = mk(), rg = ring.getContext('2d')!;
    rg.drawImage(img, 0, 0); cut(rg, 'destination-out', 0.292, 0.306);
    const core = mk(), cg = core.getContext('2d')!;
    cg.drawImage(img, 0, 0); cg.globalCompositeOperation = 'color'; cg.fillStyle = '#ff2a1c'; cg.fillRect(0, 0, n, n); cut(cg, 'destination-in', 0.27, 0.304);
    const glut = mk(), gg = glut.getContext('2d')!;
    gg.drawImage(core, 0, 0); gg.globalCompositeOperation = 'multiply'; gg.fillStyle = '#b8322a'; gg.fillRect(0, 0, n, n); cut(gg, 'destination-in', 0.27, 0.304);
    this.ringCv = ring; this.coreCv = core; this.glutCv = glut;
    return true;
  }
  /** o = offen 0 … 1, p = Aufflammen beim Durchflug, beat = Schlag von der anderen Seite (der Ring blitzt kurz) */
  draw(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, o: number, p: number, beat: number): void {
    if (!this.bake()) return;
    const S = GATE.size;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(4,6,12,0.82)';
    ctx.beginPath(); ctx.arc(0, 0, S * 0.297, 0, Math.PI * 2); ctx.fill();
    if (o > 0.01) {
      ctx.save();
      ctx.rotate(-t * 0.35);
      // offen glimmt der Wirbel gedämpft (davor muss man Schiffe und Schüsse erkennen), beim Durchflug flammt er auf
      ctx.globalAlpha = Math.min(1, o);
      const s = S * (0.55 + 0.45 * o);
      ctx.drawImage(this.glutCv!, -s / 2, -s / 2, s, s);
      if (p > 0.01) { ctx.globalAlpha = o * p; ctx.drawImage(this.coreCv!, -s / 2, -s / 2, s, s); }
      ctx.rotate(t * 0.9);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = o * (0.16 + 0.05 * Math.sin(t * 7) + 0.6 * p);
      ctx.drawImage(this.coreCv!, -s * 0.46, -s * 0.46, s * 0.92, s * 0.92);
      ctx.restore();
    }
    ctx.drawImage(this.ringCv!, -S / 2, -S / 2, S, S);
    if (o > 0.01) {
      // roter Schein auf dem Ring und im Raum davor
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, o * (0.26 + 0.74 * p));
      const g = glow('255,70,50'), G = S * (1.15 + 0.5 * p);
      if (g) ctx.drawImage(g, -G / 2, -G / 2, G, G);
    }
    if (beat > 0.01) {
      // Schlag: der Ring leuchtet kalt auf und schwingt eine Spur nach außen
      const s = S * (1 + 0.012 * beat);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.75 * beat;
      ctx.drawImage(this.ringCv!, -s / 2, -s / 2, s, s);
      const g = glow('190,215,255');
      ctx.globalAlpha = 0.3 * beat;
      if (g) ctx.drawImage(g, -S * 0.75, -S * 0.75, S * 1.5, S * 1.5);
    }
    ctx.restore();
  }
}

// ---------- Helfer ----------

export function wrapText(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) { const next = line ? `${line} ${word}` : word; if (line && ctx.measureText(next).width > width) { out.push(line); line = word; } else line = next; }
  if (line) out.push(line);
  return out;
}

/** weicher Lichtpunkt als fertiges Bild (je Farbe einmal) */
const GLOWS = new Map<string, HTMLCanvasElement>();
export function glow(rgb: string): HTMLCanvasElement | null {
  let c = GLOWS.get(rgb);
  if (c || typeof document === 'undefined') return c ?? null;
  c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!, q = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  q.addColorStop(0, `rgba(${rgb},1)`); q.addColorStop(0.35, `rgba(${rgb},0.42)`); q.addColorStop(0.7, `rgba(${rgb},0.1)`); q.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = q; g.fillRect(0, 0, 256, 256);
  GLOWS.set(rgb, c);
  return c;
}

/** Schiffsbild mit weichem Schatten auf dem Deck darunter (einmal gerechnet: live wäre der Weichzeichner teuer) */
const SHADES = new Map<string, HTMLCanvasElement>();
export const SHADE_K = 1.12;
export function withShade(name: string): HTMLCanvasElement | null {
  let c = SHADES.get(name);
  if (c) return c;
  const img = projectileSprite(name);
  if (!img || typeof document === 'undefined') return null;
  const n = img.naturalWidth, o = n * (SHADE_K - 1) / 2;
  c = document.createElement('canvas'); c.width = c.height = Math.round(n * SHADE_K);
  const g = c.getContext('2d')!;
  g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = n * 0.045;
  g.drawImage(img, o, o, n, n);
  SHADES.set(name, c);
  return c;
}

const FACES = new Map<string, HTMLImageElement>();
export function face(name: string): HTMLImageElement | null {
  let i = FACES.get(name);
  if (!i) { const u = storyImg(name) ?? faceUrl(name); if (!u || typeof Image === 'undefined') return null; i = new Image(); setImgSrc(i, u); FACES.set(name, i); }
  return ready(i) ? i : null;
}
const TILES = new Map<string, HTMLCanvasElement>();
/** Gesicht fürs Funkfeld: Ausschnitt in genau der Größe, in der er erscheint (px Bildpunkte), einmal gerechnet */
export function faceTile(name: string, px: number): HTMLCanvasElement | null {
  const n = Math.max(1, Math.round(px)), key = `${name}|${n}`, hit = TILES.get(key);
  if (hit) return hit;
  const img = face(name);
  if (!img || typeof document === 'undefined') return null;
  const c = document.createElement('canvas'), q = Math.min(img.naturalWidth, img.naturalHeight) * 0.62;
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, img.naturalWidth * 0.5 - q / 2, img.naturalHeight * 0.05, q, q, 0, 0, n, n);
  TILES.set(key, c);
  return c;
}
/** alles, was im Kapitel vorkommt (außer den Xenon, die lädt der Kampf selbst): in der Reihenfolge, in der man es sieht */
const CAST = [...new Set([...PARTS.map((p) => p.spr), 'split-station-kern-kasten-ki', 'sprungtor-ki', 'split-asp-ki', 'split-drohne-ki', 'split-klapperschlange-ki', 'split-boa-ki', 'split-alligator-min-ki', 'split-tuatara-ki', WRECK, SCRAP, 'split-rakete-ki', 'pirat-rakete-ki'])];
const XENON = ['xenon-n-ki', 'xenon-m-ki', 'xenon-p-ki', 'xenon-k-gross-ki', 'xenon-turm-laser-ki', 'xenon-turm-plasma-l-ki', 'xenon-turm-repeater-ki'];
/** Bilder vorab holen: Auf sie wartet der Ladebalken, damit im ganzen Kapitel kein Platzhalter zu sehen ist */
export function preloadProlog(): void { hush(); for (const n of Object.values(FACE)) face(n); for (const n of [...CAST, ...XENON]) projectileSprite(n); }
/**
 * Einmalige Rechnungen, die sonst mitten im Kapitel anfallen: Schatten unter den Schiffen im Dock, verkohlte Fassungen, Größe der
 * Streben. Eine Rechnung je Eintrag; sie laufen nach und nach hinter dem Ladebild, wenn alle Bilder da sind.
 */
export function warmArt(charred: (img: HTMLImageElement) => unknown, fill: (img: HTMLImageElement) => unknown): (() => void)[] {
  const mit = (n: string, f: (img: HTMLImageElement) => unknown) => () => { const i = projectileSprite(n); if (i) f(i); };
  const schatten = [...new Set([...PARTS.map((p) => p.spr), 'split-drohne-ki', 'split-boa-ki', 'split-tuatara-ki', 'split-klapperschlange-ki', 'split-alligator-min-ki', 'split-asp-ki', WRECK])];
  // auch die Docks: Eins zerbricht mitten im Kampf
  const kohle = [...XENON.filter((x) => !/turm|-k-/.test(x)), 'split-asp-ki', ...PARTS.filter((p) => p.dock).map((p) => p.spr)];
  return [
    ...schatten.map((n) => () => { withShade(n); }), ...[...new Set(kohle)].map((n) => mit(n, charred)), mit(SCRAP, fill),
    () => { GateArt.shared.bake(); }, () => { for (const c of SCHEINE) glow(c); }, () => { coneArt(); },
    // Rumpf 31, in zwei Teile zerbrochen (der Name kommt im Kapitel dazu)
    mit('split-klapperschlange-ki', wreckHalves),
    // die Treffermasken der Xenon (kleines Bild, das der Prozessor ausliest)
    ...XENON.map((n) => mit(n, hullMaskOf)),
    // zuletzt jedes Bild einmal in voller Größe und einmal klein zeichnen: Dann liegt es fertig auf dem Grafikchip. Sonst wandern
    // beim ersten Auftritt und bei Kamerafahrten mehrere Megabyte dorthin, und so lange steht das Bild
    ...[...CAST, ...XENON].map((n) => mit(n, upload)), ...Object.values(FACE).map((n) => () => { const i = face(n); if (i) upload(i); }),
  ];
}
/** Lichtfarben, die im Kapitel vorkommen */
const SCHEINE = ['0,0,0', '190,215,255', '196,214,226', '226,234,255', '255,240,208', '255,240,214', '255,70,50', '255,60,48', '110,230,255', '255,150,90', '255,190,110', '255,80,60'];
let ablage: CanvasRenderingContext2D | null = null;
function upload(img: HTMLImageElement): void {
  if (!ablage) { const c = document.createElement('canvas'); c.width = c.height = 64; ablage = c.getContext('2d'); }
  const g = ablage;
  if (!g) return;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0); g.drawImage(img, 0, 0, 48, 48);
}
/** Schon auf dem Willkommensbildschirm im Hintergrund beginnen: Dann ist der Ladebalken meist gleich durch */
export function warmProlog(): void { warmSprites([...CAST, ...XENON]); }

let cone: HTMLCanvasElement | null = null;
/** Lichtkegel der Lampe nach rechts, Spitze links in der Mitte: läuft zu den Seiten und nach vorn weich aus (einmal gerechnet) */
export function coneArt(): HTMLCanvasElement | null {
  if (cone || typeof document === 'undefined') return cone;
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d')!, d = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const X = (x + 0.5) / N, Y = (y + 0.5) / N - 0.5, r = Math.hypot(X, Y), a = Math.abs(Math.atan2(Y, X)) / 0.42;
    if (a >= 1 || r >= 1) continue;
    const k = Math.pow(1 - a * a, 2) * Math.pow(1 - r, 1.4) * Math.min(1, r * 14), i = (y * N + x) * 4;
    d.data[i] = 255; d.data[i + 1] = 238; d.data[i + 2] = 206; d.data[i + 3] = 215 * k;
  }
  g.putImageData(d, 0, 0);
  return (cone = c);
}
