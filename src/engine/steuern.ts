// Selbst fliegen (Sektorkarte): Der Spieler übernimmt den Stick eines seiner Schiffe. Es unterbricht seine Arbeit und macht danach dort weiter.
// Außerdem: ein Schiff zu einem Signal schicken und eiligen Fahrgästen zusagen.
import { NPC_MAP, SECTOR_MAP, SECTOR_RADIUS, gatesOf, insideHex, marketInfo, sektorKurz } from '../data/sectors';
import { DOCK_TIME, SHIP_MAP } from '../data/ships';
import { noteMarket } from './intel';
import { besuch, stationsPlus } from './kontakte';
import { book } from './ledger';
import { fliege } from './flug';
import { dockPoint, planPath } from './logistics';
import { inWerft, reparaturBeginn, reparaturSchritt } from './reparatur';
import type { GameState, Ship } from './types';
import { log } from './util';

/** Eiliger Fahrgast an Bord */
export interface Fahrgast { name: string; key: string; bis: number; lohn: number }

/** Von Hand geflogen gibt das Schiff mehr her als der Autopilot */
export const HAND_TEMPO = 1.6;
/** So nah muss man an eine Station heran, um selbst anzudocken (km) */
export const DOCK_R = 9;
const TOR_R = 5;

export const kannSteuern = (s: Ship): boolean => { const r = SHIP_MAP[s.cls].role; return !s.disabled && !inWerft(s) && (r === 'trader' || r === 'fighter'); };
export const steuert = (state: GameState): Ship | undefined => (state.steuer ? state.ships.find((s) => s.id === state.steuer!.ship) : undefined);

/** Stick übernehmen */
export function uebernimm(state: GameState, id: string): boolean {
  const s = state.ships.find((x) => x.id === id);
  if (!s || !kannSteuern(s)) return false;
  if (state.steuer) gibFrei(state);
  s.anflug = undefined;
  state.steuer = { ship: id, dx: 0, dz: 0, v: 0, tor: 0 };
  return true;
}

/** Stick loslassen: Das Schiff nimmt seine Arbeit wieder auf */
export function gibFrei(state: GameState): void {
  const s = steuert(state);
  state.steuer = undefined;
  if (s) weiterArbeiten(state, s);
}

/** Nach einem Umweg weitermachen: zum Ziel der laufenden Fahrt, sonst neu überlegen */
export function weiterArbeiten(state: GameState, s: Ship): void {
  s.anflug = undefined;
  s.path = [];
  s.timer = 0;
  s.phase = 'idle';
  const j = s.job;
  if (!j) return;
  const ep = j.stage === 'pickup' ? j.from : j.to, st = ep.kind === 'station' ? state.stations.find((x) => x.id === ep.id) : undefined;
  const p = ep.kind === 'station' ? st && { sector: st.sector, x: st.x, z: st.z } : marketInfo(ep.market ?? ep.sector);
  if (!p) { s.job = null; return; }
  s.path = planPath({ sector: s.sector, x: s.x, z: s.z }, { sector: p.sector, ...dockPoint(p, s.id) });
  s.phase = 'toTarget';
}

/** true = das Schiff fliegt gerade für den Spieler, die übrige Steuerung ruht */
export function stepSteuern(state: GameState, s: Ship, dt: number): boolean {
  if (s.gast && state.time > s.gast.bis) {
    log(state, `${s.gast.name} hat den Anschluss verpasst und ist ausgestiegen. Bezahlt wird nur die halbe Fahrt.`, 'warn', true, { kind: 'ship', id: s.id });
    book(state, Math.round(s.gast.lohn * 0.3), 'other', `Fahrgast ${s.gast.name} (zu spät)`, { kind: 'ship', id: s.id });
    s.gast = undefined;
  }
  const c = SHIP_MAP[s.cls];
  if (state.steuer?.ship === s.id) {
    const h = state.steuer, st = Math.min(1, Math.hypot(h.dx, h.dz));
    h.tor = Math.max(0, h.tor - dt);
    // Masse spürt man: kleine Schiffe beschleunigen schneller als große
    h.v += (st - h.v) * Math.min(1, dt * (c.size === 'S' ? 2.4 : c.size === 'M' ? 1.4 : 0.7));
    if (st > 0.05) { const soll = Math.atan2(h.dz, h.dx), d = Math.atan2(Math.sin(soll - s.heading), Math.cos(soll - s.heading)); s.heading += d * Math.min(1, dt * (c.size === 'S' ? 5 : c.size === 'M' ? 3 : 1.6)); }
    const w = c.speed * HAND_TEMPO * h.v * dt, nx = s.x + Math.cos(s.heading) * w, nz = s.z + Math.sin(s.heading) * w;
    if (insideHex(nx, nz, SECTOR_RADIUS)) { s.x = nx; s.z = nz; } else h.v *= 0.5;
    s.status = 'Du fliegst selbst';
    const tor = h.tor ? undefined : gatesOf(s.sector).find((g) => Math.hypot(g.x - s.x, g.z - s.z) < TOR_R);
    if (tor && SECTOR_MAP[tor.to]) {
      const g = gatesOf(tor.to).find((x) => x.to === s.sector);
      if (g) { s.sector = tor.to; s.x = g.x * 0.94; s.z = g.z * 0.94; h.tor = 6; }
    }
    return true;
  }
  if (!s.anflug) return false;
  const z = s.anflug;
  // Das Ziel ist verschwunden (Signal erloschen): zurück an die Arbeit
  if (z.signal != null && !state.signale?.list.some((x) => x.id === z.signal)) {
    log(state, `Das Signal in ${sektorKurz(z.sector)} ist erloschen. ${s.name} macht mit der Arbeit weiter.`, 'info', true, { kind: 'ship', id: s.id });
    weiterArbeiten(state, s);
    return true;
  }
  if (z.warten) { s.status = 'Liegt längsseits und wartet auf dich'; return true; }
  if (z.dran) { if (reparaturSchritt(state, s, dt)) weiterArbeiten(state, s); return true; }
  if (!s.path.length) s.path = planPath({ sector: s.sector, x: s.x, z: s.z }, { sector: z.sector, x: z.x, z: z.z });
  s.status = z.reparatur ? 'Fliegt zur Reparatur' : !z.key ? 'Fliegt ein Signal an' : s.gast ? `Bringt ${s.gast.name} zu ${marketInfo(z.key).name}` : `Fliegt zu einem Besuch (${marketInfo(z.key).name})`;
  if (fliege(s, dt)) {
    if (z.reparatur) { if (!reparaturBeginn(state, s)) weiterArbeiten(state, s); }
    else if (z.key) {
      if (!s.gast) log(state, `${s.name} hat sich bei ${marketInfo(z.key).name} umgesehen. Preise und Bestände dort sind jetzt aktuell.`, 'info', !unbekannt(state, z.key), { kind: 'market', key: z.key }); dockeAn(state, s, z.key); weiterArbeiten(state, s); }
    else {
      z.warten = true;
      log(state, `${s.name} ist am Signal in ${sektorKurz(s.sector)}. Tippe es an, dann seht ihr nach, was es ist.`, 'info', true, { kind: 'ship', id: s.id });
    }
  }
  return true;
}

/** Schiff zu einem Signal schicken */
export function schickeZu(state: GameState, id: string, sig: { id: number; sector: string; x: number; z: number }): boolean {
  const s = state.ships.find((x) => x.id === id);
  if (!s || !kannSteuern(s) || state.steuer?.ship === id) return false;
  s.anflug = { signal: sig.id, sector: sig.sector, x: sig.x, z: sig.z };
  s.path = planPath({ sector: s.sector, x: s.x, z: s.z }, sig);
  return true;
}
/** Beim ersten Mal meldet sich jemand von der Station selbst, dann braucht es keine eigene Einblendung */
const unbekannt = (state: GameState, key: string): boolean => !!state.start && !state.kontakte?.[key];
/** Schiff zu einer Station schicken, damit es sie kennenlernt; danach macht es dort weiter, wo es aufgehört hat */
export function schickeZurStation(s: Ship, key: string): void {
  const o = marketInfo(key);
  s.anflug = { key, sector: o.sector, ...dockPoint(o, s.id) };
  s.path = planPath({ sector: s.sector, x: s.x, z: s.z }, s.anflug);
}
export function fertigMitSignal(state: GameState, s: Ship): void { if (s.anflug?.signal != null) weiterArbeiten(state, s); }

/** Station, an der das Schiff gerade andocken könnte */
export function dockNah(s: Ship): string | null {
  const sec = SECTOR_MAP[s.sector];
  let best: string | null = null, bd = DOCK_R;
  for (const [key, p] of [[sec.id, sec.tradeStation] as const, ...sec.npcStations.map((n) => [n.id, n] as const)]) { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < bd) { bd = d; best = key; } }
  return best;
}

/** Von Hand andocken: Begrüßung, genaue Mengen, Fahrgast aussteigen lassen */
export function dockeAn(state: GameState, s: Ship, key: string): void {
  noteMarket(state, key);
  besuch(state, key);
  if (s.gast?.key !== key) return;
  const rest = Math.max(0, s.gast.bis - state.time), extra = Math.round((s.gast.lohn * Math.min(0.5, rest / 1800)) / 100) * 100;
  book(state, s.gast.lohn + extra, 'other', `Fahrgast ${s.gast.name}`, { kind: 'ship', id: s.id });
  log(state, `${s.gast.name} ist rechtzeitig bei ${marketInfo(key).name}: ${(s.gast.lohn + extra).toLocaleString('de-DE')} Cr${extra ? `, davon ${extra.toLocaleString('de-DE')} Cr fürs Tempo` : ''}.`, 'good', true, { kind: 'market', key });
  stationsPlus(state, key, 1);
  s.gast = undefined;
}

/** Fahrgast mitnehmen: Das Schiff fliegt sofort los, es sei denn, der Spieler steuert selbst */
export function nimmFahrgast(state: GameState, s: Ship, g: Fahrgast): void {
  s.gast = g;
  const o = marketInfo(g.key);
  if (state.steuer?.ship === s.id) return;
  s.anflug = { key: g.key, sector: o.sector, x: o.x, z: o.z };
  s.path = planPath({ sector: s.sector, x: s.x, z: s.z }, o);
}
export const dockzeit = (s: Ship): number => DOCK_TIME[SHIP_MAP[s.cls].size];
export const istNpc = (key: string): boolean => !!NPC_MAP[key];
