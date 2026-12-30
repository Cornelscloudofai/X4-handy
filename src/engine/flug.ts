// Flug mit Reiseantrieb, wie in X4: Das Schiff legt ab und richtet sich aus, der Reiseantrieb lädt, dann beschleunigt es auf Reisetempo,
// fliegt und bremst kurz vor dem Ziel. Danach folgt das Andocken (ANLEGEN in data/ships.ts) und das Be- oder Entladen.
// Ladezeit und Beschleunigung stammen aus den X4-Triebwerksdaten. Fürs Ablegen und Bremsen nennt X4 keine Zahl, das sind eigene Werte.
// Kampfschiffe, Schlepper und die kleinen Pendler der Stationen fliegen weiter mit festem Tempo.
import { SHIP_MAP } from '../data/ships';
import { moveAlong, pathLength } from './logistics';
import { sectorSpeed } from './phenomena';
import type { Ship, ShipClassDef } from './types';

/** Zustand eines laufenden Flugs */
export interface Flug {
  /** Sekunden, bis der Reiseantrieb zündet (Ablegen und Laden zusammen) */
  warte: number;
  /** jetziges Tempo (km/s) */
  v: number;
  /** kurzer Weg: ohne Reiseantrieb */
  nah?: boolean;
  bremst?: boolean;
}
export type Fliegend = Pick<Ship, 'cls' | 'sector' | 'x' | 'z' | 'heading' | 'path'> & { flug?: Flug };

/** Dock verlassen und auf den Kurs drehen (s) */
export const ABLEGEN = { S: 6, M: 10, L: 18, XL: 22 } as const;
/** Vom Reisetempo auf normales Tempo (s) */
export const BREMSEN = { S: 6, M: 8, L: 14, XL: 18 } as const;

interface Kennwerte { v0: number; v1: number; a: number; b: number; laden: number; ab: number }
const merk = new Map<string, Kennwerte | null>();
function werte(c: ShipClassDef): Kennwerte | null {
  let k = merk.get(c.id);
  if (k === undefined) {
    const v0 = c.maxSpeed / 1000;
    k = c.reise ? { v0, v1: c.speed, a: (c.speed - v0) / c.reise.anlauf, b: (c.speed - v0) / BREMSEN[c.size], laden: c.reise.laden, ab: ABLEGEN[c.size] } : null;
    merk.set(c.id, k);
  }
  return k;
}
/** So kurz lohnt sich der Reiseantrieb nicht (km) */
const nah = (k: Kennwerte, km: number): boolean => km < k.v0 * k.laden * 2.5;

/** Flugzeit für die restlichen `km`, wenn das Schiff gerade so unterwegs ist (s) */
export function restZeit(c: ShipClassDef, km: number, f: Flug): number {
  const k = werte(c);
  if (!k) return km / c.speed;
  const ab = Math.max(0, f.warte - k.laden);
  if (f.nah) return ab + km / k.v0;
  const laden = Math.min(f.warte, k.laden), d = km - laden * k.v0;
  if (d <= 0) return ab + km / k.v0;
  const v = f.warte > 0 ? k.v0 : f.v;
  // höchstes erreichbares Tempo auf dieser Strecke
  const frei = Math.sqrt((d + (v * v) / (2 * k.a) + (k.v0 * k.v0) / (2 * k.b)) / (1 / (2 * k.a) + 1 / (2 * k.b))), spitze = Math.min(k.v1, frei);
  if (frei <= v) return ab + laden + (2 * d) / (v + k.v0);
  const weg = (spitze * spitze - v * v) / (2 * k.a) + (spitze * spitze - k.v0 * k.v0) / (2 * k.b);
  return ab + laden + (spitze - v) / k.a + (spitze - k.v0) / k.b + Math.max(0, d - weg) / spitze;
}

/** Flugzeit einer ganzen Strecke vom Ablegen bis kurz vor dem Andocken (s) */
export function flugzeit(c: ShipClassDef, km: number): number {
  const k = werte(c);
  if (!k) return km / c.speed;
  if (km < 1) return km / k.v0;
  return restZeit(c, km, { warte: k.ab + k.laden, v: k.v0, nah: nah(k, km) });
}

/** Restliche Flugzeit eines Schiffs auf seinem Weg (s) */
export function restFlugzeit(s: Fliegend): number {
  const c = SHIP_MAP[s.cls], km = pathLength(s, s.path);
  return s.flug ? restZeit(c, km, s.flug) : flugzeit(c, km);
}

/** Bewegt ein Schiff auf seinem Weg; true = angekommen */
export function fliege(s: Fliegend, dt: number): boolean {
  const c = SHIP_MAP[s.cls], k = werte(c);
  if (!k) return moveAlong(s, c.speed, dt);
  let km = pathLength(s, s.path);
  if (!s.flug) s.flug = km < 1 ? { warte: 0, v: k.v0, nah: true } : { warte: k.ab + k.laden, v: 0, nah: nah(k, km) || undefined };
  const f = s.flug;
  let rest = dt;
  while (rest > 1e-6) {
    const steht = f.warte - k.laden;
    let h: number;
    if (steht > 0) { h = Math.min(rest, steht); f.v = 0; f.warte -= h; rest -= h; moveAlong(s, 0, h * 0.12); continue; }
    if (f.nah) { h = rest; f.warte = 0; f.v = k.v0; }
    else if (f.warte > 0) { h = Math.min(rest, f.warte); f.warte -= h; f.v = k.v0; }
    else {
      const bremsweg = (f.v * f.v - k.v0 * k.v0) / (2 * k.b);
      f.bremst = km <= bremsweg + 0.01 || undefined;
      if (f.bremst) { h = Math.min(rest, 0.5); f.v = Math.max(k.v0, Math.sqrt(Math.max(0, 2 * k.b * km + k.v0 * k.v0)) - 0.5 * k.b * h); }
      else if (f.v < k.v1) { h = Math.min(rest, 0.5); f.v = Math.min(k.v1, f.v + k.a * h); }
      else h = Math.min(rest, Math.max(0.25, (km - bremsweg) / (f.v * tempoIn(s))));
    }
    rest -= h;
    km -= f.v * h * tempoIn(s);
    if (moveAlong(s, f.v, h)) { s.flug = undefined; return true; }
  }
  return false;
}
const tempoIn = (s: Fliegend): number => sectorSpeed(s.sector);

/** Was der Antrieb gerade macht; null im normalen Reiseflug und am Dock */
export function flugText(s: Fliegend): string | null {
  const f = s.flug, k = werte(SHIP_MAP[s.cls]);
  if (!f || !k || !s.path.length) return null;
  if (f.warte > k.laden) return 'Legt ab';
  if (f.nah) return null;
  if (f.warte > 0) return 'Reiseantrieb lädt';
  return f.bremst ? 'Bremst' : f.v < k.v1 * 0.98 ? 'Beschleunigt' : null;
}
/** Ladestand des Reiseantriebs 0…1, solange er lädt; sonst null */
export function antriebStand(s: Fliegend): number | null {
  const f = s.flug, k = werte(SHIP_MAP[s.cls]);
  return f && k && !f.nah && f.warte > 0 && f.warte <= k.laden ? 1 - f.warte / k.laden : null;
}
/** Wie weit es im Reiseflug ist: 0 = normales Tempo, 1 = volles Reisetempo */
export function reiseAnteil(s: Fliegend): number {
  const f = s.flug, k = werte(SHIP_MAP[s.cls]);
  return f && k && !f.nah && f.warte <= 0 ? Math.max(0, Math.min(1, (f.v - k.v0) / (k.v1 - k.v0))) : 0;
}
