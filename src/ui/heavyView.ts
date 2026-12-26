// Lagebild eines Großschiffs auf der Sektorkarte: was es tut, was das kostet, wer von uns hinfliegt und mit wem man es
// aufnimmt. Regeln in engine/heavy.ts, das Gefecht selbst in minigames/duel.ts
import { SECTOR_MAP } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { WARES } from '../data/wares';
import { hostileHp, hullOf, powerOf } from '../engine/battle';
import { DUEL_CLS, PREY, SEIZE, SURVEY, TOLL, attackersAt, bigById, canSneak, stilleLage, bountyOf, heavyState, lineUp, ransomOf, wingText } from '../engine/heavy';
import type { Hostile } from '../engine/hostiles';
import { pathLength, planPath, stationById } from '../engine/logistics';
import type { GameState, Ship } from '../engine/types';
import { JOB_COLOR, JOB_NAME, JOBS } from '../minigames/duelCrew';
import { CAPTAIN, PRIZES } from '../minigames/duelFleet';
import { FOES, type RoamId as FoeId } from '../minigames/duelFoe';
import type { Odds } from '../minigames/duelShip';
import { faceHtml, slug } from '../render/portraits';
import { classSpriteUrl, spriteUrl } from '../render/shipArt';
import sky from '../assets/bg/nebelband-tuerkis.jpg';
import { esc } from './dom';
import { fmtCr, fmtDur, fmtInt } from './format';
import { icon } from './icons';

export interface HeavyModal { id: number }
const SECTOR_IMG = import.meta.glob('../assets/sektoren/*.jpg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const act = (a: string, data: Record<string, string | number> = {}) => `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
export const BIG_ART: Record<FoeId, string> = { rate: 'pirat-fregatte-ki', xenon: 'xenon-p-ki', khaak: 'khaak-korvette-ki', richtmass: 'heg-korvette-ki', senkblei: 'heg-fregatte-ki' };
const ODDS_CLS: Record<Odds, string> = { überlegen: 'hi', ausgeglichen: 'eq', gewagt: 'lo', tollkühn: 'no' };
/** Gegenstand, um den es geht: Tor, Feld, Station, Frachter */
const POINT: Record<FoeId, string> = { rate: 'sprungtor-ki', xenon: 'frachter-m-ki', khaak: 'asteroid-erz-1-ki', richtmass: 'split-station-kern-hell-ki', senkblei: 'split-station-kern-hell-ki' };

/** Worte im Funk, passend zu dem, was es gerade tut */
function said(state: GameState, h: Hostile): { who: string; text: string; own: boolean } {
  const b = h.big!, F = FOES[b.id], funk = heavyState(state).past.crew.mates[3].name, foe = (text: string) => ({ who: F.who, text, own: false }), we = (text: string) => ({ who: funk, text, own: true });
  if (b.id === 'rate') return foe(h.phase === 'hunt' ? 'Hier Letzte Rate, Kantor am Apparat. Macht Platz da vorn, gleich wird abgerechnet.' : !b.hits ? 'Sechs Prozent vom Warenwert. Eure Versicherung nimmt mehr und kommt nie.' : hostileHp(h) < h.power * 0.7 ? 'Die Kombüse geht extra. Ich schreibe es auf die Rechnung.' : `${b.hits} Frachter, ${b.took.toLocaleString('de-DE')} Credits. Ihr seid gute Kunden.`);
  if (b.id === 'xenon') return we(h.phase === 'hunt' ? 'Keine Kennung, keine Antwort. Er kommt direkt vom Tor und wird nicht langsamer.' : b.hits ? `Er hat ${b.hits === 1 ? 'ein Schiff' : `${b.hits} Schiffe`} von uns getroffen. Dazwischen liegt er still, jedes Mal eine Viertelstunde.` : 'Er fährt die Routen ab. Unsere Routen.');
  if (b.id === 'khaak') return we(b.hits ? 'Die Miner melden Knistern in den Helmen und halbe Laderäume. Sie bleibt nie lange an derselben Stelle.' : 'Nur Knistern auf allen Kanälen. Wer jetzt im Feld arbeitet, sollte das Heck im Auge behalten.');
  if (b.id === 'richtmass') return b.run ? foe('Richtmaß an Torwache: Vermessung vollständig. Tor öffnen und hinter mir schließen.') : we(h.phase === 'hunt' ? 'Korvette, 150 Meter, sendet nichts. Die Bauart kenne ich nicht.' : 'Sie antwortet nicht. Alle vier Sekunden ein Messstrahl, immer eine Handbreit weiter. Sie misst uns aus.');
  return foe(h.phase === 'hunt' ? 'Fregatte Senkblei an Stationsleitung. Diese Station ist vermessen und wird verwaltet. Halten Sie die Andockbuchten frei.' : b.hits ? `Lieferung ${b.hits} ist übernommen. Die Quittung geht Ihnen auf Kanal 9 zu.` : 'Wir beginnen mit Lagerhalle eins. Eine Übergabe durch Ihr Personal ist nicht nötig.');
}
/** was passiert, wenn niemand etwas tut */
function cost(state: GameState, h: Hostile): string {
  const b = h.big!, left = fmtDur(Math.max(0, h.until - state.time)), st = stationById(state, b.at.station ?? '')?.name ?? 'der Station';
  if (h.phase === 'leave') return 'Zieht ab.';
  if (b.id === 'rate') return `Jeder Frachter und Miner im Umkreis von ${TOLL.r} km zahlt ${Math.round(TOLL.share * 100)} % seines Warenwerts, höchstens ${fmtCr(TOLL.max)}. Bleibt noch ${left}. Wer ihn besiegt, bekommt die Zollkasse.`;
  if (b.id === 'xenon') return `Jagt einen Frachter oder Miner nach dem anderen: kleine Schiffe verlieren Ladung und Hülle, große bleiben liegen. Nach ${PREY.max} Treffern zieht er ab, sonst in ${left}.`;
  if (b.id === 'khaak') return `Das Feld verliert drei Viertel seines Vorrats je Stunde, Miner dort büßen Ladung ein. Bleibt noch ${left}.`;
  if (b.id === 'richtmass') return b.run ? `Ist sie durch das Tor, kommt in zwei bis vier Stunden die Senkblei nach ${st}. Schieß ihr den Antrieb weg.` : `Vermisst ${st}, noch ${fmtDur((1 - b.work) * SURVEY)}. Danach flieht sie mit den Daten, und die Senkblei kommt. Wird sie vorher vertrieben, passiert nichts.`;
  const g = Object.entries(b.goods).map(([w, n]) => `${fmtInt(n)} ${WARES[w].name}`).join(', ');
  return `Holt alle 20 Minuten ${Math.round(SEIZE * 100)} % der beiden wertvollsten Waren aus ${st}. ${g ? `An Bord: ${g}. ` : ''}Bleibt noch ${left}. Wer sie besiegt, bekommt alles zurück.`;
}
/** Balken oben: Vermessung, Feldvorrat, Zeit bis zum Abzug */
function meter(state: GameState, h: Hostile): { label: string; v: number; text: string; bad: boolean } | null {
  const b = h.big!;
  if (h.phase === 'leave') return null;
  if (b.id === 'richtmass') return { label: b.run ? 'Weg zum Tor' : 'Vermessung', v: b.run ? 1 : b.work, text: b.run ? 'Daten vollständig' : `${Math.round(b.work * 100)} %`, bad: true };
  if (b.id === 'khaak' && b.at.field && state.start) { const v = state.fieldStock?.[b.at.field] ?? 1; return { label: 'Vorrat im Feld', v, text: `${Math.round(v * 100)} %`, bad: false }; }
  if (b.id === 'rate') return { label: 'Zollkasse', v: Math.min(1, b.took / 80_000), text: fmtCr(b.took), bad: true };
  if (b.id === 'senkblei') return { label: 'Beschlagnahmt', v: Math.min(1, b.took / 1_500_000), text: fmtCr(Math.round(b.took)), bad: true };
  return { label: 'Getroffene Schiffe', v: Math.min(1, b.hits / 5), text: String(b.hits), bad: true };
}
const reach = (s: Ship, h: Hostile): number => { const from = { sector: s.sector, x: s.x, z: s.z }; try { return pathLength(from, planPath(from, { sector: h.sector, x: h.x, z: h.z })) / (SHIP_MAP[s.cls].speed * 1.15); } catch { return Infinity; } };

function hullBar(v: number): string { const p = Math.round(v * 100); return `<span class="gs-hull ${v < 0.35 ? 'low' : v < 0.7 ? 'mid' : ''}"><u><b style="width:${p}%"></b></u><em>${p} %</em></span>`; }
function row(state: GameState, h: Hostile, s: Ship, near: Ship[]): string {
  const c = SHIP_MAP[s.cls], fly = !!DUEL_CLS[s.cls], here = near.includes(s), sent = s.combat?.kind === 'attack' && s.combat.hostile === h.id, L = fly ? lineUp(state, h, s) : null, t = here ? 0 : reach(s, h);
  const role = fly ? '' : s.prize ? 'fliegt im Gefecht neben dir' : c.size === 'S' ? 'bindet einen Jäger' : c.size === 'M' ? 'bindet ein Boot oder zwei Jäger' : 'bindet seine ganze Begleitung';
  const where = s.disabled ? 'kampfunfähig' : s.repair ? 'fliegt zur Reparatur' : here ? 'in Schussweite' : `${sent ? 'unterwegs' : s.sector === h.sector ? 'im Sektor' : `in ${SECTOR_MAP[s.sector]?.name ?? s.sector}`}, ${fmtDur(t)}`;
  const btn = s.disabled ? '' : here && fly ? `<button class="btn small primary" ${act('gs-fly', { id: h.id, ship: s.id })}>${icon('game', 17)}Fliegen</button>` : sent ? `<button class="btn small ghost" ${act('gs-back', { id: h.id, ship: s.id })}>Zurück</button>` : `<button class="btn small ${fly ? 'primary' : ''}" ${act('gs-send', { id: h.id, ship: s.id })}>Hinschicken</button>`;
  return `<div class="gs-ship ${here ? 'here' : sent ? 'sent' : ''}" data-key="gs-${s.id}"><img src="${classSpriteUrl(s.cls) ?? ''}" alt=""><div><b>${esc(s.name)}${L ? ` <i class="odds o-${ODDS_CLS[L.odds]}">${L.odds}</i>` : ''}</b><small>${esc(c.name)}, ${esc(where)}${role ? `, ${role}` : ''}</small>${hullBar(hullOf(s))}</div>${btn}</div>`;
}
/** Stille Fahrt: statt sofort zu kämpfen, mit allen schweren Schiffen vor Ort anschleichen */
function sneak(state: GameState, h: Hostile, near: Ship[]): string {
  const me = near.find((s) => canSneak(s) && !s.prize && !s.disabled), L = me && !h.fighting ? stilleLage(state, h, me) : null; if (!me || !L) return '';
  return `<div class="gs-sneak"><b>Oder anschleichen</b><p>${L.lage!.names.map(esc).join(', ')} ${L.squad.length > 1 ? 'fahren' : 'fährt'} mit gedrosseltem Antrieb heran. Du gibst nur Befehle, der Kampf läuft über mehrere Kilometer. Schäden bleiben.</p><button class="btn jd-go" ${act('gs-stille', { id: h.id, ship: me.id })}>${icon('target', 17)}Stille Fahrt beginnen</button></div>`;
}
/** Beuteschiff in Schussweite: wer führt es? */
function captainPick(state: GameState, s: Ship): string {
  const m = heavyState(state).past.crew.mates, p = s.prize!;
  return `<div class="fl-cap gs-cap"><small>Wer führt die ${esc(s.name)}? Der Platz bei dir bleibt im Gefecht leer.</small><div class="fl-mates">${JOBS.map((j, i) => `<button class="${j === p.captain ? 'on' : ''}" ${act('gs-captain', { ship: s.id, job: j })} aria-pressed="${j === p.captain}" style="--c:${JOB_COLOR[j]}">${faceHtml({ id: slug(m[i].name), kind: 'split', color: JOB_COLOR[j] }, '')}<b>${esc(m[i].name.split(' ')[0])}</b><small>${JOB_NAME[j]}</small></button>`).join('')}</div>
    <p>${esc(m[JOBS.indexOf(p.captain)].name)} ${esc(CAPTAIN[p.captain])}. ${esc(PRIZES[p.id].trait)}.</p></div>`;
}

export function heavyView(state: GameState, m: HeavyModal): string {
  const h = bigById(state, m.id);
  if (!h) return `<div class="modal full gs gone" role="dialog" aria-modal="true" aria-label="Großschiff" style="--sky:url('${sky}')"><div class="hgr-top"><button class="hgr-back" ${act('gs-close')} aria-label="Zurück">${icon('back', 20)}</button><div class="hgr-crumbs"><small>Großschiff</small><b>Nicht mehr da</b></div></div><div class="gs-right"><div class="jd-card"><h3>Der Sektor ist frei</h3><p>Was passiert ist, steht in den Nachrichten.</p><button class="btn primary jd-go" ${act('gs-close')}>Zur Karte</button></div></div></div>`;
  const b = h.big!, F = FOES[b.id], q = said(state, h), M = meter(state, h), S = SECTOR_MAP[h.sector]?.name ?? h.sector, near = attackersAt(state, h).sort((p, r) => SHIP_MAP[r.cls].combat!.power - SHIP_MAP[p.cls].combat!.power);
  const fleet = state.ships.filter((s) => SHIP_MAP[s.cls].combat).map((s) => ({ s, t: near.includes(s) ? -1 : reach(s, h) })).sort((p, r) => p.t - r.t || SHIP_MAP[r.s.cls].combat!.power - SHIP_MAP[p.s.cls].combat!.power).map((p) => p.s);
  const mine = fleet.filter((s) => DUEL_CLS[s.cls]), rest = fleet.filter((s) => !DUEL_CLS[s.cls]), prize = near.find((s) => s.prize), own = near.reduce((a, s) => a + powerOf(s), 0), foe = hostileHp(h);
  const lead = near.find((s) => DUEL_CLS[s.cls]), wing = wingText(b.wing, b.id), bound = lead ? lineUp(state, h, lead) : null, funk = heavyState(state).past.crew.mates[3];
  const facts = [`${Math.round(F.m)} m`, `Stufe ${b.level}`, `Hülle ${Math.round((foe / h.power) * 100)} %`, wing ? `Begleitung: ${wing}` : 'ohne Begleitung', `Kopfgeld ${fmtCr(bountyOf(h))}`];
  const fight = near.length && !h.fighting ? `<button class="btn ghost jd-go" ${act('gs-free', { id: h.id })}>${icon('fighter', 17)}Kapitäne allein kämpfen lassen</button><p class="gs-note">Kampfwert ${fmtInt(own)} gegen ${fmtInt(foe)}: ${own > foe * 1.25 ? 'sie sollten gewinnen' : own > foe * 0.85 ? 'das kann so oder so ausgehen' : 'sie werden wahrscheinlich verlieren'}. Ein Beuteschiff gibt es nur, wenn du selbst fliegst.</p>` : '';
  return `<div class="modal full gs f-${b.id} ${h.phase === 'hunt' ? 'p-an' : ''} ${b.run ? 'p-run' : ''}" role="dialog" aria-modal="true" aria-label="${esc(F.name)}" style="--sky:url('${SECTOR_IMG[`../assets/sektoren/${h.sector}.jpg`] ?? sky}');--c:${F.shield}">
    <div class="hgr-top"><button class="hgr-back" ${act('gs-close')} aria-label="Zurück">${icon('back', 20)}</button><div class="hgr-crumbs"><small>${esc(S)} · ${esc(F.cls)}</small><b>${esc(F.name)}</b></div><button class="btn small ghost" ${act('focus', { kind: 'hostile', id: h.id })}>${icon('target', 16)}Karte</button></div>
    <div class="gs-stage">
      <img class="gs-point" src="${spriteUrl(b.id === 'rate' && !b.at.gate ? 'split-station-kern-hell-ki' : POINT[b.id]) ?? ''}" alt="">
      ${b.id === 'richtmass' && !b.run && h.phase === 'attack' ? '<i class="gs-scan"></i>' : ''}
      <img class="gs-foe" style="--k:${(0.72 + 0.28 * Math.min(1, F.m / 420)).toFixed(2)}" src="${spriteUrl(BIG_ART[b.id]) ?? ''}" alt="${esc(F.name)}">
      ${near.slice(0, 4).map((s, i) => `<img class="gs-own n${i}" src="${classSpriteUrl(s.cls) ?? ''}" alt="${esc(s.name)}">`).join('')}
      ${M ? `<div class="gs-meter ${M.bad ? 'bad' : ''}"><span><small>${M.label}</small><b>${esc(M.text)}</b></span><u><i style="width:${Math.round(M.v * 100)}%"></i></u></div>` : ''}
    </div>
    <div class="gs-right" data-key="gs-${h.id}">
      <div class="jd-card jd-voice"><div class="jd-caller">${q.own ? faceHtml({ id: slug(funk.name), kind: 'split', color: JOB_COLOR.funk }, esc(q.who)) : faceHtml(F.face, esc(q.who))}<span><small>${q.own ? 'Funk, auf unserem Schiff' : esc(F.name)}</small><h3>${esc(q.who)}</h3><i class="jd-wave" aria-hidden="true">${'<u></u>'.repeat(14)}</i></span></div><p class="jd-said">${esc(q.text)}</p>
        <div class="jd-gains">${facts.map((t) => `<span>${esc(t)}</span>`).join('')}</div><p class="gs-cost">${esc(cost(state, h))}</p>
        ${b.id === 'rate' && h.phase !== 'leave' ? `<button class="btn ghost jd-go" ${act('gs-pay', { id: h.id })} ${state.credits < ransomOf(h) ? 'disabled' : ''}>${fmtCr(ransomOf(h))} zahlen, dann zieht er ab</button>` : ''}</div>
      ${h.phase === 'leave' ? '' : `<div class="jd-card"><h3>${near.length ? 'In Schussweite' : 'Wer fliegt hin?'}</h3>
        ${h.fighting ? `<p>Die Kapitäne kämpfen: ${near.map((s) => esc(s.name)).join(', ')}.</p>` : mine.length ? `<p class="gs-note">Mit diesen Schiffen kannst du selbst kämpfen. Es zählt ihre echte Hülle, und was kaputtgeht, bleibt kaputt.</p>` : `<p class="gs-note">Selbst kämpfen kannst du mit Mamba, Dragon, Cobra oder Waran. Davon hast du noch keines.</p><button class="btn primary jd-go" ${act('buyship-modal', { st: state.stations[0]?.id ?? '', role: 'fighter' })}>${icon('plus', 17)}Kampfschiff kaufen</button>`}
        <div class="gs-list">${mine.map((s) => row(state, h, s, near)).join('')}</div>
        ${bound?.bound ? `<p class="gs-note good">${bound.helpers.map((s) => esc(s.name)).join(', ')} ${bound.helpers.length === 1 ? 'bindet' : 'binden'} ${bound.bound === 1 ? 'einen' : bound.bound} Begleiter. Übrig ${wingText(bound.left, b.id) ? `für dich: ${esc(wingText(bound.left, b.id))}` : 'bleibt nur das Schiff selbst'}.</p>` : ''}
        ${sneak(state, h, near)}
        ${prize ? captainPick(state, prize) : ''}
        ${rest.length ? `<h4>Begleitung</h4><div class="gs-list">${rest.map((s) => row(state, h, s, near)).join('')}</div>` : ''}${fight}${mine[0] ? `<button class="jd-link" ${act('gs-gear', { id: h.id, cls: DUEL_CLS[(lead ?? mine[0]).cls] })}>${icon('wrench', 16)}${esc(SHIP_MAP[(lead ?? mine[0]).cls].name)} umrüsten</button>` : ''}</div>`}
    </div></div>`;
}
/** Karte auf der Sektorkarte, wenn man es antippt */
export function heavyCardBody(state: GameState, h: Hostile): string {
  return `<p class="small muted" style="margin:0 0 10px">${esc(cost(state, h))}</p><div class="card-actions one"><button class="btn primary" ${act('gs-open', { id: h.id })}>${icon('target', 20)}${attackersAt(state, h).length ? 'In Schussweite: was tun?' : 'Lage ansehen'}</button></div>`;
}
