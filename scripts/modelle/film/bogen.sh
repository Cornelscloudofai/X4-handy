# Kleine Vorschau der ganzen Fahrt als Kontaktbogen: sh bogen.sh <ordner> <schriften> <von> <bis> <schritt> <ziel.jpg> [spalten 6]
D=$(dirname "$0"); rm -rf "$1"; N=$(( ($4 - $3) / 3 / $5 * $5 ))
for i in 0 1 2; do a=$(( $3 + i * (N + $5) )); b=$(( a + N )); [ $b -gt $4 ] && b=$4; node "$D/dreh.mjs" "$1" "$2" $a-$b:$5 ${BREIT:-640} 0 > "$1-$i.txt" 2>&1 & done; wait
ffmpeg -v error -y -pattern_type glob -i "$1/*.jpg" -vf "scale=320:-2,drawtext=text='%{eif\\:(n*$5+$3)/30\\:d}':x=6:y=6:fontsize=22:fontcolor=yellow,tile=${7:-6}x$(( (($4 - $3) / $5 + 1 + ${7:-6} - 1) / ${7:-6} ))" -frames:v 1 "$6"
tail -qn1 "$1"-?.txt
