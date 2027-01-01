# Rechnet alle Bilder des Flottenfilms, drei Abschnitte nebeneinander (je rund 4 GB Speicher): bash drehen.sh <bilderordner> <schriften> [bis 3899]
# Fertige Bilder bleiben stehen, ein abgebrochener Lauf geht beim nächsten Aufruf weiter.
D=$(dirname "$0"); mkdir -p "$1"; BIS=${3:-3899}
for ((a = 0; a <= BIS; a += 200)); do b=$((a + 199)); [ $b -gt $BIS ] && b=$BIS; echo $a-$b; done |
  xargs -P 3 -I{} sh -c 'node "$0/dreh.mjs" "$1" "$2" {} 1920 1 > "$1/../dreh-{}.txt" 2>&1 || echo "Abschnitt {} schlug fehl"' "$D" "$1" "$2"
ls "$1" | wc -l
