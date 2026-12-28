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

## Wenn der Platz knapp wird – in dieser Reihenfolge

1. **Dateizahl:** weitere Sprite-Gruppen in Pakete nehmen (`IMG_GROUP` im Packskript). Kostet nichts an Qualität.
2. **Bewegte Titelbilder** der drei Kampfarten durch ihre Standbilder ersetzen: rund 25 MiB. Das macht das Packskript von
   selbst, falls eine Fassung sonst nicht mehr passt (größtes zuerst).
3. **Zusatzspeicher des Artifacts** („assets“): Bilder und Videos lassen sich dort getrennt von der Version ablegen.
   Dafür muss das Artifact diese Fähigkeit anmelden; wie viel hineinpasst, zeigt der Dienst erst danach. Musik und Klänge
   nimmt er nicht an. Noch nicht benutzt.
4. **Kampf-Simulator als eigenes Artifact.** Letzter Ausweg: getrennte Spielstände, ein Link statt eines Knopfs.

Bilder verkleinern oder stärker packen gehört nicht auf diese Liste (Grundsatz in `CLAUDE.md`).

## Speicherdatei: Freigabe `downloads`

Normale Downloads sind im Artifact gesperrt. `src/ui/saveFile.ts` nutzt dort `claude.use('downloads')` und dessen `save({ filename, data })`; der Nutzer
bestätigt ein Fenster „Save file“. Dafür muss das Artifact `{"downloads": true}` angemeldet haben (`read_declaration`, dann `declare_capabilities`).
Die Anmeldung erzeugt eine neue Version, deren Kennung die nächste Veröffentlichung als `base_version` braucht. Sie bleibt danach bestehen.

Seit der Anmeldung (28.12.2026) läuft das Artifact mit Vertrag 0.2.114. Der Server hat dabei den früher unsichtbar gesetzten Grundstil sichtbar um `index.html`
gelegt (erstes `<style>` mit weißem Hintergrund). Das Spiel überschreibt ihn, Aussehen und Verhalten sind geprüft gleich.
