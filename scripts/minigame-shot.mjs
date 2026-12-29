// Minispiele prüfen: Vorschau-Menü, Einführung, Spielen mit Touch/Maus, Pause per Zurück-Taste, Auswertung.
// node scripts/minigame-shot.mjs <outdir> [breite]
import { chromium } from 'playwright';
import { launchOpts } from './browser.mjs';
import { distUrl } from './serve.mjs';
import { playSim, simTab } from './simNav.mjs';
const out = process.argv[2];
const width = Number(process.argv[3] ?? 390);
const browser = await chromium.launch(launchOpts());
const page = await browser.newPage({ viewport: { width, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); await page.addInitScript(() => { try { localStorage.setItem('x4-sektorbau-duell-film', 'aus'); } catch { /* ohne Speicher */ } });
const errors = [];
const fail = (msg) => errors.push(msg);
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(await distUrl());
await page.waitForTimeout(700);
await page.click('.start-card[data-kind="mining"]');
await page.evaluate(() => { const g = window.__game; g.state.help = { coachOff: true }; g.ui.modal = { type: 'minigames' }; g.refresh(); });
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/mg-0-menu.png` });
// Simulator: Heute-Leiste mit zehn Tagesaufgaben, Reiter Arbeit (sechs Spiele) und Kampf (drei Bild-Einträge: Wellen, Schweres Gefecht, Stille Fahrt)
if ((await page.locator('#modal .sim-day[data-act="mg-daily"]').count()) !== 10) fail('Heute-Leiste: Tagesaufgaben fehlen');
if ((await page.locator('#modal [data-act="mg-game"]').count()) !== 6) fail('Reiter „Arbeit“: Spiele fehlen');
await simTab(page, 'combat');
await page.waitForTimeout(200);
if ((await page.locator('#modal .sl-banner').count()) !== 3) fail('Reiter „Kampf“: Wellen, Schweres Gefecht oder Stille Fahrt fehlt');
await page.screenshot({ path: `${out}/mg-0-kampf.png` });
// Seite „Wellen“: Endlos mit zwei Spielarten, Einsätze mit neun Bildkarten, eigene Stufe, Start
await page.click('#modal .sim-wellen');
await page.waitForTimeout(200);
if ((await page.locator('#modal .sl-card').count()) !== 2 || (await page.locator('#modal .mg-side').count()) !== 4) fail('Wellen, Endlos: Spielarten oder Gegner fehlen');
await page.screenshot({ path: `${out}/mg-0-endlos.png` });
await page.click('#modal [data-act="mg-view"][data-v="missions"]');
await page.waitForTimeout(200);
if ((await page.locator('#modal .sl-card').count()) !== 9) fail('Wellen: Einsätze fehlen');
await page.click('#modal [data-act="wave-pick"][data-id="geleit"]');
await page.waitForTimeout(500);
await page.click('#modal [data-act="mg-side"][data-kind="xenon"]');
await page.waitForTimeout(200);
if ((await page.locator('#modal .sim-lv').count()) !== 5 || !(await page.locator('#modal .sim-start[data-act="mg-play"]').count())) fail('Spielseite unvollständig');
await page.screenshot({ path: `${out}/mg-0-seite.png` });
await page.click('#modal [data-act="mg-home"]');
await page.waitForTimeout(200);
// Hangar: Schiff auf der Plattform, Plaketten an den Bauteilen; Antippen öffnet die Schublade mit Karten, Antippen einer Karte baut sofort ein
const loView = async (view, slot) => { await page.click(`#modal .hgr-hot[data-view="${view}"]${slot ? `[data-slot="${slot}"]` : ''}`); await page.waitForTimeout(250); };
const loHome = async () => { await page.click('#modal .lo-back'); await page.waitForTimeout(250); };
const loShip = async (id) => { await page.click('#modal .hgr-name'); await page.waitForTimeout(250); await page.click(`#modal [data-act="loadout-set"][data-key="ship"][data-value="${id}"]`); await page.waitForTimeout(150); await loHome(); };
await page.click('#modal [data-act="loadout-open"]');
await page.waitForTimeout(500);
if ((await page.locator('#modal .hgr-hot').count()) < 3) fail('Hangar: Plaketten fehlen');
if (!(await page.locator('#modal .hgr-lines polyline').count())) fail('Hangar: keine Leitlinien zu den Bauteilen');
await page.screenshot({ path: `${out}/mg-0-hangar.png` });
await loShip('cobra');
await loView('weapon');
if (!(await page.locator('#modal .hgr.open').count())) fail('Hangar: Schublade öffnet sich nicht');
// Vergleich zum Eingebauten: andere Waffen zeigen Änderungen (grün/rot)
if (!(await page.locator('#modal .lo-d').count())) fail('Waffenwahl: keine Vergleichswerte');
// Kartenbilder der Waffen geladen
await page.waitForTimeout(400);
const wImgs = await page.$$eval('#modal .hgr-card .hgr-art img', (l) => l.filter((i) => i.complete && i.naturalWidth > 0).length);
if (wImgs < 9) fail(`Waffenwahl: nur ${wImgs} Kartenbilder geladen`);
await page.screenshot({ path: `${out}/mg-0-waffen.png` });
await page.click('#modal [data-act="loadout-set"][data-key="weapon"][data-value="tau"]');
await page.waitForTimeout(250);
if (!(await page.locator('#modal [data-act="lo-undo"]').count())) fail('Kein Rückgängig nach dem Einbau');
await page.screenshot({ path: `${out}/mg-0-loadout.png` });
await loHome();
if (!(await page.locator('#modal .hgr-hot[data-view="turret"]').count())) fail('Cobra: keine Türme wählbar');
if (!(await page.locator('#modal .hgr-hot', { hasText: 'Tau-Beschleuniger' }).count())) fail('Gewählte Waffe erscheint nicht am Schiff');
// Schiffswechsel mit den Pfeilen
await page.click('#modal [data-act="lo-ship"][data-dir="1"]');
await page.waitForTimeout(200);
if ((await page.evaluate(() => JSON.parse(localStorage.getItem('x4-sektorbau-ausruestung') ?? '{}').ship)) === 'cobra') fail('Pfeil wechselt das Schiff nicht');
// Zerstörer: schwere L-Türme mit eigenem Rohr wählbar
await loShip('klapperschlange');
await loView('lturret');
if ((await page.locator('#modal [data-key="lturret"]').count()) !== 4) fail('Klapperschlange: L-Türme nicht wählbar');
await page.click('#modal [data-act="loadout-set"][data-key="lturret"][data-value="boson"]');
await page.waitForTimeout(250);
await page.screenshot({ path: `${out}/mg-0-loadout-l.png` });
if ((await page.evaluate(() => JSON.parse(localStorage.getItem('x4-sektorbau-ausruestung') ?? '{}').lturret)) !== 'boson') fail('L-Turm-Wahl nicht gespeichert');
await loHome();
// Werkstatt: Sockel „Waffe“ öffnen, einen Schadensverstärker bauen – Wert liegt in der Spanne, Modteile werden abgezogen
await page.click('#modal [data-act="lo-mode"][data-mode="mods"]');
await page.waitForTimeout(250);
// Klapperschlange (L): Waffe, Triebwerk, Schild, Rumpf, Türme, Hangar (Flügelleute), Zielsystem – keine Raketen (keine Werfer)
const hotN = await page.locator('#modal .hgr-hot.mod').count();
if (hotN !== 7) fail(`Werkstatt: ${hotN} statt 7 Sockelarten bei der Klapperschlange`);
if (await page.locator('#modal .hgr-hot.mod[data-slot="missile"]').count()) fail('Werkstatt: Raketensockel ohne Werfer');
await loView('mod', 'weapon');
const parts0 = await page.evaluate(() => JSON.parse(localStorage.getItem('x4-sektorbau-mods') ?? 'null')?.parts ?? 10);
await page.click('#modal [data-act="mod-craft"][data-id="verstaerker"][data-q="1"]');
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/mg-0-mods.png` });
// Spanne grundlegend: regulär 6–12 %, in der Testphase der Mods 12–25 %
const modSaved = await page.evaluate(() => JSON.parse(localStorage.getItem('x4-sektorbau-mods') ?? 'null'));
const wm = modSaved?.ships?.klapperschlange?.weapon?.[0];
if (!wm || modSaved.parts !== parts0 - 3 || wm.value < 0.06 || wm.value > 0.25) fail(`Mod-Bau fehlerhaft: ${JSON.stringify(modSaved)}`);
// zwei Waffensockel: Reiter je Sockel
if ((await page.locator('#modal .mod-socks button').count()) !== 2) fail('Werkstatt: zwei Waffensockel der Klapperschlange fehlen');
await page.click('#modal [data-act="mod-remove"][data-slot="weapon"][data-idx="0"]');
await page.waitForTimeout(200);
await loHome();
await page.click('#modal [data-act="lo-mode"][data-mode="gear"]');
await page.waitForTimeout(200);
// Zurück-Taste: schließt erst die Schublade, dann den Hangar
await loView('shield');
await page.evaluate(() => history.back());
await page.waitForTimeout(300);
if (!(await page.locator('#modal .hgr:not(.open)').count())) fail('Zurück-Taste schließt die Schublade nicht');
await loShip('mamba');
await loView('weapon');
await page.click('#modal [data-act="loadout-set"][data-key="weapon"][data-value="puls"]');
await loHome();
await page.click('#modal [data-act="mg-back"]');
await page.waitForTimeout(200);
if (!(await page.locator('#modal [data-act="loadout-open"]').innerText()).includes('Mamba')) fail('Schiffswahl erscheint nicht im Menü (Zurück → Reiter Kampf)');
await simTab(page, 'work');
await page.waitForTimeout(200);

const phase = () => page.evaluate(() => window.__mg?.phase ?? null);
const mg = (fn, arg) => page.evaluate(fn, arg);

// --- Rohr-Puzzle ---
await playSim(page, 'pipes');
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/mg-1-pipes-intro.png` });
if ((await phase()) !== 'intro') fail('Einführung fehlt');
await page.click('#minigame [data-mg="start"]');
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/mg-2-pipes.png` });
// ein falsches Feld antippen: Züge zählen hoch
const [cx, cy] = await mg(() => { const g = window.__mg.game; return g.cellCenter(g.debugWrongCell()); });
await page.mouse.click(cx, cy);
await page.waitForTimeout(250);
const moves = await mg(() => window.__mg.game.moves);
if (moves !== 1) fail(`Antippen dreht nicht (Züge ${moves})`);
// Zurück-Taste pausiert
await page.evaluate(() => history.back());
await page.waitForTimeout(300);
if ((await phase()) !== 'pause') fail('Zurück-Taste pausiert nicht');
await page.screenshot({ path: `${out}/mg-3-pause.png` });
await page.click('#minigame [data-mg="resume"]');
// fast lösen, den Rest antippen
await mg(() => window.__mg.game.debugSolve(1));
for (let k = 0; k < 8 && (await phase()) === 'play'; k++) {
  const i = await mg(() => window.__mg.game.debugWrongCell());
  if (i < 0) break;
  const [x, y] = await mg((i) => window.__mg.game.cellCenter(i), i);
  await page.mouse.click(x, y);
  await page.waitForTimeout(200);
}
await page.waitForTimeout(700);
await page.screenshot({ path: `${out}/mg-4-pipes-solved.png` });
await page.waitForTimeout(1500);
if ((await phase()) !== 'end') fail('Rätsel gelöst, aber keine Auswertung');
await page.screenshot({ path: `${out}/mg-5-pipes-result.png` });
await page.click('#minigame [data-mg="quit"]');
await page.waitForTimeout(300);
if (await page.locator('#minigame').count()) fail('Minispiel schließt nicht');
if (!(await page.locator('#modal .mg-best').count())) fail('Bestwert wird nicht angezeigt');

// --- Erz ---
await playSim(page, 'ore', { level: 2 });
await page.waitForTimeout(300);
await page.click('#minigame [data-mg="start"]');
await page.waitForTimeout(200);
const vt = await mg(() => window.__mg.game.debugVeinTouch());
await page.mouse.move(vt[0], vt[1]);
await page.mouse.down();
for (let k = 0; k < 20; k++) {
  const p = await mg(() => window.__mg.game.debugVeinTouch());
  if (p) await page.mouse.move(p[0], p[1], { steps: 2 });
  await page.waitForTimeout(60);
}
await page.screenshot({ path: `${out}/mg-6-ore.png` });
await page.mouse.up();
const mined = await mg(() => window.__mg.game.mined);
if (!(mined > 0.5)) fail(`Laser baut nichts ab (${mined})`);
// Lasermodus umschalten (Taste B/F) und im Gestein bohren: Spannung steigt
const mb = await mg(() => window.__mg.game.modeBtn);
await page.mouse.click(mb[0], mb[1]);
await page.waitForTimeout(100);
if ((await mg(() => window.__mg.game.mode)) !== 'fine') fail('Lasermodus schaltet nicht um');
const rock = await mg(() => { const g = window.__mg.game; const [x, y] = g.debugTouchAt(-0.95, 0); return [x, y]; });
await page.mouse.move(rock[0], rock[1]);
await page.mouse.down();
await page.waitForTimeout(700);
await page.mouse.up();
await page.screenshot({ path: `${out}/mg-6b-ore-fine.png` });
// Pause-Taste hält nur an (Spielfeld sichtbar, kein Menü); nochmal tippen setzt fort, „Menü“ öffnet das Pausenmenü
await page.click('#minigame [data-mg="pause"]');
await page.waitForTimeout(200);
if ((await phase()) !== 'hold') fail('Pause-Taste hält nicht an');
if (await page.locator('#minigame [data-mg="abort"]').count()) fail('Pause-Taste öffnet gleich das Menü');
// angehalten bleibt die Fläche frei (Berührungen gehen ans Spiel); weiter geht es mit der Pause-Taste
await page.mouse.click(200, 500);
await page.waitForTimeout(200);
if ((await phase()) !== 'hold') fail('Tippen ins Spielfeld beendet die Pause');
await page.click('#minigame [data-mg="pause"]');
await page.waitForTimeout(200);
if ((await phase()) !== 'play') fail('Pause-Taste setzt nicht fort');
await page.click('#minigame [data-mg="pause"]'); await page.click('#minigame [data-mg="menu"]');
await page.click('#minigame [data-mg="abort"]');
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/mg-7-ore-result.png` });
await page.click('#minigame [data-mg="quit"]');

// --- Gas ---
await playSim(page, 'gas');
await page.waitForTimeout(300);
await page.click('#minigame [data-mg="start"]');
await page.waitForTimeout(200);
// linker Stick: Sammler fliegt nach rechts
const gx0 = await mg(() => window.__mg.game.x);
await page.mouse.move(90, 640);
await page.mouse.down();
await page.mouse.move(150, 640, { steps: 4 });
await page.waitForTimeout(600);
await page.mouse.up();
const gx1 = await mg(() => window.__mg.game.x);
if (!(gx1 > gx0 + 20)) fail(`Linker Stick bewegt den Sammler nicht (${gx0} → ${gx1})`);
// rechter Stick: Trichter vergrößern
const fu0 = await mg(() => window.__mg.game.funnel);
await page.mouse.move(width - 90, 640);
await page.mouse.down();
await page.mouse.move(width - 90, 580, { steps: 4 });
await page.waitForTimeout(500);
await page.mouse.up();
const fu1 = await mg(() => window.__mg.game.funnel);
if (!(fu1 > fu0 + 0.1)) fail(`Rechter Stick ändert den Trichter nicht (${fu0} → ${fu1})`);
for (let k = 0; k < 40; k++) {
  await mg(() => window.__mg.game.autopilot());
  await page.waitForTimeout(80);
}
await page.screenshot({ path: `${out}/mg-8-gas.png` });
const got = await mg(() => window.__mg.game.tank + window.__mg.game.secured);
if (!(got > 0.3)) fail(`Sammler sammelt nichts (${got})`);
await page.click('#minigame [data-mg="pause"]'); await page.click('#minigame [data-mg="menu"]');
await page.click('#minigame [data-mg="abort"]');
await page.click('#minigame [data-mg="quit"]');

// --- Frachtraum ---
await playSim(page, 'cargo');
await page.waitForTimeout(300);
await page.click('#minigame [data-mg="start"]');
await page.waitForTimeout(900);
const cb = await mg(() => { const g = window.__mg.game; const b = g.current; return b ? g.toPx(b.x, b.y) : null; });
if (!cb) fail('Frachtraum: kein Container an der Luke');
await page.mouse.move(cb[0], cb[1]);
await page.mouse.down();
await page.mouse.move(cb[0] - 30, cb[1] + 80, { steps: 5 });
await page.screenshot({ path: `${out}/mg-8b-cargo-aim.png` });
await page.mouse.up();
await page.waitForTimeout(700);
const pushed = await mg(() => window.__mg.game.boxes.some((b) => b.shots > 0));
if (!pushed) fail('Frachtraum: Stoß wirkt nicht');
for (let k = 0; k < 40; k++) { await mg(() => window.__mg.game.autopilot()); await page.waitForTimeout(60); }
await page.screenshot({ path: `${out}/mg-8c-cargo.png` });
await page.click('#minigame [data-mg="pause"]'); await page.click('#minigame [data-mg="menu"]');
await page.click('#minigame [data-mg="abort"]');
await page.click('#minigame [data-mg="quit"]');

// --- Superhighway ---
await playSim(page, 'highway');
await page.waitForTimeout(300);
await page.click('#minigame [data-mg="start"]');
await page.waitForTimeout(300);
const hx0 = await mg(() => window.__mg.game.me.x);
await page.mouse.move(width - 40, 700);
await page.mouse.down();
await page.waitForTimeout(400);
await page.mouse.up();
await page.waitForTimeout(500);
const hv = await mg(() => window.__mg.game.me);
if (!(hv.x > hx0 + 0.1 && hv.vx > 0.2)) fail(`Highway: Seitenschub wirkt nicht (${hx0} → ${hv.x}, v ${hv.vx})`);
for (let k = 0; k < 40; k++) { await mg(() => window.__mg.game.autopilot()); await page.waitForTimeout(60); }
await page.screenshot({ path: `${out}/mg-8d-highway.png` });
await page.click('#minigame [data-mg="pause"]'); await page.click('#minigame [data-mg="menu"]');
await page.click('#minigame [data-mg="abort"]');
await page.click('#minigame [data-mg="quit"]');

// --- Orbit-Andocken ---
await playSim(page, 'orbit');
await page.waitForTimeout(300);
await page.click('#minigame [data-mg="start"]');
await page.waitForTimeout(300);
const oa0 = await mg(() => { const s = window.__mg.game.ship; const r = Math.hypot(s.x, s.y), v2 = s.vx ** 2 + s.vy ** 2; return { e: v2 / 2 - 0.8 / r, f: window.__mg.game.fuel }; });
await page.mouse.move(width - 40, 780);
await page.mouse.down();
await page.waitForTimeout(500);
await page.mouse.up();
await page.waitForTimeout(300);
const oa1 = await mg(() => { const s = window.__mg.game.ship; const r = Math.hypot(s.x, s.y), v2 = s.vx ** 2 + s.vy ** 2; return { e: v2 / 2 - 0.8 / r, f: window.__mg.game.fuel }; });
if (!(oa1.e > oa0.e + 0.005 && oa1.f < oa0.f)) fail(`Orbit: Schub hebt die Bahn nicht (${JSON.stringify(oa0)} → ${JSON.stringify(oa1)})`);
for (let k = 0; k < 40; k++) { await mg(() => window.__mg.game.autopilot()); await page.waitForTimeout(60); }
await page.screenshot({ path: `${out}/mg-8e-orbit.png` });
await page.click('#minigame [data-mg="pause"]'); await page.click('#minigame [data-mg="menu"]');
await page.click('#minigame [data-mg="abort"]');
await page.click('#minigame [data-mg="quit"]');

// --- Kampf ---
for (const kind of ['pirates', 'xenon', 'khaak']) {
  await playSim(page, kind);
  await page.waitForTimeout(300);
  await page.click('#minigame [data-mg="start"]');
  // Joystick: Finger links unten halten und ziehen
  await page.mouse.move(100, 700);
  await page.mouse.down();
  await page.mouse.move(60, 640, { steps: 5 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/mg-9-${kind}.png` });
  await page.mouse.up();
  // Feuertaste halten: Bordkanonen feuern geradeaus
  await page.mouse.move(width - 66, 844 - 80);
  const fired0 = await mg(() => window.__mg.game.fired);
  await page.mouse.down();
  await page.waitForTimeout(400);
  // abgegebene Salven zählen (Geschosse, die schon getroffen haben, sind nicht mehr in der Liste)
  const shots = await mg(() => window.__mg.game.fired) - fired0;
  await page.mouse.up();
  if (!(shots > 0)) fail(`${kind}: Feuertaste feuert nicht`);
  // Raketentaste (die Werfer sind zu Beginn 2 Spielsekunden gesperrt; der Testbrowser läuft langsamer als die Uhr)
  await page.waitForFunction(() => window.__mg.game.missileCd <= 0, null, { timeout: 15000 }).catch(() => {});
  await page.mouse.click(width - 160, 844 - 54);
  await page.waitForTimeout(500);
  if (!(await mg(() => window.__mg.game.missilesUsed))) fail(`${kind}: Raketentaste reagiert nicht`);
  await page.screenshot({ path: `${out}/mg-9-${kind}-missiles.png` });
  const st = await mg(() => window.__mg.game.state);
  if (st.wave < 0) fail(`${kind}: keine Gegner`);
  // Welle besiegt: Verbesserungskarten erscheinen, Antippen wählt eine
  await mg(() => { const g = window.__mg.game; g.enemies = []; g.reinforce = []; });
  await page.waitForTimeout(400);
  if (!(await mg(() => window.__mg.game.state.choosing))) fail(`${kind}: keine Verbesserungskarten`);
  await page.screenshot({ path: `${out}/mg-10-${kind}-cards.png` });
  const rect = await mg(() => window.__mg.game.cardRects()[1]);
  await page.mouse.click(rect[0] + rect[2] / 2, rect[1] + rect[3] / 2);
  await page.waitForTimeout(300);
  if (await mg(() => window.__mg.game.state.choosing)) fail(`${kind}: Karte lässt sich nicht wählen`);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/mg-11-${kind}-wave2.png` });
  await page.click('#minigame [data-mg="pause"]'); await page.click('#minigame [data-mg="menu"]');
  await page.click('#minigame [data-mg="abort"]');
  await page.click('#minigame [data-mg="quit"]');
}
// --- Kampf-Einsätze: von der Seite „Wellen“ starten, kurz vorspulen (Autopilot), Bild ---
await simTab(page, 'combat');
await page.waitForTimeout(200);
await page.click('#modal .sim-wellen');
await page.waitForTimeout(200);
if ((await page.locator('#modal .sl-card.on[data-id="geleit"]').count()) !== 1) fail('Wellen: letzte Auswahl nicht gemerkt');
await page.locator('#modal .sl-list').first().scrollIntoViewIfNeeded();
await page.screenshot({ path: `${out}/mg-16-einsaetze.png` });
for (const [mission, kind] of [['station', 'xenon'], ['konvoi', 'pirates'], ['flucht', 'khaak'], ['bergung', 'pirates'], ['ueberfall', 'pirates'], ['nest', 'khaak'], ['nest', 'xenon'], ['hive', 'khaak']]) {
  await playSim(page, kind, { mission });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/mg-17-${mission}-${kind}-intro.png` });
  await page.click('#minigame [data-mg="start"]');
  await page.waitForTimeout(200);
  // 25 s vorspulen, damit Gegner, Container usw. im Bild sind
  await mg(() => { const g = window.__mg.game; for (let i = 0; i < 60 * 25 && !g.result(); i++) { g.autopilot(); g.update(1 / 60); } });
  await page.waitForTimeout(500);
  const st = await mg(() => window.__mg.game.state);
  if (st.mission !== mission) fail(`Einsatz ${mission}: falscher Einsatz (${st.mission})`);
  if (st.wave < 0) fail(`Einsatz ${mission}: keine Gegner`);
  await page.screenshot({ path: `${out}/mg-17-${mission}-${kind}.png` });
  // Einsatz vorzeitig zu Ende (z. B. Jäger zerstört): gleich über den Ergebnisbildschirm zurück, sonst pausieren und abbrechen
  // (die Runde läuft weiter: endet sie genau zwischen Prüfen und Klicken, kommt der Ergebnisbildschirm – dann dort weiter)
  // bis zu drei Versuche: Ergebnisbildschirm da → beenden; sonst pausieren und abbrechen (endet die Runde mitten im
  // Klicken, ist beim nächsten Versuch der Ergebnisbildschirm da)
  const quit = page.locator('#minigame [data-mg="quit"]');
  // (unter Last kann das Abbrechen-Klicken auslaufen – dann steht das Pausenmenü noch offen: dort weiter abbrechen)
  for (let k = 0; k < 5 && !(await quit.isVisible()); k++) {
    const abort = page.locator('#minigame [data-mg="abort"]');
    if (await abort.isVisible()) await abort.click({ timeout: 5000 }).catch(() => {});
    else if (await page.locator('#minigame [data-mg="menu"]').isVisible()) await page.click('#minigame [data-mg="menu"]', { timeout: 5000 }).catch(() => {});
    else if (await page.locator('#minigame [data-mg="pause"]').isVisible()) await page.click('#minigame [data-mg="pause"]', { timeout: 5000 }).catch(() => {});
    await quit.waitFor({ state: 'visible', timeout: 1500 }).catch(() => {});
  }
  await quit.click();
  await page.waitForTimeout(200);
}
await simTab(page, 'work');
await page.waitForTimeout(200);
// Tagesaufgabe (Heute-Leiste) und Endlos-Modus (Seite „Wellen“): Einführung mit Besonderheit und Nebenzielen
await page.click('#modal .sim-day[data-act="mg-daily"][data-kind="ore"]');
await page.waitForTimeout(300);
if (!(await page.locator('#minigame .mg-mut-box').count())) fail('Tagesaufgabe ohne Besonderheit');
if ((await page.locator('#minigame .mg-goals div').count()) !== 3) fail('Nebenziele fehlen');
await page.screenshot({ path: `${out}/mg-12-daily-intro.png` });
await page.click('#minigame [data-mg="quit"]');
await simTab(page, 'combat');
await page.waitForTimeout(200);
await page.click('#modal .sim-wellen');
await page.waitForTimeout(200);
await page.click('#modal [data-act="mg-view"][data-v="endless"]');
await page.waitForTimeout(200);
await page.click('#modal [data-act="mg-side"][data-kind="pirates"]');
await page.waitForTimeout(200);
await page.click('#modal .sim-start[data-act="mg-mode"][data-kind="pirates"]');
await page.waitForTimeout(300);
await page.click('#minigame [data-mg="start"]');
// abbrechen erst, wenn die erste Welle da ist: vorher gibt es keinen Rekord (auf langsamen Rechnern dauert das länger)
await page.waitForFunction(() => window.__mg?.phase === 'play' && window.__mg.game.wave >= 0, null, { timeout: 40000 }).catch(() => fail('Endlos startet nicht'));
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/mg-13-endless.png` });
await page.click('#minigame [data-mg="pause"]'); await page.click('#minigame [data-mg="menu"]');
await page.click('#minigame [data-mg="abort"]');
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/mg-14-endless-result.png` });
await page.click('#minigame [data-mg="quit"]');
await page.waitForTimeout(200);
if (!/Welle \d/.test(await page.locator('#modal .mg-side.pirates small').innerText())) fail('Endlos: Rekord nennt keine Welle');
await simTab(page, 'work');
await page.waitForTimeout(200);
await page.click('#modal [data-act="mg-game"][data-kind="highway"]');
await page.waitForTimeout(200);
await page.click('#modal [data-act="mg-level"][data-level="5"]');
await page.waitForTimeout(200);
if (!(await page.locator('#modal .sim-lv.locked.on').count()) || (await page.locator('#modal .sim-start[data-act="mg-play"]').count())) fail('Stufe 5 nicht gesperrt');
await page.screenshot({ path: `${out}/mg-15-menu-locked.png`, fullPage: false });
await page.click('#modal [data-act="mg-home"]');
// Hauptspiel läuft danach weiter
const t0 = await page.evaluate(() => window.__game.state.time);
await page.evaluate(() => { const g = window.__game; g.ui.modal = null; g.refresh(); });
await page.waitForTimeout(600);
const t1 = await page.evaluate(() => window.__game.state.time);
if (!(t1 > t0)) fail('Hauptspiel läuft nach dem Minispiel nicht weiter');

// Schweres Gefecht (Prototyp): eigener Eintrag im Reiter Kampf; Funk mit Antwort, Salve laden und feuern, Aufgeben
await page.evaluate(() => { const g = window.__game; g.ui.modal = { type: 'minigames', tab: 'combat' }; g.refresh(); });
await page.click('#modal .sim-duel');
await page.waitForTimeout(200);
await page.click('#modal [data-act="mg-play"]');
await page.waitForSelector('#minigame [data-mg="start"]');
await page.click('#minigame [data-mg="start"]');
const duel = await page.evaluate(() => {
  const g = window.__mg.game, s = g.sim;
  for (let i = 0; i < 600 && !s.ask; i++) g.update(1 / 60);
  const asked = !!s.ask; s.answer(0);
  g.auto = () => ({ mx: 0, my: -1, aim: -Math.PI / 2, charge: s.charge < 1 });
  for (let i = 0; i < 300 && !s.stats.salvos; i++) g.update(1 / 60);
  g.auto = null;
  return { asked, mood: s.mood, salvos: s.stats.salvos, fired: s.open };
});
if (!duel.asked || duel.mood !== 'respekt' || duel.salvos !== 1 || !duel.fired) fail('Schweres Gefecht: ' + JSON.stringify(duel));
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/mg-16-duell.png` });
await page.click('#minigame [data-mg="pause"]'); await page.click('#minigame [data-mg="menu"]');
await page.click('#minigame [data-mg="abort"]');
await page.waitForTimeout(200);
if (!(await page.locator('#minigame .mg-card.end').innerText()).includes('Gefecht abgebrochen')) fail('Schweres Gefecht: Auswertung fehlt');
await page.click('#minigame [data-mg="quit"]');

console.log(JSON.stringify({ errors }, null, 1));
await browser.close();
if (errors.length) process.exit(1);
