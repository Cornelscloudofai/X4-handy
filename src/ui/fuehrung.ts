// Geführter Anfang mit Vesh und Nim: je Kapitel eine Folge von Schritten. Ein Schritt kann reden, um etwas bitten und einen
// Teil der Oberfläche einschalten. Bittet er um etwas, bleibt der Satz stehen, bis es getan ist.
// Die Kapitel selbst (Ziel, Lohn) stehen in src/engine/story.ts, die Gespräche der späteren Kapitel in src/data/gespraeche.ts
import { GESPRAECHE, nim, sae, vesh, type Wer, type Zeile } from '../data/gespraeche';
import { MODULE_MAP } from '../data/modules';
import { SHIP_MAP } from '../data/ships';
import { WARES } from '../data/wares';
import { bestRepFor } from '../engine/actions';
import { HUETTE, WERFT, graphenDa, huetteHatVorrat, huetteOhneGraphen, saeAuftrag, wert, zweiteTuatara } from '../engine/anfang';
import { marketPrice } from '../engine/economy';
import type { Teil } from '../engine/guide';
import { claimMission, currentMission, missionComplete } from '../engine/story';
import type { GameState, Ship } from '../engine/types';
import { gleichPause, istMiner, kannFlugplan, rechnungVon, wartet, type FlugplanUI } from './flugplan';
import { fmtInt } from './format';
import { der, gross, vom } from './orte';
import { matches } from './search';

/** Was der Spieler gerade offen hat */
export interface Lage {
  fp: FlugplanUI | null; panel: string | null; tab?: string; sektorenkarte?: boolean;
  /** offenes Fenster; bei der Liste der Module auch Reiter, Suchtext und Reihenfolge */
  fenster?: string | null; reiter?: string; suche?: string; folge?: string;
}
/** Bitte an den Spieler: Satz, dazu ein leuchtender Rahmen um ein Teil der Oberfläche (Selektor) oder ein Schiff auf der Karte */
export interface Bitte { wer: Wer; text: string; ziel?: string; schiff?: string }
export interface Schritt {
  id: string;
  /** beginnt erst, wenn das gilt */
  ab?: (s: GameState, l: Lage) => boolean;
  /** Bitte, solange `ab` noch nicht gilt (z. B. nach dem Laden eines Spielstands mitten in der Aufgabe) */
  vorher?: (s: GameState, l: Lage) => Bitte | null;
  /** spricht auch über diesem offenen Fenster weiter (sonst wartet der Funk, bis es zu ist) */
  fenster?: string;
  oeffnet?: Teil[];
  beginn?: (s: GameState) => void;
  rede?: (s: GameState, l: Lage) => Zeile[];
  bitte?: (s: GameState, l: Lage) => Bitte | null;
  bis?: (s: GameState, l: Lage) => boolean;
  danach?: (s: GameState) => void;
}

/** Vesh lebt, wenn die Karrak im Prolog durchkam (oder er nicht gespielt wurde). Sonst übernimmt Ollo, der Kranführer */
export const veshLebt = (s: GameState): boolean => s.prolog?.karrak !== false;
export const NAMEN: Record<Wer, { name: string; farbe: string }> = {
  vesh: { name: 'Vesh', farbe: '#ffc08a' }, nim: { name: 'Nim', farbe: '#9fd3ff' }, sae: { name: 'Sae', farbe: '#ff9d76' },
  kerra: { name: 'Kerra', farbe: '#e8b878' }, tevka: { name: 'Tevka', farbe: '#b9b0ff' }, dravo: { name: 'Dravo', farbe: '#a9d98f' },
};

const cr = (n: number): string => fmtInt(Math.max(0, Math.round(n)));
const tut = (x: Ship | undefined): boolean => !!x && !!(x.job || x.cargo || x.orders?.length || x.route || x.sectorOrder);
const letzte = (x: Ship | undefined): number => x?.fahrten?.[x.fahrten.length - 1] ?? 0;
/** Schiff, das bei seinem festen Plan deutlich weniger verdient als am Anfang oder schon Pause macht */
const muede = (s: GameState): Ship | undefined => s.ships.find((x) => x.route && !!x.fahrten && x.fahrten.length > 1 && (letzte(x) <= 0.65 * Math.max(...x.fahrten) || !!x.routeNote?.includes('pausiert')));
const lohn = (s: GameState): void => { claimMission(s); };

/** Im Laderaum liegt noch etwas, das niemandem versprochen ist: erst verkaufen */
const restladung = (fp: FlugplanUI): Bitte => fp.nach.length && !fp.suche
  ? { wer: 'vesh', text: 'Gut, dann flieg das erst mal weg.', ziel: '#flugplan .fp-los' }
  : { wer: 'vesh', text: 'Da liegt noch was im Laderaum. Tipp an, wer es haben soll, dann hast du wieder Platz.' };

/** Beim Planen mitreden: was als Nächstes zu tun ist, je nachdem, was schon im Satz steht */
function beimPlanen(s: GameState, fp: FlugplanUI, ware: string): Bitte {
  const sec = 'zhin', w = fp.ware;
  if (!w) return { wer: 'vesh', text: 'Als Erstes sagst du, was du bringen willst. Ich würde die Energiezellen nehmen.', ziel: `#flugplan .fk[data-ware="${ware}"]` };
  if (fp.ladung) return restladung(fp);
  if (!fp.von || fp.suche === 'von') {
    const spruch: Record<string, string> = {
      energycells: 'Genau. Jetzt schau mal auf die Karte. Da steht bei jeder Station, was die Zellen dort kosten. Einkaufen willst du natürlich da, wo es am billigsten ist.',
      claytronics: 'Kannst du machen. Aber die ist so teuer, dass du für dein ganzes Geld nur ein paar Stück bekommst. Der Rest vom Laderaum bleibt dann leer.',
      hullparts: 'Hüllenteile gehen auch, die braucht Sae in der Werft eigentlich immer. Es bleibt nur ein bisschen weniger für dich übrig. Und wo kaufst du sie ein?',
    };
    return { wer: 'vesh', text: spruch[w] ?? `${WARES[w].name}, na gut. Schau auf die Karte, wo du sie am billigsten bekommst.` };
  }
  if (!fp.nach.length) return { wer: 'vesh', text: `Gut, du kaufst also ${vom(s, fp.von, sec)}. Und jetzt andersherum: Wer zahlt dir am meisten dafür? Tipp auf ein gelbes Schild.` };
  if (fp.suche) return { wer: 'vesh', text: 'Schau mal, wer sonst noch was haben will, und tipp auf das Schild, das dir besser gefällt.' };
  const r = rechnungVon(s, fp);
  if (!r || r.n < 1) return { wer: 'vesh', text: 'Das geht so nicht auf. Such dir noch mal einen anderen Käufer aus.', ziel: '#flugplan .fp-neben[data-k="nach"]' };
  if (r.gewinn <= 0) return { wer: 'vesh', text: 'Moment, da würdest du ja draufzahlen. Such dir lieber einen anderen Käufer.', ziel: '#flugplan .fp-neben[data-k="nach"]' };
  if (gleichPause(fp, r) != null) return { wer: 'vesh', text: `Da bleibt dir aber wenig übrig, nur ${cr(r.gewinn)} Credits. Damit würde sie gleich wieder Pause machen. Nimm lieber einen anderen Käufer oder eine andere Ware.` };
  return { wer: 'vesh', text: `Das sieht gut aus. Du zahlst ${cr(r.kosten)} und bekommst ${cr(r.erloes)}, da bleiben dir ${cr(r.gewinn)} Credits. Dann flieg mal los.`, ziel: '#flugplan .fp-los' };
}

const ANFANG: Record<string, (s: GameState) => Schritt[]> = {
  'z-erste': (s) => {
    const a = s.ships[0];
    return [
      {
        id: 'z1-hallo', rede: () => veshLebt(s) ? [
          nim('Vesh, die Tuatara steht ja immer noch da.'),
          vesh('Ja, das sehe ich auch. Guten Morgen erst mal! Hast du heute schon was gegessen?', [
            { text: 'Ja, gerade eben.', dann: [vesh('Schön. Dann können wir ja los.')] },
            { text: 'Nein, ich wollte erst mal fliegen.', dann: [vesh('Dann aber nachher. Ich stelle dir was zurück.')] },
          ]),
          vesh('Also, das Siliziumwerk hat mich heute früh schon zweimal angefunkt. Denen gehen die Energiezellen aus, und beim Handelsposten stapeln die sich bis unter die Decke.'),
          nim('Und warum holen die sich die dann nicht selber?'),
          vesh('Womit denn? Ihr Frachter steht seit dem Angriff bei Sae in der Werft. Deswegen zahlen sie ja auch viel mehr, als die Zellen beim Handelsposten kosten.'),
        ] : [
          vesh('Guten Morgen. Ich bin Ollo, ich fahre eigentlich den Kran in der Werft. Vesh hat ja immer die neuen Leute eingewiesen, und jetzt … na ja, jetzt mache ich das.'),
          nim('Er hat ihr Heft. Da steht alles drin!'),
          vesh('Ja, zum Glück. Also, dem Siliziumwerk gehen die Energiezellen aus, und beim Handelsposten stapeln die sich bis unter die Decke.'),
          nim('Und warum holen die sich die dann nicht selber?'),
          vesh('Womit denn? Ihr Frachter steht seit dem Angriff bei uns in der Werft. Deswegen zahlen sie ja auch viel mehr, als die Zellen beim Handelsposten kosten.'),
        ],
      },
      {
        id: 'z1-plan', bis: () => tut(a),
        bitte: (q, l) => (l.fp ? beimPlanen(q, l.fp, 'energycells') : { wer: 'vesh', text: 'Tipp mal dein Schiff an, dann machen wir zusammen den Flugplan.', schiff: a.id }),
        danach: (q) => { q.speed = 20; },
      },
      {
        id: 'z1-flug', rede: (q) => (missionComplete(q) ? [] : [
          nim('Wie lange dauert das denn?'),
          vesh('Zwei, drei Minuten vielleicht. Ich lasse die Uhr so lange ein bisschen schneller laufen. Das kannst du oben neben deinem Geld auch selber einstellen.'),
        ]),
      },
      {
        id: 'z1-da', ab: missionComplete, beginn: (q) => { q.speed = 5; },
        rede: () => [
          vesh(`So, das war es schon. ${cr(letzte(a))} Credits bleiben für dich übrig.`),
          nim('Fliegen wir gleich noch mal?'),
          vesh('Können wir. Es wird nur jedes Mal ein bisschen weniger, weil die jetzt ja wieder was im Lager haben.'),
        ],
        danach: lohn,
      },
    ];
  },
  'z-immer': (s) => {
    const a = s.ships[0];
    return [
      {
        id: 'z2-immer', oeffnet: ['oft'], bis: (q) => q.ships.some((x) => x.route),
        bitte: (q, l) => !l.fp ? { wer: 'vesh', text: 'Weißt du was, lass das Schiff doch von allein hin und her fliegen. Dann hast du den Kopf frei. Tipp es noch mal an.', schiff: a.id }
          : l.fp.ware && l.fp.nach.length && !l.fp.suche && !l.fp.oft ? { wer: 'vesh', text: 'Im Satz steht noch „einmal“. Tipp mal auf das Wort.', ziel: '#flugplan .fw[data-k="oft"]' }
            : l.fp.ware && l.fp.nach.length && !l.fp.suche ? { wer: 'vesh', text: 'Siehst du, jetzt steht da „immer wieder“. Dann flieg mal los.', ziel: '#flugplan .fp-los' }
              : beimPlanen(q, l.fp, 'energycells'),
      },
      {
        id: 'z2-genug', rede: () => [
          nim('Und wenn die irgendwann genug haben?'),
          vesh('Dann zahlen sie weniger. Und wenn zu wenig übrig bleibt, macht die Tuatara von selbst Pause. Das ist das mit den zehn Prozent im Flugplan.'),
        ],
      },
      {
        id: 'z2-da', ab: missionComplete,
        rede: () => [
          vesh(`Schau mal, wieder ${cr(letzte(a))} Credits. Und du hast nichts dafür gemacht.`),
          nim('Und was machen wir dann die ganze Zeit?'),
          vesh('Na, was wohl. Sae hat gestern Abend noch ein Schiff fertig bekommen.'),
        ],
        danach: (q) => { lohn(q); zweiteTuatara(q); },
      },
    ];
  },
  'z-zwei': (s) => {
    const b = s.ships[1] ?? s.ships[0];
    return [
      {
        id: 'z3-sae', oeffnet: ['flotte'], beginn: huetteHatVorrat, rede: () => [
          sae('Vesh, bist du dran? Die zweite Tuatara ist fertig. Der Sitz quietscht, aber dafür habe ich jetzt wirklich keine Zeit.'),
          vesh('Danke dir, Sae. Stell sie einfach raus, wir finden schon was für sie.'),
        ],
      },
      {
        id: 'z3-flotte', bis: (_, l) => l.fp?.ship === b.id || tut(b),
        bitte: (_, l) => l.fp ? { wer: 'vesh', text: `Das ist die erste. Oben auf den Namen tippen, dann kannst du ${b.name} auswählen.`, ziel: '#flugplan .fp-name' }
          : l.panel === 'fleet' ? { wer: 'vesh', text: 'Die neue steht ganz oben und wartet auf dich. Mach ihr mal einen Flugplan.', ziel: '#panel .ship-row.wartet [data-act="fp-auf"]' }
            : { wer: 'vesh', text: 'Unten in deiner Leiste ist gerade die Flotte angegangen. Da findest du alle deine Schiffe.', ziel: '#nav [data-tab="fleet"]' },
      },
      {
        id: 'z3-claytronik', rede: (q) => (tut(b) ? [] : [
          nim(`Da gibt es ja Claytronik! Die kostet über ${cr(Math.floor(marketPrice(q, 'zhin', 'claytronics') / 100) * 100)} Credits, und zwar ein Stück! Wenn wir die fliegen, sind wir doch reich.`),
          vesh('Dann schau mal auf die Zahl daneben, was dir davon übrig bleibt. Für dein ganzes Geld bekommst du nur ein paar Stück, und der Laderaum bleibt fast leer.'),
          nim('Und warum kauft das dann überhaupt jemand?'),
          vesh('Weil man ohne Claytronik keine Station bauen kann. Dafür brauchst du sie irgendwann auch noch. Heute würde ich etwas anderes nehmen.'),
        ]),
      },
      {
        id: 'z3-plan', bis: () => tut(b),
        bitte: (q, l) => {
          const f = l.fp;
          if (!f) return { wer: 'vesh', text: `${b.name} wartet noch auf einen Flugplan. Du findest sie in der Flotte.`, ziel: l.panel === 'fleet' ? '#panel .ship-row.wartet [data-act="fp-auf"]' : '#nav [data-tab="fleet"]' };
          if (!f.ware) return { wer: 'vesh', text: 'Such dir was aus. Nur vielleicht nicht wieder Energiezellen, sonst fliegen beide zum selben Käufer, und dann ist sein Lager doppelt so schnell voll.' };
          if (f.ware === 'energycells' && !f.nach.length) return { wer: 'vesh', text: 'Energiezellen fliegt ja schon die andere. Wenn du sie trotzdem nimmst, dann bring sie wenigstens zu jemand anderem.' };
          if (f.ware === 'hullparts' && !f.von) return { wer: 'vesh', text: 'Hüllenteile, gute Idee. Die Hütte macht sie selber, da sind sie meistens billiger als beim Handelsposten.' };
          const r = rechnungVon(q, f);
          if (r && r.gewinn <= 0) return { wer: 'nim', text: 'Vesh, da kommt ja Minus raus!' };
          if (gleichPause(f, r) != null) return { wer: 'vesh', text: 'Da bleibt dir zu wenig übrig, damit würde sie gleich wieder Pause machen. Schau mal, ob du woanders billiger einkaufen kannst, oder nimm eine andere Ware.' };
          return null;
        },
      },
      {
        // Bleibt das neue Schiff stehen, bevor es etwas verdient hat, sagt jemand, warum
        id: 'z3-warten', bis: missionComplete,
        bitte: (q, l) => {
          const f = l.fp;
          if (tut(b) && !b.routeNote?.includes('pausiert')) return null;
          if (!f) return { wer: 'vesh', text: `${b.name} steht gerade nur herum, weil dabei zu wenig übrig bleibt. Gib ihr mal eine andere Ware.`, ziel: l.panel === 'fleet' ? `#panel :is([data-act="fp-auf"], .tap)[data-id="${b.id}"]` : '#nav [data-tab="fleet"]' };
          if (f.ladung) return restladung(f);
          if (!f.ware) return { wer: 'vesh', text: 'Neben jeder Ware steht, was dir gerade davon übrig bleibt. Nimm eine mit einer großen Zahl.' };
          const r = rechnungVon(q, f);
          return r && (r.gewinn <= 0 || gleichPause(f, r) != null)
            ? { wer: 'vesh', text: `Damit bleibt dir zu wenig übrig. Tipp im Satz auf „${WARES[f.ware].name}“, dann kannst du etwas anderes aussuchen.`, ziel: '#flugplan .fw[data-k="ware"]' } : null;
        },
      },
      {
        id: 'z3-da', ab: missionComplete, rede: () => [
          vesh(`Siehst du, das ging jetzt ganz ohne mich. ${cr(letzte(b))} Credits mit der ersten Ladung.`),
          nim('Und bei der Claytronik wäre es weniger gewesen?'),
          vesh('Ja. Ob etwas teuer ist, sagt dir nicht viel. Du musst schauen, was zwischen Einkauf und Verkauf übrig bleibt und wie viel davon in den Laderaum passt.'),
        ],
        danach: lohn,
      },
    ];
  },
  'z-voll': () => [
    {
      id: 'z4-handel', oeffnet: ['handel'], bis: (_, l) => l.panel === 'market' || l.panel === 'ware',
      bitte: () => ({ wer: 'vesh', text: 'Der Handel ist jetzt auch angegangen. Da steht immer, was sich gerade lohnt. Schau mal rein.', ziel: '#nav [data-tab="market"]' }),
    },
    {
      id: 'z4-weniger', ab: (q) => !!muede(q) || q.time - q.story.startedAt > 1500, oeffnet: ['lager', 'kaeufer'],
      rede: (q) => {
        const x = muede(q) ?? q.ships.find((y) => y.route) ?? q.ships[0], w = WARES[x.route?.ware ?? 'energycells'].name;
        const ort = x.route ? x.route.to : null, key = ort && ort.kind === 'market' ? ort.market ?? ort.sector : HUETTE, von = x.route?.from.kind === 'market' ? x.route.from.market ?? x.route.from.sector : 'zhin';
        const pause = !!x.routeNote?.includes('pausiert');
        return [
          nim(pause ? `Vesh, ${x.name} fliegt gar nicht mehr los! Ist sie kaputt?` : `Vesh, am Anfang hat eine Fahrt ${cr(Math.max(...(x.fahrten ?? [0])))} Credits gebracht, und jetzt sind es nur noch ${cr(letzte(x))}. Klaut da einer?`),
          vesh(`Nein, nein. ${gross(der(q, key, 'zhin'))} hat jetzt einfach genug ${w}. Wer das Lager voll hat, zahlt eben nicht mehr so viel.`),
          nim(`Und ${vom(q, von, 'zhin')} werden sie auch immer teurer. Vorhin waren sie noch billiger!`.replace(/^Und vom /, 'Und beim ').replace(/^Und von der /, 'Und bei der ')),
          vesh('Weil wir denen die ganzen billigen weggekauft haben. Wenn da eine Weile keiner kommt, füllt sich das wieder, und dann stimmen die Preise auch wieder.'),
          vesh(`Aber andere brauchen ja auch ${w}. Du kannst in einen Flugplan mehrere Käufer eintragen, dann fliegt sie immer zu dem, der gerade am meisten zahlt.`),
        ];
      },
    },
    {
      id: 'z4-zweiter', bis: missionComplete,
      bitte: (q, l) => {
        const x = q.ships.find((y) => y.id === l.fp?.ship && y.route) ?? muede(q) ?? q.ships.find((y) => y.route) ?? q.ships[0];
        if (!l.fp) return { wer: 'vesh', text: `Mach mal den Flugplan von ${x.name} auf.${l.panel && l.panel !== 'fleet' && l.panel !== 'ship' ? ' Du findest sie in der Flotte.' : ''}`,
          ziel: l.panel === 'fleet' ? `#panel :is([data-act="fp-auf"], .tap)[data-id="${x.id}"]` : l.panel === 'ship' ? '#panel [data-act="fp-auf"]' : l.panel ? '#nav [data-tab="fleet"]' : undefined, schiff: l.panel ? undefined : x.id };
        if (l.fp.ladung) return restladung(l.fp);
        if (!l.fp.oft && !l.fp.suche) return { wer: 'vesh', text: 'Mehrere Käufer gehen nur, wenn da „immer wieder“ steht.', ziel: '#flugplan .fw[data-k="oft"]' };
        if (!l.fp.von || !l.fp.nach.length) return null;
        if (l.fp.nach.length < 2 && !l.fp.dazu) return { wer: 'vesh', text: 'Drück mal auf „Weiterer Käufer“. Dann siehst du auf der Karte, wer sonst noch was haben will.', ziel: '#flugplan [data-act="fp-dazu"]' };
        if (l.fp.nach.length < 2) return { wer: 'vesh', text: 'Jetzt tipp noch ein zweites gelbes Schild an. Der kleine Balken zeigt dir, wie voll das Lager da ist. Je leerer, desto besser zahlen sie.' };
        return { wer: 'vesh', text: 'Genau so. Dann drück noch auf Losfliegen.', ziel: '#flugplan .fp-los' };
      },
    },
    {
      id: 'z4-da', ab: missionComplete, rede: () => [
        nim('Und wenn der zweite dann auch voll ist?'),
        vesh('Dann nimmst du für eine Weile eine andere Ware. Irgendjemandem fehlt hier immer irgendwas, du musst nur nachsehen.'),
      ],
      danach: lohn,
    },
  ],
  'z-huette': () => [
    {
      id: 'z5-aus', oeffnet: ['ketten'], beginn: huetteOhneGraphen,
      rede: () => [
        nim('Vesh, bei der Metallhütte brennt ja gar kein Licht mehr.'),
        vesh('Oh je. Dann stehen die Öfen. Das passiert, wenn ihnen eine Sorte Rohstoff ausgeht. Da können sie von allem anderen noch so viel haben.'),
        nim('Und was fehlt ihnen?'),
        vesh('Das kannst du nachsehen. Unter Handel steht jetzt bei jeder Fabrik, woraus sie was macht.'),
      ],
    },
    {
      id: 'z5-bringen', bis: (q) => graphenDa(q) || missionComplete(q),
      bitte: (q, l) => {
        if (l.fp) {
          if (l.fp.ware === 'graphene' && !l.fp.nach.includes(HUETTE)) return { wer: 'vesh', text: 'Das Graphen muss zur Metallhütte.' };
          if (l.fp.ware === 'graphene') return { wer: 'vesh', text: 'Für dich selbst bleibt bei dem Graphen fast nichts übrig, das siehst du ja. Flieg es trotzdem hin, und dann schauen wir, was mit den Hüllenteilen passiert.', ziel: '#flugplan .fp-los' };
          return { wer: 'vesh', text: 'Der Hütte fehlt aber etwas anderes. Schau noch mal unter Handel nach.' };
        }
        if (q.ships.some((x) => x.cargo?.ware === 'graphene' || x.job?.ware === 'graphene' || x.orders?.some((o) => o.ware === 'graphene'))) return null;
        if (l.panel === 'market') return { wer: 'vesh', text: 'Da ist die Metallhütte. Was gelb umrandet ist, fehlt ihr. Tipp es an, dann geht gleich der Flugplan dafür auf.', ziel: `#panel [data-key="k-${HUETTE}-hullparts"] .kt-zutat.leer` };
        return { wer: 'vesh', text: 'Schau mal unter Handel, was der Metallhütte fehlt.', ziel: '#nav [data-tab="market"]' };
      },
    },
    {
      id: 'z5-warten', rede: (q) => (missionComplete(q) ? [] : [
        vesh('So, das Graphen ist da. Jetzt brauchen die Öfen ein bisschen, bis sie wieder heiß sind.'),
        nim('Ich schaue solange aus dem Fenster.'),
      ]),
    },
    {
      id: 'z5-da', ab: missionComplete, rede: (q) => {
        const v = wert(q, 'huelle') ?? 0, j = Math.round(marketPrice(q, HUETTE, 'hullparts'));
        return [
          nim('Da brennt wieder Licht!'),
          vesh(j < v * 0.97 ? `Und jetzt schau dir mal die Hüllenteile an. Vorhin haben sie ${cr(v)} Credits gekostet, jetzt nur noch ${cr(j)}, weil wieder welche gemacht werden.` : 'Und es kommen wieder Hüllenteile raus. Die werden jetzt nach und nach billiger, wenn wieder genug davon da sind.'),
          nim('Also haben wir denen was gebracht, damit wir hinterher billiger einkaufen können?'),
          vesh('Ja, und Sae auch. Aus Erz und Energiezellen wird Metall, aus Metall und Graphen werden Hüllenteile, und daraus baut Sae ihre Schiffe. Wenn vorne was fehlt, warten hinten alle.'),
          nim('Und wo wird die Claytronik gemacht?'),
          vesh('In Zhin gar nicht. Deshalb ist sie ja so teuer.'),
        ];
      },
      danach: lohn,
    },
  ],
  'z-auftrag': (s) => {
    const auftrag = () => s.contracts.find((c) => c.market === WERFT && c.ware === 'hullparts' && (c.status === 'offer' || c.status === 'active'));
    return [
      {
        id: 'z6-sae', oeffnet: ['auftraege', 'vorschlag'], beginn: (q) => { saeAuftrag(q); }, rede: () => [
          sae('Sagt mal, wer von euch hat denn die Hütte wieder zum Laufen gebracht?'),
          nim('Wir!'),
          sae('Na, dann seid ihr genau die Richtigen. Hier liegt einer ohne Heckplatten auf dem Dock, und ich habe kein einziges Hüllenteil mehr. Ich brauche achtzig Stück, und ich zahle ordentlich, wenn es schnell geht.'),
          vesh('Das ist ein Lieferauftrag. Die stehen ab jetzt unter Aufträge.'),
        ],
      },
      {
        id: 'z6-plan', bis: (q) => missionComplete(q) || auftrag()?.status === 'active',
        bitte: (q, l) => {
          const c = auftrag() ?? saeAuftrag(q);
          if (l.fp?.auftrag === c.id) return !l.fp.von || l.fp.suche ? { wer: 'vesh', text: 'Wohin es geht, steht hier schon fest. Schau nach, wo die Hüllenteile gerade am billigsten sind.' }
            : { wer: 'vesh', text: 'Gut, dann nimm den Auftrag an und flieg los. Sae wartet drauf.', ziel: '#flugplan .fp-los' };
          if (l.fp) return null;
          return l.panel === 'missions' ? { wer: 'vesh', text: `Das hier ist der von Sae. Tipp auf ${c.status === 'active' ? '„Schiff schicken“' : 'Flugplan'}.`, ziel: `#panel [data-act="fp-auf"][data-auftrag="${c.id}"]` } : { wer: 'vesh', text: 'Schau mal unter Aufträge.', ziel: '#nav [data-tab="missions"]' };
        },
      },
      {
        id: 'z6-da', ab: missionComplete, rede: () => [
          sae('Sind angekommen, danke! Das Geld ist schon bei dir.'),
          vesh('Bei einem Auftrag bekommst du mehr, weil es eilt. Dafür wartet er nicht ewig. Wenn du gerade kein Schiff frei hast, lass ihn ruhig liegen, es kommt immer wieder einer.'),
        ],
        danach: lohn,
      },
    ];
  },
  'z-allein': (s) => [
    {
      id: 'z7-weg', oeffnet: ['mehr'], rede: () => [
        vesh(veshLebt(s) ? 'Ich muss für zwei Tage rüber nach Tharka, die Karrak braucht neue Dichtungen.' : 'Ich muss für zwei Tage rüber nach Tharka, die haben da noch Teile für meinen Kran.'),
        nim('Darf ich mit?'),
        vesh('Nein, du bleibst hier und hilfst. Ihr habt doch jetzt alles einmal gemacht, ihr kommt gut ohne mich zurecht.'),
        nim('Und wenn wir nicht mehr weiterwissen?'),
        vesh('Dann schaut ihr nach, wem was fehlt. Viel mehr mache ich ehrlich gesagt auch nicht.'),
        nim('Wetten, wir schaffen hunderttausend Credits, bis du wieder da bist?'),
      ],
    },
    {
      // Aus Veshs Heft wird der Handelscomputer (engine/forschung.ts)
      id: 'z7-heft', oeffnet: ['forschung'], ab: (q) => { const m = currentMission(q), p = m?.progress(q); return !!p && p.cur >= p.target * 0.2; }, rede: () => [
        nim('Vesh hat ihr Heft hiergelassen! Das lag auf dem Tisch, unter dem Frühstück.'),
        sae('Dann leg es bitte wieder hin. Da steht drin, was hier in elf Jahren irgendwer irgendwohin geflogen hat.'),
        nim('Ja, eben! Da steht, wann die Hütte Erz gekriegt hat und wann sie wieder neues wollte. Wenn man das ausrechnet, weiß man doch, wie viel die in der Stunde braucht.'),
        sae('Elf Jahre willst du ausrechnen? Im Kopf?'),
        nim('Nein, mit dem alten Rechner aus der Werkstatt! Der geht noch, der braucht bloß neue Speicher.'),
        sae('Die kosten aber was. Da musst du schon fragen, wer das bezahlt.'),
        nim('Ich hab es unter Handel aufgeschrieben. Dann wissen wir immer, ob ein Schiff reicht oder ob wir zwei schicken müssen.'),
      ],
    },
    {
      id: 'z7-halb', ab: (q) => { const m = currentMission(q), p = m?.progress(q); return !!p && p.cur >= p.target * 0.5; }, rede: (q) => (missionComplete(q) ? [] : [
        nim('Wir haben schon über die Hälfte! Soll ich Vesh Bescheid sagen?', [
          { text: 'Ja, mach das.', dann: [nim('Hab ich schon! Vesh hat gesagt, wir sollen das Schlafen nicht vergessen.')] },
          { text: 'Nein, das wird eine Überraschung.', dann: [nim('Gut. Dann sage ich gar nichts. Ich bin richtig gut im Nichtssagen.')] },
        ]),
      ]),
    },
    {
      id: 'z7-da', ab: missionComplete, rede: () => [
        vesh('Da bin ich wieder. Und, steht noch alles?'),
        nim('Wir haben hunderttausend Credits verdient!'),
        vesh('Hundert… wie viel? In den zwei Tagen? Dafür bin ich früher ein halbes Jahr geflogen.'),
        nim('Es stand halt überall was herum, und woanders hat es gefehlt.'),
      ],
      danach: lohn,
    },
  ],
  'z-drittes': (s) => [
    {
      id: 'z8-auf', oeffnet: ['galaxie'], rede: () => [
        vesh('Mit zwei Schiffen kommst du bald nicht mehr weiter. Es fehlt ja überall was, und du kannst nicht überall gleichzeitig sein.'),
        nim('Dann nehmen wir einen Miner! Der holt Erz aus den Steinen!'),
        vesh('Kann man machen. Da kostet dich der Einkauf nichts, und die Hütte und das Siliziumwerk brauchen immer Nachschub. Eine dritte Tuatara kann dafür jede Ware fliegen. Such dir aus, was dir lieber ist.'),
        sae(`Sag mir einfach in der Flotte Bescheid, was es werden soll. Nur geschenkt ist das leider nicht, so eine Tuatara kostet ${fmtInt(Math.round(SHIP_MAP.tuatara.price / 1000) * 1000)} Credits. Wenn es noch nicht reicht, fliegt ihr halt vorher noch ein paar Ladungen.`),
      ],
    },
    {
      id: 'z8-da', ab: missionComplete, rede: () => {
        const n = s.ships[s.ships.length - 1];
        return [
          sae(`${n.name} ist startklar. Und nein, dieses Mal quietscht der Sitz nicht.`),
          vesh('Dann gib ihr gleich einen Flugplan, sonst steht sie nur herum. Wenn du oben auf den Namen vom Sektor tippst, siehst du übrigens auch die Nachbarn. Die haben ganz andere Preise als wir.'),
        ];
      },
      danach: lohn,
    },
  ],
};

/** Weg zu „Modul einplanen“: je nachdem, was gerade offen ist, der passende Satz mit Rahmen (Leiste, Station, Reiter, Knopf) */
function planen(l: Lage, st: string | undefined, wer: Wer, [leiste, station, reiter, knopf]: string[]): Bitte | null {
  if (l.fp) return null;
  if (l.panel === 'station') return l.tab === 'modules' ? { wer, text: knopf, ziel: '#panel [data-act="modal-modules"]' } : { wer, text: reiter, ziel: '#panel [data-act="station-tab"][data-tab="modules"]' };
  return l.panel === 'stations' ? { wer, text: station, ziel: `#panel [data-act="open-station"][data-id="${st}"]` } : { wer, text: leiste, ziel: '#nav [data-tab="stations"]' };
}
/** Weg zu „Für deine Station arbeiten lassen“ bei einem freien Schiff (Leiste, Zeile in der Flotte, Knopf) */
function zuteilen(l: Lage, x: Ship, [leiste, zeile, knopf]: string[]): Bitte {
  return l.panel === 'ship' ? { wer: 'vesh', text: knopf, ziel: '#panel .plan-karte [data-act="home-modal"]' }
    : l.panel === 'fleet' ? { wer: 'vesh', text: zeile, ziel: `#panel [data-act="open-ship"][data-id="${x.id}"]` } : { wer: 'vesh', text: leiste, ziel: '#nav [data-tab="fleet"]' };
}
/** Gibt es das Modul schon, oder ist es wenigstens eingeplant? */
const modulDa = (s: GameState, re: RegExp): boolean => s.stations.some((x) => [...x.modules, ...(x.queue ?? []), ...(x.build ? [x.build] : [])].some((m) => re.test(m.def)));
const miner = (s: GameState, gas: boolean): Ship[] => s.ships.filter((x) => istMiner(x) && (SHIP_MAP[x.cls].storage === 'Liquid') === gas);

/**
 * Spätere Kapitel: Geführt wird nur, was zum ersten Mal vorkommt (eigener Miner, zweite Zutat, neue Station, Bauplan, Nachbarsektor).
 * Was man schon einmal gemacht hat, muss niemand mehr zeigen.
 */
const SPAETER: Record<string, (s: GameState) => Schritt[]> = {
  metals: (s) => [
    {
      id: 'metall-miner', bis: (q) => missionComplete(q) || miner(q, false).some((x) => x.home || x.sectorOrder?.to),
      rede: () => (miner(s, false).some((x) => x.home || x.sectorOrder?.to) ? [] : [
        vesh('Das Erz kaufst du im Moment bei den Händlern. Das geht schon, aber da bleibt von jedem Stück Metall nicht mehr viel für dich übrig.'),
        nim('In den Steinen liegt es doch umsonst herum!'),
        vesh('Eben. Mit einem eigenen Miner kostet dich das Erz gar nichts, und der fliegt von ganz allein für deine Halle.'),
      ]),
      bitte: (q, l) => {
        const frei = miner(q, false)[0];
        if (l.fp) return null;
        if (frei) return zuteilen(l, frei, ['Du hast ja schon einen Miner. Schau mal in die Flotte, der könnte auch für deine Halle fliegen.', `${frei.name} verkauft sein Erz noch an andere. Tipp mal drauf.`, 'Und jetzt hier, dann bringt er das Erz gleich zu dir.']);
        const preis = SHIP_MAP.tuatara_min.price;
        if (q.credits < preis) return { wer: 'vesh', text: `Der kleine Miner für Erz kostet ${cr(preis)} Credits. Das hast du bald zusammen, lass deine Schiffe einfach weiterfliegen.` };
        return l.panel === 'fleet' ? { wer: 'vesh', text: 'Ganz unten auf „Schiff kaufen“. Nimm ruhig den kleinen Miner für Mineralien, der reicht für den Anfang.', ziel: '#panel [data-act="buyship-modal"]' }
          : { wer: 'vesh', text: 'Miner gibt es da, wo du auch die Tuatara gekauft hast. Mach mal die Flotte auf.', ziel: '#nav [data-tab="fleet"]' };
      },
    },
    {
      id: 'metall-weg', ab: (q) => missionComplete(q) || (currentMission(q)?.progress(q).cur ?? 0) >= 500, rede: (q) => (missionComplete(q) ? [] : [
        nim('Und wo geht das ganze Metall jetzt eigentlich hin?'),
        sae('Das meiste holen die Händler ab. Die Metallhütte kauft auch immer was dazu, die macht Hüllenteile draus.'),
        vesh('Merk dir das mal. Wenn ihr irgendwann noch Graphen habt, könnt ihr die Hüllenteile gleich hier machen, und dann muss keiner mehr für jede Zutat einzeln losfliegen.'),
      ]),
    },
  ],
  trader: () => [
    {
      id: 'haendler-heim', bis: missionComplete,
      bitte: (q, l) => {
        const t = q.ships.filter((x) => kannFlugplan(x) && !istMiner(x)), x = t.find((y) => wartet(q, y)) ?? t.find((y) => y.routeNote?.includes('pausiert')) ?? t[t.length - 1];
        return x && !l.fp ? zuteilen(l, x, ['Such dir in der Flotte eins aus. Am besten das, das gerade am wenigsten verdient.', `Nimm doch ${x.name}.`, 'Hier, für die Station arbeiten lassen. Den Flugplan brauchst du dann nicht mehr, sie sieht selber nach, was fehlt.']) : null;
      },
    },
  ],
  graphene: (s) => [
    {
      id: 'graphen-plan', bis: (q) => missionComplete(q) || (modulDa(q, /^storage_liquid/) && modulDa(q, /^prod_graphene/) && miner(q, true).length > 0),
      bitte: (q, l) => {
        const st = (q.stations.find((x) => x.modules.some((m) => /^storage_liquid/.test(m.def))) ?? q.stations[0])?.id;
        if (!modulDa(q, /^storage_liquid/)) return planen(l, st, 'vesh', ['Fang mit dem Flüssiglager an, sonst weiß das Schiff nachher nicht, wohin mit dem Methan. Das geht wieder über die Stationen.', 'Dann mal rein da.', 'Wieder oben auf „Module“.', 'Unter „Modul einplanen“ gibt es bei den Lagern auch eins für Flüssiges.']);
        if (!modulDa(q, /^prod_graphene/)) return planen(l, st, 'vesh', ['Gut, das Lager ist bestellt. Jetzt fehlt noch die Halle, die aus dem Methan Graphen macht.', 'Nimm dieselbe Station, da kommt ja auch das Lager hin.', 'Und auf „Module“.', 'Das Graphen steht in der Liste bei der Produktion. Oder du tippst es oben ins Suchfeld, das kennst du ja schon.']);
        if (l.fp) return null;
        return l.panel === 'fleet' ? { wer: 'vesh', text: 'Bei den Minern sind auch welche für Gas dabei. So einen brauchst du für das Methan.', ziel: '#panel [data-act="buyship-modal"]' }
          : { wer: 'vesh', text: 'Fehlt nur noch das Schiff, das dir das Methan holt. Ein Gas-Miner, den kaufst du wie immer in der Flotte.', ziel: '#nav [data-tab="fleet"]' };
      },
    },
    {
      id: 'graphen-kette', ab: (q) => missionComplete(q) || (currentMission(q)?.progress(q).cur ?? 0) > 0, rede: (q) => (missionComplete(q) ? [] : [
        nim(`Da kommt Graphen raus! Und Metall machen wir auch schon${s.stations.length > 1 ? '' : ', gleich daneben'}.`),
        vesh('Und was macht die Hütte aus den beiden?'),
        nim('Hüllenteile!'),
        vesh('Siehst du. Dir fehlt eigentlich nur noch eine Halle, dann hast du alles beisammen, was Sae für ihre Rümpfe braucht.'),
      ]),
    },
  ],
  second: () => [
    {
      id: 'zweite-station', bis: (q) => missionComplete(q),
      bitte: (_, l) => l.fp ? null
        : l.panel === 'stations' ? { wer: 'sae', text: 'Hier unten auf „Neue Station gründen“. Danach tippst du auf der Karte auf einen freien Platz, am besten gleich neben ein Feld.', ziel: '#panel [data-act="place-start"]' }
          : { wer: 'sae', text: 'Such dir den Platz selber aus. Das machst du auch bei den Stationen.', ziel: '#nav [data-tab="stations"]' },
    },
  ],
  hull: () => [
    {
      id: 'huelle-plan', bis: (q) => missionComplete(q) || q.blueprints.includes('prod_hullparts'),
      bitte: (q, l) => {
        if (l.fp || l.panel) return null;
        const braucht = MODULE_MAP.prod_hullparts.repRequired, hat = bestRepFor(q, 'prod_hullparts').rep;
        if (hat < braucht) return { wer: 'vesh', text: `Der Vertreter gibt den Bauplan nur Leuten, die er kennt. Er will Ruf ${braucht} sehen, und du bist bei ${Math.floor(hat)}. Mit Lieferaufträgen geht das am schnellsten.` };
        return { wer: 'vesh', text: 'Den Bauplan für die Hüllenteile kaufst du beim Vertreter. Tipp auf der Karte den Handelsposten an, dann siehst du ihn.', ziel: '#card [data-act="open-vendor"]' };
      },
    },
  ],
  license: () => [
    {
      id: 'lizenz-karte', bis: (q, l) => missionComplete(q) || !!l.sektorenkarte,
      bitte: (_, l) => l.fp || l.panel ? null : { wer: 'vesh', text: 'Tipp mal ganz oben links auf Zhin, dann siehst du die Nachbarn. Wenn du einen davon antippst, steht da, was die Lizenz kostet und ob sie dich schon gut genug kennen.', ziel: '#hud .hb-sector' },
    },
  ],
  'x-signal': () => [
    {
      id: 'spaeher-karte', bis: (q, l) => missionComplete(q) || !!l.sektorenkarte,
      bitte: (_, l) => l.fp || l.panel ? null : { wer: 'tevka', text: 'Späher gibt es bei uns in Rhy’s Defiance! Oben auf den Namen vom Sektor, dann auf uns, und dann auf „Erkundung“. Ich mache schon mal Platz am Dock.', ziel: '#hud .hb-sector' },
    },
  ],
};

/** Steht die Halle für Metall bei diesem Suchtext in der Liste? */
const zeigtMetall = (suche: string): boolean => matches(suche, MODULE_MAP.prod_refinedmetals.name, WARES.refinedmetals.name);

/** Beim ersten eigenen Bau: wo man das Modul einplant, wie man es in der langen Liste findet und woher das Material kommt */
const bauSchritte = (s: GameState): Schritt[] => {
  const st = s.stations[0], geplant = (q: GameState): boolean => missionComplete(q) || modulDa(q, /^prod_refinedmetals/);
  // Liste zwischendurch zugemacht: wieder dorthin führen
  const zurListe = (l: Lage): Bitte | null => planen(l, st?.id, 'sae', ['Wir waren noch gar nicht fertig mit der Halle. Geh noch mal zu den Stationen.', `Und wieder auf ${st?.name ?? 'deine Station'}.`, 'Da oben auf „Module“.', 'Hier auf „Modul einplanen“, dann geht die Liste wieder auf.']);
  const liste = (q: GameState, l: Lage): boolean => geplant(q) || l.fenster === 'modules', knopf = '#modal [data-act="queue"][data-def="prod_refinedmetals"]', feld = '#modal .searchbox';
  return [
    {
      id: 'bau-planen', bis: liste,
      bitte: (_, l) => planen(l, st?.id, 'sae', [
        'Unten sind jetzt die Stationen angegangen. Da legen wir fest, wo die Halle hinkommt.', `Da ist ja ${st?.name ?? 'deine Station'}. Tipp mal drauf.`,
        'Jetzt oben auf „Module“.', 'Hier auf „Modul einplanen“. Dann siehst du alles, was man bauen kann.']),
    },
    {
      id: 'bau-liste', fenster: 'modules', ab: liste, vorher: (_, l) => zurListe(l), bis: (q, l) => geplant(q) || l.folge === 'za',
      rede: (q) => (geplant(q) ? [] : [
        nim('Das sind aber viele! Müssen wir die jetzt alle durchlesen?'),
        sae('Um Himmels willen, nein, da sitzen wir ja morgen noch hier. Die stehen nach dem Alphabet, also A ganz oben und Z ganz unten.'),
        nim('Aber Veredelte Metalle fängt doch mit V an. Dann steht das ja fast am Ende!'),
      ]),
      bitte: (_, l) => (l.fenster !== 'modules' ? zurListe(l)
        : { wer: 'sae', ziel: '#modal [data-act="modul-folge"][data-folge="za"]', text: l.folge === 'preis' ? 'So stehen die billigsten oben, das ist auch manchmal praktisch. Jetzt tipp aber mal auf „Z–A“.' : 'Ja, eben. Deshalb drehst du die Liste einfach um. Tipp da mal auf „Z–A“.' }),
    },
    {
      id: 'bau-suche', fenster: 'modules', ab: liste, vorher: (_, l) => zurListe(l), bis: (q, l) => geplant(q) || ((l.suche ?? '').trim().length > 2 && zeigtMetall(l.suche!)),
      rede: (q, l) => (geplant(q) ? [] : [
        // nach dem Laden steht die Liste wieder auf A–Z, dann passt Nims Satz nicht
        ...(l.folge === 'za' ? [nim('Jetzt fängt es hinten an! Da muss man nur noch ein kleines Stück schieben, dann kommt es schon.')] : []),
        sae('Und wenn du weißt, wie das Ding heißt, geht es noch schneller. Ganz oben ist ein Suchfeld, da schreibst du einfach ein Stück vom Namen rein.'),
      ]),
      bitte: (_, l) => (l.fenster !== 'modules' ? zurListe(l)
        : { wer: 'sae', ziel: feld, text: (l.suche ?? '').trim().length > 2 ? 'Nein, damit findest du sie nicht. Schreib einfach „Metall“.' : 'Tipp mal in das Feld und schreib „Metall“. Den ganzen Namen brauchst du gar nicht.' }),
    },
    {
      id: 'bau-nehmen', fenster: 'modules', ab: liste, vorher: (_, l) => zurListe(l), bis: geplant,
      bitte: (_, l) => (l.fenster !== 'modules' ? zurListe(l)
        : l.suche && !zeigtMetall(l.suche) ? { wer: 'sae', ziel: feld, text: 'Jetzt ist sie wieder weg. Schreib noch mal „Metall“ in das Feld.' }
          : !l.suche && l.reiter !== 'production' ? { wer: 'sae', ziel: '#modal [data-act="modules-cat"][data-cat="production"]', text: 'Die Halle steht bei „Produktion“.' }
            : { wer: 'sae', ziel: knopf, text: 'Da ist sie ja. Da steht auch gleich, was die Halle in der Stunde verbraucht und was dabei rauskommt, und darunter, was du zum Bauen brauchst. Jetzt nur noch auf „Einplanen“.' }),
    },
    {
      id: 'bau-zu', fenster: 'modules', bis: (_, l) => l.fenster !== 'modules',
      bitte: () => ({ wer: 'sae', ziel: '#modal .modal-foot [data-act="modal-close"]', text: 'Das war es schon, die Halle ist eingeplant. Mit „Fertig“ machst du die Liste wieder zu.' }),
    },
    {
      id: 'bau-holen', rede: (q) => (missionComplete(q) ? [] : [
        sae('Gut, der Platz ist abgesteckt. Jetzt fehlt nur noch das ganze Material.'),
        nim('Bringt das jemand vorbei?'),
        vesh('Manchmal kommt ein Händler und bringt was mit, aber darauf würde ich mich nicht verlassen. Hol es lieber selber. Im Flugplan steht jetzt vorne, was deine Station zum Bauen braucht. Und gib nicht alles auf einmal aus, sonst können die anderen Schiffe nichts mehr einkaufen.'),
      ]),
    },
    {
      // einmal zeigen, wo das steht – danach weiß man, wie man baut
      id: 'bau-flug', bis: (q) => missionComplete(q) || q.ships.some((x) => [x.job, x.route, ...(x.orders ?? [])].some((o) => o?.to.kind === 'station')),
      bitte: (q, l) => {
        if (l.fp && !l.fp.ware) return { wer: 'vesh', text: 'Ganz oben steht, was für die Halle fehlt. Tipp einfach eins davon an.', ziel: '#flugplan .fk.bau' };
        if (l.fp?.nach.some((o) => o.startsWith('st:'))) {
          const r = rechnungVon(q, l.fp);
          return r?.grenze === 'geld' && r.n < 1 ? { wer: 'vesh', text: 'Dafür reicht dein Geld gerade nicht. Lass erst mal alle Schiffe noch ein paar Ladungen fliegen, das Material läuft dir ja nicht weg.' } : null;
        }
        if (l.fp) return { wer: 'vesh', text: 'Das ist noch der alte Flugplan. Tipp mal auf die Ware, dann zeigt er dir auch, was für die Halle fehlt.', ziel: '#flugplan .fw[data-k="ware"]' };
        const frei = q.ships.filter((y) => kannFlugplan(y) && !istMiner(y)), x = frei.find((y) => wartet(q, y)) ?? frei.find((y) => !y.job && !y.cargo) ?? frei[0] ?? q.ships[0];
        return l.panel === 'fleet' ? { wer: 'vesh', text: `${x.name} hat gerade Zeit, nimm die.`, ziel: `#panel :is([data-act="fp-auf"], .tap)[data-id="${x.id}"]` }
          : l.panel === 'ship' ? { wer: 'vesh', text: 'Jetzt noch auf den Flugplan.', ziel: '#panel [data-act="fp-auf"]' }
            : { wer: 'vesh', text: 'Such dir in der Flotte ein Schiff aus, das das Material holt.', ziel: '#nav [data-tab="fleet"]' };
      },
    },
  ];
};

/** Alle Schritte eines Kapitels in ihrer Reihenfolge */
export function schritteVon(state: GameState, kap: string): Schritt[] {
  const z = ANFANG[kap]?.(state);
  if (z) return state.guide ? z : [];
  const g = GESPRAECHE[kap];
  if (!g) return [];
  // Spielstände von früher mitten im Kapitel: kein Anfangsgespräch mehr, nur noch der Abschluss
  const frisch = !!state.guide || state.time - state.story.startedAt < 300;
  return [
    { id: `${kap}-auf`, ...(kap === 'refinery' ? { oeffnet: ['stationen', 'vorfaelle'] as Teil[] } : kap === 'metals' ? { oeffnet: ['planer'] as Teil[] } : {}), rede: (s) => (frisch && !missionComplete(s) ? g.auf(s) : []) },
    ...(!state.guide ? [] : kap === 'refinery' ? bauSchritte(state) : SPAETER[kap]?.(state) ?? []),
    { id: `${kap}-zu`, ab: missionComplete, rede: g.zu, danach: lohn },
  ];
}

/** „Vesh fragen“: erst ein Anstoß, dann genauer. Späteren Kapiteln hilft der Hinweis aus der Kampagne */
const FRAGEN: Record<string, Zeile[]> = {
  'z-erste': [vesh('Du kaufst irgendwo ein, wo viel davon herumliegt, und verkaufst da, wo es fehlt. Das ist eigentlich schon alles.')],
  'z-immer': [vesh('Mach den Flugplan von der Tuatara auf und tipp auf das Wort „einmal“.')],
  'z-zwei': [vesh('Such dir eine Ware aus, bei der eine große Zahl steht. Die ist das, was für dich übrig bleibt.'), vesh('Die Metallhütte macht die Hüllenteile selber, und Sae braucht sie in der Werft. Das würde ich mal ausprobieren.')],
  'z-voll': [vesh('Im Flugplan steht jetzt unten „Weiterer Käufer“. Wenn du da draufdrückst, zeigt dir die Karte, wer sonst noch was davon haben will.'), vesh('Schau dabei auf die kleinen Balken an den Schildern. Wo das Lager leer ist, zahlen sie am besten.')],
  'z-huette': [vesh('Unter Handel stehen die Warenketten. Bei der Hütte ist gelb umrandet, was fehlt.'), vesh('Graphen gibt es beim Handelsposten. Eine Ladung reicht schon, damit die Öfen wieder angehen.')],
  'z-auftrag': [vesh('Geh auf Aufträge, da steht der von Sae. Die Hütte verkauft die Hüllenteile am billigsten.')],
  'z-allein': [nim('Vesh hat gesagt, wir sollen nachsehen, wem was fehlt. Unter Handel steht oben, was gerade am meisten bringt!'), nim('Wenn ein Schiff Pause macht, müssen wir ihm eine andere Ware geben. Das hat Vesh auch immer so gemacht.')],
  'z-drittes': [vesh('In der Flotte ganz unten ist „Schiff kaufen“. Nimm eins, das zu dem passt, was du bisher gern geflogen bist.')],
};
export function fragen(state: GameState, stufe: number): Zeile | null {
  const m = currentMission(state);
  if (!m) return null;
  const l = FRAGEN[m.id];
  if (l) return l[Math.min(stufe, l.length - 1)];
  const wer = m.id.startsWith('x-') ? 'tevka' : ['license', 'antimatter', 'engines', 'orders', 'shiporder', 'empire'].includes(m.id) ? 'kerra' : ['miners', 'trader', 'storage'].includes(m.id) ? 'vesh' : 'sae';
  return { wer, text: m.hint };
}
/** Knopf „Vesh fragen“ – mit dem Namen dessen, der antwortet */
export const wenFragen = (state: GameState): string => { const q = fragen(state, 0); return q ? namen(state, q.wer) : ''; };
export const namen = (state: GameState, wer: Wer): string => (wer === 'vesh' && !veshLebt(state) ? 'Ollo' : NAMEN[wer].name);
/** Ohne Vesh nennen die anderen Ollo beim Namen (außer wo von ihr selbst die Rede ist) */
export const satz = (state: GameState, text: string): string => (veshLebt(state) || /Vesh hat ja immer/.test(text) ? text : text.replace(/\bVesh\b/g, 'Ollo'));

/** Vor dem ersten Start steht die Uhr: Man soll in Ruhe schauen können */
export const uhrSteht = (state: GameState): boolean => !!state.guide && state.story.id === 'z-erste' && !state.totals.fahrten && !tut(state.ships[0]);
export const imAnfang = (state: GameState): boolean => !!state.guide && !!state.story.id?.startsWith('z-');
