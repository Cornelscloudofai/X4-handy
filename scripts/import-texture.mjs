// Kachel-Textur (nahtlos, z. B. aus einem KI-Bildgenerator) übernehmen: in Originalgröße als WebP (Qualität 0,95) nach
// src/assets/hive/<name>.webp – keine Freistellung, keine Verkleinerung.
// node scripts/import-texture.mjs <eingabe.png> <name> [--saum]
// --saum: Randstreifen (Gewebe unten, Schwarz oben): je Spalte wird alles über der Gewebekante durchsichtig (weicher
// Übergang über wenige Punkte), dunkle Stellen im Gewebe bleiben deckend
import { chromium } from 'playwright';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { launchOpts } from './browser.mjs';

const [src, name] = process.argv.slice(2);
const saum = process.argv.includes('--saum');
if (!src || !name) { console.error('node scripts/import-texture.mjs <eingabe.png> <name>'); process.exit(1); }
const root = new URL('..', import.meta.url).pathname;
const data = 'data:image/png;base64,' + (await readFile(src)).toString('base64');
const b = await chromium.launch(launchOpts());
const p = await b.newPage();
const url = await p.evaluate(async ([u, saum]) => {
  const im = await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d');
  g.drawImage(im, 0, 0);
  if (saum) {
    // Flutfüllung von oben: jeder dunkle Punkt, der mit dem oberen Rand verbunden ist, ist Hintergrund (auch zwischen
    // Hörnern und Kristallen); Randpunkte des Gewebes werden nach Helligkeit weich ausgeblendet
    const d = g.getImageData(0, 0, c.width, c.height), W = c.width, H = c.height, px = d.data;
    const lum = (k) => Math.max(px[k * 4], px[k * 4 + 1], px[k * 4 + 2]);
    const bg = new Uint8Array(W * H), stack = [];
    for (let x = 0; x < W; x++) if (lum(x) < 24) { bg[x] = 1; stack.push(x); }
    while (stack.length) {
      const k = stack.pop(), x = k % W, y = (k - x) / W;
      for (const n of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1]) if (n >= 0 && !bg[n] && lum(n) < 24) { bg[n] = 1; stack.push(n); }
    }
    for (let k = 0; k < W * H; k++) {
      if (bg[k]) { px[k * 4 + 3] = 0; continue; }
      const x = k % W, y = (k - x) / W;
      const edge = (x > 0 && bg[k - 1]) || (x < W - 1 && bg[k + 1]) || (y > 0 && bg[k - W]) || (y < H - 1 && bg[k + W]);
      if (edge) px[k * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0.25, (lum(k) - 20) / 40)));
    }
    g.putImageData(d, 0, 0);
  }
  return c.toDataURL('image/webp', 0.95);
}, [data, saum]);
await b.close();
const buf = Buffer.from(url.split(',')[1], 'base64');
await mkdir(join(root, 'src/assets/hive'), { recursive: true });
await writeFile(join(root, 'src/assets/hive', `${name}.webp`), buf);
console.log(`${name}.webp`, Math.round(buf.length / 1024), 'KB');
