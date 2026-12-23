# Schweres Gefecht – Entwurf für eine zweite Spielweise (Stand 22.12.2026, erstes Duell als Prototyp gebaut)

Anlass (Nutzer): Der Kampf wirkt zu schnell, hektisch und überladen, eher wie ein Horden-Shooter. Gewünscht: gesetzter,
aber brachialer, aufregende Kämpfe auch gegen einzelne Gegner. Der heutige Kampf bleibt unverändert daneben bestehen.

## Messung heute (Überleben, Piraten, Autopilot, 6 Runden je Zeile, Plasma)

| | Abschüsse je Minute | Piratenjäger: erster Treffer bis Abschuss |
|---|---|---|
| Mamba, Stufe 1 / 3 | 13 / 17 | meist ein einziger Treffer |
| Dragon, Stufe 1 / 3 | 36 / 31 | 0,5 s / 1,1 s (Median) |

Ein Gegner lebt also kürzer, als man braucht, um ihn wahrzunehmen. Ein Spieler trifft anders als der Autopilot, die
Größenordnung stimmt aber.

## Grundsatz

Mehr Hülle allein macht Gegner nur zäh. Bedeutung entsteht, wenn jeder Schuss eine Entscheidung ist und jeder Treffer etwas
verändert. Darum weniger von allem, dafür mit Gewicht: ein bis drei Gegner, wenige schwere Schüsse, klare Folgen.

## Bausteine

1. **Gegner als Gegenüber:** ein bis drei Schiffe je Gefecht, mit Namen, Eigenart und Funk. Sie weichen aus, decken eine
   beschädigte Seite, fliehen, ergeben sich oder rammen.
2. **Schildseiten:** Bug, Heck, Backbord, Steuerbord laden einzeln. Position zählt: die offene Seite suchen, die eigene wegdrehen.
3. **Schwere Salven:** Aufladen, Auslösen, Nachladen statt Dauerfeuer. Einschläge schieben das Schiff, reißen Stücke heraus,
   kurzes Innehalten beim Volltreffer.
4. **Lesbare Angriffe:** schwere Angriffe des Gegners kündigen sich an (Geschütze fahren herum, Leuchten, Ton). Wer liest, weicht
   aus oder unterbricht.
5. **Schäden auf beiden Seiten:** Systeme wie bei den Großkampfschiffen, auch am eigenen Schiff, mit Notreparatur und
   Energieverteilung.
6. **Masse und Ruhe:** Trägheit, nähere Kamera, tiefe Klänge, Stille vor dem ersten Schuss. Aufklären, annähern, zuschlagen, lösen.
7. **Aufgeräumt:** keine Kombo, keine Punkte in der Luft, keine Verbesserungskarten; nur Anzeigen, die gerade zählen.

## Parallel aufziehen

- Eigener Eintrag im Kampf-Menü und ein eigenes Regelwerk (Werte und Verhalten an einer Stelle), statt verstreuter
  Sonderfälle im heutigen Kampf. Schiffe, Grafik, Wracks, Schiffssysteme und Klänge werden mitbenutzt.
- Eigene Rekorde. Die bestehenden Tests sichern, dass sich der heutige Kampf nicht ändert.

## Erster Prototyp

Ein Duell: Dragon gegen eine Korvette der Hegemonie, zwei bis drei Minuten. Darin Schildseiten, schwere Salven, angekündigte
Angriffe, Schäden auf beiden Seiten und aufgeräumte Anzeige. Prüffrage: Macht ein einziger Gegner Spaß? Erst wenn ja, kommen
mehrere Gegner, weitere Fraktionen, Entern und der Rivale dazu.

**Stand:** gebaut (Simulator, Reiter Kampf; `src/minigames/duelSim.ts` Regeln, `src/minigames/duel.ts` Darstellung). Alle
Bausteine 1 bis 7 sind in einfacher Form enthalten. Alle Werte stehen oben in `duelSim.ts` (Stufen in `LV`). Noch nicht
geprüft: wie es sich auf dem Gerät anfühlt (Tempo, Drehrate, Ladezeit, Länge des Innehaltens).

## Ausbaustufen (22.12.2026; 1 bis 5 sind gebaut, 6 ist vorgemerkt)

1. **Sie liest dich:** Ausweichseite, Finten, Gedächtnis über Gefechte hinweg. Gebaut.
2. **Entern:** Sind Antrieb und Schildseite ausgefallen, anlegen und ein Kommando übersetzen: Brücke (Übergabe), Generator
   oder Datenkern (Spur zur Hegemonie). Der eigene Rumpf liegt solange still. Annähern von Hand in einen der beiden Bereiche neben dem treibenden Gegner (`lane`, `inLane`); Gegenwehr an Bord nach Hülle (`guard`, `fall`). Verbindet sich mit der Kampagne.
   **Teile (23.12.2026):** Türme und Module fallen einzeln aus und werden geflickt, jedes Mal langsamer (`duelParts.ts`, Trupps `fixers`, mehrere Module
   je System `mods` in `duelFoe.ts`).
3. **Eigene Besatzung:** vier Leute mit Namen an Geschützen, Maschine, Steuer, Funk. Ein Rumpftreffer kann jemanden
   ausfallen lassen; wer bleibt, wird besser. Notreparatur heißt dann: wen schickst du hin?
4. **Munition für die Salve:** Plasma (Schild), Panzerbrecher (Rumpf, schwach gegen Schild), Ionen (System setzt aus).
   Wahl beim Laden, damit die Salve noch mehr Entscheidung wird.
5. **Schlachtfeld:** Ionenschleier (Schilde laden nicht, Ziellinien verschwinden), Wracks, die man mit einer Salve in
   Bewegung setzt, Trümmer der Stille Werft.
6. **Weitere Gegner mit eigener Handschrift:** Xenon P (keine Funkantwort, unterbricht nie), Piratenfregatte (feilscht,
   flieht früh), Kha’ak-Korvette (Strahl statt Salven), später zwei gegen einen.

## Nächste Ausbaustufen (Vorschlag 22.12.2026; 1 und zwei Gegner aus 2 sind in erster Fassung gebaut, 3 bis 5 vorgemerkt)

1. **Die Jagd (gebaut, vier Etappen; `duelHunt.ts` Regeln und Texte, `duelHuntView.ts` Karte):** fünf bis sieben Stationen auf einer kleinen Karte (zum Ausprobieren erst vier), am Ende die Richtmaß.
   Schäden, Verletzte und Ersatzteile gehen mit. Zwischen den Gefechten Entscheidungen, die Zeit kosten: flicken, Wrack
   ausschlachten, Funk abhören, einem Frachter helfen; ihr Vorsprung wächst solange.
   - **Schlussgefechte nach Vorsprung** (`READY` in `duelHunt.ts`, Aufstellung `stage()` in `duelSim.ts`): bis 2 h am Tanker
     (Systeme kalt, erster Schuss frei, entern oder Übergabe verlangen), 3–5 h offenes Duell, 6–8 h Hinterhalt (Minen, Geschützturm aus
     ihrem eigenen Rumpf), ab 9 h Flucht zum Sprungtor: Es zählt nur der Antrieb, danach ein Gefecht ohne Uhr. Ist sie durch, kann man
     hinterher (Hinterhalt, Ladung weg) oder heil umkehren. Alle vier sind einzeln wählbar.
   - **Fristen:** Notruf, Wrack, Funkstelle und Dock verfallen (`until`, Texte in `LATE`). **Ladung** ganz, halb oder weg.
   - Offen: ihre eigenen Züge unterwegs, weitere zurückkehrende Entscheidungen (bisher: geretteter Frachter kennt die Gasse), Geleit.
2. **Gegner mit eigener Art** als Stationen der Jagd (siehe `ideen.md`): Xenon P und Piratenfregatte
   Letzte Rate gebaut (`duelFoe.ts`, auch einzeln wählbar), Kha’ak-Korvette offen.
3. **Notlagen:** höchstens eine je Gefecht (Feuer, Reaktorleck, zweites Schiff), wenige Sekunden, jede Lösung kostet etwas.
4. **Inszenierung (Vorspann, Funkgesichter, Zeitlupe gebaut; Bilder fehlen):** Kamerafahrt beim Anflug, Zeitlupe beim entscheidenden Treffer, Entern als gemalte Szene, Porträts der
   vier Besatzungsmitglieder (Bilder vom Nutzer, Prompts von uns).
5. **Beute:** Teile aus gekaperten Schiffen einbauen, jedes mit Vorteil und Nachteil.

## Grundsatz: dieselbe Welt, ein anderes Tempo (Nutzer, 22.12.2026)

Gemeinsam mit dem Welleneinsatz ist alles, was man sieht, hört und besitzt; eigen ist, wie gekämpft wird.

- **Effekte aus gemeinsamen Dateien:** Explosionen je Fraktion `src/render/explFx.ts`, Mündung und Einschlag je Waffe
  `weaponFx.ts`, Flakwolke `flakFx.ts`. Name und Farbe der Bordwaffen kommen aus `loadout.ts`.
- **Mods** aus der Werkstatt wirken voll (`Setup.mods`, Faktor `k()` in `duelSim.ts`); ohne Wirkung: Staffel und Erfassung.
- **Schiffe** (`duelShip.ts`): Mamba (klein, schnell, keine Türme, Nachbrenner), Dragon (Torpedos), Cobra (vier Türme, Feuerleitung),
  Waran (sechs Türme, zwei davon schwer, Durchbrand). Ausrüstung je Schiff gespeichert. Der Gegner ist immer
  derselbe, siehe Maßstab. Entern nur mit Dragon, Cobra, Waran und Klapperschlange.

## Maßstab und Ausgleich (gebaut 22.12.2026)

- **1,15 Spielpunkte je Meter für jedes Schiff** (`DUEL_M`, `sizeOf` in `duelShip.ts`). Neue Schiffe und Gegner nur mit Länge in Metern
  und Bildfüllung eintragen; der Test „Maßstab“ prüft das Verhältnis zum Welleneinsatz.
- **Kräfteverhältnis** (`ODDS` in `duelFoe.ts`), gemessen mit geübtem Testspieler auf Stufe 3, 16 Duelle, überstanden: Mamba gegen
  Richtmaß 11 (mit zwei Jägern 3), Letzte Rate 12, Xenon P 8, Senkblei 0; Dragon gegen Richtmaß 16, Senkblei 4; Cobra gegen Senkblei 10; Waran gegen
  Senkblei 16 (Hülle danach 82 %), auf Stufe 5 mit drei Jägern 5. Punkte: gewagt +40 %, tollkühn +120 %, überlegen −30 %. Werte gegen die Senkblei seit den Batterien: Waran 13, Dragon 7, Cobra 5.
- **Kleine, schnelle Ziele** werden von den Rohren knapp verfehlt (Masse unter 0,5, je nach Tempo). Die Mamba richtet von hinten 60 % mehr an (`stern`). Beim Zusammenstoß zählt die Masse.
- **Geleitjäger** (`Escort`, Feld `wing` je Gegner): Anflug, Feuerstoß, Abdrehen. Türme, Salven, Raketen, Flak und Kettenblitz treffen sie.
- **Die Jagd je Schiff** (`pace`, `sight`, `kits`; `readyList`, `escortOf`, `guarded` in `duelHunt.ts`): Mamba startet mit 10 h Rückstand,
  holt je Etappe 1 h mehr auf, 2 Flicksätze; Waran verliert je Etappe 1 h, ab 7 h Vorsprung liegt die Senkblei vor der Richtmaß.
- „Vor dem Sprungtor“ ist für den Waran gesperrt (zu langsam).

## Senkblei, Kampfgruppen, Notlagen (gebaut 22.12.2026)

- **Seitenbatterien** (`battery` je Gegner in `duelFoe.ts`): feuern zwischen den Angriffen weiter, Turm für Turm; genau hinter dem Heck
  toter Winkel, ausgefallene Türme schweigen. Bei Großen (`pow` über 1) auch, wenn sie aus dem Tritt sind.
- **Feuerwalze** (`walze`, nur Große, nicht gegen die Mamba): 18 Einschläge, `walzeAt`. **Reichweiten** zählen ab der Bordwand (`span`).
- **Kampfgruppen** (`group: [Jäger, Bomber, Boote]`, `wingSetup`): Bomber halten Abstand und werfen je vier Torpedos, Boote (Kanonenboot,
  zweiter Xenon P, Korvette Winkelmaß) legen sich in die Flanke und kündigen ihre Salven an. Kräfteverhältnis eigens (`ODDS_GROUP`).
  Gemessen (Stufe 3, geübt, 16 Gefechte): Dragon gegen Richtmaß 16, Letzte Rate 16, Xenon 12, Senkblei 0; Waran gegen Senkblei 4.
- **Notlagen** (`Crisis` in `duelSim.ts`): höchstens eine je Gefecht, ab Stufe 2, unter 75 % Hülle. Feuer: Schotten auf (Generator 9 s aus),
  Löschtrupp (Platz leer, es brennt weiter, Verletzung möglich) oder brennen lassen (ein System fällt aus). Reaktor: drosseln (10 s halbe
  Ladung), durch die Rohre ablassen (nächste Salve 1,7-fach, aber binnen 7 s) oder nichts tun (13 % Hülle und der Antrieb).

## Kha’ak-Korvette, Beute, schwere Waffen (gebaut 22.12.2026)

- **Kha’ak-Korvette** (`khaak`, `beam`, `blink`): Strahl (2,1 s, folgt mit 0,5 rad/s), Schere (zwei Strahlen schließen sich), Sprung ins Heck,
  wenn eine Seite offen ist oder der Abstand zu groß wird. Wracks halten Strahlen auf, 150 Schaden reißen sie ab, Stör- und Ionenwaffen
  verhindern den Sprung. Zerstörte Systeme wachsen nach 13 s nach. Überstanden (Stufe 3, geübt, 16): Mamba 12, Dragon 16, Cobra 16, Waran 16.
- **Beute** (`duelLoot.ts`): zwei Teile je Gegner, wirken wie Mods (`duelMods`). Übergabe bringt sicher eines, Zerstörung jedes zweite Mal,
  Lösegeld jedes dritte. Doppelte verbessern die Vorteile (×1,25, ×1,5). Plätze: Mamba 1, sonst 2. Speicher `x4-sektorbau-duell-beute`.
- **Schwere Waffen** nur für L-Plätze (`heavy`, `gunsFor`, `tursFor`), Werftwaffe +15 % (`homeK`). Schwere Türme reichen 40 % weiter.
- Waran gegen Senkblei danach: 16 von 16 (Hülle 66 %), Stufe 5: 10, mit Kampfgruppe 12. Dragon und Cobra je 5.

## Verband und lebendige Jagd (gebaut 22.12.2026)

- **Prisen** (`duelFleet.ts`): Letzte Rate → „Bezahlt“, Richtmaß → „Augenmaß“, Senkblei → „Schwerenot“, je höchstens eine, drei Plätze.
  Bei der Übergabe wählt man: behalten (und wer sie führt), ausschlachten (ein Beuteteil), ziehen lassen (Schuld). Der Platz des
  Kommandanten bleibt leer, bei der Schwerenot fehlen zwei. Prisen beginnen mit 45 % Hülle, Schäden bleiben, im Dock +30 % je Gefecht.
- **Im Gefecht** (`duelAlly.ts`): Flanke (Zange: Schild des Gegners lädt mit Faktor 0,35), Mein Ziel (Doppeltreffer ×1,45, wenn beide in
  1,3 s dieselbe Seite treffen), Deckung (Windschatten: eigene Schilde laden früher). Zerstört: Kapsel mit 24 s.
- **Folgen:** wer verschont wurde, kommt einmal bei unter 42 % Hülle; der Frachter aus der Jagd wirft sich dazwischen (Kiste);
  Kantor wechselt auf die Gegenseite und lässt sich für einen Flicksatz zurückholen.
- **Geschwader** (`SQUAD`, `SQUADS`): Dragon, Stufe 3, geübt, 12 bis 16 Duelle überstanden, ohne → mit „Bezahlt“: Richtmaß 10/12 → 12/12,
  Xenon 4/12 → 11/12, Kha’ak 5/16 → 12/12, Senkblei 0/12 → 3/12 (vor der Senkung um 20 %). Stufe 5: 0/12 → 4/12 (Richtmaß).
- **Jagd** (`duelHunt.ts`): Ziele `HUNT_GOALS` (Richtmaß, Senkblei, Nest mit Unruhe statt Vorsprung). Nach jeder Fahrt ein Zug
  (`foeMove`): Minen, Plündern, Abwurf, Kopfgeld, Anruf, blinder Passagier, Knistern. Gedächtnis in `flags`, Auflösung in `setupOf`
  (Gefecht) und `echo` (Fahrtenbuch). `tell` passt Texte an Ziel und lebende Besatzung an.

## Echte Waffen (gebaut 22.12.2026)

- **`duelArms.ts`**: Waffen der Gegner und Prisen mit Mündungsmaßen aus den Bildern, Bestückung wie im Welleneinsatz (`HEG_SHIPS`,
  `XENON_P_MOUNTS`). Senkblei: 2 L-Gatlings, 4 M-Zwillinge, 2 L-Kanonen. Richtmaß: 4 Bugkanonen, 4 M-Zwillinge. Xenon P: 2 Repeater,
  Bugspitze. Letzte Rate: 3 Drehtürme, Bugrohr. Kanonenboot: fester Drilling. Kha’ak: Kristalle.
- Abweichung vom Welleneinsatz: Dort haben Xenon P und Piratenfregatte keine Bugwaffe. Hier feuern sie aus dem mittleren Rohr bzw. der
  Spitze mit der glühenden Schiene, weil „Bug“ ein System ist, das man ausschalten kann.
- **Türme** (`Mount`): eigener Winkel und Schwenk; Schuss nur in Rohrrichtung, seitliche Türme nie über den eigenen Rumpf.
  Die Breitseite teilt fünf Richtungen auf die wirksamen Türme auf (`fanOut`), jeder streicht seinen Abschnitt ab. Zerstörte Türme fehlen.
- **Neue Gegner:** `turrets` und `guns` am Bild ausmessen, `bow`, `tubes` angeben. `tests/duelArms.test.ts` prüft jeden Schuss gegen die
  Mündungen. Bilder: `node scripts/waffen-vorschau.mjs <ordner> [gegner …]`.
- **Zielhilfe** (`assist`): bremst in 0,15 rad um den Vorhaltepunkt (Zug höchstens 65 %, fällt zum Rand auf null), rastet nicht ein; das
  winkelnächste Ziel zählt, auch Jäger. Eine Raute zeigt den Vorhaltepunkt.

## Befehle zeichnen (gebaut 22.12.2026)

- **Formen** aus `gestures.ts` wie im Welleneinsatz, **Deutung** in `duelOrders.ts` (`readOrder`), **Wirkung** in `DuelSim.command`,
  `duelAlly.ts` (`AllyMan`) und `helm` (Kurs der eigenen Brücke). Grundregel: Wo man ansetzt, entscheidet, wer fliegt.
- Zeichnen im freien Feld (hochkant obere Hälfte, quer Mitte, immer ab dem eigenen Schiff), über die Karte der Prise oder Taste G;
  Zeitlupe Faktor 0,2, Vorrat 5 s, lädt 0,2 s je Sekunde. Solange ein Strich entsteht, steht die Kamera still.
- Prise: Angriffsbahn (danach 14 s Stellung), Zange (beide Schiffe), Rammstoß (unterbricht Angriff, Rückzug und Sprung, kostet 7 bis
  26 % Hülle), Sturmangriff (7 s), Geleit jagen, Bergen; Rammstoß und Sturm teilen sich 30 s Pause. Eigenes Schiff: Kurs, Umkreisen.
  System antippen: Türme und Prise schießen zuerst dorthin (`focus`).

### Brückenwechsel (gebaut 22.12.2026)

- **`duelBridge.ts`** (Werte, Steuerung, Griff je Prise), Zustand im Kern: `bridge`, `wreck`, `flag` (das geführte Schiff), `quarry` (an wen sich
  der Gegner hält). Wechsel über Taste, Linie von Schiff zu Schiff oder B, alle 8 s; nicht bei Schuldnern (fremdes Kommando).
- Auf der Prise: Fahrt, Bug, geladene Salve (0,7 bis 2,6-fach), Ausweichstoß, Griff (Schwarm, Vermessen, Breitseite). Das eigene Schiff hält sich
  daneben (`crewInput`), feuert nur aus den Türmen, weicht jedem zweiten Angriff aus. Striche lenken dann das eigene Schiff.
- **Aufgegeben statt zerbrochen:** Fällt das eigene Schiff, geht die Besatzung zur Prise (je 40 % verletzt), der Rumpf treibt brennend.
  Verloren ist erst, wer beide verliert. Nach einem Sieg kommt es ins Schlepp: 12 % Hülle, Systeme 30 %, die Jagd geht weiter.
- Gemessen (16 Duelle, geübt, nie / immer / klug gewechselt): Dragon mit Augenmaß gegen Senkblei 16 / 15 / 16, Dauer 179 / 320 / 191 s;
  mit Bezahlt gegen das Richtmaß-Geschwader auf Stufe 5: 6 / 6 / 6; mit Schwerenot gegen das Senkblei-Geschwader 12 / 5 / 12.

## Bewaffnung (gebaut 22.12.2026)

- Drei Bugpaare der Dragon tragen je eine vorhandene Waffe (zwölf zur Wahl). Jede Waffe hat eine
  schwere Fassung mit ihrer bekannten Eigenart: `src/minigames/duelGear.ts`, Tabelle `GUNS`. Gleiche Paare feuern gemeinsam.
- **Türme feuern echte Geschosse** in Stößen, schwenken sichtbar und ziehen Torpedos im Nahbereich immer vor, mit „Abwehr“ ab 560 m. Flak
  mit Annäherungszünder und derselben Sprengwolke wie im Welleneinsatz (`src/render/flakFx.ts`). Abgewehrt aus Salven zu dritt und zu
  fünft: Flak 90 %, Hetzer 75, Neutron 65, Tau und Lanze 55, Puls 45, Strahl 35, Plasma 20 %. Dafür schießt die Richtmaß 2 bis 5
  Torpedos je Salve.
- Türme links und rechts nach Wahl (acht Arten, Tabelle `TURS`), gemeinsamer Auftrag Abwehr, Niederhalten oder Systeme.
- Raketen (Tabelle `FISH`): Lenk 8 Salven zu zweit, alle 8 s; Schwere 6, 11 s; Schwarm 7 zu sechst, 9 s; Störrakete 4, 20 s,
  sehr schnell, kaum Schaden, legt 3,5 s alle Systeme lahm (Antrieb 5,6 s): Rückzug, Sprung und Angriff brechen ab. Eigene Taste rechts am Rand (R).
- Torpedos: 5 je Gefecht, 20 s Nachladezeit, eigene Taste (T).
- Leichter oder schwerer Schild. Gewählt wird im Gefechtshangar (`src/ui/duelHangar.ts`: Dragon auf der Plattform, Waffen
  sichtbar am Rumpf, Probeschuss beim Einbau); ohne eigene Wahl gelten Türme und Schild der eingebauten Dragon.
- Ausgleich gemessen (Stufe 3, 14 Duelle je Zeile, nur eine Waffe auf allen Paaren): 106 bis 161 s, allein der Störblitz
  braucht länger (274 s) – er ist zum Lahmlegen da. Türme tragen 6 bis 20 % des Schadens bei.

## Offen

- Wie viel machen Türme und Staffel selbst, wie viel der Spieler? (Prototyp: Türme schießen nur Torpedos ab, keine Staffel.)
- Wird es später die Hauptspielweise oder bleibt es daneben?

## Anschluss an das große Spiel (gebaut 23.12.2026)

- **Regeln** in `src/engine/heavy.ts`, **Lagebild** in `src/ui/heavyView.ts`, **Übergabe** in `src/minigames/duelWorld.ts`, Prüfung `scripts/grossschiff-shot.mjs`, Tests `tests/heavy.test.ts`.

| Gegner | Vorhaben auf der Karte | Bleibt | Ab | Kopfgeld |
|---|---|---|---|---|
| Letzte Rate | 6 % Zoll je Schiff im Umkreis von 20 km (400 bis 15.000 Cr), Ablöse möglich | 2,5 h | Kapitel 5 | 30.000 |
| Xenon P | trifft alle 14 min einen Frachter oder Miner, höchstens vier, L bleibt liegen | 1,6 h | eigenes Kampfschiff | 45.000 |
| Kha’ak | Feld verliert 75 % Vorrat je Stunde, Miner verlieren Ladung | 3 h | eigenes Kampfschiff | 45.000 |
| Richtmaß | vermisst eine Station (100 min), flieht dann zum Tor | bis fertig | nach „Die eigene Werft“ | 90.000 |
| Senkblei | kommt 2 bis 4 h nach einer geglückten Vermessung, holt alle 20 min 8 % der zwei wertvollsten Waren | 2,5 h | nur als Folge | 260.000 |

- **Stufe:** 1 plus eine je zwei Siege, höchstens 5; Begleitung wächst mit (`wingFor`), Kopfgeld +20 % je Stufe.
- **Eigene Schiffe:** fliegen kann man Mamba, Dragon, Cobra, Waran. Weitere Kampfschiffe in Schussweite binden Begleiter (S einen Jäger, M ein
  Boot oder zwei Jäger, L alle), das stärkste Beuteschiff fliegt als Bundesgenosse mit.
- **Folgen:** Hülle bleibt; S und M zerstört (Wrack), L kampfunfähig; „Abdrehen“ rettet das Schiff, der Gegner behält Schäden und lädt langsam
  nach. Zerstört: Wrack. Übergabe: behalten, ausschlachten (40 % der Bauteile in die eigene Werft), ziehen lassen (Schuld statt Kopfgeld).
  Zollkasse und beschlagnahmte Ware kommen zurück, Ruf +1 im Sektor.
- **Richtmaß auf der Flucht** ist die Ausgangslage „Vor dem Sprungtor“.
