// Bild-Grafiken (Sprites): alle Dateien aus src/assets/sprites/ werden beim Bauen eingebunden und über ihren
// Namen gefunden. Schema: <fraktion>-<schiff>[-ki], z. B. „split-jaeger-s“ (vorab gerendertes 3D-Modell) und
// „split-jaeger-s-ki“ (Bild aus einem KI-Bildgenerator). Fehlt eine Datei, zeichnet das Spiel wie bisher per Code.
import { packedUrl, setImgSrc } from './imgPack';
import { later, track, want } from './ladestand';
const files = import.meta.glob('../assets/sprites/*.{webp,png,jpg}', { eager: true, import: 'default' }) as Record<string, string>;
const URLS = new Map<string, string>();
for (const [path, url] of Object.entries(files)) URLS.set(path.split('/').pop()!.replace(/\.(webp|png|jpg)$/, ''), url);

/** Darstellung: KI-Bild, vorab gerendertes 3D-Modell oder per Code gezeichnet */
export type ShipArt = 'ai' | 'render' | 'vector';
/** Bauart des eigenen Jägers */
export type FighterKind = 'split' | 'argon';

export const FIGHTER_NAME: Record<FighterKind, string> = { split: 'Split-Jäger', argon: 'Argon-Jäger' };

const SUFFIX: Record<ShipArt, string> = { ai: '-ki', render: '', vector: '' };

/**
 * Triebwerksdüsen je Bild (Anteile der Bildbreite, Mitte = 0; y nach unten) und Farbe der Flamme –
 * die Flammen zeichnet das Spiel selbst, damit sie mit dem Schub flackern.
 */
/**
 * Triebwerke je Bild: Lage der Düsen (Anteile), Farbe; w = halbe Düsenöffnung (Anteil der Zeichengröße, sonst 1/22),
 * neck = Breite des Strahlansatzes an der Düse im Verhältnis zur Fahne (sonst 1): schmal ansetzen, dann aufweiten
 */
export interface EngineDef { xs: number[]; y: number; color: string; w?: number; neck?: number }
const ENGINES: Record<string, EngineDef> = {
  // Hegemonie-Zerstörer: zwei große Antriebsgondeln und ein kleiner Hilfsantrieb in der Mitte, kühles Cyan
  'heg-zerstoerer-ki': { xs: [-0.0764, 0, 0.0764], y: 0.49, color: '#7fe8ff' },
  'heg-fregatte-ki': { xs: [-0.097, 0.097], y: 0.445, color: '#7fe8ff' },
  'heg-korvette-ki': { xs: [-0.0648, 0.0648], y: 0.455, color: '#7fe8ff' },
  'heg-jaeger-ki': { xs: [-0.129, 0.129], y: 0.375, color: '#7fe8ff' },
  'heg-bomber-ki': { xs: [-0.163, 0.163], y: 0.469, color: '#7fe8ff' },
  'heg-traeger-ki': { xs: [-0.078, 0, 0.08], y: 0.478, color: '#7fe8ff' },
  'split-jaeger-s': { xs: [-0.041, 0.041], y: 0.435, color: '#ffb070' },
  'split-jaeger-s-ki': { xs: [-0.056, 0.056], y: 0.41, color: '#ff9a4a' },
  'argon-jaeger-s': { xs: [-0.091, 0.091], y: 0.39, color: '#9fe6ff' },
  'argon-jaeger-s-ki': { xs: [-0.093, 0.093], y: 0.425, color: '#7fe8ff' },
  // Pirat: zwei ungleiche Triebwerke
  'pirat-jaeger-s-ki': { xs: [-0.13, 0.095], y: 0.4, color: '#ff7a4a' },
  'pirat-raketenboot-s-ki': { xs: [-0.09, 0.096], y: 0.42, color: '#ff7a4a' },
  'pirat-kanonenboot-s-ki': { xs: [-0.207, 0, 0.198], y: 0.43, color: '#ff7a4a' },
  'pirat-schildtraeger-s-ki': { xs: [-0.275, 0.276], y: 0.43, color: '#ff7a4a' },
  'pirat-traeger-ki': { xs: [-0.113, -0.058, 0, 0.058, 0.113], y: 0.47, color: '#ff9a4a' },
  'xenon-p-ki': { xs: [-0.03, 0.03], y: 0.47, color: '#ff3b4a' },
  'pirat-fregatte-ki': { xs: [-0.163, -0.056, 0.052, 0.164], y: 0.452, color: '#ff7a4a' },
  // Geschützturm: keine Triebwerke
  'pirat-turm-ki': { xs: [], y: 0, color: '#ff7a4a' },
  'xenon-n-ki': { xs: [0], y: 0.37, color: '#ff3b4a' },
  'xenon-m-ki': { xs: [0], y: 0.47, color: '#ff3b4a' },
  'xenon-schirmdrohne-ki': { xs: [0], y: 0.33, color: '#ff3b4a' },
  'xenon-turm-laser-ki': { xs: [], y: 0, color: '#ff3b4a' },
  'xenon-turm-plasma-l-ki': { xs: [], y: 0, color: '#ff6a3d' },
  // großer Xenon K (Boss): zwei Triebwerke am Heck
  'xenon-k-gross-ki': { xs: [-0.09, 0.09], y: 0.46, color: '#ff3b4a' },
  'xenon-k-ki': { xs: [-0.217, -0.115, 0, 0.11, 0.218], y: 0.42, color: '#ff3b4a' },
  // Kha'ak: keine sichtbaren Triebwerke
  'khaak-spaeher-ki': { xs: [], y: 0, color: '#c77dff' },
  'khaak-jaeger-ki': { xs: [], y: 0, color: '#c77dff' },
  'khaak-abfangjaeger-ki': { xs: [], y: 0, color: '#c77dff' },
  'khaak-korvette-ki': { xs: [], y: 0, color: '#c77dff' },
  'khaak-zerstoerer-ki': { xs: [], y: 0, color: '#c77dff' },
  'khaak-brutschiff-ki': { xs: [], y: 0, color: '#c77dff' },
  'khaak-turm-ki': { xs: [], y: 0, color: '#c77dff' },
  'khaak-brutkasten-ki': { xs: [], y: 0, color: '#c77dff' },
  // Split-Militärschiffe (Kampf: dein Schiff)
  'split-jaguar-ki': { xs: [0], y: 0.35, color: '#ff9a4a' },
  'split-asp-ki': { xs: [-0.078, 0.074], y: 0.35, color: '#ff9a4a' },
  'split-balaur-ki': { xs: [-0.153, 0, 0.145], y: 0.38, color: '#ff9a4a' },
  'split-chimera-ki': { xs: [-0.137, -0.082, 0.081, 0.137], y: 0.34, color: '#ff9a4a' },
  'split-dragon-ki': { xs: [0], y: 0.385, color: '#ff9a4a' },
  'split-cobra-ki': { xs: [-0.08, 0, 0.083], y: 0.384, color: '#ff9a4a' },
  'split-wolf-ki': { xs: [-0.124, 0.123], y: 0.389, color: '#ff9a4a' },
  'split-klapperschlange-ki': { xs: [-0.1, 0, 0.1], y: 0.455, color: '#ff9a4a' },
  // Sturmfregatte (Bild 1536 px): zwei Heckantriebsgruppen
  // Öffnung der Düsenglocken etwa 6 % der Bildbreite: Strahl setzt schmal in der Öffnung an und weitet sich dahinter
  'split-sturmfregatte-ki': { xs: [-0.095, 0.096], y: 0.455, color: '#ff9a4a', w: 0.03, neck: 0.55 },
  // Träger (Bild 1 : 4, Anteile der Länge): Flammen im Bild, das Spiel lässt die Spitzen flackern
  'split-raptor-ki': { xs: [-0.022, 0, 0.022], y: 0.456, color: '#ff9a4a' },
  // Miner und Frachter auf der Sektorkarte
  'split-alligator-min-ki': { xs: [-0.059, 0.059], y: 0.37, color: '#ff9a4a' },
  'split-alligator-gas-ki': { xs: [-0.059, 0.059], y: 0.37, color: '#ff9a4a' },
  'split-wyvern-min-ki': { xs: [-0.071, 0, 0.071], y: 0.415, color: '#ff9a4a' },
  'split-wyvern-gas-ki': { xs: [-0.071, 0, 0.071], y: 0.415, color: '#ff9a4a' },
  'split-boa-ki': { xs: [-0.036, 0.036], y: 0.42, color: '#ff9a4a' },
  'split-buffalo-ki': { xs: [-0.071, 0, 0.071], y: 0.415, color: '#ff9a4a' },
  'split-tuatara-ki': { xs: [-0.071, 0, 0.071], y: 0.405, color: '#ff9a4a' },
  'split-tuatara-min-ki': { xs: [-0.125, 0.125], y: 0.43, color: '#ff9a4a' },
};

/** Aussehen eines eigenen Schiffs (shipLook.ts): Schlüssel, Farbe des Triebwerksfeuers, bemalt das Bild */
export interface Look { key: string; jet?: string; paint: (img: HTMLImageElement) => HTMLCanvasElement; /** Türme im selben Farbton (fehlt: unverändert) */ turret?: (img: HTMLImageElement) => HTMLCanvasElement }
let lookOf: (name: string) => Look | null = () => null, lookReady: () => void = () => {};
export function setLooks(of: (name: string) => Look | null, ready: () => void): void { lookOf = of; lookReady = ready; }
const dressed = new Map<string, { key: string; img: HTMLImageElement; done: boolean }>();
/** bemaltes Bild, sobald es fertig ist; vorher das Bild ab Werk mit pending */
function dress(name: string, img: HTMLImageElement, L = lookOf(name)): { img: HTMLImageElement; pending: boolean; jet?: string } {
  if (!L) return { img, pending: false };
  let q = dressed.get(name);
  if (q?.key !== L.key) {
    const old = q?.done ? q.img : img, im = track(new Image()), n = { key: L.key, img: im, done: false }, plain = () => { n.img = img; n.done = true; };
    im.onload = () => { n.done = true; lookReady(); }; im.onerror = plain; dressed.set(name, (q = n));
    // lässt sich das Bild nicht bemalen (Speicher, Sicherheitsregeln), bleibt es wie ab Werk
    try { im.src = L.paint(img).toDataURL('image/png'); } catch { plain(); }
    if (!n.done) { want(im); return { img: old, pending: true, jet: L.jet }; }
  }
  return q.done ? { img: q.img, pending: false, jet: L.jet } : { img, pending: true, jet: L.jet };
}
function engines(name: string, jet: string | undefined, def: EngineDef): EngineDef { const e = ENGINES[name] ?? def; return jet ? { ...e, color: jet } : e; }

export function spriteUrl(id: string): string | undefined {
  if (lookOf(id)) { const im = load(id), q = im && dress(id, im); if (q && !q.pending) return q.img.src; }
  const u = URLS.get(id);
  return u && packedUrl(u);
}

/** Namen aller Bilder, die auf ein Muster passen (z. B. alle Asteroiden) */
export function spriteNames(re: RegExp): string[] {
  return [...URLS.keys()].filter((k) => re.test(k)).sort();
}

export function spriteName(kind: FighterKind, art: ShipArt): string {
  return `${kind}-jaeger-s${SUFFIX[art]}`;
}

function read<T extends string>(key: string, ok: readonly T[], def: T): T {
  try {
    const v = globalThis.localStorage?.getItem(key);
    if (v && (ok as readonly string[]).includes(v)) return v as T;
  } catch {
    /* Speicher nicht verfügbar */
  }
  return def;
}

function write(key: string, v: string): void {
  try {
    globalThis.localStorage?.setItem(key, v);
  } catch {
    /* Speicher nicht verfügbar */
  }
}

let art: ShipArt = read('x4-sektorbau-shipart2', ['ai', 'render', 'vector'] as const, 'ai');
let kind: FighterKind = read('x4-sektorbau-fighter', ['split', 'argon'] as const, 'split');

export function shipArt(): ShipArt {
  return art;
}

export function fighterKind(): FighterKind {
  return kind;
}

export function setShipArt(a: ShipArt, k: FighterKind = kind): void {
  art = a;
  kind = k;
  write('x4-sektorbau-shipart2', a);
  write('x4-sektorbau-fighter', k);
}

const images = new Map<string, HTMLImageElement>();

/** Bild anfordern, ohne darauf zu warten */
function raw(name: string): HTMLImageElement | null {
  const url = URLS.get(name);
  if (!url || typeof Image === 'undefined') return null;
  let img = images.get(name);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    setImgSrc(img, url);
    images.set(name, img);
  }
  return img;
}
function load(name: string): HTMLImageElement | null {
  const img = raw(name);
  if (!img) return null;
  if (img.complete && img.naturalWidth) return img;
  want(img);
  return null;
}

let queued = false;
/** Kampf beginnt: Bilder, die in diesem Kampf vorkommen, sofort (darauf wartet der Ladebalken), alle übrigen danach in Ruhe */
export function preloadSprites(soon?: RegExp): void {
  if (art === 'vector') return;
  if (soon) for (const name of URLS.keys()) if (soon.test(name)) load(name);
  if (!queued) later([...URLS.keys()].map((name) => () => raw(name)));
  queued = true;
}

/** Diese Bilder im Hintergrund holen, vor allen anderen */
export function warmSprites(names: string[]): void {
  if (art !== 'vector') later(names.map((name) => () => raw(name)), true);
}

export interface FighterSprite { img: HTMLImageElement; engines: EngineDef }

/** Bild des eigenen Jägers für die aktuelle Einstellung, sonst null (dann per Code zeichnen) */
export function fighterSprite(): FighterSprite | null {
  if (art === 'vector') return null;
  const name = spriteName(kind, art);
  const img = load(name);
  if (!img) return null;
  return { img, engines: ENGINES[name] ?? { xs: [0], y: 0.42, color: '#ffb070' } };
}

/**
 * Bild eines eigenen Schiffs (Name ohne Endung, z. B. „split-chimera“) in der gewählten Darstellung;
 * fehlt es, das Ersatzbild – und fehlt auch das, null (dann per Code zeichnen).
 */
export function shipSprite(base: string, fallback: string): (FighterSprite & { fallback: boolean; /** Bemalung wird noch vorbereitet */ pending?: boolean }) | null {
  if (art === 'vector') return null;
  for (const [name, fb] of [[base + SUFFIX[art], false], [base + '-ki', false], [fallback + SUFFIX[art], true], [fallback + '-ki', true]] as const) {
    const img = load(name);
    if (img) { const q = dress(name, img); return { img: q.img, pending: q.pending, fallback: fb, engines: engines(name, q.jet, { xs: [0], y: 0.42, color: '#ffb070' }) }; }
  }
  return null;
}

/**
 * Gegner im Kampf-Minispiel: Gegnerart → Bildname (nur KI-Bilder) und Größe im Verhältnis zum Trefferradius.
 * Arten mehrerer Seiten mit gleichem Namen (Boss, Turm) haben ein Präfix: „pirat:“, „xenon:“ bzw. „khaak:“.
 */
const ENEMY_SPRITES: Record<string, { name: string; scale: number; oy?: number }> = {
  jaeger: { name: 'pirat-jaeger-s-ki', scale: 3.6 },
  rakete: { name: 'pirat-raketenboot-s-ki', scale: 3.4 },
  kanone: { name: 'pirat-kanonenboot-s-ki', scale: 3.4 },
  schild: { name: 'pirat-schildtraeger-s-ki', scale: 3.4 },
  // Piratenfregatte: 130 px bei Trefferradius 34; die Türme sitzen auf den Sockeln im Bild (siehe shooter.ts)
  'pirat:boss-mini': { name: 'pirat-fregatte-ki', scale: 3.82 },
  // Piraten-Träger (Boss): Bild 160 px bei Trefferradius 34; sechs Flaktürme auf den Ringsockeln, Startbahn links
  'pirat:boss': { name: 'pirat-traeger-ki', scale: 4.7 },
  // Vierlings-Flak: Drehpunkt ist die Mitte des runden Sockels unter der Bildmitte
  'pirat:turret-flak': { name: 'pirat-turm-flak-ki', scale: 5.3, oy: 0.104 },
  'pirat:turret': { name: 'pirat-turm-ki', scale: 2.4 },
  // Frachter des Piratenkonvois (Einsatz „Überfall“): 110 px bei Trefferradius 22
  cargo: { name: 'frachter-m-ki', scale: 5 },
  n: { name: 'xenon-n-ki', scale: 4.5 },
  m: { name: 'xenon-m-ki', scale: 5 },
  // Xenon P (Fregatte): Bild 88 px bei Trefferradius 22
  p: { name: 'xenon-p-ki', scale: 4 },
  xs: { name: 'xenon-schirmdrohne-ki', scale: 4.2 },
  // Xenon K: Bild 160 px bei Trefferradius 34 (im X4-Maßstab 1,7 km); 8 L- und 14 M-Türme auf den Sockeln (siehe shooter.ts)
  'xenon:boss': { name: 'xenon-k-gross-ki', scale: 4.7 },
  // Xenon-Türme: der runde Sockel ist der Drehpunkt; beim Plasmaturm liegt er unter der Bildmitte (oy)
  'xenon:turret-laser': { name: 'xenon-turm-laser-ki', scale: 4.8 },
  // großer L-Plasmaturm des K: Drehpunkt ist der runde Sockel unten im Bild
  'xenon:turret-plasma': { name: 'xenon-turm-plasma-l-ki', scale: 5.4, oy: 0.138 },
  // M-Türme von K und P: doppelläufiger Laser-Repeater, Drehpunkt ist der runde Sockel unter der Bildmitte
  'xenon:turret-m': { name: 'xenon-turm-repeater-ki', scale: 5, oy: 0.13 },
  // Kha'ak: Späher (Schiff ~13 px, ein Drittel der Mamba), Jäger (~24 px), Abfangjäger (lange Raute), Korvette
  ks: { name: 'khaak-spaeher-ki', scale: 2.25 },
  kj: { name: 'khaak-jaeger-ki', scale: 2.6 },
  ka: { name: 'khaak-abfangjaeger-ki', scale: 3.3 },
  kk: { name: 'khaak-korvette-ki', scale: 3.5 },
  // Brutschiff (Boss, 163 px) und Zerstörer (Großziel, 146 px); Türme und Brutkästen sitzen auf ihren Sockeln (siehe shooter.ts)
  'khaak:boss': { name: 'khaak-brutschiff-ki', scale: 4.8 },
  'khaak:boss-mini': { name: 'khaak-zerstoerer-ki', scale: 4.3 },
  // Hegemonie (neue Fraktion, Arbeitsname): Zerstörer, Bild 1 983 px hoch (quadratisch aufgefüllt), Rumpf 99,6 % der Höhe
  'heg-zerstoerer': { name: 'heg-zerstoerer-ki', scale: 4.7 },
  'heg-fregatte': { name: 'heg-fregatte-ki', scale: 4.7 },
  'heg-korvette': { name: 'heg-korvette-ki', scale: 4.7 },
  'heg-jaeger': { name: 'heg-jaeger-ki', scale: 3.6 },
  'heg-bomber': { name: 'heg-bomber-ki', scale: 3.6 },
  'heg-traeger': { name: 'heg-traeger-ki', scale: 4.7 },
  // Zwillingsgeschütz (M): Drehpunkt ist die Mitte des runden Drehsockels unter der Bildmitte; Sockel 63 % der Bildbreite
  'turret-splitter': { name: 'heg-turm-zwilling-ki', scale: 2 / 0.628, oy: 0.1775 },
  // XL-Drillingsturm: Drehpunkt in der Mitte des Gehäuses (Bild 1 536, Punkt 769 / 1 150), Gehäuse 63,6 % der Bildbreite
  'turret-xl': { name: 'heg-turm-xl-ki', scale: 2 / 0.636, oy: (1150 - 768) / 1536 },
  'turret-lgun': { name: 'heg-turm-l-ki', scale: 2 / (684 / 1402), oy: (1060 - 701) / 1402 },
  // Kyon-Turm: Drehpunkt ist die runde Scheibe unter der Bildmitte
  'khaak:turret-laser': { name: 'khaak-turm-ki', scale: 3.1, oy: 0.07 },
  'khaak:turret-brut': { name: 'khaak-brutkasten-ki', scale: 2.3 },
};

/** Bild eines Gegners, falls vorhanden und Bilder eingeschaltet (sonst null: Neon-Zeichnung) */
export function enemySprite(kind: string, side: 'pirat' | 'xenon' | 'khaak' | 'heg' = 'pirat'): (FighterSprite & { scale: number; oy: number }) | null {
  const def = ENEMY_SPRITES[`${side}:${kind}`] ?? ENEMY_SPRITES[kind];
  if (!def || art === 'vector') return null;
  const img = load(def.name);
  if (!img) return null;
  return { img, scale: def.scale, oy: def.oy ?? 0, engines: ENGINES[def.name] ?? { xs: [0], y: 0.42, color: '#ff7a4a' } };
}

/** Geschoss-Bild (z. B. Piratenrakete), falls vorhanden und Bilder eingeschaltet */
export function projectileSprite(name: string): HTMLImageElement | null {
  return art === 'vector' ? null : load(name);
}

// ---- Split-Türme (KI-Bilder) mit Farbabgleich zum Schiffsrumpf ----

/**
 * Typischer Rumpfton der Schiffsbilder (Mittel der roten Panzerplatten, gemessen) – danach werden die Türme ausgesucht:
 * die Dragon ist knallig rot, Cobra, Balaur und Mamba gedeckter.
 */
const HULL: Record<string, [number, number, number]> = {
  'split-jaguar': [150, 64, 32], 'split-asp': [163, 58, 28], 'split-balaur': [127, 62, 43], 'split-chimera': [185, 64, 40],
  'split-dragon': [193, 51, 39], 'split-cobra': [140, 63, 42], 'split-klapperschlange': [178, 56, 34], 'split-sturmfregatte': [150, 58, 40], 'split-jaeger-s': [133, 65, 38],
  'split-raptor': [112, 44, 38],
};

/**
 * Turmbilder im Spiel (weitere Varianten liegen in grafik-vorrat/tuerme/ und werden bei Bedarf hierher zurückgeholt).
 * Turmart, gemessener Rotton, Drehpunkt (Mitte des runden Sockels, Anteile des Bilds) und Durchmesser
 * des Sockels (Anteil der Bildbreite). Das Rohr zeigt im Bild nach oben.
 */
const TURRET_ART: { name: string; type: string; rgb: [number, number, number]; px: number; py: number; d: number; /** Rohrmündungen im Bild (Anteile, Schussreihenfolge) */ muzzles?: [number, number][] }[] = [
  { name: 'split-turm-puls-mittel-ki', type: 'puls', rgb: [138, 55, 39], px: 0.5, py: 0.658, d: 0.5 },
  { name: 'split-turm-puls-hell-ki', type: 'puls', rgb: [182, 59, 37], px: 0.5, py: 0.62, d: 0.54 },
  { name: 'split-turm-neutron-mittel2-ki', type: 'neutron', rgb: [141, 61, 44], px: 0.5, py: 0.576, d: 0.66 },
  { name: 'split-turm-neutron-hell-ki', type: 'neutron', rgb: [185, 51, 28], px: 0.5, py: 0.615, d: 0.67 },
  { name: 'split-turm-tau-mittel-ki', type: 'tau', rgb: [152, 56, 40], px: 0.5, py: 0.64, d: 0.54 },
  { name: 'split-turm-tau-hell-ki', type: 'tau', rgb: [196, 52, 28], px: 0.5, py: 0.563, d: 0.72 },
  { name: 'split-turm-plasma-mittel-ki', type: 'plasma', rgb: [145, 58, 41], px: 0.5, py: 0.657, d: 0.54 },
  { name: 'split-turm-plasma-hell-ki', type: 'plasma', rgb: [190, 52, 30], px: 0.5, py: 0.6, d: 0.7 },
  { name: 'split-turm-boson-mittel-ki', type: 'boson', rgb: [142, 63, 48], px: 0.5, py: 0.75, d: 0.35 },
  { name: 'split-turm-boson-hell-ki', type: 'boson', rgb: [194, 44, 26], px: 0.5, py: 0.694, d: 0.51 },
  // Raketen-Vierling (M): dreht um die Mitte des runden Sockels unter dem Gehäuse; etwas breiter als der Sockel
  { name: 'split-turm-rakete-ki', type: 'rakete', rgb: [150, 55, 45], px: 0.5, py: 0.61, d: 0.36 },
  // Flakturm: vier Rohre im Block, Munitionskästen links und rechts; ein Bild für alle Rumpftöne
  // Mündungen der vier Rohre (gemessen), gefeuert wird über Kreuz: außen links, innen rechts, innen links, außen rechts
  { name: 'split-turm-flak-ki', type: 'flak', rgb: [150, 58, 44], px: 0.5, py: 0.6, d: 0.7, muzzles: [[0.388, 0.015], [0.537, 0.015], [0.463, 0.015], [0.612, 0.015]] },
  // Raketensilo (L): fest im Rumpf, Mitte des Bilds auf dem Sockel, so breit wie der Sockel
  { name: 'split-lturm-silo-ki', type: 'silo', rgb: [140, 60, 50], px: 0.5, py: 0.5, d: 0.54 },
  // Hetzer (M, eigener Entwurf): Drehkranz unter dem Gehäuse (Kreis x 255–1000 von 1254), zwei Läufe – abwechselnd
  { name: 'split-turm-hetzer-ki', type: 'hetzer', rgb: [150, 58, 44], px: 0.5, py: 0.695, d: 0.594, muzzles: [[0.437, 0.012], [0.557, 0.012]] },
  // Schlächter (L, eigener Entwurf): Drehkranz-Ring x 84–1170, Mitte (627, 663); ein Strahlaustritt vorn am Strahlkopf
  { name: 'split-lturm-schlaechter-ki', type: 'schlaechter', rgb: [150, 58, 44], px: 0.5, py: 0.529, d: 0.866, muzzles: [[0.5, 0.036]] },
];

/** Name des Turmbilds, dessen Farbe am besten zum Rumpf des Schiffs passt (ohne Laden – auch für Tests) */
export function turretArtName(type: string, shipBase: string): string | null {
  const hull = HULL[shipBase] ?? HULL['split-jaeger-s'];
  // Strahlenturm: noch ohne eigenes Bild – schlankes Rohr wie der Pulsturm
  if (type === 'strahl') type = 'puls';
  let best: string | null = null, bd = Infinity;
  for (const t of TURRET_ART) {
    if (t.type !== type) continue;
    const d = Math.hypot(t.rgb[0] - hull[0], t.rgb[1] - hull[1], t.rgb[2] - hull[2]);
    if (d < bd) { bd = d; best = t.name; }
  }
  return best;
}

/**
 * Rohrmündungen eines Turms relativ zum Drehpunkt, in Vielfachen der Bildbreite: [seitlich (rechts +), nach vorn]; null,
 * wenn das Bild keine hat. Ohne Laden – gilt auch in Tests und in der Vektordarstellung (dann aus der Turmmitte).
 */
export function turretMuzzles(type: string, shipBase: string): { pts: [number, number][]; d: number } | null {
  if (art === 'vector') return null;
  const def = TURRET_ART.find((t) => t.name === turretArtName(type, shipBase));
  return def?.muzzles ? { pts: def.muzzles.map(([u, v]) => [u - def.px, def.py - v]), d: def.d } : null;
}

/** Turmbild passend zum Schiff (Drehpunkt und Sockeldurchmesser als Anteile), sonst null (dann per Code zeichnen) */
export function turretSprite(type: string, shipBase: string): { img: HTMLImageElement; px: number; py: number; d: number } | null {
  if (art === 'vector') return null;
  const name = turretArtName(type, shipBase);
  const def = TURRET_ART.find((t) => t.name === name);
  const raw = name ? load(name) : null, L = raw && lookOf(`${shipBase}-ki`);
  const img = raw && L?.turret ? dress(`${name}|${shipBase}`, raw, { key: L.key.split('-')[0], paint: L.turret }).img : raw;
  return img && def ? { img, px: def.px, py: def.py, d: def.d } : null;
}

// ---- Eigene Schiffe auf der Sektorkarte (Miner, Frachter) ----

/** Schiffsklasse → KI-Bild (Bug oben); fehlt eins, zeichnet die Karte den Umriss */
const MAP_SHIPS: Record<string, string> = {
  alligator_min: 'split-alligator-min-ki',
  alligator_gas: 'split-alligator-gas-ki',
  wyvern_min: 'split-wyvern-min-ki',
  wyvern_gas: 'split-wyvern-gas-ki',
  boa: 'split-boa-ki',
  buffalo: 'split-buffalo-ki',
  tuatara: 'split-tuatara-ki',
  tuatara_min: 'split-tuatara-min-ki',
  // Kampfschiffe: dieselben Bilder wie im Kampf-Minispiel (Mamba = Split-Jäger)
  jaguar: 'split-jaguar-ki',
  mamba: 'split-jaeger-s-ki',
  asp: 'split-asp-ki',
  balaur: 'split-balaur-ki',
  chimera: 'split-chimera-ki',
  dragon: 'split-dragon-ki',
  cobra: 'split-cobra-ki',
  // Großkampfschiffe: dieselben Bilder wie im Kampf (der Raptor ist ein schmales Hochformat-Bild)
  rattlesnake: 'split-klapperschlange-ki',
  raptor: 'split-raptor-ki',
  sturmfregatte: 'split-sturmfregatte-ki',
  // Beuteschiffe des Schweren Gefechts
  beute_rate: 'pirat-fregatte-ki', beute_richtmass: 'heg-korvette-ki', beute_senkblei: 'heg-fregatte-ki',
};

/** Bild-URL einer Schiffsklasse (für Listen und Kopfbilder), sonst undefined */
export function classSpriteUrl(cls: string): string | undefined {
  const name = MAP_SHIPS[cls];
  return name ? spriteUrl(name) : undefined;
}

/** Bild einer Schiffsklasse für die Karte, sonst null */
export function mapShipSprite(cls: string): FighterSprite | null {
  const name = MAP_SHIPS[cls];
  if (!name || art === 'vector') return null;
  const img = load(name);
  if (!img) return null;
  const q = dress(name, img);
  return { img: q.img, engines: engines(name, q.jet, { xs: [0], y: 0.42, color: '#ff9a4a' }) };
}

// ---- Stationen: Modulbilder ----

/**
 * Stationskerne je Bauform (passend zu den Trägern am Kern): Ring und Block – Stern mit sechs Armen;
 * Dreistern – Y-Kern mit drei Armen; Rückgrat – länglicher Kern mit zwei Enden. Je Bauform mehrere Farbvarianten,
 * Auswahl je Station fest über ihre Kennung. Im Bild zeigt ein Arm nach oben.
 */
const STATION_CORES: Record<string, string[]> = {
  ring: ['split-station-kern-hell-ki', 'split-station-kern-mittel-ki', 'split-station-kern-kasten-ki', 'split-station-kern-kasten-hell-ki'],
  block: ['split-station-kern-hell-ki', 'split-station-kern-mittel-ki', 'split-station-kern-kasten-ki', 'split-station-kern-kasten-hell-ki'],
  tri: ['split-station-kern-tri-ki', 'split-station-kern-tri-hell-ki'],
  spine: ['split-station-kern-rueckgrat-ki'],
};

/** Bild des Stationskerns für Bauform und Station (Zahl aus ihrer Kennung), sonst null (dann Symbol) */
export function stationCoreSprite(style: string, seed: number): HTMLImageElement | null {
  const list = STATION_CORES[style] ?? [];
  if (art === 'vector' || !list.length) return null;
  return load(list[seed % list.length]);
}

/**
 * Modulbilder: länglich, Anschlüsse oben und unten (zum Kern / nach außen) sowie mittig an beiden Längsseiten
 * (Ringträger zu den Nachbarn). Inhalt mittig, von Anschluss zu Anschluss 95 % der Bildhöhe.
 */
const MODULE_ART: Record<string, string[]> = {
  smelter: ['split-modul-raffinerie-ki'],
  chem: ['split-modul-gas-ki'],
  fab: ['split-modul-bauteile-ki'],
  arms: ['split-modul-produktion-ki', 'split-modul-produktion-hell-ki'],
  solar: ['split-modul-solar-ki'],
  bio: ['split-modul-bio-ki'],
  dock: ['split-dock-ki'],
  habitat: ['split-habitat-ki'],
  defence: ['split-verteidigung-ki'],
  pier: ['split-pier-ki'],
  yard_M: ['split-werft-m-ki'],
  yard_L: ['split-werft-l-ki'],
  yard_XL: ['split-werft-xl-ki'],
  Container: ['split-lager-container-ki'],
  Solid: ['split-lager-erz-ki'],
  Liquid: ['split-lager-gas-ki'],
};

/** Bild-URL eines Moduls nach Bauart (für Listen und Kacheln), sonst undefined */
export function moduleSpriteUrl(kind: string): string | undefined {
  const name = kind === 'core' ? 'split-station-kern-hell-ki' : MODULE_ART[kind]?.[0];
  return name ? spriteUrl(name) : undefined;
}

/** Bild eines Moduls nach Bauart (Produktionsart oder Lagertyp), sonst null (dann Neon-Zeichnung) */
export function moduleSprite(kind: string, seed: number): HTMLImageElement | null {
  const list = MODULE_ART[kind];
  if (art === 'vector' || !list) return null;
  return load(list[seed % list.length]);
}
