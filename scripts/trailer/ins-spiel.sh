#!/bin/sh
# Macht aus der Abgabe eines Trailers die Fassung fürs Spiel: volle Auflösung, etwas stärker gepackt (rund 50 bis 60 MB), Ton unverändert, spielt sofort los.
#   sh scripts/trailer/ins-spiel.sh <trailer-1080p.mp4> <name>   → public/filme/<name>-1.mp4 (bei einer neuen Fassung die Zahl erhöhen, auch in src/ui/films.ts)
set -e; Z="$(dirname "$0")/../../public/filme"; mkdir -p "$Z"
ffmpeg -y -v error -i "$1" -c:v libx264 -preset slow -tune film -crf "${CRF:-24}" -maxrate 6500k -bufsize 13M -profile:v high -level 4.1 -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a copy -movflags +faststart "$Z/$2-1.mp4"
ls -la "$Z/$2-1.mp4"
