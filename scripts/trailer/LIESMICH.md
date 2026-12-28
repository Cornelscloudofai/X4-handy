# Filme neu rechnen

Diese vier Trailer entstehen vollständig aus diesem Ordner (der Film vom Spielstart aus `trailer.mjs`). Die fertigen Fassungen fürs Spiel liegen in `public/filme/`,
die stummen Schleifen der Titelbilder in `src/assets/filme/`. Einzelbilder und Zwischenstände (je Film rund 1 GB) gehören
nicht ins Projekt; sie lassen sich mit den Schritten unten neu erzeugen.

| Film | Ordner (`TRAILER=…`) | Musik |
|---|---|---|
| Stille Fahrt | `stille` | „Iron Armada“ (Pfad steht in `stille/ton.js`) |
| Die Richtmaß (Schweres Gefecht, Auftakt zur Jagd) | `duell` | `duell/musik.py` |
| Fünf Gegner (Schweres Gefecht) | `fuenf` | `fuenf/musik.py` |
| Welle um Welle | `welle` | `welle/musik.py` |

## Was der Rechner braucht

- `npm ci`, Playwright mit Chromium, `ffmpeg`, Python mit numpy, scipy, Pillow.
- Schriften: in einem eigenen Ordner `npm i @fontsource/barlow @fontsource/chakra-petch`; übergeben wird dessen `node_modules`.
- Hochgerechnete Bilder: Python mit torch und spandrel, dazu die Modelle `RealESRGAN_x2plus.pth` und `RealESRGAN_x4plus.pth`
  (github.com/xinntao/Real-ESRGAN, Veröffentlichungen). Fehlt ein hochgerechnetes Bild, nimmt der Film das Bild aus dem Spiel.
- Musik neu rechnen: fluidsynth mit MuseScore General und Fluid R3 (beide MIT). Sonst reichen die fertigen `musik.ogg`.

## Ablauf (aus `scripts/trailer/stille`, `G`, `F`, `T` sind Arbeitsordner)

```sh
export TRAILER=welle
# 1. Bilder hochrechnen (einmal, für alle Filme)
MODELL=<modelle> python3 ../hilfe/hoch.py $G asteroid-stein-2 khaak-korvette-ki pirat-fregatte-ki split-turm-puls-mittel-ki \
  split-dragon-ki heg-zerstoerer-ki heg-fregatte-ki xenon-p-ki heg-korvette-ki
SRC=$PWD/../../../src/assets/story MODELL=<modelle> python3 ../hilfe/hoch.py $G kerra-ernst
# 2. Film- und Spielszenen drehen (Stunden; bricht es ab, macht derselbe Befehl weiter)
node lauf.mjs $G $F <schriften>/node_modules --neben 3
node ../hilfe/toene.mjs $F $TRAILER && node klang.mjs $G      # Klänge der Szenen
# 3. Schrift, Ton, Schnitt
node schrift.mjs $T <schriften>/node_modules
node ton.mjs ton.wav
node schnitt.mjs $F $T ton.wav film-1080p.mp4 23
# 4. Prüfen und ins Spiel übernehmen
python3 ../hilfe/spruenge.py film-1080p.mp4
sh ../ins-spiel.sh film-1080p.mp4 wellen                      # → public/filme/wellen-1.mp4
node ../schleife.mjs $F ../../../src/assets/filme/wellen.mp4 ../../../src/assets/filme/wellen.webp <szene:von-bis> …
```

Höchstens zwei bis drei Läufe gleichzeitig (vier Kerne). `hilfe/blatt.sh <aus.jpg> <spalten> <breite> bild …` macht einen Kontaktbogen.
