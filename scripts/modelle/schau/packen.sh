# Baut die Seite „Split-Schiffe in 3D“ vollständig aus dem Projekt zusammen: bash scripts/modelle/schau/packen.sh <zielordner>
set -e
cd "$(dirname "$0")/../../.."; Z=$1; M=grafik-vorrat/modelle; mkdir -p "$Z"
cp scripts/modelle/schau/{index.html,schau.js,drei.js} scripts/modelle/schau/*.webp $M/*.glb $M/mamba-film.mp4 "$Z"/
cp $M/split-staffel.webp "$Z"/staffel.webp; cp $M/split-verband.webp "$Z"/verband.webp
ls "$Z" | wc -l
