// Mengen, Handelscomputer und Forschung im echten Browser: Forschung kaufen und abwarten, Flugplan mit Kasten, Stationsblätter, Warenseite.
// node scripts/wirtschaft-shot.mjs <ordner> [breite] [hoehe] [klar|bord] – bricht mit Fehler ab, wenn etwas fehlt oder über den Rand läuft.
// FOTOS=0 ohne Bilder, DIST=<ordner> für einen anderen Bau
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';

const out = process.argv[2] ?? '.', width = Number(process.argv[3] ?? 412), height = Number(process.argv[4] ?? 758), stil = process.argv[5] ?? 'klar';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOpts()), errors = [];
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
page.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 400)));
await page.addInitScript((s) => { try { localStorage.setItem('x4-sektorbau-flugplan-stil', s); } catch { /* egal */ } }, stil);
await page.goto(await distUrl(process.env.DIST || undefined));
await page.waitForSelector('.start-card[data-kind="mining"]', { timeout: 15000 });
await page.click('.start-card[data-kind="mining"]');
await page.waitForFunction(() => window.__game?.state?.ships.length, null, { timeout: 15000 });
await page.waitForTimeout(1200);
// Neues Spiel (knappe Märkte) ohne Führung, sechs Stunden Wirtschaft, Nachbarn bekannt, ein freier Transporter; die Zeit steht
const { trader } = await page.evaluate(() => {
  const g = window.__game, s = g.state;
  g.ui.modal = null; delete s.guide; g.speed = 0;
  for (let i = 0; i < 24; i++) g.step(900);
  s.credits = 3e6; s.totals.fahrten = 60;
  s.sectors = [...new Set([...s.sectors, 'tkr', 'rhy', 'hoa', 'cascade'])];
  const m = s.ships.find((x) => x.cls.endsWith('_min')), t = { ...structuredClone(m), id: 'sh-test', name: 'Prüfschiff', cls: 'tuatara' };
  s.ships.push(t);
  Object.assign(t, { home: '', job: null, cargo: null, mode: 'auto', route: undefined, sectorOrder: undefined, orders: [] });
  g.ui.panel = null; g.ui.modal = null; g.refresh();
  return { trader: t.id };
});
let nr = 0;
const ruhe = (ms = 500) => page.waitForTimeout(ms);
const foto = async (n) => { if (process.env.FOTOS !== '0') await page.screenshot({ path: `${out}/wirtschaft-${width}-${stil}-${++nr}-${n}.png` }); };
const soll = (ok, was) => { if (!ok) errors.push(was); };
const tu = (act, data = {}) => page.evaluate(([a, d]) => { const b = document.createElement('button'); b.dataset.act = a; Object.assign(b.dataset, d); document.getElementById('app').append(b); b.click(); b.remove(); }, [act, data]);
const klick = async (sel) => { try { await page.locator(sel).first().click({ timeout: 3000 }); await ruhe(150); } catch { errors.push('nicht antippbar: ' + sel); } };
const text = async (sel) => (await page.locator(sel).allTextContents()).join(' ').replace(/\s+/g, ' ');
/** Läuft etwas seitlich aus dem Blatt oder dem Plan? */
const rand = async (wo, sel) => { const l = await page.evaluate((q) => [...document.querySelectorAll(q)].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'auto' && getComputedStyle(e).overflowX !== 'scroll').map((e) => `${e.className}: ${e.textContent.trim().slice(0, 60)}`), sel); soll(!l.length, `${wo}: läuft über den Rand: ${l.slice(0, 4).join(' | ')}`);
  const q = await page.evaluate(() => [...document.querySelectorAll('#panel, #panel *')].filter((e) => e.scrollLeft > 0 && !e.closest('.tabs, .chips')).map((e) => `${e.tagName}#${e.id}.${e.className} um ${e.scrollLeft} (${e.scrollWidth} statt ${e.clientWidth})`)); soll(!q.length, `${wo}: seitlich verrutscht: ${q.join(' | ')}`); };
const RAND = '#panel .row, #panel .box, #panel .fo, #panel .gl-zeile, .fp, .fp-rechner, .fz';
const zeig = async (sel) => { await page.evaluate((q) => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel); await ruhe(200); };

// ---------- Forschung unter „Handel“ ----------
await tu('open-market', { id: 'zhin' }); await ruhe();
soll(/Handelscomputer/.test(await text('#forschung')), 'Forschung fehlt unter Handel');
soll(!/je Stunde/.test(await text('#panel .row')), 'Umsatz steht schon vor der Forschung da');
await zeig('#forschung'); await foto('forschung'); await rand('Forschung', RAND);
await klick('#forschung [data-act="forsche"]');
soll(/Fertig in/.test(await text('#forschung')), 'Forschung läuft nicht an');
await foto('laeuft');
await page.evaluate(() => { const g = window.__game; g.step(601); g.refresh(); }); await ruhe();
soll((await page.evaluate(() => window.__game.state.forschung?.fertig?.join())) === 'computer', 'Handelscomputer wird nicht fertig');
soll(/je Stunde/.test(await text('#panel')), 'nach der Forschung fehlen die Zahlen je Stunde');
await zeig('#panel .row'); await rand('Handel', RAND); await foto('handel');

// ---------- Flugplan ----------
await tu('closepanel'); await page.evaluate(() => { const g = window.__game; g.ui.panel = null; g.refresh(); });
await tu('fp-auf', { id: trader, ware: 'hullparts', oft: '1' }); await ruhe(900);
const auto = await page.evaluate(() => { const f = window.__game.ui.fp; return f && { von: f.von, nach: f.nach }; });
soll(auto, 'Flugplan geht nicht auf');
await foto('plan');
await klick('.fw[data-k="nach"]'); await ruhe(700);
soll((await page.locator('.sl-mg').count()) > 0, 'keine Mengen auf den Kartenschildern');
await foto('karte');
// Liste der Orte: eigene Stationen stehen mit darin und haben keinen Umsatz
if (await page.locator('.fp-sicht button').count()) { await klick('.fp-sicht button:has-text("Liste")'); await ruhe(400); }
soll((await page.locator('.fz .takt').count()) > 0, 'Ortsliste zeigt keinen Umsatz je Stunde');
soll((await page.locator('.fz.eigen').count()) > 0, 'eigene Station fehlt in der Ortsliste');
await rand('Ortsliste', RAND); await foto('liste');
await tu('fp-auf', { id: trader, ware: 'hullparts', von: 'zhin-huette', nach: 'zhin-werft', oft: '1' }); await ruhe(900);
soll(/je Stunde/.test(await text('.fp-rechner')), 'Kasten des Handelscomputers fehlt');
await zeig('.fp-rechner'); await rand('Flugplan', RAND); await foto('rechner');
await page.evaluate(() => { const g = window.__game; g.ui.fp = null; g.refresh(); });

// ---------- Blätter ----------
await tu('open-ware', { id: 'claytronics' }); await ruhe();
soll(/Hier wird es hergestellt/.test(await text('#panel')), 'Warenseite zeigt den Hersteller nicht');
await zeig('#panel .kette, #panel h3'); await rand('Warenseite', RAND); await foto('claytronik');
await page.evaluate(() => { window.__game.state.totals.fahrten = 60; });
await tu('forsche', { id: 'funk' });
await page.evaluate(() => { const g = window.__game; g.step(1801); g.ui.panel = null; g.refresh(); });
await tu('open-market', { id: 'zhin' }); await ruhe();
soll(/Wem auf Dauer etwas fehlt/.test(await text('#panel')), 'Liste „Wem auf Dauer etwas fehlt“ fehlt');
await page.evaluate(() => [...document.querySelectorAll('#panel h3')].find((h) => /auf Dauer/.test(h.textContent))?.scrollIntoView()); await ruhe(200);
await rand('Lücken', RAND); await foto('luecken');
const l = page.locator('#panel .gl-zeile[data-key^="l-"]').first();
if (await l.count()) { const d = await l.evaluate((e) => ({ ...e.dataset })); await l.click(); await ruhe(900); const f = await page.evaluate(() => window.__game.ui.fp); soll(f?.ware === d.ware && f.von === d.von && f.nach[0] === d.nach && f.oft, 'Lücke öffnet nicht den passenden Flugplan'); await foto('luecke-plan'); }
else errors.push('keine Zeile in „Wem auf Dauer etwas fehlt“');
await page.evaluate(() => { const g = window.__game; g.ui.fp = null; g.refresh(); });
for (const [art, id] of [['npcst', 'zhin-huette'], ['npcst', 'zhin-sonne'], ['trade', 'zhin']]) {
  await page.evaluate(([a, i]) => { const g = window.__game; g.ui.view = 'sector'; g.ui.sector = 'zhin'; g.ui.selection = { kind: a, id: i }; g.refresh(); }, [art, id]); await ruhe(400);
  soll((await text('#card')).length > 30, `Karte ${id} leer`);
  await foto('karte-' + id);
}
console.log(errors.length ? 'FEHLER\n' + errors.join('\n') : `Wirtschaft ${width}×${height} ${stil}: in Ordnung`);
await browser.close();
process.exit(errors.length ? 1 : 0);
