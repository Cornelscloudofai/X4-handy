// Die Jagd auf kleinen und großen Handys: Jede Karte zeigt ihren ganzen Inhalt, jede Auswahl ist durch Scrollen erreichbar
// und bleibt es (die Oberfläche zeichnet dreimal je Sekunde neu).   node scripts/jagd-shot.mjs <ordner>
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
const out = process.argv[2] ?? '.', browser = await chromium.launch(launchOpts()), url = await distUrl(process.env.DIST), errors = [];
await Promise.all([[412, 758], [360, 600], [844, 390]].map(async ([w, h]) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), page = await ctx.newPage(), fail = (m) => errors.push(`${w}×${h}: ${m}`);
  page.setDefaultTimeout(12000); page.on('pageerror', (e) => fail(String(e)));
  await page.goto(url); await page.waitForTimeout(600); await page.evaluate(() => document.querySelector('.start-card[data-kind="trading"]').click()); await page.waitForTimeout(1000);
  await page.evaluate(() => { const g = window.__game; g.state.help = { coachOff: true, userOff: true, seen: [] }; g.ui.modal = { type: 'mgGame', kind: 'duell', level: 5, view: 'hunt' }; g.refresh(); }); await page.waitForTimeout(600);
  await page.evaluate(() => document.querySelector('[data-act="jagd-open"]').click()); await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('[data-act="jagd-ziel"][data-id="nest"]').click()); await page.waitForTimeout(500);
  const base = await page.evaluate(() => localStorage.getItem('x4-sektorbau-jagd'));
  for (const [name, set] of [['wahl', {}], ['ereignis', { route: [0, 1], phase: 'ereignis', event: 'passagier', hours: 7, lead: 6 }], ['vermint', { route: [0, 1], phase: 'halt', hours: 7, lead: 6, mined: true }]]) {
    await page.evaluate(({ base, set }) => { const n = { ...JSON.parse(base), ...set }; if (set.mined) n.cols[1][1].mined = true; localStorage.setItem('x4-sektorbau-jagd', JSON.stringify(n)); window.__game.refresh(); }, { base, set });
    await page.waitForTimeout(700); await page.screenshot({ path: `${out}/jagd-${w}-${name}.png` });
    const cut = await page.evaluate(() => [...document.querySelectorAll('.jd-right > *')].filter((c) => c.scrollHeight > c.clientHeight + 2).map((c) => `${c.className} ${c.clientHeight} von ${c.scrollHeight}`)); if (cut.length) fail(`${name}: abgeschnitten: ${cut.join('; ')}`);
    await page.evaluate(() => { const r = document.querySelector('.jd-right'); r.scrollTop = r.scrollHeight; }); await page.waitForTimeout(900);
    const last = await page.evaluate(() => { const r = document.querySelector('.jd-right'), b = [...r.querySelectorAll('button')].pop(); if (!b) return 'keine Taste'; const q = b.getBoundingClientRect(); return q.bottom <= innerHeight && q.top >= 0 && document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2)?.closest('button') === b ? '' : `letzte Taste „${b.textContent.trim().slice(0, 30)}“ bei ${Math.round(q.top)}–${Math.round(q.bottom)} von ${innerHeight}`; });
    if (last) fail(`${name}: ${last}`); await page.screenshot({ path: `${out}/jagd-${w}-${name}-unten.png` });
  }
  await ctx.close();
}));
await browser.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('Jagd: alle Karten vollständig, jede Auswahl erreichbar'); process.exit(0);
