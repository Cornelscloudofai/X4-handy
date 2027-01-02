// Erste eigene Halle: Das Gespräch führt über „Modul einplanen“ hinaus durch die Liste (umsortieren, suchen, einplanen, schließen).
// Tut nur, was gesagt wird und worauf der Rahmen zeigt. Dazu: Spielstand mitten in der Aufgabe geladen, Liste zwischendurch geschlossen.
// node scripts/bauliste-shot.mjs <ordner> – hochkant und quer gleichzeitig, rund 15 s
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';

const out = process.argv[2] ?? '.', errors = [];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOpts()), url = await distUrl(process.env.DIST || undefined);
await Promise.all([['hoch', 412, 758], ['quer', 870, 412]].map(async ([art, width, height]) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), fehl = (t) => errors.push(`${art}: ${t}`);
  page.on('pageerror', (e) => fehl(String(e.stack || e).slice(0, 300)));
  await page.goto(url);
  await page.waitForSelector('.start-card[data-kind="zhin"]', { timeout: 15000 });
  await page.click('.start-card[data-kind="zhin"]');
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const g = window.__game, s = g.state;
    s.credits = 2e6; s.guide.open = ['oft', 'lager', 'flotte', 'handel', 'kaeufer', 'ketten', 'auftraege', 'vorschlag', 'mehr', 'galaxie', 'forschung'];
    s.story = { ...s.story, index: 8, id: 'refinery', claimed: false, startedAt: s.time }; s.funk = []; g.ui.modal = null; g.refresh();
  });
  const lage = () => page.evaluate(() => {
    const g = window.__game, s = g.state, f = document.getElementById('funk'), r = document.getElementById('funkring'), b = f.hidden ? null : f.firstElementChild, q = r.hidden ? null : r.getBoundingClientRect(), m = document.querySelector('#modal .modal')?.getBoundingClientRect(), k = b?.getBoundingClientRect();
    const mitte = q && [q.left + q.width / 2, q.top + q.height / 2], unter = mitte && document.elementFromPoint(...mitte);
    return { text: b?.querySelector('.fu-text')?.textContent ?? '', rede: !!b?.classList.contains('rede'), ring: mitte, frei: !unter?.closest('#funk'), feld: !!unter?.closest('.searchbox'), fenster: g.ui.modal?.type ?? '', folge: g.ui.modulFolge, funk: s.funk ?? [],
      da: [s.stations[0].build, ...s.stations[0].queue].some((x) => x?.def === 'prod_refinedmetals'), deckt: !!m && !!k && k.width > 0 && k.bottom > m.top + 1 && k.right > m.left + 1 && k.left < m.right - 1, erste: [...document.querySelectorAll('#modal .module-card .title')].slice(0, 3).map((x) => x.textContent) };
  });
  const gesagt = [], t0 = Date.now(); let alt = '', zu = false, geladen = false, ruhe = 0;
  while (Date.now() - t0 < 60000) {
    await page.waitForTimeout(220);
    const l = await lage();
    if (l.funk.includes('bau-zu')) break;
    if (l.text && l.text !== alt) { alt = l.text; gesagt.push(l.text); if (process.env.TEXT && art === 'hoch') console.log((l.fenster || '–').padEnd(8), l.text); if (l.fenster) { await page.waitForTimeout(450); await page.screenshot({ path: `${out}/bauliste-${art}-${String(gesagt.length).padStart(2, '0')}.png` }); } continue; }
    if (l.fenster && l.deckt) { fehl(`Kasten liegt über dem Fenster: ${l.text}`); break; }
    if (l.rede) { ruhe = 0; await page.click('#funk .fu.rede'); continue; }
    // einmal die Liste schließen: Das Gespräch muss wieder hinführen
    if (l.text.includes('Z–A') && !zu) { zu = true; await page.click('#modal [data-act="modal-close"]'); continue; }
    // sobald die Liste umgedreht ist: Spielstand mitten in der Aufgabe speichern und neu laden
    if (l.feld && !geladen && art === 'hoch') {
      geladen = true;
      if (l.folge !== 'za' || !l.erste.some((n) => n.startsWith('Veredelte'))) fehl(`Z–A zeigt ${l.erste.join(', ')}`);
      const stand = await page.evaluate(() => JSON.stringify(window.__game.state));
      await page.addInitScript((t) => { if (!sessionStorage.getItem('einmal')) { sessionStorage.setItem('einmal', '1'); localStorage.setItem('x4-sektorbau-save-v1', t); } }, stand);
      await page.reload();
      await page.waitForFunction(() => window.__game?.state?.story?.id === 'refinery', null, { timeout: 15000 });
      await page.waitForTimeout(1000);
      await page.evaluate(() => { const g = window.__game; g.ui.modal = null; g.refresh(); });
      continue;
    }
    if (!l.ring) { if (++ruhe > 20) { fehl(`hängt bei: ${l.text}`); await page.screenshot({ path: `${out}/bauliste-${art}-haengt.png` }); break; } continue; }
    ruhe = 0;
    if (!l.frei) { fehl(`Rahmen liegt unter dem Kasten: ${l.text}`); break; }
    await page.mouse.click(l.ring[0], l.ring[1]);
    if (l.feld) {
      await page.keyboard.type('xyz'); await page.waitForTimeout(300);
      if (!(await lage()).text.includes('findest du sie nicht')) fehl('kein Hinweis bei falschem Suchwort');
      for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
      await page.keyboard.type('Metall', { delay: 30 }); await page.keyboard.press('Enter');
      if (await page.evaluate(() => document.activeElement?.tagName === 'INPUT')) fehl('Tastatur bleibt nach der Lupe offen');
    }
  }
  const e = await lage();
  if (!e.da) fehl('Halle nicht eingeplant'); if (e.fenster) fehl('Liste noch offen');
  for (const w of ['Alphabet', 'Z–A', 'geht die Liste wieder auf', 'Suchfeld', 'was du zum Bauen brauchst', 'Fertig']) if (!gesagt.some((t) => t.includes(w))) fehl(`nicht gesagt: ${w}`);
  console.log(`${art}: ${gesagt.length} Sätze · ${Math.round((Date.now() - t0) / 1000)} s`);
}));
await browser.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('Bauliste: in Ordnung');
