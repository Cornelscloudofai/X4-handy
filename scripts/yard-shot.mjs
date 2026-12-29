// Werft, Schiffsbestellungen, Kampagnen-Erklärung, Zurück-Taste und abgeschnittene Texte prüfen.
// node scripts/yard-shot.mjs <outdir> [breite]
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import path from 'node:path';
import { distUrl } from './serve.mjs';

const out = process.argv[2] ?? '.';
const width = Number(process.argv[3] ?? 390);
const file = await distUrl();
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: { width, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('ERR_CERT')) errors.push(m.text()); });
await page.goto(file);
await page.waitForTimeout(700);
await page.click('.start-card[data-kind="mining"]');
await page.evaluate(() => {
  const g = window.__game, A = g.actions, s = g.state;
  s.credits = 60_000_000;
  s.rep.frf = 12;
  const a = s.stations[0];
  a.modules.push({ uid: s.nextId++, def: 'yard_m', t: 0, running: false, stall: '', util: 0 });
  A.buyShip(s, 'boa', a.id);
  a.inventory.hullparts = 400; a.inventory.engineparts = 30; a.inventory.shieldcomponents = 10; a.inventory.fieldcoils = 2;
  g.yard.queueShipBuild(s, a.id, 'boa');
  g.yard.queueShipBuild(s, a.id, 'alligator_min');
  s.shipOrderTimer = 0;
  g.step(30);
  while (s.story.index < 11) s.story.index++;
  g.refresh();
});
await page.waitForTimeout(500);
const shot = async (n) => page.screenshot({ path: `${out}/yard-${width}-${n}.png` });
// Wartet am Funk eine Antwort, liegt sie über der Karte unten: erst antworten, dann weiter
const antworte = async () => { const w = page.locator('#funkwahl:not([hidden]) button').first(); if (await w.isVisible().catch(() => false)) { await w.click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(250); } };
const act = async (sel) => { await antworte(); await page.click(sel); await page.waitForTimeout(350); };

/** Elemente, deren Text abgeschnitten ist (Ellipse oder Überlauf) */
const clipped = () => page.evaluate(() => {
  const res = [];
  for (const el of document.querySelectorAll('#hud *, #panel *, #modal *, #bottom *')) {
    if (!(el instanceof HTMLElement) || !el.offsetParent || el.children.length > 2) continue;
    const cs = getComputedStyle(el);
    if (!el.textContent?.trim()) continue;
    if ((cs.textOverflow === 'ellipsis' || cs.overflow === 'hidden') && el.scrollWidth > el.clientWidth + 1) res.push(el.className + ': ' + el.textContent.trim().slice(0, 50));
  }
  for (const t of document.querySelectorAll('.tabs')) if (t.scrollWidth > t.clientWidth + 1) res.push('Reiter passen nicht: ' + t.textContent.trim());
  for (const c of document.querySelectorAll('.card, .modal')) { const r = c.getBoundingClientRect(); for (const btn of c.querySelectorAll('.btn')) { const q = btn.getBoundingClientRect(); if (q.width && q.right > r.right + 1) res.push('Knopf ragt heraus: ' + btn.textContent.trim()); } }
  for (const h of document.querySelectorAll('.card-head h2')) if (h.scrollHeight > h.clientHeight + 1) res.push('Kartentitel abgeschnitten: ' + h.textContent);
  for (const t of document.querySelectorAll('.two-lines')) if (t.offsetParent && t.scrollHeight > t.clientHeight + 2) res.push('Titel gekürzt: ' + t.textContent.trim());
  const b = document.querySelector('.hb-text b');
  if (b && b.scrollHeight > b.clientHeight + 1) res.push('Sektorname abgeschnitten');
  if (document.documentElement.scrollWidth > innerWidth) res.push('Seite breiter als Bildschirm');
  return res;
});
const report = {};
const check = async (n) => { await shot(n); report[n] = await clipped(); };

await check('01-map');
await page.evaluate(() => { const g = window.__game; g.openPanel('station', g.state.stations[0].id, 'overview'); g.refresh(); });
await page.waitForTimeout(300);
await check('02-station');
await act('[data-act="station-tab"][data-tab="modules"]');
await check('03-modules');
await act('[data-act="station-tab"][data-tab="yard"]');
await check('04-yard');
await act('[data-act="station-tab"][data-tab="modules"]');
await act('.card-actions [data-act="modal-modules"]');
await act('[data-act="modules-cat"][data-cat="shipyard"]');
await check('05-modules-yard');
// Zurück-Taste schließt den Dialog
await page.goBack(); await page.waitForTimeout(300);
report.backClosesModal = await page.evaluate(() => !window.__game.ui.modal);
await page.goBack(); await page.waitForTimeout(300);
report.backClosesPanel = await page.evaluate(() => !window.__game.ui.panel);
await act('#nav [data-tab="missions"]');
await check('06-missions');
await page.evaluate(() => document.querySelector('.sheet-body')?.scrollBy(0, 700));
await page.waitForTimeout(200);
await check('07-orders');
await act('#nav [data-tab="fleet"]');
await check('08-fleet');
// Baupläne: Übersicht über Stationen erreichbar
await act('#nav [data-tab="stations"]');
await act('.row[data-act="open-blueprints"]');
await check('10-blueprints');
await act('[data-act="station-tab"][data-tab="locked"]');
await check('11-blueprints-locked');
await page.goBack(); await page.waitForTimeout(300);
// Lieferauftrag: Station → Kurier oder eigener Transporter
await page.evaluate(() => {
  const g = window.__game, s = g.state;
  s.contracts.push({ id: 99901, sector: 'zhin', ware: 'energycells', amount: 4000, delivered: 0, reward: 200000, rep: 1, deadline: s.time + 7200, duration: 7200, status: 'active', title: 'Energie für Zhin' });
  s.stations[0].inventory.energycells = 6000;
  g.ui.modal = { type: 'courier', contract: 99901 };
  g.refresh();
});
await page.waitForTimeout(300);
await check('12-deliver');

await act('[data-act="buyship-modal"]').catch(() => {});
await check('09-buy');
// Vertreter am Handelsposten: nur dort gibt es Baupläne
await page.evaluate(() => { const g = window.__game; g.ui.modal = null; g.ui.panel = null; g.ui.selection = { kind: 'trade', id: 'zhin' }; g.refresh(); });
await page.waitForTimeout(300);
await check('13-trade-card');
await act('[data-act="open-vendor"]');
await check('14-vendor');
await page.fill('#modal input[data-change="search"]', 'hülle');
await page.waitForTimeout(300);
await check('15-vendor-search');
report.vendorSearch = await page.evaluate(() => document.querySelectorAll('#modal [data-key^="vd-"]').length === 1);
// Werftvertreter an der NPC-Werft
await page.evaluate(() => { const g = window.__game; g.ui.modal = null; g.ui.selection = { kind: 'npcst', id: 'zhin-werft' }; g.refresh(); });
await page.waitForTimeout(300);
await act('[data-act="open-vendor"]');
await check('16-wharf-vendor');
// Moduldialog: alphabetisch, Suche über alle Kategorien
await page.evaluate(() => { const g = window.__game; g.ui.search.vendor = ''; g.ui.modal = { type: 'modules', station: g.state.stations[0].id, cat: 'production' }; g.refresh(); });
await page.waitForTimeout(300);
report.modulesAlphabetical = await page.evaluate(() => { const t = [...document.querySelectorAll('#modal .module-card .title')].map((x) => x.textContent.trim()); return t.length > 5 && t.every((x, i) => !i || t[i - 1].localeCompare(x, 'de') <= 0); });
await page.fill('#modal input[data-change="search"]', 'lager');
await page.waitForTimeout(300);
await check('17-modules-search');
report.modulesSearch = await page.evaluate(() => document.querySelectorAll('#modal .module-card').length === 9);
// Freier Planer: Baupläne fehlen → testbar, aber keine Übernahme
await page.evaluate(() => {
  const g = window.__game; g.ui.modal = null; g.ui.search.modules = '';
  g.ui.plan = { targets: [{ ware: 'claytronics', modules: 1 }], sunlight: 100, workforce: false, buy: [], extra: {}, auto: true, layout: {} };
  g.ui.planSource = 'draft'; g.openPanel('planner'); g.refresh();
});
await page.waitForTimeout(400);
await page.evaluate(() => document.querySelector('.plan-missing')?.scrollIntoView());
await check('18-planner-missing');
await act('[data-act="plan-build-modal"]');
await check('19-build-blocked');
report.buildBlocked = await page.evaluate(() => !!document.querySelector('#modal .plan-missing') && !document.querySelector('#modal [data-act="plan-build"]'));
// Miner: Restladung mit Fallbetrachtung
await page.evaluate(() => {
  const g = window.__game, s = g.state;
  g.ui.modal = null;
  const m = s.ships.find((x) => /_(min|gas)$/.test(x.cls));
  m.restStreak = 1;
  m.lastRest = { t: s.time - 300, ware: 'methane', amount: 317, choice: 'topup', reason: 'Methan wird weiter gebraucht – der Rest bleibt an Bord, Nachfüllen kostet keine Zeit.', wait: 238, sell: 212, sellValue: 15400, topup: 0, topupSaves: 127 };
  g.openPanel('ship', m.id);
  g.refresh();
});
await page.waitForTimeout(400);
await page.evaluate(() => document.querySelector('.rest-case')?.scrollIntoView());
await check('20-rest-case');
report.restCase = await page.evaluate(() => document.querySelectorAll('.rest-opt').length === 3 && !!document.querySelector('.rest-opt.on'));
// Lieferreihenfolge im Lager-Reiter: zwei Stationen eintragen
await page.evaluate(() => {
  const g = window.__game, s = g.state, A = g.actions;
  s.credits = Math.max(s.credits, 5e6);
  A.foundStation(s, 'zhin', 60, 55); A.foundStation(s, 'zhin', -80, 70);
  g.openPanel('station', s.stations[0].id, 'storage'); g.refresh();
});
await page.waitForTimeout(300);
for (let i = 0; i < 2; i++) { await page.selectOption('select[data-change="prio-add"]', { index: 1 }); await page.waitForTimeout(250); }
await page.evaluate(() => document.querySelector('.prio-add, [data-key^="prio-"]')?.scrollIntoView());
await check('21-delivery-prio');
report.deliveryPrio = await page.evaluate(() => (window.__game.state.stations[0].deliveryPrio ?? []).length === 2 && document.querySelectorAll('[data-key^="prio-"]').length === 2);
await page.click('input[data-change="prio-npc"]');
await page.waitForTimeout(300);
await page.evaluate(() => document.querySelector('input[data-change="prio-npc"]')?.scrollIntoView({ block: 'center' }));
await check('22-prio-npc');
report.prioNpc = await page.evaluate(() => window.__game.state.stations[0].prioBeforeNpc === true);
// Modulbau sammelt Material (Werft braucht mehr Claytronik, als die Märkte haben)
await page.evaluate(() => {
  const g = window.__game, s = g.state, A = g.actions;
  s.credits = Math.max(s.credits, 300e6);
  if (!s.blueprints.includes('yard_l')) s.blueprints.push('yard_l');
  const st = s.stations[1] ?? s.stations[0];
  A.queueModule(s, st.id, 'yard_l'); A.queueModule(s, st.id, 'prod_refinedmetals');
  g.step(600); g.openPanel('station', st.id, 'modules'); g.refresh();
});
await page.waitForTimeout(3500); // Hinweise ausblenden lassen
await page.evaluate(() => document.querySelector('.build-row.locked')?.scrollIntoView({ block: 'center' }));
await check('23-build-material');
report.buildMaterial = await page.evaluate(() => !!document.querySelector('.build-row.locked .io.lack') || !!document.querySelector('.build-row.locked'));
// Baulager: Bestand „x von y“ je Ware sichtbar
report.buildStore = await page.evaluate(() => document.querySelectorAll('[data-key^="bs-"]').length > 0 && /von .* vorhanden/.test(document.querySelector('[data-key^="bs-"]')?.textContent ?? ''));
await page.evaluate(() => document.querySelector('[data-key^="bs-"]')?.scrollIntoView({ block: 'center' }));
await check('24-build-store');
// Manuelles Umladen zwischen Stationslager und Baulager
await page.evaluate(() => {
  const g = window.__game, s = g.state;
  const st = s.stations[1] ?? s.stations[0];
  st.inventory.claytronics = 400;
  g.refresh();
});
await page.waitForTimeout(300);
await page.evaluate(() => document.querySelector('[data-key="bs-claytronics"] [data-act="build-move-open"]')?.click());
await page.waitForTimeout(400);
await check('25-build-move');
report.buildMove = await page.evaluate(async () => {
  const s = window.__game.state, st = s.stations[1] ?? s.stations[0];
  const before = st.buildStore?.claytronics ?? 0;
  const btn = [...document.querySelectorAll('[data-act="build-move"]')].find((b) => b.textContent.includes('Ins Baulager'));
  if (!btn) return false;
  btn.click();
  await new Promise((r) => setTimeout(r, 300));
  return (st.buildStore?.claytronics ?? 0) > before && (st.inventory.claytronics ?? 0) < 400;
});
await check('26-build-moved');
console.log(JSON.stringify(report, null, 1));
console.log('errors', errors);
await browser.close();
const problems = Object.entries(report).filter(([, v]) => v === false || (Array.isArray(v) && v.length));
if (errors.length || problems.length) { console.error('Fehlgeschlagen:', problems, errors); process.exit(1); }
