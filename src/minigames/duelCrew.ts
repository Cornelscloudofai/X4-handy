/** Schweres Gefecht: Besatzung der Dragon und Funde aus dem Datenkern der Richtmaß (nur Angaben) */

import type { SysId } from './duelSim';

export const SYS_NAME: Record<SysId, string> = { bug: 'Bugkanonen', turmL: 'Backbordtürme', turmR: 'Steuerbordtürme', antrieb: 'Antrieb', schild: 'Schildgenerator' };

export type Job = 'geschuetz' | 'maschine' | 'steuer' | 'funk';
export const JOBS: Job[] = ['geschuetz', 'maschine', 'steuer', 'funk'];
export const JOB_NAME: Record<Job, string> = { geschuetz: 'Geschütze', maschine: 'Maschine', steuer: 'Steuer', funk: 'Funk' };
/** Farbe des Platzes im Funk */
export const JOB_COLOR: Record<Job, string> = { geschuetz: '#ffc070', maschine: '#ff9a6a', steuer: '#7fd8ff', funk: '#6fe0d0' };
/** wer eine Meldung ohne Namen macht: am Inhalt erkannt, sonst der Funk */
export const jobOf = (text: string): Job => (/Kanal|Kanäle|Kennung|flimmert|Jäger|gesehen|Finte|Störrakete/i.test(text) ? 'funk' : /Schild|Generator|Reaktor|Druck|Feuer (aus|ist)|Reparatur|Antrieb ist|Flicksatz|Kristall|Schotten/i.test(text) ? 'maschine' : /Torpedo|Salve|Rohre|saß|turm |Bugkanonen|abschießen|Jetzt ran|Schießt|aufs Heck/i.test(text) ? 'geschuetz' : /Kurs|quer|Heck|legen ab|Fest\.|Wrack|Schub|dreh/i.test(text) ? 'steuer' : 'funk');
/** was ein Platz bewirkt (fürs Menü) */
export const JOB_DOES: Record<Job, string> = { geschuetz: 'lädt die Salve', maschine: 'hält Schilde und Reparatur', steuer: 'dreht das Schiff, Ausweichstoß', funk: 'liest die Absichten des Gegners' };
export type MateState = 'ok' | 'verletzt' | 'tot';
export interface Mate { job: Job; name: string; /** überstandene Gefechte (höchstens 3 zählen) */ xp: number; state: MateState; /** gerade nicht am Platz (flickt oder entert) */ away: boolean }

/** Wer als Nächstes auf den Platz nachrückt */
export const NAMES: Record<Job, string[]> = {
  geschuetz: ['Orrek Zhin', 'Bansa Tkr', 'Murro Zhin', 'Ketta Rhak', 'Dalvo Zhin'],
  maschine: ['Vaska Zhin', 'Dorro Rhy', 'Senna Tkr', 'Hurl Zhin', 'Mavi Rhak'],
  steuer: ['Jorun Tkr', 'Liska Zhin', 'Arrek Rhy', 'Toma Rhak', 'Benno Tkr'],
  funk: ['Nilai Rhy', 'Perrin Zhin', 'Sulka Tkr', 'Olva Rhy', 'Fenn Zhin'],
};
export interface CrewFile { mates: { job: Job; name: string; xp: number }[]; /** Gefallene, in der Reihenfolge der Gefechte */ fallen: string[]; /** schon besetzte Namen je Platz */ used: number[] }
export const NEW_CREW: CrewFile = { mates: JOBS.map((job) => ({ job, name: NAMES[job][0], xp: 0 })), fallen: [], used: [1, 1, 1, 1] };

/** Besatzung nach dem Gefecht: wer lebt, wird erfahrener; Gefallene werden ersetzt. Geht das Schiff verloren, kommen Verletzte nicht mehr heraus */
export function crewAfter(f: CrewFile, mates: Mate[], shipLost: boolean): CrewFile {
  const used = [...f.used], fallen = [...f.fallen];
  return {
    mates: f.mates.map((old, i) => {
      const m = mates[i];
      if (!m) return old;
      if (m.state === 'ok' || (m.state === 'verletzt' && !shipLost)) return { job: m.job, name: m.name, xp: Math.min(3, m.xp + 1) };
      fallen.push(m.name);
      const pool = NAMES[m.job];
      return { job: m.job, name: pool[used[i]++ % pool.length], xp: 0 };
    }),
    fallen, used,
  };
}

/** so lange setzt ein vom Störblitz getroffenes System aus (s) */
export const ION_OFF = 8;

// ---------- Datenkern ----------

/** Funde, einer je geborgenem Datenkern, in dieser Reihenfolge (vorläufig, bis die Geschichte der Hegemonie feststeht) */
export const DATA: { title: string; text: string }[] = [
  { title: 'Frachtbrief 7-0412', text: '4.000 Hüllenteile an Depot 7. Die Unterschrift des Empfängers fehlt, der Empfang ist trotzdem bestätigt.' },
  { title: 'Wachbuch, dritte Wache', text: 'Auf Kanal 9 wieder das Knacken. Weisung vom Zerstörer: nicht antworten, nicht eintragen. Ich trage es ein.' },
  { title: 'Bauzeichnung, Blatt 3', text: 'Andockring, 31 Meter. Unsere Docks haben 30. Bleistift am Rand: „Das Maß ist nicht von uns.“' },
  { title: 'Besatzungsliste', text: '41 Namen. Hinter zwölf davon steht dasselbe Geburtsdatum.' },
  { title: 'Kurskarte', text: 'Schweigendes Band, Stilles Tor, zurück. Rückweg: 11 Stunden. Hinweg: 31 Jahre.' },
];

export type Goal3 = 'bruecke' | 'generator' | 'daten';
export const GOALS: { id: Goal3; name: string; text: string; job: Job }[] = [
  { id: 'bruecke', name: 'Brücke', text: 'Brücke: sie muss aufgeben', job: 'geschuetz' },
  { id: 'generator', name: 'Generator', text: 'Generator: Schilde bleiben unten', job: 'maschine' },
  { id: 'daten', name: 'Datenkern', text: 'Datenkern: Fund mitnehmen', job: 'funk' },
];
