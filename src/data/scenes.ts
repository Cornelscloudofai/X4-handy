// Erzählte Szenen der Kampagne: Figuren (mit Porträts je Stimmung) und Szenen als Abfolge von Schritten.
// Bilder liegen in src/assets/story/ (Porträts: <figur>-<stimmung>.webp, sonst frei benannt). Fehlt ein Bild, zeigt die
// Szene einen Platzhalter (Silhouette bzw. vorhandenes Szenenbild) – die Geschichte läuft trotzdem.
import werft from '../assets/szenen/zhin/werft.webp';
import wrackMitte from '../assets/szenen/zhin/wrack-mitte.webp';
import wrackBruecke from '../assets/szenen/zhin/wrack-bruecke.webp';
import wrackHeck from '../assets/szenen/zhin/wrack-heck.webp';

const STORY_IMG = import.meta.glob('../assets/story/*.{webp,jpg,png}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
/** Bild aus src/assets/story/ (ohne Endung), sonst Ersatz */
export function storyImg(name: string, fallback?: string): string | undefined {
  for (const ext of ['webp', 'jpg', 'png']) { const u = STORY_IMG[`../assets/story/${name}.${ext}`]; if (u) return u; }
  return fallback;
}

/** Stimmung bzw. Bild einer Figur: Datei <figur>-<stimmung> in src/assets/story/ */
export type Mood = string;

/** Bildausschnitt für Bilder im Querformat auf hochkant gehaltenem Gerät (Gesicht im Bild halten), Anteile x, y */
export const FOCUS: Record<string, [number, number]> = {
  'stimme-befehl': [0.49, 0.3], 'stimme-befehl-hell': [0.49, 0.3], 'stimme-wuetend': [0.3, 0.3], 'stimme-ruhig': [0.33, 0.35],
  'stimme-zufrieden': [0.56, 0.3], 'kerra-nachdenklich': [0.55, 0.3], 'kerra-wuetend': [0.45, 0.3], 'stimme-lage': [0.6, 0.3], 'stimme-ernst': [0.5, 0.28], 'stimme-frueher': [0.5, 0.25], 'stimme-pilot': [0.45, 0.25],
};

export interface Figure { name: string; title: string; color: string; /** Volk – für den Platzhalter */ kind: 'split' | 'mensch' }
export const FIGURES: Record<string, Figure> = {
  kerra: { name: 'Kerra Zhin', title: 'Patriarchin der Familie Zhin', color: '#e0a25a', kind: 'split' },
  sae: { name: 'Sae Zhin', title: 'Werftmeisterin', color: '#ff8a5c', kind: 'split' },
  stimme: { name: 'Die Stimme', title: 'Hegemonie · Kennung HG-1', color: '#d8444c', kind: 'mensch' },
};

/** Ein Feld einer Comic-Seite: Lage in Anteilen der Seite (x, y, Breite, Höhe), Bild, Erzähltext und Sprechblase */
export interface Panel { at: [number, number, number, number]; img: string; focus?: [number, number]; text?: string; say?: { who: string; text: string } }

/** Kamerapunkt auf der Sektorkarte (Zoom in Bildpunkten je Kilometer) */
export interface Shot { sector: string; x: number; z: number; zoom: number }
/** Modul der eigenen Station für die Bauzeichnung: Lage in Moduleinheiten, Richtung, belegtes Rechteck (moduleShape) */
export interface PlanPart { x: number; y: number; ang: number; c: number; a: number; b: number; dock: boolean; /** Teil des Stationskerns */ core?: boolean; /** Verbindungsrohr (Bézier) */ tube?: [number, number][] }

export type Step =
  /** Kamerafahrt auf der echten Sektorkarte */
  | { kind: 'map'; from: Shot; to: Shot; sec: number; title?: string; text?: string }
  /** Bauzeichnung der eigenen Station, zeichnet sich selbst; in Rot der geplante Anbau */
  | { kind: 'plan'; parts: PlanPart[]; station: string; title?: string; text?: string }
  | { kind: 'image'; img: string; title?: string; text?: string; /** Kamerafahrt: von (x, y, Zoom) nach (x, y, Zoom) */ move?: [[number, number, number], [number, number, number]] }
  | { kind: 'page'; title?: string; panels: Panel[] }
  | { kind: 'say'; who: string; mood: Mood; text: string }
  | { kind: 'choice'; who: string; mood: Mood; /** Frage über der Auswahl */ ask?: string; options: { text: string; then: Step[]; /** Kennung: diese Wahl hat Folgen im Spiel */ id?: string; hint?: string }[] };

export interface Scene { id: string; title: string; steps: Step[] }

const ZAHL = ['Keinen', 'Einen', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn'];
/** Nach dem spielbaren Anfang: elf Wochen später, Kerra und Sae sprechen über das, was du im Angriff geschafft hast */
export function afterProlog(kills: number): Scene {
  const n = ZAHL[Math.max(0, Math.min(10, kills))];
  const kerra = kills <= 0 ? 'Elf Schiffe sind durch das Tor gekommen, und du hast keines davon aufgehalten. Aber außer dir war niemand mehr da draußen. Das vergesse ich nicht.'
    : kills === 1 ? 'Einen von elf hast du erwischt, mit einem einzigen Jäger. Einer mehr, als das ganze Patriarchat in dieser Nacht geholt hat.'
      : kills <= 5 ? `${n} von elf, mit einem einzigen Jäger. Ich habe mir die Aufzeichnung zweimal angesehen.`
        : `${n} von elf, mit einem einzigen Jäger. Das Patriarchat hält die Aufzeichnung für gefälscht.`;
  return {
    id: 'nach-prolog',
    title: 'Elf Wochen später',
    steps: [
      { kind: 'image', img: storyImg('zhin-werft-heute', werft)!, title: 'Zhin-Werft, elf Wochen später', text: 'Zwei von drei Docks sind Schrott. Die Hütte läuft im Notbetrieb.', move: [[0.45, 0.5, 1.25], [0.55, 0.45, 1.05]] },
      { kind: 'say', who: 'sae', mood: 'ungeduldig', text: 'Neun Stunden bist du da draußen getrieben, bis wir dich aus dem Wrack geschnitten haben. Den Steuerknüppel habe ich dir aufgehoben. Der Rest ist jetzt eine Schottwand.' },
      { kind: 'say', who: 'kerra', mood: 'ernst', text: kerra },
      { kind: 'say', who: 'sae', mood: 'ungeduldig', text: 'Eins verstehe ich nicht. Nach Dock 2 lag die Werft offen vor ihnen. Und der Große hat nicht einmal abgebremst. Nach Süden, mit voller Fahrt. Wer greift eine Werft an und bleibt dann nicht?' },
      { kind: 'say', who: 'kerra', mood: 'kuehl', text: 'Das frage ich mich seit elf Wochen. Das Patriarchat fragt sich gar nichts. Es schickt Beileidsschreiben statt Hüllenteile.' },
      { kind: 'say', who: 'kerra', mood: 'ruhig', text: 'Ich biete dir Baurecht in Zhin. Kein Geschenk – eine Wette. Du baust, wir kaufen.' },
      { kind: 'say', who: 'sae', mood: 'ungeduldig', text: 'Im Hangar steht, was noch fliegt. Such dir aus, womit du anfängst.' },
    ],
  };
}
/** Wer den Angriff selbst gespielt hat, hört in Kapitel 1 nur noch, was neu ist */
export function sceneFor(id: string, prolog: boolean): Scene | string {
  if (id !== 'refinery' || !prolog) return id;
  const s = SCENES.refinery, from = s.steps.findIndex((q) => q.kind === 'say' && q.who === 'sae');
  return { ...s, steps: s.steps.slice(from) };
}

/** Probeszene zu Kapitel 1 „Neuanfang in Zhin“ (Bilder bis zu den eigenen KI-Bildern aus der Zhin-Szene) */
export const SCENES: Record<string, Scene> = {
  refinery: {
    id: 'refinery',
    title: 'Neuanfang in Zhin',
    steps: [
      {
        kind: 'page', title: 'Vor elf Wochen',
        panels: [
          { at: [0, 0, 1, 0.42], img: storyImg('zhin-angriff-1', wrackHeck)!, focus: [0.35, 0.5], text: 'Tag 214, 03:12 Bordzeit. Die Xenon kommen ohne Vorwarnung durch das Tor nach Tharka. Elf Schiffe, keine Kennung.' },
          { at: [0, 0.44, 0.4, 0.56], img: storyImg('zhin-angriff-2', wrackBruecke)!, focus: [0.42, 0.5], text: 'Dock 2 brennt vier Stunden lang.' },
          { at: [0.42, 0.44, 0.58, 0.56], img: storyImg('zhin-angriff-3', wrackMitte)!, focus: [0.3, 0.3], say: { who: 'sae', text: 'Druckschotten zu! Wer noch in Halle 3 ist – raus!' } },
        ],
      },
      { kind: 'image', img: storyImg('zhin-werft-heute', werft)!, title: 'Zhin-Werft, heute', text: 'Zwei von drei Docks stehen leer. Die Hütte läuft im Notbetrieb.', move: [[0.45, 0.5, 1.25], [0.55, 0.45, 1.05]] },
      { kind: 'say', who: 'kerra', mood: 'wuetend', text: 'Elf Wochen. Zwei von drei Docks sind Schrott, und das Patriarchat schickt Beileidsschreiben statt Hüllenteile.' },
      { kind: 'say', who: 'kerra', mood: 'ruhig', text: 'Ich biete dir Baurecht in Zhin. Kein Geschenk – eine Wette. Du baust, wir kaufen.' },
      { kind: 'say', who: 'sae', mood: 'ungeduldig', text: 'Veredelte Metalle. Zweitausend Einheiten für die Streben am Tor nach Tharka. Dann reden wir über Rümpfe.' },
      {
        kind: 'choice', who: 'kerra', mood: 'nachdenklich',
        options: [
          { text: 'Ich fange mit einer Raffinerie an.', then: [{ kind: 'say', who: 'kerra', mood: 'zufrieden', text: 'Gut. Wer zuerst liefert, baut zuerst. Sae gibt dir die Werftliste.' }] },
          { text: 'Was springt für mich dabei heraus?', then: [{ kind: 'say', who: 'kerra', mood: 'kuehl', text: 'Vorrang bei jedem Werftauftrag, solange ich Patriarchin bin. Wenn dir das nicht reicht, ist Tkr zwei Tore weiter.' }, { kind: 'say', who: 'sae', mood: 'ungeduldig', text: 'Die Streben verbiegen sich nicht von allein zurück.' }] },
        ],
      },
    ],
  },
  /** Akt III, Kapitel „Die Stimme“ (Entwurf): die Hegemonie meldet sich zum ersten Mal selbst */
  stimme: {
    id: 'stimme',
    title: 'Die Stimme',
    steps: [
      { kind: 'image', img: storyImg('stimme-ruhig')!, title: 'Abgefangen · alle Kanäle · Tag 402', text: 'Die Sendung läuft gleichzeitig auf jeder Frequenz der Familien. Absenderkennung HG-1. Kein Schiffsname, kein Heimathafen.', move: [[0.35, 0.4, 1.2], [0.32, 0.35, 1.05]] },
      { kind: 'say', who: 'stimme', mood: 'befehl', text: 'An die Familien von Zhin, Tkr und Rhy. Ihre Tore stehen offen, Ihre Werften brennen, und Ihre Verteidigung besteht aus Frachtern mit Lasertürmen.' },
      { kind: 'say', who: 'stimme', mood: 'lage', text: 'Die Xenon kommen wieder. Wir wissen, wann. Sie wissen es nicht.' },
      { kind: 'say', who: 'stimme', mood: 'ernst', text: 'Die Hegemonie bietet Schutz: Geleit für jeden Frachter, Wachschiffe an jedem Tor. Im Gegenzug fertigen Ihre Werften nach unseren Plänen.' },
      { kind: 'say', who: 'stimme', mood: 'zufrieden', text: 'Ordnung ist kein Angebot. Sie ist das, was übrig bleibt, wenn alles andere versagt hat. Sie haben sieben Tage.' },
      { kind: 'say', who: 'kerra', mood: 'zornig', text: 'Sieben Tage. Die Zahl ist nicht zufällig. So lange hat das Patriarchat gebraucht, um nach dem Angriff überhaupt zu antworten.' },
      {
        kind: 'choice', who: 'kerra', mood: 'nachdenklich',
        options: [
          { text: 'Wir antworten nicht.', then: [{ kind: 'say', who: 'kerra', mood: 'ruhig', text: 'Schweigen ist auch eine Antwort. Er wird sie hören – und Tkr wird ihn anrufen. Wart es ab.' }] },
          { text: 'Ich will wissen, wer er ist.', then: [{ kind: 'say', who: 'kerra', mood: 'ernst', text: 'Dann frag Tevka. Sie hört seit Wochen Echos auf Kanal 9. Vielleicht kommen die nicht nur von alten Toren.' }] },
        ],
      },
    ],
  },
};
