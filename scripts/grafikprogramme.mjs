// Welche Programme übersetzt der Grafikchip erst, wenn das Spiel schon läuft? Jedes davon lässt das Bild kurz stehen (siehe
// src/render/malproben.ts). Startet den Browser mit Grafikweg wie auf dem Handy (langsam, aber gleicher Ablauf) und lässt den
// Treiber jedes Programm als Datei ablegen. Vorher `npx vite build`.  node scripts/grafikprogramme.mjs <akt 1–6> [sekunden]
import { chromium } from 'playwright';
import { distUrl } from './serve.mjs';
import { mkdtempSync, readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const akt = Number(process.argv[2]), sek = Number(process.argv[3] ?? 25), dir = mkdtempSync(join(tmpdir(), 'grafik-'));
const b = await chromium.launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--use-gl=angle', '--use-angle=gl-egl', '--disable-gpu-sandbox', '--no-sandbox', '--disable-gpu-shader-disk-cache'], env: { ...process.env, MESA_SHADER_CAPTURE_PATH: dir, MESA_SHADER_CACHE_DISABLE: 'true' } });
const c = await b.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), p = await c.newPage();
p.on('pageerror', (e) => console.log('Fehler', String(e).slice(0, 300)));
await p.addInitScript(() => localStorage.setItem('x4-sektorbau-steuerung', 'zwei'));
await p.goto((await distUrl()) + '?welcome=1');
if (akt > 1) { await p.evaluate((akt) => localStorage.setItem('x4-sektorbau-prolog', JSON.stringify({ akt, facts: { kills: 3, name: 'Dickkopf', alarm: true, karrak: true } })), akt); await p.reload(); }
const sel = `#modal [data-act="prolog-${akt > 1 ? 'resume' : 'start'}"]`;
await p.waitForSelector(sel); const t00 = Date.now(); await p.click(sel);
await p.waitForFunction(() => window.__mg?.phase === 'play', null, { timeout: 60000 });
const t0 = Date.now(); console.log('Ladezeit', ((t0 - t00) / 1000).toFixed(1), 's; Programme davor', readdirSync(dir).length);
await p.evaluate(() => { const g = window.__mg.game, u = g.update.bind(g); g.update = (dt) => { if (g.prolog && !g.prolog.locked) g.autopilot(); else if (g.prolog?.still) g.prolog.auto(); g.hull = 100; u(dt); }; });
await p.waitForTimeout(sek * 1000); await b.close();
const spaet = readdirSync(dir).map((f) => ({ f, t: (statSync(`${dir}/${f}`).mtimeMs - t0) / 1000 })).filter((x) => x.t > 0.3).sort((a, b) => a.t - b.t);
console.log('erst im Spiel übersetzt:', spaet.length, spaet.length ? `(Quelltext: ${dir}.txt)` : '');
writeFileSync(`${dir}.txt`, spaet.map((x) => `##### ${x.t.toFixed(2)} s ${x.f}\n${readFileSync(`${dir}/${x.f}`, 'utf8')}`).join('\n'));
console.log(spaet.map((x) => { const s = readFileSync(`${dir}/${x.f}`, 'utf8'); return `${x.t.toFixed(1)} s ${x.f} ${s.length} ${/sk_/.test(s) ? 'skia' : 'webgl'}`; }).join('\n'));
process.exit(0);
