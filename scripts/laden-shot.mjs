// Ladebalken vor dem Start prüfen: bei gebremstem Netz bleibt das Ladebild stehen, bis alles da ist; danach darf im ganzen
// Spiel kein Bild mehr fehlen, das nicht schon bereitlag (window.__mg.late). node scripts/laden-shot.mjs <outdir> [--quer]
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
const out = process.argv[2], quer = process.argv.includes('--quer');
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: quer ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
const errors = [], fail = (m) => errors.push(m);
page.on('pageerror', (e) => errors.push(String(e)));
// Mobilfunk nachstellen: Bilder kommen mit Verzögerung, höchstens sechs zugleich (wie im Browser je Server)
let langsam = true, offen = 0; const warte = [];
await page.route(/\.(webp|png|jpg)(\?|$)/, async (r) => {
  if (langsam) { if (offen >= 6) await new Promise((f) => warte.push(f)); offen++; await new Promise((f) => setTimeout(f, 260)); offen--; warte.shift()?.(); }
  await r.continue().catch(() => undefined);
});
await page.addInitScript(() => { localStorage.setItem('x4-sektorbau-steuerung', 'zwei'); });
await page.goto((await distUrl()) + '?welcome=1');
await page.waitForSelector('#modal [data-act="prolog-start"]');
const t0 = Date.now();
await page.click('#modal [data-act="prolog-start"]');
await page.waitForSelector('.mg-lade', { timeout: 8000 }).catch(() => fail('Kein Ladebild trotz langsamem Netz'));
await page.waitForFunction(() => +(document.querySelector('.mg-lade-bar')?.getAttribute('aria-valuenow') ?? 0) > 35 && window.__mg?.phase === 'load', null, { timeout: 15000, polling: 30 }).catch(() => fail('Das Spiel wartet nicht auf seine Bilder'));
await page.screenshot({ path: `${out}/laden${quer ? '-quer' : ''}.png` });
await page.waitForFunction(() => window.__mg?.phase === 'play', null, { timeout: 40000 }).catch(() => fail('Das Ladebild geht nicht weg'));
console.log('Start nach', ((Date.now() - t0) / 1000).toFixed(1), 's');
// ausblenden dauert knapp eine halbe Sekunde
await page.waitForFunction(() => !document.querySelector('.mg-lade'), null, { timeout: 1500 }).catch(() => fail('Das Ladebild bleibt nach dem Start stehen'));
// das ganze Kapitel im Zeitraffer: Bilder, die erst jetzt angefordert werden, wären vorher Platzhalter gewesen
langsam = false;
const late = await page.evaluate(async () => {
  const g = window.__mg.game, u = g.update.bind(g);
  while (!g.done) {
    for (let k = 0; k < 100 && !g.done; k++) { if (g.prolog && !g.prolog.locked) g.autopilot(); else if (g.prolog?.still) g.prolog.auto(); u(1 / 60); }
    await new Promise((r) => requestAnimationFrame(r));
  }
  return window.__mg?.late ?? [];
});
if (late.length) fail(`Diese Bilder fehlten mitten im Spiel: ${late.map((u) => u.split('/').pop()).join(', ')}`);
await browser.close();
if (errors.length) { console.error('Fehler:\n' + errors.join('\n')); process.exit(1); }
console.log('Laden: alles in Ordnung');
