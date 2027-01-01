# Spielbare Fassung als Claude-Artifact: Grenzen und Vorsorge

Eine Artifact-Version darf höchstens **256 MiB** und **511 Dateien** haben (je Datei 32 MiB, je Übertragung 64 MiB und 256
Dateien). Netlify und die App kennen diese Grenzen nicht; dort liegt das Spiel vollständig und mit allen Trailern.

## Wie die Fassung entsteht

`npx vite build`, dann `node scripts/artifact-pack.mjs dist <ordner> --check`. Das Skript

- lässt weg, was eingebettet nie läuft (Trailer in voller Länge, Service Worker, App-Symbol);
- fasst Klänge und Kampfbilder (Hive, Kha'ak, Xenon, Piraten, Hegemonie, Asteroiden, Wracks) zu Paketen zusammen. Die
  Bilder bleiben Byte für Byte gleich, `--check` prüft das. Das Spiel schneidet sie beim Laden wieder heraus
  (`src/render/imgPack.ts`, `src/audio/engine.ts`);
- nennt am Ende die Reserve und warnt unter 8 MiB oder 25 Dateien.

`python3 scripts/artifact-vergleich.py <liste.json> <ordner>` zeigt, welche Dateien neu hochgeladen werden müssen.

## Zusatzspeicher („assets“): seit dem 29.12.2026 in Benutzung

Neben der Version hat das Artifact einen eigenen Speicher: **1.024 MiB und 5.000 Dateien**, je Datei 32 MiB. Er nimmt Bilder und Videos an, aber keine
Musik und keine Klänge. Dateien darin bleiben Byte für Byte gleich und laden im Spiel als `/_blob/<id>`.

- Ausgelagert sind die Ordner aus `AUSLAGERN` im Packskript (`filme`, `menu`, `schiffe`, `hangar`, `gefecht`, `wellen`, seit dem 01.01.2027 auch `crew` und `story`). Dadurch hat die Version statt
  5 MiB jetzt rund **61 MiB und 195 Dateien** frei – genug für alle offenen Bilder aus `OFFENE-BILDER.md`.
- `scripts/artifact-auslagerung.json` merkt sich je Datei Prüfsumme und Kennung. Das Packskript lässt diese Dateien weg und schreibt die Verweise um.
  Bleibt ein Verweis übrig, bricht es ab. Netlify und die App merken davon nichts, dort liegt alles wie bisher in `dist/`.
- **Neue oder geänderte Bilder in diesen Ordnern** bleiben zuerst einfach in der Version (das Packskript nennt ihre Zahl). Zum Auslagern:
  1. `node scripts/artifact-pack.mjs dist <ordner> --auslagern` schreibt die fehlenden Dateien nach `<ordner>-auslagern.json`.
  2. Die Dateien in einen eigenen Ordner **kopieren** (Dateien mit mehreren harten Verknüpfungen lehnt das Hochladen ab) und mit `upload_asset`
     hochladen, höchstens 25 Dateien und 64 MiB je Aufruf.
  3. Prüfsumme und Kennung aus der Antwort in `scripts/artifact-auslagerung.json` eintragen, neu packen.
- Alte Dateien im Zusatzspeicher erst löschen, wenn keine Version sie mehr braucht, die man noch öffnen will.
- Das Artifact muss `{"assets": {}, "downloads": {}}` angemeldet haben (`declare_capabilities` ersetzt immer die ganze Liste).

## Wenn der Platz knapp wird – in dieser Reihenfolge

1. **Weitere Ordner auslagern:** `AUSLAGERN` im Packskript ergänzen, hochladen, eintragen. Übrig sind `sektoren` und `szenen` (38 MB; `sceneBg.ts` liest
   deren Bildpunkte aus – vorher im Artifact prüfen, ob das mit ausgelagerten Bildern geht) und die Schiffsbilder aus `hangar3d` (45 MB, gehen an WebGL, ebenso prüfen). Kostet nichts an Qualität.
2. **Dateizahl:** weitere Sprite-Gruppen in Pakete nehmen (`IMG_GROUP` im Packskript).
3. **Kampf-Simulator als eigenes Artifact.** Letzter Ausweg: getrennte Spielstände, ein Link statt eines Knopfs.

Bilder verkleinern oder stärker packen gehört nicht auf diese Liste (Grundsatz in `CLAUDE.md`).

## Speicherdatei: Freigabe `downloads`

Normale Downloads sind im Artifact gesperrt. `src/ui/saveFile.ts` nutzt dort `claude.use('downloads')` und dessen `save({ filename, data })`; der Nutzer
bestätigt ein Fenster „Save file“. Dafür muss das Artifact `downloads` angemeldet haben (`read_declaration`, dann `declare_capabilities`).
Die Anmeldung erzeugt eine neue Version, deren Kennung die nächste Veröffentlichung als `base_version` braucht. Sie bleibt danach bestehen.

Seit der Anmeldung (28.12.2026) läuft das Artifact mit Vertrag 0.2.114. Der Server hat dabei den früher unsichtbar gesetzten Grundstil sichtbar um `index.html`
gelegt (erstes `<style>` mit weißem Hintergrund). Das Spiel überschreibt ihn, Aussehen und Verhalten sind geprüft gleich.
