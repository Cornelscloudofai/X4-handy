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

Alle vier Stufen sind gebaut und im Spiel. Jägerbucht und Plattform zeigen das Dock als gerechnetes Bild; für Waran, Klapperschlange und Raptor ist das Dock
selbst der Ort (`src/hangar3d/dock.ts`), als echte Form mit eingerechnetem Licht. Die Kamera fliegt aus der Bucht zur Plattform oder ins Dock und dort von Liegeplatz zu Liegeplatz.
Erkennungszeichen auf jeder Stufe: dieselbe Krallenform, warme Lichtkerben, kaltes Licht am Tor.

## Ablauf

Python mit `bpy` 5.3, `numpy`, `Pillow`, `OpenEXR` und `oidn` (Entrauschen; braucht beim Aufruf `LD_LIBRARY_PATH` auf seinen eigenen Ordner –
**nicht** bei den Blender-Aufrufen setzen, sonst startet `bpy` nicht). Oberflächen: Poly Haven, CC0
(`dark_rock_02`, `metal_plate_02`, `rusty_metal_04`, `metal_plate`, je 2k).

```sh
python kacheln.py <poly-haven-ordner> <kacheln>                       # nahtlose Oberflächen (10 s)
python probe.py <kacheln> <schiff.glb> bild.png spiel 480 12          # Ansicht prüfen: spiel vorn hinten seite halle zurueck hoch nah
python backen.py <kacheln> <schiff.glb> <aus> form <länge>            # Formen → halle.bin (ohne Scheibe) und teller.bin (20 s)
python backen.py <kacheln> <schiff.glb> <aus> licht gross 4096 24     # Licht einrechnen: gross, klein 3072 20, teller 2048 40
python karten.py licht <aus> src/assets/hangar3d gross                # entrauschen und als WebP ablegen
python dock.py <kacheln> blick.exr blick 5120 16                      # Ausblick (gut 15 Minuten), dann: karten.py blick blick.exr <ziel>
python schiff.py <name> <länge> <höhe> src/assets/hangar3d            # neues Schiff für die Drehscheibe
```

### Großes Dock für L- und XL-Schiffe (`dock.py`, `liegeplatz.py`, `dock_backen.py`)

Gebaut in echten Metern: x quer, y zur Ausfahrt, z hoch. `liegeplatz.PLATZ` sagt, wo jedes Schiff liegt und wie viele Meter eine Längeneinheit im Spiel sind
(Waran 12,5, Klapperschlange 28,3, Raptor 99,7): Im Spiel ist jedes Schiff 32 Einheiten lang und steht im Ursprung, **verkleinert wird der Raum darum herum**.

```sh
python dock.py <kacheln> <aus.exr> waran+klapperschlange+raptor 480 24     # Vorschau, auch mit WINKEL= HOEHE= ABSTAND= ZIEL= FOV=
python dock_backen.py <kacheln> <aus> form                                  # dock.bin, dock-schiffe.bin, szene.blend
python dock_backen.py <kacheln> <aus> licht schiffe 4096 24                 # dann platz 4096 20 und weit 4096 16 (je rund 15 Minuten, nie zwei zugleich: Speicher)
python dock_backen.py <kacheln> <aus> himmel 4096 24                        # Himmel vor der Ausfahrt
python karten.py licht <aus> <ziel> schiffe|platz|weit                      # entrauschen; im Spiel dock-fern, dock-platz, dock-weit
python karten.py himmel <aus>/himmel.exr <ziel>                             # dock-himmel.webp
python dock_backen.py <kacheln> ../../../src/hangar3d/dockdaten.ts daten    # Lagen, Lampen, Strahler, Griffe für das Spiel
python schiff.py waran|klapperschlange|raptor 32 mitte <ziel>               # Schiff mit Turmsockeln samt Kippwinkel (Bordwand, Bauch)
python schiff.py turm-l-<art> 0 0 <ziel>, python schiff.py turm-<art>-fern 0 0 <ziel>   # schwere Türme; leichte Formen für die Ferne (werkzeug/fern.py)
```

- **Liegende Schiffe** sind leichte Fassungen mit fertig gerechnetem Licht (`dock-schiffe.bin`, eine gemeinsame Bildtafel). Nur das gewählte Schiff wird in voller Güte
  geladen, sobald die Kamera angekommen ist; beim Austausch flammen die Strahler auf.
- **Neuer Liegeplatz:** Eintrag in `PLATZ`, Halterung in `liegeplatz.py`, Strahler in `dock.STRAHLER`, Ansicht in `dock.ts` (`SICHT`); dann form, licht und daten neu.

### Plattform für M-Schiffe (`plattform.py`)

Gebaut in echten Metern und beim Ablegen durch `G` = 4,7 geteilt. So ist ein 150-m-Schiff im Spiel so groß wie ein Jäger in seiner Bucht, und Kamera, Schacht und Schatten passen für beide.

```sh
python probe.py <kacheln> <schiff.glb> bild.png m-spiel 480 12        # Ansichten: m-spiel m-hoch m-seite m-nah m-mensch m-unten
VON=-180 BIS=180 UNTEN=-90 OBEN=90 python dock.py <kacheln> rund.exr platz 2048 12   # ganzes Rund, grob (3 Minuten); OBEN=90, sonst Streifen am Himmel
for m in -120 0 120; do VON=-63 BIS=63 UNTEN=-65 OBEN=45 MITTE=$m python dock.py <kacheln> platz$m.exr platz 3630 10; done   # scharfe Drittel (je 10 Minuten)
python karten.py platz <ordner mit platz*.exr> src/assets/hangar3d rund.exr          # dock-links, -mitte, -rechts, -rund
python karten.py rund rund.exr umgebung.exr                            # Licht aus dem Dock für Blender
ORT=m BILD=umgebung.exr python backen.py <kacheln> <schiff.glb> <aus> form <länge in m>   # plattform.bin und teller.bin
ORT=m BILD=umgebung.exr python backen.py … licht gross 4096 24         # ebenso klein 3072 20, teller 2048 40; danach karten.py licht
python schiff.py dragon 31.744681 2.553191 src/assets/hangar3d         # Länge und Bauchhöhe (12 m) durch 4,7
python schiff.py turm-plasma 0 0 src/assets/hangar3d                   # Turm mit beweglichen Teilen
```

- Im Spiel heißen die Lichtkarten `plattform-gross.webp`, `plattform-klein.webp` und je Schiff `<name>-boden.webp`; `karten.py` schreibt sie als `licht-….webp`, also in einen
  eigenen Ordner rechnen und umbenennen, sonst überschreiben sie die der Jägerbucht.
- Das Rundumbild liegt im Spiel auf einer Fläche, die so weit weg ist wie die Dockwand in dieser Richtung (`weite()` in `plattform.ts`). Lage der Plattform im Dock: `PLATZ` in `dock.py`
  und `DOCK` in `plattform.ts` müssen zusammenpassen, ebenso die Richtungen der Krallen.
- Die Turmsockel stehen in `schiff.py` (`SOCKEL`) und kommen mit der Schiffsform ins Spiel. Das Spiel setzt die gewählten Türme darauf (`tuerme.ts`).
- Neues M-Schiff: wie oben, dazu ein Eintrag in `HALLE_3D` (`src/ui/hangar3d.ts`) und in `PLATTFORM` (`src/hangar3d/schiff.ts`).

- **Nach einer Änderung an der Halle `gross` und `klein` neu rechnen** und `halle.bin` mitkopieren, sonst sitzt das Licht an der falschen Stelle.
  Die Drehscheiben hängen nicht davon ab.
- **Jedes Schiff hat seine eigene Drehscheibe**, denn die Klauen greifen an seiner Unterseite und sein Schatten liegt auf dem Boden.
  Ein weiteres S-Schiff braucht:
  1. `schiff.py <name> <länge> 2.9 src/assets/hangar3d`
  2. `backen.py … <aus> form <länge>`, darin auf „Klaue …“ achten: Steht dort „kein Rumpf bei …“, fehlt eine Klaue. Die hinteren beiden suchen sich selbst
     eine Stelle, an der links und rechts Rumpf ist.
  3. `backen.py … <aus> licht teller 2048 40`, entrauschen, dann `teller.bin` als `<name>-teller.bin` und `licht-teller.webp` als `<name>-boden.webp` ablegen
  4. einen Eintrag in `HALLE_3D` (`src/ui/hangar3d.ts`)
- Unter der Scheibe ist ein rundes Loch im Boden (`loch()` in `packen.py`). Den Schacht darunter zeichnet das Spiel selbst (`schachtwand` in `stoffe.ts`).
- `trennen()` lässt Flächen weg, die man nie sieht. Beim Fels bleibt alles stehen, was in der Nähe von Sichtbarem liegt; vorher gab es dort Löcher.
- Maße in Metern, z nach oben, Tor bei y = +56, Schmiede bei y = −56, Drehscheibe im Ursprung.
- Flächen mit der Innenseite nach außen werden beim Einrechnen schwarz. `formen.py` prüft geschlossene Körper selbst; einzelne Flächen von Hand prüfen.

## Ansehen ohne das Spiel

`npx vite --port 5199`, dann `/scripts/modelle/hangar/probe.html?mitte=0.34` (weitere Werte: `schiff`, `seite`, `hoehe`, `naehe`, `dreh`, `blick=frei`, `teil=0.3,0.4`,
`tuerme=plasma,puls` und `turm=0` für den Blick auf einen Turmplatz, `tipp=200,300` mit `nah=0.1` für eine Nahaufnahme, `hub=0.5` für die Scheibe im Schacht).
Prüfung im Spiel: `node scripts/hangar3d-shot.mjs <ordner>` (nach `npx vite build`).

Bilder zum Nachsehen liegen in `grafik-vorrat/modelle/hangar/`: das Dock mit allen vier Größen (mit und ohne Beschriftung) und die Jägerbucht, wie sie im Spiel aussieht.
