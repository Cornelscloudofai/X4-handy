# Rechnet alle Bilder des Flottenfilms, drei Abschnitte nebeneinander (je rund 4 GB Speicher, daneben nichts Großes laufen lassen): bash drehen.sh <bilderordner> <schriften> [bis 3899]
# Fertige Bilder bleiben stehen; bricht ein Abschnitt ab, holt ihn die nächste Runde nach.
D=$(dirname "$0"); mkdir -p "$1"; BIS=${3:-3899}
for runde in 1 2 3 4; do
  L=""; for ((a = 0; a <= BIS; a += 150)); do b=$((a + 149)); [ $b -gt $BIS ] && b=$BIS; for ((i = a; i <= b; i++)); do [ -s "$1/$(printf %04d $i).jpg" ] || { L="$L $a-$b"; break; }; done; done
  [ -z "$L" ] && break
  echo "Runde $runde:$L"
  n=0; for j in $L; do echo "$j $((n < 3 ? n * 14 : 0))"; n=$((n + 1)); done |
    xargs -P 3 -L 1 sh -c 'sleep $4; node "$0/dreh.mjs" "$1" "$2" $3 1920 1 > "$1/../dreh-$3.txt" 2>&1 || echo "Abschnitt $3 brach ab"' "$D" "$1" "$2"
done
ls "$1" | wc -l
