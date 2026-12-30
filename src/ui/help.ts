// Hilfe-Seiten: kurze Erklärungen der wichtigsten Spielsysteme, im Menü und als „?“ direkt an der passenden Stelle.
import { esc } from './dom';
import { icon } from './icons';

export interface HelpTopic {
  id: string;
  title: string;
  icon: string;
  short: string;
  body: string;
}

const act = (a: string, data: Record<string, string> = {}) =>
  `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');

const p = (t: string) => `<p>${t}</p>`;
const ul = (items: string[]) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

export const HELP: HelpTopic[] = [
  {
    id: 'start', title: 'Erste Schritte', icon: 'play', short: 'Der Grundablauf in vier Schritten',
    body: [
      p('Du baust Stationen, die aus Rohstoffen Waren herstellen, und verkaufst sie. Mit dem Gewinn wächst dein Imperium – bis zur eigenen Werft.'),
      ul([
        '<b>Fördern:</b> Miner fliegen zu Rohstofffeldern und bringen Erz, Silizium, Eis oder Gas zu ihrer Heimatstation.',
        '<b>Herstellen:</b> Produktionsmodule arbeiten mit den echten X4-Rezepten. Solarkraftwerke liefern Energiezellen, je nach Sonnenlicht im Sektor.',
        '<b>Handeln:</b> Transporter verkaufen Überschüsse und kaufen fehlende Waren ein. NPC-Händler besuchen deine Stationen zusätzlich.',
        '<b>Wachsen:</b> Die Kampagne (unten auf der Karte) führt dich Kapitel für Kapitel. Aufträge bringen Ruf, Ruf öffnet Baupläne und Sektoren.',
      ]),
      p('<b>Gekürzte Texte</b> (mit „…“) klappst du durch Antippen auf; auf Knöpfen und antippbaren Zeilen zeigt langes Drücken den ganzen Text.'),
      p('In der Leiste oben steuerst du die Zeit: Pause oder bis ×60. Dein Imperium läuft auch weiter, wenn die App geschlossen ist (bis zu 8 Stunden).'),
    ].join(''),
  },
  {
    id: 'buildstore', title: 'Baulager und Modulbau', icon: 'box', short: 'Wie Module aus echtem Material entstehen',
    body: [
      p('Jede Station hat von Anfang an ein <b>Baulager</b> – es steht schon vor dem Stationskern und kostet bei der Gründung 50.000 Cr. Module kosten keine Credits, sondern echtes Baumaterial (Claytronik, Energiezellen, Hüllenteile …).'),
      ul([
        '<b>Lieferung:</b> NPC-Händler bringen das Material und werden bei Lieferung bezahlt. Deine Transporter kaufen es am Markt oder bringen Überschüsse eigener Stationen. Schiffe können das Baulager auch ohne Dock beliefern.',
        '<b>Anzeige:</b> Unter „Module“ siehst du je Ware „x von y vorhanden“ für die ganze Bauliste und was unterwegs ist.',
        '<b>Anteiliger Bau:</b> Das Material wird mit dem Fortschritt verbaut. Fehlt etwas, baut das Modul mit dem vorhandenen Material weiter und bleibt sonst beim erreichten Prozentwert stehen.',
        '<b>Umladen:</b> Ware aus dem eigenen Stationslager lädst du mit „Umladen“ selbst ins Baulager und wieder zurück.',
        '<b>Nur eigenes Material:</b> Ohne den Haken „NPC-Händler und Markteinkäufe dürfen liefern“ nimmt das Baulager nur Ware aus deinen Stationen an.',
      ]),
      p('Knappe Waren wie Claytronik sind ein guter Grund für eigene Fabriken.'),
    ].join(''),
  },
  {
    id: 'storage', title: 'Lager, Anteile und Reserve', icon: 'storage', short: 'Container, Feststoff, Flüssig – und wer was bekommt',
    body: [
      p('Es gibt drei Lagerarten: <b>Container</b> (Energiezellen und alle Produkte), <b>Feststoff</b> (Erz, Silizium, Eis) und <b>Flüssig</b> (Wasserstoff, Helium, Methan). Ohne passendes Lager kann eine Station die Ware nicht annehmen.'),
      ul([
        '<b>Größen:</b> Lager S zum Start, M und L per Bauplan beim Handelsvertreter.',
        '<b>Anteile:</b> Der Platz einer Lagerart wird automatisch auf alle Waren der Station verteilt. Im Lager-Reiter stellst du für eine Ware einen festen Anteil ein.',
        '<b>Reserve:</b> So viel behält die Station für die eigene Produktion. Transporter und NPC-Händler verkaufen nur, was darüber liegt.',
      ]),
    ].join(''),
  },
  {
    id: 'trade', title: 'Flugplan und Transporter', icon: 'trader', short: 'Waren fliegen, Lieferreihenfolge',
    body: [
      p('Mit dem <b>Flugplan</b> sagst du einem Schiff in einem Satz, was es tun soll: Welche Ware, von wo, wohin, einmal oder immer wieder. Tippe dafür das Schiff auf der Karte an oder öffne es in der Flotte. Auf der Karte stehen dann an den Stationen Schilder mit den Preisen. Grün heißt: Dort wird eingekauft. Gelb heißt: Dort wird verkauft. Ist es an einer Stelle zu eng, siehst du statt des Schilds einen Punkt. Tippe ihn an, dann klappt das Schild auf.'),
      p('Die <b>Waren</b> kannst du ordnen: nach Gewinn je Minute, nach Gewinn je Fahrt, nach Nähe, von A bis Z oder nach Art. „Nähe“ zeigt zuerst, womit du etwas verdienst, ohne den Sektor zu verlassen. Beim Aussuchen der <b>Orte</b> schaltest du oben zwischen Karte und Liste um. In der Liste steht bei jedem Ort der Preis, wie lange der Flug dauert, wie voll das Lager ist und was dir am Ende übrig bleibt.'),
      p('Bei „immer wieder“ kannst du über „Weiterer Käufer“ bis zu drei Käufer eintragen. Das Schiff fliegt dann jedes Mal zu dem, der gerade am meisten zahlt. Bleibt zu wenig Gewinn übrig, macht es Pause.'),
      p('Ein Transporter kann auch <b>für eine deiner Stationen arbeiten</b>. Dann holt er, was ihr fehlt, und verkauft, was sie übrig hat.'),
      ul([
        '<b>Lieferreihenfolge:</b> Je Station legst du fest, welche eigenen Stationen Überschüsse zuerst bekommen (Prio 1, 2, …). Nimmt eine Station weniger als eine halbe Ladung ab, geht es eine Stufe tiefer; zuletzt wird zum besten Preis verkauft.',
        '<b>NPC-Händler zurückhalten:</b> Optional kaufen NPC-Händler eine Ware erst, wenn die Stationen der Reihenfolge versorgt sind.',
        '<b>Baulager zuerst:</b> Lieferungen fürs Baulager haben Vorrang, auch kleine Restmengen.',
        '<b>Rückladung:</b> Bei „immer wieder“ kann das Schiff auf dem Rückweg Fracht mitnehmen, wenn sich etwas lohnt. Das stellst du im Satz des Flugplans ein.',
      ]),
    ].join(''),
  },
  {
    id: 'unterwegs', title: 'Stationen und Signale', icon: 'game', short: 'Leute kennenlernen, selbst fliegen, Funde bergen',
    body: [
      p('Von einer fremden Station weißt du zuerst nur, womit sie handelt. Dockt eines deiner Schiffe dort zum ersten Mal an, meldet sich jemand bei dir, und du siehst die genauen Mengen. Handeln kannst du auch vorher schon, der Flugplan schätzt dann den Preis.'),
      ul([
        '<b>Stammkunde:</b> Mit jeder Lieferung kennt man dich besser. Stammkunden sehen die Bestände immer aktuell. Wer vertraut ist, wird auch mal um einen Gefallen gebeten, und der wird gut bezahlt.',
        '<b>Vorhaben:</b> Tippe in der Karte einer Station auf den Namen. Dort steht, woran die Leute arbeiten und was ihnen fehlt. Fliegt ein Schiff mit deinen Teilen aus der Werft, siehst du es später in der Streife wieder.',
        '<b>Selbst fliegen:</b> Tippe einen Transporter oder Jäger an und nimm „Selbst fliegen“. Von Hand geflogen ist das Schiff schneller. Mit „Autopilot“ macht es dort weiter, wo es aufgehört hat.',
        '<b>Signale:</b> Hin und wieder taucht ein unbekanntes Signal auf der Karte auf. Flieg hin oder schick ein Schiff. Es kann ein Frachter mit Panne sein, eine Rettungskapsel, treibende Kisten oder etwas Unangenehmes.',
      ]),
    ].join(''),
  },
  {
    id: 'miners', title: 'Miner und Restladung', icon: 'miner', short: 'Was gefördert wird und was bei vollem Lager passiert',
    body: [
      p('Mineral-Miner (Erz, Silizium, Eis, Nividium) und Gassammler (Wasserstoff, Helium, Methan) fördern für ihre Heimatstation. Sie wählen von selbst die Ware, die im Lager am knappsten ist – Rohstoffe für wartende Module zuerst.'),
      p('<b>Abbaudrohnen:</b> Verarbeitet deine Station den Rohstoff selbst, schickt sie dem Miner Drohnen mit, und er ist viel schneller voll. Als Faustregel versorgt ein M-Miner eine bis anderthalb Hallen, zwei S-Miner versorgen eine Halle und ein L-Miner drei. Für den Verkauf an andere fördert ein Miner ohne Drohnen und braucht länger.'),
      p('<b>Restladung:</b> Passt eine Ladung nicht mehr ganz ins Lager, vergleicht die Automatik Nachfüllen (Rest bleibt an Bord), Warten und Verkaufen am Markt. Das Ergebnis siehst du als Fallbetrachtung im Schiffsblatt; du kannst es je Miner auch fest einstellen.'),
    ].join(''),
  },
  {
    id: 'blueprints', title: 'Baupläne, Ruf und Lizenzen', icon: 'lock', short: 'Wo es Baupläne gibt und was sie freischaltet',
    body: [
      ul([
        '<b>Nur vor Ort:</b> Baupläne kaufst du bei Vertretern – Split-Baupläne bei den Handelsvertretern der Handelsposten, waffennahe Teile und Schiffsfertigung bei den Werftvertretern, fremde Bauweisen bei Gesandtschaften.',
        '<b>Ruf:</b> Je Bauplan ist ein Mindestruf bei der Gastgeberfraktion nötig. Ruf gibt es für Kapitel, Lieferaufträge, Schiffsbestellungen und – als kleine Starthilfe bis Stufe 3 – für Aufgaben an Stationen.',
        '<b>Lizenzen:</b> Bauen darfst du nur in Sektoren mit Baulizenz. Neue Sektoren bringen neue Märkte, Felder und Vertreter.',
        '<b>Planer:</b> Im Stationsplaner kannst du mit allen Bauplänen planen; übernommen wird ein Plan erst, wenn du die Baupläne besitzt.',
      ]),
    ].join(''),
  },
  {
    id: 'yard', title: 'Eigene Werft', icon: 'yard', short: 'Schiffe aus eigenen Waren bauen und verkaufen',
    body: [
      p('Mit einer S/M-, L- oder XL-Schiffsfertigung baut eine Station Schiffe aus ihrem Lager – Rumpf und Grundausstattung aus Hüllenteilen, Antriebsteilen, Schild-, Geschütz- und Drohnenkomponenten und mehr.'),
      ul([
        '<b>Vorrat:</b> Die Werft hält ihr Material ständig auf Vorrat, nicht erst bei einer Bestellung.',
        '<b>Bestellungen:</b> Fraktionen bestellen Schiffe zum Marktpreis. Pünktliche Lieferung bringt Credits und Ruf, eine verfallene Bestellung kostet Ruf.',
      ]),
    ].join(''),
  },
  {
    id: 'market', title: 'Märkte und Preise', icon: 'market', short: 'Wie Lagerstand den Preis macht – und warum große Ladungen lohnen',
    body: [
      p('Der Preis einer Ware hängt am Lagerstand der Station: bis 10 % Füllung gilt der <b>Höchstpreis</b>, bei 50 % der <b>Durchschnittspreis</b>, ab 90 % der <b>Tiefstpreis</b> – dazwischen gleitend.'),
      ul([
        '<b>Ein Preis je Ladung:</b> Eine Fuhre wird ganz zum Preis bei Abschluss gehandelt. Erst die nächste Ladung sieht den neuen Lagerstand – große Laderäume handeln so länger zum guten Preis.',
        '<b>NPC-Stationen mit S-Lager:</b> Fabriken, Werften und Wachposten haben kleine Lager. Sie füllen und leeren sich schnell, die Preise schwanken stark – gute Gelegenheiten für schnelle Händler.',
        '<b>Handelsposten:</b> Große Lager, ruhige Preise. Nichts wächst dort von selbst nach: Energiezellen kommen aus den Sonnenwerken, Rohstoffe von Minern, alles andere aus Fabriken und von dir.',
        '<b>Wie viel ist da?</b> Bei jeder Station steht, wie viel sie von einer Ware hat und wie viel sie noch nimmt. Mit dem Handelscomputer (Handel → Forschung) siehst du auch, wie viel sie in der Stunde braucht oder herstellt.',
        '<b>Große Lücken halten nicht lange:</b> Freie Händler fliegen dieselben Strecken wie du. Wo eine Ware knapp und teuer ist, sind sie auch bald da, und der Preis sinkt wieder.',
        '<b>Marktwissen:</b> Live siehst du Preise nur in Quadranten mit eigener Station oder Satellit. Sonst gilt die letzte Momentaufnahme eines vorbeifliegenden oder angedockten Schiffs.',
      ]),
    ].join(''),
  },
  {
    id: 'orders', title: 'Kauf- und Verkaufsorder', icon: 'wallet', short: 'Handeln an der eigenen Station – ganz ohne eigenes Schiff',
    body: [
      p('An jeder Station mit S/M-Dock kannst du für eine Ware Orders setzen (Station → Lager → „Ware einkaufen …“ bzw. „Ware verkaufen …“). Fremde Schiffe erledigen den Transport, bezahlt wird bei Übergabe.'),
      ul([
        '<b>Kauforder:</b> Höchstpreis und Füllstand (Anteil der Lagergrenze). NPC-Händler liefern, solange sie die Ware im Sektor höchstens zu deinem Preis bekommen; NPC-Fabriken bringen ihre Produkte direkt, wenn du mehr bietest als der Handelsposten.',
        '<b>Verkaufsorder:</b> Mindestpreis und Anteil, der im Lager bleibt. Händler kaufen bei dir, wenn sie die Ware anderswo mindestens zu diesem Preis loswerden; NPC-Fabriken holen Vorprodukte direkt, wenn du nicht teurer bist als der Handelsposten.',
        '<b>Beides zugleich:</b> Kauf- und Verkaufsorder derselben Ware laufen parallel – günstig einkaufen, teurer verkaufen: deine Station wird zum Handelsplatz.',
        '<b>Je besser dein Preis, desto häufiger kommen Händler.</b> Deine eigenen Stationstransporter handeln davon unabhängig zu den Preisen der fremden Stationen.',
        '<b>Mit eigenem Schiff:</b> In beiden Dialogen bleibt „Stattdessen mit eigenem Schiff …“ – dann wählst du Schiff, Menge und Handelspartner selbst.',
      ]),
    ].join(''),
  },
  {
    id: 'economy', title: 'Wirtschaftszweige und Fabriken', icon: 'factory', short: 'Wem du lieferst, dessen Zweig wächst',
    body: [
      p('NPC-Fabriken arbeiten nach den X4-Rezepten. Fehlt ein Vorprodukt, steht das Modul still. Rohstoffe holen sie zu gut zwei Dritteln selbst, von allen anderen Vorprodukten nur etwa ein Drittel. Den Rest müssen andere liefern, vor allem du. Läuft eine Ware dauerhaft gut, baut die Fabrik eine weitere Halle dafür, und wo etwas fehlt, gründen die Familien nach und nach neue Fabriken. Wer einer Fabrik regelmäßig etwas bringt, bekommt dort mehr dafür und kauft ihre Waren billiger ein (bis zu 10 %).'),
      ul([
        '<b>Zwei Zweige in Zhin:</b> Die <b>Metallhütte</b> macht aus Erz Veredelte Metalle und Hüllenteile, das <b>Siliziumwerk</b> aus Silizium Siliziumscheiben – der Grundstoff für Mikrochips und Claytronik im Tharka-Elektronikwerk (Cascade).',
        '<b>Wachstum:</b> Läuft eine Fabrik gut (ab 70 % Auslastung), baut sie Module an. Dafür braucht sie Baumaterial wie Hüllenteile und Claytronik, auch von dir.',
        '<b>Wohin alles fließt:</b> Die Werften bauen aus Hüllenteilen, Antrieben, Schilden und Waffen neue Schiffe für die Streifen. Die Streifen kämpfen gegen Xenon und verlieren dabei Schiffe, also bauen die Werften nach. Die Leute in den Sektoren essen, trinken und werden krank.',
        '<b>Nur Überschüsse:</b> Fabriken behalten Zwischenprodukte, die sie selbst weiterverarbeiten, und geben nur ab, was darüber liegt.',
        '<b>Auslastung ansehen:</b> Tippe eine NPC-Fabrik auf der Karte an – du siehst Module, Vorräte, was fehlt und was sie herstellt.',
      ]),
    ].join(''),
  },
  {
    id: 'rights', title: 'Schürfrechte', icon: 'lock', short: 'Wo deine Miner abbauen dürfen',
    body: [
      p('In Sektoren mit deiner Baulizenz (auch im Heimatsektor) sind Grundrohstoffe frei. Anderswo braucht es das Schürfrecht der Fraktion – in der Sektorinfo (ⓘ oben) unter „Wirtschaft“ → „Schürfrechte“.'),
      ul([
        '<b>Grundrohstoffe</b> (Erz, Silizium, Eis, Gas): Ruf 2 + 50.000 Cr je Sektor.',
        '<b>Nividium:</b> Tkr Ruf 5 + 500.000 Cr, Tharka\'s Ravine Ruf 10 + 1,5 Mio Cr, in neuen Sektoren (Aschefelder) Ruf 8 + 1 Mio Cr – setzt das Grundrecht voraus. Im Startsektor gibt es kein Nividium.',
        '<b>Ruf</b> gibt es für Kapitel, Lieferaufträge, Handel mit der Fraktion und (bis Stufe 3) für Aufgaben an ihren Stationen – wer ihre Wirtschaft versorgt, darf auch ihr Nividium abbauen.',
        'Ohne Recht nehmen Miner dort keinen Befehl an.',
      ]),
    ].join(''),
  },
  {
    id: 'ships', title: 'Freie Schiffe und Sektorhandel', icon: 'trader', short: 'Stationshändler, freie Händler und Miner',
    body: [
      ul([
        '<b>Transporter mit Station:</b> Sie kaufen, was sie braucht, und verkaufen ihre Überschüsse – Reichweite nach Pilotenrang (ab drei Sternen auch Nachbarsektoren).',
        '<b>Transporter ohne Station:</b> Sie fliegen nach deinem Flugplan. Unter „Weitere Möglichkeiten“ kannst du sie mit einer Ware auch selbst den besten Käufer im Sektor suchen lassen. Angenommene Lieferaufträge erledigen sie dann zuerst.',
        '<b>Eine Ware je Schiff:</b> Für eine zweite Ware brauchst du ein zweites Schiff, oder du änderst den Flugplan. Einmalige Fahrten gehen jederzeit dazwischen.',
        '<b>Laden und Entladen:</b> Am Dock braucht ein Frachter Zeit, je nach Menge 30 Sekunden bis 2 Minuten. Ein Balken am Schiff zeigt, wie weit er ist. Die Ware ist erst da und bezahlt, wenn alles umgeladen ist. Ein großer Frachter lohnt sich deshalb vor allem mit vollem Laderaum.',
        '<b>So läuft ein Flug ab:</b> Das Schiff legt ab und dreht auf seinen Kurs. Dann lädt der Reiseantrieb (kleine Schiffe 5 Sekunden, mittlere 7, große 15), du siehst das Licht am Heck wachsen. Danach wird es schneller, bis es sein Reisetempo hat, und bremst kurz vor dem Ziel. Andocken dauert noch einmal 10 bis 20 Sekunden. Auf kurzen Wegen kommt ein Schiff deshalb gar nicht auf volles Tempo.',
        '<b>Der Laderaum bleibt manchmal halb leer:</b> Mit jedem Stück, das du kaufst, wird die Ware beim Verkäufer teurer, und mit jedem Stück, das du ablieferst, zahlt der Abnehmer weniger. Das Schiff lädt nur so viel, wie noch etwas einbringt. Dabei zählt es mit, was andere Schiffe schon dorthin bringen. Willst du mehr mitnehmen, stell die Menge im Flugplan selbst ein.',
        '<b>Mindestgewinn:</b> Automatische Fahrten müssen sich lohnen – S 500 Cr, M 2.000 Cr, L 5.000 Cr je Fahrt.',
        '<b>Miner ohne Station:</b> Im Flugplan wählst du das Feld und wer den Rohstoff bekommt. Ohne Angabe geht er an den, der am meisten zahlt.',
      ]),
    ].join(''),
  },
  {
    id: 'fighters', title: 'Kampfschiffe', icon: 'fighter', short: 'Lasso, Befehlskugel, Wache, Patrouille, Geleit',
    body: [
      p('Split-Jäger, Korvetten und Fregatten aus X4 (Jaguar, Mamba, Asp, Balaur, Chimera, Dragon, Cobra). Kaufen unter „Schiff kaufen“ → „Kampf“ oder selbst bauen in einer S/M-Werft – Preise und Material wie im Original, mit Hüllenteilen, Waffen-, Turm- und Schildkomponenten.'),
      ul([
        '<b>Auswählen:</b> Kampfschiff antippen – oder auf der Karte gedrückt halten, bis es kurz vibriert und sich der Ring füllt, dann mit dem Finger einen Kreis um mehrere Kampfschiffe ziehen (Lasso). Andere Schiffe fängt das Lasso nicht.',
        '<b>Befehlskugel:</b> Neben der Gruppe schwebt eine Kugel. Antippen → die Befehle stehen untereinander daneben. Antippen eines Befehls, dann das Ziel auf der Karte. Das Schiffsfenster zeigt nur Werte, keine Befehle.',
        '<b>Wache:</b> kreist um eine eigene Station. So startet jedes neue Kampfschiff – an seiner Heimatstation.',
        '<b>Patrouille:</b> fliegt zufällige Punkte in einem Gebiet ab (25 km bis ganzer Sektor) und hält an jedem kurz. Mitte antippen und den Radius mit dem Finger aufziehen.',
        '<b>Geleit:</b> folgt einem eigenen Frachter oder Miner über alle Sektoren.',
        '<b>Flieg zu:</b> Punkt auf der Karte antippen – das Schiff hält dort Position. Mehrere Schiffe verteilen sich um den Punkt.',
        '<b>Angreifen:</b> Rotte antippen – die Gruppe fliegt hin und greift sie an.',
        '<b>Kampfwert</b> = Hülle/100 + Schild/50 + Schaden je Sekunde/10 – zum Vergleich der Schiffe.',
        '<b>Gegner:</b> Piratenrotten, die Xenon-Streife in Tharka\'s Ravine und Kha\'ak-Schwärme in der Glutsee fliegen sichtbar ein, suchen sich einen beladenen Frachter oder Miner und greifen ihn an – erst dann gibt es den Überfall mit „Selbst übernehmen“. Rotte antippen: Stärke, Ziel und „Kampfschiffe schicken“.',
        '<b>Vorwarnung:</b> Eine neue Rotte sammelt sich zuerst zehn Minuten am Sektorrand – Meldung „gesichtet“, auf der Karte mit Restzeit. Zeit genug, Kampfschiffe zum Abfangen zu schicken oder Frachter umzuleiten. Bei jedem Ereignis (Sichtung, Angriff, Gefecht, Vorfall) läuft die Zeit wieder normal.',
        '<b>Gefecht:</b> Kampfschiffe greifen Gegner in ihrem Wachbereich selbst an (Wache 30 km um die Station, Patrouille im Gebiet, Geleit um den Schützling). Beide Seiten verlieren laufend Stärke nach dem Kampfwert der anderen. Gegner kämpfen bis zum letzten Schiff (Flucht und Abdrehen sind vorerst ausgeschaltet). Rotte antippen → „Selbst übernehmen“: ab einem Stern ist sie vernichtet.',
        '<b>Verluste:</b> S- und M-Schiffe werden zerstört und hinterlassen ein Wrack mit Schrott (40 % ihrer Hüllenteile). Große Schiffe (L, XL) gehen nicht verloren: Zerstörer und Träger nach einem verlorenen Gefecht und große Frachter oder Miner nach einem Überfall, den niemand abwehrt, bleiben kampfunfähig liegen.',
        '<b>Reparieren:</b> Ist die Hülle beschädigt, steht am Schiff der Knopf „Reparieren“ (Flotte, Schiffsblatt und die Zeile unter der Karte). Du wählst, wohin: An einer eigenen Station ist es kostenlos und braucht Hüllenteile aus ihrem Lager. Eine Werft verlangt Geld und nimmt die Hüllenteile aus ihrem Bestand. Hat sie keine, kannst du ihr welche liefern. Danach macht das Schiff von selbst weiter. Kampfschiffe mit Heimatstation fliegen unter 25 % Hülle von allein zur Reparatur nach Hause.',
        '<b>Bergungsschlepper (Manticore):</b> fliegt von selbst zu einem liegengebliebenen Schiff, koppelt in drei Minuten an und schleppt es mit halbem Tempo zu seiner Heimatstation. Dort wird es aus Hüllenteilen repariert (L: eine halbe Stunde, XL: eine Stunde) und arbeitet danach weiter, eine Ladung bleibt an Bord. Ohne Schlepper bleibt es liegen. Kaufen unter „Schiff kaufen“ → „Kampf“.',
        '<b>Rattlesnake:</b> Zerstörer mit vier Hauptgeschützen und achtzehn Türmen (23 Mio. Cr, Bau in einer L-Werft). Die Hauptgeschütze treffen Jäger kaum – im Kampfwert zählen sie nur zu einem Viertel.',
        '<b>Raptor:</b> Träger (XL) mit 590.000 Hülle, 50 Schilden und 101 Türmen (36,6 Mio. Cr, Bau in einer XL-Werft, braucht einen Pier). Sehr langsam. Der Hangar für hundert Jäger hat im Spiel noch keine Aufgabe.',
        '<b>Wracks</b> (auch die der Gegner) antippen → „Bergen“: Einsatz „Bergung unter Beschuss“, der Schrott geht als Hüllenteile in deine Station. Wracks zerfallen nach zwei Tagen.',
        '<b>Großschiffe:</b> Alle paar Stunden taucht ein einzelnes großes Schiff auf (Winkelmarken auf der Karte). Die Letzte Rate kassiert Zoll vor einem Tor, dem Handelsposten oder deiner Station, der Xenon P jagt Frachter, die Kha’ak leeren ein Rohstofffeld. Sobald du eine Werft hast, vermisst die Richtmaß eine Station; entkommt sie mit den Daten, folgt die Senkblei und beschlagnahmt Ware. Antippen → „Lage ansehen“.',
        '<b>Großschiff stellen:</b> Mamba, Dragon, Cobra oder Waran hinschicken. Wachen und Patrouillen greifen es nicht von selbst an. In Schussweite fliegst du selbst (Schweres Gefecht mit genau diesem Schiff und seiner Hülle) oder lässt die Kapitäne kämpfen. Weitere Kampfschiffe binden seine Begleiter. „Abdrehen“ im Pausenmenü rettet dein Schiff, der Gegner behält seine Schäden.',
        '<b>Beuteschiffe:</b> Ergibt sich eine Letzte Rate, Richtmaß oder Senkblei, kannst du sie behalten. Sie steht dann in deiner Flotte, nimmt Befehle an und fliegt im nächsten Schweren Gefecht neben dir, wenn sie mit in Schussweite ist. Oder du schlachtest sie aus: Die Bauteile gehen in deine Werft.',
        '<b>Waran:</b> Sturmfregatte (9,5 Mio. Cr, Bau in einer L-Werft), das einzige eigene Schiff, das der Senkblei ebenbürtig ist.',
        '<b>Sicherheit</b> je Sektor (Sektorinfo → Allgemein): Grundwert der Fraktion, mehr mit Kampfschiffen auf Wache oder Patrouille, weniger mit viel eigenem Verkehr. Je niedriger, desto öfter kommen Gegner.',
        'Das Kampf-Minispiel im Menü bleibt davon unabhängig zum Üben.',
      ]),
    ].join(''),
  },
  {
    id: 'news', title: 'Konto und Nachrichten', icon: 'info', short: 'Wohin das Geld geht – und was passiert ist',
    body: [
      ul([
        '<b>Kontobuch:</b> Tippe oben auf dein Guthaben. Du siehst jede Buchung mit Grund (Handel, Orders an der Station, Aufträge, Bau, Schiffe, Belohnungen), Summen der letzten Stunde und 24 Stunden und eine Aufteilung nach Art. Jede Buchung springt zum Schiff, zur Station oder zum Auftrag.',
        '<b>Nachrichtenblatt:</b> Der Knopf mit der Sprechblase neben „Bauen“ sammelt alle Meldungen – auch die, die unten zu schnell verschwunden sind. Die Zahl zeigt neue wichtige Meldungen.',
        '<b>Direkt handeln:</b> Aus einer Meldung springst du hin – ein Sonderangebot öffnet gleich den Kaufdialog, ein Auftragsangebot den Annehmen-Dialog.',
      ]),
    ].join(''),
  },
  {
    id: 'sectors', title: 'Sektorinfo und Eigenheiten', icon: 'sector', short: 'Was jeden Sektor besonders macht',
    body: [
      p('Das ⓘ oben in der Leiste öffnet die <b>Sektorinfo</b> mit drei Reitern: <b>Allgemein</b> (Beschreibung, Eigenheit, Baulizenz, Aufgaben), <b>Wirtschaft</b> (Felder, Schürfrechte, Markt, Marktdaten) und <b>Erkundung</b> (Späher, Tore, Forschungsakte).'),
      p('Kein Sektor hat alles. Jeder hat ein bis drei <b>Rohstoffe</b> (die kleinen Zeichen auf der Sektorenkarte) und Fabriken, die dazu passen. Was ihnen fehlt, muss aus einem anderen Sektor kommen. Das steht unter „Wirtschaft“ bei „Muss von anderswo kommen“, und genau damit verdienst du dein Geld.'),
      ul([
        '<b>Familie Zhin:</b> Wiederaufbau – die Zhin-Werft zahlt 12 % mehr für Hüllenteile und Claytronik.',
        '<b>Familie Tkr:</b> Stapellauf alle 4 h – eine Stunde lang zahlt die Werft 30 % mehr für ihre Bauteile.',
        '<b>Tharka\'s Cascade:</b> Gasgezeiten – die Gasfelder geben im Drei-Stunden-Takt 70 bis 150 % her.',
        '<b>Tharka\'s Ravine:</b> Xenon-Streife alle 5 h für 25 min – Miner ruhen, Schiffe fliegen mit 60 %.',
        '<b>Rhy\'s Defiance:</b> Patrouillenkorridor – Schiffe fliegen mit 120 %.',
        '<b>Heart of Acrimony:</b> Kometenschweif – Eis und Methan wachsen doppelt so schnell nach.',
        '<b>Zyarth\'s Dominion:</b> Thronmarkt – Schiffstechnik bringt 10 % mehr.',
        '<b>Glutsee I:</b> 1000 % Sonne, im Strahlungssturm alle 3 h 3000 %. Ohne Kühlmantel und Kühlmittel überhitzen Stationen. Nur hier laufen Sonnenöfen.',
        '<b>Die Aschefelder:</b> Staub – Miner fördern 30 % mehr, Schiffe fliegen mit 80 %.',
        '<b>Der Schmiedestern:</b> Pulsar – das Licht schwankt im Zwei-Stunden-Takt zwischen 60 und 300 %.',
      ]),
    ].join(''),
  },
  {
    id: 'explore', title: 'Sektorenkarte und Erkundung', icon: 'galaxy', short: 'Späher, Peilung und erloschene Tore',
    body: [
      p('Oben links auf den Sektornamen tippen öffnet die <b>Sektorenkarte</b>: alle bekannten Sektoren, die Sprungtore dazwischen und der unbekannte Raum. Einen Sektor antippen zeigt seine Karte mit den Reitern Allgemein, Wirtschaft und Erkundung; „Hinfliegen“ wechselt dorthin. Der Stern oben öffnet die <b>Forschungsakte</b>.'),
      ul([
        '<b>Späher</b> (140.000 Cr, Reiter „Erkundung“): fliegt über die bekannten Tore in einen Sektor – 20 Minuten je Tor – und sucht dort eine Viertelstunde nach erloschenen Toren.',
        '<b>Peilen:</b> „Peilen und … schicken“ startet die Richtantenne. Links wischen dreht die Antenne, rechts wischen stimmt die Frequenz ab, bis die Welle ruhig schwingt. Wer das Signal hält, findet ein vorhandenes Tor sicher; „Nur schicken“ findet es nur in drei von zehn Fällen. Jedes Gebiet stört anders: Sonnenstürme, Echos, Brechung, Taktsignale.',
        '<b>Keine Spur</b> heißt entweder Pech oder wirklich nichts – die Suche verrät es nicht.',
        '<b>Tor instand setzen:</b> „Baustelle einrichten“ → Waren direkt aus deinen Stationslagern liefern (ohne Schiff). Was fehlt, verkaufen Händler mit 40 % Aufschlag. Sind alle Waren da, dauert die Montage eine halbe Stunde. Je weiter draußen, desto mehr Material.',
        '<b>Hindurchschicken:</b> Ist das Tor offen, fliegt ein Späher hindurch. Der neue Sektor kommt in die Forschungsakte und kann selbst wieder tote Tore haben.',
      ]),
    ].join(''),
  },
  {
    id: 'incidents', title: 'Vorfälle und Aufgaben', icon: 'game', short: 'Minispiele, die im Spiel etwas bewirken',
    body: [
      p('<b>Vorfälle</b> entstehen etwa einmal je Spielstunde, ab Kapitel 5. Eine Leiste über dem Kapitelziel zeigt sie mit „Selbst übernehmen“. Wer nicht spielt, bekommt nach Ablauf der Frist ein mittleres Ergebnis – selbst spielen ist nie Pflicht.'),
      ul([
        '<b>Überfall</b> auf einen beladenen Frachter (Kampf): ohne dich 15 % der Ladung weg, selbst verteidigt nichts, mit drei Sternen dazu 3.000 Cr Kopfgeld.',
        '<b>Störung</b> in einem Produktionsmodul (Rohr-Puzzle): halbe Leistung, bis sie behoben ist; ohne dich nach 90 min mit 20 Hüllenteilen.',
        '<b>Reiche Ader</b> bei einem Miner (Erz- oder Gasabbau): Bonusware ins Lager, selbst abgebaut bis zu einem vollen Laderaum.',
        '<b>Gasschwade</b> bei Flut in Tharka\'s Cascade (Gassammeln): wie die Ader, für Gassammler.',
        '<b>Sonderfracht</b> bei einem Lieferauftrag (Frachtraum): gut gepackt bis 30 % Aufschlag auf den Lohn, ohne dich der normale Lohn.',
        '<b>Eilzuschlag</b> für einen Frachter auf langer Strecke (Superhighway): schnell geflogen bis 15 % des Ladungswerts extra.',
        '<b>Andocken im Sturm</b> von Glutsee I (Orbit-Andocken): ohne dich werden 10 % der Ladung beschädigt, sauber angedockt nichts.',
      ]),
      p('<b>Aufgaben an Stationen</b> stehen in der Sektorinfo unter „Allgemein“ und in der Karte der Station, je Sektor zwei, alle 3 h neu. Lohn ab einem Stern: Credits, Modteile und Ruf – Ruf nur bis Stufe 3 und höchstens 0,5 je Fraktion und Spieltag.'),
    ].join(''),
  },
];

export const HELP_MAP: Record<string, HelpTopic> = Object.fromEntries(HELP.map((h) => [h.id, h]));

/** Kleiner „?“-Knopf, der das passende Hilfethema öffnet */
export function helpBtn(topic: string): string {
  const t = HELP_MAP[topic];
  return t ? `<button class="help-q" ${act('help', { topic })} aria-label="Hilfe: ${esc(t.title)}" title="Hilfe: ${esc(t.title)}">?</button>` : '';
}

/** Liste aller Themen (Menü und Hilfe-Dialog) */
export function helpList(): string {
  return `<div class="box rows">${HELP.map((h) => `<div class="row tap" ${act('help', { topic: h.id })} data-key="help-${h.id}">${icon(h.icon, 20)}<div class="grow"><div class="title" style="font-weight:500">${esc(h.title)}</div><div class="sub wrap">${esc(h.short)}</div></div>${icon('chev', 20, 'chev')}</div>`).join('')}</div>`;
}

/** Inhalt des Hilfe-Dialogs: ein Thema oder die Übersicht */
export function helpModalParts(topic?: string): { title: string; body: string; foot: string } {
  const t = topic ? HELP_MAP[topic] : undefined;
  if (!t) return { title: 'Hilfe', body: helpList(), foot: `<button class="btn primary" ${act('modal-close')}>Fertig</button>` };
  return {
    title: t.title,
    body: `<div class="help-body">${t.body}</div>`,
    foot: `<button class="btn" ${act('help', { topic: '' })}>Alle Themen</button><button class="btn primary" ${act('modal-close')}>Verstanden</button>`,
  };
}
