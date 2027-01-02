// 3D-Halle im Hangar (S-Jäger in der Jägerbucht, Dragon und Cobra auf der großen Plattform, Waran, Klapperschlange und Raptor im Dock): lädt, Auftritt, Ansicht mit Plaketten, Bauteil näher, Umsehen, Drehen, Zoom in beide Richtungen,
// Schiffswechsel auf der Scheibe, schnelles Weiterblättern, Schiff ohne 3D-Modell, Flug zur Plattform und zurück, Flüge im Dock, Türme tauschen.
// node scripts/hangar3d-shot.mjs <outdir> [breite] [höhe] [bildpunkte]   (ADRESSE=http://… statt dist/; TEIL=ansicht, wechsel, plattform oder dock: nur dieser Teil)
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
import { simTab } from './simNav.mjs';
const out = process.argv[2] ?? '/tmp', B = Number(process.argv[3] ?? 412), H = Number(process.argv[4] ?? 758), P = Number(process.argv[5] ?? 1);
const teil = process.env.TEIL, ansicht = !teil || teil === 'ansicht', wechsel = !teil || teil === 'wechsel', plattform = !teil || teil === 'plattform', dock = !teil || teil === 'dock';
const t00 = Date.now(), errors = [], browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: { width: B, height: H }, deviceScaleFactor: P, hasTouch: true, isMobile: true });
if (process.env.AUFL !== '1') await page.addInitScript(() => { window.__halle3dAufl = 0.3; }); // kleine Auflösung: der Testbrowser zeichnet auf dem Prozessor; AUFL=1 für volle
page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (/3D-Halle|Shader Error/.test(m.text())) errors.push(m.text().slice(0, 300)); });
await page.goto(process.env.ADRESSE ?? await distUrl());
await page.waitForTimeout(600);
await page.click('.start-card[data-kind="mining"]');
await page.evaluate(() => { const g = window.__game; g.state.help = { coachOff: true }; g.ui.modal = { type: 'minigames', level: 1, gear: 1 }; g.refresh(); });
await page.waitForTimeout(300); await simTab(page, 'combat'); await page.waitForTimeout(300);
await page.click('#modal [data-act="loadout-open"]');
const stand = () => page.evaluate(() => { const s = { ...window.__halle3d?.() }; delete s.amZiel; return s; });
// Kamera ans Ziel und zwei Bilder abwarten (im Testbrowser dauert ein Bild bis zu einer Sekunde)
const ruhig = async () => { await page.waitForTimeout(250); await page.evaluate(() => { window.__halle3d().amZiel(); return new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))); }); };
const t0 = Date.now(), zeit = (was) => console.log(`${((Date.now() - t00) / 1000).toFixed(0).padStart(3)} s  ${was}`);
await page.waitForSelector('.h3d-lade', { timeout: 9000 });
await page.waitForFunction(() => { const s = window.__halle3d?.(); return s?.fehler || s?.geladen; }, null, { timeout: 60000 });
if ((await stand()).fehler) errors.push('Halle nicht geladen');
await page.waitForSelector('.h3d-an', { timeout: 15000 }); console.log('geladen nach', ((Date.now() - t0) / 1000).toFixed(1), 's');
zeit('Auftritt');
// Auftritt abkürzen, dann Ansicht mit Plaketten
await page.touchscreen.tap(B / 2, H * 0.3); await page.waitForTimeout(4600); await ruhig(); await page.screenshot({ path: `${out}/h3d-halle.png` });
if (ansicht) {
const linien = await page.$$eval('.hgr-lines polyline', (l) => l.map((x) => x.getAttribute('points'))); if (!linien.length || linien.some((p) => !p)) errors.push('Leitlinien fehlen');
await page.mouse.move(B * 0.3, H * 0.34); await page.mouse.down(); await page.mouse.move(B * 0.7, H * 0.34, { steps: 4 }); await page.mouse.up(); await ruhig();
const danach = await page.$$eval('.hgr-lines polyline', (l) => l.map((x) => x.getAttribute('points'))); if (danach[0] === linien[0]) errors.push('Ziehen dreht das Schiff nicht');
await page.click('.hgr-hot[data-view="weapon"]'); await ruhig(); await page.screenshot({ path: `${out}/h3d-teil.png` });
await page.click('.hgr-back'); await page.waitForTimeout(800); await page.click('.h3d-auge'); await page.waitForTimeout(700); await ruhig();
await page.click('.h3d-auge'); await page.waitForTimeout(700);
zeit('Ansicht, Bauteil, Umsehen');
// Heranzoomen bis an den Rumpf: Bedienung verschwindet, das Auge holt sie zurück; danach hinaus bis zur ganzen Halle
const bedienung = () => page.$eval('.hgr-modes', (e) => +getComputedStyle(e).opacity > 0.5), rad = async (d) => { await page.mouse.move(B * 0.45, H * 0.38); for (let i = 0; i < 2; i++) await page.mouse.wheel(0, d); await page.waitForTimeout(400); };
if (!(await bedienung())) errors.push('Bedienung fehlt nach dem Umsehen');
await rad(-1900); await ruhig(); const nah = (await stand()).naehe; if (nah > 0.13) errors.push(`Heranzoomen endet bei ${nah}`); if (await bedienung()) errors.push('Bedienung stört beim Heranzoomen'); await page.screenshot({ path: `${out}/h3d-nah.png` });
await page.click('.h3d-auge'); await page.waitForTimeout(700); if ((await stand()).naehe !== 1 || !(await bedienung())) errors.push('Auge führt nicht zurück zur Übersicht');
await rad(1900); await ruhig(); const weit = (await stand()).naehe; if (weit < 1.8) errors.push(`Hinauszoomen endet bei ${weit}`); await page.screenshot({ path: `${out}/h3d-weit.png` }); await page.click('.h3d-auge'); await page.waitForTimeout(600);
zeit('Zoom');
}
// Schiffswechsel: Scheibe hinab, neues Schiff herauf
if (wechsel) {
const wartet = (name) => page.waitForFunction((n) => { const s = window.__halle3d(); s.amZiel(); return s.fehler || s.steht === n; }, name, { timeout: 40000, polling: 250 });
const weiter = () => page.click('#modal .hgr-arrow.next'), zurueck = () => page.click('#modal .hgr-arrow:not(.next)'), schiff = () => page.$eval('.hgr', (e) => e.dataset.schiff);
await weiter(); const zweites = await schiff(); await page.waitForTimeout(300); if ((await stand()).steht === zweites) errors.push('Schiff wechselt ohne Fahrt'); await wartet(zweites); await ruhig(); await page.screenshot({ path: `${out}/h3d-zweites.png` });
zeit('zweites Schiff');
// weiterblättern, während die Scheibe schon mit dem nächsten Schiff herauffährt: sie kehrt um und holt das zuletzt gewählte
await weiter(); await page.waitForFunction(() => { const s = window.__halle3d(); if (s.fehler) return true; if (s.hebt) { document.querySelector('#modal .hgr-arrow.next').click(); return true; } s.amZiel(); return false; }, null, { timeout: 40000, polling: 'raf' });
const drittes = await schiff(); await wartet(drittes); zeit(`beim Herauffahren weitergeblättert: ${zweites} → ${drittes}`);
// schnell weiterblättern: nur das letzte zählt; beim ersten Schiff ohne 3D-Modell steht wieder das gemalte Bild
await zurueck(); await zurueck(); const viertes = await schiff(); await wartet(viertes); if ((await stand()).fehler) errors.push('Fehler beim Blättern'); console.log('schnell geblättert:', drittes, '→', viertes);
for (let i = 0; i < 12 && (await page.$('.hgr-3d')); i++) { await weiter(); await page.waitForTimeout(150); }
if (await page.$('.h3d-bild')) errors.push('3D-Bild bleibt beim Schiff ohne Modell stehen');
}
const geh = (name) => page.evaluate((n) => { for (let i = 0; i < 16 && document.querySelector('#modal .hgr').dataset.schiff !== n; i++) document.querySelector('#modal .hgr-arrow.next').click(); return document.querySelector('#modal .hgr').dataset.schiff; }, name);
const da = (name) => page.waitForFunction((n) => { const s = window.__halle3d(); s.amZiel(); return s.fehler || s.steht === n; }, name, { timeout: 55000, polling: 250 }), tuerme = () => page.$eval('#modal .hgr', (e) => e.dataset.tuerme);
// Flug zur Plattform: weit weg von der Jägerbucht steht das M-Schiff mit den gewählten Türmen, von dort geht es auch wieder zurück
if (plattform) {
if (!(await page.$('.hgr-3d'))) { await geh('mamba'); await page.waitForSelector('.h3d-an', { timeout: 20000 }); await da('mamba'); }
if ((await geh('dragon')) !== 'dragon') errors.push('Dragon nicht im Hangar'); await da('dragon'); await ruhig(); let s = await stand(); if (s.fehler || s.wo !== 'plattform') errors.push(`Dragon steht nicht auf der Plattform (${JSON.stringify(s)})`); if (s.tuerme.join() !== (await tuerme())) errors.push(`Türme am Modell: ${s.tuerme.join()}, gewählt: ${await tuerme()}`);
await page.screenshot({ path: `${out}/h3d-plattform.png` }); zeit('Flug zur Plattform');
await page.evaluate(() => document.querySelector('#modal .hgr-hot[data-view="turret"]').click()); await page.waitForTimeout(300); const neu = (await tuerme()).startsWith('plasma') ? 'flak' : 'plasma'; await page.evaluate((v) => document.querySelector(`#modal .hgr-chip[data-value="${v}"]`).click(), neu);
await page.waitForFunction((v) => { const q = window.__halle3d(); return q.fehler || q.tuerme[0] === v; }, neu, { timeout: 40000, polling: 250 }); await ruhig(); await page.screenshot({ path: `${out}/h3d-turm.png` }); s = await stand(); if (s.tuerme.join() !== (await tuerme())) errors.push(`Turm nicht getauscht: ${s.tuerme.join()}`); zeit(`Turm getauscht: ${s.tuerme.join()}`);
await page.evaluate(() => document.querySelector('#modal .hgr-back').click()); await page.waitForTimeout(300); const jaeger = await geh('wolf'); await da(jaeger); await ruhig(); s = await stand(); if (s.fehler || s.wo !== 'bucht') errors.push(`Zurück in die Jägerbucht geht nicht (${JSON.stringify(s)})`); await page.screenshot({ path: `${out}/h3d-zurueck.png` }); zeit('zurück in der Jägerbucht');
}
// Großes Dock: von der Jägerbucht zum Waran, weiter zur Klapperschlange (Bordwandturm tauschen), zum Raptor (eine Gruppe am Bauch tauschen) und zurück
if (dock) {
if (!(await page.$('.hgr-3d'))) { await geh('mamba'); await page.waitForSelector('.h3d-an', { timeout: 20000 }); await da('mamba'); }
const pruef = async (name) => { if ((await geh(name)) !== name) errors.push(`${name} nicht im Hangar`); await da(name); await ruhig(); const s = await stand(); if (s.fehler || s.wo !== 'dock') errors.push(`${name} liegt nicht im Dock (${JSON.stringify(s).slice(0, 300)})`); if (s.tuerme.join() !== (await tuerme())) errors.push(`${name}: Türme am Modell ${s.tuerme.join()}, gewählt ${await tuerme()}`); await page.screenshot({ path: `${out}/h3d-${name}.png` }); zeit(`${name} im Dock`); };
const tausch = async (sicht, knopf, platz, name) => { await page.evaluate((v) => document.querySelector(`#modal .hgr-hot[data-view="${v}"]`).click(), sicht); await page.waitForTimeout(300); const neu = await page.evaluate((k) => { const b = [...document.querySelectorAll(k)].find((x) => !x.classList.contains('on') && !x.disabled); b.click(); return b.dataset.value; }, knopf); await page.waitForFunction(([v, i]) => { const q = window.__halle3d(); return q.fehler || q.tuerme[i] === v; }, [`${platz[1]}${neu}`, platz[0]], { timeout: 40000, polling: 250 }); await ruhig(); await page.screenshot({ path: `${out}/h3d-${name}.png` }); zeit(`${name}: ${neu}`); await page.evaluate(() => document.querySelector('#modal .hgr-back').click()); await page.waitForTimeout(300); };
await pruef('sturmfregatte'); await pruef('klapperschlange'); await tausch('lturret', '#modal .hgr-dbody .hgr-card', [0, 'l-'], 'bordwand');
await pruef('raptor'); await tausch('turret', '#modal .hgr-grp:nth-child(2) .hgr-chip', [10, ''], 'bauch');
await geh('cobra'); await da('cobra'); await ruhig(); const s = await stand(); if (s.fehler || s.wo !== 'plattform') errors.push(`Vom Dock zur Plattform geht nicht (${JSON.stringify(s).slice(0, 300)})`); zeit('vom Dock zur Plattform');
}
console.log(JSON.stringify(await stand()), ((Date.now() - t00) / 1000).toFixed(0), 's'); await browser.close();
if (errors.length) { console.error('Fehler:\n' + errors.join('\n')); process.exit(1); }
console.log('3D-Halle: in Ordnung');
