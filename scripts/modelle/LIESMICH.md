# 3D-Modelle aus unseren Schiffsbildern

Aus dem Bild von oben (1024 px) wird ein echtes 3D-Modell: Umrisse der Panzerplatten am Bild ablesen, Höhen und Unterseite ergänzen, das Bild als Bemalung auflegen.
Die Modelle stehen als Programm hier (`mamba.py`), nicht als Handarbeit in einer Blender-Datei. Dadurch lässt sich jede Zahl ändern und das Schiff in Sekunden neu bauen.

## Einrichten

```text
python3 -m venv <ordner>/bl && <ordner>/bl/bin/pip install bpy numpy pillow scipy     (Blender als Python-Paket, rund 400 MB, nicht ins Repo)
<ordner>/bl/bin/python scripts/modelle/mamba_bild.py grafik-vorrat/modelle/vorlagen/mamba-original.webp <gerade.png>     (Kanonen gerade stellen)
<ordner>/bl/bin/python scripts/modelle/vorlage.py <gerade.png> <vorlage>     (Bemalung und Masken)
```

## Benutzen (python = das aus <ordner>/bl/bin)

| Zweck | Befehl |
|---|---|
| Vorschau, 5–10 s je Ansicht | `python scripts/modelle/probe.py mamba <vorlage> <aus> vorn,hinten 900 20` (Ansichten: oben, vorn, seite, hinten, unten, front, nah, kanzel, kanone) |
| Leuchten dazu | `python scripts/modelle/nachglanz.py <bilder>` |
| Vorlage für ein gemaltes Bild | `python scripts/modelle/werft.py mamba <vorlage> <ziel.png>` |
| 3D-Datei (GLB) mit fertigen Bildern | `python scripts/modelle/backen.py mamba <vorlage> <ziel.glb>` (rund 4 min) |
| Kamerafahrt (rund 6 s je Bild) | `python scripts/modelle/film.py <mamba.glb> <himmel.exr> <aus>` (der Himmel wird beim ersten Mal berechnet), dann `nachglanz.py` und `ffmpeg` |
| Seite zum Drehen | `schau/`: `drei-quelle.js` mit Vite zu `drei.js` bündeln, `index.html`, `schau.js` und `mamba.glb` danebenlegen |

Fertige Datei: `grafik-vorrat/modelle/mamba.glb`.

## Bausteine (`bau.py`, alle Maße in Bildpunkten)

- `platte`: ebene Panzerplatte über einem Umriss, liegt auf der Höhe des Rumpfs (`oben`, `unten`) oder Flügels (`fo`, `fu`) auf
- `dach`: Klinge oder Kralle mit Grat · `schuppe` (in `mamba.py`): gewölbte Platte über der Mittellinie
- `kissen`: flacher dunkler Körper · `schlauch`: Körper aus Querschnitten · `drehteil`: runde Teile · `feder`: Schraubenfeder
- `leiste`: Strebe · `kugel` · `scheiben`: Kanzelglas (eigenes, durchsichtiges Objekt) · `aussparung`: Hohlraum aus einem Teil schneiden
- `leihe=(dx, dy)`: Bemalung von einer anderen Stelle des Bildes holen, wenn dort im Bild nichts Passendes ist
- Alles wird gespiegelt, solange nicht `spiegeln=False` dabeisteht. Die Kanten werden gebrochen und bekommen eigenes, blankes Kantenmetall.

## Regeln für die Form (Wünsche des Nutzers, 31.12.2026)

- **Waffen zeigen genau nach vorn**, auch wenn sie im Bild schräg stehen. Erst das Bild richten (Beispiel `mamba_bild.py`), dann das Modell bauen.
- **Nichts darf angeklebt aussehen.** Kanonen, Ausleger und Flossen brauchen eine Halterung, die in den Rumpf übergeht: Gehäuse (`kissen`), Schellen (`drehteil`), Platte mit Bolzen darüber.
- **Jedes bemannte Schiff hat ein Cockpit oder eine Brücke im richtigen Maßstab.** Länge aus `X4_LENGTH` (`src/minigames/loadout.ts`) durch die Bildpunkte teilen. Mamba: 32 m, 1 Punkt = 3,3 cm,
  die Haube ist 1,1 m breit und 3,8 m lang, der Pilot sitzt sichtbar darin. Bei großen Schiffen ist die Brücke entsprechend winzig; Fensterreihen zeigen dann die Größe.
- **Unterseite:** Bei Jägern darf sie der Oberseite gleichen. Ab M-Schiffen bekommt sie eigene Platten, Hangars, Andockklammern, Tanks und Leitungen und eine eigene Bemalung, nicht das Bild von oben.
- **Seitenansicht nicht gespiegelt:** Oben und unten dürfen verschieden hoch sein. Mal hängt unten der größere Aufbau (Frachtraum, Kiel, Geschütze), bei großen Zerstörern ragt oben die Brücke weit auf.
  In den Rumpfquerschnitten sind `zt` (oben) und `zb` (unten) dafür getrennt einstellbar.
- Nach dem Bauen genau von vorn ansehen (`probe.py … front`): Dort sieht man sofort, wenn links und rechts nicht gleich sind.

## Zurück ins 2D-Bild

`aufsicht.py` rendert das Modell deckungsgleich von oben. Damit kommen neue Teile (Cockpit, Halterungen) ins Schiffsbild: `mamba_bild.py <original> <ziel.png> <aufsicht.png>`,
danach `node scripts/import-sprite.mjs <ziel.png> split-jaeger-s-ki`. Das ursprüngliche Bild liegt in `grafik-vorrat/modelle/vorlagen/`.

## Neues Schiff

1. Bild mit Raster überlegen und die Platten der linken Hälfte ablesen. 2. Rumpfquerschnitte und Flügelhöhe festlegen. 3. Platten eintragen, `probe.py` ansehen, nachstellen.
Kantige Schiffe (Split, Hegemonie) gehen gut. Gewachsene Formen (Kha'ak) brauchen einen anderen Weg.
