// Laden im 3D-Hangar: Ladekasten bei langsamem Netz, Wechsel ohne neue Abrufe, Vorladen im Hintergrund, Umentscheiden mitten im Laden,
// Aussetzer der Verbindung und verlorene Grafikkarte (die 3D-Ansicht kommt von selbst zurück).
// node scripts/hangar3d-laden-shot.mjs <outdir>   (TEIL=wechsel, vorladen, stoerung oder element: nur dieser Teil, sie hängen nicht voneinander ab; DIST=anderer Bau; MESSEN=1: nur Zeiten und längste Pausen ausgeben, für Vorher/Nachher;
// gezeichnet wird dabei nichts, damit die Pausen vom Laden kommen und nicht vom Zeichnen auf dem Prozessor)
import { readdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
import { simTab } from './simNav.mjs';
const out = process.argv[2] ?? '/tmp', messen = process.env.MESSEN === '1', teil = (n) => !process.env.TEIL || process.env.TEIL === n, t00 = Date.now(), errors = [], zeit = (was) => console.log(`${((Date.now() - t00) / 1000).toFixed(0).padStart(3)} s  ${was}`);
const browser = await chromium.launch(launchOpts()), ctx = await browser.newContext({ viewport: { width: 412, height: 758 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), page = await ctx.newPage();
if (messen) await page.addInitScript(() => { window.__nichts = true; for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) WebGL2RenderingContext.prototype[n] = () => undefined; });
// kleine Auflösung: der Testbrowser zeichnet auf dem Prozessor. Lange Pausen des Hauptablaufs mitschreiben
await page.addInitScript(() => { window.__halle3dAufl = 0.15; const raf = window.requestAnimationFrame.bind(window); if (!window.__nichts) window.requestAnimationFrame = (f) => window.setTimeout(() => raf(f), 120); // hier dauert ein Bild fast eine halbe Sekunde: dazwischen Luft lassen wie auf einem echten Gerät
   window.__lang = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lang.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask' }); });
page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (/Shader Error|neuer Versuch/.test(m.text())) errors.push(m.text().slice(0, 300)); });
// Leitung je Datei: verzögert und gezählt; kaputt: so viele Versuche schlagen noch fehl
const eigen = readdirSync(new URL('../src/assets/hangar3d/', import.meta.url)).map((n) => n.replace(/\.\w+$/, '-')), geholt = new Map(), netz = { ms: 0, kaputt: new Map() };
await page.route(/\/assets\/.*\.(bin|jpg|webp)$/, async (r) => { const n = r.request().url().split('/').pop(); if (!eigen.some((x) => n.startsWith(x))) { await r.continue().catch(() => undefined); return; } geholt.set(n, (geholt.get(n) ?? 0) + 1); for (const [k, z] of netz.kaputt) if (n.startsWith(k) && z > 0) { netz.kaputt.set(k, z - 1); await r.abort('connectionreset'); return; } if (netz.ms) await new Promise((f) => setTimeout(f, netz.ms)); await r.continue().catch(() => undefined); });
// Claude-Artifact mit strengen Regeln: Bilder darf die Seite dort womöglich nicht selbst holen, nur als Bildelement zeigen
if (process.env.TEIL === 'element') await page.addInitScript(() => { const f = window.fetch.bind(window); window.fetch = (u, o) => (/\.(jpg|webp)$/.test(String(u)) ? Promise.reject(new TypeError('verboten')) : f(u, o)); });
await page.goto(await distUrl(process.env.DIST)); await page.waitForTimeout(600); await page.click('.start-card[data-kind="mining"]');
await page.evaluate(() => { const g = window.__game; g.state.help = { coachOff: true }; g.ui.modal = { type: 'minigames', level: 1, gear: 1 }; g.refresh(); }); await page.waitForTimeout(300); await simTab(page, 'combat');
const stand = () => page.evaluate(() => { const s = { ...window.__halle3d?.() }; delete s.amZiel; return s; }), ziel = () => page.evaluate(() => window.__halle3d().amZiel()), schiff = () => page.$eval('.hgr', (e) => e.dataset.schiff);
const klick = (w) => page.evaluate((q) => document.querySelector(q).click(), w === 'vor' ? '#modal .hgr-arrow.next' : '#modal .hgr-arrow:not(.next)');
const da = async (name, ms = 60000) => { const t = Date.now(); await page.waitForFunction((n) => { const s = window.__halle3d(); s.amZiel(); return s.steht === n; }, name, { timeout: ms, polling: 100 }).catch(async () => errors.push(`${name} kommt nicht: ${JSON.stringify(await stand()).slice(0, 300)}`)); return Date.now() - t; };
const kasten = () => page.evaluate(() => { const k = document.querySelector('.h3d-lade:not(.h3d-weg)'); return k ? { text: k.innerText.replace(/\s+/g, ' '), balken: +(/scaleX\(([\d.]+)/.exec(k.querySelector('i').style.transform)?.[1] ?? 0) } : null; });
const lang = async (tu) => { await page.evaluate(() => { window.__lang.length = 0; }); await tu(); return page.evaluate(() => Math.max(0, ...window.__lang.map((l) => l[1]))); };

// Erster Aufbau
await page.click('#modal [data-act="loadout-open"]'); await page.waitForSelector('.h3d-an', { timeout: 60000 }); await page.touchscreen.tap(206, 230); await da(await schiff()); zeit('Halle steht'); const A = await schiff();
if (messen) { // gleicher Ablauf für alten und neuen Bau: hin, zurück, wieder hin, dann in Ruhe weiter vorladen lassen
  const pausen = (l) => `längste Pause ${Math.max(0, ...l)} ms, über 50 ms zusammen ${l.reduce((a, b) => a + b, 0)} ms`, liste = () => page.evaluate(() => window.__lang.splice(0).map((q) => q[1])); await liste();
  for (const w of ['vor', 'zurueck', 'vor', 'zurueck']) { const v = [...geholt.values()].reduce((a, b) => a + b, 0), t = Date.now(); await klick(w); const n = await schiff(); await page.waitForFunction((x) => window.__halle3d().steht === x, n, { timeout: 40000, polling: 50 }); console.log(`${w.padEnd(8)} → ${n.padEnd(9)} ${String(Date.now() - t).padStart(5)} ms, ${pausen(await liste())}, ${[...geholt.values()].reduce((a, b) => a + b, 0) - v} Dateien geholt`); await page.waitForTimeout(1500); await liste(); }
  await page.waitForTimeout(12000); console.log('danach in Ruhe:', pausen(await liste())); await browser.close(); process.exit(0);
}
const summe = () => [...geholt.values()].reduce((a, b) => a + b, 0), warte = (ms) => page.waitForTimeout(ms);
if (teil('wechsel')) {
// Langsame Leitung, noch nichts vorgeladen: sofort ein Kasten mit „Bitte warten“, der Balken wächst
netz.ms = 1400; for (let i = 0; i < 3; i++) await klick('vor'); const B = await schiff(); // drei weiter: noch nicht vorgeladen
 await warte(450); const k1 = await kasten(); await page.screenshot({ path: `${out}/h3d-laden.png` }); if (!k1 || !/Bitte warten/.test(k1.text) || !/wird bereitgestellt/.test(k1.text)) errors.push(`Kein Ladekasten beim Wechsel: ${JSON.stringify(k1)}`);
await page.waitForFunction((b) => { const i = document.querySelector('.h3d-lade:not(.h3d-weg) i'); return !i || +(/scaleX\(([\d.]+)/.exec(i.style.transform)?.[1] ?? 0) > b + 0.05; }, k1?.balken ?? 0, { timeout: 20000 }).catch(() => errors.push('Ladebalken wächst nicht'));
const z1 = await da(B); await warte(900); if (await kasten()) errors.push('Ladekasten bleibt stehen'); zeit(`langsamer Wechsel zu ${B} (${z1} ms): ${k1?.text}`);
// Zurück: kein Kasten, kein neuer Abruf
const zumErsten = () => page.evaluate((a) => { for (let i = 0; i < 16 && document.querySelector('#modal .hgr').dataset.schiff !== a; i++) document.querySelector('#modal .hgr-arrow:not(.next)').click(); }, A), von = (n) => [...geholt].filter(([d]) => d.startsWith(n)).reduce((a, [, z]) => a + z, 0), n0 = von(A); await zumErsten(); await warte(400); { const k = await kasten(); if (k) errors.push(`Ladekasten, obwohl das Schiff schon da war: ${JSON.stringify(k)} ${JSON.stringify(await stand())}`); } const z2 = await da(A); if (von(A) !== n0) errors.push(`${A} wurde noch einmal geholt`); zeit(`zurück zu ${A}: ${z2} ms, ohne neuen Abruf`);
// Mitten im Laden umentscheiden: Das überholte Schiff wird nicht abgewartet
netz.ms = 20000; for (let i = 0; i < 4; i++) { await klick('vor'); await warte(120); } const C = await schiff(); await klick('zurueck'); const zu = await schiff(), z3 = await da(zu); if (zu !== B) errors.push(`Blättern landet bei ${zu}`); if (z3 > 18000) errors.push(`Auf ein überholtes Schiff gewartet (${z3} ms)`); zeit(`bei ${C} umentschieden, zurück zu ${zu}: ${z3} ms`); netz.ms = 0;
}
if (teil('vorladen')) {
// Nach etwas Ruhe liegt alles im Arbeitsspeicher, die Nachbarn auch auf der Grafikkarte
await page.waitForFunction(() => window.__halle3d().lager?.vorgeladen, null, { timeout: 90000, polling: 500 }).catch(async () => errors.push(`Vorladen wird nicht fertig: ${JSON.stringify((await stand()).lager).slice(0, 300)}`)); let s = await stand(); zeit(`alles vorgeladen; auf der Grafikkarte: ${s.lager?.karte.join(', ')} (${s.lager?.belegt} MB), ${summe()} Abrufe`);
if ((s.lager?.karte.length ?? 0) < 3) errors.push('Nachbarn liegen nicht auf der Grafikkarte'); if (s.lager?.belegt > 620) errors.push('zu viel auf der Grafikkarte');
const n4 = summe(), l4 = await lang(async () => { await klick('vor'); await warte(350); if (await kasten()) errors.push('Ladekasten trotz Vorladen'); await da(await schiff()); });
await page.evaluate(() => { for (let i = 0; i < 16 && document.querySelector('#modal .hgr').dataset.schiff !== 'dragon'; i++) document.querySelector('#modal .hgr-arrow.next').click(); }); await da('dragon'); if (summe() !== n4) errors.push(`Nach dem Vorladen wird noch geholt (${summe() - n4})`); zeit(`Nachbar und Plattform ohne neuen Abruf, längste Pause beim Nachbarn ${l4} ms`);
// Grafikkarte weg: Kasten, dann steht dasselbe Schiff wieder da, ohne gemaltes Bild und ohne neue Abrufe
await page.evaluate(() => document.querySelector('.h3d-bild').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()); await page.waitForFunction(() => !window.__halle3d().geladen, null, { timeout: 5000 }).catch(() => errors.push('Verlust nicht bemerkt')); await warte(300); if (!(await kasten())) errors.push('Kein Ladekasten beim Neuaufbau');
await page.waitForSelector('.h3d-an', { timeout: 60000 }); await da('dragon'); s = await stand(); if (s.fehler) errors.push('Nach Verlust der Grafikkarte nur noch 2D'); if (summe() !== n4) errors.push('Neuaufbau holt Dateien neu'); zeit('nach Verlust der Grafikkarte wieder aufgebaut');
}
if (teil('stoerung')) {
// Die Verbindung reißt ab, während ein Schiff lädt: Der Wechsel versucht es weiter, es bleibt bei 3D
for (const n of ['wolf-farbe', 'wolf-form']) netz.kaputt.set(n, 999);
await page.evaluate(() => { for (let i = 0; i < 16 && document.querySelector('#modal .hgr').dataset.schiff !== 'wolf'; i++) document.querySelector('#modal .hgr-arrow.next').click(); }); const D = await schiff(); await klick('zurueck'); await klick('vor'); let k6 = null; for (let i = 0; i < 40 && !/stockt/.test(k6?.text ?? ''); i++) { await warte(150); k6 = await kasten(); } if (!/stockt/.test(k6?.text ?? '')) errors.push(`Kein Hinweis auf die Verbindung (${k6?.text})`); await page.screenshot({ path: `${out}/h3d-stockt.png` }); if ((await stand()).fehler) errors.push('Ohne Verbindung wird auf 2D umgeschaltet'); netz.kaputt.clear();
await da(D); let s = await stand(); if (s.fehler || !(await page.$('.h3d-bild'))) errors.push('Nach Aussetzer der Verbindung nur noch 2D'); zeit(`Verbindung mehrfach abgerissen, ${D} steht trotzdem; Hinweis: ${k6?.text}`);
// Hangar zu und wieder auf: sofort da
await page.evaluate(() => document.querySelector('#modal .hgr-back').click()); await warte(700); const t7 = Date.now(); await page.click('#modal [data-act="loadout-open"]'); await page.waitForSelector('.h3d-an', { timeout: 20000 }); const z7 = Date.now() - t7; if (z7 > 6000) errors.push(`Wieder öffnen dauert ${z7} ms`); zeit(`wieder geöffnet nach ${z7} ms`);
}
if (process.env.TEIL === 'element') { await klick('vor'); const n = await schiff(); await da(n); if ((await stand()).fehler || !(await page.$('.h3d-bild'))) errors.push('Ohne fetch für Bilder nur noch 2D'); zeit(`${n} steht, Bilder kamen über Bildelemente`); }
console.log(JSON.stringify(await stand()).slice(0, 400)); await browser.close();
if (errors.length) { console.error('Fehler:\n' + errors.join('\n')); process.exit(1); } console.log('Laden im 3D-Hangar: in Ordnung');
