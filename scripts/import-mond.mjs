// Zerbrochenen Mond (KI-Bild auf schwarzem Grund) als fernes Hintergrundobjekt übernehmen:
// Von den Bildrändern aus wird der dunkle Hintergrund flächig erfasst; dort weich nach Helligkeit freigestellt (Staub
// bleibt halbdurchsichtig und behält seine Farbe). Was der Hintergrund nicht erreicht (Mondkörper, Spalten darin),
// bleibt deckend. Volle Auflösung, WebP-Qualität 0,95.
//   node scripts/import-mond.mjs <eingabe.png> <ausgabe.webp>
import { chromium } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';
import { launchOpts } from './browser.mjs';

const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error('node scripts/import-mond.mjs <eingabe.png> <ausgabe.webp>'); process.exit(1); }
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage();
const data = `data:image/png;base64,${(await readFile(src)).toString('base64')}`;
const webp = await page.evaluate(async (data) => {
  const im = new Image(); im.src = data; await im.decode();
  const W = im.naturalWidth, H = im.naturalHeight, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const id = g.getImageData(0, 0, W, H), d = id.data;
  const lum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) lum[i] = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  // Hintergrund von den Rändern aus erfassen (dunkel und Staub bis mittlere Helligkeit)
  const out = new Uint8Array(W * H), stack = [];
  const push = (i) => { if (!out[i] && lum[i] < 46) { out[i] = 1; stack.push(i); } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (stack.length) {
    const i = stack.pop(), x = i % W, y = (i - x) / W;
    if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (y > 0) push(i - W); if (y < H - 1) push(i + W);
  }
  const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < W * H; i++) {
    if (!out[i]) continue;
    const a = sm(5, 60, lum[i]);
    d[i * 4 + 3] = Math.round(a * 255);
    if (a > 0.01) for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.min(255, Math.round(d[i * 4 + k] / a));
  }
  g.putImageData(id, 0, 0);
  return c.toDataURL('image/webp', 0.95);
}, data);
await writeFile(out, Buffer.from(webp.split(',')[1], 'base64'));
await browser.close();
console.log('geschrieben:', out);
