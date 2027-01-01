// node scripts/modelle/werkzeug/schau-pruefen.mjs <seitenordner> <ausgabe> <schiff> <schritte>: schritte = Ansicht | turm:<art> | gast | feuer | bild:<name> | ganz:<name>, durch Komma getrennt
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(new URL('../../../package.json', import.meta.url))('playwright');
const { launchOpts } = await import('../../browser.mjs');
const [D, A, schiff, schritte] = process.argv.slice(2), typ = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.mp4': 'video/mp4' };
const srv = http.createServer((q, a) => { const f = path.join(D, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { console.log('fehlt', q.url); a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': typ[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(a); }).listen(0);
const b = await chromium.launch(launchOpts()), p = await b.newPage({ viewport: { width: 412, height: 758 }, deviceScaleFactor: 1, reducedMotion: process.env.BEWEGT ? 'no-preference' : 'reduce' }), err = [];
p.on('pageerror', (e) => err.push(String(e.stack ?? e).slice(0, 400))); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && err.push(m.text().slice(0, 200)));
const t0 = Date.now(), uhr = (x) => console.log(((Date.now() - t0) / 1000).toFixed(0) + ' s', x);
await p.goto(`http://localhost:${srv.address().port}/#${schiff}`, { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => window.fertig, null, { timeout: 60000 }); uhr('geladen');
for (const s of schritte.split(',')) {
  const [was, arg] = s.split(':');
  if (was === 'turm') { await p.evaluate((a) => document.querySelector(`[data-turm=${a}]`).click(), arg); await p.waitForFunction(() => document.getElementById('laden').hidden, null, { timeout: 40000 }); }
  else if (was === 'gast') { await p.evaluate(() => document.getElementById('gast').click()); await p.waitForTimeout(3000); await p.waitForFunction(() => document.getElementById('laden').hidden, null, { timeout: 40000 }); }
  else if (was === 'paar') await p.evaluate((i) => document.getElementById('paare').children[+i].click(), arg);
  else if (was === 'kanonen') await p.evaluate(() => document.getElementById('kanonen').click());
  else if (was === 'feuer') await p.evaluate(() => document.getElementById('salve').click());
  else if (was === 'warte') await p.waitForTimeout(+arg);
  else if (was === 'bild') await p.screenshot({ path: `${A}/${arg}.png`, timeout: 60000 });
  else if (was === 'ganz') await p.screenshot({ path: `${A}/${arg}.png`, fullPage: true, timeout: 60000 });
  else { await p.evaluate((n) => window.schau.zeige(n), was); await p.waitForTimeout(2500); }
  uhr(s);
}
console.log(err.slice(0, 6)); await b.close(); srv.close(); process.exit(0);
