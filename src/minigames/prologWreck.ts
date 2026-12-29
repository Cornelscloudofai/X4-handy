// Prolog: das Wrack von Rumpf 31. Das echte Schiffsbild wird quer durchgerissen, mit dem Namen auf dem Rücken: vorn steht die eine
// Hälfte des Namens, hinten die andere. Dazu ein paar kleine Splitter, die auch ums eigene Schiff hängen.

export interface Splitter { img: HTMLCanvasElement; w: number; h: number }
export interface Bruch { front: HTMLCanvasElement; aft: HTMLCanvasElement; glut: [HTMLCanvasElement, HTMLCanvasElement]; bits: Splitter[]; /** Teile mit Namen: neu gemalt, sobald sich der Name ändert */ named: string }

const mk = (w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return [c, c.getContext('2d')!]; };
/** gezackte Bruchlinie von links nach rechts (Anteile der Bildbreite): vorn und hinten verschieden, dazwischen fehlt ein Stück */
const VORN: [number, number][] = [[0, 0.44], [0.3, 0.455], [0.36, 0.49], [0.405, 0.462], [0.45, 0.505], [0.492, 0.478], [0.535, 0.515], [0.585, 0.47], [0.63, 0.498], [0.7, 0.452], [1, 0.46]];
const HINTEN: [number, number][] = [[0, 0.5], [0.29, 0.515], [0.35, 0.535], [0.41, 0.502], [0.455, 0.548], [0.5, 0.518], [0.55, 0.556], [0.6, 0.512], [0.65, 0.54], [0.72, 0.505], [1, 0.52]];
/** Träger und Rohre, die aus dem Bruch ragen: x, Länge, Schräge, Dicke */
const TRAEGER: [number, number, number, number][] = [[0.385, 0.05, -0.2, 5], [0.43, 0.034, 0.25, 3.5], [0.472, 0.062, 0.08, 6], [0.515, 0.04, -0.3, 4], [0.56, 0.055, 0.18, 5], [0.61, 0.036, 0.35, 3.5]];

const cache = new WeakMap<HTMLImageElement, Bruch>();
const weg = (g: CanvasRenderingContext2D, n: number, linie: [number, number][], vorn: boolean) => {
  g.beginPath();
  linie.forEach(([x, y], i) => (i ? g.lineTo(x * n, y * n) : g.moveTo(x * n, y * n)));
  g.lineTo(n, vorn ? 0 : n); g.lineTo(0, vorn ? 0 : n); g.closePath();
};

/** Bild der beiden Hälften, Bug oben. name leer: ohne Schrift (so rechnet es das Ladebild vor) */
export function wreckHalves(img: HTMLImageElement, name = '', size = 214): Bruch | null {
  if (typeof document === 'undefined' || !img.naturalWidth) return null;
  const alt = cache.get(img);
  if (alt && (alt.named === name || !name)) return alt;
  const n = img.naturalWidth;
  const half = (vorn: boolean): HTMLCanvasElement => {
    const [c, g] = mk(n), linie = vorn ? VORN : HINTEN, dir = vorn ? 1 : -1, mitte = 0.5 * n;
    // Träger zuerst: Sie kommen unter der Außenhaut hervor
    g.lineCap = 'round';
    for (const [x, l, a, w] of TRAEGER) {
      const X = (x + (vorn ? 0 : 0.012)) * n, y0 = (vorn ? 0.45 : 0.56) * n, y1 = (vorn ? 0.485 : 0.525) * n + dir * l * n * (vorn ? 0.8 : 1);
      g.strokeStyle = '#17110e'; g.lineWidth = w * 2.2; g.beginPath(); g.moveTo(X, y0); g.lineTo(X + a * l * n, y1); g.stroke();
      g.strokeStyle = '#5b4a40'; g.lineWidth = w * 0.8; g.beginPath(); g.moveTo(X - w * 0.4, y0); g.lineTo(X + a * l * n - w * 0.4, y1); g.stroke();
    }
    g.save();
    weg(g, n, linie, vorn); g.clip();
    g.drawImage(img, 0, 0);
    if (name) {
      // wie auf dem fertigen Schiff: längs auf dem Rücken, vom Bruch mitten durchgerissen
      g.save(); g.translate(n / 2, n / 2); g.rotate(-Math.PI / 2); g.scale(n / size, n / size);
      g.font = '700 15px "Chakra Petch", Barlow, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
      const s = name.toUpperCase(), W = g.measureText(s).width;
      g.scale(Math.min(1, 124 / W), 1);
      g.fillStyle = 'rgba(18,8,4,0.85)'; g.fillText(s, -W / 2 + 0.8, 0.9);
      g.fillStyle = '#f7ecd4'; g.fillText(s, -W / 2, 0);
      g.restore();
    }
    // Ruß: zum Bruch hin fast schwarz, sonst fleckig; der Name bleibt lesbar
    g.globalCompositeOperation = 'source-atop';
    const q = g.createLinearGradient(0, mitte - dir * n * 0.24, 0, mitte);
    q.addColorStop(0, 'rgba(10,6,5,0.12)'); q.addColorStop(0.72, 'rgba(10,6,5,0.34)'); q.addColorStop(1, 'rgba(8,5,4,0.86)');
    g.fillStyle = q; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 15; i++) {
      const x = (0.32 + 0.36 * ((i * 0.618) % 1)) * n, y = mitte - dir * (0.1 + 0.34 * ((i * 0.383) % 1)) * n, r = (0.02 + 0.035 * ((i * 0.27) % 1)) * n, f = g.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, 'rgba(6,4,3,0.78)'); f.addColorStop(0.45, 'rgba(12,7,5,0.4)'); f.addColorStop(1, 'rgba(12,7,5,0)');
      g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.restore();
    return c;
  };
  const rand = (vorn: boolean, body: HTMLCanvasElement): HTMLCanvasElement => {
    const [c, g] = mk(n), linie = vorn ? VORN : HINTEN;
    g.lineJoin = 'round';
    for (const [w, col] of [[0.022, 'rgba(255,90,24,0.3)'], [0.01, 'rgba(255,150,60,0.7)'], [0.0035, 'rgba(255,226,170,0.95)']] as const) {
      g.strokeStyle = col; g.lineWidth = n * w; g.beginPath(); linie.forEach(([x, y], i) => (i ? g.lineTo(x * n, y * n) : g.moveTo(x * n, y * n))); g.stroke();
    }
    g.globalCompositeOperation = 'destination-in'; g.drawImage(body, 0, 0);
    return c;
  };
  const front = half(true), aft = half(false);
  const b: Bruch = { front, aft, glut: alt?.glut ?? [rand(true, front), rand(false, aft)], bits: alt?.bits ?? splitter(img, n, size), named: name };
  cache.set(img, b);
  return b;
}

/** kleine Fetzen der Außenhaut, aus dem Bild geschnitten */
function splitter(img: HTMLImageElement, n: number, size: number): Splitter[] {
  return [[0.44, 0.4, 0.05], [0.52, 0.47, 0.036], [0.47, 0.6, 0.044], [0.55, 0.34, 0.028], [0.49, 0.52, 0.06], [0.53, 0.63, 0.032]].map(([x, y, r], i) => {
    const R = r * n, [c, g] = mk(R * 2.2), m = R * 1.1, k = 5 + (i % 3);
    g.beginPath();
    for (let j = 0; j < k; j++) { const a = (j / k) * Math.PI * 2 + i, d = R * (0.55 + 0.45 * Math.abs(Math.sin(i * 7.3 + j * 4.1))), X = m + Math.cos(a) * d * (i % 2 ? 1 : 0.62), Y = m + Math.sin(a) * d; if (j) g.lineTo(X, Y); else g.moveTo(X, Y); }
    g.closePath(); g.save(); g.clip();
    g.drawImage(img, m - x * n, m - y * n);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(14,8,6,0.5)'; g.fillRect(0, 0, c.width, c.height);
    g.restore();
    g.strokeStyle = 'rgba(255,170,110,0.28)'; g.lineWidth = Math.max(1, n * 0.0016); g.stroke();
    return { img: c, w: c.width * size / n, h: c.height * size / n };
  });
}
