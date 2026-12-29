// Flugplan im echten Browser: Waren ordnen, Orte auf der Karte und in der Liste, „Zurück“, weiterer Käufer, Miner.
// node scripts/flugplan-shot.mjs <ordner> [breite] [hoehe] [klar|bord] – bricht mit Fehler ab, wenn sich Schilder überdecken,
// eine Liste falsch geordnet ist oder eine Wahl verloren geht. FOTOS=0 ohne Bilder, DIST=<ordner> für einen anderen Bau
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';

const out = process.argv[2] ?? '.', width = Number(process.argv[3] ?? 412), height = Number(process.argv[4] ?? 758), stil = process.argv[5] ?? 'klar', quer = width > height;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOpts()), errors = [];
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
page.on('pageerror', (e) => errors.push(String(e.stack || e).slice(0, 400)));
await page.addInitScript((s) => { try { localStorage.setItem('x4-sektorbau-flugplan-stil', s); } catch { /* egal */ } }, stil);
await page.goto(await distUrl(process.env.DIST || undefined));
await page.waitForSelector('.start-card[data-kind="mining"]', { timeout: 15000 });
await page.click('.start-card[data-kind="mining"]');
await page.waitForFunction(() => window.__game?.state?.ships.length, null, { timeout: 15000 });
await page.waitForTimeout(1500);
// Freies Spiel mit bekannten Nachbarn, viel Geld und zwei freien Schiffen; die Zeit steht, damit sich Preise nicht mitten in der Prüfung ändern
const { trader, miner } = await page.evaluate(() => {
  const g = window.__game, s = g.state;
  g.ui.modal = null; delete s.guide; delete s.start; s.credits = 3e6; g.speed = 0;
  s.sectors = [...new Set([...s.sectors, 'tkr', 'rhy', 'hoa', 'cascade'])];
  const m = s.ships.find((x) => x.cls.endsWith('_min')), t = s.ships.find((x) => x.cls === 'tuatara') ?? { ...structuredClone(m), id: 'sh-test', name: 'Prüfschiff', cls: 'tuatara' };
  if (!s.ships.includes(t)) s.ships.push(t);
  for (const x of [m, t]) Object.assign(x, { home: '', job: null, cargo: null, mode: 'auto', route: undefined, sectorOrder: undefined, orders: [] });
  g.refresh();
  return { trader: t.id, miner: m.id };
});
let nr = 0;
const foto = async (n) => { if (process.env.FOTOS !== '0') await page.screenshot({ path: `${out}/flugplan-${width}-${stil}-${++nr}-${n}.png` }); };
const ruhe = (ms = 700) => page.waitForTimeout(ms);
const soll = (ok, was) => { if (!ok) errors.push(was); };
const klick = async (sel) => { try { await page.locator(sel).first().click({ timeout: 3000 }); await ruhe(120); return true; } catch { errors.push('nicht antippbar: ' + sel); return false; } };
const auf = (id) => page.evaluate((i) => { const b = document.createElement('button'); b.dataset.act = 'fp-auf'; b.dataset.id = i; document.getElementById('app').append(b); b.click(); b.remove(); }, id);
const plan = () => page.evaluate(() => { const f = window.__game.ui.fp; return f && { ware: f.ware, von: f.von, nach: [...f.nach], feld: f.feld ?? null }; });
const zahlen = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => { const t = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join(''); return Number(t.replace('−', '-').replace(/[^\d-]/g, '')); }).filter((n) => !Number.isNaN(n)), sel);
const fallend = (l) => l.every((n, i) => !i || l[i - 1] >= n);
/** Überdecken sich Schilder, oder ragt eins aus dem freien Teil der Karte? */
const schilder = async (wann) => {
  const l = await page.evaluate(() => {
    const r = [...document.querySelectorAll('#schilder [data-sid]')].filter((e) => e.style.visibility !== 'hidden').map((e) => { const b = e.getBoundingClientRect(); return { n: e.textContent, punkt: e.classList.contains('punkt'), l: b.left, o: b.top, r: b.right, u: b.bottom }; });
    const p = document.querySelector('.fp').getBoundingClientRect(), v = r.filter((x) => !x.punkt), stoss = [];
    v.forEach((a, i) => v.slice(i + 1).forEach((b) => { if (a.l < b.r - 0.5 && a.r > b.l + 0.5 && a.o < b.u - 0.5 && a.u > b.o + 0.5) stoss.push(`${a.n} / ${b.n}`); }));
    return { n: r.length, stoss, drunter: v.filter((x) => x.r > p.left + 1 && x.u > p.top + 1).map((x) => x.n), anteil: p.height / innerHeight };
  });
  soll(!l.stoss.length, `${wann}: Schilder überdecken sich: ${l.stoss.join(', ')}`);
  soll(!l.drunter.length, `${wann}: Schilder unter dem Plan: ${l.drunter.join(', ')}`);
  return l;
};

// ---------- Waren ----------
await auf(trader); await ruhe();
await foto('waren');
soll(fallend(await zahlen('.fk em')), 'Waren je Minute nicht absteigend');
await klick('.fp-sort [data-k="fahrt"]');
soll(fallend(await zahlen('.fk em')), 'Waren je Fahrt nicht absteigend');
await klick('.fp-sort [data-k="nah"]');
soll((await page.locator('.fp-gr').first().textContent())?.startsWith('Hier in'), '„Nähe“ beginnt nicht mit dem eigenen Sektor');
await foto('naehe');
await klick('.fp-sort [data-k="name"]');
const namen = await page.locator('.fk b').allTextContents();
soll(namen.length > 20 && namen.every((n, i) => !i || namen[i - 1].localeCompare(n, 'de') <= 0), `A bis Z falsch geordnet: ${namen.join(', ')}`);
// Die angetippte Zeile übernimmt genau das, was dort steht
const zeile = await page.evaluate(() => { const e = document.querySelector('.fk[data-ware="energycells"]'); return { von: e.dataset.von, nach: e.dataset.nach }; });
await klick('.fk[data-ware="energycells"]'); await ruhe();
const erst = await plan();
soll(erst.von === zeile.von && erst.nach[0] === zeile.nach, `Plan weicht von der Zeile ab: ${JSON.stringify([zeile, erst])}`);
soll((await page.locator('.sl:not(.gew)').count()) === 0, 'Fertiger Plan zeigt mehr als die Strecke');
await schilder('fertiger Plan');
await foto('fertig');

// ---------- Orte ----------
await klick('.fw[data-k="nach"]'); await ruhe();
const k = await schilder('Käufer auf der Karte');
soll(k.n > 4, 'zu wenig Schilder für eine sinnvolle Prüfung');
if (!quer) soll(k.anteil < 0.32, `Plan nimmt beim Aussuchen ${Math.round(k.anteil * 100)} % der Höhe ein`);
await foto('karte');
// Karte verkleinern: Es wird eng, trotzdem überdeckt sich nichts
await page.evaluate(() => { const c = window.__game.cam; c.flyTo(c.x, c.z, c.zoom * 0.45); }); await ruhe(900);
await schilder('Karte verkleinert');
await foto('eng');
const punkt = page.locator('.sl.punkt').first();
if (await punkt.count()) {
  const sid = await punkt.getAttribute('data-sid'), b = await punkt.boundingBox(), vorher = await plan();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await ruhe(200);
  soll(JSON.stringify(await plan()) === JSON.stringify(vorher), 'Ein Punkt wurde gewählt, ohne vorher sein Schild zu zeigen');
  soll(!(await page.locator(`[data-sid="${sid}"]`).getAttribute('class')).includes('punkt'), 'Angetippter Punkt klappt nicht auf');
  // Quer steht die Liste daneben: Dort wählt der erste Tipp, auch wenn der Ort auf der Karte nur ein Punkt ist
  const noch = await page.locator('.sl.punkt:not(.kauf)').first().getAttribute('data-sid', { timeout: 500 }).catch(() => null);
  if (quer && noch) { await klick(`.fz[data-k="${noch}"]`); soll((await plan()).nach[0] === noch, 'Zeile der Liste wählt einen Punkt nicht sofort'); await klick('.fw[data-k="nach"]'); await klick(`.fz[data-k="${vorher.nach[0]}"]`); await klick('.fw[data-k="nach"]'); }
}
await klick('.fp-zurueck');
soll(JSON.stringify(await plan()) === JSON.stringify(erst), '„Zurück“ hat den Plan verändert');
if (!quer) {
  await klick('.fw[data-k="nach"]');
  const sek = page.locator('.fp-sektoren button');
  soll((await sek.count()) > 1, 'Leiste der Sektoren fehlt');
  const ziel = await sek.nth(1).getAttribute('data-k');
  await sek.nth(1).click(); await ruhe();
  soll((await page.evaluate(() => window.__game.ui.sector)) === ziel, 'Sektor wechselt nicht');
  await schilder('anderer Sektor');
  await foto('sektor');
  await klick('.fp-sicht [data-k="liste"]');
} else await klick('.fw[data-k="nach"]');
await ruhe(200);
await klick('.fp-sort [data-k="preis"]');
soll(fallend(await zahlen('.fz.verkauf em')), 'Orte nach Preis nicht absteigend');
await foto('liste');
await klick('.fp-sort [data-k="nah"]');
soll((await page.locator('.fp-gr').count()) > 1, 'Orte nach Nähe ohne Sektoren');
const anders = await page.locator('.fz.verkauf:not(.an)').first().getAttribute('data-k');
await klick('.fz.verkauf:not(.an)'); await ruhe();
soll((await plan()).nach[0] === anders, 'Ort aus der Liste nicht übernommen');
await klick('[data-act="fp-dazu"]');
await klick('.fz.verkauf:not(.an)'); await ruhe(300);
soll((await plan()).nach.length === 2, 'Weiterer Käufer nicht dazugenommen');
const zwei = await plan();
await klick('.fw[data-k="ware"]'); await klick('.fp-zurueck');
soll(JSON.stringify(await plan()) === JSON.stringify(zwei), '„Zurück“ aus den Waren stellt den Plan nicht wieder her');
await schilder('zwei Käufer');
await klick('.fp-los');
soll((await page.evaluate((i) => window.__game.state.ships.find((x) => x.id === i).route?.alt?.length, trader)) === 1, 'Losfliegen übernimmt den zweiten Käufer nicht');

// ---------- Miner ----------
await auf(miner); await ruhe();
await klick('.fp-sort [data-k="minute"]');
soll(fallend(await zahlen('.fk em')), 'Felder nicht absteigend');
await foto('felder');
await klick('.fk:not(.aus)'); await ruhe();
soll(!!(await plan()).feld, 'Feld nicht übernommen');
await klick('.fw[data-k="nach"]');
soll(!(await page.locator('.fp').textContent()).includes('nichts möglich'), 'Miner: Käufer ohne Gewinn angezeigt');
await klick('.fz.verkauf'); await klick('.fp-los');
// ---------- Info-Karte eines Felds: Der Schließen-Knopf muss auch quer im Bild sein ----------
await page.evaluate(() => { const g = window.__game; g.ui.fp = null; g.ui.panel = null; g.ui.view = 'sector'; g.ui.selection = { kind: 'field', id: 'zhin-methane' }; g.refresh(); });
await page.waitForTimeout(400);
const zuKnopf = await page.locator('#card [data-act="select-clear"]').boundingBox();
soll(!!zuKnopf && zuKnopf.y > 40 && zuKnopf.y + zuKnopf.height < height, 'Schließen-Knopf der Info-Karte liegt nicht im Bild: ' + JSON.stringify(zuKnopf));
await browser.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`Flugplan ${width}×${height} ${stil}: in Ordnung, ${nr} Bilder`);
process.exit(0);
