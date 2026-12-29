// Vorspann und Funkbilder des Schweren Gefechts: node scripts/film-vorschau.mjs <ordner> [--dpr 2] [--quer] [--ship dragon] [--foe richtmass] [--geleit 9]
// Bilder f-<Zeit in Zehntelsekunden>, dazu funk-e, funk-crew, frage, sturz (Zeitlupe). Vorher `npx vite build`.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
import { playSim } from './simNav.mjs';
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const out = process.argv[2], quer = process.argv.includes('--quer'); mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOpts()), errors = [];
const page = await browser.newPage({ viewport: quer ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: Number(arg('dpr', 2)), hasTouch: true, isMobile: true });
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(await distUrl()); await page.waitForTimeout(700); await page.click('.start-card[data-kind="mining"]'); await page.waitForTimeout(2600);
await page.evaluate(([s, f, w]) => { localStorage.setItem('x4-sektorbau-duell-schiff', s); localStorage.setItem('x4-sektorbau-duell-gegner', f); localStorage.setItem('x4-sektorbau-duell-geleit', w); localStorage.setItem('x4-sektorbau-duell-lage', 'offen'); window.__game.state.help = { coachOff: true }; }, [arg('ship', 'dragon'), arg('foe', 'richtmass'), arg('geleit', '0')]);
await playSim(page, 'duell', { level: 3 }); await page.waitForSelector('#minigame [data-mg="start"]'); await page.waitForTimeout(900);
await page.evaluate(() => { const g = window.__mg.game; window.__up = g.update.bind(g); g.update = () => {}; }); await page.click('#minigame [data-mg="start"]'); await page.waitForTimeout(300);
const go = (n) => page.evaluate((k) => { for (let i = 0; i < k; i++) window.__up(1 / 60); }, n), shot = async (n) => { await page.waitForTimeout(500); await page.screenshot({ path: `${out}/${n}.png` }); };
let t = 0; for (const q of [12, 24, 35, 52, 71]) { await go((q - t) * 6); t = q; await shot(`f-${q}`); }
await go(60 * 4); await shot('funk-e');
await page.evaluate(() => { const g = window.__mg.game, s = g.sim; if (s.ask) s.answer(0); s.think = () => {}; s.open = true; s.mode = 'lauern'; s.cover = []; s.p.x = 0; s.p.y = 330; s.e.x = 20; s.e.y = -60; s.e.ang = 0.5; s.p.vx = s.p.vy = s.e.vx = s.e.vy = 0; g.radio = null; g.camInit = false; s.crew('Steuerbordturm weg. Rechts fängt uns keiner mehr Torpedos ab.'); });
await go(30); await shot('funk-crew');
await page.evaluate(() => { const s = window.__mg.game.sim; s.due = { id: 'feuer', u: 0, v: 0.2 }; s.hadCrisis = true; }); await go(8); await shot('frage');
await page.evaluate(() => { const g = window.__mg.game, s = g.sim; s.answer(0); g.radio = null; s.hurt(s.e, s.e.x, s.e.y, 99999, 'rammen'); s.e.hull = 0; if (!s.over) s.kill(s.e); }); await go(150); await shot('sturz');
console.log('errors:', JSON.stringify(errors)); await browser.close();
