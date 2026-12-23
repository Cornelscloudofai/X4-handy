// Der eigene Verband auf der Spielseite des Schweren Gefechts: gekaperte Schiffe, wer sie führt, wer uns etwas schuldet.
// Regeln in minigames/duelFleet.ts, das Verhalten im Gefecht in minigames/duelAlly.ts
import { ALLY_ORDER, type AllyOrder } from '../minigames/duelAlly';
import { JOB_COLOR, JOB_NAME, JOBS } from '../minigames/duelCrew';
import { CAPTAIN, FLEET_MAX, PRIZES, fleet, sailing, type PrizeId } from '../minigames/duelFleet';
import { FOES } from '../minigames/duelFoe';
import { duelPast } from '../minigames/duelMemory';
import { faceHtml, slug } from '../render/portraits';
import { spriteUrl } from '../render/shipArt';
import { esc } from './dom';
import { icon } from './icons';

const act = (a: string, data: Record<string, string | number> = {}) => `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
export const PRIZE_ART: Record<PrizeId, string> = { rate: 'pirat-fregatte-ki', richtmass: 'heg-korvette-ki', senkblei: 'heg-fregatte-ki' };
const DEBT: Record<PrizeId, string> = {
  rate: 'Bo Kantor hat es sich aufgeschrieben. Bei ihm heißt das etwas.',
  richtmass: 'Der Kommandant der Richtmaß hat unsere Kennung nicht gemeldet.',
  senkblei: 'Hundertachtzig Leute auf der Senkblei kennen unseren Namen.',
};
const hullCls = (v: number): string => (v < 0.35 ? 'low' : v < 0.7 ? 'mid' : '');

/** Dock: jede Prise als Karte, darunter der Kommandant der mitfliegenden */
export function fleetHtml(scrap?: PrizeId): string {
  const f = fleet(), on = sailing(f), crew = duelPast().crew.mates;
  const debts = f.debts.map((id) => `<p class="fl-debt">${icon('star', 15)}<span><b>Schuldet uns etwas:</b> ${esc(DEBT[id])}</span></p>`).join('');
  if (!f.ships.length) return `<div class="fl-none"><img src="${spriteUrl('split-dock-ki') ?? ''}" alt=""><p>Das Dock ist leer. Ergibt sich eine Letzte Rate, eine Richtmaß oder eine Senkblei, kannst du das Schiff als Beuteschiff behalten. Jemand von deinen Leuten führt es im nächsten Gefecht neben dir, und der Platz bei dir bleibt so lange leer.</p></div>${debts}${f.lost ? `<p class="small muted">Verlorene Beuteschiffe: ${f.lost}</p>` : ''}`;
  const card = (q: (typeof f.ships)[number]): string => {
    const P = PRIZES[q.id], sail = q.id === f.sail, h = Math.round(q.hull * 100);
    return `<div class="fl-card ${sail ? 'on' : ''}"><div class="fl-bay"><img src="${spriteUrl(PRIZE_ART[q.id]) ?? ''}" alt="" style="--k:${(0.62 + 0.38 * Math.sqrt(FOES[q.id].m / 420)).toFixed(2)}">${sail ? '<i>fliegt mit</i>' : ''}</div>
      <div class="fl-txt"><b>${esc(P.name)}</b><small>früher ${esc(P.was)} · ${Math.round(FOES[q.id].m)} m${q.xp ? ` · ${q.xp} ${q.xp === 1 ? 'Gefecht' : 'Gefechte'} unter unserer Flagge` : ''}</small>
      <div class="fl-hull ${hullCls(q.hull)}"><u><b style="width:${h}%"></b></u><em>${h} %</em></div><p>${esc(P.trait)}.</p>
      <div class="fl-btns"><button class="btn small ${sail ? '' : 'primary'}" ${act('verband-segel', { id: sail ? '' : q.id })}>${sail ? 'Ins Dock' : 'Mitnehmen'}</button><button class="btn small ${scrap === q.id ? 'danger' : 'ghost'}" ${act('verband-schrott', { id: q.id })}>${scrap === q.id ? 'Wirklich zerlegen?' : 'Zerlegen'}</button></div></div></div>`;
  };
  const who = on ? `<div class="fl-cap"><small>Wer führt die ${esc(PRIZES[on.id].name)}? Der Platz bei dir bleibt solange leer.</small><div class="fl-mates">${JOBS.map((j, i) => `<button class="${j === f.captain ? 'on' : ''}" ${act('verband-kapitaen', { id: j })} aria-pressed="${j === f.captain}" style="--c:${JOB_COLOR[j]}">${faceHtml({ id: slug(crew[i].name), kind: 'split', color: JOB_COLOR[j] }, '')}<b>${esc(crew[i].name.split(' ')[0])}</b><small>${JOB_NAME[j]}</small></button>`).join('')}</div>
    <p><b style="color:${JOB_COLOR[f.captain]}">${esc(crew[JOBS.indexOf(f.captain)].name)}</b> ${esc(CAPTAIN[f.captain])}.</p>
    <div class="fl-orders">${(Object.keys(ALLY_ORDER) as AllyOrder[]).map((k) => `<span><b>${esc(ALLY_ORDER[k].name)}</b><small>${esc(ALLY_ORDER[k].text)}</small></span>`).join('')}</div></div>` : '';
  return `<div class="fl-cards">${f.ships.map(card).join('')}</div>${f.ships.length < FLEET_MAX ? '' : '<p class="small muted">Das Dock ist voll.</p>'}${who}${debts}${f.lost ? `<p class="small muted">Verlorene Beuteschiffe: ${f.lost}</p>` : ''}`;
}
/** eine Zeile für die Jagd */
export function fleetLine(): string {
  const q = sailing(); if (!q) return '';
  const P = PRIZES[q.id], h = Math.round(q.hull * 100);
  return `<div class="jd-prize"><img src="${spriteUrl(PRIZE_ART[q.id]) ?? ''}" alt=""><span><b>${esc(P.name)}</b><small>fliegt mit</small></span><div class="fl-hull ${hullCls(q.hull)}"><u><b style="width:${h}%"></b></u><em>${h} %</em></div></div>`;
}
