# Baut die Seite „Split-Schiffe in 3D“ vollständig aus dem Projekt zusammen: bash scripts/modelle/schau/packen.sh <zielordner> <ordner mit node_modules für schlank.mjs>
set -e
cd "$(dirname "$0")/../../.."; Z=$1; M=grafik-vorrat/modelle; mkdir -p "$Z"
cp scripts/modelle/schau/{index.html,schau.js,daten.js,kulisse.js,gelesen.js,heben.js,drei.js} scripts/modelle/schau/*.webp $M/*.glb $M/mamba-film.mp4 $M/flottenfilm.{mp4,webp} "$Z"/
rm -f "${Z:?}"/turm-hetzer.glb "${Z:?}"/turm-strahl.glb # nur für die Bilder im Spiel, auf der Seite nicht wählbar
cp $M/split-staffel.webp "$Z"/staffel.webp; cp $M/split-verband.webp "$Z"/verband.webp; cp $M/split-flotte.webp "$Z"/flotte.webp
node scripts/modelle/werkzeug/schlank.mjs "$2" "$Z"/*.glb
ls "$Z" | wc -l; du -sm "$Z"
