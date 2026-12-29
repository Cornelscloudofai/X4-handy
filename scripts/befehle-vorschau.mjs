// Bilder der gezeichneten Befehle im Schweren Gefecht: node scripts/befehle-vorschau.mjs <ordner> [--quer] [--dpr 2]
// Baut nicht selbst: vorher `npx vite build`.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
const out = process.argv[2], quer = process.argv.includes('--quer'), dpr = process.argv.includes('--dpr') ? Number(process.argv[process.argv.indexOf('--dpr') + 1]) : 2;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: quer ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true }); page.setDefaultTimeout(15000);
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => { localStorage.setItem('x4-sektorbau-duell-film', 'aus'); localStorage.setItem('x4-sektorbau-duell-gegner', 'senkblei'); localStorage.setItem('x4-sektorbau-duell-geleit', '2'); localStorage.setItem('x4-sektorbau-duell-verband', JSON.stringify({ ships: [{ id: 'richtmass', hull: 0.9, xp: 2 }], sail: 'richtmass', captain: 'steuer', debts: [], lost: 0 })); });
await page.goto(await distUrl()); await page.waitForTimeout(700); await page.click('.start-card[data-kind="mining"]'); await page.waitForTimeout(2400);
await page.evaluate(() => { const g = window.__game; g.state.help = { coachOff: true }; g.ui.modal = { type: 'mgGame', kind: 'duell', level: 3 }; g.refresh(); }); await page.waitForTimeout(600);
await page.click('[data-act="mg-play"]'); await page.waitForTimeout(1000); await page.click('#minigame [data-mg="start"]'); await page.waitForTimeout(300);
/** Gefecht anhalten und von Hand weiterschalten; die Schiffe stehen für jedes Bild gleich */
const lage = (js, secs = 0.1) => page.evaluate(([code, n]) => {
  const g = window.__mg.game, s = g.sim; window.__up ??= g.update.bind(g); g.update = () => {};
  g.auto ??= () => ({ mx: 0, my: 0, aim: Math.atan2(s.e.y - s.p.y, s.e.x - s.p.x), charge: false });
  if (!window.__da) { for (let k = 0; k < 3600 && !s.open; k++) { if (s.ask) s.answer(0); window.__up(1 / 60); } window.__da = 1; for (let k = 0; k < 500; k++) { s.p.hull = s.p.hullMax; window.__up(1 / 60); } }
  const stroke = (id, p, up) => { const q = p.map(([x, y]) => g.toScreen(x, y)); g.pend = null; g.pointerDown(id, ...q[0]); if (g.pend || !g.cmd) { g.cmd ??= { t: 1, full: true, strokes: [], wait: 0 }; g.pend = null; g.addStroke(id, ...q[0]); } for (let i = 1; i < q.length; i++) for (let k = 1; k <= 10; k++) g.pointerMove(id, q[i - 1][0] + ((q[i][0] - q[i - 1][0]) * k) / 10, q[i - 1][1] + ((q[i][1] - q[i - 1][1]) * k) / 10); if (up) g.pointerUp(id); };
  g.closeCmd(); s.radio = null; g.radio = null; if (!s.wreck) s.p.hull = s.p.hullMax; if (s.ask) s.answer(s.ask.opts.length - 1);
  (0, eval)(`(g, s, stroke, p, e, a) => {${code}}`)(g, s, stroke, s.p, s.e, s.ally?.s);
  for (let k = 0; k < n * 60; k++) { if (!s.wreck) s.p.hull = s.p.hullMax; if (s.ally) s.ally.s.hull = s.ally.s.hullMax * 0.85; window.__up(1 / 60); }
}, [js, secs]);
const shot = async (n) => { await page.evaluate(() => { const c = window.__mg.game.cmd; if (c) c.t = 1; }); await page.waitForTimeout(250); await page.screenshot({ path: `${out}/${n}.png` }); };
await lage('g.openCmd(true)', 1.4); await shot('merkzettel');
await lage('g.openCmd(true); stroke(5, [[a.x, a.y], [e.x - 250, e.y + 40], [e.x - 210, e.y - 170]], false)', 0.05); await shot('bahn');
await lage('g.openCmd(true); stroke(5, [[a.x, a.y], [e.x - 260, e.y + 40], [e.x - 210, e.y - 150]], true); stroke(6, [[p.x + 10, p.y - 40], [e.x + 230, e.y + 60], [e.x + 200, e.y - 150]], false)', 0.05); await shot('zange');
await lage('g.openCmd(true); stroke(5, [[a.x - 20, a.y], [(a.x + e.x) / 2 - 90, (a.y + e.y) / 2], [e.x, e.y]], false)', 0.05); await shot('ramme');
await lage('s.command({ kind: "ramme", note: "" }); s.ally.stunt = 0;', 0.6); for (let i = 0; i < 24 && !(await page.evaluate(() => window.__mg.game.sim.stats.rams)); i++) await lage('', 0.4); await lage('', 0.08); await shot('ramme-treffer');
await lage('s.command({ kind: "system", sys: "antrieb", note: "Antrieb" }); s.command({ kind: "bogen", dir: 1, note: "" }); s.setAllyOrder("flanke")', 3.2); await shot('umkreisen');
// Brückenwechsel: Linie hinüber, auf der Prise, eigenes Schiff aufgegeben
await lage('s.helm = null; s.bridgeCd = 0; s.setAllyOrder("ziel"); a.x = p.x - 130; a.y = p.y; g.openCmd(true); stroke(5, [[p.x, p.y], [a.x + 40, a.y + 30], [a.x, a.y]], false)', 0.05); await shot('bruecke-strich');
await lage('s.bridgeCd = 0; s.switchBridge()', 0.45); await shot('bruecke'); await lage('g.auto = () => ({ mx: 0, my: -0.3, aim: Math.atan2(s.e.y - s.flag.y, s.e.x - s.flag.x), charge: s.charge < 1 })', 4.4); await shot('bruecke-salve');
await lage('s.p.shield = [0, 0, 0, 0]; s.kill(s.p)', 0.55); await shot('aufgegeben'); await lage('', 5); await shot('weiter');
console.log('errors:', JSON.stringify(errors)); await browser.close(); if (errors.length) process.exit(1);
