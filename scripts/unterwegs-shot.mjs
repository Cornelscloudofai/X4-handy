// Unterwegs auf der Sektorkarte im echten Browser: Station kennenlernen, Stationsblatt, Streife, Signal, Selbstfliegen, Begegnung.
// node scripts/unterwegs-shot.mjs <ordner> [breite] [hoehe] – bricht mit Fehler ab, wenn etwas fehlt oder über den Rand läuft.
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
const foto = async (n) => { if (process.env.FOTOS !== '0') await page.screenshot({ path: `${out}/unterwegs-${width}-${++nr}-${n}.png` }); };
const soll = (ok, was) => { if (!ok) errors.push(was); };
const tu = (act, data = {}) => page.evaluate(([a, d]) => { const b = document.createElement('button'); b.dataset.act = a; Object.assign(b.dataset, d); document.getElementById('app').append(b); b.click(); b.remove(); }, [act, data]);
const text = async (sel) => (await page.locator(sel).allTextContents()).join(' ').replace(/\s+/g, ' ');
const rand = async (wo, sel) => { const l = await page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'auto').map((e) => e.className + ': ' + e.textContent.trim().slice(0, 40)), sel); if (l.length) errors.push(`${wo}: läuft über den Rand – ${l.slice(0, 3).join(' | ')}`); };
/** Alles, was gerade gesagt wird, durchtippen; bei einer Wahl die Antwort nehmen, die `wahl` enthält (sonst die erste) */
const reden = async (wahl) => { let t = ''; for (let i = 0; i < 14; i++) { await ruhe(160); if (await page.locator('#funkwahl button').count()) { const b = wahl && (await page.locator(`#funkwahl button:has-text("${wahl}")`).count()) ? page.locator(`#funkwahl button:has-text("${wahl}")`) : page.locator('#funkwahl button'); t += ' ' + await text('#funk'); await b.first().click(); continue; } if (!(await page.locator('#funk:not([hidden]) .fu').count())) break; t += ' ' + await text('#funk'); await page.locator('#funk .fu').click(); } return t; };

// Neues Spiel ohne Führung, drei Stunden Wirtschaft; ein freier Transporter neben der Werft
const id = await page.evaluate(() => {
  const g = window.__game, s = g.state;
  g.ui.modal = null; delete s.guide; g.ui.paused = true;
  for (let i = 0; i < 12; i++) g.step(900);
  s.credits = 2e6; s.gruss = []; s.signale = { list: [], uhr: 1e9, zuletzt: [], erlebt: 0, log: 0 }; s.contracts = [];
  const m = s.ships[0], t = { ...structuredClone(m), id: 'sh-test', name: 'Prüfschiff', cls: 'tuatara' };
  s.ships.push(t);
  Object.assign(t, { home: '', job: null, cargo: null, mode: 'auto', sectorOrder: undefined, orders: [], sector: 'zhin', path: [], phase: 'idle', miningField: undefined });
  const w = g.state.markets['zhin-werft']; if (!w) throw new Error('Werft fehlt');
  g.ui.panel = null; g.refresh();
  return t.id;
});
await ruhe();

// ---------- Station, die man noch nicht kennt ----------
await page.evaluate(() => { const g = window.__game; delete g.state.intel['tkr-wacht']; g.state.sectors = [...new Set([...g.state.sectors, 'tkr'])]; g.ui.sector = 'tkr'; g.ui.selection = { kind: 'npcst', id: 'tkr-wacht' }; g.refresh(); });
await ruhe();
soll(/noch niemand/.test(await text('#card')), 'unbekannte Station: Hinweis fehlt');
soll((await page.locator('#card .fr-ware').count()) > 2, 'unbekannte Station: Waren fehlen');
soll(!/nimmt noch/.test(await text('#card')), 'unbekannte Station verrät Mengen');
await rand('unbekannte Station', '#card, #card .bz, #card .fr-waren');
await foto('unbekannt');

// ---------- Selbst fliegen und andocken ----------
await page.evaluate((sid) => { const g = window.__game, s = g.state.ships.find((x) => x.id === sid); g.ui.sector = 'zhin'; g.ui.selection = { kind: 'ship', id: sid }; const w = document.createElement('i'); void w; s.x = -30; s.z = -30; g.refresh(); }, id);
await ruhe();
await rand('Schiffszeile', '#card .infoline, #card .infoline .btn');
soll((await page.locator('#card .il-txt').boundingBox()).width > 120, 'Schiffsname hat keinen Platz');
await foto('schiff');
await page.locator('#card [data-act="steuern"]').click(); await ruhe(900);
soll(await page.locator('#steuer .sf-stick').isVisible(), 'Steuerknüppel fehlt');
const box = await page.locator('.sf-stick').boundingBox(), vor = await page.evaluate((sid) => { const s = window.__game.state.ships.find((x) => x.id === sid); return [s.x, s.z]; }, id);
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width - 6, box.y + box.height / 2, { steps: 3 });
await page.evaluate(() => { window.__game.ui.paused = false; }); await ruhe(2500);
await foto('fliegen');
const nach = await page.evaluate((sid) => { const s = window.__game.state.ships.find((x) => x.id === sid); return [s.x, s.z]; }, id);
soll(nach[0] > vor[0] + 1 && Math.abs(nach[1] - vor[1]) < 2, `Schiff folgt dem Stick nicht (${vor} → ${nach})`);
await page.mouse.up();
// Stick nach dem Loslassen wieder in der Mitte
soll((await page.evaluate(() => window.__game.state.steuer.dx)) === 0, 'Stick bleibt hängen');
await page.evaluate(async (sid) => { const g = window.__game, s = g.state.ships.find((x) => x.id === sid), o = g.marktOrt('zhin-werft'); s.x = o.x + 5; s.z = o.z + 3; g.refresh(); }, id);
await ruhe(500);
await page.locator('[data-act="steuer-dock"]').click(); await ruhe(700);
await foto('begruessung');
const gruss = await reden();
soll(/Helling|Kabel/.test(gruss), 'Begrüßung der Werft fehlt: ' + gruss.slice(0, 80));
soll((await page.evaluate(() => window.__game.state.kontakte?.['zhin-werft']?.stufe)) === 1, 'Werft kennt uns nach dem Besuch nicht');

// ---------- Stationsblatt ----------
await page.evaluate(() => { const g = window.__game; g.ui.paused = true; g.state.kontakte['zhin-werft'].pkt = 4; const w = g.state.werften['zhin-werft']; for (let i = 0; i < 90 && !(w.bau && Object.keys(w.bau.have).length && g.state.time - w.bau.seit > 1700); i++) g.step(60); w.bau.dein.hullparts = 40; });
await tu('besuch', { key: 'zhin-werft' }); await ruhe(900);
soll(/Sae Zhin/.test(await text('#modal')), 'Person fehlt im Stationsblatt');
soll((await page.locator('.bs-helling .da').count()) === 1, 'Schiff auf der Helling fehlt');
await rand('Stationsblatt', '.besuch, .besuch .sheet-body, .bs-teil, .bs-person, .bs-name h1');
await foto('werft');
await tu('besuch-rede', { key: 'zhin-werft' }); await ruhe(500);
soll((await page.locator('#funkwahl button').count()) >= 3, 'Fragen an die Werft fehlen');
await foto('anfunken');
soll(/Helling|Halle/.test(await reden('Woran')), 'Werft erzählt nicht, woran sie baut');

// ---------- Streife und Handelsposten ----------
await page.evaluate(() => { const g = window.__game, q = g.state.streifen.find((x) => !x.neu && x.ships.length > 1); g.ui.sector = q.sector; q.ships[0].dein = true; g.ui.selection = { kind: 'streife', id: String(q.id) }; g.cam.x = q.x; g.cam.z = q.z + 40; g.cam.zoom = 4; g.ui.follow = undefined; g.state.steuer = undefined; g.refresh(); });
await ruhe(600);
soll((await page.locator('.str-schiff').count()) > 1, 'Streifenkarte zeigt keine Schiffe');
await rand('Streife', '#card, #card p');
await foto('streife');

// ---------- Signal: hinschicken, Begegnung ----------
await page.evaluate((sid) => { const g = window.__game, s = g.state.ships.find((x) => x.id === sid); s.x = 20; s.z = 20; s.anflug = undefined; g.state.signale.list = [{ id: 901, sector: 'zhin', x: 34, z: 40, art: 'havarie', bis: g.state.time + 2000 }]; g.ui.sector = 'zhin'; g.ui.selection = { kind: 'signal', id: '901' }; g.cam.x = 28; g.cam.z = 50; g.cam.zoom = 4; g.refresh(); }, id);
await ruhe(500);
soll(/Unbekanntes Signal/.test(await text('#card')), 'Signalkarte fehlt');
await rand('Signal', '#card, .sg-schiff');
await foto('signal');
await page.locator('.sg-schiff [data-act="signal-hin"]').last().click();
await page.evaluate(() => { const g = window.__game; g.step(60); g.ui.selection = { kind: 'signal', id: '901' }; g.refresh(); }); await ruhe();
await page.locator('[data-act="signal-funk"]').click(); await ruhe(400);
await foto('begegnung');
const geld = await page.evaluate(() => window.__game.state.credits);
soll(/Treibstoff/.test(await reden('Ersatzteile')), 'Gespräch am Signal fehlt');
soll((await page.evaluate(() => window.__game.state.credits)) < geld, 'Ersatzteile kosten nichts');
soll((await page.evaluate(() => window.__game.state.signale.list.length)) === 0, 'Signal bleibt nach der Begegnung stehen');

await browser.close();
if (errors.length) { console.error('FEHLER\n' + errors.join('\n')); process.exit(1); }
console.log(`Unterwegs: alles in Ordnung (${width} × ${height})`);
