# Vergleicht die gepackte Fassung mit dem veröffentlichten Artifact: python3 scripts/artifact-vergleich.py <liste.json> <ordner> [ergebnis.json]
# liste.json = Ausgabe von list_files (Pfad, Größe, sha256). Ergebnis: neue oder geänderte Dateien („neu“) und überflüssige („weg“).
import hashlib, json, os, sys
t = open(sys.argv[1]).read(); d = json.loads(t[t.index('{'):t.rindex('}') + 1]); root = sys.argv[2]
fern = {x['path']: x for x in d['files']}; hier = {}
for r, _, F in os.walk(root):
    for n in F: p = os.path.join(r, n); hier[os.path.relpath(p, root)] = p
neu = [p for p, q in hier.items() if fern.get(p, {}).get('sha256') != hashlib.sha256(open(q, 'rb').read()).hexdigest()]
weg = [p for p in fern if p not in hier]
print({k: v for k, v in d.items() if k in ('slug', 'version', 'read')})
print(f"veröffentlicht {len(fern)} Dateien · hier {len(hier)} · neu oder geändert {len(neu)} ({sum(os.path.getsize(hier[p]) for p in neu) / 1048576:.1f} MiB) · entfällt {len(weg)}")
if len(sys.argv) > 3: json.dump({'neu': sorted(neu), 'weg': sorted(weg)}, open(sys.argv[3], 'w'))
