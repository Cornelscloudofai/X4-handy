// Zeichenzeit je Bild messen: alle draw*-Methoden des Kampfs (und update) mit Zeitmessung umhüllen, 3 s laufen lassen.
// Im kopflosen Browser ohne Grafikkarte sind die absoluten Zahlen hoch – aussagekräftig ist der Vergleich zweier Stände.
//   node scripts/perf-kampf.mjs /dev/null --side khaak --mission hive [--ship mamba]
// Vorschau des Kampfes für Screenshots an den Nutzer – immer mit der Zwei-Stick-Steuerung (die er meist nutzt).
//   node scripts/kampf-vorschau.mjs <ausgabe.png> [--quer] [--ship dragon] [--weapon plasma] [--side pirates] [--secs 2] [--ohne-sticks] [--heg [abstand]] [--heg-typ j|k|f|z|c|alle] [--zoom 0.4] [--feuer] [--mission hive]
//   --heg: Testgegner der neuen Fraktion (Hegemonie; --heg-typ: Korvette, Fregatte, Zerstörer oder Verband); das eigene
//   Schiff steht im Abstand (Standard 700) vor dem Schiff (beim Verband vor dem Zerstörer)
// Baut nicht selbst: vorher `npx vite build`.
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
import { playSim } from './simNav.mjs';

const out = process.argv[2];
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const quer = process.argv.includes('--quer');
const heg = process.argv.includes('--heg'), hegD = Number(arg('heg', 700)) || 700, hegT = arg('heg-typ', 'z');
const ship = arg('ship', 'dragon'), weapon = arg('weapon', 'plasma'), side = arg('side', 'pirates'), secs = Number(arg('secs', 2));
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: quer ? { width: 844, height: 390 } : { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
await page.addInitScript(([s, w, heg, hegT]) => {
  localStorage.setItem('x4-sektorbau-ausruestung', JSON.stringify({ ship: s, weapon: w, turret: 'puls', shield: 'leicht', missile: 'lenk' }));
  localStorage.setItem('x4-sektorbau-steuerung', 'zwei');
  if (heg) localStorage.setItem('x4-sektorbau-hegemonie-test', hegT);
}, [ship, weapon, heg, hegT]);
await page.goto(await distUrl());
await page.waitForTimeout(700);
await page.click('.start-card[data-kind="mining"]');
await page.evaluate(() => { const g = window.__game; g.state.help = { coachOff: true }; g.ui.modal = { type: 'minigames' }; g.refresh(); });
await page.waitForTimeout(300);
await playSim(page, side, { mission: arg('mission', 'ueberleben') });
await page.waitForTimeout(300);
await page.click('#minigame [data-mg="start"]');
await page.waitForTimeout(1500);
const res = await page.evaluate(async () => {
  const g = window.__mg.game, proto = Object.getPrototypeOf(g), acc = {};
  const names = Object.getOwnPropertyNames(proto).filter((k) => k.startsWith('draw') && typeof proto[k] === 'function').concat(['update']);
  for (const name of names) {
    const orig = proto[name]; acc[name] = 0;
    g[name] = function (...a) { const t0 = performance.now(); const r = orig.apply(this, a); acc[name] += performance.now() - t0; return r; };
  }
  // 3 s echtes Spiel (requestAnimationFrame der Seite) messen
  let frames = 0; const t0 = performance.now();
  await new Promise((done) => { const step = () => { frames++; if (performance.now() - t0 < 3000) requestAnimationFrame(step); else done(); }; requestAnimationFrame(step); });
  const n = frames;
  return { fps: Math.round(frames / 3), per: Object.fromEntries(Object.entries(acc).filter(([, v]) => v / n > 0.4).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, Math.round((v / n) * 100) / 100])) };
});
console.log(JSON.stringify(res));
await browser.close();
