// Anzeigen rund um Sonderaufträge: Was tut das Schiff gerade außer der Reihe, was macht es danach, wer kümmert sich um einen Lieferauftrag,
// welches Schiff kann eine Station besuchen und wo lässt sich ein beschädigtes Schiff reparieren.
import { SECTOR_MAP, marketInfo } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { WARES } from '../data/wares';
import { hullOf } from '../engine/battle';
import { combatOrderText } from '../engine/combat';
import { besuchKandidaten, helfer, sonder, unterwegsZu, type Kandidat, type Sonder } from '../engine/einsatz';
import { knows } from '../engine/intel';
import { stationById } from '../engine/logistics';
import { reparaturOrte, teileFuer } from '../engine/reparatur';
import type { Contract, GameState, Ship } from '../engine/types';
import { classSpriteUrl } from '../render/shipArt';
import { esc } from './dom';
import { planSatz } from './flugplan';
import { fmtCr, fmtDur, fmtInt } from './format';
import { icon } from './icons';

const act = (a: string, d: Record<string, string | number> = {}): string => `data-act="${a}"` + Object.entries(d).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
const bild = (s: Ship): string => { const u = classSpriteUrl(s.cls); return u ? `<img src="${u}" alt="" loading="lazy" decoding="async">` : `<span class="ez-ic">${icon(SHIP_MAP[s.cls].role === 'fighter' ? 'fighter' : 'trader', 22)}</span>`; };
const klein = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1);
const proz = (s: Ship): number => Math.round(hullOf(s) * 100);

// ---------- Sonderauftrag ----------

const SCHILD: Partial<Record<Sonder['art'], string>> = { reparatur: 'Reparatur', selbst: 'Du fliegst' };
export const sonderSchild = (o: Sonder): string => `<span class="so-schild ${o.art}">${SCHILD[o.art] ?? 'Sonderauftrag'}</span>`;
export const sonderZeit = (o: Sonder): string => (o.rest == null ? '' : o.rest < 60 ? (o.was === 'fertig' ? 'Gleich fertig' : 'Gleich da') : `${o.was === 'fertig' ? 'Fertig' : 'Ankunft'} in ${fmtDur(o.rest)}`);

/** Was das Schiff nach dem Sonderauftrag tut */
export function danach(state: GameState, s: Ship, o: Sonder): string {
  if (o.art === 'selbst') return 'Lässt du den Stick los, macht es mit seiner Arbeit weiter.';
  if (SHIP_MAP[s.cls].role === 'fighter') return o.art === 'angriff' ? 'Danach hält es dort die Position.' : o.art === 'landen' ? 'Danach gehört es zur Staffel des Trägers.' : s.combat && s.combat.kind !== 'move' ? `Danach wieder: ${combatOrderText(state, s.combat)}.` : 'Danach wartet es dort auf deinen Befehl.';
  if (s.anflug && s.job) return 'Danach fliegt es seine unterbrochene Fahrt zu Ende.';
  if (s.orders?.length) return `Danach ${s.orders.length === 1 ? 'fliegt es noch eine Fahrt, die du' : `fliegt es noch ${s.orders.length} Fahrten, die du`} ihm aufgetragen hast.`;
  if (s.mode === 'route' && s.route) return `Danach wieder: ${klein(planSatz(state, s) ?? 'fliegt es seine Strecke.')}`;
  const h = stationById(state, s.home);
  if (h) return `Danach arbeitet es wieder für ${h.name}.`;
  return s.sectorOrder ? `Danach wieder: ${klein(planSatz(state, s) ?? 'arbeitet es im Sektor.')}` : 'Danach wartet es auf dich.';
}

/** Kasten auf dem Schiffsblatt */
export function sonderKasten(state: GameState, s: Ship): string {
  const o = sonder(state, s);
  if (!o) return '';
  return `<div class="section so-kasten ${o.art}">${sonderSchild(o)}<p class="so-text">${esc(o.text)}.${o.rest == null ? '' : ` <b>${sonderZeit(o)}.</b>`}</p>
    <p class="small muted">${esc(danach(state, s, o))}</p>
    ${o.auftrag != null || o.abbruch ? `<div class="card-actions">${o.auftrag != null ? `<button class="btn small" ${act('nav', { tab: 'missions' })}>Auftrag ansehen</button>` : ''}${o.abbruch ? `<button class="btn small" ${act('sonder-ab', { id: s.id })}>Abbrechen</button>` : ''}</div>` : ''}</div>`;
}

// ---------- Reparatur ----------

/** Zeigt sich, sobald die Hülle etwas abbekommen hat und noch keine Reparatur läuft */
export const reparaturKnopf = (state: GameState, s: Ship, cls = 'btn small'): string => (hullOf(s) < 0.995 && !s.disabled && sonder(state, s)?.art !== 'reparatur' ? `<button class="${cls}" ${act('reparatur-modal', { id: s.id })}>${icon('wrench', 16)}Reparieren</button>` : '');

/** Hüllenzustand auf dem Schiffsblatt, nur bei Schäden */
export function schadenKasten(state: GameState, s: Ship): string {
  if (hullOf(s) >= 0.995 || s.disabled || sonder(state, s)?.art === 'reparatur') return '';
  const p = proz(s);
  return `<div class="section schaden ${p < 25 ? 'schwer' : ''}"><div class="sd-kopf"><b>Hülle ${p} %</b><span class="sd-balken"><i style="width:${p}%"></i></span></div>
    <p class="small muted">${s.home && SHIP_MAP[s.cls].role === 'fighter' ? 'Unter 25 % fliegt es von selbst zur Heimatstation und lässt sich dort reparieren. Du kannst es auch jetzt schon losschicken.' : 'Von selbst wird das nicht besser. Schick das Schiff in eine Werft oder zu einer deiner Stationen.'}</p>
    ${reparaturKnopf(state, s, 'btn primary block')}</div>`;
}

export function reparaturModal(state: GameState, s: Ship): { titel: string; body: string } {
  const orte = reparaturOrte(state, s), n = teileFuer(s);
  const rows = orte.map((o) => `<button class="ez-zeile ort ${o.nein ? 'aus' : ''}" data-key="${esc(o.id)}" ${o.nein ? 'disabled' : act('reparieren', { id: s.id, ort: o.id })}>
      <span class="ez-ic">${icon(o.eigen ? 'station' : 'wrench', 24)}</span>
      <span><b>${esc(o.name)}</b><small>${o.nein ? `<span class="warn-text">${esc(o.nein)}.</span>${o.eigen || o.da >= 1 ? '' : ' Bring welche hin, dann geht es.'}` : `${esc(SECTOR_MAP[o.sector].name)} · Flug ${fmtDur(o.weg)}, Arbeit ${fmtDur(o.dauer)}${o.bis < 0.995 ? ` · Teile nur für ${Math.round(o.bis * 100)} % Hülle` : ''}`}</small></span>
      <em>${o.eigen ? 'kostenlos' : o.nein && o.da < 1 ? '' : fmtCr(o.kosten)}</em></button>`).join('');
  return {
    titel: `${s.name} reparieren`,
    body: `<div class="sd-kopf">${bild(s)}<div><b>Hülle ${proz(s)} %</b><span class="sd-balken"><i style="width:${proz(s)}%"></i></span></div></div>
      <p class="small muted">Dafür braucht es ${n === 1 ? 'ein Hüllenteil' : `${fmtInt(n)} Hüllenteile`}. An deinen eigenen Stationen kommen sie aus dem Lager, eine Werft nimmt Geld dafür. Das Schiff fliegt hin und macht danach von selbst mit seiner Arbeit weiter.</p>
      ${rows ? `<div class="ez-liste">${rows}</div>` : '<div class="box empty">Du kennst noch keine Werft. Erkunde die Nachbarsektoren.</div>'}`,
  };
}

// ---------- Schiff zu einer Station schicken ----------

/** Was das Schiff gerade tut, für die Auswahl */
function tut(state: GameState, k: Kandidat): string {
  const s = k.ship, o = sonder(state, s);
  if (o) return `${o.text}. ${k.sofort ? 'Das würde es unterbrechen.' : 'Fliegt erst danach hin.'}`;
  if (SHIP_MAP[s.cls].role === 'fighter') return !s.combat || s.combat.kind === 'move' ? 'Hat gerade nichts zu tun.' : `${combatOrderText(state, s.combat)}. Kehrt danach dorthin zurück.`;
  if (k.frei) return 'Hat gerade nichts zu tun.';
  const h = stationById(state, s.home);
  return `${s.mode !== 'route' && h ? `Arbeitet für ${h.name}.` : planSatz(state, s) ?? 'Ist unterwegs.'} ${k.sofort ? 'Das würde es unterbrechen.' : 'Fliegt erst nach der laufenden Fahrt hin.'}`;
}

/** Satz „X ist schon auf dem Weg“, sonst leer */
export function schonUnterwegs(state: GameState, key: string): string {
  const s = unterwegsZu(state, key), o = s && sonder(state, s);
  return s ? `<button class="ez-zeile schon" ${act('open-ship', { id: s.id })}>${bild(s)}<span><b>${esc(s.name)} ist schon auf dem Weg</b><small>${o?.art === 'besuch' && o.rest != null ? `${sonderZeit(o)}.` : 'Es bringt erst noch seine Fahrt zu Ende.'}</small></span>${icon('chev', 20, 'chev')}</button>` : '';
}

export function hinschickenModal(state: GameState, key: string): { titel: string; body: string } {
  const p = marketInfo(key), alle = besuchKandidaten(state, key), schon = unterwegsZu(state, key);
  const zeile = (k: Kandidat): string => `<button class="ez-zeile" data-key="${k.ship.id}" ${act('explore', { k: key, sh: k.ship.id })}>${bild(k.ship)}
      <span><b>${esc(k.ship.name)}</b><small>${hullOf(k.ship) < 0.9 ? `<span class="warn-text">Hülle nur ${proz(k.ship)} %.</span> ` : ''}${esc(tut(state, k))}</small></span><em>${fmtDur(Math.max(60, k.weg))}<small>Flug</small></em></button>`;
  const teil = (titel: string, l: Kandidat[]): string => (l.length ? `<div class="section"><h3>${titel}</h3><div class="ez-liste">${l.map(zeile).join('')}</div></div>` : '');
  const list = alle.filter((k) => k.ship.id !== schon?.id), frei = list.filter((k) => k.frei), rest = list.filter((k) => !k.frei);
  return {
    titel: `Wer fliegt zur Station?`,
    body: `<p class="small muted" style="margin-top:0"><b>${esc(p.name)}</b> in ${esc(SECTOR_MAP[p.sector].name)}. ${knows(state, key) ? 'Das Schiff dockt an und bringt dir frische Preise und Bestände mit.' : 'Das Schiff dockt an und stellt dich dort vor. Danach kennst du Preise und Bestände.'}</p>
      ${schonUnterwegs(state, key)}
      ${teil('Hat gerade Zeit', frei)}${teil(frei.length ? 'Hat gerade zu tun' : 'Alle haben gerade zu tun', rest)}
      ${list.length || schon ? '' : '<div class="box empty">Du hast gerade kein Schiff, das hinfliegen kann.</div>'}`,
  };
}

// ---------- Wer kümmert sich um einen Lieferauftrag? ----------

export interface AuftragStand { html: string; da: boolean; /** Alles, was noch fehlt, ist unterwegs */ gedeckt: boolean }
export function auftragSchiffe(state: GameState, c: Contract): AuftragStand {
  const l = helfer(state, c), offen = Math.max(0, c.amount - c.delivered), unterwegs = l.reduce((n, h) => n + h.n, 0), ware = WARES[c.ware].name;
  if (!l.length) return { da: false, gedeckt: false, html: `<div class="au-wer keiner">${icon('warn', 18)}<span><b>Noch kümmert sich kein Schiff darum</b><small>Schick eins los, sonst läuft die Zeit ab.</small></span></div>` };
  const rows = l.slice(0, 3).map((h) => {
    const was = h.stand === 'bringt' ? `Bringt ${fmtInt(h.n)} ${ware}` : h.stand === 'holt' ? `Holt gerade ${fmtInt(h.n)} ${ware} ab` : `Fliegt nach der laufenden Fahrt mit ${fmtInt(h.n)} ${ware} los`;
    const inhalt = `${h.ship ? bild(h.ship) : `<span class="ez-ic">${icon('trader', 22)}</span>`}<span><b>${esc(h.name)}</b><small>${esc(was)}${h.nebenbei ? ' (auf seiner festen Strecke)' : ''}</small></span>${h.rest != null ? `<em>${h.rest < 60 ? 'gleich' : fmtDur(h.rest)}<small>bis zur Ankunft</small></em>` : ''}`;
    return h.ship ? `<button class="ez-zeile" data-key="h${h.ship.id}${h.stand}" ${act('open-ship', { id: h.ship.id })}>${inhalt}</button>` : `<div class="ez-zeile">${inhalt}</div>`;
  }).join('');
  const fehlt = offen - unterwegs;
  return { da: true, gedeckt: fehlt < 1, html: `<div class="au-wer"><div class="au-kopf">${icon('check', 16)}${l.length > 1 ? `${l.length} Fahrten sind dafür eingeteilt` : 'Darum kümmert sich schon'}</div>${rows}${fehlt >= 1 ? `<p class="small warn-text">Für ${fmtInt(fehlt)} ${esc(ware)} fehlt noch eine Fahrt.</p>` : ''}</div>` };
}
