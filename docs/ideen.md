# Ideen und Vormerkungen

Gesammelte Wünsche, die noch umgesetzt werden sollen (neueste oben).

## Hier geht es weiter (vorgemerkt, 25.12.2026)

Stand: Flugbuch, Aufgaben mit neuen Fähigkeiten, Bemalungen und die Türme sind fertig und auf Netlify (42336b4). Danach besprochen:

1. **Starke Einzelgegner mit Namen:** Wer mit mehreren Schiffen gegen dieselben Gegner gewinnt, zum Beispiel gegen die Piraten, bekommt es
   mitten in einem Einsatz mit einem besonders starken Piloten zu tun. Er hat einen Namen, meldet sich per Funk und kämpft auf seine
   eigene Art. Besiegt man ihn, gibt es ein Einzelstück als Beute.
2. **Geschichten zu den Schiffen:** Einträge vom Vorbesitzer, die am Ende zu einem besonderen Gefecht führen. Zusammen mit der Kampagne.
3. **Texte im Spiel auf Verständlichkeit durchsehen** (Regel in `CLAUDE.md`), bisher nur Flugbuch und Jagd.
4. **Kampagne:** offene Fragen in `docs/kampagne.md`; Zerstörer Urmeter und Träger Reißbrett als Finale von Akt III.
5. **Bilder:** Porträts und Reißzahn-Bild, Prompts in `docs/bild-prompts.md`.

## Neuer Modus nach dem Vorbild von Falling Frontier (Idee, 25.12.2026, noch nichts gebaut)

Ausgearbeitet in `docs/konzept-stille-fahrt.md` (Suchen und Anschleichen, selbst kämpfen, große Entfernungen). Dort steht der neuere Stand.

Wunsch des Nutzers: ein Modus, der sich ein wenig wie Falling Frontier spielt. Offen ist, ob auf der Sektorkarte oder getrennt.

- **Vorschlag:** eigene Einsatzkarte, die man von der Sektorkarte aus betritt. Die Folgen gelten auf der Sektorkarte. Dort selbst passt
  es schlecht: Handel und Bau laufen über Stunden, ein solcher Einsatz braucht volle Aufmerksamkeit für etwa 15 bis 20 Minuten.
- **Kern:** Man sieht den Gegner nicht von Anfang an. Lauschen verrät einen nicht, zeigt aber wenig. Scannen zeigt viel, verrät aber den
  eigenen Ort. Der Gegner sucht nach denselben Regeln.
- **Verstecken:** Antrieb aus, Asteroidenfelder, Ionenwolken, hinter einem Mond.
- **Nachschub:** Treibstoff und Torpedos kommen von einem Versorgungsschiff. Auch der Gegner hat eines, das man angreifen kann.
- **Kampf:** Treffen Schiffe aufeinander, spielt man das Schwere Gefecht. Was man vorher herausgefunden hat, entscheidet über die Ausgangslage.
- **Erster Versuch:** ein Einsatz im Simulator mit drei bis vier eigenen Schiffen auf einer Karte. Er soll zeigen, ob das Suchen Spaß macht.
- **Schon da:** Befehle für Kampfschiffe, Großschiffe mit Schäden, Schweres Gefecht mit Ausgangslagen (überrascht, Hinterhalt), die Jagd mit
  Schäden und Vorräten über mehrere Gefechte, Beuteschiffe. **Fehlt:** Sichtweiten, unbekannte Kontakte, ein suchender Gegner, Treibstoff.

## Schweres Gefecht: gesetztere, brachialere Spielweise (Prototyp gebaut, 22.12.2026)

- Zweite Spielweise neben dem heutigen Kampf: ein bis drei Gegner, schwere Salven, Schildseiten, Schäden auf beiden Seiten.
  Entwurf und Messung in `docs/schweres-gefecht.md`.
- **Vorgemerkt: weitere Gegner mit eigener Handschrift.** Xenon P (antwortet nicht auf Funk, lässt sich nicht unterbrechen,
  kennt keine Übergabe), Piratenfregatte (feilscht, flieht früh, nimmt Lösegeld), Kha’ak-Korvette (Strahl statt Salven, will
  auf Abstand gehalten werden), später zwei gegen einen. Jeder mit eigenem Gedächtnis wie die Richtmaß.

## Sechs Ideen mit mehr Tiefe (vorgemerkt, 22.12.2026; vorher gegen den Code geprüft)

Gemeinsamer Nenner: sichtbare Entscheidungen, die Spuren hinterlassen.

1. **Entern und Kapern** (Empfehlung für den Anfang): Antrieb und Brücke eines Großkampfschiffs ausschalten statt es zu
   sprengen, dann vom eigenen Schiff eine Linie hinüberziehen. Der Trupp kämpft sich sichtbar durch den Schiffsriss, den Weg
   zeichnet der Spieler (erst Reaktor gegen die Selbstzerstörung oder direkt zur Brücke). Draußen den Rücken freihalten.
   Erfolg: Geschütze drehen sich um, das Schiff kämpft mit.
2. **Der Rivale:** ein Kommandant entkommt und kehrt zurück, mit Name, Gesicht, Funk, den Narben vom letzten Mal und
   Gegenmitteln zur Spielweise (Raketen → Flak). Passt zur „Stimme“ der Hegemonie.
3. **Das Schlachtfeld als Waffe:** Wrackteile mit dem Traktorstrahl packen, per Wischgeste schleudern oder als Deckung vor sich
   ziehen; ein Stück mit heißem Reaktor wird zur Bombe. Kleinste der sechs Aufgaben.
4. **Zeitecho:** Technik vom Stillen Tor. Das eigene Echo wiederholt die letzten acht Sekunden samt Schüssen – Angriffe mit sich
   selbst abstimmen.
5. **Piloten mit Geschichte:** Begleiter mit Namen, Eigenheiten, Erfahrung und eigenen Manövern; nach einem Abschuss treibt eine
   Rettungskapsel, die man bergen kann.
6. **Dein Schiff in Not:** eigene Systeme fallen aus; auf dem eigenen Schiffsriss Energie mit dem Finger zwischen Schild, Antrieb
   und Waffen verschieben.

## Subagents gezielt einsetzen (vorgemerkt, 18.12.2026)

- **Bestandsaufnahme:** ein Helfer gleicht `docs/ideen.md` Punkt für Punkt mit dem Code ab und liefert eine bereinigte
  Liste, was wirklich offen ist (vermeidet Roadmaps mit längst Umgesetztem).
- **Prüfung vor jedem `[live]`-Release:** unabhängiger Durchgang über alle Änderungen seit dem letzten Release (Fehler,
  Regeln aus `CLAUDE.md`).
- **Parallel arbeiten** nur bei wirklich getrennten großen Brocken (eigene Arbeitskopie je Helfer, danach zusammenführen).
- Nicht für Grafik-Feinabstimmung, Kampagnentexte (aus einer Hand) oder kleine Änderungen.

## Gedankennotiz: Verbesserungen (vorgemerkt)

- Speicherfunktion: Spielstand zuverlässig sichern, wenn die App geschlossen wird (auch beim Wegwischen/Beenden ohne Menü).
  - Umgesetzt: nur eine Instanz speichert (`src/ui/saveGuard.ts`), Speichern alle 10 s, kurz nach jeder Handlung, auch während
    Minispielen und beim Einfrieren der Seite; Notsicherung und Warnung, wenn Speichern scheitert.
- Hangar und Spiele: Anordnung überarbeiten (Hangar-Ansicht und Minispiel-Menü übersichtlicher gliedern).
- Steuerungstutorial für jeden Steuerungstyp (Ein Stick, Zwei Sticks, Lenkrad, Maus und Tastatur).
- Lenkrad-Steuerung: statt Kreis eine senkrechte bzw. waagerechte Linie als Lenkachse; Feuern quer zur Steuerachse.

## Nächste Schritte Kampf (vorgemerkt, der Reihe nach)

Nach Gegnerrollen und Raketenwarnung angehen:
1. Umgebung als Mitspieler: Nebel umgesetzt (Abschnitt „Nebelfeld“ ab Welle 3; Darstellung Dunst + Schwaden – die
   frühere Fassung mit deckenden Schleiern liegt in Commit 93a4a3f, falls wir zurück wollen); offen: Wracks als Deckung (nur
   Raketen kommen herum), Schwerkraftquellen (alles driftet, Raketen werden abgelenkt).
2. Gegnerstärke an X4 angleichen: je Gegnertyp ein X4-Schiff als Vorbild (siehe „Kampf-Minispiel: offene Punkte“),
   dann Wellen und Rundendauer prüfen.
3. Takt-Effekte zur Kampfmusik „Invasion“ (Taktkarte liegt bereit): Bosswelle auf den kräftigen Abschnitt,
   Mündungsfeuer und Sterne im Takt.
4. Raptor-Nachschub über die eigene Werft (Abschnitt unten).
5. Radio auf der Sektorkarte (Abschnitt unten; Lieder liefert der Spieler).

## Neue Waffe: Mass Driver (vorgemerkt)

- Prinzip wie die Bosonenlanze (Ein-Schuss-Waffe, hoher Einzelschaden, große Reichweite), aber **ballistisch**: ein
  sichtbares Projektil statt sofortigem Treffer. Sehr hohe Mündungsgeschwindigkeit, deutlich unter der Lanze
  (Lanze `v` 14 000, `rail`) – Vorschlag 4 000–6 000, damit man das Geschoss gerade noch fliegen sieht und bei
  schnellen Zielen vorhalten muss.
- Optik: heller, sehr kurzer Leuchtkern mit langer, dünner Spur, Mündungsblitz und kurzer Rückstoß; Einschlag mit Funken
  und kleiner Druckwelle. Im Nebel leuchtet die Spur durch (wie die übrigen Geschosse).
- Einordnung im Balancing (offen): zwischen Neutronen-Gatling und Bosonenlanze. Ansatz: Schaden je Schuss etwa 55–65 %
  der Lanze, Takt etwas höher (ca. 1,3 Schuss/s), dafür kann er verfehlen; leichter Durchschlag (trifft ein zweites Ziel
  dahinter mit halbem Schaden) als Besonderheit. Als S- und M-Waffe, später evtl. als Turm.
- X4-Bezug: Terraner-Waffe (Mass Driver). Bei uns als „fremde“ Waffe einordnen, z. B. über Fundstücke oder eine
  eigene Freischaltung.

## Raptor-Staffel: Nachschub über die eigene Werft (vorgemerkt)

- Heute: Mambas für den Hangar werden sofort und überall gekauft (Knopf „+1“, „Auffüllen“, auf Wunsch automatisch).
- Idee, näher an X4: neue Mambas werden in einer eigenen Werft gebaut (Bauzeit, Waren wie bei anderen Schiffen),
  fliegen dann selbst zum Raptor und landen im Hangar. Ohne eigene Werft: Kauf bei einer fremden Werft, Abholung dort.
- Offen: ob der Raptor dazu zur Werft fliegen muss oder die Mambas zu ihm; was passiert, wenn der Raptor unterwegs
  oder im Gefecht ist (Mambas warten an der Werft oder folgen ihm).

## Kha’ak (umgesetzt als eigenes Minispiel „Kha’ak-Invasion“)

- Umgesetzt: Späher-Cluster, Kyon-Strahl (Schilde ×1,5), Phasensprung der Abfangjäger, Korvette mit Brut, Brutschiff als Boss.
- Alle Bilder vorhanden: Späher, Jäger, Abfangjäger, Korvette (2 Brutkästen → Späher), Zerstörer (Großziel),
  Brutschiff (Boss, Brutkästen → Jäger), Kyon-Turm, Brutkasten.
- Cluster: lückenlos geteilte Dreiecke (k² Schiffe, die umgedrehten fliegen rückwärts): Späher 4/9/25, Jäger 4/9,
  bis zu drei Jäger-Cluster gleichzeitig. Offen: ob Jäger auch 16er/25er bekommen sollen (sehr starke Schiffe).
- Balance (Autopilot): Stufe 1–2 schaffbar, Stufe 3 deutlich härter als Xenon; Runden länger als bei Xenon
  (150–340 s statt ~160 s) – nach eigenem Spielen nachjustieren.

## Kampf abwechslungsreicher machen (vorgemerkt, nach den Kha'ak angehen)

Vorgeschlagene Reihenfolge: 1. Elite-Gegner + Rollen Abfangjäger/Bomber, 2. Raketenabwehr der Gegner + Raketenwarnung,
3. Missionen „Station verteidigen“ und „Konvoi“, 4. Flügelleute mit Befehlen.

**1. Gegner, die Taktik erzwingen** – Elite-Gegner umgesetzt (Gepanzert, Flink, Splitter, Kommandant, Rächer); offen: Rollen Abfangjäger/Bomber
- Rollen: Abfangjäger binden gezielt den Spieler, gleichzeitig greifen Bomber den Frachter an (Zwickmühle).
- Elite-Gegner mit Eigenschaften (farbiger Rand): „Gepanzert“ (Schild doppelt, langsam), „Flink“ (weicht Raketen aus),
  „Splitter“ (zerfällt beim Abschuss in zwei kleine), „Kommandant“ (gibt nahen Gegnern Schild; zuerst abschießen löst
  die Gruppe auf), „Rächer“ (explodiert beim Tod). Wenige je Welle, mehr auf höheren Stufen.
- Raketenabwehr: manche Gegner schießen Raketen ab, andere werfen Täuschkörper (Störrakete legt die Abwehr lahm).
- Xenon passen sich an: viel Raketen → mehr Abwehr in späteren Wellen; nur Bordkanonen → mehr Schildträger.

**2. Neue Missionstypen** – umgesetzt als „Einsätze“ (Station verteidigen, Konvoi, Überfall, Bergung, Nest, Flucht); offen: Balance nach eigenem Spielen, eigene Bilder für Container und Wracks (beide Nester haben Bilder)
- Station verteidigen (Angriffe aus allen Richtungen, Stationstürme mit Fundstücken reparieren).
- Konvoi: drei Frachter, nicht alle zu retten – entscheiden, wen man schützt (Belohnung je Frachter).
- Überfall: Rollentausch, selbst einen Piratenkonvoi vor dem Tor abfangen.
- Bergung unter Beschuss: Container aus einem Wrackfeld bergen (Traktorstrahl wie im Frachtraum-Minispiel).
- Xenon-Nest: festes Ziel spuckt Drohnen aus – erst Brutöffnungen, dann Kern.
- Flucht: beschädigter Frachter, überleben bis der Sprungantrieb geladen ist.

**3. Umgebung als Mitspieler** (Asteroiden und Minen gibt es schon)
- Nebel: Radar und Zielhilfe kürzer, Gegner tauchen erst nah auf (Hinterhalte).
- Sonnenwind oder Schwerkraftquelle: alles driftet, Raketen werden abgelenkt.
- Wracks und Stationstrümmer als Deckung (nur Raketen kommen um die Ecke).
- Highway-Ringe als Abkürzung quer über die Karte, für Spieler und Gegner.

**4. Flügelleute mit Befehlen** (Wischmenü wie bei den Turmbefehlen): ein bis zwei Begleitjäger – „Greift mein Ziel an“,
„Schützt den Frachter“, „Folgt mir“, „Jagt die Bomber“; können abgeschossen werden, zwischen den Wellen reparieren.

**5. Spannung und Rückmeldung**
- Raketenwarnung: Ton und Pfeil am Bildschirmrand aus der Anflugrichtung.
- Kampfmusik „Invasion“ im Takt (Taktkarte liegt bereit): zieht bei Gefahr an, Boss auf dem kräftigen Abschnitt.
- Kurze Zeitlupe beim Bossabschuss oder knappen Ausweichen.

**6. Feldzug (größer)**: kleine Sektorkarte mit Abzweigungen wie ein Roguelite – Missionen, Händler (Raketen,
Reparatur), Elite-Begegnungen; Schaden und Verbesserungen bleiben über mehrere Kämpfe erhalten.

**Schiffe** später als Belohnung, z. B. ein Split-Träger mit eigenen Jägern, sobald es Missionen gibt, in denen er glänzt.

## Gasströme: tanzende Gassammeldrohnen (umgesetzt, Version 177)

- Umgesetzt mit `gasdrohne-b-ki` (Greifarme) ab 1:57 für 16 Takte, nur bei „Celestial Drift“, reine Zierde.
- Noch offen: Rückmeldung des Spielers zu Figuren und Tempo; ggf. als zufälliges Ereignis bei weiteren Liedern.
- Vorrat (`grafik-vorrat/drohnen/`): `gasdrohne-a-ki.webp` und `bergbaudrohne-ki.webp` (Doppelbohrer – evtl. für das Erz-Minispiel).

## Radio auf der Sektorkarte (vorgemerkt)

- Neben dem generativen Klangteppich (Ambiente, bleibt Standard) ein **Radio** mit eigenen Liedern für die Sektorkarte
  (außerhalb der Minispiele).
- Bedienung an der **Handelsstation**: Radio ein/aus, „nächster Song“ – der Spieler wählt selbst zwischen Ambiente und
  Radiomusik.
- Lieder liefert der Spieler nach (wie die Minispielmusik); laufen über den Musik-Kanal, Klangteppich tritt zurück,
  solange das Radio spielt.
- Offen: Senderliste/Reihenfolge (Zufall ohne Wiederholung?), Anzeige des laufenden Titels, ob die Wahl gemerkt wird.

## Kampf-Minispiel: offene Punkte

- Gegnerstärke: Entwicklungswerkzeug (Minispiele → Kampf und Pausenmenü, ×0,25–×100) bleibt vorerst; Entscheidung,
  wie die Stärke am Ende gelöst wird, ergibt sich beim Spielen. Bekannt: in X4 haben Gegner dieselben Werte wie
  Spielerschiffe; Umrechnung 1 X4-Schaden = 0,0287 Spielpunkte (Mamba 3.600 Hülle → 103, S-Schild 740 → 21).
  Gemessen an X4 sind kleine Gegner etwa ×3, M-Gegner etwa ×6–9 zu schwach. Möglicher Weg: je Gegnertyp ein X4-Schiff
  zuordnen (Piratenjäger ≈ Mamba, Kanonenboot ≈ Cobra, Xenon-Werte nachschlagen), Regler als Feinabstimmung;
  dann Gegnerzahl/Wellen und Rundendauer mitprüfen.
- Mods: Testphase mit stark angehobenen Werten (außergewöhnlich bis +100 %, Zusatzeffekte ×2,5, volle Rückgabe beim
  Zerlegen) – später fürs Balancing anpassen (Schalter MOD_TEST in src/minigames/mods.ts; ohne ihn alte Spannen, ¼ zurück).
- Verdoppelte L-Schadensstufe der Schnellfeuerwaffen ggf. zurücknehmen.
- Eigenes Bild für den Strahlenturm (Prompt schreiben).

## Waffen testen und Ausrüstung (vorgemerkt)

- **Mods an Loadouts binden:** Ein Loadout merkt sich auch die eingebauten Mods des Schiffs. Offen: Darf ein Mod in
  mehreren Loadouts stecken (er ist ein einzelnes, gefundenes Teil)? Was passiert beim Zerlegen eines Mods, der in
  einem Loadout steckt? Bauen sich Mods beim Wechsel automatisch um?
- **Schießstand:** feste Testlage im Simulator (z. B. 16 Späher von allen Seiten, eine Fregatte, ein Raketenhagel),
  am Ende Zahlen wie bei den Messungen zu Flak und Gatling: Schaden, Abschüsse, Feuerpausen mit Ziel, erlittener
  Schaden. Erst Entwicklerwerkzeug, später ggf. für Spieler.
- Gatling-Turm: Streuung (±1,35°) ggf. um ein Drittel senken – nach weiteren Tests mit der neuen Zielwahl.
- Störblitz, vorgemerkt zum Testen:
  - **Fächer statt Kette:** trifft alles in einem Kegel vor dem Bug (Schockwelle).
  - **Überladung:** Treffer auf ein schon gelähmtes Ziel macht geringen Schaden – auf Stufe 1 braucht ein Späher
    eher 3 als 2 solcher Treffer.
  - **Kollisionen:** prallt ein Schwarmmitglied auf ein gelähmtes, werden beide kurz gelähmt.
  - Dauerlähmung ggf. begrenzen (Sperre nach einigen Sekunden Lähmung).
- Kettenblitz, offene Punkte (erledigt bzw. überholt): Sprünge jetzt 2 + je Bordkanone und so beschrieben; „Schwere
  Ladung“ und Ausrüstungsstufe wirken bei Kettenblitz und Flak gleich (beide aus dem Grundschaden); ein Schuss ins Leere
  zeigt einen kurzen, zuckenden Blitz.

## Raketen-Vierling und Blitzwaffen je Schiffsklasse (vorgemerkt)

- **Raketen-Vierling nur auf L/XL (umgesetzt):** Klapperschlange höchstens 1 Turmgruppe, Raptor höchstens 4 Cluster
  (gezählt werden Gruppen, nicht Türme); Silos auf den L-Sockeln des Raptors frei. Vorrat bleibt je Turm (80, nach
  jeder Welle 16 nach). Im Menü ausgegraut, sobald die Grenze erreicht ist; alte Stände und überzählige Gruppen werden
  Tau-Türme (vom Bug an gezählt), mit einmaligem Hinweis.
- **Blitzwaffen und Zahl der Bordkanonen:** Heute ersetzt der Blitz alle Bordkanonen durch eine Entladung aus dem Bug,
  gleich stark auf der Cobra (3 Kanonen) und der Drache (6) – die Drache gibt dafür doppelt so viel auf. Vor dem
  Umsetzen Konzept klären (siehe Antwort im Verlauf): eigene Entladung je Kanone(npaar) oder Stärke je Kanonenplatz.

## Raketen nach Rollen (umgesetzt: Erfassung verloren beim Vorbeiflug, Silo-Panzerbrecher, Vierling-Sprengraketen, Schwarm wendet)

Grundregel für alle Lenkraketen außer Schwarmraketen: **vorbeigeflogen = Erfassung verloren** (fliegt geradeaus weiter
und zerlegt sich). Wendigkeit je Art: Schwarm > Lenk > Sprengrakete > Schwer > Silo. Kein Würfeln – ob eine Rakete
trifft, ergibt sich aus Wendekreis, Tempo und Querflug des Ziels.

- **Raketensilo (L/XL): schwere Panzerbrecher.** Langsam, sehr träge, schwerer Sprengkopf ohne Flächenschaden; stark
  gegen große, langsame, gepanzerte Ziele (Schaden gegen M/L/Strukturen erhöht), gegen Schwärme ineffizient: trifft
  höchstens ein Schiff, wendige Jäger fliegen aus dem Wendekreis.
- **Raketen-Vierling (M-Türme auf L/XL): Sprengraketen.** Schnell, mittel wendig, Annäherungszünder wie die Flak:
  zünden neben dem Ziel, Flächenschaden (S voll, M halb, L kaum), gegen große gepanzerte Ziele sehr wenig Schaden.
- **Raketenwerfer (Drache, Jäger):** bestehende Arten mit klareren Rollen – Lenkrakete Allround (etwas träger als
  heute, verliert die Erfassung beim Vorbeiflug), Schwere Rakete gegen Boote und Großziele, Störrakete als Werkzeug.
  **Schwarmrakete am wendigsten:** die Lenkköpfe wenden auch nach einem Fehlschuss um 180° und verfolgen weiter.
- Messen: Silo, Vierling, Drache (alle Raketenarten) gegen Zerstörer, Xenon K, Piratenwelle, 8 Jäger, Brutstrom.

## Gemischte Loadouts: Waffen und Türme einzeln wählen (Türme umgesetzt, Frontwaffen vorgemerkt)

- **Turmgruppen für M-Schiffe:** umgesetzt (Cobra 2 × 2, Dragon 2 × 1, Klapperschlange 3 × 4).
- **Frontwaffen einzeln:** jede Bordkanone eigene Waffe (Cobra: drei). Offen: Blitzwaffen bündeln sich heute zu
  einer Entladung aus dem Bug – bei gemischten Kanonen bräuchte jede Blitzkanone eine eigene, schwächere Entladung
  (sonst dreifacher Blitz viel zu stark); Feuerknopf, Zielhilfe und Konvergenz bei gemischten Geschossgeschwindigkeiten.
- Reihenfolge-Empfehlung: erst Turmgruppen (klein, vorhandene Technik), Frontwaffen danach.

## Musik in den Minispielen

- Gasströme: Musik mit Takt-Effekten (Taktkarte, scripts/analyze-beats.mjs) – erste Probe mit „Celestial Drift“.
- Kampf: Musik „Invasion“ (126 BPM, 3:03) läuft; Taktkarte `kampf-invasion.beats.json` vorhanden – Takt-Effekte
  (z. B. Mündungsfeuer/Sterne im Takt, Bosswelle auf kräftigen Abschnitt legen) noch offen.
- Highway und Frachtraum: „Slowly Overtaker“ (103,5 BPM, 2:59) und „Slow way ist chill way“ (105,5 BPM, 3:04) laufen
  abwechselnd je Runde; Taktkarten vorhanden, Takt-Effekte (z. B. Highway-Schlieren im Takt) noch offen.
- Weitere Minispiele mit eigener Musik und Takt-Effekten (Kampf: Lage-abhängig, Boss; Highway: Schlieren im Takt;
  Erzader: Funken im Rhythmus) – sobald Lieder da sind.
