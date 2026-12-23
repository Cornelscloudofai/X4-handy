// Flugbuch und Sterne je Schiff: node scripts/flugbuch-shot.mjs <ordner>  (DIST= für einen anderen Stand)
// Fliegt eine echte Runde bis zum Endbildschirm, prüft den Eintrag, die Stufenknöpfe nach Schiffswechsel und den Rückweg.
import { chromium } from 'playwright'; import { distUrl } from './serve.mjs';
const out = process.argv[2] ?? '.', b = await chromium.launch(), url = await distUrl(process.env.DIST), err = [];
const c = await b.newContext({ viewport: { width: 412, height: 860 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage();
p.on('pageerror', (e) => err.push(e.message));
const ok = (q, t) => { if (!q) err.push(t); console.log(q ? 'ok  ' : 'FEHLT', t); };
await p.addInitScript(() => {
  localStorage.setItem('x4-sektorbau-prolog', '1');
  if (localStorage.getItem('x4-sektorbau-flugbuch')) return;
  const f = (stars, points, n, wins, how, hull, first, last) => ({ stars, points, hull, n, wins, how, first, last });
  localStorage.setItem('x4-sektorbau-flugbuch', JSON.stringify({
    'mamba|pirates@station|1|normal': f(3, 2140, 2, 2, { geschafft: 2 }, 0.82, '2026-12-14', '2026-12-15'), 'mamba|pirates@station|2|normal': f(2, 2610, 3, 1, { geschafft: 1, gescheitert: 2 }, 0.41, '2026-12-16', '2026-12-18'), 'mamba|pirates@station|3|normal': f(0, 900, 1, 0, { gescheitert: 1 }, null, null, '2026-12-18'),
    'mamba|xenon|1|normal': f(3, 1800, 1, 1, { geschafft: 1 }, 0.9, '2026-12-12', '2026-12-12'), 'mamba|duell@richtmass|1|normal': f(3, 4120, 2, 2, { aufgebracht: 1, 'zerstört': 1 }, 0.66, '2026-12-19', '2026-12-20'),
    'mamba|pirates@ueberleben|3|endless': f(1, 18400, 4, 1, { gescheitert: 4 }, null, null, '2026-12-20'),
    'dragon|pirates@station|1|normal': f(3, 2390, 1, 1, { geschafft: 1 }, 0.95, '2026-12-17', '2026-12-17'), 'dragon|pirates@station|3|normal': f(3, 4010, 2, 2, { geschafft: 2 }, 0.77, '2026-12-20', '2026-12-21'), 'dragon|duell@senkblei|3|normal': f(3, 5230, 3, 2, { aufgebracht: 1, 'zerstört': 1, 'Schiff verloren': 1 }, 0.58, '2026-12-20', '2026-12-22'),
  }));
});
await p.goto(url); await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
await p.evaluate(() => { const g = window.__game; g.ui.modal = { type: 'minigames', tab: 'combat' }; g.refresh(); });
const shot = (n) => p.waitForTimeout(500).then(() => p.screenshot({ path: `${out}/${n}.png` }));
const txt = (q) => p.locator(q).first().innerText();
// Übersicht → Flugbuch → Zeile → Einsatz
ok((await txt('#modal')).includes('Welches Schiff hat was geschafft?'), 'Einstieg auf dem Kampf-Reiter');
await p.click('#modal .row[data-act="fb-open"]'); await p.click('#modal .fb-ships [data-ship="mamba"]');
await p.click('#modal .fb-row [data-key="pirates@station"]');
ok((await txt('#modal .fb-more')).includes("2× gescheitert"), 'Einzelheiten je Stufe mit Ausgängen'); await shot('schiff');
ok(await p.evaluate(() => { const m = document.querySelector('#modal .fb'); return m.scrollWidth <= m.clientWidth + 1; }), 'nichts ragt seitlich heraus');
await p.click('#modal [data-act="fb-view"][data-view="einsatz"]'); ok((await p.locator('#modal .fb-chip.top').count()) >= 3, 'Nach Einsatz: bestes Schiff hervorgehoben'); await shot('einsatz');
await p.click('#modal [data-act="fb-view"][data-view="schiff"]'); await p.click('#modal .fb-ships [data-ship="mamba"]'); await p.click('#modal .fb-row [data-key="pirates@station"]'); await p.click('#modal [data-act="fb-fly"]');
const stars = () => p.locator('#modal .sim-lv .mg-best').evaluateAll((L) => L.map((q) => `${q.querySelectorAll('.on').length}/${q.querySelectorAll('.alt').length}`).join(' '));
ok((await stars()).startsWith('3/0 2/0 0/3'), `Stufenknöpfe mit der Mamba: ${await stars()}`);
ok(await p.locator('#modal .sim-lv.on b').innerText() === '2', 'öffnet auf der ersten Stufe ohne drei Sterne'); await p.click('#modal .sim-lv[data-level="3"]'); await shot('wahl');
// echte Runde: sofort gewonnen
const fly = async (stars) => { await p.click('#modal .sim-start'); await p.click('[data-mg="start"]'); await p.waitForFunction(() => window.__mg?.game, null, { timeout: 30000 }); await p.waitForTimeout(400);
  await p.evaluate((n) => { const g = window.__mg.game, r = g.abort(); g.result = () => ({ ...r, success: n > 0, stars: n, points: 3000, headline: 'Testrunde', hullLeft: 0.5 }); }, stars); await p.waitForSelector('.mg-card.end', { timeout: 20000 }); };
await fly(2); ok((await txt('.mg-card.end')).includes('Stufe 3 zum ersten Mal mit Mamba geschafft'), 'Endbildschirm nennt den ersten Erfolg'); await shot('ende');
await p.click('[data-mg="quit"]'); await p.waitForTimeout(400); ok((await stars()).startsWith('3/0 2/0 2/1'), `nach der Runde: ${await stars()}`);
await p.locator('#modal .fb-chip[data-ship="dragon"]').click(); ok((await txt('#modal .fb-hero')).includes('Dragon') && (await p.locator('#modal .fb-row.on').count()) === 1, 'Schiff antippen öffnet seine Seite an der richtigen Zeile');
await p.click('#modal [data-act="fb-back"]'); ok((await p.locator('#modal .sim-levels').count()) === 1, 'Zurück führt zum Einsatz');
// Schweres Gefecht: Sterne je Gegner
await p.evaluate(() => { localStorage.setItem('x4-sektorbau-duell-schiff', 'dragon'); localStorage.setItem('x4-sektorbau-duell-gegner', 'senkblei'); const g = window.__game; g.ui.modal = { type: 'mgGame', kind: 'duell', level: 1 }; g.refresh(); });
ok((await stars()).split(' ')[0] === '0/0' && (await txt('#modal .sim-lv-info')).includes('gegen Senkblei'), `Gefecht: Sterne gegen den gewählten Gegner (${await stars()})`); await shot('gefecht');
// Aufgabe: vom Kärtchen aus losfliegen, gewinnen, neue Fähigkeit bekommen, einbauen, Strich am Rumpf
await p.evaluate(() => { localStorage.setItem('x4-sektorbau-duell-film', 'aus'); const g = window.__game; g.ui.modal = { type: 'flugbuch', view: 'schiff', ship: 'mamba' }; g.refresh(); });
await p.click('#modal [data-act="dq-fly"][data-id="mamba2"]'); ok((await txt('#modal .dh-foes .on')).includes('Senkblei'), 'Aufgabe stellt Schiff, Gegner und Stufe ein');
await p.click('#modal .sim-start'); await p.click('[data-mg="start"]'); await p.waitForFunction(() => window.__mg?.game?.sim, null, { timeout: 30000 }); await p.waitForTimeout(400);
await p.evaluate(() => { const g = window.__mg.game, s = g.sim; g.film = null; s.open = true; s.ask = null; s.openAt = s.t; s.kill(s.e); for (let i = 0; i < 480; i++) g.update(1 / 60); });
await p.waitForSelector('.mg-card.end', { timeout: 20000 }); ok((await txt('.mg-card.end')).includes('Neue Fähigkeit für Mamba: Antrieb aus'), 'Endbildschirm zeigt die neue Fähigkeit'); await shot('aufgabe');
await p.click('[data-mg="quit"]'); await p.evaluate(() => { const g = window.__game; g.ui.modal = { type: 'flugbuch', view: 'schiff', ship: 'mamba' }; g.refresh(); });
await p.click('#modal [data-act="dq-use"]'); ok(await p.evaluate(() => JSON.parse(localStorage.getItem('x4-sektorbau-duell-waffen-mamba')).special === 'stille'), 'Fähigkeit eingebaut');
await p.waitForFunction(() => document.querySelector('#modal .fb-hero img')?.src.startsWith('data:'), null, { timeout: 10000 }).then(() => ok(true, 'Schiffsbild trägt Striche und Bemalung'), () => ok(false, 'Schiffsbild trägt Striche und Bemalung')); await shot('strich');
console.log(err.length ? `FEHLER: ${err.join(' | ')}` : 'alles in Ordnung'); await b.close(); process.exit(err.length ? 1 : 0);
