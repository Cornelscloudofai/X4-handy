// Geführter Anfang im echten Browser: spielt alle Kapitel mit Vesh und Nim durch, indem es tut, was gesagt wird.
// node scripts/fuehrung-shot.mjs <ordner> [breite] [hoehe] [stil] – bricht mit Fehler ab, wenn ein Schritt hängen bleibt.
// Zu Beginn jedes Kapitels legt es den Spielstand als stand-<kapitel>.json in den Ordner. Mit STAND=<datei> geht es dort weiter,
// mit BIS=<kapitel> hört es dort auf – so lassen sich Abschnitte einzeln und gleichzeitig prüfen. FOTOS=0 ohne Bilder, TEXT=1 mit Gesprächen
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';

const out = process.argv[2] ?? '.', width = Number(process.argv[3] ?? 412), height = Number(process.argv[4] ?? 758), stil = process.argv[5] ?? 'klar';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 400)));
await page.addInitScript((s) => { try { localStorage.setItem('x4-sektorbau-flugplan-stil', s); } catch { /* egal */ } }, stil);
const stand = process.env.STAND ? readFileSync(process.env.STAND, 'utf8') : null;
if (stand) await page.addInitScript((t) => { localStorage.setItem('x4-sektorbau-save-v1', t); }, stand);
await page.goto(await distUrl(process.env.DIST || undefined));
if (stand) await page.waitForFunction(() => window.__game?.state?.guide, null, { timeout: 15000 });
else {
  await page.waitForSelector('.start-card[data-kind="zhin"]', { timeout: 15000 });
  await page.click('.start-card[data-kind="zhin"]');
}
await page.waitForTimeout(stand ? 1200 : 2200);
await page.evaluate(() => { const g = window.__game; if (g.ui.modal) { g.ui.modal = null; g.refresh(); } });

const lage = () => page.evaluate(() => {
  const g = window.__game, s = g.state, f = document.getElementById('funk'), r = document.getElementById('funkring'), b = f.hidden ? null : f.firstElementChild;
  const box = r.hidden ? null : r.getBoundingClientRect();
  return {
    kap: s.story.id, wer: b?.querySelector('b')?.textContent ?? '', text: b?.querySelector('.fu-text')?.textContent ?? '', rede: !!b?.classList.contains('rede'),
    wahl: !document.getElementById('funkwahl').hidden, ring: box ? [box.left + box.width / 2, box.top + box.height / 2] : null, rund: r.classList.contains('rund'),
    fp: g.ui.fp ? { ware: g.ui.fp.ware, von: g.ui.fp.von, nach: g.ui.fp.nach, oft: g.ui.fp.oft, ship: g.ui.fp.ship, suche: g.ui.fp.suche } : null, panel: g.ui.panel?.type ?? '', modal: g.ui.modal?.type ?? '', cr: Math.round(s.credits), t: Math.round(s.time),
    ships: s.ships.map((x) => x.id), fahrten: s.ships.map((x) => x.fahrten ?? []), open: s.guide?.open ?? [], funkUnten: b?.getBoundingClientRect().bottom ?? 0,
  };
});
const schild = async (ort) => page.evaluate((o) => { const g = window.__game; const el = document.querySelector(`[data-sid="${CSS.escape(o)}"]`); if (!el || el.style.visibility === 'hidden') return null; const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, ort);
let alt = '', haengt = 0, bild = 0;
const fotos = process.env.FOTOS !== '0';
const zahl = {};
const foto = async (n) => { zahl[n] = (zahl[n] ?? 0) + 1; if (fotos && zahl[n] <= 4) await page.screenshot({ path: `${out}/fuehrung-${String(++bild).padStart(2, '0')}-${n}.png` }); };
const kapGesehen = new Set();
const t0 = Date.now();
const klick = async (sel) => { try { await page.locator(sel).first().click({ timeout: 2500 }); return true; } catch { return false; } };
// Auf der Karte wählen: billigster Verkäufer, bester Käufer (Schilder antippen, wie es ein Mensch täte)
const waehleOrt = async (art) => {
  const q = await page.evaluate((a) => [...document.querySelectorAll(`.sl.${a}`)].filter((e) => e.style.visibility !== 'hidden' && !e.classList.contains('gew')).map((e) => ({ id: e.dataset.sid, p: Number((e.querySelector('b')?.textContent ?? e.textContent).replace(/[^\d]/g, '')) })), art);
  if (!q.length) return false;
  q.sort((a, b) => (art === 'kauf' ? a.p - b.p : b.p - a.p));
  const p = await schild(q[0].id);
  if (!p) return false;
  await page.mouse.click(p[0], p[1]);
  return true;
};
const ZIEL = process.env.BIS ?? 'refinery';
let naechste = 10, andere = false;
// acht Kapitel brauchen allein rund 80 s, neben einer zweiten Prüfung deutlich länger; Hängenbleiben erkennt `haengt`, nicht die Uhr
const GRENZE = Number(process.env.SEK ?? 300) * 1000;
while (Date.now() - t0 < GRENZE) {
  const l = await lage();
  if (l.kap === ZIEL && ZIEL !== 'refinery') { kapGesehen.add(l.kap); writeFileSync(`${out}/stand-${l.kap}.json`, await page.evaluate(() => JSON.stringify(window.__game.state))); break; }
  if (l.text && l.text !== alt) { if (process.env.TEXT) console.log(`${Math.round((Date.now() - t0) / 1000)}s ${l.kap} ${l.wer}: ${l.text}`); alt = l.text; haengt = 0; if (!kapGesehen.has(l.kap)) { kapGesehen.add(l.kap); writeFileSync(`${out}/stand-${l.kap}.json`, await page.evaluate(() => JSON.stringify(window.__game.state))); await foto(l.kap); } } else haengt++;
  if (l.kap === ZIEL && !l.rede && !l.wahl) { await foto('ende'); break; }
  if (haengt > (['z-allein', 'z-drittes', 'refinery'].includes(l.kap) ? 400 : 60)) { errors.push(`hängt in ${l.kap}: ${l.text} · ${JSON.stringify(l.fp)} · Blatt ${l.panel} · Fenster ${l.modal}`);
    // Beim Hängen immer festhalten, was zu sehen war: Bild, Spielstand, Ort von Kreis, Schiff und Kamera
    errors.push('Lage: ' + await page.evaluate(() => { const g = window.__game, x = g.state.ships[0], q = document.getElementById('funkring'), r = q.getBoundingClientRect(); return JSON.stringify({ ring: q.hidden ? null : [r.left, r.top, r.width].map(Math.round), schiff: [x.x, x.z].map(Math.round), sektor: [x.sector, g.ui.sector, g.ui.view], bild: g.cam.toScreen(x.x, x.z).map(Math.round), cam: [g.cam.x, g.cam.z, g.cam.zoom].map((v) => +v.toFixed(2)), fahrt: g.cam.target ?? null, mitte: q.hidden ? null : document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).slice(0, 4).map((e) => e.id || e.className || e.tagName) }); }));
    await page.screenshot({ path: `${out}/fuehrung-haengt.png` }); writeFileSync(`${out}/stand-haengt.json`, await page.evaluate(() => JSON.stringify(window.__game.state))); break; }
  if (process.env.TEXT && Date.now() - t0 > naechste * 1000) { naechste += 10; writeFileSync(`${out}/stand-jetzt.json`, await page.evaluate(() => JSON.stringify(window.__game.state))); console.log(`${Math.round((Date.now() - t0) / 1000)}s … ${Math.round(l.t / 60)} min, ${l.cr} Cr, Fahrten ${l.fahrten.map((f) => f.length).join('/')}, Blatt ${l.panel}, Plan ${JSON.stringify(l.fp)}`); }
  if (l.wahl) { await foto('wahl'); await klick('#funkwahl button'); }
  else if (l.rede) await klick('#funk .fu.rede');
  else if (l.fp) {
    const fp = l.fp;
    if (l.text.includes('etwas anderes aussuchen') && l.ring) { andere = true; await foto('andere'); await page.mouse.click(l.ring[0], l.ring[1]); await page.waitForTimeout(300); continue; }
    if (!fp.ware && l.kap === 'refinery' && l.cr > 9000 && (await page.locator('#flugplan .fk.bau').count())) { await foto('bau'); await klick('#flugplan .fk.bau'); }
    else if (!fp.ware) {
      const ware = l.kap !== 'z-erste' && l.kap !== 'z-immer' ? 'hullparts' : 'energycells';
      if (l.kap === 'z-erste' || l.kap === 'z-zwei') await foto('waren');
      // Bringt die übliche Ware nichts: die nehmen, die vorn steht (dort bleibt am meisten übrig)
      if (andere || !(await klick(`#flugplan .fk[data-ware="${ware}"]`))) { andere = false; await klick(`#flugplan .fk:not([data-ware="${ware}"])`); }
    } else if (!fp.von) await waehleOrt('kauf');
    else if (!fp.nach.length) { await foto('ziele'); await waehleOrt('verkauf'); }
    else if (l.kap === 'z-immer' && !fp.oft) { await foto('einmal'); await klick('#flugplan .fw[data-k="oft"]'); }
    else if (l.kap === 'z-voll' && fp.nach.length < 2 && l.text.includes('Weiterer Käufer')) await klick('#flugplan [data-act="fp-dazu"]');
    else if (fp.suche === 'von') await waehleOrt('kauf');
    else if (fp.suche && !l.text.includes('zweites gelbes')) await waehleOrt('verkauf');
    else if (l.kap === 'z-voll' && fp.nach.length < 2 && l.text.includes('zweites gelbes')) { await page.waitForTimeout(600); await foto('zweiter'); await waehleOrt('verkauf'); }
    else { await foto('plan'); if (!(await klick('#flugplan .fp-los'))) errors.push('Losfliegen fehlt: ' + JSON.stringify(fp)); }
  } else if (l.modal) {
    // Schiff kaufen
    await foto('fenster-' + l.modal);
    if (l.modal === 'buyShip' && (l.cr < 284000 || l.kap === 'refinery')) await klick('#modal [data-act="modal-close"]');
    else if (l.modal === 'buyShip') { if (!(await klick('#modal [data-act="buyship"][data-cls="tuatara"]'))) { await klick('#modal [data-act="buyship-sel"][data-cls="tuatara"]'); await page.waitForTimeout(300); await klick('#modal [data-act="buyship"][data-cls="tuatara"]'); } }
    else if (l.modal === 'modules' && !(await page.evaluate(() => { const s = window.__game.state.stations[0]; return s.build || s.queue.length; }))) await klick('#modal [data-act="queue"][data-def="prod_refinedmetals"]');
    else await klick('#modal [data-act="modal-close"]');
  } else if (l.ring) { await page.mouse.click(l.ring[0], l.ring[1]); }
  else if (l.kap === 'z-drittes' && l.cr >= 284000) {
    if (l.panel !== 'fleet') await klick('#nav [data-tab="fleet"]'); else await klick('#panel [data-act="buyship-modal"]');
  } else {
    // Warten: Zeit schneller laufen lassen, bei „allein“ wartenden Schiffen neue Geschäfte geben
    await page.evaluate((k) => { const g = window.__game; g.step(k); g.refresh(); }, ['z-allein', 'z-drittes', 'refinery'].includes(l.kap) ? 150 : 45);
    if (l.kap === 'refinery' && haengt % 3 === 2) { const bau = await page.evaluate(() => { const g = window.__game, s = g.state, x = s.ships.find((y) => !y.job && !y.cargo && !y.orders?.length); if (!x || s.stations[0].modules.some((m) => m.def === 'prod_refinedmetals')) return false; g.ui.panel = null; g.openPanel('ship', x.id); return true; }); if (bau) { await page.waitForTimeout(150); await klick('#panel [data-act="fp-auf"]'); await page.waitForTimeout(150); if ((await lage()).fp?.ware) await klick('#flugplan .fw[data-k="ware"]'); await page.waitForTimeout(150); if (l.cr <= 9000 || !(await page.locator('#flugplan .fk.bau').count())) await klick('#flugplan .fk:not(.bau)'); } }
    if (['z-allein', 'z-drittes'].includes(l.kap) && haengt % 3 === 2) {
      if (l.panel !== 'market') { await klick('#nav [data-tab="market"]'); await page.waitForTimeout(250); }
      // eine Ware nehmen, die noch keiner fliegt
      if (!(await klick('#panel .gs-zeile:not(:has-text("Fliegt schon"))'))) await klick('#panel .gs-zeile');
    }
  }
  await page.waitForTimeout(180);
}
const e = await lage();
if (e.kap !== ZIEL && !errors.length) errors.push('Zeit abgelaufen in ' + e.kap);
// Nichts darf über den Rand ragen, Funk und Blatt dürfen sich nicht überdecken
await page.click('#nav [data-tab="fleet"]').catch(() => undefined);
await page.waitForTimeout(500);
const ueber = await page.evaluate(() => { const f = document.getElementById('funk'), p = document.getElementById('panel'); return { breit: document.documentElement.scrollWidth > innerWidth + 1, deckt: !f.hidden && !p.hidden && f.firstElementChild.getBoundingClientRect().bottom > p.getBoundingClientRect().top + 2 && f.firstElementChild.getBoundingClientRect().right > p.getBoundingClientRect().left + 2 }; });
if (ueber.breit) errors.push('Seite ist breiter als der Bildschirm');
if (ueber.deckt) errors.push('Funk verdeckt das Blatt');
console.log(`Kapitel: ${[...kapGesehen].join(', ')} · ${Math.round((Date.now() - t0) / 1000)} s · Spielzeit ${Math.round(e.t / 60)} min · ${e.cr} Cr · offen: ${e.open.join(', ')}`);
await browser.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
