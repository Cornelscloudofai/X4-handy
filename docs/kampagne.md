# Kampagne – Entwurf zum Durchsehen (Stand 16.12.2026)

Baut auf dem auf, was im Spiel schon steht: Wiederaufbau von Zhin nach dem Xenon-Angriff (Patriarchin Kerra Zhin,
Werftmeisterin Sae Zhin), Tevka Rhy und das Knacken auf Kanal 9, das tote Tor, Dravo Rhy, die Grenzregionen (Glutsee,
Schweigendes Band, Kristallgrenze, Abgrund) mit dem Stillen Tor und der Stillen Werft. Neu ist die Hegemonie als
Gegenspieler, die sich über Spuren ankündigt, bevor sie auftritt.

Alles hier ist Vorschlag. Markiert mit **[Entscheidung]**, wo ich deine Wahl brauche.

## Grundsatz Erzählen (Nutzer, 16.12.2026)

Bruchstücke und Hinweise nur am Anfang. Wenn sich die Geschichte aufbaut: echte Bilder, Animationen, Comic-Tafeln,
Dialoge mit Figuren. Das gilt auch für spätere Geschichten anderer Fraktionen.

## Grundgedanke

Die Aufbau-Missionen bleiben (sie erklären das Spiel), bekommen aber einen Grund in der Geschichte: Jede große
Fertigungsstufe wird gebraucht, weil etwas passiert ist oder passieren wird. Dazwischen liegen **Story-Kapitel** mit
eigenem Ablauf: Funksprüche, Fundstücke, ein Einsatz (Minispiel), eine Entscheidung. Jedes Kapitel endet mit einer
offenen Frage, die das nächste beantwortet – und eine neue stellt.

Erzählt wird ohne Zwischensequenzen-Text-Wände: über Funksprüche (kurz, mit Absender und Uhrzeit), Logbuchauszüge,
Frachtbriefe, Wrackdaten, Notizen. Nüchtern, genau, mit Zahlen und Namen.

## Figuren

- **Kerra Zhin**, Patriarchin. Pragmatisch, misstrauisch gegenüber dem Patriarchat. Will die Familie unabhängig machen.
- **Sae Zhin**, Werftmeisterin, ihre Nichte. Direkt, ungeduldig, zählt in Rümpfen. Deine wichtigste Verbündete.
- **Tevka Rhy**, Funkerin in Rhy's Defiance. Hört Dinge, die andere für Rauschen halten. Führt dich ins Unbekannte.
- **Dravo Rhy**, ihr Onkel, alter Tortechniker. Weiß mehr über das Erlöschen der Tore vor 31 Jahren, als er sagt.
- **Neu: Quartiermeister Halvek Dorr** vom Patriarchat. Taucht in „Energie für Antriebe“ schon als Kunde auf. Höflich,
  zahlt gut, stellt zu viele Fragen über deine Werft. **[Entscheidung]** Verräter, Doppelagent oder ehrlicher Mann, der
  zwischen die Fronten gerät?
- **Neu: Die Stimme** – ein Hegemonie-Offizier, der zuerst nur über abgefangene Funksprüche vorkommt (Rang und Kennung,
  nie ein Name). Später spricht er dich direkt an: ruhig, höflich, unerbittlich. „Ordnung ist kein Angebot.“

## Akt I – Wiederaufbau (vorhandene Missionen, erzählerisch verbunden)

1. **Neuanfang in Zhin** bis **Werftbedarf** wie bisher. Neu eingestreut:
   - Ein Xenon-Wrack aus dem Angriff vor elf Wochen. Bergung (Einsatz „Bergung unter Beschuss“). Im Datenkern: Die
     Xenon sind nicht durchgebrochen, sie sind **geflohen** – vor etwas, das ihre Kennungen als „Bedrohung Klasse 0“
     führt. Offene Frage: Wovor fliehen Xenon?
2. **Kanal 9** bis **Was dahinter liegt** wie bisher (Erkundungsstrang). Neu am Ende: Hinter dem Tor findet der Späher
   den Horchposten der Rhy, ausgeschlachtet. Nicht von Piraten – die Schnitte sind maschinell, sauber, in Normmaßen.
   Offene Frage: Wer schneidet Stationen in Normmaßen auseinander?

## Akt II – Spuren (neu, während Fertigung von Chips bis Claytronik)

3. **Der verstummte Posten.** Ein Handelsposten der Familie Tkr meldet sich nicht mehr. Einsatz: Konvoi zum Posten.
   Der Posten ist intakt, die Besatzung fort, die Lager leer bis aufs letzte Gramm, im Logbuch fehlen 72 Stunden.
   Ein einzelner Frachtbrief: 4.000 Hüllenteile, Empfänger „Depot 7“, Zahlung in einer Währung, die niemand kennt.
4. **Halveks Angebot.** Der Quartiermeister bietet das Dreifache für Claytronik, Lieferung an Koordinaten im
   Schweigenden Band. **[Entscheidung im Spiel]** Liefern (viel Geld, Spur führt weiter, Ruf bei Zhin sinkt) oder
   ablehnen und den Frachter heimlich verfolgen (Späher-Einsatz, weniger Geld, mehr Wissen). Beide Wege führen
   weiter, aber mit anderen Folgen.
5. **Depot 7.** Ein Lager im Ionenschleier, bewacht von Drohnen ohne Cockpit – gebaut wie die Docks der Stillen
   Werft. Erster Kampf gegen Hegemonie-Technik (kleine Einheiten). Fund: Ein Bauplan mit Normmaßen und dem Zeichen
   eines gestaffelten Kreises.

## Akt III – Die Hegemonie (neu, während Werft und Großschiffe)

**Entschieden (Nutzer, 23.12.2026):** Die Hegemonie tritt zum ersten Mal nach dem Kapitel „Die eigene Werft“ auf. Auf der Sektorkarte ist
das gebaut: Die Richtmaß vermisst eine Station, entkommt sie, folgt die Senkblei (`src/engine/heavy.ts`). Die Kapitel unten bauen darauf auf.
Erzählt wird das in sechs Teilen (`src/data/tales.ts`). Neu gesetzt: Die Hegemonie führt die Station als „Depot 8“, ihre Andockringe messen 31 Meter,
unsere 30; die Stimme heißt nur HG-1.

6. **Die Stimme.** Abgefangener Funkspruch auf allen Kanälen: Die Hegemonie bietet den Familien „Schutz vor den Xenon“
   gegen Anschluss. Kerra lehnt ab. Tkr zögert. Rhak lacht.
7. **Stapellauf unter Beobachtung.** Bei ZHN-001 kreuzt eine Hegemonie-Korvette am Tor, sendet nichts, fliegt wieder.
   Danach Angriff auf deine Station (neues System: Station verteidigen mit sichtbaren Folgen auf der Karte).
8. **Der Riss in der Familie.** Tkr unterschreibt. Ihre Werft liefert jetzt an die Hegemonie. **[Entscheidung im
   Spiel]** Tkr-Händler weiter beliefern (Handel bleibt, Ruf bei Zhin fällt) oder Embargo (Lage mit Preis).
9. **Riese vom Stapel** wird zum Wettlauf: Das erste Großschiff muss fertig sein, bevor der Zerstörer kommt.
   Finale des Akts: Großkampf gegen den Hegemonie-Zerstörer (ausgebaute Großkampfschiff-Kämpfe).
   **Vorgemerkt (Nutzer, 23.12.2026):** Zerstörer Urmeter und Träger Reißbrett sind im Schweren Gefecht fertig, bleiben aber bis zu
   diesem Finale im Simulator und tauchen vorher nicht auf der Karte auf (`RoamId` in `duelFoe.ts` schließt sie aus).

## Akt IV – Das Stille Tor (Ausblick)

10. Dravo erzählt, was vor 31 Jahren geschah: Die Tore sind nicht erloschen – sie wurden **abgeschaltet**, von dieser
    Seite, um etwas aufzuhalten, das durch das Stille Tor kam. Die Hegemonie ist auf der anderen Seite gewachsen.
11. Die Stille Werft, die Kha'ak im Summen, das Echo-Signal: Alles läuft am Stillen Tor zusammen. Ende offen für
    eine Fortsetzung.

## Herkunft der Hegemonie **[Entscheidung]**

- **A) Die Abgeschnittenen:** Menschen, deren Kolonie hinter dem Stillen Tor festsaß, als die Tore abgeschaltet
  wurden. 31 Jahre allein gegen das, was dort lebt, haben sie zu dem gemacht, was sie sind. Tragisch, man versteht
  sie – und fürchtet sie trotzdem.
- **B) Die Erbauer-Erben:** Sie haben die Stille Werft gefunden und nutzen fremde Technik, die sie nicht ganz
  verstehen (Schiffe ohne Cockpit). Ihre Ordnung ist der Versuch, etwas zu beherrschen, das größer ist als sie.
- **C) Beides:** Abgeschnittene Kolonie, die die Werft gefunden hat. (Meine Empfehlung – gibt die meisten Wendungen.)

## Was das an Technik braucht

- Story-Kapitel mit Schritten (Funkspruch → Ziel → Einsatz → Entscheidung), Anzeige im Nachrichtenbereich.
- Entscheidungen mit gespeicherten Folgen (Ruf, Handel, spätere Kapitel).
- Station verteidigen auf der Karte mit sichtbaren Schäden und Wiederaufbau.
- Großkampf gegen den Zerstörer als Finale (Großkampfschiff-Kämpfe ausbauen).

## Fragen an dich

1. Passt die Richtung (Hegemonie kündigt sich über Spuren an, Höhepunkt am Ende von Akt III)?
2. Herkunft: A, B oder C?
3. Halvek Dorr: Verräter, Doppelagent oder ehrlich?
4. Soll die Stimme irgendwann einen Namen bekommen – oder bewusst nie?
5. Wie viel Gewicht auf Entscheidungen: wenige große (2–3 je Akt) oder viele kleine?
