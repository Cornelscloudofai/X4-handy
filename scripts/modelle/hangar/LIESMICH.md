# 3D-Halle der Split

Die Halle wird in Blender gebaut (Python, kein Handgriff in der Oberfläche) und mit fertig gerechnetem Licht ins Spiel gegeben.
Im Spiel liegt sie unter `src/hangar3d/` (Szene, Oberflächen, Nachbearbeitung) und `src/ui/hangar3d.ts` (Verbindung zum Hangar-Fenster).

## Ein Ort für alle Schiffsgrößen

Ein Jäger ist 25 m lang, ein Raptor 3.191 m. Eine gemeinsame Halle mit einem gemeinsamen Platz geht deshalb nicht: Neben dem Raptor wäre der
Jäger ein Punkt. Statt vier beziehungsloser Hallen gibt es **einen Ort in vier Stufen**, und man sieht immer die nächste Stufe:

| Größe | Platz | Was man im Hintergrund sieht |
|---|---|---|
| S | Jägerbucht (78 × 110 m), Schiff auf der Drehscheibe | durch das Tor das große Dock |
| M | Plattform an einem Gitterarm vor der Wand des Docks | die Wand mit den leuchtenden Toren der Jägerbuchten |
| L | Krallenarme im Dock | Plattformen und Jägerbuchten, winzig |
| XL | Mitte des Docks, von Krallen gehalten | alles andere, dazu die Ausfahrt ins All |

Gebaut und im Spiel ist die Jägerbucht. Das Dock gibt es als Modell (`dock.py`), zurzeit für den Ausblick aus dem Tor.
Erkennungszeichen auf jeder Stufe: dieselbe Krallenform, warme Lichtkerben, kaltes Licht am Tor.

## Ablauf

Python mit `bpy` 5.3, `numpy`, `Pillow`, `OpenEXR` und `oidn` (Entrauschen; braucht beim Aufruf `LD_LIBRARY_PATH` auf seinen eigenen Ordner –
**nicht** bei den Blender-Aufrufen setzen, sonst startet `bpy` nicht). Oberflächen: Poly Haven, CC0
(`dark_rock_02`, `metal_plate_02`, `rusty_metal_04`, `metal_plate`, je 2k).

```sh
python kacheln.py <poly-haven-ordner> <kacheln>                       # nahtlose Oberflächen (10 s)
python probe.py <kacheln> <schiff.glb> bild.png spiel 480 12          # Ansicht prüfen: spiel vorn hinten seite halle zurueck hoch nah
python backen.py <kacheln> <schiff.glb> <aus> form                    # Formen → halle.bin (20 s)
python backen.py <kacheln> <schiff.glb> <aus> licht gross 4096 24     # Licht einrechnen: gross, klein 3072 20, teller 2048 40
python karten.py licht <aus> src/assets/hangar3d gross                # entrauschen und als WebP ablegen
python dock.py <kacheln> blick.exr blick 5120 16                      # Ausblick (gut 15 Minuten), dann: karten.py blick blick.exr <ziel>
python schiff.py <name> <länge> <höhe> src/assets/hangar3d            # neues Schiff für die Drehscheibe
```

- **Nach jedem neuen `form` alle drei Lichtkarten neu rechnen** und `halle.bin` mitkopieren, sonst sitzt das Licht an der falschen Stelle.
- Ein weiteres S-Schiff braucht `schiff.py`, eine Lichtkarte `teller` (enthält seinen Schatten) und einen Eintrag in `HALLE_3D` (`src/ui/hangar3d.ts`).
- Maße in Metern, z nach oben, Tor bei y = +56, Schmiede bei y = −56, Drehscheibe im Ursprung.
- Flächen mit der Innenseite nach außen werden beim Einrechnen schwarz. `formen.py` prüft geschlossene Körper selbst; einzelne Flächen von Hand prüfen.

## Ansehen ohne das Spiel

`npx vite --port 5199`, dann `/scripts/modelle/hangar/probe.html?mitte=0.34` (weitere Werte: `seite`, `hoehe`, `naehe`, `dreh`, `blick=frei`, `teil=0.3,0.4`).
Prüfung im Spiel: `node scripts/hangar3d-shot.mjs <ordner>` (nach `npx vite build`).

Bilder zum Nachsehen liegen in `grafik-vorrat/modelle/hangar/`: das Dock mit allen vier Größen (mit und ohne Beschriftung) und die Jägerbucht, wie sie im Spiel aussieht.
