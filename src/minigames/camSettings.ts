// Kameraführung im Kampf: „Kamera dreht mit“ (nur Lenkrad-Steuerung: das eigene Schiff zeigt immer nach oben, die Welt
// dreht sich), Nachlauf der Drehung und „Blick nach vorn“ (das Schiff sitzt tiefer im Bild, vor ihm ist mehr zu sehen).
const KEY = 'x4-sektorbau-kamera';

export interface CamSettings {
  /** Lenkrad: Welt dreht sich um das Schiff */
  rotate: boolean;
  /** Nachlauf der Drehung 0 (straff) … 1 (weich) */
  lag: number;
  /** Blick nach vorn: Anteil der Bildhöhe, um den das Schiff aus der Mitte nach hinten rückt (0 … 0,35) */
  ahead: number;
  /** Blick nach vorn auch ohne mitdrehende Kamera (in Blickrichtung des Schiffs) */
  aheadFixed: number;
  /** Komfort: Rand bei schneller Drehung abdunkeln */
  vignette: boolean;
  /** Lenkrad: Ruhezone in der Mitte (Anteil des Achsenwegs) */
  lenkDead: number;
  /** Lenkrad: Kurve der Drehrate (1 = gleichmäßig, höher = sanfte Mitte) */
  lenkCurve: number;
  /** Leuchtkraft: Höfe der Geschosse, Licht auf den Rümpfen und im Nebel (1 = Standard) */
  glow: number;
}

export const CAM_DEFAULT: CamSettings = { rotate: true, lag: 0.75, ahead: 0.22, aheadFixed: 0, vignette: true, lenkDead: 0.12, lenkCurve: 1.9, glow: 1 };

let cur: CamSettings | null = null;
export function camSettings(): CamSettings {
  if (cur) return cur;
  try {
    const v = JSON.parse(globalThis.localStorage?.getItem(KEY) ?? 'null') as Partial<CamSettings> | null;
    cur = { ...CAM_DEFAULT, ...(v ?? {}) };
  } catch { cur = { ...CAM_DEFAULT }; }
  return cur;
}
export function setCamSettings(p: Partial<CamSettings>): void {
  cur = { ...camSettings(), ...p };
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(cur)); } catch { /* egal */ }
}
