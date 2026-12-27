// Kampfseiten des Simulators nach dem Muster der Stillen Fahrt: „Wellen“ (endlos oder als einzelner Einsatz) und
// „Schweres Gefecht“ (Einzelgefecht, Die Jagd, Dein Schiff). Oben das bewegte Titelbild, darunter die Reiter, dann
// Bildkarten zur Auswahl und die Einstellungen der gewählten Karte.
import type { Level } from '../minigames/common';
import { MINI_KINDS, type MiniKind } from '../minigames/host';
import { MISSIONS, MISSION_IDS, recordKey, type Mission } from '../minigames/missions';
import { best, bestPoints, bestWave, totalStars } from '../minigames/records';
import { loadout, SHIPS } from '../minigames/loadout';
import { starsOf } from '../minigames/logbook';
import { FOES, FOE_IDS, duelFoe, duelWing, oddsOf, type FoeId } from '../minigames/duelFoe';
import { duelShip } from '../minigames/duelGear';
import { DUEL_SHIPS, type Odds } from '../minigames/duelShip';
import { sailing } from '../minigames/duelFleet';
import { HUNT_GOALS, HUNT_STYLE, goalOf, hunt, huntBest, huntShip, type GoalId } from '../minigames/duelHunt';
import { duelPast } from '../minigames/duelMemory';
import { esc } from './dom';

const act = (a: string, data: Record<string, string | number> = {}): string => `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(String(v))}"`).join('');
const WP = import.meta.glob('../assets/wellen/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const GP = import.meta.glob('../assets/gefecht/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const wavePic = (id: string): string => WP[`../assets/wellen/${id}.webp`] ?? '', duelPic = (id: string): string => GP[`../assets/gefecht/${id}.webp`] ?? '';
const pts = (n: number): string => Math.round(n).toLocaleString('de-DE'), LV: Level[] = [1, 2, 3, 4, 5];

export const COMBAT_KINDS: MiniKind[] = ['pirates', 'xenon', 'khaak', 'heg'];
export const SIDE_NAME: Record<string, string> = { pirates: 'Piraten', xenon: 'Xenon', khaak: 'Kha’ak', heg: 'Hegemonie' };
/** Geleitschutz ist der Grundeinsatz (eigene Rekorde je Gegnerseite) und steht als erster in der Liste */
const GELEIT: { name: string; sub: string; sides: MiniKind[]; only?: 'S' } = { name: 'Geleitschutz', sub: 'Den Frachter bis zum Sprungtor bringen, die Gegner greifen in Wellen an', sides: COMBAT_KINDS };
export const missionInfo = (id: Mission): { name: string; sub: string; sides: readonly MiniKind[]; only?: 'S' } => (id === 'geleit' ? GELEIT : MISSIONS[id]);
export const MISSION_LIST: Mission[] = ['geleit', 'ueberleben', ...MISSION_IDS.filter((m) => m !== 'ueberleben')];

/** Reiter der beiden Seiten */
export type WaveView = 'endless' | 'missions';
export type DuelView = 'foe' | 'hunt' | 'ship';
export const tabs = (cur: string, list: readonly (readonly [string, string])[]): string => `<div class="fz-tabs n${list.length}" role="tablist">${list.map(([k, t]) => `<button role="tab" aria-selected="${cur === k}" class="${cur === k ? 'on' : ''}" ${act('mg-view', { v: k })}>${t}</button>`).join('')}</div>`;
const banner = (h: string, cls: string, a: string, img: string, title: string, text: string, note: string): string => `<div class="section"><h3>${h}</h3><button class="sl-banner ${cls}" ${a}><img src="${img}" alt=""><span><b>${esc(title)}</b><small>${esc(text)}</small><em>${esc(note)}</em></span></button></div>`;
const card = (on: boolean, a: string, img: string, small: string, name: string, text: string, foot: string): string => `<button class="sl-card ${on ? 'on' : ''}" ${a} aria-pressed="${on}"><img src="${img}" alt="" loading="lazy"><span class="sl-txt">${small ? `<small>${small}</small>` : ''}<b>${esc(name)}</b><span>${esc(text)}</span><i>${foot}</i></span></button>`;

// ---------- Wellen ----------

/** Endlos: allein oder mit Frachter. Beides läuft auf Stufe 3 und wird von Welle zu Welle schwerer */
const ENDLESS: [Mission, string, string, string][] = [
  ['ueberleben', 'endlos', 'Endloses Überleben', 'Nur dein Jäger. Welle um Welle aus allen Richtungen, bis du fällst.'],
  ['geleit', 'geleitend', 'Endloser Geleitschutz', 'Du hältst den Frachter am Leben. Zwischen den Wellen wird er etwas repariert.'],
];
export const endlessMission = (m?: Mission): Mission => (m === 'geleit' ? 'geleit' : 'ueberleben');
/** Rekord als Welle, ältere Rekorde kennen nur Punkte */
const record = (key: string): string => { const w = bestWave(key, 'endless'), p = bestPoints(key, 'endless'); return w ? `Welle ${w}` : p ? `${pts(p)} Punkte` : ''; };
const topWave = (m: Mission): number => Math.max(0, ...COMBAT_KINDS.map((k) => bestWave(recordKey(k, m), 'endless')));
/** ältere Rekorde kennen nur Punkte, keine Welle */
const topText = (m: Mission): string => { const w = topWave(m), p = Math.max(0, ...COMBAT_KINDS.map((k) => bestPoints(recordKey(k, m), 'endless'))); return w ? `Welle ${w}` : p ? `${pts(p)} Punkte` : ''; };

const LAST = 'x4-sektorbau-wellen';
export interface WavePick { kind: MiniKind; mission: Mission; view: WaveView }
/** zuletzt offene Auswahl der Wellen-Seite */
export function wavePick(): WavePick {
  try { const q = JSON.parse(globalThis.localStorage?.getItem(LAST) ?? 'null') as Partial<WavePick> | null; if (q && COMBAT_KINDS.includes(q.kind!) && MISSION_LIST.includes(q.mission!)) return fitWave({ kind: q.kind!, mission: q.mission!, view: q.view === 'missions' ? 'missions' : 'endless' }); } catch { /* egal */ }
  return { kind: 'pirates', mission: 'ueberleben', view: 'endless' };
}
/** Gegner und Einsatz passend machen: endlos gibt es nur zwei Spielarten, manche Einsätze nur gegen bestimmte Gegner */
export function fitWave(p: WavePick): WavePick { const mission = p.view === 'endless' ? endlessMission(p.mission) : p.mission, S = missionInfo(mission).sides; return { ...p, mission, kind: S.includes(p.kind) ? p.kind : S[0] }; }
export function keepWave(p: WavePick): void { try { globalThis.localStorage?.setItem(LAST, JSON.stringify({ kind: p.kind, mission: p.mission, view: p.view })); } catch { /* egal */ } }

export function waveRow(): string {
  const top = topText([...ENDLESS].sort((a, b) => topWave(b[0]) - topWave(a[0]))[0][0]) || ENDLESS.map((e) => topText(e[0])).find(Boolean), done = MISSION_LIST.filter((id) => missionInfo(id).sides.some((k) => LV.some((l) => best(recordKey(k, id), l)?.stars))).length;
  return banner('Wellen', 'sim-wellen', act('wave-open'), wavePic('banner'), 'Ein Jäger gegen alles, was kommt', 'Endlos, so weit du kommst, oder in neun Einsätzen: Frachter schützen, Stationen halten, Nester ausheben. Gegen Piraten, Xenon, Kha’ak und die Hegemonie.', top ? `Dein Rekord: ${top}${done ? ` · ${done} von ${MISSION_LIST.length} Einsätzen geschafft` : ''}` : done ? `${done} von ${MISSION_LIST.length} Einsätzen geschafft` : 'Neu: beginne mit „Endloses Überleben“');
}
export const waveTabs = (v: WaveView): string => tabs(v, [['endless', 'Endlos'], ['missions', 'Einsätze']]);

/** Auswahl für den Reiter „Endlos“: Spielart, darunter der Gegner mit Rekord */
export function endlessHtml(mission: Mission, kind: MiniKind): string {
  const M = ENDLESS.find((e) => e[0] === mission) ?? ENDLESS[0];
  return `<div class="section"><h3>Wie weit kommst du?</h3><div class="sl-list two">${ENDLESS.map(([id, img, name, text]) => { const w = topText(id); return card(id === mission, act('wave-pick', { id }), wavePic(img), '', name, text, w ? `Bester Flug: ${w}` : 'Noch nicht geflogen'); }).join('')}</div></div>
    <div class="section" id="sl-setup"><h3>${M[2]}: Gegner</h3><div class="mg-sides">${COMBAT_KINDS.map((k) => `<button class="mg-side ${k} ${k === kind ? 'on' : ''}" ${act('mg-side', { kind: k })} aria-pressed="${k === kind}"><b>${SIDE_NAME[k]}</b><small>${record(recordKey(k, mission)) || 'kein Rekord'}</small></button>`).join('')}</div>
      <p class="small muted sim-lv-info">Nach jeder Welle wählst du eine Verbesserung. Jede fünfte Welle führt ein Großkampfschiff an. Sterne gibt es für 4, 7 und 10 überstandene Wellen.</p></div>`;
}
/** Bildkarten der neun Einsätze */
export function missionCards(cur: Mission): string {
  const ship = loadout().ship;
  return `<div class="section"><h3>Einsatz wählen</h3><div class="sl-list">${MISSION_LIST.map((id) => { const mi = missionInfo(id), n = mi.sides.reduce((a, k) => a + starsOf(ship, recordKey(k, id)), 0), all = mi.sides.reduce((a, k) => a + LV.reduce((b, l) => b + (best(recordKey(k, id), l)?.stars ?? 0), 0), 0); return card(id === cur, act('wave-pick', { id }), wavePic(id), mi.sides.length > 3 ? '' : `Nur gegen ${mi.sides.map((k) => SIDE_NAME[k]).join(', ')}`, mi.name, /[.?!]$/.test(mi.sub) ? mi.sub : `${mi.sub}.`, `★ ${n} von ${mi.sides.length * 15} mit ${esc(SHIPS[ship].name)}${all > n ? ` · ${all} insgesamt` : ''}`); }).join('')}</div></div>`;
}

// ---------- Schweres Gefecht ----------

const ODDS_CLS: Record<Odds, string> = { überlegen: 'hi', ausgeglichen: 'eq', gewagt: 'lo', tollkühn: 'no' };
const running = () => { const h = hunt(); return h && h.phase !== 'ende' ? h : null; };
/** läuft eine Jagd, öffnet sich die Seite gleich dort */
export const duelStart = (): DuelView => (running() ? 'hunt' : 'foe');
export function duelRow(): string {
  const h = running(), q = duelPast(), n = totalStars('duell');
  return banner('Schweres Gefecht', 'sim-duel', act('mg-game', { kind: 'duell' }), duelPic('banner'), 'Ein großes Schiff gegen ein anderes', 'Wenige schwere Salven, zwei bis drei Minuten. Sieben Gegner, jeder kämpft anders. Oder die Jagd: mehrere Gefechte, und jeder Schaden bleibt.', h ? `Eine Jagd läuft noch: Etappe ${Math.max(1, h.route.length)} von ${h.cols.length}` : n ? `★ ${n} von 15${q.n ? ` · ${q.n} ${q.n === 1 ? 'Begegnung' : 'Begegnungen'} mit der Richtmaß, ${q.won} gewonnen` : ''}` : 'Neu: beginne mit der Richtmaß');
}
export const duelTabs = (v: DuelView): string => tabs(v, [['foe', 'Einzelgefecht'], ['hunt', 'Die Jagd'], ['ship', 'Dein Schiff']]);

/** die sieben Gegner als Bildkarten, jeder in seiner Welt */
export function foeCards(): string {
  const cur = duelFoe(), me = duelShip(), wing = duelWing(), ally = !!sailing();
  return `<div class="sl-list dh-foes">${FOE_IDS.map((id: FoeId) => { const f = FOES[id], o = oddsOf(me, id, wing, ally); return card(id === cur, act('duel-foe', { id }), duelPic(id), `<i class="odds o-${ODDS_CLS[o]}">${o}</i>`, f.name, `${f.sub}.`, `★ ${starsOf(me, `duell@${id}`)} von 15 mit ${esc(DUEL_SHIPS[me].name)}`); }).join('')}</div>`;
}

const GOALS: GoalId[] = ['richtmass', 'senkblei', 'nest'];
/** Reiter „Die Jagd“: laufende Jagd oder die drei Ziele */
export function huntCards(goal: GoalId): string {
  const h = running(), b = huntBest(), me = duelShip();
  if (h) { const g = goalOf(h); return `<div class="section"><h3>Deine Jagd läuft</h3><div class="sl-list">${card(true, act('jagd-open'), duelPic(`jagd-${g}`), `Etappe ${Math.max(1, h.route.length)} von ${h.cols.length} · Stufe ${h.level}`, HUNT_GOALS[g].title, `Mit ${huntShip(h).name} unterwegs, Hülle bei ${Math.round(h.ship.hull * 100)} %.`, g === 'nest' ? `Unruhe ${h.lead}` : `Vorsprung ${h.lead} Stunden`)}</div></div>`; }
  return `<div class="section"><h3>Wen jagst du?</h3><div class="sl-list">${GOALS.map((g) => card(g === goal, act('jagd-wahl', { id: g }), duelPic(`jagd-${g}`), '', HUNT_GOALS[g].title, HUNT_GOALS[g].text, '')).join('')}</div>
    <p class="small muted sim-lv-info">Schäden, Vorräte und Verletzte gehen von Gefecht zu Gefecht mit. Dein Schiff: <b>${esc(DUEL_SHIPS[me].name)}</b>, ${esc(HUNT_STYLE[me].short)}.${b.won ? ` Schon ${b.won === 1 ? 'einmal' : `${b.won}-mal`} gewonnen${b.hours ? `, am schnellsten in ${b.hours} Stunden` : ''}.` : ''}</p></div>`;
}
export const huntRunning = (): boolean => !!running();
export const WORK_KINDS: MiniKind[] = MINI_KINDS.filter((k) => !COMBAT_KINDS.includes(k));
