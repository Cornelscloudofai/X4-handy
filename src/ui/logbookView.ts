// Flugbuch: alle Schiffe mit Rang und Sternen, je Schiff die geflogenen Einsätze und Gefechte Stufe für Stufe, und
// umgekehrt je Einsatz, welche Schiffe ihn wie abgeschlossen haben.
import type { Level } from '../minigames/common';
import { FOES, FOE_IDS, type FoeId } from '../minigames/duelFoe';
import { DUEL_SHIP_IDS } from '../minigames/duelShip';
import { HUNT_GOALS, type GoalId } from '../minigames/duelHunt';
import { SHIPS, SHIP_IDS, type ShipId } from '../minigames/loadout';
import { MISSIONS, MISSION_IDS, recordKey, type CombatKind, type Mission } from '../minigames/missions';
import { flight, flights, rankOf, starsOf, type Flight, type Row } from '../minigames/logbook';
import { spriteUrl } from '../render/shipArt';
import { PAINTS, bigKills, paintOf } from '../render/shipLook';
import { hasQuests, questsHtml } from './duelQuestView';
import { esc } from './dom';
import { icon } from './icons';

export interface Flugbuch { type: 'flugbuch'; view: 'schiff' | 'einsatz'; ship: ShipId; /** aufgeklappte Zeile */ row?: string; /** auch nicht geflogene Einsätze */ all?: boolean; back?: import('./simView').SimHome | import('./simView').SimGame }
const act = (a: string, data: Record<string, string | number> = {}) => `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
const LEVELS: Level[] = [1, 2, 3, 4, 5];
const SIDE: Record<CombatKind, string> = { pirates: 'Piraten', xenon: 'Xenon', khaak: 'Kha’ak', heg: 'Hegemonie' };
const pts = (n: number) => Math.round(n).toLocaleString('de-DE'), day = (d: string) => { const [y, m, t] = d.split('-'); return `${Number(t)}.${Number(m)}.${y}`; };
export const shipPic = (id: string): string => spriteUrl(`${SHIPS[id as ShipId]?.sprite ?? 'split-jaeger-s'}-ki`) ?? '';

/** eine Zeile des Flugbuchs: Einsatz mit Gegnerseite, Gefecht gegen einen Gegner, Jagd */
export interface Task { key: string; group: 'einsatz' | 'gefecht' | 'jagd'; name: string; sub: string; ships: ShipId[] }
const DUEL = DUEL_SHIP_IDS as ShipId[];
export const TASKS: Task[] = [
  ...(['geleit', ...MISSION_IDS] as Mission[]).flatMap((m) => { const I = m === 'geleit' ? { name: 'Geleitschutz', sides: Object.keys(SIDE) as CombatKind[], only: undefined } : MISSIONS[m]; return I.sides.map((k): Task => ({ key: recordKey(k, m), group: 'einsatz', name: I.name, sub: SIDE[k], ships: SHIP_IDS.filter((s) => !I.only || SHIPS[s].cls === I.only) })); }),
  ...FOE_IDS.map((f): Task => ({ key: `duell@${f}`, group: 'gefecht', name: FOES[f].name, sub: FOES[f].cls, ships: DUEL })),
  ...(Object.keys(HUNT_GOALS) as GoalId[]).map((g): Task => ({ key: `duell@jagd-${g}`, group: 'jagd', name: HUNT_GOALS[g].title, sub: 'Jagd über mehrere Gefechte', ships: DUEL })),
];
const GROUPS: [Task['group'], string][] = [['einsatz', 'Einsätze'], ['gefecht', 'Schweres Gefecht'], ['jagd', 'Die Jagd']];

const pips = (n: number): string => `<span class="fb-st" aria-hidden="true">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
/** fünf Felder, eins je Stufe */
function cells(ship: string, key: string): string {
  return `<span class="fb-cells">${LEVELS.map((l) => { const f = flight(ship, key, l), s = f?.stars ?? 0; return `<span class="fb-c ${!f ? 'leer' : s >= 3 ? 'voll' : s ? 'teil' : 'null'}" aria-label="Stufe ${l}: ${f ? `${s} von 3 Sternen` : 'nicht geflogen'}"><b>${l}</b>${f ? pips(s) : '<em>–</em>'}</span>`; }).join('')}</span>`;
}
/** Wortlaut der ersten Fassung, der schwer zu verstehen war */
const PLAIN: Record<string, string> = { aufgebracht: 'Gegner hat aufgegeben', 'zerstört': 'Gegner zerstört', freigekauft: 'Lösegeld bekommen', vertrieben: 'Gegner ist geflohen', 'Schiff verloren': 'eigenes Schiff verloren' };
const hows = (f: Flight): string => Object.entries(f.how).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n > 1 ? `${n}× ` : ''}${PLAIN[k] ?? k}`).join(', ');
const facts = (f: Flight): string => [`${pts(f.points)} Punkte`, ...(f.hull != null && f.wins ? [`Hülle ${Math.round(f.hull * 100)} %`] : []), f.n === 1 ? '1 Flug' : `${f.n} Flüge`, hows(f), `zuletzt ${day(f.last)}`].join(' · ');
function detail(ship: string, t: Task): string {
  const L = LEVELS.flatMap((l) => { const f = flight(ship, t.key, l); return f ? [[l, f] as const] : []; });
  return `<div class="fb-more">${L.map(([l, f]) => `<div class="fb-line"><b>Stufe ${l}</b>${pips(f.stars)}<span>${esc(facts(f))}</span></div>`).join('') || '<p class="small muted">Mit diesem Schiff noch nicht geflogen.</p>'}
    <button class="btn small" ${act('fb-fly', { ship, key: t.key })}>${icon('play', 14)}Mit ${esc(SHIPS[ship as ShipId].name)} fliegen</button></div>`;
}

/** Aussehen: Bemalungen nach Sternen, Striche für besiegte Großschiffe */
function looks(id: ShipId): string {
  const s = starsOf(id), cur = paintOf(id), n = bigKills(id);
  return `<div class="section"><h3>Aussehen</h3><div class="fb-paints">${PAINTS.map((p) => { const ok = s >= p.at; return `<button class="p-${p.id} ${p.id === cur.id ? 'on' : ''}" ${ok ? act('fb-paint', { ship: id, id: p.id }) : 'disabled'} aria-pressed="${p.id === cur.id}"><i></i><b>${esc(p.name)}</b><small>${ok ? (p.id === cur.id ? 'gewählt' : 'wählen') : `ab ${p.at} ★`}</small></button>`; }).join('')}</div>
    <p class="small muted" style="margin:8px 0 0">${esc(cur.name)}: ${esc(cur.text)}. ${hasQuests(id) ? (n ? `${n === 1 ? 'Der Strich' : `Die ${n} Striche`} am Rumpf ${n === 1 ? 'steht' : 'stehen'} für ${n === 1 ? 'das Großschiff' : `die ${n} Großschiffe`}, ${n === 1 ? 'das' : 'die'} du mit diesem Schiff besiegt hast.` : 'Für jedes Großschiff, das du damit besiegst, kommt ein Strich an den Rumpf.') : ''}</p></div>`;
}
function byShip(m: Flugbuch): string {
  const S = SHIPS[m.ship], R = rankOf(m.ship), F = flights({ ship: m.ship }), n = F.reduce((a, q) => a + q.n, 0), w = F.reduce((a, q) => a + q.wins, 0), done = R.next ? (R.stars - R.from) / (R.next.at - R.from) : 1;
  const strip = `<div class="fb-ships" data-key="fb-ships">${SHIP_IDS.map((id) => { const s = starsOf(id); return `<button class="${id === m.ship ? 'on' : ''} ${flights({ ship: id }).length ? '' : 'neu'}" ${act('fb-ship', { ship: id })} aria-pressed="${id === m.ship}"><img src="${shipPic(id)}" alt=""><b>${esc(SHIPS[id].name.replace('perschl', 'per\u00adschl'))}</b><small>★ ${s}</small></button>`; }).join('')}</div>`;
  const hero = `<div class="fb-hero"><img src="${shipPic(m.ship)}" alt=""><div><small>${esc(S.role)}</small><b>${esc(S.name)}</b><em>${R.name}</em>
    <u class="fb-rank"><i style="width:${Math.round(done * 100)}%"></i></u><span>${R.next ? `Noch ${R.next.at - R.stars} ★ bis „${R.next.name}“` : 'Höchster Rang'}</span>
    <div class="fb-nums"><span><b class="num">${R.stars}</b>Sterne</span><span><b class="num">${n}</b>${n === 1 ? 'Flug' : 'Flüge'}</span><span><b class="num">${w}</b>geschafft</span></div></div></div>`;
  let open = 0;
  const body = GROUPS.map(([g, title]) => {
    const T = TASKS.filter((t) => t.group === g && t.ships.includes(m.ship)), flown = T.filter((t) => F.some((q) => q.key === t.key && q.mode === 'normal')), show = m.all ? T : flown;
    open += T.length - flown.length;
    if (!show.length) return '';
    return `<div class="section"><h3>${title} · ${flown.length} von ${T.length}</h3><div class="box rows fb-rows">${show.map((t) => `<div class="fb-row ${m.row === t.key ? 'on' : ''}"><button ${act('fb-row', { key: t.key })} aria-expanded="${m.row === t.key}"><span class="fb-name"><b>${esc(t.name)}</b><small>${esc(t.sub)}</small></span>${cells(m.ship, t.key)}</button>${m.row === t.key ? detail(m.ship, t) : ''}</div>`).join('')}</div></div>`;
  }).join('');
  const E = F.filter((q) => q.mode === 'endless' || q.mode === 'chain').sort((a, b) => b.points - a.points), endless = E.length ? `<div class="section"><h3>Endlos</h3><div class="box rows">${E.map((q) => { const t = TASKS.find((k) => k.key === q.key); return `<div class="row"><div class="grow"><div class="title" style="font-weight:500">${esc(t?.name ?? q.key)}</div><div class="sub">${esc(t?.sub ?? '')} · ${q.n === 1 ? '1 Flug' : `${q.n} Flüge`}</div></div><b class="num">${pts(q.points)}</b></div>`; }).join('')}</div></div>` : '';
  const none = !F.length && !m.all ? `<p class="fb-none">Mit ${esc(S.name)} ist noch nichts eingetragen. Ab jetzt steht jeder Einsatz hier, mit Stufe, Sternen und Ausgang.</p>` : '';
  return strip + hero + looks(m.ship) + (hasQuests(m.ship) ? questsHtml(m.ship) : '') + none + body + endless + (open || m.all ? `<button class="btn fb-all" ${act('fb-all')}>${m.all ? 'Nur geflogene zeigen' : `Auch die ${open} noch nicht geflogenen zeigen`}</button>` : '');
}

/** je Schiff die höchste Stufe mit den meisten Sternen */
export function board(key: string): { ship: string; top: Row; stars: number }[] {
  const by = new Map<string, Row[]>(); for (const q of flights({ key })) if (q.mode === 'normal') by.set(q.ship, [...(by.get(q.ship) ?? []), q]);
  return [...by].map(([ship, L]) => ({ ship, stars: L.reduce((a, q) => a + q.stars, 0), top: L.sort((a, b) => Number(b.stars > 0) - Number(a.stars > 0) || b.level - a.level || b.stars - a.stars)[0] }))
    .sort((a, b) => Number(b.top.stars > 0) - Number(a.top.stars > 0) || b.top.level - a.top.level || b.top.stars - a.top.stars || b.top.points - a.top.points);
}
export const chips = (key: string, cur?: string): string => board(key).map((q, i) => `<button class="fb-chip ${i === 0 && q.top.stars ? 'top' : ''} ${q.ship === cur ? 'on' : ''}" ${act('fb-open', { ship: q.ship, key })}><img src="${shipPic(q.ship)}" alt=""><span><b>${esc(SHIPS[q.ship as ShipId]?.name ?? q.ship)}</b><small>Stufe ${q.top.level} ${pips(q.top.stars)}</small></span></button>`).join('');

function byTask(m: Flugbuch): string {
  let open = 0;
  const body = GROUPS.map(([g, title]) => {
    const T = TASKS.filter((t) => t.group === g), flown = T.filter((t) => board(t.key).length), show = m.all ? T : flown; open += T.length - flown.length;
    return show.length ? `<div class="section"><h3>${title} · ${flown.length} von ${T.length}</h3><div class="box rows fb-rows">${show.map((t) => { const c = chips(t.key); return `<div class="fb-task"><span class="fb-name"><b>${esc(t.name)}</b><small>${esc(t.sub)}</small></span>${c ? `<div class="fb-chips">${c}</div>` : '<small class="muted">noch kein Eintrag</small>'}</div>`; }).join('')}</div></div>` : '';
  }).join('');
  return (body || '<p class="fb-none">Noch kein Eintrag. Flieg einen Einsatz oder ein Schweres Gefecht, dann steht hier, welches Schiff ihn wie abgeschlossen hat.</p>') + (open || m.all ? `<button class="btn fb-all" ${act('fb-all')}>${m.all ? 'Nur geflogene zeigen' : `Auch die ${open} noch nicht geflogenen zeigen`}</button>` : '');
}
export function flugbuchHtml(m: Flugbuch): string {
  const tabs = `<div class="segment fb-tabs">${([['schiff', 'Nach Schiff'], ['einsatz', 'Nach Einsatz']] as const).map(([v, l]) => `<button class="${m.view === v ? 'on' : ''}" ${act('fb-view', { view: v })}>${l}</button>`).join('')}</div>`;
  return `<div class="fb">${tabs}${m.view === 'schiff' ? byShip(m) : byTask(m)}</div>`;
}
/** Zeile für die Übersicht des Simulators */
export function flugbuchTeaser(): string {
  const F = flights(), best = SHIP_IDS.map((s) => [s, starsOf(s)] as const).sort((a, b) => b[1] - a[1])[0], ships = new Set(F.map((q) => q.ship)).size;
  return `<div class="section"><h3>Flugbuch</h3><div class="box rows"><div class="row tap" ${act('fb-open')}>${best[1] ? `<img class="fb-tease" src="${shipPic(best[0])}" alt="">` : icon('star', 20)}<div class="grow"><div class="title" style="font-weight:500">Welches Schiff hat was geschafft?</div><div class="sub wrap">${F.length ? `${ships} von ${SHIP_IDS.length} Schiffen eingetragen${best[1] ? ` · bestes Schiff: ${esc(SHIPS[best[0]].name)} mit ${best[1]} ★ (${rankOf(best[0]).name})` : ''}` : 'Jeder Einsatz wird ab jetzt mit Schiff, Stufe, Sternen und Ausgang eingetragen'}</div></div>${icon('chev', 20, 'chev')}</div></div></div>`;
}
export const parseKey = (key: string): { kind: string; mission?: Mission; foe?: FoeId; hunt?: GoalId } => { const [kind, m] = key.split('@'); return kind !== 'duell' ? { kind, mission: (m as Mission | undefined) ?? 'geleit' } : m?.startsWith('jagd-') ? { kind, hunt: m.slice(5) as GoalId } : { kind, foe: m as FoeId }; };
