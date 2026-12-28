# blatt.sh <aus.jpg> <spalten> <breite> bild … : Kontaktbogen
out=$1; n=$2; w=$3; shift 3; k=$#; args=(); f=""; i=0; for x in "$@"; do args+=(-i "$x"); f+="[$i]scale=$w:-2[v$i];"; i=$((i+1)); done
h=$(ffprobe -v error -show_entries stream=width,height -of csv=p=0 "$1" | awk -F, -v w=$w '{h=int(w*$2/$1); print h-h%2}'); l=""; for ((j=0;j<k;j++)); do f+="[v$j]"; l+="$((j%n*w))_$((j/n*h))|"; done
[ $k = 1 ] && ffmpeg -y -v error -i "$1" -vf scale=$w:-2 -q:v 3 $out || ffmpeg -y -v error "${args[@]}" -filter_complex "${f}xstack=inputs=$k:layout=${l%|}:fill=black" -frames:v 1 -q:v 3 $out
