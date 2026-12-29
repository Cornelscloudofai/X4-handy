// Handy-Test des Verkaufsdialogs und seines Wegs in den Flugplan: node scripts/sell-shot.mjs <outdir>
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import path from 'node:path';
import { distUrl } from './serve.mjs';
const out = process.argv[2] ?? '.';
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(await distUrl());
await page.waitForTimeout(600);
await page.click('.start-card[data-kind="trading"]');
await page.evaluate(() => {
  const g = window.__game, A = g.actions, s = g.state;
  s.credits = 20_000_000;
  s.sectors.push('tkr');
  const st = s.stations[0];
  A.queueModule(s, st.id, 'prod_refinedmetals');
  A.buyShip(s, 'boa', st.id);
  A.buyShip(s, 'alligator_min', st.id);
  g.step(2 * 3600);
  st.inventory.refinedmetals = 9000;
  g.ui.paused = true;
  g.openPanel('station', st.id, 'storage');
});
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/sell-0-storage.png` });
await page.click('[data-act="sell-open"][data-ware="refinedmetals"]');
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/sell-1.png` });
// „Einmal verkaufen“ führt in den Flugplan: Ware und Lager stehen schon drin, der Abnehmer fehlt noch
await page.locator('#modal [data-act="fp-auf"]').first().click();
await page.waitForSelector('#flugplan .fp', { timeout: 5000 });
await page.screenshot({ path: `${out}/sell-2-flugplan.png` });
const plan = await page.evaluate(() => window.__game.ui.fp);
if (plan?.ware !== 'refinedmetals' || !plan.von) errors.push('Flugplan ohne Ware oder Lager');
// Karte mit NPC-Station
await page.evaluate(() => { const g = window.__game; g.ui.panel = null; g.ui.selection = { kind: 'npcst', id: 'zhin-werft' }; g.refresh(); });
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/sell-4-map.png` });
console.log('errors', errors);
await browser.close();
if (errors.length) process.exit(1);
