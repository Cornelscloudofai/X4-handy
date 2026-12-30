// Umsatz je Stunde: Was verbraucht eine Station, was stellt sie her, und wie viel davon kann ein Spieler auf Dauer liefern oder
// holen, ohne sich den Preis zu verderben? Grundlage des Handelscomputers (forschung.ts, ui/computer.ts). Reine Rechnung aus denselben
// Regeln, nach denen Fabriken (npcEconomy.ts), Lager (economy.ts) und Nachschub (nachschub.ts) laufen.
import { AUSBAU, NPC_MAP, SECTOR_MAP } from '../data/sectors';
import { SHIP_MAP } from '../data/ships';
import { WARES } from '../data/wares';
import { abfluss, manufactured, priceAt } from './economy';
import { besterWeg, dauer, istEigen, minenKaeufer, quellen, rechne, rechneMiner, zielOrt, type Fahrt, type Ort } from './fahrt';
import { knows, seenPrice, seenStock } from './intel';
import { knownSectors } from './logistics';
import { marketFactor } from './phenomena';
import { zulauf } from './nachschub';
import { SELF_SHARE, exportShare, inputRate, outputRate, selfShare } from './npcEconomy';
import { verbrauch } from './verbrauch';
import { WERFTEN, verbaut } from './werften';
import type { GameState, NpcEco, Ship } from './types';

const STUNDE = 3600;
/** Reicht ein Vorprodukt noch so lange, bremst es die Fabrik nicht (h) */
const VORRAT = 1.5;
/** Anteil der fertigen Ware, den eigene Frachter einer Fabrik wegbringen (gemessen; einer für alle Produkte) */
const ABHOLEN = 0.42;

/** Warum eine Fabrik nicht voll läuft: Ein Vorprodukt fehlt, oder ihr Lager mit fertiger Ware ist voll */
export interface Bremse { art: 'fehlt' | 'voll'; ware: string }

export interface Umsatz {
  /** verbraucht gerade so viel je Stunde */
  verbraucht: number;
  /** nimmt auf Dauer so viel je Stunde von dir ab, solange das Lager nicht über den gefragten Füllstand steigen soll */
  bedarf: number;
  /** so viel wäre es, wenn die Bremse weg ist */
  bedarfFrei: number;
  /** stellt so viel je Stunde her oder bekommt so viel nach */
  nachschub: number;
  bremse: Bremse | null;
}

/** Kann der eigene Frachter die Ware überhaupt irgendwo holen (Handelsposten hier oder nebenan)? */
const holbar = (state: GameState, key: string, ware: string): boolean => {
  const sec = NPC_MAP[key]?.sector, n = Math.min(6000 / WARES[ware].volume, state.markets[key][ware].cap * 0.5) * 0.4;
  return !!sec && [sec, ...SECTOR_MAP[sec].links].some((k) => (state.markets[k]?.[ware]?.stock ?? 0) * 0.5 >= n);
};

/** Wie stark könnte die Fabrik das Produkt `w` herstellen (0…1), wenn von `ohne` genug da wäre? Und was hält sie auf? */
function moeglich(state: GameState, key: string, eco: NpcEco, w: string, ohne: string): { u: number; frei: number; bremse: Bremse | null } {
  const m = state.markets[key], jetzt = eco.util[w] ?? 0;
  // Fertige Ware: Einen Teil bringen eigene Frachter weg, einen Teil verarbeitet die Fabrik selbst (mit mehr Nachschub eher mehr als heute); mehr geht nur, wenn jemand sie abholt
  let eigen = 0;
  for (const [p, n] of Object.entries(eco.prod)) for (const i of WARES[p].inputs) if (i.ware === w) eigen += ((n * i.amount) / WARES[p].cycle) * Math.max(SELF_SHARE, eco.util[p] ?? 0);
  const frei = !m[w] || m[w].stock < m[w].cap * 0.5 ? 1 : Math.min(1, ABHOLEN + eigen / Math.max(1e-9, outputRate(eco, w)));
  let u = frei, bremse: Bremse | null = m[w] && m[w].stock > m[w].cap * 0.8 ? { art: 'voll', ware: w } : null, knapp = Infinity;
  for (const i of WARES[w].inputs) {
    if (i.ware === ohne || eco.prod[i.ware]) continue;
    const reicht = (m[i.ware]?.stock ?? 0) / ((eco.prod[w] * i.amount * STUNDE) / WARES[w].cycle);
    if (reicht >= VORRAT) continue;
    u = Math.min(u, Math.max(selfShare(state, i.ware), jetzt));
    if (reicht < knapp) { knapp = reicht; bremse = { art: 'fehlt', ware: i.ware }; }
  }
  return { u, frei, bremse };
}

/** Umsatz einer Ware an einem Ort; `fuell` = Füllstand, bis zu dem man das Lager bringen will (0,5 = üblicher Preis) */
export function umsatz(state: GameState, key: string, ware: string, fuell = 0.5): Umsatz | null {
  const m = state.markets[key]?.[ware];
  if (!m) return null;
  const eco = state.npcEco?.[key];
  if (eco) {
    let verbraucht = 0, dauerhaft = 0, frei = 0, meist = 0, bremse: Bremse | null = null;
    for (const [w, n] of Object.entries(eco.prod)) for (const i of WARES[w].inputs) if (i.ware === ware) {
      const r = (n * i.amount * STUNDE) / WARES[w].cycle, x = moeglich(state, key, eco, w, ware);
      verbraucht += r * (eco.util[w] ?? 0);
      dauerhaft += r * x.u;
      frei += r * x.frei;
      // Das Produkt, das am meisten davon braucht, bestimmt den Hinweis
      if (r > meist) { meist = r; bremse = x.bremse; }
    }
    const macht = eco.prod[ware] ? outputRate(eco, ware) * STUNDE * (eco.util[ware] ?? 0) : 0;
    const selbst = eco.prod[ware] ? macht : holbar(state, key, ware) ? selfShare(state, ware) * inputRate(eco, ware) * STUNDE : 0;
    // Baumaterial für das nächste Modul: einmal füllen, dann ist erst nach dem Ausbau wieder Platz
    if (AUSBAU[ware] && !eco.prod[ware] && !inputRate(eco, ware)) { const offen = Math.max(0, m.cap - (seenStock(state, key, ware) ?? m.stock)) / 6; return { verbraucht: 0, bedarf: offen, bedarfFrei: offen, nachschub: 0, bremse: null }; }
    // Auch wer nur ablöst, was sonst der eigene Frachter bringt, wird ein bisschen los
    const bedarf = Math.max(eco.prod[ware] ? 0 : selbst * 0.12, dauerhaft - selbst);
    return { verbraucht, bedarf, bedarfFrei: Math.max(bedarf, frei - selbst), nachschub: macht, bremse };
  }
  const post = !!SECTOR_MAP[key], fest = verbrauch(state, key, ware) + verbaut(state, key, ware);
  let verbraucht: number, bedarf: number, nachschub = 0;
  if (manufactured(ware) || WERFTEN[key]) {
    // Bewohner, Werft und Wache brauchen eine feste Menge je Stunde. Am Handelsposten holen und bringen außerdem die Fabriken nebenan
    verbraucht = (seenStock(state, key, ware) ?? m.stock) > m.cap * 0.04 ? fest : 0;
    bedarf = fest;
    if (post) {
      for (const n of SECTOR_MAP[key].npcStations) {
        const e = state.npcEco?.[n.id];
        if (!e) continue;
        if (!e.prod[ware]) bedarf += selfShare(state, ware) * inputRate(e, ware) * STUNDE;
        else nachschub += exportShare(ware) * outputRate(e, ware) * STUNDE * (e.util[ware] ?? 0);
      }
      bedarf = Math.max(fest * 0.1, bedarf - nachschub);
    }
  } else {
    // Rohstoffe und Energie: Ist genug da, bleiben Miner und Sonnenwerke weg. Dann lebt der Posten von dir, samt den Fabriken nebenan
    const { rest, sek } = abfluss(key, ware, m), weg = (st: number): number => (Math.max(0, st - rest) * STUNDE) / sek;
    verbraucht = weg(seenStock(state, key, ware) ?? m.stock);
    bedarf = weg(Math.max(fuell, post ? rest / m.cap + 0.15 : 0) * m.cap);
    if (post) {
      nachschub = zulauf(state, key, ware) * STUNDE;
      for (const n of SECTOR_MAP[key].npcStations) { const e = state.npcEco?.[n.id]; if (e) bedarf += selfShare(state, ware) * inputRate(e, ware) * STUNDE; }
    }
  }
  return { verbraucht, bedarf, bedarfFrei: bedarf, nachschub, bremse: null };
}

// ---------- Schiffe und Bedarf zusammenbringen ----------

/** Stück je Stunde, die ein Schiff auf dieser Strecke schafft (volle Ladung, Hin- und Rückweg) */
export const leistung = (state: GameState, ship: Ship, von: Ort, nach: Ort, ware: string): number =>
  (Math.floor(SHIP_MAP[ship.cls].capacity / WARES[ware].volume) * STUNDE) / Math.max(30, dauer(state, ship, von, nach, true));

/** Was eigene Schiffe schon dauerhaft an diesen Ort bringen (Stück je Stunde). Mehrere Käufer teilen sich ein Schiff gleichmäßig */
export function schonUnterwegs(state: GameState, ort: Ort, ware: string, ohne = ''): number {
  let r = 0;
  for (const s of state.ships) {
    if (s.id === ohne) continue;
    if (s.mode === 'route' && s.route?.ware === ware) {
      const ziele = [s.route.to, ...(s.route.alt ?? [])].map(zielOrt);
      if (ziele.includes(ort)) r += leistung(state, s, zielOrt(s.route.from), ort, ware) / ziele.length;
    } else if (s.sectorOrder?.kind === 'mine' && s.sectorOrder.ware === ware) {
      const o = s.sectorOrder, ziel = o.to ?? minenKaeufer(state, s, o.sector, ware)[0]?.ort;
      if (ziel === ort) { const m = rechneMiner(state, s, o.sector, ware, ort); if (m) r += (m.n * STUNDE) / Math.max(30, m.sek); }
    }
  }
  return r;
}

/** Füllstand, bei dem der Verkauf an `key` gerade noch `preis` bringt (0,1…0,9) */
export function fuellBei(key: string, ware: string, preis: number): number {
  const f = marketFactor(key, ware);
  let a = 0.1, b = 0.9;
  if (priceAt(ware, b) * f >= preis) return b;
  for (let i = 0; i < 20; i++) { const c = (a + b) / 2; if (priceAt(ware, c) * f >= preis) a = c; else b = c; }
  return a;
}

export interface Urteil {
  /** bringt dieses Schiff je Stunde, und was andere eigene Schiffe dort schon anliefern */
  bringt: number;
  schon: number;
  /** nehmen die gewählten Käufer auf Dauer ab, ohne dass zu wenig Gewinn übrig bleibt */
  bedarf: number;
  /** so viel wäre es, wenn der Fabrik nichts anderes fehlte */
  bedarfFrei: number;
  bremse: (Bremse & { ort: Ort }) | null;
  /** kommt beim Verkäufer je Stunde nach; null = eigenes Lager */
  nachschub: number | null;
  /** passt = Angebot und Bedarf decken sich; mehr = es ist noch Platz für weitere Schiffe; voll = zu viel; leer = der Verkäufer kommt nicht nach */
  art: 'passt' | 'mehr' | 'voll' | 'leer';
  /** so viele Schiffe dieser Art passen insgesamt auf die Strecke */
  schiffe: number;
  /** Stunden, bis die Lager so voll sind, dass es sich nicht mehr lohnt; null = nie */
  bis: number | null;
}

/** Passt eine Strecke, die immer wieder geflogen wird, zu dem, was die Käufer verbrauchen und der Verkäufer nachbekommt? */
export function urteil(state: GameState, ship: Ship, f: Fahrt, pct: number): Urteil | null {
  const ziele = f.nach.filter((o) => !istEigen(o) && state.markets[o]?.[f.ware]);
  if (!f.von || !ziele.length || f.auftrag != null) return null;
  const q = quellen(state, ship, f.ware).find((x) => x.ort === f.von), eigen = istEigen(f.von);
  if (!q && !eigen) return null;
  // Eigene Ware kostet nichts: Dort gilt der übliche Preis als Grenze
  const grenze = eigen || !q ? WARES[f.ware].price.avg : (q.normal ?? q.preis) * (1 + pct / 100);
  let bedarf = 0, bedarfFrei = 0, schon = 0, platz = 0, bringt = 0, bremse: Urteil['bremse'] = null;
  for (const o of ziele) {
    const fuell = fuellBei(o, f.ware, grenze), u = umsatz(state, o, f.ware, fuell)!, m = state.markets[o][f.ware];
    bedarf += u.bedarf; bedarfFrei += u.bedarfFrei; schon += schonUnterwegs(state, o, f.ware, ship.id);
    platz += Math.max(0, fuell * m.cap - (seenStock(state, o, f.ware) ?? m.stock));
    bringt += leistung(state, ship, f.von, o, f.ware) / ziele.length;
    if (u.bremse && u.bedarfFrei > u.bedarf * 1.5 && !bremse) bremse = { ...u.bremse, ort: o };
  }
  const nachschub = eigen ? null : umsatz(state, f.von, f.ware)?.nachschub ?? 0, alle = bringt + schon;
  const schiffe = Math.max(1, Math.round((Math.min(bedarf, nachschub ?? Infinity)) / Math.max(1, bringt)));
  const art = nachschub != null && nachschub < Math.min(alle, bedarf) * 0.7 ? 'leer' : alle > bedarf * 1.25 ? 'voll' : alle < bedarf * 0.6 ? 'mehr' : 'passt';
  return { bringt, schon, bedarf, bedarfFrei, bremse, nachschub, art, schiffe, bis: alle > bedarf ? platz / (alle - bedarf) : null };
}

/** Offener Bedarf: Station, die mehr braucht, als sie bekommt, mit dem besten Weg für dieses Schiff */
export interface Luecke { ware: string; von: Ort; nach: Ort; offen: number; jeStunde: number; bremse: Bremse | null; schiffe: number }

/** Wo ein weiteres Schiff auf Dauer am meisten einbringt: gerechnet mit dem, was wirklich gebraucht wird, nicht nur mit dem Preis von heute */
export function luecken(state: GameState, ship: Ship, max = 8): Luecke[] {
  const lager = SHIP_MAP[ship.cls].storage, out: Luecke[] = [];
  if (SHIP_MAP[ship.cls].role !== 'trader') return out;
  for (const sec of knownSectors(state)) for (const key of [sec, ...SECTOR_MAP[sec].npcStations.map((n) => n.id)]) {
    if (!state.markets[key] || !knows(state, key)) continue;
    for (const ware of key === sec ? Object.keys(state.markets[key]) : NPC_MAP[key].buys) {
      if (WARES[ware].storage !== lager || !state.markets[key][ware] || (seenPrice(state, key, ware) ?? 0) < WARES[ware].price.avg) continue;
      const w = besterWeg(state, ship, ware, null, key);
      const r = w && rechne(state, ship, { ware, von: w.von, nach: [key], oft: true });
      if (!w || !r || r.n < 1 || r.kosten <= 0 || r.gewinn / r.kosten < 0.1) continue;
      const u = umsatz(state, key, ware)!, quelle = istEigen(w.von) ? Infinity : umsatz(state, w.von, ware)?.nachschub ?? 0;
      const frei = Math.min(u.bedarf, quelle) - schonUnterwegs(state, key, ware);
      const kann = leistung(state, ship, w.von, key, ware), n = Math.min(frei, kann);
      if (frei < u.bedarf * 0.2 || n <= 0) continue;
      // Auf Dauer gilt der übliche Preis, nicht der hohe von heute; der Einkauf bleibt, wie er ist
      const spanne = Math.max((r.gewinn / r.n) * 0.4, WARES[ware].price.avg - r.kosten / r.n);
      out.push({ ware, von: w.von, nach: key, offen: frei, jeStunde: n * spanne, bremse: u.bedarfFrei > u.bedarf * 1.5 ? u.bremse : null, schiffe: Math.max(1, Math.round(frei / Math.max(1, kann))) });
    }
  }
  return out.sort((a, b) => b.jeStunde - a.jeStunde).slice(0, max);
}
