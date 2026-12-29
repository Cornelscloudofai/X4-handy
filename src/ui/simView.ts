// Simulator: Übersicht (Heute-Leiste, Reiter Arbeit und Kampf) und eine Spielseite je Spiel mit eigener Stufe, Modus,
// Abzeichen und Start. Im Kampf gibt es drei Seiten nach gleichem Muster: Wellen, Schweres Gefecht (battleView.ts) und
// Stille Fahrt (stilleView.ts). Einstellungen zur Steuerung stehen in den Einstellungen, Entwicklerwerkzeuge in der
// Wartung der Einsatzzentrale.
import type { Level } from '../minigames/common';
import { MINI_INFO, MINI_KINDS, dailyOpts, goalsOf, mutatorsOf, type MiniKind } from '../minigames/host';
import { SHIPS, controlMode, loadout, loadoutLabel } from '../minigames/loadout';
import { AKTE, readPrologMark } from '../minigames/prologMark';
import { recordKey, type Mission } from '../minigames/missions';
import { duelPast } from '../minigames/duelMemory';
import { DATA, JOB_COLOR, JOB_DOES, JOB_NAME } from '../minigames/duelCrew';
import { faceHtml, slug } from '../render/portraits';
import { duelTeaser } from './duelHangar';
import { fleetHtml } from './duelFleetView';
import type { PrizeId } from '../minigames/duelFleet';
import { foeSetup } from './duelHuntView';
import type { GoalId } from '../minigames/duelHunt';
import { DUEL_SHIPS } from '../minigames/duelShip';
import { COMBAT_KINDS, SIDE_NAME, WORK_KINDS, duelRow, duelTabs, endlessHtml, endlessMission, foeCards, huntCards, huntRunning, missionCards, missionInfo, waveRow, waveTabs, type DuelView, type WaveView } from './battleView';
import { filmHero, filmList } from './films';
import { modState } from '../minigames/mods';
import { SCHOOL_CTRLS, SCHOOL_NAME, SCHOOL_SUB, fmtTime, schoolBest, schoolDone } from '../minigames/flightSchool';
import { musicFx } from '../audio/rhythm';
import { UNLOCK, best, bestPoints, dailyBest, hasBadge, totalStars, unlocked } from '../minigames/records';
import { champion, flight } from '../minigames/logbook';
import { duelShip } from '../minigames/duelGear';
import { duelFoe, FOES } from '../minigames/duelFoe';
import { questsHtml } from './duelQuestView';
import { chips, flugbuchTeaser } from './logbookView';
import { stilleHtml, stilleRow } from './stilleView';
import { feldzugHtml, modeTabs } from './feldzugView';
import { stilleView } from '../minigames/stille/pick';
import { esc } from './dom';
import { icon } from './icons';
import { artPic, artStyle } from './menuArt';

/** Reiter „Dein Schiff“ des Schweren Gefechts: Bewaffnung, Verband, Besatzung mit Erfahrung, Funde aus den Datenkernen */
function duelShipHtml(scrap?: PrizeId): string {
  const q = duelPast(), xp = (n: number) => (n ? `${n} ${n === 1 ? 'Gefecht' : 'Gefechte'} überstanden${n >= 3 ? ' (eingespielt)' : ''}` : 'neu an Bord');
  const crew = `<div class="section"><h3>Bewaffnung</h3>${duelTeaser()}</div><div class="section"><h3>Verband: deine Beuteschiffe</h3>${fleetHtml(scrap)}</div><div class="section"><h3>Besatzung</h3><div class="crew-cards">${q.crew.mates.map((m) => `<div class="crew-card">${faceHtml({ id: slug(m.name), kind: 'split', color: JOB_COLOR[m.job] }, m.name)}<b>${esc(m.name)}</b><em style="color:${JOB_COLOR[m.job]}">${JOB_NAME[m.job]}</em><small>${JOB_DOES[m.job]}</small><small class="muted">${xp(m.xp)}</small></div>`).join('')}</div>
    ${q.crew.fallen.length ? `<p class="small muted" style="margin:8px 0 0">Gefallen: ${q.crew.fallen.map(esc).join(', ')}</p>` : ''}</div>`;
  const n = Math.min(q.data, DATA.length);
  return crew + (n ? `<div class="section"><h3>Aus ihren Datenkernen · ${n} von ${DATA.length}</h3><div class="box rows">${DATA.slice(0, n).map((d) => `<div class="row"><div class="grow"><div class="title" style="font-weight:500">${esc(d.title)}</div><div class="sub wrap">${esc(d.text)}</div></div></div>`).join('')}</div></div>` : '');
}

const act = (a: string, data: Record<string, string | number> = {}) =>
  `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');

export type SimTab = 'work' | 'combat';
export type SimMission = Mission;
export interface SimHome { type: 'minigames'; tab?: SimTab }
export interface SimGame { type: 'mgGame'; kind: MiniKind; mission?: SimMission; level: Level; /** Reiter der Kampfseiten; ohne Angabe Einsätze bzw. Einzelgefecht */ view?: WaveView | DuelView; /** gewähltes Ziel einer neuen Jagd */ goal?: GoalId; /** Prise zum Zerlegen einmal angetippt */ scrap?: PrizeId }

export { COMBAT_KINDS, WORK_KINDS };
const LEVELS = [1, 2, 3, 4, 5] as const;

/** Ausrüstungsstufe des Jägers im Simulator (Entwicklerwerkzeug, Wartung) */
let gear: 1 | 2 | 3 = 1;
export const simGear = () => gear;
export const setSimGear = (g: 1 | 2 | 3) => { gear = g; };

const pts = (n: number) => Math.round(n).toLocaleString('de-DE');
const starRow = (n: number) => `<span class="mg-best" aria-label="${Math.max(0, n)} von 3 Sternen">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;

/** Sterne des gewählten Schiffs voll, darüber hinaus Erreichtes (anderes Schiff oder vor dem Flugbuch) nur als Umriss */
const shipStars = (n: number, all: number) => `<span class="mg-best" aria-label="${n} von 3 Sternen mit diesem Schiff${all > n ? `, insgesamt ${all}` : ''}">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : i <= all ? 'alt' : ''}">${i > n && i <= all ? '☆' : '★'}</i>`).join('')}</span>`;

/** Nächster sinnvoller Schritt: niedrigste freie Stufe ohne drei Sterne, sonst die höchste freie */
export function nextLevel(kind: MiniKind, mission?: SimMission): Level {
  const key = recordKey(kind, mission);
  const open = LEVELS.filter((l) => unlocked(kind, l));
  return open.find((l) => (best(key, l)?.stars ?? 0) < 3) ?? open[open.length - 1] ?? 1;
}

/** Fortschritt über die fünf Stufen als Punktreihe (Sterne je Stufe) */
function levelDots(key: string, kind: MiniKind): string {
  return `<span class="sim-dots">${LEVELS.map((l) => {
    const s = best(key, l)?.stars ?? 0;
    return `<i class="${!unlocked(kind, l) ? 'lock' : s >= 3 ? 'full' : s > 0 ? 'part' : ''}"></i>`;
  }).join('')}</span>`;
}

/** Zeile „Weiter bei …“, wenn der spielbare Anfang unterbrochen wurde (Lesezeichen je Akt) */
export function prologResume(): string {
  const m = readPrologMark();
  return m ? `<div class="row tap" ${act('prolog-resume')}>${icon('clock', 20)}<div class="grow"><div class="title" style="font-weight:500">Weiter bei „${esc(AKTE[m.akt - 1])}“</div><div class="sub wrap">Teil ${m.akt} von ${AKTE.length} der Nachtwache.</div></div>${icon('chev', 18)}</div>` : '';
}

export function simHomeHtml(m: SimHome): string {
  const tab = m.tab ?? 'work';
  const allStars = MINI_KINDS.reduce((n, k) => n + totalStars(k), 0);
  const hero = `<div class="page-hero sim-hero" style="${artStyle('more-games')}">${artPic('more-games', 'page-hero-art')}<div><b>★ ${allStars} von ${MINI_KINDS.length * 15}</b><span>${modState().parts} Modteile · Training ohne Folgen für den Sektor</span></div></div>`;
  // Heute: je Spiel eine feste Runde (Stufe 3 mit Besonderheit), waagerecht wischbar
  const today = MINI_KINDS.map((k) => {
    const mu = mutatorsOf(k).find((x) => x.id === dailyOpts(k).mutator), db = dailyBest(k);
    return `<button class="sim-day ${db != null ? 'done' : ''}" ${act('mg-daily', { kind: k })} style="${artStyle(k)}">${artPic(k, 'sim-day-art')}
      <span class="sim-day-txt"><b>${esc(MINI_INFO[k].name)}</b><small>${mu ? esc(mu.name) : 'Stufe 3'}</small><em>${db != null ? `${icon('check', 12)} ${pts(db)}` : 'offen'}</em></span></button>`;
  }).join('');
  const done = MINI_KINDS.filter((k) => dailyBest(k) != null).length;
  const heute = `<div class="section"><h3>Heute · ${done} von ${MINI_KINDS.length} gespielt</h3><div class="sim-today">${today}</div></div>`;
  const tabs = `<div class="segment mg-tabs">${([['work', 'Arbeit'], ['combat', 'Kampf']] as const).map(([id, l]) => `<button class="${tab === id ? 'on' : ''}" ${act('mg-tab', { tab: id })}>${l}</button>`).join('')}</div>`;
  const tile = (k: MiniKind, extra = '') => `<button class="sim-tile" ${act('mg-game', { kind: k })}>${artPic(k, 'sim-tile-art')}
    <span class="sim-tile-txt"><b>${esc(MINI_INFO[k].name)}</b><small>★ ${totalStars(k)}/15${extra}</small>${levelDots(k, k)}</span></button>`;
  const work = `<div class="section"><div class="sim-grid">${WORK_KINDS.map((k) => tile(k)).join('')}</div>
    <p class="small muted" style="margin:10px 0 0">Antippen öffnet die Spielseite mit Stufe, Rekorden und Abzeichen. Mit Sternen schaltest du je Spiel Stufe 4 und 5 frei.</p></div>`;
  const ship = SHIPS[loadout().ship];
  // zuerst die drei Spielarten, dann alles, was zu deinem Schiff gehört
  const combat = `${waveRow()}
    ${duelRow()}
    ${stilleRow()}
    <div class="section"><h3>Dein Schiff</h3><div class="box rows"><div class="row tap" ${act('loadout-open')}>${icon('fighter', 20)}<div class="grow"><div class="title" style="font-weight:500">${esc(ship.name)} – ${esc(ship.role)}</div><div class="sub wrap">${esc(loadoutLabel())}</div></div><span class="small muted">Hangar</span>${icon('chev', 20, 'chev')}</div></div></div>
    ${flugbuchTeaser()}
    <div class="section"><h3>Geschichte</h3><div class="box rows"><div class="row tap" ${act('prolog-start')}>${icon('play', 20)}<div class="grow"><div class="title" style="font-weight:500">Der Angriff auf Zhin</div><div class="sub wrap">Der Anfang der Kampagne: Nachtwache über der Werft, Tag 214. Dauert etwa eine Viertelstunde; unterbrechen kannst du nach dem ersten Teil jederzeit.</div></div>${icon('chev', 18)}</div>${prologResume()}</div></div>
    <div class="section"><h3>Flugschule</h3><div class="box rows">${SCHOOL_CTRLS.map((c) => {
      const b = schoolBest(c), done = schoolDone(c);
      return `<div class="row tap sim-school" ${act('mg-school', { ctrl: c })}>${icon(done ? 'check' : 'fighter', 20)}<div class="grow"><div class="title" style="font-weight:500">${esc(SCHOOL_NAME[c])}${c === controlMode() ? ' <span class="small muted">· deine Steuerung</span>' : ''}</div><div class="sub wrap">${esc(SCHOOL_SUB[c])}</div><div class="sub">${done ? `Geschafft${b != null ? ` · Bestzeit ${fmtTime(b)}` : ''}` : 'Fünf Stationen ohne Gegner, etwa zwei Minuten'}</div></div>${icon('play', 18, 'chev')}</div>`;
    }).join('')}</div>
      <p class="small muted" style="margin:10px 0 0">Reine Übung ohne Wertung. Die Steuerung stellst du in den Einstellungen um.</p></div>
    ${filmList()}`;
  return hero + heute + tabs + (tab === 'combat' ? combat : work);
}

/** Zeile unter den Stufen: was das gewählte Schiff hier geschafft hat und wer vorn liegt */
function shipLine(me: string, key: string, l: Level, b: { stars: number; points: number } | null | undefined, duel: boolean): string {
  const f = flight(me, key, l), c = champion(key, l), nm = (id: string) => esc(SHIPS[id as keyof typeof SHIPS]?.name ?? id), on = duel ? ` gegen ${esc(FOES[duelFoe()].name)}` : '';
  const mine = f ? `<b>${nm(me)}</b>${on}: ${f.stars} von 3 Sternen · ${pts(f.points)} Punkte · ${f.n === 1 ? '1 Flug' : `${f.n} Flüge`}` : `Mit <b>${nm(me)}</b>${on} noch nicht geflogen`;
  const lead = c && c.ship !== me && (!f || c.stars > f.stars || c.points > f.points) ? `Bestes Schiff: ${nm(c.ship)} mit ${c.stars} von 3 Sternen, ${pts(c.points)} Punkte` : !c && b?.stars && !duel ? `Dein früheres Ergebnis: ${b.stars} von 3 Sternen, ${pts(b.points)} Punkte. Das Schiff wurde damals noch nicht gespeichert.` : '';
  return mine + (lead ? `<br>${lead}` : '');
}

export function simGameHtml(m: SimGame): { title: string; eyebrow: string; body: string } {
  const { kind, mission } = m, info = MINI_INFO[kind], combat = COMBAT_KINDS.includes(kind);
  const key = recordKey(kind, mission), lvl = m.level, open = unlocked(kind, lvl), b = best(key, lvl);
  if (kind === 'stille') return { title: info.name, eyebrow: 'Simulator · Kommando', body: filmHero('stille', 'Stille Fahrt', 'Suchen, anschleichen, zuschlagen') + modeTabs() + (stilleView() === 'feldzug' ? feldzugHtml() : stilleHtml(lvl)) };
  // Endlos kennt nur zwei Spielarten; ein Einsatz ohne Angabe ist der Geleitschutz
  const view = m.view ?? (kind === 'duell' ? 'foe' : 'missions'), id: SimMission = view === 'endless' ? endlessMission(mission) : mission ?? 'geleit';
  const mi = combat ? missionInfo(id) : null, escort = !mission || mission === 'geleit';
  // Kampf und Gefecht: Sterne gelten je Schiff (Flugbuch), beim Gefecht zusätzlich je Gegner
  const duel = kind === 'duell', byShip = combat || duel, me = duel ? duelShip() : loadout().ship, bk = duel ? `duell@${duelFoe()}` : key;
  const hero = `<div class="page-hero sim-page-hero" style="${artStyle(kind)}">${artPic(kind, 'page-hero-art')}<div><b>${esc(info.name)}</b><span>${esc(info.sub.replace(/^Kampf: /, ''))}</span></div></div>`;
  const sides = mi && mi.sides.length > 1 ? `<div class="segment sim-sides">${mi.sides.map((k) => `<button class="${k === kind ? 'on' : ''}" ${act('mg-side', { kind: k })}>${SIDE_NAME[k]}</button>`).join('')}</div>` : '';
  const levels = `<div class="section"><h3>Stufe</h3><div class="sim-levels">${LEVELS.map((l) => {
    const ok = unlocked(kind, l), s = best(key, l)?.stars ?? 0;
    const row = byShip ? shipStars(flight(me, bk, l)?.stars ?? 0, duel ? champion(bk, l)?.stars ?? 0 : Math.max(s, champion(bk, l)?.stars ?? 0)) : starRow(s);
    return `<button class="sim-lv ${l === lvl ? 'on' : ''} ${ok ? '' : 'locked'}" ${act('mg-level', { level: l })} aria-pressed="${l === lvl}"><b>${l}</b>${ok ? row : icon('lock', 13)}</button>`;
  }).join('')}</div>
    <p class="small muted sim-lv-info">${open ? (byShip ? shipLine(me, bk, lvl, b, duel) : b ? `Rekord ${pts(b.points)} Punkte · ${b.stars} von 3 Sternen` : 'Noch nicht gespielt') : `Gesperrt: ab ${UNLOCK[lvl]} Sternen in ${esc(info.name)} – noch ${UNLOCK[lvl] - totalStars(kind)}`}</p></div>`;
  const flew = byShip ? chips(bk, me) : '';
  const book = flew ? `<div class="section"><h3>Flugbuch${duel ? ` · gegen ${esc(FOES[duelFoe()].name)}` : ''}</h3><div class="fb-chips">${flew}</div></div>` : '';
  // Hive: nur S-Jäger passen in den Schlauch
  const shipOk = !mi?.only || SHIPS[loadout().ship].cls === mi.only;
  const start = `<button class="btn primary sim-start" ${open && shipOk ? act('mg-play', { kind, ...(mission && mission !== 'geleit' ? { mission } : {}) }) : 'disabled'}>${icon('play', 18)}${!shipOk ? 'Nur mit einem S-Jäger' : open ? `Starten · Stufe ${lvl}` : 'Stufe gesperrt'}</button>${shipOk ? '' : `<p class="small muted" style="margin:6px 0 0">Der Schlauch ist zu eng für ${esc(SHIPS[loadout().ship].name)} – wähle unten einen S-Jäger (Mamba, Asp, Jaguar …).</p>`}`;
  const ship = combat ? `<div class="section"><div class="box rows"><div class="row tap" ${act('loadout-open')}>${icon('fighter', 20)}<div class="grow"><div class="title" style="font-weight:500">${esc(SHIPS[loadout().ship].name)}</div><div class="sub wrap">${esc(loadoutLabel())}</div></div><span class="small muted">Hangar</span>${icon('chev', 20, 'chev')}</div></div></div>` : '';
  // Schweres Gefecht: Einzelgefecht, Die Jagd, Dein Schiff
  if (duel) {
    const D = DUEL_SHIPS[duelShip()], F = FOES[duelFoe()], v = view as DuelView, on = huntRunning(), goal = m.goal ?? 'richtmass';
    const mine = `<div class="section"><div class="box rows"><div class="row tap" ${act('duel-hangar')}>${icon('fighter', 20)}<div class="grow"><div class="title" style="font-weight:500">Dein Schiff: ${esc(D.name)}</div><div class="sub wrap">Schiff wechseln und bewaffnen</div></div><span class="small muted">Hangar</span>${icon('chev', 20, 'chev')}</div></div></div>`;
    const top = v === 'hunt' ? filmHero('jagd', 'Die Jagd', 'Mehrere Gefechte, ein Schiff, und jeder Schaden bleibt', 'Auftakt ansehen') : filmHero('gefecht', 'Schweres Gefecht', 'Sieben Gegner, jeder kämpft anders');
    const single = `<div class="section"><h3>Gegner wählen</h3>${foeCards()}</div><div class="section" id="sl-setup"><h3>Gegen ${esc(F.name)}</h3>${foeSetup()}</div>${levels}${mine}${start}${questsHtml(duelShip())}${book}`;
    const chase = `${huntCards(goal)}${on ? '' : `<div class="section" id="sl-setup"><h3>Stufe</h3><div class="sim-levels">${LEVELS.map((l) => `<button class="sim-lv ${l === lvl ? 'on' : ''}" ${act('mg-level', { level: l })} aria-pressed="${l === lvl}"><b>${l}</b></button>`).join('')}</div></div>${mine}`}<button class="btn primary sim-start" ${act('jagd-open', { goal })}>${icon('play', 18)}${on ? 'Jagd fortsetzen' : `Jagd beginnen · Stufe ${lvl}`}</button>`;
    return { title: 'Schweres Gefecht', eyebrow: 'Simulator · Kampf', body: top + duelTabs(v) + (v === 'hunt' ? chase : v === 'ship' ? duelShipHtml(m.scrap) : single) };
  }
  const mu = mutatorsOf(kind).find((x) => x.id === dailyOpts(kind).mutator), db = dailyBest(kind);
  const day = `<div class="row tap" ${act('mg-daily', { kind })}>${icon('clock', 20)}<div class="grow"><div class="title" style="font-weight:500">Tagesaufgabe</div><div class="sub">Stufe 3${mu ? ` · ${esc(mu.name)}` : ''} · ${db != null ? `heute ${pts(db)} Punkte` : 'heute noch offen'}</div></div>${icon('play', 18, 'chev')}</div>`;
  const goals = !escort ? '' : `<div class="section"><h3>Abzeichen</h3><div class="box rows">${goalsOf(kind).map((g) => `<div class="row sim-goal ${hasBadge(kind, g.id) ? 'got' : ''}">${icon(hasBadge(kind, g.id) ? 'check' : 'star', 18)}<div class="grow"><div class="sub wrap">${esc(g.text)}</div></div></div>`).join('')}</div></div>`;
  // Wellen: endlos oder als einzelner Einsatz
  if (mi) {
    const go = `<button class="btn primary sim-start" ${act('mg-mode', { kind, mode: 'endless', mission: id })}>${icon('play', 18)}Welle 1 · gegen ${kind === 'heg' ? 'die ' : ''}${SIDE_NAME[kind]}</button>`;
    const setup = `<div class="section" id="sl-setup"><h3>${esc(mi.name)}</h3>${mi.sides.length > 1 ? sides : `<p class="small muted sim-lv-info" style="margin:0">Gegner: ${SIDE_NAME[kind]}</p>`}</div>`;
    return { title: 'Wellen', eyebrow: 'Simulator · Kampf', body: filmHero('wellen', 'Wellen', 'Ein Jäger gegen alles, was kommt') + waveTabs(view as WaveView) + (view === 'endless' ? endlessHtml(id, kind) + ship + go : missionCards(id) + setup + levels + ship + start + book + (escort ? `<div class="section"><h3>Heute</h3><div class="box rows">${day}</div></div>` : '') + goals) };
  }
  // weitere Runden der Arbeitsspiele: Leitungskette bzw. Endlos, Tagesaufgabe
  const modeTxt = info.chain ?? info.endless, mode = info.chain ? 'chain' : 'endless', top = bestPoints(kind, mode);
  const modes = `<div class="section"><h3>Weitere Runden</h3><div class="box rows">
    ${day}
    ${modeTxt ? `<div class="row tap" ${act('mg-mode', { kind, mode })}>${icon(info.chain ? 'routes' : 'target', 20)}<div class="grow"><div class="title" style="font-weight:500">${esc(modeTxt.split(':')[0])}</div><div class="sub wrap">${esc(modeTxt.split(':')[1]?.trim() ?? '')}${top ? ` · Rekord ${pts(top)}` : ''}</div></div>${icon('play', 18, 'chev')}</div>` : ''}
  </div></div>`;
  const music = kind === 'gas' ? `<div class="section"><h3>Musik-Effekte</h3><div class="segment">${([true, false] as const).map((on) => `<button class="${musicFx() === on ? 'on' : ''}" ${act('mg-musicfx', { on: on ? '1' : '0' })}>${on ? 'An' : 'Aus'}</button>`).join('')}</div>
    <p class="small muted" style="margin:8px 0 0">Gasflocken glitzern auf dem Schlag, der Nebel atmet mit dem Bass, im kräftigen Teil ein Lichtschauer.</p></div>` : '';
  return { title: info.name, eyebrow: 'Simulator · Arbeit', body: hero + levels + start + modes + music + goals };
}
