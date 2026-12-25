/** gewähltes Schiff der Stillen Fahrt (eigene Datei, damit das Menü nicht das ganze Spiel lädt) */
import { isHeavyId, type HeavyId } from './stealthSim';

const KEY = 'x4-sektorbau-stille-schiff';
export function stealthShip(): HeavyId { try { const q = globalThis.localStorage?.getItem(KEY); if (q && isHeavyId(q)) return q; } catch { /* Voreinstellung */ } return 'sturmfregatte'; }
export function setStealthShip(id: HeavyId): void { try { globalThis.localStorage?.setItem(KEY, id); } catch { /* Speicher nicht verfügbar */ } }
