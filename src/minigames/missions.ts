// Einsätze des Kampf-Minispiels: neben dem Geleitschutz (Frachter zum Sprungtor) eigene Aufgaben mit eigenem Ziel,
// eigener Karte und eigener Wertung. Ohne DOM, damit Menü, Rahmen und Tests die Angaben teilen.

/**
 * Geleit (Frachter zum Tor), Station verteidigen, Konvoi (drei Frachter), Überfall (Piratenkonvoi abfangen),
 * Bergung (Container unter Beschuss bergen), Nest (erst Brutöffnungen, dann Kern), Flucht (überleben, bis der
 * Sprungantrieb geladen ist), Überleben (kein Schutzziel, nur der eigene Jäger – auch endlos), Hive (Kha'ak: durch den
 * Schlauch zum Kern und wieder hinaus – nur mit einem S-Jäger)
 */
export type Mission = 'geleit' | 'station' | 'konvoi' | 'ueberfall' | 'bergung' | 'nest' | 'flucht' | 'ueberleben' | 'hive';

/** Gegnerseite des Kampfs, wie im Menü (Spielkennung) */
export type CombatKind = 'pirates' | 'xenon' | 'khaak' | 'heg';

export interface MissionInfo {
  name: string;
  /** kurzer Satz fürs Menü */
  sub: string;
  /** welche Gegner es in diesem Einsatz gibt */
  sides: CombatKind[];
  /** nur mit Schiffen dieser Klasse (Hive: nur S-Jäger passen in den Schlauch) */
  only?: 'S';
}

export const MISSIONS: Record<Exclude<Mission, 'geleit'>, MissionInfo> = {
  station: { name: 'Station verteidigen', sub: 'Angriffe aus allen Richtungen – zerstörte Stationstürme mit Fundstücken reparieren', sides: ['pirates', 'xenon', 'khaak', 'heg'] },
  konvoi: { name: 'Konvoi', sub: 'Drei Frachter, weit auseinander – nicht alle sind zu retten. Wen schützt du?', sides: ['pirates', 'xenon', 'khaak', 'heg'] },
  flucht: { name: 'Flucht', sub: 'Ein beschädigter Frachter lädt den Sprungantrieb – halte durch, bis er springt', sides: ['pirates', 'xenon', 'khaak', 'heg'] },
  bergung: { name: 'Bergung unter Beschuss', sub: 'Container mit dem Traktorstrahl aus dem Wrackfeld zum Bergungsschiff schleppen', sides: ['pirates', 'xenon', 'khaak', 'heg'] },
  ueberfall: { name: 'Überfall', sub: 'Rollentausch: den Piratenkonvoi abfangen, bevor er das Sprungtor erreicht', sides: ['pirates'] },
  ueberleben: { name: 'Überleben', sub: 'Kein Frachter, keine Station – nur dein Jäger. Die Wellen kommen von allen Seiten und werden dichter', sides: ['pirates', 'xenon', 'khaak', 'heg'] },
  nest: { name: 'Nest ausheben', sub: 'Ein Nest spuckt Drohnen aus – erst die Brutöffnungen, dann der Kern', sides: ['xenon', 'khaak'] },
  hive: { name: 'Ins Innere des Hives', sub: 'Nur für S-Jäger: durch den lebenden Schlauch zum Kern, ihn zerstören – und hinaus, bevor alles einstürzt', sides: ['khaak'], only: 'S' },
};

export const MISSION_IDS = Object.keys(MISSIONS) as Exclude<Mission, 'geleit'>[];

/** Schlüssel für Rekorde und Abzeichen: eigener Eintrag je Einsatz und Gegnerseite */
export function recordKey(kind: string, mission?: Mission): string {
  return mission && mission !== 'geleit' ? `${kind}@${mission}` : kind;
}
