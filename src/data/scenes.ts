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

export type Mood = 'ruhig' | 'ernst' | 'zufrieden' | 'kuehl' | 'ungeduldig' | 'besorgt';

export interface Figure { name: string; title: string; color: string; /** Volk – für den Platzhalter */ kind: 'split' | 'mensch' }
export const FIGURES: Record<string, Figure> = {
  kerra: { name: 'Kerra Zhin', title: 'Patriarchin der Familie Zhin', color: '#e0a25a', kind: 'split' },
  sae: { name: 'Sae Zhin', title: 'Werftmeisterin', color: '#ff8a5c', kind: 'split' },
};

/** Ein Feld einer Comic-Seite: Lage in Anteilen der Seite (x, y, Breite, Höhe), Bild, Erzähltext und Sprechblase */
export interface Panel { at: [number, number, number, number]; img: string; focus?: [number, number]; text?: string; say?: { who: string; text: string } }

export type Step =
  | { kind: 'image'; img: string; title?: string; text?: string; /** Kamerafahrt: von (x, y, Zoom) nach (x, y, Zoom) */ move?: [[number, number, number], [number, number, number]] }
  | { kind: 'page'; title?: string; panels: Panel[] }
  | { kind: 'say'; who: string; mood: Mood; text: string }
  | { kind: 'choice'; who: string; mood: Mood; options: { text: string; then: Step[] }[] };

export interface Scene { id: string; title: string; steps: Step[] }

/** Probeszene zu Kapitel 1 „Neuanfang in Zhin“ (Bilder bis zu den eigenen KI-Bildern aus der Zhin-Szene) */
export const SCENES: Record<string, Scene> = {
  refinery: {
    id: 'refinery',
    title: 'Neuanfang in Zhin',
    steps: [
      {
        kind: 'page', title: 'Vor elf Wochen',
        panels: [
          { at: [0, 0, 1, 0.42], img: storyImg('zhin-angriff-1', wrackHeck)!, focus: [0.5, 0.45], text: 'Tag 214, 03:12 Bordzeit. Die Xenon kommen ohne Vorwarnung durch das Tor nach Tharka. Elf Schiffe, keine Kennung.' },
          { at: [0, 0.44, 0.56, 0.56], img: storyImg('zhin-angriff-2', wrackBruecke)!, focus: [0.4, 0.5], text: 'Dock 2 brennt vier Stunden lang.' },
          { at: [0.58, 0.44, 0.42, 0.56], img: storyImg('zhin-angriff-3', wrackMitte)!, focus: [0.6, 0.5], say: { who: 'sae', text: 'Druckschotten zu! Wer noch in Halle 3 ist – raus!' } },
        ],
      },
      { kind: 'image', img: storyImg('zhin-werft-heute', werft)!, title: 'Zhin-Werft, heute', text: 'Zwei von drei Docks stehen leer. Die Hütte läuft im Notbetrieb.', move: [[0.45, 0.5, 1.25], [0.55, 0.45, 1.05]] },
      { kind: 'say', who: 'kerra', mood: 'ernst', text: 'Elf Wochen. Zwei von drei Docks sind Schrott, und das Patriarchat schickt Beileidsschreiben statt Hüllenteile.' },
      { kind: 'say', who: 'kerra', mood: 'ruhig', text: 'Ich biete dir Baurecht in Zhin. Kein Geschenk – eine Wette. Du baust, wir kaufen.' },
      { kind: 'say', who: 'sae', mood: 'ungeduldig', text: 'Veredelte Metalle. Zweitausend Einheiten für die Streben am Tor nach Tharka. Dann reden wir über Rümpfe.' },
      {
        kind: 'choice', who: 'kerra', mood: 'ruhig',
        options: [
          { text: 'Ich fange mit einer Raffinerie an.', then: [{ kind: 'say', who: 'kerra', mood: 'zufrieden', text: 'Gut. Wer zuerst liefert, baut zuerst. Sae gibt dir die Werftliste.' }] },
          { text: 'Was springt für mich dabei heraus?', then: [{ kind: 'say', who: 'kerra', mood: 'kuehl', text: 'Vorrang bei jedem Werftauftrag, solange ich Patriarchin bin. Wenn dir das nicht reicht, ist Tkr zwei Tore weiter.' }, { kind: 'say', who: 'sae', mood: 'ungeduldig', text: 'Die Streben verbiegen sich nicht von allein zurück.' }] },
        ],
      },
    ],
  },
};
