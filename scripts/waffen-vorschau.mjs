// Waffen der Gegner im Einsatz, je Gegner Breitseite und Bugwaffe nah am Schiff: node scripts/waffen-vorschau.mjs <ordner> [gegner …] [--dpr 2]
// Baut nicht selbst: vorher `npx vite build`.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
const args = process.argv.slice(3), dpr = args.includes('--dpr') ? Number(args[args.indexOf('--dpr') + 1]) : 2, foes = args.filter((a) => /^[a-z]+$/.test(a)), out = process.argv[2];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOpts()), errors = [], url = await distUrl();
const one = async (foe) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true }); page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript((f) => { localStorage.setItem('x4-sektorbau-duell-film', 'aus'); localStorage.setItem('x4-sektorbau-duell-gegner', f); localStorage.setItem('x4-sektorbau-duell-geleit', f === 'rate' ? '9' : '0'); }, foe);
  await page.goto(url); await page.waitForTimeout(700); await page.click('.start-card[data-kind="mining"]'); await page.waitForTimeout(2400);
  await page.evaluate(() => { const g = window.__game; g.state.help = { coachOff: true }; g.ui.modal = { type: 'mgGame', kind: 'duell', level: 3 }; g.refresh(); }); await page.waitForTimeout(600);
  await page.click('[data-act="mg-play"]'); await page.waitForTimeout(1000); await page.click('#minigame [data-mg="start"]'); await page.waitForTimeout(300);
  const go = (kind, side, warn, secs) => page.evaluate(([k, sd, w, n]) => {
    const g = window.__mg.game, s = g.sim; window.__up ??= g.update.bind(g); g.update = () => {}; g.auto = () => ({ mx: 0, my: 0, aim: Math.atan2(s.e.y - s.p.y, s.e.x - s.p.x), charge: false });
    for (let i = 0; i < 3600 && !s.open; i++) { if (s.ask) s.answer(0); window.__up(1 / 60); }
    s.cover = []; s.veils = []; s.torps = []; s.bolts = []; s.ask = null; s.p.hull = s.p.hullMax; s.p.x = 0; s.p.y = 330; s.p.vx = s.p.vy = 0; s.p.ang = -1.57; s.e.x = 20; s.e.y = -40; s.e.vx = s.e.vy = s.e.spin = 0; s.e.shield = s.e.shield.map(() => s.e.shMax); for (const q of s.e.sys) { q.hp = q.max; q.off = 0; } s.e.ang = sd ? 0 : 1.5; s.mode = 'lauern'; s.pause = 99;
    for (let i = 0; i < 50; i++) { s.mode = 'lauern'; s.pause = 99; s.e.ang = sd ? 0 : 1.5; window.__up(1 / 60); }
    if (k) { s.begin(k, 1.57, sd, 1); const a = s.act; for (let i = 0; i < 600 && s.act === a && (w ? a.t < a.dur * w : a.run < n); i++) window.__up(1 / 60); }
  }, [kind, side, warn, secs]);
  const shot = async (n) => { await page.waitForTimeout(250); await page.screenshot({ path: `${out}/${foe}-${n}.png` }); };
  if (foe !== 'khaak') { await go('breitseite', 1, 0.8, 0); await shot('warnung'); await go('breitseite', 1, 0, 0.3); await shot('breitseite'); }
  await go(foe === 'khaak' ? 'strahl' : 'speer', 0, 0, foe === 'senkblei' ? 0.6 : 0.36); await shot('bug');
  if (foe === 'senkblei') { await go('walze', 1, 0, 1); await shot('walze'); }
  await page.close();
};
const L = foes.length ? foes : ['richtmass', 'rate', 'xenon', 'senkblei', 'khaak'];
for (let i = 0; i < L.length; i += 2) await Promise.all(L.slice(i, i + 2).map(one));
console.log('errors:', JSON.stringify(errors)); await browser.close(); if (errors.length) process.exit(1);
