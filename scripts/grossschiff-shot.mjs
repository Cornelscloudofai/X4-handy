// Großschiffe im großen Spiel: auf der Karte, im Lagebild, im Gefecht und die Folgen danach in der Flotte.
//   node scripts/grossschiff-shot.mjs <ordner> [gegner …] [--quer] [--fein: doppelte Auflösung]     (vorher npx vite build)
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
const args = process.argv.slice(2), out = args[0] ?? '.', quer = args.includes('--quer'), ALL = ['rate', 'xenon', 'khaak', 'richtmass', 'senkblei'];
const foes = args.filter((a) => ALL.includes(a)), list = foes.length ? foes : ALL;
const browser = await chromium.launch(launchOpts()), url = await distUrl(), errors = [], fail = (m) => errors.push(m);
// zwei Bahnen: mehr Seiten zugleich überlasten den Testrechner
await Promise.all([0, 1].map(async (lane) => { for (const foe of list.filter((_, i) => i % 2 === lane)) {
  // eigener Spielstand je Seite, sonst lösen sie sich gegenseitig ab
  const ctx = await browser.newContext({ viewport: quer ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: args.includes('--fein') ? 2 : 1, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => { localStorage.setItem('x4-sektorbau-steuerwahl', 'nie'); });
  const page = await ctx.newPage(), shot = (n) => page.screenshot({ path: `${out}/gross-${foe}-${n}.png` });
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => fail(`${foe}: ${e}`));
  await page.goto(url); await page.waitForTimeout(600);
  await page.click('.start-card[data-kind="trading"]'); await page.waitForTimeout(1200);
  const act = (a) => page.evaluate((x) => { const b = document.querySelector(x); if (!b) return false; b.click(); return true; }, a);
  await page.evaluate((foe) => {
    const g = window.__game, s = g.state, H = g.heavy, st = s.stations[0];
    s.help = { coachOff: true, userOff: true, seen: [] }; s.credits = 3e6; g.ui.paused = true; g.ui.modal = null; s.story.index = 20; s.speed = 1;
    st.inventory = { hullparts: 900, energycells: 4000 };
    const at = foe === 'khaak' ? { x: 60, z: 40, field: 'f-test' } : undefined;
    const me = g.newShip('dragon'), mate = g.newShip('beute_rate'), wing = g.newShip('mamba'); mate.name = 'Bezahlt'; mate.prize = { id: 'rate', captain: 'steuer', xp: 1 }; if (foe === 'rate') s.ships.splice(s.ships.indexOf(mate), 1);
    const h = H.spawnBig(s, foe, 'zhin', { level: 3, at }); g.step(300);
    for (const [i, q] of [me, mate, wing].entries()) { q.x = h.x + 3 - i; q.z = h.z + 3.5; q.path = []; q.combat = i || foe !== 'xenon' ? { kind: 'attack', hostile: h.id } : q.combat; }
    me.hp = 0.9; g.step(1);
    // die Szenen der Hegemonie prüft szene-shot.mjs, hier geht es um Karte und Lagebild
    H.taleState(s).queue = []; g.cam.zoom = 5; g.cam.x = h.x; g.cam.z = h.z; g.ui.selection = { kind: 'hostile', id: String(h.id) }; window.__h = h; window.__me = me; g.refresh();
  }, foe);
  await page.waitForTimeout(1700); await shot('karte');
  if (!(await act('[data-act="gs-open"]'))) fail(`${foe}: Karte bietet kein Lagebild`);
  await page.waitForTimeout(1500); await shot('lage');
  const txt = await page.evaluate(() => document.querySelector('.gs')?.textContent ?? ''); if (!/Kopfgeld/.test(txt)) fail(`${foe}: Lagebild leer`);
  const wide = await page.evaluate(() => { const r = document.querySelector('.gs-right'); return r ? r.scrollWidth - r.clientWidth : 0; }); if (wide > 1) fail(`${foe}: Lagebild ${wide} px zu breit`);
  const cut = await page.evaluate(() => [...document.querySelectorAll('.gs-right > *')].filter((c) => c.scrollHeight > c.clientHeight + 2).length); if (cut) fail(`${foe}: ${cut} Karten abgeschnitten`);
  await page.evaluate(() => { const r = document.querySelector('.gs-right'); if (r) r.scrollTop = 9999; }); await page.waitForTimeout(400); await shot('lage2');
  if (foe === 'rate') {
    if (!(await act('[data-act="gs-fly"]'))) fail('Kein Knopf „Fliegen“');
    await page.waitForFunction(() => window.__mg?.phase === 'intro', null, { timeout: 30000 }).catch(() => fail('Gefecht startet nicht'));
    await page.waitForTimeout(600); await shot('start');
    const q = await page.evaluate(() => { const s = window.__mg.game.sim; return { hull: s.p.hull / s.p.hullMax, foe: s.foe.id, wing: s.wings.length }; });
    if (Math.abs(q.hull - 0.9) > 0.02 || q.foe !== 'rate') fail(`Lage kommt nicht im Gefecht an: ${JSON.stringify(q)}`);
    await page.evaluate(() => window.__mg.start()); await page.waitForTimeout(1500);
    await page.evaluate(() => { const s = window.__mg.game.sim; s.p.hull *= 0.72; s.deal = 'prise'; s.prizeBy = 'steuer'; s.end('aufgebracht'); });
    await page.waitForFunction(() => window.__mg?.phase === 'end', null, { timeout: 60000 }).catch(() => fail('Auswertung kommt nicht'));
    await page.waitForTimeout(1200); await shot('ende');
    await act('[data-mg="quit"]'); await page.waitForTimeout(900);
    const r = await page.evaluate(() => { const s = window.__game.state; return { prize: s.ships.find((x) => x.prize)?.name, hp: window.__me.hp, bigs: s.hostiles.list.filter((x) => x.big).length, won: s.heavy.won }; });
    if (r.prize !== 'Bezahlt' || r.bigs || r.won !== 1 || Math.abs(r.hp - 0.65) > 0.03) fail(`Folgen falsch: ${JSON.stringify(r)}`);
    await page.evaluate(() => { const g = window.__game; g.openPanel('fleet'); }); await page.waitForTimeout(700); await shot('flotte');
  }
  await ctx.close();
} }));
await browser.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('Großschiffe: Karte, Lagebild, Gefecht und Folgen in Ordnung');
process.exit(0);
