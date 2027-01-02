# 3D-Modelle aus unseren Schiffsbildern

Aus dem Bild von oben (1024 px) wird ein echtes 3D-Modell: Umrisse der Panzerplatten am Bild ablesen, Höhen und Unterseite ergänzen, das Bild als Bemalung auflegen.
Die Modelle stehen als Programm hier (`mamba.py`, `jaguar.py`, `asp.py`, `balaur.py`, `chimera.py`, `wolf.py`), nicht als Handarbeit in einer Blender-Datei. Dadurch lässt sich jede Zahl ändern und das Schiff in Sekunden neu bauen.

## Einrichten

```text
python3 -m venv <ordner>/bl && <ordner>/bl/bin/pip install bpy numpy pillow scipy opencv-python-headless scikit-image     (Blender als Python-Paket, rund 400 MB, nicht ins Repo)
<ordner>/bl/bin/python scripts/modelle/mamba_bild.py grafik-vorrat/modelle/vorlagen/mamba-original.webp <gerade.png>     (Kanonen gerade stellen)
<ordner>/bl/bin/python scripts/modelle/vorlage.py <gerade.png> <vorlage>     (Bemalung und Masken der Mamba)
<ordner>/bl/bin/python scripts/modelle/vorlage.py <bild.png> <vorlage> ton     (alle anderen: Farbe der Seitenflächen kommt aus dem Bild)
```

## Benutzen (python = das aus <ordner>/bl/bin)

| Zweck | Befehl |
|---|---|
| Vorschau, 5–10 s je Ansicht | `python scripts/modelle/probe.py mamba <vorlage> <aus> vorn,hinten 900 20` (Ansichten: oben, vorn, seite, hinten, unten, front, nah, kanzel, kanone; große Schiffe: bruecke, sockel, deck, kiel, mit `BLICK=<y>` an eine andere Stelle geschoben; mit `TUERME="plasma,l-plasma,20" GIER="0,90,0"` stehen Türme auf den Sockeln, `BAUCHLICHT=1.4` hellt die Unterseite auf) |
| Leuchten dazu | `python scripts/modelle/nachglanz.py <bilder>` (bei rot und orange lackierten Schiffen `GLANZ=0.35` davor) |
| Platten im Bild finden | `python scripts/modelle/platten.py <bild.png> platten/<schiff>.json <übersicht.png> links` (bei ungleichen Hälften `beide`) |
| Alle Schiffe im echten Größenverhältnis | `python scripts/modelle/staffel.py <ordner mit glb> <himmel.exr> <ziel.png> 1920 40 jaeger` (oder `verband`: Dragon und Cobra mit Türmen und Geleit; `flotte`: vom Jäger bis zum Raptor alle Größen in einem Bild) |
| 2D-Bild im Spiel nach dem 3D-Modell umbauen | `python scripts/modelle/schiffe_bild.py <balaur\|dragon\|cobra> grafik-vorrat/modelle/vorlagen/<schiff>-original.webp <ziel.png>`, dann `node scripts/import-sprite.mjs <ziel.png> split-<schiff>-ki`; Turmbild: `neutron_bild.py` |
| Turm als 3D-Datei | `python scripts/modelle/backen.py turm_puls <vorlage> <turm-puls.glb> 2048` |
| Schwebende Teile finden | `python scripts/modelle/schwebt.py dragon cobra` (rund 3 s je Schiff; beim Bauen werden lose Teile bis 12 Bildpunkte Abstand von selbst angedrückt) |
| Freie Schussbahn prüfen | `python scripts/modelle/schussbahn.py dragon balaur` (schickt Strahlen aus jeder Mündung nach vorn und nennt das Teil, das im Weg ist; Türme dürfen ihr Rohr dabei bis 15 Grad heben, die Ausgabe nennt den nötigen Winkel; Raptor rund 40 s, sonst wenige Sekunden) |
| Schwenkbereich der Türme prüfen | `python scripts/modelle/werkzeug/turmprobe.py waran klapperschlange` (dreht jeden Turm mit den echten Rohrlängen einmal herum und nennt Teile und Nachbartürme, an denen das Rohr anstößt; 10 s je Schiff, Raptor 40 s) |
| Nötige Rohrhöhe je Turm für die Drehseite messen | `JS=scripts/modelle/schau/heben.js python scripts/modelle/werkzeug/turmprobe.py waran klapperschlange raptor` (rund 1 min; nach jeder Änderung an Türmen, zusammen mit `sockel.py`) |
| Platten suchen, die über den Rumpf ins Leere ragen | `python scripts/modelle/werkzeug/ueberhang.py klapperschlange waran` (gewollt sind nur die beiden Brauen der Klapperschlange) |
| Aufeinanderliegende Flächen suchen | `python scripts/modelle/werkzeug/doppelflaechen.py waran klapperschlange raptor` |
| Fremdes Teil im Probebild benennen | `python scripts/modelle/werkzeug/wasistdas.py waran "x,y,z>x,y,z@brennweite" 1400 875 755,468` (gleicher Blick wie beim Probebild, dann Bildpunkte) |
| Gemalte kleine Turmringe aus dem Ausgangsbild nehmen | `python scripts/modelle/werkzeug/ringe_weg.py <bild.webp> <ziel.webp>`, danach `vorlage.py … ton` (nötig, sobald Türme nicht mehr genau auf ihren gemalten Plätzen stehen) |
| Vorlage für ein gemaltes Bild | `python scripts/modelle/werft.py mamba <vorlage> <ziel.png>` |
| 3D-Datei (GLB) mit fertigen Bildern | `python scripts/modelle/backen.py mamba <vorlage> <ziel.glb>` (rund 4 min) |
| Kamerafahrt (rund 6 s je Bild) | `python scripts/modelle/film.py <mamba.glb> <himmel.exr> <aus>` (der Himmel wird beim ersten Mal berechnet), dann `nachglanz.py` und `ffmpeg` |
| Seite zum Drehen | `schau/`: `drei-quelle.js` mit Vite zu `drei.js` bündeln, `index.html`, `schau.js`, je Schiff `<schiff>.glb` und `klein-<schiff>.webp` danebenlegen; Schiffe und Türme stehen in `daten.js`, Himmel, Abgasstrahlen und Geschosse in `kulisse.js` (beides nutzt auch der Flottenfilm) |
| Sockel, Mündungen und Triebwerke der großen Schiffe auslesen | `python scripts/modelle/werkzeug/sockel.py scripts/modelle/schau/gelesen.js waran klapperschlange raptor` (nach jeder Änderung an Sockeln; Seite und Flottenbild lesen diese Datei) |
| Leichte Fassung eines Turms | `python scripts/modelle/werkzeug/fern.py <turm-puls.glb> <turm-puls-fern.glb> 2600` (nur die Form, für die 114 Türme des Raptors; die Bilder kommen vom vollen Turm) |
| GLB-Dateien ohne sichtbaren Verlust kleiner machen | `node scripts/modelle/werkzeug/schlank.mjs <ordner mit node_modules> <datei.glb> …` (rund ein Viertel kleiner, Bilder behalten ihre Größe; was es einmal braucht, steht oben im Skript) |
| Kleines Auswahlbild | `python scripts/modelle/werkzeug/kleinbild.py <ziel.webp> -1,1.6,0.9 60 <datei.glb> [weitere Teile]` |
| Seite fertig zusammenstellen | `bash scripts/modelle/schau/packen.sh <zielordner> <ordner mit node_modules>` (nimmt alles aus dem Projekt, ergibt genau die Seite, die online liegt) |
| Seite im Browser prüfen | `node scripts/modelle/werkzeug/schau-pruefen.mjs <seitenordner> <ausgabe> dragon "Vorn,turm:neutron,feuer,bild:probe"` |
| Mehrere Ansichten zugleich | `ARBEIT=<ordner> bash scripts/modelle/werkzeug/vorschau.sh dragon vorn,hinten seite,unten` (Übersicht nach `<ordner>/z-dragon.png`) |
| Großes Schiff genau von oben fürs Spiel | `python scripts/modelle/schiff_oben.py raptor <vorlage> <ziel.png> 1254 60` (durchsichtiger Hintergrund; eine Höhe als letzte Angabe schneidet alles darunter weg, so entsteht die obere Rumpfebene des Raptors), dann `node scripts/import-sprite.mjs <ziel.png> split-<name>-ki - <Breite>` |
| Turmplätze fürs Spiel aus den Modellen lesen | `python scripts/modelle/werkzeug/turmplaetze.py <ordner mit waran.png, klapperschlange.png, raptor.png>` schreibt `src/data/turmplaetze.ts` (Plätze, Umriss des Rumpfs, Rohre, Triebwerke; nach `sockel.py` und neuen Bildern laufen lassen) |
| Flottenfilm | `bash scripts/modelle/film/drehen.sh <bilderordner> <schriften>` rechnet 3.900 Bilder (rund 60 je Minute), holt verlorene Bilder selbst nach. Danach `schwarz.py <bilderordner>` (sucht schwarze Bilder) und `schnitt.sh <bilderordner> <ton.wav> <ziel.mp4>` (Film und Standbild). Vorher prüfen: `kollision.py` (kommt die Kamera einem Schiff zu nah?), `schwenk.mjs` (dreht sie zu schnell?), `bogen.sh` (Kontaktbogen). Musik und Ton: `musik.py`, `ton.py`. Aufstellung und Kameraweg stehen in `plan.js`. Die Helligkeitskurve steht in `schau/kulisse.js` (`lichtkurve`), Drehseite und Film benutzen dieselbe. Solange gerechnet wird, nichts Speicherhungriges daneben starten |

Fertige Dateien: `grafik-vorrat/modelle/<schiff>.glb`.

**Ausgangsbilder:** `grafik-vorrat/modelle/ausgang/<name>.webp`, verlustfrei. Die Bemalung (`vorlage.py … ton`) immer daraus erzeugen, nicht aus den Bildern
im Spiel: Balaur, Dragon und Cobra sind dort schon umgebaut, das 3D-Modell würde die Flügel sonst ein zweites Mal verbiegen. Mamba: `vorlagen/mamba-original.webp` über `mamba_bild.py`.

## Bausteine (`bau.py`, alle Maße in Bildpunkten)

- `platte`: ebene Panzerplatte über einem Umriss, liegt auf der Höhe des Rumpfs (`oben`, `unten`) oder Flügels (`fo`, `fu`) auf
- `dach`: Klinge oder Kralle mit Grat · `schuppe` (in `mamba.py`): gewölbte Platte über der Mittellinie
- `kissen`: flacher dunkler Körper · `schlauch`: Körper aus Querschnitten · `drehteil`: runde Teile · `feder`: Schraubenfeder
- `leiste`: Strebe · `kugel` · `scheiben`: Kanzelglas (eigenes, durchsichtiges Objekt) · `aussparung`: Hohlraum aus einem Teil schneiden
- `leihe=(dx, dy)`: Bemalung von einer anderen Stelle des Bildes holen, wenn dort im Bild nichts Passendes ist
- `bildlage=lambda x, y: …` (bei `platte`, `kissen`): Das Teil ist größer oder steht woanders als im Bild, die Bemalung wird passend umgerechnet
- `bau.FORM.append((('fluegel', 'platte_'), hin, her))`: verbiegt alle Teile mit diesen Namensanfängen gemeinsam und lässt die Bemalung darauf liegen (Beispiel: Vorflügel in `balaur.py`)
- `proj=False`: eigenes Metall statt Bild. Immer nehmen, wenn im Bild an dieser Stelle etwas anderes gemalt ist
- `bau.UNTERBILD[0] = False` am Anfang von `modell()`: Das Bild von oben malt nirgends nach unten durch. Gilt für alle großen Schiffe
- Alles wird gespiegelt, solange nicht `spiegeln=False` dabeisteht. Die Kanten werden gebrochen und bekommen eigenes, blankes Kantenmetall.

## Baukasten (`teile.py`)

- `Rumpf`: Tabelle mit Querschnitten; gibt `oben(x, y)` und `unten(x, y)` für alles, was aufliegt · `Blatt`/`belegen`: Panzerplatten nach ihrer Nummer aus `platten.py` auflegen
- `kanzel` mit `fahrer` und `pult`: Haube, ausgeschnittene Wanne, Pilot, Anzeigen. Der Maßstab `F` = 3,3 geteilt durch Zentimeter je Bildpunkt macht den Piloten überall gleich groß
- `rohr` (Kanone genau nach vorn, mit Bohrung), `schelle`, `rakete`, `duese` (rund oder mit `ecken=8` kantig, hinten schräg geschnitten wie im Bild gemalt)
- `gitter`, `schlitz` (Leuchte mit Fassung), `leitung`, `klappe` (Fahrwerk), `schuppe`
- Runde Teile bekommen das Bild um den Umfang gelegt (`rund`), der Rumpf zeigt unten Metall statt des Bilds von oben (`bauch=False`), Bauchplatten holen sich Lack von anderer Stelle (`leihe`)

## Zerstörer und Träger (`waran.py`, `klapperschlange.py`, `raptor.py`, Baukasten `gross.py`)

- **Keine Aufbauten mit Fensterreihen** (Wunsch des Nutzers, 01.01.2027). Die Brücke sitzt in `kommandoturm`: ein gepanzerter Hals, darauf ein Kopf wie bei einer Schlange, die Brücke schaut durch einen schmalen Schlitz hinaus.
  `fenster` baut nur noch eine einzelne Zeile schmaler Sehschlitze.
- `haut.GROSS = True`: Lackfarbe halb aus der Umgebung im Bild, halb aus der Grundfarbe des Schiffs. Sonst werden Seitenflächen fleckig, weil auf 64 cm je Bildpunkt jede gemalte Leuchte zum Fleck wird.
- **Turmsockel sitzen flach in der Panzerung** (Wunsch des Nutzers, 01.01.2027; die erste Fassung mit hohen Sockeln wirkte zu stark aufgesetzt). `flachsockel(x, y, r)` misst die Schräge des Decks und setzt den Turm rechtwinklig darauf, nur der Drehkranz schaut heraus. Freie Bahn kommt vom angehobenen Rohr und von seitlich versetzten Reihen (Raptor: jede zweite Zeile rückt um 9,5 Punkte), nicht von der Höhe. `WEIT` in der Schiffsdatei sagt `schussbahn.py`, ab welcher Entfernung ein Hindernis nicht mehr zählt (Raptor: 320 m).
- **Türme auch am Bauch und an der Bordwand:** `flachsockel(…, unten=True)` oder `turmsockel(…, grad=90)`. Der Kippwinkel (90 = linke Bordwand, 180 = Bauch) steht als fünfter Wert in `bau.PLAETZE` und `gelesen.js`. Alles im Block `with bau.kippen(x, z, grad):` wird mitgedreht.
- Fällt ein Turm weg, den das Bild noch zeigt, kommt ein `blinddeckel` auf die gemalte Luke; Turmplatten mit eigenen Sockeln bekommen `proj=False`, sonst stehen gemalte Ringe neben den echten.
- Türme an der Bordwand nie in Kästen oder Nischen mit Pfosten setzen: `Wulst` lässt die Wand wie einen Muskel anschwellen, der Turm liegt bündig darin. `schmiege` legt gebogene Platten auf jede Fläche (Schuppen, die auf den Turm zulaufen, darüber eine Braue).
- Platten, die über eine Bordkante reichen, mit `schmiege(…, deckhaut(f), …)` bauen: Sie biegen sich mit, statt als Keil überzustehen. Turmplatten mit `ueberstand` auf das wirklich gebaute Deck legen, sonst versinken sie darin.
- Nicht jedes Schiff braucht einen Turm als Brücke: Der Waran ist schnittig und hat ein langes Cockpit im Mittelrücken, Klapperschlange und Raptor haben den erhobenen Schlangenkopf.
- `TAFELN = [1560, 3290]` teilt sehr lange Schiffe beim Rechnen in mehrere Dateien (`raptor-1.glb` bis `raptor-3.glb`), jede mit eigenen Bildern in voller Größe.
- Der Raptor ist ein Träger: Zwischen Ober- und Unterkiefer klafft an jeder Seite das Maul (y 1566 bis 3290), darin liegen fünf beleuchtete Hangars je Seite (`HALLEN`).
- Schwere Türme: `turm_l.py` mit gemeinsamem Unterbau, je Art ein kleines Modul (`turm_l_plasma.py` …). Das Raketensilo ist fest eingebaut und hat keinen Teil `rohr`.

## Große Schiffe (`dragon.py`, `cobra.py`)

- `F` ist hier klein (rund 0,2), deshalb sind Piloten und Figuren winzig und die Schiffe wirken groß. `meter(F)` rechnet Meter in Bildpunkte um.
- `haut.FEIN = 2.2` macht Bleche und Flecken feiner. Ohne das sieht ein 150-Meter-Schiff aus wie ein vergrößerter Jäger.
- Größenzeichen aus `teile.py`: `fensterband`, `gelaender`, `leiter`, `luke`, `mast`, `figur` (stehend, am Pult oder winkend mit Leuchtstäben), dazu `trommel` für runde Aufbauten und `flosse`.
- `turmsockel`: leerer Panzerring mit Zahnkranz. Lage und Radius stehen als `SOCKEL` in der Schiffsdatei und müssen mit `sockel` in `schau/schau.js` übereinstimmen.

## Türme (`turm_puls.py`, `turm_plasma.py`, `turm_boson.py`, `turm_neutron.py`, `turm_tau.py`, `turm_flak.py`, `turm_hetzer.py`, `turm_strahl.py`)

- Jeder Turm ist ein eigenes Modell und passt auf jeden Sockel: Maßstab = Sockelradius · 4/3 / `RADIUS` des Turms, Nullhöhe = Oberkante des Sockels.
- `bau.GRUPPE[0]` vor dem Bauen setzen: 0 steckt fest im Sockel, 1 dreht sich um `ACHSE`, 2 hebt sich mit den Rohren um `ZAPFEN`, 3 dreht sich beim Feuern um `LAUFACHSE` (Rohrbündel einer Gatling). `backen.py` macht daraus die Teile `dreh`, `rohr` und `lauf`.
- `Relief` (in `teile.py`): Man baut nur grobe Blöcke, die erkannten Panzerplatten des Bilds legen sich selbst in der richtigen Höhe darauf.
- Leuchtfarben: `art=GRUEN` (Plasma), `BLAU` (Puls), `VIOLETT` (Boson), Zahlen von 1,6 bis 2,6 leuchten orange.

## Regeln für die Form (Wünsche des Nutzers, 31.12.2026 und 01.01.2027)

- **Waffen zeigen genau nach vorn**, auch wenn sie im Bild schräg stehen. Erst das Bild richten (Beispiel `mamba_bild.py`), dann das Modell bauen.
- **Freie Schussbahn.** Vor keiner Kanone darf ein Flügel, eine Platte oder eine andere Kanone liegen, auch nicht, wenn es im Bild so gemalt ist. Nach jedem Bau `schussbahn.py` laufen lassen.
- **Türme nicht zu groß:** Sockelradius rund 20 Punkte bei Dragon und Cobra (3,4 m). Ein Landeplatz hat rund um das landende Schiff fast 3 m Luft; immer in Metern gegen das Gastschiff rechnen.
- **Echte Teile nicht doppelt zeigen:** Was als Körper gebaut ist (Raketen, Sockel), darf nicht zusätzlich als flache Platte oder als Malerei danebenliegen. Von der Seite ansehen, nicht nur von oben.
- **Nichts darf angeklebt aussehen.** Kanonen, Ausleger und Flossen brauchen eine Halterung, die in den Rumpf übergeht: Gehäuse (`kissen`), Schellen (`drehteil`), Platte mit Bolzen darüber.
- **Jedes bemannte Schiff hat ein Cockpit oder eine Brücke im richtigen Maßstab.** Länge aus `X4_LENGTH` (`src/minigames/loadout.ts`) durch die Bildpunkte teilen. Mamba: 32 m, 1 Punkt = 3,3 cm,
  die Haube ist 1,1 m breit und 3,8 m lang, der Pilot sitzt sichtbar darin. Bei großen Schiffen ist die Brücke entsprechend winzig; die Größe zeigen dann Geländer, Leitern, abgestellte Jäger und Hangars, keine Fensterreihen.
- **Unterseite:** Bei Jägern darf sie der Oberseite gleichen. Ab M-Schiffen bekommt sie eigene Platten, Hangars, Andockklammern, Tanks und Leitungen und eine eigene Bemalung, nicht das Bild von oben.
- **Seitenansicht nicht gespiegelt:** Oben und unten dürfen verschieden hoch sein. Mal hängt unten der größere Aufbau (Frachtraum, Kiel, Geschütze), bei großen Zerstörern ragt oben die Brücke weit auf.
  In den Rumpfquerschnitten sind `zt` (oben) und `zb` (unten) dafür getrennt einstellbar.
- Nach dem Bauen genau von vorn ansehen (`probe.py … front`): Dort sieht man sofort, wenn links und rechts nicht gleich sind.

## Zurück ins 2D-Bild

`aufsicht.py` rendert das Modell deckungsgleich von oben. Damit kommen neue Teile (Cockpit, Halterungen) ins Schiffsbild: `mamba_bild.py <original> <ziel.png> <aufsicht.png>`,
danach `node scripts/import-sprite.mjs <ziel.png> split-jaeger-s-ki`. Das ursprüngliche Bild liegt in `grafik-vorrat/modelle/vorlagen/`.

## Neues Schiff (rund 15 Minuten, dazu 6 Minuten Rechenzeit für die 3D-Datei)

1. Bild so verschieben, dass die Mitte bei 512 liegt, dann `platten.py` und `vorlage.py … ton` laufen lassen.
2. In der Übersicht (doppelte Größe, Raster alle 50 Punkte) Rumpfbreiten, Kanzel, Rohre und Düsen ablesen. `asp.py` ist das übersichtlichste Beispiel zum Abschreiben.
3. Rumpf und Flügelkörper anlegen, Platten nach Nummern auflegen, Teile aus dem Baukasten setzen.
4. `probe.py <schiff> … vorn,hinten,oben,front`, danach `kanzel,seite,unten,nah` ansehen und nachstellen.

Kantige Schiffe (Split, Hegemonie) gehen gut. Gewachsene Formen (Kha'ak) brauchen einen anderen Weg.
