// Schweres Gefecht, die eigenen Schiffe und Explosionen je Fraktion: node scripts/schiffe-vorschau.mjs <ordner> [--dpr 2] [--quer]
// hangar-<schiff>, kampf-<schiff> (Fähigkeit läuft), knall-<gegner>. Vorher `npx vite build`.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
import { playSim } from './simNav.mjs';
const out = process.argv[2], dpr = process.argv.includes('--dpr') ? Number(process.argv[process.argv.indexOf('--dpr') + 1]) : 2, quer = process.argv.includes('--quer');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOpts()), errors = [], url = await distUrl();
const open = async () => { const page = await browser.newPage({ viewport: quer ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true }); page.on('pageerror', (e) => errors.push(e.message)); await page.goto(url); await page.waitForTimeout(700); await page.click('text=Loslegen'); await page.waitForTimeout(2600); await page.evaluate(() => { window.__game.state.help = { coachOff: true }; }); return page; };
const start = async (page, ship, foe) => {
  await page.evaluate(([s, f]) => { localStorage.setItem('x4-sektorbau-duell-schiff', s); localStorage.setItem('x4-sektorbau-duell-gegner', f); localStorage.setItem('x4-sektorbau-duell-lage', 'offen'); const g = window.__game; g.ui.modal = null; g.refresh(); }, [ship, foe]);
  await playSim(page, 'duell', { level: 3 }); await page.waitForSelector('#minigame [data-mg="start"]'); await page.waitForTimeout(700); await page.click('#minigame [data-mg="start"]');
  await page.evaluate(() => { const g = window.__mg.game, s = g.sim, up = g.update.bind(g); g.update = () => {}; window.__up = up; g.auto = () => ({ mx: 0.2, my: -0.4, aim: Math.atan2(s.e.y - s.p.y, s.e.x - s.p.x), charge: s.reload <= 0 && s.charge < 1 }); s.think = () => {}; for (let k = 0; k < 90; k++) up(1 / 60); s.ask = null; s.open = true; s.mode = 'lauern'; s.cover = []; g.radio = null; s.p.x = 0; s.p.y = 0; s.p.vx = s.p.vy = 0; s.p.ang = -Math.PI / 2; s.e.x = 20; s.e.y = -330 - Math.max(0, s.p.size - 200) * 0.5; s.e.vx = s.e.vy = 0; s.e.ang = 0.6; g.camInit = false; });
};
const jobs = [
  async (page) => { for (const id of ['mamba', 'dragon', 'cobra', 'sturmfregatte']) { await page.evaluate((s) => { localStorage.setItem('x4-sektorbau-duell-schiff', s); const g = window.__game; g.ui.modal = { type: 'duelHangar', level: 3 }; g.refresh(); }, id); await page.waitForTimeout(1300); await page.screenshot({ path: `${out}/hangar-${id}.png` }); } },
  async (page) => { for (const id of ['mamba', 'dragon', 'cobra', 'sturmfregatte']) { await start(page, id, 'richtmass'); await page.evaluate(() => { const s = window.__mg.game.sim; for (let k = 0; k < 60; k++) window.__up(1 / 60); s.special(); let n = 0; while (s.stats.salvos < 2 && n++ < 400) window.__up(1 / 60); for (let k = 0; k < 16; k++) window.__up(1 / 60); }); await page.waitForTimeout(700); await page.screenshot({ path: `${out}/kampf-${id}.png` }); await page.reload(); await page.waitForTimeout(1200); } },
  async (page) => { for (const f of ['richtmass', 'rate', 'xenon']) { await start(page, 'dragon', f); await page.evaluate(() => { const g = window.__mg.game, s = g.sim; for (let k = 0; k < 30; k++) window.__up(1 / 60); s.hurt(s.e, s.e.x, s.e.y, 99999, 'rammen'); s.e.hull = 0; if (!s.over) s.kill(s.e); let n = 0; while (!g.broke.e && n++ < 600) window.__up(1 / 60); for (let k = 0; k < 9; k++) window.__up(1 / 60); }); await page.waitForTimeout(700); await page.screenshot({ path: `${out}/knall-${f}.png` }); await page.reload(); await page.waitForTimeout(1200); } },
];
// zwei Seiten gleichzeitig
const lane = async (list) => { for (const j of list) { const page = await open(); await j(page); await page.close(); } };
await Promise.all([lane([jobs[0], jobs[2]]), lane([jobs[1]])]);
console.log('errors:', JSON.stringify(errors)); await browser.close();
