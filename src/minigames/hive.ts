// Einsatz „Ins Innere des Hives“ (Kha'ak): ein gewundener Schlauch von der Einflugöffnung (unten) zum Kern (oben). Hier
// nur die Geometrie, ohne DOM: Mittellinie, Breite, Kernkammer, Schließmuskeln (öffnen und schließen im Takt),
// Kristallsperren an Engstellen und die Einsturzfront der Flucht. Der Schlauch verläuft von unten nach oben; die Wände
// liegen links und rechts der Mittellinie – Kollision waagerecht, die Wände sind nur mäßig geneigt.

export interface HiveGate { y: number; period: number; phase: number }
export interface HiveSpot { y: number; side: -1 | 1 }

export interface HiveTube {
  WW: number;
  WH: number;
  /** Einflugöffnung (unten): Start davor, bei der Flucht dahinter = draußen */
  entryY: number;
  /** Kern: Mitte der Kammer oben */
  coreY: number;
  /** Decke der Kernkammer */
  capY: number;
  /** Mittellinie: Wellen (Weite, Länge, Phase) */
  waves: [number, number, number][];
  /** Breite: Grundbreite, Schwankung, Länge, Phase */
  width: [number, number, number, number];
  gates: HiveGate[];
  /** Engstellen mit Kristallsperre */
  chokes: number[];
  /** Brutsäcke und eingewachsene Türme an den Wänden */
  sacs: HiveSpot[];
  turrets: HiveSpot[];
  /** Schläfer: reglose Kha'ak-Jäger, halb in die Wand gewachsen (erwachen bei Unruhe oder Störung) */
  sleepers: HiveSpot[];
  /** Funde im Gewebe: ein eingewachsenes Split-Wrack mit Logbuch, Kristallnester */
  relics: (HiveSpot & { kind: 'wrack' | 'kristall' })[];
}

/** halbe Breite der Kernkammer und Länge des Übergangs dorthin */
export const HIVE_CHAMBER = 560, HIVE_CHAMBER_RAMP = 520;
/** Engstelle: so schmal (halbe Breite) an einer Kristallsperre */
export const HIVE_CHOKE = 150;
/** Tempo aller Schiffe im Hive (Anteil): langsam und lauernd statt hektisch */
export const HIVE_SLOW = 0.5;
/** Unruhe: Schwellen „unruhig“ und „alarmiert“ (0–100) */
export const UNREST_STIR = 40, UNREST_ALARM = 75;
/** Schließmuskel: Anteil der Breite, um den er sich ganz geschlossen zusammenzieht, und Reichweite längs (σ) */
export const HIVE_GATE_PINCH = 0.88, HIVE_GATE_SPAN = 70;
/** Einsturz: so lang ist die Zone hinter der Front, in der die Wände zusammenrücken */
export const HIVE_COLLAPSE_SPAN = 240;

/** Schlauch anlegen: Länge len (Spielpunkte) von der Öffnung bis zum Kern, Zufall für Windungen und Ausstattung */
export function makeTube(rand: () => number, len = 5200): HiveTube {
  const amp = 200, side = 260 + 620;
  const WW = Math.round(2 * side), top = 700;
  const coreY = top, capY = top - 470, entryY = top + len, WH = entryY + 700;
  const waves: [number, number, number][] = [[amp, 2800, rand() * Math.PI * 2], [60, 1300, rand() * Math.PI * 2]];
  const width: [number, number, number, number] = [235, 55, 900, rand() * Math.PI * 2];
  // Abschnitte von unten nach oben: Ruhe nach dem Einflug, dann Säcke, Sperren, Muskeln und Türme im Wechsel
  const at = (f: number) => Math.round(entryY - f * (entryY - coreY - HIVE_CHAMBER_RAMP - 300));
  const gates: HiveGate[] = [0.42, 0.78].map((f, i) => ({ y: at(f), period: 4.6 + i * 0.6, phase: rand() }));
  // ruhiger Hive: wenige Wachen, dafür Schläfer, die man umfliegen kann, und Funde für Neugierige
  const chokes = [0.3, 0.68].map(at);
  const sacs: HiveSpot[] = [0.5, 0.86].map((f, i) => ({ y: at(f), side: i % 2 ? 1 : -1 }));
  const turrets: HiveSpot[] = [0.6, 0.95].map((f, i) => ({ y: at(f), side: i % 2 ? -1 : 1 }));
  const sleepers: HiveSpot[] = [0.14, 0.22, 0.37, 0.45, 0.55, 0.73, 0.8, 0.9, 0.99].map((f, i) => ({ y: at(f) + Math.round((rand() - 0.5) * 80), side: (i + (rand() < 0.3 ? 1 : 0)) % 2 ? 1 : -1 }));
  const relics: (HiveSpot & { kind: 'wrack' | 'kristall' })[] = [{ y: at(0.33), side: 1, kind: 'kristall' }, { y: at(0.58), side: -1, kind: 'wrack' }, { y: at(0.83), side: 1, kind: 'kristall' }];
  return { WW, WH, entryY, coreY, capY, waves, width, gates, chokes, sacs, turrets, sleepers, relics };
}

/** Mittellinie bei y */
export function tubeCx(t: HiveTube, y: number): number {
  let x = t.WW / 2;
  for (const [a, l, p] of t.waves) x += a * Math.sin((y / l) * Math.PI * 2 + p);
  return x;
}

const smooth = (a: number, b: number, v: number) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

/** halbe Breite ohne Schließmuskeln und Einsturz: Grundbreite, Engstellen, Kernkammer (oben rund geschlossen) */
export function tubeHw0(t: HiveTube, y: number): number {
  const [w0, dw, l, p] = t.width;
  let hw = w0 + dw * Math.sin((y / l) * Math.PI * 2 + p);
  for (const c of t.chokes) hw -= (hw - HIVE_CHOKE) * Math.exp(-(((y - c) / 160) ** 2));
  // Kernkammer: weitet sich auf, oben als Kuppel geschlossen
  const ramp = smooth(t.coreY + HIVE_CHAMBER_RAMP, t.coreY + 120, y);
  hw = hw + (HIVE_CHAMBER - hw) * ramp;
  if (y < t.coreY) { const d = (t.coreY - y) / (t.coreY - t.capY); hw = HIVE_CHAMBER * Math.sqrt(Math.max(0, 1 - d * d)); }
  return Math.max(0, hw);
}

/** Schließmuskel: 0 offen … 1 zu. Zieht sich im Takt zusammen (kurz zu, länger offen), weich an- und abschwellend */
export function gateClose(g: HiveGate, time: number): number {
  const ph = ((time / g.period + g.phase) % 1 + 1) % 1;
  // 0–0,55 offen, 0,55–0,7 schließt, 0,7–0,85 zu, 0,85–1 öffnet
  return ph < 0.55 ? 0 : ph < 0.7 ? smooth(0.55, 0.7, ph) : ph < 0.85 ? 1 : 1 - smooth(0.85, 1, ph);
}

/**
 * wirksame halbe Breite bei y zur Zeit time: mit Schließmuskeln und (Flucht) Einsturz – oberhalb der Front ist alles zu,
 * darunter rücken die Wände über HIVE_COLLAPSE_SPAN hinweg zusammen
 */
export function tubeHw(t: HiveTube, y: number, time: number, collapseY?: number): number {
  let hw = tubeHw0(t, y);
  for (const g of t.gates) { const k = gateClose(g, time); if (k > 0) hw *= 1 - HIVE_GATE_PINCH * k * Math.exp(-(((y - g.y) / HIVE_GATE_SPAN) ** 2)); }
  if (collapseY != null) hw *= smooth(collapseY, collapseY + HIVE_COLLAPSE_SPAN, y);
  return hw;
}

/**
 * Punkt (Radius r) in den Schlauch drücken: waagerecht zwischen die Wände, oben unter die Kuppel, unten nicht durch die
 * Außenhülle (außer open: die Öffnung ist frei, bei der Flucht). hit: Seite der berührten Wand (−1 links, 1 rechts,
 * 0 keine), depth: wie tief er in der Wand steckte
 */
export function tubeClamp(t: HiveTube, x: number, y: number, r: number, hwAt: (y: number) => number, open = false): { x: number; y: number; hit: -1 | 0 | 1; depth: number } {
  let hit: -1 | 0 | 1 = 0, depth = 0;
  if (y < t.capY + r) { depth = t.capY + r - y; y = t.capY + r; hit = 1; }
  if (!open && y > t.entryY - r) { depth = Math.max(depth, y - (t.entryY - r)); y = t.entryY - r; }
  const cx = tubeCx(t, y), hw = Math.max(0, hwAt(y) - r), dx = x - cx;
  if (dx > hw) { depth = Math.max(depth, dx - hw); x = cx + hw; hit = 1; }
  else if (dx < -hw) { depth = Math.max(depth, -hw - dx); x = cx - hw; hit = -1; }
  return { x, y, hit, depth };
}

/** liegt der Punkt im Schlauch (mit Rand r)? Unterhalb der Öffnung ist freier Raum */
export function inTube(t: HiveTube, x: number, y: number, r: number, hwAt: (y: number) => number): boolean {
  if (y > t.entryY) return true;
  if (y < t.capY) return false;
  return Math.abs(x - tubeCx(t, y)) <= Math.max(0, hwAt(y) - r);
}

/** Logbuch aus dem eingewachsenen Split-Wrack (Fund im Hive): je Zeile ein Eintrag */
export const HIVE_LOGS: string[] = [
  [
    'Logbuch Aufklärer „Kreuzotter“, Patrouille Haus Zyarth',
    'Tag 3, 04:10 – Kanal zum Träger stumm. Die Wände werden wärmer, sobald wir die Scheinwerfer abblenden.',
    'Tag 4 – Bordschütze Kesh hat zwei Kha’ak an der Wand gesehen, reglos. Sie reagieren nicht auf Funk. Wir fliegen langsam weiter.',
    'Tag 4, später – Die Öffnung hinter uns ist kleiner geworden. Schub auf ein Drittel. Nicht die Wand berühren.',
  ].join('\n'),
];
