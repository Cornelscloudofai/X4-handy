// Schweres Gefecht, die eigenen Schiffe und Explosionen je Fraktion: node scripts/schiffe-vorschau.mjs <ordner> [--dpr 2] [--quer]
// hangar-<schiff>, kampf-<schiff>-<gegner> (Fähigkeit läuft, alle Schiffe im selben Maßstab), knall-<gegner>. --nur kampf nimmt nur diesen Teil. Vorher `npx vite build`.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
import { playSim } from './simNav.mjs';
const out = process.argv[2], dpr = process.argv.includes('--dpr') ? Number(process.argv[process.argv.indexOf('--dpr') + 1]) : 2, quer = process.argv.includes('--quer');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOpts()), errors = [], url = await distUrl();
const open = async () => { const page = await browser.newPage({ viewport: quer ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: dpr, hasTouch: true, isMobile: true }); await page.addInitScript(() => { try { localStorage.setItem('x4-sektorbau-duell-film', 'aus'); } catch { /* ohne Speicher */ } }); page.on('pageerror', (e) => errors.push(e.message)); await page.goto(url); await page.waitForTimeout(700); await page.click('.start-card[data-kind="mining"]'); await page.waitForTimeout(2600); await page.evaluate(() => { window.__game.state.help = { coachOff: true }; }); return page; };
const start = async (page, ship, foe, wing = 0) => {
  await page.evaluate(([s, f, w]) => { localStorage.setItem('x4-sektorbau-duell-geleit', String(w)); localStorage.setItem('x4-sektorbau-duell-schiff', s); localStorage.setItem('x4-sektorbau-duell-gegner', f); localStorage.setItem('x4-sektorbau-duell-lage', 'offen'); const g = window.__game; g.ui.modal = null; g.refresh(); }, [ship, foe, wing]);
  await playSim(page, 'duell', { level: 3 }); await page.waitForSelector('#minigame [data-mg="start"]'); await page.waitForTimeout(700); await page.click('#minigame [data-mg="start"]');
  await page.evaluate(() => { const g = window.__mg.game, s = g.sim, up = g.update.bind(g); g.update = () => {}; window.__up = up; g.auto = () => ({ mx: 0.2, my: -0.4, aim: Math.atan2(s.e.y - s.p.y, s.e.x - s.p.x), charge: s.reload <= 0 && s.charge < 1 }); s.think = () => {}; for (let k = 0; k < 90; k++) up(1 / 60); s.ask = null; s.open = true; s.mode = 'lauern'; s.cover = []; g.radio = null; s.p.x = 0; s.p.y = 0; s.p.vx = s.p.vy = 0; s.p.ang = -Math.PI / 2; s.e.x = 20; s.e.y = -150 - s.p.hl - s.e.hl * 0.6; s.wings.forEach((w, i) => { w.x = -110 + i * 70; w.y = -90 - s.p.hl - (i % 2) * 50; w.ang = Math.PI / 2; w.hp = w.max = 1e5; }); s.e.vx = s.e.vy = 0; s.e.ang = 0.6; g.camInit = false; });
};
const jobs = [
  async (page) => { for (const id of ['mamba', 'dragon', 'cobra', 'sturmfregatte']) { await page.evaluate((s) => { localStorage.setItem('x4-sektorbau-duell-schiff', s); const g = window.__game; g.ui.modal = { type: 'duelHangar', level: 3 }; g.refresh(); }, id); await page.waitForTimeout(1300); await page.screenshot({ path: `${out}/hangar-${id}.png` }); } },
  async (page) => { for (const [id, foe, wing] of [['mamba', 'richtmass', 2], ['dragon', 'richtmass', 2], ['cobra', 'rate', 4], ['sturmfregatte', 'richtmass', 4], ['sturmfregatte', 'senkblei', 2], ['mamba', 'senkblei', 0]]) { await start(page, id, foe, wing); await page.evaluate(() => { const s = window.__mg.game.sim; for (let k = 0; k < 60; k++) window.__up(1 / 60); s.special(); let n = 0; while (s.stats.salvos < 2 && n++ < 400) window.__up(1 / 60); for (let k = 0; k < 16; k++) window.__up(1 / 60); }); await page.waitForTimeout(700); await page.screenshot({ path: `${out}/kampf-${id}-${foe}.png` }); await page.reload(); await page.waitForTimeout(1200); } },
  async (page) => { for (const f of ['richtmass', 'rate', 'xenon', 'senkblei']) { await start(page, 'dragon', f); await page.evaluate(() => { const g = window.__mg.game, s = g.sim; for (let k = 0; k < 30; k++) window.__up(1 / 60); s.hurt(s.e, s.e.x, s.e.y, 99999, 'rammen'); s.e.hull = 0; if (!s.over) s.kill(s.e); let n = 0; while (!g.broke.e && n++ < 600) window.__up(1 / 60); for (let k = 0; k < 9; k++) window.__up(1 / 60); }); await page.waitForTimeout(700); await page.screenshot({ path: `${out}/knall-${f}.png` }); await page.reload(); await page.waitForTimeout(1200); } },
  // Feuerwalze der Senkblei, Kampfgruppen, Notlagen
  async (page) => { for (const [name, id, foe, wing] of [['walze', 'sturmfregatte', 'senkblei', 0], ['einschlag', 'cobra', 'senkblei', 0], ['gruppe-senkblei', 'sturmfregatte', 'senkblei', 9], ['gruppe-rate', 'dragon', 'rate', 9], ['feuer', 'dragon', 'richtmass', 0], ['reaktor', 'mamba', 'richtmass', 0], ['khaak-strahl', 'dragon', 'khaak', 0], ['khaak-schere', 'mamba', 'khaak', 9], ['khaak-sprung', 'cobra', 'khaak', 0], ['reisszahn', 'sturmfregatte', 'richtmass', 0]].filter((q) => !process.argv.includes('--bild') || process.argv.slice(process.argv.indexOf('--bild') + 1).includes(q[0]))) {
    await start(page, id, foe, wing);
    await page.evaluate((n) => { const g = window.__mg.game, s = g.sim, up = window.__up, go = (k) => { for (let i = 0; i < k; i++) up(1 / 60); };
      if (n === 'walze' || n === 'einschlag') { delete s.think; s.begin('walze', 0, 1, 1); s.batT = 0; go(n === 'walze' ? 96 : 176); }
      else if (n.startsWith('gruppe')) { s.wings.forEach((w, i) => { if (w.W.kind === 'boot') { w.x = s.p.x + 190 + s.p.hw; w.y = s.p.y - 160; w.ang = -2; w.cd = 0.8; } }); delete s.think; go(100); }
      else if (n === 'khaak-strahl' || n === 'khaak-schere') { delete s.think; s.e.ang = Math.PI / 2; s.blinkCd = 99; s.begin(n.slice(6), Math.PI / 2, 0, 0.6); g.auto = () => ({ mx: 0, my: 0, aim: null, charge: false }); go(n === 'khaak-strahl' ? 78 : 88); }
      else if (n === 'khaak-sprung') { delete s.think; s.e.shield[1] = 0; s.e.shT[1] = 0; s.pause = 9; s.blinkCd = 0; go(48); }
      else if (n === 'reisszahn') { s.e.y = s.p.y - 520; let k = 0; while (!s.bolts.some((b) => b.gun === 'reisszahn') && k++ < 400) go(1); go(13); }
      else { s.due = { id: n, u: 0, v: 0.2 }; s.hadCrisis = true; go(n === 'feuer' ? 20 : 3); if (n === 'reaktor') { s.answer(1); go(6); } }
    }, name); await page.waitForTimeout(600); await page.screenshot({ path: `${out}/${name}.png` }); await page.reload(); await page.waitForTimeout(1100); } },
];
// zwei Seiten gleichzeitig
const lane = async (list) => { for (const j of list) { const page = await open(); await j(page); await page.close(); } };
const nur = process.argv.includes('--nur') ? process.argv[process.argv.indexOf('--nur') + 1] : '';
await Promise.all(nur ? [lane([jobs[['hangar', 'kampf', 'knall', 'lage'].indexOf(nur)]])] : [lane([jobs[0], jobs[2]]), lane([jobs[1], jobs[3]])]);
console.log('errors:', JSON.stringify(errors)); await browser.close();
