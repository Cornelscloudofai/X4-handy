# Hinweise für die Arbeit an diesem Projekt

- Sprache: Oberfläche, Kommentare, Commits und Antworten auf Deutsch.
- **Grafik immer in hoher Qualität.** Bilder (KI-Bilder, Renderings, Hintergründe) in voller Auflösung
  speichern und einbinden – nie zum Sparen verkleinern:
  - Schiffs- und Objektbilder: `node scripts/import-sprite.mjs <bild.png> <name>` (Standard 1024 px, WebP-Qualität 0,95);
    kleinere Vorlagen bleiben in Originalgröße.
  - 3D-Renderings: `scripts/render/*.js` rendern mit 2048 px und speichern 1024 px.
  - Hintergründe: Originalauflösung, JPEG-Qualität ≥ 0,92.
  - Das Spiel wird mit getrennten Dateien gebaut (`dist/assets/…`), Bilder werden erst bei Bedarf geladen –
    Dateigröße ist daher kein Grund, Bilder zu verkleinern.
- Gezeichnet wird in voller Bildschirmauflösung (bis 3 Bildpunkte je CSS-Pixel) mit hochwertiger Bildglättung.
- **Von einem leistungsstarken Gerät ausgehen.** Alles soll einwandfrei und flüssig laufen, aber wir begrenzen uns nicht
  selbst: Schönheit und Wirkung gehen vor Sparsamkeit. Optimieren ja (z. B. Nachladen, Zwischenspeichern), aber nie auf
  Kosten von Bildqualität, Auflösung, Effekten oder Detailreichtum – keine Obergrenzen „zur Sicherheit“ für schwache Geräte.
- **Netlify (x4-sektorbau.netlify.app) spart Credits:** Jeder erfolgreiche Bau kostet 15 von 300 Credits im Monat. Netlify
  baut nur, wenn die Commit-Meldung `[live]` enthält (`scripts/netlify-ignore.sh`). `[live]` nur setzen, wenn der Nutzer
  ausdrücklich veröffentlichen will – sonst nie. Das Claude-Artifact darf weiter bei jeder Änderung aktualisiert werden.
  Keine KI-Funktionen von Netlify nutzen oder auslösen.
- Gestuft testen (Ergebnis immer am Exit-Code prüfen, nicht nur die Ausgabe überfliegen):
  - Während der Arbeit: `npx tsc --noEmit -p .` und nur die betroffenen Testdateien (`npx vitest run tests/<datei>`).
  - Vor einem Commit genügen die betroffenen Testdateien. `npx vitest run` komplett nur bei Änderungen mit breiter
    Wirkung (Ausgleich und Werte, die viele Tests berühren, gemeinsame Kernteile wie Spielzustand, Speichern, Loadout,
    Gegnerverhalten) und vor einem großen `[live]`-Release (siehe unten).
  - **Browserprüfungen: nur die wirklich nötigen** (Wunsch des Nutzers, 29.12.2026, spart Zeit und Kontingent). Selbst überlegen, welche
    Bildschirme die Änderung trifft, und genau diese laufen lassen: `npm run e2e:changed -- --nur wirtschaft,flugplan` (meist eine bis drei,
    hochkant genügt; quer nur bei geänderter Anordnung). Ohne `--nur` zeigt der Befehl nur Vorschläge und
    startet nichts; diese Liste ist oft viel zu lang und wird nie einfach ganz ausgeführt. Der Nutzer hat das mehrfach angemahnt. Reine Kampfwerte und -logik ohne Oberfläche: kein e2e.
    Im Hintergrund laufen lassen und weiterarbeiten; schlägt er fehl, sofort beheben.
  - **Vor einem `[live]`-Release** nach Umfang der Änderungen seit dem letzten Release: Bei kleinen (Anzeige, Texte, einzelne Werte)
    genügen `npm run build` und die betroffenen Testdateien, dann gleich veröffentlichen (Wunsch des Nutzers, 23.12.2026). Bei
    großen (neue Spielteile, Speichern, Spielzustand, breite Wirkung) `npx vitest run` und dazu
    die Browserprüfungen der geänderten Teile (`--nur …`), nicht alle; `-- --all` nur, wenn der Nutzer es wünscht. Im Ergebnis sagen, was geprüft wurde.
  - Achtung: `npm run build` prüft auch die Tests auf Typfehler – schlägt er fehl, ist `dist/` veraltet.
- Kampf-Tests und -Messungen im Überlebensmodus (Einsatz `ueberleben`), nicht in den Frachter-Einsätzen.
- Waffen-Ausgleich messen mit `node scripts/balance.mjs` (feste Testlagen, 12 Zufallsstarts parallel auf allen Kernen,
  Mittel und Spanne, wenige Sekunden). Vorher/Nachher gepaart mit denselben Starts; Ergebnis immer mit Spanne berichten.
- Screenshots vom Kampf für den Nutzer immer mit der Zwei-Stick-Steuerung (die nutzt er meist): `node scripts/kampf-vorschau.mjs <bild.png> [--quer] [--ship …] [--weapon …]` (setzt sie selbst und hält beide Sticks gedrückt, damit sie zu sehen sind; vorher `npx vite build`).
- **Sparsam mit dem Kontingent:** Bilder nur ansehen, wenn der Nutzer etwas beurteilen soll oder ein Aussehen wirklich geprüft
  werden muss (dann eines, keine Variantenreihen); gezielt suchen und nur nötige Zeilen lesen; Artifact einmal am Ende einer
  Aufgabe aktualisieren; Antworten knapp (Ergebnis und Wichtiges), keine Zwischenmeldungen zu kleinen Schritten.
- **Offene Bilder stehen gesammelt in `OFFENE-BILDER.md`** (der Nutzer lässt ChatGPT darauf zugreifen). Jeder neue Bild-Prompt kommt in
  `bild-auftraege/liste.mjs`, wiederkehrende Figuren bekommen einen Ordner mit `profil.md` unter `bild-auftraege/figuren/`; danach
  `node scripts/bild-auftraege.mjs`. Fertige Bilder in `bild-auftraege/eingang/` legen und mit `--einbau` übernehmen.
- Bild-Prompts immer als Codeblock (```text … ```) ausgeben, damit sie per Kopieren-Knopf übernommen werden können – nicht als Zitat.
- **Mitdenken und vorausdenken:** eigene, passende Ideen einbringen und naheliegende Verbesserungen gleich mit umsetzen
  (z. B. Farben passend zur Fraktion, nebenbei entdeckte Bremsen beheben) – und im Ergebnis kurz sagen, was davon eigene
  Idee war.
- **Entwicklungsprotokoll `docs/protokoll.md` pflegen:** nach jeder abgeschlossenen Aufgabe einen kurzen Eintrag (was,
  warum, Weg samt verworfener Versuche, gelernt) oben anfügen; neue Grundsätze unter „Erkenntnisse“ ergänzen. Vor
  größeren Änderungen die Erkenntnisse lesen.
- **Grafiktechnik:** Bildschirmfüllende Flächen, Muster, Überblendungen und viele Leuchtteilchen gehören in WebGL
  (Safari rechnet Canvas 2D auf dem Prozessor); Anzeigen, Text, Knöpfe und einzelne Bilder bleiben in 2D. Neue Effekte
  früh auf dem Gerät des Nutzers messen (Messanzeige), nicht im Testbrowser vermuten.
- **Geschichten groß erzählen.** Bruchstücke (Funksprüche, Logbücher, Fundstücke) nur als Einstieg. Wenn eine Geschichte
  sich aufbaut, wird sie gezeigt: echte Bilder, Animationen (Ebenen-Szenen, Kamerafahrten im Spiel), Comic-Tafeln und
  Dialoge mit Figuren (Porträt, Stimme/Ton, Antwortwahl). Gilt für die Kampagne und künftig für alle Fraktionen.
- **Verständliches Deutsch – in Antworten und im Spiel** (ausdrückliche Rüge des Nutzers, 23.12.2026: „an vielen Stellen
  schwer verständlich, manchmal weiß ich gar nicht, was du meinst“). Vor dem Absenden jeden Satz prüfen: Versteht ihn jemand,
  der den Code und meine Gedanken nicht kennt?
  - Kurze, vollständige Sätze mit alltäglichen Wörtern. Sagen, wer was tut und was man davon auf dem Bildschirm sieht.
  - Keine Fachwörter ohne Erklärung („aufbringen“ → „so lange kämpfen, bis der Gegner aufgibt“), keine selbst erfundenen
    Begriffe, keine Verkürzungen und Bilder, die man erst enträtseln muss.
  - Mehrdeutiges ausschreiben („eine Seite schlagen“ → „gegen die Piraten gewinnen“). Schiff oder Gegner immer dazusagen:
    „das gegnerische Schiff Senkblei“, nicht nur „die Senkblei“.
  - Neue Ideen mit einem Beispiel erklären: Was mache ich als Spieler, was passiert dann, was bekomme ich?
- **Texte glaubwürdig, nicht generisch.** Story, Beschreibungen, Kapitel, Fundstücke: konkret und aus der Spielwelt heraus
  (Logbucheinträge, Funksprüche, Notizen, Namen, Zahlen, kleine Details). Keine Werbe- und KI-Floskeln wie „am Rand des
  Bekannten“, „voller Geheimnisse“, „ein Abenteuer erwartet dich“. Lieber nüchtern und genau als pathetisch.
- **Dialoge wie im Film, nicht wie von einer KI** (ausdrückliche Rüge des Nutzers, 28.12.2026: „wie abgehackte Phrasen. So redet
  keiner.“). Gilt für alles, was jemand sagt: Funk, Szenen, Einsatzbesprechungen, Gegner.
  - Die Leute reden **miteinander**: Sie antworten aufeinander, fragen nach, widersprechen, werden unterbrochen, schweifen ab.
  - Ganze, gesprochene Sätze mit den kleinen Wörtern, die man wirklich benutzt („ja“, „doch“, „mal“, „eigentlich“, „ehrlich gesagt“).
    Keine Reihen aus Satzfetzen („Drei Signale. Dicht beieinander. Zu groß.“), keine Kennzahlen als Aufzählung.
  - Nicht jede Zeile braucht eine Pointe. Kluge Schlusssätze und Sprüche streichen; lieber etwas Alltägliches sagen lassen (Tee, Frühstück, ein Ventil).
  - Jede Figur hat ihre eigene Art zu reden: Sae schnell, praktisch, schimpft liebevoll; Kerra ruhig, höflich, ganze Sätze; Dren gemütlich, erzählt gern;
    Vesh fürsorglich; Tevka aufgeregt und genau; Dravo plaudert; die „Stimme“ (HG-1) ausgesucht höflich, das macht ihn unheimlich.
  - Jede Zeile laut lesen. Würde das ein Mensch in dieser Lage so sagen? Knapp nur, wo es wirklich brennt („Zwei, weg da!“).
  - Logbücher, Listen und Anzeigen dürfen knapp bleiben.
