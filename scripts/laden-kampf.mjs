// Kämpfe und Spiele bei gebremstem Netz starten: Welche Bilder fehlen beim Spielen noch (window.__mg.late), welche muss der
// Browser erst beim Zeichnen entpacken (window.__mg.cold, je ein kurzer Hänger)?
//   node scripts/laden-kampf.mjs [xenon:ueberleben khaak:hive duell stille ore …] – ohne Angabe alle, drei zugleich
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
import { playSim } from './simNav.mjs';
const all = ['xenon:ueberleben', 'pirates:ueberleben', 'khaak:ueberleben', 'heg:ueberleben', 'khaak:hive', 'khaak:nest', 'xenon:station', 'duell', 'stille', 'ore', 'gas', 'orbit', 'cargo', 'highway'];
const args = process.argv.slice(2), list = args.length ? args : all, url = await distUrl();
const browser = await chromium.launch(launchOpts());
let bad = 0;
async function check(what) {
  const [kind, mission] = what.split(':'), ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(String(e)));
  let offen = 0; const warte = [];
  await page.route(/\.(webp|png|jpg)(\?|$)/, async (r) => {
    if (offen >= 6) await new Promise((f) => warte.push(f));
    offen++; await new Promise((f) => setTimeout(f, 200)); offen--; warte.shift()?.();
    await r.continue().catch(() => undefined);
  });
  try {
    await page.goto(url);
    await page.click('.start-card[data-kind="mining"]', { timeout: 15000 });
    await page.evaluate(() => { window.__game.state.help = { coachOff: true }; });
    if (kind === 'stille') {
      await page.evaluate(() => { const g = window.__game; g.ui.modal = { type: 'minigames', tab: 'combat' }; g.refresh(); });
      await page.click('#modal .sim-stille'); await page.click('#modal [data-act="fz-view"][data-v="einzeln"]');
      await page.click('#modal [data-act="stille-mission"][data-id="jagd"]'); await page.click('#modal .sim-start');
    } else await playSim(page, kind, { mission });
    // Stille Fahrt: erst durch die Besprechung blättern
    if (kind === 'stille') { await page.waitForSelector('.sf-brief .talk', { timeout: 20000 }); for (let i = 1; i < 6 && !(await page.locator('#minigame [data-mg="start"]').count()); i++) { await page.locator(`.mg [data-sf="brief:${i}"]`).first().click({ timeout: 4000 }); await page.waitForTimeout(150); } }
    await page.waitForSelector('#minigame [data-mg="start"]', { timeout: 15000 });
    const t0 = Date.now();
    await page.click('#minigame [data-mg="start"]');
    await page.waitForFunction(() => window.__mg?.phase === 'play', null, { timeout: 40000, polling: 50 });
    const wait = ((Date.now() - t0) / 1000).toFixed(1);
    const { late, cold } = await page.evaluate(async () => {
      const g = window.__mg.game;
      for (let n = 0; n < 45; n++) {
        for (let k = 0; k < 120 && window.__mg?.phase === 'play'; k++) { g.autopilot?.(); if (typeof g.hull === 'number') g.hull = Math.max(g.hull, 60); g.update(1 / 60); if (g.result?.()) break; }
        if (window.__mg?.phase !== 'play') break;
        await new Promise((r) => requestAnimationFrame(r));
      }
      return { late: window.__mg?.late ?? [], cold: window.__mg?.cold ?? [] };
    });
    if (late.length || cold.length) bad++;
    const names = (l) => l.map((u) => u.split('/').pop().replace(/-[\w-]{8}\.\w+$/, '').slice(0, 60)).join(', ');
    console.log(`${what}: Ladebild ${wait} s, ${late.length ? 'fehlte: ' + names(late) : 'alles da'}${cold.length ? ', nicht entpackt: ' + names(cold) : ''}`);
  } catch (e) { bad++; console.log(`${what}: ${String(e).split('\n')[0]}`); }
  if (errors.length) { bad++; console.log(`${what}: ${errors[0]}`); }
  await ctx.close();
}
await Promise.all([0, 1, 2].map(async () => { for (let w = list.shift(); w; w = list.shift()) await check(w); }));
await browser.close();
process.exit(bad ? 1 : 0);
