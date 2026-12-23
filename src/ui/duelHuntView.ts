// Die Jagd: Sternkarte mit den Halten, die Richtmaß voraus, unten der Zustand der Dragon und die Karte des Halts mit
// ihren Entscheidungen. Regeln und Texte stehen in minigames/duelHunt.ts
import { FOES, FOE_IDS, SCENES, oddsOf, canScene, duelFoe, duelScene, duelWing, GROUP, SQUAD, groupText } from '../minigames/duelFoe';
import { FISH, duelGear, duelShip } from '../minigames/duelGear';
import { DUEL_SHIPS, DUEL_SHIP_IDS, SPECIAL } from '../minigames/duelShip';
import type { DuelShipId, Odds } from '../minigames/duelShip';
import type { SysId } from '../minigames/duelSim';
import { faceHtml, slug } from '../render/portraits';
import { filmOff } from '../minigames/duelFilm';
import { JOB_COLOR, JOB_NAME, JOBS, SYS_NAME } from '../minigames/duelCrew';
import { duelPast } from '../minigames/duelMemory';
import { HUNT_GOALS, HUNT_STYLE, cargoOf, goalOf, type GoalId, STOP_SUB, lateAt, canPatch, choices, escortOf, foeAt, gainOf, hunt, huntShip, huntBest, readyList, readyOf, stopAt, stopText, type Hunt, type Stop, type StopKind } from '../minigames/duelHunt';
import { sailing, PRIZES } from '../minigames/duelFleet';
import { PRIZE_ART, fleetLine } from './duelFleetView';
import { spriteUrl } from '../render/shipArt';
import sky from '../assets/bg/nebelband-tuerkis.jpg';
import haze from '../assets/bg/wirbel-violett.jpg';

import { starsOf } from '../minigames/logbook';
import { esc } from './dom';
import { icon } from './icons';

export interface DuelHuntModal { /** angesehener Halt auf der Karte */ pick?: number; /** Abbrechen einmal angetippt */ stop?: boolean }
const act = (a: string, data: Record<string, string | number> = {}) => `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
const ART: Record<StopKind, string> = { kisten: 'wrack-frachter-4', konvoi: 'frachter-m-ki', geode: 'asteroid-kristall-3', nest: 'khaak-nest-kern-ki', wrack: 'wrack-frachter-2', funk: 'split-verteidigung-ki', frachter: 'frachter-m-ki', dock: 'split-dock-ki', schleier: '', rate: 'pirat-fregatte-ki', xenon: 'xenon-p-ki', richtmass: 'heg-korvette-ki', senkblei: 'heg-fregatte-ki', khaak: 'khaak-korvette-ki' };
const pic = (k: StopKind, cls: string): string => (k === 'schleier' ? `<i class="${cls} jd-haze" style="background-image:url('${haze}')"></i>` : `<img class="${cls} k-${k}" src="${spriteUrl(ART[k]) ?? ''}" alt="">`);

const isGoal = (k: StopKind): boolean => k === 'richtmass' || k === 'senkblei' || k === 'nest';
const nest = (h: Hunt): boolean => goalOf(h) === 'nest';
/** Vorsprung in Stunden, beim Nest Unruhe ohne Einheit */
const lead = (h: Hunt): string => (nest(h) ? `Unruhe ${h.lead}` : `${h.lead} h Vorsprung`);
/** Zeichen am Halt: was sie dort getan hat */
const MARK = {
  mined: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.800 2.800M16.200 16.200 19 19M19 5l-2.800 2.800M7.800 16.200 5 19" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/></svg>',
  looted: '<svg viewBox="0 0 24 24"><path d="M7 20c-3-1-4-4-2-6 0-3 3-4 4-3 0-4 5-6 7-3 3-1 5 2 4 4 2 2 1 6-3 7" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/></svg>',
};
const marks = (s: Stop): string => (s.mined || s.looted || s.bounty ? `<span class="jd-marks">${s.mined ? `<i class="m-mine" title="Zufahrt vermint">${MARK.mined}</i>` : ''}${s.looted ? `<i class="m-loot" title="schon geplündert">${MARK.looted}</i>` : ''}${s.bounty ? `<i class="m-more" title="${s.bounty} zusätzliche Gegner">+${s.bounty}</i>` : ''}</span>` : '');

// ---------- Karte ----------

/** Lage der Halte in Prozent der Karte; nach einer Flucht zeigt sie nur noch die neuen Etappen */
function layout(h: Hunt): { first: number; at: (c: number, i: number) => [number, number]; start: [number, number] } {
  const first = h.cols.length > 4 ? 3 : 0, n = h.cols.length - first, start: [number, number] = [50, 96];
  // Zeilen von unten nach oben, leicht versetzt, damit die Route nicht wie ein Raster aussieht
  return { first, start, at: (c, i) => { const k = h.cols[c].length, row = c - first; return [k === 1 ? 50 : 50 + (i - (k - 1) / 2) * (k === 2 ? 46 : 33), 97 - ((row + 1) * 70) / n + (k > 1 ? ((i * 7 + c * 3) % 3) * 2.4 - 2.4 : 0)]; } };
}
function map(h: Hunt, pick?: number): string {
  // sie rückt mit ihrem Vorsprung auf das Sprungtor zu
  const L0 = layout(h), goalY = nest(h) ? 13 : 24 - 15 * Math.min(1, h.lead / 12), { first, start } = L0, at = (c: number, i: number): [number, number] => (isGoal(h.cols[c][i].kind) && c === h.cols.length - 1 && !h.foe.met ? [50, goalY] : L0.at(c, i));
  const here = h.route.length - 1, pos = (c: number): [number, number] => (c < first ? start : at(c, h.route[c])), now = pos(here);
  const seg = (a: [number, number], b: [number, number], cls: string) => `<path class="${cls}" vector-effect="non-scaling-stroke" d="M${a[0]} ${a[1]} C${a[0]} ${(a[1] + b[1]) / 2} ${b[0]} ${(a[1] + b[1]) / 2} ${b[0]} ${b[1]}"/>`;
  let lines = '';
  for (let c = first; c < h.cols.length; c++) {
    if (c <= here) { lines += seg(pos(c - 1), pos(c), 'done'); continue; }
    const from = c - 1 <= here ? [pos(c - 1)] : h.cols[c - 1].map((_, i) => at(c - 1, i));
    for (const a of from) h.cols[c].forEach((_, i) => { lines += seg(a, at(c, i), c === here + 1 ? (h.phase === 'karte' ? (pick === i ? 'next on' : 'next') : 'far') : 'far'); });
  }
  const nodes = h.cols.map((col, c) => (c < first ? '' : col.map((s, i) => {
    const [x, y] = at(c, i), gone = c <= here && h.route[c] !== i, was = c <= here && h.route[c] === i, open = c === here + 1 && h.phase === 'karte', goal = isGoal(s.kind), hit = h.phase !== 'ende' && h.news?.at === i && c === here + 1, rest = s.until === undefined || c <= here ? null : s.until - h.hours - (open ? s.way : 0), late = rest !== null && rest < 0;
    return `<button class="jd-node ${goal ? 'goal' : ''} ${gone ? 'gone' : was ? `was ${c === here ? 'cur' : ''}` : open ? 'open' : 'far'} ${open && pick === i ? 'on' : ''} ${late ? 'late' : rest !== null && rest <= 1 ? 'soon' : ''} ${hit ? 'hit' : ''}" style="left:${x}%;top:${y}%" ${open ? act('jagd-pick', { i }) : 'disabled'}>
      <i>${pic(s.kind, 'jd-pic')}${c > here ? marks(s) : ''}</i><b>${esc(s.name)}</b><small>${open || goal ? (goal && c > here ? lead(h) : `${s.way} h Fahrt`) : STOP_SUB[s.kind]}</small>${rest !== null ? `<em>${late ? 'zu spät' : `noch ${rest + (open ? s.way : 0)} h`}</em>` : ''}</button>`;
  }).join(''))).join('');
  // die Dragon liegt neben ihrem Halt und zeigt zum angesehenen Ziel
  const aim = h.phase === 'karte' && pick !== undefined && h.cols[here + 1]?.[pick] ? at(here + 1, pick) : [now[0], now[1] - 20], rot = (Math.atan2(aim[0] - now[0], (now[1] - aim[1]) * 1.15) * 180) / Math.PI;
  const wingman = sailing();
  return `<div class="jd-map g-${goalOf(h)}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${nest(h) ? `<i class="jd-pulse" style="--p:${(3.6 - Math.min(12, h.lead) * 0.2).toFixed(1)}s"></i>` : goalOf(h) === 'richtmass' ? `<img class="jd-gate" src="${spriteUrl('sprungtor-ki') ?? ''}" alt="Sprungtor">` : '<i class="jd-patrol"></i>'}${nodes}
    <span class="jd-dragon ${here >= first ? 'at' : ''}" style="left:${now[0]}%;top:${now[1]}%"><img src="${spriteUrl(`${huntShip(h).art}-ki`) ?? ''}" alt="${huntShip(h).name}" style="transform:rotate(${rot.toFixed(0)}deg)">${wingman ? `<img class="mate" src="${spriteUrl(PRIZE_ART[wingman.id]) ?? ''}" alt="${PRIZES[wingman.id].name}" style="transform:rotate(${rot.toFixed(0)}deg)">` : ''}</span></div>`;
}

/** Vorsprung (beim Nest: Unruhe) als Leiste: vier Bereiche, jeder ein anderes Schlussgefecht */
function leadBar(h: Hunt): string {
  const Z = readyList(h), q = readyOf(h), i = Z.findIndex((z) => z.name === q.name), wing = (q.scene === 'ruhe' || q.tone === 'knapp') && !h.foe.met ? 0 : escortOf(h), known = h.foe.met || h.beyond;
  return `<div class="jd-lead ${q.tone}" aria-label="${nest(h) ? `Unruhe ${h.lead}` : `Vorsprung ${h.lead} Stunden`}"><span><small>${HUNT_GOALS[goalOf(h)].meter}</small><b>${h.lead}${nest(h) ? '' : ' h'}</b></span><em>${nest(h) ? (known ? 'die Wächterin ist gefallen' : `das Nest ist ${q.name === 'im Schwarm' ? 'wach' : q.name}`) : known ? 'angeschlagen, sie flickt noch' : `du triffst sie ${q.name}`}${wing && !(nest(h) && known) ? `, ${wing} Jäger` : ''}</em>
    <div class="jd-scale">${Z.map((z, k) => `<i class="z-${z.tone} ${k === i ? 'on' : ''}" style="flex:${z.max - (k ? Z[k - 1].max : -0.5)}"></i>`).join('')}<u style="left:${(((h.lead + 0.5) / 12.5) * 100).toFixed(1)}%"></u></div></div>`;
}

// ---------- Zustand der Dragon ----------

function ship(h: Hunt): string {
  const s = h.ship, hull = Math.round(s.hull * 100), me = huntShip(h), K = FISH[duelGear(me.id).missile], bad = (Object.entries(s.sys) as [SysId, number][]).filter(([, v]) => v < 0.6), crew = duelPast().crew.mates;
  const cell = (k: string, v: string, cls = '') => `<span class="${cls}"><small>${k}</small><b>${v}</b></span>`;
  return `<div class="jd-ship"><div class="jd-hull ${hull < 35 ? 'low' : hull < 70 ? 'mid' : ''}"><small>Hülle</small><div><b style="width:${hull}%"></b></div><em>${hull} %</em></div>
    <div class="jd-cells">${cell('Flicksätze', String(s.kits))}${me.missiles ? cell(K.short, String(Math.round(s.mis * K.stock))) : ''}${me.torps ? cell('Torpedos', String(s.torp)) : cell('Fähigkeit', SPECIAL[duelGear(me.id).special ?? me.special].short)}
      <span><small>Besatzung</small><b class="jd-crew">${JOBS.map((j, i) => faceHtml({ id: slug(crew[i].name), kind: 'split', color: JOB_COLOR[j] }, esc(`${crew[i].name}, ${JOB_NAME[j]}${s.hurt[i] ? ', verletzt' : ''}`), s.hurt[i] ? 'hurt' : '')).join('')}</b></span></div>
    ${bad.length || canPatch(h) ? `<div class="jd-bad"><span>${bad.length ? bad.map(([id, v]) => `${SYS_NAME[id]} ${v <= 0 ? 'ausgefallen' : 'angeschlagen'}`).join(', ') : 'Hülle beschädigt'}</span>${canPatch(h) ? `<button class="btn small" ${act('jagd-patch')}>${icon('wrench', 15)}Flicken</button>` : ''}</div>` : ''}${fleetLine()}</div>`;
}

// ---------- Karte des Halts ----------

const chips = (a: string[]): string => (a.length ? `<div class="jd-gains">${a.map((q) => `<span class="${/^−1|Vorsprung \+|Unruhe \+|−\d+ %|verletzt|angeschlagen$/.test(q) ? 'bad' : 'good'}">${esc(q)}</span>`).join('')}</div>` : '');
const gainText = (h: Hunt, s: Stop): string => { const g = gainOf(h, s); if (nest(h)) return g < 0 ? `Unruhe +${-g}` : g > 0 ? `Unruhe −${g}` : 'weckt nichts'; return g > 0 ? `holt ${g} h auf` : g < 0 ? `verliert ${-g} h` : 'holt nichts auf'; };
const NEST_STYLE: Record<DuelShipId, string> = {
  mamba: 'Weckt je Etappe eine Stunde weniger auf. Zwei Flicksätze, keine Torpedos, niemand zum Entern.',
  balaur: 'Weckt je Etappe eine Stunde weniger auf. Vier Kanonen, zwei Flicksätze, niemand zum Entern.',
  chimera: 'Weckt je Etappe eine Stunde weniger auf. Fünf Kanonen, zwei Flicksätze, niemand zum Entern.',
  klapperschlange: 'Weckt auf 900 Metern Länge alles, was Ohren hat. Dafür kommt kaum ein Kristall durch die Türme.',
  dragon: 'Torpedos gegen die Kristalle, Platz für fünf Flicksätze. Lange Wege wecken das Nest.',
  cobra: 'Vier Türme halten die Kha’ak-Jäger ab, sechs Flicksätze an Bord. Lange Wege wecken das Nest.',
  sturmfregatte: 'Für 400 Meter Schiff ist im Geröll kaum Platz. Dafür hält er den Schwarm am längsten aus.',
};
/** Schiffswahl vor dem ersten Kurs: jedes jagt anders */
function shipPick(h: Hunt): string {
  const cur = huntShip(h).id;
  return `<div class="jd-ships">${DUEL_SHIP_IDS.map((q) => `<button class="${q === cur ? 'on' : ''}" ${act('jagd-ship', { id: q })} aria-pressed="${q === cur}"><img src="${spriteUrl(`${DUEL_SHIPS[q].art}-ki`) ?? ''}" alt=""><b>${DUEL_SHIPS[q].name}</b></button>`).join('')}</div><p>${esc(nest(h) ? NEST_STYLE[cur] : HUNT_STYLE[cur].text.replaceAll('Richtmaß', HUNT_GOALS[goalOf(h)].name))}</p>`;
}
/** Zielwahl: drei Jagden mit eigenem Verlauf */
const GOAL_ART: Record<GoalId, string> = { richtmass: 'heg-korvette-ki', senkblei: 'heg-fregatte-ki', nest: 'khaak-nest-kern-ki' };
function goalPick(h: Hunt): string {
  const cur = goalOf(h);
  return `<div class="jd-goals">${(Object.keys(HUNT_GOALS) as GoalId[]).map((q) => `<button class="g-${q} ${q === cur ? 'on' : ''}" ${act('jagd-ziel', { id: q })} aria-pressed="${q === cur}"><img src="${spriteUrl(GOAL_ART[q]) ?? ''}" alt=""><b>${esc(HUNT_GOALS[q].name)}</b></button>`).join('')}</div><p><b>${esc(HUNT_GOALS[cur].title)}.</b> ${esc(HUNT_GOALS[cur].text)}</p>`;
}
/** Funkspruch oder Meldung der Besatzung: was das Ziel seit dem letzten Halt getan hat */
function newsCard(h: Hunt): string {
  if (!h.news) return '';
  const G = HUNT_GOALS[goalOf(h)], m = duelPast().crew.mates[3];
  return `<div class="jd-news ${h.news.from}">${h.news.from === 'ziel' ? faceHtml(G.face, G.who) : faceHtml({ id: slug(m.name), kind: 'split', color: JOB_COLOR.funk }, m.name)}<span><small>${h.news.from === 'ziel' ? esc(G.name) : `${esc(m.name)}, Funk`} · Stunde ${h.come ?? h.hours}</small><p>${esc(h.news.text)}</p></span></div>`;
}
/** wer bei einem Ereignis spricht */
const VOICE = (h: Hunt): { face: { id: string; kind: 'mensch' | 'khaak' | 'split'; color: string }; who: string; sub: string } => {
  const G = HUNT_GOALS[goalOf(h)], m = duelPast().crew.mates[3];
  return h.event === 'passagier' ? { face: { id: 'blinder-passagier', kind: 'mensch', color: '#ffb060' }, who: 'Hinter den Kühlrohren', sub: 'an Bord gefunden' }
    : h.event === 'knistern' ? { face: { id: slug(m.name), kind: 'split', color: JOB_COLOR.funk }, who: m.name, sub: 'Funk, Nachtwache' }
      : { face: G.face, who: G.who, sub: 'ruft uns auf Kanal 9' };
};
const choiceList = (h: Hunt): string => `<div class="jd-choices">${choices(h).map((c, i) => `<button class="${c.fight ? 'fight' : ''}" ${c.no ? 'disabled' : c.fight ? act('jagd-fight', { i }) : act('jagd-do', { i })}><b>${esc(c.label)}</b>${c.no || c.hint ? `<small>${esc(c.no ?? c.hint)}</small>` : ''}</button>`).join('')}</div>`;
function card(h: Hunt, pick?: number): string {
  const s = stopAt(h);
  if (h.phase === 'karte') {
    const next = h.cols[h.route.length], p = pick === undefined ? undefined : next?.[pick];
    if (!p) return `${newsCard(h)}<div class="jd-card">${h.route.length ? '' : goalPick(h) + shipPick(h)}<p class="jd-ask">${h.route.length ? 'Kurs wählen: Tippe auf einen Halt.' : nest(h) ? 'Jede Stunde macht Lärm. Tippe auf einen Halt.' : 'Jede Pause kostet Zeit, kurze Wege holen auf. Tippe auf einen Halt.'}</p></div>`;
    const foe = p.kind === 'rate' || p.kind === 'xenon' || p.kind === 'khaak' ? FOES[p.kind].sub : isGoal(p.kind) ? readyOf({ ...h, lead: Math.max(0, h.lead - gainOf(h, p)) }) : null, late = lateAt(p, h.hours + p.way);
    return `<div class="jd-card">${pic(p.kind, 'jd-hero')}<small class="eyebrow">${STOP_SUB[p.kind]} · ${p.way} h Fahrt · ${gainText(h, p)}</small><h3>${esc(p.name)}</h3>
      ${foe ? `<p>${esc(typeof foe === 'string' ? foe : h.foe.met ? 'Sie flickt noch.' : nest(h) ? `Das Nest ist ${foe.name === 'im Schwarm' ? 'wach' : foe.name}: ${foe.rule}.` : `Du triffst sie ${foe.name}: ${foe.rule}.`)}</p>` : ''}${p.mined ? '<p class="jd-warn soft">Die Zufahrt ist vermint.</p>' : ''}${p.looted ? '<p class="jd-warn soft">Dort war schon jemand. Viel ist nicht mehr zu holen.</p>' : ''}${p.bounty ? `<p class="jd-warn soft">${p.bounty} Gegner mehr als sonst.</p>` : ''}${late ? '<p class="jd-warn">Bis wir dort sind, ist es zu spät.</p>' : p.until !== undefined ? `<p class="jd-warn soft">Nur bis Stunde ${p.until}. Jetzt ist Stunde ${h.hours}.</p>` : ''}
      <button class="btn primary jd-go" ${act('jagd-go', { i: pick! })}>${icon('play', 16)}Kurs setzen</button></div>`;
  }
  if (!s) return '';
  if (h.phase === 'ereignis') {
    const v = VOICE(h);
    return `<div class="jd-card jd-voice"><div class="jd-caller">${faceHtml(v.face, esc(v.who))}<span><small>${esc(v.sub)} · Stunde ${h.hours}</small><h3>${esc(v.who)}</h3><i class="jd-wave" aria-hidden="true">${'<u></u>'.repeat(18)}</i></span></div><p class="jd-said">${esc(stopText(h))}</p>${choiceList(h)}</div>`;
  }
  if (h.phase === 'halt') {
    const foe = foeAt(h), mined = !!s.mined;
    return `<div class="jd-card">${foe === 'senkblei' ? `<img class="jd-hero k-richtmass" src="${spriteUrl(ART.senkblei) ?? ''}" alt="">` : pic(s.kind, 'jd-hero')}<small class="eyebrow">${mined ? 'Zufahrt vermint' : STOP_SUB[s.kind]} · Stunde ${h.hours}</small><h3>${esc(foe === 'senkblei' ? 'Senkblei' : s.name)}</h3><p>${esc(stopText(h))}</p>
      ${choiceList(h)}
      ${foe ? `<button class="jd-link" ${act('jagd-hangar')}>${icon('fighter', 16)}${huntShip(h).name} umrüsten</button>` : ''}</div>`;
  }
  if (h.phase === 'folge') return `<div class="jd-card">${pic(s.kind, 'jd-hero')}<small class="eyebrow">${esc(s.name)} · Stunde ${h.hours}</small><p class="jd-note">${esc(h.note)}</p>${chips(h.gains)}<button class="btn primary jd-go" ${act('jagd-weiter')}>Weiter</button></div>`;
  const cargo = cargoOf(h);
  return `<div class="jd-card jd-end ${h.won ? 'win' : 'lose'}">${pic(s.kind, 'jd-hero')}<small class="eyebrow">Ende der Jagd · ${h.hours} Stunden</small><h3>${h.won ? (nest(h) ? 'Das Nest ist still' : 'Gestellt') : 'Verloren'}</h3><p class="jd-note">${esc(h.note)}</p>${chips(h.gains)}
    ${cargo && (h.won || h.beyond) ? `<div class="jd-cargo ${h.cargo}"><b>${esc(cargo.name)}</b><span>${esc(cargo.text)}${cargo.parts ? ` +${cargo.parts} Modteile` : ''}</span></div>` : ''}
    <div class="jd-log">${h.log.map((q) => `<div><em>${String(q.h).padStart(2, '0')} h</em><span>${esc(q.text)}</span></div>`).join('')}</div>
    <button class="btn primary jd-go" ${act('jagd-neu')}>Neue Jagd</button><button class="jd-link" ${act('jagd-back')}>Zur Spielseite</button></div>`;
}

export function duelHuntView(m: DuelHuntModal): string {
  const h = hunt();
  if (!h) return '';
  return `<div class="modal full jd p-${h.phase} ${h.route.length ? '' : 'p-start'}" role="dialog" aria-modal="true" aria-label="Die Jagd" style="--sky:url('${nest(h) ? haze : sky}')">
    <div class="hgr-top"><button class="hgr-back" ${act('jagd-back')} aria-label="Zurück">${icon('back', 20)}</button><div class="hgr-crumbs"><small>Schweres Gefecht · Stufe ${h.level}</small><b>${h.route.length ? esc(HUNT_GOALS[goalOf(h)].title) : 'Die Jagd'}</b></div>
      ${h.phase !== 'ende' ? `<button class="btn small ${m.stop ? 'danger' : 'ghost'}" ${act('jagd-stop')}>${m.stop ? 'Wirklich aufgeben?' : 'Aufgeben'}</button>` : ''}</div>
    <div class="jd-left">${leadBar(h)}${map(h, m.pick)}</div>
    <div class="jd-right" data-key="jagd-${h.phase}-${h.route.length}">${h.phase === 'ende' || h.phase === 'ereignis' || !h.route.length ? '' : ship(h)}${card(h, m.pick)}</div>
  </div>`;
}

// ---------- Spielseite des Duells ----------

export function huntTeaser(): string {
  const h = hunt(), b = huntBest(), on = h && h.phase !== 'ende';
  return `<button class="jd-teaser" style="background-image:url('${sky}')" ${act('jagd-open')}>
    <img class="jd-tq" src="${spriteUrl(GOAL_ART[on ? goalOf(h) : 'richtmass']) ?? ''}" alt=""><img class="jd-tp" src="${spriteUrl(`${on ? huntShip(h).art : DUEL_SHIPS[duelShip()].art}-ki`) ?? ''}" alt="">
    <span><small>${on ? `Läuft · Etappe ${Math.max(1, h.route.length)} von ${h.cols.length}` : 'Mehrere Gefechte, ein Schiff'}</small><b>${on ? esc(HUNT_GOALS[goalOf(h)].title) : 'Die Jagd'}</b><em>${on ? `${nest(h) ? `Unruhe ${h.lead}` : `Vorsprung ${h.lead} h`} · Hülle ${Math.round(h.ship.hull * 100)} %` : 'Richtmaß, Senkblei oder das Nest im Gestein. Schäden, Vorräte und Verletzte gehen mit, und sie wartet nicht auf dich.'}</em>${on ? '' : `<em>${DUEL_SHIPS[duelShip()].name}: ${HUNT_STYLE[duelShip()].short}</em>`}${b.won ? `<em>${b.won} × gestellt${b.hours ? ` · schnellste in ${b.hours} h` : ''}</em>` : ''}</span></button>`;
}
const ODDS_CLS: Record<Odds, string> = { überlegen: 'hi', ausgeglichen: 'eq', gewagt: 'lo', tollkühn: 'no' };
/** Gegner für das einzelne Gefecht */
export function foePicker(): string {
  const cur = duelFoe(), me = duelShip(), wing = duelWing(), ally = !!sailing(), at = canScene(me, duelScene()) ? duelScene() : 'offen';
  return `<div class="dh-foes">${FOE_IDS.map((id) => { const f = FOES[id]; return `<button class="${id === cur ? 'on' : ''}" ${act('duel-foe', { id })} aria-pressed="${id === cur}"><img src="${spriteUrl(`${f.art}-ki`) ?? spriteUrl(ART[id as StopKind]) ?? ''}" alt=""><b>${esc(f.name)} <i class="odds o-${ODDS_CLS[oddsOf(me, id, wing, ally)]}">${oddsOf(me, id, wing, ally)}</i></b><small>${esc(f.sub)}</small><small class="dh-st">★ ${starsOf(me, `duell@${id}`)}/15 mit ${esc(DUEL_SHIPS[me].name)}</small></button>`; }).join('')}</div><div class="dh-wing"><span><b>Begleitung</b><small>${wing === GROUP || wing === SQUAD ? esc(groupText(cur, wing)) : ally ? `${esc(PRIZES[sailing()!.id].name)} fliegt mit, sie verträgt ein Geschwader` : 'Jäger, gemischte Gruppe oder ein ganzes Geschwader'}</small></span>${[0, 2, 4, GROUP, SQUAD].map((n) => `<button class="${n === wing ? 'on' : ''}" ${act('duel-wing', { n })} aria-pressed="${n === wing}">${n === GROUP ? 'Gruppe' : n === SQUAD ? 'Geschwader' : n || 'keine'}</button>`).join('')}</div><div class="dh-wing dh-film"><span><b>Kamerafahrt</b><small>vor dem Gefecht, beim ersten Mal ganz, danach kurz</small></span>${[1, 0].map((n) => `<button class="${!!n !== filmOff() ? 'on' : ''}" ${act('duel-film', { n })} aria-pressed="${!!n !== filmOff()}">${n ? 'an' : 'aus'}</button>`).join('')}</div>${cur === 'richtmass' ? `<div class="dh-scenes">${SCENES.map((q) => { const ok = canScene(me, q.id); return `<button class="${q.id === at ? 'on' : ''}" ${ok ? act('duel-scene', { id: q.id }) : 'disabled'} aria-pressed="${q.id === at}"><b>${q.name}</b><small>${ok ? q.text : `Dafür ist der ${DUEL_SHIPS[me].name} zu langsam`}</small></button>`; }).join('')}</div>` : ''}`;
}
