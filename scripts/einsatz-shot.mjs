// Sonderaufträge im echten Browser: Schiff zu einer Station schicken, reparieren, Flotte und Aufträge mit zuständigem Schiff.
// node scripts/einsatz-shot.mjs <ordner> [breite] [hoehe] – bricht mit Fehler ab, wenn etwas fehlt oder über den Rand läuft.
// FOTOS=0 ohne Bilder, DIST=<ordner> für einen anderen Bau, FEIN=2 für schärfere Bilder
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';

const out = process.argv[2] ?? '.', width = Number(process.argv[3] ?? 412), height = Number(process.argv[4] ?? 758);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOpts()), errors = [];
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(process.env.FEIN ?? 1), hasTouch: true, isMobile: true });
page.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 400)));
await page.goto(await distUrl(process.env.DIST || undefined));
await page.waitForSelector('.start-card[data-kind="mining"]', { timeout: 15000 });
await page.click('.start-card[data-kind="mining"]');
await page.waitForFunction(() => window.__game?.state?.ships.length, null, { timeout: 15000 });
await page.waitForTimeout(1200);
const ruhe = (ms = 400) => page.waitForTimeout(ms);
let nr = 0;
const foto = async (n) => { if (process.env.FOTOS !== '0') await page.screenshot({ path: `${out}/einsatz-${width}-${++nr}-${n}.png` }); };
const soll = (ok, was) => { if (!ok) errors.push(was); };
const text = async (sel) => (await page.locator(sel).allTextContents()).join(' ').replace(/\s+/g, ' ');
const rand = async (wo, sel) => { const l = await page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'auto').map((e) => e.className), sel); if (l.length) errors.push(`${wo}: läuft über den Rand (${l.slice(0, 3).join(' | ')})`); };
const tu = (act, data = {}) => page.evaluate(([a, d]) => { const b = document.createElement('button'); b.dataset.act = a; Object.assign(b.dataset, d); document.getElementById('app').append(b); b.click(); b.remove(); }, [act, data]);
const lauf = (sek) => page.evaluate((n) => { const g = window.__game; for (let t = 0; t < n; t += 5) g.step(5); g.refresh(); }, sek);

// Ein beschädigtes Kampfschiff ohne Heimat, eines auf Patrouille, ein freier Transporter und einer mit fester Strecke
await page.evaluate(() => {
  const g = window.__game, s = g.state;
  g.ui.modal = null; delete s.guide; g.ui.paused = true;
  for (let i = 0; i < 8; i++) g.step(900);
  Object.assign(s, { credits: 2e6, gruss: [], contracts: [], signale: { list: [], uhr: 1e9, zuletzt: [], erlebt: 0, log: 0 } });
  s.sectors = [...new Set([...s.sectors, 'tkr'])];
  const v = s.ships[0], leer = { home: '', job: null, cargo: null, mode: 'auto', route: null, sectorOrder: undefined, orders: [], sector: 'zhin', path: [], phase: 'idle', miningField: '', timer: 0 };
  s.ships = [];
  const neu = (id, name, cls, x, z, mehr = {}) => s.ships.push({ ...structuredClone(v), ...leer, id, name, cls, x, z, ...mehr });
  neu('t1', 'Tuatara VLK-101', 'tuatara', 0, 20);
  neu('t2', 'Tuatara VLK-102', 'tuatara', 10, -20, { mode: 'route', route: { ware: 'energycells', from: { kind: 'market', sector: 'zhin' }, to: { kind: 'market', sector: 'zhin', market: 'zhin-huette' } } });
  neu('k1', 'Mamba ZRK-201', 'mamba', -20, 10, { hp: 0.38, combat: { kind: 'move', sector: 'zhin', x: -20, z: 10 } });
  neu('k2', 'Mamba ZRK-202', 'mamba', 60, 10, { combat: { kind: 'patrol', sector: 'zhin', x: 20, z: 0, r: 45 } });
  s.markets['zhin-werft'].hullparts.stock = 260;
  const auftrag = (id, ware, amount) => s.contracts.push({ id, sector: 'zhin', market: 'zhin-werft', ware, amount, delivered: 0, reward: 180000, rep: 1, deadline: s.time + 6000, duration: 7200, status: 'active', title: 'Nachschub', size: 'M' });
  auftrag(9001, 'hullparts', 90); auftrag(9002, 'engineparts', 60);
  Object.assign(g.ui, { panel: null, sector: 'zhin', selection: null }); g.refresh();
});
await ruhe();
// Die Einstiegshilfe verdeckt sonst die Bilder
if (await page.locator('.coach-bubble button:visible').count()) await page.locator('.coach-bubble button:visible').last().click();
await ruhe();

// ---------- Schiff hinschicken: Wer Zeit hat, steht vorn ----------
await tu('explore-modal', { k: 'zhin-huette' }); await ruhe();
const wahl = await text('.modal .sheet-body, .modal');
soll(/Mamba ZRK-202/.test(wahl) && /Mamba ZRK-201/.test(wahl), 'Kampfschiffe fehlen in der Auswahl');
soll(wahl.indexOf('Mamba ZRK-201') < wahl.indexOf('Hat gerade zu tun') && wahl.indexOf('VLK-102') > wahl.indexOf('Hat gerade zu tun'), 'Reihenfolge: freie Schiffe zuerst');
await rand('Auswahl', '.modal .ez-zeile, .modal'); await foto('auswahl');
await page.locator('.ez-zeile:has-text("ZRK-202")').click(); await ruhe();

// ---------- Reparieren ----------
await page.evaluate(() => { const g = window.__game; g.ui.selection = { kind: 'ship', id: 'k1' }; g.refresh(); }); await ruhe();
soll(await page.locator('#card [data-act="reparatur-modal"]').isVisible(), 'Schiffszeile: Knopf „Reparieren“ fehlt');
await rand('Schiffszeile', '#card .infoline, #card .infoline .btn'); await foto('schiffszeile');
await page.locator('#card [data-act="reparatur-modal"]').click(); await ruhe();
soll(/Zhin-Werft/.test(await text('.modal')), 'Werft fehlt in der Reparaturliste');
await rand('Reparatur', '.modal .ez-zeile, .modal'); await foto('reparatur');
await page.locator('[data-act="reparieren"][data-ort="zhin-werft"]').click(); await ruhe();

// ---------- Aufträge: mit und ohne Schiff ----------
await page.evaluate(() => { const s = window.__game.state, t = s.ships[0]; Object.assign(t, { cargo: { ware: 'hullparts', amount: 60 }, job: { ware: 'hullparts', amount: 60, from: { kind: 'market', sector: 'tkr' }, to: { kind: 'market', sector: 'zhin', market: 'zhin-werft' }, stage: 'deliver', manual: true, contract: 9001 }, phase: 'toTarget', path: [{ sector: 'zhin', x: 95, z: 50 }] }); });
await lauf(5);
await tu('nav', { tab: 'missions' }); await ruhe();
const auf = await text('#panel, .sheet');
soll(/Bringt 60 Hüllenteile/.test(auf) && /VLK-101/.test(auf), 'Auftrag nennt das zuständige Schiff nicht');
soll(/Noch kümmert sich kein Schiff darum/.test(auf), 'Auftrag ohne Schiff ist nicht erkennbar');
await rand('Aufträge', '.job, .au-wer, .au-wer .ez-zeile');
await page.locator('.job.active').first().scrollIntoViewIfNeeded(); await ruhe(200);
await page.evaluate(() => document.querySelector('.job.active')?.scrollIntoView({ block: 'start' })); await ruhe(200); await foto('auftraege');

// ---------- Flotte: Sonderaufträge in eigener Gruppe ----------
await tu('nav', { tab: 'fleet' }); await ruhe();
const fl = await text('#panel, .sheet');
soll(/Gerade mit Sonderauftrag/.test(fl), 'Gruppe „Sonderauftrag“ fehlt');
soll(await page.locator('.ship-row.sonder').count() === 3, `Sonderaufträge: ${await page.locator('.ship-row.sonder').count()} statt 3`);
soll(/Danach wieder: Patrouille/.test(fl), 'Flotte sagt nicht, was danach kommt');
await rand('Flotte', '.ship-row, .ship-row .grow'); await page.evaluate(() => document.querySelector('.ship-row')?.closest('.section')?.scrollIntoView({ block: 'start' })); await ruhe(1500); await foto('flotte');
await tu('open-ship', { id: 'k1' }); await ruhe();
soll(await page.locator('.so-kasten').isVisible(), 'Schiffsblatt: Kasten zum Sonderauftrag fehlt');
await foto('schiffsblatt');

// ---------- Ablauf: Das Schiff wird heil und hält wieder seine Position ----------
await lauf(900);
const ende = await page.evaluate(() => { const s = window.__game.state, k = s.ships.find((x) => x.id === 'k1'), p = s.ships.find((x) => x.id === 'k2'); return { hp: k.hp, frei: !k.anflug, patrouille: p.combat.kind === 'patrol' && !p.anflug, kennt: !!s.kontakte?.['zhin-huette'] }; });
soll(ende.hp === 1 && ende.frei, `Reparatur nicht fertig: ${JSON.stringify(ende)}`);
soll(ende.patrouille && ende.kennt, `Besuch nicht abgeschlossen: ${JSON.stringify(ende)}`);

// ---------- Laden am Dock: Balken und Restzeit in der Flotte, in der Schiffszeile und auf dem Schiffsblatt ----------
const laedt = await page.evaluate(() => {
  const g = window.__game, t = g.state.ships.find((x) => x.id === 't2');
  g.ui.modal = null;
  for (let i = 0; i < 4000 && !(t.phase === 'docking' && t.lade && t.timer < t.lade.sek * 0.6); i++) g.step(1);
  g.refresh();
  return t.phase === 'docking' && !!t.lade;
});
soll(laedt, 'Frachter lädt nicht');
await tu('nav', { tab: 'fleet' }); await ruhe();
soll(/(Lädt|Entlädt) [\d.]+ Energiezellen, noch 0:\d\d min/.test(await text('.ship-row .cargo-line.laedt')), 'Flotte: Laden ist nicht zu sehen');
await rand('Laden in der Flotte', '.ship-row, .ship-row .grow, .cargo-line');
await page.evaluate(() => { const g = window.__game, t = g.state.ships.find((x) => x.id === 't2'); Object.assign(g.ui, { panel: null, sector: t.sector, selection: { kind: 'ship', id: 't2' } }); g.refresh(); }); await ruhe();
soll(/(Lädt|Entlädt) [\d.]+ Energiezellen/.test(await text('#card .infoline')), 'Schiffszeile: Laden ist nicht zu sehen');
await rand('Laden in der Schiffszeile', '#card .infoline, #card .infoline .btn'); await foto('laden');
await tu('open-ship', { id: 't2' }); await ruhe();
soll(/(Lädt|Entlädt) [\d.]+ Energiezellen/.test(await text('.ship-hero-txt')), 'Schiffsblatt: Laden ist nicht zu sehen');

await browser.close();
if (errors.length) { console.error('FEHLER:\n' + errors.join('\n')); process.exit(1); }
console.log('Sonderaufträge in Ordnung');
process.exit(0);
