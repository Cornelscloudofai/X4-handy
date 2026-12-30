# OFFENE BILDER – diese Bilder müssen noch erstellt werden

**Stand: 118 offen, 0 fertig.** Alles unter „Offene Bildaufträge“ hat noch kein Bild.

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
| 1 | Hauptfiguren | 9 | 0 |
| 2 | Leute auf den Stationen | 35 | 0 |
| 3 | Besatzung und Gegner in „Schweres Gefecht“ und „Stille Fahrt“ | 15 | 0 |
| 4 | Kommandanten der Hegemonie („Stille Fahrt“) | 12 | 0 |
| 5 | Waffen | 4 | 0 |
| 6 | Szenenbilder | 15 | 0 |
| 7 | Nebenrollen | 28 | 0 |

---

# Offene Bildaufträge

## Stufe 1: Hauptfiguren

Sie reden am häufigsten mit dir. Hier lohnt sich jedes Bild sofort.

### OFFEN: Vesh, Frachterkapitänin

- **Dateiname:** `vesh.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)
- **Profil:** [bild-auftraege/figuren/vesh/profil.md](bild-auftraege/figuren/vesh/profil.md)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Frachterkapitänin, Ende fünfzig, kräftig, mit breitem, freundlichem außerirdischem Gesicht und tiefen Lachfalten um die Augen. Flache Split-Nase, fremdartige dunkle Augen, markante knöcherne Wangen und Kiefer. Ockergelbe Haut mit dunkleren Sprenkeln auf den Wangen, runde, flache Knochenkämme; am rechten Ohr soll ein kleines Stück der Spitze fehlen, im vorhandenen Bild ist das nicht eindeutig erkennbar. Dicke sandfarbene Strickjacke mit zwei Flicken in Dunkelrot über einem alten Fliegerhemd, ein kariertes Küchentuch über der linken Schulter. Sie lächelt freundlich und ein wenig besorgt. Hintergrund unscharf: kleine Bordküche eines Frachters mit Dampf über einem Topf. Warmes gelbes Lampenlicht von der Seite. Brustbild bis zur Hüfte, Gesicht in der oberen Bildmitte, Blick zum Betrachter, Hochformat 2:3 (1024 × 1536), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Nim, das Kind aus dem Wohnring

- **Dateiname:** `nim.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)
- **Profil:** [bild-auftraege/figuren/nim/profil.md](bild-auftraege/figuren/nim/profil.md)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Kind, etwa neun Jahre alt, mit rundem außerirdischem Gesicht, großen neugierigen dunklen Split-Augen, flacher fremdartiger Nase und knöchernen Wangen. Helle, sandgelbe Haut, die Knochenkämme sind erst als kleine Buckel zu sehen, die spitzen Ohren wirken noch zu groß für den Kopf. Viel zu große dunkelrote Wohnring-Arbeitsjacke mit hohem Schutzkragen, leichten kantigen dunklen Brust- und Schultersegmenten, Gebrauchsspuren und umgekrempelten Ärmeln über einem grauen Pullover. Am Gürtel ein kleines Notfallgerät, an einer Schnur um den Hals eine kleine, verbeulte Taschenlampe. Nim schaut gespannt, als käme gleich etwas Tolles. Hintergrund unscharf: Fensternische im Wohnring einer Raumstation, draußen Sterne. Warmes Zimmerlicht und kühles Sternenlicht von der Seite. Brustbild bis zur Hüfte, Gesicht in der oberen Bildmitte, Blick zum Betrachter, Hochformat 2:3 (1024 × 1536), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Dren, Wache Eins

- **Dateiname:** `dren.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)
- **Profil:** [bild-auftraege/figuren/dren/profil.md](bild-auftraege/figuren/dren/profil.md)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Jagdpilot, Mitte vierzig, breit gebaut, mit markantem außerirdischem Split-Gesicht, flacher breiter Split-Nase, fremdartigen dunklen Augen und knöchernen Wangen. Halb geschlossene, wachsame Augen, leicht abgesenkte Stirn und ein dezentes, verschlagenes schiefes Grinsen verleihen ihm eine etwas gefährliche und einschüchternde Ausstrahlung, ohne übertrieben böse zu wirken. Ockergelbe ledrige Haut, kurze, breite Knochenkämme, kräftige spitze Ohren. Alte braune Fliegerkappe seines Vaters mit hochgeschobener Schutzbrille, rostrote gefütterte Fliegerjacke mit kantigen Metallplatten und grauer Wollschal. Er schaut wachsam und leicht einschüchternd, mit einem dezenten verschlagenen schiefen Grinsen. Hintergrund unscharf: enges Cockpit eines Jägers. Bernsteinfarbenes Instrumentenlicht von der Seite. Brustbild bis zur Hüfte, Gesicht in der oberen Bildmitte, Blick zum Betrachter, Hochformat 2:3 (1024 × 1536), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Tevka Rhy, Funkerin

- **Dateiname:** `tevka-rhy.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)
- **Profil:** [bild-auftraege/figuren/tevka-rhy/profil.md](bild-auftraege/figuren/tevka-rhy/profil.md)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Funkerin, Mitte zwanzig, zierlich, mit schmalem, markantem außerirdischem Gesicht, flacher Split-Nase, hohen knöchernen Wangen und wachen dunklen Augen. Warme rötlich-kupferbraune Haut mit helleren Sprenkeln über der Nase, lange ausgeprägte, nach hinten geschwungene Knochenkämme und lange spitze Ohren. Hinter dem linken Ohr steckt ein Bleistift. Großer Kopfhörer mit geflicktem Kabel um den Hals; goldgelbe Arbeitsjacke der Familie Rhy mit abgenutzten dunklen Schulterplatten und Tintenflecken an den Ärmeln. Unter dem Arm ein dickes, vollgeschriebenes Notizbuch. Sie hat gerade etwas gehört und will es unbedingt erzählen. Hintergrund unscharf: enge Funkstelle voller alter Geräte und Wellenanzeigen. Grünliches Licht der Anzeigen und eine warme Schreibtischlampe von der Seite. Brustbild bis zur Hüfte, Gesicht in der oberen Bildmitte, Blick zum Betrachter, Hochformat 2:3 (1024 × 1536), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Dravo Rhy, alter Tortechniker

- **Dateiname:** `dravo-rhy.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)
- **Profil:** [bild-auftraege/figuren/dravo-rhy/profil.md](bild-auftraege/figuren/dravo-rhy/profil.md)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Alter Tortechniker, Anfang siebzig, leicht gebeugt, mit breitem, faltigem und verschmitztem außerirdischem Split-Gesicht, flacher Nase, markanten knöchernen Wangen und dunklen Augen. Er lächelt mit einer Zahnlücke vorn. Dunkle, ledrige ockerbraune Haut, abgeschliffene Knochenkämme, lange spitze Ohren, im rechten ein breiter Messingring. Verblichene graubraune Technikerjacke mit abgenutzten dunklen Schulterplatten und einem alten goldenen Ringabzeichen auf der Brust, angesengter linker Ärmel, in der Hand ein Teebecher aus Blech. Er schaut, als wollte er gleich eine lange Geschichte erzählen. Hintergrund unscharf: Werkstatt mit Teilen eines großen Sprungtors. Goldenes Lampenlicht von der Seite. Brustbild bis zur Hüfte, Gesicht in der oberen Bildmitte, Blick zum Betrachter, Hochformat 2:3 (1024 × 1536), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Ollo, Kranführer

- **Dateiname:** `ollo.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)
- **Profil:** [bild-auftraege/figuren/ollo/profil.md](bild-auftraege/figuren/ollo/profil.md)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Kranführer, um die vierzig, sehr groß, schwer und breitschultrig, mit länglichem außerirdischem Split-Gesicht, flacher Nase, knöchernen Wangen und verlegenem Blick. Dunkle rötlichbraune Haut, hohe Knochenkämme, aus dem mittleren ist eine Ecke herausgebrochen. Orangefarbene, verkratzte Schutzweste mit dunklen kantigen Schulterplatten und breitem Sicherungsgeschirr über einem grauen Arbeitshemd, dicke Lederhandschuhe stecken im Gurt, ein gelber Gehörschutz hängt um den Hals. Er lächelt verlegen. Hintergrund unscharf: Krankabine hoch über einer Werfthalle. Orangefarbenes Licht aus der Halle von der Seite. Brustbild bis zur Hüfte, Gesicht in der oberen Bildmitte, Blick zum Betrachter, Hochformat 2:3 (1024 × 1536), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Sae Zhin, zufrieden

- **Dateiname:** `sae-zufrieden.png`
- **Vorlage:** `bild-auftraege/figuren/sae-zhin/vorlage.jpg` (dieselbe Figur, das Gesicht muss gleich bleiben)
- **Profil:** [bild-auftraege/figuren/sae-zhin/profil.md](bild-auftraege/figuren/sae-zhin/profil.md)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Werftmeisterin, um die dreißig, schlank, mit schmalem, kantigem Gesicht und wachem Blick. Ockergelbe Haut, mehrere scharf gezeichnete Knochenkämme, spitze Ohren mit einem kleinen Ring. Am Ohr ein Sprechgeschirr mit Mikrofon vor dem Mund. Dunkelrote, abgewetzte Arbeitsjacke mit hochgekrempelten Ärmeln und Stehkragen, auf der Schulter eine verkratzte Metallplatte, graubraune Gurte über der Brust, Arbeitshandschuhe. Sie grinst breit und ist stolz auf ihre Arbeit, die Hände hat sie in die Hüften gestemmt. Hintergrund unscharf: Werfthalle mit Gerüsten und Kränen. Warmes bernsteinfarbenes Licht von der Seite. Brustbild bis zur Hüfte, Gesicht in der oberen Bildmitte, Blick zum Betrachter, Hochformat 2:3 (1024 × 1536), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Sae Zhin, besorgt

- **Dateiname:** `sae-besorgt.png`
- **Vorlage:** `bild-auftraege/figuren/sae-zhin/vorlage.jpg` (dieselbe Figur, das Gesicht muss gleich bleiben)
- **Profil:** [bild-auftraege/figuren/sae-zhin/profil.md](bild-auftraege/figuren/sae-zhin/profil.md)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Werftmeisterin, um die dreißig, schlank, mit schmalem, kantigem Gesicht und wachem Blick. Ockergelbe Haut, mehrere scharf gezeichnete Knochenkämme, spitze Ohren mit einem kleinen Ring. Am Ohr ein Sprechgeschirr mit Mikrofon vor dem Mund. Dunkelrote, abgewetzte Arbeitsjacke mit hochgekrempelten Ärmeln und Stehkragen, auf der Schulter eine verkratzte Metallplatte, graubraune Gurte über der Brust, Arbeitshandschuhe. Sie runzelt die Stirn und schaut besorgt, eine Hand liegt am Mikrofon ihres Sprechgeschirrs. Hintergrund unscharf: Werfthalle mit Gerüsten und Kränen. Warmes bernsteinfarbenes Licht von der Seite. Brustbild bis zur Hüfte, Gesicht in der oberen Bildmitte, Blick zum Betrachter, Hochformat 2:3 (1024 × 1536), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Sae Zhin, wütend

- **Dateiname:** `sae-wuetend.png`
- **Vorlage:** `bild-auftraege/figuren/sae-zhin/vorlage.jpg` (dieselbe Figur, das Gesicht muss gleich bleiben)
- **Profil:** [bild-auftraege/figuren/sae-zhin/profil.md](bild-auftraege/figuren/sae-zhin/profil.md)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Werftmeisterin, um die dreißig, schlank, mit schmalem, kantigem Gesicht und wachem Blick. Ockergelbe Haut, mehrere scharf gezeichnete Knochenkämme, spitze Ohren mit einem kleinen Ring. Am Ohr ein Sprechgeschirr mit Mikrofon vor dem Mund. Dunkelrote, abgewetzte Arbeitsjacke mit hochgekrempelten Ärmeln und Stehkragen, auf der Schulter eine verkratzte Metallplatte, graubraune Gurte über der Brust, Arbeitshandschuhe. Sie schimpft mit offenem Mund, ein Finger zeigt nach vorn, der Blick ist zornig. Hintergrund unscharf: Werfthalle mit Gerüsten und Kränen. Warmes bernsteinfarbenes Licht von der Seite. Brustbild bis zur Hüfte, Gesicht in der oberen Bildmitte, Blick zum Betrachter, Hochformat 2:3 (1024 × 1536), hohe Detailtiefe, kein Text, kein Rahmen.
```

## Stufe 2: Leute auf den Stationen

Sie begrüßen dich beim ersten Andocken und melden sich später wieder. Am besten mit Familie Zhin anfangen, dort startet jedes Spiel.

### OFFEN: Tar Zhin, Handelsposten Zhin

- **Dateiname:** `tar-zhin.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Händler, um die fünfzig, mit genauem, ruhigem Blick und schmalem Mund. Tiefe senkrechte Falte zwischen den Augen, gleichmäßige Knochenkämme. Sandfarbene Weste mit vielen kleinen Taschen über dunkelrotem Hemd, um den Hals eine Kette mit einem Satz kleiner Messinggewichte. Hintergrund unscharf: Lagerhalle mit großer Waage und gestapelten Kisten. Warmes Lampenlicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Orek, Wachführer am Grenzposten Zhin

- **Dateiname:** `orek.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Wachführer, Mitte vierzig, übermüdet, aber freundlich. Eine alte Narbe läuft quer über den Nasenrücken, ein Knochenkamm ist abgesplittert. Zerbeulter grauer Brustpanzer mit rostroten Streifen, Ärmelschoner aus Leder, in der Hand ein dampfender Blechbecher. Hintergrund unscharf: Wachraum mit Bildschirmen und leeren Waffengestellen. Kühles blaues Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Bram, Hüttenmeister in Zhin

- **Dateiname:** `bram.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt eines Menschen auf einer Raumstation, gleiche Malweise wie in der Vorlage. Hüttenmeister, um die fünfzig, stämmig, mit rotem, schwitzendem Gesicht, kurzem grauem Bart und kahlem Oberkopf. Eine Augenbraue ist angesengt. Schwere Lederschürze über dunkelrotem Arbeitshemd, dicke Schutzhandschuhe, dunkle Schutzbrille auf der Stirn. Hintergrund unscharf: Schmelzhalle mit fließendem Metall. Orangerotes Glühen von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Mira Tal, Schichtleiterin im Siliziumwerk

- **Dateiname:** `mira-tal.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt eines Menschen auf einer Raumstation, gleiche Malweise wie in der Vorlage. Schichtleiterin, Ende dreißig, schmales, ernstes Gesicht, glattes schwarzes Haar unter einer durchsichtigen Haube. Hellgrauer, makelloser Schutzanzug mit rotem Kragen, unter dem Arm ein Klemmbrett, an einem Gurt hängt ein Paar viel zu kleiner Überschuhe. Hintergrund unscharf: saubere, helle Fertigungshalle mit runden Siliziumscheiben. Kühles weißes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Der alte Joss, Sonnenwerk Zhin

- **Dateiname:** `der-alte-joss.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt eines Menschen auf einer Raumstation, gleiche Malweise wie in der Vorlage. Alter Mann, fast achtzig, mit wettergegerbtem, freundlichem Gesicht, zerzaustem weißem Haar und weißen Bartstoppeln. Ausgeblichener grober Pullover, ein Putzlappen über der Schulter. Auf seinem Arm schläft eine graue Katze. Hintergrund unscharf: kleine Kammer mit Stuhl und Teekanne, dahinter große Sonnenspiegel. Goldenes Sonnenlicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Rha Tkr, führt Posten und Werft in Tkr

- **Dateiname:** `rha-tkr.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Chefin, Mitte fünfzig, kräftiges Kinn, spöttisch hochgezogener Mundwinkel. Hohe, scharfe Knochenkämme mit einem rot gemalten Streifen, zwei schwere Eisenringe im linken Ohr. Dunkle Lederjacke mit kupferfarbenen Schulterplatten, ein Hammer steckt im Gürtel. Hintergrund unscharf: Werfthalle mit Funkenregen. Rotes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Hanno Tkr, Schmied

- **Dateiname:** `hanno-tkr.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Schmied, um die sechzig, riesige Schultern, breites, gutmütiges Gesicht, der Kopf leicht vorgebeugt, als höre er schlecht. In den spitzen Ohren stecken gelbe Ohrstöpsel. Rußige Lederschürze, bloße kräftige Unterarme mit alten Brandflecken. Hintergrund unscharf: Schmiede mit großer Presse. Orangefarbenes Glühen der Presse von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Leutnant Vossa, Wachstation in Tkr

- **Dateiname:** `leutnant-vossa.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Offizierin, Anfang dreißig, übernächtigt, dunkle Schatten unter den Augen, trockener Blick. Ein Knochenkamm ist mit einem Pflaster beklebt. Dunkelroter Uniformkragen über grauem Panzer, schief zugeknöpft, in der Hand eine Liste. Hintergrund unscharf: Wachstation mit flackernden Bildschirmen. Kühles blaues Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Dal Rhan, Handelsposten der Kaskade

- **Dateiname:** `dal-rhan.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Händler, Anfang vierzig, sehr schlank, eingefallene Wangen, fröhlicher, wacher Blick. Lange, dünne Ohren, ein violetter Faden ist um eine Ohrspitze gewickelt. Dunkelviolette Weste mit feinen Leiterbahnen als Stickerei, ein kleiner Handelsdaten-Chip in der Hand. Hintergrund unscharf: Handelshalle mit Kisten voller Elektronik. Violettes und warmes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Meister Tuk, Kaskaden-Werft (Saes Lehrmeister)

- **Dateiname:** `meister-tuk.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Alter Werftmeister, Ende siebzig, tiefe Falten, buschige graue Augenbrauen, brummiger Blick mit einem Funken Wärme. Abgewetzte Knochenkämme, ein Ohr ist geknickt. Grobe braune Arbeitsjacke voller Metallspäne, eine Lupe hängt am Band. Hintergrund unscharf: kleine Werft mit einem halbfertigen Schiff. Warmes Werkstattlicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Ilen Rhan, Elektronikwerk der Kaskade

- **Dateiname:** `ilen-rhan.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Fertigungsleiterin, Ende dreißig, angespannt, die Stirn in Falten, schneller Blick. Feine Knochenkämme, über einem Auge eine Vergrößerungslinse am Bügel. Türkisgrauer Arbeitsmantel, an jedem Finger der dünnen Handschuhe ein Metallkontakt. Hintergrund unscharf: Halle mit Montagearmen und leuchtenden Chips. Türkises Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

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

### OFFEN: Kro Tharka, Handelsposten in der Schlucht

- **Dateiname:** `kro-tharka.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Grenzhändler, um die sechzig, grobes, vernarbtes Gesicht mit herzlichem Lächeln, ein abgebrochener Eckzahn. Breite Knochenkämme mit Kerben. Schwere rostrote Lederjacke mit Fellfutter, in der Hand ein Glas mit klarem Schnaps. Hintergrund unscharf: niedrige Schankstube, die Teller im Regal sind festgeschraubt. Rötliches Kaminlicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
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

### OFFEN: Hauptmann Sorra, Schluchtbastion

- **Dateiname:** `hauptmann-sorra.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Offizierin, Mitte vierzig, aufrecht, sehr ernst, mitfühlender Blick. Drei gerade Narben am linken Kiefer, kurze strenge Knochenkämme. Schwerer dunkelgrauer Brustpanzer mit roten Kanten, ein schwarzes Trauerband am Oberarm. Hintergrund unscharf: Befehlsstand mit Blick auf ein Minenfeld. Blaues Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Tesk, Werkmeister im Verbundwerk

- **Dateiname:** `tesk.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Werkmeister, Ende dreißig, drahtig, weit offene Augen, breites, etwas verrücktes Lächeln. Ein Ohr ist mit Tuch umwickelt. Mehrfach geflickter Schutzmantel mit Brandlöchern, dicke Schutzbrille auf dem Schädel. Hintergrund unscharf: Pressenhalle, in der gerade Funken fliegen. Grelles violettes und oranges Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Zyr Rhy, Handelsposten der Familie Rhy

- **Dateiname:** `zyr-rhy.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Vornehmer Händler, um die fünfundfünfzig, glattes, gepflegtes Gesicht, höfliches kleines Lächeln, aufrechte Haltung. Polierte Knochenkämme, kleine Goldkappen auf beiden Ohrspitzen. Hochgeschlossener goldgelber Mantel mit feiner Webkante, die Hände gefaltet. Hintergrund unscharf: alte Handelsstube mit Holztäfelung und einem leeren Lehnstuhl. Goldenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Meister Gra Rhy, Patriarchenwerft

- **Dateiname:** `meister-gra-rhy.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Werftmeister, um die fünfzig, eitel und stolz, prüfender Blick, goldene Lackstreifen auf den Wangen. Sauber gefeilte Knochenkämme. Makelloser cremefarbener Kittel mit goldenem Saum, ein breiter Lackpinsel steckt in der Brusttasche. Hintergrund unscharf: glänzende Werfthalle mit frisch lackiertem roten Rumpf. Helles warmes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Oda Rhy, Raffinerie

- **Dateiname:** `oda-rhy.png`
- **Vorlage:** `bild-auftraege/figuren/sae-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Raffineriechefin, Mitte vierzig, rundes Gesicht, herzliches, lautes Lachen. Rußstreifen quer über der Nase, um den Hals eine Atemmaske. Ockerfarbener Arbeitsanzug mit Ölflecken, ein buntes Tuch um den Schädel gebunden. Hintergrund unscharf: Raffinerie mit Rohren und Dampf. Oranges Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Pell, Technikerin im Sonnenwerk Rhy

- **Dateiname:** `pell.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt eines Menschen auf einer Raumstation, gleiche Malweise wie in der Vorlage. Junge Technikerin, Mitte zwanzig, viele Sommersprossen, wirres kupferrotes Haar zu einem Knoten gesteckt, freundlicher, leicht verlorener Blick. Zu weiter gelber Arbeitsanzug, auf dem Handrücken eine Strichliste mit Stift. Hintergrund unscharf: leeres Sonnenwerk mit langen Reihen von Energiezellen. Helles gelbes Sonnenlicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Tamo Rhy, Brennerei

- **Dateiname:** `tamo-rhy.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Brennmeister, Mitte vierzig, rund und vergnügt, rote Nase, breites einladendes Lächeln, kurzer gepflegter Spitzbart am Kinn. Um die Ohren gebundenes goldgelbes Tuch, Lederschürze über weißem Hemd mit hochgekrempelten Ärmeln, er hält einen kleinen Probierlöffel hin. Hintergrund unscharf: Brennkeller mit kupfernen Kesseln und Rohren, Fässer bis unter die Decke. Warmes kupferfarbenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Nessa Rhy, Agrarring

- **Dateiname:** `nessa-rhy.png`
- **Vorlage:** `bild-auftraege/figuren/sae-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Gärtnerin, Ende dreißig, sieht ihrer Schwester Oda ähnlich: rundes Gesicht, warmes Lächeln, aber ruhiger. Erdspuren quer über der Nase, ein kleiner Zweig Kräuter hinter dem Ohr. Grüne Schürze über goldgelbem Hemd. Hintergrund unscharf: Gewächsring mit Weizen und Kräuterbeeten, die sich nach oben krümmen. Weiches grünliches Tageslicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Vex Dravh, Handelsposten in Heart of Acrimony

- **Dateiname:** `vex-dravh.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Händler, Mitte vierzig, breites, sonnengebräuntes Gesicht, gemütliches Grinsen, eine Beule an der Stirn. Einfache Knochenkämme. Grüne grobe Weste über Leinenhemd, eine angebissene Frucht in der Hand. Hintergrund unscharf: Markthalle mit Obstkisten, im Gang dahinter ist das Licht aus. Warmes grünliches Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Ama Dravh, Sprecherin der Bewohner

- **Dateiname:** `ama-dravh.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Sprecherin, um die sechzig, mütterlich, müde und warm zugleich, feine Falten. Um die Ohrspitzen bunte Perlenschnüre, die Kinder gemacht haben. Langes gewebtes Schultertuch in Orange und Braun über schlichtem Kleid. Hintergrund unscharf: Wohnring mit Kinderzeichnungen an der Schleuse. Warmes oranges Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Doktor Ven, Chemiewerk

- **Dateiname:** `doktor-ven.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt eines Menschen auf einer Raumstation, gleiche Malweise wie in der Vorlage. Chemiker, Ende fünfzig, hager, glattes graues Haar, sehr aufrechte Haltung, strenge Augen hinter einer runden Schutzbrille. Zugeknöpfter weißer Laborkittel mit violettem Kragen, lange Gummihandschuhe an beiden Händen, die Fingerspitzen aneinandergelegt. Hintergrund unscharf: Labor mit violett leuchtenden Glasröhren. Kühles violettes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Tolla Dravh, Algenwerk

- **Dateiname:** `tolla-dravh.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Leiterin, Mitte dreißig, begeistertes Gesicht, große strahlende Augen, sie hält stolz ein Glas mit leuchtend grünem Plankton hoch. Kurze Knochenkämme mit grünen Algenspritzern. Wasserfeste gelbe Latzhose über dunkelgrünem Pullover, nasse Ärmel. Hintergrund unscharf: Halle mit hohen, von innen leuchtenden Algenbecken. Sattes grünes Leuchten von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Borro, Zuchtstation

- **Dateiname:** `borro.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Tierzüchter, um die fünfzig, rund und kräftig, rote Wangen, geduldiges Lächeln. Mehrere kleine Kratzer an der Stirn. Dicke braune Stallweste, eine Futterschaufel über der Schulter. Hinter ihm schaut ein kleines gepanzertes Tier mit Knopfaugen aus einem Lüftungsschacht. Hintergrund unscharf: Stallgang einer Raumstation. Grünliches warmes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Thar Zyarth, Handelshaus des Throns

- **Dateiname:** `thar-zyarth.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Hoher Beamter, um die sechzig, schmales, hochmütiges Gesicht, halb gesenkte Lider. Hohe, vergoldete Knochenkämme, schwere Goldringe in beiden Ohren. Prächtiger schwarzroter Mantel mit goldenen Hoheitszeichen und steifem Kragen. Hintergrund unscharf: prunkvolle dunkle Halle mit roten Bannern. Rotgoldenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Meisterin Zor, Thronwerft

- **Dateiname:** `meisterin-zor.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Schiffbauerin, um die fünfzig, groß und breit, offenes, begeistertes Lachen, laute Erscheinung. Ein Knochenkamm ist durch eine Metallplatte ersetzt. Schwarzroter Arbeitsmantel mit goldener Kante, hochgekrempelte Ärmel, in der Hand ein riesiger Schraubenschlüssel. Hintergrund unscharf: gewaltige Werft mit dem Gerüst eines Zerstörers. Rotes Schweißlicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Zeugmeister Drok, Arsenal

- **Dateiname:** `zeugmeister-drok.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Verwalter, um die sechzig, klein, sehr ordentlich, spitzer Mund, durchdringender Blick über den Rand einer schmalen Brille. Gleichmäßige kurze Knochenkämme. Schwarze Uniformjacke mit einer Reihe Stifte in der Brusttasche, in den Händen ein Stapel Formulare und ein Stempel. Hintergrund unscharf: Arsenal mit endlosen Regalen und nummerierten Fächern, die Nummern sind unscharf. Kühles Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Schwester Ilu, Thron-Sonnenwerk

- **Dateiname:** `schwester-ilu.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Hüterin der Spiegel, um die vierzig, stilles, sanftes Gesicht, auffallend helle, fast weiße Augenbrauen, von der Sonne gebleichte helle Haut. Schlichtes weißgoldenes Gewand mit Kapuze im Nacken, ein Finger liegt an den Lippen. Hintergrund unscharf: stille Halle mit riesigen Sonnenspiegeln. Sehr helles goldenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Ulvar, Schneckenmeister im Garten des Throns

- **Dateiname:** `ulvar.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Hofgärtner, um die siebzig, lang und dünn, würdevoll, halb geschlossene Augen, sanftes Gesicht. Lange, glatt polierte Knochenkämme. Dunkelgrüne Samtjacke mit goldenen Knöpfen und weißen Handschuhen, auf seinem Unterarm sitzt eine große Schnecke mit perlmuttfarbenem Haus. Hintergrund unscharf: stiller Palastgarten unter einer Glaskuppel, Beete mit Bohnenranken, Moos und flache Wasserbecken. Weiches goldgrünes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Karn, Rüstungswerk

- **Dateiname:** `karn.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Vorarbeiter an der Laderampe, Mitte dreißig, gehetzt, laute Stimme, der Mund steht halb offen. Ein Pfeifchen an der Schnur, zwei gekreuzte Klebestreifen auf dem linken Knochenkamm. Rote Warnweste über schwarzem Hemd, der Arm winkt jemanden weiter. Hintergrund unscharf: Laderampe voller Kisten und Kräne. Rötliches Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

## Stufe 3: Besatzung und Gegner in „Schweres Gefecht“ und „Stille Fahrt“

Diese Gesichter erscheinen im Vorspann, im Funk und auf der Jagd.

### OFFEN: Orrek Zhin, Geschütze

- **Dateiname:** `orrek-zhin.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)
- **Profil:** [bild-auftraege/figuren/orrek-zhin/profil.md](bild-auftraege/figuren/orrek-zhin/profil.md)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Älterer, breitschultriger Geschützmeister, um die sechzig. Brandnarbe über der linken Wange, das rechte Auge vom vielen Zielen leicht zusammengekniffen, kräftige Knochenkämme. Gehörschutz um den Hals, rußiger Handschuh am Kragen, abgetragene dunkelrote Weste über grauem Metallpanzer. Hintergrund unscharf: enger Geschützraum. Warmes bernsteinfarbenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Vaska Zhin, Maschine

- **Dateiname:** `vaska-zhin.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)
- **Profil:** [bild-auftraege/figuren/vaska-zhin/profil.md](bild-auftraege/figuren/vaska-zhin/profil.md)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Drahtige Maschinistin mittleren Alters mit müdem, trockenem Blick. Ölspuren auf Stirn und Hals, Schweißbrille auf den Schädel geschoben, kleine Metallringe an den spitzen Ohren. Fleckiger dunkelroter Arbeitskittel, ein Riemen mit Werkzeug über der Schulter. Hintergrund unscharf: Maschinenraum mit Rohren und Dampf. Orangerotes Glühen von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Jorun Tkr, Steuer

- **Dateiname:** `jorun-tkr.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)
- **Profil:** [bild-auftraege/figuren/jorun-tkr/profil.md](bild-auftraege/figuren/jorun-tkr/profil.md)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Junger, schlanker Steuermann, Anfang zwanzig, mit angespannter Ruhe im Gesicht. Hellere ockergelbe Haut, flache Knochenkämme, wache dunkle Augen, frische Schramme an der rechten Augenbraue. Kopfhörerbügel mit Mikrofon, Gurtzeug über dunkelgrauer Fliegerjacke mit rotem Kragen. Hintergrund unscharf: dunkle Brücke mit Sternen im Fenster. Kühles blaues Instrumentenlicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Nilai Rhy, Funk

- **Dateiname:** `nilai-rhy.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)
- **Profil:** [bild-auftraege/figuren/nilai-rhy/profil.md](bild-auftraege/figuren/nilai-rhy/profil.md)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Funkerin, um die fünfunddreißig, mit schmalem Schädel, feinen Knochenkämmen und langen spitzen Ohren. Sehr aufmerksame dunkle Augen, der Kopf leicht geneigt, als lausche sie. Großer alter Kopfhörer auf nur einem Ohr, feine Tätowierung aus Strichen an der linken Schläfe, dunkelgrünes Halstuch über grauer Jacke mit roten Nähten. Hintergrund unscharf: Funkraum mit Wellenanzeigen. Türkisfarbenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Jonas Vierling, Kommandant der Korvette „Richtmaß“

- **Dateiname:** `kommandant-richtmass.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)
- **Profil:** [bild-auftraege/figuren/jonas-vierling/profil.md](bild-auftraege/figuren/jonas-vierling/profil.md)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Kapitän, Ende fünfzig, hager, sehr ruhig. Graues kurzes Haar, glatt rasiert, helle prüfende Augen, schmale Lesebrille aus Metall. Abgetragener schwarzer Uniformmantel mit dunkelroten Streifen, Messingspangen auf den Schultern. Hintergrund unscharf: enge dunkle Korvettenbrücke mit roten Signallampen. Kaltes blaues Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Irma Tals, Kommandantin der Fregatte „Senkblei“

- **Dateiname:** `kommandant-senkblei.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)
- **Profil:** [bild-auftraege/figuren/irma-tals/profil.md](bild-auftraege/figuren/irma-tals/profil.md)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Fregattenkapitänin, um die sechzig, massig, mit breitem, unbewegtem Gesicht und tiefen Falten. Stahlgraues Haar streng zurückgebunden, alte Narbe am Kinn. Schwerer schwarzer Uniformmantel mit dunkelroten Aufschlägen, hoher Kragen, Messingspangen, der Stoff abgewetzt. Hintergrund unscharf: große dunkle Fregattenbrücke mit Reihen roter Lampen. Kaltes blaues Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Kapitän des Zerstörers „Urmeter“

- **Dateiname:** `kapitaen-urmeter.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Kapitän, Anfang siebzig, schmal, aufrecht, kurzes schneeweißes Haar, eingefallene Wangen, sehr helle Augen, ein Messschieber aus Messing an einer Kette am Kragen. Schwerer schwarzer Uniformmantel mit dunkelrotem Mittelstreifen, hoher Kragen, abgenutzte Messingspangen. Hintergrund unscharf: hohe dunkle Zerstörerbrücke über mehrere Ebenen. Kaltes blaues Licht aus großen Fenstern von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Flugleitung des Trägers „Reißbrett“

- **Dateiname:** `flugleitung-reissbrett.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Fluglotsin, Mitte vierzig, übernächtigt, dunkles Haar unter einem schweren Kopfhörer mit Bügelmikrofon, Fettstift hinter dem Ohr, konzentrierter Blick. Dunkelgraue Decksuniform mit dunkelroten Schulterstreifen, Ärmel hochgekrempelt, offene Leuchtweste. Hintergrund unscharf: enger Leitstand über einem Flugdeck, blaue Landelichter hinter Glas. Bernsteinfarbenes Licht der Anzeigen von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Bo Kantor, Piratenkapitän der „Letzten Rate“

- **Dateiname:** `bo-kantor.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt eines Menschen auf einer Raumstation, gleiche Malweise wie in der Vorlage. Piratenkapitän und Schuldeneintreiber, Mitte fünfzig, rundliches wettergegerbtes Gesicht, graumelierter Bart, ein Goldzahn im halben Lächeln, listige Augen, Bleistift hinter dem Ohr. Speckige Lederjacke mit Fellkragen, dicke Kette mit einem kleinen Rechenschieber als Anhänger. Hinter der Schulter unscharf ein struppiger Hund. Hintergrund unscharf: vollgestopfte Brücke mit Kisten und Quittungen. Warmes oranges Lampenlicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Blinder Passagier hinter den Kühlrohren

- **Dateiname:** `blinder-passagier.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt eines Menschen auf einer Raumstation, gleiche Malweise wie in der Vorlage. Abgemagerter Schweißer, um die dreißig, schmutziges Gesicht, kurzes dunkles Haar, hoffnungsvoller und schuldbewusster Blick. Schweißbrille um den Hals, beide Hände erhoben. Zerschlissener grauer Werftanzug, das Abzeichen ist abgerissen. Hintergrund unscharf: enger Gang hinter bereiften Kühlrohren. Lichtkegel einer Taschenlampe von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Funk an Bord, „Stille Fahrt“

- **Dateiname:** `stille-funk.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Funkerin, um die vierzig, geschlossene Augen, hört angestrengt zu, eine Hand am Kopfhörer. Dunkelblaue Bordjacke, ein silberner Streifen auf dem Schädel zwischen den Knochenkämmen. Hintergrund unscharf: abgedunkelter Horchraum. Schwaches hellblaues Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Steuer an Bord, „Stille Fahrt“

- **Dateiname:** `stille-steuer.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Steuermann, um die fünfzig, sehr ruhiges Gesicht, der Blick fest nach vorn. Eine lange Narbe läuft über den Schädel, kurze Ohren. Dunkelgrüne Bordjacke mit hohem Kragen, die Hände am Steuerhebel. Hintergrund unscharf: abgedunkelte Brücke. Schwaches türkises Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Geschütze an Bord, „Stille Fahrt“

- **Dateiname:** `stille-geschuetz.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Geschützoffizierin, Mitte dreißig, angespannter Kiefer, gespannter Blick. Ein roter Farbstrich unter jedem Auge, breite Knochenkämme. Dunkelgraue Bordjacke mit ockerfarbenen Schultern. Beide Hände an den Griffen eines fest eingebauten massiven Feuerleitpults mit Zielanzeige und gesicherten Auslösern; durch ein Sichtfenster ist das große Schiffsgeschütz erkennbar. Hintergrund unscharf: Feuerleitstand mit abgeschirmten Lampen. Bernsteinfarbenes Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Maschinenraum an Bord, „Stille Fahrt“

- **Dateiname:** `stille-maschine.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Maschinist, Ende fünfzig, schwerer Körper, verschwitztes Gesicht, ein Finger an den Lippen für „leise“. Dicke Lappen um beide Hände gewickelt. Ölige braune Latzhose über grauem Hemd mit hochgekrempelten Ärmeln. Hintergrund unscharf: Maschinenraum, in dem alles abgestellt ist. Schwaches rotes Notlicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Überlebender vom Frachter „Dreikant“

- **Dateiname:** `frachter.png`
- **Vorlage:** `bild-auftraege/figuren/kerra-zhin/vorlage.jpg` (nur für den Stil, es ist eine andere Person)

```text
Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren. Matrose, um die dreißig, erschöpft, Ruß im Gesicht, ein Verband um den Kopf. Eine silberne Rettungsdecke um die Schultern, ein Funkgerät in der Hand. Hintergrund unscharf: enges Rettungsboot mit beschlagenem Fenster. Fahles gelbes Notlicht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

## Stufe 4: Kommandanten der Hegemonie („Stille Fahrt“)

Zwölf Gegner mit Namen. Zwei weitere (Jonas Vierling und Irma Tals) stehen schon oben.

### OFFEN: Ruth Halbeck, Korvette „Winkelmaß“

- **Dateiname:** `kommandant-halbeck.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Kapitänin, Mitte vierzig, kantiges Gesicht, kurz geschnittenes blondes Haar, entschlossener Blick, sie lehnt sich nach vorn. Ein kleiner Messingwinkel am Kragen. Schwerer schwarzer, abgewetzter Uniformmantel mit dunkelroten Streifen und Messingspangen. Hintergrund unscharf: enge dunkle Korvettenbrücke. Kaltes blaues Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Ada Morgenroth, Korvette „Schublehre“

- **Dateiname:** `kommandant-morgenroth.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Kapitänin, Ende dreißig, schmales Gesicht, langes dunkelrotes Haar als fester Zopf, spöttisches halbes Lächeln, sie schaut über die Schulter. Schwarze Handschuhe. Schwerer schwarzer, abgewetzter Uniformmantel mit dunkelroten Streifen und Messingspangen. Hintergrund unscharf: dunkler Kartenraum mit Lichttisch. Kaltes blaues Licht und ein roter Lichtsaum von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Till Ahrens, Korvette „Zollstock“

- **Dateiname:** `kommandant-ahrens.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Kapitän, Anfang vierzig, breites Gesicht, gebrochene Nase, dunkelblonder Dreitagebart, draufgängerischer Blick. Der Uniformmantel ist am Kragen geflickt. Schwerer schwarzer, abgewetzter Uniformmantel mit dunkelroten Streifen und Messingspangen. Hintergrund unscharf: Brückengang mit Rohren und roten Lampen. Kaltes blaues Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Nele Ostrow, Korvette „Lotrecht“

- **Dateiname:** `kommandant-ostrow.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Kapitänin, Anfang dreißig, die jüngste von allen, glattes schwarzes kinnlanges Haar, blasses, kühles Gesicht. Eine Stoppuhr aus Messing in der Hand. Schwerer schwarzer, abgewetzter Uniformmantel mit dunkelroten Streifen und Messingspangen. Hintergrund unscharf: enge dunkle Korvettenbrücke. Kaltes blaues Licht und ein roter Lichtsaum von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Arne Falk, Korvette „Reißnadel“

- **Dateiname:** `kommandant-falk.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Kapitän, um die fünfzig, sehr hager, dunkle Haut, kurzes graues Haar, zusammengepresste Lippen, er sagt kein Wort. Der Kragen ist bis zum Kinn geschlossen. Schwerer schwarzer, abgewetzter Uniformmantel mit dunkelroten Streifen und Messingspangen. Hintergrund unscharf: dunkler Kartenraum mit Lichttisch. Kaltes blaues Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Lotte Brehm, Korvette „Streichmaß“

- **Dateiname:** `kommandant-brehm.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Kapitänin, Ende fünfzig, rundes Gesicht, silbernes lockiges Haar, wache Augen, sie wirkt fast gemütlich. Ein Fernglas an einem Lederriemen vor der Brust. Schwerer schwarzer, abgewetzter Uniformmantel mit dunkelroten Streifen und Messingspangen. Hintergrund unscharf: Brückengang mit Rohren und roten Lampen. Kaltes blaues Licht und ein roter Lichtsaum von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Emil Kordes, Fregatte „Setzwaage“

- **Dateiname:** `kommandant-kordes.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Fregattenkapitän, Mitte sechzig, schwerer weißer Schnurrbart, rote Wangen, misstrauisch zusammengekniffene Augen, verschränkte Arme. Schwerer schwarzer, abgewetzter Uniformmantel mit dunkelroten Streifen und Messingspangen. Hintergrund unscharf: enge dunkle Korvettenbrücke. Kaltes blaues Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Bo Lind, Fregatte „Waagschale“

- **Dateiname:** `kommandant-lind.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Fregattenkapitän, Mitte fünfzig, massiger Hals, sehr ruhiges, breites Gesicht, kurzer rotbrauner Vollbart. Die Hände liegen flach auf einem Pult. Schwerer schwarzer, abgewetzter Uniformmantel mit dunkelroten Streifen und Messingspangen. Hintergrund unscharf: dunkler Kartenraum mit Lichttisch. Kaltes blaues Licht und ein roter Lichtsaum von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Wera Sand, Fregatte „Tara“

- **Dateiname:** `kommandant-sand.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Fregattenkapitänin, Ende vierzig, dunkelbraune Haut, eng am Kopf geflochtenes Haar mit grauen Strähnen, geduldiger, suchender Blick. Ein Kopfhörer hängt um den Hals. Schwerer schwarzer, abgewetzter Uniformmantel mit dunkelroten Streifen und Messingspangen. Hintergrund unscharf: Brückengang mit Rohren und roten Lampen. Kaltes blaues Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Jost Thom, Fregatte „Messlade“

- **Dateiname:** `kommandant-thom.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Fregattenkapitän, Ende dreißig, schlank, glatt zurückgekämmtes dunkles Haar, unruhige Augen, eine Zigarette ohne Feuer hinter dem Ohr. Schwerer schwarzer, abgewetzter Uniformmantel mit dunkelroten Streifen und Messingspangen. Hintergrund unscharf: enge dunkle Korvettenbrücke. Kaltes blaues Licht und ein roter Lichtsaum von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Grete Roth, Fregatte „Messkette“

- **Dateiname:** `kommandant-roth.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Fregattenkapitänin, Mitte fünfzig, sehr groß, breite Schultern, kurz geschorenes graues Haar, eine Brandnarbe am Hals, harter Blick. Schwerer schwarzer, abgewetzter Uniformmantel mit dunkelroten Streifen und Messingspangen. Hintergrund unscharf: dunkler Kartenraum mit Lichttisch. Kaltes blaues Licht von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
```

### OFFEN: Otto Brandis, Zerstörer „Stahlband“

- **Dateiname:** `kommandant-brandis.png`
- **Vorlage:** `bild-auftraege/figuren/stimme-hg1/vorlage.png` (nur für den Stil, es ist eine andere Person)

```text
Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht. Kapitän zur See, Ende sechzig, mächtige Gestalt, tiefe Furchen im Gesicht, dichter grauer Backenbart, müde, verantwortungsvolle Augen. Drei breite Messingspangen auf jeder Schulter. Schwerer schwarzer, abgewetzter Uniformmantel mit dunkelroten Streifen und Messingspangen. Hintergrund unscharf: Brückengang mit Rohren und roten Lampen. Kaltes blaues Licht und ein roter Lichtsaum von der Seite. Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024), hohe Detailtiefe, kein Text, kein Rahmen.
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

### OFFEN: Tuatara (Bild in der Werft)

- **Dateiname:** `tuatara.png`
- **Vorlage:** `src/assets/sprites/split-tuatara-ki.webp`

```text
Kleiner Frachter der Split, genau das Schiff aus der Vorlage: gleiche Form, gleiche Farben, gleiche Bauteile, nur jetzt schräg von vorn gesehen. Er legt gerade von einer kleinen, geflickten Raumstation ab, an der frisch geschweißt wird. Dahinter ein türkisfarbener Planet. Filmische Weltraumszene, realistisch gemalt, kräftiges Licht, viel Tiefe, das Schiff ist groß im Bild und vollständig zu sehen, kein Text, Querformat 16:9 (mindestens 1672 × 941).
```

### OFFEN: Tuatara (Mineral) (Bild in der Werft)

- **Dateiname:** `tuatara_min.png`
- **Vorlage:** `src/assets/sprites/split-tuatara-min-ki.webp`

```text
Kleiner Bergbaufrachter der Split, genau das Schiff aus der Vorlage: gleiche Form, gleiche Farben, gleiche Bauteile, nur jetzt schräg von vorn gesehen. Er schneidet mit zwei orangen Strahlen Brocken aus einem Asteroiden, Staub und Splitter fliegen. Dahinter die tief stehende Sonne. Filmische Weltraumszene, realistisch gemalt, kräftiges Licht, viel Tiefe, das Schiff ist groß im Bild und vollständig zu sehen, kein Text, Querformat 16:9 (mindestens 1672 × 941).
```

### OFFEN: Jaguar (Bild in der Werft)

- **Dateiname:** `jaguar.png`
- **Vorlage:** `src/assets/sprites/split-jaguar-ki.webp`

```text
Kleiner, schneller Aufklärer der Split, genau das Schiff aus der Vorlage: gleiche Form, gleiche Farben, gleiche Bauteile, nur jetzt schräg von vorn gesehen. Er zieht dicht an einem zerstörten Sprungtor vorbei, sein Triebwerk hinterlässt eine dünne helle Spur. Dahinter ein rot-türkiser Nebel. Filmische Weltraumszene, realistisch gemalt, kräftiges Licht, viel Tiefe, das Schiff ist groß im Bild und vollständig zu sehen, kein Text, Querformat 16:9 (mindestens 1672 × 941).
```

### OFFEN: Mamba (Bild in der Werft)

- **Dateiname:** `mamba.png`
- **Vorlage:** `src/assets/sprites/split-jaeger-s-ki.webp`

```text
Kleiner Jäger der Split, genau das Schiff aus der Vorlage: gleiche Form, gleiche Farben, gleiche Bauteile, nur jetzt schräg von vorn gesehen. Er kippt über eine Tragfläche zum Angriff ab, Leuchtspuren jagen nach vorn. Dahinter ein Trümmerfeld im Gegenlicht. Filmische Weltraumszene, realistisch gemalt, kräftiges Licht, viel Tiefe, das Schiff ist groß im Bild und vollständig zu sehen, kein Text, Querformat 16:9 (mindestens 1672 × 941).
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

Noch keins aus dieser Liste.
