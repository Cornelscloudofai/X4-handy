// Spielbaren Anfang „Der Angriff auf Zhin“ prüfen: Willkommen → „Wache antreten“ → Nachtwache bis zur Stille → Szene „Elf
// Wochen später“ → Schiffswahl → Spielstand merkt sich die Abschüsse; dazu Pause, Überspringen und der Eintrag im Simulator.
// node scripts/prolog-shot.mjs <outdir> [--quer] [--bilder dock3,still+7]   (--bilder: nur Bilder zu diesen Momenten, siehe WANN)
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
const out = process.argv[2], quer = process.argv.includes('--quer');
const i = process.argv.indexOf('--bilder'), only = i > 0 ? process.argv[i + 1].split(',') : null;
/** Momente des Drehbuchs: Bedingung (p = Prolog, g = Kampf); „+n“ dahinter = n Sekunden später */
const WANN = {
  t: 'true', frei: '!p.locked', tor: 'p.open > 0', angriff: 'p.contacts >= 4', schwer: 'p.contacts >= 7', dock3: 'g.wards[3].dead', gross: 'p.contacts >= 11',
  laden: 'p.charge > 0.5', dock2: 'g.wards[2].dead', still: 'p.still',
};
const momente = only ?? ['t+4', 'frei+5', 'angriff+0.7', 'schwer+5', 'gross+3.4', 'laden', 'still+8'];
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: quer ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: only ? 2 : 1, hasTouch: true, isMobile: true });
const errors = [], fail = (m) => errors.push(m);
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => { if (!localStorage.getItem('x4-sektorbau-steuerung')) localStorage.setItem('x4-sektorbau-steuerung', 'zwei'); });
await page.goto((await distUrl()) + '?welcome=1');
await page.waitForTimeout(900);
if (!(await page.locator('#modal .wl-story').count())) fail('Willkommensschirm ohne Geschichte');
await page.click('#modal [data-act="prolog-start"]');
await page.waitForFunction(() => window.__mg?.phase === 'play', null, { timeout: 15000 }).catch(() => fail('Prolog startet nicht von selbst'));
await page.waitForTimeout(1200);
if (!(await page.locator('#minigame.cine .mg-skip').count())) fail('Vorspann ohne „Überspringen“');
/** bis zu einem Moment vorspulen; spielt mit (Autopilot), solange die Steuerung frei ist */
const to = (moment) => page.evaluate(async ([wann, name, plus]) => {
  const g = window.__mg?.game;
  if (!g) return null;
  delete g.update;
  const seit = (g.__seit ??= {}), da = Object.entries(wann).map(([k, c]) => [k, new Function('p', 'g', `return ${c}`)]);
  const bis = async (ok) => {
    while (!g.done && !(g.prolog && ok())) {
      for (let k = 0; k < 90 && !g.done && !(g.prolog && ok()); k++) {
        if (g.prolog && !g.prolog.locked) g.autopilot();
        g.update(1 / 60);
        if (g.prolog) for (const [n, f] of da) if (seit[n] === undefined && f(g.prolog, g)) seit[n] = n === 't' ? 0 : g.prolog.t;
      }
      await new Promise((r) => requestAnimationFrame(r));
    }
  };
  await bis(() => seit[name] !== undefined && g.prolog.t >= seit[name] + plus);
  if (g.done || !g.prolog) return null;
  if (!g.prolog?.locked && g.prolog?.hudA > 0.5) { // beide Daumen auflegen, damit die Sticks zu sehen sind
    const w = g.w, h = g.h, q = w > h; g.joy = null; g.aim = null;
    g.pointerDown(1, w * (q ? 0.16 : 0.24), h * (q ? 0.68 : 0.78)); g.pointerDown(2, w * (q ? 0.86 : 0.74), h * (q ? 0.55 : 0.62));
    g.pointerMove(1, w * (q ? 0.16 : 0.24) + 20, h * (q ? 0.68 : 0.78) - 38); g.pointerMove(2, w * (q ? 0.86 : 0.74) - 8, h * (q ? 0.55 : 0.62) - 44);
  }
  g.update = () => {}; // Bild einfrieren, solange fotografiert wird
  return { t: +g.prolog.t.toFixed(1), kontakte: g.prolog.contacts, abschuesse: g.prolog.kills, huelle: Math.round(g.hull), gegner: g.enemies.filter((e) => !e.parent).length };
}, [WANN, moment.split('+')[0], Number(moment.split('+')[1] ?? 0)]);
for (const m of momente) {
  const z = await to(m);
  if (!z) fail(`Moment „${m}“ kommt nicht vor`);
  await page.waitForTimeout(140);
  await page.screenshot({ path: `${out}/prolog-${m.replace(/[+.]/g, '_')}${quer ? '-quer' : ''}.png` });
  console.log(m, JSON.stringify(z));
}
if (!only) {
  // Pause: schlichtes Menü mit „Weiter“ und „Überspringen“
  await page.evaluate(() => { const g = window.__mg.game; delete g.update; g.prolog.t = 1e6; for (let k = 0; k < 60 * 40 && !g.done; k++) g.update(1 / 60); });
  if (!(await page.waitForFunction(() => document.querySelector('#scene.on'), null, { timeout: 6000 }).then(() => true, () => false))) fail('Nach dem Prolog kommt keine Szene');
  if (await page.locator('#minigame').count()) fail('Prolog bleibt offen');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/prolog-szene.png` });
  await page.click('.sc-skip');
  await page.waitForTimeout(700);
  if (!(await page.locator('#modal .wl-card').count())) fail('Nach der Szene fehlen die „Vier Dinge“');
  await page.click('#modal .wl-next');
  await page.waitForTimeout(400);
  await page.click('text=Loslegen mit Bergbau');
  await page.waitForTimeout(600);
  const kills = await page.evaluate(() => window.__game.state.prolog?.kills ?? null);
  if (!(kills >= 0)) fail('Spielstand kennt die Abschüsse nicht');
  // Eintrag im Simulator, Pause und Überspringen
  await page.evaluate(() => { const g = window.__game; g.state.help = { coachOff: true }; g.ui.modal = { type: 'minigames', tab: 'combat' }; g.refresh(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('#modal [data-act="mg-tab"][data-tab="combat"]')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('#modal [data-act="prolog-start"]').click());
  await page.waitForFunction(() => window.__mg?.phase === 'play' && window.__mg.game.prolog, null, { timeout: 8000 }).catch(() => fail('Eintrag im Simulator startet den Prolog nicht'));
  await to('frei+2');
  await page.waitForTimeout(600);
  await page.click('#minigame [data-mg="pause"]');
  await page.waitForTimeout(200);
  if (!(await page.locator('#minigame .mg-card [data-mg="skip"]').isVisible())) fail('Pausenmenü ohne „Überspringen“');
  await page.click('#minigame .mg-card [data-mg="skip"]');
  await page.waitForTimeout(700);
  if (!(await page.locator('#scene.on').count())) fail('Überspringen führt nicht zur Szene');
  await page.click('.sc-skip');
  await page.waitForTimeout(500);
  if (!(await page.locator('#modal [data-act="prolog-start"]').count())) fail('Nach dem Überspringen nicht zurück im Simulator');
  // Kapitel 1: ohne die Comic-Seite, die der Prolog ersetzt
  await page.evaluate(() => { window.__game.ui.modal = null; window.__game.ui.panel = null; window.__game.refresh(); });
}
await browser.close();
if (errors.length) { console.error('Fehler:\n' + errors.join('\n')); process.exit(1); }
console.log('Prolog: alles in Ordnung');
