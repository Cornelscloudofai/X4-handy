// Was ein Sektor selbst hat und was er von anderswo braucht: Sektorinfo, Warenseite, Hinweise
import { NPC_MAP, SECTOR_MAP, marketInfo } from '../data/sectors';
import { WARES } from '../data/wares';
import { offen } from '../engine/guide';
import { fieldLevel } from '../engine/fleet';
import { knownSectors, sectorDistanceHint } from '../engine/logistics';
import type { GameState } from '../engine/types';
import { esc } from './dom';
import { pct } from './format';
import { icon } from './icons';
import { aufzaehlung } from './orte';
import { wareIcon } from './wareIcons';

const act = (a: string, d: Record<string, string>): string => `data-act="${a}"${Object.entries(d).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}`;
const name = (sec: string): string => SECTOR_MAP[sec].name;

/** Rohstoffe, die in diesem Sektor zu finden sind (jeder nur einmal) */
export const rohstoffe = (sec: string): string[] => [...new Set((SECTOR_MAP[sec]?.fields ?? []).filter((f) => !f.legacy).map((f) => f.ware))];
/** Welche Fabriken es gibt, ist kein Geheimnis: Wer den Sektor kennt, kennt sie. Bestand und Preise zeigt nur die Warenseite */
const fabriken = (state: GameState, sec: string): string[] => Object.keys(state.npcEco ?? {}).filter((k) => NPC_MAP[k] && marketInfo(k).sector === sec);
const hergestellt = (state: GameState, sec: string): string[] => [...new Set(fabriken(state, sec).flatMap((k) => Object.keys(state.npcEco![k].prod)))];

/** Bekannte Sektoren mit einem Feld dieses Rohstoffs, der nächste zuerst */
export const feldSektoren = (state: GameState, ware: string, ab?: string): string[] =>
  knownSectors(state).filter((s) => rohstoffe(s).includes(ware)).sort((a, b) => (ab ? sectorDistanceHint(ab, a) - sectorDistanceHint(ab, b) : 0));

/** Was die Fabriken hier brauchen und der Sektor nicht selbst hat, nach dem nächsten Sektor geordnet, aus dem es kommt ('' = noch keiner bekannt) */
export function vonAnderswo(state: GameState, sec: string): [string, string[]][] {
  const hier = new Set([...rohstoffe(sec), ...hergestellt(state, sec)]), eco = state.npcEco ?? {};
  const fehlt = [...new Set(fabriken(state, sec).flatMap((k) => Object.keys(eco[k].prod)).flatMap((p) => WARES[p].inputs.map((i) => i.ware)))].filter((w) => !hier.has(w));
  const aus: Record<string, string[]> = {};
  const andere = knownSectors(state).filter((s) => s !== sec).map((s) => ({ s, d: sectorDistanceHint(sec, s), hat: new Set([...rohstoffe(s), ...hergestellt(state, s)]) })).sort((a, b) => a.d - b.d);
  for (const w of fehlt) (aus[andere.find((x) => x.hat.has(w))?.s ?? ''] ??= []).push(w);
  return Object.entries(aus).sort(([a], [b]) => Number(!a) - Number(!b) || aus[b].length - aus[a].length);
}

const marke = (w: string): string => `<button class="pill sp-ware" data-key="sp-${w}" ${act('open-ware', { id: w })}><i style="color:${WARES[w].color}">${wareIcon(w, 16)}</i>${esc(WARES[w].name)}</button>`;

/** Ein Satz: wofür der Sektor bekannt ist. Laufende Spielstände behalten in genutzten Sektoren die alten Felder, dort stimmt er nicht */
export function schwerpunktZeile(state: GameState, sec: string): string {
  const t = SECTOR_MAP[sec]?.schwerpunkt;
  return t && state.start && !(state.alteFelder ?? [sec]).includes(sec) ? `<div class="sp-zeile">${icon('factory', 16)}<span>Bekannt für <b>${esc(t)}</b></span></div>` : '';
}

/** Sektorinfo, Reiter Wirtschaft: was hier herkommt und was andere Sektoren liefern */
export function schwerpunktTeil(state: GameState, sec: string): string {
  if (!state.start || !offen(state, 'ketten')) return '';
  const macht = hergestellt(state, sec), fremd = vonAnderswo(state, sec);
  if (!macht.length && !fremd.length) return '';
  return `${macht.length ? `<div class="section"><h3>Wird hier hergestellt</h3><div class="pills">${macht.map(marke).join('')}</div></div>` : ''}
    ${fremd.length ? `<div class="section"><h3>Muss von anderswo kommen</h3><p class="small" style="margin:0 0 8px;color:var(--text-2)">Das brauchen die Fabriken hier, und im Sektor selbst gibt es das nicht.</p>
      ${fremd.map(([s, w]) => `<div class="sp-aus" data-key="sa-${s}"><small>${s ? `Am nächsten aus ${esc(name(s))}` : 'Du kennst noch niemanden, der das hat'}</small><div class="pills">${w.map(marke).join('')}</div></div>`).join('')}</div>` : ''}`;
}

/** Warenseite eines Rohstoffs: in welchen Sektoren es ihn gibt */
export function felderTeil(state: GameState, ware: string): string {
  if (!WARES[ware].mined) return '';
  const da = feldSektoren(state, ware), alle = Object.values(SECTOR_MAP).some((s) => !da.includes(s.id) && rohstoffe(s.id).includes(ware));
  const zeilen = da.map((s) => {
    const f = SECTOR_MAP[s].fields.filter((x) => x.ware === ware && !x.legacy), beste = Math.max(...f.map((x) => x.richness));
    return `<div class="row tap" data-key="ff-${s}" ${act('goto-sector', { id: s })}><i style="color:${WARES[ware].color}">${wareIcon(ware, 24)}</i><div class="grow"><div class="title" style="font-weight:500">${esc(name(s))}</div>
      <div class="sub">${f.length > 1 ? `${f.length} Felder, ` : ''}Ertrag ${pct(beste)}${state.start ? `, noch ${pct(f.reduce((a, x) => a + fieldLevel(state, x.id), 0) / f.length)} voll` : ''}</div></div>${icon('arrowRight', 18)}</div>`;
  }).join('');
  return `<div class="section"><h3>Hier wird es abgebaut</h3><div class="box rows">${zeilen || '<div class="empty">In den Sektoren, die du kennst, gibt es das nicht.</div>'}</div>
    ${alle ? '<p class="small muted" style="margin:6px 0 0">Weitere Felder liegen in Sektoren, die du noch nicht kennst.</p>' : ''}</div>`;
}

/** „In Tharka's Cascade und Rhy's Defiance gibt es das.“ – für Hinweise an der eigenen Station */
export function feldHinweis(state: GameState, ware: string, sec: string): string {
  const da = feldSektoren(state, ware, sec).slice(0, 2).map(name);
  return da.length ? `In diesem Sektor gibt es kein ${WARES[ware].name}, aber in ${aufzaehlung(da)}. Ein Miner mit Schürfrecht holt es von dort, oder du kaufst es.`
    : `In den Sektoren, die du kennst, gibt es kein ${WARES[ware].name}. Kaufe es bei Händlern ein.`;
}
