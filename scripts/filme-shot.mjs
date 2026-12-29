// Prüft die Kampfseiten des Simulators und die Filme: drei Banner im Reiter „Kampf“, Seiten „Wellen“ und „Schweres Gefecht“ mit ihren Reitern,
// Filmspieler (laden, schließen, Drehung auf dem Handy, Ende führt ins Spiel), Filmliste. Drei Seiten laufen nebeneinander. node scripts/filme-shot.mjs [ordner]
import { chromium } from 'playwright'; import { execFileSync } from 'node:child_process'; import { readFileSync } from 'node:fs'; import { tmpdir } from 'node:os';
import { launchOpts } from './browser.mjs'; import { distUrl } from './serve.mjs'; import { simTab } from './simNav.mjs';
const out = process.argv[2] ?? tmpdir(), bad = [], ok = (w, t) => { if (!w) { bad.push(t); console.log('FEHLT', t); } };
// Der Testbrowser spielt kein H.264: Statt der Filme kommt ein Testbild von 20 Sekunden im freien Format
const klein = `${tmpdir()}/film-test.webm`; execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=s=320x180:d=20:r=6', '-c:v', 'libvpx', '-b:v', '300k', klein]);
const TEST = readFileSync(klein), browser = await chromium.launch(launchOpts()), url = await distUrl();
async function seite() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), h = { page, langsam: 0 };
  page.setDefaultTimeout(45000); page.on('pageerror', (e) => bad.push(e.message));
  await page.route(/\.mp4(\?|$)/, async (r) => { if (h.langsam) await new Promise((q) => setTimeout(q, h.langsam)); await r.fulfill({ status: 200, contentType: 'video/webm', body: TEST }).catch(() => undefined); });
  await page.goto(url); await page.click('.start-card[data-kind="mining"]'); await page.waitForTimeout(700);
  h.kampf = async () => { await page.evaluate(() => { const g = window.__game; g.state.help = { coachOff: true }; document.getElementById('reveal')?.remove(); g.ui.modal = { type: 'minigames' }; g.refresh(); }); await page.waitForTimeout(300); await simTab(page, 'combat'); }; await h.kampf();
  h.zahl = (q) => page.locator('#modal ' + q).count(); h.foto = async (n) => { await page.waitForTimeout(400); await page.screenshot({ path: `${out}/film-${n}.png` }); }; h.tipp = async (q) => { await page.click('#modal ' + q); await page.waitForTimeout(200); };
  h.runter = (y) => page.evaluate((y) => { document.querySelector('#modal .sheet-body').scrollTop = y; }, y);
  h.film = async () => { await h.tipp('.film-play'); await page.waitForSelector('#film.playing'); }; h.zuEnde = async () => { await page.evaluate(() => { document.querySelector('#film video').currentTime = 19.7; }); await page.waitForSelector('#film', { state: 'detached' }); await page.waitForTimeout(300); };
  h.bilder = async (n) => { const leer = await page.evaluate(() => [...document.querySelectorAll('#modal img')].filter((i) => !i.getAttribute('src') || (i.complete && !i.naturalWidth)).map((i) => i.outerHTML.slice(0, 90))); ok(!leer.length, `${n}: Bilder fehlen ${leer.join(' ')}`); }; return h;
}
async function wellen() {
  const { page, zahl, foto, tipp, runter, bilder, film, zuEnde, ...h } = await seite().then((q) => Object.assign(q, { setz: (ms) => { q.langsam = ms; } }));
  await foto('kampf'); for (const q of ['[data-act="wave-open"]', '.sim-duel', '.sim-stille']) ok(await zahl(q), `Banner ${q}`); ok(await zahl('.film-list button') === 5, 'Filmliste mit fünf Filmen'); await bilder('Kampf'); await runter(9999); await foto('kampf-unten'); await runter(0);
  await tipp('[data-act="wave-open"]'); ok(await zahl('.film-hero .film-play'), 'Titelbild Wellen mit Filmknopf'); await bilder('Wellen'); ok(await page.waitForFunction(() => { const v = document.querySelector('video.film-loop'); return v && !v.paused && v.classList.contains('on'); }).catch(() => false), 'Titelbild Wellen bewegt sich'); await foto('wellen');
  await tipp('[data-act="mg-view"][data-v="missions"]'); ok(await zahl('[data-act="wave-pick"]') >= 8, 'Einsatzkarten'); await bilder('Einsätze'); await foto('einsaetze'); await runter(700); await foto('einsaetze-2'); await runter(0);
  h.setz(4000); await tipp('.film-play'); ok(await page.locator('#film .film-wait').isVisible(), 'Ladeanzeige'); await foto('laden'); await page.waitForSelector('#film.playing'); ok(await page.evaluate(() => [...document.querySelectorAll('video.film-loop')].every((v) => v.paused)), 'Schleife steht, während der Film läuft'); await page.click('#film .film-x'); await page.waitForSelector('#film', { state: 'detached' }); h.setz(0);
  await film(); await zuEnde(); ok(await page.locator('#modal .sim-start').isVisible() && await zahl('[data-v="endless"].on'), 'nach dem Film: Endlos mit Startknopf'); await foto('wellen-danach');
  await tipp('.sim-start'); await page.waitForSelector('#minigame'); ok(await page.evaluate(() => [...document.querySelectorAll('video.film-loop')].every((v) => v.paused)), 'Schleife steht im Kampf');
}
async function gefecht() {
  const { page, kampf, zahl, foto, tipp, runter, bilder, film, zuEnde } = await seite();
  await tipp('.sim-duel'); ok(await zahl('.film-hero .film-play'), 'Titelbild Gefecht mit Filmknopf'); ok(await zahl('[data-act="duel-foe"]') >= 7, 'sieben Gegnerkarten'); await bilder('Gefecht'); await foto('gefecht'); await runter(620); await foto('gefecht-2'); await runter(0); await film(); await zuEnde(); ok(await zahl('[data-act="duel-foe"]') >= 7, 'nach dem Film: Gegnerwahl'); await foto('gefecht-danach');
  await page.setViewportSize({ width: 844, height: 390 }); await foto('gefecht-quer'); await page.setViewportSize({ width: 390, height: 844 });
  await tipp('[data-act="mg-view"][data-v="ship"]'); await bilder('Dein Schiff'); await foto('schiff'); await tipp('[data-act="mg-view"][data-v="hunt"]'); ok(await zahl('[data-act="jagd-wahl"]') >= 2, 'Ziele der Jagd'); await bilder('Jagd'); await foto('jagd'); await runter(500); await foto('jagd-2'); await runter(0);
  await film(); await zuEnde(); ok(await page.locator('.jd-map').count(), 'nach dem Film: Jagdkarte'); await foto('jagd-danach'); await kampf(); await tipp('.film-list [data-id="stille"]'); await page.waitForSelector('#film.playing'); await zuEnde(); ok(await zahl('.film-hero'), 'Film aus der Liste führt auf die Seite Stille Fahrt'); await kampf(); await tipp('[data-act="mg-game"][data-kind="stille"]'); ok(await zahl('.film-hero .film-play'), 'Titelbild Stille Fahrt mit Filmknopf'); await bilder('Stille Fahrt'); await foto('stille');
}
// Querfilme liegen auf dem hochkant gehaltenen Handy gedreht und füllen den ganzen Bildschirm, samt Regler
async function drehung() {
  const { page, kampf, tipp, foto } = await seite(), lage = () => page.evaluate(() => { const f = document.getElementById('film'), r = (q) => { const b = f.querySelector(q).getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, u: b.bottom }; }; return { gedreht: f.classList.contains('gedreht'), links: f.classList.contains('links'), v: r('video'), x: r('.film-x'), s: r('.film-seek'), t: f.querySelector('video').currentTime, b: innerWidth, h: innerHeight }; });
  // erst messen, wenn die Drehbewegung fertig ist (unter Last beginnt sie später)
  const steht = () => page.waitForFunction(() => { const b = document.querySelector('#film .film-stage'); return b.getAnimations().every((a) => a.playState === 'finished'); }, null, { polling: 100 });
  const auf = async (id) => { await kampf(); await tipp(`.film-list [data-id="${id}"]`); await page.waitForSelector('#film.playing'); await steht(); }, zu = async () => { await page.click('#film .film-x'); await page.waitForSelector('#film', { state: 'detached' }); };
  const nah = (a, b, e = 2) => Math.abs(a - b) <= e;
  await auf('wellen'); let l = await lage(); ok(l.gedreht && nah(l.v.w, l.b) && nah(l.v.h, l.h), `Film gedreht und bildschirmfüllend ${JSON.stringify(l.v)}`); ok(l.x.r > l.b - 80 && l.x.u > l.h - 60 && l.x.u <= l.h, `Schließen in der Ecke rechts unten ${JSON.stringify(l.x)}`);
  await page.evaluate(() => document.querySelector('#film video').pause()); await page.waitForTimeout(500); await page.mouse.click(l.s.x + l.s.w / 2, l.s.y + l.s.h * 0.75); await page.waitForTimeout(250); l = await lage(); ok(nah(l.t, 15, 0.6), `Regler gedreht: bei drei Vierteln steht ${l.t.toFixed(1)} s von 20`); await foto('gedreht');
  await page.evaluate(() => window.dispatchEvent(new DeviceMotionEvent('devicemotion', { accelerationIncludingGravity: { x: -9.6, y: 0.8, z: 1 } }))); await page.waitForTimeout(300); await steht(); l = await lage(); ok(l.links && l.x.r < 80 && l.x.y >= 0 && l.x.y < 60, `andersherum gekippt: Film steht richtig ${JSON.stringify(l.x)}`);
  await page.mouse.click(l.s.x + l.s.w / 2, l.s.y + l.s.h * 0.75); await page.waitForTimeout(250); l = await lage(); ok(nah(l.t, 5, 0.6), `Regler andersherum: ${l.t.toFixed(1)} s`);
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(500); l = await lage(); ok(!l.gedreht && nah(l.v.w, 844) && nah(l.v.h, 390), `quer gehalten: Film steht normal ${JSON.stringify(l.v)}`); await page.mouse.click(l.s.x + l.s.w * 0.5, l.s.y + l.s.h / 2); await page.waitForTimeout(250); ok(nah((await lage()).t, 10, 0.6), 'Regler quer'); await page.setViewportSize({ width: 390, height: 844 }); await zu();
  await auf('stille'); l = await lage(); ok(l.gedreht && nah(l.v.w, 390) && nah(l.v.h, 844), `Film mit Kinobalken füllt den Bildschirm ${JSON.stringify(l.v)}`); await zu();
  await auf('start'); ok(!(await lage()).gedreht, 'Hochformat-Film bleibt hochkant'); await zu();
}
const L = await Promise.allSettled([wellen(), gefecht(), drehung()]); for (const r of L) if (r.status === 'rejected') bad.push(String(r.reason?.stack ?? r.reason).slice(0, 600));
await browser.close(); console.log(bad.length ? 'FEHLER\n' + bad.join('\n') : 'Kampfseiten und Filme in Ordnung'); process.exit(bad.length ? 1 : 0);
