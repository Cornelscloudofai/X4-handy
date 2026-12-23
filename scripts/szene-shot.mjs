// Erster Auftritt der Hegemonie: Szenen laufen im echten Spiel an, Kamerafahrt, Bauzeichnung, Wahl mit Folgen.
//   node scripts/szene-shot.mjs <ordner> [--quer] [--alle]    (--alle: jeder Schritt als Bild)
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
const args = process.argv.slice(2), out = args[0] ?? '.', quer = args.includes('--quer'), alle = args.includes('--alle');
const browser = await chromium.launch(launchOpts()), url = await distUrl(process.env.DIST), errors = [];
const RUN = [['messung', 'mitschreiben'], ['gemessen', 'mambas'], ['aufgehalten', 'antworten'], ['depot', ''], ['abgebrochen', ''], ['depotfrei', '']];
await Promise.all([0, 1].map(async (lane) => { for (const [id, pick] of RUN.filter((_, i) => i % 2 === lane)) {
  const ctx = await browser.newContext({ viewport: quer ? { width: 844, height: 390 } : { width: 412, height: 758 }, deviceScaleFactor: alle ? 2 : 1, hasTouch: true, isMobile: true }), page = await ctx.newPage(), fail = (m) => errors.push(`${id}: ${m}`);
  page.setDefaultTimeout(30000); page.on('pageerror', (e) => fail(String(e)));
  await page.goto(url); await page.waitForTimeout(600); await page.evaluate(() => document.querySelector('.start-card[data-kind="trading"]').click()); await page.waitForTimeout(1000);
  await page.evaluate((id) => {
    const g = window.__game, s = g.state, st = s.stations[0]; s.help = { coachOff: true, userOff: true, seen: [] }; s.story.index = 20; s.credits = 5e6; g.ui.modal = null; g.ui.panel = null;
    for (const d of ['prod_refinedmetals', 'prod_graphene', 'storage_liquid', 'prod_energycells', 'storage_container', 'prod_hullparts', 'dock_m', 'yard_m']) st.modules.push({ uid: s.nextId++, def: d, t: 0, running: true, stall: '', util: 0.8 });
    const foe = id === 'messung' ? 'richtmass' : id === 'depot' ? 'senkblei' : null;
    if (foe) { g.heavy.spawnBig(s, foe, 'zhin', { level: 2 }); g.step(420); } else g.heavy.taleState(s).queue.push({ id, s: { t: s.time, station: st.id, name: st.name, work: 0.41 } });
    g.refresh();
  }, id);
  await page.waitForFunction(() => document.querySelector('#scene.on'), null, { timeout: 8000 }).catch(() => fail('Szene startet nicht'));
  let n = 0, chose = false;
  for (; n < 24; n++) {
    const k = await page.evaluate(() => { const r = document.querySelector('#scene'); return !r?.classList.contains('on') ? 'ende' : r.querySelector('.sc-opt') ? 'wahl' : r.classList.contains('map') ? 'karte' : r.querySelector('.sc-plan') ? 'plan' : r.querySelector('.sc-img img')?.naturalWidth === 0 ? 'bild fehlt' : 'text'; });
    if (k === 'ende') break;
    await page.waitForTimeout(k === 'karte' ? 2600 : k === 'plan' ? 6300 : alle ? 900 : 350);
    if (alle || k === 'karte' || k === 'plan' || k === 'wahl') { await page.evaluate(() => { const p = document.querySelector('#scene .sc-stage p'); if (p && !document.querySelector('.sc-opt')) document.querySelector('#scene .sc-stage').click(); }); await page.waitForTimeout(150); await page.screenshot({ path: `${out}/szene-${id}-${String(n).padStart(2, '0')}-${k}.png` }); }
    if (k === 'wahl') {
      const bad = await page.evaluate(() => [...document.querySelectorAll('.sc-opt')].some((b) => { const q = b.getBoundingClientRect(); return q.bottom > innerHeight + 1 || q.top < 0; })); if (bad) fail('Auswahl ragt aus dem Bild');
      chose = true; await page.evaluate((p) => { const b = [...document.querySelectorAll('.sc-opt')], i = { mitschreiben: 2, mambas: 1, antworten: 0 }[p] ?? 0; b[i].click(); }, pick); continue;
    }
    if (await page.evaluate(() => document.querySelector('#scene .sc-img img')?.naturalWidth === 0)) fail(`Schritt ${n}: Bild fehlt`);
    await page.evaluate(() => { const c = () => document.querySelector('#scene .sc-stage').click(), p = document.querySelector('#scene .sc-stage p'), a = p?.textContent; c(); if (p && p.isConnected && p.textContent !== a) c(); });
  }
  if (n >= 24) fail('Szene endet nicht'); if (pick && !chose) fail('keine Auswahl');
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const g = window.__game, s = g.state, b = s.hostiles?.list.find((h) => h.big)?.big; return { modal: g.ui.modal?.type ?? '', cine: g.ui.cine, map: document.body.classList.contains('sc-map'), scars: b?.scars ?? [], zhin: s.ships.filter((x) => /^Zhin \d/.test(x.name)).length, due: !!s.heavy.due, seen: Object.keys(s.heavy.tale.seen) }; });
  if (r.cine || r.map) fail('Kinoansicht bleibt an'); if (!r.seen.includes(id)) fail('nicht als gesehen vermerkt');
  if ((id === 'messung' || id === 'depot') && r.modal !== 'heavy') fail(`danach kein Lagebild (${r.modal})`);
  if (id === 'messung' && !r.scars.includes('schild')) fail('Wahl ohne Folge'); if (id === 'gemessen' && r.zhin !== 2) fail('Mambas fehlen'); if (id === 'aufgehalten' && !r.due) fail('Senkblei nicht unterwegs');
  await ctx.close();
} }));
await browser.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('Szenen: alle sechs Teile laufen, Wahl wirkt'); process.exit(0);
