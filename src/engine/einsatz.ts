// Was ein Schiff gerade außer der Reihe tut (Sonderauftrag) und welche Schiffe sich um einen Lieferauftrag kümmern.
// Nur Auskunft für die Anzeigen, hier ändert sich nichts am Spiel.
import { marketInfo, sektorKurz } from '../data/sectors';
import { SHIP_MAP, amDock } from '../data/ships';
import { WARES } from '../data/wares';
import { hullOf } from './battle';
import { ladeStand, openContractAt } from './fleet';
import { foeName, hostileState } from './hostiles';
import { endpointName, endpointPlace, marketKey, pathLength, travelDistance } from './logistics';
import { dauerFuer, inWerft, repOrtName } from './reparatur';
import type { Contract, GameState, Ship, TradeJob } from './types';

export type SonderArt = 'selbst' | 'reparatur' | 'signal' | 'gast' | 'besuch' | 'auftrag' | 'einzel' | 'vermessen' | 'angriff' | 'landen';
export interface Sonder {
  art: SonderArt;
  /** In einem Satz, ohne Punkt: „Fliegt zu einem Besuch (Zhin-Metallhütte)“ */
  text: string;
  /** Sekunden, bis es dort ist bzw. fertig wird */
  rest?: number;
  /** 'da' = Ankunft, 'fertig' = Ende der Arbeit */
  was?: 'da' | 'fertig';
  /** Lässt sich mit einem Knopf abbrechen */
  abbruch?: boolean;
  auftrag?: number;
}

const tempo = (s: Ship): number => SHIP_MAP[s.cls].speed;
/** Restliche Flugzeit auf dem laufenden Weg (s) */
export const restFlug = (s: Ship): number => pathLength(s, s.path) / tempo(s);

/** Wann eine Fahrt am Ziel ankommt, das Laden unterwegs mitgerechnet (s) */
export function ankunft(state: GameState, s: Ship, j: TradeJob = s.job!): number {
  const a = endpointPlace(state, j.from), b = endpointPlace(state, j.to), amLiegen = s.phase === 'docking' ? s.timer : 0;
  if (j.stage !== 'pickup' || !a || !b) return restFlug(s) + amLiegen;
  return restFlug(s) + (amLiegen || amDock(SHIP_MAP[s.cls], j.amount * WARES[j.ware].volume)) + travelDistance(a, b) / tempo(s);
}
/** „lädt 540 Hüllenteile“ bzw. „entlädt …“, solange das Schiff am Dock Ware bewegt */
export const ladeText = (s: Ship): string | null => (ladeStand(s) == null ? null : `${s.lade!.rein ? 'lädt' : 'entlädt'} ${Math.round(s.lade!.n).toLocaleString('de-DE')} ${WARES[s.lade!.ware].name}`);

const fracht = (s: Ship, j: TradeJob): string => `${Math.round(s.cargo?.ware === j.ware ? s.cargo.amount : j.amount).toLocaleString('de-DE')} ${WARES[j.ware].name}`;

/** Sonderauftrag des Schiffs, sonst null (es macht seine gewöhnliche Arbeit) */
export function sonder(state: GameState, s: Ship): Sonder | null {
  if (s.disabled) return null;
  if (state.steuer?.ship === s.id) return { art: 'selbst', text: 'Du fliegst es gerade selbst' };
  const a = s.anflug, j = s.job;
  if (a?.reparatur) {
    const ort = repOrtName(state, a.reparatur);
    return a.dran ? { art: 'reparatur', text: `Wird repariert (${ort}), Hülle ${Math.round(hullOf(s) * 100)} %`, rest: dauerFuer(s, a.bis), was: 'fertig', abbruch: !inWerft(s) }
      : { art: 'reparatur', text: `Fliegt zur Reparatur (${ort})`, rest: restFlug(s), was: 'da', abbruch: true };
  }
  if (s.gast) return { art: 'gast', text: `Bringt ${s.gast.name} ans Ziel (${marketInfo(s.gast.key).name})`, rest: a ? restFlug(s) : undefined, was: 'da' };
  if (a?.signal != null) return a.warten ? { art: 'signal', text: 'Liegt am Signal und wartet auf dich', abbruch: true } : { art: 'signal', text: `Fliegt zu einem Signal in ${sektorKurz(a.sector)}`, rest: restFlug(s), was: 'da', abbruch: true };
  if (a?.key) return { art: 'besuch', text: `Fliegt zu einem Besuch (${marketInfo(a.key).name})`, rest: restFlug(s), was: 'da', abbruch: true };
  if (s.repair && s.home) return { art: 'reparatur', text: `Lässt sich an der Heimatstation reparieren, Hülle ${Math.round(hullOf(s) * 100)} %`, rest: s.path.length ? restFlug(s) : dauerFuer(s), was: s.path.length ? 'da' : 'fertig' };
  if (j?.explore) return { art: 'besuch', text: `Fliegt zu einem Besuch (${endpointName(state, j.to)})`, rest: restFlug(s), was: 'da', abbruch: true };
  // Am Dock: Der Spieler soll sehen, dass gerade Kisten bewegt werden und wie lange noch
  const dock = j && ladeText(s);
  if (dock && j.contract != null) return { art: 'auftrag', text: `Lieferauftrag: ${dock} (${endpointName(state, s.lade!.rein ? j.from : j.to)})`, rest: s.timer, was: 'fertig', auftrag: j.contract, abbruch: s.lade!.rein };
  if (j?.contract != null) return { art: 'auftrag', text: `Lieferauftrag: ${fracht(s, j)} (${endpointName(state, j.to)})`, rest: ankunft(state, s), was: 'da', auftrag: j.contract, abbruch: j.stage === 'pickup' && !s.cargo };
  // Einzelfahrt eines Schiffs, das sonst eine feste Strecke fliegt oder für eine Station arbeitet
  if (j?.manual && !j.route && !j.rueck && (s.mode === 'route' || s.home || s.sectorOrder)) return { art: 'einzel', text: j.hold ? `Kauft einmal ${fracht(s, j)} (${endpointName(state, j.from)})` : `Bringt einmal ${fracht(s, j)} weg (${endpointName(state, j.to)})`, rest: ankunft(state, s), was: 'da', abbruch: j.stage === 'pickup' && !s.cargo };
  if (s.survey) return { art: 'vermessen', text: 'Vermisst ein Rohstofffeld' };
  if (s.combat?.kind === 'attack') { const id = s.combat.hostile, h = hostileState(state).list.find((x) => x.id === id); return h ? { art: 'angriff', text: `Greift ${foeName(h)} an`, rest: s.path.length ? restFlug(s) : undefined, was: 'da' } : null; }
  if (s.combat?.kind === 'dock') { const id = s.combat.carrier; return { art: 'landen', text: `Landet im Träger ${state.ships.find((x) => x.id === id)?.name ?? ''}`.trim(), rest: restFlug(s), was: 'da' }; }
  return null;
}

// ---------- Lieferaufträge ----------

export interface Helfer {
  ship?: Ship;
  name: string;
  /** holt die Ware erst, bringt sie schon oder ist danach dran */
  stand: 'holt' | 'bringt' | 'danach';
  n: number;
  rest?: number;
  /** Seine gewöhnliche Strecke führt ohnehin dorthin und zählt mit */
  nebenbei?: boolean;
}

/** Wer sich gerade um diesen angenommenen Auftrag kümmert; wer am weitesten ist, zuerst */
export function helfer(state: GameState, c: Contract): Helfer[] {
  const out: Helfer[] = [], ziel = c.market ?? c.sector;
  for (const s of state.ships) {
    const j = s.job;
    const eigens = j?.contract === c.id, dahin = !!j && !j.explore && j.ware === c.ware && j.contract == null && j.to.kind === 'market' && marketKey(j.to) === ziel && openContractAt(state, ziel, c.ware)?.id === c.id;
    if (j && (eigens || dahin)) out.push({ ship: s, name: s.name, stand: j.stage === 'pickup' ? 'holt' : 'bringt', n: s.cargo?.ware === j.ware ? s.cargo.amount : j.amount, rest: s.anflug ? undefined : ankunft(state, s), nebenbei: dahin || undefined });
    const n = (s.orders ?? []).reduce((x, o) => x + (o.contract === c.id ? o.amount : 0), 0);
    if (n > 0) out.push({ ship: s, name: s.name, stand: 'danach', n });
  }
  for (const q of state.npcs) if (q.contract === c.id) out.push({ name: 'Kurierdienst', stand: 'bringt', n: q.amount });
  const rang = { bringt: 0, holt: 1, danach: 2 };
  return out.sort((x, y) => rang[x.stand] - rang[y.stand] || (x.rest ?? 0) - (y.rest ?? 0));
}

// ---------- Schiff zu einer Station schicken ----------

export interface Kandidat { ship: Ship; frei: boolean; weg: number; /** bricht sofort auf (sonst erst nach der laufenden Fahrt) */ sofort: boolean }

/** Schon jemand auf dem Weg zu dieser Station, um sie kennenzulernen */
export const unterwegsZu = (state: GameState, key: string): Ship | undefined => state.ships.find((s) => s.anflug?.key === key || [s.job, ...(s.orders ?? [])].some((j) => j?.explore && j.to.kind === 'market' && marketKey(j.to) === key));

/** Schiffe für einen Besuch: Wer Zeit hat, steht vorn – Kampfschiffe mit Wache oder Patrouille zählen dazu, sie kehren danach zurück */
export function besuchKandidaten(state: GameState, key: string): Kandidat[] {
  const p = marketInfo(key);
  return state.ships.filter((s) => SHIP_MAP[s.cls].role !== 'tug' && !s.disabled && s.engage == null && state.steuer?.ship !== s.id).map((s) => {
    const kampf = SHIP_MAP[s.cls].role === 'fighter', o = s.combat?.kind, sonst = !!sonder(state, s);
    const leer = !s.job && !s.cargo && !s.orders?.length && s.mode !== 'route' && !s.sectorOrder && !s.home;
    return { ship: s, frei: !sonst && (kampf ? o !== 'escort' : leer), sofort: kampf || leer, weg: travelDistance(s, p) / tempo(s) };
  }).filter((k) => k.frei || SHIP_MAP[k.ship.cls].role !== 'miner').filter((k) => !k.ship.gast && !inWerft(k.ship))
    // Schwer beschädigte Schiffe nur, wenn sonst niemand da ist
    .sort((a, b) => Number(b.frei) - Number(a.frei) || Number(hullOf(a.ship) < 0.5) - Number(hullOf(b.ship) < 0.5) || Number(b.ship.combat?.kind === 'move' || !b.ship.combat) - Number(a.ship.combat?.kind === 'move' || !a.ship.combat) || a.weg - b.weg);
}
