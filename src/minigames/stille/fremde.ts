/**
 * „Stille Fahrt“: Einsätze gegen andere Völker. Jedes bemerkt etwas anderes (sim.ts, seenR): Xenon den Strom, Kha’ak die
 * Bewegung, Piraten hören schlecht, stellen sich dafür selbst als Wracks tot. Wird nur von missions.ts geladen.
 */
import { goal, lead, loopAt, markFirst, once, patrol, polar, scatter, since, surprise, type MissionDef } from './missions';
import { CLASSES, type ClassId } from './ships';
import { dist, speedOf, type Sim, type Unit } from './sim';

const armedOwn = (s: Sim): Unit[] => s.own.filter((u) => u.cls.id !== 'frachter');
/** Ort und Art sind schon bekannt, ohne Meldung */
const known4 = (s: Sim, q: Unit, k: number, err: number): void => { s.contacts.set(q.id, { id: q.id, k, x: q.x + (s.r() - 0.5) * err, y: q.y + (s.r() - 0.5) * err, vx: 0, vy: 0, ang: q.ang, err, at: s.t, now: true }); };
const nearest = (s: Sim, p: Unit): { u: Unit; d: number } | null => { const L = armedOwn(s).map((u) => ({ u, d: dist(u, p) })).sort((a, b) => a.d - b.d); return L[0] ?? null; };

export const KERNE: MissionDef = {
  id: 'kerne', nr: 8, folk: 'xenon', name: 'Drei Kerne', place: 'Schrottfeld hinter Tharkas Rinne', ships: 2, sky: 'tief', minutes: 9, finds: 0, quiet: 60, goal: 'Drei Speicherkerne aus Xenon-Wracks holen und zum Treffpunkt zurückkehren',
  teaser: 'Xenon bemerken Strom, keine Antriebe. Mit Schilden unten kannst du dicht an ihnen vorbeifahren.',
  brief: [
    { who: 'sae', pic: 'sae-ungeduldig', text: 'Drei Xenon-Korvetten, vor vierzig Jahren abgeschossen. In jeder steckt ein Speicherkern, und jeder Kern weiß, wohin die anderen geflogen sind. Ich brauche alle drei.' },
    { who: 'tevka', text: 'Xenon horchen nicht auf Antriebe. Sie bemerken Strom. Schilde, Geschütze, ein Scan, das alles ist für sie ein Leuchtfeuer. Ein Schiff mit kalten Schilden bemerken sie erst, wenn es vor ihnen steht.' },
    { who: 'kerra', pic: 'kerra-ernst', text: 'Neben dem dritten Wrack liegt ein K. 1.700 Meter, zweiundzwanzig Geschütze. Er schläft. Sorgt dafür, dass das so bleibt, oder seid weg, bevor er steht.' },
  ],
  win: [{ who: 'sae', pic: 'sae-ungeduldig', text: 'Alle drei! Der zweite Kern ist noch warm. Fragt mich nicht, warum er nach vierzig Jahren noch warm ist.' }, { who: 'tevka', text: 'Auf dem ersten sind Sprungdaten. Sehr alte. Ich schaue mir das heute Nacht an.' }], lose: [{ who: 'kerra', pic: 'kerra-kuehl', text: 'Mit Xenon verhandelt man nicht, und man wartet auch nicht, bis sie wach sind. Kommt heim.' }],
  tips: ['Volle Fahrt ist hier harmlos. Schilde und Geschütze nicht: Damit bemerken sie dich auf neun Kilometer.', 'An einem Wrack langsam fahren und 25 Sekunden in der Nähe bleiben, dann ist der Kern an Bord.', 'Torpedos kannst du starten, ohne die Schilde hochzufahren.', 'Xenon geben nie auf. Treffer bringen ihre Salve nicht aus dem Takt, ausweichen hilft trotzdem.'],
  stars: ['Drei Kerne bergen und zurückkehren', '... ohne sicher bemerkt zu werden', '... und kein eigenes Schiff verlieren'], rate: (s) => [s.alarms === 0, s.losses === 0],
  fails: { verloren: 'Alle deine Schiffe wurden zerstört' },
  setup(s) {
    s.H = 20000; const a = -0.75, st = { x: -14500, y: 13500 }; s.zone('mond', -2500, -3500, 2300); const K = [{ x: -7500, y: 2500 }, { x: 5500, y: 7500 }, { x: 11500, y: -9500 }]; scatter(s, 'feld', 6, 2200, 3600, [{ ...st, r: 2600 }, ...K.map((k) => ({ ...k, r: 1800 }))]); scatter(s, 'wolke', 2, 2600, 3500, [{ ...st, r: 2600 }]); s.deploy(st.x, st.y, a);
    K.forEach((k, i) => { const w = s.add('wrack', 'frei', `Xenon-Wrack ${['A', 'B', 'C'][i]}`, k.x, k.y, { tag: `kern${i}`, ang: s.r() * 6.28 }); w.cls = { ...CLASSES.wrack, name: `Xenon-Wrack ${['A', 'B', 'C'][i]}`, kind: 'Korvette der Xenon, seit vierzig Jahren tot', side: 'xenon', art: 'p', L: 470, w: 0.16, hl: 0.494, text: 'Hier steckt ein Speicherkern' }; known4(s, w, 3, 0); });
    const P = (n: string, c: { x: number; y: number }, r: number, f: number): void => { patrol(s, 'xenonp', n, loopAt(s, c, r), f); }; P('Xenon P-71', { x: -1500, y: 5500 }, 5000, 0); P('Xenon P-19', { x: 8500, y: -3000 }, 4600, 2); if (s.level >= 3) P('Xenon P-08', { x: 2000, y: -11000 }, 5600, 1); if (s.level >= 5) P('Xenon P-44', { x: -9000, y: -4000 }, 5200, 3);
    s.add('xenonk', 'heg', 'Xenon K', K[2].x + 2300, K[2].y - 1500, { tag: 'k stur', role: 'dock', ang: 2.3 }); known4(s, s.tagged('k stur')!, 2, 900); s.goals = [{ text: 'Speicherkerne bergen: 0 von 3', done: false }, { text: 'Zum Treffpunkt zurückkehren', done: false }]; s.flags.ex = st.x; s.flags.ey = st.y;
  },
  tick(s) {
    once(s, 'los', s.t > 2, () => s.say('tevka', 'Die drei Wracks sind eingezeichnet. Lasst die Schilde unten, dann könnt ihr fahren, so schnell ihr wollt.')); const X = s.tagged('k stur')!, n = [0, 1, 2].filter((i) => s.flags[`kern${i}`]).length;
    // Kern ausbauen: langsam am Wrack bleiben, die Uhr läuft in der Regie
    if (!s.regie.work) for (let i = 0; i < 3; i++) { const w = s.tagged(`kern${i}`)!, q = nearest(s, w); if (s.flags[`kern${i}`] || !q || q.d > 1500 || speedOf(q.u) > 75) continue; s.say('maschine', 'Der Arbeitstrupp ist drüben. 25 Sekunden, bleibt in der Nähe.'); s.regie.work = { find: { id: w.id, kind: 'vorrat', state: 'arbeit', checked: true, look: 0 }, text: 'Speicherkern ausbauen', t: 0, max: 25, far: false, done: (z) => { z.flags[`kern${i}`] = 1; z.say('maschine', ['Kern ist an Bord. Er wiegt so viel wie drei Leute und brummt.', 'Der zweite Kern ist da. Auf dem Gehäuse sind Kratzer, von innen.', 'Dritter Kern gesichert. Jetzt haben wir alle.'][[0, 1, 2].filter((k) => z.flags[`kern${k}`]).length - 1], true); } }; break; }
    s.goals[0].text = `Speicherkerne bergen: ${n} von 3`; if (n === 3) { goal(s, 0); s.flags.ausgang = 1; }
    // der K erwacht: durch Alarm in seiner Nähe, oder sobald der letzte Kern fehlt
    const wake = X.taken > 0 || n === 3 || [...s.tracks.values()].some((k) => s.t - k.t < 3 && dist(k, X) < 9500); once(s, 'wach', wake && !X.dead, () => { s.say('funk', 'Der K bekommt Strom. Ein Deck nach dem anderen. In vierzig Sekunden fährt er.', true); }); if (since(s, 'wach') > 40) once(s, 'faehrt', !X.dead, () => { X.role = 'runde'; X.loop = loopAt(s, { x: -2000, y: 4000 }, 9000); X.leg = 0; if (X.mood === 'dock') { X.mood = 'runde'; X.lever = 2; X.to = X.loop[0]; } s.say('steuer', 'Er dreht sich zu uns. Zeit zu gehen.', true); }); else if (!s.flags.faehrt) { X.lever = 0; X.to = null; X.mood = 'dock'; X.battle = false; X.target = null; }
    if (X.dead) once(s, 'kweg', true, () => s.say('sae', 'Ihr habt den K erledigt? Davon hat niemand etwas gesagt. Darf ich ihn haben?')); if (n === 3) { const L = lead(s); if (Math.hypot(L.x - s.flags.ex, L.y - s.flags.ey) < 1900) { goal(s, 1); s.end(true, 'zurück'); } }
  },
};

export const NEST: MissionDef = {
  id: 'nest', nr: 9, folk: 'khaak', name: 'Das Nest im Eis', place: 'Eisgürtel um Vhal', ships: 3, sky: 'eis', minutes: 11, finds: 0, quiet: 60, goal: 'Das Brutschiff der Kha’ak zerstören',
  teaser: 'Kha’ak bemerken Bewegung. Wer steht oder mit dem Eis treibt, ist für sie nicht da, auch mit Schilden.',
  brief: [
    { who: 'tevka', text: 'Im Eis von Vhal sitzt ein Brutschiff der Kha’ak, 1.900 Meter. Es liegt fest. Das Problem sind die Korvetten davor und alles, was in ihm schlüpft.' },
    { who: 'sae', pic: 'sae-ungeduldig', text: 'Ich habe ihre Augen untersucht. Also, das, was sie statt Augen haben. Sie bemerken Bewegung, sonst nichts. Kein Antrieb, kein Strom, nicht einmal ein Scan. Aber wehe, etwas ist schnell.' },
    { who: 'kerra', pic: 'kerra-ernst', text: 'Dann kommt langsam. Lasst euch vom Eis hintragen, stellt die Schilde vorher hoch, und schießt alle zugleich. Eine zweite Gelegenheit gibt euch das Ding nicht.' },
  ],
  win: [{ who: 'kerra', pic: 'kerra-stolz', text: 'Es brennt. Man sieht es bis hierher, ein violetter Fleck im Eis. Gut gemacht.' }, { who: 'sae', pic: 'sae-ungeduldig', text: 'Habt ihr einen Splitter mitgebracht? Einen kleinen? Nein? Dann fahrt noch mal hin.' }], lose: [{ who: 'tevka', text: 'Das Nest steht noch, und jetzt schwärmt es. Zieht die Schiffe ab.' }],
  tips: ['Langsam ist unsichtbar: Bei 30 Metern je Sekunde bemerken sie dich erst auf gut zwei Kilometer.', 'Im Eisfeld bremsen: Dann treibt dein Schiff mit dem Eis und fällt nicht auf.', 'Schilde, Geschütze und Scans sind hier harmlos. Mach dich also vorher bereit.', 'Flimmert es hinter dir, springt gleich eine Korvette dorthin. Bündle den Schild auf das Heck oder dreh dich.'],
  stars: ['Das Brutschiff zerstören', '... und vor dem ersten Schuss nie sicher bemerkt werden', '... und kein eigenes Schiff verlieren'], rate: (s) => [surprise(s), s.losses === 0],
  fails: { verloren: 'Alle deine Schiffe wurden zerstört' },
  setup(s) {
    s.H = 18000; const N = { x: 7500, y: -7000 }, st = { x: -9500, y: 9000 }; s.zone('feld', N.x - 600, N.y + 500, 3900, true); s.zone('feld', 700, 200, 3300, true); s.zone('feld', -3800, 7600, 2700, true); scatter(s, 'feld', 3, 2300, 3300, [{ ...st, r: 2600 }], true); s.deploy(st.x, st.y, -0.75);
    s.add('brut', 'heg', 'Brutschiff', N.x, N.y, { tag: 'brut stur', role: 'liegt', mood: 'liegt', ang: 0.6 }); const w = (n: string, c: { x: number; y: number }, r: number, f: number): void => { patrol(s, 'kristall', n, loopAt(s, c, r), f).lever = 1; }; w('Kristall Eins', N, 4300, 0); w('Kristall Zwei', { x: 3500, y: -1500 }, 5200, 2); w('Kristall Drei', N, 6200, 1); if (s.level >= 2) w('Kristall Vier', { x: -3000, y: 3000 }, 5600, 3); if (s.level >= 3) w('Kristall Fünf', N, 5200, 2); if (s.level >= 4) w('Kristall Sechs', { x: 3500, y: -1500 }, 7000, 0); if (s.level >= 5) w('Kristall Sieben', N, 4000, 3);
    s.goals = [{ text: 'Das Brutschiff finden und zerstören', done: false }]; for (const z of s.zones) { z.vx = 0; z.vy = 0; }
  },
  tick(s, dt) {
    markFirst(s); const B = s.tagged('brut stur')!; once(s, 'los', s.t > 2, () => s.say('funk', 'Ich empfange nur Knistern. Im Nordosten ist es am stärksten.'));
    once(s, 'nah', (s.contacts.get(B.id)?.k ?? 0) >= 3, () => s.say('funk', 'Das ist es. Es atmet. Alle vier Sekunden wird das Knistern stärker und wieder schwächer.', true)); if (B.dead) { once(s, 'fertig', true, () => goal(s, 0)); if (since(s, 'fertig') > 6) s.end(true, 'zerstört'); return; }
    // ist es wach, schickt es Schwärme: höchstens zwei zugleich
    if (s.tracks.size && B.battle) { s.flags.brut = (s.flags.brut || 12) - dt; if (s.flags.brut <= 0) { s.flags.brut = 80 - s.level * 9; if (s.units.filter((u) => u.cls.id === 'staffel' && !u.dead && !u.gone).length < (s.level >= 4 ? 3 : s.level >= 2 ? 2 : 1)) { s.launch(B, 'Kha’ak-Schwarm'); once(s, 'schwarm', true, () => s.say('steuer', 'Aus dem Nest löst sich etwas. Vier Punkte, und sie sind schnell!', true)); } } }
    if (s.outcome == null && !armedOwn(s).length) s.end(false, 'verloren');
  },
};

/** Kantors Schiffe, bis sie sich verraten: Wracks auf der Karte */
const GANG: [ClassId, string][] = [['rate', 'Letzte Rate'], ['kanone', 'Kanonenboot Schuldschein'], ['kanone', 'Kanonenboot Mahnung'], ['traeger', 'Schuldturm']];
const called = (u: Unit): string => (u.cls.id === 'rate' ? 'die Letzte Rate' : u.cls.id === 'traeger' ? 'der Schuldturm, Kantors Träger' : `das ${u.name}`);
/** aus dem vermeintlichen Wrack wird ein Schiff */
function unmask(s: Sim, w: Unit, wake: boolean): Unit {
  const [c, name] = GANG[Number(w.tag.slice(5))], q = s.add(c, 'heg', name, w.x, w.y, { ang: w.ang, tag: `bande ${w.tag.slice(5)}`, role: 'wache', mood: 'liegt' }); w.gone = true; s.contacts.delete(w.id); known4(s, q, 4, 0); if (wake) { q.battle = true; q.boost = true; q.alerted = true; q.ready = 0.5; q.mood = 'horcht'; q.role = 'wache'; } return q;
}
export const ZOLL: MissionDef = {
  id: 'zoll', nr: 10, folk: 'pirat', name: 'Kantors Zollgebiet', place: 'Schiffsfriedhof im Glutsee', ships: 2, sky: 'glut', minutes: 9, finds: 0, quiet: 60, goal: 'Bo Kantor und seine Bande unter den Wracks finden und besiegen',
  teaser: 'Zehn Wracks, und einige davon sind keine. Piraten stellen sich tot, bis du nah genug bist.',
  brief: [
    { who: 'dravo', text: 'Dravo hier. Vier Frachter in einem Monat, alle an derselben Stelle, alle mit leerem Laderaum. Die Leute sagen, die Wracks dort schießen.' },
    { who: 'tevka', text: 'Das ist Bo Kantors Bande. Antrieb aus, Lichter aus, und dann warten sie zwischen echten Wracks. Aus der Nähe erkennt man es. Aus der Nähe ist es aber zu spät.' },
    { who: 'kerra', pic: 'kerra-kuehl', text: 'Ihr habt vier Sonden und Geduld. Findet heraus, welche Wracks lügen, und dann schießt ihr zuerst.' },
  ],
  win: [{ who: 'dravo', text: 'Der Weg ist frei? Dann fahre ich morgen als Erster durch. Mit Hupe.' }, { who: 'kerra', pic: 'kerra-zufrieden', text: 'Kantor wird erzählen, ihr wärt zwölf Schiffe gewesen. Lasst ihn.' }], lose: [{ who: 'dravo', text: 'Jetzt schießen dort schon zwei Wracks mehr. Kommt nach Hause.' }],
  tips: ['Eine Sonde neben einem Wrack zeigt, ob an Bord noch Strom ist. Ein Scan zeigt es auf elf Kilometer, weckt aber alle.', 'Näher als zweieinhalb Kilometer schießen sie zuerst.', 'Fliegt eines ihrer Schiffe auf, wachen die anderen auf.', 'Steht es schlecht für Kantor, macht er dir ein Angebot.'],
  stars: ['Die Bande besiegen oder zur Aufgabe bringen', '... und in keinen Hinterhalt geraten', '... und kein eigenes Schiff verlieren'], rate: (s) => [!s.flags.falle, s.losses === 0],
  fails: { verloren: 'Alle deine Schiffe wurden zerstört', weg: 'Kantor ist mit seiner Bande entkommen' },
  setup(s) {
    s.H = 18500; s.probesLeft = 4; const st = { x: -13500, y: 12500 }; scatter(s, 'feld', 5, 2200, 3400, [{ ...st, r: 2600 }]); scatter(s, 'wolke', 2, 2500, 3400, [{ ...st, r: 2600 }]); s.deploy(st.x, st.y, -0.75); const n = Math.min(4, 2 + Math.floor(s.level / 2)), P: { x: number; y: number }[] = [];
    for (let i = 0; i < 10; i++) for (let k = 0; k < 90; k++) { const q = polar(s.r() * 6.28, Math.sqrt(s.r()) * s.H * 0.82, { x: 1500, y: -1500 }); if (Math.max(Math.abs(q.x), Math.abs(q.y)) > s.H * 0.93 || dist(q, st) < 6500 || P.some((p) => dist(p, q) < 4300)) continue; P.push(q); break; }
    P.forEach((q, i) => { const fake = i < n, w = s.add('wrack', 'frei', 'Altes Wrack', q.x, q.y, { ang: s.r() * 6.28, tag: fake ? `lauer${i}` : 'echt' }), c = CLASSES[GANG[Math.min(3, i)][0]]; w.cls = fake ? { ...CLASSES.wrack, side: c.side, art: c.art, L: c.L, w: c.w, hl: c.hl } : { ...CLASSES.wrack, art: `wrack-frachter-${1 + (i % 5)}` }; s.contacts.set(w.id, { id: w.id, k: 2, x: q.x + (s.r() - 0.5) * 900, y: q.y + (s.r() - 0.5) * 900, vx: 0, vy: 0, ang: w.ang, err: 500, at: -9, now: true }); });
    s.flags.n = n; s.goals = [{ text: `Kantors Schiffe besiegen: 0 von ${n}`, done: false }];
  },
  tick(s, dt) {
    { const T = s.units.find((u) => u.cls.id === 'traeger'); if (T && !T.beaten && T.mood === 'kampf') { s.flags.boote = (s.flags.boote || 14) - dt; if (s.flags.boote <= 0) { s.flags.boote = 90; if (!s.units.some((u) => u.cls.id === 'staffel' && !u.dead && !u.gone)) { s.launch(T, 'Raketenboote'); once(s, 'start4', true, () => s.say('steuer', 'Der Träger startet Raketenboote. Jedes hat einen Torpedo.', true)); } } } }
    once(s, 'los', s.t > 2, () => s.say('funk', `Zehn Wracks auf der Karte. Tevka sagt, ${s.flags.n} davon sind Kantors Schiffe. Von hier sehen alle gleich aus.`)); const L = s.units.filter((u) => u.tag.startsWith('lauer') && !u.gone), G = s.units.filter((u) => u.tag.startsWith('bande')), loud = G.some((q) => q.mood === 'kampf' || q.taken > 0 || q.dead);
    for (const w of L) {
      const q = nearest(s, w), k = s.contacts.get(w.id)?.k ?? 0; if (q && q.d < 2300) { const u = unmask(s, w, true); s.tracks.set(q.u.id, { x: q.u.x, y: q.u.y, vx: q.u.vx, vy: q.u.vy, t: s.t }); s.flags.falle = 1; s.alarms++; s.say('steuer', `Das Wrack dreht sich! Das ist ${called(u)}, und sie haben auf uns gewartet!`, true); }
      else if (k >= 4) { const u = unmask(s, w, false); s.say('funk', `Kein Wrack. An Bord ist Strom, und jemand kocht. Das ist ${called(u)}. Sie wissen nicht, dass wir es wissen.`, true); }
    }
    once(s, 'wecken', loud, () => s.say('kantor', 'Aufwachen, Jungs, Kundschaft! Lichter an und Hände an die Rohre!', true)); if (since(s, 'wecken') > 5 && L.length) { for (const w of L) unmask(s, w, true); }
    const out = G.filter((q) => q.beaten === 'entkommen').length, won = G.filter((q) => q.beaten && q.beaten !== 'entkommen').length, R = G.find((q) => q.cls.id === 'rate'); s.goals[0].text = `Kantors Schiffe besiegen: ${won} von ${s.flags.n}`;
    if (R && !R.beaten && !R.dead && (R.hull < R.hullMax * 0.5 || (won >= 1 && R.hull < R.hullMax * 0.75))) once(s, 'angebot', true, () => s.ask({ who: 'kantor', text: 'Moment, Moment! Neunzehn Mann und ein Hund. Ich mache euch ein Angebot: Wir verschwinden aus diesem Raum, für immer, und lassen euch die Beute vom letzten Monat da.', opts: [
      { label: '„Ladung raus und dann weg mit euch.“', sub: 'Einsatz geschafft. Kantor hält sich daran, sagt er', go: (z) => { z.flags.beute = 1; for (const q of z.units) if (q.tag.startsWith('bande') && !q.beaten) { q.beaten = 'ergeben'; q.mood = 'ergeben'; q.lever = 0; q.battle = false; } z.say('kantor', 'Mit euch kann man Geschäfte machen. Der Hund bedankt sich auch.'); } },
      { label: '„Alle Schiffe, Maschinen aus. Ihr kommt mit.“', sub: 'Die Letzte Rate gibt auf, die anderen kämpfen weiter', go: (z) => { if (z.r() < 0.55) { R.beaten = 'ergeben'; R.mood = 'ergeben'; R.lever = 0; R.battle = false; z.say('kantor', 'Gut, gut, nicht schießen. Nehmt, was ihr tragen könnt. Den Hund behalte ich.'); } else { z.say('kantor', 'Schade. Jungs, das Angebot ist vom Tisch!', true); } } },
      { label: 'Nicht antworten', go: (z) => z.say('kantor', 'Unhöflich. Zielt auf die Kanten, das Schiff lässt sich noch verkaufen.') }] }));
    if (won + out >= s.flags.n) { once(s, 'fertig', true, () => { if (won > out) goal(s, 0); }); if (since(s, 'fertig') > 5) s.end(won > out, won > out ? 'fertig' : 'weg'); }
  },
};

