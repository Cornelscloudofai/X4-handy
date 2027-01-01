# Vorschau mehrerer Ansichten zugleich: ARBEIT=<ordner> bash scripts/modelle/werkzeug/vorschau.sh <schiff> <ansichten,mit,komma> [zweite Gruppe]
# <ordner> enthält bl/ (Blender als Python-Paket); Bemalung in v-<schiff>/ wird aus dem Ausgangsbild erzeugt, falls sie fehlt. B = Breite, N = Proben, GLANZ = Leuchten
set -e
cd "$(dirname "$0")/../../.."; A=$ARBEIT; Y=$A/bl/bin/python; n=$1; shift; mkdir -p "$A/bild"
[ -e "$A/v-$n/farbe.png" ] || { mkdir -p "$A/v-$n"; $Y scripts/modelle/vorlage.py grafik-vorrat/modelle/ausgang/$n.webp "$A/v-$n" ton; }
for g in "$@"; do $Y scripts/modelle/probe.py $n "$A/v-$n" "$A/bild" $g ${B:-760} ${N:-10} | grep -E "Error|Zeile|assert" & done; wait
L=$(echo "$@" | tr ', ' '\n\n' | sed "s#.*#$A/bild/$n-&.png#")
$Y scripts/modelle/nachglanz.py $L > /dev/null; $Y scripts/modelle/werkzeug/montage.py "$A/z-$n.png" 2 $L
