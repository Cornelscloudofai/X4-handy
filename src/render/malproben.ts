// Malproben: Der Grafikchip übersetzt für jede neue Art von Form ein kleines Programm (Kreis mit Verlauf, gestrichelter Ring, Schrift mit
// Schatten …). Beim ersten Mal steht dafür das Bild, auf dem Handy bis zu einige Zehntelsekunden: beim ersten Funkfeld, beim
// ersten Zielkreis, bei der ersten Explosion. Hinter dem Ladebalken zeichnen wir deshalb jede Formart einmal auf eine kleine,
// unsichtbare Fläche; danach liegt alles bereit. Die Liste nimmt scripts/malproben.mjs aus dem laufenden Spiel auf.
import LISTE from './malproben.json';

type Verlauf = { k: string; a: (number | string)[]; s: [number, string][] };
type Weg = (string | number | boolean | (number | object)[])[][];
interface Probe {
  /** Transformation, Umriss auf dem Bildschirm, Befehl, Deckkraft */
  t: number[]; b: number[]; c: (string | number)[]; a: number;
  p?: Weg; s?: string | Verlauf; w?: number; j?: string; e?: string; d?: number[]; g?: string; h?: [number, string, number, number]; f?: string;
  l?: { t: number[]; p: Weg; r?: string }[]; n?: string; x?: string; y?: string;
}
const PROBEN = LISTE as unknown as Probe[];
const N = 512;
let at = 0, flaeche: CanvasRenderingContext2D | null = null, ende: CanvasRenderingContext2D | null = null, bild: HTMLCanvasElement | null = null, foto: ImageBitmap | null = null;

const leinwand = (n: number): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
function weg(g: CanvasRenderingContext2D, p: Weg): Path2D | null {
  if (p[0]?.[0] === 'svg') return new Path2D(p[0][1] as string);
  g.beginPath();
  for (const [n, ...a] of p) {
    // Vollkreise sind in der Liste auf zwei Stellen gerundet (6,28): Ohne den Rest wäre es ein Bogen, und der hat ein anderes Programm
    const i = n === 'arc' ? 3 : n === 'ellipse' ? 5 : 0, d = i ? (a[i + 1] as number) - (a[i] as number) : 0;
    if (i && Math.abs(d) > 6.27) a[i + 1] = (a[i] as number) + Math.sign(d) * Math.PI * 2;
    (g as unknown as Record<string, (...x: unknown[]) => void>)[n as string](...a);
  }
  return null;
}
function farbe(g: CanvasRenderingContext2D, s: string | Verlauf | undefined): string | CanvasGradient | CanvasPattern {
  if (!s || typeof s === 'string') return s || '#fff';
  if (s.k === 'p') return g.createPattern(bild!, s.a[0] as string) ?? '#fff';
  const a = s.a as number[], v = s.k === 'l' ? g.createLinearGradient(a[0], a[1], a[2], a[3]) : s.k === 'r' ? g.createRadialGradient(a[0], a[1], a[2], a[3], a[4], a[5]) : g.createConicGradient(a[0], a[1], a[2]);
  for (const [o, c] of s.s) v.addColorStop(o, c);
  return v;
}
function zeichne(g: CanvasRenderingContext2D, o: Probe): void {
  // an den Rand der kleinen Fläche geschoben, sonst genau wie im Spiel (Größe und Drehung entscheiden mit über das Programm)
  const w = o.b[2] - o.b[0], h = o.b[3] - o.b[1], dx = (w < N - 96 ? 48 : (N - w) / 2) - o.b[0], dy = (h < N - 96 ? 48 : (N - h) / 2) - o.b[1];
  const lage = (t: number[]) => g.setTransform(t[0], t[1], t[2], t[3], t[4] + dx, t[5] + dy);
  g.save();
  for (const k of o.l ?? []) { lage(k.t); const p = weg(g, k.p), r = (k.r ?? 'nonzero') as CanvasFillRule; if (p) g.clip(p, r); else g.clip(r); }
  lage(o.t);
  g.globalAlpha = o.a;
  if (o.g) g.globalCompositeOperation = o.g as GlobalCompositeOperation;
  if (o.h) [g.shadowBlur, g.shadowColor, g.shadowOffsetX, g.shadowOffsetY] = o.h;
  if (o.f) g.filter = o.f;
  const [was, ...a] = o.c as [string, ...number[]], strich = /stroke/.test(was);
  if (strich) { g.strokeStyle = farbe(g, o.s); g.lineWidth = o.w ?? 1; g.lineJoin = (o.j ?? 'miter') as CanvasLineJoin; g.lineCap = (o.e ?? 'butt') as CanvasLineCap; g.setLineDash(o.d ?? []); } else g.fillStyle = farbe(g, o.s);
  if (was === 'drawImage') {
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    const src = a[0] ? bild : foto ?? bild, z = Math.max(0.05, Math.min(4, a[1])), k = Math.hypot(o.t[0], o.t[1]) || 1, q = 128 * z / k;
    g.setTransform(o.t[0], o.t[1], o.t[2], o.t[3], N / 2, N / 2);
    if (src) g.drawImage(src, -q / 2, -q / 2, q, q);
  } else if (was === 'fill' || was === 'stroke') {
    const p = weg(g, o.p ?? []);
    if (was === 'stroke') { if (p) g.stroke(p); else g.stroke(); } else { const r = (o.c[1] ?? 'nonzero') as CanvasFillRule; if (p) g.fill(p, r); else g.fill(r); }
  } else if (o.n) {
    g.font = o.n; g.textAlign = (o.x ?? 'start') as CanvasTextAlign; g.textBaseline = (o.y ?? 'alphabetic') as CanvasTextBaseline;
    (g as unknown as Record<string, (t: string, x: number, y: number) => void>)[was](String(o.c[1]), Number(o.c[2]), Number(o.c[3]));
  } else (g as unknown as Record<string, (...x: number[]) => void>)[was](...a);
  g.restore();
}
let kleinGpu: CanvasRenderingContext2D | null = null, kleinCpu: CanvasRenderingContext2D | null = null;
/**
 * Warten, bis der Grafikchip alles bisher Gezeichnete abgearbeitet hat: Er arbeitet hinterher, und was hinter dem Ladebild
 * vorbereitet wird, ließe sonst erst das laufende Spiel stocken. Ein Bildpunkt, den man zurückliest, zwingt zum Warten
 */
export function abwarten(): void {
  if (typeof document === 'undefined') return;
  try {
    kleinGpu ??= leinwand(300).getContext('2d'); kleinCpu ??= leinwand(4).getContext('2d', { willReadFrequently: true });
    if (!kleinGpu || !kleinCpu) return;
    kleinGpu.fillStyle = '#123'; kleinGpu.fillRect(0, 0, 4, 4);
    kleinCpu.drawImage(kleinGpu.canvas, 0, 0, 4, 4, 0, 0, 4, 4); kleinCpu.getImageData(0, 0, 1, 1);
  } catch { /* dann eben ohne Warten */ }
}
/** Anteil, der schon vorgezeichnet ist (für den Ladebalken) */
export const probenStand = (): number => (PROBEN.length ? at / PROBEN.length : 1);
/**
 * Ein paar Proben zeichnen und warten, bis der Grafikchip damit fertig ist (sonst stünde das Bild nur später). true: alles bereit.
 * Einmal je Sitzung; ohne Browser (Tests) sofort fertig
 */
export function malprobe(ms = 40): boolean {
  if (at >= PROBEN.length || typeof document === 'undefined') return true;
  try {
    if (!flaeche) {
      flaeche = leinwand(N).getContext('2d')!; ende = leinwand(4).getContext('2d', { willReadFrequently: true })!; bild = leinwand(128);
      const b = bild.getContext('2d')!; b.fillStyle = 'rgba(120,90,60,0.8)'; b.arc(64, 64, 60, 0, 7); b.fill();
      if (typeof createImageBitmap !== 'undefined') void createImageBitmap(new ImageData(128, 128)).then((f) => { foto = f; }, () => undefined);
      return false;
    }
    for (const t0 = performance.now(); at < PROBEN.length && performance.now() - t0 < ms;) {
      flaeche.clearRect(0, 0, N, N);
      for (let i = 0; i < 4 && at < PROBEN.length; i++) try { zeichne(flaeche, PROBEN[at++]); } catch { /* eine Form, die dieser Browser nicht kennt */ }
      ende!.drawImage(flaeche.canvas, 0, 0, 4, 4);
      ende!.getImageData(0, 0, 1, 1);
    }
  } catch { at = PROBEN.length; }
  if (at < PROBEN.length) return false;
  flaeche = ende = bild = null; foto?.close(); foto = null;
  return true;
}
