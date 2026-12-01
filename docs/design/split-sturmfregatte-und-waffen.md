# Split-Sturmfregatte und neue Waffen – Übergabe für Claude Code

Stand: 30.11.2026. Eigene Entwürfe für dieses Fanprojekt, keine aus X4 übernommenen Schiffsdaten oder Waffenwerte.

## Auftrag und Entscheidungsstand

Dieses Paket enthält ausgewählte Originalbilder und das besprochene Spielkonzept. Die Waffenmechanik ist als Entwicklungsrichtung bestätigt; sie ist durch diese Übergabe noch nicht implementiert. Schaden, Reichweiten, Takt, Kosten und sonstige Balancewerte sind noch offen. Keine verbindlichen Zahlen aus Illustrationen ableiten.

| Gegenstand | Stand |
|---|---|
| M-Turm **Hetzer** | Bild und Konzept bestätigt; der Nutzer möchte diesen Entwurf beibehalten. |
| L-Strahlturm **Schlächter** | **Variante 2** mit kurzem, massivem rundem Strahlkopf ausgewählt. Anschließende Draufsicht ausdrücklich bestätigt. |
| L-Bugwaffe **Reißzahn** | Waffenmechanik bestätigt; ihre Darstellung im Schiff bleibt offen. |
| Schlanke Split-Sturmfregatte | Grundform und Richtung gefallen. Zwischen Bild mit Standard-Bugkanonen als Platzhaltern und Bild mit integrierter Reißzahn besteht **noch keine endgültige Auswahl**. |

Die beiden letzten Schiffsbilder sind deshalb als Kandidaten abgelegt. Das Standardbild ist weiterhin eine zulässige Arbeitsgrundlage. **Für unterschiedliche ausgerüstete Bugwaffen ist kein eigenes Schiffsbild erforderlich:** Die sichtbaren Bugkanonen dürfen wie bisher Platzhalter bleiben. Der Reißzahn-Kandidat erzwingt weder eine visuelle Waffenumschaltung noch einen neuen Schiffstyp. Frühere schwere Schiffsvarianten und die verworfenen Strahlturmvarianten 1 und 3 sind nicht Teil dieser Auswahl.

Originale und maschinenlesbare Zuordnung: [Bildverzeichnis](../../grafik-vorrat/split-sturmfregatte/LIESMICH.md), [auswahl.json](../../grafik-vorrat/split-sturmfregatte/auswahl.json).

## Schiff: etwa 400 Meter lange Sturmfregatte

Die neue Fregatte besetzt im eigenen Projekt die Lücke zwischen Korvette und Zerstörer. Name und technische Klassenkennung sind noch festzulegen. Sie soll schnell, agil und wendig bleiben: hohe Beschleunigung, starke Wirkung im direkten Anflug, danach abdrehen und erneut angreifen. Die Schwäche ist längerer konzentrierter Beschuss. Daraus noch keine konkreten Hüllen- oder Schildwerte ableiten.

Optik: schmaler Mittelrumpf, gegabelter Bug, scharfe rotbraune Panzerplatten, kompakte Schultern mit eingezogener Taille, sichtbare Zwischenräume mit tragender Mechanik. Zwei kräftige Heckantriebsgruppen, freiliegende dicke Leitungen an ihren Innenseiten und kleine Manövriertriebwerke an Bug und Heck. Bilateral symmetrischer Aufbau. Kein Hangar oder Flugdeck vorgesehen.

Arbeitsentwurf der Bewaffnung:

- **2 × feste L-Bugwaffe**, parallel nach vorn, an den Innenseiten der Bugspitzen.
- **2 × L-Turmsockel**, das große Sockelpaar in der Schiffsmitte.
- **4 × M-Turmsockel**, je ein kleineres Paar vor und hinter dem großen Paar.

Die sechs runden Sockel im Schiffsbild sind leer und zum Bestücken gedacht. Bei der späteren Einbindung Drehpunkte, Schwenkbereiche und Kollisionsformen aus dem endgültig verwendeten Bild bestimmen; vor dem Import gesetzte Pixelkoordinaten sind nach quadratischem Auffüllen oder anderer Skalierung nicht unverändert gültig.

## L-Bugwaffe Reißzahn – Plasma-Speerkanone

**Mechanik:** Ein kompaktes, langgezogenes Plasmageschoss mit hohem Einzelschaden und hoher Fluggeschwindigkeit. Kurze bis mittlere Reichweite, deutliche Abkühlpause. Die beiden Bugwaffen feuern als **leicht zeitversetztes Paar**: erster Schuss links, zweiter rechts oder umgekehrt. Ein Paar bedeutet einen Schuss pro eingebauter Waffe, keine zusätzliche Verdopplung der Geschosszahl je Waffenplatz.

Der erste Treffer kann einen Schild aufbrechen; der zweite kann dann die Hülle treffen. Das folgt der normalen Schild-/Hüllenschadenslogik. **Kein garantierter Schildbruch, kein künstlicher Zweittrefferbonus und kein impliziter Schildbypass.** Reihenfolge der Einschläge hängt auch von Flugweg und Bewegung ab.

Geeignete Ziele sind Korvetten, Fregatten und anvisierbare Großschiffmodule. Kleine ausweichende Jäger sind schwerer zu treffen. Ein Fehlschuss soll wegen der Pause spürbar sein. Der Vorstoß muss sich lohnen, ohne daraus eine universelle Fernkampfwaffe zu machen.

**Darstellung:** kurzer greller Abschuss, weißglühender Geschosskern mit orangefarbenem Schweif, kurzer Aufpralleffekt. Verstärkte Laufmanschetten, Kühlrippen, gepanzerter Energieblock. Nach dem Schuss dürfen kleine Kühlschlitze kurz aufglühen. Die Waffe verschießt Projektile, sie ist kein sofort treffender Dauerstrahl.

**Einbauidee, falls der entsprechende Schiffskandidat verwendet wird:** Energieblock und Verschluss weitgehend innerhalb der roten Bugspitze; Laufansatz halb in die Innenkante eingelassen; nur Lauf, Verstärkungen und ein kleiner Teil der Versorgung sichtbar. Beide Läufe parallel, Laufenden knapp hinter den gepanzerten Bugspitzen, offener Spalt dazwischen. Kein separat oben aufgesetztes Geschütz und kein drehbarer Bugturm. Alternativ bleiben die Standard-Bugkanonen reine Platzhalter.

**Umsetzungshinweise:** Paarfolge auf Schiffsebene koordinieren, Waffenplätze und Abschusspositionen weiter einzeln behandeln. Zuerst prüfen, wie vorhandene L-Bugwaffen gesteuert und im Ausrüstungsmenü ausgewählt werden. Waffen nicht allein wegen ihrer Größe automatisch als Doppelanlage implementieren. Abstände und Pause konfigurierbar halten. Zustände: bereit → erster Schuss → Paarabstand → zweiter Schuss → Abkühlen → bereit; bei nur einem ausgerüsteten Platz funktioniert derselbe Waffentyp als Einzelwaffe. Zielverlust, Zerstörung und Szenenwechsel dürfen keine verspäteten Schüsse hinterlassen. Das sind technische Umsetzungsempfehlungen, keine zusätzlich beschlossenen Spielregeln.

## M-Turm Hetzer – Jagdrepeater

**Mechanik:** Zwei eng beieinanderliegende Läufe feuern abwechselnd sehr schnelle kleine Energiegeschosse in kurzen, dichten Feuerstößen. Pro Schuss wird genau ein Lauf benutzt. Kein gleichzeitiger Doppelschuss, keine Flakdetonation und keine Suchlenkung.

Die ersten Geschosse eines Feuerstoßes liegen eng zusammen. Bei längerem Feuer wächst die Streuung begrenzt; eine kurze Feuerpause stellt die Präzision wieder her. So werden kurze gezielte Geschossketten gegen Jäger und Bomber belohnt. Hohes Nachführtempo, geringe Wirkung gegen große Ziele. Die beiden Läufe bekommen ihre eigenen Abschusspositionen.

**Darstellung:** schmale schnelle Leuchtspuren mit gut erkennbarem Wechsel zwischen links und rechts. Flacher kantiger Turm, kompakter Vorderbau, offenere hintere Mechanik mit Kühlung und Leitungen. Das bestätigte Bild nicht durch eine neue Designvariante ersetzen.

**Umsetzungshinweise:** Zustand je Turm halten: aktueller Lauf, Schussfolge, Pause und Streuung. Streuung aus der Schussfolge bzw. Feuerdauer ableiten und nach einer definierten Pause zurücksetzen. Bestehende Zielwahl und Turmbefehle berücksichtigen. Schussfrequenz, Geschossgeschwindigkeit, Reichweite, Streuungsgrenzen, Abkühlzeit und Drehgeschwindigkeit sind noch abzustimmen. Falls das Spiel für die Platzierung eine streng senkrechte Draufsicht verlangt, beachten: Der bestätigte Original-Hetzer hat eine leicht geneigte Draufsicht; er ist keine neu erstellte exakte Orthografik.

## L-Turm Schlächter – schwerer Plasmaschneider

**Mechanik:** Ein einzelner kurzer, intensiver Schneidstrahl liegt **ungefähr eine Sekunde** am Ziel. Danach folgt eine Abkühlphase. Kurze Reichweite, mäßiges Nachführtempo, stark gegen Korvetten, Fregatten und Großschiffmodule. Ein verfehlter Feuerstoß verbraucht sein Zeitfenster und führt trotzdem zur Pause.

Bleibt der Strahl während dieses Feuerstoßes am selben Ziel, steigt die Wirkung mit der zusammenhängenden Kontaktzeit an. Zielwechsel beginnt den Aufbau neu. Für eine nachvollziehbare erste Umsetzung zusätzlich bei unterbrochenem Kontakt zurücksetzen; diese Reset-Regel ist eine technische Konkretisierung des Kontaktkonzepts, kein bereits abgestimmter Zahlenwert. Ein späterer neuer Feuerstoß beginnt ebenfalls ohne gespeicherten Schadensaufbau.

**Umsetzungshinweise:** Strahlkontakt jeden Simulationsschritt geometrisch prüfen, nicht allein aus einer vorherigen Zielauswahl ableiten. Nur das vorderste tatsächlich getroffene Objekt entlang des Strahls nimmt Schaden, soweit vorhandene Strahl-/Deckungslogik das vorsieht. Kein automatisch durch mehrere Schiffe schneidender Strahl. Schaden als Rate mal Simulationszeit anwenden, damit Bildrate und Zeitlupe die Wirkung nicht verfälschen. Kontaktzeit, aktive Strahldauer und Abkühlung je Turm speichern. Bei einem neuen getroffenen Ziel oder Kontaktverlust den Kontaktaufbau zurücksetzen. Kein dauerhafter Ziel-Debuff, kein zusätzlicher Nachbrennschaden beschlossen.

**Optik ausgewählt: Variante 2.** Kurzer massiver zylindrischer Strahlkopf, runde tiefe Öffnung, große Kühlrippen und Verstärkungsringe. Seitliche Lagerung im Turmkörper, rotbraune kantige Schulterpanzerung, kräftige Versorgungsrohre zum hinteren Energieblock. Ein einzelner Strahlaustritt. Die vorherige breite rechteckige Öffnung ist nicht die ausgewählte Variante. Auch der dreiteilige Fokussierer ist nicht ausgewählt.

**Effekt:** heller Auftreffpunkt mit glühenden Partikeln; der Strahl und seine Intensität machen das kurze Feuerfenster erkennbar. Feinheiten wie Strahlfarbe, Breite, Klang und Stärke der Kühlglut sind noch offen. Auf dem Draufsicht-Sprite ist die vordere Öffnung perspektivisch korrekt verdeckt; den Effekt am nach vorn gerichteten Ende des Strahlkopfs ansetzen.

## Bilder richtig verwenden

Alle gelieferten PNG-Dateien sind unveränderte generierte Originale mit vorhandenem Alphakanal. Auflösung, Dateigröße und SHA-256 stehen in `auswahl.json`. Nicht pauschal auf 1024 Pixel reduzieren: Die Turmoriginale haben 1254 × 1254 Pixel, die Schiffskandidaten 1024 × 1536 Pixel. Die Quellen bleiben erhalten.

- `turm-l-schlaechter-variante-2-draufsicht-original.png`: Vorlage für die Platzierung im Spiel; Strahlrichtung zeigt nach oben.
- `turm-l-schlaechter-variante-2-menue-original.png`: Ansicht für das Ausrüstungsmenü und räumliche Designreferenz; nicht als Draufsicht platzieren.
- `turm-m-hetzer-original.png`: bestätigtes Turmdesign, leicht geneigte Draufsicht.
- Die beiden Schiffskandidaten: Bug nach oben, Heck nach unten, sechs freie Sockel.

Drehzentrum des Turms am **Drehkranz** prüfen. Bildmitte, Mitte des sichtbaren Umrisses und physischer Drehpunkt können durch den vorstehenden Strahlkopf voneinander abweichen. Nach dem Import nicht automatisch annehmen, alle drei seien identisch. Vorhandenes Alpha erhalten; eventuelle weiche Ränder und Reste von Hintergrundglühen vor der Laufzeitverwendung auf dunklem und hellem Untergrund prüfen. Keine Qualitätsminderung oder Bildverzerrung zur Größenanpassung.

## Einstiegspunkte im bestehenden Repository

Beim Stand dieser Übergabe relevant: `src/minigames/loadout.ts`, `src/minigames/shooter.ts`, `src/minigames/shooterData.ts`, `src/render/sprites.ts` und `scripts/import-sprite.mjs`. Zuerst die aktuelle Struktur und `CLAUDE.md` lesen; die Pfade sind Orientierung, keine Aussage, dass die neuen Waffentypen dort schon vorhanden sind. Originaldaten in `docs/design/split-militaerschiffe.md` nicht mit diesen eigenen Konzepten verwechseln.

Für spätere Laufzeit-Sprites das vorhandene Importskript nutzen. Es unterstützt die Zielgröße als viertes Argument, sodass die Originalauflösung erhalten werden kann; Beispiel für den L-Turm:

```bash
node scripts/import-sprite.mjs grafik-vorrat/split-sturmfregatte/turm-l-schlaechter-variante-2-draufsicht-original.png split-turm-l-schlaechter-ki - 1254
```

Das ist eine Importanleitung, in dieser Übergabe noch nicht ausgeführt. Vor dem endgültigen Import Drehpunkt und Bildausrichtung prüfen. Schiffsoriginale beim quadratischen Auffüllen nicht strecken. Die neuen Waffen als eigene Projektentwürfe kennzeichnen und bestehende Waffen nicht stillschweigend ersetzen.

## Noch offene Entscheidungen und sinnvolle Prüfung

- Endgültiger Schiffskandidat, Schiffsname und technische Kennung.
- Hülle, Schilde, Tempo, Beschleunigung, Wendigkeit und Kosten der Fregatte.
- Alle konkreten Schadenswerte, Reichweiten, Feuer-/Pausenzeiten, Nachführgeschwindigkeiten, Reißzahn-Paarabstand und Hetzer-Streuungswerte. Die ungefähr einsekündige Strahldauer ist eine Konzeptgröße, noch kein durch Messung bestätigter Balancewert.
- Kontaktdefinition für Schlächter bei Großschiffmodulen: eigenes Modul oder ganzes Schiff als Zielidentität, abhängig von vorhandener Trefferlogik. Vor der Implementierung bewusst festlegen.

Bei der Integration gezielt prüfen: zeitversetztes Paar aus den richtigen Bugpositionen; Schild-/Hüllenübergang ohne künstlichen Bonus; Hetzer-Laufwechsel und Rücksetzen der Streuung; Schlächter-Kontaktaufbau, Zielwechsel, Verfehlen, Abkühlen und Bildratenunabhängigkeit. Außerdem Turmeffekte bei verschiedenen Drehwinkeln am Sprite ausrichten. Waffen-Ausgleich nach `CLAUDE.md` im Überlebensmodus mit denselben Zufallsstarts vor/nach der Änderung messen. Diese Übergabe selbst ändert keine Laufzeitlogik und beansprucht keine bestandenen Spieltests. Keine Netlify-Veröffentlichung angefordert; kein `[live]` im Commit.

## Stand der Umsetzung (30.11.2026)

Eingebaut mit dem Bild **Standard-Bugkanonen** (`split-sturmfregatte-ki`, 1536 px quadratisch, Rumpf 1472 px ≈ 400 m). Arbeitsname „Sturmfregatte“, Kennung `sturmfregatte`; Name und Kennung bleiben offen. Alle Werte sind eigene Annahmen, gemessen mit `scripts/balance.mjs` (Überlebensmodus, 12 Starts).

| Gegenstand | Werte im Spiel |
|---|---|
| Sturmfregatte (L) | Hülle 90 000, 1 L- und 4 M-Schilde, 360 m/s, Drehwiderstand 60, Trägheit 0,5/0,4 s; 2 L-Bugwaffen, Türme: Bugpaar M, Mittelpaar L, Heckpaar M; Spezial Nachbrenner. Ab Werk Hetzer und Schlächter. |
| Reißzahn | 2 400 je Geschoss, Paar mit 0,15 s Abstand (immer versetzt, ohne Wahl der Feuerart), danach 1,3 s Abkühlen, 4 000 m/s, gut 3,5 km. Kein Schildbonus, kein Durchschlag. |
| Hetzer | 30 je Schuss, 9 Schuss/s abwechselnd aus beiden Läufen, Stöße zu 15, 1,2 s Nachladen, schwenkt 230°/s. Streuung 0,12° + 0,08° je Schuss der Kette (höchstens +1,2°, im Spiel × 3), nach 0,35 s ohne Schuss wieder eng. |
| Schlächter | Schneidstrahl 1 s, 2 s Abkühlen, kurze Reichweite (≈ 3,9 km), schwenkt 50°/s. Wirkung steigt am selben Ziel von 0,5 auf 1,5 (Mittel 3 600/s im Stoß); Zielwechsel oder Abreißen beginnt von vorn. Trifft je Schritt geometrisch das erste Objekt im Strahl; ein Modul eines Großschiffs zählt als eigenes Ziel. Wählt Jäger nur, wenn nichts Größeres in Reichweite ist; ist ein Jäger zerschnitten, endet der Stoß. Nur auf Rumpfsockeln, nicht an den Schulterrohren des Zerstörers. |

Messung (Mittel, Spanne): Schlächter gegen Großschiffe wie der schwere Tau-Turm (Piratenfregatte 6 s, Kha'ak-Zerstörer 6 s, Xenon K 13 s), gegen den Brutschiff-Strom schwach wie die Bosonenlanze (104 statt 96–123 Abschüsse/min). Hetzer (nach Spieltest schneller) auf der Cobra etwas über dem Pulsturm (Brutschiff-Strom 101 statt 96 Abschüsse/min). Reißzahn ohne Türme etwas unter der Plasma-Salvenkanone (Xenon K 18 s statt 15 s) – im stehenden Test ohne Anflug. Sturmfregatte ab Werk liegt zwischen Cobra und Klapperschlange.

**Werftwaffen (1.12.2026):** Reißzahn, Hetzer und Schlächter sind für die Sturmfregatte entworfen (`ShipDef.native`). Beim ersten Auswählen des Schiffs sind sie eingebaut; in der Ausrüstung leuchten sie golden mit dem Schild „Werftwaffe +15 %“. Auf der Sturmfregatte treffen sie 15 % härter, auf anderen Schiffen gelten die normalen Werte. Andere Waffen bleiben frei wählbar; die eigene Wahl merkt sich das Schiff. Ab Werk: Brutschiff-Strom 122 (116–131) Abschüsse/min, Xenon K 7 (6–9) s.

**Name und Spezialfähigkeit (1.12.2026):** Die Sturmfregatte heißt **Waran** (Reptilienname wie bei den Split üblich; interne Kennung bleibt `sturmfregatte`, damit gespeicherte Ausrüstungen gültig bleiben). Spezialfähigkeit **Durchbrand** (Abklingzeit 16 s) statt Nachbrenner: die Bugkanonen sind sofort geladen, und 8 s lang durchstoßen ihre Geschosse S-Schiffe mit voller Wucht (jedes nur einmal, mit Feuerstoß auf der Austrittsseite); an M- und L-Schiffen bleiben sie wie sonst hängen. Solange er läuft, glüht die Spezialtaste orange, und ein Glutring um sie leert sich mit der Restzeit (die letzten 2 s flackernd).
