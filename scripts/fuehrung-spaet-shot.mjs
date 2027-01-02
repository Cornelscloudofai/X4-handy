// Spätere Kapitel im echten Browser: von „Metall für das Tor“ bis „Neue Horizonte“ dem Rahmen folgen und tun, was gesagt wird.
// Beginnt mit einer fertigen Metallhalle. Geld wird nachgelegt, damit nur die Führung geprüft wird, nicht das Sparen.
// node scripts/fuehrung-spaet-shot.mjs <ordner> [breite] [hoehe] [von] [bis] – Kapitel z. B. metals graphene, graphene license; so laufen zwei
// Hälften gleichzeitig. TEXT=1 zeigt die Gespräche, bricht mit Fehler ab, wenn ein Schritt hängt
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';

const out = process.argv[2] ?? '.', width = Number(process.argv[3] ?? 412), height = Number(process.argv[4] ?? 758), von = process.argv[5] ?? 'metals', bis = process.argv[6] ?? 'license';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 400)));
await page.goto(await distUrl(process.env.DIST || undefined));
await page.waitForSelector('.start-card[data-kind="zhin"]', { timeout: 15000 });
await page.click('.start-card[data-kind="zhin"]');
await page.waitForTimeout(1500);
await page.evaluate((von) => {
  const g = window.__game, s = g.state, st = s.stations[0];
  s.credits = 5e6;
  s.guide.open = ['oft', 'lager', 'flotte', 'handel', 'kaeufer', 'ketten', 'auftraege', 'vorschlag', 'mehr', 'galaxie', 'stationen', 'planer', 'vorfaelle'];
  g.actions.queueModule(s, st.id, 'prod_refinedmetals');
  for (let i = 0; i < 48 && !st.modules.some((m) => m.def === 'prod_refinedmetals'); i++) g.step(900);
  s.story = { ...s.story, index: 9 + ['metals', 'miners', 'trader', 'graphene', 'second', 'hull', 'license'].indexOf(von), id: von, claimed: false, startedAt: s.time, base: { ...s.totals.produced } };
  // Wer später einsteigt, hat schon einen Miner und einen Transporter, der für die Station arbeitet
  if (von !== 'metals') { g.actions.buyShip(s, 'tuatara_min', st.id); g.actions.buyShip(s, 'tuatara', st.id); }
  // Der Lieferauftrag entsteht sonst beim Beginn des Kapitels
  if (von === 'hull') s.contracts.push({ id: s.nextId++, sector: 'zhin', ware: 'hullparts', amount: 1500, delivered: 0, reward: 0, rep: 0, deadline: 0, duration: 0, status: 'active', title: 'Werftbedarf: Hüllenteile', story: true });
  s.funk = []; s.rep.frf = Math.max(s.rep.frf, 2); g.refresh();
}, von);
const lage = () => page.evaluate(() => {
  const g = window.__game, s = g.state, f = document.getElementById('funk'), r = document.getElementById('funkring'), b = f.hidden ? null : f.firstElementChild, q = r.hidden ? null : r.getBoundingClientRect();
  const da = (re) => s.stations.some((x) => [...x.modules, ...(x.queue ?? []), ...(x.build ? [x.build] : [])].some((m) => re.test(m.def)));
  return { kap: s.story.id, wer: b?.querySelector('b')?.textContent ?? '', text: b?.querySelector('.fu-text')?.textContent ?? '', rede: !!b?.classList.contains('rede'), wahl: !document.getElementById('funkwahl').hidden,
    ring: q ? [q.left + q.width / 2, q.top + q.height / 2] : null, modal: g.ui.modal?.type ?? '', panel: g.ui.panel?.type ?? '', placing: g.ui.placing, view: g.ui.view, tank: da(/^storage_liquid/), t: Math.round(s.time / 60) };
});
const klick = async (sel) => { try { await page.locator(sel).first().click({ timeout: 2000 }); return true; } catch { return false; } };
const kaufe = async (cls) => { if (!(await klick(`#modal [data-act="buyship"][data-cls="${cls}"]`))) { await klick(`#modal [data-act="buyship-sel"][data-cls="${cls}"]`); await page.waitForTimeout(250); await klick(`#modal [data-act="buyship"][data-cls="${cls}"]`); } await klick('#modal [data-act="modal-close"]'); };
// Tipp auf einen Gesprächskasten: dreimal daneben beim selben Satz heißt verdeckt (einmal kann an einem langsamen Rechner liegen)
let daneben = ['', 0];
const tippe = async (sel, l, was) => {
  if (await klick(sel)) return true;
  daneben = daneben[0] === l.text ? [l.text, daneben[1] + 1] : [l.text, 1];
  if (daneben[1] < 3) return true;
  errors.push(`${was} lässt sich nicht antippen (verdeckt?): ${l.text}`);
  await page.screenshot({ path: `${out}/spaet-verdeckt.png` });
  return false;
};
const kapitel = [], fotos = new Set(), t0 = Date.now();
let alt = '', haengt = 0, fertig = false;
while (Date.now() - t0 < 90000 && !fertig) {
  const l = await lage();
  if (!kapitel.includes(l.kap)) kapitel.push(l.kap);
  haengt = l.text && l.text !== alt ? 0 : haengt + 1;
  if (l.text && l.text !== alt) { if (process.env.TEXT) console.log(`${Math.round((Date.now() - t0) / 1000)}s ${l.kap} ${l.wer}: ${l.text}`); alt = l.text; }
  if (haengt > 90) { errors.push(`hängt in ${l.kap}: ${l.text} · Blatt ${l.panel} · Fenster ${l.modal}`); await page.screenshot({ path: `${out}/spaet-haengt.png` }); break; }
  if (l.kap === bis && bis !== 'license') { fertig = true; break; }
  if (l.kap === 'license' && l.view === 'galaxy') { fertig = true; await page.screenshot({ path: `${out}/spaet-karte.png` }); break; }
  if (l.ring && !l.rede && !fotos.has(l.kap)) { fotos.add(l.kap); await page.screenshot({ path: `${out}/spaet-${l.kap}.png` }); }
  if (l.wahl) { if (!fotos.has('wahl')) { fotos.add('wahl'); await page.screenshot({ path: `${out}/spaet-wahl.png` }); } if (!(await tippe('#funkwahl button', l, 'Antwort'))) break; }
  else if (l.rede) { if (!(await tippe('#funk .fu.rede', l, 'Gespräch'))) break; }
  else if (l.modal === 'buyShip') await kaufe(l.kap === 'graphene' ? 'alligator_gas' : 'tuatara_min');
  else if (l.modal === 'modules') {
    const def = l.tank ? 'prod_graphene' : 'storage_liquid';
    if (!(await page.locator(`#modal [data-act="queue"][data-def="${def}"]`).count())) await klick(`#modal .tabs button:has-text("${l.tank ? 'Produktion' : 'Lager'}")`);
    await klick(`#modal [data-act="queue"][data-def="${def}"]`);
    await klick('#modal [data-act="modal-close"]');
  } else if (l.modal === 'vendor') { await klick('#modal [data-act="buy-bp"][data-def="prod_hullparts"]'); await page.waitForTimeout(300); await klick('#modal [data-act="modal-close"]'); }
  else if (l.modal === 'home') await klick('#modal [data-act="set-home"]:not([data-st=""])');
  else if (l.modal) await klick('#modal [data-act="modal-close"]');
  else if (l.placing) {
    // freien Platz suchen und bestätigen
    if (!l.placing.valid) { const p = await page.evaluate(() => { const g = window.__game; for (let i = 0; i < 400; i++) { const x = -120 + (i * 37) % 240, z = -120 + (i * 53) % 240, [sx, sy] = g.cam.toScreen(x, z); if (sx > 40 && sx < innerWidth - 60 && sy > innerHeight * 0.3 && sy < innerHeight * 0.6 && g.state.stations.every((q) => Math.hypot(q.x - x, q.z - z) > 45) && i >= (g.__n ?? 0)) { g.__n = i + 1; return [sx, sy]; } } return null; }); if (p) await page.mouse.click(p[0], p[1]); }
    else await klick('[data-act="place-confirm"]');
  } else if (l.ring) await page.mouse.click(l.ring[0], l.ring[1]);
  else if (['hull', 'license'].includes(l.kap) && l.panel) await klick('#nav [data-tab="map"]');
  else if (l.kap === 'hull' && l.text.includes('Handelsposten')) await page.evaluate(() => { const g = window.__game; g.ui.selection = { kind: 'trade', id: 'zhin' }; g.refresh(); });
  else await page.evaluate((kap) => {
    const g = window.__game, s = g.state, st = s.stations[0];
    s.credits = Math.max(s.credits, 5e6);
    if (kap === 'miners') { g.actions.buyShip(s, 'tuatara_min', st.id); g.actions.buyShip(s, 'tuatara_min', st.id); }
    if (kap === 'hull') { s.rep.frf = Math.max(s.rep.frf, 9); if (s.blueprints.includes('prod_hullparts')) for (const c of s.contracts) if (c.story) c.delivered = c.amount; }
    g.step(1200); g.refresh();
  }, l.kap);
  await page.waitForTimeout(150);
}
if (!fertig && !errors.length) errors.push('Zeit abgelaufen in ' + kapitel.at(-1));
console.log(`Kapitel: ${kapitel.join(', ')} · ${Math.round((Date.now() - t0) / 1000)} s`);
await browser.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
