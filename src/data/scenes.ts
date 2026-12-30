// Erzählte Szenen der Kampagne: Figuren (mit Porträts je Stimmung) und Szenen als Abfolge von Schritten.
// Bilder liegen in src/assets/story/ (Porträts: <figur>-<stimmung>.webp, sonst frei benannt). Fehlt ein Bild, zeigt die
// Szene einen Platzhalter (Silhouette bzw. vorhandenes Szenenbild) – die Geschichte läuft trotzdem.
import type { GameState } from '../engine/types';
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

const ZAHL = ['Kein', 'Ein', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn'];
const LEUTE: Record<number, string> = { 4: 'vier', 8: 'acht', 12: 'zwölf', 16: 'sechzehn', 20: 'zwanzig', 24: 'vierundzwanzig', 28: 'achtundzwanzig' };
/**
 * Nach dem spielbaren Anfang: elf Wochen später. Kerra und Sae sprechen über das, was in deiner Nacht geschah – wer dich fand,
 * wie Rumpf 31 hieß, ob du Alarm gegeben hast, was aus der Karrak wurde. Wer übersprungen hat, hört nur das Nötigste
 */
export function afterProlog(f: NonNullable<GameState['prolog']>): Scene {
  const played = f.name !== undefined, end = f.karrak !== undefined;
  const say = (who: string, mood: Mood, text: string): Step => ({ kind: 'say', who, mood, text });
  const steps: Step[] = [
    { kind: 'image', img: storyImg('zhin-werft-heute', werft)!, title: 'Zhin-Werft, elf Wochen nach dem Angriff', text: 'Zwei von drei Docks sind zerstört, und die Erzhütte läuft nur im Notbetrieb. Du bist gerade erst aus dem Krankenlager entlassen worden.', move: [[0.45, 0.5, 1.25], [0.55, 0.45, 1.05]] },
    say('sae', 'ungeduldig', 'Da bist du ja endlich. Setz dich, aber bitte nicht auf die Kiste da, die ist frisch gestrichen.'),
  ];
  // wer dich gefunden hat
  if (end) steps.push(say('sae', 'zufrieden', 'Hat dir eigentlich schon jemand erzählt, wer dich gefunden hat? Nim, das Kind aus dem Wohnring. Es hat am Fenster deine Lampe blinken sehen und dann so lange Krach gemacht, bis endlich jemand nach draußen geflogen ist.'),
    say('sae', 'zufrieden', f.karrak ? 'Und zwar Vesh, mit der Karrak. Die hat gewendet, bevor Kerra überhaupt etwas sagen konnte. Sie fragt übrigens jeden Tag, wann du endlich zum Frühstück kommst.' : 'Da bin ich dann selbst mit dem Schlepper raus und habe dich reingeholt. Neun Stunden warst du da draußen, weißt du das? Neun!'));
  else steps.push(say('sae', 'besorgt', 'Neun Stunden bist du nach dem Angriff da draußen herumgetrieben, bis wir dich aus deinem Wrack geschnitten haben. Den Steuerknüppel habe ich dir aufgehoben, falls du ihn haben willst.'));
  if (played) steps.push(say('sae', 'ungeduldig', `Das hier haben wir auch noch gefunden. Das ist das Namensschild von Rumpf 31, unserem Zerstörer aus Dock 2. „${f.name}“, siehst du? Eine Ecke fehlt, aber man kann es noch lesen.`),
    say('sae', 'besorgt', 'Vom Schiff selbst ist nichts mehr übrig. Aber das Schild hebe ich auf, und wenn ich irgendwann wieder einen Zerstörer bauen darf, dann kommt es da dran.'));
  steps.push(say('kerra', 'ernst', f.kills <= 0 ? 'Ich habe mir die Aufzeichnung aus deinem Jäger angesehen. Du hast keinen von ihnen abgeschossen, aber du bist auch keinen Augenblick weggeflogen. Das vergesse ich dir nicht.'
    : f.kills === 1 ? 'Ich habe mir die Aufzeichnung aus deinem Jäger angesehen. Ein Xenon-Schiff hast du abgeschossen. Von uns hat in dieser Nacht sonst kaum jemand überhaupt getroffen.'
      : f.kills <= 5 ? `Ich habe mir die Aufzeichnung aus deinem Jäger angesehen. ${ZAHL[f.kills]} Xenon-Schiffe hast du abgeschossen. Ich musste noch einmal von vorn anfangen, weil ich dachte, ich hätte mich verzählt.`
        : `Ich habe die Aufzeichnung aus deinem Jäger ans Patriarchat geschickt. ${ZAHL[Math.min(10, f.kills)]} Abschüsse in einer Nacht. Und weißt du, was die mir antworten? Sie halten das für eine Fälschung.`));
  // Dren: erst sagen, was geschehen ist, dann fragen
  if (end) steps.push(
    say('kerra', 'ruhig', 'Dren haben wir vor neun Wochen beerdigt, da lagst du noch im Krankenlager. Ohne ihn hätte das brennende Schiff Dock 2 getroffen, als noch alle drin waren. Er ist lieber selbst hineingeflogen.'),
    {
      kind: 'choice', who: 'kerra', mood: 'nachdenklich', ask: 'Du bist jede Nacht mit ihm Wache geflogen. Seit er tot ist, fliegt niemand auf seinem Platz. Soll ich jemand Neues dafür suchen, oder ist es dir noch zu früh?', options: [
        { text: 'Es ist mir noch zu früh.', then: [say('kerra', 'ruhig', 'Mir auch, ehrlich gesagt. Der Kranführer spült jeden Morgen noch Drens Becher mit, und ich bringe es nicht fertig, ihm zu sagen, dass er damit aufhören soll. Dann warten wir eben noch.')] },
        { text: 'Such jemanden. Einer muss ja wach bleiben.', then: [say('kerra', 'nachdenklich', 'Das hätte jetzt auch von Dren kommen können. … Gut, dann frage ich herum, wer sich das zutraut.')] },
        { text: 'Ich möchte nicht über Dren reden.', then: [say('kerra', 'ruhig', 'Das verstehe ich. Dann ein andermal.')] },
      ],
    });
  if (f.alarm === true) steps.push(say('sae', 'zufrieden', 'Ach, und die Leute aus Dock 3 haben nach dir gefragt. Als das Dock zerbrochen ist, war ja keiner mehr drin, weil du vorher Alarm gegeben hast. Einundvierzig sind das, und jeder will dir einen ausgeben.'));
  if (f.alarm === false) steps.push(say('sae', 'besorgt', 'Ich habe noch Drens Aufnahme von dem Klopfen am Tor gefunden. Es klopft elfmal, und kurz darauf kommen elf Schiffe durch. Ich verstehe bis heute nicht, warum jemand anklopft, bevor er einen überfällt.'));
  if (f.saved !== undefined) steps.push(say('sae', f.saved >= 32 ? 'zufrieden' : 'besorgt', f.saved >= 32 ? `Meine Leute aus Dock 2 haben es alle zweiunddreißig in die Rettungskapseln geschafft. Ich weiß ehrlich gesagt bis heute nicht, wie.${f.karrak ? '' : ' Nur die sechs vom Frachter Karrak … Ihre Namen stehen jetzt unten am Eingang.'}`
    : `Von meinen zweiunddreißig Leuten in Dock 2 haben es ${LEUTE[f.saved] ?? f.saved} in die Rettungskapseln geschafft. Die anderen … na ja. Ihre Namen stehen jetzt unten am Eingang.${f.karrak ? '' : ' Die sechs vom Frachter Karrak stehen da auch.'}`));
  steps.push(
    say('sae', 'besorgt', 'Weißt du, was mir nicht in den Kopf will? Als Dock 2 weg war, hat die Xenon doch niemand mehr aufgehalten. Sie hätten uns alle umbringen können. Und trotzdem fliegen sie einfach an uns vorbei nach Süden, als hätten sie es eilig.'),
    say('kerra', 'kuehl', 'Darüber denke ich auch seit elf Wochen nach. Das Patriarchat offenbar nicht. Von denen haben wir bisher nur ein Beileidsschreiben bekommen und keinen einzigen Credit für den Wiederaufbau.'),
    say('kerra', 'ruhig', 'Deshalb möchte ich dir einen Vorschlag machen. Du darfst hier in Zhin eigene Stationen bauen, was du für richtig hältst, und wir kaufen dir ab, was du herstellst. Das ist kein Geschenk. Ich verspreche mir etwas davon.'),
    say('sae', 'ungeduldig', f.karrak === false
      ? 'Im Hangar steht noch eine Tuatara, die habe ich gestern wieder zum Fliegen gebracht. Ollo wartet da schon auf dich, der hat sich extra vom Kran freigenommen. Und Nim sitzt vermutlich längst im Laderaum.'
      : 'Im Hangar steht noch eine Tuatara, die habe ich gestern wieder zum Fliegen gebracht. Vesh wartet da schon auf dich, die zeigt dir, wie das mit den Ladungen geht. Und Nim sitzt vermutlich längst im Laderaum.'),
  );
  return { id: 'nach-prolog', title: 'Elf Wochen später', steps };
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
      { kind: 'say', who: 'kerra', mood: 'wuetend', text: 'Das ist jetzt elf Wochen her. Zwei von drei Docks sind immer noch Schrott, und was schickt mir das Patriarchat? Ein Beileidsschreiben.' },
      { kind: 'say', who: 'kerra', mood: 'ruhig', text: 'Ich möchte dir einen Vorschlag machen. Du bekommst Baurecht in Zhin, und wir kaufen dir ab, was du herstellst. Das ist kein Geschenk. Ich verspreche mir etwas davon.' },
      { kind: 'say', who: 'sae', mood: 'ungeduldig', text: 'Fang am besten mit veredelten Metallen an, davon brauche ich zweitausend Einheiten. Die Streben am Tor nach Tharka sind völlig verbogen, und solange die nicht stehen, brauchen wir über neue Rümpfe gar nicht erst zu reden.' },
      {
        kind: 'choice', who: 'kerra', mood: 'nachdenklich',
        options: [
          { text: 'Dann fange ich mit einer Raffinerie an.', then: [{ kind: 'say', who: 'kerra', mood: 'zufrieden', text: 'Das wollte ich hören. Sae gibt dir gleich die Liste, da steht alles drauf, was die Werft braucht.' }] },
          { text: 'Was springt für mich dabei heraus?', then: [{ kind: 'say', who: 'kerra', mood: 'kuehl', text: 'Du bekommst bei jedem Werftauftrag den Vorrang, solange ich hier Patriarchin bin. Und wenn dir das nicht reicht, kannst du gern bei den Tkr fragen, die wohnen zwei Tore weiter.' }, { kind: 'say', who: 'sae', mood: 'ungeduldig', text: 'Könnt ihr das nicht nachher ausmachen? Ich habe da draußen Leute stehen, die auf Metall warten.' }] },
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
      { kind: 'say', who: 'stimme', mood: 'befehl', text: 'Guten Abend. Ich spreche zu den Familien Zhin, Tkr und Rhy. Sie haben schwere Wochen hinter sich, und ich fürchte, Sie wissen selbst, dass Sie Ihre Tore mit bewaffneten Frachtern nicht halten werden.' },
      { kind: 'say', who: 'stimme', mood: 'lage', text: 'Die Xenon werden wiederkommen. Der Unterschied zwischen uns ist, dass ich Ihnen den Tag nennen könnte.' },
      { kind: 'say', who: 'stimme', mood: 'ernst', text: 'Die Hegemonie ist bereit, Ihnen zu helfen. Wir begleiten jeden Ihrer Frachter und stellen Wachschiffe an jedes Tor. Dafür bauen Ihre Werften künftig nach unseren Plänen. Ich halte das für mehr als angemessen.' },
      { kind: 'say', who: 'stimme', mood: 'zufrieden', text: 'Besprechen Sie das in Ruhe. Ich melde mich in sieben Tagen wieder, und dann hätte ich gern eine Antwort von Ihnen.' },
      { kind: 'say', who: 'kerra', mood: 'zornig', text: 'Sieben Tage, hast du das gehört? Genau so lange hat das Patriarchat gebraucht, um uns nach dem Angriff überhaupt zu antworten. Das weiß der. Der will, dass wir merken, dass er es weiß.' },
      {
        kind: 'choice', who: 'kerra', mood: 'nachdenklich',
        options: [
          { text: 'Dann antworten wir ihm eben nicht.', then: [{ kind: 'say', who: 'kerra', mood: 'ruhig', text: 'Das können wir machen. Aber die Tkr werden ihn anrufen, darauf kannst du dich verlassen. Und dann stehen wir allein da.' }] },
          { text: 'Ich will wissen, wer das ist.', then: [{ kind: 'say', who: 'kerra', mood: 'ernst', text: 'Dann sprich mit Tevka. Sie beschwert sich seit Wochen über ein Echo auf Kanal 9, und ich habe ihr gesagt, das kommt von den alten Toren. Inzwischen bin ich mir da nicht mehr so sicher.' }] },
        ],
      },
    ],
  },
};
