// Türme im Schweren Gefecht: node scripts/turm-vorschau.mjs <ordner> [--quer] [--dpr 2] [--nur flak,hetzer]
// Je Turmart eine Torpedosalve im Anflug (abwehr-…) und Feuer auf die Richtmaß (schiff-…). Vorher `npx vite build`.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
import { playSim } from './simNav.mjs';
const out = process.argv[2], arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; }, quer = process.argv.includes('--quer');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: quer ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: Number(arg('dpr', 2)), hasTouch: true, isMobile: true });
await page.addInitScript(() => { try { localStorage.setItem('x4-sektorbau-duell-film', 'aus'); } catch { /* ohne Speicher */ } });
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto(await distUrl()); await page.waitForTimeout(700); await page.click('.start-card[data-kind="mining"]'); await page.waitForTimeout(400);
for (const id of arg('nur', 'flak,hetzer,neutron,plasma').split(',')) {
  await page.evaluate((t) => { localStorage.setItem('x4-sektorbau-duell-waffen', JSON.stringify({ guns: ['puls', 'bolzen', 'stoerblitz'], tur: [t, t], shield: 'leicht', missile: 'lenk' })); localStorage.setItem('x4-sektorbau-duell-lage', 'offen'); localStorage.setItem('x4-sektorbau-duell-gegner', 'richtmass'); const g = window.__game; g.state.help = { coachOff: true }; g.ui.modal = null; g.refresh(); }, id);
  await playSim(page, 'duell', { level: 5 }); await page.waitForSelector('#minigame [data-mg="start"]'); await page.waitForTimeout(700); await page.click('#minigame [data-mg="start"]');
  await page.evaluate(() => {
    const g = window.__mg.game, s = g.sim, up = g.update.bind(g); g.update = () => {}; window.__up = up; g.auto = () => ({ mx: 0, my: 0, aim: Math.atan2(s.e.y - s.p.y, s.e.x - s.p.x), charge: false });
    s.think = () => {}; for (let k = 0; k < 90; k++) up(1 / 60);
    s.ask = null; s.open = true; s.cover = []; s.mode = 'lauern'; g.radio = null; s.p.x = 0; s.p.y = 0; s.p.vx = s.p.vy = 0; s.p.ang = -Math.PI / 2; s.e.x = 20; s.e.y = -380; s.e.vx = s.e.vy = 0; s.e.ang = 0.5; g.camInit = false; s.e.shield = [0, 0, 0, 0];
    for (let k = 0; k < 100; k++) up(1 / 60);
    // mitten in einem Feuerstoß anhalten
    for (let k = 0; k < 240 && !(s.tur[0].left && s.bolts.length > 2); k++) up(1 / 60); for (let k = 0; k < 5; k++) up(1 / 60);
  });
  await page.waitForTimeout(500); await page.screenshot({ path: `${out}/schiff-${id}.png` });
  await page.evaluate(() => { const g = window.__mg.game, s = g.sim; s.e.x = 60; s.e.y = -470; for (const q of s.tur) { q.left = 0; q.cd = 0.1; } for (let i = 0; i < 5; i++) s.torps.push({ x: -170 + i * 85, y: -430 - (i % 2) * 60, ang: Math.PI / 2, v: 130, hp: 100, t: 0.3 }); let k = 0; while (s.torps.length > 4 && k++ < 200) window.__up(1 / 60); for (let j = 0; j < 4; j++) window.__up(1 / 60); });
  await page.waitForTimeout(500); await page.screenshot({ path: `${out}/abwehr-${id}.png` });
  await page.reload(); await page.waitForTimeout(1200);
}
console.log('errors:', JSON.stringify(errors)); await browser.close();
