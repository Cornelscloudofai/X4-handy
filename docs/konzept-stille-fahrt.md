# Konzept: „Stille Fahrt“ (Stand 26.12.2026: vollständiger Modus mit Feldzug gebaut)

## Was der Nutzer möchte
- Suchen und Anschleichen steht im Mittelpunkt.
- **Kommandieren statt steuern (Nutzer, 25.12.2026):** Man gibt Befehle: wohin, welche Strecke entlang, welche Waffen und Systeme.
  Kein Joystick, die Nase nicht selbst ausrichten, die Kanonen nicht selbst abfeuern. Das gilt auch für den Kampf.
- Zuerst ein einzelnes Schiff, später eine Gruppe, die man taktisch führt. Es geht vor allem um größere, schwerere Schiffe.
- Gekämpft wird auf große Entfernung. Alles soll langsamer, taktischer und brachialer wirken.
- Vorbild ist Falling Frontier. Am ehesten spielt es sich wie eine U-Boot-Jagd im Weltraum.

## Grundgedanke
Ein großer, zusammenhängender Raum statt zweier getrennter Teile. Weit herausgezoomt sucht man, näher herangezoomt kämpft man. Es gibt
keinen Ladebildschirm und keinen Wechsel in einen anderen Modus. Ein Einsatz dauert 15 bis 20 Minuten.

## Entfernungen
Heute kämpfen die Schiffe des Schweren Gefechts auf 300 bis 400 Meter. Hier sind es 3 bis 10 Kilometer, der Raum misst etwa 50 Kilometer.
Mit den heutigen Tempi braucht ein Turmschuss für 8 Kilometer rund 10 Sekunden, ein Torpedo gut eine halbe Minute. Eine Dragon fliegt die
Strecke in gut einer Minute. Das ergibt von selbst das langsame, schwere Gefühl. Die Suche lässt sich beschleunigen (4-fach), die Zeit
jederzeit anhalten.

## Sehen und gesehen werden
- Um das eigene Schiff liegt ein Ring: **So weit kann man dich sehen.** Mit vollem Antrieb ist er groß, mit ausgeschaltetem Antrieb klein.
  Schüsse und Scans lassen ihn für kurze Zeit weit aufspringen. In Asteroidenfeldern und Ionenwolken ist er kleiner.
- **Lauschen** läuft immer und verrät nichts. Es zeigt nur einen ungefähren Kreis: Dort ist etwas.
- **Scannen** zeigt für einige Sekunden alles in weitem Umkreis. Der Gegner weiß danach, wo man ist.
- Ein Gegner wird in vier Schritten bekannt: ungefährer Ort, Größe und Kurs, Schiffstyp, Schäden und Bauteile. Erst im letzten Schritt
  kann man auf den Antrieb oder einzelne Türme zielen.
- Der Gegner folgt denselben Regeln. Verliert er einen, sucht er dort, wo er einen zuletzt gesehen hat.
- Eine Sonde lässt sich aussetzen oder ein Jaguar vorausschicken, der für einen lauscht.

## Fernkampf
- Man befiehlt Ziel und Bauteil („Antrieb“, „Türme links“), welche Waffen feuern und auf welchem Kurs das Schiff kämpft. Die Mannschaft
  zielt und schießt. Wie gut sie trifft, hängt davon ab, wie genau man den Gegner kennt und ob er den Kurs ändert.
- Systeme sind Entscheidungen: Energie für Schilde, Waffen oder Antrieb. Geladene Waffen machen lauter.
- Kurz vor dem Einschlag öffnet sich oben ein **Fernrohrbild** mit dem gegnerischen Schiff in voller Größe. Dort sieht man die
  Einschläge, brechende Panzerplatten und Brände. Das macht aus einem fernen Punkt ein schweres Schiff.
- Anfliegende Salven sieht man kommen. Man hat Sekunden, um den Kurs zu ändern, die starke Schildseite hinzudrehen oder die Türme auf
  Abwehr zu stellen.
- Wenige, schwere Treffer. Nachladen dauert deutlich länger als heute.
- Man kann den Kampf abbrechen: Antrieb aus, hinter ein Feld, warten, von der anderen Seite wiederkommen.
- Auch auf kurze Entfernung bleibt es bei Befehlen. Das Schwere Gefecht mit den Sticks bleibt ein eigener Modus.

## Ein Einsatz als Beispiel
Die Senkblei begleitet einen Versorger durch ein Asteroidenfeld. Man soll den Versorger stoppen. Man kann ihn aus der Ferne beschießen und
verschwinden, die Senkblei zuerst stellen oder beiden den Weg abschneiden.

## Schon vorhanden
Schiffe, Schilde, Türme, Bauteile, Schäden, Besatzung, Fähigkeiten, Torpedos, Wracks als Deckung, Ionenwolken, Funk, Bemalungen; auf der
Sektorkarte Großschiffe mit bleibenden Schäden.

## Was gebaut ist (26.12.2026)

Der Nutzer wollte keine weiteren Einzelschritte, sondern den fertigen Modus auf deutlich höherem Niveau. Alles liegt in
`src/minigames/stille/`:

| Datei | Inhalt |
| --- | --- |
| `ships.ts` | Schiffsklassen beider Seiten, Geschütze, Torpedos. `L` ist die Länge in der Spielwelt, größer als maßstäblich, damit Schiffe auf 5 km wuchtig wirken; auch die Treffer rechnen damit |
| `sim.ts` | Regeln: bemerken und lauschen (beide Seiten gleich), Befehle, Fernkampf, Schildseiten, Bauteile, Feuer, Torpedos, Bomber, Täuschkörper, Verhalten der Hegemonie |
| `regie.ts` | Fundstellen und Ereignisse während der Suche, abgefangene Strecken |
| `feldzug.ts`, `src/ui/feldzugView.ts` | Feldzug: Spielstand, Ausbauten, Verstärkung, Folgen; `equip` wendet die Lage auf einen Einsatz an |
| `missions.ts` | sechs Einsätze, freie Jagd und die Lage von der Sektorkarte: Schauplatz, Besprechung, Funk, Ereignisse, Entscheidungen, Sterne |
| `gl.ts`, `shaders.ts` | Szene auf der Grafikkarte: Himmel, Planeten und Monde einmal vorgerechnet, Felsen, Wolken, Schiffe mit Relieflicht und Schadensbild, Schilde, Teilchen, Leuchten, Fernrohr |
| `stage.ts` | macht aus dem Spielstand das Bild: Türme, Geschosse, Einschläge, Untergänge |
| `game.ts`, `ui.ts` | Kamera, Finger, taktische Linien, Ton, Besprechung, Nachspiel, Bedienung |
| `rad.ts` | Auswahlrad: Inhalt je System und Form; ausgeführt wird in `game.ts` |
| `pick.ts`, `src/ui/stilleView.ts` | gewählter Einsatz und Gruppe, Einsatzseite im Simulator |

**Einsätze:** Horchposten (Einführung), Der Versorger, Geleitzug 14, Kein Schuss, Nach Hause, Urmeter; dazu die freie Jagd mit zufälligem Raum.
**Sektorkarte:** Liegt ein Großschiff der Hegemonie in Schussweite, bietet das Lagebild „Stille Fahrt beginnen“ an. Bis zu drei echte schwere Schiffe
fahren mit; Hülle, Verluste, Kopfgeld und Beuteschiff gelten danach auf der Karte (`stilleLage`, `settleOthers` in `src/engine/heavy.ts`).

**Zahlen zum Einstellen:** Stufen in `LV` (Entfernung, auf die sie einen bemerken, Schaden, Hülle, Scan-Takt, Zielgenauigkeit). Gemessen mit dem Testspieler in
`tests/stilleBot.ts`: Stufe 1 bis 3 schafft er mit einfachen Befehlen meistens, Stufe 4 mit Energie und Zielwahl etwa zur Hälfte, Stufe 5 selten.

## Kampfregeln (zweite Stufe, 26.12.2026)

- **Angekündigte Salven** (`Class4.salvo`): Korvette 4 s, Fregatte 6 s, Zerstörer 8 s (Drillingstürme gemeinsam). Nach 40 % der Ladezeit steht der Zielpunkt fest. Bugtreffer
  über 10 % der Bauteilhülle oder ein Torpedo brechen die Ladung ab. Unter 2,3 km können Drillingstürme nicht zielen.
- **Schild bündeln** (`FOC`): Umleiten 2,5 s, ein Treffer kostet das 1,25-Fache aus allen vier Vorräten, andere Seiten offen, Neustart nach 14 s. Die Hegemonie bündelt ab Stufe 2,
  solange alle Bedrohungen auf einer Seite stehen; in der Zange gibt sie es auf.
- **Ausweichen** (`DASH`): 5 s Schub quer zur Schussbahn, alle 40 s. **Schwere Salve** (`HEAVY`): 8 s laden, doppelter Schaden.
- **Überraschung:** Erster Treffer auf ein ahnungsloses Schiff schaltet das gewählte Bauteil aus, 20 s lang kommen Schilde und Geschütze nicht hoch.
- **Türme** stehen seitlich und decken Bug und Heck nicht ab. Deshalb gibt es die Breitseite, und deshalb ist das Heck großer Schiffe der tote Winkel.
- **Signale** nehmen einen Weg (`Sim.way`): 1 km Feld zählt wie 2, 1 km Ionenwolke wie 2,7, hinter dem Mond kommt nichts an.

## Feldzug

Neun Tage, sechs Einsätze, bis zu vier Schiffe, drei Ausbauten je Schiff. Ein Schiff mehr als im einzelnen Einsatz darf mit. Ein Einsatz, ein Tag im Dock, eine freie Jagd und ein
Neubau kosten je einen Tag; wer im Rückstand ist, trifft alle zwei Tage auf ein Schiff mehr. Folgen: Horchposten (Gegner bemerken euch später oder früher), Senkblei (entkommt sie, liegt
sie am Ende beim Depot; ihr Rechner verrät den Geleitzug), Geleitzug (Munition der Urmeter), Kein Schuss (wie schnell sie ablegt), Nach Hause (zusätzliches Schiff). Verlorene
Schiffe werden auf Stufe 1 und 2 heimgeschleppt. Ein fahrbereites Schiff gibt es immer, der letzte Einsatz hat zwei Versuche.

## Weiterspielen, Rückblick, Kameramomente, Angriffsplan (dritte Stufe, 26.12.2026)
- **Weiterspielen:** je ein Platz für Feldzug und einzelne Einsätze (`weiter.ts`). Im Feldzug ruht alles andere, bis der Einsatz beendet oder abgebrochen ist.
- **Rückblick** (`rueckblick.ts`): beide Seiten, wie weit man zu bemerken war, wo man vermutet wurde, wichtige Momente zum Antippen.
- **Kameramomente** (`kino.ts`): ganzes Bild nur ohne Bedrohung und fast bei stehender Zeit, sonst kleines Fenster. Einstellbar im Pausenmenü.
- **Angriffsplan:** Befehle an Wegpunkten. „Losschlagen“ wartet auf alle Schiffe; Knopf „Los“ zieht vor; werden sie vorher bemerkt, beginnt der Angriff sofort.
- **Kommandanten** (`kommandanten.ts`): drängt, hält Abstand, will ans Heck, lauert, täuscht, mauert, scannt. Was man beobachtet hat, steht auf der Zielkarte.
  Im Feldzug lernen Überlebende dazu (doppelte Wache, bessere Torpedoabwehr, schnelleres Drehen), Besiegte werden durch andere Schiffe ersetzt.
- **Bewegte Räume:** Felder und Wolken treiben mit 5 bis 16 m/s. Wer darin bremst, treibt mit. Wracks großer Schiffe schlucken Signale und Geschosse.
- **Fremde Völker** (`fremde.ts`): Xenon bemerken Strom, Kha’ak Bewegung, Piraten tarnen sich als Wracks.

## Mögliche Erweiterungen (noch nicht besprochen)
- Fähigkeiten aus dem Schweren Gefecht als Befehl je Schiff.
- Einträge im Flugbuch, Belohnungen je Einsatz.
- Fremde Völker auch im Feldzug, eigene Bilder für Tevka, Dravo und die Kommandanten.
- Fortsetzung der Geschichte nach „Urmeter“ (Kampagne, Akt III).
