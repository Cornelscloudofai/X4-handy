# Entwicklungsprotokoll

Was wann geändert wurde, **warum**, und was wir daraus gelernt haben. Die Commit-Meldungen sagen *was*; hier steht
der Grund, verworfene Wege und Fehler, damit sie nicht zweimal passieren. Neueste Einträge oben.

Eintrag je abgeschlossener Aufgabe (nicht je Commit):

```text
## JJJJ-MM-TT – Thema
**Was:** kurz, was sich für den Spieler ändert
**Warum:** Anlass (Wunsch, Fehler, Messung)
**Weg:** wie gelöst; verworfene Versuche und weshalb
**Gelernt:** was wir beim nächsten Mal anders oder gleich machen (nur wenn es etwas gibt)
```

**Bei größeren Umbauten ausführlich** (Wunsch des Nutzers, 29.12.2026): zusätzlich Ablauf mit Commits, was ersetzt wurde und wo man es jetzt findet, geänderte
Spielregeln und Werte vorher/nachher, neue und gelöschte Dateien, Verhalten alter Spielstände, jeden gefundenen Fehler mit Ursache, was geprüft wurde
(mit Ergebnis) und was offen bleibt. Muster: „Neuer Einstieg“ vom 29.12.2026.

---

## Erkenntnisse (gesammelt)

Grundsätze, die aus Fehlern entstanden sind. Vor größeren Änderungen lesen.

0a. **Neue Effekte vor dem Abgeben messen** (Bildzeit mit/ohne, auch im Testbrowser): je Bild erzeugte und hochgeladene
   bildschirmgroße Flächen vermeiden, lieber vorberechnen (Sonnenlicht, Dezember 2026).
0b. **Bleibende Schäden ins Bild malen, nicht darüberlegen.** Eine eigene Kopie des Schiffsbilds, in die jeder Treffer einmal
   gemalt wird, kostet je Bild nichts; Leuchten (Schildkontur, Glut) gehört auf die Effekt-Ebene (Großkampfschiffe,
   Dezember 2026: Schildkontur in 2D 7 ms je Bild, als Linienzug auf der Grafikkarte nicht messbar).
0c. **Licht nie ungebremst addieren.** Viele schwache Lichter ergeben zusammen eine weiße Fläche. Kerne und Höfe getrennt
   sammeln und am Ende belichten (weiche Obergrenze, Farbton bleibt); dasselbe für Licht auf Rümpfen und im Nebel.
   Immer auch mit Schnellfeuer, im Nebel und auf kleinen Schiffen prüfen, nicht nur am Einzelschuss.
0d. **Bemalte Fläche zählen, nicht nur Zeit messen.** Der Testbrowser zeigte 6 ms je Bild, auf dem Handy war das Duell
   unspielbar. `node scripts/zeichenlast.mjs <spiel>` zählt die bemalten Bildpunkte je Bild; neue Kämpfe vor der Abgabe
   mit dem Welleneinsatz vergleichen (3 bis 4 Millionen) und über das ganze Gefecht messen, nicht an einer Stelle.
0j. **Shader müssen auch auf echten Grafikkarten gelten.** Der Testbrowser rechnet `pow` mit negativer Basis, `smoothstep` mit vertauschten Grenzen und
   helle Flächen mit niedriger Lesegenauigkeit klaglos; auf Handys entstehen daraus schwarze oder flackernde Flächen. Eigene Hilfen in
   `stille/shaders.ts` (`sqr`, `sst`, `precision highp sampler2D`) verwenden (Stille Fahrt, Dezember 2026).
0e. **Effekte und Waffenverhalten teilen, nicht nachbauen.** Was der Welleneinsatz schon kann (Flakwolke, Geschossformen, Klänge),
   nutzt jede neue Spielweise aus derselben Datei; eigene Regeln ja, eigenes Aussehen nur mit Grund (Duell, Dezember 2026).
0f. **Ausgleich über die Lage, nicht über versteckte Werte.** Größen und Gegner bleiben echt; schwächere und stärkere Schiffe
   bekommen andere Situationen (Überraschung, Vorsprung, Verstärkung) und andere Punkte (Duell, Dezember 2026).
0g. **Größe ändert Reichweiten.** Abstände zwischen Schiffen ab der Bordwand rechnen, nie von Mitte zu Mitte; bei neuen Gegnern
   Angriffe je Minute und längste Ruhe messen, nicht nur Siege (Senkblei, Dezember 2026).
0h. **Doppelte Listen per Test abgleichen.** Was der Welleneinsatz an Waffen, Türmen und Raketen hat, prüft „Arsenal vollständig“ gegen
   das Schwere Gefecht (Reißzahn, Dezember 2026).
0. **Offene Punkte gegen den Code prüfen.** `ideen.md` wird nicht laufend nachgeführt; was dort „vorgemerkt“ heißt,
   kann längst umgesetzt sein (Roadmap Dezember 2026).

0i. **Jeder Befehl braucht einen eigenen Nutzen.** Befehle für Begleiter nebeneinander messen; wenn alle gleich ausgehen, ist die Wahl
   keine (Verband, Dezember 2026). Zwei gleiche Messzeilen sind ein Fehler im Skript, kein Ergebnis.
0p. **Größen aus einer Quelle.** Taucht dasselbe Schiff in mehreren Spielarten auf, kommen Turmgröße und Turmbild aus denselben Daten. Zum Prüfen
   beide nebeneinander zeichnen, nicht jedes für sich ansehen (Stille Fahrt, Dezember 2026).
0n. **Nachrechnen statt abspeichern.** Ein Spielstand aus Startwert und Befehlen ist klein, kann nichts vergessen und liefert Wiederholungen dazu. Voraussetzung:
    feste Schritte, kein `Math.random` in den Regeln, und Ausgelöstes nicht liegen lassen. Ein Test vergleicht jeden Einsatz mit seiner Nachrechnung.
0o. **Schöne Momente dürfen keine Kontrolle kosten.** Wer die Sicht nimmt, muss auch die Zeit anhalten, und nur, wenn gerade nichts droht. Sonst ein Fenster.
0m. **Oben Nachrichten, unten Bedienung, die Mitte bleibt frei.** Dauerhaft sichtbar ist nur, was man ständig braucht; Auswahl klappt auf Tippen auf und
   verschwindet nach der Wahl. Anteil der Bedienung an der Bildhöhe messen (Stille Fahrt: von gut einem Drittel auf 13 bis 15 %, Dezember 2026).
0k. **Wie oft feuert es wirklich?** Vor dem Ausgleichen Schüsse je Minute zählen und mit der Nachladezeit vergleichen. In der Stillen Fahrt schoss jedes Schiff
   nur ein Drittel so oft wie eingestellt, weil es sein Ziel ständig verlor; alle Schadenswerte davor waren daran angepasst (Dezember 2026).
0l. **Eine Regel, die man zeichnen kann, ist die bessere Regel.** Statt Faktoren am Schiff den Weg eines Signals rechnen: Schatten, Umriss und Entdeckung kommen
   aus derselben Funktion (`Sim.way`/`ray`), Karte und Regel können nicht auseinanderlaufen (Stille Fahrt, Dezember 2026).
0j. **Was man sieht, muss dieselbe Größe sein, mit der gerechnet wird.** Winkel, Mündungen und Ladung gehören in den Kern, die Darstellung
   liest sie ab. Waffenpunkte immer am vergrößerten Bild nachmessen (Schweres Gefecht, Dezember 2026).
0k. **Ein neuer Film braucht eine neue Machart, nicht nur eine neue Geschichte.** Gleiche Kulisse, gleiche Schrift, gleiche schwarze Balken und
   gleicher Ablauf wirken wie derselbe Film. Vor dem Bauen fünf Dinge festlegen, die anders sind: Farben, Kamera, Bildformat und Schrift,
   Anfang und Schluss, Musik (Trailer „Fünf Gegner“, Dezember 2026).
0q. **Zusammengehöriges bekommt eine gemeinsame Tür.** Spielarten, die einzeln in einer Liste stehen, wirken verstreut. Ein großes Bild im Reiter, dahinter
   eine Seite mit höchstens drei Reitern, überall gleich aufgebaut (Titelbild, Reiter, Bildkarten, Startknopf). Das Bild zeigt, was man dort erlebt
   (Kampf-Simulator, Dezember 2026).
0r. **Beim Speichern Lesen und Schreiben nie trennen.** Zwei Vorgänge, die erst lesen und später schreiben, überschreiben sich gegenseitig. In der
   IndexedDB beides in einer einzigen Transaktion erledigen (Spielstände, Dezember 2026).
0s. **Dialoge sind Gespräche, keine Sprüche.** Satzfetzen mit Pointe klingen nach KI, auch wenn jeder einzelne Satz „gut“ ist. Erst festlegen, wie
   jede Figur redet, dann die Leute aufeinander antworten lassen und jede Zeile laut lesen. Längere Zeilen brauchen Lesezeit: Die Regie wartet, bis das
   Gespräch zu Ende ist, statt feste Sekunden abzuzählen (Prolog, Dezember 2026; Regeln in `CLAUDE.md`).
0t. **Spannung entsteht vor dem Angriff.** Wer angegriffen wird, soll vorher Namen, Stimmen und ein kleines Ritual haben. Ein gutes Mittel kehrt wieder und
   bekommt am Ende eine neue Bedeutung (das Lichtzeichen „zweimal kurz“; Prolog, Dezember 2026).
0u. **Nie mit Platzhaltern anfangen.** Neue Bilder immer über `track`/`want` (`render/ladestand.ts`) anmelden, dann wartet der Ladebalken auf sie. Was erst
   mitten im Spiel auftaucht, gehört in die Vorladeliste des Spiels. `node scripts/laden-kampf.mjs` bremst das Netz und nennt jedes Bild, das noch fehlt. Achtung:
   Der Service Worker liefert Bilder am Prüfskript vorbei, deshalb dort `serviceWorkers: 'block'`.
0v. **Geladen heißt nicht zeichenbereit.** Der Browser entpackt ein Bild erst beim ersten Zeichnen, und das hält das Spiel an. Bilder im Kampf deshalb über
   `ready(img)` (`render/ladestand.ts`) abfragen, nie über `complete`: Dann wartet der Ladebalken auch auf das Entpacken. Entpackt wird aus den Rohdaten
   (`createImageBitmap(blob)`), denn `createImageBitmap(img)` hält selbst alles an. `laden-kampf.mjs` nennt jedes Bild, das unentpackt gezeichnet wurde.
0w. **Lesezeit messen, nicht schätzen.** Beim Fliegen liest man etwa 15 Zeichen je Sekunde, dazu gut eine Sekunde zum Hinsehen (`lesen()` in
   `prologHud.ts`). Neue Zeilen reihen sich ein und schneiden nichts ab; `hud.shout` nur, wenn es wirklich brennt. Ein Test misst jede Zeile.
0x. **Erst sagen, was geschehen ist, dann fragen.** Wer eine Szene schreibt, kennt die Vorgeschichte, der Spieler hat sie vielleicht verpasst. Name, Ereignis und
   Folge einmal klar aussprechen lassen, bevor jemand darauf anspielt oder eine Entscheidung verlangt.
0y. **Kurze Hänger ohne Spur im Skript kommen vom Grafikchip.** Er übersetzt für jede neue Art von Form (Kreis mit Verlauf, gestrichelter Ring, Schatten …)
   beim ersten Mal ein kleines Programm, und er arbeitet hinterher: Was hinter dem Ladebild gezeichnet wird, läuft sonst erst im Spiel ab. Darum Formen vorzeichnen
   (`src/render/malproben.ts`, Liste neu aufnehmen mit `node scripts/malproben.mjs`) und vor dem Start mit `abwarten()` warten. Prüfen: `node scripts/grafikprogramme.mjs <akt>`.
   Der übliche Testbrowser zeichnet ohne diesen Weg und zeigt davon nichts.
0z. **Stillstand braucht etwas, das stillsteht.** Füllt ein vorbeiziehendes Schiff das ganze Bild, sieht es aus, als flöge man selbst. Kamera an den Raum binden statt
   ans Schiff, Triebwerk sichtbar aus, und neben dem Bewegten einen Streifen ruhigen Hintergrund lassen.
0aa. **Führungen von einem Skript spielen lassen, das nur tut, was gesagt wird.** Es findet Sackgassen, die man beim Lesen nicht sieht: Schiff liegt genau auf der Station,
   Plan pausiert sofort, Knopf ist verdeckt, Geld ist weg, das gesuchte Schild liegt außerhalb. Bleibt es hängen, erst das Bild ansehen und nicht gleich dem Skript die Schuld geben. Mehrmals laufen lassen, die Märkte verlaufen jedes Mal anders. Hochkant und quer (`scripts/fuehrung-shot.mjs`, `fuehrung-spaet-shot.mjs`).
0ab. **Was das Spiel von selbst ausgibt, steht hinten an.** Erst Baumaterial, dann Vorräte, und bei wenig Geld nur das Nötigste. Nach jedem neuen Bau prüfen, wie viel Geld
   in den nächsten Stunden übrig bleibt.
0ac. **Maße der Oberfläche messen, nicht fest eintragen.** Die Leiste unten war 124 statt 64 Bildpunkte hoch und verdeckte Knöpfe.
0ad. **Prüfskripte nicht an Beschriftungen festmachen.** 52 Skripte suchten den Knopf „Loslegen“ und fielen nach dem Umbau alle aus. Stattdessen `data-act`/`data-kind` verwenden und
   auf Zustände warten statt auf feste Zeiten.
0ae. **Geführte Abläufe mehrmals hintereinander durchspielen.** Preise und Fahrzeiten sind bei jedem Lauf anders. Ein einzelner grüner Durchlauf bewies nichts: Vier der Sackgassen kamen erst beim
   dritten bis achten Lauf. Das Prüfskript hält beim Hängen Bild, Spielstand und Kameraort fest. Erst nach einem Blick darauf sagen, ob das Skript oder das Spiel schuld ist.
0af. **Ein Schritt, ein Bild.** Wenn etwas unübersichtlich ist, zuerst fragen, was gerade entschieden wird, und alles andere weglassen, statt alles kleiner zu machen. Und in der Größe
    des Handys prüfen, die der Nutzer wirklich hat (412 × 758 in der Claude-App, nicht 412 × 870).
0ag. **Geordnet wird nach der Zahl, die dasteht.** Eine Liste, die nach Gewinn je Minute geordnet ist und Gewinn je Fahrt zeigt, sieht falsch aus, auch wenn sie richtig rechnet.
0ah. **Einen Hänger, der nur manchmal kommt, ohne Browser nachrechnen.** Dieselbe Lage mit 24 oder 60 Zufallsstarts dauert Sekunden und zeigt, ob das Spiel oder das Prüfskript schuld ist. Dreimal grün nach
    einmal rot ist keine Erklärung.
0ai. **Vorhersagen im Spiel gegen das Spiel messen.** Der Handelscomputer sagt Zahlen voraus. Ein Prüflauf hält ein Lager sechs Stunden lang halb voll und zählt, wie viel dafür
    geliefert werden musste. Ohne diesen Vergleich wäre „braucht 230 Siliziumscheiben je Stunde“ stehen geblieben; gemessen waren es 1.470 (Wirtschaft, Dezember 2026).
0aj. **Kurze Stilnamen vor dem Vergeben suchen.** `.gs` gab es schon (Seite „Schweres Gefecht“); dieselben zwei Buchstaben in `flugplan.css` legten deren dunkle Verläufe
    über die Handel-Seite. Vor einem neuen Namen in `src/*.css` suchen (Wirtschaft, Dezember 2026).
0ak. **Zu viel Verdienst nicht deckeln, sondern Konkurrenz und Verbrauch bauen.** Hohe Spannen verschwinden von selbst, wenn andere dieselben Lücken fliegen und die Ware am Ende wirklich verbraucht wird. Einen
    Motor aus Bauen und Verlieren immer über mehrere Spieltage laufen lassen: Nach zwei Stunden sah alles gut aus, nach vier Tagen waren die Flotten leer (Warenfluss, Dezember 2026).
0al. **Wird eine Verdienstart geändert, die anderen mitmessen.** Als der Handel ehrlicher wurde, war der Miner plötzlich dreimal so gut (Warenfluss, Dezember 2026).
0am. **Alles, was auf den Spieler wartet, braucht ein Ende.** Ein Schiff, das auf ein Antippen wartet, darf nach einer Weile allein weitermachen (Signale, Dezember 2026).
0an. **Aussehen einer Figur an genau einer Stelle beschreiben.** Der Absatz „Aussehen“ im Profil wird in jeden Bild-Prompt übernommen; ein zweiter, abweichender Text ergibt eine andere Person (Bildaufträge, Dezember 2026).
0ao. **Eine Regel, die nur im Hintergrund wirkt, ist für den Spieler keine.** Reparieren ging bisher von selbst, aber nur mit Heimatstation; ohne sie gab es
   keinen Weg und keinen Hinweis. Zu jedem Zustand, der stört (beschädigt, wartet, voll), gehört ein Knopf an der Stelle, an der man ihn sieht (Dezember 2026).
0ap. **Umwege über einen Mechanismus.** Signal, Fahrgast, Besuch und Reparatur laufen alle über `anflug`: unterbrechen, hinfliegen, erledigen, dort weitermachen.
   Neue Sonderaufträge dort anhängen, dann stimmen Anzeige, Abbrechen und Weiterarbeiten von selbst (Dezember 2026).
0aq. **Vor dem Einstellen im echten X4 nachsehen.** „Zu langsam“ lässt sich nicht aus dem Gefühl heraus richtig einstellen. Das Verhältnis aus X4 (M-Miner zu Hallen) gab sofort ein klares Ziel, das man nachmessen kann.
0ar. **Versorgung und Verkauf getrennt einstellen.** Dieselbe Abbaurate macht den Miner entweder als Zulieferer nutzlos oder als Verkäufer zur Gelddruckmaschine. Erst ein sichtbarer Grund im Spiel (Abbaudrohnen der Station) erlaubt zwei Werte ohne künstliche Grenze.
0as. **Ein großer Laderaum ist nur so gut wie die Nachfrage.** Verdient ein großes Schiff wenig, zuerst messen, wie voll es fliegt und was die letzten Stück noch einbringen. Tempo
   und Laderaum zu ändern half nichts, solange jede Ladung den Preis zerdrückte (Dezember 2026).
0at. **Was unterwegs ist, gehört in jede Rechnung.** Wer eine Fahrt plant, muss wissen, was andere Schiffe schon zu diesem Abnehmer bringen, die eigenen wie die fremden (`angemeldet`, `vorgemerkt`).
0au. **Vergleiche immer mit demselben Messwerkzeug.** Alten Stand auspacken (`git archive`), das neue Messwerkzeug hineinlegen, beide mit denselben Starts laufen lassen. Sonst misst man die Änderung am Werkzeug mit.
0av. **Mehr Verbrauch braucht zuerst eine Bilanz je Ware.** Wer den Verbrauch für alles gleich anhebt, erzeugt bei einer Ware Hunger und bei der nächsten weiter volle Lager. Erst je Ware gegenüberstellen, was die Hallen
   schaffen und was gebraucht wird, dann die Hallen verteilen (Dezember 2026).
0aw. **Lange Ketten brauchen Umschlagplätze.** Werden Rohstoffe und Fabriken auf Sektoren verteilt, muss die Ware unterwegs irgendwo liegen dürfen. Ein Lager, das nur den eigenen Verbrauch kennt,
   bestellt nicht, was der übernächste Sektor braucht: Die Quelle ist voll, das Ziel leer. Also beim Lager den Umschlag der Nachbarn mitrechnen und genug Transport bereitstellen (Dezember 2026).
0ax. **Fürs 3D-Modell reicht ein gutes Bild von oben.** Aussehen und Wiedererkennen kommen von den Plattenumrissen und der Bemalung aus dem Bild; die Höhen dürfen frei erfunden sein. Zuerst eine
   schnelle Vorschau aus vier Richtungen ansehen, dann erst Einzelheiten bauen (Dezember 2026).
0ay. **Vor dem Leuchten (Bloom) immer ungültige Zahlen abfangen.** Eine einzige reicht, und das ganze Bild ist schwarz, oft nur auf dem Telefon. `pow`, `normalize` und Teilen in Shadern begrenzen
   (`clamp`, `max`) und vor dem Leuchten einen Prüfschritt einbauen (Dezember 2026).
0az. **Angesetzte Teile brauchen eine sichtbare Halterung, und Größen kommen aus Metern.** Kanonen und Flossen gehen mit Gehäuse und Schellen in den Rumpf über; Cockpit und Brücke werden aus der Schiffslänge
   berechnet, nicht nach Gefühl (Dezember 2026).
0ba. **Vor einer Serie erst den Baukasten bauen.** Teile, die sich wiederholen, einmal sauber mit Maßen anlegen und mühsames Ablesen einem Programm überlassen. Das zweite bis sechste Schiff
   kostete so rund ein Viertel der Zeit des ersten (Dezember 2026).
0bb. **Größe zeigt man mit Dingen, deren Größe jeder kennt.** Ein großes Schiff wirkt erst groß, wenn Menschen, Geländer, Fenster und ein bekannter Jäger im richtigen Maßstab daneben sind.
Teile, die schweben, findet ein Programm zuverlässiger als das Auge: nach jedem neuen Schiff `schwebt.py`.
Bewegliche Teile (Türme) von Anfang an als eigene Modelle mit festem Drehpunkt bauen, dann passen sie auf jedes Schiff.
0bc. **Was im Bild von oben stimmt, kann als Körper falsch sein.** Verdeckte Kanonen, halbe Raketen und durchgemalte Ringe sieht man erst von vorn, von der Seite und von unten. Was sich messen lässt
(freie Schussbahn, Abstand zum Landeplatz), prüft ein Programm, nicht das Auge. Vor dem Bauen fragen, was die Waffe ist und wie sie arbeitet, nicht nur, was das Bild zeigt.
0bd. **Ein Schiffsbild hat Anhänger im Programm.** Wer Kanonen oder Sockel im Bild versetzt, muss `gunPos`, `turrets` und `turretD` in `loadout.ts` und `slots`, `tur`, `turD` in `duelShip.ts` mitziehen. Umrechnung: (Bildpunkt − 512) / 1024 × Größe. Zur Kontrolle die Türme mit diesen Werten auf das Bild setzen; im Kampfbild verdeckt sie der Steuerkreis.
0be. **Räume in 3D: Licht einmal gründlich rechnen, Echtzeit nur für das, was sich bewegt.** In der Halle ist das Licht der Wände und des Bodens fertig eingerechnet (Lichtkarten aus Blender). Echte Lampen treffen nur das Schiff. So sieht der Raum nach Film aus und kostet die Grafikkarte kaum etwas. Wird die Form geändert, müssen alle Lichtkarten neu gerechnet werden – Form zuerst fertig machen, Licht zuletzt.
0bf. **Riesige Größenunterschiede: ein Ort in Stufen statt vier Hallen.** Der Platz der kleinen Schiffe ist im Platz der großen als leuchtendes Tor zu sehen. So bleibt der Maßstab echt, und man versteht die Größe ohne Zahlen.
0bg. **Auf dem Telefon rechnet die Kantenglättung am Flächenrand knapp über den Rand hinaus.** Ein Wert, der am PC nie unter 0 fällt, ist dort leicht negativ. `pow()`, `sqrt()` und `log()` liefern dann ungültige Zahlen, und die
   leuchten als helle Ringe. Übergebene Werte deshalb immer mit `max(x, 0.0)` absichern; die Überstrahlung verwirft ungültige Werte zusätzlich. Im Testbrowser sieht man diesen Fehler nicht.
0bh. **„Das sieht man nie“ muss großzügig gerechnet sein.** Weggelassene Flächen werden zu Löchern, sobald die Kamera an eine neue Stelle darf. Bei zusammenhängenden Flächen nur weglassen, was weit von allem Sichtbaren entfernt liegt.
0bi. **Abläufe mit Wartezeit müssen am Ende noch einmal nachsehen, was der Spieler inzwischen will.** Der Schiffswechsel merkte sich die neue Auswahl, sah aber nach dem Herauffahren nicht mehr nach. Läuft eine Browserprüfung in ein
Zeitlimit, erst die Stelle gezielt nachstellen, bevor man es auf den langsamen Testbrowser schiebt.
0bj. **Andere Größe, gleiche Bühne: in echten Metern bauen und für das Spiel durch eine feste Zahl teilen.** Die Plattform für M-Schiffe ist durch 4,7 geteilt abgelegt. Dadurch ist eine Dragon im Bild so groß wie ein Jäger,
und Kamera, Zoom, Aufzug, Schatten und Hülle aus der Jägerbucht funktionieren ohne eigene Werte. Die wahre Größe zeigen Dinge daneben: ein Jäger, Leute, Fenster, Lastwagen.
0bk. **Ein Rundumbild braucht die richtige Entfernung.** Auf einer einfachen Kugel rutscht die Dockwand unter dem Gitterarm weg, sobald sich die Kamera bewegt. Liegt das Bild auf einer Fläche, die in jeder Richtung so weit weg ist
wie das echte Dock, bleibt alles an seinem Platz. Oben und unten muss das Bild wirklich gerechnet sein; aufgefüllte Ränder werden beim Umsehen zu Streifen.
0bl. **Je größer das Schiff, desto weniger darf das Bild allein die Farbe bestimmen.** Am Raptor ist ein Bildpunkt 64 cm groß; jede gemalte Leuchte und jeder Rostfleck wurde an den Seitenflächen zu einem goldgelben Klecks. Große Schiffe mischen die
Bildfarbe deshalb mit der Grundfarbe ihres Lacks. Dazu: sehr viele gleiche Teile (114 Türme) brauchen eine leichte Fassung, sonst rechnet das Telefon 3,4 Millionen Dreiecke statt 300.000.
0bm. **Eine Prüfregel kann die Form verderben.** Die Schussbahnprüfung verlangte waagerechte Schüsse über alle vorderen Türme hinweg; daraus wurden hohe Sockel, die dem Nutzer nicht gefielen. Erst fragen, ob die Regel
   stimmt (ein Turm kann das Rohr heben und schwenken), dann das Modell danach bauen. Und: Türme rechtwinklig zur Panzerung setzen, nicht waagerecht – dann brauchen sie keinen Sockel.
0bn. **Anbauten müssen aus dem Rumpf wachsen.** Kasten, Pfosten und Dachplatte wirken klobig, auch wenn jedes Maß stimmt. Erst die Fläche formen (lange Ausläufe, am Ende im Rumpf versenkt), dann Platten darauflegen, die ihrer Rundung folgen.
0bo. **Gemaltes im Ausgangsbild entfernen, nicht im Modell verdecken.** Wandert ein Bauteil, bleibt sein Bild an der alten Stelle stehen. Deckel und dickere Platten darüber schaffen neue Hindernisse; `ringe_weg.py` hat die 114 gemalten Ringe des Raptors in 6 Sekunden sauber entfernt.
0bp. **Zusätzliches Licht darf nirgends dunkler machen.** Die „neutrale“ Helligkeitskurve von three.js zieht jedem Bildpunkt seinen kleinsten Farbanteil ab. Oranges Licht auf blaugrünem Nebel ergab deshalb
   schwarze Löcher rund um jede Flamme. Prüfen: dasselbe Bild mit und ohne Licht vergleichen. Eigene Kurve: `lichtkurve` in `schau/kulisse.js`.
0bq. **Lagen aus dem Modell lesen, nicht am Bild messen.** `turmplaetze.py` schreibt Turmplätze, Umriss, Rohre und Düsen aus dem 3D-Modell ins Spiel. Ändert sich das Schiff, genügt ein neuer Lauf.
0br. **Neue Waffen sofort am Ausgleich messen.** Vier kleine Türme mehr am Waran senkten den erlittenen Schaden um rund ein Drittel. Erst messen, dann Hülle und Schild so weit zurücknehmen, bis Siege und Resthülle wie vorher sind.
0bs. **Lange Bildrechnungen vor dem Ende ansehen.** Der Filmfehler aus 0bp fiel erst nach zwei Dritteln auf. Künftig nach den ersten fünf Prozent einen Kontaktbogen und drei Bilder in voller Größe ansehen, mit Flammen, mit Schüssen und im Dunkeln.
0bt. **Zufall und Startwerte nie an die Ladereihenfolge hängen.** Wird ein Film in Abschnitten gerechnet, muss jeder Abschnitt dieselben Werte benutzen. Prüfung vor dem langen Lauf: dasselbe Bild zweimal in getrennten Läufen rechnen und vergleichen; nach dem Lauf den Unterschied an jeder Abschnittsgrenze messen.
0bu. **Bei großen Größenunterschieden den Raum verkleinern, nicht das Schiff.** Im Dock ist jedes Schiff 32 Einheiten lang und steht im Ursprung; Wände, Kräne und Nachbarschiffe schrumpfen um es herum. So passen Kamera, Schatten, Zoom und Bedienung für 400 m wie für 3.191 m.
0bv. **Flugwege als Test rechnen.** `tests/dock.test.ts` prüft 61 Punkte je Flug gegen Rumpfkästen, Wand und Ausfahrt, hochkant und quer. Ein Kontaktbogen zeigt nur einzelne Augenblicke, der Test jede Verbindung.
0bw. **Kleine bewegte Dinge einmal aus der Nähe ansehen.** Die Jägerstaffel war im Gesamtbild „da“, aber nur als Lichtpunkte: Der Shader kannte die Lage der einzelnen Jäger nicht. Erst die Kamera direkt daneben zeigte es.
0bx. **Eine Führung hört erst auf, wenn die Aufgabe erledigt ist, nicht am letzten Knopf davor.** Steckt der schwierige Teil in einem Fenster (lange Liste, Suche), muss dort weitergeredet werden: Schritt mit `fenster: '…'` in `fuehrung.ts`. Automatisches Hinscrollen wiederholen, bis das Ziel wirklich zu sehen war; eine neue Trefferliste bricht die Bewegung ab.
0by. **„Zeit abgelaufen“ ist kein Beweis für einen langsamen Rechner.** Erst den Abschnitt allein laufen lassen und mit dem alten Stand vergleichen (`git worktree`, `DIST=…`); dahinter steckte ein verdecktes Gespräch. Prüfskripte sollen sagen, welcher Knopf nicht antippbar war.
0bz. **Was der Spieler wieder sehen will, nicht wegwerfen.** Dateien gepackt und Formen ausgepackt im Speicher behalten, fertige Dinge nach „zuletzt gesehen“ auf der Grafikkarte lassen (`hangar3d/lager.ts`). Bilder nie am Stück hochladen: entpacken mit `createImageBitmap`, dann in Streifen mit `copyTextureToTexture` (`laden.ts`, `lege`). Rechnen nur in Zeitstücken (`ruhe.ts`).
0ca. **Ein Ladefehler ist kein Grund, eine Ansicht für immer abzuschalten.** Aussetzer wiederholen, nach `webglcontextlost` neu aufbauen (Android nimmt Seiten im Hintergrund die Grafikkarte weg), und solange gewartet wird, das auch sagen. Eine Variable `fehler = true` ohne Rückweg ist fast immer falsch.
0cb. **Ladepausen messen, ohne dass gezeichnet wird.** Der Testbrowser braucht für ein 3D-Bild eine halbe Sekunde, darin verschwindet jeder Hänger. Mit abgeschalteten `draw…`-Aufrufen bleiben nur die Pausen des Ladens übrig (`MESSEN=1 node scripts/hangar3d-laden-shot.mjs`).

1. **Bildrate auf dem Gerät messen, nicht im Testbrowser vermuten.** Der Testbrowser hat keine Grafikkarte und zeigt
   andere Engpässe. Bei Ruckeln zuerst eine Messanzeige auf dem Gerät des Nutzers, dann ändern. (Hive, Dezember 2026:
   drei Runden Vermutungen ohne Wirkung, die Messung fand den Fehler in einem Durchgang.)
2. **Safari rechnet Canvas 2D weitgehend auf dem Prozessor (CoreGraphics).** Bildschirmfüllende Musterflächen,
   Zuschnitte, Überblendungen und viele aufaddierte Leuchtteilchen werden bei dreifacher Pixeldichte schnell zu teuer.
   Solche Flächen gehören in **WebGL**; Anzeigen, Text, Knöpfe und einzelne Bilder bleiben in 2D.
3. **Blockaden landen in harmlosen Funktionen.** Wenn eine billige Zeichenfunktion (ein paar Linien) hunderte
   Millisekunden kostet, wartet dort der Browser auf aufgestaute Zeichenarbeit. Die Ursache liegt woanders –
   Teile gezielt abschalten und vergleichen.
4. **Qualität nicht senken, um Bildrate zu gewinnen,** sondern die Technik wechseln. Verkleinerte Bilder, halbe
   Auflösung oder weniger Teilchen haben im Hive nichts gebracht und die Grafik verschlechtert.
5. **Je Bild keine Grafikobjekte neu anlegen,** wenn es sich vermeiden lässt (Farbverläufe, Path2D, Zeichenflächen):
   Leuchtpunkte und Ringformen einmal vorzeichnen und nur noch skalieren und überblenden (Rauchringe: 6,2 → 0,09 ms).
6. **Fertig vorgezeichnete Bilder sind schnell, aufwendige Zeichenbefehle je Bild nicht.** Gilt besonders für Rauch,
   Glut und Lichtbilder.

---

## 2027-01-02 – 3D-Hangar: Laden im Hintergrund, Ladebalken beim Wechsel, kein Umspringen auf 2D
**Was:** Beim Schiffswechsel steht sofort „Bitte warten – Asp wird bereitgestellt“ mit Balken und Prozent, solange wirklich etwas lädt. Während man sich das erste Schiff ansieht, kommen die übrigen Schiffe,
Orte und Türme im Hintergrund dazu, die Nachbarn in der Schiffsleiste zuerst. Zurück zum vorigen Schiff geht ohne neues Laden. Die Ansicht bleibt dreidimensional, auch wenn die Verbindung aussetzt oder das Telefon der Seite die Grafikkarte wegnimmt.
**Warum:** Rückmeldung des Nutzers: „Manchmal stockt es, manchmal passiert nichts, wenn ich das Schiff wechsle. Manchmal kommt der Ladebalken, manchmal kommt keiner. Manchmal wechselt es zum 2D-Hangar.“
**Ursachen:** (1) Ein einziger Ladefehler oder ein Verlust der Grafikkarte setzte `fehler = true` bis zum Neuladen der Seite. (2) Ein überholter Wunsch wurde erst ganz fertig geladen und dann verworfen; so lange geschah nichts.
(3) Den Balken gab es nur beim allerersten Aufbau. (4) Jeder Wechsel warf das alte Schiff samt Formen und Bildern weg, und 20 s nach dem Schließen die ganze Halle. (5) Formen umrechnen, Rumpfhülle füllen und Bilder mit 4096 Punkten hochladen lief am Stück.
(6) Beim Ortswechsel wurde der alte Ort noch gezeichnet, während seine Bilder schon freigegeben waren: Three.js lud sie dabei unbemerkt wieder hoch.
**Weg:** `dateien.ts` (jede Datei einmal, gepackt im Speicher, Wiederholung bei Aussetzern, Wunsch des Spielers unterbricht stilles Laden), `ruhe.ts` (Zeitstücke: im Hintergrund höchstens ein Viertel der Bildzeit und gar nicht beim Drehen und Zoomen),
`laden.ts` (Entpacken nebenher, Hochladen in Streifen), `schiff.ts` (Rohling bleibt im Speicher, Schiff wird daraus nur zusammengesetzt), `lager.ts` (auf der Grafikkarte höchstens 620 MB Schiffe: drei Jäger oder der Raptor, der allein schon so viel brauchte),
`szene.ts` (`wechsle` gilt sofort, `bisAnders`, `vorladen`, `ladung`), `ui/hangar3d.ts` (Ladekasten, `bruch` baut nach Verlust neu auf; 2D nur ohne WebGL 2 oder nach fünf Fehlschlägen kurz hintereinander, dann für eine Minute).
Die Normalen der kleinen Schiffe und Türme liegen jetzt auch mit zwei Kanälen auf der Grafikkarte (je Schiff 45 MB weniger, kein sichtbarer Unterschied).
**Eigene Ideen dabei:** Schon auf der Simulator-Seite werden die Dateien für den Hangar geholt. Die Halle bleibt nach dem Schließen drei Minuten stehen, aber nur, bis ein Kampf beginnt. Liegt das Spiel im Hintergrund, bleibt nur das sichtbare Schiff auf der Grafikkarte.
Während geladen wird, zählt die Bildzeit nicht für die automatische Auflösung, sonst würde das Bild nach dem Laden dauerhaft unschärfer.
**Gemessen** (Testbrowser ohne Zeichnen, 250 ms Verzögerung je Datei): erster Wechsel 3,2 → 2,5 s, längster Stillstand 398 → 74 ms; zurück 2,5 → 1,85 s (reine Fahrt der Scheibe), Stillstand 203 → 0 ms.
**Geprüft:** `tests/hangar3d-laden.test.ts` (neu), `tests/dock.test.ts`, `hangar3d-laden-shot.mjs` (neu: langsames Netz, Umentscheiden, Vorladen, verlorene Grafikkarte, abgerissene Verbindung, Bilder ohne `fetch`), `hangar3d-shot.mjs` alle vier Teile, Bildvergleich alt/neu.
**Offen:** Auf dem Telefon des Nutzers ansehen, ob das Vorladen die Bildrate spürbar drückt (Messanzeige unter dem Auge).
**Veröffentlicht:** am 2027-01-02 auf Netlify, auf Wunsch des Nutzers.

## 2027-01-02 – Führung geht in der Modulauswahl weiter (sortieren und suchen)
**Was:** Beim Bau der ersten eigenen Halle (Veredelte Metalle) reden Nim und Sae jetzt auch in der Liste „Modul einplanen“ weiter. Nacheinander: Die Liste steht nach dem Alphabet →
mit „Z–A“ umdrehen, weil „Veredelte“ fast am Ende steht → oben ins Suchfeld „Metall“ schreiben → Halle ansehen und „Einplanen“ → „Fertig“. Neu in der Liste: Sortierzeile „A–Z / Z–A / Günstigste“.
**Warum:** Wunsch des Nutzers: Bisher endete das Gespräch beim Öffnen der Liste, und genau dort stehen 48 Fabriken untereinander.
**Weg:** Der Funk war bei jedem offenen Fenster ausgeblendet (`verdeckt()`). Ein Schritt kann jetzt ein Fenster nennen, über dem er weiterspricht (`fenster`), und weiß, was dort eingestellt ist (Reiter, Suchtext, Reihenfolge).
Hochkant macht das Fenster oben Platz für den Kasten, quer steht der Kasten links daneben. Wer die Halle schon findet und einplant, muss sich den Rest nicht anhören. Wer die Liste zwischendurch schließt oder neu lädt,
wird wieder hingeführt (`vorher`). Spielstände mitten in dieser Aufgabe bekommen die neuen Schritte, solange die Halle noch nicht eingeplant ist.
Die Liste war schon immer alphabetisch sortiert, nur stand das nirgends; ohne sichtbare Sortierung hätte das Gespräch nichts zum Zeigen gehabt.
**Eigene Ideen dabei:** Sortierzeile; beim Suchen stehen Treffer im Namen vor Treffern in der Warengruppe; das Suchfeld ist beim Öffnen leer (sonst wundert man sich über den alten Suchtext);
die Lupe auf der Handytastatur klappt die Tastatur zu, und Fenster rücken über die Tastatur (`--tastatur`), damit „Einplanen“ und „Fertig“ erreichbar bleiben; beim Graphen erinnert Vesh kurz ans Suchfeld.
**Gefundener Fehler:** Quer blieb der Rahmen um „Einplanen“ aus, weil die neue Trefferliste das Hinscrollen abgebrochen hatte (Erkenntnis 0bx).
**Beim Prüfen gefunden (älter als diese Änderung):** Im Kapitel „Werftbedarf“ war das Gespräch mit Tar Zhin von der hohen Info-Karte des Handelspostens verdeckt und ließ sich nicht weitertippen; quer rutschten die Antwortknöpfe aus dem Bild,
weil die Höhe der dann unsichtbaren Karte mitgerechnet wurde. Jetzt macht die Karte hochkant Platz, quer steht der Kasten rechts daneben, Antworten sitzen immer direkt über der Leiste, Meldungen nicht mehr auf dem Text. Die Prüfung `spaet` bricht nun sofort mit Bild ab,
wenn sich ein Satz oder eine Antwort nicht antippen lässt; vorher lief nur die Uhr ab, und das sah nach „zu langsam“ aus.
**Geprüft:** neue Browserprüfung `bauliste` (hochkant und quer, mit falschem Suchwort, geschlossener Liste und Neuladen), Führung von Anfang an, spätere Kapitel ab Graphen, Hangar mit großem Dock, betroffene Testdateien, `npm run build`.

## 2027-01-02 – 3D-Hangar: großes Dock für Waran, Klapperschlange und Raptor
**Was:** Auch die drei großen Split-Schiffe stehen jetzt als 3D-Modelle im Hangar. Waran und Klapperschlange hängen an Krallenbügeln vor der Dockwand, der Raptor ruht in der Mitte auf drei Paar Tragkrallen. Blättert man weiter, fliegt die Kamera
aus der Jägerbucht oder von der Plattform ins Dock und dort von Liegeplatz zu Liegeplatz. Die gewählten Türme sitzen an Rücken, Bordwand und Bauch; tippt man ein Bauteil an, fährt die Kamera dorthin, bei Bauchtürmen unter das Schiff.
**Warum:** Auftrag des Nutzers („mach weiter mit den docks“). Damit haben alle Split-Schiffe des Hangars eine 3D-Ansicht, und die vier Größen hängen als ein Ort zusammen.
**Weg:** Das Dock gab es schon als Kulisse für die Ausblicke (`dock.py`). Neu sind die Liegeplätze mit Halterungen (`liegeplatz.py`) und `dock_backen.py`, das Formen, Licht, Himmel und die Lagen für das Spiel schreibt (`src/hangar3d/dockdaten.ts`).
Im Spiel ist das Dock ein dritter Ort (`src/hangar3d/dock.ts`). Alle drei Schiffe liegen immer sichtbar an ihrem Platz, als leichte Fassung mit eingerechnetem Licht; das gewählte wird nach der Ankunft gegen das volle Modell getauscht, dabei flammen die Strahler auf.
Türme (`tuerme.ts`, neu geschrieben): Kippwinkel für Bordwand und Bauch, schwere Türme, leichte Formen für die Ferne. Beim Raptor mit 122 Türmen werden nur die nahen voll gezeichnet. Turmtausch läuft als Welle über die Gruppe.
Schatten im Dock werden nur jedes vierte Bild neu gerechnet, weil sich dort nur die Türme bewegen.
Verworfen: gleicher Maßstab für alle Schiffe (Erkenntnis 0bu); ein Krallenpaar am Raptor traf die Bauchtürme und wurde verschoben; drei Lichtrechnungen zugleich sprengten den Speicher, sie laufen jetzt nacheinander (je rund 15 Minuten).
Gefundene Fehler: Ein-Bild-Sprung beim Wechsel des Maßstabs im Flug (Umschalten jetzt vor dem Umrechnen der Kamera); große helle Scheiben, wenn Verkehr dicht an der Kamera vorbeikommt (Punktgröße begrenzt); Jägerstaffel unsichtbar (Erkenntnis 0bw).
Geprüft: Typprüfung und Bau ohne Fehler; 19 betroffene Testdateien (314 Tests) und der neue `tests/dock.test.ts` (Turmplätze, Dateien, Flugwege); Hangar im Browser mit allen vier Teilen (Ansicht, Wechsel, Plattform, Dock) und die Schiffsgrößen.
Bilder der drei Liegeplätze hochkant, Raptor quer, die Flüge Bucht → Raptor, Raptor → Plattform und Waran → Klapperschlange in Einzelbildern angesehen. Artifact: 88 Bilder in den Zusatzspeicher verlegt, dadurch 218,7 statt 292,6 von 256 MiB.
Eigene Ideen: Eine Staffel Mambas startet immer wieder aus dem Hangar des Raptors und fliegt zur Ausfahrt; Drohnen arbeiten an den Rümpfen; in der Ferne fahren Straßen und glüht der Hochofen; ein Lichtschein von unten und eine Lampe an der Kamera machen die Bauchtürme sichtbar.
Offen: Der Raketen-Vierling zeigt vorerst ein kleines Silo, ein eigenes 3D-Modell fehlt. Bildrate auf dem Telefon muss der Nutzer messen (Raptor braucht rund 512 MB Grafikspeicher, das Dock rund 250 MB; reicht er nicht, zeigt der Hangar das 2D-Bild).
**Gelernt:** Erkenntnisse 0bu bis 0bw.

## 2027-01-02 – Große Split-Schiffe im Spiel, Flottenfilm, Helmkamera beim Entern
**Was:** Die freigegebenen Formen von Waran, Klapperschlange und Raptor stehen jetzt als neue Bilder im Spiel, samt Türmen an den richtigen Stellen. Türme am Bauch sieht man von oben nicht; ihre Schüsse kommen unter dem Rumpfrand hervor,
mit einem kurzen Lichtschein an der Kante. Beim Entern im „Schweren Gefecht“ zeigt ein Fenster die Helmkamera des Kommandos; das Bild wechselt mit jedem Abschnitt und jeder Entscheidung. 35 neue Porträts. Dazu ein Film von 130 Sekunden:
eine Kamerafahrt ohne Schnitt durch die ganze Flotte.
**Warum:** Wünsche des Nutzers nach der Freigabe („Form passt“, Bauchtürme im 2D-Bild verborgen, ein Film durch die Flotte mit gelandeten Schiffen und Schusstest). Die Enterbilder hat er mit ChatGPT erstellt.
**Weg:** `schiff_oben.py` rechnet das Bild von oben, `turmplaetze.py` liest die Turmplätze aus dem Modell und schreibt `src/data/turmplaetze.ts`; Wellenkampf, Schweres Gefecht, Stille Fahrt und Hangar lesen alle dieselbe Tabelle.
Der Waran hat nun zehn Türme. Messung im Schweren Gefecht (geübter Testspieler, Stufe 3, 16 Duelle): Hülle 2400 → 1850 und Schild 290 → 230 stellen das alte Ergebnis wieder her (Senkblei 16 von 16 Siegen, Resthülle 63 %, Spanne 21 bis 100;
Urmeter 12 von 16, 30 %, Spanne 0 bis 78). Im Wellenkampf blieb die Zahl der Abschüsse gleich, der erlittene Schaden sank ohne Ausgleich um rund ein Drittel; dort Hülle 90.000 → 72.000 und vier auf zwei Schildstufen.
Beim Raptor kommt die obere Rumpfebene (Jäger fliegen darunter in die Hallen) jetzt aus demselben Lauf: Das Modell wird in Höhe der Hallendecke geschnitten, die Farben stimmen deshalb genau überein. Die alten Skripte `raptor-sprite.mjs`, `raptor-deck.mjs` und `raptor-ebenen.mjs`
sind entfernt, sie hätten das neue Bild überschrieben. Die Landepunkte richten sich nach der Kante im Modell; zwei lagen nach dem Bildwechsel unter dem Panzerdeck.
Helmkamera: Das Bild liegt hochkant oben über Funk und Fragen, quer links daneben; die Gefechtskamera rückt entsprechend, damit beide Schiffe zu sehen bleiben. Die Bilder laden schon auf dem Weg längsseits.
Film: gemeinsame Kulisse mit der Drehseite (`schau/kulisse.js`), Drehbuch in `film/plan.js`, Musik in `film/musik.py`, jeder Schuss bekommt in `film/ton.py` seinen eigenen Ton. Der erste Durchlauf hatte schwarze Löcher im Nebel rund um die Flammen
(Erkenntnis 0bp) und wurde neu gerechnet. Dieselbe Kurve hat jetzt auch die Drehseite.
Der zweite Durchlauf sprang an drei Stellen, am deutlichsten bei Sekunde 5: Die Mamba rückte zwischen zwei Bildern um etwa einen Meter. Der Film wird in Abschnitten von 150 Bildern gerechnet, und das Schaukeln der Schiffe hing davon ab, welches Modell
zuerst geladen war (Erkenntnis 0bt). Seit die Reihenfolge fest ist, liefern zwei getrennte Läufe dasselbe Bild. Außerdem wird ein Schuss, der dicht an der Kamera vorbeifliegt, kleiner gezeichnet; vorher füllte er für ein bis zwei Bilder ein Viertel des Schirms.
Zwei Fassungen: H.264 mit 87 MB zum Herunterladen, AV1 mit 29 MB für die Drehseite (dort sind höchstens 32 MiB je Datei und 256 MiB insgesamt erlaubt; jetzt 243,9). Im direkten Vergleich ist AV1 nur in der Schlussszene etwas weicher.
Geprüft: alle 3.900 Bilder lesbar, keines schwarz, kein Sprung an den Abschnittsgrenzen, Ton ohne Lücken; Drehseite im Browser mit Triebwerken, Wiedergabe und Vorspulen des Films. Der Container startet neu, wenn länger niemand mit ihm arbeitet; lange Läufe deshalb im Vordergrund abwarten.
Im Hangar lagen die Markierungspunkte der großen Schiffe teils neben dem Rumpf. Sie kommen jetzt aus derselben Tabelle wie die Türme. Gruppenbild `split-flotte.webp` mit allen Türmen neu gerechnet, Spiel-Artifact aktualisiert (220 von 256 MiB).
Eigene Ideen: Aus dem Raptor starten vier Jäger, die Musik wächst mit der Größe der Schiffe, blaue Triebwerke am Waran wie im Modell, Helmkamera mit Bildstörung und Alarmlicht.
**Gelernt:** Erkenntnisse 0bp bis 0bt.

## 2027-01-01 – 3D-Entwürfe: flache Turmsockel, Türme am Bauch und an der Bordwand, Waran mit Cockpit
**Was:** Drei Entwürfe, noch nicht im Spiel und nicht auf der Drehseite. Waran: langes Cockpit im Mittelrücken statt Kommandoturm, acht kleine statt vier kleine Türme (vier davon am Bauch), zwei schwere.
Klapperschlange: die vier schweren Türme sitzen um 90 Grad gekippt bündig in der Bordwand, die dort wie ein Muskel anschwillt, vier der zwölf kleinen Türme am Bauch. Raptor: hohe Turmblöcke durch flache Platten ersetzt,
36 kleine und 4 schwere Türme an den Bauch verlegt, auf den frei gewordenen Flächen des Landedecks Stellplätze mit Aufzug.
**Warum:** Dem Nutzer ragten die Sockel viel zu weit aus dem Rumpf. In 3D ist es außerdem sinnvoll, dass große Schiffe auch unten Türme haben. Der Waran soll schnittig und wendig wirken.
**Weg:** Die alte Regel „jeder Turm schießt waagerecht über den vorderen hinweg“ war zu streng und hat die Treppen erst erzeugt. Jetzt darf ein Turm sein Rohr bis 15 Grad heben, und beim Raptor stehen die Reihen
versetzt. Erster Versuch: waagerechte Sockel mit Kragen auf dem schrägen Deck – an der Klapperschlange (bis 34 Grad Schräge) entstand wieder ein Türmchen. Deshalb misst `flachsockel` die Schräge und stellt den Turm
rechtwinklig auf die Panzerung, wie in X4. Am Raptor standen die Bauchtürme zuerst vor den Tanks; sie sind nach außen gerückt.
Der Nutzer mahnte an, keine Fehler zu machen. Darauf entstand `turmprobe.py`, das jeden Turm mit echter Rohrlänge herumschwenkt. Gefunden und behoben: Stützen der Nischen und ein Erker im Weg des Rohrs,
ein kleiner Turm zu dicht an der Schulterplatte, eine Kuppel vor den Bauchtürmen des Raptors, gemalte Ringe früherer Turmplätze (jetzt Panzerdeckel), eine leere, dunkle Brücke im Waran (jetzt mit Pulten und Besatzung).
Die Seitentürme der Klapperschlange standen zuerst in Kästen unter tischartigen Schulterplatten; der Nutzer fand das klobig. Zweiter Anlauf: `Wulst` formt die Flanke als lange, weich auslaufende Schwellung, `schmiege` legt
gebogene Schuppen darauf, die pfeilförmig auf den Turm zulaufen und eine Rinne für das Rohr lassen; die Schulterplatte zieht sich als Braue darüber. Der Turm wirkt so wie das Auge der Schlange. Der hintere Turm steht nur noch 22 statt 39 Bildpunkte
weiter außen als der vordere. Übrig ist ein gewollter toter Winkel: Der vordere Seitenturm kann nicht durch die Braue über sich schießen. `doppelflaechen.py` findet Flächen, die aufeinanderliegen und flimmern würden.
Beim Ansehen der großen Bilder kamen weitere alte Fehler ans Licht: Drei Turmplatten des Raptors lagen tiefer als das Deck, sodass die gemalten Ringe durchschienen (jetzt wird das Deck gemessen, die Platten sind dabei fast eben geworden);
am Waran standen Rippenblöcke und Platten als Keile über die Bordkante. Panzerbleche teilen sich jetzt am Knick der Wand, Platten am Rand biegen sich mit. `wasistdas.py` nennt zu einer Bildstelle das Teil.
Letzte Durchsicht der Schlussbilder: An zwei Turmgruppen des Raptors ragten die Plattenspitzen über die Bordkante und standen dort wie kleine Finnen hoch. Die Gruppen sind zur Mitte gerückt, `aufs_deck` zieht Ecken zurück, unter denen kein Deck liegt.
Die gemalten Turmringe sind aus dem Ausgangsbild entfernt. An der Klapperschlange ragten zwei alte Platten als Bretter über die Flanke; sie biegen sich jetzt mit. Die verwischten gemalten Rohre zwischen den Seitentürmen sind echte Rohre auf eigenem Boden,
und drei Panzerdeckel sind weg: Sie verdeckten nichts mehr, einer stand einem Turm im Weg.
Auf Wunsch des Nutzers stehen die Entwürfe schon auf der Drehseite. Dort können Türme jetzt schräg, an der Bordwand und kopfüber sitzen; `heben.js` sagt jedem Turm, wie hoch er das Rohr über Nachbarn und Platten nehmen muss. Erst im Licht der Drehseite fiel auf,
dass der neue Boden der Maschinennische 18 Bildpunkte ins Leere ragte und eine Halsschuppe ohne Rumpf darunter stand. `ueberhang.py` sucht solche Stellen seitdem von selbst.
Alle drei Schiffe sind neu gerechnet und auf der Drehseite geprüft (Vorn, Brücke, Türme, Bauch, Feuern). Das Flottenbild, die 2D-Bilder und das Spiel zeigen noch die alten Fassungen, bis der Nutzer die Form freigibt.
Turmzahlen: Waran +4 kleine (Wunsch des Nutzers, keine Sonderregel für einzelne Schiffe), Klapperschlange und Raptor unverändert.
**Offen:** Freigabe der Entwürfe; danach fertig rechnen, Drehseite, 2D-Bilder und Turmplätze im Spiel, Ausgleich des Warans messen. Bauchtürme im 2D-Bild: Vorschlag verbergen, Schüsse kommen unter dem Rumpf hervor.
**Gelernt:** Erkenntnisse 0bm bis 0bo.

## 2027-01-01 – 3D: Waran, Klapperschlange und Raptor, schwere Türme, 2D-Bilder berichtigt
**Was:** Die drei größten Split-Schiffe gibt es jetzt als echte 3D-Modelle auf der Drehseite, dazu sechs schwere Türme (Plasma, Boson, Neutron, Tau, Schlächter, Raketensilo) zum Aufsetzen. Waran: 400 m, zwei Bugrohre, zwei schwere und vier kleine Sockel.
Klapperschlange: 906 m, vier Hauptrohre, vier schwere und zwölf kleine Sockel, unten ein offener Hangar. Raptor: 3.191 m, 114 kleine und acht schwere Sockel. Zwischen seinem Ober- und Unterkiefer klafft an jeder Seite das Maul,
darin liegen fünf beleuchtete Hangars, in die die Schiffe hineinfliegen.
**Warum:** Wünsche des Nutzers: „Bevor wir die L und XL docks machen, lass uns die waran, klapperschlange und raptor bauen“, „die ist ein Träger … ein Spalt in der Mitte, wie ein Maul“, „Die Aufbauten mit den Fenstern gefallen mir nicht“.
**2D-Bilder berichtigt:** Waran: Die Bugrohre liefen schräg zusammen und die Klingen standen vor den Mündungen. Klapperschlange: Platten links und rechts verschieden, ein Lukenpaar zu viel, schiefe Luken, heller Schleier. Raptor: Das Bild bestand aus vier
Stücken mit drei sichtbaren Nähten, zwei Turmringe waren ohne Turm, dazu heller Schleier. Die Türme sitzen im Spiel jetzt genau auf den gemalten Ringen.
**Weg:** Eigener Baukasten `gross.py`. Türme stehen in Reihen, die nach hinten ansteigen, so schießt jeder über die vorderen hinweg (`schussbahn.py`: kein Rohr versperrt). Der Raptor besteht aus drei Dateien mit je eigenen Bildern in voller Größe.
Sockel, Mündungen und Triebwerke liest `werkzeug/sockel.py` direkt aus den Modellen, damit Seite und Modell nicht auseinanderlaufen. Alle GLB-Dateien der Seite sind rund ein Viertel kleiner, ohne dass man es sieht (`werkzeug/schlank.mjs`).
**Eigene Ideen:** Kommandotürme wie erhobene Schlangenköpfe, die Brücke schaut durch einen schmalen Schlitz. Fangzähne und Rasselringe an der Klapperschlange. Zähne, Leitlichter und abgestellte Schiffe im Maul des Raptors, am Bug ein leuchtendes Auge,
auf seinem Landeplatz setzt die Dragon auf. In den Hangars brennt echtes Licht, und die Ansicht „Hangar“ zeigt die Halle so, wie ein anfliegendes Schiff sie sieht. Seine 114 Türme feuern als Welle vom Bug zum Heck. Raketen aus dem Silo steigen erst auf und drehen dann auf das Ziel ein. Das Bild „Die Flotte“ zeigt alle elf Schiffe im echten Größenverhältnis.
**Verworfen:** Stufentürme mit Fensterreihen (gefielen dem Nutzer nicht, Regel steht jetzt in der Anleitung). Hohe Turmblöcke auf einer Ebene (vordere Türme standen den hinteren im Weg).
**Nebenbei behoben:** In der „Stillen Fahrt“ brach das Spiel ab, wenn alle eigenen Schiffe verloren waren und man noch einmal auf die Karte tippte. Der Fehler war alt; aufgefallen ist er, weil die neuen Turmplätze den Verlauf im Test geändert haben.
**Geprüft:** Typprüfung, Bau, alle 26 Testdateien, die diese Schiffe berühren, Schussbahn und lose Teile an allen Modellen, Drehseite mit allen drei Schiffen. Keine Browserprüfung des Spiels, weil sich dort nur drei Bilder und Turmplätze geändert haben.
**Offen:** Tempo des Raptors auf dem Telefon des Nutzers. Danach die Docks für L- und XL-Schiffe.
**Gelernt:** Erkenntnis 0bl.

## 2027-01-01 – 3D-Hangar: große Plattform für Dragon und Cobra, mit Türmen
**Was:** Dragon und Cobra stehen jetzt auch als 3D-Modell im Hangar. Ihr Platz ist eine runde Plattform mit drei Krallen mitten im großen Dock, durch einen Gitterarm mit der Wand verbunden. In dieser Wand leuchten die Tore der
Jägerbuchten. Blättert man vom Jäger zur Dragon, sinkt der Jäger ab, die Kamera fliegt durch das Tor der Bucht hinaus und kommt in einem Bogen vor der Plattform an, während die Dragon heraufkommt. Zurück geht es umgekehrt.
**Türme:** Auf den Sockeln sitzen die Türme, die im Menü gewählt sind. Öffnet man „Türme“, schaut die Kamera nah auf den Platz, und die Türme machen eine kurze Funktionsprobe. Wählt man eine andere Art, versinkt der alte Turm im
Sockel und der neue kommt herauf. Dafür sind zwei Turmarten neu gebaut: Hetzer und Strahl. Damit gibt es alle acht M-Türme als Modell.
**Warum:** Wunsch des Nutzers: „Ja, fang mit der Plattform für Dragon und Cobra an“.
**Umsehen:** Mit dem Auge kreist die Kamera um die ganze Plattform, auch unter den Ring. Rührt man nichts an, zieht sie langsam selbst ihre Runde.
**Weg:** Plattform in Blender gebaut (`plattform.py`), in echten Metern, für das Spiel durch 4,7 geteilt. Aussicht rundherum in drei scharfen Bildern von je 120 Grad plus einem kleinen vollen Rund, Licht wieder eingerechnet. Im Spiel gibt es jetzt
„Orte“ (`ort.ts`) mit gemeinsamer Technik: `bucht.ts` und `plattform.ts`. Die Grafikkarte hält immer nur einen Ort; beim Flug wird der alte freigegeben. Die Türme stehen in `tuerme.ts`.
**Eigene Ideen:** Der Flug zwischen den Orten; der erste Flug läuft ohne Bedienung im Bild (Antippen holt sie zurück). Auf einem Vorsprung der Plattform steht eine Mamba, die ab und zu startet, zur Ausfahrt fliegt und zurückkommt –
daran sieht man, wie groß ein M-Schiff ist. Lastwagen auf dem Gitterarm, Funktionsprobe der Türme, Kamera am gerade getauschten Turm.
**Verworfen:** Vierte Kralle (stand vor der Kamera). Schiff 14 m über dem Boden (wirkte wackelig, jetzt 12 m und kräftigere Klauen). Gerade Flugbahnen für den Verkehr im Dock (flogen durch das Schiff).
**Fehler unterwegs:** Der neue Ort wurde schon gezeichnet, bevor sein Spiegelungsbild fertig war, das gab Fehler auf der Grafikkarte; bis dahin steht jetzt nur Dunst im Bild. Aufgefüllter Himmel über der Plattform zeigte Streifen mit
harter Kante; das Rund ist jetzt bis ganz oben gerechnet. Außenwand und Greifarme waren nach dem Einrechnen fast schwarz: Sie bekommen jetzt einen schwachen Widerschein der Dockstadt,
und die Regel „im Aufzugsschacht wird es dunkel“ gilt nicht mehr für die Greifarme darunter.
**Platz im Artifact:** Alle Bilder der 3D-Halle liegen jetzt im Zusatzspeicher, in voller Qualität. Dadurch ist in der Version wieder viel Platz.
**Geprüft:** Typprüfung und Bau, Tests `loadouts` und `bild-auftraege`, Browserprüfungen `hangar` (Maßstab aller Schiffe) und `hangar3d` in drei Teilen (`TEIL=ansicht`, `TEIL=wechsel` und neu `TEIL=plattform`: Flug zur Dragon, Turm tauschen, zurück in die Jägerbucht).
**Offen:** Tempo der Plattform auf dem Telefon des Nutzers. Danach das Dock für L- und XL-Schiffe.
**Gelernt:** Erkenntnisse 0bj und 0bk.

## 2027-01-01 – 3D-Hangar: alle sechs Split-Jäger, Schiffsaufzug, großer Zoom
**Was:** Jaguar, Mamba, Asp, Balaur, Chimera und Wolf stehen jetzt alle in der 3D-Halle. Blättert man weiter, fährt die Drehscheibe mit dem Schiff in einen beleuchteten Schacht hinab und kommt mit dem nächsten wieder
herauf. Der Zoom reicht von gut drei Metern vor dem Rumpf bis zur ganzen Halle. Zweimal tippen holt eine Stelle heran, noch einmal tippen führt zurück. Beim Zoomen verschwindet die Bedienung, das Auge („Zurück“) holt sie wieder.
**Warum:** Wunsch des Nutzers: „Ja, stell die übrigen Split-Jäger auf die Drehscheibe. Zoomstufe noch größer in beide Richtungen ausbauen“. Dazu zwei Fehler vom Telefon: leuchtende Kreise auf dem Boden, Löcher in der Felswand.
**Weg:** Jedes Schiff hat eine eigene Drehscheibe: Die Klauen greifen an seiner Unterseite, Licht und Schatten darauf sind dafür gerechnet. Die Halle wird nur einmal geladen, beim Wechsel nur das Schiff (rund 8 MB). Beim Heranholen
bleibt die Stelle unter den Fingern stehen und dreht sich mit dem Schiff mit. Ein grobes Raster des Rumpfs hält die Kamera immer davor. Reicht beim Hinauszoomen der Platz bis zur Wand nicht, wird der Bildwinkel weiter. Aus der Nähe kommt
eine feine Oberfläche dazu (Plattenfugen, Kratzer, Abrieb), weil die Bemalung allein dort unscharf wäre. Aufgeteilt in `kamera.ts`, `schiff.ts`, `huelle.ts` und `szene.ts`.
**Fehler behoben:** Kreise: der untere Rand der Lichtkegel, siehe 0bg. Löcher: weggelassene Felsstücke, siehe 0bh; die Halle ist neu gerechnet. Selbst gefunden: Wer weiterblätterte, während die Scheibe schon herauffuhr, sah weiter das
vorige Schiff; jetzt kehrt sie um, siehe 0bi.
**Platz im Artifact:** Porträts und Szenenbilder (`crew`, `story`, 87 Dateien, 34 MB) liegen jetzt im Zusatzspeicher.
**Eigene Ideen:** Schiffsaufzug, zweimal tippen, Bedienung beim Zoomen ausblenden, feine Oberfläche aus der Nähe.
**Gemessen vom Nutzer:** 60 Bilder je Sekunde bei 1047 × 1930 Bildpunkten, also voller Auflösung.
**Geprüft:** Typprüfung und Bau, Tests `loadouts` und `bild-auftraege`, Browserprüfungen `hangar` (gemaltes Hallenbild ohne 3D-Technik) und `hangar3d` (jetzt auch Zoom in beide Richtungen, Schiffswechsel, Weiterblättern beim Herauffahren; mit `TEIL=ansicht` und `TEIL=wechsel` in zwei Hälften).
**Gelernt:** Erkenntnisse 0bg, 0bh und 0bi.

## 2027-01-01 – Probe: Hangar als echte 3D-Halle (Mamba)
**Was:** Öffnet man den Hangar mit der Mamba, steht sie als 3D-Modell in einer Felsenhalle der Split auf einer Drehscheibe. Beim ersten Öffnen blickt die Kamera kurz
durch das Tor in das große Dock und schwenkt dann auf das Schiff. Ziehen dreht das Schiff, zwei Finger holen es näher. Tippt man auf eine Plakette (z. B. Kanonen), fährt die
Kamera zu diesem Bauteil; die Linien der Plaketten folgen dem gedrehten Schiff. Das Auge oben rechts blendet die Bedienung aus. Alle anderen Schiffe behalten vorerst ihr gemaltes Hallenbild.
**Warum:** Wunsch des Nutzers: „Die 2D-Bilder gefallen mir eigentlich überhaupt nicht … richtig cooler Hangar … für S, M, L und XL wahrscheinlich verschiedene Hangars, oder wir überlegen, wie wir das in einem integrieren können.“
**Größen:** Ein Ort in vier Stufen. S-Schiffe stehen in einer Jägerbucht (78 × 110 m). Diese Bucht ist eines der kleinen leuchtenden Tore in der Wand eines 55-mal größeren Docks. Dort stehen
M-Schiffe auf Plattformen vor der Wand, L-Schiffe hängen an Krallenarmen, der Raptor (3.191 m) liegt in der Mitte. Das Dock ist als Modell fertig und dient zurzeit als Ausblick aus dem Tor.
**Weg:** Halle und Dock in Blender per Python (`scripts/modelle/hangar`, Anleitung in `LIESMICH.md`). Licht eingerechnet in drei Karten (4096, 3072, 2048 Punkte), Ausblick 5120 Punkte breit. Im Spiel
`src/hangar3d/` mit three.js: Spiegelungen aus einem Rundumbild der Halle, echte Bodenspiegelung, Schatten nur vom Schiff, Lichtkegel, Staub, Dampf, Schweißfunken, fahrender Kran, Lüfter,
Verkehr im Dock, Überstrahlen und Filmkurve. Verbindung zum Fenster in `src/ui/hangar3d.ts`; three.js wird erst beim Öffnen geladen. Die Karte hinter der Halle wird solange nicht gezeichnet.
Läuft es unter 50 Bildern je Sekunde, sinkt schrittweise nur die Auflösung; hilft das nicht, geht sie wieder hoch. Ohne WebGL 2 oder bei einem Ladefehler erscheint das alte Hallenbild.
**Verworfen:** Alles in Echtzeit beleuchten (flach und teuer); gepackte 3D-Formate mit WebAssembly (im Artifact gesperrt) – stattdessen eigenes, mit gzip gepacktes Format (Halle 1,0 MB).
**Fehler unterwegs:** Platten mit der Innenseite nach außen wurden beim Einrechnen schwarz (jetzt geprüft); Kamera im Lichtkegel machte das ganze Bild milchig (Kegel blenden nah aus); `LD_LIBRARY_PATH` für das
Entrauschen verhindert den Start von Blender (nur beim Entrauschen setzen). Das Artifact nimmt `.bin` nicht an, das Packskript legt diese Dateien dort als `.wasm` ab.
**Geprüft:** Typprüfung und Bau, 159 Tests (Ausrüstung, Minispiele, Großkampfschiffe, Zusagen), Browserprüfungen `hangar` (Maßstab aller Schiffe) und neu `hangar3d` (laden, Kamerafahrt, Linien, drehen,
Bauteil, Umsehen, Schiffswechsel). Der Testbrowser zeichnet auf dem Prozessor, das Tempo sagt dort nichts aus.
**Offen:** Tempo auf dem Telefon des Nutzers. Danach die übrigen S-Schiffe auf die Drehscheibe, dann Plattform (M) und Dock (L, XL).
**Gelernt:** Erkenntnisse 0be und 0bf.

## 2027-01-01 – Sicherung geprüft: Was liegt auf GitHub?

**Was:** Frage des Nutzers vor dem nächsten Umbau. Der Code, alle Bilder, Klänge, Trailer, 3D-Modelle und die 60 ausgelagerten Dateien des Artifacts liegen auf GitHub.
Nur im Arbeitsbereich lagen noch: die 13 Ausgangsbilder der 3D-Modelle, 17 Dateien der 3D-Seite (Vorschaubilder, `drei.js`) und drei Hilfsskripte. Sie liegen jetzt in
`grafik-vorrat/modelle/ausgang/`, `scripts/modelle/schau/` und `scripts/modelle/werkzeug/`.

**Geprüft:** `packen.sh` baut die 3D-Seite allein aus dem Projekt, alle 36 Dateien sind gleich wie online. Aus einem gesicherten Ausgangsbild entsteht dieselbe Bemalung.

**Nicht auf GitHub, mit Absicht:** Zwischenstände der Filme und der Musik (aus den Skripten neu berechenbar) und die ersten, größer gerechneten Trailer-Dateien. Eine davon hat
118 MB, GitHub nimmt je Datei höchstens 100 MB. Spielstände liegen nur auf dem Gerät des Nutzers.

**Grenzen von GitHub:** 100 MB je Datei, 2 GB je Übertragung, 10 GB für das ganze Projekt. Belegt sind rund 1,3 GB, weil auch jede ältere Fassung erhalten bleibt.

## 2027-01-01 – 2D-Bilder von Balaur, Dragon und Cobra an die 3D-Modelle angepasst

**Was:** Die Schiffsbilder im Spiel zeigen jetzt dieselben Änderungen wie die 3D-Modelle.

- **Balaur:** Die vorderen Flügelspitzen biegen sich nach außen, die äußeren Kanonen haben freie Bahn. In der Lücke sitzt eine Panzerplatte.
- **Dragon:** Das hintere Kanonenpaar sitzt weiter außen an Streben. Die Turmsockel sind kleiner.
- **Cobra:** Der Landeplatz ist rund ein Sechstel breiter und länger. Alle vier Sockel sind kleiner, die hinteren sitzen weiter außen auf eigenen Platten.
- **Wolf:** unverändert. Von oben waren seine Flügelraketen schon richtig, falsch waren sie nur am 3D-Modell.
- **Neutron-Turm:** Auch das gedeckte Turmbild zeigt jetzt ein rundes Rohrbündel. Am 3D-Turm stimmt die Bemalung der rechten Rohre.

**Im Spiel nachgezogen:** Türme von Dragon und Cobra sind 20 % kleiner, Türme und Schüsse sitzen an den neuen Stellen, im Wellenkampf und im „Schweren Gefecht“.

**Weg:** `scripts/modelle/schiffe_bild.py` baut die vorhandene Malerei um, es kommt nichts Gerendertes hinein. Verworfen: den Landeplatz an wenigen Stellen stark strecken (die Warnstreifen verwischten); jetzt wird ein ruhiger Streifen hin und her wiederholt. Verworfen: nur das Rohr der Dragon versetzen (es hing neben einer leeren Kralle); jetzt wandert die ganze Halterung mit und läuft nach hinten aus.

**Gelernt:** Erkenntnis 0bd.

## 2027-01-01 – 3D-Schiffe: freie Schussbahnen, kleinere Türme, größerer Landeplatz
**Was:** Balaur, Dragon, Cobra und Wolf sind nach den Hinweisen des Nutzers überarbeitet und neu gerechnet.
- Balaur: Der vordere Flügel biegt sich nach außen und gibt die äußeren Kanonen frei. Eine Innenwange mit eigener Platte füllt die Lücke.
- Dragon: Die drei Kanonen je Seite stehen weiter auseinander, wie Stufen nach außen. Die halben Ringe an der Unterseite sind weg.
- Türme: auf der Dragon 30 % kleiner, auf der Cobra 29 %. Die hinteren Sockel der Cobra stehen weiter außen und schießen an den vorderen vorbei.
- Cobra: Landeplatz 31 × 22 m statt 24 × 17 m. Der Jaguar (25,9 × 16,1 m) hat jetzt rundum fast 3 m Platz. Das Deck hat eine eigene Zeichnung statt des gestreckten Bilds.
- Wolf: keine halben Raketen mehr über und unter den echten. Dafür sitzen die drei Flügelraketen in einem sichtbaren Startkasten.
- Drehseite: Knopf „Kanonen feuern“ für alle acht Schiffe.
- Neutron-Turm: jetzt eine echte Gatling. Sechs Rohre sitzen im Kreis um eine Mittelwelle, laufen vor dem Feuern an und drehen sich danach aus. Vorher lagen sie in zwei Reihen übereinander.

**Warum:** Der Nutzer hat auf zwei Bildschirmfotos gezeigt, dass Flügel und Aufbauten vor den Kanonen liegen, und Türme, Landeplatz, Dragon-Unterseite und Wolf-Raketen bemängelt.

**Weg**
- `schussbahn.py` ist neu und misst statt zu schätzen: Beim Balaur war die äußere Kanone zu 97 % verdeckt, bei der Dragon die hintere zu 45 %. Die Bugkanonen der Cobra waren frei. Jetzt sind alle acht Schiffe frei.
- Ursache der Ringe: Dunkle Flächen nach unten bekamen das Bild der Oberseite. Ursache der halben Raketen: Die Plattenerkennung hatte gemalte Raketen für Panzerplatten gehalten.
- Der nach außen gebogene Flügel des Balaur sah erst wie eine dünne Kralle aus, deshalb die Innenwange.
- Das gemalte Deck der Cobra wurde beim Strecken unscharf. Linien, Pfeile und Landefelder sind jetzt echte Teile.

- Beim Neutron-Turm zeigt auch das gemalte Bild zwei Reihen zu drei Rohren. Ich hatte es wörtlich nachgebaut, obwohl die Waffe „Neutronen-Gatling“ heißt. `backen.py` trennt das Rohrbündel jetzt als eigenes Teil ab (Gruppe 3, `LAUFACHSE`).

**Gelernt:** Erkenntnis 0bc.

## 2026-12-31 – Dragon und Cobra als 3D-Modell, sechs Türme zum Aufsetzen
**Was:** Die ersten großen Schiffe sind fertig: Dragon (149 m) und Cobra (148 m). Beide haben leere Turmsockel. Puls, Plasma, Boson, Neutron, Tau und Flak sind eigene Modelle,
die man auf der Drehseite aufsetzt, abnimmt und feuern lässt.
- Dragon: Brücke mit Mannschaft, zwei Sockel, Raketenwerfer, unten ein tiefer Kiel mit zwei Torpedorohren. Von der Seite hängt unten mehr als oben.
- Cobra: Brücke im Kopf, vier Sockel, Landeplatz mit Einweisern, Leitstand und Mast. Oben hoch, unten flach mit Ladeluke und glühenden Kühlrippen.
- Türme bestehen aus drei Teilen: Fuß im Sockel, drehbares Haus, hebbare Rohre. Auf der Seite folgen alle Türme gemeinsam einem unsichtbaren Ziel.
- Größenvergleich: Neben der Dragon fliegt auf Wunsch eine Mamba, über dem Deck der Cobra setzt ein Jaguar zur Landung an.

**Warum:** Wunsch des Nutzers: „mach mit Dragon und Cobra weiter. Achte weiterhin auf Größenverhältnisse“, „Inkl Türme! Bzw. Modell mit Turmsockeln, und Türmen die wir dann auch hinzufügen können“.

**Weg**
- Größe entsteht aus Kleinem: Figuren, Geländer, Leitern und Fensterreihen im Maßstab der Schiffe (1 Bildpunkt = 17 cm statt 3,3 cm) und feinere Bleche (`haut.FEIN`).
- Die Brücke war erst ein schwarzes Loch. Lichtleisten, heller Boden und Bildschirme machen sie von außen lesbar.
- Turmbilder haben bis zu 140 kleine Platten. Von Hand wäre das zu langsam gewesen: `Relief` nimmt grobe Blöcke und legt die erkannten Platten selbst in der richtigen Höhe darauf.
- Der Jaguar ist mit 25,8 m etwas länger als das Deck (24 m). Er schwebt deshalb im Anflug, statt auf dem Deck zu stehen.
- Im großen Verbandsbild fielen zwei Leuchten auf, die neben den Finnen der Dragon schwebten. Daraus ist `schwebt.py` entstanden: Es findet jedes Teil ohne Verbindung zum Schiff
  (Dragon 18, Cobra 37 Gruppen) und setzt es an die nächste Fläche. Das läuft jetzt bei jedem Bau mit. Auch Jaguar, Balaur und Wolf sind damit neu gerechnet, dort standen Leuchten und Streben bis 20 cm ab.
- Der Prüfer war erst zu gutmütig: Eine Leuchte berührte den Flügel nur mit einer Ecke und hing sonst über einer Lücke. Er misst jetzt auch, ob Leuchten aufliegen. Fünf Stellen waren betroffen
  (Dragon, Cobra, Asp, Balaur). In den fertigen Dateien sind nur die Punkte verschoben, die Bemalung blieb gleich. Das spart je Schiff vier Minuten Rechenzeit.
- Die Rechnung für fünf Schiffe brach ab, als der Rechner im Leerlauf neu startete. Lange Rechnungen einzeln sichern und dabeibleiben.
- Verbandsbild: Der Wolf war der Kamera näher und wirkte doppelt so groß wie der Asp. Alle Jäger stehen jetzt gleich weit weg wie die großen Schiffe.
- Auf dem Telefon rutschte das Schiff beim Auswählen der Türme aus dem Bild. Die Bühne bleibt jetzt oben stehen, die Knöpfe laufen darunter durch.

**Gelernt:** Erkenntnis 0bb.

## 2026-12-31 – Fünf weitere Split-Jäger als 3D-Modell, mit Baukasten
**Was:** Jaguar, Asp, Balaur, Chimera und Wolf gibt es jetzt wie die Mamba als echtes 3D-Modell, alle auf einer Seite zum Drehen.
- Baukasten `scripts/modelle/teile.py`: Rumpf, Kanzel mit Pilot im Maßstab, Kanonen, Düsen, Lüftungsgitter, Leuchten, Raketen, Fahrwerksklappen.
- `platten.py` findet die Panzerplatten im Bild selbst und nummeriert sie. Im Schiffsprogramm stehen nur noch Nummern und Höhen.
- Farben der Seitenflächen kommen aus dem Bild (`vorlage.py … ton`), damit Orange, Rot und Gold auch an den Kanten stimmen.

**Warum:** Der Nutzer will nach und nach alle Schiffe so haben wie die Mamba, möglichst schnell.

**Weg**
- Vorher rund 25 Umrisse je Schiff von Hand abgelesen, jetzt erkennt sie das Programm an den dunklen Fugen. Von Hand bleiben nur Umrisse, die im Bild ineinanderlaufen (Kanonengehäuse, Haubenrand).
- Runde Teile: Das Bild von oben verzerrt an den Seiten. Es läuft jetzt um den Umfang herum, dadurch gehen die orangen Ringe der Kanonen rundum.
- Am Bauch schien die Bemalung der Oberseite durch (beim Wolf die Kanzel und die Raketen). Der Rumpf zeigt unten jetzt Metall, die Bauchplatten holen sich Lack von einer anderen Stelle.
- Flügelplatten schwebten am Rand über dem dunklen Körper. Der Körper ist dort jetzt dicker (`kante=0.7`).
- Balaur und Wolf haben unten einen eigenen Munitions- oder Raketenschacht, sind also von der Seite nicht spiegelgleich (Wunsch des Nutzers).
- Die Mamba-Seite zeigt jetzt alle sechs Schiffe zum Umschalten (gleicher Link). Jede 3D-Datei (9 bis 16 MB) lädt erst beim Antippen, das vorige Schiff gibt seinen Speicher frei.
- Triebwerkslicht nach Anzahl der Düsen und Lackfarbe geregelt: Vier Lichter auf rotem Lack haben die Chimera von hinten überstrahlt.
- Staffelbild (`staffel.py`): erst mit naher Kamera, da wirkte die Mamba viel zu groß. Jetzt weit weg mit langer Brennweite, so stimmen die Größen.

**Gelernt:** Erkenntnis 0ba.

## 2026-12-31 – Mamba: Kanonen gerade und fest gehaltert, Cockpit im Maßstab, schwarzes Bild behoben
**Was:** Rückmeldung des Nutzers zur 3D-Probe umgesetzt, im 3D-Modell **und** im 2D-Bild des Spiels.
- Die Bugkanonen zeigen genau nach vorn. Im 2D-Bild sind sie um 13,2 Grad gedreht (`scripts/modelle/mamba_bild.py`), der vorher verdeckte Teil des Schafts ist gespiegelt ergänzt.
- „Sieht instabil angeklebt aus“: Die Kanonen stecken jetzt hinten in einem gepanzerten Gehäuse, das breit in den Arm übergeht, mit zwei Schellen. Auch die Halter der Flügelspitzen sind kräftiger.
- Cockpit mit Glashaube, Sitz, Pilot und Anzeigen. Maßstab aus der Schiffslänge (32 m, 1 Bildpunkt = 3,3 cm).
- Bugplatte: `schuppe()` hat die Neigung der linken Hälfte ungespiegelt auf die rechte übertragen, deshalb stand sie dort ab. Der Rumpf unter der Nase ist außerdem schmaler, er schaute durch die Platte.
- Drehseite: Bei eingeschalteten Triebwerken war auf dem Telefon alles schwarz.
- Schüsse der Mamba starten im Kampf jetzt an den Mündungen (`gunPos`, `gunFwd` in `loadout.ts`), vorher daneben und dahinter. Ausgleich gemessen (12 Starts): 21 statt 20 und 15 statt 15 Abschüsse je Minute.

**Weg**
- Schwarzes Bild: Im Strahl stand `pow(1 - t, 2.2)`. Mit Kantenglättung liegt `t` am Rand knapp über 1, das ergibt eine ungültige Zahl, und das Leuchten verteilt sie über das ganze Bild.
  Im Testbrowser trat das nicht auf. Mit einer künstlich eingesetzten ungültigen Zahl wurde das Bild auch dort schwarz, mit der neuen Sicherung vor dem Leuchten nicht mehr.
- Neue Teile kommen aus dem 3D-Modell ins 2D-Bild: `aufsicht.py` rendert deckungsgleich von oben.
- Regeln für größere Schiffe (eigene Unterseite, oben und unten verschieden hohe Aufbauten, Brücke im Maßstab) stehen in `scripts/modelle/LIESMICH.md`.

**Gelernt:** Erkenntnisse 0ay und 0az.

## 2026-12-31 – Probe: Mamba als echtes 3D-Modell
**Was:** Aus unserem Bild der Mamba (Draufsicht) ist ein 3D-Modell geworden, das man von allen Seiten ansehen kann. Dazu vier Bilder, eine kurze Kamerafahrt und eine Seite, auf der man
das Schiff mit dem Finger dreht. Am Spiel selbst hat sich nichts geändert.

**Warum:** Frage des Nutzers, ob aus den 2D-Schiffen 3D-Modelle werden können: für mehr Tiefe, für Videos und als Vorlage für neue Bilder mit anderen Blickwinkeln.

**Weg**
- Blender läuft als Python-Paket (`bpy`) ohne Fenster in der Cloud. Das Modell steht als Programm in `scripts/modelle/` (Anleitung dort in `LIESMICH.md`).
- **Umrisse vom Bild, Höhen erfunden:** Rund 25 Platten der linken Hälfte sind am Bild abgelesen und gespiegelt. Rumpfquerschnitte, Unterseite, Düsen und die Höhe der Flügelklingen sind ergänzt.
- **Bemalung aus dem Bild:** Flächen, die nach oben oder unten zeigen, bekommen unser Bild. Steile Flächen und Kanten bekommen berechneten Lack und blankes Metall. Auf dem dunklen Gerüst
  werden aufgemalte Platten ausgeblendet, sonst sieht man sie unter den echten Platten doppelt.
- Verworfen: große Klingen aus lauter Dreiecken (sah aus wie Fachwerk), hartes blaues Gegenlicht (machte halbe Flügel weiß), die Farbumsetzung „AgX“ (Leuchten wurde lachsrosa;
  „Khronos PBR Neutral“ behält das Orange).
- **Film schneller gerechnet:** Mit der berechneten Oberfläche brauchte ein Bild 13 Sekunden, mit der fertigen 3D-Datei (Bemalung schon eingerechnet) und einmal gespeichertem Himmel rund 6.
  204 Bilder dauerten so gut 20 Minuten statt etwa 45.
- `grafik-vorrat/modelle/mamba.glb`: fertige 3D-Datei (18.800 Flächen, Bilder mit 4096 Punkten, 10 MB), lässt sich auch in three.js laden.
- Eigene Ideen: Seite zum Drehen; Vorlage `mamba-3d.png` für das offene Werftbild, damit ChatGPT Form und Blickwinkel nicht raten muss.

**Offen:** Entscheidung des Nutzers, ob weitere Schiffe folgen. Bei ganz nahen Aufnahmen sieht man die Grenze der 1024er-Vorlage.
**Gelernt:** Erkenntnis 0ax.

## 2026-12-31 – 66 Bilder von ChatGPT eingebaut
**Was:** Fast alle Personen im Spiel haben jetzt ein Gesicht: Vesh, Nim, Dren, Tevka, Dravo und Ollo, 29 Leute auf den Stationen, die Besatzung im Schweren Gefecht und in der
Stillen Fahrt, 14 Kommandanten und weitere Sprecher der Hegemonie. Sae hat drei neue Gesichtsausdrücke. In der Werft gibt es Szenenbilder für Tuatara, Tuatara-Miner und Jaguar.

**Warum:** Der Nutzer lässt ChatGPT die Aufträge aus `OFFENE-BILDER.md` malen und wollte die fertigen Bilder im Spiel sehen.

**Weg**
- `node scripts/bild-auftraege.mjs --einbau`: WebP in voller Auflösung ins Spiel, Originale nach `grafik-vorrat/`, das erste Bild jeder Hauptfigur wird ihre Vorlage.
- **Ausschnitt:** Hauptfiguren sind hoch gemalt (bis zur Hüfte), alle anderen quadratisch. Der bisherige Ausschnitt passte nur für hohe Bilder und hätte die anderen Gesichter
  abgeschnitten. Welche hoch sind, steht in `HOCH` (`src/render/portraits.ts`); ein Test vergleicht das mit den Bilddateien.
- **Größer zeigen:** Gesicht im Funk 90 statt 60 Punkte, im Stationsblatt 92 statt 54, eckig statt rund, damit man von den Bildern etwas hat.
- **Sae:** zufrieden, besorgt oder wütend, passend zum Satz, in der Szene nach dem Angriff, im Feldzug der Stillen Fahrt und im spielbaren Anfang. Dort steht die Stimmung hinter dem Namen (`sae:besorgt`).
- Schiffsszenen liegen im Zusatzspeicher des Artifacts, Porträts in der Version selbst, weil sie auch auf Zeichenflächen kommen.

**Geprüft:** betroffene Tests, Browser: Führung, spielbarer Anfang, Szenen; Gesichter in Funk, Stationsblatt und Anfang angesehen.
**Offen:** 51 Bildaufträge. `bild-auftraege/eingang/varianten/nim-krieger.png` ist eine zweite Fassung von Nim und nicht eingebaut.

## 2026-12-30 – Sieben neue Fabriken, Rohstoffe je Sektor gebündelt, Handelsketten über mehrere Sektoren
**Was:** Jeder Sektor hat jetzt nur noch ein bis drei Rohstoffe und Fabriken, die dazu passen. Sieben neue Stationen stellen die 21 Waren her, die bisher niemand
gemacht hat. Auf der Sektorenkarte stehen unter jedem Namen kleine Zeichen für die Rohstoffe; die Sektorinfo zeigt unter „Wirtschaft“, was dort hergestellt wird
und was aus welchem anderen Sektor kommen muss; die Seite eines Rohstoffs nennt alle Sektoren, in denen es ihn gibt.

**Warum:** Wunsch des Nutzers: Fabriken für die fehlenden Waren, stärkere Bündelung der Rohstoffe, Ketten über mehrere Sektoren. Vorher hatte fast jeder Sektor fast
alles, und ein Teil der Waren war nur Anfangsbestand ohne Hersteller.

**Neue Karte der Rohstoffe** (`FELDER_NEU` in `src/data/sectors.ts`, dazu `schwerpunkt` je Sektor)

| Sektor | Rohstoffe | Bekannt für |
|---|---|---|
| Familie Zhin | Erz, Silizium, etwas Methan (für das Graphen-Kapitel) | Erz, Silizium und Rümpfe |
| Familie Tkr | Erz (zwei große Felder), Nividium | Erz und Legierungen |
| Tharka's Cascade | Helium (zwei Felder), Wasserstoff | Helium und Elektronik |
| Tharka's Ravine | Silizium, Nividium | Silizium und Nividium |
| Rhy's Defiance | Wasserstoff | Wasserstoff und Landwirtschaft |
| Heart of Acrimony | Eis, Methan | Eis, Methan und Nahrung |
| Zyarth's Dominion | ein fast leeres Erzfeld | Schiffstechnik und Luxus |

**Neue Fabriken** (je mit eigener Person und zwei Gesprächen in `personen.ts`): Tkr-Legierungswerk (Teladianium, Mikrogitter, Schrottmetall), Kaskaden-Labor
(Stimulanzien, computronisches Substrat), Schlucht-Halbleiterwerk (Siliziumscheiben, Mikrochips, Smartchips), Schluchthof (Sumpfpflanzen, Raumkraut, Majastaub),
Rhy-Brennerei (Raumsprit, Nostropöl, Sonnenaufgangsblumen), Acrimony-Algenwerk (BoFu, BoGas, Plankton, Proteinpaste, terranische Feldrationen), Thron-Garten (Sojabohnen,
Maja-Schnecken, Sojahülsen). Die Chemie in Acrimony macht zusätzlich Siliziumkarbid, die Raffinerie in Rhy kauft ihr Metall jetzt in Zhin und Tkr.

**Weg und Fehler**
- Neues Messwerkzeug `scripts/bilanz.mjs`: je Fabrik Auslastung und Mangel, je Ware Leistung, Herstellung, Verbrauch und Füllung der Handelsposten.
- Erste Fassung: Siliziumwerk und Wasser standen fast still, weil jeder Handelsposten nur einen Miner für alle Rohstoffe schickte → je Feld ein eigener Miner.
- Vorprodukte blieben beim Durchreichen hängen (Rhy-Lager voll mit Antimateriezellen, Elektronikwerk in der Kaskade wartete 61 % der Zeit darauf) → Handelsposten
  rechnen beim Lager 40 % des Umschlags der Nachbarsektoren mit (`DURCHREISE`), je Fabrik holen bis zu drei Frachter, 14 bis 36 statt 9 bis 26 freie Händler.
- Wasser blieb Engpass (Thron-Garten 83 % der Zeit ohne) → vierte Wasserhalle, und Rohstoffe dürfen mehrere Frachter einer Fabrik gleichzeitig holen.
- **Schrott-Kreislauf:** Rohschrott hat kein Feld. Er entsteht aus Verschnitt der Werften (5 % der Hüllenteile je Schiff) und aus zerstörten Schiffen (25 Stück) und
  fliegt zum Legierungswerk.
- Verworfen: neue Felder auch in Sektoren umzustellen, in denen der Spieler schon arbeitet – das hätte laufende Bergbauketten zerrissen.

**Laufende Spielstände:** Beim ersten Rechenschritt (`FASSUNG 3`) bekommen sie die neuen Fabriken. Sektoren mit eigener Station, eigenem Miner, Schürfrecht oder
ausgebautem Feld behalten ihre alten Felder (`state.alteFelder`), alle anderen werden umgestellt, mit Nachricht im Logbuch. Das klassische Spiel ohne Startwahl bleibt.

**Messwerte** (vorher → nachher)

| | vorher | nachher |
|---|---|---|
| Hallen der Fabriken, mittlere Auslastung | 74, 45 % | 109, 52 % |
| Waren ohne Hersteller | 21 | 0 |
| Versorgung der Bewohner (schlechtester Sektor) | 70 % | 100 % |
| Boa, Credits je Stunde (Spanne) | 125.600 (108.500–146.300) | 142.200 (113.200–156.200) |
| Tuatara | 77.900 (69.500–83.600) | 76.100 (64.100–81.800) |
| Buffalo | 183.700 (154.800–204.500) | 215.500 (185.200–232.600) |
| Spielanfang, ein Tuatara | 96.800 (83.900–105.700) | 88.300 (70.200–102.700) |
| Ein Alligator-Miner, Silizium | 374.000 | 370.700 |

**Neue Dateien:** `src/ui/schwerpunkt.ts`, `scripts/bilanz.mjs`, `tests/bilanz.worker.test.ts`, `tests/schwerpunkte.test.ts`; sieben Bildaufträge in `bild-auftraege/liste.mjs`.
**Geprüft:** Volltest in drei Teilen (drei überholte Erwartungen angepasst: 20 statt 13 Fabriken, je Feld ein Miner; der Späher-Test hatte mit 40 Versuchen Würfelpech, jetzt 80 Versuche, Fundchance
nachgemessen und unverändert), Browser: Führung, Wirtschaft, Flugplan hochkant. Drei Spielstände aus der alten Fassung (8 Stunden gespielt) geladen und 8 Stunden weiterlaufen lassen: keine
ungültigen Werte, kein Miner ohne Feld, alle sieben neuen Fabriken arbeiten.
**Offen:** Computronisches Substrat und terranische Feldrationen werden kaum gekauft (3 % Auslastung), sie laufen nur, wenn das Lager leer wird. Porträts der sieben neuen Figuren fehlen noch.
**Gelernt:** Erkenntnis 0aw.

## 2026-12-30 – M-Frachter lohnt sich, Schiffswerte und Flug wie in X4, größere Wirtschaft

**Was:** Frachter laden nur noch so viel, wie sich lohnt, und rechnen mit, was andere schon zum selben Abnehmer bringen. Laderaum, Hülle und Tempo der Frachter und Miner
stehen auf dem Stand von X4 9.00. Ein Flug läuft jetzt ab wie in X4: ablegen und ausrichten, Reiseantrieb lädt, beschleunigen, Reiseflug, bremsen, andocken. Die Wirtschaft ist größer:
mehr Verbrauch, schnellere Werften, mehr Händler, vier neue Waren in bestehenden Fabriken, Fabriken bauen eher aus.

**Warum:** Der Nutzer wollte wissen, warum der M-Frachter so wenig verdient, und vermutete, 1.522 m/s sei die Boost-Geschwindigkeit. Später: „Wahrscheinlich ist unsere Wirtschaft noch zu
schwach, Angebot und Nachfrage sind zu gering, die Produktionsketten klein, kann das sein?“ Beides war im Kern richtig beobachtet. Der Wert kam zwar aus dem Feld für den Reiseflug eines alten Datenstands
(der Boost der Boa ist mit 1.475 m/s fast gleich groß), aber der ganze Ablauf davor und danach fehlte. Und die Wirtschaft war wirklich zu klein.

**Vergleich mit X4 9.00** (Daten: `crissian/x4`, Stichproben mit bloxodes.com verglichen; vorher → jetzt):

| Schiff | Laderaum m³ | Höchsttempo m/s | Boost in X4 | Reisetempo m/s | Antrieb lädt / bis volles Tempo |
|---|---|---|---|---|---|
| Tuatara (S) | 1.350 | 314 → 299 | 1.677 | 2.513 → 2.336 | 5 s / 28 s |
| Boa (M) | 7.500 | 304 → 293 | 1.475 | 1.522 → 1.689 | 7 s / 34 s |
| Buffalo (L) | 16.000 | 215 → 197 | 994 | 2.585 → 3.309 | 15 s / 73 s |
| Tuatara Mineral (S) | 1.720 | 401 → 345 | 1.930 | 3.208 → 2.688 | 5 s / 28 s |
| Alligator Mineral / Gas (M) | 7.000 / 7.600 | 619 / 669 → 500 | 2.520 | 3.093 / 3.347 → 2.886 | 7 s / 34 s |
| Wyvern Mineral / Gas (L) | 20.000 / 22.000 → 35.800 / 37.000 | 417 → 392 | 1.975 | 5.002 → 6.573 | 15 s / 73 s |

Für Ablegen und Bremsen nennt X4 keine Zahl; diese Zeiten sind eigene Werte (`ABLEGEN`, `BREMSEN` in `flug.ts`).

**Drei Ursachen:** Der Laderaum wurde immer so voll wie möglich gemacht, auch wenn die letzten Stück den Preis unter den Einkauf drückten. Während des Flugs füllten andere Schiffe dasselbe Lager. Und
alle Sektoren zusammen verbrauchten nur rund 16 Boa-Ladungen je Stunde, verteilt auf 50 Waren; die Fabriken liefen im Schnitt zu 33 bis 38 %.

**Messung** (`scripts/verdienst.mjs`, alle Sektoren frei, 600.000 Cr, 2 Schiffe, 8 Starts, 6 Stunden nach 5 Stunden Vorlauf; Cr je Stunde und Schiff, in Klammern die Spanne; alter Stand mit demselben Messwerkzeug):

| Schiff | vorher | jetzt |
|---|---|---|
| Tuatara (S) | 66.100 (60.500–70.100) | 77.900 (69.500–83.600) |
| Boa (M) | 53.200 (14.200–72.900) | 125.600 (108.500–146.300) |
| Buffalo (L) | 99.200 (64.700–133.200) | 183.700 (154.800–204.500) |

Der Spielanfang (ein S-Frachter, 30.000 Cr) bleibt gleich: 96.500 (87.100–106.000) → 96.800 (83.900–105.700) Cr. Die Boa fliegt jetzt zu 81 % voll statt zu 61 %. Miner versorgen ihre Hallen weiter zu 100 %; wer Silizium verkauft, verdient durch das
echte Tempo etwas weniger (S 117.000 → 99.000, M 397.000 → 311.000 Cr). Nach 12 Stunden laufen 72 Hallen zu 43 % statt
54 Hallen zu 33 %, die Fabriken stellen also rund drei Viertel mehr her. Nach 36 Stunden sind es 47 %.

**Weg:** Ein schnelleres Tempo für die Boa brachte in der Messung nichts, damit war das Tempo als Ursache ausgeschlossen. `lohnendeMenge` (`menge.ts`) sucht die Menge, ab der ein weiteres Stück nichts mehr
einbringt. Mehr Verbrauch allein hob die Fabriken nur auf 40 bis 45 %, weil den Schmelzen das Erz fehlte: Die Familien holen Rohstoffe jetzt zu 70 % selbst (0,9 brachte nicht mehr). Danach blieben Waren
übrig, die niemand braucht: Weizen und Gewürze gehen jetzt in Nahrungsrationen, Plasmaleiter in Feldspulen, Triebwerksteile in Drohnenteile, Antimateriewandler in den Schiffsbau. Der Verbrauch ist 2,5-mal so hoch, Werften
bauen S- und M-Schiffe fast dreimal so schnell. **Der Volltest fand dabei einen echten Fehler:** Früchte und Fleisch kommen nur von einer Farm, nach einem Tag hungerten Tkr und Cascade (Versorgung 38 %).
Eine Bilanz je Ware (was die Hallen schaffen, was Leute und Fabriken brauchen) zeigte Früchte bei 175 %, Graphen bei 187 %, Mikrochips bei 237 %, Weizen nur bei 36 %. Die Hallen sind jetzt danach verteilt (`HALLEN` in
`npcEconomy.ts`); laufende Spielstände bekommen die fehlenden dazu. Danach lag die Versorgung überall bei 77 % oder mehr, und die Frachter verdienten noch etwas besser. Der alte Datenleser `extract-ships.mjs` führt fremden Code aus und läuft mit dem neuen Datenstand nicht mehr; `x4-schiffswerte.py` liest nur Text.
Kampfschiffe behalten bewusst ihr Tempo, weil daran der Kampfausgleich hängt.

**Zu sehen:** Am Heck wächst beim Laden des Reiseantriebs ein Licht, im Reiseflug zieht das Schiff einen Schweif, je schneller, desto länger. Das Schiffsblatt zeigt „Reiseantrieb lädt, noch 5 s“ mit Balken. Der Flugplan
sagt, warum der Laderaum halb leer bleibt, und schlägt die lohnende Menge vor. Wer selbst eine Menge wählt, bekommt sie auch.

**Offen:** Verbundstoffe und Antimateriewandler stehen noch fast still (Lager voll). 20 Waren haben weiter keinen Hersteller, z. B. Smartchips und Teladianium. Ein M-Miner, der Silizium verkauft, verdient mehr als
doppelt so viel wie ein M-Frachter; das war vorher schon so.

**Gelernt:** Erkenntnisse 0as bis 0av.

## 2026-12-30 – Bergbau wie in X4, Frachter brauchen Zeit zum Laden

**Was:** Ein Miner, der eine eigene Station mit einem Rohstoff versorgt, den sie selbst verarbeitet, bekommt von ihr Abbaudrohnen mit und baut gut fünfmal so
schnell ab. Die Felder haben sechsmal so viel Vorrat und wachsen doppelt so schnell nach. Frachter legen kurz an und laden dann je nach Menge 30 Sekunden bis
2 Minuten, beim Abladen dasselbe. Zu sehen ist das in der Flotte, am Schiff und auf der Karte („Lädt 540 Hüllenteile, noch 0:42 min“, dazu ein Balken).

**Warum:** Der Nutzer: Der Handel gehe zu schnell, der Bergbau zu langsam. Man brauche Dutzende Miner je Fabrik, und viele Schiffe kosten Leistung. Nachfrage:
„Reicht da ein M-Miner nicht aus, um etwa 1 bis 2 Module zu versorgen?“ In X4 stimmt das: Ein Spielertest im Egosoft-Forum kommt auf 7.200 bis 11.200 Erz je
Stunde und M-Miner, eine Metallhalle braucht 5.760.

**Messung** (`node scripts/bergbau.mjs`, neu; Zukauf durch fremde Händler abgeschaltet):

| Miner | versorgt | Auslastung vorher | nachher |
|---|---|---|---|
| 1 M | 1 Halle Metall | 32 % | 100 % |
| 1 M | 2 Hallen Metall | 16 % | 81 % |
| 1 M | 2 Hallen Siliziumscheiben | 16 % | 100 % |
| 2 S | 1 Halle Metall | 24 % | 94 % |
| 1 L | 3 Hallen Metall | 14 % | 100 % |

Ein freier S-Miner, der verkauft, verdient so viel wie vorher (Erz 41.000 → 43.000, Silizium 115.000 → 118.000 Cr je Stunde).

**Weg:** Zuerst das Tempo für alle Miner erhöht (1,65 statt 0,55). Die Fabriken liefen, aber ein freier S-Miner mit Silizium verdiente 318.000 statt 112.000 Cr je
Stunde, ein M-Miner 854.000. Das hätte jeden Handel wertlos gemacht. Verworfen wurde auch, den Handelsposten weniger abnehmen zu lassen: Das hätte die fremden
Fabriken und die Preise mit verschoben. Jetzt gibt es zwei Werte (`ABBAU.tempo` für den Verkauf, `ABBAU.drohnen` für die eigene Station). `drohnenStation()`
prüft, ob die Station den Rohstoff wirklich verarbeitet; fördert der Miner bei vollem Lager für den Verkauf, helfen keine Drohnen.
Die Ladezeit steht an einer Stelle (`ladeZeit`, `amDock` in `data/ships.ts`) und gilt für eigene Frachter, freie Händler, Lieferverkehr, Flugplan-Rechnung,
Verkaufsrechner, Rückladung und Ankunftszeiten. Die Ware wechselt erst am Ende des Ladens den Besitzer.

**Handel** (`scripts/verdienst.mjs`, 8 Starts, 8 Stunden, je Stunde und Schiff, in Klammern die Spanne): S-Frachter 64.700 (54.500–73.000) → 47.200
(15.200–64.900) Cr, L-Frachter 84.600 (56.000–113.100) → 71.900 (37.600–95.100) Cr. Beim M-Frachter ist kein Unterschied zu erkennen: 24.000
(10.500–36.300) → 31.800 (12.200–45.300) Cr.

**Offen:** Unter gleichen Bedingungen (alle Sektoren frei, 600.000 Cr) verdient der S-Frachter 48.900 (27.400–67.000) Cr, der M-Frachter nur 31.800. Das war
schon vorher so und liegt nicht an der Ladezeit. Ein größeres Schiff sollte sich aber lohnen. (Am selben Tag gelöst, siehe Eintrag darüber.)

**Nebenbei behoben:** In der Verdienst-Messung ging Ware verloren, die beim Käufer nicht mehr hineinpasste. Große Frachter sahen dadurch schlechter aus, als sie sind.

**Gelernt:** Erkenntnisse 0aq und 0ar.

## 2026-12-29 – Platz für die Porträts, Reparieren, Sonderaufträge sichtbar
**Was:** Das Artifact hat wieder 61 MiB frei (vorher 5). Beschädigte Schiffe haben einen Knopf „Reparieren“. Zu einer unbekannten Station dürfen auch
Kampfschiffe fliegen, freie Schiffe stehen in der Auswahl oben. Aktive Lieferaufträge nennen das Schiff, das sich kümmert. In der Flotte steht eine eigene
Gruppe „Gerade mit Sonderauftrag“.
**Warum:** Fragen des Nutzers beim Testen, dazu rund 100 neue Porträts in Vorbereitung.
**Weg:**
- *Platz:* 57 Bilder und Filme (56 MiB) liegen im Zusatzspeicher des Artifacts, unverändert. Das Packskript schreibt die Verweise um (`docs/artifact.md`).
  Verworfen: bewegte Titelbilder weglassen (sichtbarer Verlust), Bilder verkleinern (Grundsatz).
- *Reparieren* (`engine/reparatur.ts`): eigene Station (kostenlos, Hüllenteile aus dem Lager) oder Werft (1,5-facher Preis der Hüllenteile, aus ihrem echten
  Bestand). Mamba von 38 % auf 100 %: 34 Hüllenteile, rund 12.000 Cr, 3 Minuten. Vorher konnten Kampfschiffe ohne Heimatstation gar nicht repariert werden.
  Unter 50 % Hülle kommt für solche Schiffe einmal eine Meldung. Hat die Werft keine Teile, steht das dabei; man kann ihr welche liefern.
  Eine bezahlte Reparatur wird immer zu Ende gebracht (sonst wäre das Geld weg); ein neuer Befehl gilt danach.
- *Besuch:* Kampfschiffe und freie Miner fliegen über `anflug` und kehren zu Wache oder Patrouille zurück; Transporter wie bisher über die Befehlsliste.
- *Auskunft* (`engine/einsatz.ts`): `sonder()` sagt, was ein Schiff außer der Reihe tut, `helfer()`, wer einen Auftrag beliefert, auch nebenbei auf fester
  Strecke. Anzeigen dazu in `ui/einsatzTeile.ts`.
- *Nebenbei behoben:* Ein freier Transporter auf dem Weg zu einem Signal stand unter „Wartet auf dich“. Ein neuer Kampfbefehl beendet jetzt einen Umweg
  (vorher flog das Schiff trotzdem weiter zum Signal). Ein Besuch lässt sich abbrechen.
**Alte Spielstände:** laufen unverändert weiter, es kommen nur neue, freiwillige Felder dazu.
**Geprüft:** neue Tests `tests/einsatz.test.ts` und die betroffenen Testdateien, Volltest, Browserprüfungen `einsatz` (neu), `unterwegs` und `pack` (Artifact-Fassung samt ausgelagerter Bilder).
**Gelernt:** Erkenntnisse 0ao und 0ap.

## 2026-12-29 – Alle offenen Bilder in einer Datei, Ordner und Profile je Figur

**Was:** `OFFENE-BILDER.md` im Hauptverzeichnis sammelt alle 111 Bilder, die noch fehlen: Anweisung an die Bild-KI, gemeinsamer Stil,
je Auftrag Dateiname, Vorlage und fertiger Prompt, sieben Stufen nach Wichtigkeit. 15 Figuren haben unter `bild-auftraege/figuren/`
einen Ordner mit Profil und, wo vorhanden, Vorlagenbild. Im Spiel sieht man jetzt schon Sae und Kerra mit Gesicht im Funk und auf dem
Stationsblatt; jedes weitere Porträt erscheint dort von selbst.
**Warum:** Wunsch des Nutzers. ChatGPT ist mit dem Projekt auf GitHub verbunden und soll die Bilder aus der Datei erstellen.
**Weg:** Quelle ist `bild-auftraege/liste.mjs`, das Skript `scripts/bild-auftraege.mjs` schreibt die Datei und stellt den Stand selbst fest
(liegt das Bild schon in `src/assets`?). `--einbau` übernimmt Bilder aus `bild-auftraege/eingang/`; das erste Bild einer Figur wird
zu ihrer Vorlage. Mit drei Probebildern geprüft und zurückgesetzt. Ein Test meldet jede Person im Spiel, die weder Bild noch Auftrag hat.
Prompts aus Chats vor dem 26.12.2026 waren nicht mehr zu finden; die Liste entstand deshalb aus den Lücken im Spiel.
**Dabei behoben:** „Oda Rhy“ gab es zweimal und hätte ein gemeinsames Gesicht bekommen (die Funkerin heißt jetzt Olva Rhy). Dravo sprach
von früheren Haaren, Split haben keine (jetzt Zähne). Der alte Prompt für den Reißzahn ließ das Rohr in die falsche Richtung zeigen.
**Festgelegt:** Bram, Mira Tal, der alte Joss, Pell, Doktor Ven, Marta Quen, Alder, Jun, Ollis, Notar Feld und Mirelle sind Menschen, die
übrigen Stationsleute Split. Vorher stand das nirgends.
**Offen:** Im Artifact sind nur noch 5 MiB frei, das reicht für etwa zehn bis fünfzehn Porträts. Vor dem Einbau größerer Mengen Platz
schaffen (`docs/artifact.md`). Saes neue Stimmungen müssen nach dem Einbau den Sätzen in `src/data/scenes.ts` zugeordnet werden.

## 2026-12-29 – Warenfluss mit echtem Ende, Stationen mit Gesicht, selbst fliegen und Signale

**Anlass:** Wunsch des Nutzers: Man verdient zu schnell Geld, Gewinnspannen über 50 % soll es nur kurz geben, aber ohne künstliche Regeln. Die Waren sollen wirklich irgendwo
hinfließen, so wie in X4 in die Werften und von dort in den Kampf. Dazu: Stationen kennenlernen, eine Beziehung aufbauen, und auf der Sektorkarte mehr selbst tun und entdecken.

**Gemessen, bevor etwas geändert wurde** (`node scripts/verdienst.mjs`, neu: ein gedachter Spieler fliegt immer das beste Geschäft, das der Flugplan zeigt): 184.721 Cr je Stunde und
Schiff am Anfang, 105.704 Cr später mit sechs Schiffen. Jede zweite Fahrt brachte mehr als 50 %. Grund: Fertige Waren verschwanden beim Käufer mit einer festen Menge je Stunde, egal was
im Sektor geschah, und niemand außer dem Spieler flog die Lücken.

**So läuft es jetzt (neue Spiele, auch bestehende Spielstände mit Startart):**
- **Werften bauen echte Schiffe** (`engine/werften.ts`). Auf der Helling liegt ein bestimmtes Schiff mit Nummer („Rumpf 34“). Ohne Hüllenteile, Energie, Antriebe, Schilde und Waffen steht
  der Bau. Ist es fertig, fliegt es in die Streife seines Sektors oder wird freier Händler. Die Thronwerft hat eine zweite, große Helling für Zerstörer.
- **Streifen kämpfen und verlieren Schiffe** (`engine/flotten.ts`). Xenon- und Piratenrotten greifen Stationen an. Ist die Streife stark genug, vertreibt sie die Rotte, sonst wird die Station
  geplündert. Verlorene Schiffe müssen die Werften ersetzen. Das ist der Motor.
- **Leute verbrauchen Waren** (`engine/verbrauch.ts`): Essen, Wasser und Medizin nach Einwohnern, Munition und Ersatzteile bei den Wachen. Fehlt ihnen etwas, arbeiten auch die Fabriken langsamer.
- **Fabriken brauchen zum Ausbau Baumaterial**, statt einfach größer zu werden.
- **Freie Händler** (`engine/haendler.ts`) sehen dieselben Preisunterschiede wie der Spieler und fliegen sie. Eine große Lücke verschwindet, weil jemand liefert. Verdienen sie gut, wird ein
  weiteres Schiff bestellt. Werden sie überfallen, treibt ihre Ladung als Fundstück im All.
- **Handelsposten führen Unterschiedliches** (`data/sortiment.ts`): Zhin Bauteile, Tkr Metall und Bordtechnik, Cascade Gas und Elektronik, Ravine Waffen und haltbares Essen, Hoa Lebensmittel. Vier neue
  Fabriken (`ravine-verbund`, `rhy-farm`, `hoa-farm`, `zyarth-ruestung`), damit jede Ware auch wirklich irgendwo herkommt.
- **Rückladung** (`engine/rueckladung.ts`): Bei „immer wieder“ nimmt das Schiff auf dem Rückweg Fracht mit, wenn sie sich lohnt. Auf dem Schiffsblatt steht, was das bisher gebracht hat.

**Was der Spieler erlebt:**
- **Stationen kennenlernen** (`engine/kontakte.ts`, `data/personen.ts`): Von einer fremden Station sieht man nur, womit sie handelt. Handeln geht trotzdem sofort, der Flugplan schätzt dann den Preis
  („etwa …“). Beim ersten Andocken meldet sich eine Person mit eigener Art zu reden. Danach vier Stufen: noch nie dort, bekannt, Stammkunde (Zahlen immer aktuell), vertraut (bittet um Gefallen, gut bezahlt).
- **Stationsblatt** (`ui/unterwegs.ts`): großes Bild, Person, Beziehung, woran gerade gearbeitet wird und was fehlt. In der Werft liegt das Schiff als blasser Bauplan auf der Helling, und von hinten nach vorn wird
  echtes Blech daraus. Eigene Teile sind markiert, und das fertige Schiff ist später in der Streife zu finden.
- **Selbst fliegen** (`engine/steuern.ts`): Transporter und Jäger lassen sich auf der Sektorkarte mit einem Stick steuern, 1,6-mal so schnell wie der Autopilot. In der Nähe einer Station erscheint „Andocken“.
- **Signale** (`engine/signale.ts`, `data/begegnungen.ts`): zehn Arten von Begegnungen mit Gespräch und Entscheidung, etwa ein Frachter mit Panne, eine Rettungskapsel (oft von einem wirklich verlorenen
  Streifenschiff), treibende Kisten (vom wirklich überfallenen Händler), eine Falle, ein Schmuggler, ein Fahrgast unter Zeitdruck und das Logbuch der „Morgenrot“ in fünf Seiten.
- Alles davon erst, wenn die Führung den Teil `mehr` freigegeben hat, damit der Anfang ruhig bleibt.

**Werte vorher → nachher:** Verdienst je Stunde und Schiff am Anfang 184.721 → 71.174 Cr (drei Starts: 68.831 bis 74.972), später mit sechs Schiffen 105.704 → 41.054 Cr (40.947 bis
41.213). Fahrten mit mehr als 50 % Gewinnspanne: 51 % → 6 %, mehr als 100 %: 0 %.
Abbau der Miner in neuen Spielen auf 55 % (`ABBAU_TEMPO` in `fleet.ts`): Ein Miner verdiente zuletzt knapp dreimal so viel wie ein Händler, weil die Händler jetzt gegen andere fliegen. Kurieraufträge zahlen
15 bis 30 % Aufschlag statt 30 bis 50 %. Kreislauf über zwei Spieltage: 63 Schiffe verloren, 52 Überfälle abgewehrt, je Werft 31 bis 37 Schiffe gebaut, 16 bis 18 freie Händler, Einwohner überall versorgt.

**Verworfen:** Preisdeckel oder Steuern auf hohe Gewinne (genau das wollte der Nutzer nicht). Pflichtbesuch vor dem ersten Handel (bremst nur). Freie Händler als bloße Rechnung ohne sichtbare Schiffe.

**Fehler, die dabei auffielen:**
- Die Rotten waren erst so stark, dass alle Streifen nach vier Tagen leer waren (230 Verluste). Rotten schwächer, Werften helfen einander aus, Zerstörer blockieren nicht mehr die einzige Helling.
- Ein vergessenes Schiff an einem Signal hätte dort für immer gewartet. Jetzt erlischt das Signal 20 Minuten später, und das Schiff arbeitet weiter.
- Ein Fundstück auf einem Schiff mit fester Strecke hätte die Strecke angehalten. Jetzt wird es beim besten bekannten Käufer verkauft, danach geht es weiter.
- Die Hinweisblase der Kapitel lag über den Antwortknöpfen im Funkgespräch.
- Auf der Schiffszeile blieb für den Namen kein Platz mehr, er stand Buchstabe für Buchstabe untereinander. Schiffe, die man selbst fliegen kann, haben jetzt eine zweite Zeile für die Knöpfe.
- „in Familie Zhin“ statt „in Zhin“ in Meldungen: `sektorKurz()`.

**Alte Spielstände:** Spiele mit Startart werden beim ersten Schritt umgestellt (`richteEin` in `engine/warenfluss.ts`, Feld `fluss`). Spiele von vor den knappen Märkten bleiben, wie sie waren.

**Geprüft:** alle Tests (982 bestanden), davon neu `tests/warenfluss.test.ts` (Werft, Streife, ein ganzer Tag, alter Stand) und `tests/unterwegs.test.ts` (Kontakte, Selbstfliegen, jede Antwort in allen
zehn Begegnungen). Im Browser hochkant: Wirtschaft, Flugplan, geführter Anfang komplett (8 Kapitel, 133 min Spielzeit) und neu `scripts/unterwegs-shot.mjs`. Nicht geprüft: Querformat und die Bildrate auf dem
Telefon des Nutzers; `scripts/wirtschaft.mjs` wurde nicht neu gemessen.

**Offen:** Porträts für die Stationspersonen (bis dahin farbige Umrisse). Welcher Flugplan-Stil bleibt („klar“ oder „bord“).

## 2026-12-29 – Wirtschaft ohne Waren aus dem Nichts, Mengen an jeder Station, Forschung „Handelscomputer“

**Anlass:** Wunsch des Nutzers: Man soll sehen, wie viel eine Station von einer Ware hat und wie viel sie noch nimmt. Eine Forschung soll einen Handelscomputer bringen, der
ungefähr sagt, wie viel eine Station in einer Stunde umsetzt, damit man Strecken plant, die genau dazu passen. Und der Handelsposten soll Energiezellen und Ähnliches nicht
mehr aus dem Nichts erzeugen, höchstens Waren, ohne die ein Spiel stehen bleiben würde (Claytronik).

**Gemessen, bevor etwas geändert wurde** (`node scripts/wirtschaft.mjs`, vier Spiele, je Spieltag): Aus dem Nichts kamen rund 230.000 Energiezellen, 213.000 Erz, 161.000
Wasserstoff, 88.000 Methan, 81.000 Silizium und 16.000 Helium. Claytronik (3.000) und Hüllenteile (39.500) wurden schon wirklich hergestellt. Die Sorge um
Claytronik war also unbegründet: Sie entsteht im Tharka-Elektronikwerk, das aber nur zu 13 % arbeitet, weil ihm Vorprodukte fehlen.

**Was sich für den Spieler ändert (neue Spiele):**
- **Drei Sonnenwerke** (Zhin 100 %, Rhy, Thron) machen Energiezellen aus Sonnenlicht und bringen sie zum Handelsposten. Man kann auch direkt dort kaufen.
- **Miner der Familien** holen Rohstoffe aus dem Feld im Sektor. Wo es kein Feld gibt, bringt ein Frachter etwas vom Nachbarposten, und dort fehlt es dann. Alle Flüge sind zu sehen.
- **Notreserve:** Claytronik und Hüllenteile kommen nur noch dann von selbst, wenn keine einzige Fabrik sie herstellt und man selbst nichts hat (8 und 30 am Tag, höchstens 40 und 150).
- **Mengen** stehen an den Kartenschildern („176 da“, „nimmt 185“), in der Ortsliste, unter beiden Halten im Flugplan, auf den Karten der Stationen und in den Preislisten.
  Die Karte des Handelspostens zeigt jetzt „Hat gerade viel davon“ und „Zahlt gut dafür“.
- **Forschung** (Handel → Forschung), beginnt im geführten Anfang mit Veshs Lieferheft (neues Gespräch `z7-heft` im Kapitel `z-allein`):
  - *Handelscomputer*: 15.000 Cr, 10 min, ab 10 Lieferungen. Danach steht überall „braucht etwa 200 je Stunde“ oder „macht etwa 700 je Stunde“. Der Flugplan sagt, ob das
    Schiff dazu passt, ob noch Platz für weitere ist oder ob es zu viel bringt, und wann das Lager voll ist.
  - *Mithören am Dockfunk*: 120.000 Cr, 30 min, ab 40 Lieferungen. Genauere Zahlen und unter Handel die Liste „Wem auf Dauer etwas fehlt“, jede Zeile öffnet den fertigen Flugplan.
- **Zulieferer-Rabatt:** Wer eine Fabrik regelmäßig beliefert, bekommt dort nicht nur mehr Geld, sondern kauft auch bis zu 10 % billiger. So lohnt es sich, das Elektronikwerk zu versorgen,
  bevor man Claytronik kauft.
- **Warenseite „Hier wird es hergestellt“:** Welche Fabrik eine Ware macht, was ihr gerade fehlt und was sie dafür zahlt. Im Baulager führt „Woher?“ dorthin.

**Wo es steht:** `engine/nachschub.ts` (Miner und Frachter der Posten), `engine/umsatz.ts` (Umsatz je Stunde, Urteil über eine Strecke, offener Bedarf), `engine/forschung.ts`,
`ui/computer.ts` (alle Anzeigen dazu). Geändert: `economy.ts` (`stepMarkets`, `abfluss`, `ketteSteht`, `factoryReserve`, `marketEvent`), `npcEconomy.ts` (Sonnenlicht, `haul`, Ausweichplatz),
`fahrt.ts` (`bestandNach`), `fleet.ts` (Rabatt, Stammkundenbonus für Miner), `data/sectors.ts`. Messungen: `scripts/wirtschaft.mjs`, `tests/wirtschaft.worker.test.ts`,
`tests/umsatz.worker.test.ts` (`UMSATZ=0,4 npx vitest run tests/umsatz.worker.test.ts --silent=false`).

**Werte vorher → nachher (je Spieltag):** aus dem Nichts → überall 0. Energie aus Sonnenwerken 0 → rund 300.000. Veredelte Metalle 78.000 → 106.000, Graphen 26.000 → 48.000,
Claytronik und Hüllenteile unverändert. Neun Tage lang stabil. Kauft jemand alle 30 Minuten alles leer, wachsen die Sonnenwerke mit, und die Ketten laufen weiter.

**Wie genau der Handelscomputer ist:** Handelsposten, Werften, Wachen und Habitate liegen meist 5 bis 30 % neben der Messung. Fabriken treffen die Größenordnung (Raffinerie Energie
444 zu 403, Elektronikwerk Siliziumscheiben 1.560 zu 1.469, Metallhütte Erz 484 zu 206), weil dort mehrere Vorprodukte zusammenkommen. Deshalb heißt es in der ersten Stufe „etwa“.

**Alte Spielstände:** Spiele von vor den knappen Märkten (`start` fehlt) behalten ihren großzügigen Handelsposten. Alle anderen bekommen die Sonnenwerke beim Laden; steht dort schon eine
eigene Station, weicht das Werk auf einen zweiten Platz aus. Ohne Führung ist die Forschung sofort da.

**Fehler, die dabei auffielen:**
- Das Chemiewerk stand still, weil es auf seinem eigenen Vorprodukt sitzen blieb: Rücklage höchstens das halbe Lager. Außerdem wartete sein Frachter auf eine Ware, die es nirgends gab,
  statt die nächste zu holen.
- Miner-Verkäufe zeigten den Stammkundenbonus im Flugplan, ausgezahlt wurde er nie. Jetzt schon.
- Stand eine eigene Station in der Ortsliste, stürzte die Anzeige mit fertigem Handelscomputer ab (`umsatzText` fragte nach ihrem Markt). Gefunden vom neuen Prüfskript im Querformat.
- Über „Lohnt sich gerade“ lagen seit dem neuen Einstieg dunkle Balken, und das Blatt ließ sich seitlich verschieben: doppelter Stilname `.gs`, jetzt `.gl-…`.
- Der Computer nannte im Flugplan „braucht 20“, auf der Karte der Werft „braucht 200“. Beides stimmte (einmal nur zu einem Preis, der sich lohnt), war aber nicht zu verstehen. Der Flugplan sagt es jetzt dazu.

**Geprüft:** 958 Tests grün, davon 16 neue (`nachschub.test.ts`, `forschung.test.ts`). Neues Prüfskript `scripts/wirtschaft-shot.mjs` (Forschung, Mengen, Kasten im Flugplan, Warenseite,
Lücken; hochkant und quer, meldet auch seitlich verrutschte Blätter) in Ordnung, Flugplan hochkant und quer in Ordnung, geführter Anfang und spätere Kapitel
bis „Neue Horizonte“ hochkant komplett durchgespielt. Zwölf weitere Prüfungen anderer Bildschirme liefen ohne Fehler, dann abgebrochen: Sie waren für diese Änderung unnötig.

**Arbeitsweise (Rüge des Nutzers):** Immer nur die nötigen Browserprüfungen. `npm run e2e:changed` wählte nach geänderten Dateien aus und kam auf 34 Stück. Jetzt zeigt der Befehl nur noch
Vorschläge und startet nichts, ausgeführt wird allein, was mit `-- --nur name,name` genannt ist. Regel in CLAUDE.md, auch für große Veröffentlichungen.

**Offen:** Welcher Stil des Flugplans bleibt („klar“, „bord“ oder beide). Weitere Forschungen sind möglich, die Liste in `forschung.ts` ist dafür gebaut.

## 2026-12-29 – Flugplan übersichtlicher: Karte oder Liste, keine überdeckten Schilder, Waren und Orte ordnen

**Anlass:** Der Nutzer hat den neuen Einstieg auf dem Handy gespielt und drei Bilder geschickt: acht Preisschilder übereinander auf einem schmalen Kartenstreifen, eine
Warenreihe zum Wischen, in der man nichts wiederfindet, „Losfliegen“ über den Balken. Wunsch: Beim Aussuchen eines Orts soll der Plan nach unten rücken, es soll eine Liste mit
Preisen und Orten geben, Waren sollen sich auch nach Namen oder Umkreis ordnen lassen, dazu eigene Ideen. „Das ist ganz, ganz wichtig.“

**Grundgedanke:** Der alte Plan zeigte in jedem Moment alles. Jetzt gilt ein Schritt nach dem anderen (`schrittVon` in `ui/flugplan.ts`: Schiff, Ware, Feld, von, nach, fertig), und
jeder Schritt bekommt den Platz, den er braucht.

| Schritt | vorher | jetzt |
|---|---|---|
| Ware aussuchen | waagrechte Kacheln, geordnet je Minute, angezeigt je Fahrt (wirkte falsch geordnet) | Liste mit fünf Ordnungen: je Minute, je Fahrt, Nähe, A bis Z, Art. Die Zahl rechts ist immer die, nach der geordnet ist |
| Ort aussuchen | Plan bis 62 % der Höhe, Karte im Rest, alle Käufer **und** Verkäufer | Plan rund ein Viertel der Höhe, nur Käufer **oder** Verkäufer, dazu eine Leiste der Sektoren (Zahl der Käufer, bester Preis) |
| Liste der Orte | gab es nicht | Knopf „Karte / Liste“ oben: Preis, Gewinn der Fahrt, Flugzeit, Lager. Ordnung nach Gewinn, Preis, Nähe, A bis Z |
| fertiger Plan | alle Käufer als Schilder | nur die eigene Strecke; Tipp auf ein Schild oder das Wort im Satz öffnet die Auswahl |

**Regeln der Bedienung, die sich geändert haben**
- Ein Wort im Satz antippen **löscht die Wahl nicht mehr**. Die bisherige bleibt markiert, „Zurück“ (Pfeil oben links) stellt alles wieder her (`fp.suche`, `fp.vorher`).
- Ein zweiter Käufer kommt über den Knopf „Weiterer Käufer“ dazu (`fp.dazu`). Früher fügte jeder Tipp auf ein gelbes Schild einen hinzu, auch wenn man nur wechseln wollte.
- Eine Warenzeile übernimmt genau die Fahrt, die in ihr steht (`data-von`, `data-nach`).
- Miner suchen ihr Feld genauso aus: Karte mit Sektorleiste oder Liste mit Verdienst je Minute.
- Bei Lieferaufträgen in den ersten Aufgaben sucht man den Verkäufer jetzt selbst aus, vorher war er schon eingetragen und Vesh bat trotzdem darum, nachzusehen.
- Quer und auf breiten Bildschirmen steht der Plan rechts, die Liste neben der Karte. Die Kopfzeile endet am Plan, vorher verdeckte er das Geld.

**Schilder** (`ui/schildPlatz.ts`, reine Rechnung mit Tests): zuerst die gewählte Strecke und das beste Angebot mit Name und Preis, dann für alle anderen der Preis, dann wächst nach
Rang, was noch Platz hat, zuletzt Stationsnamen und Tore. Reicht der Platz nicht einmal für den Preis, bleibt ein Punkt; antippen klappt ihn auf, erst der zweite Tipp wählt.
Größen werden nur gemessen, wenn sich Schilder ändern (vorher in jedem Bild). Ein Schild behält seinen Platz, solange er frei ist, sonst springt es beim Schieben.

**Eigene Ideen dabei:** Sektorleiste, „Nähe“ mit der besten Fahrt innerhalb des eigenen Sektors (auch wenn es weiter weg mehr gäbe), Punkte zum Aufklappen, Zeilen behalten ihren Platz, solange
die Liste offen ist (sonst rutscht beim Antippen eine andere Ware unter den Finger), Hinweis „fliegt schon ein Schiff“, „Anderen Käufer suchen“, wenn sich die Strecke nicht lohnt,
gemerkte Ansicht und Ordnung (Gerätespeicher `flugplan-ansicht`).

**In den ersten Aufgaben** bleibt es bei der Karte ohne Umschalter; Ordnen und Liste kommen dazu, sobald „Handel“ angeht. Texte von Vesh und Nim, Hilfe-Seite und Prüfskripte sind angepasst.

**Dateien:** neu `engine/angebote.ts` (Waren und Orte ordnen), `ui/flugplanListen.ts` (Listen, Leisten, gemerkte Ansicht), `ui/schildPlatz.ts`, `tests/flugplanListen.test.ts`,
`scripts/flugplan-shot.mjs`. Geändert `ui/flugplan.ts`, `ui/flugplanSteuerung.ts`, `flugplan.css`, `engine/fahrt.ts` (`geschaefte` mit Filter auf Orte), `ui/fuehrung.ts`, `ui/help.ts`.
Alte Spielstände: nichts zu tun, der Plan selbst wird nicht anders gespeichert.

**Fehler unterwegs**
1. Käuferliste des Miners zeigte überall „gerade nichts möglich“, weil sie mit der Rechnung der Transporter lief → eigene `minenAngebote`.
2. Angetippter Punkt klappte im dichtesten Gedränge nicht auf, weil er keine andere Station zudecken durfte → angetippte dürfen das, zum Lesen.
3. Listen und Leisten endeten 16 Bildpunkte vor dem Rand: Ein Behälter, der scrollt, schneidet auch seitlich ab → Rand im Behälter statt negativer Abstände darin (`--fp-rand`).
4. Quer (Karte und Liste nebeneinander) klappte ein Tipp auf eine Zeile nur den Punkt auf der Karte auf, statt den Ort zu wählen → Zeilen wählen immer sofort.
5. Der geführte Anfang blieb quer in einem von mehreren Läufen hängen: Lag ein Schiff nahe am Rand der Karte, zielte die Kamera auf einen Punkt hinter der Grenze, kam nie an und galt für immer als
   unterwegs. Das Schiff blieb hinter der Menüleiste → `Camera.update` holt das Ziel an die Grenze zurück (`tests/kamera.test.ts` mit den echten Zahlen, ohne die Korrektur rot).
6. Quer ragte die Info-Karte eines Felds 82 Bildpunkte oben aus dem Bild, „Schließen“ war nicht zu erreichen → Karten sind nie höher als der freie Platz, der Kopf bleibt beim Scrollen stehen, quer
   sind sie 440 breit statt über die ganze Breite. Liegt eine Karte über dem gesuchten Schiff, zeigt der Leuchtkreis auf ihren Schließen-Knopf.
7. **Bau, der nie fertig wird** (älterer Fehler, betraf alle Spielstände): Fehlte einem Bau weniger als eine ganze Einheit, zum Beispiel 0,95 Claytronik, bezahlte der Transporter diese Restmenge, und das
   Spiel warf sie danach als „leere Ladung“ weg. Er flog endlos hin und her, jede Fahrt kostete Geld. Aufgefallen, weil das Kapitel „Hitzeschutz“ in einem von fünf Läufen stehen blieb; nachgerechnet
   ohne Browser: Zufallsstart 21 von 24 hing 40 Stunden. → `tradeAtDock` in `engine/fleet.ts` prüft erst und bezahlt dann, Restmengen für einen Bau sind gültige Ladung. Danach 60 von 60 Starts
   fertig (`tests/restmenge.test.ts`, ohne die Korrektur rot). Spielstände, in denen ein Bau so festhängt, laufen von selbst weiter.

**Verworfen:** Schilder verkleinern, bis alle passen (nicht mehr lesbar); Schilder zu Haufen zusammenfassen („5 Käufer“, dann aufklappen): ein Schritt mehr, und den besten Preis sieht man nicht.

**Geprüft:** `npx tsc`, `npm run build`; `tests/flugplanListen.test.ts` (8, darunter 60 zufällige Lagen mit wandernder Karte ohne eine Überdeckung) und `tests/einstieg.test.ts` (16);
`e2e:changed` mit 25 Prüfungen grün. Die neue Browserprüfung `flugplan-shot.mjs` läuft hochkant (412 × 758, „klar“) und quer (758 × 412, „bord“) und ist Teil von `npm run e2e`. Danach auf dem
endgültigen Bau noch einmal: Flugplan in beiden Lagen und der geführte Anfang mit acht Kapiteln in beiden Lagen. Nach den Korrekturen 5 und 6 der Anfang quer
sechsmal hintereinander ohne Hänger (davor blieb er in zwei von acht Läufen stehen). Nach Korrektur 7, die jeden Transporter betrifft, das volle
`npx vitest run` (942 grün), die späten Kapitel sechsmal, der Anfang hochkant und quer und `flow-shot.mjs`, alles grün.

**Offen:** auf dem echten Telefon noch nicht geprüft. Welcher Stil bleibt („klar“, „bord“ oder beide), entscheidet der Nutzer. Quer im Stil „bord“ passt nur das Ergebnis ohne Wischen auf den
Bildschirm, der Ausblick auf die nächsten Fahrten steht darunter.

## 2026-12-29 – Neuer Einstieg: Flugplan in zwei Stilen, Vesh und Nim führen Schritt für Schritt
**Was:** Ein neues Spiel beginnt mit einem Schiff und nur der Karte. Vesh und Nim melden sich über Funk, reden miteinander und bitten um den nächsten Schritt; ein
leuchtender Rahmen zeigt, wo man tippt. Mit jeder Aufgabe kommt ein Teil der Oberfläche dazu. Statt sechs verschiedener Handelsfenster gibt es den Flugplan.
**Warum:** Nutzer: Der Einstieg sei unübersichtlich und überfordere, die ersten Aufgaben müssten stärker geführt werden, gern mit Dialogen, ohne dass Inhalte verloren gehen. Nach
dem Konzept: „großflächig ausrollen und alle Aufträge so Stück für Stück gestalten“. Dazu soll klar werden, dass Preise von Angebot und Nachfrage abhängen
und dass es um Produktionsketten geht. Der Fahrzettel aus dem Konzept soll nach Raumschiff aussehen (The Expanse oder Nostromo), nicht nach Papier.

**Ablauf (Commits)**

| Commit | Inhalt |
| --- | --- |
| `53f015d` | Flugplan ersetzt die Handelsfenster, acht Einstiegskapitel in der Spiellogik |
| `e963801` | Gespräche mit Vesh und Nim, Rahmen, Leiste geht nach und nach an |
| `b35a8c1` | bis zur ersten eigenen Halle, Baumaterial geht vor, Karte im Querformat |
| `ccd2097` | Führung der späteren Kapitel bis zur ersten Lizenz, sparsamer Einkauf, Leiste verdeckt keine Knöpfe mehr |

**Der Flugplan**
- Ein Satz, dessen Wörter man antippt: „Bringt *Energiezellen* *vom Handelsposten* *zum Siliziumwerk*, *immer wieder*, solange *10 %* Gewinn übrig bleiben.“
- Solange er offen ist, hängen an den Stationen auf der Karte Preisschilder (türkis: hier kaufen, gelb: hier verkaufen) mit einem Balken für den Füllstand. Schilder weichen
  sich gegenseitig aus. Verbindungslinien und Stationsnamen der normalen Karte sind so lange ausgeblendet.
- Vor dem Losfliegen stehen Kosten, Erlös, Gewinn und Dauer da, dazu die nächsten Fahrten als Balken: Man sieht, dass der Gewinn mit jeder Ladung sinkt.
- Bis zu drei Käufer je Plan; das Schiff fliegt jedes Mal zu dem, der gerade am besten zahlt. Unter 10 % Gewinn macht es Pause und sagt, warum.
- Zwei Stile zum Umschalten direkt im Flugplan, gemerkt unter `x4-sektorbau-flugplan-stil`: „klar“ (ruhige, moderne Anzeige) und „bord“ (alter Bordrechner, grüne Röhre, Schrift
  VT323, Lizenz liegt bei). Der Nutzer entscheidet am Spiel, welcher bleibt.

**Was der Flugplan ersetzt und wo man es jetzt findet**

| Früher | Jetzt |
| --- | --- |
| Kaufen mit Schiff (Warenübersicht), Verkaufen mit Schiff (Station) | Flugplan mit „einmal“ |
| Handelsroute mit Gewinnschwelle | Flugplan mit „immer wieder“ |
| Schiff und Einkaufsort für einen Lieferauftrag wählen | Aufträge → „Flugplan“; „Nur annehmen“ gibt es weiter |
| Ladung an Bord verkaufen | Flugplan des beladenen Schiffs |
| Befehl für freie Miner (Feld, Rohstoff, Abnehmer) | Flugplan des Miners |
| Sektorhandel („sucht selbst den besten Käufer“) | Flugplan → „Weitere Möglichkeiten“ |
| Kauf- und Verkaufsorder einer Station | unverändert an der Station, nur ohne den Reiter „mit Schiff“ |

**Die Kapitel und was sie einschalten** (Kapitel in `story.ts`, Schritte in `fuehrung.ts`)

| Kapitel | Lernt man | Schaltet ein | Lohn |
| --- | --- | --- | --- |
| `z-erste` | billig kaufen, teuer verkaufen; die Uhr steht bis zum ersten Start | – | 5.000 Cr |
| `z-immer` | Schiff fliegt von selbst | „immer wieder“ | 5.000 Cr |
| `z-zwei` | teure Ware (Claytronik) bringt nicht mehr Gewinn, sie wird zum Bauen gebraucht | Flotte, zweite Tuatara | 5.000 Cr |
| `z-voll` | Lager füllt sich, Preis sinkt, zweiter Käufer | Handel, Füllstände, mehrere Käufer | 10.000 Cr, 1 Ruf |
| `z-huette` | Produktionskette: Metallhütte steht ohne Graphen still | Warenketten | 15.000 Cr, 1 Ruf |
| `z-auftrag` | Lieferauftrag von Sae (80 Hüllenteile, 45 % über Marktpreis) | Aufträge, Vorschläge | 15.000 Cr, 1 Ruf |
| `z-allein` | 100.000 Cr ohne Hilfe verdienen | weitere Möglichkeiten | 20.000 Cr |
| `z-drittes` | drittes Schiff | Sektorenkarte | 100.000 Cr, 1 Ruf |
| `refinery` | erster eigener Bau, Claytronik wird gebraucht | Stationen, Ereignisse | wie bisher |
| `metals` | eigener Miner für die Halle | Planer | wie bisher |
| `trader` | ein Transporter arbeitet für die Station | – | wie bisher |
| `graphene` | Flüssiglager, Halle, Gas-Miner | – | wie bisher |
| `second`, `hull`, `license`, `x-signal` | zweite Station, Bauplan, Lizenz, Sektorenkarte | – | wie bisher |

Danach gibt es zu jedem Kapitel ein Gespräch am Anfang und am Ende und auf Nachfrage einen Hinweis („Vesh fragen“), aber keine Handgriffe mehr: Gezeigt wird nur, was
zum ersten Mal vorkommt. Kam die Karrak im Prolog nicht durch, lebt Vesh nicht mehr; dann führt Ollo, der Kranführer.

**Neuer Start:** „Mit Vesh und Nim“ (empfohlen, 1 Tuatara, 30.000 Cr). „Ohne Einführung“ gibt es weiter Handel (2 Tuatara, 30.000 Cr) und Bergbau (1 Miner, 5.000 Cr), dort ist
alles sofort offen. Im geführten Spiel geht das auch später: Menü → Hilfe → „Alles einschalten“.

**Geänderte Spielregeln**

| Regel | Vorher | Jetzt | Gilt für |
| --- | --- | --- | --- |
| Aufschlag für gute Beziehungen | bei Dauerstrecken nicht mitgerechnet, sie pausierten zu Unrecht | in Gewinnrechnung und Käuferwahl enthalten | alle Spiele |
| Sonderangebot beim Verkäufer | Dauerstrecke rechnete damit, bezahlte aber den vollen Preis | Rabatt gilt auch für die Fahrt | alle Spiele |
| Rohstoffe für Hallen im Bau | Station kaufte sofort Erz für rund 30.000 Cr | warten, bis das Baumaterial bezahlt ist (wenn das Geld knapp ist) | alle Spiele |
| Vorräte bei knappem Geld | Station füllte das Lager für fünf Stunden | kostet das mehr als 10 % des Guthabens, nur für die nächste Stunde; eigene Kauforder mit Preis oder Füllstand wird immer erfüllt | alle Spiele |
| Freies Schiff einer Station zuteilen | alter Plan lief weiter | alter Plan endet | alle Spiele |
| Ladung, die gerade ausgeliefert wird | galt als Restladung, blockierte neue Käufe in den Laderaum | gilt als vergeben, der Laderaum ist danach leer | alle Spiele |
| Neu gekauftes Schiff | gehört der Station | wartet bei der Werft auf einen Flugplan, solange „Stationen“ noch nicht offen ist | nur geführt |
| Kapitel `trader` | „Besitze einen Transporter“ | „Lass einen Transporter für deine Station arbeiten“ | Zählung nur geführt anders |
| Überfälle und Vorfälle, Sonderangebote, weitere Lieferaufträge | ab Kapitel 5 bzw. sofort | erst, wenn „Ereignisse“, „weitere Möglichkeiten“ bzw. „Aufträge“ offen sind | nur geführt |

**Messungen zum ersten eigenen Bau** (Halle für Veredelte Metalle, gleicher Spielstand): Vor der Änderung fiel das Guthaben nach dem Bau von 413.000 auf unter 1.000 Cr. Jetzt sind es
nach sechs Spielstunden 425.000 Cr ohne Miner, 661.000 Cr mit kleinem Miner und 888.000 Cr mit Alligator-Miner; hergestellt wird gleich viel. Die erste Halle steht nach rund
12 Spielminuten.

**Dateien**
- Neu: `src/engine/fahrt.ts` (Rechnung einer Fahrt und der nächsten Fahrten), `guide.ts` (was eingeschaltet ist), `anfang.ts` (was die Kapitel im Spiel auslösen);
  `src/ui/flugplan.ts`, `flugplanSteuerung.ts`, `planTeile.ts` (Flugplan), `fuehrung.ts` (Schritte), `gespraech.ts` (Funkkasten, Rahmen), `orte.ts` (Ortsnamen mit
  richtigem Artikel); `src/data/gespraeche.ts` (alle Gespräche); `src/flugplan.css`; `src/assets/schrift/vt323.*`; `tests/einstieg.test.ts`;
  `scripts/fuehrung-shot.mjs`, `scripts/fuehrung-spaet-shot.mjs`.
- Gelöscht: `src/ui/tradeView.ts`, `src/ui/deliveryView.ts` (vom Flugplan ersetzt).
- Jeder Schritt prüft seine Bedingung am Spielzustand, nicht „Knopf gedrückt“. So darf man auch auf anderem Weg ans Ziel kommen.

**Alte Spielstände:** Sie haben kein Feld `guide`, dort ist alles offen; laufende Routen bleiben. Neue Felder: `state.guide`, `state.funk`, `ship.fahrten`, `ship.einkauf`,
`totals.fahrten`, `totals.gewinn`, `totals.lieferung`, `npcEco.*.made`; alle dürfen fehlen.

**Gefundene Fehler und ihre Ursache**
1. Station kaufte Rohstoffe für Hallen, die noch nicht standen; das Geld fehlte für den Bau (Regel oben).
2. Nach dem ersten Bau war das ganze Geld in Vorräten gebunden (Regel oben).
3. Der zweite Bau blieb für immer liegen: Im geführten Spiel flogen alle Schiffe frei, keines holte Baumaterial. Deshalb das neue Ziel im Kapitel `trader`.
4. Quer war die Karte beim Start winzig (Zoom 0,16 statt 0,58), weil Zielanzeige und Werkzeuge wie im Hochformat von der Höhe abgezogen wurden.
5. Das gesuchte Schiff lag hinter Funkkasten oder Leiste; die Karte rückt es jetzt einmal ins freie Feld. Quer steht der Funk links neben dem offenen Blatt.
6. Ab 760 Bildpunkten Breite verdeckte die Leiste in jedem Blatt die letzten 60 Bildpunkte, zum Beispiel „Schiff kaufen“. Ursache: feste Höhe 64, echt sind es 124.
   Die Höhe wird jetzt gemessen. Diesen Fehler gab es schon vor dem Umbau.
7. Im Kapitel `z-voll` bittet Vesh um ein zweites gelbes Schild, auf dem Bildschirm war aber manchmal nur eines: Die Karte zeigte nur die schon gewählte Strecke, drei bessere
   Käufer lagen außerhalb. Jetzt zeigt sie wieder alle Käufer in voller Farbe, wenn sich eine Strecke nicht mehr lohnt oder ein zweiter Käufer gesucht wird (`suchtKaeufer`), und zwar
   in jedem Spiel. Sie rückt außerdem nach, wenn Funk oder Plan höher werden, und Preisschilder bleiben ganz im freien Bereich.
8. Quer verschwand der Gewinn im Flugplan hinter dem Knopf „Losfliegen“, weil oben 60 Bildpunkte leer blieben (jetzt 14).
9. Zwei Farbangaben im Flugplan zeigten auf einen Namen, den es nicht gibt (`--t-verkauf` statt `--t-verk`); Warnungen und pausierende Schiffe waren dadurch nicht oder falsch eingefärbt.
10. Wer den Flugplan öffnete, während das Schiff beladen zum Käufer flog, sah statt seiner festen Strecke „Bringt die Ladung, wohin?“. Ursache: `expectedCargo` zählte auch Ladung als
    übrig, die gerade ausgeliefert wird. Im Kapitel `z-voll` war das eine Sackgasse, weil Vesh nach „immer wieder“ fragte, das im Satz nicht stand. Liegt wirklich einmal Restladung an
    Bord, sagt Vesh jetzt, dass sie zuerst verkauft werden muss.
11. Wer „Aufträge“ schloss und wieder öffnete, sah weder den Rahmen noch Saes Auftrag, weil das Blatt nur beim ersten Mal zum Ziel gescrollt wurde. Jetzt geschieht das bei jedem Öffnen.
12. Macht das zweite Schiff im Kapitel `z-zwei` Pause, bevor es etwas verdient hat, riet Vesh zwar zu einer anderen Ware, schwieg aber, sobald der Flugplan offen war. Dort stand noch der alte
    Plan, und „Losfliegen“ führte in dieselbe Pause. Jetzt zeigt sie auf das Wort im Satz, das man antippen muss.
13. Bittet Vesh darum, ein Schiff anzutippen, fliegt die Karte es ins freie Feld. Ein Tipp während dieses Flugs brach ihn ab, und weil er schon als erledigt galt, blieb das Schiff samt Kreis
    hinter ihrem Kasten liegen: Der Tipp traf den Kasten statt des Schiffs. Jetzt gilt er erst als erledigt, wenn das Schiff frei zu sehen ist (höchstens vier Anläufe). Wer den verkleinerten
    Kasten wieder aufklappt, bekommt das Schiff noch einmal gezeigt.

**Verworfen:** Fahrzettel als Papier (Wunsch des Nutzers). Im Kapitel `z-huette` füllen fremde Händler das fehlende Graphen nicht auf, sonst ginge die Metallhütte ohne den Spieler wieder an.

**Eigene Ideen dabei:** zwei Stile zum Umschalten, Balken der nächsten Fahrten, Schiffe sagen, warum sie Pause machen, Warnung vor Plänen, die sofort pausieren würden, in der Warenkette die
fehlende Zutat antippen, Nims Frage nach der Claytronik wird beim ersten Bau beantwortet, Ollo als Ersatz für Vesh, eigene Stimmlage je Figur, sparsamer Einkauf.

**Geprüft:**
- `npx vitest run` komplett: 932 bestanden, 1 übersprungen (nach der letzten Änderung an der Spielrechnung; danach nur noch Oberfläche). `npm run build` fehlerfrei.
- Volle Browserreihe mit 51 Läufen: 42 grün, 9 rot. Von den roten waren die meisten veraltete Prüfskripte (alter Knopf „Loslegen“, neue Funk-Auswahl, zu knappe Zeitgrenze). Zwei Läufe
  (geführter Anfang hochkant und quer) zeigten dagegen echte Sackgassen im Spiel. Ein erster Zwischenbericht an den Nutzer schrieb alle neun den Skripten zu, das war falsch.
- Geführter Anfang danach so oft wiederholt, bis nichts mehr hängen blieb. Dabei fielen nacheinander die Fehler 7, 10, 11, 12 und 13 auf. Endstand: drei volle Durchläufe hochkant und drei quer
  hintereinander grün, dazu je einer in der Schlussreihe.
- Schlussreihe auf dem endgültigen Stand: 20 betroffene Prüfungen grün, einzeln dazu alte Spielstände, Verkauf und Handelshilfe.
- Nicht geprüft: echtes Telefon. Die Prüfungen laufen im Testbrowser mit Telefongröße (412 × 870 und 870 × 412).

**Offen:** Welcher der beiden Stile bleibt (Entscheidung des Nutzers). Porträts für Vesh, Nim und Ollo. Auf dem Telefon des Nutzers noch nicht gespielt.
**Gelernt:** siehe Erkenntnisse 0aa bis 0ad.

## 2026-12-29 – Konzept „Einstieg und Handel“ mit spielbarem Probestück, Routenfehler behoben
**Was:** Entwurf für einen leichteren Einstieg (`docs/konzept-einstieg.md`, Seite in `docs/design/einstieg/`): ein Fahrzettel statt sechs Fenster, Preise auf der
Karte, eine Leiste, die nach und nach angeht, und Vesh und Nim statt Hinweisblasen. Im Spiel selbst ist nur ein Fehler behoben: Wer beim freien Schiff
„Handelsroute“ antippte, löste sofort einen Einkauf für 15.000 Cr aus, weil Start und Ziel derselbe Handelsposten waren. Jetzt wartet das Schiff, bis Start,
Ziel und Ware gewählt sind.
**Warum:** Wunsch des Nutzers: „Vieles ist noch sehr unübersichtlich und kann schnell überfordern … neu denken, sortieren, darstellen, bedienbar machen“, ohne dass
Inhalte verloren gehen. Zuerst ein Konzept, über das der Nutzer entscheidet.
**Weg:** Neues Spiel begonnen und jeden Schritt bis zur ersten Handelsroute gezählt, 23 Ansichten vermessen, Preise und Gewinne aus dem Spiel gerechnet. Daraus die
Seite mit einem Probestück, das man auf dem Handy durchspielen kann. Seine erste Fahrt bringt 14.094 Cr, im echten Spiel sind es 14.096.
**Gemessen:** 6 Fenster für dieselbe Sache, 20 Knöpfe auf dem ersten Bild, 75 im Handel, 24 Warenpaare, davon 10 mit Gewinn.
**Geprüft:** Typprüfung, Bau, Tests zu Routen, Handel und Lieferaufträgen; Probestück im Browser einmal ganz durchgespielt (412 Bildpunkte breit), die Seite auch quer.
Vier Browserprüfungen rund um Handel und Schiffsbefehle (coachTrade, buyorder, flow, command) bestanden, kein voller e2e-Lauf.
**Gelernt:** Den Einstieg nicht aus dem Code beurteilen, sondern ein neues Spiel anfangen und zählen. Der teuerste Fehler lag genau auf dem Weg, den neue Spieler gehen.

## 2026-12-29 – Prolog: Schluss verständlich, Hänger auf dem Grafikweg gefunden

**Was:** Schlussszene neu geführt: Der Antrieb hustet und geht aus, das Schiff rutscht aus und bleibt liegen, die Kamera auch; Splitter hängen reglos daneben. Der Xenon K kommt
von oben, zieht seitlich versetzt unter dem eigenen Schiff durch (das liegt jetzt davor, mit Schatten auf seinem Rumpf), sein Kielwasser stößt es an, dann ist er weg. Statt des
gemalten Namensschilds treibt Rumpf 31 selbst vorbei: das echte Schiffsbild, quer durchgerissen, mit dem halben Namen auf jeder Hälfte (`prologWreck.ts`). „Nim ist noch am Leben.“
Hänger: 228 Formarten werden hinter dem Ladebalken vorgezeichnet, Tor, Scheine, Schatten, Bruchstücke und Bilder dort fertig auf den Grafikchip gelegt, und das Ladebild wartet, bis er
fertig ist. Menüs hinter dem Einsatz sind unsichtbar (ihre Weichzeichner liefen mit). In der Pause des Prologs lässt sich ein Ruckler-Bericht kopieren, sobald es gehakt hat.

**Warum:** Nutzer: „sieht es eher so aus, als würden wir fliegen“, das Schild sei nicht als Schiffsteil zu erkennen, „die Micro-Freezes sind immer noch da“.

**Weg:** Im Skript war nichts zu finden. Erst mit `--use-gl=angle --use-angle=gl-egl` zeichnet der Testbrowser über den Grafikweg wie ein Handy; dort standen einzelne Bilder 100 bis 1.400 ms,
weil Programme übersetzt wurden. Der Treiber (Mesa) legt sie mit `MESA_SHADER_CAPTURE_PATH` als Dateien ab, daran ließ sich jeder Nachzügler zuordnen. Zwei Stolperstellen: Vorarbeiten
hinter dem Ladebild liefen erst nach dem Start ab (jetzt `abwarten()`), und Vollkreise waren in der Liste auf 6,28 gerundet, also Bögen mit anderem Programm.
Szene, erster Versuch: Xenon K mittig unter dem Schiff. Er füllte das Bild, und man schien wieder selbst zu fliegen.

**Gemessen:** Programme, die erst im laufenden Spiel entstehen (25 s, Akte einzeln): Akt 1 vorher 9 stockende Bilder, jetzt 0; Akt 4 10 → 2 (Schrift); Akt 6 0. Auf dem Handy noch nicht bestätigt.
Geprüft: Typen, Build, drei Testdateien, Spielstart Xenon-Kampf, Bilder der Szene. Keine große Testreihe (Wunsch des Nutzers).

## 2026-12-28 – Prolog: keine Hänger, lesbare Dialoge, verständliche Geschichte, nicht überspringbar
**Was:** Im Prolog und in den Kämpfen fallen die kurzen Hänger beim ersten Auftauchen eines Bildes weg. Jede Zeile bleibt so lange stehen, wie man zum Lesen
braucht. Antippen des Funkfelds führt weiter, und das Pausenmenü zeigt alles Gesagte zum Nachlesen. Drens Tod und die Szene „Elf Wochen später“ sagen jetzt klar,
was geschehen ist. Die Einleitung lässt sich nicht mehr überspringen, nur unterbrechen.
**Warum:** Rückmeldung nach dem Spielen: „häufig kurze Freezes … liegt das evtl. an den Dialogen?“, „Dialoge verschwinden zu schnell“, „ich verstehe nicht ganz, was
hier besprochen wird“, „die Einleitung soll nicht überspringbar sein“.
**Weg:**
- *Hänger:* Die Vermutung stimmte zum Teil. Die Aufzeichnung im Browser zeigte bei jedem ersten Funkspruch einer Figur eine Bild-Entpackung, dazu bei neuen
  Schiffen und Kamerafahrten. Solange ein Spiel läuft, halten wir seine Bilder nun selbst entpackt (`fest` in `ladestand.ts`), `drawImage` nimmt diese Fassung.
  Der erste Versuch mit `createImageBitmap(img)` hielt den Hauptthread genauso an, aus dem Blob nicht. Bruchstücke eines zerstörten Schiffs entstehen jetzt schon,
  während es brennt, eine Fläche je Bild statt 15 auf einmal. Schatten und verkohlte Fassungen rechnet der Ladebildschirm.
- *Lesen:* 23 Zeichen je Sekunde waren zu schnell, jetzt 15. `speak` reiht sich ein, statt die laufende Zeile abzuschneiden; feste Wartezeiten im Drehbuch wurden zu
  „warten, bis das Gespräch zu Ende ist“. Antworten auf Fragen haben 24 statt 12 Sekunden.
- *Verstehen:* Dren sagt vorher, dass er das brennende Schiff rammen will und warum; Kerra spricht danach aus, dass er tot ist. In der Szene kommen Beerdigung und
  Grund vor der Frage, ob sein Platz neu besetzt werden soll. Vesh, Rumpf 31 und Dock 3 werden kurz erklärt.
- *Nicht überspringbar:* Knöpfe aus Willkommen, Kinobild, Pause und Szene danach entfernt. Dafür merkt sich das Spiel den Abschluss (`prolog-fertig`), sonst müsste
  man die Nachtwache nach einem Neuladen noch einmal fliegen.
- *Nebenbei:* Die Vorberechnungen liefen zuerst beim Spielbeginn und hielten das Ausblenden des Ladebilds auf; jetzt erledigt `warm()` sie hinter dem Ladebild in
  Teilen von rund 30 ms. Wer den Endlosmodus vor der ersten Welle abbrach, las „−1 Wellen“, jetzt „0 Wellen“.
**Gemessen:** Erstmals gezeichnete, noch nicht entpackte Bilder in den nachgemessenen Akten und Kämpfen: null (vorher mehrere je Akt). Länge ohne Zutun rund 16½ Minuten,
mitspielend rund 12½. Auf dem Handy ist die Wirkung noch nicht gemessen.
**Gelernt:** Erkenntnisse 0v, 0w, 0x.

## 2026-12-28 – Ladebalken vor jedem Spielstart
**Was:** Der spielbare Anfang beginnt mit einem Ladebild („Der Angriff auf Zhin“, Balken, Prozent). Es verschwindet erst, wenn alle Bilder des ganzen Kapitels geladen
und entschlüsselt sind. Dasselbe gilt für alle Kämpfe und Arbeitsspiele: Wer schnell auf „Start“ tippt, sieht kurz den Balken statt Platzhaltern, und hinter der
Startkarte bleibt es so lange dunkel. Nach 15 Sekunden erscheint „Nicht länger warten“.
**Warum:** Der Nutzer sah beim ersten Versuch lange nur Platzhalter („Das nimmt sonst den Spaß“).
**Weg:** Ursache war nicht nur die Leitung: Jeder Kampf forderte alle 212 Schiffsbilder (57 MB) auf einmal an, die nötigen standen mitten in der Schlange. Jetzt kommen die
Bilder des Kampfs zuerst, der Rest danach mit höchstens vier zugleich. Die Bilder des Kapitels laden schon auf dem Willkommensbildschirm, die der Szene danach
während des Spielens. Gezählt wird an einer Stelle (`render/ladestand.ts`): Jedes Bild, das ein Spiel beim Start zeichnen will und das fehlt, gehört zum Balken.
Im Artifact stecken die Bilder in Paketen bis 4 MB; der Balken zählt dort auch die Bytes, sonst stünde er still und spränge dann.
Nebenbei behoben: Beim Antippen luden 14 MB Kampfklänge und 6 MB Titelmusik mit, die Bilder haben jetzt Vorrang. Und bei langsamem Netz setzte die Titelmusik mitten
im Kapitel ein, weil nur vor dem Laden geprüft wurde, ob schon gespielt wird.
**Gemessen:** Artifact-Fassung bei 20 Mbit/s und sofortigem Antippen: 12 statt 18 Sekunden bis zum Start. Zwei neue Prüfungen mit gebremstem Netz (`laden-shot.mjs`, `laden-kampf.mjs`) fanden 25 Bilder, die trotz Balken erst im Spiel nachkamen
(unter anderem Rumpf 31, Tuatara, Minen, Hive-Teile, Trümmersteine). Sie sind nachgetragen.
**Gelernt:** siehe Erkenntnis 0u.

## 2026-12-28 – Der Anfang wird ein Kapitel: sechs Akte, rund zehn Minuten, neue Dialoge im ganzen Spiel
**Was:** Der spielbare Anfang dauert gespielt rund neun bis zehn Minuten statt knapp drei. Sechs Akte: Nachtwache, Das Klopfen, Das Tor geht auf, Zehn, Elf, Neun
Stunden. Man fliegt zuerst seine Runde, blinkt mit einer Lampe dem Kind Nim und dem Kranführer Ollo zu, räumt vor der Karrak auf und gibt Rumpf 31 einen
Namen. Dann treibt ein Wrack ohne Heck am Tor, und etwas klopft von der anderen Seite, elfmal. Man entscheidet, ob Alarm gegeben wird. Im Kampf fliegt Dren
an der Seite mit, die Karrak will geschützt werden, und Rumpf 31 schießt aus dem Dock. Am Ende bleibt die Stille mit der Lampe. Name, Alarm, Karrak und Gerettete werden
gespeichert, Kerra und Sae sprechen elf Wochen später darüber. Je Akt gibt es ein Lesezeichen („Später weiterspielen“).
**Warum:** Wunsch des Nutzers: länger, mehr Spannungsbogen, tiefer in die Spielwelt. Mitten in der Arbeit die Rüge, dass die Texte „wie abgehackte Phrasen“ wirken.
**Weg:** Regie aufgeteilt in `prolog.ts` (Drehbuch), `prologStage.ts` (Schauplatz), `prologHud.ts` (Anzeigen, Gespräche), `prologMark.ts` (Lesezeichen), Klänge in
`prologSounds.ts`. Die erste Fassung des Drehbuchs war fertig und wurde nach der Rüge komplett neu geschrieben, dazu alle Szenen der Kampagne (`scenes.ts`, `tales.ts`), die
Funksprüche der Kommandanten (`duelFoe.ts`) und die Gespräche der Stillen Fahrt. Neu ist `hud.talk()`: Zeilen eines Gesprächs kommen
nacheinander, jede hat Zeit zum Lesen. Funk aus der Nähe steht jetzt über den Daumen, vorher lag er unter dem rechten Stick.
Die Karrak wurde anfangs nie getroffen (Angreifer zu langsam); jetzt jagen sie mit vollem Schub, bis sie nah sind.
**Gemessen:** ohne Zutun 12:40, mit dem Autopiloten 9:00. Die Karrak kommt ohne Zutun und ohne Alarm in drei von vier Läufen schwer beschädigt durch, wer spielt, bringt sie mit 90 bis 100 % heim.
**Gelernt:** siehe Erkenntnisse 0s und 0t.

## 2026-12-28 – Mehrere Spielstände und eine Speicherdatei

**Was:** „Mehr → Spielstand“ zeigt jetzt das laufende Spiel als große Karte mit Bild der eigenen Station, darunter alle weiteren Spiele.
„Neues Spiel“ löscht nichts mehr, sondern bekommt einen eigenen Platz mit Namen. „Datei sichern“ legt eine Speicherdatei in die Downloads,
„Datei laden“ fügt sie als eigenes Spiel hinzu. Spiele lassen sich umbenennen, kopieren und löschen.

**Warum:** Der Nutzer wollte den neuen Einstieg ausprobieren, ohne den eigenen Stand zu riskieren. Das Sichern über einen langen Text zum Kopieren
fand er schwierig und wünschte eine Speicherdatei oder mehrere Spielstände wie bei anderen Spielen.

**Weg:**
- Der Platz für das laufende Spiel bleibt, wie er war (localStorage). Die Liste liegt in einer eigenen IndexedDB. Beim Wechseln wird das laufende Spiel
  eingetragen, der Fortschritt getauscht und die Seite neu geladen. So muss kein Teil des Spiels lernen, mitten im Lauf umzuschalten.
- Getrennt wird zwischen Fortschritt (Modteile, Rekorde, Flugbuch …) und Einstellungen des Geräts (Ton, Steuerung, Anzeige). Ein Test sucht alle
  Speichereinträge im Code und schlägt fehl, wenn ein neuer nicht eingeordnet ist.
- Das bisherige Spiel hat noch keinen Eintrag, welches Spiel es ist. Es wird beim ersten Start „Spiel 1“. Sicherungen ohne Angabe gehen dorthin zurück.
- Im Artifact sind normale Downloads gesperrt. Dafür gibt es die Freigabe `downloads`: Es erscheint ein Fenster „Save file“. Geht auch das nicht, bleibt
  der Text zum Kopieren.
- Bis zur Wahl des Schiffs speichert ein neues Spiel nichts. Sonst fehlte nach dem Schließen in dieser Zeit die Auswahl.

**Verworfen:** alles in einem Speicherbereich mit Vorsilben je Spiel (hätte jede Lese- und Schreibstelle geändert); Einfügen, das den laufenden
Stand ersetzt (zu leicht aus Versehen).

**Gelernt:** Die Browserprüfung fand drei Fehler, die beim Lesen nicht auffielen: Löschen ohne Wirkung (falsche Kennung), ein Bild, das ein zweiter Speichervorgang wieder
entfernte, und ein erstes Bild ohne Modulbilder, weil diese beim ersten Zeichnen noch laden.

**Offen:** Spielstand über die Cloud (auf Handy und Rechner derselbe) wäre im Artifact über die Freigabe `db` möglich.

## 2026-12-28 – Spielbarer Anfang „Der Angriff auf Zhin“ (Prototyp), Bildpakete, Film-Helfer gesichert

**Was:** Ein neues Spiel beginnt mit der Nachtwache über der Zhin-Werft statt mit fünf Sätzen Text. Man fliegt Wache Zwei, das
Tor nach Tharka geht auf, elf Xenon-Schiffe kommen in vier Schüben (4 N, 3 M, 3 P, 1 K). Dock 3 bricht auseinander, der Xenon K
schießt auf Dock 2, die Druckwelle trifft den eigenen Jäger. Danach treibt man still, die Xenon fliegen ohne einen Schuss
nach Süden weiter. Es folgen die Szene „Elf Wochen später“ und die Schiffswahl. Dauer je nach Spielweise 2:20 bis 2:50.
Jederzeit überspringbar, später im Kampf-Simulator unter „Geschichte“ wieder spielbar.

**Warum:** Der Nutzer wünschte den Prototyp („Heute erzählen Bilder vom Angriff auf Zhin. Künftig spielst du ihn.“).

**Weg:**
- `src/minigames/prolog.ts` führt nur Regie, geflogen wird im normalen Kampf. Das Drehbuch ist ein Generator: Jedes `yield` wartet
  eine Zeit oder eine Bedingung ab. Dadurch liest es sich von oben nach unten wie eine Szene.
- Niemand scheitert: Hülle des Jägers und der Werft fallen nicht unter einen Mindestwert, jeder Schub endet auch von allein.
  Gezählt werden nur eigene Abschüsse (0 bis 10), nicht die der Werfttürme. Kerra nennt die Zahl in der Szene danach.
- Auf dem Schirm bleibt nur, was ein Neuling braucht. Zoom, Sicht, Halten, Feuerart, Magazin und Punkte sind weg. Einzige Hilfe:
  zwei gestrichelte Kreise für die Daumen, die beim ersten Berühren verschwinden.
- Der Xenon K ist rund 2000 Punkte lang, nicht 900 wie im Entwurf angenommen. Er ragte bis über Dock 2. Deshalb liegt
  das Tor jetzt weiter weg, und er bleibt mit Abstand stehen.
- Der Schuss auf Dock 2 war anfangs oft nicht zu sehen, weil man woanders flog. Jetzt fährt die Kamera dafür hin.
- Torwirbel: halb durchsichtig wirkte er milchig. Jetzt dunkelrot eingefärbt, hell nur beim Durchflug.
- Kapitel 1 lässt die Comic-Seite „Vor elf Wochen“ weg, wenn man den Angriff selbst gespielt hat.

**Artifact-Grenzen:** 125 Kampfbilder liegen jetzt unverändert in wenigen Paketen, die WAV-Klänge verlustfrei gepackt. Das Packskript
nennt die Reserve und lässt im Notfall zuerst die bewegten Titelbilder weg. Verworfen: Titelschleifen stärker packen (28 %
kleiner, aber messbar schlechter). Alles Weitere in `docs/artifact.md`.

**Sicherung:** Das Projekt lag vollständig auf GitHub. Es fehlten nur Helfer für die Filme; die liegen jetzt in `scripts/trailer/hilfe`,
die Anleitung in `scripts/trailer/LIESMICH.md`.

**Gelernt:** Prüfbilder zu festen Zeiten taugen nicht, wenn der Ablauf vom Spielen abhängt. `prolog-shot.mjs` fotografiert deshalb
Momente („elftes Schiff da“, „Dock 2 fällt“) und hält das Spiel dabei an.
Bilder aus Paketen dürfen nicht nur im fertigen Seitentext ersetzt werden: Die Oberfläche baut sich beim Auffrischen neu auf und
setzt dann wieder die Adresse der Einzeldatei ein. Seitdem liefert `spriteUrl` selbst die entnommene Adresse.

**Geprüft:** alle 888 Tests, 21 Browserprüfungen, danach für den Bildfehler noch Paketprüfung, Hangar, Raptor, Kulissen, Prolog.
Der Ton im Prolog ist eingebaut, aber nicht angehört. Artifact: 371 von 511 Dateien, 250,6 von 256 MiB.

## 2026-12-27 – Trailer drehen sich auf dem hochkant gehaltenen Handy

**Wunsch:** Die meisten Trailer sind im Querformat und waren hochkant nur ein schmaler Streifen. Sie sollen sich beim Abspielen von selbst drehen.
**Weg:** Der ganze Filmspieler (Bild, Laden, Regler, „Schließen“) liegt auf einer Bühne, die im Hochformat um 90 Grad gedreht wird. Verworfen: den Bildschirm
über den Browser quer zu sperren. Das kann das iPhone nicht, und die installierte App ist auf Hochformat festgelegt. Dreht sich der Bildschirm beim Kippen
selbst mit, steht die Bühne wieder normal. Am PC und beim Startfilm (Hochformat) dreht sich nichts.
**Eigene Ideen:** „Die Richtmaß“ und „Stille Fahrt“ haben Kinobalken fest im Bild; der Spieler vergrößert sie, bis nur diese Balken wegfallen. Kippt man das
Handy zur anderen Seite, dreht sich der Film mit (Lagesensor, nicht auf dem iPhone). Die Browserleiste verschwindet, solange der Film läuft.
**Gelernt:** Ein gedrehter Schieberegler braucht eigenes Rechnen beim Ziehen. `DeviceMotionEvent.requestPermission` gibt es auch in Chrome, daran lässt sich
kein iPhone erkennen. Geprüft in `scripts/filme-shot.mjs` (gedreht, andersherum, quer, Regler, Kinobalken, Hochformat-Film).
**Veröffentlicht** am 28.12.2026 auf Wunsch ohne weitere Prüfung.

## 2026-12-27 – Kampf-Simulator neu geordnet, Trailer im Spiel, eigener Trailer für die Wellen
**Was:** Der Reiter „Kampf“ zeigt oben drei große Bilder: Wellen, Schweres Gefecht, Stille Fahrt. Jedes führt auf eine eigene Seite mit allem, was dazu
gehört. „Wellen“ hat die Reiter „Endlos“ und „Einsätze“, „Schweres Gefecht“ die Reiter „Einzelgefecht“, „Die Jagd“ und „Dein Schiff“. Jeder Gegner,
jeder Einsatz und jedes Jagdziel hat ein eigenes Bild. Oben auf jeder Seite läuft ein stummer Ausschnitt aus dem passenden Trailer, daneben ein Knopf
für den ganzen Film. Am Ende führt der Film ins Spiel: „Fünf Gegner“ zur Gegnerwahl, „Welle um Welle“ zum Startknopf, „Die Richtmaß“ auf die Jagdkarte.
Ganz unten im Reiter stehen alle fünf Filme. Der Rekord im Endlosmodus nennt jetzt die erreichte Welle.
**Warum:** Wünsche des Nutzers: „Die Wellen Modi haben noch keinen eigenen Reiter und wirken etwas verstreut“, „Gleiche gilt für schwere Gefecht. Da ist
auch noch kein schönes Vorschaubild“, dazu die Freigabe für die Trailer im Spiel und ein eigener Trailer für die Wellen.
**Weg:** `src/ui/battleView.ts` (Seiten und Karten), `src/ui/films.ts` (Titelbilder, Filmliste, Filmspieler), Bilder aus den Filmkulissen selbst
gerendert (`SC.k_…` in `scripts/trailer/fuenf/szenen.js` und `scripts/trailer/welle/szenen.js`), Schleifen mit `scripts/trailer/schleife.mjs`.
- *Laden:* Schleifen und Filme werden ganz geholt und erst dann abgespielt. Safari fragt sonst nach Teilstücken, die der Zwischenspeicher der App nicht
  liefern kann. Ein einmal gesehener Film bleibt so auf dem Gerät. Im Claude-Artifact gibt es keine Filme, nur die bewegten Titelbilder.
- *Neuaufbau der Seite:* Das Spiel gleicht bei jedem Aufbau alle Angaben im HTML ab. Adresse und Zustand der Schleifen müssen deshalb im HTML stehen,
  sonst springt das Bild bei jedem Tippen zurück.
**Trailer „Welle um Welle“** (`scripts/trailer/welle/`, 115 Sekunden): sieht aus wie ein japanischer Holzdruck. Die Gegner sind eine Meereswoge aus
neuntausend Schiffen, alles ist blau und weiß, nur das eigene Schiff ist rot. Eine gezeichnete Woge schwappt über die Schnitte, rote Stempel nennen die
Welle. Musik mit japanischen Trommeln, Shamisen und Flöte (144 Schläge). Am Ende: Untergang in Welle 27, Tippen auf „Nochmal“, wieder Welle 1.
**Gemessen (Trailer):** 2 760 Bilder, Gesamtlautstärke −12,8 LUFS, Spitze −1,5 dBFS. Die Kampfklänge liegen 1 bis 4 dB über der Musik. Gehört hat es hier
niemand, beurteilt ist es nur nach Messwerten. 52 der 115 Sekunden sind echtes Spiel.
**Nebenbei im Spiel verbessert:** Beim Aufnehmen der letzten Welle fiel auf, dass das eigene Schiff beim Untergang einfach verschwand und danach alles
stehen blieb. Jetzt brennt es kurz, zerbricht wie ein großer Gegner in glühende Teile (`ownDeath()` in `shooter.ts`), und Gegner und Schüsse fliegen
weiter, bis die Ergebniskarte kommt (`driftOn()`).
**Stolperstein:** Unter Volllast brauchte die Tonmischung länger als die Wartezeit im Skript und schrieb eine leere Datei. `ton.mjs` wartet jetzt 15 Minuten
und bricht danach mit einer Meldung ab.
**Geprüft:** `npm run build`, Tests `duel-zeichnen`, `survival`, `kampfseiten`, `logbook`, `minigames`; 13 Browserprüfungen. Zwei davon (Stille Fahrt, Kampf
bei 390 Punkten Breite) schlugen im gemeinsamen Lauf fehl, weil der Rechner überlastet war, und liefen einzeln durch. Die Zeitgrenze je Prüfung liegt
jetzt bei 15 statt 10 Minuten.
**Artifact voll:** Eine Version darf höchstens 256 MiB groß sein, mit den neuen Bildern waren es 269. 134 Klänge lagen mit 96 oder 192 kHz vor, das Spiel
rechnet sie beim Laden ohnehin auf 48 kHz herunter. `artifact-pack.mjs` packt sie jetzt gleich verlustfrei mit 48 kHz (16 MiB gespart, kein Bild
verkleinert). Stand jetzt 252 von 256 MiB: Vor den nächsten großen Bildern muss dort Platz geschaffen werden. Die Netlify-Fassung ist davon nicht betroffen.
**Trailer „Stille Fahrt“:** Die fertige Datei war verloren, der Film ist aus den Skripten neu gerechnet (2 188 Bilder, −12,3 LUFS). Dabei fehlte zuerst das
hochgerechnete Porträt `kerra-ernst.png`, das nicht im Projekt liegt (erzeugt mit RealESRGAN aus `src/assets/story/`). Die fertigen Filme liegen jetzt
alle in `public/filme/`, ein Test prüft, dass zu jedem Trailer-Knopf die Datei da ist.
**Veröffentlicht** am 27.12.2026 nach voller Prüfung (884 Tests, 43 Browserprüfungen). Netlify rechnet auch die Datenmenge ab (20 Credits je GB): Alle vier
neuen Trailer einmal ansehen kostet rund 4,5 Credits je Gerät, danach liegen sie im Zwischenspeicher, auch über neue Fassungen hinweg.
**Gelernt:** siehe Erkenntnis 0q.

## 2026-12-27 – Neuer Trailer „Schweres Gefecht – Fünf Gegner“ (103 Sekunden)
**Was:** Dritter Trailer, diesmal bewusst anders als die beiden davor: fünf Gegner in fünf Welten, jede mit eigener Farbe, Kameraführung und
Musikfarbe. Eis (Richtmaß, ruhige klare Bilder, Glasklänge), Schrott im orangen Staub (Letzte Rate, Verfolgung aus der Hand, verzerrte Gitarre
und Eisen), das Auge der Maschine (Xenon P, Rot und Schwarz, die Kamera ruckt in halben Sekunden, gerechnete Tonfolge), Kristallhöhle (Kha’ak,
Violett, Chor und rückwärts laufende Klänge), Gewitter (Senkblei, nur Blitze machen Licht, Trommeln und Orgel). Danach je ein Treffer für jeden
und alle fünf als Scherenschnitt vor einer Sonne. 28,5 Sekunden sind echtes Spiel.
**Warum:** Rückmeldung des Nutzers zum Trailer davor: „Ganz cool, aber das sieht zu ähnlich aus zu unserem anderen Trailern. Wir brauchen hier
mehr Varianz und Abwechslung“.
**Weg:** Eigener Ordner `scripts/trailer/fuenf/`, Werkzeuge weiter aus `scripts/trailer/stille/` (mit `TRAILER=fuenf` davor).
- *Aufbau:* beginnt im Spiel mit einer Nahaufnahme des rechten Sticks (Salve lädt, Schuss), nicht mit Weltraum und Funkspruch. Der Schuss fliegt
  durch alle fünf Welten. Jede Welt zeigt, was der Gegner Besonderes tut und was der Spieler dagegen macht, erst im Film, dann im Spiel.
- *Bild:* volles Bild ohne schwarze Balken. Die Namen der Gegner stehen als riesige Körper aus Eis, Rost, Stahl und Kristall in den Welten
  (`wort()` in `welt.js`), Text gibt es nur noch als eine ruhige Zeile unten. Nebel mit Tiefe, durch den Licht und Blitze fallen (`film.luft`,
  `blitz()`). Vom Kristallkampf im Spiel kippt die Kamera ohne Schnitt in den Film: `kipp.json` enthält die Lage der Schiffe im letzten Spielbild.
- *Musik* (`musik.py`): 120 statt 90 Schläge, ein Gedanke aus fünf Tönen (D–A–B–F–E), der in jeder Welt von anderen Instrumenten gespielt wird.
  Vor den fünf Treffern zwei Sekunden Stille. Beim dritten Treffer reißen Bild und Ton zusammen ab.
**Verworfen:** Name der Letzten Rate in zwei Zeilen (das Schiff verdeckte ihn); große Feuerkugel am Bruch (nur noch eine orange Fläche zu sehen);
Startszene mit dem Gegner auf Rammkurs (der Schuss war kaum zu sehen).
**Gemessen:** 2 484 Bilder, größere Helligkeitssprünge nur bei Blitzen und Einschlägen. Gesamtlautstärke −12,4 LUFS, Spitze −1,5 dBFS. In der ersten
Mischung übertönten die Klänge der Spielszenen die Musik um bis zu 9 dB; sie haben jetzt je Szene einen eigenen Pegel (`laut` in `ton.js`).
Gehört hat es hier niemand, beurteilt ist es nur nach Messwerten.
**Ablauf:** mit `TRAILER=fuenf` davor: `lauf.mjs` (Bilder, rund 45 Minuten mit drei Läufen), `klang.mjs`, die `g_*.json` ohne `-lage` zu `toene.json`
zusammenfassen, `schrift.mjs`, `ton.mjs`, `schnitt.mjs`.
**Gelernt:** siehe Erkenntnis 0k. Außerdem: Explosionen bei jedem Schiffstreffer in mehreren Bildern ansehen, nicht nur im letzten. In der Mitte der
Szene verdeckte der Feuerball die Letzte Rate vollständig.

## 2026-12-27 – Trailer „Schweres Gefecht“ mit eigener Musik (102 Sekunden)
**Was:** Zweiter Kinotrailer in der Machart von „Stille Fahrt“: 1920 × 1080, 24 Bilder je Sekunde, 76 Sekunden Film und 26 Sekunden Spiel.
Ein Zweikampf als Geschichte: Unsere Dragon trifft auf die Korvette Richtmaß, gewinnt die erste Salve, wird gerammt, steht wieder auf. Dann die
anderen Gegner mit ihrer Länge, der letzte Schlag, der Titel und ein Nachschlag mit HG-1 und dem Zerstörer Urmeter.
**Warum:** Wunsch des Nutzers („in dieser hochwertigen Qualität auch einen Trailer zum Schweren Gefecht … auch selbst passende Musik vollständig erstellen“).
**Weg:** Eigener Ordner `scripts/trailer/duell/`; Kulisse und Werkzeuge kommen aus `scripts/trailer/stille/` (dort `TRAILER=duell` davorsetzen).
- *Musik* (`musik.py` → `musik.ogg`): komplett selbst geschrieben, 38 Takte, 90 Schläge je Minute. Ein Schlag sind genau 16 Filmbilder, ein Takt 64;
  deshalb liegt jeder Schnitt ohne Rechnen auf dem Schlag. Zwei Gedanken: ein gleichmäßiges Ticken (die Richtmaß misst uns aus) und eine
  Cellomelodie (wir), die im Kampf Hörner, Geigen und Chor übernehmen. c-Moll, mit dem entscheidenden Einschlag d-Moll. Orchesterklänge:
  MuseScore General (MIT, darin Streicher aus VSCO 2 CE, CC0) und Fluid R3 (MIT) über fluidsynth. Ticken, tiefe Schläge, Hammer auf Stahl,
  Blech, Anstieg, Herzschlag und Hall sind selbst gerechnet (numpy, scipy). Neu rechnen: `python3 musik.py <arbeitsordner> <aus.wav>`.
- *Drehplan* (`plan.mjs`): Längen in Schlägen statt in Sekunden. Dreimal steht ein ganzer Schlag alles still, bevor es kracht.
- *Spielszenen* (`spiel.js`): Das echte Spiel, gesteuert vom Testspieler `tests/duelBot.ts`; die beiden Sticks zeigen seine Eingaben. Die Texte des
  Trailers stehen bei Spielszenen im unteren schwarzen Balken, damit sie nichts verdecken.
- *Ton* (`ton.js`): Das Spiel schreibt bei der Aufnahme mit, wann es welchen Klang spielt (`toene.json`). Dieselben Klänge werden danach mit der
  Tontechnik des Spiels gerechnet und genau dort eingesetzt. Klänge der Filmszenen liegen auf den Tönen der Musik.
- *Kulisse:* Xenon P ergänzt. Trümmerteile sind jetzt eckige Bleche mit glühendem Rand; vorher sahen sie aus der Nähe aus wie Papierschnipsel.

**Gemessen:** Musik je Teil von −43 bis −12 dB, Stimmung in allen Takten außer dem fast stummen ersten unter 15 Cent daneben. Wirkung der Klänge
gegenüber der Musik je Szene geprüft (`gesamt` gegen `Musik allein`): Die erste Mischung war in den Filmszenen bis zu 9 dB zu laut.
Gehört hat es hier niemand, beurteilt ist es nur nach Messwerten.
**Ablauf:** wie bei „Stille Fahrt“, jeweils mit `TRAILER=duell` davor. Nach der Aufnahme die `g_*.json` aus dem Bilderordner zu
`toene.json` zusammenfassen, dann `node ton.mjs`. Rechenzeit: rund 45 Minuten für 2 500 Bilder.
**Verworfen:** Titel in 158 Punkt (lief bis an den Rand); Schild und Ladeglühen so hell wie im ersten Trailer (man sah das Schiff darunter nicht mehr);
Feuerbälle in voller Größe direkt am Rumpf (der Bruch der Richtmaß war dahinter nicht zu sehen).
**Gelernt:** Erst die Musik schreiben, dann schneiden: Wer beides selbst macht, braucht keine Schlagmarken mehr zu suchen. Und das Spiel weiß
am besten, wann etwas klingt; mitschreiben ist genauer als jede Schätzung.

## 2026-12-26 – Türme in Stille Fahrt so groß wie im Welleneinsatz, Breitseite mit echtem Nutzen
**Was:** Die Türme sitzen jetzt auf ihren Sockeln und haben dieselbe Größe wie im Welleneinsatz. Der Waran trägt Hetzer und Schlächter, bei der
Klapperschlange kommen die schweren Rohre unter den Schulterplatten hervor, Xenon P und Xenon K haben halb so große Türme wie vorher, beim
Brutschiff stehen sie auf dem Rumpf statt daneben. Mündungsfeuer entsteht an der Rohrspitze. Haltung „Breitseite“: Türme laden doppelt so
schnell nach.
**Warum:** Der Nutzer fand die Türme im neuen Modus zu groß. Beim Prüfen fiel auf, dass Breitseite in keiner Lage besser war.
**Weg:** Alle Schiffe beider Spielarten nebeneinander gezeichnet und die Verhältnisse gemessen. Beim Waran war das Turmbild falsch (Bosonenlanze
statt Schlächter, Bild 2,6-mal so groß), bei den Xenon der Halbmesser doppelt so groß. Größe kommt jetzt aus `SHIPS` des Welleneinsatzes. Der Xenon P
im Schweren Gefecht hatte denselben Fehler und ist mit behoben. Breitseite: 24 Starts je Lage gemessen, vorher und nachher.
**Gemessen (eigener Rumpf minus gegnerischer, Breitseite gegen Bug voraus):** drei Korvetten −0,17 → +0,08; zwei Korvetten und ein Wachboot
−0,03 → +0,04; eine Fregatte −0,34 → −0,01; Zerstörer −1,5 → −1,45 (dort bleibt sie falsch).
**Gelernt:** Der Test für die Breitseite war mit sechs Starts nur zufällig grün. Aussagen über Vorteile brauchen genug Starts und einen Abstand,
der größer ist als die Streuung.

## 2026-12-26 – Trailer „Stille Fahrt“ (65, zuletzt 91 Sekunden)
**Was:** Ein Kinotrailer für den Modus Stille Fahrt: 1920 × 1080, 24 Bilder je Sekunde, 65 Sekunden, mit Musik, Klängen und Schrift.
Drei Teile: allein im Dunkeln, planen und anschleichen, zuschlagen. Danach Titel und ein kurzer Nachschlag mit dem Xenon K.
**Warum:** Wunsch des Nutzers („Leg dich ins Zeug. Er soll episch werden“).
**Weg:** Eigener Ordner `scripts/trailer/stille/`, am Spiel selbst wurde nichts geändert.
- *Filmkulisse* (`film.js`, three.js): Aus den Draufsicht-Bildern werden räumliche Rümpfe. Die Höhe kommt aus dem Abstand zum Rand, dazu
  etwas Helligkeit. An steilen Seitenwänden wird das Bild quer aufgetragen, sonst zieht es Schlieren; dazu Fensterreihen für die Größe.
  Türme sitzen an den Stellen aus `CLASSES` und drehen sich. Himmel, Planeten, Feuer und Funken nutzen die Shader des Spiels.
- *Szenen* (`szenen.js`): rund zwanzig Einstellungen, jedes Bild hängt nur von der Zeit ab und lässt sich einzeln neu rechnen.
- *Spielszenen* (`spiel.js`): das echte Spiel mit eigener Uhr und festem Zufall, Bild für Bild aufgenommen (Handy quer, zweifache Schärfe).
- *Schnitt* (`plan.mjs`): alle Schnitte liegen auf den Schlägen von „Iron Armada“; der Einschlag der Musik bei 105,53 s fällt auf 32,03 s.
- *Ton* (`ton.js`): Musik, Spielklänge und selbst erzeugte Klänge (Suchton, Herzschlag, Anstieg, tiefe Schläge). Schüsse und Einschläge
  kommen aus denselben Listen wie das Bild (`klang.json`).
- Vorlagen vorher mit einem Hochrechnungsmodell (ESRGAN, liegt nicht im Repo) von 1 024–1 983 auf 4 096 Punkte vergrößert.

**Ablauf:** `node lauf.mjs <große bilder> <filmbilder> <schriften>` · `node schrift.mjs <schriftbilder> <schriften>` · `node ton.mjs <ton.wav>` ·
`node schnitt.mjs <filmbilder> <schriftbilder> <ton.wav> <trailer.mp4>`. Einzelne Szenen neu: ihre Bilder löschen, `lauf.mjs … --nur s11`.
**Verworfen:** Höhe stark aus der Helligkeit (Rümpfe wirkten wie geschmolzen); Verdichter über dem ganzen Ton (alles gleich laut, die Stille
fehlte); eine Browserseite für alle Szenen (Speicher lief voll).
**Gemessen:** 3 bis 5 s je Bild auf vier Kernen, drei Läufe nebeneinander schaffen etwa 55 Bilder je Minute.
**Zweite Fassung (Rückmeldung des Nutzers: Modelle unförmig, Türme zu groß, mehr Spielszenen):** Spielszenen von 9 auf 24 Sekunden, viele davon
Nahaufnahmen ohne Anzeigen. Rümpfe nicht mehr aufgeblasen, sondern gestuft: schräge Kante, flaches Deck, zwei Aufbauten. Der Xenon K brauchte
matteres Metall und Licht von vorn, sonst sah er aus wie ein Felsbrocken. Türme kommen jetzt aus den berichtigten Spieldaten.
**Dritte Fassung (Rückmeldung: hektisch und abgeschnitten, Spielszenen hatten Filmszenen ersetzt):** 91 statt 65 Sekunden. Alle Filmszenen haben
wieder die Länge der ersten Fassung, die Spielszenen kommen zusätzlich dazu (29 Sekunden). Weiche Überblendungen im ruhigen Teil, harte Schnitte erst im
Kampf. Der Befehlshaber der Hegemonie tritt zweimal auf: vor den Umrissen seiner Leute (das Licht geht hinter ihm an) und am Kartentisch vor den drei
Riesen. Seine Bilder werden nur mit Licht, Rauch, Funken und Kamerafahrt bewegt, das Gesicht bleibt unangetastet.
Die Schrift rechnet mit mehreren Läufen nebeneinander (`PORT=…`, je Lauf eigene Bildnummern) viermal so schnell.
**Gelernt:** Erst jedes achte Bild rechnen und ansehen, dann den Rest. Fehlte bei den ersten Bildern Licht, lag es nicht an der Lampe: Die
Oberseiten zeigten nach innen. Nahaufnahmen aus dem Spiel sind oft schöner als nachgebaute Modelle, also zuerst dort suchen. Und helle Effekte wirken nur, wenn man den Rumpf darunter noch sieht.
Neue Szenen brauchen eigene Zeit: Wer sie in vorhandene hineinschneidet, macht beide kurz und den Film hektisch.

## 2026-12-26 – Stille Fahrt: Route frei zeichnen

**Was:** Finger kurz auf die Karte halten, dann ziehen: Die Linie wird zur Route. Geht auch direkt am Schiff (es wird dabei ausgewählt), am Ende einer Route
(verlängert sie) und über „Zeichnen“ im Fahrtrad. Gleich losziehen verschiebt weiter die Karte. Beim Zeichnen steht die Karte still, rückt am Rand nach, und die
Zeit läuft mit 30 %. Ein zweiter Finger bricht ab.
**Warum:** Wunsch des Nutzers. Das Ziehen vom Schiff aus gab es schon, aber niemand findet es, und bei voller Fahrt lag die Dragon bis zu 1,6 km neben der Linie.
**Weg:** Halten statt eigener Modus, weil es ohne Umschalten auskommt; ein Ring am Finger zeigt es an. `route.ts` glättet Zacken bis etwa 260 m weg und
rechnet das Tempo je Kurve über 650 m davor und dahinter; `sim.ts` zielt ein Stück voraus.
**Verworfen:** jedem Punkt genau folgen (bremst bei jedem Zittern, Einwand des Nutzers); Kurven fast ungebremst fahren (die Schiffe tragen hinaus, schaukeln sich
auf und brauchen länger: Waran 338 statt 240 s).
**Gemessen:** Schlangenlinie bei voller Fahrt, Dragon 238 → 136 s, Waran 763 → 240 s, im Mittel gut 100 m neben der Linie. Zackige Linie so schnell wie eine gerade.
Die angezeigte Fahrzeit stimmt jetzt auf rund 10 %.

## 2026-12-26 – Stille Fahrt: kleine Schiffe deutlich schneller

**Was:** Dragon 250 statt 175 m/s, Cobra 225 statt 155, Waran 155 statt 130. Alle drei drehen auch schneller. Klapperschlange unverändert.
**Warum:** Wunsch des Nutzers. Die kleinen Schiffe fühlten sich fast so träge an wie die großen.
**Weg:** Obergrenze ist der Torpedo mit 330 m/s: Auch mit aller Energie auf dem Antrieb (Faktor 1,3) bleibt die Dragon mit 325 m/s knapp darunter, sonst hängt sie jeden ab.
**Gemessen:** Dragon und Cobra, acht Starts je Einsatz auf Stufe 2 und 4: Siege gleich oder etwas häufiger, etwa die Hälfte der Einsätze 10 bis 30 % kürzer. Ausreißer: „Kein Schuss“ (mit zwei statt wie im Spiel einem Schiff gemessen) von 0 auf 7 Siege.

## 2026-12-26 – Stille Fahrt: Weiterspielen, Rückblick, Kameramomente, Angriffsplan, Kommandanten, fremde Völker

**Was:** Ein angefangener Einsatz bleibt gespeichert und geht nach dem Schließen genau dort weiter. Nach dem Einsatz zeigt ein Rückblick beide Seiten
auf einer Karte mit Zeitleiste; einzelne Einsätze lassen sich ab jeder Stelle neu versuchen (ohne Wertung). Salven, Einschläge und Untergänge laufen als
Kameramomente. Auf die Kurslinie tippen setzt einen Wegpunkt mit Befehlen (Fahrstufe, Gefecht, Torpedos, gemeinsam losschlagen). Fällt eine Turmgruppe
aus, reißt ein Turm ab und bleibt weg. 14 Kommandanten der Hegemonie haben je eine Gewohnheit und merken sich im Feldzug, womit man sie getroffen hat.
Felder und Wolken treiben, Wracks geben Deckung. Drei neue Einsätze gegen Xenon, Kha’ak und Piraten.

**Warum:** Der Nutzer hat der vorgeschlagenen Reihenfolge zugestimmt, mit einer Sorge: Kamerafahrten dürfen nicht unübersichtlich werden und kein Nachteil
sein, wenn währenddessen ein Gegner angreift.

**Weg:**
- *Grundlage:* Die Regeln rechnen immer mit 0,05 s (`befehle.ts`, `STEP`), das Bild liegt zwischen zwei Schritten (`between()` in `game.ts`). Jeder
  Befehl geht durch `apply()` und wird mit der Schrittnummer mitgeschrieben. Einsatz, Startwert und Befehle genügen, um alles nachzurechnen. Eine Prüfzahl
  zeigt, ob sich die Regeln seit dem Speichern geändert haben; dann beginnt der Einsatz neu, statt falsch weiterzulaufen.
- *Kameramomente (`kino.ts`):* Das ganze Bild gibt es nur, solange kein anderer Gegner in Reichweite kämpft, keine Salve und kein Torpedo auf uns
  gerichtet ist und kein Finger auf der Karte liegt. Dann läuft die Zeit mit 14 %, Feuer und Trümmer schneller (`fx`), sonst zerbricht das Schiff nie im
  Bild. Sonst ein Fenster an der Stelle der Zielkarte. Wird es gefährlich, schrumpft das große Bild von selbst.
- *Gemeinsam losschlagen:* Der Zeitpunkt richtet sich nach dem Langsamsten (Torpedolaufzeit, Hochfahren, Anfahrt, Geschossflug); im Test treffen beide
  Schiffe auf wenige Sekunden zugleich.
- *Fremde Völker (`fremde.ts`):* je eine andere Regel in `seenR`. Xenon: Strom. Kha’ak: Bewegung gegenüber dem Raum ringsum. Piraten: stellen sich als Wracks tot.

**Verworfen:** Zustand als Ganzes speichern (viele Querverweise, bei jeder neuen Eigenschaft fehleranfällig); Kamerafahrt mit normaler Zeit (genau die
Sorge des Nutzers); Trümmer als neue Felder (sahen nicht nach Schiff aus).

**Gemessen:** Testspieler auf Stufe 2 und 4 vor und nach den Kommandanten fast gleich (Senkblei auf Stufe 4 etwas schwerer). Neue Einsätze über fünf
Stufen: Drei Kerne 6, 6, 3, 1, 1 von 8, Nest 8 von 8 bei sinkendem Rumpf, Zollgebiet 8, 8, 8, 7, 7 von 8.

**Gelernt:** siehe 0n und 0o. Der erste Vergleich „mitgeschrieben gegen nachgerechnet“ schlug fehl, weil die Zufallsereignisse mitzählten, in welchem
Bild ein Befehl ankam. Ohne diesen Test wäre das erst beim Spieler aufgefallen.

**Offen:** Einsätze von der Sektorkarte lassen sich nicht ablegen, weil die Lage im Sektor weiterläuft. Porträts der Kommandanten fehlen (`kommandant-<name>`
in `src/assets/story` wird von selbst benutzt). Fremde Völker gibt es bisher nur als einzelne Einsätze, nicht im Feldzug.

## 2026-12-26 – Stille Fahrt: freies Spielfeld, Auswahlrad
**Was:** Oben stehen nur noch kleine Nachrichten (links Auftrag und Funk, rechts das Ziel), unten ein schmales Band aus Instrument, Schiffen, Zeit und fünf Knöpfen;
die Mitte gehört der Karte. Alles Weitere klappt erst auf Tippen auf. Ein halbes **Auswahlrad** steigt vom unteren Rand auf, für alle Systeme an derselben Stelle:
Tippen auf die Geschwindigkeit öffnet die Fahrstufen, die Knöpfe öffnen Haltung, Waffen, Technik und Signale. Man tippt ein Feld an oder zieht vom Knopf aufs Feld.
Zielkarte, Auftrag und Funk lassen sich auf- und zuklappen. Die Umrisse mehrerer Schiffe sind zu einem gemeinsamen Rand verbunden.
**Warum:** Der Nutzer sah zu wenig vom Spielfeld; vor allem der Funk, die Zielkarte und drei übereinanderliegende Kreise verdeckten zu viel.
**Weg:** Das alte Bedienfeld nahm mit Leiste und Instrument gut ein Drittel der Höhe ein, mit Funkspruch fast die Hälfte (am Bild des Nutzers gemessen), das neue Band 13 bis 15 %. Lange Funksprüche werden in Stücke von höchstens
zwei bis drei kleinen Zeilen geteilt (`funkzeile.ts`), die ganzen Texte stehen im aufgeklappten Funkbuch. Gemeinsamer Rand: Jeder Bereich ist von seinem Schiff aus
sternförmig, deshalb genügt je Punkt ein Blick in die Reichweitentabelle der anderen (`rim` in `game.ts`), kein Flächenrechnen.
**Verworfen:** Ein eigenes Rad an jedem Knopf (am Bildrand wäre es abgeschnitten, und der Daumen müsste jedes Mal woanders suchen) und runde Satellitenknöpfe ohne
Beschriftung in der Ecke (platzsparend, aber man muss die Zeichen erst lernen).
**Gelernt:** Tippen zählt erst beim Loslassen, und das Feld unter dem Finger wird neu gesucht. Sonst verschluckt ein neu gezeichnetes Rad die Berührung.

## 2026-12-26 – Stille Fahrt: Kämpfe mit Entscheidungen, lebendige Suche, Feldzug
**Was:** Vier Dinge zugleich.
1. *Kämpfe:* Schiffe der Hegemonie laden ihre Hauptkanonen sichtbar (vier bis acht Sekunden) und legen das Ziel vorher fest; ein rotes Zielfeld mit
   Countdown zeigt es. Dagegen helfen Ausweichen, Schild bündeln, Mond, Treffer am Bug oder ein Torpedo. Ein gebündelter Schild hält auf einer Seite dreimal
   so viel aus, jeder Treffer zehrt aber an allen vier Vorräten, die anderen Seiten sind offen, und leer bricht er für 14 Sekunden zusammen. Neu sind auch
   „Ans Heck hängen“, die schwere Salve und der Überraschungstreffer, der ein Bauteil nach Wahl ausschaltet.
2. *Anzeige:* Der Aufklärungsbereich wird auf der Karte hell, hinter Monden, Feldern und Wolken liegt ein schraffierter Schatten; der Umriss des eigenen
   Signals hat dieselben Dellen. Ein rundes Instrument zeigt Tempo, Treibrichtung, Gegner ringsum und die Schildseiten zum Antippen.
3. *Suche:* Fundstellen (Wrack, Falle, Relais, Rettungsboot, Behälter) und eine Regie, die nach 25 bis 40 Sekunden Ruhe etwas passieren lässt
   (`regie.ts`): abgefangene Strecken mit Uhrzeiten, Sonnensturm, vorbeifahrender Händler als Versteck, horchendes Wachboot, Kursänderung.
4. *Feldzug:* sechs Einsätze über neun Tage mit denselben Schiffen, Schäden, Ausbauten, Erfahrung, Zeitdruck und Folgen (`feldzug.ts`).
**Warum:** Frage des Nutzers nach der nächsten Stufe, dazu seine Wünsche: Energie aller Schilde auf eine Seite, sichtbarer Schatten, Geschwindigkeit auch beim
Treiben. Messung vorher: In 55 bis 87 % der Zeit passierte nichts Neues, und die meisten Befehle änderten am Ausgang nichts (Breitseite gewann nie).
**Weg:** Erst eine Tafel „Befehl × Lage“ gemessen, dann die Regeln geändert, bis jeder Befehl in mindestens einer Lage der beste ist
(`tests/stille-befehle.test.ts`). Signale laufen jetzt über einen Weg: Felder und Wolken verlängern ihn, statt Zahlen am Schiff zu verkleinern. Dadurch entstehen
Schatten von selbst, und Regel und Bild zeigen dasselbe. Der Schatten ist eine kleine Fläche auf der Grafikkarte aus Dreiecksfächern.
**Verworfen:** Gebündelter Schild mit günstigeren Treffern: Beide Seiten standen sich minutenlang gegenüber, ohne dass etwas zerbrach. Jetzt kostet jeder Treffer
etwas mehr als normal, dafür zahlen alle vier Seiten. Größere Schilde insgesamt: machten Kämpfe nur länger.
**Fehler gefunden:** Gefechtsbereite Schiffe verloren ihr Ziel auf Kampfentfernung immer wieder und schossen nur ein Drittel so oft wie gedacht. Endete ein Einsatz
durch eine Antwort oder „Einsatz beenden“, blieb das Spiel stehen, weil nach dem Ende niemand mehr die Ereignisse abholte (steckte schon in der ersten Fassung).
**Gemessen:** Längste Pause ohne Ereignis 39 bis 90 statt 71 bis 234 Sekunden. Überraschungstreffer auf den Schildgenerator: aus 0 von 12 Siegen werden 9 von 12.
Feldzug mit Testspieler: Stufe 1 und 2 immer gewonnen, Stufe 3 zwei von drei, Stufe 4 einer von drei.
**Offen:** Messung auf dem Gerät des Nutzers; Bilder für Tevka, Dravo und die Schiffsführungen des Feldzugs.

## 2026-12-26 – Stille Fahrt als vollständiger Modus
**Was:** Aus der ersten Fassung (ein Einsatz, Ende mit der ersten Salve) ist ein ganzer Modus geworden: sechs Einsätze mit eigener Karte, Besprechung mit
Porträts, Funk, Entscheidungen und Nachspiel, dazu die freie Jagd. Man führt bis zu drei Schiffe nur mit Befehlen: Kurs, Fahrstufe, Haltung, Abstand, Ziel und
Bauteil, einzelne Waffen, Energie, Reparatur, Torpedos, Scan, Sonde, Täuschkörper. Gekämpft wird auf drei bis acht Kilometer mit sichtbaren Geschossen,
Schildseiten, Bränden und zerbrechenden Schiffen. Von der Sektorkarte aus geht es mit den echten Schiffen, Schäden bleiben.
**Warum:** Der Nutzer fand die erste Fassung „sehr unfertig und rudimentär“ und wollte den fertigen Modus testen, nicht Einzelschritte.
**Weg:** Die alte Fassung ist ganz ersetzt. Regeln beider Seiten laufen über denselben Code, die Einsätze sind nur Daten und Ereignisse. Die Szene rechnet eine
eigene WebGL-Ebene (Himmel, Planeten, Relieflicht aus den Schiffsbildern, Leuchten in hoher Helligkeit, Fernrohr als zweiter Durchgang). Das Bedienfeld ist HTML
und ändert nur, was sich geändert hat. Ausgeglichen mit einem Testspieler, der nur Befehle gibt.
**Verworfen:** Schiffe im echten Maßstab: Auf fünf Kilometer waren sie wenige Bildpunkte groß. Jetzt haben sie in der Spielwelt eine größere Länge, mit der auch die
Treffer rechnen; Bild und Regel passen dadurch zusammen. Angreifen während einer laufenden Fahrt ließ das Schiff am Ziel liegen, ohne sich zum Gegner zu drehen;
jetzt nimmt es von selbst die Haltung „Bug zum Gegner“ ein.
**Gelernt:** Ein Testspieler, der nur Befehle gibt, findet Bedienfallen, die ein geübter Mensch umgeht. Shader vor dem Abgeben auf Stellen prüfen, die nur der
Testbrowser verzeiht (siehe Erkenntnis 0j).
**Offen:** Auf dem Gerät des Nutzers messen (Messanzeige: fünfmal auf den Titel tippen). Bilder für Tevka, Dravo und die Kommandanten fehlen noch.

## 2026-12-25 – „Stille Fahrt“, Schritt 1: Suchen und Anschleichen
**Was:** Neuer Modus im Simulator. Man kommandiert ein schweres Schiff (Dragon, Cobra, Waran, Klapperschlange) in einem Raum von 50 Kilometern:
Kurs antippen oder Strecke zeichnen, vier Fahrstufen, Scan, drei Sonden, Zeitraffer. Ein Ring zeigt, wie weit man zu bemerken ist. Ziel
ist, unbemerkt auf Kanonenreichweite an die Senkblei heranzukommen. Dann fliegt die erste Salve, zu sehen im Fernrohrbild.
**Warum:** Wunsch des Nutzers nach einem Modus wie Falling Frontier: suchen, anschleichen, große Entfernungen, langsam und schwer. Während
des Baus kam dazu: kommandieren statt selbst steuern. Der geplante Übergang ins Schwere Gefecht mit Sticks ist deshalb entfallen.
**Weg:** Regeln ohne Bild in `stealthSim.ts`, Bild und Befehle in `stealth.ts`. Alle folgen derselben Regel: Wer im Ring eines Schiffs ist und
freie Sicht hat, bemerkt es. Zwei Testspieler (`tests/stealthBot.ts`), einer schleicht, einer stürmt los. Gemessen und geändert:
Streifen ließen einen nach dem ersten Echo nie wieder los (über 900 Alarme in 16 Runden), jetzt wirft ein kaltes Schiff nur halb so weit
ein Echo; die still liegende Senkblei war praktisch nicht zu erkennen, jetzt hört man beim Betanken die Pumpen; schwere Schiffe waren zu
laut, dafür schießen sie weiter. Stand: Schleicher auf Stufe 1 in 5 (Klapperschlange) bis 16 (Dragon) von 20 Runden, Stürmer fast nie.
Verworfen: das Bild „Finsternis“ als Himmel, weil seine Asteroiden wie echte Felder aussahen.
**Gelernt:** Bei Schleichspielen zuerst prüfen, ob man nach dem Entdecken wieder entkommen kann.
**Nachtrag (gleicher Tag):** Beim Aussetzen einer Sonde blieb das Spiel stehen: Der Pulsring bekam bei negativen Koordinaten einen negativen Radius,
das wirft im Browser einen Fehler. Die Browserprüfung hatte nie eine Sonde ausgesetzt. Jetzt tut sie es, und `tests/stealth-zeichnen.test.ts`
spielt zwölf Einsätze und prüft jede gezeichnete Form. Regel: Bei jedem neuen Modus muss die Prüfung jeden Knopf einmal drücken.
Wortwahl auf Wunsch des Nutzers: „Signal“ statt „Geräusch“, entsprechend auch „starkes Signal“ statt „laut“.
**Offen:** Ob es Spaß macht, entscheidet der Nutzer am Gerät. Danach Fernkampf mit Befehlen, dann mehrere Schiffe.

## 2026-12-25 – Gegnerische Türme feuern durchgehend und weiter, Geschosse bleiben langsam
**Was:** Die Türme der Gegner schießen jetzt das ganze Gefecht hindurch und so weit wie die eigenen, Breitseiten kommen auch aus
größerer Entfernung. Gegen große Schiffe feuert jeder ihrer Türme zweimal. Das höhere Geschosstempo vom selben Tag ist wieder weg.
**Warum:** Wunsch des Nutzers: Langsame Geschosse über weite Strecken lassen die Schiffe größer wirken, und es soll ausgeglichen sein.
**Weg:** Beim Nachmessen fiel auf, dass gegnerische Türme kaum schossen (18 Geschosse je Gefecht). Ursache war ein doppeltes
Ausrufezeichen in `battery()`: Sie feuerten nur in den Pausen nach einem Angriff statt während des Gefechts, seit dem 22.12. Nach der
Korrektur gewann der Testspieler mit Dragon und Cobra nur noch halb so oft gegen die Senkblei. Weniger Schaden half kaum, denn schuld
war der Schild: Jeder kleine Treffer setzte die Wartezeit bis zum Nachladen zurück. Turmtreffer der Gegner tun das jetzt nicht mehr.
Danach Siege und Resthülle wie vorher (Dragon–Senkblei 17 von 20, Waran–Senkblei 18 von 20 bei 58 %).
**Gelernt:** Das Protokoll sagte „feuert durchgehend“, der Test zählte aber nur Angriffe. Was im Protokoll steht, auch im Test prüfen:
Es gibt jetzt einen für die Turmschüsse der Gegner. Viele kleine Treffer wirken anders als wenige große, sie halten den Schild unten.

## 2026-12-25 – Türme reichen bis zum Gegner
**Was:** Im Schweren Gefecht wächst die Reichweite der eigenen Türme mit der Größe beider Schiffe. Bei langen Schiffen helfen auch die Türme am anderen Ende gegen Torpedos und Jäger.
**Warum:** Rückmeldung des Nutzers: „Die Türme feuern zu kurz. Besonders bei größeren Schiffen fällt das auf.“
**Weg:** Gemessen: Die Reichweite war fest (480 Punkte), der Abstand der Schiffe wuchs aber mit ihrer Länge. Hecktürme der
Klapperschlange waren 100 % der Zeit außer Reichweite, die des Waran 96 %, Türme der Dragon 24 %. Jetzt 15 %, 0 % und 9 %. Im
Wellenmodus sind die Reichweiten eigenständig und groß genug, dort nichts geändert.
**Gelernt:** Bei jedem neuen, größeren Schiff nachmessen, ob feste Entfernungen noch passen. Beim Testspieler war das schon einmal
der Fehler, bei den Türmen ist es niemandem aufgefallen.

## 2026-12-23 – Aufgaben je Schiff, 14 neue Fähigkeiten, Bemalung
**Was:** Jedes der sieben Schiffe des Schweren Gefechts hat zwei Aufgaben. Jede geschaffte Aufgabe bringt eine neue Fähigkeit,
die man im Gefechtshangar statt der bisherigen einbaut: Mamba Trugbild und Antrieb aus, Balaur Kehrtwende und Rammsporn,
Chimera Auffangen und Brandladung, Dragon Bohr- und Streutorpedo, Cobra Punktfeuer und Sperrfeuer, Waran Fanghaken und
Abpraller, Klapperschlange Druckwelle und Bugstrahl. Mit den Sternen eines Schiffs kommen Bemalungen (10, 25, 50, 90 Sterne)
samt eigener Farbe des Triebwerksfeuers; für jedes besiegte Großschiff steht ein Strich am Rumpf.
**Warum:** Wunsch des Nutzers: freischaltbare Inhalte auf Grundlage des Flugbuchs, Fähigkeiten und Aussehen, auch auf der Karte.
**Weg:** Nichts Bisheriges wird gesperrt. Aufgaben in `duelQuests.ts`, Wirkung in `duelTricks.ts` (fest eingehängt in `duelSim.ts`),
Bild und Ton in `duelTrickView.ts`. Die Wahl steht in der Ausrüstung des Schiffs (`DuelGear.special`), dadurch gilt sie ohne
weiteres auch in der Jagd und in Schweren Gefechten auf der Karte. Bemalt wird das Schiffsbild selbst (`shipLook.ts`, einmal
je Aussehen, Licht und Schatten bleiben), `shipArt.ts` gibt es an Karte, Hangar und alle Kämpfe weiter.
Mit dem Testspieler eingestellt: Senkblei mit der Mamba ging auf Stufe 2 nie, deshalb ab Stufe 1. „Nur mit den Türmen gewinnen“
(Cobra) war in 24 Versuchen nicht zu schaffen und ist ersetzt. „Auffangen“ brauchte zuerst mehr Wucht für die Folgesalve.
**Gelernt:** Aufgaben vor dem Einbau mit dem Testspieler durchspielen: Vier von vierzehn schaffte er in der ersten Fassung kein einziges Mal, obwohl sie machbar klangen.
**Offen:** Im Welleneinsatz gelten die neuen Fähigkeiten nicht, dort haben die Schiffe andere. Starke Einzelgegner mit Namen und
Schiffsgeschichten sind besprochen, aber noch nicht gebaut.

## 2026-12-23 – Verständlicher schreiben
**Was:** Schwer verständliche Wörter im Flugbuch und in der Jagd ersetzt („aufgebracht“ → „Gegner hat aufgegeben“, „Vorn:“ →
„Bestes Schiff:“). Regel für verständliches Deutsch in `CLAUDE.md`.
**Warum:** Der Nutzer versteht viele Formulierungen nicht, Beispiele: „Bring die Senkblei auf“, „Wer eine Seite schlägt“.
**Gelernt:** Seemannssprache und verkürzte Sätze klingen für den Schreiber genau, für den Leser nicht. Ausschreiben.
**Offen:** Die übrigen Spieltexte sind noch nicht auf Verständlichkeit durchgesehen.

## 2026-12-23 – Flugbuch und Sterne je Schiff
**Was:** Neues Flugbuch (Simulator, Reiter Kampf): je Schiff Rang, Sterne, Flüge und jeder Einsatz, jedes Schwere Gefecht
und jede Jagd Stufe für Stufe, mit Ausgang (aufgebracht, zerstört, freigekauft …), Resthülle und Datum. Umschaltbar auf
„Nach Einsatz“. Die Sterne an den Stufenknöpfen gelten für das gewählte Schiff, beim Schweren Gefecht auch für den
gewählten Gegner. Hat ein anderes Schiff mehr geschafft, stehen dessen Sterne als Umriss da. Der Endbildschirm nennt den
ersten Erfolg, mehr Sterne und einen neuen Rang.
**Warum:** Wunsch des Nutzers („mit welchem Schiff wir welche Mission wie abgeschlossen haben“).
**Weg:** Eigener Speicher (`logbook.ts`) neben den Bestwerten: `records.ts` kennt weder Schiff noch Gegner und schaltet weiter
für alle Schiffe zusammen Stufe 4 und 5 frei, sonst müsste man sie mit jedem Schiff neu verdienen. Alte Ergebnisse lassen sich
keinem Schiff zuordnen; sie erscheinen als Umriss mit „Vor dem Flugbuch“ statt erfundener Einträge. Die Schiffe stehen als
Raster, nicht als Wischleiste (in der Jagd war dort die Klapperschlange versteckt).
**Gelernt:** Ergebnisse gleich mit allem speichern, wonach man später fragen könnte (Schiff, Gegner, Ausgang). Nachträglich
ist es verloren.

## 2026-12-23 – Türme und Module einzeln zerstörbar, Reparaturtrupps
**Was:** Im Schweren Gefecht hat jeder Turm eine eigene Hülle und fällt für sich aus, bei großen Schiffen auch jedes Triebwerk, jede
Startbucht, jeder Schildgenerator und jeder Drillingsturm. Ein gesprengtes Teil reißt den Rumpf mit auf (40 % seiner Hülle).
Der Gegner flickt: Korvetten einen Schaden zugleich, die Senkblei zwei, Zerstörer und Träger drei, der Antrieb bekommt immer
einen eigenen Trupp. Erste Reparatur eines Turms 28 s, eines Moduls 40 s (Stufe 3), jede weitere desselben Teils dauert
1,55-mal so lang, und es hält danach weniger. Eigene Türme flickt die Maschine nebenher, einen nach dem anderen, eigene Module brauchen
weiter Flicksätze. Mit jedem Turm fehlt auch sein Feuer: Breitseite und Feuerwalze bekommen Lücken.
**Warum:** Nutzer: „Kämpfe vertiefen, zerstörbare Module und Türme wie im Wellenmodus … werden nach einer Zeit wieder repariert,
möglicherweise immer länger.“
**Weg:** Neue Datei `duelParts.ts`: Ein System ist die Summe seiner Teile (Hülle als Getter und Setter), dadurch blieb alles, was nach ganzen
Systemen fragt (Entern, Jagd, Gedächtnis), unverändert. Notantrieb, einmaliges Flicken beim Absetzen und das Nachwachsen der Kha’ak sind
jetzt dieselbe Regel. Vorher/nachher gemessen (12 Gefechte je Paarung, Stufe 3): Dragon gegen Richtmaß 160 → 151 s, Waran gegen
Senkblei 113 → 128 s mit 70 → 76 % Resthülle, Klapperschlange gegen Urmeter 53 → 66 %. Erster Stand war 30 bis 60 % länger, weil Teile
zu zäh waren und den Rumpf nicht mitrissen.
**Gelernt:** Erst die Messung „mit und ohne gezieltes Ausschalten“ zeigte, dass sich das Zielen nicht lohnte: Die Angriffe verteilten ihre
Schüsse einfach auf die übrigen Türme. Eine neue Mechanik immer mit einem Testspieler prüfen, der sie nutzt, und einem, der es
nicht tut. Jetzt: Waran gegen Senkblei 2 272 → 1 618 erlittener Schaden, wenn er auf die Türme zielt.
**Nebenbei behoben:** Die Lichtbögen am zerstörten Antrieb lagen unter dem Schiffsbild und waren nie zu sehen.

## 2026-12-23 – Klapperschlange: Schultertürme wie im Welleneinsatz
**Was:** Die vier L-Türme der Klapperschlange sitzen im Schweren Gefecht nicht mehr obenauf. Ihre Rohre drehen sich wie im
Welleneinsatz unter den Schulterplatten hervor, nur in ihrem Bereich (25° nach innen bis 130 bzw. 140° nach außen), und feuern
aus der Rohrmündung. Im Hangar schwenken sie genauso. Der Schlächter passt dort nicht mehr hinein, er hat ein ganzes Gehäuse;
eingebaut ist jetzt die Bosonenlanze.
**Warum:** Nutzer: „Da hatten wir schon was gutes in unserem bisherigen Simulator ausgearbeitet.“
**Weg:** Lage, Schwenkbereich und Plattenumriss kommen aus derselben Quelle (`lMounts` in loadout.ts), nichts abgeschrieben. Stärke
unverändert (gegen Urmeter 12 von 12, 53 % Resthülle). Die beiden Riesen bleiben bis zum Finale im Simulator (kampagne.md).
**Gelernt:** Vor dem Übernehmen eines Schiffs nachsehen, was der Welleneinsatz für dieses Schiff schon Besonderes hat, nicht nur die
Sockelpunkte abschreiben.

## 2026-12-23 – Zwei Riesen der Hegemonie, drei eigene Schiffe
**Was:** Neue Gegner im Schweren Gefecht: der Zerstörer Urmeter (950 m, drei XL-Drillingstürme) und der Träger Reißbrett (1 050 m, das
größte Schiff der Hegemonie). Der Urmeter lädt seine Hauptsalve sichtbar in den Rohren und feuert neun Granaten auf drei
Punkte des Kurses. Der Träger startet Rotten aus den vier Buchten, bis das Startdeck ausfällt oder leer ist. Neue eigene
Schiffe: Balaur (Stoßangriff), Chimera (Vollsalve aus fünf Rohren), Klapperschlange (906 m, sechzehn Türme, Überladung).
Alle drei fliegen auch auf der Karte in Gefechte gegen Großschiffe und in der Jagd. Vier neue Beuteteile.
**Warum:** Nutzer: „mehr Schiffe … das größte der Hegemonie, und auch mehr eigene“. Bilder und Sockelmaße lagen aus dem Welleneinsatz
schon bereit.
**Weg:** Reichweiten zählten bisher von Mitte zu Mitte. Bei einem Kilometer Schiff liegt man damit neben der Bordwand außer
Reichweite, deshalb rechnet `span` bei Riesen mit dem Umriss in Blickrichtung, und Zielhilfe und Türme halten auf die
nächste Stelle des Rumpfs (`hullAt`). Die Kamera folgt derselben Stelle, der Rest ragt aus dem Bild. Gemessen (Stufe 3, je 8
bis 12 Gefechte, Testspieler): Klapperschlange gegen Urmeter 11 von 12 mit 48 % Resthülle, Waran 9 von 12, Dragon und Cobra 0 von 8;
gegen Reißbrett Klapperschlange und Waran immer, Cobra 9 von 12, Dragon 3 von 12. Der Träger war zuerst zu harmlos (drei
Jäger je Start), jetzt vier Maschinen mit Bomber. Danach wurde die Hauptsalve noch um ein Zehntel, die Seitenbatterie um ein Siebtel
gesenkt, weil die Klapperschlange auf Stufe 4 kaum gewann (1 von 12, jetzt 3 von 12).
**Gelernt:** Der Testspieler schoss mit der Klapperschlange keine einzige Salve, weil er feste Entfernungen kannte. Null Salven sind
ein Fehler im Messgerät, nicht im Schiff: immer auch Salven und Treffer mit ansehen.
Eine Wischleiste versteckt Auswahl: In der Jagd war die Klapperschlange nicht zu sehen (gefunden von `jagd-shot.mjs`), dort stehen
jetzt alle Schiffe in Reihen. Die Leiste bleibt nur im Hangar, wo das Schiffsbild den Platz braucht.
**Offen:** Die Riesen gibt es nur im Simulator. Auf der Karte sind sie für das Finale von Akt III vorgemerkt („Riese vom Stapel“).
Porträts für Kapitän (`kapitaen-urmeter`) und Flugleitung (`flugleitung-reissbrett`) fehlen.

## 2026-12-23 – Entern von Hand, gefährlicher an Bord
**Was:** Autopilot, Enterseile, Wegweiser und Balken sind wieder weg. Fliegt der Antrieb des Gegners auseinander, ist es nicht zu
übersehen: drei Schläge am Heck, Druckwelle, Zeitlupe, „ANTRIEB ZERSTÖRT“, danach Qualm und Lichtbögen, solange er treibt. Er
kann dann weder drehen noch ausweichen, ein Loch im Schild bleibt offen. Neben dem Rumpf sind zwei Enterbereiche an den Ecken
markiert. Wer selbst hineinfliegt und Fahrt herausnimmt, bekommt „Entern“ (jetzt in der Tastenreihe). Frist bis zum Notantrieb
60, 52, 44, 36, 30 s; kurz davor stottern die Düsen. An Bord wehrt sich die Besatzung: Je heiler die Hülle, desto mehr der elf
Leute fallen, bei drei wird das Kommando hinausgeworfen. Zwei Entscheidungen: mit Gewalt (schnell, kostet Leute) oder
vorsichtig (dauert länger, ihre Türme feuern weiter).
**Warum:** Nutzer: „Ich will nicht zu viele Hilfen. Es soll ein Erfolgserlebnis sein.“ Der Balken verdeckte das Bild.
**Weg:** Gegenwehr je 40 Kommandos auf Stufe 3 ausgezählt (Brücke, mit Gewalt): bei voller Hülle 14 Erfolge, bei halber 38, bei einem
Fünftel 40. Erster Ansatz mit 60 % mehr Gegenwehr ließ bei voller Hülle niemanden durch. Testspieler von Hand geflogen, 16
Gefechte, Stufe 3: Dragon und Cobra gegen Richtmaß entern je 11 (vorher mit Autopilot 15), Waran gegen Senkblei 15. Der Waran braucht einen
tieferen Bereich, sonst stößt sein langer Bug an, bevor er drin ist. Gelöscht: `duelRoute.ts`.
**Gelernt:** Verständlich machen heißt zeigen, was passiert ist, nicht das Fliegen abnehmen. Erst die Rückmeldung stärken, dann
über Hilfen nachdenken.

## 2026-12-23 – Entern ein wenig schwerer
**Was:** Der Antrieb hält länger, und nach seinem Ausfall läuft eine Frist: Einmal je Gefecht bringt die Maschine drüben den
Notantrieb in Gang (Stufe 1 bis 5: 45, 36, 28, 22, 18 s). Der Balken im Knopf „Anlegen“ zeigt die Zeit. Während des
Anlegens und Enterns steht sie still.
**Warum:** Nutzer: „fast ein klein wenig zu leicht“.
**Weg:** Treffer abseits des angesagten Antriebs zählen 35 statt 55 %. Testspieler, 16 Gefechte, Stufe 3, Dragon gegen Richtmaß:
Antrieb fällt nach 109 statt 93 s, geentert 15 statt 16. Der Testspieler legt sofort an, die Frist trifft ihn kaum; sie
drängt vor allem Menschen, die noch eine Seite öffnen oder zögern. Mit der Mamba (kein Enterkommando) gibt es keinen
Notantrieb, sonst wäre sie grundlos im Nachteil.

## 2026-12-23 – Entern verständlich und machbar
**Was:** Unten in der Mitte steht jetzt ein Wegweiser mit drei Schritten: „Antrieb ins Ziel“ (Zielhilfe und Türme halten auf
den Antrieb am Heck), „Seite öffnen“, „Anlegen“. Fällt der Antrieb aus, treibt der Gegner und dreht sich nicht mehr weg.
„Anlegen“ fliegt das Schiff selbst längsseits, auf den letzten Metern ziehen Enterseile; der Liegeplatz ist als Umriss
zu sehen. Danach kommt die Frage nach Ziel und Kommando von allein. Die Besatzung sagt, warum es vorher nicht geht.
**Warum:** Nutzer: „sehr schwer einzuleiten … Der Gegner scheint sich die ganze Zeit wegzudrehen“. Er hatte recht: Solange
der Antrieb läuft, hält jeder Gegner Abstand und dreht die volle Seite zu, auch danach noch mit Viertelkraft. Dass der
Antrieb zuerst ausfallen muss, stand nur in der Hilfe.
**Weg:** Gemessen mit dem Testspieler, 16 Gefechte, Stufe 3, Antrieb als Ziel, geentert vorher → nachher: Dragon gegen Richtmaß
3 → 16, Cobra gegen Richtmaß 6 → 16, Waran gegen Senkblei 0 → 16. Das Gefecht wird damit kürzer (Dragon 172 → 118 s). Ohne
angesagtes Ziel fällt der Antrieb wie bisher selten aus (2 von 16). Treffer abseits des Antriebs zählen beim angesagten Ziel
nur zu 55 %, mit vollem Anteil war es zu schnell vorbei (98 s). Anlegen erst mit festen Wegpunkten um Bug und Heck, dann mit
Ausweichwinkeln: beides blieb an Wracks hängen. Jetzt sucht `duelRoute.ts` den Weg über ein Raster. Der gehaltene linke Stick
bricht das Anlegen nicht ab, erst ein neuer Griff, sonst wäre es mit zwei Sticks sofort wieder vorbei. Notantrieb nach 20
statt 14 s und nie während des Anlegens.
**Nebenbei behoben:** Um jedes Wrack lag für große Schiffe eine unsichtbare Schale, in der der Waran hängen blieb: Aus der Entfernung
rechnete `wreckGap` mit dem Umkreis, nah dran mit der Form. Beim Wegdrücken zählt jetzt immer die Form.
**Gelernt:** Eine Taste, die erst erscheint, wenn alles erfüllt ist, erklärt nichts. Den Weg dorthin zeigen, von Anfang an.

## 2026-12-23 – Funk im Gefecht klein und durchscheinend
**Was:** Im laufenden Schweren Gefecht steht ein Funkspruch nur noch als schmale Zeile links oben (kleines Gesicht, Vorname, höchstens zwei Zeilen,
kein Kasten), etwa ein Drittel der bisherigen Fläche. Lange Sprüche blättern weiter. Fliegt etwas darunter, sinkt die Deckkraft auf die Hälfte.
Fragen mit Antworttasten, Vorspann und Ende behalten das größere Funkbild, etwas kompakter. Pausenmenü: Groß, Klein, Nur Wichtiges, dazu
die letzten sechs Meldungen. Hinweise unten und die Wellen-Einblendung im Welleneinsatz sind ebenfalls kleiner.
**Warum:** Nutzer: Meldungen oben zu groß, verdecken das Schlachtfeld.
**Weg:** `drawTicker` in `duel.ts`, Einstellung und Nachlese in `funk.ts`. Verworfen: Text unten zwischen den Sticks, dort liegen Hülle und Energie.
**Gelernt:** Was man im Gefecht nur überfliegt, braucht eine Stelle zum Nachlesen; dann darf es klein sein.

## 2026-12-23 – Erster Auftritt der Hegemonie als Szene
**Was:** Kerra, Sae und die Stimme begleiten Richtmaß und Senkblei in sechs kurzen Teilen, je nachdem, was geschieht: Vermessung beginnt,
Maße entkommen, Richtmaß gestellt, vor der Zeit vertrieben, Senkblei vor der Station, Senkblei besiegt. Drei Entscheidungen mit Folgen im Spiel.
Nachzusehen unter Aufträge → Szenen.
**Warum:** Wunsch des Nutzers; Zeitpunkt „nach der eigenen Werft“ ist entschieden.
**Weg:** Texte in `src/data/tales.ts`, sie bauen sich aus dem Spielstand (Stationsname, Modulzahl, Uhrzeit, Funker, frühere Wahl). Neue Schrittarten in
`src/ui/scene.ts`: Kamerafahrt auf der echten Sektorkarte (`map`) und eine Bauzeichnung der eigenen Station (`plan`), die sich selbst
zeichnet und in Rot den Anbau zeigt, den es nicht gibt. Dazu Stimmen als Silben je Figur und Funkrauschen. Das Spiel steht, solange
eine Szene läuft; danach öffnet sich gleich das Lagebild.
Verworfen: gemalte Einzelbilder für das Schiff vor der Station, weil die eigene Station glaubwürdiger ist als jedes Ersatzbild; ein Sechseck
als Kern in der Zeichnung, weil es nicht zur echten Bauform passte.
**Gelernt:** Neue Schiffsklassen ändern die erwartete Zahl im Schauraum (`shipyard-shot`), die Zuordnung in `e2e-changed` kennt das jetzt. Höchstens zwei
Testseiten zugleich. Beim Hintergrundlauf zählt der Exit-Code in der Ausgabe, nicht der in der Meldung. Bilder einer Szene beim Start vorausladen, sonst beginnt ein Schritt schwarz. Der Entwurf „Die Stimme“ (Ultimatum an die Familien)
bleibt für später; dort kennt man HG-1 dann schon.
**Offen:** Von Sae gibt es erst ein Porträt (ungeduldig). Der rote Faden „Depot 8, also sieben andere“ schließt an Depot 7 aus dem Datenkern an.

## 2026-12-23 – Jagd: untere Auswahl war nicht erreichbar
**Was:** Karten der Jagd zeigen wieder ihren ganzen Inhalt und lassen sich scrollen. Beim Halt zeigt die Sternkarte nur noch Standort,
Ziel und offene Halte, vorher lagen sie übereinander. Startbildschirm im Querformat: Bild links, Auswahl daneben (es blieb ein Spalt von 32 px).
**Warum:** Zwei Bildschirmfotos des Nutzers (Ereignis und verminte Zufahrt, Handy mit etwa 412 × 758).
**Weg:** Ursache war das gestauchte Raster (`.jd-right`), derselbe Fehler wie im Lagebild der Großschiffe. Neue Prüfung
`scripts/jagd-shot.mjs` auf drei Größen: keine Karte abgeschnitten, letzte Taste antippbar. Am alten Stand schlägt sie an.
**Gelernt:** Wer einen Darstellungsfehler findet, sucht sofort alle Stellen mit demselben Muster. Oberfläche auf der Höhe prüfen, die in der
App übrig bleibt (gut 750), nicht nur auf 844.

## 2026-12-23 – Großschiffe auf der Sektorkarte: Schweres Gefecht im großen Spiel
**Was:** Letzte Rate, Xenon P, Kha’ak-Korvette, Richtmaß und Senkblei tauchen als einzelne Schiffe auf der Karte auf und stören die
Wirtschaft, jedes anders: Zoll am Tor, Jagd auf Frachter, leeres Rohstofffeld, Vermessung einer Station, Beschlagnahme von Ware.
Lagebild mit Funk, Folgen und eigenen Schiffen; gekämpft wird mit dem echten Schiff und seiner Hülle. Beuteschiffe stehen danach in
der Flotte, nehmen Befehle an, werden zu Hause repariert und fliegen im nächsten Gefecht mit. Der Waran lässt sich in der L-Werft
bauen. Dazu ein Titelbild für die Galeriekarte (`scripts/titelbild.mjs`).
**Warum:** Punkt 3 der Ausbauliste (Nutzer: „mach ein Titelbild und dann den Anschluss ans große Spiel“).
**Weg:** Großschiff = `Hostile` mit Feld `big`, so gelten Karte, Auswahl, Angriffsbefehl, Lagewand und Abrechnung weiter; alles Eigene
in `src/engine/heavy.ts`. Übergabe an das Gefecht über `DuelWorld` (`src/minigames/duelWorld.ts`): Das Gefecht kennt nur Aufstellung
und Bericht, die Folgen rechnet die Engine. Simulator und großes Spiel haben getrennte Besatzung und getrennte Schiffe (Grundsatz 1
in `docs/design/kampf.md`), gemeinsam bleiben Ausrüstung, Beuteteile und Modteile.
Verworfen: (a) Überfälle über das vorhandene Vorfall-System, weil dann alle fünf dasselbe getan hätten; (b) nach drei Minuten in
Schussweite von selbst schießen, weil man beim Wegsehen eine Dragon für 1,5 Mio. Cr verliert; (c) Wachen greifen von selbst an, aus
demselben Grund. Jetzt fällt kein Schuss ohne Befehl. Während der Abwesenheit ruhen Großschiffe, sonst wäre nach einer Nacht das
Lager leer.
Ein Probelauf über 40 Spielstunden fand drei Fehler, die kein Einzeltest zeigte: Kantor lag an einem Tor ohne Verkehr und nahm nichts
ein (jetzt auch vor Handelsposten und eigener Station), ohne Kampfschiff kam nach der zweiten Letzten Rate nie wieder etwas, und der Xenon P traf in einer
halben Stunde sechs Schiffe (jetzt höchstens vier, mit 14 Minuten Pause).
**Gelernt:** Neue Ereignisse der Spielwelt immer über viele Spielstunden laufen lassen und das Protokoll lesen, nicht nur einzeln testen.
Karten in einem Raster mit begrenzter Höhe werden gestaucht statt gescrollt, wenn sie `overflow: hidden` haben
(`grid-auto-rows: max-content`). Mehrere Testseiten nie im selben Browser-Kontext öffnen: Sie teilen den Spielstand und lösen sich ab.
**Offen:** Wie oft Großschiffe kommen (alle 2,5 bis 4,5 h Spielzeit) und wie hoch Zoll, Beschlagnahme und Kopfgeld sind, ist gesetzt,
nicht im echten Spielverlauf geprüft. Die Hegemonie zeigt sich erst nach dem Kapitel „Die eigene Werft“ (vom Nutzer am 23.12.2026
bestätigt). Preis und Material des Warans sind eigene Annahmen. Zwei Testknöpfe in der Sektorinfo
(Großschiff rufen, Test-Dragon) erscheinen nur im Artifact, nicht auf Netlify.

## 2026-12-23 – „Prise“ heißt im Spiel jetzt „Beuteschiff“
**Was:** Alle Texte des Schweren Gefechts und der Jagd umgestellt; im Code und in den Entwurfsnotizen bleibt „Prise“.
**Warum:** Der Begriff war dem Nutzer unklar und wurde im Spiel nirgends erklärt.
**Gelernt:** Fachwörter nur verwenden, wenn sie ohne Erklärung verständlich sind, sonst das einfache Wort nehmen.

## 2026-12-22 – Schweres Gefecht: Brückenwechsel
**Was:** Man kann im Gefecht auf die Prise wechseln und sie selbst steuern. Geht das eigene Schiff verloren, kämpft man dort weiter.
**Warum:** Idee des Nutzers, nach dem Vorschlag (Brücke wechseln statt Rumpf tauschen) so bestätigt.
**Weg:** Das eigene Schiff bleibt im Kern `p`; neu ist nur, wer die Eingabe bekommt (`flag`) und an wen sich der Gegner hält (`quarry`).
Das eigene Schiff zerbricht nicht mehr, wenn eine Prise da ist, sondern wird aufgegeben: Sonst wäre eine gewonnene Jagd ohne Schiff
weitergegangen. Erste Fassung der Prisensalve (bis 1,6-fach) machte den Wechsel zur Strafe, Gefechte dauerten doppelt so lange (391 statt 189 s);
jetzt bis 2,6-fach. Klug wechseln ist so gut wie bleiben, dauerhaft drüben dauert länger: eine Wahl, keine Pflicht.
**Gelernt:** Bei neuen Möglichkeiten nie, immer und klug gegeneinander messen. Nur „immer“ hätte sie zu stark, nur „nie“ zu schwach aussehen lassen.

## 2026-12-22 – Schweres Gefecht: echte Waffen, sanftere Zielhilfe
**Was:** Jeder Schuss der Gegner verlässt eine Mündung, die man auf dem Bild sieht, in die Richtung, in die ihr Rohr zeigt. Türme schwenken
wirklich, die Breitseite ist ein Abstreichen Turm für Turm, zerstörte Türme fehlen. Senkblei mit Gatlings und L-Türmen wie im
Welleneinsatz. Die Zielhilfe bremst nur noch, statt den Bug einzurasten, und beachtet Jäger.
**Warum:** Nutzer: Breitseiten „kommen einfach aus der Seite“, Bugwaffen ebenso; die Zielhilfe störe beim Abwehren kleiner Jäger.
**Weg:** Turmwinkel lagen nur in der Darstellung, die Regeln schossen unabhängig davon. Jetzt gehören sie zum Kern, die Darstellung liest sie ab.
Waffenpunkte auf vergrößerten Schiffsbildern nachgemessen: Die Senkblei hatte sechs gleiche Türme statt vier M und zwei L, der Xenon P schoss
aus drei Zierspitzen, die Letzte Rate aus Stellen ohne Rohr. Die Zielhilfe sprang innerhalb von 17 Grad hart auf den Vorhaltepunkt.
Verworfen: nur den Winkel zu verkleinern, denn der Sprung am Rand bleibt. Jetzt eine stetige Kurve ohne Sprung.
**Gelernt:** Der Test „jeder Schuss hat eine Mündung“ fand Stellen, die niemand gemeldet hatte: Die eigene Prise schoss ihre Bugkanonen
60 Grad am Rumpf vorbei, und das Kanonenboot hatte gar keine Waffenpunkte.

## 2026-12-22 – Schweres Gefecht: Befehle ins Gefecht zeichnen
**Was:** Befehle werden wie im Welleneinsatz gezeichnet, ohne vorher einen Knopf zu suchen: ein Strich im freien Feld genügt. Linie =
Angriffsbahn, zwei Linien = beide Schiffe, Linie in den Gegner = Rammstoß, Zickzack = Sturmangriff, Kreise = Flanke, Deckung oder Geleit
jagen, System antippen = Schwerpunkt. Neu gegenüber dem Welleneinsatz: Ein Strich ab dem eigenen Schiff ist der eigene Kurs, die Brücke
fliegt ihn, und der linke Daumen ist frei. Das geht auch ohne Prise.
**Warum:** Nutzer fand die Gesten im Wellenmodus „sehr, sehr cool“ und wollte sie hier, weiter ausgebaut.
**Weg:** Formerkennung unverändert übernommen, nur die Deutung ist neu (eigene Datei, ohne Zeichenfläche testbar). „Wo du ansetzt, entscheidet,
wer fliegt“ statt eigener Zeichen je Schiff. Der Merkzettel lag erst über beiden Schiffen, also genau über den Anfängen der Striche;
jetzt rückt die Kamera sie darüber. Eine Schlinge ab dem eigenen Schiff um den Gegner galt der Formerkennung als Linie, entschieden wird sie
nun über den überstrichenen Winkel. Durchschalten der Befehle auf der Karte entfernt (am Rechner Taste V).
**Gelernt:** Beim Zeichnen muss das Bild stillstehen, sonst liegt der Strich nicht dort, wo der Finger war.
**Offen:** Schiffswechsel im Gefecht, Vorschlag in `docs/schweres-gefecht.md`.

## 2026-12-22 – Schweres Gefecht: eigener Verband, die Jagd wird lebendig
**Was:** Ergibt sich eine Letzte Rate, Richtmaß oder Senkblei, kann man das Schiff behalten; jemand aus der Besatzung führt es im
nächsten Gefecht nebenher (drei Befehle, Zange, Doppeltreffer, Windschatten, Rettungskapsel). Neues Dock auf der Spielseite, Begleitung
„Geschwader“. Die Jagd hat drei Ziele (Richtmaß, Senkblei, Kha’ak-Nest), das Ziel handelt nach jeder Etappe selbst, und Entscheidungen
kommen im Schlussgefecht zurück.
**Warum:** Wunsch nach Tiefe, Spannung und Überraschung (Punkte 1 und 2 der Ausbauliste).
**Weg:** Der Bundesgenosse ist kein Geleitjäger, sondern ein ganzes Schiff mit Schildseiten in derselben Rechnung (`Who 'a'`). Jeder
Befehl hat einen eigenen Nutzen statt nur ein anderes Verhalten; nebeneinander gemessen (Zange bis 92 % der Zeit, Doppeltreffer bis 14 je
Gefecht). Verworfen: Prisen in voller Stärke (Geschwader wurden auf Stufe 3 zum Selbstläufer), Salven und Türme um etwa 20 % gesenkt;
Kha’ak-Geschwader nur aus Jägern (12 von 12 gewonnen, die Türme räumen ab), jetzt mit zweiter Korvette. In der Jagd zuerst ein halber
Stundengewinn für die Senkblei, ergab krumme Vorsprünge in der Anzeige, daher ganze Stunden. Texte je Ziel statt einer Fassung mit Platzhaltern: Beim Nest
flieht niemand, dort zählt Lärm.
**Gelernt:** Messskripte vorher am Unterschied prüfen: Drei Läufe „mit Prise“ waren Zeile für Zeile gleich, weil die Fassung ohne Prise lief.
Orts- und Eigennamen nie in Sätze beugen („zu Das Flimmern“), lieber mit Doppelpunkt voranstellen. Namen der Besatzung in Texten immer aus
der lebenden Besatzung holen.
**Offen:** Porträts und Reißzahn-Bild (Prompts in `docs/bild-prompts.md`), Anschluss an das große Spiel.

## 2026-12-22 – Inszenierung: Vorspann, Gesichter im Funk, Zeitlupe
**Was:** Vor dem Gefecht fährt die Kamera am Gegner entlang (Name, Klasse, Länge, Besatzung, Begleitung), schwenkt zum eigenen Schiff mit
den vier Leuten und geht dann auf Gefechtsabstand. Beim ersten Treffen 7,7 s, danach 2,7 s, Antippen überspringt, abschaltbar. Jede Meldung
hat jetzt ein Gesicht mit Namen und Platz, auch die Fragen in Notlagen. Zeitlupe und Nahaufnahme beim entscheidenden Treffer und beim
Zerbrechen, Nahaufnahme beim Entern, Balken wie im Kino.
**Warum:** Wunsch „Kamerafahrt und Porträts“; Vorgabe „Geschichten groß erzählen“.
**Weg:** Das Gefecht steht im Vorspann still, sonst fliehe die Richtmaß vor dem Tor schon los. Kamerarechnung eigen (`duelFilm.ts`), Test
prüft, dass sie nirgends springt. Wer spricht, erkennt `jobOf` am Inhalt, Genannte sprechen selbst, Tote nie. Bilder fehlen noch: Umriss im
Gegenlicht als Platzhalter, eigene Bilder nur nach `src/assets/crew/<name>.webp` legen (`scripts/import-crew.mjs`), sie erscheinen von selbst.
Xenon und Kha’ak bekommen absichtlich kein Gesicht, sondern ein gezeichnetes Signal.
**Gelernt:** Prüfskripte, die ein Spiel vorspulen, müssen neue Vorspänne abschalten können (Schlüssel `x4-sektorbau-duell-film` = `aus`).
**Offen (Bildkontingent des Nutzers aufgebraucht, Prompts in `docs/bild-prompts.md`):** Porträts der vier Leute, Kommandanten von Richtmaß und Senkblei, Bo Kantor; später die Nachrücker. Entern als gemalte Szene.

## 2026-12-22 – Arsenal vollständig (Reißzahn, Schlächter), Kha’ak-Korvette, Beute
**Was:** Der Waran hat seine eigenen Waffen zurück: Reißzahn, Schnellfeuer-Plasma und Plasmasalve in den Bugrohren, Schlächter und die
übrigen L-Türme auf den schweren Plätzen, Werftwaffen +15 % wie im Welleneinsatz. Neuer Gegner Kha’ak-Korvette (60 m) mit Dauerstrahl,
Schere und Sprung in den Rücken, auch als Halt der Jagd („Kristallfeld“). Beute: zehn Teile aus besiegten Schiffen mit Vor- und Nachteil.
**Warum:** Dem Nutzer fiel auf, dass die Reißzahn fehlt („dass wir da wirklich vollständig sind“). Kha’ak und Beute waren vorgemerkt.
**Weg:** Nicht nur die eine Waffe ergänzt, sondern beide Listen verglichen: Es fehlten drei Bugwaffen und ein Turm. Ein Test vergleicht
jetzt Waffen, Türme und Raketen mit `loadout.ts`; neue Waffen im Welleneinsatz fallen damit sofort auf. Raketen-Vierling und Silo fehlen
mit Absicht, sie gibt es nur auf Klapperschlange und Raptor. Die neuen Waffen machten den Waran zu stark, daher sein Grundschaden 2,3 → 1,95
und die Senkblei zäher. Die Kha’ak-Korvette stand zuerst die halbe Zeit untätig da, weil ihr Kristall schnell ausfiel; jetzt wächst er nach.
Gefunden mit der Messung „Angriffe je Minute“ aus dem letzten Eintrag.
**Gelernt:** Listen, die an zwei Stellen gepflegt werden, gehören in einen Vergleichstest. Fehlt eines, fehlen meist mehrere.
**Offen:** Inszenierung (Kamerafahrt, Porträts), ein eigenes Bild für die Reißzahn (zeigt das der Plasmasalve).

## 2026-12-22 – Senkblei wehrt sich, Kampfgruppen, Notlagen an Bord
**Was:** Die Senkblei feuert jetzt durchgehend aus ihren Seitenbatterien und hat einen eigenen Angriff, die Feuerwalze (sechs Reihen
Granaten längs deines Kurses, quer kommt man heraus). Auch die kleineren Gegner schießen zwischen den Angriffen weiter. Neu: gemischte
Kampfgruppen mit Bombern und einem zweiten, großen Schiff in der Flanke; Notlagen (Feuer, Druck im Reaktor) mit je drei Antworten.
**Warum:** Rückmeldung nach dem Spielen: Senkblei gegen Waran leistet kaum Gegenwehr. Danach „gleich weitermachen“.
**Weg:** Gemessen statt vermutet: Breitseiten gegen den Waran 0 je Minute, längste Ruhe 187 s, 8 Schaden je Sekunde. Ursache:
Reichweiten zählten von Mitte zu Mitte, zwei 400-m-Schiffe kommen einander so nie nahe genug (`span` rechnet jetzt ab der Bordwand). Dazu verdeckte
ein Wrack vor der Schiffsmitte die ganze Sicht, jetzt genügt Bug oder Heck. Erste Fassung der Batterien war viermal zu stark (0 von 16
überstanden), Endstand 28 Schaden je Sekunde. Waran gegen Senkblei 13 von 16 bei 54 % Resthülle, mit Kampfgruppe 4 von 16.
Ungeübte gegen Richtmaß und Xenon im Rahmen der Streuung wie vorher (Stufe 1 bis 3, je 32 Gefechte), nur mit etwas weniger Resthülle.
**Gelernt:** Die Siegquote allein hätte den Fehler nicht gezeigt, der Waran gewann ja „wie erwartet“. Bei jedem Gegner auch messen, **wie
oft er handelt** (Angriffe je Minute, längste Ruhe). Dafür gibt es jetzt einen Test.
**Offen:** Kha’ak-Korvette, Beute, Inszenierung. Ein Boot außerhalb des Bilds sieht man nur an seinen Ziellinien und am Zeichen oben.

## 2026-12-22 – Duell im echten Maßstab: Ausgleich über die Lage, Geleitjäger, Senkblei
**Was:** Alle Schiffe des Schweren Gefechts stehen im selben Verhältnis wie im Welleneinsatz und in X4 (1,15 Spielpunkte je Meter):
Mamba 32 m, Dragon und Cobra knapp 150 m wie die Richtmaß, Waran 400 m. Der Gegner ist immer derselbe. Neu: Geleitjäger (0, 2 oder 4
im Einzelgefecht), die Hegemonie-Fregatte Senkblei (420 m), Kräfteverhältnis je Gegner mit Punkten fürs Wagnis, Schiffswahl in der Jagd.
Jedes Schiff jagt anders: Die Mamba startet später, holt auf und überrascht; den Waran erwarten Jäger und bei zu viel Vorsprung
erst die Senkblei, dann die Richtmaß.
**Warum:** Wunsch: Verhältnis der Größen wie im Original, damit später Gruppen und größere Gefechte passen. Bisher war die Mamba
dreimal zu groß, der Waran zu klein, und versteckte Faktoren je Schiff machten den Gegner stärker oder schwächer.
**Weg:** Bildgröße aus Metern und Bildfüllung berechnet (`sizeOf`), Test vergleicht mit `X4_LENGTH` und `ENEMY_X4`. Masse echt, das
leichtere Schiff wird beim Zusammenstoß weggeschleudert. Mamba verlor zuerst 15 von 16 Duellen; mehr Hülle half kaum, dass ihre Rohre
ein kleines, schnelles Ziel knapp verfehlen, dagegen sehr. Damit sie nicht so viel anrichtet wie eine Dragon, ist ihr
Grundschaden klein und Treffer von hinten zählen 60 % mehr (11 von 16). Gegen den Waran brachten sechs Jäger statt vier nichts
(100 % Hülle übrig), erst ein gleich großes Schiff macht die Lage ernst. Kamera, Funken, Geschosse und Raketen richten sich nach der Schiffslänge.
In 400 ausgewürfelten Jagden je Einstellung traf die Mamba die Richtmaß erst in 383 Fällen am Tanker, damit war jede Entscheidung
unterwegs egal; deshalb startet sie jetzt mit 10 statt 7 h Rückstand und die Schwellen sind enger. Die Schiffswahl drückte im ersten
Bild die Jagdkarte zusammen, sie ist jetzt eine schmale Reihe mit einem Text darunter.
**Gelernt:** Mehr kleine Gegner gleichen einen Größenunterschied nicht aus, ein großer schon. Einen Vorteil je Schiff immer über viele
ausgewürfelte Jagden prüfen: Zwei kleine Vorteile zusammen können alle anderen Ausgänge verdrängen.
**Offen:** Mamba gegen Senkblei hat der Testspieler nie überstanden (0 von 16). Mamba-Gefechte dauern gut vier Minuten, etwa doppelt
so lang wie mit der Dragon. Beides braucht das Urteil des Nutzers.

## 2026-12-22 – Duell: Brücken zum Welleneinsatz (Explosionen, Bordwaffen, Mods, vier Schiffe)
**Was:** Untergänge und Treffer explodieren in der Machart der Fraktion, Bordwaffen schlagen ein wie im Welleneinsatz (Plasma
zerplatzt, Lanze glüht nach, Störblitz ist wieder eine türkise Entladung mit Ionenwolke). Eingebaute Mods wirken. Neben der Dragon
fliegen Mamba, Cobra und Waran, jedes mit eigener Fähigkeit und eigener gespeicherter Ausrüstung, auch in der Jagd.
**Warum:** Nutzer: an manchen Stellen zu weit weg vom Bestehenden. Grundsatz: dieselbe Welt, ein anderes Tempo.
**Weg:** Effektcode aus `shooter.ts` herausgelöst und von beiden Modi benutzt, statt ihn zu kopieren. Schiffe als Tabelle, die
Simulation kennt nur noch Waffenplätze, Turmgruppen und Fähigkeiten.
**Messung (Stufe 3, 12 Duelle, geübt):** Mamba 165 s, Dragon 117 s, Cobra 134 s, Waran 121 s. Erste Mamba war zu schwach (4 von 12
verloren, 241 s).
**Zurückgenommen:** eigenes Violett für den Störblitz und die Flamme des Thermal-Desintegrators. Beides sah nach anderen Waffen aus.
**Gelernt:** Der Hangar war für ein Schiff ausgelegt; mit Schiffswahl erst im Bild zu sehen, dass Plaketten verschwinden.

## 2026-12-22 – Duell: Türme mit echten Geschossen, Flak wie im Welleneinsatz
**Was:** Türme schwenken, feuern Stöße mit Mündungsfeuer und Rückstoß, Geschosse und Einschläge sind zu sehen. Flakgranaten zünden
neben dem Ziel. Torpedos werden schon weit draußen abgefangen, die Richtmaß schießt dafür größere Salven. Auch ihre Nahabwehr
gegen eigene Raketen ist jetzt sichtbar.
**Warum:** Nutzer: Geschosse und Einschläge kaum zu sehen, Flak ohne die gewohnten Effekte, die meisten Torpedos kommen durch.
**Messung:** Vorher 0 % abgewehrt, bei sieben von acht Türmen (Würfelwurf je Schuss, zu spät und zu schwach). Jetzt Flak 90 %.
Turmanteil am Schaden 8 bis 19 % (geübt), 15 bis 29 % (ungeübt).
**Dabei gefunden:** Treffer unter 1 Schaden wurden am offenen Rumpf verworfen, kleine Turmgeschosse wirkten dort nie.
**Gelernt:** Neue Spielweisen übernehmen Aussehen und Verhalten des Vorhandenen aus gemeinsamem Code, nicht als vereinfachte
Kopie. Jede versprochene Wirkung („beste Torpedoabwehr“) einmal für sich messen, der Gesamtausgleich verdeckt Totalausfälle.

## 2026-12-22 – Die Jagd: vier Schlussgefechte, verfallende Halte
**Was:** Der Vorsprung bestimmt nicht mehr nur Zahlen, sondern das Gefecht: am Tanker, offenes Duell, Hinterhalt, Flucht zum
Sprungtor. Notruf, Wrack, Funkstelle und Dock haben Fristen und eigene Szenen fürs Zuspätkommen. Ihre Ladung ist je nach Zeitpunkt
ganz, halb oder weg. Auf der Karte rückt sie mit ihrem Vorsprung auf das Tor zu.
**Warum:** Nutzer: Zeitdruck braucht echte Folgen. Sein Einwand zur Verfolgung: In 90 s hat er sie nie zerstört, ohne Störrakete
wäre es unmöglich.
**Weg:** Ziel geändert statt Uhr verlängert: Nur der Antrieb zählt, jeder Treffer dort bremst sie. Danach läuft keine Uhr mehr. Kein
totes Ende, wenn sie durchkommt.
**Messung (Stufe 3, je 14 Duelle):** Neuer „ungeübter“ Testspieler (`clumsy` in `duelBot.ts`, zielt oft daneben, macht Pausen): offenes Duell
223 s und 8 Niederlagen, passt zur Erfahrung des Nutzers. Verfolgung: Stopp im Mittel nach 50 bis 70 s, 1 von 42 Mal kam sie durch.
Geübter Testspieler: Stopp nach etwa 30 s.
**Verworfen:** Nach dem Stopp ein liegendes Schiff: Dann wäre Zuspätkommen der leichteste Weg gewesen (Notantrieb nach 14 s).
**Gelernt:** Der gewohnte Testspieler zielt zu gut. Neue Aufgaben mit Zeitgrenze immer auch mit dem ungeübten messen.

## 2026-12-22 – Duell: Störrakete als Fluchtstopper, Die Jagd, zwei neue Gegner
**Was:** Die Störrakete fliegt mehr als doppelt so schnell und legt alle Systeme kurz lahm, den Antrieb am längsten. Rückzug
zum Schildladen, Sprung und Angriffe brechen ab; Schaden macht sie kaum noch. Neu: „Die Jagd“, vier Etappen mit Halten zur Wahl,
Schäden, Vorräte und Verletzte gehen mit, der Vorsprung entscheidet, wie die Richtmaß am Ende dasteht. Neue Gegner: Letzte
Rate (feilscht, setzt sich früh ab, springt) und Xenon P (schweigt, gibt nicht auf, volle Salven unterbrechen ihn nicht).
**Warum:** Nutzer: Gegenmittel gegen fliehende Gegner, danach die vorgemerkten Vorschläge.
**Weg:** Gegner als Tabelle (`duelFoe.ts`), die Simulation fragt nur nach. Jagd als reine Regeln mit Übergabe `Carry`/`Setup`.
**Messung (14 Duelle je Zeile, Stufe 3):** Störrakete statt Lenkraketen: Richtmaß 88 statt 120 s, Letzte Rate 85 statt 107 s, Xenon P
129 statt 112 s. Erste Fassung (5 s lahm, 5 Stück) war mit 80 s zu stark. Ohne Störrakete entkommt die Letzte Rate auf Stufe 5
in der Hälfte der Gefechte.
**Gelernt:** Der erste Blick im Browser fand fünf Fehler, die kein Test sah (Überlappungen, verdeckte Plakette, Mündungen neben den
Rohren, doppelter Name). Lagen am Schiff immer am vergrößerten Bild mit Raster abmessen. `SYS_NAME` u. Ä. in Dateien ohne Kampfcode
halten, sonst wächst das Hauptmenü.
**Nebenbei:** Ein abgestürztes Prüfskript blockierte `e2e:changed` bis zum Zeitlimit. Jetzt laufen zwei Prüfungen gleichzeitig, jede
mit eigener Zeitgrenze, und eine gescheiterte hält die übrigen nicht auf.

## 2026-12-22 – Duell: Gefechtshangar, Raketen, mehr Torpedos
**Was:** Die Bewaffnung wird in einem eigenen Hangar gewählt: Dragon auf der Plattform, Rohre glühen in der Farbe ihrer Waffe,
Türme sitzen auf den Sockeln, der Schild liegt als Hülle um den Rumpf. Einbau löst einen Probeschuss mit Klang aus. Neu sind
vier Raketenarten (Lenk, Schwere, Schwarm, Störrakete) und fünf Torpedos mit 20 s Nachladezeit, je mit eigener Taste.
**Warum:** Nutzer: Auswahl „zu unspektakulär“, Dragon soll ihre Raketen nutzen, mehr Torpedos mit Nachladezeit.
**Weg:** Aufbau des vorhandenen Hangars übernommen (Plaketten, Leitlinien, Schublade), Schiff und Effekte neu. Torpedo aus der
Waffenreihe herausgenommen. Die Störrakete bricht angekündigte Angriffe ab, damit sie mehr ist als weniger Schaden. Richtmaß
zäher (Schild 235, Rumpf 3300, Systeme 430), Median jetzt 106 bis 130 s (16 Duelle je Stufe). Lagedaten der Rohre und Türme nach
`duelGear.ts` verlegt, sonst lädt das Hauptmenü den Kampfcode mit.
**Offen:** Ohne Browser gebaut (Wunsch des Nutzers). HTML und Zeichenroutinen sind geprüft, das Aussehen nicht.

## 2026-12-22 – Duell: die eigenen Waffen und Türme
**Was:** Statt drei Munitionsarten feuern die drei Bugpaare der Dragon vorhandene Waffen, frei gewählt auf der Spielseite:
Pulslaser bricht Schilde, Bolzen reißt den Rumpf auf, Störblitz legt lahm, Plasma und Thermal kommen am Schild vorbei, die
Lanze trifft sofort, Schrot zählt aus der Nähe, der Mass Driver durchschlägt ein Wrack, der Kettenblitz springt auf Torpedos.
Dazu ein Torpedo je Gefecht, Türme nach Wahl mit drei Aufträgen, leichter oder schwerer Schild, Kampfprotokoll je Waffe.
**Warum:** Nutzer: „Wie können wir die Brücke zu unseren bestehenden Waffen schlagen. Oder wie nutzen wir die Türme“.
**Weg:** Namen und Eigenart aus `loadout.ts`, eigene Zahlen fürs Duell in einer Tabelle. Der Torpedo hängt als vierte Stelle an
der Waffentaste, so kam nur eine Taste (Turmauftrag) dazu. Der Störblitz behält sein Violett, das blasse Blau sähe aus wie
die Geschosse der Richtmaß. Gegner etwas zäher und auf hohen Stufen gefährlicher, weil Türme und Torpedo mithelfen.
**Verworfen:** Türme nur auf ihrer Seite wirken zu lassen – mit dem Bug zum Gegner hätten sie fast nie gefeuert. Jetzt schießen
beide schräg am Bug vorbei, auf der eigenen Seite schneller.
**Gelernt:** Turmschüsse mit hohem Systemschaden beendeten Gefechte vorzeitig (alle Geschütze hin, Übergabe). Nebenwirkungen
beim Ausgleich mitmessen, nicht nur Schaden. Die Prüfung ohne Browser ist jetzt ein fester Test (`duel-zeichnen.test.ts`).

## 2026-12-22 – Duell: Seitwärtsflug, klare Rollen der Munition
**Was:** Der linke Stick schiebt in jede Richtung und dreht das Schiff nie; quer fast so schnell wie vorwärts, zurück etwas
langsamer, mit sichtbaren Steuerdüsen. Plasma bricht Schilde (volle Salve gut eine frische Seite) und zehrt an den
Nachbarseiten, Ionen und Panzerbrecher richten am Schild wenig aus. Kurzer Hinweis, wenn die Sorte gerade nicht passt.
**Warum:** Nutzer: seitwärts fliegen fehlt; Ionen wirkten gegen Schilde besser als Plasma.
**Weg:** Ohne rechten Stick folgte der Bug nach 1,4 s der Flugrichtung, das machte aus jedem Seitwärtsschub eine Kurve. Bei
der Munition stimmte der Eindruck: Schildseiten kommen nach einem Zusammenbruch schwächer wieder, dann genügte auch mit Ionen
bald eine Salve, und danach stand oft der Generator still.
**Nachtrag:** Der linke Stick gilt jetzt aus Sicht des Schiffs (oben = geradeaus, rechts = Steuerbord), die Drehrate folgt dem
Ausschlag des rechten Sticks – beides wie bei „Zwei Sticks“ im Welleneinsatz. Neue Spielweisen übernehmen die gewohnte
Steuerung von Anfang an, statt eine ähnliche neu zu erfinden.
**Gelernt:** Sorten nicht nur am frischen Schild vergleichen, sondern auch an angeschlagenen Seiten und samt Nebenwirkung.

## 2026-12-22 – Duell: Besatzung, Entern, Munition, Schlachtfeld
**Was:** (1) Vier Leute mit Namen an Geschützen, Maschine, Steuer und Funk. Rumpftreffer verletzen, wer dort arbeitet; ein
zweiter Treffer kann töten. Überlebende werden erfahrener, Gefallene ersetzt. Zum Flicken schickt man jemanden, der Platz
bleibt so lange leer. Ohne Funk sind Art des Angriffs, Finten und Vorhalt nicht mehr zu erkennen. (2) Entern: Antrieb still,
ihre Seite offen, langsam längsseits. Brücke (Übergabe, umso zäher, je heiler das Schiff), Generator (Schilde bleiben unten)
oder Datenkern (fünf Funde, auf der Spielseite gesammelt), unterwegs die Frage „Sprengen oder zurück“. (3) Munition: Plasma,
Panzerbrecher, Ionen (System setzt 8 s aus, der Antrieb 11 s). (4) Salven setzen Wracks in Bewegung, sie treffen wie ein
Rammstoß; zwei Ionenschleier: sie verliert dort ihr Ziel, dafür laden keine Schilde.
**Warum:** Nutzer: „Ja setze Punkt 1-4 um, merke dir 5 vor“.
**Weg:** Fragen der eigenen Besatzung laufen über dieselbe Tafel wie der Funk, die Zeit steht dabei fast. Alles Neue ist nur
sichtbar, wenn es gerade geht (Entern) oder etwas fehlt (Flicken). Zeichenroutinen auf Wunsch ohne Browser geprüft:
Attrappe der Zeichenfläche, 150 Lagen, dabei Tasten auf Überlappung und Texte auf Lücken untersucht. Testspieler, der Ionen
nutzt, entert in gut jedem zweiten Gefecht; im Mittel 114 bis 173 s.
**Offen:** Texte der Datenkerne sind vorläufig, bis die Herkunft der Hegemonie entschieden ist.

## 2026-12-22 – Die Richtmaß lernt und erinnert sich
**Was:** Im Gefecht merkt sie sich, zu welcher Seite der Schusslinie man ausweicht. Nach zwei gleichen Ausweichstößen hält
sie mit den letzten zwei Rohren dorthin vor (gestrichelte Linien); wer dann zur anderen Seite stößt, führt sie in die Irre
und gewinnt Zeit. Wer sie zweimal unterbrochen hat, bekommt Finten zu sehen (Leuchten flackert); ist die eigene Salve
draußen, kommt der echte Angriff mit kurzer Vorwarnung. Zwischen den Gefechten (Browserspeicher) merkt sie sich Ausgang,
Gewohnheit, geflickte Schäden, Rumpfnummer und ob man auf sie geschossen hat, als sie sich ergeben hatte.
**Warum:** Nutzer: „Wie können wir das vertiefen“. Tiefe entsteht aus einem Gegenüber, das man lesen und täuschen kann.
**Weg:** `duelMemory.ts` (Gedächtnis), Lernen in `duelSim.ts`. Auf Wunsch keine Browserprüfung: Regeln per Test, die
Zeichenroutinen einmal gegen eine Attrappe der Zeichenfläche laufen lassen.
**Gelernt:** Vorhalten nach festem Winkel ging daneben; gezielt wird jetzt auf den Ort, an dem der Spieler beim
Festlegen des Ziels stand, plus gemessene Weite eines Ausweichstoßes.

## 2026-12-22 – Duell ruckelte: Wrackschatten auf die Grafikkarte
**Was:** Das Schwere Gefecht läuft flüssig, der normale Kampf mit Wracks im Bild wird ebenfalls entlastet.
**Warum:** Nutzer: „extrem ruckelig“, nicht testbar.
**Weg:** Zeichenlast beider Kämpfe verglichen: Duell 165 Millionen bemalte Bildpunkte je Bild, Welleneinsatz 3,4. Ursache
waren die Schattenkeile der drei Wracks, je rund 7 000 Bildpunkte breit und in 2D gezeichnet. Sie liegen jetzt auf der
WebGL-Ebene unter der Spielwelt, im Duell auch die stillstehenden Wracks selbst: 0,85 Millionen. Dazu Aussetzer von rund
100 ms, weil die Lichtbilder brennender Wracks mitten im Gefecht berechnet wurden: Berechnung beschleunigt und auf
Startkarte und Anflug vorgezogen. Testbrowser: 80 bis 200 ms je Bild, wenn ein Schatten im Bild lag, danach 2 bis 13.
**Gelernt:** Die Zeit stand scheinbar beim Zeichnen der Schiffe – dort wartete der Browser nur auf die Schatten (Erkenntnis 3).

## 2026-12-22 – Prototyp „Schweres Gefecht“: Duell mit der Richtmaß
**Was:** Eigener Eintrag im Simulator, Reiter Kampf: Dragon gegen eine einzelne Korvette der Hegemonie. Vier Schildseiten je
Schiff, Salve durch Halten im Ring des rechten Sticks laden und durch Loslassen feuern, Ausweichstoß, Energie auf Schilde,
Waffen oder Antrieb, Notreparatur mit zwei Sätzen Ersatzteilen. Die Richtmaß kündigt Bugkanonen, Breitseite, Torpedos und
Rammstoß an (Linie bernstein, dann rot); ausweichen oder mit voller Salve unterbrechen. Sie dreht offene Seiten weg, löst
sich zum Laden, ergibt sich, springt oder rammt, je nach Antwort auf ihren Funkspruch.
**Warum:** Nutzer: der Kampf wirke zu schnell, hektisch, wie ein Horden-Shooter; gewünscht gesetzter und brachialer.
**Weg:** Eigenes Spiel statt Sonderfälle im Welleneinsatz: Regeln ohne Grafik in `duelSim.ts`, Darstellung in `duel.ts`;
Schiffsbilder, Schadensbild, Wracks, Effekt-Ebene und Klänge mitbenutzt, `shooter.ts` unverändert. Ein Testspieler
(`tests/duelBot.ts`) spielt Duelle durch, Bilder über `scripts/duell-vorschau.mjs`. Gemessen (24 Duelle je Stufe):
im Mittel 110 bis 144 s Gefecht; Stufe 1 und 2 immer gewonnen, Stufe 5 in 5 von 24 verloren.
**Verworfen:** Dauerfeuer der Türme (nimmt der Salve das Gewicht) – sie schießen nur Torpedos ab. Unbegrenzt nachladende
Schildseiten: Gefechte liefen fest; jede Seite kommt nach einem Zusammenbruch schwächer wieder.
**Gelernt:** Parallele Rohre schießen an einem schmalen Schiff links und rechts vorbei – auf Gefechtsabstand einschießen.
Wenn der Gegner aufgibt, müssen die eigenen Kanonen sofort gesperrt sein, sonst feuert der Finger am Stick auf ein Schiff,
das sich ergibt.

## 2026-12-22 – Staffelmanöver ins Gefecht zeichnen
**Was:** Knopf „ST“ antippen (PC: G) oder von ihm weit ins Feld ziehen: starke Zeitlupe (Vorrat 5 s, lädt nach), Merkzettel
der Gesten, der ganze Bildschirm wird zur Zeichenfläche. Linie = Angriffsbahn, zwei Linien = Zangenangriff, Gegner
umkreisen = Einkesseln (erst rundum aufstellen, dann Zugriff), sich selbst oder ein Schutzziel umkreisen = Schutzring
(schießt Raketen ab), Zickzack = Sturmangriff (7 s, alle 25 s), Linie zum eigenen Schiff = Rückruf, Gegner oder Schiffssystem
antippen = Ziel. Schon beim Zeichnen steht da, was erkannt wurde und wie viele Ziele es trifft. Dauerbefehle durch kurzes
Wischen bleiben. Begleiter ziehen im Manöver Leuchtschweife, melden sich über Funk und feuern auch schräg zur Flugrichtung.
**Warum:** Nutzer: „mit Wischgesten können wir sicher auch interessante Konzepte entwerfen“, „richtig coole Umsetzung“.
**Weg:** Formerkennung ohne Spielbezug in `src/minigames/gestures.ts` (Umkehrungen, Gesamtdrehung, Schluss der Form; mit
wackligem Finger getestet), Deutung nach dem, was unter dem Strich liegt, in `shooter.ts`. Dadurch reichen wenige, naheliegende
Formen. Das Antippen des Knopfs schaltete vorher die Dauerbefehle durch, das macht jetzt das Wischen.
**Nebenbei:** Quer lagen „Gebündelt“ und „Halten“ übereinander.

## 2026-12-22 – Weniger, größere Bruchstücke; Plasmaball und Reißzahn neu
**Was:** Großkampfschiffe zerbrechen in zwei bis vier große Teile (Xenon K vorher acht). Plasmakugeln als eigene
Geschossart: kochender Ball mit weißglühenden Rissen, Fetzen und kurzem Schweif, eigene gut doppelt so groß, dazu ein
Zerplatzen beim Einschlag. Reißzahn (Waran): tropfenförmiger, gleißender Kopf mit spitz auslaufendem Flammenschweif.
Große Mündungsblitze sind weiche Lichtkugeln statt flacher Scheiben.
**Warum:** Nutzer: Plasma zu klein und schwach, Waran-Geschoss „wie ein langes Viereck“, lieber wenige große Wracks.
**Gelernt:** Die Flammenspur war nach vorn nicht begrenzt und lief bis zum Rand ihrer Zeichenfläche – Formen auf der
Grafikkarte immer an allen Seiten abschließen. Und wer Höfe begrenzt, muss prüfen, welche Geschosse nur aus Hof bestanden.

## 2026-12-21 – Leuchten gebändigt, Bruchstücke werden echte Wracks
**Was:** (1) Teilchen und Geschosse laufen über Sammelflächen mit Gleitkomma und werden am Ende belichtet: Kerne weich bis
voll hell, alle Höfe zusammen höchstens 38 %. Licht auf den Rümpfen und Streulicht im Nebel ebenso begrenzt. Schildlinie bei
kleinen Schiffen aus weniger, längeren Stücken; Systemzeichen auf klein dargestellten Schiffen nur für Ziel und Schwerpunkt.
Regler „Leuchtkraft“ (0–150 %) in den Einstellungen und im Pause-Menü. (2) Großkampfschiffe zerbrechen in vier bis neun große
Rumpfteile (quer an Spanten, breite Schiffe auch längs). Sie behalten ihre Schäden, glühen an den Kanten aus, qualmen etwa
eine Minute und bleiben die ganze Runde als Deckung liegen.
**Warum:** Nutzer: Schiff hinter dem Schildleuchten nicht mehr zu sehen, eigenes Schiff überstrahlt bei Schnellfeuer; Wunsch
nach „echten generierten Wracks“.
**Weg:** Ursache war reines Aufaddieren (Lichtspeicher ohne Grenze, 96 überlappende Schildstücke). Bruchstücke nutzen den
vorhandenen Wrack-Baustein (`cover.ts`), daher gelten Deckung, Abprallen und Umsteuern für alle Seiten sofort. Sie werden in
den letzten Bildern des Untergangs einzeln vorbereitet und sind erst fest, wenn kein Schiff mehr darin steckt. Verworfen:
Schlagschatten für Bruchstücke (Bildzeit 76 statt 7 ms im Testbrowser). Der Lichtspeicher liegt jetzt in halber Auflösung und
schlankem Format (weiches Licht, sieht gleich aus). Bildrate im Testbrowser unverändert (9 Bilder/s vorher wie nachher).

## 2026-12-21 – Großkampfschiffe zerlegbar: Schiffssysteme, Phasen, bleibende Schäden, Untergang
**Was:** Acht Großkampfschiffe (Zerstörer, Fregatte und Träger der Hegemonie, Xenon K, Piratenträger und -fregatte,
Kha’ak-Brutschiff und -Zerstörer) haben Schildgeneratoren, Brücke, Triebwerke, teils Hangar und einen Reaktor an echten
Stellen ihres Bilds (`src/minigames/capital.ts`). Der Rumpf ist offen, sobald die Generatoren fallen; unter 35 % Hülle liegt
der Reaktor frei (doppelter Schaden). Jede Fraktion wehrt sich anders (Breitseite, Minen und Alarmstart, Schwarm,
Neustart der Schildknoten). Schiffsriss mit Zustand der Systeme, antippen setzt den Schwerpunkt für Türme, Raketen und
Staffel. Einschläge und Ruß bleiben auf dem Rumpf, zerstörte Teile brennen, der Schild ist eine Energielinie um den Umriss.
Untergang: Explosionskette vom Heck zum Bug, Bruch am Reaktor, Druckwelle (reißt Jäger mit, kostet dich höchstens Schild).
**Warum:** Nutzer: „Es soll wirklich richtig gut werden.“ Vorher: alle Türme abschießen, dann ein Lebensbalken.
**Weg:** Systeme sind Teile wie die Türme (`parent`), daher treffen alle Waffen sie ohne Sonderfälle. Rumpftreffer zählen am
Rückgrat statt in einem Kreis, sonst verdeckt der offene Rumpf die Teile. Verworfen: Schaden als zwei zusätzliche Ebenen je
Bild (zu teuer), Schildkontur als hochskaliertes Leuchtbild (7 ms), Lochbilder mit gleichmäßigem Zackenrand (sahen aus wie
Zahnräder), große Feuerbälle in der Explosionskette (alles weiß). Verbesserungskarten warten, bis das Wrack zerborsten ist.
**Gemessen:** Zeit bis zur Zerstörung (Stufe 3, feste Lage, 4 Starts, vorher → nachher): Xenon K 18 → 29 s (Cobra),
11 → 19 s (Dragon); Piratenfregatte 7 → 14 s und 5 → 7 s; Kha’ak-Zerstörer 7 → 14 s und 5 → 8 s. Autopilot gegen Piraten,
24 Runden: Stufe 1 gewinnt er wie zuvor 21, Stufe 2 noch 13 statt 16. Boss-Ziel „unter 30 s“ auf 60 s angehoben.
**Gelernt:** Flog der Autopilot stur zuerst auf die Generatoren, gewann er auf Stufe 2 nur 5 von 24 – der schnelle Weg ist
der gefährliche. Das ist gewollt (Wahl zwischen sicher und schnell), beim Messen aber leicht mit „zu stark“ zu verwechseln.
**Nebenbei:** `tests/lenk.test.ts` schlug schon vorher fehl (die Mitte der langen Lenkachse wird am Rand verschoben, der Test
rechnete mit der Fingerstelle) – Test berichtigt.

## 2026-12-20 – Kamera und Lenkung im Pause-Menü, Ruhezone und Feinfühligkeit einstellbar
**Was:** Gemeinsames Bedienfeld „Kamera und Lenkung“ (`src/minigames/camPanel.ts`) in den Einstellungen und ganz oben
im Pause-Menü des Einsatzes – Werte wirken sofort, ohne den Einsatz zu beenden. Neu einstellbar: Ruhezone in der Mitte
der Lenkachse (3–35 %) und Feinfühligkeit der Mitte (Lenkkurve 1–3), dazu wie bisher Kamera dreht mit, Nachlauf,
Komfort-Abdunkelung, Blick nach vorn. Ohne Lenkrad zeigt das Feld nur „Blick nach vorn“.
**Warum:** Nutzer will im Spiel direkt ausprobieren statt jedes Mal den Einsatz zu beenden.
**Weg:** Ein HTML-Baustein plus ein Dokument-Lauscher für alle Regler und Schalter (`data-cam`, `data-cam-toggle`);
das Spiel liest die Werte in jedem Bild aus `camSettings()`.

## 2026-12-20 – Mitdrehende Kamera verträglicher (gegen Übelkeit)
**Was:** Lenkachse 1,6-mal so lang wie der Stick-Radius, Ruhezone etwas größer, Lenkkurve nicht mehr linear
(Exponent 1,9: in der Mitte sanft, außen voller Ausschlag) – weniger Herumzuppeln. Kameradrehung als kritisch
gedämpfte Feder (weicher Anlauf und Auslauf, kein Ruck) mit begrenzter Drehgeschwindigkeit, Standard-Nachlauf
„weich“ (0,75). Neu „Komfort-Abdunkelung“ (Standard an): bei schnellen Drehungen wird der Bildrand kurz dunkler,
wie in VR-Spielen gegen Bewegungsübelkeit; als CSS-Ebene unter den Tasten (kostet nichts).
**Warum:** Nutzer: „mir wird ein bisschen schlecht“, „weich ist angenehmer“, Lenklinie breiter, Mitte weniger empfindlich.
**Gelernt:** Übelkeit entsteht vor allem durch ruckartige Winkeländerungen und viel Bewegung im Augenwinkel – nicht
durch die Drehung selbst. Glatte Beschleunigung und weniger Randbewegung helfen mehr als langsamere Drehung.

## 2026-12-20 – Lenkrad: Kamera dreht mit, Blick nach vorn
**Was:** Bei Lenkrad-Steuerung dreht sich auf Wunsch die Welt um das eigene Schiff, das immer nach oben zeigt
(Einstellungen → Kampf · Steuerung: „Kamera dreht mit“, Standard an). Die Drehung folgt mit einstellbarem Nachlauf
(straff … weich), Ein- und Ausschalten blendet weich über. „Blick nach vorn“ (0–35 %) rückt das Schiff im Bild nach
hinten, damit vor ihm mehr zu sehen ist (mit Drehung Standard 22 %; ohne Drehung eigener Wert, Standard 0 – dann schaut
die Kamera in Flugrichtung voraus). Radar zeigt in Flugrichtung nach oben, Schadenszahlen bleiben aufrecht.
Im Hive und bei freier/automatischer Kamera dreht nichts.
**Warum:** Wunsch des Nutzers; Lenkrad lenkt links/rechts – eine mitdrehende Welt passt dazu.
**Weg:** Drehung als Bildschirm-Nachtransformation um die Mitte des Spielfelds (`applyRot`), dazu zentrale Umrechnung
Welt↔Bildschirm (`ws`, `sw`) für Antippen, Maus, Randpfeile, Klangpanorama, Lichtquellen, Schwaden und das
Nebelraster; der Nebel-Shader dreht seine Weltlage zurück. Hintergrund wird als Quadrat um den Drehpunkt gezeichnet
(deckt in jeder Lage ab, ohne Hochskalieren), Sichtprüfung über den umschließenden Kreis.
Der Nachlauf liegt in der Blickrichtung, nicht im Winkel – so passen Drehung und Vorausblick immer zusammen.

## 2026-12-16 – Comic-Bilder für Kapitel 1
**Was:** Die vier Bilder für „Vor elf Wochen“ und „Zhin-Werft, heute“ (vom Nutzer) ersetzen die Platzhalter: Xenon
brechen durchs Tor, Dock 2 brennt, Sae im Leitstand, die Werft im Notbetrieb. Saes Feld breiter, damit ihr Gesicht im
Hochformat nicht angeschnitten wird. Eigene Idee: das Torbild mit den dunklen, rot beleuchteten Schiffen passt zur
Hegemonie und liegt als `hegemonie-tor` für deren ersten Auftritt bereit.

## 2026-12-16 – Porträts Kerra Zhin
**Was:** Acht Bilder von Patriarchin Kerra Zhin (vom Nutzer) eingebunden: ernst, ruhig, zufrieden, kühl, wütend
(zeigt auf die Werft), nachdenklich (am Hologramm), zornig, stolz (Stapellauf im Hintergrund). In den Szenen
verteilt: wütend zum Einstieg „Elf Wochen …“, nachdenklich bei den Antwortwahlen, zornig beim Ultimatum der
Hegemonie; „stolz“ ist für den ersten Stapellauf vorgesehen. Import-Skript nimmt jetzt auch JPEG.

## 2026-12-16 – Hegemonie-Commander „Die Stimme“ und Szene
**Was:** Neun Bilder des Hegemonie-Commanders (vom Nutzer) als Figur „Die Stimme“ (Kennung HG-1) eingebunden; neue
Szene „Die Stimme“ (Akt III, Entwurf): abgefangene Sendung an die Familien, Ultimatum von sieben Tagen, Kerras
Antwort mit Wahl. Bilder mit eigenem Hintergrund laufen im Dialog bildfüllend mit leichter Bewegung, Ausschnitt je
Bild so gewählt, dass das Gesicht im Hochformat bleibt. Liste „Szenen“ in der Kampagne zum Ansehen aller Szenen.
**Weg:** `scripts/import-story.mjs` (volle Auflösung, WebP 0,95; Original in `grafik-vorrat/story/`).
Eigene Idee: das Bild in heller Marineuniform als `stimme-frueher` für einen späteren Rückblick vorgesehen (seine
Zeit vor der Hegemonie, passt zur Herkunft „Abgeschnittene“).

## 2026-12-16 – Szenen-Engine und Probeszene „Neuanfang in Zhin“
**Was:** Szenen erzählen die Kampagne mit Comic-Seiten (Felder erscheinen nacheinander, Erzählkästen, Sprechblasen),
Bildern mit langsamer Kamerafahrt und Dialogen mit großem Porträt, Namen in Figurenfarbe, Text Zeile für Zeile und
Antwortwahl mit eigenem Zweig. Probeszene zu Kapitel 1 (Rückblick auf den Xenon-Angriff, die Werft heute, Gespräch
mit Kerra und Sae Zhin). Knopf „Szene ansehen“ in der Kampagnenkarte.
**Warum:** Grundsatz des Nutzers: Geschichten groß erzählen (Bilder, Animation, Comic, Dialoge). Stil: gemalt-realistisch.
**Weg:** `src/data/scenes.ts` (Figuren, Szenen als Schritte), `src/ui/scene.ts` (Abspieler). Bilder kommen nach
`src/assets/story/` (`<figur>-<stimmung>`, Comic-Felder frei benannt); fehlt eines, zeigt die Szene das passende
Zhin-Szenenbild bzw. eine Silhouette (Split länglich, Mensch rund). Die Familien sind Split, die Hegemonie Menschen.

## 2026-12-16 – Kinoansicht
**Was:** Neuer Knopf (Abspielen-Symbol) in der Infozeile eines Schiffs startet die Kinoansicht: Die Kamera folgt dem
Schiff weich mit Vorhalt in Flugrichtung, der Zoom atmet langsam, alle Anzeigen und Kartenhilfen (Sechseck, Namen,
Routen, Spuren, Markierungen) sind aus, oben und unten schmale Kinobalken, Randabdunkelung. Das verfolgte Schiff
wird als Hauptdarsteller groß gezeigt. Bildunterschrift mit Sektor, Schiff und Tätigkeit blendet ein und aus;
beim Sprung durch ein Tor ein heller Übergang, dann der neue Sektorname. Steht das Schiff 12 s still, wechselt die
Regie zu einem Schiff, das unterwegs ist. Antippen zeigt „Foto“, „Nächstes Schiff“, „Beenden“; Zurück/Escape beendet.
Das Foto setzt alle Ebenen (Hintergrund, Karte, Effekte) zusammen und öffnet am Handy das Teilen-Menü (sonst
Herunterladen).
**Warum:** Brainstorming-Punkt 5, vom Nutzer gewählt.
**Weg:** `src/ui/cine.ts` setzt auf das vorhandene Folgen auf (Sektorwechsel über Tore inklusive). Erste Fassung war zu
weit weg und das Schiff winzig (auf der Karte maßstabsgetreu zu Stationen) – deshalb Zoom ×24 der Gesamtansicht und
Mindestgröße für das verfolgte Schiff.

## 2026-12-16 – Sonnenlicht: Vorberechnen ohne Ruckeln, Schalter zum Vergleichen
**Was:** Das Vorberechnen des Stationslichts stört die Bildrate nicht mehr; neuer Schalter „Sonnenlicht auf
Stationen“ (Einstellungen → Darstellung) zum Vergleichen auf dem Gerät.
**Warum:** Nutzer: „besser, aber ruckelt immer noch“.
**Weg:** Jede neue Fassung hatte das Quellbild neu hochgeladen (samt Mipmaps) und das Ergebnis synchron von der
Grafikkarte zurückgelesen – beim Zoomen und bei drehenden Schiffen laufend. Jetzt: Quellbilder einmal hochgeladen
(höchstens 24 gehalten), Rücklesen asynchron (`createImageBitmap`), höchstens eine Fassung je Bild und nur, wenn der
Zoom eine Viertelsekunde stillsteht; bis dahin eine vorhandene Fassung anderer Größe.

## 2026-12-16 – Sonnenlicht vorberechnet (Bildrate brach bei Stationen ein)
**Was:** Das Sonnenlicht auf Stationen und Schiffen kostet beim Zeichnen nichts mehr; die Bildrate bleibt mit
Stationen im Bild wie ohne Licht.
**Warum:** Nutzer meldete: sobald eine Station im Bild ist, bricht die Bildrate extrem ein.
**Weg:** Ursache: Jedes Stationsbild wurde ein zweites Mal in eine Maske gezeichnet und diese bildschirmgroße Maske
in jedem Bild an die Grafikkarte übertragen (samt Mipmaps) – in Safari teuer, weil 2D auf dem Prozessor läuft.
Neu (`src/render/litBake.ts`): Je Bild, Lichtrichtung (16 Stufen) und Größenstufe (64–1024 px, passend zur
Anzeige) wird die beleuchtete Fassung einmal auf der Grafikkarte gerechnet und zwischengespeichert (höchstens drei
neue je Bild, Speicher begrenzt); beim Zeichnen wird nur das Bild getauscht. Die erste vorberechnete Fassung in voller
Größe flimmerte beim Verkleinern körnig – daher die Größenstufen und eine gröbere Oberflächenform.
**Gelernt:** Effekte, die jedes Bild eine bildschirmgroße 2D-Fläche erzeugen und hochladen, sind in Safari keine
Option – Ergebnisse vorberechnen und zwischenspeichern. Und: vor dem Abgeben im Testbrowser die Bildzeit mit und
ohne den neuen Effekt vergleichen (hier hätte die Messung den Einbruch gezeigt).

## 2026-12-16 – Sonnenlicht auf Stationen und Schiffen (Sektorkarte)
**Was:** Stationsmodule und Schiffe auf der Sektorkarte werden von der Sonne des Sektors beleuchtet: Lichtkante und
Glanz auf der Sonnenseite, leicht abgedunkelte Schattenseite, Lampen und Fenster leuchten dort weiter. Farbe und
Stärke nach dem Sonnenlicht des Sektors.
**Warum:** Brainstorming-Punkt 4 („Licht auf den Stationen“), vom Nutzer gewählt.
**Weg:** Wie das Rumpflicht im Kampf: Während des normalen Zeichnens wird `drawImage` gespiegelt und alle
Stations- und Schiffsbilder landen verkleinert (1,5 Bildpunkte je CSS-Pixel) in einer Maske. Ein Shader auf der
Teilchen-Ebene errechnet aus der Helligkeit die Oberflächenform (fein aus Nachbarpunkten, grob aus einer kleineren
Mip-Stufe der Deckkraft für die Wölbung des ganzen Moduls) und beleuchtet sie von der Sonne her. Lichtpunkte erkennt
er als „deutlich heller als die Umgebung“ und nimmt sie vom Schatten aus. Erste Fassung war zu dunkel (Schatten bis
50 %) – auf 32 % zurückgenommen, Licht verstärkt.

## 2026-12-16 – Kartenteilchen auf WebGL
**Was:** Funkenregen (Modul fertig, Schiff vom Stapel), Sprungblitze an Toren, Schweißfunken, Gesteinsbröckchen und
Gasfäden der Sektorkarte zeichnet jetzt die Teilchen-Ebene der Grafikkarte (dieselbe wie im Kampf): Funken als
glühende Schweife, weiche Lichtblitze und Ringe.
**Warum:** Roadmap Punkt 2. Viele aufaddierte Leuchtteilchen sind in Safaris 2D teuer.
**Weg:** Eigene FxGL-Instanz je Kartenfläche über der 2D-Fläche; Teilchen in Bildschirmkoordinaten umgerechnet
(Lebensdauer läuft dort aufwärts). In der Sektorenkarte ausgeblendet. Das „Anstrahlen“ von Stationen auf der Karte
zurückgestellt: dort gibt es kaum Lichtquellen, die das rechtfertigen.

## 2026-12-16 – Vollbild
**Was:** Schalter „Vollbild“ in Einstellungen → Darstellung: blendet Browserleiste, Tabs und am PC die Taskleiste aus.
Eingeschaltet (Standard) schaltet das erste Tippen nach dem Laden das Vollbild ein. Auf dem iPhone (kennt kein
Vollbild für Webseiten) steht stattdessen der Hinweis auf „Zum Home-Bildschirm“; als Web-App installiert startet das
Spiel randlos (Manifest jetzt `display: fullscreen`).
**Warum:** Wunsch des Nutzers (beim Sonnensimulator entdeckt).
**Weg:** `src/ui/fullscreen.ts` (Fullscreen-API mit webkit-Varianten). Browser erlauben das Einschalten nur nach einer
Berührung, daher „erstes Tippen“. In automatisierten Prüfungen (`navigator.webdriver`) bleibt es aus, sonst ändert
sich die feste Fenstergröße.

## 2026-12-16 – Roadmap korrigiert
**Was:** Die erste Roadmap nannte längst Umgesetztes (Konvoi, Station verteidigen, Wracks als Deckung, Hive-Fundstücke…).
**Gelernt:** `ideen.md` ist kein Stand – Vorhaben immer gegen den Code prüfen, bevor sie als offen gelten.

## 2026-12-16 – Sektorenkarte (Galaxie) auf WebGL und aufgewertet
**Was:** Die Sektorenkarte zeichnet Hintergrund, Glas-Sechsecke, Ränder und Sprungtor-Verbindungen auf der
Grafikkarte; Namen und Symbole bleiben 2D. Aufgewertet: echte Leuchtränder an eigenen Sektoren (Warnung pulsiert
sanft orange), ziehende Nebelschleier und funkelnder Sternenstaub im Farbton jedes Sektors, heller Glassaum an der
Kante, ruhiges Licht im eigenen Aufenthaltssektor, Auswahlwelle mit Leuchten. Auf eigenen Verbindungen laufen
Lichtpulse in beide Richtungen (statt eines pendelnden Lichts). Hinter der Karte liegt eine Sternenebene, die
beim Verschieben langsamer mitgleitet (Tiefe). Namen haben einen weichen Schatten statt shadowBlur.
**Warum:** Wunsch „Galaxiekarte auf WebGL, insgesamt aufwerten“. shadowBlur an jedem eigenen Rand, jeder Verbindung
und jedem Namen ist in Safari eine der teuersten 2D-Funktionen.
**Weg:** Eigene WebGL-2-Ebene (`galaxyGL.ts`) unter der 2D-Fläche, drei Programme: Hintergrund (zwei Texturen mit
Überblendung plus Sterne), Sechsecke (Abstandsfunktion, alles in einem Shader), Linien/Ringe/Punkte/Schatten
(Kurven in Stücke mit Weglänge zerlegt, flache Enden, damit nichts doppelt aufleuchtet). Bildaufbau: Hintergrund →
Verbindungen → Sechsecke → Lichtpunkte und Namensschatten. Ohne WebGL 2 der alte 2D-Weg.
**Gelernt:** Bei Linien aus Stücken flache Enden verwenden – runde Enden addieren sich an den Fugen zu Perlen.

## 2026-12-16 – Sektorkarte: Hintergrund und Gasschleier auf WebGL
**Was:** Auf der Sektorkarte liegen jetzt alle Hintergründe (Szene, Bild-Hintergrund, erzeugter Sternenhimmel mit
Nebel) und die großen Gasschleier der Felder auf der Grafikkarte. Der erzeugte Nebel gleitet beim Verschieben
stufenlos statt in ganzen Pixeln; Bild-Hintergründe kommen in Originalauflösung auf die Grafikkarte (Mipmaps) statt
vorab verkleinert.
**Warum:** Wunsch „Sektorkarte auf WebGL“. Beim Verschieben im erzeugten Modus wurde je Pixel Verschiebung ein
bildschirmgroßes Bild neu zusammengesetzt; herangezoomte Gasfelder sind mehrere Bildschirme große, gedrehte Bilder
mit Deckkraft – beides teuer für Safaris 2D.
**Weg:** `drawBackdrop` zeichnet über `drawBelow` (Aufzeichnung → BgGL) und nimmt die Gasschleier im selben
Durchgang mit (`paintGas`). Sie liegen dadurch unter Sechseck und Aufklärungsschatten – stimmiger als vorher.
Gesteinsfelder, Stationen, Schiffe und Beschriftung bleiben 2D (einzelne Bilder, Text). Verglichen gegen 2D in
beiden Hintergrundmodi: gleich.

## 2026-12-16 – Strahlen, Triebwerke, Ionenschleier und Kettenblitze auf WebGL
**Was:** Laser- und Kyon-Strahlen (mit fließenden Energiekugeln und gleißendem Austritt), Triebwerksglühen der Jäger,
Ionenschleier (jetzt wabernde Wolke mit feinen Entladungsadern) und Kettenblitze zeichnet die Grafikkarte. Damit läuft
der Kampf bis auf Schiffsbilder, Ladelinien und Anzeigen ganz auf der Grafikkarte.
**Warum:** Nächster Schritt nach den Geschossen; im Nebel wurden diese Effekte zusätzlich ein zweites Mal in 2D über
den Dunst gemalt.
**Weg:** Alles als weitere Einträge im Geschoss-Programm (`boltFrame`), neue Art 4 „Ionenschleier“ (fbm-Wolke). Der
zweite 2D-Durchgang über dem Nebel entfällt mit Effekt-Ebene: der Nebel streut ihr Licht selbst (Lichtquellen waren
schon gesammelt). Ladelinien (gestrichelt) bleiben 2D – das ist Anzeige, kein Licht.

## 2026-12-16 – Leuchteffekte im Kampf auf WebGL, Rümpfe werden angestrahlt
**Was:** Geschosse, Lanzen, Strahlentürme und Raketenschweife zeichnet jetzt die Grafikkarte: weißglühender Kern,
farbiger Hof, Spur, die nach hinten verblasst und mit dem Tempo länger wird; Reißzahn als flackernde Flammenzunge
(weiß → Waffenfarbe → Rot), Plasma als wabernde Kugel, Lanzen und Schneidstrahlen flackern über die ganze Länge.
Neu: Explosionen, Geschosse, Lanzen und Strahlen **strahlen die Rümpfe in der Nähe an** – auch ohne Nebel. Raketen
ziehen einen kurzen, heißen Abgasschweif.
**Warum:** Wunsch „Leuchteffekte und Anstrahlen auf die Grafikkarte, Projektile aufs nächste Level“.
**Weg:** Lichtspeicher (nah/weit) aus dem Nebel gelöst und jedes Bild gefüllt (`collectLights`); Lichtblitze der
Explosionen entstehen jetzt immer, nicht nur im Nebel. Für das Anstrahlen zeichnet `beginHull` alle Körper (Asteroiden,
Wracks, Schiffe) während des normalen Zeichnens verkleinert (CSS-Auflösung) in eine Rumpfmaske mit, indem `drawImage`
dieser Fläche kurz gespiegelt wird – kein zweiter Zeichendurchlauf. Der Rumpflicht-Shader rechnet Maske × Licht auf.
Geschosse als ein instanziertes Programm mit vier Arten (Spur, Flamme, Kugel, Strahl). Ohne WebGL 2 bleibt alles in 2D.
Verworfen: Schiffe in eine eigene, volle Fläche zeichnen und hochladen (jedes Bild mehrere MB Übertragung).
**Gelernt:** Licht als eigener Durchgang vor allen Verbrauchern (Rumpf, Nebel) – dann nutzen beide dasselbe Licht.

## 2026-12-16 – Staubstreifen der Sektor-Szene im Shader
**Was:** Der weiche Übergang an abgeschnittenen Bildkanten großer Objekte (z. B. Station oben auf der Sektorkarte) wird
ganz auf der Grafikkarte gerechnet.
**Warum:** Wunsch des Nutzers; bisher je Bild auf dem Prozessor zusammengesetzt (Zwischenfläche, zwei Verläufe) und
hochgeladen.
**Weg:** Eigener Befehl der Aufzeichnung (`band`): Der Shader liest die Himmelstextur an der richtigen Stelle
(Verschiebung, Drehung im Hochformat, Maßstab als Abbildung Streifen → Textur), dunkelt um 15 % ab und rechnet die
senkrechte und waagrechte Ausblendung selbst. Ohne WebGL bleibt die 2D-Fassung. Vergleich auf der Sektorkarte: gleich.

## 2026-12-16 – Sektor-Szene auf WebGL (Kampf aus der Spielwelt und Sektorkarte)
**Was:** Die mehrschichtige Sektor-Szene (Himmelston, Nebel- und Sternebenen, Stationen, Wracks, Planeten,
Lichteffekte, Staubstreifen) zeichnet jetzt die Grafikkarte – im Kampf aus der Spielwelt und auf der Sektorkarte des
Hauptspiels, die sie jedes Bild neu zeichnet.
**Warum:** Wunsch des Nutzers; die Szene besteht aus mehreren bildschirmfüllenden Bildern und Verläufen.
**Weg:** Aufzeichnung erweitert (Kreise, Vielecke, Linien, lineare Verläufe, aufaddiertes Licht, Helligkeitsfilter,
Momentaufnahmen von Zwischenflächen, die sich im selben Bild ändern) und `drawBelow(ctx, draw)`: legt unter eine
beliebige 2D-Fläche eine WebGL-Ebene. Fehler beim ersten Vergleich: Stationskörper fehlte – das Hochladen der jedes
Bild neuen Staubstreifen-Textur band sie an Texturstelle 0, bevor die wartenden Vierecke gezeichnet waren; jetzt wird
über Stelle 1 hochgeladen. WebGL-Ebenen tragen `data-gl`; `battle-bg-shot` misst am Bildschirmbild.
**Gelernt:** Beim Zusammenfassen von Zeichenaufrufen darf nichts den gebundenen Zustand ändern, bevor die wartenden
Aufrufe gezeichnet sind. Vergleich WebGL gegen 2D mit gleichem Stand findet solche Fehler sofort.
**Offen (erledigt, siehe oben):** Staubstreifen als Shader.

## 2026-12-16 – Kampfhintergründe auf WebGL
**Was:** Himmel, Sterne, fernes Objekt (Mond, Tor, Gasriese …), Himmelsnebel, Tiefenebenen (Wracks, Asteroiden,
Staub) und Schwebestaub aller Kampfhintergründe zeichnet jetzt die Grafikkarte auf einer eigenen Ebene unter der
Spielwelt. Ohne WebGL 2 wie bisher in 2D.
**Warum:** Nächster Schritt der Umstellung (Erkenntnis 2): bildschirmfüllende Nebelbilder und große Ebenen-Bilder.
**Weg:** Keine zweite Fassung der Hintergrund-Logik: `battleBg.ts` zeichnet unverändert in eine Aufzeichnungs-Fläche
(`RecCtx` in `src/minigames/bgGL.ts`), die nur die zehn benutzten Befehle mitschreibt (Verschieben, Drehen, Deckkraft,
Mischung, Flächen, radiale Verläufe, Bilder); `BgGL` spielt sie ab – Verläufe im Shader, Bilder als Texturen mit
Mipmaps und anisotroper Filterung, Bildschirm-Mischung exakt als Mischfunktion (Quelle + Ziel · (1 − Quelle)),
aufeinanderfolgende gleiche Bilder in einem Aufruf. Vergleich mit gleichem Zufallsstart: gleiches Bild.
**Gelernt:** Bestehende 2D-Logik lässt sich über eine Aufzeichnungs-Fläche auf WebGL bringen, ohne sie neu zu schreiben.

## 2026-12-16 – Monde überarbeitet: ganz im Bild, angestrahlt, ohne dunklen Hof
**Was:** Die Monde sind kleiner und ganz im Bild (die Trümmerseite wird nicht mehr von Bildrand und Anzeigen
abgeschnitten), heller angestrahlt, nur leicht dunstig. Die Hinterlegung hat die Farbe des Himmels und liegt vor den
Himmelsnebeln: sie deckt nur die Sterne zwischen den Brocken ab und ist selbst nicht zu sehen.
**Warum:** Der Nutzer war mit den Aufnahmen nicht zufrieden und bat, selbst zu prüfen, was eigentlich erwartet wird.
**Weg:** Eigene Durchsicht der Aufnahmen: (1) die dunkle Hinterlegung war als brauner Schmutzhof um den Mond sichtbar,
(2) Monde ragten aus dem Bild, (3) zu stark abgedunkelt („Ferne“ durch Dunkelheit statt durch Größe, langsame
Bewegung und leichten Dunst – im All gibt es keine Luft). Reihenfolge jetzt: Himmel → Sterne → Hinterlegung →
Himmelsnebel → Mond.
**Gelernt:** Nicht den Wortlaut einer Rückmeldung abarbeiten, sondern das Ziel dahinter („glaubwürdig“) selbst an den
Aufnahmen prüfen – und Zwischenlösungen (Wolke, Hinterlegung) daraufhin ansehen, ob sie selbst neue Fehler sichtbar
machen.

## 2026-12-16 – Vier zerbrochene Monde zur Auswahl
**Was:** Bei den Piraten erscheint je Karte zufällig einer von vier zerbrochenen Monden (der bisherige und drei neue
Bilder des Nutzers) – nie zwei zugleich, es gibt nur ein fernes Objekt.
**Warum:** Wunsch des Nutzers nach mehr Abwechslung, glaubwürdig eingebunden.
**Weg:** Neues Skript `scripts/import-mond.mjs`: Hintergrund wird von den Bildrändern aus flächig erfasst und dort weich
nach Helligkeit freigestellt (Staub bleibt halbdurchsichtig in seiner Farbe); was der Hintergrund nicht erreicht, bleibt
deckend. Alle Monde mit deckender Hinterlegung aus der eigenen Form. Originale in `grafik-vorrat/monde/`. Neue Monde
weiter ins Bild gerückt, damit die Trümmerseite nicht abgeschnitten wird.

## 2026-12-16 – Mond ohne Durchsicht an den Bruchkanten
**Was:** Zwischen den Brocken und an den Kanten des zerbrochenen Monds schaut man nicht mehr in den Himmel: dahinter
liegt eine deckende Staubmasse in seiner eigenen Form.
**Warum:** Rückmeldung des Nutzers: die Trümmerwolke deckte die Lücken nicht verlässlich ab.
**Weg:** Die Wolke war ein fremdes Staubbild mit eigener Form. Jetzt wird aus dem Mondbild selbst einmal eine
Hinterlegung berechnet: Form klein gerechnet, durch ringförmig versetztes Zeichnen ausgedehnt, dunkel gefüllt, weich
groß gerechnet, Staubstruktur darüber.
**Gelernt:** Abdeckungen aus der Form des Objekts ableiten, nicht aus einem beliebigen Wolkenbild.

## 2026-12-16 – Tiefe im Hintergrund, Mond in Trümmerwolke, glühende Bruchkanten, Kristallsplitter als Bild
**Was:** Hintergrundebenen mit Luftperspektive (je ferner, desto mehr Dunst in Himmelsfarbe); feste Körper werden nie
mehr durchsichtig. Der zerbrochene Mond der Piraten liegt in einer Trümmer- und Staubwolke (dahinter deckend, davor
ein Hauch) und ist am dunstigsten. Bruchstücke sterbender Schiffe haben glühende Bruchkanten, die abkühlen. Die
Kristallsplitter der Kha'ak sind die Hive-Kristallbilder statt gezeichneter Nadeln.
**Warum:** Rückmeldung des Nutzers: naher Asteroid blass, ferner Mond kräftig – verkehrte Tiefe; Mond wirkte
hineingesetzt (Brocken ins Leere); Kristalle minderwertig gezeichnet; Bruchkanten sollten glühen.
**Weg:** Ursache der verkehrten Tiefe war der Testschalter „Kulisse blasser“: er machte nahe Ebenen durchsichtig und
weich (je näher, desto stärker). Jetzt Dunst je Tiefe in der einmal berechneten, eingefärbten Fassung. Erster Versuch,
die Himmelsnebel vor den Mond zu legen, verschluckte ihn fast ganz → zurück hinter den Mond, Dunst im Mondbild
selbst. Bruchstücke werden beim Zerbrechen einmal vorberechnet (Teilbild, verkohlte Fassung, Glutkante auf die
Rumpfform zugeschnitten) – je Bild nur drei fertige Bilder. Kristalle als Textur im Teilchen-Shader.
**Gelernt:** Tiefe entsteht durch Dunst und Kontrast, nie durch Durchsichtigkeit fester Körper. Gezeichnete Formen
neben KI-Bildern fallen sofort als minderwertig auf – vorhandene Bilder nutzen.

## 2026-12-15 – Explosionen je Fraktion, Schiffe zerbrechen
**Was:** Eigene Explosion je Fraktion: Piraten schmutziges Feuer, schwerer schwarzer Rauch, viel Schrott; Xenon roter
Glutstil mit dunklem Metall, rotglühenden Kanten und rotem Funkenschauer, kaum Rauch; Kha'ak violettes Plasmafeuer,
leuchtende Kristallnadeln, Leuchtstaub statt Rauch; Hegemonie bläuliches Plasmafeuer, Stahl mit weißblauen Glutkanten.
Große Schiffe bleiben bis zur Schlussexplosion ganz sichtbar und verkohlen nach und nach; im Moment der Schlussexplosion
zerbricht der Rumpf entlang gezackter Bruchlinien in 7–10 Stücke, die auseinandertreiben, sich drehen und Rauch und
Glut hinter sich herziehen.
**Warum:** Wunsch des Nutzers (Fraktionen); Rückmeldung: Schiffe wurden während der Sterbeanimation durchsichtig,
statt erst beim Explodieren zu vergehen.
**Weg:** Stiltabelle `EXPL` in `shooter.ts`; Machart der Splitter (`tone`) im Shader. Die Sterbeanimation nutzte
einen Bildfilter (brightness/sepia) je Bild auf dem großen Schiffsbild – in Safari teuer; ersetzt durch eine einmal
berechnete verkohlte Fassung, die darübergeblendet wird. Bruchstücke: das Bild wird je Stück mit einem Polygon
zugeschnitten (Strahlen vom Bruchpunkt, je Schnitt ein geteilter Knickpunkt – lückenlos).
**Gelernt:** Der Nutzer wünscht ausdrücklich, dass ich mitdenke und eigene Ideen einbringe (z. B. Blau für die Hegemonie
von selbst gewählt). Verkohlte Teile vor dunklem All nicht zu dunkel machen, sonst sieht man sie nicht.

## 2026-12-15 – Explosionen aufgewertet
**Was:** Explosionen bestehen jetzt aus Lichtblitz, mehreren wogenden Rauchwolken (hinter dem Feuer, anfangs vom
Feuer angeleuchtet), brodelndem Feuerball mit weißglühendem Kern und sich auflösendem Rand, kantigen Metallsplittern mit
Licht- und Schattenseite, Glanzkante und abkühlenden Glutkanten, großen glühenden Brocken mit Rauchspur, Funken mit
weißem Kern und Schein, treibender, flackernder Glut und einer weichen, flimmernden Druckwelle.
**Warum:** Rückmeldung des Nutzers: wirkte wie Platzhalter, besonders die einfarbigen Splitter.
**Weg:** Alles im Teilchen-Shader (`src/minigames/fxGL.ts`): Rauschen (fbm) für Feuer und Rauch, Splitterform je
Zufallswert, Alter und Zufall je Teilchen an die Grafikkarte. Vorher lag eine einzige Rauchscheibe über dem Feuerball.
Prüfung in fester Testlage (angehalten, Explosion in drei Altersstufen nebeneinander); erste Aufnahme taugte nicht
(hinter den Anzeigen, heller Hintergrund).

## 2026-12-15 – Licht im Nebel: Streuung und Auslöschung
**Was:** Das Streulicht wirkte wie ein Bloom-Effekt. Jetzt reicht Licht im dichten Nebel nicht mehr weit (enger,
dichter Lichtball, rundherum dunkel), im dünnen weit, aber schwach; das Streulicht nimmt die Farbe des Nebels an;
Leuchtspuren werden im dichten Nebel teils verschluckt statt heller.
**Warum:** Rückmeldung des Nutzers: zu sehr Bloom, im dichten Nebel sollte es auch abdunkeln.
**Weg:** Physik des Nebels: er streut (hellt auf) und schluckt (Auslöschung, exp(−Dichte · Weg)). Zwei Lichtspeicher
(enger und weiter Abfall, in einem Durchgang über zwei Ausgänge), je Ort nach Dichte gemischt: der weite Anteil fällt im
dichten Nebel exponentiell ab. Sättigung niedriger angesetzt.
**Gelernt:** Licht in einem Medium braucht immer beides – nur Streuung sieht aus wie Bloom.

## 2026-12-15 – Echte Lichtstreuung im Nebel
**Was:** Alle Lichtquellen erhellen den Nebel: Geschosse, Raketen, Explosionen und Mündungsblitze, Gewitter, Triebwerke
der Jäger, Laser- und Kyon-Strahlen, Ionenwolken, Blitzeinschläge. Wie stark, hängt von der Dichte am Ort ab – im
dünnen Nebel ein schwacher, kleiner Hof, im dichten ein heller, weiter Schein; nah am eigenen Schiff (dort ist der Nebel
ausgedünnt) kaum etwas.
**Warum:** Der Nutzer vermisste die Wechselwirkung von Licht und Nebel. Vorher wurde ein fester Schein über den Nebel
gemalt (nach Dichte stärker oder schwächer) – das Licht hat den Nebel selbst nicht beleuchtet; Mündungsblitze waren auf
40 gleichzeitig begrenzt.
**Weg:** Jede Quelle wird als weicher Lichtfleck (Abfall ~ 1/Abstand²) in einen Lichtspeicher auf der Grafikkarte
addiert (Gleitkomma, wenn das Gerät es kann); beim Zusammensetzen des Nebels mal Dichte (Dunst + Gas der Schwaden).
Erster Versuch zu hell: Dauerfeuer überlagerte sich zu weißen Flecken → Stärken gesenkt und weiche Sättigung (wie
Belichtung, Farbton bleibt). Die aufgemalten Scheine entfallen auf der Effekt-Ebene; die Leuchtspuren selbst bleiben
über dem Nebel sichtbar. Obergrenze der Mündungsblitze entfernt.
**Gelernt:** Lichter in einer festen Testlage prüfen (angehalten, Geschosse in verschiedenen Abständen), nicht in einer
zufälligen Kampfszene – dort lässt sich die Stärke nicht beurteilen.

## 2026-12-15 – Nebel, Dunkelheit und Licht im Hive auf WebGL
**Was:** Der Nebel (Dunst, Schwaden, Licht von Gewittern, Explosionen und Kyon-Strahlen auf den Schwaden) und die
Dunkelheit im Hive (Lichtkegel, Dunst im Kegel, Schein ums Schiff und vom Kern, Torschatten mit Blick durch die Öffnung,
Unruhe-Rand) rechnet jetzt die Effekt-Ebene. Die Dunkelheit in voller Auflösung statt halber, der Lichtkegel als Formel
im Shader statt als Lichtbild – stufenlos bei jeder Größe.
**Warum:** Wunsch des Nutzers nach den Teilchen. Der Nebel brauchte bis zu vier bildschirmgroße Zwischenflächen je Bild
mit drei Mischmodi; die Dunkelheit lief zum Sparen in halber Auflösung (gegen den Grundsatz in CLAUDE.md).
**Weg:** Effekt-Ebene zeichnet nacheinander Dunkelheit → Teilchen → Nebel (`src/minigames/fxGL.ts`). Die Schwaden werden
in eine eigene Fläche gemischt (Bildschirm-Mischung, Reihenfolge egal), danach Dunst und Schwaden in einem Durchgang
zusammengesetzt; der Abstand zur Schiffshülle kommt wie bisher als grobes Raster, jetzt als Textur. Was über der
Dunkelheit bzw. dem Nebel liegen muss (Lichter und Schüsse im Hive, Schüsse im Nebel), zeichnet die Anzeigen-Fläche.
Teilchen liegen wieder unter dem Nebel. Vergleich im Testbrowser je mit gleichem Zufallsstart (Nebel, Tor im Hive):
gleiches Bild.
**Grenzen:** Die Bildschirm-Mischung der Schwaden ist über die Ebenen hinweg angenähert (der Browser kann Ebenen nur
überblenden); Lichter und Schüsse auf der Anzeigen-Fläche werden über der Welt überblendet statt aufaddiert.

## 2026-12-15 – Ebenen aufgeteilt, Teilchen auf WebGL, Messanzeige als Entwicklerschalter
**Was:** Explosionen, Feuerbälle, Rauch, Druckringe, Funken und Bröckchen aller Kampfeinsätze zeichnet jetzt die
Grafikkarte; bis zu 4 000 Teilchen gleichzeitig statt 1 500. Fünfmal schnell auf den Titel oben links tippen schaltet
eine Messanzeige ein (Bildrate, Logik, Zeichnen, Teilchen, welche Ebenen in WebGL laufen) – in jedem Einsatz.
**Warum:** Ruckeln bei Flak-Salven. Jeder Feuerball und jede Rauchwolke legte je Bild einen eigenen Farbverlauf an und
wechselte den Mischmodus (siehe Erkenntnis 2). Messen sollte künftig auf dem Gerät möglich sein, ohne Umbau.
**Weg:** Ebenen von unten nach oben: [Hive-Umgebung WebGL] → Spielwelt 2D → Teilchen WebGL (`src/minigames/fxGL.ts`,
ein instanzierter Zeichenaufruf, Form je Art im Shader) → Anzeigen und Tasten 2D (eigene durchsichtige Fläche).
Leuchtende Teilchen werden aufaddiert (vormultipliziertes Licht mit Deckkraft 0), deckende überdecken. Ohne WebGL 2 wie
bisher alles auf einer 2D-Fläche. Im Testbrowser mit gleichem Zufallsstart gegen den 2D-Weg verglichen: gleiches Bild.
**Offen:** Teilchen liegen jetzt über dem Nebel statt darunter (Explosionen leuchten durch). Der Nebel kommt als
nächstes selbst in die WebGL-Ebene, dann wieder in richtiger Reihenfolge.

## 2026-12-15 – Protokoll angelegt
**Was:** dieses Protokoll mit Rückblick und gesammelten Erkenntnissen.
**Warum:** Wunsch des Nutzers – nachvollziehbar machen, was wann warum geändert wurde, und Fehler nicht doppelt machen.
Der Chatverlauf ist begrenzt; die Commit-Meldungen sagen nur *was*, nicht *warum*.

## 2026-12-14/15 – Hive-Kernraum ruckelte bis zum Stillstand → Umgebung auf WebGL
**Was:** Im Kernraum fiel die Bildrate nach kurzer Zeit auf 0–1 fps. Jetzt 82 fps (12 ms je Bild) auf dem iPhone.
**Warum:** Spielbarkeit; der Nutzer schlug selbst WebGL vor.
**Weg:**
- Versuch 1: Herz und Adernkranz zu einem Bild zusammengesetzt, kleinerer Kernschein, kein doppelter Boden – keine
  Wirkung.
- Versuch 2: Schmuckbilder verkleinert (Grafikspeicher) – keine Wirkung, zurückgenommen (Qualität).
- Versuch 3: Messanzeige im Spiel (Zeit je Teil, Teile per Antippen abschaltbar). Ergebnis auf dem Gerät: Zeit landet
  in harmlosen Funktionen (Blitze am Kern), abgeschaltete Umgebung hilft am deutlichsten.
- Versuch 4: Leuchtpunkte als fertige Bilder statt je Bild ~100 neuer Farbverläufe – sinnvoll, aber nicht die Ursache.
- Lösung: Boden, Kernboden, Kernschein, Herz, Wände (Gewebe, Glanz, Aderwellen, Unruhe), Fußschatten, Saum und
  Nebengänge als eigene WebGL-2-Ebene unter der 2D-Fläche (`src/minigames/hiveGL.ts`). Texturen in Originalgröße mit
  Mipmaps und anisotroper Filterung. Ohne WebGL 2 und am Eingang zeichnet weiter der 2D-Weg.
**Gelernt:** Erkenntnisse 1–4. Die Ursache war von Anfang an die Technik (große Musterflächen in Safari), nicht die
Menge der Bilder. Früher messen hätte zwei Tage gespart.

## 2026-12-09/10 – Einsatz „Ins Innere des Hives“
**Was:** neuer Kha'ak-Einsatz nur für S-Jäger: Labyrinth mit Verwachsungen, Scheingängen und versteckten Nischen,
Dunkelheit mit Scheinwerferkegel, Schläfer, Logbuch-Fragmente der „Kreuzotter“, Rätsel, Schließmuskeln, Flucht nach
Zerstörung des Kerns; eigene generative Musik und Raumklang; echte Texturen und Bilder (Bildvorrat `grafik-vorrat/hive/`).
**Warum:** Idee des Nutzers; erst als Code-Grafik, dann mit eigenen Motiven.
**Weg:** Erst zu schwer und zu hektisch → „Der schlafende Hive“ (halbes Tempo, Unruhe statt Dauerangriff, mysteriöser).
Saum zuerst als Quader mit schwarzen Resten → Freistellen per Flutfüllung, weiches Ausblenden, Muster fest im Raum.
Frühes Ruckeln mit Texturen → Kacheln fertig zusammengesetzt, bilinear gezeichnet.
**Gelernt:** Neue Grafik früh auf dem Gerät prüfen (siehe Eintrag oben).

## 2026-12-01/04 – Split-Sturmfregatte „Waran“, Cobra, Sticks
**Was:** Waran mit Werftwaffen (Reißzahn, Hetzer, Schlächter) und Spezialfähigkeit Durchbrand; Glutring mit Restzeit an
der Spezialtaste; Cobra mit Feuerleitung statt Begleitjägern; S-Jäger seitwärts flinker, Taste „Ziel halten“; Sticks
einstellbar (Editor „Tasten und Sticks“).
**Warum:** Wünsche des Nutzers; Begleitjäger waren schwer nachvollziehbar, S-Jäger zu schwach.

## 2026-11-26/30 – Neue Fraktion Hegemonie
**Was:** Zerstörer mit Zwillingsgeschützen und XL-Drillingstürmen, Korvette, Fregatte, Jägerstaffeln, Träger, Bomber,
Torpedos; Splittergranate (Flak) mit Detonation, Rauchring und Splittern; Torpedo-Zielen der Dragon, Pause zum Umsehen.
**Warum:** neue Gegnerfraktion als Abwechslung.
**Weg:** L-Kanone mehrfach abgeschwächt (200 → 100 → 50 Schaden), XL-Turm später schwächer und versetzt.
Rauchringe der Splittergranate kosteten 6,2 ms je Bild → Ringformen einmal vorgezeichnet, im Kampf nur gedreht und
überblendet (0,09 ms).
**Gelernt:** Erkenntnis 5. Werte großer Geschütze erst messen (`scripts/balance.mjs`), dann veröffentlichen.

## 2026-11-25 – Waffenausgleich, Kampftasten, Radar
**Was:** Bordwaffen mit eigenem Merkmal (Schildbrecher, Hüllenbrecher, Nahkampf), Feuerart gebündelt/versetzt,
Raketen nach Rollen; Kampftasten, Joysticks, Radar und Anzeigen im gemeinsamen Glas-und-Metall-Stil, frei anordnen und
vergrößern.
**Warum:** Waffen fühlten sich gleich an; Bedienung sollte hochwertiger und anpassbar sein.

Ältere Geschichte vor dem 2026-11-25 liegt nur in den Commit-Meldungen (`git log`).
