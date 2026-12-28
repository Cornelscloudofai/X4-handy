/**
 * „Stille Fahrt“: die Einsätze. Jeder hat einen eigenen Schauplatz, ein eigenes Ziel, eine Besprechung und Ereignisse unterwegs.
 * Alles hier ist Regelwerk und Text; Bild und Ton liegen woanders.
 */
import { clamp } from '../common';
import { KERNE, NEST, ZOLL } from './fremde';
import type { Folk } from './ships';
import { dist, type P2, type Sim, type Unit, type Who } from './sim';

export type MissionId = 'horchposten' | 'versorger' | 'geleitzug' | 'keinschuss' | 'heimweg' | 'urmeter' | 'jagd' | 'kerne' | 'nest' | 'zoll' | 'lage';
export type SkyId = 'eis' | 'mond' | 'riese' | 'schleier' | 'glut' | 'ring' | 'tief';
/** Satz einer Besprechung: wer spricht, mit welchem Bild (src/assets/story, ohne Endung) */
export interface Line { who: Who; pic?: string; text: string }
export interface MissionDef {
  id: MissionId; nr: number; /** fremdes Volk statt der Hegemonie */ folk?: Folk; name: string; place: string; /** so viele eigene Schiffe höchstens */ ships: 1 | 2 | 3; sky: SkyId; minutes: number; /** Fundstellen schon zu Beginn; bis zu dieser Zeit (s) keine weiteren Ereignisse */ finds: number; quiet: number; /** Felder und Wolken stehen still */ still?: boolean; /** eine Zeile in der Liste */ teaser: string; goal: string;
  brief: Line[]; win: Line[]; lose: Line[]; tips: string[]; stars: [string, string, string]; /** Bedingungen für den 2. und 3. Stern */ rate: (s: Sim) => [boolean, boolean];
  /** Einführung: Schritte, die nacheinander als eine Zeile erscheinen */ guide?: { text: string; ok: (s: Sim) => boolean }[];
  /** Wege, wie der Einsatz scheitern kann, in einem Satz */ fails: Record<string, string>; setup: (s: Sim) => void; tick: (s: Sim, dt: number) => void;
}

export const once = (s: Sim, key: string, when: boolean, go: () => void): void => { if (when && !s.flags[key]) { s.flags[key] = s.t || 0.01; go(); } };
export const since = (s: Sim, key: string): number => (s.flags[key] ? s.t - s.flags[key] : -1);
export const polar = (a: number, r: number, c: P2 = { x: 0, y: 0 }): P2 => ({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r });
export const loopAt = (s: Sim, c: P2, r: number, a0 = s.r() * 6.28, n = 4): P2[] => Array.from({ length: n }, (_, i) => { const q = polar(a0 + (i * 2 * Math.PI) / n, r, c); q.x = clamp(q.x, -s.H * 0.96, s.H * 0.96); q.y = clamp(q.y, -s.H * 0.96, s.H * 0.96); s.clear(q, 900); return q; });
/** Wachboot oder Schiff auf fester Runde */
export function patrol(s: Sim, cls: 'wachboot' | 'korvette' | 'fregatte' | 'xenonp' | 'kristall' | 'kanone', name: string, loop: P2[], from = 0): Unit { const q = s.add(cls, 'heg', name, loop[from].x, loop[from].y, { role: 'runde', loop, leg: (from + 1) % loop.length, lever: 2 }); q.to = loop[q.leg]; q.ang = Math.atan2(q.to.y - q.y, q.to.x - q.x); return q; }
/** Felder und Wolken zufällig verteilen, mit Abstand zu bestimmten Orten */
export function scatter(s: Sim, kind: 'feld' | 'wolke', n: number, r0: number, r1: number, free: { x: number; y: number; r: number }[], ice = false): void { for (let i = 0; i < n; i++) for (let k = 0; k < 60; k++) { const r = r0 + s.r() * (r1 - r0), x = (s.r() * 2 - 1) * s.H * 0.86, y = (s.r() * 2 - 1) * s.H * 0.86; if (s.zones.every((q) => Math.hypot(q.x - x, q.y - y) > q.r + r + 500) && free.every((q) => Math.hypot(q.x - x, q.y - y) > q.r + r * 0.4)) { s.zone(kind, x, y, r, ice); break; } } }
export const goal = (s: Sim, i: number, done = true): void => { if (s.goals[i] && !s.goals[i].done) { s.goals[i].done = done; s.events.push({ t: 'ziel', text: s.goals[i].text }); } };
/** erster Schuss, ohne vorher sicher bemerkt worden zu sein */
export const markFirst = (s: Sim): void => once(s, 'ersterSchuss', s.fired, () => { s.flags.vorher = s.alarms ? 1 : 0; });
export const surprise = (s: Sim): boolean => !!s.flags.ersterSchuss && !s.flags.vorher;
export const hullOf = (s: Sim): number => { const L = s.units.filter((u) => u.side === 'own' && u.cls.id !== 'koeder' && u.cls.id !== 'frachter'); return L.reduce((a, u) => a + (u.dead ? 0 : u.hull / u.hullMax), 0) / (L.length || 1); };
export const lead = (s: Sim): Unit => s.own[0] ?? s.units[0];

const HORCH: MissionDef = {
  id: 'horchposten', nr: 1, name: 'Horchposten', place: 'Eisfelder im Schweigenden Band', ships: 1, sky: 'eis', minutes: 6, finds: 1, quiet: 70, still: true, goal: 'Den Horchposten zerstören und unbemerkt verschwinden',
  teaser: 'Einführung. Ein unbemannter Posten fängt jedes Signal im Umkreis auf. Schleiche dich an und schalte ihn aus.',
  brief: [
    { who: 'tevka', text: 'Ich habe ihn endlich gefunden! Das ist ein Horchposten der Hegemonie, der steht unbemannt mitten im Eis und meldet jeden Antrieb, der im Schweigenden Band anspringt.' },
    { who: 'kerra', pic: 'kerra-ruhig', text: 'Solange das Ding da steht, wissen die über jedes unserer Schiffe Bescheid. Fahrt bitte hin und schaltet es aus. Und seht zu, dass ihr weg seid, bevor jemand nachschaut.' },
    { who: 'tevka', text: 'Rechnet mit einem Wachboot. Es dreht dort seine Runden und schickt alle paar Minuten einen Scan los. Haltet euch im Eis, dort seid ihr schwerer zu bemerken.' },
  ],
  win: [{ who: 'tevka', text: 'Von dem Horchposten kommt nichts mehr. Das habt ihr richtig gut gemacht!' }, { who: 'kerra', pic: 'kerra-zufrieden', text: 'Schön, dann haben wir jetzt ein bisschen Ruhe. Mich würde ja interessieren, was die da draußen eigentlich beschützen wollten.' }],
  lose: [{ who: 'kerra', pic: 'kerra-ernst', text: 'Der Posten steht noch, und jetzt wissen sie auch noch, dass wir ihn suchen. Lasst euch beim nächsten Mal bitte mehr Zeit.' }],
  tips: ['Der Ring um dein Schiff zeigt, wie weit man euch bemerken kann. Je schneller ihr fahrt, desto größer wird er.', 'Im Eisfeld ist euer Signal nur halb so stark. Bei voller Fahrt schlagen dort aber Brocken an den Rumpf, und das Signal davon reicht weit.', 'Schraffierte Flächen auf der Karte liegen im Schatten eines Mondes, eines Felds oder einer Wolke. Dort seht ihr nichts, und von dort sieht euch niemand.'],
  stars: ['Den Horchposten zerstören und entkommen', '... und vor dem ersten Schuss nie sicher bemerkt werden', '... und mindestens 85 % Rumpf behalten'], rate: (s) => [surprise(s), hullOf(s) >= 0.85],
  fails: { verloren: 'Dein Schiff wurde zerstört' },
  guide: [
    { text: 'Tippe auf die Karte: Dein Schiff fährt dorthin', ok: (s) => !!lead(s).to || s.t > 40 },
    { text: 'Tippe unten links auf die Geschwindigkeit, um die Fahrstufe zu wählen. Der Ring zeigt, wie weit man dich bemerken kann', ok: (s) => s.t > 26 },
    { text: 'Finger kurz auf die Karte halten, dann ziehen: Dein Schiff folgt der Linie', ok: (s) => lead(s).route.length > 1 || s.t > 75 },
    { text: 'Fahrt durch das Eisfeld auf das Signal zu. Tippe es an, um es zu beobachten', ok: (s) => [...s.contacts.values()].some((c) => c.k >= 3 && s.get(c.id)?.tag === 'posten') },
    { text: 'Der Horchposten ist erkannt. Tippe rechts auf „Angreifen“, wenn du nah genug bist', ok: (s) => lead(s).target != null || s.fired },
    { text: 'Schilde und Geschütze fahren hoch, das dauert einige Sekunden. Dann feuert dein Schiff von selbst', ok: (s) => s.fired },
  ],
  setup(s) {
    s.H = 15000; const post = { x: 6200, y: -6400 }; s.zone('feld', -4300, 2100, 3500, true); s.zone('feld', 1500, -3300, 3000, true); s.zone('feld', 9700, 2600, 2900, true); s.zone('feld', -9300, -7600, 3100, true); s.zone('wolke', 2600, 9400, 3300); s.zone('wolke', -2400, -11000, 2600);
    s.deploy(-10800, 9200, -0.8); s.add('boje', 'heg', 'Horchposten', post.x, post.y, { tag: 'posten', ang: 0.4 });
    patrol(s, 'wachboot', 'Wachboot Lot', loopAt(s, post, 5200, 0.4), 0); if (s.level >= 3) patrol(s, 'wachboot', 'Wachboot Pegel', loopAt(s, { x: -1500, y: -1000 }, 7600, 1.2), 1); if (s.level >= 4) patrol(s, 'korvette', 'Korvette Winkelmaß', loopAt(s, post, 3000, 2), 2);
    s.goals = [{ text: 'Horchposten zerstören', done: false }, { text: 'Entkommen: 25 Sekunden lang nicht bemerkt werden', done: false }]; s.contacts.set(s.tagged('posten')!.id, { id: s.tagged('posten')!.id, k: 1, x: post.x + 900, y: post.y - 700, vx: 0, vy: 0, ang: 0, err: 1800, at: 0, now: false });
  },
  tick(s, dt) {
    markFirst(s); once(s, 'los', s.t > 2, () => s.say('funk', 'Antrieb ist aus. Der Horchposten liegt nordöstlich von uns. Die genaue Lage kenne ich noch nicht.'));
    const P = s.tagged('posten')!; once(s, 'nah', dist(P, lead(s)) < 7500 && !s.fired, () => s.say('steuer', 'Wir kommen in Reichweite. Ab hier höchstens schleichen. Der Posten bemerkt uns aus doppelter Entfernung wie ein Schiff.'));
    once(s, 'tot', P.dead, () => { goal(s, 0); s.say('funk', 'Der Horchposten ist zerstört. Das Mündungsfeuer war weit zu sehen, das Wachboot kommt sicher her. Weg von hier!', true); });
    if (P.dead) { const hot = s.foes.some((q) => q.hears.size > 0) || s.own.some((u) => u.flash > 0); s.flags.still = hot ? 0 : (s.flags.still ?? 0) + dt; if (s.flags.still > 25 || !s.foes.length) { goal(s, 1); s.end(true, 'entkommen'); } }
  },
};

const VERSORGER: MissionDef = {
  id: 'versorger', nr: 2, name: 'Der Versorger', place: 'Beim toten Mond Karg', ships: 1, sky: 'mond', minutes: 9, finds: 2, quiet: 30, goal: 'Die Fregatte Senkblei besiegen, bevor sie aufgetankt abfährt',
  teaser: 'Die Fregatte Senkblei wartet mit kaltem Antrieb auf Treibstoff. Ihr Versorger sendet ein starkes Signal. Folge ihm, er führt dich zu ihr.',
  brief: [
    { who: 'kerra', pic: 'kerra-nachdenklich', text: 'Es geht um die Fregatte Senkblei. Die hat letzten Monat zwei Frachter der Familie Tkr gekapert, und jetzt liegt sie irgendwo beim Mond Karg und wartet auf Treibstoff. Nehmt sie bitte ernst, das Schiff ist 420 Meter lang.' },
    { who: 'sae', pic: 'sae-ungeduldig', text: 'Die Senkblei selbst findet ihr nicht, die hat ihren Antrieb aus. Aber irgendwer muss ihr ja den Treibstoff bringen, und so einen Versorger bemerkt man auf dreißig Kilometer. Fahrt dem einfach hinterher.' },
    { who: 'tevka', text: 'Und wartet am besten, bis sie tankt. Dann laufen bei ihr die Pumpen, das empfängt sogar ein Kind, und die Schilde muss sie dafür auch herunterfahren.' },
  ],
  win: [{ who: 'sae', pic: 'sae-ungeduldig', text: 'Die Senkblei! Wisst ihr, was allein ihre Bugrohre wert sind?' }, { who: 'kerra', pic: 'kerra-stolz', text: 'Lass sie doch erst mal nach Hause kommen, Sae. … Das war sehr gute Arbeit. Und jetzt wissen wir, dass die ohne ihre Versorger nicht weit kommen.' }],
  lose: [{ who: 'kerra', pic: 'kerra-kuehl', text: 'Jetzt ist sie weg, und zwar mit vollen Tanks. Na gut, irgendwann muss sie wieder tanken, und dann sind wir da.' }],
  tips: ['Der Versorger kommt vom Rand der Karte. Bleibt außerhalb seiner Reichweite und folgt ihm.', 'Wer die Senkblei überrascht, schaltet mit dem ersten Treffer ein Bauteil aus. Welches, legst du unter „Waffen“ fest.', 'Lädt sie ihre Bugkanonen, wartet ab, bis das rote Zielfeld feststeht. Erst dann ausweichen, oder den Schild auf ihre Seite bündeln.'],
  stars: ['Die Senkblei besiegen', '... und vor dem ersten Schuss nie sicher bemerkt werden', '... und auch den Versorger aufhalten'], rate: (s) => [surprise(s), !!s.tagged('tank')?.beaten && s.tagged('tank')!.beaten !== 'entkommen'],
  fails: { verloren: 'Dein Schiff wurde zerstört', weg: 'Die Senkblei ist aufgetankt abgefahren', flucht: 'Die Senkblei ist beschädigt entkommen' },
  setup(s) {
    s.H = 22000; const a = s.r() * 6.28, M = polar(a, 4200); s.zone('mond', M.x, M.y, 3300); const m = a + 2.2 + s.r() * 1.4, meet = polar(m, 13500);
    s.zone('feld', meet.x + Math.cos(m) * 2600, meet.y + Math.sin(m) * 2600, 3300); const start = polar(m + Math.PI + (s.r() - 0.5) * 0.8, 14500), side = m + (s.r() < 0.5 ? 1 : -1) * (1.3 + s.r() * 0.4);
    scatter(s, 'feld', 6, 2100, 3700, [{ ...start, r: 2500 }, { ...meet, r: 2600 }]); scatter(s, 'wolke', 3, 2500, 3800, [{ ...start, r: 2500 }, { ...meet, r: 3000 }]);
    s.deploy(start.x, start.y, Math.atan2(-start.y, -start.x)); s.add('fregatte', 'heg', 'Senkblei', meet.x, meet.y, { tag: 'senk', role: 'wache', ang: m + Math.PI / 2 });
    const from = polar(side, s.H * 1.03); s.clear(from, 900); const T = s.add('versorger', 'heg', 'Versorger Elle-7', from.x, from.y, { tag: 'tank', role: 'faehrt', lever: 3, ang: Math.atan2(meet.y - from.y, meet.x - from.x) }); T.to = { ...meet }; T.loop = [];
    patrol(s, 'wachboot', 'Wachboot Lot', loopAt(s, meet, 6500), 0); if (s.level >= 3) patrol(s, 'wachboot', 'Wachboot Pegel', loopAt(s, { x: 0, y: 0 }, 9000), 1); if (s.level >= 5) patrol(s, 'korvette', 'Korvette Winkelmaß', loopAt(s, meet, 4500), 2);
    for (let i = 0; i < 2; i++) { const b = s.r() * 6.28, F = s.add('frachter', 'frei', ['Frachter Morgenwind', 'Frachter Ohm'][i], Math.cos(b) * s.H, Math.sin(b) * s.H, { role: 'faehrt', mood: 'faehrt', lever: 3 }); F.to = polar(b + Math.PI + (s.r() - 0.5), s.H * 1.4); s.clear(F, 900); }
    const w = polar(m + Math.PI / 2, 9000); s.clear(w, 1500); s.add('wrack', 'frei', 'Altes Wrack', w.x, w.y);
    s.goals = [{ text: 'Senkblei besiegen', done: false }, { text: 'Versorger aufhalten (zusätzlich)', done: false }]; s.flags.tx = meet.x; s.flags.ty = meet.y;
  },
  tick(s, dt) {
    markFirst(s); const S = s.tagged('senk')!, T = s.tagged('tank')!, seen = (u: Unit): boolean => (s.contacts.get(u.id)?.k ?? 0) >= 2, FUEL = [0, 500, 440, 390, 340, 300][s.level];
    once(s, 'los', s.t > 2, () => s.say('funk', 'Antrieb ist aus, ich suche nach Signalen. Der Versorger muss bald in den Raum einfahren.'));
    if (T.mood === 'faehrt' && !T.beaten && !s.flags.tankt && !T.loop.length && dist(T, S) < 420 && !S.dead) { s.flags.tankt = s.t; T.vx = T.vy = 0; T.x = S.x - Math.sin(S.ang) * 330; T.y = S.y + Math.cos(S.ang) * 330; T.ang = S.ang; s.go(T, 'tankt', null, 0); if (S.mood === 'wache') { s.go(S, 'tankt', null, 0); S.role = 'tankt'; } if (seen(T)) s.say('funk', 'Der Versorger hat angehalten, und Pumpen laufen. Sie tanken. Eine bessere Gelegenheit kommt nicht.', true); }
    if (s.flags.tankt && T.mood === 'tankt' && (S.mood === 'kampf' || S.mood === 'sucht' || S.beaten || since(s, 'tankt') > FUEL)) { const a = Math.atan2(T.y, T.x); T.loop = [polar(a, s.H * 1.5)]; T.leg = 0; T.tag = 'tank'; s.go(T, 'faehrt', T.loop[0], 3); }
    once(s, 'voll', since(s, 'tankt') > FUEL && !S.beaten && (S.mood === 'tankt' || S.mood === 'wache'), () => { S.role = 'faehrt'; const a = Math.atan2(S.y, S.x) + 1.1; S.loop = [polar(a, s.H * 1.5)]; S.leg = 0; s.go(S, 'faehrt', S.loop[0], 2); if (seen(S)) s.say('funk', 'Die Senkblei ist aufgetankt und fährt ab. Das ist die letzte Gelegenheit!', true); });
    if (S.mood === 'faehrt' && Math.max(Math.abs(S.x), Math.abs(S.y)) > s.H * 1.03) { S.gone = true; s.end(false, 'weg'); }
    if (S.gone && !s.outcome) s.end(false, 'flucht');
    once(s, 'tstop', !!T.beaten && T.beaten !== 'entkommen', () => { goal(s, 1); s.say('gegner', 'Hier ist der Versorger Elle-7, bitte nicht mehr schießen! Wir sind unbewaffnet, und die Maschinen haben wir schon ausgemacht.'); });
    if (!S.dead && !S.beaten && S.hull < S.hullMax * 0.2) { S.beaten = 'ergeben'; S.mood = 'ergeben'; S.lever = 0; S.battle = false; S.to = null; s.events.push({ t: 'ergeben', id: S.id }); }
    once(s, 'besiegt', S.dead || S.beaten === 'ergeben', () => {
      goal(s, 0); if (S.dead) s.say('geschuetz', 'Die Senkblei bricht auseinander. Volltreffer.', true);
      else s.ask({ who: 'gegner', text: 'Hier ist die Fregatte Senkblei. Bei uns ist alles ausgefallen, und ich habe 212 Leute an Bord. Wir geben auf. Was wollen Sie von uns?', opts: [
        { label: '„In die Rettungskapseln, dann nehmen wir das Schiff.“', sub: 'Einsatz endet sofort', go: (z) => { z.flags.beute = 1; z.say('gegner', 'Einverstanden. Geben Sie mir zwölf Minuten, dann sind alle von Bord. Sie haben mein Wort.'); z.end(true, 'aufgegeben'); } },
        { label: '„Erst will ich euren Bordrechner.“', sub: 'Bleibe 45 Sekunden näher als 2,5 km. Bringt 600 Punkte', go: (z) => { z.flags.rechner = 0.01; z.goals.push({ text: 'Bordrechner holen: 45 Sekunden in der Nähe der Senkblei bleiben', done: false }); z.say('funk', 'Ein Boot ist unterwegs. Wir müssen in der Nähe bleiben, bis es zurück ist.'); } }] });
    });
    if (s.flags.rechner && !s.flags.daten) { if (S.dead) s.end(true, 'zerstört'); else if (dist(S, lead(s)) < 2500) s.flags.lade = (s.flags.lade ?? 0) + dt; once(s, 'daten', (s.flags.lade ?? 0) > 45, () => { goal(s, 2); s.say('funk', 'Wir haben ihre Fahrpläne. Geleitzug 14, drei Versorger, in vier Tagen.', true); }); }
    if (since(s, 'daten') > 4) s.end(true, 'aufgegeben'); if (S.dead && since(s, 'besiegt') > 5) { if (T.beaten || dist(T, lead(s)) > 14000) s.end(true, 'zerstört'); else s.flags.won = 1; }
  },
};

const GELEIT: MissionDef = {
  id: 'geleitzug', nr: 3, name: 'Geleitzug 14', place: 'Nachschubweg am Gasriesen Orm', ships: 2, sky: 'riese', minutes: 10, finds: 1, quiet: 25, goal: 'Mindestens zwei von drei Versorgern aufhalten',
  teaser: 'Drei Versorger mit Begleitschutz durchqueren den Raum. Suche dir einen Platz im Hinterhalt und halte mindestens zwei auf.',
  brief: [
    { who: 'tevka', text: 'Der Fahrplan stimmt wirklich! Das ist Geleitzug 14, drei Versorger hintereinander mit ein paar Begleitschiffen. Sie fahren von Nordwesten nach Südosten einmal quer durch den Raum, und zwar nur mit halber Fahrt.' },
    { who: 'sae', pic: 'sae-ungeduldig', text: 'So ein Versorger hält ja nichts aus. Schießt ihnen auf die Triebwerke, dann bleiben sie liegen und geben auf. Wenn ihr zwei von den dreien erwischt, reicht das schon.' },
    { who: 'kerra', pic: 'kerra-ernst', text: 'Ihr seid zu zweit. Einer kann die Begleitschiffe beschäftigen, während der andere den Nachschub aufhält. Wenn sie euch zu früh bemerken, geben die Versorger volle Fahrt.' },
  ],
  win: [{ who: 'sae', pic: 'sae-ungeduldig', text: 'Hüllenteile, Treibstoff, Munition, und das alles in Kisten, die genau aufeinanderpassen! Ich will ja nichts sagen, aber ordentlich sind die.' }, { who: 'kerra', pic: 'kerra-zufrieden', text: 'Ohne Nachschub müssen sie ihre großen Schiffe ins Dock holen. Findet heraus, in welches.' }],
  lose: [{ who: 'kerra', pic: 'kerra-kuehl', text: 'Der Nachschub ist durchgekommen. Und beim nächsten Mal schicken sie bestimmt doppelt so viele Begleitschiffe mit.' }],
  tips: ['Ein Täuschkörper sendet das Signal eines großen Schiffs. Damit lockst du die Begleitschiffe vom Geleitzug weg.', 'Torpedos aus der Tarnfahrt verraten euch nicht. Erst wenn sie fast da sind, bemerkt der Gegner sie.'],
  stars: ['Zwei von drei Versorgern aufhalten', '... und auch den dritten', '... und kein eigenes Schiff verlieren'], rate: (s) => [s.units.filter((u) => u.cls.id === 'versorger' && u.beaten && u.beaten !== 'entkommen').length >= 3, s.losses === 0],
  fails: { verloren: 'Alle deine Schiffe wurden zerstört', durch: 'Zwei Versorger sind durchgekommen' },
  setup(s) {
    s.H = 23000; s.zone('mond', 2500, 6200, 2500); s.zone('feld', -3600, 1200, 3600); s.zone('feld', 5200, -3600, 3300); s.zone('feld', 13500, 4200, 3000); s.zone('feld', -13500, 9000, 3400); s.zone('wolke', -4200, -9800, 3600); s.zone('wolke', 10500, 14500, 3400); s.zone('feld', -14800, -4200, 2500); s.zone('wolke', 15500, -9500, 3300);
    s.deploy(-5600, 12200, -0.9); const path = [{ x: -8500, y: -7600 }, { x: 700, y: -1700 }, { x: 9500, y: 700 }, { x: 25500, y: 10500 }], a = 0.6;
    const V = [0, 1, 2].map((i) => { const q = s.add('versorger', 'heg', `Versorger Elle-${11 + i}`, -20500 - i * 1500, -15500 - i * 1100, { tag: `v${i}`, role: 'faehrt', mood: 'faehrt', lever: 2, ang: a, leg: 0 }); q.loop = path.map((p) => ({ x: p.x - i * 500, y: p.y + i * 420 })); q.to = q.loop[0]; return q; });
    const esc = (cls: 'korvette' | 'fregatte' | 'wachboot', name: string, L: Unit, x: number, y: number): void => { s.add(cls, 'heg', name, L.x + x, L.y + y, { role: 'folgt', leader: L.id, slot: { x, y }, lever: 2, ang: a }); };
    esc('korvette', 'Korvette Winkelmaß', V[0], 1700, -1300); esc(s.level >= 2 ? 'korvette' : 'wachboot', s.level >= 2 ? 'Korvette Richtmaß' : 'Wachboot Lot', V[2], -900, 1700); if (s.level >= 4) esc('fregatte', 'Fregatte Setzwaage', V[1], 300, -1900); if (s.level >= 5) esc('korvette', 'Korvette Schublehre', V[1], 0, 2100);
    if (s.level >= 3) patrol(s, 'wachboot', 'Wachboot Lot', loopAt(s, { x: 6000, y: 2000 }, 8500, 1), 2);
    s.goals = [{ text: 'Zwei Versorger aufhalten', done: false }, { text: 'Den dritten aufhalten (zusätzlich)', done: false }];
  },
  tick(s) {
    markFirst(s); const V = s.units.filter((u) => u.cls.id === 'versorger'), stop = V.filter((u) => u.beaten && u.beaten !== 'entkommen').length, out = V.filter((u) => u.beaten === 'entkommen').length;
    once(s, 'los', s.t > 2, () => s.say('tevka', 'Der Geleitzug kommt aus Nordwesten und fährt durch die Mitte des Raums. Ihr habt etwa drei Minuten, um euch einen Platz zu suchen.'));
    once(s, 'alarm', s.alarms > 0 || s.fired, () => { for (const u of V) u.tag += ' eilig'; for (const u of V) if (!u.beaten) u.lever = 3; s.say('stimme', 'Geleitzug 14, hier ist HG-1. Fahren Sie bitte schneller, und halten Sie nicht an, egal was passiert. Und die Begleitschiffe finden mir heraus, wer das ist.', true); }); if (s.flags.alarm) for (const u of V) if (!u.beaten && u.mood === 'faehrt') u.lever = 3;
    once(s, 'eins', stop >= 1, () => s.say('geschuetz', 'Der erste Versorger bleibt liegen! Einen brauchen wir noch.')); once(s, 'zwei', stop >= 2, () => { goal(s, 0); s.flags.won = 1; s.say('kerra', 'Das reicht mir schon. Wenn ihr den dritten auch noch bekommt, umso besser, sonst kommt nach Hause.', true); });
    if (stop >= 3) { goal(s, 1); once(s, 'alle', true, () => s.say('funk', 'Da liegen sie, alle drei! Ich glaube, auf den Geleitzug 14 warten die heute vergeblich.', true)); if (since(s, 'alle') > 5) s.end(true, 'alle'); } else if (stop >= 2 && stop + out >= 3 && since(s, 'zwei') > 5) s.end(true, 'zwei'); else if (out >= 2) s.end(false, 'durch');
  },
};

const KEIN: MissionDef = {
  id: 'keinschuss', nr: 4, name: 'Kein Schuss', place: 'Ionenwolken an der Kristallgrenze', ships: 1, sky: 'schleier', minutes: 9, finds: 2, quiet: 30, goal: 'Drei Signale erkennen und den Raum verlassen, ohne sicher bemerkt zu werden',
  teaser: 'Drei unbekannte Signale. Finde heraus, was dort liegt, und komm zurück, ohne dass jemand weiß, dass du da warst.',
  brief: [
    { who: 'tevka', text: 'Ich habe da drei Signale, ganz dicht beieinander, und zwar in einem Raum, den es auf unseren Karten gar nicht gibt. Und eins davon ist so groß, so etwas habe ich noch nie empfangen.' },
    { who: 'kerra', pic: 'kerra-nachdenklich', text: 'Dann möchte ich gern wissen, was da liegt. Und ich möchte es wirklich wissen und nicht nur vermuten. Fahrt so nah heran, bis ihr euch bei jedem Schiff sicher seid.' },
    { who: 'kerra', pic: 'kerra-kuehl', text: 'Aber geschossen wird nicht, versprecht mir das. Wenn die merken, dass wir ihren Hafen gefunden haben, ist er morgen woanders.' },
  ],
  win: [{ who: 'tevka', text: 'Da liegen Depot 8 und eine Fregatte, und das große Ding ist tatsächlich ein Zerstörer. 950 Meter! Sie nennen ihn Urmeter.' }, { who: 'kerra', pic: 'kerra-ernst', text: 'Und er wird gerade beladen. Dann haben wir nicht mehr viel Zeit.' }],
  lose: [{ who: 'kerra', pic: 'kerra-wuetend', text: 'Sie haben euch gesehen, und wir wissen trotzdem nicht, was da liegt. Schlechter hätte es ehrlich gesagt nicht laufen können.' }],
  tips: ['In den Ionenwolken bemerkt euch fast niemand. Ihr selbst empfangt dort aber auch nur halb so weit.', 'Sonden fangen Signale für euch auf und senden selbst keine. Schickt sie voraus, statt selbst hinzufahren.'],
  stars: ['Alle drei Signale erkennen und den Raum verlassen', '... ohne ein einziges Mal sicher bemerkt zu werden', '... und ohne Scan und ohne Schuss'], rate: (s) => [s.alarms === 0, s.scans === 0 && !s.fired && s.alarms === 0],
  fails: { verloren: 'Dein Schiff wurde zerstört' },
  setup(s) {
    s.H = 22000; s.probesLeft = 4; s.zone('mond', -1500, -3800, 2700); s.zone('wolke', -9500, 4600, 4000); s.zone('wolke', 1800, 5600, 3900); s.zone('wolke', 9000, -3000, 3700); s.zone('wolke', -9800, -11000, 3500); s.zone('feld', 13800, 9800, 3500); s.zone('feld', 2500, 15000, 3200); s.zone('feld', 4600, -13200, 3300); s.zone('feld', -16500, -3500, 2600);
    s.deploy(-16500, 16500, -0.8); const D = s.add('depot', 'heg', 'Depot 8', 14200, -11800, { tag: 'sig1', ang: 0.2 }), U = s.add('zerstoerer', 'heg', 'Urmeter', 12000, -12900, { tag: 'sig2', role: 'dock', ang: 1.8 }); void D; void U; s.add('fregatte', 'heg', 'Fregatte Setzwaage', -4200, -14600, { tag: 'sig3', role: 'wache', ang: 0.6 });
    patrol(s, 'wachboot', 'Wachboot Lot', loopAt(s, { x: 9000, y: -7500 }, 6800, 0.5), 0); patrol(s, 'wachboot', 'Wachboot Pegel', loopAt(s, { x: -5000, y: -5500 }, 7400, 2), 2); if (s.level >= 2) patrol(s, 'korvette', 'Korvette Richtmaß', loopAt(s, { x: 4000, y: 2500 }, 8200, 0), 1); if (s.level >= 5) { patrol(s, 'wachboot', 'Wachboot Eichstrich', loopAt(s, { x: 0, y: 0 }, 13000, 1), 1); patrol(s, 'korvette', 'Korvette Winkelmaß', loopAt(s, { x: 9000, y: -9000 }, 4600, 1), 0); }
    for (const [t, dx, dy] of [['sig1', 1400, 900], ['sig2', -1900, 500], ['sig3', 1500, -1300]] as const) { const q = s.tagged(t)!; s.contacts.set(q.id, { id: q.id, k: 1, x: q.x + dx, y: q.y + dy, vx: 0, vy: 0, ang: 0, err: 2600, at: -9, now: false }); }
    s.goals = [{ text: 'Signale sicher erkennen: 0 von 3', done: false }, { text: 'Zum Treffpunkt im Südosten fahren', done: false }]; s.flags.ex = 19500; s.flags.ey = 18500;
  },
  tick(s) {
    const L = ['sig1', 'sig2', 'sig3'].map((t) => s.tagged(t)!), known = L.filter((q) => q.gone || (s.contacts.get(q.id)?.k ?? 0) >= 3).length, was = s.flags.known ?? 0;
    once(s, 'los', s.t > 2, () => s.say('funk', 'Ich habe drei Signale auf der Karte, aber noch ziemlich ungenau. Wenn wir näher heranfahren oder eine Sonde schicken, kann ich euch mehr sagen.'));
    if (known > was) { s.flags.known = known; s.goals[0].text = `Signale sicher erkennen: ${known} von 3`; s.say(known === 3 ? 'tevka' : 'funk', known === 3 ? 'Das war das letzte, jetzt habe ich alles! Kommt zum Treffpunkt, aber macht bitte langsam.' : known === 2 ? 'Das zweite haben wir auch. Eins fehlt noch.' : 'Das erste Signal ist erkannt und notiert.', true); }
    if (known >= 3) { goal(s, 0); s.flags.ausgang = 1; if (Math.hypot(lead(s).x - s.flags.ex, lead(s).y - s.flags.ey) < 1900) { goal(s, 1); s.end(true, 'zurück'); } }
    once(s, 'entdeckt', s.alarms > 0, () => s.say('stimme', 'Ich spreche mit dem Schiff in der Wolke. Sie haben da etwas gesehen, das Sie besser nicht gesehen hätten. Bleiben Sie bitte, wo Sie sind.', true)); once(s, 'schuss', s.fired, () => s.say('kerra', 'Was habe ich gesagt? Kein Schuss, habe ich gesagt! Bringt mir jetzt wenigstens die Aufzeichnungen nach Hause.', true));
  },
};

const HEIM: MissionDef = {
  id: 'heimweg', nr: 5, name: 'Nach Hause', place: 'Trümmerfeld im Glutsee', ships: 2, sky: 'glut', minutes: 10, finds: 1, quiet: 30, goal: 'Den Frachter Kessel 3 zum Sprungtor bringen',
  teaser: 'Der Frachter Kessel 3 ist langsam, unbewaffnet und leicht zu bemerken. Bring ihn durch einen Raum voller Suchtrupps zum Sprungtor.',
  brief: [
    { who: 'dravo', text: 'Dravo Rhy hier, von der Kessel 3. Ich habe vierzig Tonnen Torspulen geladen, und mein Antrieb ist so alt, dass ihn jeder im Umkreis bemerkt. Ach ja, und die Hegemonie sucht mich.' },
    { who: 'kerra', pic: 'kerra-ernst', text: 'Ohne diese Spulen bekommen wir die Tore nicht wieder in Gang, der Frachter muss also durch. Fahrt voraus, lenkt die anderen ab, und wenn es gar nicht anders geht, stellt euch dazwischen.' },
    { who: 'tevka', text: 'Mein Onkel hört auf eure Befehle, das hat er mir versprochen. Und ich habe euch noch drei Täuschkörper eingeladen, mehr hatte ich leider nicht.' },
  ],
  win: [{ who: 'dravo', text: 'Da ist ja das Tor! Ich hätte ehrlich nicht gedacht, dass ich das noch mal sehe. Ich schulde euch einen Schnaps, und zwar von dem guten.' }, { who: 'kerra', pic: 'kerra-zufrieden', text: 'Die Spulen sind angekommen. Dann bleibt jetzt nur noch eins, und das ist Depot 8.' }],
  lose: [{ who: 'tevka', text: 'Ich bekomme die Kessel 3 nicht mehr. Könnt ihr bitte nach Rettungskapseln suchen? Bitte, er ist mein Onkel.' }],
  tips: ['Lass den Frachter schleichen, solange jemand in der Nähe ist. Mit voller Fahrt bemerkt man ihn auf zehn Kilometer.', 'Ein Täuschkörper in die falsche Richtung beschäftigt einen Suchtrupp eine gute Minute.'],
  stars: ['Den Frachter durch das Sprungtor bringen', '... mit mindestens 70 % Rumpf am Frachter', '... und kein eigenes Schiff verlieren'], rate: (s) => { const F = s.tagged('kessel'); return [!!F && F.hull / F.hullMax >= 0.7, s.losses === 0]; },
  fails: { verloren: 'Deine Kriegsschiffe wurden zerstört', frachter: 'Der Frachter Kessel 3 wurde zerstört' },
  setup(s) {
    s.H = 23000; s.decoysLeft = 3; s.zone('mond', 3000, 1500, 2600); s.zone('feld', -11500, 9500, 3700); s.zone('feld', -3600, 9000, 3300); s.zone('feld', -6200, -900, 3500); s.zone('feld', 9000, -6500, 3700); s.zone('feld', 1200, -9500, 3000); s.zone('feld', 13500, 5200, 3300); s.zone('wolke', -13800, -5500, 3700); s.zone('wolke', 5200, 12500, 3700); s.zone('wolke', 15500, -14500, 2700);
    s.add('tor', 'frei', 'Sprungtor', 17800, -19000, { mute: true, tag: 'tor', ang: 2.4 }); s.deploy(-15200, 16800, -0.75); s.add('frachter', 'own', 'Kessel 3', -17800, 17600, { tag: 'kessel', fem: false, ang: -0.75, hull: 5200, hullMax: 5200, shMax: 420 });
    const g = (cls: 'korvette' | 'wachboot' | 'fregatte', name: string, x: number, y: number, r: number, a: number): Unit => { const u = patrol(s, cls, name, loopAt(s, { x, y }, r, a), 1); u.tag = 'jaeger'; return u; };
    g('wachboot', 'Wachboot Lot', -4000, 3000, 7200, 0.3); g('korvette', 'Korvette Winkelmaß', 7500, -1500, 7000, 1.4); if (s.level >= 2) g('wachboot', 'Wachboot Pegel', 9500, 7500, 7800, 2); if (s.level >= 5) g('korvette', 'Korvette Schublehre', -7000, -7500, 6800, 0.8); if (s.level >= 5) g('fregatte', 'Fregatte Setzwaage', 12500, -11500, 5000, 0); if (s.level >= 3) g('wachboot', 'Wachboot Eichstrich', 2000, -13500, 7000, 1);
    for (let i = 0; i < 3; i++) s.add('wrack', 'frei', 'Altes Wrack', [-9500, 6500, 16500][i], [3500, -13500, -1200][i]); s.goals = [{ text: 'Kessel 3 zum Sprungtor bringen', done: false }];
  },
  tick(s) {
    markFirst(s); const F = s.tagged('kessel')!, G = s.tagged('tor')!; once(s, 'los', s.t > 2, () => s.say('dravo', 'So, von mir aus kann es losgehen. Ich fahre, wohin ihr wollt, aber wenn ich Vollgas geben soll, bekommt das hier wirklich jeder mit.')); if (F.dead) { s.end(false, 'frachter'); return; }
    once(s, 'panne', dist(F, G) < 27000 && s.t > 60, () => s.ask({ who: 'dravo', text: 'Dravo hier. Mir ist gerade die Kühlung kaputtgegangen. Ich kann ab jetzt mit halber Kraft fahren, oder ich blase das Kühlmittel nach draußen. Dann bleibe ich schnell, aber man bemerkt mich noch leichter.', opts: [
      { label: '„Halbe Kraft. Wir haben Zeit.“', sub: 'Kessel 3 fährt höchstens 60 % seines Tempos', go: (z) => { z.flags.lahm = 1; F.cls = { ...F.cls, v: F.cls.v * 0.6 }; z.say('dravo', 'Gut, dann mache ich langsam. Da kann ich mir ja nebenbei einen Tee kochen.'); } }, { label: '„Blas es raus. Wir müssen hier weg.“', sub: 'Volles Tempo, aber 25 % stärkeres Signal', go: (z) => { F.cls = { ...F.cls, loud: F.cls.loud * 1.25 }; z.say('dravo', 'So, das Kühlmittel ist draußen. Das glitzert ja richtig hübsch. Hoffentlich sieht das außer uns keiner.'); } }] }));
    once(s, 'jagd', s.tracks.has(F.id), () => s.say('dravo', 'Sie haben mich entdeckt! Kommt bitte schnell, ich habe hier nichts, womit ich zurückschießen könnte!', true)); once(s, 'halb', dist(F, G) < 15000, () => s.say('tevka', 'Die Hälfte habt ihr geschafft. Ich halte euch das Tor offen, solange ich kann.'));
    once(s, 'tor', dist(F, G) < 1500, () => { goal(s, 0); F.mute = true; F.to = { x: G.x, y: G.y }; s.say('dravo', 'Ich bin gleich durch. Drei, zwei …', true); }); if (since(s, 'tor') > 5 && !F.gone) { F.gone = true; s.events.push({ t: 'sprung', x: G.x, y: G.y, id: F.id }); } if (since(s, 'tor') > 8) s.end(true, 'durch');
  },
};

const URMETER: MissionDef = {
  id: 'urmeter', nr: 6, name: 'Urmeter', place: 'Depot 8 über dem Ringplaneten', ships: 3, sky: 'ring', minutes: 14, finds: 2, quiet: 30, goal: 'Den Zerstörer Urmeter besiegen',
  teaser: 'Der Zerstörer Urmeter liegt im Dock von Depot 8 und lädt Munition. Eine Gelegenheit, ihn zu besiegen, bevor er ausläuft.',
  brief: [
    { who: 'kerra', pic: 'kerra-ernst', text: 'In Depot 8 liegt der Zerstörer Urmeter, und der hat drei Drillingstürme, die schießen acht Kilometer weit. Wenn der ausläuft, dann kommt er als Nächstes zu uns nach Zhin. Das lasse ich nicht noch mal zu.' },
    { who: 'sae', pic: 'sae-ungeduldig', text: 'Solange die Urmeter im Dock liegt, hat sie keine Schilde, und die Türme sind auch noch gesichert. Nach eurem ersten Schuss braucht sie ungefähr eine Minute, bis sie ablegen kann. Die müsst ihr ausnutzen.' },
    { who: 'stimme', pic: 'stimme-ruhig', text: '(aufgefangener Funk) Depot 8, hier ist HG-1. Die Urmeter läuft morgen früh um sechs aus. Bis dahin möchte ich von jedem Signal erfahren, das Sie empfangen, auch wenn es Ihnen lächerlich vorkommt.' },
    { who: 'kerra', pic: 'kerra-stolz', text: 'Ihr bekommt drei Schiffe, mehr habe ich nicht. Und es wäre schön, wenn ihr mit allen dreien wieder nach Hause kommt.' },
  ],
  win: [{ who: 'stimme', pic: 'stimme-ernst', text: 'Ich war dabei, als die Urmeter vom Stapel lief, wussten Sie das? Bisher waren Sie für mich eine Randnotiz. Das hat sich heute geändert.' }, { who: 'kerra', pic: 'kerra-stolz', text: 'Lasst ihn reden. Kommt nach Hause, ihr alle. Und danke.' }, { who: 'sae', pic: 'sae-ungeduldig', text: 'Und wenn da noch ein Drillingsturm herumtreibt, bringt ihn mir bitte mit!' }],
  lose: [{ who: 'stimme', pic: 'stimme-zufrieden', text: 'Die Urmeter ist pünktlich um sechs ausgelaufen. Ich wollte nur, dass Sie das von mir persönlich hören.' }],
  tips: ['Legt Torpedos aus der Tarnfahrt auf die Urmeter, bevor ihr feuert. Im Dock hat sie fast keine Schilde.', 'Schaltet ihren Antrieb aus. Sonst lädt sie den Sprungantrieb, sobald es eng wird.', 'Näher als 2,3 Kilometer können ihre Drillingstürme nicht mehr zielen, und am Heck hat sie keine anderen. Dort hängen sich kleine Schiffe am besten an.'],
  stars: ['Die Urmeter besiegen', '... und kein eigenes Schiff verlieren', '... und ihren Sprungantrieb gar nicht erst laden lassen'], rate: (s) => [s.losses === 0, !s.flags.sprung],
  fails: { verloren: 'Alle deine Schiffe wurden zerstört', sprung: 'Die Urmeter ist gesprungen' },
  setup(s) {
    s.H = 25000; const D = { x: 7500, y: -7500 }; s.zone('feld', 700, -1200, 3400, true); s.zone('feld', 15800, -1500, 3300, true); s.zone('feld', 500, -14500, 3300, true); s.zone('feld', -9500, 3500, 3700, true); s.zone('feld', 6500, 11000, 3700, true); s.zone('wolke', -9500, -8500, 3900); s.zone('wolke', 17000, 10500, 3400); s.zone('mond', -2500, 13500, 2300);
    s.deploy(-17500, 14500, -0.65); s.add('depot', 'heg', 'Depot 8', D.x, D.y, { tag: 'depot', ang: 0.35 }); s.add('zerstoerer', 'heg', 'Urmeter', D.x - 1900, D.y + 900, { tag: 'ur stur', role: 'dock', ang: 2.0 });
    patrol(s, 'wachboot', 'Wachboot Lot', loopAt(s, D, 7200, 0.4), 0); patrol(s, 'korvette', 'Korvette Winkelmaß', loopAt(s, D, 5000, 1.7), 1); if (s.level >= 2) patrol(s, 'wachboot', 'Wachboot Pegel', loopAt(s, { x: -3000, y: 1000 }, 9500, 2), 2); if (s.level >= 5) s.add('fregatte', 'heg', 'Fregatte Setzwaage', D.x + 3400, D.y + 2800, { role: 'wache', ang: 2.4 }); if (s.level >= 4) patrol(s, 'korvette', 'Korvette Richtmaß', loopAt(s, D, 6000, 0), 3);
    const U = s.units.find((u) => u.name === 'Urmeter')!; for (const t of [U, s.tagged('depot')!]) s.contacts.set(t.id, { id: t.id, k: 2, x: t.x, y: t.y, vx: 0, vy: 0, ang: t.ang, err: 700, at: -9, now: false });
    s.goals = [{ text: 'Urmeter besiegen', done: false }]; s.flags.ur = U.id + 1;
  },
  tick(s, dt) {
    markFirst(s); const U = s.get(s.flags.ur - 1)!, h = U.hull / U.hullMax, D = s.tagged('depot'); once(s, 'los', s.t > 2, () => s.say('funk', 'Depot 8 liegt nordöstlich von uns, und die Urmeter hat direkt daneben festgemacht. Bis jetzt hat uns keiner bemerkt.'));
    // Sie braucht nach dem Alarm eine Minute zum Ablegen: Schilde und Türme bleiben so lange aus
    const alarm = s.alarms > 0 || U.taken > 400 || !!s.flags.alarm; if (alarm && !U.beaten) { once(s, 'alarm', true, () => { s.say('stimme', 'Urmeter, legen Sie sofort ab! Und alle anderen suchen die Nordkante des Rings ab. … Nein, warten Sie. Die sind viel näher.', true); }); const w = [0, 80, 70, 58, 48, 40][s.level] + (s.flags.dock ?? 0); if (since(s, 'alarm') < w) { U.mood = 'dock'; U.role = 'dock'; U.battle = false; U.lever = 0; U.target = null; } else once(s, 'ablegen', true, () => { U.role = 'wache'; U.mood = 'wache'; U.battle = true; U.boost = true; s.say('funk', 'Die Urmeter legt ab! Schilde kommen hoch, die Drillingstürme schwenken. Ab jetzt schießt sie zurück.', true); }); }
    const jump = !!s.flags.sprung && !s.flags.gebrochen; if (s.flags.ablegen) { const wings = Math.min(3, (s.level >= 4 ? 3 : s.level >= 2 ? 2 : 1) + (s.flags.fluegel ?? 0)); for (let i = 0; i < wings; i++) once(s, `st${i}`, since(s, 'ablegen') > 12 + i * 45 && !U.beaten, () => { s.launch(D && !D.dead ? D : U, `Bomberstaffel ${['Rot', 'Blau', 'Gelb'][i]}`); if (!i) s.say('funk', 'Bomber starten vom Depot! Eure Türme schießen von selbst auf sie.', true); }); }
    if (!U.beaten && !U.dead) {
      once(s, 'halb', h < 0.6, () => s.say('stimme', 'Sie schießen wirklich gut. Schade eigentlich, Leute wie Sie könnte ich gebrauchen.'));
      once(s, 'sprung', h < 0.38 && !U.sys.antrieb?.out, () => { s.goals.push({ text: 'Antrieb der Urmeter ausschalten, bevor sie springt', done: false }); s.say('funk', 'Die Urmeter lädt ihren Sprungantrieb! In anderthalb Minuten ist sie weg. Zielt auf den Antrieb!', true); });
      if (jump) { s.flags.ladung = (s.flags.ladung ?? 0) + dt; if (U.sys.antrieb?.out) once(s, 'gebrochen', true, () => { goal(s, 1); s.say('geschuetz', 'Ihr Antrieb ist ausgefallen. Sie springt nirgendwohin.', true); }); else if (s.flags.ladung > 90) { U.gone = true; U.beaten = 'entkommen'; s.events.push({ t: 'sprung', x: U.x, y: U.y, id: U.id }); once(s, 'fort', true, () => undefined); } }
      once(s, 'frage', h < 0.14, () => s.ask({ who: 'gegner', text: 'Hier spricht der Kapitän der Urmeter. Bei uns brennen vier Decks, und ich habe 640 Leute an Bord. Ich habe den Befehl, das Schiff nicht zu übergeben, aber ich frage Sie trotzdem: Lassen Sie uns von Bord?', opts: [
        { label: '„Geht von Bord. Das Schiff bleibt hier.“', sub: 'Die Urmeter gibt auf', go: (z) => { U.beaten = 'ergeben'; U.mood = 'ergeben'; U.lever = 0; U.battle = false; z.flags.gnade = 1; z.say('gegner', 'Danke. Ich schreibe das genau so ins Logbuch, wie es gewesen ist.'); } }, { label: 'Nicht antworten und weiter feuern', sub: 'Kampf bis zum Ende', go: (z) => { z.say('stimme', 'Sie sagen nichts dazu? Na schön, das habe ich verstanden.'); } }] }));
    }
    if (since(s, 'fort') > 4) s.end(false, 'sprung'); once(s, 'besiegt', U.dead || U.beaten === 'ergeben', () => { goal(s, 0); if (jump) goal(s, 1); s.say('geschuetz', U.dead ? 'Die Urmeter bricht auseinander!' : 'Die Urmeter streicht die Kennung. Ihre Türme stehen still.', true); }); if (since(s, 'besiegt') > 9) s.end(true, U.dead ? 'zerstört' : 'aufgegeben');
  },
};

const JAGD: MissionDef = {
  id: 'jagd', nr: 7, name: 'Freie Jagd', place: 'Jedes Mal ein anderer Raum', ships: 3, sky: 'tief', minutes: 10, finds: 2, quiet: 25, goal: 'Alle großen Schiffe der Hegemonie im Raum besiegen',
  teaser: 'Zufälliger Raum, zufällige Gegner. Höhere Stufen bringen mehr und schwerere Schiffe.',
  brief: [{ who: 'tevka', text: 'Ich habe Signale in einem Raum, den wir nicht kennen. Wie viele Schiffe es sind, sage ich euch, wenn ihr dort seid.' }, { who: 'kerra', pic: 'kerra-kuehl', text: 'Findet sie, bevor sie euch finden. Den Rest überlasse ich euch.' }],
  win: [{ who: 'kerra', pic: 'kerra-zufrieden', text: 'Das war gute Arbeit. Jetzt haben wir dort draußen erst mal unsere Ruhe.' }], lose: [{ who: 'kerra', pic: 'kerra-kuehl', text: 'Kommt zurück. Wir reparieren, was noch zu reparieren ist.' }],
  tips: ['Sucht erst alle Gegner, bevor ihr den ersten angreift. Mündungsfeuer sieht man dreizehn Kilometer weit.', 'Ein Mond hält jedes Signal und jedes Geschoss auf.', 'Schwache Signale abseits vom Weg können Torpedos bringen, oder eine Falle sein. Eine Sonde verrät es vorher.'],
  stars: ['Alle großen Schiffe besiegen', '... und vor dem ersten Schuss nie sicher bemerkt werden', '... und kein eigenes Schiff verlieren'], rate: (s) => [surprise(s), s.losses === 0],
  fails: { verloren: 'Alle deine Schiffe wurden zerstört', weg: 'Zu viele Gegner sind entkommen' },
  setup(s) {
    s.H = 20000 + s.r() * 4000; const a = s.r() * 6.28, st = polar(a, s.H * 0.72), n = s.squad.length; if (s.r() < 0.75) { const M = polar(s.r() * 6.28, s.H * 0.28); s.zone('mond', M.x, M.y, 2200 + s.r() * 1300); }
    scatter(s, 'feld', 7, 2200, 3900, [{ ...st, r: 2600 }], s.r() < 0.4); scatter(s, 'wolke', 3, 2600, 3900, [{ ...st, r: 2600 }]); s.deploy(st.x, st.y, a + Math.PI);
    const L = s.level, big: [('korvette' | 'fregatte' | 'zerstoerer'), string][] = [['fregatte', 'Fregatte Setzwaage'], ['korvette', 'Korvette Winkelmaß'], ['korvette', 'Korvette Richtmaß'], ['fregatte', 'Fregatte Senkblei'], ['zerstoerer', 'Zerstörer Stahlband']], pts = Math.max(1, Math.round(L * 0.7 + (n - 1) * 1.1)), pick = L >= 4 && n > 1 ? [big[4], ...big.slice(0, pts - (L === 4 ? 3 : 2))] : big.slice(0, Math.min(4, pts));
    pick.forEach(([c, name], i) => { const p = polar(a + Math.PI + (i - (pick.length - 1) / 2) * 0.95 + (s.r() - 0.5) * 0.4, s.H * (0.35 + s.r() * 0.35)); s.clear(p, 1800); const move = i % 2 === 1 || s.r() < 0.4; if (move && c !== 'zerstoerer') patrol(s, c, name, loopAt(s, p, 4500 + s.r() * 2500), 0).tag = 'ziel'; else s.add(c, 'heg', name, p.x, p.y, { role: 'wache', tag: 'ziel' }); });
    for (let i = 0; i < Math.min(3, 1 + Math.floor(L / 2)); i++) patrol(s, 'wachboot', `Wachboot ${['Lot', 'Pegel', 'Eichstrich'][i]}`, loopAt(s, polar(a + Math.PI + (s.r() - 0.5) * 2, s.H * 0.4 * s.r()), 7500), i); for (let i = 0; i < 2; i++) { const p = polar(s.r() * 6.28, s.H * 0.8 * s.r()); s.clear(p, 1500); s.add('wrack', 'frei', 'Altes Wrack', p.x, p.y); }
    s.goals = [{ text: `Große Schiffe besiegen: 0 von ${pick.length}`, done: false }]; s.flags.n = pick.length;
  },
  tick(s) {
    markFirst(s); const Z = s.units.filter((u) => u.tag === 'ziel'), won = Z.filter((u) => u.beaten && u.beaten !== 'entkommen').length, out = Z.filter((u) => u.beaten === 'entkommen').length; once(s, 'los', s.t > 2, () => s.say('funk', `Ich zähle ${s.flags.n === 1 ? 'ein großes Signal' : `${s.flags.n} große Signale`}. Wo genau, müssen wir herausfinden.`));
    s.goals[0].text = `Große Schiffe besiegen: ${won} von ${s.flags.n}`; if (won + out >= s.flags.n) { once(s, 'fertig', true, () => { if (won) goal(s, 0); }); if (since(s, 'fertig') > 5) s.end(won > 0 && out <= won, won > 0 && out <= won ? 'fertig' : 'weg'); }
  },
};

/** Großschiff von der Sektorkarte: echte Schiffe, echte Hülle, Folgen bleiben */
const LAGE: MissionDef = {
  id: 'lage', nr: 20, name: 'Anschleichen', place: '', ships: 3, sky: 'tief', minutes: 8, finds: 1, quiet: 30, goal: 'Das Großschiff der Hegemonie finden und besiegen', teaser: 'Mit deinen echten Schiffen gegen ein Großschiff in deinem Sektor.',
  brief: [{ who: 'funk', text: 'Wir haben den Antrieb gedrosselt, bevor sie uns bemerken konnten. Sie liegt irgendwo vor uns. Solange sie uns nicht bemerkt, bestimmen wir, wann der Kampf losgeht.' }], win: [], lose: [],
  tips: ['Es zählt die echte Hülle deiner Schiffe. Was kaputtgeht, bleibt kaputt.', 'Über das Pausenmenü kannst du jederzeit abdrehen. Beide Seiten behalten dann ihre Schäden.'],
  stars: ['Das Großschiff besiegen', '... und vor dem ersten Schuss nie sicher bemerkt werden', '... und kein eigenes Schiff verlieren'], rate: (s) => [surprise(s), s.losses === 0], fails: { verloren: 'Alle deine Schiffe wurden besiegt', flucht: 'Das Großschiff ist entkommen' },
  setup(s) {
    const L = s.lage, a = s.r() * 6.28; s.H = 18000; const st = polar(a, 13000), F = polar(a + Math.PI + (s.r() - 0.5) * 0.9, 6500 + s.r() * 3500); if (s.r() < 0.6) { const M = polar(a + 1.5 + s.r() * 3, 9500); s.zone('mond', M.x, M.y, 2300); } s.clear(F, 1800);
    scatter(s, 'feld', 6, 2200, 3700, [{ ...st, r: 2500 }, { ...F, r: 1800 }], s.r() < 0.4); scatter(s, 'wolke', 2, 2600, 3600, [{ ...st, r: 2500 }, { ...F, r: 2600 }]); const own = s.deploy(st.x, st.y, a + Math.PI); own.forEach((u, i) => { if (L?.names[i]) u.name = L.names[i]; u.hull = u.hullMax * Math.max(0.1, L?.hulls[i] ?? 1); });
    const q = L?.foe ?? { cls: 'fregatte' as const, name: 'Senkblei', hull: 1, scars: [] }, B = patrol(s, q.cls, q.name, loopAt(s, F, 3200), 0); B.tag = 'ziel stur'; B.hull = B.hullMax * Math.max(0.08, q.hull); for (const k of q.scars) if (B.sys[k]) { B.sys[k]!.hp = 0; B.sys[k]!.out = true; }
    for (let i = 0; i < Math.min(3, L?.guards ?? 0); i++) { const w = i ? s.add('wachboot', 'heg', `Wachboot ${['Lot', 'Pegel', 'Eichstrich'][i]}`, B.x + 1800, B.y - 900 * i, { role: 'folgt', leader: B.id, slot: { x: -900, y: i % 2 ? 1400 : -1400 }, lever: 2 }) : patrol(s, 'wachboot', 'Wachboot Lot', loopAt(s, F, 7000), 1); void w; } s.goals = [{ text: `${q.name} besiegen`, done: false }];
  },
  tick(s) {
    markFirst(s); const B = s.units.find((u) => u.tag.startsWith('ziel'))!; once(s, 'los', s.t > 2, () => s.say('funk', `Antrieb ist aus. ${B.name} ist hier irgendwo, ich suche nach ihrem Signal.`)); const h = B.hull / B.hullMax;
    if (!B.dead && !B.beaten && h < 0.2) once(s, 'frage', true, () => s.ask({ who: 'gegner', text: `Hier ist ${B.name}. Wir können das Schiff nicht mehr halten. Wenn Sie aufhören zu schießen, hören wir auch auf.`, opts: [
      { label: '„Feuer einstellen. Das Schiff gehört jetzt uns.“', sub: 'Beuteschiff, wenn Platz in der Flotte ist, sonst Ersatzteile', go: (z) => { z.flags.deal = 1; B.beaten = 'ergeben'; B.mood = 'ergeben'; B.lever = 0; B.battle = false; } }, { label: '„Fliegt nach Hause und erzählt davon.“', sub: 'Kein Kopfgeld, aber sie schulden dir etwas', go: (z) => { z.flags.deal = 2; B.beaten = 'ergeben'; B.mood = 'ergeben'; B.lever = 0; B.battle = false; } }, { label: 'Weiter feuern', sub: 'Das Schiff wird zerstört', go: () => undefined }] }));
    once(s, 'fertig', B.dead || B.beaten === 'ergeben', () => goal(s, 0)); if (since(s, 'fertig') > 5) s.end(true, B.dead ? 'zerstört' : 'aufgegeben'); if (B.gone && !s.outcome) s.end(false, 'flucht');
  },
};

export const MISSIONS: MissionDef[] = [HORCH, VERSORGER, GELEIT, KEIN, HEIM, URMETER, JAGD, KERNE, NEST, ZOLL];
export const missionOf = (id: string | undefined): MissionDef => (id === 'lage' ? LAGE : MISSIONS.find((m) => m.id === id) ?? MISSIONS[0]);
