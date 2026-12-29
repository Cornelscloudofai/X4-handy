# Figuren mit eigenem Ordner

Jede wiederkehrende Figur hat hier einen Ordner:

- `profil.md`: wer die Figur ist, wie sie aussieht, wie sie redet, welche Bilder es gibt.
- `vorlage.…`: das Bild, an dem sich alle weiteren Bilder dieser Figur ausrichten. Fehlt es, ist das erste Bild noch offen.

Der Absatz „Aussehen“ im Profil wird wörtlich in jeden Bildauftrag dieser Figur übernommen. Wer das Aussehen ändern will,
ändert ihn nur dort und ruft danach `node scripts/bild-auftraege.mjs` auf.
