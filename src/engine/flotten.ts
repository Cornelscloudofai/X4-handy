// Streifen der Familien und ihre Gefechte (neue Spiele). Jeder Sektor hat eine Streife aus echten Schiffen, gebaut in den Werften.
// Piraten und Xenon kommen durch die Lücken im Rand und wollen an die Lager. Die Streife stellt sie, verliert dabei Schiffe und
// verbraucht Munition aus der Wachstation. Was fehlt, muss die nächste Werft nachbauen – so läuft der ganze Warenfluss an.
import { NPC_MAP, SECTORS, SECTOR_MAP, SECTOR_RADIUS, gatesOf, insideHex, sektorKurz } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { WARES } from '../data/wares';
import { FIGHT_R, FOE_SCRAP, KILL_BOUNTY, addWreck, aliveOf, fightersAt } from './battle';
import { book } from './ledger';
import { FOE_NAME, hostileState, type Hostile } from './hostiles';
import { nochRuhe } from './incidents';
import { moveAlong, planPath } from './logistics';
import { kapsel } from './signale';
import type { GameState } from './types';
import { emit, hashStr, log } from './util';
import { stationsPlus } from './kontakte';
import { schrottFuhre } from './npcEconomy';

/** Rohschrott, der nach einem Gefecht je zerstörtem Schiff beim Schmelzofen in Tkr landet */
const SCHROTT_JE_SCHIFF = 25;

export interface StreifenSchiff { cls: string; name: string; hp: number; /** aus deinen Teilen gebaut */ dein?: boolean }
export interface Streife {
  id: number;
  /** Heimatsektor; ein einzelnes neues Schiff ist auf dem Weg dorthin, bis es sich einreiht */
  fuer: string;
  neu?: boolean;
  sector: string; x: number; z: number; heading: number;
  path: { sector: string; x: number; z: number; gateTo?: string }[];
  ships: StreifenSchiff[];
  /** Kennung der Rotte, die sie gerade verfolgt */
  ziel?: number;
  warte: number;
}
/** Vorhaben einer Rotte, die es auf ein Lager abgesehen hat (Hostile.raid) */
export interface Raid { key: string; phase: 'anflug' | 'pluendern'; bis: number; /** Der Spieler hat mitgekämpft */ dabei?: boolean }

/** Sollstärke je Sektor: Klasse → Anzahl, wichtigste zuerst */
export const FLOTTE_SOLL: Record<string, Record<string, number>> = {
  zhin: { mamba: 3, asp: 1 }, tkr: { mamba: 3, asp: 1 }, cascade: { mamba: 2, asp: 2 }, ravine: { asp: 3, balaur: 2, dragon: 1 },
  rhy: { asp: 3, chimera: 2, dragon: 1 }, hoa: { mamba: 3, asp: 1 }, zyarth: { chimera: 4, dragon: 2 },
};
/** Zu Spielbeginn ist Zhins Streife nach dem Angriff fast weg, überall sonst fehlt ein bisschen */
const START: Record<string, Record<string, number>> = { zhin: { mamba: 1 }, tkr: { mamba: 2, asp: 1 }, ravine: { asp: 2, balaur: 1, dragon: 1 } };
export const SOLL_REIHE = (sec: string): string[] => Object.keys(FLOTTE_SOLL[sec] ?? {});
/** Mittlerer Abstand zwischen zwei Überfällen (h) */
const ABSTAND: Record<string, number> = { ravine: 3, tkr: 6, cascade: 6.5, hoa: 5.5, rhy: 5, zhin: 6, zyarth: 8 };
/** Gefechte der Streifen dauern Minuten statt Sekunden: Zeit, um dazuzustoßen */
const K_STREIFE = 1 / 300;
const TEMPO_STREIFE = 1.9, TEMPO_ROTTE = 1.15;
/** So lange laden Plünderer um */
const PLUENDERN = 5 * 60;

const kraft = (cls: string): number => SHIP_MAP[cls].combat?.power ?? 60;
export const streifeStark = (s: Streife): number => s.ships.reduce((a, x) => a + kraft(x.cls) * x.hp, 0);
export const sollStark = (sec: string): number => Object.entries(FLOTTE_SOLL[sec] ?? {}).reduce((a, [c, n]) => a + kraft(c) * n, 0);
export const streifen = (state: GameState): Streife[] => state.streifen ?? [];
export const streifeIn = (state: GameState, sec: string): Streife | undefined => streifen(state).find((s) => s.fuer === sec && !s.neu);

/** Wie viele Schiffe (einer Klasse) der Streife noch fehlen; unterwegs zählt schon mit */
export function flottePlatz(state: GameState, sec: string, cls?: string): number {
  const da = streifen(state).filter((s) => s.fuer === sec).flatMap((s) => s.ships), soll = FLOTTE_SOLL[sec] ?? {};
  return cls ? (soll[cls] ?? 0) - da.filter((x) => x.cls === cls).length : Object.values(soll).reduce((a, b) => a + b, 0) - da.length;
}

function neue(state: GameState, fuer: string, ships: StreifenSchiff[], ort: { sector: string; x: number; z: number }, neu?: boolean): Streife {
  const s: Streife = { id: state.nextId++, fuer, sector: ort.sector, x: ort.x, z: ort.z, heading: 0, path: [], ships, warte: 0, neu };
  (state.streifen ??= []).push(s);
  return s;
}

/** Ein neues Schiff aus der Werft fliegt zu seiner Streife */
export function stelleEin(state: GameState, sec: string, ship: StreifenSchiff, ort: { sector: string; x: number; z: number }): void {
  neue(state, sec, [ship], ort, true);
}

/** Munition und Ersatzteile in der Wachstation: Mit leeren Lagern kämpft die Streife schlechter (0,6 … 1) */
export function bereitschaft(state: GameState, sec: string): number {
  const wacht = SECTOR_MAP[sec]?.npcStations.find((n) => n.kind === 'defence'), m = state.markets[wacht?.id ?? sec];
  const da = ['missilecomponents', 'weaponscomponents', 'shieldcomponents'].filter((w) => m?.[w]).map((w) => Math.min(1, m[w].stock / (m[w].cap * 0.4)));
  return da.length ? 0.6 + 0.4 * (da.reduce((a, b) => a + b, 0) / da.length) : 0.85;
}

function start(state: GameState): void {
  state.streifen = [];
  for (const sec of Object.keys(FLOTTE_SOLL)) {
    if (!SECTOR_MAP[sec]) continue;
    const ships: StreifenSchiff[] = [];
    let nr = 11 + (hashStr(sec) % 40);
    for (const [cls, n] of Object.entries(START[sec] ?? FLOTTE_SOLL[sec])) for (let i = 0; i < n; i++) ships.push({ cls, name: `${SECTOR_MAP[sec].name.split(/['’ ]/).pop()} ${nr++}`, hp: 1 });
    const o = SECTOR_MAP[sec].tradeStation;
    neue(state, sec, ships, { sector: sec, x: o.x + 14, z: o.z + 10 });
  }
}

const zufall = (state: GameState, k: number): number => { const x = Math.sin((state.nextId + k) * 12.9898 + (state.seed % 997) * 78.233) * 43758.5453; return x - Math.floor(x); };

function runde(state: GameState, s: Streife): void {
  // Reihum zu Toren und Stationen, damit man sie auf der Karte immer irgendwo antrifft
  const sec = SECTOR_MAP[s.fuer], ziele = [...gatesOf(s.fuer).map((g) => ({ x: g.x * 0.8, z: g.z * 0.8 })), ...sec.npcStations, sec.tradeStation];
  const z = ziele[Math.floor(zufall(state, s.id) * ziele.length) % ziele.length];
  s.path = planPath(s, { sector: s.fuer, x: z.x + 8, z: z.z + 8 });
  s.warte = 30 + zufall(state, s.id + 5) * 90;
}

/** Randpunkt, an dem eine Rotte auftaucht */
function rand(a: number): { x: number; z: number } {
  let r = SECTOR_RADIUS;
  while (r > 10 && !insideHex(Math.cos(a) * r, Math.sin(a) * r, SECTOR_RADIUS * 0.92)) r -= 4;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
}

/** Eine Rotte kommt, um ein Lager auszuräumen */
export function starteRaid(state: GameState, sec: string, stark?: number): Hostile {
  const hs = hostileState(state), foe = sec === 'ravine' || (sec === 'tkr' && zufall(state, 3) < 0.5) ? 'xenon' as const : 'pirates' as const;
  const power = stark ?? sollStark(sec) * (0.3 + 0.5 * zufall(state, 7)), n = Math.max(2, Math.min(6, Math.round(power / (foe === 'xenon' ? 90 : 75))));
  const p = rand(zufall(state, 11) * Math.PI * 2), ziele = [sec, ...SECTOR_MAP[sec].npcStations.filter((x) => x.kind !== 'defence').map((x) => x.id)];
  const key = ziele[Math.floor(zufall(state, 13) * ziele.length) % ziele.length];
  const h: Hostile = { id: state.nextId++, foe, sector: sec, x: p.x, z: p.z, heading: Math.atan2(-p.z, -p.x), path: [], n, power: Math.round(power), phase: 'hunt', until: state.time + 3600, replan: 0, raid: { key, phase: 'anflug', bis: 0 } };
  hs.list.push(h);
  return h;
}

export const raidOrt = (h: Hostile): { x: number; z: number; name: string } => { const n = NPC_MAP[h.raid!.key]; if (n) return n; const t = SECTOR_MAP[h.sector].tradeStation; return t; };

/** Interessiert das den Spieler? Nur, wo er selbst Schiffe oder Stationen hat – sonst wird es laut */
const nah = (state: GameState, sec: string): boolean => state.stations.some((s) => s.sector === sec) || state.ships.some((s) => s.sector === sec);

export function stepFlotten(state: GameState, dt: number): void {
  if (!state.start) return;
  if (!state.streifen) start(state);
  const uhr = (state.raidUhr ??= {});
  for (const sec of Object.keys(FLOTTE_SOLL)) {
    if (!SECTOR_MAP[sec]) continue;
    // Im geführten Anfang bleibt es im Heimatsektor ruhig, bis Ereignisse dazukommen
    if (sec === 'zhin' && nochRuhe(state)) { uhr[sec] = 3600; continue; }
    uhr[sec] = (uhr[sec] ?? ABSTAND[sec] * 3600 * (0.3 + 0.9 * zufall(state, hashStr(sec) % 91))) - dt;
    if (uhr[sec] > 0 || hostileState(state).list.some((h) => h.sector === sec && !h.big)) continue;
    uhr[sec] = ABSTAND[sec] * 3600 * (0.6 + 0.8 * zufall(state, 17));
    const h = starteRaid(state, sec), o = raidOrt(h);
    if (nah(state, sec)) log(state, `${sektorKurz(sec)}: ${FOE_NAME[h.foe]} am Rand, Kurs auf ${o.name}. Die Streife ist unterwegs.`, 'warn', false, { kind: 'sector', id: sec });
  }
  for (const h of [...hostileState(state).list]) if (h.raid) stepRaid(state, h, dt); else if (!h.big && h.phase !== 'leave') gefecht(state, h, dt);
  for (const s of [...state.streifen!]) stepStreife(state, s, dt);
}

function stepStreife(state: GameState, s: Streife, dt: number): void {
  if (!s.ships.length) return;
  const haupt = s.neu ? streifeIn(state, s.fuer) : undefined;
  if (s.neu) {
    // Nachzügler: zur Streife fliegen und sich einreihen
    if (!haupt || (haupt.sector === s.sector && Math.hypot(haupt.x - s.x, haupt.z - s.z) < 5) || !haupt.ships.length) {
      if (haupt?.ships.length) { haupt.ships.push(...s.ships); state.streifen = state.streifen!.filter((x) => x !== s); return; }
      if (s.sector === s.fuer) { if (haupt) state.streifen = state.streifen!.filter((x) => x !== haupt); s.neu = undefined; return; }
    }
    s.warte -= dt;
    if (!s.path.length || s.warte <= 0) { const z = haupt?.ships.length ? haupt : { sector: s.fuer, ...SECTOR_MAP[s.fuer].tradeStation }; s.path = planPath(s, { sector: z.sector, x: z.x, z: z.z }); s.warte = 20; }
    moveAlong(s, TEMPO_STREIFE, dt);
    return;
  }
  const ziel = hostileState(state).list.find((h) => h.sector === s.fuer && !h.big && h.phase !== 'leave');
  s.ziel = ziel?.id;
  if (ziel) {
    const d = Math.hypot(ziel.x - s.x, ziel.z - s.z);
    if (d > 3) { s.path = [{ sector: s.fuer, x: ziel.x, z: ziel.z }]; moveAlong(s, TEMPO_STREIFE, dt); }
    return;
  }
  // Ohne Gegner: Schäden flicken (Hüllenteile aus der Wachstation oder vom Handelsposten) und Runden drehen
  const wacht = SECTOR_MAP[s.fuer].npcStations.find((n) => n.kind === 'defence'), lager = state.markets[wacht?.id ?? s.fuer], post = state.markets[s.fuer];
  for (const x of s.ships) if (x.hp < 1) {
    const heil = Math.min(1 - x.hp, dt / 2400), n = heil * (SHIP_MAP[x.cls].materials.hullparts ?? 100) * 0.4, q = lager?.hullparts ?? post?.hullparts;
    if (q && q.stock > n) { q.stock -= n; x.hp += heil; }
  }
  if (!s.path.length) { s.warte -= dt; if (s.warte <= 0) runde(state, s); return; }
  moveAlong(s, TEMPO_STREIFE * 0.45, dt);
}

/** Streife und Rotte in Schussweite: beide verlieren an Kampfwert. true = es wird gekämpft */
function gefecht(state: GameState, h: Hostile, dt: number): boolean {
  const s = streifeIn(state, h.sector), nahe = s && s.ships.length && s.sector === h.sector && Math.hypot(s.x - h.x, s.z - h.z) <= FIGHT_R;
  const eigene = fightersAt(state, h);
  if (eigene.length && h.raid) h.raid.dabei = true;
  if (nahe) {
    h.streife = true;
    const p = streifeStark(s) * bereitschaft(state, h.sector), hp = h.hp ?? h.power;
    h.hp = hp - p * K_STREIFE * dt;
    // Der Gegner verteilt sein Feuer; eigene Schiffe des Spielers ziehen einen Teil davon auf sich
    let schaden = hp * K_STREIFE * dt * (eigene.length ? 0.6 : 1);
    munition(state, h.sector, p * dt);
    while (schaden > 0 && s.ships.length) {
      // Die Rotte schießt auf das schwächste Schiff, bis es ausfällt
      const x = s.ships.reduce((a, b) => (b.hp * kraft(b.cls) < a.hp * kraft(a.cls) ? b : a)), k = kraft(x.cls), n = Math.min(schaden, x.hp * k);
      x.hp -= n / k; schaden -= n;
      if (x.hp <= 0.02) verloren(state, s, x, h);
    }
    if (h.hp <= 0) geschlagen(state, h, s);
    return true;
  }
  h.streife = false;
  return false;
}

function stepRaid(state: GameState, h: Hostile, dt: number): void {
  const r = h.raid!, hs = hostileState(state), o = raidOrt(h);
  if (h.phase === 'leave') { if (moveAlong(h, TEMPO_ROTTE * 1.5, dt)) hs.list.splice(hs.list.indexOf(h), 1); return; }
  if (gefecht(state, h, dt) && (!h.fighting || !hs.list.includes(h))) return;
  if (h.hp != null && h.hp <= 0) return;
  if (r.phase === 'pluendern') {
    if (state.time < r.bis) return;
    pluendern(state, h);
    abzug(h);
    return;
  }
  if (h.fighting) return;
  if (Math.hypot(o.x - h.x, o.z - h.z) < 4) { r.phase = 'pluendern'; r.bis = state.time + PLUENDERN; return; }
  if (!h.path.length || (h.replan -= dt) <= 0) { h.path = [{ sector: h.sector, x: o.x + 2, z: o.z + 2 }]; h.replan = 30; }
  moveAlong(h, TEMPO_ROTTE, dt);
}

function abzug(h: Hostile): void {
  const e = rand(Math.atan2(h.z, h.x));
  h.phase = 'leave'; h.path = [{ sector: h.sector, x: e.x, z: e.z }];
}

/** Munition und Ersatzteile gehen im Gefecht aus dem Lager der Wachstation weg */
function munition(state: GameState, sec: string, arbeit: number): void {
  const wacht = SECTOR_MAP[sec].npcStations.find((n) => n.kind === 'defence'), m = state.markets[wacht?.id ?? sec];
  const weg = (w: string, n: number): void => { if (m?.[w]) m[w].stock = Math.max(0, m[w].stock - n); };
  weg('missilecomponents', arbeit / 260); weg('weaponscomponents', arbeit / 9000); weg('shieldcomponents', arbeit / 6000); weg('turretcomponents', arbeit / 12000);
}

function verloren(state: GameState, s: Streife, x: StreifenSchiff, h: Hostile): void {
  s.ships.splice(s.ships.indexOf(x), 1);
  emit({ type: 'boom', sector: s.sector, x: s.x, z: s.z, big: SHIP_MAP[x.cls].size !== 'S' });
  addWreck(state, s.sector, s.x + (zufall(state, 21) - 0.5) * 6, s.z + (zufall(state, 22) - 0.5) * 6, `${SHIP_MAP[x.cls].name} ${x.name}`, (SHIP_MAP[x.cls].materials.hullparts ?? 0) * 0.3);
  schrottFuhre(state, s.sector, SCHROTT_JE_SCHIFF);
  if (state.flottenbuch) state.flottenbuch.verloren++; else state.flottenbuch = { verloren: 1, abgewehrt: 0 };
  kapsel(state, s.sector, s.x, s.z, x.name);
  const e = state.rumpfbuch?.find((b) => `Rumpf ${b.nr}` === x.name && b.fuer === s.fuer && !b.verloren);
  if (e) {
    e.verloren = state.time;
    log(state, `${x.name} ist in ${sektorKurz(s.sector)} verloren gegangen, im Gefecht gegen ${FOE_NAME[h.foe]}. Du hattest ${Math.round(e.anteil * 100)} % der Teile geliefert. Die Besatzung wurde aufgefischt.`, 'bad', true, { kind: 'sector', id: s.sector });
  }
}

/** Rotte vernichtet. War der Spieler dabei, bekommt er Kopfgeld und einen guten Ruf bei der Wache */
function geschlagen(state: GameState, h: Hostile, s?: Streife): void {
  const hs = hostileState(state), i = hs.list.indexOf(h);
  if (i >= 0) hs.list.splice(i, 1);
  emit({ type: 'boom', sector: h.sector, x: h.x, z: h.z, big: true });
  addWreck(state, h.sector, h.x, h.z, `${FOE_NAME[h.foe]} (Wracks)`, FOE_SCRAP * h.n);
  schrottFuhre(state, h.sector, SCHROTT_JE_SCHIFF * h.n);
  (state.flottenbuch ??= { verloren: 0, abgewehrt: 0 }).abgewehrt++;
  if (h.raid?.dabei) danke(state, h);
  else if (nah(state, h.sector)) log(state, `${sektorKurz(h.sector)}: Die Streife hat ${FOE_NAME[h.foe]} abgewehrt${s && s.ships.length < Object.values(FLOTTE_SOLL[h.sector] ?? {}).reduce((a, b) => a + b, 0) ? `. Übrig: ${s.ships.length} Schiffe, die Werft baut nach` : ''}.`, 'info', false, { kind: 'sector', id: h.sector });
}

/** Belohnung für alle, die mitgekämpft haben – auch nach einem selbst geflogenen Gefecht (battle.ts) */
export function danke(state: GameState, h: Hostile): void {
  const lohn = KILL_BOUNTY * h.n * 3, wer = SECTOR_MAP[h.sector].npcStations.find((n) => n.kind === 'defence')?.id ?? h.sector;
  book(state, lohn, 'other', `Kopfgeld: Streife in ${sektorKurz(h.sector)} unterstützt`, { kind: 'sector', id: h.sector });
  stationsPlus(state, wer, 2);
  log(state, `${sektorKurz(h.sector)}: Überfall abgewehrt, und du warst dabei. ${lohn.toLocaleString('de-DE')} Cr Kopfgeld.`, 'good', true, { kind: 'sector', id: h.sector });
}

/** Niemand war da: Die Rotte räumt das Lager aus. Danach fehlt dort wirklich etwas, und die Preise steigen */
function pluendern(state: GameState, h: Hostile): void {
  const m = state.markets[h.raid!.key], o = raidOrt(h);
  if (!m) return;
  const beute = Object.keys(m).filter((w) => WARES[w].storage === 'Container' && m[w].stock > 1).sort((a, b) => m[b].stock * WARES[b].price.avg - m[a].stock * WARES[a].price.avg).slice(0, 4);
  let wert = 0;
  for (const w of beute) { const n = m[w].stock * 0.6; m[w].stock -= n; wert += n * WARES[w].price.avg; }
  if (nah(state, h.sector) && beute.length) log(state, `${o.name} wurde geplündert. Es fehlt vor allem ${beute.slice(0, 2).map((w) => WARES[w].name).join(' und ')}, Wert rund ${Math.round(wert / 1000).toLocaleString('de-DE')}.000 Cr.`, 'warn', false, { kind: 'market', key: h.raid!.key });
}

/** Schiffe der Streife, für Anzeigen: „3 von 4“ */
export function streifeText(state: GameState, sec: string): { da: number; soll: number; unterwegs: number } {
  const soll = Object.values(FLOTTE_SOLL[sec] ?? {}).reduce((a, b) => a + b, 0), s = streifeIn(state, sec);
  return { da: s?.ships.length ?? 0, soll, unterwegs: streifen(state).filter((x) => x.fuer === sec && x.neu).length };
}
export const alleSektoren = (): string[] => SECTORS.map((s) => s.id).filter((id) => FLOTTE_SOLL[id]);
export { aliveOf };
