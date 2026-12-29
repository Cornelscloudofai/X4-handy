// Intro prüfen: Startschirm bei jedem Start; beim ersten Start mit Trailer, der lädt (Ladebalken), Antippen startet ihn (im Test-Chromium
// fehlt der H.264-Decoder – dann endet das Intro sofort, wie bei einem Ladefehler), danach Karrierewahl. Am selben
// Tag nur der Startschirm (Flug ins Tor), am nächsten Tag wieder der Trailer; der Trailer ist abschaltbar.
// node scripts/intro-shot.mjs <outdir>
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
const out = process.argv[2];
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const errors = [];
const fail = (m) => errors.push(m);
page.on('pageerror', (e) => errors.push(String(e)));
const url = (await distUrl()) + '?intro=1';
await page.goto(url);
await page.waitForTimeout(4000);
if (!(await page.locator('#intro.trailer').count())) fail('Erster Start ohne Trailer');
await page.screenshot({ path: `${out}/intro-1-start.png` });
await page.waitForFunction(() => document.querySelector('#intro')?.classList.contains('ready'), null, { timeout: 30000 }).catch(() => fail('Trailer lädt nicht'));
await page.click('#intro');
await page.waitForTimeout(2500);
if (await page.locator('#intro:not(.out)').count()) {
  // Video spielt (Chromium mit H.264): erster Start ohne Überspringen
  if (await page.locator('#intro .intro-skip:not([hidden])').count()) fail('Erster Start lässt sich überspringen');
  await page.screenshot({ path: `${out}/intro-2-video.png` });
  await page.evaluate(() => { const v = document.querySelector('#intro video'); v.currentTime = v.duration - 0.3; });
  await page.waitForTimeout(2000);
}
// Ausblenden dauert 0,9 s; im Test-Chromium ohne Grafikkarte zeichnet die Szene dahinter langsamer – daher warten statt fester Pause
if (!(await page.waitForFunction(() => !document.querySelector('#intro'), null, { timeout: 6000 }).then(() => true, () => false))) fail('Intro endet nicht');
// Willkommen in drei Schritten: Geschichte → Kernelemente → Schiffswahl
if (!(await page.locator('#modal .wl-story').count())) fail('Nach dem Intro keine Geschichte');
await page.waitForTimeout(5500);
await page.screenshot({ path: `${out}/intro-3-geschichte.png` });
// Der spielbare Anfang lässt sich nicht überspringen: weder hier noch in der Pause noch in der Szene danach
if (await page.locator('#modal [data-act="welcome-step"]').count()) fail('Willkommen führt am Prolog vorbei');
// „Wache antreten“ startet ihn (eigene Prüfung: prolog-shot.mjs) – hier im Schnelllauf bis zum Ende
await page.click('#modal .wl-next');
if (!(await page.waitForSelector('#minigame.cine.playing', { timeout: 30000 }).then(() => true, () => false))) fail('„Wache antreten“ startet den Prolog nicht');
await page.waitForTimeout(900);
if (await page.locator('#minigame [data-mg="skip"], #minigame .mg-skip').count()) fail('Prolog lässt sich überspringen');
const durch = () => page.evaluate(async () => { const g = window.__mg.game; while (!g.done) { for (let k = 0; k < 600 && !g.done; k++) { if (g.prolog?.still) g.prolog.auto(); g.update(1 / 60); } await new Promise((r) => requestAnimationFrame(r)); } });
/** Szene durchtippen, erste Antwort nehmen */
const tippen = () => page.evaluate(async () => { for (let n = 0; n < 200 && document.querySelector('#scene.on'); n++) { (document.querySelector('#scene .sc-opt') ?? document.querySelector('#scene .sc-stage')).click(); await new Promise((r) => setTimeout(r, 30)); } });
await durch();
await page.waitForSelector('#scene.on', { timeout: 8000 }).catch(() => fail('Nach dem Prolog keine Szene'));
if (await page.locator('#scene .sc-skip').isVisible()) fail('Szene nach dem Prolog lässt sich überspringen');
// mitten in der Szene geschlossen: Danach geht es mit der Szene weiter, nicht wieder mit der Nachtwache
await page.reload();
await page.waitForTimeout(1500);
await page.click('#intro').catch(() => undefined);
await page.waitForFunction(() => !document.querySelector('#intro'), null, { timeout: 8000 }).catch(() => undefined);
await page.click('#modal [data-act="prolog-after"]').catch(() => fail('Nach dem Neuladen beginnt die Nachtwache von vorn'));
await page.waitForSelector('#scene.on', { timeout: 8000 }).catch(() => fail('Szene startet nach dem Neuladen nicht'));
await tippen();
await page.waitForTimeout(2600);
if (!(await page.locator('#modal .wl-card').count())) fail('Kernelemente fehlen');
await page.screenshot({ path: `${out}/intro-4-kern.png` });
await page.click('#modal .wl-next');
await page.waitForTimeout(1500);
if (!(await page.locator('text=Loslegen mit Bergbau').isVisible())) fail('Keine Karrierewahl nach den Kernelementen');
await page.screenshot({ path: `${out}/intro-5-karriere.png` });
// Zurück zu den Kernelementen, nicht weiter
await page.click('#modal [data-act="welcome-step"][data-step="1"]');
await page.waitForTimeout(300);
if (await page.locator('#modal [data-act="welcome-step"][data-step="0"]').count()) fail('Von den Kernelementen geht es zurück zur Nachtwache');
await page.click('#modal .wl-next');
await page.waitForTimeout(600);
if (!(await page.locator('text=Loslegen mit Handel').isVisible())) fail('Keine Karrierewahl nach „Zurück“');
// gleicher Tag: Startschirm ja, Trailer nein – Antippen fliegt ins Tor und startet das Spiel
await page.reload();
await page.waitForTimeout(1500);
if (!(await page.locator('#intro').count())) fail('Startschirm fehlt beim Neustart');
if (await page.locator('#intro.trailer').count()) fail('Trailer am selben Tag erneut');
await page.waitForTimeout(2500);
await page.click('#intro');
await page.waitForTimeout(700);
await page.screenshot({ path: `${out}/intro-6-warp.png` });
await page.waitForTimeout(1800);
if (await page.locator('#intro').count()) fail('Startschirm ohne Trailer endet nicht');
// nächster Tag: Trailer wieder, abschaltbar
await page.evaluate(() => localStorage.setItem('x4-sektorbau-intro', JSON.stringify({ n: 1, day: '2000-1-1' })));
await page.reload();
await page.waitForTimeout(1500);
if (!(await page.locator('#intro.trailer').count())) fail('Trailer am nächsten Tag fehlt');
await page.evaluate(() => { localStorage.setItem('x4-sektorbau-intro', JSON.stringify({ n: 2, day: '2000-1-1' })); localStorage.setItem('x4-sektorbau-intro-aus', '1'); });
await page.reload();
await page.waitForTimeout(1500);
if (await page.locator('#intro.trailer').count()) fail('Abgeschalteter Trailer läuft trotzdem');
if (!(await page.locator('#intro').count())) fail('Startschirm fehlt bei abgeschaltetem Trailer');
await browser.close();
console.log(JSON.stringify({ errors }, null, 1));
if (errors.length) process.exit(1);
