// Bilder für Szenen (Porträts, Comic-Felder, Standbilder) in voller Auflösung als WebP (Qualität 0,95) nach
// src/assets/story/<name>.webp; das Original wandert nach grafik-vorrat/story/<name> (eigene Endung).
//   node scripts/import-story.mjs <bild> <name> [<bild> <name> …]
import { chromium } from 'playwright';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { launchOpts } from './browser.mjs';

const root = new URL('..', import.meta.url).pathname;
const args = process.argv.slice(2);
if (!args.length || args.length % 2) { console.error('Aufruf: node scripts/import-story.mjs <bild> <name> [<bild> <name> …]'); process.exit(1); }
await mkdir(join(root, 'src/assets/story'), { recursive: true });
await mkdir(join(root, 'grafik-vorrat/story'), { recursive: true });
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage();
for (let i = 0; i < args.length; i += 2) {
  const [file, name] = [args[i], args[i + 1]];
  const data = (await readFile(file)).toString('base64');
  const out = await page.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    return { url: c.toDataURL('image/webp', 0.95), w: c.width, h: c.height };
  }, `data:image/${extname(file).toLowerCase() === '.png' ? 'png' : 'jpeg'};base64,${data}`);
  await writeFile(join(root, `src/assets/story/${name}.webp`), Buffer.from(out.url.split(',')[1], 'base64'));
  await copyFile(file, join(root, `grafik-vorrat/story/${name}${extname(file).toLowerCase() || '.png'}`));
  console.log(`${name}: ${out.w}×${out.h}`);
}
await browser.close();
