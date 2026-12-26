/** Spielseite der Stillen Fahrt: Einsätze mit Bild, Stufe, Zusammenstellung der Gruppe */
import type { Level } from '../minigames/common';
import { best } from '../minigames/records';
import { MISSIONS, missionOf, type MissionId } from '../minigames/stille/missions';
import { doneStars, nextMission, stilleKey, stilleMission, stilleSquad } from '../minigames/stille/pick';
import { weiter, type Slot } from '../minigames/stille/weiter';
import { fmtTime } from '../minigames/common';
import { CLASSES, OWN_IDS, reachOf, type OwnId } from '../minigames/stille/ships';
import { esc } from './dom';
import { icon } from './icons';
import { shipPic } from './logbookView';

const IMG = import.meta.glob('../assets/stille/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const stillePic = (id: MissionId): string => IMG[`../assets/stille/${id}.webp`] ?? '';
const act = (a: string, data: Record<string, string | number> = {}): string => `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(String(v))}"`).join('');
const LV: Level[] = [1, 2, 3, 4, 5], star = (n: number): string => `<span class="sl-st" aria-label="${n} von 3 Sternen">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;
const loud = (v: number): string => (v < 0.85 ? 'schwach' : v < 1 ? 'mittel' : v < 1.2 ? 'stark' : 'sehr stark'), hard = (id: OwnId): string => { const c = CLASSES[id], v = c.hull + c.shield * 2; return v < 3400 ? 'gering' : v < 6000 ? 'mittel' : v < 9000 ? 'hoch' : 'sehr hoch'; };
export const LEVEL_TEXT: Record<Level, string> = { 1: 'Die Gegner bemerken dich spät und treffen selten. Zum Kennenlernen.', 2: 'Aufmerksamer, aber noch gut zu schlagen.', 3: 'Ausgeglichen. Mit Überlegung gut zu schaffen.', 4: 'Gute Schützen, häufige Scans, mehr Begleitschiffe.', 5: 'Sehr schwer. Ohne Überraschungsangriff kaum zu schaffen.' };

/** Stufe zum Weitermachen: die höchste, auf der schon ein Einsatz geschafft ist */
export const stilleLevel = (): Level => [...LV].reverse().find((l) => MISSIONS.some((m) => best(stilleKey(m.id), l)?.stars)) ?? 1;

/** Zeile im Kampf-Reiter des Simulators */
export function stilleRow(): string { const n = MISSIONS.reduce((a, m) => a + (m.nr < 7 && doneStars(m.id) ? 1 : 0), 0); return `<div class="section"><h3>Stille Fahrt</h3><button class="sl-banner sim-stille" ${act('mg-game', { kind: 'stille' })}><img src="${stillePic('urmeter')}" alt=""><span><b>Du kommandierst, die Mannschaft führt aus</b><small>Mit bis zu drei schweren Schiffen: Signale suchen, anschleichen, aus Kilometern Entfernung zuschlagen. Ein Feldzug über neun Tage, sechs einzelne Einsätze und die freie Jagd.</small><em>${weiter('feldzug') || weiter('einzeln') ? 'Ein Einsatz läuft noch: weiterspielen' : n ? `${n} von 6 Einsätzen geschafft` : 'Neu: beginne mit „Horchposten“'}</em></span></button></div>`; }

/** Hinweis auf einen angefangenen Einsatz; no: Beschriftung und Folge des zweiten Knopfs */
export function resumeBox(k: Slot, no: string, note: string): string {
  const w = weiter(k); if (!w) return ''; const M = missionOf(w.mission), done = w.ui.goals.filter((g) => g[1]).length;
  return `<div class="sl-weiter"><img src="${stillePic(w.mission)}" alt=""><div><small>Einsatz läuft noch${w.probe ? ', neuer Versuch' : ''}</small><b>${esc(M.name)}</b><p>Stufe ${w.level}, ${fmtTime(w.t)} Minuten gespielt${w.ui.goals.length > 1 ? `, ${done} von ${w.ui.goals.length} Zielen erreicht` : ''}. ${esc(note)}</p><div><button class="btn primary" ${act('stille-weiter', { v: k })}>${icon('play', 18)}Weiterspielen</button><button class="btn ghost" ${act('stille-ende', { v: k })}>${esc(no)}</button></div></div></div>`;
}
export function stilleHtml(level: Level): string {
  const cur = stilleMission(), M = missionOf(cur), next = nextMission(), squad = stilleSquad(cur);
  const card = (m: (typeof MISSIONS)[number]): string => { const n = doneStars(m.id), on = m.id === cur; return `<button class="sl-card ${on ? 'on' : ''}" ${act('stille-mission', { id: m.id })} aria-pressed="${on}"><img src="${stillePic(m.id)}" alt="" loading="lazy"><span class="sl-txt"><small>${m.folk ? { xenon: 'Gegen Xenon', khaak: 'Gegen Kha’ak', pirat: 'Gegen Piraten', heg: '' }[m.folk] : m.nr < 7 ? `Einsatz ${m.nr}` : 'Zufällig'}${m.id === next ? ' <em>Als Nächstes</em>' : ''}</small><b>${esc(m.name)}</b><span>${esc(m.teaser)}</span><i>${star(n)} etwa ${m.minutes} Minuten · ${m.ships === 1 ? 'ein Schiff' : `bis zu ${m.ships} Schiffe`}</i></span></button>`; };
  const b = best(stilleKey(cur), level), slot = (i: number): string => `<div class="sl-slot"><h4>${i ? `Begleiter ${squad.length > 2 ? i : ''}` : squad.length > 1 ? 'Flaggschiff' : 'Dein Schiff'}</h4><div class="sl-pick">${OWN_IDS.map((id) => `<button class="${squad[i] === id ? 'on' : ''}" ${act('stille-ship', { slot: i, id })} aria-pressed="${squad[i] === id}"><img src="${shipPic(id)}" alt=""><b>${esc(CLASSES[id].name.replace('perschl', 'per\u00adschl'))}</b></button>`).join('')}</div></div>`;
  const C = CLASSES[squad[0]], cell = (k: string, v: string): string => `<div><small>${k}</small><b>${v}</b></div>`;
  return `${resumeBox('einzeln', 'Verwerfen', 'Beginnst du einen anderen Einsatz, geht dieser Stand verloren.')}<div class="section"><h3>Einsatz wählen</h3><div class="sl-list">${MISSIONS.map(card).join('')}</div></div>
    <div class="section" id="sl-setup"><h3>${esc(M.name)}</h3><p class="sl-goal">${icon('target', 18)}<span>${esc(M.goal)}</span></p><div class="sim-levels">${LV.map((l) => `<button class="sim-lv ${l === level ? 'on' : ''}" ${act('mg-level', { level: l })} aria-pressed="${l === level}"><b>${l}</b>${star(best(stilleKey(cur), l)?.stars ?? 0)}</button>`).join('')}</div><p class="small muted sim-lv-info">Stufe ${level}: ${LEVEL_TEXT[level]}${b ? ` Dein Rekord: ${b.points.toLocaleString('de-DE')} Punkte.` : ''}</p></div>
    <div class="section"><h3>Deine Gruppe</h3>${squad.map((_, i) => slot(i)).join('')}<div class="sl-stats"><p>${esc(C.name)}: ${esc(C.text)}.</p><div class="sl-cells">${cell('Tempo', `${C.v} m/s`)}${cell('Reichweite', `${(reachOf(C) / 1000).toLocaleString('de-DE')} km`)}${cell('Signal', loud(C.loud))}${cell('Panzerung', hard(squad[0]))}${cell('Torpedos', C.torps ? String(C.torps) : 'keine')}${cell('Empfänger', C.ear > 1.2 ? 'sehr gut' : C.ear > 1.05 ? 'gut' : 'normal')}</div></div></div>
    <button class="btn primary sim-start" ${act('mg-play', { kind: 'stille' })}>${icon('play', 18)}${esc(M.name)} · Stufe ${level}</button>
    <div class="section"><h3>Sterne für diesen Einsatz</h3><div class="box rows">${M.stars.map((t, i) => `<div class="row"><b class="sl-st">${'★'.repeat(i + 1)}</b><div class="grow"><div class="sub wrap">${esc(t)}</div></div></div>`).join('')}</div></div>`;
}
