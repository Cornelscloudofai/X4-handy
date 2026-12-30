// Unterwegs auf der Sektorkarte: Stationsblatt mit Person und Vorhaben, Karten für Streifen, freie Händler und Signale,
// Funkgrüße der Stationen und das Selbstfliegen mit Stick. Die Regeln dazu stehen in engine/kontakte, steuern, signale und vorhaben.
import { begegnung, nachSpiel } from '../data/begegnungen';
import { personAn, grussZeilen, sagt } from '../data/personen';
import { NPC_MAP, SECTOR_MAP, marketInfo, sektorKurz } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { flugzeit } from '../engine/flug';
import { WARES } from '../data/wares';
import { WERFTEN, rumpfName } from '../engine/werften';
import { offen } from '../engine/guide';
import { FOE_NAME, hostileState, type Hostile } from '../engine/hostiles';
import { raidOrt, streifeIn, streifeStark, streifen, streifeText, type Streife } from '../engine/flotten';
import { FIGHT_R, hostileHp } from '../engine/battle';
import { haendlerText } from '../engine/haendler';
import { AB, STUFEN, kontakt, stufe, weiterAnteil, type Gruss } from '../engine/kontakte';
import { NAH, SIGNAL_NAME, amSignal, signaleIn, signalState, type Signal } from '../engine/signale';
import { HAND_TEMPO, dockNah, kannSteuern, steuert } from '../engine/steuern';
import type { GameState, Ship } from '../engine/types';
import { auskunft, vorhaben, type Vorhaben } from '../engine/vorhaben';
import type { Zeile } from '../data/gespraeche';
import { BG_IMAGES, sectorImageId } from '../render/bgImages';
import { kopfBild } from '../render/portraits';
import { classSpriteUrl } from '../render/shipArt';
import { esc, morph } from './dom';
import { schonUnterwegs } from './einsatzTeile';
import { fmtCr, fmtDur, fmtInt } from './format';
import { icon } from './icons';
import { wareIcon } from './wareIcons';

const act = (a: string, d: Record<string, string | number> = {}): string => `data-act="${a}"` + Object.entries(d).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');
const KIND: Record<string, string> = { wharf: 'Werft', defence: 'Wachstation', factory: 'Fabrik', habitat: 'Wohnstation' };
const artVon = (key: string): string => (NPC_MAP[key] ? KIND[NPC_MAP[key].kind] : WERFTEN[key] ? 'Handelsposten und Werft' : 'Handelsposten');
/** Alles hier gibt es nur in neuen Spielen, sobald der geführte Anfang so weit ist */
export const unterwegsAn = (state: GameState): boolean => !!state.start && offen(state, 'mehr');

// ---------- Stationen ----------

const kopf = (key: string): string => kopfBild(personAn(key).name, 'bs-kopf') || `<svg viewBox="0 0 200 200" class="bs-kopf" aria-hidden="true"><path d="M100 22c-25 0-38 24-38 54 0 29 12 49 25 60l-5 18c-32 5-52 22-56 46h148c-4-24-24-41-56-46l-5-18c13-11 25-31 25-60 0-30-13-54-38-54z" fill="${personAn(key).farbe}"/></svg>`;
const ladungen = (state: GameState, key: string): number => { const k = kontakt(state, key)!; return Math.max(1, Math.ceil(AB[k.stufe + 1] - k.pkt)); };
const NAECHSTE = ['', 'Dann schickt dir die Station jeden Tag ihre Bestände, und du siehst die Zahlen immer aktuell.', 'Dann funkt man dich direkt an, wenn etwas fehlt, und zahlt dafür mehr als den Marktpreis.', ''];

/** Schmale Zeile in der Karte einer Station: wer dort arbeitet, wie gut man sich kennt, und der Weg zum Stationsblatt */
export function beziehungZeile(state: GameState, key: string): string {
  if (!unterwegsAn(state)) return '';
  const st = stufe(state, key), p = personAn(key), v = vorhaben(state, key)[0];
  return `<button class="bz" style="--f:${p.farbe}" ${act('besuch', { key })}>${st ? kopf(key) : '<span class="bs-kopf leer">?</span>'}
    <span><b>${st ? esc(p.name) : 'Hier kennt dich noch niemand'}</b><small>${st ? `${STUFEN[st]}${v ? ` · ${esc(v.titel)}` : ''}` : 'Dock an, dann lernst du die Leute kennen'}</small>
    ${st ? `<i class="bz-balken"><s style="width:${Math.round(((st - 1 + weiterAnteil(state, key)) / 2) * 100)}%"></s></i>` : ''}</span>${icon('chev', 20, 'chev')}</button>`;
}

/** Karte einer Station, bei der man noch nie war: womit sie handelt, ohne Mengen */
export function fremdBox(state: GameState, key: string): string {
  const n = NPC_MAP[key], sec = SECTOR_MAP[key], chips = (l: string[]): string => l.filter((w) => WARES[w]).map((w) => `<button class="fr-ware" ${act('open-ware', { id: w })}><i style="color:${WARES[w].color}">${wareIcon(w, 20)}</i>${esc(WARES[w].name)}</button>`).join('');
  const macht = n?.makes ?? [], kauft = n ? n.buys : sec?.demand ?? [];
  return `${macht.length ? `<div class="small muted" style="margin:0 0 6px">Stellt her</div><div class="fr-waren">${chips(macht)}</div>` : ''}
    ${kauft.length ? `<div class="small muted" style="margin:0 0 6px">${n ? 'Kauft an' : 'Sucht oft'}</div><div class="fr-waren">${chips(kauft)}</div>` : ''}
    <p class="small muted" style="margin:8px 0 10px">Handeln kannst du hier sofort. Wie viel davon da ist und was es genau kostet, weißt du, sobald eines deiner Schiffe angedockt hat.</p>
    ${schonUnterwegs(state, key) || `<div class="card-actions one"><button class="btn" ${act('explore-modal', { k: key })}>${icon('trader', 20)}Schiff hinschicken</button></div>`}`;
}

function helling(v: Vorhaben): string {
  const url = v.cls && classSpriteUrl(v.cls), p = v.fertig ?? 0;
  if (!url) return '';
  return `<div class="bs-helling" style="--p:${p.toFixed(3)}"><i class="bs-geruest"></i><img class="plan" src="${url}" alt=""><img class="da" src="${url}" alt="${esc(SHIP_MAP[v.cls!].name)}, ${Math.round(p * 100)} % fertig"><i class="bs-naht"></i><b>${Math.round(p * 100)} %</b></div>`;
}
const teil = (key: string, t: Vorhaben['teile'][number], v: Vorhaben): string => {
  const f = Math.min(1, t.hat / Math.max(1, t.braucht)), fehlt = Math.ceil(t.braucht - t.hat);
  return `<button class="bs-teil ${fehlt > 0 ? 'fehlt' : ''}" ${act('fp-auf', { ware: t.ware, nach: key, einmal: 1 })}><i style="color:${WARES[t.ware].color}">${wareIcon(t.ware, 26)}</i>
    <span><b>${esc(WARES[t.ware].name)}</b><u><s style="width:${Math.round(f * 100)}%"></s></u><small>${fehlt > 0 ? `${v.art === 'streife' ? 'noch Platz für' : 'es fehlen'} ${fmtInt(fehlt)}` : 'genug da'}${t.dein ? ` · ${fmtInt(t.dein)} von dir` : ''}</small></span>${fehlt > 0 ? '<em>Bringen</em>' : ''}</button>`;
};

/** Das große Stationsblatt */
export function besuchModal(state: GameState, key: string): string {
  const o = marketInfo(key), sec = SECTOR_MAP[o.sector], p = personAn(key), st = stufe(state, key), bild = BG_IMAGES.find((b) => b.id === sectorImageId(sec.id))?.url, vs = vorhaben(state, key);
  const zu = `<button class="x" ${act('modal-close')} aria-label="Schließen">${icon('close', 22)}</button>`;
  const beziehung = !st ? `<p class="small muted" style="margin:0">Du warst noch nie hier. Beim ersten Andocken begrüßt dich jemand, und du siehst die genauen Bestände.</p>`
    : `<div class="bs-stufen">${STUFEN.slice(1).map((x, i) => `<span class="${st > i + 1 ? 'da' : st === i + 1 ? 'da jetzt' : ''}">${x}</span>`).join('')}</div>
      <i class="bz-balken gross"><s style="width:${Math.round(((st - 1 + weiterAnteil(state, key)) / 2) * 100)}%"></s></i>
      <p class="small muted" style="margin:6px 0 0">${st < 3 ? `Noch etwa ${ladungen(state, key)} volle ${ladungen(state, key) === 1 ? 'Ladung' : 'Ladungen'} bis „${STUFEN[st + 1]}“. ${NAECHSTE[st]}` : 'Man vertraut dir hier. Wenn etwas fehlt, meldet sich die Station zuerst bei dir.'}</p>`;
  const buch = (state.rumpfbuch ?? []).filter((b) => b.werft === key).slice(-3).reverse();
  return `<div class="modal besuch" role="dialog" aria-modal="true" aria-label="${esc(o.name)}">
    <div class="bs-bild" style="${bild ? `background-image:url(${bild})` : ''}"><canvas class="st-portrait" data-npc="${key}"></canvas>${zu}<div class="bs-name"><small>${artVon(key)} · ${esc(sec.name)}</small><h1>${esc(o.name)}</h1></div></div>
    <div class="sheet-body">
      <div class="bs-person" style="--f:${p.farbe}">${st ? kopf(key) : '<span class="bs-kopf leer">?</span>'}<span><b>${st ? esc(p.name) : 'Noch niemand, den du kennst'}</b><small>${st ? esc(p.rolle) : 'Das ändert sich beim ersten Besuch'}</small></span>
        ${st ? `<button class="btn small primary" ${act('besuch-rede', { key })}>Anfunken</button>` : schonUnterwegs(state, key) ? '' : `<button class="btn small primary" ${act('explore-modal', { k: key })}>Schiff hinschicken</button>`}</div>${st ? '' : schonUnterwegs(state, key)}
      <div class="bs-bez">${beziehung}</div>
      ${st || !vs.length ? '' : '<p class="small muted" style="margin:14px 0 0">Was hier gerade läuft, erfährst du ebenfalls beim ersten Besuch.</p>'}
      ${st ? vs.map((v) => `<section class="bs-vor"><h3>${esc(v.titel)}</h3>${v.art === 'schiff' ? helling(v) : v.fertig != null ? `<i class="bz-balken gross ${v.fertig < 0.5 ? 'knapp' : ''}"><s style="width:${Math.round(v.fertig * 100)}%"></s></i>` : ''}<p>${esc(v.satz)}</p>
        ${v.dein && v.dein >= 0.01 ? `<p class="small pos" style="margin:0 0 8px">${Math.round(v.dein * 100)} % der Teile stammen von dir.${v.dein < 0.25 ? ' Ab 25 % steht dein Name am Schott.' : ' Dein Name steht am Schott.'}</p>` : ''}
        ${v.teile.length ? `<div class="bs-teile">${v.teile.map((t) => teil(key, t, v)).join('')}</div>` : ''}</section>`).join('') : ''}
      ${buch.length ? `<section class="bs-vor"><h3>Schiffe mit deinem Namen</h3>${buch.map((b) => `<p class="small" style="margin:0 0 6px"><b>Rumpf ${b.nr}</b>, ${esc(SHIP_MAP[b.cls].name)}. ${b.verloren ? `Verloren gegangen ${b.fuer ? `in ${esc(sektorKurz(b.fuer))}` : ''}.` : b.fuer ? `Fliegt Streife in ${esc(sektorKurz(b.fuer))}.` : 'Ist im Handel unterwegs.'}</p>`).join('')}</section>` : ''}
    </div></div>`;
}

/** Anfunken: Man kennt sich und kann fragen, was los ist */
export function anfunken(state: GameState, key: string): Zeile[] {
  const st = stufe(state, key), v = vorhaben(state, key)[0], p = personAn(key);
  const gruss = st === 3 ? 'Ach, ihr seid das! Schön, was gibt es denn?' : st === 2 ? 'Hallo, ihr wieder. Was kann ich für euch tun?' : `${p.name} hier. Ja, bitte?`;
  return [sagt(key, gruss, [
    { text: 'Was braucht ihr gerade?', dann: [sagt(key, auskunft(state, key))] },
    ...(v ? [{ text: 'Woran arbeitet ihr?', dann: [sagt(key, v.gesagt)] }] : []),
    { text: 'Ich wollte nur mal hören, wie es geht.', dann: [sagt(key, st === 3 ? p.gruss[p.gruss.length - 1] : 'Das ist nett. Es geht schon, man hat halt zu tun.')] },
  ])];
}

// ---------- Streifen, Händler, Überfälle ----------

export interface Karte { icon: string; titel: string; sub: string; body: string }
const zustand = (hp: number): string => (hp > 0.85 ? '' : hp > 0.5 ? 'beschädigt' : 'schwer beschädigt');

export function streifeKarte(state: GameState, id: number): Karte | null {
  const s = streifen(state).find((x) => x.id === id);
  if (!s) return null;
  const heim = sektorKurz(s.fuer), { da, soll, unterwegs } = streifeText(state, s.fuer), h = s.ziel ? hostileState(state).list.find((x) => x.id === s.ziel) : undefined;
  const reihe = s.ships.map((x) => `<span class="str-schiff ${x.dein ? 'dein' : ''}"><img src="${classSpriteUrl(x.cls) ?? ''}" alt=""><b>${esc(x.name)}</b><small>${zustand(x.hp) || esc(SHIP_MAP[x.cls].name)}</small><i><s style="width:${Math.round(x.hp * 100)}%"></s></i></span>`).join('');
  const fehl = soll - da - unterwegs, werft = Object.entries(WERFTEN).find(([, w]) => w.fuer.includes(s.fuer))?.[0];
  return {
    icon: 'fleet', titel: s.neu ? `Neues Schiff für ${heim}` : `Streife ${heim}`, sub: s.neu ? 'Frisch aus der Werft, auf dem Weg zur Streife' : h?.streife ? `Im Gefecht mit ${FOE_NAME[h.foe]}` : h ? `Verfolgt ${FOE_NAME[h.foe]}` : `Fliegt Streife · ${da} von ${soll} Schiffen`,
    body: `<div class="str-reihe">${reihe}</div>
      ${s.ships.some((x) => x.dein) ? '<p class="small pos" style="margin:0 0 8px">Die markierten Schiffe wurden auch aus deinen Teilen gebaut.</p>' : ''}
      <p class="small muted" style="margin:0 0 10px">${s.neu ? 'Es reiht sich ein, sobald es dort ankommt.' : fehl > 0 ? `Es ${fehl === 1 ? 'fehlt ein Schiff' : `fehlen ${fehl} Schiffe`}. Die Werften bauen nach, sobald sie genug Teile haben.` : 'Die Streife ist vollzählig. Sie hält Piraten und Xenon von den Lagern fern und verliert dabei immer wieder Schiffe.'}</p>
      <div class="card-actions">${h ? `<button class="btn" ${act('focus', { kind: 'hostile', id: h.id })}>${icon('target', 20)}Gegner zeigen</button>` : ''}${werft ? `<button class="btn ${h ? '' : 'primary'}" ${act('besuch', { key: werft })}>${icon('wrench', 20)}Zur Werft</button>` : ''}</div>`,
  };
}

export function haendlerKarte(state: GameState, id: number): Karte | null {
  const h = state.haendler?.find((x) => x.id === id);
  if (!h) return null;
  const t = haendlerText(h);
  return {
    icon: 'trader', titel: h.name, sub: `Freier Händler · ${esc(SHIP_MAP[h.cls].name)}`,
    body: `<p class="small" style="margin:0 0 8px">${esc(t.charAt(0).toUpperCase() + t.slice(1))}.</p>
      <p class="small muted" style="margin:0">Freie Händler suchen dieselben Preisunterschiede wie du. Wo viele von ihnen fliegen, wird der Gewinn kleiner. Wo gerade keiner hinkommt, bleibt mehr für dich.</p>`,
  };
}

/** Rotte, die es auf ein Lager abgesehen hat */
export function raidSatz(state: GameState, h: Hostile): { sub: string; info: string } | null {
  if (!h.raid) return null;
  const o = raidOrt(h).name, s = streifeIn(state, h.sector), stark = s?.ships.length ? Math.round(streifeStark(s)) : 0;
  const sub = h.phase === 'leave' ? 'zieht ab' : h.raid.phase === 'pluendern' ? `räumt das Lager aus: ${o}` : h.streife ? 'im Gefecht mit der Streife' : `will zum Lager von ${o}`;
  const info = h.phase === 'leave' ? 'Sie sind auf dem Rückweg.'
    : `${stark ? `Die Streife hat gerade Kampfwert ${stark}, die Rotte ${Math.round(hostileHp(h))}.` : 'Hier ist gerade keine Streife, die sie aufhalten könnte.'} Kommen sie durch, fehlen danach überall im Sektor Waren. Hilfst du mit, zahlt ${esc(marketInfo(SECTOR_MAP[h.sector].npcStations.find((n) => n.kind === 'defence')?.id ?? h.sector).name)} Kopfgeld und vergisst es dir nicht.`;
  return { sub, info };
}

// ---------- Signale ----------

const weg = (s: Ship, q: { sector: string; x: number; z: number }): number => flugzeit(SHIP_MAP[s.cls], s.sector === q.sector ? Math.hypot(s.x - q.x, s.z - q.z) : 400);

export function signalKarte(state: GameState, id: number): Karte | null {
  const q = state.signale?.list.find((x) => x.id === id);
  if (!q) return null;
  const da = amSignal(state, q), hin = state.ships.find((s) => s.anflug?.signal === q.id), titel = q.erkannt ? SIGNAL_NAME[q.art] : 'Unbekanntes Signal';
  const frei = state.ships.filter((s) => kannSteuern(s) && s.sector === q.sector && s.id !== hin?.id && !s.gast).sort((a, b) => weg(a, q) - weg(b, q)).slice(0, 3);
  const body = da ? `<p class="small" style="margin:0 0 10px">${esc(da.name)} liegt längsseits.</p><div class="card-actions one"><button class="btn primary" ${act('signal-funk', { id: q.id })}>${icon('news', 20)}Nachsehen</button></div>`
    : hin ? `<p class="small" style="margin:0">${esc(hin.name)} ist unterwegs und braucht noch etwa ${fmtDur(weg(hin, q))}. Du bekommst Bescheid, sobald es da ist.</p>`
    : `<p class="small" style="margin:0 0 10px">Von hier aus sieht man nur einen Punkt auf der Ortung. Schick jemanden hin oder flieg selbst.</p>
      <div class="sg-wahl">${frei.map((s) => `<div class="sg-schiff"><img src="${classSpriteUrl(s.cls) ?? ''}" alt=""><span><b>${esc(s.name)}</b><small>${fmtDur(weg(s, q))}${s.job ? ' · unterbricht seine Fahrt' : ' · ist frei'}</small></span>
        <button class="btn small" ${act('signal-hin', { id: q.id, ship: s.id })}>Schicken</button><button class="btn small primary" ${act('steuern', { id: s.id })}>Selbst fliegen</button></div>`).join('') || '<p class="small muted" style="margin:0">Hier ist gerade keines deiner Schiffe.</p>'}</div>`;
  return { icon: 'target', titel, sub: `Verschwindet in ${fmtDur(Math.max(0, q.bis - state.time))}`, body };
}

/** Gespräch am Signal; `null`, wenn kein Schiff da ist */
export function signalGespraech(state: GameState, id: number): Zeile[] | null {
  const q = state.signale?.list.find((x) => x.id === id), s = q && amSignal(state, q);
  return q && s ? begegnung(state, q, s) : null;
}
export { nachSpiel, signalState };

// ---------- Grüße ----------

/** Was aus der Warteschlange der Stationen als Nächstes gesagt wird */
export function grussText(state: GameState, g: Gruss, annehmen: (id: number) => void): Zeile[] {
  if (g.art === 'neu') return grussZeilen(g.key);
  const p = personAn(g.key);
  if (g.art === 'stamm') return [sagt(g.key, p.stamm)];
  if (g.art === 'freund') return [sagt(g.key, p.freund)];
  const c = state.contracts.find((x) => x.id === g.auftrag && x.status === 'offer');
  if (!c) return [];
  return [
    sagt(g.key, `Ich bin es, ${p.name}. Habt ihr kurz Zeit? Uns gehen gerade die Vorräte aus, wir bräuchten ${fmtInt(c.amount)} ${WARES[c.ware].name}, und zwar möglichst bald.`),
    sagt(g.key, `Ich zahle ${fmtCr(c.reward)}. Das ist mehr als am Markt, aber ihr seid mir auch lieber als irgendwer.`, [
      { text: 'Machen wir.', dann: [sagt(g.key, 'Danke, da fällt mir wirklich ein Stein vom Herzen. Ich halte euch einen Platz am Dock frei.')], tat: () => annehmen(c.id) },
      { text: 'Diesmal geht es leider nicht.', dann: [sagt(g.key, 'Schade, aber das verstehe ich. Falls ihr es euch anders überlegt, es steht bei den Aufträgen.')] },
    ]),
  ];
}

// ---------- Selbst fliegen ----------

interface Ctx { state: () => GameState; refresh: () => void; frei: () => boolean }
let c: Ctx, host: HTMLElement, knauf: HTMLElement | null = null, finger: number | null = null, mitte = { x: 0, y: 0 };
const R = 62;

export function initSteuern(ctx: Ctx, app: HTMLElement): void {
  c = ctx;
  host = document.createElement('div');
  host.id = 'steuer';
  host.hidden = true;
  app.append(host);
  host.addEventListener('pointerdown', (e) => {
    const f = (e.target as HTMLElement).closest<HTMLElement>('.sf-stick');
    if (!f || finger != null) return;
    finger = e.pointerId;
    f.setPointerCapture(e.pointerId);
    const r = f.getBoundingClientRect();
    mitte = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    zieh(e);
    e.preventDefault();
  });
  host.addEventListener('pointermove', (e) => { if (e.pointerId === finger) zieh(e); });
  for (const x of ['pointerup', 'pointercancel'] as const) host.addEventListener(x, (e) => { if (e.pointerId === finger) loslassen(); });
}
function zieh(e: PointerEvent): void {
  const h = c.state().steuer, dx = e.clientX - mitte.x, dy = e.clientY - mitte.y, l = Math.hypot(dx, dy), k = Math.min(1, l / R);
  if (!h) return;
  h.dx = l ? (dx / l) * k : 0; h.dz = l ? (dy / l) * k : 0;
}
function loslassen(): void { finger = null; const h = c.state().steuer; if (h) h.dx = h.dz = 0; }

export interface Peilung { name: string; d: number; winkel: number; eilig?: number }
/** Wohin der Pfeil zeigt: Fahrgast an Bord, sonst das nächste Signal */
export function peilung(state: GameState, s: Ship): Peilung | null {
  const zu = (x: number, z: number): { d: number; winkel: number } => ({ d: Math.hypot(x - s.x, z - s.z), winkel: Math.atan2(z - s.z, x - s.x) });
  if (s.gast) {
    const o = marketInfo(s.gast.key);
    if (o.sector === s.sector) return { name: `${s.gast.name} will zu ${o.name}`, ...zu(o.x, o.z), eilig: s.gast.bis - state.time };
    return { name: `${s.gast.name} will nach ${sektorKurz(o.sector)}`, d: 0, winkel: 0, eilig: s.gast.bis - state.time };
  }
  const q = naechstes(state, s);
  return q ? { name: q.erkannt ? SIGNAL_NAME[q.art] : 'Unbekanntes Signal', ...zu(q.x, q.z) } : null;
}
const naechstes = (state: GameState, s: Ship): Signal | undefined => signaleIn(state, s.sector).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0];

/** Bei jedem Zeichnen der Oberfläche */
export function zeichneSteuern(): void {
  const state = c.state(), s = steuert(state), an = !!s && c.frei();
  document.body.classList.toggle('steuer-on', !!s);
  if (!s || !an) { if (state.steuer) state.steuer.dx = state.steuer.dz = 0; finger = null; host.hidden = true; if (!s) { morph(host, ''); knauf = null; } return; }
  const q = naechstes(state, s), nah = q && Math.hypot(q.x - s.x, q.z - s.z) < NAH ? q : undefined, dock = dockNah(s), fight = SHIP_MAP[s.cls].combat && hostileState(state).list.find((h) => h.fighting && h.sector === s.sector && Math.hypot(h.x - s.x, h.z - s.z) < FIGHT_R);
  const p = peilung(state, s);
  const tun = nah ? `<button class="sf-tun an" ${act('signal-funk', { id: nah.id })}>${esc(SIGNAL_NAME[nah.art])}<small>Nachsehen</small></button>`
    : fight ? `<button class="sf-tun an" ${act('battle-play', { id: fight.id })}>${esc(FOE_NAME[fight.foe])}<small>Gefecht selbst fliegen</small></button>`
    : dock ? `<button class="sf-tun an" ${act('steuer-dock', { key: dock })}>${esc(marketInfo(dock).name)}<small>${s.gast?.key === dock ? `${esc(s.gast.name)} absetzen` : 'Andocken'}</small></button>` : '';
  morph(host, `<div class="sf-peil">${p ? `<i class="sf-pfeil" style="${p.d ? '' : 'visibility:hidden'}"></i><span><b>${esc(p.name)}</b><small class="sf-weit"></small></span>` : `<span><b>Du fliegst ${esc(s.name)}</b><small>Kein Signal in der Nähe. Ein Stück weiter draußen findest du eher etwas.</small></span>`}</div>
    <div class="sf-unten"><div class="sf-stick" role="application" aria-label="Steuerknüppel"><i class="sf-ring"></i><i class="sf-knauf"></i></div>
    <div class="sf-rechts">${tun}<button class="sf-los" ${act('steuer-los')}>Autopilot<small>macht weiter</small></button></div></div>`);
  host.hidden = false;
  knauf = host.querySelector('.sf-knauf');
  bildSteuern();
}
/** In jedem Bild: Knauf, Pfeil und Entfernung */
export function bildSteuern(): void {
  const state = c?.state(), s = state && steuert(state), h = state?.steuer;
  if (!s || !h || host.hidden) return;
  if (knauf) knauf.style.transform = `translate(${(h.dx * R).toFixed(1)}px, ${(h.dz * R).toFixed(1)}px)`;
  const p = peilung(state, s), pf = host.querySelector<HTMLElement>('.sf-pfeil'), w = host.querySelector<HTMLElement>('.sf-weit');
  if (pf && p) pf.style.transform = `rotate(${p.winkel.toFixed(3)}rad)`;
  if (w && p) { const t = `${p.d ? `${Math.round(p.d)} km` : 'durch das Sprungtor'}${p.eilig != null ? ` · noch ${fmtDur(Math.max(0, p.eilig))}` : ` · etwa ${fmtDur(p.d / (SHIP_MAP[s.cls].speed * HAND_TEMPO))}`}`; if (w.textContent !== t) w.textContent = t; }
}
export { rumpfName };
export type { Streife };
