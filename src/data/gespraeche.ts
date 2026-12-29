// Gespräche über Funk zu allen Kapiteln der Kampagne: wie ein Kapitel anfängt und wie es aufhört.
// Regeln (CLAUDE.md): Die Leute reden miteinander, in ganzen gesprochenen Sätzen, jede Figur auf ihre Art. Kein Spruch als Schluss.
// Der geführte Anfang mit seinen Handgriffen steht in src/ui/fuehrung.ts
import type { GameState } from '../engine/types';
import { SHIP_MAP } from './ships';

export type Wer = 'vesh' | 'nim' | 'sae' | 'kerra' | 'tevka' | 'dravo';
export interface Zeile {
  wer: Wer;
  /** Jemand außerhalb des festen Kreises (Stationsleute, Begegnungen): eigener Name und eigene Farbe statt `wer` */
  name?: string;
  farbe?: string;
  text: string;
  /** Antworten des Spielers, je mit dem, was danach gesagt wird. `tat` wird beim Antippen ausgeführt und darf weitere Zeilen liefern */
  wahl?: { text: string; dann: Zeile[]; tat?: (s: GameState) => Zeile[] | void }[];
}

const z = (wer: Wer) => (text: string, wahl?: Zeile['wahl']): Zeile => ({ wer, text, ...(wahl ? { wahl } : {}) });
export const vesh = z('vesh'), nim = z('nim'), sae = z('sae'), kerra = z('kerra'), tevka = z('tevka'), dravo = z('dravo');

/** Wer den Prolog gespielt hat, kennt Dren und Rumpf 31 */
const kenntDren = (s: GameState): boolean => s.prolog?.karrak !== undefined;
const mit = (ja: boolean, ...l: Zeile[]): Zeile[] => (ja ? l : []);

export interface Gespraech { auf: (s: GameState) => Zeile[]; zu: (s: GameState) => Zeile[] }

export const GESPRAECHE: Record<string, Gespraech> = {
  refinery: {
    auf: (s) => [
      sae(s.guide ? 'Hast du kurz Zeit? Kerra hat unterschrieben, du darfst hier jetzt bauen. Und das Geld fürs Material hat sie gleich mitgeschickt.' : 'Hast du kurz Zeit? Kerra hat unterschrieben, du darfst hier jetzt bauen.'),
      nim('Was denn bauen?'),
      sae('Eine Halle für veredelte Metalle. Die Hütte schafft einfach nicht genug, und am Tor nach Tharka sind mir vierzig Streben verbogen.'),
      nim('Und woraus baut man so eine Halle?'),
      sae('Hüllenteile für die Wände, Energiezellen zum Schweißen und Claytronik. Die steckt in jeder Leitung und in jedem Gelenk, ohne die geht bei mir gar nichts.'),
      ...mit(!!s.guide, nim('Ach, dafür ist das Zeug so teuer!'), vesh('Siehst du. Zum Verkaufen hat sich Claytronik nicht gelohnt, aber jetzt brauchst du sie wirklich.')),
    ],
    zu: () => [
      nim('Die Halle hat Licht! Darf ich mal den Schalter drücken?'),
      sae('Den hat schon jemand gedrückt. Aber sauber gebaut, das muss ich sagen. Am Dock habt ihr eine Schraube vergessen, die bringe ich nachher vorbei.'),
      kerra('Das ist die erste neue Halle in Zhin seit dem Angriff. Ich danke euch, und zwar nicht nur der Form halber.'),
    ],
  },
  metals: {
    auf: () => [
      sae('Sag mal, wie lange braucht ihr eigentlich für zweitausend veredelte Metalle?'),
      vesh('Das kommt darauf an, wie viel Erz reinkommt. So eine Halle frisst ganz schön was weg.'),
      sae('Dann sorg bitte dafür, dass immer genug da ist. Erz und Energiezellen, beides. Am Tor warten sie schon, da passt im Moment kein großer Frachter durch.'),
      nim('Zählt da jemand mit? Ich könnte mitzählen.'),
    ],
    zu: () => [
      sae('Zweitausend, ja. Ich habe nachgezählt.'),
      nim('Ich auch!'),
      sae('Dann wird es wohl stimmen. Die Streben gehen heute noch raus, morgen früh ist das Tor wieder frei.'),
    ],
  },
  miners: {
    auf: () => [
      vesh('Ich habe heute früh mal in deine Halle geschaut. Da stand wieder einer mit verschränkten Armen vor dem Ofen und hat gewartet.'),
      nim('Worauf denn?'),
      vesh('Na, auf Erz. Ein Miner allein kommt da nicht hinterher. Ich würde auf drei gehen, dann ist immer einer unterwegs und einer lädt gerade aus.'),
      nim('Und der dritte?'),
      vesh('Der wartet dann wahrscheinlich, bis das Dock frei wird. So ist das nun mal mit Schiffen.'),
    ],
    zu: () => [
      vesh('Drei Stück, das sieht doch schon nach etwas aus.'),
      nim('Der eine hat mich gegrüßt! Der hat extra mit den Lampen geblinkt.'),
      vesh('Das ist Tikk. Der grüßt jeden, letztens sogar einen Asteroiden.'),
    ],
  },
  trader: {
    auf: (s) => [
      vesh('Dein Lager ist fast voll, hast du das gesehen? Und die fremden Händler kommen hier höchstens zweimal am Tag vorbei.'),
      nim('Können wir das nicht selber wegbringen?'),
      vesh(s.ships.some((x) => SHIP_MAP[x.cls].role === 'trader')
        ? 'Doch, ihr habt ja genug Schiffe. Nehmt eins davon und lasst es fest für die Station arbeiten, dann müsst ihr euch nicht mehr um jede Kiste einzeln kümmern.'
        : 'Könntet ihr, wenn ihr einen Transporter hättet. Kauf dir einen und lass ihn für die Station arbeiten, dann musst du dich nicht um jede Kiste einzeln kümmern.'),
    ],
    zu: () => [
      vesh('So, die holt jetzt von selbst, was fehlt, und verkauft, was zu viel ist. Und wenn du wieder was baust, bringt sie auch das Material mit.'),
      nim('Und wer fliegt dann zum Siliziumwerk?'),
      vesh('Na, ein anderer. Man muss ja nicht alles mit einem Schiff machen.'),
    ],
  },
  graphene: {
    auf: (s) => [
      sae(s.guide ? 'Ich brauche Graphen für die Hitzeschilde. Und ja, das ist genau das Zeug, das der Hütte neulich gefehlt hat.' : 'Ich brauche Graphen für die Hitzeschilde, zweitausendfünfhundert Stück. So viel haben die beim Handelsposten im ganzen Jahr nicht.'),
      vesh('Das macht man aus Methan. Unten im Süden liegt ein Feld, das ist vom Handelsposten aus gar nicht weit.'),
      nim('Kann man Gas denn einfach so in ein Schiff tun?'),
      vesh('In einen Gas-Miner schon. Und zu Hause brauchst du ein Flüssiglager, sonst weißt du nicht, wohin damit.'),
    ],
    zu: () => [
      sae('Die ersten Hitzeschilde sitzen. Ich habe zehn Minuten lang mit dem Schweißbrenner draufgehalten und dann die Hand draufgelegt.'),
      vesh('Sae!'),
      sae('Was denn? Er war doch kalt.'),
    ],
  },
  second: {
    auf: () => [
      kerra('Ich habe gestern Abend eine Weile aus dem Fenster gesehen. Alles, was du hast, hängt an einer einzigen Station. Das macht mir ein wenig Sorgen.'),
      sae('Mir auch, ehrlich gesagt. Wenn da der Kern ausfällt, steht alles.'),
      kerra('Such dir bitte einen zweiten Platz. Am besten dort, wo deine Miner ohnehin hinfliegen, dann sparen sie sich den halben Weg.'),
    ],
    zu: () => [
      nim('Wie heißt denn die neue Station?'),
      vesh('Frag lieber nicht, sonst heißt sie am Ende wie du.'),
      nim('Station Nim klingt doch gut!'),
      kerra('Mir ist jetzt jedenfalls wohler. Danke.'),
    ],
  },
  hull: {
    auf: () => [
      sae('Drei Rümpfe. Ich darf wieder drei Rümpfe auflegen, Kerra hat es heute früh unterschrieben!'),
      kerra('Unter der Bedingung, dass du zwischendurch auch einmal schläfst.'),
      sae('Ja, ja. Dafür brauche ich aber fünfzehnhundert Hüllenteile, und die Hütte allein schafft das im Leben nicht. Du hast doch jetzt Metall und Graphen, dann mach sie doch selber.'),
      vesh('Den Bauplan hat der Vertreter am Handelsposten. Der redet ein bisschen viel, aber er zieht dich nicht über den Tisch.'),
    ],
    zu: () => [
      sae('Fünfzehnhundert, alle da, und kein einziges verbogen. Weißt du, wie lange ich das nicht mehr hatte?'),
      kerra('Sie hat die Kisten persönlich abgeladen. Ich konnte es vom Büro aus sehen.'),
    ],
  },
  license: {
    auf: () => [
      kerra('In Zhin wird es langsam eng. Die guten Plätze sind vergeben, und ich möchte dich nicht ausbremsen.'),
      vesh('In Tharka’s Cascade liegen drei Gaswolken, da kümmert sich keiner drum. Ich bin da früher oft durchgeflogen.'),
      kerra('Dafür brauchst du eine Baulizenz. Die Nachbarn verkaufen sie, aber nur an Leute, die sie kennen. Richte ihnen bitte meine Grüße aus, auch wenn sie nicht zurückgrüßen.'),
    ],
    zu: () => [
      kerra('Ich habe Post bekommen, wegen deiner Lizenz. Ein einziger Satz, von Hand geschrieben: Eure Leute zahlen pünktlich.'),
      vesh('Von denen ist das ja fast schon herzlich.'),
    ],
  },
  'x-signal': {
    auf: () => [
      tevka('Hallo? Hier ist Tevka Rhy, vom Funk in Rhy’s Defiance. Entschuldigung, ich weiß, wir kennen uns nicht. Ich habe da etwas auf Kanal 9, und hier will es keiner hören.', [
        { text: 'Was hast du denn da?', dann: [tevka('Ein Knacken. Alle vierzig Sekunden, schon seit dem Frühjahr. Und es kommt vom alten Tor, das ist seit einunddreißig Jahren tot!')] },
        { text: 'Warum fragst du ausgerechnet mich?', dann: [tevka('Weil du nicht zu meiner Familie gehörst. Die sagen alle, ich soll die Anlage neu starten. Das habe ich gemacht, viermal! Es knackt aber immer noch alle vierzig Sekunden, und es kommt vom alten Tor.')] },
      ]),
      tevka('Mit einem Späher könnte man es anpeilen. Mir geben sie keinen. Aber du könntest dir doch einfach einen kaufen, oder?'),
    ],
    zu: () => [tevka('Du hast wirklich einen gekauft? Oh. Damit habe ich jetzt gar nicht gerechnet. Warte mal kurz, ich suche meine Aufzeichnungen.')],
  },
  'x-peil': {
    auf: () => [
      tevka('So, ich habe sie. Es sind immer zwei kurze Impulse und dann ein langer. Weißt du, was so sendet? Sprungtore, in denen noch Energie steckt!'),
      vesh('Jetzt hol erst mal Luft.'),
      tevka('Habe ich schon. Peil es bitte bald an. Seit gestern ist es ein bisschen leiser, und ich weiß nicht, wie lange das noch geht.'),
    ],
    zu: () => [tevka('Das ist es. Das ist wirklich das Tor! Genau da, wo ich es ausgerechnet habe. Na gut, fast genau da.')],
  },
  'x-gate': {
    auf: () => [
      tevka('Ich habe meinen Onkel Dravo dabei, der hat früher an dem Tor gearbeitet.'),
      dravo('Früher ist gut, da hatte ich noch alle Zähne. Also, die Ringe sind heil, da kann man nichts sagen. Aber die Kopplung ist durchgebrannt, und eigentlich hat die schon damals komisch gerochen. Das habe ich denen auch gemeldet, nur hört auf mich ja keiner.'),
      tevka('Onkel, sag doch bitte, was du brauchst.'),
      dravo('Zweihundertfünfzig Hüllenteile und tausend Energiezellen. Und falls jemand Tee mitbringt, sage ich auch nicht Nein.'),
    ],
    zu: () => [
      dravo('Hört ihr das Brummen? Das ist der untere Ring, der hat schon immer gebrummt. Da braucht ihr euch keine Sorgen zu machen.'),
      tevka('Einunddreißig Jahre, und er geht einfach wieder an.'),
    ],
  },
  'x-through': {
    auf: () => [
      tevka('Ich rufe jetzt seit einer Stunde durch das Tor. Es antwortet keiner.'),
      dravo('Dann fliege ich mit. Ich kannte da drüben ja Leute.'),
      tevka('Du bleibst hier, bis der Späher zurück ist. Bitte, Onkel.'),
      dravo('Na schön. Aber dann setze ich mich hier neben dich, und du sagst mir alles, was er sieht.'),
    ],
    zu: () => [
      tevka('Er ist durch. Er ist durch, und er sendet!'),
      dravo('Und der Horchposten? Kannst du den Horchposten sehen?'),
      tevka('Noch nicht. Aber ich schreibe alles mit, versprochen.'),
    ],
  },
  storage: {
    auf: () => [
      vesh('Weißt du, wer mich heute Nacht aus dem Bett gefunkt hat? Zwei von deinen Minern. Das Lager war voll, und sie haben sich gestritten, wer zuerst ans Dock darf.'),
      nim('Und wer hat gewonnen?'),
      vesh('Keiner, die standen heute früh immer noch da. Bau bitte ein größeres Lager, ich brauche meinen Schlaf.'),
    ],
    zu: () => [vesh('Ich habe durchgeschlafen, zum ersten Mal seit Tagen. Das Lager ist wirklich schön groß geworden.')],
  },
  wafers: {
    auf: () => [
      sae('Das Siliziumwerk kommt mit den Scheiben nicht mehr hinterher. Der Rest kommt aus Tharka, da warte ich drei Wochen drauf. Gestern war endlich ein Karton da, und die Hälfte war zerbrochen.'),
      vesh('Im Norden liegt doch ein ganzes Siliziumfeld.'),
      sae('Eben! Mach sie doch hier. Dann kann ich wenigstens mit jemandem schimpfen, der in der Nähe ist.'),
    ],
    zu: () => [sae('Dreitausend, und alle ganz. Ich habe zur Sicherheit jede zehnte gegen das Licht gehalten.')],
  },
  chips: {
    auf: () => [
      sae('Jetzt, wo wir Scheiben haben, können wir auch Mikrochips machen. Ich bräuchte tausend.'),
      nim('Wofür braucht ein Schiff denn tausend Chips?'),
      sae('Ein Schiff braucht gar nicht so viele. Aber ich will ja nicht nur eins bauen.'),
      vesh('Plan gleich mehrere Fabriken für die Scheiben ein. Die Chips brauchen davon mehr, als man denkt.'),
    ],
    zu: () => [sae('Tausend Stück, und der Prüfstand hat kein einziges Mal gepiept. Ich habe extra nachgesehen, er ist nicht kaputt.')],
  },
  antimatter: {
    auf: () => [
      kerra('Der Quartiermeister des Patriarchats hat sich gemeldet. Nach dem Angriff hatten sie für uns nur eine Beileidskarte, und jetzt brauchen sie auf einmal Antriebsteile.'),
      sae('Dafür brauche ich erst mal Antimateriezellen, und die macht man aus Wasserstoff.'),
      kerra('Dann fangen wir damit an. Ich möchte gern erleben, dass sie einmal bei uns einkaufen müssen.'),
    ],
    zu: () => [sae('Dreitausend Zellen, und wir haben alle noch zehn Finger. Bei Antimaterie bin ich da immer froh.')],
  },
  engines: {
    auf: () => [
      kerra('Es geht um zweitausend Antriebsteile für Rhy’s Defiance. Ich habe zugesagt, bevor ich dich gefragt habe. Das war nicht höflich von mir.', [
        { text: 'Das kriegen wir schon hin.', dann: [kerra('Das hatte ich gehofft.')] },
        { text: 'Frag mich nächstes Mal bitte vorher.', dann: [kerra('Das werde ich, versprochen.')] },
      ]),
      kerra('Sei bitte pünktlich. Sie trauen uns dort nicht, und eine Lieferung, die am richtigen Tag ankommt, hilft da mehr als jeder Brief von mir.'),
    ],
    zu: () => [kerra('Es ist alles angekommen. Der Quartiermeister hat sich bedankt, und ich glaube, er war davon selbst ein wenig überrascht.')],
  },
  coolant: {
    auf: () => [
      sae('Ich will Quantenröhren selber bauen. Lach nicht! Dafür brauche ich erst mal Kühlmittel, und zwar so kaltes, dass es an der Wand hochkriecht.'),
      nim('Es kriecht an der Wand hoch?'),
      sae('Wirklich. Du drehst dich kurz um, und der Becher ist leer. Man macht es aus Helium, und davon haben wir im Südwesten genug.'),
    ],
    zu: () => [
      nim('Ich hab’s gesehen! Es ist echt die Wand hochgelaufen!'),
      sae('Ja, und rat mal, wer es dann weggewischt hat.'),
    ],
  },
  quantum: {
    auf: () => [
      sae('Kühlmittel haben wir, Graphen haben wir. Dann können wir jetzt die Quantenröhren machen, tausend Stück bitte.'),
      vesh('Da müssen ja auf einmal zwei Ketten zusammenpassen.'),
      sae('Ja, und wenn in der einen etwas fehlt, steht die andere mit. Zeichne dir das vorher im Planer auf. Ich mache das auch so, nur auf Servietten.'),
    ],
    zu: () => [sae('Sie leuchten blau. Ich glaube, das sollen sie auch.'), vesh('Du glaubst?'), sae('Ich lese gleich noch mal nach.')],
  },
  claytronics: {
    auf: (s) => [
      ...mit(!!s.guide, nim('Vesh, weißt du noch, wie ich unbedingt Claytronik fliegen wollte, weil sie so teuer ist?'), vesh('Das weiß ich noch gut. Warum?'), nim('Weil wir sie jetzt selber machen!')),
      kerra('Ich möchte, dass diese Familie wieder eigene Schiffe baut. Sae sagt, dafür braucht sie Claytronik, und zwar mehr, als auf allen Märkten ringsum zu haben ist.'),
      sae('Es sind keine fünfhundert Stück, ich habe überall herumgefragt. Du brauchst Antimateriezellen, Mikrochips, Quantenröhren und Energiezellen dafür. Also so ziemlich alles, was du bis jetzt gebaut hast.'),
    ],
    zu: () => [
      sae('Tausend. Weißt du eigentlich, was das heißt? Du musst beim Bauen jetzt auf keinen mehr warten.'),
      nim('Und verkaufen lohnt sich jetzt auch, oder?'),
      vesh('Jetzt schon. Du kaufst ja nichts mehr ein, du machst alles davor selber.'),
    ],
  },
  ownbuild: {
    auf: () => [
      sae('Von hier bis Tkr gibt es keine Claytronik mehr zu kaufen. Rate mal, wer die alle aufgekauft hat.'),
      nim('Wir?'),
      sae('Ja, ihr. Also nimm ab jetzt deine eigene. Und leg dir was zurück, bevor deine Transporter alles verkaufen. Mir ist das mal passiert, da stand ich dann mit einer halben Wand da.'),
    ],
    zu: () => [
      sae('Alles aus eigener Herstellung. Kerra hat vorhin Besuch durch die Halle geführt, als hätte sie selber mitgeschraubt.'),
      kerra('Ich habe immerhin eine Lampe gehalten.'),
    ],
  },
  shields: {
    auf: () => [
      sae('Ich brauche fünfhundert Schildkomponenten zur Probe. Ich schieße dann im Dock mal drauf und schaue, was passiert.'),
      vesh('Im Dock?'),
      sae('Natürlich mit offenen Toren, für wen hältst du mich denn? Die Pläne hat der Werftvertreter. Sag ihm, du kommst von mir.'),
    ],
    zu: () => [sae('Sie haben gehalten! Das Gestell dahinter nicht, aber das war ja auch nicht von dir.')],
  },
  turrets: {
    auf: () => [
      sae('Mir fehlen Geschützkomponenten. Ohne Türme fliegt mir hier kein Frachter mehr aus dem Dock, nach allem, was war.'),
      vesh('Die Miner brauchen doch auch welche, oder?'),
      sae('Ja, zum Abbauen. Dreihundert Stück reichen mir fürs Erste.'),
    ],
    zu: () => [
      sae('Dreihundert, danke dir. Einer von den Lehrlingen wollte wissen, ob er die mal ausprobieren darf.'),
      nim('Darf er?'),
      sae('Er fegt jetzt erst mal die Halle.'),
    ],
  },
  yard: {
    auf: () => [
      kerra('Ich habe lange mit Sae gesprochen. Wir möchten dir die Pläne für eine eigene Werft verkaufen.'),
      sae('Verkaufen, nicht schenken. Ich habe es wirklich versucht.'),
      kerra('Es sind hundertzwanzig Millionen, das ist viel Geld. Aber es wäre die erste neue Werft in Zhin seit dem Angriff, und ich möchte, dass sie jemandem gehört, auf den ich mich verlassen kann.'),
    ],
    zu: () => [sae('Sie steht. Ich war zwei Stunden lang drin und habe nichts gefunden, worüber ich schimpfen kann. Das ist mir noch nie passiert.')],
  },
  yardstock: {
    auf: () => [
      vesh('Am Handelsposten fragen mich schon alle, wann es bei dir losgeht.'),
      sae('Sag ihnen, es geht los, wenn das Lager voll ist. Fehlt nur eine Sorte Teile, liegt das halbe Schiff herum und nimmt Platz weg. Ich will Material für drei Boas sehen, dann fangen wir an.'),
    ],
    zu: () => [sae('Voll bis unter die Decke. Na dann, worauf warten wir noch?')],
  },
  firstship: {
    auf: () => [
      sae('Such dir eins aus, egal welches. Es wird das erste.'),
      nim('Darf ich den Namen aussuchen?'),
      sae('Es bekommt eine Kennung, ZHN-001. Aber wenn du mit Kreide etwas drunterschreibst, schaue ich kurz weg.'),
    ],
    zu: (s) => [
      nim('Es fliegt! Es fliegt wirklich!'),
      sae('Natürlich fliegt es. … Moment, ich habe da was im Auge.'),
      ...mit(kenntDren(s), kerra('Dren hätte jetzt gesagt, dass es ein bisschen nach links zieht.'), sae('Es zieht überhaupt nicht nach links!')),
    ],
  },
  shiporder: {
    auf: () => [
      kerra('Auf meinem Tisch liegen zwei Bestellungen, eine aus Tkr und eine aus Rhy’s Defiance. Beide wollen im Voraus bezahlen.'),
      vesh('Im Voraus? Dann haben sie es aber eilig.'),
      kerra('Oder sie vertrauen uns. Ich würde gern herausfinden, welches von beiden stimmt.'),
    ],
    zu: () => [kerra('Beide Schiffe sind übergeben, und beide pünktlich. Die Rhy haben schon nach dem Preis für ein drittes gefragt.')],
  },
  converters: {
    auf: () => [
      vesh('Weißt du, was die Teladi für einen einzigen Antimaterie-Konverter nehmen? Ich sage es dir lieber nicht, du hast ja gerade gegessen.'),
      sae('Für die großen Triebwerke brauche ich Dutzende davon. Mach sie bitte selber, den Bauplan hat der Handelsvertreter. Für die Verbundstoffe brauchst du Graphen und Metall, das kennst du ja alles schon.'),
    ],
    zu: () => [vesh('Der Teladi hat mich heute angefunkt und gefragt, ob wir böse auf ihn sind. Wir haben seit einer Woche nichts mehr bei ihm bestellt.')],
  },
  yardl: {
    auf: (s) => [
      sae('Buffalos und Wyverns! Weißt du, wie lange hier keiner mehr so etwas Großes fertig bekommen hat?'),
      kerra('Neun Jahre.'),
      ...mit(kenntDren(s), sae('Rumpf 31 war fast fertig.'), kerra('Ich weiß, Sae.')),
      sae('Jedenfalls wollen jetzt gleich zwei Familien welche haben. In der kleinen Halle geht das nicht, da ragt hinten alles raus.'),
    ],
    zu: () => [sae('Da passt jetzt wirklich alles rein. Ich bin einmal von vorn bis hinten gelaufen und musste mich danach hinsetzen.')],
  },
  bigship: {
    auf: (s) => [
      sae('Das erste große Schiff. Ich will, dass jedes Teil davon von uns ist, wirklich jedes.'),
      ...mit(kenntDren(s), nim('Kommt da jetzt das Schild von Rumpf 31 dran?'), sae('Das ist für den nächsten Zerstörer, das habe ich versprochen. Aber schön, dass du daran denkst.')),
    ],
    zu: () => [
      kerra('Am Handelsposten haben sie angehalten, um es sich anzusehen. Alle. Eine ganze Minute lang ist dort niemand geflogen.'),
      vesh('Ich auch nicht. Ich habe dabei meinen Tee umgeworfen.'),
    ],
  },
  orders: {
    auf: () => [
      kerra('Drei Familien warten auf ihre Schiffe, und zwei davon haben eine Vertragsstrafe hineingeschrieben. Ich hätte das nicht unterschrieben, aber Sae war schneller.'),
      sae('Das schaffen wir doch! … Das schaffen wir doch, oder?'),
    ],
    zu: () => [
      sae('Zehn Stück, und alle pünktlich. Siehst du, Kerra?'),
      kerra('Ich sehe es. Beim nächsten Mal liest du trotzdem vorher durch, was du unterschreibst.'),
    ],
  },
  empire: {
    auf: () => [
      kerra('Weißt du noch, womit du angefangen hast? Mit einem kleinen Schiff und einer Station, die kaum Licht hatte. Heute fragen mich andere Patriarchen, wie man dich abwerben könnte.'),
      vesh('Und was sagst du denen?'),
      kerra('Dass sie es gern versuchen dürfen.'),
      sae('Fünfhundert Millionen soll das alles hier bald wert sein, habe ich gehört. Dann bau mal weiter.'),
    ],
    zu: () => [
      kerra('Setz dich doch einen Moment zu uns. Ich habe Tee gemacht, sogar selbst.'),
      nim('Ist noch Kuchen da?'),
      vesh('Für dich ist immer Kuchen da.'),
    ],
  },
};
