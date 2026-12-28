/**
 * Gegner des Schweren Gefechts: Schiff, Eigenart und Stimme. Die Regeln selbst stehen in duelSim.ts und fragen hier nur
 * nach. Neue Gegner brauchen einen Eintrag in FOES, sonst nichts.
 */
import type { Bow, TurDef } from './duelArms';
import type { Job } from './duelCrew';
import type { Prize, PrizeId } from './duelFleet';
import type { ActKind, Mood, SysId } from './duelSim';
import type { ModStats } from './mods';
import type { Face } from '../render/portraits';
import { isHeavy, sizeOf, type DuelShipId, type Odds } from './duelShip';

/** Gegner, die auch auf der Karte auftauchen; die beiden Riesen gibt es bisher nur im Simulator */
export type RoamId = 'richtmass' | 'rate' | 'xenon' | 'senkblei' | 'khaak';
export type FoeId = RoamId | 'urmeter' | 'reissbrett';
/**
 * Begleitschiff: Bild (Art und Fraktion aus shipArt), Länge in Metern, Hülle, Tempo, Schaden je Schuss. Jäger fliegen
 * Angriffe, Bomber halten Abstand und werfen Torpedos, Boote legen sich auf die andere Seite und feuern angekündigte Salven
 */
export interface Wing { kind: 'jaeger' | 'bomber' | 'boot'; art: string; name: string; plural: string; m: number; hl: number; hp: number; v: number; dmg: number; /** Bild aus einer anderen Fraktion; lässt sich bei Schaden auf die eigene Seite ziehen */ side?: 'pirat'; turncoat?: boolean; /** Türme auf dem Bild (Mitte = 0) */ tur?: TurDef[] }
/** Kampfgruppe: Jäger, Bomber, Boote */
export type Group = [number, number, number];
/** Hegemonie-Korvette: vier M-Zwillingsgeschütze auf ihren Sockeln, davor vier Bugkanonen */
const KORV: TurDef[] = [{ u: -0.054, v: -0.15, sys: 'turmL', arm: 'zwilling', r: 0.0433 }, { u: -0.084, v: 0.183, sys: 'turmL', arm: 'zwilling', r: 0.0433 }, { u: 0.054, v: -0.15, sys: 'turmR', arm: 'zwilling', r: 0.0433 }, { u: 0.083, v: 0.183, sys: 'turmR', arm: 'zwilling', r: 0.0433 }];
const P_TUR: TurDef[] = [{ u: 0, v: -0.125, sys: 'turmL', arm: 'repeater', r: 0.0175 }, { u: 0, v: 0.008, sys: 'turmR', arm: 'repeater', r: 0.0175 }];
const H_BOMB: Wing = { kind: 'bomber', art: 'heg-bomber', name: 'Hegemonie-Bomber', plural: 'Bomber', m: 45, hl: 0.496, hp: 200, v: 115, dmg: 0 };
const H_BOOT: Wing = { kind: 'boot', art: 'heg-korvette', name: 'Korvette Winkelmaß', plural: 'Korvetten', m: 150, hl: 0.478, hp: 1250, v: 78, dmg: 17, tur: KORV };
/** was der Gegner sagt; fehlt ein Eintrag, schweigt er dazu */
export type FoeSay = 'anruf' | 'respekt' | 'gereizt' | 'offen' | 'ersterTreffer' | 'seite' | 'loesen' | 'unterbrochen' | 'antrieb' | 'bug' | 'rammen' | 'flucht' | 'sprungWeg' | 'ergeben' | 'verrat' | 'liest' | 'gestoert' | 'loesegeld' | 'alarm' | 'warte' | 'tor' | 'liegt' | 'notantrieb';

export interface Foe {
  /** Tafel im Vorspann: Klasse, Besatzung; Gesicht im Funk und wer spricht */ cls: string; souls: string; face: Face; who: string;
  id: FoeId; name: string; /** „der …“ (Wesfall) */ der: string; /** Anzeige im Gefecht */ plate: string; /** Zeile in Listen */ sub: string; intro: string;
  /** Bilder: Fraktion, Schiff und Türme (shipArt), Turmgröße (Anteil des Schiffsbilds), Farbe von Schild, Geschossen und Trümmern */
  side: 'pirat' | 'xenon' | 'heg' | 'khaak'; art: string; shield: string; shot: string; plasma: string; scrap: string;
  ship: { size: number; hl: number; hw: number; mass: number; accel: number; vmax: number; turn: number; shMax: number; hull: number; sysHp: number; at: Partial<Record<SysId, [number, number]>> };
  /** Länge in Metern */ m: number; /** Wucht seiner Waffen (1 = Korvette), Größe seiner Geschosse */ pow: number; wing: Wing; bomber: Wing; boot: Wing; /** Zusammensetzung der wählbaren Kampfgruppe */ group: Group;
  /** Mündungen der Bugwaffen: quer und nach vorn (Bildanteile, Mitte = 0), dazu die Waffe selbst; Schächte für Torpedos */ guns: [number, number][]; bow: Bow; tubes: [number, number][];
  /** Türme (Bildanteile, Mitte = 0) und das System, zu dem sie gehören */ turrets: TurDef[];
  torps: number;
  /** kämpft mit Dauerstrahlen statt Geschossen (Rohre = Kristalle); springt so oft in den Rücken des Gegners (s) */ beam?: boolean; blink?: number; /** Meldung der Besatzung, wenn er auf den Anruf nichts sagt */ mute?: string;
  /** Seitenbatterien: feuern zwischen den Angriffen weiter, Turm für Turm (Pause s, Schaden je Schuss); schießt auch die Feuerwalze */ battery?: { cd: number; dmg: number };
  /** Abstand, den er hält (ruhig, gereizt); Pausen zwischen Angriffen (Faktor); Vorliebe für Angriffe */
  dist: [number, number]; pause: number; likes: Partial<Record<ActKind, number>>;
  /** lässt sich von Schaden allein nicht unterbrechen */ steady: boolean;
  /** liest Ausweichseite und täuscht an */ learns: boolean;
  /** setzt sich ab, um Schilde zu laden: ab so vielen offenen Seiten, Sperre danach (s); null: nie */ loose: { holes: number; cd: number } | null;
  /** Entscheidung ab diesem Hüllenanteil: ergeben (Wahrscheinlichkeit), springen, rammen */
  end: { at: number; yield: (m: Mood, wrecked: number) => number; flee: (m: Mood) => number; jump: number; /** versucht den Sprung nach so vielen Sekunden noch einmal */ again: number; rams: boolean };
  crew: boolean; /** hat Leute an Bord (entern möglich) */
  opts: [string, string]; say: Partial<Record<FoeSay, string>>;
  /** Systeme aus mehreren Modulen (Bildanteile, Bug oben): Triebwerke, Startbuchten, Generatoren; Reparaturtrupps an Bord */ mods?: Partial<Record<SysId, [number, number][]>>; fixers: number;
  /** eigene Namen für Systeme (sonst SYS_NAME) */ parts?: Partial<Record<SysId, string>>;
  /** Träger: Startbuchten (Bildanteile, Mitte = 0), Jäger zu Beginn, Vorrat an Jägern und Bombern */ deck?: { bays: [number, number][]; first: number; fighters: number; bombers: number };
  /** Leute an Bord im Verhältnis zu einer Fregatte: so viel härter wird das Entern */ guard?: number;
  /** drittes Ziel beim Entern */ loot: { name: string; text: string };
}

export const FOES: Record<FoeId, Foe> = {
  richtmass: {
    cls: 'Korvette der Hegemonie', souls: '41 Leute', who: 'Kommandant', face: { id: 'kommandant-richtmass', kind: 'mensch', color: '#8fb8ff' },
    id: 'richtmass', name: 'Richtmaß', der: 'der Richtmaß', plate: 'RICHTMASS', sub: 'Korvette der Hegemonie. Liest dich, täuscht an, lernt aus jedem Gefecht',
    intro: 'Eine einzelne Korvette der Hegemonie, 150 Meter lang. Beide Schiffe haben vier Schildseiten und Systeme, die ausfallen. Es gibt keine Wellen und kein Dauerfeuer: Jede Salve wird geladen, jeder Angriff der Richtmaß kündigt sich an.',
    side: 'heg', art: 'heg-korvette', shield: '#8fb8ff', shot: '#cfe0ff', plasma: '#7fb0ff', scrap: '#8a909c',
    m: 150, pow: 1, wing: { kind: 'jaeger', art: 'heg-jaeger', name: 'Hegemonie-Jäger', plural: 'Jäger', m: 30, hl: 0.44, hp: 115, v: 190, dmg: 10 },
    bomber: H_BOMB, boot: H_BOOT, group: [2, 2, 0],
    ship: { size: sizeOf(150, 0.477), hl: 0.477, hw: 0.14, mass: 1.25, accel: 95, vmax: 112, turn: 1.0, shMax: 235, hull: 3300, sysHp: 430, at: { bug: [0.5, 0.17], turmL: [0.43, 0.5], turmR: [0.57, 0.5], antrieb: [0.5, 0.9], schild: [0.5, 0.56] } },
    guns: [[-0.055, 0.367], [0.055, 0.367], [-0.038, 0.367], [0.038, 0.367]], bow: { arm: 'bugkanone', n: 4, gap: 0.13, dmg: 50 }, tubes: [[-0.0135, 0.385], [0.014, 0.385], [-0.0185, 0.225], [0.019, 0.225]],
    turrets: KORV,
    torps: 6, battery: { cd: 5.6, dmg: 3 }, dist: [345, 300], pause: 1, likes: {}, steady: false, learns: true, loose: { holes: 2, cd: 30 },
    end: { at: 0.3, yield: (m, w) => (m === 'respekt' ? 0.35 + 0.2 * w : m === 'offen' ? 0.15 + 0.12 * w : 0), flee: (m) => (m === 'gereizt' ? 0 : 0.6), jump: 15, again: 0, rams: true },
    fixers: 1,
    crew: true, opts: ['Kennung durchgeben', '„Räumen Sie den Kurs.“'],
    say: {
      anruf: 'Hier ist die Korvette Richtmaß der Hegemonie. Sie sind in ein Sperrgebiet geflogen. Sagen Sie mir bitte, wer Sie sind und was Sie geladen haben, und zwar gleich.',
      respekt: 'Danke, das habe ich notiert. Und jetzt drehen Sie bitte um. Ich möchte ungern auf Sie schießen müssen, aber ich werde es tun.',
      gereizt: 'Sie sind ganz allein hier draußen, ist Ihnen das klar? Na schön. Geschütze frei.',
      offen: 'Er antwortet nicht. Also gut, dann behandeln wir ihn als Feind.',
      ersterTreffer: 'Wo hat er uns erwischt? Und sagen Sie mir das bitte nicht über den offenen Funk!',
      seite: 'Der Schild ist weg! Drehen Sie das Schiff, die Seite darf er nicht noch mal treffen!',
      loesen: 'Bringen Sie uns ein Stück weg von ihm. Ich brauche zehn Sekunden, um die Schilde aufzuladen.',
      unterbrochen: 'Die Zielerfassung ist weg! Noch mal von vorn, schnell!',
      antrieb: 'Der Antrieb ist ausgefallen, wir treiben!', bug: 'Vorne schießt nichts mehr. Hört mich da vorne noch jemand?',
      rammen: 'Alle festhalten! Wir fliegen da jetzt mitten rein!',
      flucht: 'Fahren Sie den Sprungantrieb hoch, wir verschwinden hier. Und beim nächsten Mal kommen wir nicht allein.',
      sprungWeg: 'Der Sprungantrieb hat die Ladung verloren! Wir kommen hier nicht weg!',
      ergeben: 'Hören Sie auf, wir schießen nicht mehr! Ich habe einundvierzig Leute an Bord. Sie können das Schiff haben.',
      verrat: 'Der schießt einfach weiter! Dann wehren wir uns eben, solange wir noch können.',
      liest: 'Ist Ihnen aufgefallen, dass er immer zur selben Seite ausweicht? Zielen Sie beim nächsten Mal ein Stück weiter daneben.',
      gestoert: 'Hier ist alles ausgegangen! Maschinenraum, ich brauche Schub, sofort!',
      alarm: 'Alarm! Schläuche ab, alle zurück an Bord! Wer hatte denn hier Wache?',
      warte: 'Da sind Sie ja endlich, ich warte schon eine ganze Weile. Bleiben Sie einfach, wo Sie sind, dann verlieren Sie nur das Schiff.',
      tor: 'Torwache, hier Richtmaß, machen Sie bitte das Tor auf! Und sobald wir durch sind, sofort wieder zu!',
      notantrieb: 'Der Notantrieb läuft. Schnell sind wir damit nicht, aber wir können wieder drehen.',
      liegt: 'Der Antrieb ist hin, wir kommen hier nicht mehr weg. Alles, was wir noch haben, auf die Schilde!',
    },
    loot: { name: 'Datenkern', text: 'Datenkern: Fund mitnehmen' },
  },
  rate: {
    cls: 'Piratenfregatte', souls: '19 Mann, ein Hund', who: 'Bo Kantor', face: { id: 'bo-kantor', kind: 'mensch', color: '#ffa04a' },
    id: 'rate', name: 'Letzte Rate', der: 'der Letzten Rate', plate: 'LETZTE RATE', sub: 'Piratenfregatte. Feilscht, setzt sich früh ab und springt, sobald es teuer wird',
    intro: 'Die Letzte Rate gehört Bo Kantor, neunzehn Mann und einem Hund. Sie ist schneller als die Richtmaß und schwächer gepanzert. Steht es schlecht, bietet Kantor Lösegeld an und lädt nebenbei den Sprungantrieb. Wer sie haben will, muss sie festhalten.',
    side: 'pirat', art: 'boss-mini', shield: '#ffb070', shot: '#ffd0a0', plasma: '#ff9a4a', scrap: '#8a6a48',
    m: 149.5, pow: 1, wing: { kind: 'jaeger', art: 'jaeger', name: 'Piratenjäger', plural: 'Jäger', m: 32.2, hl: 0.48, hp: 95, v: 180, dmg: 11 },
    bomber: { kind: 'bomber', art: 'rakete', name: 'Raketenboot', plural: 'Raketenboote', m: 97.3, hl: 0.47, hp: 420, v: 92, dmg: 0 }, boot: { kind: 'boot', art: 'kanone', name: 'Kanonenboot', plural: 'Kanonenboote', m: 122.1, hl: 0.485, hp: 850, v: 86, dmg: 15, tur: [-0.0625, 0, 0.0625].map((u) => ({ u, v: -0.487, sys: 'bug' as const, arm: 'drilling' as const, r: 0, fix: 0.12 })) }, group: [2, 1, 1],
    ship: { size: sizeOf(149.5, 0.482), hl: 0.482, hw: 0.33, mass: 1.15, accel: 118, vmax: 132, turn: 1.15, shMax: 175, hull: 2500, sysHp: 330, at: { bug: [0.5, 0.22], turmL: [0.092, 0.533], turmR: [0.913, 0.533], antrieb: [0.5, 0.88], schild: [0.5, 0.55] } },
    guns: [[0, 0.485]], bow: { arm: 'bugrohr', n: 4, gap: 0.16, dmg: 50 }, tubes: [[0, 0.355], [0, 0.31]],
    turrets: [{ u: -0.408, v: 0.033, sys: 'turmL', arm: 'drehturm', r: 0.052 }, { u: 0.415, v: 0.033, sys: 'turmR', arm: 'drehturm', r: 0.052 }, { u: 0, v: 0.25, sys: 'turmR', arm: 'drehturm', r: 0.052 }],
    torps: 4, battery: { cd: 6.5, dmg: 1.7 }, dist: [375, 330], pause: 0.95, likes: { breitseite: 1.6, torpedo: 1.2, rammen: 0 }, steady: false, learns: false, loose: { holes: 1, cd: 21 },
    end: { at: 0.52, yield: (_, w) => (w >= 3 ? 0.6 : 0), flee: () => 1, jump: 12, again: 16, rams: false },
    fixers: 1,
    crew: true, opts: ['„Wir haben nichts übrig.“', '„Komm und hol es dir.“'],
    say: {
      anruf: 'Tag zusammen, hier ist Kantor von der Letzten Rate. Ihr fliegt gerade durch mein Zollgebiet, wusstet ihr das? Hängt mir einen Flicksatz raus, dann habe ich euch nie gesehen.',
      respekt: 'Schade, wirklich. Zielt ein bisschen auf die Kanten, Jungs, das Schiff können wir noch verkaufen.',
      gereizt: 'Oh, da ist ja einer mutig heute. Na, dann holen wir uns mal ein paar rote Panzerplatten.',
      offen: 'Ist da keiner zu Hause? Auch gut, dann nehmen wir uns eben selbst, was wir brauchen.',
      ersterTreffer: 'Das war meine Kombüse! Wer bezahlt mir jetzt die Kombüse?',
      seite: 'Der Schild ist weg! Dreh sie rum, na los, dreh sie rum!',
      loesen: 'Weg hier, Jungs, erst mal nachladen. Mit dem reden wir gleich weiter.',
      unterbrochen: 'Jetzt spinnt die Zielanlage schon wieder! Schieß einfach, irgendwas wirst du schon treffen!',
      notantrieb: 'Der Notantrieb hustet, aber er läuft. Fasst da bloß keiner etwas an!',
      antrieb: 'Die Maschine ist aus. Das ist jetzt wirklich ein ganz schlechter Zeitpunkt.', bug: 'Vorne schießt nichts mehr. Dann nehmt halt die hinteren!',
      flucht: 'So, mir reicht es, das lohnt sich nicht mehr. Sprungantrieb an, wir sind weg.',
      sprungWeg: 'Wer hat denn jetzt den Sprungantrieb ausgemacht?',
      ergeben: 'Ist ja gut, nicht mehr schießen! Wir sind neunzehn Mann und ein Hund. Nehmt euch, was ihr tragen könnt.',
      verrat: 'Ich habe doch gesagt, wir sind neunzehn Mann und ein Hund! Na schön, wie ihr wollt.',
      gestoert: 'Wer hat denn das Licht ausgemacht? Hallo? Maschinenraum?',
      loesegeld: 'Moment, Moment! Ich lege euch einen Flicksatz und zwei Torpedos raus, und dafür haben wir uns nie getroffen. Einverstanden?',
    },
    loot: { name: 'Laderaum', text: 'Laderaum: Beute mitnehmen' },
  },
  xenon: {
    cls: 'Xenon-Korvette', souls: 'niemand an Bord', who: 'Xenon P', face: { id: 'xenon', kind: 'xenon', color: '#ff6a5a' },
    id: 'xenon', name: 'Xenon P', der: 'des Xenon P', plate: 'XENON P', sub: 'Antwortet nicht, gibt nicht auf. Schaden allein bringt ihn nicht aus dem Tritt',
    intro: 'Ein einzelner Xenon P auf Patrouille. Er beantwortet keinen Funkspruch, setzt sich nicht ab und gibt nicht auf. Eine volle Salve unterbricht seine Angriffe nicht. Das schaffen nur ein zerstörtes System, eine Störrakete, ein Torpedo oder ein Wrack, das ihn rammt.',
    side: 'xenon', art: 'p', shield: '#ff6a5a', shot: '#ff8a7a', plasma: '#ff5a4a', scrap: '#4c4c54',
    m: 137.7, pow: 1, wing: { kind: 'jaeger', art: 'n', name: 'Xenon N', plural: 'Xenon N', m: 34.7, hl: 0.46, hp: 105, v: 200, dmg: 10 },
    bomber: H_BOMB, boot: { kind: 'boot', art: 'p', name: 'zweiter Xenon P', plural: 'Xenon P', m: 137.7, hl: 0.495, hp: 1050, v: 84, dmg: 12, tur: P_TUR }, group: [3, 0, 1],
    ship: { size: sizeOf(137.7, 0.494), hl: 0.494, hw: 0.16, mass: 1.35, accel: 88, vmax: 105, turn: 1.0, shMax: 225, hull: 4300, sysHp: 620, at: { bug: [0.5, 0.16], turmL: [0.49, 0.375], turmR: [0.51, 0.51], antrieb: [0.5, 0.92], schild: [0.5, 0.68] } },
    guns: [[0, 0.49]], bow: { arm: 'spitze', n: 4, gap: 0.13, dmg: 50 }, tubes: [],
    turrets: P_TUR,
    torps: 0, battery: { cd: 5.5, dmg: 2.6 }, dist: [320, 320], pause: 0.8, likes: { speer: 1.2, breitseite: 1.1 }, steady: true, learns: false, loose: null,
    end: { at: 0.3, yield: () => 0, flee: () => 0, jump: 15, again: 0, rams: true },
    fixers: 1,
    crew: false, opts: ['', ''], say: {}, loot: { name: '', text: '' },
  },
  khaak: {
    cls: 'Korvette der Kha’ak', souls: 'Besatzung unbekannt', who: 'Kha’ak', face: { id: 'khaak', kind: 'khaak', color: '#c77dff' },
    id: 'khaak', name: 'Kha’ak-Korvette', der: 'der Kha’ak-Korvette', plate: 'KHA’AK', sub: 'Drei Kristalle, ein Dauerstrahl. Springt dir in den Rücken',
    intro: 'Eine einzelne Kha’ak-Korvette, 60 Meter Kristall. Sie schießt nicht, sie schneidet: Ihr Strahl folgt dir zwei Sekunden lang, und ihre Schere schließt sich von beiden Seiten. Ein Wrack zwischen euch hält beides auf, ein harter Treffer reißt den Strahl ab. Ist sie bedrängt, springt sie hinter dich. Das Flimmern verrät, wohin.',
    side: 'khaak', art: 'kk', shield: '#c77dff', shot: '#e0b0ff', plasma: '#c77dff', scrap: '#4a3a58',
    m: 60, pow: 1, beam: true, blink: 15, mute: 'Nur Knistern auf allen Kanälen. Kha’ak. Behaltet das Heck im Auge.',
    wing: { kind: 'jaeger', art: 'kj', name: 'Kha’ak-Jäger', plural: 'Kha’ak-Jäger', m: 25, hl: 0.424, hp: 70, v: 215, dmg: 9 },
    bomber: { kind: 'jaeger', art: 'ka', name: 'Abfangjäger', plural: 'Abfangjäger', m: 35, hl: 0.479, hp: 150, v: 240, dmg: 14 },
    boot: { kind: 'boot', art: 'kk', name: 'zweite Korvette', plural: 'Korvetten', m: 60, hl: 0.476, hp: 950, v: 130, dmg: 19, tur: [{ u: 0, v: -0.34, sys: 'bug', arm: 'kristall', r: 0, fix: 0.35 }, { u: -0.108, v: -0.205, sys: 'bug', arm: 'kristall', r: 0, fix: 0.35 }, { u: 0.108, v: -0.205, sys: 'bug', arm: 'kristall', r: 0, fix: 0.35 }] }, group: [4, 2, 0],
    ship: { size: sizeOf(60, 0.476), hl: 0.476, hw: 0.4, mass: 0.6, accel: 190, vmax: 172, turn: 1.9, shMax: 190, hull: 2300, sysHp: 300, at: { bug: [0.5, 0.2], antrieb: [0.5, 0.72], schild: [0.5, 0.48] } },
    guns: [[0, 0.34], [-0.108, 0.205], [0.108, 0.205]], bow: { arm: 'kristall', n: 3, gap: 0.16, dmg: 66 }, tubes: [], turrets: [],
    torps: 0, dist: [270, 250], pause: 0.5, likes: { rammen: 0 }, steady: false, learns: false, loose: null,
    end: { at: 0, yield: () => 0, flee: () => 0, jump: 20, again: 0, rams: false },
    fixers: 9,
    crew: false, opts: ['', ''], say: {}, loot: { name: '', text: '' },
  },
  senkblei: {
    cls: 'Fregatte der Hegemonie', souls: '180 Leute', who: 'Kommandant', face: { id: 'kommandant-senkblei', kind: 'mensch', color: '#8fb8ff' },
    id: 'senkblei', name: 'Senkblei', der: 'der Senkblei', plate: 'SENKBLEI', sub: 'Fregatte der Hegemonie, 420 Meter. Schwere Rohre, dicker Schild, dreht wie ein Berg',
    intro: 'Die Senkblei ist fast dreimal so lang wie die Richtmaß. Ihre zwei Bugrohre treffen hart, ihre schweren Türme decken beide Seiten. Dafür dreht sie langsam: Wer an ihrem Heck bleibt, sieht von den Bugrohren nichts. Für einen Waran ein ebenbürtiger Gegner, für alles Kleinere ein Wagnis.',
    side: 'heg', art: 'heg-fregatte', shield: '#8fb8ff', shot: '#dfe9ff', plasma: '#7fb0ff', scrap: '#8a909c',
    m: 420, pow: 2.2, wing: { kind: 'jaeger', art: 'heg-jaeger', name: 'Hegemonie-Jäger', plural: 'Jäger', m: 30, hl: 0.44, hp: 115, v: 190, dmg: 10 },
    bomber: H_BOMB, boot: H_BOOT, group: [2, 0, 1],
    ship: { size: sizeOf(420, 0.475), hl: 0.475, hw: 0.17, mass: 7.5, accel: 46, vmax: 68, turn: 0.42, shMax: 520, hull: 11200, sysHp: 1250, at: { bug: [0.5, 0.12], turmL: [0.41, 0.5], turmR: [0.59, 0.5], antrieb: [0.5, 0.86], schild: [0.5, 0.42] } },
    // wie im Welleneinsatz: zwei L-Gatlings im Bug, vier M-Zwillingsgeschütze, dazwischen zwei L-Zwillingskanonen auf den großen Sockeln
    guns: [[-0.067, 0.49], [0.067, 0.49]], bow: { arm: 'gatling', n: 20, gap: 0.045, dmg: 11 }, tubes: [[-0.0205, 0.315], [0.0205, 0.315], [-0.094, 0.155], [0.094, 0.155]],
    turrets: [{ u: -0.0709, v: -0.22, sys: 'turmL', arm: 'zwilling', r: 0.0185 }, { u: -0.096, v: 0.008, sys: 'turmL', arm: 'lkanone', r: 0.037 }, { u: -0.0754, v: 0.162, sys: 'turmL', arm: 'zwilling', r: 0.0185 }, { u: 0.0698, v: -0.22, sys: 'turmR', arm: 'zwilling', r: 0.0185 }, { u: 0.097, v: 0.008, sys: 'turmR', arm: 'lkanone', r: 0.037 }, { u: 0.0754, v: 0.162, sys: 'turmR', arm: 'zwilling', r: 0.0185 }],
    torps: 9, battery: { cd: 3.4, dmg: 3.9 }, dist: [430, 400], pause: 0.8, likes: { rammen: 0, breitseite: 1.5 }, steady: true, learns: false, loose: { holes: 2, cd: 40 },
    end: { at: 0.22, yield: (m, w) => (m === 'gereizt' ? 0 : 0.25 + 0.15 * w), flee: () => 0.5, jump: 20, again: 0, rams: false },
    fixers: 2, mods: { antrieb: [[0.403, 0.88], [0.597, 0.88]] },
    crew: true, opts: ['Kennung durchgeben', '„Machen Sie Platz.“'],
    say: {
      anruf: 'Hier spricht die Fregatte Senkblei. Dieses Gebiet gehört inzwischen uns. Ich muss Sie bitten umzukehren, und ich bitte nur einmal.',
      respekt: 'Gut, jetzt weiß ich wenigstens, mit wem ich es zu tun habe. Gewarnt habe ich Sie. Alle Batterien klar zum Gefecht!',
      gereizt: 'Schreiben Sie bitte ins Protokoll, dass er nicht wollte. Und dann feuern Sie.',
      offen: 'Er antwortet also nicht. Schreiben Sie das auch dazu.',
      ersterTreffer: 'Er hat Deck zwei getroffen. Schotten zu, wir machen weiter wie besprochen.',
      seite: 'Auf der Seite haben wir keinen Schild mehr. Drehen Sie das Schiff herum, ich weiß, dass das dauert.',
      loesen: 'Gehen Sie auf Abstand und geben Sie alles auf die Schilde.',
      unterbrochen: 'Die Feuerleitung ist weg! Dann eben noch einmal von vorn.',
      notantrieb: 'Der Notantrieb ist an. Wir kriechen zwar nur, aber wir können wieder drehen.',
      antrieb: 'Der Antrieb steht. Dann bleiben wir eben hier liegen und schießen, bis er aufgibt.', bug: 'Die Bugrohre sind ausgefallen. Ab jetzt müssen es die Türme allein schaffen.',
      flucht: 'Bereiten Sie den Sprung vor. Ich verliere heute nicht auch noch das Schiff.', sprungWeg: 'Die Sprungladung ist weg! Finden Sie heraus, warum, und zwar schnell!',
      ergeben: 'Hier ist die Senkblei. Wir geben auf. Ich habe hundertachtzig Leute an Bord und bitte Sie, sie ordentlich zu behandeln.',
      verrat: 'Wir hatten uns ergeben! Na gut. Alle zurück an die Geschütze.', gestoert: 'Alle Anzeigen sind schwarz! Dann machen wir es eben von Hand!',
    },
    loot: { name: 'Laderaum', text: 'Laderaum: Beute mitnehmen' },
  },
  urmeter: {
    cls: 'Zerstörer der Hegemonie', souls: '640 Leute', who: 'Kapitän', face: { id: 'kapitaen-urmeter', kind: 'mensch', color: '#8fb8ff' },
    id: 'urmeter', name: 'Urmeter', der: 'der Urmeter', plate: 'URMETER', sub: 'Zerstörer der Hegemonie, 950 Meter. Drei XL-Drillingstürme, sechzehn weitere Geschütze',
    intro: 'Nach ihr wird alles andere in der Hegemonie vermessen. Drei Drillingstürme auf der Mittelachse laden gemeinsam, das sieht man, und feuern dann neun Granaten auf drei Punkte: wo du bist, wo du hinfliegst und dahinter. Ihr Bug dreht in einer Minute kaum herum. Wer klein ist, bleibt dicht am Rumpf.',
    side: 'heg', art: 'heg-zerstoerer', shield: '#8fb8ff', shot: '#dfe9ff', plasma: '#7fb0ff', scrap: '#8a909c',
    m: 950, pow: 2.2, wing: { kind: 'jaeger', art: 'heg-jaeger', name: 'Hegemonie-Jäger', plural: 'Jäger', m: 30, hl: 0.44, hp: 115, v: 190, dmg: 10 },
    bomber: H_BOMB, boot: H_BOOT, group: [4, 1, 1],
    ship: { size: sizeOf(950, 0.498), hl: 0.498, hw: 0.15, mass: 18, accel: 20, vmax: 38, turn: 0.16, shMax: 900, hull: 23000, sysHp: 2500, at: { bug: [0.5, 0.3], turmL: [0.4, 0.38], turmR: [0.6, 0.38], antrieb: [0.5, 0.9], schild: [0.5, 0.52] } },
    guns: [[-0.045, 0.48], [0.045, 0.48]], bow: { arm: 'bugkanone', n: 2, gap: 0.2, dmg: 20 }, tubes: [],
    turrets: [{ u: 0.0000, v: -0.2892, sys: 'bug', arm: 'xl', r: 0.0617 }, { u: 0.0000, v: -0.1561, sys: 'bug', arm: 'xl', r: 0.0617 }, { u: 0.0000, v: 0.1707, sys: 'bug', arm: 'xl', r: 0.0617 }, { u: -0.1026, v: -0.1858, sys: 'turmL', arm: 'lkanone', r: 0.0225 }, { u: 0.1016, v: -0.1858, sys: 'turmR', arm: 'lkanone', r: 0.0225 }, { u: -0.1077, v: -0.1243, sys: 'turmL', arm: 'lkanone', r: 0.0225 }, { u: 0.1082, v: -0.1243, sys: 'turmR', arm: 'lkanone', r: 0.0225 }, { u: -0.1077, v: -0.0628, sys: 'turmL', arm: 'lkanone', r: 0.0225 }, { u: 0.1082, v: -0.0628, sys: 'turmR', arm: 'lkanone', r: 0.0225 }, { u: -0.0451, v: -0.3825, sys: 'turmL', arm: 'zwilling', r: 0.0095 }, { u: 0.0441, v: -0.3825, sys: 'turmR', arm: 'zwilling', r: 0.0095 }, { u: -0.0577, v: -0.3351, sys: 'turmL', arm: 'zwilling', r: 0.0095 }, { u: 0.0582, v: -0.3351, sys: 'turmR', arm: 'zwilling', r: 0.0095 }, { u: -0.0885, v: -0.2287, sys: 'turmL', arm: 'zwilling', r: 0.0095 }, { u: 0.0880, v: -0.2287, sys: 'turmR', arm: 'zwilling', r: 0.0095 }, { u: -0.0487, v: 0.1067, sys: 'turmL', arm: 'zwilling', r: 0.0095 }, { u: 0.0472, v: 0.1067, sys: 'turmR', arm: 'zwilling', r: 0.0095 }, { u: -0.0920, v: 0.1485, sys: 'turmL', arm: 'zwilling', r: 0.0095 }, { u: 0.0920, v: 0.1485, sys: 'turmR', arm: 'zwilling', r: 0.0095 }],
    parts: { bug: 'Drillingstürme' }, guard: 1.5, fixers: 3, mods: { antrieb: [[0.4236, 0.9], [0.5, 0.93], [0.5764, 0.9]], schild: [[0.389, 0.553], [0.611, 0.553]] },
    torps: 0, battery: { cd: 4.3, dmg: 3.1 }, dist: [640, 600], pause: 0.75, likes: { speer: 0, rammen: 0, torpedo: 0, haupt: 3.4, walze: 0.7, breitseite: 1 }, steady: true, learns: false, loose: null,
    end: { at: 0.16, yield: (m, w) => (m === 'gereizt' ? 0.1 : 0.3 + 0.15 * w), flee: () => 0.4, jump: 26, again: 0, rams: false },
    crew: true, opts: ['Kennung durchgeben', '„Wir messen selber nach.“'],
    say: {
      anruf: 'Guten Tag, hier ist der Zerstörer Urmeter. Sie haben also unsere Vermessungsschiffe aufgehalten. Verraten Sie mir Ihren Namen, oder soll ich Ihnen eine Nummer geben?',
      respekt: 'Danke, dann steht im Bericht wenigstens ein Name. Laden Sie bitte die Hauptbatterie.',
      gereizt: 'Mit dem kleinen Ding da? Das würde ja bei uns in die Schleuse passen. Laden Sie die Hauptbatterie.',
      offen: 'Dann eben eine Nummer. Sie sind jetzt die 7741. Laden Sie bitte die Hauptbatterie.',
      ersterTreffer: 'Er hat uns tatsächlich getroffen. Schreiben Sie auf, wo und wann, und dann machen Sie weiter.',
      seite: 'Der Schild auf dieser Seite ist weg. Drehen Sie uns herum, und bis wir so weit sind, hält ihn die Flak auf Abstand.',
      unterbrochen: 'Die Batterie zündet nicht! Laden Sie sie noch einmal.',
      antrieb: 'Im Maschinenraum brennt es, wir kommen hier nicht mehr weg. Aber zum Schießen brauchen wir ja keinen Antrieb.', bug: 'Alle drei Drillingstürme sind ausgefallen. Das dürfte überhaupt nicht möglich sein.',
      notantrieb: 'Der Notantrieb läuft wieder, aber viel gibt er nicht her. Wir drehen, so schnell es eben geht.',
      flucht: 'Laden Sie den Sprungantrieb. Von diesem Schiff gibt es nur eines, und ich werde nicht der sein, der es verliert.', sprungWeg: 'Die Sprungladung ist weg? Wer hat denn das freigegeben?',
      ergeben: 'Hier ist die Urmeter, wir haben das Feuer eingestellt. Ich habe sechshundertvierzig Leute an Bord. Bitte holen Sie zuerst die aus dem Maschinenraum.',
      verrat: 'Sie schießen auf Leute, die sich ergeben haben. Gut, dann weiß ich jetzt auch das über Sie.', gestoert: 'Wir sind auf allen Decks blind! Die Türme von Hand drehen, los!',
    },
    loot: { name: 'Kartenraum', text: 'Kartenraum: Fund mitnehmen' },
  },
  reissbrett: {
    cls: 'Träger der Hegemonie', souls: '1.100 Leute', who: 'Flugleitung', face: { id: 'flugleitung-reissbrett', kind: 'mensch', color: '#8fb8ff' },
    id: 'reissbrett', name: 'Reißbrett', der: 'der Reißbrett', plate: 'REISSBRETT', sub: 'Träger der Hegemonie, 1.050 Meter, ihr größtes Schiff. Startet Jäger und Bomber, bis das Deck brennt',
    intro: 'Das größte Schiff, das die Hegemonie bisher gezeigt hat. Es trägt kaum Geschütze, nur Flak. Gefährlich ist, was aus den vier Buchten kommt: Jäger in Rotten, dazwischen Bomber mit Torpedos. Solange das Startdeck arbeitet, kommt Nachschub.',
    side: 'heg', art: 'heg-traeger', shield: '#8fb8ff', shot: '#dfe9ff', plasma: '#7fb0ff', scrap: '#8a909c',
    m: 1050, pow: 1.6, wing: { kind: 'jaeger', art: 'heg-jaeger', name: 'Hegemonie-Jäger', plural: 'Jäger', m: 30, hl: 0.44, hp: 125, v: 200, dmg: 12 },
    bomber: H_BOMB, boot: H_BOOT, group: [5, 2, 1],
    ship: { size: sizeOf(1050, 0.491), hl: 0.491, hw: 0.148, mass: 19, accel: 17, vmax: 33, turn: 0.13, shMax: 760, hull: 21000, sysHp: 2600, at: { bug: [0.5, 0.36], turmL: [0.4, 0.45], turmR: [0.6, 0.45], antrieb: [0.5, 0.9], schild: [0.5, 0.62] } },
    guns: [[-0.045, 0.45], [0.045, 0.45]], bow: { arm: 'bugkanone', n: 2, gap: 0.2, dmg: 20 }, tubes: [],
    turrets: [{ u: -0.0724, v: -0.3487, sys: 'turmL', arm: 'zwilling', r: 0.0115 }, { u: 0.0724, v: -0.3487, sys: 'turmR', arm: 'zwilling', r: 0.0115 }, { u: -0.1203, v: -0.2388, sys: 'turmL', arm: 'zwilling', r: 0.0115 }, { u: 0.1193, v: -0.2388, sys: 'turmR', arm: 'zwilling', r: 0.0115 }, { u: -0.1228, v: -0.0184, sys: 'turmL', arm: 'zwilling', r: 0.0115 }, { u: 0.1228, v: -0.0184, sys: 'turmR', arm: 'zwilling', r: 0.0115 }, { u: -0.1203, v: 0.2489, sys: 'turmL', arm: 'zwilling', r: 0.0115 }, { u: 0.1208, v: 0.2489, sys: 'turmR', arm: 'zwilling', r: 0.0115 }],
    parts: { bug: 'Startdeck' }, guard: 1.6, fixers: 3, mods: { antrieb: [[0.422, 0.9], [0.5, 0.9], [0.58, 0.9]], bug: [[0.3807, 0.3444], [0.6177, 0.3444], [0.3767, 0.5976], [0.6228, 0.5976]] }, deck: { bays: [[-0.1193, -0.1556], [0.1178, -0.1556], [-0.1233, 0.0976], [0.1228, 0.0976]], first: 4, fighters: 30, bombers: 12 },
    torps: 0, battery: { cd: 3.6, dmg: 3.6 }, dist: [760, 720], pause: 0.9, likes: { speer: 0, rammen: 0, torpedo: 0, start: 4, walze: 0.8, breitseite: 1 }, steady: true, learns: false, loose: null,
    end: { at: 0.2, yield: (m, w) => (m === 'gereizt' ? 0.15 : 0.35 + 0.15 * w), flee: () => 0.6, jump: 24, again: 0, rams: false },
    crew: true, opts: ['Kennung durchgeben', '„Lassen Sie Ihre Leute drin.“'],
    say: {
      anruf: 'Hier ist die Flugleitung der Reißbrett. Sie fliegen gerade mitten durch unsere Landebahn. Machen Sie da bitte Platz, sonst muss ich jemanden losschicken.',
      respekt: 'Danke, ich habe Ihre Kennung. Staffel Zirkel startet in dreißig Sekunden. Sie hätten wirklich einfach wegfliegen können.',
      gereizt: 'Na gut, wie Sie wollen. Zirkel eins bis drei, ihr dürft raus. Es ist das rote Schiff da vorne.',
      offen: 'Er sagt nichts, und er geht auch nicht weg. Zirkel eins bis drei, ihr dürft raus.',
      ersterTreffer: 'Das war bei uns! Alle runter vom Deck, die Starts laufen trotzdem weiter!',
      seite: 'Auf der Seite ist der Schild weg! Alle Jäger sofort da rüber!',
      unterbrochen: 'Start abbrechen, in Bucht drei liegt alles voller Trümmer! Räumt das weg, schnell!',
      antrieb: 'Der Antrieb ist aus. Macht nichts, starten können die Jäger auch so.', bug: 'Das Deck brennt, hier kann keiner mehr starten oder landen! An alle, die draußen sind: Eure Luft reicht noch neun Minuten.',
      notantrieb: 'Der Notantrieb läuft. Wir drehen das Deck jetzt von ihm weg.',
      flucht: 'An alle Jäger: Kommt sofort zurück, wir springen in zwanzig Sekunden! Ich kann auf niemanden warten!', sprungWeg: 'Der Sprung ist abgebrochen. Sagt bitte denen da draußen Bescheid.',
      ergeben: 'Hier ist die Reißbrett. Es startet keiner mehr, hören Sie? Wir sind elfhundert Leute, und die meisten davon sind Mechaniker. Wir geben auf.',
      verrat: 'Der schießt weiter! Dann startet jetzt alles, was noch fliegen kann!', gestoert: 'Das Deckslicht ist aus, der Leitstrahl auch! Es landet keiner, bis ich etwas anderes sage!',
    },
    loot: { name: 'Einsatzplan', text: 'Einsatzplan: Fund mitnehmen' },
  },
};
FOES.xenon.mute = 'Keine Kennung, keine Antwort. Das ist ein P. Die reden nie.';
/**
 * Kräfteverhältnis je Schiff und Gegner im offenen Gefecht ohne Geleit. Gemessen (Stufe 3, 16 Duelle, geübter
 * Testspieler): kaum Schaden überlegen, um die Hälfte Niederlagen gewagt, ab drei Vierteln tollkühn
 */
export const ODDS: Record<DuelShipId, Record<FoeId, Odds>> = {
  mamba: { rate: 'gewagt', richtmass: 'gewagt', xenon: 'gewagt', senkblei: 'tollkühn', khaak: 'gewagt', urmeter: 'tollkühn', reissbrett: 'tollkühn' },
  balaur: { rate: 'ausgeglichen', richtmass: 'gewagt', xenon: 'gewagt', senkblei: 'tollkühn', khaak: 'ausgeglichen', urmeter: 'tollkühn', reissbrett: 'tollkühn' },
  chimera: { rate: 'ausgeglichen', richtmass: 'ausgeglichen', xenon: 'ausgeglichen', senkblei: 'tollkühn', khaak: 'ausgeglichen', urmeter: 'tollkühn', reissbrett: 'tollkühn' },
  dragon: { rate: 'ausgeglichen', richtmass: 'ausgeglichen', xenon: 'ausgeglichen', senkblei: 'gewagt', khaak: 'ausgeglichen', urmeter: 'tollkühn', reissbrett: 'tollkühn' },
  cobra: { rate: 'ausgeglichen', richtmass: 'ausgeglichen', xenon: 'ausgeglichen', senkblei: 'gewagt', khaak: 'ausgeglichen', urmeter: 'tollkühn', reissbrett: 'gewagt' },
  klapperschlange: { rate: 'überlegen', richtmass: 'überlegen', xenon: 'überlegen', senkblei: 'überlegen', khaak: 'überlegen', urmeter: 'ausgeglichen', reissbrett: 'überlegen' },
  sturmfregatte: { rate: 'überlegen', richtmass: 'überlegen', xenon: 'überlegen', senkblei: 'ausgeglichen', khaak: 'überlegen', urmeter: 'gewagt', reissbrett: 'überlegen' },
};
/** dasselbe gegen die gemischte Kampfgruppe des Gegners */
const ODDS_GROUP: Record<DuelShipId, Record<FoeId, Odds>> = {
  mamba: { rate: 'gewagt', richtmass: 'tollkühn', xenon: 'tollkühn', senkblei: 'tollkühn', khaak: 'tollkühn', urmeter: 'tollkühn', reissbrett: 'tollkühn' },
  balaur: { rate: 'gewagt', richtmass: 'gewagt', xenon: 'gewagt', senkblei: 'tollkühn', khaak: 'gewagt', urmeter: 'tollkühn', reissbrett: 'tollkühn' },
  chimera: { rate: 'gewagt', richtmass: 'gewagt', xenon: 'gewagt', senkblei: 'tollkühn', khaak: 'gewagt', urmeter: 'tollkühn', reissbrett: 'tollkühn' },
  dragon: { rate: 'ausgeglichen', richtmass: 'ausgeglichen', xenon: 'gewagt', senkblei: 'tollkühn', khaak: 'gewagt', urmeter: 'tollkühn', reissbrett: 'tollkühn' },
  cobra: { rate: 'ausgeglichen', richtmass: 'ausgeglichen', xenon: 'gewagt', senkblei: 'tollkühn', khaak: 'gewagt', urmeter: 'tollkühn', reissbrett: 'tollkühn' },
  klapperschlange: { rate: 'überlegen', richtmass: 'überlegen', xenon: 'überlegen', senkblei: 'überlegen', khaak: 'überlegen', urmeter: 'gewagt', reissbrett: 'ausgeglichen' },
  sturmfregatte: { rate: 'überlegen', richtmass: 'überlegen', xenon: 'überlegen', senkblei: 'gewagt', khaak: 'ausgeglichen', urmeter: 'tollkühn', reissbrett: 'ausgeglichen' },
};
const LADDER: Odds[] = ['überlegen', 'ausgeglichen', 'gewagt', 'tollkühn'];
/** ein Geschwader ist eine Stufe härter als die Gruppe, eine Prise an der Seite eine leichter */
export const oddsOf = (ship: DuelShipId, foe: FoeId, wing = 0, ally = false): Odds => LADDER[Math.max(0, Math.min(3, LADDER.indexOf((wing === GROUP || wing === SQUAD ? ODDS_GROUP : ODDS)[ship][foe]) + (wing === SQUAD ? 1 : 0) - (ally ? 1 : 0)))];
/** Kantor auf der Gegenseite: die Letzte Rate als zweites Schiff */
export const TURNCOAT: Wing = { kind: 'boot', side: 'pirat', turncoat: true, art: 'boss-mini', name: 'Letzte Rate', plural: 'Letzte Rate', m: 149.5, hl: 0.482, hp: 1100, v: 92, dmg: 15, tur: FOES.rate.turrets };
export const FOE_IDS = Object.keys(FOES) as FoeId[];

/** Zustand der Dragon, der von einem Gefecht ins nächste mitgeht (Anteile 0 … 1, Stückzahlen) */
export interface Carry { hull: number; sys: Record<SysId, number>; kits: number; /** Vorrat der gewählten Raketenart als Anteil */ mis: number; torp: number; hurt: boolean[] }
export const FRESH: Carry = { hull: 1, sys: { bug: 1, turmL: 1, turmR: 1, antrieb: 1, schild: 1 }, kits: 2, mis: 1, torp: 5, hurt: [false, false, false, false] };
/**
 * Ausgangslage: offen (Anruf, dann Duell), ruhe (sie hängt am Tanker, Systeme kalt), falle (Minen und Geschützturm, sie
 * wartet dahinter), tor (sie fliegt zum Sprungtor: nur ihr Antrieb zählt)
 */
export type Scene = 'offen' | 'ruhe' | 'falle' | 'tor';
/** Rahmen eines Gefechts: Gegner und sein Zustand, mitgebrachte Schäden der Dragon */
export interface Setup { foe?: FoeId; carry?: Carry; /** Hülle (Faktor), schon beschädigte Systeme, Torpedos an Bord */ foeHull?: number; foeScars?: SysId[]; foeTorps?: number; scene?: Scene; /** ruhe: gleich längsseits statt auf Schussweite */ close?: boolean; /** falle: der Weg durch die Minen ist bekannt */ lane?: boolean; /** eingebaute Schiffsmodifikationen aus der Werkstatt */ mods?: ModStats; /** Begleitung: Jäger, Bomber, Boote */ wing?: number; bombers?: number; boots?: number;
  /** Prise, die mitfliegt, und wer sie führt; Platz für eine weitere; wer uns etwas schuldet */ ally?: Prize | null; captain?: Job; room?: boolean; debts?: PrizeId[];
  /** Frachter, der uns noch etwas schuldet, taucht auf; Kantor fliegt für die Gegenseite */ friend?: string; turncoat?: boolean }

const KEY = 'x4-sektorbau-duell-gegner';
/** gewählter Gegner für das einzelne Gefecht */
export function duelFoe(): FoeId { try { const q = globalThis.localStorage?.getItem(KEY) as FoeId | null; return q && q in FOES ? q : 'richtmass'; } catch { return 'richtmass'; } }
export function setDuelFoe(id: FoeId): void { try { globalThis.localStorage?.setItem(KEY, id); } catch { /* Speicher nicht verfügbar */ } }
/** Ausgangslage im einzelnen Gefecht gegen die Richtmaß */
export const SCENES: { id: Scene; name: string; text: string }[] = [
  { id: 'offen', name: 'Offenes Duell', text: 'Anruf, Annäherung, Gefecht' },
  { id: 'ruhe', name: 'Am Tanker', text: 'Schilde unten, Antrieb kalt. Du hast den ersten Schuss' },
  { id: 'falle', name: 'Hinterhalt', text: 'Minen und ein Geschützturm, sie wartet dahinter' },
  { id: 'tor', name: 'Vor dem Sprungtor', text: 'Sie flieht. Schieß ihr den Antrieb weg, bevor sie durch ist' },
];
/** Zum Sprungtor kommt nur mit, wer schneller ist als sie */
export const canScene = (ship: DuelShipId, scene: Scene): boolean => scene !== 'tor' || !isHeavy(ship);
const KEY3 = 'x4-sektorbau-duell-geleit';
/** Begleitung im einzelnen Gefecht: Zahl der Jäger, GROUP = gemischte Kampfgruppe des Gegners */
export const GROUP = 9;
/** Geschwader: doppelt so stark, mit zwei großen Schiffen. Gedacht für den eigenen Verband */
export const SQUAD = 19;
const SQUADS: Record<FoeId, Group> = { rate: [5, 2, 2], richtmass: [5, 2, 1], xenon: [6, 0, 1], khaak: [8, 4, 1], senkblei: [4, 1, 1], urmeter: [6, 2, 1], reissbrett: [7, 3, 1] };
export const squadOf = (id: FoeId): Group => SQUADS[id];
export function duelWing(): number { try { const n = Number(globalThis.localStorage?.getItem(KEY3) ?? 0) || 0; return n === GROUP || n === SQUAD ? n : Math.min(4, Math.max(0, n)); } catch { return 0; } }
export const wingSetup = (n: number, foe: FoeId): Pick<Setup, 'wing' | 'bombers' | 'boots'> => { if (n !== GROUP && n !== SQUAD) return { wing: n }; const [wing, bombers, boots] = n === SQUAD ? squadOf(foe) : FOES[foe].group; return { wing, bombers, boots }; };
/** „2 Jäger, 1 Kanonenboot“ */
export const groupText = (foe: FoeId, n = GROUP): string => { const F = FOES[foe], g = n === SQUAD ? squadOf(foe) : F.group; return [F.wing, F.bomber, F.boot].map((W, i) => [g[i], W] as const).filter(([n]) => n).map(([n, W]) => `${n} ${n > 1 || W.kind === 'jaeger' ? W.plural : W.name}`).join(', '); };
export function setDuelWing(n: number): void { try { globalThis.localStorage?.setItem(KEY3, String(n)); } catch { /* Speicher nicht verfügbar */ } }
const KEY2 = 'x4-sektorbau-duell-lage';
export function duelScene(): Scene { try { const q = globalThis.localStorage?.getItem(KEY2) as Scene | null; return SCENES.some((k) => k.id === q) ? q! : 'offen'; } catch { return 'offen'; } }
export function setDuelScene(id: Scene): void { try { globalThis.localStorage?.setItem(KEY2, id); } catch { /* Speicher nicht verfügbar */ } }
