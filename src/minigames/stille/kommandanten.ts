/**
 * „Stille Fahrt“: die Kommandanten der Hegemonie. Jedes große Schiff wird von jemandem geführt, der eine Gewohnheit hat. Sie ändert,
 * wie das Schiff kämpft (sim.ts), sie lässt sich beobachten, und zu jeder gibt es ein Gegenmittel. Im Feldzug merken sich
 * Überlebende, womit man sie getroffen hat, und wer besiegt ist, wird durch ein anderes Schiff ersetzt (feldzug.ts).
 */
export type Habit = 'draengt' | 'abstand' | 'heck' | 'lauert' | 'taeuscht' | 'mauert' | 'scannt';
/** was ein Überlebender gelernt hat: doppelte Wache, bessere Torpedoabwehr, Heck gedeckt */
export type Lesson = 'wache' | 'abwehr' | 'heck';
export interface Chief { rank: string; name: string; last: string; ship: string; cls: 'korvette' | 'fregatte' | 'zerstoerer'; habit: Habit; hallo: string; wieder: string; ergibt: string }
/** kurz (Zielkarte), was man sieht (Funkspruch), was dagegen hilft */
export const HABITS: Record<Habit, { short: string; seen: string; tip: string }> = {
  draengt: { short: 'fährt dicht heran', seen: 'fährt immer weiter auf uns zu und schützt sich kaum', tip: 'Ausweichen, wenn die Kanonen geladen sind. Den Schild bündelt dieses Schiff nie.' },
  abstand: { short: 'bleibt auf Abstand', seen: 'bleibt weit weg und dreht bei jedem schweren Treffer ab', tip: 'Zuerst den Antrieb zerstören, sonst entkommt es.' },
  heck: { short: 'will hinter dich', seen: 'will hinter unser Heck', tip: 'Breitseite halten, oder ein zweites Schiff dazuholen.' },
  lauert: { short: 'legt sich auf die Lauer', seen: 'hat den Antrieb ausgeschaltet und wartet im Dunkeln auf uns', tip: 'Eine Sonde oder ein Scan findet es. Es liegt still und ist ein leichtes Ziel für Torpedos.' },
  taeuscht: { short: 'setzt Täuschkörper', seen: 'hat einen Täuschkörper ausgesetzt. Eins der Signale ist falsch', tip: 'Näher heran oder eine Sonde, dann zeigt sich, welches Signal echt ist. Torpedos lassen sich ablenken.' },
  mauert: { short: 'mauert sich ein', seen: 'legt den ganzen Schild sofort auf die Seite, von der wir kommen', tip: 'Von zwei Seiten zugleich angreifen.' },
  scannt: { short: 'scannt ohne Pause', seen: 'scannt alle paar Sekunden', tip: 'Antrieb aus, dann werfen wir kaum ein Echo. Jeder Scan zeigt uns, wo das Schiff ist.' },
};
export const LESSONS: Record<Lesson, { text: string; line: string }> = {
  wache: { text: 'fährt seitdem mit doppelter Wache und bemerkt euch früher', line: 'Seit letztem Mal schläft hier niemand mehr auf Wache.' },
  abwehr: { text: 'hat seine Torpedoabwehr verstärkt', line: 'Ihre Torpedos kenne ich jetzt. Versuchen Sie es ruhig noch einmal.' },
  heck: { text: 'dreht schneller, um das Heck zu decken', line: 'Mein Heck bekommen Sie diesmal nicht zu sehen.' },
};
const C = (rank: string, name: string, cls: Chief['cls'], ship: string, habit: Habit, hallo: string, wieder: string, ergibt: string): Chief => ({ rank, name, last: name.split(' ').pop()!, cls, ship, habit, hallo, wieder, ergibt });
export const CHIEFS4: Chief[] = [
  C('Kapitänin', 'Ruth Halbeck', 'korvette', 'Winkelmaß', 'draengt', 'Winkelmaß an Unbekannt. Ich fahre jetzt so nah heran, dass sich niemand mehr verrechnen kann.', 'Sie noch einmal. Die Werft hat vier Tage an Ihrem letzten Treffer geschweißt.', 'Hier Halbeck. Genug. Ich habe noch 88 Leute, und die möchte ich behalten.'),
  C('Kapitän', 'Jonas Vierling', 'korvette', 'Richtmaß', 'lauert', 'Richtmaß. Wir müssen Sie nicht suchen. Sie kommen schon.', 'Vierling hier. Letztes Mal habe ich zu früh geschossen. Das passiert mir einmal.', 'Richtmaß stellt das Feuer ein. Schreiben Sie dazu, dass wir gewartet haben.'),
  C('Kapitänin', 'Ada Morgenroth', 'korvette', 'Schublehre', 'heck', 'Drehen Sie sich ruhig um. Ich bin schon unterwegs hinter Sie.', 'Ihr Heck hat eine Beule. Die ist von mir.', 'Morgenroth. Kein Antrieb, kein Licht. Wir geben auf.'),
  C('Kapitän', 'Till Ahrens', 'korvette', 'Zollstock', 'draengt', 'Zollstock an alle: Ich gehe rein. Schreiben Sie mit, wer das war.', 'Ahrens. Mein Bug ist neu. Den alten haben Sie ja noch.', 'Hier Ahrens. Feuer einstellen, bitte. Beide Seiten.'),
  C('Kapitänin', 'Nele Ostrow', 'korvette', 'Lotrecht', 'heck', 'Lotrecht. Bleiben Sie, wo Sie sind. Den Rest mache ich.', 'Ostrow noch einmal. Ich habe Ihre Wendezeit gemessen: zu lang.', 'Lotrecht gibt auf. Ich bin wohl doch zu weit herumgefahren.'),
  C('Kapitän', 'Arne Falk', 'korvette', 'Reißnadel', 'lauert', 'Reißnadel. Kein weiterer Funk.', 'Falk. Sie waren letztes Mal lauter.', 'Reißnadel. Wir melden uns ausnahmsweise: Wir geben auf.'),
  C('Kapitänin', 'Lotte Brehm', 'korvette', 'Streichmaß', 'abstand', 'Streichmaß. Ich habe Sie im Visier, und Sie haben mich nicht in Reichweite.', 'Brehm hier. Gleicher Abstand wie letztes Mal, plus fünfhundert Meter.', 'Streichmaß gibt auf. Der Antrieb hätte noch zwei Minuten halten müssen.'),
  C('Fregattenkapitän', 'Emil Kordes', 'fregatte', 'Setzwaage', 'abstand', 'Setzwaage. Halten Sie Abstand. Ich treffe auch von hier.', 'Kordes. Diesmal bleibe ich noch weiter weg. Das ist kein Kompliment.', 'Kordes an alle: Geschütze aus. Von hier kommen wir nicht mehr weg.'),
  C('Fregattenkapitänin', 'Irma Tals', 'fregatte', 'Senkblei', 'taeuscht', 'Senkblei. Sie haben mehrere Signale vor sich. Eins davon bin ich.', 'Irma Tals. Sie haben meine Fregatte schon einmal von innen gesehen. Das wiederholen wir nicht.', 'Tals. Die Täuschkörper sind alle, die Ausreden auch. Wir geben auf.'),
  C('Fregattenkapitän', 'Bo Lind', 'fregatte', 'Waagschale', 'mauert', 'Waagschale. Schießen Sie. Wir haben Zeit.', 'Lind. Der Schildgenerator ist neu. Fangen Sie an.', 'Waagschale gibt auf. Der Schild hat gehalten. Der Rest nicht.'),
  C('Fregattenkapitänin', 'Wera Sand', 'fregatte', 'Tara', 'scannt', 'Tara an Tarnfahrer: Ich scanne alle halbe Minute. Irgendwann stehen Sie falsch.', 'Sand hier. Neue Antenne, dieselbe Geduld.', 'Tara. Suche beendet. Wir ergeben uns.'),
  C('Fregattenkapitän', 'Jost Thom', 'fregatte', 'Messlade', 'heck', 'Messlade. Ich komme außen herum.', 'Thom. Außen herum hat letztes Mal fast geklappt.', 'Messlade gibt auf. Antrieb und Geduld sind am Ende.'),
  C('Fregattenkapitänin', 'Grete Roth', 'fregatte', 'Eichstrich', 'draengt', 'Eichstrich. Wir messen jetzt nach, und zwar aus der Nähe.', 'Roth. Letztes Mal fehlten achthundert Meter. Heute nicht.', 'Hier Roth. Bis hierher. Wir geben auf.'),
  C('Kapitän zur See', 'Otto Brandis', 'zerstoerer', 'Stahlband', 'mauert', 'Stahlband. 950 Meter Rumpf. Suchen Sie sich eine Stelle aus.', 'Brandis. Die Stelle vom letzten Mal ist jetzt doppelt so dick.', 'Hier Brandis. 600 Leute. Ich gebe das Schiff auf, nicht die Leute.'),
];
/** Schiffsname ohne Bauart davor: „Korvette Winkelmaß“ → „Winkelmaß“ */
export const keyOf4 = (ship: string): string => ship.split(' ').pop()!;
export const chiefOf = (ship: string): Chief | undefined => CHIEFS4.find((c) => c.ship === keyOf4(ship));
/** nächstes freies Schiff derselben Klasse, wenn eines besiegt ist */
export const heir = (cls: string, used: string[]): Chief | undefined => CHIEFS4.find((c) => c.cls === cls && !used.includes(c.ship));
/** wer es gemerkt hat (Spielstand des Feldzugs): Begegnungen, Gelerntes, Schicksal */
export interface Rival { met: number; learn?: Lesson; state: 'frei' | 'zerstört' | 'ergeben'; day: number }
