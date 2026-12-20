// HTML-Bausteine aller Bildschirme. Aktionen laufen über data-act (siehe app.ts).
import { HUD_MAX, HUD_MIN, hudScale, hudSetting } from './hudScale';
import { wareIcon, wareMark } from './wareIcons';
import { drawFighterVector } from '../minigames/shooterData';
import { installState } from './install';
import { introAvailable, introEnabled } from './intro';
import { fullscreenSupported, isFullscreen, isStandalone } from './fullscreen';
import { litEnabled } from '../render/litBake';
import { camSettings } from '../minigames/camSettings';
import { hasScene as hasStoryScene, sceneList as storySceneList } from './scene';
import { tunePanel } from '../minigames/tunePanel';
import { lageBody, zentraleHtml } from './zentrale';
import { simGameHtml, simGear, simHomeHtml } from './simView';
import { FRAME_STYLES, MENU_STYLES, frameStyle, menuStyle } from './hudStyle';
import { loadoutView } from './loadoutView';
import { FIGHTER_NAME, classSpriteUrl, moduleSpriteUrl, fighterKind, shipArt, spriteName, spriteUrl, type FighterKind, type ShipArt } from '../render/shipArt';
import { artPic, artStyle, CAREER, PANEL_HERO } from './menuArt';
import { modState } from '../minigames/mods';
import { controlMode, lenkSetup, enemyBars, ENEMY_BAR_STEPS, sizeScale } from '../minigames/loadout';

let vectorUrl = '';
/** Die Neon-Zeichnung des Jägers als Bild (für den Vergleich) */
function fighterVectorUrl(): string {
  if (vectorUrl) return vectorUrl;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.translate(256, 256);
  g.scale(14, 14);
  drawFighterVector(g);
  vectorUrl = c.toDataURL('image/png');
  return vectorUrl;
}
import { sectorFlows } from '../engine/flows';
import { H } from '../engine/history';
import { bigChart, sparkline, type ChartSpec } from './charts';
import { tw } from './tween';
import { BG_IMAGES, bgImageInfo, sectorImageId } from '../render/bgImages';
import { devRevealAll, tintOf } from '../render/galaxyView';
import { FRONTIER, FRONTIER_MAP, REGIONS, type RegionId } from '../data/frontier';
import { frontierImage } from './reveal';
import { BOARD_REP_CAP, boardFor, boardRepLeft, incidentText } from '../engine/incidents';
import { SCOUT_PRICE, gateBuyCost, gateState, gateSupply, outpostBuyCost, outpostState, outpostSupply, scoutPath, scouts } from '../engine/explore';
import { COOLANT_PER_MODULE, MANTLE_COVERS, baseSun, coolingNeed, phenomenonShort, phenomenonText, stormClock } from '../engine/phenomena';
import { productionKind } from '../render/stationLayout';
import { MODULES, MODULE_MAP, PLOT_COST } from '../data/modules';
import { FACTIONS, NPC_MAP, SECTORS, SECTOR_MAP, marketInfo, sector } from '../data/sectors';
import { SHIP_CLASSES, SHIP_MAP } from '../data/ships';
import { GROUP_LABEL, STORAGE_LABEL, WARES, WARE_IDS, inputsPerHour, outputPerHour } from '../data/wares';
import { bestRepFor, bestStorage, blueprintState, heatRepairCost, stationCost, vendorOffer } from '../engine/actions';
import { RACE_LABEL, raceOf, vendorPlace, vendorsAt, vendorsFor } from '../data/vendors';
import { byName, matches, searchBox } from './search';
import { allAlerts, productionUtil, shortestRunway, stationAlerts, stationOutputValue, storageUse } from '../engine/analysis';
import { BUILD_STORAGE_COST, buildDemand, buildMoveLimits, buildProgress, consumesWare, hasDockFor, marketSupply, marketPrice, storageShare, stationRates, stationWares, storageCap, tradeRule, wareLimit } from '../engine/economy';
import { npcSource } from '../engine/npc';
import { FIELD_REGEN, expectedCargo, fieldCap, fieldLevel, restMode, routeMargin, shipEta } from '../engine/fleet';
import { combatOrderText } from '../engine/combat';
import { DEFEND_R, DETER, DETER_ON, hostileState, hostileText, hostilesIn, sectorSecurity } from '../engine/hostiles';
import { ARTY_R, CARRIER_WING_MAX, FIGHT_R, WING_CLS, artilleryAt, fightersAt, flagshipIn, hostileHp, hullOf, powerOf, wingOf, wrecksOf } from '../engine/battle';
import { TOW_SPEED, tugFor } from '../engine/tow';
import { shipColor, shipIcon } from './shipyardView';
import { endpointName, fieldById, incoming, knownSectors, marketKey, reserveFor, sellableStock, stationById, wanted } from '../engine/logistics';
import { netWorth } from '../engine/stats';
import { currentMission, missionComplete, storyOf } from '../engine/story';
import { deliveryOptions } from '../engine/delivery';
import { SHIP_BUILD_TIME, hasYard, materialValue, missingFor, yardSizes, yardStations } from '../engine/yard';
import type { Contract, FactionId, FieldDef, GameState, ModuleDef, RestAction, RestCase, Ship, Station, TradeEndpoint } from '../engine/types';
import { esc } from './dom';
import { helpBtn, helpList, helpModalParts } from './help';
import { canUndo, undoLabel } from './undo';
import { fmtAmount, fmtClock, fmtCr, fmtDur, fmtInt, fmtNum, pct } from './format';
import { icon } from './icons';
import { soundEnabled } from './sound';
import { BUSES, BUS_LABEL, settings as audioSettings } from '../audio/engine';
import { moodName } from '../audio/ambience';
import { SOUND_DEMO } from '../audio/sounds';
import { buildModal, diagramEditor, pickerModal, plannerPanel } from './plannerView';
import { sellModalHtml } from './sellView';
import { buyModalHtml } from './buyView';
import { shipyardModal } from './shipyardView';
import { holdSellModalHtml, tradeModalHtml, wareBuyers } from './tradeView';
import { deliverySources, deliveryModalHtml } from './deliveryView';
import { isDelivery } from '../engine/contracts';
import { FIELD_STEPS, fieldFloor, fieldRegenFactor, fieldUp, nextStepCheck } from '../engine/fieldUp';
import { hasMineRight, mineRightBlock, rightTerms, type MineRightKind } from '../engine/mineRights';
import { QUADRANT_NAME, SAT_COST, intelAge, knows, quadrantCovered, seenPrice, seenRoom, seenStock } from '../engine/intel';
import { RANK_RANGE, activeOpportunity, pilotRank, rankStars, relationBonus, tripsToNextRank } from '../engine/trading';
import { computePlan, producible } from '../engine/planner';
import { SPEEDS, type Modal, type Panel, type UIState } from './uistate';
import { ledgerBody, newsBody, unreadNews } from './newsView';

// ---------- Hilfen ----------

const act = (a: string, data: Record<string, string | number> = {}) =>
  `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');

/** In eingebetteten Vorschauen (iframe) sind Downloads meist gesperrt – dann nur Text kopieren */
function canDownload(): boolean {
  try { return window.self === window.top; } catch { return false; }
}

/** Symbol für Module ohne Produkt */
function moduleIcon(kind: string): string {
  return kind === 'storage' ? 'storage' : kind === 'core' || kind === 'habitat' || kind === 'cooling' ? 'station' : kind === 'shipyard' ? 'yard' : 'dock';
}

function wareTile(id: string): string {
  const w = WARES[id];
  return `<span class="ware-tile" style="--c:${w.color}" title="${esc(w.name)}">${wareIcon(id, 24)}</span>`;
}

function bar(frac: number, cls = ''): string {
  return `<div class="bar ${cls}"><i style="width:${Math.max(0, Math.min(100, frac * 100)).toFixed(1)}%"></i></div>`;
}

function stationName(state: GameState, id: string): string {
  return id ? stationById(state, id)?.name ?? '—' : 'frei';
}

function epName(state: GameState, ep: TradeEndpoint): string {
  return endpointName(state, ep);
}

/** Stand der Marktdaten: „live“, „vor 25 min“ oder „unbekannt“ (nur neue Spiele) */
function intelTag(state: GameState, key: string): string {
  if (!state.start) return '';
  const age = intelAge(state, key);
  if (age == null) return '<span class="small warn-text">unbekannt</span>';
  return age < 60 ? '<span class="small pos">live</span>' : `<span class="small muted">Stand vor ${fmtDur(age)}</span>`;
}

/** Hinweis für unbekannte Stationen: Schiff hinschicken oder Satellit */
function unknownBox(key: string): string {
  return `<div class="box empty">Noch nicht erfasst. Schick ein Schiff hin (es erfasst Stationen im Vorbeiflug) oder setz im Sektor einen Satelliten aus.
    <div class="card-actions" style="margin-top:8px"><button class="btn small" ${act('explore-modal', { k: key })}>${icon('trader', 16)}Schiff hinschicken</button></div></div>`;
}

// ---------- HUD ----------

export function hudHtml(state: GameState, ui: UIState, creditFlash: string, shownCredits = state.credits): string {
  const alerts = allAlerts(state);
  const sec = SECTOR_MAP[ui.sector];
  const speedLabel = `×${state.speed}`;
  const inGalaxy = ui.view === 'galaxy';
  const unread = unreadNews(state);
  const newsBtn = `<button class="hud-icon news-btn" ${act('open-news')} aria-label="Nachrichten${unread ? ` – ${unread} neu` : ''}">${icon('chat', 20)}${unread ? `<b class="badge num">${unread > 99 ? '99+' : unread}</b>` : ''}</button>`;
  const phen = inGalaxy ? '' : phenomenonShort(sec.id, state.time);
  const thumb = inGalaxy ? '' : BG_IMAGES.find((b) => b.id === sectorImageId(sec.id))?.url;
  const known = SECTORS.filter((x) => !FRONTIER_MAP[x.id]).length + (state.frontier?.discovered.length ?? 0);
  const ms = menuStyle();
  const menuBtn = ms.url
    ? `<button class="hud-menu-img" ${act('nav', { tab: 'more' })} aria-label="Menü und Einstellungen" style="aspect-ratio:${ms.ratio}"><img src="${ms.url}" alt=""></button>`
    : `<button class="hud-icon menu-btn" ${act('nav', { tab: 'more' })} aria-label="Menü und Einstellungen">${icon('gear', 19)}</button>`;
  // gebündelte Leiste (Sektor, Sektorinfo, Credits, Tempo, Warnungen) · Werkzeuge (Bauen, Zoom)
  return `
  <div class="hud-bar">
    <button class="hb-sector" ${act('galaxy')} aria-label="${inGalaxy ? 'Zurück zum Sektor' : 'Sektorenkarte öffnen'}">
      <i class="hb-thumb" style="--tint:${inGalaxy ? '#3fe0c5' : tintOf(sec.id)}${thumb ? `;background-image:url(${thumb})` : ''}">${inGalaxy ? icon('galaxy', 16) : ''}</i>
      <span class="hb-text"><b>${esc(inGalaxy ? 'Sektorenkarte' : sec.name)}</b><small>${inGalaxy ? `${known} Sektoren bekannt` : fmtClock(state.time)}</small></span>
    </button>
    ${inGalaxy ? '' : `<button class="hb-info ${ui.selection?.kind === 'sector' ? 'on' : ''}" ${act('sector-info')} aria-label="Sektorinfo: Lizenz, Satelliten, Erkundung">${icon('info', 16)}<span>Sektorinfo</span></button>`}
    <button class="chip credits ${creditFlash}" ${act('open-ledger')} aria-label="Credits – Kontobuch öffnen">${icon('market', 15)}<b class="num">${fmtCr(shownCredits)}</b></button>
    <div class="chip time ${ui.paused ? 'paused' : ''}">
      <button ${act('pause')} aria-label="${ui.paused ? 'Fortsetzen' : 'Pausieren'}">${icon(ui.paused ? 'play' : 'pause', 15)}</button>
      <button class="speed" ${act('speed')} aria-label="Spieltempo">${speedLabel}</button>
    </div>
    <button class="chip alert ${alerts.length ? 'on' : ''}" ${act('alerts')} aria-label="Engpässe">${icon('warn', 16)}<b class="num">${alerts.length}</b></button>
  </div>
  ${inGalaxy ? `<div class="tool-row"><button class="btn outline-teal" ${act('galaxy')}>${icon('back', 16)}Zum Sektor</button><button class="btn menu-btn" ${act('akte')} aria-label="Forschungsakte">${icon('star', 17)}</button><button class="btn dev-reveal ${devRevealAll() ? 'on' : ''}" ${act('dev-reveal')} aria-pressed="${devRevealAll()}" title="Entwicklerwerkzeug: nur die Ansicht">${devRevealAll() ? 'Alles' : 'Spiel'}</button><span class="hud-icons">${newsBtn}${menuBtn}</span></div>` : `<div class="tool-row">
    <span class="hud-icons">${newsBtn}${menuBtn}</span>
    ${phen ? `<button class="phen-pill" ${act('sector-info')} aria-label="Eigenheit des Sektors – Sektorinfo öffnen">${icon(sec.id === 'f-glut1' || sec.id === 'f-schmiede' ? 'sun' : sec.id === 'ravine' ? 'warn' : 'target', 15)}${phen.includes(' · ') ? `<span class="pl">${esc(phen.split(' · ')[0])} · </span>${esc(phen.split(' · ').slice(1).join(' · '))}` : esc(phen)}</button>` : ''}
    <button class="layer-btn ${ui.layerMenu ? 'open' : ''} ${ui.routes || ui.flows ? 'on' : ''}" ${act('layer-menu')} aria-expanded="${ui.layerMenu}" aria-label="Kartenebenen: Handelsrouten und Warenflüsse">${icon('routes', 17)}</button>
    <div class="zoom"><button data-zoom="in" aria-label="Hineinzoomen (halten für stufenlos)">${icon('plus', 16)}</button><div class="zoom-track" data-zoom="track" role="slider" aria-label="Zoom stufenlos"><i class="zoom-knob" style="top:${((1 - (ui.zoomFrac ?? 0.5)) * 100).toFixed(1)}%"></i></div><button data-zoom="out" aria-label="Herauszoomen (halten für stufenlos)">${icon('minus', 16)}</button></div>
  </div>${flowFilter(state, ui)}`}`;
}

/**
 * Kartenebenen (nach Tipp auf den Ebenen-Knopf neben dem Zoom): Handelsrouten und Warenflüsse einzeln schaltbar, beide aus = nichts.
 * Bei eingeschalteten Warenflüssen folgt der Warenfilter (nur Waren, die gerade im Sektor fließen).
 */
function flowFilter(state: GameState, ui: UIState): string {
  if (!ui.layerMenu || ui.placing) return '';
  const routes = `<button class="layer-chip ${ui.routes ? 'on' : ''}" ${act('layer-toggle', { layer: 'routes' })} aria-pressed="${ui.routes}"><i></i>Handelsrouten</button>`;
  const flows = `<button class="layer-chip ${ui.flows ? 'on' : ''} ${ui.flowList ? 'open' : ''}" ${act('flow-list')} aria-pressed="${ui.flows}" aria-expanded="${ui.flowList}"><i></i>Warenflüsse${ui.flows && ui.flowWares.length ? ` <em>${ui.flowWares.length}</em>` : ''}${icon('down', 14)}</button>`;
  let list = '';
  if (ui.flows && ui.flowList) {
    // nur Waren, die gerade im Sektor fließen (angehakte bleiben auch ohne Fluss in der Liste)
    const wares = [...new Set([...sectorFlows(state, ui.sector, () => 1).map((f) => f.ware), ...ui.flowWares])].sort((a, b) => WARES[a].name.localeCompare(WARES[b].name, 'de'));
    const row = (id: string, label: string, on: boolean) => `<button class="flow-row ${on ? 'on' : ''}" ${act('flow-ware', { ware: id })} aria-pressed="${on}"><i class="cb"></i>${id ? wareIcon(id, 18) : ''}<span>${esc(label)}</span></button>`;
    list = `<div class="flow-list">${row('', 'Alle Waren', !ui.flowWares.length)}${wares.length ? wares.map((w) => row(w, WARES[w].name, ui.flowWares.includes(w))).join('') : '<p class="small muted">Gerade fließt hier nichts.</p>'}
      <button class="flow-off" ${act('layer-toggle', { layer: 'flows' })}>Warenflüsse ausblenden</button></div>`;
  }
  return `<div class="flow-filter" aria-label="Kartenebenen"><div class="flow-chips">${routes}${flows}</div>${list}</div>`;
}

export function objectiveHtml(state: GameState, ui: UIState): string {
  if (ui.panel || ui.placing) return '';
  return incidentBar(state, ui) + (ui.view === 'galaxy' ? '' : objectiveInner(state, ui));
}

/** Offene Vorfälle: der dringendste mit „Selbst übernehmen“ (weitere als Zahl) */
function incidentBar(state: GameState, ui: UIState): string {
  const open = [...(state.incidents?.open ?? [])].sort((a, b) => a.expires - b.expires);
  if (!open.length) return '';
  const inc = open[0];
  const newest = Math.max(...open.map((i) => i.id));
  // eingeklappt: Viertelkreis in der Ecke über der Steuerleiste – pulsiert, wenn seitdem ein neues Ereignis kam
  if (ui.incMin) {
    const bad = open.some((i) => !['vein', 'tide', 'freight', 'rush'].includes(i.kind));
    return `<button class="inc-corner ${bad ? '' : 'good'} ${newest > (ui.incSeen ?? 0) ? 'new' : ''}" ${act('inc-toggle')} aria-label="${open.length} ${open.length === 1 ? 'Ereignis' : 'Ereignisse'} – einblenden"><b>!</b><small>${open.length}</small></button>`;
  }
  const t = incidentText(state, inc);
  const left = Math.max(0, inc.expires - state.time);
  const ic = ({ raid: 'warn', fault: 'wrench', vein: 'miner', tide: 'miner', freight: 'box', rush: 'trader', dock: 'sun' } as Record<string, string>)[inc.kind] ?? 'warn';
  return `<div class="incident-bar ${inc.kind} ${['vein', 'tide', 'freight', 'rush'].includes(inc.kind) ? 'good' : ''}"><span class="inc-ic">${icon(ic, 20)}</span><div class="inc-txt"><b>${esc(t.title)}</b><small>${esc(t.text)} · noch ${fmtDur(left)}${open.length > 1 ? ` · +${open.length - 1} weitere` : ''}</small></div>
    <button class="btn small primary" ${act('incident-play', { id: inc.id })}>Selbst übernehmen</button>
    <button class="inc-min" ${act('inc-toggle')} aria-label="Ereignisleiste einklappen">${icon('down', 16)}</button></div>`;
}

function objectiveInner(state: GameState, ui: UIState): string {
  const m = currentMission(state);
  if (!m) return '';
  const p = m.progress(state);
  const done = p.cur >= p.target;
  const frac = Math.min(1, p.cur / Math.max(1e-9, p.target));
  // eingeklappt: nur ein kleiner Ring mit Fortschritt (bei erreichtem Ziel immer offen)
  if (ui.objMin && !done) {
    const C = 2 * Math.PI * 15;
    return `<div class="objective-wrap min"><button class="obj-mini" ${act('obj-toggle')} aria-label="Kapitelziel einblenden">
      <i class="obj-ring"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" class="bg"/><circle cx="18" cy="18" r="15" class="fg" style="stroke-dasharray:${(frac * C).toFixed(1)} ${C.toFixed(1)}"/></svg>${icon('target', 16)}</i><span>Kap. ${state.story.index + 1} · ${Math.round(frac * 100)} %</span></button></div>`;
  }
  return `<div class="objective-wrap"><button class="objective ${done ? 'ready' : ''}" ${act('nav', { tab: 'missions' })}>
      ${icon(done ? 'gift' : 'target', 22)}
      <div style="flex:1;min-width:0"><small>${done ? 'Ziel erreicht' : `Kapitel ${state.story.index + 1} · ${esc(m.title)}`}</small><span>${esc(done ? 'Belohnung abholen' : m.goal)}</span>
      ${done ? '' : `<div class="mini"><i style="width:${(frac * 100).toFixed(0)}%"></i></div>`}</div>
      ${done ? icon('chev', 18, 'chev') : ''}
    </button>${done ? '' : `<button class="obj-hide" ${act('obj-toggle')} aria-label="Kapitelziel einklappen">${icon('down', 16)}</button>`}</div>`;
}

export function navHtml(state: GameState, ui: UIState): string {
  const active = ui.panel ? ({ stations: 'stations', station: 'stations', fleet: 'fleet', ship: 'fleet', missions: 'missions', market: 'market', ware: 'market', more: 'map', sector: 'map', planner: 'planner' } as Record<string, string>)[ui.panel.type] : 'map';
  const offers = state.contracts.filter((c) => c.status === 'offer').length + (missionComplete(state) ? 1 : 0);
  const items: [string, string, string, number][] = [
    ui.view === 'galaxy' && !ui.panel ? ['map', 'galaxy', 'Karte', 0] : ['map', 'sector', 'Sektor', 0],
    ['stations', 'station', 'Stationen', 0],
    ['fleet', 'fleet', 'Flotte', 0],
    ['planner', 'planner', 'Planer', 0],
    ['missions', 'missions', 'Aufträge', offers],
    ['market', 'market', 'Handel', 0],
  ];
  const fr = frameStyle();
  const btn = ([tab, ic, label, badge]: [string, string, string, number], style = '', hl = '') => `<button class="${active === tab ? 'active' : ''}" ${act('nav', { tab })} aria-label="${label}"${style}>${hl}${icon(ic, 23)}<span>${label}</span>${badge ? `<span class="badge">${badge}</span>` : ''}</button>`;
  if (!fr.url || !fr.cells) return items.map((it) => btn(it)).join('');
  // gemalter Rahmen: jeder Reiter genau in seinem Feld des Bilds; die Markierung folgt dem Umriss des Felds
  return `<div class="nav-frame frame-${fr.id}" style="aspect-ratio:${fr.ratio};background-image:url(${fr.url})">${items.map((it, i) => {
    const { box: [l, t, r, b], poly } = fr.cells![i];
    const hl = `<svg class="nav-hl" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="${poly}"/></svg>`;
    return btn(it, ` style="left:${(l * 100).toFixed(2)}%;width:${((r - l) * 100).toFixed(2)}%;top:${(t * 100).toFixed(2)}%;height:${((b - t) * 100).toFixed(2)}%"`, hl);
  }).join('')}</div>`;
}

// ---------- Kontextkarte ----------

export function cardHtml(state: GameState, ui: UIState): string {
  if (ui.placing) return placeCard(state, ui);
  if (ui.view === 'galaxy') return ui.galaxySel ? galaxyCard(state, ui.galaxySel) : '';
  const sel = ui.selection;
  if (!sel) return '';
  switch (sel.kind) {
    case 'station': { const st = stationById(state, sel.id); return st ? stationCard(state, st) : ''; }
    case 'ship': { const s = state.ships.find((x) => x.id === sel.id); return s ? shipLine(state, s, ui.follow === s.id) : ''; }
    case 'hostile': return hostileCard(state, Number(sel.id));
    case 'wreck': return wreckCard(state, Number(sel.id));
    case 'field': return fieldCard(state, sel.id);
    case 'trade': return tradeCard(state, sel.id);
    case 'npcst': return npcCard(state, sel.id);
    case 'gate': return gateCard(state, sel.id);
    case 'sector': return galaxyCard(state, sel.id, true);
    default: return '';
  }
}

function cardShell(emblem: string, title: string, sub: string, body: string, amber = false): string {
  return `<div class="card">
    <div class="card-head"><div class="emblem ${amber ? 'amber' : ''}">${emblem}</div><div style="flex:1;min-width:0"><h2>${esc(title)}</h2>${sub ? `<p>${sub}</p>` : ''}</div>
    <button class="x" ${act('select-clear')} aria-label="Schließen">${icon('close', 22)}</button></div>${body}</div>`;
}

function stationCard(state: GameState, st: Station): string {
  const building = (st.build ? 1 : 0) + st.queue.length;
  const buildFrac = buildProgress(st);
  const runway = shortestRunway(st);
  const alerts = stationAlerts(state, st);
  const miners = state.ships.filter((s) => s.home === st.id && SHIP_MAP[s.cls].role === 'miner');
  const etas = miners.map((s) => shipEta(state, s)).filter((x): x is number => x != null).sort((a, b) => a - b);
  const cell1 = building
    ? `<div>${icon('wrench', 22)}<span><b>${building} Modul${building === 1 ? '' : 'e'} im Bau</b>${bar(buildFrac)}</span></div>`
    : `<div>${icon('factory', 22)}<span><b>${pct(productionUtil(st))}</b>Auslastung</span></div>`;
  const cell2 = alerts.length
    ? `<div class="warn">${icon('warn', 22)}<span><b>${esc(alerts[0].ware ? WARES[alerts[0].ware].name : 'Achtung')}</b>${esc(alerts[0].ware ? 'fehlt' : alerts[0].short ?? alerts[0].text.split(': ')[1] ?? '')}</span></div>`
    : runway && runway.seconds < 6 * 3600
      ? `<div class="${runway.seconds < 3600 ? 'warn' : ''}">${icon('clock', 22)}<span><b>${esc(WARES[runway.ware].name)}</b>reicht ${fmtDur(runway.seconds)}</span></div>`
      : `<div>${icon('check', 22)}<span><b>Versorgt</b>keine Engpässe</span></div>`;
  const cell3 = etas.length
    ? `<div>${icon('miner', 22)}<span><b>Miner in</b>${fmtDur(etas[0])}</span></div>`
    : `<div>${icon('fleet', 22)}<span><b>${state.ships.filter((s) => s.home === st.id).length} Schiffe</b>zugeteilt</span></div>`;
  return cardShell(icon('station', 24), st.name, `${esc(sector(st.sector).name)} · ${st.modules.length} Module`, `
    <div class="stats3">${cell1}${cell2}${cell3}</div>
    <div class="card-actions">
      <button class="btn primary" ${act('open-station', { id: st.id, tab: 'modules' })}>${icon('wrench', 20)}Bauplan</button>
      <button class="btn" ${act('open-station', { id: st.id, tab: 'overview' })}>${icon('info', 20)}Details</button>
    </div>`);
}

/**
 * Schiff ausgewählt: nur eine schmale Infozeile (Bild, Name, Status, Hülle bzw. Ladung) – die Karte bleibt frei für
 * Befehle. ⓘ öffnet das Infoblatt im Vollbild.
 */
function shipLine(state: GameState, s: Ship, following: boolean): string {
  const c = SHIP_MAP[s.cls];
  const fill = cargoFill(s);
  const meter = c.combat
    ? `<span class="il-bar" title="Hülle"><i style="width:${Math.round(hullOf(s) * 100)}%;--c:${hullOf(s) > 0.5 ? '#7fe08a' : hullOf(s) > 0.25 ? '#ffc45e' : '#ff5a46'}"></i></span><small>${Math.round(hullOf(s) * 100)} %</small>`
    : s.cargo ? `<span class="il-bar" title="Laderaum"><i style="width:${Math.max(4, Math.round(fill * 100))}%;--c:${WARES[s.cargo.ware].color}"></i></span><small>${esc(WARES[s.cargo.ware].name)}</small>` : '';
  return `<div class="infoline">${shipThumb(s, 's')}
    <div class="il-txt"><b>${esc(s.name)}</b><small>${esc(c.combat ? combatOrderText(state, s.combat) : s.status)}</small></div>
    ${meter ? `<div class="il-meter">${meter}</div>` : ''}
    <button class="il-btn ${following ? 'on' : ''}" ${act(following ? 'follow-stop' : 'follow', { id: s.id })} aria-label="${following ? 'Nicht mehr folgen' : 'Folgen'}">${icon('target', 18)}</button>
    <button class="il-btn" ${act('cine', { id: s.id })} aria-label="Kinoansicht">${icon('play', 18)}</button>
    <button class="il-btn" ${act('open-ship', { id: s.id })} aria-label="Infoblatt">${icon('info', 18)}</button>
    <button class="il-btn" ${act('select-clear')} aria-label="Schließen">${icon('close', 18)}</button></div>`;
}

function fieldCard(state: GameState, id: string): string {
  const info = fieldById(id);
  if (!info) return '';
  const w = WARES[info.field.ware];
  const miners = state.ships.filter((s) => s.miningField === id).length;
  return cardShell(`${wareIcon(w.id, 26)}`, w.name, `Rohstofffeld · ${esc(info.sector.name)}`, `
    <div class="stats3">
      ${state.start ? `<div>${icon('box', 22)}<span><b>${pct(fieldLevel(state, id))}</b>Vorrat</span></div>` : `<div>${icon('star', 22)}<span><b>${pct(info.field.richness)}</b>Ertrag</span></div>`}
      <div>${icon('market', 22)}<span><b>${fmtInt(seenPrice(state, info.sector.id, w.id) ?? marketPrice(state, info.sector.id, w.id))} Cr</b>Marktpreis</span></div>
      <div>${icon('miner', 22)}<span><b>${miners}</b>Miner aktiv</span></div>
    </div>
    ${state.start ? fieldUpBox(state, info.field) : ''}
    <p class="small muted" style="margin:0 0 10px">${w.storage === 'Liquid' ? 'Gas – braucht Gas-Miner und ein Flüssiglager.' : 'Mineral – braucht Mineral-Miner und ein Feststofflager.'} Stationen nahe am Feld verkürzen die Flugzeit.</p>
    <div class="card-actions one"><button class="btn" ${act('open-ware', { id: w.id })}>${icon('market', 20)}Warenkunde: ${esc(w.name)}</button></div>`, true);
}

/** Feldausbau: Stufe, Vorrat und Nachwuchs, nächster Schritt mit Kosten, Material und Knopf */
/** Schürfrechte eines Sektors (neue Spiele): Grundrohstoffe und Nividium, mit Ruf und Preis */
function mineRightsBox(state: GameState, id: string): string {
  if (!state.start) return '';
  const s = SECTOR_MAP[id];
  const kinds: MineRightKind[] = ['base', ...(s.fields.some((f) => f.ware === 'nividium') ? ['nividium' as const] : [])];
  const rows = kinds.map((k) => {
    const name = k === 'nividium' ? 'Nividium' : 'Grundrohstoffe (Erz, Silizium, Eis, Gas)';
    if (hasMineRight(state, id, k)) return `<div class="row"><div class="grow"><div class="title" style="font-weight:500">${name}</div><div class="sub pos">${k === 'base' && state.sectors.includes(id) ? 'frei (eigener Lizenzsektor)' : 'Schürfrecht vorhanden'}</div></div></div>`;
    const t = rightTerms(id, k);
    const block = mineRightBlock(state, id, k);
    return `<div class="row"><div class="grow"><div class="title" style="font-weight:500">${name}</div><div class="sub">Ruf ${t.rep} bei ${esc(FACTIONS[s.faction].short)} · ${fmtCr(t.cost)}${block ? ` · <span class="neg">${esc(block)}</span>` : ''}</div></div><button class="btn small ${block ? 'disabled' : 'amber'}" ${act('buy-mine-right', { sec: id, kind: k })}>Erwerben</button></div>`;
  }).join('');
  return `<div class="section rights"><h3>Schürfrechte ${helpBtn('rights')}</h3><div class="box rows">${rows}</div><p class="small" style="margin:6px 0 0;color:var(--text-2)">Ruf gibt es für Lieferungen und Aufträge der Fraktion – wer ihre Wirtschaft versorgt, darf auch ihr Nividium abbauen.</p></div>`;
}

function fieldUpBox(state: GameState, f: FieldDef): string {
  const up = fieldUp(state, f.id);
  const c = nextStepCheck(state, f);
  const cap = fieldCap(f, state);
  const regen = FIELD_REGEN * fieldRegenFactor(state, f.id);
  const head = `<div class="small" style="margin:0 0 6px;color:var(--text-2)">Ausbau <b style="color:var(--text)">Stufe ${up.level} von 3</b> · Vorrat ${fmtAmount(cap * fieldLevel(state, f.id))} von ${fmtAmount(cap)} m³ · Nachwuchs ${Math.round(regen * 100)} %/h · leer noch ${Math.round(fieldFloor(state, f.id) * 100)} % Tempo</div>`;
  if (!c.step) return `<div class="box" style="padding:10px;margin-bottom:10px">${head}<p class="small pos" style="margin:0">Voll ausgebaut.</p></div>`;
  const step = c.step;
  const work = up.work ? `<p class="small" style="margin:6px 0 0">${esc(FIELD_STEPS[up.work.level - 1].name)} läuft – fertig in ${fmtDur(up.work.until - state.time)}.</p>` : '';
  const surveying = state.ships.find((x) => x.survey === f.id);
  const mats = Object.entries(step.materials).map(([id, n]) => `<span class="pill ${c.missing[id] ? 'amber' : ''}">${wareMark(id, 8)}${fmtInt(n)} ${esc(WARES[id].name)}${c.missing[id] ? ` · fehlt ${fmtInt(c.missing[id])}` : ''}</span>`).join('');
  const buy = Object.keys(c.missing).length && c.station ? `<div class="pills" style="margin-top:6px">${Object.keys(c.missing).map((id) => `<button class="pill teal" ${act('buy-open', { st: c.station!, ware: id })}>${icon('plus', 12)}${esc(WARES[id].name)} einkaufen</button>`).join('')}</div>` : '';
  const btn = step.level === 1 ? act('survey-modal', { f: f.id }) : act('field-up', { f: f.id });
  return `<div class="box" style="padding:10px;margin-bottom:10px">${head}
    <div style="display:flex;gap:8px;align-items:baseline;flex-wrap:wrap"><b>Nächste Stufe: ${esc(step.name)}</b><span class="small muted">${fmtCr(step.cost)}${step.level === 1 ? ' · ein Miner kartiert 1 h vor Ort' : ` · Bauzeit ${Math.round(step.time / 3600)} h · Material aus einer eigenen Station im Sektor`}</span></div>
    <p class="small pos" style="margin:4px 0 6px">${esc(step.effect)}</p>
    ${mats ? `<div class="pills">${mats}</div>${buy}` : ''}
    ${surveying ? `<p class="small" style="margin:6px 0 0">${esc(surveying.name)}: ${esc(surveying.status)}</p>` : ''}${work}
    ${!up.work && !surveying ? `<button class="btn small ${c.ok ? 'primary' : 'disabled'}" style="margin-top:8px" ${btn}>${c.ok ? `${esc(step.name)} starten` : esc(c.why)}</button>` : ''}
  </div>`;
}

function tradeCard(state: GameState, secId: string): string {
  const s = SECTOR_MAP[secId];
  const top = [...s.demand].slice(0, 3);
  if (!knows(state, secId)) return cardShell(icon('market', 24), s.tradeStation.name, `${esc(FACTIONS[s.faction].name)} · Handelsposten`, unknownBox(secId), true);
  return cardShell(icon('market', 24), s.tradeStation.name, `${esc(FACTIONS[s.faction].name)} · Handelsposten ${intelTag(state, secId)}`, `
    <div class="stats3">${top.map((id) => `<div>${wareMark(id, 10)}<span><b>${fmtInt(seenPrice(state, secId, id) ?? 0)} Cr</b>${esc(WARES[id].name)}</span></div>`).join('')}</div>
    <div class="card-actions"><button class="btn primary" ${act('open-market', { id: secId })}>${icon('market', 20)}Marktpreise</button>${vendorButton(state, secId)}</div>
    ${taskList(state, secId, secId)}`, true);
}

/** Aufgaben an einer Station (key) oder im ganzen Sektor (key leer) */
function taskList(state: GameState, sector: string, key?: string): string {
  const tasks = boardFor(state, sector).filter((t) => !key || t.key === key);
  if (!tasks.length) return '';
  const f = SECTOR_MAP[sector].faction;
  const repLeft = boardRepLeft(state, f);
  const rows = tasks.map((t) => {
    const where = key ? '' : `${esc(marketInfo(t.key).name)} · `;
    const rep = repLeft > 0 ? ` · Ruf +${fmtNum(Math.min(t.rep, repLeft), 2)}` : '';
    return `<div class="task ${t.done ? 'done' : ''}"><div class="task-head"><b>${esc(t.title)}</b><span class="task-lvl">${'★'.repeat(t.level)}</span></div>
      <p>${esc(t.text)}</p><div class="task-foot"><small>${where}${MINI_LABEL[t.game]} · bis ${fmtCr(t.credits)}${rep} · ${t.parts} Modteile</small>
      ${t.done ? `<span class="small pos">${icon('check', 14)}Erledigt</span>` : `<button class="btn small primary" ${act('task-play', { sec: sector, id: t.id })}>Annehmen</button>`}</div></div>`;
  }).join('');
  const until = state.incidents?.boards[sector]?.until ?? 0;
  const note = repLeft <= 0 ? (state.rep[f] >= BOARD_REP_CAP ? `Ruf gibt es für Aufgaben nur bis Stufe ${BOARD_REP_CAP}.` : 'Ruf aus Aufgaben: Tagesgrenze erreicht.') : '';
  return `<div class="section tasks"><h3>Aufgaben${key ? '' : ' im Sektor'}</h3>${rows}<p class="small muted" style="margin:6px 0 0">Neue Aufgaben in ${fmtDur(Math.max(0, until - state.time))}.${note ? ' ' + note : ''}</p></div>`;
}

const MINI_LABEL: Record<string, string> = { pipes: 'Rohr-Puzzle', ore: 'Erzabbau', gas: 'Gassammeln', cargo: 'Frachtraum', highway: 'Superhighway', orbit: 'Andocken', pirates: 'Kampf', xenon: 'Kampf', khaak: 'Kampf' };

/** Knopf zum Vertreter – zeigt, wie viele Baupläne dort jetzt kaufbar sind */
function vendorButton(state: GameState, sector: string, npc?: string): string {
  const vs = vendorsAt(sector, npc);
  if (!vs.length) return '';
  const n = vs.reduce((k, v) => k + v.sells.filter((id) => vendorOffer(state, v, id) === 'buyable').length, 0);
  const far = vs.every((v) => !knownSectors(state).includes(v.sector));
  return `<button class="btn amber ${far ? 'disabled' : ''}" ${act('open-vendor', npc ? { sector, npc } : { sector })}>${icon('star', 20)}${vs.length > 1 ? 'Vertreter' : npc ? 'Werftvertreter' : 'Vertreter'}${n ? ` <span class="count">${n}</span>` : ''}</button>`;
}

const NPC_KIND: Record<string, string> = { wharf: 'Werft', defence: 'Verteidigungsstation', factory: 'Fabrik', habitat: 'Habitat' };

function npcCard(state: GameState, id: string): string {
  const n = NPC_MAP[id];
  if (!n) return '';
  if (!knows(state, id)) return cardShell(icon('market', 24), n.name, `${NPC_KIND[n.kind]} · ${esc(SECTOR_MAP[n.sector].name)}`, unknownBox(id), true);
  const rows = n.buys.map((w) => {
    const room = seenRoom(state, id, w) ?? 0;
    return `<div class="row" style="padding:7px 10px">${wareMark(w, 9)}<div class="grow"><div class="title" style="font-weight:500;font-size:14px">${esc(WARES[w].name)}</div><div class="sub">nimmt noch ${fmtAmount(room)}</div></div><div class="right"><b>${fmtInt(seenPrice(state, id, w) ?? 0)} Cr</b></div></div>`;
  }).join('');
  const eco = state.npcEco?.[id];
  // NPC-Fabrik: echte Produktion – Produkte mit Bestand und Preis, Module und Auslastung
  const made = eco ? Object.entries(eco.prod).map(([w, k]) => `<div class="row" style="padding:7px 10px">${wareMark(w, 9)}<div class="grow"><div class="title" style="font-weight:500;font-size:14px">${esc(WARES[w].name)}</div><div class="sub wrap">${k} Module · ${pct(eco.util[w] ?? 0)} ausgelastet · ${fmtAmount(seenStock(state, id, w) ?? 0)} auf Lager</div></div><div class="right"><b>${fmtInt(seenPrice(state, id, w) ?? 0)} Cr</b></div></div>`).join('') : '';
  return cardShell(icon('market', 24), n.name, `${NPC_KIND[n.kind]} · ${esc(SECTOR_MAP[n.sector].name)}${eco ? '' : ' · kauft an'} ${intelTag(state, id)}`, `
    ${eco ? `<div class="small muted" style="margin:0 0 6px">Stellt her und verkauft ${helpBtn('economy')}</div><div class="box rows npc-buys" style="margin-bottom:10px">${made}</div><div class="small muted" style="margin:0 0 6px">Kauft an (Vorprodukte)</div>` : ''}
    <div class="box rows npc-buys">${rows}</div>
    <p class="small muted" style="margin:8px 0 0">${eco ? 'Produziert nach X4-Rezepten. Eigene Frachter bringen nur gut ein Drittel der Vorprodukte – der Rest muss geliefert werden. Gut ausgelastete Fabriken bauen langsam aus.' : 'Kleine Lager, meist gute Preise. Wer viel liefert, drückt den Preis – nach einigen Stunden ist wieder Bedarf da.'}</p>
    ${vendorsAt(n.sector, n.id).length ? `<div class="card-actions one" style="margin-top:10px">${vendorButton(state, n.sector, n.id)}</div>` : ''}
    ${taskList(state, n.sector, n.id)}`, true);
}

function gateCard(state: GameState, to: string): string {
  const s = SECTOR_MAP[to];
  const owned = state.sectors.includes(to);
  return cardShell(icon('galaxy', 24), `Sprungtor: ${s.name}`, `${esc(FACTIONS[s.faction].name)} · ☀ ${s.sunlight} %`, `
    <p class="small" style="margin:0 0 10px;color:var(--text-2)">${esc(s.description)}</p>
    <div class="card-actions">
      <button class="btn primary" ${act('goto-sector', { id: to })}>${icon('arrowRight', 20)}Sektor ansehen</button>
      <button class="btn ${owned ? '' : 'amber'}" ${act('open-sector', { id: to })}>${icon(owned ? 'info' : 'lock', 20)}${owned ? 'Details' : 'Baulizenz'}</button>
    </div>`, true);
}

/** Fraktionen, die man kennt: die Familie Rhak erst nach ihrer Entdeckung */
const metFactions = (state: GameState): FactionId[] => ['frf', 'zya', ...((state.frontier?.discovered ?? []).includes('f-rhak') ? ['rhk' as const] : [])];

/** Forschungsakte: alle entdeckten neuen Sektoren nach Gebieten, Unentdecktes nur als Platzhalter */
function akteModal(state: GameState): string {
  const found = state.frontier?.discovered ?? [];
  const when = state.frontier?.found ?? {};
  const regions = (Object.keys(REGIONS) as RegionId[]).map((rid) => {
    const r = REGIONS[rid];
    const all = FRONTIER.filter((f) => f.region === rid);
    const got = all.filter((f) => found.includes(f.id));
    if (!got.length) return `<div class="akte-region" style="--tint:${r.tint}"><h3>Unbekanntes Gebiet</h3><p>${all.length} Sektoren – noch keine Spur.</p></div>`;
    return `<div class="akte-region" style="--tint:${r.tint}"><h3>${esc(r.name)} · ${got.length}/${all.length}</h3><p>${esc(r.mood)}</p><div class="akte-list">${all.map((f) => {
      if (!found.includes(f.id)) return '<div class="akte-item unknown">?</div>';
      const img = frontierImage(f.id);
      return `<div class="akte-item ${img ? 'img' : ''}" ${img ? `style="--img:url(${img})"` : ''}><b>${esc(f.name)}</b><span>${esc(f.description)}</span><q>${esc(f.log)}</q><small>entdeckt ${esc(fmtClock(when[f.id] ?? 0))}</small></div>`;
    }).join('')}</div></div>`;
  }).join('');
  const n = found.length;
  return modalShell('Forschungsakte', `<div class="small muted">${n} von ${FRONTIER.length} Sektoren des unbekannten Raums entdeckt</div><div class="akte-bar"><i style="width:${((n / FRONTIER.length) * 100).toFixed(1)}%"></i></div>${regions}`, `<button class="btn" ${act('modal-close')}>Schließen</button>`, 'Unbekannter Raum');
}

/** Erkundung auf der Sektorkarte: Späher kaufen, losschicken, Fortschritt der Suche, gefundene Signaturen */
function exploreBlock(state: GameState, id: string): string {
  const list = scouts(state);
  const here = list.filter((x) => x.task?.target === id);
  const rows: string[] = [];
  // weitere Späher: jederzeit kaufbar, damit mehrere Sektoren zugleich abgesucht werden können
  const buy = `<button class="btn small ${state.credits >= SCOUT_PRICE ? '' : 'disabled'}" ${act('scout-buy')}>${icon('plus', 15)}${list.length ? 'Weiteren Späher kaufen' : 'Späher kaufen'} · ${fmtCr(SCOUT_PRICE)}</button>`;
  for (const sp of here) {
    const t = sp.task!;
    const pct = Math.round((t.t / t.dur) * 100);
    rows.push(`<div class="gx-scout"><span class="gx-radar"></span><b>${esc(sp.name)}</b> ${t.kind === 'fly' ? `fliegt hierher · ${fmtDur(t.dur - t.t)}` : `sucht nach Torsignaturen · ${pct} %`}<i style="--p:${pct}%"></i></div>`);
  }
  // gefundene Tore dieses Sektors: Signatur → Instandsetzung → offen → hindurchfliegen
  const idleAll = list.filter((x) => !x.task);
  for (const g of (state.frontier?.signatures ?? []).filter((x) => x.startsWith(id + '>'))) {
    const st = gateState(state, g);
    if (st.kind === 'sig') {
      rows.push(`<div class="gx-gate"><span>${icon('target', 15)}Ein erloschenes Tor. Die Ringe sind heil, die Energiekopplung ist durchgebrannt.</span><button class="btn small amber" ${act('gate-repair', { sig: g })}>Baustelle einrichten</button></div>`);
    } else if (st.kind === 'site') {
      const supply = gateSupply(state, g);
      const cost = gateBuyCost(state, g);
      const wares = Object.entries(st.need).map(([w, n]) => {
        const have = st.have[w] ?? 0;
        return `<div class="gx-ware ${have >= n - 1e-6 ? 'done' : ''}">${wareIcon(w, 16)}<span>${esc(WARES[w].name)}</span><b>${fmtNum(have)} / ${fmtNum(n)}</b><i style="--p:${Math.min(100, (have / n) * 100).toFixed(1)}%"></i></div>`;
      }).join('');
      const n = Object.values(supply).reduce((a, b) => a + b, 0);
      rows.push(`<div class="gx-gate site"><span>${icon('target', 15)}Baustelle am Tor: Waren anliefern</span><div class="gx-wares">${wares}</div><div class="gx-actions"><button class="btn small primary ${n ? '' : 'disabled'}" ${act('gate-deliver', { sig: g })}>Aus deinen Lagern liefern${n ? ` · ${fmtNum(n)}` : ''}</button><button class="btn small ${state.credits >= cost ? '' : 'disabled'}" ${act('gate-buy', { sig: g })}>Rest zukaufen · ${fmtCr(cost)}</button></div></div>`);
    } else if (st.kind === 'repair') {
      rows.push(`<div class="gx-scout"><span class="gx-radar"></span>Montage am Tor · ${fmtDur(st.left)}<i style="--p:${Math.round(st.p * 100)}%"></i></div>`);
    } else {
      const best = idleAll.map((x) => ({ x, n: scoutPath(state, x.at, id)?.length ?? 99 })).sort((a, b) => a.n - b.n)[0];
      rows.push(`<div class="gx-gate open"><span>${icon('target', 15)}Das Tor ist offen. Was liegt dahinter?</span>${best ? `<button class="btn small primary" ${act('gate-through', { sc: best.x.id, sig: g })}>${esc(best.x.name)} hindurchschicken</button>` : `<span class="small muted">Kein Späher frei.</span>${buy}`}</div>`);
    }
  }
  const idle = list.filter((x) => !x.task);
  let btn = '';
  if (!here.length) {
    if (idle.length) {
      const best = idle.map((x) => ({ x, n: scoutPath(state, x.at, id)?.length ?? 99 })).sort((a, b) => a.n - b.n)[0];
      btn = `<button class="btn primary small" ${act('scout-peil', { sc: best.x.id, sec: id })}>${icon('target', 15)}Peilen und ${esc(best.x.name)} schicken</button><button class="btn small" ${act('scout-send', { sc: best.x.id, sec: id })}>Nur schicken</button>`;
    } else if (!list.length) btn = buy;
    else btn = `<span class="small muted">Alle ${list.length} Späher sind unterwegs.</span>${buy}`;
  }
  return `<div class="gx-explore">${rows.join('')}${btn ? `<div class="gx-actions">${btn}</div>` : ''}</div>`;
}

/** Karte zu einem Sektor auf der Sektorenkarte: eigenes Gebiet mit seinem Bild, sonst nur der Farbschimmer */
/** Sektorkarte – auf der Sektorenkarte oder (here) für den Sektor, in dem man gerade ist */
function galaxyCard(state: GameState, id: string, here = false): string {
  const f = FRONTIER_MAP[id];
  // Neue Sektoren: nur Karte und Akte, bis sie spielbar sind (dann wie jeder andere Sektor)
  if (f && !SECTOR_MAP[id]) {
    const found = (state.frontier?.discovered ?? []).includes(id);
    return `<div class="card gx-card frontier" style="--tint:${tintOf(id)}"><div class="gx-body"><span class="gx-eyebrow">${esc(REGIONS[f.region].name)} · ${found ? 'neu entdeckt' : 'noch unentdeckt (Entwickleransicht)'}</span><h2>${esc(f.name)}</h2><p>${esc(f.description)}</p>${found ? exploreBlock(state, id) : ''}</div><button class="x" ${act('select-clear')} aria-label="Schließen">${icon('close', 20)}</button></div>`;
  }
  const s = SECTOR_MAP[id];
  const owned = state.sectors.includes(id);
  const known = knownSectors(state).includes(id);
  const close = `<button class="x" ${act('select-clear')} aria-label="Schließen">${icon('close', 20)}</button>`;
  if (!known) return `<div class="card gx-card unknown"><div class="gx-body"><span class="gx-eyebrow">Unerforscht</span><h2>Unbekannter Sektor</h2><p>Noch keine Daten – Baulizenzen in Nachbarsektoren öffnen den Weg.</p></div>${close}</div>`;
  const img = owned ? BG_IMAGES.find((b) => b.id === sectorImageId(id))?.url : undefined;
  return `<div class="card gx-card tabbed ${owned ? 'own' : ''}" style="--tint:${tintOf(id)}${img ? `;--img:url(${img})` : ''}">
    <div class="gx-body"><div class="sec-head"><div><span class="gx-eyebrow">${f ? `${esc(REGIONS[f.region].name)} · ` : ''}${esc(FACTIONS[s.faction].name)}</span><h2>${esc(s.name)}</h2></div>
    ${here ? '' : `<button class="btn primary small" ${act('goto-sector', { id })}>Hinfliegen ${icon('chev', 16)}</button>`}</div>
    ${sectorTabs(state, id)}</div>${close}</div>`;
}

export type SectorTab = 'general' | 'economy' | 'explore';
const SECTOR_TABS: [SectorTab, string][] = [['general', 'Allgemein'], ['economy', 'Wirtschaft'], ['explore', 'Erkundung']];
let sectorTab: SectorTab = 'general';
/** Reiter der Sektorinfo wechseln (gilt für Karte und Detailseite) */
export function setSectorTab(t: string): void { if (SECTOR_TABS.some(([k]) => k === t)) sectorTab = t as SectorTab; }

/**
 * Sektorinfo in drei Reitern – dieselbe Gliederung in der Karte (Sektor, Sektorenkarte) und auf der Detailseite:
 * Allgemein (Lage, Eigenheit, Lizenz), Wirtschaft (Felder, Schürfrechte, Markt, Marktdaten), Erkundung (Späher, Tore, Akte).
 */
function sectorTabs(state: GameState, id: string): string {
  const busy = scouts(state).some((x) => x.task?.target === id) || (state.frontier?.signatures ?? []).some((g) => g.startsWith(id + '>') && gateState(state, g).kind !== 'open');
  const tabs = `<div class="tabs sec-tabs">${SECTOR_TABS.map(([t, l]) => `<button class="${sectorTab === t ? 'active' : ''}" ${act('sector-tab', { tab: t })}>${l}${t === 'explore' && busy ? '<i class="tab-dot"></i>' : ''}</button>`).join('')}</div>`;
  const body = sectorTab === 'economy' ? sectorEconomy(state, id) : sectorTab === 'explore' ? sectorExplore(state, id) : sectorGeneral(state, id);
  return `${tabs}<div class="sec-body">${body}</div>`;
}

function sectorGeneral(state: GameState, id: string): string {
  const s = SECTOR_MAP[id];
  const owned = state.sectors.includes(id);
  const reachable = !!FRONTIER_MAP[id] || s.links.some((l) => state.sectors.includes(l));
  const rep = state.rep[s.faction];
  const canBuy = !owned && reachable && rep >= s.repRequired && state.credits >= s.licenseCost;
  const stations = state.stations.filter((x) => x.sector === id).length;
  const ships = state.ships.filter((x) => x.sector === id).length;
  const phen = phenomenonText(id, state.time);
  const license = owned
    ? `<div class="sec-license own">${icon('check', 18)}<span><b>Baulizenz vorhanden</b><small>Du darfst hier Stationen errichten.</small></span></div>`
    : `<div class="sec-license"><span><b>Baulizenz ${fmtCr(s.licenseCost)}</b><small>Ruf ${s.repRequired} bei ${esc(FACTIONS[s.faction].short)} nötig · du hast <span class="${rep >= s.repRequired ? 'pos' : 'neg'}">${fmtNum(rep, 1)}</span></small></span>
      <button class="btn small ${canBuy ? 'amber' : 'disabled'}" ${act('license', { id })}>${icon('lock', 16)}${!reachable ? 'Nicht erreichbar' : rep < s.repRequired ? 'Ruf fehlt' : 'Kaufen'}</button></div>`;
  return `<p class="sec-desc">${esc(s.description)}</p>
    ${s.note ? `<q class="sec-log">${esc(s.note)}</q>` : ''}
    ${phen ? `<div class="gx-phen">${icon('target', 14)}${esc(phen)}</div>` : ''}
    <div class="kv sec-kv"><div><small>Sonne</small><b>${s.sunlight} %</b></div><div><small>Eigene Stationen</small><b>${stations}</b></div><div><small>Eigene Schiffe</small><b>${ships}</b></div><div><small>Ruf ${esc(FACTIONS[s.faction].short)}</small><b>${fmtNum(rep, 1)}</b></div></div>
    ${securityBox(state, id)}
    ${license}
    ${taskList(state, id)}`;
}

/** Sicherheit des Sektors mit Aufschlüsselung und den Gegnern, die gerade dort sind */
function securityBox(state: GameState, id: string): string {
  const sec = sectorSecurity(state, id);
  const foes = hostilesIn(state, id);
  const tone = sec.value >= 65 ? 'pos' : sec.value >= 40 ? '' : 'neg';
  const parts = [`Grundwert ${sec.base}`, sec.guard ? `Kampfschiffe +${sec.guard}` : '', sec.traffic ? `eigener Verkehr −${sec.traffic}` : ''].filter(Boolean).join(' · ');
  return `<div class="box sec-security"><div class="row"><span class="ware-tile" style="--c:${sec.value >= 65 ? '#5ff0d8' : sec.value >= 40 ? '#ffc45e' : '#ff7a66'}">${icon('fighter', 18)}</span>
    <div class="grow"><div class="title">Sicherheit <b class="${tone}">${sec.value}</b> / 100 ${helpBtn('fighters')}</div><div class="sub wrap">${esc(parts)}. Je niedriger, desto öfter tauchen Gegner auf.</div>
    ${foes.length ? `<div class="sub wrap warn-text">${foes.map((h) => esc(hostileText(state, h).title + ': ' + hostileText(state, h).sub)).join('<br>')}</div>` : ''}
    <button class="linkish" style="margin-top:6px" ${act('test-attack', { id })}>Test: Angriff auslösen (1 min Vorwarnung)</button></div></div></div>`;
}

/** Karte einer Gegnerrotte: Stärke, Ziel, was zur Abschreckung nötig ist */
function hostileCard(state: GameState, id: number): string {
  const h = hostileState(state).list.find((x) => x.id === id);
  if (!h) return '';
  const t = hostileText(state, h);
  const own = h.fighting ? fightersAt(state, h) : [];
  const ownPower = own.reduce((a, s) => a + powerOf(s), 0);
  const arty = artilleryAt(state, h);
  const near = state.ships.filter((s) => SHIP_MAP[s.cls].combat && s.sector === h.sector && Math.hypot(s.x - h.x, s.z - h.z) <= DEFEND_R).reduce((a, s) => a + SHIP_MAP[s.cls].combat!.power, 0);
  const info = h.fighting
    ? `<b>Gefecht:</b> ${own.map((s) => esc(s.name) + (wingOf(s) ? ` mit ${wingOf(s)} Mambas` : '')).join(', ')} (Kampfwert ${Math.round(ownPower)}) gegen die Rotte (noch ${Math.round(hostileHp(h))} von ${h.power}).${arty.length ? ` Fernfeuer: ${arty.map((s) => esc(s.name)).join(', ')}.` : ''} Selbst übernommen: ab einem Stern ist die Rotte vernichtet.`
    : h.foe === 'pirates' && DETER_ON
      ? `Kampfschiffe mit mindestens <b>Kampfwert ${Math.ceil(DETER * h.power)}</b> im Umkreis von ${DEFEND_R} km schrecken Piraten ab; schwächere kämpfen (${FIGHT_R} km Gefechtsabstand)${near ? ` – gerade in der Nähe: ${Math.round(near)}` : ''}.`
      : `${h.foe === 'xenon' ? 'Xenon' : h.foe === 'khaak' ? 'Kha’ak' : 'Piraten'} stellen sich jedem Kampf – eigene Kampfschiffe mit etwa <b>Kampfwert ${h.power}</b> gewinnen das Gefecht${near ? `; gerade in der Nähe: ${Math.round(near)}` : ''}.`;
  return cardShell(icon('warn', 24), t.title, esc(t.sub), `
    <p class="small muted" style="margin:0 0 10px">${info}</p>
    <div class="card-actions">
      ${h.fighting ? `<button class="btn primary" ${act('battle-play', { id: h.id })}>${icon('game', 20)}${flagshipIn(state, h) ? `Mit ${esc(flagshipIn(state, h)!.name)} übernehmen` : 'Selbst übernehmen'}</button>` : h.phase !== 'leave' ? `<button class="btn primary" ${act('hostile-send', { id: h.id })}>${icon('fighter', 20)}Kampfschiffe schicken</button>` : ''}
      ${h.target ? `<button class="btn" ${act('focus', { kind: 'ship', id: h.target })}>${icon('target', 20)}Ziel zeigen</button>` : ''}
    </div>`, false);
}

/** Karte eines Wracks: Schrott und Bergen (Bergungs-Einsatz im Minispiel) */
function wreckCard(state: GameState, id: number): string {
  const w = wrecksOf(state).find((x) => x.id === id);
  if (!w) return '';
  const left = Math.max(0, w.until - state.time);
  return cardShell(icon('wrench', 24), `Wrack: ${w.name}`, `${fmtInt(w.scrap)} Hüllenteile Schrott · zerfällt in ${fmtDur(left)}`, `
    <p class="small muted" style="margin:0 0 10px">Bergen im Einsatz „Bergung unter Beschuss“: 1 Stern bringt die Hälfte, 2 Sterne 80 %, 3 Sterne alles – in die eigene Station mit dem meisten Platz im Sektor.</p>
    <div class="card-actions"><button class="btn primary" ${act('wreck-salvage', { id: w.id })}>${icon('game', 20)}Bergen</button></div>`, true);
}

function sectorEconomy(state: GameState, id: string): string {
  const s = SECTOR_MAP[id];
  const owned = state.sectors.includes(id);
  const reachable = !!FRONTIER_MAP[id] || s.links.some((l) => state.sectors.includes(l));
  const fields = s.fields.filter((f) => !f.legacy);
  const intel = state.start && (owned || reachable || state.sectors.some((x) => SECTOR_MAP[x].links.includes(id)));
  return `<div class="section"><h3>Rohstofffelder</h3>${fields.length ? `<div class="sec-fields">${fields.map((f) => `<div class="sec-field">${wareIcon(f.ware, 20)}<span><b>${esc(WARES[f.ware].name)}</b><small>Ertrag ${pct(f.richness)} · ${f.r} km${state.start && !hasMineRight(state, id, f.ware === 'nividium' ? 'nividium' : 'base') ? ' · <em class="neg">kein Recht</em>' : ''}</small></span></div>`).join('')}</div>` : '<p class="small muted">Keine Rohstofffelder.</p>'}</div>
    ${mineRightsBox(state, id)}
    <div class="section"><h3>Markt</h3><div class="pills">${s.demand.map((w) => `<span class="pill amber">${esc(WARES[w].name)} gefragt</span>`).join('')}${s.surplus.map((w) => `<span class="pill">${esc(WARES[w].name)} günstig</span>`).join('')}</div>
      <div class="card-actions" style="margin-top:8px"><button class="btn small" ${act('open-market', { id })}>${icon('market', 16)}Preise ansehen</button></div></div>
    ${intel ? `<div class="section"><h3>Marktdaten</h3><div class="quad-grid">${([0, 1, 2, 3] as const).map((q) => {
      const on = quadrantCovered(state, id, q);
      const sat = state.satellites?.some((x) => x.sector === id && x.q === q);
      return `<div class="quad ${on ? 'on' : ''}"><b>${QUADRANT_NAME[q]}</b><small>${on ? (sat ? 'Satellit · live' : 'eigene Station · live') : 'nur Momentaufnahmen'}</small>${on ? '' : `<button class="btn small ${state.credits >= SAT_COST ? 'amber' : 'disabled'}" ${act('satellite', { sec: id, q })}>Satellit · ${fmtCr(SAT_COST)}</button>`}</div>`;
    }).join('')}</div><p class="small muted" style="margin:6px 0 0">Live sichtbar sind Preise nur in Quadranten mit eigener Station oder Satellit. Sonst gilt der Stand, als zuletzt ein Schiff dort angedockt hat oder vorbeigeflogen ist.</p></div>` : ''}`;
}

function sectorExplore(state: GameState, id: string): string {
  const f = FRONTIER_MAP[id];
  const sigs = (state.frontier?.signatures ?? []).filter((g) => g.startsWith(id + '>')).length;
  const intro = f ? `<q class="sec-log">${esc(f.log)}</q>` : `<p class="sec-desc">${sigs ? `${sigs} Torsignatur${sigs === 1 ? '' : 'en'} gefunden.` : 'Späher suchen hier nach erloschenen Toren in den unbekannten Raum. Mit Peilung finden sie schneller etwas.'} ${helpBtn('explore')}</p>`;
  return `${intro}${id === 'f-ausblick' ? outpostBlock(state) : ''}${exploreBlock(state, id)}
    <div class="card-actions" style="margin-top:10px"><button class="btn small" ${act('akte')}>${icon('star', 16)}Forschungsakte</button></div>`;
}

/** Horchposten in Rhy's Ausblick: mit Waren wieder in Betrieb nehmen */
function outpostBlock(state: GameState): string {
  const o = outpostState(state);
  if (!o) return '';
  if (o.done) return `<div class="gx-gate open"><span>${icon('target', 15)}Horchposten in Betrieb: Marktdaten der ganzen Glutsee live, Suchen dort finden leichter etwas.</span></div>`;
  const wares = Object.entries(o.need).map(([w, n]) => {
    const have = o.have[w] ?? 0;
    return `<div class="gx-ware ${have >= n - 1e-6 ? 'done' : ''}">${wareIcon(w, 16)}<span>${esc(WARES[w].name)}</span><b>${fmtNum(have)} / ${fmtNum(n)}</b><i style="--p:${Math.min(100, (have / n) * 100).toFixed(1)}%"></i></div>`;
  }).join('');
  const n = Object.values(outpostSupply(state)).reduce((a, b) => a + b, 0);
  const cost = outpostBuyCost(state);
  return `<div class="gx-gate site"><span>${icon('target', 15)}Der Horchposten steht still. Mit Strom und Ersatzteilen hört er wieder mit – die ganze Glutsee.</span><div class="gx-wares">${wares}</div><div class="gx-actions"><button class="btn small primary ${n ? '' : 'disabled'}" ${act('outpost-deliver')}>Aus deinen Lagern liefern${n ? ` · ${fmtNum(n)}` : ''}</button><button class="btn small ${state.credits >= cost ? '' : 'disabled'}" ${act('outpost-buy')}>Rest zukaufen · ${fmtCr(cost)}</button></div></div>`;
}

function placeCard(state: GameState, ui: UIState): string {
  const p = ui.placing!;
  const cost = stationCost();
  const can = p.set && p.valid && state.credits >= cost;
  const msg = !p.set ? 'Tippe auf die Karte, um den Bauplatz zu wählen.' : p.valid ? (state.credits >= cost ? 'Guter Platz. Tipp: Nahe an Rohstofffeldern sparen deine Miner Zeit.' : 'Nicht genug Credits.') : p.msg;
  return `<div class="card placebar">
    <div class="card-head"><div class="emblem">${icon('plus', 22)}</div><div style="flex:1;min-width:0"><h2>Neue Station</h2><p>Bauplatz ${fmtCr(PLOT_COST)} + Baulager ${fmtCr(BUILD_STORAGE_COST)} · gesamt <b class="num">${fmtCr(cost)}</b></p></div>
    <button class="x" ${act('place-cancel')} aria-label="Abbrechen">${icon('close', 22)}</button></div>
    <p class="small ${p.set && !p.valid ? 'warn-text' : 'muted'}" style="margin:0 0 10px">${esc(msg)}</p>
    <div class="card-actions"><button class="btn primary ${can ? '' : 'disabled'}" ${act('place-confirm')}>${icon('check', 20)}Hier bauen</button><button class="btn" ${act('place-cancel')}>Abbrechen</button></div>
  </div>`;
}

/** Befehle der Befehlskugel (untereinander, mit Strahl zur Kugel) */
export const ORB_ORDERS = [
  { kind: 'move', label: 'Flieg zu', icon: 'arrowRight' },
  { kind: 'patrol', label: 'Patrouille', icon: 'target' },
  { kind: 'guard', label: 'Wache', icon: 'station' },
  { kind: 'escort', label: 'Geleit', icon: 'trader' },
  { kind: 'attack', label: 'Angreifen', icon: 'warn' },
  { kind: 'dock', label: 'Landen', icon: 'fighter' },
] as const;
const ORDER_HINT: Record<string, string> = {
  move: 'Flieg zu: Zielpunkt antippen',
  patrol: 'Patrouille: Mitte antippen und den Radius mit dem Finger aufziehen',
  guard: 'Wache: eigene Station antippen',
  escort: 'Geleit: Frachter oder Miner antippen',
  attack: 'Angreifen: Gegnerrotte antippen',
  dock: 'Landen: Träger (Raptor) antippen – die Mambas werden Teil seiner Staffel',
};

/**
 * Befehlsebene auf der Karte (getrennt vom Infoblatt): Gruppenabzeichen oben, schwebende Kugel neben der Gruppe – angetippt
 * strahlen die Befehle untereinander aus ihr heraus –, beim Zielwählen nur ein Hinweis oben. Die Lage der Kugel setzt die
 * App in jedem Bild (sie folgt der Gruppe).
 */
export function commandHtml(state: GameState, ui: UIState): string {
  if (ui.view !== 'sector' || ui.panel || ui.modal) return '';
  const ships = ui.group.map((id) => state.ships.find((x) => x.id === id)).filter((x): x is Ship => !!x);
  if (!ships.length) return '';
  const power = Math.round(ships.reduce((a, x) => a + (SHIP_MAP[x.cls].combat?.power ?? 0) * hullOf(x), 0));
  const label = ships.length === 1 ? ships[0].name : `${ships.length} Kampfschiffe`;
  const top = ui.order
    ? `<div class="cmd-hint">${icon('fighter', 16)}<span>${esc(ORDER_HINT[ui.order.kind])}${ships.length > 1 ? ` · ${ships.length} Schiffe` : ''}</span><button class="btn small" ${act('cmd-cancel')}>Abbrechen</button></div>`
    : `<div class="grp-chip">${icon('fighter', 15)}<span>${esc(label)} · Kampfwert ${fmtInt(power)}</span><button ${act('group-clear')} aria-label="Auswahl aufheben">${icon('close', 15)}</button></div>`;
  // „Landen“ nur, wenn Mambas in der Gruppe sind und es einen Träger gibt
  const orders = ORB_ORDERS.filter((o) => o.kind !== 'dock' || (ships.some((x) => x.cls === WING_CLS) && state.ships.some((x) => x.cls === 'raptor')));
  const n = orders.length, side = ui.orbSide;
  // Strahlen: von der Kugelmitte zum inneren Rand jedes Befehls (64 px zur Seite, untereinander im Abstand von 48 px)
  const rays = orders.map((_, i) => {
    const dy = (i - (n - 1) / 2) * 48, dx = side * 64;
    return `<i class="orb-ray" style="--i:${i};width:${Math.hypot(dx, dy).toFixed(1)}px;transform:rotate(${Math.atan2(dy, dx).toFixed(4)}rad)"></i>`;
  }).join('');
  const menu = ui.orbOpen && !ui.order ? `<div class="orb-menu ${side > 0 ? 'right' : 'left'}">${rays}
      ${orders.map((o, i) => `<button class="orb-item" style="--i:${i};--y:${(i - (n - 1) / 2) * 48}px" ${act('orb-order', { kind: o.kind })}>${icon(o.icon, 17)}<span>${o.label}</span></button>`).join('')}
    </div>` : '';
  return `${top}${ui.order ? '' : `<div class="orb-wrap ${ui.orbOpen ? 'open' : ''}"><button class="orb" ${act('orb-toggle')} aria-label="Befehle">${icon(ui.orbOpen ? 'close' : 'fighter', 20)}</button>${menu}</div>`}`;
}

/** Kampfunfähiges Schiff: wer es holt – oder dass ein Schlepper fehlt (mit Kaufknopf) */
function towBox(state: GameState, s: Ship): string {
  if (!s.disabled) return '';
  const tug = tugFor(state, s.id);
  const any = state.ships.some((x) => SHIP_MAP[x.cls].role === 'tug');
  const txt = tug ? `${esc(tug.name)} ${tug.tow!.stage === 'tow' ? 'schleppt es heim' : tug.tow!.stage === 'hook' ? 'koppelt gerade an' : 'ist unterwegs'}. An der Heimatstation wird es aus Hüllenteilen repariert und arbeitet danach weiter.`
    : any ? 'Alle Bergungsschlepper sind beschäftigt – es kommt als Nächstes dran.'
    : 'Manövrierunfähig. Nur ein Bergungsschlepper (Manticore) bringt es zur Reparatur nach Hause.';
  return `<div class="box warn-box" style="margin:0 0 12px;padding:10px 12px;border-color:#ff7a66"><div class="small" style="margin:0 0 ${tug || any ? 0 : 8}px">${icon('warn', 15)} <b>Kampfunfähig.</b> ${txt}</div>${tug || any || !state.stations[0] ? '' : `<button class="btn small amber" ${act('buyship-modal', { st: s.home || state.stations[0].id, role: 'fighter', cls: 'manticore' })}>${icon('wrench', 16)}Bergungsschlepper kaufen · ${fmtCr(SHIP_MAP.manticore.price)}</button>`}</div>`;
}

/** Fenster eines Bergungsschleppers: Auftrag, Werte, Heimat */
function tugPanel(state: GameState, s: Ship, p: Panel): string {
  const c = SHIP_MAP[s.cls];
  const url = classSpriteUrl(s.cls);
  const home = stationById(state, s.home);
  const t = s.tow ? state.ships.find((x) => x.id === s.tow!.ship) : undefined;
  const waiting = state.ships.filter((x) => x.disabled && !tugFor(state, x.id));
  const hero = `<div class="ship-hero" style="--c:${shipColor(c)}">${url ? `<img src="${url}" alt="">` : `<span class="ship-hero-ic">${icon('wrench', 96)}</span>`}
    <div class="ship-hero-txt"><span class="state ${shipState(s)}"><i></i>${esc(s.status)}</span></div></div>`;
  return sheet(s.name, `${c.name} · Bergungsschlepper`, `
    ${hero}
    <div class="section"><h3>Auftrag</h3><div class="box rows">${t
      ? `<div class="row tap" ${act('open-ship', { id: t.id })}>${icon('wrench', 20)}<div class="grow"><div class="title">${esc(t.name)}</div><div class="sub">${esc(SHIP_MAP[t.cls].name)} · ${esc(sector(t.sector).name)}</div></div>${icon('chev', 20, 'chev')}</div>`
      : `<div class="row">${icon('check', 20)}<div class="grow"><div class="title">Kein Schiff zu bergen</div><div class="sub">Startet von selbst, sobald ein großes Schiff liegen bleibt.</div></div></div>`}</div>
      ${waiting.length ? `<p class="small muted" style="margin:6px 0 0">Warten noch: ${waiting.map((x) => esc(x.name)).join(', ')}</p>` : ''}</div>
    <div class="section"><div class="kv">
      <div><small>Hülle</small><b>${fmtInt(8000)}</b></div>
      <div><small>Tempo</small><b>${fmtNum(c.speed, 1)} km/s <span class="small muted">· mit Last ${fmtNum(c.speed * TOW_SPEED, 1)}</span></b></div>
      <div class="wide"><small>Ausrüstung</small><b style="font-size:15px">${c.parts.filter((x) => /Traktor/.test(x.name)).map((x) => `${x.count} × ${esc(x.name)}`).join('')}</b></div>
    </div>
    <p class="small muted" style="margin:8px 0 0">Holt große Schiffe (L), die nach einem verlorenen Gefecht oder einem Überfall liegen bleiben, über alle Sektoren ab und schleppt sie zu ihrer Heimatstation. Ankoppeln dauert drei Minuten, mit Last fliegt er halb so schnell. ${helpBtn('fighters')}</p></div>
    <div class="section"><h3>Heimatstation</h3><div class="box rows"><div class="row tap" ${act('home-modal', { id: s.id })}>${icon(home ? 'station' : 'fleet', 20)}<div class="grow"><div class="title">${esc(home?.name ?? 'Frei – keiner Station zugeordnet')}</div><div class="sub">${esc(home ? `${sector(home.sector).name} · wartet hier auf den nächsten Einsatz` : 'Wartet, wo der letzte Einsatz endete')}</div></div><span class="small muted">Ändern</span>${icon('chev', 20, 'chev')}</div></div></div>
    <div class="card-actions"><button class="btn" ${act('focus', { kind: 'ship', id: s.id })}>${icon('target', 20)}Auf Karte zeigen</button><button class="btn danger" ${act('ask-sell-ship', { id: s.id })}>Verkaufen</button></div>`,
  { back: !!p.back });
}

/** Raptor: Hangar mit Staffel – einzeln kaufen, auffüllen, automatischer Nachkauf, eine Mamba starten */
function hangarBox(state: GameState, s: Ship): string {
  const w = wingOf(s), price = SHIP_MAP[WING_CLS].price, miss = CARRIER_WING_MAX - w;
  const fill = Math.min(miss, Math.floor(state.credits / price));
  const fleet = state.ships.filter((x) => x.cls === WING_CLS && !x.disabled);
  const coming = fleet.filter((x) => x.combat?.kind === 'dock' && x.combat.carrier === s.id).length;
  return `<div class="section"><h3>Hangar</h3><div class="box rows">
    <div class="row">${icon('fighter', 20)}<div class="grow"><div class="title">${w} von ${CARRIER_WING_MAX} Mambas an Bord${coming ? ` <span class="small muted">· ${coming} im Anflug</span>` : ''}</div>
      <div class="sub wrap">Schwärmen bei Gefechten aus und kämpfen mit (je Mamba Kampfwert ${fmtInt((SHIP_MAP[WING_CLS].combat?.power ?? 0) * 0.8)}). Sie fangen einen Teil des Feuers ab.</div></div>
      <button class="btn small ${miss > 0 && state.credits >= price ? '' : 'disabled'}" ${act('wing-buy', { id: s.id })}>+1 · ${fmtCr(price)}</button></div>
    ${miss > 0 ? `<div class="row">${icon('plus', 20)}<div class="grow"><div class="title">Auffüllen</div><div class="sub wrap">${miss} fehlen · zusammen ${fmtCr(miss * price)}${fill < miss ? ` – das Geld reicht für ${fill}` : ''}</div></div>
      <button class="btn small amber ${fill > 0 ? '' : 'disabled'}" ${act('wing-fill', { id: s.id })}>${fill} kaufen · ${fmtCr(fill * price)}</button></div>` : ''}
    ${toggleRow('Verluste selbst nachkaufen', 'Nach dem Gefecht ersetzt der Träger verlorene Mambas zum Werftpreis, solange das Geld reicht. Steht im Protokoll.', !!s.wingAuto, s.wingAuto ? 'An' : 'Aus', 'wing-auto', { id: s.id })}
    <div class="row">${icon('arrowRight', 20)}<div class="grow"><div class="title">Mamba starten</div><div class="sub wrap">Eine Mamba verlässt den Hangar und fliegt als eigenes Schiff. Eigene Mambas landen über die Befehlskugel („Landen“) oder ihr Fenster.</div></div>
      <button class="btn small ${w > 0 && s.engage == null ? '' : 'disabled'}" ${act('wing-launch', { id: s.id })}>Starten</button></div>
  </div></div>`;
}

/** Mamba: im Hangar eines Trägers landen */
function dockBox(state: GameState, s: Ship): string {
  const carriers = state.ships.filter((x) => x.cls === 'raptor' && !x.disabled);
  if (!carriers.length) return '';
  const going = s.combat?.kind === 'dock' ? s.combat.carrier : '';
  return `<div class="section"><h3>Im Träger landen</h3><div class="box rows">${carriers.map((c) => `<div class="row">${icon('fighter', 20)}<div class="grow"><div class="title">${esc(c.name)}</div><div class="sub">${esc(sector(c.sector).name)} · ${wingOf(c)} von ${CARRIER_WING_MAX} an Bord</div></div>
    <button class="btn small ${going === c.id || wingOf(c) >= CARRIER_WING_MAX ? 'disabled' : ''}" ${act('wing-dock', { id: s.id, carrier: c.id })}>${going === c.id ? 'Im Anflug' : 'Landen'}</button></div>`).join('')}</div>
    <p class="small muted" style="margin:6px 0 0">Die Mamba fliegt zum Träger, landet und kämpft danach als Teil seiner Staffel.</p></div>`;
}

/** Fenster eines Kampfschiffs: Werte, Befehl (Wache, Patrouille, Geleit, Flieg zu), Heimatstation */
function fighterPanel(state: GameState, s: Ship, p: Panel): string {
  const c = SHIP_MAP[s.cls], cb = c.combat!;
  const o = s.combat;
  const url = classSpriteUrl(s.cls);
  const home = stationById(state, s.home);
  const hero = `<div class="ship-hero" style="--c:${shipColor(c)}">${url ? `<img src="${url}" alt="">` : `<span class="ship-hero-ic">${icon('fighter', 96)}</span>`}
    <div class="ship-hero-txt"><span class="state ${shipState(s)}"><i></i>${esc(s.status)}</span></div></div>`;
  return sheet(s.name, `${c.name} · ${cb.type}`, `
    ${hero}
    ${towBox(state, s)}
    <div class="section"><div class="kv">
      <div><small>Kampfwert</small><b>${fmtInt(cb.power)}${hullOf(s) < 1 ? ` <span class="small muted">· ${fmtInt(cb.power * hullOf(s))} jetzt</span>` : ''}</b></div>
      <div><small>Hülle</small><b class="${hullOf(s) < 0.5 ? 'neg' : ''}">${Math.round(hullOf(s) * 100)} % <span class="small muted">von ${fmtInt(cb.hull)}</span></b></div>
      <div><small>Schild</small><b>${fmtInt(cb.shield)}</b></div>
      <div><small>Schaden/s</small><b>${fmtInt(cb.dps)}</b></div>
      <div class="wide"><small>Bewaffnung</small><b style="font-size:15px">${c.size === 'L' || c.size === 'XL' ? c.parts.filter((x) => /Hauptbatterie|turm/.test(x.name)).map((x) => `${x.count} × ${esc(x.name)}`).join(' · ') : `${cb.guns} Pulslaser ${c.size}${cb.turrets ? ` · ${cb.turrets} Puls-Lasertürme M` : ''}`}</b></div>
    </div></div>
    ${s.cls === 'raptor' ? hangarBox(state, s) : ''}
    ${s.cls === WING_CLS ? dockBox(state, s) : ''}
    ${s.cls === 'rattlesnake' ? `<div class="section"><div class="box rows"><div class="row">${icon('target', 20)}<div class="grow"><div class="title">Fernfeuer der Hauptbatterie</div><div class="sub wrap">Beschießt Rotten im selben Sektor schon aus bis zu ${ARTY_R} km Entfernung, bevor sie herankommen – dort kann sie nicht zurückschießen.</div></div></div></div></div>` : ''}
    <div class="section"><h3>Befehl ${helpBtn('fighters')}</h3>
      <p class="small" style="margin:0 0 6px">Aktiv: <b>${esc(combatOrderText(state, o))}</b></p>
      <p class="small muted" style="margin:0">Befehle gibst du auf der Karte: Schiff antippen oder mehrere mit dem Lasso einkreisen (gedrückt halten, bis sich der Ring füllt, dann ziehen) – dann die Kugel neben der Gruppe antippen. Greift Gegner im Wachbereich selbst an; unter 25 % Hülle fliegt es zur Reparatur heim. S- und M-Schiffe können im Gefecht verloren gehen, L und XL bleiben liegen und werden abgeschleppt.</p>
    </div>
    <div class="section"><h3>Heimatstation</h3><div class="box rows"><div class="row tap" ${act('home-modal', { id: s.id })}>${icon(home ? 'station' : 'fleet', 20)}<div class="grow"><div class="title">${esc(home?.name ?? 'Frei – keiner Station zugeordnet')}</div><div class="sub">${esc(home ? `${sector(home.sector).name} · Rückkehr, wenn ein Geleit endet` : 'Hält nach einem Geleit die Position')}</div></div><span class="small muted">Ändern</span>${icon('chev', 20, 'chev')}</div></div></div>
    <div class="card-actions"><button class="btn" ${act('focus', { kind: 'ship', id: s.id })}>${icon('target', 20)}Auf Karte zeigen</button><button class="btn danger" ${act('ask-sell-ship', { id: s.id })}>Verkaufen</button></div>`,
  { back: !!p.back });
}

// ---------- Blätter ----------

export function panelHtml(state: GameState, ui: UIState): string {
  const p = ui.panel;
  if (!p) return '';
  switch (p.type) {
    case 'stations': return stationsPanel(state);
    case 'station': { const st = stationById(state, p.id ?? ''); return st ? stationPanel(state, st, p) : stationsPanel(state); }
    case 'fleet': return fleetPanel(state);
    case 'ship': { const s = state.ships.find((x) => x.id === p.id); return s ? shipPanel(state, s, p) : fleetPanel(state); }
    case 'missions': return missionsPanel(state);
    case 'market': return marketPanel(state, ui);
    case 'ware': return warePanel(state, p.id ?? 'ore', p);
    case 'sector': return sectorPanel(state, p.id ?? 'zhin', p, ui);
    case 'more': return morePanel(state, ui);
    case 'blueprints': return blueprintsPanel(state, ui, p);
    case 'planner': return sheet('Stationsplaner', 'Produktionsketten nach X4', panelHero('planner') + plannerPanel(state, ui));
    case 'news': return sheet('Nachrichten', 'Alle Meldungen', newsBody(state, ui.newsFilter ?? 'all', ui.newsSeenBefore ?? -1));
    case 'ledger': return sheet('Konto', 'Ein- und Ausgänge', ledgerBody(state, ui.ledgerFilter ?? 'all'));
  }
}

function sheet(title: string, eyebrow: string, body: string, opts: { back?: boolean; tabs?: string; right?: string } = {}): string {
  return `<div class="sheet-head">
    ${opts.back ? `<button class="icon-btn" ${act('back')} aria-label="Zurück">${icon('back', 22)}</button>` : ''}
    <h1><span class="eyebrow">${esc(eyebrow)}</span>${esc(title)}</h1>
    ${opts.right ?? ''}
    <button class="icon-btn" ${act('close-panel')} aria-label="Schließen">${icon('close', 22)}</button>
  </div>${opts.tabs ?? ''}<div class="sheet-body">${body}</div>`;
}

/** Kopfbild einer Hauptansicht mit kurzen Kennzahlen darauf (läuft unten in den Hintergrund aus) */
function panelHero(key: string, stats: string[] = []): string {
  const h = PANEL_HERO[key];
  if (!h) return '';
  return `<div class="panel-hero" data-key="hero-${key}"><img src="${h.src}" alt="" decoding="async" style="object-position:${h.pos}">${stats.length ? `<div class="ph-stats">${stats.map((x) => `<span>${x}</span>`).join('')}</div>` : ''}</div>`;
}

// ---- Stationen ----

/** Auslastungsring (SVG) mit Farbe nach Höhe */
function utilRing(u: number, r: number): string {
  const s = r * 2 + 6, C = 2 * Math.PI * r, f = Math.max(0, Math.min(1, u));
  const col = f >= 0.8 ? 'var(--green)' : f >= 0.4 ? 'var(--teal)' : 'var(--amber)';
  return `<svg class="util-ring" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" aria-hidden="true"><circle cx="${s / 2}" cy="${s / 2}" r="${r}" class="bg"/><circle cx="${s / 2}" cy="${s / 2}" r="${r}" class="fg" style="stroke:${col};stroke-dasharray:${(f * C).toFixed(1)} ${C.toFixed(1)}"/></svg>`;
}

function stationsPanel(state: GameState): string {
  const list = state.stations.map((st) => {
    const alerts = stationAlerts(state, st);
    const prods = [...new Set(st.modules.map((m) => MODULE_MAP[m.def]).filter((d) => d?.kind === 'production').map((d) => d!.ware!))];
    return `<div class="row tap st-row" ${act('open-station', { id: st.id, tab: 'overview' })} data-key="${st.id}">
      <span class="st-thumb ${alerts.length ? 'warn' : ''}"><canvas class="st-portrait small" data-st="${st.id}"></canvas>${utilRing(productionUtil(st), 8)}</span>
      <div class="grow"><div class="title">${esc(st.name)}</div>
      <div class="sub wrap">${esc(sector(st.sector).name)} · ${prods.length ? prods.map((id) => esc(WARES[id].name)).join(', ') : 'noch keine Produktion'}</div>
      <div class="pills" style="margin-top:6px">${st.build ? `<span class="pill amber">${icon('wrench', 13)} Bau ${pct(buildProgress(st))}</span>` : ''}
      ${alerts.length ? `<span class="pill amber">${icon('warn', 13)} ${alerts.length} Hinweis${alerts.length === 1 ? '' : 'e'}</span>` : `<span class="pill teal">${icon('check', 13)} ${pct(productionUtil(st))} Auslastung</span>`}</div></div>
      ${icon('chev', 20, 'chev')}</div>`;
  }).join('');
  const building = state.stations.filter((x) => x.build).length;
  const hints = state.stations.reduce((n, x) => n + stationAlerts(state, x).length, 0);
  return sheet('Stationen', `${state.stations.length} Station${state.stations.length === 1 ? '' : 'en'}`, `
    ${panelHero('stations', [`<b>${state.stations.length}</b> Station${state.stations.length === 1 ? '' : 'en'}`, ...(building ? [`<b>${building}</b> im Bau`] : []), hints ? `<b class="warn-text">${hints}</b> Hinweis${hints === 1 ? '' : 'e'}` : 'alles versorgt'])}
    <div class="section"><div class="box rows">${list}</div></div>
    <div class="section"><div class="box rows">${blueprintEntry(state)}</div></div>
    <button class="btn outline-teal block" ${act('place-start')}>${icon('plus', 20)}Neue Station gründen · ${fmtCr(stationCost())}</button>`);
}

function stationPanel(state: GameState, st: Station, p: Panel): string {
  const tab = p.tab ?? 'overview';
  const yardTab = hasYard(st) || !!st.yard?.queue.length || st.queue.some((q) => MODULE_MAP[q.def]?.kind === 'shipyard') || MODULE_MAP[st.build?.def ?? '']?.kind === 'shipyard';
  const tabList = [['overview', yardTab ? 'Info' : 'Übersicht'], ['modules', 'Module'], ['storage', 'Lager'], ['ships', 'Schiffe'], ...(yardTab ? [['yard', 'Werft']] : [])];
  const tabs = `<div class="tabs">${tabList.map(([t, l]) => `<button class="${tab === t ? 'active' : ''}" ${act('station-tab', { tab: t })}>${l}</button>`).join('')}</div>`;
  let body = '';
  if (tab === 'overview') body = stationOverview(state, st);
  else if (tab === 'modules') body = stationModules(state, st);
  else if (tab === 'storage') body = stationStorage(state, st);
  else if (tab === 'yard') body = stationYard(state, st);
  else body = stationShips(state, st);
  const right = `<button class="icon-btn" ${act('focus', { kind: 'station', id: st.id })} aria-label="Auf Karte zeigen">${icon('target', 20)}</button>`;
  return sheet(st.name, sector(st.sector).name, body, { back: !!p.back, tabs, right });
}

function stationOverview(state: GameState, st: Station): string {
  const alerts = stationAlerts(state, st);
  const rates = stationRates(st);
  const util = productionUtil(st);
  const prodMods = new Map<string, { n: number; util: number; stall: string }>();
  for (const m of st.modules) {
    const d = MODULE_MAP[m.def];
    if (d?.kind !== 'production' || !d.ware) continue;
    const e = prodMods.get(d.ware) ?? { n: 0, util: 0, stall: '' };
    e.n++;
    e.util += m.util;
    if (m.stall) e.stall = m.stall;
    prodMods.set(d.ware, e);
  }
  const sun = sector(st.sector).sunlight;
  const prodRows = [...prodMods].map(([id, e]) => {
    const w = WARES[id];
    const u = e.util / e.n;
    const stall = e.stall === 'heat' ? 'überhitzt – Sturmschaden' : e.stall === 'input' ? `wartet auf ${w.inputs.filter((i) => (st.inventory[i.ware] ?? 0) < i.amount).map((i) => WARES[i.ware].name).join(', ')}` : e.stall === 'storage' ? 'Lager voll' : '';
    return `<div class="row tap" ${act('open-ware', { id })}>${wareTile(id)}<div class="grow"><div class="title">${esc(w.name)} <span class="muted small">× ${e.n}</span></div>
      <div class="sub ${stall ? 'warn-text' : ''}">${stall ? esc(stall) : `${fmtInt(outputPerHour(id, sun) * e.n)} / h Nennleistung`}</div>${bar(u, stall ? 'amber' : '')}</div>
      <div class="right"><b>${tw(u, 'pct')}</b><div class="small muted">Auslastung</div></div></div>`;
  }).join('');
  const balance = Object.entries(rates).sort((a, b) => (b[1].prod - b[1].use) - (a[1].prod - a[1].use)).map(([id, r]) => {
    const net = r.prod - r.use;
    return `<div class="row">${wareMark(id)}<div class="grow"><div class="title" style="font-weight:500">${esc(WARES[id].name)}</div><div class="sub">+${fmtInt(r.prod)} / −${fmtInt(r.use)} pro h</div></div>
      <div class="right"><b class="${net >= 0 ? 'pos' : 'neg'}">${net >= 0 ? '+' : '−'}${fmtInt(Math.abs(net))}</b></div></div>`;
  }).join('');
  const stor = storageUse(st).map((s) => `<div><small>${STORAGE_LABEL[s.type]}</small><b>${s.cap ? pct(s.used / s.cap) : '—'}</b>${bar(s.cap ? s.used / s.cap : 0, s.type === 'Liquid' ? 'blue' : s.type === 'Solid' ? 'solid' : '')}<div class="small muted" style="margin-top:4px">${fmtAmount(s.used)} / ${fmtAmount(s.cap)} m³</div></div>`).join('');
  const shipCount = state.ships.filter((s) => s.home === st.id).length;
  const runway = shortestRunway(st);
  const status = alerts.length
    ? `<span class="st-status warn">${icon('warn', 16)}${esc(alerts[0].text.split(': ').slice(1).join(': '))}${alerts.length > 1 ? ` <em>+${alerts.length - 1}</em>` : ''}</span>`
    : runway && runway.seconds < 6 * 3600
      ? `<span class="st-status ${runway.seconds < 3600 ? 'warn' : ''}">${icon('clock', 16)}${esc(WARES[runway.ware].name)} reicht ${fmtDur(runway.seconds)}</span>`
      : `<span class="st-status ok">${icon('check', 16)}Versorgt – keine Engpässe</span>`;
  const value = stationOutputValue(st);
  const hero = `<div class="st-hero"><canvas class="st-portrait" data-st="${st.id}"></canvas>
    <div class="st-hero-l">${utilRing(util, 17)}<div><small>Auslastung</small><b>${tw(util, 'pct')}</b></div></div>
    <div class="st-hero-r"><small>Wertschöpfung</small><b class="${value < 0 ? 'neg' : 'pos'}">${value >= 0 ? '+' : ''}${fmtCr(value)}/h</b></div>
    <div class="st-hero-b">${status}</div></div>`;
  return `
    ${hero}
    ${heatBox(state, st)}
    ${alerts.length > 1 || alerts[0]?.ware ? `<div class="section"><div class="box rows">${alerts.filter((a, i) => i > 0 || a.ware).map((a) => `<div class="row">${icon('warn', 20, a.severity === 'bad' ? 'neg' : 'warn-text')}<div class="grow"><div class="sub wrap" style="color:var(--text)">${esc(a.text.split(': ').slice(1).join(': '))}</div>${a.ware ? `<div class="sub wrap">${esc(hintFor(state, st, a.ware))}</div>` : ''}</div></div>`).join('')}</div></div>` : ''}
    <div class="section"><div class="kv">
      <div><small>Umsatz gesamt</small><b class="pos">${tw(st.income, 'cr')}</b></div>
      <div><small>Einkauf gesamt</small><b>${tw(st.expenses, 'cr')}</b></div>
      <div><small>Module</small><b>${st.modules.length}${st.build || st.queue.length ? ` <span class="small muted">+${(st.build ? 1 : 0) + st.queue.length}</span>` : ''}</b></div>
      <div><small>Schiffe</small><b>${shipCount}</b></div>
    </div></div>
    ${stationTrends(state, st)}
    <div class="section"><h3>Produktion</h3>${prodRows ? `<div class="box rows">${prodRows}</div>` : `<div class="box empty">Noch keine Produktionsmodule.<br><button class="btn primary small" ${act('modal-modules', { st: st.id, cat: 'production' })}>${icon('plus', 18)}Modul einplanen</button></div>`}</div>
    ${balance ? `<div class="section"><h3>Stundenbilanz bei voller Leistung</h3><div class="box rows">${balance}</div></div>` : ''}
    <div class="section"><h3>Lager</h3><div class="kv" style="grid-template-columns:repeat(3,minmax(0,1fr))">${stor}</div></div>
    <div class="section card-actions"><button class="btn" ${act('plan-from-station', { st: st.id })}>${icon('planner', 18)}Im Planer prüfen</button><button class="btn ghost" ${act('rename-modal', { st: st.id })}>Umbenennen</button></div>`;
}

/** Glutsee I: Schutz vor dem Strahlungssturm und Reparatur nach Überhitzung */
function heatBox(state: GameState, st: Station): string {
  if (st.sector !== 'f-glut1') return '';
  if (st.heat) {
    const cost = heatRepairCost(st);
    return `<div class="section"><div class="box heat-box bad"><b>${icon('warn', 18)}Überhitzt</b><p>Der Sturm hat die Station lahmgelegt. Zum Wiederanlauf fehlen noch <b>${fmtInt(st.heat)} Hüllenteile</b> – sie werden aus dem Stationslager genommen, sobald welche da sind.</p><button class="btn small amber ${state.credits >= cost ? '' : 'disabled'}" ${act('heat-buy', { st: st.id })}>Hüllenteile zukaufen · ${fmtCr(cost)}</button></div></div>`;
  }
  const c = stormClock(state.time);
  const cool = st.inventory.superfluidcoolant ?? 0;
  const when = c.active ? `Sturm tobt · noch ${fmtDur(c.left)}` : `Nächster Sturm in ${fmtDur(c.left)}`;
  const n = coolingNeed(st);
  if (!n.prod) return '';
  const rule = `Je ${MANTLE_COVERS} Produktionsmodule ein Kühlmantel, je Modul ${COOLANT_PER_MODULE} Kühlmittel pro Sturm.`;
  if (!n.covered) return `<div class="section"><div class="box heat-box warn"><b>${icon('warn', 18)}${n.mantles ? `Zu wenig Kühlmäntel: ${n.mantles} von ${n.needMantles}` : 'Kein Kühlmantel'}</b><p>${esc(when)}. ${n.prod} Produktionsmodule brauchen ${n.needMantles} Kühlmantel${n.needMantles === 1 ? '' : '/-mäntel'} – sonst überhitzt die Station im Sturm. ${rule} Den Bauplan verkauft die Familie Rhak (Ruf 3).</p></div></div>`;
  const ok = cool >= n.coolant;
  return `<div class="section"><div class="box heat-box ${ok ? 'ok' : 'warn'}"><b>${icon(ok ? 'check' : 'warn', 18)}Kühlung ${c.active ? 'arbeitet' : 'bereit'} · ${n.mantles} Kühlmantel${n.mantles === 1 ? '' : '/-mäntel'}</b><p>${esc(when)}. Kühlmittel im Lager: <b>${fmtInt(cool)}</b> von ${fmtInt(n.coolant)} je Sturm${ok ? '' : ' – zu wenig, die Station würde überhitzen'}. Im Sturm liefern Solarkraftwerke 3000 %, Sonnenöfen laden dreimal so schnell.</p></div></div>`;
}

/** Verlaufskachel mit Beschriftung (leer, solange zu wenig Daten da sind) */
function trendCell(state: GameState, spec: ChartSpec): string {
  const sp = sparkline(state, spec, 120, 28);
  return sp ? `<div class="trend"><small>${esc(spec.title)}${spec.kind === 'rate' ? ' / h' : ''}</small>${sp}</div>` : '';
}

function trendSection(cells: string[]): string {
  const t = cells.join('');
  return t ? `<div class="section"><h3>Verlauf (6 h) · antippen für Details</h3><div class="trends">${t}</div></div>` : '';
}

/** Verlauf einer Station: Einnahmen, Ausgaben und Auslastung */
function stationTrends(state: GameState, st: Station): string {
  return trendSection([
    trendCell(state, { key: H.income(st.id), title: 'Einnahmen', sub: st.name, color: '#5fe08a', kind: 'rate', unit: 'cr' }),
    trendCell(state, { key: H.expenses(st.id), title: 'Ausgaben', sub: st.name, color: '#ff9b62', kind: 'rate', unit: 'cr' }),
    trendCell(state, { key: H.util(st.id), title: 'Auslastung', sub: st.name, color: '#3fe0c5', kind: 'level', unit: 'pct' }),
  ]);
}

function hintFor(state: GameState, st: Station, wareId: string): string {
  const w = WARES[wareId];
  if (w.mined) {
    const miners = state.ships.filter((s) => s.home === st.id && SHIP_MAP[s.cls].role === 'miner' && SHIP_MAP[s.cls].storage === w.storage).length;
    const field = sector(st.sector).fields.some((f) => f.ware === wareId);
    if (!storageCap(st)[w.storage]) return `Baue ein ${w.storage === 'Liquid' ? 'Flüssiglager' : 'Feststofflager'} für ${w.name}.`;
    if (!field) return `Kein ${w.name}-Feld in diesem Sektor – kaufe über Händler zu.`;
    return miners ? `${miners} Miner liefern. Mehr Miner erhöhen den Nachschub.` : `Kaufe einen ${w.storage === 'Liquid' ? 'Gas' : 'Mineral'}-Miner für diese Station.`;
  }
  const producer = state.stations.find((x) => x.id !== st.id && x.modules.some((m) => MODULE_MAP[m.def]?.ware === wareId));
  if (producer) return `${producer.name} produziert ${w.name} – ein Transporter kann liefern.`;
  return `Baue eine ${w.name}-Fabrik oder lass Händler zukaufen.`;
}

function stationYard(state: GameState, st: Station): string {
  const sizes = yardSizes(st);
  if (!sizes.size && hasYard(st)) {
    return `<div class="section"><div class="box empty">Die XL-Schiffsfertigung baut Träger und Schlachtschiffe – die kommen mit den Kampfschiffen. Für Miner und Frachter brauchst du eine S/M- oder L-Schiffsfertigung.<br>
      <button class="btn primary small" ${act('modal-modules', { st: st.id, cat: 'shipyard' })}>${icon('yard', 18)}Werftmodul einplanen</button></div></div>`;
  }
  if (!sizes.size) {
    return `<div class="section"><div class="box empty">Diese Station hat noch keine Schiffsfertigung. Sobald das Werftmodul fertig ist, baust du hier Schiffe aus eigenen Waren.<br>
      <button class="btn primary small" ${act('modal-modules', { st: st.id, cat: 'shipyard' })}>${icon('yard', 18)}Werftmodul einplanen</button></div></div>`;
  }
  const y = st.yard;
  const orderOf = (id?: number) => (id ? state.shipOrders?.find((o) => o.id === id) : undefined);
  const jobLabel = (order?: number) => {
    const o = orderOf(order);
    return o ? `Bestellung ${FACTIONS[o.faction].short} · ${fmtCr(o.price)} · Frist ${fmtDur(o.deadline - state.time)}` : 'Für die eigene Flotte';
  };
  const current = y?.build ? (() => {
    const c = SHIP_MAP[y.build.cls];
    const f = 1 - y.build.remaining / y.build.total;
    return `<div class="row build-row locked">${icon('yard', 20, 'muted')}<div class="grow"><div class="title">${esc(c.name)}</div>
      <div class="sub wrap">${esc(jobLabel(y.build.order))}</div>
      <div class="eta-line"><b class="num">Fertig in ${fmtDur(y.build.remaining)}</b><span class="num">${pct(f)}</span></div>${bar(f, 'amber')}</div></div>`;
  })() : '';
  // Voraussichtliche Fertigstellung der Warteschlange (der Reihe nach, sofern Material da ist)
  let etaAcc = y?.build ? y.build.remaining : 0;
  const rows = (y?.queue ?? []).map((j, i) => {
    const c = SHIP_MAP[j.cls];
    const lack = missingFor(st, j.cls);
    const waiting = i === 0 && !y!.build && y!.waiting;
    etaAcc += SHIP_BUILD_TIME[c.size];
    const missing = Object.keys(lack).length > 0;
    return `<div class="row" data-key="yq${j.uid}"><span class="pos-no num">${i + 1}</span><div class="grow"><div class="title">${esc(c.name)}</div>
      <div class="sub wrap">${esc(jobLabel(j.order))}</div>
      <div class="sub wrap">${missing ? 'Fertig frühestens in ' : 'Voraussichtlich fertig in '}<b class="num">${fmtDur(etaAcc)}</b>${missing ? ' – sobald das Material da ist' : ''}</div>
      ${waiting ? `<div class="sub wrap warn-text">${esc(y!.waiting!)}</div>` : ''}
      ${Object.keys(lack).length ? `<div class="flow" style="margin-top:6px">${Object.entries(lack).map(([id, n]) => `<span class="io">${wareMark(id, 7)}<b>${fmtAmount(n)}</b>${esc(WARES[id].name)} fehlt</span>`).join('')}</div>` : ''}</div>
      <button class="icon-btn sm ghost-x" ${act('yard-cancel', { st: st.id, uid: j.uid })} aria-label="Aus der Warteschlange entfernen">${icon('close', 16)}</button></div>`;
  }).join('');
  const cards = SHIP_CLASSES.filter((c) => sizes.has(c.size)).map((c) => {
    const mv = materialValue(c.id);
    const mats = Object.entries(c.materials).map(([id, n]) => {
      const have = st.inventory[id] ?? 0;
      return `<span class="io ${have >= n ? '' : 'lack'}">${wareMark(id, 7)}<b>${fmtAmount(n)}</b>${esc(WARES[id].name)}</span>`;
    }).join('');
    return `<div class="module-card box" data-key="yc${c.id}"><span class="ware-tile" style="--c:${c.combat ? shipColor(c) : '#8fb7c4'}">${icon(shipIcon(c), 18)}</span>
      <div style="min-width:0"><div class="title" style="font-weight:600">${esc(c.name)}</div><div class="small muted">${c.combat ? `${c.size} · ${esc(c.combat.type)} · Kampfwert ${fmtInt(c.combat.power)}` : `${c.size} · ${fmtInt(c.capacity)} m³`} · ${fmtNum(c.speed, 1)} km/s</div></div>
      <div class="flow" style="grid-column:1/-1">${mats}</div>
      <div class="meta" style="grid-column:1/-1"><span>Vorrat für <b>${Math.floor(Math.min(...Object.entries(c.materials).map(([id, n]) => (st.inventory[id] ?? 0) / n)))}×</b></span><span>Material <b>${fmtCr(mv)}</b></span><span>Kaufpreis <b>${fmtCr(c.price)}</b></span><span>Bauzeit <b>${fmtDur(SHIP_BUILD_TIME[c.size])}</b></span></div>
      <div class="actions"><button class="btn small primary" ${act('yard-build', { st: st.id, cls: c.id })}>${icon('plus', 16)}Bauen</button></div></div>`;
  }).join('');
  return `<div class="section"><h3>Fertigung ${helpBtn('yard')}</h3>
    ${current || rows ? `<div class="box rows">${current}${rows}</div>` : '<div class="box empty">Die Werft ist frei. Wähle unten ein Schiff.</div>'}
    <p class="small muted" style="margin:6px 0 0">Gebaut wird aus dem Lager dieser Station. Die Werft hält ihr Material ständig auf Vorrat – deine Transporter und NPC-Händler liefern laufend nach, nicht erst bei einer Bestellung. Wie viel Platz jedes Material bekommt, stellst du im Lager-Reiter ein; größere Lager (M/L) erlauben mehr Schiffe am Stück.</p></div>
    <div class="section"><h3>Schiff bauen</h3><div style="display:grid;gap:10px">${cards}</div></div>`;
}

/** Hinweis, wenn ein Baumaterial an den Märkten in Reichweite knapp ist */
function scarceNote(state: GameState, st: Station, mats: Record<string, number>): string {
  if (st.autoBuyBuild === false) return '';
  const scarce = Object.entries(mats).filter(([id, n]) => (st.buildStore?.[id] ?? 0) + marketSupply(state, id) < n);
  return scarce.length ? `<div class="sub wrap warn-text">Knapp am Markt: ${scarce.map(([id]) => esc(WARES[id].name)).join(', ')} – eigene Produktion hilft</div>` : '';
}

/** Baulager: was für die ganze Bauliste gebraucht wird, was schon da ist und was unterwegs ist */
function buildStoreBox(state: GameState, st: Station): string {
  const demand = buildDemand(st);
  const store = st.buildStore ?? {};
  const ids = [...new Set([...Object.keys(demand), ...Object.keys(store).filter((id) => store[id] >= 0.5)])].sort((a, b) => WARES[a].name.localeCompare(WARES[b].name, 'de'));
  const own = st.autoBuyBuild === false;
  const rows = ids.map((id) => {
    const need = demand[id] ?? 0;
    const have = store[id] ?? 0;
    const way = need > have ? Math.min(need - have, incoming(state, st.id, id)) : 0;
    const f = need > 0 ? Math.min(1, have / need) : 1;
    const done = have >= need - 0.5;
    const lim = buildMoveLimits(st, id);
    const local = st.inventory[id] ?? 0;
    const canMove = lim.toBuild >= 0.5 || lim.toStation >= 0.5;
    return `<div class="row" data-key="bs-${id}">${wareMark(id, 9)}<div class="grow"><div class="title">${esc(WARES[id].name)}</div>
      <div class="sub wrap ${done ? '' : 'warn-text'}"><b class="num">${fmtAmount(have)}</b> von <b class="num">${fmtAmount(need)}</b> vorhanden${way >= 0.5 ? ` · ${fmtAmount(way)} unterwegs` : ''}${need < have - 0.5 ? ` · ${fmtAmount(have - need)} übrig` : ''}</div>
      ${local >= 0.5 ? `<div class="sub wrap">Im Stationslager: ${fmtAmount(local)}</div>` : ''}${bar(f, done ? '' : 'amber')}</div>
      ${canMove ? `<button class="btn small" ${act('build-move-open', { st: st.id, ware: id })}>Umladen</button>` : ''}</div>`;
  }).join('');
  return `<div class="box buildstore" style="margin-bottom:10px"><div class="row" style="padding-bottom:4px">${icon('box', 20, 'muted')}<div class="grow"><div class="title">Baulager ${helpBtn('buildstore')}</div>
      <details class="job-more"><summary>Wie funktioniert das Baulager?</summary><p>Schiffe liefern das Baumaterial hierher – auch ohne Dock. Ware aus dem eigenen Stationslager lädst du mit „Umladen“ selbst hin und her. Fehlt etwas, bleibt der Bau beim erreichten Prozentwert stehen und läuft mit jeder Lieferung weiter.</p></details></div></div>
    ${rows ? `<div class="rows">${rows}</div>` : '<p class="small muted" style="margin:4px 14px 0">Leer – es wird gerade kein Material gebraucht.</p>'}
    <div style="padding:8px 14px 12px"><label class="check"><input type="checkbox" data-change="auto-buy-build" data-st="${st.id}" ${own ? '' : 'checked'}> NPC-Händler und Markteinkäufe dürfen liefern</label>
    <p class="small muted" style="margin:4px 0 0">${own ? 'Nur eigenes Material: Das Baulager nimmt nur Ware aus deinen Stationen an (eigene Transporter, Lieferreihenfolge, Umladen aus dem Stationslager).' : 'NPC-Händler bringen Material und werden bei Lieferung bezahlt; deine Transporter kaufen es auch am Markt. Eigene Stationen liefern immer mit.'}</p></div></div>`;
}

function stationModules(state: GameState, st: Station): string {
  // Laufender Bau ist fest, geplante Positionen lassen sich verschieben
  let eta = st.build ? st.build.remaining : 0;
  let total = 0;
  const slot = (at: number) => `<div class="insert-slot"><button ${act('modal-modules', { st: st.id, cat: 'production', at })} aria-label="Modul an Position ${at + 1} einfügen" title="Hier einfügen">${icon('plus', 14)}</button></div>`;
  const rows = st.queue.map((x, i) => {
    const d = MODULE_MAP[x.def];
    const startIn = eta;
    eta += d.buildTime;
    total += x.paid > 0 ? 0 : d.cost;
    const lead = d.kind === 'production' && d.ware ? wareTile(d.ware) : `<span class="ware-tile" style="--c:#8fb7c4">${icon(moduleIcon(d.kind), 18)}</span>`;
    return `${slot(i)}<div class="row build-row" data-uid="${x.uid}" data-key="q${x.uid}">
      <button class="drag-handle" data-drag-handle aria-label="Position ${i + 1} verschieben">${icon('more', 18)}</button>
      <span class="pos-no num">${i + 1}</span>${lead}
      <div class="grow"><div class="title two-lines" style="font-weight:600">${esc(d.name)}</div>
        <div class="sub wrap">${x.paid > 0 ? 'bezahlt' : `Material ca. ${fmtCr(d.cost)}`} · ${fmtDur(d.buildTime)} · Start frühestens in ${fmtDur(startIn)}</div>${x.paid > 0 ? '' : scarceNote(state, st, d.materials)}</div>
      <div class="row-tools">
        <button class="icon-btn sm" ${act('q-move', { st: st.id, uid: x.uid, to: i - 1 })} ${i === 0 ? 'disabled' : ''} aria-label="Nach oben">${icon('up', 16)}</button>
        <button class="icon-btn sm" ${act('q-move', { st: st.id, uid: x.uid, to: i + 1 })} ${i === st.queue.length - 1 ? 'disabled' : ''} aria-label="Nach unten">${icon('down', 16)}</button>
      </div>
      <button class="icon-btn sm ghost-x" ${act('cancel-q', { st: st.id, uid: x.uid })} aria-label="Position entfernen">${icon('close', 16)}</button></div>`;
  }).join('');
  const build = st.build ? (() => {
    const b = st.build;
    const d = MODULE_MAP[b.def];
    const f = buildProgress(st);
    const mats = Object.entries(d.materials);
    const lack = b.paid > 0 ? [] : mats.filter(([id, n]) => (b.used?.[id] ?? 0) < n - 0.5 && (st.buildStore?.[id] ?? 0) < 0.5);
    const status = st.waiting === 'material'
      ? `<div class="sub wrap warn-text">Bau ${pct(f)} · wartet auf ${esc(lack.map(([id]) => WARES[id].name).join(', ') || 'Material')}</div>`
      : `<div class="sub">Bau ${pct(f)} · noch ca. ${fmtDur(b.remaining)}</div>`;
    const chips = b.paid > 0 ? '' : `<div class="flow" style="margin-top:6px">${mats.map(([id, n]) => {
      const used = Math.min(n, b.used?.[id] ?? 0);
      return `<span class="io ${lack.some(([x]) => x === id) ? 'lack' : ''}">${wareMark(id, 7)}<b class="num">${fmtAmount(used)}/${fmtAmount(n)}</b>${esc(WARES[id].name)}</span>`;
    }).join('')}</div>`;
    return `<div class="row build-row locked">${icon('lock', 18, 'muted')}${d.ware ? wareTile(d.ware) : `<span class="ware-tile" style="--c:#8fb7c4">${icon(moduleIcon(d.kind), 18)}</span>`}
      <div class="grow"><div class="title two-lines">${esc(d.name)}</div>${status}</div>
      <button class="icon-btn sm ghost-x" ${act('cancel-build', { st: st.id })} aria-label="Bau abbrechen" title="Bau abbrechen – verbautes Material geht ins Baulager zurück">${icon('close', 16)}</button>
      <div class="build-detail">${chips}${bar(f, 'amber')}</div></div>`;
  })() : '';
  const groups = new Map<string, { n: number; uids: number[]; util: number }>();
  for (const m of st.modules) {
    const g = groups.get(m.def) ?? { n: 0, uids: [], util: 0 };
    g.n++;
    g.uids.push(m.uid);
    g.util += m.util;
    groups.set(m.def, g);
  }
  const built = [...groups].map(([def, g]) => {
    const d = MODULE_MAP[def];
    const lead = d.kind === 'production' && d.ware ? wareTile(d.ware) : `<span class="ware-tile" style="--c:#8fb7c4">${icon(moduleIcon(d.kind), 18)}</span>`;
    const sub = d.kind === 'production' ? `${pct(g.util / g.n)} Auslastung` : d.kind === 'storage' ? `${fmtInt((d.capacity ?? 0) * g.n)} m³ ${STORAGE_LABEL[d.storage!]}` : d.kind === 'habitat' ? `${fmtInt((d.housing ?? 0) * g.n)} Bewohner` : d.kind === 'dock' ? 'M- und S-Schiffe' : d.kind === 'pier' ? 'L-Schiffe' : d.kind === 'shipyard' ? (d.yardSize === 'XL' ? 'Für Träger und Schlachtschiffe (kommen mit Kampfschiffen)' : d.yardSize === 'L' ? 'Baut L-Schiffe' : 'Baut S- und M-Schiffe · Dock für S/M') : 'Verbindet alle Module';
    const util = d.kind === 'production' ? g.util / g.n : -1;
    const artKey = d.kind === 'production' ? productionKind(d.ware) : d.kind === 'storage' ? d.storage ?? 'Container' : d.kind === 'shipyard' ? 'yard_' + (d.yardSize ?? 'M') : d.kind;
    const url = shipArt() === 'vector' ? undefined : moduleSpriteUrl(artKey);
    return `<div class="mod-tile ${d.kind}">${url ? `<span class="mod-pic"><img src="${url}" alt="" loading="lazy" decoding="async">${d.kind === 'production' && d.ware ? wareMark(d.ware, 8) : ''}</span>` : lead}<div class="mod-n num">×${g.n}</div>
      <div class="mod-name two-lines">${esc(d.name)}</div><div class="mod-sub">${esc(sub)}</div>
      ${util >= 0 ? bar(util, util < 0.4 ? 'amber' : '') : ''}
      ${d.kind !== 'core' ? `<button class="icon-btn sm mod-del" ${act('ask-demolish', { st: st.id, uid: g.uids[g.uids.length - 1] })} aria-label="Modul abreißen">${icon('trash', 15)}</button>` : ''}</div>`;
  }).join('');
  const needDock = !hasDockFor(st, 'M') && !st.queue.some((q) => q.def === 'dock_m') && st.build?.def !== 'dock_m';
  const cap = storageCap(st);
  const isContainer = (def?: string) => !!def && MODULE_MAP[def]?.kind === 'storage' && MODULE_MAP[def]?.storage === 'Container';
  const needStore = !cap.Container && !st.queue.some((q) => isContainer(q.def)) && !isContainer(st.build?.def);
  // Überblick: gebaut → im Bau → geplant (Pfeile fließen, solange gebaut wird)
  const nBuilt = st.modules.filter((m) => MODULE_MAP[m.def]?.kind !== 'core').length;
  const bd = st.build ? MODULE_MAP[st.build.def] : undefined;
  const stage = `<div class="stage-strip ${st.build ? (st.waiting === 'material' ? 'wait' : 'run') : ''}">
      <div class="stage done"><small>Gebaut</small><b class="num">${nBuilt}</b><span>${nBuilt === 1 ? 'Modul' : 'Module'}</span></div><i class="stage-arrow"></i>
      <div class="stage now"><small>Im Bau</small>${bd ? `<b class="num">${pct(buildProgress(st))}</b><span lang="de">${esc(bd.name)}</span>` : '<b>–</b><span>nichts</span>'}</div><i class="stage-arrow"></i>
      <div class="stage next"><small>Geplant</small><b class="num">${st.queue.length}</b><span>${st.queue.length ? `${fmtCr(total)} · ${fmtDur(eta)}` : 'leer'}</span></div></div>`;
  const summary = '';
  return `
    ${stage}
    ${needDock || needStore ? `<div class="section"><div class="box rows">
      ${needDock ? `<div class="row">${icon('warn', 20, 'warn-text')}<div class="grow"><div class="sub wrap" style="color:var(--text)">Ohne Dock beliefern Schiffe nur das Baulager – Handel und Miner brauchen ein Dock.</div></div><button class="btn small amber" ${act('queue', { st: st.id, def: 'dock_m', at: 0 })}>Dock zuerst</button></div>` : ''}
      ${needStore ? `<div class="row">${icon('warn', 20, 'warn-text')}<div class="grow"><div class="sub wrap" style="color:var(--text)">Energiezellen und Produkte brauchen ein Containerlager.</div></div><button class="btn small amber" ${act('queue', { st: st.id, def: bestStorage(state, 'Container'), at: 0 })}>Lager zuerst</button></div>` : ''}
    </div></div>` : ''}
    <div class="section"><h3>Baureihenfolge ${helpBtn('buildstore')}</h3>
    <div class="card-actions" style="margin-bottom:10px"><button class="btn primary small" ${act('modal-modules', { st: st.id, cat: 'production' })}>${icon('plus', 16)}Modul einplanen</button><button class="btn small" ${act('plan-station', { st: st.id })}>${icon('planner', 16)}Fließdiagramm</button>${blueprintEntry(state, true)}${canUndo() ? `<button class="btn small" ${act('undo')} title="${esc(undoLabel())}">${icon('undo', 16)}Rückgängig</button>` : ''}</div>
    ${summary}
    ${build || rows ? `<div class="box build-list" data-draglist data-st="${st.id}">${build}${rows}${rows ? slot(st.queue.length) : ''}</div>
      <p class="small muted" style="margin:6px 0 0">Am Griff ${icon('more', 12, 'inline')} ziehen oder mit den Pfeilen umsortieren. ${icon('plus', 12, 'inline')} zwischen zwei Positionen fügt dort ein Modul ein. Das laufende Modul ist fest.</p>` : `<div class="box empty">Keine Positionen geplant. Plane Module ein – sie werden der Reihe nach aus dem Material im Baulager gebaut.</div>`}</div>
    <div class="section">${buildStoreBox(state, st)}</div>
    <div class="section"><h3>Gebaute Module</h3>${built ? `<div class="mod-grid">${built}</div>` : '<div class="box empty">Noch nichts gebaut.</div>'}</div>`;
}

/** Lieferreihenfolge: wohin die Transporter dieser Station Überschüsse zuerst bringen */
function deliveryPrioBox(state: GameState, st: Station): string {
  const prio = (st.deliveryPrio ?? []).map((id) => stationById(state, id)).filter((x): x is Station => !!x);
  const others = state.stations.filter((x) => x.id !== st.id && !prio.includes(x));
  const surplusWares = stationWares(st).filter((id) => tradeRule(st, id).sell && (st.inventory[id] ?? 0) >= 1);
  const needs = (o: Station) => surplusWares.filter((id) => wanted(state, o, id) >= 1).map((id) => WARES[id].name);
  const rows = prio.map((o, i) => {
    const n = needs(o);
    return `<div class="row" data-key="prio-${o.id}"><span class="pos-no num">${i + 1}</span>${icon(hasYard(o) ? 'yard' : 'station', 18, 'muted')}
      <div class="grow"><div class="title two-lines">${esc(o.name)}</div><div class="sub wrap">${n.length ? 'braucht: ' + esc(n.join(', ')) : 'braucht gerade nichts von hier'}</div></div>
      <div class="row-tools"><button class="icon-btn sm" ${act('prio-move', { st: st.id, id: o.id, d: -1 })} ${i === 0 ? 'disabled' : ''} aria-label="Höher">${icon('up', 16)}</button>
      <button class="icon-btn sm" ${act('prio-move', { st: st.id, id: o.id, d: 1 })} ${i === prio.length - 1 ? 'disabled' : ''} aria-label="Tiefer">${icon('down', 16)}</button></div>
      <button class="icon-btn sm ghost-x" ${act('prio-remove', { st: st.id, id: o.id })} aria-label="Aus der Reihenfolge nehmen">${icon('close', 16)}</button></div>`;
  }).join('');
  const last = `<div class="row locked"><span class="pos-no num">${prio.length + 1}</span>${icon('market', 18, 'muted')}<div class="grow"><div class="title">Verkauf zum besten Preis</div><div class="sub wrap">Märkte, NPC-Käufer, Aufträge${prio.length ? ' und nicht eingetragene Stationen' : ' und eigene Stationen – je nach Ertrag'}</div></div></div>`;
  const add = others.length ? `<select class="prio-add" data-change="prio-add" data-st="${st.id}" aria-label="Station hinzufügen"><option value="">+ Station hinzufügen …</option>${others.map((o) => `<option value="${o.id}">${esc(o.name)}</option>`).join('')}</select>` : '';
  const noTrader = state.ships.some((x) => x.home === st.id && SHIP_MAP[x.cls].role === 'trader') ? '' : ' <span class="warn-text">Diese Station hat noch keinen eigenen Transporter.</span>';
  const ownOnly = `<div class="box" style="padding:12px 14px;margin-top:10px"><label class="check"><input type="checkbox" data-change="own-only" data-st="${st.id}" ${st.ownOnly ? 'checked' : ''}> Nur bei eigenen Stationen einkaufen</label>
    <p class="small muted" style="margin:6px 0 0">Die Händler dieser Station kaufen fehlende Waren dann nur bei eigenen Stationen, nicht am Markt.</p></div>`;
  return `<div class="section"><h3>Lieferreihenfolge für Überschüsse ${helpBtn('trade')}</h3><div class="box rows">${rows}${last}</div>${add}${ownOnly}
    <p class="small muted" style="margin:6px 0 0">Die Transporter dieser Station beliefern die Stationen der Reihe nach. Kann eine Station weniger als eine halbe Ladung abnehmen, rutschen sie eine Stufe tiefer – zuletzt wird zum besten Preis verkauft.${noTrader}</p>
    ${prio.length ? `<div class="box" style="padding:12px 14px;margin-top:10px"><label class="check"><input type="checkbox" data-change="prio-npc" data-st="${st.id}" ${st.prioBeforeNpc ? 'checked' : ''}> NPC-Händler erst kaufen lassen, wenn diese Stationen versorgt sind</label>
      <p class="small muted" style="margin:6px 0 0">Ohne Haken kaufen NPC-Händler an dieser Station alles, was zum Verkauf freigegeben ist. Mit Haken bekommen sie eine Ware erst, wenn keine Station der Reihenfolge mehr eine halbe Ladung davon braucht – so geht z. B. jedes Hüllenteil zuerst an die Werft und erst der Rest an NPC-Händler.${st.prioBeforeNpc && noTrader ? ' <span class="warn-text">Ohne eigenen Transporter holt nur ein Transporter der Zielstation die Ware ab.</span>' : ''}</p></div>` : ''}</div>`;
}

function stationStorage(state: GameState, st: Station): string {
  const wares = stationWares(st).sort((a, b) => WARES[a].tier - WARES[b].tier || WARES[a].name.localeCompare(WARES[b].name));
  const cap = storageCap(st);
  const wl = stationWares(st);
  const rows = wares.map((id) => {
    const w = WARES[id];
    const have = st.inventory[id] ?? 0;
    const limit = wareLimit(st, id, cap, wl);
    const rule = tradeRule(st, id);
    const share = storageShare(st, id, wl);
    const reserve = reserveFor(st, id, limit);
    const spark = sparkline(state, { key: H.stock(st.id, id), title: `${w.name} im Lager`, sub: st.name, color: w.color, kind: 'level', unit: 'units' });
    return `<div class="row" data-key="${id}">${wareTile(id)}<div class="grow"><div class="title-line"><div class="title two-lines" style="font-weight:500">${esc(w.name)}</div>${spark}</div>
      <div class="sub wrap">${tw(have, 'amount')} / ${fmtAmount(limit)} · ${Math.round(share.share * 100)} %${share.auto ? ' auto' : ''}${reserve ? ` · Reserve ${fmtAmount(reserve)}` : ''}${rule.buy && rule.price != null ? ` · Kauf bis ${fmtCr(rule.price)}` : ''}${rule.sell && rule.sellPrice != null ? ` · Verkauf ab ${fmtCr(rule.sellPrice)}` : ''}</div>${bar(limit ? have / limit : 0, w.storage === 'Liquid' ? 'blue' : w.storage === 'Solid' ? 'solid' : '')}
      <div class="row-links"><button class="linkish" ${act('storage-open', { st: st.id, ware: id })}>Lager einstellen</button>${w.storage === 'Container' ? `<button class="linkish" ${act('sell-open', { st: st.id, ware: id })}>Verkaufen …</button>` : ''}${w.storage === 'Container' ? `<button class="linkish" ${act('buy-open', { st: st.id, ware: id })}>Einkaufen …</button>` : ''}</div></div>
      <div class="toggle"><button class="buy ${rule.buy ? 'on' : ''}" ${act('trade-toggle', { st: st.id, ware: id, k: 'buy' })} aria-pressed="${rule.buy}">Kauf</button><button class="sell ${rule.sell ? 'on' : ''}" ${act('trade-toggle', { st: st.id, ware: id, k: 'sell' })} aria-pressed="${rule.sell}">Verkauf</button></div></div>`;
  }).join('');
  return `<p class="lead">Kauf: Händler und deine Transporter liefern an. Verkauf: Überschüsse werden abgegeben, die Reserve bleibt für die eigene Produktion.</p>
    ${deliveryPrioBox(state, st)}
    <div class="section"><h3>Waren im Lager ${helpBtn('storage')}</h3><div class="box rows">${rows || '<div class="empty">Das Lager ist leer.</div>'}</div>
      <div class="card-actions" style="margin-top:8px"><button class="btn small" ${act('buy-open', { st: st.id, ware: '' })}>${icon('trader', 16)}Ware einkaufen …</button><button class="btn small" ${act('sell-open', { st: st.id, ware: 'energycells' })}>${icon('market', 16)}Ware verkaufen …</button></div>
      <p class="small muted" style="margin:6px 0 0">Kauf- und Verkaufsorder einer Ware können gleichzeitig laufen – günstig einkaufen, teurer verkaufen: deine Station wird zum Handelsplatz.</p></div>
    <p class="small muted">Ohne Einstellung teilen sich alle Waren einer Lagerart den Platz gleichmäßig („auto“). Eingestellte Anteile gehen vor, der Rest wird verteilt.</p>`;
}

/** Zustand eines Schiffs als Farbe: arbeitet (grün), unterwegs (türkis), wartet/untätig (gelb) */
function shipState(s: Ship): 'work' | 'move' | 'wait' {
  // Kampfschiffe: im Einsatz (Wache, Patrouille, Geleit), solange sie nicht zu einem neuen Ort fliegen
  if (s.combat) return s.combat.kind === 'move' && !s.path.length ? 'wait' : s.combat.kind === 'move' ? 'move' : 'work';
  if (s.phase === 'idle' || s.phase === 'waiting') return 'wait';
  if (s.phase === 'mining' || s.phase === 'unloading' || s.phase === 'selling' || s.phase === 'docking' || s.phase === 'surveying') return 'work';
  return 'move';
}

/** Füllstand des Laderaums (0 … 1) */
function cargoFill(s: Ship): number {
  if (!s.cargo) return 0;
  return Math.min(1, (s.cargo.amount * (WARES[s.cargo.ware]?.volume ?? 1)) / Math.max(1, SHIP_MAP[s.cls].capacity));
}

/** Bild des Schiffs (oder Symbol, falls es keins gibt) mit Rollenfarbe */
function shipThumb(s: Ship, size = 'm'): string {
  const c = SHIP_MAP[s.cls], url = classSpriteUrl(s.cls);
  return `<span class="ship-thumb ${size}" style="--c:${shipColor(c)}">${url ? `<img src="${url}" alt="" loading="lazy" decoding="async">` : icon(shipIcon(c), 18)}<i class="dot ${shipState(s)}"></i></span>`;
}

function shipRow(_state: GameState, s: Ship): string {
  const c = SHIP_MAP[s.cls];
  const fill = cargoFill(s);
  return `<div class="row tap ship-row" ${act('open-ship', { id: s.id })} data-key="${s.id}">
    ${shipThumb(s)}
    <div class="grow"><div class="title">${esc(s.name)}</div><div class="sub wrap"><span class="muted">${esc(c.name)}</span> · ${esc(s.status)}</div>
      ${s.cargo ? `<div class="cargo-line"><span class="cbar"><i style="width:${Math.max(4, Math.round(fill * 100))}%;--c:${WARES[s.cargo.ware].color}"></i></span><span>${fmtAmount(s.cargo.amount)} ${esc(WARES[s.cargo.ware].name)}</span></div>` : ''}</div>
    ${icon('chev', 20, 'chev')}</div>`;
}

const REST_LABEL: Record<RestAction, string> = { auto: 'Automatisch', topup: 'Nachfüllen', sell: 'Verkaufen', wait: 'Warten' };
const REST_HELP: Record<RestAction, string> = {
  auto: 'Rechnet bei jeder Restladung selbst: Wird dieselbe Ware weiter gebraucht, füllt er nach. Braucht die Station dringender etwas anderes, wartet er kurz oder verkauft – je nachdem, was schneller ist. Bleibt zweimal in Folge ein Rest, verkauft er (Überförderung).',
  topup: 'Der Rest bleibt an Bord, der Miner baut nur den freien Laderaum ab und bringt beim nächsten Mal eine volle Ladung. Kostet keine Zeit, bindet ihn aber an diese Ware.',
  sell: 'Der Rest wird immer beim besten erreichbaren Käufer verkauft. Macht den Miner zur kleinen Geldquelle, kostet aber einen Umweg.',
  wait: 'Der Miner wartet am Dock, bis der Verbrauch Platz macht. Fördert auch nicht für den Markt, wenn alles voll ist.',
};

/** Kurze Zeiten sekundengenau (m:ss), damit sich die Wege vergleichen lassen */
function fmtSecs(sec: number): string {
  if (sec >= 600) return fmtDur(sec);
  const t = Math.round(sec);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} min`;
}

/** Restladung: Einstellung und Fallbetrachtung der letzten Entscheidung */
function restSection(state: GameState, s: Ship): string {
  const mode = restMode(s);
  const pills = (Object.keys(REST_LABEL) as RestAction[]).map((k) => `<button class="pill ${mode === k ? 'teal' : ''}" ${act('miner-rest', { id: s.id, v: k })}>${REST_LABEL[k]}</button>`).join('');
  const c = s.lastRest;
  let casebox = '<p class="small muted" style="margin:8px 0 0">Noch keine Restladung – das Lager hatte bisher immer Platz.</p>';
  if (c) {
    const w = WARES[c.ware];
    const opt = (k: RestCase['choice'], label: string, cost: string | null, note = '') => `<div class="rest-opt ${c.choice === k ? 'on' : ''} ${cost == null ? 'off' : ''}">
      <span class="rest-k">${c.choice === k ? icon('check', 14) : ''}${label}</span><span class="rest-v">${cost ?? 'nicht möglich'}</span>${note ? `<span class="rest-n">${note}</span>` : ''}</div>`;
    casebox = `<div class="rest-case">
      <div class="small muted">Letzte Restladung · vor ${fmtDur(Math.max(0, state.time - c.t))}</div>
      <div class="rest-head">${wareMark(w.id, 9)}<b>${fmtAmount(c.amount)} ${esc(w.name)}</b> → <b class="pos">${REST_LABEL[c.choice]}</b></div>
      <p class="small" style="margin:4px 0 10px;color:var(--text-2)">${esc(c.reason)}</p>
      ${opt('topup', 'Nachfüllen', c.topup == null ? null : '± 0:00 min', c.topup == null ? '' : `spart ${fmtSecs(c.topupSaves)} Abbau`)}
      ${opt('wait', 'Warten', c.wait == null ? null : `ca. ${fmtSecs(c.wait)}`, c.wait == null ? 'Station verbraucht die Ware nicht' : 'bis der Verbrauch Platz macht')}
      ${opt('sell', 'Verkaufen', c.sell == null ? null : `ca. ${fmtSecs(c.sell)}`, c.sell == null ? 'kein Käufer erreichbar' : `Umweg${c.wait != null ? ' + Menge später neu fördern' : ''} · Erlös ${fmtCr(c.sellValue)}`)}
    </div>`;
  }
  const streak = (s.restStreak ?? 0) >= 2 ? `<p class="small warn-text" style="margin:8px 0 0">${s.restStreak}× in Folge ein Rest: Die Miner dieser Station fördern mehr, als verbraucht wird.</p>` : '';
  return `<div class="section"><h3>Restladung ${helpBtn('miners')}</h3><div class="pills">${pills}</div>
    <p class="small muted" style="margin:8px 0 0">${REST_HELP[mode]}</p>${streak}${casebox}</div>`;
}

function stationShips(state: GameState, st: Station): string {
  const ships = state.ships.filter((s) => s.home === st.id);
  return `<div class="section">${ships.length ? `<div class="box rows">${ships.map((s) => shipRow(state, s)).join('')}</div>` : '<div class="box empty">Dieser Station sind keine Schiffe zugeteilt.</div>'}</div>
    <div class="card-actions"><button class="btn primary" ${act('buyship-modal', { st: st.id, role: 'miner' })}>${icon('miner', 20)}Miner kaufen</button><button class="btn" ${act('buyship-modal', { st: st.id, role: 'trader' })}>${icon('trader', 20)}Transporter</button><button class="btn" ${act('buyship-modal', { st: st.id, role: 'fighter' })}>${icon('fighter', 20)}Kampf</button></div>`;
}

// ---- Flotte ----

function fleetPanel(state: GameState): string {
  const miners = state.ships.filter((s) => SHIP_MAP[s.cls].role === 'miner');
  const traders = state.ships.filter((s) => SHIP_MAP[s.cls].role === 'trader');
  const fighters = state.ships.filter((s) => SHIP_MAP[s.cls].role === 'fighter');
  const home = state.stations[0]?.id ?? '';
  return sheet('Flotte', `${state.ships.length} Schiffe`, `
    ${panelHero('fleet', [`<b>${miners.length}</b> Miner`, `<b>${traders.length}</b> Transporter`, ...(fighters.length ? [`<b>${fighters.length}</b> Kampfschiffe`] : []), `<b>${state.ships.filter((x) => shipState(x) === 'move').length}</b> unterwegs`])}
    <div class="section"><h3>Miner</h3>${miners.length ? `<div class="box rows">${miners.map((s) => shipRow(state, s)).join('')}</div>` : '<div class="box empty">Keine Miner.</div>'}</div>
    <div class="section"><h3>Transporter</h3>${traders.length ? `<div class="box rows">${traders.map((s) => shipRow(state, s)).join('')}</div>` : '<div class="box empty">Noch keine Transporter. Sie verkaufen Überschüsse und versorgen Stationen untereinander.</div>'}</div>
    <div class="section"><h3>Kampfschiffe</h3>${fighters.length ? `<div class="box rows">${fighters.map((s) => shipRow(state, s)).join('')}</div>` : '<div class="box empty">Noch keine Kampfschiffe. Sie bewachen Stationen, patrouillieren und begleiten Frachter – Werft oder Schiff kaufen → „Kampf“.</div>'}</div>
    <button class="btn primary block" ${act('buyship-modal', { st: home, role: 'all' })}>${icon('plus', 20)}Schiff kaufen</button>`);
}

/**
 * Wie der Lohn zu verstehen ist: Er ersetzt den Verkauf (die Ware geht an den Auftrag, nicht zusätzlich an den Markt)
 * und wird anteilig mit jeder Lieferung gezahlt – im Vergleich zum Marktwert am Ziel.
 */
function contractPayNote(state: GameState, c: Contract): string {
  const key = c.market ?? c.sector;
  const market = c.amount * marketPrice(state, key, c.ware);
  const more = c.reward - market;
  const paid = c.paid ?? 0;
  return `Lohn = Gesamtpreis für alle ${fmtInt(c.amount)} Einheiten statt Marktverkauf (dort gerade ca. ${fmtCr(market)}${more > 0 ? `, also ${fmtCr(more)} mehr` : ''}). Gezahlt wird mit jeder Lieferung${paid > 0 ? ` – bisher ${fmtCr(paid)} erhalten` : ''}.`;
}

/** Fahrt in Worten: „Kauf 1.350 Energiezellen · Zhin-Handelsposten → Station Alpha“ */
function jobText(state: GameState, j: NonNullable<Ship['job']>): { title: string; sub: string } {
  const c = j.contract != null ? state.contracts.find((x) => x.id === j.contract) : undefined;
  const w = WARES[j.ware].name;
  if (j.explore) return { title: 'Station erfassen', sub: `${endpointName(state, j.to)} anfliegen` };
  if (j.hold) return { title: `Kauf in den Laderaum: ${fmtAmount(j.amount)} ${w}`, sub: `bei ${endpointName(state, j.from)}, danach warten` };
  if (j.fromHold) return { title: `Laderaum verkaufen: ${w}`, sub: `an ${endpointName(state, j.to)}` };
  const verb = c ? 'Lieferauftrag' : j.from.kind === 'market' && j.to.kind === 'station' ? 'Einkauf' : j.from.kind === 'station' && j.to.kind === 'market' ? 'Verkauf' : j.from.kind === 'market' && j.to.kind === 'market' ? 'Handel' : 'Transport';
  return { title: `${verb}: ${fmtAmount(j.amount)} ${w}`, sub: `${endpointName(state, j.from)} → ${endpointName(state, j.to)}` };
}

/** Warteschlange eines Transporters: laufende Fahrt, erteilte Befehle (umsortieren, streichen) und neue einreihen */
function orderQueue(state: GameState, s: Ship): string {
  const list = s.orders ?? [];
  const cur = s.job ? jobText(state, s.job) : null;
  const curRow = cur
    ? `<div class="row">${icon('trader', 20)}<div class="grow"><div class="title two-lines">${esc(cur.title)}</div><div class="sub wrap">${esc(cur.sub)} · <b>läuft</b>${s.job!.stage === 'deliver' ? ' (beladen)' : ''}</div></div>${s.job!.stage === 'pickup' && !s.cargo ? `<button class="icon-btn" ${act('order-cancel', { id: s.id })} aria-label="Fahrt abbrechen">${icon('close', 18)}</button>` : ''}</div>`
    : `<div class="row">${icon('info', 20)}<div class="grow"><div class="sub wrap">${esc(s.status)}</div></div></div>`;
  const rows = list.map((o, i) => {
    const t = jobText(state, o);
    return `<div class="row" data-key="o${i}"><span class="num muted" style="width:18px;text-align:center">${i + 1}</span><div class="grow"><div class="title two-lines">${esc(t.title)}</div><div class="sub wrap">${esc(t.sub)}</div></div>
      ${i > 0 ? `<button class="icon-btn" ${act('order-up', { id: s.id, i })} aria-label="Nach vorn">${icon('up', 18)}</button>` : ''}
      <button class="icon-btn" ${act('order-del', { id: s.id, i })} aria-label="Streichen">${icon('close', 18)}</button></div>`;
  }).join('');
  const home = stationById(state, s.home);
  const sellWare = home ? Object.keys(home.inventory).filter((id) => WARES[id]?.storage === SHIP_MAP[s.cls].storage && sellableStock(home, id) >= 1).sort((a, b) => (home.inventory[b] ?? 0) * WARES[b].price.avg - (home.inventory[a] ?? 0) * WARES[a].price.avg)[0] : undefined;
  const deliveries = state.contracts.filter((c) => isDelivery(c) && (c.status === 'offer' || c.status === 'active'));
  return `<div class="section"><h3>Warteschlange${list.length ? ` · ${list.length}` : ''}</h3><div class="box rows">${curRow}${rows}</div>
    <p class="small muted" style="margin:8px 0">Befehle arbeitet das Schiff der Reihe nach ab, danach geht es im gewählten Modus weiter.</p>
    <div class="pills">
      ${expectedCargo(s) ? `<button class="pill teal" ${act('hold-sell-modal', { id: s.id })}>${icon('plus', 14)}Laderaum verkaufen (${fmtAmount(expectedCargo(s)!.amount)} ${esc(WARES[expectedCargo(s)!.ware].name)})</button>` : ''}
      ${home ? `<button class="pill" ${act('buy-open', { st: home.id, ware: '', ship: s.id })}>${icon('plus', 14)}Einkauf für ${esc(home.name)}</button>` : ''}
      ${home && sellWare ? `<button class="pill" ${act('sell-open', { st: home.id, ware: sellWare, ship: s.id })}>${icon('plus', 14)}Verkauf</button>` : ''}
      ${deliveries.length ? `<button class="pill" ${act('nav', { tab: 'missions' })}>${icon('plus', 14)}Lieferauftrag (${deliveries.length})</button>` : ''}
    </div></div>`;
}

/** Formular für Handelsroute / Versorgungslinie */
function routeForm(state: GameState, s: Ship): string {
  const c = SHIP_MAP[s.cls];
  const r = s.route;
    const eps: { v: string; label: string }[] = [
      ...state.stations.map((st) => ({ v: 'station:' + st.id, label: st.name })),
      ...knownSectors(state).flatMap((sec) => [
        { v: 'market:' + sec, label: SECTOR_MAP[sec].tradeStation.name + ' (Markt)' },
        // NPC-Stationen: Fabriken (kaufen Vorprodukte, verkaufen ihre Produkte), Werften und andere Abnehmer
        ...sector(sec).npcStations.map((n) => ({ v: `market:${sec}:${n.id}`, label: n.name })),
      ]),
    ];
    const epVal = (ep?: TradeEndpoint) => (ep ? (ep.kind === 'station' ? 'station:' + ep.id : ep.market ? `market:${ep.sector}:${ep.market}` : 'market:' + ep.sector) : '');
    const wares = WARE_IDS.filter((id) => WARES[id].storage === c.storage).sort((a, b) => WARES[a].name.localeCompare(WARES[b].name));
    const sel = (field: string, value: string, opts: { v: string; label: string }[]) =>
      `<select data-change="${field}" data-id="${s.id}">${opts.map((o) => `<option value="${esc(o.v)}" ${o.v === value ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
  return `<div class="form">
          <div class="field"><label>Von</label>${sel('route-from', epVal(r?.from), eps)}</div>
          <div class="field"><label>Nach</label>${sel('route-to', epVal(r?.to), eps)}</div>
          <div class="field"><label>Ware</label>${sel('route-ware', r?.ware ?? '', wares.map((id) => ({ v: id, label: WARES[id].name })))}</div>
          ${r ? `<p class="small muted" style="margin:0">Pendelt dauerhaft: ${esc(epName(state, r.from))} → ${esc(epName(state, r.to))} mit ${esc(WARES[r.ware].name)}. Märkte kaufen und verkaufen zum Tagespreis.</p>` : ''}
          ${r?.alt?.length ? `<p class="small muted" style="margin:0">Weitere Abnehmer: ${r.alt.map((e) => esc(epName(state, e))).join(', ')} – verkauft wird an den, der gerade am besten zahlt.</p>` : ''}
          ${r && r.to.kind === 'market' && relationBonus(state, marketKey(r.to)) > 0 ? `<p class="small pos" style="margin:0">Stammkunde bei ${esc(epName(state, r.to))}: +${Math.round(relationBonus(state, marketKey(r.to)) * 100)} % beim Verkauf</p>` : ''}
          ${r?.minMargin != null ? (() => { const m = routeMargin(state, r); return `<p class="small ${m != null && m < r.minMargin ? 'warn-text' : 'muted'}" style="margin:0">Gewinnschwelle ${Math.round(r.minMargin * 100)} % – darunter ${r.onLow === 'end' ? 'endet die Route' : 'pausiert die Route'}. Gerade ${m == null ? '–' : `${Math.round(m * 100)} %`}. <button class="linkish" ${act('route-margin-off', { id: s.id })}>Schwelle entfernen</button></p>`; })() : ''}
        </div>`;
}

/** Befehle für freie Schiffe: Sektorbefehl (Handel bzw. Abbau), bei Transportern alternativ eine Handelsroute */
function freeOrders(state: GameState, s: Ship): string {
  const c = SHIP_MAP[s.cls];
  const o = s.sectorOrder;
  const secs = knownSectors(state);
  const sec = o?.sector && secs.includes(o.sector) ? o.sector : (secs.includes(s.sector) ? s.sector : secs[0]);
  const sel = (field: string, value: string, opts: { v: string; label: string }[]) =>
    `<select data-change="${field}" data-id="${s.id}">${opts.map((x) => `<option value="${esc(x.v)}" ${x.v === value ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select>`;
  const secOpts = secs.map((id) => ({ v: id, label: SECTOR_MAP[id].name }));
  if (c.role === 'miner') {
    const wares = [...new Set(SECTOR_MAP[sec].fields.filter((f) => WARES[f.ware].storage === c.storage).map((f) => f.ware))];
    const ware = o?.ware && wares.includes(o.ware) ? o.ware : wares[0] ?? '';
    const buyers = ware ? [sec, ...sector(sec).npcStations.filter((n) => n.buys.includes(ware)).map((n) => n.id)].filter((k) => state.markets[k]?.[ware] && knows(state, k)) : [];
    const toOpts = [{ v: '', label: 'Bestbietender im Sektor' }, ...buyers.map((k) => ({ v: k, label: marketInfo(k).name })), ...state.stations.map((st) => ({ v: 'st:' + st.id, label: `${st.name} (eigene Station)` }))];
    return `<div class="section"><h3>Sektorbefehl: Abbau ${helpBtn('ships')}</h3><div class="form">
      <div class="field"><label>Sektor</label>${sel('so-sector', sec, secOpts)}</div>
      <div class="field"><label>Rohstoff</label>${wares.length ? sel('so-ware', ware, wares.map((w) => ({ v: w, label: WARES[w].name }))) : '<p class="small muted" style="margin:0">Kein passendes Feld in diesem Sektor.</p>'}</div>
      <div class="field"><label>Abnehmer</label>${sel('so-to', o?.to ?? '', toOpts)}</div>
      </div><p class="small muted" style="margin:8px 0 0">${o ? `Aktiv: baut ${esc(WARES[o.ware].name)} in ${esc(SECTOR_MAP[o.sector].name)} ab und ${o.to ? `liefert an ${esc(o.to.startsWith('st:') ? stationName(state, o.to.slice(3)) : marketInfo(o.to).name)}` : 'verkauft an den Bestbietenden im Sektor'}.` : 'Noch kein Befehl – wähle Sektor, Rohstoff und Abnehmer.'}</p>
      ${!o && wares.length ? `<button class="btn primary block" style="margin-top:8px" ${act('so-apply', { id: s.id, sec, ware })}>Abbau starten</button>` : ''}</div>`;
  }
  const wares = WARE_IDS.filter((id) => WARES[id].storage === c.storage).sort((a, b) => WARES[a].name.localeCompare(WARES[b].name, 'de'));
  const ware = o?.ware ?? 'energycells';
  return `${orderQueue(state, s)}<div class="section"><h3>Befehl ${helpBtn('ships')}</h3>
    <div class="segment" style="margin-bottom:12px"><button class="${s.mode === 'auto' ? 'on' : ''}" ${act('trader-mode', { id: s.id, mode: 'auto' })}>Sektorhandel</button><button class="${s.mode === 'route' ? 'on' : ''}" ${act('trader-mode', { id: s.id, mode: 'route' })}>Handelsroute</button></div>
    ${s.mode === 'auto' ? `<div class="form">
      <div class="field"><label>Sektor</label>${sel('so-sector', sec, secOpts)}</div>
      <div class="field"><label>Ware</label>${sel('so-ware', ware, wares.map((w) => ({ v: w, label: WARES[w].name })))}</div></div>
      <p class="small muted" style="margin:8px 0 0">${o ? `Aktiv: kauft ${esc(WARES[o.ware].name)} beim günstigsten bekannten Verkäufer in ${esc(SECTOR_MAP[o.sector].name)} und verkauft an den Bestbietenden dort – unabhängig vom Pilotenrang. Angenommene Lieferaufträge erledigt er zuerst.` : 'Noch kein Befehl – wähle Sektor und Ware.'}</p>
      ${!o ? `<button class="btn primary block" style="margin-top:8px" ${act('so-apply', { id: s.id, sec, ware })}>Sektorhandel starten</button>` : ''}` : routeForm(state, s)}
  </div>`;
}

function shipPanel(state: GameState, s: Ship, p: Panel): string {
  const c = SHIP_MAP[s.cls];
  if (c.combat) return fighterPanel(state, s, p);
  if (c.role === 'tug') return tugPanel(state, s, p);
  const rank = pilotRank(s);
  const home = stationById(state, s.home);
  let orders = '';
  if (!home) {
    orders = freeOrders(state, s);
  } else if (c.role === 'miner') {
    const fields = home ? sector(home.sector).fields.filter((f) => WARES[f.ware].storage === c.storage) : [];
    const wares = [...new Set(fields.map((f) => f.ware))];
    orders = `<div class="section"><h3>Abbau</h3><div class="pills">
      <button class="pill ${!s.mineWare ? 'teal' : ''}" ${act('miner-ware', { id: s.id, ware: '' })}>Automatisch nach Bedarf</button>
      ${wares.map((w) => `<button class="pill ${s.mineWare === w ? 'teal' : ''}" ${act('miner-ware', { id: s.id, ware: w })}>${wareMark(w, 8)}${esc(WARES[w].name)}</button>`).join('')}
    </div><p class="small muted" style="margin-top:8px">${wares.length ? 'Automatisch: fördert, was im Lager am knappsten ist – Rohstoffe, auf die Module warten, zuerst. Mehrere Miner teilen sich die Waren so von selbst auf.' : 'Im Heimatsektor gibt es kein passendes Feld für diesen Miner.'}</p></div>
    ${restSection(state, s)}`;
  } else {
    orders = `${orderQueue(state, s)}<div class="section"><h3>Befehl</h3>
      <div class="segment" style="margin-bottom:12px"><button class="${s.mode === 'auto' ? 'on' : ''}" ${act('trader-mode', { id: s.id, mode: 'auto' })}>Stationshandel</button><button class="${s.mode === 'route' ? 'on' : ''}" ${act('trader-mode', { id: s.id, mode: 'route' })}>Versorgungslinie</button></div>
      ${s.mode === 'auto'
        ? `<p class="small muted">Versorgt zuerst die Heimatstation: verkauft ihre Überschüsse und kauft fehlende Eingangswaren und Baumaterial. Angenommene Lieferaufträge erledigt er auch.${state.start ? ` Gehandelt wird nur mit Stationen, die du kennst. Der Pilotenrang bestimmt die Reichweite: Rang ${rank} handelt für die Station ${RANK_RANGE[rank] ? 'im Heimatsektor und in den Nachbarsektoren' : 'nur im Heimatsektor (ab Rang 3 auch in den Nachbarsektoren)'}. Freien Handel zwischen fremden Stationen machen freie Schiffe mit einem Sektorbefehl.` : ''}</p>`
        : routeForm(state, s)}
    </div>`;
  }
  const dockWarn = home && !hasDockFor(home, c.size) ? `<div class="section"><div class="box rows"><div class="row">${icon('warn', 20, 'warn-text')}<div class="grow"><div class="sub wrap" style="color:var(--text)">${esc(home.name)} braucht ${c.size === 'L' ? 'einen Pier' : 'ein Dock'}, damit dieses Schiff andocken kann.</div></div><button class="btn small amber" ${act('queue', { st: home.id, def: c.size === 'L' ? 'pier_l' : 'dock_m' })}>Bauen</button></div></div></div>` : '';
  const url = classSpriteUrl(s.cls), fill = cargoFill(s);
  const hero = `<div class="ship-hero" style="--c:${c.role === 'miner' ? '#ffc45e' : '#5ff0d8'}">${url ? `<img src="${url}" alt="">` : `<span class="ship-hero-ic">${icon(c.role === 'miner' ? 'miner' : 'trader', 96)}</span>`}
    <div class="ship-hero-txt"><span class="state ${shipState(s)}"><i></i>${esc(s.status)}</span>
      <div class="ship-hero-cargo"><small>Laderaum ${Math.round(fill * 100)} %</small><i><b style="width:${Math.round(fill * 100)}%;${s.cargo ? `--c:${WARES[s.cargo.ware].color}` : ''}"></b></i></div></div></div>`;
  return sheet(s.name, c.name, `
    ${hero}
    ${towBox(state, s)}
    ${dockWarn}
    <div class="section"><div class="kv">
      <div><small>Fracht</small><b style="font-size:15px">${s.cargo ? `${fmtAmount(s.cargo.amount)} ${esc(WARES[s.cargo.ware].name)}` : 'leer'}</b></div>
      <div><small>Frachtraum</small><b style="font-size:15px">${fmtInt(c.capacity)} m³ ${esc(STORAGE_LABEL[c.storage])}</b></div>
      <div><small>Fahrten</small><b>${fmtInt(s.trips)}</b></div>
      <div><small>${c.role === 'miner' ? 'Geförderter Wert' : 'Handelsergebnis'}</small><b class="${s.earned >= 0 ? 'pos' : 'neg'}">${fmtCr(s.earned)}</b></div>
      ${c.role === 'trader' ? `<div class="wide"><small>Pilot</small><b style="font-size:15px"><span class="teal-text">${rankStars(rank)}</span> Rang ${rank}${tripsToNextRank(s) != null ? ` · noch ${tripsToNextRank(s)} Fahrten bis Rang ${rank + 1}` : ' · Bestwert'}</b></div>` : ''}
    </div></div>
    ${orders}
    <div class="section"><h3>Heimatstation</h3><div class="box rows"><div class="row tap" ${act('home-modal', { id: s.id })}>${icon(home ? 'station' : 'fleet', 20)}<div class="grow"><div class="title">${esc(home?.name ?? 'Frei – keiner Station zugeordnet')}</div><div class="sub">${esc(home ? `${sector(home.sector).name} · Stationshändler` : 'Sektorbefehle, Routen, Einzelaufträge')}</div></div><span class="small muted">Ändern</span>${icon('chev', 20, 'chev')}</div></div>
      ${home ? `<button class="linkish" style="margin-top:6px" ${act('set-home', { id: s.id, st: '' })}>Zuordnung lösen – Schiff wird frei</button>` : ''}</div>
    <div class="card-actions"><button class="btn" ${act('focus', { kind: 'ship', id: s.id })}>${icon('target', 20)}Auf Karte folgen</button><button class="btn danger" ${act('ask-sell-ship', { id: s.id })}>Verkaufen</button></div>`,
  { back: !!p.back });
}

// ---- Baupläne ----

/** Kaufbare Baupläne (Ruf reicht bei mindestens einem erreichbaren Vertreter) */
export function buyableBlueprints(state: GameState): ModuleDef[] {
  return MODULES.filter((d) => blueprintState(state, d.id) === 'buyable');
}

/** Einstiegszeile zur Baupläne-Übersicht */
function blueprintEntry(state: GameState, compact = false): string {
  const n = buyableBlueprints(state).length;
  if (compact) return `<button class="btn small" ${act('open-blueprints')}>${icon('lock', 16)}Baupläne${n ? ` <span class="count">${n}</span>` : ''}</button>`;
  return `<div class="row tap" ${act('open-blueprints')}><span class="ware-tile" style="--c:#ffb547">${icon('lock', 18)}</span><div class="grow"><div class="title">Baupläne</div>
    <div class="sub wrap">${n ? `${n} bei Vertretern kaufbar` : 'Mehr Ruf schaltet weitere frei'} · ${state.blueprints.length} vorhanden</div></div>${n ? `<span class="pill amber">${n}</span>` : ''}${icon('chev', 20, 'chev')}</div>`;
}

/** Kurzbeschreibung eines Moduls für Listen */
function moduleDesc(d: ModuleDef): string {
  if (d.kind === 'shipyard') return d.yardSize === 'XL' ? 'Werft · für XL-Schiffe (Träger, Schlachtschiffe)' : d.yardSize === 'L' ? 'Werft · baut L-Schiffe' : 'Werft · baut S- und M-Schiffe';
  if (d.kind === 'habitat') return `Wohnen · ${d.housing} Bewohner`;
  if (!d.ware) return '';
  const w = WARES[d.ware];
  const race = raceOf(d);
  return `${GROUP_LABEL[w.group]} · Stufe ${w.tier}${race !== 'split' ? ' · ' + RACE_LABEL[race] : ''}`;
}

/** Wo es den Bauplan gibt – mit Hinfliegen zum nächsten erreichbaren Vertreter */
function vendorLine(state: GameState, d: ModuleDef): string {
  const vs = vendorsFor(d.id);
  if (!vs.length) return '<span class="small muted">Nicht käuflich</span>';
  const reach = vs.filter((v) => vendorOffer(state, v, d.id) !== 'far');
  const places = vs[0].role === 'Handelsvertreter' ? 'jedem Split-Handelsposten' : vs.map(vendorPlace).join(', ');
  const go = reach[0] ?? null;
  return `<span class="small muted" style="flex:1;min-width:0">Bei ${esc(places)}</span>${go ? `<button class="btn small" style="flex:none" ${act('goto-vendor', { id: go.id })}>${icon('arrowRight', 15)}Hinfliegen</button>` : '<span class="small muted" style="flex:none">noch außer Reichweite</span>'}`;
}

function blueprintsPanel(state: GameState, ui: UIState, p: Panel): string {
  const tab = p.tab ?? 'buy';
  const q = ui.search.blueprints ?? '';
  const all = MODULES.filter((d) => d.kind === 'production' || d.kind === 'shipyard');
  const pick = (st: string) => all.filter((d) => blueprintState(state, d.id) === st && matches(q, d.name, d.ware && WARES[d.ware].name, moduleDesc(d))).sort(byName);
  const buy = pick('buyable'), locked = pick('locked'), owned = pick('owned');
  const tabs = `<div class="tabs">${([['buy', 'Kaufbar', buy.length], ['locked', 'Gesperrt', locked.length], ['owned', 'Eigene', owned.length]] as const).map(([t, l, n]) => `<button class="${tab === t ? 'active' : ''}" ${act('station-tab', { tab: t })}>${l} <span class="tab-n">${n}</span></button>`).join('')}</div>`;
  const row = (d: ModuleDef) => {
    const bp = blueprintState(state, d.id);
    const lead = d.ware ? wareTile(d.ware) : `<span class="ware-tile" style="--c:#8fb7c4">${icon(moduleIcon(d.kind), 18)}</span>`;
    const best = bestRepFor(state, d.id);
    const right = bp === 'owned' ? `<span class="pill teal">${icon('check', 13)}</span>`
      : bp === 'buyable' ? `<b class="small" style="white-space:nowrap">${fmtCr(d.blueprintCost)}</b>`
      : `<span class="pill">${icon('lock', 13)} Ruf ${d.repRequired} ${FACTIONS[best.faction].short}</span>`;
    return `<div class="row" data-key="bp-${d.id}" style="flex-wrap:wrap">${lead}<div class="grow"><div class="title two-lines">${esc(d.name)}</div><div class="sub wrap">${esc(moduleDesc(d))}${d.ware ? ` · ${fmtAmount(outputPerHour(d.ware))}/h` : ''}</div></div>
      <div style="width:100%;display:flex;gap:8px;align-items:center;margin-top:8px">${right}${bp === 'owned' ? '' : vendorLine(state, d)}</div></div>`;
  };
  const list = tab === 'buy' ? buy : tab === 'locked' ? locked : owned;
  const empty = q ? `Nichts gefunden für „${esc(q)}“.` : tab === 'buy' ? 'Gerade nichts kaufbar – mehr Ruf oder neue Sektoren schalten Vertreter frei.' : tab === 'locked' ? 'Alle Baupläne freigeschaltet.' : 'Noch keine gekauften Baupläne.';
  const head = `<div class="section"><div class="kv">${metFactions(state).map((f) => `<div><small>Ruf ${esc(FACTIONS[f].short)}</small><b>${fmtNum(state.rep[f], 1)}</b></div>`).join('')}</div>
    <p class="small muted" style="margin:8px 0 0">Baupläne gibt es nur vor Ort: Split-Baupläne bei den Handelsvertretern der Handelsposten, waffennahe Baupläne und Schiffsfertigung bei den Werftvertretern, fremde Bauweisen bei den Gesandtschaften. ${helpBtn('blueprints')} Im freien Planer stehen alle zum Ausprobieren bereit.</p></div>`;
  const body = `${head}${searchBox('blueprints', q, 'Bauplan suchen …')}${list.length ? `<div class="box rows">${list.map(row).join('')}</div>` : `<div class="box empty-search">${empty}</div>`}`;
  return sheet('Baupläne', `${state.blueprints.length} vorhanden`, body, { back: !!p.back, tabs });
}

/** Vertreter an einem Handelsposten oder einer Werft */
function vendorModal(state: GameState, ui: UIState, m: Extract<Modal, { type: 'vendor' }>): string {
  const here = vendorsAt(m.sector, m.npc);
  const v = here.find((x) => x.id === m.vendor) ?? here[0];
  if (!v) return '';
  const q = ui.search.vendor ?? '';
  const place = vendorPlace(v);
  const chooser = here.length > 1 ? `<div class="tabs" style="padding:0 0 12px">${here.map((x) => `<button class="${x.id === v.id ? 'active' : ''}" ${act('vendor-pick', { id: x.id })}>${esc(x.race === 'split' ? x.role : RACE_LABEL[x.race])}</button>`).join('')}</div>` : '';
  const rep = state.rep[v.faction];
  const items = v.sells.map((id) => MODULE_MAP[id]).filter((d) => d && matches(q, d.name, d.ware && WARES[d.ware].name, moduleDesc(d))).sort(byName);
  const rows = items.map((d) => {
    const offer = vendorOffer(state, v, d.id);
    const lack = d.blueprintCost - state.credits;
    const lead = d.ware ? wareTile(d.ware) : `<span class="ware-tile" style="--c:#8fb7c4">${icon(moduleIcon(d.kind), 18)}</span>`;
    const ins = d.ware ? inputsPerHour(d.ware).map((i) => `<span class="io">${wareMark(i.ware, 7)}${esc(WARES[i.ware].name)}</span>`).join('') : '';
    const action = offer === 'owned' ? `<span class="pill teal">${icon('check', 13)} vorhanden</span>`
      : offer === 'buyable' ? `<button class="btn small ${lack > 0 ? 'disabled' : 'amber'}" style="white-space:nowrap" ${act('buy-bp', { def: d.id, vendor: v.id })}>${lack > 0 ? `fehlen ${fmtCr(lack)}` : `Kaufen · ${fmtCr(d.blueprintCost)}`}</button>`
      : `<span class="pill">${icon('lock', 13)} Ruf ${d.repRequired}</span>`;
    return `<div class="row" data-key="vd-${d.id}" style="flex-wrap:wrap">${lead}<div class="grow"><div class="title two-lines">${esc(d.name)}</div><div class="sub wrap">${esc(moduleDesc(d))} · Modul ${fmtCr(d.cost)}</div>
      ${ins ? `<div class="flow" style="margin-top:6px">${ins}</div>` : ''}</div>
      <div style="width:100%;display:flex;justify-content:flex-end;margin-top:8px">${action}</div></div>`;
  }).join('');
  const greet = v.race === 'split'
    ? (v.role === 'Werftvertreter' ? 'Waffen, Schilde, Drohnen – und die Pläne für eine eigene Schiffsfertigung. Nur für Verbündete der Familie.' : 'Die Familien teilen ihr Wissen – mit denen, die ihnen nützen.')
    : `Die ${RACE_LABEL[v.race]} bauen anders. Wer das Vertrauen des Gastgebers genießt, darf ihre Pläne erwerben.`;
  const body = `${chooser}<div class="vendor-head"><span class="ware-tile" style="--c:${FACTIONS[v.faction].color}">${icon('star', 18)}</span><div><b>${esc(v.name)}</b><div class="small muted">${esc(v.role)} · ${esc(place)}</div></div></div>
    <p class="small" style="margin:10px 0 12px;color:var(--text-2)">„${esc(greet)}“ <span class="muted">Dein Ruf bei ${esc(FACTIONS[v.faction].name)}: <b>${fmtNum(rep, 1)}</b></span></p>
    ${searchBox('vendor', q, 'Bauplan suchen …')}
    ${rows ? `<div class="box rows">${rows}</div>` : `<div class="box empty-search">Nichts gefunden für „${esc(q)}“.</div>`}`;
  return modalShell('Baupläne', body, `<button class="btn" ${act('modal-close')}>Fertig</button>`, `${place} · ${fmtCr(state.credits)}`);
}

// ---- Aufträge ----

/** Kapitelleiste: erledigte, aktuelle und kommende Kapitel als Punkte (Ausschnitt um das aktuelle) */
function chapterTrack(idx: number, total: number): string {
  const from = Math.max(1, Math.min(idx - 3, total - 6)), to = Math.min(total, from + 6);
  const dots: string[] = [];
  for (let i = from; i <= to; i++) dots.push(`<i class="${i < idx ? 'done' : i === idx ? 'now' : ''}"></i>`);
  return `<div class="ch-track" aria-label="Kapitel ${idx} von ${total}">${from > 1 ? '<span>…</span>' : ''}${dots.join('')}${to < total ? '<span>…</span>' : ''}</div>`;
}

/** Szene zum aktuellen Kapitel: die Eröffnung gehört zum ersten Kapitel jedes Spielstarts */
function sceneOf(state: GameState, id: string): string | null {
  if (state.story.index === 0) return 'refinery';
  return id !== 'refinery' && hasStoryScene(id) ? id : null;
}

function missionsPanel(state: GameState): string {
  const m = currentMission(state);
  let story = '';
  if (m) {
    const p = m.progress(state);
    const done = p.cur >= p.target;
    const idx = state.story.index + 1, total = storyOf(state).length;
    const frac = Math.min(1, p.cur / Math.max(1e-9, p.target));
    story = `<div class="story-card ${done ? 'done' : ''}">
      <div class="story-top"><div class="story-ring">${utilRing(frac, 22)}<b>${idx}</b></div>
        <div style="min-width:0;flex:1"><div class="eyebrow">Kampagne · Kapitel ${idx} von ${total}</div><h2>${esc(m.title)}</h2>${chapterTrack(idx, total)}</div></div>
      <p>${esc(m.story)}</p>
      ${sceneOf(state, m.id) ? `<button class="btn outline-teal block" style="margin:6px 0 10px" ${act('scene', { id: sceneOf(state, m.id)! })}>${icon('play', 18)}Szene ansehen</button>` : ''}
      ${m.about ? `<p class="about"><b>Wofür?</b> ${esc(m.about)}</p>` : ''}
      <div class="goal">${icon(done ? 'check' : 'target', 20)}<div style="flex:1;min-width:0"><b>${esc(m.goal)}</b>
        <div class="goal-num"><span>${fmtAmount(Math.min(p.cur, p.target))} / ${fmtAmount(p.target)}</span><span>${Math.floor(frac * 100)} %</span></div>${bar(frac, done ? '' : 'amber')}</div></div>
      <p class="hint">${icon('info', 16)}<span>${esc(m.hint)}</span></p>
      <div class="reward-row"><span class="reward-label">Belohnung</span><span class="io gold">${icon('wallet', 15)}<b>${fmtCr(m.reward.credits)}</b></span>${Object.entries(m.reward.rep ?? {}).map(([f, n]) => `<span class="io">${icon('star', 15)}<b>+${n}</b> Ruf ${FACTIONS[f as 'frf'].short}</span>`).join('')}</div>
      ${m.delivery && !done ? courierButtons(state, state.contracts.find((c) => c.story && c.status === 'active')?.id) : ''}
      <button class="btn ${done ? 'primary' : 'disabled'} block" ${act('claim')}>${icon('gift', 20)}${done ? 'Belohnung abholen' : 'Noch nicht erreicht'}</button>
    </div>`;
  } else {
    story = `<div class="story-card done"><div class="eyebrow">Kampagne abgeschlossen</div><h2>Freies Spiel</h2><p>Die Familien stehen in deiner Schuld. Erweitere dein Imperium und erfülle weiter Aufträge.</p></div>`;
  }
  // Erzählte Szenen zum Ansehen (Entwurf: auch Szenen späterer Kapitel)
  story += `<div class="section"><h3>Szenen</h3><div class="sc-preview">${storySceneList().map((x) => `<button class="btn outline-teal" ${act('scene', { id: x.id })}>${icon('play', 16)}${esc(x.title)}</button>`).join('')}</div></div>`;
  const active = state.contracts.filter((c) => c.status === 'active' && !c.story);
  const offers = state.contracts.filter((c) => c.status === 'offer');
  const contractRow = (c: typeof active[number], offer: boolean) => {
    const w = WARES[c.ware];
    const s = SECTOR_MAP[c.sector];
    const courier = isDelivery(c);
    const destKey = c.market ?? c.sector;
    const dest = courier ? marketInfo(destKey).name : s.tradeStation.name;
    // Bester Einkauf (ohne Schiffsposition): was bei diesem Auftrag hängen bleibt
    const best = courier ? deliverySources(state, c, null).filter((x) => !x.own).sort((a, b) => b.profit - a.profit)[0] : undefined;
    const unit = c.reward / c.amount;
    const over = w.price.avg > 0 ? unit / w.price.avg - 1 : 0;
    const left = c.deadline - state.time;
    const urgent = left < Math.min(1800, c.duration * 0.25);
    const btn = courier
      ? `<button class="btn small ${offer ? 'primary' : ''}" ${act('courier-ship-modal', { id: c.id })}>${icon('trader', 16)}${offer ? 'Ansehen und annehmen' : 'Schiff schicken'}</button>`
      : offer ? `<button class="btn small primary" ${act('accept', { id: c.id })}>Annehmen</button>` : `<button class="btn small" ${act('courier-modal', { id: c.id })}>Aus Lager liefern</button>`;
    // Weg der Ware: günstigster bekannter Einkauf → Ziel (Linie fließt)
    const route = `<div class="job-route">
        <span class="end">${best ? `<small>Einkauf</small><b>${esc(best.name)}</b><em>${fmtInt(best.price)} Cr</em>` : `<small>Einkauf</small><b>${courier ? 'frei wählbar' : 'eigenes Lager'}</b>`}</span>
        <i class="route-line" style="--c:${w.color}"></i>
        <span class="end to"><small>Ziel</small><b>${esc(dest)}</b><em class="pos">${fmtInt(unit)} Cr</em></span></div>`;
    const stats = [
      courier && over > 0.02 ? `<span class="pill teal">+${Math.round(over * 100)} % über üblich</span>` : '',
      best ? `<span class="pill">Gewinn bis ${fmtCr(best.profit)}${best.units < c.amount - 0.5 ? ' je Fahrt' : ''}</span>` : '',
      courier ? `<span class="pill">${c.size}-Frachter</span>` : `<span class="pill">Ruf +${c.rep}</span>`,
      `<span class="pill ${urgent ? 'amber' : ''}">${icon('clock', 13)}${offer ? `läuft ab in ${fmtDur(left)}` : `noch ${fmtDur(left)}`}</span>`,
    ].join('');
    return `<div class="job ${offer ? 'offer' : 'active'}" data-key="c${c.id}">
      <div class="job-head">${wareTile(c.ware)}<div class="grow"><div class="eyebrow">${courier ? 'Lieferung' : 'Auftrag'}${offer ? '' : ' · läuft'}</div><div class="title two-lines">${esc(courier ? w.name : c.title)}</div>
        <div class="sub">${fmtInt(c.amount)} Einheiten${offer && courier ? ` · ${fmtDur(c.duration)} Frist` : ''}</div></div>
        <div class="job-pay"><b class="pos">${fmtCr(c.reward)}</b><small>Lohn</small></div></div>
      ${route}
      ${offer ? '' : `<div class="job-prog">${bar(c.delivered / c.amount)}<div class="small muted">${fmtInt(c.delivered)} / ${fmtInt(c.amount)} geliefert</div></div>`}
      <div class="job-stats">${stats}</div>
      <details class="job-more"><summary>Wie wird bezahlt?</summary><p>${contractPayNote(state, c)}</p></details>
      <div class="job-actions">${btn}</div></div>`;
  };
  const count = (n: number) => (n ? ` <span class="count">${n}</span>` : '');
  const chap = m ? [`Kapitel <b>${state.story.index + 1} von ${storyOf(state).length}</b>`] : ['Kampagne <b>fertig</b>'];
  return sheet('Aufträge', 'Familie Zhin und Nachbarn', `
    ${panelHero('missions', [...chap, `<b>${active.length}</b> aktiv`, `<b>${offers.length}</b> Angebot${offers.length === 1 ? '' : 'e'}`])}
    <div class="section">${story}</div>
    <div class="section"><h3>Aktive Lieferaufträge${count(active.length)}</h3>${active.length ? `<div class="jobs">${active.map((c) => contractRow(c, false)).join('')}</div>` : '<div class="box empty">Keine aktiven Aufträge. Transporter im Autohandel liefern automatisch für angenommene Aufträge.</div>'}</div>
    <div class="section"><h3>Angebote${count(offers.length)}</h3>${offers.length ? `<div class="jobs">${offers.map((c) => contractRow(c, true)).join('')}</div>` : `<div class="box empty">Gerade keine Angebote. Neue kommen etwa alle ${state.start ? '12–30' : '30–50'} Minuten Spielzeit.</div>`}</div>
    ${shipOrdersSection(state)}
    <div class="section"><h3>Ruf</h3><div class="kv">${metFactions(state).map((f) => `<div><small>${esc(FACTIONS[f].name)}</small><b>${fmtNum(state.rep[f], 1)}</b>${bar(Math.max(0, state.rep[f]) / 30, 'amber')}</div>`).join('')}</div>
    <p class="small muted">Ruf öffnet Baupläne und Baulizenzen. Handel bringt Ruf bis Stufe 10, darüber zählen Aufträge.</p>
    <div class="box rows">${blueprintEntry(state)}</div></div>`);
}

function shipOrdersSection(state: GameState): string {
  const yards = yardStations(state);
  const list = (state.shipOrders ?? []).filter((o) => o.status === 'offer' || o.status === 'active');
  if (!yards.length && !list.length) return '';
  const rows = list.map((o) => {
    const c = SHIP_MAP[o.cls];
    const able = yards.filter((st) => yardSizes(st).has(c.size));
    const tools = o.status === 'active'
      ? `<span class="small muted" style="margin-right:auto;align-self:center">Baut: ${esc(stationById(state, o.station ?? '')?.name ?? '–')} · Frist ${fmtDur(o.deadline - state.time)}</span>`
      : `<span class="small muted" style="margin-right:auto;align-self:center">läuft ab in ${fmtDur(o.deadline - state.time)}</span>${able.length ? able.map((st) => `<button class="btn small primary" ${act('order-accept', { id: o.id, st: st.id })}>${able.length > 1 ? esc(st.name) : 'Annehmen'}</button>`).join('') : `<span class="small warn-text">Braucht ${c.size === 'L' ? 'L' : 'S/M'}-Werft</span>`}`;
    return `<div class="row" data-key="so${o.id}" style="flex-wrap:wrap"><span class="ware-tile" style="--c:#8fb7c4">${icon('yard', 18)}</span><div class="grow"><div class="title">${esc(c.name)}</div>
      <div class="sub wrap">${esc(FACTIONS[o.faction].name)} · Material ca. ${fmtCr(materialValue(c.id))}</div></div>
      <div class="right"><b class="pos">${fmtCr(o.price)}</b><div class="small muted">Ruf +${o.rep}</div></div>
      <div style="width:100%;display:flex;gap:8px;justify-content:flex-end;margin-top:8px;flex-wrap:wrap">${tools}</div></div>`;
  }).join('');
  return `<div class="section"><h3>Schiffsbestellungen ${helpBtn('yard')}</h3>${rows ? `<div class="box rows">${rows}</div>` : '<div class="box empty">Gerade keine Bestellungen. Mit eigener Werft kommen etwa alle 1–2 Stunden neue.</div>'}</div>`;
}

function courierButtons(_state: GameState, contractId?: number): string {
  if (contractId == null) return '';
  return `<button class="btn small block" style="margin-bottom:8px" ${act('courier-modal', { id: contractId })}>${icon('trader', 18)}Aus eigenem Lager liefern</button>`;
}

// ---- Handel ----

function marketPanel(state: GameState, ui: UIState): string {
  const known = knownSectors(state);
  const secId = known.includes(ui.marketSector) ? ui.marketSector : 'zhin';
  const groups = ['all', 'mineral', 'gas', 'energy', 'refined', 'hightech', 'shiptech', 'food', 'agri', 'pharma'];
  const ids = WARE_IDS.filter((id) => !!state.markets[secId]?.[id] && (ui.marketGroup === 'all' || WARES[id].group === ui.marketGroup)).sort((a, b) => WARES[a].tier - WARES[b].tier || WARES[a].name.localeCompare(WARES[b].name));
  const secKnown = knows(state, secId);
  const rows = !secKnown ? '' : ids.map((id) => {
    const w = WARES[id];
    const price = seenPrice(state, secId, id) ?? marketPrice(state, secId, id);
    const rel = (price - w.price.avg) / w.price.avg;
    const m = { stock: seenStock(state, secId, id) ?? 0, cap: state.markets[secId][id].cap };
    const mine = state.stations.some((st) => st.modules.some((mm) => MODULE_MAP[mm.def]?.ware === id));
    return `<div class="row tap" ${act('open-ware', { id })} data-key="${id}">${wareTile(id)}<div class="grow"><div class="title" style="font-weight:500">${esc(w.name)}${mine ? ' <span class="pill teal" style="padding:1px 6px;font-size:10px">EIGEN</span>' : ''}</div>
      <div class="sub">Bestand ${pct(m.stock / m.cap)} · Spanne ${fmtInt(w.price.min)}–${fmtInt(w.price.max)}</div></div>
      ${sparkline(state, { key: H.price(secId, id), title: `Preis ${w.name}`, sub: SECTOR_MAP[secId].tradeStation.name, color: w.color, kind: 'level', unit: 'price' }, 52, 22)}
      <div class="right"><b>${tw(price)} Cr</b><div class="small ${rel > 0.05 ? 'pos' : rel < -0.05 ? 'neg' : 'muted'}">${rel >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(rel * 100))} %</div></div></div>`;
  }).join('');
  const opps = (state.opportunities ?? []).filter((o) => o.until > state.time && o.left >= 1);
  const oppRows = opps.map((o) => `<div class="row tap" ${act('trade-open', { ware: o.ware, from: o.key })}>${wareTile(o.ware)}<div class="grow"><div class="title" style="font-weight:500">${esc(WARES[o.ware].name)}</div>
      <div class="sub wrap">${esc(marketInfo(o.key).name)} · noch ${fmtAmount(o.left)} Einheiten · ${fmtDur(o.until - state.time)}</div></div><span class="deal-badge">−${Math.round((1 - o.mult) * 100)} %</span>${icon('chev', 20, 'chev')}</div>`).join('');
  return sheet('Handel', SECTOR_MAP[secId].tradeStation.name, `
    ${panelHero('market', [`<b>${esc(SECTOR_MAP[secId].name)}</b>`, opps.length ? `<b>${opps.length}</b> Sonderangebot${opps.length === 1 ? '' : 'e'}` : 'keine Sonderangebote'])}
    ${opps.length ? `<div class="section"><h3>Sonderangebote · ${opps.length}</h3><div class="box rows">${oppRows}</div><p class="small muted" style="margin:6px 0 0">Antippen zum Kaufen – der Autohandel nimmt Sonderangebote nicht selbst an.</p></div>` : ''}
    <details class="explain"><summary>${icon('info', 16)}Wie entstehen die Preise?</summary><p>Preise folgen dem Bestand: Leere Lager zahlen den Höchstpreis, volle nur den Mindestpreis. Große Verkäufe drücken die Preise. ▲/▼ zeigt die Abweichung vom Durchschnittspreis – grün ist ein guter Verkaufsort.</p></details>
    <div class="pills scroll" style="margin-bottom:8px">${known.map((id) => `<button class="pill ${id === secId ? 'teal' : ''}" ${act('market-sector', { id })}>${esc(SECTOR_MAP[id].name)}</button>`).join('')}</div>
    <div class="pills scroll" style="margin-bottom:14px">${groups.map((g) => `<button class="pill ${ui.marketGroup === g ? 'amber' : ''}" ${act('market-group', { g })}>${g === 'all' ? 'Alle' : esc(GROUP_LABEL[g as 'mineral'])}</button>`).join('')}</div>
    ${secKnown ? `<p class="small muted" style="margin:0 0 6px">${SECTOR_MAP[secId].tradeStation.name}: ${intelTag(state, secId)}</p><div class="box rows">${rows}</div>` : unknownBox(secId)}
    <p class="small muted" style="margin-top:10px">${state.start ? 'Live sind nur Quadranten mit eigener Station oder Satellit – sonst gilt der Stand, als zuletzt ein Schiff dort war.' : ''}</p>`);
}

function warePanel(state: GameState, id: string, p: Panel): string {
  const w = WARES[id];
  const d = MODULE_MAP['prod_' + id];
  const known = knownSectors(state);
  const recipe = w.cycle ? `<div class="section"><h3>Rezept pro Zyklus · ${fmtDur(w.cycle)}</h3><div class="box" style="padding:12px">
    <div class="flow">${w.inputs.length ? w.inputs.map((i) => `<span class="io">${wareMark(i.ware, 8)}<b>${fmtInt(i.amount)}</b> ${esc(WARES[i.ware].name)}</span>`).join('<span class="arrow">+</span>') : '<span class="io">Sonnenlicht</span>'}
    <span class="arrow">${icon('arrowRight', 18)}</span><span class="io" style="border-color:${w.color}">${wareMark(w.id, 8)}<b>${fmtInt(w.batch)}</b> ${esc(w.name)}</span></div>
    <div class="small muted" style="margin-top:10px">Pro Stunde und Modul: ${inputsPerHour(id).map((i) => `${fmtInt(i.amount)} ${esc(WARES[i.ware].name)}`).join(', ') || '—'} → <b style="color:var(--text)">${fmtInt(outputPerHour(id))} ${esc(w.name)}</b>${id === 'energycells' ? ' bei 100 % Sonnenlicht' : ''}</div></div></div>` : `<div class="section"><div class="box" style="padding:12px"><p class="small" style="margin:0;color:var(--text-2)">${esc(w.name)} wird von Minern in Rohstofffeldern gefördert. Lagerart: ${esc(STORAGE_LABEL[w.storage])}.</p></div></div>`;
  let module = '';
  if (d) {
    const bp = blueprintState(state, d.id);
    const value = outputPerHour(id) * w.price.avg - inputsPerHour(id).reduce((s, i) => s + i.amount * WARES[i.ware].price.avg, 0);
    module = `<div class="section"><h3>Produktionsmodul</h3><div class="kv">
      <div><small>Baukosten</small><b>${fmtCr(d.cost)}</b></div><div><small>Bauzeit</small><b>${fmtDur(d.buildTime)}</b></div>
      <div><small>Marge / h (Ø-Preise)</small><b class="${value >= 0 ? 'pos' : 'neg'}">${fmtCr(value)}</b></div>
      <div><small>Bauplan</small><b style="font-size:15px">${bp === 'owned' ? 'vorhanden' : bp === 'buyable' ? fmtCr(d.blueprintCost) : `Ruf ${d.repRequired}`}</b></div>
      <div class="wide"><small>Baumaterial (X4)</small><div class="small" style="color:var(--text-2);margin-top:3px">${Object.entries(d.materials).map(([m, n]) => `${fmtInt(n)} ${esc(WARES[m]?.name ?? m)}`).join(' · ')} · Methode ${esc(d.method)}</div></div>
    </div>${bp === 'buyable' ? `<button class="btn amber block" style="margin-top:10px" ${act('buy-bp', { def: d.id })}>Bauplan kaufen · ${fmtCr(d.blueprintCost)}</button>` : ''}</div>`;
  }
  const users = WARE_IDS.filter((x) => WARES[x].inputs.some((i) => i.ware === id));
  // Verkäufer antippen: einmal kaufen oder Handelsroute einrichten
  const sellerRow = (key: string, name: string, secName: string) => {
    const o = activeOpportunity(state, key, id, 'supply');
    return `<div class="row tap" ${act('trade-open', { ware: id, from: key })}><div class="grow"><div class="title" style="font-weight:500">${esc(name)}${o ? ' <span class="pill amber" style="padding:1px 6px;font-size:10px">GELEGENHEIT</span>' : ''}</div><div class="sub">${esc(secName)} · Vorrat ${fmtAmount(seenStock(state, key, id) ?? 0)}${o ? ` · Sonderpreis noch ${fmtDur(o.until - state.time)}` : ''} ${intelTag(state, key)}</div></div><div class="right"><b>${fmtInt((seenPrice(state, key, id) ?? 0) * (o ? o.mult : 1))} Cr</b><div class="small teal-text">Kaufen ›</div></div></div>`;
  };
  const has = (key: string) => knows(state, key) && (seenStock(state, key, id) ?? 0) >= 1;
  const sellers = known.flatMap((sec) => [
    ...(state.markets[sec]?.[id] && has(sec) ? [{ key: sec, name: SECTOR_MAP[sec].tradeStation.name, sec }] : []),
    ...SECTOR_MAP[sec].npcStations.filter((n) => n.makes?.includes(id) && has(n.id)).map((n) => ({ key: n.id, name: n.name, sec })),
  ]).sort((a, b) => (seenPrice(state, a.key, id) ?? 0) - (seenPrice(state, b.key, id) ?? 0));
  const buyerRows = wareBuyers(state, id).map((b) => `<div class="row"><div class="grow"><div class="title" style="font-weight:500">${esc(b.name)}${b.opp ? ' <span class="pill amber" style="padding:1px 6px;font-size:10px">GELEGENHEIT</span>' : ''}</div><div class="sub">${esc(SECTOR_MAP[b.sector].name)} · nimmt ${fmtAmount(b.room)} ${intelTag(state, b.key)}</div></div><div class="right"><b>${fmtInt(b.price)} Cr</b></div></div>`).join('');
  const prices = `${sellers.length ? sellers.map((x) => sellerRow(x.key, x.name, SECTOR_MAP[x.sec].name)).join('') : '<div class="empty">Gerade bietet niemand diese Ware an.</div>'}`;
  return sheet(w.name, `${GROUP_LABEL[w.group]} · Stufe ${w.tier}`, `
    <div class="section"><div class="kv">
      <div><small>Ø-Preis</small><b>${fmtInt(w.price.avg)} Cr</b></div><div><small>Spanne</small><b style="font-size:15px">${fmtInt(w.price.min)} – ${fmtInt(w.price.max)}</b></div>
      <div><small>Volumen</small><b>${w.volume} m³</b></div><div><small>Lager</small><b style="font-size:15px">${esc(STORAGE_LABEL[w.storage])}</b></div>
    </div>${w.estimated ? '<p class="small muted">Preis geschätzt – nicht im Datensatz.</p>' : ''}</div>
    ${recipe}${module}
    ${producible(id) ? `<div class="section"><button class="btn outline-teal block" ${act('plan-from-ware', { ware: id })}>${icon('planner', 20)}Im Stationsplaner öffnen</button></div>` : ''}
    ${users.length ? `<div class="section"><h3>Wird verbraucht für</h3><div class="pills">${users.map((u) => `<button class="pill" ${act('open-ware', { id: u })}>${wareMark(u, 8)}${esc(WARES[u].name)}</button>`).join('')}</div></div>` : ''}
    <div class="section"><h3>Kaufen bei · günstigste zuerst</h3><div class="box rows">${prices}</div>
      <p class="small muted" style="margin:6px 0 0">Antippen: einmal kaufen oder eine Handelsroute mit Gewinnschwelle einrichten.</p></div>
    <div class="section"><h3>Verkaufen an · bester Preis zuerst</h3><div class="box rows">${buyerRows || '<div class="empty">Gerade kauft niemand diese Ware.</div>'}</div></div>`, { back: !!p.back });
}

// ---- Sektor ----

function sectorPanel(state: GameState, id: string, p: Panel, ui: UIState): string {
  const s = SECTOR_MAP[id];
  return sheet(s.name, FACTIONS[s.faction].name, `${sectorTabs(state, id)}
    ${ui.view === 'sector' && ui.sector === id ? '' : `<button class="btn block" style="margin-top:12px" ${act('goto-sector', { id })}>${icon('arrowRight', 20)}Sektor ansehen</button>`}`, { back: !!p.back });
}

// ---- Mehr ----

/** Menüpunkte der Übersicht „Mehr“: je eine Kachel, die ein Untermenü öffnet */
const MORE_SUBS: { id: string; title: string; icon: string; sub: string }[] = [
  { id: 'company', title: 'Unternehmen', icon: 'chart', sub: 'Kennzahlen, Verlauf, Ereignisse' },
  { id: 'games', title: 'Einsatzzentrale', icon: 'game', sub: 'Simulator, Lagewand, Hangar' },
  { id: 'help', title: 'Hilfe & Tipps', icon: 'help', sub: 'Erste Schritte und Erklärungen' },
  { id: 'settings', title: 'Einstellungen', icon: 'gear', sub: 'Karte, Darstellung, Ton' },
  { id: 'save', title: 'Spielstand', icon: 'save', sub: 'Sichern, laden, neu beginnen' },
  { id: 'about', title: 'Über das Spiel', icon: 'info', sub: 'Daten und Quellen' },
];

/** Zeile mit Schalter */
function toggleRow(title: string, sub: string, on: boolean, label: string, action: string, args: Record<string, string> = {}): string {
  return `<div class="row"><div class="grow"><div class="title" style="font-weight:500">${esc(title)}</div><div class="sub wrap">${sub}</div></div>
      <div class="toggle"><button class="plain ${on ? 'on' : ''}" ${act(action, args)}>${esc(label)}</button></div></div>`;
}

function linkRow(ic: string, title: string, sub: string, action: string, args: Record<string, string> = {}, cls = ''): string {
  return `<div class="row tap" ${act(action, args)}>${icon(ic, 20, cls)}<div class="grow"><div class="title ${cls}" style="font-weight:500">${esc(title)}</div><div class="sub wrap">${sub}</div></div>${icon('chev', 20, 'chev')}</div>`;
}

function morePanel(state: GameState, ui: UIState): string {
  const tab = ui.panel?.tab;
  const sub = MORE_SUBS.find((m) => m.id === tab);
  if (!sub) {
    // Übersicht: Kopfbereich mit Planet und Handelsnetz, Unternehmenswert, zwei große Bildkacheln, vier kleine Kacheln
    const big = (id: 'company' | 'games') => {
      const m = MORE_SUBS.find((x) => x.id === id)!;
      return `<button class="menu-big ${id}" ${id === 'games' ? act('zentrale') : act('more-sub', { tab: id })} data-key="more-${id}" style="${artStyle(id === 'games' ? 'more-games' : 'more-company')}">
        <span class="menu-big-ic">${icon(m.icon, 26)}</span>
        <span class="menu-big-txt"><b>${esc(m.title)}</b><small>${id === 'games' ? `Simulator · Lagewand · Hangar · ${modState().parts} Modteile` : 'Kennzahlen · Verlauf · Ereignisse'}</small></span>
        <span class="menu-big-chev">${icon('chev', 26)}</span></button>`;
    };
    const small = MORE_SUBS.filter((m) => m.id !== 'company' && m.id !== 'games').map((m) => `<button class="menu-small has-img" style="${artStyle('more-' + m.id)}" ${act('more-sub', { tab: m.id })} data-key="more-${m.id}">
        <span class="menu-small-ic">${icon(m.icon, 22)}</span><span class="menu-small-txt"><b>${esc(m.title)}</b><small>${esc(m.sub)}</small></span>${icon('chev', 16, 'chev')}</button>`).join('');
    // Handelsnetz: feste Knoten und Verbindungen (Zeichnung, gestochen scharf in jeder Auflösung)
    const N: [number, number, number][] = [[205, 40, 1], [262, 18, 0], [300, 62, 2], [238, 92, 0], [330, 112, 0], [180, 118, 0], [342, 30, 0]];
    const E = [[0, 1], [0, 2], [0, 3], [2, 4], [3, 5], [2, 6], [1, 6], [3, 4]];
    const net = `<svg class="menu-net" viewBox="0 0 360 140" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      ${E.map(([a, b]) => `<path d="M${N[a][0]} ${N[a][1]} Q ${(N[a][0] + N[b][0]) / 2 + 8} ${(N[a][1] + N[b][1]) / 2 - 10} ${N[b][0]} ${N[b][1]}"/>`).join('')}
      ${N.map(([x, y, k], i) => `<g class="n${k === 2 ? ' amber' : k === 1 ? ' big' : ''}" style="--d:${i * 0.4}s"><circle cx="${x}" cy="${y}" r="${k ? 8 : 5.5}" class="halo"/><circle cx="${x}" cy="${y}" r="${k ? 3.8 : 2.8}" class="core"/>${k ? `<circle cx="${x}" cy="${y}" r="11" class="ring"/>` : ''}</g>`).join('')}</svg>`;
    return sheet('Leitstand', 'Mehr', `
      <div class="menu-head" style="${artStyle('hero')}">${net}
        <div class="menu-head-time"><small>Spielzeit</small><b>${fmtClock(state.time)}</b></div></div>
      <div class="menu-worth">${icon('chart', 30)}<div class="grow"><small>Unternehmenswert</small><b>${tw(netWorth(state), 'cr')}</b></div>
        <div class="right small muted">${state.stations.length} Station${state.stations.length === 1 ? '' : 'en'}<br>${state.ships.length} Schiff${state.ships.length === 1 ? '' : 'e'}</div></div>
      <div class="section menu-bigs">${big('company')}${big('games')}</div>
      <div class="section"><div class="menu-smalls">${small}</div></div>
      <div class="section"><div class="card-actions"><button class="btn small" ${act('open-news')}>${icon('info', 16)}Nachrichten</button><button class="btn small" ${act('open-ledger')}>${icon('wallet', 16)}Kontobuch</button></div></div>
      <div class="section"><div class="box rows">${linkRow('info', 'Feedback geben', 'Fehler gefunden? Eine Idee oder ein Gedanke? Direkt aus dem Spiel schicken – mit Bildschirmfoto.', 'feedback')}</div></div>`);
  }
  const page = (body: string) => sheet(sub.title, 'Mehr', `<div class="page-hero" style="${artStyle('more-' + sub.id)}">${artPic('more-' + sub.id, 'page-hero-art')}<div><b>${esc(sub.title)}</b><span>${esc(sub.sub)}</span></div></div>` + body, { back: true });
  switch (sub.id) {
    case 'company': {
      const logRows = [...state.log].reverse().slice(0, 8).map((l) => `<div class="row"><span class="small muted num" style="flex:none;width:74px">${fmtClock(l.t).replace('Tag ', 'T')}</span><div class="grow"><div class="sub wrap ${l.kind === 'good' ? 'pos' : l.kind === 'bad' ? 'neg' : l.kind === 'warn' ? 'warn-text' : ''}" style="${l.kind === 'info' ? 'color:var(--text-2)' : ''}">${esc(l.text)}</div></div></div>`).join('');
      return page(`
        <div class="section"><h3>Kennzahlen</h3><div class="kv">
          <div><small>Unternehmenswert</small><b>${tw(netWorth(state), 'cr')}</b></div><div><small>Spielzeit</small><b style="font-size:15px">${fmtClock(state.time)}</b></div>
          <div><small>Verkäufe gesamt</small><b class="pos">${fmtCr(state.totals.sold)}</b></div><div><small>Einkäufe gesamt</small><b>${fmtCr(state.totals.bought)}</b></div>
          <div><small>Stationen</small><b>${state.stations.length}</b></div><div><small>Schiffe</small><b>${state.ships.length}</b></div>
        </div></div>
        ${trendSection([
          trendCell(state, { key: H.worth, title: 'Unternehmenswert', color: '#ffd36b', kind: 'level', unit: 'cr' }),
          trendCell(state, { key: H.credits, title: 'Guthaben', color: '#3fe0c5', kind: 'level', unit: 'cr' }),
        ])}
        <div class="section"><div class="box rows">${blueprintEntry(state)}</div></div>
        <div class="section"><h3>Ereignisse</h3><div class="box rows">${logRows}</div>
          <div class="card-actions" style="margin-top:8px"><button class="btn small" ${act('open-news')}>${icon('info', 16)}Alle Nachrichten</button><button class="btn small" ${act('open-ledger')}>${icon('wallet', 16)}Kontobuch</button></div></div>`);
    }
    case 'help':
      return page(`
        <div class="section"><h3>Einstieg</h3><div class="box rows">
          ${linkRow('target', 'Erste Schritte zeigen', state.help?.coachOff ? 'Ausgeblendet – hier wieder einschalten' : 'Geführte Hinweise für den Einstieg', 'coach-restart')}
        </div></div>
        <div class="section"><h3>Themen</h3>${helpList()}</div>`);
    case 'settings': {
      const info = ui.bgMode === 'image' ? bgImageInfo(sectorImageId(ui.sector)) : null;
      return page(`
        <div class="section"><h3>Karte</h3><div class="box rows">
          ${toggleRow('Handelsrouten', 'Flugwege und feste Versorgungsrouten deiner Schiffe', ui.routes, ui.routes ? 'An' : 'Aus', 'layer-toggle', { layer: 'routes' })}
          ${toggleRow('Warenflüsse', 'Gelieferte Mengen pro Stunde zwischen Stationen, Märkten und Feldern', ui.flows, ui.flows ? 'An' : 'Aus', 'layer-toggle', { layer: 'flows' })}
          <div class="row"><div class="grow"><div class="title" style="font-weight:500">Beschriftung</div>
            <div class="sub">${ui.labelDensity <= 20 ? 'Wenig – Namen erst beim Heranzoomen' : ui.labelDensity >= 80 ? 'Viel – fast alles schon von Weitem' : 'Mittel – Wichtiges zuerst, Rest beim Zoomen'}</div>
            <div class="range-row"><span class="small muted">wenig</span><input type="range" min="0" max="100" step="5" value="${ui.labelDensity}" data-change="label-density" aria-label="Beschriftungsdichte"><span class="small muted">viel</span></div></div></div>
        </div></div>
        <div class="section"><h3>Darstellung</h3><div class="box rows">
          ${fullscreenSupported()
            ? toggleRow('Vollbild', 'Blendet Browserleiste und Taskleiste aus. Eingeschaltet startet das Spiel beim nächsten Mal mit dem ersten Tippen wieder im Vollbild.', isFullscreen(), isFullscreen() ? 'An' : 'Aus', 'fullscreen-toggle')
            : isStandalone() ? '' : `<div class="row"><div class="grow"><div class="title" style="font-weight:500">Vollbild</div><div class="sub wrap">Auf dem iPhone geht Vollbild nur als Web-App: in Safari auf „Teilen“ tippen, dann „Zum Home-Bildschirm“. Von dort gestartet läuft das Spiel randlos ohne Browserleiste.</div></div></div>`}
          <div class="row"><div class="grow"><div class="title" style="font-weight:500">HUD-Größe <span class="hud-val num muted">${Math.round(hudSetting() * 100)} %</span></div>
            <div class="sub">Leisten, Knöpfe, Fenster und Anzeigen in den Minispielen – kleiner zeigt dort mehr vom Spielfeld${hudScale() < hudSetting() - 0.001 ? ` · auf diesem Bildschirm höchstens ${Math.round(hudScale() * 100)} %` : ''}</div>
            <div class="range-row"><span class="small muted">klein</span><input type="range" min="${HUD_MIN * 100}" max="${HUD_MAX * 100}" step="5" value="${Math.round(hudSetting() * 100)}" data-change="hud-scale" aria-label="HUD-Größe"><span class="small muted">groß</span></div></div>
            ${Math.abs(hudSetting() - 1) > 0.001 ? `<button class="btn small" ${act('hud-reset')}>100 %</button>` : ''}</div>
          <div class="row"><div class="grow"><div class="title" style="font-weight:500">Kampftasten und Sticks</div><div class="sub">Jede Taste, das Radar und die Zoom-Leiste verschieben und einzeln vergrößern; Sticks in Größe, Deckkraft und (rechts) Lenk- und Feuerzone einstellen – hochkant und quer getrennt. Auch im Kampf über Pause erreichbar.</div></div>
            <button class="btn small" ${act('hud-layout')}>Anordnen</button></div>
          <div class="row"><div class="grow"><div class="title" style="font-weight:500">Menü-Knopf</div><div class="sub">Oben auf der Karte: ${esc(menuStyle().name)}</div>
            <div class="segment" style="margin-top:8px">${MENU_STYLES.map((m) => `<button class="${menuStyle().id === m.id ? 'on' : ''}" ${act('hud-menu', { id: m.id })}>${esc(m.name)}</button>`).join('')}</div></div></div>
          <div class="row"><div class="grow"><div class="title" style="font-weight:500">Rahmen der Reiterleiste</div><div class="sub">Unten auf der Karte: ${esc(frameStyle().name)}</div>
            <div class="segment" style="margin-top:8px">${FRAME_STYLES.map((f) => `<button class="${frameStyle().id === f.id ? 'on' : ''}" ${act('hud-frame', { id: f.id })}>${esc(f.name)}</button>`).join('')}</div></div></div>
          ${toggleRow('Sektor-Hintergrund', ui.bgMode === 'image' ? 'Bilder – gemalte Weltraum-Hintergründe mit Tiefenwirkung' : 'Erzeugt – marmorierte Nebel und Galaxien je Sektor', true, ui.bgMode === 'image' ? 'Bilder' : 'Erzeugt', 'bg-toggle')}
          ${ui.bgMode === 'image' ? `<div class="row"><div class="grow"><div class="title" style="font-weight:500">Bild für ${esc(SECTOR_MAP[ui.sector]?.name ?? '')}</div><div class="sub">${info ? `${esc(info.name)} · ${info.index + 1} von ${BG_IMAGES.length}` : '–'}</div></div>
          <div class="stepper"><button class="btn" ${act('bg-prev')} aria-label="Vorheriges Bild">‹</button><button class="btn" ${act('bg-next')} aria-label="Nächstes Bild">›</button></div></div>` : ''}
          <div class="row"><div class="grow"><div class="title" style="font-weight:500">Warensymbole</div><div class="sub">${ui.iconStyle === 'glow' ? 'Leuchtend – gefüllt mit Glühen' : 'Linie – nur Umrisse'} · <a class="link" ${act('ware-icons')}>alle ansehen</a></div></div>
          <div class="toggle"><button class="plain on" ${act('icon-style', { style: ui.iconStyle === 'glow' ? 'line' : 'glow' })}>${ui.iconStyle === 'glow' ? 'Leuchtend' : 'Linie'}</button></div></div>
          ${toggleRow('Sonnenlicht auf Stationen', 'Module und Schiffe auf der Karte werden von der Sonne des Sektors beleuchtet', litEnabled(), litEnabled() ? 'An' : 'Aus', 'lit-toggle')}
          ${toggleRow('Animationen und Effekte', 'Funken, Triebwerke, driftende Nebel', !ui.reducedMotion, ui.reducedMotion ? 'Reduziert' : 'Voll', 'motion-toggle')}
          ${introAvailable() ? `${toggleRow('Trailer beim Start', 'Läuft nach dem Startbildschirm höchstens einmal am Tag und lässt sich überspringen', introEnabled(), introEnabled() ? 'An' : 'Aus', 'intro-toggle')}
          ${linkRow('play', 'Trailer jetzt ansehen', 'Den Trailer noch einmal abspielen', 'intro-play')}` : ''}
        </div></div>
        <div class="section"><h3>Kampf · Steuerung</h3><div class="segment">${(['eins', 'zwei', 'lenk'] as const).map((c) => `<button class="${controlMode() === c ? 'on' : ''}" ${act('mg-controls', { mode: c })}>${c === 'eins' ? 'Ein Stick' : c === 'zwei' ? 'Zwei Sticks' : 'Lenkrad'}</button>`).join('')}</div>
        <p class="small muted" style="margin:8px 0 0">${controlMode() === 'eins' ? 'Links ein Stick: Richtung und Schub (im inneren Ring nur drehen), rechts Feuertaste.' : controlMode() === 'zwei' ? 'Links fliegen aus Sicht des Jägers: oben = geradeaus Schub, seitwärts und rückwärts schwächer – Jäger gleiten fast mit vollem Tempo seitwärts, große Schiffe nur träge. Rechts zeigen, wohin der Jäger blickt; über den Ring hinaus wird gefeuert.' : (lenkSetup().axis === 'h' ? 'Links fliegen wie bei zwei Sticks. Rechts eine waagerechte Lenkachse: Daumen nach links/rechts dreht (je weiter aus der Mitte, desto schneller); quer über die Feuerlinie geschoben wird gefeuert.' : 'Links fliegen wie bei zwei Sticks. Rechts eine senkrechte Lenkachse: Daumen nach oben dreht nach links, nach unten nach rechts; quer über die Feuerlinie geschoben wird gefeuert. Der Daumen verdeckt so weniger vom Bild.')} Beim Überschreiten der Feuerschwelle leuchtet sie auf, klickt leise und vibriert, wo das Gerät es zulässt.</p>
        <button class="btn ghost" style="margin-top:10px" ${act('mg-school', { ctrl: controlMode() })}>${icon('play', 16)} In der Flugschule üben</button>
        <div class="box rows" style="margin-top:12px">
          ${controlMode() === 'lenk' ? toggleRow('Kamera dreht mit', 'Dein Schiff zeigt immer nach oben, die Welt dreht sich beim Lenken um dich (Radar ebenso). Nur mit Lenkrad, nicht im Hive.', camSettings().rotate, camSettings().rotate ? 'An' : 'Aus', 'cam-rotate') : ''}
          ${controlMode() === 'lenk' && camSettings().rotate ? `<div class="row"><div class="grow"><div class="title" style="font-weight:500">Nachlauf der Drehung</div>
            <div class="sub">Straff folgt jeder Lenkbewegung sofort, weich dreht die Welt ruhiger hinterher</div>
            <div class="range-row"><span class="small muted">straff</span><input type="range" min="0" max="100" step="5" value="${Math.round(camSettings().lag * 100)}" data-change="cam-lag" aria-label="Nachlauf der Kameradrehung"><span class="small muted">weich</span></div></div></div>` : ''}
          ${controlMode() === 'lenk' && camSettings().rotate ? toggleRow('Komfort-Abdunkelung', 'Bei schnellen Drehungen wird der Bildrand kurz dunkler – weniger Bewegung im Augenwinkel, hilft gegen Übelkeit', camSettings().vignette, camSettings().vignette ? 'An' : 'Aus', 'cam-vignette') : ''}
          <div class="row"><div class="grow"><div class="title" style="font-weight:500">Blick nach vorn <span class="num muted">${Math.round((controlMode() === 'lenk' && camSettings().rotate ? camSettings().ahead : camSettings().aheadFixed) * 100)} %</span></div>
            <div class="sub">${controlMode() === 'lenk' && camSettings().rotate ? 'Dein Schiff sitzt tiefer im Bild – vor dir ist mehr zu sehen als hinter dir' : 'Die Kamera schaut in Flugrichtung voraus (0 % = Schiff in der Mitte)'}</div>
            <div class="range-row"><span class="small muted">Mitte</span><input type="range" min="0" max="35" step="1" value="${Math.round((controlMode() === 'lenk' && camSettings().rotate ? camSettings().ahead : camSettings().aheadFixed) * 100)}" data-change="cam-ahead" aria-label="Blick nach vorn"><span class="small muted">weit voraus</span></div></div></div>
        </div>
        ${controlMode() === 'lenk' ? `<div class="small muted" style="margin:10px 0 4px">Lenkachse</div>
        <div class="segment">${(['h', 'v'] as const).map((ax) => `<button class="${lenkSetup().axis === ax ? 'on' : ''}" ${act('mg-lenk', { axis: ax })}>${ax === 'h' ? 'Waagerecht' : 'Senkrecht'}</button>`).join('')}</div>
        <div class="small muted" style="margin:10px 0 4px">Feuerlinie</div>
        <div class="segment">${([false, true] as const).map((fl) => `<button class="${lenkSetup().flip === fl ? 'on' : ''}" ${act('mg-lenk', { flip: fl ? '1' : '0' })}>${lenkSetup().axis === 'h' ? (fl ? 'Unter der Achse' : 'Über der Achse') : fl ? 'Links der Achse' : 'Rechts der Achse'}</button>`).join('')}</div>` : ''}
        <p class="small muted" style="margin:6px 0 0">Am PC schaltet sich die Maus-und-Tastatur-Steuerung von selbst ein: Das Schiff dreht sich zur Maus, W/A/S/D (oder Pfeiltasten) fliegen vorwärts, rückwärts und seitwärts, Linksklick feuert, Rechtsklick oder R Raketen, Leertaste Spezialfähigkeit, Mausrad Zoom.</p></div>
        <div class="section"><h3>Kampf · Anzeige über den Gegnern</h3><div class="segment">${ENEMY_BAR_STEPS.map((v, i) => `<button class="${enemyBars() === v ? 'on' : ''}" ${act('mg-bars', { v: String(v) })}>${['Aus', 'Dezent', 'Mittel', 'Deutlich'][i]}</button>`).join('')}</div>
        <p class="small muted" style="margin:8px 0 0">Zwei feine Linien über jedem Gegner: oben der Schild (hellblau, lädt nach 3 s ohne Treffer wieder auf), darunter die Hülle. Unbeschädigte Gegner noch blasser.</p></div>
        <div class="section"><h3>Kampf · Größenverhältnis</h3><div class="segment">${(['x4', 'gestaucht', 'bisher'] as const).map((k) => `<button class="${sizeScale() === k ? 'on' : ''}" ${act('mg-scale', { scale: k })}>${k === 'x4' ? 'Wie in X4' : k === 'gestaucht' ? 'Gestaucht' : 'Bisher'}</button>`).join('')}</div>
        <p class="small muted" style="margin:8px 0 0">${sizeScale() === 'x4' ? 'Längen wie in X4, Mamba (32 m) als Maß: Cobra und Dragon knapp sechsmal so lang wie ein Jäger, Klapperschlange 1 076, Raptor 3 790 Punkte.' : sizeScale() === 'gestaucht' ? 'Jäger und Korvetten wie in X4, große Schiffe zusammengeschoben, damit sie noch auf den Bildschirm passen.' : 'Die alten Größen von vor dem Abgleich mit X4.'} Gilt nur für den Kampfmodus, nicht für die Sektorkarte.</p></div>
        <div class="section"><h3>Ton</h3><div class="box rows">
          ${toggleRow('Klänge', 'Oberfläche, Effekte, Atmosphäre und Klangteppich', soundEnabled(), soundEnabled() ? 'An' : 'Aus', 'sound-toggle')}
        </div>
        ${soundEnabled() ? `<div class="box rows" style="margin-top:10px">${toggleRow('Hintergrundmusik', audioSettings.style === 'klassisch' ? 'Klassisch: Flächen und vereinzelte Glocken' : `Melodisch: vier Stimmungen im Wechsel – jetzt „${esc(moodName())}“`, audioSettings.style !== 'klassisch', audioSettings.style === 'klassisch' ? 'Klassisch' : 'Melodisch', 'music-style')}
          ${audioSettings.style !== 'klassisch' ? `<div class="row"><div class="grow"><div class="title">Stimmung wechseln</div><div class="sub">Weite, Hoffnung, Tiefe, Glanz – sonst alle paar Minuten von selbst</div></div><button class="btn small" data-act="music-next">Nächste</button></div>` : ''}</div>
        <div class="box mixer">${(['master', ...BUSES] as const).map((k) => `<label class="mix-row"><span>${k === 'master' ? 'Gesamt' : BUS_LABEL[k]}</span><input type="range" min="0" max="100" step="1" value="${Math.round(audioSettings[k] * 100)}" data-vol="${k}" aria-label="Lautstärke ${k === 'master' ? 'gesamt' : BUS_LABEL[k]}"></label>`).join('')}</div>
        <details class="explain sound-demo"><summary>${icon('info', 16)}Hörprobe aller Klänge</summary><p class="small muted" style="margin:0 0 8px">Antippen spielt den Klang. Sag mir gern die Nummer, wenn einer nicht passt.</p>
          <div class="demo-grid">${SOUND_DEMO.map(([n], i) => `<button class="btn small" data-act="sound-demo" data-i="${i}"><span class="num muted">${i + 1}</span>${esc(n)}</button>`).join('')}</div></details>` : ''}</div>`);
    }
    case 'save':
      return page(`
        <div class="section"><div class="box rows">
          <div class="row">${icon('save', 20)}<div class="grow"><div class="title" style="font-weight:500">Automatisch gespeichert</div><div class="sub wrap">${esc(ui.saveStatus || 'Auf diesem Gerät')}</div></div></div>
          ${linkRow('clock', 'Automatische Sicherungen', 'Alle 20 Minuten beim Spielen, die letzten zehn und je Tag eine – hier wiederherstellen', 'backups')}
          ${linkRow('box', 'Spielstand sichern', 'Alles zum Mitnehmen: Spielstand, Minispiel-Rekorde, Modteile, Ausrüstung', 'export')}
          ${linkRow('down', 'Spielstand laden', 'Gesicherten Text oder Datei einfügen', 'import-modal')}
        </div></div>
        ${appSection()}
        <div class="section"><h3>Neu beginnen</h3><div class="box rows">
          <div class="row tap" ${act('ask-newgame')}>${icon('trash', 20, 'neg')}<div class="grow"><div class="title neg" style="font-weight:500">Neues Spiel</div><div class="sub">Löscht den aktuellen Spielstand</div></div></div>
        </div></div>`);
    default:
      return page(`
        <div class="section"><h3>Daten & Quellen</h3><div class="box" style="padding:14px"><p class="small" style="margin:0 0 8px;color:var(--text-2)">Rezepte, Preisspannen, Warenvolumen und Lagerarten aus dem Community-Datensatz X4Foundations_FactoryStationsTracker. Baumaterialien, Bauzeiten und Kapazitäten der Module (auch Lager S/M/L und Schiffsfertigung) sowie Schiffsdaten (Rumpf, Ausrüstung, Schub, Frachtraum) aus crissian/x4.</p>
          <p class="small muted" style="margin:0">Spielwerte: Abbauraten, Schiffsbauzeiten, Kartenlage der Felder, die Nachbarsektoren sowie der Nividium-Preis. Belegschaft und Kampf sind nicht Teil dieses Spiels. X4: Foundations ist ein Spiel von Egosoft; dies ist ein inoffizielles Fanprojekt.</p></div></div>`);
  }
}

// ---------- Dialoge ----------

export function modalHtml(state: GameState, ui: UIState): string {
  const m = ui.modal;
  if (!m) return '';
  switch (m.type) {
    case 'modules': return modulesModal(state, ui, m);
    case 'buyShip': return shipyardModal(state, m);
    case 'confirm': return modalShell(m.title, `<p class="lead" style="margin:0">${esc(m.text)}</p>`, `<button class="btn" ${act('modal-close')}>Abbrechen</button><button class="btn ${m.danger ? 'danger' : 'primary'}" ${act('confirm')}>${esc(m.label)}</button>`);
    case 'rename': {
      const st = stationById(state, m.station);
      return modalShell('Station umbenennen', `<div class="field"><label for="renameInput">Name</label><input id="renameInput" class="input" maxlength="32" value="${esc(st?.name ?? '')}"></div>`, `<button class="btn" ${act('modal-close')}>Abbrechen</button><button class="btn primary" ${act('rename-save', { st: m.station })}>Speichern</button>`);
    }
    case 'offline': {
      const prod = Object.entries(m.produced).sort((a, b) => b[1] * WARES[b[0]].price.avg - a[1] * WARES[a[0]].price.avg).slice(0, 6);
      return modalShell('Willkommen zurück', `<p class="lead">Während du weg warst, lief dein Imperium ${fmtDur(m.seconds)} weiter.</p>
        <div class="kv"><div><small>Credits</small><b class="${m.credits >= 0 ? 'pos' : 'neg'}">${m.credits >= 0 ? '+' : ''}${fmtCr(m.credits)}</b></div><div><small>Neue Module</small><b>${m.modules}</b></div></div>
        ${prod.length ? `<div class="section" style="margin-top:14px"><h3>Produziert</h3><div class="box rows">${prod.map(([id, n]) => `<div class="row">${wareMark(id)}<div class="grow"><div class="title" style="font-weight:500">${esc(WARES[id].name)}</div></div><div class="right"><b>${fmtAmount(n)}</b></div></div>`).join('')}</div></div>` : ''}`,
        `<button class="btn primary" ${act('modal-close')}>Weiter</button>`);
    }
    case 'welcome': return welcomeModal(ui.restoreHint, m.step ?? 0);
    case 'akte': return akteModal(state);
    case 'help': { const h = helpModalParts(m.topic); return modalShell(h.title, h.body, h.foot, m.topic ? 'Hilfe' : 'X4 Sektorbau'); }
    case 'chart':
      return modalShell(m.spec.title, bigChart(state, m.spec, m.hours), `<button class="btn" ${act('modal-close')}>Schließen</button>`, m.spec.sub ?? '');
    case 'wareIcons': {
      // Vergleich: alle Waren in beiden Stilen nebeneinander, nach Gruppen
      const groups = new Map<string, string[]>();
      for (const w of Object.values(WARES).sort((a, b) => a.tier - b.tier || a.name.localeCompare(b.name, 'de'))) groups.set(w.group, [...(groups.get(w.group) ?? []), w.id]);
      const body = `<p class="lead">Links „Linie“, rechts „Leuchtend“. Den Stil stellst du in den Einstellungen ein.</p>
        <div class="segment" style="margin:10px 0 14px">${(['line', 'glow'] as const).map((st) => `<button class="${ui.iconStyle === st ? 'on' : ''}" ${act('icon-style', { style: st })}>${st === 'glow' ? 'Leuchtend' : 'Linie'}</button>`).join('')}</div>
        ${[...groups].map(([g, ids]) => `<div class="section"><h3>${esc(GROUP_LABEL[g as keyof typeof GROUP_LABEL] ?? g)}</h3><div class="wi-grid">${ids.map((id) => `<div class="wi-cell"><div class="wi-pair">${wareIcon(id, 30, 'line')}${wareIcon(id, 30, 'glow')}</div><span>${esc(WARES[id].name)}</span></div>`).join('')}</div></div>`).join('')}`;
      return modalShell('Warensymbole', body, `<button class="btn" ${act('modal-close')}>Schließen</button>`);
    }
    case 'superseded': return modalShell('In anderem Fenster geöffnet', `<p class="lead" style="margin:0">Das Spiel läuft inzwischen in einem anderen Fenster oder wurde neu gestartet. Damit der neuere Stand nicht überschrieben wird, speichert dieses Fenster nicht mehr.</p><p class="small muted" style="margin:10px 0 0">Neu laden übernimmt den zuletzt gespeicherten Stand.</p>`, `<button class="btn primary" ${act('reload-page')}>Neu laden</button>`);
    case 'zentrale': return zentraleHtml(state);
    case 'lage': return modalShell('Lagewand', lageBody(state), `<button class="btn" ${act('modal-close')}>Zurück</button>`, 'Einsatzzentrale');
    case 'devtools': {
      const body = `<p class="lead">Werkzeuge zum Ausprobieren. Sie ändern Werte und Ansichten, nicht den Spielstand.</p>
        <div class="section"><h3>Karte</h3><div class="box rows"><div class="row tap" ${act('dev-reveal')}>${icon('galaxy', 20)}<div class="grow"><div class="title">Alle Sektoren aufdecken</div><div class="sub">Nur die Ansicht der Galaxiekarte – ${devRevealAll() ? 'eingeschaltet' : 'aus'}</div></div><b class="${devRevealAll() ? 'pos' : 'muted'}">${devRevealAll() ? 'An' : 'Aus'}</b></div></div></div>
        ${tuneSection(m.level)}
        <div class="section"><h3>Ausrüstungsstufe (alt)</h3><div class="segment">${([1, 2, 3] as const).map((g) => `<button class="${simGear() === g ? 'on' : ''}" ${act('mg-gear', { gear: g })}>${g === 1 ? 'Standard' : g === 2 ? 'Verbessert' : 'Spitze'}</button>`).join('')}</div>
        <p class="small muted" style="margin:8px 0 0">Alte Stufen für Waffen, Schild und Antrieb im Simulator – zum Vergleich mit der neuen Ausrüstung im Hangar.</p></div>`;
      return modalShell('Wartung', body, `<button class="btn" ${act('modal-close')}>Zurück</button>`, 'Einsatzzentrale · Entwicklung');
    }
    case 'minigames': return modalShell('Simulator', simHomeHtml(m), `<button class="btn" ${act('modal-close')}>Schließen</button>`, 'Einsatzzentrale');
    case 'mgGame': {
      const g = simGameHtml(m);
      return modalShell(g.title, g.body, `<button class="btn" ${act('mg-home')}>Zurück</button>`, g.eyebrow);
    }
    case 'loadout': {
      // Hangar: Platzliste und Auswahl je Platz (siehe loadoutView.ts)
      return loadoutView(m);
    }
    case 'shipArt': {
      // Vergleich der Darstellungen des eigenen Jägers: KI-Bild, vorab gerendert (3D), gezeichnet
      const cur = shipArt(), kind = fighterKind();
      const card = (k: FighterKind | null, a: ShipArt, name: string, sub: string, url: string | undefined) => {
        const on = cur === a && (a === 'vector' || kind === k);
        return `<div class="art-card ${on ? 'on' : ''}">
        <div class="art-big">${url ? `<img src="${url}" alt="${esc(name)}">` : '<span>Noch kein Bild vorhanden.</span>'}</div>
        <div class="art-meta"><div class="grow"><b>${esc(name)}</b><small>${esc(sub)}</small></div>
        ${url ? `<div class="art-small" title="In Spielgröße"><img src="${url}" alt="" style="width:${a === 'vector' ? 30 : a === 'ai' ? 40 : 46}px"></div>` : ''}</div>
        <button class="btn small ${on ? 'on' : ''}" ${url ? act('ship-art', { art: a, kind: k ?? kind }) : 'disabled'}>${on ? 'Im Spiel aktiv' : 'Im Spiel verwenden'}</button></div>`;
      };
      const section = (k: FighterKind) => `<div class="section"><h3>${esc(FIGHTER_NAME[k])}</h3><div class="art-grid">
        ${card(k, 'ai', `${FIGHTER_NAME[k]} – KI-Bild`, 'Aus einem Bildgenerator (ChatGPT)', spriteUrl(spriteName(k, 'ai')))}
        ${card(k, 'render', `${FIGHTER_NAME[k]} – gerendert`, k === 'split' ? '3D-Modell nach dem Designkatalog' : '3D-Modell, erster Entwurf', spriteUrl(spriteName(k, 'render')))}</div></div>`;
      const body = `<p class="lead">Dein Jäger im Kampf-Minispiel. Wähle Bauart und Darstellung; unten rechts jeweils in Spielgröße.</p>
        ${section('split')}${section('argon')}
        <div class="section"><h3>Bisherige Grafik</h3><div class="art-grid">${card(null, 'vector', 'Gezeichnet', 'Live per Code – Neon-Stil', fighterVectorUrl())}</div></div>`;
      return modalShell('Dein Jäger', body, `<button class="btn" ${act('mg-back')}>Zurück</button><button class="btn primary" ${act('ship-art-try')}>Im Kampf ausprobieren</button>`, 'Grafik-Vergleich');
    }
    case 'alerts': {
      const alerts = allAlerts(state);
      return modalShell('Engpässe & Hinweise', alerts.length ? `<div class="box rows">${alerts.map((a) => `<div class="row tap" ${act('open-station', { id: a.station, tab: 'overview' })}>${icon('warn', 20, a.severity === 'bad' ? 'neg' : 'warn-text')}<div class="grow"><div class="sub wrap" style="color:var(--text)">${esc(a.text)}</div>${a.ware ? `<div class="sub wrap">${esc(hintFor(state, stationById(state, a.station)!, a.ware))}</div>` : ''}</div>${icon('chev', 20, 'chev')}</div>`).join('')}</div>` : '<div class="empty">Alles läuft. Keine Engpässe.</div>', `<button class="btn" ${act('modal-close')}>Schließen</button>`);
    }
    case 'export': return modalShell('Spielstand sichern', `<p class="lead">Kopiere diesen Text und bewahre ihn auf. Mit „Spielstand laden“ kannst du ihn später wieder einfügen.</p><textarea id="exportText" readonly>${esc(m.text ?? JSON.stringify(state))}</textarea><p class="small muted" id="copyStatus"></p>`, `<button class="btn" ${act('modal-close')}>Schließen</button>${canDownload() ? `<button class="btn" ${act('download-export')}>${icon('save', 18)}Als Datei</button>` : ''}<button class="btn primary" ${act('copy-export')}>Kopieren</button>`);
    case 'backups': {
      const when = (t: number): string => new Date(t).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      const list = m.list;
      const pick = list?.find((b) => b.id === m.confirm);
      if (pick) return modalShell('Sicherung laden?', `<p class="lead">Spielstand vom ${esc(when(pick.created))} laden?</p><div class="box rows"><div class="row">${icon('clock', 20)}<div class="grow"><div class="title" style="font-weight:500">${esc(pick.label || 'Sicherung')}</div><div class="sub">${esc(when(pick.created))}</div></div></div></div><p class="small muted">Dein jetziger Stand wird vorher selbst gesichert – du kannst also jederzeit zurück.</p>`, `<button class="btn" ${act('backups')}>Zurück</button><button class="btn primary" ${act('backup-restore', { id: String(pick.id) })}>Laden</button>`);
      const rows = !list ? '<p class="small muted">Lade …</p>' : list.length ? `<div class="box rows">${list.map((b) => `<div class="row tap" ${act('backup-pick', { id: String(b.id) })}>${icon('clock', 20)}<div class="grow"><div class="title" style="font-weight:500">${esc(when(b.created))}</div><div class="sub wrap">${esc(b.label || 'Sicherung')}</div></div>${icon('chev', 20, 'chev')}</div>`).join('')}</div>` : '<p class="small muted">Noch keine Sicherung – die erste entsteht beim Spielen nach wenigen Minuten.</p>';
      return modalShell('Automatische Sicherungen', `<p class="lead">Beim Spielen wird alle 20 Minuten gesichert, dazu bei jedem Start. Es bleiben die letzten zehn und für die vergangenen zwei Wochen je Tag eine.</p>${m.note ? `<p class="small good">${esc(m.note)}</p>` : ''}${rows}<p class="small muted">Die Sicherungen liegen im Speicher dieses Browsers. Für ein anderes Gerät oder zur Sicherheit: „Spielstand sichern“ als Datei.</p>`, `<button class="btn" ${act('modal-close')}>Schließen</button><button class="btn primary" ${act('backup-now')}>Jetzt sichern</button>`);
    }
    case 'import': return modalShell('Spielstand laden', `<p class="lead">Füge einen gesicherten Spielstand ein. Der aktuelle Stand wird ersetzt – vorher aber automatisch gesichert.</p><label class="btn block file-btn">${icon('save', 18)}Datei wählen …<input type="file" id="importFile" accept=".json,.txt,application/json,text/plain" data-change="import-file" hidden></label><textarea id="importText" placeholder="{&quot;version&quot;:1, …}"></textarea>${m.error ? `<p class="small neg">${esc(m.error)}</p>` : ''}`, `<button class="btn" ${act('modal-close')}>Abbrechen</button><button class="btn primary" ${act('import-do')}>Laden</button>`);
    case 'home': {
      const s = state.ships.find((x) => x.id === m.ship);
      return modalShell('Heimatstation wählen', `<div class="box rows"><div class="row tap" ${act('set-home', { id: m.ship, st: '' })}>${icon('fleet', 20)}<div class="grow"><div class="title">Keiner Station (frei)</div><div class="sub wrap">Sektorbefehle, Handelsrouten und Einzelaufträge</div></div>${s && !s.home ? icon('check', 20, 'pos') : ''}</div>${state.stations.map((st) => `<div class="row tap" ${act('set-home', { id: m.ship, st: st.id })}>${icon('station', 20)}<div class="grow"><div class="title">${esc(st.name)}</div><div class="sub">${esc(sector(st.sector).name)}</div></div>${s?.home === st.id ? icon('check', 20, 'pos') : ''}</div>`).join('')}</div>`, `<button class="btn" ${act('modal-close')}>Abbrechen</button>`);
    }
    case 'vendor': return vendorModal(state, ui, m);
    case 'storage': return storageModal(state, m.station, m.ware, !!m.back);
    case 'buildMove': return buildMoveModal(state, m);
    case 'planPick': return modalShell('Endprodukt wählen', pickerModal(state, m.group, ui.search.picker ?? ''), `<button class="btn" ${act('modal-close')}>Fertig</button>`, 'Stationsplaner');
    case 'sell':
    case 'buy': {
      const v = m.type === 'sell' ? sellModalHtml(state, m) : buyModalHtml(state, m);
      return `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(v.title)}"><div class="sheet-head"><h1><span class="eyebrow">${esc(v.eyebrow)}</span>${esc(v.title)}</h1><button class="icon-btn" ${act('modal-close')} aria-label="Schließen">${icon('close', 22)}</button></div><div class="sheet-body">${v.body}</div><div class="modal-foot">${v.foot}</div></div>`;
    }
    case 'planDiagram': return diagramEditor(state, ui);
    case 'planBuild': return modalShell('Plan in Station bauen', buildModal(state, computePlan(ui.plan)), `<button class="btn" ${act('modal-close')}>Abbrechen</button>`, 'Stationsplaner');
    case 'courier': return deliveryModal(state, m);
    case 'trade':
    case 'holdSell': {
      const v = m.type === 'trade' ? tradeModalHtml(state, m) : holdSellModalHtml(state, m);
      if (!v) return modalShell('Laderaum verkaufen', '<div class="box empty">Der Laderaum ist leer.</div>', `<button class="btn" ${act('modal-close')}>Schließen</button>`);
      return `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(v.title)}"><div class="sheet-head"><h1><span class="eyebrow">${esc(v.eyebrow)}</span>${esc(v.title)}</h1><button class="icon-btn" ${act('modal-close')} aria-label="Schließen">${icon('close', 22)}</button></div><div class="sheet-body">${v.body}</div><div class="modal-foot">${v.foot}</div></div>`;
    }
    case 'autoWares': {
      const sh = state.ships.find((x) => x.id === m.ship);
      if (!sh) return '';
      const list = WARE_IDS.filter((id) => WARES[id].storage === SHIP_MAP[sh.cls].storage).sort((a, b) => WARES[a].name.localeCompare(WARES[b].name, 'de'));
      const sel = sh.autoWares ?? [];
      return modalShell('Waren im freien Handel', `<p class="small muted" style="margin-top:0">Ohne Auswahl handelt der Pilot mit allen Waren. Mit Auswahl nur mit diesen – die Versorgung der Heimatstation bleibt davon unberührt.</p>
        <div class="pills"><button class="pill ${sel.length ? '' : 'teal'}" ${act('auto-ware-all', { id: sh.id })}>Alle</button>${list.map((id) => `<button class="pill ${sel.includes(id) ? 'teal' : ''}" ${act('auto-ware', { id: sh.id, ware: id })}>${wareMark(id, 8)}${esc(WARES[id].name)}</button>`).join('')}</div>`, `<button class="btn" ${act('modal-close')}>Fertig</button>`, sh.name);
    }
    case 'survey': {
      const info = fieldById(m.field);
      if (!info) return '';
      const miners = state.ships.filter((x) => SHIP_MAP[x.cls].role === 'miner' && !x.survey);
      const rows = miners.map((x) => `<div class="row tap" ${act('field-up', { f: m.field, sh: x.id })}>${icon('miner', 20)}<div class="grow"><div class="title">${esc(x.name)}</div><div class="sub wrap">${esc(x.status)}</div></div>${icon('chev', 20, 'chev')}</div>`).join('');
      return modalShell('Feld vermessen', `<p class="small muted" style="margin-top:0">Der Miner liefert seine Ladung ab, fliegt zum ${esc(WARES[info.field.ware].name)}-Feld und kartiert es eine Stunde lang. Kosten ${fmtCr(FIELD_STEPS[0].cost)}. Danach ist der Vorrat um die Hälfte größer.</p>${miners.length ? `<div class="box rows">${rows}</div>` : '<div class="box empty">Dafür brauchst du einen Miner.</div>'}`, `<button class="btn" ${act('modal-close')}>Abbrechen</button>`);
    }
    case 'explore': {
      const ships = state.ships.filter((x) => SHIP_MAP[x.cls].role === 'trader');
      const p = marketInfo(m.key);
      const rows = ships.map((x) => `<div class="row tap" ${act('explore', { k: m.key, sh: x.id })}>${icon('trader', 20)}<div class="grow"><div class="title">${esc(x.name)}</div><div class="sub wrap">${esc(x.status)}</div></div>${icon('chev', 20, 'chev')}</div>`).join('');
      return modalShell('Station erfassen', `<p class="small muted" style="margin-top:0">Das Schiff fliegt zu <b>${esc(p.name)}</b> (${esc(SECTOR_MAP[p.sector].name)}), dockt an und erfasst Preise und Bestände. Unterwegs erfasst es auch Stationen, an denen es vorbeifliegt.</p>${ships.length ? `<div class="box rows">${rows}</div>` : '<div class="box empty">Dafür brauchst du einen Transporter.</div>'}`, `<button class="btn" ${act('modal-close')}>Abbrechen</button>`);
    }
    case 'courierShip': {
      const v = deliveryModalHtml(state, m);
      if (!v) return modalShell('Lieferauftrag', '<div class="box empty">Der Auftrag ist nicht mehr verfügbar.</div>', `<button class="btn" ${act('modal-close')}>Schließen</button>`);
      return `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(v.title)}"><div class="sheet-head"><h1><span class="eyebrow">${esc(v.eyebrow)}</span>${esc(v.title)}</h1><button class="icon-btn" ${act('modal-close')} aria-label="Schließen">${icon('close', 22)}</button></div><div class="sheet-body">${v.body}</div><div class="modal-foot">${v.foot}</div></div>`;
    }
  }
}

/** Manuelles Umladen zwischen Stationslager und Baulager */
function buildMoveModal(state: GameState, m: Extract<Modal, { type: 'buildMove' }>): string {
  const st = stationById(state, m.station);
  if (!st) return '';
  const w = WARES[m.ware];
  const lim = buildMoveLimits(st, m.ware);
  const need = buildDemand(st)[m.ware] ?? 0;
  const have = st.buildStore?.[m.ware] ?? 0;
  // Aufrunden, damit auch Bruchteile umgeladen werden können (die Engine begrenzt auf das Mögliche)
  const maxIn = Math.ceil(lim.toBuild - 1e-6), maxOut = Math.ceil(lim.toStation - 1e-6);
  const vIn = Math.min(maxIn, m.toBuild ?? maxIn), vOut = Math.min(maxOut, m.toStation ?? maxOut);
  const step = (max: number) => Math.max(1, Math.round(max / 100));
  const part = (label: string, field: string, dir: number, max: number, v: number, empty: string) => `<div class="field" style="margin-top:14px">
      <label for="${field}">${label} · <b class="num">${fmtAmount(v)}</b></label>
      ${max >= 1 ? `<input type="range" id="${field}" min="0" max="${max}" step="${step(max)}" value="${v}" data-change="${field}">
      <button class="btn small${dir > 0 ? ' primary' : ''}" style="margin-top:8px" ${act('build-move', { st: st.id, ware: m.ware, n: String(dir * v) })} ${v < 1 ? 'disabled' : ''}>${dir > 0 ? 'Ins Baulager laden' : 'Ins Stationslager laden'}</button>`
      : `<p class="small muted" style="margin:4px 0 0">${empty}</p>`}</div>`;
  return modalShell(`Umladen: ${w.name}`, `
    <p class="lead" style="margin-bottom:6px">Stationslager <b class="num">${fmtAmount(st.inventory[m.ware] ?? 0)}</b> · Baulager <b class="num">${fmtAmount(have)}</b> von <b class="num">${fmtAmount(need)}</b> gebraucht.</p>
    <p class="small muted" style="margin:0">Umladen geht ohne Schiff, nur innerhalb dieser Station. Ins Baulager passt höchstens, was die Bauliste noch braucht.</p>
    ${part('Ins Baulager', 'build-move-in', 1, maxIn, vIn, (st.inventory[m.ware] ?? 0) < 1 ? 'Im Stationslager liegt nichts davon.' : 'Das Baulager hat schon alles, was gebraucht wird.')}
    ${part('Zurück ins Stationslager', 'build-move-out', -1, maxOut, vOut, have < 1 ? 'Im Baulager liegt nichts davon.' : 'Im Stationslager ist kein Platz dafür.')}`,
    `<button class="btn" ${act('modal-close')}>Fertig</button>`, st.name);
}

/** Kauforder: Preis, bis zu dem die Station kauft – NPC-Händler und Fabrikfrachter liefern dann direkt an */
function buyOrderField(state: GameState, st: Station, ware: string): string {
  const w = WARES[ware];
  const rule = tradeRule(st, ware);
  const src = npcSource(state, st.sector, ware);
  const p = rule.price ?? Math.round(src?.price ?? w.price.avg);
  const hint = rule.price == null
    ? 'Ohne Kauforder kaufen NPC-Händler beim günstigsten Anbieter im Sektor und berechnen dessen Preis.'
    : `NPC-Händler und die Frachter der Fabriken liefern an, solange sie die Ware für höchstens ${fmtCr(rule.price)} bekommen – je höher dein Gebot, desto lieber kommen sie.`;
  return `<div class="field" style="margin-top:16px"><label for="buyPrice">Kauforder · ${rule.price == null ? 'keine' : `bis ${fmtCr(rule.price)} je Einheit`}</label>
      <input type="range" id="buyPrice" min="${w.price.min}" max="${w.price.max}" step="1" value="${p}" data-change="buy-price" data-st="${st.id}" data-ware="${ware}">
      <div class="small muted" style="display:flex;justify-content:space-between"><span>${fmtCr(w.price.min)}</span><span>Ø ${fmtCr(w.price.avg)}${src ? ` · günstigster Anbieter jetzt ${fmtCr(src.price)}` : ''}</span><span>${fmtCr(w.price.max)}</span></div>
      <p class="small muted" style="margin:4px 0 0">${hint}</p>
      ${rule.price == null ? '' : `<button class="linkish" ${act('buy-price-off', { st: st.id, ware })}>Kauforder aufheben</button>`}</div>`;
}

function storageModal(state: GameState, stationId: string, ware: string, back = false): string {
  const st = stationById(state, stationId);
  if (!st) return '';
  const w = WARES[ware];
  const cap = storageCap(st);
  const wl = stationWares(st);
  const share = storageShare(st, ware, wl);
  const limit = wareLimit(st, ware, cap, wl);
  const reserve = reserveFor(st, ware, limit);
  const consumed = consumesWare(st, ware);
  const others = wl.filter((x) => x !== ware && WARES[x].storage === w.storage);
  const seg = [ware, ...others].map((x) => { const s = storageShare(st, x, wl); return `<i style="width:${(s.share * 100).toFixed(1)}%;background:${WARES[x].color}" title="${esc(WARES[x].name)}"></i>`; }).join('');
  return modalShell(`Lager: ${w.name}`, `
    <p class="lead" style="margin-bottom:10px">${esc(STORAGE_LABEL[w.storage])}-Lager dieser Station: ${fmtAmount(cap[w.storage])} m³. Im Lager: ${fmtAmount(st.inventory[ware] ?? 0)} Einheiten. <a class="link" ${act('modal-modules', { st: st.id, cat: 'storage' })}>Lager erweitern (S/M/L)</a></p>
    <div class="stack-bar">${seg}</div>
    <div class="small muted" style="margin:6px 0 16px">${[ware, ...others].map((x) => `${esc(WARES[x].name)} ${Math.round(storageShare(st, x, wl).share * 100)} %`).join(' · ')}</div>
    <div class="field"><label for="storShare">Anteil am Lagerraum · ${Math.round(share.share * 100)} % = ${fmtAmount(limit)} Einheiten${share.auto ? ' (automatisch)' : ''}</label>
      <input type="range" id="storShare" min="0" max="100" step="1" value="${Math.round(share.share * 100)}" data-change="storage-share" data-st="${st.id}" data-ware="${ware}">
      ${share.auto ? '' : `<button class="linkish" ${act('storage-auto', { st: st.id, ware, k: 'share' })}>wieder automatisch verteilen</button>`}</div>
    <div class="field" style="margin-top:16px"><label for="storReserve">Für eigene Produktion behalten · ${fmtAmount(reserve)} Einheiten${st.reserve?.[ware] === undefined ? ' (automatisch)' : ''}</label>
      <input type="range" id="storReserve" min="0" max="${Math.max(1, Math.round(limit))}" step="${Math.max(1, Math.round(limit / 100))}" value="${Math.round(Math.min(reserve, limit))}" data-change="storage-reserve" data-st="${st.id}" data-ware="${ware}">
      <p class="small muted" style="margin:4px 0 0">${consumed ? 'Die Station verbraucht diese Ware selbst. Verkäufe und Händler greifen nur auf den Teil über der Reserve zu.' : 'Die Station verbraucht diese Ware nicht – eine Reserve ist meist unnötig.'}</p>
      ${st.reserve?.[ware] === undefined ? '' : `<button class="linkish" ${act('storage-auto', { st: st.id, ware, k: 'reserve' })}>Reserve automatisch (${consumed ? '40 % der Grenze' : 'keine'})</button>`}</div>
    ${buyOrderField(state, st, ware)}`,
    `<button class="btn primary" ${act(back ? 'modal-back' : 'modal-close')}>${back ? 'Zurück zur Lieferung' : 'Fertig'}</button>`, st.name);
}

function deliveryModal(state: GameState, m: Extract<Modal, { type: 'courier' }>): string {
  const c = state.contracts.find((x) => x.id === m.contract);
  if (!c) return '';
  const w = WARES[c.ware];
  const dest = SECTOR_MAP[c.sector].tradeStation.name;
  const withStock = state.stations.filter((st) => (st.inventory[c.ware] ?? 0) >= 1);
  // station: undefined = automatisch wählen, '' = Auswahl zeigen
  const stationId = m.station ?? (withStock.length === 1 ? withStock[0].id : undefined);
  const close = `<button class="btn" ${act('modal-close')}>Abbrechen</button>`;
  if (!stationId) {
    const rows = state.stations.map((st) => {
      const have = st.inventory[c.ware] ?? 0;
      return `<div class="row ${have >= 1 ? 'tap' : ''}" ${have >= 1 ? act('courier-station', { st: st.id }) : ''}>${icon('station', 20)}<div class="grow"><div class="title">${esc(st.name)}</div><div class="sub">${fmtAmount(have)} ${esc(w.name)} auf Lager</div></div>${have >= 1 ? icon('chev', 20, 'chev') : ''}</div>`;
    }).join('');
    return modalShell('Aus welcher Station?', `<p class="lead">${esc(c.title)} · ${fmtInt(c.amount - c.delivered)} ${esc(w.name)} fehlen noch.</p><div class="box rows">${rows}</div>`, close, 'Auftrag liefern');
  }
  const o = deliveryOptions(state, c.id, stationId);
  const st = stationById(state, stationId);
  if (!o || !st) return '';
  const back = withStock.length > 1 || m.station ? `<button class="btn" ${act('courier-station', { st: '' })}>${icon('back', 18)}Station</button>` : '';
  const courierOk = o.courier.amount >= 1 && state.credits >= o.courier.fee;
  const courier = `<div class="row"><span class="ware-tile" style="--c:#8fb7c4">${icon('trader', 18)}</span><div class="grow"><div class="title">Kurier anheuern</div>
      <div class="sub wrap">${fmtAmount(o.courier.amount)} ${esc(w.name)} in einer Fahrt · ca. ${fmtDur(o.courier.eta)} · startet sofort</div></div>
      <div class="right"><b class="neg">−${fmtCr(o.courier.fee)}</b><div class="small muted">10 % Gebühr</div></div></div>
    <div class="row" style="justify-content:flex-end"><button class="btn small ${courierOk ? 'primary' : 'disabled'}" ${act('courier', { c: c.id, st: st.id })}>Kurier senden</button></div>`;
  const ships = o.ships.map((x) => {
    const cls = SHIP_MAP[x.ship.cls];
    const save = Math.round(x.amount * w.price.avg * 0.1);
    const info = x.reason ? `<span class="warn-text">${esc(x.reason)}</span>` : `${x.trips} Fahrt${x.trips === 1 ? '' : 'en'} à ${fmtAmount(Math.min(x.perTrip, x.amount))} · fertig in ca. ${fmtDur(x.eta)}${x.busy ? ' nach laufender Fahrt' : ''}`;
    return `<div class="row" data-key="dv${x.ship.id}" style="flex-wrap:wrap"><span class="ware-tile" style="--c:#5ff0d8">${icon('trader', 18)}</span>
      <div class="grow"><div class="title">${esc(x.ship.name)}</div><div class="sub wrap"><span class="muted">${esc(cls.name)}</span> · ${x.busy ? esc(x.ship.status) : 'frei'}</div><div class="sub wrap">${info}</div></div>
      ${x.reason ? '' : `<div class="right"><b class="pos">spart ${fmtCr(save)}</b></div>
      <div style="width:100%;display:flex;justify-content:flex-end;margin-top:6px"><button class="btn small" ${act('deliver-ship', { c: c.id, st: st.id, ship: x.ship.id })}>Mit ${esc(cls.name.split(' ')[0])} liefern</button></div>`}</div>`;
  }).join('');
  const reserveNote = o.sellable + 0.5 < Math.min(o.stock, o.need) ? `<p class="small muted" style="margin:6px 0 0">Eigene Transporter lassen die Lager-Reserve unangetastet (${fmtAmount(o.stock - o.sellable)} Einheiten), der Kurier nimmt alles. <a class="link" ${act('storage-open', { st: st.id, ware: c.ware })}>Reserve anpassen</a></p>` : '';
  const body = `<p class="lead">${esc(st.name)} → ${esc(dest)} · noch ${fmtAmount(o.need)} ${esc(w.name)} offen, ${fmtAmount(o.stock)} auf Lager.</p>
    <div class="section"><h3>Sofort, gegen Gebühr</h3><div class="box rows">${courier}</div></div>
    <div class="section"><h3>Eigener Transporter, ohne Gebühr</h3>${ships ? `<div class="box rows">${ships}</div>${reserveNote}` : '<div class="box empty">Keine Transporter in der Flotte.</div>'}</div>`;
  return modalShell('Wer liefert?', body, `${back}${close}`, c.title);
}

function modalShell(title: string, body: string, foot: string, eyebrow = ''): string {
  return `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-head"><h1>${eyebrow ? `<span class="eyebrow">${esc(eyebrow)}</span>` : ''}${esc(title)}</h1><button class="icon-btn" ${act('modal-close')} aria-label="Schließen">${icon('close', 22)}</button></div><div class="sheet-body">${body}</div><div class="modal-foot">${foot}</div></div>`;
}

function modulesModal(state: GameState, ui: UIState, m: Extract<Modal, { type: 'modules' }>): string {
  const st = stationById(state, m.station);
  if (!st) return '';
  const cats: [string, string][] = [['production', 'Produktion'], ['storage', 'Lager'], ['habitat', 'Wohnen'], ['dock', 'Andocken'], ['shipyard', 'Werft'], ...(state.blueprints.includes('cooling_mantle') || st.sector === 'f-glut1' ? [['cooling', 'Schutz'] as [string, string]] : [])];
  const sun = sector(st.sector).sunlight;
  const q = ui.search.modules ?? '';
  const inCat = (d: ModuleDef) => (m.cat === 'production' || m.cat === 'storage' || m.cat === 'shipyard' || m.cat === 'habitat' || m.cat === 'cooling' ? d.kind === m.cat : d.kind === 'dock' || d.kind === 'pier');
  // Mit Suchtext wird über alle Kategorien gesucht; immer alphabetisch
  // Rhak-Baupläne erst, wenn die Familie entdeckt ist
  const list = MODULES.filter((d) => d.kind !== 'core' && (!d.rhak || !!SECTOR_MAP['f-rhak']) && (q ? true : inCat(d)) && (!ui.ownedOnly || state.blueprints.includes(d.id)) && matches(q, d.name, d.ware && WARES[d.ware].name, d.ware && GROUP_LABEL[WARES[d.ware].group]))
    .sort(byName);
  const cards = list.map((d) => {
    const bp = blueprintState(state, d.id);
    const afford = state.credits >= d.cost;
    let io = '';
    if (d.kind === 'production' && d.ware) {
      const ins = inputsPerHour(d.ware);
      io = `<div class="flow" style="grid-column:1/-1">${ins.map((i) => `<span class="io">${wareMark(i.ware, 7)}<b>${fmtAmount(i.amount)}</b>${esc(WARES[i.ware].name)}</span>`).join('')}${ins.length ? `<span class="arrow">${icon('arrowRight', 16)}</span>` : ''}<span class="io" style="border-color:${WARES[d.ware].color}">${wareMark(d.ware, 7)}<b>${fmtAmount(outputPerHour(d.ware, sun))}</b>${esc(WARES[d.ware].name)} / h</span></div>`;
    }
    const lead = d.kind === 'production' && d.ware ? wareTile(d.ware) : `<span class="ware-tile" style="--c:#8fb7c4">${icon(moduleIcon(d.kind), 18)}</span>`;
    const desc = d.kind === 'cooling' ? `Schützt bis zu ${MANTLE_COVERS} Produktionsmodule in Glutsee I vor dem Strahlungssturm. Jedes geschützte Modul verbraucht je Sturm ${COOLANT_PER_MODULE} Supraflüssiges Kühlmittel aus dem Lager – geht es aus, überhitzt die Station. Baumaterial:` : d.kind === 'storage' ? `${fmtInt(d.capacity ?? 0)} m³ ${STORAGE_LABEL[d.storage!]}` : d.kind === 'habitat' ? `Wohnraum für ${fmtInt(d.housing ?? 0)} Bewohner. Arbeitskräfte siedeln sich später an, wenn Nahrung und Medizin da sind.` : d.kind === 'dock' ? 'Andockplätze für M- und S-Schiffe' : d.kind === 'pier' ? 'Andockplätze für L-Schiffe (Wyvern, Buffalo)' : d.kind === 'shipyard' ? (d.yardSize === 'XL' ? 'Für Träger und Schlachtschiffe – die kommen mit den Kampfschiffen. Größte und teuerste Werft.' : d.yardSize === 'L' ? 'Baut Wyvern und Buffalo aus eigenen Waren. Braucht einen Pier für die fertigen Schiffe.' : 'Baut Alligator, Tuatara und Boa aus eigenen Waren. Bietet auch Andockplätze für S/M.') + ' Baumaterial:' : `${esc(GROUP_LABEL[WARES[d.ware!].group])} · Stufe ${WARES[d.ware!].tier}${['Split', 'Universal', 'Argon'].includes(d.method) ? '' : ' · ' + esc(d.method)}`;
    const sunLow = !!d.minSun && baseSun(st.sector) < d.minSun;
    const action = sunLow ? `<span class="small muted" style="margin-right:auto">Braucht mindestens ${d.minSun} % Sonne – nur in Glutsee I</span>` : bp === 'owned'
      ? `${afford ? '' : '<span class="small muted" style="margin-right:auto">startet, sobald Credits reichen</span>'}<button class="btn small primary" ${act('queue', m.at === undefined ? { st: st.id, def: d.id } : { st: st.id, def: d.id, at: m.at })}>${icon('plus', 16)}${m.at === undefined ? 'Einplanen' : `An Position ${m.at + 1}`}</button>`
      : (() => {
        const go = vendorsFor(d.id).find((v) => vendorOffer(state, v, d.id) !== 'far');
        const lockPill = bp === 'buyable' ? `<span class="small muted" style="margin-right:auto">Bauplan ${fmtCr(d.blueprintCost)}</span>` : `<span class="pill" style="margin-right:auto">${icon('lock', 13)} Ruf ${d.repRequired} ${FACTIONS[bestRepFor(state, d.id).faction].short}</span>`;
        return `${lockPill}${go ? `<button class="btn small ${bp === 'buyable' ? 'amber' : ''}" ${act('goto-vendor', { id: go.id })}>${icon('arrowRight', 15)}${go.npc ? 'Zur Werft' : 'Zum Vertreter'}</button>` : ''}`;
      })();
    return `<div class="module-card box ${bp === 'locked' ? 'locked' : ''}" data-key="${d.id}">${lead}<div style="min-width:0"><div class="title" style="font-weight:600">${esc(d.name)}</div><div class="small muted">${desc}</div></div>
      ${io}<div class="flow" style="grid-column:1/-1">${Object.entries(d.materials).map(([id, n]) => `<span class="io ${(st.buildStore?.[id] ?? 0) + marketSupply(state, id) < n ? 'lack' : ''}">${wareMark(id, 7)}<b>${fmtAmount(n)}</b>${esc(WARES[id].name)}</span>`).join('')}</div>
      <div class="meta" style="grid-column:1/-1"><span>Material ca. <b>${fmtCr(d.cost)}</b></span><span>Bauzeit <b>${fmtDur(d.buildTime)}</b></span></div>
      <div class="actions">${action}</div></div>`;
  }).join('');
  const nBuy = list.filter((d) => blueprintState(state, d.id) === 'buyable').length;
  const body = `${searchBox('modules', q, 'Modul oder Ware suchen …')}
    ${q ? `<p class="small muted" style="margin:-4px 0 10px">Suche in allen Kategorien · ${list.length} Treffer</p>` : `<div class="tabs wrap" style="padding:0 0 12px">${cats.map(([c, l]) => `<button class="${m.cat === c ? 'active' : ''}" ${act('modules-cat', { cat: c })}>${l}</button>`).join('')}</div>`}
    <div class="pills" style="margin-bottom:12px"><button class="pill ${ui.ownedOnly ? 'amber' : ''}" ${act('owned-only')}>${icon('check', 13)} Nur mit Bauplan</button></div>
    ${nBuy ? `<button class="bp-hint" ${act('open-blueprints')}>${icon('lock', 16)}<span>${nBuy === 1 ? '1 Bauplan' : `${nBuy} Baupläne`} hier kaufbar – bei den Vertretern vor Ort</span>${icon('chev', 16)}</button>` : ''}
    ${cards ? `<div style="display:grid;gap:10px">${cards}</div>` : `<div class="box empty-search">Nichts gefunden${q ? ` für „${esc(q)}“` : ''}.</div>`}`;
  return modalShell(m.at === undefined ? 'Modul einplanen' : `Modul an Position ${m.at + 1} einfügen`, body, `<button class="btn" ${act('modal-close')}>Fertig</button>`, `${st.name} · ${fmtCr(state.credits)} verfügbar`);
}

/** Als App installieren (nur sichtbar, wenn das Spiel unter eigener Adresse läuft) */
function appSection(): string {
  const st = installState();
  if (st === 'none') return '';
  const how: Record<string, string> = {
    ios: 'In Safari unten auf „Teilen“ tippen, dann „Zum Home-Bildschirm“.',
    samsung: 'Menü ≡ unten rechts → „Seite hinzufügen zu“ → „Startbildschirm“.',
    firefox: 'Menü ⋮ → „Installieren“ bzw. „Zum Startbildschirm hinzufügen“.',
    manual: 'Browser-Menü ⋮ oben rechts → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.',
  };
  const row = st === 'prompt'
    ? linkRow('down', 'Als App installieren', 'Eigenes Symbol auf dem Startbildschirm, Vollbild, offline spielbar', 'app-install')
    : st === 'installed'
      ? `<div class="row">${icon('check', 20, 'good')}<div class="grow"><div class="title" style="font-weight:500">Als App installiert</div><div class="sub wrap">Läuft im eigenen Fenster und auch ohne Verbindung.</div></div></div>`
      : `<div class="row">${icon('info', 20)}<div class="grow"><div class="title" style="font-weight:500">Als App installieren</div><div class="sub wrap">${esc(how[st])} Danach startet das Spiel über sein Symbol im Vollbild und läuft auch offline.</div></div></div>`;
  return `<div class="section"><h3>App</h3><div class="box rows">${row}</div></div>`;
}

/** Erzählung des Neuanfangs, Satz für Satz eingeblendet */
const WELCOME_STORY = [
  'Familie Zhin, kurz nach dem Xenon-Angriff.',
  'Der Sektor liegt in Trümmern – doch wer jetzt baut, prägt ihn für Generationen.',
  'Der Rat überträgt dir Baurechte und eine kleine Station: Kern, Dock, Container- und Erzlager.',
  'Noch läuft keine einzige Fabrik. Noch.',
  'Verdiene dein erstes Geld – und mach daraus ein Wirtschaftsimperium.',
];

/** Die Kernelemente des Spiels, je mit eigenem Bild */
const WELCOME_CORE: { icon: string; title: string; text: string; img: string; pos: string }[] = [
  { icon: 'factory', title: 'Bauen', text: 'Plane Module für deine Stationen. Schiffe liefern das Baumaterial ins Baulager.', img: PANEL_HERO.stations.src, pos: PANEL_HERO.stations.pos },
  { icon: 'miner', title: 'Fördern und herstellen', text: 'Miner holen Erz, Silizium und Gas. Fabriken verarbeiten sie nach den echten X4-Rezepten.', img: PANEL_HERO.planner.src, pos: PANEL_HERO.planner.pos },
  { icon: 'trader', title: 'Handeln', text: 'Transporter verkaufen Überschüsse und bringen, was fehlt – je cleverer die Route, desto mehr Gewinn.', img: PANEL_HERO.market.src, pos: PANEL_HERO.market.pos },
  { icon: 'target', title: 'Der Kampagne folgen', text: 'Unten auf der Karte steht dein nächstes Ziel. Hinweise zeigen dir die ersten Handgriffe.', img: PANEL_HERO.missions.src, pos: PANEL_HERO.missions.pos },
];

function welcomeModal(hint?: UIState['restoreHint'], step = 0): string {
  const restore = hint ? `<div class="box rows wl-restore"><div class="row tap" ${act('backup-restore', { id: String(hint.id) })}>${icon('clock', 20)}<div class="grow"><div class="title" style="font-weight:500">Gesicherten Spielstand laden</div><div class="sub wrap">${esc(hint.label || 'Sicherung')} · ${esc(new Date(hint.created).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}</div></div>${icon('chev', 20, 'chev')}</div></div>` : '';
  const embers = `<div class="welcome-embers">${Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 37 + 11) % 96}%;animation-delay:${((i * 0.71) % 6).toFixed(2)}s;animation-duration:${(5 + (i % 4) * 0.8).toFixed(1)}s;--dx:${((i % 5) - 2) * 14}px"></i>`).join('')}</div>`;
  const dots = `<div class="wl-dots" aria-label="Schritt ${step + 1} von 3">${[0, 1, 2].map((i) => `<i class="${i === step ? 'on' : i < step ? 'done' : ''}"></i>`).join('')}</div>`;
  const foot = (back: string, next: string, delay: number) => `<div class="modal-foot wl-foot">${back}${dots}${next ? `<button class="btn primary wl-next" style="--d:${delay}s" ${act('welcome-step', { step: step + 1 })}>${next} ${icon('chev', 18)}</button>` : '<span></span>'}</div>`;
  const backBtn = step > 0 ? `<button class="btn ghost" ${act('welcome-step', { step: step - 1 })}>Zurück</button>` : `<button class="btn ghost" ${act('welcome-step', { step: 2 })}>Überspringen</button>`;
  if (step === 0) {
    return `<div class="modal welcome wl-0" role="dialog" aria-modal="true" aria-label="Willkommen">
    <div class="welcome-hero art story" style="--hero:url(${CAREER.story})">${embers}<div class="wl-eyebrow">Kapitel 0 · Der Neuanfang</div><div class="logo">X4 <em>Sektorbau</em></div></div>
    <div class="sheet-body"><div class="wl-story">${WELCOME_STORY.map((t, i) => `<p style="--d:${(0.9 + i * 0.85).toFixed(2)}s"${i === WELCOME_STORY.length - 1 ? ' class="wl-key"' : ''}>${esc(t)}</p>`).join('')}</div>${restore}</div>
    ${foot(backBtn, 'Weiter', 0.9 + WELCOME_STORY.length * 0.85)}</div>`;
  }
  if (step === 1) {
    return `<div class="modal welcome wl-1" role="dialog" aria-modal="true" aria-label="So funktioniert es">
    <div class="sheet-body"><div class="wl-head"><span class="wl-eyebrow">So wächst dein Imperium</span><h2>Vier Dinge, die alles bewegen</h2></div>
      <div class="wl-core">${WELCOME_CORE.map((c, i) => `<div class="wl-card" style="--d:${(0.35 + i * 0.45).toFixed(2)}s;--img:url(${c.img});--pos:${c.pos}"><span class="wl-ic">${icon(c.icon, 22)}<b>${i + 1}</b></span><div><b>${c.title}</b><span>${c.text}</span></div></div>`).join('')}</div></div>
    ${foot(backBtn, 'Zum Hangar', 0.35 + WELCOME_CORE.length * 0.45)}</div>`;
  }
  return `<div class="modal welcome wl-2" role="dialog" aria-modal="true" aria-label="Wähle deinen Start">
    <div class="welcome-hero art pick" style="--hero:url(${CAREER.hero})">${embers}<div class="wl-eyebrow">Hangar Zhin</div><div class="logo">Wähle deinen <em>Start</em></div></div>
    <div class="sheet-body">${restore}${hint ? '<div class="small muted" style="margin:0 0 8px">Oder neu anfangen:</div>' : ''}
      <div class="start-pick">
        <button class="start-card miner" ${act('start-game', { kind: 'mining' })}><span class="start-img" style="background-image:url(${CAREER.mining})"><em>${icon('miner', 16)}Bergbau</em></span><span class="start-txt"><b>Loslegen mit Bergbau</b><span>Tuatara-Miner (S) · 5.000 Cr</span><small>Erz oder Silizium fördern und damit einen Wirtschaftszweig voranbringen.</small></span></button>
        <button class="start-card trader" ${act('start-game', { kind: 'trading' })}><span class="start-img" style="background-image:url(${CAREER.trading})"><em>${icon('trader', 16)}Handel</em></span><span class="start-txt"><b>Loslegen mit Handel</b><span>2 Tuatara-Transporter (S) · 30.000 Cr</span><small>Feste Routen, Lieferaufträge und gute Gelegenheiten – je aktiver, desto mehr.</small></span></button>
      </div><p class="wl-hint">Beides lässt sich später ausbauen – deine Wahl bestimmt nur, womit du anfängst.</p></div>
    ${foot(`<button class="btn ghost" ${act('welcome-step', { step: 1 })}>Zurück</button>`, '', 0)}</div>`;
}

export { SPEEDS };

/** Entwicklungswerkzeug im Kampf-Reiter: Hülle und Schild aller Gegner stufenlos skalieren, mit den Werten, die im Spiel herauskommen */
function tuneSection(level: 1 | 2 | 3 | 4 | 5): string {
  return tunePanel(level, {
    levelPicker: `<div class="small muted" style="margin:10px 0 4px">Werte im Spiel auf Stufe</div>
    <div class="segment">${([1, 2, 3, 4, 5] as const).map((l) => `<button class="${level === l ? 'on' : ''}" ${act('dev-level', { level: l })}>${l}</button>`).join('')}</div>`,
    reset: act('mg-tune-reset'),
    fog: act('mg-fog-test'),
    brood: act('mg-brood-test'),
    heg: (v: string) => act('mg-heg-test', { heg: v }),
    foes: act('mg-foes-test'),
    env: (v: string) => act('mg-env-test', { env: v }),
    pale: act('mg-pale-test'),
    mods: act('mg-mods-test'),
    note: 'Gilt sofort, auch mitten im Kampf: im Pausenmenü stehen dieselben Regler. Im Endlos-Modus kommen je Welle +6 % dazu (Boss +5 %). Der Schild lädt nach 3 s ohne Treffer mit 25 % je Sekunde nach.',
  });
}
