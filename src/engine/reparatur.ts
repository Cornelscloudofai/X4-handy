// Schiffe reparieren lassen: an einer eigenen Station aus deren Hüllenteilen (kostet nichts extra) oder gegen Geld in einer Werft. Die Werft
// nimmt die Teile aus ihrem echten Lager – hat sie keine, kann sie nichts tun, bis jemand welche liefert.
import { marketInfo } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { REPAIR_SHARE, REPAIR_TIME, hullOf, repairAt } from './battle';
import { marketPrice } from './economy';
import { book } from './ledger';
import { flugzeit } from './flug';
import { planPath, stationById, travelDistance } from './logistics';
import type { GameState, Ship } from './types';
import { log } from './util';
import { WERFTEN } from './werften';

/** Die Werft verlangt mehr als den reinen Preis der Teile */
export const WERFT_LOHN = 1.5;
/** Große Schiffe brauchen länger (wie an der eigenen Station) */
const LANG = { S: 1, M: 1, L: 6, XL: 12 } as const;

/** Hüllenteile, die das Schiff bis zur heilen Hülle braucht */
export const teileFuer = (s: Ship): number => Math.ceil((SHIP_MAP[s.cls].materials.hullparts ?? 0) * REPAIR_SHARE * (1 - hullOf(s)));
export const dauerFuer = (s: Ship, bis = 1): number => Math.max(0, bis - hullOf(s)) * REPAIR_TIME * LANG[SHIP_MAP[s.cls].size];

export interface RepOrt {
  /** 'st:<Stations-ID>' oder Marktschlüssel der Werft */
  id: string;
  name: string; sector: string; x: number; z: number;
  eigen: boolean;
  /** Flugzeit und Reparaturzeit (s) */
  weg: number; dauer: number;
  teile: number; da: number; kosten: number;
  /** So heil wird das Schiff dort (0 … 1), wenn die Teile nicht für alles reichen */
  bis: number;
  /** Warum es dort gerade nicht geht */
  nein?: string;
}

function ort(state: GameState, id: string): { name: string; sector: string; x: number; z: number } | null {
  if (!id.startsWith('st:')) { const m = marketInfo(id); return { name: m.name, sector: m.sector, x: m.x, z: m.z }; }
  const st = stationById(state, id.slice(3));
  return st ? { name: st.name, sector: st.sector, x: st.x, z: st.z } : null;
}
/** Die Reparatur in der Werft ist bezahlt und läuft: Das Schiff bleibt liegen, bis sie fertig ist (sonst wäre das Geld weg) */
export const inWerft = (s: Ship): boolean => !!(s.anflug?.dran && s.anflug.preis);
export const repOrtName = (state: GameState, id: string): string => ort(state, id)?.name ?? 'Station';

/** Alle Orte, an denen sich dieses Schiff reparieren ließe; was sofort geht, zuerst, eigene Stationen vor Werften */
export function reparaturOrte(state: GameState, s: Ship): RepOrt[] {
  const teile = teileFuer(s), hp = hullOf(s), out: RepOrt[] = [];
  const dazu = (id: string, eigen: boolean, da: number, preis: number): void => {
    const o = ort(state, id)!, anteil = teile ? Math.min(1, da / teile) : 1, bis = hp + (1 - hp) * anteil;
    const kosten = Math.round((Math.min(teile, da) * preis) / 100) * 100, geld = Math.max(0, state.credits);
    out.push({
      id, ...o, eigen, teile, da: Math.floor(da), kosten, bis, weg: flugzeit(SHIP_MAP[s.cls], travelDistance(s, o)), dauer: dauerFuer(s, bis),
      nein: teile && da < 1 ? (eigen ? 'Im Lager sind keine Hüllenteile' : 'Dort sind gerade keine Hüllenteile da') : kosten > geld ? 'Dafür reicht dein Geld nicht' : undefined,
    });
  };
  for (const st of state.stations) dazu(`st:${st.id}`, true, st.inventory.hullparts ?? 0, 0);
  for (const key of Object.keys(WERFTEN)) {
    const m = state.markets[key]?.hullparts;
    if (m && state.sectors.includes(marketInfo(key).sector)) dazu(key, false, m.stock, marketPrice(state, key, 'hullparts') * WERFT_LOHN);
  }
  return out.sort((a, b) => Number(!!a.nein) - Number(!!b.nein) || Number(b.eigen) - Number(a.eigen) || a.weg - b.weg);
}

/** Schiff zur Reparatur schicken. Es unterbricht seine Arbeit und macht danach von selbst weiter */
export function reparieren(state: GameState, shipId: string, id: string): { ok: boolean; msg: string } {
  const s = state.ships.find((x) => x.id === shipId), o = s && reparaturOrte(state, s).find((x) => x.id === id);
  if (!s || !o) return { ok: false, msg: 'Das geht gerade nicht.' };
  if (s.disabled) return { ok: false, msg: `${s.name} kann nicht fliegen und muss erst abgeschleppt werden.` };
  if (inWerft(s)) return { ok: false, msg: `${s.name} wird gerade repariert.` };
  if (hullOf(s) >= 1) return { ok: false, msg: `${s.name} ist heil.` };
  if (s.gast) return { ok: false, msg: `${s.name} hat ${s.gast.name} an Bord. Erst muss der Fahrgast ans Ziel.` };
  if (o.nein) return { ok: false, msg: `${o.nein}.` };
  if (state.steuer?.ship === s.id) state.steuer = undefined;
  s.engage = undefined;
  s.repair = false;
  s.anflug = { reparatur: id, sector: o.sector, x: o.x + 3, z: o.z + 2 };
  s.path = planPath(s, s.anflug);
  return { ok: true, msg: `${s.name} fliegt zur Reparatur: ${o.name}.` };
}

/** Angekommen: Die Werft kassiert und legt die Teile bereit. false = hier ist nichts zu machen */
export function reparaturBeginn(state: GameState, s: Ship): boolean {
  const a = s.anflug!, id = a.reparatur!, name = repOrtName(state, id);
  if (id.startsWith('st:')) { a.dran = true; return !!stationById(state, id.slice(3)); }
  const m = state.markets[id]?.hullparts, teile = teileFuer(s), preis = marketPrice(state, id, 'hullparts') * WERFT_LOHN;
  // Unterwegs kann sich etwas geändert haben: Die Werft nimmt, was da ist und was du bezahlen kannst
  const n = Math.min(teile, m?.stock ?? 0, Math.max(0, state.credits) / Math.max(1, preis));
  if (teile && n < Math.min(1, teile)) {
    log(state, `${s.name} ist umsonst zur ${name} geflogen: ${(m?.stock ?? 0) < 1 ? 'Dort sind die Hüllenteile inzwischen verbaut' : 'Dein Geld reicht für die Reparatur nicht'}.`, 'warn', true, { kind: 'ship', id: s.id });
    return false;
  }
  if (m) m.stock -= n;
  a.dran = true;
  a.bis = teile ? hullOf(s) + (1 - hullOf(s)) * (n / teile) : 1;
  a.preis = Math.round(n * preis);
  book(state, -a.preis, 'ships', `Reparatur ${s.name} · ${name}`, { kind: 'ship', id: s.id });
  return true;
}

/** Schiff liegt in der Werkstatt. true = fertig */
export function reparaturSchritt(state: GameState, s: Ship, dt: number): boolean {
  const a = s.anflug!, id = a.reparatur!, name = repOrtName(state, id);
  let fertig: boolean;
  if (id.startsWith('st:')) {
    const st = stationById(state, id.slice(3));
    if (!st) return true;
    fertig = !repairAt(s, st, dt) || hullOf(s) >= 1;
  } else {
    const bis = a.bis ?? 1;
    s.hp = Math.min(bis, hullOf(s) + dt / (REPAIR_TIME * LANG[SHIP_MAP[s.cls].size]));
    s.status = `Reparatur in der Werft: ${Math.round(s.hp * 100)} %`;
    fertig = s.hp >= bis - 1e-6;
  }
  if (!fertig) return false;
  if (hullOf(s) > 0.995) s.hp = 1;
  const p = Math.round(hullOf(s) * 100);
  log(state, `${s.name} ist ${p >= 100 ? 'repariert' : `wieder bei ${p} % Hülle, mehr Hüllenteile waren nicht da`} (${name}${a.preis ? `, ${a.preis.toLocaleString('de-DE')} Cr` : ''}).`, 'good', true, { kind: 'ship', id: s.id });
  return true;
}

/** Einmal Bescheid geben, wenn ein Kampfschiff ohne Heimatstation schwer angeschlagen ist – von selbst fliegt es nirgendwohin */
export function meldeSchaden(state: GameState, s: Ship): void {
  const hp = hullOf(s);
  if (hp > 0.9) { s.schadenMeld = undefined; return; }
  if (hp >= 0.5 || s.schadenMeld || s.home || s.disabled) return;
  s.schadenMeld = true;
  log(state, `${s.name} hat nur noch ${Math.round(hp * 100)} % Hülle. Tippe hier und dann auf „Reparieren“, bevor es wieder in ein Gefecht gerät.`, 'warn', true, { kind: 'ship', id: s.id });
}
