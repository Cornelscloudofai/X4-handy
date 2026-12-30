// Gemeinsame Typen für Daten, Spielstand und Simulation.

export type StorageType = 'Container' | 'Solid' | 'Liquid';
export type WareGroup = 'mineral' | 'gas' | 'energy' | 'refined' | 'hightech' | 'shiptech' | 'food' | 'pharma' | 'agri';

export interface WareInput { ware: string; amount: number }

export interface WareDef {
  id: string;
  name: string;
  nameEn: string;
  group: WareGroup;
  tier: number;
  storage: StorageType;
  volume: number;
  price: { min: number; avg: number; max: number };
  /** Zykluszeit in Sekunden (0 = nicht herstellbar, wird abgebaut) */
  cycle: number;
  batch: number;
  inputs: WareInput[];
  mined: boolean;
  color: string;
  estimated?: boolean;
}

/** habitat und defence gibt es nur an NPC-Stationen (Wohn- und Verteidigungsmodule, nicht baubar) */
/** cooling: Kühlmantel gegen die Strahlungsstürme in Glutsee I */
export type ModuleKind = 'production' | 'storage' | 'dock' | 'pier' | 'core' | 'shipyard' | 'habitat' | 'defence' | 'cooling';

export interface ModuleDef {
  id: string;
  x4Id: string;
  kind: ModuleKind;
  name: string;
  /** Produzierte Ware (bei Produktionsmodulen) */
  ware?: string;
  storage?: StorageType;
  capacity?: number;
  /** Wohnmodul: Plätze für Bewohner (Arbeitskräfte, kommen später) */
  housing?: number;
  buildTime: number;
  materials: Record<string, number>;
  cost: number;
  method: string;
  /** Benötigter Ruf bei den Freien Familien, um den Bauplan zu kaufen */
  repRequired: number;
  blueprintCost: number;
  starter: boolean;
  /** Werftmodul: größte Schiffsklasse, die hier gebaut werden kann */
  yardSize?: 'M' | 'L' | 'XL';
  /** nur in Sektoren mit mindestens so viel Sonnenlicht (%) baubar */
  minSun?: number;
  /** Bauplan nur bei der Familie Rhak (nicht bei den Split-Vertretern) */
  rhak?: boolean;
}

export type ShipRole = 'miner' | 'trader' | 'fighter' | 'tug';

/** Kampfwerte eines Kampfschiffs (X4-Daten, Standardausrüstung Mk1) */
export interface CombatStats {
  /** Schiffstyp laut X4 (Aufklärer, Jäger, Schwerer Jäger, Korvette, Fregatte) */
  type: string;
  hull: number;
  /** Schildkapazität aller Generatoren */
  shield: number;
  /** Schaden je Sekunde aller Bordkanonen und Türme (mit Salvenpausen) */
  dps: number;
  /** Kampfwert: Hülle/100 + Schild/50 + Schaden je Sekunde/10 */
  power: number;
  /** Plätze */
  guns: number; turrets: number; missiles: number;
}

export interface ShipClassDef {
  id: string;
  name: string;
  role: ShipRole;
  size: 'S' | 'M' | 'L' | 'XL';
  storage: StorageType;
  capacity: number;
  /** Reisegeschwindigkeit in km/s (Spielwert) */
  speed: number;
  /** Abbaurate in m³/s (nur Miner) */
  miningRate: number;
  price: number;
  description: string;
  /** Höchstgeschwindigkeit ohne Reiseantrieb in m/s */
  maxSpeed: number;
  /** Reiseantrieb: Sekunden zum Aufladen und bis zum vollen Reisetempo (Frachter und Miner; ohne Angabe fliegt das Schiff mit festem Tempo) */
  reise?: { laden: number; anlauf: number };
  hullPrice: number;
  /** Grundausstattung mit Stückpreis */
  parts: { name: string; count: number; price: number }[];
  /** Baumaterial für Rumpf und Ausrüstung (Eigenbau in einer Werft) */
  materials: Record<string, number>;
  crew: number;
  /** nur Kampfschiffe */
  combat?: CombatStats;
}

export interface FieldDef {
  id: string; ware: string; x: number; z: number; r: number; richness: number;
  /** Nur in alten Spielständen (ohne Startwahl) vorhanden */
  legacy?: boolean;
}

export interface NpcStationDef {
  id: string;
  name: string;
  kind: 'wharf' | 'defence' | 'factory' | 'habitat';
  x: number;
  z: number;
  /** Waren, die diese Station ankauft (begrenzte Menge, meist über Durchschnittspreis) */
  buys: string[];
  /** Fabrik: Waren, die sie selbst herstellt (X4-Rezepte) und verkauft */
  makes?: string[];
  /** Eigener Sammler der Fabrik: fördert diesen Rohstoff im Sektor und bringt ihn zur Station */
  miner?: { ware: string };
  /** Ausweichplatz, falls in einem alten Spielstand am Ort schon eine eigene Station steht */
  ausweich?: { x: number; z: number };
  /** im Spiel von einer Fraktion gegründet (steht im Spielstand, nicht in den Sektordaten) */
  founded?: boolean;
}

export interface SectorDef {
  id: string;
  /** Wofür der Sektor bekannt ist, in drei bis vier Wörtern */
  schwerpunkt?: string;
  name: string;
  faction: FactionId;
  q: number;
  r: number;
  sunlight: number;
  fields: FieldDef[];
  tradeStation: { name: string; x: number; z: number };
  npcStations: NpcStationDef[];
  links: string[];
  licenseCost: number;
  repRequired: number;
  description: string;
  /** Fundstück aus der Spielwelt (Aushang, Funkspruch, Logbuch) – in der Sektorinfo */
  note?: string;
  /** Waren, die hier im Überfluss produziert werden (günstiger) */
  surplus: string[];
  /** Waren, nach denen hier große Nachfrage herrscht (teurer) */
  demand: string[];
}

/** rhk: Familie Rhak – verstoßene Split-Familie in der Glutsee (erst nach ihrer Entdeckung im Spiel) */
export type FactionId = 'frf' | 'zya' | 'rhk';

export interface Gate { to: string; x: number; z: number; angle: number }

// ---------- Spielstand ----------

export interface ModuleInst {
  uid: number;
  def: string;
  /** Restzeit des laufenden Produktionszyklus */
  t: number;
  running: boolean;
  /** Grund, warum das Modul steht */
  stall: '' | 'input' | 'storage' | 'heat';
  /** Störung (Vorfall): läuft mit halber Leistung, bis sie behoben ist */
  fault?: boolean;
  /** Gleitender Auslastungswert 0..1 */
  util: number;
  /** Fester Platz in der Station (wird beim ersten Zeichnen vergeben und bleibt dann) */
  at?: ModulePlace;
}

/** Platz eines Moduls in Moduleinheiten relativ zum Kern (vor der Drehung der Station); ang = Richtung vom Kern weg */
export interface ModulePlace {
  x: number;
  y: number;
  ang: number;
  /** Verbindungsrohr: beginnt am Anschluss (x, y) mit Richtung ang und endet am unteren Anschluss des Moduls */
  link?: [number, number, number];
  /** Erstes Modul eines Clusters: davor ist Platz für weitere Module derselben Art vorgemerkt */
  seed?: boolean;
}

export interface QueueItem { uid: number; def: string; paid: number }

export interface TradeRule {
  buy: boolean; sell: boolean;
  /** Kauforder: Die Station zahlt bis zu diesem Preis je Einheit – NPC-Händler und Fabrikfrachter liefern dann direkt an */
  price?: number;
  /** Kauforder: Lager dieser Ware bis zu diesem Anteil der Lagergrenze füllen (0..1; ohne Angabe fast voll) */
  fill?: number;
  /** Verkaufsorder: Mindestpreis je Einheit – NPC-Händler und Fabrikfrachter kaufen dann direkt an der Station */
  sellPrice?: number;
  /** Verkaufsorder: diesen Anteil der Lagergrenze behalten (0..1) */
  keep?: number;
}

export interface Station {
  /** Stationshändler kaufen nur bei eigenen Stationen ein (nicht am Markt) */
  ownOnly?: boolean;
  id: string;
  name: string;
  sector: string;
  x: number;
  z: number;
  modules: ModuleInst[];
  /** Geplante Baupositionen in Reihenfolge; Material kommt übers Baulager (paid > 0: bereits bezahlt, alte Spielstände). */
  queue: QueueItem[];
  /** Grund, warum die nächste Position nicht startet */
  waiting?: string;
  /** Eingestellter Anteil am Lagerraum seiner Lagerart je Ware (0..1); nicht gesetzt = automatisch */
  limits?: Record<string, number>;
  /** Einheiten, die nicht verkauft werden (für die eigene Produktion); nicht gesetzt = automatisch */
  reserve?: Record<string, number>;
  /** Glutsee I: im Sturm überhitzt – Hüllenteile, die zum Wiederanlauf noch fehlen (0/fehlt = läuft) */
  heat?: number;
  /** Lieferreihenfolge für Überschüsse: eigene Stationen der Reihe nach, danach Verkauf zum besten Preis */
  deliveryPrio?: string[];
  /** NPC-Händler kaufen eine Ware erst, wenn die Stationen der Lieferreihenfolge davon versorgt sind */
  prioBeforeNpc?: boolean;
  /** Veraltet (ersetzt durch deliveryPrio): zuerst alle eigenen Stationen beliefern */
  ownFirst?: boolean;
  /** Eigene Anordnung der Kästchen im Fließdiagramm */
  layout?: Record<string, { x: number; y: number }>;
  /** Laufender Modulbau: remaining = restliche Bauzeit, used = bereits verbautes Material, paid > 0 = alter Stand, schon bezahlt */
  build: { def: string; remaining: number; total: number; paid: number; used?: Record<string, number> } | null;
  /** Baulager: angeliefertes Baumaterial für die Bauliste (gibt es an jeder Station, schon vor dem Stationskern) */
  buildStore?: Record<string, number>;
  /** Baulager darf von NPC-Händlern und Markteinkäufen beliefert werden (Standard: an); aus = nur Ware aus eigenen Stationen */
  autoBuyBuild?: boolean;
  inventory: Record<string, number>;
  trade: Record<string, TradeRule>;
  /** Kumulierte Werte für Statistik */
  produced: Record<string, number>;
  income: number;
  expenses: number;
  founded: number;
  /** Schiffsfertigung (nur mit Werftmodul) */
  yard?: { queue: YardJob[]; build: (YardJob & { remaining: number; total: number }) | null; waiting?: string };
}

/** Schiffsbau-Auftrag einer eigenen Werft: für die eigene Flotte oder für einen Kunden */
export interface YardJob { uid: number; cls: string; order?: number }

/** Bestellung eines Schiffs durch eine Fraktion */
export interface ShipOrder {
  id: number;
  faction: FactionId;
  sector: string;
  cls: string;
  price: number;
  rep: number;
  deadline: number;
  status: 'offer' | 'active' | 'done' | 'failed';
  station?: string;
}

export type ShipPhase =
  | 'idle'
  | 'surveying'
  | 'toTarget'
  | 'docking'
  | 'mining'
  | 'toHome'
  | 'unloading'
  | 'waiting'
  | 'toMarket'
  | 'selling';

export interface Vec { x: number; z: number }

export interface TradeJob {
  ware: string;
  amount: number;
  from: TradeEndpoint;
  to: TradeEndpoint;
  stage: 'pickup' | 'deliver';
  contract?: number;
  /** Einmaliger Kauf in den Laderaum: Nach dem Einkauf wartet das Schiff mit der Ladung auf den nächsten Befehl */
  hold?: boolean;
  /** Laderaum verkaufen: liefert die Ladung an Bord (beim Start der Fahrt) an `to` */
  fromHold?: boolean;
  /** Vom Spieler befohlen (Einzelauftrag, Handelsroute, Lieferauftrag): nutzt Gelegenheiten */
  manual?: boolean;
  /** Fahrt einer Handelsroute: zählt für den Stammkunden-Bonus */
  route?: boolean;
  /** Rückladung: unterwegs zurück zum Anfang der festen Strecke */
  rueck?: boolean;
  /** Erkundungsflug: nur hinfliegen und andocken */
  explore?: boolean;
  /** Angenommenes Sonderangebot (Opportunity-ID): Rabatt beim Einkauf */
  opp?: number;
  /** Menge vom Spieler vorgegeben: Das Schiff lädt genau so viel, auch wenn sich weniger mehr lohnen würde */
  fest?: boolean;
}

/** market: Handelsposten eines Sektors (market fehlt) oder eine NPC-Käuferstation (market = deren ID) */
export type TradeEndpoint = { kind: 'station'; id: string } | { kind: 'market'; sector: string; market?: string };

export interface RouteOrder {
  from: TradeEndpoint;
  to: TradeEndpoint;
  ware: string;
  /** Weitere Abnehmer: verkauft wird jeweils an den, der gerade am besten zahlt */
  alt?: TradeEndpoint[];
  /** Handelsroute zwischen Märkten: Mindestgewinn (Anteil am Einkaufspreis, z. B. 0,1 = 10 %) */
  minMargin?: number;
  /** Fällt der Gewinn darunter: pausieren (wartet, bis es sich wieder lohnt) oder beenden */
  onLow?: 'pause' | 'end';
  /** Abgeschlossene Fahrten auf dieser Route (Stammkunden-Bonus) */
  streak?: number;
  /** Rückweg nicht leer fliegen, wenn sich unterwegs etwas lohnt (rueckladung.ts) */
  rueck?: boolean;
}

export type RestAction = 'auto' | 'topup' | 'sell' | 'wait';

/** Fallbetrachtung einer Restladung: gewählter Weg und was die anderen gekostet hätten (Sekunden, Credits) */
export interface RestCase {
  t: number;
  ware: string;
  amount: number;
  choice: 'topup' | 'sell' | 'wait';
  reason: string;
  /** Zeitverlust je Weg; null = nicht möglich */
  wait: number | null;
  sell: number | null;
  sellValue: number;
  topup: number | null;
  /** Abbauzeit, die das Nachfüllen spart */
  topupSaves: number;
}

/**
 * Befehl eines Kampfschiffs (nur Befehle, keine Einzelsteuerung – siehe docs/design/kampf.md):
 * Wache an einer Station, Patrouille in einem Gebiet, Geleit für ein eigenes Schiff, Flug zu einem Punkt
 */
export type CombatOrder =
  | { kind: 'guard'; station: string }
  | { kind: 'patrol'; sector: string; x: number; z: number; r: number }
  | { kind: 'escort'; ship: string }
  | { kind: 'move'; sector: string; x: number; z: number }
  /** Mamba: zum Träger fliegen und in seinem Hangar landen (wird Teil der Staffel) */
  | { kind: 'dock'; carrier: string }
  /** gezielter Angriff auf eine Gegnerrotte, auch außerhalb des eigenen Wachbereichs */
  | { kind: 'attack'; hostile: number };

export interface Ship {
  id: string;
  name: string;
  cls: string;
  home: string;
  sector: string;
  x: number;
  z: number;
  heading: number;
  /** Zwischenziel-Wegpunkte (inkl. Sprungtore) */
  path: { sector: string; x: number; z: number; gateTo?: string }[];
  phase: ShipPhase;
  timer: number;
  /** Frachter am Dock: wie lange das Be- oder Entladen insgesamt dauert (s) und was bewegt wird */
  lade?: { sek: number; ware: string; n: number; rein: boolean };
  /** Stand des Reiseantriebs, solange es fliegt (flug.ts) */
  flug?: import('./flug').Flug;
  cargo: { ware: string; amount: number } | null;
  /** Miner: gewählte Ware ('' = automatisch) */
  mineWare: string;
  /** Miner bei vollem Heimatlager: Überschuss am Markt verkaufen (Standard) oder warten */
  fullAction?: 'sell' | 'wait';
  /** Miner: Markt, an dem die aktuelle Ladung verkauft wird */
  sellKey?: string;
  /** Miner fördert gezielt für diesen Käufer (fliegt nicht erst nach Hause) */
  sellDirect?: boolean;
  /** Miner: Was mit einer Restladung geschieht, die nicht mehr ins Lager passt */
  restAction?: RestAction;
  /** Miner: Rückkehren in Folge, bei denen ein Rest blieb (Überförderung erkennen) */
  restStreak?: number;
  /** Miner: Laderaum mit derselben Ware auffüllen statt neu zu beginnen */
  topUp?: boolean;
  /** Miner: letzte Entscheidung über eine Restladung mit Kostenvergleich */
  lastRest?: RestCase;
  miningField: string;
  mode: 'auto' | 'route';
  route: RouteOrder | null;
  job: TradeJob | null;
  /** Vom Spieler erteilte Einzelaufträge, werden vor dem Autohandel abgearbeitet */
  orders?: TradeJob[];
  /** Ladung aus einem einmaligen Kauf: nicht automatisch verkaufen, auf Befehl warten */
  holdCargo?: boolean;
  /** Gewinn aus Rückladungen bisher */
  rueckGeld?: number;
  /** Anzeige, warum die Handelsroute gerade ruht (z. B. Gewinn unter der Schwelle) */
  routeNote?: string;
  /** Umweg im Auftrag des Spielers: zu einem Signal (wartet dort), zu einer Station (Besuch, Fahrgast) oder zur Reparatur (steuern.ts) */
  anflug?: {
    signal?: number; key?: string; sector: string; x: number; z: number; warten?: boolean;
    /** zur Reparatur: 'st:<Stations-ID>' oder Marktschlüssel der Werft (reparatur.ts); dran = liegt dort, bis = so heil wird es, preis = bezahlt */
    reparatur?: string; dran?: boolean; bis?: number; preis?: number;
  };
  /** Meldung „nur noch wenig Hülle“ kam schon */
  schadenMeld?: boolean;
  gast?: import('./steuern').Fahrgast;
  /** hat gerade abgeladen und fliegt gleich zum Anfang der Strecke zurück */
  leerZurueck?: boolean;
  /** Freies Schiff (home = ''): Sektorbefehl – Handel mit einer Ware oder Abbau eines Rohstoffs in einem Sektor.
   *  to: fester Abnehmer für Miner (Marktschlüssel oder 'st:<Stations-ID>'), sonst der Bestbietende im Sektor */
  sectorOrder?: { kind: 'trade' | 'mine'; sector: string; ware: string; to?: string };
  /** Miner: vermisst dieses Feld (Feldausbau Stufe 1) */
  survey?: string;
  surveyGo?: boolean;
  /** Autohandel: nur mit diesen Waren frei handeln (leer = alle) */
  autoWares?: string[];
  /** Zuletzt gemeldeter Pilotenrang */
  rank?: number;
  status: string;
  /** Kampfschiff: aktueller Befehl */
  combat?: CombatOrder;
  /** Beuteschiff: früherer Name, wer es führt, Gefechte unter unserer Flagge */
  prize?: { id: import('../minigames/duelFleet').PrizeId; captain: import('../minigames/duelCrew').Job; xp: number };
  /** Kampfschiff: Zustand der Hülle 0 … 1 (fehlt = unbeschädigt) */
  hp?: number;
  /** Träger (Raptor): Mambas im Hangar, die bei Gefechten ausschwärmen */
  wing?: number;
  /** Träger: Schaden, den die Staffel seit dem letzten Verlust eingesteckt hat (Kampfwert-Einheiten) */
  wingDmg?: number;
  /** Träger: verlorene Mambas außerhalb von Gefechten selbst nachkaufen */
  wingAuto?: boolean;
  /** Träger: im Gefecht verlorene Mambas, die der automatische Nachkauf noch ersetzen soll */
  wingLost?: number;
  /** Zerstörer: Zeit bis zur nächsten Salve der Hauptbatterie auf Fernkampfdistanz (s) */
  artyCd?: number;
  /** L nach einem verlorenen Gefecht oder unbeantworteten Überfall: kann weder fliegen noch eingesetzt werden, bis es
   *  abgeschleppt ist (tow.ts) */
  disabled?: boolean;
  /** Bergungsschlepper: holt dieses Schiff ab (fly), koppelt an (hook) oder schleppt es heim (tow) */
  tow?: { ship: string; stage: 'fly' | 'hook' | 'tow'; t: number };
  /** Kampfschiff: greift gerade diese Gegnerrotte an */
  engage?: number;
  /** Kampfschiff: auf dem Rückweg zur Reparatur (bis die Hülle wieder fast voll ist) */
  repair?: boolean;
  trips: number;
  earned: number;
  /** Gewinn der letzten Fahrten (höchstens 12, neueste zuletzt) und Einkaufspreis der Ladung an Bord */
  fahrten?: number[];
  einkauf?: number;
}

export interface NpcShip {
  id: string;
  sector: string;
  x: number;
  z: number;
  heading: number;
  tx: number;
  tz: number;
  kind: 'buyer' | 'seller' | 'courier' | 'traffic' | 'haul';
  station: string;
  ware: string;
  amount: number;
  phase: 'in' | 'docked' | 'out';
  timer: number;
  exitX: number;
  exitZ: number;
  speed: number;
  contract?: number;
  hue: number;
  /** NPC-Händler: Markt, an dem er einkauft (seller) bzw. verkauft (buyer) – Handelsposten oder NPC-Station */
  market?: string;
  /** Zugesagter Preis je Einheit (Kauforder der Station) */
  price?: number;
  /** NPC-Frachter einer Fraktionsfabrik: deren Kennung (station = Ziel-Markt) */
  home?: string;
}

/** Wirtschaft einer NPC-Fabrik */
export interface NpcEco {
  /** Eigener Sammler: Zeit seit der letzten Runde (s) */
  minerT?: number;
  /** Solarkraftwerk: Sonnenlicht des Sektors in % (fehlt = 100) */
  sun?: number;
  /** Produktionsmodule je Ware */
  prod: Record<string, number>;
  /** angefangene Modulzyklen je Ware */
  t: Record<string, number>;
  /** gleitende Auslastung je Ware (0..1) */
  util: Record<string, number>;
  /** hergestellte Stück je Ware seit Spielbeginn */
  made?: Record<string, number>;
  /** letzte Ausbauprüfung (Spielzeit) */
  grown: number;
  /** angesparte Mengen für eigene Frachter: Vorprodukte herbei, Produkte zum Handelsposten */
  supply: Record<string, number>;
  export: Record<string, number>;
}

export interface MarketWare { stock: number; cap: number; eq: number }
export type Market = Record<string, MarketWare>;

export interface Contract {
  id: number;
  sector: string;
  ware: string;
  amount: number;
  delivered: number;
  reward: number;
  rep: number;
  deadline: number;
  duration: number;
  status: 'offer' | 'active' | 'done' | 'failed';
  title: string;
  story?: boolean;
  /** Alte Kurieraufträge: fester Verkäufer (Marktschlüssel); neue Aufträge lassen den Einkauf offen */
  source?: string;
  /** Bereits gezahlter Lohn (anteilig je Lieferung) */
  paid?: number;
  /** An diesen Markt liefern (Handelsposten oder NPC-Station; ohne Angabe der Handelsposten des Sektors) */
  market?: string;
  /** Bedarfsauftrag: ausgelegt für Schiffe dieser Klasse */
  size?: 'S' | 'M' | 'L' | 'XL';
  /** persönliche Bitte eines Bekannten (kontakte.ts) */
  bitte?: boolean;
}

export interface LogEntry {
  t: number; text: string; kind: 'info' | 'good' | 'warn' | 'bad';
  /** Worauf sich die Meldung bezieht – im Nachrichtenblatt anspringbar */
  link?: LogLink;
  /** Wurde unten eingeblendet (wichtige Meldung) */
  toast?: boolean;
}

/** Verweis einer Meldung oder Buchung */
export type LogLink =
  | { kind: 'station'; id: string }
  | { kind: 'ship'; id: string }
  | { kind: 'market'; key: string }
  | { kind: 'sector'; id: string }
  | { kind: 'incident'; id: number }
  | { kind: 'hostile'; id: number }
  | { kind: 'contract'; id: number }
  | { kind: 'opp'; id: number; key: string; ware: string }
  | { kind: 'shipOrder'; id: number }
  | { kind: 'field'; id: string }
  | { kind: 'story' };

export type LedgerCat = 'trade' | 'station' | 'contract' | 'build' | 'ships' | 'reward' | 'intel' | 'other';

/** Kontobuch: Betrag (+ Eingang, − Ausgang), Grund und Verweis; n = zusammengefasste Buchungen */
export interface LedgerEntry { t: number; amount: number; cat: LedgerCat; text: string; link?: LogLink; units?: number; n?: number }

/** Verlaufsdaten (Diagramme): Messzeitpunkte und Reihen mit gleich vielen Werten (null = keine Messung) */
export interface HistoryData { times: number[]; s: Record<string, (number | null)[]>; last: Record<string, number> }

/** Gelegenheit: eine Station zahlt kurz deutlich mehr (demand) oder verkauft günstig (supply) – nur für eigene Befehle */
export interface Opportunity {
  id: number;
  /** Marktschlüssel */
  key: string;
  ware: string;
  /** demand: zahlt mehr · supply: verkauft günstiger */
  kind: 'demand' | 'supply';
  /** Preisfaktor (z. B. 1,8 oder 0,6) */
  mult: number;
  /** Einheiten, die noch zum Sonderpreis gehandelt werden */
  left: number;
  until: number;
}

/** Spielstart: Bergbau mit Tuatara (Mineral), Handel mit Tuatara – beide S – oder der geführte Anfang mit Vesh („zhin“) */
export type StartKind = 'mining' | 'trading' | 'zhin';

export interface GameState {
  version: number;
  seed: number;
  time: number;
  credits: number;
  stations: Station[];
  ships: Ship[];
  npcs: NpcShip[];
  markets: Record<string, Market>;
  sectors: string[];
  blueprints: string[];
  rep: Record<FactionId, number>;
  contracts: Contract[];
  shipOrders?: ShipOrder[];
  shipOrderTimer?: number;
  story: { id?: string; index: number; claimed: boolean; startedAt: number; base: Record<string, number>; contractFloor: number };
  /** Gewählter Spielstart (fehlt bei alten Spielständen und beim klassischen Start mit fertiger Station) */
  start?: StartKind;
  /** Spielbarer Anfang „Der Angriff auf Zhin“ gespielt: eigene Abschüsse, Name von Rumpf 31, Alarm, Karrak, Gerettete (ältere Spielstände: nur die Abschüsse) */
  prolog?: { kills: number; name?: string; alarm?: boolean; karrak?: boolean; saved?: number };
  /** Marktwissen (neue Spiele): Momentaufnahmen je Markt, Satelliten, Takt der Schiffsscans */
  intel?: Record<string, { t: number; stock: Record<string, number> }>;
  satellites?: { id: number; sector: string; q: 0 | 1 | 2 | 3 }[];
  /** Warenfluss (neue Spiele): Einwohner und ihre Versorgung, Werften mit dem Schiff auf der Helling, Streifen der Familien, freie Händler */
  leute?: Record<string, import('./verbrauch').Leute>;
  verbrauchT?: number;
  /** Bekanntschaften auf den Stationen (kontakte.ts) */
  kontakte?: Record<string, import('./kontakte').Kontakt>;
  /** Wer sich gleich über Funk meldet */
  gruss?: import('./kontakte').Gruss[];
  bitteT?: number;
  signale?: import('./signale').SignalState;
  /** Schiff, das der Spieler gerade selbst fliegt: Stick (dx, dz: −1 … 1), Schub und Sperre nach einem Torsprung */
  steuer?: { ship: string; dx: number; dz: number; v: number; tor: number };
  /** Fassung der Märkte (warenfluss.ts) */
  fluss?: number;
  werften?: Record<string, import('./werften').Werft>;
  werftT?: number;
  streifen?: import('./flotten').Streife[];
  raidUhr?: Record<string, number>;
  haendler?: import('./haendler').Haendler[];
  haendlerT?: number;
  /** Händlerschiffe, die eine Werft noch bauen soll */
  haendlerWunsch?: number;
  /** Schiffe, an denen der Spieler mitgebaut hat */
  rumpfbuch?: { nr: number; werft: string; cls: string; zweck: string; fuer?: string; t: number; anteil: number; verloren?: number }[];
  flottenbuch?: { verloren: number; abgewehrt: number };
  /** Vorfälle (Minispiele im Spiel) und Aufgaben an Stationen */
  incidents?: import('./incidents').IncidentState;
  /** Gegnerrotten auf der Karte (Kampf, Stufe 3) */
  hostiles?: import('./hostiles').HostileState;
  /** Großschiffe auf der Karte und die eigene Besatzung des Schweren Gefechts */
  heavy?: import('./heavy').HeavyState;
  /** Wracks auf der Karte (Schrott zum Bergen) */
  wrecks?: import('./battle').Wreck[];
  /** Erkundung des unbekannten Raums: gefundene Torsignaturen („von>nach“) und entdeckte neue Sektoren */
  frontier?: import('./explore').FrontierState;
  scanTimer?: number;
  /** Feldausbau je Feld: erreichte Stufe und laufender Ausbau */
  /** Kontobuch der letzten Buchungen */
  ledger?: LedgerEntry[];
  /** Nachrichtenblatt: bis zu diesem Zeitpunkt gelesen */
  newsSeen?: number;
  /** Schürfrechte (neue Spiele): "sektor:base" bzw. "sektor:nividium" */
  mineRights?: string[];
  /** Neue Rohstoffkarte (jeder Sektor mit eigenem Schwerpunkt): Sektoren, die in diesem Spielstand noch die alten Felder haben. Fehlt = überall alte Karte */
  alteFelder?: string[];
  fieldUp?: Record<string, { level: number; work?: { level: number; until: number } }>;
  /** Rohstofffelder (neue Spiele): Füllstand 0–1 je Feld */
  fieldStock?: Record<string, number>;
  /** Beziehung zu Stationen (Stammkunde): Punkte und letzte Lieferung */
  relations?: Record<string, { pts: number; t: number }>;
  /** Gelegenheiten (Preisspitzen) und Zeit bis zur nächsten */
  opportunities?: Opportunity[];
  oppTimer?: number;
  /** Einstieg: geführte erste Schritte (gesehene Hinweise, ausgeblendet) */
  /** coachOff: Kapitelführung aus; userOff: vom Spieler ausgeblendet (dann auch keine Tipps) */
  help?: { coachOff?: boolean; userOff?: boolean; seen?: string[] };
  /** Funkgespräche: Kennungen der schon gehörten Schritte */
  funk?: string[];
  /** Geführter Anfang: welche Teile der Oberfläche schon eingeschaltet sind. Fehlt das Feld, ist alles offen */
  guide?: { open: string[]; /** Merker der Aufgaben (z. B. höchster Gewinn je Fahrt) */ werte?: Record<string, number> };
  totals: { produced: Record<string, number>; sold: number; bought: number; mined: Record<string, number>; delivered: number; shipsBuilt?: number; shipsSold?: number; shipsBuiltL?: number; buildOwn?: Record<string, number>; couriers?: number; /** Von eigenen Schiffen an Märkte verkaufte Stück je „Markt:Ware“ */ lieferung?: Record<string, number>; /** Zahl der verkauften Ladungen eigener Schiffe und was dabei zusammen übrig blieb */ fahrten?: number; gewinn?: number; /** davon aus Rückladungen */ rueck?: number; /** gerettete Raumfahrer */ gerettet?: number };
  log: LogEntry[];
  /** Verlaufsdaten der letzten 24 Spielstunden */
  history?: HistoryData;
  nextId: number;
  npcTimer: Record<string, number>;
  /** Erforschtes und das, woran gerade gearbeitet wird (forschung.ts) */
  forschung?: { fertig: string[]; laeuft?: { id: string; bis: number } };
  /** Zeit bis zum nächsten Nachschubflug je Handelsposten (s) */
  nachschub?: Record<string, number>;
  /** NPC-Fabriken: Produktion, Auslastung, Ausbau (fehlt in alten Spielständen) */
  npcEco?: Record<string, NpcEco>;
  /** Letzter Ausbau je Fraktion (Spielzeit) */
  npcGrow?: Record<string, number>;
  /** Von Fraktionen gegründete Fabriken (mit Sektor) und letzte Gründung je Fraktion */
  npcFounded?: (NpcStationDef & { sector: string })[];
  npcFound?: Record<string, number>;
  contractTimer: number;
  savedAt: number;
  speed: number;
}
