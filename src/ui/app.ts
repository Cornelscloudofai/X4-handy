// Steuerung: Spielschleife, Karte, Eingaben, Oberfläche und Speichern
import type { SchoolCtrl } from '../minigames/flightSchool';
import { coachNotify, markCoachSeen, renderCoach } from './coach';
import { undo, withUndo } from './undo';
import * as Y from '../engine/yard';
import { VENDOR_MAP } from '../data/vendors';
import { deliverWithShip } from '../engine/delivery';
import { acceptShipOrder, cancelShipBuild, queueShipBuild } from '../engine/yard';
import { NPC_MAP, SECTOR_MAP, SECTOR_RADIUS, marketInfo } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import * as A from '../engine/actions';
import { PATROL_R, PATROL_R_MIN, orderGroup, setCombatOrder } from '../engine/combat';
import { hostileState, hostilesIn, sendDefense, spawnHostile } from '../engine/hostiles';
import { FLAGSHIP_GAME, applyWingLosses, battleLevel, buyWingFighter, launchWingFighter, restockWing, setWingAuto, flagshipIn, resolveBattle, salvageWreck, wrecksOf } from '../engine/battle';
import { disableShip } from '../engine/tow';
import { loadoutFor } from '../minigames/loadout';
import { readPrologEnd, readPrologMark, setPrologEnd, setPrologMark, type PrologFacts } from '../minigames/prologMark';
import { GUNS, duelGear, duelShip, setDuelGear, setDuelShip, type GearSlot, type GunId } from '../minigames/duelGear';
import type { DuelShipId } from '../minigames/duelShip';
import { bigById, bigs, takeTale, talePick, taleState, type TaleSeen, duelWorld, freeFire, stilleLage, heavyState, payOff, spawnBig } from '../engine/heavy';
import { setFilmOff } from '../minigames/duelFilm';
import { GRADE, PARTS, salvage, togglePart, type PartId } from '../minigames/duelLoot';
import { mendPrize, scrapPrize, setCaptain, setSail, type PrizeId } from '../minigames/duelFleet';
import type { Job } from '../minigames/duelCrew';
import { duelWing, setDuelFoe, setDuelWing, setDuelScene, type FoeId, type RoamId, type Scene } from '../minigames/duelFoe';
import { HUNT_GOALS, cargoOf, goalOf, has, countHunt, type GoalId, type Hunt, prepare, decide, hunt, newHunt, onward, patch, saveHunt, travel } from '../minigames/duelHunt';
import { duelStats, hangarShip } from './duelHangar';
import { acceptContract } from '../engine/contracts';
import { defaultTradeRule } from '../engine/economy';
import { fieldById, stationById } from '../engine/logistics';
import { catchUp, step } from '../engine/sim';
import { loadLocal, newGame, newShip, saveLocal, clearLocal, serialize, SAVE_KEY } from '../engine/state';
import { SaveGuard } from './saveGuard';
import { claimMission } from '../engine/story';
import type { CombatOrder, RestAction, GameState, LogLink, Ship, TradeEndpoint } from '../engine/types';
import { onGameEvent } from '../engine/util';
import { Camera, attachInput } from '../render/camera';
import { drawScene, hasScene, preloadScene } from '../render/sceneBg';
import { buyGateRest, buyOutpostRest, buyScout, deliverGate, deliverOutpost, discover, peilDepth, regionOf, repairGate, sectorLabel, sendScout, sendThrough } from '../engine/explore';
import { showReveal } from './reveal';
import { runPeilung } from './peilung';
import { GALAXY_HEX, devRevealAll, drawGalaxy, drawGalaxyBackdrop, drawScouts, finishGalaxy, setDevRevealAll, galaxyHit, mapBounds, sectorCenter } from '../render/galaxyView';
import { SectorRenderer, shipLength } from '../render/sectorView';
import { ScreenFx } from '../render/screenFx';
import { stepSectorImage } from '../render/bgImages';
import { setWareIconStyle } from './wareIcons';
import { initTween } from './tween';
import { initInstall, installApp } from './install';
import { openFeedback } from './feedback';
import { introEnabled, runIntro, setIntroEnabled, startScreenDue, welcomeFirstStep } from './intro';
import { initFullscreen, toggleFullscreen } from './fullscreen';
import { playScene, sceneActive, sceneShot, warmScene } from './scene';
import { afterProlog, sceneFor } from '../data/scenes';
import { tale, type TaleCtx, type TaleId } from '../data/tales';
import { coreBoxes, moduleShape, placedModules, tubeCurve } from '../render/stationLayout';
import { cineActive, cineAfterDraw, cineInit, cineStart, cineStop, cineTick } from './cine';
import { hideMapFx } from '../render/effects';
import { litEnabled, setLitEnabled } from '../render/litBake';
import { initCamPanel } from '../minigames/camPanel';
import { autoBackup, collect, getBackup, listBackups, saveBackup } from './backup';
import * as SL from './slots';
import { initSaveFile, saveFile } from './saveFile';
import { sectorLayers } from '../render/bgImages';
import { dailyOpts, minigameBack, minigameOpen, openMinigame, warmPrologStage, preloadMinigames, setMinigameFeedback, type MiniKind, type MiniOpts } from '../minigames/host';
import { today, unlocked } from '../minigames/records';
import { flight, logFlight } from '../minigames/logbook';
import { parseKey, type Flugbuch } from './logbookView';
import { QUESTS } from '../minigames/duelQuests';
import { stilleLevel } from './stilleView';
import { feldzugAct, resumeAct } from './feldzugView';
import { setStilleMission, setStilleShip, stilleMission, stilleSquad } from '../minigames/stille/pick';
import type { MissionId } from '../minigames/stille/missions';
import type { OwnId } from '../minigames/stille/ships';
import { initLooks, setPaint, type PaintId } from '../render/shipLook';
import type { Mission } from '../minigames/missions';
import { setShipArt, shipArt, type FighterKind, type ShipArt } from '../render/shipArt';
import { MODS, QUALITY, ackRefund, craft, fmtStat, remove as removeMod, type ModQuality, type ModSlot } from '../minigames/mods';
import { hangarStats, layoutHangar, type LoMode, type LoView } from './loadoutView';
import { layoutZentrale } from './zentrale';
import { COMBAT_KINDS, nextLevel, setSimGear, simGear, type SimGame, type SimMission } from './simView';
import { duelStart, fitWave, keepWave, wavePick, type DuelView, type WaveView } from './battleView';
import { bindLoops, filmBack, playFilm, type FilmId } from './films';
import { tuneFromSlider } from '../minigames/tunePanel';
import { setFrameStyle, setMenuStyle } from './hudStyle';
import { earnParts } from '../minigames/mods';
import { boardFor, finishTask, incidentById, incidentGame, resolveIncident } from '../engine/incidents';
import { SHIPS, setEnvTest, modsOff, setModsOff, paleBackdrop, setPaleBackdrop, type EnvTest, applyLoadout, deleteLoadout, editLoadout, savedLoadouts, storeLoadout, takeTurretNote, type LoTag, broodTest, setHegTestMode, type HegTestMode, foesTest, setFoesTest, fogTest, setBroodTest, setFogTest, loadout, setControlMode, setLenkSetup, setEnemyBars, setEnemyTune, setLoadout, setSizeScale, type SizeScale, type ControlMode, type Loadout, type ShipId } from '../minigames/loadout';
import type { Level, Mode, Place } from '../minigames/common';
import { stormNow } from '../engine/phenomena';
import { FACTIONS } from '../data/sectors';
import { $, morph } from './dom';
import { fmtClock, fmtCr } from './format';
import { icon } from './icons';
import { setSound, sfx, soundEnabled } from './sound';
import { applyHudScale, hudScale, setHudScale } from './hudScale';
import { initLifecycle, meterPeak, preloadSamples, renderOffline, setLevel, setMusicStyle, settings as audioSettingsRef, type Bus } from '../audio/engine';
import { nextMood, renderMood, setNear, setScene, setSectorMood } from '../audio/ambience';
import { SOUND_DEMO } from '../audio/sounds';
import { sceneChanged as musicScene } from '../audio/music';
import { setMusicFx } from '../audio/rhythm';
import { initDragLists, isDragging } from './dragList';
import { defaultSellModal, shipClass } from './sellView';
import { buyOffers, defaultBuyModal } from './buyView';
import { deliveryShips, deliverySources } from './deliveryView';
import { marketEndpoint, tradeShips } from './tradeView';
import { activeOpportunity } from '../engine/trading';
import { deploySatellite } from '../engine/intel';
import { buyMineRight } from '../engine/mineRights';
import { startFieldStep } from '../engine/fieldUp';
import { saleOffers } from '../engine/sales';
import { SPEEDS, saveBgMode, saveIconStyle, saveLayers, saveLabelDensity, saveMotionSetting, savePlan, ui, type Panel, type PanelType } from './uistate';
import { computePlan, producible } from '../engine/planner';
import { activePlan, buildOrder, planMissing, diagramBounds, diagramEditor, nodePositions } from './plannerView';
import { editorBusy, fitView, initDiagramEditor } from './diagramEditor';
import { MODULE_MAP } from '../data/modules';
import { WARES } from '../data/wares';
import { cardHtml, commandHtml, hudHtml, modalHtml, navHtml, objectiveHtml, panelHtml, setSectorTab } from './views';
import { linkFrom, type LedgerFilter, type NewsFilter } from './newsView';

let state: GameState;
const renderer = new SectorRenderer();
const cam = new Camera();
const galaxyCam = new Camera();
let canvas: HTMLCanvasElement;
let ctx: CanvasRenderingContext2D;
let dpr = 1;
let lastFrame = 0;
let uiTimer = 0;
let saveTimer = 0;
/** Abstand der automatischen Speicherung (s); dazu kurz nach jeder Handlung und beim Verlassen */
const SAVE_EVERY = 10;
let wasMinigame = false;
let saveSoon = 0;
let saveWarned = 0;
/** nur eine geöffnete Instanz speichert (siehe saveGuard.ts) */
let guard: SaveGuard | null = null;
let dirtyUI = true;
let lastCredits = 0;
let creditFlash = '';
let creditFlashTimer = 0;
/** Angezeigter Kontostand: zählt sanft zum echten Wert hoch */
let shownCredits = 0;
const screenFx = new ScreenFx();
let pointerInUI = false;

// ---------- Start ----------

export function start(): void {
  applyHudScale();
  canvas = $('map') as HTMLCanvasElement;
  ctx = canvas.getContext('2d')!;
  const loaded = loadLocal();
  // diese Seite speichert ab jetzt; wird das Spiel anderswo neu geöffnet, hört sie damit auf
  try { guard = new SaveGuard(localStorage); guard.claim(() => { ui.modal = { type: 'superseded' }; refresh(); }); } catch { guard = null; }
  try { ui.slot = SL.readIdent(localStorage); } catch { ui.slot = null; }
  if (loaded) {
    state = loaded;
    // Spiel aus der Zeit vor den Spielständen: bekommt den ersten Platz
    if (!ui.slot) { ui.slot = { id: SL.FIRST_ID, name: 'Spiel 1', created: state.savedAt || Date.now() }; SL.writeIdent(localStorage, ui.slot); }
    // Sicherung beim Start, noch vor dem Nachholen der Abwesenheit (schützt auch vor Fehlern einer neuen Version)
    void autoBackup(localStorage, fullLabel(), 60 * 60e3);
    const away = Math.min(8 * 3600, Math.max(0, (Date.now() - state.savedAt) / 1000));
    if (away > 90) {
      const report = catchUp(state, away);
      ui.modal = { type: 'offline', ...report };
    }
  } else {
    state = newGame(undefined, 'mining');
    ui.modal = { type: 'welcome', step: welcomeFirstStep() };
    ui.fresh = true;
    // Andere Spielstände anbieten. Gibt es keine, fehlt der Spielstand vielleicht (vom Browser entfernt): dann die letzte Sicherung
    void loadSlots().then(async () => { if (ui.slots?.length) return; const l = await listBackups(); if (l[0] && ui.fresh) { ui.restoreHint = l[0]; refresh(); } });
  }
  ui.sector = state.stations[0]?.sector ?? 'zhin';
  lastCredits = state.credits;
  shownCredits = state.credits;
  setWareIconStyle(ui.iconStyle);
  initTween(() => !ui.reducedMotion);
  screenFx.onArrive = () => document.querySelector('#hud .chip.credits')?.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.08)', boxShadow: '0 0 22px rgba(255,211,107,0.55)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
  resize();
  window.addEventListener('resize', resize);
  // Vollbild: erstes Tippen schaltet es ein (wenn gewünscht); bei jedem Wechsel Größe und Einstellungen auffrischen
  initFullscreen(() => { resize(); refresh(); });
  cineInit({ state: () => state, ui, cam, canvas, refresh, toast });
  initCamPanel();
  new ResizeObserver(resize).observe(canvas);
  attachInput(canvas, () => (ui.view === 'galaxy' ? galaxyCam : cam), { onTap, onHoldStart, onHoldReady, onHoldCancel, onPress, onDrag, onDragEnd });
  const cmdLayer = document.createElement('div');
  cmdLayer.id = 'cmd';
  $('app').appendChild(cmdLayer);
  document.addEventListener('click', onClick);
  initZoomControl();
  // Hinweis-Rahmen folgt dem Ziel beim Scrollen
  let coachRaf = 0;
  document.addEventListener('scroll', () => { if (!coachRaf) coachRaf = requestAnimationFrame(() => { coachRaf = 0; renderCoach(state, ui); }); }, true);
  initBackButton();
  initLooks(() => { if (ui.modal) refresh(); });
  document.addEventListener('change', onChange);
  // Mischpult: Regler wirken sofort, ein kurzer Klang zeigt die neue Lautstärke
  document.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    const bus = el.dataset?.vol as Bus | 'master' | undefined;
    if (!bus) return;
    setLevel(bus, Number(el.value) / 100);
    if (bus === 'ui' || bus === 'master') sfx.tick(); else if (bus === 'sfx') sfx.hit();
  });
  initLifecycle();
  initEditor();
  // Schieberegler live nachführen
  document.addEventListener('input', (e) => { const f = (e.target as HTMLElement).dataset?.change ?? ''; if (['sell-amount', 'buy-amount', 'trade-amount', 'trade-margin', 'storage-share', 'storage-reserve', 'buy-price', 'buy-order-price', 'buy-order-fill', 'sell-order-price', 'sell-order-keep', 'sell-reserve', 'search', 'build-move-in', 'build-move-out', 'label-density', 'enemy-tune', 'hud-scale'].includes(f)) onChange(e); });
  initDragLists((list, uid, to) => {
    const st = list.dataset.st;
    if (st) { withUndo(state, () => ui.plan, 'Verschieben', () => A.moveQueued(state, st, Number(uid), to)); sfx.tap(); }
    refresh();
  });
  for (const id of ['bottom', 'hud', 'panel', 'modal']) {
    const el = $(id);
    el.addEventListener('pointerdown', () => (pointerInUI = true));
  }
  window.addEventListener('pointerup', () => setTimeout(() => (pointerInUI = false), 0));
  window.addEventListener('pointercancel', () => (pointerInUI = false));
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  window.addEventListener('pagehide', save);
  // iOS ignoriert „user-scalable=no“: Zwei-Finger-Gesten und Doppeltippen würden sonst die ganze Oberfläche zoomen
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && !(e.target as Element)?.closest?.('#map, .dg-editor, #minigame canvas')) e.preventDefault(); }, { passive: false });
  // Android friert Seiten im Hintergrund ein und beendet sie dann ohne weitere Nachricht
  document.addEventListener('freeze', save);
  onGameEvent((e) => {
    if (e.type === 'discovery') {
      showReveal(e.id, fmtClock(state.time), () => { ui.modal = { type: 'akte' }; refresh(); });
      if (ui.view === 'galaxy') { fitGalaxy(); ui.galaxySel = e.id; }
      refresh();
    }
    // Während ein Dialog offen ist, stören reine Infomeldungen – sie stehen weiter im Ereignisprotokoll
    if (e.type === 'toast' && !(ui.modal && e.kind === 'info')) toast(e.text, e.kind);
    if (e.type === 'sale' && e.sector === ui.sector && Math.abs(e.value) >= 1000 && ui.view === 'sector') {
      renderer.addFloat(e.sector, e.x, e.z, e.value);
      if (e.value > 0) sfx.coin(e.value);
      // Große Verkäufe: Credits fliegen zur Anzeige
      if (e.value >= COIN_MIN) {
        const [sx, sy] = cam.toScreen(e.x, e.z);
        const t = creditTarget();
        if (t && sx > -20 && sy > -20 && sx < cam.w + 20 && sy < cam.h + 20) screenFx.coinsTo(sx, sy, t[0], t[1], Math.round(4 + 3 * Math.log2(e.value / COIN_MIN)));
      }
    }
    if (e.type === 'chapter') chapterBanner(e);
    if (e.type === 'toast' && (e.kind === 'warn' || e.kind === 'bad')) sfx.warn();
    if (e.type === 'moduleDone') {
      sfx.buildDone();
      navigator.vibrate?.(15);
      const st = state.stations.find((x) => x.id === e.station);
      if (st) renderer.burstAt(st.sector, st.x, st.z, '#3fe0c5', 1);
    }
    if (e.type === 'shipBuilt') {
      sfx.launch();
      const st = state.stations.find((x) => x.id === e.station);
      if (st) renderer.burstAt(st.sector, st.x, st.z, '#ffb547', 1.4);
    }
    if (e.type === 'contractDone') sfx.success();
    if (e.type === 'boom') renderer.burstAt(e.sector, e.x, e.z, '#ff9a4a', e.big ? 2.2 : 1.4);
    if (e.type === 'arty') { renderer.artyAt(e.sector, e.x, e.z, e.tx, e.tz); renderer.burstAt(e.sector, e.tx, e.tz, '#ffb070', 0.9); }
    dirtyUI = true;
  });
  renderUI();
  fitSector();
  // Zugriff für automatisierte Tests
  (window as unknown as { __audio: unknown }).__audio = { names: SOUND_DEMO.map((x) => x[0]), render: (i: number, sec: number) => renderOffline(SOUND_DEMO[i][1], sec), meterPeak, ready: () => preloadSamples(new OfflineAudioContext(2, 1, 44100)), mood: (i: number, sec: number) => renderMood(i, sec) };
  (window as unknown as { __game: unknown }).__game = { get state() { return state; }, cam, galaxyCam, ui, refresh, step: (sec: number) => step(state, sec), actions: A, yard: Y, claim: () => claimMission(state), discover: (id: string) => discover(state, id), openPanel, gotoSector, renderer, setSimGear, heavy: { spawnBig, heavyState, taleState }, newShip: (cls: string) => { const s = newShip(state, cls, state.stations[0]); state.ships.push(s); return s; } };
  requestAnimationFrame(frame);
  // Intro beim echten Start (App-Version): Startschirm und Trailer, danach Karrierewahl bzw. Karte mit Titelmusik
  if (startScreenDue()) {
    document.body.classList.add('intro-on');
    runIntro(() => document.body.classList.remove('intro-on'));
  }
  // Feedback auch aus dem Pausenmenü der Minispiele
  setMinigameFeedback((context, cv) => openFeedback({ context, canvas: cv, summary: backupLabel(state), save: () => JSON.stringify(collect(localStorage, backupLabel(state))) }));
  initSaveFile();
  // als App installierbar und offline spielbar (nur unter eigener Adresse)
  initInstall(() => refresh());
  if (ui.modal?.type === 'welcome') warmPrologStage();
  // Minispiele im Hintergrund nachladen, sobald die Karte steht (der Start selbst bleibt schlank)
  // (höchstens 2 s auf einen ruhigen Moment warten – bei laufender Animation kommt der sonst sehr spät)
  setTimeout(() => {
    const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback;
    if (ric) ric(preloadMinigames, { timeout: 2000 }); else preloadMinigames();
  }, 3000);
  const boot = document.getElementById('boot');
  if (boot) { boot.style.opacity = '0'; setTimeout(() => boot.remove(), 500); }
}

function resize(): void {
  const r = canvas.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(r.width * dpr);
  canvas.height = Math.round(r.height * dpr);
  const first = cam.w === 1;
  cam.w = galaxyCam.w = r.width;
  cam.h = galaxyCam.h = r.height;
  if (first) fitSector();
  else cam.maxZoom = nearZoomMax();
  fitGalaxy();
}

function hudHeight(): number {
  return (document.getElementById('hud')?.getBoundingClientRect().height ?? 120) + 10;
}

function bottomHeight(): number {
  return (document.getElementById('nav')?.getBoundingClientRect().height ?? 70) + 12;
}

/** Höchster Zoom: das kleinste Schiff (S) füllt gut drei Viertel der kürzeren Bildschirmseite */
function nearZoomMax(): number {
  // so nah, dass ein S-Schiff rund 78 % des Bildschirms füllt (Schiffslänge wächst über Zoom 40 linear)
  return Math.max(40, (0.78 * Math.min(cam.w, cam.h)) / (shipLength('S', 1000) / 1000));
}

function fitSector(): void {
  cam.fit(SECTOR_RADIUS, bottomHeight() + 50, Math.min(hudHeight(), cam.h * 0.4));
  cam.maxZoom = nearZoomMax();
}

function fitGalaxy(): void {
  // ganze Karte sichtbar (alle Sechsecke samt Rand), unten Platz für die Sektorkarte nach einem Tipp
  // Platz oben: bis unter die Werkzeugleiste (nach dem Umschalten neu gemessen, s. Aufrufer)
  const top = (document.querySelector('#hud .tool-row')?.getBoundingClientRect().bottom ?? 110) + 8;
  const bottom = bottomHeight() + 8;
  // Maßstab wie gewohnt (Sechsecke gut lesbar); passt die Karte nicht ganz, lässt sie sich verschieben
  galaxyCam.fit(GALAXY_HEX * 3.3, bottom, top);
  const b = mapBounds(state);
  const usable = Math.max(100, galaxyCam.h - top - bottom);
  galaxyCam.zoom = Math.max(devRevealAll() ? 0.3 : 0.42, Math.min(galaxyCam.zoom, usable / (b.z1 - b.z0), galaxyCam.w / (b.x1 - b.x0)));
  galaxyCam.fitZoom = galaxyCam.zoom;
  galaxyCam.x = (b.x0 + b.x1) / 2;
  galaxyCam.z = (b.z0 + b.z1) / 2 + (bottom - top) / 2 / galaxyCam.zoom;
  galaxyCam.minZoom = galaxyCam.zoom * 0.6;
}

// ---------- Schleife ----------

let audioSceneNow = '';
let moodSector = '';
let lastNear = -1;
function audioScene(s: 'map' | 'minigame' | 'menu'): void {
  if (s !== audioSceneNow) { audioSceneNow = s; setScene(s); musicScene(s); }
}

function frame(now: number): void {
  const dt = Math.min(0.25, lastFrame ? (now - lastFrame) / 1000 : 0.016);
  lastFrame = now;
  // Speichern läuft immer, auch während eines Minispiels; nach dessen Ende (Ergebnis ist verbucht) sofort
  saveTimer += dt;
  const mg = minigameOpen();
  if (saveTimer > SAVE_EVERY || (wasMinigame && !mg)) { saveTimer = 0; save(); }
  wasMinigame = mg;
  // Während eines Minispiels ruht das Hauptspiel (keine Simulation, kein Zeichnen)
  if (mg) { audioScene('minigame'); requestAnimationFrame(frame); return; }
  audioScene(ui.modal?.type === 'welcome' ? 'menu' : 'map');
  if (ui.sector !== moodSector) { moodSector = ui.sector; setSectorMood(moodSector); }
  // Stationsbrummen: je näher herangezoomt, desto deutlicher
  const nearV = ui.view === 'sector' ? Math.max(0, Math.min(1, (cam.zoom / (cam.fitZoom || 1) - 3) / 10)) : 0;
  if (Math.abs(nearV - lastNear) > 0.03) { lastNear = nearV; setNear(nearV); }
  if (!ui.paused && !(ui.modal && (ui.modal.type === 'welcome' || ui.modal.type === 'offline')) && !sceneActive()) step(state, dt * state.speed);
  runTales();
  cinePos = cineTick(dt);
  followShip();
  zoomTick(dt);
  sceneCamera(now);
  const c = ui.view === 'galaxy' ? galaxyCam : cam;
  c.update(dt, ui.view === 'galaxy' ? GALAXY_HEX * 14 : SECTOR_RADIUS * 1.1);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Solange das Intro den Bildschirm ganz verdeckt, nichts zeichnen (erst beim Ausblenden wieder)
  const covered = document.body.classList.contains('intro-on') && !document.querySelector('#intro.out');
  if (covered) {
    // Intro deckt alles ab: nur die Bilder des Startsektors schon laden
    preloadScene(ui.sector);
  } else if (ui.view === 'galaxy') {
    drawGalaxyBackdrop(ctx, galaxyCam, now);
    drawGalaxy(ctx, state, galaxyCam, ui.galaxySel, ui.sector, now);
    drawScouts(ctx, state, galaxyCam, now);
    finishGalaxy(ctx, true);
    hideMapFx(canvas);
  } else {
    finishGalaxy(ctx, false);
    renderer.draw(ctx, state, ui, cam, now, dt);
    cineAfterDraw();
  }
  placeOrb();
  screenFx.enabled = !ui.reducedMotion;
  screenFx.draw(ctx, dt);
  tickCredits(dt);
  // Credits-Anzeige kurz einfärben
  if (Math.abs(state.credits - lastCredits) > 1) {
    creditFlash = state.credits > lastCredits ? 'flash-up' : 'flash-down';
    creditFlashTimer = 0.6;
    lastCredits = state.credits;
  }
  if (creditFlashTimer > 0) { creditFlashTimer -= dt; if (creditFlashTimer <= 0) { creditFlash = ''; dirtyUI = true; } }
  uiTimer -= dt;
  if (dirtyUI || uiTimer <= 0) {
    if (!pointerInUI && !isDragging() && !editorBusy()) { renderUI(); dirtyUI = false; }
    uiTimer = 0.33;
  }
  requestAnimationFrame(frame);
}

// ---------- Erzählung ----------

/** Lage für eine Szene der Hegemonie: Station, Uhrzeit, Kamerapunkte und Bauzeichnung aus dem laufenden Spiel */
function taleCtx(id: TaleId, s: TaleSeen): TaleCtx {
  const st = stationById(state, s.station), t = taleState(state), big = bigs(state).find((h) => h.big!.id === (id === 'depot' ? 'senkblei' : 'richtmass')), parts = st ? placedModules(st) : [];
  return {
    station: st?.name ?? s.name, sector: SECTOR_MAP[st?.sector ?? '']?.name ?? 'Familie Zhin', clock: fmtClock(s.t), mods: parts.length || 1, funk: heavyState(state).past.crew.mates[3].name, work: s.work, first: t.picks.messung, help: t.picks.gemessen,
    ...(st ? { home: { sector: st.sector, x: st.x, z: st.z } } : {}), ...(big && st && big.sector === st.sector ? { foe: { sector: big.sector, x: big.x, z: big.z } } : {}),
    plan: [...(st ? coreBoxes(st.id).map((q) => ({ ...q, c: 0, dock: false, core: true })) : []), ...parts.map(({ m, p }) => { const q = moduleShape(MODULE_MAP[m.def]); return { x: p.x, y: p.y, ang: p.ang, c: q.c, a: q.a, b: q.b, dock: MODULE_MAP[m.def]?.kind === 'dock', tube: tubeCurve(p, MODULE_MAP[m.def]) ?? undefined }; })],
  };
}
function playTale(id: TaleId, s: TaleSeen, live: boolean): void {
  ui.modal = null; ui.panel = null; ui.selection = null; ui.follow = undefined; refresh();
  let msg = '';
  playScene(tale(id, taleCtx(id, s)), () => {
    if (msg) toast(msg, 'info');
    // danach gleich zur Lage: jetzt wird entschieden, wer hinfliegt
    const h = live && (id === 'messung' || id === 'depot') ? bigs(state).find((q) => q.big!.id === (id === 'depot' ? 'senkblei' : 'richtmass')) : undefined;
    const st = stationById(state, s.station);
    if (h) { focusOn(h.x, h.z, h.sector); ui.modal = { type: 'heavy', id: h.id }; } else if (st) focusOn(st.x, st.z, st.sector);
    if (live) save();
    refresh();
  }, live ? (pick) => { msg = talePick(state, id, pick) || msg; } : undefined);
}
/** Vorgemerkte Szene abspielen, sobald nichts anderes offen ist */
function runTales(): void {
  if (!state.heavy?.tale?.queue.length || sceneActive() || ui.modal || ui.panel || ui.placing || ui.order || cineActive() || pointerInUI || document.getElementById('intro') || document.getElementById('reveal')) return;
  const q = takeTale(state); if (q) playTale(q.id, q.s, true);
}
/** Kamerafahrt einer Szene: führt die Karte, solange die Szene sie zeigt */
function sceneCamera(now: number): void {
  const p = sceneShot(now); if (!p) { if (ui.cine && !cineActive()) ui.cine = false; return; }
  ui.view = 'sector'; ui.sector = p.sector; ui.cine = true;
  cam.followPos = null; cam.cancelFlight(); cam.vx = cam.vz = 0; cam.x = p.x; cam.z = p.z; cam.zoom = Math.max(cam.minZoom, Math.min(cam.maxZoom, p.zoom * Math.max(0.8, Math.min(1.6, Math.min(cam.w, cam.h) / 390))));
}

/** Kamera bleibt auf dem verfolgten Schiff – auch über Sprungtore; Verschieben der Karte beendet das Folgen */
let pannedSeen = 0;
let cinePos: { x: number; z: number } | null = null;
function followShip(): void {
  if (cam.panned !== pannedSeen) { pannedSeen = cam.panned; if (ui.follow) { ui.follow = undefined; dirtyUI = true; } }
  const s = ui.follow ? state.ships.find((x) => x.id === ui.follow) : undefined;
  if (!s || ui.view !== 'sector') {
    if (ui.follow && !s) { ui.follow = undefined; dirtyUI = true; }
    cam.followPos = null;
    return;
  }
  if (s.sector !== ui.sector) { ui.sector = s.sector; dirtyUI = true; }
  // Kinoansicht: Schiff mittig mit Vorhalt in Flugrichtung (keine Leisten zu umgehen)
  cam.followPos = cinePos ?? { x: s.x, z: s.z + (bottomHeight() + 120) / 2 / cam.zoom };
}

/** Ab diesem Verkaufswert fliegen Credits zur Anzeige */
const COIN_MIN = 20_000;

/** Mitte der Credits-Anzeige in Kartenkoordinaten (Bildschirmpixel relativ zur Karte) */
function creditTarget(): [number, number] | null {
  const el = document.querySelector('#hud .chip.credits');
  if (!el) return null;
  const r = el.getBoundingClientRect(), c = canvas.getBoundingClientRect();
  return [r.left + r.width / 2 - c.left, r.top + r.height / 2 - c.top];
}

/** Kontostand sanft nachzählen (ohne Animationen sofort) */
function tickCredits(dt: number): void {
  const diff = state.credits - shownCredits;
  if (!diff) return;
  shownCredits = ui.reducedMotion || Math.abs(diff) < 1 ? state.credits : shownCredits + diff * (1 - Math.exp(-dt * 4.5));
  if (Math.abs(state.credits - shownCredits) < 1) shownCredits = state.credits;
  const el = document.querySelector('#hud .chip.credits b');
  const text = fmtCr(shownCredits);
  if (el && el.textContent !== text) el.textContent = text;
}

/** Großes Banner in Fraktionsfarbe, wenn ein Kapitel abgeschlossen ist */
function chapterBanner(e: { index: number; title: string; credits: number; faction: keyof typeof FACTIONS }): void {
  sfx.chapter();
  const color = FACTIONS[e.faction].color;
  const host = $('banner');
  host.innerHTML = `<div class="banner-in" style="--fc:${color}"><div class="banner-glow"></div><small>Kapitel ${e.index + 1} abgeschlossen</small><b>${e.title.replace(/[<&>]/g, '')}</b><span class="num">+${fmtCr(e.credits)}</span></div>`;
  host.hidden = false;
  host.classList.toggle('still', ui.reducedMotion);
  host.classList.remove('show');
  void host.offsetWidth;
  host.classList.add('show');
  navigator.vibrate?.([30, 60, 90]);
  const c = canvas.getBoundingClientRect();
  const box = host.firstElementChild!.getBoundingClientRect();
  const cx = box.left + box.width / 2 - c.left, cy = box.top + box.height / 2 - c.top;
  screenFx.burst(cx, cy, color, 70);
  setTimeout(() => {
    const t = creditTarget();
    if (t) screenFx.coinsTo(cx, cy + 20, t[0], t[1], 16);
  }, 900);
  clearTimeout(bannerTimer);
  // Hinweisblase während des Banners ausblenden, damit sich nichts überlagert
  document.body.classList.add('banner-on');
  bannerTimer = window.setTimeout(() => { host.classList.remove('show'); host.hidden = true; document.body.classList.remove('banner-on'); }, 3200);
}
let bannerTimer = 0;

/** Wo im Spiel das Feedback entsteht (Ansicht, Sektor, offenes Fenster) */
function feedbackContext(): string {
  const p = ui.panel ? ` · Fenster ${ui.panel.type}${ui.panel.tab ? '/' + ui.panel.tab : ''}` : '';
  return `${ui.view === 'galaxy' ? 'Galaxiekarte' : 'Sektorkarte'} ${ui.sector}${p}`;
}

/** Beschreibung einer Sicherung: Spieltag, Credits, Kapitel */
function backupLabel(s: GameState): string {
  return `Tag ${Math.floor(s.time / 86400) + 1} · ${fmtCr(s.credits)} · Kapitel ${(s.story?.index ?? 0) + 1}`;
}

/** Sicherungen nennen auch das Spiel, zu dem sie gehören */
const fullLabel = (): string => `${ui.slot ? ui.slot.name + ' · ' : ''}${backupLabel(state)}`;

// ---------- Spielstände ----------

const bigStation = () => [...state.stations].sort((a, b) => b.modules.length - a.modules.length)[0];
/** Bild für die Liste: die größte Station vor dem Himmel ihres Sektors */
function slotPic(): string | undefined {
  const st = bigStation();
  const sky = st && sectorLayers(st.sector);
  if (!st || sky === null) return undefined;
  try {
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = 1280; c.height = 720;
    g.imageSmoothingQuality = 'high';
    g.fillStyle = '#050b14'; g.fillRect(0, 0, 1280, 720);
    if (sky) { const k = Math.max(1280 / sky.w, 720 / sky.h); for (const l of [sky.base, sky.stars]) g.drawImage(l, 640 - (sky.w * k) / 2, 360 - (sky.h * k) / 2, sky.w * k, sky.h * k); }
    // Himmel abdunkeln, damit die Station davor steht
    g.fillStyle = 'rgba(5, 11, 20, 0.42)'; g.fillRect(0, 0, 1280, 720);
    // etwas nach rechts: links unten stehen Name und Fortschritt
    g.translate(190, 0);
    renderer.drawPortrait(g, st, 1280, 660, cam, performance.now(), 0.05);
    return c.toDataURL('image/jpeg', 0.92);
  } catch { return undefined; }
}

let lastPark = 0;
/** laufendes Spiel auf seinen Platz in der Liste schreiben, nebenbei ohne neues Bild. false: hat nicht geklappt, dann darf nichts ersetzt werden */
async function park(pic = true): Promise<boolean> {
  if (ui.fresh || !ui.slot) return true;
  if (guard && !guard.mayWrite()) return false;
  lastPark = Date.now();
  const keys = SL.progressOf(localStorage);
  keys[SAVE_KEY] = serialize(state);
  keys[SL.SLOT_KEY] = JSON.stringify(ui.slot);
  return SL.putSlot({ ...ui.slot, saved: Date.now(), info: SL.infoOf(state), pic: pic ? slotPic() : undefined, keys });
}

async function loadSlots(): Promise<void> {
  if (!(await SL.slotsAvailable())) { ui.slotsOff = true; refresh(); return; }
  ui.slots = await SL.listSlots();
  refresh();
}
/** Seite „Spielstand“ geöffnet: laufendes Spiel mit frischem Bild eintragen und die Liste zeigen */
let picDone = false;
async function openSlots(): Promise<void> {
  save();
  // lädt der Himmel des Sektors noch, erst ohne neues Bild zeigen und das Bild gleich nachreichen
  const st = bigStation(), sky = (): boolean => !st || sectorLayers(st.sector) !== null, now = sky();
  await park(now);
  await loadSlots();
  if (now && picDone) return;
  const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  for (let i = 0; i < 60 && slotsOpen && !sky(); i++) await wait(200);
  if (slotsOpen && (await park())) await loadSlots();
  // Beim ersten Mal lädt das Zeichnen erst die Bilder der Module: kurz darauf noch einmal, dann stehen sie im Bild
  await wait(1800);
  if (slotsOpen && (await park())) { picDone = true; await loadSlots(); }
}

/** Fortschritt austauschen und die Seite neu laden (Rekorde, Ausrüstung und Flugbuch liegen im Speicher der Module) */
function swapTo(keys: Record<string, string>): void {
  // ab hier nicht mehr speichern – sonst schriebe das Verlassen der Seite den alten Stand wieder zurück
  leaving = true;
  try { SL.applyProgress(localStorage, keys); } catch {
    leaving = false;
    toast('Der Speicher dieses Browsers ist voll. Es wurde nichts verändert.', 'warn');
    return;
  }
  location.reload();
}

/** Vor dem Wechseln: laufendes Spiel sicher ablegen. Klappt das nicht, bleibt alles, wie es ist */
async function parkOrStop(): Promise<boolean> {
  save();
  if (await park()) return true;
  toast('Dein jetziges Spiel ließ sich nicht speichern. Deshalb wurde nichts gewechselt.', 'bad');
  return false;
}

async function playSlot(id: string): Promise<void> {
  if (!ui.fresh && id === ui.slot?.id) { ui.modal = null; refresh(); return; }
  const q = await SL.getSlot(id);
  if (!q) { toast('Diesen Spielstand gibt es nicht mehr.', 'warn'); await loadSlots(); return; }
  if (await parkOrStop()) swapTo(q.keys);
}

async function newSlot(name: string): Promise<void> {
  if (!(await parkOrStop())) return;
  const now = Date.now(), names = (await SL.listSlots()).map((s) => s.name);
  swapTo({ [SL.SLOT_KEY]: JSON.stringify({ id: SL.newId(now), name: SL.freeName(name || SL.nextName(names), names), created: now }) });
}

/** Zeile unter den Knöpfen, dort wo gerade getippt wurde */
function slotSay(note: string): void {
  if (ui.modal?.type === 'slot') ui.modal = { ...ui.modal, note }; else ui.slotNote = note;
  refresh();
}

/** Speicherdatei eines Spiels; ohne id das laufende (auch wenn der Browser keine Liste erlaubt) */
async function slotToFile(id: string): Promise<void> {
  const running = !id || id === ui.slot?.id;
  if (running) save();
  const q: SL.Slot | null = running
    ? { ...(ui.slot ?? { id: '', name: 'Spiel', created: Date.now() }), saved: Date.now(), info: SL.infoOf(state), pic: slotPic(), keys: { ...SL.progressOf(localStorage), [SAVE_KEY]: serialize(state) } }
    : await SL.getSlot(id);
  if (!q) return;
  const label = `${q.name} · Tag ${q.info.day} · ${fmtCr(q.info.credits)} · Kapitel ${q.info.chapter}`, name = SL.fileName(q);
  const r = await saveFile(name, SL.fileText(q, SL.deviceOf(localStorage), label));
  if (r === 'ok') slotSay(`Gesichert als „${name}“. Die Datei liegt bei deinen Downloads.`);
  else if (r === 'abgelehnt') slotSay('Abgebrochen, es wurde keine Datei gespeichert.');
  else if (running) { ui.modal = { type: 'export', text: SL.fileText({ ...q, pic: undefined }, SL.deviceOf(localStorage), label), noFile: true }; refresh(); }
  else slotSay('Dateien lassen sich hier nicht speichern. Spiele diesen Stand kurz weiter und nutze dann „Spielstand als Text“.');
}

/** Datei oder eingefügten Text prüfen und zeigen, was darin steckt */
async function slotFromText(text: string, fail: (msg: string) => void): Promise<void> {
  const slot = SL.readFile(text, (await SL.listSlots()).map((s) => s.name));
  if (!slot) { fail('Darin steckt kein Spielstand von X4 Sektorbau.'); return; }
  ui.modal = { type: 'slotFound', slot };
  refresh();
}
async function addSlot(slot: SL.Slot, play: boolean): Promise<void> {
  // ohne Liste (privates Fenster) ersetzt der gefundene Stand das laufende Spiel; auf einem neuen Gerät kommen die Einstellungen mit
  if (ui.slotsOff) { swapTo(slot.keys); return; }
  const keys = Object.fromEntries(Object.entries(slot.keys).filter(([k]) => ui.fresh || !SL.DEVICE_KEYS.includes(k)));
  if (!(await SL.putSlot({ ...slot, keys }))) { toast('Der Spielstand ließ sich nicht ablegen (Speicher voll?).', 'bad'); return; }
  if (play) { await playSlot(slot.id); return; }
  ui.modal = null;
  ui.slotNote = `„${slot.name}“ ist jetzt in deiner Liste.`;
  await loadSlots();
}
async function copySlot(): Promise<void> {
  if (!ui.slot || !(await parkOrStop())) return;
  const q = await SL.getSlot(ui.slot.id), names = (await SL.listSlots()).map((s) => s.name);
  if (!q) return;
  const ident = { id: SL.newId(), name: SL.freeName(`${q.name} – Tag ${q.info.day}`, names), created: q.created };
  const ok = await SL.putSlot({ ...q, ...ident, keys: { ...q.keys, [SL.SLOT_KEY]: JSON.stringify(ident) } });
  await loadSlots();
  slotSay(ok ? `Kopie „${ident.name}“ angelegt. Du spielst in „${q.name}“ weiter.` : 'Die Kopie ließ sich nicht anlegen (Speicher voll?).');
}
async function nameSlot(id: string, name: string): Promise<void> {
  const n = name.trim().slice(0, 40);
  if (!n) return;
  if (id === ui.slot?.id) { ui.slot = { ...ui.slot, name: n }; SL.writeIdent(localStorage, ui.slot); }
  await SL.renameSlot(id, n);
  await loadSlots();
}

/** Zu einer Sicherung zurück: Sie ersetzt den Stand des Spiels, zu dem sie gehört. Was gerade läuft, wird vorher gesichert */
async function replaceAll(b: import('./backup').BackupData): Promise<void> {
  if (!b.keys[SAVE_KEY]) { toast('In dieser Sicherung fehlt der Spielstand.', 'warn'); return; }
  // Sicherungen aus der Zeit vor den Spielständen gehören zum ersten Spiel
  const to = SL.identOf(b.keys) ?? { id: SL.FIRST_ID, name: 'Spiel 1', created: b.created };
  if (!ui.fresh) {
    save();
    await saveBackup(collect(localStorage, 'Vor dem Laden · ' + fullLabel()));
    if (!(await SL.slotsAvailable())) to.id = ui.slot?.id ?? to.id; else if (!(await parkOrStop())) return;
  }
  const old = await SL.getSlot(to.id);
  if (old) {
    to.name = old.name;
    // gehört die Sicherung zu einem anderen Spiel, auch dessen letzten Stand vorher aufheben
    if (to.id !== ui.slot?.id || ui.fresh) await saveBackup({ format: b.format, version: 1, created: Date.now(), label: `Vor dem Laden · ${old.name} · Tag ${old.info.day} · ${fmtCr(old.info.credits)} · Kapitel ${old.info.chapter}`, keys: old.keys });
  }
  swapTo({ ...b.keys, [SL.SLOT_KEY]: JSON.stringify(to) });
}

async function restoreBackup(id: number): Promise<void> {
  const b = await getBackup(id);
  if (!b) { toast('Diese Sicherung gibt es nicht mehr.', 'warn'); return; }
  await replaceAll(b);
}

let leaving = false;

function save(): void {
  // noch kein Spiel begonnen (Willkommen, Prolog): nichts speichern, sonst fehlte beim nächsten Start die Wahl des Schiffs
  if (!state || leaving || ui.fresh) return;
  clearTimeout(saveSoon);
  // eine neuere Instanz hat übernommen: deren Stand nicht mit dem älteren von hier überschreiben
  if (guard && !guard.mayWrite()) return;
  const ok = saveLocal(state);
  if (ok) {
    void autoBackup(localStorage, fullLabel(), 20 * 60e3);
    if (Date.now() - lastPark > 3 * 60e3 && !minigameOpen()) void park(false);
  }
  else {
    // Speichern gescheitert (meist Speicher voll): sofort eine Notsicherung mit dem aktuellen Stand und deutlich warnen
    const snap = collect(localStorage, 'Notsicherung · ' + fullLabel());
    snap.keys[SAVE_KEY] = serialize(state);
    void saveBackup(snap);
    if (Date.now() - saveWarned > 60e3) { saveWarned = Date.now(); toast('Speichern fehlgeschlagen – Notsicherung angelegt. Bitte unter „Mehr → Spielstand“ eine Datei sichern.', 'bad'); }
  }
  ui.saveBad = !ok;
  ui.saveStatus = ok ? `Speichert von selbst, zuletzt um ${new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'Speichern klappt auf diesem Gerät nicht. Sichere dein Spiel als Datei.';
}

/** Kurz nach einer Handlung speichern (mehrere schnelle Handlungen ergeben eine Speicherung) */
function requestSave(): void {
  clearTimeout(saveSoon);
  saveSoon = window.setTimeout(save, 1500);
}

// ---------- Oberfläche ----------

/** Seite „Spielstand“ war beim letzten Zeichnen offen (beim Öffnen wird die Liste neu geholt) */
let slotsOpen = false;

function renderUI(): void {
  // eine neuere Instanz speichert: dieser Hinweis bleibt stehen, bis neu geladen wird
  if (guard?.superseded && ui.modal?.type !== 'superseded') ui.modal = { type: 'superseded' };
  { const on = ui.panel?.type === 'more' && ui.panel.tab === 'save'; if (on && !slotsOpen) void openSlots(); if (!on) ui.slotNote = undefined; slotsOpen = on; }
  morph($('hud'), hudHtml(state, ui, creditFlash, shownCredits));
  morph($('nav'), navHtml(state, ui));
  // Befehlsebene: Gruppe nur aus vorhandenen, einsatzfähigen Kampfschiffen
  ui.group = ui.group.filter((id) => state.ships.some((s) => s.id === id && !s.disabled));
  if (!ui.group.length) { ui.orbOpen = false; ui.order = null; }
  morph($('cmd'), commandHtml(state, ui));
  placeOrb();
  const card = $('card');
  const cardContent = ui.panel ? '' : cardHtml(state, ui);
  morph(card, cardContent);
  card.hidden = !cardContent;
  const obj = $('objective');
  const objContent = cardContent ? '' : objectiveHtml(state, ui);
  morph(obj, objContent);
  obj.hidden = !objContent;
  const panel = $('panel');
  const panelContent = panelHtml(state, ui);
  if (panel.dataset.key !== panelKey()) {
    panel.innerHTML = '';
    panel.dataset.key = panelKey();
    const b = panel.querySelector('.sheet-body');
    if (b) b.scrollTop = 0;
    // Neue Einträge leuchten erst auf, wenn das Blatt schon steht (nicht beim Öffnen oder Reiterwechsel)
    panel.classList.remove('ready');
    clearTimeout(readyTimer);
    readyTimer = window.setTimeout(() => panel.classList.add('ready'), 700);
  }
  morph(panel, panelContent);
  panel.hidden = !panelContent;
  panel.classList.toggle('wide', ui.panel?.type === 'planner');
  const modal = $('modal');
  const modalContent = modalHtml(state, ui);
  const strip = modal.querySelector('.dh-ships');
  if (modal.dataset.key !== modalKey()) { modal.innerHTML = ''; modal.dataset.key = modalKey(); }
  morph(modal, modalContent);
  modal.hidden = !modalContent;
  bindLoops(modal, ui.reducedMotion);
  // Leiste der Gefechtsschiffe: beim Öffnen steht das gewählte in der Mitte
  { const q = modal.querySelector<HTMLElement>('.dh-ships'), on = q?.querySelector<HTMLElement>('.on'); if (q && on && q !== strip) q.scrollLeft = on.offsetLeft - (q.clientWidth - on.offsetWidth) / 2; }
  // Hangar: Leitlinien zu den Bauteilen, Wischen wechselt das Schiff
  if (!ui.modal) zBack = false;
  if (ui.modal?.type === 'zentrale') layoutZentrale(modal);
  if (ui.modal?.type === 'duelHangar') layoutHangar(modal, () => undefined);
  if (ui.modal?.type === 'loadout') layoutHangar(modal, (dir) => { const btn = modal.querySelector<HTMLElement>(`[data-act="lo-ship"][data-dir="${dir}"]`); btn?.click(); });
  if (needFit && ui.modal?.type === 'planDiagram') { needFit = false; requestAnimationFrame(fitEditor); }
  document.documentElement.style.setProperty('--bottom-stack', (ui.modal ? 96 : $('bottom').offsetHeight) + 'px');
  document.documentElement.classList.toggle('calm', ui.reducedMotion);
  renderCoach(state, ui);
  drawPortraits();
}

/** Stationsporträts (Leinwände mit data-st) in voller Bildschirmauflösung zeichnen */
function drawPortraits(): void {
  const list = document.querySelectorAll<HTMLCanvasElement>('canvas.st-portrait');
  if (!list.length) return;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const now = performance.now();
  for (const c of list) {
    const st = stationById(state, c.dataset.st ?? '');
    if (!st) continue;
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) continue;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d')!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    renderer.drawPortrait(g, st, w, h, cam, now, c.classList.contains('small') ? 0.05 : -0.1);
  }
}
let readyTimer = 0;

function panelKey(): string {
  const p = ui.panel;
  return p ? `${p.type}:${p.id ?? ''}:${p.tab ?? ''}` : '';
}

function modalKey(): string {
  const m = ui.modal;
  if (!m) return '';
  return m.type + ('station' in m ? m.station : '') + ('cat' in m ? m.cat : '') + ('role' in m ? m.role : '') + ('step' in m ? String(m.step) : '');
}

function refresh(): void {
  // Raketen-Vierlinge beim Laden oder Schiffswechsel ersetzt: einmal Bescheid geben
  const note = takeTurretNote();
  if (note) toast(note, 'warn');
  dirtyUI = true;
  pointerInUI = false;
  renderUI();
}

/** Ende einer Jagd: Bestwert, Modteile, der große Kristall aus dem Nest */
function endHunt(h: Hunt): void {
  countHunt(h); const c = cargoOf(h); if (c) earnParts(c.parts);
  // Flugbuch: ein Stern fürs Ziel, dazu bis zu zwei für das, was geborgen wurde
  logFlight(h.with ?? 'dragon', `duell@jagd-${goalOf(h)}`, h.level, 'normal', { success: h.won, stars: !h.won ? 0 : h.cargo === 'ganz' ? 3 : h.cargo === 'halb' ? 2 : 1, points: 0, how: h.won ? c?.name ?? 'geschafft' : 'Ziel entkommen' }, today());
  if (has(h, 'kristall')) { const q = salvage('khaak', 'aufgebracht', Math.random); h.gains.push(q ? `${PARTS[q.id].name} (${GRADE[q.grade - 1].name}) geborgen` : '4 Modteile aus dem Kristall'); if (!q) earnParts(4); saveHunt(h); }
}
function toast(text: string, kind: 'info' | 'good' | 'warn' | 'bad' = 'info'): void {
  const host = $('toasts');
  const el = document.createElement('div');
  // Eingeblendete Meldungen blockieren keine Knöpfe darunter – nachlesen und hinspringen geht im Nachrichtenblatt
  el.className = 'toast ' + kind;
  el.innerHTML = icon(kind === 'good' ? 'check' : kind === 'info' ? 'info' : 'warn', 18) + `<span></span>`;
  el.querySelector('span')!.textContent = text;
  host.appendChild(el);
  // nur eine Meldung zur Zeit – die Karte bleibt frei; alle Meldungen stehen im Nachrichtenblatt
  while (host.children.length > 1) host.firstElementChild!.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 350); }, 3000);
}

function result(r: A.Result): void {
  if (!r.ok) sfx.deny();
  toast(r.msg, r.ok ? 'good' : 'warn');
  refresh();
}

/** Nachrichtenblatt öffnen: was seit dem letzten Mal dazukam, ist als „NEU“ markiert */
function openNews(): void {
  ui.modal = null;
  ui.newsSeenBefore = state.newsSeen ?? -1;
  state.newsSeen = state.time;
  openPanel('news');
}

/** Sprung zum Ort einer Meldung oder Buchung – mit passendem Dialog, wo es etwas zu tun gibt */
function followLink(l: LogLink): void {
  const back = ui.panel?.type === 'news' || ui.panel?.type === 'ledger';
  switch (l.kind) {
    case 'station': if (stationById(state, l.id)) openPanel('station', l.id, undefined, back); break;
    case 'ship': if (state.ships.some((s) => s.id === l.id)) openPanel('ship', l.id, undefined, back); break;
    case 'sector': openPanel('sector', l.id, undefined, back); break;
    case 'market': {
      if (!state.markets[l.key]) break;
      const info = marketInfo(l.key);
      ui.panel = null;
      focusOn(info.x, info.z, info.sector);
      ui.selection = info.npc ? { kind: 'npcst', id: l.key } : { kind: 'trade', id: info.sector };
      refresh();
      break;
    }
    case 'field': {
      const f = fieldById(l.id);
      if (!f) break;
      ui.panel = null;
      focusOn(f.field.x, f.field.z, f.sector.id);
      ui.selection = { kind: 'field', id: l.id };
      refresh();
      break;
    }
    case 'opp': {
      const o = state.opportunities?.find((x) => x.id === l.id);
      // Noch gültiges Sonderangebot: direkt der Kaufdialog (damit wird das Angebot angenommen), sonst die Station
      if (o && o.until > state.time && o.left >= 1) { ui.modal = { type: 'trade', ware: l.ware, from: l.key, mode: 'buy', minPct: 10, onLow: 'pause' }; refresh(); }
      else followLink({ kind: 'market', key: l.key });
      break;
    }
    case 'contract': {
      const c = state.contracts.find((x) => x.id === l.id);
      if (c?.status === 'offer' && c.size) { ui.modal = { type: 'courierShip', contract: c.id }; refresh(); }
      else openPanel('missions', undefined, undefined, back);
      break;
    }
    case 'shipOrder': case 'story': openPanel('missions', undefined, undefined, back); break;
    case 'incident': playIncident(l.id); break;
    case 'hostile': {
      const h = hostileState(state).list.find((x) => x.id === l.id);
      if (!h) { toast('Er ist nicht mehr da.', 'info'); break; }
      ui.panel = null; focusOn(h.x, h.z, h.sector); ui.selection = { kind: 'hostile', id: String(h.id) };
      if (h.big) ui.modal = { type: 'heavy', id: h.id };
      refresh();
      break;
    }
  }
}

/** Vorfall selbst übernehmen: passendes Minispiel, das Ergebnis wirkt auf den Spielstand */
function playIncident(id: number): void {
  const inc = incidentById(state, id);
  if (!inc) { toast('Das ist schon erledigt.', 'info'); return; }
  const g = incidentGame(inc);
  const combat = g.game === 'pirates' || g.game === 'xenon' || g.game === 'khaak';
  const opts: MiniOpts = { level: g.level, mutator: null, ...(combat ? { gear: { weapon: 2, shield: 2, engine: 2 }, place: combatPlace(inc.sector) } : { ware: inc.ware }) };
  ui.panel = null;
  ui.modal = null;
  openMinigame(g.game, opts, (r) => {
    if (r) { const msg = resolveIncident(state, id, r.stars); if (msg) toast(msg, r.stars ? 'good' : 'info'); }
    refresh();
  });
}

/**
 * Schauplatz eines Kampfs aus der Spielwelt: Name, Szene des Sektors als Hintergrund und Umstände vor Ort
 * (siehe docs/design/kampf.md, Stufe 1)
 */
function combatPlace(sectorId: string): Place {
  const sec = SECTOR_MAP[sectorId];
  const storm = sectorId === 'f-glut1' && stormNow();
  preloadScene(sectorId);
  return {
    name: sec?.name ?? sectorId,
    ...(storm ? { note: 'Strahlungssturm: Schilde laden nur halb so schnell', shieldRegen: 0.5 } : {}),
    ...(hasScene(sectorId) ? { draw: (ctx: CanvasRenderingContext2D, w: number, h: number, fx: number, fz: number, t: number) => drawScene(ctx, sectorId, w, h, fx, fz, t) } : {}),
  };
}

/**
 * Spielbarer Anfang „Der Angriff auf Zhin“. Beim ersten Start (fresh) folgen die Szene „Elf Wochen später“ und die
 * Schiffswahl; aus dem Kampf-Simulator heraus geht es danach dorthin zurück. Überspringen lässt er sich nicht, nur
 * unterbrechen: Das Lesezeichen (prologMark.ts) führt zum begonnenen Akt zurück
 */
function playProlog(fresh: boolean, resume = false): void {
  const back = ui.modal, prologMark = resume ? readPrologMark() : null;
  if (!resume) setPrologMark(null);
  openMinigame('xenon', { level: 1, prolog: true, prologMark, place: combatPlace('zhin') }, (r) => {
    if (!r?.prolog) { refresh(); return; }
    setPrologMark(null);
    const { skipped: _, ...facts } = r.prolog;
    if (fresh) { setPrologEnd({ facts, seen: false }); prologScene(facts); } else playScene(afterProlog(facts), () => { ui.modal = back; refresh(); });
  });
  // die Szene danach lädt, während man spielt
  warmScene(afterProlog({ kills: 0 }));
}

/** „Elf Wochen später“ beim ersten Start, danach geht es zu den Kernelementen und zur Schiffswahl */
function prologScene(facts: PrologFacts): void {
  playScene(afterProlog(facts), () => { setPrologEnd({ facts, seen: true }); ui.modal = { type: 'welcome', step: 1 }; refresh(); }, undefined, false);
}

/** Aufgabe an einer Station annehmen: Minispiel, danach Lohn (Credits, Ruf mit Deckel, Modteile) */
function playTask(sector: string, id: number): void {
  const t = boardFor(state, sector).find((x) => x.id === id);
  if (!t || t.done) return;
  const sec = SECTOR_MAP[sector];
  const combat = t.game === 'pirates' || t.game === 'xenon' || t.game === 'khaak';
  const field = sec.fields.find((f) => !f.legacy && (t.game === 'gas' ? WARES[f.ware].storage === 'Liquid' : WARES[f.ware].storage === 'Solid'));
  const opts: MiniOpts = { level: t.level, ...(combat ? { gear: { weapon: 2, shield: 2, engine: 2 }, place: combatPlace(sector) } : {}), ...(field && (t.game === 'ore' || t.game === 'gas') ? { ware: field.ware } : {}) };
  ui.panel = null;
  ui.modal = null;
  openMinigame(t.game, opts, (r) => {
    if (r) {
      const res = finishTask(state, sector, id, r.stars);
      if (res) { earnParts(res.parts); toast(`${t.title}: ${fmtCr(res.credits)}${res.rep > 0 ? `, Ruf +${res.rep.toFixed(2).replace('.', ',')}` : ''}, ${res.parts} Modteile`, 'good'); }
      else toast('Ohne Stern gibt es keinen Lohn – die Aufgabe bleibt offen.', 'info');
    }
    refresh();
  });
}

function openPanel(type: PanelType, id?: string, tab?: string, stack = false): void {
  const back = stack && ui.panel ? ui.panel : null;
  ui.panel = { type, id, tab, back } as Panel;
  ui.placing = null;
  refresh();
}

// ---------- Karte ----------

function onTap(sx: number, sy: number): void {
  if (ui.view === 'galaxy') {
    const id = galaxyHit(state, galaxyCam, sx, sy);
    ui.galaxySel = id;
    if (id) {
      const c = sectorCenter(id);
      galaxyCam.flyTo(c.x, c.z + 30 / galaxyCam.zoom, galaxyCam.zoom);
    }
    refresh();
    return;
  }
  if (ui.order) { orderTap(sx, sy); return; }
  if (ui.placing) {
    const [x, z] = cam.toWorld(sx, sy);
    const check = A.canPlaceStation(state, ui.sector, x, z);
    ui.placing = { x, z, valid: check.ok, msg: check.msg, set: true };
    refresh();
    return;
  }
  // Problemsymbol: direkt zum passenden Reiter der Station
  const mark = renderer.markerAt(sx, sy);
  if (mark) {
    ui.selection = { kind: 'station', id: mark.station };
    openPanel('station', mark.station, mark.tab);
    return;
  }
  const sel = renderer.hitTest(state, ui, cam, sx, sy);
  ui.selection = sel;
  // Kampfschiff angetippt: es ist die Befehlsgruppe (Kugel daneben); leerer Raum hebt die Auswahl auf
  const ship = sel?.kind === 'ship' ? state.ships.find((x) => x.id === sel.id) : undefined;
  if (ship && SHIP_MAP[ship.cls].combat) setGroup([ship.id]);
  else if (!sel) setGroup([]);
  if (ui.panel) ui.panel = null;
  refresh();
}

// ---------- Befehlsebene: Lasso, Befehlskugel, Ziel antippen ----------

function setGroup(ids: string[]): void {
  ui.group = ids;
  ui.orbOpen = false;
  ui.orbAt = null;
  ui.order = null;
}

/** Halten beginnt (nach ⅓ s): kurz vibrieren, Ring füllt sich um den Finger */
function onHoldStart(sx: number, sy: number): boolean {
  if (ui.view !== 'sector' || ui.placing || ui.order || ui.panel || ui.modal) return false;
  ui.gesture = { kind: 'hold', x: sx, y: sy, t0: performance.now() };
  navigator.vibrate?.(15);
  return true;
}

/** Ring voll: Lasso – die Linie folgt dem Finger */
function onHoldReady(sx: number, sy: number): void {
  ui.gesture = { kind: 'lasso', pts: [[sx, sy]] };
  navigator.vibrate?.(8);
  markCoachSeen(state, 'tip-lasso');
}

function onHoldCancel(): void {
  ui.gesture = null;
}

/** Patrouille: Mitte antippen und gleich den Radius aufziehen */
function onPress(sx: number, sy: number): boolean {
  if (ui.view !== 'sector' || ui.order?.kind !== 'patrol') return false;
  const [x, z] = cam.toWorld(sx, sy);
  ui.order = { ...ui.order, x, z, r: 0 };
  return true;
}

function onDrag(sx: number, sy: number): void {
  const g = ui.gesture;
  if (g?.kind === 'lasso') {
    const last = g.pts[g.pts.length - 1];
    if (Math.hypot(sx - last[0], sy - last[1]) > 4) g.pts.push([sx, sy]);
    return;
  }
  if (ui.order?.kind === 'patrol' && ui.order.x != null) {
    const [x, z] = cam.toWorld(sx, sy);
    ui.order = { ...ui.order, r: Math.hypot(x - ui.order.x, z - (ui.order.z ?? 0)) };
  }
}

function onDragEnd(sx: number, sy: number): void {
  const g = ui.gesture;
  if (g?.kind === 'lasso') {
    ui.gesture = null;
    if (sx >= 0) g.pts.push([sx, sy]);
    lassoSelect(g.pts);
    return;
  }
  const o = ui.order;
  if (o?.kind === 'patrol' && o.x != null && sx >= 0) {
    // kaum gezogen: Standardradius; sonst der aufgezogene, in den Grenzen der Patrouille
    const r = (o.r ?? 0) < PATROL_R_MIN * 0.6 ? PATROL_R : Math.max(PATROL_R_MIN, o.r ?? 0);
    giveOrder({ kind: 'patrol', sector: ui.sector, x: o.x, z: o.z ?? 0, r });
  }
}

/** Punkt im Vieleck (Lasso, Bildschirmkoordinaten) */
function inPolygon(x: number, y: number, pts: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Lasso geschlossen: eigene Kampfschiffe darin bilden die Gruppe */
function lassoSelect(pts: [number, number][]): void {
  if (pts.length < 3) { refresh(); return; }
  const ids = state.ships.filter((s) => SHIP_MAP[s.cls].combat && !s.disabled && s.sector === ui.sector).filter((s) => { const [x, y] = cam.toScreen(s.x, s.z); return inPolygon(x, y, pts); }).map((s) => s.id);
  if (!ids.length) { toast('Keine Kampfschiffe im Lasso.', 'info'); setGroup([]); refresh(); return; }
  setGroup(ids);
  ui.selection = ids.length === 1 ? { kind: 'ship', id: ids[0] } : null;
  ui.panel = null;
  navigator.vibrate?.(12);
  refresh();
}

/** Befehl an die Gruppe; danach bleibt sie ausgewählt */
function giveOrder(o: CombatOrder): void {
  const r = orderGroup(state, ui.group, o);
  if (r.ok) ui.order = null;
  result(r);
}

/** Ziel antippen für den gewählten Befehl */
function orderTap(sx: number, sy: number): void {
  const o = ui.order!;
  const [x, z] = cam.toWorld(sx, sy);
  if (o.kind === 'move') { giveOrder({ kind: 'move', sector: ui.sector, x, z }); return; }
  const sel = renderer.hitTest(state, ui, cam, sx, sy);
  if (o.kind === 'guard') {
    if (sel?.kind === 'station' && stationById(state, sel.id)) giveOrder({ kind: 'guard', station: sel.id });
    else toast('Eine eigene Station antippen.', 'info');
    return;
  }
  if (o.kind === 'escort') {
    const t = sel?.kind === 'ship' ? state.ships.find((s) => s.id === sel.id) : undefined;
    if (t && !SHIP_MAP[t.cls].combat) giveOrder({ kind: 'escort', ship: t.id });
    else toast('Einen eigenen Frachter oder Miner antippen.', 'info');
    return;
  }
  if (o.kind === 'dock') {
    const t = sel?.kind === 'ship' ? state.ships.find((s) => s.id === sel.id) : undefined;
    if (t?.cls === 'raptor') giveOrder({ kind: 'dock', carrier: t.id });
    else toast('Einen eigenen Raptor antippen.', 'info');
    return;
  }
  if (o.kind === 'attack') {
    if (sel?.kind === 'hostile') giveOrder({ kind: 'attack', hostile: Number(sel.id) });
    else toast('Eine Gegnerrotte antippen.', 'info');
  }
}

/** Kugel neben der Gruppe: rechts der Schiffe, am Bildschirmrand nach innen gerückt (null = keins im Sektor) */
function orbPosition(): [number, number] | null {
  const pts = ui.group.map((id) => state.ships.find((x) => x.id === id)).filter((s): s is Ship => !!s && s.sector === ui.sector).map((s) => cam.toScreen(s.x, s.z));
  if (!pts.length) return null;
  const maxX = Math.max(...pts.map((p) => p[0])), y = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  const W = cam.w, H = cam.h;
  return [Math.max(40, Math.min(W - 40, maxX + 42)), Math.max(150, Math.min(H - 200, y))];
}

/** Lage der Kugel in jedem Bild nachführen (offene Kugel bleibt stehen, damit die Befehle nicht wegwandern) */
function placeOrb(): void {
  const el = document.querySelector<HTMLElement>('#cmd .orb-wrap');
  if (!el) return;
  const p = ui.orbOpen && ui.orbAt ? ui.orbAt : orbPosition();
  el.style.display = p ? '' : 'none';
  // die Ebene ist mit der HUD-Größe gezoomt, die Lage kommt in Bildschirmpixeln
  const k = hudScale();
  if (p) el.style.transform = `translate(${(p[0] / k).toFixed(1)}px, ${(p[1] / k).toFixed(1)}px)`;
}

// ---------- Zoom-Leiste: Tippen = ein Schritt, Halten = stufenlos, Schieber = direkt ----------

let zoomHold: { kind: 'in' | 'out' | 'track'; id: number; t: number } | null = null;

function zoomTrackSet(e: PointerEvent): void {
  const tr = document.querySelector<HTMLElement>('#hud .zoom-track');
  if (!tr) return;
  const r = tr.getBoundingClientRect();
  const f = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height));
  const target = cam.minZoom * Math.pow(cam.maxZoom / cam.minZoom, f);
  cam.zoomAt(target / cam.zoom, cam.w / 2, cam.h / 2);
}

function initZoomControl(): void {
  document.addEventListener('pointerdown', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-zoom]');
    if (!el) return;
    e.preventDefault();
    zoomHold = { kind: el.dataset.zoom as 'in' | 'out' | 'track', id: e.pointerId, t: 0 };
    el.setPointerCapture?.(e.pointerId);
    if (zoomHold.kind === 'track') zoomTrackSet(e);
  });
  document.addEventListener('pointermove', (e) => { if (zoomHold?.kind === 'track' && e.pointerId === zoomHold.id) zoomTrackSet(e); });
  const end = (e: PointerEvent) => {
    if (!zoomHold || e.pointerId !== zoomHold.id) return;
    // kurzer Tipp: ein Schritt wie bisher
    if (zoomHold.kind !== 'track' && zoomHold.t < 0.18) cam.zoomAt(zoomHold.kind === 'in' ? 1.4 : 1 / 1.4, cam.w / 2, cam.h / 2);
    zoomHold = null;
  };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
}

/** jedes Bild: gehaltene Zoomtaste gleitend zoomen, Schieberknopf nachführen */
function zoomTick(dt: number): void {
  if (zoomHold && zoomHold.kind !== 'track') {
    zoomHold.t += dt;
    if (zoomHold.t >= 0.18) cam.zoomAt(Math.exp((zoomHold.kind === 'in' ? 1.6 : -1.6) * dt), cam.w / 2, cam.h / 2);
  }
  // Stand merken (die Kopfleiste schreibt ihn beim Neuaufbau in die Vorlage – kein Springen) und nur bei Änderung setzen
  const f = Math.max(0, Math.min(1, Math.log(cam.zoom / cam.minZoom) / Math.log(cam.maxZoom / cam.minZoom)));
  ui.zoomFrac = f;
  const knob = document.querySelector<HTMLElement>('#hud .zoom-knob');
  const top = `${((1 - f) * 100).toFixed(1)}%`;
  if (knob && knob.style.top !== top) knob.style.top = top;
}

// ---------- Zurück-Taste (Android) und Escape ----------

/** Minispiel-Menü, aus dem Schiffswahl oder Grafikvergleich geöffnet wurden (dorthin führt „Zurück“) */
let lastMg: Extract<NonNullable<typeof ui.modal>, { type: 'minigames' | 'mgGame' }> | null = null;

/** aus der Einsatzzentrale geöffnet: Schließen führt zurück in den Raum statt auf die Karte */
let zBack = false;
function toZentrale(): typeof ui.modal {
  // noch kein Spiel begonnen: zurück zum Willkommen
  if (ui.fresh) return { type: 'welcome', step: welcomeFirstStep() };
  if (zBack && ui.modal && ui.modal.type !== 'zentrale') return { type: 'zentrale' };
  zBack = false;
  return null;
}

/** Simulator-Übersicht im Reiter, zu dem die offene Spielseite gehört */
function simHome(): typeof ui.modal {
  const m = ui.modal;
  return { type: 'minigames', tab: m?.type === 'mgGame' && (COMBAT_KINDS.includes(m.kind) || m.kind === 'duell' || m.kind === 'stille') ? 'combat' : 'work' };
}

/** Wellen-Seite: Auswahl passend machen, merken und zeigen */
function openWave(p: ReturnType<typeof wavePick>, level?: Level): void {
  const q = fitWave(p); keepWave(q);
  ui.modal = { type: 'mgGame', ...q, level: level && unlocked(q.kind, level) ? level : nextLevel(q.kind, q.mission) };
}
/** Karte der Jagd öffnen, ohne laufende Jagd mit dem gewählten Ziel neu beginnen */
function openHunt(m: SimGame): void {
  const h = hunt(); if (!h || h.phase === 'ende') saveHunt(newHunt(m.level, Math.floor(Math.random() * 1e9), undefined, m.goal ?? 'richtmass'));
  ui.modal = { type: 'duelHunt' }; sfx.open(); refresh();
}
/** gewählte Karte: die Einstellungen darunter ins Bild holen */
const toSetup = (): void => document.getElementById('sl-setup')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
/** Bereich nach einem Film ins Bild holen und kurz aufleuchten lassen */
function spot(q: string, block: ScrollLogicalPosition): void {
  const e = document.querySelector<HTMLElement>(`#modal ${q}`); if (!e) return;
  e.scrollIntoView({ block }); e.animate([{ filter: 'brightness(2.2)' }, { filter: 'brightness(1)' }], { duration: 1400, easing: 'ease-out' });
}

/** Schließt die oberste Ebene. false = nichts mehr offen */
function goBack(): boolean {
  if (filmBack()) return true;
  if (minigameBack()) return true;
  if (cineActive()) { cineStop(); return true; }
  if (ui.modal) {
    if (ui.modal.type === 'welcome') return true;
    if (ui.modal.type === 'planPick' && ui.modal.back) { ui.modal = { type: 'planDiagram' }; needFit = true; }
    else if (ui.modal.type === 'storage' && ui.modal.back) ui.modal = ui.modal.back;
    // Hangar: aus einer Auswahl erst zurück zur Platzliste
    else if (ui.modal.type === 'loadout' && ui.modal.view && ui.modal.view !== 'home') ui.modal = { ...ui.modal, view: 'home' };
    else if ((ui.modal.type === 'loadout' || ui.modal.type === 'shipArt') && lastMg) ui.modal = lastMg;
    // Gefechtshangar: erst die Schublade zu, dann zurück zur Spielseite
    else if (ui.modal.type === 'duelHangar') ui.modal = ui.modal.slot ? { ...ui.modal, slot: undefined, prev: undefined } : ui.modal.big ? { type: 'heavy', id: ui.modal.big } : ui.modal.jagd ? { type: 'duelHunt' } : { type: 'mgGame', kind: 'duell', level: ui.modal.level, view: ui.modal.from };
    else if (ui.modal.type === 'duelHunt') ui.modal = { type: 'mgGame', kind: 'duell', level: hunt()?.level ?? 1, view: 'hunt' };
    else if (ui.modal.type === 'mgGame') ui.modal = simHome();
    else if (ui.modal.type === 'flugbuch') ui.modal = ui.modal.back ?? { type: 'minigames', tab: 'combat' };
    else ui.modal = toZentrale();
  } else if (ui.placing) ui.placing = null;
  else if (ui.order) ui.order = null;
  else if (ui.orbOpen) ui.orbOpen = false;
  else if (ui.group.length && !ui.panel) setGroup([]);
  else if (ui.panel) ui.panel = ui.panel.back ?? null;
  else if (ui.selection) ui.selection = null;
  else if (ui.view === 'galaxy') { gotoSector(ui.sector); return true; }
  else return false;
  refresh();
  return true;
}

let exitArmed = false;

function initBackButton(): void {
  // Ein zusätzlicher Verlaufseintrag fängt die Zurück-Taste ab, statt die App zu verlassen
  history.pushState({ x4: 1 }, '');
  window.addEventListener('popstate', () => {
    if (goBack()) { exitArmed = false; history.pushState({ x4: 1 }, ''); return; }
    if (!exitArmed) {
      exitArmed = true;
      toast('Nochmal „Zurück“ zum Verlassen', 'info');
      history.pushState({ x4: 1 }, '');
      setTimeout(() => (exitArmed = false), 2500);
      return;
    }
    history.back();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !(e.target instanceof HTMLInputElement)) goBack();
  });
}

/** Kamera zum Vertreter fliegen und dort den Vertreter-Dialog öffnen */
function gotoVendor(id: string): void {
  const v = VENDOR_MAP[id];
  if (!v) return;
  ui.panel = null;
  ui.modal = null;
  const place = v.npc ? NPC_MAP[v.npc] : SECTOR_MAP[v.sector].tradeStation;
  if (ui.sector !== v.sector || ui.view !== 'sector') gotoSector(v.sector);
  focusOn(place.x, place.z, v.sector);
  ui.selection = v.npc ? { kind: 'npcst', id: v.npc } : { kind: 'trade', id: v.sector };
  refresh();
  setTimeout(() => { ui.modal = { type: 'vendor', sector: v.sector, npc: v.npc, vendor: v.id }; ui.search.vendor = ''; refresh(); }, 650);
}

function focusOn(x: number, z: number, sectorId: string, zoom?: number): void {
  if (ui.sector !== sectorId) { ui.sector = sectorId; }
  ui.view = 'sector';
  const targetZoom = zoom ?? Math.max(cam.zoom, 4.5);
  cam.flyTo(x, z + (bottomHeight() + 120) / 2 / targetZoom, targetZoom);
}

function gotoSector(id: string): void {
  ui.follow = undefined;
  cam.followPos = null;
  ui.sector = id;
  ui.view = 'sector';
  ui.selection = null;
  ui.galaxySel = null;
  ui.panel = null;
  ui.placing = null;
  fitSector();
  refresh();
}

// ---------- Aktionen ----------

const UNDO_LABEL: Record<string, string> = {
  queue: 'Modul einplanen', 'q-move': 'Verschieben', 'cancel-q': 'Position entfernen', 'plan-add': 'Produkt hinzufügen',
  'plan-target': 'Ziel ändern', 'plan-extra': 'Module ändern', 'dg-mod': 'Module ändern', 'dg-rec': 'Empfehlung übernehmen',
  'plan-buy': 'Zukauf ändern', 'plan-reset': 'Plan zurücksetzen', 'dg-arrange': 'Neu anordnen', 'plan-build': 'Plan einplanen',
};

function onClick(e: MouseEvent): void {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!el) {
    // Klick auf den abgedunkelten Hintergrund schließt den Dialog
    if (e.target === $('modal') && ui.modal && ui.modal.type !== 'welcome') { ui.modal = null; refresh(); }
    return;
  }
  const d = el.dataset;
  const a = d.act!;
  coachNotify(state, ui, a);
  requestSave();
  // Klang passend zur Handlung (Spezialfälle wie Kauf und Bau klingen in ihrer Aktion)
  if (a === 'close-panel' || a === 'modal-close' || a === 'back') sfx.close();
  else if (a.endsWith('-toggle')) sfx.toggle(true);
  else if (a === 'accept' || a === 'order-accept') sfx.accept();
  else if (a === 'sound-demo') { /* spielt den gewählten Klang */ }
  else if (a.startsWith('open') || a === 'nav' || a.endsWith('modal')) sfx.open();
  else sfx.tap();
  const run = (): void => {
    switch (a) {
      case 'undo': {
      const l = undo(state, (p) => { ui.plan = p; savePlan(); });
      if (l) toast(`Rückgängig: ${l}`, 'info');
      refresh();
      break;
    }
    case 'sound-toggle': setSound(!soundEnabled()); refresh(); break;
      // Hörprobe: jede Probe lädt nur ihre eigene Aufnahme nach und spielt dann sofort
      case 'sound-demo': SOUND_DEMO[Number(d.i)]?.[1](); break;
      case 'music-style': setMusicStyle(audioSettingsRef.style === 'klassisch' ? 'melodisch' : 'klassisch'); refresh(); break;
      case 'music-next': toast(`Stimmung: ${nextMood()}`, 'info'); refresh(); break;
      case 'help': ui.modal = { type: 'help', topic: d.topic || undefined }; refresh(); break;
      case 'prolog-start': case 'prolog-resume': playProlog(ui.modal?.type === 'welcome', d.act === 'prolog-resume'); break;
      case 'prolog-after': { const e = readPrologEnd(); if (e) prologScene(e.facts); break; }
      case 'welcome-step': if (ui.modal?.type === 'welcome' && (ui.modal.step ?? 0) > 0) { ui.modal = { type: 'welcome', step: Math.max(1, Math.min(2, Number(d.step) || 0)) }; refresh(); } break;
      case 'start-game': runConfirmed('start-game', { kind: d.kind ?? 'mining' }); break;
      case 'coach-next': markCoachSeen(state, d.id!); if (d.id === 'finish') { state.help = { ...state.help, coachOff: true }; } refresh(); break;
      case 'coach-off': state.help = { ...state.help, coachOff: true, userOff: true }; toast('Hinweise ausgeblendet – im Menü unter „Erste Schritte zeigen“ wieder einschalten.', 'info'); refresh(); break;
      case 'coach-restart': state.help = { seen: [] }; ui.panel = null; ui.modal = null; toast('Hinweise sind wieder an.', 'good'); refresh(); break;
      case 'plan-pick': ui.modal = { type: 'planPick', group: 'all', back: ui.modal?.type === 'planDiagram' }; refresh(); break;
      case 'plan-pick-group': if (ui.modal?.type === 'planPick') { ui.modal = { ...ui.modal, group: d.g! }; refresh(); } break;
      case 'plan-add': {
        const w = d.ware!;
        const back = ui.modal?.type === 'planPick' && ui.modal.back;
        const st = planStation();
        if (st) {
          // Stationsplanung: das Produkt kommt als neue Position in die Baureihenfolge
          const r = A.queueModule(state, st.id, 'prod_' + w, smartInsert(st, w));
          toast(r.ok ? `${WARES[w].name}-Fabrik in ${st.name} eingeplant.` : r.msg, r.ok ? 'good' : 'warn');
        } else {
          const t = ui.plan.targets.find((x) => x.ware === w);
          if (t) t.modules++;
          else ui.plan.targets.push({ ware: w, modules: 1 });
          ui.plan.buy = ui.plan.buy.filter((x) => x !== w);
          savePlan();
          toast(`${WARES[w].name} zum Entwurf hinzugefügt.`, 'good');
        }
        ui.modal = back ? { type: 'planDiagram' } : null;
        if (back) needFit = true;
        refresh();
        break;
      }
      case 'plan-target': changeModules(d.ware!, Number(d.d)); break;
      case 'plan-extra': changeModules(d.ware!, Number(d.d)); break;
      case 'dg-mod': changeModules(d.ware!, Number(d.d)); break;
      case 'dg-rec': {
        const n = Number(d.n);
        const st = planStation();
        if (st) {
          let ok = 0;
          for (let i = 0; i < n; i++) if (A.queueModule(state, st.id, 'prod_' + d.ware, smartInsert(st, d.ware!)).ok) ok++;
          toast(`${ok} × ${WARES[d.ware!].name}-Fabrik vor ihren Verbrauchern eingeplant.`, ok ? 'good' : 'warn');
          refresh();
        } else changeModules(d.ware!, n);
        break;
      }
      case 'plan-buy': {
        const w = d.ware!;
        ui.plan.buy = ui.plan.buy.includes(w) ? ui.plan.buy.filter((x) => x !== w) : [...ui.plan.buy, w];
        delete ui.plan.extra[w];
        planChanged();
        break;
      }
      case 'plan-workforce': ui.plan.workforce = !ui.plan.workforce; planChanged(); break;
      case 'plan-auto': ui.plan.auto = ui.plan.auto === false; ui.plan.extra = {}; planChanged(); break;
      case 'plan-details': ui.planDetails = !ui.planDetails; refresh(); break;
      case 'plan-energy': ui.planEnergy = !ui.planEnergy; refresh(); break;
      case 'plan-focus': ui.planFocus = ui.planFocus === d.ware ? '' : d.ware!; ui.planChain = false; refresh(); break;
      case 'plan-chain': ui.planChain = d.on === '1'; refresh(); break;
      case 'plan-reset': ui.plan = { targets: [], sunlight: 100, workforce: false, buy: [], extra: {}, auto: true, layout: {} }; ui.planFocus = ''; planChanged(); break;
      case 'plan-from-ware': {
        if (!producible(d.ware!)) break;
        ui.planSource = 'draft';
        ui.plan = { ...ui.plan, targets: [{ ware: d.ware!, modules: 1 }], buy: [], extra: {}, layout: {} };
        ui.planFocus = '';
        savePlan();
        openPanel('planner');
        break;
      }
      case 'plan-from-station': ui.planSource = d.st!; ui.planFocus = ''; openPanel('planner'); break;
      case 'plan-station': ui.planSource = d.st!; ui.planFocus = ''; openEditor(); break;
      case 'dg-fit': fitEditor(); break;
      case 'dg-arrange': {
        const st = planStation();
        if (st) st.layout = {};
        else { ui.plan.layout = {}; savePlan(); }
        refresh();
        fitEditor();
        break;
      }
      case 'build-move-open': ui.modal = { type: 'buildMove', station: d.st!, ware: d.ware! }; refresh(); break;
      case 'build-move': {
        const r = A.moveBuildStore(state, d.st!, d.ware!, Number(d.n));
        toast(r.msg, r.ok ? 'good' : 'warn');
        if (ui.modal?.type === 'buildMove') ui.modal = { type: 'buildMove', station: d.st!, ware: d.ware! };
        refresh();
        break;
      }
      case 'storage-open': ui.modal = { type: 'storage', station: d.st!, ware: d.ware!, back: ui.modal?.type === 'courier' ? ui.modal : undefined }; refresh(); break;
      case 'modal-back': ui.modal = ui.modal?.type === 'storage' ? ui.modal.back ?? null : null; refresh(); break;
      case 'storage-auto': (d.k === 'share' ? A.setStorageShare : A.setReserve)(state, d.st!, d.ware!, null); refresh(); break;
      case 'sell-open': ui.modal = defaultSellModal(state, d.st!, d.ware!); if (d.ship && ui.modal.type === 'sell') { ui.modal.ship = d.ship; ui.modal.mode = 'ship'; } refresh(); break;
      case 'sell-mode': if (ui.modal?.type === 'sell') { ui.modal = { ...ui.modal, mode: d.mode === 'ship' ? 'ship' : 'order' }; refresh(); } break;
      case 'sell-order-set': {
        const m = ui.modal;
        if (m?.type !== 'sell') break;
        A.setTradeRule(state, m.station, m.ware, { sell: true, sellPrice: m.price, keep: m.keep });
        ui.modal = null;
        result({ ok: true, msg: `Verkaufsorder: ${WARES[m.ware].name} ab ${Math.round(m.price).toLocaleString('de-DE')} Cr, ${Math.round(m.keep * 100)} % bleiben im Lager.` });
        break;
      }
      case 'sell-order-off': {
        const m = ui.modal;
        if (m?.type !== 'sell') break;
        const st = stationById(state, m.station);
        if (st?.trade[m.ware]) { delete st.trade[m.ware].sellPrice; delete st.trade[m.ware].keep; }
        ui.modal = null;
        result({ ok: true, msg: `Verkaufsorder für ${WARES[m.ware].name} aufgehoben.` });
        break;
      }
      case 'buy-open': ui.modal = defaultBuyModal(state, d.st!, d.ware!); if (d.ship && ui.modal.type === 'buy') { ui.modal.ship = d.ship; ui.modal.mode = 'ship'; } refresh(); break;
      case 'buy-mode': if (ui.modal?.type === 'buy') { ui.modal = { ...ui.modal, mode: d.mode === 'ship' ? 'ship' : 'order' }; refresh(); } break;
      case 'buy-order-set': {
        const m = ui.modal;
        if (m?.type !== 'buy') break;
        A.setTradeRule(state, m.station, m.ware, { buy: true, price: m.price, fill: m.fill });
        ui.modal = null;
        result({ ok: true, msg: `Kauforder: ${WARES[m.ware].name} bis ${Math.round(m.price).toLocaleString('de-DE')} Cr, füllen bis ${Math.round(m.fill * 100)} %.` });
        break;
      }
      case 'buy-order-off': {
        const m = ui.modal;
        if (m?.type !== 'buy') break;
        const st = stationById(state, m.station);
        if (st?.trade[m.ware]) { delete st.trade[m.ware].price; delete st.trade[m.ware].fill; }
        ui.modal = null;
        result({ ok: true, msg: `Kauforder für ${WARES[m.ware].name} aufgehoben.` });
        break;
      }
      case 'order-del': result(A.removeOrder(state, d.id!, Number(d.i))); break;
      case 'trade-open': ui.modal = { type: 'trade', ware: d.ware!, from: d.from!, mode: 'buy', minPct: 10, onLow: 'pause' }; refresh(); break;
      case 'trade-mode': if (ui.modal?.type === 'trade') { ui.modal = { ...ui.modal, mode: d.mode === 'route' ? 'route' : 'buy' }; refresh(); } break;
      case 'trade-ship': if (ui.modal?.type === 'trade') { ui.modal = { ...ui.modal, ship: d.id, amount: undefined }; refresh(); } break;
      case 'trade-amount': if (ui.modal?.type === 'trade') { ui.modal = { ...ui.modal, amount: Math.floor(Number(d.v)) }; refresh(); } break;
      case 'trade-to': if (ui.modal?.type === 'trade') {
        // Abnehmer an-/abwählen, höchstens drei (ohne Auswahl gilt der beste)
        const cur = ui.modal.to ?? [];
        const next = cur.includes(d.k!) ? cur.filter((k) => k !== d.k) : [...cur, d.k!].slice(-3);
        ui.modal = { ...ui.modal, to: next };
        refresh();
      } break;
      case 'trade-low': if (ui.modal?.type === 'trade') { ui.modal = { ...ui.modal, onLow: d.v === 'end' ? 'end' : 'pause' }; refresh(); } break;
      case 'trade-buy': case 'trade-route': {
        const m = ui.modal;
        if (m?.type !== 'trade') break;
        const ship = tradeShips(state, m.ware).find((s) => s.id === m.ship) ?? tradeShips(state, m.ware)[0];
        if (!ship) { toast('Kein passender Transporter.', 'warn'); break; }
        const r = a === 'trade-buy'
          ? A.holdBuyOrder(state, ship.id, m.ware, marketEndpoint(m.from), Number(d.amount), activeOpportunity(state, m.from, m.ware, 'supply')?.id)
          : d.to ? (() => { const ks = d.to!.split(','); return A.setTradeRoute(state, ship.id, { from: marketEndpoint(m.from), to: marketEndpoint(ks[0]), alt: ks.slice(1).map(marketEndpoint), ware: m.ware, minMargin: m.minPct / 100, onLow: m.onLow }); })() : { ok: false, msg: 'Wähle einen Käufer.' };
        if (r.ok) ui.modal = null;
        result(r);
        break;
      }
      case 'route-margin-off': { const sh = state.ships.find((x) => x.id === d.id); if (sh?.route) { delete sh.route.minMargin; delete sh.route.onLow; } refresh(); break; }
      case 'satellite': result(deploySatellite(state, d.sec!, Number(d.q) as 0 | 1 | 2 | 3)); break;
      case 'buy-mine-right': result(buyMineRight(state, d.sec!, d.kind === 'nividium' ? 'nividium' : 'base')); break;
      case 'auto-wares-modal': ui.modal = { type: 'autoWares', ship: d.id! }; refresh(); break;
      case 'auto-ware-all': { const sh = state.ships.find((x) => x.id === d.id); if (sh) delete sh.autoWares; refresh(); break; }
      case 'auto-ware': {
        const sh = state.ships.find((x) => x.id === d.id);
        if (sh) { const cur = sh.autoWares ?? []; sh.autoWares = cur.includes(d.ware!) ? cur.filter((x) => x !== d.ware) : [...cur, d.ware!]; if (!sh.autoWares.length) delete sh.autoWares; }
        refresh();
        break;
      }
      case 'so-apply': result(A.setSectorOrder(state, d.id!, { sector: d.sec!, ware: d.ware! })); break;
      case 'survey-modal': ui.modal = { type: 'survey', field: d.f! }; refresh(); break;
      case 'field-up': {
        const info = fieldById(d.f!);
        if (!info) break;
        const r = startFieldStep(state, info.field, d.sh);
        if (r.ok) ui.modal = null;
        result(r);
        break;
      }
      case 'explore-modal': ui.modal = { type: 'explore', key: d.k! }; refresh(); break;
      case 'explore': ui.modal = null; result(A.exploreOrder(state, d.sh!, d.k!)); break;
      case 'hold-sell-modal': ui.modal = { type: 'holdSell', ship: d.id! }; refresh(); break;
      case 'hold-sell': { const r = A.holdSellOrder(state, d.id!, marketEndpoint(d.k!)); if (r.ok) ui.modal = null; result(r); break; }
      case 'order-up': result(A.moveOrderUp(state, d.id!, Number(d.i))); break;
      case 'order-cancel': result(A.cancelJob(state, d.id!)); break;
      case 'buy-ship': if (ui.modal?.type === 'buy') { const cls = shipClass(state, d.id!); ui.modal = { ...ui.modal, ship: d.id!, amount: Math.min(ui.modal.amount || Infinity, cls.capacity / WARES[ui.modal.ware].volume) }; refresh(); } break;
      case 'buy-pick': if (ui.modal?.type === 'buy') { ui.modal = { ...ui.modal, picked: ui.modal.picked === d.id ? '' : d.id! }; refresh(); } break;
      case 'buy-amount': if (ui.modal?.type === 'buy') { ui.modal = { ...ui.modal, amount: Math.floor(Number(d.v)) }; refresh(); } break;
      case 'buy-go': {
        const m = ui.modal;
        if (m?.type !== 'buy') break;
        const offer = buyOffers(state, m.station, m.ware, shipClass(state, m.ship).speed).find((o) => o.key === m.picked);
        if (!offer) { toast('Dieser Verkäufer ist nicht mehr verfügbar.', 'warn'); refresh(); break; }
        const r = A.buyOrder(state, m.ship, m.station, m.ware, Math.min(m.amount, offer.stock), offer.endpoint, m.repeat);
        if (r.ok) ui.modal = null;
        result(r);
        break;
      }
      case 'sell-ship': if (ui.modal?.type === 'sell') { const cls = shipClass(state, d.id!); ui.modal = { ...ui.modal, ship: d.id!, picked: '', amount: Math.min(ui.modal.amount || Infinity, cls.capacity / WARES[ui.modal.ware].volume) }; refresh(); } break;
      case 'sell-pick': if (ui.modal?.type === 'sell') { ui.modal = { ...ui.modal, picked: ui.modal.picked === d.id ? '' : d.id! }; refresh(); } break;
      case 'sell-prio': if (ui.modal?.type === 'sell') { ui.modal = { ...ui.modal, prio: d.p as 'price' }; refresh(); } break;
      case 'sell-amount': if (ui.modal?.type === 'sell') { ui.modal = { ...ui.modal, amount: Math.floor(Number(d.v)) }; refresh(); } break;
      case 'sell-go': {
        const m = ui.modal;
        if (m?.type !== 'sell') break;
        const cls = shipClass(state, m.ship);
        const offer = saleOffers(state, m.station, m.ware, cls, m.amount).find((o) => o.id === m.picked);
        if (!offer) { toast('Dieser Käufer ist nicht mehr verfügbar.', 'warn'); refresh(); break; }
        const r = A.sellOrder(state, m.ship, m.station, m.ware, offer.accept, offer.endpoint, offer.contract, m.repeat);
        if (r.ok) ui.modal = null;
        result(r);
        break;
      }
      case 'plan-full': openEditor(); break;
      case 'plan-build-modal': ui.modal = { type: 'planBuild' }; refresh(); break;
      case 'plan-build': {
        ui.modal = null;
        const st = stationById(state, d.st!);
        if (!st) break;
        const r = computePlan(ui.plan);
        const miss = planMissing(state, r);
        if (miss.length) { toast(`Übernahme nicht möglich: ${miss.length === 1 ? 'ein Bauplan fehlt' : `${miss.length} Baupläne fehlen`}.`, 'warn'); refresh(); break; }
        const have = (def: string) => st.modules.some((m) => m.def === def) || st.queue.some((q) => q.def === def) || st.build?.def === def;
        const basics: string[] = [];
        const haveStore = (type: string) => [...st.modules.map((m) => m.def), ...st.queue.map((q) => q.def), st.build?.def ?? ''].some((def) => MODULE_MAP[def]?.kind === 'storage' && MODULE_MAP[def]?.storage === type);
        if (!haveStore('Container')) basics.push(A.bestStorage(state, 'Container'));
        const mined = Object.values(r.nodes).filter((n) => n.kind === 'mined').map((n) => WARES[n.ware].storage);
        if (mined.includes('Solid') && !haveStore('Solid')) basics.push(A.bestStorage(state, 'Solid'));
        if (mined.includes('Liquid') && !haveStore('Liquid')) basics.push(A.bestStorage(state, 'Liquid'));
        if (!have('dock_m')) basics.push('dock_m');
        let queued = 0;
        const skipped = new Map<string, string>();
        for (const def of [...basics, ...buildOrder(r)]) {
          const res = A.queueModule(state, st.id, def);
          if (res.ok) queued++;
          else skipped.set(MODULE_MAP[def].name, res.msg);
        }
        toast(skipped.size ? `${queued} Module beauftragt. Übersprungen: ${[...skipped.keys()].join(', ')} (${[...skipped.values()][0]})` : `${queued} Module in ${st.name} beauftragt.`, skipped.size ? 'warn' : 'good');
        if (queued) { ui.selection = { kind: 'station', id: st.id }; openPanel('station', st.id, 'modules'); }
        else refresh();
        break;
      }
      case 'nav': {
        ui.modal = null;
        if (d.tab === 'map') {
          // „Sektor“ erneut antippen: Sektorenkarte auf/zu (mit offenem Fenster erst zurück zur Karte)
          if (ui.panel) ui.panel = null;
          else if (ui.view === 'galaxy') ui.view = 'sector';
          else { ui.view = 'galaxy'; ui.galaxySel = null; ui.placing = null; fitGalaxy(); requestAnimationFrame(fitGalaxy); }
          refresh();
        }
        else openPanel(d.tab as PanelType);
        break;
      }
      case 'close-panel': ui.panel = null; refresh(); break;
      case 'back': ui.panel = ui.panel?.back ?? null; refresh(); break;
      case 'open-station': ui.modal = null; openPanel('station', d.id, d.tab ?? 'overview', ui.panel?.type !== 'station'); ui.selection = { kind: 'station', id: d.id! }; break;
      case 'open-ship': openPanel('ship', d.id, undefined, !!ui.panel); break;
      // ---- Befehlsebene (Kampfschiffe) ----
      case 'orb-toggle': {
        ui.orbOpen = !ui.orbOpen;
        markCoachSeen(state, 'tip-orb');
        ui.orbAt = ui.orbOpen ? orbPosition() : null;
        // Befehle strahlen zur Seite mit mehr Platz
        ui.orbSide = ui.orbAt && ui.orbAt[0] > cam.w / 2 ? -1 : 1;
        refresh();
        break;
      }
      case 'orb-order':
        ui.orbOpen = false;
        if (d.kind === 'attack' && !hostilesIn(state, ui.sector).some((h) => h.phase !== 'leave')) { toast('Keine Gegnerrotte in diesem Sektor.', 'info'); refresh(); break; }
        ui.order = { kind: d.kind as NonNullable<typeof ui.order>['kind'] }; ui.selection = null; refresh(); break;
      case 'cmd-cancel': ui.order = null; refresh(); break;
      case 'group-clear': setGroup([]); ui.selection = null; refresh(); break;
      case 'hostile-send': result(sendDefense(state, Number(d.id))); break;
      // Zum Ausprobieren: sofort eine Rotte im Sektor, die nach einer Minute angreift (später wieder entfernen)
      case 'test-attack': {
        const h = spawnHostile(state, d.id!, undefined, undefined, 60);
        gotoSector(d.id!);
        ui.selection = { kind: 'hostile', id: String(h.id) };
        refresh();
        break;
      }
      // Großschiff: Lagebild, Schiffe schicken, selbst fliegen oder die Kapitäne machen lassen
      case 'gs-open': ui.modal = { type: 'heavy', id: Number(d.id) }; sfx.open(); refresh(); break;
      case 'gs-close': ui.modal = toZentrale(); refresh(); break;
      case 'gs-send': case 'gs-back': {
        const s = state.ships.find((x) => x.id === d.ship); if (!s) break;
        if (a === 'gs-send') result(setCombatOrder(state, s.id, { kind: 'attack', hostile: Number(d.id) }));
        else result(setCombatOrder(state, s.id, s.home ? { kind: 'guard', station: s.home } : { kind: 'move', sector: s.sector, x: s.x, z: s.z }));
        break;
      }
      case 'gs-captain': { const s = state.ships.find((x) => x.id === d.ship); if (s?.prize) { s.prize.captain = d.job as Job; sfx.accept(); refresh(); } break; }
      case 'gs-pay': result(payOff(state, Number(d.id))); break;
      case 'gs-free': result(freeFire(state, Number(d.id))); ui.modal = null; refresh(); break;
      case 'gs-gear': { const h = bigById(state, Number(d.id)); if (h) { setDuelShip(d.cls as DuelShipId); ui.modal = { type: 'duelHangar', level: h.big!.level, big: h.id }; refresh(); } break; }
      case 'gs-fly': {
        const h = bigById(state, Number(d.id)), me = state.ships.find((x) => x.id === d.ship);
        if (!h || !me) { toast('Es ist nicht mehr da.', 'info'); refresh(); break; }
        ui.panel = null;
        openMinigame('duell', { level: h.big!.level, world: duelWorld(state, h, me) }, () => {
          // steht er noch da, zurück zum Lagebild; sonst zur Karte
          ui.modal = bigById(state, h.id) ? { type: 'heavy', id: h.id } : null;
          if (!ui.modal) ui.selection = null;
          save(); refresh();
        });
        break;
      }
      // Anschleichen mit den schweren Schiffen vor Ort (Stille Fahrt); Hülle und Verluste gelten auf der Karte
      case 'gs-stille': {
        const h = bigById(state, Number(d.id)), me = state.ships.find((x) => x.id === d.ship), S = h && me ? stilleLage(state, h, me) : null; if (!h || !me || !S) { toast('Das geht gerade nicht.', 'info'); refresh(); break; }
        ui.panel = null;
        openMinigame('stille', { level: h.big!.level, world: duelWorld(state, h, me), stille: S }, () => { ui.modal = bigById(state, h.id) ? { type: 'heavy', id: h.id } : null; if (!ui.modal) ui.selection = null; save(); refresh(); });
        break;
      }
      // Zum Ausprobieren: nacheinander jedes Großschiff, dazu eine Dragon ohne Rechnung (später wieder entfernen)
      case 'test-big': {
        const list: RoamId[] = ['rate', 'xenon', 'khaak', 'richtmass', 'senkblei'], v = heavyState(state), from = v.last ? list.indexOf(v.last) + 1 : 0;
        const h = list.map((_, i) => list[(from + i) % list.length]).reduce<ReturnType<typeof spawnBig>>((got, id) => got ?? spawnBig(state, id, d.id!), null);
        if (!h) { toast('Hier gibt es weder Tor noch Station.', 'info'); break; }
        gotoSector(d.id!); ui.panel = null; ui.modal = { type: 'heavy', id: h.id }; refresh();
        break;
      }
      case 'test-dragon': {
        const home = state.stations.find((x) => x.sector === d.id) ?? state.stations[0]; if (!home) { toast('Dafür braucht es eine eigene Station.', 'info'); break; }
        const s = newShip(state, 'dragon', home); state.ships.push(s); toast(`${s.name} wartet bei ${home.name}.`, 'good'); refresh();
        break;
      }
      case 'battle-play': {
        const h = hostileState(state).list.find((x) => x.id === Number(d.id));
        if (!h) { toast('Das Gefecht ist schon vorbei.', 'info'); break; }
        ui.panel = null;
        // eigenes Großkampfschiff im Gefecht: genau dieses Schiff fliegen, mit seiner Hülle – der Ausgang wirkt zurück
        const flag = flagshipIn(state, h);
        // der Raptor bringt seine Mambas aus dem Hangar mit ins Gefecht
        const lo = flag ? loadoutFor(FLAGSHIP_GAME[flag.cls]) : undefined;
        if (lo && flag?.cls === 'raptor') lo.wing = { mamba: flag.wing ?? 0 };
        const own = flag && lo ? { loadout: lo, startHull: flag.hp ?? 1 } : {};
        openMinigame(h.foe, { level: battleLevel(h), mutator: null, gear: { weapon: 2, shield: 2, engine: 2 }, place: combatPlace(h.sector), ...own }, (r) => {
          if (r && flag && state.ships.includes(flag) && r.hullLeft != null) {
            if (r.hullLeft <= 0) disableShip(state, flag, `wurde im Gefecht mit ${h.foe === 'xenon' ? 'den Xenon' : h.foe === 'khaak' ? 'den Kha’ak' : 'den Piraten'} niedergekämpft`);
            else flag.hp = Math.min(flag.hp ?? 1, Math.max(0.05, r.hullLeft));
          }
          // gefallene Mambas fehlen danach auch im Hangar des Raptors
          if (r && flag && state.ships.includes(flag) && flag.cls === 'raptor') applyWingLosses(state, flag, r.wingLost, h.foe);
          if (r) { const msg = resolveBattle(state, h.id, r.stars, flag); if (msg) toast(msg, r.stars ? 'good' : 'info'); }
          refresh();
        });
        break;
      }
      case 'wing-buy': result(buyWingFighter(state, d.id!)); break;
      case 'wing-fill': result(restockWing(state, d.id!)); break;
      case 'wing-auto': { const sh = state.ships.find((x) => x.id === d.id); if (sh) result(setWingAuto(state, sh.id, !sh.wingAuto)); break; }
      case 'wing-launch': result(launchWingFighter(state, d.id!)); break;
      case 'wing-dock': result(setCombatOrder(state, d.id!, { kind: 'dock', carrier: d.carrier! })); break;
      case 'wreck-salvage': {
        const w = wrecksOf(state).find((x) => x.id === Number(d.id));
        if (!w) break;
        ui.panel = null;
        openMinigame(w.sector === 'ravine' ? 'xenon' : w.sector.startsWith('f-') ? 'khaak' : 'pirates', { level: 1, mutator: null, mission: 'bergung', gear: { weapon: 2, shield: 2, engine: 2 }, place: combatPlace(w.sector) }, (r) => {
          if (r) { const msg = salvageWreck(state, w.id, r.stars); if (msg) toast(msg, r.stars ? 'good' : 'info'); }
          ui.selection = null;
          refresh();
        });
        break;
      }
      case 'open-ware': ui.modal = null; openPanel('ware', d.id, undefined, !!ui.panel); break;
      case 'open-sector': openPanel('sector', d.id, undefined, !!ui.panel); break;
      case 'open-market': ui.marketSector = d.id!; openPanel('market'); break;
      case 'station-tab': if (ui.panel) { ui.panel = { ...ui.panel, tab: d.tab }; refresh(); } break;
      case 'incident-play': playIncident(Number(d.id)); break;
      case 'task-play': playTask(d.sec!, Number(d.id)); break;
      case 'sector-tab': setSectorTab(d.tab ?? 'general'); refresh(); break;
      case 'sector-info':
        ui.selection = ui.selection?.kind === 'sector' ? null : { kind: 'sector', id: ui.sector };
        ui.follow = undefined;
        refresh();
        break;
      case 'select-clear': ui.selection = null; ui.galaxySel = null; ui.follow = undefined; refresh(); break;
      case 'follow-stop': ui.follow = undefined; cam.followPos = null; refresh(); break;
      case 'follow': ui.follow = d.id; if (ui.panel) ui.panel = null; refresh(); break;
      case 'cine': if (d.id) cineStart(d.id); break;
      case 'scene': if (d.id?.startsWith('tale:')) { const id = d.id.slice(5) as TaleId, s = taleState(state).seen[id]; if (s) playTale(id, s, false); } else if (d.id) playScene(sceneFor(d.id, !!state.prolog)); break;
      case 'focus': {
        const kind = d.kind, id = d.id!;
        if (kind === 'station') { const st = stationById(state, id); if (st) { focusOn(st.x, st.z, st.sector); ui.selection = { kind: 'station', id }; } }
        if (kind === 'hostile') { const h = hostileState(state).list.find((x) => String(x.id) === id); if (h) { ui.modal = null; zBack = false; focusOn(h.x, h.z, h.sector); } }
        if (kind === 'ship') { const s = state.ships.find((x) => x.id === id); if (s) { focusOn(s.x, s.z, s.sector); ui.selection = { kind: 'ship', id }; ui.follow = id; } }
        ui.panel = null;
        refresh();
        break;
      }
      case 'galaxy': {
        ui.panel = null;
        ui.placing = null;
        if (ui.view === 'galaxy') { ui.view = 'sector'; }
        else { ui.view = 'galaxy'; ui.galaxySel = null; fitGalaxy(); requestAnimationFrame(fitGalaxy); }
        refresh();
        break;
      }
      case 'goto-sector': gotoSector(d.id!); break;
      case 'pause': ui.paused = !ui.paused; refresh(); break;
      case 'speed': {
        if (ui.paused) { ui.paused = false; }
        else { const i = SPEEDS.indexOf(state.speed); state.speed = SPEEDS[(i + 1) % SPEEDS.length]; }
        refresh();
        break;
      }
      case 'alerts': ui.modal = { type: 'alerts' }; refresh(); break;
      case 'open-ledger': ui.modal = null; openPanel('ledger'); break;
      case 'open-news': openNews(); break;
      case 'news-filter': ui.newsFilter = (d.f as NewsFilter) || 'all'; state.newsSeen = state.time; refresh(); break;
      case 'ledger-filter': ui.ledgerFilter = (d.f as LedgerFilter) || 'all'; refresh(); break;
      case 'news-go': { const l = linkFrom(d); if (l) followLink(l); break; }
      case 'layer-menu': ui.layerMenu = !ui.layerMenu; if (!ui.layerMenu) ui.flowList = false; refresh(); break;
      case 'layer-toggle':
        if (d.layer === 'flows') ui.flows = !ui.flows;
        else ui.routes = !ui.routes;
        if (!ui.flows) { ui.flowWares = []; ui.flowList = false; }
        saveLayers(ui);
        refresh();
        break;
      // Warenflüsse: erster Tipp schaltet ein und klappt die Liste auf, danach auf/zu
      case 'flow-list':
        if (!ui.flows) { ui.flows = true; ui.flowList = true; saveLayers(ui); } else ui.flowList = !ui.flowList;
        refresh();
        break;
      case 'flow-ware': {
        const w = d.ware ?? '';
        ui.flowWares = !w ? [] : ui.flowWares.includes(w) ? ui.flowWares.filter((x) => x !== w) : [...ui.flowWares, w];
        refresh();
        break;
      }
      case 'chart':
        ui.modal = { type: 'chart', hours: 6, spec: { key: d.key ?? '', title: d.title ?? '', color: d.color ?? '#3fe0c5', kind: d.kind === 'rate' ? 'rate' : 'level', unit: (d.unit as 'cr' | 'units' | 'pct' | 'price') ?? 'units', sub: d.sub || undefined } };
        refresh();
        break;
      case 'chart-range': if (ui.modal?.type === 'chart') ui.modal = { ...ui.modal, hours: Number(d.hours) || 6 }; refresh(); break;
      case 'icon-style': ui.iconStyle = d.style === 'line' ? 'line' : 'glow'; saveIconStyle(ui.iconStyle); setWareIconStyle(ui.iconStyle); refresh(); break;
      case 'hud-reset': setHudScale(1); refresh(); break;
      case 'ware-icons': ui.modal = { type: 'wareIcons' }; refresh(); break;
      case 'minigames': ui.modal = { type: 'minigames' }; refresh(); break;
      // Einsatzzentrale und ihre vier Orte; „Zurück“ führt von dort wieder in den Raum
      case 'zentrale': ui.modal = { type: 'zentrale' }; refresh(); break;
      case 'z-sim': zBack = true; lastMg = null; ui.modal = { type: 'minigames' }; refresh(); break;
      case 'z-lage': zBack = true; ui.modal = { type: 'lage' }; refresh(); break;
      case 'z-hangar': zBack = true; lastMg = null; ui.modal = { type: 'loadout' }; refresh(); break;
      case 'z-dev': zBack = true; ui.modal = { type: 'devtools', level: 1 }; refresh(); break;
      case 'dev-level': if (ui.modal?.type === 'devtools') { ui.modal.level = Number(d.level) as Level; refresh(); } break;
      case 'ship-art-open': if (ui.modal?.type === 'minigames' || ui.modal?.type === 'mgGame') lastMg = ui.modal; ui.modal = { type: 'shipArt' }; refresh(); break;
      case 'loadout-open': if (ui.modal?.type === 'minigames' || ui.modal?.type === 'mgGame') lastMg = ui.modal; ui.modal = { type: 'loadout' }; refresh(); break;
      case 'lo-view': if (ui.modal?.type === 'loadout') {
        // Schublade öffnen oder schließen; beim Schließen endet die Vorschau in der Werteleiste
        const view = d.view as LoView;
        ui.modal = { ...ui.modal, view, slot: (d.slot as ModSlot) ?? ui.modal.slot, idx: d.idx != null ? Number(d.idx) : d.slot && d.slot !== ui.modal.slot ? undefined : ui.modal.idx, mode: view === 'mod' ? 'mods' : ui.modal.mode, ...(view === 'home' ? { prev: undefined, undo: undefined } : {}) };
        refresh();
      } break;
      case 'lo-mode': if (ui.modal?.type === 'loadout') { ui.modal = { ...ui.modal, mode: d.mode as LoMode, view: 'home', prev: undefined, undo: undefined }; refresh(); } break;
      case 'lo-ship': if (ui.modal?.type === 'loadout') {
        const ids = Object.keys(SHIPS) as ShipId[], i = ids.indexOf(loadout().ship);
        const next = ids[(i + Number(d.dir) + ids.length) % ids.length];
        ui.modal = { ...ui.modal, prev: hangarStats(), undo: undefined };
        setLoadout({ ship: next });
        setShipArt(shipArt(), next === 'argon' ? 'argon' : 'split');
        sfx.tap();
        refresh();
      } break;
      // Loadouts: einbauen (wechselt auch das Schiff), speichern bzw. überschreiben, Kennzeichen, löschen (zweimal tippen)
      case 'lo-apply': if (ui.modal?.type === 'loadout') {
        const before = loadout(), q = savedLoadouts().list[Number(d.i)];
        if (!q) break;
        ui.modal = { ...ui.modal, prev: hangarStats(), undo: { ...before }, delArm: undefined };
        const lo = applyLoadout(Number(d.i));
        if (lo && lo.ship !== before.ship) setShipArt(shipArt(), lo.ship === 'argon' ? 'argon' : 'split');
        sfx.build();
        toast(`Loadout „${q.name}“ eingebaut`, 'good');
        refresh();
      } break;
      case 'lo-save': {
        const i = storeLoadout(d.i != null ? Number(d.i) : undefined);
        if (i < 0) { toast('Alle Plätze belegt – im Menü „···“ einen überschreiben oder löschen', 'warn'); break; }
        sfx.chime();
        toast(d.i != null ? `Loadout „${savedLoadouts().list[i]!.name}“ gespeichert` : `Als Loadout „${savedLoadouts().list[i]!.name}“ gespeichert – Name und Kennzeichen unter „···“`, 'good');
        if (ui.modal?.type === 'loadout') ui.modal = { ...ui.modal, delArm: undefined };
        refresh();
        break;
      }
      case 'lo-tag': editLoadout(Number(d.i), { tag: d.tag as LoTag }); sfx.tap(); refresh(); break;
      case 'lo-del': if (ui.modal?.type === 'loadout') {
        const i = Number(d.i);
        if (ui.modal.delArm !== i) { ui.modal = { ...ui.modal, delArm: i }; refresh(); break; }
        deleteLoadout(i);
        ui.modal = { ...ui.modal, delArm: undefined };
        refresh();
      } break;
      case 'lo-sort': if (ui.modal?.type === 'loadout') { ui.modal = { ...ui.modal, sort: d.sort === 'feuer' ? 'feuer' : 'rolle' }; refresh(); } break;
      case 'lo-undo': if (ui.modal?.type === 'loadout' && ui.modal.undo) {
        setLoadout(ui.modal.undo);
        ui.modal = { ...ui.modal, prev: hangarStats(), undo: undefined };
        refresh();
      } break;
      case 'mod-craft': {
        if (ui.modal?.type !== 'loadout') break;
        const mod = craft(loadout().ship, d.id!, Number(d.q) as ModQuality, d.idx != null ? Number(d.idx) : undefined);
        if (!mod) { toast('Zu wenig Modteile', 'warn'); break; }
        const slot = MODS[mod.id].slot;
        ui.modal = { ...ui.modal, view: 'mod', mode: 'mods', slot, idx: d.idx != null ? Number(d.idx) : ui.modal.idx, fresh: slot, rollN: (ui.modal.rollN ?? 0) + 1 };
        sfx.build();
        refresh();
        setTimeout(() => {
          if (ui.modal?.type === 'loadout' && ui.modal.fresh === slot) {
            ui.modal = { ...ui.modal, fresh: undefined };
            toast(`${MODS[mod.id].name} (${QUALITY[mod.q].name}): ${fmtStat(MODS[mod.id].stat, mod.value)}${mod.roll > 0.85 ? ' – Spitzenwert!' : ''}`, mod.roll > 0.85 ? 'good' : 'info');
            refresh();
          }
        }, 1700);
        break;
      }
      case 'mod-ack': ackRefund(); refresh(); break;
      case 'mod-remove': {
        if (ui.modal?.type !== 'loadout') break;
        const back = removeMod(loadout().ship, d.slot as ModSlot, Number(d.idx ?? 0));
        toast(`Mod zerlegt${back ? `: +${back} Modteile` : ''}`, 'info');
        refresh();
        break;
      }
      case 'mg-back': ui.modal = lastMg ?? { type: 'minigames', tab: 'combat' }; refresh(); break;
      case 'mg-controls': {
        setControlMode(d.mode as ControlMode);
        refresh();
        break;
      }
      case 'mg-lenk': {
        setLenkSetup(d.axis ? { axis: d.axis === 'v' ? 'v' : 'h' } : { flip: d.flip === '1' });
        refresh();
        break;
      }
      case 'mg-musicfx': {
        setMusicFx(d.on === '1');
        refresh();
        break;
      }
      case 'hud-menu': setMenuStyle(d.id!); refresh(); break;
      case 'hud-frame': setFrameStyle(d.id!); refresh(); window.dispatchEvent(new Event('resize')); break;
      case 'mg-fog-test': setFogTest(!fogTest()); refresh(); break;
      case 'mg-brood-test': setBroodTest(!broodTest()); refresh(); break;
      case 'mg-heg-test': setHegTestMode((d.heg ?? '') as HegTestMode); refresh(); break;
      case 'mg-foes-test': setFoesTest(!foesTest()); refresh(); break;
      case 'mg-env-test': setEnvTest((d.env ?? '') as EnvTest); refresh(); break;
      case 'mg-pale-test': setPaleBackdrop(!paleBackdrop()); refresh(); break;
      case 'mg-mods-test': setModsOff(!modsOff()); refresh(); break;
      case 'mg-tune-reset': {
        setEnemyTune({ hull: 1, shield: 1 });
        refresh();
        break;
      }
      case 'mg-scale': {
        setSizeScale(d.scale as SizeScale);
        refresh();
        break;
      }
      case 'mg-bars': {
        setEnemyBars(Number(d.v));
        refresh();
        break;
      }
      case 'loadout-wing': {
        // Staffel: Anzahl eines Schiffstyps ändern (Grenzen prüft setLoadout)
        const cur = { ...(loadout().wing ?? {}) } as Record<string, number>;
        cur[String(d.ship)] = Math.max(0, (cur[String(d.ship)] ?? 0) + Number(d.d));
        if (ui.modal?.type === 'loadout') { ui.modal = { ...ui.modal, prev: hangarStats(), undo: { wing: loadout().wing } }; sfx.tap(); }
        setLoadout({ wing: cur });
        refresh();
        break;
      }
      case 'loadout-winggear': {
        // Staffel: Bordwaffe, Turmart oder Raketen eines Schiffstyps (Gültigkeit prüft setLoadout)
        const all = { ...(loadout().wingGear ?? {}) } as Record<string, Record<string, string>>;
        const id = String(d.ship), key = String(d.key);
        if (all[id]?.[key] === d.value) break;
        all[id] = { ...(all[id] ?? {}), [key]: String(d.value) };
        if (ui.modal?.type === 'loadout') { ui.modal = { ...ui.modal, prev: hangarStats(), undo: { wingGear: loadout().wingGear } }; sfx.tap(); }
        setLoadout({ wingGear: all as Loadout['wingGear'] });
        refresh();
        break;
      }
      case 'loadout-group': {
        // Träger: Turmart einer Turmgruppe (Cluster oder L-Türme)
        const g = Number(d.g), cur = [...(loadout().groups ?? [])];
        if (cur[g] === d.value) break;
        if (ui.modal?.type === 'loadout') { ui.modal = { ...ui.modal, prev: hangarStats(), undo: { groups: loadout().groups } }; sfx.build(); }
        cur[g] = String(d.value);
        setLoadout({ groups: cur });
        refresh();
        break;
      }
      case 'loadout-set': {
        // Hangar: Werte und Ausrüstung vor dem Einbau merken (Vorschau in der Werteleiste, Rückgängig)
        if (ui.modal?.type === 'loadout') {
          const k = String(d.key) as keyof Loadout;
          if (loadout()[k] === d.value) break;
          ui.modal = { ...ui.modal, prev: hangarStats(), undo: { [k]: loadout()[k] } as Partial<Loadout> };
          sfx.build();
        }
        setLoadout({ [String(d.key)]: d.value } as Partial<Loadout>);
        // Bauart der Raketen und Jäger-Bilder: Argon-Jäger argonisch, alle anderen Split
        if (d.key === 'ship') setShipArt(shipArt(), d.value === 'argon' ? 'argon' : 'split');
        refresh();
        break;
      }
      case 'ship-art': {
        setShipArt(d.art as ShipArt, d.kind as FighterKind);
        // im Grafikvergleich gewählte Jäger-Bauart auch als Schiff übernehmen
        if (d.kind === 'argon') setLoadout({ ship: 'argon' });
        else if (d.kind === 'split' && loadout().ship === 'argon') setLoadout({ ship: 'mamba' });
        refresh();
        break;
      }
      case 'ship-art-try': openMinigame('pirates', { level: 1, mutator: null }, () => refresh(), true); break;
      // Kampftasten anordnen: Simulator im Überlebensmodus, gleich im Anordnen; „Fertig“ kehrt zurück
      case 'hud-layout': openMinigame('pirates', { level: 1, mutator: null, mission: 'ueberleben', layout: true }, () => refresh(), true); break;
      case 'inc-toggle': {
        ui.incMin = !ui.incMin;
        // beim Einklappen gilt alles Offene als gesehen; neue Ereignisse lassen den Viertelkreis pulsieren
        ui.incSeen = Math.max(0, ...(state.incidents?.open ?? []).map((i) => i.id));
        try { localStorage.setItem('x4-sektorbau-incmin', ui.incMin ? '1' : ''); } catch { /* egal */ }
        refresh();
        break;
      }
      case 'obj-toggle': ui.objMin = !ui.objMin; try { localStorage.setItem('x4-sektorbau-objmin', ui.objMin ? '1' : ''); } catch { /* egal */ } refresh(); break;
      case 'more-sub': openPanel('more', undefined, d.tab, true); break;
      // Simulator: Übersicht (Reiter Arbeit/Kampf) und Spielseiten mit eigener Stufe
      case 'mg-tab': if (ui.modal?.type === 'minigames') { ui.modal.tab = d.tab === 'combat' ? 'combat' : 'work'; refresh(); } break;
      case 'mg-game': {
        const kind = d.kind as MiniKind, mission = d.mission as SimMission | undefined;
        ui.modal = { type: 'mgGame', kind, mission, level: kind === 'stille' ? stilleLevel() : nextLevel(kind, mission), ...(kind === 'duell' ? { view: duelStart() } : {}) };
        refresh();
        break;
      }
      // Kampfseiten: Wellen öffnen, Reiter wechseln, Spielart oder Einsatz wählen
      case 'wave-open': openWave(wavePick()); refresh(); break;
      case 'mg-view': if (ui.modal?.type === 'mgGame') {
        const m = ui.modal; sfx.tick();
        if (m.kind === 'duell') ui.modal = { ...m, view: d.v as DuelView, scrap: undefined }; else openWave({ kind: m.kind, mission: m.mission ?? 'geleit', view: d.v as WaveView });
        refresh();
      } break;
      case 'wave-pick': if (ui.modal?.type === 'mgGame') { sfx.tick(); openWave({ kind: ui.modal.kind, mission: d.id as Mission, view: (ui.modal.view as WaveView | undefined) ?? 'missions' }); refresh(); toSetup(); } break;
      // Trailer: läuft er bis zum Ende, geht es dort weiter, wo er aufhört
      case 'film': {
        const id = d.id as FilmId, at = ui.modal; sfx.open();
        playFilm(id, (ended) => {
          refresh(); if (!ended || at !== ui.modal) return;
          // aus der Filmliste: erst die Seite öffnen, zu der der Film gehört
          if (ui.modal?.type === 'minigames' && id !== 'start') {
            if (id === 'wellen') openWave(wavePick()); else ui.modal = { type: 'mgGame', kind: id === 'stille' ? 'stille' : 'duell', level: id === 'stille' ? stilleLevel() : nextLevel('duell'), ...(id === 'jagd' ? { view: 'hunt' as const } : {}) };
            refresh(); if (id === 'jagd') return;
          }
          if (ui.modal?.type !== 'mgGame') return; const m: SimGame = ui.modal;
          if (id === 'gefecht') { ui.modal = { ...m, view: 'foe' }; refresh(); spot('.dh-foes', 'start'); }
          if (id === 'wellen') { openWave({ kind: m.kind, mission: 'ueberleben', view: 'endless' }); refresh(); spot('.sim-start', 'center'); }
          if (id === 'jagd') openHunt(m);
        });
        break;
      }
      case 'mg-home': ui.modal = simHome(); refresh(); break;
      // Flugbuch: öffnen (auch gezielt bei Schiff und Einsatz), umschalten, von dort aus fliegen
      case 'fb-open': {
        const m = ui.modal, back = m?.type === 'minigames' || m?.type === 'mgGame' ? m : m?.type === 'flugbuch' ? m.back : undefined;
        ui.modal = { type: 'flugbuch', view: 'schiff', ship: (d.ship as ShipId | undefined) ?? (back?.type === 'mgGame' && back.kind === 'duell' ? duelShip() : loadout().ship), row: d.key, back };
        sfx.open(); refresh();
        if (d.key) document.querySelector('.fb-row.on')?.scrollIntoView({ block: 'center' });
        break;
      }
      case 'fb-back': goBack(); break;
      case 'fb-paint': setPaint(d.ship as ShipId, d.id as PaintId); sfx.build(); refresh(); break;
      // Aufgaben des Schweren Gefechts: Gegner und Stufe einstellen, verdiente Fähigkeit einbauen
      case 'dq-fly': { const q = QUESTS.find((k) => k.id === d.id); if (!q) break; setDuelShip(q.ship); setDuelFoe(q.foe); if (q.id === 'cobra2' && duelWing() < 3) setDuelWing(3); ui.modal = { type: 'mgGame', kind: 'duell', level: q.min }; sfx.dock(); refresh(); document.querySelector('#modal .sheet-body')?.scrollTo(0, 0); break; }
      case 'dq-use': setDuelGear('special', d.id!, d.ship as DuelShipId); sfx.build(); refresh(); break;
      case 'fb-view': if (ui.modal?.type === 'flugbuch') { ui.modal = { ...ui.modal, view: d.view as Flugbuch['view'] }; refresh(); } break;
      case 'fb-ship': if (ui.modal?.type === 'flugbuch') { ui.modal = { ...ui.modal, ship: d.ship as ShipId, row: undefined }; sfx.tick(); refresh(); } break;
      case 'fb-row': if (ui.modal?.type === 'flugbuch') { ui.modal = { ...ui.modal, row: ui.modal.row === d.key ? undefined : d.key }; refresh(); } break;
      case 'fb-all': if (ui.modal?.type === 'flugbuch') { ui.modal = { ...ui.modal, all: !ui.modal.all }; refresh(); } break;
      case 'fb-fly': {
        const ship = d.ship as ShipId, q = parseKey(d.key!), kind = q.kind as MiniKind, ls = ([1, 2, 3, 4, 5] as Level[]).filter((l) => unlocked(kind, l));
        if (kind === 'duell') { setDuelShip(ship as DuelShipId); if (q.foe) setDuelFoe(q.foe); }
        else if (loadout().ship !== ship) { setLoadout({ ship }); setShipArt(shipArt(), ship === 'argon' ? 'argon' : 'split'); }
        ui.modal = { type: 'mgGame', kind, mission: q.mission, level: ls.find((l) => (flight(ship, d.key!, l)?.stars ?? 0) < 3) ?? ls[ls.length - 1] ?? 1 };
        sfx.dock(); refresh();
        break;
      }
      case 'mg-side': if (ui.modal?.type === 'mgGame') { openWave({ kind: d.kind as MiniKind, mission: ui.modal.mission ?? 'geleit', view: (ui.modal.view as WaveView | undefined) ?? 'missions' }, ui.modal.level); sfx.tick(); refresh(); } break;
      case 'mg-level': if (ui.modal?.type === 'mgGame') { ui.modal.level = Number(d.level) as Level; refresh(); } break;
      // Gefechtshangar des Duells: Platz öffnen, einbauen (mit Probeschuss zu hören), zurück zur Spielseite, starten
      case 'duel-hangar': if (ui.modal?.type === 'mgGame') { ui.modal = { type: 'duelHangar', level: ui.modal.level, from: ui.modal.view as DuelView | undefined }; refresh(); } break;
      case 'duel-slot': if (ui.modal?.type === 'duelHangar') { ui.modal = { ...ui.modal, slot: d.slot as GearSlot | undefined, prev: undefined }; refresh(); } break;
      case 'duel-gear': if (ui.modal?.type === 'duelHangar') {
        const who = hangarShip(ui.modal), before = duelGear(who), slot = d.slot as GearSlot, g = setDuelGear(slot, d.id!, who);
        if (JSON.stringify(before) === JSON.stringify(g)) break;
        ui.modal = { ...ui.modal, prev: duelStats(before) };
        sfx.build(); if (slot[0] === 'g' && d.id! in GUNS) window.setTimeout(() => sfx.heavyShot(d.id === 'strahl' ? 'puls' : (d.id as Exclude<GunId, 'strahl'>)), 420);
        refresh();
      } break;
      case 'duel-part': if (ui.modal?.type === 'duelHangar') { const who = hangarShip(ui.modal), before = duelStats(duelGear(who)); togglePart(who, d.id as PartId); ui.modal = { ...ui.modal, prev: before }; sfx.build(); refresh(); } break;
      case 'duel-back': if (ui.modal?.type === 'duelHangar') { ui.modal = ui.modal.big ? { type: 'heavy', id: ui.modal.big } : ui.modal.jagd ? { type: 'duelHunt' } : { type: 'mgGame', kind: 'duell', level: ui.modal.level, view: ui.modal.from }; refresh(); } break;
      case 'duel-launch': if (ui.modal?.type === 'duelHangar') {
        const level = ui.modal.level;
        ui.modal = { type: 'mgGame', kind: 'duell', level }; refresh();
        openMinigame('duell', { level }, () => refresh(), true);
      } break;
      case 'duel-ship': if (ui.modal?.type === 'duelHangar') { setDuelShip(d.id as DuelShipId); ui.modal = { ...ui.modal, slot: undefined, prev: undefined }; sfx.dock(); refresh(); } break;
      case 'fz-view': case 'fz-level': case 'fz-first': case 'fz-new': case 'fz-stop': case 'fz-keep': case 'fz-log': case 'fz-open': case 'fz-build': case 'fz-buy': case 'fz-rest': case 'fz-pick': case 'fz-go': case 'fz-hunt':
        if (a === 'fz-buy' || a === 'fz-build') sfx.dock(); else sfx.tick(); feldzugAct(a, d, (o) => openMinigame('stille', o, () => { refresh(); document.querySelector('#modal .fz-tabs')?.scrollIntoView({ block: 'start' }); })); refresh(); break;
      case 'stille-weiter': case 'stille-ende': sfx.tick(); resumeAct(a, d.v === 'feldzug' ? 'feldzug' : 'einzeln', (o) => openMinigame('stille', o, () => { refresh(); document.querySelector('#modal .fz-tabs')?.scrollIntoView({ block: 'start' }); }, d.v !== 'feldzug')); refresh(); break;
      case 'stille-ship': setStilleShip(Number(d.slot), d.id as OwnId); sfx.dock(); refresh(); break;
      case 'stille-mission': { setStilleMission(d.id as MissionId); if (ui.modal?.type === 'mgGame') ui.modal.level = stilleLevel(); sfx.tick(); refresh(); document.getElementById('sl-setup')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); break; }
      case 'duel-scene': setDuelScene(d.id as Scene); sfx.tick(); refresh(); break;
      case 'duel-wing': setDuelWing(Number(d.n)); sfx.tick(); refresh(); break;
      case 'duel-film': setFilmOff(d.n !== '1'); sfx.tick(); refresh(); break;
      case 'duel-foe': setDuelFoe(d.id as FoeId); sfx.tick(); refresh(); toSetup(); break;
      // Die Jagd: Karte, Kurs, Entscheidungen, Gefecht
      case 'verband-segel': setSail((d.id || null) as PrizeId | null); sfx.dock(); if (ui.modal?.type === 'mgGame') ui.modal = { ...ui.modal, scrap: undefined }; refresh(); break;
      case 'verband-kapitaen': setCaptain(d.id as Job); sfx.accept(); refresh(); break;
      // zweimal tippen: erst nachfragen, dann zerlegen
      case 'verband-schrott': if (ui.modal?.type === 'mgGame') {
        const id = d.id as PrizeId;
        if (ui.modal.scrap !== id) { ui.modal = { ...ui.modal, scrap: id }; refresh(); break; }
        ui.modal = { ...ui.modal, scrap: undefined };
        if (scrapPrize(id)) { const q = salvage(id, 'aufgebracht', Math.random); sfx.buildDone(); toast(q ? `${PARTS[q.id].name} (${GRADE[q.grade - 1].name}) ausgebaut, dazu 2 Modteile` : 'Zerlegt: 4 Modteile'); earnParts(q ? 2 : 4); }
        refresh();
      } break;
      case 'jagd-open': if (ui.modal?.type === 'mgGame') openHunt(ui.modal); break;
      case 'jagd-wahl': if (ui.modal?.type === 'mgGame') { ui.modal = { ...ui.modal, goal: d.id as GoalId }; sfx.tick(); refresh(); toSetup(); } break;
      // Schiff vor dem ersten Kurs wechseln: dieselbe Karte, andere Jagd
      case 'jagd-ziel': { const h = hunt(); if (h && !h.route.length && d.id! in HUNT_GOALS) { saveHunt(newHunt(h.level, h.seed, h.with, d.id as GoalId)); ui.modal = { type: 'duelHunt' }; sfx.dock(); refresh(); } break; }
      case 'jagd-ship': { const h = hunt(); if (h && !h.route.length) { setDuelShip(d.id as DuelShipId); saveHunt(newHunt(h.level, h.seed, d.id as DuelShipId, goalOf(h))); ui.modal = { type: 'duelHunt' }; sfx.dock(); refresh(); } break; }
      case 'jagd-pick': if (ui.modal?.type === 'duelHunt') { ui.modal = { type: 'duelHunt', pick: Number(d.i) }; sfx.tick(); refresh(); } break;
      case 'jagd-go': { const h = hunt(); if (h) { saveHunt(travel(h, Number(d.i))); ui.modal = { type: 'duelHunt' }; sfx.boost(); refresh(); } break; }
      case 'jagd-do': { const h = hunt(); if (h) { const n = decide(h, Number(d.i)); if (n.mend) { mendPrize(n.mend); n.mend = undefined; } if (n.phase === 'ende') { endHunt(n); if (n.won) sfx.success(); } else sfx.accept(); saveHunt(n); refresh(); } break; }
      case 'jagd-weiter': { const h = hunt(); if (h) { saveHunt(onward(h)); ui.modal = { type: 'duelHunt' }; refresh(); } break; }
      case 'jagd-patch': { const h = hunt(); if (h) { saveHunt(patch(h)); sfx.buildDone(); refresh(); } break; }
      case 'jagd-hangar': { const h = hunt(); if (h) { ui.modal = { type: 'duelHangar', level: h.level, jagd: true }; refresh(); } break; }
      case 'jagd-fight': { const h0 = hunt(), h = h0 && prepare(h0, Number(d.i)); if (h) saveHunt(h); if (h) openMinigame('duell', { level: h.level, hunt: true }, () => { const n = hunt(); if (n?.phase === 'ende') endHunt(n); refresh(); }); break; }
      case 'jagd-neu': { const h = hunt(); if (h) { saveHunt(newHunt(h.level, Math.floor(Math.random() * 1e9), undefined, goalOf(h))); ui.modal = { type: 'duelHunt' }; refresh(); } break; }
      // zweimal tippen: erst nachfragen, dann verwerfen
      case 'jagd-stop': if (ui.modal?.type === 'duelHunt') { const lv = hunt()?.level ?? 1; if (ui.modal.stop) { saveHunt(null); ui.modal = { type: 'mgGame', kind: 'duell', level: lv, view: 'hunt' }; } else ui.modal = { ...ui.modal, stop: true }; refresh(); } break;
      case 'jagd-back': ui.modal = { type: 'mgGame', kind: 'duell', level: hunt()?.level ?? 1, view: 'hunt' }; refresh(); break;
      case 'mg-gear': setSimGear(Number(d.gear) as 1 | 2 | 3); refresh(); break;
      case 'mg-school': {
        const gr = simGear();
        openMinigame('pirates', { level: 1, gear: { weapon: gr, shield: gr, engine: gr }, school: d.ctrl as SchoolCtrl }, () => refresh(), true);
        break;
      }
      case 'mg-play': case 'mg-daily': case 'mg-mode': {
        if (ui.modal?.type !== 'minigames' && ui.modal?.type !== 'mgGame') break;
        const kind = d.kind as MiniKind, gr = simGear();
        const g = { weapon: gr, shield: gr, engine: gr };
        const level = ui.modal.type === 'mgGame' ? ui.modal.level : 1;
        const opts: MiniOpts = a === 'mg-daily' ? { ...dailyOpts(kind), gear: g } : a === 'mg-mode' ? { level: 3, gear: g, mode: d.mode as Mode, mutator: null, ...(d.mission ? { mission: d.mission as Mission } : {}) } : { level, gear: g, ...(d.mission ? { mission: d.mission as Mission } : {}) };
        if (a === 'mg-play' && !unlocked(kind, level)) break;
        if (kind === 'stille') opts.stille = { mission: stilleMission(), squad: stilleSquad() };
        openMinigame(kind, opts, () => { refresh(); if (kind === 'stille') document.querySelector('#modal .sl-weiter')?.scrollIntoView({ block: 'center' }); }, true);
        break;
      }
      case 'bg-prev': stepSectorImage(ui.sector, -1); refresh(); break;
      case 'bg-next': stepSectorImage(ui.sector, 1); refresh(); break;
      case 'bg-toggle': ui.bgMode = ui.bgMode === 'image' ? 'procedural' : 'image'; saveBgMode(ui.bgMode); refresh(); break;
      case 'motion-toggle': ui.reducedMotion = !ui.reducedMotion; saveMotionSetting(ui.reducedMotion); refresh(); break;
      case 'zoom-in': cam.zoomAt(1.5, cam.w / 2, cam.h / 2); break;
      case 'zoom-out': cam.zoomAt(1 / 1.5, cam.w / 2, cam.h / 2); break;
      case 'place-start': {
        if (!state.sectors.includes(ui.sector)) { toast('Für diesen Sektor fehlt die Baulizenz.', 'warn'); break; }
        ui.panel = null;
        ui.selection = null;
        ui.view = 'sector';
        ui.placing = { x: 0, z: 0, valid: false, msg: '', set: false };
        refresh();
        break;
      }
      case 'place-cancel': ui.placing = null; refresh(); break;
      case 'place-confirm': {
        const p = ui.placing;
        if (!p?.set) break;
        const r = A.foundStation(state, ui.sector, p.x, p.z);
        if (r.ok && r.id) { ui.placing = null; ui.selection = { kind: 'station', id: r.id }; openPanel('station', r.id, 'modules'); }
        toast(r.msg, r.ok ? 'good' : 'warn');
        refresh();
        break;
      }
      case 'modal-modules': ui.modal = { type: 'modules', station: d.st!, cat: d.cat ?? 'production', at: d.at !== undefined ? Number(d.at) : undefined }; refresh(); break;
      case 'modules-cat': if (ui.modal?.type === 'modules') { ui.modal = { ...ui.modal, cat: d.cat! }; refresh(); } break;
      case 'queue': {
        const at = d.at !== undefined ? Number(d.at) : undefined;
        const r = A.queueModule(state, d.st!, d.def!, at);
        // Eine Einfügestelle wird mit einem Modul belegt, danach zurück zur Liste
        if (r.ok && ui.modal?.type === 'modules' && ui.modal.at !== undefined) ui.modal = null;
        if (r.ok) sfx.build();
        result(r);
        break;
      }
      case 'q-move': result(A.moveQueued(state, d.st!, Number(d.uid), Number(d.to))); break;
      case 'cancel-build': result(A.cancelBuild(state, d.st!)); break;
      case 'buy-bp': result(A.buyBlueprint(state, d.def!, d.vendor!)); break;
      case 'open-vendor': ui.modal = { type: 'vendor', sector: d.sector!, npc: d.npc }; ui.search.vendor = ''; refresh(); break;
      case 'vendor-pick': if (ui.modal?.type === 'vendor') { ui.modal = { ...ui.modal, vendor: d.id }; refresh(); } break;
      case 'goto-vendor': gotoVendor(d.id!); break;
      case 'owned-only': ui.ownedOnly = !ui.ownedOnly; refresh(); break;
      case 'search-clear': ui.search[d.scope!] = ''; refresh(); break;
      case 'open-blueprints': ui.modal = null; openPanel('blueprints', undefined, 'buy', !!ui.panel); break;
      case 'cancel-q': result(A.cancelQueued(state, d.st!, Number(d.uid))); break;
      case 'ask-demolish': ask('Modul abreißen?', 'Du erhältst 30 % der Baukosten als Materialerlös zurück. Lagerbestände über der neuen Grenze bleiben erhalten.', 'demolish', { st: d.st!, uid: d.uid! }, 'Abreißen', true); break;
      case 'ask-sell-ship': {
        const sh = state.ships.find((x) => x.id === d.id);
        if (sh) ask(`${sh.name} verkaufen?`, `Die Werft zahlt ${fmtCr(SHIP_MAP[sh.cls].price * 0.6)} (60 % des Neupreises). Ladung an Bord geht verloren.`, 'sell-ship', { id: sh.id }, 'Verkaufen', true);
        break;
      }
      case 'ask-newgame':
        if (ui.slotsOff) ask('Neues Spiel beginnen?', 'Dieser Browser erlaubt nur einen Spielstand. Dein jetziges Spiel wird dabei gelöscht. Sichere es vorher als Datei, wenn du es behalten möchtest.', 'newgame', {}, 'Neu beginnen', true);
        else { ui.modal = { type: 'slotNew', name: SL.nextName((ui.slots ?? []).map((q) => q.name)) }; refresh(); }
        break;
      case 'slots': ui.modal = { type: 'slots' }; refresh(); break;
      case 'slot-open': ui.modal = { type: 'slot', id: d.id! }; refresh(); break;
      case 'slot-play': void playSlot(d.id!); break;
      case 'slot-new': void newSlot((document.getElementById('slotName') as HTMLInputElement | null)?.value ?? ''); break;
      case 'slot-copy': void copySlot(); break;
      case 'slot-file': void slotToFile(d.id ?? ''); break;
      case 'slot-add': if (ui.modal?.type === 'slotFound') void addSlot(ui.modal.slot, !!d.play); break;
      case 'slot-ask-drop': {
        const q = ui.slots?.find((x) => x.id === d.id);
        if (q) ask(`„${q.name}“ löschen?`, `Tag ${q.info.day}, ${fmtCr(q.info.credits)}, Kapitel ${q.info.chapter}. Der Spielstand verschwindet von diesem Gerät. Eine Speicherdatei, die du davon gesichert hast, bleibt.`, 'slot-drop', { id: q.id }, 'Löschen', true);
        break;
      }
      case 'confirm': {
        const m = ui.modal;
        if (m?.type !== 'confirm') break;
        ui.modal = null;
        runConfirmed(m.action, m.args);
        break;
      }
      case 'modal-close': ui.modal = toZentrale(); refresh(); break;
      case 'reload-page': location.reload(); break;
      case 'buyship-modal': ui.modal = { type: 'buyShip', station: d.st || state.stations[0]?.id || '', role: (d.role as 'miner') ?? 'all', sel: d.cls }; refresh(); break;
      case 'dev-reveal': setDevRevealAll(!devRevealAll()); fitGalaxy(); toast(devRevealAll() ? 'Entwickleransicht: alle Sektoren aufgedeckt (nur Ansicht).' : 'Ansicht wie im Spielstand.', 'info'); refresh(); break;
      case 'akte': ui.modal = { type: 'akte' }; refresh(); break;
      case 'gate-repair': result(repairGate(state, d.sig!)); break;
      case 'gate-deliver': { const r = deliverGate(state, d.sig!); if (r.ok) sfx.success(); result(r); break; }
      case 'gate-buy': result(buyGateRest(state, d.sig!)); break;
      case 'outpost-deliver': { const r = deliverOutpost(state); if (r.ok) sfx.success(); result(r); break; }
      case 'outpost-buy': result(buyOutpostRest(state)); break;
      case 'heat-buy': result(A.buyHeatRepair(state, d.st!)); break;
      case 'gate-through': result(sendThrough(state, d.sc!, d.sig!)); break;
      case 'scout-buy': result(buyScout(state)); break;
      case 'scout-send': result(sendScout(state, d.sc!, d.sec!)); break;
      case 'scout-peil': {
        const sc = d.sc!, sec = d.sec!;
        runPeilung({ sector: sectorLabel(sec), region: regionOf(sec), depth: peilDepth(state), onDone: (r) => result(sendScout(state, sc, sec, r.bonus, r.salvage)), onCancel: () => refresh() });
        break;
      }
      case 'buyship-sel': if (ui.modal?.type === 'buyShip') { ui.modal = { ...ui.modal, sel: d.cls }; refresh(); } break;
      case 'buyship-role': if (ui.modal?.type === 'buyShip') { ui.modal = { ...ui.modal, role: d.role as 'miner' | 'trader' | 'fighter' | 'all', sel: undefined }; refresh(); } break;
      case 'buyship': { const r = A.buyShip(state, d.cls!, d.st!); if (r.ok) sfx.launch(); result(r); break; }
      case 'buy-price-off': {
        const st = stationById(state, d.st!);
        if (st?.trade[d.ware!]) { delete st.trade[d.ware!].price; delete st.trade[d.ware!].fill; }
        refresh();
        break;
      }
      case 'trade-toggle': {
        const st = stationById(state, d.st!);
        if (!st) break;
        const k = d.k as 'buy' | 'sell';
        const rule = st.trade[d.ware!] ?? defaultTradeRule(st, d.ware!);
        A.setTradeRule(state, st.id, d.ware!, { [k]: !rule[k] });
        refresh();
        break;
      }
      case 'miner-ware': result(A.setMinerWare(state, d.id!, d.ware ?? '')); break;
      case 'prio-move': {
        const st = stationById(state, d.st!);
        if (st?.deliveryPrio) {
          const l = [...st.deliveryPrio];
          const i = l.indexOf(d.id!), j = i + Number(d.d);
          if (i >= 0 && j >= 0 && j < l.length) { [l[i], l[j]] = [l[j], l[i]]; A.setDeliveryPrio(state, st.id, l); }
        }
        refresh();
        break;
      }
      case 'prio-remove': { const st = stationById(state, d.st!); if (st) result(A.setDeliveryPrio(state, st.id, (st.deliveryPrio ?? []).filter((x) => x !== d.id))); break; }
      case 'miner-rest': { const sh = state.ships.find((x) => x.id === d.id); if (sh) { sh.restAction = d.v as RestAction; sh.fullAction = undefined; } refresh(); break; }
      case 'trader-mode': {
        const s = state.ships.find((x) => x.id === d.id);
        if (!s) break;
        if (d.mode === 'route' && !s.route) {
          const home = stationById(state, s.home);
          s.route = home ? { from: { kind: 'station', id: home.id }, to: { kind: 'market', sector: home.sector }, ware: 'energycells' } : { from: { kind: 'market', sector: s.sector }, to: { kind: 'market', sector: s.sector }, ware: 'energycells' };
        }
        result(A.setTraderMode(state, s.id, d.mode as 'auto' | 'route', s.route ?? undefined));
        break;
      }
      case 'home-modal': ui.modal = { type: 'home', ship: d.id! }; refresh(); break;
      case 'set-home': ui.modal = null; result(A.setShipHome(state, d.id!, d.st!)); break;
      case 'rename-modal': ui.modal = { type: 'rename', station: d.st! }; refresh(); setTimeout(() => (document.getElementById('renameInput') as HTMLInputElement | null)?.focus(), 50); break;
      case 'rename-save': {
        const v = (document.getElementById('renameInput') as HTMLInputElement | null)?.value ?? '';
        ui.modal = null;
        result(A.renameStation(state, d.st!, v));
        break;
      }
      case 'accept': result(acceptContract(state, Number(d.id))); break;
      case 'order-accept': result(acceptShipOrder(state, Number(d.id), d.st!)); break;
      case 'yard-build': result(queueShipBuild(state, d.st!, d.cls!)); break;
      case 'yard-cancel': result(cancelShipBuild(state, d.st!, Number(d.uid))); break;
      case 'courier-modal': ui.modal = { type: 'courier', contract: Number(d.id) }; refresh(); break;
      case 'courier-ship-modal': ui.modal = { type: 'courierShip', contract: Number(d.id) }; refresh(); break;
      case 'cs-src': if (ui.modal?.type === 'courierShip') { ui.modal = { ...ui.modal, source: d.k }; refresh(); } break;
      case 'cs-ship': if (ui.modal?.type === 'courierShip') { ui.modal = { ...ui.modal, ship: d.id }; refresh(); } break;
      case 'cs-accept': ui.modal = null; result(acceptContract(state, Number(d.id))); break;
      case 'cs-go': {
        const m = ui.modal;
        if (m?.type !== 'courierShip') break;
        const c = state.contracts.find((x) => x.id === m.contract);
        if (!c) break;
        const ship = deliveryShips(state, c).find((s) => s.id === m.ship) ?? deliveryShips(state, c)[0];
        if (!ship) { toast('Kein passender Transporter.', 'warn'); break; }
        const srcs = deliverySources(state, c, ship);
        const src = srcs.find((x) => x.id === m.source) ?? srcs[0];
        const r = A.courierOrder(state, ship.id, c.id, src?.endpoint);
        if (r.ok) ui.modal = null;
        result(r);
        break;
      }
      case 'courier': ui.modal = null; result(A.courierDeliver(state, Number(d.c), d.st!)); break;
      case 'courier-station': if (ui.modal?.type === 'courier') { ui.modal = { ...ui.modal, station: d.st ?? '' }; refresh(); } break;
      case 'deliver-ship': { const r = deliverWithShip(state, Number(d.c), d.st!, d.ship!); if (r.ok) ui.modal = null; result(r); break; }
      case 'claim': result(claimMission(state)); break;
      case 'license': {
        const r = A.buyLicense(state, d.id!);
        result(r);
        if (r.ok) gotoSector(d.id!);
        break;
      }
      case 'market-sector': ui.marketSector = d.id!; refresh(); break;
      case 'market-group': ui.marketGroup = d.g!; refresh(); break;
      case 'export': save(); ui.modal = { type: 'export', text: JSON.stringify(collect(localStorage, fullLabel())) }; refresh(); break;
      case 'backups':
        ui.modal = { type: 'backups', note: ui.modal?.type === 'backups' ? ui.modal.note : undefined };
        refresh();
        void listBackups().then((list) => { if (ui.modal?.type === 'backups') { ui.modal = { ...ui.modal, list }; refresh(); } });
        break;
      case 'backup-now':
        save();
        void saveBackup(collect(localStorage, 'Von Hand · ' + fullLabel())).then((ok) => listBackups().then((list) => { if (ui.modal?.type === 'backups') { ui.modal = { type: 'backups', list, note: ok ? 'Gesichert.' : 'Sichern auf diesem Gerät nicht möglich.' }; refresh(); } }));
        break;
      case 'backup-pick': if (ui.modal?.type === 'backups') { ui.modal = { ...ui.modal, confirm: Number(d.id) }; refresh(); } break;
      case 'backup-restore': void restoreBackup(Number(d.id)); break;
      case 'feedback':
        save();
        openFeedback({ context: feedbackContext(), canvas, summary: backupLabel(state), save: () => JSON.stringify(collect(localStorage, backupLabel(state))) });
        break;
      case 'intro-toggle': setIntroEnabled(!introEnabled()); refresh(); break;
      case 'fullscreen-toggle': toggleFullscreen(); break;
      case 'lit-toggle': setLitEnabled(!litEnabled()); refresh(); break;
      case 'intro-play':
        document.body.classList.add('intro-on');
        runIntro(() => document.body.classList.remove('intro-on'), true);
        // die Berührung, die das Intro öffnet, startet es auch gleich
        setTimeout(() => document.getElementById('intro')?.click(), 50);
        break;
      case 'app-install': void installApp().then((ok) => { if (ok) toast('X4 Sektorbau ist jetzt als App installiert.', 'good'); refresh(); }); break;
      case 'copy-export': {
        const t = document.getElementById('exportText') as HTMLTextAreaElement | null;
        const status = document.getElementById('copyStatus');
        if (!t) break;
        navigator.clipboard?.writeText(t.value).then(() => { if (status) status.textContent = 'In die Zwischenablage kopiert.'; }).catch(() => { t.select(); if (status) status.textContent = 'Text markiert – jetzt kopieren.'; });
        if (!navigator.clipboard) { t.select(); if (status) status.textContent = 'Text markiert – jetzt kopieren.'; }
        break;
      }
      case 'import-modal': ui.modal = { type: 'import' }; refresh(); break;
      case 'import-do':
        void slotFromText((document.getElementById('importText') as HTMLTextAreaElement | null)?.value ?? '', (error) => { ui.modal = { type: 'import', error }; refresh(); });
        break;
    }
  }

  function ask(title: string, text: string, action: string, args: Record<string, string>, label: string, danger = false): void {
    ui.modal = { type: 'confirm', title, text, action, args, label, danger };
    refresh();
  }

  function runConfirmed(action: string, args: Record<string, string>): void {
    switch (action) {
      case 'demolish': result(A.demolishModule(state, args.st, Number(args.uid))); break;
      case 'sell-ship': {
        const r = A.sellShip(state, args.id);
        if (r.ok) { ui.panel = ui.panel?.back ?? null; if (ui.selection?.id === args.id) ui.selection = null; }
        result(r);
        break;
      }
      case 'start-game': {
        // Startfreigabe: kurzer Lichtblitz mit Schriftzug, darunter beginnt das Spiel
        const fx = document.createElement('div');
        fx.className = 'launch-fx';
        fx.innerHTML = `<b><small>Familie Zhin</small>${d.kind === 'trading' ? 'Handelslizenz erteilt' : 'Schürflizenz erteilt'}</b>`;
        document.body.appendChild(fx);
        setTimeout(() => fx.remove(), 1700);
        sfx.launch();
        clearLocal();
        ui.fresh = false;
        ui.restoreHint = null;
        if (!ui.slot) { const names = (ui.slots ?? []).map((q) => q.name); ui.slot = { id: SL.newId(), name: SL.nextName(names), created: Date.now() }; }
        SL.writeIdent(localStorage, ui.slot);
        lastPark = 0;
        state = newGame(undefined, d.kind === 'trading' ? 'trading' : 'mining');
        { const e = readPrologEnd(); if (e) { state.prolog = e.facts; setPrologEnd(null); } }
        ui.panel = null;
        ui.selection = null;
        ui.sector = 'zhin';
        ui.view = 'sector';
        ui.modal = null;
        fitSector();
        save();
        refresh();
        break;
      }
      case 'slot-drop': void SL.dropSlot(args.id).then((ok) => { ui.slotNote = ok ? 'Spielstand gelöscht.' : 'Löschen hat nicht geklappt.'; return loadSlots(); }); refresh(); break;
      // nur wo der Browser keine Liste von Spielständen erlaubt
      case 'newgame': {
        clearLocal();
        ui.fresh = true;
        state = newGame(undefined, 'mining');
        ui.panel = null;
        ui.selection = null;
        ui.sector = 'zhin';
        ui.view = 'sector';
        ui.modal = { type: 'welcome', step: welcomeFirstStep() };
        fitSector();
        refresh();
        break;
      }
    }

  };
  const label = UNDO_LABEL[a];
  if (label) withUndo(state, () => ui.plan, label, run);
  else run();
}

function parseEp(v: string): TradeEndpoint | null {
  const [kind, id, npc] = v.split(':');
  if (kind === 'station' && stationById(state, id)) return { kind: 'station', id };
  if (kind === 'market' && SECTOR_MAP[id]) return npc && NPC_MAP[npc] ? { kind: 'market', sector: id, market: npc } : { kind: 'market', sector: id };
  return null;
}

// ---------- Planer und Fließdiagramm ----------

/** Station, die gerade im Planer bearbeitet wird (sonst Entwurf) */
function planStation() {
  return ui.planSource !== 'draft' ? stationById(state, ui.planSource) ?? null : null;
}

/** Neue Fabrik vor dem ersten geplanten Verbraucher ihrer Ware einsortieren */
function smartInsert(st: NonNullable<ReturnType<typeof planStation>>, ware: string): number | undefined {
  const i = st.queue.findIndex((q) => { const w = MODULE_MAP[q.def]?.ware; return !!w && WARES[w].inputs.some((x) => x.ware === ware); });
  return i >= 0 ? i : undefined;
}

/** + / − an einem Modul: in der Station als Bauposition, im Entwurf als Vorgabe */
function changeModules(ware: string, delta: number): void {
  const st = planStation();
  if (st) {
    if (delta > 0) {
      let ok = 0, msg = '';
      for (let i = 0; i < delta; i++) { const r = A.queueModule(state, st.id, 'prod_' + ware, smartInsert(st, ware)); if (r.ok) ok++; else msg = r.msg; }
      if (!ok) toast(msg, 'warn');
    } else {
      for (let i = 0; i < -delta; i++) { const r = A.unqueueLast(state, st.id, 'prod_' + ware); if (!r.ok) { toast(r.msg, 'warn'); break; } }
    }
    refresh();
    return;
  }
  const t = ui.plan.targets.find((x) => x.ware === ware);
  if (t) {
    t.modules += delta;
    if (t.modules <= 0) ui.plan.targets = ui.plan.targets.filter((x) => x !== t);
  } else {
    const n = computePlan(ui.plan).nodes[ware];
    if (delta < 0 && (!n || n.modules <= 0)) return;
    ui.plan.extra[ware] = (ui.plan.extra[ware] ?? 0) + delta;
    if (!ui.plan.extra[ware]) delete ui.plan.extra[ware];
  }
  planChanged();
}

let editorLayout: Record<string, { x: number; y: number }> | null = null;
let needFit = false;

function openEditor(): void {
  ui.modal = { type: 'planDiagram' };
  needFit = true;
  refresh();
}

function currentPositions() {
  const { settings } = activePlan(state, ui);
  const r = computePlan(settings);
  return nodePositions(r, { ...(settings.layout ?? {}), ...(editorLayout ?? {}) });
}

function fitEditor(): void {
  const svg = document.querySelector<SVGSVGElement>('svg.dg-editor');
  if (!svg) return;
  ui.dg = fitView(svg, diagramBounds(currentPositions()));
  refresh();
}

export function editorLayoutOverride() {
  return editorLayout ?? undefined;
}

function initEditor(): void {
  initDiagramEditor({
    view: () => ui.dg,
    setView: (v) => { ui.dg = v; },
    nodePos: (w) => currentPositions().get(w) ?? null,
    moveNode: (w, x, y, done) => {
      editorLayout = { ...(editorLayout ?? {}), [w]: { x: Math.round(x), y: Math.round(y) } };
      if (done) {
        const st = planStation();
        const moved = editorLayout;
        withUndo(state, () => ui.plan, 'Kästchen verschieben', () => {
          if (st) st.layout = { ...(st.layout ?? {}), ...moved };
          else { ui.plan.layout = { ...(ui.plan.layout ?? {}), ...moved }; savePlan(); }
        });
        editorLayout = null;
      }
      const modal = document.getElementById('modal');
      if (modal) morph(modal, diagramEditor(state, ui, editorLayout ?? undefined));
    },
    // Antippen: direkte Nachbarn → nochmal: ganze Kette → nochmal: aus
    tapNode: (w) => {
      if (ui.planFocus !== w) { ui.planFocus = w; ui.planChain = false; }
      else if (!ui.planChain) ui.planChain = true;
      else { ui.planFocus = ''; ui.planChain = false; }
      refresh();
    },
  });
}

function planChanged(): void {
  savePlan();
  refresh();
}

function onChange(e: Event): void {
  const el = e.target as HTMLSelectElement;
  const field = el.dataset?.change;
  if (!field) return;
  if (field === 'auto-buy-build') {
    const st = stationById(state, el.dataset.st ?? '');
    if (st) st.autoBuyBuild = (el as unknown as HTMLInputElement).checked;
    refresh();
    return;
  }
  if (field === 'lo-name') {
    editLoadout(Number(el.dataset.i), { name: (el as unknown as HTMLInputElement).value });
    refresh();
    return;
  }
  if (field === 'own-only') {
    const st = stationById(state, el.dataset.st ?? '');
    if (st) {
      st.ownOnly = (el as unknown as HTMLInputElement).checked;
      toast(st.ownOnly ? `${st.name}: Händler kaufen nur noch bei eigenen Stationen ein.` : `${st.name}: Händler kaufen wieder auch am Markt ein.`, 'good');
      refresh();
    }
    return;
  }
  if (field === 'prio-npc') {
    const st = stationById(state, el.dataset.st ?? '');
    if (st) {
      st.prioBeforeNpc = (el as unknown as HTMLInputElement).checked;
      toast(st.prioBeforeNpc ? `${st.name}: NPC-Händler kaufen erst, wenn die Lieferreihenfolge versorgt ist.` : `${st.name}: NPC-Händler kaufen wieder frei.`, 'good');
    }
    refresh();
    return;
  }
  if (field === 'prio-add') {
    const st = stationById(state, el.dataset.st ?? '');
    if (st && el.value) result(A.setDeliveryPrio(state, st.id, [...(st.deliveryPrio ?? []), el.value]));
    return;
  }
  if (field === 'search') {
    ui.search[el.dataset.scope ?? ''] = (el as unknown as HTMLInputElement).value;
    refresh();
    return;
  }
  if (field === 'slot-file') {
    const inp = el as unknown as HTMLInputElement, f = inp.files?.[0];
    if (f) void f.text().then((txt) => slotFromText(txt, (msg) => toast(msg, 'warn'))).catch(() => toast('Die Datei ließ sich nicht lesen.', 'warn'));
    // dieselbe Datei soll sich gleich noch einmal wählen lassen
    inp.value = '';
    return;
  }
  if (field === 'slot-name') { void nameSlot(el.dataset.id ?? '', el.value); return; }
  if (field === 'sell-amount' && ui.modal?.type === 'sell') {
    ui.modal = { ...ui.modal, amount: Math.floor(Number(el.value)) };
    refresh();
    return;
  }
  if (field === 'trade-amount' && ui.modal?.type === 'trade') {
    ui.modal = { ...ui.modal, amount: Math.floor(Number(el.value)) };
    refresh();
    return;
  }
  if (field === 'trade-margin' && ui.modal?.type === 'trade') {
    ui.modal = { ...ui.modal, minPct: Math.round(Number(el.value)) };
    refresh();
    return;
  }
  if (field === 'buy-amount' && ui.modal?.type === 'buy') {
    ui.modal = { ...ui.modal, amount: Math.floor(Number(el.value)) };
    refresh();
    return;
  }
  if ((field === 'sell-order-price' || field === 'sell-order-keep') && ui.modal?.type === 'sell') {
    ui.modal = field === 'sell-order-price' ? { ...ui.modal, price: Number(el.value) } : { ...ui.modal, keep: Number(el.value) / 100 };
    refresh();
    return;
  }
  if (field === 'sell-ware' && ui.modal?.type === 'sell') {
    const mode = ui.modal.mode;
    ui.modal = { ...defaultSellModal(state, ui.modal.station, el.value), mode };
    refresh();
    return;
  }
  if ((field === 'buy-order-price' || field === 'buy-order-fill') && ui.modal?.type === 'buy') {
    ui.modal = field === 'buy-order-price' ? { ...ui.modal, price: Number(el.value) } : { ...ui.modal, fill: Number(el.value) / 100 };
    refresh();
    return;
  }
  if (field === 'buy-ware' && ui.modal?.type === 'buy') {
    const mode = ui.modal.mode;
    ui.modal = { ...defaultBuyModal(state, ui.modal.station, el.value), mode };
    refresh();
    return;
  }
  if (field === 'buy-repeat' && ui.modal?.type === 'buy') {
    ui.modal = { ...ui.modal, repeat: (el as unknown as HTMLInputElement).checked };
    refresh();
    return;
  }
  if (field === 'sell-repeat' && ui.modal?.type === 'sell') {
    ui.modal = { ...ui.modal, repeat: (el as unknown as HTMLInputElement).checked };
    refresh();
    return;
  }
  if (field === 'enemy-tune') {
    const key = el.dataset.key === 'shield' ? 'shield' : 'hull';
    setEnemyTune({ [key]: tuneFromSlider(Number(el.value)) });
    refresh();
    return;
  }
  if (field === 'hud-scale') {
    // erst beim Loslassen anwenden: sonst wandert der Regler unter dem Finger mit der Oberfläche mit
    const v = Number(el.value) / 100;
    if (e.type === 'change') { setHudScale(v); refresh(); }
    else { const out = el.closest('.row')?.querySelector('.hud-val'); if (out) out.textContent = `${Math.round(v * 100)} %`; }
    return;
  }
  if (field === 'label-density') {
    ui.labelDensity = Math.max(0, Math.min(100, Number(el.value)));
    saveLabelDensity(ui.labelDensity);
    refresh();
    return;
  }
  if ((field === 'build-move-in' || field === 'build-move-out') && ui.modal?.type === 'buildMove') {
    const v = Number(el.value);
    ui.modal = field === 'build-move-in' ? { ...ui.modal, toBuild: v } : { ...ui.modal, toStation: v };
    refresh();
    return;
  }
  if (field === 'buy-price') {
    // Eine Kauforder schaltet den Kauf der Ware ein
    A.setTradeRule(state, el.dataset.st!, el.dataset.ware!, { buy: true, price: Number(el.value) });
    refresh();
    return;
  }
  if (field === 'storage-share' || field === 'storage-reserve' || field === 'sell-reserve') {
    const v = Number(el.value);
    if (field === 'storage-share') A.setStorageShare(state, el.dataset.st!, el.dataset.ware!, v / 100);
    else A.setReserve(state, el.dataset.st!, el.dataset.ware!, v);
    refresh();
    return;
  }
  if (field === 'plan-source') {
    ui.planSource = el.value;
    ui.planFocus = '';
    refresh();
    return;
  }
  if (field === 'plan-sun') {
    ui.plan.sunlight = Number(el.value) || 100;
    planChanged();
    return;
  }
  if (field === 'buy-home') {
    if (ui.modal?.type === 'buyShip') ui.modal = { ...ui.modal, station: el.value };
    refresh();
    return;
  }
  const s = state.ships.find((x) => x.id === el.dataset.id);
  if (!s) return;
  if (field === 'so-sector' || field === 'so-ware' || field === 'so-to') {
    const o = s.sectorOrder;
    const sec = field === 'so-sector' ? el.value : o?.sector ?? s.sector;
    let ware = field === 'so-ware' ? el.value : o?.ware ?? '';
    // Miner: im neuen Sektor den ersten passenden Rohstoff nehmen, wenn der bisherige dort fehlt
    if (SHIP_MAP[s.cls].role === 'miner' && !SECTOR_MAP[sec].fields.some((f) => f.ware === ware)) ware = SECTOR_MAP[sec].fields.find((f) => WARES[f.ware].storage === SHIP_MAP[s.cls].storage)?.ware ?? '';
    if (!ware) ware = 'energycells';
    const to = field === 'so-to' ? el.value : field === 'so-sector' ? '' : o?.to;
    result(A.setSectorOrder(state, s.id, { sector: sec, ware, to }));
    return;
  }
  const home = stationById(state, s.home);
  const route = s.route ?? { from: (home ? { kind: 'station', id: home.id } : { kind: 'market', sector: s.sector }) as TradeEndpoint, to: { kind: 'market', sector: home?.sector ?? s.sector } as TradeEndpoint, ware: 'energycells' };
  if (field === 'route-from') { const ep = parseEp(el.value); if (ep) route.from = ep; }
  if (field === 'route-to') { const ep = parseEp(el.value); if (ep) route.to = ep; }
  if (field === 'route-ware') route.ware = el.value;
  // Geänderte Route: Stammkunden-Bonus beginnt neu
  if (field === 'route-from' || field === 'route-to' || field === 'route-ware') { delete route.streak; if (field === 'route-to') delete route.alt; }
  result(A.setTraderMode(state, s.id, 'route', route));
}

// ---------- Gekürzte Texte ----------
/** Ist der Text dieses Elements sichtbar gekürzt (Auslassungspunkte oder Zeilenbegrenzung)? */
function isClipped(el: HTMLElement): boolean {
  if (!el.textContent?.trim() || el.closest('canvas, svg, .unclamp')) return false;
  const cs = getComputedStyle(el);
  if (cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) return true;
  const clamp = cs.getPropertyValue('-webkit-line-clamp');
  return !!clamp && clamp !== 'none' && el.scrollHeight > el.clientHeight + 2;
}
/** Nächstes gekürztes Element vom angetippten Punkt aufwärts (wenige Ebenen) */
function clippedFrom(t: EventTarget | null): HTMLElement | null {
  let el = t instanceof HTMLElement ? t : null;
  for (let i = 0; el && i < 4; i++, el = el.parentElement) if (isClipped(el)) return el;
  return null;
}
function initFullText(): void {
  let timer = 0;
  let bubble: HTMLElement | null = null;
  let suppress = false;
  const hide = () => { clearTimeout(timer); bubble?.remove(); bubble = null; };
  // Antippen: gekürzten Text aufklappen – nur wo das Antippen sonst nichts auslöst
  document.addEventListener('click', (e) => {
    if (suppress) { suppress = false; e.preventDefault(); e.stopPropagation(); return; }
    const el = clippedFrom(e.target);
    if (!el || el.closest('[data-act], button, a, select, input, label')) return;
    el.classList.add('unclamp');
    e.stopPropagation();
  }, true);
  // Lange drücken: ganzen Text in einer Blase zeigen (auch auf Knöpfen und antippbaren Zeilen)
  document.addEventListener('pointerdown', (e) => {
    hide();
    suppress = false;
    const el = clippedFrom(e.target);
    if (!el) return;
    const y = e.clientY;
    timer = window.setTimeout(() => {
      bubble = document.createElement('div');
      bubble.className = 'full-text';
      bubble.textContent = (el.innerText || el.textContent || '').trim();
      document.body.appendChild(bubble);
      const h = bubble.getBoundingClientRect().height;
      bubble.style.top = `${Math.max(12, y - h - 24 > 12 ? y - h - 24 : y + 24)}px`;
      suppress = true;
    }, 450);
  }, true);
  for (const ev of ['pointerup', 'pointercancel', 'scroll']) document.addEventListener(ev, () => { clearTimeout(timer); if (bubble) setTimeout(hide, ev === 'pointerup' ? 1600 : 0); }, true);
  document.addEventListener('pointermove', (e) => { if (!bubble && Math.abs(e.movementY) + Math.abs(e.movementX) > 6) clearTimeout(timer); }, true);
}
initFullText();
