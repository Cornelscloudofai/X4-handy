// Handelscomputer und Forschung: wie viel eine Station in der Stunde braucht oder herstellt, ob eine Strecke dazu passt und wem auf Dauer
// etwas fehlt. Gerechnet wird in engine/umsatz.ts, freigeschaltet in engine/forschung.ts.
import { NPC_MAP } from '../data/sectors';
import { WARES } from '../data/wares';
import { istEigen, type Fahrt, type Ort } from '../engine/fahrt';
import { FORSCHUNG, computerStufe, erforscht, forschungOffen, lieferungen, naechste } from '../engine/forschung';
import { knows, seenRoom, seenStock } from '../engine/intel';
import type { GameState, Ship } from '../engine/types';
import { luecken, umsatz, urteil, type Bremse, type Luecke } from '../engine/umsatz';
import { esc } from './dom';
import { fmtAmount, fmtCr, fmtDur, fmtInt } from './format';
import { icon } from './icons';
import { der, gross, kurz, vom, zum } from './orte';
import { wareIcon } from './wareIcons';

const act = (a: string, data: Record<string, string | number> = {}): string =>
  `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');

/** Ungefähr wie ein Mensch schätzt (1.500, 2.000, 3.000 …), nach dem Mithören auf zwei Stellen genau */
export function rund(n: number, genau: boolean): number {
  if (n < 1) return 0;
  const z = 10 ** Math.floor(Math.log10(n)), x = n / z;
  if (genau) return z >= 10 ? Math.round(x * 10) * (z / 10) : Math.round(n);
  return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)) * z;
}
const menge = (state: GameState, n: number): string => fmtInt(Math.max(1, Math.round(rund(n, computerStufe(state) > 1))));
const etwa = (state: GameState, n: number): string => `${computerStufe(state) > 1 ? '' : 'etwa '}${menge(state, n)}`;

/** „12.400 da“ oder „nimmt noch 3.200“; ohne Auskunft leer */
export const mengeText = (state: GameState, ort: Ort, ware: string, art: 'kauf' | 'verkauf'): string => {
  if (istEigen(ort)) return '';
  const n = art === 'kauf' ? seenStock(state, ort, ware) : seenRoom(state, ort, ware);
  return n == null ? '' : art === 'kauf' ? `${fmtAmount(Math.floor(n))} da` : `nimmt ${fmtAmount(Math.floor(n))}`;
};

/** Zeile für Stationsblatt und Warenseite: „braucht etwa 800 je Stunde“; leer ohne Computer */
export function umsatzText(state: GameState, key: string, ware: string, art: 'kauf' | 'verkauf'): string {
  if (!computerStufe(state) || istEigen(key) || !knows(state, key)) return '';
  const u = umsatz(state, key, ware);
  if (!u) return '';
  if (art === 'kauf') return u.nachschub < 1 ? 'gerade kommt nichts nach' : NPC_MAP[key] ? `macht ${etwa(state, u.nachschub)} je Stunde` : `${etwa(state, u.nachschub)} je Stunde kommen nach`;
  return u.bedarf < 1 ? 'braucht gerade nichts' : `braucht ${etwa(state, u.bedarf)} je Stunde`;
}

/** Fehlt einer Fabrik noch etwas anderes, hilft diese Ware allein wenig */
const bremsText = (state: GameState, b: Bremse, frei: number): string => b.art === 'fehlt'
  ? `Dort fehlt aber noch etwas anderes zum Arbeiten: ${esc(WARES[b.ware].name)}. Kommt das auch, sind es ${etwa(state, frei)}.`
  : `Dort liegt aber schon viel Fertiges, das niemand abholt: ${esc(WARES[b.ware].name)}. Kommt das weg, sind es ${etwa(state, frei)}.`;

/** Im fertigen Flugplan: Passt, was das Schiff bringt, zu dem, was der Käufer verbraucht? */
export function rechnerHtml(state: GameState, s: Ship, f: Fahrt, pct: number, dazu: boolean): string {
  if (!computerStufe(state)) return '';
  const u = urteil(state, s, f, pct);
  if (!u) return '';
  const kaeufer = f.nach.filter((o) => !istEigen(o)), einer = kaeufer.length === 1, alle = u.bringt + u.schon;
  const wer = einer ? der(state, kaeufer[0], s.sector) : 'alle Käufer zusammen', nimmt = einer ? 'nimmt' : 'nehmen';
  const top = Math.max(alle, u.bedarf) * 1.04, w = (n: number): string => `${((n / top) * 100).toFixed(1)}%`;
  const bring = u.schon >= 1 ? `Mit deinen anderen Schiffen kommen ${etwa(state, alle)} an.` : `${esc(s.name)} bringt ${etwa(state, u.bringt)}.`;
  const noch = u.schiffe - Math.max(1, Math.round(alle / Math.max(1, u.bringt)));
  let titel = 'Das passt gut zusammen', rat = '';
  if (u.art === 'voll') {
    titel = u.schon >= u.bedarf * 0.8 ? 'Da fliegt schon genug hin' : 'Das ist mehr, als gebraucht wird';
    rat = `${u.bis != null && u.bis > 0.05 ? `In etwa ${fmtDur(Math.max(300, u.bis * 3600))} ist das Lager so voll, dass kaum noch Gewinn bleibt.` : 'Schon nach der nächsten Fahrt ist das Lager so voll, dass kaum noch Gewinn bleibt.'} Danach fliegt das Schiff nur noch ab und zu.${dazu ? ' Mit einem weiteren Käufer hat es länger zu tun.' : ''}`;
  } else if (u.art === 'leer') {
    titel = 'Der Verkäufer kommt nicht nach';
    rat = `${esc(gross(der(state, f.von!, s.sector)))} bekommt nur ${etwa(state, u.nachschub ?? 0)} je Stunde nach. Auf Dauer fliegt das Schiff nicht mehr voll.`;
  } else if (u.art === 'mehr') {
    titel = 'Da ist noch Platz';
    if (noch > 0) rat = noch === 1 ? 'Ein zweites Schiff hätte hier auch noch genug zu tun.' : `Hier hätten noch ${fmtInt(Math.min(9, noch))} weitere Schiffe zu tun.`;
  }
  if (u.bremse) rat += ` ${bremsText(state, u.bremse, u.bedarfFrei)}`;
  return `<div class="fp-rechner ${u.art}"><p class="fpr-kopf">${icon('chip', 17)}<b>${titel}</b></p>
    <div class="fpr-balken" aria-hidden="true"><i class="schon" style="width:${w(u.schon)}"></i><i class="neu" style="width:${w(u.bringt)}"></i><u style="left:${w(u.bedarf)}"></u></div>
    <p>${u.bedarf < 1 ? `Zu einem Preis, der sich für dich lohnt, ${nimmt} ${esc(wer)} auf Dauer fast nichts ab.` : `Zu einem Preis, der sich für dich lohnt, ${nimmt} ${esc(wer)} ${etwa(state, u.bedarf)} ${esc(WARES[f.ware].name)} je Stunde ab.`} ${bring}</p>${rat ? `<p>${rat.trim()}</p>` : ''}</div>`;
}

// ---------- Unter „Handel“ ----------

/** Forschung: was gerade läuft und was man als Nächstes bauen lassen kann */
export function forschungTeil(state: GameState): string {
  if (!forschungOffen(state)) return '';
  const l = state.forschung?.laeuft, offen = naechste(state), n = lieferungen(state);
  if (!l && !offen.length) return '';
  const karte = (id: string): string => {
    const f = FORSCHUNG.find((x) => x.id === id)!, an = l?.id === id, rest = an ? Math.max(0, l.bis - state.time) : 0;
    const fehlt = n < f.lieferungen ? `Im Heft stehen ${fmtInt(n)} von ${fmtInt(f.lieferungen)} Lieferungen` : state.credits < f.kosten ? `Kostet ${fmtCr(f.kosten)}, so viel hast du noch nicht` : '';
    return `<div class="fo ${an ? 'an' : ''}" data-key="fo-${id}"><div class="fo-kopf">${icon('chip', 26)}<b>${esc(f.name)}</b></div>
      <p>${esc(f.text)}</p><p class="fo-bringt">${esc(f.bringt)}</p>
      ${an ? `<div class="fo-lauf"><i style="width:${(100 * (1 - rest / f.dauer)).toFixed(1)}%"></i></div><small>Fertig in ${fmtDur(rest)}</small>`
      : `<button class="btn ${fehlt || l ? 'disabled' : 'primary'} block" ${act('forsche', { id })}>${fehlt || `Bauen lassen: ${fmtCr(f.kosten)}, dauert ${fmtDur(f.dauer)}`}</button>`}</div>`;
  };
  return `<div class="section" id="forschung"><h3>Forschung</h3>${l ? karte(l.id) : offen.map((f) => karte(f.id)).join('')}</div>`;
}

let merk: { key: string; t: number; l: Luecke[] } | null = null;
/** Wem fehlt auf Dauer etwas? Erst nach dem Mithören am Dockfunk */
export function luckenTeil(state: GameState, s: Ship | undefined): string {
  if (!s || !erforscht(state, 'funk')) return '';
  const key = `${state.seed}:${s.id}:${s.sector}`, jetzt = performance.now();
  if (!merk || merk.key !== key || jetzt - merk.t > 4000) merk = { key, t: jetzt, l: luecken(state, s, 6) };
  const zeilen = merk.l.map((x) => `<button class="gl-zeile" data-key="l-${x.nach}-${x.ware}" ${act('fp-auf', { id: s.id, ware: x.ware, von: x.von, nach: x.nach, oft: 1 })}>
      <i style="color:${WARES[x.ware].color}">${wareIcon(x.ware, 28)}</i>
      <span><b>${esc(WARES[x.ware].name)}</b><small>${esc(vom(state, x.von, s.sector))} ${esc(zum(state, x.nach, s.sector))}. Es fehlen ${menge(state, x.offen)} je Stunde${x.schiffe > 1 ? `, genug für ${fmtInt(Math.min(9, x.schiffe))} Schiffe` : ''}${x.bremse?.art === 'fehlt' ? `. Dort fehlt außerdem: ${esc(WARES[x.bremse.ware].name)}` : ''}</small></span>
      <em>${fmtCr(x.jeStunde)}<small>je Stunde</small></em></button>`).join('');
  return `<div class="section"><h3>Wem auf Dauer etwas fehlt</h3>${zeilen ? `<div class="gl-liste">${zeilen}</div><p class="small muted" style="margin:8px 0 0">Gerechnet mit dem, was dort wirklich verbraucht wird und was deine Schiffe schon bringen. Diese Strecken lohnen sich auch noch, wenn die Preise von heute vorbei sind.</p>` : '<div class="box empty">Gerade ist überall genug da.</div>'}</div>`;
}

/** Woher eine Ware kommt: jede bekannte Fabrik mit dem, was ihr gerade fehlt */
export const herstellerVon = (state: GameState, ware: string): string[] =>
  Object.keys(state.npcEco ?? {}).filter((k) => state.npcEco![k].prod[ware] && NPC_MAP[k] && knows(state, k)).sort((a, b) => (state.npcEco![b].made?.[ware] ?? 0) - (state.npcEco![a].made?.[ware] ?? 0));
export const herstellerName = (state: GameState, key: string): string => kurz(state, key, '');
