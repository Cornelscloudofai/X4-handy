// Browserprüfungen gezielt starten: Aus den geänderten Dateien entsteht ein Vorschlag, ausgeführt wird nur, was mit --nur genannt ist.
// Die volle Reihe (--all oder `npm run e2e`) läuft nur auf ausdrücklichen Wunsch.
//   node scripts/e2e-changed.mjs            – zeigt nur Vorschläge (seit dem letzten vollen Lauf), startet nichts
//   node scripts/e2e-changed.mjs <commit>   – Vorschläge seit diesem Stand
//   node scripts/e2e-changed.mjs --nur wirtschaft,fuehrung – nur diese (der Normalfall: selbst auswählen, was wirklich betroffen ist)
import { execSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const MARK = `${root}node_modules/.cache/e2e-ok`;
const args = process.argv.slice(2);
const listOnly = args.includes('--list');
const baseArg = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--nur');
const sh = (c) => execSync(c, { cwd: root, encoding: 'utf8' }).trim();

// Ausgangsstand: Argument, sonst letzter erfolgreicher Lauf, sonst der Commit vor dem aktuellen
let base = baseArg ?? (existsSync(MARK) ? readFileSync(MARK, 'utf8').trim() : 'HEAD~1');
try { sh(`git cat-file -e ${base}^{commit}`); } catch { base = 'HEAD~1'; }
const changed = [...new Set([
  ...sh(`git diff --name-only ${base}`).split('\n'),
  ...sh('git ls-files --others --exclude-standard').split('\n'),
].filter(Boolean))];

// Prüfungen (wie in package.json „e2e“) und die Quellen, die sie abdecken
const S = {
  yard390: 'yard-shot.mjs /tmp 390', yard360: 'yard-shot.mjs /tmp 360', oldsave: 'oldsave-shot.mjs /tmp 360',
  slots: 'slots-shot.mjs /tmp', backup: 'backup-shot.mjs /tmp', save: 'save-shot.mjs /tmp', hull: 'hull-shot.mjs /tmp', app: 'app-shot.mjs /tmp',
  feedback: 'feedback-shot.mjs /tmp', intro: 'intro-shot.mjs /tmp', shipyard: 'shipyard-shot.mjs /tmp',
  galaxy: 'galaxy-shot.mjs /tmp', peil: 'peil-shot.mjs /tmp', discovery: 'discovery-shot.mjs /tmp',
  coach390: 'coach-shot.mjs /tmp 390', coach360: 'coach-shot.mjs /tmp 360', coachTrade: 'coach-shot.mjs /tmp 390 trading',
  buyorder: 'buyorder-shot.mjs /tmp', news: 'news-shot.mjs /tmp', tips: 'tips-shot.mjs /tmp', map: 'map-shot.mjs /tmp',
  flow: 'flow-shot.mjs /tmp', hud: 'hud-shot.mjs /tmp', sectorinfo: 'sectorinfo-shot.mjs /tmp',
  sectortabs: 'sectortabs-shot.mjs /tmp', incident: 'incident-shot.mjs /tmp', command: 'command-shot.mjs /tmp',
  guide: 'guide-shot.mjs /tmp', tow: 'tow-shot.mjs /tmp', gross: 'grossschiff-shot.mjs /tmp', jagd: 'jagd-shot.mjs /tmp', flugbuch: 'flugbuch-shot.mjs /tmp', stille: 'stille-shot.mjs /tmp', szene: 'szene-shot.mjs /tmp', clip: 'clip-audit.mjs', raptor: 'raptor-shot.mjs /tmp',
  hangar: 'hangar-size-shot.mjs /tmp',
  hangar3d: 'hangar3d-shot.mjs /tmp', hangarladen: 'hangar3d-laden-shot.mjs /tmp', battleBg: 'battle-bg-shot.mjs /tmp', quer: 'quer-shot.mjs /tmp',
  sound: 'sound-demo-shot.mjs /tmp', pack: 'artifact-pack-shot.mjs /tmp/x4-artifact-pack',
  mg390: 'minigame-shot.mjs /tmp 390', mg360: 'minigame-shot.mjs /tmp 360', filme: 'filme-shot.mjs /tmp', prolog: 'prolog-shot.mjs /tmp',
  flugplan: 'flugplan-shot.mjs /tmp/x4-flugplan', flugplanQuer: 'flugplan-shot.mjs /tmp/x4-flugplan 758 412 bord',
  unterwegs: 'unterwegs-shot.mjs /tmp/x4-unterwegs', einsatz: 'einsatz-shot.mjs /tmp/x4-einsatz',
  wirtschaft: 'wirtschaft-shot.mjs /tmp/x4-wirtschaft', wirtschaftQuer: 'wirtschaft-shot.mjs /tmp/x4-wirtschaft 758 412 bord',
  fuehrung: 'fuehrung-shot.mjs /tmp/x4-fuehrung', fuehrungQuer: 'fuehrung-shot.mjs /tmp/x4-fuehrung-quer 870 412 bord',
  spaet1: 'fuehrung-spaet-shot.mjs /tmp/x4-spaet 412 758 metals graphene', spaet2: 'fuehrung-spaet-shot.mjs /tmp/x4-spaet 412 758 graphene license', spaetQuer: 'fuehrung-spaet-shot.mjs /tmp/x4-spaet-quer 870 412 graphene hull',
  bauliste: 'bauliste-shot.mjs /tmp/x4-bauliste',
  laden: 'laden-shot.mjs /tmp', ladenKampf: 'laden-kampf.mjs',
};
const RULES = [
  // Geführter Anfang und Flugplan: einmal durchspielen (hochkant und quer)
  [/^src\/ui\/(flugplan\w*|schildPlatz|orte)\.ts$|^src\/engine\/(fahrt|angebote|guide)\.ts$|^src\/flugplan\.css$/, ['flugplan', 'flugplanQuer']],
  [/^src\/ui\/(fuehrung|gespraech|flugplan\w*|planTeile)\.ts$|^src\/engine\/(guide|anfang|fahrt|story|npc)\.ts$|^src\/data\/gespraeche\.ts$|^src\/flugplan\.css$/, ['fuehrung', 'fuehrungQuer', 'spaet1', 'spaet2', 'spaetQuer']],
  [/^src\/ui\/(fuehrung|gespraech|views|search)\.ts$/, ['bauliste']],
  // Mengen, Handelscomputer, Forschung
  [/^src\/ui\/einsatzTeile\.ts$|^src\/engine\/(einsatz|reparatur)\.ts$|^src\/einsatz\.css$/, ['einsatz']],
  [/^src\/ui\/unterwegs\.ts$|^src\/engine\/(kontakte|steuern|signale|flotten|haendler|werften|vorhaben)\.ts$|^src\/data\/(personen|begegnungen)\.ts$|^src\/unterwegs\.css$/, ['unterwegs']],
  [/^src\/ui\/(computer|planTeile|flugplan\w*|orte)\.ts$|^src\/engine\/(umsatz|forschung|nachschub|npcEconomy|economy)\.ts$|^src\/flugplan\.css$/, ['wirtschaft', 'wirtschaftQuer']],
  // Kampf und Simulator
  // Kampflogik und -werte: die Kampfprüfung genügt (Kulissen, Querformat, Raptor nur bei eigenen Dateien)
  [/^src\/minigames\/(shooter|duel|duelSim|duelCrew|duelGear|duelShip|duelFoe|duelHunt|duelLoot|duelFilm|duelMemory|duelFleet|duelAlly|duelOrders|duelArms|duelBridge|duelParts|duelTricks|duelTrickView|duelQuests|funk|capital|gestures|shooterData|cover|flightSchool|hullMask|specialIcons|missions|records|tunePanel)\.ts$|^src\/render\/(engineFx|portraits|flakFx|explFx|weaponFx)\.ts$/, ['mg390']],
  [/^src\/minigames\/battleBg\.ts$|^src\/render\/(sceneBg|bgImages)\.ts$/, ['battleBg']],
  [/^src\/minigames\/(host|common|menuInfo)\.ts$|^src\/ui\/(simView|battleView|duelHangar|duelHuntView|duelFleetView)\.ts$/, ['mg390', 'mg360', 'quer']],
  [/^src\/(ui\/(logbookView|simView|battleView|duelQuestView)|render\/shipLook|minigames\/(logbook|host))\.ts$/, ['flugbuch']],
  [/^src\/minigames\/stille\/\w+\.ts$|^src\/ui\/(stilleView|feldzugView|heavyView)\.ts$|^src\/minigames\/host\.ts$/, ['stille']],
  [/^src\/ui\/(films|battleView|simView|duelHuntView)\.ts$|^src\/styles\.css$/, ['filme']],
  [/^src\/minigames\/(prolog\w*|host)\.ts$|^src\/audio\/prologSounds\.ts$|^src\/data\/scenes\.ts$/, ['prolog']],
  // Ladebalken: bei gebremstem Netz darf im Spiel kein Bild mehr fehlen
  [/^src\/render\/(ladestand|imgPack|shipArt|fields)\.ts$|^src\/minigames\/(loadScreen|host|prologStage|cover|battleBg)\.ts$/, ['laden', 'ladenKampf']],
  [/^src\/ui\/hudScale\.ts$/, ['quer']],
  [/^src\/minigames\/(gas|gasDance|ore|cargo|pipes|pipesLogic|orbit|highway)\.ts$/, ['mg390', 'mg360']],
  // Ausrüstung, Hangar, Mods, Loadouts
  [/^src\/minigames\/(loadout|mods)\.ts$|^src\/ui\/loadoutView\.ts$/, ['hangar', 'mg390']],
  [/^src\/hangar3d\/\w+\.ts$|^src\/ui\/hangar3d\.ts$/, ['hangar3d']],
  [/^src\/hangar3d\/(dateien|laden|lager|ruhe|schiff|szene)\.ts$|^src\/ui\/hangar3d\.ts$/, ['hangarladen']],
  [/^src\/render\/shipArt\.ts$/, ['hangar', 'raptor']],
  // Speichern und Laden
  [/^src\/engine\/state\.ts$|^src\/ui\/(backup|saveGuard|undo|slots|slotView|saveFile)\.ts$/, ['oldsave', 'backup', 'save', 'slots']],
  // Werft und Schiffe
  [/^src\/engine\/yard\.ts$|^src\/data\/ships\.ts$|^src\/ui\/shipyardView\.ts$/, ['yard390', 'yard360', 'shipyard', 'hull']],
  // Karte, Sektor, Spielwelt
  [/^src\/render\/(galaxyView|sectorView|effects|fields|camera|sectorTheme|stationLayout|sprites|glyphs|noise|screenFx)\.ts$/, ['galaxy', 'map', 'sectorinfo', 'sectortabs', 'flow']],
  [/^src\/engine\/(heavy|battle|hostiles)\.ts$|^src\/ui\/heavyView\.ts$|^src\/minigames\/(duel|duelWorld|duelSim|duelFoe)\.ts$/, ['gross']],
  [/^src\/data\/(scenes|tales)\.ts$|^src\/ui\/scene\.ts$|^src\/engine\/heavy\.ts$/, ['szene']],
  [/^src\/ui\/duelHuntView\.ts$|^src\/minigames\/duelHunt\.ts$|^src\/styles\.css$/, ['jagd']],
  [/^src\/engine\//, ['flow', 'incident', 'command', 'tow', 'discovery', 'buyorder']],
  [/^src\/ui\/(coach|help|intro)\.ts$/, ['coach390', 'coachTrade', 'intro', 'guide', 'tips']],
  [/^src\/ui\/(newsView|peilung|zentrale|feedback|buyView|sellView|flugplan\w*|planTeile|plannerView)\.ts$/, ['news', 'peil', 'command', 'feedback', 'buyorder', 'flow']],
  [/^src\/ui\/(hudScale|hudStyle|menuArt)\.ts$/, ['hud', 'app', 'clip']],
  [/^src\/audio\//, ['sound']],
  // allgemeine Oberfläche: Rauchtest über die Hauptbereiche
  [/^src\/(main\.ts|styles\.css)$|^src\/ui\/(app|views|dom|icons|format|uistate|reveal|search|dragList|tween|charts|wareIcons|errorLog|install|sound)\.ts$|^index\.html$/, ['app', 'hud', 'clip', 'flow', 'mg390', 'hangar']],
  [/^scripts\/artifact-pack|^src\/render\/imgPack\.ts$/, ['pack']],
];
const want = new Set();
const unknown = [];
for (const f of changed) {
  // geänderte Prüfskripte selbst laufen immer
  const own = Object.entries(S).filter(([, cmd]) => cmd.startsWith(f.replace(/^scripts\//, '') + ' ') || cmd === f.replace(/^scripts\//, ''));
  own.forEach(([k]) => want.add(k));
  const hit = RULES.filter(([re]) => re.test(f));
  hit.forEach(([, ks]) => ks.forEach((k) => want.add(k)));
  if (!hit.length && !own.length && /^src\//.test(f) && !/^src\/assets\//.test(f)) unknown.push(f);
}
// unbekannte Quelle: Rauchtest
if (unknown.length) ['app', 'flow', 'mg390'].forEach((k) => want.add(k));
// Reihenfolge wie in der vollen Reihe
// --all: die volle Reihe wie `npm run e2e` (vor jedem [live]-Release), nur zwei Prüfungen gleichzeitig
if (args.includes('--all')) Object.keys(S).forEach((k) => want.add(k));
const nur = args.includes('--nur') ? (args[args.indexOf('--nur') + 1] ?? '').split(',').filter(Boolean) : null;
const falsch = nur?.filter((k) => !S[k]) ?? [];
if (nur && (!nur.length || falsch.length)) { console.error(`Unbekannte Prüfung: ${falsch.join(', ') || '(keine angegeben)'}. Es gibt: ${Object.keys(S).join(', ')}`); process.exit(1); }
const steps = nur ?? Object.keys(S).filter((k) => want.has(k));

console.log(`Stand: ${base} · geändert: ${changed.length} Dateien${unknown.length ? ` (ohne Zuordnung, Rauchtest: ${unknown.join(', ')})` : ''}`);
console.log(steps.length ? `Prüfungen (${steps.length} von ${Object.keys(S).length}): ${steps.join(', ')}` : 'Keine Oberflächen-Prüfung nötig.');
if (listOnly || !steps.length) process.exit(0);
// Ohne Auswahl läuft nichts: Die Zuordnung nach Dateien ist nur ein Vorschlag und oft viel zu lang (Wunsch des Nutzers, 29.12.2026)
if (!nur && !args.includes('--all')) { console.log('\nNur ein Vorschlag, es wurde nichts gestartet. Aussuchen, was wirklich betroffen ist (meist eine bis drei), und starten mit:\n  npm run e2e:changed -- --nur name,name'); process.exit(0); }

const run = (cmd) => { const r = spawnSync(cmd, { cwd: root, stdio: 'inherit', shell: true }); return r.status ?? 1; };
const t0 = Date.now();
if (run('npx vite build --logLevel warn')) { console.error('Bau fehlgeschlagen'); process.exit(1); }
// zwei Prüfungen gleichzeitig (mehr bremst den Testbrowser so, dass Klicks ins Leere laufen); wer länger als eine Viertelstunde
// braucht, hängt und wird beendet, damit er nicht die ganze Reihe blockiert
const LIMIT = 15 * 60e3, failed = [], queue = [...steps];
const one = (k) => new Promise((ok) => {
  const t1 = Date.now(), [file, ...args] = S[k].split(' '), c = spawn('node', [`scripts/${file}`, ...args], { cwd: root });
  let out = '', late = false;
  const end = setTimeout(() => { late = true; c.kill('SIGKILL'); }, LIMIT);
  c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
  c.on('exit', (code) => {
    clearTimeout(end);
    console.log(`\n▶ ${S[k]} (${Math.round((Date.now() - t1) / 1000)} s)\n${out.trimEnd()}`);
    if (code !== 0) { failed.push(S[k]); console.error(`✗ fehlgeschlagen${late ? ' (Zeitgrenze)' : ''}: ${S[k]}`); }
    ok();
  });
});
const lane = async () => { while (queue.length) await one(queue.shift()); };
await Promise.all([lane(), lane()]);
if (failed.length) { console.error(`\n✗ ${failed.length} fehlgeschlagen: ${failed.join(' · ')}`); process.exit(1); }
mkdirSync(`${root}node_modules/.cache`, { recursive: true });
if (!nur) writeFileSync(MARK, sh('git rev-parse HEAD'));
console.log(`\n✓ ${steps.length} Prüfungen in ${Math.round((Date.now() - t0) / 1000)} s`);
