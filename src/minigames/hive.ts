// Einsatz „Ins Innere des Hives“ (Kha'ak): ein gewundener Schlauch von der Einflugöffnung (unten) zum Kern (oben). Hier
// nur die Geometrie, ohne DOM: Mittellinie, Breite, Kernkammer, Schließmuskeln (öffnen und schließen im Takt),
// Kristallsperren an Engstellen und die Einsturzfront der Flucht. Der Schlauch verläuft von unten nach oben; die Wände
// liegen links und rechts der Mittellinie – Kollision waagerecht, die Wände sind nur mäßig geneigt.

export interface HiveGate { y: number; period: number; phase: number }
export interface HiveSpot { y: number; side: -1 | 1 }
/**
 * Seitenkammer: Ausbuchtung einer Wand (Mitte y, Seite, Tiefe, halbe Höhe). locked: hinter einer Membran, die sich erst
 * öffnet, wenn die drei Leuchtknoten davor in der richtigen Reihenfolge getroffen sind. content: Schläfernest, Sporenwolke
 * oder (verschlossen) ein Fund
 */
export interface HivePocket { y: number; side: -1 | 1; depth: number; r: number; locked: boolean; content: 'nest' | 'spore' | 'secret' }
/** Fund: Logbuch-Fragment (Nummer) oder Kristallnest; in einer Kammer (pocket) oder an der Wand des Hauptschlauchs */
export interface HiveRelic { y: number; side: -1 | 1; kind: 'log' | 'kristall'; log?: number; pocket?: number }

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
  /** Funde: Logbuch-Fragmente der „Kreuzotter“ (das letzte nahe dem Kern) und Kristallnester */
  relics: HiveRelic[];
  /** Seitenkammern */
  pockets: HivePocket[];
  /** Sporenwolken: dämpfen die Unruhe (Lage: y, Seite, Tiefe in die Kammer bzw. 0 = Hauptschlauch) */
  spores: { y: number; side: -1 | 1; pocket?: number }[];
  /** Leuchtknoten vor der verschlossenen Kammer: Reihenfolge, in der sie getroffen werden müssen (Index je Knoten) */
  nodeOrder: number[];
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
/** Atmen der Wände (Anteil der Breite) */
export const HIVE_BREATH = 0.035;
/** Einsturz: so lang ist die Zone hinter der Front, in der die Wände zusammenrücken */
export const HIVE_COLLAPSE_SPAN = 240;

/** Anzahl der Logbuch-Fragmente */
export const HIVE_FRAGMENTS = 5;

/**
 * Schlauch anlegen: Länge len (Spielpunkte) von der Öffnung bis zum Kern (ohne Angabe zufällig 4 800–5 800), Zufall für
 * Windungen, Lage der Kammern, Wachen und Funde – jeder Flug ist anders
 */
export function makeTube(rand: () => number, len = 4800 + Math.round(rand() * 1000)): HiveTube {
  const amp = 200, half = 260 + 620;
  const WW = Math.round(2 * half), top = 700;
  const coreY = top, capY = top - 470, entryY = top + len, WH = entryY + 700;
  const waves: [number, number, number][] = [[amp, 2800, rand() * Math.PI * 2], [60, 1300, rand() * Math.PI * 2]];
  const width: [number, number, number, number] = [235, 55, 900, rand() * Math.PI * 2];
  // Abschnitte von unten nach oben: Ruhe nach dem Einflug, dann Säcke, Sperren, Muskeln und Türme im Wechsel
  const at = (f: number) => Math.round(entryY - f * (entryY - coreY - HIVE_CHAMBER_RAMP - 300));
  const jit = (f: number, d = 0.03) => f + (rand() - 0.5) * 2 * d;
  const side = (): -1 | 1 => (rand() < 0.5 ? -1 : 1);
  const gates: HiveGate[] = [jit(0.42), jit(0.8)].map((f, i) => ({ y: at(f), period: 4.6 + i * 0.6, phase: rand() }));
  // ruhiger Hive: wenige Wachen, dafür Schläfer, die man umfliegen kann, Kammern und Funde für Neugierige
  const chokes = [jit(0.3), jit(0.68)].map(at);
  const sacs: HiveSpot[] = [jit(0.5), jit(0.88)].map((f) => ({ y: at(f), side: side() }));
  const turrets: HiveSpot[] = [jit(0.6), jit(0.96, 0.01)].map((f) => ({ y: at(f), side: side() }));
  const sleepers: HiveSpot[] = [0.14, 0.24, 0.37, 0.46, 0.56, 0.73, 0.82, 0.9, 0.99].map((f) => ({ y: at(jit(f, 0.02)), side: side() }));
  // drei Seitenkammern zwischen Sperren und Muskeln: ein Schläfernest, eine Sporenkammer, eine verschlossene
  const kinds: HivePocket['content'][] = ['nest', 'spore', 'secret'];
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  const pockets: HivePocket[] = [jit(0.2, 0.02), jit(0.53, 0.02), jit(0.74, 0.02)].map((f, i) => ({ y: at(f), side: side(), depth: 200 + rand() * 70, r: 190 + rand() * 40, locked: kinds[i] === 'secret', content: kinds[i] }));
  const pk = (c: HivePocket['content']) => pockets.findIndex((p) => p.content === c);
  // Fragmente: am Anfang, im Schläfernest, in der verschlossenen Kammer, in der Sporenkammer, das letzte nahe dem Kern
  const relics: HiveRelic[] = [
    { y: at(jit(0.08, 0.02)), side: side(), kind: 'log', log: 0 },
    { y: pockets[pk('nest')].y, side: pockets[pk('nest')].side, kind: 'log', log: 1, pocket: pk('nest') },
    { y: pockets[pk('secret')].y, side: pockets[pk('secret')].side, kind: 'log', log: 2, pocket: pk('secret') },
    { y: pockets[pk('spore')].y - 60, side: pockets[pk('spore')].side, kind: 'log', log: 3, pocket: pk('spore') },
    { y: coreY + 330, side: side(), kind: 'log', log: 4 },
    { y: at(jit(0.34, 0.02)), side: side(), kind: 'kristall' },
    { y: pockets[pk('secret')].y + 70, side: pockets[pk('secret')].side, kind: 'kristall', pocket: pk('secret') },
  ];
  const spores = [{ y: pockets[pk('spore')].y + 40, side: pockets[pk('spore')].side, pocket: pk('spore') }, { y: at(jit(0.64, 0.02)), side: side() }];
  const nodeOrder = [0, 1, 2];
  for (let i = 2; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [nodeOrder[i], nodeOrder[j]] = [nodeOrder[j], nodeOrder[i]]; }
  return { WW, WH, entryY, coreY, capY, waves, width, gates, chokes, sacs, turrets, sleepers, relics, pockets, spores, nodeOrder };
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
  // die Wände atmen: weiten und verengen sich langsam um wenige Prozent
  let hw = tubeHw0(t, y) * (1 + HIVE_BREATH * Math.sin(time * 0.9 + y * 0.004));
  for (const g of t.gates) { const k = gateClose(g, time); if (k > 0) hw *= 1 - HIVE_GATE_PINCH * k * Math.exp(-(((y - g.y) / HIVE_GATE_SPAN) ** 2)); }
  if (collapseY != null) hw *= smooth(collapseY, collapseY + HIVE_COLLAPSE_SPAN, y);
  return hw;
}

/** Ausbuchtung einer Seitenkammer an dieser Wand bei y (0 = keine) */
export function pocketExtra(p: HivePocket, y: number): number {
  const d = (y - p.y) / p.r;
  return Math.abs(d) >= 1 ? 0 : p.depth * Math.pow(1 - d * d, 0.6);
}

/**
 * halbe Breite einer Seite (−1 links, 1 rechts) mit Seitenkammern: open(i) – ist Kammer i offen (verschlossene zählen
 * für die Kollision erst, wenn ihre Membran offen ist; gezeichnet werden sie immer, hinter der Membran)
 */
export function tubeSide(t: HiveTube, y: number, side: -1 | 1, time: number, collapseY: number | undefined, open: (i: number) => boolean): number {
  let hw = tubeHw(t, y, time, collapseY), ex = 0;
  for (const [i, p] of t.pockets.entries()) if (p.side === side && open(i)) ex = Math.max(ex, pocketExtra(p, y));
  if (ex > 0 && collapseY != null) ex *= smooth(collapseY, collapseY + HIVE_COLLAPSE_SPAN, y);
  return hw + ex;
}

/**
 * Punkt (Radius r) in den Schlauch drücken: waagerecht zwischen die Wände, oben unter die Kuppel, unten nicht durch die
 * Außenhülle (außer open: die Öffnung ist frei, bei der Flucht). hit: Seite der berührten Wand (−1 links, 1 rechts,
 * 0 keine), depth: wie tief er in der Wand steckte
 */
export function tubeClamp(t: HiveTube, x: number, y: number, r: number, hwAt: (y: number, side: -1 | 1) => number, open = false): { x: number; y: number; hit: -1 | 0 | 1; depth: number } {
  let hit: -1 | 0 | 1 = 0, depth = 0;
  if (y < t.capY + r) { depth = t.capY + r - y; y = t.capY + r; hit = 1; }
  if (!open && y > t.entryY - r) { depth = Math.max(depth, y - (t.entryY - r)); y = t.entryY - r; }
  const cx = tubeCx(t, y), dx = x - cx, sd: -1 | 1 = dx < 0 ? -1 : 1, hw = Math.max(0, hwAt(y, sd) - r);
  if (dx > hw) { depth = Math.max(depth, dx - hw); x = cx + hw; hit = 1; }
  else if (dx < -hw) { depth = Math.max(depth, -hw - dx); x = cx - hw; hit = -1; }
  return { x, y, hit, depth };
}

/** liegt der Punkt im Schlauch (mit Rand r)? Unterhalb der Öffnung ist freier Raum */
export function inTube(t: HiveTube, x: number, y: number, r: number, hwAt: (y: number, side: -1 | 1) => number): boolean {
  if (y > t.entryY) return true;
  if (y < t.capY) return false;
  const dx = x - tubeCx(t, y);
  return Math.abs(dx) <= Math.max(0, hwAt(y, dx < 0 ? -1 : 1) - r);
}

/**
 * Logbuch des Aufklärers „Kreuzotter“ (Haus Zyarth), in fünf Fragmenten über den Hive verteilt – zusammen ergeben sie,
 * was mit der Besatzung geschah, und verraten die Schwachstelle des Kerns. Erste Zeile: Kopf, danach der Eintrag.
 */
export const HIVE_LOGS: string[] = [
  'Fragment 1/5 · Aufklärer „Kreuzotter“, Haus Zyarth\nTag 3, 04:10. Kanal zum Träger „Erbarmungslos“ stumm. Pilotin Vash, Bordschütze Kesh, Techniker Ilm an Bord. Die Wände werden wärmer, sobald wir die Scheinwerfer abblenden.',
  'Fragment 2/5 · Aufklärer „Kreuzotter“\nTag 3, 09:40. Seitenkammer, zwei Kha’ak an der Wand. Keine Emissionen, kein Funk. Kesh will schießen, ich verbiete es. Wir gleiten vorbei, Abstand gut dreißig Meter. Sie bleiben still.',
  'Fragment 3/5 · Aufklärer „Kreuzotter“\nTag 4, 01:15. Drei Knoten vor einer Membran, sie leuchten im Wechsel: einmal, zweimal, dreimal. Ilm hat sie in dieser Reihenfolge getroffen, die Membran ging auf. Dahinter Kristall, fast rein. Ilm ist dort geblieben, um zu messen.',
  'Fragment 4/5 · Aufklärer „Kreuzotter“\nTag 4, 06:00. Die Sporen stören unsere Sensoren – und offenbar auch den Hive. Nach jeder Wolke wird das Pochen langsamer. Von Ilm seit vier Stunden nichts.',
  'Fragment 5/5 · Aufklärer „Kreuzotter“\nTag 4, 11:52. Der Kern. An seiner Unterseite eine helle Naht, dort pocht es. Kesh ist mit der Rettungskapsel raus. Ich bleibe und markiere die Stelle. Wer das liest: auf die Naht zielen.',
];
