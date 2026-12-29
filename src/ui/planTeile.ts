// Bausteine rund um den Flugplan für Flotte, Schiffsblatt und Handel: Plan-Karte mit den letzten Fahrten, gute Geschäfte
// und Warenketten (was die Fabriken herstellen und was ihnen gerade fehlt)
import { NPC_MAP, SECTOR_MAP, marketInfo } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { WARES } from '../data/wares';
import { vorprodukte } from '../engine/fahrt';
import { offen } from '../engine/guide';
import { knows, seenPrice } from '../engine/intel';
import { knownSectors } from '../engine/logistics';
import type { GameState, Ship } from '../engine/types';
import { herstellerVon } from './computer';
import { esc } from './dom';
import { fliegtSchon, geschaefteFuer, kannFlugplan, pausenGrund, planSatz, planSchiffe, wartet } from './flugplan';
import { fmtCr, fmtDur, fmtInt } from './format';
import { aufzaehlung, kurz, vom, zum } from './orte';
import { wareIcon } from './wareIcons';

const act = (a: string, data: Record<string, string | number> = {}) =>
  `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');

/** Satz zum Schiff: Plan, sonst „Wartet auf dich“ */
export const shipSatz = (state: GameState, s: Ship): string => pausenGrund(state, s) ?? planSatz(state, s) ?? (kannFlugplan(s) ? 'Wartet auf dich.' : s.status);

/** Die letzten Fahrten als Balken: höher = mehr Gewinn */
export function fahrtenBalken(s: Ship): string {
  const f = s.fahrten ?? [];
  if (!f.length) return '';
  const top = Math.max(1, ...f.map((x) => Math.abs(x)));
  return `<div class="pt-fahrten"><div class="fp-balken" aria-hidden="true">${f.map((g) => `<i class="${g < 0 ? 'minus' : ''}" style="--h:${Math.max(5, Math.round((Math.abs(g) / top) * 100))}%"></i>`).join('')}</div>
    <p>${f.length === 1 ? 'Die letzte Fahrt brachte' : `Die letzten ${f.length} Fahrten, zuletzt`} <b class="${f[f.length - 1] < 0 ? 'neg' : 'pos'}">${fmtCr(f[f.length - 1])}</b>${s.rueckGeld ? `<br>Rückladungen brachten bisher ${fmtCr(s.rueckGeld)}` : ''}</p></div>`;
}

/** Plan-Karte auf dem Schiffsblatt */
export function planKarte(state: GameState, s: Ship): string {
  if (!kannFlugplan(s)) return '';
  const grund = pausenGrund(state, s), plan = planSatz(state, s), warten = wartet(state, s);
  return `<div class="section plan-karte ${warten ? 'wartet' : ''}">
    <p class="pt-satz">${esc(plan ?? 'Wartet auf dich.')}</p>
    ${grund ? `<p class="small">${esc(grund)}</p>` : `<p class="small muted">Gerade: ${esc(s.status)}</p>`}
    ${fahrtenBalken(s)}
    <button class="btn ${warten ? 'primary' : ''} block" ${act('fp-auf', { id: s.id })}>${plan ? 'Flugplan ändern' : 'Flugplan machen'}</button>
    ${!s.home && state.stations.length && offen(state, 'stationen') ? `<button class="btn block" style="margin-top:8px" ${act('home-modal', { id: s.id })}>Für deine Station arbeiten lassen</button>` : ''}</div>`;
}

/** Schmale Zeile auf der Karte, wenn ein Schiff angetippt ist */
export const planKnopf = (s: Ship): string => (kannFlugplan(s) ? `<button class="btn small primary il-plan" ${act('fp-auf', { id: s.id })}>Flugplan</button>` : '');

/** Was gerade am meisten einbringt – für das Schiff, das am ehesten frei ist */
export function geschaefteTeil(state: GameState): string {
  const s = planSchiffe(state, null)[0];
  if (!s) return '';
  const list = geschaefteFuer(state, s).slice(0, 6);
  const rows = list.map((g) => `<button class="gl-zeile" data-key="g-${g.ware}" ${act('fp-auf', { id: s.id, ware: g.ware, von: g.von, nach: g.nach })}>
      <i style="color:${WARES[g.ware].color}">${wareIcon(g.ware, 28)}</i>
      <span><b>${esc(WARES[g.ware].name)}</b><small>${esc(vom(state, g.von, s.sector))} ${esc(zum(state, g.nach, s.sector))}${fliegtSchon(state, s, g.ware) ? '. Fliegt schon ein Schiff' : ''}</small></span>
      <em>${fmtCr(g.r.gewinn)}<small>in ${fmtDur(g.r.sek)}</small></em></button>`).join('');
  return `<div class="section"><h3>Lohnt sich gerade</h3>${rows ? `<div class="gl-liste">${rows}</div><p class="small muted" style="margin:8px 0 0">Gerechnet für ${esc(s.name)} und dein Geld. Je öfter alle dasselbe liefern, desto weniger zahlen die Käufer dafür.</p>` : '<div class="box empty">Gerade ist mit nichts Gewinn zu machen. Schau in ein paar Minuten wieder nach.</div>'}</div>`;
}

interface Kette { key: string; ware: string; steht: string | null }
/** Fabriken in bekannten Sektoren mit ihren Produkten; wer stillsteht, zuerst */
function ketten(state: GameState, sec?: string): Kette[] {
  return knownSectors(state).filter((s) => !sec || s === sec).flatMap((s) => SECTOR_MAP[s].npcStations).filter((n) => state.npcEco?.[n.id] && knows(state, n.id))
    .flatMap((n) => Object.keys(state.npcEco![n.id].prod).filter((w) => WARES[w].inputs.length).map((ware) => {
      const knapp = vorprodukte(state, n.id, ware)[0];
      return { key: n.id, ware, steht: knapp && knapp.hat < knapp.braucht ? knapp.ware : null };
    }))
    .sort((a, b) => Number(!!b.steht) - Number(!!a.steht));
}

/** Eine Fabrik als Kette: Zutaten mit Füllstand → Fabrik → Produkt */
export function ketteHtml(state: GameState, key: string, ware: string): string {
  const teile = vorprodukte(state, key, ware), sec = marketInfo(key).sector, schiff = planSchiffe(state, null)[0];
  const fehlt = teile.filter((t) => t.hat < t.braucht);
  const zutat = (t: (typeof teile)[number]): string => {
    // voller Balken = Vorrat für vier Durchgänge
    const f = Math.min(1, t.hat / (t.braucht * 4)), leer = t.hat < t.braucht;
    const inhalt = `<i style="color:${WARES[t.ware].color}">${wareIcon(t.ware, 24)}</i><span>${esc(WARES[t.ware].name)}</span><u><s style="width:${Math.round(f * 100)}%"></s></u><small>${leer ? `fehlt, zahlt ${fmtInt(seenPrice(state, key, t.ware) ?? 0)} Cr` : `${fmtInt(t.hat)} da`}</small>`;
    return schiff && SHIP_MAP[schiff.cls].storage === WARES[t.ware].storage
      ? `<button class="kt-zutat ${leer ? 'leer' : ''}" data-key="${t.ware}" ${act('fp-auf', { ware: t.ware, nach: key, einmal: 1 })}>${inhalt}</button>`
      : `<div class="kt-zutat ${leer ? 'leer' : ''}" data-key="${t.ware}">${inhalt}</div>`;
  };
  const satz = fehlt.length ? `Steht still: ${aufzaehlung(fehlt.map((t) => esc(WARES[t.ware].name)))} ${fehlt.length > 1 ? 'fehlen' : 'fehlt'}.` : 'Läuft.';
  const nutzer = Object.keys(state.npcEco ?? {}).filter((k) => k !== key && NPC_MAP[k]?.sector === sec && Object.keys(state.npcEco![k].prod).some((w) => WARES[w].inputs.some((i) => i.ware === ware)));
  const kauf = SECTOR_MAP[sec].npcStations.filter((n) => n.id !== key && !state.npcEco?.[n.id] && n.buys.includes(ware)).map((n) => n.id);
  const wohin = [...nutzer, ...kauf].slice(0, 2);
  return `<div class="kt ${fehlt.length ? 'steht' : ''}" data-key="k-${key}-${ware}"><p><b>${esc(kurz(state, key, sec))}</b> <span>${satz}</span></p>
    <div class="kt-reihe">${teile.map(zutat).join('')}</div>
    <div class="kt-pfeil" aria-hidden="true"></div>
    <button class="kt-produkt" ${act('open-ware', { id: ware })}><i style="color:${WARES[ware].color}">${wareIcon(ware, 30)}</i><span><b>${esc(WARES[ware].name)}</b><small>${wohin.length ? `geht weiter ${aufzaehlung(wohin.map((k) => esc(zum(state, k, sec))))}` : 'geht in den Handel'}</small></span></button></div>`;
}

/** Woher kommt diese Ware? Die Fabriken, die sie herstellen, mit dem, was ihnen gerade fehlt: Wer es bringt, sorgt für Nachschub */
export function herkunftTeil(state: GameState, ware: string): string {
  if (!state.start || !offen(state, 'ketten') || !WARES[ware].inputs.length) return '';
  const da = herstellerVon(state, ware).slice(0, 2);
  const steht = da.some((k) => { const t = vorprodukte(state, k, ware); return t.some((x) => x.hat < x.braucht); });
  const text = !da.length ? `Du kennst noch keine Fabrik, die ${WARES[ware].name} herstellt. Schau dich in den Nachbarsektoren um.`
    : steht ? `Alles, was es davon gibt, wird hier gemacht. Bring der Fabrik, was ihr fehlt, dann stellt sie mehr her, und du kaufst billiger ein.` : 'Alles, was es davon gibt, wird hier gemacht. Gerade ist von allem genug da.';
  return `<div class="section"><h3>Hier wird es hergestellt</h3><p class="small" style="margin:0 0 10px;color:var(--text-2)">${esc(text)}</p>${da.map((k) => ketteHtml(state, k, ware)).join('')}</div>`;
}

export function kettenTeil(state: GameState, sec?: string): string {
  if (!offen(state, 'ketten')) return '';
  const list = ketten(state, sec);
  return `<div class="section"><h3>Warenketten</h3><p class="small" style="margin:0 0 10px;color:var(--text-2)">Jede Fabrik macht aus einfachen Waren eine bessere. Fehlt ihr eine Zutat, steht sie still und zahlt dafür besonders gut. Tippe auf die Zutat, um sie hinzubringen.</p>
    ${list.length ? list.map((k) => ketteHtml(state, k.key, k.ware)).join('') : '<div class="box empty">Hier kennst du noch keine Fabrik.</div>'}</div>`;
}
