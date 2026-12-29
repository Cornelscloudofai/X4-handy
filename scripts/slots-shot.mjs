// Spielstände im Browser prüfen: ein Spiel von früher bekommt Platz 1, „Neues Spiel“ löscht nichts und beginnt leer, zurückwechseln,
// umbenennen, Kopie, als Datei sichern und wieder laden (kommt als eigenes Spiel dazu), löschen, Sicherung eines anderen Spiels.
// SCHARF=1: Bilder in doppelter Auflösung. Zwei Abläufe laufen gleichzeitig, jeder in einem eigenen Browserprofil. node scripts/slots-shot.mjs <outdir>
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
const out = process.argv[2] ?? '.', errors = [], fail = (m) => { errors.push(m); console.log('FEHLER', m); };
const browser = await chromium.launch(launchOpts());
const url = await distUrl(), alt = readFileSync(new URL('../tests/fixtures/saves/save-f070506.json', import.meta.url), 'utf8').trim();

async function lauf(teil) {
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: process.env.SCHARF ? 2 : 1, hasTouch: true, isMobile: true, acceptDownloads: true });
page.on('pageerror', (e) => fail(String(e)));
const shot = (n) => page.screenshot({ path: `${out}/slots-${n}.png` });
const ready = async () => { await page.waitForFunction(() => !!window.__game); await page.waitForTimeout(500); };
const reload = async (f) => { await Promise.all([page.waitForNavigation(), f()]); await ready(); };
const quiet = () => page.evaluate(() => { const g = window.__game; g.state.help = { coachOff: true }; document.getElementById('reveal')?.remove(); g.ui.modal = null; g.refresh(); });
const openPage = async () => { await quiet(); await page.evaluate(() => { const g = window.__game; g.ui.panel = null; g.refresh(); g.openPanel('more', undefined, 'save'); }); await page.waitForSelector('#panel .slot-card'); await page.waitForTimeout(500); };
const credits = () => page.evaluate(() => Math.round(window.__game.state.credits));
const others = () => page.locator('#panel .slot-row').allInnerTexts();
const act = (a, more = '') => page.click(`#modal [data-act="${a}"]${more}`);

// 1. Spielstand aus der Zeit vor den Spielständen (ohne Eintrag, welches Spiel es ist), dazu Modteile und eine Einstellung
await page.addInitScript((t) => { if (sessionStorage.getItem('alt')) return; sessionStorage.setItem('alt', '1'); localStorage.clear(); localStorage.setItem('x4-sektorbau-save-v1', t); localStorage.setItem('x4-sektorbau-mods', '{"parts":42,"owned":[]}'); localStorage.setItem('x4-sektorbau-hud', '1.1'); }, alt);
await page.goto(url);
await ready();
await quiet();
await page.evaluate(() => { window.__game.state.credits = 160458788; window.__game.state.speed = 1; });
await openPage();
if (!(await page.locator('#panel .slot-card').innerText()).includes('Spiel 1')) fail('Altes Spiel heißt nicht „Spiel 1“');
if (teil === 'wechseln') {
await page.waitForFunction(() => /data:image\/jpeg/.test(document.querySelector('#panel .slot-hero')?.getAttribute('style') ?? ''), null, { timeout: 12000 }).catch(async () => fail('Kein Bild der Station: ' + await page.evaluate(() => document.querySelector('#panel .slot-hero')?.outerHTML.slice(0, 200))));
await shot('1-seite');

// 2. Neues Spiel: eigener Name, altes bleibt
await page.click('#panel [data-act="ask-newgame"]');
await page.waitForSelector('#slotName');
if ((await page.inputValue('#slotName')) !== 'Spiel 2') fail('Vorschlag für den Namen ist nicht „Spiel 2“');
await page.waitForTimeout(400);
await shot('2-neu');
await page.fill('#slotName', 'Zweiter Anlauf');
await reload(() => act('slot-new'));
await page.waitForSelector('#modal .welcome');
await page.waitForSelector('#modal [data-act="slot-play"]');
if (!(await page.locator('#modal .wl-restore').innerText()).includes('Spiel 1')) fail('Willkommen bietet „Spiel 1“ nicht an');
const leer = await page.evaluate(() => ({ mods: localStorage.getItem('x4-sektorbau-mods'), hud: localStorage.getItem('x4-sektorbau-hud'), save: localStorage.getItem('x4-sektorbau-save-v1') }));
if (leer.mods !== null || leer.save !== null) fail('Neues Spiel beginnt nicht leer: ' + JSON.stringify(leer));
if (leer.hud !== '1.1') fail('Einstellung ging beim neuen Spiel verloren');
await shot('3-willkommen');
// Seite neu laden, bevor das Spiel begonnen hat: das Willkommen steht wieder da
await page.evaluate(() => document.dispatchEvent(new Event('freeze')));
await page.reload();
await ready();
if (!(await page.locator('#modal .welcome').count())) fail('Nach dem Neuladen im Willkommen fehlt die Auswahl');
await page.click('.start-card[data-kind="trading"]');
await page.waitForTimeout(400);
await page.evaluate(() => { window.__game.state.credits = 31337; });
await openPage();
if (!(await page.locator('#panel .slot-card').innerText()).includes('Zweiter Anlauf')) fail('Name des neuen Spiels fehlt');
if ((await others()).length !== 1) fail('Liste zeigt nicht genau ein weiteres Spiel: ' + (await others()).length);
await shot('4-zwei');

// 3. zurück zum ersten Spiel, mit Modteilen; das zweite bleibt mit seinem Stand
await page.click('#panel .slot-row');
await page.waitForTimeout(400);
await shot('5-wechsel');
await reload(() => act('slot-play'));
if (Math.abs((await credits()) - 160458788) > 5e6) fail('Erstes Spiel: falsche Credits ' + (await credits()));
if ((await page.evaluate(() => JSON.parse(localStorage.getItem('x4-sektorbau-mods') ?? '{}').parts)) !== 42) fail('Erstes Spiel: Modteile fehlen');
await openPage();
if (!(await others()).join().includes('Zweiter Anlauf')) fail('Zweites Spiel fehlt nach dem Zurückwechseln');

// löschen
await page.locator('#panel .slot-row', { hasText: 'Zweiter Anlauf' }).click();
await act('slot-ask-drop');
await act('confirm');
await page.waitForFunction(() => !document.querySelector('#panel .slot-row'));
await page.close();
return;
}

// 4. umbenennen und Kopie
await page.click('#panel .slot-card');
await page.waitForSelector('#modal .slot-name input');
await page.fill('#modal .slot-name input', 'Imperium');
await page.locator('#modal .slot-name input').blur();
await page.waitForFunction(() => document.querySelector('#modal h1')?.textContent === 'Imperium');
await act('slot-copy');
await page.waitForFunction(() => /Kopie/.test(document.querySelector('#modal .slot-note')?.textContent ?? ''));
await act('modal-close', '.btn');
if ((await others()).length !== 1) fail('Kopie steht nicht in der Liste');

// 5. als Datei sichern, dann ändern und die Datei als eigenes Spiel laden
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#panel [data-act="slot-file"]')]);
const file = `${out}/${dl.suggestedFilename()}`;
await dl.saveAs(file);
console.log('Datei', dl.suggestedFilename(), Math.round(readFileSync(file).length / 1024) + ' KB');
await page.waitForSelector('#panel .slot-note');
await page.locator('#panel .slot-note').scrollIntoViewIfNeeded();
await shot('6-datei');
await page.evaluate(() => { window.__game.state.credits = 5; });
await page.setInputFiles('#panel input[data-change="slot-file"]', file);
await page.waitForSelector('#modal [data-act="slot-add"][data-play]');
await page.waitForTimeout(400);
await shot('7-gefunden');
await reload(() => act('slot-add', '[data-play]'));
if (Math.abs((await credits()) - 160458788) > 5e6) fail('Aus Datei: falsche Credits ' + (await credits()));
await openPage();
if (!(await page.locator('#panel .slot-card').innerText()).includes('Imperium (2)')) fail('Datei hat keinen eigenen Namen bekommen');
if ((await others()).length !== 2) fail('Nach dem Laden der Datei fehlt ein Spiel: ' + (await others()).length);
// falsche Datei: Meldung statt Fenster
await page.setInputFiles('#panel input[data-change="slot-file"]', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
await page.waitForFunction(() => /kein Spielstand/.test(document.body.innerText));

// 6. Sicherung ohne Angabe des Spiels (von früher) geht auf Platz 1 zurück und lässt das laufende Spiel in Ruhe
await page.evaluate((t) => new Promise((ok, no) => { const r = indexedDB.open('x4-sektorbau-sicherungen', 1); r.onsuccess = () => { const q = r.result.transaction('stand', 'readwrite').objectStore('stand').add({ format: 'x4-sektorbau-sicherung', version: 1, created: Date.now() + 1000, label: 'von früher', keys: { 'x4-sektorbau-save-v1': t } }); q.onsuccess = () => ok(); q.onerror = no; }; r.onerror = no; }), alt);
await page.click('#panel [data-act="backups"]');
await page.locator('#modal [data-act="backup-pick"]', { hasText: 'von früher' }).click();
await reload(() => act('backup-restore'));
await openPage();
if (!(await page.locator('#panel .slot-card').innerText()).includes('Imperium') || (await page.locator('#panel .slot-card').innerText()).includes('(2)')) fail('Alte Sicherung landet nicht beim ersten Spiel');
if (!(await others()).join().includes('Imperium (2)')) fail('Laufendes Spiel ging beim Zurückgehen verloren');
await page.close();
}
await Promise.all(['wechseln', 'dateien'].map((t) => lauf(t).catch((e) => fail(`${t}: ${e.message}`))));
await browser.close();
console.log(JSON.stringify({ errors }, null, 1));
if (errors.length) process.exit(1);
