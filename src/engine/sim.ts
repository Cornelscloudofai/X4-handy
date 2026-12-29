// Hauptschleife der Simulation
import { stepConstruction, stepMarkets, stepProduction, marketEvent } from './economy';
import { stepContracts, setNetWorthCache } from './contracts';
import { stepShip } from './fleet';
import { stepNpcs } from './npc';
import { stepNpcEconomy } from './npcEconomy';
import { stepWarenfluss } from './warenfluss';
import { stepOpportunities } from './trading';
import { stepIntel } from './intel';
import { stepFields } from './fleet';
import { netWorth } from './stats';
import { stepStory } from './story';
import { stepHistory } from './history';
import { stepShipOrders, stepYard } from './yard';
import { stepScouts } from './explore';
import { resetPhenomena, stepPhenomena } from './phenomena';
import { stepIncidents } from './incidents';
import { stepHostiles } from './hostiles';
import { sleepBigs } from './heavy';
import { stepBattles } from './battle';
import { stepAnfang } from './anfang';
import { stepForschung } from './forschung';
import type { GameState } from './types';
import { log, muteEvents, rand } from './util';

const MAX_STEP = 2; // Sekunden Spielzeit je Teilschritt

let slowTimer = 0;
let eventTimer = 3600;

/** Neues oder geladenes Spiel: Zeitgeber zurücksetzen (sonst liefe ein neues Spiel mit dem Takt des vorigen) */
export function resetSimTimers(): void {
  slowTimer = 0;
  eventTimer = 3600;
  resetPhenomena();
}

function substep(state: GameState, dt: number): void {
  state.time += dt;
  stepPhenomena(state);
  for (const st of state.stations) {
    stepConstruction(state, st, dt);
    stepProduction(state, st, dt);
    stepYard(state, st, dt);
  }
  for (const s of state.ships) stepShip(state, s, dt);
  stepNpcs(state, dt);
  stepNpcEconomy(state, dt);
  stepWarenfluss(state, dt);
  stepMarkets(state, dt);
  stepAnfang(state);
  stepForschung(state);
  stepContracts(state, dt);
  stepOpportunities(state, dt);
  stepIntel(state, dt);
  stepFields(state, dt);
  stepShipOrders(state, dt);
  stepScouts(state, dt);
  stepIncidents(state);
  stepHostiles(state, dt);
  stepBattles(state, dt);
  stepHistory(state, dt);
  slowTimer -= dt;
  if (slowTimer <= 0) {
    slowTimer = 5;
    setNetWorthCache(netWorth(state));
    stepStory(state);
  }
  eventTimer -= dt;
  if (eventTimer <= 0) {
    eventTimer = (1.5 + rand(state) * 2) * 3600;
    const ev = marketEvent(state);
    if (ev) log(state, ev.text, 'info', true, { kind: 'market', key: ev.sector });
  }
}

/** Simuliert dt Sekunden Spielzeit */
export function step(state: GameState, dt: number): void {
  let left = dt;
  while (left > 1e-9) {
    const d = Math.min(MAX_STEP, left);
    substep(state, d);
    left -= d;
  }
}

export interface OfflineReport { seconds: number; credits: number; produced: Record<string, number>; modules: number }

/** Holt verpasste Zeit nach (in gröberen Schritten, ohne Einblendungen) */
export function catchUp(state: GameState, seconds: number): OfflineReport {
  const credits0 = state.credits;
  const produced0 = { ...state.totals.produced };
  const modules0 = state.stations.reduce((n, s) => n + s.modules.length, 0);
  sleepBigs(state, seconds, () => muteEvents(() => {
    let left = seconds;
    while (left > 0) {
      const d = Math.min(5, left);
      substep(state, d);
      left -= d;
    }
  }));
  const produced: Record<string, number> = {};
  for (const [id, n] of Object.entries(state.totals.produced)) {
    const diff = n - (produced0[id] ?? 0);
    if (diff > 0.5) produced[id] = diff;
  }
  return {
    seconds,
    credits: state.credits - credits0,
    produced,
    modules: state.stations.reduce((n, s) => n + s.modules.length, 0) - modules0,
  };
}
