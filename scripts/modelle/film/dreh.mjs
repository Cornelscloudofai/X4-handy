// Dreht den Flottenfilm Bild für Bild: node dreh.mjs <ausgabeordner> <schriften/node_modules> <von-bis[:schritt]> [breite 1920] [fein 1|0]. Fertige Bilder bleiben stehen, derselbe Befehl macht weiter.
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const hier = new URL('.', import.meta.url).pathname, { chromium } = createRequire(new URL('../../../package.json', import.meta.url))('playwright'), { launchOpts } = await import('../../browser.mjs');
const [aus, schriften, job, breite = '1920', fein = '1'] = process.argv.slice(2), [spanne, st = '1'] = job.split(':'), [a, e] = spanne.split('-').map(Number), typ = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' };
fs.mkdirSync(aus, { recursive: true });
const srv = http.createServer((q, w) => {
  const u = q.url.split('?')[0], f = u.startsWith('/m/') ? path.join(hier, '../../../grafik-vorrat/modelle', u.slice(3)) : u.startsWith('/s/') ? path.join(schriften, u.slice(3)) : path.join(hier, '..', u);
  if (!fs.existsSync(f)) { console.log('fehlt', u); w.writeHead(404); return w.end(); }
  w.writeHead(200, { 'content-type': typ[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(w);
}).listen(0);
const b = await chromium.launch({ ...launchOpts(), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--max-old-space-size=6000'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } });
let schlecht = false;
p.on('pageerror', (x) => { schlecht = true; console.log('FEHLER', String(x.stack ?? x).slice(0, 900)); });
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|favicon|404/.test(m.text())) console.log(m.text().slice(0, 900)); });
const t0 = Date.now();
await p.goto(`http://localhost:${srv.address().port}/film/index.html?b=${breite}&fein=${fein}&von=${a}&bis=${e ?? a}${process.env.NUR ? `&nur=${process.env.NUR}` : ''}`);
await p.addStyleTag({ content: `@font-face{font-family:"Chakra Petch";font-weight:600;src:url(/s/@fontsource/chakra-petch/files/chakra-petch-latin-600-normal.woff2)}@font-face{font-family:Barlow;font-weight:500;src:url(/s/@fontsource/barlow/files/barlow-latin-500-normal.woff2)}` });
await p.evaluate(() => Promise.all(['600 54px "Chakra Petch"', '500 27px Barlow'].map((f) => document.fonts.load(f, 'Aä·')))); // sonst steht die Schrift in den ersten Bildern falsch
await p.waitForFunction(() => window.fertig, null, { timeout: 60000 });
console.log(JSON.stringify(await p.evaluate(() => window.fertig)), ((Date.now() - t0) / 1000).toFixed(0) + ' s geladen');
let n = 0; const t1 = Date.now();
for (let i = a; i <= (e ?? a) && !schlecht; i += +st) {
  const f = `${aus}/${String(i).padStart(4, '0')}.jpg`;
  if (fs.existsSync(f)) continue;
  const d = await p.evaluate((i) => window.bild(i), i);
  fs.writeFileSync(f, Buffer.from(d.slice(d.indexOf(',') + 1), 'base64'));
  if (++n % 20 === 1) console.log(i, ((Date.now() - t1) / 1000 / n).toFixed(2) + ' s je Bild');
}
if (process.env.KLANG) fs.writeFileSync(process.env.KLANG, JSON.stringify(await p.evaluate((i) => { window.bild(i, true); return window.ereignisse; }, +process.env.KLANG_BIS)));
console.log('fertig', n, ((Date.now() - t1) / 1000).toFixed(0) + ' s');
await b.close(); srv.close(); process.exit(schlecht ? 1 : 0);
