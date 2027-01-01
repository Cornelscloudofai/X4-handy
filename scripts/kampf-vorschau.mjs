// Vorschau des Kampfes für Screenshots an den Nutzer – immer mit der Zwei-Stick-Steuerung (die er meist nutzt).
//   node scripts/kampf-vorschau.mjs <ausgabe.png> [--quer] [--ship dragon] [--weapon plasma] [--turret puls] [--side pirates] [--secs 2] [--ohne-sticks] [--heg [abstand]] [--heg-typ j|k|f|z|c|alle] [--zoom 0.4] [--feuer] [--mission hive]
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
await page.addInitScript(([s, w, heg, hegT, tur]) => {
  localStorage.setItem('x4-sektorbau-ausruestung', JSON.stringify({ ship: s, weapon: w, turret: tur, shield: 'leicht', missile: 'lenk' }));
  localStorage.setItem('x4-sektorbau-steuerung', 'zwei');
  if (heg) localStorage.setItem('x4-sektorbau-hegemonie-test', hegT);
}, [ship, weapon, heg, hegT, arg('turret', 'puls')]);
await page.goto(await distUrl());
await page.waitForTimeout(700);
await page.click('.start-card[data-kind="mining"]');
await page.evaluate(() => { const g = window.__game; g.state.help = { coachOff: true }; g.ui.modal = { type: 'minigames' }; g.refresh(); });
await page.waitForTimeout(300);
await playSim(page, side, { mission: arg('mission', 'ueberleben') });
await page.waitForTimeout(300);
await page.click('#minigame [data-mg="start"]');
await page.evaluate((n) => { const g = window.__mg.game; for (let i = 0; i < 60 * n; i++) { g.autopilot(); g.update(1 / 60); } }, heg ? 0.3 : secs);
// Zerstörer: eigenes Schiff vor ihn stellen, Gegner der Welle entfernen, dann die Geschütze eine Weile feuern lassen
if (heg) await page.evaluate(([d, n, z, t]) => {
  const g = window.__mg.game, model = { k: 'heg-k', f: 'heg-f', c: 'heg-c' }[t] ?? 'heg';
  for (let i = 0; i < 60 * 20 && !g.enemies.some((e) => e.model === model); i++) g.update(1 / 60);
  const b = g.enemies.find((e) => e.model === model);
  g.enemies = g.enemies.filter((e) => t === 'alle' ? e.model || e.parent?.model : e === b || e.parent === b); g.reinforce.length = 0;
  const a = b.ang;
  g.px = b.x + Math.cos(a) * d; g.py = b.y + Math.sin(a) * d; g.pvx = g.pvy = 0;
  if (z) { g.zoomGoal = z; g.zoom = z; }
  for (let i = 0; i < 60 * n; i++) { g.px = b.x + Math.cos(b.ang) * d; g.py = b.y + Math.sin(b.ang) * d; g.hull = g.shield = 100; g.update(1 / 60); }
}, [hegD, secs, Number(arg('zoom', 0)), hegT]);
// beide Sticks sichtbar halten: links ein Finger schiebt nach vorn-rechts, rechts einer zielt (sonst sieht man sie nicht)
if (!process.argv.includes('--ohne-sticks')) await page.evaluate(([q, f]) => {
  const g = window.__mg.game, w = g.w, h = g.h;
  const lx = w * (q ? 0.16 : 0.24), ly = h * (q ? 0.68 : 0.78), rx = w * (q ? 0.66 : 0.66), ry = h * (q ? 0.55 : 0.62);
  g.joy = null; g.aim = null; // Autopilot-Kurs (id 99) freigeben, sonst übernimmt der Finger nicht
  g.pointerDown(1, lx, ly); g.pointerDown(2, rx, ry);
  // --feuer: rechter Stick ganz ausgelenkt (feuert die Bordwaffen), eine Weile, damit Geschosse unterwegs sind
  const [fx, fy, n] = f ? [-110, -120, 10] : [-30, -34, 20];
  for (let i = 0; i < n; i++) { g.pointerMove(1, lx + 22, ly - 40); g.pointerMove(2, rx + fx, ry + fy); g.update(1 / 60); }
}, [quer, process.argv.includes('--feuer')]);
await page.waitForTimeout(300);
await page.screenshot({ path: out });
await browser.close();
