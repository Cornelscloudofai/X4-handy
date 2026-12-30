# OFFENE BILDER – diese Bilder müssen noch erstellt werden

**Stand: 51 offen, 67 fertig.** Alles unter „Offene Bildaufträge“ hat noch kein Bild.

> Diese Datei wird von `node scripts/bild-auftraege.mjs` geschrieben. Neue Aufträge kommen in `bild-auftraege/liste.mjs`,
> das Aussehen der Hauptfiguren steht in `bild-auftraege/figuren/<name>/profil.md`.

## Anweisung an die Bild-KI (zum Beispiel ChatGPT)

Du erstellst Bilder für das Weltraumspiel „X4 Sektorbau“. Halte dich bitte an diese Regeln:

1. **Erst die Vorlage ansehen, dann malen.** Bei jedem Auftrag steht ein Bild aus diesem Projekt als Vorlage. Kannst du es nicht
   selbst öffnen, dann bitte den Nutzer, es in den Chat zu laden, und fang erst danach an. Rate den Stil nicht.
2. **Alle Bilder sollen aussehen, als hätte sie dieselbe Person gemalt.** Übernimm aus der Vorlage Malweise, Licht, Farbstimmung,
   Detailgrad und Bildausschnitt. Steht dort „nur für den Stil“, dann übernimm nicht das Gesicht.
3. **Figuren mit eigenem Ordner bleiben immer gleich.** Lies vorher `bild-auftraege/figuren/<name>/profil.md`. Liegt dort eine
   Datei `vorlage`, dann ist das genau diese Person: gleiches Gesicht, gleiche Narben, gleicher Schmuck, gleiche Kleidung.
4. **Figuren ohne Ordner sollen sich deutlich unterscheiden.** Achte auf Alter, Kopfform und die beschriebenen Merkmale.
5. **Ein Bild je Auftrag, einzeln und in voller Größe.** Keine Sammelbilder, keine Varianten nebeneinander. Benutze den Prompt so,
   wie er dasteht.
6. **Kein Text, kein Logo, kein Wasserzeichen, kein Rahmen im Bild.** Keine echten oder bekannten Personen nachbilden.
7. **Dateiname:** genau der Name aus dem Auftrag, zum Beispiel `vesh.png`. PNG ist am besten, nicht verkleinern.
8. **Reihenfolge:** von oben nach unten, Stufe für Stufe. Die Datei ist lang, lies immer nur die Stufe, an der du gerade arbeitest.
   Nach jedem Bild kurz auf das Ja des Nutzers warten, bei Hauptfiguren immer.
9. **Ablegen:** Kannst du in dieses Projekt schreiben, dann nur in den Ordner `bild-auftraege/eingang/`. Ändere sonst nichts.
   Kannst du es nicht, dann gib dem Nutzer das Bild zum Herunterladen.

### Gemeinsamer Stil

Split-Kleidung soll die kämpferische Kultur durch robuste, kantige und abgenutzte Schutz- oder Metallteile zeigen, passend zur Figur und ihrer Rolle. Split-Figuren sollen sich klar unterscheiden: Hautfarben dürfen von hellem Ocker über unterschiedliche Brauntöne bis zu rötlichen Nuancen reichen; auch Gesichtsform, Augen und Knochenkämme variieren, während die gemeinsame außerirdische Anatomie erhalten bleibt. Konkrete Angaben im Figurenprofil gehen vor. Freigegebene Beispiele für die Split-Anatomie: `bild-auftraege/eingang/nim.png` und `bild-auftraege/eingang/dren.png`; nach dem Einbau liegen sie als `vorlage` in ihren Figurenordnern. Gesichter anderer Figuren nicht kopieren.

| Gruppe | So soll es aussehen | Vorlage |
|---|---|---|
| Split und Leute auf den Stationen | realistisch gemalt, warme Erdtöne, Dunkelrot, abgenutztes Metall, dunkler unscharfer Hintergrund mit etwas Türkis | `bild-auftraege/figuren/kerra-zhin/vorlage.jpg`, `bild-auftraege/figuren/sae-zhin/vorlage.jpg` |
| Hegemonie (Menschen) | wie ein Filmbild, Schwarz, Anthrazit und dunkles Rot, kaltes Licht, rote Lampen | `bild-auftraege/figuren/stimme-hg1/vorlage.png` |
| Waffen und Türme | einzeln, freigestellt, dunkelrote Panzerplatten, dunkles Metall, leuchtende Energie | `bild-auftraege/stilvorlagen/waffe.webp`, `bild-auftraege/stilvorlagen/geschuetzturm.webp` |
| Szenen mit Schiffen | Filmbild im Weltraum, kräftiges Licht, viel Tiefe | `bild-auftraege/stilvorlagen/schiffsszene.jpg` |

## So kommen fertige Bilder ins Spiel

- Bild unter seinem Auftragsnamen in `bild-auftraege/eingang/` hochladen (geht auf der GitHub-Seite über „Add file“, „Upload files“)
  oder Claude in den Chat schicken.
- Claude baut sie mit `node scripts/bild-auftraege.mjs --einbau` ein. Der Auftrag wandert dann von selbst zu „Fertig“, und das erste
  Bild einer Hauptfigur wird zu ihrer Vorlage.

## Übersicht

| Stufe | Worum es geht | offen | fertig |
|---|---|---|---|
| 1 | Hauptfiguren | 0 | 9 |
| 2 | Leute auf den Stationen | 7 | 28 |
| 3 | Besatzung und Gegner in „Schweres Gefecht“ und „Stille Fahrt“ | 0 | 15 |
| 4 | Kommandanten der Hegemonie („Stille Fahrt“) | 0 | 12 |
| 5 | Waffen | 4 | 0 |
| 6 | Szenenbilder | 12 | 3 |
| 7 | Nebenrollen | 28 | 0 |

---

# Offene Bildaufträge

## Stufe 2: Leute auf den Stationen

Sie begrüßen dich beim ersten Andocken und melden sich später wieder. Am besten mit Familie Zhin anfangen, dort startet jedes Spiel.

### OFFEN: Wenka Tkr, Legierungswerk

- **Dateiname:** `wenka-tkr.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Schmelzmeisterin, Mitte fünfzig, kräftig, rundes, gerötetes Gesicht, redet gerade, der Mund ist halb offen und freundlich. Eine angesengte Augenbraue fehlt zur Hälfte. Schweißbrille auf die Stirn geschoben, hitzefester silbergrauer Kittel mit orangefarbenen Funkenlöchern, dicke Handschuhe unter dem Arm. Hintergrund unscharf: Schmelzhalle mit weiß glühendem Metall, im Hintergrund hängt ein halb zersägter Schiffsrumpf. Heißes orangeweißes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Mirel Rhan, Labor in der Kaskade

- **Dateiname:** `mirel-rhan.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Forscherin, Ende dreißig, zierlich, übernächtigt, zerstreuter, freundlicher Blick, dunkle Ringe unter den Augen. Vier Stifte stecken zwischen den Knochenkämmen, einen fünften sucht sie gerade. Heller türkisfarbener Laborkittel, eine Tasse mit kaltem Kaffee in der Hand. Hintergrund unscharf: enges Labor, hinter Glas wachsen schwarze, blau schimmernde Rechnerplatten in Becken. Kühles türkises Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Krel Tharka, Halbleiterwerk in der Schlucht

- **Dateiname:** `krel-tharka.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Werksleiter, Mitte fünfzig, sieht seinem Bruder Kro ähnlich: grobes, herzliches Gesicht, aber schmaler. Die Augen haben einen ungewöhnlichen, leicht milchig blauen Schimmer. Weißer Reinraumanzug, die Haube in den Nacken geschoben, er hält eine spiegelnde Siliziumscheibe dicht vor sein Gesicht. Hintergrund unscharf: saubere Halle in einem ausgehöhlten Felsen, vor dem Fenster treiben Gesteinsbrocken. Kaltes blauweißes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Mutter Harka, Schluchthof

- **Dateiname:** `mutter-harka.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Alte Bäuerin, um die achtzig, klein und krumm, tausend Falten, pfiffige, wache Augen, verschmitztes Lächeln mit einer Zahnlücke. Weiche, abgenutzte Knochenkämme unter einem gestrickten grünen Kopftuch. Mehrere Schultertücher übereinander, in der Hand eine dampfende Teekanne. Hintergrund unscharf: verstecktes Gewächshaus in einer Felshöhle, große feuchte Sumpfpflanzen, gestapelte Säcke im Schatten. Gedämpftes grünes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Tamo Rhy, Brennerei

- **Dateiname:** `tamo-rhy.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Brennmeister, Mitte vierzig, rund und vergnügt, rote Nase, breites einladendes Lächeln, kurzer gepflegter Spitzbart am Kinn. Um die Ohren gebundenes goldgelbes Tuch, Lederschürze über weißem Hemd mit hochgekrempelten Ärmeln, er hält einen kleinen Probierlöffel hin. Hintergrund unscharf: Brennkeller mit kupfernen Kesseln und Rohren, Fässer bis unter die Decke. Warmes kupferfarbenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Tolla Dravh, Algenwerk

- **Dateiname:** `tolla-dravh.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Leiterin, Mitte dreißig, begeistertes Gesicht, große strahlende Augen, sie hält stolz ein Glas mit leuchtend grünem Plankton hoch. Kurze Knochenkämme mit grünen Algenspritzern. Wasserfeste gelbe Latzhose über dunkelgrünem Pullover, nasse Ärmel. Hintergrund unscharf: Halle mit hohen, von innen leuchtenden Algenbecken. Sattes grünes Leuchten von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Ulvar, Schneckenmeister im Garten des Throns

- **Dateiname:** `ulvar.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Hofgärtner, um die siebzig, lang und dünn, würdevoll, halb geschlossene Augen, sanftes Gesicht. Lange, glatt polierte Knochenkämme. Dunkelgrüne Samtjacke mit goldenen Knöpfen und weißen Handschuhen, auf seinem Unterarm sitzt eine große Schnecke mit perlmuttfarbenem Haus. Hintergrund unscharf: stiller Palastgarten unter einer Glaskuppel, Beete mit Bohnenranken, Moos und flache Wasserbecken. Weiches goldgrünes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

## Stufe 5: Waffen

Diese vier zeigen heute das Bild einer anderen Waffe oder eines anderen Turms.

### OFFEN: Reißzahn, Schiffskanone

- **Dateiname:** `waffe-reisszahn-ki.png`
- **Vorlage:** `bild-auftraege/stilvorlagen/waffe.webp`

```text
Schwere Schiffskanone einer kriegerischen Raumfahrerkultur. Langes, spitz zulaufendes Plasmageschütz mit zwei parallelen, leicht versetzten Läufen, deren Mündungen wie Reißzähne geformt sind. Dunkelrote, verschrammte Panzerplatten, brüniertes Metall, freiliegende Kühlrippen und Kabel. In Läufen und Kühlschlitzen glüht orange-weißes Plasma. Einzelnes Waffenmodul, schräg von oben gesehen, die Mündung zeigt nach unten links, die Befestigung liegt oben rechts, genau wie in der Vorlage. Realistisch gemalt, hohe Detailtiefe, hartes Seitenlicht, transparenter Hintergrund, kein Schatten am Boden, kein Text, keine Personen, quadratisch (1024 × 1024).
```

### OFFEN: Störblitz, Bordwaffe

- **Dateiname:** `waffe-stoerblitz-ki.png`
- **Vorlage:** `bild-auftraege/stilvorlagen/waffe.webp`

```text
Schiffswaffe, die gegnerische Schiffe mit elektrischen Entladungen lähmt. Kurzes, dickes Gerät mit drei gebogenen Metallzinken an der Mündung, dazwischen springen hellblaue Lichtbögen. Dicke Spulen aus Kupfer entlang des Laufs, dunkelrote, verschrammte Panzerplatten, brüniertes Metall, kleine hellblaue Leuchtstreifen. Einzelnes Waffenmodul, schräg von oben gesehen, die Mündung zeigt nach unten links, die Befestigung liegt oben rechts, genau wie in der Vorlage. Realistisch gemalt, hohe Detailtiefe, hartes Seitenlicht, transparenter Hintergrund, kein Schatten am Boden, kein Text, keine Personen, quadratisch (1024 × 1024).
```

### OFFEN: Mass Driver, Bordwaffe

- **Dateiname:** `waffe-massdriver-ki.png`
- **Vorlage:** `bild-auftraege/stilvorlagen/waffe.webp`

```text
Magnetkanone der Terraner. Langer, schlanker, eckiger Lauf aus zwei parallelen Schienen, umgeben von gleichmäßigen Magnetringen, in der Mitte ein schmaler hellblauer Lichtspalt. Hellgraue und weiße, glatte Verkleidung mit wenigen dunklen Fugen, sauberer und technischer als die roten Waffen der Split. Einzelnes Waffenmodul, schräg von oben gesehen, die Mündung zeigt nach unten links, die Befestigung liegt oben rechts, genau wie in der Vorlage. Realistisch gemalt, hohe Detailtiefe, hartes Seitenlicht, transparenter Hintergrund, kein Schatten am Boden, kein Text, keine Personen, quadratisch (1024 × 1024).
```

### OFFEN: Strahlenturm, Geschützturm

- **Dateiname:** `split-turm-strahl-mittel-ki.png`
- **Vorlage:** `bild-auftraege/stilvorlagen/geschuetzturm.webp`

```text
Geschützturm der Split, der einen dauerhaften Lichtstrahl abfeuert. Runder Sockel wie in der Vorlage, darauf ein einzelnes, langes Rohr mit einer großen, hell türkis leuchtenden Linse an der Spitze und Kühlringen dahinter. Dunkelrote, verschrammte Panzerplatten, brüniertes Metall, kleine türkise Leuchtstreifen. Genau senkrecht von oben gesehen, das Rohr zeigt gerade nach oben, der Turm ist links und rechts gleich. Realistisch gemalt, hohe Detailtiefe, transparenter Hintergrund, kein Schatten, kein Text, quadratisch (1024 × 1024).
```

## Stufe 6: Szenenbilder

Große Bilder für Werft, Menü und Entern. Bei den Schiffen muss das Schiffsbild aus dem Spiel als Vorlage dabei sein, sonst sieht das Schiff anders aus als auf der Karte.

### OFFEN: Mamba (Bild in der Werft)

- **Dateiname:** `mamba.png`
- **Vorlage:** src/assets/sprites/split-jaeger-s-ki.webp (Farben und Einzelheiten) und bild-auftraege/stilvorlagen/mamba-3d.png (Blickwinkel, Schräglage und Form)

```text
Kleiner Jäger der Split, genau das Schiff aus den beiden Vorlagen: gleiche Form, gleiche Farben, gleiche Bauteile, Blickwinkel und Schräglage wie in mamba-3d.png, nur viel feiner und echter gemalt. Er kippt über eine Tragfläche zum Angriff ab, Leuchtspuren jagen nach vorn. Dahinter ein Trümmerfeld im Gegenlicht. Filmische Weltraumszene, realistisch gemalt, kräftiges Licht, viel Tiefe, das Schiff ist groß im Bild und vollständig zu sehen, kein Text, Querformat 16:9 (mindestens 1672 × 941).
```

### OFFEN: Asp (Bild in der Werft)

- **Dateiname:** `asp.png`
- **Vorlage:** `src/assets/sprites/split-asp-ki.webp`

```text
Kleiner Jäger der Split, genau das Schiff aus der Vorlage: gleiche Form, gleiche Farben, gleiche Bauteile, nur jetzt schräg von vorn gesehen. Er fliegt nachts Streife an einem beleuchteten Wohnring vorbei, in den Fenstern brennt Licht. Filmische Weltraumszene, realistisch gemalt, kräftiges Licht, viel Tiefe, das Schiff ist groß im Bild und vollständig zu sehen, kein Text, Querformat 16:9 (mindestens 1672 × 941).
```

### OFFEN: Balaur (Bild in der Werft)

- **Dateiname:** `balaur.png`
- **Vorlage:** `src/assets/sprites/split-balaur-ki.webp`

```text
Schwerer Jäger der Split, genau das Schiff aus der Vorlage: gleiche Form, gleiche Farben, gleiche Bauteile, nur jetzt schräg von vorn gesehen. Er bricht mit glühenden Kanonen durch eine Explosionswolke. Filmische Weltraumszene, realistisch gemalt, kräftiges Licht, viel Tiefe, das Schiff ist groß im Bild und vollständig zu sehen, kein Text, Querformat 16:9 (mindestens 1672 × 941).
```

### OFFEN: Chimera (Bild in der Werft)

- **Dateiname:** `chimera.png`
- **Vorlage:** `src/assets/sprites/split-chimera-ki.webp`

```text
Schwerer Jäger der Split, genau das Schiff aus der Vorlage: gleiche Form, gleiche Farben, gleiche Bauteile, nur jetzt schräg von vorn gesehen. Er hält Wache neben einem Frachterkonvoi, dahinter ein Ringplanet. Filmische Weltraumszene, realistisch gemalt, kräftiges Licht, viel Tiefe, das Schiff ist groß im Bild und vollständig zu sehen, kein Text, Querformat 16:9 (mindestens 1672 × 941).
```

### OFFEN: Dragon (Bild in der Werft)

- **Dateiname:** `dragon.png`
- **Vorlage:** `src/assets/sprites/split-dragon-ki.webp`

```text
Korvette der Split, genau das Schiff aus der Vorlage: gleiche Form, gleiche Farben, gleiche Bauteile, nur jetzt schräg von vorn gesehen. Sie feuert eine breite Salve auf dunkle Angreifer mit roten Lichtern, im Vordergrund treiben Trümmer. Filmische Weltraumszene, realistisch gemalt, kräftiges Licht, viel Tiefe, das Schiff ist groß im Bild und vollständig zu sehen, kein Text, Querformat 16:9 (mindestens 1672 × 941).
```

### OFFEN: Cobra (Bild in der Werft)

- **Dateiname:** `cobra.png`
- **Vorlage:** `src/assets/sprites/split-cobra-ki.webp`

```text
Fregatte der Split, genau das Schiff aus der Vorlage: gleiche Form, gleiche Farben, gleiche Bauteile, nur jetzt schräg von vorn gesehen. Sie liegt quer vor einem Asteroidengürtel, ihre Geschütztürme schwenken nach oben. Filmische Weltraumszene, realistisch gemalt, kräftiges Licht, viel Tiefe, das Schiff ist groß im Bild und vollständig zu sehen, kein Text, Querformat 16:9 (mindestens 1672 × 941).
```

### OFFEN: Rattlesnake (Bild in der Werft)

- **Dateiname:** `rattlesnake.png`
- **Vorlage:** `src/assets/sprites/split-klapperschlange-ki.webp`

```text
Zerstörer der Split, 600 Meter lang, genau das Schiff aus der Vorlage: gleiche Form, gleiche Farben, gleiche Bauteile, nur jetzt schräg von vorn gesehen. Er schiebt sich an winzigen Begleitjägern vorbei, die zeigen, wie groß er ist. Am Bug laden die schweren Geschütze orange auf. Filmische Weltraumszene, realistisch gemalt, kräftiges Licht, viel Tiefe, das Schiff ist groß im Bild und vollständig zu sehen, kein Text, Querformat 16:9 (mindestens 1672 × 941).
```

### OFFEN: Raptor (Bild in der Werft)

- **Dateiname:** `raptor.png`
- **Vorlage:** `src/assets/sprites/split-raptor-ki.webp`

```text
Träger der Split, zwei Kilometer lang, genau das Schiff aus der Vorlage: gleiche Form, gleiche Farben, gleiche Bauteile, nur jetzt schräg von vorn gesehen. Aus seinen Hangars starten Dutzende kleine Jäger, dahinter ein riesiger dunkler Planet mit hellem Rand. Filmische Weltraumszene, realistisch gemalt, kräftiges Licht, viel Tiefe, das Schiff ist groß im Bild und vollständig zu sehen, kein Text, Querformat 16:9 (mindestens 1672 × 941).
```

### OFFEN: Waran (Bild in der Werft)

- **Dateiname:** `sturmfregatte.png`
- **Vorlage:** `src/assets/sprites/split-sturmfregatte-ki.webp`

```text
Sturmfregatte der Split, genau das Schiff aus der Vorlage: gleiche Form, gleiche Farben, gleiche Bauteile, nur jetzt schräg von vorn gesehen. Sie rammt sich mit voller Kraft durch ein Trümmerfeld auf ein größeres Schiff zu, der Bug glüht. Filmische Weltraumszene, realistisch gemalt, kräftiges Licht, viel Tiefe, das Schiff ist groß im Bild und vollständig zu sehen, kein Text, Querformat 16:9 (mindestens 1672 × 941).
```

### OFFEN: Manticore (Bild in der Werft)

- **Dateiname:** `manticore.png`
- **Vorlage:** src/assets/sprites/split-buffalo-ki.webp (nur für Farben und Bauart, die Manticore hat noch kein eigenes Bild)

```text
Bergungsschlepper der Split: kurzer, bulliger Rumpf mit großen Triebwerken, vorn zwei kräftige Greifarme, am Heck Seilwinden. Dunkelrote, verschrammte Panzerplatten und dunkles Metall wie bei dem Schiff in der Vorlage. Er zieht das ausgebrannte Wrack eines Frachters hinter sich her, Arbeitslampen beleuchten den aufgerissenen Rumpf. Filmische Weltraumszene, realistisch gemalt, kräftiges Licht, viel Tiefe, das Schiff ist groß im Bild und vollständig zu sehen, kein Text, Querformat 16:9 (mindestens 1672 × 941).
```

### OFFEN: Menübild der Hegemonie

- **Dateiname:** `hegemonie-menue.png`
- **Vorlage:** `src/assets/story/hegemonie-tor.webp`

```text
Eine Flotte der Hegemonie kommt in geordneten Reihen aus einem riesigen, kalt leuchtenden Sprungtor: anthrazitfarbene und stahlgraue Schiffe mit wenigen dunkelroten Streifen und kleinen bernsteinfarbenen Lichtern, vorn ein schwerer Zerstörer. Darunter ein dunkler Industrieplanet mit glühenden Rissen. Kühl, streng, bedrohlich. Filmische Weltraumszene, realistisch gemalt, das linke untere Drittel bleibt dunkel und ruhig, dort steht später Schrift, im Bild selbst kein Text, Querformat 3:2 (1536 × 1024).
```

### OFFEN: Entern im „Schweren Gefecht“

- **Dateiname:** `entern.png`
- **Vorlage:** bild-auftraege/figuren/orrek-zhin/vorlage.… (sobald vorhanden), sonst bild-auftraege/figuren/sae-zhin/vorlage.jpg

```text
Ein Enterkommando aus fünf Split-Kriegern stürmt durch einen aufgeschweißten Rand in ein feindliches Schiff. Haarlose Schädel mit Knochenkämmen, ockergelbe Haut, dunkelrote Westen über zerkratzten grauen Panzern, Gewehre im Anschlag. Vorn hält eine Kriegerin einen schweren Schild, Funken und Rauch, rote Alarmlampen im Gang der Hegemonie, an der Wand anthrazitfarbene Platten mit dunkelroten Streifen. Niemand ist verletzt zu sehen, kein Blut. Filmische Szene, realistisch gemalt, starkes Gegenlicht aus der Öffnung, kein Text, Querformat 3:2 (1536 × 1024).
```

## Stufe 7: Nebenrollen

Sie erscheinen seltener. Diese Bilder haben Zeit.

### OFFEN: Ollis, Frachter „Rückenwind“

- **Dateiname:** `ollis.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt eines Menschen auf einer Raumstation, gleiche Malweise wie in der Vorlage. Frachterfahrer, um die fünfzig, rundlich, sonnenverbrannte Nase, hellblonder Schnauzbart, bittender und fröhlicher Blick. Ausgebeulte orangefarbene Weste, Mütze mit abgeknicktem Schirm. Hintergrund unscharf: unordentliches Frachtercockpit mit baumelnden Wimpeln. Warmes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Hebamme Ruka

- **Dateiname:** `hebamme-ruka.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Hebamme, um die fünfundfünfzig, energisches, freundliches Gesicht, hochgekrempelte Ärmel. Ein helles Tuch um den Schädel, eine große Ledertasche unter dem Arm, warmes braunes Kleid mit Schürze. Hintergrund unscharf: Andockschleuse. Warmes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Notar Feld

- **Dateiname:** `notar-feld.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt eines Menschen auf einer Raumstation, gleiche Malweise wie in der Vorlage. Notar, Ende sechzig, dünn, lange Nase, akkurat gescheiteltes weißes Haar, nervöser Blick auf eine Taschenuhr. Altmodischer dunkelblauer Anzug, eine versiegelte Aktenmappe an die Brust gedrückt. Hintergrund unscharf: Wartehalle einer Raumstation. Kühles Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Sängerin Mirelle

- **Dateiname:** `saengerin-mirelle.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt eines Menschen auf einer Raumstation, gleiche Malweise wie in der Vorlage. Sängerin, Mitte vierzig, dunkle Haut, hochgestecktes schwarzes Haar mit silberner Spange, große Geste, amüsierter Blick. Langer violetter Mantel mit hohem Kragen und Stickerei. Hintergrund unscharf: Gang hinter einer Bühne mit rotem Vorhang. Warmes Bühnenlicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Lio, leitet ein neu gegründetes Werk

- **Dateiname:** `lio.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Junger Werksleiter, Mitte zwanzig, aufgeregt, breites Lächeln, kurze Knochenkämme. Grüne Arbeitsjacke, in der Hand ein Schlüsselbund mit viel zu vielen Schlüsseln. Hintergrund unscharf: neue Fabrikhalle, in der noch Kisten herumstehen. Grünliches Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Marta Quen, leitet ein neu gegründetes Werk

- **Dateiname:** `marta-quen.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt eines Menschen auf einer Raumstation, gleiche Malweise wie in der Vorlage. Werksleiterin, um die fünfzig, kräftig, graue Locken, praktischer Blick. Beige Arbeitsjacke, ein Bleistift steckt im Haar. Hintergrund unscharf: neue Fabrikhalle, in der noch Kisten herumstehen. Warmes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Sefa, leitet ein neu gegründetes Werk

- **Dateiname:** `sefa.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Schichtleiterin, Ende zwanzig, lebhafte Augen, schmale Knochenkämme mit türkisen Farbpunkten. Türkisfarbener Arbeitsanzug, sie steht auf einer Leiter. Hintergrund unscharf: neue Fabrikhalle, in der noch Kisten herumstehen. Türkises Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Runo, leitet ein neu gegründetes Werk

- **Dateiname:** `runo.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Werksleiter, Mitte vierzig, stämmig, plattgedrückte Nase, geduldiger Blick. Braune Weste, die Arme voller Pläne. Hintergrund unscharf: neue Fabrikhalle, in der noch Kisten herumstehen. Oranges Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Ketta, leitet ein neu gegründetes Werk

- **Dateiname:** `ketta.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Schichtleiterin, um die sechzig, dünn, listiges Lächeln, ein Ohrring aus einer alten Schraubenmutter. Violettgraue Jacke. Hintergrund unscharf: neue Fabrikhalle, in der noch Kisten herumstehen. Violettes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Alder, leitet ein neu gegründetes Werk

- **Dateiname:** `alder.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt eines Menschen auf einer Raumstation, gleiche Malweise wie in der Vorlage. Werksleiter, um die siebzig, langes graues Haar im Nacken gebunden, ruhige blaue Augen, tiefe Falten. Grauer Arbeitskittel, eine Kaffeetasse in der Hand. Hintergrund unscharf: neue Fabrikhalle, in der noch Kisten herumstehen. Kühles Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Jun, leitet ein neu gegründetes Werk

- **Dateiname:** `jun.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt eines Menschen auf einer Raumstation, gleiche Malweise wie in der Vorlage. Schichtleitung, Anfang dreißig, rundes Gesicht, kurzes schwarzes Haar, verschmitzter Blick, Farbspritzer auf der Wange. Gelbe Latzhose über weißem Hemd. Hintergrund unscharf: neue Fabrikhalle, in der noch Kisten herumstehen. Gelbes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Brea, leitet ein neu gegründetes Werk

- **Dateiname:** `brea.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Werksleiterin, um die vierzig, breites Lachen, große Zahnlücke, kräftige Knochenkämme. Rote Arbeitsjacke, ein Brecheisen über der Schulter, mit dem sie gerade Kisten öffnet. Hintergrund unscharf: neue Fabrikhalle, in der noch Kisten herumstehen. Rötliches Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Bansa Tkr, rückt im „Schweren Gefecht“ nach (Geschütze)

- **Dateiname:** `bansa-tkr.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Geschützmeisterin, um die vierzig, muskulös, zwei rote Striche auf der Stirn, selbstbewusstes Grinsen. Abgetragene dunkelrote Weste über grauem Metallpanzer. Hintergrund unscharf: enger Geschützraum. Warmes bernsteinfarbenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Murro Zhin, rückt im „Schweren Gefecht“ nach (Geschütze)

- **Dateiname:** `murro-zhin.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Geschützmeister, um die fünfzig, schwerer Kiefer, ein Auge ist weißlich trüb, brummiger Blick. Abgetragene dunkelrote Weste über grauem Metallpanzer. Hintergrund unscharf: enger Geschützraum. Warmes bernsteinfarbenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Ketta Rhak, rückt im „Schweren Gefecht“ nach (Geschütze)

- **Dateiname:** `ketta-rhak.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Geschützmeisterin, Ende zwanzig, schmal, sehr gespannter Blick, eine Kerbe in jedem Ohr. Abgetragene dunkelrote Weste über grauem Metallpanzer. Hintergrund unscharf: enger Geschützraum. Warmes bernsteinfarbenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Dalvo Zhin, rückt im „Schweren Gefecht“ nach (Geschütze)

- **Dateiname:** `dalvo-zhin.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Geschützmeister, Anfang zwanzig, zu großer Helm im Nacken, nervös und tapfer. Abgetragene dunkelrote Weste über grauem Metallpanzer. Hintergrund unscharf: enger Geschützraum. Warmes bernsteinfarbenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Dorro Rhy, rückt im „Schweren Gefecht“ nach (Maschine)

- **Dateiname:** `dorro-rhy.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Maschinist, Ende fünfzig, rundlich, goldener Ohrring, zufriedenes Gesicht, ein Schraubenschlüssel über der Schulter. Fleckiger dunkelroter Arbeitskittel mit Werkzeugriemen. Hintergrund unscharf: Maschinenraum mit Rohren und Dampf. Orangerotes Glühen von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Senna Tkr, rückt im „Schweren Gefecht“ nach (Maschine)

- **Dateiname:** `senna-tkr.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Maschinistin, Anfang dreißig, verbundene linke Hand, trotziger Blick, eine gelötete Halskette. Fleckiger dunkelroter Arbeitskittel mit Werkzeugriemen. Hintergrund unscharf: Maschinenraum mit Rohren und Dampf. Orangerotes Glühen von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Hurl Zhin, rückt im „Schweren Gefecht“ nach (Maschine)

- **Dateiname:** `hurl-zhin.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Maschinist, um die vierzig, riesig, angesengte Ohrspitzen, sanfter Blick. Fleckiger dunkelroter Arbeitskittel mit Werkzeugriemen. Hintergrund unscharf: Maschinenraum mit Rohren und Dampf. Orangerotes Glühen von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Mavi Rhak, rückt im „Schweren Gefecht“ nach (Maschine)

- **Dateiname:** `mavi-rhak.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Maschinistin, um die sechzig, winzig und zäh, Atemschutz unter dem Kinn, strenger Blick. Fleckiger dunkelroter Arbeitskittel mit Werkzeugriemen. Hintergrund unscharf: Maschinenraum mit Rohren und Dampf. Orangerotes Glühen von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Liska Zhin, rückt im „Schweren Gefecht“ nach (Steuer)

- **Dateiname:** `liska-zhin.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Steuerfrau, um die dreißig, scharf geschnittenes Gesicht, ein blauer Strich vom Auge zum Ohr, kühler Blick. Gurtzeug über dunkelgrauer Fliegerjacke mit rotem Kragen. Hintergrund unscharf: dunkle Brücke mit Sternen im Fenster. Kühles blaues Instrumentenlicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Arrek Rhy, rückt im „Schweren Gefecht“ nach (Steuer)

- **Dateiname:** `arrek-rhy.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Steuermann, um die fünfzig, gepflegt, silberne Kappe auf einer Ohrspitze, gelassener Blick. Gurtzeug über dunkelgrauer Fliegerjacke mit rotem Kragen. Hintergrund unscharf: dunkle Brücke mit Sternen im Fenster. Kühles blaues Instrumentenlicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Toma Rhak, rückt im „Schweren Gefecht“ nach (Steuer)

- **Dateiname:** `toma-rhak.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Steuermann, Mitte dreißig, breite Nase, eine Glücksmünze an der Schnur, schiefes Lächeln. Gurtzeug über dunkelgrauer Fliegerjacke mit rotem Kragen. Hintergrund unscharf: dunkle Brücke mit Sternen im Fenster. Kühles blaues Instrumentenlicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Benno Tkr, rückt im „Schweren Gefecht“ nach (Steuer)

- **Dateiname:** `benno-tkr.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Steuermann, Ende fünfzig, tiefe Augenringe, abgewetzte Knochenkämme, müder, treuer Blick. Gurtzeug über dunkelgrauer Fliegerjacke mit rotem Kragen. Hintergrund unscharf: dunkle Brücke mit Sternen im Fenster. Kühles blaues Instrumentenlicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Perrin Zhin, rückt im „Schweren Gefecht“ nach (Funk)

- **Dateiname:** `perrin-zhin.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Funker, Mitte zwanzig, schlaksig, zwei Kopfhörer übereinander, konzentriert verzogener Mund. Graue Jacke mit roten Nähten. Hintergrund unscharf: Funkraum mit Wellenanzeigen. Türkisfarbenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Sulka Tkr, rückt im „Schweren Gefecht“ nach (Funk)

- **Dateiname:** `sulka-tkr.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Funkerin, um die fünfzig, kräftige Stimme, roter Schal, eine Augenbraue hochgezogen. Graue Jacke mit roten Nähten. Hintergrund unscharf: Funkraum mit Wellenanzeigen. Türkisfarbenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Olva Rhy, rückt im „Schweren Gefecht“ nach (Funk)

- **Dateiname:** `olva-rhy.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Funkerin, Ende dreißig, goldgelbes Halstuch, feines Lächeln, ein Notizzettel klemmt am Kopfhörer. Graue Jacke mit roten Nähten. Hintergrund unscharf: Funkraum mit Wellenanzeigen. Türkisfarbenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Fenn Zhin, rückt im „Schweren Gefecht“ nach (Funk)

- **Dateiname:** `fenn-zhin.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Funker, um die sechzig, beinahe taub auf einem Ohr, ein altes Hörrohr aus Messing um den Hals, gutmütiger Blick. Graue Jacke mit roten Nähten. Hintergrund unscharf: Funkraum mit Wellenanzeigen. Türkisfarbenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

---

# Fertig

- Vesh, Frachterkapitänin (`vesh`)
- Nim, das Kind aus dem Wohnring (`nim`)
- Dren, Wache Eins (`dren`)
- Tevka Rhy, Funkerin (`tevka-rhy`)
- Dravo Rhy, alter Tortechniker (`dravo-rhy`)
- Ollo, Kranführer (`ollo`)
- Sae Zhin, zufrieden (`sae-zufrieden`)
- Sae Zhin, besorgt (`sae-besorgt`)
- Sae Zhin, wütend (`sae-wuetend`)
- Tar Zhin, Handelsposten Zhin (`tar-zhin`)
- Orek, Wachführer am Grenzposten Zhin (`orek`)
- Bram, Hüttenmeister in Zhin (`bram`)
- Mira Tal, Schichtleiterin im Siliziumwerk (`mira-tal`)
- Der alte Joss, Sonnenwerk Zhin (`der-alte-joss`)
- Rha Tkr, führt Posten und Werft in Tkr (`rha-tkr`)
- Hanno Tkr, Schmied (`hanno-tkr`)
- Leutnant Vossa, Wachstation in Tkr (`leutnant-vossa`)
- Dal Rhan, Handelsposten der Kaskade (`dal-rhan`)
- Meister Tuk, Kaskaden-Werft (Saes Lehrmeister) (`meister-tuk`)
- Ilen Rhan, Elektronikwerk der Kaskade (`ilen-rhan`)
- Kro Tharka, Handelsposten in der Schlucht (`kro-tharka`)
- Hauptmann Sorra, Schluchtbastion (`hauptmann-sorra`)
- Tesk, Werkmeister im Verbundwerk (`tesk`)
- Zyr Rhy, Handelsposten der Familie Rhy (`zyr-rhy`)
- Meister Gra Rhy, Patriarchenwerft (`meister-gra-rhy`)
- Oda Rhy, Raffinerie (`oda-rhy`)
- Pell, Technikerin im Sonnenwerk Rhy (`pell`)
- Nessa Rhy, Agrarring (`nessa-rhy`)
- Vex Dravh, Handelsposten in Heart of Acrimony (`vex-dravh`)
- Ama Dravh, Sprecherin der Bewohner (`ama-dravh`)
- Doktor Ven, Chemiewerk (`doktor-ven`)
- Borro, Zuchtstation (`borro`)
- Thar Zyarth, Handelshaus des Throns (`thar-zyarth`)
- Meisterin Zor, Thronwerft (`meisterin-zor`)
- Zeugmeister Drok, Arsenal (`zeugmeister-drok`)
- Schwester Ilu, Thron-Sonnenwerk (`schwester-ilu`)
- Karn, Rüstungswerk (`karn`)
- Orrek Zhin, Geschütze (`orrek-zhin`)
- Vaska Zhin, Maschine (`vaska-zhin`)
- Jorun Tkr, Steuer (`jorun-tkr`)
- Nilai Rhy, Funk (`nilai-rhy`)
- Jonas Vierling, Kommandant der Korvette „Richtmaß“ (`kommandant-richtmass`)
- Irma Tals, Kommandantin der Fregatte „Senkblei“ (`kommandant-senkblei`)
- Kapitän des Zerstörers „Urmeter“ (`kapitaen-urmeter`)
- Flugleitung des Trägers „Reißbrett“ (`flugleitung-reissbrett`)
- Bo Kantor, Piratenkapitän der „Letzten Rate“ (`bo-kantor`)
- Blinder Passagier hinter den Kühlrohren (`blinder-passagier`)
- Funk an Bord, „Stille Fahrt“ (`stille-funk`)
- Steuer an Bord, „Stille Fahrt“ (`stille-steuer`)
- Geschütze an Bord, „Stille Fahrt“ (`stille-geschuetz`)
- Maschinenraum an Bord, „Stille Fahrt“ (`stille-maschine`)
- Überlebender vom Frachter „Dreikant“ (`frachter`)
- Ruth Halbeck, Korvette „Winkelmaß“ (`kommandant-halbeck`)
- Ada Morgenroth, Korvette „Schublehre“ (`kommandant-morgenroth`)
- Till Ahrens, Korvette „Zollstock“ (`kommandant-ahrens`)
- Nele Ostrow, Korvette „Lotrecht“ (`kommandant-ostrow`)
- Arne Falk, Korvette „Reißnadel“ (`kommandant-falk`)
- Lotte Brehm, Korvette „Streichmaß“ (`kommandant-brehm`)
- Emil Kordes, Fregatte „Setzwaage“ (`kommandant-kordes`)
- Bo Lind, Fregatte „Waagschale“ (`kommandant-lind`)
- Wera Sand, Fregatte „Tara“ (`kommandant-sand`)
- Jost Thom, Fregatte „Messlade“ (`kommandant-thom`)
- Grete Roth, Fregatte „Messkette“ (`kommandant-roth`)
- Otto Brandis, Zerstörer „Stahlband“ (`kommandant-brandis`)
- Tuatara (Bild in der Werft) (`tuatara`)
- Tuatara (Mineral) (Bild in der Werft) (`tuatara_min`)
- Jaguar (Bild in der Werft) (`jaguar`)
