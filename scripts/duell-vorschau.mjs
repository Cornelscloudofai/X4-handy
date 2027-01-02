// Bilder vom „Schweren Gefecht“: node scripts/duell-vorschau.mjs <ordner> [--quer] [--stufe 3] [--start 105] [--dpr 2] [--koennen 0.6]
// --nur w1-breitseite,w3-schaden: nur diese Augenblicke (w…: seltenere, nur auf Wunsch). Ein Testspieler (tests/duelBot.ts) spielt das Duell durch; festgehalten werden markante Augenblicke, dazu Bild- und
// --entern: nur das Entern mit der Helmkamera (e1 bis e3). Rechenzeiten. Baut nicht selbst: vorher `npx vite build`.
import { chromium } from 'playwright';
import { mkdirSync, rmSync, readFileSync } from 'node:fs';
import { build } from 'vite';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
import { playSim } from './simNav.mjs';

const out = process.argv[2], arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? Number(process.argv[i + 1]) : d; };
const quer = process.argv.includes('--quer'), only = process.argv.includes('--nur') ? process.argv[process.argv.indexOf('--nur') + 1].split(',') : null;
mkdirSync(out, { recursive: true });
const root = new URL('..', import.meta.url).pathname, tmp = `${out}/_bot`;
await build({ root, configFile: false, logLevel: 'error', build: { outDir: tmp, emptyOutDir: true, minify: false, copyPublicDir: false, assetsInlineLimit: 0, lib: { entry: `${root}tests/duelBot.ts`, name: 'DuelBot', formats: ['iife'], fileName: () => 'bot.js' } } });
const botJs = readFileSync(`${tmp}/bot.js`, 'utf8');
rmSync(tmp, { recursive: true, force: true });
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: quer ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: arg('dpr', 2), hasTouch: true, isMobile: true }); await page.addInitScript(() => { try { localStorage.setItem('x4-sektorbau-duell-film', 'aus'); } catch { /* ohne Speicher */ } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(await distUrl());
await page.waitForTimeout(700);
await page.click('.start-card[data-kind="mining"]');
await page.evaluate(() => { const g = window.__game; g.state.help = { coachOff: true }; g.ui.modal = { type: 'minigames' }; g.refresh(); });
await page.waitForTimeout(300);
await page.evaluate((r) => { Math.random0 = Math.random; const f = Math.floor; Math.floor = (x) => (x > 1e6 && x < 1e9 && !window.__seeded ? ((window.__seeded = 1), r) : f(x)); }, arg('start', 105));
await playSim(page, 'duell', { level: arg('stufe', 3) });
await page.waitForSelector('#minigame [data-mg="start"]');
await page.waitForTimeout(600);
const shot = async (n) => { if (!only || only.includes(n) || n.startsWith('e')) { await page.waitForTimeout(120); await page.screenshot({ path: `${out}/${n}.png` }); } };
await shot('00-start');
await page.evaluate(botJs);
await page.click('#minigame [data-mg="start"]');
await page.evaluate((k) => {
  const g = window.__mg.game; g.auto = window.DuelBot.bot(105, k);
  // das Spiel steht, solange das Skript es nicht weiterrückt
  const up = g.update.bind(g); g.update = () => {}; window.__up = up;
  // Sticks sichtbar halten
  window.__sticks = () => { const i = g.auto(g.sim); g.R = { id: 99, ox: g.home('r')[0], oy: g.home('r')[1], kx: Math.cos(i.aim ?? 0) * (i.charge ? 0.97 : 0.5), ky: Math.sin(i.aim ?? 0) * (i.charge ? 0.97 : 0.5) }; g.L = { id: 98, ox: g.home('l')[0], oy: g.home('l')[1], kx: i.mx * 0.9, ky: i.my * 0.9 }; };
}, arg('koennen', 0.6));
const until = (cond, max = 60) => page.evaluate(({ cond, max }) => { const g = window.__mg.game, f = new Function('s', 'g', `return ${cond}`); let n = 0; while (!f(g.sim, g) && n++ < max * 60 && !g.sim.done) window.__up(1 / 60); window.__sticks(); return n < max * 60 && !g.sim.done; }, { cond, max });
const run = (secs) => page.evaluate((secs) => { for (let i = 0; i < secs * 60; i++) window.__up(1 / 60); window.__sticks(); }, secs);
const list = [
  ['01-anruf', 's.ask'], ['02-laden', "s.mode !== 'anflug' && s.charge > 0.8"], ['03-salve', 's.bolts.filter((b) => b.from === "p").length >= 5 && s.bolts.some((b) => b.life < 1.05)'],
  ['04-speer', "s.act && s.act.kind === 'speer' && s.act.locked"], ['05-breitseite', "s.act && s.act.kind === 'breitseite' && s.act.run > 0.45"], ['06-torpedos', 's.torps.some((q) => q.t > 1.2)'],
  ['07-seite-offen', 's.e.down.some((d) => d >= 0 && d < 0.5)'], ['08-rumpf', 's.e.hull < s.e.hullMax * 0.62 && g.plates.length > 1'], ['09-system', 's.e.sys.some((q) => q.hp <= 0)'],
  ['w1-breitseite', "s.act && s.act.kind === 'breitseite' && s.act.locked"], ['w2-rammen', "s.act && s.act.kind === 'rammen' && s.act.locked"], ['w3-schaden', 's.broken && !s.over'], ['w4-uebergabe', "s.mode === 'ergeben' && s.ask"], ['w5-helmkamera', 's.board && s.board.t > 1.5 && !s.ask'], ['w6-schott', 's.board && s.ask && s.ask.left < 7'],
].filter(([n]) => (only ? only.includes(n) || n === '01-anruf' : !n.startsWith('w')));
if (process.argv.includes('--entern')) {
  // Enterkommando sofort hinüberschicken (Antrieb aus, Schilde unten) und jeden Abschnitt der Helmkamera festhalten
  await until('s.open', 200);
  await page.evaluate(() => { const g = window.__mg.game, s = g.sim; g.auto = () => ({ mx: 0, my: 0, aim: null, charge: false }); s.p.shield.fill(999); for (const q of s.e.sys) if (q.id === 'antrieb') { q.hp = 0; for (const k of q.parts) { k.hp = 0; k.gone = true; } } s.ask = null; s.act = null; for (let i = 1; i <= 5; i++) g.camPic(i); });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const s = window.__mg.game.sim; s.boardGoal = 'generator'; s.dock(s.free[0]); });
  await run(2.5); await shot('e1-hinein'); await until('s.ask && s.ask.left < 7.4', 30); await shot('e2-schott');
  await page.evaluate(() => window.__mg.game.sim.answer(1)); await run(2); await shot('e3-weiter');
  await browser.close(); process.exit(errors.length ? 1 : 0);
}
for (const [n, c] of list) { if (await until(c, 200)) await shot(n); else console.log('nicht erreicht:', n); }
if (await until('s.over', 400)) {
  await run(1.2); await shot('10-untergang'); await run(1.6); await shot('11-bruch'); await run(2.2); await shot('12-truemmer');
  await page.evaluate(() => { const g = window.__mg.game; while (!g.result()) window.__up(1 / 60); g.update = window.__up; });
  await page.waitForTimeout(900); await shot('13-ende');
}
// Rechenzeit fürs Zeichnen (Skriptanteil, Testbrowser) in der Mitte eines Gefechts
if (process.argv.includes('--zeit')) console.log('Zeichnen ms:', await page.evaluate(() => new Promise((ok) => { const g = window.__mg.game, cv = document.querySelector('#minigame canvas.mg-canvas'), ctx = cv.getContext('2d'); const a = []; for (let i = 0; i < 40; i++) { const t = performance.now(); g.draw(ctx, t); a.push(performance.now() - t); } a.sort((x, y) => x - y); ok(a[20].toFixed(2) + ' / ' + a[36].toFixed(2)); })));
console.log(JSON.stringify(await page.evaluate(() => { const g = window.__mg.game; return { ende: g.sim.outcome, zeit: +(g.sim.t - g.sim.openAt).toFixed(0), stats: g.sim.stats }; })), 'errors:', JSON.stringify(errors));
await browser.close();
