// Spielbaren Anfang „Der Angriff auf Zhin“ prüfen: Willkommen → „Wache antreten“ → Nachtwache bis zur Stille → Szene „Elf
// Wochen später“ → Schiffswahl → Spielstand merkt sich die Abschüsse; dazu Pause mit Gesprächsverlauf, Lesezeichen und der Eintrag im
// Simulator. Überspringen darf er sich nirgends lassen.
// node scripts/prolog-shot.mjs <outdir> [--quer] [--bilder dock3,still+7]   (--bilder: nur Bilder zu diesen Momenten, siehe WANN)
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
const out = process.argv[2], quer = process.argv.includes('--quer');
const i = process.argv.indexOf('--bilder'), only = i > 0 ? process.argv[i + 1].split(',') : null;
/** Momente des Drehbuchs: Bedingung (p = Prolog, g = Kampf); „+n“ dahinter = n Sekunden später */
const WANN = {
  t: 'true', frei: '!p.locked', nim: 'p.hud.lampHint', gruss: 'p.wink > 0.8', streben: 'g.rocks.length > 0', name: 'p.hud.ask', gemalt: 'p.painted > 5', wrack: 'p.spots.length > 0', klopfen: 'p.hud.tally >= 6', alarm: 'p.akt === 2 && p.hud.tally > 10 && p.hud.ask',
  tor: 'p.akt === 3 && p.open > 0.5', sucher: 'p.scout', angriff: 'p.contacts >= 4', karrak: 'p.contacts >= 7', schwer: 'p.contacts >= 10', dock3: 'g.wards[3].dead', dren: 'p.dive', rohr: 'p.hud.bar', schuss: 'p.akt === 4 && g.rails.length > 20 && p.power < 0.5', jubel: 'p.party > 0',
  gross: 'p.contacts >= 11', kapseln: 'p.hud.pods && p.hud.pods[0] > 2', laden: 'p.charge > 0.5', dock2: 'g.wards[2].dead', still: 'p.still', sucht: 'p.hunt', schild: 'p.wrack', acht: 'p.sos', fenster: 'p.windows > 6', schiff: 'p.far && p.far.ship > 0.6',
};
const momente = only ?? ['t+4', 'nim+2', 'name+2', 'wrack+3', 'sucher+5', 'angriff+0.7', 'dren+2', 'gross+3.4', 'laden', 'sucht+4', 'fenster'];
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: quer ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: only ? 2 : 1, hasTouch: true, isMobile: true });
const errors = [], fail = (m) => errors.push(m);
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => { if (!localStorage.getItem('x4-sektorbau-steuerung')) localStorage.setItem('x4-sektorbau-steuerung', 'zwei'); });
await page.goto((await distUrl()) + '?welcome=1');
await page.waitForTimeout(900);
if (!(await page.locator('#modal .wl-story').count())) fail('Willkommensschirm ohne Geschichte');
await page.click('#modal [data-act="prolog-start"]');
await page.waitForFunction(() => window.__mg?.phase === 'play', null, { timeout: 15000 }).catch(() => fail('Prolog startet nicht von selbst'));
await page.waitForTimeout(1200);
const skip = async (wo) => { if (await page.locator('#minigame [data-mg="skip"], #minigame .mg-skip').count()) fail(`${wo}: Prolog lässt sich überspringen`); };
await skip('Vorspann');
/** Szene durchtippen, erste Antwort nehmen */
const tippen = () => page.evaluate(async () => { for (let n = 0; n < 200 && document.querySelector('#scene.on'); n++) { (document.querySelector('#scene .sc-opt') ?? document.querySelector('#scene .sc-stage')).click(); await new Promise((r) => setTimeout(r, 30)); } });
/** bis zu einem Moment vorspulen; spielt mit (Autopilot), solange die Steuerung frei ist */
const to = (moment) => page.evaluate(async ([wann, name, plus]) => {
  const g = window.__mg?.game;
  if (!g) return null;
  delete g.update;
  const seit = (g.__seit ??= {}), da = Object.entries(wann).map(([k, c]) => [k, new Function('p', 'g', `return ${c}`)]);
  const bis = async (ok) => {
    while (!g.done && !(g.prolog && ok())) {
      for (let k = 0; k < 90 && !g.done && !(g.prolog && ok()); k++) {
        if (g.prolog && !g.prolog.locked) g.autopilot(); else if (g.prolog?.still) g.prolog.auto();
        g.update(1 / 60);
        if (g.prolog) for (const [n, f] of da) if (seit[n] === undefined && f(g.prolog, g)) seit[n] = n === 't' ? 0 : g.prolog.t;
      }
      await new Promise((r) => requestAnimationFrame(r));
    }
  };
  await bis(() => seit[name] !== undefined && g.prolog.t >= seit[name] + plus);
  if (g.done || !g.prolog) return null;
  if (!g.prolog?.locked && g.prolog?.hudA > 0.5) { // beide Daumen auflegen, damit die Sticks zu sehen sind
    const w = g.w, h = g.h, q = w > h; g.joy = null; g.aim = null;
    g.pointerDown(1, w * (q ? 0.16 : 0.24), h * (q ? 0.68 : 0.78)); g.pointerDown(2, w * (q ? 0.86 : 0.74), h * (q ? 0.55 : 0.62));
    g.pointerMove(1, w * (q ? 0.16 : 0.24) + 20, h * (q ? 0.68 : 0.78) - 38); g.pointerMove(2, w * (q ? 0.86 : 0.74) - 8, h * (q ? 0.55 : 0.62) - 44);
  }
  g.update = () => {}; // Bild einfrieren, solange fotografiert wird
  return { t: +g.prolog.t.toFixed(1), kontakte: g.prolog.contacts, abschuesse: g.prolog.kills, huelle: Math.round(g.hull), gegner: g.enemies.filter((e) => !e.parent).length };
}, [WANN, moment.split('+')[0], Number(moment.split('+')[1] ?? 0)]);
for (const m of momente) {
  const z = await to(m);
  if (!z) fail(`Moment „${m}“ kommt nicht vor`);
  await page.waitForTimeout(140);
  await page.screenshot({ path: `${out}/prolog-${m.replace(/[+.]/g, '_')}${quer ? '-quer' : ''}.png` });
  console.log(m, JSON.stringify(z));
}
if (!only) {
  // bis zum Ende
  await page.evaluate(() => { const g = window.__mg.game; delete g.update; for (let k = 0; k < 60 * 120 && !g.done; k++) { if (g.prolog.still) g.prolog.auto(); g.update(1 / 60); } });
  if (!(await page.waitForFunction(() => document.querySelector('#scene.on'), null, { timeout: 6000 }).then(() => true, () => false))) fail('Nach dem Prolog kommt keine Szene');
  if (await page.locator('#minigame').count()) fail('Prolog bleibt offen');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/prolog-szene.png` });
  if (await page.locator('.sc-skip').isVisible()) fail('Szene nach dem Prolog lässt sich überspringen');
  await tippen();
  await page.waitForTimeout(700);
  if (!(await page.locator('#modal .wl-card').count())) fail('Nach der Szene fehlen die „Vier Dinge“');
  await page.click('#modal .wl-next');
  await page.waitForTimeout(400);
  await page.click('text=Loslegen mit Bergbau');
  await page.waitForTimeout(600);
  const kills = await page.evaluate(() => window.__game.state.prolog?.kills ?? null);
  if (!(kills >= 0)) fail('Spielstand kennt die Abschüsse nicht');
  // Eintrag im Simulator, Pause mit Gesprächsverlauf
  await page.evaluate(() => { const g = window.__game; g.state.help = { coachOff: true }; g.ui.modal = { type: 'minigames', tab: 'combat' }; g.refresh(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('#modal [data-act="mg-tab"][data-tab="combat"]')?.click());
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('#modal [data-act="prolog-start"]').click());
  await page.waitForFunction(() => window.__mg?.phase === 'play' && window.__mg.game.prolog, null, { timeout: 8000 }).catch(() => fail('Eintrag im Simulator startet den Prolog nicht'));
  await to('frei+2');
  await page.waitForTimeout(600);
  await page.click('#minigame [data-mg="pause"]');
  await page.waitForTimeout(200);
  await skip('Pause');
  if (!(await page.locator('#minigame .mg-gespraech p').count())) fail('Pausenmenü ohne Gesprächsverlauf');
  await page.click('#minigame .mg-card [data-mg="park"]');
  await page.waitForTimeout(500);
  if (await page.locator('#scene.on').count()) fail('Aufhören springt in die Szene danach');
  if (!(await page.locator('#modal [data-act="prolog-start"]').count())) fail('Nach dem Aufhören nicht zurück im Simulator');
  // Lesezeichen: mitten im Klopfen aufhören und dort weiterspielen
  await page.click('#modal [data-act="prolog-start"]');
  await page.waitForFunction(() => window.__mg?.phase === 'play' && window.__mg.game.prolog, null, { timeout: 8000 }).catch(() => fail('Prolog startet kein zweites Mal'));
  await to('wrack');
  await page.waitForTimeout(300);
  await page.click('#minigame [data-mg="pause"]');
  await page.waitForTimeout(200);
  // Gesprächsverlauf: mehrere Zeilen, die neueste steht unten im Blick
  const log = await page.evaluate(() => { const b = document.querySelector('#minigame .mg-gespraech'); return b ? { n: b.children.length, rest: b.scrollHeight - b.clientHeight - b.scrollTop } : null; });
  if (!log || log.n < 5 || log.rest > 2) fail(`Gesprächsverlauf unvollständig oder nicht am Ende: ${JSON.stringify(log)}`);
  await page.screenshot({ path: `${out}/prolog-pause${quer ? '-quer' : ''}.png` });
  if (await page.locator('#minigame .mg-card [data-mg="park"]').isVisible()) await page.click('#minigame .mg-card [data-mg="park"]'); else fail('Pausenmenü ohne „Später weiterspielen“');
  await page.waitForTimeout(600);
  if (await page.locator('#minigame').count()) fail('„Später weiterspielen“ schließt den Prolog nicht');
  const weiter = page.locator('#modal [data-act="prolog-resume"]');
  if (!(await weiter.count())) fail('Kein „Weiter bei …“ im Simulator');
  else {
    if (!(await page.locator('#modal').innerText()).includes('Das Klopfen')) fail('Das Lesezeichen nennt den Akt nicht');
    await weiter.first().click();
    await page.waitForFunction(() => window.__mg?.phase === 'play' && window.__mg.game.prolog, null, { timeout: 8000 }).catch(() => fail('Weiterspielen startet nicht'));
    if ((await page.evaluate(() => window.__mg?.game?.prolog?.akt)) !== 2) fail('Weiterspielen beginnt nicht im zweiten Akt');
  }
  // Kapitel 1: ohne die Comic-Seite, die der Prolog ersetzt
  await page.evaluate(() => { window.__game.ui.modal = null; window.__game.ui.panel = null; window.__game.refresh(); });
}
await browser.close();
if (errors.length) { console.error('Fehler:\n' + errors.join('\n')); process.exit(1); }
console.log('Prolog: alles in Ordnung');
