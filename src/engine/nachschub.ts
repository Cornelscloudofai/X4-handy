// Nachschub der Handelsposten (neue Spiele): Nichts wächst von selbst nach. Miner der Familien holen Rohstoffe aus den Feldern des
// Sektors; was es dort nicht gibt, bringen Frachter vom Nachbarposten – und zwar aus dessen Lager. Energiezellen liefern die
// Sonnenwerke (npcEconomy.ts). Alle Flüge sind auf der Karte zu sehen und dauern ihre Zeit.
import { SECTORS, gatesOf, sector } from '../data/sectors';
import { WARES } from '../data/wares';
import { manufactured } from './economy';
import { makeNpc } from './npc';
import type { GameState } from './types';

/** So oft schickt ein Handelsposten jemanden los, wenn etwas fehlt (s) */
const TAKT = 10 * 60;
/** Laderaum eines Miners und eines Frachters (m³) */
const MINER_M3 = 20_000, FRACHTER_M3 = 6000;
/** Miner fliegen, wenn weniger als dieser Anteil des üblichen Vorrats da ist; Frachter zum Nachbarn erst, wenn es knapp wird */
const FEHLT = 0.95, KNAPP = 0.5;

export function stepNachschub(state: GameState, dt: number): void {
  if (!state.start) return;
  const uhr = (state.nachschub ??= {});
  SECTORS.forEach((s, i) => {
    const post = state.markets[s.id];
    if (!post) return;
    uhr[s.id] = (uhr[s.id] ?? (i * 97) % TAKT) - dt;
    if (uhr[s.id] > 0) return;
    uhr[s.id] = TAKT;
    const stand = (sec: string, id: string) => { const m = state.markets[sec]?.[id]; return m ? m.stock / Math.max(1, m.eq * m.cap) : 1; };
    const fuhre = (wer: string, id: string, menge: number, von: { x: number; z: number }): void => {
      const npc = makeNpc(state, { sector: s.id, kind: 'haul', tx: s.tradeStation.x, tz: s.tradeStation.z, station: s.id, ware: id, amount: menge, home: wer });
      npc.x = von.x; npc.z = von.z;
      state.npcs.push(npc);
    };
    const frei = (wer: string): boolean => !state.npcs.some((x) => x.kind === 'haul' && x.home === wer && x.phase !== 'out');
    // An jedem Feld arbeitet ein eigener Miner: Wo viel liegt, kommt auch viel an
    for (const f of s.fields) {
      const m = post[f.ware], wer = `post:${s.id}:${f.id}`;
      if (f.legacy || !m || stand(s.id, f.ware) >= FEHLT || !frei(wer)) continue;
      const menge = Math.min((MINER_M3 * f.richness) / WARES[f.ware].volume, m.cap - m.stock);
      if (menge >= 1) fuhre(wer, f.ware, menge, f);
    }
    // Was es hier nicht gibt, holt ein Frachter vom Nachbarn
    if (!frei('post:' + s.id)) return;
    for (const id of Object.keys(post).filter((x) => !manufactured(x) && stand(s.id, x) < KNAPP && !s.fields.some((f) => f.ware === x)).sort((x, y) => stand(s.id, x) - stand(s.id, y))) {
      const nachbar = sector(s.id).links.filter((l) => state.markets[l]?.[id] && stand(l, id) > 0.7).sort((x, y) => stand(y, id) - stand(x, id))[0];
      if (!nachbar) continue;
      const m = post[id], da = state.markets[nachbar][id], menge = Math.min(FRACHTER_M3 / WARES[id].volume, da.stock * 0.25, m.cap - m.stock);
      if (menge < 1) continue;
      da.stock -= menge;
      const g = gatesOf(s.id).find((x) => x.to === nachbar)!;
      fuhre('post:' + s.id, id, menge, { x: g.x * 0.96, z: g.z * 0.96 });
      return;
    }
  });
}

/**
 * Wie viel Energie oder Rohstoff je Sekunde höchstens am Handelsposten ankommt, solange sein Lager unter dem üblichen Vorrat liegt:
 * aus den Sonnenwerken des Sektors, aus einem Feld oder (wenig) vom Nachbarposten.
 */
export function zulauf(state: GameState, sec: string, id: string): number {
  if (!state.start) return 0;
  const s = sector(sec);
  let r = 0;
  for (const n of s.npcStations) { const eco = state.npcEco?.[n.id]; if (id === 'energycells' && eco?.prod[id]) r += (eco.prod[id] * WARES[id].batch * (eco.sun ?? 100)) / 100 / WARES[id].cycle; }
  for (const f of s.fields) if (f.ware === id && !f.legacy) r += (MINER_M3 * f.richness) / WARES[id].volume / TAKT;
  return r || FRACHTER_M3 / WARES[id].volume / (TAKT * 4);
}
