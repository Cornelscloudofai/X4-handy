# 3D-Modelle aus unseren Schiffsbildern

Aus dem Bild von oben (1024 px) wird ein echtes 3D-Modell: Umrisse der Panzerplatten am Bild ablesen, Höhen und Unterseite ergänzen, das Bild als Bemalung auflegen.
Die Modelle stehen als Programm hier (`mamba.py`), nicht als Handarbeit in einer Blender-Datei. Dadurch lässt sich jede Zahl ändern und das Schiff in Sekunden neu bauen.

## Einrichten

```text
python3 -m venv <ordner>/bl && <ordner>/bl/bin/pip install bpy numpy pillow scipy     (Blender als Python-Paket, rund 400 MB, nicht ins Repo)
<ordner>/bl/bin/python scripts/modelle/vorlage.py src/assets/sprites/split-jaeger-s-ki.webp <vorlage>     (Bemalung und Masken)
```

## Benutzen (python = das aus <ordner>/bl/bin)

| Zweck | Befehl |
|---|---|
| Vorschau, 5–10 s je Ansicht | `python scripts/modelle/probe.py mamba <vorlage> <aus> vorn,hinten 900 20` (Ansichten: oben, vorn, seite, hinten, unten, front, nah) |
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
- Alles wird gespiegelt, solange nicht `spiegeln=False` dabeisteht. Die Kanten werden gebrochen und bekommen eigenes, blankes Kantenmetall.

## Neues Schiff

1. Bild mit Raster überlegen und die Platten der linken Hälfte ablesen. 2. Rumpfquerschnitte und Flügelhöhe festlegen. 3. Platten eintragen, `probe.py` ansehen, nachstellen.
Kantige Schiffe (Split, Hegemonie) gehen gut. Gewachsene Formen (Kha'ak) brauchen einen anderen Weg.
