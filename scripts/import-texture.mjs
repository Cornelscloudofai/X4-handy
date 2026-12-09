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
    const d = g.getImageData(0, 0, c.width, c.height), W = c.width, H = c.height, px = d.data;
    const lum = (i) => Math.max(px[i], px[i + 1], px[i + 2]);
    for (let x = 0; x < W; x++) {
      // Kante: erste Zeile von oben, ab der es drei Punkte in Folge hell genug ist
      let edge = H;
      for (let y = 0; y < H - 3; y++) if (lum((y * W + x) * 4) > 28 && lum(((y + 1) * W + x) * 4) > 28 && lum(((y + 2) * W + x) * 4) > 28) { edge = y; break; }
      for (let y = 0; y < Math.min(H, edge + 4); y++) { const i = (y * W + x) * 4; px[i + 3] = y < edge - 2 ? 0 : Math.round(255 * Math.min(1, (y - edge + 3) / 6)); }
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
