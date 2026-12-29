# Konzept: Einstieg und Handel

Stand 29.12.2026. **Entwurf, noch nicht eingebaut.** Die Seite mit dem spielbaren Probestück liegt in `docs/design/einstieg/`
(im Browser `index.html` öffnen) und als Artifact „Einstieg und Handel“.

Auftrag des Nutzers: Den Einstieg erleichtern, die ersten Aufgaben stärker führen (gern mit Dialogen) und die Bedienung neu
ordnen: Handelsschiffe, Routen, Aufträge, Waren finden, Preise vergleichen. Dabei darf nichts Großes verloren gehen.

## Was heute schwer ist (gemessen in einem neuen Spiel, Handels-Start)

- Sechs verschiedene Fenster für „Bring Ware von A nach B“: Lieferauftrag, Einkauf, Verkauf, Handelsfenster, Route im Schiff,
  „Laderaum verkaufen“.
- 20 antippbare Dinge auf dem ersten Bild. Alle sechs Menüs sind von Anfang an offen.
- Die Handelsliste ist 4,8 Bildschirme lang (767 Wörter, 75 Knöpfe) und zeigt Preise, aber keinen Gewinn. Energiezellen stehen
  rot mit ▼ 24 %, sind aber mit 14.096 Cr je Fahrt das beste Geschäft im Sektor.
- Ohne Zutun hat man nach knapp zehn Minuten 82.809 statt 30.000 Cr, weil ein Schiff von allein handelt. Der Lohn für das erste
  Kapitel (15.000 Cr) fällt daneben nicht auf.

## Die vier Ideen

1. **Fahrzettel.** Jeder Befehl an ein Schiff ist ein Satz mit antippbaren Wörtern: „Fährt *Energiezellen* *vom Handelsposten*
   *zum Siliziumwerk*, *immer wieder*, ab *10 %* Gewinn.“ Er ersetzt die sechs Fenster. Gibt es nur eine Möglichkeit, trägt das
   Spiel sie ein. Nichts fährt los und kein Geld wird ausgegeben, bevor man auf „Losfliegen“ tippt.
2. **Preise auf der Karte.** Ware wählen, dann hängt an jeder Station ein Schild: grün = hier kaufen, gelb = hier verkaufen.
   Alte Preise sind blass und zeigen ihr Alter. Waren sind nach Gewinn für das eigene Schiff und das eigene Geld geordnet.
   Die ausführliche Liste (Suche, Preiskurve, Rezepte) bleibt über den Schalter „Karte / Liste“.
3. **Die Leiste geht nach und nach an.** Am Anfang nur der Sektor. Schalter „Alles einschalten“ in den Einstellungen,
   vorhandene Spielstände haben alles offen.
4. **Menschen statt Hinweisblasen.** Vesh (Frachter Karrak) und Nim erklären im Gespräch. Jede neue Sache kommt dreimal vor:
   gezeigt bekommen, zusammen machen, allein machen. Danach hilft nur noch der Knopf „Vesh fragen“.
   Ist die Karrak im Prolog verloren gegangen (`state.prolog.karrak`), übernimmt der Kranführer Ollo mit Veshs Heft.

## Was der Zettel alles können muss

| Heute | Satz |
|---|---|
| Einmal kaufen und verkaufen | Fährt … von … zu …, einmal. |
| Handelsroute mit Mindestgewinn | …, immer wieder, ab 10 % Gewinn. |
| Mehrere Abnehmer | … zum Siliziumwerk oder zur Metallhütte, je nachdem, wer mehr zahlt. |
| Lieferauftrag | Bringt 83 Hüllenteile zur Zhin-Werft für 32.000 Cr, innerhalb von zwei Stunden. Kauft ein bei … |
| Einkauf für die Station | Holt … von … für Station Alpha, bis das Lager voll ist. |
| Laderaum verkaufen | Bringt die 1.350 Energiezellen, die schon an Bord sind, zu … |
| Sektorhandel, Stationshandel | Sucht sich selbst Geschäfte im Sektor … mit … |
| Miner | Holt Erz vom Erzfeld und bringt es zu …, immer wieder. |
| Warteschlange | Danach: … |
| Kauf- und Verkaufsorder | Bleibt an der Station: „Andere bringen … Ich zahle bis zu … je Stück.“ |

## Die ersten sieben Aufgaben

| Nr. | Aufgabe | Was man lernt | Neu in der Leiste |
|---|---|---|---|
| 1 | Zellen fürs Siliziumwerk | Fahrzettel, kaufen und verkaufen; die Zeit steht bis zum ersten Start | (Sektor) |
| 2 | Gleich noch mal | „immer wieder“ | Flotte |
| 3 | Nims Frage | Eigene Fracht fürs zweite Schiff; teuer ist nicht gleich viel Gewinn | Handel |
| 4 | Jemand wartet | Erster Lieferauftrag, günstigste Stelle finden | Aufträge |
| 5 | Zwei Tage ohne Vesh | 100.000 Cr verdienen, ohne Hinweise | |
| 6 | Das dritte Schiff | Miner oder Transporter | |
| 7 | Die erste eigene Halle | Mit Sae das erste Modul bauen | Stationen |

Danach weiter wie heute. Der Planer geht an, wenn zwei Module voneinander abhängen, die Sektorenkarte mit „Kanal 9“, die
Kampfschiffe beim ersten Angriff.

## Wo alles hinkommt

Oben steht in jedem Feld, was den Spieler braucht; alles andere liegt eine Ebene tiefer unter „Mehr dazu“.

- **Sektor:** beim Antippen höchstens drei Möglichkeiten. Darunter alle Angaben, Wirtschaft, Sicherheit, Erkundung.
- **Handel:** Handelskarte. Darunter Liste, Suche, Preiskurven, Rezepte, Sonderangebote, alle Sektoren.
- **Aufträge:** aktuelles Kapitel und Lieferaufträge als halb ausgefüllte Zettel. Darunter Szenen, Ruf, Bestellungen, Baupläne.
- **Flotte:** erst wartende Schiffe, dann die übrigen mit ihrem Satz. Darunter Pilot, Fahrten, Laderaum, Heimat, Warteschlange.
- **Stationen:** was fehlt und was zu viel ist, mit „Holen“ und „Verkaufen“. Darunter Module, Lager, Reserven, Orders, Verlauf.
- **Planer** und **Menü oben** bleiben, wie sie sind.

## Reihenfolge beim Bauen

1. Fahrzettel und Handelskarte (die Rechnung im Hintergrund bleibt, laufende Routen in alten Spielständen auch)
2. Die sieben Aufgaben mit Funk und der Leiste, die nach und nach angeht; `coach.ts` fällt dafür weg
3. Flotte, Aufträge und Stationen nach demselben Muster
4. Feinschliff nach dem Test auf dem Handy

Stufe 1 und 2 gehören zusammen, danach testet der Nutzer.

## Offene Entscheidungen (Empfehlung in Klammern)

1. Sollen Vesh und Nim einführen? (ja)
2. Sollen die Menüs erst nach und nach angehen? (ja, mit „Alles einschalten“)
3. Sollen alle mit derselben ersten Fahrt beginnen statt mit der Wahl Handel oder Bergbau? (ja, Wahl kommt bei Aufgabe 6)

Entschieden am 29.12.2026: dreimal ja. Umgesetzt sind Stufe 1 und 2 sowie die Gespräche bis zum Ende der Kampagne; geführt mit Rahmen und
Schritten sind die acht Einstiegskapitel, der erste Bau und danach jeder Handgriff, der zum ersten Mal vorkommt (bis zur Lizenz und zum ersten
Späher). Ab „Mehr Platz“ gibt es Gespräche und auf Nachfrage einen Hinweis.

Offen: Welcher Stil bleibt (klare Anzeige oder alter Bordrechner)? Es fehlen Porträts von Vesh, Nim und Ollo.
