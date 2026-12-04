// Sticks im Kampf: Größe, Deckkraft und beim rechten Stick (zwei Sticks) die Zonen – ab wann er mit voller Drehrate
// lenkt und ab wann er feuert. Gemerkt im Browser, einstellbar unter Einstellungen → Kampf · Steuerung.

export interface StickSettings {
  /** Größe beider Sticks (Faktor) */
  size: number;
  /** Deckkraft der Sticks (Anteil) */
  alpha: number;
  /** rechter Stick: ab diesem Ausschlag (Anteil des Radius) volle Drehrate */
  full: number;
  /** rechter Stick: ab diesem Ausschlag wird gefeuert */
  fire: number;
}

export const STICK_DEFAULT: StickSettings = { size: 1, alpha: 1, full: 0.62, fire: 0.9 };
export const STICK_LIMITS = { size: [0.7, 1.4], alpha: [0.3, 1], full: [0.35, 0.8], fire: [0.6, 0.97] } as const;
/** Feuerzone beginnt mindestens so weit außerhalb der Lenkzone (sonst feuert man beim Lenken aus Versehen) */
export const STICK_GAP = 0.1;
const KEY = 'x4-sektorbau-sticks';

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.max(lo, Math.min(hi, v));

/** Werte prüfen: Grenzen einhalten, Feuerzone deutlich außerhalb der Lenkzone */
export function validSticks(s: Partial<StickSettings>): StickSettings {
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const size = clamp(num(s.size, STICK_DEFAULT.size), STICK_LIMITS.size);
  const alpha = clamp(num(s.alpha, STICK_DEFAULT.alpha), STICK_LIMITS.alpha);
  let full = clamp(num(s.full, STICK_DEFAULT.full), STICK_LIMITS.full);
  const fire = clamp(Math.max(num(s.fire, STICK_DEFAULT.fire), full + STICK_GAP), STICK_LIMITS.fire);
  full = Math.min(full, fire - STICK_GAP);
  return { size, alpha, full, fire };
}

let cur: StickSettings | null = null;
export function stickSettings(): StickSettings {
  if (cur) return cur;
  try { cur = validSticks(JSON.parse(globalThis.localStorage?.getItem(KEY) ?? '{}') as Partial<StickSettings>); }
  catch { cur = { ...STICK_DEFAULT }; }
  return cur;
}
export function setStickSettings(patch: Partial<StickSettings>): StickSettings {
  cur = validSticks({ ...stickSettings(), ...patch });
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(cur)); } catch { /* Speicher nicht verfügbar */ }
  return cur;
}
export function resetStickSettings(): StickSettings {
  cur = { ...STICK_DEFAULT };
  try { globalThis.localStorage?.removeItem(KEY); } catch { /* Speicher nicht verfügbar */ }
  return cur;
}
