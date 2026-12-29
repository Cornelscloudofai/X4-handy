// Was man an einem Signal erlebt. Jede Begegnung ist ein Gespräch mit echten Folgen: Geld, Ware im Laderaum, Bekanntschaften, Marktwissen,
// der nächste Überfall. Regeln für die Dialoge stehen in CLAUDE.md: Die Leute reden miteinander, in ganzen gesprochenen Sätzen.
import { clearLoad, ladeEin } from '../engine/bergung';
import { spawnHostile } from '../engine/hostiles';
import { noteMarket } from '../engine/intel';
import { stationsPlus } from '../engine/kontakte';
import { book } from '../engine/ledger';
import { erledigt, signalState, neuesSignal, type Signal } from '../engine/signale';
import { nimmFahrgast } from '../engine/steuern';
import type { GameState, Ship } from '../engine/types';
import type { Zeile } from './gespraeche';
import { personAn } from './personen';
import { NPC_STATIONS, SECTOR_MAP, marketInfo, sektorKurz } from './sectors';
import { SHIP_MAP } from './ships';
import { WARES } from './wares';

const zahl = (n: number): string => Math.round(n).toLocaleString('de-DE');
const wer = (name: string, farbe: string) => (text: string, wahl?: Zeile['wahl']): Zeile => ({ wer: 'nim', name, farbe, text, ...(wahl ? { wahl } : {}) });
const geld = (s: GameState, n: number, text: string): void => book(s, n, 'other', text);
/** Fester Zufall je Signal */
const wuerfel = (sig: Signal, k: number): number => { const x = Math.sin(sig.id * 37.7 + k * 11.3) * 43758.5453; return x - Math.floor(x); };
const wacht = (sec: string): string => SECTOR_MAP[sec].npcStations.find((n) => n.kind === 'defence')?.id ?? sec;
const wachtVon = (sec: string): string => marketInfo(wacht(sec)).name;

/** Die fünf Seiten aus dem Logbuch der „Morgenrot“ – zusammen eine Geschichte, die fünfte führt zur Ladung */
export const MORGENROT: { titel: string; text: string }[] = [
  { titel: 'Tag 3', text: 'Frachter Morgenrot, Kapitänin Halva Rhy. Geladen: Saatgut und 400 Kisten, in die ich nicht reinschauen soll. Tomo sagt, wir hätten ablehnen sollen. Tomo sagt das bei jeder Ladung.' },
  { titel: 'Tag 9', text: 'Jemand fliegt hinter uns her, immer genau am Rand der Ortung. Tomo hat ihn „den Hund“ getauft und winkt ihm morgens. Mir ist nicht nach Winken.' },
  { titel: 'Tag 11', text: 'Kiste 212 ist beim Umstapeln aufgegangen. Da ist kein Saatgut drin. Es sind Steuerkerne, militärische, mit dem Stempel vom Thron. Ich habe sie wieder zugemacht. Tomo hat ausnahmsweise nichts gesagt.' },
  { titel: 'Tag 12', text: 'Wir liefern das nicht ab. Ich weiß nicht, was der Thron damit vorhat, und der Mann, der uns bezahlt hat, wollte es auch nicht sagen. Wir laden die Kisten ab und fliegen weiter, als wäre nichts. Das Saatgut behalten wir. Tomo will Tomaten.' },
  { titel: 'Tag 13', text: 'Kisten sind raus, an einer Stelle, wo keiner sucht. Position steht hinten im Buch. Falls das jemand liest: Der Hund ist heute früh näher gekommen. Tomo hat trotzdem gewinkt.' },
];

export function begegnung(state: GameState, sig: Signal, ship: Ship): Zeile[] {
  const funk = wer(ship.name, '#9fd3ff'), sec = sektorKurz(sig.sector), aus = (): void => erledigt(state, sig);
  const platzFuer = SHIP_MAP[ship.cls].storage === 'Container' && !ship.cargo;
  switch (sig.art) {
    case 'container': {
      const ware = sig.ware ?? ['hullparts', 'microchips', 'medicalsupplies', 'engineparts'][Math.floor(wuerfel(sig, 1) * 4)], n = Math.max(4, sig.n ?? Math.floor((500 + 500 * wuerfel(sig, 2)) / WARES[ware].volume));
      const nach = sig.nach ?? [...SECTOR_MAP[sig.sector].npcStations.filter((x) => x.buys.includes(ware)).map((x) => x.id), sig.sector][0], name = sig.name ?? 'Lange Weile', w = WARES[ware].name, lohn = Math.round((n * WARES[ware].price.avg * 0.35) / 100) * 100;
      return [
        funk(`Das sind Frachtkisten, ein ganzer Schwung. Auf den Zetteln steht noch der Absender, „${name}“. ${sig.name ? 'Das ist der Händler, den sie vorhin erwischt haben.' : 'Den Namen habe ich schon mal irgendwo gehört.'}`),
        funk(`${zahl(n)} ${w}, und die sollten zu ${marketInfo(nach).name}. Was machen wir damit?`, [
          { text: `Zum Empfänger bringen (${zahl(lohn)} Cr Finderlohn)`, dann: [], tat: (s) => { aus(); stationsPlus(s, nach, 2); geld(s, lohn, `Finderlohn von ${marketInfo(nach).name}`); if (s.markets[nach]?.[ware]) s.markets[nach][ware].stock = Math.min(s.markets[nach][ware].cap, s.markets[nach][ware].stock + n); return [funk('Gut, ich hänge die Kisten an und setze sie auf dem Weg dort ab. Die werden Augen machen, die haben die Ladung bestimmt schon abgeschrieben.')]; } },
          ...(platzFuer ? [{ text: 'Einladen und behalten', dann: [], tat: (s: GameState) => { aus(); stationsPlus(s, nach, -2); const g = ladeEin(s, ship, ware, n); return [funk(`Ist verladen, ${zahl(g)} Stück. Ich habe die Zettel abgemacht. Schön ist das nicht, aber bezahlt hat sie ja auch noch keiner.`)]; } }] : []),
          { text: 'Treiben lassen', dann: [], tat: () => { aus(); return [funk('Alles klar, dann soll sie jemand anderes finden. Ich melde wenigstens die Position, damit keiner reinfliegt.')]; } },
        ]),
      ];
    }
    case 'havarie': {
      const p = wer('Ollis, Frachter „Rückenwind“', '#ffc08a'), kosten = Math.round((9000 + 9000 * wuerfel(sig, 1)) / 100) * 100;
      const ziele = NPC_STATIONS.filter((x) => state.sectors.includes(x.sector) && state.markets[x.id]), a = ziele[Math.floor(wuerfel(sig, 2) * ziele.length)], b = ziele[Math.floor(wuerfel(sig, 3) * ziele.length)];
      const tipp = (s: GameState): Zeile[] => { for (const o of [a, b]) if (o) noteMarket(s, o.id); return a ? [p(`Ich war gerade erst bei ${marketInfo(a.id).name}${b && b !== a ? ` und bei ${marketInfo(b.id).name}` : ''}. Ich schicke euch die Lagerlisten rüber, dann habt ihr wenigstens auch etwas davon.`)] : []; };
      return [
        p('Na endlich, ich dachte schon, hier kommt gar keiner mehr vorbei! Mir ist die Treibstoffleitung geplatzt, direkt hinter der Pumpe.'),
        funk('Wie lange liegst du denn schon hier?'),
        p('Seit heute früh. Die Heizung läuft noch, aber nur auf der einen Seite. Könnt ihr mir irgendwie helfen?', [
          { text: 'Ich komme rüber und flicke die Leitung', dann: [], tat: (s) => { aus(); signalState(s).spiel = { game: 'pipes', art: 'havarie', name: 'Ollis', sector: sig.sector }; return [...tipp(s), p('Ehrlich? Komm durch die hintere Schleuse, vorne ist alles nass.')]; } },
          { text: `Ersatzteile rüberschicken (${zahl(kosten)} Cr)`, dann: [], tat: (s) => { aus(); geld(s, -kosten, 'Ersatzteile für die „Rückenwind“'); stationsPlus(s, sig.sector, 2); return [p('Passt wie angegossen. Ich erzähle beim Handelsposten, dass ihr das wart, die schreiben so etwas auf.'), ...tipp(s)]; } },
          { text: 'Hilfe rufen und weiterfliegen', dann: [], tat: (s) => { aus(); stationsPlus(s, sig.sector, 0.5); return [p('Das ist auch schon was. Dann mache ich mir noch einen Tee, solange die Pumpe Strom hat.')]; } },
        ]),
      ];
    }
    case 'kapsel': {
      const p = wer(sig.name ? `Kapsel von ${sig.name}` : 'Rettungskapsel', '#9fc3ff'), key = wacht(sig.sector);
      return [
        p(`Hier ist ${sig.name ?? 'die Streife'}, also das, was davon noch übrig ist. Wir sind zu dritt, und Mikka hat sich den Arm verstaucht.`),
        funk('Verstanden, ich sehe euch. Habt ihr noch genug Luft?'),
        p('Für heute schon. Aber es ist eng, und Mikka erzählt die ganze Zeit von seinem Arm.', [
          { text: 'An Bord holen und zur Wache bringen', dann: [], tat: (s) => { aus(); s.totals.gerettet = (s.totals.gerettet ?? 0) + 3; stationsPlus(s, key, 4); geld(s, 12_000, `Rettungsprämie · ${wachtVon(sig.sector)}`); return [p('Danke, wirklich. Ihr wisst gar nicht, wie gut es hier bei euch riecht. Ist das Suppe?'), wer(personAn(key).name, personAn(key).farbe)('Ihr habt meine Leute? Alle drei? Dann richtet ihnen aus, sie haben morgen frei. Und euch vergesse ich das nicht.')]; } },
          { text: 'Position an die Wache durchgeben', dann: [], tat: (s) => { aus(); stationsPlus(s, key, 1); return [funk('Die Wache schickt jemanden, das dauert aber eine Stunde.'), p('Eine Stunde noch? Na gut. Mikka, dann erzähl das mit dem Arm halt noch mal.')]; } },
        ]),
      ];
    }
    case 'falle': {
      const p = wer('Notruf', '#ff9d9d'), q = wer('Unbekanntes Schiff', '#ff6f61'), zoll = Math.round(Math.min(40_000, Math.max(3000, state.credits * 0.04)) / 100) * 100;
      const auf = (s: GameState): Zeile[] => { aus(); const h = spawnHostile(s, sig.sector, 'pirates', undefined, 0); h.x = sig.x + 6; h.z = sig.z + 5; return [q('Tja. Kein Kind an Bord, tut mir leid. Triebwerke aus, sonst machen wir sie aus.'), funk('Mist, da kommen noch welche hinter dem Felsen vor!', [
        { text: `${zahl(zoll)} Cr bezahlen und verschwinden`, dann: [], tat: (x) => { geld(x, -zoll, 'An Piraten bezahlt'); if (x.hostiles) x.hostiles.list = x.hostiles.list.filter((y) => y !== h); return [q('War mir ein Vergnügen. Fliegt vorsichtig, hier treibt sich allerhand Volk rum.')]; } },
        { text: 'Nichts da. Die Wache rufen!', dann: [], tat: (x) => { stationsPlus(x, wacht(sig.sector), 1); return [funk(`${wachtVon(sig.sector)} weiß Bescheid, die Streife dreht schon um. Wir müssen nur so lange durchhalten.`)]; } },
      ])]; };
      return [
        p('Hilfe, bitte, hört uns jemand? Unser Antrieb ist ausgefallen, wir haben Kinder an Bord!'),
        funk('Hm. Ich sehe da eine warme Triebwerksspur. Für einen kaputten Antrieb ist die ziemlich frisch.'),
        p('Bitte beeilt euch, wir können euch auch gut bezahlen!', [
          { text: 'Wir kommen längsseits', dann: [], tat: auf },
          { text: 'Wie heißt euer Schiff denn?', dann: [p('Das Schiff? Äh. Moment. „Sonnen… Sonnenblume“.'), funk('Auf dem Rumpf steht aber „Kleingedrucktes“.'), p('Ja, das ist, also, das ist der Spitzname.', [
            { text: 'An die Streife melden und abdrehen', dann: [], tat: (s) => { aus(); stationsPlus(s, wacht(sig.sector), 2); geld(s, 15_000, `Hinweis auf Piraten · ${wachtVon(sig.sector)}`); return [q('He, wartet mal! Wir können doch über alles …'), funk('Zu spät. Die Streife freut sich, die suchen genau das Schiff seit einer Woche.')]; } },
            { text: 'Trotzdem hinfliegen', dann: [], tat: auf },
          ])] },
          { text: 'Abdrehen', dann: [], tat: () => { aus(); return [funk('Mir ist auch wohler dabei. Falls es doch echt war, habe ich die Position weitergegeben.')]; } },
        ]),
      ];
    }
    case 'schmuggler': {
      const p = wer('Schiff ohne Kennung', '#d0a8ff'), ware = ['spaceweed', 'majadust', 'spacefuel', 'stimulants'].filter((w) => WARES[w])[Math.floor(wuerfel(sig, 1) * 4) % 4], w = WARES[ware];
      const n = Math.floor(Math.min(SHIP_MAP[ship.cls].capacity, 900) / w.volume), preis = Math.round((n * w.price.avg * 0.62) / 100) * 100, key = wacht(sig.sector);
      return [
        p('Nicht so laut mit den Scheinwerfern. Ihr seid doch keine von der Wache, oder?'),
        funk('Nein. Und du bist wer?'),
        p(`Niemand. Niemand mit einem Laderaum voll ${w.name}, das bis heute Abend weg sein muss. ${zahl(n)} Stück, und ich mache einen Preis, über den wir hinterher nicht reden.`, [
          ...(platzFuer && state.credits > preis * 1.2 ? [{ text: `Kaufen (${zahl(preis)} Cr)`, dann: [], tat: (s: GameState) => {
            aus();
            geld(s, -preis, `${w.name} ohne Papiere`);
            const g = ladeEin(s, ship, ware, n);
            if (wuerfel(sig, 5) < 0.3) return [p('Schön, mit euch Geschäfte zu machen. Ach so, links von euch blinkt gerade etwas.'), wer(personAn(key).name, personAn(key).farbe)('Hier ist die Wache, Laderaum aufmachen. Na, was haben wir denn da?', [
              { text: 'Alles abgeben', dann: [], tat: (x: GameState) => { clearLoad(x, ship); return [wer(personAn(key).name, personAn(key).farbe)('Vernünftig. Ich schreibe auf, dass ihr es gefunden habt. Aber das glaube ich euch nur einmal.')]; } },
              { text: 'Strafe zahlen und behalten', dann: [], tat: (x: GameState) => { geld(x, -Math.round(preis * 0.5), `Strafe · ${wachtVon(sig.sector)}`); stationsPlus(x, key, -2); return [wer(personAn(key).name, personAn(key).farbe)('Die Quittung kommt per Funk. Lasst euch damit hier nicht noch mal erwischen.')]; } },
            ])];
            return [p('Schön, mit euch Geschäfte zu machen. Ihr habt mich nie gesehen.'), funk(`${zahl(g)} Stück sind an Bord. Ich schlage vor, wir verkaufen das nicht direkt neben der Wache.`)];
          } }] : []),
          { text: 'Heimlich die Wache rufen', dann: [], tat: (s) => { aus(); stationsPlus(s, key, 3); geld(s, 8000, `Hinweis auf Schmuggler · ${wachtVon(sig.sector)}`); return [funk('So, ist raus. Halt ihn noch zwei Minuten hin, frag ihn irgendwas nach dem Wetter.'), p('Wetter? Hier draußen? Sag mal, willst du mich … oh nein.')]; } },
          { text: 'Kein Interesse', dann: [], tat: () => { aus(); return [p('Schade. Falls es euch noch einfällt: Ich bin dann nicht mehr hier.')]; } },
        ]),
      ];
    }
    case 'logbuch': {
      const st = signalState(state), i = Math.min(st.log, MORGENROT.length - 1), s0 = MORGENROT[i], buch = wer(`Logbuch der „Morgenrot“, ${s0.titel}`, '#e8d8a8');
      return [
        funk(i === 0 ? 'Das ist ein altes Rumpfstück, bestimmt zwanzig Jahre her. In der Kabine liegt noch ein Logbuch, die Seiten sind zusammengefroren.' : 'Schon wieder ein Stück von der „Morgenrot“! Und hier klemmt auch wieder eine Seite aus dem Logbuch.'),
        buch(s0.text),
        funk(i < 4 ? 'Danach ist die Seite abgerissen. Der Rest vom Schiff muss hier in der Gegend noch irgendwo treiben.' : 'Hinten steht tatsächlich eine Position. Das ist gar nicht weit von hier.', [
          { text: i < 4 ? 'Seite mitnehmen' : 'Position übernehmen', dann: [], tat: (s) => {
            aus();
            st.log = Math.min(5, st.log + 1);
            if (i < 4) { geld(s, 4000, 'Altmetall aus dem Wrack'); return [funk('Ist eingesteckt. Das Altmetall drumherum nimmt mir auch noch jemand ab.')]; }
            neuesSignal(s, 'container', sig.sector, { x: sig.x * 0.6 + 12, z: sig.z * 0.6 - 14 }, 3 * 3600, { ware: WARES.smartchips ? 'smartchips' : 'microchips', n: 400, name: 'Morgenrot', nach: 'zyarth' });
            return [funk('Ist auf der Karte eingetragen. Vierhundert Kisten vom Thron, sagt sie. Mal sehen, ob wir die zurückgeben oder nicht.')];
          } },
        ]),
      ];
    }
    case 'ader': return [
      funk('Schau dir den Brocken an, der glitzert ja richtig! Laut Anzeige ist da Nividium drin, und gar nicht so wenig.'),
      funk('Ein Miner braucht dafür ewig, bis er sich durchgefräst hat. Aber mit dem Handbohrer kommt man gut ran.', [
        { text: 'Selbst abbauen', dann: [], tat: (s) => { aus(); signalState(s).spiel = { game: 'ore', art: 'ader', sector: sig.sector }; return [funk('Dann halt dich fest, ich gehe näher ran.')]; } },
        { text: 'Fundort an die Hütte verkaufen', dann: [], tat: (s) => { aus(); geld(s, 14_000, 'Fundort verkauft'); return [funk('Vierzehntausend, und sie schicken morgen jemanden mit richtigem Gerät. Schneller war Geld selten verdient.')]; } },
      ]),
    ];
    case 'boje': {
      const nachbarn = SECTOR_MAP[sig.sector].links.filter((l) => SECTOR_MAP[l] && !l.startsWith('f-')), z = nachbarn[Math.floor(wuerfel(sig, 1) * nachbarn.length)] ?? sig.sector;
      return [
        funk('Eine alte Datenboje. Die sendet noch, aber keiner hört ihr mehr zu. Sie hat die Marktlisten der ganzen Gegend mitgeschrieben.'),
        funk('Ich kann sie auslesen oder unseren eigenen Sender dranhängen, dann meldet sie uns laufend, was sich ringsum tut.', [
          { text: `Auslesen (alle Lagerbestände in ${sektorKurz(z)})`, dann: [], tat: (s) => { aus(); for (const k of [z, ...SECTOR_MAP[z].npcStations.map((x) => x.id)]) noteMarket(s, k); return [funk(`Hab alles. ${sektorKurz(z)}, jede Station, von heute früh. Danach ist sie ausgegangen, ich glaube, das war ihr letztes bisschen Strom.`)]; } },
          ...(state.credits > 9000 ? [{ text: 'Eigenen Sender dranhängen (6.000 Cr)', dann: [], tat: (s: GameState) => { aus(); geld(s, -6000, 'Sender für die Datenboje'); (s.satellites ??= []).push({ id: s.nextId++, sector: sig.sector, q: ((sig.x >= 0 ? 1 : 0) + (sig.z >= 0 ? 2 : 0)) as 0 | 1 | 2 | 3 }); return [funk('Läuft. Die Boje arbeitet jetzt für uns, alles in diesem Teil des Sektors sehen wir ab sofort ständig.')]; } }] : []),
        ]),
      ];
    }
    case 'spaeher': {
      const key = wacht(sig.sector), w = wer(personAn(key).name, personAn(key).farbe), jagd = SHIP_MAP[ship.cls].role === 'fighter';
      return [
        funk('Leise jetzt. Das da vorn ist ein Xenon-Späher, ganz klein. Der hat die Triebwerke aus und schaut sich in Ruhe alles an.'),
        funk('Uns hat er noch nicht bemerkt, glaube ich.', [
          { text: 'Still liegen bleiben und mitschreiben', dann: [], tat: (s) => { aus(); (s.raidUhr ??= {})[sig.sector] = Math.max(s.raidUhr[sig.sector] ?? 0, 0) + 2 * 3600; stationsPlus(s, key, 3); geld(s, 10_000, `Aufklärung · ${wachtVon(sig.sector)}`); return [funk('Er sendet! Ich habe seinen Kurs und die Frequenz.'), w(`Damit können wir etwas anfangen. Wir fangen den Rest seiner Leute draußen ab, dann habt ihr in ${sec} erst mal Ruhe.`)]; } },
          ...(jagd ? [{ text: 'Angreifen', dann: [], tat: (s: GameState) => { aus(); const h = spawnHostile(s, sig.sector, 'xenon', undefined, 0); h.x = sig.x; h.z = sig.z; return [funk('Er dreht um, und er ist nicht allein! Da kommen noch welche.')]; } }] : []),
          { text: 'Leise verschwinden', dann: [], tat: (s) => { aus(); stationsPlus(s, key, 1); return [funk('Rückwärts, ganz langsam. Ich sage der Wache Bescheid, sobald wir außer Reichweite sind.')]; } },
        ]),
      ];
    }
    default: {
      const ziele = NPC_STATIONS.filter((x) => state.sectors.includes(x.sector) && Math.hypot(x.x - sig.x, x.z - sig.z) > 45), o = ziele[Math.floor(wuerfel(sig, 1) * ziele.length)] ?? NPC_STATIONS[0];
      const leute: [string, string, string][] = [['Hebamme Ruka', '#ffc08a', 'Da kommt ein Kind, und es wartet ganz bestimmt nicht auf mich'], ['Notar Feld', '#c9d6ff', 'Da sitzen zwei Familien, die nur heute miteinander reden'], ['Sängerin Mirelle', '#d0a8ff', 'Um acht geht der Vorhang auf, und ich bin die Einzige, die singt']];
      const [name, farbe, grund] = leute[Math.floor(wuerfel(sig, 2) * leute.length)], p = wer(name, farbe), min = o.sector === sig.sector ? 6 : 14, lohn = Math.round((9000 + 5000 * wuerfel(sig, 3) + (o.sector === sig.sector ? 0 : 12_000)) / 100) * 100;
      return [
        p(`Entschuldigung, fliegt ihr zufällig Richtung ${marketInfo(o.id).name}? Mein Taxi hat gerade den Geist aufgegeben.`),
        funk('Der Fahrer winkt auch schon. Wie eilig ist es denn?'),
        p(`Sehr. ${grund}. Ich zahle ${zahl(lohn)} Cr, und noch etwas drauf, wenn ihr schnell seid.`, [
          { text: `Einsteigen! (in ${min} Minuten da sein)`, dann: [], tat: (s) => { aus(); nimmFahrgast(s, ship, { name, key: o.id, bis: s.time + min * 60, lohn }); return [p('Ihr seid ein Schatz. Wo setze ich mich hin? Auf die Kisten?')]; } },
          { text: 'Tut uns leid, keine Zeit', dann: [], tat: () => { aus(); return [p('Schon gut. Dann winke ich eben weiter.')]; } },
        ]),
      ];
    }
  }
}

/** Nach dem Minispiel einer Begegnung */
export function nachSpiel(state: GameState, sterne: number): Zeile[] {
  const st = signalState(state), g = st.spiel;
  st.spiel = undefined;
  if (!g) return [];
  if (g.art === 'havarie') {
    const p = wer('Ollis, Frachter „Rückenwind“', '#ffc08a');
    if (!sterne) return [p('Na ja, sie tropft noch, aber damit komme ich bis zum Posten. Trotzdem danke, dass ihr euch die Hände schmutzig gemacht habt.')];
    const lohn = [0, 9000, 14_000, 20_000][sterne];
    stationsPlus(state, g.sector, 1 + sterne);
    geld(state, lohn, 'Dank von der „Rückenwind“');
    return [p(`Hört ihr das? Sie schnurrt wieder! Hier, ${zahl(lohn)}, und wehe, ihr sagt Nein. Der Mechaniker am Posten hätte das Doppelte genommen.`)];
  }
  const f = wer('Bordfunk', '#9fd3ff'), wert = [0, 12_000, 24_000, 42_000][sterne];
  if (!wert) return [f('Das meiste ist uns weggebröselt. Schade, es hat wirklich schön geglitzert.')];
  geld(state, wert, 'Nividium verkauft');
  return [f(`Das hat sich gelohnt. Der Händler am Posten hat ${zahl(wert)} Cr dafür gezahlt und gleich gefragt, ob es noch mehr davon gibt.`)];
}
