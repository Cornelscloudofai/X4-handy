# Konzept: „Stille Fahrt“ (Stand 26.12.2026: vollständiger Modus gebaut)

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
| `missions.ts` | sechs Einsätze, freie Jagd und die Lage von der Sektorkarte: Schauplatz, Besprechung, Funk, Ereignisse, Entscheidungen, Sterne |
| `gl.ts`, `shaders.ts` | Szene auf der Grafikkarte: Himmel, Planeten und Monde einmal vorgerechnet, Felsen, Wolken, Schiffe mit Relieflicht und Schadensbild, Schilde, Teilchen, Leuchten, Fernrohr |
| `stage.ts` | macht aus dem Spielstand das Bild: Türme, Geschosse, Einschläge, Untergänge |
| `game.ts`, `ui.ts` | Kamera, Finger, taktische Linien, Ton, Besprechung, Nachspiel, Bedienfeld |
| `pick.ts`, `src/ui/stilleView.ts` | gewählter Einsatz und Gruppe, Einsatzseite im Simulator |

**Einsätze:** Horchposten (Einführung), Der Versorger, Geleitzug 14, Kein Schuss, Nach Hause, Urmeter; dazu die freie Jagd mit zufälligem Raum.
**Sektorkarte:** Liegt ein Großschiff der Hegemonie in Schussweite, bietet das Lagebild „Stille Fahrt beginnen“ an. Bis zu drei echte schwere Schiffe
fahren mit; Hülle, Verluste, Kopfgeld und Beuteschiff gelten danach auf der Karte (`stilleLage`, `settleOthers` in `src/engine/heavy.ts`).

**Zahlen zum Einstellen:** Stufen in `LV` (Entfernung, auf die sie einen bemerken, Schaden, Hülle, Scan-Takt, Zielgenauigkeit). Gemessen mit dem Testspieler in
`tests/stilleBot.ts`: Stufe 1 bis 3 schafft er mit einfachen Befehlen meistens, Stufe 4 mit Energie und Zielwahl etwa zur Hälfte, Stufe 5 selten.

## Mögliche Erweiterungen (noch nicht besprochen)
- Fähigkeiten aus dem Schweren Gefecht als Befehl je Schiff.
- Einträge im Flugbuch, Belohnungen je Einsatz.
- Weitere Fraktionen als Gegner (Xenon, Kha’ak), eigene Bilder für Tevka, Dravo und die Kommandanten.
- Fortsetzung der Geschichte nach „Urmeter“ (Kampagne, Akt III).
