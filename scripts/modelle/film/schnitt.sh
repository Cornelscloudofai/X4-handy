#!/bin/bash
# Fügt Bilder und Ton zum fertigen Film zusammen: bash schnitt.sh <bilderordner> <ton.wav> <ziel.mp4> [qualität] [sekunde des standbilds]
# Legt daneben das Standbild <ziel>.webp ab. Kleinere Qualitätszahl = schärfer und größer (18 bis 23).
set -euo pipefail
bilder=$1; ton=$2; ziel=$3; crf=${4:-20}; sek=${5:-112}
n=$(ls "$bilder" | grep -c '\.jpg$')
echo "$n Bilder, $(python3 -c "print($n/30)") s"
nice -n 5 ffmpeg -loglevel error -y -framerate 30 -i "$bilder/%04d.jpg" -i "$ton" -c:v libx264 -preset slow -crf "$crf" -pix_fmt yuv420p \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709" \
  -c:a aac -b:a 192k -shortest -movflags +faststart "$ziel"
ffmpeg -loglevel error -y -i "$bilder/$(printf %04d $((sek * 30))).jpg" -c:v libwebp -quality 92 "${ziel%.mp4}.webp"
ffprobe -v error -show_entries stream=codec_name,width,height,duration,nb_frames -show_entries format=size -of compact "$ziel"
# Kleine Fassung für die Drehseite (höchstens 32 MiB je Datei): SEITE=1 davor setzen. AV1 braucht dafür rund ein Drittel der Datenmenge, rechnet aber etwa 50 Minuten
if [ "${SEITE:-}" = 1 ]; then
  nice -n 5 ffmpeg -loglevel error -y -framerate 30 -i "$bilder/%04d.jpg" -i "$ton" -c:v libsvtav1 -preset 3 -b:v 1650k -svtav1-params "tune=0:enable-overlays=1:lookahead=120" -g 300 -pix_fmt yuv420p10le \
    -colorspace bt709 -color_primaries bt709 -color_trc bt709 -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709" -c:a aac -b:a 160k -shortest -movflags +faststart "${ziel%.mp4}-seite.mp4"
  ffprobe -v error -show_entries format=size,duration -of compact "${ziel%.mp4}-seite.mp4"
fi
