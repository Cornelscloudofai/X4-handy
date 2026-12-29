// Bilder von Verband (Dock) und Jagd (Zielwahl, Züge, Ereignis, Schluss): node scripts/verband-vorschau.mjs <ordner> [--quer] [--dpr 2]
// Baut nicht selbst: vorher `npx vite build`.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
const out = process.argv[2], quer = process.argv.includes('--quer'), dpr = process.argv.includes('--dpr') ? Number(process.argv[process.argv.indexOf('--dpr') + 1]) : 2;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: quer ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true });
page.setDefaultTimeout(15000);
const errors = [];
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(await distUrl()); await page.waitForTimeout(700); await page.click('.start-card[data-kind="mining"]'); await page.waitForTimeout(2600);
const modal = async (m) => { await page.evaluate((q) => { const g = window.__game; g.state.help = { coachOff: true }; g.ui.modal = q; g.refresh(); }, m); await page.waitForTimeout(600); };
const shot = async (n) => { await page.screenshot({ path: `${out}/${n}.png` }); };
const tap = async (sel, w = 600) => { await page.click(sel); await page.waitForTimeout(w); };
const put = (k, v) => page.evaluate(([a, b]) => localStorage.setItem(a, JSON.stringify(b)), [k, v]), get = () => page.evaluate(() => JSON.parse(localStorage.getItem('x4-sektorbau-jagd')));
const FLEET = 'x4-sektorbau-duell-verband', HUNT = 'x4-sektorbau-jagd', game = { type: 'mgGame', kind: 'duell', level: 3 }, dock = { ...game, view: 'ship' }, jagd = { ...game, view: 'hunt' };
await modal(dock); await page.locator('.fl-none').scrollIntoViewIfNeeded(); await shot('dock-leer');
await put(FLEET, { ships: [{ id: 'rate', hull: 0.64, xp: 2 }, { id: 'senkblei', hull: 0.31, xp: 0 }], sail: 'rate', captain: 'steuer', debts: ['richtmass'], lost: 1 });
await modal({ type: 'minigames' }); await modal(dock); await page.locator('.fl-cards').evaluate((e) => e.scrollIntoView({ block: 'start' })); await page.waitForTimeout(300); await shot('dock');
await modal(game); await page.locator('.dh-foes').evaluate((e) => e.scrollIntoView({ block: 'end' })); await page.waitForTimeout(300); await shot('gegner');
await modal(jagd); await tap('.sim-start[data-act="jagd-open"]', 900); await shot('ziel');
await tap('[data-act="jagd-ziel"][data-id="nest"]', 700); await shot('ziel-nest');
await tap('[data-act="jagd-ziel"][data-id="senkblei"]', 700); await tap('[data-act="jagd-pick"][data-i="0"]'); await tap('[data-act="jagd-go"]', 900); await shot('halt');
// Lagen von Hand stellen: Zug des Ziels, Anruf, blinder Passagier, verminte Zufahrt, Nest, Ende
const base = await get(), lay = async (n, q) => { await put(HUNT, { ...(await get()), ...q }); await modal(game); await modal({ type: 'duelHunt' }); await page.waitForTimeout(500); await shot(n); };
const cols = JSON.parse(JSON.stringify(base.cols)); cols[1][0].mined = true; cols[1][1].looted = true; cols[1][2].bounty = 3;
await lay('zug', { cols, phase: 'karte', news: { text: `${cols[1][0].name}: Die Zufahrt ist vermint, das war die Senkblei. Ein Schürfer hat es auf Kanal 9 gemeldet, bevor er auflegte.`, from: 'ziel', at: 0 } });
await lay('anruf', { phase: 'ereignis', event: 'anruf' });
await lay('passagier', { phase: 'ereignis', event: 'passagier' });
await lay('minen', { cols, route: [0, 0], phase: 'halt', event: undefined });
await tap('[data-act="jagd-stop"]', 300); await tap('[data-act="jagd-stop"]', 500); await tap('.sim-start[data-act="jagd-open"]', 700); await tap('[data-act="jagd-ziel"][data-id="nest"]', 600);
await lay('nest', { lead: 8, route: [0, 0, 0, 0], phase: 'halt', flags: ['lied'] });
await lay('nest-innen', { beyond: true }); await tap('[data-act="jagd-do"][data-i="1"]', 700); await shot('nest-ende');
// Gefecht: Zange, Doppeltreffer, Kapsel, Frachter
if (process.argv.includes('--kampf')) {
  await put(FLEET, { ships: [{ id: 'richtmass', hull: 0.9, xp: 2 }], sail: 'richtmass', captain: 'steuer', debts: [], lost: 0 });
  await page.evaluate(() => { localStorage.setItem('x4-sektorbau-duell-film', 'aus'); localStorage.setItem('x4-sektorbau-duell-gegner', 'senkblei'); localStorage.setItem('x4-sektorbau-duell-geleit', '19'); });
  await modal({ type: 'minigames' }); await modal(game); await tap('[data-act="mg-play"]', 1200); await tap('#minigame [data-mg="start"]', 300);
  const run = (secs, f = '() => {}') => page.evaluate(([n, q]) => {
    const g = window.__mg.game, s = g.sim; window.__up ??= g.update.bind(g); g.update = () => {}; const each = (0, eval)(q);
    g.auto = () => ({ mx: 0.2, my: -0.4, aim: Math.atan2(s.e.y - s.p.y, s.e.x - s.p.x), charge: s.charge < 1 });
    for (let k = 0; k < n * 60; k++) { if (s.ask) s.answer(0); each(s, k); window.__up(1 / 60); }
  }, [secs, f]);
  await run(9); await run(5, '(s) => { s.p.hull = Math.max(s.p.hull, s.p.hullMax * 0.8); s.ally && (s.ally.s.hull = s.ally.s.hullMax * 0.8); }'); await page.waitForTimeout(200); await shot('gefecht');
  await run(0.4, "(s) => { s.setup.friend = 'Frachter Sulka Tann'; s.friendDue = 0.1; }"); await run(5, '(s) => { s.p.hull = Math.max(s.p.hull, s.p.hullMax * 0.7); }'); await page.waitForTimeout(200); await shot('frachter');
  await run(3.2, '(s, k) => { if (!k && s.ally) s.ally.s.hull = 0; s.p.hull = Math.max(s.p.hull, s.p.hullMax * 0.6); }'); await page.waitForTimeout(200); await shot('kapsel');
}
console.log('errors:', JSON.stringify(errors));
await browser.close();
if (errors.length) process.exit(1);
