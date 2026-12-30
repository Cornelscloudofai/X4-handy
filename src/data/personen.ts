// Wer auf den Stationen das Sagen hat. Jede Person begrüßt dein erstes Schiff, meldet sich als Stammkunde wieder und bittet später um Gefallen.
// Regeln wie bei den Gesprächen (CLAUDE.md): ganze gesprochene Sätze, jede Figur auf ihre Art, kein Spruch als Schluss.
import { NPC_MAP, SECTOR_MAP } from './sectors';
import type { Zeile } from './gespraeche';

export interface Person {
  name: string;
  rolle: string;
  farbe: string;
  /** Erster Besuch */
  gruss: string[];
  /** zwei Antworten und was darauf gesagt wird */
  wahl: [string, string][];
  /** wird Stammkunde */
  stamm: string;
  /** gehört fast dazu */
  freund: string;
}
const p = (name: string, rolle: string, farbe: string, gruss: string[], wahl: [string, string][], stamm: string, freund: string): Person => ({ name, rolle, farbe, gruss, wahl, stamm, freund });

export const PERSONEN: Record<string, Person> = {
  zhin: p('Tar Zhin', 'führt den Handelsposten', '#e8b878',
    ['Ach, ihr seid das von der Außenstation. Kerra hat schon von euch erzählt.', 'Also, bei mir läuft es so: Was ihr bringt, wiege ich, und was ihr holt, wiege ich auch. Dann streitet sich hinterher keiner.'],
    [['Klingt vernünftig.', 'Finde ich auch. Die Tkr finden es kleinlich, aber die haben auch noch nie eine Palette doppelt bezahlt.'], ['Wiegst du wirklich alles?', 'Alles. Neulich sogar einen Hund, der stand zufällig auf der Waage.']],
    'Ihr wart ja schon wieder da. Ich schicke euch ab jetzt jeden Abend die Bestände rüber, dann müsst ihr nicht extra anfragen.',
    'Wenn ich mal etwas ganz dringend brauche, darf ich mich dann direkt bei euch melden? Ich will das nicht gleich jedem auf die Tafel schreiben.'),
  'zhin-werft': p('Sae Zhin', 'Werftmeisterin', '#ff9d76',
    ['Mensch, da seid ihr ja mal persönlich! Passt auf mit dem Kabel da vorn, das ist nur mit Band geflickt.', 'So, das ist meine Helling. Das, was da liegt, soll mal ein Streifenschiff werden. Im Moment ist es eher eine Sammlung von Löchern.'],
    [['Was fehlt denn noch?', 'Immer das, was gerade keiner hat. Die Liste hängt am Tor, schaut einfach drauf. Was ihr bringt, wird am selben Tag eingebaut.'], ['Das wird schon.', 'Na klar wird das! Ich schimpfe nur, weil es dabei schneller geht.']],
    'Ich habe euch jetzt einen eigenen Haken in die Halle gemacht, für eure Lieferscheine. Und die Lagerliste geht ab heute direkt an euch raus.',
    'Du, ich sag es nur dir: Wenn mir beim Bauen etwas ausgeht, funke ich zuerst euch an. Die anderen können sich hinten anstellen.'),
  'zhin-wacht': p('Orek', 'Wachführer am Grenzposten', '#9fc3ff',
    ['Grenzposten Zhin, ihr dürft anlegen. Bitte langsam, die linke Klammer hakt seit dem Angriff.', 'Wir sind hier zu elft. Früher waren wir dreißig, also wundert euch nicht, wenn der Kaffee von jemandem kommt, der gerade noch am Geschütz saß.'],
    [['Was braucht ihr am meisten?', 'Raketenteile. Und Schildteile, wenn ihr welche findet. Mit leeren Magazinen fliegt die Streife eben nur halb so mutig los.'], ['Der Kaffee ist gut.', 'Dann seid ihr der Erste, der das sagt. Ich richte es aus.']],
    'Die Streife hat gefragt, wer uns das Zeug immer bringt. Ich habe ihnen euren Schiffsnamen gegeben. Unsere Lagerliste bekommt ihr ab jetzt auch.',
    'Falls es hier mal eng wird, melde ich mich zuerst bei euch, ja? Ihr kommt wenigstens, wenn man ruft.'),
  'zhin-huette': p('Bram', 'Hüttenmeister', '#ffb070',
    ['Kommt rein, aber fasst nichts an, das Geländer ist heiß. Nein, wirklich, das ist kein Spruch.', 'Hinten machen wir Metall, vorne walzen wir daraus Hüllenteile. Ohne Graphen steht vorne alles still, und das ist ungefähr jeden zweiten Tag so.'],
    [['Wir bringen euch Graphen.', 'Das wäre großartig. Dann muss ich die Schicht nicht wieder zum Fegen schicken.'], ['Wie heiß ist es da drin?', 'Heiß genug, dass mir letzte Woche das Brot im Spind getoastet ist.']],
    'Seit ihr so regelmäßig kommt, haben wir vorne kaum noch Stillstand. Ich mache euch einen besseren Preis und schicke euch jeden Abend die Bestände.',
    'Wenn uns das Graphen ausgeht, rufe ich gleich bei euch an. Dann sparen wir uns beide den Umweg über die Tafel.'),
  'zhin-silizium': p('Mira Tal', 'Schichtleiterin', '#c9d6ff',
    ['Guten Tag. Zieht ihr euch bitte die Überschuhe an? Ein Krümel auf der Scheibe, und die ganze Lage ist hin.', 'Wir schneiden hier Siliziumscheiben. Klingt langweilig, ist es auch, aber ohne uns gäbe es keinen einzigen Mikrochip.'],
    [['Und wer kauft die?', 'Das Elektronikwerk in der Kaskade nimmt fast alles. Die rufen auch gern nachts an.'], ['Die Überschuhe sind zu klein.', 'Die sind jedem zu klein. Wir haben mal eine falsche Lieferung bekommen, und jetzt müssen die erst aufgebraucht werden.']],
    'Ihr habt inzwischen eigene Überschuhe bei uns im Regal, in der richtigen Größe. Und die Zahlen schicke ich euch jeden Tag mit.',
    'Wenn bei uns etwas fehlt, darf ich dann direkt anrufen? Ich telefoniere nicht gern mit Leuten, die ich nicht kenne.'),
  'zhin-sonne': p('Der alte Joss', 'hütet die Spiegel', '#ffe08a',
    ['Oh, Besuch. Setzt euch, irgendwo ist hier noch ein Stuhl. Der Hocker geht auch.', 'Viel passiert bei mir nicht. Die Sonne scheint, die Spiegel drehen sich, und hinten kommen Energiezellen raus. Ich putze.'],
    [['Ganz allein?', 'Mit einer Katze. Die putzt nicht mit, aber sie schaut mir dabei zu.'], ['Klingt nach einem guten Leben.', 'Ist es auch. Nur wenn die Sonne stürmt, dann kleben mir die Spiegel fest, und dann fluche ich.']],
    'Ich habe der Katze erzählt, dass ihr heute kommt. Sie ist trotzdem eingeschlafen. Hier, nehmt die Liste mit, ich schreibe sie euch jetzt jeden Tag.',
    'Wenn ich mal etwas brauche, frage ich euch, ja? Die jungen Leute vom Posten verstehen mich am Funk immer so schlecht.'),
  tkr: p('Rha Tkr', 'führt Posten und Werft', '#ff8d7a',
    ['Aha. Zhin schickt also wieder Schiffe los. Das hätte ich so schnell nicht gedacht, ganz ehrlich.', 'Wir sind Posten und Werft in einem. Vorne wird gehandelt, hinten gehämmert, und wenn ein Schiff vom Stapel läuft, zahle ich gut für Teile.'],
    [['Zhin kommt wieder auf die Beine.', 'Das höre ich gern. Mit euch streitet es sich nämlich besser als mit den Rhy.'], ['Wie gut zahlst du denn?', 'So gut, dass ich mich hinterher ärgere. Reicht das?']],
    'Gut, ihr seid zuverlässig, das muss ich zugeben. Ab heute bekommt ihr meine Bestände jeden Abend, die Rhy bekommen sie nicht.',
    'Sag das nicht weiter, aber wenn ich wirklich in der Klemme sitze, rufe ich lieber euch an als meinen eigenen Vetter.'),
  'tkr-schmiede': p('Hanno Tkr', 'Schmied', '#ffb070',
    ['Moment, ich höre nichts, ich muss erst die Presse ausmachen. So. Wer seid ihr?', 'Hüllenteile, Metall, und in der Ecke basteln wir an Scannern. Die Ecke gehört meiner Tochter, da darf ich nicht hin.'],
    [['Warum darfst du da nicht hin?', 'Weil ich einmal gegen einen Tisch gestoßen bin. Einmal! Das war vor sechs Jahren.'], ['Was kaufst du an?', 'Erz, Graphen, Silizium. Und Ohrstöpsel, aber die kriegt ihr nirgends her.']],
    'Meine Tochter sagt, ihr dürft jetzt sogar in ihre Ecke. Ich immer noch nicht. Die Lagerliste kommt ab heute jeden Tag zu euch.',
    'Wenn uns etwas ausgeht, melde ich mich. Schreit einfach laut, falls ich nicht gleich antworte.'),
  'tkr-wacht': p('Leutnant Vossa', 'Wachstation', '#9fc3ff',
    ['Ihr seid nicht angemeldet. Wartet, doch, hier steht ihr, ich habe die Liste falsch herum gehalten.', 'Lange Nacht gewesen. Die Xenon testen gerade, wie weit sie kommen, bevor wir wach werden.'],
    [['Und, wie weit kommen sie?', 'Letzte Nacht bis zum äußeren Feld. Uns hat ein Schiff gefehlt, sonst wären sie nicht so weit gekommen.'], ['Schlaft mal aus.', 'Gern. Sagt ihr das den Xenon, oder soll ich?']],
    'Die Mannschaft kennt euch inzwischen am Triebwerk. Ich schicke euch unsere Bestände, dann seht ihr selbst, wo es klemmt.',
    'Wenn hier Alarm ist und ihr seid in der Nähe, dann funke ich euch direkt an. Ist das in Ordnung für euch?'),
  'tkr-legierung': p('Wenka Tkr', 'Schmelzmeisterin', '#ff9d5c',
    ['Kommt rein, kommt rein, aber macht die Klappe hinter euch zu, sonst zieht es mir den Ofen kalt.', 'Also, wir machen hier Teladianium und Gitterplatten, und wenn irgendwo ein Rumpf übrig bleibt, schmelze ich den auch noch ein. Erz habe ich genug vor der Tür. Nur das Helium muss immer jemand aus der Kaskade rüberholen.'],
    [['Hanno ist dein Bruder, oder?', 'Mein Vetter. Er hört nichts, und ich rede zu viel, das passt eigentlich ganz gut.'], ['Ihr schmelzt alte Schiffe ein?', 'Na ja, was soll ich denn sonst damit machen? Letzte Woche war ein Xenon dabei, den haben wir vorsichtshalber zweimal eingeschmolzen.']],
    'Ihr schon wieder, schön! Setzt euch doch. Ich habe der Schicht gesagt, sie soll euch die Lagerzahlen jeden Abend rüberschicken, dann müsst ihr nicht immer extra fragen.',
    'Du, wenn mir hier mal der Ofen leerläuft, dann rufe ich euch an, ja? Bis der wieder heiß ist, dauert es nämlich zwei Tage, und Hanno macht sich dann immer lustig über mich.'),
  cascade: p('Dal Rhan', 'führt den Handelsposten', '#c5b3ff',
    ['Willkommen in der Kaskade. Sagt mal, habt ihr zufällig etwas zu essen dabei? Nein, nicht zum Verkaufen, ich habe nur seit heute früh nichts gehabt.', 'Bei uns dreht sich alles um Elektronik. Chips, Claytronik, Kühlmittel. Essen wächst hier keins, das merkt ihr an den Preisen.'],
    [['Ich habe noch einen Riegel.', 'Du bist ein guter Mensch. Oder was auch immer du bist, ich sehe das am Funk nicht.'], ['Dann bringen wir nächstes Mal Lebensmittel mit.', 'Macht das bloß. Ihr werdet sie schneller los, als ihr ausladen könnt.']],
    'Schön, dass ihr wieder da seid, und danke noch mal für letztes Mal. Ich trage euch in den Verteiler ein, dann habt ihr unsere Zahlen immer frisch.',
    'Falls bei uns etwas knapp wird, sage ich euch zuerst Bescheid. Ihr könnt ja dann immer noch Nein sagen.'),
  'cascade-werft': p('Meister Tuk', 'Kaskaden-Werft', '#ff9d76',
    ['Hm. Zhin, ja? Sae hat bei mir gelernt. Hat sie euch das erzählt?', 'Hat sie nicht, dachte ich mir. Gut, stellt die Kisten da ab. Ich baue Streifenschiffe und kleine Frachter, eins nach dem anderen, und ich lasse mich nicht hetzen.'],
    [['Sae schimpft genau wie du.', 'Das hat sie sich selbst beigebracht. Ich brumme nur.'], ['Was liegt gerade auf der Helling?', 'Eins, dem noch einiges fehlt. Geht ruhig mal drumherum, das kostet nichts.']],
    'Ihr bringt ordentliche Ware. Verbeult ist da nie etwas. Ich lasse euch die Lagerliste schicken.',
    'Wenn ich Teile brauche, frage ich euch zuerst. Und grüßt Sae, sie soll sich mal wieder melden.'),
  'cascade-elektronik': p('Ilen Rhan', 'leitet die Fertigung', '#8fe0d0',
    ['Bitte die Magnete draußen lassen. Und die Uhr auch, falls die ein Uhrwerk hat. Danke, das ist nicht böse gemeint.', 'Wir machen hier Claytronik und Chips. Die ganze Gegend baut damit, und trotzdem fragt mich jeder, warum das so lange dauert.'],
    [['Und warum dauert es so lange?', 'Weil uns ständig etwas fehlt! Mal Kühlmittel, mal Siliziumscheiben, und immer genau das, was gestern noch da war.'], ['Ich habe keine Uhr.', 'Sehr angenehm. Dann könnt ihr auch in die hintere Halle schauen.']],
    'Seit ihr liefert, laufen bei uns zwei Schichten durch. Ich gebe euch einen Zugang zu unseren Beständen, dann müsst ihr nicht mehr raten.',
    'Kann ich euch direkt anrufen, wenn eine Linie stehen bleibt? Meistens ist es dringend, tut mir leid.'),
  'cascade-labor': p('Mirel Rhan', 'leitet das Labor', '#9fe0ff',
    ['Hallo? Ach, ihr seid ja schon drin. Entschuldigt, ich war gerade am Zählen, und jetzt muss ich wieder von vorn anfangen.', 'Vorne machen wir Stimulanzien, die gehen an die Nachtwachen. Und hinten wachsen die Rechnerplatten für die ganz großen Schiffe. In jeder einzelnen stecken dreißig Brocken Erz und noch mal so viel Silizium, das glaubt mir nie jemand.'],
    [['Nimmst du die Stimulanzien auch selbst?', 'Einmal. Da habe ich in einer Nacht das ganze Lager nach Farben sortiert, und danach habe ich zwei Tage geschlafen.'], ['Wer kauft denn solche Platten?', 'Eigentlich immer der Thron. Die bauen sie in ihre Zerstörer ein und schreiben mir hinterher, dass es zu teuer war.']],
    'Ach, ihr seid das, kommt rein. Ich habe euch in den Verteiler eingetragen, ihr bekommt unsere Bestände jetzt jeden Morgen. Also, wenn ich daran denke. Wisst ihr was, ich stelle mir einen Wecker.',
    'Darf ich euch anrufen, wenn das Silizium ausgeht? Auch nachts? Ich merke es nämlich meistens nachts.'),
  ravine: p('Kro Tharka', 'führt den Handelsposten', '#ff7a6a',
    ['Ihr seid durch die Schlucht gekommen? Allein? Dann trinkt erst mal was.', 'Hier draußen ist es ruhig, bis es das nicht mehr ist. Wir brauchen alles, was schießt oder etwas aushält, und wir zahlen auch dafür.'],
    [['Wie oft kommen die Xenon?', 'Oft genug, dass wir die Teller im Regal festgeschraubt haben.'], ['Danke, das tut gut.', 'Trink langsam, das ist selbst gebrannt. Mein Bruder sieht seitdem alles ein bisschen blau.']],
    'Die meisten kommen einmal her und dann nie wieder. Ihr kommt immer noch. Ich schicke euch unsere Zahlen, das mache ich sonst bei keinem.',
    'Wenn hier etwas fehlt, geht es meistens gleich um viel. Darf ich euch dann anfunken?'),
  'ravine-bastion': p('Hauptmann Sorra', 'Schluchtbastion', '#9fc3ff',
    ['Bastion an Frachter: Bleibt bitte im blauen Licht, links davon liegen noch Minen. Unsere eigenen, leider.', 'So. Von hier starten die Schiffe, die euch den Weg freihalten. Je voller unser Magazin, desto mehr kommen davon zurück.'],
    [['Wie viele habt ihr zuletzt verloren?', 'Letzten Monat neun. Die Besatzungen haben wir fast alle rausgeholt, das ist das Wichtigste.'], ['Warum räumt ihr die Minen nicht weg?', 'Weil derjenige, der sie gelegt hat, den Plan verlegt hat. Wir suchen noch, beides.']],
    'Ihr habt uns letzte Woche wirklich geholfen, das wollte ich mal sagen. Unsere Lagerliste geht ab heute an euch.',
    'Ich habe euch in den Rufplan eingetragen, gleich hinter der Streife. Wenn es brennt, melde ich mich.'),
  'ravine-verbund': p('Tesk', 'Werkmeister', '#b9b0ff',
    ['Nicht erschrecken, das Knallen gehört dazu. Wir pressen gerade.', 'Verbundstoffe und Raketenteile. Fragt mich nicht, warum man das ausgerechnet in der gefährlichsten Ecke baut, das haben andere entschieden.'],
    [['Weil der Weg zur Bastion kurz ist?', 'Ja. Ja, das stand auch in dem Brief. Trotzdem.'], ['Und wenn es mal falsch knallt?', 'Dann hört ihr es bis Zhin.']],
    'Ihr zuckt inzwischen gar nicht mehr, wenn es knallt. Das gefällt mir. Hier sind unsere Bestände, ab jetzt jeden Tag.',
    'Falls uns Graphen oder Metall ausgeht, sag ich euch Bescheid. Bitte kommt dann schnell, ich mag es nicht, wenn es hier still ist.'),
  'ravine-halbleiter': p('Krel Tharka', 'führt das Halbleiterwerk', '#8fb8ff',
    ['Ihr wart bei meinem Bruder, stimmt’s? Das rieche ich. Trinkt bloß nicht mehr als ein Glas von dem Zeug.', 'Ich sehe seitdem alles ein bisschen blau. Bei Siliziumscheiben ist das übrigens praktisch, da fällt mir jeder Kratzer sofort auf. Das Silizium holen wir gleich hier aus dem Feld nebenan, bessere Lage gibt es gar nicht.'],
    [['Und die Xenon?', 'Die kommen alle fünf Stunden. Dann machen wir das Licht aus und spielen Karten, bis es vorbei ist.'], ['Welche Farbe hat denn mein Schiff?', 'Blau. Aber das sage ich bei jedem, also gib nichts drauf.']],
    'Ich habe zu Kro gesagt, die sind in Ordnung, die schütteln die Kisten nicht. Unsere Bestände gehen ab heute jeden Tag an euch raus.',
    'Wenn die Scheiben liegen bleiben oder uns etwas fehlt, darf ich mich dann bei euch melden? Mein Bruder sagt immer ja und vergisst es dann.'),
  'ravine-hof': p('Mutter Harka', 'bewirtschaftet den Schluchthof', '#b6d97a',
    ['Wer hat euch denn hergeschickt? Kro? Na gut, dann kommt rein, aber putzt euch vorher die Füße ab.', 'Das hier ist ein Kräutergarten, falls mal jemand fragt. Sumpfpflanzen, für den Rücken. Was die Leute hinterher daraus machen, geht mich ja nichts an.'],
    [['Und was ist in den Säcken da hinten?', 'Das ist auch für den Rücken. Frag nicht so viel, Kind, trink lieber deinen Tee.'], ['Weiß Hauptmann Sorra davon?', 'Die holt sich doch selbst jeden Monat was. Ganz schlimmer Rücken, die arme Frau.']],
    'Ach, da seid ihr ja wieder. Ich habe euch Kuchen aufgehoben, den ohne Kräuter. Und den Zettel mit den Beständen lege ich euch jetzt jeden Tag dazu.',
    'Wenn mir das Wasser ausgeht, dann vertrocknen mir die Beete in zwei Tagen. Da darf ich euch doch anrufen, oder?'),
  rhy: p('Zyr Rhy', 'führt den Handelsposten', '#f0c75e',
    ['Ihr seid also die aus Zhin. Setzt euch. Nicht auf den Stuhl, der gehört meinem Großvater, der kommt gleich zurück.', 'Unsere Familie treibt seit elf Generationen Handel. Wir sind höflich, wir sind pünktlich, und wir merken uns, wer es nicht ist.'],
    [['Wir bemühen uns.', 'Das sieht man. Eure Papiere waren richtig ausgefüllt, das hatten wir hier seit Wochen nicht.'], ['Kommt der Großvater wirklich?', 'Jeden Nachmittag. Er kauft nichts, er sagt nur, dass früher alles billiger war.']],
    'Mein Großvater hat euch heute gegrüßt. Das macht er sonst nie. Ihr bekommt ab jetzt unsere Bestände, wie es sich unter Bekannten gehört.',
    'Die Familie würde sich im Notfall gern zuerst an euch wenden. So etwas entscheiden wir hier übrigens gemeinsam, es war einstimmig.'),
  'rhy-werft': p('Meister Gra Rhy', 'Patriarchenwerft', '#ff9d76',
    ['Schaut euch ruhig um, aber bitte nicht mit den Fingern an den Lack. Der ist noch nicht trocken.', 'Bei uns bekommt jedes Schiff drei Schichten. Die Tkr sagen, eine reicht. Schaut euch deren Schiffe an, und dann sagt mir, wer recht hat.'],
    [['Drei Schichten, eindeutig.', 'Ich sage meinen Leuten, dass ihr das gesagt habt. Die streichen nämlich nicht gern.'], ['Hilft der Lack im Gefecht?', 'Kein bisschen. Aber es sieht hinterher besser aus.']],
    'Eure Teile passen auf Anhieb, das bin ich gar nicht gewohnt. Ich lasse euch die Lagerliste schicken.',
    'Wenn ein Schiff wegen einer Kiste Teile liegen bleibt, ärgert mich das tagelang. Darf ich mich dann bei euch melden?'),
  'rhy-raffinerie': p('Oda Rhy', 'Raffinerie', '#ffb070',
    ['Hallo! Entschuldigt den Geruch, der geht nach ein paar Minuten weg. Oder man gewöhnt sich dran, das weiß keiner so genau.', 'Metall, Antimateriezellen und Antriebsteile. Alles, was stinkt, landet bei mir, sagt mein Bruder.'],
    [['So schlimm ist es gar nicht.', 'Das ist lieb gelogen. Kommt gern wieder.'], ['Antimaterie? Hier drin?', 'Hinter vier Türen. Die dritte klemmt, aber die anderen sind gut.']],
    'Mein Bruder fragt schon, wann ihr wiederkommt, weil dann die Halle voll läuft. Hier, unsere Bestände, ab heute täglich.',
    'Ich habe eure Rufnummer jetzt an die Wand gehängt, neben die vom Arzt. Das ist als Kompliment gemeint.'),
  'rhy-sonne': p('Pell', 'Technikerin', '#ffe08a',
    ['Oh, hallo, ich bin nur die Technikerin. Also, eigentlich bin ich hier alles, es gibt ja sonst niemanden.', 'Ihr könnt Energiezellen haben, so viele ihr wollt. Nehmt bitte die von links, die rechts sind noch warm.'],
    [['Ist dir nicht langweilig?', 'Manchmal. Ich habe angefangen, die Schiffe zu zählen. Ihr seid heute Nummer vierzehn.'], ['Links, verstanden.', 'Danke! Beim letzten Mal hat jemand die warmen genommen und dann den ganzen Funk vollgejammert.']],
    'Ihr seid jetzt schon öfter hier gewesen als mein Vorgesetzter. Ich schicke euch die Zahlen einfach jeden Tag mit.',
    'Wenn etwas fehlt, darf ich euch fragen? Mein Vorgesetzter antwortet immer erst nach einer Woche.'),
  'rhy-farm': p('Nessa Rhy', 'Agrarring', '#a9d98f',
    ['Willkommen auf dem Ring! Tretet bitte nicht auf die kleinen Schilder, da ist gestern gesät worden.', 'Weizen, Gewürze und hinten die Kräuter für die Medizin. Riecht besser als bei meiner Schwester in der Raffinerie, oder?'],
    [['Viel besser.', 'Das sage ich ihr. Sie wird es abstreiten.'], ['Was braucht ihr zum Anbauen?', 'Wasser, Wasser und Energie. Und jemanden, der die Vögel fängt. Fragt nicht, wie die hierhergekommen sind.']],
    'Ich habe euch einen Sack Gewürze hingestellt, der ist geschenkt. Und unsere Bestände bekommt ihr jetzt jeden Morgen.',
    'Wenn das Wasser knapp wird, habe ich nicht viel Zeit. Darf ich dann gleich bei euch anrufen?'),
  'rhy-brennerei': p('Tamo Rhy', 'Brennmeister', '#f2b06a',
    ['Herzlich willkommen! Probieren dürft ihr leider nichts, ihr müsst ja noch fliegen. Na ja, einen Löffel vielleicht.', 'Aus dem Weizen von Nessa brenne ich Raumsprit, und nebenan pressen wir Öl aus Sonnenaufgangsblumen. Mit dem Öl verdiene ich mehr, aber gefragt werde ich immer nur nach dem Sprit.'],
    [['Einen Löffel nehme ich.', 'So! Und jetzt sag mal ehrlich, schmeckst du den Kümmel? Nein? Dann muss da mehr rein.'], ['Trinkt man das auch am Thron?', 'Das darf ich eigentlich nicht sagen. Aber letzte Woche gingen sechs Kisten nach Zyarth, und für die Triebwerke waren die nicht.']],
    'Da seid ihr ja! Der alte Herr vom Posten war auch gerade hier und hat gesagt, früher war mehr Kümmel drin. Ich schicke euch ab jetzt jeden Abend, was wir im Keller haben.',
    'Wenn mir der Weizen ausgeht, sitze ich hier mit kalten Kesseln. Kann ich mich dann gleich bei euch melden, bevor Nessa wieder sagt, ich soll besser planen?'),
  hoa: p('Vex Dravh', 'führt den Handelsposten', '#8fe0b0',
    ['Na, das ist ja eine Überraschung. Zhin war bestimmt ein Jahr nicht mehr bei uns.', 'Wir sind die, bei denen das Essen herkommt. Fleisch, Obst, Wasser. Dafür haben wir nichts, was brummt oder leuchtet. Falls ihr also Technik übrig habt, immer her damit.'],
    [['Nehmen wir gleich etwas mit?', 'Nehmt das Obst, das hält sich nicht. Beim Fleisch habt ihr zwei Tage.'], ['Was heißt, nichts, was leuchtet?', 'Im Gang drei ist seit März das Licht aus. Man gewöhnt sich dran, aber man stößt sich.']],
    'Im Gang drei brennt wieder Licht, das haben wir von eurem Geld bezahlt. Also, von unserem. Ihr wisst, was ich meine. Die Bestände schicke ich euch ab jetzt.',
    'Ich würde euch gern direkt fragen, wenn uns etwas fehlt. Auf der Tafel liest das sowieso nur der Koch.'),
  'hoa-habitat': p('Ama Dravh', 'Sprecherin der Bewohner', '#ffc08a',
    ['Kinder, macht mal Platz, da kommt ein Frachter! Entschuldigung, die wollen immer alle ans Fenster.', 'Hier wohnen vierzigtausend Leute. Wenn die Regale voll sind, ziehen welche zu. Wenn nicht, packen als Erstes die Familien mit den kleinen Kindern, und das tut mir jedes Mal weh.'],
    [['Was fehlt euch gerade?', 'Das wechselt. Mal Wasser, mal Medizin. Schaut auf die Liste an der Schleuse, die ist ehrlicher als ich.'], ['Dürfen die Kinder mal ins Cockpit?', 'Oh, sag das nicht zu laut. Zu spät. Es sind elf.']],
    'Die Kinder haben euer Schiff gemalt, es hängt jetzt an der Schleuse. Es hat sechs Flügel. Unsere Vorratsliste schicke ich euch ab heute jeden Tag.',
    'Wenn die Regale leer werden, darf ich euch dann anrufen? Bei euch weiß ich wenigstens, dass jemand rangeht.'),
  'hoa-chemie': p('Doktor Ven', 'Chemiewerk', '#d0a8ff',
    ['Handschuhe, bitte. Beide Hände. Der Letzte hatte nur einen an, und er vermisst jetzt seinen Ring.', 'Graphen, Plasmaleiter und Quantenröhren. Das Erste verkaufe ich, das Zweite behüte ich, und beim Dritten halte ich die Luft an.'],
    [['Was ist mit dem Ring passiert?', 'Er ist jetzt sehr, sehr flach.'], ['Wer kauft denn Graphen?', 'Alle. Jede Hütte braucht es für ihre Platten. Zhin am meisten, wenn ich mich recht erinnere.']],
    'Sie arbeiten sauber, das schätze ich. Ich habe veranlasst, dass Ihnen unsere Bestände täglich übermittelt werden.',
    'Bei Engpässen würde ich mich direkt an Sie wenden. Ich habe es mit der Tafel versucht, aber da hängen inzwischen Kochrezepte.'),
  'hoa-farm': p('Borro', 'Zuchtstation', '#a9d98f',
    ['Vorsicht, die Tür! Nicht aufhalten, sonst sind die Chelt draußen und wir suchen wieder bis abends.', 'So, sind alle drin. Fleisch, Obst und Wasser gibt es hier. Das Wasser schmelzen wir selbst aus Eis, das holen die Miner.'],
    [['Wie viele sind euch schon entwischt?', 'Insgesamt? Einer wohnt inzwischen im Lüftungsschacht. Wir füttern ihn halt.'], ['Was kostet das Fleisch?', 'Weniger, wenn ihr nicht so tut, als hättet ihr keinen Hunger.']],
    'Der aus dem Lüftungsschacht kommt jetzt immer raus, wenn euer Schiff andockt. Ich schicke euch die Bestände, er hat ja nichts dagegen.',
    'Wenn uns das Eis ausgeht, wird es hier laut. Kann ich euch dann anfunken?'),
  'hoa-algen': p('Tolla Dravh', 'leitet das Algenwerk', '#7fd6a0',
    ['Riecht ihr das? Nein, nicht die Nase zuhalten, das ist doch ganz frisch!', 'Wir züchten Plankton und Algen, und daraus wird BoFu. Das hat mehr Eiweiß als Fleisch, und es läuft einem nicht weg wie bei Borro drüben. Und dann gibt es noch die Paste aus Eis und Methan. Da frage ich mich manchmal selbst, wer auf die Idee gekommen ist.'],
    [['Und das schmeckt?', 'Mit Gewürzen schon. Ohne schmeckt es, na ja, gesund.'], ['Methan? Im Essen?', 'Hinterher ist doch keins mehr drin! Das steht sogar groß auf der Packung, weil es wirklich jeder fragt.']],
    'Schön, dass ihr wieder da seid, die meisten kommen nur einmal. Ich glaube, das liegt am Geruch. Unsere Bestände schicke ich euch jetzt jeden Tag.',
    'Wenn uns das Wasser knapp wird, kippen mir die Becken um, und das wollt ihr nicht riechen. Darf ich dann bei euch anrufen?'),
  zyarth: p('Thar Zyarth', 'Handelshaus des Throns', '#ff6f61',
    ['Ihr dürft eintreten. Ihr dürft auch sprechen, das erwähne ich, weil es manche vergessen.', 'Der Thron kauft, was selten ist, und er bezahlt es auch. Dafür erwarten wir, dass nichts fehlt. Eine einzige Kiste zu wenig, und jemand muss dem Patriarchen erklären, warum.'],
    [['Bei uns fehlt nichts.', 'Das haben schon viele gesagt. Bei Ihnen könnte es allerdings stimmen, Sie haben als Erste nachgezählt.'], ['Hat das schon mal jemand erklären müssen?', 'Ja. Er züchtet jetzt Pilze.']],
    'Der Patriarch hat Ihren Namen gelesen und nicht die Stirn gerunzelt. Sie erhalten ab heute unsere Bestandslisten.',
    'Gelegentlich braucht der Thron etwas, ohne dass es jeder erfahren soll. Dürfte ich mich dann an Sie wenden?'),
  'zyarth-werft': p('Meisterin Zor', 'Thronwerft', '#ff9d76',
    ['Seht ihr das da hinten? Das ist kein Schiff, das ist erst das Gerüst. Der Bug kommt noch, und der ist allein so lang wie eure ganze Station.', 'Für einen Zerstörer brauche ich Teile, dass einem schwindlig wird. Wenn ihr eine Kiste bringt, freue ich mich. Wenn ihr hundert bringt, koche ich.'],
    [['Kannst du denn kochen?', 'Nein. Aber ich würde es dann versuchen.'], ['Wie lange baut ihr daran?', 'Kommt drauf an, wer liefert. Der letzte hat zwei Monate gelegen, weil Schildteile gefehlt haben.']],
    'Ich habe jetzt schon zweimal für euch gekocht, und ihr kommt trotzdem wieder. Respekt. Die Lagerliste geht ab heute an euch.',
    'Wenn mir ein Teil fehlt, steht die halbe Werft herum und schaut mich an. Da würde ich lieber gleich euch anrufen.'),
  'zyarth-arsenal': p('Zeugmeister Drok', 'Arsenal', '#9fc3ff',
    ['Eintrag: ein Frachter, Zhin, erste Lieferung. Uhrzeit. Unterschrift hier. Und hier. Und auf der Rückseite.', 'Jede Schraube im Arsenal hat eine Nummer. Das klingt übertrieben, bis man nachts eine sucht.'],
    [['Wie viele Schrauben sind es?', 'Vier Millionen zweihunderttausendelf. Zwölf, wenn die von gestern wieder auftaucht.'], ['Muss die Rückseite auch noch sein?', 'Die Rückseite ist das Wichtigste.']],
    'Ihre Rückseiten sind stets vollständig ausgefüllt. Ich habe Sie für die tägliche Bestandsliste vorgesehen. Unterschrift hier.',
    'Für Sie habe ich ein eigenes Formular entworfen, es heißt „Dringend“. Ich melde mich, sobald ich eines ausfüllen muss.'),
  'zyarth-sonne': p('Schwester Ilu', 'Thron-Sonnenwerk', '#ffe08a',
    ['Sprecht bitte etwas leiser, die Spiegel stehen gerade gut.', 'Nein, natürlich hören die nichts. Aber ich habe mir das angewöhnt, seit ich hier arbeite, und es schadet ja keinem.'],
    [['Wir nehmen Energiezellen mit.', 'Gern. Nehmt so viele, wie ihr tragen könnt, hier oben scheint immer Sonne.'], ['Wie lange bist du schon hier?', 'Neun Jahre. Man merkt es an den Augenbrauen, die sind ganz hell geworden.']],
    'Schön, euch zu sehen. Ich habe euch aufgeschrieben, was da ist, und ab jetzt schreibe ich es euch jeden Tag auf.',
    'Wenn etwas fehlt, melde ich mich bei euch. Ich spreche dann auch lauter.'),
  'zyarth-ruestung': p('Karn', 'Rüstungswerk', '#ff8d7a',
    ['Weiterfahren, weiterfahren, hier ist Ladezone! Ach, ihr wollt laden. Dann ist gut.', 'Schildteile, Waffenteile, Geschützteile. Alles, was in den Werften gebaut wird, hat etwas von uns drin. Wenn wir stehen, stehen alle.'],
    [['Und wann steht ihr?', 'Wenn Quantenröhren fehlen. Oder wenn mein Schwager Schicht hat.'], ['Viel los hier.', 'Das ist noch gar nichts. Kommt mal, wenn nach einem Überfall fünf Schiffe auf einmal ersetzt werden müssen.']],
    'Für euch halte ich jetzt immer eine Rampe frei. Mein Schwager weiß Bescheid. Die Bestände kommen täglich.',
    'Wenn eine Linie stehen bleibt, rufe ich euch an, noch vor meinem Schwager. Der geht eh nicht ran.'),
  'zyarth-garten': p('Ulvar', 'Schneckenmeister des Throns', '#d6c27a',
    ['Bitte gehen Sie langsam. Die Tiere spüren jeden Schritt, und wenn sie sich erschrecken, wachsen sie einen ganzen Tag lang nicht.', 'Dies ist der Garten des Patriarchen. Wir ziehen hier Maja-Schnecken und Sojabohnen für die Hofküche. Es ist die einzige Station im Sektor, in der nicht gehämmert wird, und ich wäre Ihnen dankbar, wenn das so bliebe.'],
    [['Haben die Schnecken Namen?', 'Nur die älteste. Sie heißt Geduld, und sie ist dreiundzwanzig.'], ['Wir sind ganz leise.', 'Das ist sehr freundlich. Der letzte Frachter hat beim Andocken gehupt.']],
    'Geduld ist Ihnen heute ein Stück entgegengekommen. Das macht sie bei niemandem sonst. Ich habe veranlasst, dass Sie unsere Bestände täglich erhalten.',
    'Sollte uns einmal das Wasser fehlen, würde ich mich gern unmittelbar an Sie wenden. Die Leute vom Posten schreien immer so in den Funk.'),
};

/** Leute in neu gegründeten Fabriken und hinter den alten Toren */
const NAMEN: [string, string][] = [['Lio', '#a9d98f'], ['Marta Quen', '#ffc08a'], ['Sefa', '#8fe0d0'], ['Runo', '#ffb070'], ['Ketta', '#c5b3ff'], ['Alder', '#c9d6ff'], ['Jun', '#ffe08a'], ['Brea', '#ff9d76']];
const NEU: Omit<Person, 'name' | 'farbe'>[] = [
  { rolle: 'leitet das neue Werk', gruss: ['Ihr seid tatsächlich die Ersten, die hier andocken! Wartet, ich mache schnell das Licht an.', 'Wir haben erst vor Kurzem aufgemacht. Die Hälfte steht noch in Kisten, aber die Maschinen laufen schon.'], wahl: [['Glückwunsch zum neuen Werk.', 'Danke! Sagt es ruhig weiter, wir brauchen noch Leute, die uns beliefern.'], ['In welcher Kiste ist der Kaffee?', 'Das wüsste ich auch gern. Wir haben schon neun aufgemacht.']], stamm: 'Wir haben den Kaffee gefunden, für euch steht immer eine Tasse da. Unsere Bestände schicke ich euch ab jetzt jeden Tag.', freund: 'Ohne euch hätten wir das erste Halbjahr nicht geschafft. Darf ich mich melden, wenn etwas fehlt?' },
  { rolle: 'Schichtleitung', gruss: ['Moment, bin gleich da, ich stehe auf einer Leiter. So, hallo.', 'Schreibt mir einfach auf, was ihr dabeihabt, ich sage euch dann, ob wir es brauchen. Meistens ja.'], wahl: [['Was braucht ihr denn am häufigsten?', 'Das, was unten auf der Liste steht. Oben steht, was ich gern hätte.'], ['Pass auf der Leiter auf.', 'Das sagt meine Mutter auch immer.']], stamm: 'Ich habe euch unten auf die Liste geschrieben. Das ist gut, da stehen die Wichtigen. Die Bestände kommen jetzt täglich.', freund: 'Wenn etwas fehlt, rufe ich euch gleich an, in Ordnung? Dann muss ich nicht wieder auf die Leiter.' },
];

const NAME_VON = (key: string): number => { let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
/** Wer ist an diesem Ort zuständig? */
export function personAn(key: string): Person {
  const da = PERSONEN[key];
  if (da) return da;
  const h = NAME_VON(key), [name, farbe] = NAMEN[h % NAMEN.length], n = NEU[(h >> 4) % NEU.length];
  return { ...n, name, farbe, rolle: SECTOR_MAP[key] ? 'führt den Außenposten' : n.rolle };
}

/** Gespräch als Zeilen für den Funk */
export function sagt(key: string, text: string, wahl?: Zeile['wahl']): Zeile {
  const q = personAn(key);
  return { wer: 'nim', name: q.name, farbe: q.farbe, text, ...(wahl ? { wahl } : {}) };
}
export function grussZeilen(key: string): Zeile[] {
  const q = personAn(key), l = q.gruss.map((t) => sagt(key, t));
  l[l.length - 1].wahl = q.wahl.map(([text, dann]) => ({ text, dann: [sagt(key, dann)] }));
  return l;
}
export const ortName = (key: string): string => NPC_MAP[key]?.name ?? SECTOR_MAP[key]?.tradeStation.name ?? key;
