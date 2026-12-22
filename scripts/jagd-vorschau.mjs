// Bilder von Gefechtshangar, Jagd und Störrakete: node scripts/jagd-vorschau.mjs <ordner> [--quer] [--dpr 2]
// Baut nicht selbst: vorher `npx vite build`.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
const out = process.argv[2], quer = process.argv.includes('--quer'), dpr = process.argv.includes('--dpr') ? Number(process.argv[process.argv.indexOf('--dpr') + 1]) : 2;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: quer ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(await distUrl()); await page.waitForTimeout(700); await page.click('text=Loslegen'); await page.waitForTimeout(2600);
const modal = async (m) => { await page.evaluate((q) => { const g = window.__game; g.state.help = { coachOff: true }; g.ui.modal = q; g.refresh(); }, m); await page.waitForTimeout(700); };
const shot = async (n) => { await page.screenshot({ path: `${out}/${n}.png` }); };
const tap = async (sel, w = 500) => { await page.click(sel); await page.waitForTimeout(w); };
await page.evaluate(() => localStorage.setItem('x4-sektorbau-duell-waffen', JSON.stringify({ guns: ['puls', 'plasma', 'boson'], tur: ['hetzer', 'strahl'], shield: 'schwer', missile: 'stoer' })));
await modal({ type: 'mgGame', kind: 'duell', level: 3 }); await shot('1-spielseite');
await modal({ type: 'duelHangar', level: 3 }); await page.waitForTimeout(900); await shot('2-hangar');
await tap('[data-act="duel-slot"][data-slot="g1"]', 900); await shot('3-hangar-waffe');
await modal({ type: 'mgGame', kind: 'duell', level: 3 }); await tap('[data-act="jagd-open"]', 900); await shot('4-karte');
// zum Zoll der Letzten Rate
const i = await page.evaluate(() => JSON.parse(localStorage.getItem('x4-sektorbau-jagd')).cols[0].findIndex((q) => q.kind === 'rate'));
await tap(`[data-act="jagd-pick"][data-i="${i}"]`); await shot('5-kurs'); await tap('[data-act="jagd-go"]', 800); await shot('6-halt');
await tap('[data-act="jagd-fight"]', 1200); await page.waitForSelector('#minigame [data-mg="start"]'); await tap('#minigame [data-mg="start"]', 300);
// Gefecht vorspulen: sie will springen, die Störrakete hält sie fest
await page.evaluate(() => {
  const g = window.__mg.game, s = g.sim, up = g.update.bind(g); g.update = () => {}; window.__up = up;
  g.auto = () => ({ mx: 0.1, my: -0.3, aim: Math.atan2(s.e.y - s.p.y, s.e.x - s.p.x), charge: false });
  for (let k = 0; k < 60 * 4; k++) up(1 / 60);
  s.answer(0); s.open = true; s.cover = []; s.p.x = -60; s.p.y = 260; s.e.x = 40; s.e.y = -120; s.e.ang = -0.9; s.mode = 'lauern'; s.e.hull = s.e.hullMax * 0.45;
  for (let k = 0; k < 60 * 3.5; k++) up(1 / 60);
});
await page.waitForTimeout(150); await shot('7-flucht');
await page.evaluate(() => { const g = window.__mg.game, s = g.sim; if (s.ask) s.answer(1); s.p.ang = Math.atan2(s.e.y - s.p.y, s.e.x - s.p.x); s.launch('missile'); let k = 0; while (s.stats.caught < 1 && k++ < 240) window.__up(1 / 60); for (let j = 0; j < 9; j++) window.__up(1 / 60); });
await page.waitForTimeout(150); await shot('8-stoerrakete');
// Ausgang: gewonnen, Folge der Etappe
await page.evaluate(() => { const g = window.__mg.game, s = g.sim; s.mode = 'lauern'; s.e.hull = 1; s.hurt(s.e, s.e.x, s.e.y, 9999, 'rammen'); for (let k = 0; k < 900 && !g.result(); k++) window.__up(1 / 60); g.update = window.__up; });
await page.waitForSelector('#minigame .mg-card.end', { timeout: 8000 }); await page.waitForTimeout(500); await tap('#minigame [data-mg="quit"]', 900); await shot('9-folge');
console.log('Jagd:', await page.evaluate(() => { const h = JSON.parse(localStorage.getItem('x4-sektorbau-jagd')); return `${h.phase} ${h.gains.join(', ')}`; }), 'errors:', JSON.stringify(errors));
await browser.close();
if (errors.length) process.exit(1);
