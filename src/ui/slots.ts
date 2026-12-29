// Mehrere Spielstände nebeneinander. Das laufende Spiel liegt wie bisher im Speicher des Browsers (Einträge „x4-sektorbau…“).
// Jedes Spiel hat dazu einen Platz in einer eigenen IndexedDB: Name, Kurzangaben, Bild und alle Einträge seines Fortschritts.
// Wechseln heißt: laufendes Spiel auf seinen Platz schreiben, Einträge des anderen einsetzen, Seite neu laden.
// Einstellungen des Geräts (Ton, Steuerung, Anzeige) gehören zu keinem Spiel und bleiben beim Wechseln stehen.
import { PREFIX, parseBackup, type BackupData } from './backup';
import { deserialize, SAVE_KEY } from '../engine/state';
import type { GameState } from '../engine/types';

/** Welches Spiel gerade läuft (steht mit in jeder Sicherung, so findet sie ihren Platz wieder) */
export const SLOT_KEY = 'x4-sektorbau-spielstand';

/** Einstellungen des Geräts. Alles andere mit „x4-sektorbau“ gilt als Fortschritt und wechselt mit dem Spiel */
export const DEVICE_KEYS: readonly string[] = [
  // Ton, Bild, Oberfläche
  'audio', 'sound', 'musikeffekte', 'vollbild', 'hud', 'hud-stil', 'flugplan-stil', 'flugplan-ansicht', 'effects', 'labels', 'bg', 'bgpick', 'icons', 'incmin', 'objmin', 'layers', 'intro', 'intro-aus', 'prolog', 'prolog-fertig', 'shipart2', 'fighter',
  'stationslicht', 'feedback-entwurf',
  // Kampf: Steuerung, Kamera, Anzeige
  'steuerung', 'steuerwahl', 'sticks', 'tasten', 'lenkachse', 'feuerart', 'kamera', 'kampf-dreh', 'kampfzoom', 'stille-kamera', 'feindanzeige', 'massstab', 'funk', 'duell-film', 'messen',
  // zuletzt gewählte Einstellungen im Simulator
  'wellen', 'stille', 'duell-gegner', 'duell-geleit', 'duell-lage',
  // Werkzeuge zum Ausprobieren
  'dev-alles', 'gegnerstaerke', 'brut-test', 'nebel-test', 'umgebung-test', 'hegemonie-test', 'fraktionen-feinde', 'mods-aus', 'kulisse-blass',
].map((k) => `${PREFIX}-${k}`);
const DEVICE = new Set(DEVICE_KEYS);

export interface SlotIdent { id: string; name: string; created: number }
export interface SlotInfo { day: number; credits: number; chapter: number; stations: number; ships: number }
export interface Slot extends SlotIdent {
  /** zuletzt geschrieben (ms seit 1970) */
  saved: number;
  info: SlotInfo;
  /** Bild der größten Station (JPEG als Text), fehlt am Spielanfang */
  pic?: string;
  keys: Record<string, string>;
}
export type SlotMeta = Omit<Slot, 'keys'>;

type KV = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>;

const entries = (storage: KV): string[] => Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k): k is string => !!k?.startsWith(PREFIX));

/** Fortschritt des laufenden Spiels, ohne Einstellungen des Geräts */
export function progressOf(storage: KV): Record<string, string> {
  const o: Record<string, string> = {};
  for (const k of entries(storage)) { const v = storage.getItem(k); if (!DEVICE.has(k) && v != null) o[k] = v; }
  return o;
}

/**
 * Fortschritt austauschen; Einstellungen bleiben stehen und werden nur ergänzt, wo noch keine sind (neues Gerät).
 * Reicht der Platz nicht, steht danach wieder alles wie vorher und der Fehler geht weiter.
 */
export function applyProgress(storage: KV, keys: Record<string, string>): void {
  const before = progressOf(storage);
  for (const k of Object.keys(before)) storage.removeItem(k);
  const added: string[] = [];
  try {
    for (const [k, v] of Object.entries(keys)) {
      if (!k.startsWith(PREFIX) || (DEVICE.has(k) && storage.getItem(k) != null)) continue;
      storage.setItem(k, v);
      added.push(k);
    }
  } catch (e) {
    for (const k of added) storage.removeItem(k);
    for (const [k, v] of Object.entries(before)) storage.setItem(k, v);
    throw e;
  }
}

function identFrom(text: string | null | undefined): SlotIdent | null {
  try {
    const q = JSON.parse(text ?? 'null') as Partial<SlotIdent> | null;
    return q && typeof q.id === 'string' && q.id ? { id: q.id, name: String(q.name || 'Spiel'), created: Number(q.created) || Date.now() } : null;
  } catch { return null; }
}
export const readIdent = (storage: KV): SlotIdent | null => { try { return identFrom(storage.getItem(SLOT_KEY)); } catch { return null; } };
export const identOf = (keys: Record<string, string>): SlotIdent | null => identFrom(keys[SLOT_KEY]);
export function writeIdent(storage: KV, q: SlotIdent): void { try { storage.setItem(SLOT_KEY, JSON.stringify({ id: q.id, name: q.name, created: q.created })); } catch { /* bleibt bis zum Neuladen im Kopf */ } }

/** Spiele aus der Zeit, als es nur einen Spielstand gab, und ihre Sicherungen gehören alle auf diesen Platz */
export const FIRST_ID = 's1';
export const newId = (now = Date.now()): string => `s${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** nächster freier Name: Spiel 1, Spiel 2 … */
export function nextName(names: string[]): string {
  let n = 1;
  while (names.includes(`Spiel ${n}`)) n++;
  return `Spiel ${n}`;
}
/** Name, den es in der Liste noch nicht gibt: „Spiel 1“ → „Spiel 1 (2)“ */
export function freeName(name: string, names: string[]): string {
  const base = name.trim().slice(0, 40) || 'Spiel';
  if (!names.includes(base)) return base;
  let n = 2;
  while (names.includes(`${base} (${n})`)) n++;
  return `${base} (${n})`;
}

export function infoOf(s: GameState): SlotInfo {
  return { day: Math.floor(s.time / 86400) + 1, credits: Math.round(s.credits), chapter: (s.story?.index ?? 0) + 1, stations: s.stations.length, ships: s.ships.length };
}

// ---------- Speicherdatei ----------

/** Inhalt der Speicherdatei: eine vollständige Sicherung samt Name und Bild. Ältere Fassungen des Spiels lesen sie auch */
export function fileText(slot: Slot, device: Record<string, string>, label: string): string {
  const b: BackupData & { name: string; pic?: string } = { format: 'x4-sektorbau-sicherung', version: 1, created: slot.saved, label, name: slot.name, pic: slot.pic, keys: { ...device, ...slot.keys } };
  return JSON.stringify(b);
}
export function deviceOf(storage: KV): Record<string, string> {
  const o: Record<string, string> = {};
  for (const k of entries(storage)) { const v = storage.getItem(k); if (DEVICE.has(k) && v != null) o[k] = v; }
  return o;
}
/** Dateiname, mit dem jedes Gerät zurechtkommt: X4-Sektorbau_Spiel-1_Tag-22.json */
export function fileName(slot: Pick<Slot, 'name' | 'info'>): string {
  const n = slot.name.replace(/[ÄÖÜäöüß]/g, (c) => ({ Ä: 'Ae', Ö: 'Oe', Ü: 'Ue', ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c]!).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `X4-Sektorbau_${n || 'Spiel'}_Tag-${slot.info.day}.json`;
}

/**
 * Speicherdatei, ältere Sicherung oder ein alter Spielstand allein → Spiel mit neuem Platz (ersetzt nie ein vorhandenes).
 * null, wenn der Text kein Spielstand ist.
 */
export function readFile(text: string, names: string[], now = Date.now()): Slot | null {
  const t = text.trim();
  const b = parseBackup(t);
  const keys: Record<string, string> = b ? { ...b.keys } : { [SAVE_KEY]: t };
  if (!keys[SAVE_KEY]) return null;
  let s: GameState;
  try { s = deserialize(keys[SAVE_KEY]); } catch { return null; }
  let extra: { name?: unknown; pic?: unknown } = {};
  if (b) extra = JSON.parse(t) as typeof extra;
  const from = identOf(keys);
  const id: SlotIdent = { id: newId(now), name: freeName(typeof extra.name === 'string' ? extra.name : from?.name ?? 'Spiel aus Datei', names), created: from?.created ?? b?.created ?? now };
  keys[SLOT_KEY] = JSON.stringify(id);
  // nur echte Bilddaten übernehmen: das Bild kommt aus einer fremden Datei und landet in der Seite
  const pic = typeof extra.pic === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(extra.pic) ? extra.pic : undefined;
  return { ...id, saved: b?.created ?? s.savedAt ?? now, info: infoOf(s), pic, keys };
}

// ---------- Ablage in IndexedDB ----------

const DB = 'x4-sektorbau-spielstaende', STORE = 'platz';
let dbp: Promise<IDBDatabase | null> | null = null;
function db(): Promise<IDBDatabase | null> {
  return (dbp ??= new Promise((ok) => {
    try {
      if (typeof indexedDB === 'undefined') { ok(null); return; }
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }); };
      r.onsuccess = () => ok(r.result);
      r.onerror = r.onblocked = () => ok(null);
    } catch { ok(null); }
  }));
}
/** Führt einen Schritt aus und wartet, bis er wirklich auf dem Gerät liegt (nicht nur angenommen ist) */
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  const d = await db();
  if (!d) throw new Error('kein Speicher');
  return new Promise((ok, fail) => {
    const t = d.transaction(STORE, mode), r = f(t.objectStore(STORE));
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => fail(t.error ?? r.error);
  });
}

export const slotsAvailable = async (): Promise<boolean> => (await db()) != null;
export async function getSlot(id: string): Promise<Slot | null> { try { return (await run('readonly', (s) => s.get(id) as IDBRequest<Slot | undefined>)) ?? null; } catch { return null; } }
/** alle Spiele, das zuletzt gespielte zuerst */
export async function listSlots(): Promise<SlotMeta[]> {
  try {
    const all = (await run('readonly', (s) => s.getAll() as IDBRequest<Slot[]>)) ?? [];
    return all.map(({ keys: _, ...m }) => m).sort((a, b) => b.saved - a.saved);
  } catch { return []; }
}
/**
 * Eintrag ändern: Lesen und Schreiben in einem einzigen Schritt. Zwei Speichervorgänge kurz nacheinander können sich so nichts
 * wegnehmen (vorher schrieb der eine ohne Bild über den anderen mit Bild).
 */
async function change(id: string, f: (old: Slot | undefined) => Slot | null): Promise<boolean> {
  const d = await db();
  if (!d) return false;
  return new Promise((ok) => {
    try {
      const t = d.transaction(STORE, 'readwrite'), s = t.objectStore(STORE), r = s.get(id) as IDBRequest<Slot | undefined>;
      let wrote = false;
      r.onsuccess = () => { const q = f(r.result); if (q) { s.put(q); wrote = true; } };
      t.oncomplete = () => ok(wrote);
      t.onerror = t.onabort = () => ok(false);
    } catch { ok(false); }
  });
}
/** Spiel auf seinen Platz schreiben; ohne neues Bild bleibt das alte */
export const putSlot = (q: Slot): Promise<boolean> => change(q.id, (old) => (!q.pic && old?.pic ? { ...q, pic: old.pic } : q));
export const renameSlot = (id: string, name: string): Promise<boolean> => change(id, (q) => (q ? { ...q, name, keys: { ...q.keys, [SLOT_KEY]: JSON.stringify({ id, name, created: q.created }) } } : null));
export async function dropSlot(id: string): Promise<boolean> { try { await run('readwrite', (s) => s.delete(id)); return true; } catch { return false; } }
