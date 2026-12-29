// Bildaufträge verwalten. Quelle: bild-auftraege/liste.mjs und die Profile in bild-auftraege/figuren/<name>/profil.md
//   node scripts/bild-auftraege.mjs            OFFENE-BILDER.md neu schreiben (Stand: Welche Bilder liegen schon im Spiel?)
//   node scripts/bild-auftraege.mjs --einbau   alle Bilder aus bild-auftraege/eingang/ einbauen, dann den Stand neu schreiben
// Ein Bild im Eingang muss so heißen wie sein Auftrag, zum Beispiel vesh.png.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { STUFEN } from '../bild-auftraege/liste.mjs';

const root = new URL('..', import.meta.url).pathname, da = (p) => existsSync(join(root, p));
const EIN = join(root, 'bild-auftraege/eingang'), ENDUNG = ['.webp', '.jpg', '.png'];
const ALLE = STUFEN.flatMap((s) => s.bilder);
const doppelt = ALLE.map((a) => a.datei).filter((d, i, l) => l.indexOf(d) !== i);
if (doppelt.length) { console.error(`Doppelte Namen in der Liste: ${doppelt.join(', ')}`); process.exit(1); }

const ordner = (a) => (a.aussehen?.startsWith('@') ? a.aussehen.slice(1) : undefined);
const vorlageVon = (o) => ['jpg', 'png', 'webp', 'jpeg'].map((e) => `bild-auftraege/figuren/${o}/vorlage.${e}`).find(da);
const fertig = (a) => ENDUNG.some((e) => da(`src/assets/${a.ziel}/${a.datei}${e}`));

// ---------- Einbau ----------
if (process.argv.includes('--einbau')) {
  const lauf = (script, ...args) => { const r = spawnSync('node', [join(root, 'scripts', script), ...args], { stdio: 'inherit' }); if (r.status) { console.error(`${script} ist fehlgeschlagen, das Bild bleibt im Eingang.`); return false; } return true; };
  for (const f of readdirSync(EIN).filter((n) => /\.(png|jpe?g|webp)$/i.test(n))) {
    const name = f.slice(0, -extname(f).length).toLowerCase(), a = ALLE.find((x) => x.datei === name), pfad = join(EIN, f);
    if (!a) { console.warn(`${f}: kein Auftrag mit diesem Namen, übersprungen.`); continue; }
    const jpg = /jpe?g$/i.test(f);
    const ok = a.ziel === 'crew' ? lauf('import-crew.mjs', pfad, a.datei)
      : a.ziel === 'story' ? lauf('import-story.mjs', pfad, a.datei)
        : a.ziel === 'sprites' ? lauf('import-sprite.mjs', pfad, a.datei)
          : a.ziel === 'menu' ? lauf('import-menu-art.mjs', pfad, a.datei)
            // Schiffsszenen: JPEG und WebP bleiben unverändert, PNG wird zu WebP in voller Auflösung
            : jpg || /webp$/i.test(f) ? (copyFileSync(pfad, join(root, `src/assets/schiffe/${a.datei}${jpg ? '.jpg' : '.webp'}`)), true)
              : (mkdirSync(join(root, 'grafik-vorrat/schiffe'), { recursive: true }), lauf('import-story.mjs', pfad, `../schiffe/${a.datei}`));
    if (!ok) continue;
    const o = ordner(a);
    if (o && !vorlageVon(o)) renameSync(pfad, join(root, `bild-auftraege/figuren/${o}/vorlage${extname(f).toLowerCase()}`)); else unlinkSync(pfad);
    console.log(`${a.datei}: eingebaut${a.hand ? ' (braucht noch Handarbeit im Code)' : ''}`);
  }
}

// ---------- Prompts ----------
const aussehen = (a) => {
  const o = ordner(a);
  if (!o) return a.aussehen;
  const t = readFileSync(join(root, `bild-auftraege/figuren/${o}/profil.md`), 'utf8').match(/## Aussehen\s+([\s\S]*?)\n\s*## /)?.[1].trim();
  if (!t) throw new Error(`Im Profil „${o}“ fehlt der Absatz „Aussehen“.`);
  return t.replace(/\s*\n\s*/g, ' ');
};
const punkt = (t) => (/[.!?]$/.test(t) ? t : `${t}.`);
const VOLK = {
  split: 'Gemaltes, realistisches Porträt einer Figur aus dem Volk der Split, Außerirdische: haarloser, länglicher Schädel mit Knochenkämmen, ledrige Haut in vielfältigen Ocker-, Braun- und Rottönen, spitze Ohren, dunkle Augen. Gesicht deutlich außerirdisch: flache, breite, organisch ins Gesicht übergehende Nase, fremdartig geformte Augen und Lider, markante knöcherne Wangen sowie eigenständig geformter Mund und Kiefer; keine menschlichen Gesichtszüge mit nur aufgesetzten Ohren.',
  mensch: 'Gemaltes, realistisches Porträt eines Menschen auf einer Raumstation, gleiche Malweise wie in der Vorlage.',
  hegemonie: 'Realistisches, filmisches Porträt eines Menschen aus der Hegemonie, einer strengen Militärmacht.',
};
const prompt = (a) => (a.art === 'bild' ? a.prompt : [VOLK[a.volk], punkt(aussehen(a)), a.ausdruck,
  `Hintergrund unscharf: ${a.ort}. ${a.licht[0].toUpperCase()}${a.licht.slice(1)} von der Seite.`,
  a.hoch ? 'Brustbild bis zur Hüfte, Gesicht in der oberen Bildmitte, Blick zum Betrachter, Hochformat 2:3 (1024 × 1536)' : 'Kopf und Schultern, Gesicht in der oberen Bildmitte, Blick zum Betrachter, quadratisch (1024 × 1024)',
].filter(Boolean).join(' ') + ', hohe Detailtiefe, kein Text, kein Rahmen.');
const vorlage = (a) => {
  if (a.art === 'bild') return a.vorlage.includes(' ') ? a.vorlage : `\`${a.vorlage}\``;
  const o = ordner(a), v = o && vorlageVon(o);
  if (v) return `\`${v}\` (dieselbe Figur, das Gesicht muss gleich bleiben)`;
  const stil = a.volk === 'hegemonie' ? 'bild-auftraege/figuren/stimme-hg1/vorlage.png' : a.datei === 'oda-rhy' || a.datei === 'nessa-rhy' ? 'bild-auftraege/figuren/sae-zhin/vorlage.jpg' : 'bild-auftraege/figuren/kerra-zhin/vorlage.jpg';
  return `\`${stil}\` (nur für den Stil, es ist eine andere Person)`;
};

// ---------- Datei schreiben ----------
const offen = ALLE.filter((a) => !fertig(a)), gemacht = ALLE.filter(fertig), out = [];
const w = (...z) => out.push(...z);
w('# OFFENE BILDER – diese Bilder müssen noch erstellt werden', '',
  `**Stand: ${offen.length} offen, ${gemacht.length} fertig.** Alles unter „Offene Bildaufträge“ hat noch kein Bild.`, '',
  '> Diese Datei wird von `node scripts/bild-auftraege.mjs` geschrieben. Neue Aufträge kommen in `bild-auftraege/liste.mjs`,',
  '> das Aussehen der Hauptfiguren steht in `bild-auftraege/figuren/<name>/profil.md`.', '',
  '## Anweisung an die Bild-KI (zum Beispiel ChatGPT)', '',
  'Du erstellst Bilder für das Weltraumspiel „X4 Sektorbau“. Halte dich bitte an diese Regeln:', '',
  '1. **Erst die Vorlage ansehen, dann malen.** Bei jedem Auftrag steht ein Bild aus diesem Projekt als Vorlage. Kannst du es nicht',
  '   selbst öffnen, dann bitte den Nutzer, es in den Chat zu laden, und fang erst danach an. Rate den Stil nicht.',
  '2. **Alle Bilder sollen aussehen, als hätte sie dieselbe Person gemalt.** Übernimm aus der Vorlage Malweise, Licht, Farbstimmung,',
  '   Detailgrad und Bildausschnitt. Steht dort „nur für den Stil“, dann übernimm nicht das Gesicht.',
  '3. **Figuren mit eigenem Ordner bleiben immer gleich.** Lies vorher `bild-auftraege/figuren/<name>/profil.md`. Liegt dort eine',
  '   Datei `vorlage`, dann ist das genau diese Person: gleiches Gesicht, gleiche Narben, gleicher Schmuck, gleiche Kleidung.',
  '4. **Figuren ohne Ordner sollen sich deutlich unterscheiden.** Achte auf Alter, Kopfform und die beschriebenen Merkmale.',
  '5. **Ein Bild je Auftrag, einzeln und in voller Größe.** Keine Sammelbilder, keine Varianten nebeneinander. Benutze den Prompt so,',
  '   wie er dasteht.',
  '6. **Kein Text, kein Logo, kein Wasserzeichen, kein Rahmen im Bild.** Keine echten oder bekannten Personen nachbilden.',
  '7. **Dateiname:** genau der Name aus dem Auftrag, zum Beispiel `vesh.png`. PNG ist am besten, nicht verkleinern.',
  '8. **Reihenfolge:** von oben nach unten, Stufe für Stufe. Die Datei ist lang, lies immer nur die Stufe, an der du gerade arbeitest.',
  '   Nach jedem Bild kurz auf das Ja des Nutzers warten, bei Hauptfiguren immer.',
  '9. **Ablegen:** Kannst du in dieses Projekt schreiben, dann nur in den Ordner `bild-auftraege/eingang/`. Ändere sonst nichts.',
  '   Kannst du es nicht, dann gib dem Nutzer das Bild zum Herunterladen.', '',
  '### Gemeinsamer Stil', '',
  'Split-Kleidung soll die kämpferische Kultur durch robuste, kantige und abgenutzte Schutz- oder Metallteile zeigen, passend zur Figur und ihrer Rolle. Split-Figuren sollen sich klar unterscheiden: Hautfarben dürfen von hellem Ocker über unterschiedliche Brauntöne bis zu rötlichen Nuancen reichen; auch Gesichtsform, Augen und Knochenkämme variieren, während die gemeinsame außerirdische Anatomie erhalten bleibt. Konkrete Angaben im Figurenprofil gehen vor. Freigegebene Beispiele für die Split-Anatomie: `bild-auftraege/eingang/nim.png` und `bild-auftraege/eingang/dren.png`; nach dem Einbau liegen sie als `vorlage` in ihren Figurenordnern. Gesichter anderer Figuren nicht kopieren.', '',
  '| Gruppe | So soll es aussehen | Vorlage |', '|---|---|---|',
  '| Split und Leute auf den Stationen | realistisch gemalt, warme Erdtöne, Dunkelrot, abgenutztes Metall, dunkler unscharfer Hintergrund mit etwas Türkis | `bild-auftraege/figuren/kerra-zhin/vorlage.jpg`, `bild-auftraege/figuren/sae-zhin/vorlage.jpg` |',
  '| Hegemonie (Menschen) | wie ein Filmbild, Schwarz, Anthrazit und dunkles Rot, kaltes Licht, rote Lampen | `bild-auftraege/figuren/stimme-hg1/vorlage.png` |',
  '| Waffen und Türme | einzeln, freigestellt, dunkelrote Panzerplatten, dunkles Metall, leuchtende Energie | `bild-auftraege/stilvorlagen/waffe.webp`, `bild-auftraege/stilvorlagen/geschuetzturm.webp` |',
  '| Szenen mit Schiffen | Filmbild im Weltraum, kräftiges Licht, viel Tiefe | `bild-auftraege/stilvorlagen/schiffsszene.jpg` |', '',
  '## So kommen fertige Bilder ins Spiel', '',
  '- Bild unter seinem Auftragsnamen in `bild-auftraege/eingang/` hochladen (geht auf der GitHub-Seite über „Add file“, „Upload files“)',
  '  oder Claude in den Chat schicken.',
  '- Claude baut sie mit `node scripts/bild-auftraege.mjs --einbau` ein. Der Auftrag wandert dann von selbst zu „Fertig“, und das erste',
  '  Bild einer Hauptfigur wird zu ihrer Vorlage.', '',
  '## Übersicht', '', '| Stufe | Worum es geht | offen | fertig |', '|---|---|---|---|');
STUFEN.forEach((s, i) => { const o = s.bilder.filter((a) => !fertig(a)).length; w(`| ${i + 1} | ${s.titel} | ${o} | ${s.bilder.length - o} |`); });
w('', '---', '', '# Offene Bildaufträge');
STUFEN.forEach((s, i) => {
  const o = s.bilder.filter((a) => !fertig(a));
  if (!o.length) return;
  w('', `## Stufe ${i + 1}: ${s.titel}`, '', s.warum);
  for (const a of o) {
    const f = ordner(a);
    w('', `### OFFEN: ${a.wer}`, '', `- **Dateiname:** \`${a.datei}.png\``, `- **Vorlage:** ${vorlage(a)}`, ...(f ? [`- **Profil:** [bild-auftraege/figuren/${f}/profil.md](bild-auftraege/figuren/${f}/profil.md)`] : []), '', '```text', prompt(a), '```');
  }
});
w('', '---', '', '# Fertig', '');
if (gemacht.length) for (const a of gemacht) w(`- ${a.wer} (\`${a.datei}\`)`); else w('Noch keins aus dieser Liste.');
writeFileSync(join(root, 'OFFENE-BILDER.md'), `${out.join('\n')}\n`);
console.log(`OFFENE-BILDER.md: ${offen.length} offen, ${gemacht.length} fertig.`);
