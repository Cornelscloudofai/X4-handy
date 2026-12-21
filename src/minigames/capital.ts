/**
 * Großkampfschiffe als zerlegbare Ziele: jedes Schiff hat neben seinen Türmen Schiffssysteme an echten Stellen seines
 * Bilds (Schildgeneratoren, Brücke, Antrieb, Hangar, Reaktor). Hier stehen die Baupläne, die bleibenden Schäden auf dem
 * Rumpf und die Zeichenhilfen; Ablauf und Wirkung liegen in shooter.ts.
 */

/** schild: Generator (solange einer läuft, ist der Rumpf geschützt); bruecke: Feuerleitung; hangar: startet Jäger */
export type SysKind = 'schild' | 'bruecke' | 'antrieb' | 'hangar' | 'kern';
export interface SysDef { kind: SysKind; x: number; y: number; r: number; /** Platz der Startbucht (Träger der Hegemonie) */ bay?: number }
export type CapKey = 'heg' | 'heg-f' | 'heg-c' | 'xenon' | 'pirat-t' | 'pirat-f' | 'khaak-b' | 'khaak-z';
export interface CapDef {
  /** Name mit Artikel im Wesfall („des Xenon K“) und kurz für die Anzeige */
  gen: string; short: string;
  /** Bildgröße = Trefferradius × scale (wie ENEMY_SPRITES) */
  scale: number;
  /** Rückgrat (Bildanteile y, von Bug bis Heck): dort treffen Geschosse den Rumpf */
  spine: [number, number];
  names: Partial<Record<SysKind, string>>;
  sys: SysDef[];
  /** Reaktor: liegt erst offen, wenn der Rumpf fast durch ist */
  core: SysDef;
}

const S = (x: number, y: number, r = 0.028): SysDef => ({ kind: 'schild', x, y, r });
const B = (x: number, y: number, r = 0.028): SysDef => ({ kind: 'bruecke', x, y, r });
const A = (x: number, y: number, r = 0.035): SysDef => ({ kind: 'antrieb', x, y, r });
const H = (x: number, y: number, bay?: number, r = 0.03): SysDef => ({ kind: 'hangar', x, y, r, bay });
const K = (x: number, y: number, r = 0.032): SysDef => ({ kind: 'kern', x, y, r });
const STD: CapDef['names'] = { schild: 'Schildgenerator', bruecke: 'Brücke', antrieb: 'Triebwerk', hangar: 'Hangar', kern: 'Reaktor' };

/** Lagen in Bildanteilen (Bug oben), an den Schiffsbildern abgemessen */
export const CAPITALS: Record<CapKey, CapDef> = {
  heg: {
    gen: 'des Zerstörers', short: 'ZERSTÖRER', scale: 4.7, spine: [0.08, 0.92], names: STD,
    sys: [S(0.39, 0.54), S(0.61, 0.54), B(0.5, 0.475), A(0.42, 0.87), A(0.58, 0.87)], core: K(0.5, 0.8),
  },
  // die Fregatte trägt keine Rumpfschild-Generatoren: sie ist von Anfang an verwundbar
  'heg-f': {
    gen: 'der Fregatte', short: 'FREGATTE', scale: 4.7, spine: [0.1, 0.9], names: STD,
    sys: [B(0.5, 0.38, 0.035), A(0.4, 0.84, 0.045), A(0.6, 0.84, 0.045)], core: K(0.5, 0.66, 0.04),
  },
  'heg-c': {
    gen: 'des Trägers', short: 'TRÄGER', scale: 4.7, spine: [0.08, 0.92], names: STD,
    sys: [S(0.5, 0.3, 0.026), S(0.5, 0.64, 0.026), B(0.5, 0.48), A(0.41, 0.9), A(0.58, 0.9), H(0.38, 0.344, 0), H(0.62, 0.344, 1), H(0.377, 0.598, 2), H(0.623, 0.598, 3)],
    core: K(0.5, 0.78),
  },
  xenon: {
    gen: 'des Xenon K', short: 'XENON K', scale: 4.7, spine: [0.08, 0.9], names: { ...STD, schild: 'Schildknoten', bruecke: 'Rechenkern' },
    sys: [S(0.5, 0.357, 0.024), S(0.5, 0.618, 0.024), B(0.5, 0.485, 0.024), A(0.4, 0.9), A(0.6, 0.9)], core: K(0.5, 0.77, 0.028),
  },
  'pirat-t': {
    gen: 'des Piratenträgers', short: 'TRÄGER', scale: 4.7, spine: [0.12, 0.88], names: { ...STD, hangar: 'Startbahn' },
    sys: [S(0.51, 0.36, 0.03), S(0.51, 0.54, 0.03), B(0.51, 0.2, 0.03), A(0.385, 0.9), A(0.5, 0.94), A(0.615, 0.9), H(0.352, 0.5, undefined, 0.035)],
    core: K(0.51, 0.75),
  },
  'pirat-f': {
    gen: 'der Piratenfregatte', short: 'FREGATTE', scale: 3.82, spine: [0.12, 0.86], names: STD,
    sys: [S(0.32, 0.58, 0.045), S(0.68, 0.58, 0.045), B(0.5, 0.32, 0.04), A(0.39, 0.92, 0.05), A(0.6, 0.92, 0.05)], core: K(0.5, 0.52, 0.045),
  },
  'khaak-b': {
    gen: 'des Brutschiffs', short: 'BRUTSCHIFF', scale: 4.8, spine: [0.14, 0.84], names: { schild: 'Schildkristall', bruecke: 'Schwarmknoten', antrieb: 'Schwebekristall', kern: 'Herzkristall' },
    sys: [S(0.34, 0.6, 0.035), S(0.66, 0.6, 0.035), B(0.5, 0.25, 0.035), A(0.5, 0.75)], core: K(0.5, 0.48, 0.045),
  },
  'khaak-z': {
    gen: 'des Kha’ak-Zerstörers', short: 'ZERSTÖRER', scale: 4.3, spine: [0.1, 0.9], names: { schild: 'Schildkristall', antrieb: 'Schwebekristall', kern: 'Herzkristall' },
    sys: [S(0.37, 0.33, 0.035), S(0.63, 0.33, 0.035), A(0.37, 0.63), A(0.63, 0.63)], core: K(0.5, 0.45, 0.04),
  },
};

export const SYS_COLOR: Record<SysKind, string> = { schild: '#7fd8ff', bruecke: '#ffe08a', antrieb: '#ffb070', hangar: '#8ff0b8', kern: '#ff6a4a' };

/** Rumpf unter diesem Anteil: der Reaktor liegt offen; Treffer dort zählen CORE_K-fach */
export const CORE_AT = 0.35, CORE_K = 2;
/**
 * Zähigkeit, gemessen am früheren Gesamtaufwand E = Türme + Rumpf (Hülle und Schild): Rumpf, je Schiff alle Generatoren
 * zusammen, übrige Systeme je Stück. Ein gesprengtes Teil reißt den Rumpf mit auf (TEAR × seine eigene Zähigkeit).
 */
export const CAP_HP = { hull: 1.25, gens: 0.5, bruecke: 0.16, antrieb: 0.13, hangar: 0.11 } as const;
export const TEAR = 0.6;
/** Xenon: der Rechenkern fährt einen zerstörten Schildknoten nach so vielen Sekunden einmal wieder hoch (halbe Stärke) */
export const REBOOT = 32;

/** glimmende Einschlagstelle (kühlt ab) und Brandherd (Lage relativ zur Schiffsmitte, Bug oben) */
export interface Burn { ox: number; oy: number; s: number; t: number; max: number }
export interface CapState {
  key: CapKey; def: CapDef;
  /** zerstörte Systeme und Zeit seit dem Ausfall */
  dead: { d: SysDef; t: number; rebooted?: boolean }[];
  /** Zahl der Triebwerke ab Werft; Rumpfschild ab Werft */
  engines: number; shMax: number;
  /** Zeit seit dem Zusammenbruch des Schilds (−1: hält noch), Reaktor offen */
  downT: number; coreOpen: boolean;
  /** Brandherde, frische Einschläge, Aufleuchten des Schilds beim Durchschuss */
  fires: Burn[]; hot: Burn[]; ripple: number;
  /** Durchschüsse durch den Schild (Lage im Schiff, Alter): dort leuchtet seine Kontur auf */
  hits: { ox: number; oy: number; t: number }[];
  sheet: ScarSheet | null;
  /** Zeitpunkt des letzten Einschlagbilds (damit nicht jeder Treffer eines malt) */
  lastScar: number;
}

export const newCapState = (key: CapKey): CapState => ({
  key, def: CAPITALS[key], dead: [], engines: CAPITALS[key].sys.filter((s) => s.kind === 'antrieb').length, shMax: 0,
  downT: -1, coreOpen: false, fires: [], hot: [], ripple: 0, hits: [], sheet: null, lastScar: -9,
});

/** Bildanteil → Lage relativ zur Schiffsmitte (Bug oben) */
export const sysPos = (d: { x: number; y: number }, size: number): [number, number] => [(d.x - 0.5) * size, (d.y - 0.5) * size];

/** kleinster Abstand zweier Strecken (0, wenn sie sich kreuzen) */
export function segSeg(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number): number {
  const side = (x0: number, y0: number, x1: number, y1: number, x: number, y: number) => (x1 - x0) * (y - y0) - (y1 - y0) * (x - x0);
  if (side(ax, ay, bx, by, cx, cy) * side(ax, ay, bx, by, dx, dy) < 0 && side(cx, cy, dx, dy, ax, ay) * side(cx, cy, dx, dy, bx, by) < 0) return 0;
  const pt = (x0: number, y0: number, x1: number, y1: number, x: number, y: number) => {
    const ux = x1 - x0, uy = y1 - y0, l = ux * ux + uy * uy, t = l > 0 ? Math.max(0, Math.min(1, ((x - x0) * ux + (y - y0) * uy) / l)) : 0;
    return Math.hypot(x0 + ux * t - x, y0 + uy * t - y);
  };
  return Math.min(pt(ax, ay, bx, by, cx, cy), pt(ax, ay, bx, by, dx, dy), pt(cx, cy, dx, dy, ax, ay), pt(cx, cy, dx, dy, bx, by));
}

// ---------- Bleibende Schäden ----------

/** vorgezeichnete Einschlaglöcher (vier Formen): verkohlter Rand, aufgerissenes Blech, dunkles Loch */
let craters: HTMLCanvasElement[] | null = null;
function crater(i: number): HTMLCanvasElement {
  if (!craters) {
    craters = Array.from({ length: 4 }, (_, n) => {
      const N = 256, c = document.createElement('canvas');
      c.width = c.height = N;
      const g = c.getContext('2d')!;
      let s = 97 * (n + 1);
      const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      g.translate(N / 2, N / 2);
      const blot = (x: number, y: number, r: number, col: string, a: number) => {
        const q = g.createRadialGradient(x, y, 0, x, y, r);
        q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(0.5, `rgba(${col},${a * 0.55})`); q.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r);
      };
      // Ruß, ungleichmäßig verwischt, mit einigen Schlieren nach außen
      for (let k = 0; k < 30; k++) { const a = rnd() * Math.PI * 2, d = N * (0.03 + rnd() * 0.2); blot(Math.cos(a) * d, Math.sin(a) * d, N * (0.06 + rnd() * 0.13), '9,7,6', 0.24); }
      for (let k = 0; k < 9; k++) { const a = rnd() * Math.PI * 2, l = 0.2 + rnd() * 0.24; for (let q = 0; q < 6; q++) blot(Math.cos(a) * N * (0.1 + (l * q) / 6), Math.sin(a) * N * (0.1 + (l * q) / 6), N * 0.035 * (1 - q / 8), '9,7,6', 0.2); }
      // unregelmäßiger Rand: viele Stützpunkte, langwellige Beulen plus feines Zittern (kein Zahnkranz)
      const f1 = rnd() * 6, f2 = rnd() * 6, f3 = rnd() * 6, sx = 0.8 + rnd() * 0.45;
      const jit = Array.from({ length: 64 }, () => rnd());
      const ring = (R: number, dx = 0, dy = 0) => {
        g.beginPath();
        for (let k = 0; k < 64; k++) {
          const a = (k / 64) * Math.PI * 2, r = R * (1 + 0.2 * Math.sin(2 * a + f1) + 0.13 * Math.sin(3 * a + f2) + 0.08 * Math.sin(7 * a + f3) + 0.12 * (jit[k] - 0.5));
          const x = Math.cos(a) * r * sx + dx, y = (Math.sin(a) * r) / sx + dy;
          if (k) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.closePath();
      };
      // hochgebogenes Blech: nur ein schmaler, matter Lichtrand auf einer Seite
      ring(N * 0.135, N * 0.006, N * 0.006); g.fillStyle = 'rgba(120,108,98,0.5)'; g.fill();
      ring(N * 0.13, -N * 0.004, -N * 0.004); g.fillStyle = 'rgba(22,17,15,0.96)'; g.fill();
      // Loch mit Tiefe: innen schwarz, am Rand noch angesengte Decks und Spanten zu sehen
      g.save(); ring(N * 0.11); g.clip();
      g.fillStyle = 'rgba(44,34,30,1)'; g.fillRect(-N / 2, -N / 2, N, N);
      g.strokeStyle = 'rgba(82,66,56,0.7)'; g.lineWidth = N * 0.008;
      const tilt = rnd() * Math.PI;
      for (let k = -4; k <= 4; k++) { const o = k * N * 0.032 + rnd() * 3, c0 = Math.cos(tilt), s0 = Math.sin(tilt); g.beginPath(); g.moveTo(-c0 * N * 0.2 - s0 * o, -s0 * N * 0.2 + c0 * o); g.lineTo(c0 * N * 0.2 - s0 * o, s0 * N * 0.2 + c0 * o); g.stroke(); }
      blot(0, 0, N * 0.13, '0,0,0', 1); blot(N * 0.01, N * 0.01, N * 0.1, '0,0,0', 0.9);
      g.restore();
      // kleine Nebentreffer durch Splitter
      for (let k = 0; k < 7; k++) { const a = rnd() * Math.PI * 2, d = N * (0.16 + rnd() * 0.17), r = N * (0.005 + rnd() * 0.011), x = Math.cos(a) * d, y = Math.sin(a) * d; blot(x, y, r * 4, '9,7,6', 0.5); g.fillStyle = 'rgba(3,2,2,0.95)'; g.beginPath(); g.ellipse(x, y, r * 1.3, r, a, 0, Math.PI * 2); g.fill(); }
      return c;
    });
  }
  return craters[i % 4];
}

/**
 * Schadensbild eines Schiffs: eine eigene Kopie des Schiffsbilds, in die Einschläge und Ruß einmal fest hineingemalt
 * werden. Gezeichnet wird sie anstelle des Originals – je Bild kostet der Schaden also nichts zusätzlich. Zwei Größen
 * (voll und halb), damit weit herausgezoomt nichts körnig flimmert.
 */
export class ScarSheet {
  private lv: { cv: HTMLCanvasElement; g: CanvasRenderingContext2D }[];
  private n = 0;
  private soot = 0;
  constructor(img: HTMLImageElement) {
    this.lv = [1, 0.5].map((k) => {
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
      const g = cv.getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, cv.width, cv.height);
      // ab hier nur noch dort malen, wo Rumpf ist
      g.globalCompositeOperation = 'source-atop';
      return { cv, g };
    });
  }
  get full(): HTMLCanvasElement { return this.lv[0].cv; }
  /** passende Größe für px Gerätepixel Kantenlänge */
  pick(px: number): HTMLCanvasElement { return px <= this.lv[1].cv.width * 1.1 ? this.lv[1].cv : this.lv[0].cv; }
  /** Einschlag an Bildstelle u, v (Anteile), Radius r (Anteil), gedreht um a */
  stamp(u: number, v: number, r: number, a: number): void {
    const im = crater(this.n++);
    for (const { cv, g } of this.lv) {
      const N = cv.width, R = r * N * 3;
      g.save(); g.translate(u * N, v * cv.height); g.rotate(a); g.drawImage(im, -R, -R, 2 * R, 2 * R); g.restore();
    }
  }
  /** Ruß nach Rumpfverlust (0 … 1), in Stufen von 8 % */
  char(hurt: number): void {
    const k = Math.floor(hurt / 0.08);
    for (; this.soot < k; this.soot++) for (const { cv, g } of this.lv) { g.fillStyle = 'rgba(24,11,6,0.05)'; g.fillRect(0, 0, cv.width, cv.height); }
  }
}

const contours = new Map<HTMLImageElement, [number, number][]>();
/**
 * Umriss des Rumpfs für den Schild: Punkte in gleichen Abständen rings um das Schiff (Anteile der Bildgröße, von der Mitte
 * aus), geglättet und mit etwas Abstand zur Hülle; einmal je Bild aus der Deckkraft ermittelt
 */
export function hullContour(img: HTMLImageElement): [number, number][] {
  const hit = contours.get(img);
  if (hit) return hit;
  const M = 160, rays = 240;
  let R: number[] = Array(rays).fill(0.45);
  try {
    const c = document.createElement('canvas');
    c.width = c.height = M;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, M, M);
    const d = g.getImageData(0, 0, M, M).data;
    R = R.map((_, k) => {
      const a = (k / rays) * Math.PI * 2, x = Math.cos(a), y = Math.sin(a);
      for (let r = 0.7; r > 0.02; r -= 0.004) { const px = Math.floor((0.5 + x * r) * M), py = Math.floor((0.5 + y * r) * M); if (px >= 0 && py >= 0 && px < M && py < M && d[(py * M + px) * 4 + 3] > 60) return r; }
      return 0.05;
    });
  } catch { /* Bild nicht lesbar: Ellipse */ }
  // Buchten schließen (gleitendes Maximum), dann glätten
  const near = (list: number[], k: number, n: number) => Array.from({ length: 2 * n + 1 }, (_, i) => list[(k + i - n + rays) % rays]);
  const mx = R.map((_, k) => Math.max(...near(R, k, 3))), sm = mx.map((_, k) => near(mx, k, 4).reduce((a, b) => a + b, 0) / 9 + 0.022);
  const pts = sm.map((r, k): [number, number] => [Math.cos((k / rays) * Math.PI * 2) * r, Math.sin((k / rays) * Math.PI * 2) * r]);
  const seg = pts.map((p, k) => { const q = pts[(k + 1) % rays]; return Math.hypot(q[0] - p[0], q[1] - p[1]); }), total = seg.reduce((a, b) => a + b, 0), N = 96, out: [number, number][] = [];
  let k = 0, acc = 0;
  for (let n = 0; n < N; n++) {
    const want = (n / N) * total;
    while (acc + seg[k] < want) acc += seg[k++];
    const f = (want - acc) / (seg[k] || 1), p = pts[k], q = pts[(k + 1) % rays];
    out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]);
  }
  contours.set(img, out);
  return out;
}

// ---------- Anzeige ----------

const schemes = new Map<HTMLImageElement, HTMLCanvasElement>();
/** Schiffsbild als kühler Aufriss für die Anzeige (einmal je Bild) */
export function scheme(img: HTMLImageElement): HTMLCanvasElement | null {
  let c = schemes.get(img);
  if (c) return c;
  if (!img.complete || !img.naturalWidth || typeof document === 'undefined') return null;
  c = document.createElement('canvas');
  c.width = c.height = 640;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, 640, 640);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(12,44,54,0.6)'; g.fillRect(0, 0, 640, 640);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.22; g.drawImage(img, 0, 0, 640, 640);
  schemes.set(img, c);
  return c;
}

/** Zeichen eines Systems (Mitte x, y; s = halbe Größe) */
export function sysIcon(ctx: CanvasRenderingContext2D, kind: SysKind, x: number, y: number, s: number): void {
  ctx.beginPath();
  if (kind === 'schild') { ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.8, y - s * 0.55); ctx.quadraticCurveTo(x + s * 0.8, y + s * 0.5, x, y + s); ctx.quadraticCurveTo(x - s * 0.8, y + s * 0.5, x - s * 0.8, y - s * 0.55); ctx.closePath(); }
  else if (kind === 'bruecke') { ctx.arc(x, y, s * 0.42, 0, Math.PI * 2); for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { ctx.moveTo(x + a * s * 0.6, y + b * s * 0.6); ctx.lineTo(x + a * s, y + b * s); } }
  else if (kind === 'antrieb') { ctx.moveTo(x - s * 0.7, y - s * 0.8); ctx.lineTo(x + s * 0.7, y - s * 0.8); ctx.lineTo(x + s * 0.45, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.45, y); ctx.closePath(); }
  else if (kind === 'hangar') { ctx.rect(x - s * 0.8, y - s * 0.7, s * 1.6, s * 1.4); ctx.moveTo(x, y + s * 0.45); ctx.lineTo(x, y - s * 0.4); ctx.moveTo(x - s * 0.35, y - s * 0.05); ctx.lineTo(x, y - s * 0.4); ctx.lineTo(x + s * 0.35, y - s * 0.05); }
  else { ctx.moveTo(x + s * 0.15, y - s); ctx.lineTo(x - s * 0.6, y + s * 0.15); ctx.lineTo(x, y + s * 0.15); ctx.lineTo(x - s * 0.15, y + s); ctx.lineTo(x + s * 0.6, y - s * 0.15); ctx.lineTo(x, y - s * 0.15); ctx.closePath(); }
  ctx.stroke();
}
