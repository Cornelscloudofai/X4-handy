/** Spielseite des Feldzugs der Stillen Fahrt: Lage, Einsatzfolge, Schiffe mit Schäden und Ausbauten, Werft, Logbuch */
import type { Level } from '../minigames/common';
import type { MiniOpts } from '../minigames/host';
import { FLEET, HEAL, MAX_UPS, SHIP_COST, UPS, UP_IDS, buildShip, buyUp, delay, feldzug, fzStars, maxTorps, newFeldzug, nextId, outlook, rank, restDay, saveFeldzug, settle, slots, startOf, tuned, upCost, type Feldzug, type FzShip, type UpId } from '../minigames/stille/feldzug';
import { HABITS, LESSONS, chiefOf, type Chief, type Rival } from '../minigames/stille/kommandanten';
import { MISSIONS, missionOf, type Line, type MissionId } from '../minigames/stille/missions';
import { knowsChief, stilleView, setStilleView } from '../minigames/stille/pick';
import { CLASSES, OWN_IDS, type OwnId } from '../minigames/stille/ships';
import { WHO, portrait } from '../minigames/stille/who';
import { esc } from './dom';
import { icon } from './icons';
import { shipPic } from './logbookView';
import { dropWeiter, weiter, type Slot } from '../minigames/stille/weiter';
import { LEVEL_TEXT, resumeBox, stillePic } from './stilleView';

const act = (a: string, data: Record<string, string | number> = {}): string => `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(String(v))}"`).join('');
const st: { level: Level; start: OwnId[]; pick: number[]; key: string; open: number | null; build: boolean; stop: boolean; log: boolean } = { level: 2, start: ['sturmfregatte', 'cobra'], pick: [], key: '', open: null, build: false, stop: false, log: false };
const LV: Level[] = [1, 2, 3, 4, 5], END = 9;
const days = (n: number): string => (n === 1 ? 'einen Tag' : `${n} Tage`);

/** Umschalter oben auf der Seite: Feldzug oder einzelne Einsätze */
export const modeTabs = (): string => `<div class="fz-tabs" role="tablist">${([['feldzug', 'Feldzug'], ['einzeln', 'Einzelne Einsätze']] as const).map(([k, t]) => `<button role="tab" aria-selected="${stilleView() === k}" class="${stilleView() === k ? 'on' : ''}" ${act('fz-view', { v: k })}>${t}</button>`).join('')}</div>`;

/** Auswahl für den nächsten Einsatz: gemerkte Schiffe, sonst die in bestem Zustand */
function crew(z: Feldzug, id: MissionId): number[] {
  const k = `${z.seed}|${z.day}|${z.at}|${z.ships.length}|${id}`, n = slots(id), ok = z.ships.filter((s) => s.hull >= 0.15); if (st.key !== k) { st.key = k; st.pick = [...ok].sort((a, b) => tuned(b).hull * b.hull - tuned(a).hull * a.hull).slice(0, n).map((s) => s.uid); } st.pick = st.pick.filter((u) => ok.some((s) => s.uid === u)).slice(0, n); if (!st.pick.length && ok.length) st.pick = [ok[0].uid]; return st.pick;
}

/** angefangenen Einsatz fortsetzen oder beenden. Im Feldzug zählt das Beenden als Abbruch, mit den Folgen eines gescheiterten Einsatzes */
export function resumeAct(a: string, k: Slot, play: (o: MiniOpts) => void): void {
  const w = weiter(k); if (!w) return; const z = k === 'feldzug' ? feldzug() : null; if (k === 'feldzug' && (!z || z.end || !w.feld)) { dropWeiter(k); return; }
  if (a === 'stille-weiter') { play({ level: w.level, seed: w.seed, stille: { mission: w.mission, squad: w.squad, weiter: w, ...(z && w.feld ? { feldzug: { ...w.feld, done: (r) => { const L = settle(z, w.mission, w.feld!.uids, r); saveFeldzug(z); return L; } } } : {}) } }); return; }
  dropWeiter(k); if (z && w.feld) { settle(z, w.mission, w.feld.uids, { win: false, how: 'abgebrochen', stars: 0, alarms: 0, time: w.t, ships: w.own, beaten: [], flags: {}, saved: false }); saveFeldzug(z); }
}

/** Aktionen der Seite; play startet das Spiel */
export function feldzugAct(a: string, d: DOMStringMap, play: (o: MiniOpts) => void): void {
  if (a === 'fz-view') { setStilleView(d.v === 'einzeln' ? 'einzeln' : 'feldzug'); return; } if (a === 'fz-level') { st.level = Number(d.level) as Level; return; }
  if (a === 'fz-first') { const id = d.id as OwnId; st.start = st.start.includes(id) ? st.start.filter((q) => q !== id) : [...st.start, id].slice(-2); return; } if (a === 'fz-new') { if (st.start.length === 2) saveFeldzug(newFeldzug(st.level, st.start, Math.floor(Math.random() * 1e9))); st.stop = false; st.open = null; return; }
  const z = feldzug(); if (!z) return; if (a === 'fz-stop') { if (st.stop || z.end) { saveFeldzug(null); dropWeiter('feldzug'); st.stop = false; } else st.stop = true; return; } if (a === 'fz-keep') { st.stop = false; return; } if (a === 'fz-log') { st.log = !st.log; return; } if (z.end || weiter('feldzug')) return;
  if (a === 'fz-open') { st.open = st.open === Number(d.uid) ? null : Number(d.uid); return; } if (a === 'fz-build') { if (d.id) { if (buildShip(z, d.id as OwnId)) st.build = false; } else st.build = !st.build; } if (a === 'fz-buy') buyUp(z, Number(d.uid), d.id as UpId); if (a === 'fz-rest') { restDay(z); z.log.push({ day: z.day, text: 'Ein Tag im Dock.' }); z.talk = []; }
  if (a === 'fz-pick') { const u = Number(d.uid), n = slots(nextId(z)); crew(z, nextId(z)); st.pick = st.pick.includes(u) ? (st.pick.length > 1 ? st.pick.filter((q) => q !== u) : st.pick) : [...st.pick, u].slice(-n); return; }
  if (a === 'fz-go' || a === 'fz-hunt') { const id: MissionId = a === 'fz-hunt' ? 'jagd' : nextId(z), U = [...crew(z, nextId(z))]; if (!U.length) return; st.open = null; st.build = false; const S = startOf(z, id, U, (r) => { const L = settle(z, id, U, r); saveFeldzug(z); return L; }); play({ level: a === 'fz-hunt' ? (Math.max(1, z.level - 1) as Level) : z.level, stille: { mission: id, squad: S.ships.map((s) => s.id), feldzug: S } }); return; }
  saveFeldzug(z);
}

const talk = (L: Line[]): string => (L.length ? `<div class="fz-talk">${L.map((l) => `<div style="--c:${WHO[l.who].color}">${portrait(l.who, l.pic, 'big')}<p><b>${esc(WHO[l.who].name)}</b>${esc(l.text)}</p></div>`).join('')}</div>` : '');
const bar = (v: number): string => `<i class="fz-bar ${v < 0.35 ? 'bad' : v < 0.7 ? 'mid' : ''}"><i style="width:${Math.round(v * 100)}%"></i></i>`;
function shipCard(z: Feldzug, s: FzShip, picked: boolean, limit: number): string {
  const c = CLASSES[s.id], R = rank(s.xp), open = st.open === s.uid, can = s.hull >= 0.15, t = maxTorps(s);
  return `<div class="fz-ship ${picked ? 'on' : ''}"><button class="fz-main" ${act('fz-pick', { uid: s.uid })} ${can ? '' : 'disabled'} aria-pressed="${picked}"><img src="${shipPic(s.id)}" alt=""><span><b>${esc(s.name)}</b><small>${esc(c.name)}, ${esc(c.kind)}. Kommando: ${esc(s.chief)}. Besatzung: ${R.name}</small>${bar(s.hull)}<em>${Math.round(s.hull * 100)} % Rumpf${t ? ` · ${s.torps} von ${t} Torpedos` : ''}</em>${s.kills.length ? `<small class="k">Besiegt: ${esc(s.kills.slice(-4).join(', '))}${s.kills.length > 4 ? ` und ${s.kills.length - 4} weitere` : ''}</small>` : ''}</span><strong>${can ? (picked ? 'fährt mit' : limit > 1 ? 'bleibt im Dock' : 'bleibt im Dock') : 'nicht fahrbereit'}</strong></button>
    <div class="fz-ups">${s.ups.map((u) => `<span>${esc(UPS[u].name)}</span>`).join('')}${s.ups.length < MAX_UPS ? `<button class="btn small ${open ? '' : 'ghost'}" ${act('fz-open', { uid: s.uid })}>${open ? 'Schließen' : `Ausbauen (${MAX_UPS - s.ups.length} frei)`}</button>` : ''}</div>
    ${open ? `<div class="fz-shop">${UP_IDS.filter((u) => !s.ups.includes(u)).map((u) => { const p = upCost(z, u), half = p < UPS[u].cost; return `<button ${act('fz-buy', { uid: s.uid, id: u })} ${z.parts < p ? 'disabled' : ''}><b>${esc(UPS[u].name)}</b><small>${esc(UPS[u].text)}</small><em>${p} Teile${half ? ' (Beute, halber Preis)' : ''}</em></button>`; }).join('')}</div>` : ''}</div>`;
}

function fresh(): string {
  return `<div class="fz-hero"><img src="${stillePic('urmeter')}" alt=""><div><small>Feldzug</small><b>Neun Tage bis zur Urmeter</b><p>Ein Zerstörer von 950 Metern wird am Depot 8 ausgerüstet. Sechs Einsätze führen zu ihm, und jeder ändert die nächsten.</p></div></div>
    <div class="section"><h3>So läuft es</h3><ul class="fz-list"><li>Deine Schiffe behalten ihre Schäden, Torpedos und Ausbauten. Jeder Einsatz macht die Besatzung besser.</li><li>Ein Tag im Dock repariert, aber nach jedem versäumten Tag wartet mehr Gegenwehr.</li><li>Besiegte Schiffe bringen Teile für Ausbauten und neue Schiffe. Wer aufgibt, statt zu explodieren, bringt mehr.</li><li>Scheitert ein Einsatz, geht es weiter. Die Folgen spürst du später.</li></ul></div>
    <div class="section"><h3>Stufe</h3><div class="sim-levels">${LV.map((l) => `<button class="sim-lv ${l === st.level ? 'on' : ''}" ${act('fz-level', { level: l })} aria-pressed="${l === st.level}"><b>${l}</b></button>`).join('')}</div><p class="small muted sim-lv-info">Stufe ${st.level}: ${LEVEL_TEXT[st.level]} ${st.level <= 2 ? 'Zerstörte Schiffe werden heimgeschleppt.' : 'Zerstörte Schiffe sind verloren.'}</p></div>
    <div class="section"><h3>Zwei Schiffe zum Anfang</h3><div class="sl-pick fz-first">${(['dragon', 'cobra', 'sturmfregatte'] as OwnId[]).map((id) => `<button class="${st.start.includes(id) ? 'on' : ''}" ${act('fz-first', { id })} aria-pressed="${st.start.includes(id)}"><img src="${shipPic(id)}" alt=""><b>${esc(CLASSES[id].name)}</b><small>${esc(CLASSES[id].text)}</small></button>`).join('')}</div></div>
    <button class="btn primary sim-start" ${act('fz-new')} ${st.start.length === 2 ? '' : 'disabled'}>${icon('play', 18)}${st.start.length === 2 ? `Feldzug beginnen · Stufe ${st.level}` : 'Wähle zwei Schiffe'}</button>`;
}
/** die sechs Einsätze als Reihe von Bildern mit Ergebnis */
const way = (z: Feldzug): string => `<div class="fz-way">${MISSIONS.slice(0, 6).map((m, i) => { const r = z.stars[i], now = i === z.at && !z.end; return `<div class="${r == null ? (now ? 'now' : 'todo') : r ? 'ok' : 'no'}"><img src="${stillePic(m.id)}" alt=""><b>${esc(m.name)}</b><em>${r == null ? (now ? 'als Nächstes' : `Einsatz ${i + 1}`) : r ? '★'.repeat(r) + `<i>${'★'.repeat(3 - r)}</i>` : 'gescheitert'}</em></div>`; }).join('')}</div>`;
/** Kommandanten, denen wir begegnet sind: Gewohnheit (sobald beobachtet), Gegenmittel, Schicksal */
function chiefs(z: Feldzug): string {
  const L = Object.entries(z.rivals ?? {}).map(([k, r]) => ({ c: chiefOf(k), r })).filter((q): q is { c: Chief; r: Rival } => !!q.c).sort((a, b) => Number(a.r.state !== 'frei') - Number(b.r.state !== 'frei') || b.r.day - a.r.day); if (!L.length) return '';
  return `<div class="section"><h3>Kommandanten der Hegemonie</h3><div class="fz-kom">${L.map(({ c, r }) => { const H = HABITS[c.habit], k = knowsChief(c.ship); return `<div class="${r.state === 'frei' ? '' : 'weg'}">${portrait('gegner', undefined, 'big', c.ship)}<p><b>${esc(`${c.rank} ${c.name}`)}</b><small>${esc(`${{ korvette: 'Korvette', fregatte: 'Fregatte', zerstoerer: 'Zerstörer' }[c.cls]} ${c.ship}, ${r.met === 1 ? 'einmal' : `${r.met}-mal`} begegnet. ${r.state === 'frei' ? 'Noch unterwegs.' : r.state === 'ergeben' ? 'Hat sich ergeben.' : 'Schiff zerstört.'}`)}</small>${k ? `<span>${esc(`${H.short.charAt(0).toUpperCase()}${H.short.slice(1)}. ${H.tip}`)}</span>` : '<span>Gewohnheit noch nicht beobachtet.</span>'}${r.state === 'frei' && r.learn ? `<em>${esc(`${LESSONS[r.learn].text.charAt(0).toUpperCase()}${LESSONS[r.learn].text.slice(1)}.`)}</em>` : ''}</p></div>`; }).join('')}</div></div>`;
}
const book = (z: Feldzug): string => { const L = [...z.log].reverse(), n = st.log ? L.length : 4; return `<div class="section"><h3>Logbuch</h3><div class="fz-log">${L.slice(0, n).map((l) => `<p><b>Tag ${l.day}</b>${esc(l.text)}</p>`).join('')}</div>${L.length > 4 ? `<button class="btn small ghost" ${act('fz-log')}>${st.log ? 'Weniger zeigen' : `Alle ${L.length} Einträge`}</button>` : ''}</div>`; };
function ended(z: Feldzug): string {
  const won = z.end === 'gewonnen', n = z.ships.length, K = [...new Set(z.ships.flatMap((s) => s.kills))].length, L: Line[] = won ? [{ who: 'stimme', pic: 'stimme-ernst', text: `${z.day - 1} Tage. Sechs meiner Pläne, und jeden haben Sie um eine Kleinigkeit verschoben. Ich werde das Depot aufgeben und ein neues bauen, an einem Ort, den Sie nicht kennen.` }, { who: 'kerra', pic: 'kerra-stolz', text: `Ich habe euch zwei Schiffe gegeben. ${n === 1 ? 'Eins kommt zurück, und es' : `${n} kommen zurück, und sie`} ${n === 1 ? 'hat' : 'haben'} mehr gesehen als meine halbe Flotte.${z.f.geborgen ? ' Und die Leute aus dem Rettungsboot sitzen in meiner Küche und essen alles auf.' : ''}` }, { who: 'sae', pic: 'sae-ungeduldig', text: 'Darf ich den Drillingsturm behalten? Sagt ja.' }] : z.talk;
  return `<div class="fz-hero"><img src="${stillePic('urmeter')}" alt=""><div><small>Feldzug · Stufe ${z.level}</small><b>${won ? 'Die Urmeter ist besiegt' : 'Die Urmeter ist ausgelaufen'}</b><p>${won ? `Nach ${days(z.day - 1)}, mit ${fzStars(z)} von 18 Sternen.` : `Nach ${days(z.day - 1)}. ${fzStars(z)} von 18 Sternen.`}</p></div></div>${talk(L)}${way(z)}
    <div class="section"><div class="sl-cells"><div><small>Schiffe übrig</small><b>${n}</b></div><div><small>Besiegt</small><b>${K}</b></div><div><small>Tage</small><b>${z.day - 1}</b></div></div></div>${chiefs(z)}${book(z)}<button class="btn primary sim-start" ${act('fz-stop')}>${icon('play', 18)}Neuer Feldzug</button>`;
}
/** solange ein Einsatz läuft, ruht der Rest des Feldzugs */
const running = (z: Feldzug): string => `${resumeBox('feldzug', 'Einsatz abbrechen', 'Abbrechen zählt wie ein gescheiterter Einsatz.')}${way(z)}${chiefs(z)}${book(z)}`;
export function feldzugHtml(): string {
  const z = feldzug(); if (!z) return fresh(); if (z.end) return ended(z); if (weiter('feldzug')) return running(z); const id = nextId(z), M = missionOf(id), P = crew(z, id), n = slots(id), d = delay(z), O = outlook(z, id), hurt = z.ships.some((s) => s.hull < 0.995 || s.torps < maxTorps(s)), time = d.next >= 90 ? 'Mehr Verstärkung kommt nicht mehr.' : d.next <= 1 ? 'Danach wartet dort ein weiteres Schiff der Hegemonie.' : `Noch ${days(d.next - 1)} Luft, bis Verstärkung eintrifft.`;
  return `<div class="fz-hero"><img src="${stillePic(id)}" alt=""><div><small>Feldzug · Stufe ${z.level}</small><b>Tag ${z.day}</b><p>${z.day < END ? `Die Urmeter ist an Tag ${END} fertig ausgerüstet.` : 'Die Urmeter ist fertig ausgerüstet und wartet auf den Befehl zum Auslaufen.'}</p></div><strong>${z.parts}<small>Teile</small></strong></div>${talk(z.talk)}${way(z)}
    <div class="section fz-next"><h3>Einsatz ${z.at + 1}: ${esc(M.name)}</h3><p class="sl-goal">${icon('target', 18)}<span>${esc(M.goal)}</span></p><p class="small muted">${esc(M.teaser)}</p>${O.length ? `<ul class="fz-out">${O.map((o) => `<li class="${o.good ? 'gut' : 'schlecht'}">${esc(o.text)}</li>`).join('')}</ul>` : ''}</div>
    <div class="section"><h3>Deine Schiffe</h3><p class="small muted">Antippen: fährt mit oder bleibt im Dock. Für diesen Einsatz höchstens ${n}. Mehr Schiffe schießen mehr, sind aber leichter zu bemerken. Wer im Dock bleibt, wird in der Zeit repariert.</p><div class="fz-fleet">${z.ships.map((s) => shipCard(z, s, P.includes(s.uid), n)).join('')}</div></div>
    <button class="btn primary sim-start" ${act('fz-go')} ${P.length ? '' : 'disabled'}>${icon('play', 18)}${esc(M.name)} · ${P.length === 1 ? 'ein Schiff' : `${P.length} Schiffe`}</button>
    <div class="section"><h3>Oder die Zeit nutzen</h3><div class="fz-do"><button ${act('fz-rest')} ${hurt ? '' : 'disabled'}><b>Einen Tag im Dock bleiben</b><small>Alle Schiffe bekommen ${Math.round(HEAL * 100)} % Rumpf und zwei Torpedos zurück. ${time}</small></button><button ${act('fz-hunt')} ${P.length ? '' : 'disabled'}><b>Freie Jagd (ein Tag)</b><small>Ein zufälliger Raum mit leichteren Gegnern. Bringt Teile und Erfahrung, kostet aber auch Rumpf. ${time}</small></button>${z.ships.length < FLEET ? `<button ${act('fz-build')}><b>Neues Schiff bauen (ein Tag)</b><small>Ab ${Math.min(...Object.values(SHIP_COST))} Teilen. ${time}</small></button>` : ''}</div>
      ${st.build ? `<div class="fz-shop">${OWN_IDS.map((k) => `<button ${act('fz-build', { id: k })} ${z.parts < SHIP_COST[k] ? 'disabled' : ''}><b>${esc(CLASSES[k].name)}</b><small>${esc(CLASSES[k].text)}</small><em>${SHIP_COST[k]} Teile</em></button>`).join('')}</div>` : ''}</div>
    ${chiefs(z)}${book(z)}<div class="fz-stop">${st.stop ? `<p>Der Feldzug wird gelöscht. Sicher?</p><button class="btn small danger" ${act('fz-stop')}>Ja, aufgeben</button><button class="btn small" ${act('fz-keep')}>Weitermachen</button>` : `<button class="btn small ghost" ${act('fz-stop')}>Feldzug aufgeben</button>`}</div>`;
}
