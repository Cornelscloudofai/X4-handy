// Minispiel „Piratenangriff“ / „Xenon-Schwarm“: Den Frachter bis zum Sprungtor beschützen.
// Große Karte: der Frachter fliegt seine Route bis zum Sprungtor, Gegner kommen in Gruppen von weit her und
// werden abgefangen. Alle Schiffe haben feste Bordkanonen (schießen nur geradeaus) – frei zielen nur
// Geschütztürme (Boss, Frachter), Lenkraketen und die Begleitdrohne. Schwebender Joystick (Drehen + Schub, mit Trägheit),
// Feuertaste mit Vorhaltekreuz, Reiseantrieb ohne Gegner in der Nähe, Raketensalve und Ausweichmanöver. Nach jeder besiegten Welle wählt man eine von drei Verbesserungen.
// Gegner: Jäger, Kanonenboote, Raketenboote (Raketen abschießbar), Schildträger; Xenon N, M und
// Schirmdrohnen; zum Schluss ein Boss mit Geschütztürmen. Abschnitte mit Asteroiden (Deckung) oder Minen.
// Endlos-Modus: Wellen ohne Ende, alle fünf Wellen ein Boss.
import { hiveGL, TriBuf, HIVE_GL_WAVES } from './hiveGL';
import { drawBelow, hideBelow } from './bgGL';
import { fxGL, rgbOf, BOLT_STRIDE, type FxGL, type DarkFrame, type FogFrame } from './fxGL';
import { sfx } from '../ui/sound';
import { sustain } from '../audio/ambience';
import { playGameTrack, playOneOf, type GameTrack, type LoopPoints } from '../audio/music';
import { playHiveMusic, type HiveTrack } from '../audio/hiveMusic';
import invasionUrl from '../assets/music/kampf-invasion.mp3';
import armadaUrl from '../assets/music/kampf-hegemonie-iron-armada.mp3';
import chitinUrl from '../assets/music/kampf-khaak-chitin-crystal.mp3';
import swarmUrl from '../assets/music/kampf-khaak-swarm-protocol.mp3';
import hiveUrl from '../assets/music/kampf-khaak-hive-cluster.mp3';
import hiveWandUrl from '../assets/hive/wand.webp';
import hiveBodenUrl from '../assets/hive/boden.webp';
import hiveAdernUrl from '../assets/hive/adern.webp';
import hiveAdernBodenUrl from '../assets/hive/adern-boden.webp';
import hiveSaumUrl from '../assets/hive/saum.webp';
import hiveVerwachsungUrl from '../assets/hive/verwachsung.webp';
import hiveWand2Url from '../assets/hive/wand2.webp';
import hiveBoden2Url from '../assets/hive/boden2.webp';
import hiveSaum2Url from '../assets/hive/saum2.webp';
import hiveKernbodenUrl from '../assets/hive/kernboden.webp';
import { track, want } from '../render/ladestand';
import { enemySprite, fighterKind, preloadSprites, projectileSprite, shipArt, shipSprite, turretMuzzles, turretSprite } from '../render/shipArt';
import { modStats, type ModStats } from './mods';
import { MISSIONS, type Mission } from './missions';
import { HIVE_CHAMBER_RAMP, HIVE_FRAGMENTS, HIVE_LOGS, HIVE_SLOW, pocketExtra, tubeSide, UNREST_ALARM, UNREST_STIR, HIVE_COLLAPSE_SPAN, gateClose, inBranch, inMaze, makeTube, mazeClamp, tubeCx, tubeHw, tubeHw0, type HiveTube } from './hive';
import { camSettings } from './camSettings';
import { STICK_DEFAULT, STICK_LIMITS, resetStickSettings, setStickSettings, stickSettings, type StickSettings } from './stickSettings';
import { DEFAULT_LOADOUT, nativeK, broodTest, hegTest, hegTestMode, foesTest, scaledLength, sizeScale, envTest, fogTest, modsOff, DMG_SCALE, RANGE_X, LTURRETS, RELOAD, MISSILE_DMG, MISSILES, TURRET_MISSILES, fireStaggered, setFireStaggered, weaponFits, enemyBars, enemyTune, enemyTuneVersion, SHIELDS, SHIPS, SPECIALS, TIME, TURRETS, WEAPONS, gameRange, gameSpeed, loadout, controlMode, lenkSetup, effectiveDps, sustainedDps, weaponGun, turretOf, validWing, wingCount, wingGearOf, type ControlMode, type LenkSetup, type TurretId, type WeaponId, type Loadout, type LTurretId, type ShipId, type MissileDef, type ShieldDef, type ShipDef, type X4Gun, type TurretMissile } from './loadout';
import {
  buzz, clamp, drawButton, drawKnob, drawStick, findMutator, Floaters, Particles, pickGoals, rgba, rng, Score, setGoal, Starfield, TOP,
  type GameCfg, type GameResult, type ReportRow, type Gear, type Goal, type HudItem, type Level, type MiniGame, type Mode, type Mutator, type Rules,
  type Place,
} from './common';
import { MISSION_GOALS, SHOOTER_ENDLESS_GOALS as ENDLESS_GOALS, SHOOTER_GOALS, SHOOTER_MUTATORS, SHOOTER_NORMAL_GOALS as NORMAL_GOALS } from './menuInfo';
import { SPEC, enemyScale, enemyStats, drawFighterVector, type EKind } from './shooterData';
import { BattleBackdrop, FOG_VEILS, cellHash, fogVeil } from './battleBg';
import { drawJet, Smoke } from '../render/engineFx';
import { EXPL, explodeFx, type ExplStyle } from '../render/explFx';
import { flakCloud } from '../render/flakFx';
import { ZAP_COLOR, hitFx, muzzleFx } from '../render/weaponFx';
import { type Wreck, anomalyPull, dropWreckCache, makePiece, warmWreck, wreckGap as gapToWreck, clearHeading, coverHit, drawAnomaly, drawWreck, drawWreckIntro, crystalGlow, makeWreck, spriteFill, markHit, preloadCover, pushOut, steerAround, updateWrecks, wreckAt, type Anomaly, type Wreck as CoverWreck } from './cover';
import { drawHudIcon, drawSpecialIcon } from './specialIcons';
import { hullGap, hullMaskOf, type HullMask } from './hullMask';
import { bisZumRand } from '../data/turmplaetze';
import { CMD_DT, CMD_SLOW, MAN_HELP, MAN_K, MAN_NAME, STURM_CD, STURM_T, distTo, inside, manIcon, recognize, resample, smooth as smoothLine, type ManKind, type Pt } from './gestures';
import { CAP_HP, CORE_AT, CORE_K, REBOOT, ScarSheet, SYS_COLOR, TEAR, newCapState, hullContour, scheme, segSeg, sysIcon, sysPos, type CapKey, type CapState, type SysDef, type SysKind } from './capital';
import type { PrologHud } from './prologHud';
import { Prolog, preloadProlog, prologWards, warmArt, type PrologFoe, type PrologHost, type PrologWard } from './prolog';
import type { PrologMark } from './prologMark';
import { FlightSchool, fmtTime, saveSchool, schoolBest, SCHOOL_NAME, type SchoolCtrl, type SchoolHost } from './flightSchool';
export { enemyStats, enemyStatTable, drawFighterVector } from './shooterData';
export { SHOOTER_MUTATORS, SHOOTER_GOALS };

export type { Gear } from './common';

type Side = 'pirate' | 'xenon' | 'khaak' | 'heg';
/**
 * Elite-Gegner (leuchtende farbige Umrandung): Gepanzert (doppelter Schild, langsam), Flink (schnell, weicht Raketen aus), Splitter
 * (zerfällt beim Abschuss in zwei kleine), Kommandant (lädt Schilde naher Verbündeter; fällt er, löst sich die Gruppe
 * auf), Rächer (explodiert kurz nach dem Abschuss)
 */
export type Elite = 'gepanzert' | 'flink' | 'splitter' | 'kommandant' | 'raecher';
export const ELITES: Record<Elite, { name: string; color: string; info: string }> = {
  gepanzert: { name: 'Gepanzert', color: '#b8c7d6', info: 'doppelter Schild, langsam' },
  flink: { name: 'Flink', color: '#5cf2c0', info: 'schnell und wendig, weicht Raketen aus' },
  splitter: { name: 'Splitter', color: '#ffa63d', info: 'zerfällt beim Abschuss in zwei kleine Schiffe' },
  kommandant: { name: 'Kommandant', color: '#ffd84a', info: 'lädt die Schilde naher Verbündeter – zuerst abschießen löst die Gruppe auf' },
  raecher: { name: 'Rächer', color: '#ff4848', info: 'explodiert kurz nach dem Abschuss – Abstand halten' },
};
const ELITE_IDS = Object.keys(ELITES) as Elite[];
/** Gegnertypen, die Elite werden können (keine Schildträger, Großziele, Türme oder Frachter) */
const ELITE_KINDS = new Set<EKind>(['jaeger', 'kanone', 'rakete', 'n', 'm', 'ks', 'kj', 'ka', 'kk']);
/** Reichweite des Kommandanten, Sprengradius und Zündzeit des Rächers */
const CMD_R = 240, BLAST_R = 115, BLAST_T = 0.9;
/** Rand der Leuchtsilhouette (Anteil der Bildgröße je Seite) */
const GLOW_PAD = 0.12;
const glowCache = new Map<string, HTMLCanvasElement>();
/**
 * Leuchtende Umrandung eines Schiffsbilds: eingefärbte Silhouette, ringsum leicht versetzt (gibt eine feste Kontur)
 * und weich überstrahlt; einmal je Bild und Farbe berechnet (256 px genügen für den Schein)
 */
function eliteGlow(img: CanvasImageSource & { width: number; height: number }, color: string): HTMLCanvasElement {
  const key = `${(img as HTMLImageElement).src ?? img.width}|${color}`;
  const hit = glowCache.get(key);
  if (hit) return hit;
  const S = 256, P = Math.round(S * GLOW_PAD), W = S + 2 * P;
  const sil = document.createElement('canvas');
  sil.width = sil.height = S;
  const sg = sil.getContext('2d')!;
  sg.imageSmoothingQuality = 'high';
  sg.drawImage(img, 0, 0, S, S);
  sg.globalCompositeOperation = 'source-in';
  sg.fillStyle = color;
  sg.fillRect(0, 0, S, S);
  const out = document.createElement('canvas');
  out.width = out.height = W;
  const og = out.getContext('2d')!;
  og.shadowColor = color;
  og.shadowBlur = S * 0.08;
  const o = S * 0.045;
  for (let k = 0; k < 12; k++) { const q = (k / 12) * Math.PI * 2; og.drawImage(sil, P + Math.cos(q) * o, P + Math.sin(q) * o); }
  og.shadowBlur = 0;
  og.globalCompositeOperation = 'lighter';
  og.globalAlpha = 0.5;
  for (let k = 0; k < 8; k++) { const q = (k / 8) * Math.PI * 2; og.drawImage(sil, P + Math.cos(q) * o * 0.6, P + Math.sin(q) * o * 0.6); }
  glowCache.set(key, out);
  return out;
}
/** Jäger mit Anflügen (anfliegen, Salve, abdrehen) – Piraten, Xenon N und die kleinen Kha'ak */
// Xenon M: mittlerer Jäger wie in X4 – fliegt Anflüge wie die anderen Jäger
const FIGHTERS = new Set<EKind>(['jaeger', 'n', 'm', 'ks', 'kj', 'ka']);
/** Kha'ak mit Kyon-Strahl: kurz aufladen, dann trifft der Strahl sofort entlang einer Linie (Schilde ×1,5) */
const KYON_LEN = 320, KYON_SHIELD = 1.5;

/**
 * Schutzziel: Frachter (Geleit, Konvoi, Flucht), Station oder Bergungsschiff. Position relativ zur Mitte der Route
 * (fX, fY); Frachter pendeln etwas zur Seite. Eigene Abwehrtürme zielen frei; Stationstürme können zerstört und mit
 * Fundstücken repariert werden.
 */
interface Ward {
  kind: 'frachter' | 'station' | 'berger';
  name: string;
  ox: number; oy: number;
  hull: number; max: number; flash: number;
  /** Schadensbremse: Hülle, die er gerade noch voll verlieren darf (füllt sich mit der Zeit), Zeitpunkt der letzten Rechnung */
  budget?: number; budgetT?: number;
  /** Abwehrtürme; Frachter: Neutronen-Gatling mit Magazin (mag Schuss übrig, rl = Nachladen läuft noch) */
  tur: { ox: number; oy: number; cd: number; a: number; hp: number; max: number; mag?: number; rl?: number }[];
  dead: boolean;
  /** Phase des Pendelns */
  ph: number;
  /** spielbarer Anfang: kann verloren gehen */
  mortal?: boolean;
  /** Station: Bild, Größe (Spielpunkte) und Lage, wenn nicht die übliche */
  spr?: string; size?: number; rot?: number;
}
/**
 * Kha'ak-Turmplattform: Kopfbild, Drehpunkt (runder Sockel, Anteil des Bilds), Mündung (Abstand vom Drehpunkt in
 * Spielpunkten, Querversatz der Rohre), Kopf- und Sockelgröße, Waffe (Strahlen je Schuss, Fächer, Schaden, Länge,
 * Ladezeit, Pause)
 */
interface PlatDef {
  head: string; base: string; py: number; size: number; baseSize: number; muzzle: number; side: number[]; fan: number;
  dmg: number; len: number; charge: number; cd: number; turn: number; name: string;
  /** Waffe: Kyon-Strahl (Kha'ak), Laserstrahl (trifft sofort, Xenon) oder Kanone (Feuerstoß aus Geschossen) */
  fire?: 'kyon' | 'beam' | 'gun'; color?: string;
  /** Kanone: Schüsse je Feuerstoß, Abstand (s), Geschosstempo, Breite */
  burst?: number; gap?: number; v?: number; w?: number;
}
const PLATS: Record<'dreifach' | 'zwilling' | 'lanze' | 'strahl' | 'xgatling' | 'xzwilling' | 'xlaser', PlatDef> = {
  // Xenon: Gatling (langer Feuerstoß), Zwillingskanone (schwere Bolzen abwechselnd aus beiden Rohren), schwerer Laser
  xgatling: { name: 'Xenon-Gatlingturm', head: 'xenon-turm-gatling-ki', base: 'xenon-plattform-klein-ki', py: 0.77, size: 120, baseSize: 150, muzzle: 86, side: [0], fan: 0, dmg: 3, len: 560 * RANGE_X, charge: 0.45, cd: 2.8, turn: 1.3, fire: 'gun', color: '#ff5c6c', burst: 14, gap: 0.07, v: 470, w: 1.8 },
  xzwilling: { name: 'Xenon-Zwillingskanone', head: 'xenon-turm-zwilling-ki', base: 'xenon-plattform-klein-ki', py: 0.7, size: 105, baseSize: 150, muzzle: 67, side: [-4.6, 4.6], fan: 0, dmg: 9, len: 580 * RANGE_X, charge: 0.5, cd: 2.6, turn: 1, fire: 'gun', color: '#ff3b4a', burst: 4, gap: 0.22, v: 330, w: 4 },
  xlaser: { name: 'Schwerer Xenon-Laser', head: 'xenon-turm-laser-gross-ki', base: 'xenon-plattform-gross-ki', py: 0.68, size: 95, baseSize: 165, muzzle: 62, side: [0], fan: 0, dmg: 20, len: 760 * RANGE_X, charge: 1.1, cd: 4.2, turn: 0.6, fire: 'beam', color: '#ff3b4a' },
  dreifach: { name: 'Dreifach-Kyonturm', head: 'khaak-turm-dreifach-ki', base: 'khaak-plattform-klein-ki', py: 0.7, size: 95, baseSize: 150, muzzle: 50, side: [0], fan: 0.2, dmg: 7, len: KYON_LEN + 140 * RANGE_X, charge: 0.6, cd: 3.2, turn: 1.1 },
  zwilling: { name: 'Zwillings-Kyonturm', head: 'khaak-turm-zwilling-ki', base: 'khaak-plattform-klein-ki', py: 0.7, size: 100, baseSize: 150, muzzle: 48, side: [-4.5, 4.5], fan: 0, dmg: 6, len: KYON_LEN + 140 * RANGE_X, charge: 0.35, cd: 1.5, turn: 1.4 },
  lanze: { name: 'Kyon-Lanze', head: 'khaak-turm-lanze-ki', base: 'khaak-plattform-gross-ki', py: 0.68, size: 100, baseSize: 155, muzzle: 62, side: [0], fan: 0, dmg: 14, len: KYON_LEN + 300 * RANGE_X, charge: 0.8, cd: 2.8, turn: 0.8 },
  strahl: { name: 'Kyon-Strahler', head: 'khaak-turm-strahl-ki', base: 'khaak-plattform-gross-ki', py: 0.73, size: 165, baseSize: 155, muzzle: 112, side: [0], fan: 0, dmg: 22, len: KYON_LEN + 440 * RANGE_X, charge: 1.2, cd: 4.5, turn: 0.55 },
};

/** Bergungscontainer im Wrackfeld (Einsatz „Bergung“): treibt, wird geschleppt oder ist abgeliefert/verloren */
interface Crate { x: number; y: number; vx: number; vy: number; rot: number; hp: number; tow: boolean; done: boolean }
/** Wrack (Deko und Deckung im Wrackfeld) */
interface Enemy {
  kind: EKind; x: number; y: number; vx: number; vy: number;
  /** Hive: schläft an der Wand (Platz; guard = Kernwache) – regt sich nicht und feuert nicht, bis er erwacht */
  sleep?: { x: number; y: number; guard: boolean; ang: number };
  /** Störblitz: lahmgelegt (Restzeit, s) – treibt antriebslos und trudelnd (Drehtempo), schießt nicht */
  stun?: number; stunSpin?: number;
  /** Sperre gegen Dauerlähmung: Lähmung am Stück bisher (s) und Restzeit der Unempfindlichkeit danach (s) */
  stunT?: number; stunLock?: number;
  /** Störblitz bei L-Schiffen und Strukturen: ionisiert (Restzeit, s) – nimmt mehr Schaden */
  ion?: number;
  hp: number; max: number; cd: number; r: number;
  target: 'f' | 'p'; orbit: number; flash: number; dir: number;
  /** Schutzziel, auf das der Gegner es abgesehen hat (target 'f') */
  wd?: Ward;
  /** Nest (Einsatz „Nest“): steht still, Brutöffnungen statt Geschütztürme */
  nest?: boolean;
  /** Kha'ak-Nebennest beim Nest: steht still, brütet Späher-Cluster */
  hive?: { img: string };
  /** Kha'ak-Turmplattform beim Nest: fester Sockel, drehender Turmkopf; plT = Kyon lädt (Restzeit) */
  plat?: PlatDef; plT?: number;
  /** Plattform mit Kanone: Schüsse im laufenden Feuerstoß und Zeit bis zum nächsten */
  burst?: number; burstT?: number;
  /** Blickrichtung (Bordkanonen feuern nur dorthin) */
  ang: number;
  /** Jäger-Anflug: nach Salve oder Überflug abdrehen (Restzeit, Richtung); Schüsse und Dauer des laufenden Anflugs */
  brk?: number; brkA?: number; shots?: number; runT?: number;
  /** Gruppe, mit der der Gegner angeflogen kam */
  grp?: number;
  /** Raketenboot: Zielerfassung läuft (Sekunden), gestört durch Treffer (Restzeit); laufende Salve (Raketen übrig, Takt) */
  lockT?: number; jam?: number; mslQ?: number; mslT?: number;
  /** vereinzelte Lenkraketen anderer Gegner: Zeit bis zum nächsten Abschuss */
  mslCd?: number;
  /** Abfangjäger-Rolle: Begleitschutz der Raketenboote, jagt immer dich statt den Frachter */
  role?: 'abfang';
  /** Formationsflug der Jägergruppe: Platz (0 = Führer); entfällt, sobald die Formation aufbricht; formT: Zeit darin */
  form?: number; formT?: number;
  /** gehört zu einem Schwarm kleiner Schiffe: greift mit mehr Schiffen zugleich an */
  swarm?: boolean;
  /** Boss-Teile: Eltern und Versatz */
  parent?: Enemy; ox?: number; oy?: number;
  /** Großkampfschiff: Bauplan und Zustand (siehe capital.ts); Schiffssystem daran: Art, Bauplatz, schon einmal neu gestartet */
  cap?: CapState; sys?: SysKind; sd?: SysDef; reboot?: boolean;
  /** Xenon-Türme: Laserstrahl (zielt, lädt auf, feuert einen Strahl) oder dicke Plasmakugeln; Kha'ak-Brutkammer */
  /** Turmart; m = mittlerer Turm (Laser-Repeater, Zweiersalven) an Xenon K und P, flak = Vierlings-Flak des Piratenträgers */
  weapon?: 'laser' | 'plasma' | 'brut' | 'm' | 'flak' | 'splitter' | 'xl' | 'lgun';
  /** XL-Drillingsturm: Richtung des Turms (dreht langsam), Ladung 0 … 1, schon gefeuerte Rohre der Salve, Zielphase (s),
   * Zeit seit Salvenbeginn, Mündungsblitz je Rohr */
  /** Schiff mit XL-Türmen: Zeit der letzten Salve (Türme feuern versetzt) */
  xlLast?: number;
  aimA?: number; xlCharge?: number; xlFired?: number; xlLock?: number; xlT?: number; xlFlash?: number[];
  /** L-Zwillingskanone: nächstes Rohr (0 links, 1 rechts), Mündungsblitz je Rohr */
  lgSide?: number; lgFlash?: number[];
  /** Zwillingsgeschütz: letztes Ziel (für den laufenden Stoß) */
  splitTg?: { x: number; y: number; vx: number; vy: number };
  /** Bauart eines Großkampfschiffs aus einer anderen Fraktion (heg: Zerstörer der Hegemonie, Test) */
  model?: 'heg' | 'heg-f' | 'heg-k' | 'heg-j' | 'heg-b' | 'heg-c';
  /** Hegemonie: vom Träger gestartet (zählt nicht für das Ende der Welle); Torpedos an Bord (Bomber); Träger noch nicht aufgeklärt */
  carried?: boolean; torps?: number; unseen?: boolean;
  /** Hegemonie-Jäger: Staffel (Nummer), Takt der Repeater, nächstes Rohr */
  sq?: number; hjCd?: number; hjSide?: number;
  /** Bugwaffen der Hegemonie-Korvette und -Fregatte: Takt, nächste Mündung, Schuss im Feuerstoß */
  bowCd?: number; bowI?: number; bowN?: number;
  /** laufende Salve eines Turms: noch abzugebende Schüsse, Zeit bis zum nächsten */
  salvo?: number; salvoT?: number;
  /** Xenon P: Türme schon montiert; Piratenträger: Zeit bis zum nächsten Jägerstart, gestartete Jäger */
  armed?: boolean; launchT?: number; launched?: number;
  /** Jäger, der vom Piratenträger gestartet ist (dessen Schiff) */
  launchedBy?: Enemy;
  /** Turm mit verringerter Stärke (niedrige Stufe): feuert entsprechend seltener */
  fireK?: number;
  /** Großkampfschiff im Anflug auf sein Ziel (sonst hält es Stellung und Kurs) */
  appr?: boolean;
  /** Piratenträger, der als Großziel kommt (Einsätze) */
  carrier?: boolean;
  /** Kha'ak: Cluster (fliegt geschlossen bis kurz vor dem Ziel) und Platz darin */
  cl?: number; slotX?: number; slotY?: number; slotFlip?: boolean;
  /** Kha'ak: Kyon-Strahl lädt (Restzeit) */
  kyT?: number;
  /** Kha'ak-Abfangjäger: Zeit im Visier, Abklingzeit und Auslöser des Phasensprungs */
  aimedT?: number; jumpCd?: number; jumpReq?: boolean;
  /** Kha'ak-Korvette: Zeit bis zur nächsten Brut, Anzahl der Bruten */
  broodT?: number; brood?: number;
  /** Laserstrahl: Restzeit (aufladen, dann feuern), Richtung, angesammelter Schaden am Frachter */
  beamT?: number; beamA?: number; beamAcc?: number;
  /** Kyon: Brenndauer dieses Schusses (sonst LASER_FIRE) und Ziel (Jäger oder Schutzziel), dem der Strahl nachschwenkt */
  beamDur?: number; beamTgt?: 'p' | 'f';
  /** Kyon: Reichweite und Stärke des Strahls (sonst LASER_LEN bzw. 1) */
  beamLen?: number; beamK?: number;
  /** Strahl endet heute an einem Wrack (Länge) */
  beamCut?: number;
  /** Drift durch den Sog der Gravitationsanomalie */
  gvx?: number; gvy?: number;
  /** Test „Brutschiff ab Welle 1“: bleibt am Kartenrand liegen */
  hold?: boolean;
  /** Späher aus einer Brutkammer des Brutschiffs (zählt für deren Obergrenze) */
  bred?: boolean;
  shielded: boolean;
  /** eigener Schild: lädt nach 3 s ohne Treffer wieder auf; Aufblitzen bei Treffern auf den Schild */
  sh: number; shMax: number; shT: number; shFlash: number;
  /** Großziel mitten in einer Welle (kleinere Fregatte bzw. K-Segment), kein Endboss */
  mini?: boolean;
  /** Elite-Eigenschaft; Flink: Abklingzeit des Ausweichens; im Schutz eines Kommandanten */
  elite?: Elite; dodgeCd?: number; cmdBy?: Enemy;
  inside?: boolean;
  /** Zielboje der Flugschule: steht still, schießt nicht */
  boje?: boolean;
  /** spielbarer Anfang: fliegt nach Drehbuch, schießt nicht */
  regie?: boolean;
}
/** Waffe in Spielwerten (aus den X4-Werten umgerechnet) */
interface GameGun {
  /** Schaden je Geschoss (bzw. pro Sekunde beim Strahl) als Faktor auf den Grundschaden */
  dmg: number;
  /** Pause zwischen Schüssen, Salve bzw. Magazin und Nachladezeit (Spielsekunden) */
  interval: number;
  mag: number;
  reload: number;
  speed: number;
  life: number;
  range: number;
  pellets: number;
  /** Streuung je Geschoss (rad, ± zufällig) */
  jitter: number;
  beam: boolean;
  /** Anteil des Schadens, der den Schild umgeht (Thermal-Desintegrator) */
  hullPierce: number;
  /** Lanze: trifft sofort als Blitzstrahl */
  rail: boolean;
  gimbal: number;
  color: string;
  w: number;
  /** Flakturm: Sprenggranaten mit Annäherungszünder */
  flak?: boolean;
  /** Flächenschaden beim Einschlag (Plasmaturm): halber Schaden im Umkreis */
  splash?: number;
  /** Wirkung auf Schild und Hülle; Schrot: Schaden fällt mit der Entfernung, Wucht gegen S-Schiffe */
  shieldK?: number; hullK?: number; falloff?: boolean; knock?: number;
  /** Raketenturm: feuert Lenkraketen statt Geschossen */
  missile?: TurretMissile;
  /** Jagdrepeater (Hetzer): Streuung wächst mit der Schussfolge (siehe TurretDef.spreadUp) */
  spreadUp?: { grow: number; max: number; rest: number };
  /** Schneidstrahl (Schlächter): Feuerstoß, Abkühlen und Aufbau der Wirkung (siehe TurretDef.cutter) */
  cutter?: { on: number; cool: number; start: number; peak: number };
}

/** Streuung aus den Daten (Grad) wird verdreifacht, damit sie auf dem kleinen Bildschirm sichtbar bleibt */
const JITTER = 3 * (Math.PI / 180);

/** Kurzes haptisches Signal (wo das Gerät es kann) */
function vibrate(ms: number): void {
  try {
    globalThis.navigator?.vibrate?.(ms);
  } catch {
    /* nicht unterstützt */
  }
}

/**
 * Vorhaltezeit bis zum Treffer: Strahlen und Lanzen treffen sofort (kein Vorhalt – sonst gingen sie am bewegten Ziel
 * vorbei), Geschosse brauchen Entfernung durch Geschwindigkeit
 */
export function leadTime(w: { beam?: boolean; rail?: boolean; speed: number }, d: number): number {
  return w.beam || w.rail ? 0 : d / Math.max(1, w.speed);
}

/**
 * Abfangzeit: wann ein Geschoss (Tempo s, vom Punkt aus) ein Ziel mit Abstand (dx, dy) und Geschwindigkeit (vx, vy)
 * trifft – exakt gelöst. Die einfache Schätzung „Abstand ÷ Tempo“ liegt bei langsamen Geschossen gegen anfliegende Ziele
 * weit zu kurz (die Flakgranate zerplatzte vor dem Schwarm). Ohne Lösung (Ziel zu schnell): die einfache Schätzung.
 */
export function interceptTime(dx: number, dy: number, vx: number, vy: number, s: number): number {
  const a = vx * vx + vy * vy - s * s, b = 2 * (dx * vx + dy * vy), c = dx * dx + dy * dy;
  if (Math.abs(a) < 1e-6) return b < 0 ? -c / b : Math.sqrt(c) / Math.max(1, s);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return Math.sqrt(c) / Math.max(1, s);
  const r = Math.sqrt(disc), t1 = (-b - r) / (2 * a), t2 = (-b + r) / (2 * a);
  const t = Math.min(t1 > 0 ? t1 : Infinity, t2 > 0 ? t2 : Infinity);
  return Number.isFinite(t) ? t : Math.sqrt(c) / Math.max(1, s);
}

/** Abstand eines Punkts (px, py) zur Strecke (x0, y0) → (x1, y1) */
function segDist(x0: number, y0: number, x1: number, y1: number, px: number, py: number): number {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l2)) : 0;
  return Math.hypot(x0 + dx * t - px, y0 + dy * t - py);
}

function gameGun(g: X4Gun, o: { spreadUp?: GameGun['spreadUp']; cutter?: GameGun['cutter']; beam?: boolean; hullPierce?: number; rail?: boolean; slug?: boolean; gimbal?: number; color: string; w: number; missile?: TurretMissile; flak?: boolean; splash?: number; shieldK?: number; hullK?: number; falloff?: boolean; knock?: number }): GameGun {
  // Raketenturm: Reichweite und Tempo der Lenkrakete (Reichweite × range), Ziele wählt der Turm nur innerhalb davon
  if (o.missile) {
    const md = TURRET_MISSILES[o.missile.kind], range = md.v * md.life * 0.85 * o.missile.range;
    return { dmg: g.dmg * DMG_SCALE, interval: o.missile.reload, mag: 0, reload: 0, speed: md.v, life: md.life * o.missile.range, range, pellets: o.missile.n, jitter: 0, beam: false, hullPierce: 0, rail: false, gimbal: 1, color: o.color, w: o.w, missile: o.missile };
  }
  // Mass Driver: im Spiel deutlich schneller als die übrigen Geschosse (die Tempo-Stauchung gilt für ihn nur halb)
  const beam = !!o.beam, range = gameRange(g, beam), speed = beam ? 0 : gameSpeed(g.v) * (o.slug ? 2.2 : 1);
  return {
    dmg: g.dmg * DMG_SCALE, interval: beam ? 0 : TIME / g.rate, mag: g.mag, reload: g.reload * TIME * RELOAD,
    speed, life: beam ? 0 : range / speed, range, pellets: g.amt, jitter: g.angle * JITTER,
    beam, hullPierce: o.hullPierce ?? 0, rail: !!o.rail, gimbal: o.gimbal ?? 1, color: o.color, w: o.w, flak: o.flak || undefined, splash: o.splash,
    shieldK: o.shieldK, hullK: o.hullK, falloff: o.falloff, knock: o.knock, spreadUp: o.spreadUp, cutter: o.cutter,
  };
}

interface Bullet { /** aus einem Bauchturm: Punkt am Rumpfrand, an dem der Schuss hervorkam (die Leuchtspur beginnt erst dort) */ ex?: number; ey?: number; /** Muster des Plasmaballs */ seed?: number; /** Kampfprotokoll: Quelle des eigenen Schusses */ src?: string; x: number; y: number; vx: number; vy: number; dmg: number; from: 'p' | 'e'; life: number; color: string; w: number; pierce: number; hit?: Set<Enemy>; /** Flächenschaden beim Einschlag (Torpedo) */ splash?: number; /** Anteil, der den Schild umgeht und sofort auf die Hülle geht (Thermal-Desintegrator) */ hullPierce?: number; /** Flakgranate: zündet in der Nähe des Ziels oder am Ende ihrer Flugbahn und trifft im Umkreis */ flak?: boolean; /** Mass-Driver-Projektil: lange Leuchtspur, beim Durchschlag halbe Wucht */ slug?: boolean; /** Reißzahn: zieht einen brennenden Schweif hinter sich her */ burn?: boolean; /** Hetzer: glühende Leuchtspur */ glow?: boolean; /** Durchbrand: durchschlägt S-Schiffe mit voller Wucht (jedes nur einmal) */ pierceS?: boolean; /** eigene Flakgranate (Flakturm) */ pflak?: boolean; /** Flak: bisher geringster Abstand zu einem Gegner (Annäherungszünder) */ near?: number; /** Wirkung auf Schild und Hülle */ kS?: number; kH?: number; /** Splittergranate: zerlegt sich nach so vielen Sekunden in eine Garbe */ split?: number; /** Granate des XL-Drillingsturms */ xl?: boolean; /** Panzerbrechergranate der L-Zwillingskanone */ ap?: boolean; /** abgefeuert von der Hegemonie (Test „Fraktionen gegeneinander“) */ fac?: 'heg'; /** Splitter der Garbe: Wirkung nach Größe des Getroffenen (Jäger voll, M ein Drittel, L kaum) */ shard?: boolean; /** Schrot: Startpunkt und Reichweite (Schaden fällt mit der Entfernung), Wucht */ x0?: number; y0?: number; reach?: number; knock?: number }
/** Eigene Rakete: Art (Schaden, Tempo, Lenkkraft, Besonderheit), Schwarmrakete zerfällt nach split Sekunden */
interface Missile { /** Kampfprotokoll: Quelle */ src?: string; x: number; y: number; vx: number; vy: number; target: Enemy | null; life: number; def: MissileDef; dmg: number; split?: number; mini?: boolean;
  /** Silo: Senkrechtstart – rise Sekunden bis zum Abflug (erst auf die Kamera zu, dann im Bogen über), ra = Abflugrichtung */
  rise?: number; riseMax?: number; ra?: number;
  /** Eigenart der einzelnen Rakete (beim ersten Takt ausgewürfelt): Wendigkeit, Tempo, Pendeln (Phase, Frequenz),
   * eigener Treffpunkt am Ziel (Anteil des Radius) – so fliegt ein Schwarm nicht wie ein Block */
  tk?: number; vk?: number; wob?: number; wf?: number; ox?: number; oy?: number;
  /** Ausweichen um Wracks: gemerkte Seite (−1/1), damit die Rakete nicht hin- und herpendelt */
  av?: number;
  /** geringster Abstand zum Ziel bisher (Vorbeiflug erkennen) und: Erfassung verloren (sucht kein neues Ziel) */
  near?: number; lost?: boolean }
/** Senkrechtstart aus dem Silo: Steigen und Überkippen (Sekunden) */
const SILO_RISE = 1.1;
/** Gegnerische Lenkrakete: kann abgeschossen werden */
interface EMissile { x: number; y: number; vx: number; vy: number; hp: number; life: number; target: 'f' | 'p'; wd?: Ward; /** Schaden beim Einschlag */ dmg: number; /** leichte Rakete aus der Salve eines Raketenboots: kleiner, schneller, schwächer */ small?: boolean; /** Torpedo der Hegemonie-Bomber: Ausstoß (Restzeit bis zur Zündung), Kurs */ torp?: boolean; drop?: number; ang?: number }
/** Fundstücke; „ammo“ = Munitionskiste (selten): füllt das Raketenlager ganz */
interface Pickup { x: number; y: number; kind: 'repair' | 'shield' | 'missile' | 'ammo'; life: number }
interface Rock {
  x: number; y: number; r: number; vx: number; vy: number; rot: number; vr: number; pts: number[]; /** welches Asteroidenbild (Gestein; bei den Kha'ak Gestein mit lila Kristallen) */ v: number;
  /** Festigkeit (eigene Waffen tragen sie ab), Aufblitzen bei Treffern, Stöße eines M-Schiffs, Sperre nach einem Stoß */
  hp: number; max: number; flash: number; bumps: number; bumpCd: number;
  /** eigenes Bild statt Gestein (Schrott im spielbaren Anfang) */
  spr?: string;
}
/**
 * Festigkeit eines mittelgroßen Asteroiden (r 29): etwa eine Sekunde Dauerfeuer aus der Neutronen-Gatling einer Mamba
 * (zwei Rohre, Grundausstattung) – kleinere halten weniger, größere mehr
 */
const ROCK_HP = 2 * (WEAPONS.neutron.s.rate / TIME) * 6 * WEAPONS.neutron.s.dmg * DMG_SCALE;
const ROCK_R = 29;
interface Mine { x: number; y: number; vx: number; vy: number; armed: number; hp: number }
interface Card { id: string; name: string; desc: string; max: number }
/**
 * Zielbindung eines Turms: gewähltes Ziel, geglättete Zielgeschwindigkeit (für einen ruhigen Vorhalt), Zeit bis zur
 * nächsten Prüfung, ob ein Ziel passender zum Turmbefehl wäre
 */
interface TurretMem { tgt?: Enemy | EMissile | null; lvx?: number; lvy?: number; reT?: number; /** Zielbindung nach einem Wechsel, Takt der Neuprüfung (s) */ lock?: number; chk?: number }
/** Turm für die Zielwahl: Rohrrichtung, Schwenktempo (rad/s), Geschosstempo (0 = Strahl/Lanze), Feuerfreigabe (rad) */
interface TurretGun { a: number; turn: number; speed: number; tol: number }

/**
 * Texturen des Hives (KI-Bilder, nahtlos kachelbar): Wandgewebe, Boden, Aderkarten (zum Aufaddieren) und der Saum
 * entlang der Gangkanten. Werden erst geladen, wenn der Einsatz beginnt; bis dahin zeichnet der Hive ohne sie.
 */
const HIVE_TEX_URLS = { wand: hiveWandUrl, boden: hiveBodenUrl, adern: hiveAdernUrl, adernBoden: hiveAdernBodenUrl, saum: hiveSaumUrl, verwachsung: hiveVerwachsungUrl, wand2: hiveWand2Url, boden2: hiveBoden2Url, saum2: hiveSaum2Url, kernboden: hiveKernbodenUrl };
/** Abwechslung je Flug: welche Wand-, Boden- und Saumvariante dieser Hive trägt */
const hiveSel: { wand: 'wand' | 'wand2'; boden: 'boden' | 'boden2'; saum: 'saum' | 'saum2' } = { wand: 'wand', boden: 'boden', saum: 'saum' };
type HiveTexKey = keyof typeof HIVE_TEX_URLS;
const hiveTex: Partial<Record<HiveTexKey, HTMLImageElement>> = {};
/**
 * fertig zusammengesetzte Kacheln: Boden (aufgehellt, mit Adern) und Wand (mit Adern) – je Fläche nur ein Durchgang beim
 * Zeichnen statt mehrerer übereinander (die Grafikkarte des Handys schafft sonst bei dreifacher Pixeldichte die Fläche nicht)
 */
const hiveBaked: Partial<Record<'wand' | 'boden' | 'saum' | 'verwachsung' | 'adern' | 'adernRot' | 'glanz', HTMLCanvasElement>> = {};
function bakeHiveTex(): void {
  const wand = hiveTex[hiveSel.wand], boden = hiveTex[hiveSel.boden], { adern, adernBoden } = hiveTex;
  if (!wand || !boden || !adern || !adernBoden || hiveBaked.wand) return;
  // in Originalgröße (Grafikspeicher sparen); gezeichnet wird bilinear (Glättung „mittel“ im Hive), nie bikubisch
  const bake = (base: HTMLImageElement, add: [HTMLImageElement, number, number][]) => {
    const c = document.createElement('canvas'); c.width = base.width; c.height = base.height;
    const g = c.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(base, 0, 0, c.width, c.height);
    g.globalCompositeOperation = 'lighter';
    for (const [im, a, reps] of add) { g.globalAlpha = a; for (let x = 0; x < reps; x++) for (let y = 0; y < reps; y++) g.drawImage(im, (x * c.width) / reps, (y * c.height) / reps, c.width / reps, c.height / reps); }
    return c;
  };
  // Boden: die dunkle Membran ein zweites Mal aufaddiert, dazu schwach die vereinzelten Adern
  // die zweite Bodenvariante ist von sich aus heller: nur wenig aufhellen
  hiveBaked.boden = bake(boden, [[boden, hiveSel.boden === 'boden2' ? 0.1 : 0.8, 1], [adernBoden, 0.22, 1]]);
  // Wand: Gewebe mit dem dichten Adernetz
  hiveBaked.wand = bake(wand, [[adern, 0.3, 1]]);
  // Adern allein (zum Pochen im Lichtkreis) und rot umgefärbt (Unruhe), deckungsgleich zur Wandkachel
  const veins = (tint: string | null) => {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const g = c.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(adern, 0, 0, 1024, 1024);
    // nur multiplizieren: Schwarz bleibt Schwarz (wird aufaddiert), Lila wird Rot
    if (tint) { g.globalCompositeOperation = 'multiply'; g.fillStyle = tint; g.fillRect(0, 0, 1024, 1024); }
    return c;
  };
  hiveBaked.adern = veins(null);
  hiveBaked.adernRot = veins('#ff6070');
  // Glanz: nur die hellsten Stellen des Gewebes (nasse Grate), blass lila – leuchtet im Scheinwerfer auf
  const gc = document.createElement('canvas'); gc.width = gc.height = 1024;
  const gg = gc.getContext('2d', { willReadFrequently: true })!;
  gg.drawImage(wand, 0, 0, 1024, 1024);
  const id = gg.getImageData(0, 0, 1024, 1024), px = id.data;
  for (let i = 0; i < px.length; i += 4) {
    const l = Math.max(px[i], px[i + 1], px[i + 2]), a = Math.max(0, Math.min(1, (l - 95) / 90));
    px[i] = 235; px[i + 1] = 215; px[i + 2] = 255; px[i + 3] = Math.round(255 * a * a);
  }
  gg.putImageData(id, 0, 0);
  hiveBaked.glanz = gpuCopy(gc);
}
/** Verwachsung: Plattengewebe als runde Scheibe, die nach außen weich ausläuft (über der Stelle, an der der Schlauch zu ist) */
function bakeHiveSeal(): void {
  const im = hiveTex.verwachsung;
  if (!im || hiveBaked.verwachsung) return;
  const n = 1024, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(im, 0, 0, n, n);
  const f = g.createRadialGradient(n / 2, n / 2, n * 0.18, n / 2, n / 2, n / 2);
  f.addColorStop(0, 'rgba(0,0,0,0.9)'); f.addColorStop(0.35, 'rgba(0,0,0,0.75)'); f.addColorStop(0.7, 'rgba(0,0,0,0.3)'); f.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = f; g.fillRect(0, 0, n, n);
  hiveBaked.verwachsung = c;
}
/** Saum in Zielgröße (Höhe ≈ Saumhöhe × größter Zoom × 3 Bildpunkte je CSS-Pixel): kein Herunterrechnen je Bild */
function bakeHiveSaum(): void {
  const im = hiveTex[hiveSel.saum];
  if (!im || hiveBaked.saum) return;
  const h = Math.min(im.height, 440), w = Math.round((im.width * h) / im.height);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(im, 0, 0, w, h);
  // Unterseite weich ausblenden: der Saum geht ins Wandgewebe über, ohne sichtbare Kante (die Lippe liegt bei ~40 %)
  const fade = g.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.5, 'rgba(0,0,0,1)'); fade.addColorStop(0.8, 'rgba(0,0,0,0.35)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = fade; g.fillRect(0, 0, w, h);
  hiveBaked.saum = c;
}
/** Variante für diesen Flug wählen (v: 0–1 aus der Lage des Schlauchs); bei Wechsel neu zusammensetzen */
function selectHiveVariant(v: number): void {
  const next = { wand: v % 0.5 < 0.25 ? 'wand' : 'wand2', boden: v < 0.5 ? 'boden' : 'boden2', saum: (v * 7) % 1 < 0.5 ? 'saum' : 'saum2' } as typeof hiveSel;
  if (next.wand === hiveSel.wand && next.boden === hiveSel.boden && next.saum === hiveSel.saum) return;
  Object.assign(hiveSel, next);
  for (const k of ['wand', 'boden', 'saum', 'adern', 'adernRot', 'glanz'] as const) delete hiveBaked[k];
  hivePat = new WeakMap();
  if (typeof document !== 'undefined') { bakeHiveTex(); bakeHiveSaum(); }
}
/** Bilder, die je Gegner im Lauf des Kampfs vorkommen (samt Minen, Raketen und Frachtern): Auf sie wartet der Ladebalken */
const COMMON = 'mine-ki$|asteroid-stein-|split-rakete-ki$|pirat-rakete-ki$|frachter-m-ki$|split-drohne-ki$';
const SOON: Record<string, RegExp> = {
  pirate: new RegExp(`^(pirat-|${COMMON})`), xenon: new RegExp(`^(xenon-|${COMMON})`), heg: new RegExp(`^(heg-|${COMMON})`),
  khaak: new RegExp(`^(khaak-|asteroid-kristall|${COMMON})`), hive: new RegExp(`^(khaak-|hive-|asteroid-kristall|${COMMON})`),
};
const hiveAsked = new Set<HiveTexKey>();
function loadHiveTex(): void {
  if (typeof Image === 'undefined') return;
  for (const [k, u] of Object.entries(HIVE_TEX_URLS) as [HiveTexKey, string][]) {
    if (hiveAsked.has(k)) continue;
    hiveAsked.add(k);
    const im = track(new Image());
    want(im);
    im.onload = () => { hiveTex[k] = im; bakeHiveTex(); bakeHiveSaum(); bakeHiveSeal(); };
    im.src = u;
  }
}
/** Weltgröße einer Kachel (Spielpunkte) und Höhe des Saums */
const HIVE_TILE = { wand: 620, boden: 760, adern: 620, adernRot: 620, glanz: 620, kernboden: 760 }, HIVE_SAUM_H = 120;
type HivePatKey = 'wand' | 'boden' | 'adern' | 'adernRot' | 'glanz' | 'kernboden';
let hivePat = new WeakMap<CanvasRenderingContext2D, Partial<Record<HivePatKey, CanvasPattern | null>>>();
/** Kachelmuster in Weltkoordinaten (fest im Raum, unabhängig von Bewegung und Atmen der Wände) */
function hivePattern(ctx: CanvasRenderingContext2D, k: HivePatKey): CanvasPattern | null {
  const im = k === 'kernboden' ? hiveTex.kernboden : hiveBaked[k];
  if (!im) return null;
  let m = hivePat.get(ctx);
  if (!m) { m = {}; hivePat.set(ctx, m); }
  if (m[k] === undefined) {
    const pt = ctx.createPattern(im, 'repeat');
    pt?.setTransform(new DOMMatrix().scale(HIVE_TILE[k] / im.width));
    m[k] = pt;
  }
  return m[k] ?? null;
}
/**
 * Herz der Kernkammer mit Adernkranz (aufaddiert) als ein fertiges Bild (1300 Punkte ≙ 1536 px); einmal je Variante
 * zusammengesetzt, sobald beide Bilder geladen sind
 */
const hiveHeartCache = new Map<string, HTMLCanvasElement>();
/**
 * Kopie in eine gewöhnliche Zeichenfläche: Flächen, aus denen Pixel gelesen wurden, liegen im Hauptspeicher und würden
 * beim Zeichnen womöglich jedes Bild neu zur Grafikkarte geladen
 */
function gpuCopy(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  c.getContext('2d')!.drawImage(src, 0, 0);
  return c;
}
function hiveHeart(v: 'a' | 'b'): HTMLCanvasElement | null {
  const c0 = hiveHeartCache.get(v);
  if (c0) return c0;
  const heart = projectileSprite(`hive-herz-${v}`), crown = projectileSprite('hive-adernkranz');
  if (!heart || !crown || !heart.complete || !crown.complete) return null;
  const n = 1024, c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  g.translate(n / 2, n / 2);
  g.save(); g.rotate(0.4); g.globalAlpha = 0.6; g.drawImage(crown, -n / 2, -n / 2, n, n); g.restore();
  const hs = n * (760 / 1300);
  g.drawImage(heart, -hs / 2, -hs / 2, hs, hs);
  // eingeschlossenes Hintergrund-Schwarz zwischen den Adern (von außen nicht freigestellt) weich durchsichtig machen
  const id = g.getImageData(0, 0, n, n), px = id.data;
  for (let i = 0; i < px.length; i += 4) {
    const l = Math.max(px[i], px[i + 1], px[i + 2]);
    if (l < 34) px[i + 3] = Math.round(px[i + 3] * Math.max(0, (l - 10) / 24));
  }
  g.putImageData(id, 0, 0);
  const cp = gpuCopy(c);
  hiveHeartCache.set(v, cp);
  return cp;
}

/**
 * Scheinwerferkegel als fertiges, stufenloses Lichtbild (einmal berechnet): fällt zur Kegelmitte hin und mit der
 * Entfernung weich ab. Spitze links in der Mitte, Kegel zeigt nach rechts; Länge = Bildbreite. tint: Farbe des Dunstes
 * (sonst reine Deckkraft für die Dunkelmaske)
 */
const HIVE_CONE_HALF = 0.62, HIVE_CONE_W = 512, HIVE_CONE_H = Math.ceil(2 * HIVE_CONE_W * Math.sin(HIVE_CONE_HALF)) + 8;
const hiveCone = new Map<string, HTMLCanvasElement>();
function hiveConeSprite(tint: string | null): HTMLCanvasElement {
  const key = tint ?? 'mask';
  let c = hiveCone.get(key);
  if (c) return c;
  c = document.createElement('canvas'); c.width = HIVE_CONE_W; c.height = HIVE_CONE_H;
  const g = c.getContext('2d')!, id = g.createImageData(HIVE_CONE_W, HIVE_CONE_H), d = id.data, cy = HIVE_CONE_H / 2;
  const [r, gg, b, k] = tint ? (tint.match(/\w\w/g)!.map((h) => parseInt(h, 16)).concat([0.32]) as number[]) : [0, 0, 0, 1];
  for (let y = 0; y < HIVE_CONE_H; y++) for (let x = 0; x < HIVE_CONE_W; x++) {
    const dx = x + 0.5, dy = y + 0.5 - cy, dist = Math.hypot(dx, dy) / HIVE_CONE_W, ang = Math.abs(Math.atan2(dy, dx));
    if (dist >= 1 || ang >= HIVE_CONE_HALF) continue;
    // breite helle Mitte, weicher Rand; Reichweite fällt erst spät ab
    const fa = Math.pow(1 - Math.pow(ang / HIVE_CONE_HALF, 2), 1.3), fr = Math.pow(1 - dist, 0.75) * Math.min(1, (1 - dist) * 4);
    // Dunst: nahe am Schiff heller (Streulicht), weiter draußen dünner
    const a = tint ? fa * fr * (0.5 + 0.5 * (1 - dist)) : Math.min(1, fa * fr * 1.25);
    const i = (y * HIVE_CONE_W + x) * 4;
    d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = Math.round(255 * a * k);
  }
  g.putImageData(id, 0, 0);
  hiveCone.set(key, c);
  return c;
}
/** Bodenmuster mit Tiefenversatz: läuft beim Fliegen um 15 % langsamer mit als die Wände – der Boden liegt tiefer */
/**
 * Saum entlang einer Kante: ruft emit je Stück mit Anfang, Richtung, Normale ins Innere, Länge, Musterlage und Deckkraft.
 * byY: Musterlage nach der Höhe (Hauptwände – fest im Raum), sonst nach der Weglänge ab dem Anfang
 */
function saumWalk(pts: [number, number][], tw: number, cx: (x: number, y: number) => [number, number], skip: (x: number, y: number) => boolean, byY: boolean, fade: ((y: number) => number) | undefined,
  emit: (x0: number, y0: number, tx: number, ty: number, nx: number, ny: number, len: number, seg: number, al: number) => void): void {
  let u = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    if (len < 0.5) continue;
    const seg = byY ? ((y0 % tw) + tw) % tw : u; u += len;
    if (skip((x0 + x1) / 2, (y0 + y1) / 2)) continue;
    const al = fade ? fade((y0 + y1) / 2) : 1;
    if (al <= 0.02) continue;
    const tx = dx / len, ty = dy / len;
    // Normale ins Innere (zur Gangmitte)
    let nx = -ty, ny = tx;
    const [mx, my] = cx((x0 + x1) / 2, (y0 + y1) / 2);
    if ((mx - x0) * nx + (my - y0) * ny < 0) { nx = -nx; ny = -ny; }
    emit(x0, y0, tx, ty, nx, ny, len, seg, al);
  }
}
function hiveFloorPattern(ctx: CanvasRenderingContext2D, camX: number, camY: number): CanvasPattern | null {
  const pt = hivePattern(ctx, 'boden'), im = hiveBaked.boden;
  if (pt && im) pt.setTransform(new DOMMatrix().translate(camX * 0.15, camY * 0.15).scale(HIVE_TILE.boden / im.width));
  return pt;
}

/** Wirkdauer der Spezialfähigkeiten (s): Durchbrand (Waran), Nachbrenner, Waffenüberladung, Feuerleitung (Cobra) */
const SPEER_T = 8, SPRINT_T = 2.5, OD_T = 3, FL_T = 8;
/** Feuerleitung: Reichweite und Schwenktempo der Türme (Faktoren), Mehrschaden am markierten Ziel */
const FL_RANGE = 1.3, FL_TURN = 1.5, FL_MARK = 1.2;
/** Farbe je Spezialfähigkeit für Glutring und Auslöseblitz an der Taste */
const SPECIAL_GLOW: Record<string, string> = { speer: '#ff9a3c', sprint: '#ffb070', overdrive: '#ffd23a', feuerleitung: '#ffc04a', dash: '#9ffff0', salvo: '#ffb547', torpedo: '#ffd27a' };
/** Laserturm der Xenon: Reichweite, Aufladezeit, Brenndauer, Schaden pro Sekunde */
const LASER_LEN = 600 * RANGE_X, LASER_CHARGE = 0.9, LASER_FIRE = 0.55, LASER_DPS = 34;
/**
 * Kyon-Strahl des Kha’ak-Zerstörers (Großziel): brennt KYON_FIRE s statt LASER_FIRE und schwenkt dabei
 * langsam (KYON_SWEEP rad/s) dem Ziel nach – wer nur kurz ausweicht, wird eingeholt
 */
const KYON_FIRE = 1.7, KYON_SWEEP = 0.32;
/** Abschnitte einer Welle: Umgebung (Nebel kommt unabhängig dazu) */
type Section = 'none' | 'rocks' | 'mines' | 'nebel' | 'wracks' | 'anomalie';
/** Anomalie: Wirkradius, Kern; Schaden beim Hineingeraten (dein Schiff) und Schleuder-Tempo */
const ANOMALY_R = 1250, ANOMALY_CORE = 78, CORE_DMG = 18, CORE_FLING = 760;
/** Kettenblitz: Sprünge (M-Plätze +2, Karte +3 je Stufe), Sprungweite, Kegel für das erste Ziel (rad) */
/** Sprünge der Blitzwaffen: Grundwert plus einer je Bordkanone (Cobra 3, Drache 6) – wer mehr Kanonen aufgibt, bekommt
 * einen längeren Blitz */
const ZAP_JUMPS = 2, ZAP_HOP = 150, ZAP_CONE = 0.55;
/** Störblitz: Lähmung je Treffer (s) für S- und M-Schiffe; Schildverlust je Treffer bei L-Schiffen und Strukturen (Anteil) */
const EMP_STUN = 1.5, EMP_SHIELD = 0.15;
/** Sperre gegen Dauerlähmung: höchstens STUN_MAX s am Stück gelähmt (Ionenwolken verlängern sonst endlos), danach
 * STUN_LOCK s unempfindlich – die Bordelektrik fährt neu hoch und ist abgeschirmt */
const STUN_MAX = 3, STUN_LOCK = 2.5;
/** Störblitz bei L-Schiffen und Strukturen: ionisiert für diese Zeit, nimmt so viel mehr Schaden */
const ION_VULN = 1.25;
/** Störblitz: Ionenstoß (Anfangstempo vom Schiff weg; bremst binnen einer Sekunde, ≈ 150 Punkte Weg) und Ionenwolke am Einschlag (Radius, Dauer) */
const EMP_KNOCK = 750, ION_R = 55, ION_T = 2.5;
/** Störblitz: Radius der Sicherheitsblase – nur darin stößt der Blitz Gegner weg */
const EMP_BUBBLE = 400;
/** Störblitz-Überladung: ein Treffer auf ein schon gelähmtes Ziel macht diesen Anteil des Kettenblitz-Schadens (Späher Stufe 1: 4 Treffer) */
const EMP_OVERLOAD = 0.25;
/** Störblitz: mehr Sprünge und weitere Sprünge als der Kettenblitz (Sicherheitsblase); gelähmte Ziele nehmen mehr Schaden */
const EMP_JUMPS = 5, EMP_HOP = 190, EMP_VULN = 1.5;
/** Flakturm (eigen): Zünder-Abstand, Wirkradius der Sprengwolke */
const PFLAK_FUSE = 16, PFLAK_R = 62;
/** Wirkung von Kettenblitz und Flak nach Schiffsklasse des Ziels (S = voll; Türme und Großkampfschiffe kaum) */
const SWARM_K: Record<'S' | 'M' | 'L', number> = { S: 1, M: 0.3, L: 0.1 };
/** Flak gegen größere Ziele: weniger stark abgeschwächt als der Kettenblitz (Splitter treffen auch große Rümpfe) */
const FLAK_K: Record<'S' | 'M' | 'L', number> = { S: 1, M: 0.5, L: 0.4 };
/**
 * Reichweite der Kyon-Strahlen: Zerstörer 30 % weiter als der Xenon-Laser, das größere Brutschiff 55 % weiter. Das
 * Brutschiff hat nur zwei Kyon-Türme statt vier – jeder brennt doppelt so stark, zusammen also wie der Zerstörer
 */
const KYON_LEN_Z = LASER_LEN * 1.3, KYON_LEN_B = LASER_LEN * 1.55, KYON_BROOD_DMG = 2;
/** Brutkapseln am Brutschiff: Hülle und Schild mal so viel wie ein gewöhnlicher Turm */
const BROOD_POD_HP = 2.2;
/**
 * Brutkammer des Kha'ak-Brutschiffs: ein Strom aus Spähern. Takt je Kammer (Stufe 1 … 5) und Obergrenze der eigenen Brut
 * im Feld (Stufe 1 … 5; mit einem Großkampfschiff als eigenem Schiff anderthalbfach) – wer die Kammern nicht schnell
 * zerstört, hat bald einen ganzen Schwarm am Hals
 */
const BROOD_EVERY = [0.45, 0.38, 0.3, 0.24, 0.18], BROOD_CAP = [40, 55, 70, 85, 100];
/** Länge eines Laser- bzw. Kyon-Strahls */
const beamLen = (e: { beamLen?: number }) => e.beamLen ?? LASER_LEN;
/**
 * Reichweite gegnerischer Geschütztürme (Großkampfschiffe, Nester, Frachter): Kanonen- und Plasmatürme – deutlich
 * weiter als die Bordwaffen der Jäger, damit Großziele nicht gefahrlos aus sicherer Entfernung beschossen werden
 */
const TURRET_RANGE = 520, PLASMA_RANGE = 560;
/**
 * Gegnerische Türme (Großkampfschiffe, Fregatten, Plattformen) stärker: deutlich höhere Feuerrate (mehr zu sehen), etwas
 * mehr Schaden je Treffer; die Hülle steht in SPEC.turret
 */
const TURRET_RATE = 1.6, TURRET_DMG = 1.15;
/**
 * Flak des Piratenträgers: Annäherungszünder (zündet FLAK_FUSE vor dem Ziel), Splitterwirkung im Umkreis FLAK_R, zum
 * Rand hin schwächer; je Granate FLAK_DMG Turmtreffer. Früher 4 nur als Direkttreffer – mit Zünder trifft fast jede
 * Granate, daher je Treffer weniger. Abgestimmt mit dem Autopiloten (je 14 Runden): Stufe 2 Grundausrüstung gewinnt
 * wie vorher 12 von 14, Stufe 3 Spitzenausrüstung 12 statt 14 – die Flak ist spürbar stärker, aber nicht übermächtig.
 * FLAK_FX: Größe der Sprengwolke (Optik)
 */
const FLAK_FUSE = 14, FLAK_R = 46, FLAK_DMG = 2.8, FLAK_FX = 62;
/**
 * Torpedo des Dragon (Spezialfähigkeit): schwerer Lenkflugkörper. Schaden TORPEDO_DMG × Grundschaden (vorher 14 als
 * ungelenkter Schuss geradeaus, jetzt deutlich mehr und er trifft); gegen Boote und Großziele stärker, Druckwelle
 * im Umkreis. Träge Lenkung: wendige Jäger können ausweichen.
 */
const TORPEDO_DMG = 30;
const TORPEDO: MissileDef = { name: 'Torpedo', role: 'Spezialfähigkeit', desc: '', dmg: 1, v: 360, acc: 520, turn: 1.6, life: 6, slots: 0, lock: 'big', vs: { S: 0.8, M: 1.3, L: 1.6 }, splash: [110, 0.55], color: '#ffd27a', size: 44 };

/** Drehrate je Gegnerart (rad/s): Jäger wendig, Kanonenboote träge – wer sie umkreist, ist vor ihren Kanonen sicher */
const TURN: Record<EKind, number> = { jaeger: 2.4, kanone: 0.8, rakete: 1, schild: 1.6, n: 3, m: 2.2, xs: 1.6, p: 0.55, boss: 0.45, turret: 0, ks: 3.2, kj: 2.6, ka: 2.8, kk: 0.9, cargo: 0.6 };
/** Geschossgeschwindigkeit der Bordkanonen je Gegnerart (für den Vorhalt) */
/**
 * Raketenboot: zielt erst sichtbar (Ziellinie, auf Schutzziele RB_LOCK s, auf dich RB_LOCK_P s), dann Salve aus RB_SALVO
 * leichten Raketen mit je RB_DMG Schaden; Treffer am Boot stören die Zielerfassung. Nachladen RB_CD s.
 */
/**
 * Neutronen-Gatling auf dem Frachter: dichter Strom (cd s je Schuss, dmg Schaden), nach mag Schuss reload s
 * nachladen – im Mittel so viel Wirkung wie die früheren Einzelschüsse; Sockeldurchmesser size
 */
const F_GAT = { cd: 0.1, dmg: 0.55, mag: 30, reload: 2, size: 10 };
/** Weicher Lichtschein eines Geschosses (je Farbe einmal erzeugt): heller Kern, sanft auslaufend */
const GLOW = new Map<string, HTMLCanvasElement>();
function glowSprite(color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  let c = GLOW.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, rgba(color, 0.9));
  gr.addColorStop(0.18, rgba(color, 0.5));
  gr.addColorStop(0.45, rgba(color, 0.16));
  gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  GLOW.set(color, c);
  return c;
}
/**
 * Verkohlte Fassung eines Schiffsbilds (einmal je Bild berechnet): dunkel, rötlich-braun – wird beim Sterben und auf den
 * Bruchstücken darübergeblendet, statt jedes Bild einen Bildfilter zu rechnen (auf dem Handy teuer)
 */
const CHARRED = new WeakMap<HTMLImageElement | HTMLCanvasElement, HTMLCanvasElement>();
const bildBreite = (img: HTMLImageElement | HTMLCanvasElement): number => ('naturalWidth' in img ? (img.complete ? img.naturalWidth : 0) : img.width);
function charred(img: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement | null {
  let c = CHARRED.get(img);
  if (c) return c;
  if (!bildBreite(img) || typeof document === 'undefined') return null;
  c = document.createElement('canvas');
  c.width = bildBreite(img); c.height = 'naturalHeight' in img ? img.naturalHeight : img.height;
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(24,11,6,0.66)';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(150,42,8,0.16)';
  g.fillRect(0, 0, c.width, c.height);
  CHARRED.set(img, c);
  return c;
}
/**
 * Weicher Lichtpunkt als fertiges Bild (je Farbverlauf einmal berechnet, 256 px), Deckkraft über alpha. Ersetzt Verläufe,
 * die sonst jedes Bild neu angelegt würden: WebKit (iPhone/iPad) reicht jeden an seinen Grafikprozess weiter und gibt
 * ihn erst bei der Speicherbereinigung frei – über Minuten staut sich das bis zum Stillstand.
 * stops: [Lage 0–1, CSS-Farbe mit voller Deckkraft des Verlaufs]
 */
const DOTS = new Map<string, HTMLCanvasElement>();
function softDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, stops: readonly (readonly [number, string])[], alpha = 1): void {
  if (alpha <= 0.002 || r <= 0 || typeof document === 'undefined') return;
  const key = stops.map((q) => q.join(' ')).join('|');
  let c = DOTS.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!, gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    for (const [o, col] of stops) gr.addColorStop(o, col);
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    DOTS.set(key, c);
  }
  const ga = ctx.globalAlpha;
  ctx.globalAlpha = ga * Math.min(1, alpha);
  ctx.drawImage(c, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = ga;
}
/** Bruchstück eines Rumpfs: Querscheibe zwischen zwei Bruchlinien (Bildanteile ab Mitte), bei Bedarf längs geteilt */
interface HullCut { slab: [number, number][]; half: [number, number][] | null; v0: number; v1: number; side: number }
/** gezackte Bruchlinie quer durchs Bild auf Höhe y (Anteil ab Mitte), geneigt um tilt; gleicher seed = gleiche Linie */
function zigzag(y: number, tilt: number, seed: number): [number, number][] {
  return Array.from({ length: 25 }, (_, k): [number, number] => { const h = Math.sin((k + 1) * 127.1 + seed * 311.7) * 43758.5453, n = h - Math.floor(h); return [-0.5 + k / 24, y + tilt * (k / 24 - 0.5) + (n - 0.5) * (k % 2 ? 0.045 : 0.018)]; });
}
/** Verlauf von Farbe a (voll) nach Farbe b (durchsichtig), Hex-Farben */
const dotAB = (a: string, b: string): [number, string][] => [[0, rgba(a, 1)], [1, rgba(b, 0)]];
/** Nebel: Sichtweite um dein Schiff und um jedes Schutzziel (Spielpunkte) */
const FOG_SEE = 460, FOG_WARD = 280;
const RB_SALVO = 6, RB_DMG = 6, RB_LOCK = 2.2, RB_LOCK_P = 0.9, RB_CD = 5.5;
/** Vereinzelte Lenkraketen anderer Gegner (wie die eigenen Kampfschiffe): Abstand zwischen zwei Abschüssen, Raketen je Abschuss */
const SIDE_MSL: Partial<Record<EKind, { cd: number; n: number }>> = { jaeger: { cd: 17, n: 1 }, kanone: { cd: 11, n: 2 }, m: { cd: 14, n: 1 }, p: { cd: 10, n: 2 } };
/** Raketenwarnung: ab dieser Entfernung meldet sich eine anfliegende Rakete */
const MSL_WARN_R = 650;
/**
 * Schadensbremse für Schutzziele: je Sekunde füllt sich ein Vorrat von WARD_RATE der Hülle (höchstens WARD_CAP); was
 * darüber hinaus einschlägt, wirkt nur zu WARD_OVER. Gebündelte Angriffe bleiben gefährlich, lassen aber Zeit zum Eingreifen.
 */
const WARD_RATE = 0.03, WARD_CAP = 0.1, WARD_OVER = 0.35;
/** Frachter auf der Flucht im spielbaren Anfang: Schadensfaktor (gemessen: ohne Zutun verloren, mit Geleit gerettet) */
const KARRAK_DMG = 4.5;
const SHOT_V: Partial<Record<EKind, number>> = { jaeger: 300, kanone: 240, n: 340, m: 430, rakete: 150, ks: 360, kj: 2000, ka: 2000, kk: 2000 };
/** Bis zu dieser Entfernung lassen sich Gegner vom Jäger abfangen (danach kämpfen sie mit ihm statt mit dem Frachter) */
const AGGRO = 380;
/** Karte: Breite, Länge je Streckenabschnitt, Rand oben/unten */
/**
 * Kampfkarte: Breite (bisher 2 600, jetzt deutlich größer) und Abstand der Route zum Rand; LEG ist die Strecke, die
 * der Frachter je Welle fliegt (bleibt, damit Einsätze nicht länger dauern). Sehr lange Schiffe (Träger im X4-Maßstab)
 * bekommen eine noch größere Karte: mindestens 2,2-mal ihre Länge.
 */
const MAP_W = 9000, LEG = 900, MAP_PAD = 520;
/** Frachter-Tempo auf seiner Route */
const F_SPEED = 24;
/** Hülle eines Frachters, der Station (Einsatz „Station verteidigen“) und Abstand der Konvoi-Frachter quer zur Route */
const F_MAX = 400, STATION_MAX = 1000, KONVOI_GAP = 560, BERGER_MAX = 800;
/** Station: Bildgröße, Trefferradius, Lage der sechs Turmsockel (Anteil der Bildgröße), Hülle eines Stationsturms */
/** Versetztes Feuern: Anteil der Feuerrate gegenüber der gebündelten Salve (Speicher lädt je Einzelschuss) */
const STAGGER_RATE = 0.7;
/** Tasten anordnen: verschiebbare Tasten bzw. Gruppen, Größenbereich, Speicher (je Ausrichtung) */
type LayoutId = 'fire' | 'missile' | 'special' | 'feuer' | 'zoom' | 'radar' | 'orders' | 'vorrat' | 'halten';
/** Ausdehnung um den Anker (links, oben, rechts, unten) in Grundgröße – für Rand und Rahmen */
type LayExt = [number, number, number, number];
type LayoutEntry = { dx: number; dy: number; s: number };
/** Anordnen: Anker (verschoben) und Rahmen x0, y0, x1, y1 */
/** Sticks im Editor: lassen sich nicht verschieben (sie erscheinen, wo der Daumen aufsetzt), aber einstellen */
type StickSel = 'stickL' | 'stickR';
type LaySel = LayoutId | StickSel;
type LayItem = { id: LaySel; name: string; a: [number, number]; b: [number, number, number, number] };
const isStickSel = (id: LaySel | null): id is StickSel => id === 'stickL' || id === 'stickR';
/** Feuerart: Beschriftung unter dem Knopf; Zoom: Sicht- und Minus-Knopf links vom Plus, Beschriftung darunter */
const FEUER_EXT: LayExt = [38, 18, 38, 38], ZOOM_EXT: LayExt = [116, 15, 17, 38];
const LAY_KEY = 'x4-sektorbau-tasten', LAY_MIN = 0.7, LAY_MAX = 1.6;
let layCache: { hoch: Partial<Record<LayoutId, LayoutEntry>>; quer: Partial<Record<LayoutId, LayoutEntry>> } | null = null;
function layAll(): NonNullable<typeof layCache> {
  if (layCache) return layCache;
  try { layCache = { hoch: {}, quer: {}, ...JSON.parse(globalThis.localStorage?.getItem(LAY_KEY) ?? '{}') }; } catch { layCache = { hoch: {}, quer: {} }; }
  return layCache!;
}
function layoutOf(quer: boolean): Partial<Record<LayoutId, LayoutEntry>> { return layAll()[quer ? 'quer' : 'hoch']; }
function layoutSave(): void { try { globalThis.localStorage?.setItem(LAY_KEY, JSON.stringify(layAll())); } catch { /* Speicher nicht verfügbar */ } }
function setLayout(quer: boolean, id: LayoutId, v: Partial<LayoutEntry> | null): void {
  const m = layoutOf(quer);
  if (v === null) delete m[id];
  else m[id] = { dx: 0, dy: 0, s: 1, ...m[id], ...v };
  layoutSave();
}
function resetLayout(quer: boolean): void { layAll()[quer ? 'quer' : 'hoch'] = {}; layoutSave(); }
/** Tests: gemerkte Anordnung neu lesen */
export function resetLayoutCache(): void { layCache = null; }

const STATION_SIZE = 230, STATION_R = 86, STATION_TUR = 0.37, STATION_TUR_HP = 60;
/** Flucht: Sekunden, bis der Sprungantrieb geladen ist (Stufe 1); Bergung: Container im Feld und nötig für den Erfolg */
const FLUCHT_T = 150, CRATES = 8, CRATES_MIN = 4;
/** Schleppseil des Traktorstrahls (Länge) und Reichweite zum Ankoppeln bzw. Abliefern */
const TOW_LEN = 46, TOW_GRAB = 40, TOW_DROP = 110;
/** Überfall: Piratenfrachter im Konvoi; Nest: Brutöffnungen um den Kern */
const CARGO_N = 3, NEST_OPEN = 5;
/**
 * Nester aus KI-Bildern (je 1024 px), alle Angaben in Bildpunkten zur Kernmitte; NEST_SCALE rechnet in Spielpunkte um.
 * Xenon: Kern, links und rechts je ein Brutmodul mit zwei Öffnungen, unten eines mit einer – die Steckverbindungen
 * (an den Bildrändern ausgemessen) stoßen genau aneinander. Kha'ak: Kristallkern mit fünf Brutmodulen (je eine Öffnung)
 * in etwas Abstand, verbunden durch lila Blitze vom Anschluss am Kern (from) zum Anschluss am Modul (to).
 */
const NEST_SCALE = 0.17;
interface NestMod { name: string; x: number; y: number; opens: [number, number][]; link?: { from: [number, number]; to: [number, number] } }
interface NestLayout { core: string; mods: NestMod[]; lasers: [number, number][]; glow: string }
const NEST_LAYOUT: Record<'xenon' | 'khaak', NestLayout> = {
  xenon: {
    core: 'xenon-nest-kern-ki', glow: '255,59,74',
    mods: [
      { name: 'xenon-nest-links-ki', x: -900, y: -4, opens: [[-836, -116], [-836, 106]] },
      { name: 'xenon-nest-rechts-ki', x: 903, y: -3, opens: [[840, -115], [840, 106]] },
      { name: 'xenon-nest-unten-ki', x: 0, y: 997, opens: [[0, 844]] },
    ],
    // Strahltürme auf den oberen Seitenkapseln des Kerns
    lasers: [[-267, -283], [268, -283]],
  },
  khaak: {
    core: 'khaak-nest-kern-ki', glow: '180,92,255',
    mods: [
      { name: 'khaak-nest-obenlinks-ki', x: -835, y: -330, opens: [[-646, -193]], link: { from: [-187, -42], to: [-357, -187] } },
      { name: 'khaak-nest-obenrechts-ki', x: 840, y: -328, opens: [[659, -191]], link: { from: [187, -42], to: [357, -187] } },
      { name: 'khaak-nest-untenlinks-ki', x: -830, y: 325, opens: [[-626, 303]], link: { from: [-163, 223], to: [-333, 308] } },
      { name: 'khaak-nest-untenrechts-ki', x: 820, y: 330, opens: [[639, 324]], link: { from: [163, 223], to: [333, 308] } },
      { name: 'khaak-nest-unten-ki', x: 0, y: 1175, opens: [[0, 998]], link: { from: [0, 500], to: [0, 670] } },
    ],
    // Kyon-Türme am Fuß der Kristallkrone
    lasers: [[-92, -212], [92, -212]],
  },
};
/** Zielhilfe: liegt der Vorhaltepunkt so nah vor der Nase (rad), gehen die Schüsse genau dorthin */
/** Trägheit: Beschleunigung (× Höchsttempo pro Sekunde), Abbremsen der Drift pro Sekunde, Joystick-Bereich nur zum Drehen */
const ACCEL = 2.4;
const DRIFT_DAMP = 0.35;
const TURN_ONLY = 0.35;

/**
 * Turmbefehle: welche Gegnerklasse die Türme zuerst angreifen (alle = das nächste Ziel); struktur = feste Ziele:
 * Geschütztürme, Bauteile großer Schiffe, Nester, Brutkammern, Turmplattformen
 */
export type TurretOrder = 'alle' | 'S' | 'M' | 'L' | 'struktur';
/** Befehlsknopf: alle M- bzw. L-Türme, beim Träger je Feuergruppe (g0 … g10), w = Staffel */
type OrderKey = 'm' | 'l' | 'w' | `g${number}`;

/**
 * Eigenes Begleitschiff (Staffel): beim Träger im Hangar (dock), startet über das Flugdeck (out), kämpft (fly), fliegt
 * beschädigt oder auf Befehl heim (home) und landet (in); sonst als Flügelmann. Werte wie das Schiff im Minispiel.
 */
interface Wing {
  id: number; ship: ShipId; def: ShipDef; w: GameGun;
  x: number; y: number; vx: number; vy: number; a: number;
  hp: number; max: number; sh: number; shMax: number;
  cd: number; mag: number; flash: number;
  state: 'dock' | 'out' | 'fly' | 'home' | 'in' | 'dead';
  /** Lauf auf dem Landeweg (0 … 1) und Bucht */
  t: number; bay: number;
  /** Ziel und wie lange es schon verfolgt wird */
  tgt: Enemy | null; tgtT: number; slot: number;
  /**
   * Angriff (Jäger): Anflug – Durchziehen am Ziel vorbei – Ausholen zu einem Punkt (ex, ey) – neuer Anflug; side wählt die
   * Seite, nach der abgedreht wird. Korvetten halten stattdessen Abstand. hitT: kurz nach einem Treffer (Abdrehen)
   */
  phase: 'run' | 'pass' | 'extend'; phT: number; ex: number; ey: number; side: 1 | -1; hitT: number;
  /** Ausrüstung aus dem Hangar: Bordwaffe, Türme (M-Schiffe) samt Turmart, Raketen (Lager, Nachladezeit) */
  wType: WeaponId; tType: TurretId; tw: GameGun | null; tur: ({ cd: number; a: number; mag: number } & TurretMem)[];
  mDef: MissileDef | null; mCd: number; ammo: number;
  /**
   * Eigenart des Piloten (fest je Schiff): Anflugwinkel neben der Ideallinie (rad), wie weit er aushölt, wie lange er
   * durchzieht, Tempo und Wendigkeit (Faktor), wie viel Abstand er zu anderen hält
   */
  pers: { off: number; far: number; pass: number; sp: number; turn: number; sep: number };
  /** Raketen leer: zurück zum Träger, im Hangar nachladen (Sekunden seit dem Andocken) */
  rearm?: boolean; dockT?: number;
  /** Leuchtschweif im Manöver (letzte Orte) und Zeit bis zum nächsten Punkt */
  tr?: Pt[]; trT?: number;
}
/**
 * Laufendes Manöver der Staffel: Bahnen (Punkte im Abstand 20), Gegner im Kessel bzw. Sturmziel, je Begleiter Bahn, Platz,
 * Fortschritt und Winkel; go: Kessel geschlossen, Zugriff läuft
 */
interface Maneuver {
  kind: 'bahn' | 'zange' | 'kessel' | 'ring' | 'sturm'; paths: Pt[][]; set: Enemy[]; tgt?: Enemy; ward?: Ward; t: number; go: boolean; R: number;
  at: Map<number, { p: number; k: number; s: number; a: number; done: boolean }>; last?: [number, number];
}
/** Nachladen der Raketen im Hangar (s) */
const WING_REARM = 5;
/** feste Zufallszahl 0 … 1 je Begleiter und Merkmal (verschiebt den Zufall des Kampfs nicht) */
const persRnd = (k: number, f: number) => { const x = Math.sin(k * 127.1 + f * 311.7) * 43758.5453; return x - Math.floor(x); };
/**
 * Turmsockel des Xenon K, gemessen im Bild (1 254 px, Bug oben) und umgerechnet auf Punkte bei Bildgröße 160
 * (Trefferradius 34 × Bildmaßstab 4,7; im Kampf × Größenfaktor)
 */
const XENON_K_MOUNTS: [number, number, 'laser' | 'plasma' | 'm'][] = ([
  [439, 380, 'plasma'], [801, 380, 'plasma'], [440, 707, 'plasma'], [802, 708, 'plasma'],
  [497, 213, 'plasma'], [750, 213, 'plasma'], [462, 896, 'plasma'], [780, 897, 'plasma'],
  [400, 247, 'm'], [843, 250, 'm'], [310, 372, 'm'], [938, 372, 'm'], [282, 548, 'm'], [973, 548, 'm'],
  [290, 708, 'm'], [962, 708, 'm'], [355, 890, 'm'], [898, 892, 'm'], [627, 370, 'm'], [627, 525, 'm'], [627, 690, 'm'], [627, 860, 'm'],
] as const).map(([x, y, w]) => [(x / 1254 - 0.5) * 159.8, (y / 1254 - 0.5) * 159.8, w]);
/** Piratenträger: Ringsockel der sechs Flaktürme (Bild 1 254 px → Punkte bei Bildgröße 160), vordere Paare zuerst */
const PIRATE_CARRIER_MOUNTS: [number, number, 'flak'][] = ([[532, 346], [750, 345], [531, 563], [749, 562], [532, 784], [748, 783]] as const)
  .map(([x, y]) => [(x / 1254 - 0.5) * 159.8, (y / 1254 - 0.5) * 159.8, 'flak']);
/** Startbahn des Piratenträgers: Heckende (Startpunkt der Jäger); die Bahn ist im X4-Maßstab gut 100 Punkte breit */
const CARRIER_RUNWAY: [number, number] = [(442 / 1254 - 0.5) * 159.8, (1000 / 1254 - 0.5) * 159.8];
/** Xenon P: zwei Sockel auf dem Rückgrat (Bild 88 Punkte bei Trefferradius 22) */
const XENON_P_MOUNTS: [number, number][] = [[(625 / 1254 - 0.5) * 88, (465 / 1254 - 0.5) * 88], [(625 / 1254 - 0.5) * 88, (630 / 1254 - 0.5) * 88]];
/** Landeweg: von außen aufs Deck, dann unter den Rumpf (Sekunden je Abschnitt) */
const BAY_T1 = 0.9, BAY_T2 = 1.1;
/** Start: ab diesem Anteil der Startzeit zieht das Katapult (davor rollen und kurz halten) */
const CAT_T0 = 0.6;
/** Reparatur im Hangar: von 0 auf voll in so vielen Sekunden */
const WING_REPAIR = 14;
/**
 * Hegemonie (neue Fraktion, Arbeitsname) – Zerstörer: Bild 793 × 1 983 px (Bug oben, Rumpf 1 976 px), etwa 950 m lang
 * (aus den M-Sockeln: gleich groß wie die der Klapperschlange). Sockel gemessen im Bild: 3 XL auf der Mittelachse,
 * 6 L an den Seiten, 10 M in fünf Paaren. Bestückt: M Zwillingsgeschütze, L Zwillingskanonen, XL Drillingstürme.
 */
const HEG_Z_M: [number, number][] = [[307, 233], [484, 233], [282, 327], [512, 327], [221, 538], [571, 538], [300, 1203], [490, 1203], [214, 1286], [579, 1286]];
export const HEG_Z_L: [number, number][] = [[193, 623], [598, 623], [183, 745], [611, 745], [183, 867], [611, 867]];
export const HEG_Z_XL: [number, number][] = [[396, 418], [396, 682], [396, 1330]];
type HegKind = 'z' | 'f' | 'k' | 'c';
type HegBow = { muz: [number, number][]; gap: number; burst?: number; pause: number; v: number; dmg: number; range: number; cone: number; spread: number; color: string; w: number; flash: number };
/**
 * Schiffe der Hegemonie (Bildmaße, Rumpflänge im Bild, Länge in m, Sockel, Bugwaffen; vorläufige Werte):
 * - Zerstörer 950 m: 10 M, 6 L, 3 XL
 * - Fregatte 420 m (L-Sockel so groß wie beim Zerstörer): 4 M, 2 L, dazu zwei L-Gatlings fest im Bug (Feuerstöße)
 * - Korvette 150 m: 4 M, dazu vier Bugkanonen mit mittlerem Tempo
 * mD: Durchmesser der M-Sockel in m (Turm so groß wie sein Sockel); hp, sh: Anteil am Bosswert
 */
const HEG_SHIPS: Record<HegKind, { model: 'heg' | 'heg-f' | 'heg-k' | 'heg-c'; w: number; h: number; hull: number; len: number; M: [number, number][]; L: [number, number][]; XL: [number, number][]; mD: number; hp: number; sh: number; bow?: HegBow }> = {
  z: { model: 'heg', w: 793, h: 1983, hull: 1976, len: 950, M: HEG_Z_M, L: HEG_Z_L, XL: HEG_Z_XL, mD: (36 / 1976) * 950, hp: 1.5, sh: 0.6 },
  f: {
    model: 'heg-f', w: 793, h: 1983, hull: 1889, len: 420, M: [[256, 555], [535, 556], [247, 1313], [546, 1313]], L: [[206, 1007], [589, 1007]], XL: [], mD: (70 / 1889) * 420, hp: 0.6, sh: 0.4,
    bow: { muz: [[266, 40], [527, 40]], gap: 0.07, burst: 24, pause: 2.2, v: 650, dmg: 1.6, range: 900, cone: 0.35, spread: 0.07, color: '#ffcf6a', w: 2, flash: 9 },
  },
  k: {
    model: 'heg-k', w: 763, h: 2060, hull: 1967, len: 150, M: [[270, 720], [493, 720], [208, 1408], [552, 1408]], L: [], XL: [], mD: (175 / 1967) * 150, hp: 0.25, sh: 0.25,
    bow: { muz: [[270, 280], [460, 280], [305, 280], [494, 280]], gap: 0.3, pause: 0, v: 520, dmg: 3.5, range: 750, cone: 0.3, spread: 0.04, color: '#ffb46a', w: 2.4, flash: 7 },
  },
  // Träger ≈ 1 050 m (Bild 793 × 1 983, Rumpf y 6 … 1 954): nur leichte Flak – acht M-Zwillingsgeschütze auf den kleinen Sockeln
  c: {
    model: 'heg-c', w: 793, h: 1983, hull: 1948, len: 1050, M: [[253, 300], [540, 300], [158, 518], [633, 518], [153, 955], [640, 955], [158, 1485], [636, 1485]], L: [], XL: [], mD: (40 / 1948) * 1050, hp: 1.3, sh: 0.6,
  },
};
/** Start- und Landebuchten des Trägers im Bild (je zwei an jeder Seite, öffnen nach außen) */
const HEG_BAYS: [number, number][] = [[160, 683], [630, 683], [152, 1185], [640, 1185]];
/** Träger: Auffüllen einer heimgekehrten Jägerstaffel, Aufmunitionieren der Bomber, Ersatz einer vernichteten Staffel (s) */
/** Tempo von Korvette und Fregatte der Hegemonie gegenüber dem Boss-Grundwert (45) */
const HEG_K_SPEED = 2.4, HEG_F_SPEED = 1.6;
const CARRIER_REFIT = 20, CARRIER_REARM = 15, CARRIER_REBUILD = 45;
/** Chance je Welle ab Welle 2, dass ein Träger auftaucht (höchstens einer je Runde); vorläufig */
const CARRIER_CHANCE = 0.5;
/**
 * Schwerer Bomber (S, ≈ 45 m; Bild 1 024 × 1 536, Rumpf 99 % der Höhe): robust (Hülle ×HB_HP), kräftige Beschleunigung, träge
 * Kurven. Staffeln zu 3 oder 6 (Dreieck); je Anflug stößt jeder Bomber genau einen Torpedo aus, Vorrat HB_TORPS. Zwei leichte
 * Bugkanonen (Mündungen ±6,5 % seitlich, 33 % vor der Mitte), kein Heckgeschütz. Torpedo aus der Mitte der Ladeklappen (2 % vor
 * der Mitte). Werte vorläufig.
 */
const HB_SCALE = 3.6, HB_FILL = 0.99, HB_LEN = 45, HB_LAT = 0.065, HB_FWD = 0.33, HB_BAY = 0.02;
const HB_HP = 6, HB_SH = 3, HB_TORPS = 4, HB_SPEED = 0.85, HB_TURN = 1.0, HB_GAP = 0.28, HB_DMG = 1.6, HB_GUN_RANGE = 380;
/**
 * Torpedo (≈ 13 m – so lang wie die Ladeklappen des Bombers, 14,3 m): Ausstoß nach unten (TORP_DROP s antriebslos), dann
 * Zündung; beschleunigt bis TORP_V und lenkt mit TORP_TURN rad/s. Schaden je Größe des Getroffenen (TORP_CLS). Abschießbar.
 */
const TORP_LEN = 13, TORP_DROP = 0.6, TORP_V = 400, TORP_ACC = 280, TORP_TURN = 0.85, TORP_DMG = 160, TORP_HP = 120, TORP_RANGE_M = 1500;
/** Zeitlupe beim Zielen mit dem Torpedo der Dragon (s echte Zeit, Spiel auf ein Viertel verlangsamt) */
const TORP_SLOW = 3;
const TORP_CLS: Record<'S' | 'M' | 'L' | 'XL', number> = { S: 0.3, M: 0.5, L: 1, XL: 1 };
/** Torpedoschaden je Stufe (flacher als bei den Turmtreffern: auch auf Stufe 1 spürbar) */
const TORP_LEVEL = [0.6, 0.75, 0.9, 1, 1.1];
/**
 * Hegemonie-Jäger (S, ≈ 30 m; Bild 1 122 × 1 402, quadratisch 1 402, Schiff 88 % der Bildhöhe): zwei Laser-Repeater im Bug
 * (Mündungen ±6,3 % seitlich, 40 % vor der Mitte), sehr hohe Feuerrate wie ein schnelles MG – abwechselnd links/rechts alle
 * HJ_GAP s, leichte Geschosse. Fliegen nur in Staffeln als sauberes Dreieck (6, 10 oder 15 Jäger): der Staffelführer
 * fliegt den Angriff (Anflug – Durchziehen – Ausholen), alle halten ihren Platz und feuern gebündelt auf dasselbe Ziel.
 * Fällt der Führer, übernimmt der nächste. Werte vorläufig.
 */
/** Anzeigenamen der Hegemonie-Schiffe */
const HEG_NAME: Record<HegKind, string> = { z: 'Zerstörer', f: 'Fregatte', k: 'Korvette', c: 'Träger' };
const HJ_SCALE = 3.6, HJ_FILL = 0.88, HJ_LEN = 30, HJ_LAT = 0.063, HJ_FWD = 0.4;
const HJ_GAP = 0.06, HJ_V = 650, HJ_DMG = 0.7, HJ_RANGE = 430, HJ_CONE = 0.2, HJ_BREAK = 200, HJ_TURN = 1.7, HJ_SPEED = 1.1;
/** Staffelgrößen (Dreieckszahlen: 3, 4 oder 5 Reihen) */
export const HJ_SIZES = [6, 10, 15] as const;
/** Platz im Dreieck: Reihe und Stelle in der Reihe (Reihe r hat r + 1 Plätze; der Führer an der Spitze) */
export function sqSlot(i: number): { row: number; col: number } {
  let row = 0;
  while (((row + 1) * (row + 2)) / 2 <= i) row++;
  return { row, col: i - (row * (row + 1)) / 2 };
}
/** Zwillingsgeschütz (M): Drehsockel so groß wie der M-Sockel im Bild (36 px Ring bei 1 976 px Rumpf ≈ 17 m) – etwa wie
 * die M-Türme von Dragon und Cobra (15 m); Rohre ±4,4 % der Bildbreite neben der Mitte, Mündungen 65,8 % der Bildgröße
 * vor dem Drehpunkt */
export const HEG_M_D = (36 / 1976) * 950;
const HEG_M_LAT = 0.044, HEG_M_FWD = 0.658;
/**
 * Splittergranate (vorläufige Werte): zwei Stöße zu je einem Schuss aus jedem Rohr kurz nacheinander, dann Pause;
 * das schnelle Geschoss hat einen Annäherungszünder: es zerlegt sich, sobald es SPLIT_FUSE vor einer Hülle ist (oder am
 * Ziel vorbeizieht, spätestens am Ende der Flugbahn), in SPLIT_N Splitter, die in einem
 * Kegel von ±SPLIT_CONE weiterfliegen. Schaden je Granate (alle Splitter zusammen); gegen Jäger voll, M ein Drittel, L kaum
 */
const SPLIT_V = 900, SPLIT_FUSE = 60, SPLIT_ARM = 0.05, SPLIT_N = 8, SPLIT_CONE = 0.17, SPLIT_DMG = 9, SPLIT_PAUSE = 2.5;
const SPLIT_SEQ = [0, 0.06, 0.24, 0.06];
/**
 * XL-Drillingsturm (vorläufige Testwerte): Bild 1 024 × 1 536 (quadratisch 1 536 aufgefüllt), Drehpunkt in der Mitte des
 * Gehäuses (513, 1 150), Gehäuse 63,6 % der Bildbreite – so groß wie der XL-Sockel (≈ 94 m). Rohre bei x 291 / 513 / 734,
 * Mündungen 73,7 % der Bildgröße vor dem Drehpunkt; Leuchtbahnen vom Verschluss (y 1 153) bis kurz vor die Mündung (y 59).
 * Salve: Rohr 1 – 2 – 3 im Abstand XL_GAP, dann XL_RELOAD s Laden ab dem dritten Schuss. Vorher XL_LOCK s Ausrichten mit
 * Ziellinie (Ankündigung). Dreht langsam (XL_TURN rad/s). Ziele: Frachter, Stationen und eigene Schiffe ab Klasse M (wer
 * seine Lage wechselt, entkommt dem langsam drehenden Turm); Reichweite ≈ 1,5 km.
 */
const XL_SQ = 1536, XL_HOUSING = 0.636, XL_LAT = 0.1445, XL_FWD = 0.737;
const XL_YB = 1153, XL_YM = 59, XL_BARREL_X = [291, 513, 734].map((x) => x + (1536 - 1024) / 2);
// Schaden: eine volle Salve aller drei Türme nimmt einer stillstehenden Klapperschlange auf Stufe 3 gut die Hälfte (Stufe 1
// ein Fünftel, Stufe 5 drei Viertel) – gefährlich, aber nicht mit einem Schlag tödlich; die Türme feuern versetzt (XL_STAGGER)
const XL_GAP = 0.4, XL_RELOAD = 12, XL_LOCK = 1, XL_TURN = (8 * Math.PI) / 180, XL_V = 1000, XL_DMG = 140, XL_D = 94 * 1.25, XL_RANGE_M = 1500;
/**
 * L-Zwillingskanone (vorläufige Testwerte): elektromagnetisch unterstützte Schiffsabwehrkanone gegen Korvetten, Fregatten
 * und Großziele. Bild 1 122 × 1 402 (quadratisch 1 402 aufgefüllt), Drehpunkt in der Mitte des runden Sockels (561, 1 060),
 * Gehäuse 684 px breit (48,8 % der Bildgröße); Rohre ±54,5 px neben der Mitte, Mündungen bei y 78 (70 % vor dem Drehpunkt).
 * Feuer abwechselnd links – rechts im Abstand LG_GAP, ohne Salvenpause (jedes Rohr alle 2 × LG_GAP). Schnelle, geschlossene
 * Panzerbrechergranate mit eng begrenzter Wirkung (keine Garbe, keine Wolke). Gehäuse ein Viertel größer als der L-Sockel
 * (70 px bei 1 976 px Rumpf ≈ 34 m).
 */
export const LG_HOUSING = 684 / 1402, LG_POV = (1060 - 701) / 1402;
const LG_LAT = 54.5 / 1402, LG_FWD = (1060 - 78) / 1402;
export const LG_GAP = 2;
/** Hülle und Schild der L-Kanone gegenüber einem gewöhnlichen Turm */
const LG_HP = 4, LG_SH = 2;
const LG_TURN = (20 * Math.PI) / 180, LG_V = 800, LG_DMG = 35, LG_D = (70 / 1976) * 950 * 1.25, LG_RANGE_M = 1200;
/** Brandspur der L-Panzerbrechergranate: Nachglühen (s) – rot, damit sie sich von Flak und Splittern abhebt */
const AP_TRAIL = 0.5;
/** Schneise der XL-Granate: Nachglühen (s) */
const XL_TRAIL = 1.1;
/** Mindestabstand (s) zwischen den Salven zweier XL-Türme desselben Schiffs: Zeit zum Ausweichen */
const XL_STAGGER = 3;
/** Flugzeit der Splitter (s); im Flug kühlen sie ab: hellgelb → orange → dunkelrot */
const SHARD_LIFE = 0.5;
const SHARD_CLS: Record<'S' | 'M' | 'L' | 'XL', number> = { S: 1, M: 1 / 3, L: 0.1, XL: 0.1 };
/**
 * Leuchtmaske des XL-Drillingsturms (heg-turm-xl-glow) in eingefärbte Teile zerlegt – je Rohr ein Streifen (blau und weiß
 * für den Schussimpuls) und das Gehäuse; einmal erzeugt, sobald das Bild geladen ist
 */
type XlPart = { c: HTMLCanvasElement; w: HTMLCanvasElement; x0: number; y0: number; y1: number };
let xlTexCache: { barrels: XlPart[]; side: XlPart } | null = null;
function xlGlowTex(): { barrels: XlPart[]; side: XlPart } | null {
  if (xlTexCache) return xlTexCache;
  const img = projectileSprite('heg-turm-xl-glow');
  if (!img || !img.complete || !img.naturalWidth || typeof document === 'undefined') return null;
  const S = img.naturalWidth / XL_SQ;
  const part = (x0: number, x1: number, y0: number, y1: number, clip?: (x: number) => boolean): XlPart => {
    const W = Math.ceil(x1 - x0), H = Math.ceil(y1 - y0);
    const mk = (col: string) => {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d')!;
      g.drawImage(img, x0 * S, y0 * S, W * S, H * S, 0, 0, W, H);
      if (clip) { g.globalCompositeOperation = 'destination-out'; for (let x = 0; x < W; x++) if (!clip(x0 + x)) g.fillRect(x, 0, 1, H); }
      g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, W, H);
      return c;
    };
    return { c: mk('#6fc4ff'), w: mk('#eef8ff'), x0, y0, y1 };
  };
  const barrels = XL_BARREL_X.map((x) => part(x - 75, x + 75, XL_YM - 10, XL_YB + 10));
  // Gehäuse: die beiden kleinen Leuchtflächen links und rechts (außerhalb der Rohrstreifen)
  const side = part(256 + 140, 256 + 890, 790, 860, (x) => x < 256 + 215 || x > 256 + 810);
  xlTexCache = { barrels, side };
  return xlTexCache;
}
/** zuckender Blitz zwischen zwei Punkten: Zickzack mit zufälligen Ausschlägen, Schein und heller Kern, ab und zu ein Ast */
function zapLine(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, amp: number, col: string): void {
  const n = 7, dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, px = -dy / L, py = dx / L;
  const pts: [number, number][] = [[x1, y1]];
  for (let i = 1; i < n; i++) { const t = i / n, o = (Math.random() - 0.5) * 2 * amp; pts.push([x1 + dx * t + px * o, y1 + dy * t + py * o]); }
  pts.push([x2, y2]);
  const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y); };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  path(); ctx.strokeStyle = rgba('#4aa8ff', 0.35); ctx.lineWidth = Math.max(2, amp * 0.9); ctx.stroke();
  path(); ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.8, amp * 0.25); ctx.stroke();
  if (Math.random() < 0.5) {
    const [bx, by] = pts[2 + Math.floor(Math.random() * (n - 3))], ba = Math.atan2(dy, dx) + (Math.random() < 0.5 ? 0.7 : -0.7), bl = L * 0.35;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(ba) * bl * 0.5 + px * amp * 0.5, by + Math.sin(ba) * bl * 0.5 + py * amp * 0.5); ctx.lineTo(bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl);
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.6, amp * 0.18); ctx.stroke();
  }
  ctx.restore();
}
/** weicher Übergang 0 → 1 zwischen e0 und e1 */
function smooth(e0: number, e1: number, x: number): number { const k = clamp((x - e0) / (e1 - e0), 0, 1); return k * k * (3 - 2 * k); }
/**
 * Rauchring: einmal vorgezeichnete Vorlagen (je Form drei Bilder: Rauch grau, Rauch vom Feuer angeleuchtet, Glut), im Kampf
 * nur noch gedreht, skaliert und überblendet. Der Ring steht quer zur Flugachse; von oben (kleiner Blickwinkel von hinten)
 * erscheint er als flache Ellipse (Neigung RING_TILT). Schlauch aus weichen Lagen mit unregelmäßigem Radius und Dicke,
 * dazu ein paar Rauchbäusche. Lebensdauer RING_LIFE s.
 */
const RING_TILT = 0.25, RING_LIFE = 1.3, RING_VARIANTS = 6, RING_TEX_R = 150;
const ringCache = new Map<number, { smoke: HTMLCanvasElement; warm: HTMLCanvasElement; glow: HTMLCanvasElement } | null>();
function ringTex(v: number, blue = false): { smoke: HTMLCanvasElement; warm: HTMLCanvasElement; glow: HTMLCanvasElement } | null {
  const key = v + (blue ? 100 : 0);
  if (ringCache.has(key)) return ringCache.get(key)!;
  if (typeof document === 'undefined') { ringCache.set(key, null); return null; }
  const R = RING_TEX_R, tube = R * 0.21, W = Math.ceil(2 * R + 4 * tube), H = Math.ceil(2 * R * RING_TILT + 4 * tube), sd = v * 1.7 + 0.4;
  const nz = (th: number, k: number) => Math.sin(th * 3 + sd) * 0.5 + Math.sin(th * 7 + sd * 2.3 + k) * 0.3 + Math.sin(th * 13 + sd * 0.7) * 0.2;
  const pt = (th: number): [number, number] => { const rr = R * (1 + 0.07 * nz(th, 0)); return [W / 2 + Math.cos(th) * rr, H / 2 - Math.sin(th) * rr * RING_TILT]; };
  const segs: [number, number, number][] = [];
  for (let i = 0; i < 72; i++) { const t0 = (i / 72) * Math.PI * 2, t1 = t0 + (1.4 / 72) * Math.PI * 2; segs.push([t0, t1, Math.sin(t0)]); }
  segs.sort((a, b) => a[2] - b[2]);
  const col = (c: number[], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const paint = (smoke: number[], light: number[]): HTMLCanvasElement => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    g.lineCap = 'round';
    for (const [t0, t1, sn] of segs) {
      const [xa, ya] = pt(t0), [xb, yb] = pt(t1), w = tube * (1 + 0.35 * nz(t0, 5));
      const lay = (lw: number, cs: string) => { g.strokeStyle = cs; g.lineWidth = lw; g.beginPath(); g.moveTo(xa, ya); g.lineTo(xb, yb); g.stroke(); };
      lay(w * 2.6, col(smoke, 0.07)); lay(w * 1.7, col(smoke, 0.14)); lay(w, col(light, 0.1 + 0.08 * sn));
      if (sn > 0) lay(w * 0.5, col(light, 0.12 * sn));
    }
    for (let i = 0; i < 22; i++) {
      const th = i * 2.39996 + sd, [x, y] = pt(th), j = Math.sin(sd * 5 + i * 1.3), s = tube * (1.1 + 0.5 * j), cx = x + j * tube * 0.4, cy = y - j * tube * 0.3;
      const rg = g.createRadialGradient(cx - s * 0.2, cy - s * 0.2, 0, cx, cy, s);
      rg.addColorStop(0, col(light, 0.16)); rg.addColorStop(1, col(smoke, 0));
      g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, s, 0, Math.PI * 2); g.fill();
    }
    return c;
  };
  // blaue Mündungswolke (XL-Turm): kühles Blaugrau, anfangs von der Entladung blau-weiß angeleuchtet
  const smoke = blue ? paint([70, 92, 125], [150, 182, 220]) : paint([110, 102, 94], [170, 162, 150]);
  const warm = blue ? paint([70, 140, 240], [200, 232, 255]) : paint([190, 105, 50], [255, 190, 110]);
  const G1 = blue ? 'rgba(60,150,255,0.24)' : 'rgba(255,110,30,0.2)', G2 = blue ? 'rgba(210,240,255,0.16)' : 'rgba(255,190,110,0.12)';
  const glow = document.createElement('canvas'); glow.width = W; glow.height = H;
  const gg = glow.getContext('2d')!;
  gg.lineCap = 'round';
  for (const [t0, t1] of segs) {
    const [xa, ya] = pt(t0), [xb, yb] = pt(t1);
    gg.strokeStyle = G1; gg.lineWidth = tube * 2.4; gg.beginPath(); gg.moveTo(xa, ya); gg.lineTo(xb, yb); gg.stroke();
    gg.strokeStyle = G2; gg.lineWidth = tube * 0.8; gg.beginPath(); gg.moveTo(xa, ya); gg.lineTo(xb, yb); gg.stroke();
  }
  const t = { smoke, warm, glow };
  ringCache.set(key, t);
  return t;
}
/** Glutfarbe eines Splitters nach Alter 0 … 1: hellgelb → orange → dunkelrot */
function shardColor(age: number): string {
  const stops: [number, number, number][] = [[255, 240, 180], [255, 150, 60], [170, 40, 25]];
  const f = clamp(age, 0, 1) * 2, i = Math.min(1, Math.floor(f)), t = f - i, [a, b] = [stops[i], stops[i + 1]];
  const h = (k: number) => Math.round(a[k] + (b[k] - a[k]) * t).toString(16).padStart(2, '0');
  return `#${h(0)}${h(1)}${h(2)}`;
}
const ORDER_KEY = 'x4-sektorbau-turmbefehle';
/** Gegnerklasse je Art: S Jäger, M Boote, Schildträger und Xenon M, L Fregatte/K-Segment samt Türmen */
/** gehört zur Hegemonie (Zerstörer oder einer seiner Türme) */
const isHeg = (e: Enemy): boolean => !!(e.model ?? e.parent?.model)?.startsWith('heg');
/** Größenklasse eines Gegners als Ziel (Türme, Nester, Plattformen wie L) */
const eCls = (e: Enemy): 'S' | 'M' | 'L' => (e.parent || e.nest || e.plat || e.hive ? 'L' : ECLASS[e.kind]);
/** Ziel eines Hegemonie-Turms: Ort, Bewegung, Zielgröße (für die Ausricht-Toleranz), Klasse, Abstand zur Hülle */
type HegTarget = { x: number; y: number; vx: number; vy: number; r: number; cls: 'S' | 'M' | 'L' | 'XL'; d: number; foe?: Enemy };
const ECLASS: Record<EKind, 'S' | 'M' | 'L'> = { jaeger: 'S', n: 'S', kanone: 'M', rakete: 'M', schild: 'M', m: 'M', xs: 'M', p: 'M', boss: 'L', turret: 'L', ks: 'S', kj: 'S', ka: 'M', kk: 'M', cargo: 'L' };
/**
 * Auswahl beim Wischen – die Knöpfe sitzen am linken Rand, darum fächert die Auswahl nach rechts auf:
 * oben alle, schräg rechts oben Strukturen, rechts M, schräg rechts unten S, unten L
 */
const D45 = Math.SQRT1_2;
const ORDER_DIRS: [TurretOrder, number, number][] = [['alle', 0, -1], ['struktur', D45, -D45], ['M', 1, 0], ['S', D45, D45], ['L', 0, 1]];
const ORDER_SHORT: Record<TurretOrder, string> = { alle: 'ALLE', S: 'S', M: 'M', L: 'L', struktur: 'STR' };
const ORDER_TEXT: Record<TurretOrder, string> = { alle: 'alle Ziele', S: 'zuerst S-Schiffe', M: 'zuerst M-Schiffe', L: 'zuerst L-Schiffe', struktur: 'zuerst Türme, Bauteile und Brutstätten' };
/** Staffelbefehl: frei angreifen, gezielt Strukturen, beim eigenen Schiff schützen, landen (Träger) bzw. sammeln */
export type WingOrder = 'angriff' | 'struktur' | 'schutz' | 'landen';
const WING_DIRS: [WingOrder, number, number][] = [['angriff', 0, -1], ['struktur', Math.SQRT1_2, -Math.SQRT1_2], ['schutz', 1, 0], ['landen', 0, 1]];
const WING_SHORT: Record<WingOrder, string> = { angriff: 'ANG', struktur: 'STR', schutz: 'SCH', landen: 'LAN' };
const WING_TEXT: Record<WingOrder, string> = { angriff: 'frei angreifen', struktur: 'Türme, Bauteile und Brutstätten angreifen', schutz: 'beim Schiff bleiben und schützen', landen: 'zurück' };
interface Orders { m: TurretOrder; l: TurretOrder; /** Träger: je Feuergruppe */ g: TurretOrder[]; /** Staffel */ w: WingOrder }
function readOrders(): Orders {
  const ok = (o: unknown): TurretOrder => (o === 'S' || o === 'M' || o === 'L' || o === 'struktur' ? o : 'alle');
  try {
    const v = JSON.parse(globalThis.localStorage?.getItem(ORDER_KEY) ?? 'null');
    const w: WingOrder = v?.w === 'struktur' || v?.w === 'schutz' || v?.w === 'landen' ? v.w : 'angriff';
    return { m: ok(v?.m), l: ok(v?.l), g: Array.isArray(v?.g) ? v.g.map(ok) : [], w };
  } catch {
    return { m: 'alle', l: 'alle', g: [], w: 'angriff' };
  }
}
/** Feste Ziele für den Befehl „Strukturen“: Geschütztürme, Bauteile (an einem großen Schiff), Nester, Brutkammern */
const isStructure = (e: { kind: EKind; parent?: unknown; nest?: boolean; hive?: unknown; plat?: unknown; weapon?: string }): boolean =>
  e.kind === 'turret' || !!e.parent || !!e.nest || !!e.hive || !!e.plat || e.weapon === 'brut';
/** Radius der Steuerkreise (Bildpunkte) */
const JOY_R = 78;
/** Rechter Steuerkreis (Zielen/Lenken und Feuern) – größer für feineres Zielen */
/** Zeiger-Kennung der Maus (PC-Steuerung) */
const MOUSE_ID = 77;
const MOVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
/** Rechter Steuerkreis: fest an der Stelle, wo der Daumen aufsetzt, ganz im Bild (nie bis an den Rand verschoben) */
const AIM_R = 96;
/**
 * Zwei Sticks, rechter Stick: bis zum mittleren Ring (Lenkzone, Standard 0,62) lenkt er stufenlos – wenig Ausschlag dreht
 * langsam, am Ring mit voller Drehrate (kurzes Vibrieren als Rückmeldung), noch ohne zu feuern; erst ab dem äußeren Ring
 * (Feuerzone, Standard 0,9) wird gefeuert. Beide einstellbar (stickSettings), mit deutlichem Abstand dazwischen.
 */
const AIM_FULL = STICK_DEFAULT.full;
/** Totzone in der Mitte des rechten Sticks */
const AIM_DEAD = 0.1;
/**
 * Lenkachse: Ruhezone in der Mitte (Anteil des Achsenwegs), ab der das Schiff dreht; Feuerlinie quer zur Achse
 * (Anteil von AIM_R), ab der gefeuert wird
 */
const LENK_FIRE = 0.42;
/** Lenkachse länger als der Stick-Radius (feinere Lenkung); Ruhezone und Kurve einstellbar (camSettings) */
const LENK_W = 1.6;
/** Lenkstärke 0 … 1 aus dem Ausschlag des rechten Sticks */
const aimStrength = (ad: number, full = AIM_FULL): number => clamp((ad - AIM_DEAD) / (full - AIM_DEAD), 0, 1);
/**
 * Schleifen der Kampfmusik (s): Ende kurz vor dem Ausklang, Anfang nach der Einleitung an der Taktgrenze, deren Klangbild
 * (Bass, Mitten, Höhen der 8 s davor) dem Ende am ähnlichsten ist; Überblendung zwei Takte. Ermittelt aus den Taktkarten
 * (*.beats.json, scripts/analyze-beats.mjs); Ähnlichkeit 0,83–0,95.
 */
const COMBAT_LOOPS: Record<'armada' | 'chitin' | 'swarm' | 'hive' | 'invasion', LoopPoints> = {
  armada: { loopStart: 19.911, loopEnd: 171.491, fade: 3.623 },
  chitin: { loopStart: 23.266, loopEnd: 151.777, fade: 4.364 },
  swarm: { loopStart: 10.321, loopEnd: 161.367, fade: 3.529 },
  hive: { loopStart: 58.712, loopEnd: 158.29, fade: 3.529 },
  invasion: { loopStart: 76.684, loopEnd: 177.505, fade: 3.81 },
};
/** Glättung der Lenkrichtung (s) und Ruhezone (rad) je Schiffsklasse: große Schiffe folgen dem Daumen ruhiger */
const STEER_TAU: Record<'S' | 'M' | 'L' | 'XL', number> = { S: 0.04, M: 0.08, L: 0.15, XL: 0.2 };
const STEER_DEAD: Record<'S' | 'M' | 'L' | 'XL', number> = { S: 0.004, M: 0.01, L: 0.02, XL: 0.026 };
/**
 * Steuerdüsen je Schiffsklasse: Schub (und Tempo) seitwärts bzw. rückwärts im Verhältnis zu vorwärts. Jäger sind flink
 * und gleiten fast mit vollem Tempo seitwärts – so weichen sie schweren Geschützen aus und halten den Bug auf dem Ziel;
 * große Schiffe schieben sich nur träge zur Seite.
 */
const SIDE_THRUST: Record<'S' | 'M' | 'L' | 'XL', number> = { S: 0.7, M: 0.25, L: 0.25, XL: 0.25 };
const BACK_THRUST: Record<'S' | 'M' | 'L' | 'XL', number> = { S: 0.45, M: 1 / 3, L: 1 / 3, XL: 1 / 3 };
const AIM_ASSIST = 0.15;
/**
 * Kardanische Frontwaffen: jede Bordkanone schwenkt von ihrem Platz aus auf einen gemeinsamen Punkt (Vorhaltepunkt
 * bzw. Zielentfernung geradeaus) – sonst fliegen kleine Ziele bei breiten Schiffen zwischen den Kanonen durch.
 * Höchstens so weit seitlich (rad), ohne Ziel trifft sich alles bei diesem Anteil der Reichweite
 */
const GUN_GIMBAL = 0.26, GUN_CONVERGE = 0.8;
/** Treffpunkt in der Entfernung des Hauptziels nur, wenn es so nah an der Mittelachse liegt (rad); Vorhaltepunkte
 * werden für Gegner in Feuerreichweite bis so weit seitlich angezeigt */
const CONVERGE_CONE = 0.52, LEAD_CONE = 1.75, LEAD_MAX = 10;

/** Winkel auf (−π, π] */
function wrapA(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}
/** Abstand der Schiffe im Kha'ak-Cluster (Kantenlänge eines Dreiecks): so dicht, dass sich die Schiffe berühren */
const CLUSTER_GAP: Partial<Record<EKind, number>> = { ks: 14, kj: 24 };

/**
 * Aufbau eines Kha'ak-Clusters wie ein in Dreiecke geteiltes großes Dreieck (x quer, y nach hinten, Spitze vorn,
 * Mitte im Schwerpunkt der Schiffe): Schiffe sitzen Kante an Kante in den aufrechten Dreiecken und – rückwärts
 * fliegend – in den umgedrehten dazwischen, so bleibt keine Lücke. Ein volles Dreieck mit Seite k hat k² Felder
 * (4, 9, 16, 25 …); nur bei anderen Anzahlen bleiben Felder übrig, die Kristallmasse füllt.
 */
export function clusterLayout(n: number, gap: number): { ships: { x: number; y: number; flip: boolean }[]; mass: [number, number][][] } {
  const h = gap * Math.sqrt(3) / 2;
  let k = 1;
  while (k * k < n) k++;
  const ships: { x: number; y: number; flip: boolean }[] = [];
  for (let i = 0; i < k && ships.length < n; i++) for (let j = 0; j <= i && ships.length < n; j++) ships.push({ x: (j - i / 2) * gap, y: i * h, flip: false });
  // umgedrehte Dreiecke zwischen den aufrechten, die mittleren zuerst
  const holes: { x: number; y: number; v: [number, number][] }[] = [];
  for (let i = 1; i < k; i++) for (let j = 0; j < i; j++) {
    const xu = (j - i / 2) * gap, y = i * h;
    holes.push({ x: xu + gap / 2, y: y - h / 3, v: [[xu, y - (2 * h) / 3], [xu + gap, y - (2 * h) / 3], [xu + gap / 2, y + h / 3]] });
  }
  const cy0 = (k - 1) * h * (2 / 3);
  holes.sort((a, b) => Math.abs(a.x) - Math.abs(b.x) || Math.abs(a.y - cy0) - Math.abs(b.y - cy0));
  const used = new Set<number>();
  for (let q = 0; ships.length < n && q < holes.length; q++) { ships.push({ x: holes[q].x, y: holes[q].y, flip: true }); used.add(q); }
  const cy = ships.reduce((a, p) => a + p.y, 0) / ships.length;
  return {
    ships: ships.map((p) => ({ ...p, y: p.y - cy })),
    mass: holes.filter((_, q) => !used.has(q)).map((hl) => hl.v.map(([x, y]) => [x, y - cy] as [number, number])),
  };
}

/** nur die Plätze (x, y, umgedreht) – für Tests und Übersicht */
export function clusterSlots(n: number, gap: number): [number, number, boolean][] {
  return clusterLayout(n, gap).ships.map((p) => [p.x, p.y, p.flip]);
}

/**
 * Kha'ak-Cluster aus einer Anzahl Schiffe: nur volle Dreiecke 4, 9 und (wenn erlaubt) 25 – erst große, dann kleine,
 * höchstens max Cluster; ein Rest unter 4 entfällt
 */
export function khaakClusters(total: number, max: number, big = false): number[] {
  const out: number[] = [];
  let rem = total;
  while (rem >= 4 && out.length < max) {
    const s = big && rem >= 25 ? 25 : rem >= 9 ? 9 : 4;
    out.push(s);
    rem -= s;
  }
  return out.length ? out : [4];
}

/**
 * Kha'ak-Jäger: Cluster zu 9 (größer nicht) oder 4, lieber zwei Vierer als ein Neuner mit großem Rest; kleinere
 * Reste fliegen einzeln mit
 */
export function jaegerClusters(n: number): number[] {
  const out: number[] = [];
  while (n >= 13) { out.push(9); n -= 9; }
  if (n >= 9) out.push(9);
  else if (n >= 8) out.push(4, 4);
  else if (n >= 4) out.push(4);
  return out;
}

/** Winkel a um höchstens step in Richtung b drehen */
function turnTo(a: number, b: number, step: number): number {
  const d = wrapA(b - a);
  return Math.abs(d) <= step ? b : a + Math.sign(d) * step;
}

/**
 * Verbesserungen zwischen den Wellen. need sagt, wofür eine Karte gedacht ist – angeboten wird sie nur, wenn dein
 * Schiff das hat (siehe cardFits): guns = Bordwaffen mit Geschossen, beam = Strahler, rail = Bosonenlanze,
 * anyGun = irgendeine Bordwaffe, turrets, launchers, wings (Begleiter), bays (Träger), wingMissiles (Begleiter mit Werfern)
 */
type CardNeed = 'guns' | 'beam' | 'rail' | 'anyGun' | 'turrets' | 'launchers' | 'wings' | 'bays' | 'wingMissiles' | 'multi' | 'zap';
const CARDS: (Card & { need?: CardNeed[] })[] = [
  // Bordwaffen allgemein
  { id: 'heavy', name: 'Schwere Ladung', desc: '+30 % Schaden für alle Waffen und Türme', max: 3 },
  { id: 'rapid', name: 'Schnellfeuer', desc: '+25 % Feuerrate (Strahler: mehr Leistung)', max: 3, need: ['anyGun'] },
  // Geschosswaffen
  { id: 'spread', name: 'Streuschuss', desc: 'Zwei zusätzliche Geschosse schräg', max: 2, need: ['guns'] },
  { id: 'pierce', name: 'Durchschlag', desc: 'Geschosse, Strahlen und Lanzen gehen durch einen weiteren Gegner', max: 2, need: ['guns', 'beam', 'rail'] },
  { id: 'splash', name: 'Splitterwirkung', desc: 'Geschosse zerplatzen beim Einschlag und treffen Gegner daneben', max: 2, need: ['guns'] },
  // Schrotwaffen (mehrere Geschosse je Schuss: Schrotbatterie, Tau-Beschleuniger)
  { id: 'pellets', name: 'Schrotladung', desc: '+2 Geschosse je Schuss', max: 2, need: ['multi'] },
  { id: 'cone', name: 'Weiter Kegel', desc: 'Streuung +40 % – eine Ladung trifft mehr Ziele eines Schwarms', max: 2, need: ['multi'] },
  // Kettenblitz
  { id: 'zap', name: 'Kettenreaktion', desc: 'Der Kettenblitz springt zweimal öfter und etwas weiter', max: 2, need: ['zap'] },
  // Strahler
  { id: 'focus', name: 'Strahlfokus', desc: '+20 % Reichweite und Leistung des Strahls', max: 2, need: ['beam'] },
  { id: 'chain', name: 'Kettenstrahl', desc: 'Der Strahl springt vom Ziel auf einen weiteren Gegner in der Nähe (50 %)', max: 2, need: ['beam'] },
  // Bosonenlanze
  { id: 'overload', name: 'Überladung', desc: 'Jeder dritte Lanzenschuss trifft doppelt (zweite Karte: jeder zweite)', max: 2, need: ['rail'] },
  // Türme
  { id: 'tdmg', name: 'Turm-Energieverteiler', desc: '+25 % Turmschaden', max: 3, need: ['turrets'] },
  { id: 'trate', name: 'Turm-Kühlmäntel', desc: '+20 % Feuerrate der Türme', max: 2, need: ['turrets'] },
  { id: 'tturn', name: 'Schwenkservos', desc: 'Türme schwenken 40 % schneller', max: 2, need: ['turrets'] },
  { id: 'trange', name: 'Turm-Zieloptik', desc: '+20 % Turmreichweite', max: 2, need: ['turrets'] },
  // Raketen
  { id: 'missiles', name: 'Große Salve', desc: '+2 Raketen pro Salve', max: 2, need: ['launchers'] },
  { id: 'mreload', name: 'Raketenlader', desc: 'Raketen laden 20 % schneller', max: 2, need: ['launchers'] },
  { id: 'mdmg', name: 'Verstärkte Sprengköpfe', desc: '+25 % Raketenschaden', max: 2, need: ['launchers'] },
  // Staffel
  { id: 'wdmg', name: 'Waffenpflege der Staffel', desc: '+25 % Schaden deiner Begleiter', max: 3, need: ['wings'] },
  { id: 'whull', name: 'Staffelpanzerung', desc: 'Begleiter +30 % Hülle und Schild, sofort repariert', max: 2, need: ['wings'] },
  { id: 'hangar', name: 'Hangarcrew', desc: 'Begleiter starten, reparieren und laden im Hangar 50 % schneller', max: 2, need: ['bays'] },
  { id: 'wmiss', name: 'Staffelraketen', desc: '+50 % Raketenlager der Begleiter, gleich aufgefüllt', max: 2, need: ['wingMissiles'] },
  // Schiff
  { id: 'hull', name: 'Panzerung', desc: '+25 % Hülle (und 25 % repariert)', max: 2 },
  { id: 'shield', name: 'Schildgenerator', desc: '+40 % Schild', max: 2 },
  { id: 'regen', name: 'Schnellladung', desc: 'Schild lädt schneller und früher', max: 2 },
  { id: 'drone', name: 'Begleitdrohne', desc: 'Eine Drohne kämpft an deiner Seite', max: 2 },
  { id: 'repair', name: 'Reparatur', desc: 'Schutzziel +25 %, dein Schiff wieder voll', max: 99 },
  { id: 'dash', name: 'Bereitschaft', desc: 'Spezialfähigkeit lädt 25 % schneller', max: 2 },
  { id: 'speed', name: 'Nachbrenner', desc: '+12 % Tempo', max: 2 },
];



/** Zoomstufen des Kampffelds (kleiner = weiter herausgezoomt, mehr Überblick); per Taste wählbar, wird gemerkt */
const ZOOMS = [1.2, 0.95, 0.72, 0.58, 0.46, 0.36, 0.27, 0.2, 0.15, 0.11, 0.08, 0.06];
const ZOOM_KEY = 'x4-sektorbau-kampfzoom';
/** Querformat: eigene gemerkte Zoomstufe, anfangs eine Stufe weiter weg (nach vorn ist weniger Platz) */
const zoomKey = (quer: boolean) => (quer ? `${ZOOM_KEY}-quer` : ZOOM_KEY);
function readZoom(quer = false): number {
  try {
    const v = Number(globalThis.localStorage?.getItem(zoomKey(quer)));
    if (ZOOMS.includes(v)) return v;
  } catch {
    /* Speicher nicht verfügbar */
  }
  return quer ? 0.46 : 0.58;
}

/** Normale Runde: drei Wellen und der Boss */
const NORMAL_WAVES = 4;

/** Größe des Schiffsbilds in Bildpunkten (das Bild hat Rand, das Schiff selbst ist etwa 85 % davon) */
const SPRITE_SIZE = 46;
/**
 * L-Turm-Rohr: Länge (Anteil der Schiffsgröße), Lage des Drehpunkts über der Wurzel (Anteil der Rohrlänge) und Verbreiterung –
 * bewusst größer als maßstabsgetreu, damit man Schwenken und Rückstoß in Spielgröße sieht.
 */
const LB_LEN = 0.12, LB_ROOT = 0.12, LB_WIDE = 1.6;


/** gezackte Linie von a nach b: Mittelpunkt-Verschiebung über `depth` Stufen, Ausschlag halbiert sich je Stufe */
function jagged(a: [number, number], b: [number, number], amp: number, depth: number): [number, number][] {
  let pts: [number, number][] = [a, b];
  for (let d = 0; d < depth; d++, amp *= 0.5) {
    const next: [number, number][] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
      const off = (Math.random() - 0.5) * amp;
      next.push([(x0 + x1) / 2 - (dy / l) * off, (y0 + y1) / 2 + (dx / l) * off], pts[i]);
    }
    pts = next;
  }
  return pts;
}

/** Lichtkreis um den Jäger im Hive: darüber hinaus ist alles schwarz (nur der Scheinwerfer reicht weiter) */
const HIVE_LIGHT_R = 620;
/** Schließmuskel: so weit ragt der Ring über die Wandkante (der Saum verdeckt den Übergang) */
const HIVE_GATE_RIM = 28;
/** Feldgröße der Karte im Kopf (Punkte) */
const HIVE_MAP_CELL = 60;
/** liegt der Punkt im Schlauch eines Nebengangs (ohne Endkammer)? – dort hat die Kammer keinen Saum */
function nearBranchCorridor(b: { pts: [number, number][] }, x: number, y: number, hw: number): boolean {
  for (let i = 0; i < b.pts.length - 1; i++) {
    const [ax, ay] = b.pts[i], [bx, by] = b.pts[i + 1], vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
    const u = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l2));
    if (Math.hypot(x - ax - vx * u, y - ay - vy * u) < hw - 4) return true;
  }
  return false;
}
/** liegt der Punkt im Hauptschlauch (ohne Nebengänge)? */
function inTubeAt(t: HiveTube, x: number, y: number, hwAt: (y: number, side: -1 | 1) => number): boolean {
  if (y < t.capY || y > t.entryY) return false;
  const dx = x - tubeCx(t, y);
  return Math.abs(dx) < hwAt(y, dx < 0 ? -1 : 1) - 2;
}

/** unheimliche Ereignisse im Hive */
type HiveEv = 'schatten' | 'augen' | 'funk' | 'licht' | 'spiegel' | 'phantom' | 'fluestern' | 'gang' | 'spur' | 'stoerung' | 'sterne' | 'blicke';

export class ShooterGame implements MiniGame {
  eyebrow: string;
  title: string;
  intro: string;
  readonly controls: string[] = [
    'Links hinhalten und ziehen: Joystick – der Jäger dreht sich in die Richtung und gibt Schub; im inneren Ring dreht er nur und driftet weiter (Trägheit) – so kannst du wenden und rückwärts fliegend schießen',
    'Bordkanonen schießen nur geradeaus: Feuertaste (F) halten; der Kreis vor dem Ziel zeigt, wohin du zielen musst',
    'Raketen (R) suchen ihr Ziel selbst, Ausweichen (A); ohne Gegner in der Nähe schaltet der Reiseantrieb zu',
    'Gegner kommen von weit her – fang sie ab, bevor sie den Frachter erreichen',
  ];
  readonly mutator: Mutator | null;
  readonly goals: Goal[];
  /** Wertung zum Nachlesen: Sterne nach Frachter-Hülle (Endlos: nach Wellen), Punkte für Abschüsse und das Ziel */
  /** Kampfmusik „Invasion“: startet mit dem Spiel, pausiert mit ihm und blendet am Ende aus */
  private track: GameTrack | null = null;
  /** eigene, live erzeugte Musik im Hive (folgt der Unruhe) */
  private hiveTrack: HiveTrack | null = null;
  /** Pause zum Umsehen: Kamera frei (vorige Kameraart wird gemerkt), Sticks und Feuer los */
  private looking = false;
  private lookPrev: 'schiff' | 'auto' | 'frei' | null = null;
  look(on: boolean): void {
    if (on === this.looking) return;
    this.looking = on;
    this.camTouch.clear(); this.pinched = false; this.pinchD = 0;
    if (on) {
      this.lookPrev = this.camMode as 'schiff' | 'auto' | 'frei';
      this.camFX = this.camX + this.w / 2 / this.zoom; this.camFY = this.camY + (TOP + (this.h - TOP) * 0.5) / this.zoom;
      this.camMode = 'frei'; this.camFollow = null;
      this.joy = null; this.aim = null; if (this.fireId !== 99) this.fireId = null;
    } else if (this.lookPrev) { this.camMode = this.lookPrev; this.lookPrev = null; }
  }
  /** angehalten: nur die Kamera nachführen (Zoom gleitet, Ziehen verschiebt), die Welt steht */
  lookStep(dt: number): void {
    if (this.looking) this.followCam(dt, false);
  }

  /** spielbarer Anfang: alles Gesagte zum Nachlesen */
  talkLog(): PrologHud['log'] { return this.prolog?.hud.log ?? []; }
  stelle(): string { return this.prologOn ? `Akt ${this.prolog?.akt ?? 0}` : `Welle ${this.wave + 1}`; }
  private warmJobs: (() => void)[] | null = null;
  /** hinter dem Ladebild, je Bild höchstens rund 30 ms: fertig? */
  warm(): boolean {
    this.warmJobs ??= [() => { this.hullGeoNow(); }, ...(this.prologOn ? warmArt(charred, spriteFill) : [])];
    for (const t0 = performance.now(); this.warmJobs.length && performance.now() - t0 < 30;) this.warmJobs.shift()!();
    return !this.warmJobs.length;
  }
  phase(p: 'play' | 'pause' | 'end'): void {
    if (p === 'play') {
      if (this.track) this.track.resume();
      else if (this.prologOn) { /* Musik setzt erst mit dem Angriff ein */ }
      // Kampfmusik je Gegner; die Stücke laufen mit überblendeter Schleife (Schleifenpunkte auf Taktgrenzen, siehe COMBAT_LOOPS)
      // im Hive: ruhige, live erzeugte Musik statt Kampfmusik
      else if (this.mission === 'hive') this.track = this.hiveTrack = playHiveMusic(0.6);
      else if (this.side === 'heg') this.track = playGameTrack(armadaUrl, 0.7, COMBAT_LOOPS.armada);
      else if (this.side === 'khaak') this.track = playOneOf('kampf-khaak', [chitinUrl, swarmUrl, hiveUrl], 0.7, { [chitinUrl]: COMBAT_LOOPS.chitin, [swarmUrl]: COMBAT_LOOPS.swarm, [hiveUrl]: COMBAT_LOOPS.hive });
      else this.track = playGameTrack(invasionUrl, 0.7, COMBAT_LOOPS.invasion);
    }
    else if (p === 'pause') this.track?.pause();
    else { this.track?.stop(3); this.track = null; this.hiveTrack = null; this.prolog?.end(); }
    // keine Taste und kein Feuer „hängen“ lassen, wenn das Spiel unterbrochen wird
    if (p !== 'play') { this.keys.clear(); this.mouseFire = false; }
    // Pause beendet das Anordnen der Tasten
    if (p !== 'play' && this.layEdit) this.layoutEdit(false);
  }

  get rules(): Rules {
    const bounty = this.mutator?.id === 'bounty' ? ' (Kopfgeld: ×1,5)' : '';
    const foes = this.side === 'pirate'
      ? `Abschüsse: Jäger 100, Raketenboot 200, Kanonenboot und Schildträger 250, Geschützturm 200, Piratenträger 1.500, als Großziel mitten in der Welle 750 (meist die Fregatte, in Einsätzen auch der Träger)${bounty}`
      : this.side === 'xenon'
        ? `Abschüsse: Xenon N 60, Xenon M und Schirmdrohne 250, Xenon P 500, Geschützturm 200, Xenon K 1.500 (als Großziel 750)${bounty}`
        : this.side === 'heg'
          ? `Abschüsse: Jäger 100, Geschützturm 200, Korvette, Fregatte und Zerstörer je 750 – die Jäger fliegen in Staffeln (6, 10 oder 15 im Dreieck); fällt der Staffelführer, übernimmt der nächste${bounty}`
          : `Abschüsse: Kha’ak-Späher 70, Jäger 130, Abfangjäger 220, Korvette 300, Kyon-Turm und Brutkammer 200, Brutschiff 1.500 (als Großziel 750)${bounty}`;
    const common = [
      foes,
      'Abgeschossene Rakete 30, gesprengte Mine 20',
      'Elite-Gegner (farbiger Rand): Abschuss ×1,5',
      'Kombo: jeder Abschuss kurz nach dem letzten erhöht den Faktor um 0,5 (bis ×6); nach 2,5 s ohne Abschuss fällt er auf ×1',
      ...(this.mutator && this.mutator.mult !== 1 ? [`Besonderheit „${this.mutator.name}“: alle Punkte ×${String(this.mutator.mult).replace('.', ',')}`] : []),
    ];
    const ms = this.missionRules();
    if (ms) return { stars: ms.stars, points: [...ms.points, ...common] };
    return {
      stars: this.mode === 'endless'
        ? ['4 Wellen überstehen', '7 Wellen überstehen', '10 Wellen überstehen']
        : ['Den Frachter bis zum Sprungtor bringen', '… mit mindestens 55 % Frachter-Hülle', '… mit mindestens 85 % Frachter-Hülle'],
      points: [
        foes,
        'Abgeschossene Rakete 30, gesprengte Mine 20',
        'Elite-Gegner (farbiger Rand): Abschuss ×1,5',
        'Stärkeres Schiff: Gegner bleiben gleich stark, es kommen aber mehr, in mehr Gruppen, schwerere Typen, Großziele und eine längere Route – mehr Punkte',
        this.mode === 'endless' ? 'Jede überstandene Welle: 300 × Wellennummer' : 'Am Sprungtor: 1.000 fürs Ankommen, dazu bis 2.000 nach Frachter-Hülle (100 % = 2.000)',
        'Kombo: jeder Abschuss kurz nach dem letzten erhöht den Faktor um 0,5 (bis ×6); nach 2,5 s ohne Abschuss fällt er auf ×1',
        ...(this.mutator && this.mutator.mult !== 1 ? [`Besonderheit „${this.mutator.name}“: alle Punkte ×${String(this.mutator.mult).replace('.', ',')}`] : []),
      ],
    };
  }
  /** Sterne und Punkte der Einsätze (null = Geleitschutz) */
  private missionRules(): { stars: string[]; points: string[] } | null {
    switch (this.mission) {
      case 'station': return { stars: ['Alle Wellen abwehren, die Station steht', '… mit mindestens 55 % Stations-Hülle', '… mit mindestens 85 % Stations-Hülle'], points: ['Alle Wellen abgewehrt: 1.000, dazu bis 2.000 nach Stations-Hülle und 300 je stehendem Stationsturm', 'Reparatur-Fundstück: Station +8 % und ein zerstörter Turm wieder instand'] };
      case 'konvoi': return { stars: ['Einen Frachter ans Tor bringen', 'Zwei Frachter ans Tor bringen', 'Alle drei Frachter ans Tor bringen'], points: ['Je Frachter am Tor: 1.500, dazu bis 1.000 nach seiner Hülle'] };
      case 'flucht': return { stars: ['Durchhalten, bis der Frachter springt', '… mit mindestens 35 % Frachter-Hülle', '… mit mindestens 60 % Frachter-Hülle'], points: ['Gesprungen: 1.000, dazu bis 2.000 nach Frachter-Hülle', `Der Sprungantrieb braucht ${Math.round(this.fluchtT)} s – auch wenn du nur ausweichst`] };
      case 'bergung': return { stars: [`${CRATES_MIN} Container bergen`, '6 Container bergen', `Alle ${CRATES} Container bergen`], points: ['Je abgelieferter Container 400', 'Am Ende: bis 1.000 nach Hülle des Bergungsschiffs', 'Wer einen Container schleppt, ist etwas langsamer; Treffer auf den Container zerstören ihn'] };
      case 'ueberfall': return { stars: ['Einen Piratenfrachter zerstören', 'Zwei Piratenfrachter zerstören', 'Alle drei Piratenfrachter zerstören'], points: ['Piratenfrachter 800, alle drei: 1.000 extra'] };
      case 'ueberleben': return this.mode === 'endless'
        ? { stars: ['4 Wellen überstehen', '7 Wellen überstehen', '10 Wellen überstehen'], points: ['Jede überstandene Welle: 300 × Wellennummer', 'Alle fünf Wellen ein Großkampfschiff, jede Welle etwas stärker'] }
        : { stars: ['Alle Wellen überstehen', '… mit mindestens 50 % Hülle', '… mit mindestens 80 % Hülle'], points: ['Alle Wellen überstanden: 1.000, dazu bis 2.000 nach eigener Hülle'] };
      case 'hive': return { stars: ['Kern zerstören und entkommen', '… ohne dass der Hive alarmiert wird (Unruhe unter 75 %)', '… und höchstens zweimal die Wand berührt'], points: ['Kern 1.500 + 1.000, entkommen 1.500, dazu bis 2.000 nach eigener Hülle; Funde im Gewebe 250 bis 400', 'Der Hive schläft: Wandberührungen, Schüsse in die Wand, zerstörte Brutsäcke und Verweilen machen ihn unruhig – dann erwachen Schläfer, alarmiert kommen Späher'] };
      case 'nest': return { stars: ['Das Nest ausheben', '… in unter 4 Minuten', '… in unter 2:30 Minuten'], points: ['Brutöffnung 200, Kern 1.500, dazu bis 2.000 für Tempo (je Sekunde unter 5 Minuten fast 7)', this.side === 'khaak' ? 'Zwei Nebennester (je 750, brüten Späher-Cluster) und vier Turmplattformen (je 200) – freiwillige Ziele' : 'Zwei Nebennester (je 750, schicken Xenon-N-Drohnen) und vier Turmplattformen (je 200: Gatling, Zwillingskanone, schwerer Laser) – freiwillige Ziele'] };
      default: return null;
    }
  }
  /** Flucht: Ladezeit des Sprungantriebs (höhere Stufen länger) */
  private get fluchtT(): number { return FLUCHT_T * (1 + (this.level - 1) * 0.08); }
  private level: Level;
  private mode: Mode;
  /** Kampf aus der Spielwelt: Ort, Szene und Umstand (im Kampfmenü leer) */
  private place: Place | null;
  private r: () => number;
  /** Hive (Einsatz „Ins Innere des Hives“): Schlauch, Flucht (Einsturzfront), ausgelöste Hinterhalte, Wandberührungen */
  private tube: HiveTube | null = null;
  private hiveEsc = false;
  private collapseY: number | null = null;
  private escT = 0;
  private wallCd = 0;
  private wallHits = 0;
  private sacsLeft = 0;
  /** Unruhe des Hives (0–100), höchster Wert, Ruhezeit, Verweilen, zuletzt gemeldete Stufe, Takt der Schließmuskeln */
  private unrest = 0;
  private unrestMax = 0;
  private calmT = 0;
  private lingerT = 0;
  private unrestLvlShown = 0;
  private gateTime = 0;
  private alarmCd = 0;
  private debrisT = 2;
  /** Funde im Gewebe und gerade angezeigter Logbucheintrag */
  private relics: { x: number; y: number; kind: 'log' | 'kristall'; log?: number; side: -1 | 1; got: boolean }[] = [];
  /** Seitenkammern: offen? (verschlossene öffnen sich über die Leuchtknoten); Leuchtknoten, Sporenwolken */
  private pocketOpen: boolean[] = [];
  private nodes: { x: number; y: number; step: number; lit: boolean; flash: number }[] = [];
  private nodeNext = 0;
  /** Knoten, über dem der Jäger gerade schwebt (-1: keiner) – jeder Überflug zählt einmal */
  private nodeIn = -1;
  /** Nebengänge: Öffnung 0–1 und Ziel (versteckte gehen auf, Scheingänge zu) */
  private branchOpen: number[] = [];
  private branchGoal: number[] = [];
  /** Takt der Fasern beim Durchgleiten des weichen Saums */
  private tissueT = 0;
  /** Raumklang: nächster Tropfen, Knarzen oder Atemzug */
  private ambT = 2;
  /** Bildvarianten dieses Flugs: Schlund am Einflug, Herz unter dem Kern */
  private hiveLook: { schlund: 'a' | 'b'; herz: 'a' | 'b' } = { schlund: 'a', herz: 'a' };
  /** Aderwellen: laufen als Ringe von zufälligen Punkten durch das Adernetz (wave) bzw. flackern als Fleck auf */
  private veinWaves: { x: number; y: number; t: number; life: number; wave: boolean; size: number }[] = [];
  private veinT = 0;
  /** Wandschmuck im Hive: Kristallgruppen und Brutsäcke (Bilder), halb ins Gewebe eingewachsen */
  private hiveDecor: { x: number; y: number; img: string; size: number; rot: number }[] = [];
  /** Karte im Kopf: gesehene Felder (HIVE_MAP_CELL Punkte) – das Radar zeigt nur sie */
  private mapSeen: Uint8Array | null = null;
  /** Ilms Plan: alle Felder im Labyrinth (einmal berechnet, wenn er gefunden ist) */
  private mapPlan: Uint8Array | null = null;
  private mapT = 0;
  /** lebende Wand: wie lange der Jäger schon reglos im Gewebe hängt, und ob es ihn gerade festhält (Wandpunkt) */
  private stickT = 0;
  private grab: { x: number; y: number; t: number } | null = null;
  /** Echo-Schläfer: folgt lautlos, solange er nicht im Licht ist; cd: bis er wieder auftaucht */
  private echo: { x: number; y: number; lit: boolean } | null = null;
  private echoCd = 0;
  private spores: { x: number; y: number; r: number; cd: number }[] = [];
  /** alle Fragmente gefunden: die Naht des Kerns ist bekannt (Kern nimmt mehr Schaden) */
  private coreWeak = false;
  /** Herzschlag des Hives: Zeit bis zum nächsten Schlag, Nachleuchten des letzten */
  private beatT = 1;
  private beatPulse = 0;
  /** unheimliche Ereignisse: Zeit bis zum nächsten, das laufende */
  private eventT = 12;
  private lastEv: HiveEv | null = null;
  private hEvent: { kind: HiveEv; t: number; dur: number; x: number; y: number; e?: Enemy; side?: -1 | 1; pts?: { x: number; y: number; a: number }[]; txt?: string[] } | null = null;
  /** angezeigtes Logbuch-Fragment: hold = das Spiel steht, bis man tippt; danach blendet es über t s aus */
  private logShow: { text: string; t: number; hold: boolean } | null = null;
  /** Lage des Logbuch-Kastens auf dem Bildschirm (zum Antippen) */
  private logRect: [number, number, number, number] = [0, 0, 0, 0];
  /** geweckte Schläfer an den Wänden (ohne Kernwache) */
  private woken = 0;
  /** Würfel nur für Raketen-Eigenarten und Turmversatz (eigene Folge, damit der Rundenablauf gleich bleibt) */
  private rv: () => number;
  private gear: Gear;
  private score: Score;
  private cards: Record<string, number> = {};
  // Welt und Kamera
  private WW = 900;
  private WH = 1300;
  private camX = 0;
  private camY = 0;
  /** aktueller Zoom (gleitet zur gewählten Stufe) */
  private zoom = readZoom();
  private zoomGoal = this.zoom;
  // Spieler
  private px = 0;
  private py = 0;
  /** Schub 0…1 (für Triebwerksflamme) */
  private thrust = 0;
  private pvx = 0;
  private pvy = 0;
  private hull = 100;
  private minHull = 100;
  private shield: number;
  private shieldWait = 0;
  private shieldHit = 0;
  private fireCd = 0;
  /** Blickrichtung des Jägers – die Bordkanonen feuern nur dorthin */
  private aimA = -Math.PI / 2;
  /** Trägheit beim Drehen: Drehgeschwindigkeit (rad/s) und der in diesem Takt gewünschte Wert */
  private yawV = 0;
  private yawWant = 0;
  /** Trägheit beim Schub: anliegender Schub als Vektor (Weltrichtung, Anteil des vollen Schubs) */
  private thrX = 0;
  private thrY = 0;
  /** Feuerart der Bordkanonen: versetzt (Rohr für Rohr) oder gebündelt (alle zugleich); nächstes Rohr beim Versetzen */
  private staggered = false;
  private gunIdx = 0;
  /** versetzt: Ziel der laufenden Runde (die erste Kugel legt es fest) und sein letzter Vorhaltepunkt */
  private roundE: Enemy | null = null;
  private roundX = 0;
  private roundY = 0;
  /** Finger auf der Feuertaste (99 = Autopilot) */
  private fireId: number | null = null;
  /**
   * PC-Steuerung (Maus und Tastatur): schaltet sich ein, sobald Maus oder Tastatur benutzt werden, und wieder aus,
   * sobald der Bildschirm berührt wird. Das Schiff dreht sich zur Maus; W/A/S/D (oder Pfeiltasten) geben Schub
   * aus Sicht des Schiffs – vorwärts, rückwärts und seitwärts.
   */
  private pc = false;
  private pcT = 0;
  private keys = new Set<string>();
  private mouseX = -1;
  private mouseY = -1;
  private mouseFire = false;
  /** Nachladen des Magazins: verbleibende und gesamte Zeit (Sekunden) – für die Anzeige */
  private reloadLeft = 0;
  private reloadMax = 1;
  private ringFlash = 0;
  /** Linker Sicherheitsrand des Geräts im Spielfeld (vom Host gesetzt) */
  safeL = 0;
  /** Unterkante der Leiste oben (vom Spielrahmen gemessen); bis dahin reicht die Sperre für verschobene Tasten */
  topBar = 56;
  /** Zielmarkierung nach einem Turmbefehl: Restzeit und Befehl (die passenden Gegner leuchten kurz auf) */
  private markT = 0;
  private markOrder: TurretOrder = 'alle';
  /** Magazin leer, wird nachgeladen (Anzeige zeigt dann 0 statt des schon wieder vollen Zählers) */
  private reloading = false;
  /** Reiseantrieb 0…1 */
  private cruise = 0;
  /** Vorhaltepunkt des anvisierten Gegners */
  private lock: { e: Enemy; x: number; y: number; ok: boolean; off: number } | null = null;
  /** Sticks: Größe, Deckkraft und Zonen des rechten Sticks (Einstellungen) */
  private stick: StickSettings = stickSettings();
  private get joyR(): number { return JOY_R * this.stick.size; }
  private get aimR(): number { return AIM_R * this.stick.size; }
  /** Zielhaltung: der Bug bleibt auf diesem Ziel, der rechte Stick wird zur Feuertaste (Lage und Finger) */
  private hold: Enemy | null = null;
  private holdPad: { id: number | null; x: number; y: number } | null = null;
  /** Lenkachse (Steuerung „Lenkrad“) */
  private lenk: LenkSetup = { axis: 'h', flip: false };
  /** Vorhaltepunkte aller Gegner in Feuerreichweite (das Hauptziel ist lock) */
  private leads: { e: Enemy; x: number; y: number }[] = [];
  private missileCd = 2;
  private missilesUsed = 0;
  /** Kettenblitze im Bild: Pfade (je Sprung eine gezackte Linie), Restzeit */
  /** Störblitz: Ionenwolken an den Einschlägen – wer hineinfliegt, ist gelähmt */
  private ions: { x: number; y: number; t: number; seed: number }[] = [];
  private zaps: { paths: [number, number][][]; fil: [number, number][][]; forks: [number, number][][]; hits: [number, number][]; t: number; max: number; /** Störblitz (andere Farbe) */ emp?: boolean }[] = [];
  /** Triebwerksrauch (eigenes Schiff und Staffel); Düsen des eigenen Schiffs in Weltlage (beim Zeichnen ermittelt) */
  private smoke = new Smoke();
  private jetPts: { x: number; y: number; w: number; col: string }[] = [];
  private smokeAcc = 0;
  /** ausgelöste Spezialfähigkeiten (Flugschule) */
  private specials = 0;
  /** Auslöseblitz an der Spezialtaste: Restzeit (s) und zuletzt gesehene Zahl der Auslösungen */
  private specFlash = 0;
  private specSeen = 0;
  /** Flugschule: Lektion (Steuerung) und Ablauf; neue Bestzeit */
  private schoolCfg: SchoolCtrl | null = null;
  private school: FlightSchool | null = null;
  private schoolNew = false;
  /** Spielbarer Anfang (prolog.ts): Regie; die Kampfkamera, auf die sie zurückblendet */
  private prologOn = false;
  private prolog: Prolog | null = null;
  private prologMark: PrologMark | null = null;
  /** Pause zwischen zwei Schüssen der Werfttürme; der Zwei-Mann-Flügel Dren */
  private prologCd = 1.8;
  private prologTune: 'unruhe' | 'kampf' | null = null;
  private camNorm: [number, number, number] | null = null;
  private dashCd = 0;
  private dashT = 0;
  // Ausrüstung: Schiff, Bordwaffe, Turmwaffe, Schild
  private readonly ship: ShipDef;
  /**
   * Größe des Frachters (M-Klasse) im gewählten Maßstab: so groß, dass seine Gatling-Türme so groß sind wie die Türme
   * der Cobra (Bild, Turmplätze, Trefferzone und Anzeigen wachsen mit)
   */
  private readonly fk: number;
  private wpn: GameGun;
  /** Waffenart (für den Schussklang) */
  private readonly wpnId: string;
  private readonly tw: GameGun;
  /** Schuss im Magazin bzw. in der Salve; Zeit ohne Feuern (danach ist das Magazin wieder voll) */
  private mag = 0;
  private idle = 0;
  /** Nachbrand haftender Geschosse: Gegner, Schaden pro Sekunde, Restzeit */
  private readonly sh: ShieldDef;
  /** Effekte der Schiffsmodifikationen */
  private readonly mods: ModStats;
  /** Waffenüberladung, Nachbrenner: Restzeit */
  private odT = 0;
  /** Durchbrand (Waran): Restzeit, in der die Bugkanonen S-Schiffe durchstoßen */
  private speerT = 0;
  private sprintT = 0;
  /** Feuerleitung (Cobra): Restzeit, markiertes Ziel und wo es zuletzt war (für das Folgeziel) */
  private flT = 0;
  private flE: Enemy | null = null;
  private flAt: { x: number; y: number; kind: string; cls: string; parent: Enemy | null } | null = null;
  /** Waffenplätze: mit Bordkanone bzw. mit Raketenwerfer (seitliche Lage) */
  private guns: number[] = [];
  private launchers: number[] = [];
  private mDef: MissileDef = MISSILES.lenk;
  /** Raketen im Lager */
  private ammo = 0;
  /** Gegner bei starken Schiffen: Anzahl (Faktor) sowie Hülle und Schaden (Faktor) */
  private foeCount = 1;
  /** Stärke des eigenen Schiffs (Mamba = 1): bestimmt Menge und Mischung der Gegner, nicht ihre Werte */
  private power = 1;
  /** Jäger, die gleichzeitig auf dich anfliegen dürfen (die übrigen kreisen in Abstand) */
  private attackCap = 2;
  /**
   * Großschiff-Faktor (Träger): Ein Schiff dieser Größe zieht ganze Flotten an – mehr Gegner je Welle, mehr Gruppen und
   * Schwärme, mehr Angreifer zugleich, höhere Obergrenzen auf dem Feld, Nachschub dichter hintereinander. Sonst 1.
   */
  private big = 1;
  /** abgegebene Salven der Bordkanonen (für Tests: Geschosse können schon getroffen haben und weg sein) */
  fired = 0;
  /** Wellen bis zum Sprungtor: große Schiffe fliegen eine längere Route */
  private nWaves = NORMAL_WAVES;
  /** Deckkraft der Hülle/Schild-Anzeige über den Gegnern (Einstellung, 0 = aus) */
  private barAlpha = enemyBars();
  /** Gegnerstärke aus dem Entwicklungswerkzeug (beim Start der Runde gelesen) */
  private tune = enemyTune();
  /** Test „Fraktionen gegeneinander“ (je Bild aus den Einstellungen; nur mit dem Zerstörer der Hegemonie) */
  private foesOn = false;
  private tuneVer = enemyTuneVersion();
  /** Türme des eigenen Schiffs: Pause und Richtung; beim Träger je Turm eigene Art (Waffe, Drehtempo, Bild, L-Turm) */
  private pTur: ({ cd: number; a: number; mag: number; w?: GameGun; turn?: number; type?: string; L?: boolean; g?: number; /** Raketenturm: noch zu startende Raketen der Salve und Vorrat */ salvo?: number; ammo?: number; /** nächstes Rohr (Mehrlingstürme) */ barrel?: number; /** Sekunden seit dem letzten Schuss (Nachladen in Ruhe) */ idle?: number; /** Hetzer: Schüsse der laufenden Kette */ seq?: number; /** Schlächter: Restzeit des Feuerstoßes, zusammenhängende Kontaktzeit und ihr Ziel */ burn?: number; cut?: number; cutE?: Enemy | null; /** Schlächter: Glut des Strahlkopfs (1 = eben abgeschaltet, kühlt ab) */ heat?: number; /** Turm am Bauch (unter dem Rumpf verborgen) */ b?: boolean; /** Bauchturm: Lichtschein am Rumpfrand (Schiffslage in Spielpunkten, Restzeit 1 … 0) */ gl?: { x: number; y: number; t: number; col: string; k: number } } & TurretMem)[] = [];
  /** Drehtempo der Türme (rad/s) und Turmart (für das Bild) */
  private turTurn = 5;
  private turType = 'puls';
  /** Schwere L-Türme (Zerstörer): Schwenkwinkel zur Blickrichtung (0 = geradeaus, positiv = nach außen), Pause, Magazin, Rückstoß, Mündungsfeuer */
  private pL: ({ rel: number; cd: number; mag: number; recoil: number; flash: number } & TurretMem)[] = [];
  private lt: GameGun | null = null;
  private lTurn = 1;
  private lTurType: LTurretId = 'plasma';
  /** Turmbefehle der M- und L-Türme (gemerkt) und ein laufendes Wischen am Befehlsknopf */
  orders = readOrders();
  private orderDrag: { id: number; which: OrderKey; x0: number; y0: number; pick: string | null } | null = null;
  /**
   * Torpedo zielen (Dragon): Spezialtaste halten – ein Zielkreis erscheint, die Taste wird zum Steuerknüppel für den
   * Kreis (Weltpunkt rx, ry), Loslassen erfasst das Ziel darunter und feuert. Kurz tippen feuert aufs aktuelle Ziel.
   */
  /** Zeitlupe beim Torpedozielen: schon verbrauchte echte Zeit */
  private torpSlow = 0;
  private torpAim: { id: number; ox: number; oy: number; kx: number; ky: number; t0: number; on: boolean; rx: number; ry: number; pick: Enemy | null } | null = null;
  /** Staffel (eigene Begleitschiffe) */
  private wings: Wing[] = [];
  /** Auf der taktischen Karte gewähltes Ziel: alle Begleiter greifen es an */
  private wingFocus: Enemy | null = null;
  /** Startabstand zwischen zwei Schiffen aus dem Hangar */
  private launchCd = 0;
  private wingsPlaced = false;
  /** Strahler: Strahlen dieses Bilds (von – bis) für die Darstellung */
  private beams: [number, number, number, number][] = [];
  /** Strahlentürme: Strahlen dieses Bilds (von – bis) */
  /** Strahlen der Türme: Anfang, Ende, Farbe und Breite (Faktor; sonst Strahlenturm) */
  private tBeams: [number, number, number, number, string?, number?][] = [];
  private dashVx = 0;
  private dashVy = 0;
  private droneA = 0;
  /** Blickrichtung je Drohne: zum letzten Ziel, sonst wie der Jäger */
  private droneAim: number[] = [];
  private droneCd = 0;
  // Mitte der Route (bzw. der Station): Position, Ziel des aktuellen Abschnitts, Tempo; die Schutzziele liegen darum
  private fX = 0;
  private fY = 0;
  private fGoal = 0;
  private fVy = 0;
  /** Schutzziele des Einsatzes (Frachter, Station, Bergungsschiff); leer bei Überfall und Nest */
  private wards: Ward[] = [];
  private readonly mission: Mission;
  // Einsätze: Ladung des Sprungantriebs (Flucht, 0…1), Container und Wracks (Bergung), Piratenfrachter (Überfall)
  private charge = 0;
  private crates: Crate[] = [];
  private crateLost = 0;
  private crateDone = 0;
  private cargoTotal = 0;
  private cargoKilled = 0;
  private cargoEscaped = 0;
  private firstCargoT = -1;
  /** Flucht: Großkampfschiff gegen Ende schon unterwegs */
  private fluchtBoss = false;
  private gateX = 0;
  private gateY = 0;
  private grpN = 0;
  /**
   * Staffeln der Hegemonie-Jäger: Mitglieder in Reihenfolge (das erste ist der Staffelführer; fällt er, rückt das nächste
   * nach), Angriffsphase des Führers (Anflug – Durchziehen – Ausholen) und der Punkt, zu dem er ausholt
   */
  private hegSqs = new Map<number, { m: Enemy[]; phase: 'run' | 'pass' | 'extend'; t: number; ex: number; ey: number; side: 1 | -1; n0: number; bomber?: boolean; carrier?: Enemy; home?: boolean; fired?: boolean }>();
  /** Träger der Hegemonie: Staffelplätze (Art, Zustand, Restzeit, gestartete Staffel), nächste Startbucht */
  private carriers: { e: Enemy; slots: { type: 'j' | 'b'; state: 'ready' | 'out' | 'home' | 'refit' | 'rebuild'; t: number; sq?: number }[]; bay: number }[] = [];
  /** in dieser Runde schon ein Träger aufgetaucht */
  private carrierSpawned = false;
  private sqN = 0;
  /** Kha'ak-Cluster: Mitte, Tempo, Drehung der Wabe, Flugrichtung */
  private clusters = new Map<number, { x: number; y: number; vx: number; vy: number; ang: number; kind: EKind; mass: [number, number][][] }>();
  // Welt-Objekte
  private enemies: Enemy[] = [];
  private bullets: Bullet[] = [];
  private missiles: Missile[] = [];
  private eMissiles: EMissile[] = [];
  private pickups: Pickup[] = [];
  private rocks: Rock[] = [];
  private mines: Mine[] = [];
  private section: Section = 'none';
  private sectionPlan: Section[] = [];
  /** Wrackfeld (Deckung für alle) und Gravitationsanomalie; Licht kommt aus dieser Richtung (rad); Aufleuchten neuer Wracks */
  private cover: CoverWreck[] = [];
  private anomaly: (Anomaly & { fade: number }) | null = null;
  private lightA = -2.3;
  private coverIntro = 0;
  /** Sperre nach einem Stoß aus dem Kern der Anomalie */
  private coreCd = 0;
  /** Nebel: Dichte 0–1 (blendet beim Abschnittswechsel weich ein und aus) und Zeichenfläche für den Schleier */
  private fog = 0;
  private fogCv: HTMLCanvasElement[] = [];
  /** Lichtblitze für den Nebel: Explosionen erhellen den Dunst um sich (Weltpunkte, Radius, Farbe, Lebensdauer) */
  private flares: { x: number; y: number; r: number; color: string; t: number; max: number }[] = [];
  /**
   * Rauchringe der Splittergranaten: ein Ring senkrecht zur Flugachse – von oben (mit kleinem Blickwinkel von hinten)
   * fast ein Strich quer zur Flugbahn, an den Enden am dichtesten. a = Flugrichtung, R = Radius (wächst), Drift mit dem
   * Schwung der Granate
   */
  private smokeRings: { x: number; y: number; vx: number; vy: number; a: number; t: number; max: number; R: number; seed: number; /** blaue Mündungswolke des XL-Turms */ blue?: boolean }[] = [];
  /** elektrische Entladungen (Mündungsblitze der XL-Türme): Mittelpunkt, Richtung, Reichweite, Alter */
  private muzzleZaps: { x: number; y: number; a: number; r: number; t: number; max: number }[] = [];
  /** glühende Schneise der XL-Granaten: Abschnitte mit Alter */
  private xlTrails: { x1: number; y1: number; x2: number; y2: number; t: number; red?: boolean }[] = [];
  /** Gewitter im Nebel: aufleuchtende Wolkenpartien, manchmal mit sichtbarem Blitz; nächstes Wetterleuchten in stormT s */
  private storms: { x: number; y: number; r: number; t: number; max: number; flick: number; bolt: [number, number][][] | null }[] = [];
  private stormT = 3;
  private fogWarm = 0;
  /** Helligkeit des laufenden Nebelfelds (0,5 dunkler Qualm … 1,5 leuchtendes Gas), je Feld neu gewürfelt */
  private fogTone = 1;
  /** diese Runde im Nebel (ganze Runde, ab Welle 1) */
  private fogged = false;
  // Ablauf
  private wave = -1;
  private waveT = 0;
  private banner = 0;
  /** Anzeigedauer des Banners (für das Einblenden) */
  private bannerMax = 2.4;
  private bannerText = '';
  private bannerSub = '';
  private kills = 0;
  private loot = 0;
  private bossKills = 0;
  private bossT = -1;
  private time = 0;
  private gateT = -1;
  private endT = -1;
  /** fail: Einsatzziel verfehlt (zu wenige Container, alle Piratenfrachter entkommen) */
  private outcome: 'win' | 'freighter' | 'player' | 'fail' | null = null;
  private choosing: Card[] | null = null;
  private pendingSpawn = -1;
  /** Zähler der Lanzenschüsse (Überladung) */
  private railN = 0;
  /** Pause nach dem Abschuss eines Großkampfschiffs, bis das nächste kommen darf (s) */
  private bigCd = 0;
  /** Verstärkung einer Welle: kommt einige Sekunden später von anderer Seite */
  /** full: volles Großkampfschiff (zweiter Xenon K der letzten Welle), sonst Großziel */
  private reinforce: { t: number; kinds: EKind[]; from: number; swarm?: boolean; carrier?: boolean; full?: boolean; /** Hegemonie: Jägerstaffel (Größe) bzw. Schiff; Bomberstaffel */ hegSq?: number; heg?: HegKind; hegBomb?: boolean }[] = [];
  /** Elite-Gegner, die in dieser Welle noch kommen, und dafür in Frage kommende Gegner */
  private eliteLeft = 0;
  private eliteRest = 0;
  /** Sprengung eines Rächers: zündet nach kurzer Zeit */
  private blasts: { x: number; y: number; t: number; dmg: number }[] = [];
  private shake = 0;
  // viele Teilchen für große Explosionen (leistungsstarkes Gerät)
  private fx = Object.assign(new Particles(), { max: 1500 });
  /** zerbrechende große Schiffe (Abschuss-Folge) */
  private dying: { e: Enemy; vis: number; t: number; max: number; next: number; key: string; /** das eigene Schiff: Bild auf quadratischer Fläche */ own?: HTMLImageElement | HTMLCanvasElement; /** Bruchstücke (Großkampfschiff), nach und nach vorbereitet */ cut?: HullCut[]; /** Bruch eines kleineren Schiffs, während es brennt vorbereitet */ plan?: { steps: (() => void)[]; launch: () => void } | null; parts?: { w: Wreck; ox: number; oy: number }[] }[] = [];
  private floats = new Floaters();
  private stars = new Starfield(170, 31);
  /** Kampf-Schauplatz (wenn der Kampf nicht aus einem Sektor mit eigener Szene kommt) */
  private backdrop: BattleBackdrop | null = null;
  private bgSeed = 1;
  private w = 1;
  private h = 1;
  // Eingabe
  private joy: { id: number; ox: number; oy: number; kx: number; ky: number } | null = null;
  /** Zwei Sticks: rechter Stick zum Zielen und Feuern */
  private aim: { id: number; ox: number; oy: number; kx: number; ky: number } | null = null;
  private readonly ctrl: ControlMode;
  /** Lanzenblitze: von – bis, Restzeit, Farbe */
  /** Lanzenstrahlen: t läuft von max auf 0; heavy = schwerer L-Turm (breiter, heller, glüht länger nach) */
  private rails: { x1: number; y1: number; x2: number; y2: number; t: number; max?: number; heavy?: boolean; seed?: number; color: string }[] = [];
  private done: GameResult | null = null;

  constructor(cfg: GameCfg, private side: Side) {
    this.level = cfg.level;
    this.mode = cfg.mode === 'endless' ? 'endless' : cfg.mode ?? 'normal';
    // Endlos gibt es als Geleitschutz und als reines Überleben
    this.mission = this.mode === 'endless' ? (cfg.mission === 'ueberleben' ? 'ueberleben' : 'geleit') : cfg.mission ?? 'geleit';
    this.r = rng(cfg.seed);
    // eigener Würfel für Raketen-Eigenarten und Turmversatz: ändert den Ablauf der Runde (Wellen, Gegner) nicht
    this.rv = rng(cfg.seed ^ 0x5eed);
    this.bgSeed = cfg.seed & 0xffff;
    this.gear = cfg.gear ?? { weapon: 1, shield: 1, engine: 1 };
    this.mutator = findMutator(SHOOTER_MUTATORS, cfg.mutator);
    this.place = cfg.place ?? null;
    const lo: Loadout = cfg.loadout ?? loadout();
    this.schoolCfg = cfg.school ?? null;
    this.ctrl = cfg.school ? (cfg.school === 'pc' ? 'zwei' : cfg.school) : cfg.controls ?? (cfg.loadout ? 'eins' : controlMode());
    this.lenk = cfg.lenk ?? lenkSetup();
    if (this.ctrl === 'zwei') this.controls = [
      'Zwei Sticks: links hinhalten und ziehen zum Fliegen, aus Sicht des Jägers – nach oben Schub geradeaus, zur Seite seitwärts, nach unten rückwärts – seitwärts und rückwärts schwächer (Jäger gleiten fast mit vollem Tempo seitwärts, große Schiffe nur träge); der Jäger driftet mit Trägheit',
      '„Halten“ neben der Spezialtaste: das grün erfasste Ziel bleibt vor dem Bug – rechts wird der Stick zur Feuertaste mit Fadenkreuz, links kreist du frei um das Ziel; nochmal tippen löst',
      'Rechts hinhalten und ziehen zum Zielen: der Jäger dreht sich dorthin (so entsteht auch Drift); über den Ring hinaus feuern die Bordkanonen – mit kurzem Vibrieren',
      'Raketen (R) suchen ihr Ziel selbst, Spezialtaste darüber; ohne Gegner in der Nähe schaltet der Reiseantrieb zu',
      'Gegner kommen von weit her – fang sie ab, bevor sie den Frachter erreichen',
    ];
    if (this.ctrl === 'lenk') {
      const { axis, flip } = this.lenk;
      const fire = axis === 'h' ? (flip ? 'unter' : 'über') : flip ? 'links' : 'rechts';
      this.controls = [
        'Links fliegen wie bei zwei Sticks: nach oben Schub geradeaus, zur Seite seitwärts, nach unten rückwärts',
        axis === 'h'
          ? `Rechts die Lenkachse: Daumen nach links oder rechts schieben dreht den Jäger – je weiter aus der Mitte, desto schneller. Über die gestrichelte Feuerlinie ${fire} der Achse schieben: feuern – lenken und feuern geht mit einem Daumen`
          : `Rechts die senkrechte Lenkachse: Daumen nach oben dreht nach links, nach unten nach rechts – je weiter aus der Mitte, desto schneller. Über die gestrichelte Feuerlinie ${fire} der Achse schieben: feuern`,
        'Raketen (R) suchen ihr Ziel selbst, Spezialtaste darüber; ohne Gegner in der Nähe schaltet der Reiseantrieb zu',
        'Gegner kommen von weit her – fang sie ab, bevor sie den Frachter erreichen',
      ];
    }
    if (cfg.mission === 'ueberleben') this.controls = this.controls.map((c) => c.replace('Gegner kommen von weit her – fang sie ab, bevor sie den Frachter erreichen', 'Gegner kommen aus allen Richtungen – in Bewegung bleiben, nicht einkreisen lassen'));
    this.ship = SHIPS[lo.ship];
    this.fk = Math.max(1, (SHIPS.cobra.size * 0.1) / F_GAT.size);
    this.controls = [...this.controls, 'Großkampfschiffe: Generatoren zerstören, dann ist der Rumpf offen; unter einem Drittel Hülle liegt der Reaktor frei (doppelter Schaden). Brücke, Triebwerke und Hangar lassen sich einzeln ausschalten. Auf dem Schiffsriss (links oben, quer oben in der Mitte) ein System antippen: Türme, Raketen und Staffel nehmen es zuerst'];
    if (this.ship.guns.length > 1) this.controls = [...this.controls, 'Feuer-Taste rechts über der Spezialtaste (am PC: F): Bordkanonen gebündelt (alle Rohre zugleich) oder versetzt (Rohr für Rohr im gleichmäßigen Takt) – je Waffe gemerkt'];
    this.controls = [...this.controls, 'Auge-Taste neben dem Zoom: freie Sicht (ziehen verschiebt, zwei Finger zoomen, Schiff antippen = folgen), nochmal: Beobachter, der dem Gefecht folgt. Radar antippen: taktische Karte in Zeitlupe – dort einen Gegner antippen, und die Staffel greift ihn an'];
    if (wingCount(lo.wing)) this.controls = [...this.controls, 'Staffel: Knopf „ST“ antippen (am PC: G) oder von ihm weit ins Feld ziehen – die Zeit läuft langsam, und du zeichnest ein Manöver: Linie = Angriffsbahn, zwei Linien = Zange, Gegner umkreisen = einkesseln, dich selbst umkreisen = Schutzring, Zickzack = Sturmangriff (alle 25 s), Linie zu dir = Rückruf, Gegner antippen = Ziel. Kurz wischen gibt wie bisher einen Dauerbefehl'];
    if (this.ship.turrets.length) this.controls = [...this.controls, `Turmbefehle: Knopf ${this.ship.lMounts?.length ? '„M“ bzw. „L“' : '„M“'} links halten und wischen – nach oben alle Ziele, links zuerst S-Schiffe (Jäger), rechts M-Schiffe (Boote), unten L-Schiffe (Fregatte, K-Segment); antippen schaltet weiter. Raketen schießen die M-Türme nur bei „alle“ und „S“ ab`];
    // schwere Waffen nur auf L-Plätzen, sonst der Pulslaser
    const wOk = weaponFits(WEAPONS[lo.weapon], SHIPS[lo.ship].gunSize);
    const wd = WEAPONS[wOk ? lo.weapon : 'puls'], td = TURRETS[lo.turret];
    this.mods = cfg.mods ?? (cfg.loadout ? {} : modStats(lo.ship));
    // eigenes Schiff aus dem Sektor: kommt mit seinen Schäden ins Gefecht
    if (cfg.startHull != null) this.hull = clamp(cfg.startHull * 100, 5, 100);
    this.wpnBase = gameGun(weaponGun(wd, this.ship.gunSize), wd);
    // Werftabstimmung: für dieses Schiff entworfene Waffe trifft härter
    this.wpnBase.dmg *= nativeK(this.ship, wOk ? lo.weapon : 'puls');
    // Blitzwaffen je Schiff abgestimmt (Cobra: vier Türme decken große Ziele, der Blitz ist dort etwas schwächer)
    if (wd.chain && this.ship.chainK) this.wpnBase.interval /= this.ship.chainK.rate;
    this.wpnId = wOk ? lo.weapon : 'puls';
    this.staggered = fireStaggered(this.wpnId as WeaponId);
    this.wpn = this.wpnMods();
    this.tw = gameGun(td.gun, td);
    // Drehtempo der Türme aus den Daten (Pulsturm 180°/s = bisheriges Tempo)
    this.turTurn = (5 * td.turn) / 180;
    this.turType = lo.turret;
    this.mag = this.wpn.mag;
    this.sh = SHIELDS[lo.shield];
    this.pTur = this.ship.turrets.map((_, i) => {
      // Raketentürme starten leicht versetzt (bis gut eine halbe Sekunde), statt alle im selben Augenblick
      if (!this.ship.groups) return { cd: this.tw.missile ? this.rv() * 0.6 : 0, a: -Math.PI / 2, mag: this.tw.mag, ammo: this.tw.missile ? this.tw.missile.salvos * this.tw.missile.n : undefined };
      // Träger: Art je Turmgruppe
      const t = turretOf(lo, this.ship, i), w = gameGun(t.def.gun, t.def);
      w.dmg *= nativeK(this.ship, t.id);
      return { cd: w.missile ? this.rv() * 0.6 : 0, a: -Math.PI / 2, mag: w.mag, w, turn: (5 * t.def.turn) / 180, type: t.id, L: t.L, b: this.ship.belly?.[i], g: this.ship.turretGroup?.[i], ammo: w.missile ? w.missile.salvos * w.missile.n : undefined };
    });
    // Staffel: Begleitschiffe aus dem Hangar (Träger) bzw. Flügelleute in Formation
    this.initWings(lo);
    // schwere L-Türme an der Bordwand (nur Zerstörer)
    const ltd = LTURRETS[lo.lturret ?? 'plasma'];
    if (this.ship.lMounts?.length) {
      this.lt = gameGun(ltd.gun, ltd);
      this.lTurn = (5 * ltd.turn) / 180;
      this.lTurType = lo.lturret ?? 'plasma';
      this.pL = this.ship.lMounts.map(() => ({ rel: 0, cd: 0, mag: this.lt!.mag, recoil: 0, flash: 0 }));
    }
    // Bordkanonen auf allen Waffenplätzen; Raketenwerfer haben (seit X4 9.0) eigene Plätze – nur bei manchen Schiffen
    this.guns = [...this.ship.guns];
    // jeder Raketenwerfer feuert aus seiner Lage im Bild (sonst aus der Mitte)
    this.launchers = this.ship.x4.launchers ? this.ship.launcherPos ?? new Array<number>(this.ship.x4.launchers).fill(0) : [];
    this.mDef = MISSILES[lo.missile ?? 'lenk'];
    this.ammo = this.ammoMax;
    // Stärke des Schiffs gegenüber der Mamba (Haltbarkeit × Feuerkraft): die Gegner werden zahlreicher, ab dem
    // 2,5-Fachen zusätzlich zäher und gefährlicher – so bleibt der Kampf mit den Originalwerten fordernd
    const durability = (this.ship.hull + this.ship.shield) / 2;
    // Feuerkraft: Dauerleistung aller Bordkanonen und Türme (X4-Werte), zwei S-Pulslaser der Mamba = 1
    // Raketen zählen mit: Salvenschaden je Nachladezeit, in X4-Schaden umgerechnet (eine Lenkrakete ≈ Bosonenlanze S),
    // nur zu einem Drittel – das Lager ist begrenzt
    const mX4 = MISSILE_DMG * this.mDef.dmg * (this.mDef.split ?? 1) / (DMG_SCALE * 6);
    const missileDps = this.launchers.length ? ((this.launchers.length * 2 / this.mDef.slots) * mX4) / (this.missileCdMax / TIME) / 3 : 0;
    const turretDps = this.ship.groups
      ? this.ship.turrets.reduce((sum, _, i) => { const t = turretOf(lo, this.ship, i); return sum + effectiveDps(t.def.gun, t.def.beam) * nativeK(this.ship, t.id); }, 0)
      : this.ship.turrets.length * effectiveDps(td.gun, td.beam);
    // Staffel: ihre Bordkanonen zählen zur Hälfte (sie können abgeschossen werden und sind nicht immer im Kampf)
    const wingDps = this.wings.reduce((sum, w) => sum + Math.max(1, w.def.guns.length) * effectiveDps(weaponGun(WEAPONS[w.wType], w.def.gunSize), WEAPONS[w.wType].beam) + w.tur.length * effectiveDps(TURRETS[w.tType].gun, TURRETS[w.tType].beam), 0) * 0.5;
    const firepower = (this.guns.length * effectiveDps(weaponGun(wd, this.ship.gunSize), wd.beam) * nativeK(this.ship, this.wpnId) + turretDps + this.pL.length * effectiveDps(ltd.gun) + missileDps + wingDps) / (2 * sustainedDps(WEAPONS.puls.s));
    // langsame Schiffe (Zerstörer) können nicht überall zugleich sein: ihre Stärke zählt entsprechend weniger –
    // beim Träger nicht: seine Türme decken alle Seiten zugleich ab
    this.big = this.ship.aspect ? 2.5 : 1;
    const power = Math.sqrt(durability * firepower) * (this.big > 1 ? 1 : Math.min(1, this.ship.speed));
    // Gegner haben feste Werte (nur die Stufe macht sie zäher). Ein starkes Schiff bekommt dafür mehr Gegner,
    // mehr Gruppen gleichzeitig, eine schwerere Mischung, Großziele mitten in der Welle und eine längere Route.
    this.power = power;
    this.foeCount = clamp(Math.sqrt(power), 0.6, 3.6 * this.big);
    this.attackCap = clamp(Math.round(2 + Math.sqrt(power) * 1.4), 3, Math.round(8 * this.big));
    this.nWaves = NORMAL_WAVES + (power >= 3.5 ? 1 : 0) + (power >= 10 ? 1 : 0) + (this.mission === 'station' || this.mission === 'ueberleben' ? 1 : 0);
    // Schiffsbilder liegen als eigene Dateien vor: die dieser Seite sofort (darauf wartet der Ladebalken), der Rest danach
    preloadSprites(cfg.prolog ? undefined : SOON[this.mission === 'hive' ? 'hive' : side]);
    if (this.mission === 'hive') loadHiveTex();
    this.score = new Score(this.mutator?.mult ?? 1, 6);
    this.goals = pickGoals(this.mode === 'endless' ? ENDLESS_GOALS : this.mission === 'geleit' ? NORMAL_GOALS : MISSION_GOALS[this.mission === 'nest' ? 'nestKhaak' : this.mission], rng(cfg.seed ^ 0x77));
    this.shield = this.shieldMax;
    this.eyebrow = side === 'pirate' ? 'Piraten' : side === 'xenon' ? 'Xenon' : side === 'heg' ? 'Hegemonie' : 'Kha’ak';
    this.title = this.mode === 'endless' ? 'Endlos' : this.mission === 'bergung' ? 'Bergung' : this.mission !== 'geleit' ? MISSIONS[this.mission].name : side === 'pirate' ? 'Geleitschutz' : side === 'xenon' ? 'Abwehr' : side === 'heg' ? 'Vorstoß' : 'Invasion';
    const foe = side === 'pirate' ? 'Piraten' : side === 'xenon' ? 'Xenon' : side === 'heg' ? 'Schiffe der Hegemonie' : 'Kha’ak';
    this.intro = this.mission === 'station'
      ? `Deine Station wird angegriffen – ${foe} kommen in Wellen aus allen Richtungen. Sechs Stationstürme helfen dir; zerstörte Türme setzt du mit Reparatur-Fundstücken wieder instand. Zum Schluss greift ein Großkampfschiff an.`
      : this.mission === 'konvoi'
        ? `Drei Frachter fliegen weit auseinander zum Sprungtor. Die ${foe} teilen sich auf – du kannst nicht überall sein. Jeder Frachter, der das Tor erreicht, zählt.`
        : this.mission === 'flucht'
          ? `Ein beschädigter Frachter sitzt fest und lädt seinen Sprungantrieb. Die ${foe} wollen ihn vorher erwischen – halte sie fern, bis die Ladung voll ist. Gegen Ende kommt ein Großkampfschiff.`
          : this.mission === 'bergung'
            ? `Im Wrackfeld treiben ${CRATES} Container. Flieg nah heran, der Traktorstrahl koppelt an – dann zum Bergungsschiff schleppen. Mindestens ${CRATES_MIN} müssen ankommen. Treffer zerstören geschleppte Container, und die ${foe} greifen das Bergungsschiff an.`
            : this.mission === 'ueberfall'
              ? `Rollentausch: Ein Piratenkonvoi aus ${CARGO_N} Frachtern fliegt zum Sprungtor im Norden. Fang ihn ab, bevor er durch ist – Begleitjäger und Verstärkung aus dem Tor stellen sich dir in den Weg.`
              : this.mission === 'ueberleben'
                ? this.mode === 'endless'
                  ? `Kein Frachter, keine Station: nur dein Jäger gegen ${foe}. Welle um Welle aus allen Richtungen, alle fünf Wellen ein Großkampfschiff, jede Welle etwas stärker. Wie lange hältst du durch?`
                  : `Kein Frachter, keine Station: nur dein Jäger. Die ${foe} kommen in Wellen aus allen Richtungen, zum Schluss ein Großkampfschiff. Überleb alle Wellen.`
              : this.mission === 'hive'
                ? 'Durch die Öffnung ins Innere des Hives: ein gewundener, lebender Schlauch bis zum Kern. Die Wände brennen bei Berührung, Schließmuskeln ziehen sich im Takt zu, Kristallsperren musst du freischießen. Zerstöre zuerst die Brutöffnungen, dann den Kern – danach stürzt der Hive ein, und du musst zurück nach draußen.'
              : this.mission === 'nest'
                ? `Ein ${side === 'khaak' ? 'Kha’ak-Nest' : 'Xenon-Nest'} spuckt ununterbrochen Drohnen aus. Zerstöre erst die ${NEST_OPEN} Brutöffnungen – solange sie stehen, schützt ein Schild den Kern. Dann den Kern.`
                : this.mode === 'endless'
      ? `Welle um Welle – alle fünf Wellen ein Boss. Der Frachter wird zwischen den Wellen etwas repariert. Wie weit kommst du?`
      : side === 'pirate'
        ? 'Dein Frachter fliegt zum Sprungtor, Piraten lauern auf der Route. Fang sie ab, bevor sie ihn erreichen – Raketen- und Kanonenboote zuerst. Zum Schluss stellt sich der Piratenträger: erst die Flaktürme, und er startet Jäger von seiner Startbahn.'
        : side === 'xenon'
          ? 'Dein Frachter fliegt zum Sprungtor, Xenon fallen von allen Seiten ein. Fang sie weit draußen ab.' + (this.midBigWave >= 0 ? ` In Welle ${this.midBigWave + 1} und zum Schluss greift je ein Xenon K an: erst Laser-, Plasma- und Repeatertürme, dann der Kern.` : this.finalBigs ? ' Zum Schluss greift ein Xenon K an: erst Laser-, Plasma- und Repeatertürme, dann der Kern.' : ' Zum Schluss eine dichte Welle aus Fregatten, Korvetten und Schwärmen.')
          : side === 'heg'
            ? 'Dein Frachter fliegt zum Sprungtor, die Hegemonie stößt auf die Route vor. Ihre Jäger fliegen in Staffeln zu 6, 10 oder 15 im Dreieck und feuern gebündelt auf ein Ziel; fällt der Staffelführer, übernimmt der nächste. Korvetten und Fregatten haben feste Bugwaffen – nicht frontal vor ihnen bleiben.' + (this.finalBigs ? ' Zum Schluss ein Zerstörer: erst die Türme, dann der Rumpf.' : ' Zum Schluss eine Fregatte mit Begleitstaffeln.')
            : 'Kha’ak fallen über die Route her: Späher kommen als geschlossene Cluster und schwärmen erst kurz vor dem Ziel aus – oder sobald du einen triffst. Jäger feuern Kyon-Strahlen, die Schilde schnell durchbrennen; Abfangjäger springen aus dem Visier.' + (this.finalBigs ? ' Zum Schluss ein Brutschiff: Schildkristalle zerstören, Brutkammern stopfen, dann in den Herzkristall.' : ' Zum Schluss eine dichte Welle aus Korvetten, Abfangjägern und Clustern.');
    if (this.place) this.intro = `Schauplatz: ${this.place.name}.${this.place.note ? ' ' + this.place.note + '.' : ''} ${this.intro}`;
    // Abschnitte: Welle 2 und 3 mit Asteroiden oder Minen
    for (let i = 0; i < 40; i++) this.sectionPlan.push(this.mutator?.id === 'mines' ? 'mines' : i === 0 ? 'none' : this.r() < 0.45 ? (this.r() < 0.5 ? 'rocks' : 'mines') : 'none');
    // Wrackfeld und Gravitationsanomalie: je die Hälfte der Asteroiden- bzw. Minenabschnitte (eigener Zufall, damit sich
    // die übrige Abfolge nicht verschiebt); Test-Schalter erzwingt eine Umgebung schon ab Welle 1
    const er = rng(cfg.seed ^ 0xe11);
    this.lightA = -2.3 + (er() - 0.5) * 1.4;
    this.sectionPlan = this.sectionPlan.map((q) => {
      const forced = envTest();
      if (forced && this.mutator?.id !== 'mines') return forced;
      return q === 'rocks' ? (er() < 0.5 ? 'wracks' : 'rocks') : q === 'mines' && this.mutator?.id !== 'mines' ? (er() < 0.5 ? 'anomalie' : 'mines') : q;
    });
    preloadCover();
    // Nebel gilt für die ganze Runde: ab Welle 1 und auch zwischen den Wellen (etwa jede dritte Runde; nicht im
    // Wrackfeld, am Nest und beim Überfall). Eigener Zufall, damit sich die übrige Abfolge nicht verschiebt.
    const fr = rng(cfg.seed ^ 0x4e45);
    const fogOk = this.mission !== 'bergung' && this.mission !== 'nest' && this.mission !== 'ueberfall';
    const roll = fr() < 0.35;
    // im Hive nie: dort gibt es eigene Dunkelheit, Nebel darüber würde sie gleichmäßig aufhellen
    this.fogged = this.mission === 'hive' ? false : cfg.fog ?? (fogTest() || (fogOk && roll));
    this.fogTone = 0.5 + fr() * 1.0;
    if (this.fogged) this.fog = 1;
    if (this.schoolCfg) this.setupSchool(this.schoolCfg);
    if (cfg.prolog) { this.prologMark = cfg.prologMark ?? null; this.setupProlog(); }
  }

  // ---------- Spielbarer Anfang (Regie in prolog.ts) ----------

  /** keine Wellen, kein Nebel, keine Wertung: was geschieht, bestimmt das Drehbuch */
  private setupProlog(): void {
    this.prologOn = true;
    this.fogged = false;
    this.fog = 0;
    this.sectionPlan = this.sectionPlan.map(() => 'none');
    this.wings = [];
    this.goals.length = 0;
    // Dren fliegt mit, bis das Drehbuch ihn kämpfen lässt (Befehl nur hier, die Einstellung des Spielers bleibt unberührt)
    this.orders = { ...this.orders, w: 'landen' };
    this.wingsPlaced = true;
    this.eyebrow = 'Tag 214 · 03:12';
    this.title = 'Zhin-Werft';
    preloadProlog();
  }
  /** Punkte- und Kombozeile aus */
  get quiet(): boolean { return this.prologOn; }
  get cine(): boolean { return this.prologOn && (!this.prolog || this.prolog.cine); }

  private prologHost(): PrologHost {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const g = this;
    return {
      get px() { return g.px; }, set px(v) { g.px = v; }, get py() { return g.py; }, set py(v) { g.py = v; },
      get pvx() { return g.pvx; }, set pvx(v) { g.pvx = v; }, get pvy() { return g.pvy; }, set pvy(v) { g.pvy = v; },
      get aimA() { return g.aimA; }, set aimA(v) { g.aimA = v; }, get thrust() { return g.thrust; }, set thrust(v) { g.thrust = v; },
      get hull() { return g.hull; }, set hull(v) { g.hull = v; if (v < 20) g.shield = 0; },
      get cx() { return g.fX; }, get cy() { return g.fY; }, get w() { return g.w; }, get h() { return g.h; }, top: TOP, get quer() { return g.quer; },
      get ctrl() { return g.ctrl; }, get pc() { return g.pc; }, get joy() { return !!g.joy; }, get aim() { return !!g.aim || g.fireId !== null; }, get btnFire() { return g.btnFire; }, get btnLamp() { return g.btnMissile; },
      get rocks() { return g.rocks; }, screen: (x, y) => g.ws(x, y), guns: (e) => g.enemies.filter((q) => q.parent === e && !q.sys).length,
      get foes() { return g.enemies.filter((e) => !e.parent); }, get wards() { return g.wards as PrologWard[]; }, fx: g.fx,
      spawn: (kind, x, y, ang, v, ward) => {
        const e = g.makeEnemy(kind, x, y);
        e.ang = ang; e.vx = Math.cos(ang) * v; e.vy = Math.sin(ang) * v; e.wd = ward as Ward | undefined; e.cd = 1.5 + g.r() * 1.5;
        g.enemies.push(e);
        return e;
      },
      spawnK: (x, y, ang) => {
        g.spawnBoss(false, 0, false, true);
        const b = g.enemies.filter((e) => e.kind === 'boss').pop()!;
        this.putFoe(b, x, y, ang);
        return b;
      },
      put: (e, x, y, ang) => this.putFoe(e, x, y, ang),
      boom: (x, y, size, rad, o) => {
        g.explode(x, y, '#ffb070', size, false, rad, o?.xenon ? 'xenon' : 'std');
        if (!o?.quiet) sfx.explosion(size, g.panAt(x));
      },
      breakUp: (img, size, x, y, ang, vx, vy) => {
        // das Bild selbst, keine Kopie: Die verkohlte Fassung liegt dann schon vom Ladebild bereit
        const own = img;
        if (!bildBreite(own)) return;
        g.dying.push({ e: { ...g.makeEnemy('jaeger', x, y), vx, vy, ang, r: size } as Enemy, vis: size / 2, t: 0, max: 0.9, next: 0, key: '', own });
      },
      beam: (x1, y1, x2, y2, color) => { g.rails.push({ x1, y1, x2, y2, t: 0.34, max: 0.34, heavy: true, seed: Math.random() * 100, color }); },
      shake: (k) => { g.shake = Math.max(g.shake, k); },
      wide: (k) => { g.zoomGoal *= k; },
      kill: (e) => { g.logSrc = 'regie'; g.killEnemy(e as Enemy, false); },
      addWard: (w) => { g.wards.push(w as Ward); },
      wingman: (at) => {
        if (!at) { g.wings = []; return null; }
        g.initWings({ ...DEFAULT_LOADOUT, wing: { asp: 1 } });
        const w = g.wings[0];
        if (!w) return null;
        [w.x, w.y, w.a] = at; w.hp = w.max = 400;
        return w;
      },
      wingFire: (on) => { g.orders = { ...g.orders, w: on ? 'angriff' : 'landen' }; },
      towers: (cd) => { g.prologCd = cd; },
      scrap: (x, y, r, spr) => { g.rocks.push({ x, y, r, vx: (g.r() - 0.5) * 8, vy: (g.r() - 0.5) * 8, rot: g.r() * 6, vr: (g.r() - 0.5) * 0.5, pts: [1, 0.9, 1.05, 0.85, 1, 0.95, 0.9, 1.05], v: 0, hp: ROCK_HP * 0.45, max: ROCK_HP * 0.45, flash: 0, bumps: 0, bumpCd: 0, spr }); },
      music: (what, fade = 1.5) => {
        if (what === g.prologTune) return;
        g.prologTune = what;
        g.track?.stop(fade); g.track = null; g.hiveTrack = null;
        if (what === 'kampf') g.track = playGameTrack(invasionUrl, 0.7, COMBAT_LOOPS.invasion);
        else if (what) g.track = g.hiveTrack = playHiveMusic(0.45);
      },
      tension: (v) => { g.hiveTrack?.tension(v); },
      buzz: (ms) => buzz(ms),
      release: () => { g.joy = null; g.aim = null; g.fireId = null; g.keys.clear(); g.mouseFire = false; g.hold = null; g.bullets = []; g.eMissiles = []; g.missiles = []; g.rails = []; for (const e of g.enemies) { e.sh = e.shMax = 0; e.shFlash = 0; e.shielded = false; e.flash = 0; } },
      charred: (img) => charred(img),
    };
  }
  /** Gegner samt Türmen und Schiffssystemen an eine Stelle setzen */
  private putFoe(q: PrologFoe, x: number, y: number, ang: number): void {
    q.x = x; q.y = y; q.ang = ang;
    const a = ang + Math.PI / 2, c = Math.cos(a), sn = Math.sin(a);
    for (const e of this.enemies) if (e.parent === q) { e.x = x + (e.ox ?? 0) * c - (e.oy ?? 0) * sn; e.y = y + (e.ox ?? 0) * sn + (e.oy ?? 0) * c; }
  }
  /** Kampfkamera weiterführen und die Kamera der Regie darüberblenden */
  private prologCam(dt: number): void {
    if (this.camNorm) [this.camX, this.camY, this.zoom] = this.camNorm;
    this.followCam(dt, false);
    const c = this.prolog!.cam;
    if (c.k <= 0) { this.camNorm = null; return; }
    this.camNorm = [this.camX, this.camY, this.zoom];
    const dy = TOP * 0.5, z = this.zoom * Math.pow(c.z / this.zoom, c.k);
    const nx = this.camX + this.w / 2 / this.zoom, ny = this.camY + (this.h / 2 + dy) / this.zoom;
    const mx = nx + (c.x - nx) * c.k, my = ny + (c.y - ny) * c.k;
    this.zoom = z; this.camX = mx - this.w / 2 / z; this.camY = my - (this.h / 2 + dy * (1 - c.k)) / z;
  }
  private finishProlog(): GameResult {
    const p = this.prolog;
    return { success: true, stars: 0, score: 0, headline: '', lines: [], points: 0, goals: [], prolog: { ...(p?.facts ?? {}), kills: p?.kills ?? 0, skipped: !p?.done } };
  }

  /** Flugschule: keine Gegner, kein Nebel, keine Abschnitte, keine Staffel, keine Wertung */
  private setupSchool(c: SchoolCtrl): void {
    this.fogged = false;
    this.fog = 0;
    this.sectionPlan = this.sectionPlan.map(() => 'none');
    this.wings = [];
    this.goals.length = 0;
    this.eyebrow = 'Flugschule';
    this.title = SCHOOL_NAME[c];
    const b = schoolBest(c);
    this.intro = `Übungsflug ohne Gegner und ohne Wertung: fünf Stationen, etwa zwei Minuten. Ringe durchfliegen, Zielbojen abschießen, ${c === 'eins' ? 'auf der Stelle wenden' : 'seitwärts und rückwärts durch ein Tor'}, Rakete und Spezialfähigkeit, zum Schluss ein Testflug auf Zeit.${b != null ? ` Deine Bestzeit: ${fmtTime(b)}.` : ''} Wo du nicht weiterkommst, zeigt ein Schatten-Daumen den Griff.`;
    if (c === 'pc') this.controls.splice(0, this.controls.length, 'W/A/S/D oder Pfeiltasten: Schub aus Sicht des Jägers – W geradeaus, A/D seitwärts, S rückwärts', 'Maus: der Jäger dreht zum Mauszeiger; linke Taste halten feuert', 'R oder rechte Maustaste: Raketen; Leertaste oder mittlere Taste: Spezialfähigkeit', 'F: Feuerart der Bordkanonen (gebündelt / versetzt)', '+/− oder Mausrad: Zoom');
    else this.controls.splice(this.controls.length - (this.ship.turrets.length ? 2 : 1));
    this.controls.splice(0, this.controls.length, ...this.controls.filter((q) => !q.startsWith('Gegner kommen')));
  }

  /** Anbindung der Flugschule (Getter lesen den laufenden Zustand) */
  private schoolHost(): SchoolHost {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const g = this;
    return {
      get px() { return g.px; }, get py() { return g.py; }, get aimA() { return g.aimA; }, get pvx() { return g.pvx; }, get pvy() { return g.pvy; },
      get shipR() { return g.ship.size * 0.5; }, get WW() { return g.WW; }, get WH() { return g.WH; },
      get ctrl() { return g.ctrl; }, get lenk() { return g.lenk; },
      get hasMissiles() { return g.launchers.length > 0 && g.ammo >= g.mDef.slots; }, get torpedo() { return g.ship.special === 'torpedo'; }, get specialName() { return SPECIALS[g.ship.special].name; },
      get missilesFired() { return g.missilesUsed; }, get specialsUsed() { return g.specials; },
      get joy() { return g.joy && g.joy.id !== 98 && g.joy.id !== 99 ? g.joy : null; }, get aim() { return g.aim; }, get firing() { return g.fireId !== null; },
      get w() { return g.w; }, get h() { return g.h; }, top: TOP,
      get btnFire() { return g.btnFire; }, get btnMissile() { return g.btnMissile; }, get btnDash() { return g.btnDash; },
      get joyR() { return g.joyR; }, get aimR() { return g.aimR; },
      toScreen: (x, y) => [(x - g.camX) * g.zoom, (y - g.camY) * g.zoom],
      spawnBuoy: (x, y, far) => {
        const e = g.makeEnemy('turret', x, y);
        // drei Salven der Bordwaffen (Strahl: drei Sekunden); die ferne Boje hält eine Raketensalve aus, aber kaum mehr
        const salvo = g.damage * Math.max(1, g.guns.length) * (g.wpn.beam ? 1 : Math.max(1, g.wpn.pellets));
        e.hp = e.max = far ? Math.max(salvo * 4, g.missileDmg * 0.8) : salvo * 3;
        e.sh = e.shMax = 0;
        e.r = far ? 22 : 18;
        e.boje = true;
        e.target = 'p';
        g.enemies.push(e);
        return e;
      },
      alive: (b) => g.enemies.includes(b as Enemy),
      say: (x, y, text, color) => g.floats.add(x, y, text, color, 15),
      tick: () => sfx.tick(),
      good: () => sfx.chime(),
      complete: (t) => {
        g.schoolNew = saveSchool(c0(), t);
        g.outcome = 'win';
        g.endT = 0;
        sfx.success();
      },
    };
    function c0(): SchoolCtrl { return g.schoolCfg!; }
  }

  /** Zielboje der Flugschule: Ring mit Leuchtfeuer, Fadenkreuz in der Mitte */
  private drawBuoy(ctx: CanvasRenderingContext2D, e: Enemy, t: number): void {
    const r = e.r, blink = 0.5 + 0.5 * Math.sin(t * 4 + e.x * 0.01), hit = e.flash > 0;
    ctx.save();
    ctx.translate(e.x, e.y);
    const glow = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 2.6);
    glow.addColorStop(0, `rgba(255,140,90,${0.28 + 0.2 * blink})`);
    glow.addColorStop(1, 'rgba(255,140,90,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, r * 2.6, 0, Math.PI * 2); ctx.fill();
    // Körper: dunkler Ring mit vier Streben
    ctx.fillStyle = hit ? '#ffffff' : '#243039';
    ctx.strokeStyle = hit ? '#ffffff' : '#ff8a5c';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,210,170,0.7)';
    ctx.lineWidth = 1.5;
    ctx.rotate(t * 0.4);
    for (let k = 0; k < 4; k++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(r * 0.35, 0); ctx.lineTo(r * 0.9, 0); ctx.stroke();
    }
    ctx.fillStyle = `rgba(255,200,150,${0.6 + 0.4 * blink})`;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Zustand: Balken unter der Boje
    if (e.hp < e.max) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(e.x - r, e.y + r + 6, r * 2, 3);
      ctx.fillStyle = '#ffb547';
      ctx.fillRect(e.x - r, e.y + r + 6, r * 2 * clamp(e.hp / e.max, 0, 1), 3);
    }
  }

  // ---------- abgeleitete Werte ----------

  private c(id: string): number { return this.cards[id] ?? 0; }
  // Türme: Werkstatt-Mods und Verbesserungskarten
  private get tDmg(): number { return this.baseDmg * (1 + this.m('tdmg')) * (1 + 0.25 * this.c('tdmg')); }
  private get tRateMul(): number { return (1 + this.m('trate')) * (1 + 0.2 * this.c('trate')); }
  private get tTurnMul(): number { return (1 + this.m('tturn')) * (1 + 0.4 * this.c('tturn')); }
  private get tRangeMul(): number { return (1 + this.m('trange')) * (1 + 0.2 * this.c('trange')) * (1 + 0.5 * this.m('lock')); }
  // Staffel: Waffen der Begleiter
  private get wDmg(): number { return this.baseDmg * (1 + this.m('wdmg')) * (1 + 0.25 * this.c('wdmg')); }
  /** Zielhilfe (Winkel, in dem die Bordwaffen auf den Vorhaltepunkt schwenken) */
  /** Raketenlager eines Begleiters (Karte „Staffelraketen“: +50 % je Stufe) */
  private wingAmmo(w: Wing): number { return Math.round(w.def.x4.missiles * (1 + 0.5 * this.c('wmiss'))); }
  /** Hangar: Reparatur und Aufmunitionieren schneller (Werkstatt und Karte „Hangarcrew“) */
  private get hangarMul(): number { return (1 + this.m('wrepair')) * (1 + 0.5 * this.c('hangar')); }
  // ---------- Kampfprotokoll ----------
  /** Quelle des Schadens, der gerade verbucht wird (Kennung: gun, rak, tm, lt, g0…, wing, drone, spec, ward, other) */
  private logSrc = 'other';
  /** letzter Funkspruch des Flugdecks (Spielzeit) */
  private radioT = -99;
  private dmgLog = new Map<string, ReportRow>();
  private logRow(key = this.logSrc): ReportRow {
    let r = this.dmgLog.get(key);
    if (!r) { r = { name: this.srcName(key), dmg: 0, hits: 0, shots: 0, kills: 0 }; this.dmgLog.set(key, r); }
    return r;
  }
  /** Name einer Quelle für das Protokoll */
  private srcName(key: string): string {
    if (key === 'gun') return `Bordwaffe · ${WEAPONS[this.wpnId as WeaponId]?.name ?? this.wpnId}`;
    if (key === 'rak') return `Raketenwerfer · ${this.mDef.name}`;
    if (key === 'tm') return `${this.ship.lMounts?.length ? 'M-Türme' : 'Türme'} · ${TURRETS[this.turType as TurretId]?.name ?? this.turType}`;
    if (key === 'lt') return `L-Türme · ${LTURRETS[this.lTurType]?.name ?? ''}`;
    if (key.startsWith('g')) {
      const gi = Number(key.slice(1)), gr = this.ship.groups?.[gi], t = this.pTur.find((q) => q.g === gi);
      const tn = t?.type ? (t.L ? LTURRETS[t.type as LTurretId]?.name : TURRETS[t.type as TurretId]?.name) : '';
      return `${gr?.name ?? `Gruppe ${gi + 1}`}${tn ? ` · ${tn}` : ''}`;
    }
    return ({ wing: this.ship.bays ? 'Staffel' : 'Flügelleute', drone: 'Drohnen', spec: SPECIALS[this.ship.special].name, ward: 'Schutzziel (Türme)', other: 'Sonstiges (Minen, Explosionen)' } as Record<string, string>)[key] ?? key;
  }
  private logShot(n = 1): void { this.logRow().shots += n; }
  private logHit(): void { this.logRow().hits++; }
  /** Protokoll der Runde, nach Schaden sortiert */
  private report(): ReportRow[] {
    return [...this.dmgLog.values()].filter((r) => r.dmg > 0 || r.shots > 0).map((r) => ({ ...r, dmg: Math.round(r.dmg) })).sort((a, b) => b.dmg - a.dmg);
  }

  /** Eigenes Schiff ist ein Großkampfschiff (L, XL): liegt in der hintersten Ebene */
  private get bigPlayer(): boolean { return this.ship.cls === 'L' || this.ship.cls === 'XL'; }

  /** Gegner in der hintersten Ebene: Großkampfschiffe (mindestens doppelte Grundgröße), Nester, Plattformen – samt Türmen */
  private inBack(e: Enemy): boolean {
    // nach der Druckwelle zieht der Xenon K über dem eigenen Wrack hinweg
    if (this.prolog?.still) return false;
    let r = e;
    while (r.parent) r = r.parent;
    return !!(r.nest || r.plat || r.hive) || (r.kind === 'boss' && r.r >= SPEC.boss.r * 2);
  }

  private get aimAssist(): number { return AIM_ASSIST * (1 + this.m('aim')); }

  /** Entfernung, in der sich die Frontkanonen treffen: erfasstes Ziel, sonst ein Stück der Reichweite voraus */
  private convergeDist(range: number): number {
    // Hauptziel seitlich oder keins: weit voraus treffen (sonst kreuzen sich die Rohre dicht vor dem Bug)
    if (!this.lock || this.lock.off > CONVERGE_CONE) return range * GUN_CONVERGE;
    const near = this.ship.size * (this.ship.gunFwd ?? 0.3) + 80;
    return clamp(Math.hypot(this.lock.x - this.px, this.lock.y - this.py), Math.min(near, range), range);
  }

  /** Schusswinkel einer Bordkanone bei (ox, oy): auf den Punkt in Entfernung d längs a0, höchstens GUN_GIMBAL seitlich */
  private gunAngle(ox: number, oy: number, a0: number, d: number): number {
    const tx = this.px + Math.cos(a0) * d, ty = this.py + Math.sin(a0) * d;
    return a0 + clamp(wrapA(Math.atan2(ty - oy, tx - ox) - a0), -GUN_GIMBAL, GUN_GIMBAL);
  }
  /** Effekt der Schiffsmodifikationen */
  /** Wert eines Mods; mit dem Test-Schalter „Mods aus“ (auch mitten im Kampf umschaltbar) wirkt keiner */
  private m(id: keyof ModStats): number { return modsOff() ? 0 : this.mods[id] ?? 0; }
  /** Bordwaffe ohne Mods (Grundlage für wpnMods) */
  private wpnBase!: GameGun;
  /** Bordwaffe mit Mods: schnellere Geschosse fliegen weiter (gleiche Flugzeit), Fokussierlinse verengt die Streuung */
  private wpnMods(): GameGun {
    const w = { ...this.wpnBase }, mv = 1 + this.m('velocity');
    w.speed *= mv; w.range *= mv; w.jitter *= 1 - this.m('spread');
    return w;
  }
  /** Test-Schalter „Mods aus“ wurde umgelegt (Pausenmenü): die Bordwaffe neu berechnen, alles andere wirkt sofort */
  modsChanged(): void { this.wpn = this.wpnMods(); }
  private get speed(): number { return [200, 235, 270][this.gear.engine - 1] * (1 + 0.12 * this.c('speed')) * this.ship.speed * (1 + this.m('speed')) * (this.sprintT > 0 ? 1.7 : 1) * (this.towing ? 0.82 : 1) * (this.tube ? HIVE_SLOW : 1); }
  /** Drehbeschleunigung (rad/s²): volle Drehrate nach agility.yaw Sekunden */
  private get yawAcc(): number { return this.turnRate / (this.ship.agility?.yaw ?? 0.12); }
  /**
   * Bug mit Trägheit auf Richtung a drehen (k: Anteil der vollen Drehrate): Wunschtempo so, dass das Schiff mit seiner
   * Drehbeschleunigung genau am Ziel zum Stehen kommt – kein Überschwingen, kein Zappeln um die Mitte
   */
  /**
   * Zum Kurs a drehen. Die Zielrichtung wird geglättet und kleine Abweichungen bleiben unbeachtet (beides wächst mit der
   * Schiffsgröße): sonst folgt ein träges Schiff jedem Zittern des Daumens und pendelt hin und her
   */
  private steerTo(a: number, k = 1): void {
    const cls = this.ship.cls, tau = STEER_TAU[cls], db = STEER_DEAD[cls];
    this.steerGoal = this.steerGoal == null ? a : wrapA(this.steerGoal + wrapA(a - this.steerGoal) * (1 - Math.exp(-this.stepDt / tau)));
    this.steered = true;
    const err = wrapA(this.steerGoal - this.aimA);
    if (Math.abs(err) < Math.max(0.002, db)) { this.yawWant = 0; return; }
    this.yawWant = Math.sign(err) * Math.min(this.turnRate * k, Math.sqrt(2 * this.yawAcc * (Math.abs(err) - db)) * 0.9);
  }
  /** geglättete Zielrichtung beim Lenken (null: gerade nicht gelenkt), Bildzeit, in diesem Bild gelenkt, voller Ausschlag */
  private steerGoal: number | null = null;
  private stepDt = 1 / 60;
  private steered = false;
  private aimFull = false;

  private get turnRate(): number { return [3.8, 4.3, 4.8][this.gear.engine - 1] * (1 + 0.1 * this.c('speed')) * this.ship.turn * (1 + this.m('turn')) * (this.sprintT > 0 ? 1.3 : 1); }
  /** Anteil von Schub und Tempo in Schubrichtung c (cos zur Blickrichtung): vorn voll, seitwärts und rückwärts je Klasse */
  private thrustEff(c: number): number {
    // ein Stick: kein bewusstes Seitwärtsfliegen – die Düsen bleiben dort wie bei großen Schiffen (nur Drift in Kurven)
    const cls = this.ctrl === 'eins' ? 'L' : this.ship.cls;
    const side = SIDE_THRUST[cls], back = BACK_THRUST[cls];
    return c >= 0 ? side + (1 - side) * c * c : side + (back - side) * c * c;
  }
  /** Taste „Ziel halten“: nur mit zwei Sticks (bzw. Lenkachse) und Bordkanonen */
  private get holdShown(): boolean { return !this.prologOn && this.ctrl !== 'eins' && !this.pc && this.guns.length > 0; }
  private get btnHoldBase(): [number, number, number] { const [x, y] = this.btnDashBase; /* quer liegt links neben der Spezialtaste schon die Feuerart: darunter */ return this.quer && this.fireModeShown ? [x - 64, y + 54, 20] : [x - 62, y, 20]; }
  private get btnHold(): [number, number, number] { return this.placed('halten', this.btnHoldBase); }
  /** Zielhaltung an bzw. aus: hält das grün erfasste Ziel */
  private toggleHold(): void {
    if (this.hold) { this.hold = null; this.holdPad = null; if (this.fireId !== 99) this.fireId = null; sfx.tap(); return; }
    const e = this.lock?.ok ? this.lock.e : null;
    if (!e) { this.floats.add(this.px, this.py - 30, 'Kein Ziel erfasst', '#ff5c6c', 13); return; }
    this.hold = e; this.aim = null;
    this.floats.add(e.x, e.y - e.r - 16, 'Ziel gehalten', '#7ff0ff', 13);
    sfx.tick();
  }
  /** Drohnen: aus Verbesserungen */
  private get droneN(): number { return this.c('drone'); }
  /** Takt der Waffen: Mk-Stufe, Schnellfeuer-Verbesserung und Waffenüberladung verkürzen Schusspausen und Nachladen */
  private get tempo(): number { return [0.26, 0.21, 0.17][this.gear.weapon - 1] / 0.26 / (1 + 0.25 * this.c('rapid')) / (1 + this.m('rate')) * (this.odT > 0 ? 0.5 : 1); }
  /** Grundschaden je Mk-Stufe mit Verbesserungen (ohne Schiff und Waffentyp) */
  private get baseDmg(): number { return [6, 8, 11][this.gear.weapon - 1] * (1 + 0.3 * this.c('heavy')) * (1 + this.m('dmg')) * (this.mutator?.id === 'glass' ? 2 : 1); }
  /** Reichweite der Bordwaffe */
  private get reach(): number { return this.wpn.range; }
  /** Schaden je Geschoss einer Bordkanone (Strahl: pro Sekunde) */
  private get damage(): number { return this.baseDmg * this.wpn.dmg; }
  private get shieldMax(): number { return [40, 70, 100][this.gear.shield - 1] * (1 + 0.4 * this.c('shield')) * (this.mutator?.id === 'glass' ? 0.5 : 1) * this.ship.shield * this.sh.cap * (1 + this.m('shield')); }
  private get missileCdMax(): number { return 8 * (this.ship.missileReload ?? 1) * Math.pow(0.8, this.c('mreload')) * (1 - this.m('mreload')); }
  /** Raketenlager (mit Mod „Erweitertes Raketenlager“) */
  private get ammoMax(): number { return this.ship.x4.launchers ? this.ship.x4.missiles + Math.round(this.m('missiles')) : 0; }
  /** Schaden einer Rakete: etwa wie die Bosonenlanze, wächst mit der Ausrüstungsstufe wie die Bordwaffen */
  private get missileDmg(): number { return MISSILE_DMG * ([6, 8, 11][this.gear.weapon - 1] / 6) * this.mDef.dmg * (1 + this.m('mdmg')) * (1 + 0.25 * this.c('mdmg')); }
  /** Raketen je Salve: zwei je Werfer (Verbesserung „Große Salve“: mehr) */
  private get salvo(): number { return this.launchers.length * 2 + 2 * this.c('missiles'); }
  private get dashCdMax(): number { return SPECIALS[this.ship.special].cd * Math.pow(0.75, this.c('dash')) * (1 - this.m('special')); }
  /**
   * Schaden am Frachter: der Frachter wird nicht stärker, wenn du ein stärkeres Schiff fliegst – über die Stärke
   * einer Fregatte hinaus (Gegnerfaktor 2) trifft der gesteigerte Gegnerschaden ihn nicht (sonst hätte der Zerstörer
   * keine Chance, ihn zu schützen).
   */
  private get fScale(): number { return 1; }
  private get enemyDmg(): number { return this.level >= 5 ? 1.3 : this.level >= 3 ? 1.15 : 1; }
  /**
   * Treffer der Großkampfschiff-Türme (Plasma, Repeater, Flak) je Stufe: die Schiffe sind schon früh voll bewaffnet, auf
   * den niedrigen Stufen schlagen die einzelnen Treffer aber schwächer ein
   */
  /** Feuerrate eines gegnerischen Turms (Grundwert × Stufenstärke) */
  private tRate(e: Enemy): number { return TURRET_RATE * (e.fireK ?? 1); }
  /** Treffer eines gegnerischen Turms (Grundwert × Stufenstärke) */
  private tHit(e: Enemy): number { return TURRET_DMG * (e.fireK ?? 1); }
  private get capTurretDmg(): number { return [0.35, 0.55, 0.8, 0.9, 1][this.level - 1]; }
  /** Einsätze mit fester Zahl von Wellen (der Rest endet über sein eigenes Ziel) */
  private get counted(): boolean { return this.mission === 'geleit' || this.mission === 'konvoi' || this.mission === 'station' || this.mission === 'ueberleben'; }
  /** Schutzziele fliegen eine Route (Geleit, Konvoi) */
  private get moving(): boolean { return this.mission === 'geleit' || this.mission === 'konvoi'; }
  private get totalWaves(): number { return this.mode === 'endless' || !this.counted ? Infinity : this.nWaves; }
  private isBossWave(i: number): boolean { return this.mode === 'endless' ? (i + 1) % 5 === 0 : this.counted && i === this.nWaves - 1 && this.finalBigs > 0; }
  /**
   * Großkampfschiffe in der letzten Welle. Xenon: Stufe 1 keines (dort viele kleine Schiffe und Schwärme), ab Stufe 2
   * ein Xenon K. Kha'ak: mit einem Jäger (S) auf Stufe 1 kein Brutschiff (ab M ist es kein Problem). Piraten: eines
   */
  private get finalBigs(): number {
    if (this.mode === 'endless' || this.level >= 2) return 1;
    return this.side === 'xenon' || ((this.side === 'khaak' || this.side === 'heg') && this.ship.cls === 'S') ? 0 : 1;
  }
  /** Xenon ab Stufe 4: ein weiterer Xenon K in der mittleren Welle (bei fünf oder sechs Wellen Welle 3), sonst -1 */
  private get midBigWave(): number { return this.side === 'xenon' && this.mode !== 'endless' && this.counted && this.level >= 4 ? Math.floor((this.nWaves - 1) / 2) : -1; }

  resize(w: number, h: number): void {
    const first = this.w === 1;
    const wasQuer = this.quer;
    this.w = w;
    this.h = h;
    // Handy gedreht: Zoomstufe der neuen Lage übernehmen
    if (first ? this.quer : this.quer !== wasQuer) this.zoom = this.zoomGoal = readZoom(this.quer);
    this.stars.resize(w, h);
    // große Karte, unabhängig vom Bildschirm: der Frachter fliegt von unten nach oben zum Tor
    if (first) {
      this.setupMap();
      this.camX = this.px - w / 2 / this.zoom;
      this.camY = this.py - (h * 0.58) / this.zoom;
    }
  }

  /** Karte, Schutzziele und Startpunkt je Einsatz */
  private setupMap(): void {
    const m = this.mission;
    const frachter = (ox: number, oy = 0, ph = 0, name = 'Frachter'): Ward => ({
      kind: 'frachter', name, ox, oy, hull: F_MAX, max: F_MAX, flash: 0, dead: false, ph,
      tur: [{ ox: 0, oy: -30 * this.fk, cd: 0, a: -Math.PI / 2, hp: 1, max: 1 }, { ox: 0, oy: 34 * this.fk, cd: 0.3, a: Math.PI / 2, hp: 1, max: 1 }],
    });
    // große Schiffe brauchen Platz zum Manövrieren: mindestens das Dreifache ihrer Länge
    this.WW = Math.max(MAP_W, Math.round(this.ship.size * 3));
    // Rand oben und unten: mit großer Karte entsprechend mehr Platz (lange Schiffe ragen sonst über den Rand)
    const pad = MAP_PAD + Math.max(0, (this.WW - 2600) * 0.25);
    if (m === 'geleit' || m === 'konvoi') {
      // der Frachter (bzw. der Konvoi) fliegt von unten nach oben zum Tor
      this.WH = pad * 2 + LEG * (this.mode === 'endless' ? 5 : this.nWaves);
      this.fX = this.WW / 2;
      this.fY = this.fGoal = this.WH - pad;
      this.wards = m === 'konvoi' ? [frachter(-KONVOI_GAP, 0, 0, 'West'), frachter(0, 50, 2.1, 'Mitte'), frachter(KONVOI_GAP, 0, 4.2, 'Ost')] : [frachter(0)];
      this.px = this.fX;
      this.py = this.fY + 120;
      return;
    }
    if (m === 'hive') {
      // Schlauch von der Öffnung (unten) zum Kern (oben); Bezugspunkt ist der Kern
      const t = this.tube = makeTube(this.r);
      this.WW = t.WW; this.WH = t.WH;
      this.fX = tubeCx(t, t.coreY); this.fY = this.fGoal = t.coreY;
      this.py = t.entryY - 160; this.px = tubeCx(t, this.py);
      return;
    }
    // die übrigen Einsätze auf einer quadratischen Karte
    this.WH = this.WW;
    this.fX = this.WW / 2;
    this.fY = this.fGoal = this.WH / 2;
    this.px = this.fX;
    this.py = this.fY + 200;
    if (m === 'station') {
      // sechs Türme auf den runden Sockeln der Station
      const tur = Array.from({ length: 6 }, (_, k) => {
        const a = -Math.PI / 2 + (k * Math.PI) / 3;
        return { ox: Math.cos(a) * STATION_SIZE * STATION_TUR, oy: Math.sin(a) * STATION_SIZE * STATION_TUR, cd: k * 0.1, a, hp: STATION_TUR_HP, max: STATION_TUR_HP };
      });
      this.wards = this.prologOn ? prologWards(STATION_MAX, STATION_TUR_HP) : [{ kind: 'station', name: 'Station', ox: 0, oy: 0, hull: STATION_MAX, max: STATION_MAX, flash: 0, dead: false, ph: 0, tur }];
    } else if (m === 'flucht') {
      // beschädigt: drei Viertel der Hülle
      const w = frachter(0);
      w.hull = w.max * 0.75;
      this.wards = [w];
    } else if (m === 'bergung') {
      // Bergungsschiff etwas unterhalb der Mitte, das Wrackfeld 930 darüber (wie auf der alten Karte)
      this.fY = this.fGoal = this.WH / 2 + 680;
      this.wards = [{ ...frachter(0), kind: 'berger', name: 'Bergungsschiff', hull: BERGER_MAX, max: BERGER_MAX }];
      this.py = this.fY - 160;
      this.spawnWreckField();
    } else if (m === 'nest') {
      // Nest oben in der Mitte, du kommst von unten
      // Nest oben, du kommst von unten – Abstand wie auf der alten Karte (1 580), damit der Anflug nicht ewig dauert
      this.fY = this.fGoal = 640 + Math.max(0, (this.WW - 2600) * 0.25);
      this.py = Math.min(this.WH - 380, this.fY + 1580 + this.ship.size * 0.5);
    } else if (m === 'ueberfall') {
      // der Konvoi startet unten und fliegt zum Tor oben; du startest seitlich vor ihm
      this.WH = pad * 2 + 2500;
      this.fY = this.fGoal = this.WH - pad;
      this.gateX = this.fX;
      this.gateY = pad - 120;
      this.gateT = 0;
      this.px = this.fX - 700;
      this.py = this.fY - 1100;
    }
  }

  /** Lage eines Schutzziels: Frachter pendeln etwas zur Seite; am Ende gleiten sie beschleunigt in die Mitte des Tors */
  private wx(w: Ward): number {
    const x = this.fX + w.ox + (w.kind === 'frachter' && this.mission !== 'flucht' ? Math.sin(this.time * 0.35 + w.ph) * 30 : 0);
    if (this.gateT < 0 || w.kind !== 'frachter' || this.mission === 'ueberfall') return x;
    const k = Math.min(1, this.gateT / 1.7);
    return x + (this.gateX - x) * k * k;
  }
  private wy(w: Ward): number {
    const y = this.fY + w.oy;
    if (this.gateT < 0 || w.kind !== 'frachter' || this.mission === 'ueberfall') return y;
    const k = Math.min(1, this.gateT / 1.7);
    return y + (this.gateCy - y) * k * k;
  }
  /** Schutzziele, die noch stehen */
  private get liveWards(): Ward[] { return this.wards.filter((w) => !w.dead); }
  /** Hauptziel (für Kamera, Anflugrichtungen, Anzeigen): das erste, das noch steht */
  private get mainWard(): Ward | undefined { return this.wards.find((w) => !w.dead) ?? this.wards[0]; }
  private get fx1(): number { const w = this.mainWard; return w ? this.wx(w) : this.fX; }
  private get fy1(): number { const w = this.mainWard; return w ? this.wy(w) : this.fY; }
  /** Liegt der Punkt im Schutzziel? (Frachter: längliche Box, Station: Kreis) */
  /** Trefferkreis einer Station (große Bilder entsprechend mehr) */
  private stationR(w: Ward): number { return w.size ? w.size * 0.3 : STATION_R; }
  private wardHit(w: Ward, x: number, y: number, pad = 0): boolean {
    const dx = x - this.wx(w), dy = y - this.wy(w);
    return w.kind === 'station' ? Math.hypot(dx, dy) < this.stationR(w) + pad : Math.abs(dx) < 20 * this.fk + pad && Math.abs(dy) < 46 * this.fk + pad;
  }
  private wardAt(x: number, y: number, pad = 0): Ward | undefined {
    return this.wards.find((w) => !w.dead && this.wardHit(w, x, y, pad));
  }
  /** Strahl (Abstandsfunktion zur Strahllinie) trifft das Schutzziel? Frachter entlang der Längsachse geprüft */
  private beamOnWard(w: Ward, dist: (x: number, y: number) => number): boolean {
    const x = this.wx(w), y = this.wy(w);
    if (w.kind === 'station') return dist(x, y) < this.stationR(w) * 0.8;
    for (let k = -40; k <= 40; k += 10) if (dist(x, y + k * this.fk) < 16 * this.fk) return true;
    return false;
  }
  /** Ziel eines Gegners (bzw. einer Rakete): sein Schutzziel, sonst das nächste, das noch steht (null = keins mehr) */
  private wardOf(e: { x: number; y: number; wd?: Ward }): Ward | null {
    if (e.wd && !e.wd.dead) return e.wd;
    let best: Ward | null = null, bd = Infinity;
    for (const w of this.wards) {
      if (w.dead) continue;
      const d = Math.hypot(this.wx(w) - e.x, this.wy(w) - e.y);
      if (d < bd) { bd = d; best = w; }
    }
    e.wd = best ?? undefined;
    return best;
  }
  /** Abstand zum nächsten Schutzziel (Infinity, wenn keins mehr steht) */
  private wardDist(x: number, y: number): number {
    let bd = Infinity;
    for (const w of this.wards) if (!w.dead) bd = Math.min(bd, Math.hypot(this.wx(w) - x, this.wy(w) - y));
    return bd;
  }
  /** Mitte des Sprungtors (rückt beim Öffnen etwas heran) */
  private get gateCy(): number { return this.gateY + Math.min(1, this.gateT * 0.8) * 60; }
  /**
   * Querformat (Handy gedreht): wenig Höhe – Zoom- und Kamerataste wandern links neben das Radar, das Magazin
   * direkt darunter, die Ausweichtaste schräg über die Raketen, die Befehlsknöpfe tiefer
   */
  private get quer(): boolean { return this.w > this.h * 1.2; }
  /** Zeile der Zoom- und Kamerataste, Grundlinie ihrer Beschriftung */
  private get zoomRowY(): number { return this.quer ? TOP + 26 : TOP + 124; }
  private get zoomLabelY(): number { const z = this.zoomGroup; return z[1] + 28 * z[2]; }
  /** Rechte Kante der Zeile: hochkant unter dem Radar, quer links daneben */
  private get zoomRowX(): number { return this.quer ? this.w - 126 : this.w - 38; }
  // Tasten rechts unten: Feuer groß unter dem Daumen, Raketen links daneben, Ausweichen darüber
  private get btnFire(): [number, number, number] { return this.placed('fire', [this.w - 66, this.h - 80, 40]); }
  // die Raketenzahl steht über dem Knopf
  private get btnMissile(): [number, number, number] { return this.placed('missile', [this.w - 160, this.h - 54, 27], [27, 42, 27, 27]); }
  /** Zoom-Tasten unter dem Radar: weiter weg (−) und näher heran (+) */
  private get btnZoomOut(): [number, number, number] { const z = this.zoomGroup; return [z[0] - 44 * z[2], z[1], 15 * z[2]]; }
  private get btnZoomIn(): [number, number, number] { const z = this.zoomGroup; return [z[0], z[1], 15 * z[2]]; }
  /** Zoom- und Kamerataste als Gruppe: Lage der Plus-Taste und Maßstab (Tasten anordnen) */
  private get zoomGroup(): [number, number, number] {
    // spielbarer Anfang: nur das Nötigste auf dem Schirm (Mausrad zoomt trotzdem)
    if (this.prologOn) return [-900, -900, 1];
    const [x, y, r] = this.placed('zoom', [this.zoomRowX, this.zoomRowY, 15], ZOOM_EXT);
    return [x, y, r / 15];
  }
  /** Träger: Schieber am rechten Rand, der die Kamera längs des Schiffs bewegt (oben Bug, unten Heck) */
  private get panTrack(): { x: number; y0: number; y1: number } {
    // endet mit Abstand über der Ausweichtaste (auf kleinen Bildschirmen kürzer)
    const [, dy, dr] = this.btnDash;
    const y0 = this.quer ? TOP + 136 : TOP + 178, end = this.quer ? this.btnFire[1] - this.btnFire[2] - 16 : dy - dr - 30;
    return { x: this.w - 24, y0, y1: Math.max(y0 + 70, Math.min(y0 + 190, end)) };
  }
  /** Kamera längs des Schiffs: −1 = Bug, 0 = Mitte, 1 = Heck */
  private camPan = 0;
  /**
   * Kamera: am eigenen Schiff, frei (ziehen verschiebt, zwei Finger zoomen, Objekt antippen = folgen) oder Beobachter
   * (fährt von selbst zum dichtesten Gefecht). camFX/camFY: Weltpunkt in der Mitte des Spielbereichs
   */
  private camMode: 'schiff' | 'frei' | 'auto' = 'schiff';
  /** Kameradrehung (Lenkrad, „Kamera dreht mit“): angewandter Bildschirmwinkel, geglättete Blickrichtung, Anteil 0–1 */
  private camRot = 0;
  private camHead = -Math.PI / 2;
  private camHeadV = 0;
  private vigEl: HTMLElement | null = null;
  private vigA = 0;
  /** Komfort-Abdunkelung am Rand (CSS-Ebene über dem Spiel, kostet praktisch nichts) */
  private comfort(target: number, dt: number): void {
    this.vigA += (target - this.vigA) * Math.min(1, dt * (target > this.vigA ? 6 : 2.5));
    if (typeof document === 'undefined') return;
    if (!this.vigEl) {
      if (this.vigA < 0.01) return;
      const host = this.cvParent;
      if (!host) return;
      const old = document.getElementById('mg-vignette');
      if (old) { this.vigEl = old; this.vigEl.style.opacity = '0'; return; }
      this.vigEl = document.createElement('div');
      this.vigEl.id = 'mg-vignette';
      this.vigEl.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse 62% 52% at 50% 56%, transparent 55%, rgba(0,0,0,0.92) 100%);opacity:0';
      // unter die Anzeigen-Fläche (Tasten bleiben hell), über Spielwelt und Effekte
      host.insertBefore(this.vigEl, this.hudCv && this.hudCv.parentElement === host ? this.hudCv : null);
    }
    this.vigEl.style.opacity = (this.vigA * 0.85).toFixed(3);
  }
  private rotMix = 0;
  private rotWant(): boolean { return this.ctrl === 'lenk' && camSettings().rotate && !this.tube && this.camMode === 'schiff' && this.outcome !== 'player'; }
  /** Drehpunkt (CSS-Pixel): Mitte des Spielfelds unter der Kopfleiste */
  private get pivX(): number { return this.w / 2; }
  private get pivY(): number { return TOP + (this.h - TOP) * 0.5; }
  /** Welt → Bildschirm (CSS-Pixel), mit Kameradrehung */
  private ws(x: number, y: number): [number, number] {
    const sx = (x - this.camX) * this.zoom, sy = (y - this.camY) * this.zoom;
    if (!this.camRot) return [sx, sy];
    const c = Math.cos(this.camRot), sn = Math.sin(this.camRot), dx = sx - this.pivX, dy = sy - this.pivY;
    return [this.pivX + dx * c - dy * sn, this.pivY + dx * sn + dy * c];
  }
  /** Bildschirm (CSS-Pixel) → Welt */
  private sw(sx: number, sy: number): [number, number] {
    if (this.camRot) {
      const c = Math.cos(-this.camRot), sn = Math.sin(-this.camRot), dx = sx - this.pivX, dy = sy - this.pivY;
      sx = this.pivX + dx * c - dy * sn; sy = this.pivY + dx * sn + dy * c;
    }
    return [this.camX + sx / this.zoom, this.camY + sy / this.zoom];
  }
  /** Kameradrehung auf eine Zeichenfläche im Bildschirmmaßstab anwenden (vor Zoom und Verschiebung) */
  private applyRot(ctx: CanvasRenderingContext2D): void {
    if (!this.camRot) return;
    ctx.translate(this.pivX, this.pivY); ctx.rotate(this.camRot); ctx.translate(-this.pivX, -this.pivY);
  }
  /** Sichtbarer Weltausschnitt (bei Drehung der umschließende Kreis als Rechteck) */
  private viewBox(m: number): [number, number, number, number] {
    if (!this.camRot) return [this.camX - m, this.camY - m, this.camX + this.w / this.zoom + m, this.camY + this.h / this.zoom + m];
    const [cx, cy] = this.sw(this.pivX, this.pivY);
    const R = Math.max(Math.hypot(this.pivX, this.pivY), Math.hypot(this.w - this.pivX, this.h - this.pivY), Math.hypot(this.pivX, this.h - this.pivY)) / this.zoom + m;
    return [cx - R, cy - R, cx + R, cy + R];
  }
  private camFX = 0;
  private camFY = 0;
  private camFollow: Enemy | Wing | null = null;
  private camTouch = new Map<number, { x: number; y: number; x0: number; y0: number; t0: number }>();
  private pinchD = 0;
  private pinched = false;
  private autoT = 0;
  private autoX = 0;
  private autoY = 0;
  /** Finger, die beim Verlassen der Schiffskamera auf den Sticks lagen */
  private heldJoy: number | null = null;
  /** Freie Sicht: Beginn eines Stick-Fingers (kurz angetippt = dem Objekt dort folgen statt steuern) */
  private stickTap: { id: number; x: number; y: number; t: number; moved?: boolean } | null = null;
  private heldAim: number | null = null;
  /** Taktische Karte (Radar antippen): ganze Karte in Zeitlupe, Ziel für die Staffel wählen */
  private tac = false;
  /** Freie Sicht: über dieser Linie verschieben Finger die Kamera, darunter steuern die Sticks */
  private get camZoneY(): number { return this.h * 0.6; }
  /** Taste für die Kamera: links neben den Zoom-Tasten */
  private get btnCam(): [number, number, number] { const z = this.zoomGroup; return [z[0] - 88 * z[2], z[1], 15 * z[2]]; }
  /** Feuerart-Taste rechts am Rand über der Spezialtaste (nur mit mehreren Bordkanonen, die Geschosse oder Lanzen feuern) */
  /** (quer ist über der Spezialtaste kein Platz – dort links daneben) */
  private get btnFireMode(): [number, number, number] { const [x, y] = this.btnDashBase; return this.placed('feuer', this.quer ? [x - 64, y, 18] : [x, y - 64, 18], FEUER_EXT); }
  private get fireModeShown(): boolean { return !this.prologOn && this.guns.length > 1 && !this.chainGun && !this.wpn.beam && !this.wpn.missile && !this.pairGun; }
  /** Paarwaffe (Reißzahn): feuert immer versetzt, ohne Wahl der Feuerart */
  private get pairGun(): boolean { return !!WEAPONS[this.wpnId as WeaponId]?.pair; }
  /** versetzt feuern: gewählt und sinnvoll (mehrere Rohre, keine Blitz- oder Strahlwaffe) */
  private get staggerOn(): boolean { return (this.staggered && this.fireModeShown) || (this.pairGun && this.guns.length > 1); }
  private toggleFireMode(): void {
    this.staggered = !this.staggered;
    setFireStaggered(this.wpnId as WeaponId, this.staggered);
    this.gunIdx = 0;
    this.floats.add(this.px, this.py - 40, this.staggered ? 'Feuer: versetzt' : 'Feuer: gebündelt', '#9ffff0', 13);
    sfx.tap();
  }
  // ---------- Tasten anordnen ----------

  /** eigene Lage und Größe einer Taste bzw. Gruppe (je Ausrichtung gemerkt) – sonst die Werkslage */
  private placed(id: LayoutId, base: [number, number, number], ext?: LayExt): [number, number, number] {
    const o = layoutOf(this.quer)[id];
    if (!o) return base;
    const r = base[2] * o.s, pad = 4, [l, t, rr, b] = ext ? ext.map((v) => v * o.s) : [r, r, r, r];
    // nie über den Rand hinaus und nicht unter die Leiste oben (samt Beschriftung) – der Rest oben ist frei nutzbar
    const x = clamp(base[0] + o.dx, l + pad, this.w - rr - pad), y = clamp(base[1] + o.dy, this.topBar + t + pad, this.h - b - pad);
    return [x, y, r];
  }
  /** Turmbefehle: Ausdehnung der Gruppe um den ersten Knopf */
  private get ordersExt(): LayExt {
    const base = this.orderBtnsBase;
    if (!base.length) return [0, 0, 0, 0];
    const [, ax, ay] = base[0];
    return [Math.max(...base.map(([, x, , r]) => ax - x + r)), Math.max(...base.map(([, , y, r]) => ay - y + r)), Math.max(...base.map(([, x, , r]) => x - ax + r)), Math.max(...base.map(([, , y, r]) => y - ay + r))];
  }
  /** Magazin und Turmvorrat: Zeilen (je 32 hoch) unter dem Anker oben rechts */
  private get ammoRows(): number {
    const mag = !!this.wpn.mag && !this.wpn.beam && this.guns.length > 0;
    let rows = mag ? 1 : 0;
    for (const fixed of [false, true]) if (this.pTur.some((t) => { const m = (t.w ?? this.tw).missile; return !!m && !!m.fixed === fixed && t.ammo != null; })) rows++;
    return rows;
  }
  private get ammoBase(): [number, number, number] { return [this.w - 20, this.quer ? TOP + 122 : TOP + 184, 1]; }
  private get ammoExt(): LayExt { return [114 + (this.ship.aspect ? 28 : 0), 16, 4, Math.max(1, this.ammoRows) * 32 - 22]; }
  /** Anker und Maßstab der Vorratsanzeigen (verschiebbar wie die Tasten) */
  private get ammoPlace(): [number, number, number] { return this.placed('vorrat', this.ammoBase, this.ammoExt); }
  /** Zeichnung der Vorratsanzeigen an ihren Platz verschieben und skalieren (Zeichencode bleibt in Grundlage) */
  private ammoXf(ctx: CanvasRenderingContext2D): void {
    const [bx, by] = this.ammoBase, [x, y, k] = this.ammoPlace;
    if (x === bx && y === by && k === 1) return;
    ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-bx, -by);
  }
  /** Tasten, die gerade zu sehen sind (nur die lassen sich anordnen): Anker und Rahmen samt Beschriftung */
  private get layoutItems(): LayItem[] {
    const out: LayItem[] = [];
    const add = (id: LaySel, name: string, c: [number, number, number], r0: number, e?: LayExt) => {
      const k = c[2] / r0, [l, t, r, b] = e ?? [r0, r0, r0, r0];
      out.push({ id, name, a: [c[0], c[1]], b: [c[0] - l * k, c[1] - t * k, c[0] + r * k, c[1] + b * k] });
    };
    if (this.ctrl === 'eins' && !this.pc && this.guns.length) add('fire', 'Feuer', this.btnFire, 40);
    if (this.launchers.length) add('missile', 'Raketen', this.btnMissile, 27, [27, 42, 27, 27]);
    add('special', SPECIALS[this.ship.special].name, this.btnDash, this.btnDashBase[2]);
    if (this.holdShown) add('halten', 'Ziel halten', this.btnHold, this.btnHoldBase[2]);
    if (this.fireModeShown) add('feuer', 'Feuerart', this.btnFireMode, 18, FEUER_EXT);
    add('zoom', 'Sicht und Zoom', this.btnZoomIn, 15, ZOOM_EXT);
    { const [rx, ry, rw] = this.radarRect; add('radar', 'Radar', [rx + rw / 2, ry + rw / 2, rw / 2], 46); }
    const ob = this.orderBtns, ob0 = this.orderBtnsBase;
    if (ob.length) add('orders', 'Turmbefehle', [ob[0][1], ob[0][2], ob[0][3]], ob0[0][3], this.ordersExt);
    if (this.ammoRows) add('vorrat', this.ammoRows > 1 ? 'Magazin und Vorrat' : 'Magazin', this.ammoPlace, 1, this.ammoExt);
    // Sticks (nur beim Anordnen): Vorschau an ihrer üblichen Stelle, zum Einstellen von Größe, Deckkraft und Zonen
    if (this.layEdit && !this.pc) {
      const [lx, ly] = this.stickHome('L');
      add('stickL', this.ctrl === 'eins' ? 'Stick' : 'Linker Stick', [lx, ly, this.joyR], this.joyR);
      if (this.ctrl !== 'eins') { const [rx, ry] = this.stickHome('R'); add('stickR', 'Rechter Stick', [rx, ry, this.aimR], this.aimR); }
    }
    return out;
  }
  /** Tasten anordnen: aktiv, gewählte Taste, laufendes Ziehen (Taste oder Größenregler) */
  private layEdit = false;
  private laySel: LaySel | null = null;
  private layDrag: { id: number; what: 'item' | 'size'; key?: LaySel; row?: number; gx: number; gy: number } | null = null;
  private layDone: (() => void) | null = null;
  /** vom Spielrahmen: Tasten anordnen ein-/ausschalten (das Spiel steht so lange still) */
  layoutEdit(on: boolean, done?: () => void): void {
    this.layEdit = on;
    this.layDrag = null;
    this.layDone = on ? done ?? null : null;
    if (on) { this.laySel = this.layoutItems[0]?.id ?? null; this.joy = null; this.aim = null; if (this.fireId !== 99) this.fireId = null; }
  }
  /** Bedienfeld beim Anordnen: dort, wo es am wenigsten verdeckt (die gewählte Taste nie); steht still, solange gezogen wird */
  private layPanelAt: { x: number; y: number } | null = null;
  private get layPanel(): { x: number; y: number; w: number; h: number } {
    const w = Math.min(this.w - 24, 340), h = 82 + 34 * this.layRows.length;
    if (!this.layDrag || !this.layPanelAt) {
      const xs = this.quer ? [(this.w - w) / 2, 16, this.w - w - 16] : [(this.w - w) / 2];
      const ys = [(this.h - h) / 2, TOP + 112, this.h - h - 24, TOP + 8];
      let best = Infinity;
      for (const y of ys) for (const x of xs) {
        let cost = 0;
        for (const it of this.layoutItems) {
          const [x0, y0, x1, y1] = it.b, ox = Math.min(x + w, x1 + 8) - Math.max(x, x0 - 8), oy = Math.min(y + h, y1 + 8) - Math.max(y, y0 - 8);
          if (ox > 0 && oy > 0) cost += ox * oy * (it.id === this.laySel ? 50 : 1);
        }
        if (cost < best - 1) { best = cost; this.layPanelAt = { x, y }; }
      }
    }
    return { ...this.layPanelAt!, w, h };
  }
  /** Regler im Bedienfeld: Tasten haben nur die Größe, Sticks Größe, Deckkraft und (rechts, zwei Sticks) die Zonen */
  private get layRows(): { key: 'layS' | keyof StickSettings; label: string; lo: number; hi: number }[] {
    const sel = this.laySel;
    if (!isStickSel(sel)) return [{ key: 'layS', label: 'Größe', lo: LAY_MIN, hi: LAY_MAX }];
    const L = STICK_LIMITS;
    const rows: { key: 'layS' | keyof StickSettings; label: string; lo: number; hi: number }[] = [
      { key: 'size', label: 'Größe', lo: L.size[0], hi: L.size[1] }, { key: 'alpha', label: 'Deckkraft', lo: L.alpha[0], hi: L.alpha[1] },
    ];
    if (sel === 'stickR' && this.ctrl === 'zwei') rows.push({ key: 'full', label: 'Drehen voll', lo: L.full[0], hi: L.full[1] }, { key: 'fire', label: 'Feuern ab', lo: L.fire[0], hi: L.fire[1] });
    return rows;
  }
  /** übliche Stelle eines Sticks (Vorschau beim Anordnen) */
  private stickHome(side: 'L' | 'R'): [number, number] {
    const q = this.quer;
    if (side === 'L') { const R = this.joyR; return [clamp(this.w * (q ? 0.16 : 0.24), R + 8, this.w / 2 - R * 0.5), clamp(this.h * (q ? 0.68 : 0.78), TOP + R, this.h - R - 8)]; }
    const R = this.aimR;
    return [clamp(this.w * 0.7, this.w / 2 + R * 0.5, this.w - R - 8), clamp(this.h * (q ? 0.55 : 0.6), TOP + R, this.h - R - 8)];
  }
  private layHit(x: number, y: number): { kind: 'slider' | 'reset' | 'all' | 'done' | 'panel'; row?: number } | null {
    const p = this.layPanel;
    if (x < p.x || x > p.x + p.w || y < p.y || y > p.y + p.h) return null;
    const by = p.y + p.h - 34, bw = (p.w - 32) / 3;
    if (y > by - 4) {
      const k = Math.floor((x - p.x - 12) / (bw + 4));
      return { kind: k <= 0 ? 'reset' : k === 1 ? 'all' : 'done' };
    }
    const row = Math.floor((y - p.y - 40) / 34);
    if (y > p.y + 40 && row >= 0 && row < this.layRows.length) return { kind: 'slider', row };
    return { kind: 'panel' };
  }
  private laySize(x: number, row = 0): void {
    const sel = this.laySel, r = this.layRows[row];
    if (!sel || !r) return;
    const p = this.layPanel, f = clamp((x - p.x - 84) / (p.w - 150), 0, 1), v = r.lo + f * (r.hi - r.lo);
    if (r.key === 'layS') { if (!isStickSel(sel)) setLayout(this.quer, sel, { s: v }); return; }
    // Sticks: wirkt sofort auf die Vorschau (und im Kampf)
    this.stick = setStickSettings({ [r.key]: Math.round(v * 100) / 100 });
  }
  private layDown(id: number, x: number, y: number): void {
    const h = this.layHit(x, y);
    if (h) {
      if (h.kind === 'slider') { this.layDrag = { id, what: 'size', row: h.row, gx: 0, gy: 0 }; this.laySize(x, h.row); }
      else if (h.kind === 'reset' && this.laySel) { if (isStickSel(this.laySel)) this.resetStick(this.laySel); else setLayout(this.quer, this.laySel, null); sfx.tap(); }
      else if (h.kind === 'all') { resetLayout(this.quer); this.stick = resetStickSettings(); sfx.tap(); }
      else if (h.kind === 'done') { sfx.tap(); const d = this.layDone; this.layoutEdit(false); d?.(); }
      return;
    }
    // Taste wählen und greifen (die zuletzt berührte ist markiert, für sie gilt der Größenregler)
    // im Rahmen (oder knapp daneben); liegen Rahmen übereinander, gewinnt der kleinere
    let best: LayItem | null = null, bd = Infinity;
    for (const it of this.layoutItems) {
      const [x0, y0, x1, y1] = it.b, d = Math.max(x0 - x, x - x1, y0 - y, y - y1, 0);
      const score = d > 0 ? 1e9 + d : (x1 - x0) * (y1 - y0);
      if (d < 14 && score < bd) { bd = score; best = it; }
    }
    if (!best) return;
    this.laySel = best.id;
    this.layDrag = { id, what: 'item', key: best.id, gx: x - best.a[0], gy: y - best.a[1] };
    sfx.tap();
  }
  private layMove(id: number, x: number, y: number): void {
    const d = this.layDrag;
    if (!d || d.id !== id) return;
    if (d.what === 'size') { this.laySize(x, d.row); return; }
    // Sticks bleiben, wo der Daumen aufsetzt – nicht verschiebbar
    if (isStickSel(d.key ?? null)) return;
    const key = d.key as LayoutId, at = () => this.layoutItems.find((i) => i.id === key)?.a;
    const a = at();
    if (!a) return;
    // um die Verschiebung des Ankers weiterschieben; am Rand nicht weiter zählen (sonst klebt die Taste beim Zurückziehen)
    const tx = x - d.gx, ty = y - d.gy, o = layoutOf(this.quer)[key] ?? { dx: 0, dy: 0, s: 1 };
    setLayout(this.quer, key, { dx: o.dx + tx - a[0], dy: o.dy + ty - a[1] });
    const b = at()!, o2 = layoutOf(this.quer)[key]!;
    setLayout(this.quer, key, { dx: o2.dx - (tx - b[0]), dy: o2.dy - (ty - b[1]) });
  }
  /** Stick auf Grundeinstellung (links: Größe und Deckkraft gelten für beide; rechts zusätzlich die Zonen) */
  private resetStick(sel: StickSel): void {
    const d = STICK_DEFAULT;
    this.stick = setStickSettings(sel === 'stickR' ? { size: d.size, alpha: d.alpha, full: d.full, fire: d.fire } : { size: d.size, alpha: d.alpha });
  }
  /** Tasten anordnen: Rahmen um jede Taste, die gewählte leuchtet; Bedienfeld mit Größenregler */
  private drawLayout(ctx: CanvasRenderingContext2D, t: number): void {
    ctx.save();
    // Vorschau der Sticks in eingestellter Größe und Deckkraft (rechts mit Lenkring und Feuerband)
    if (!this.pc) {
      ctx.save();
      ctx.globalAlpha = this.stick.alpha;
      const [lx, ly] = this.stickHome('L');
      drawStick(ctx, { ox: lx, oy: ly, kx: 0.3, ky: -0.35 }, this.joyR, { color: '#3fe0c5', t, rings: [{ r: this.ctrl === 'zwei' ? 0.12 : TURN_ONLY, dashed: true }] });
      if (this.ctrl !== 'eins') {
        const [rx, ry] = this.stickHome('R');
        if (this.ctrl === 'zwei') drawStick(ctx, { ox: rx, oy: ry, kx: -0.2, ky: -0.4 }, this.aimR, { color: '#3fe0c5', t, rings: [{ r: this.stick.full, dashed: true }], band: { from: this.stick.fire, to: 1, color: '#ffb547', on: false } });
        else drawStick(ctx, { ox: rx, oy: ry, kx: 0, ky: 0 }, this.aimR, { color: '#3fe0c5', t });
      }
      ctx.restore();
    }
    for (const it of this.layoutItems) {
      const [x0, y0, x1, y1] = it.b, on = it.id === this.laySel;
      ctx.setLineDash(on ? [] : [5, 5]);
      ctx.strokeStyle = on ? '#ffd27a' : 'rgba(159,255,240,0.55)';
      ctx.lineWidth = on ? 2.5 : 1.4;
      if (on) { ctx.shadowColor = 'rgba(255,181,71,0.9)'; ctx.shadowBlur = 10 + 4 * Math.sin(t * 4); }
      ctx.beginPath(); ctx.roundRect(x0 - 6, y0 - 6, x1 - x0 + 12, y1 - y0 + 12, 10); ctx.stroke();
      ctx.shadowBlur = 0;
    }
    ctx.setLineDash([]);
    const p = this.layPanel, sel = this.layoutItems.find((i) => i.id === this.laySel), o = this.laySel && !isStickSel(this.laySel) ? layoutOf(this.quer)[this.laySel] : undefined;
    ctx.fillStyle = 'rgba(4,10,15,0.92)';
    ctx.strokeStyle = 'rgba(110,220,205,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, 12); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e4f3f0';
    ctx.font = '600 13px "Chakra Petch", Barlow, sans-serif';
    ctx.fillText('Tasten und Sticks', p.x + 12, p.y + 20);
    ctx.fillStyle = '#ffd27a';
    ctx.textAlign = 'right';
    ctx.fillText(sel ? sel.name : 'Taste antippen', p.x + p.w - 12, p.y + 20);
    ctx.font = '500 11px Barlow, sans-serif';
    ctx.fillStyle = 'rgba(169,195,198,0.85)';
    ctx.textAlign = 'left';
    ctx.fillText(isStickSel(this.laySel) ? 'Sticks erscheinen, wo der Daumen aufsetzt' : `Ziehen zum Verschieben · ${this.quer ? 'quer' : 'hochkant'} gemerkt`, p.x + 12, p.y + 35);
    // Regler: Tasten nur Größe, Sticks Größe, Deckkraft und Zonen
    for (const [k, r] of this.layRows.entries()) {
      const v = r.key === 'layS' ? (o?.s ?? 1) : this.stick[r.key], f = clamp((v - r.lo) / (r.hi - r.lo), 0, 1);
      const sy = p.y + 57 + k * 34, sx0 = p.x + 84, sx1 = p.x + p.w - 66;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(169,195,198,0.85)';
      ctx.font = '500 11px Barlow, sans-serif';
      ctx.fillText(r.label, p.x + 12, sy + 4);
      ctx.textAlign = 'right';
      ctx.fillText(`${Math.round(v * 100)} %`, p.x + p.w - 12, sy + 4);
      ctx.strokeStyle = 'rgba(110,220,205,0.25)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx0, sy); ctx.lineTo(sx1, sy); ctx.stroke();
      ctx.strokeStyle = r.key === 'fire' ? '#ffb547' : '#5ff0d8';
      ctx.beginPath(); ctx.moveTo(sx0, sy); ctx.lineTo(sx0 + (sx1 - sx0) * f, sy); ctx.stroke();
      ctx.lineCap = 'butt';
      drawKnob(ctx, sx0 + (sx1 - sx0) * f, sy, 10, { color: '#ffb547', on: true, t });
    }
    // Knöpfe
    const by = p.y + p.h - 34, bw = (p.w - 32) / 3;
    for (const [k, label] of [[0, 'Zurücksetzen'], [1, 'Alle zurück'], [2, 'Fertig']] as const) {
      const bx = p.x + 12 + k * (bw + 4);
      ctx.fillStyle = k === 2 ? 'rgba(63,224,197,0.85)' : 'rgba(20,40,50,0.9)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, 26, 8); ctx.fill();
      ctx.fillStyle = k === 2 ? '#03110e' : '#e4f3f0';
      ctx.font = '600 12px "Chakra Petch", Barlow, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, bx + bw / 2, by + 17);
    }
    ctx.restore();
  }

  /** Radar oben rechts (antippen öffnet die taktische Karte) */
  private get radarRect(): [number, number, number, number] {
    // (spielbarer Anfang: hochkant tiefer, darüber steht der Funk)
    const [x, y, r] = this.placed('radar', [this.w - 56, TOP + (this.prologOn && !this.quer ? 98 : 52), 46]);
    return [x - r, y - r, 2 * r, 2 * r];
  }
  private panId: number | null = null;
  private panTap = 0;
  private get btnDashBase(): [number, number, number] { return this.quer ? [this.w - 150, this.h - 140, 25] : [this.w - 60, this.h - 182, 25]; }
  private get btnDash(): [number, number, number] { return this.placed('special', this.btnDashBase); }
  /** Befehlsknöpfe der Türme: links über dem Joystick (M oben, L darunter; nur wenn das Schiff solche Türme hat) */
  private get orderBtns(): [OrderKey, number, number, number][] {
    const base = this.orderBtnsBase;
    if (!base.length) return base;
    // als Gruppe verschoben und skaliert (um den ersten Knopf)
    const [, ax, ay, ar] = base[0], [x, y, r] = this.placed('orders', [ax, ay, ar], this.ordersExt), k = r / ar;
    return base.map(([key, bx, by, br]) => [key, x + (bx - ax) * k, y + (by - ay) * k, br * k]);
  }
  private get orderBtnsBase(): [OrderKey, number, number, number][] {
    const out: [OrderKey, number, number, number][] = [];
    // Träger: je Feuergruppe ein kleiner Knopf, vom Bug (oben) zum Heck (unten), L-Gruppen darunter
    const gs = this.ship.groups;
    // spielbarer Anfang: Dren braucht keine Befehle
    if (this.prologOn) return out;
    // ganz am linken Rand (mit kleinem Abstand und dem Sicherheitsrand des Geräts), damit das Bild frei bleibt
    const edge = this.safeL + 6;
    const wing = this.wings.length > 0;
    if (gs) {
      // vom oberen Textbereich (Fortschritt, zwei Zeilen) bis über den Joystick; reicht der Platz nicht für eine
      // Spalte mit gut greifbaren Knöpfen, zwei Spalten nebeneinander
      // Turmgruppen (Träger und M-Schiffe mit Gruppen), darunter die L-Türme an der Bordwand (Klapperschlange)
      const keys: OrderKey[] = [...(wing ? ['w' as const] : []), ...gs.map((_, i) => `g${i}` as OrderKey), ...(this.pL.length ? ['l' as const] : [])];
      const y1 = this.quer ? this.h - 150 : this.h - 262, top = this.quer ? TOP + 10 : TOP + 50, gap = wing ? 10 : 0, n = keys.length;
      const fit = (m: number) => Math.min(31, (y1 - top - 14 - gap) / Math.max(1, m - 1));
      const cols = fit(n) >= 26 ? 1 : 2, per = Math.ceil(n / cols), step = fit(per), r = Math.min(14, step * 0.46);
      keys.forEach((k, i) => {
        const c = Math.floor(i / per), j = i % per;
        // jede Spalte endet unten bei y1; die Staffel (oben in Spalte 1) etwas abgesetzt
        const y = y1 - (per - 1 - j) * step - (c === 0 && wing && j === 0 ? gap : 0);
        out.push([k, edge + r + c * (2 * r + 7), c === 0 ? y : y1 - (n - per - 1 - j) * step, r]);
      });
      // Reihenfolge der Liste wie bisher: Feuergruppen, dann die Staffel
      return [...out.filter(([k]) => k !== 'w'), ...out.filter(([k]) => k === 'w')];
    }
    // Unterkante der Spalte: hochkant über dem Joystick, quer tiefer (sonst ragt sie in die Kopfzeile)
    const yb = this.quer ? this.h - 150 : this.h - 270;
    if (this.pTur.length) out.push(['m', edge + 20, yb - (this.pL.length ? 60 : 0), 20]);
    if (this.pL.length) out.push(['l', edge + 20, yb, 20]);
    if (wing) out.push(['w', edge + 20, yb - (this.pTur.length ? 60 : 0) - (this.pL.length ? 60 : 0), 20]);
    return out;
  }

  hud(): HudItem[] {
    const base = this.hudBase();
    if (!this.wings.length || this.prologOn) return base;
    const live = this.wings.filter((w) => w.state !== 'dead').length;
    return [...base, { label: 'Staffel', value: `${live}/${this.wings.length}`, warn: live < this.wings.length }];
  }

  private hudBase(): HudItem[] {
    const me: HudItem = { label: this.ship.cls === 'S' ? 'Jäger' : this.ship.role, value: `${Math.ceil(this.hull)} %`, warn: this.hull < 35 };
    if (this.prologOn) { const n = this.wards.slice(1, 4).filter((w) => !w.dead).length; return [{ label: 'Docks', value: `${n}/3`, warn: n < 3 }, me]; }
    if (this.school) return [{ label: 'Station', value: `${Math.min(this.school.st + 1, this.school.stations)}/${this.school.stations}` }, { label: 'Übung', value: this.school.stationName }];
    const pct = (w: Ward | undefined) => (w && !w.dead ? w.hull / w.max : 0);
    const w0 = this.wards[0];
    switch (this.mission) {
      case 'konvoi': {
        const live = this.liveWards;
        return [{ label: 'Konvoi', value: `${live.length}/3`, warn: live.length < 3 || live.some((w) => w.hull / w.max < 0.35) }, me];
      }
      case 'station': return [{ label: 'Station', value: `${Math.ceil(pct(w0) * 100)} %`, warn: pct(w0) < 0.35 }, me];
      case 'flucht': return [{ label: 'Sprung', value: `${Math.floor(this.charge * 100)} %` }, { label: 'Frachter', value: `${Math.ceil(pct(w0) * 100)} %`, warn: pct(w0) < 0.35 }, me];
      case 'bergung': return [{ label: 'Container', value: `${this.crateDone}/${CRATES}`, warn: CRATES - this.crateLost < CRATES_MIN + 1 }, { label: 'Schiff', value: `${Math.ceil(pct(w0) * 100)} %`, warn: pct(w0) < 0.35 }, me];
      case 'ueberfall': return [{ label: 'Frachter', value: `${this.cargoKilled}/${CARGO_N}`, warn: this.cargoEscaped > 0 }, me];
      case 'ueberleben': return [{ label: 'Welle', value: this.mode === 'endless' ? `${Math.max(1, this.wave + 1)}` : `${Math.max(1, this.wave + 1)}/${this.nWaves}` }, me];
      case 'hive': {
        const core = this.enemies.find((e) => e.nest), t = this.tube!;
        if (this.hiveEsc) return [{ label: 'Ausgang', value: `${Math.max(0, Math.round((t.entryY - this.py) / 10))} m`, warn: this.collapseY != null && this.py - this.collapseY < 500 }, me];
        return [{ label: 'Kern', value: core ? `${Math.ceil(((core.hp + core.sh) / (core.max + core.shMax)) * 100)} %` : '–' }, me];
      }
      case 'nest': {
        const core = this.enemies.find((e) => e.nest);
        const open = this.enemies.filter((e) => e.parent?.nest && e.weapon === 'brut').length;
        return [{ label: open ? 'Brutöffnungen' : 'Kern', value: open ? `${open}` : `${core ? Math.ceil((core.hp / core.max) * 100) : 0} %` }, me];
      }
      default: return [{ label: 'Frachter', value: `${Math.ceil(pct(w0) * 100)} %`, warn: pct(w0) < 0.35 }, me];
    }
  }

  points(): number { return this.score.points; }
  combo(): number { return this.score.combo; }

  // ---------- Eingabe ----------

  pointerDown(id: number, x: number, y: number): void {
    if (this.prologOn && this.prolog?.tap(x, y)) return;
    if (this.prologOn && (!this.prolog || this.prolog.locked)) return;
    // angehalten: jeder Finger verschiebt die Kamera, zwei zoomen
    if (this.looking) {
      this.camTouch.set(id, { x, y, x0: x, y0: y, t0: performance.now() });
      if (this.camTouch.size === 2) { const [a, b] = [...this.camTouch.values()]; this.pinchD = Math.hypot(a.x - b.x, a.y - b.y); this.pinched = true; }
      return;
    }
    if (this.layEdit) { this.layDown(id, x, y); return; }
    if (id !== MOUSE_ID && this.pc) { this.pc = false; this.keys.clear(); this.mouseFire = false; }
    if (this.choosing) { this.pickCardAt(x, y); return; }
    // Logbuch: nur ein Tipp auf den Kasten schließt ihn – daneben passiert nichts (kein versehentliches Wegklicken)
    if (this.logShow?.hold) { const [lx, ly, lw, lh] = this.logRect; if (x >= lx && x <= lx + lw && y >= ly && y <= ly + lh) this.closeLog(); return; }
    if (this.tac) { this.tacTap(x, y); return; }
    if (this.cmd) { this.cmdDown(id, x, y); return; }
    if (this.capTap(x, y)) return;
    const [rx, ry, rw, rh] = this.radarRect;
    if (!this.prologOn && x >= rx && x <= rx + rw && y >= ry && y <= ry + rh) { this.openTac(); return; }
    const [fmx, fmy, fmr] = this.btnFireMode;
    if (this.fireModeShown && Math.hypot(x - fmx, y - fmy) < fmr + 8) { this.toggleFireMode(); return; }
    const [cbx, cby, cbr] = this.btnCam;
    if (Math.hypot(x - cbx, y - cby) < cbr + 8) { this.setCamMode(this.camMode === 'schiff' ? 'frei' : this.camMode === 'frei' ? 'auto' : 'schiff'); return; }
    const [fbx, fby, fbr] = this.btnFire;
    if (this.ctrl === 'eins' && Math.hypot(x - fbx, y - fby) < fbr + 12) { this.fireId = id; return; }
    for (const [btn, step] of [[this.btnZoomOut, 1], [this.btnZoomIn, -1]] as const) {
      if (Math.hypot(x - btn[0], y - btn[1]) < btn[2] + 8) { this.setZoom(step); return; }
    }
    if (this.onPanTrack(x, y)) {
      // zweimal kurz angetippt: zurück zur Mitte
      const now = performance.now();
      if (now - this.panTap < 320) { this.camPan = 0; this.panTap = 0; sfx.tap(); return; }
      this.panTap = now;
      this.panId = id;
      this.setPan(y);
      return;
    }
    if (this.holdShown) { const [hx, hy, hr] = this.btnHold; if (Math.hypot(x - hx, y - hy) < hr + 8) { this.toggleHold(); return; } }
    const [bx, by, br] = this.btnMissile;
    if (Math.hypot(x - bx, y - by) < br + 10) { this.fireMissiles(); return; }
    const [dx, dy, dr] = this.btnDash;
    if (Math.hypot(x - dx, y - dy) < dr + 10) {
      if (this.ship.special === 'torpedo') { this.startTorpAim(id, x, y); return; }
      this.doSpecial();
      return;
    }
    for (const [which, ox, oy, orr] of this.orderBtns) {
      if (Math.hypot(x - ox, y - oy) < orr + 8) { this.orderDrag = { id, which, x0: ox, y0: oy, pick: null }; sfx.tap(); return; }
    }
    // freie Sicht und Beobachter: oben verschieben Finger die Kamera (zwei Finger zoomen) – unten bleiben die Sticks,
    // damit man weiter fliegen kann, während man das Geschehen beobachtet
    if (this.camMode !== 'schiff' && (y < this.camZoneY || this.camTouch.size > 0)) {
      this.camTouch.set(id, { x, y, x0: x, y0: y, t0: performance.now() });
      if (this.camTouch.size === 2) { const [a, b] = [...this.camTouch.values()]; this.pinchD = Math.hypot(a.x - b.x, a.y - b.y); this.pinched = true; }
      return;
    }
    if (this.camMode !== 'schiff') this.stickTap = { id, x, y, t: performance.now() };
    // zwei Sticks: rechte Hälfte zielt und feuert, linke fliegt
    if (this.ctrl !== 'eins' && x > this.w / 2) {
      // Zielhaltung: rechts ist eine Feuertaste (Fadenkreuz), solange der Finger liegt, wird gefeuert
      if (this.hold) {
        if (this.holdPad?.id == null) { this.holdPad = { id, x: clamp(x, this.w / 2 + 50, this.w - 58), y: clamp(y, TOP + 58, this.h - 58) }; if (this.fireId !== 99) { this.fireId = id; this.ringFlash = 0.25; sfx.tick(); } }
        return;
      }
      // ein neuer Finger übernimmt den Stick immer (falls das Loslassen eines alten Fingers verloren ging, hinge er sonst fest)
      if (!this.aim || this.aim.id !== id) {
        if (this.aim && this.fireId === this.aim.id) this.fireId = null;
        // Mitte so weit vom Rand, dass der ganze Kreis samt Feuerring erreichbar bleibt
        // Lenkachse ist länger: die Mitte so weit vom Rand, dass beide Enden erreichbar bleiben
        const R = this.aimR, lh = this.ctrl === 'lenk' && this.lenk.axis === 'h' ? R * LENK_W : R, lv = this.ctrl === 'lenk' && this.lenk.axis === 'v' ? R * LENK_W : R;
        const ox = clamp(x, Math.min(this.w / 2 + R * 0.5, this.w - lh - 8), this.w - lh - 8), oy = clamp(y, TOP + lv, this.h - lv - 8);
        this.aim = { id, ox, oy, kx: 0, ky: 0 };
        this.pointerMove(id, x, y);
      }
      return;
    }
    // ein echter Finger ersetzt den gehaltenen Kurs des Trägers (id 98) aus freier Sicht oder Karte; die Mitte steht fest,
    // so weit vom Rand, dass der ganze Kreis erreichbar bleibt (wie beim rechten Stick)
    // ein neuer Finger übernimmt den linken Stick immer – auch wenn das Loslassen des alten verloren ging
    if (!this.joy || this.joy.id !== 99) {
      const R = this.joyR, ox = clamp(x, R + 8, this.ctrl === 'eins' ? this.w - R - 8 : this.w / 2 - R * 0.5), oy = clamp(y, TOP + R, this.h - R - 8);
      this.joy = { id, ox, oy, kx: 0, ky: 0 };
      if (ox !== x || oy !== y) this.pointerMove(id, x, y);
    }
  }

  pointerMove(id: number, x: number, y: number): void {
    if (this.stickTap?.id === id && Math.hypot(x - this.stickTap.x, y - this.stickTap.y) > 12) this.stickTap.moved = true;
    if (this.layEdit) { this.layMove(id, x, y); return; }
    if (this.cmd && this.cmdMove(id, x, y)) return;
    if (this.panId === id) { this.setPan(y); return; }
    if (this.torpAim?.id === id) { this.moveTorpAim(x, y); return; }
    // zurück am Schiff: ein Finger, der schon vorher auf einem Stick lag, übernimmt ihn wieder (an seiner jetzigen Stelle)
    if (this.camMode === 'schiff' && !this.tac) {
      if (id === this.heldJoy && (!this.joy || this.joy.id === 98)) { this.joy = { id, ox: x, oy: y, kx: 0, ky: 0 }; this.heldJoy = null; }
      else if (id === this.heldAim && !this.aim) { this.aim = { id, ox: x, oy: y, kx: 0, ky: 0 }; this.heldAim = null; }
    }
    const ct = this.camTouch.get(id);
    if (ct) {
      if (this.camTouch.size >= 2) {
        ct.x = x; ct.y = y;
        const [a, b] = [...this.camTouch.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.pinchD > 0 && d > 0) this.zoom = this.zoomGoal = clamp(this.zoom * (d / this.pinchD), ZOOMS[ZOOMS.length - 1], ZOOMS[0]);
        this.pinchD = d;
        return;
      }
      this.camFX -= (x - ct.x) / this.zoom;
      this.camFY -= (y - ct.y) / this.zoom;
      ct.x = x; ct.y = y;
      if (Math.hypot(x - ct.x0, y - ct.y0) > 10) { this.camFollow = null; if (this.camMode === 'auto') this.camMode = 'frei'; }
      return;
    }
    const od = this.orderDrag;
    if (od?.id === id) {
      // Richtung des Wischens wählt den Befehl
      const dx = x - od.x0, dy = y - od.y0;
      // nächste der fünf Richtungen (oben alle, links S, rechts M, unten L, schräg rechts oben Strukturen)
      let pick: string | null = null, best = -2;
      if (Math.hypot(dx, dy) >= 20) for (const [o, ux, uy] of od.which === 'w' ? WING_DIRS : ORDER_DIRS) { const dot = (dx * ux + dy * uy) / Math.hypot(dx, dy); if (dot > best) { best = dot; pick = o; } }
      if (pick !== od.pick) { od.pick = pick; if (pick) sfx.tick(); }
      // Staffel: weit ins Feld gezogen – ab hier wird gezeichnet, ohne den Finger abzusetzen
      if (od.which === 'w' && Math.hypot(dx, dy) > 104) { this.orderDrag = null; this.openCmd(); if (this.cmd) this.cmdDown(id, x, y); }
      return;
    }
    const j = this.joy?.id === id ? this.joy : this.aim?.id === id ? this.aim : null;
    if (!j) return;
    let dx = x - j.ox, dy = y - j.oy;
    if (j === this.aim && this.ctrl === 'lenk') {
      // Lenkachse: längs der Achse weiter (LENK_W), quer wie der Stick
      const R = this.aimR, h = this.lenk.axis === 'h';
      j.kx = clamp(dx / R, h ? -LENK_W : -1, h ? LENK_W : 1);
      j.ky = clamp(dy / R, h ? -1 : -LENK_W, h ? 1 : LENK_W);
      return;
    }
    const d = Math.hypot(dx, dy), max = j === this.aim ? this.aimR : this.joyR;
    if (d > max) {
      // beide Sticks bleiben fest, wo der Daumen aufgesetzt hat (man schiebt sie nicht versehentlich über den Bildschirm);
      // über den Rand hinaus zählt voller Ausschlag in diese Richtung
      dx = (dx / d) * max;
      dy = (dy / d) * max;
    }
    j.kx = dx / max;
    j.ky = dy / max;
  }

  pointerUp(id: number): void {
    if (this.layEdit) { if (this.layDrag?.id === id) this.layDrag = null; return; }
    if (this.cmd && this.cmdUp(id)) return;
    if (this.panId === id) this.panId = null;
    if (this.torpAim?.id === id) { this.releaseTorpAim(); return; }
    if (this.heldJoy === id) this.heldJoy = null;
    // freie Sicht: Stick-Finger nur kurz angetippt (nicht gezogen) – wie oben: dem Objekt dort folgen
    const st = this.stickTap;
    if (st?.id === id) {
      this.stickTap = null;
      // kurz angetippt, ohne den Finger zu bewegen: dorthin sehen (nicht nach dem Stickausschlag – am Rand ist die Stickmitte verschoben)
      if (this.camMode !== 'schiff' && performance.now() - st.t < 350 && !st.moved) this.followAt(st.x, st.y);
    }
    if (this.heldAim === id) this.heldAim = null;
    const ct = this.camTouch.get(id);
    if (ct) {
      this.camTouch.delete(id);
      // kurz angetippt (ohne Ziehen, ohne Zoomen): dem Objekt dort folgen
      if (!this.pinched && Math.hypot(ct.x - ct.x0, ct.y - ct.y0) < 10 && performance.now() - ct.t0 < 400) this.followAt(ct.x0, ct.y0);
      if (!this.camTouch.size) {
        // nach dem Zoomen mit zwei Fingern auf die nächste Zoomstufe einrasten (für die Tasten + und −)
        if (this.pinched) this.zoomGoal = ZOOMS.reduce((a, z) => (Math.abs(z - this.zoom) < Math.abs(a - this.zoom) ? z : a), ZOOMS[0]);
        this.pinched = false; this.pinchD = 0;
      }
      return;
    }
    const od = this.orderDrag;
    if (od?.id === id) {
      // gewischt: gewählter Befehl; nur angetippt: weiter zum nächsten
      if (od.which === 'w') {
        // kurz gewischt: Dauerbefehl; nur angetippt: Befehlsmodus (Manöver zeichnen)
        if (od.pick) this.setWingOrder(od.pick as WingOrder); else this.openCmd();
      } else {
        const cur = this.orderOf(od.which);
        const next = (od.pick as TurretOrder | null) ?? ORDER_DIRS[(ORDER_DIRS.findIndex(([o]) => o === cur) + 1) % ORDER_DIRS.length][0];
        this.setOrder(od.which, next);
      }
      this.orderDrag = null;
    }
    if (this.joy?.id === id) { this.lastJoy = { kx: this.joy.kx, ky: this.joy.ky, t: performance.now() }; this.joy = null; }
    if (this.aim?.id === id) this.aim = null;
    if (this.holdPad?.id === id) this.holdPad.id = null;
    if (this.fireId === id) this.fireId = null;
  }

  /** Liegt der Punkt auf dem Kameraschieber (nur Träger)? */
  private onPanTrack(x: number, y: number): boolean {
    if (!this.ship.aspect) return false;
    const t = this.panTrack;
    return Math.abs(x - t.x) < 22 && y > t.y0 - 16 && y < t.y1 + 16;
  }

  private setPan(y: number): void {
    const t = this.panTrack;
    this.camPan = clamp(((y - t.y0) / (t.y1 - t.y0)) * 2 - 1, -1, 1);
  }

  // ---------- Kamera und taktische Karte ----------

  /** Kameramodus wechseln: beim Verlassen des Schiffs lassen die Sticks los – der Träger behält seinen Kurs */
  private setCamMode(m: 'schiff' | 'frei' | 'auto'): void {
    if (m === this.camMode) return;
    if (this.camMode === 'schiff') {
      this.camFX = this.camX + this.w / 2 / this.zoom;
      this.camFY = this.camY + (TOP + (this.h - TOP) * 0.5) / this.zoom;
      this.releaseSticks();
    }
    this.camMode = m;
    this.camFollow = null;
    this.camTouch.clear();
    this.pinched = false;
    this.autoT = 0;
    if (m === 'schiff' && this.joy?.id === 98) this.joy = null;
    sfx.tap();
    const text = m === 'frei' ? 'Freie Sicht: oben ziehen, zwei Finger zoomen, antippen = folgen · unten steuern die Sticks' : m === 'auto' ? 'Beobachter: Kamera folgt dem Gefecht · unten steuern die Sticks' : 'Kamera am eigenen Schiff';
    this.floats.add(this.camFX, this.camFY - 60 / this.zoom, text, '#9fe6ff', 13);
  }

  /** Sticks loslassen; der Träger fliegt mit dem letzten Schub weiter */
  private releaseSticks(): void {
    const j = this.joy;
    // gehaltene Finger merken: zurück am Schiff übernehmen sie die Sticks wieder, ohne neu aufzusetzen
    this.heldJoy = j && j.id < 98 ? j.id : null;
    this.heldAim = this.aim?.id ?? null;
    this.joy = this.ship.aspect && j && j.id !== 99 ? { id: 98, ox: j.ox, oy: j.oy, kx: j.kx, ky: j.ky } : j?.id === 99 ? j : null;
    this.aim = null;
    if (this.fireId !== 99) this.fireId = null;
  }

  /** Objekt an einer Bildschirmstelle (Gegner, Begleiter, eigenes Schiff); maxPx: Fangradius in Bildpunkten */
  private objectAt(wx: number, wy: number, maxPx: number, scale: number): Enemy | Wing | 'p' | null {
    let best: Enemy | Wing | 'p' | null = null, bd = Infinity;
    const test = (o: Enemy | Wing | 'p', x: number, y: number, r: number) => {
      const d = Math.max(0, Math.hypot(x - wx, y - wy) - r) * scale;
      if (d < maxPx && d < bd) { bd = d; best = o; }
    };
    for (const e of this.enemies) if (!e.parent) test(e, e.x, e.y, e.r);
    for (const w of this.wings) if (w.state === 'fly' || w.state === 'home') test(w, w.x, w.y, w.def.size * 0.4);
    if (this.outcome !== 'player') test('p', this.px, this.py, this.ship.aspect ? 0 : this.ship.r);
    return best;
  }

  /** Freie Sicht: angetippt – folgen (eigenes Schiff: zurück zur normalen Kamera) */
  private followAt(sx: number, sy: number): void {
    const [twx, twy] = this.sw(sx, sy);
    const o = this.objectAt(twx, twy, 36, this.zoom);
    if (!o) return;
    if (o === 'p') { this.setCamMode('schiff'); return; }
    this.camFollow = o;
    if (this.camMode === 'auto') this.camMode = 'frei';
    sfx.tick();
  }

  /** Beobachter: Mitte des dichtesten Gefechts (viele Gegner nah beieinander, eigene Schiffe zählen mehr) */
  private hotspot(): [number, number] {
    const units: [number, number, number][] = [];
    for (const e of this.enemies) if (!e.parent && !e.unseen) units.push([e.x, e.y, 1]);
    const foes = units.length;
    for (const w of this.wings) if (w.state === 'fly') units.push([w.x, w.y, 1.5]);
    if (this.outcome !== 'player') units.push([this.px, this.py, 2]);
    for (const w of this.liveWards) units.push([this.wx(w), this.wy(w), 2]);
    if (!foes) return [this.px, this.py];
    const R = 480;
    const score = (x: number, y: number) => {
      let sc = 0, f = 0;
      for (const [ux, uy, k] of units) if (Math.hypot(ux - x, uy - y) < R) { sc += k; if (k === 1) f++; }
      return f ? sc : 0;
    };
    let bx = this.px, by = this.py, bs = -1;
    for (let i = 0; i < foes; i++) { const sc = score(units[i][0], units[i][1]); if (sc > bs) { bs = sc; bx = units[i][0]; by = units[i][1]; } }
    // beim bisherigen Brennpunkt bleiben, solange er nicht deutlich schwächer ist (kein Hin- und Herspringen)
    if (this.autoX || this.autoY) { const cur = score(this.autoX, this.autoY); if (cur >= bs * 0.75) { bx = this.autoX; by = this.autoY; bs = cur; } }
    // Schwerpunkt der Einheiten dort
    let sx = 0, sy = 0, n = 0;
    for (const [ux, uy, k] of units) if (Math.hypot(ux - bx, uy - by) < R) { sx += ux * k; sy += uy * k; n += k; }
    return n ? [sx / n, sy / n] : [bx, by];
  }

  private openTac(): void {
    if (this.prologOn) return;
    this.closeCmd();
    if (this.choosing || this.endT >= 0) return;
    this.tac = true;
    this.releaseSticks();
    this.orderDrag = null;
    sfx.tap();
  }

  /** Karte schließen; zurück am eigenen Schiff steuern wieder die Sticks (kein gehaltener Kurs mehr) */
  private closeTac(): void {
    this.tac = false;
    if (this.camMode === 'schiff' && this.joy?.id === 98) this.joy = null;
  }

  /** Taktische Karte: Lage der Karte im Bild und die Tasten darunter */
  private get tacLayout(): { x0: number; y0: number; sc: number; btns: [string, string, number, number, number, number][] } {
    const btns: [string, string, number, number, number, number][] = [];
    const m = 14, bh = 34, rows = this.wings.length ? 2 : 1;
    const bottom = this.h - 18 - rows * (bh + 8);
    if (this.wings.length) {
      const bw = (this.w - m * 2 - 3 * 6) / 4;
      WING_DIRS.forEach(([o], i) => btns.push([o, o === 'angriff' ? 'Angriff' : o === 'struktur' ? 'Strukturen' : o === 'schutz' ? 'Schutz' : this.ship.bays ? 'Landen' : 'Sammeln', m + i * (bw + 6), this.h - 18 - 2 * bh - 8, bw, bh]));
    }
    btns.push(['zu', 'Zurück zum Kampf', m, this.h - 18 - bh, this.w - m * 2, bh]);
    const top = TOP + 44, avW = this.w - m * 2, avH = bottom - top - 26;
    const sc = Math.min(avW / this.WW, avH / this.WH);
    return { x0: m + (avW - this.WW * sc) / 2, y0: top + (avH - this.WH * sc) / 2, sc, btns };
  }

  /** Taktische Karte angetippt: Taste, Gegner (Staffel greift ihn an), Begleiter (folgen) oder freie Stelle (hinsehen) */
  private tacTap(x: number, y: number): void {
    const L = this.tacLayout;
    for (const [k, , bx, by, bw, bh] of L.btns) {
      if (x < bx || x > bx + bw || y < by || y > by + bh) continue;
      if (k === 'zu') { this.closeTac(); sfx.tap(); }
      else { this.wingFocus = null; this.setWingOrder(k as WingOrder); }
      return;
    }
    const wx = (x - L.x0) / L.sc, wy = (y - L.y0) / L.sc;
    if (wx < -60 || wy < -60 || wx > this.WW + 60 || wy > this.WH + 60) return;
    const o = this.objectAt(wx, wy, 24, L.sc);
    if (o && o !== 'p' && !('state' in o)) {
      if (this.wings.some((w) => w.state === 'fly' || w.state === 'dock' || w.state === 'out')) {
        // Ziel für die ganze Staffel
        this.wingFocus = o;
        for (const w of this.wings) if (w.state === 'fly') { w.tgt = o; w.tgtT = 0; w.phase = 'run'; w.phT = 0; }
        if (this.orders.w !== 'angriff' && this.orders.w !== 'struktur') this.setWingOrder('angriff');
        this.markT = 0;
        this.floats.add(o.x, o.y - o.r - 20, `Staffel greift an: ${o.nest ? 'Nest' : o.plat ? 'Turmplattform' : SPEC[o.kind].name}`, '#ffd27a', 13);
        sfx.tick();
        vibrate(15);
        return;
      }
    }
    // sonst: Karte schließen und dorthin sehen (Begleiter oder Gegner: ihm folgen; eigenes Schiff: normale Kamera)
    this.closeTac();
    if (o === 'p') { this.setCamMode('schiff'); return; }
    if (this.camMode === 'schiff') this.setCamMode('frei');
    else if (this.camMode === 'auto') this.camMode = 'frei';
    this.camFX = clamp(wx, 0, this.WW); this.camFY = clamp(wy, 0, this.WH);
    this.camFollow = o;
  }

  /** Taktische Karte: ganze Karte mit allen Einheiten, Bildausschnitt, Staffelbefehle */
  private drawTac(ctx: CanvasRenderingContext2D): void {
    const L = this.tacLayout, { x0, y0, sc } = L, P = (x: number, y: number): [number, number] => [x0 + x * sc, y0 + y * sc];
    ctx.save();
    ctx.fillStyle = 'rgba(3,9,14,0.9)';
    ctx.fillRect(0, TOP - 4, this.w, this.h - TOP + 4);
    ctx.font = '600 12px "Chakra Petch", Barlow, sans-serif';
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e4f3f0';
    ctx.fillText('TAKTISCHE KARTE', 14, TOP + 18);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffb547';
    ctx.fillText('ZEITLUPE ¼', this.w - 14, TOP + 18);
    ctx.textAlign = 'left';
    ctx.font = '500 11px Barlow, sans-serif';
    ctx.fillStyle = 'rgba(169,195,198,0.85)';
    ctx.fillText(this.wings.length ? 'Gegner antippen: Staffel greift ihn an · sonst: dorthin sehen' : 'Antippen: dorthin sehen bzw. folgen', 14, TOP + 34);
    // Karte, Raster alle 1 000
    ctx.fillStyle = 'rgba(10,26,34,0.85)';
    ctx.fillRect(x0, y0, this.WW * sc, this.WH * sc);
    ctx.strokeStyle = 'rgba(110,220,205,0.08)';
    ctx.lineWidth = 1;
    for (let gx = 1000; gx < this.WW; gx += 1000) { ctx.beginPath(); ctx.moveTo(x0 + gx * sc, y0); ctx.lineTo(x0 + gx * sc, y0 + this.WH * sc); ctx.stroke(); }
    for (let gy = 1000; gy < this.WH; gy += 1000) { ctx.beginPath(); ctx.moveTo(x0, y0 + gy * sc); ctx.lineTo(x0 + this.WW * sc, y0 + gy * sc); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(110,220,205,0.35)';
    ctx.strokeRect(x0 + 0.5, y0 + 0.5, this.WW * sc - 1, this.WH * sc - 1);
    // Bildausschnitt der Kamera
    ctx.strokeStyle = 'rgba(228,243,240,0.45)';
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(x0 + this.camX * sc, y0 + (this.camY + TOP / this.zoom) * sc, (this.w / this.zoom) * sc, ((this.h - TOP) / this.zoom) * sc);
    ctx.setLineDash([]);
    const dot = (x: number, y: number, r: number, col: string, square = false) => {
      const [px, py] = P(x, y);
      ctx.fillStyle = col;
      if (square) ctx.fillRect(px - r, py - r, r * 2, r * 2);
      else { ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); }
    };
    for (const k of this.rocks) dot(k.x, k.y, 1.5, 'rgba(168,154,138,0.5)');
    for (const c of this.crates) if (!c.done) dot(c.x, c.y, 2, c.tow ? '#9ffff0' : '#ffd27a', true);
    if (this.gateT >= 0 || this.mission === 'ueberfall') dot(this.gateX, this.gateCy, 5, 'rgba(159,230,255,0.7)');
    for (const w of this.liveWards) {
      const [px, py] = P(this.wx(w), this.wy(w));
      ctx.strokeStyle = 'rgba(95,240,216,0.3)';
      ctx.beginPath(); ctx.arc(px, py, 300 * sc, 0, Math.PI * 2); ctx.stroke();
      dot(this.wx(w), this.wy(w), w.kind === 'station' ? 5 : 3.5, w.kind === 'berger' ? '#6be38f' : '#5ff0d8', w.kind === 'station');
    }
    for (const e of this.enemies) {
      if (e.parent || e.unseen) continue;
      const big = e.kind === 'boss' || e.kind === 'cargo';
      dot(e.x, e.y, big ? Math.max(4, e.r * sc) : isStructure(e) ? 2.6 : 2, e.kind === 'boss' ? '#ff5c6c' : SPEC[e.kind].color, isStructure(e) && !big);
    }
    // Ziel der Staffel
    const f = this.wingFocus;
    if (f && this.enemies.includes(f)) {
      const [px, py] = P(f.x, f.y), r = Math.max(8, f.r * sc + 5);
      ctx.strokeStyle = '#ffd27a';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.stroke();
    }
    // Staffel als kleine Pfeile
    ctx.fillStyle = '#9fe6ff';
    for (const w of this.wings) {
      if (w.state !== 'fly' && w.state !== 'home') continue;
      const [px, py] = P(w.x, w.y);
      ctx.save(); ctx.translate(px, py); ctx.rotate(w.a);
      ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-3, 2.6); ctx.lineTo(-3, -2.6); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // eigenes Schiff: Träger als Umriss in voller Länge, sonst Pfeil
    if (this.outcome !== 'player') {
      const [px, py] = P(this.px, this.py);
      ctx.save(); ctx.translate(px, py); ctx.rotate(this.aimA);
      ctx.fillStyle = '#ffffff';
      if (this.ship.aspect) {
        // Träger als halbdurchsichtiger Umriss mit Bugspitze (verdeckt nichts darunter)
        const l = Math.max(8, this.ship.size * sc), b = Math.max(3, l * this.ship.aspect);
        ctx.beginPath(); ctx.moveTo(l / 2, 0); ctx.lineTo(l * 0.3, -b / 2); ctx.lineTo(-l / 2, -b / 2); ctx.lineTo(-l / 2, b / 2); ctx.lineTo(l * 0.3, b / 2); ctx.closePath();
        ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2; ctx.stroke();
      }
      else { ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, 4); ctx.lineTo(-4, -4); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    // Tasten
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [k, label, bx, by, bw, bh] of L.btns) {
      const on = k === this.orders.w;
      ctx.fillStyle = on ? 'rgba(255,181,71,0.9)' : 'rgba(10,30,40,0.95)';
      ctx.strokeStyle = k === 'zu' ? 'rgba(110,220,205,0.6)' : 'rgba(127,216,255,0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = on ? '#1a1206' : '#e4f3f0';
      ctx.font = `600 ${bw < 90 ? 11 : 13}px "Chakra Petch", Barlow, sans-serif`;
      ctx.fillText(label, bx + bw / 2, by + bh / 2 + 0.5);
    }
    ctx.restore();
  }

  /** PC-Steuerung einschalten (Hinweis zur Belegung erscheint dann einige Sekunden) */
  private usePc(): void {
    if (!this.pc) { this.pc = true; this.pcT = 0; this.joy = null; this.aim = null; if (this.fireId !== 99) this.fireId = null; }
  }

  /** Liegt an dieser Stelle ein Knopf der Oberfläche (Zoom, Raketen, Spezial, Turmbefehle)? */
  private onButton(x: number, y: number): boolean {
    const near = (b: readonly [number, number, number], pad: number) => Math.hypot(x - b[0], y - b[1]) < b[2] + pad;
    const [rx, ry, rw, rh] = this.radarRect;
    return this.tac || !!this.capPick(x, y) || (x >= rx && x <= rx + rw && y >= ry && y <= ry + rh) || near(this.btnCam, 8) || (this.fireModeShown && near(this.btnFireMode, 8)) || near(this.btnZoomOut, 8) || near(this.btnZoomIn, 8) || this.onPanTrack(x, y) || near(this.btnMissile, 10) || near(this.btnDash, 10) || this.orderBtns.some(([, ox, oy, orr]) => Math.hypot(x - ox, y - oy) < orr + 8);
  }

  /** PC: Maus – zielen mit der Position, Linksklick feuert (gehalten), Rechtsklick Raketen, Mitte Spezialfähigkeit */
  mouse(kind: 'down' | 'move' | 'up', x: number, y: number, button: number): void {
    this.usePc();
    this.mouseX = x;
    this.mouseY = y;
    if (kind === 'move') { if (this.cmd || this.orderDrag?.id === MOUSE_ID || this.camTouch.has(MOUSE_ID)) this.pointerMove(MOUSE_ID, x, y); return; }
    if (kind === 'up') {
      if (button === 0) this.mouseFire = false;
      if (this.cmd || this.orderDrag?.id === MOUSE_ID || this.camTouch.has(MOUSE_ID)) this.pointerUp(MOUSE_ID);
      return;
    }
    // freie Sicht: Maus zieht die Karte
    if (this.choosing || (button === 0 && (this.onButton(x, y) || !!this.cmd || this.camMode !== 'schiff'))) { this.pointerDown(MOUSE_ID, x, y); return; }
    if (button === 0) this.mouseFire = true;
    else if (button === 2) { if (this.prolog?.peace) this.prolog.key('KeyL'); else this.fireMissiles(); }
    else if (button === 1) this.doSpecial();
  }

  /** PC: Tastatur – W/A/S/D bzw. Pfeiltasten Schub, Leertaste Spezialfähigkeit, R Raketen, +/− Zoom */
  key(code: string, down: boolean, repeat: boolean): boolean {
    if (code === '*') { this.keys.clear(); this.mouseFire = false; return false; }
    if (!down) { this.keys.delete(code); return MOVE_KEYS.has(code); }
    if (this.logShow?.hold) { if (!repeat && (code === 'Enter' || code === 'Space' || code === 'NumpadEnter')) this.closeLog(); return true; }
    if (this.prologOn && !repeat && this.prolog?.key(code)) return true;
    if (MOVE_KEYS.has(code)) { this.usePc(); this.keys.add(code); return true; }
    if (repeat) return code === 'Space' || code === 'KeyR';
    if (code === 'Space') { this.usePc(); this.doSpecial(); return true; }
    if (code === 'KeyR') { this.usePc(); this.fireMissiles(); return true; }
    if (code === 'KeyG' && this.wings.length) { this.usePc(); if (this.cmd) this.closeCmd(); else this.openCmd(); return true; }
    if (code === 'KeyV') { this.setCamMode(this.camMode === 'schiff' ? 'frei' : this.camMode === 'frei' ? 'auto' : 'schiff'); return true; }
    // Feuerart der Bordkanonen umschalten (gebündelt / versetzt)
    if (code === 'KeyF' && this.fireModeShown) { this.toggleFireMode(); return true; }
    if (code === 'KeyM' || code === 'Tab') { if (this.tac) this.closeTac(); else this.openTac(); return true; }
    if (code === 'Equal' || code === 'NumpadAdd') { this.setZoom(-1); return true; }
    if (code === 'Minus' || code === 'NumpadSubtract') { this.setZoom(1); return true; }
    return false;
  }

  /** PC: Mausrad zoomt (vom Bildschirm weg = weiter heraus) */
  wheel(dy: number): void {
    if (Math.abs(dy) > 2) this.setZoom(dy > 0 ? 1 : -1);
  }

  // ---------- Befehlsmodus: Manöver der Staffel ins Gefecht zeichnen (Formen in gestures.ts) ----------

  /** offen: seit wann (echte Zeit), Vorrat der Zeitlupe, Striche (Bildschirm und Welt), Wartezeit auf einen zweiten Strich */
  private cmd: { t: number; strokes: { id: number; s: Pt[]; w: Pt[]; up: boolean }[]; wait: number } | null = null;
  private cmdSlow = CMD_SLOW;
  private man: Maneuver | null = null;
  private sturmCd = 0;
  /** linker Stick beim Loslassen (der Daumen geht zum Knopf): das Schiff hält solange seinen Kurs */
  private lastJoy: { kx: number; ky: number; t: number } | null = null;

  private get wingsUp(): Wing[] { return this.wings.filter((w) => w.state !== 'dead'); }
  private openCmd(): void {
    if (this.cmd || this.outcome || this.choosing || this.tac) return;
    if (!this.wingsUp.length) { this.floats.add(this.px, this.py - 50, 'Keine Begleiter mehr', '#ff9aa4', 13); return; }
    this.cmd = { t: 0, strokes: [], wait: 0 };
    const j = this.lastJoy;
    if (!this.joy && j && performance.now() - j.t < 1200) this.joy = { id: 98, ox: 0, oy: 0, kx: j.kx, ky: j.ky };
    sfx.open(); vibrate(20);
  }
  private closeCmd(): void {
    if (!this.cmd) return;
    this.cmd = null;
    if (this.joy?.id === 98 && this.camMode === 'schiff') this.joy = null;
  }
  /** Takt des Befehlsmodus in echter Zeit; liefert den Zeitfaktor für das Gefecht */
  private tickCmd(dt: number): number {
    const c = this.cmd!;
    c.t += dt;
    if (this.outcome || this.choosing || !this.wingsUp.length) { this.closeCmd(); return 1; }
    const drawing = c.strokes.some((q) => !q.up);
    if (c.strokes.length && !drawing && (c.wait -= dt) <= 0) this.runCmd();
    else if (!c.strokes.length && c.t > 9) this.closeCmd();
    if (this.cmdSlow <= 0) return 1;
    this.cmdSlow -= dt;
    return CMD_DT;
  }

  private cmdDown(id: number, x: number, y: number): void {
    const c = this.cmd!, b = this.orderBtns.find(([k]) => k === 'w');
    if (!c.strokes.length && b && Math.hypot(x - b[1], y - b[2]) < b[3] + 8) { this.closeCmd(); sfx.close(); return; }
    if (c.strokes.length >= 2) return;
    c.strokes.push({ id, s: [[x, y]], w: [this.sw(x, y)], up: false });
    sfx.tick();
  }
  private cmdMove(id: number, x: number, y: number): boolean {
    const q = this.cmd?.strokes.find((o) => o.id === id && !o.up);
    if (!q) return false;
    const [lx, ly] = q.s[q.s.length - 1];
    if (Math.hypot(x - lx, y - ly) >= 3) { q.s.push([x, y]); q.w.push(this.sw(x, y)); }
    return true;
  }
  private cmdUp(id: number): boolean {
    const c = this.cmd, q = c?.strokes.find((o) => o.id === id && !o.up);
    if (!c || !q) return false;
    q.up = true;
    // eine einzelne Linie wartet kurz: kommt eine zweite dazu, wird es ein Zangenangriff
    c.wait = c.strokes.length === 1 && recognize(q.s) === 'linie' && this.readCmd()?.kind === 'bahn' && this.wingsUp.length > 1 ? 0.6 : 0;
    return true;
  }

  /** Was die Striche gerade bedeuten (auch schon beim Zeichnen, für die Vorschau) */
  private readCmd(): { kind: ManKind; paths: Pt[][]; set: Enemy[]; ward?: Ward; tgt?: Enemy; note: string } | null {
    const st = this.cmd?.strokes;
    if (!st?.length) return null;
    const foes = this.enemies.filter((e) => !e.unseen && !e.boje && !e.sleep && this.seen(e.x, e.y, e.r));
    // größere Ziele leichter treffen; Teile eines Schiffs gehen vor dem (geschützten) Rumpf
    const near = (x: number, y: number, max: number): Enemy | undefined => {
      let best: Enemy | undefined, bd = max;
      for (const e of foes) { if (e.kind === 'boss' && e.shielded) continue; const d = Math.hypot(e.x - x, e.y - y) - e.r - (e.sys ? 14 : 0); if (d < bd) { bd = d; best = e; } }
      return best;
    };
    const px = 1 / this.zoom, own = (x: number, y: number) => Math.hypot(x - this.px, y - this.py) < Math.max(38 * px, this.ship.size * 0.45);
    const lines: Pt[][] = [];
    for (const q of st) {
      const shape = recognize(q.s), [ex, ey] = q.w[q.w.length - 1];
      if (shape === 'tipp') {
        if (own(ex, ey)) return { kind: 'heim', paths: [], set: [], note: this.ship.bays ? 'zurück in den Hangar' : 'in Formation' };
        const e = near(ex, ey, 40 * px);
        if (e) return { kind: 'ziel', paths: [], set: [e], tgt: e, note: this.foeName(e) };
        continue;
      }
      if (shape === 'kreis') {
        const n = q.w.length, cx = q.w.reduce((a, p) => a + p[0], 0) / n, cy = q.w.reduce((a, p) => a + p[1], 0) / n, R = q.w.reduce((a, p) => a + Math.hypot(p[0] - cx, p[1] - cy), 0) / n;
        const set = foes.filter((e) => !e.parent && inside(q.w, e.x, e.y)), me = inside(q.w, this.px, this.py);
        const wd = this.liveWards.find((w) => inside(q.w, this.wx(w), this.wy(w)));
        // Schutzring: der Kreis liegt um dich (bzw. dein Schutzziel); sonst gilt er den Gegnern darin
        if (me && (!set.length || Math.hypot(cx - this.px, cy - this.py) < R * 0.5)) return { kind: 'ring', paths: [], set: [], note: 'um dein Schiff' };
        if (set.length) return { kind: 'kessel', paths: [q.w], set, note: set.length === 1 ? this.foeName(set[0]) : `${set.length} Ziele` };
        if (wd) return { kind: 'ring', paths: [], set: [], ward: wd, note: 'um dein Schutzziel' };
        return { kind: 'kessel', paths: [q.w], set: [], note: 'kein Ziel im Kreis' };
      }
      if (shape === 'zickzack') {
        const xs = q.w.map((p) => p[0]), ys = q.w.map((p) => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        const e = near(cx, cy, Math.hypot(Math.max(...xs) - cx, Math.max(...ys) - cy) + 90 * px);
        return { kind: 'sturm', paths: [q.w], set: e ? [e] : [], tgt: e, note: this.sturmCd > 0 ? `lädt noch ${Math.ceil(this.sturmCd)} s` : e ? this.foeName(e) : 'kein Ziel getroffen' };
      }
      if (own(ex, ey) && !own(q.w[0][0], q.w[0][1])) return { kind: 'heim', paths: [q.w], set: [], note: this.ship.bays ? 'zurück in den Hangar' : 'in Formation' };
      lines.push(q.w);
    }
    if (!lines.length) return null;
    const set = foes.filter((e) => !(e.kind === 'boss' && e.shielded) && lines.some((l) => distTo(l, e.x, e.y) < 170 + e.r));
    const n = set.filter((e) => !e.parent).length || set.length, kind = lines.length > 1 && this.wingsUp.length > 1 ? 'zange' : 'bahn';
    const tgt = near(...lines[lines.length - 1][lines[lines.length - 1].length - 1], 60 * px);
    return { kind, paths: lines, set, tgt, note: n ? `${n} ${n === 1 ? 'Ziel' : 'Ziele'} an der Bahn` : 'freie Bahn' };
  }
  private foeName(e: Enemy): string {
    return e.sys ? e.parent?.cap?.def.names[e.sys] ?? 'System' : e.cap ? e.cap.def.short : e.nest ? 'Nest' : e.plat ? 'Turmplattform' : e.kind === 'boss' && e.model ? 'Korvette' : SPEC[e.kind].name;
  }

  /** gezeichneten Befehl ausführen */
  private runCmd(): void {
    const r = this.readCmd();
    this.closeCmd();
    if (!r) return;
    const say = (text: string, col = '#9ffcff') => this.capSay(this.px, this.py - this.ship.size * 0.5 - 26, text, col, 15);
    if ((r.kind === 'kessel' || r.kind === 'sturm') && !r.set.length) { say(`${MAN_NAME[r.kind]}: ${r.note}`, '#ffb547'); sfx.deny(); return; }
    if (r.kind === 'sturm' && this.sturmCd > 0) { say(`Sturmangriff ${r.note}`, '#ffb547'); sfx.deny(); return; }
    vibrate(25);
    say(r.kind === 'ziel' ? `Schwerpunkt: ${r.note}` : MAN_NAME[r.kind]);
    if (r.kind === 'heim') { this.man = null; this.wingFocus = null; this.setWingOrder('landen'); this.wingRadio('heim'); return; }
    // Staffel im Hangar oder gesammelt: ein Manöver holt sie heraus
    if (this.orders.w === 'landen') { this.orders = { ...this.orders, w: 'angriff' }; for (const w of this.wings) if (w.state === 'home') w.state = 'fly'; }
    if (r.kind === 'ziel') {
      this.man = null;
      const e = r.tgt!;
      if (e.sys) this.markSystem(e, false); else { this.wingFocus = e; for (const w of this.wings) if (w.state === 'fly') { w.tgt = e; w.tgtT = 0; w.phase = 'run'; w.phT = 0; } }
      if (this.orders.w === 'schutz') this.orders = { ...this.orders, w: 'angriff' };
      this.wingRadio('ziel');
      return;
    }
    this.startMan(r.kind, r.paths, r.set, r.tgt, r.ward);
    this.wingRadio(r.kind);
  }

  private startMan(kind: Maneuver['kind'], paths: Pt[][], set: Enemy[], tgt?: Enemy, ward?: Ward): void {
    const m: Maneuver = { kind, paths: paths.map((p) => smoothLine(resample(p, 20), 3)), set, tgt, ward, t: 0, go: kind !== 'kessel', at: new Map(), R: 0 };
    this.wingFocus = null;
    const ws = this.wingsUp;
    if (kind === 'bahn' || kind === 'zange') {
      const g = m.paths.length;
      // Zange: wer dem Anfang einer Bahn näher ist, fliegt sie; beide Hälften gleich groß
      const order = g > 1 ? [...ws].sort((a, b) => Math.hypot(a.x - m.paths[0][0][0], a.y - m.paths[0][0][1]) - Math.hypot(a.x - m.paths[1][0][0], a.y - m.paths[1][0][1]) - (Math.hypot(b.x - m.paths[0][0][0], b.y - m.paths[0][0][1]) - Math.hypot(b.x - m.paths[1][0][0], b.y - m.paths[1][0][1]))) : ws;
      const half = Math.ceil(order.length / g);
      order.forEach((w, i) => m.at.set(w.id, { p: Math.floor(i / half), k: i % half, s: 0, a: 0, done: false }));
    } else if (kind === 'kessel') {
      const [cx, cy, R] = this.manCenter(m);
      m.R = R;
      // Plätze rings um den Kessel, vom jeweils nächsten Begleiter besetzt (keiner fliegt quer hindurch)
      const by = [...ws].sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx)), a0 = by.length ? Math.atan2(by[0].y - cy, by[0].x - cx) : 0;
      by.forEach((w, i) => m.at.set(w.id, { p: 0, k: i, s: 0, a: a0 + (i / by.length) * Math.PI * 2, done: false }));
    } else if (kind === 'ring') ws.forEach((w, i) => m.at.set(w.id, { p: 0, k: i, s: 0, a: (i / ws.length) * Math.PI * 2, done: false }));
    else {
      this.sturmCd = STURM_CD;
      for (const w of ws) { m.at.set(w.id, { p: 0, k: 0, s: 0, a: 0, done: false }); w.mCd = Math.min(w.mCd, 0.3); w.tgt = tgt ?? null; w.tgtT = 0; w.phase = 'run'; w.phT = 0; }
      sfx.launch();
    }
    this.man = m;
  }

  /** Mitte und Halbmesser des Kessels: folgt den eingekreisten Gegnern */
  private manCenter(m: Maneuver): [number, number, number] {
    const n = Math.max(1, m.set.length), cx = m.set.reduce((a, e) => a + e.x, 0) / n, cy = m.set.reduce((a, e) => a + e.y, 0) / n;
    return [cx, cy, clamp(Math.max(0, ...m.set.map((e) => Math.hypot(e.x - cx, e.y - cy) + (e.cap ? this.capSize(e) * 0.4 : e.r))) + 190, 260, 760)];
  }

  /** Manöver je Takt fortschreiben: Ablauf, Zugriff, Ende */
  private updateMan(dt: number): void {
    this.sturmCd = Math.max(0, this.sturmCd - dt);
    if (!this.cmd) this.cmdSlow = Math.min(CMD_SLOW, this.cmdSlow + dt * 0.4);
    const m = this.man;
    if (!m) return;
    m.t += dt;
    const fly = this.wings.filter((w) => w.state === 'fly'), say = (text: string) => this.capSay(this.px, this.py - this.ship.size * 0.5 - 26, text, '#9ffcff', 14);
    if (m.kind === 'ring') { if (m.ward?.dead) this.man = null; return; }
    if (m.kind === 'bahn' || m.kind === 'zange') {
      if (m.t > 30 || (fly.length && fly.every((w) => m.at.get(w.id)?.done))) {
        this.man = null;
        // Bahn endete auf einem Gegner: dort weiterkämpfen
        if (m.tgt && this.enemies.includes(m.tgt)) this.wingFocus = m.tgt;
      }
      return;
    }
    const n0 = m.set.length;
    m.set = m.set.filter((e) => this.enemies.includes(e));
    if (m.kind === 'sturm') {
      if (!m.set.length && m.t < STURM_T) { const e = m.last && this.wingNear(m.last[0], m.last[1], 700); if (e) m.set = [e]; }
      if (m.set[0]) m.last = [m.set[0].x, m.set[0].y];
      if (m.t > STURM_T || !m.set.length) this.man = null;
      return;
    }
    if (!m.set.length) { this.man = null; if (n0) say('Kessel aufgerieben'); return; }
    if (!m.go) {
      const [cx, cy, R] = this.manCenter(m);
      m.R += (R - m.R) * Math.min(1, dt * 2);
      const ready = fly.length > 0 && fly.every((w) => { const q = m.at.get(w.id); return !q || Math.hypot(cx + Math.cos(q.a) * m.R - w.x, cy + Math.sin(q.a) * m.R - w.y) < 110; });
      if (ready || m.t > 3.5) { m.go = true; m.t = 0; say('Zugriff!'); sfx.accept(); for (const w of fly) { w.tgt = null; w.phase = 'run'; w.phT = 0; } }
    } else if (m.t > 28) this.man = null;
  }
  private wingNear(x: number, y: number, max: number): Enemy | null {
    let best: Enemy | null = null, bd = max;
    for (const e of this.enemies) { if ((e.kind === 'boss' && e.shielded) || e.boje || e.unseen) continue; const d = Math.hypot(e.x - x, e.y - y); if (d < bd) { bd = d; best = e; } }
    return best;
  }

  /**
   * Flugziel eines Begleiters im Manöver (null: normal kämpfen, dann gilt manTarget). full: volle Fahrt; ff: Eigenbewegung
   * des Platzes (Ring); face: Bug dorthin statt in Flugrichtung; aim: worauf er schießt, auch schräg zur Flugrichtung
   */
  private manGoal(w: Wing): { gx: number; gy: number; full?: boolean; ff?: [number, number]; face?: number; aim: Enemy | EMissile | null } | null {
    const m = this.man, q = m?.at.get(w.id);
    if (!m || !q || m.kind === 'sturm' || (m.kind === 'kessel' && m.go)) return null;
    if (m.kind === 'bahn' || m.kind === 'zange') {
      if (q.done) return null;
      const p = m.paths[q.p] ?? m.paths[0], N = p.length;
      // Fortschritt auf der Bahn (Punkte im Abstand 20): weiter, sobald der Begleiter heran ist; Flügelleute etwas dahinter
      const lat = (q.k ? (q.k % 2 ? 1 : -1) * Math.ceil(q.k / 2) : 0) * (w.def.size * 0.75 + 24);
      const at = (i: number): [number, number, number] => {
        const j = clamp(Math.round(i), 0, N - 1), a = p[Math.max(0, j - 2)], b = p[Math.min(N - 1, j + 2)], h = Math.atan2(b[1] - a[1], b[0] - a[0]);
        return [p[j][0] - Math.sin(h) * lat, p[j][1] + Math.cos(h) * lat, h];
      };
      while (q.s < N - 1) { const [x, y] = at(q.s); if (Math.hypot(x - w.x, y - w.y) > 95 + w.def.size * 0.4) break; q.s++; }
      if (q.s >= N - 1) { q.done = true; return null; }
      const [gx, gy] = at(q.s + 2 - Math.min(2, Math.ceil(q.k / 2)));
      // unterwegs auf alles feuern, was neben der Bahn liegt
      let aim: Enemy | null = null, bs = Infinity;
      for (const e of this.enemies) {
        if ((e.kind === 'boss' && e.shielded) || e.boje || e.unseen) continue;
        const d = Math.hypot(e.x - w.x, e.y - w.y);
        if (d > w.w.range + e.r) continue;
        const off = Math.abs(wrapA(Math.atan2(e.y - w.y, e.x - w.x) - w.a));
        if (off > 1) continue;
        const sc = d * (0.6 + off) - (e === m.tgt ? 200 : 0) - (e.sys ? 60 : 0);
        if (sc < bs) { bs = sc; aim = e; }
      }
      return { gx, gy, full: true, aim };
    }
    if (m.kind === 'kessel') {
      const [cx, cy] = this.manCenter(m), e = this.wingNear(w.x, w.y, w.w.range);
      return { gx: cx + Math.cos(q.a) * m.R, gy: cy + Math.sin(q.a) * m.R, full: Math.hypot(cx + Math.cos(q.a) * m.R - w.x, cy + Math.sin(q.a) * m.R - w.y) > 160, aim: e };
    }
    // Schutzring: kreist um dich (oder das Schutzziel), schießt Raketen ab und auf alles, was näher kommt
    const wd = m.ward, cx = wd ? this.wx(wd) : this.px, cy = wd ? this.wy(wd) : this.py, own = wd ? (wd.kind === 'station' ? STATION_R : 46 * this.fk) : this.ship.size * 0.5, R = own + 95 + w.def.size * 0.5;
    const om = Math.min(1.5, 230 / R), a = q.a + m.t * om, vx = wd ? 0 : this.pvx, vy = wd ? (this.moving ? this.fVy : 0) : this.pvy;
    let aim: Enemy | EMissile | null = null, bd = Math.min(w.w.range, 620);
    for (const s of this.eMissiles) { const d = Math.hypot(s.x - w.x, s.y - w.y); if (d < bd && Math.hypot(s.x - cx, s.y - cy) < R + 420) { bd = d; aim = s; } }
    aim ??= this.wingNear(w.x, w.y, Math.min(w.w.range, 620));
    return { gx: cx + Math.cos(a) * R, gy: cy + Math.sin(a) * R, ff: [vx - Math.sin(a) * R * om, vy + Math.cos(a) * R * om], face: aim ? Math.atan2(aim.y - w.y, aim.x - w.x) : a, aim };
  }

  /** Angriffsziel im Manöver, wenn der Begleiter frei kämpft: verteilt auf den Kessel bzw. alle auf das Ziel des Sturms */
  private manTarget(w: Wing): Enemy | null {
    const m = this.man;
    if (!m || !m.at.has(w.id) || (m.kind !== 'sturm' && !(m.kind === 'kessel' && m.go))) return null;
    if (m.kind === 'sturm') return m.set[0] ?? null;
    const ok = (e: Enemy) => !(e.kind === 'boss' && e.shielded);
    // Großkampfschiff im Kessel: seine Systeme und Geschütze gehören dazu
    const pool = [...m.set.filter(ok), ...this.enemies.filter((e) => e.parent && m.set.includes(e.parent))];
    if (w.tgt && pool.includes(w.tgt)) return w.tgt;
    let best: Enemy | null = null, bs = Infinity;
    for (const e of pool) {
      let busy = 0;
      for (const o of this.wings) if (o !== w && o.state === 'fly' && o.tgt === e) busy++;
      const sc = Math.hypot(e.x - w.x, e.y - w.y) + busy * 380 - (e.sys === 'schild' || e.sys === 'kern' ? 250 : 0);
      if (sc < bs) { bs = sc; best = e; }
    }
    return best;
  }
  /** Tempo, Feuerrate und Schaden eines Begleiters im laufenden Manöver */
  private manK(w: Wing): { sp: number; rate: number; dmg: number } {
    const m = this.man, q = m?.at.get(w.id);
    return m && q && !q.done ? MAN_K[m.kind] : { sp: 1, rate: 1, dmg: 1 };
  }

  /** Funkspruch eines Begleiters zum Befehl */
  private wingRadio(k: ManKind): void {
    const w = this.wings.find((q) => q.state === 'fly') ?? this.wingsUp[0];
    if (!w) return;
    const L: Record<ManKind, string[]> = {
      bahn: ['Bahn liegt an, wir gehen rein', 'Verstanden, fliegen die Linie ab', 'Schub auf voll, folgt mir'],
      zange: ['Zwei links, zwei rechts – wir teilen uns', 'Trennen auf mein Zeichen. Jetzt', 'Nehmen sie in die Zange'],
      kessel: ['Gehen auf Position, keiner kommt da raus', 'Ring schließen, Feuer erst auf Zeichen', 'Kreisen sie ein'],
      ring: ['Bleiben dicht bei dir', 'Ring steht, Raketen gehören uns', 'Wir decken dich'],
      sturm: ['Nachbrenner an, alles raus!', 'Wir gehen voll drauf!', 'Alle Rohre auf dieses Ziel!'],
      heim: this.ship.bays ? ['Kommen rein, macht das Deck frei', 'Brechen ab, Kurs Träger'] : ['Lösen uns, kommen zu dir', 'Formation, wir sammeln'],
      ziel: ['Ziel erfasst', 'Haben es, greifen an', 'Der gehört uns'],
    };
    const list = L[k];
    sfx.accept();
    this.floats.add(w.x, w.y - 26 / this.zoom, `${w.def.name}: ${list[Math.floor(this.rv() * list.length)]}`, '#9fe6ff', Math.min(48, 12 / this.zoom));
  }

  /** Leuchtlinien: gezeichneter Strich, Bahn, Kessel, Ring und die Schweife der Begleiter (Effekt-Ebene bzw. 2D) */
  private cmdLines(seg: (x1: number, y1: number, x2: number, y2: number, core: number, halo: number, seed: number, color: string, a: number) => void): void {
    const z = 1 / this.zoom, t = this.cmd ? performance.now() / 1000 : this.time, m = this.man;
    // Linienzug mit laufenden Lichtpulsen in Zeichenrichtung
    const line = (p: Pt[], col: string, a: number, w: number, from = 0) => { for (let i = Math.max(1, from); i < p.length; i++) seg(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], 0.9 * w * z, 5 * w * z, i * 0.2, col, a * (0.55 + 0.45 * Math.max(0, Math.sin(i * 0.45 - t * 9)) ** 3)); };
    const circle = (cx: number, cy: number, R: number, col: string, a: number, spin: number, dash: boolean) => { const n = 48; for (let i = 0; i < n; i++) { if (dash && i % 4 === 3) continue; const a0 = (i / n) * Math.PI * 2 + spin, a1 = ((i + 1) / n) * Math.PI * 2 + spin; seg(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R, cx + Math.cos(a1) * R, cy + Math.sin(a1) * R, 0.7 * z, 4 * z, i * 0.3, col, a); } };
    if (this.cmd) {
      const r = this.readCmd(), col = !r ? '#7fd8ff' : r.kind === 'sturm' ? '#ff8a4a' : r.kind === 'kessel' ? '#ffd27a' : '#7fe8ff';
      for (const q of this.cmd.strokes) line(q.w, col, 1, 1.5);
      if (r?.kind === 'ring') { const c = r.ward; circle(c ? this.wx(c) : this.px, c ? this.wy(c) : this.py, (c ? (c.kind === 'station' ? STATION_R : 46 * this.fk) : this.ship.size * 0.5) + 110, '#7fe8ff', 0.7, t, true); }
    }
    if (m) {
      const fade = Math.min(1, m.t * 4 + 0.3);
      if (m.kind === 'bahn' || m.kind === 'zange') m.paths.forEach((p, i) => { let s = Infinity; for (const w of this.wings) { const q = m.at.get(w.id); if (q && q.p === i && w.state === 'fly' && !q.done) s = Math.min(s, q.s); } if (s < Infinity) line(p, '#5cd8ff', 0.6 * fade, 1.1, Math.max(0, Math.floor(s) - 3)); });
      else if (m.kind === 'kessel' && !m.go) { const [cx, cy] = this.manCenter(m); circle(cx, cy, m.R, '#ffd27a', 0.65 * fade, t * 0.5, true); }
      else if (m.kind === 'ring') { const c = m.ward, w = this.wings.find((q) => q.state === 'fly'); circle(c ? this.wx(c) : this.px, c ? this.wy(c) : this.py, (c ? (c.kind === 'station' ? STATION_R : 46 * this.fk) : this.ship.size * 0.5) + 95 + (w?.def.size ?? 40) * 0.5, '#7fe8ff', 0.22 * fade, t * 0.6, true); }
    }
    // Schweife der Begleiter im Manöver
    const hot = m?.kind === 'sturm';
    for (const w of this.wings) { const q = w.tr; if (q && w.state === 'fly') for (let i = 1; i < q.length; i++) { const k = i / q.length; seg(q[i - 1][0], q[i - 1][1], q[i][0], q[i][1], w.def.size * 0.028 * k, w.def.size * 0.11 * k + z, w.id + i * 0.1, hot ? '#ff9a5a' : '#6fdcff', 0.75 * k * k); } }
  }

  /** Klammern um die Gegner, denen der gezeichnete (oder laufende) Befehl gilt */
  private drawCmdMarks(ctx: CanvasRenderingContext2D, t: number): void {
    if (!this.glShots && (this.cmd || this.man)) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      this.cmdLines((x1, y1, x2, y2, core, halo, _s, col, a) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = rgba(col, Math.min(1, a) * 0.25); ctx.lineWidth = halo * 1.6; ctx.stroke(); ctx.strokeStyle = rgba(col, Math.min(1, a)); ctx.lineWidth = core * 1.8; ctx.stroke(); });
      ctx.restore();
    }
    const set = this.cmd ? this.readCmd()?.set : this.man?.kind === 'kessel' || this.man?.kind === 'sturm' ? this.man.set : null;
    if (!set?.length) return;
    const z = 1 / this.zoom, pu = 0.65 + 0.35 * Math.sin((this.cmd ? performance.now() / 1000 : t) * 9);
    ctx.save();
    ctx.strokeStyle = rgba(this.man?.kind === 'sturm' ? '#ff9a5a' : '#ffd27a', pu); ctx.lineWidth = 2 * z; ctx.lineCap = 'round';
    for (const e of set) {
      const r = (e.cap ? this.capSize(e) * 0.42 : e.r) + 9 * z, k = r * 0.4;
      ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(-this.camRot);
      ctx.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { ctx.moveTo(sx * r, sy * (r - k)); ctx.lineTo(sx * r, sy * r); ctx.lineTo(sx * (r - k), sy * r); }
      ctx.stroke(); ctx.restore();
    }
    ctx.restore();
  }

  /** Befehlsmodus: Rahmen, erkanntes Manöver, Rest der Zeitlupe, Merkzettel der Gesten */
  private drawCmdHud(ctx: CanvasRenderingContext2D): void {
    const c = this.cmd;
    if (!c) return;
    const r = this.readCmd(), t = performance.now() / 1000, a = Math.min(1, c.t * 6), W = this.w, H = this.h;
    ctx.save();
    ctx.globalAlpha = a;
    // schmaler, leuchtender Rahmen: jetzt gehört der ganze Bildschirm dem Zeichnen
    ctx.strokeStyle = rgba('#7fe8ff', 0.45 + 0.15 * Math.sin(t * 5)); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(5, TOP + 2, W - 10, H - TOP - 7, 14); ctx.stroke();
    // Zeitlupe als Bogen um den Staffelknopf
    const b = this.orderBtns.find(([k]) => k === 'w');
    if (b) {
      ctx.strokeStyle = 'rgba(5,14,22,0.7)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(b[1], b[2], b[3] + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#7fe8ff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(b[1], b[2], b[3] + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(this.cmdSlow / CMD_SLOW, 0, 1)); ctx.stroke();
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (c.strokes.length) {
      // erkannter Befehl oben in der Mitte
      const title = r ? MAN_NAME[r.kind].toUpperCase() : '…', note = r ? (r.kind === 'bahn' && c.strokes[0].up ? 'zweite Linie = Zange' : r.note) : '', bad = r && ((r.kind === 'sturm' && (this.sturmCd > 0 || !r.set.length)) || (r.kind === 'kessel' && !r.set.length));
      const y = this.quer ? 40 : TOP + 210, w = 236;
      ctx.fillStyle = 'rgba(5,14,22,0.72)'; ctx.strokeStyle = bad ? '#ffb547' : 'rgba(127,232,255,0.6)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect((W - w) / 2, y - 24, w, 50, 10); ctx.fill(); ctx.stroke();
      if (r) { ctx.strokeStyle = bad ? '#ffb547' : '#9ffcff'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; manIcon(ctx, r.kind, (W - w) / 2 + 26, y + 1, 11); }
      ctx.font = '700 17px "Chakra Petch", Barlow, sans-serif'; ctx.fillStyle = bad ? '#ffb547' : '#e4f3f0'; ctx.fillText(title, W / 2 + 16, y - 6);
      ctx.font = '500 12px Barlow, sans-serif'; ctx.fillStyle = 'rgba(169,215,218,0.95)'; ctx.fillText(note, W / 2 + 16, y + 13);
    } else {
      // Merkzettel
      const cols = this.quer ? 6 : 3, rows = 6 / cols, cw = Math.min(112, (W - 24) / cols), ch = 58, x0 = (W - cw * cols) / 2, y0 = H - rows * ch - (this.quer ? 34 : 44);
      ctx.fillStyle = 'rgba(5,14,22,0.74)'; ctx.strokeStyle = 'rgba(127,232,255,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(x0 - 6, y0 - 26, cw * cols + 12, rows * ch + 30, 12); ctx.fill(); ctx.stroke();
      ctx.font = '600 12px "Chakra Petch", Barlow, sans-serif'; ctx.fillStyle = '#9ffcff'; ctx.fillText('MANÖVER INS GEFECHT ZEICHNEN · GEGNER ANTIPPEN = ZIEL', W / 2, y0 - 12, cw * cols - 4);
      MAN_HELP.forEach(([k, text], i) => {
        const x = x0 + cw * ((i % cols) + 0.5), y = y0 + ch * Math.floor(i / cols), cd = k === 'sturm' && this.sturmCd > 0;
        ctx.strokeStyle = cd ? 'rgba(169,195,198,0.45)' : '#7fe8ff'; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        manIcon(ctx, k, x, y + 15, 10);
        ctx.font = '600 11px "Chakra Petch", Barlow, sans-serif'; ctx.fillStyle = cd ? 'rgba(169,195,198,0.6)' : '#e4f3f0'; ctx.fillText(MAN_NAME[k], x, y + 35, cw - 6);
        ctx.font = '500 10px Barlow, sans-serif'; ctx.fillStyle = 'rgba(169,195,198,0.85)'; ctx.fillText(cd ? `lädt ${Math.ceil(this.sturmCd)} s` : text, x, y + 48, cw - 6);
      });
    }
    ctx.restore();
  }

  // ---------- Staffel ----------

  /** Begleitschiffe anlegen: Träger – alle im Hangar, sie starten nacheinander; sonst in Formation neben dir */
  private initWings(lo: Loadout): void {
    this.wings = [];
    // auf den Platz des Schiffs kürzen (Träger: Hangar, sonst vier Flügelleute)
    const wing = validWing(lo.wing, lo.ship);
    if (!wingCount(wing)) return;
    const bays = this.ship.bays;
    let k = 0;
    for (const [id, n] of Object.entries(wing) as [ShipId, number][]) for (let i = 0; i < n; i++) {
      const def = SHIPS[id], gear = wingGearOf(lo, id), wd = WEAPONS[gear.weapon], td = TURRETS[gear.turret];
      const w = gameGun(weaponGun(wd, def.gunSize), wd), tw = def.turrets.length ? gameGun(td.gun, td) : null;
      // Staffelpanzerung (Werkstatt) macht Begleiter zäher
      const tough = 1 + this.m('whull'), max = 100 * def.hull * tough, shMax = 70 * def.shield * tough;
      const wing: Wing = { id: k, ship: id, def, w, x: this.px, y: this.py, vx: 0, vy: 0, a: this.aimA, hp: max, max, sh: shMax, shMax, cd: 0, mag: w.mag, flash: 0, state: bays ? 'dock' : 'fly', t: 0, bay: bays ? k % bays.length : 0, tgt: null, tgtT: 0, slot: k, phase: 'run', phT: 0, ex: 0, ey: 0, side: k % 2 ? -1 : 1, hitT: 0,
        wType: gear.weapon, tType: gear.turret, tw, tur: def.turrets.map(() => ({ cd: Math.random(), a: 0, mag: tw?.mag ?? 0 })),
        mDef: def.x4.launchers ? MISSILES[gear.missile] : null, mCd: 2 + k * 0.7, ammo: def.x4.missiles,
        pers: { off: (persRnd(k, 1) - 0.5) * 0.9, far: 0.75 + persRnd(k, 2) * 0.7, pass: 0.4 + persRnd(k, 3) * 0.5, sp: 0.92 + persRnd(k, 4) * 0.16, turn: 0.85 + persRnd(k, 5) * 0.3, sep: 1 + persRnd(k, 6) * 1.2 } };
      if (!bays) { const [fx, fy] = this.slotPos(k); wing.x = fx; wing.y = fy; }
      this.wings.push(wing);
      k++;
    }
    this.launchCd = 1.5;
  }

  /** Lokale Schiffslage (Bug oben, Spielpunkte) → Welt */
  private toWorld(lx: number, ly: number): [number, number] {
    const c = Math.cos(this.aimA + Math.PI / 2), sn = Math.sin(this.aimA + Math.PI / 2);
    return [this.px + lx * c - ly * sn, this.py + lx * sn + ly * c];
  }

  /** Platz in der Formation (ohne Ziel): Flügelleute schräg hinter dir, beim Träger in einem Ring um das Schiff */
  private slotPos(k: number): [number, number] {
    if (this.ship.bays) {
      const a = (k / Math.max(1, this.wings.length)) * Math.PI * 2 + this.waveT * 0.05;
      const R = this.ship.size * 0.62;
      return this.toWorld(Math.cos(a) * R * 0.45, Math.sin(a) * R);
    }
    const side = k % 2 ? 1 : -1, row = Math.floor(k / 2) + 1, d = this.ship.size * 0.55 + 14;
    return this.toWorld(side * d * row * 0.9, d * row * 0.8);
  }

  /** Landeweg einer Bucht (lokal): außen → Deck → unter dem Rumpf; t 0 … 1 */
  /**
   * Startweg (Anteil 1 = unter der Platte, k = Deckmitte, 0 = draußen) nach der Zeit: bis 0,45 rollt der Jäger zur
   * Deckmitte, bis CAT_T0 hält er dort, danach beschleunigt das Katapult ihn hinaus
   */
  private launchF(t: number, k: number): number {
    if (t < 0.45) return 1 - (t / 0.45) * (1 - k);
    if (t < CAT_T0) return k;
    const s = (t - CAT_T0) / (1 - CAT_T0);
    return k * (1 - Math.pow(s, 2.2));
  }

  /** Katapult löst aus: Lichtblitz am Deck, Funkspruch des Decks (höchstens alle sechs Sekunden einer) */
  private catapult(w: Wing): void {
    this.fx.burst(w.x, w.y, '#bff8ff', 8, 160, 1.6, 'spark', 0.3);
    this.fx.add({ x: w.x, y: w.y, color: '#9ff4ff', size: 6, kind: 'ring', max: 0.3 });
    if (this.time - this.radioT < 6) return;
    this.radioT = this.time;
    const side = w.bay % 2 === 0 ? 'Backbord' : 'Steuerbord', no = Math.floor(w.bay / 2) + 1;
    const lines = [`Deck ${side} ${no}: ${w.def.name} – Katapult frei`, `${side} ${no}, ${w.def.name} ist draußen`, `Startfreigabe ${side} ${no} – ${w.def.name} ab`];
    // auf dem Bildschirm etwa 13 Punkte groß, auch weit herausgezoomt
    // zwischen Bucht und Schiffsmitte, damit er nicht über den Bildrand ragt
    this.floats.add((w.x + this.px) / 2, w.y - 30 / this.zoom, lines[Math.floor(this.rv() * lines.length)], '#9fe6ff', Math.min(48, 13 / this.zoom));
  }

  private bayPoint(b: number, t: number): [number, number] {
    const bay = this.ship.bays![b], k = BAY_T1 / (BAY_T1 + BAY_T2);
    const lerp = (p: [number, number], q: [number, number], f: number): [number, number] => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    return t < k ? lerp(bay.out, bay.deck, t / k) : lerp(bay.deck, bay.in, (t - k) / (1 - k));
  }

  /** Leuchtschweif fortschreiben: wächst im Manöver, vergeht danach */
  private wingTrail(w: Wing, dt: number, on: boolean): void {
    if (!w.tr && !on) return;
    const q = (w.tr ??= []);
    w.trT = (w.trT ?? 0) - dt;
    if (w.trT > 0) return;
    w.trT = 0.035;
    if (on && w.state === 'fly') q.push([w.x - Math.cos(w.a) * w.def.size * 0.35, w.y - Math.sin(w.a) * w.def.size * 0.35]);
    if (q.length > 20 || (!on && q.length)) q.shift();
    if (!q.length) w.tr = undefined;
  }

  /** Ein Begleitschiff einen Takt weiterführen */
  private updateWings(dt: number): void {
    if (!this.wings.length) return;
    // Flügelleute: im ersten Takt an ihren Platz in der Formation (die Startlage steht erst nach resize fest)
    if (!this.wingsPlaced) {
      this.wingsPlaced = true;
      if (!this.ship.bays) for (const w of this.wings) { [w.x, w.y] = this.slotPos(w.slot); w.a = this.aimA; }
    }
    this.launchCd -= dt;
    this.updateMan(dt);
    const order = this.orders.w, carrier = !!this.ship.bays, total = BAY_T1 + BAY_T2;
    for (const w of this.wings) {
      if (w.state === 'dead') continue;
      w.flash = Math.max(0, w.flash - dt);
      w.cd -= dt;
      const mk = this.manK(w), speed = 250 * w.def.speed * w.pers.sp * mk.sp, turn = 4.3 * w.def.turn * w.pers.turn * (mk.sp > 1 ? 1.35 : 1);
      this.wingTrail(w, dt, mk.sp > 1);
      if (w.state === 'dock') {
        // im Hangar: reparieren, Schild laden; starten, sobald heil und kein Landebefehl gilt
        w.hp = Math.min(w.max, w.hp + (w.max / WING_REPAIR) * this.hangarMul * dt);
        w.sh = w.shMax;
        w.mag = w.w.mag;
        // Raketen nachladen dauert WING_REARM Sekunden, dann ist das Lager voll
        w.dockT = (w.dockT ?? 0) + dt;
        if (w.dockT >= WING_REARM / this.hangarMul) { w.ammo = this.wingAmmo(w); w.rearm = false; }
        if (order !== 'landen' && w.hp >= w.max * 0.95 && !w.rearm && this.launchCd <= 0 && this.wave >= 0) { w.state = 'out'; w.t = 0; this.launchCd = 0.45 * (1 - this.m('launch')) / (1 + 0.5 * this.c('hangar')); }
        continue;
      }
      if (w.state === 'out' || w.state === 'in') {
        // auf dem Landeweg: Lage aus der Bucht, Blick in Bewegungsrichtung
        // Start mit Katapult: unter der Panzerplatte hervorrollen, kurz auf dem Deck halten (Freigabe), dann reißt das
        // Katapult den Jäger in knapp einer halben Sekunde über das Deck hinaus – immer schneller
        const cat = w.state === 'out' && w.t >= CAT_T0;
        w.t += (dt / total) * (cat ? 1.7 : 1);
        const k = BAY_T1 / (BAY_T1 + BAY_T2);
        const f = w.state === 'out' ? this.launchF(Math.min(1, w.t), k) : Math.min(1, w.t);
        if (w.state === 'out' && !cat && w.t >= CAT_T0) this.catapult(w);
        const [lx, ly] = this.bayPoint(w.bay, f), [nx, ny] = this.toWorld(lx, ly);
        if (cat && Math.random() < 0.9) this.fx.add({ x: w.x, y: w.y, vx: -w.vx * 0.05, vy: -w.vy * 0.05, color: '#9ff4ff', size: 2.2, kind: 'spark', max: 0.35 });
        // Blick in Bewegungsrichtung (auf dem Deck gleitet es quer zum Träger)
        if (Math.hypot(nx - w.x, ny - w.y) > 0.05) w.a = Math.atan2(ny - w.y, nx - w.x);
        w.vx = (nx - w.x) / Math.max(dt, 1e-3); w.vy = (ny - w.y) / Math.max(dt, 1e-3);
        w.x = nx; w.y = ny;
        if (w.t >= 1) {
          if (w.state === 'in') { w.state = 'dock'; w.vx = w.vy = 0; w.dockT = 0; }
          else { w.state = 'fly'; w.vx = Math.cos(w.a) * speed * 1.15; w.vy = Math.sin(w.a) * speed * 1.15; }
        }
        continue;
      }
      // fliegend: beschädigt oder auf Befehl heim (Träger) – sonst kämpfen bzw. Formation halten
      // Raketen verschossen (Raketenschiff): zum Nachladen heim
      if (carrier && w.mDef && w.ammo < w.mDef.slots) w.rearm = true;
      if (carrier && (order === 'landen' || w.hp < w.max * 0.3 || w.rearm)) w.state = 'home';
      let gx = w.x, gy = w.y, tgt: Enemy | null = null, stand: number | null = null;
      const mg = w.state === 'home' ? null : this.manGoal(w);
      if (mg) {
        // Manöver: Platz auf der Bahn, im Kessel oder im Ring
        gx = mg.gx; gy = mg.gy; w.tgt = null;
        if (mg.aim && 'kind' in mg.aim) tgt = mg.aim;
      } else if (w.state === 'home') {
        [gx, gy] = this.toWorld(...this.bay(w.bay, 'out'));
        if (Math.hypot(gx - w.x, gy - w.y) < 18) { w.state = 'in'; w.t = 0; continue; }
      } else {
        // Ziel: nach Befehl (Schutz nur Gegner nahe deinem Schiff), Ziel eine Weile halten; ein auf der taktischen Karte
        // gewähltes Ziel geht vor. Flügelmann (ungerade Nummer) greift das Ziel seines Rottenführers an
        const mt = this.manTarget(w), focus = mt ?? (this.wingFocus && this.enemies.includes(this.wingFocus) ? this.wingFocus : null);
        if (!focus) this.wingFocus = null;
        if (w.tgt && (!this.enemies.includes(w.tgt) || (w.tgtT += dt) > (w.tgt === focus ? 1e9 : 6))) { w.tgt = null; w.tgtT = 0; }
        const lead = w.id % 2 ? this.wings[w.id - 1] : undefined;
        const lt0 = w.tgt;
        if (focus && (mt || (order !== 'landen' && order !== 'schutz'))) w.tgt = focus;
        else if (lead && lead.state === 'fly' && lead.tgt && order !== 'landen') { w.tgt = lead.tgt; w.side = lead.side; }
        else if (!w.tgt && order !== 'landen') {
          // Angriff/Strukturen: aggressiv im Gefecht um dich und deine Schutzziele (nicht hinter Gruppen her, die gerade
          // weit draußen auftauchen); Schutz: nur, was dem eigenen Schiff nahe kommt – sonst in Formation
          const pick = order === 'schutz' ? this.pickTarget(w.x, w.y, 520, 'alle') : this.wingPick(w, order === 'struktur');
          if (pick && (order !== 'schutz' || Math.hypot(pick.x - this.px, pick.y - this.py) < this.ship.size * 0.5 + 420)) { w.tgt = pick; w.tgtT = 0; }
        }
        if (w.tgt !== lt0) { w.phase = 'run'; w.phT = 0; }
        tgt = w.tgt;
        if (tgt) {
          const d = Math.hypot(tgt.x - w.x, tgt.y - w.y), lt = leadTime(w.w, d);
          const lx = tgt.x + tgt.vx * lt, ly = tgt.y + tgt.vy * lt;
          if (w.def.cls !== 'S') {
            // Korvette/Fregatte: Abstand halten (zwei Drittel der Reichweite), seitwärts weitergleiten, Bug zum Ziel
            const Rr = clamp(w.w.range * 0.65, tgt.r + 140, 900), base = Math.atan2(w.y - tgt.y, w.x - tgt.x) + 0.3 * w.side;
            gx = tgt.x + Math.cos(base) * Rr; gy = tgt.y + Math.sin(base) * Rr;
            stand = Math.atan2(ly - w.y, lx - w.x);
          } else {
            w.phT += dt;
            const toT = Math.atan2(tgt.y - w.y, tgt.x - w.x), closing = Math.cos(toT - Math.atan2(w.vy, w.vx)) > 0;
            if (w.phase === 'run') {
              // Anflug mit Vorhalt; Flügelmann leicht versetzt neben dem Führer
              gx = lx; gy = ly;
              // jeder Pilot zielt etwas neben die Ideallinie und kommt so aus seinem eigenen Winkel; weit draußen mehr, dicht dran
              // genau aufs Ziel
              const lat = clamp((d - tgt.r - 150) / 600, 0, 1) * Math.min(d, 500) * Math.sin(w.pers.off);
              gx += Math.cos(toT + Math.PI / 2) * lat; gy += Math.sin(toT + Math.PI / 2) * lat;
              if (lead && lead.state === 'fly') { gx += Math.cos(toT + Math.PI / 2 * w.side) * 50; gy += Math.sin(toT + Math.PI / 2 * w.side) * 50; }
              // nah dran (oder schon vorbei) bzw. unter Beschuss aus der Nähe: durchziehen statt einzukurven
              if (d < tgt.r + 70 + speed * 0.25 || (d < 260 && !closing && w.phT > 0.6) || (w.hitT > 0 && d < 380)) { w.phase = 'pass'; w.phT = 0; }
            }
            if (w.phase === 'pass') {
              gx = w.x + Math.cos(w.a) * 400; gy = w.y + Math.sin(w.a) * 400;
              if (w.phT > w.pers.pass) {
                // Ausholen: schräg weg vom Ziel, je nach Pilot und Zufall verschieden weit und steil, dann im Bogen wenden
                const away = w.a + (0.3 + this.r() * 0.6) * w.side + w.pers.off * 0.5, far = (450 + this.r() * 300) * w.pers.far;
                w.ex = clamp(tgt.x + Math.cos(away) * far, 60, this.WW - 60); w.ey = clamp(tgt.y + Math.sin(away) * far, 60, this.WH - 60);
                w.phase = 'extend'; w.phT = 0;
              }
            }
            if (w.phase === 'extend') {
              gx = w.ex; gy = w.ey;
              if (Math.hypot(w.ex - w.x, w.ey - w.y) < 110 || w.phT > 4.5) { w.phase = 'run'; w.phT = 0; if (this.r() < 0.4) w.side = (-w.side) as 1 | -1; }
            }
          }
        } else [gx, gy] = this.slotPos(w.slot);
      }
      w.hitT = Math.max(0, w.hitT - dt);
      const dx = gx - w.x, dy = gy - w.y, dist = Math.hypot(dx, dy);
      if (mg?.ff) {
        // Schutzring: mit dem Platz mitgleiten, Bug zum nächsten Gegner bzw. zur Rakete
        w.a = wrapA(turnTo(w.a, mg.face ?? w.a, turn * dt));
        const sp = Math.min(speed, dist * 3), k = Math.min(1, dt * 5);
        w.vx += (mg.ff[0] + (dist > 1 ? dx / dist : 0) * sp - w.vx) * k;
        w.vy += (mg.ff[1] + (dist > 1 ? dy / dist : 0) * sp - w.vy) * k;
      } else if (stand !== null) {
        // Abstand halten: Blick zum Ziel, Bewegung unabhängig davon (seitwärts/rückwärts gleiten), am Platz langsam
        w.a = wrapA(turnTo(w.a, stand, turn * dt));
        const sp = Math.min(speed * 0.75, dist * 1.6);
        const k = Math.min(1, dt * 2);
        w.vx += ((dist > 1 ? dx / dist : 0) * sp - w.vx) * k;
        w.vy += ((dist > 1 ? dy / dist : 0) * sp - w.vy) * k;
      } else {
        const want = Math.atan2(dy, dx);
        w.a = wrapA(turnTo(w.a, want, turn * dt));
        // ohne Ziel in der Formation abbremsen; sonst volle Fahrt in Blickrichtung
        // heimwärts: vor dem Andockpunkt abbremsen (sonst kreisen träge Schiffe wie die Dragon endlos um ihn herum)
        const sp = mg?.full || (tgt && !mg) ? speed : Math.min(speed, dist * 2.2 + Math.hypot(this.pvx, this.pvy));
        const k = Math.min(1, dt * 2.5);
        w.vx += (Math.cos(w.a) * sp - w.vx) * k;
        w.vy += (Math.sin(w.a) * sp - w.vy) * k;
      }
      // Abstand zu den anderen Begleitern (kein Verklumpen)
      for (const o of this.wings) {
        if (o === w || o.state !== 'fly' || (mg && this.man?.kind !== 'ring')) continue;
        // Rottenpartner dürfen dicht beieinander fliegen, alle anderen halten deutlich Abstand
        const mate = (w.id ^ 1) === o.id;
        const ox = w.x - o.x, oy = w.y - o.y, od = Math.hypot(ox, oy), min = (w.def.size + o.def.size) * (mate ? 0.55 : 0.9 * w.pers.sep) + (mate ? 12 : 40);
        if (od > 0.1 && od < min) { w.vx += (ox / od) * (min - od) * dt * 6; w.vy += (oy / od) * (min - od) * dt * 6; }
      }
      w.x += w.vx * dt; w.y += w.vy * dt;
      // Bordkanonen: feuern, wenn das Ziel vorn liegt (Waffe aus dem Hangar)
      const S = w.def.size === 40 ? SPRITE_SIZE * 0.86 : w.def.size;
      if (tgt && w.w.beam) {
        // Strahl: trifft sofort, solange der Bug auf dem Ziel liegt
        const d = Math.hypot(tgt.x - w.x, tgt.y - w.y), off = Math.abs(wrapA(Math.atan2(tgt.y - w.y, tgt.x - w.x) - w.a));
        if (d < w.w.range && off < (mg ? 0.7 : 0.12)) {
          const nx = w.x + Math.cos(w.a) * S * 0.4, ny = w.y + Math.sin(w.a) * S * 0.4;
          this.tBeams.push([nx, ny, tgt.x, tgt.y]);
          this.logSrc = 'wing';
          this.damageEnemy(tgt, ((this.wDmg * mk.dmg * mk.rate * w.w.dmg) / TIME / this.tempo) * dt * Math.max(1, w.def.guns.length), 0.3);
        }
      } else if ((tgt || mg?.aim) && w.cd <= 0) {
        // im Manöver richten sich die Bordkanonen (mit Vorhalt) auch schräg zur Flugrichtung aus, im Ring auf Raketen
        const at = mg?.aim ?? tgt!, d = Math.hypot(at.x - w.x, at.y - w.y), lt = mg ? leadTime(w.w, d) : 0;
        const dir = Math.atan2(at.y + at.vy * lt - w.y, at.x + at.vx * lt - w.x), off = Math.abs(wrapA(dir - w.a)), fire = mg ? dir : w.a;
        if (d < w.w.range && off < (mg ? 1 : 0.25)) {
          for (const gxo of w.def.guns.length ? w.def.guns : [0]) {
            const c = Math.cos(w.a + Math.PI / 2), sn = Math.sin(w.a + Math.PI / 2), fwd = S * (w.def.gunFwd ?? 0.3);
            const ox = w.x + gxo * 0.5 * c + Math.cos(w.a) * fwd, oy = w.y + gxo * 0.5 * sn + Math.sin(w.a) * fwd;
            for (let p = 0; p < w.w.pellets; p++) {
              const a = fire + (this.r() - 0.5) * 2 * w.w.jitter;
              this.logSrc = 'wing';
              if (w.w.rail) { this.fireRail(ox, oy, a, this.wDmg * mk.dmg * w.w.dmg, w.w.range, w.w.color); continue; }
              this.bullets.push({ x: ox, y: oy, vx: Math.cos(a) * w.w.speed + w.vx * 0.3, vy: Math.sin(a) * w.w.speed + w.vy * 0.3, dmg: this.wDmg * mk.dmg * w.w.dmg, from: 'p', src: 'wing', life: w.w.life, color: w.w.color, w: w.w.w, pierce: 0, hullPierce: w.w.hullPierce || undefined });
            }
          }
          w.cd = (w.w.interval * this.tempo) / mk.rate;
          if (w.w.mag && --w.mag <= 0) { w.mag = w.w.mag; w.cd = w.w.reload * this.tempo; }
          sfx.turretShot(w.wType, this.panAt(w.x));
        }
      }
      this.wingTurrets(w, dt);
      this.wingMissiles(w, tgt, dt);
    }
  }

  /**
   * Ziel einer angreifenden Staffel: nur Gegner im Gefechtsfeld – nah an dir (bis gut 1 800 jenseits des Rumpfs) oder an
   * einem Schutzziel; darunter das, was für den Begleiter nah ist und dir zugleich am nächsten (Abstand zu ihm plus
   * 70 % des Abstands zu dir). Strukturen-Befehl: Türme, Bauteile und Brutstätten zuerst, sonst alles
   */
  private wingPick(w: Wing, struct: boolean): Enemy | null {
    const reach = 1800 + this.ship.size * 0.5;
    let best: Enemy | null = null, bs = Infinity, bestS: Enemy | null = null, bss = Infinity;
    for (const e of this.enemies) {
      if (e.kind === 'boss' && e.shielded) continue;
      const home = Math.min(Math.hypot(e.x - this.px, e.y - this.py), this.wardDist(e.x, e.y));
      if (home > reach) continue;
      // Rotten verteilen sich: je anderer Rotte, die schon auf diesem Ziel ist, zählt es 260 weiter weg (große Ziele weniger)
      let busy = 0;
      for (const o of this.wings) if (o !== w && (o.id >> 1) !== (w.id >> 1) && o.state === 'fly' && o.tgt === e) busy++;
      const sc = Math.hypot(e.x - w.x, e.y - w.y) + home * 0.7 + busy * (e.r >= 30 ? 90 : 260);
      if (sc < bs) { bs = sc; best = e; }
      if (struct && isStructure(e) && sc < bss) { bss = sc; bestS = e; }
    }
    return bestS ?? best;
  }

  /** Türme eines Begleitschiffs (M): schwenken frei, schießen auf das nächste Ziel in Reichweite – auch Raketen */
  private wingTurrets(w: Wing, dt: number): void {
    const tw = w.tw;
    if (!tw || !w.tur.length) return;
    const c = Math.cos(w.a + Math.PI / 2), sn = Math.sin(w.a + Math.PI / 2), turn = (5 * TURRETS[w.tType].turn) / 180;
    for (const [i, t] of w.tur.entries()) {
      const [tx0, ty0] = w.def.turrets[i];
      const x = w.x + tx0 * c - ty0 * sn, y = w.y + tx0 * sn + ty0 * c;
      t.cd -= dt;
      const aim = this.turretAim(t, x, y, tw.range, 'alle', true, dt);
      if (!aim) continue;
      const tgt = aim.tgt, bd = aim.d;
      const lt = leadTime(tw, bd);
      const want = Math.atan2(tgt.y + aim.vy * lt - y, tgt.x + aim.vx * lt - x);
      t.a = wrapA(turnTo(t.a, want, dt * turn));
      if (tw.beam) {
        if (Math.abs(wrapA(want - t.a)) > 0.08) continue;
        const dps = (this.wDmg * tw.dmg) / TIME / this.tempo;
        this.tBeams.push([x, y, tgt.x, tgt.y]);
        if (this.eMissiles.includes(tgt as EMissile)) {
          const m = tgt as EMissile;
          m.hp -= dps * dt;
          if (m.hp <= 0) { this.explode(m.x, m.y, '#ff8a5c', 0.5, false); this.gain(30, m.x, m.y, 'Raketen abgeschossen'); }
        } else { this.logSrc = 'wing'; this.damageEnemy(tgt as Enemy, dps * dt, 0.3); }
        continue;
      }
      if (t.cd > 0 || Math.abs(wrapA(want - t.a)) > 0.15) continue;
      for (let p = 0; p < tw.pellets; p++) {
        const a = t.a + (this.r() - 0.5) * 2 * tw.jitter;
        this.logSrc = 'wing';
        if (tw.rail) { this.fireRail(x, y, a, this.wDmg * tw.dmg, tw.range, tw.color); continue; }
        this.bullets.push({ x, y, vx: Math.cos(a) * tw.speed, vy: Math.sin(a) * tw.speed, dmg: this.wDmg * tw.dmg, from: 'p', src: 'wing', life: tw.life, color: tw.color, w: Math.min(tw.w, 3), pierce: 0 });
      }
      t.cd = tw.interval * this.tempo;
      if (tw.mag && --t.mag <= 0) { t.mag = tw.mag; t.cd = tw.reload * this.tempo; }
      sfx.turretShot(w.tType, this.panAt(x));
    }
  }

  /**
   * Raketen eines Begleitschiffs (nur mit Werfern): Salve auf sein Ziel, sobald es in Reichweite der Rakete ist; das Lager
   * ist begrenzt (X4-Wert), im Hangar des Trägers wird es wieder aufgefüllt
   */
  private wingMissiles(w: Wing, tgt: Enemy | null, dt: number): void {
    const def = w.mDef;
    if (!def) return;
    w.mCd -= dt;
    if (!tgt || w.mCd > 0 || w.ammo < def.slots) return;
    const d = Math.hypot(tgt.x - w.x, tgt.y - w.y);
    if (d > def.v * def.life * 0.8 || d < 120) return;
    const pos = w.def.launcherPos ?? new Array<number>(w.def.x4.launchers).fill(0);
    const n = Math.min(pos.length, Math.floor(w.ammo / def.slots));
    const c = Math.cos(w.a), sn = Math.sin(w.a);
    const dmg = MISSILE_DMG * ([6, 8, 11][this.gear.weapon - 1] / 6) * def.dmg;
    for (let k = 0; k < n; k++) {
      const a = w.a + (k - (n - 1) / 2) * 0.35;
      this.missiles.push({ x: w.x - sn * pos[k], y: w.y + c * pos[k], vx: Math.cos(a) * 160 + w.vx * 0.5, vy: Math.sin(a) * 160 + w.vy * 0.5, target: tgt, life: def.split ? 0.5 : def.life, def, dmg, src: 'wing', split: def.split ? 0.28 : undefined });
    }
    w.ammo -= n * def.slots;
    w.mCd = 8 * (w.def.missileReload ?? 1);
    sfx.missile();
  }

  /** Begleitschiff zeichnen: Bild wie im Hangar, kleine Triebwerksflamme, Hüllenbalken wenn beschädigt, Kennung */
  private drawWing(ctx: CanvasRenderingContext2D, w: Wing, t: number): void {
    const sp = shipSprite(w.def.sprite, w.def.fallback);
    const S = w.def.size === 40 ? SPRITE_SIZE * 0.86 : w.def.size;
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.save();
    ctx.rotate(w.a + Math.PI / 2);
    if (sp) {
      const moving = Math.hypot(w.vx, w.vy) > 20;
      const fw = S / 22;
      for (const [i, fx] of sp.engines.xs.entries()) drawJet(ctx, fx * S, sp.engines.y * S, fw, Math.min(S, 120) * 0.55, sp.engines.color, moving ? 0.85 : 0.1, t, w.id * 3.1 + i);
      ctx.drawImage(sp.img, -S / 2, -S / 2, S, S);
      if (w.flash > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = w.flash * 4;
        ctx.drawImage(sp.img, -S / 2, -S / 2, S, S);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }
    } else {
      ctx.scale(S / 40, S / 40);
      drawFighterVector(ctx);
    }
    ctx.restore();
    // Kennung „eigenes Schiff“: weit herausgezoomt ein kleiner türkiser Winkel, beschädigt ein Hüllenbalken
    if (this.zoom < 0.5 && (w.state === 'fly' || w.state === 'home')) {
      const k = 7 / this.zoom;
      ctx.strokeStyle = rgba('#5ff0d8', 0.7 + 0.2 * Math.sin(t * 4 + w.id));
      ctx.lineWidth = 1.5 / this.zoom;
      ctx.beginPath();
      ctx.moveTo(-k, -S * 0.6 - k); ctx.lineTo(0, -S * 0.6); ctx.lineTo(k, -S * 0.6 - k);
      ctx.stroke();
    }
    if (w.hp < w.max * 0.999 && (w.state === 'fly' || w.state === 'home')) {
      const bw = Math.max(S, 18 / this.zoom), bh = 2 / this.zoom, f = Math.max(0, w.hp / w.max);
      ctx.fillStyle = 'rgba(5,14,22,0.6)';
      ctx.fillRect(-bw / 2, S * 0.62, bw, bh);
      ctx.fillStyle = f > 0.3 ? '#7fe08a' : '#ff5a46';
      ctx.fillRect(-bw / 2, S * 0.62, bw * f, bh);
    }
    ctx.restore();
  }

  /** Lage einer Bucht (lokal): Anflugpunkt außen bzw. Ziel unter dem Rumpf */
  private bay(b: number, which: 'out' | 'in'): [number, number] {
    const bay = this.ship.bays![b];
    return which === 'out' ? bay.out : bay.in;
  }

  /** Getroffenes eigenes Begleitschiff an dieser Stelle (fliegend, startend oder landend – nicht im Hangar) */
  private wingAt(x: number, y: number): Wing | null {
    for (const w of this.wings) {
      if (w.state === 'dock' || w.state === 'dead') continue;
      // landend unter dem Rumpf: geschützt
      if ((w.state === 'in' && w.t > BAY_T1 / (BAY_T1 + BAY_T2)) || (w.state === 'out' && w.t < BAY_T2 / (BAY_T1 + BAY_T2))) continue;
      if (Math.hypot(w.x - x, w.y - y) < w.def.r) return w;
    }
    return null;
  }

  /** Schaden an einem Begleitschiff: erst der Schild (blau), dann die Hülle (rote Funken); bei 0 explodiert es */
  private damageWing(w: Wing, dmg: number, x: number, y: number): void {
    const s = Math.min(w.sh, dmg);
    w.sh -= s; dmg -= s;
    if (s > 0) this.fx.add({ x, y, color: '#7fd8ff', size: 1.6, kind: 'ring', max: 0.25 });
    w.hitT = 0.7;
    if (dmg > 0) { w.hp -= dmg; w.flash = 0.15; this.fx.burst(x, y, '#ff5a3a', 3, 110, 1, 'spark', 0.22); }
    if (w.hp <= 0) {
      w.state = 'dead';
      this.explode(w.x, w.y, '#ffb070', w.def.cls === 'M' ? 1.4 : 0.8);
      this.floats.add(w.x, w.y - 20, `${w.def.name} verloren`, '#ff9a8a', 12);
      if (w.tgt) w.tgt = null;
    }
  }

  /** Begleitschiff, das ein Gegner angreift: fliegend, näher als du und in Angriffsreichweite */
  private wingFor(e: Enemy, toP: number): Wing | null {
    let best: Wing | null = null, bd = Math.min(toP, AGGRO);
    for (const w of this.wings) {
      if (w.state !== 'fly' && w.state !== 'home') continue;
      const d = Math.hypot(w.x - e.x, w.y - e.y);
      if (d < bd) { bd = d; best = w; }
    }
    return best;
  }

  /** Aktueller Befehl eines Knopfs */
  private orderOf(which: OrderKey): TurretOrder {
    if (which === 'w') return 'alle';
    return which === 'm' || which === 'l' ? this.orders[which] : this.orders.g[Number(which.slice(1))] ?? 'alle';
  }

  /** Name eines Befehlsknopfs (Träger: Name der Feuergruppe) */
  private orderName(which: OrderKey): string {
    if (which === 'm') return 'M-Türme';
    if (which === 'l') return 'L-Türme';
    if (which === 'w') return 'Staffel';
    return this.ship.groups?.[Number(which.slice(1))]?.name ?? 'Türme';
  }

  /** Kurzname auf dem kleinen Knopf des Trägers: M1 … M8 vom Bug zum Heck, L1 … L3 */
  private orderLabel(which: OrderKey): string {
    if (which === 'w') return 'ST';
    if (which === 'm' || which === 'l') return which.toUpperCase();
    const gs = this.ship.groups ?? [], i = Number(which.slice(1)), kind = gs[i]?.kind ?? 'M';
    return `${kind}${gs.slice(0, i + 1).filter((g) => g.kind === kind).length}`;
  }

  /** Turmbefehl setzen und merken (auch für Tests) */
  /** Staffelbefehl setzen und merken (auch für Tests) */
  setWingOrder(o: WingOrder): void {
    this.markOrder = o === 'struktur' ? 'struktur' : 'alle';
    this.markT = o === 'angriff' || o === 'struktur' ? 1.4 : 0;
    // ein Dauerbefehl beendet das laufende Manöver
    this.man = null;
    if (this.orders.w === o) return;
    this.orders = { ...this.orders, w: o };
    try { globalThis.localStorage?.setItem(ORDER_KEY, JSON.stringify(this.orders)); } catch { /* Speicher nicht verfügbar */ }
    vibrate(15);
    sfx.tick();
    this.floats.add(this.px, this.py - 50, `Staffel: ${o === 'landen' && !this.ship.bays ? 'sammeln' : WING_TEXT[o]}`, '#9ffcff', 13);
  }

  setOrder(which: OrderKey, o: TurretOrder): void {
    // die Ziele des Befehls kurz markieren – auch wenn er schon galt
    this.markOrder = o;
    this.markT = 1.4;
    if (this.orderOf(which) === o) return;
    if (which === 'm' || which === 'l') this.orders = { ...this.orders, [which]: o };
    else { const g = [...this.orders.g]; g[Number(which.slice(1))] = o; this.orders = { ...this.orders, g }; }
    try { globalThis.localStorage?.setItem(ORDER_KEY, JSON.stringify(this.orders)); } catch { /* Speicher nicht verfügbar */ }
    vibrate(15);
    sfx.tick();
    this.floats.add(this.px, this.py - 50, `${this.orderName(which)}: ${ORDER_TEXT[o]}`, '#9ffcff', 13);
  }

  /** Ziel nach Turmbefehl: bevorzugt die gewählte Klasse (sonst das nächste andere Ziel); ok prüft Winkel o. Ä. */
  /**
   * Ziel eines Turms mit Bindung: Ein Turm bleibt bei seinem Ziel, solange es lebt und in Reichweite ist (mit etwas
   * Spielraum) – statt in jedem Bild neu den nächsten Gegner zu nehmen und hin und her zu springen. Eine Rakete
   * unterbricht ein Schiffsziel nur, wenn sie schon nah ist (60 % der Reichweite); passt das Ziel nicht zum Turmbefehl,
   * wird einmal je Sekunde nach einem passenden gesucht. Für den Vorhalt gibt es die geglättete Zielgeschwindigkeit
   */
  /**
   * Zeit bis zum Treffer: Schwenken bis zur Abfangrichtung plus Flugzeit; Infinity, wenn das Ziel schneller über den
   * Himmel zieht, als der Turm drehen kann (und er noch nicht darauf liegt)
   */
  private timeToHit(g: TurretGun, x: number, y: number, e: { x: number; y: number; vx: number; vy: number; r?: number }): number {
    const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1;
    const lt = g.speed ? interceptTime(dx, dy, e.vx, e.vy, g.speed) : 0;
    const off = Math.abs(wrapA(Math.atan2(dy + e.vy * lt, dx + e.vx * lt) - g.a));
    const omega = Math.abs(dx * e.vy - dy * e.vx) / (d * d); // Winkeltempo des Ziels aus Sicht des Turms
    if (off > g.tol && omega > g.turn * 0.9) return Infinity;
    return Math.max(0, off - g.tol) / g.turn + lt;
  }

  /** Gemeinsames Ziel der Türme gegen L-Schiffe und Strukturen (siehe updateTurrets) */
  private focusL: Enemy | null = null;
  /** L-Schiff oder Struktur (Türme, Bauteile, Brutstätten, Plattformen) */
  private isBig(e: Enemy): boolean { return !!(e.parent || e.nest || e.plat || e.hive) || isStructure(e) || ECLASS[e.kind] === 'L'; }

  /** Liegt ein Gegner (in Reichweite) genau vor den Rohren eines Turms? */
  private enemyAlong(x: number, y: number, a: number, range: number): boolean {
    for (const e of this.enemies) {
      if ((e.kind === 'boss' && e.shielded) || e.boje) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < range && Math.abs(wrapA(Math.atan2(e.y - y, e.x - x) - a)) < this.streamTol(x, y, e)) return true;
    }
    return false;
  }

  /** Feuerfreigabe für Dauerfeuer: Abweichung kleiner als die halbe Breite des Ziels aus Sicht des Turms, mindestens 2° */
  private streamTol(x: number, y: number, e: { x: number; y: number; r?: number }): number {
    return Math.max(0.035, Math.atan2((e.r ?? 4) * 0.8, Math.hypot(e.x - x, e.y - y) || 1));
  }

  private turretAim(t: TurretMem, x: number, y: number, range: number, order: TurretOrder, missiles: boolean, dt: number, ok: (e: Enemy, d: number) => boolean = () => true, gun?: TurretGun):
    { tgt: Enemy | EMissile; d: number; vx: number; vy: number } | null {
    const dist = (q: { x: number; y: number }) => Math.hypot(q.x - x, q.y - y);
    let cur = t.tgt ?? null;
    const isM = (q: unknown): q is EMissile => this.eMissiles.includes(q as EMissile);
    if (cur) {
      const alive = isM(cur) ? cur.life > 0 && cur.hp > 0 : this.enemies.includes(cur) && !(cur.kind === 'boss' && cur.shielded);
      const d = dist(cur);
      if (!alive || d > range * 1.08 || (!isM(cur) && !ok(cur, d))) cur = null;
    }
    const nearMissile = (lim: number) => { let m: EMissile | null = null, md = lim; for (const q of this.eMissiles) { const d = dist(q); if (d < md) { md = d; m = q; } } return m; };
    if (missiles && cur && !isM(cur)) { const m = nearMissile(range * 0.6); if (m) cur = m; }
    t.reT = (t.reT ?? 0) - dt;
    if (cur && !isM(cur) && order !== 'alle' && t.reT <= 0) {
      t.reT = 1;
      const fits = (e: Enemy) => (order === 'struktur' ? isStructure(e) : ECLASS[e.kind] === order);
      if (!fits(cur)) { const p = this.pickTarget(x, y, range, order, ok); if (p && fits(p)) cur = p; }
    }
    // Zielwahl nach „wie schnell kann ich treffen“ (Schwenken + Flug) statt nach Abstand; Neuprüfung alle 0,5 s, aber nie,
    // solange der Turm auf seinem Ziel liegt, frühestens 1 s nach einem Wechsel und nur bei deutlichem Vorteil – ein Ziel,
    // das er nicht nachführen kann, gibt er sofort ab
    t.lock = (t.lock ?? 0) - dt; t.chk = (t.chk ?? 0) - dt;
    // großes Ziel, aber nicht das gemeinsame: zum gemeinsamen wechseln, wenn es erreichbar ist und zum Befehl passt
    const fl = this.focusL;
    if (gun && cur && !isM(cur) && fl && cur !== fl && this.isBig(cur as Enemy) && t.lock <= 0 && this.enemies.includes(fl)) {
      const d = dist(fl), fitsF = order === 'alle' || (order === 'struktur' ? isStructure(fl) : ECLASS[fl.kind] === order);
      if (d < range && fitsF && ok(fl, d) && this.timeToHit(gun, x, y, fl) < Infinity) cur = fl;
    }
    if (gun && cur && !isM(cur)) {
      const e = cur as Enemy, onIt = Math.abs(wrapA(Math.atan2(e.y - y, e.x - x) - gun.a)) < Math.max(gun.tol, this.streamTol(x, y, e)) * 2;
      const tc = this.timeToHit(gun, x, y, e);
      if (!onIt && (tc === Infinity || (t.lock <= 0 && t.chk <= 0))) {
        t.chk = 0.5;
        const p = this.pickTarget(x, y, range, order, ok, gun);
        if (p && p !== e) {
          const tp = this.timeToHit(gun, x, y, p), fits = order === 'alle' || (order === 'struktur' ? isStructure(p) : ECLASS[p.kind] === order) || !(order === 'struktur' ? isStructure(e) : ECLASS[e.kind] === order);
          const turnT = (q: Enemy) => Math.abs(wrapA(Math.atan2(q.y - y, q.x - x) - gun.a)) / gun.turn;
          if (fits && tp < Infinity && (tc === Infinity || (tp < tc - 0.5 && turnT(p) <= turnT(e) * 0.5))) cur = p;
        }
      }
    }
    // Schwerpunkt (auf dem Schiffsriss angetippt) geht vor, sobald er erreichbar ist
    if (cur && !isM(cur) && this.sysMark && cur !== this.sysMark) cur = this.markFor(x, y, range, order, ok, gun) ?? cur;
    if (!cur) cur = (missiles ? nearMissile(range) : null) ?? this.pickTarget(x, y, range, order, ok, gun);
    if (cur !== t.tgt) { t.lvx = cur?.vx ?? 0; t.lvy = cur?.vy ?? 0; t.reT = 1; t.lock = 1; }
    t.tgt = cur;
    if (!cur) return null;
    const k = Math.min(1, dt * 2.5);
    t.lvx = (t.lvx ?? cur.vx) + (cur.vx - (t.lvx ?? cur.vx)) * k;
    t.lvy = (t.lvy ?? cur.vy) + (cur.vy - (t.lvy ?? cur.vy)) * k;
    return { tgt: cur, d: dist(cur), vx: t.lvx, vy: t.lvy };
  }

  /** Ziel nach Befehl: das nächste – bzw. mit Turmangaben das am schnellsten zu treffende (nachführbare zuerst) */
  private pickTarget(x: number, y: number, range: number, order: TurretOrder, ok: (e: Enemy, d: number) => boolean = () => true, gun?: TurretGun): Enemy | null {
    const mk = this.markFor(x, y, range, order, ok, gun);
    if (mk) return mk;
    let best: Enemy | null = null, bd = Infinity, pref: Enemy | null = null, pd = Infinity;
    for (const e of this.enemies) {
      if ((e.kind === 'boss' && e.shielded) || e.boje) continue;
      const dist = Math.hypot(e.x - x, e.y - y);
      if (dist >= range || !ok(e, dist)) continue;
      // ohne Turmangaben: Abstand; sonst Zeit bis zum Treffer (nicht nachführbare ganz hinten, dort nach Abstand)
      // Feuer bündeln: angeschlagene Ziele zuerst (Treffer, die sich auf viele verteilen, verpuffen, weil die Schilde
      // nachladen), gelähmte ebenso (stehen still) – je bis gut eine halbe Sekunde Schwenkzeit Vorsprung
      const d = gun ? (() => { const th = this.timeToHit(gun, x, y, e); if (th === Infinity) return 1e6 + dist; return th + 0.6 * ((e.hp + e.sh) / Math.max(1, e.max + e.shMax)) - (e.stun && e.stun > 0 ? 0.4 : 0) - (e === this.focusL ? 1.5 : 0); })() : dist;
      if (d < bd) { bd = d; best = e; }
      if (order !== 'alle' && (order === 'struktur' ? isStructure(e) : ECLASS[e.kind] === order) && d < pd) { pd = d; pref = e; }
    }
    return pref ?? best;
  }

  /** Zoomstufe wechseln (+1 = weiter weg) und merken */
  private setZoom(step: number): void {
    const i = clamp(ZOOMS.indexOf(this.zoomGoal) + step, 0, ZOOMS.length - 1);
    this.zoomGoal = ZOOMS[i];
    try { globalThis.localStorage?.setItem(zoomKey(this.quer), String(this.zoomGoal)); } catch { /* Speicher nicht verfügbar */ }
    sfx.tap();
  }

  private cardRects(): [number, number, number, number][] {
    // quer: flachere Karten, an den unteren Rand gerückt, damit alle drei unter die Kopfzeile passen
    const cw = Math.min(this.w - 40, this.quer ? 420 : 340), ch = this.quer ? 64 : 78, gap = this.quer ? 8 : 12;
    const total = 3 * ch + 2 * gap;
    const y0 = this.quer ? Math.max(TOP + 30, this.h - total - 14) : Math.max(TOP + 60, (this.h - total) / 2);
    return [0, 1, 2].map((i) => [(this.w - cw) / 2, y0 + i * (ch + gap), cw, ch]);
  }

  private pickCardAt(x: number, y: number): void {
    const rects = this.cardRects();
    const i = rects.findIndex(([rx, ry, rw, rh]) => x >= rx && x <= rx + rw && y >= ry && y <= ry + rh);
    if (i >= 0) this.chooseCard(i);
  }

  /** Verbesserung wählen (auch für Tests) */
  chooseCard(i: number): void {
    const c = this.choosing?.[i];
    if (!c) return;
    this.cards[c.id] = this.c(c.id) + 1;
    if (c.id === 'repair') { for (const w of this.liveWards) w.hull = Math.min(w.max, w.hull + w.max * 0.25); this.hull = 100; }
    if (c.id === 'shield') this.shield = this.shieldMax;
    if (c.id === 'hull') this.hull = Math.min(100, this.hull + 25);
    // Staffel: zäher und gleich repariert; Raketenlager gleich gefüllt
    if (c.id === 'whull') for (const w of this.wings) { w.max *= 1.3; w.shMax *= 1.3; w.hp = w.max; w.sh = w.shMax; }
    if (c.id === 'wmiss') for (const w of this.wings) if (w.mDef) w.ammo = this.wingAmmo(w);
    this.choosing = null;
    this.pendingSpawn = 1.2;
    sfx.chime();
  }

  /** passt die Karte zu deinem Schiff (Waffenart, Türme, Werfer, Begleiter)? */
  private cardFits(c: (typeof CARDS)[number]): boolean {
    if (c.id === 'repair' && this.liveWards.every((w) => w.hull > w.max * 0.85) && this.hull > 80) return false;
    if (!c.need) return true;
    const guns = this.ship.x4.weapons > 0 && this.guns.length > 0, w = this.wpn;
    const has: Record<CardNeed, boolean> = {
      anyGun: guns,
      guns: guns && !w.beam && !w.rail && !this.chainGun,
      multi: guns && !w.beam && !w.rail && w.pellets > 1,
      zap: guns && this.chainGun,
      beam: guns && !!w.beam,
      rail: guns && !!w.rail,
      turrets: this.pTur.length + this.pL.length > 0,
      launchers: this.launchers.length > 0,
      wings: this.wings.length > 0,
      bays: this.wings.length > 0 && !!this.ship.bays,
      wingMissiles: this.wings.some((x) => !!x.mDef),
    };
    return c.need.some((n) => has[n]);
  }

  private offerCards(): void {
    const pool = CARDS.filter((c) => this.c(c.id) < c.max && this.cardFits(c));
    const pick: Card[] = [];
    while (pick.length < 3 && pool.length) pick.push(pool.splice(Math.floor(this.r() * pool.length), 1)[0]);
    // alle Verbesserungen ausgeschöpft (lange Endlos-Runden): ohne Auswahl gleich weiter
    if (!pick.length) { this.choosing = null; this.pendingSpawn = 1.2; return; }
    this.choosing = pick;
    this.joy = null;
    this.fireId = null;
  }

  /** Raketensalve: zwei je Werfer aus dem Lager; free = Raketenschwarm (ohne Nachladen abzuwarten, doppelte Salve) */
  private fireMissiles(free = false): boolean {
    // Raketen nur mit Raketenwerfern und solange das Lager reicht
    if ((!free && this.missileCd > 0) || this.outcome || this.choosing || !this.launchers.length || this.ammo < this.mDef.slots) return false;
    if (!free) this.missileCd = this.missileCdMax;
    this.missilesUsed++;
    setGoal(this.goals, 'nomissile', false);
    const targets = this.missileTargets();
    // schwere Raketen belegen zwei Lagerplätze
    const n = Math.min(Math.floor(this.ammo / this.mDef.slots), this.salvo * (free ? 2 : 1));
    this.ammo -= n * this.mDef.slots;
    const c = Math.cos(this.aimA), sn = Math.sin(this.aimA), spread = free ? 0.9 : 0.4;
    for (let k = 0; k < n; k++) {
      const a = this.aimA + (k - (n - 1) / 2) * spread / Math.max(1, n / 6);
      const gx = this.launchers[k % this.launchers.length];
      this.logSrc = 'rak'; this.logShot();
      this.missiles.push({ x: this.px - sn * gx, y: this.py + c * gx, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, target: targets[k % Math.max(1, targets.length)] ?? null, life: this.mDef.split ? 0.5 : this.mDef.life, def: this.mDef, dmg: this.missileDmg, src: 'rak', split: this.mDef.split ? 0.28 : undefined });
    }
    sfx.missile();
    return true;
  }

  /**
   * Ziele einer Salve nach Art der Rakete: Lenkrakete nimmt, was vor dem Bug liegt (bis an ihre Reichweite), schwere
   * Raketen große Ziele zuerst, Störraketen Ziele mit Schild zuerst, Schwarmraketen einfach die nächsten
   */
  private missileTargets(): Enemy[] {
    const list = this.missileList(), mk = this.sysMark;
    if (mk && list.includes(mk) && Math.hypot(mk.x - this.px, mk.y - this.py) < this.mDef.v * this.mDef.life * 0.9) return [mk, ...list.filter((e) => e !== mk)];
    return list;
  }
  private missileList(): Enemy[] {
    const d = (e: Enemy) => Math.hypot(e.x - this.px, e.y - this.py);
    const all = this.enemies.filter((e) => !(e.kind === 'boss' && e.shielded));
    const byDist = (a: Enemy, b: Enemy) => d(a) - d(b);
    const def = this.mDef, reach = def.v * def.life * 0.9;
    if (def.lock === 'aim') {
      const ahead = all.filter((e) => d(e) < reach && Math.abs(wrapA(Math.atan2(e.y - this.py, e.x - this.px) - this.aimA)) < 0.6).sort(byDist);
      return ahead.length ? ahead : all.sort(byDist);
    }
    if (def.lock === 'big') {
      const rank = { L: 0, M: 1, S: 2 } as const;
      return all.filter((e) => d(e) < reach).sort((a, b) => rank[ECLASS[a.kind]] - rank[ECLASS[b.kind]] || byDist(a, b));
    }
    if (def.lock === 'shield') {
      const shielded = (e: Enemy) => (e.sh > 1 || e.kind === 'schild' || e.kind === 'xs' ? 0 : 1);
      return all.filter((e) => d(e) < reach).sort((a, b) => shielded(a) - shielded(b) || byDist(a, b));
    }
    return all.sort(byDist);
  }

  /** Neues Ziel für eine Rakete: nächster Gegner vor ihr (Kegel ±70°), sonst der nächste überhaupt – in Reichweite */
  /** Schaden eigener Raketen, die schon zu diesem Ziel unterwegs sind */
  private incoming(e: Enemy): number {
    let s = 0;
    for (const m of this.missiles) if (m.target === e) s += m.dmg * (m.def.vs?.[ECLASS[e.kind]] ?? 1);
    return s;
  }

  /** Raketenturm: größter Vorrat dieses Turms (volle Salven) */
  private turretAmmoMax(t: (typeof this.pTur)[number]): number {
    const m = (t.w ?? this.tw).missile;
    return m ? m.salvos * m.n : 0;
  }

  /** Raketentürme auffüllen (salvos volle Salven, Infinity = voll) */
  private refillTurrets(salvos: number): number {
    let added = 0;
    for (const t of this.pTur) {
      const m = (t.w ?? this.tw).missile;
      if (!m || t.ammo == null) continue;
      const nx = Math.min(this.turretAmmoMax(t), t.ammo + salvos * m.n);
      added += nx - t.ammo; t.ammo = nx;
    }
    return added;
  }

  private missileRetarget(m: Missile): Enemy | null {
    const reach = Math.max(200, Math.hypot(m.vx, m.vy) * m.life + 150), heading = Math.atan2(m.vy, m.vx);
    let ahead: Enemy | null = null, ad = reach, any: Enemy | null = null, nd = reach;
    for (const e of this.enemies) {
      if (e.kind === 'boss' && e.shielded) continue;
      const d = Math.hypot(e.x - m.x, e.y - m.y);
      if (d >= reach) continue;
      // Ziele, auf die schon genug Raketen zufliegen, nur wenn sonst nichts da ist
      const covered = this.incoming(e) >= (e.hp + e.sh) * 1.1;
      if (d < nd && (!covered || !any)) { nd = d; any = e; }
      if (covered) continue;
      if (d < ad && Math.abs(wrapA(Math.atan2(e.y - m.y, e.x - m.x) - heading)) < 1.2) { ad = d; ahead = e; }
    }
    return ahead ?? any;
  }

  /** Torpedo-Taste gedrückt: noch nicht feuern – erst halten (zielen) oder kurz tippen (aktuelles Ziel) */
  private startTorpAim(id: number, x: number, y: number): void {
    if (this.dashCd > 0 || this.outcome || this.choosing) return;
    // Zielkreis beginnt auf dem erfassten Ziel, sonst ein Stück voraus
    const e = this.lock?.e, d0 = 420 + this.ship.size * 0.5;
    const rx = e ? e.x : this.px + Math.cos(this.aimA) * d0, ry = e ? e.y : this.py + Math.sin(this.aimA) * d0;
    this.torpAim = { id, ox: x, oy: y, kx: 0, ky: 0, t0: this.time, on: false, rx, ry, pick: null };
    this.torpSlow = 0;
  }

  private moveTorpAim(x: number, y: number): void {
    // Weg für vollen Ausschlag 72 px – zum Bildrand hin nur so viel, wie Platz ist (die Taste sitzt am rechten Rand: nach
    // rechts reicht dort ein kurzer Weg), mindestens 22 px
    const a = this.torpAim!, R = 72, room = (d: number) => clamp(d - 6, 22, R);
    const rx = x >= a.ox ? room(this.w - a.ox) : room(a.ox), ry = y >= a.oy ? room(this.h - a.oy) : room(a.oy);
    let kx = (x - a.ox) / rx, ky = (y - a.oy) / ry;
    const l = Math.hypot(kx, ky);
    if (l > 1) { kx /= l; ky /= l; }
    a.kx = kx; a.ky = ky;
    if (l > 0.2) a.on = true;
  }

  /**
   * Zielkreis nachführen: der Knüppel zeigt direkt dorthin, wo der Kreis liegt – Richtung = Richtung vom Schiff aus,
   * Ausschlag = Entfernung (bis zur Reichweite des Torpedos bzw. zum Bildrand). Kein Nachsteuern eines wandernden Kreises
   * mehr: loslassen und neu ansetzen landet immer wieder an derselben Stelle. Das Ziel in der Nähe des Kreises rastet ein
   * (Fangradius wächst mit der Entfernung), große Ziele bevorzugt.
   */
  private updateTorpAim(dt: number): void {
    const a = this.torpAim;
    if (!a) return;
    if (!a.on && this.time - a.t0 > 0.22) a.on = true;
    if (!a.on) return;
    const vw = this.w / this.zoom, vh = this.h / this.zoom, max = TORPEDO.v * TORPEDO.life * 0.9;
    const reach = Math.min(max, Math.hypot(vw, vh) * 0.55), l = Math.hypot(a.kx, a.ky);
    if (l > 0.15) {
      const d = reach * (0.12 + 0.88 * ((Math.min(1, l) - 0.15) / 0.85)), tx = this.px + (a.kx / l) * d, ty = this.py + (a.ky / l) * d;
      // leicht geglättet, damit der Kreis nicht mit dem Daumen zittert
      // in echter Zeit (auch in der Zeitlupe folgt der Kreis dem Daumen gleich schnell)
      const k = 1 - Math.exp(-(this.torpSlow < TORP_SLOW ? dt * 4 : dt) * 14);
      a.rx += (tx - a.rx) * k; a.ry += (ty - a.ry) * k;
    }
    // im sichtbaren Bereich bleiben (Rand frei für Anzeigen)
    const m = 40 / this.zoom;
    a.rx = clamp(a.rx, this.camX + m, this.camX + vw - m);
    a.ry = clamp(a.ry, this.camY + (TOP + 30) / this.zoom, this.camY + vh - m * 3);
    const snap = Math.max(140, Math.hypot(a.rx - this.px, a.ry - this.py) * 0.3);
    let best: Enemy | null = null, bd = Infinity;
    for (const e of this.enemies) {
      if (e.kind === 'cargo' && this.mission !== 'ueberfall') continue;
      if (e.unseen || !this.seen(e.x, e.y, e.r)) continue;
      const q = Math.hypot(e.x - a.rx, e.y - a.ry) - e.r;
      if (q > snap) continue;
      // große Ziele bevorzugen (ein Torpedo lohnt sich dort), dann das nächste
      const score = q - (e.kind === 'boss' || e.parent ? snap * 0.4 : 0);
      if (score < bd) { bd = score; best = e; }
    }
    a.pick = best;
  }

  private releaseTorpAim(): void {
    const a = this.torpAim!;
    this.torpAim = null;
    // kurz getippt: aufs erfasste Ziel bzw. was vor dem Bug liegt
    const tgt = a.on ? a.pick : this.lock?.e ?? null;
    const dir = a.on && !tgt ? Math.atan2(a.ry - this.py, a.rx - this.px) : undefined;
    this.fireTorpedo(tgt, dir);
  }

  /**
   * Schwerer Lenktorpedo: startet aus dem Bug, beschleunigt, lenkt träge ins Ziel und reißt beim Einschlag eine große
   * Druckwelle (Schaden im Umkreis). Ohne Ziel fliegt er in die gewählte Richtung und sucht sich unterwegs eins.
   */
  private fireTorpedo(target: Enemy | null, dir?: number): void {
    if (this.dashCd > 0 || this.outcome || this.choosing) return;
    const a = dir ?? (target ? Math.atan2(target.y - this.py, target.x - this.px) : this.aimA), d0 = this.ship.size * 0.45;
    const bx = this.px + Math.cos(this.aimA) * d0, by = this.py + Math.sin(this.aimA) * d0;
    this.missiles.push({ x: bx, y: by, vx: Math.cos(a) * 140 + this.pvx * 0.5, vy: Math.sin(a) * 140 + this.pvy * 0.5, target, life: TORPEDO.life, def: TORPEDO, dmg: this.baseDmg * TORPEDO_DMG, src: 'spec', tk: 1, vk: 1, wob: 0, wf: 0, ox: 0, oy: 0 });
    this.dashCd = this.dashCdMax; this.specials++;
    this.fx.add({ x: bx, y: by, color: '#ffe0a0', size: 10, max: 0.12 });
    this.fx.burst(bx, by, '#ffd27a', 8, 140, 1.4, 'spark', 0.3);
    if (target) this.floats.add(target.x, target.y - target.r - 14, 'Torpedo erfasst', '#ffd27a', 12);
    sfx.missile();
  }

  /** Spezialfähigkeit des Schiffs: Ausweichen, Waffenüberladung oder Schildüberladung */
  private doSpecial(): void {
    if (this.dashCd > 0 || this.outcome || this.choosing) return;
    if (this.ship.special === 'salvo') {
      // Raketenschwarm: sofort eine doppelte Salve im weiten Fächer, auch während des Nachladens
      if (!this.fireMissiles(true)) { this.floats.add(this.px, this.py - 30, 'Keine Raketen', '#ff5c6c', 13); return; }
      this.dashCd = this.dashCdMax; this.specials++;
      this.floats.add(this.px, this.py - 30, 'Raketenschwarm', '#ffb547', 13);
      return;
    }
    if (this.ship.special === 'overdrive') {
      this.odT = OD_T;
      this.dashCd = this.dashCdMax; this.specials++;
      this.floats.add(this.px, this.py - 30, 'Waffenüberladung', '#ffb547', 13);
      sfx.boost();
      return;
    }
    if (this.ship.special === 'speer') {
      // Durchbrand: Bugkanonen sofort geladen, ihre Geschosse durchstoßen Jäger
      this.speerT = SPEER_T;
      this.mag = this.wpn.mag; this.fireCd = 0; this.reloading = false; this.reloadLeft = 0; this.gunIdx = 0;
      this.dashCd = this.dashCdMax; this.specials++;
      this.floats.add(this.px, this.py - 30, 'Durchbrand', '#ff9a3c', 13);
      const fwd = this.ship.size * (this.ship.gunFwd ?? 0.3), c = Math.cos(this.aimA), sn = Math.sin(this.aimA);
      for (const gx of this.guns) this.fx.burst(this.px - sn * gx + c * fwd, this.py + c * gx + sn * fwd, '#ffb070', 8, 120, 1.6, 'spark', 0.35);
      sfx.boost();
      return;
    }
    if (this.ship.special === 'sprint') {
      this.sprintT = SPRINT_T;
      this.dashCd = this.dashCdMax; this.specials++;
      sfx.boost();
      return;
    }
    if (this.ship.special === 'torpedo') {
      // Tastatur/Maus und Autopilot: sofort aufs erfasste Ziel (Zielen per Halten nur auf dem Touchschirm)
      this.fireTorpedo(this.lock?.e ?? this.enemies.find((e) => !e.parent && this.seen(e.x, e.y, e.r)) ?? null);
      return;
    }
    if (this.ship.special === 'feuerleitung') {
      // Ziel: dein erfasstes, sonst das nächste vor dem Bug in Turmreichweite
      const range = this.turretReach() * FL_RANGE;
      const front = this.enemies.filter((e) => !(e.kind === 'boss' && e.shielded) && Math.hypot(e.x - this.px, e.y - this.py) < range && Math.abs(wrapA(Math.atan2(e.y - this.py, e.x - this.px) - this.aimA)) < 0.8)
        .sort((p, q) => Math.hypot(p.x - this.px, p.y - this.py) - Math.hypot(q.x - this.px, q.y - this.py))[0];
      const tgt = this.lock?.e && this.enemies.includes(this.lock.e) ? this.lock.e : front;
      if (!tgt) { this.floats.add(this.px, this.py - 30, 'Kein Ziel', '#ff5c6c', 13); return; }
      this.flT = FL_T; this.setMark(tgt);
      this.dashCd = this.dashCdMax; this.specials++;
      this.floats.add(tgt.x, tgt.y - tgt.r - 16, 'markiert', '#ffc04a', 13);
      sfx.boost();
      return;
    }
    const j = this.joy;
    let dx = j ? j.kx : Math.cos(this.aimA), dy = j ? j.ky : Math.sin(this.aimA);
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    this.dashT = 0.3;
    this.dashCd = this.dashCdMax; this.specials++;
    this.dashVx = dx * this.speed * 3.2;
    this.dashVy = dy * this.speed * 3.2;
    for (let k = 0; k < 10; k++) this.fx.add({ x: this.px, y: this.py, vx: -dx * 120 + (Math.random() - 0.5) * 80, vy: -dy * 120 + (Math.random() - 0.5) * 80, color: '#9ffff0', size: 1.5, max: 0.35 });
    sfx.thrust();
  }

  private apBrk = 0;
  private readonly seedDir = 1;
  /** Nur für Tests: einfacher Autopilot – fängt die Gegner ab, die dem Frachter am nächsten sind, zielt mit Vorhalt */
  autopilot(): void {
    if (this.choosing) { this.chooseCard(0); return; }
    const near = this.pickups.find((p) => Math.hypot(p.x - this.px, p.y - this.py) < 160);
    let best: Enemy | null = null, bd = 1e9;
    const tow = this.crates.find((c) => c.tow);
    for (const e of this.enemies) {
      if (e.parent ? false : e.kind === 'boss' && e.shielded) continue;
      // Bedrohung: Nähe zum Schutzziel, der Jäger selbst zählt etwas weniger; Piratenfrachter zuerst, Brutöffnungen vor dem Kern
      const dp = Math.hypot(e.x - this.px, e.y - this.py);
      let d = Math.min(this.wardDist(e.x, e.y), dp + 120);
      // Piratenfrachter zuerst – außer, jemand sitzt dir im Nacken
      const pressed = this.enemies.some((q) => q.kind !== 'cargo' && !q.parent && Math.hypot(q.x - this.px, q.y - this.py) < 250);
      if (e.kind === 'cargo' && !pressed) d = dp < 900 ? dp * 0.3 : dp * 0.6;
      if (e.parent?.nest) d = dp * 0.5;
      if (e.nest && !e.shielded) d = dp * 0.4;
      // beim Schleppen nur, was nah ist
      if (tow && dp > 300) d += 600;
      if (d < bd) { bd = d; best = e; }
    }
    let tx = this.fx1, ty = this.fy1 - 140;
    // spielbarer Anfang: Aufgaben anfliegen, Schrott wegschießen, blinken, antworten
    if (this.prolog) {
      const p = this.prolog, g = p.goal, k = this.rocks[0];
      p.auto();
      if (g) { tx = g.x; ty = g.y; }
      if (!best && k && Math.hypot(k.x - this.px, k.y - this.py) < 700) best = k as unknown as Enemy;
    }
    if (this.mission === 'nest' || this.mission === 'ueberfall') { tx = this.fX; ty = this.fY + 300; }
    if (this.mission === 'bergung') {
      // schleppen: zum Bergungsschiff; sonst zum nächsten Container, wenn nichts in der Nähe angreift
      const free = this.crates.filter((c) => !c.done && !c.tow).sort((a, b) => Math.hypot(a.x - this.px, a.y - this.py) - Math.hypot(b.x - this.px, b.y - this.py))[0];
      const calm = !best || Math.hypot(best.x - this.px, best.y - this.py) > 420;
      if (tow) { tx = this.fx1; ty = this.fy1 - 60; if (calm || Math.hypot(tx - this.px, ty - this.py) < 500) best = null; }
      else if (free && calm) { tx = free.x; ty = free.y; best = null; }
    }
    if (near && !best) { tx = near.x; ty = near.y; }
    if (best) {
      const d = Math.hypot(best.x - this.px, best.y - this.py), t = leadTime(this.wpn, d);
      tx = best.x + best.vx * t; ty = best.y + best.vy * t;
    }
    const dx = tx - this.px, dy = ty - this.py, d = Math.hypot(dx, dy) || 1;
    const off = Math.abs(wrapA(Math.atan2(dy, dx) - this.aimA));
    // Anflug, nah dran abdrehen und neu anfliegen (Boss-Teile schon früher), weit weg volle Fahrt
    this.apBrk -= 1 / 60;
    // große Ziele (Boss) aus kurzer Entfernung beharken statt ständig abzudrehen
    if (best && d < (best.r >= 30 ? best.r + 45 : 70 + best.r * 2) && this.apBrk <= -0.6) this.apBrk = 0.6;
    if (this.apBrk > 0) {
      const a = Math.atan2(dy, dx) + Math.PI * 0.6 * this.seedDir;
      this.joy = { id: 99, ox: 0, oy: 0, kx: Math.cos(a), ky: Math.sin(a) };
    } else {
      const k = best ? (d < 260 ? 0.3 : off > 1.2 ? 0.5 : 1) : Math.min(1, d / 80);
      this.joy = { id: 99, ox: 0, oy: 0, kx: (dx / d) * k, ky: (dy / d) * k };
    }
    // Laserstrahl in Vorbereitung, der den Jäger trifft: quer dazu ausweichen
    for (const e of this.enemies) {
      if (!e.beamT || e.beamT <= (e.beamDur ?? LASER_FIRE)) continue;
      const c = Math.cos(e.beamA!), sn = Math.sin(e.beamA!);
      const along = (this.px - e.x) * c + (this.py - e.y) * sn, across = -(this.px - e.x) * sn + (this.py - e.y) * c;
      if (along > 0 && along < beamLen(e) && Math.abs(across) < 30) {
        const sgn = across >= 0 ? 1 : -1;
        this.joy = { id: 99, ox: 0, oy: 0, kx: -sn * sgn, ky: c * sgn };
        if (e.beamT < (e.beamDur ?? LASER_FIRE) + 0.25) this.doSpecial();
      }
    }
    this.fireId = best && off < 0.15 && d < this.reach - 15 ? 99 : null;
    if (this.enemies.filter((e) => Math.hypot(e.x - this.px, e.y - this.py) < 450).length >= 3) this.fireMissiles();
    if (this.eMissiles.some((m) => Math.hypot(m.x - this.px, m.y - this.py) < 60)) this.doSpecial();
    // Ausschlag als Schub verstehen: über den inneren Ring (nur drehen) hinaus abbilden
    if (this.joy) {
      const m = Math.hypot(this.joy.kx, this.joy.ky);
      if (m > 0.01) { const f = Math.min(1, TURN_ONLY + m * (1 - TURN_ONLY)) / m; this.joy.kx *= f; this.joy.ky *= f; }
    }
  }

  // ---------- Wellen ----------

  /** Gesamtstärke einer Welle (Punkte, die auf Gegner verteilt werden) */
  private waveBudget(i: number): number {
    const swarm = this.mutator?.id === 'swarm' ? 1.45 : 1;
    // mit einem starken Schiff schicken die Gegner mehr Schiffe
    // Einsätze: Konvoi mehr (die Gegner teilen sich auf), Nest weniger (es brütet selbst), Bergung und Flucht wachsen langsamer;
    // Überleben etwas mehr (alle Gegner gehen auf dich, du kannst frei ausweichen)
    const ms = { geleit: 1, konvoi: 1.45, station: 1.4, flucht: 1.1, bergung: 0.85, nest: 0.4, ueberfall: 0.8, ueberleben: 1.2, hive: 0.6 }[this.mission];
    const ii = this.mission === 'bergung' || this.mission === 'nest' || this.mission === 'ueberfall' ? Math.min(i, 3) * 0.8 : i;
    return (5 + ii * 3 + this.level * 1.6) * swarm * this.foeCount * ms * (this.mode === 'endless' ? 1 + i * 0.08 : 1);
  }

  /**
   * Anteil der Welle, der als eigener Schwarm kleiner Schiffe (Xenon N bzw. Piratenjäger) kommt: erst ab einem
   * stärkeren Schiff (dort wird die übrige Mischung schwerer), wächst langsam mit der Stärke, höchstens 55 %
   */
  private swarmShare(): number {
    // Kha'ak: Späher kommen immer in Clustern, auch gegen schwache Schiffe
    if (this.side === 'khaak') return clamp(0.3 + 0.05 * Math.log2(Math.max(1, this.power)), 0.3, 0.55);
    // Xenon: Schwärme von Anfang an (auch gegen schwache Schiffe), ihr Anteil wächst mit der Stufe
    if (this.side === 'xenon') return clamp(0.35 + 0.04 * (this.level - 1) + 0.05 * Math.log2(Math.max(1, this.power)), 0.35, 0.6);
    return this.power < 2.5 ? 0 : clamp(0.35 + 0.05 * Math.log2(this.power), 0.35, 0.55);
  }

  /** kleinster Gegner der Seite (Schwärme, Begleitschutz, Auffüllen) */
  private get smallKind(): EKind { return this.side === 'pirate' ? 'jaeger' : this.side === 'xenon' ? 'n' : 'ks'; }

  /** Kha'ak: zusätzliche Jäger für die Jäger-Cluster der Welle i (ein Teil des Schwarm-Anteils, ab Stärke 2,5) */
  jaegerSwarm(i: number): number {
    if (this.side !== 'khaak' || this.power < 2.5) return 0;
    return Math.min(21, Math.round((this.waveBudget(i) * this.swarmShare() * 0.7) / SPEC.kj.cost));
  }

  /** kleinster Schwarm: sechs Schiffe; Xenon je Stufe zwei mehr */
  private get minSwarm(): number { return this.side === 'xenon' ? 6 + 2 * (this.level - 1) : 6; }

  /** Schiffe in allen Schwärmen der Welle i zusammen (0 = keine), höchstens 40 */
  swarmSize(i: number): number {
    const share = this.swarmShare();
    if (!share) return 0;
    const small = this.smallKind;
    // Kha'ak ab Stärke 2,5: die Hälfte des Anteils geht an Jäger-Cluster (jaegerSwarm)
    const part = this.side === 'khaak' && this.power >= 2.5 ? 0.5 : 1;
    // Xenon: je Stufe ein Viertel mehr Schiffe in den Schwärmen
    const lv = this.side === 'xenon' ? 1 + 0.25 * (this.level - 1) : 1;
    return clamp(Math.round((this.waveBudget(i) * share * part * lv) / SPEC[small].cost), this.side === 'khaak' ? 4 : this.minSwarm, Math.round(40 * this.big));
  }

  /**
   * Schwärme der Welle i, die gleichzeitig aus verschiedenen Richtungen angreifen: je mindestens sechs Schiffe,
   * ab Stärke 4 bis zu zwei, ab Stärke 10 bis zu drei Schwärme
   */
  swarms(i: number): number[] {
    const total = this.swarmSize(i);
    if (!total) return [];
    // Xenon: ab Stufe 2 und 4 je ein Schwarm mehr
    const max = (this.power >= 10 ? 3 : this.power >= 4 ? 2 : 1) + (this.big > 1 ? 2 : 0) + (this.side === 'xenon' ? (this.level >= 2 ? 1 : 0) + (this.level >= 4 ? 1 : 0) : 0);
    if (this.side === 'khaak') return khaakClusters(total, max + 1, this.power >= 4);
    // Xenon: Stufe 1 ein Schwarm, Stufe 3 mindestens zwei, Stufe 5 drei – jeder mindestens so groß wie minSwarm
    const n = clamp(Math.max(Math.floor(total / this.minSwarm), this.side === 'xenon' ? 1 + Math.floor((this.level - 1) / 2) : 1), 1, max);
    const each = Math.max(this.minSwarm, Math.floor(total / n)), rest = Math.max(0, total - each * n);
    return Array.from({ length: n }, (_, k) => each + (k < rest ? 1 : 0));
  }

  private waveKinds(i: number): EKind[] {
    // Xenon: mit jeder Stufe 15 % mehr für die übrigen Schiffe (vor allem Korvetten und Fregatten), zusätzlich zu den Schwärmen
    let budget = this.waveBudget(i) * (1 - this.swarmShare()) * (this.side === 'xenon' ? 1 + 0.15 * (this.level - 1) : 1);
    const pool: EKind[] = this.side === 'pirate'
      ? (i === 0 ? ['jaeger'] : i === 1 ? ['jaeger', 'jaeger', 'rakete', 'schild'] : ['jaeger', 'jaeger', 'rakete', 'kanone', 'schild'])
      : this.side === 'xenon'
        ? (i === 0 ? ['n'] : i === 1 ? ['n', 'n', 'm', 'xs', ...(this.level >= 3 ? ['p'] as EKind[] : [])] : ['n', 'n', 'm', 'xs', 'p'])
        : (i === 0 ? ['kj'] : i === 1 ? ['kj', 'kj', 'ka'] : ['kj', 'kj', 'ka', 'kk']);
    // starke Schiffe: schwerere Mischung (mehr Kanonen-/Raketenboote, Xenon M bzw. Abfangjäger/Korvetten), ab der ersten Welle
    const heavy = this.side === 'pirate' ? (['kanone', 'rakete'] as EKind[]) : this.side === 'xenon' ? (['m', 'p'] as EKind[]) : (['ka', 'kk'] as EKind[]);
    // Kha'ak: dazu je Stufe zwei Jäger mehr – sie kommen dann in Clustern zu 9 oder 4 (mehrere gleichzeitig)
    for (let h = 0; h < Math.min(4, Math.floor((this.power - 1) / 2.5)); h++) pool.push(...heavy, ...(this.side === 'khaak' ? ['kj', 'kj'] as EKind[] : []));
    // Xenon: je Stufe über 1 mehr Korvetten (M) und Fregatten (P) ab der zweiten Welle – statt Xenon K mittendrin
    if (this.side === 'xenon' && i >= 1) for (let h = 1; h < this.level; h++) pool.push('m', 'p');
    const out: EKind[] = [];
    let shields = 0;
    while (budget > 0.9) {
      let k = pool[Math.floor(this.r() * pool.length)];
      if ((k === 'schild' || k === 'xs') && (shields >= 1 + Math.floor(i / 4) || out.length < 2)) k = this.smallKind;
      if (k === 'schild' || k === 'xs') shields++;
      out.push(k);
      budget -= SPEC[k].cost;
    }
    // nicht zu viele auf einmal: statt immer mehr kleiner Jäger lieber größere Schiffe
    const small = this.smallKind;
    while (out.length > 34) {
      const a = out.indexOf(small), b = out.indexOf(small, a + 1);
      if (a < 0 || b < 0) break;
      out.splice(b, 1);
      out[a] = heavy[Math.floor(this.r() * heavy.length)];
    }
    return out;
  }

  private spawnWave(): void {
    this.wave++;
    this.waveT = 0;
    this.reinforce = [];
    // Hive: keine Wellen – alles liegt im Schlauch bereit, Hinterhalte kommen unterwegs
    if (this.mission === 'hive') { if (this.wave === 0) this.spawnTube(); return; }
    this.eliteLeft = this.eliteRest = 0;
    // Endlos: Karte nach oben verschieben, wenn der Frachter oben ankommt
    if (this.mode === 'endless' && this.fY - LEG < MAP_PAD) this.shiftWorld(LEG * 3);
    // nächster Streckenabschnitt
    if (this.moving) this.fGoal = Math.max(MAP_PAD, this.fY - LEG);
    this.banner = this.bannerMax = 2.4;
    this.section = this.mode === 'endless' ? this.sectionPlan[this.wave % this.sectionPlan.length] : this.sectionPlan[this.wave] ?? 'none';
    // im Wrackfeld, am Nest und beim Überfall keine Felsen oder Minen (eigene Hindernisse genug)
    if ((this.mission === 'bergung' || this.mission === 'nest' || this.mission === 'ueberfall') && !fogTest()) this.section = 'none';
    if (this.mutator?.id === 'mines') this.section = 'mines';
    // Einsatzbeginn: Nest bzw. Piratenkonvoi erscheinen mit der ersten Welle
    if (this.wave === 0 && this.mission === 'nest') this.spawnNest();
    if (this.wave === 0 && this.side === 'khaak' && broodTest() && !this.schoolCfg) this.spawnBroodTest();
    if (this.wave === 0 && hegTest() && !this.schoolCfg) this.spawnHegTest();
    if (this.wave === 0 && this.mission === 'ueberfall') this.spawnConvoy();
    if (this.wave === 0 && (this.mission === 'bergung' || this.mission === 'flucht')) this.spawnMissionPlats();
    if (this.section === 'rocks') this.spawnRocks();
    if (this.section === 'mines') this.spawnMines();
    if (this.section === 'wracks') this.spawnCover();
    // die Anomalie hält nur ihre Welle: danach fällt sie in sich zusammen
    if (this.anomaly && this.section !== 'anomalie') this.anomaly.fade = Math.min(this.anomaly.fade, 2);
    if (this.section === 'anomalie') this.spawnAnomaly();
    const boss = this.isBossWave(this.wave);
    if (this.side === 'heg') this.hegWave(this.wave, boss);
    else if (boss) {
      this.spawnBoss();
      this.bannerText = 'BOSS';
      this.bannerSub = this.side === 'pirate' ? 'Piratenträger – erst die Schildgeneratoren' : this.side === 'xenon' ? 'Xenon K – erst Rechenkern und Schildknoten' : 'Kha’ak-Brutschiff – erst Schildkristalle und Brutkammern';
      this.spawnGroup(this.side === 'pirate' ? ['jaeger', 'jaeger'] : this.side === 'xenon' ? ['n', 'n', 'n'] : ['ks', 'ks', 'ks', 'ks', 'ks'], 1 + Math.floor(this.r() * 4), this.side === 'khaak');
    } else {
      // Gegner in zwei bis drei Gruppen aus verschiedenen Richtungen; die späteren kommen einige Sekunden danach
      let kinds = this.waveKinds(this.wave);
      // Kha'ak-Jäger fliegen in Clustern zu 9 oder 4 (größer nicht); je bis zu drei kommen gleichzeitig aus
      // verschiedenen Richtungen, die nächsten drei gut zehn Sekunden später
      const jCl = this.side === 'khaak' ? jaegerClusters(kinds.filter((k) => k === 'kj').length + this.jaegerSwarm(this.wave)) : [];
      if (jCl.length) {
        let drop = Math.max(0, jCl.reduce((a, b) => a + b, 0) - this.jaegerSwarm(this.wave));
        kinds = kinds.filter((k) => k !== 'kj' || drop-- <= 0);
        const jFirst = Math.floor(this.r() * 5);
        for (const [k, size] of jCl.entries()) this.reinforce.push({ t: 1 + Math.floor(k / 3) * 12 + (k % 3) * 0.5, kinds: new Array<EKind>(size).fill('kj'), from: (jFirst + (k % 3) * 2) % 5, swarm: true });
      }
      // Elite-Gegner: verteilt auf die Gruppen der Welle (Schwärme und Cluster bleiben gewöhnlich)
      // (bei den Kha'ak auch Jäger in ihren Clustern)
      this.eliteRest = kinds.filter((k) => ELITE_KINDS.has(k)).length + jCl.reduce((a, b) => a + b, 0);
      this.eliteLeft = Math.min(this.eliteRest, this.eliteCount(this.wave));
      const eliteN = this.eliteLeft;
      // starke Schiffe: mehr Gruppen (jede mit eigenen Anflügen), die von mehr Seiten kommen
      // Konvoi und Station: mindestens drei Gruppen aus verschiedenen Richtungen
      const groups = Math.min(this.big > 1 ? 10 : 6, Math.max(this.mission === 'konvoi' || this.mission === 'station' ? Math.min(3, kinds.length) : 1, (kinds.length >= 7 && this.wave >= 1 ? 3 : kinds.length >= 3 ? 2 : 1) + Math.max(0, Math.floor(Math.sqrt(this.power)) - 1)));
      const per = Math.ceil(kinds.length / groups);
      const first = Math.floor(this.r() * 5);
      for (let g = 0; g < groups; g++) {
        const part = kinds.slice(g * per, (g + 1) * per);
        if (!kinds.length) break;
        if (!part.length) continue;
        const from = (first + g * 2) % 5;
        if (g === 0) this.spawnGroup(part, from);
        // Konvoi: alle Gruppen fast gleichzeitig, jede auf einen anderen Frachter – man kann nicht überall sein
        // Großschiff: Gruppen dichter hintereinander – viele greifen zugleich an
        else this.reinforce.push({ t: this.mission === 'konvoi' ? 1.5 + g * 1.2 : (6 + g * (groups > 3 ? 3.5 : 5)) / (this.big > 1 ? 2 : 1) + this.r() * 3, kinds: part, from });
      }
      // Großziele mitten in der Welle (ab Fregatten-Stärke): eine kleinere Fregatte bzw. ein K-Segment mit Türmen
      // in Einsätzen ab Stufe 2 auch mit kleinem Schiff ab der zweiten Welle eines (sonst sähe man Fregatte, Piratenträger
      // und Xenon K dort nie)
      // – nie schon in der ersten Welle, die gehört dem Aufwärmen
      // Xenon: K nur in der letzten Welle (ab Stufe 4 auch einer in der mittleren) – dazwischen wachsen Korvetten,
      // Fregatten und Schwärme mit der Stufe
      if (this.wave === this.midBigWave) this.reinforce.push({ t: 10 + this.r() * 4, kinds: ['boss'], from: Math.floor(this.r() * 5), full: true });
      const bigs = this.wave < 1 || this.side === 'xenon' ? 0 : this.power >= 10 ? (this.wave >= 2 ? 2 : 1) : this.power >= 3.5 || (this.mission !== 'geleit' && this.level >= 2) ? 1 : 0;
      // in den Einsätzen gegen Piraten kommt statt der Fregatte manchmal der Piratenträger (ab Stufe 3 öfter)
      for (let b = 0; b < bigs; b++) this.reinforce.push({ t: 12 + b * 14 + this.r() * 4, kinds: ['boss'], from: Math.floor(this.r() * 5), carrier: this.side === 'pirate' && this.mission !== 'geleit' && this.r() < (this.level >= 3 ? 0.5 : 0.3) });
      // Schwärme kleiner Schiffe: kommen fast gleichzeitig (innerhalb von gut einer Sekunde) aus verschiedenen
      // Richtungen, kurz nach der ersten Gruppe – so steigt der Druck, statt dass sie nacheinander eintrudeln
      const swarms = this.swarms(this.wave), sw = swarms.reduce((a, b) => a + b, 0), swT = 3 + this.r() * 2;
      for (const [k, size] of swarms.entries()) this.reinforce.push({ t: swT + k * 0.6, kinds: new Array<EKind>(size).fill(this.smallKind), from: (first + 1 + k * 2) % 5, swarm: true });
      this.bannerText = this.mode === 'endless' || !this.counted ? `WELLE ${this.wave + 1}` : `WELLE ${this.wave + 1} VON ${this.nWaves}`;
      if (this.wave === 0 && this.place) this.bannerSub = `${this.place.name} · ${this.bannerSub}`;
      if (this.wave === 0 && this.mission === 'ueberfall') this.bannerText = 'PIRATENKONVOI';
      if (this.wave === 0 && this.mission === 'nest') this.bannerText = this.side === 'khaak' ? 'KHA’AK-NEST' : 'XENON-NEST';
      this.bannerSub = [...new Set(kinds.map((k) => SPEC[k].name))].join(' · ') + (jCl.length ? ` · Jäger-Cluster ${jCl.join(' + ')}` : '') + (sw ? this.side === 'khaak' ? ` · Späher-Cluster ${swarms.join(' + ')}` : ` · ${swarms.length > 1 ? `${swarms.length} Schwärme` : 'Schwarm'} aus ${sw} ${this.side === 'pirate' ? 'Jägern' : 'Xenon N'}` : '') + (this.section === 'rocks' ? ' · Asteroidenfeld' : this.section === 'mines' ? ' · Minenfeld' : this.section === 'wracks' ? ' · Wrackfeld (Deckung)' : this.section === 'anomalie' ? ' · Gravitationsanomalie' : this.fogged && this.wave === 0 ? ' · Nebelfeld' : '') + (eliteN ? ` · ${eliteN} Elite` : '');
    }
    if (this.wave > 0) { if (this.isBossWave(this.wave)) sfx.boss(); else sfx.alarm(); }
    // Nachschub vom Frachter nach jeder überstandenen Welle: ein Viertel des Raketenlagers
    if (this.wave > 0 && this.launchers.length && this.ammo < this.ammoMax) {
      const add = Math.min(this.ammoMax - this.ammo, Math.max(2, Math.round(this.ammoMax * 0.25)));
      this.ammo += add;
      this.floats.add(this.px, this.py - 56, `Nachschub: +${add} Raketen`, '#ffd27a', 13);
    }
    // Raketentürme: vier Salven je Turm nach jeder Welle
    if (this.wave > 0) { const add = this.refillTurrets(4); if (add) this.floats.add(this.px, this.py - 74, `Türme: +${add} Raketen`, '#ffd27a', 13); }
    // ohne Träger: Begleiter mit Werfern bekommen nach jeder Welle ebenfalls Nachschub
    if (this.wave > 0 && !this.ship.bays) for (const w of this.wings) if (w.mDef) w.ammo = Math.min(this.wingAmmo(w), w.ammo + Math.max(w.mDef.slots, Math.round(w.def.x4.missiles * 0.5)));
  }

  /**
   * Anflugpunkt weit draußen, von der Route des Frachters aus gesehen: 0 vorn, 1 vorn links, 2 vorn rechts,
   * 3 links, 4 rechts (selten auch von hinten)
   */
  /** weiteste Reichweite der eigenen Waffen (Bordkanonen, Türme, L-Türme) */
  private get ownReach(): number {
    let r = this.wpn.range;
    for (const t of this.pTur) r = Math.max(r, (t.w ?? this.tw).range * this.tRangeMul);
    if (this.pL.length && this.lt) r = Math.max(r, this.lt.range * this.tRangeMul);
    return r;
  }
  private farPoint(from: number): [number, number] {
    const dirs = [-Math.PI / 2, -Math.PI * 0.78, -Math.PI * 0.22, Math.PI, 0];
    let a = dirs[from % dirs.length] + (this.r() - 0.5) * 0.4;
    if (this.r() < 0.12) a = Math.PI / 2 + (this.r() - 0.5) * 0.8;
    // Station und Flucht: aus allen Richtungen gleich oft
    if (this.mission === 'station' || this.mission === 'flucht' || this.mission === 'ueberleben') a = (from / 5) * Math.PI * 2 + (this.r() - 0.5) * 0.9;
    // Nest: Verteidiger kommen aus dem Nest
    if (this.mission === 'nest') return [this.fX + (this.r() - 0.5) * 420, this.fY + 140 + this.r() * 160];
    // Überfall: Verstärkung aus dem Sprungtor oder von der Seite des Konvois
    if (this.mission === 'ueberfall') {
      if (from % 2 === 0) return [this.gateX + (this.r() - 0.5) * 260, this.gateCy + 90];
      const side = from % 4 === 1 ? -1 : 1;
      return [clamp(this.fX + side * (900 + this.r() * 200), 80, this.WW - 80), clamp(this.fY - 300 + (this.r() - 0.5) * 500, 80, this.WH - 80)];
    }
    // lange eigene Schiffe (Träger): Anflug von jenseits des eigenen Rumpfs
    const d = 1400 + this.r() * 300 + (this.mission === 'ueberleben' ? Math.max(0, this.ship.size * 0.5 - 150) : 0);
    return [clamp(this.fX + Math.cos(a) * d, 80, this.WW - 80), clamp(this.fY + Math.sin(a) * d, 80, this.WH - 80)];
  }

  /** Elite-Gegner je Welle: Stufe 1 ab der zweiten Welle einer, später und auf höheren Stufen mehr */
  eliteCount(wave: number): number {
    if (this.level <= 1 && wave === 0) return 0;
    return Math.min(6, Math.floor((this.level - 1) / 2) + (wave >= 1 ? 1 : 0) + (wave >= 3 ? 1 : 0) + (this.mode === 'endless' ? Math.floor(wave / 4) : 0));
  }

  /** Gegner zum Elite-Gegner machen; Kommandant nur in Gruppen mit Verbündeten */
  makeElite(e: Enemy, type?: Elite, groupSize = 3): void {
    let t = type ?? ELITE_IDS[Math.floor(this.r() * ELITE_IDS.length)];
    if (t === 'kommandant' && groupSize < 3 && !type) t = 'gepanzert';
    e.elite = t;
    if (t === 'gepanzert') e.sh = e.shMax = Math.max(e.shMax * 2, e.max * 0.6);
    else e.hp = e.max = e.max * 1.25;
  }

  private makeEnemy(kind: EKind, x: number, y: number): Enemy {
    const s = SPEC[kind];
    const { hp, sh } = enemyStats(kind, this.level, { extra: this.mode === 'endless' ? 1 + this.wave * 0.06 : 1, tune: this.tune });
    return { kind, x, y, vx: 0, vy: 0, hp, max: hp, sh, shMax: sh, shT: 9, shFlash: 0, cd: 1 + this.r() * 1.5, r: kind === 'turret' || kind === 'boss' ? s.r : s.r * enemyScale(kind, this.side), target: 'f', orbit: this.r() * Math.PI * 2, flash: 0, dir: this.r() < 0.5 ? 1 : -1, shielded: false, ang: -Math.PI / 2, inside: true };
  }

  /**
   * Formationsflug einer Jägergruppe (Keil): Führer (kleinster Platz) fliegt aufs Ziel, die anderen links und rechts
   * versetzt dahinter. Bricht auf bei 1000 Abstand zum Ziel, bei einem Treffer in der Gruppe oder nach 8 s – dann null
   * (geschlossen und geradlinig wären sie sonst zu leicht zu treffen).
   */
  private formationStep(e: Enemy, dt: number, d: number, dx: number, dy: number, speed: number): { want: number; sp: number; face: number } | null {
    const mates = this.enemies.filter((q) => q.grp === e.grp && q.form != null);
    e.formT = (e.formT ?? 0) + dt;
    const hit = mates.some((q) => q.hp < q.max || q.sh < q.shMax * 0.98);
    if (mates.length < 2 || d < 1000 || hit || e.formT > 8) { for (const q of mates) q.form = undefined; return null; }
    const lead = mates.reduce((a, q) => (q.form! < a.form! ? q : a));
    if (lead === e) { const a = Math.atan2(dy, dx); return { want: a, sp: speed, face: a }; }
    // Platz im Keil: 1 links, 2 rechts, 3 weiter links …; Abstand 60 seitlich, 55 nach hinten je Reihe
    const k = mates.filter((q) => q !== lead && q.form! < e.form!).length + 1;
    const row = Math.ceil(k / 2), side = k % 2 ? -1 : 1, f = lead.ang;
    const sx = lead.x - Math.sin(f) * side * row * 60 - Math.cos(f) * row * 55;
    const sy = lead.y + Math.cos(f) * side * row * 60 - Math.sin(f) * row * 55;
    const gx = sx - e.x, gy = sy - e.y, gd = Math.hypot(gx, gy);
    // Soll: Tempo und Kurs des Führers, dazu eine Korrektur zum Platz – so schießt keiner über seinen Platz hinaus
    const vx = Math.cos(f) * speed + gx * 1.6, vy = Math.sin(f) * speed + gy * 1.6;
    const want = Math.atan2(vy, vx);
    return { want, sp: clamp(Math.hypot(vx, vy), speed * 0.5, speed * 1.35), face: gd < 40 ? f : want };
  }

  private spawnGroup(list: EKind[], from: number, swarm = false): void {
    const [x0, y0] = this.farPoint(from);
    // Kha'ak-Schwärme fliegen als geschlossener Cluster
    if (swarm && this.side === 'khaak') { this.spawnCluster(list.length, x0, y0, list[0]); return; }
    const grp = ++this.grpN;
    // Konvoi: jede Gruppe sucht sich einen Frachter aus
    const live = this.liveWards;
    const wd = this.mission === 'konvoi' && live.length ? live[(this.grpN + Math.floor(this.r() * 2)) % live.length] : undefined;
    // Schwarm: lockere Wolke statt Ring, je größer, desto weiter gestreut
    const spread = swarm ? 40 + Math.sqrt(list.length) * 22 : 50;
    for (const [i, kind] of list.entries()) {
      const a = swarm ? this.r() * Math.PI * 2 : (i / list.length) * Math.PI * 2, rr = swarm ? spread * Math.sqrt(this.r()) : spread;
      const e = this.makeEnemy(kind, x0 + Math.cos(a) * rr, y0 + Math.sin(a) * rr);
      e.grp = grp;
      e.wd = wd;
      if (!swarm && this.eliteLeft > 0 && ELITE_KINDS.has(kind)) {
        if (this.r() < this.eliteLeft / Math.max(1, this.eliteRest)) { this.makeElite(e, undefined, list.length); this.eliteLeft--; }
        this.eliteRest--;
      }
      if (swarm) e.swarm = true;
      // Jägergruppen der Piraten und Xenon kommen in Keilformation (Platz in der Reihenfolge des Anflugs); die Kha'ak
      // fliegen ohnehin in ihren eigenen Clustern
      else if (this.side !== 'khaak' && FIGHTERS.has(kind) && list.filter((k) => FIGHTERS.has(k)).length >= 2) e.form = list.slice(0, i).filter((k) => FIGHTERS.has(k)).length;
      // Begleitschutz: kommt eine Gruppe mit Raketenboot, jagen bis zu zwei ihrer Jäger dich statt den Frachter
      if (this.wards.length && FIGHTERS.has(kind) && list.includes('rakete') && list.slice(0, i).filter((k) => FIGHTERS.has(k)).length < 2) { e.role = 'abfang'; e.target = 'p'; }
      // ohne Schutzziel (Überfall, Nest) geht es gleich auf dich
      if (!this.wards.length) e.target = 'p';
      e.ang = Math.atan2(this.fY - e.y, this.fX - e.x);
      this.enemies.push(e);
    }
  }

  /**
   * Kha'ak-Cluster aus n Schiffen (Späher 4, 9 oder 25, Jäger 4 oder 9): geschlossenes Dreieck mit der Spitze in
   * Flugrichtung, das als Ganzes auf das Ziel zufliegt; erst kurz davor (oder beim ersten Treffer) schwärmen alle aus
   */
  spawnCluster(n: number, x0: number, y0: number, kind: EKind = 'ks'): void {
    const id = ++this.grpN;
    const tA = Math.atan2(this.fY - y0, this.fX - x0);
    const lay = clusterLayout(n, CLUSTER_GAP[kind] ?? SPEC[kind].r * 2);
    this.clusters.set(id, { x: x0, y: y0, vx: 0, vy: 0, ang: tA, kind, mass: lay.mass });
    const c = Math.cos(tA + Math.PI / 2), sn = Math.sin(tA + Math.PI / 2);
    for (const p of lay.ships) {
      const e = this.makeEnemy(kind, x0 + p.x * c - p.y * sn, y0 + p.x * sn + p.y * c);
      e.cl = id; e.grp = id; e.swarm = true;
      if (kind !== 'ks' && this.eliteLeft > 0) {
        if (this.r() < this.eliteLeft / Math.max(1, this.eliteRest)) { this.makeElite(e, undefined, n); this.eliteLeft--; }
        this.eliteRest--;
      }
      if (!this.wards.length) e.target = 'p';
      e.slotX = p.x; e.slotY = p.y; e.slotFlip = p.flip;
      e.ang = p.flip ? wrapA(tA + Math.PI) : tA;
      this.enemies.push(e);
    }
  }

  /** Obergrenze der Gegner auf dem Feld (Großschiff: entsprechend mehr) */
  private get fieldCap(): number { return Math.round(56 * this.big); }

  /** Brut nur, solange nicht schon viele Späher unterwegs sind (sonst fluten Brutkammern das Feld) */
  private broodRoom(): boolean {
    return this.enemies.length < this.fieldCap + this.sysN && this.enemies.filter((q) => q.kind === 'ks').length < 8 * this.big;
  }

  /** Cluster bricht auf: alle Späher stieben nach außen auseinander und greifen einzeln an */
  private breakCluster(id: number): void {
    const c = this.clusters.get(id);
    if (!c) return;
    this.clusters.delete(id);
    // die Kristallmasse zwischen den Schiffen zerspringt
    const ca = Math.cos(c.ang + Math.PI / 2), sa = Math.sin(c.ang + Math.PI / 2);
    for (const tri of c.mass) {
      const mx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, my = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
      const wx = c.x + mx * ca - my * sa, wy = c.y + mx * sa + my * ca;
      this.fx.burst(wx, wy, '#6b3fa0', 3, 140, 1.4, 'chunk', 0.7);
      this.fx.burst(wx, wy, '#d9a6ff', 2, 180, 0.8, 'spark', 0.3);
    }
    if (c.mass.length) sfx.crack();
    for (const e of this.enemies) {
      if (e.cl !== id) continue;
      e.cl = undefined;
      e.slotFlip = undefined;
      const a = Math.hypot(e.slotX ?? 0, e.slotY ?? 0) > 1 ? Math.atan2(e.y - c.y, e.x - c.x) : c.ang;
      e.vx = c.vx + Math.cos(a) * 260; e.vy = c.vy + Math.sin(a) * 260;
      e.ang = a;
      e.brk = 0.5 + this.r() * 0.4; e.brkA = a;
      e.target = Math.hypot(this.px - e.x, this.py - e.y) < AGGRO * 1.3 ? 'p' : 'f';
      this.fx.add({ x: e.x, y: e.y, color: '#c77dff', size: 2, kind: 'ring', max: 0.3 });
    }
    sfx.phase(this.panAt(c.x));
  }

  /** Cluster bewegen: Mitte fliegt aufs Ziel (Jäger, wenn nah, sonst Frachter); kurz davor bricht er auf */
  private updateClusters(dt: number): void {
    for (const [id, c] of this.clusters) {
      if (!this.enemies.some((e) => e.cl === id)) { this.clusters.delete(id); continue; }
      const toP = Math.hypot(this.px - c.x, this.py - c.y);
      const cw = this.wardOf({ x: c.x, y: c.y });
      const onP = toP < AGGRO * 1.5 || !cw;
      const tx = onP || !cw ? this.px : this.wx(cw), ty = onP || !cw ? this.py : this.wy(cw);
      const d = Math.hypot(tx - c.x, ty - c.y);
      if (d < 380 && this.outcome !== 'player') { this.breakCluster(id); continue; }
      c.ang = turnTo(c.ang, Math.atan2(ty - c.y, tx - c.x), 1.2 * dt);
      const sp = SPEC[c.kind].speed * 0.62;
      c.vx += (Math.cos(c.ang) * sp - c.vx) * Math.min(1, dt * 2);
      c.vy += (Math.sin(c.ang) * sp - c.vy) * Math.min(1, dt * 2);
      c.x = clamp(c.x + c.vx * dt, 60, this.WW - 60);
      c.y = clamp(c.y + c.vy * dt, 60, this.WH - 60);
    }
  }

  /** Boss weit voraus auf der Route – oder als Großziel (mini) mitten in einer Welle aus einer Anflugrichtung */
  /**
   * Test „Brutschiff ab Welle 1“: ein Brutschiff liegt von Anfang an seitlich am Kartenrand, ein gutes Stück voraus,
   * und brütet sofort – man fliegt hin und sieht den Strom der Späher
   */
  private spawnBroodTest(): void {
    const i0 = this.enemies.length;
    this.spawnBoss(false);
    const b = this.enemies[i0];
    if (!b || b.kind !== 'boss') return;
    const m = 80 + b.r;
    b.x = clamp(this.fX + (this.r() < 0.5 ? -1 : 1) * 2400, m, this.WW - m);
    b.y = clamp(this.fY - 1400, m, this.WH - m);
    b.ang = Math.atan2(this.fY - b.y, this.fX - b.x);
    b.hold = true;
    this.bossT = -1;
    for (const t of this.enemies) if (t.parent === b && t.weapon === 'brut') t.cd = 0.5 + this.r();
    this.floats.add(this.px, this.py - 60, `Test: Brutschiff am Kartenrand (${b.x < this.fX ? 'links' : 'rechts'} voraus)`, '#d9a6ff', 15);
  }

  /**
   * Test der neuen Fraktion: Schiffe der Hegemonie tauchen voraus auf (außerhalb der eigenen Reichweite) und fliegen heran –
   * je nach Einstellung Jägerstaffel, Korvette, Fregatte, Zerstörer oder ein Verband (Zerstörer, Fregatte, zwei Korvetten
   * nebeneinander, dazu eine Staffel)
   */
  private spawnHegTest(): void {
    const mode = hegTestMode();
    const a = -Math.PI / 2 + (this.r() - 0.5) * 0.8;
    const list: [HegKind, number][] = mode === 'alle' ? [['z', 0], ['f', -1.3], ['k', 1.2], ['k', 1.8]] : [[mode === 'k' || mode === 'f' ? mode : 'z', 0]];
    if (mode === 'c') { this.spawnCarrier(); this.floats.add(this.px, this.py - 60, 'Test: Träger der Hegemonie (verborgen)', '#ffb3a0', 15); return; }
    if (mode === 'j' || mode === 'alle') this.spawnHegSquadron(mode === 'j' ? 10 : 6, Math.floor(this.r() * 5));
    if (mode !== 'j') for (const [kind, lat] of list) this.spawnHeg(kind, a, lat);
    const name = { j: 'Jägerstaffel', k: 'Korvette', f: 'Fregatte', z: 'Zerstörer', alle: 'Verband' }[mode || 'z'];
    this.floats.add(this.px, this.py - 60, `Test: ${name} der Hegemonie im Anflug`, '#ffb3a0', 15);
  }

  /**
   * Welle gegen die Hegemonie: Jägerstaffeln (6, 10, 15 im Dreieck; mit Stufe und Welle mehr und größer), ab Stufe 2
   * Korvetten, ab Stufe 3 Fregatten; in der Bosswelle der Zerstörer. Die erste Staffel sofort, der Rest gestaffelt aus
   * anderen Richtungen. Vorläufige Zusammenstellung.
   */
  private hegWave(i: number, boss: boolean): void {
    const L = this.level, late = this.mode === 'endless' ? Math.floor(i / 2) : i >= Math.max(2, this.nWaves - 2) ? 1 : 0;
    const strong = this.power >= 4 || this.big > 1 ? 1 : 0;
    const sqs: number[] = [[6], [6, 6], [10, 6], [15, 10], [15, 10, 6]][L - 1].slice();
    if (i >= 1 && L >= 2) sqs.push(6);
    if (late) sqs.push(L >= 4 ? 10 : 6);
    if (strong) sqs.push(10);
    if (this.mode === 'endless') for (let q = 0; q < Math.floor(i / 3); q++) sqs.push(HJ_SIZES[Math.min(2, q)]);
    // Wellen 1 und 2 auf Stufe 1: etwas leichter (Aufwärmen)
    if (L === 1 && i === 0) sqs.splice(1);
    // Bomberstaffeln auch ohne Träger (vom Kartenrand wie die Jäger), sobald es ein Ziel für Torpedos gibt (Frachter, Station,
    // eigenes Schiff ab M)
    const bombs: number[] = [];
    if (i >= 1 && (this.wards.length || this.ship.cls !== 'S')) {
      if (L >= 2 || i >= 2) bombs.push(L >= 3 && (strong || late) ? 6 : 3);
      if (L >= 5 && late) bombs.push(3);
    }
    const ships: HegKind[] = [];
    const corv = i < 1 ? 0 : Math.min(3, (L >= 2 ? 1 : 0) + (L >= 4 ? 1 : 0) + late + strong);
    for (let q = 0; q < corv; q++) ships.push('k');
    if (i >= 1 && (L >= 3 || strong)) ships.push('f');
    if (late && L >= 5) ships.push('f');
    if (boss) ships.push(L === 1 && this.ship.cls === 'S' ? 'f' : 'z');
    // Träger: ab der zweiten Welle mit einer gewissen Chance (höchstens einer je Runde) – verborgen, nicht angekündigt
    if (i >= 1 && !this.carrierSpawned && this.r() < CARRIER_CHANCE) this.spawnCarrier();
    const first = Math.floor(this.r() * 5);
    this.spawnHegSquadron(sqs[0], first);
    for (let q = 1; q < sqs.length; q++) this.reinforce.push({ t: 3 + q * 4 + this.r() * 2, kinds: ['jaeger'], from: (first + q * 2) % 5, hegSq: sqs[q] });
    for (const [q, n] of bombs.entries()) this.reinforce.push({ t: 5 + q * 6 + this.r() * 2, kinds: ['jaeger'], from: (first + 3 + q * 2) % 5, hegSq: n, hegBomb: true });
    for (const [q, k] of ships.entries()) this.reinforce.push({ t: (k === 'k' ? 6 : 10) + q * 5 + this.r() * 3, kinds: ['boss'], from: (first + 1 + q * 2) % 5, heg: k });
    this.bannerText = boss ? 'BOSS' : this.mode === 'endless' || !this.counted ? `WELLE ${i + 1}` : `WELLE ${i + 1} VON ${this.nWaves}`;
    const nk = ships.filter((k) => k === 'k').length, nf = ships.filter((k) => k === 'f').length;
    this.bannerSub = [`Jägerstaffel${sqs.length > 1 ? 'n' : ''} ${sqs.join(' + ')}`, bombs.length ? `Bomberstaffel${bombs.length > 1 ? 'n' : ''} ${bombs.join(' + ')}` : '', nk ? `${nk > 1 ? `${nk} Korvetten` : 'Korvette'}` : '', nf ? `${nf > 1 ? `${nf} Fregatten` : 'Fregatte'}` : '', ships.includes('z') ? 'Zerstörer – erst die Türme' : '']
      .filter(Boolean).join(' · ') + (this.section === 'rocks' ? ' · Asteroidenfeld' : this.section === 'mines' ? ' · Minenfeld' : this.section === 'wracks' ? ' · Wrackfeld (Deckung)' : this.section === 'anomalie' ? ' · Gravitationsanomalie' : this.fogged && i === 0 ? ' · Nebelfeld' : '');
    if (i === 0 && this.place) this.bannerSub = `${this.place.name} · ${this.bannerSub}`;
  }

  /**
   * Staffel der Hegemonie als Dreieck, Spitze zum Ziel. Jäger (6, 10, 15) oder Bomber (3, 6). from: Anflugrichtung wie bei
   * den Gruppen – oder eine Startbucht des Trägers (at: Ort und Startrichtung)
   */
  private spawnHegSquadron(n: number, from: number, o: { bomber?: boolean; carrier?: Enemy; at?: [number, number, number] } = {}): number {
    const [x0, y0] = o.at ?? this.farPoint(from);
    const id = ++this.sqN, m: Enemy[] = [];
    const a = o.at ? o.at[2] : Math.atan2(this.fY - y0, this.fX - x0), c = Math.cos(a), sn = Math.sin(a);
    const sc = sizeScale(), bomb = !!o.bomber;
    const r = bomb ? (sc === 'bisher' ? 14 : scaledLength(HB_LEN, sc) / (HB_SCALE * HB_FILL)) : sc === 'bisher' ? 10 : scaledLength(HJ_LEN, sc) / (HJ_SCALE * HJ_FILL);
    const gap = Math.max(bomb ? 60 : 46, r * 4.6);
    for (let i = 0; i < n; i++) {
      const { row, col } = sqSlot(i), lat = (col - row / 2) * gap, back = row * gap * 0.87;
      const e = this.makeEnemy('jaeger', x0 - c * back - sn * lat, y0 - sn * back + c * lat);
      e.model = bomb ? 'heg-b' : 'heg-j'; e.sq = id; e.r = r; e.ang = a; e.hjCd = this.r() * 0.3; e.hjSide = 0;
      if (bomb) { e.hp *= HB_HP; e.max *= HB_HP; e.sh *= HB_SH; e.shMax *= HB_SH; e.torps = HB_TORPS; }
      if (o.carrier) { e.carried = true; e.vx = c * SPEC.jaeger.speed; e.vy = sn * SPEC.jaeger.speed; }
      this.enemies.push(e);
      m.push(e);
    }
    this.hegSqs.set(id, { m, phase: 'run', t: 0, ex: 0, ey: 0, side: this.r() < 0.5 ? 1 : -1, n0: n, bomber: bomb, carrier: o.carrier });
    return id;
  }

  /** Ziel einer Staffel: dein Schiff, ein näherer Begleiter, in Schutzeinsätzen ihr Frachter (bis du ihr zu nahe kommst) */
  private hegSqTarget(lead: Enemy): { x: number; y: number; vx: number; vy: number } {
    const toP = Math.hypot(this.px - lead.x, this.py - lead.y), ew = this.wardOf(lead);
    if (ew && toP > AGGRO) return { x: this.wx(ew), y: this.wy(ew), vx: 0, vy: this.moving ? this.fVy : 0 };
    const w = this.wingFor(lead, toP);
    return w ? { x: w.x, y: w.y, vx: w.vx, vy: w.vy } : { x: this.px, y: this.py, vx: this.pvx, vy: this.pvy };
  }

  /** Ziel der Bomber: Frachter und Stationen, sonst dein Schiff ab Klasse M; gegen einen Jäger keines (null) */
  private hegBombTarget(lead: Enemy): { x: number; y: number; vx: number; vy: number; ward?: Ward } | null {
    const ew = this.wardOf(lead);
    if (ew) return { x: this.wx(ew), y: this.wy(ew), vx: 0, vy: this.moving ? this.fVy : 0, ward: ew };
    if (this.ship.cls === 'S' || this.outcome === 'player') return null;
    return { x: this.px, y: this.py, vx: this.pvx, vy: this.pvy };
  }

  /** nächste Bucht des Trägers (Weltlage und Richtung nach außen) */
  private carrierBay(c: Enemy, i: number): [number, number, number] {
    const S = HEG_SHIPS.c, k = (c.r * 4.7) / S.h, [ix, iy] = HEG_BAYS[i % HEG_BAYS.length];
    const ox = (ix - S.w / 2) * k, oy = (iy - S.h / 2) * k, a = c.ang + Math.PI / 2, cs = Math.cos(a), sn = Math.sin(a);
    // links liegende Buchten öffnen nach links (im Bild), rechte nach rechts
    return [c.x + ox * cs - oy * sn, c.y + ox * sn + oy * cs, c.ang + (ix < S.w / 2 ? -Math.PI / 2 : Math.PI / 2)];
  }

  /**
   * Hegemonie-Jäger und -Bomber: der Staffelführer fliegt die Angriffe, die anderen halten ihren Platz im Dreieck
   * (Geschwindigkeit des Führers plus Korrektur zum Platz); im Anflug drehen alle die Nase aufs Ziel und feuern gebündelt.
   * Bomber stoßen im Anflug je einen Torpedo aus und drehen ab. Auf dem Heimweg fliegt die Staffel zum Träger und landet.
   */
  private updateHegJ(e: Enemy, dt: number): void {
    const sq = e.sq != null ? this.hegSqs.get(e.sq) : undefined;
    const m = sq?.m.filter((q) => q.hp > 0 && this.enemies.includes(q)) ?? [e];
    if (sq) sq.m = m;
    const lead = m[0] ?? e, i = Math.max(0, m.indexOf(e)), bomb = e.model === 'heg-b';
    const carrier = sq?.carrier && this.enemies.includes(sq.carrier) ? sq.carrier : undefined;
    if (sq && sq.home && !carrier) sq.home = false;
    const home = !!sq?.home;
    const sp = SPEC.jaeger.speed * (bomb ? HB_SPEED : HJ_SPEED), turn = bomb ? HB_TURN : HJ_TURN;
    let bay: [number, number, number] | null = null;
    let T: { x: number; y: number; vx: number; vy: number; ward?: Ward } | null;
    if (home) { bay = this.carrierBay(carrier!, (e.sq ?? 0) % HEG_BAYS.length); T = { x: bay[0], y: bay[1], vx: 0, vy: 0 }; }
    else T = bomb ? this.hegBombTarget(lead) : this.hegSqTarget(lead);
    // Bomber ohne Ziel: zurück zum Träger, sonst in Wartestellung kreisen (auf den Spieler zu, ohne zu feuern)
    if (!T) {
      if (sq && carrier) { sq.home = true; return; }
      T = { x: this.px, y: this.py, vx: 0, vy: 0 };
    }
    const tdx = T.x - lead.x, tdy = T.y - lead.y, td = Math.hypot(tdx, tdy) || 1;
    if (e === lead) {
      const st = sq ?? { phase: 'run' as const, t: 0, ex: 0, ey: 0, side: 1 as const, n0: 1, fired: false };
      st.t += dt;
      let want: number;
      if (home) {
        want = Math.atan2(tdy, tdx);
        // gelandet: die ganze Staffel verschwindet in der Bucht
        if (td < Math.max(60, e.r * 4) && sq) { for (const q of m) this.enemies = this.enemies.filter((x) => x !== q); this.fx.add({ x: T.x, y: T.y, color: '#9fe8ff', size: 6, kind: 'ring', max: 0.4 }); sq.m = []; return; }
      } else if (st.phase === 'run') {
        const lt = td / (bomb ? TORP_V : HJ_V);
        want = Math.atan2(T.y + T.vy * lt - lead.y, T.x + T.vx * lt - lead.x);
        const armed = bomb && m.some((q) => (q.torps ?? 0) > 0);
        if (armed ? td < this.torpRange : td < HJ_BREAK) {
          // Bomber: alle stoßen ihren Torpedo aus (einer je Anflug), dann abdrehen; Jäger ziehen durch
          if (armed) { for (const q of m) this.dropTorpedo(q, T); st.phase = 'pass'; st.t = 0.3; }
          else { st.phase = 'pass'; st.t = 0; }
        }
      } else if (st.phase === 'pass') {
        want = bomb ? lead.ang + st.side * 1.2 : lead.ang;
        if (st.t > 0.6) {
          st.phase = 'extend'; st.t = 0; st.side = st.side === 1 ? -1 : 1;
          const a = lead.ang + st.side * 0.7, far = bomb ? this.torpRange + 700 : 850;
          st.ex = T.x + Math.cos(a) * far; st.ey = T.y + Math.sin(a) * far;
        }
      } else {
        want = Math.atan2(st.ey - lead.y, st.ex - lead.x);
        if (td > (bomb ? this.torpRange + 500 : 700) || st.t > (bomb ? 7 : 4.5)) { st.phase = 'run'; st.t = 0; }
      }
      // am Kartenrand umkehren
      if (e.x < 80 || e.x > this.WW - 80 || e.y < 80 || e.y > this.WH - 80) want = Math.atan2(this.WH / 2 - e.y, this.WW / 2 - e.x);
      // Landeanflug: kurz vor der Bucht langsamer und enger drehen
      const near = home ? clamp(td / 350, 0.3, 1) : 1;
      e.ang = wrapA(turnTo(e.ang, want, (turn * dt) / near));
      const k = Math.min(1, dt * (bomb ? 4 : 3));
      e.vx += (Math.cos(e.ang) * sp * near - e.vx) * k; e.vy += (Math.sin(e.ang) * sp * near - e.vy) * k;
    } else {
      // Platz im Dreieck hinter dem Führer
      const { row, col } = sqSlot(i), gap = Math.max(bomb ? 60 : 46, e.r * 4.6), f = lead.ang, c = Math.cos(f), sn = Math.sin(f);
      const lat = (col - row / 2) * gap, back = row * gap * 0.87;
      const gx = lead.x - c * back - sn * lat - e.x, gy = lead.y - sn * back + c * lat - e.y;
      let vx = lead.vx + gx * 2.2, vy = lead.vy + gy * 2.2;
      const v = Math.hypot(vx, vy), vm = sp * 1.45;
      if (v > vm) { vx *= vm / v; vy *= vm / v; }
      const k = Math.min(1, dt * 4);
      e.vx += (vx - e.vx) * k; e.vy += (vy - e.vy) * k;
      const run = sq?.phase === 'run' && !home, aim = Math.atan2(T.y - e.y, T.x - e.x);
      e.ang = wrapA(turnTo(e.ang, run && Math.abs(wrapA(aim - f)) < 0.7 ? aim : f, turn * 1.6 * dt));
    }
    e.x = clamp(e.x + e.vx * dt, 20, this.WW - 20);
    e.y = clamp(e.y + e.vy * dt, 20, this.WH - 20);
    // Feuer: nur im Anflug, alle gebündelt auf das Ziel der Staffel (Bomber: zwei leichte Bugkanonen)
    if (home) return;
    e.hjCd = (e.hjCd ?? 0) - dt;
    const dist = Math.hypot(T.x - e.x, T.y - e.y), lt = dist / HJ_V, range = bomb ? HB_GUN_RANGE : HJ_RANGE;
    const aimAt = Math.atan2(T.y + T.vy * lt - e.y, T.x + T.vx * lt - e.x);
    if ((sq?.phase ?? 'run') !== 'extend' && dist < range && Math.abs(wrapA(aimAt - e.ang)) < HJ_CONE && e.hjCd <= 0 && this.outcome !== 'player') {
      e.hjCd = Math.max(e.hjCd, -dt) + (bomb ? HB_GAP : HJ_GAP);
      const side = e.hjSide ?? 0;
      e.hjSide = 1 - side;
      const size = e.r * (bomb ? HB_SCALE : HJ_SCALE), a = e.ang, c = Math.cos(a), sn = Math.sin(a);
      const lat = (side ? 1 : -1) * (bomb ? HB_LAT : HJ_LAT) * size, fwd = (bomb ? HB_FWD : HJ_FWD) * size;
      this.enemyShot(e, a + (this.r() - 0.5) * 0.05, HJ_V, bomb ? HB_DMG : HJ_DMG, bomb ? '#ffb070' : '#ff4636', bomb ? 2 : 1.5, (range + 80) / HJ_V);
      const b = this.bullets[this.bullets.length - 1];
      b.x += c * fwd - sn * lat; b.y += sn * fwd + c * lat;
      b.vx += e.vx; b.vy += e.vy;
      if (this.r() < 0.5) this.fx.add({ x: b.x, y: b.y, color: '#ffb0a0', size: 3, max: 0.04 });
    }
  }

  /**
   * Torpedo zeichnen: beim Ausstoß unter dem Bomber (kleiner, dunkler, wird größer, als sänke er hinab), nach der Zündung in
   * voller Größe mit kompakter Cyan-Flamme am Heck
   */
  private drawTorpedo(ctx: CanvasRenderingContext2D, m: EMissile): void {
    const img = projectileSprite('heg-torpedo-ki'), L = this.torpLen, drop = m.drop != null && m.drop > 0;
    const f = drop ? 1 - m.drop! / TORP_DROP : 1, k = drop ? 0.7 + 0.3 * f : 1;
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate((m.ang ?? Math.atan2(m.vy, m.vx)) + Math.PI / 2);
    if (!drop) {
      // Antrieb: heller Kern, cyanfarbener Schein
      const fl = L * (0.28 + Math.random() * 0.12);
      const gr = ctx.createLinearGradient(0, L * 0.48, 0, L * 0.48 + fl);
      gr.addColorStop(0, 'rgba(230,252,255,0.95)'); gr.addColorStop(0.4, 'rgba(110,225,255,0.7)'); gr.addColorStop(1, 'rgba(60,160,255,0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(-L * 0.05, L * 0.47); ctx.lineTo(L * 0.05, L * 0.47); ctx.lineTo(0, L * 0.48 + fl); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = drop ? 0.55 + 0.45 * f : 1;
    if (img) { const sz = (L / 0.975) * k; ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz); }
    else { ctx.fillStyle = '#2a2d33'; ctx.fillRect(-L * 0.07 * k, -L * 0.5 * k, L * 0.14 * k, L * k); }
    ctx.restore();
  }

  /** Reichweite, aus der die Bomber ihre Torpedos ausstoßen (≈ 1,5 km: sie fliegen nicht in die Abwehr) */
  private get torpRange(): number { const sc = sizeScale(); return sc === 'bisher' ? 700 : scaledLength(TORP_RANGE_M, sc); }
  /** Trefferradius eines Torpedos für eigene Geschosse */
  private get torpR(): number { return Math.max(9, this.torpLen * 0.45); }
  private get torpLen(): number { const sc = sizeScale(); return sc === 'bisher' ? 16 : scaledLength(TORP_LEN, sc); }

  /** Bomber stößt einen Torpedo nach unten aus (unter dem Rumpf, in der Mitte der Ladeklappen); er zündet kurz darauf */
  private dropTorpedo(e: Enemy, T: { x: number; y: number; ward?: Ward }): void {
    if (!e.torps || e.torps <= 0) return;
    e.torps--;
    const size = e.r * HB_SCALE, c = Math.cos(e.ang), sn = Math.sin(e.ang), fwd = HB_BAY * size;
    this.eMissiles.push({ x: e.x + c * fwd, y: e.y + sn * fwd, vx: e.vx * 0.85, vy: e.vy * 0.85, hp: TORP_HP, life: TORP_DROP + 2 + (this.torpRange * 1.6) / TORP_V, target: T.ward ? 'f' : 'p', wd: T.ward, dmg: TORP_DMG * TORP_LEVEL[this.level - 1], torp: true, drop: TORP_DROP * (0.85 + this.r() * 0.3), ang: e.ang });
  }

  /**
   * Torpedo: nach dem Ausstoß treibt er kurz antriebslos mit (unter dem Bomber, kleiner und dunkler), dann zündet der Antrieb
   * (Blitz, Cyan-Flamme); er beschleunigt und lenkt träge auf sein Ziel – große Schiffe trifft er sicher, ein wendiges
   * Schiff kann ausweichen. Abschießbar. Schaden voll gegen Frachter, Stationen und L/XL, halb gegen M, wenig gegen Jäger.
   */
  private updateTorpedo(m: EMissile, tx: number, ty: number, mw: Ward | null, dt: number): void {
    m.life -= dt;
    if (m.drop != null && m.drop > 0) {
      m.drop -= dt;
      const k = Math.exp(-1.2 * dt);
      m.vx *= k; m.vy *= k;
      if (m.drop <= 0) {
        this.fx.add({ x: m.x, y: m.y, color: '#c8f6ff', size: 7, max: 0.08 });
        this.fx.add({ x: m.x, y: m.y, color: '#6fe0ff', size: 6, kind: 'ring', max: 0.25 });
        if (this.onScreen(m.x, m.y)) sfx.missile();
      }
    } else {
      const want = Math.atan2(ty - m.y, tx - m.x);
      m.ang = turnTo(m.ang ?? Math.atan2(m.vy, m.vx), want, TORP_TURN * dt);
      const v = Math.min(TORP_V, Math.hypot(m.vx, m.vy) + TORP_ACC * dt);
      m.vx = Math.cos(m.ang) * v; m.vy = Math.sin(m.ang) * v;
      if (Math.random() < 0.7) this.fx.add({ x: m.x - Math.cos(m.ang) * this.torpLen * 0.5, y: m.y - Math.sin(m.ang) * this.torpLen * 0.5, color: '#7fe8ff', size: 1.4, max: 0.35 });
    }
    m.x += m.vx * dt; m.y += m.vy * dt;
    if (this.cover.length && wreckAt(this.cover, m.x, m.y)) { m.life = 0; this.explode(m.x, m.y, '#ff8a5c', 0.8, false); return; }
    if (m.drop != null && m.drop > 0) return;
    const hw = this.wardAt(m.x, m.y, 4);
    if (hw) { this.hitWard(hw, m.dmg * this.enemyDmg * this.fScale, m.x, m.y); m.life = 0; this.explode(m.x, m.y, '#ffb070', 1.4, true); return; }
    if (this.onHull(m.x, m.y, 3)) { this.damagePlayer(m.dmg * this.enemyDmg * TORP_CLS[this.ship.cls], 1, [m.x, m.y]); m.life = 0; this.explode(m.x, m.y, '#ffb070', 1.4, true); return; }
    void mw;
    if (m.life <= 0) this.explode(m.x, m.y, '#ff8a5c', 0.6, false);
  }

  /**
   * Träger der Hegemonie: steht abseits am Kartenrand, verborgen, bis du ihn aufklärst (in Sicht- bzw. Waffenreichweite).
   * Staffelplätze: drei Jägerstaffeln und eine Bomberstaffel (ab L zwei) gleichzeitig. Eine Staffel, die auf ein Drittel
   * geschrumpft ist (Bomber auch ohne Torpedos), fliegt heim und wird nach CARRIER_REFIT s voll wieder gestartet; eine
   * vernichtete wird nach CARRIER_REBUILD s ersetzt. Fällt der Träger, gibt es keinen Ersatz; gestartete Schiffe kämpfen weiter.
   */
  private updateCarriers(dt: number): void {
    this.carriers = this.carriers.filter((c) => this.enemies.includes(c.e));
    for (const c of this.carriers) {
      const e = c.e;
      e.vx = 0; e.vy = 0;
      const noBay = !!e.cap && !this.enemies.some((q) => q.parent === e && q.sys === 'hangar');
      // Aufklärung: in Waffenreichweite (plus Abstand) oder im Bild; im Nebel nach der Sichtlogik
      if (e.unseen && (this.fog > 0.05 ? this.selfDist(e.x, e.y) < this.fogSee + e.r * 2 : Math.hypot(e.x - this.px, e.y - this.py) < this.ownReach + 600 + e.r * 2 || this.onScreen(e.x, e.y, e.r * 2))) {
        e.unseen = false;
        this.floats.add(this.px, this.py - 60, 'Träger der Hegemonie aufgeklärt!', '#ffb3a0', 15);
        sfx.alarm();
      }
      for (const s of c.slots) {
        const sq = s.sq != null ? this.hegSqs.get(s.sq) : undefined;
        if (s.state === 'out' || s.state === 'home') {
          const live = sq ? sq.m.filter((q) => this.enemies.includes(q)) : [];
          if (!live.length) {
            // gelandet (Staffel leer, aber heimgekehrt) oder vernichtet
            if (s.state === 'home' && sq?.home && sq.m.length === 0) { s.state = 'refit'; s.t = s.type === 'b' ? CARRIER_REARM : CARRIER_REFIT; }
            else { s.state = 'rebuild'; s.t = CARRIER_REBUILD; }
            if (s.sq != null) this.hegSqs.delete(s.sq);
            s.sq = undefined;
            continue;
          }
          if (s.state === 'out' && sq) {
            const empty = s.type === 'b' && live.every((q) => !q.torps);
            if (live.length <= sq.n0 / 3 || empty) { sq.home = true; s.state = 'home'; }
          }
          continue;
        }
        s.t -= dt;
        if (s.t > 0) continue;
        if (s.state !== 'ready') { s.state = 'ready'; s.t = 0; }
        // alle Hangars zerstört: kein Start mehr
        if (noBay) { s.t = 5; continue; }
        // Bomber nur, wenn es ein lohnendes Ziel gibt
        if (s.type === 'b' && !this.hegBombTarget(e)) { s.t = 2; continue; }
        while (e.cap?.dead.some((q) => q.d.bay === c.bay % HEG_BAYS.length)) c.bay++;
        const at = this.carrierBay(e, c.bay++);
        s.sq = this.spawnHegSquadron(this.carrierSqSize(s.type), 0, { bomber: s.type === 'b', carrier: e, at });
        s.state = 'out';
        // nächster Start frühestens kurz danach (die Buchten wechseln sich ab)
        for (const o of c.slots) if (o.state === 'ready' && o.t < 1.2) o.t = 1.2;
      }
    }
  }

  /** Größe einer Trägerstaffel: wächst mit Stufe, Welle und eigener Stärke */
  private carrierSqSize(type: 'j' | 'b'): number {
    const up = (this.wave >= 3 ? 1 : 0) + (this.power >= 4 || this.big > 1 ? 1 : 0) + (this.level >= 4 ? 1 : 0) + (this.level >= 2 ? 1 : 0);
    return type === 'b' ? (up >= 2 ? 6 : 3) : HJ_SIZES[Math.min(2, Math.floor(up / 1.5))];
  }

  /** Träger der Hegemonie: abseits am Kartenrand, weit weg vom Geschehen; verborgen, bis er aufgeklärt ist */
  private spawnCarrier(): void {
    this.carrierSpawned = true;
    const S = HEG_SHIPS.c, sc = sizeScale(), len = sc === 'bisher' ? 460 : scaledLength(S.len, sc);
    const size = (len * S.h) / S.hull, mgn = len * 0.6 + 200;
    // Eckpunkt bzw. Randmitte, die am weitesten vom Frachter (bzw. von dir) liegt
    const cand: [number, number][] = [[mgn, mgn], [this.WW - mgn, mgn], [mgn, this.WH - mgn], [this.WW - mgn, this.WH - mgn], [this.WW / 2, mgn], [mgn, this.WH / 2], [this.WW - mgn, this.WH / 2]];
    cand.sort((a, b) => Math.hypot(b[0] - this.fX, b[1] - this.fY) - Math.hypot(a[0] - this.fX, a[1] - this.fY));
    const [x, y] = cand[Math.floor(this.r() * 2)];
    const b = this.spawnHeg('c', Math.atan2(y - this.fY, x - this.fX), 0, [x, y]);
    b.unseen = true; b.hold = true;
    b.ang = Math.atan2(this.WH / 2 - y, this.WW / 2 - x);
    for (const t of this.enemies) if (t.parent === b) t.aimA = b.ang;
    void size;
    const slots: { type: 'j' | 'b'; state: 'ready'; t: number }[] = [];
    for (let q = 0; q < 3; q++) slots.push({ type: 'j', state: 'ready', t: 2 + q * 1.5 });
    slots.push({ type: 'b', state: 'ready', t: 6 });
    if (this.ship.cls === 'L' || this.ship.cls === 'XL') slots.push({ type: 'b', state: 'ready', t: 9 });
    this.carriers.push({ e: b, slots, bay: Math.floor(this.r() * 4) });
  }

  /** ein Schiff der Hegemonie mit allen Türmen auf seinen Sockeln; lat: Platz im Verband (seitlich versetzt) */
  private spawnHeg(kind: HegKind, a: number, lat: number, pos?: [number, number]): Enemy {
    const S = HEG_SHIPS[kind];
    const sc = sizeScale(), len = sc === 'bisher' ? 420 * (S.len / 950) : scaledLength(S.len, sc);
    const size = (len * S.h) / S.hull, k = size / S.h;
    const big = sc === 'bisher' ? 420 : scaledLength(950, sc);
    // Zerstörer weit draußen; Korvetten und Fregatten knapp außerhalb der eigenen Reichweite – sonst sucht man sie lange
    const dist = kind === 'z' ? Math.max(2200, big * 0.6 + this.ownReach + this.ship.size * 0.5 + 500) : Math.max(1300, len * 0.6 + this.ownReach + this.ship.size * 0.5 + 350), m = len * 0.6 + 500;
    const sx = -Math.sin(a) * lat * big * 0.35, sy = Math.cos(a) * lat * big * 0.35;
    const x = clamp(pos ? pos[0] : this.fX + Math.cos(a) * dist + sx, m, this.WW - m), y = clamp(pos ? pos[1] : this.fY + Math.sin(a) * dist + sy, m, this.WH - m);
    const b = this.makeEnemy('boss', x, y);
    b.model = S.model;
    b.mini = true;
    b.r = size / 4.7;
    b.ang = Math.atan2(this.fY - y, this.fX - x);
    const bs = enemyStats('boss', this.level, { tune: this.tune });
    b.hp = b.max = bs.hp * S.hp;
    b.sh = b.shMax = bs.sh * S.sh;
    b.bowCd = 1 + this.r();
    this.enemies.push(b);
    const at = (ix: number, iy: number, weapon: Enemy['weapon'], r: number) => {
      const ox = (ix - S.w / 2) * k, oy = (iy - S.h / 2) * k;
      const t = this.makeEnemy('turret', b.x + ox, b.y + oy);
      t.parent = b; t.ox = ox; t.oy = oy; t.weapon = weapon; t.r = r;
      this.enemies.push(t);
      return t;
    };
    // M-Zwillingsgeschütze: Drehsockel so groß wie der Sockel im Bild
    const tr = (sc === 'bisher' ? 18 * (S.mD / HEG_M_D) : scaledLength(S.mD, sc)) / 2;
    for (const [ix, iy] of S.M) at(ix, iy, 'splitter', tr).cd = 1 + this.r() * 2;
    // XL-Drillingstürme (vorn zuerst – der hintere liegt beim Zeichnen oben)
    const txl = (sc === 'bisher' ? 40 : scaledLength(XL_D, sc)) / 2;
    for (const [ix, iy] of S.XL) {
      const t = at(ix, iy, 'xl', txl);
      t.hp *= 15; t.max *= 15; t.sh *= 6; t.shMax *= 6;
      // Rohre ab Werk Richtung Bug, Ladung versetzt (nicht alle drei Türme zugleich)
      t.aimA = b.ang; t.xlCharge = 0.4 + this.r() * 0.5; t.xlFired = 0; t.xlFlash = [0, 0, 0];
    }
    // L-Zwillingskanonen
    const tl = (sc === 'bisher' ? 16 : scaledLength(LG_D, sc)) / 2;
    for (const [ix, iy] of S.L) {
      const t = at(ix, iy, 'lgun', tl);
      t.hp *= LG_HP; t.max *= LG_HP; t.sh *= LG_SH; t.shMax *= LG_SH;
      t.aimA = b.ang; t.lgSide = 0; t.lgFlash = [0, 0]; t.cd = this.r() * LG_GAP * 2;
    }
    // nur der Zerstörer ist geschützt, solange er Türme hat; Fregatte und Korvette sind direkt verwundbar
    // (die Korvette ist zu klein für einzelne Systeme)
    if (kind !== 'k') this.mountSystems(b, kind === 'z' ? 'heg' : kind === 'c' ? 'heg-c' : 'heg-f');
    b.shielded = b.cap ? this.capShield(b) : false;
    return b;
  }

  /**
   * Bugwaffen von Korvette (vier Geschütze, mittleres Tempo) und Fregatte (zwei L-Gatlings, Feuerstöße): fest nach vorn,
   * feuern, wenn das Ziel ungefähr voraus liegt und in Reichweite ist; aus den Mündungen im Bild
   */
  private hegBow(e: Enemy, dt: number, aimAt: number, d: number): void {
    const S = HEG_SHIPS[e.model === 'heg-f' ? 'f' : 'k'], bow = S.bow!;
    e.bowCd = (e.bowCd ?? 1) - dt;
    if (e.bowCd > 0) return;
    const sc = sizeScale(), range = sc === 'bisher' ? bow.range * 0.6 : scaledLength(bow.range, sc);
    const off = Math.abs(wrapA(aimAt - e.ang));
    if (d > range || off > bow.cone || this.outcome === 'player') { e.bowCd = 0.2; return; }
    const i = (e.bowI ?? 0) % bow.muz.length;
    e.bowI = i + 1;
    // Feuerstoß (Gatling): nach bow.burst Schuss eine Pause
    const shot = (e.bowN ?? 0) + 1;
    e.bowN = bow.burst && shot >= bow.burst ? 0 : shot;
    e.bowCd = bow.burst && shot >= bow.burst ? bow.pause : bow.gap;
    const size = e.r * 4.7, k = size / S.h, [ix, iy] = bow.muz[i];
    const ox = (ix - S.w / 2) * k, oy = (iy - S.h / 2) * k, ra = e.ang + Math.PI / 2, c = Math.cos(ra), sn = Math.sin(ra);
    // fest eingebaut: etwas Schwenk zum Ziel (60 % der Abweichung), sonst geradeaus
    this.enemyShot(e, wrapA(e.ang + wrapA(aimAt - e.ang) * 0.6) + (this.r() - 0.5) * bow.spread, bow.v, bow.dmg * this.capTurretDmg, bow.color, bow.w, (range + 60) / bow.v);
    const pb = this.bullets[this.bullets.length - 1];
    pb.x = e.x + ox * c - oy * sn; pb.y = e.y + ox * sn + oy * c;
    this.fx.add({ x: pb.x, y: pb.y, color: '#fff0c8', size: bow.flash, max: 0.05 });
    this.fx.add({ x: pb.x, y: pb.y, color: bow.color, size: bow.flash * 0.8, kind: 'fire', max: 0.1 });
  }

  private spawnBoss(mini = false, from = 0, carrier = false, side = false): void {
    // Piratenträger als Großziel (in Einsätzen): sieht aus und kämpft wie der Boss, zählt aber als Großziel
    const small = mini && !carrier;
    // X4-Größe: der Xenon K ist ein XL-Schiff (1,7 km), Fregatte und Brutschiff entsprechend; die Türme wachsen mit
    const k = enemyScale('boss', this.side, small);
    // side: weiteres volles Großkampfschiff aus einer anderen Richtung
    let [x, y] = mini || side ? this.farPoint(from) : [this.fX + (this.r() - 0.5) * 400, Math.max(120 + 34 * k, this.fY - 1100 - 34 * k * 1.5)];
    // Nest: nicht mitten in den Verteidigern am Nest, sondern ein Stück draußen auf einem Ring darum
    if (this.mission === 'nest') {
      const a = this.r() * Math.PI * 2, dist = 900 + 34 * k * 2;
      x = clamp(this.fX + Math.cos(a) * dist, 80 + 34 * k, this.WW - 80 - 34 * k); y = clamp(this.fY + Math.sin(a) * dist, 80 + 34 * k, this.WH - 80 - 34 * k);
    }
    // Großkampfschiff (Xenon K, Träger, Brutschiff): weit draußen auftauchen – das Rumpfende gut 1 500 vom Frachter –
    // und von dort auf Waffenreichweite heranfliegen
    // Abstand zum eigenen Schiff: außerhalb der eigenen Reichweite (samt halber Schiffslänge – der Raptor ist fast 4 km
    // lang), sonst beginnt der Kampf schon beim Auftauchen; Rand: so weit drinnen, dass man ganz um das Schiff fliegen
    // und jeden Turm erreichen kann
    if (this.mission !== 'nest') {
      const capital = 34 * k >= SPEC.boss.r * 2, a = Math.atan2(y - this.fY, x - this.fX);
      const dist = Math.max(capital ? 34 * k * 2.3 + 1500 : Math.hypot(x - this.fX, y - this.fY), this.ship.size * 0.5 + this.ownReach + 34 * k + 400);
      const m = 34 * k * (capital ? 2 : 1) + 500;
      x = clamp(this.fX + Math.cos(a) * dist, m, this.WW - m); y = clamp(this.fY + Math.sin(a) * dist, m, this.WH - m);
    }
    const b = this.makeEnemy('boss', x, y);
    b.ang = mini || side ? Math.atan2(this.fY - y, this.fX - x) : Math.PI / 2;
    const bs = enemyStats('boss', this.level, { mini, extra: this.mode === 'endless' ? 1 + this.wave * 0.05 : 1, tune: this.tune });
    b.hp = b.max = bs.hp;
    b.sh = b.shMax = bs.sh;
    b.r = 34 * k;
    b.mini = mini;
    b.carrier = carrier || undefined;
    // Kha'ak-Zerstörer: deutlich zäher als die übrigen Großziele (er trägt die langen Kyon-Strahlen)
    if (small && this.side === 'khaak') { b.hp *= 1.4; b.max *= 1.4; b.sh *= 1.4; b.shMax *= 1.4; }
    this.enemies.push(b);
    type Mount = [number, number, ('laser' | 'plasma' | 'brut' | 'm' | 'flak')?];
    const all: Mount[] = this.side === 'pirate' && !small
      // Piratenträger: Vierlings-Flak auf allen sechs Ringsockeln (auf Stufe 1 und 2 schwächer, siehe unten)
      ? PIRATE_CARRIER_MOUNTS
      : this.side === 'pirate'
      // auf den drei Sockeln im Bild der Fregatte (Flügelenden links/rechts, Heckmitte); ab Stufe 4 ein vierter auf dem Bug
      ? [[-53, 4], [54, 4], [0, 30], ...(this.level >= 4 ? [[0, -40] as [number, number]] : [])]
      : this.side === 'xenon'
        // Xenon K: 8 große L-Plasmatürme auf den Ringsockeln und 14 M-Türme (Laser-Repeater) auf den
        // kleinen Sockeln an den Plattenenden und auf dem Rückgrat
        ? XENON_K_MOUNTS
        // Kha'ak-Brutschiff: Kyon-Türme (Strahl wie der Xenon-Laser) auf den runden Sockeln links und rechts,
        // Brutkästen auf den beiden Brutkammern vorn
        : [[-47, -2, 'laser'], [47, -2, 'laser'], [-25, -27, 'brut'], [25, -27, 'brut']];
    // Großziel: nur die beiden Flügeltürme (Xenon K: wie der Boss je nach Stufe bewaffnet); Kha'ak-Zerstörer: Kyon-Türme
    // auf den Sockelpaaren an Bug und Heck
    // Alle Sockel sind besetzt – wo früher weniger Türme waren (niedrige Stufen, Großziele), sind sie schwächer: Hülle,
    // Feuerrate und Treffer je Schuss mal f (Anteil der früheren Turmzahl), damit die Stufe nicht schwerer wird.
    // Kha'ak-Zerstörer: je ein Kyon-Turm auf den vier Sockellöchern an Bug und Heck
    const ZERST: Mount[] = [[-7.7, -36.5, 'laser'], [7.7, -36.5, 'laser'], [-7.7, 31, 'laser'], [7.7, 31, 'laser']];
    const offs: Mount[] = small ? (this.side === 'khaak' ? ZERST : this.side === 'xenon' ? XENON_K_MOUNTS : all) : this.side === 'xenon' ? XENON_K_MOUNTS : all;
    const kf = this.kStrength();
    const strength = (weapon?: string): number => this.side === 'xenon' ? (weapon === 'm' ? kf.M : kf.L)
      : this.side === 'pirate' && !small ? (this.level >= 3 || this.big > 1 ? 1 : 4 / 6)
        : small && this.side === 'khaak' ? 0.9 : small && this.side === 'pirate' ? 2 / 3 : 1;
    for (const [ox, oy, weapon] of offs) {
      const t = this.makeEnemy('turret', b.x + ox * k, b.y + oy * k);
      t.parent = b; t.ox = ox * k; t.oy = oy * k; t.weapon = weapon;
      const f = strength(weapon);
      // auf den niedrigen Stufen etwas schwächer (gut halb so stark abgesenkt wie die frühere Turmzahl)
      const g = 0.35 + 0.65 * f;
      if (f < 1) { t.hp *= g; t.max *= g; t.sh *= g; t.shMax *= g; t.fireK = g; }
      // Xenon K: Turmgröße passend zu den Sockeln im Bild; M-Türme leichter
      if (this.side === 'xenon' || weapon === 'flak') {
        // (im alten Maßstab nicht kleiner als bisher, sonst wären sie kaum zu treffen)
        t.r = Math.max(weapon === 'm' ? 9 : 13, (weapon === 'm' ? 1.6 : 3) * k);
        if (weapon === 'm') { t.hp = t.max = t.max * 0.6; t.sh = t.shMax = t.shMax * 0.6; }
      } else if (small && this.side === 'khaak') t.r = Math.max(9, 5 * k);
      else t.r *= k;
      // Kha'ak: Kyon-Türme mit großer Reichweite; am Brutschiff doppelt stark, Brutkapseln deutlich zäher
      // (Stufe 1 und 2 als Einstieg etwas milder: Strahl ×1,5 und Reichweite wie beim Zerstörer, Kapseln ×1,6)
      const easy = this.level <= 2;
      if (this.side === 'khaak' && weapon === 'laser') { t.beamLen = small || easy ? KYON_LEN_Z : KYON_LEN_B; t.beamK = small ? 1 : easy ? 1.5 : KYON_BROOD_DMG; }
      if (this.side === 'khaak' && weapon === 'brut') { const q = easy ? 1.6 : BROOD_POD_HP; t.hp *= q; t.max *= q; t.sh *= q; t.shMax *= q; }
      // Xenon-Türme feuern versetzt; ab Stufe 4 schneller (statt eines fünften Turms)
      if (weapon) t.cd = weapon === 'brut' ? 2 + this.r() * 1.5 : 1.5 + this.r() * 2;
      this.enemies.push(t);
    }
    if (!mini) this.bossT = 0;
    // Rumpf von Anfang an geschützt, solange Türme stehen (sonst erst ab dem nächsten Takt – eine Salve im selben
    // Augenblick träfe den Kern ungeschützt)
    this.mountSystems(b, this.side === 'xenon' ? 'xenon' : this.side === 'khaak' ? (small ? 'khaak-z' : 'khaak-b') : small ? 'pirat-f' : 'pirat-t');
    b.shielded = this.enemies.some((q) => q.parent === b);
    // Piratenträger: startet von seiner Startbahn Jäger
    if (this.side === 'pirate' && !small) { b.launchT = 6; b.launched = 0; }
  }

  /**
   * Gegner schieben sich auseinander, statt übereinander zu liegen (z. B. wenn ein Großkampfschiff mitten in einer Gruppe
   * auftaucht): Abstand nach Bildgröße, der Kleinere weicht mehr aus; feste Ziele, Türme und Cluster bleiben, wo sie sind,
   * Jäger untereinander ebenso
   */
  private separateEnemies(dt: number): void {
    const list = this.enemies.filter((e) => !e.parent && !e.nest && !e.plat && !e.hive && e.cl == null);
    const k = Math.min(1, dt * 3);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      // Jäger untereinander nicht: sie fliegen ohnehin eigene Anflüge, Schwärme und Cluster sollen dicht bleiben
      if (FIGHTERS.has(a.kind) && FIGHTERS.has(b.kind)) continue;
      // Trägerstaffeln starten und landen in den Buchten ihres Trägers
      if ((a.model === 'heg-c' && b.carried) || (b.model === 'heg-c' && a.carried)) continue;
      const big = a.kind === 'boss' || b.kind === 'boss';
      const min = big ? Math.max(a.r, b.r) * 1.7 + Math.min(a.r, b.r) : (a.r + b.r) * 1.6;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= min) continue;
      const nx = d > 0.01 ? dx / d : Math.cos(i * 2.4), ny = d > 0.01 ? dy / d : Math.sin(i * 2.4);
      const ma = a.r * a.r, mb = b.r * b.r, push = (min - d) * k;
      const sa = mb / (ma + mb), sb = ma / (ma + mb);
      a.x = clamp(a.x - nx * push * sa, 20, this.WW - 20); a.y = clamp(a.y - ny * push * sa, 20, this.WH - 20);
      b.x = clamp(b.x + nx * push * sb, 20, this.WW - 20); b.y = clamp(b.y + ny * push * sb, 20, this.WH - 20);
    }
  }

  /** Reichweite der Bordwaffen eines Gegners (Bug), größere Schiffe etwas weiter */
  private gunRange(e: Enemy): number {
    return (e.kind === 'n' ? 210 : e.kind === 'ks' ? 320 : e.kind === 'boss' ? 480 : e.kind === 'rakete' ? 360 : e.kind === 'kj' || e.kind === 'ka' || e.kind === 'kk' ? KYON_LEN - 20 : 320) + Math.max(0, e.r - SPEC[e.kind].r);
  }

  /**
   * Abstand, den ein schweres Schiff (Kanonen-, Raketenboot, Korvette, Xenon P, Fregatte, Xenon K, Träger) zu seinem Ziel
   * hält: am Rand seiner Waffenreichweite – mit Türmen die der meisten Türme, sonst die Bordwaffen. Großkampfschiffe
   * bleiben so weit draußen, statt sich auf den Frachter zu schieben.
   */
  private standoff(e: Enemy): number {
    const rs = this.enemies.filter((q) => q.parent === e && q.weapon !== 'brut' && !q.sys).map((q) => this.turretRange(q)).sort((a, b) => a - b);
    if (!rs.length) return this.gunRange(e) * 0.85;
    // Reichweite der meisten Türme (Median) – die wenigen weit reichenden L-Türme würden das Schiff sonst ganz aus dem Bild
    // treiben; mindestens so weit, dass zwischen Rumpf und Ziel deutlich Platz bleibt
    return Math.max(rs[Math.floor(rs.length / 2)] * 0.85, e.r * 2.3 + 400);
  }

  /**
   * Reichweite eines Turms an einem Schiff: L-Türme (Plasma, Flak) mindestens eine Schiffslänge ihres Trägers – beim
   * Xenon K also rund 2 000 –, M-Türme gut ein Drittel davon, nie weniger als bisher
   */
  private turretRange(e: Enemy): number {
    const len = (e.parent?.r ?? 0) * 4.6;
    if (e.weapon === 'plasma') return Math.max(PLASMA_RANGE, len * 1.05 * RANGE_X);
    if (e.weapon === 'flak') return Math.max(TURRET_RANGE + 60, len * 1.05 * RANGE_X);
    // XL-Drillingsturm: etwa 1 km
    if (e.weapon === 'xl') { const sc = sizeScale(); return sc === 'bisher' ? PLASMA_RANGE * 1.4 : scaledLength(XL_RANGE_M, sc); }
    if (e.weapon === 'lgun') { const sc = sizeScale(); return sc === 'bisher' ? PLASMA_RANGE * 1.2 : scaledLength(LG_RANGE_M, sc); }
    // Zwillingsgeschütz: Abwehr gegen Jäger, etwas weiter als die übrigen M-Türme
    if (e.weapon === 'splitter') return Math.max(TURRET_RANGE + 80, len * 0.5 * RANGE_X);
    return Math.max(TURRET_RANGE, len * 0.4 * RANGE_X);
  }

  /** nächstgelegene gegnerische Hülle in Reichweite eines Turms: dein Schiff, ein Schutzziel oder ein fliegender Begleiter */
  private turretTarget(e: Enemy, range: number): [number, number] | null {
    let best: [number, number] | null = null, bd = range;
    const check = (x: number, y: number, hullR: number) => { const d = Math.hypot(x - e.x, y - e.y) - hullR; if (d < bd) { bd = d; best = [x, y]; } };
    const pg = this.ship.aspect ? null : this.hullGapAt(e.x, e.y);
    if (pg != null) { if (pg < bd) { bd = pg; best = [this.px, this.py]; } } else check(this.px, this.py, this.ship.aspect ? this.ship.size * 0.45 : this.ship.r);
    for (const w of this.liveWards) check(this.wx(w), this.wy(w), w.kind === 'station' ? this.stationR(w) : 40);
    for (const w of this.wings) if (w.state === 'fly') check(w.x, w.y, w.def.size * 0.4);
    // Fraktionen gegeneinander: auch die Hegemonie (der geschützte Rumpf erst, wenn seine Türme fallen)
    if (this.foesOn && !isHeg(e)) for (const q of this.enemies) if (isHeg(q) && !(q.kind === 'boss' && q.shielded)) check(q.x, q.y, q.r);
    return best;
  }

  /**
   * Ziele eines Hegemonie-Turms in Reichweite (Abstand bis zur Hülle): dein Schiff, fliegende Begleiter, Frachter und
   * Stationen (gelten als L), im Test „Fraktionen gegeneinander“ auch alle übrigen Gegner
   */
  private hegTargets(e: Enemy, range: number): HegTarget[] {
    const out: HegTarget[] = [];
    const add = (x: number, y: number, vx: number, vy: number, hull: number, r: number, cls: 'S' | 'M' | 'L' | 'XL', foe?: Enemy) => {
      const d = Math.hypot(x - e.x, y - e.y) - hull;
      if (d < range) out.push({ x, y, vx, vy, r, cls, d, foe });
    };
    if (this.outcome !== 'player') add(this.px, this.py, this.pvx, this.pvy, this.ship.size * 0.3, this.ship.size * 0.12, this.ship.cls);
    for (const w of this.wings) if (w.state === 'fly') add(w.x, w.y, w.vx, w.vy, w.def.size * 0.4, w.def.size * 0.12, w.def.cls);
    for (const w of this.liveWards) add(this.wx(w), this.wy(w), 0, 0, w.kind === 'station' ? this.stationR(w) : 40, w.kind === 'station' ? this.stationR(w) * 0.6 : 25, 'L');
    if (this.foesOn) for (const q of this.enemies) if (!isHeg(q) && !(q.kind === 'boss' && q.shielded) && !q.boje) add(q.x, q.y, q.vx, q.vy, q.r, q.r * 0.7, eCls(q), q);
    return out;
  }

  /** Bildname eines Gegners (wie beim Zeichnen) */
  private spriteKey(e: Enemy): string {
    if (e.sys) return 'system';
    const kh = this.side === 'khaak';
    if (e.model) return { heg: 'heg-zerstoerer', 'heg-f': 'heg-fregatte', 'heg-k': 'heg-korvette', 'heg-j': 'heg-jaeger', 'heg-b': 'heg-bomber', 'heg-c': 'heg-traeger' }[e.model];
    return e.weapon ? `turret-${e.weapon}` : e.kind === 'boss' && e.mini && !e.carrier && (kh || this.side === 'pirate') ? 'boss-mini' : e.kind;
  }

  /** halbe sichtbare Größe eines Gegners (Bild bzw. Zeichnung) */
  private visualR(e: Enemy): number {
    const spr = enemySprite(this.spriteKey(e), this.side === 'pirate' ? 'pirat' : this.side);
    return e.r * (spr?.scale ?? 3) * 0.5;
  }

  /** großes Schiff zerbricht: Bild bleibt kurz stehen, Explosionen laufen über den Rumpf, am Ende ein großer Feuerball */
  private startDying(e: Enemy, vis: number): void {
    this.dying.push({ e, vis, t: 0, max: e.cap ? 2.8 + Math.min(1.4, vis / 600) : 0.9 + Math.min(2.4, vis / 400), next: 0, key: this.spriteKey(e) });
    if (e.cap) this.capDoomed(e, vis);
    this.explode(e.x, e.y, SPEC[e.kind].color, 1, true, vis * 0.35, this.foeStyle(e));
  }

  /** Das eigene Schiff fällt: Es treibt einen Augenblick brennend weiter und zerbricht dann wie ein großer Gegner */
  private ownDeath(): void {
    this.explode(this.px, this.py, '#ffb070', 1.4);
    const spr = shipSprite(this.ship.sprite, this.ship.fallback), n = spr ? bildBreite(spr.img) : 0;
    if (!spr || !n || typeof document === 'undefined') return;
    const L = this.ship.size === 40 ? (shipArt() === 'ai' ? SPRITE_SIZE * 0.86 : SPRITE_SIZE) : this.ship.size, w = L * (this.ship.aspect ?? 1), size = Math.max(L, w), q = spr.img.naturalHeight / L, own = document.createElement('canvas');
    own.width = own.height = Math.ceil(size * q); const g = own.getContext('2d'); if (!g) return;
    g.imageSmoothingQuality = 'high'; g.drawImage(spr.img, ((size - w) / 2) * q, ((size - L) / 2) * q, w * q, L * q);
    const e = { ...this.makeEnemy('jaeger', this.px, this.py), vx: this.pvx * 0.6, vy: this.pvy * 0.6, ang: this.aimA, r: size } as Enemy;
    this.dying.push({ e, vis: size / 2, t: 0, max: 0.75 + Math.min(1.4, size / 500), next: 0, key: '', own });
  }

  /** Nach dem eigenen Ende bleibt die Welt nicht stehen: Gegner, Schüsse und Raketen fliegen geradeaus weiter, getroffen wird niemand mehr */
  private driftOn(dt: number): void {
    for (const e of this.enemies) if (!e.parent && !e.boje && !e.plat && !e.nest && !e.hive && !e.sleep) { e.x += e.vx * dt; e.y += e.vy * dt; }
    for (const e of this.enemies) if (e.parent) {
      const q = e.parent, a = q.ang + Math.PI / 2, c = Math.cos(a), sn = Math.sin(a);
      e.x = q.x + (e.ox ?? 0) * c - (e.oy ?? 0) * sn; e.y = q.y + (e.ox ?? 0) * sn + (e.oy ?? 0) * c;
    }
    const weiter = (o: { x: number; y: number; vx: number; vy: number; life: number }): boolean => {
      o.x += o.vx * dt; o.y += o.vy * dt; o.life -= dt;
      return o.life > 0 && !(this.cover.length && wreckAt(this.cover, o.x, o.y));
    };
    this.bullets = this.bullets.filter(weiter); this.eMissiles = this.eMissiles.filter(weiter); this.missiles = this.missiles.filter(weiter);
  }

  private updateDying(dt: number): void {
    for (const d of this.dying) {
      const e = d.e;
      d.t += dt;
      e.vx *= 1 - Math.min(1, dt * 0.8); e.vy *= 1 - Math.min(1, dt * 0.8);
      e.x += e.vx * dt; e.y += e.vy * dt;
      d.next -= dt;
      if (e.cap && d.t < d.max) { this.capDying(d, dt); continue; }
      if (!e.cap) { if (d.plan === undefined) d.plan = this.breakPlan(d); d.plan?.steps.shift()?.(); }
      if (d.next <= 0 && d.t < d.max) {
        d.next = 0.06 + Math.random() * (d.vis > 400 ? 0.12 : 0.2);
        // Punkt auf dem Rumpf (längs gestreckt), in Flugrichtung gedreht
        const u = (Math.random() - 0.5) * 1.6 * d.vis, v = (Math.random() - 0.5) * 0.7 * d.vis, c = Math.cos(e.ang), sn = Math.sin(e.ang);
        this.explode(e.x + u * c - v * sn, e.y + u * sn + v * c, Math.random() < 0.5 || d.own ? '#ffb070' : SPEC[e.kind].color, 0.8, Math.random() < 0.35, d.vis * (0.12 + Math.random() * 0.18), d.own ? 'std' : this.foeStyle(e));
      }
      if (d.t >= d.max) {
        // Schlussexplosion
        this.explode(e.x, e.y, d.own ? '#ffb070' : SPEC[e.kind].color, 4, true, d.vis * (d.own ? 1.5 : 1.15), d.own ? 'std' : this.foeStyle(e));
        this.fx.add({ x: e.x, y: e.y, color: '#fff2c8', size: d.vis * 0.7, kind: 'ring', max: 0.9 });
        if (e.cap) { this.releasePieces(d); this.shockwave(e, d.vis); } else d.plan?.launch();
        this.shake = Math.max(this.shake, Math.min(0.6, 0.2 + d.vis / 1500));
      }
    }
    this.dying = this.dying.filter((d) => d.t < d.max);
    // Bruchstücke treiben auseinander, drehen sich, verkohlen und ziehen Rauch und Glut hinter sich her
    for (const b of this.wreckBits) {
      b.t += dt;
      b.vx *= 1 - Math.min(1, dt * 0.5); b.vy *= 1 - Math.min(1, dt * 0.5);
      b.x += b.vx * dt; b.y += b.vy * dt; b.ang += b.vr * dt;
      const k = b.t / b.max;
      if (k < 0.7 && Math.random() < dt * 14) this.fx.add({ x: b.x, y: b.y, vx: b.vx * 0.1, vy: b.vy * 0.1, color: k < 0.3 ? '#5a4a3e' : '#3c3632', size: b.sz * (0.18 + Math.random() * 0.12), kind: 'smoke', solid: true, alpha: 0.7, max: 0.9 + Math.random() * 0.8, drag: 1 });
      if (k < 0.5 && Math.random() < dt * 10) this.fx.add({ x: b.x + (Math.random() - 0.5) * b.sz * 0.3, y: b.y + (Math.random() - 0.5) * b.sz * 0.3, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, color: Math.random() < 0.5 ? '#ffb050' : '#ff7a30', size: 1.4 + Math.random(), kind: 'ember', max: 0.6 + Math.random() * 0.7, drag: 1.5 });
    }
    this.wreckBits = this.wreckBits.filter((b) => b.t < b.max);
  }

  /**
   * Rumpf zerbricht im Moment der Schlussexplosion: das Schiffsbild wird entlang gezackter Bruchlinien (strahlenförmig
   * von einem Bruchpunkt aus) in Stücke zerteilt, die auseinandertreiben
   */
  private wreckBits: { body: HTMLCanvasElement; char: HTMLCanvasElement | null; glow: HTMLCanvasElement; bx: number; by: number; bw: number; bh: number; x: number; y: number; vx: number; vy: number; ang: number; vr: number; sz: number; t: number; max: number; seed: number }[] = [];
  /**
   * Der Bruch wird schon geplant, während das Schiff noch brennt: Fünf Stücke zu je drei großen Bildern auf einmal ließen das
   * Spiel genau im Moment der Explosion stocken. So entsteht je Bild nur eine Fläche (steps), launch setzt die Stücke frei.
   */
  private breakPlan(d: { e: Enemy; vis: number; key: string; own?: HTMLImageElement | HTMLCanvasElement }): { steps: (() => void)[]; launch: () => void } | null {
    const spr = d.own ? { img: d.own, scale: 1, oy: 0 } : enemySprite(d.key, this.side === 'pirate' ? 'pirat' : this.side);
    if (!spr || !bildBreite(spr.img) || typeof document === 'undefined') return null;
    const steps: (() => void)[] = [() => { charred(spr.img); }], launches: (() => void)[] = [];
    const e = d.e, size = e.r * spr.scale, h = size / 2, top = -h - spr.oy * size, bot = h - spr.oy * size, R = Math.random;
    const cx0 = (R() - 0.5) * size * 0.15, cy0 = (top + bot) / 2 + (R() - 0.5) * size * 0.15;
    const n = d.vis > 400 ? 6 : 5, step = (Math.PI * 2) / n, a0 = R() * step;
    const angs = Array.from({ length: n }, (_, i) => a0 + i * step + (R() - 0.5) * step * 0.6);
    // Strahl vom Bruchpunkt bis an den Bildrand
    const edge = (a: number): [number, number] => {
      const dx = Math.cos(a), dy = Math.sin(a);
      const tx = dx > 1e-6 ? (h - cx0) / dx : dx < -1e-6 ? (-h - cx0) / dx : Infinity;
      const ty = dy > 1e-6 ? (bot - cy0) / dy : dy < -1e-6 ? (top - cy0) / dy : Infinity;
      const t = Math.min(tx, ty);
      return [cx0 + dx * t, cy0 + dy * t];
    };
    const P = angs.map(edge);
    // gezackte Bruchlinie: ein versetzter Zwischenpunkt je Schnitt (von beiden Nachbarn geteilt, also lückenlos)
    const J = angs.map((a, i) => {
      const [px, py] = P[i], f = 0.35 + R() * 0.3, nx = -Math.sin(a), ny = Math.cos(a), o = (R() - 0.5) * size * 0.12;
      return [cx0 + (px - cx0) * f + nx * o, cy0 + (py - cy0) * f + ny * o] as [number, number];
    });
    const corners: [number, number][] = [[h, top], [h, bot], [-h, bot], [-h, top]];
    const angOf = ([x, y]: [number, number]) => Math.atan2(y - cy0, x - cx0);
    for (let i = 0; i < n; i++) {
      const lo = angs[i], hi = i + 1 < n ? angs[i + 1] : angs[0] + Math.PI * 2;
      // Ecken des Bilds zwischen den beiden Schnitten (Winkel in den Bereich lo … lo + 2π gebracht)
      const mid = corners
        .map((q) => { let a = angOf(q); while (a < lo) a += Math.PI * 2; while (a >= lo + Math.PI * 2) a -= Math.PI * 2; return [q, a] as const; })
        .filter(([, a]) => a < hi).sort((x, y) => x[1] - y[1]).map(([q]) => q);
      const poly: [number, number][] = [[cx0, cy0], J[i], P[i], ...mid, P[(i + 1) % n], J[(i + 1) % n]];
      const ox = poly.reduce((s2, q) => s2 + q[0], 0) / poly.length, oy = poly.reduce((s2, q) => s2 + q[1], 0) / poly.length;
      // einmal vorberechnet (volle Bildauflösung): Teilbild, verkohlte Fassung, Glut entlang der Bruchlinie
      const ps = bildBreite(spr.img) / size, pad = size * 0.03;
      const bx = Math.min(...poly.map((q) => q[0])) - pad, by = Math.min(...poly.map((q) => q[1])) - pad;
      const bw = Math.max(...poly.map((q) => q[0])) + pad - bx, bh = Math.max(...poly.map((q) => q[1])) + pad - by;
      const canvas = () => { const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.ceil(bw * ps)); cv.height = Math.max(1, Math.ceil(bh * ps)); const g = cv.getContext('2d')!; g.scale(ps, ps); g.translate(-bx, -by); return [cv, g] as const; };
      const piece = (src: HTMLImageElement | HTMLCanvasElement) => {
        const [cv, g] = canvas();
        g.beginPath(); poly.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.clip();
        g.drawImage(src, -size / 2, top, size, size);
        return cv;
      };
      let body: HTMLCanvasElement, char: HTMLCanvasElement | null = null, glow: HTMLCanvasElement;
      steps.push(() => { body = piece(e.cap?.sheet?.full ?? spr.img); }, () => { const ch = charred(spr.img); char = ch ? piece(ch) : null; }, () => {
      const [cv, gg] = canvas(); glow = cv;
      gg.lineCap = 'round'; gg.lineJoin = 'round';
      const cut: [number, number][] = [P[i], J[i], [cx0, cy0], J[(i + 1) % n], P[(i + 1) % n]];
      for (const [wdt, col] of [[0.06, 'rgba(255,110,30,0.45)'], [0.028, 'rgba(255,170,70,0.85)'], [0.01, 'rgba(255,240,200,1)']] as const) {
        gg.strokeStyle = col; gg.lineWidth = size * wdt;
        gg.beginPath(); cut.forEach(([x, y], k) => (k ? gg.lineTo(x, y) : gg.moveTo(x, y))); gg.stroke();
      }
      // nur wo Rumpf ist (nicht ins Leere hinaus)
      gg.setTransform(1, 0, 0, 1, 0, 0);
      gg.globalCompositeOperation = 'destination-in';
      gg.drawImage(body, 0, 0);
      });
      launches.push(() => {
        const A = e.ang + Math.PI / 2, c = Math.cos(A), sn = Math.sin(A), wx = e.x + ox * c - oy * sn, wy = e.y + ox * sn + oy * c;
        const dl = Math.hypot(wx - e.x, wy - e.y) || 1, v = d.vis * (0.25 + R() * 0.35);
        this.wreckBits.push({
          body, char, glow, bx: bx - ox, by: by - oy, bw, bh, x: wx, y: wy, vx: e.vx + ((wx - e.x) / dl) * v, vy: e.vy + ((wy - e.y) / dl) * v, ang: A, vr: (R() - 0.5) * 1.4,
          sz: size, t: 0, max: 1.8 + R() * 1.1, seed: R(),
        });
      });
    }
    return { steps, launch: () => { for (const f of steps.splice(0)) f(); for (const f of launches) f(); } };
  }

  private drawWreckBits(ctx: CanvasRenderingContext2D): void {
    for (const b of this.wreckBits) {
      const k = b.t / b.max;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.ang);
      // erst im Feuer und Rauch vergehen, nicht vorher
      const a = k < 0.6 ? 1 : Math.max(0, 1 - (k - 0.6) / 0.4);
      ctx.globalAlpha = a;
      ctx.drawImage(b.body, b.bx, b.by, b.bw, b.bh);
      if (b.char) { ctx.globalAlpha = a * Math.min(0.9, 0.3 + k * 0.6); ctx.drawImage(b.char, b.bx, b.by, b.bw, b.bh); }
      // glühende Bruchkanten: kühlen ab, flackern leicht
      const heat = Math.max(0, 1 - k * 1.5) ** 1.4 * (0.8 + 0.2 * Math.sin(b.t * 17 + b.seed * 40));
      if (heat > 0.02) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * heat; ctx.drawImage(b.glow, b.bx, b.by, b.bw, b.bh); }
      ctx.restore();
    }
  }


  private drawDying(ctx: CanvasRenderingContext2D): void {
    for (const d of this.dying) {
      const spr = d.own ? { img: d.own, scale: 1, oy: 0 } : enemySprite(d.key, this.side === 'pirate' ? 'pirat' : this.side);
      if (!spr) continue;
      const e = d.e, q = d.t / d.max, size = e.r * spr.scale;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.ang + Math.PI / 2);
      if (e.cap && !d.own) { this.drawCapDying(ctx, d, spr.img as HTMLImageElement, size, -size / 2 - spr.oy * size); ctx.restore(); continue; }
      // bleibt bis zur Schlussexplosion ganz sichtbar und verkohlt nach und nach; dann zerbricht er (Bruchstücke)
      ctx.drawImage(spr.img, -size / 2, -size / 2 - spr.oy * size, size, size);
      const ch = charred(spr.img);
      if (ch) { ctx.globalAlpha = Math.min(0.8, q * 0.9); ctx.drawImage(ch, -size / 2, -size / 2 - spr.oy * size, size, size); }
      ctx.restore();
    }
  }

  /** Xenon P: zwei M-Türme (Laser-Repeater) auf den Sockeln des Rückgrats */
  private armP(e: Enemy): void {
    e.armed = true;
    const k = e.r / SPEC.p.r;
    for (const [ox, oy] of XENON_P_MOUNTS) {
      const t = this.makeEnemy('turret', e.x, e.y);
      t.parent = e; t.ox = ox * k; t.oy = oy * k; t.weapon = 'm';
      t.r = Math.max(9, 1.4 * k);
      t.hp = t.max = t.max * 0.6; t.sh = t.shMax = t.shMax * 0.6;
      t.cd = 1 + this.r() * 2;
      this.enemies.push(t);
    }
  }

  // ---------- Großkampfschiffe: Schiffssysteme, Phasen, Schäden (Baupläne in capital.ts) ----------

  /** Schwerpunkt: auf dem Schiffsriss angetipptes System – Türme, Raketen und Staffel nehmen es zuerst */
  private sysMark: Enemy | null = null;
  /** auf dem Schiffsriss gezeigtes Schiff (das nächste); Zahl der Systeme im Feld (zählen nicht zur Feldobergrenze) */
  private capShown: Enemy | null = null;
  private sysN = 0;
  private slowT = 0;
  private endMin = 0;
  /** bis dahin (Spielzeit) treiben die Trümmer noch auseinander: solange keine Verbesserungskarten */
  private capRest = 0;
  /** Licht der Brände und des offenen Reaktors auf dem Rumpf: Welt x, y, Reichweite, Farbe, Stärke */
  private capLights: [number, number, number, string, number][] = [];

  /** Ansage in der Welt: auch weit herausgezoomt gut lesbar */
  private capSay(x: number, y: number, text: string, color: string, size: number): void { this.floats.add(x, y, text, color, size * clamp(0.9 / this.zoom, 1, 2.4)); }

  private capSize(b: Enemy): number { return b.r * b.cap!.def.scale; }
  private capLive(b: Enemy, kind: SysKind): Enemy[] { return this.enemies.filter((q) => q.parent === b && q.sys === kind); }
  /** alle Systeme dieser Art zerstört (und es gab welche) */
  private capLost(b: Enemy, kind: SysKind): boolean {
    return !!b.cap && b.cap.dead.some((q) => q.d.kind === kind) && !this.enemies.some((q) => q.parent === b && q.sys === kind);
  }
  /** Rumpf geschützt, solange ein Schildgenerator läuft */
  private capShield(b: Enemy): boolean { return this.enemies.some((q) => q.parent === b && q.sys === 'schild'); }
  /** Takt der Geschütze: ohne Brücke 40 % langsamer, bei offenem Reaktor (ab Stufe 2) 20 % hastiger */
  private capPace(b: Enemy): number { return b.cap ? (this.capLost(b, 'bruecke') ? 0.6 : 1) * (b.cap.coreOpen && this.level > 1 ? 1.2 : 1) : 1; }
  /** Schub: Anteil der laufenden Triebwerke */
  private capDrive(b: Enemy): number {
    const c = b.cap!, lost = c.dead.filter((q) => q.d.kind === 'antrieb').length;
    return lost >= c.engines ? 0 : 1 - 0.7 * (lost / c.engines);
  }
  /** Lage im Schiff (Bug oben) → Welt */
  private capAt(b: Enemy, ox: number, oy: number): [number, number] {
    const a = b.ang + Math.PI / 2, c = Math.cos(a), sn = Math.sin(a);
    return [b.x + ox * c - oy * sn, b.y + ox * sn + oy * c];
  }
  /** Rückgrat des Rumpfs in der Welt: Bug- und Heckpunkt */
  private spine(b: Enemy): [number, number, number, number] {
    const size = this.capSize(b), [y0, y1] = b.cap!.def.spine;
    return [...this.capAt(b, 0, (y0 - 0.5) * size), ...this.capAt(b, 0, (y1 - 0.5) * size)];
  }
  /** Trifft die Flugstrecke den Rumpf? (am Rückgrat; davor sitzende Teile sind damit von ihrer Seite aus zu erreichen) */
  private spineHit(b: Enemy, x0: number, y0: number, x1: number, y1: number): boolean {
    const size = this.capSize(b);
    if (segDist(x0, y0, x1, y1, b.x, b.y) > size * 0.55) return false;
    const [ax, ay, bx, by] = this.spine(b);
    return segSeg(x0, y0, x1, y1, ax, ay, bx, by) < Math.max(4, size * 0.012);
  }
  /** Strahl von (ox, oy) in Richtung (c, sn): Weg bis zum Rückgrat oder null */
  private spineAlong(b: Enemy, ox: number, oy: number, c: number, sn: number, max: number): number | null {
    const [ax, ay, bx, by] = this.spine(b), w = Math.max(4, this.capSize(b) * 0.012);
    const t1 = (ax - ox) * c + (ay - oy) * sn, s1 = -(ax - ox) * sn + (ay - oy) * c, t2 = (bx - ox) * c + (by - oy) * sn, s2 = -(bx - ox) * sn + (by - oy) * c;
    let t: number;
    if (s1 * s2 < 0) t = t1 + ((t2 - t1) * s1) / (s1 - s2);
    else if (Math.min(Math.abs(s1), Math.abs(s2)) < w) t = Math.abs(s1) < w && Math.abs(s2) < w ? Math.min(t1, t2) : Math.abs(s1) < w ? t1 : t2;
    else return null;
    return t >= 0 && t <= max ? t : null;
  }

  /** Systeme an ihre Stellen im Schiffsbild setzen; Rumpf zäher machen (der Kampf hat jetzt mehr Wege als „alles wegschießen“) */
  private mountSystems(b: Enemy, key: CapKey): void {
    const cap = (b.cap = newCapState(key));
    const guns = this.enemies.filter((q) => q.parent === b);
    // Stufe 1 und 2 als Einstieg etwas milder
    const E = (b.max + b.shMax + guns.reduce((a, q) => a + q.max + q.shMax, 0)) * [0.5, 0.6, 0.9, 1, 1][this.level - 1];
    const gens = cap.def.sys.filter((d) => d.kind === 'schild').length;
    b.hp = b.max = E * CAP_HP.hull;
    cap.shMax = b.shMax;
    for (const d of cap.def.sys) this.addSystem(b, d, E * (d.kind === 'schild' ? CAP_HP.gens / gens : CAP_HP[d.kind as 'bruecke' | 'antrieb' | 'hangar']));
  }
  private addSystem(b: Enemy, d: SysDef, hp: number): Enemy {
    const size = this.capSize(b), [ox, oy] = sysPos(d, size), [x, y] = this.capAt(b, ox, oy);
    const q = this.makeEnemy('turret', x, y);
    q.parent = b; q.ox = ox; q.oy = oy; q.sys = d.kind; q.sd = d;
    q.r = Math.max(9, d.r * size);
    q.hp = q.max = hp * 0.75; q.sh = q.shMax = hp * 0.25;
    this.enemies.push(q);
    return q;
  }

  /** Teil gesprengt: es reißt den Rumpf mit auf, brennt aus – und je nach System fällt etwas aus */
  private capPartLost(b: Enemy, e: Enemy): void {
    const cap = b.cap!, size = this.capSize(b);
    b.hp = Math.max(Math.min(b.hp, b.max * 0.04), b.hp - TEAR * (e.max + e.shMax) * (e.reboot ? 0.3 : 1));
    b.flash = 0.08;
    const big = Math.max(e.r, size * 0.012);
    this.scarAt(b, e.ox!, e.oy!, Math.min(0.045, (big / size) * 1.1));
    cap.fires.push({ ox: e.ox!, oy: e.oy!, s: big, t: 0, max: e.sys ? 1e9 : 9 + Math.random() * 6 });
    if (e === this.sysMark) this.sysMark = null;
    if (!e.sys || !e.sd) return;
    const kind = e.sys, name = cap.def.names[kind] ?? '', left = this.capLive(b, kind).length;
    cap.dead.push({ d: e.sd, t: 0, rebooted: e.reboot });
    this.explode(e.x, e.y, SYS_COLOR[kind], 1.8, true, e.r * 3.2, this.foeStyle(b));
    this.fx.add({ x: e.x, y: e.y, color: SYS_COLOR[kind], size: e.r * 0.9, kind: 'ring', max: 0.6 });
    this.shake = Math.max(this.shake, 0.18);
    const say = (text: string, col = '#ffd27a') => this.capSay(e.x, e.y - e.r - 24, text, col, 15);
    if (kind === 'schild') {
      if (left) say(`${name} zerstört – noch ${left}`, '#9fe6ff'); else this.shieldFall(b);
    } else if (kind === 'bruecke') {
      say(this.side === 'xenon' ? 'Rechenkern zerstört – es startet nichts mehr neu' : `${name} zerstört – Geschütze ohne Feuerleitung`);
    } else if (kind === 'antrieb') {
      say(left ? `${name} zerstört` : 'Antrieb tot – das Schiff treibt', '#ffb070');
    } else if (kind === 'hangar') say(left ? `${name} zerstört – noch ${left}` : 'Kein Jäger startet mehr', '#8ff0b8');
    // Schwerpunkt springt aufs nächste gleichartige System (danach auf nichts: dann wieder nach Befehl)
    if (!this.sysMark && this.markBoss === b) this.markSystem(this.capLive(b, kind)[0] ?? null, false);
  }

  /** letzter Schildgenerator weg: der Rumpfschild bricht zusammen */
  private shieldFall(b: Enemy): void {
    const cap = b.cap!;
    cap.downT = 0;
    b.shielded = false;
    b.sh = 0; b.shMax = 0;
    this.sayPhase(this.side === 'khaak' ? 'SCHILDKRISTALLE GEBROCHEN' : 'SCHILDE GEFALLEN', `Der Rumpf ${cap.def.gen} ist offen`);
    sfx.thunder();
    this.shake = Math.max(this.shake, 0.3);
    const [ax, ay, bx, by] = this.spine(b), R = this.visualR(b);
    for (let i = 0; i <= 6; i++) this.fx.burst(ax + ((bx - ax) * i) / 6, ay + ((by - ay) * i) / 6, '#bfeaff', 8, R * 1.1, 1.6, 'spark', 0.7);
    this.fx.add({ x: b.x, y: b.y, color: '#8fdcff', size: R * 0.22, kind: 'ring', max: 0.9 });
    this.capReact(b);
  }
  private sayPhase(text: string, sub: string): void {
    this.banner = this.bannerMax = 2.6;
    this.bannerText = text;
    this.bannerSub = sub;
  }

  /** Gegenwehr beim Schildfall und beim offenen Reaktor – je Fraktion anders */
  private capReact(b: Enemy): void {
    // Einstieg: auf Stufe 1 nur beim Schildfall, nicht noch einmal beim Reaktor
    if (this.level === 1 && b.cap!.coreOpen) return;
    const say = (text: string) => this.capSay(b.x, b.y, text, '#ff9aa4', 16);
    if (this.side === 'khaak' && !b.model) {
      if (this.broodRoom()) for (let k = 0; k < (this.level >= 3 ? 2 : 1); k++) { const a = b.ang + (k ? Math.PI : 0); this.spawnCluster(4, b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r); }
      say('Der Schwarm antwortet');
      return;
    }
    if (this.side === 'pirate' && !b.model) {
      if (b.launchT != null && !this.capLost(b, 'hangar')) { b.launched = Math.max(0, (b.launched ?? 0) - 2); b.launchT = 0; say('Alarmstart!'); }
      else {
        // über Bord damit: Minen rund ums Heck
        const n = 5 + this.level;
        for (let k = 0; k < n; k++) {
          const a = b.ang + Math.PI + (k / (n - 1) - 0.5) * 2.6, d = this.visualR(b) * 0.7;
          this.mines.push({ x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d, vx: Math.cos(a) * 34, vy: Math.sin(a) * 34, armed: -1, hp: 6 });
        }
        say('Sie werfen Minen!');
      }
      return;
    }
    // Xenon und Hegemonie: alle Geschütze laden gleichzeitig – eine angekündigte Breitseite
    for (const q of this.enemies) {
      if (q.parent !== b || q.sys || !q.weapon) continue;
      if (q.weapon === 'xl') { q.xlCharge = Math.max(q.xlCharge ?? 0, 0.85); continue; }
      q.cd = 1.1;
      if (q.weapon === 'plasma' || q.weapon === 'lgun') this.fx.add({ x: q.x, y: q.y, color: b.model ? '#9fd0ff' : '#ff6a3d', size: q.r * 0.6, kind: 'ring', max: 1 });
    }
    if (this.enemies.some((q) => q.parent === b && !q.sys)) say('Achtung, Breitseite!');
  }

  /** je Takt: Phasen, Neustart beim Xenon, Brände, Anzeigeziel */
  private updateCapitals(dt: number): void {
    this.capLights.length = 0;
    this.sysN = 0;
    let near: Enemy | null = null, nd = Infinity;
    if (this.sysMark && !this.enemies.includes(this.sysMark)) this.sysMark = null;
    for (const b of [...this.enemies]) {
      if (b.sys) this.sysN++;
      const cap = b.cap;
      if (!cap) continue;
      const size = this.capSize(b), d = Math.hypot(b.x - this.px, b.y - this.py);
      if (!b.unseen && d < 1500 + size && d < nd && this.seen(b.x, b.y, size * 0.5)) { nd = d; near = b; }
      cap.ripple = Math.max(0, cap.ripple - dt * 3);
      for (const h of cap.hits) h.t += dt;
      cap.hits = cap.hits.filter((h) => h.t < 0.7);
      if (cap.downT >= 0) cap.downT += dt;
      for (const q of cap.dead) q.t += dt;
      if (this.capDrive(b) === 0) b.ang = wrapA(b.ang + 0.02 * b.dir * dt);
      // Reaktor
      if (!cap.coreOpen && !b.shielded && b.hp < b.max * CORE_AT) this.openCore(b);
      if (cap.coreOpen) for (const q of this.enemies) if (q.parent === b && q.sys === 'kern') { q.max = b.max / CORE_K; q.hp = b.hp / CORE_K; q.sh = b.sh; q.shMax = b.shMax; }
      // Xenon: der Rechenkern startet zerstörte Schildknoten einmal neu
      if (cap.key === 'xenon' && !cap.coreOpen && !this.capLost(b, 'bruecke')) for (const q of cap.dead) if (q.d.kind === 'schild' && !q.rebooted && q.t > REBOOT) this.rebootShield(b, q);
      this.capBurn(b, dt);
    }
    this.capShown = near;
  }

  private rebootShield(b: Enemy, q: CapState['dead'][number]): void {
    const cap = b.cap!, first = cap.downT >= 0;
    cap.dead = cap.dead.filter((o) => o !== q);
    const [ox, oy] = sysPos(q.d, this.capSize(b));
    cap.fires = cap.fires.filter((f) => Math.hypot(f.ox - ox, f.oy - oy) > 1);
    const s = this.addSystem(b, q.d, (b.max / CAP_HP.hull) * (CAP_HP.gens / 2) * 0.5);
    s.reboot = true;
    if (first) { cap.downT = -1; b.shMax = cap.shMax * 0.5; b.sh = 0; b.shielded = true; cap.ripple = 1; }
    this.fx.add({ x: s.x, y: s.y, color: '#8fdcff', size: s.r, kind: 'ring', max: 0.8 });
    this.capSay(s.x, s.y - s.r - 24, first ? 'Schild wieder oben – der Rechenkern repariert!' : 'Schildknoten startet neu – der Rechenkern repariert!', '#ff9aa4', 15);
    sfx.alarm();
  }

  private openCore(b: Enemy): void {
    const cap = b.cap!;
    cap.coreOpen = true;
    const q = this.addSystem(b, cap.def.core, 1);
    this.explode(q.x, q.y, '#ffb070', 2, true, q.r * 3.5, this.foeStyle(b));
    this.scarAt(b, q.ox!, q.oy!, cap.def.core.r * 1.15);
    this.sayPhase(this.side === 'khaak' ? 'HERZKRISTALL FREIGELEGT' : 'REAKTOR OFFEN', 'Treffer dort zählen doppelt');
    this.shake = Math.max(this.shake, 0.3);
    if (this.markBoss === b) this.markSystem(q, false);
    this.capReact(b);
  }

  /** Brandherde auf dem Rumpf: Feuer, Rauch und Glut als Teilchen, ihr Licht fällt auf das Schiff */
  private capBurn(b: Enemy, dt: number): void {
    const cap = b.cap!, st = EXPL[this.foeStyle(b)], R = Math.random;
    for (const h of cap.hot) h.t += dt;
    cap.hot = cap.hot.filter((h) => h.t < h.max);
    for (const f of cap.fires) f.t += dt;
    cap.fires = cap.fires.filter((f) => f.t < f.max);
    const core = cap.coreOpen ? this.enemies.find((q) => q.parent === b && q.sys === 'kern') : undefined;
    if (core && this.onScreen(core.x, core.y, 200)) {
      const pu = 0.75 + 0.25 * Math.sin(this.time * 9);
      this.capLights.push([core.x, core.y, core.r * 9, st.fire, 0.75 * pu]);
      if (R() < dt * 26) { const a = R() * Math.PI * 2, v = core.r * (1.5 + R() * 3); this.fx.add({ x: core.x, y: core.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: R() < 0.5 ? st.spark : st.fire, size: 1.6 + R() * 1.4, kind: 'spark', max: 0.35 + R() * 0.3, drag: 2 }); }
      if (R() < dt * 10) this.fx.add({ x: core.x, y: core.y, vx: b.vx, vy: b.vy, color: st.fire, size: core.r * (0.8 + R() * 0.5), kind: 'fire', max: 0.4 });
    }
    const hurt = 1 - b.hp / b.max;
    for (const f of cap.fires) {
      const [x, y] = this.capAt(b, f.ox, f.oy);
      if (!this.onScreen(x, y, 160)) continue;
      // erst lodernd, dann ein kleinerer Dauerbrand; je schwerer das Schiff beschädigt ist, desto kräftiger
      const k = f.t < 6 ? 1 : 0.45 + 0.4 * hurt, s = f.s * (0.7 + 0.5 * k);
      const side = R() * 2 - 1, back = b.ang + Math.PI + side * 0.6;
      this.capLights.push([x, y, s * 6, st.fire, (0.3 + 0.12 * Math.sin(this.time * 17 + f.ox)) * k]);
      if (R() < dt * 11 * k) this.fx.add({ x: x + (R() - 0.5) * s * 0.7, y: y + (R() - 0.5) * s * 0.7, vx: b.vx + Math.cos(back) * s * 0.7, vy: b.vy + Math.sin(back) * s * 0.7, color: R() < 0.6 ? st.fire : st.fire2[0], size: s * (0.35 + R() * 0.35), kind: 'fire', max: 0.35 + R() * 0.3 });
      if (R() < dt * 7 * k) this.fx.add({ x, y, vx: b.vx + Math.cos(back) * s * 1.4, vy: b.vy + Math.sin(back) * s * 1.4, color: st.smoke ? st.smoke[R() < 0.5 ? 0 : 1] : st.dust ?? '#6a3aa0', size: s * (0.6 + R() * 0.6), kind: 'smoke', solid: !!st.smoke, alpha: 0.55, max: 1.6 + R() * 1.4, drag: 0.6 });
      if (R() < dt * 8 * k) this.fx.add({ x, y, vx: Math.cos(back) * s * (1 + R() * 2), vy: Math.sin(back) * s * (1 + R() * 2), color: st.ember[R() < 0.5 ? 0 : 1], size: 1.2 + R() * 1.2, kind: 'ember', max: 0.8 + R() * 0.8 });
    }
  }

  /** Treffer auf den Rumpf (Welt): Einschlagstelle hinterlassen, höchstens alle 0,14 s eine */
  private scar(b: Enemy, x: number, y: number, r: number): void {
    if (this.time - b.cap!.lastScar < 0.14) return;
    b.cap!.lastScar = this.time;
    // etwas gestreut, damit nicht alles in einer Linie am Rückgrat liegt
    const a = -(b.ang + Math.PI / 2), c = Math.cos(a), sn = Math.sin(a), size = this.capSize(b), dx = x - b.x + (Math.random() - 0.5) * size * 0.05, dy = y - b.y + (Math.random() - 0.5) * size * 0.05;
    this.scarAt(b, dx * c - dy * sn, dx * sn + dy * c, r);
  }
  private scarAt(b: Enemy, ox: number, oy: number, r: number): void {
    const cap = b.cap!, size = this.capSize(b);
    cap.hot.push({ ox, oy, s: r * size, t: 0, max: 3 + Math.random() * 3 });
    if (cap.hot.length > 40) cap.hot.shift();
    const spr = enemySprite(this.spriteKey(b), this.side === 'pirate' ? 'pirat' : this.side);
    if (!spr || !spr.img.complete || typeof document === 'undefined') return;
    cap.sheet ??= new ScarSheet(spr.img);
    cap.sheet.char(1 - b.hp / b.max);
    cap.sheet.stamp(ox / size + 0.5, oy / size + 0.5, r, Math.random() * Math.PI * 2);
  }

  /** Schuss geht durch den Rumpfschild: er leuchtet auf */
  private shieldRipple(b: Enemy, x: number, y: number): void {
    const cap = b.cap!;
    if (cap.ripple > 0.75) return;
    cap.ripple = Math.min(1, cap.ripple + 0.35);
    const a = -(b.ang + Math.PI / 2), dx = x - b.x, dy = y - b.y;
    cap.hits.push({ ox: dx * Math.cos(a) - dy * Math.sin(a), oy: dx * Math.sin(a) + dy * Math.cos(a), t: 0 });
    if (cap.hits.length > 6) cap.hits.shift();
    this.fx.add({ x, y, color: '#9fe6ff', size: 7, kind: 'ring', max: 0.28 });
  }

  // ---- Untergang ----

  private capDoomed(e: Enemy, vis: number): void {
    if (this.markBoss === e) { this.markBoss = null; this.sysMark = null; }
    if (!this.outcome && Math.hypot(e.x - this.px, e.y - this.py) < vis * 1.5) this.capSay(this.px, this.py - 60, 'Reaktor geht durch – Abstand!', '#ff9aa4', 16);
    this.shake = Math.max(this.shake, 0.35);
    buzz(80);
  }

  /** Explosionskette vom Heck zum Bug, dann bricht der Rumpf am Reaktor auseinander */
  private capDying(d: (typeof this.dying)[number], dt: number): void {
    const e = d.e, cap = e.cap!, p = d.t / d.max, size = this.capSize(e), style = this.foeStyle(e), R = Math.random;
    // sobald die Kette durch ist (danach kommen keine neuen Einschläge mehr): je Bild ein Bruchstück vorbereiten
    if (p > 0.62) this.preparePiece(d);
    e.ang = wrapA(e.ang + 0.05 * e.dir * dt);
    const [cx, cy] = this.capAt(e, ...sysPos(cap.def.core, size));
    if (R() < dt * 5) this.flares.push({ x: cx, y: cy, r: d.vis * (0.2 + 0.3 * p), color: EXPL[style].fire, t: 0, max: 0.3 });
    if (d.next > 0) return;
    d.next = p < 0.6 ? 0.1 + R() * 0.1 : 0.1 + R() * 0.08;
    if (p < 0.6) {
      // die Kette läuft das Rückgrat entlang
      const [y0, y1] = cap.def.spine, q = p / 0.6, yy = y1 + (y0 - y1) * q + (R() - 0.5) * 0.14, xx = 0.5 + (R() - 0.5) * 0.24;
      const [x, y] = this.capAt(e, ...sysPos({ x: xx, y: yy }, size));
      this.explode(x, y, SPEC.boss.color, 0.9, R() < 0.45, d.vis * (0.05 + R() * 0.08), style);
      this.scarAt(e, (xx - 0.5) * size, (yy - 0.5) * size, 0.02 + R() * 0.02);
    } else {
      // Bruch: Feuer schlägt quer aus dem Spalt
      const a = e.ang + (R() < 0.5 ? 1 : -1) * Math.PI / 2 + (R() - 0.5) * 0.5, l = (0.2 + R() * 0.8) * size * 0.16;
      this.explode(cx + Math.cos(a) * l, cy + Math.sin(a) * l, SPEC.boss.color, 1.1, R() < 0.4, d.vis * (0.06 + R() * 0.08), style);
      for (let k = 0; k < 5; k++) { const v = d.vis * (0.6 + R()); this.fx.add({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: EXPL[style].spark, size: 1.6 + R(), kind: 'spark', max: 0.5, drag: 1.2 }); }
    }
  }

  /** Versatz der Rumpfhälften beim Auseinanderbrechen (0, solange das Schiff noch ganz ist) */
  private drawCapDying(ctx: CanvasRenderingContext2D, d: (typeof this.dying)[number], img: HTMLImageElement, size: number, top: number): void {
    const cap = d.e.cap!, p = d.t / d.max, g = Math.max(0, (p - 0.6) / 0.4), ch = charred(img);
    const body = () => {
      ctx.drawImage(cap.sheet?.pick(this.devPx(ctx, size)) ?? img, -size / 2, top, size, size);
      if (ch) { ctx.globalAlpha = 0.25 + 0.5 * p; ctx.drawImage(ch, -size / 2, top, size, size); ctx.globalAlpha = 1; }
    };
    if (g <= 0) { body(); return; }
    // gezackte Bruchlinie durch den Reaktor
    const cy = top + cap.def.core.y * size, zig = zigzag(cap.def.core.y - 0.5, 0, 0).map(([x, y]): [number, number] => [x * size, y * size]);
    const gap = g * g * size * 0.045;
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(0, s * gap); ctx.rotate(s * g * g * 0.05);
      ctx.beginPath();
      zig.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.lineTo(size / 2, s < 0 ? top : top + size); ctx.lineTo(-size / 2, s < 0 ? top : top + size);
      ctx.closePath(); ctx.clip();
      body();
      ctx.restore();
    }
    // Glut im Spalt
    const st = EXPL[this.foeStyle(d.e)], w = size * 0.2;
    softDot(ctx, 0, cy, w * (0.8 + 0.6 * g), dotAB(st.flash, st.fire), 0.85);
  }

  /**
   * Bruchlinien eines Großkampfschiffs: quer durch den Reaktor (dort bricht es zuerst) und an weiteren Spanten, breite
   * Schiffe dazu längs des Rückgrats – große Rumpfteile statt Splitter
   */
  private cutHull(b: Enemy): HullCut[] {
    const { def, key } = b.cap!, R = this.r, size = this.capSize(b), [y0, y1] = def.spine, wide = this.capWide(key) > 0.7;
    // wenige, große Teile: vor dem Reaktor ein bis zwei Scheiben, dahinter das Heck; insgesamt zwei bis vier Stücke
    const n = Math.max(1, Math.round((def.core.y - y0) / (size < 420 ? 0.6 : 0.42)));
    const at: [number, number, number][] = [];
    for (let k = 1; k < n; k++) at.push([y0 + ((def.core.y - y0) * k) / n + (R() - 0.5) * 0.06, (R() - 0.5) * 0.16, 1 + Math.floor(R() * 40)]);
    at.push([def.core.y, 0, 0]);
    const lines: [number, number][][] = [[[-0.5, -0.5], [0.5, -0.5]], ...at.map(([y, tilt, sd]) => zigzag(y - 0.5, tilt, sd)), [[-0.5, 0.5], [0.5, 0.5]]];
    const out: HullCut[] = [];
    // breite Schiffe: eine der Scheiben bricht zusätzlich längs
    const split = wide ? Math.floor(R() * (lines.length - 1)) : -1;
    for (let k = 0; k + 1 < lines.length; k++) {
      const slab = [...lines[k], ...[...lines[k + 1]].reverse()];
      const v0 = Math.max(y0 - 0.06, k ? at[k - 1][0] : 0) - 0.5, v1 = Math.min(y1 + 0.06, k < at.length ? at[k][0] : 1) - 0.5;
      if (k === split && v1 - v0 > 0.2) {
        const mid = zigzag((R() - 0.5) * 0.1, (R() - 0.5) * 0.1, 81 + Math.floor(R() * 40)).map(([a, c]): [number, number] => [c, a]);
        for (const sd of [-1, 1]) out.push({ slab, half: [...mid, [sd * 0.5, 0.5], [sd * 0.5, -0.5]], v0, v1, side: sd });
      } else out.push({ slab, half: null, v0, v1, side: 0 });
    }
    return out;
  }

  /** ein Bruchstück vorbereiten: aus dem beschädigten Schiffsbild schneiden, Kanten verrußen, Glut entlang der Bruchlinien */
  private preparePiece(d: (typeof this.dying)[number]): void {
    const e = d.e, cap = e.cap!, size = this.capSize(e);
    d.cut ??= this.cutHull(e);
    d.parts ??= [];
    const q = d.cut.shift();
    if (!q) return;
    const wide = this.capWide(cap.key);
    // ohne geladenes Bild (Tests): Maße aus dem Bauplan
    let u0 = q.side > 0 ? 0 : -wide / 2, u1 = q.side < 0 ? 0 : wide / 2, v0 = q.v0, v1 = q.v1, cv: HTMLCanvasElement | null = null, glow: HTMLCanvasElement | null = null;
    const spr = enemySprite(d.key, this.side === 'pirate' ? 'pirat' : this.side), src = cap.sheet?.full ?? (spr?.img.complete ? spr.img : null);
    if (src && typeof document !== 'undefined') {
      const path = (g: CanvasRenderingContext2D, pts: [number, number][], N: number) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x * N, y * N) : g.moveTo(x * N, y * N))); g.closePath(); };
      const paint = (N: number, x0: number, y0: number, w: number, h: number) => {
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w * N)); c.height = Math.max(1, Math.ceil(h * N));
        const g = c.getContext('2d', N < 200 ? { willReadFrequently: true } : undefined)!;
        g.imageSmoothingQuality = 'high';
        g.translate(-x0 * N, -y0 * N);
        g.save();
        path(g, q.slab, N); g.clip();
        if (q.half) { path(g, q.half, N); g.clip(); }
        g.drawImage(src, -N / 2, -N / 2, N, N);
        g.restore();
        return [c, g] as const;
      };
      // sichtbaren Ausschnitt suchen (kleine Probe)
      const M = 128, [pc, pg] = paint(M, -0.5, -0.5, 1, 1), px = pg.getImageData(0, 0, pc.width, pc.height).data;
      let ax = M, ay = M, bx = -1, by = -1, cnt = 0;
      for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) if (px[(y * M + x) * 4 + 3] > 90) { cnt++; ax = Math.min(ax, x); bx = Math.max(bx, x); ay = Math.min(ay, y); by = Math.max(by, y); }
      if (cnt < 40) return; // nur ein Fetzen
      u0 = (ax - 1) / M - 0.5; u1 = (bx + 2) / M - 0.5; v0 = (ay - 1) / M - 0.5; v1 = (by + 2) / M - 0.5;
      const N = 'naturalWidth' in src ? src.naturalWidth : src.width, [c, g] = paint(N, u0, v0, u1 - u0, v1 - v0);
      const edges = (wd: number, col: string, G: CanvasRenderingContext2D) => { G.strokeStyle = col; G.lineWidth = N * wd; G.lineJoin = 'round'; path(G, q.slab, N); G.stroke(); if (q.half) { path(G, q.half, N); G.stroke(); } };
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = 'rgba(20,11,8,0.14)'; g.fillRect(-N / 2, -N / 2, N, N);
      for (const [w, a] of [[0.07, 0.22], [0.045, 0.3], [0.022, 0.45], [0.006, 0.8]] as const) edges(w, `rgba(9,7,6,${a})`, g);
      // Glut entlang der Bruchlinien, halbe Auflösung genügt (weicher Schein)
      const gc = document.createElement('canvas'); gc.width = Math.ceil(c.width / 2); gc.height = Math.ceil(c.height / 2);
      const gg = gc.getContext('2d')!, st = EXPL[this.foeStyle(e)];
      gg.scale(0.5, 0.5); gg.translate(-u0 * N, -v0 * N);
      for (const [w, col, a] of [[0.028, st.ember[1], 0.35], [0.013, st.ember[0], 0.7], [0.004, st.spark, 0.9]] as const) edges(w, rgba(col, a), gg);
      gg.setTransform(1, 0, 0, 1, 0, 0); gg.globalCompositeOperation = 'destination-in'; gg.drawImage(c, 0, 0, gc.width, gc.height);
      cv = c; glow = gc;
    }
    const ox = ((u0 + u1) / 2) * size, oy = ((v0 + v1) / 2) * size, w = (u1 - u0) * size, h = (v1 - v0) * size;
    // Brandherde des Schiffs, die auf diesem Stück liegen, dazu die Bruchstelle selbst
    const fires = cap.fires.filter((f) => Math.abs(f.ox - ox) < w * 0.42 && Math.abs(f.oy - oy) < h * 0.42).slice(0, 4).map((f) => ({ x: f.ox - ox, y: f.oy - oy, s: f.s }));
    if (q.v0 > -0.4 && Math.abs(q.v0 + 0.5 - cap.def.core.y) < 0.01) fires.push({ x: 0, y: -h * 0.4, s: size * 0.03 });
    const wr = makePiece(0, 0, 0, 0, { cv, glow, w, h, vx: 0, vy: 0, t: 0, drawn: 0, fires });
    warmWreck(wr);
    d.parts.push({ w: wr, ox, oy });
  }

  /** Schlussexplosion: die Bruchstücke fliegen auseinander und bleiben als echte Wracks im Raum */
  private releasePieces(d: (typeof this.dying)[number]): void {
    const e = d.e, size = this.capSize(e), [, coreY] = sysPos(e.cap!.def.core, size);
    if (this.tube) return;
    d.cut ??= this.cutHull(e);
    while (d.cut.length) this.preparePiece(d);
    for (const { w, ox, oy } of d.parts ?? []) {
      const [x, y] = this.capAt(e, ox, oy), [cx, cy] = this.capAt(e, 0, coreY), l = Math.hypot(x - cx, y - cy) || 1, v = d.vis * (0.1 + 0.1 * this.r());
      w.x = x; w.y = y; w.rot = e.ang + Math.PI / 2; w.vr = (this.r() - 0.5) * 0.5;
      w.piece!.vx = e.vx + ((x - cx) / l) * v + (this.r() - 0.5) * v * 0.5;
      w.piece!.vy = e.vy + ((y - cy) / l) * v + (this.r() - 0.5) * v * 0.5;
      this.cover.push(w);
    }
  }

  /** Bruchstücke: treiben aus und drehen sich langsam weiter, rauchen und kühlen ab; der Route und Schutzzielen weichen sie aus */
  private updateDebris(dt: number): void {
    const R = Math.random;
    for (const w of this.cover) {
      const p = w.piece;
      if (!p) continue;
      p.t += dt;
      // Fahrt läuft bis auf ein langsames Treiben aus
      const v = Math.hypot(p.vx, p.vy), drift = 5, k = v > drift ? Math.max(drift / v, 1 - dt * 0.55) : 1;
      p.vx *= k; p.vy *= k;
      if (Math.abs(w.vr) > 0.018) w.vr *= 1 - Math.min(1, dt * 0.4);
      const need = w.size * 0.5;
      for (const q of this.liveWards) {
        const dx = w.x - this.wx(q), dy = this.moving ? 0 : w.y - this.wy(q), d = Math.hypot(dx, dy) || 1, min = (q.kind === 'station' ? STATION_R + 60 : 240) + need;
        if (d < min) { p.vx += (dx / d || 1) * 60 * dt; p.vy += (dy / d) * 60 * dt; }
      }
      w.x += p.vx * dt; w.y += p.vy * dt;
      const m = Math.min(this.WW, this.WH, need + 40);
      if (w.x < m || w.x > this.WW - m) { p.vx *= -0.6; w.x = clamp(w.x, m, this.WW - m); }
      if (w.y < m || w.y > this.WH - m) { p.vy *= -0.6; w.y = clamp(w.y, m, this.WH - m); }
      // fest wird es erst, wenn kein Schiff mehr darin steckt (sonst würde es ruckartig hinausgeworfen)
      if (w.ghost && p.t > 0.6 && (this.outcome === 'player' || gapToWreck(w, this.px, this.py) > this.ship.r + 6)
        && !this.enemies.some((e) => !e.parent && e.kind === 'boss' && gapToWreck(w, e.x, e.y) < e.r)) w.ghost = false;
      if (p.t - p.drawn > 5) { dropWreckCache(w); p.drawn = p.t; }
      if (p.t > 60 || !this.onScreen(w.x, w.y, w.size * this.zoom)) continue;
      // Rauch und Glut: erst kräftig, nach einer Minute kalt
      const heat = (1 - p.t / 60) ** 1.6, c = Math.cos(w.rot), sn = Math.sin(w.rot);
      for (const f of p.fires) {
        const x = w.x + f.x * c - f.y * sn, y = w.y + f.x * sn + f.y * c;
        if (R() < dt * 5 * heat) this.fx.add({ x, y, vx: p.vx + (R() - 0.5) * 14, vy: p.vy + (R() - 0.5) * 14, color: R() < 0.5 ? '#5a4a3e' : '#3c3632', size: f.s * (0.7 + R() * 0.6), kind: 'smoke', solid: true, alpha: 0.45, max: 1.8 + R() * 1.4, drag: 0.5 });
        if (R() < dt * 6 * heat) this.fx.add({ x: x + (R() - 0.5) * f.s, y: y + (R() - 0.5) * f.s, vx: p.vx, vy: p.vy, color: '#ff8a3a', size: f.s * (0.25 + R() * 0.3), kind: 'fire', max: 0.35 + R() * 0.3 });
        if (R() < dt * 4 * heat) this.fx.add({ x, y, vx: (R() - 0.5) * 50, vy: (R() - 0.5) * 50, color: R() < 0.5 ? '#ffb050' : '#ff7a30', size: 1.2 + R(), kind: 'ember', max: 0.8 + R() * 0.8 });
      }
    }
  }

  /** Druckwelle des Reaktors: reißt kleine Schiffe des Gegners mit, zehrt am eigenen Schild (nie an der Hülle) */
  private shockwave(e: Enemy, vis: number): void {
    const R = vis * 1.5;
    this.capRest = this.time + 1.8;
    this.fx.add({ x: e.x, y: e.y, color: EXPL[this.foeStyle(e)].spark, size: R / 6, kind: 'ring', max: 1.1 });
    this.flares.push({ x: e.x, y: e.y, r: vis * 0.7, color: EXPL[this.foeStyle(e)].fire, t: 0, max: 0.6 });
    if (this.outcome) return;
    for (const q of [...this.enemies]) {
      if (q.parent || q.nest || q.plat || q.hive || q.kind === 'boss' || q.kind === 'cargo') continue;
      const d = Math.hypot(q.x - e.x, q.y - e.y);
      if (d < R) this.factionHit(q, (q.max + q.shMax) * 1.3 * (1 - d / R));
    }
    const d = this.gapOr(e.x, e.y, this.ship.r);
    if (d >= R) return;
    const k = 1 - Math.max(0, d) / R, dx = this.px - e.x, dy = this.py - e.y, l = Math.hypot(dx, dy) || 1;
    this.shield = Math.max(0, this.shield - this.shieldMax * 0.6 * k);
    this.shieldHit = 0.3;
    if (this.ship.cls === 'S' || this.ship.cls === 'M') { this.pvx += (dx / l) * 280 * k; this.pvy += (dy / l) * 280 * k; }
    buzz(120);
  }

  // ---- Schwerpunkt ----

  private markBoss: Enemy | null = null;
  /** System als Schwerpunkt setzen (null: aufheben); tell: Ansage und Rückmeldung */
  private markSystem(e: Enemy | null, tell = true): void {
    this.sysMark = e;
    if (e) this.markBoss = e.parent ?? null; else if (tell) this.markBoss = null;
    // Türme und Staffel sofort umlenken
    this.wingFocus = e;
    if (e) for (const w of this.wings) if (w.state === 'fly') { w.tgt = e; w.tgtT = 0; w.phase = 'run'; w.phT = 0; }
    if (!tell) return;
    sfx.tick(); vibrate(15);
    const b = e?.parent;
    this.capSay(this.px, this.py - 46, e && b?.cap ? `Schwerpunkt: ${b.cap.def.names[e.sys!]}` : 'Schwerpunkt aufgehoben', '#ffd27a', 14);
  }
  /** der Schwerpunkt, wenn ein Turm an dieser Stelle ihn treffen kann und sein Befehl große Ziele zulässt */
  private markFor(x: number, y: number, range: number, order: TurretOrder, ok: (e: Enemy, d: number) => boolean, gun?: TurretGun): Enemy | null {
    const m = this.sysMark;
    if (!m || order === 'S' || order === 'M') return null;
    const d = Math.hypot(m.x - x, m.y - y);
    return d < range && ok(m, d) && (!gun || this.timeToHit(gun, x, y, m) < Infinity) ? m : null;
  }

  // ---- Darstellung ----

  /** Düse gehört zu einem zerstörten Triebwerk? (fx: Bildanteil quer zur Mitte) */
  private jetDead(cap: CapState, fx: number): boolean {
    if (!cap.dead.length) return false;
    let best: SysDef | null = null, bd = Infinity;
    for (const d of cap.def.sys) if (d.kind === 'antrieb') { const q = Math.abs(d.x - 0.5 - fx); if (q < bd) { bd = q; best = d; } }
    return cap.dead.some((q) => q.d === best);
  }

  /** Rumpfschild als leuchtende Kontur; flackert und reißt ab, wenn er fällt */
  private drawCapShield(ctx: CanvasRenderingContext2D, e: Enemy, img: HTMLImageElement, size: number, top: number, t: number): void {
    const cap = e.cap!, down = cap.downT >= 0 && cap.downT < 0.8;
    // mit Effekt-Ebene zeichnet die Grafikkarte die Kontur (capShieldBolts)
    if ((!e.shielded && !down) || this.glShots) return;
    const kh = this.side === 'khaak' && !e.model, a = down ? (1 - cap.downT / 0.8) * (Math.random() < 0.55 ? 1 : 0.25) : 0.3 + 0.08 * Math.sin(t * 2.6) + 0.6 * cap.ripple;
    const k = size * (1 + 2 * GLOW_PAD) * (down ? 1 + cap.downT * 0.12 : 1), m = top + size / 2;
    ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(eliteGlow(img, kh ? '#c9a0ff' : '#7fd8ff'), -k / 2, m - k / 2, k, k);
    ctx.globalAlpha = 1;
  }

  /**
   * Rumpfschild auf der Effekt-Ebene: Energielinie rings um den Umriss, über die langsam Helligkeit wandert; wo Schüsse
   * hindurchgehen, läuft eine helle Welle auseinander. Fällt der Schild, reißt die Linie flackernd in Stücke
   */
  private capShieldBolts(seg: (x1: number, y1: number, x2: number, y2: number, core: number, halo: number, seed: number, color: string, a: number) => void): void {
    for (const e of this.enemies) {
      const cap = e.cap;
      if (!cap || e.unseen) continue;
      const down = cap.downT >= 0 && cap.downT < 1;
      if (!e.shielded && !down) continue;
      const size = this.capSize(e);
      if (!this.onScreen(e.x, e.y, size * 0.75 * this.zoom) || !this.seen(e.x, e.y, size * 0.5)) continue;
      const spr = enemySprite(this.spriteKey(e), this.side === 'pirate' ? 'pirat' : this.side);
      if (!spr || !spr.img.complete) continue;
      const pts = hullContour(spr.img), n = pts.length, col = this.side === 'khaak' && !e.model ? '#b98cff' : '#5cc4ff', t = this.time;
      const an = e.ang + Math.PI / 2, c = Math.cos(an), sn = Math.sin(an), grow = down ? 1 + cap.downT * 0.16 : 1;
      const core = Math.max(0.6 / this.zoom, size * 0.0011), halo = Math.max(2.2 / this.zoom, size * 0.016);
      // kleine Schiffe: weniger, dafür längere Stücke (sonst überdecken sich die Höfe vielfach und verschlucken das Schiff)
      const step = [1, 2, 3, 4, 6, 8].find((q) => (size * 2.4 * q) / n > halo * 2) ?? 8;
      let px = 0, py = 0;
      for (let k = 0; k <= n; k += step) {
        const [u, v] = pts[k % n], ox = u * size * grow, oy = v * size * grow, x = e.x + ox * c - oy * sn, y = e.y + ox * sn + oy * c;
        if (k) {
          // zwei wandernde Helligkeitswellen (glatt über den ganzen Umfang)
          let a = 0.4 + 0.15 * Math.sin((k / n) * Math.PI * 6 - t * 1.6) + 0.11 * Math.sin((k / n) * Math.PI * 10 + t * 2.3);
          for (const h of cap.hits) { const w = size * 0.7 * h.t, q = (Math.hypot(ox - h.ox, oy - h.oy) - size * 0.1 - w) / (size * 0.09); a += 0.9 * (1 - h.t / 0.7) * Math.exp(-q * q); }
          if (down) { const f = 1 - cap.downT; a = Math.sin(k * 12.9898 + Math.floor(cap.downT * 14) * 78.233) > 0.9 - 1.5 * f ? 1.2 * f : 0; }
          // etwas eingerückt: die runden Enden überlappen sonst und geben helle Knoten
          const l = Math.hypot(x - px, y - py) || 1, ix = ((x - px) / l) * core * 0.8, iy = ((y - py) / l) * core * 0.8;
          seg(px + ix, py + iy, x - ix, y - iy, core, halo, k * 0.13, col, Math.min(1.2, a));
        }
        px = x; py = y;
      }
    }
  }

  /** dasselbe Leuchten wie in drawCapDamage als Lichtpunkte der Effekt-Ebene (kostet dort fast nichts) */
  private capGlowBolts(put: (x: number, y: number, ang: number, L: number, core: number, halo: number, kind: number, seed: number, color: string, a: number) => void): void {
    const t = this.time;
    for (const e of this.enemies) {
      if (e.sys === 'schild' && this.onScreen(e.x, e.y, 80)) put(e.x, e.y, 0, 0, e.r * 0.16, e.r * 0.85, 2, 0.3, '#5ab8ff', 0.4 + 0.15 * Math.sin(t * 5 + e.ox!) + (e.flash > 0 ? 0.4 : 0));
      else if (e.sys === 'kern' && this.onScreen(e.x, e.y, 200)) {
        const pu = 0.7 + 0.3 * Math.sin(t * 9);
        put(e.x, e.y, 0, 0, e.r * 0.45, e.r * 1.5, 2, 0.7, EXPL[this.foeStyle(e.parent!)].fire, pu);
      }
      if (!e.cap?.hot.length) continue;
      const st = EXPL[this.foeStyle(e)];
      for (const h of e.cap.hot) {
        const k = 1 - h.t / h.max, [x, y] = this.capAt(e, h.ox, h.oy);
        if (this.onScreen(x, y, 60)) put(x, y, 0, 0, h.s * 0.2 * k, h.s * (0.6 + 0.3 * k), 2, 0.5, st.ember[1], 0.55 * k * k);
      }
    }
  }

  /** Kantenlänge in Gerätepixeln (für die Wahl der Bildgröße) */
  private devPx(ctx: CanvasRenderingContext2D, size: number): number { return size * this.zoom * (ctx.canvas.width / Math.max(1, this.w)); }
  /** Leuchtendes über dem beschädigten Rumpf (Einschläge und Ruß stecken im Schadensbild): abkühlende Treffer, glimmende Generatoren und der offene Reaktor */
  private drawCapDamage(ctx: CanvasRenderingContext2D, e: Enemy, t: number): void {
    if (this.glShots) return; // mit Effekt-Ebene: capGlowBolts
    const cap = e.cap!, st = EXPL[this.foeStyle(e)];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const h of cap.hot) { const k = 1 - h.t / h.max; softDot(ctx, h.ox, h.oy, h.s * (1.1 + 0.5 * k), dotAB(st.ember[0], st.ember[1]), 0.75 * k * k); }
    for (const q of this.enemies) {
      if (q.parent !== e || !q.sys) continue;
      if (q.sys === 'schild') softDot(ctx, q.ox!, q.oy!, q.r * 1.7, dotAB('#bdf0ff', '#4aa8ff'), 0.35 + 0.2 * Math.sin(t * 5 + q.ox!) + (q.flash > 0 ? 0.4 : 0));
      else if (q.sys === 'kern') {
        const pu = 0.7 + 0.3 * Math.sin(t * 9);
        softDot(ctx, q.ox!, q.oy!, q.r * 3.2, dotAB(st.fire, st.fire), 0.6 * pu);
        softDot(ctx, q.ox!, q.oy!, q.r * 1.3, dotAB('#ffffff', st.flash), pu);
      }
    }
    ctx.restore();
  }

  /** Markierungen der Systeme über dem Schiff: Eckklammern, Zustand als Bogen, Zeichen; der Schwerpunkt pulsiert */
  private drawSystems(ctx: CanvasRenderingContext2D, t: number): void {
    if (!this.sysN) return;
    const q = 1 / this.zoom, near = this.lock?.e;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.font = `600 ${11 * q}px "Chakra Petch", Barlow, sans-serif`;
    ctx.textAlign = 'center';
    for (const e of this.enemies) {
      if (!e.sys || !e.parent?.cap || e.parent.unseen || !this.onScreen(e.x, e.y, 60) || !this.seen(e.x, e.y, e.r)) continue;
      // auf klein dargestellten Schiffen nur der Schwerpunkt und das Ziel (der Schiffsriss zeigt den Rest)
      if (this.capSize(e.parent) * this.zoom < 190 && e !== this.sysMark && e !== near && e.sys !== 'kern') continue;
      const mk = e === this.sysMark, col = e.flash > 0 ? '#ffffff' : SYS_COLOR[e.sys], R = Math.max(e.r, 12 * q), a = mk ? 1 : 0.85;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(-this.camRot);
      // dunkle Scheibe, damit das Zeichen auf jedem Rumpf zu lesen ist
      ctx.fillStyle = 'rgba(5,14,22,0.42)';
      ctx.beginPath(); ctx.arc(0, 0, Math.min(R * 0.72, 13 * q), 0, Math.PI * 2); ctx.fill();
      // Eckklammern
      ctx.strokeStyle = rgba(col, 0.55 * a);
      ctx.lineWidth = 1.3 * q;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) { const m = Math.PI / 4 + (k * Math.PI) / 2; ctx.moveTo(Math.cos(m - 0.32) * R * 1.12, Math.sin(m - 0.32) * R * 1.12); ctx.arc(0, 0, R * 1.12, m - 0.32, m + 0.32); }
      ctx.stroke();
      // Zustand: heller Bogen auf dunklem Ring (Reaktor: der Rest des ganzen Schiffs)
      const f = clamp((e.hp + e.sh) / Math.max(1, e.max + e.shMax), 0, 1);
      if (f < 0.999 || mk) {
        ctx.lineWidth = 2.6 * q;
        ctx.strokeStyle = 'rgba(5,14,22,0.6)';
        ctx.beginPath(); ctx.arc(0, 0, R * 0.9, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = rgba(f < 0.35 ? '#ff6a5a' : col, a);
        ctx.beginPath(); ctx.arc(0, 0, R * 0.9, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke();
      }
      ctx.lineWidth = 1.5 * q;
      ctx.strokeStyle = rgba(col, a);
      sysIcon(ctx, e.sys, 0, 0, Math.min(R * 0.42, 8 * q));
      if (mk) {
        const pu = (t * 1.2) % 1;
        ctx.strokeStyle = rgba('#ffd27a', 1 - pu);
        ctx.lineWidth = 2 * q;
        ctx.beginPath(); ctx.arc(0, 0, R * (1.15 + 0.6 * pu), 0, Math.PI * 2); ctx.stroke();
      }
      if (mk || e === near || e.sys === 'kern') {
        ctx.fillStyle = 'rgba(5,14,22,0.7)';
        const text = e.parent.cap.def.names[e.sys] ?? '', w = ctx.measureText(text).width / 2 + 5 * q;
        ctx.fillRect(-w, R * 1.2 + 3 * q, 2 * w, 15 * q);
        ctx.fillStyle = mk ? '#ffd27a' : col;
        ctx.fillText(text, 0, R * 1.2 + 14 * q);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /**
   * Lage des Schiffsrisses. Hochkant: links oben unter dem Fortschritt, Bug oben. Quer: liegend (Bug rechts) oben in der
   * Mitte zwischen Punktestand und Kopfzeile. at: Bildanteil → Bildschirm; null: kein Platz bzw. kein Schiff
   */
  private capPanel(): { x: number; y: number; w: number; h: number; s: number; lie: boolean; at(u: number, v: number): [number, number] } | null {
    const b = this.capShown;
    if (!b?.cap || this.school || this.tac || !this.w) return null;
    const wide = this.capWide(b.cap.key);
    if (this.quer) {
      const s = Math.min(210, Math.max(112, 84 / wide)), w = s + 14, h = s * wide + 38, x = this.w * 0.5 - w / 2 + 10, y = 6;
      const ix = x + 7, iy = y + 15 + (s * wide) / 2;
      return { x, y, w, h, s, lie: true, at: (u, v) => [ix + (1 - v) * s, iy + (u - 0.5) * s] };
    }
    const btns = this.orderBtns, x = this.safeL + 8, y = TOP + 26, maxW = 112;
    const left = btns.filter(([, bx, , r]) => bx - r < x + maxW), end = left.length ? Math.min(...left.map(([, , by, r]) => by - r)) - 10 : this.h * 0.5;
    let px = x, avail = end - y;
    // Träger mit langer Knopfspalte: rechts daneben
    if (avail < 150 && left.length) { px = Math.max(...left.map(([, bx, , r]) => bx + r)) + 8; avail = this.h * 0.45 - y; }
    const s = Math.min(avail - 42, (maxW - 14) / wide, 190);
    if (s < 60) return null;
    const w = Math.max(84, s * wide + 14), ix = px + w / 2 - s / 2, iy = y + 17;
    return { x: px, y, w, h: s + 42, s, lie: false, at: (u, v) => [ix + u * s, iy + v * s] };
  }
  private capWide(key: CapKey): number { return key === 'xenon' ? 0.74 : key === 'pirat-f' || key === 'khaak-b' ? 1 : key === 'pirat-t' ? 0.44 : 0.4; }

  /** System des Schiffsrisses an dieser Bildschirmstelle */
  private capPick(x: number, y: number): Enemy | null {
    const P = this.capPanel(), b = this.capShown;
    if (!P || !b || this.outcome || x < P.x - 4 || x > P.x + P.w + 4 || y < P.y - 4 || y > P.y + P.h + 4) return null;
    let best: Enemy | null = null, bd = 26;
    for (const q of this.enemies) if (q.parent === b && q.sys && q.sd) { const [qx, qy] = P.at(q.sd.x, q.sd.y), d = Math.hypot(qx - x, qy - y); if (d < bd) { bd = d; best = q; } }
    return best;
  }
  /** System auf dem Schiffsriss angetippt: Schwerpunkt setzen bzw. aufheben */
  private capTap(x: number, y: number): boolean {
    const e = this.capPick(x, y);
    if (!e) return false;
    this.markSystem(e === this.sysMark ? null : e);
    return true;
  }

  /** Schiffsriss: Aufriss des nächsten Großkampfschiffs mit dem Zustand seiner Systeme, Rumpf und nächstem Schritt */
  private drawCapPanel(ctx: CanvasRenderingContext2D, t: number): void {
    const P = this.capPanel(), b = this.capShown;
    if (!P || !b?.cap || this.outcome || this.choosing) return;
    const cap = b.cap, d = cap.def, f = clamp(b.hp / b.max, 0, 1), spr = enemySprite(this.spriteKey(b), this.side === 'pirate' ? 'pirat' : this.side);
    ctx.save();
    ctx.fillStyle = 'rgba(5,14,22,0.5)';
    ctx.strokeStyle = 'rgba(110,220,205,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(P.x, P.y, P.w, P.h, 8); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '600 10px "Chakra Petch", Barlow, sans-serif';
    ctx.fillStyle = '#ffb3a0';
    ctx.fillText(d.short, P.x + P.w / 2, P.y + 13);
    const img = spr ? scheme(spr.img) : null;
    if (img) {
      ctx.save(); ctx.translate(...P.at(0.5, 0.5)); if (P.lie) ctx.rotate(Math.PI / 2);
      if (b.shielded) { ctx.globalAlpha = 0.5 + 0.15 * Math.sin(t * 3); const k = P.s * (1 + 2 * GLOW_PAD); ctx.drawImage(eliteGlow(spr!.img, '#7fd8ff'), -k / 2, -k / 2, k, k); ctx.globalAlpha = 1; }
      ctx.drawImage(img, -P.s / 2, -P.s / 2, P.s, P.s);
      ctx.restore();
    }
    const size = this.capSize(b);
    // Geschütze als kleine Punkte
    ctx.fillStyle = 'rgba(255,210,122,0.85)';
    for (const q of this.enemies) if (q.parent === b && !q.sys) { const [x, y] = P.at(q.ox! / size + 0.5, q.oy! / size + 0.5); ctx.beginPath(); ctx.arc(x, y, q.weapon === 'xl' || q.weapon === 'plasma' || q.weapon === 'lgun' ? 2.2 : 1.5, 0, Math.PI * 2); ctx.fill(); }
    // zerstörte Systeme: dunkles Kreuz; beim Xenon füllt sich der Ring bis zum Neustart
    for (const q of cap.dead) {
      const [x, y] = P.at(q.d.x, q.d.y);
      ctx.strokeStyle = 'rgba(255,90,70,0.75)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x - 3.5, y - 3.5); ctx.lineTo(x + 3.5, y + 3.5); ctx.moveTo(x + 3.5, y - 3.5); ctx.lineTo(x - 3.5, y + 3.5); ctx.stroke();
      if (cap.key === 'xenon' && q.d.kind === 'schild' && !q.rebooted && !cap.coreOpen && !this.capLost(b, 'bruecke')) { ctx.strokeStyle = 'rgba(127,216,255,0.8)'; ctx.beginPath(); ctx.arc(x, y, 7, -Math.PI / 2, -Math.PI / 2 + Math.min(1, q.t / REBOOT) * Math.PI * 2); ctx.stroke(); }
    }
    for (const q of this.enemies) {
      if (q.parent !== b || !q.sys || !q.sd) continue;
      const [x, y] = P.at(q.sd.x, q.sd.y), k = clamp((q.hp + q.sh) / Math.max(1, q.max + q.shMax), 0, 1), mk = q === this.sysMark, col = SYS_COLOR[q.sys];
      ctx.fillStyle = 'rgba(5,14,22,0.8)';
      ctx.beginPath(); ctx.arc(x, y, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = mk ? '#ffd27a' : rgba(col, 0.35); ctx.lineWidth = mk ? 2 : 1.4;
      ctx.beginPath(); ctx.arc(x, y, mk ? 9 + 1.5 * Math.sin(t * 6) : 7.5, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = q.flash > 0 ? '#ffffff' : k < 0.35 ? '#ff6a5a' : col; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(x, y, 7.5, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.1;
      sysIcon(ctx, q.sys, x, y, 4);
    }
    // Rumpf und nächster Schritt
    const bx = P.x + 8, bw = P.w - 16, by = P.y + P.h - 19;
    ctx.fillStyle = 'rgba(110,220,205,0.18)'; ctx.fillRect(bx, by, bw, 4);
    ctx.fillStyle = b.shielded ? '#7fd8ff' : f < CORE_AT ? '#ff6a4a' : '#ffb547'; ctx.fillRect(bx, by, bw * f, 4);
    ctx.fillStyle = 'rgba(228,243,240,0.4)'; ctx.fillRect(bx + bw * CORE_AT, by - 1, 1, 6);
    const text = cap.coreOpen ? `${(d.names.kern ?? 'Reaktor').toUpperCase()}!` : b.shielded ? `SCHILD ${this.capLive(b, 'schild').length}/${d.sys.filter((q) => q.kind === 'schild').length}` : 'RUMPF OFFEN';
    ctx.font = '600 9px "Chakra Petch", Barlow, sans-serif';
    ctx.fillStyle = cap.coreOpen ? rgba('#ff8a70', 0.7 + 0.3 * Math.sin(t * 8)) : b.shielded ? '#9fe6ff' : '#ffd27a';
    ctx.fillText(text, P.x + P.w / 2, P.y + P.h - 6);
    ctx.restore();
  }

  /** Piratenträger: alle paar Sekunden startet ein Jäger am Heckende der Startbahn in Flugrichtung */
  /**
   * Piratenträger: startet alle 8–10 s zwei Jäger kurz nacheinander von seiner Startbahn – höchstens 2 + Stufe eigene
   * Jäger zugleich im Feld (mit großem eigenem Schiff mehr), insgesamt 4 + 2 × Stufe; fallen sie, kommen neue nach
   */
  private carrierLaunch(b: Enemy, dt: number): void {
    if (b.cap && this.capLost(b, 'hangar')) return;
    b.launchT = (b.launchT ?? 4) - dt;
    if (b.launchT > 0) return;
    const own = this.enemies.filter((q) => q.launchedBy === b).length, cap = Math.round((2 + this.level) * this.big);
    if ((b.launched ?? 0) >= Math.round((4 + 2 * this.level) * this.big)) return;
    if (own >= cap || this.enemies.length >= this.fieldCap + this.sysN) { b.launchT = 1.5; return; }
    // zweiter Jäger des Paars 0,6 s nach dem ersten, dann die lange Pause
    b.launched = (b.launched ?? 0) + 1;
    b.launchT = b.launched % 2 ? 0.6 : 8 + this.r() * 2;
    const k = b.r / SPEC.boss.r, a = b.ang + Math.PI / 2, c = Math.cos(a), sn = Math.sin(a);
    const [rx, ry] = CARRIER_RUNWAY;
    const x = b.x + rx * k * c - ry * k * sn, y = b.y + rx * k * sn + ry * k * c;
    const j = this.makeEnemy('jaeger', x, y);
    j.ang = b.ang; j.vx = b.vx + Math.cos(b.ang) * 260; j.vy = b.vy + Math.sin(b.ang) * 260; j.target = 'p';
    j.brk = 1.2; j.brkA = b.ang; j.launchedBy = b;
    this.enemies.push(j);
    // Start sichtbar machen: Triebwerksblitz am Bahnende
    this.fx.add({ x, y, color: '#ffd9a0', size: 7, max: 0.12 });
    this.fx.add({ x, y, color: '#ff9a4a', size: 6, kind: 'ring', max: 0.35 });
    if (b.launched === 1 && this.onScreen(b.x, b.y, b.r * 3)) this.floats.add(x, y - 30, 'Jäger starten vom Träger', '#ffc77a', 12);
  }


  /**
   * Stärke der Türme des Xenon K je nach Stufe: alle 8 L- und 14 M-Sockel sind besetzt; auf Stufe 1 entsprechen sie
   * zusammen vier L- und vier M-Türmen, auf Stufe 2 sechs und sieben (schwächere Hülle, seltener Feuer), ab Stufe 3 (und
   * gegen den Träger) voll
   */
  private kStrength(): { L: number; M: number } {
    if (this.level >= 3 || this.big > 1) return { L: 1, M: 1 };
    return { L: (2 + this.level * 2) / 8, M: (1 + this.level * 3) / 14 };
  }

  /** Punkt im Abschnitt um die Route voraus, nicht direkt auf Frachter oder Jäger */
  private fieldPoint(): [number, number] {
    let x = 0, y = 0;
    for (let k = 0; k < 30; k++) {
      x = clamp(this.fX + (this.r() - 0.5) * 1500, 60, this.WW - 60);
      y = clamp(this.fY - LEG * 1.2 + this.r() * LEG * 1.4, 60, this.WH - 60);
      if (Math.hypot(x - this.fX, y - this.fY) > (this.mission === 'station' ? 280 : 200) && Math.hypot(x - this.px, y - this.py) > 140) break;
    }
    return [x, y];
  }

  /**
   * Wrackfeld: vier große Wracks voraus bzw. rund um das Schutzziel – nie auf der Route des Frachters, nicht auf dir.
   * Einmal angelegt, bleiben sie für die Runde liegen; spätere Wellen bringen keine weiteren.
   */
  private spawnCover(): void {
    if (this.cover.some((w) => !w.piece)) return;
    const lanes = this.wards.map((w) => this.wx(w));
    const ok = (x: number, y: number, s: number) =>
      (!this.moving || lanes.every((lx) => Math.abs(x - lx) > 240 + s * 0.5)) && Math.hypot(x - this.fX, y - this.fY) > 280 + s * 0.5
      && Math.hypot(x - this.px, y - this.py) > 160 + s * 0.5 && this.cover.every((w) => Math.hypot(w.x - x, w.y - y) > (w.size + s) * 0.55);
    for (let n = 0; n < 4; n++) {
      const w = makeWreck(0, 0, this.r);
      for (let k = 0; k < 80; k++) {
        // Abstand wächst mit der Größe (die Station ist riesig und braucht Platz neben der Route)
        let x: number, y: number;
        if (this.moving) { x = this.fX + (this.r() < 0.5 ? -1 : 1) * (300 + w.size * 0.5 + this.r() * 1000); y = this.fY - LEG * 0.3 - this.r() * LEG * 1.8; }
        else { const a = this.r() * Math.PI * 2, d = 380 + w.size * 0.5 + this.r() * 1000; x = this.fX + Math.cos(a) * d; y = this.fY + Math.sin(a) * d; }
        x = clamp(x, 120, this.WW - 120); y = clamp(y, 120, this.WH - 120);
        if (ok(x, y, w.size)) { w.x = x; w.y = y; this.cover.push(w); break; }
      }
    }
    this.coverIntro = 2.4;
  }

  /** Gravitationsanomalie: seitlich voraus der Route bzw. ein Stück neben dem Schutzziel */
  private spawnAnomaly(): void {
    const side = this.r() < 0.5 ? -1 : 1;
    let x: number, y: number;
    if (this.moving) { x = this.fX + side * (650 + this.r() * 350); y = this.fY - LEG * (0.7 + this.r() * 0.5); }
    else { const a = this.r() * Math.PI * 2, d = 700 + this.r() * 300; x = this.fX + Math.cos(a) * d; y = this.fY + Math.sin(a) * d; }
    this.anomaly = { x: clamp(x, 200, this.WW - 200), y: clamp(y, 200, this.WH - 200), R: ANOMALY_R, core: ANOMALY_CORE, seed: this.r() * 6, fade: Infinity };
  }

  /**
   * Umgebung je Bild: Wracks drehen sich langsam; Schiffe gleiten an Wracks ab; die Anomalie zieht dich und die Gegner
   * an, wer in den Kern gerät, nimmt Schaden und wird hinausgeschleudert
   */
  private updateEnv(dt: number): void {
    this.updateDebris(dt);
    updateWrecks(this.cover, dt);
    this.coverIntro = Math.max(0, this.coverIntro - dt);
    this.coreCd = Math.max(0, this.coreCd - dt);
    const an = this.anomaly;
    if (an) {
      if (an.fade !== Infinity) { an.fade -= dt; an.core = ANOMALY_CORE * Math.max(0, an.fade / 2); an.R = ANOMALY_R * Math.max(0, an.fade / 2); if (an.fade <= 0) this.anomaly = null; }
      if (this.anomaly) {
        const [ax, ay] = anomalyPull(an, this.px, this.py, this.bigPlayer ? 0.25 : 1);
        this.pvx += ax * dt; this.pvy += ay * dt;
        const d = Math.hypot(this.px - an.x, this.py - an.y);
        if (d < an.core + this.ship.r * 0.3 && this.coreCd <= 0 && this.outcome !== 'player') {
          // Schleuder: in Flugrichtung hinausgeschossen (kein Abprallen); wer fast steht, fliegt vom Kern weg
          const v = Math.hypot(this.pvx, this.pvy);
          const nx = v > 60 ? this.pvx / v : (this.px - an.x) / (d || 1), ny = v > 60 ? this.pvy / v : (this.py - an.y) / (d || 1);
          this.pvx = nx * CORE_FLING; this.pvy = ny * CORE_FLING;
          this.coreCd = 0.8;
          this.damagePlayer(CORE_DMG * this.enemyDmg, 1, [this.px - nx * this.ship.r * 0.5, this.py - ny * this.ship.r * 0.5]);
          this.fx.burst(this.px, this.py, '#c8a8ff', 14, 260, 1.4, 'spark', 0.4);
          sfx.hull();
        }
        for (const e of this.enemies) {
          if (e.parent || e.nest || e.plat || e.hive || e.boje) continue;
          const k = e.kind === 'boss' || e.kind === 'cargo' ? 0.08 : FIGHTERS.has(e.kind) ? 0.9 : 0.5;
          // Sog als eigene Drift (die Steuerung der Gegner hebt ihn sonst gleich wieder auf); klingt außerhalb ab
          const [ex, ey] = anomalyPull(an, e.x, e.y, k), damp = Math.exp(-0.9 * dt);
          e.gvx = (e.gvx ?? 0) * damp + ex * dt; e.gvy = (e.gvy ?? 0) * damp + ey * dt;
          e.x += e.gvx * dt; e.y += e.gvy * dt;
          const de = Math.hypot(e.x - an.x, e.y - an.y);
          if (de < an.core + e.r * 0.5 && e.kind !== 'boss' && e.kind !== 'cargo') {
            // in den Kern geraten: zerrissen bzw. schwer beschädigt
            this.logSrc = 'other';
            this.damageEnemy(e, (e.max + e.shMax) * 0.7, 1, 0.5);
            // in Flugrichtung hinausgeschleudert
            const mvx = e.vx + (e.gvx ?? 0), mvy = e.vy + (e.gvy ?? 0), mv = Math.hypot(mvx, mvy);
            const nx = mv > 40 ? mvx / mv : (e.x - an.x) / (de || 1), ny = mv > 40 ? mvy / mv : (e.y - an.y) / (de || 1);
            e.x = an.x + nx * (an.core + e.r + 4); e.y = an.y + ny * (an.core + e.r + 4);
            e.vx = nx * CORE_FLING; e.vy = ny * CORE_FLING; e.gvx = e.gvy = 0;
          }
        }
      }
    }
    if (this.cover.length) {
      const p = pushOut(this.cover, this.px, this.py, this.pvx, this.pvy, this.ship.r * (this.bigPlayer ? 0.5 : 0.8));
      if (p) { this.px = p.x; this.py = p.y; this.pvx = p.vx; this.pvy = p.vy; }
      for (const e of this.enemies) {
        if (e.parent || e.nest || e.plat || e.hive || e.boje) continue;
        const q = pushOut(this.cover, e.x, e.y, e.vx, e.vy, e.r * 0.8);
        if (q) { e.x = q.x; e.y = q.y; e.vx = q.vx; e.vy = q.vy; }
      }
    }
  }

  /** Strecke durch ein Wrack verdeckt? Länge bis zum Wrack (oder null) */
  private coverStop(x0: number, y0: number, a: number, len: number): number | null {
    if (!this.cover.length) return null;
    const t = coverHit(this.cover, x0, y0, x0 + Math.cos(a) * len, y0 + Math.sin(a) * len);
    return t == null ? null : t * len;
  }

  private spawnRocks(): void {
    const n = 16 + Math.floor(this.r() * 6);
    for (let i = 0; i < n; i++) {
      const r = 16 + this.r() * 26;
      const pts: number[] = [];
      for (let k = 0; k < 9; k++) pts.push(0.75 + this.r() * 0.35);
      const [x, y] = this.fieldPoint();
      const hp = ROCK_HP * (r / ROCK_R);
      this.rocks.push({ x, y, r, vx: (this.r() - 0.5) * 16, vy: (this.r() - 0.5) * 16, rot: this.r() * 6, vr: (this.r() - 0.5) * 0.6, pts, v: Math.floor(this.r() * (this.side === 'khaak' ? 6 : 5)), hp, max: hp, flash: 0, bumps: 0, bumpCd: 0 });
    }
  }

  private spawnMines(): void {
    const n = 14 + Math.floor(this.r() * 6);
    for (let i = 0; i < n; i++) {
      const [x, y] = this.fieldPoint();
      this.mines.push({ x, y, vx: (this.r() - 0.5) * 10, vy: (this.r() - 0.5) * 10, armed: -1, hp: 6 });
    }
  }

  // ---------- Einsätze: Bergung, Nest, Überfall ----------

  /** Wrackfeld mit Containern zwischen den Wracks (Bergung) */
  private spawnWreckField(): void {
    const cx = this.fX, cy = this.fY - 930;
    // die Wracks sind echte Deckung (wie im Wrackfeld-Abschnitt): Schüsse bleiben hängen, Schiffe gleiten ab
    for (let i = 0; i < 5; i++) {
      const w = makeWreck(0, 0, this.r);
      w.size *= 0.8;
      for (let k = 0; k < 30; k++) {
        const a = (i / 5) * Math.PI * 2 + this.r() * 0.8, d = 260 + this.r() * 560;
        const x = clamp(cx + Math.cos(a) * d * 1.3, 160, this.WW - 160), y = clamp(cy + Math.sin(a) * d * 0.75, 180, this.fY - 320);
        if (this.cover.every((q) => Math.hypot(q.x - x, q.y - y) > (q.size + w.size) * 0.55)) { w.x = x; w.y = y; this.cover.push(w); break; }
      }
    }
    for (let i = 0; i < CRATES; i++) {
      let x = 0, y = 0;
      for (let k = 0; k < 20; k++) {
        x = cx + (this.r() - 0.5) * 1700;
        y = cy + (this.r() - 0.5) * 900;
        if (this.cover.every((w) => Math.hypot(w.x - x, w.y - y) > w.size * 0.55 + 30) && this.crates.every((c) => Math.hypot(c.x - x, c.y - y) > 120)) break;
      }
      this.crates.push({ x, y, vx: (this.r() - 0.5) * 8, vy: (this.r() - 0.5) * 8, rot: this.r() * 6, hp: 60, tow: false, done: false });
    }
  }

  /** Container: treiben langsam; der Traktorstrahl koppelt nahe Container an, geschleppt hängen sie am Seil */
  private updateCrates(dt: number): void {
    let tow = this.crates.find((c) => c.tow);
    if (!tow && this.outcome !== 'player') {
      const near = this.crates.find((c) => !c.done && Math.hypot(c.x - this.px, c.y - this.py) < TOW_GRAB + this.ship.r);
      if (near) { near.tow = true; tow = near; sfx.pickup(); this.floats.add(this.px, this.py - 30, 'Traktorstrahl: Container angekoppelt', '#9ffff0', 13); }
    }
    for (const c of this.crates) {
      if (c.done) continue;
      if (c.tow) {
        // Seil: zieht den Container hinter dem Jäger her, wenn es gespannt ist
        const dx = this.px - c.x, dy = this.py - c.y, d = Math.hypot(dx, dy) || 1, len = TOW_LEN + this.ship.r;
        if (d > len) { const k = (d - len) / d; c.x += dx * k; c.y += dy * k; c.vx = this.pvx * 0.9; c.vy = this.pvy * 0.9; }
        c.vx *= Math.exp(-1.5 * dt); c.vy *= Math.exp(-1.5 * dt);
      }
      c.x = clamp(c.x + c.vx * dt, 20, this.WW - 20);
      c.y = clamp(c.y + c.vy * dt, 20, this.WH - 20);
      c.rot += dt * (c.tow ? 1.2 : 0.2);
      // abgeliefert: Container in der Abladezone (oder der Jäger fliegt dicht ans Schiff und übergibt ihn)
      const w = this.wards[0];
      if (c.tow && w && !w.dead && (Math.hypot(this.wx(w) - c.x, this.wy(w) - c.y) < TOW_DROP || Math.hypot(this.wx(w) - this.px, this.wy(w) - this.py) < 80)) {
        c.tow = false; c.done = true; this.crateDone++;
        this.gain(400, c.x, c.y, 'Container geborgen');
        this.floats.add(this.wx(w), this.wy(w) - 70, `Container geborgen (${this.crateDone}/${CRATES})`, '#6be38f', 15);
        this.fx.add({ x: c.x, y: c.y, color: '#6be38f', size: 8, kind: 'ring', max: 0.5 });
        sfx.chime();
      }
    }
  }

  private hitCrate(c: Crate, dmg: number): void {
    c.hp -= dmg;
    this.fx.burst(c.x, c.y, '#ffd27a', 3, 100, 1.2, 'spark', 0.2);
    if (c.hp > 0) return;
    c.done = true; c.tow = false; this.crateLost++;
    this.explode(c.x, c.y, '#ffb547', 0.9);
    this.floats.add(c.x, c.y - 20, 'Container verloren', '#ff9aa4', 14);
  }

  /** Langsamer, solange ein Container am Seil hängt */
  private get towing(): boolean { return this.mission === 'bergung' && this.crates.some((c) => c.tow); }

  /** Nest: großer Kern, rundum Brutöffnungen (spucken Drohnen) und zwei Strahltürme; Kern geschützt, solange die Teile stehen */
  // ---------- Hive: der Schlauch ----------

  /** wirksame halbe Breite des Schlauchs bei y (Schließmuskeln im eigenen Takt, Atmen, Einsturz) – ohne Seitenkammern */
  private tubeHwAt(y: number): number { return this.tube ? tubeHw(this.tube, y, this.gateTime, this.collapseY ?? undefined) : Infinity; }
  /** halbe Breite einer Seite samt offener Seitenkammern (visual: auch die verschlossenen, die hinter ihrer Membran liegen) */
  private sideAt(y: number, side: -1 | 1, visual = false): number {
    return this.tube ? tubeSide(this.tube, y, side, this.gateTime, this.collapseY ?? undefined, (i) => visual || this.pocketOpen[i]) : Infinity;
  }
  /** Unruhe-Stufe: 0 ruhig, 1 unruhig, 2 alarmiert */
  private get unrestLevel(): 0 | 1 | 2 { return this.unrest >= UNREST_ALARM ? 2 : this.unrest >= UNREST_STIR ? 1 : 0; }
  /** Unruhe erhöhen (Wand, Schüsse in die Wand, zerstörte Brutsäcke, Verweilen) */
  private stir(v: number): void {
    if (!this.tube || this.outcome) return;
    this.unrest = clamp(this.unrest + v, 0, 100);
    this.unrestMax = Math.max(this.unrestMax, this.unrest);
    this.calmT = 0;
  }

  /**
   * Hive anlegen („der schlafende Hive“): Kern samt Brutöffnungen und Lasertürmen in der Kammer oben, zwei Brutsäcke
   * und zwei Türme an den Wänden, zwei Kristallsperren, Schläfer an den Wänden und eine schlafende Kernwache, Funde im Gewebe
   */
  private spawnTube(): void {
    const t0 = this.tube!;
    // Abwechslung je Flug: Wand-, Boden- und Saumvariante aus der Lage des Schlauchs (ohne den Spielzufall zu verschieben)
    const vv = Math.abs(Math.sin(t0.entryY * 0.0137 + t0.waves[0][2] * 3.1)) % 1;
    selectHiveVariant(vv);
    this.hiveLook = { schlund: vv * 3 % 1 < 0.5 ? 'a' : 'b', herz: vv * 5 % 1 < 0.5 ? 'a' : 'b' };
    loadHiveTex();
    const t = this.tube!;
    this.section = 'none';
    this.spawnNest();
    // die Umgebung des Nests gibt es hier nicht (der Hive hat seine eigene)
    this.enemies = this.enemies.filter((e) => e.nest || e.parent?.nest);
    const wall = (y: number, side: -1 | 1, inset: number) => tubeCx(t, y) + side * Math.max(60, tubeHw0(t, y) - inset);
    // Brutsäcke: brüten nur, wenn der Hive alarmiert ist
    for (const sp of t.sacs) {
      const h = this.makeEnemy('boss', wall(sp.y, sp.side, 46), sp.y);
      const st = enemyStats('boss', this.level, { mini: true, tune: this.tune });
      h.hp = h.max = st.hp * 0.6; h.sh = h.shMax = st.sh * 0.4;
      h.r = 38; h.mini = true; h.hive = { img: sp.side < 0 ? 'khaak-nebennest-a-ki' : 'khaak-nebennest-b-ki' }; h.target = 'p';
      h.ang = this.r() * Math.PI * 2;
      h.broodT = 6 + this.r() * 4;
      this.enemies.push(h);
    }
    this.sacsLeft = t.sacs.length;
    // zwei eingewachsene Türme
    this.spawnPlats(t.turrets.map((sp, i) => [wall(sp.y, sp.side, 34), sp.y, (['dreifach', 'zwilling'] as (keyof typeof PLATS)[])[i % 2]] as [number, number, keyof typeof PLATS]));
    // Kristallsperren: Kristallbrocken quer über die Engstelle (freischießen)
    for (const y0 of t.chokes) {
      const cx = tubeCx(t, y0), hw = tubeHw0(t, y0);
      for (let x = cx - hw + 26; x <= cx + hw - 20; x += 44) {
        const r = 24 + this.r() * 10, y = y0 + (this.r() - 0.5) * 40;
        const pts: number[] = [];
        for (let k = 0; k < 9; k++) pts.push(0.75 + this.r() * 0.35);
        const hp = ROCK_HP * (r / ROCK_R) * 1.2;
        this.rocks.push({ x, y, r, vx: 0, vy: 0, rot: this.r() * 6, vr: 0, pts, v: 5, hp, max: hp, flash: 0, bumps: 0, bumpCd: 0 });
      }
    }
    // Schläfer an den Wänden, dazu die Kernwache (schläft, bis der Kern angegriffen wird)
    for (const sp of t.sleepers) this.addSleeper('kj', wall(sp.y, sp.side, 34), sp.y, sp.side);
    for (let k = 0; k < Math.min(3, 1 + this.level); k++) { const sd = k % 2 ? 1 : -1; this.addSleeper('kj', wall(t.coreY + 300 + k * 70, sd as -1 | 1, 90), t.coreY + 300 + k * 70, sd as -1 | 1, true); }
    // Seitenkammern: verschlossene erst nach dem Rätsel offen
    this.pocketOpen = t.pockets.map((p) => !p.locked);
    // Punkt in einer Kammer: von der Grundwand aus ein Stück (f) in die Ausbuchtung
    const inPocket = (i: number, y: number, f: number) => { const p = t.pockets[i]; return tubeCx(t, y) + p.side * (tubeHw0(t, y) + pocketExtra(p, y) * f); };
    // Funde: in Kammern tief drinnen, sonst an der Wand des Hauptschlauchs (das letzte Fragment in der Kernkammer)
    this.hiveDecor = this.makeHiveDecor();
    this.mapSeen = new Uint8Array(Math.ceil(t.WW / HIVE_MAP_CELL) * Math.ceil(t.WH / HIVE_MAP_CELL));
    this.mapPlan = null; this.grab = null; this.stickT = 0; this.echo = null; this.echoCd = 25;
    this.relics = t.relics.map((rl) => ({ x: rl.x != null ? rl.x : rl.pocket != null ? inPocket(rl.pocket, rl.y, 0.6) : wall(rl.y, rl.side, 22), y: rl.y, kind: rl.kind, log: rl.log, side: rl.side, got: false }));
    // Schläfernest: zwei Schläfer in der Kammer
    for (const [i, p] of t.pockets.entries()) if (p.content === 'nest') for (const dy of [-70, 70]) this.addSleeper('kj', inPocket(i, p.y + dy, 0.35), p.y + dy, p.side);
    // Sporenwolken: in der Sporenkammer und eine im Hauptschlauch
    this.spores = t.spores.map((sp) => ({ x: sp.pocket != null ? inPocket(sp.pocket, sp.y, 0.45) : tubeCx(t, sp.y) + sp.side * tubeHw0(t, sp.y) * 0.35, y: sp.y, r: 95, cd: 0 }));
    // Leuchtknoten vor der verschlossenen Kammer: an der Grundwand vor der Membran
    const lk = t.pockets.findIndex((p) => p.locked);
    this.nodes = lk < 0 ? [] : [-0.55, 0, 0.55].map((f, k) => { const p = t.pockets[lk], y = p.y + f * p.r; return { x: tubeCx(t, y) + p.side * (tubeHw0(t, y) - 85), y, step: t.nodeOrder[k], lit: false, flash: 0 }; });
    this.nodeNext = 0; this.nodeIn = -1;
    this.branchOpen = t.branches.map((b) => (b.kind === 'hidden' ? 0 : 1));
    this.branchGoal = [...this.branchOpen];
    this.bannerText = 'INS INNERE DES HIVES';
    this.bannerSub = 'Der Hive schläft – leise fliegen, Wände meiden, Schläfer nicht wecken';
  }

  /** schlafender Kha'ak-Jäger an der Wand, Bug zur Mitte (guard: Kernwache) */
  private addSleeper(kind: EKind, x: number, y: number, side: -1 | 1, guard = false): void {
    const e = this.makeEnemy(kind, x, y);
    e.target = 'p';
    e.ang = side > 0 ? Math.PI : 0;
    e.sleep = { x, y, guard, ang: e.ang };
    e.cd = 1e9;
    this.enemies.push(e);
  }

  /** Schläfer erwacht: löst sich aus der Wand und greift an */
  private wake(e: Enemy, why = ''): void {
    if (!e.sleep) return;
    if (!e.sleep.guard) this.woken++;
    e.sleep = undefined;
    e.cd = 1 + this.r() * 1.5;
    this.floats.add(e.x, e.y - 24, why || 'erwacht', '#ff9aa4', 12);
    // der Kokon reißt auf: Fetzen und Schleim
    if (this.tube) { sfx.flesh(0.8); for (let k = 0; k < 18; k++) this.fx.add({ x: e.x + (Math.random() - 0.5) * 30, y: e.y + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, color: Math.random() < 0.5 ? '#8a3a8a' : '#d9b8ff', size: 2 + Math.random() * 2.5, kind: 'spark', max: 0.9, drag: 2 }); }
    for (let k = 0; k < 6; k++) this.fx.add({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 80, vy: (Math.random() - 0.5) * 80, color: '#c77dff', size: 2.5, kind: 'spark', max: 0.5, drag: 2 });
  }

  /** Kern zerstört: der Hive stürzt ein – zurück zur Öffnung, bevor die Einsturzfront dich einholt */
  private startEscape(): void {
    const t = this.tube!;
    this.hiveEsc = true;
    this.escT = 0;
    this.collapseY = t.capY - HIVE_COLLAPSE_SPAN;
    this.banner = this.bannerMax = 2.4;
    this.bannerText = 'FLUCHT';
    this.bannerSub = 'Der Hive stürzt ein – hinaus durch die Öffnung!';
    // anderer Rückweg: die Verwachsungen reißen auf, dafür schließen sich die Umwege
    for (const [i, b] of t.branches.entries()) if (b.kind === 'loop') this.branchGoal[i] = 0;
    sfx.flesh(1);
    this.score.add(1000, 'Kern zerstört');
    this.shake = Math.max(this.shake, 0.8);
    sfx.alarm();
    vibrate(80);
  }

  /**
   * Hive je Bild: Unruhe (steigt durch Lärm, sinkt in Ruhe), Schläfer (wachen bei Unruhe, Nähe oder Treffern auf), Wände
   * (Spieler prallt ab, Gegner bleiben drin), Funde, Einsturz und Ausgang
   */
  private updateTube(dt: number): void {
    const t = this.tube!, hwAt = (y: number, sd: -1 | 1) => this.sideAt(y, sd);
    this.wallCd = Math.max(0, this.wallCd - dt);
    // Schließmuskeln: im alarmierten Hive schneller
    this.gateTime += dt * (this.unrestLevel === 2 ? 1.6 : 1);
    // Unruhe: Verweilen auf der Stelle macht unruhig, sonst klingt sie nach drei Sekunden Ruhe langsam ab
    const still = Math.hypot(this.pvx, this.pvy) < 25;
    this.lingerT = still ? this.lingerT + dt : 0;
    if (this.lingerT > 5) this.stir(2 * dt);
    this.calmT += dt;
    if (this.calmT > 3 && !this.hiveEsc) this.unrest = Math.max(0, this.unrest - 4 * dt);
    const lvl = this.unrestLevel;
    if (lvl > this.unrestLvlShown) {
      this.floats.add(this.px, this.py - 50, lvl === 2 ? 'Der Hive ist alarmiert!' : 'Der Hive wird unruhig …', lvl === 2 ? '#ff6a7a' : '#ffb547', 14);
      if (lvl === 2) sfx.alarm();
    }
    this.unrestLvlShown = lvl;
    // Schläfer: bleiben, wo sie sind; erwachen bei Unruhe in der Nähe, wenn du sie streifst oder sie getroffen werden
    for (const e of this.enemies) {
      const z = e.sleep;
      if (!z) continue;
      e.x = z.x; e.y = z.y; e.vx = e.vy = 0;
      const d = Math.hypot(e.x - this.px, e.y - this.py);
      const coreHit = z.guard && this.enemies.some((q) => q.nest && q.hp + q.sh < (q.max + q.shMax) * 0.97);
      if (e.hp < e.max || e.sh < e.shMax) this.wake(e, 'getroffen – erwacht');
      else if (d < 70) this.wake(e);
      else if (coreHit || (z.guard && d < 380)) this.wake(e, 'Kernwache erwacht');
      else if ((lvl >= 1 && d < 520) || (lvl === 2 && d < 1000)) this.wake(e);
    }
    // Einsturz: Front läuft von der Kuppel nach unten, langsamer als ein Jäger fliegt
    if (this.hiveEsc && this.collapseY != null) {
      this.escT += dt;
      if (this.escT > 3) this.collapseY += dt * this.speed * (0.4 + 0.06 * (this.level - 1)) * Math.min(1, (this.escT - 3) / 3);
      if (Math.random() < 0.4) this.shake = Math.max(this.shake, 0.08);
      // eingeholt: zerquetscht
      if (this.py < this.collapseY + HIVE_COLLAPSE_SPAN * 0.35) this.damagePlayer(70 * dt, 0.3);
      // Gegner hinter der Front gehen mit unter
      for (const e of [...this.enemies]) if (!e.parent && e.y < this.collapseY + 20 && this.enemies.includes(e)) this.killEnemyQuiet(e);
      // herabfallende Kristallbrocken vor dir (Hindernisse, keine Gegner)
      this.debrisT -= dt;
      if (this.debrisT <= 0) {
        this.debrisT = 2.2 + this.r() * 1.8;
        const y = this.py + 350 + this.r() * 300;
        if (y < t.entryY - 100) {
          const sd = this.r() < 0.5 ? -1 : 1, x = tubeCx(t, y) + sd * (tubeHw0(t, y) - 20), r = 16 + this.r() * 12, pts: number[] = [];
          for (let k = 0; k < 9; k++) pts.push(0.75 + this.r() * 0.35);
          const hp = ROCK_HP * (r / ROCK_R);
          this.rocks.push({ x, y, r, vx: -sd * (25 + this.r() * 30), vy: 10, rot: this.r() * 6, vr: (this.r() - 0.5), pts, v: 5, hp, max: hp, flash: 0, bumps: 0, bumpCd: 0 });
        }
      }
      if (this.py > t.entryY + 60 && !this.outcome) { this.winRound(); return; }
    }
    // Spieler: an den Wänden abprallen; Berührung kostet etwas Hülle und macht den Hive unruhig
    // Nebengänge: versteckte öffnen sich, wenn du nah bist; Scheingänge schließen sich kurz vor dir
    this.updateBranches(dt);
    const bo = (i: number) => this.branchOpen[i] ?? 0, cy = this.collapseY ?? undefined;
    // Spieler: an den Wänden abprallen; Berührung kostet etwas Hülle und macht den Hive unruhig
    const r = this.ship.r * 0.8, c = mazeClamp(t, this.px, this.py, r, hwAt, bo, cy, this.hiveEsc);
    if (c.hit || c.depth > 0) {
      // Wandnormale aus der Verschiebung: Geschwindigkeit in die Wand hinein wird zurückgeworfen
      const dx = c.x - this.px, dy = c.y - this.py, dl = Math.hypot(dx, dy), nx = dl > 0.01 ? dx / dl : -c.hit, ny = dl > 0.01 ? dy / dl : 0;
      this.px = c.x; this.py = c.y;
      if (c.hit) {
        const vn = this.pvx * nx + this.pvy * ny;
        if (vn < 0) { this.pvx -= 1.35 * vn * nx; this.pvy -= 1.35 * vn * ny; }
        if (this.wallCd <= 0) {
          this.wallCd = 0.8; this.wallHits++;
          this.damagePlayer(2 + this.level, 0.6, [this.px - nx * r, this.py - ny * r]);
          this.stir(8);
          vibrate(20);
          for (let k = 0; k < 8; k++) this.fx.add({ x: this.px - nx * r, y: this.py - ny * r, vx: nx * (40 + Math.random() * 90) + (Math.random() - 0.5) * 60, vy: ny * (40 + Math.random() * 90) + (Math.random() - 0.5) * 60, color: Math.random() < 0.5 ? '#d9a8ff' : '#7a33d6', size: 2 + Math.random() * 2, kind: 'spark', max: 0.4, drag: 3 });
        }
      }
    }
    // weiches Gewebe: durch die Lippen des Saums (ragen ~60 Punkte vor die eigentliche Wand) gleitet man hindurch – es
    // löst Fasern vom Schiff, kostet aber nichts und macht den Hive nicht unruhig
    this.tissueT -= dt;
    if (!c.hit && this.tissueT <= 0 && Math.hypot(this.pvx, this.pvy) > 30 && mazeClamp(t, this.px, this.py, 58, hwAt, bo, cy, this.hiveEsc).hit) {
      this.tissueT = 0.07;
      sfx.flesh(0.18);
      for (let k = 0; k < 2; k++) this.fx.add({ x: this.px + (Math.random() - 0.5) * 20, y: this.py + (Math.random() - 0.5) * 20, vx: -this.pvx * 0.2 + (Math.random() - 0.5) * 50, vy: -this.pvy * 0.2 + (Math.random() - 0.5) * 50, color: Math.random() < 0.5 ? '#8a3a8a' : '#5a2a6a', size: 1.5 + Math.random() * 2, kind: 'spark', max: 0.7, drag: 2.5 });
    }
    this.updateHiveMind(dt, hwAt, bo, cy);
    // Adern: einzelne Stellen flackern unregelmäßig auf; abgelaufene Wellen fallen weg
    this.veinT -= dt;
    if (this.veinT <= 0) {
      this.veinT = 0.35 + Math.random() * 1.1;
      const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 380;
      this.veinWaves.push({ x: this.px + Math.cos(a) * d, y: this.py + Math.sin(a) * d, t: 0, life: 0.5 + Math.random() * 0.7, wave: false, size: 50 + Math.random() * 70 });
    }
    for (const w of this.veinWaves) w.t += dt;
    this.veinWaves = this.veinWaves.filter((w) => w.t < w.life);
    // Raumklang: Tropfen, Knarzen, fernes Atmen – links oder rechts, mit der Unruhe dichter und lauter
    this.ambT -= dt;
    if (this.ambT <= 0) {
      const u = clamp(this.unrest / 100, 0, 1), k = Math.random();
      this.ambT = (1.4 + Math.random() * 3) * (1 - u * 0.4);
      sfx.hiveAmb(k < 0.5 ? 'drip' : k < 0.8 ? 'creak' : 'breath', (Math.random() - 0.5) * 1.6, 0.45 + 0.4 * u);
    }
    // Gegner bleiben im Labyrinth (Strukturen und Schläfer sitzen fest)
    for (const e of this.enemies) {
      if (e.parent || e.plat || e.hive || e.nest || e.sleep) continue;
      const q = mazeClamp(t, e.x, e.y, e.r * 0.8, hwAt, bo, cy, true);
      if (q.hit || q.depth > 0) {
        const dx = q.x - e.x, dy = q.y - e.y, dl = Math.hypot(dx, dy);
        e.x = q.x; e.y = q.y;
        if (dl > 0.01) { const nx = dx / dl, ny = dy / dl, vn = e.vx * nx + e.vy * ny; if (vn < 0) { e.vx -= 1.5 * vn * nx; e.vy -= 1.5 * vn * ny; } }
      }
    }
    // Raketen schlagen in die Wände ein
    for (const m of [...this.missiles]) if (!inMaze(t, m.x, m.y, 0, hwAt, bo, cy)) { this.explode(m.x, m.y, '#d9a8ff', 0.4, false); this.missiles.splice(this.missiles.indexOf(m), 1); this.stir(4); }
    for (const m of [...this.eMissiles]) if (!inMaze(t, m.x, m.y, 0, hwAt, bo, cy)) { this.explode(m.x, m.y, '#d9a8ff', 0.4, false); this.eMissiles.splice(this.eMissiles.indexOf(m), 1); }
    // alarmiert: höchstens alle 25 s ein kleiner Späher-Trupp aus der Tiefe vor dir
    this.alarmCd = Math.max(0, this.alarmCd - dt);
    if (lvl === 2 && this.alarmCd <= 0 && !this.hiveEsc) {
      this.alarmCd = 25;
      const y = Math.max(t.capY + 300, this.py - 700);
      for (let k = 0; k < 3; k++) this.spawnTubeFoe('ks', y - k * 40, k);
      this.floats.add(this.px, this.py - 40, 'Späher kommen!', '#ff9aa4', 14);
    }
    // Funde: einsammeln, wenn du nah heranfliegst
    for (const rl of this.relics) {
      if (rl.got || Math.hypot(rl.x - this.px, rl.y - this.py) > 70) continue;
      rl.got = true;
      if (rl.kind === 'kristall') { this.score.add(250, 'Funde im Hive'); this.floats.add(rl.x, rl.y - 30, 'Kristallnest +250', '#9ff0ff', 13); }
      else {
        this.score.add(400, 'Funde im Hive');
        this.logShow = { text: HIVE_LOGS[rl.log ?? 0], t: 0.4, hold: true };
        // Ilms Plan: das Radar zeigt ab jetzt alle Gänge
        if (rl.log === 2) {
          const C = HIVE_MAP_CELL, W = Math.ceil(t.WW / C), H = Math.ceil(t.WH / C), plan = new Uint8Array(W * H);
          const hw = (y: number, sd: -1 | 1) => this.sideAt(y, sd), open = (i: number) => (t.branches[i].kind === 'false' ? 0 : 1);
          for (let gy = 0; gy < H; gy++) for (let gx = 0; gx < W; gx++) if (inMaze(t, (gx + 0.5) * C, (gy + 0.5) * C, 0, hw, open)) plan[gy * W + gx] = 1;
          this.mapPlan = plan;
        }
        this.keys.clear(); this.mouseFire = false;
        const n = this.relics.filter((q) => q.kind === 'log' && q.got).length;
        // alle Fragmente: die Naht des Kerns ist bekannt
        if (n >= HIVE_FRAGMENTS && !this.coreWeak) { this.coreWeak = true; this.score.add(1000, 'Funde im Hive'); this.floats.add(this.px, this.py - 60, 'Alle Fragmente: Schwachstelle des Kerns bekannt', '#ffd27a', 14); }
        else this.floats.add(rl.x, rl.y - 30, `Logbuch-Fragment ${n}/${HIVE_FRAGMENTS}`, '#ffd27a', 13);
      }
      sfx.pickup();
    }
    if (this.logShow && !this.logShow.hold) { this.logShow.t -= dt; if (this.logShow.t <= 0) this.logShow = null; }
    this.hiveTrack?.tension(this.unrest / 100);
    // Leuchtknoten: darüberfliegen. Der richtige (Reihenfolge nach Blinkzahl) leuchtet dauerhaft, ein falscher lässt alle
    // erlöschen und macht den Hive unruhig. Kein Hinweis – das Blinken ist der einzige Anhaltspunkt.
    for (const nd of this.nodes) nd.flash = Math.max(0, nd.flash - dt);
    if (this.nodes.length && !this.nodes.every((q) => q.lit)) {
      const lk = t.pockets.findIndex((q) => q.locked);
      const inside = this.nodes.findIndex((q) => Math.hypot(q.x - this.px, q.y - this.py) < 46);
      if (inside !== this.nodeIn) {
        this.nodeIn = inside;
        const nd = inside >= 0 ? this.nodes[inside] : null;
        if (nd && !nd.lit) {
          if (nd.step === this.nodeNext) {
            nd.lit = true; nd.flash = 0.6; this.nodeNext++;
            sfx.tick();
            if (this.nodeNext >= this.nodes.length) {
              this.pocketOpen[lk] = true;
              const p = t.pockets[lk];
              for (let k = 0; k < 24; k++) { const y = p.y + (Math.random() - 0.5) * 2 * p.r, x = tubeCx(t, y) + p.side * tubeHw0(t, y); this.fx.add({ x, y, vx: p.side * (20 + Math.random() * 60), vy: (Math.random() - 0.5) * 40, color: Math.random() < 0.5 ? '#b46bff' : '#9ff0ff', size: 2 + Math.random() * 2, kind: 'spark', max: 0.8, drag: 1.5 }); }
              sfx.pickup();
            }
          } else {
            for (const q of this.nodes) { q.lit = false; q.flash = 0.4; }
            this.nodeNext = 0;
            this.stir(6);
            sfx.radioStatic();
          }
        }
      }
    }
    // Sporenwolken: hindurchfliegen dämpft die Unruhe (danach wachsen sie langsam nach)
    for (const sp of this.spores) {
      sp.cd = Math.max(0, sp.cd - dt);
      if (sp.cd <= 0 && Math.hypot(sp.x - this.px, sp.y - this.py) < sp.r) {
        sp.cd = 30;
        this.unrest = Math.max(0, this.unrest - 30);
        this.floats.add(this.px, this.py - 40, 'Sporen dämpfen die Unruhe', '#9fffc8', 13);
      }
    }
    // Herzschlag: zum Kern hin lauter und schneller, unruhig hektischer
    const near = 1 - clamp((this.py - t.coreY) / (t.entryY - t.coreY), 0, 1);
    this.beatPulse = Math.max(0, this.beatPulse - dt * 2.2);
    this.beatT -= dt;
    if (this.beatT <= 0) {
      this.beatT = Math.max(0.45, 1.9 - 1.0 * near - this.unrest * 0.006 - (this.hiveEsc ? 0.6 : 0));
      this.beatPulse = 1;
      sfx.heartbeat(0.2 + 0.7 * near);
      // Herzschlag: zwei, drei Wellen laufen von zufälligen Stellen aus durch die Adern
      for (let k = 0, n = 2 + (Math.random() < 0.5 ? 1 : 0); k < n; k++) {
        const a = Math.random() * Math.PI * 2, d = 150 + Math.random() * 320;
        this.veinWaves.push({ x: this.px + Math.cos(a) * d, y: this.py + Math.sin(a) * d, t: -k * 0.15 - Math.random() * 0.2, life: 1.3 + Math.random() * 0.6, wave: true, size: 240 + Math.random() * 160 });
      }
    }
    // unheimliche Ereignisse, solange es ruhig ist
    if (this.hEvent) { this.updateHiveEvent(dt); this.hEvent.t -= dt; if (this.hEvent.t <= 0) this.hEvent = null; }
    this.eventT -= dt;
    if (this.eventT <= 0 && !this.hEvent && !this.hiveEsc && this.unrestLevel === 0) {
      this.eventT = 8 + this.r() * 8;
      this.startHiveEvent();
    }
  }

  /**
   * Hive zeichnen (Code-Grafik, bis Bilder da sind): dunkler Innenraum mit Licht vom Kern und schwebenden Sporen,
   * organische Wände mit glühendem Saum, pulsierenden Adern und Kristallzacken, Schließmuskeln (warnen vor dem Zuziehen),
   * die Einsturzfront und – bei der Flucht – die helle Öffnung nach draußen
   */
  private drawTube(ctx: CanvasRenderingContext2D, t: number): void {
    const T = this.tube!, time = this.time;
    // nur gezeichnet, was im Licht liegen kann – darüber hinaus ist es schwarz (spart beim Herauszoomen viel)
    const LR = HIVE_LIGHT_R + 120;
    const vx0 = Math.max(this.camX - 80, this.px - LR), vx1 = Math.min(this.camX + this.w / this.zoom + 80, this.px + LR), vy0 = Math.max(this.camY - 80, this.py - LR), vy1 = Math.min(this.camY + this.h / this.zoom + 80, this.py + LR);
    const hash = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
    ctx.save();
    // Kacheln und Saum: bilinear mit Mipmaps (bei „hoch“ rechnet der Browser vergrößerte Muster bikubisch – über den ganzen
    // Bildschirm zu teuer); die Kacheln sind so groß angelegt, dass sie fast immer nur verkleinert werden
    ctx.imageSmoothingQuality = 'medium';
    // Hive-Inneres auf der Grafikkarte (WebGL-Ebene unter dieser Fläche): Boden, Kern, Herz, Wände, Saum, Gänge
    if (this.glOn) this.drawTubeGL(ctx, vx0, vy0, vx1, vy1);
    else {
    // Innenraum: dunkel, oberhalb der Öffnung (darunter bleibt der freie Raum mit Sternen)
    const yIn = Math.min(vy1, T.entryY + 40);
    if (yIn > vy0) {
      const g = ctx.createLinearGradient(0, T.entryY + 40, 0, T.entryY - 500);
      g.addColorStop(0, 'rgba(4,1,9,0)'); g.addColorStop(1, 'rgba(4,1,9,0.96)');
      const floor = hiveFloorPattern(ctx, this.camX, this.camY);
      if (floor) {
        // Boden: feuchte Membran mit Adern (fertige Kachel, ein Durchgang), zur Öffnung hin ausgeblendet
        const yF = Math.min(yIn, T.entryY - 300);
        ctx.fillStyle = floor;
        // in der Kernkammer liegt ihr eigener Boden – dort nicht doppelt zeichnen
        const yK = hiveTex.kernboden ? Math.max(vy0, T.coreY + 120) : vy0;
        if (yF > yK) ctx.fillRect(vx0, yK, vx1 - vx0, yF - yK);
        for (let k = 0; k < 6; k++) { const a = T.entryY - 300 + k * 57, b = a + 57; if (b < vy0 || a > yIn) continue; ctx.globalAlpha = 1 - (k + 0.5) / 6; ctx.fillRect(vx0, Math.max(vy0, a), vx1 - vx0, Math.min(yIn, b) - Math.max(vy0, a)); }
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = g;
        ctx.fillRect(vx0, vy0, vx1 - vx0, yIn - vy0);
      }
      // Licht vom Kern: je näher, desto heller; pulsiert mit dem Herzschlag des Hives
      const beat = 0.5 + 0.5 * Math.sin(time * (this.hiveEsc ? 7 : 2.4));
      const KR = 700, kg = ctx.createRadialGradient(this.fX, this.fY, 0, this.fX, this.fY, KR);
      kg.addColorStop(0, rgba('#b45cff', 0.16 + 0.07 * beat)); kg.addColorStop(0.35, rgba('#6a2bb0', 0.05)); kg.addColorStop(1, rgba('#2a0f4a', 0));
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = kg;
      if (Math.abs(this.fY - (vy0 + vy1) / 2) < KR + (vy1 - vy0)) { ctx.beginPath(); ctx.arc(this.fX, this.fY, KR, 0, Math.PI * 2); ctx.fill(); }
      // Sporen: schweben und glimmen (festes Raster, damit sie nicht springen)
      const cell = 150;
      for (let gy = Math.floor(vy0 / cell); gy <= Math.ceil(Math.min(yIn, vy1) / cell); gy++) for (let gx = Math.floor(vx0 / cell); gx <= Math.ceil(vx1 / cell); gx++) {
        const h = hash(gx * 73 + gy * 151), x = (gx + hash(gx * 11 + gy)) * cell + Math.sin(time * 0.4 + h * 9) * 18, y = (gy + hash(gy * 7 + gx * 3)) * cell + Math.cos(time * 0.3 + h * 5) * 14;
        const a = 0.15 + 0.2 * (0.5 + 0.5 * Math.sin(time * 1.5 + h * 20));
        ctx.fillStyle = rgba(h < 0.5 ? '#c79bff' : '#7fd8ff', a);
        ctx.beginPath(); ctx.arc(x, y, 1.2 + h * 1.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // Kernkammer: eigener Boden (zur Kammer hin eingeblendet), darunter das Herz und ein pochender Adernkranz
    if (vy0 < T.coreY + HIVE_CHAMBER_RAMP && hiveTex.kernboden) {
      const kp = hivePattern(ctx, 'kernboden');
      if (kp) {
        kp.setTransform(new DOMMatrix().translate(this.camX * 0.15, this.camY * 0.15).scale(760 / hiveTex.kernboden.width));
        ctx.fillStyle = kp;
        const y1 = T.coreY + 120;
        if (y1 > vy0) ctx.fillRect(vx0, vy0, vx1 - vx0, Math.min(vy1, y1) - vy0);
        for (let k = 0; k < 8; k++) { const a = y1 + k * 50, b = a + 50; if (b < vy0 || a > vy1) continue; ctx.globalAlpha = 1 - (k + 0.5) / 8; ctx.fillRect(vx0, a, vx1 - vx0, 50); }
        ctx.globalAlpha = 1;
      }
    }
    {
      const core = this.enemies.find((q) => q.nest);
      if (core && Math.abs(core.y - (vy0 + vy1) / 2) < 1400) {
        // Herz und Adernkranz einmal zu einem Bild zusammengesetzt: ein Zeichenaufruf, pocht durch leichtes Anschwellen
        const heartImg = hiveHeart(this.hiveLook.herz);
        if (heartImg) {
          const sz = 1300 * (1 + 0.03 * this.beatPulse);
          ctx.save(); ctx.translate(core.x, core.y);
          ctx.drawImage(heartImg, -sz / 2, -sz / 2, sz, sz); ctx.restore();
        }
      }
    }
    }
    // Wände: links und rechts der Mittellinie bis an den Bildrand, die Kuppel oben
    const ys: number[] = [], step = 14, yA = Math.floor(vy0 / 14) * 14, yB = Math.min(vy1, T.entryY + 160);
    for (let y = yA; y <= yB; y += step) ys.push(y);
    if (yB > yA) {
      const L: [number, number][] = [], R: [number, number][] = [];
      for (const y of ys) {
        // unter der Öffnung: Außenhülle, die nach außen zurückweicht (die Öffnung wird weit)
        const out = y > T.entryY ? (y - T.entryY) * 2.2 : 0, yy = Math.min(y, T.entryY);
        const cx = tubeCx(T, yy);
        L.push([cx - this.sideAt(yy, -1, true) - out, y]); R.push([cx + this.sideAt(yy, 1, true) + out, y]);
      }
      // Wand: festes, organisches Gewebe – dunkel in der Tiefe, zum Saum hin violett, mit Zellen und Glutpunkten.
      // Sparsam gezeichnet: die Tiefe als breite, weiche Striche entlang des Saums (statt je Streifen einen Verlauf), alle
      // Zellen in einem Pfad, die glimmenden als fertiges Glutbild
      if (!this.glOn) {
      const wallPat = hivePattern(ctx, 'wand');
      const wallFill = (pts: [number, number][], edgeX: number) => {
        ctx.save();
        ctx.beginPath(); ctx.moveTo(edgeX, pts[0][1]);
        for (const [x, y] of pts) ctx.lineTo(x, y);
        ctx.lineTo(edgeX, pts[pts.length - 1][1]); ctx.closePath();
        if (wallPat) {
          // Gewebe mit Adern (fertige Kachel, ein Durchgang)
          ctx.fillStyle = wallPat; ctx.fill();
          ctx.clip();
          ctx.globalCompositeOperation = 'lighter';
          // Glanz: nasse Grate leuchten im Scheinwerfer auf (zwei Stufen, außen schwächer)
          const gl = hivePattern(ctx, 'glanz');
          if (gl) {
            ctx.fillStyle = gl;
            for (const [half, al] of [[0.5, 0.07], [0.36, 0.08], [0.22, 0.09], [0.1, 0.09]] as const) {
              ctx.globalAlpha = al;
              ctx.beginPath(); ctx.moveTo(this.px, this.py); ctx.arc(this.px, this.py, HIVE_LIGHT_R, this.aimA - half, this.aimA + half); ctx.closePath(); ctx.fill();
            }
          }
          // Adern: Wellen laufen als Ringe durchs Netz, einzelne Stellen flackern auf; mit der Unruhe röter
          const u = clamp(this.unrest / 100, 0, 1), ad = hivePattern(ctx, 'adern'), ar = hivePattern(ctx, 'adernRot');
          for (const w of this.veinWaves) {
            if (w.t <= 0) continue;
            const f = w.t / w.life, path = new Path2D();
            if (w.wave) {
              // Ring: wächst nach außen, wird dabei breiter und blasser
              const r = 30 + f * w.size, bw = 40 + f * 50;
              path.arc(w.x, w.y, r + bw / 2, 0, Math.PI * 2); path.arc(w.x, w.y, Math.max(0, r - bw / 2), 0, Math.PI * 2, true);
            } else path.arc(w.x, w.y, w.size, 0, Math.PI * 2);
            const a = w.wave ? 0.7 * (1 - f) * Math.min(1, f * 6) : 0.5 * Math.sin(Math.PI * f);
            if (ad) { ctx.globalAlpha = a * (1 - u); ctx.fillStyle = ad; ctx.fill(path); }
            if (ar && u > 0.05) { ctx.globalAlpha = a * u * 1.2; ctx.fillStyle = ar; ctx.fill(path); }
          }
          ctx.restore();
          return;
        }
        ctx.fillStyle = '#120720';
        ctx.fill();
        ctx.restore();
      };
      wallFill(L, vx0); wallFill(R, vx1);
      // Nebengänge: durch die Wand gebrochen – Saum nur außerhalb des Hauptschlauchs, innen dunkel
      const inner = new Path2D();
      L.forEach(([x, y], i) => (i ? inner.lineTo(x, y) : inner.moveTo(x, y)));
      for (let i = R.length - 1; i >= 0; i--) inner.lineTo(R[i][0], R[i][1]);
      inner.closePath();
      // Schatten am Wandfuß: der Boden dunkelt zur Wand hin weich ab (nur im Hauptschlauch, nicht über Gangmündungen)
      if (wallPat) {
        const foot = new Path2D(), boAo = (i: number) => this.branchOpen[i] ?? 0;
        for (const pts of [L, R]) {
          let on = false;
          for (const [x, y] of pts) {
            const ok = y >= T.capY && y <= T.entryY && inBranch(T, x, y, -30, boAo) < 0;
            if (ok && on) foot.lineTo(x, y); else if (ok) { foot.moveTo(x, y); on = true; } else on = false;
          }
        }
        ctx.save(); ctx.clip(inner);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        for (const [w, a] of [[170, 0.22], [90, 0.25], [36, 0.3]] as const) { ctx.strokeStyle = `rgba(2,0,6,${a})`; ctx.lineWidth = w; ctx.stroke(foot); }
        ctx.restore();
      }
      // Gänge zeichnen (mit Texturen erst nach dem Saum der Hauptwände: der Gangboden schneidet hineinragende Saumstücke ab)
      const drawBranches = () => {
      for (const [i, b] of T.branches.entries()) {
        const o = this.branchOpen[i] ?? 0;
        if (o <= 0.02 || b.box[2] < vx0 || b.box[0] > vx1 || b.box[3] < vy0 || b.box[1] > vy1) continue;
        const path = new Path2D(), hw = b.hw * o, end = b.pts[b.pts.length - 1];
        b.pts.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        // ohne Texturen: gezeichneter Saum außerhalb des Hauptschlauchs (mit Texturen übernimmt das der Saumstreifen)
        if (!wallPat) {
          ctx.save();
          const clip = new Path2D(); clip.rect(vx0, vy0, vx1 - vx0, vy1 - vy0); clip.addPath(inner);
          ctx.clip(clip, 'evenodd');
          for (const [w, col] of [[22, '#3a1860'], [8, '#5a2a8a']] as const) {
            ctx.strokeStyle = col; ctx.lineWidth = 2 * hw + w; ctx.stroke(path);
            if (b.endR) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(end[0], end[1], b.endR * o + w / 2, 0, Math.PI * 2); ctx.fill(); }
          }
          ctx.restore();
        }
        // Gang: Boden wie im Hauptschlauch (Textur), sonst dunkel
        const fl = hiveFloorPattern(ctx, this.camX, this.camY) ?? '#05020a';
        ctx.strokeStyle = fl; ctx.lineWidth = 2 * hw; ctx.stroke(path);
        if (b.endR) { ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(end[0], end[1], b.endR * o, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
      };
      if (!hiveBaked.saum) drawBranches();
      const bo = (i: number) => this.branchOpen[i] ?? 0;
      // Saum: Gewebelippe mit Hörnern entlang jeder Kante, ins Innere gerichtet (Streifen in Stücken entlang der Kante)
      const saum = hiveBaked.saum;
      if (saum) {
        const H = HIVE_SAUM_H, tw = (saum.width / saum.height) * H, k = saum.width / tw;
        // byY: Musterlage nach der Höhe (Hauptwände – fest im Raum, rutscht nicht mit, wenn das Bild weiterwandert),
        // sonst nach der Weglänge ab dem festen Anfang (Nebengänge, Endkammern)
        const strip = (pts: [number, number][], cx: (x: number, y: number) => [number, number], skip: (x: number, y: number) => boolean, byY = false, fade?: (y: number) => number) =>
          saumWalk(pts, tw, cx, skip, byY, fade, (x0, y0, tx, ty, nx, ny, len, seg, al) => {
            let sx = (seg % tw) * k, rest = len + 1.5, off = 0;
            ctx.save();
            ctx.globalAlpha = al;
            ctx.transform(tx, ty, -nx, -ny, x0, y0);
            while (rest > 0.01) {
              const w = Math.min(rest, (saum.width - sx) / k);
              ctx.drawImage(saum, sx, 0, w * k, saum.height, off, -H * 0.55, w + 0.6, H);
              rest -= w; off += w; sx = 0;
            }
            ctx.restore();
          });
        const mid = (_x: number, y: number): [number, number] => [tubeCx(T, Math.min(y, T.entryY)), y];
        // an Verwachsungen kein Saum: dort stoßen die Wände massiv zusammen (sonst sähe es aus wie ein weicher Durchgang)
        const sealed = (y: number) => !this.hiveEsc && T.seals.some((z) => Math.abs(y - z) < 90);
        // zur Verwachsung hin blendet der Saum weich aus, statt abrupt zu enden
        const sealFade = (y: number) => (this.hiveEsc ? 1 : T.seals.reduce((m, z) => Math.min(m, clamp((Math.abs(y - z) - 90) / 220, 0, 1)), 1));
        const inB = (x: number, y: number) => inBranch(T, x, y, -14, bo) >= 0 || y > T.entryY || sealed(y);
        // kurze Stücke (~14 Punkte): folgen der Kurve, ohne Lücken an den Knicken
        strip(L.filter((q) => q[1] >= T.capY), mid, inB, true, sealFade);
        strip(R.filter((q) => q[1] >= T.capY), mid, inB, true, sealFade);
        drawBranches();
        // Saum der Nebengänge nur außerhalb des Hauptschlauchs (ragt sonst an der Mündung in den Schlauch)
        ctx.save();
        const outer = new Path2D(); outer.rect(vx0, vy0, vx1 - vx0, vy1 - vy0); outer.addPath(inner);
        ctx.clip(outer, 'evenodd');
        const hwIn = (y: number, sd: -1 | 1) => this.sideAt(y, sd, true);
        for (const [i, b] of T.branches.entries()) {
          const o = bo(i);
          if (o <= 0.02 || b.box[2] < vx0 || b.box[0] > vx1 || b.box[3] < vy0 || b.box[1] > vy1) continue;
          const hw = b.hw * o;
          for (const sd of [-1, 1]) {
            const off: [number, number][] = b.pts.map(([px, py], kk) => {
              const [ax, ay] = b.pts[Math.max(0, kk - 1)], [bx, by] = b.pts[Math.min(b.pts.length - 1, kk + 1)], l = Math.hypot(bx - ax, by - ay) || 1;
              return [px - ((by - ay) / l) * sd * hw, py + ((bx - ax) / l) * sd * hw];
            });
            // halbiert (Stücke von ~20 Punkten), damit der Saum der Biegung folgt
            const pts: [number, number][] = [];
            off.forEach((q, kk) => { pts.push(q); const nx = off[kk + 1]; if (nx) pts.push([(q[0] + nx[0]) / 2, (q[1] + nx[1]) / 2]); });
            const near = (x: number, y: number): [number, number] => { let best = b.pts[0], bd = Infinity; for (const q of b.pts) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < bd) { bd = d; best = q; } } return [best[0], best[1]]; };
            strip(pts, near, (x, y) => inTubeAt(T, x, y, hwIn));
          }
          if (b.endR) {
            const [ex, ey] = b.pts[b.pts.length - 1], R0 = b.endR * o, n = Math.max(12, Math.ceil(R0 / 14)), ring: [number, number][] = [];
            for (let kk = 0; kk <= n * 2; kk++) { const a = (kk / (n * 2)) * Math.PI * 2; ring.push([ex + Math.cos(a) * R0, ey + Math.sin(a) * R0]); }
            strip(ring, () => [ex, ey], (x, y) => nearBranchCorridor(b, x, y, hw));
          }
        }
        ctx.restore();
      }
      // Kuppel oberhalb der Kammer
      // (über der Kuppel ist alles Wand: die Wandflächen reichen bis an den Bildrand)
      if (vy0 < T.capY && !hiveBaked.wand) { ctx.fillStyle = '#0c0517'; ctx.fillRect(vx0, vy0, vx1 - vx0, T.capY - vy0 + 2); }
      }
      // verschlossene Kammern: schimmernde Membran über der Öffnung (dahinter dunkel die Kammer)
      for (const [i, p] of T.pockets.entries()) {
        if (this.pocketOpen[i] || p.y + p.r < vy0 || p.y - p.r > vy1) continue;
        ctx.beginPath();
        for (let y = p.y - p.r; y <= p.y + p.r; y += 10) { const x = tubeCx(T, y) + p.side * this.tubeHwAt(y); if (y === p.y - p.r) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        for (let y = p.y + p.r; y >= p.y - p.r; y -= 10) ctx.lineTo(tubeCx(T, y) + p.side * this.sideAt(y, p.side, true), y);
        ctx.closePath();
        const mem = projectileSprite('hive-membran');
        if (mem) {
          // Membran (Bild): über die Kammeröffnung gespannt, langsam pulsierend
          ctx.save(); ctx.clip();
          const mx = tubeCx(T, p.y) + p.side * (this.tubeHwAt(p.y) + p.depth * 0.4), R0 = Math.max(p.r, p.depth) * 1.25, sc = 1 + 0.03 * Math.sin(time * 1.6);
          ctx.translate(mx, p.y); ctx.rotate(time * 0.05); ctx.scale(sc, sc);
          ctx.globalAlpha = 0.95;
          ctx.beginPath(); ctx.arc(0, 0, R0, 0, Math.PI * 2); ctx.clip();
          ctx.drawImage(mem, -R0, -R0, R0 * 2, R0 * 2);
          ctx.restore();
          continue;
        }
        ctx.fillStyle = 'rgba(70,24,120,0.72)';
        ctx.fill();
        ctx.strokeStyle = rgba('#c79bff', 0.35 + 0.15 * Math.sin(time * 2.2)); ctx.lineWidth = 2;
        ctx.stroke();
        // Adern im Häutchen
        ctx.strokeStyle = 'rgba(199,155,255,0.25)'; ctx.lineWidth = 1;
        for (let k = -2; k <= 2; k++) { ctx.beginPath(); for (let y = p.y - p.r * 0.85; y <= p.y + p.r * 0.85; y += 12) { const x = tubeCx(T, y) + p.side * (this.tubeHwAt(y) + 12 + k * 9 + Math.sin(y * 0.05 + k) * 4); if (y === p.y - p.r * 0.85) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); }
      }
      // glühender Saum (weiter Schein, Saum, heller Kern) und Adern – nur ohne Texturen (dann zeigt der Saumstreifen die Kante)
      if (!hiveBaked.wand) {
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const edge = (pts: [number, number][]) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); };
      ctx.globalCompositeOperation = 'lighter';
      for (const [w, col, a] of [[18, '#9a4dff', 0.12], [6, '#7a33d6', 0.55], [1.8, '#e6c8ff', 0.6 + 0.2 * Math.sin(time * 2)]] as const) {
        ctx.strokeStyle = rgba(col, a); ctx.lineWidth = w;
        edge(L); edge(R);
      }
      // Adern in der Wand: wandernde Lichtpulse
      for (const [pts, sd] of [[L, -1], [R, 1]] as const) {
        for (let i = 0; i < pts.length - 1; i++) {
          const [x, y] = pts[i], [x2, y2] = pts[i + 1];
          if (y > T.entryY) break;
          const off = 22 + 10 * Math.sin(y * 0.021), off2 = 22 + 10 * Math.sin(y2 * 0.021);
          const a = 0.12 + 0.4 * Math.max(0, Math.sin(y * 0.018 + time * (this.hiveEsc ? 9 : 3)));
          ctx.strokeStyle = rgba(this.hiveEsc ? '#ff7a5c' : '#a050ff', a); ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(x + sd * off, y); ctx.lineTo(x2 + sd * off2, y2); ctx.stroke();
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      }
    }
    // Verwachsungen: Plattengewebe über der Stelle, an der der Schlauch zugewachsen ist (bei der Flucht aufgerissen)
    const seal = hiveBaked.verwachsung;
    if (seal && !this.hiveEsc) for (const z of T.seals) {
      if (z < vy0 - 400 || z > vy1 + 400) continue;
      const R0 = tubeHw0(T, z) + 150;
      ctx.save(); ctx.translate(tubeCx(T, z), z); ctx.rotate(z * 0.01);
      ctx.drawImage(seal, -R0, -R0 * 0.8, R0 * 2, R0 * 1.6);
      ctx.restore();
    }
    // Echo-Schläfer: dunkle Gestalt eines Kha'ak-Jägers, immer zum Jäger gewandt (nur im Licht zu sehen)
    if (this.echo) {
      const model = this.enemies.find((q) => q.sleep), spr = model ? enemySprite(this.spriteKey(model), 'khaak') : null;
      if (spr && model) {
        const sz = model.r * spr.scale;
        ctx.save(); ctx.translate(this.echo.x, this.echo.y); ctx.rotate(Math.atan2(this.py - this.echo.y, this.px - this.echo.x) + Math.PI / 2);
        // dunkle, halb durchsichtige Gestalt (ohne Bildfilter – der ist auf dem Handy teuer)
        ctx.globalAlpha = 0.5;
        ctx.drawImage(spr.img, -sz / 2, -sz / 2 - spr.oy * sz, sz, sz);
        ctx.restore();
      }
    }
    // lebende Wand: Fasern vom Gewebe zum Jäger
    if (this.grab) {
      const g = this.grab, n = 5;
      ctx.save(); ctx.lineCap = 'round';
      for (let k = 0; k < n; k++) {
        const off = (k - (n - 1) / 2) * 16, w = Math.sin(time * 6 + k) * 10, tx = this.px + (Math.random() - 0.5) * 6, ty = this.py + (Math.random() - 0.5) * 6;
        const nx = -(ty - g.y), ny = tx - g.x, nl = Math.hypot(nx, ny) || 1;
        ctx.strokeStyle = k % 2 ? 'rgba(90,30,90,0.9)' : 'rgba(140,60,140,0.85)'; ctx.lineWidth = 3 - Math.abs(off) / 20;
        ctx.beginPath(); ctx.moveTo(g.x + (nx / nl) * off, g.y + (ny / nl) * off);
        ctx.quadraticCurveTo((g.x + tx) / 2 + (nx / nl) * (off + w), (g.y + ty) / 2 + (ny / nl) * (off + w), tx, ty); ctx.stroke();
      }
      ctx.restore();
    }
    // Einflug: Schlund aus Gewebe, Zähnen und Kristall um die Öffnung (Loch frei – man fliegt hindurch)
    {
      const mouth = projectileSprite(`hive-schlund-${this.hiveLook.schlund}`), ey = T.entryY;
      if (mouth && ey > vy0 - 900 && ey < vy1 + 900) {
        const hw = tubeHw0(T, ey), sz = (2 * hw * 1.08) / 0.53, sy = 0.55, cx = tubeCx(T, ey);
        ctx.save();
        const ring = new Path2D();
        ring.ellipse(cx, ey, sz / 2 + 4, (sz / 2) * sy + 4, 0, 0, Math.PI * 2);
        ring.ellipse(cx, ey, hw * 1.04, hw * 1.04 * sy, 0, 0, Math.PI * 2);
        ctx.clip(ring, 'evenodd');
        ctx.translate(cx, ey); ctx.scale(1, sy);
        ctx.drawImage(mouth, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      }
    }
    // Wandschmuck: Kristallgruppen und Brutsäcke, halb ins Gewebe eingewachsen
    for (const d of this.hiveDecor) {
      if (d.y < vy0 - 80 || d.y > vy1 + 80 || d.x < vx0 - 80 || d.x > vx1 + 80) continue;
      const spr = projectileSprite(d.img);
      if (!spr) continue;
      ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
      ctx.drawImage(spr, -d.size / 2, -d.size / 2, d.size, d.size);
      ctx.restore();
    }
    // Funde im Gewebe: Kristallnest (eisblaue Kristalle) bzw. eingewachsenes Split-Wrackteil
    for (const rl of this.relics) {
      if (rl.got || rl.y < vy0 - 80 || rl.y > vy1 + 80) continue;
      // Bilder: Wrackteile der „Kreuzotter“ (je Fragment ein anderes) bzw. Kristallgruppen
      const spr = projectileSprite(rl.kind === 'kristall' ? `hive-kristall-${'abcd'[Math.floor(hash(rl.y) * 4)]}` : `hive-wrack-${'abcd'[(rl.log ?? 0) % 4]}`);
      if (spr) {
        const sz = rl.kind === 'kristall' ? 95 : 140;
        ctx.save(); ctx.translate(rl.x, rl.y); ctx.rotate(hash(rl.y * 1.7) * Math.PI * 2);
        ctx.drawImage(spr, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
        continue;
      }
      ctx.save();
      ctx.translate(rl.x, rl.y);
      if (rl.kind === 'kristall') {
        for (let i = 0; i < 6; i++) {
          const a = -rl.side * Math.PI / 2 + (i - 2.5) * 0.38 + rl.side * Math.PI, len = 18 + hash(i + rl.y) * 18;
          ctx.save(); ctx.rotate(a + Math.PI);
          ctx.fillStyle = i % 2 ? '#7fd8ff' : '#bff4ff';
          ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(0, -len); ctx.lineTo(4, 0); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      } else {
        // kantiges Rumpfstück in Split-Rot, zur Hälfte vom Gewebe überwuchert
        ctx.rotate(rl.side * 0.5);
        ctx.fillStyle = '#5a2a22';
        ctx.beginPath(); ctx.moveTo(-22, -8); ctx.lineTo(14, -12); ctx.lineTo(24, 0); ctx.lineTo(10, 10); ctx.lineTo(-18, 8); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#a24c3a'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = 'rgba(58,23,96,0.85)';
        ctx.beginPath(); ctx.ellipse(rl.side * 14, 0, 14, 12, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    // Schließmuskeln: Membran zieht sich zu; kurz davor leuchten die Ränder warnend auf
    for (const gt of T.gates) {
      if (gt.y < vy0 - 200 || gt.y > vy1 + 200) continue;
      const gtime = this.gateTime, ph = ((gtime / gt.period + gt.phase) % 1 + 1) % 1, k = gateClose(gt, gtime), cx = tubeCx(T, gt.y), hw = this.tubeHwAt(gt.y), hw0 = tubeHw0(T, gt.y);
      const mus = projectileSprite(T.gates.indexOf(gt) % 2 ? 'hive-muskel-d' : 'hive-muskel');
      if (mus) {
        // Schließmuskel (Bild): Ring quer im Schlauch, innen offen so weit wie der Schlauch gerade ist; dreht sich beim Schließen
        const Rg = hw0 + HIVE_GATE_RIM, sy = 0.5, ry = Rg * sy;
        ctx.save();
        const ring = new Path2D();
        ring.ellipse(cx, gt.y, Rg, ry, 0, 0, Math.PI * 2);
        ring.ellipse(cx, gt.y, Math.max(1, hw * 0.98), Math.max(1, ry * (hw / hw0) * 0.9), 0, 0, Math.PI * 2);
        ctx.clip(ring, 'evenodd');
        ctx.translate(cx, gt.y); ctx.scale(1, sy); ctx.rotate(k * 0.7 + gt.phase * 6);
        ctx.drawImage(mus, -Rg, -Rg, Rg * 2, Rg * 2);
        ctx.restore();
      }
      // Falten der Muskelwand (ohne Bild)
      if (!mus) {
      ctx.strokeStyle = rgba('#b070ff', 0.35 + 0.3 * k); ctx.lineWidth = 2;
      for (let i = -3; i <= 3; i++) { const y = gt.y + i * 22; ctx.beginPath(); ctx.moveTo(cx - hw0 - 30, y); ctx.quadraticCurveTo(cx - (hw + 10), y + i * 2, cx - hw, y); ctx.moveTo(cx + hw0 + 30, y); ctx.quadraticCurveTo(cx + (hw + 10), y + i * 2, cx + hw, y); ctx.stroke(); }
      }
      if (k > 0.02 && !mus) {
        // Membran quer durch den Schlauch, je weiter zu, desto dichter
        const g = ctx.createLinearGradient(0, gt.y - 50, 0, gt.y + 50);
        g.addColorStop(0, rgba('#8a3cff', 0)); g.addColorStop(0.5, rgba('#b46bff', 0.45 * k)); g.addColorStop(1, rgba('#8a3cff', 0));
        ctx.fillStyle = g;
        ctx.fillRect(cx - hw0, gt.y - 50, hw0 * 2, 100);
      }
      const warn = ph > 0.42 && ph < 0.55 ? 0.5 + 0.5 * Math.sin(time * 18) : 0;
      if (warn > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rgba('#ff5c8a', 0.25 * warn);
        for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(cx + sd * hw, gt.y, 22, 60, 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalCompositeOperation = 'source-over';
      }
    }
    // Einsturzfront: hinter ihr ist alles zu; an der Front glühen Bruchstellen
    if (this.collapseY != null && this.collapseY + HIVE_COLLAPSE_SPAN > vy0) {
      const yf = this.collapseY;
      ctx.fillStyle = 'rgba(6,2,10,0.92)';
      ctx.fillRect(vx0, vy0, vx1 - vx0, Math.max(0, yf - vy0));
      const g = ctx.createLinearGradient(0, yf - 40, 0, yf + HIVE_COLLAPSE_SPAN);
      g.addColorStop(0, rgba('#ff6a3a', 0.55)); g.addColorStop(0.3, rgba('#b03cff', 0.25)); g.addColorStop(1, rgba('#b03cff', 0));
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.fillRect(vx0, yf - 40, vx1 - vx0, HIVE_COLLAPSE_SPAN + 40);
      ctx.globalCompositeOperation = 'source-over';
      if (Math.random() < 0.7) this.fx.add({ x: tubeCx(T, yf + 60) + (Math.random() - 0.5) * 300, y: yf + 40 + Math.random() * 60, vx: (Math.random() - 0.5) * 80, vy: 60 + Math.random() * 80, color: Math.random() < 0.5 ? '#ff8a5c' : '#c77dff', size: 2 + Math.random() * 3, kind: 'fire', max: 0.6, drag: 1.5 });
    }
    // Flucht: die Öffnung leuchtet hell – dort geht es hinaus
    if (this.hiveEsc && T.entryY > vy0 - 200 && T.entryY < vy1 + 200) {
      const cx = tubeCx(T, T.entryY), g = ctx.createRadialGradient(cx, T.entryY + 60, 0, cx, T.entryY + 60, 420);
      g.addColorStop(0, rgba('#e8fbff', 0.5 + 0.2 * Math.sin(time * 5))); g.addColorStop(0.4, rgba('#7fd8ff', 0.2)); g.addColorStop(1, rgba('#7fd8ff', 0));
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, T.entryY + 60, 420, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(232,251,255,0.9)';
      ctx.font = `600 ${16 / this.zoom}px "Chakra Petch", Barlow, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('AUSGANG', cx, T.entryY + 20);
    }
    void t;
    ctx.restore();
  }

  /**
   * Dunkelheit im Hive (Bildschirmebene): fast schwarz, ausgespart der Lichtkegel des Jägers nach vorn (weich in drei
   * Stufen), ein Schein rund ums Schiff und das Licht des Kerns. Bei der Flucht glüht der Hive – dann weniger dunkel.
   */
  private darkCv: HTMLCanvasElement | null = null;
  /**
   * Hintergrund: Kampf aus der Spielwelt – die Szene des Sektors, abgedunkelt, mit Sternen (die Kamera verschiebt sie
   * leicht); sonst der eigene Schauplatz je Gegner (Himmel, fernes Objekt, Tiefenebenen, Staub). Im Hive verdeckt der
   * dunkle Innenraum alles – die Kulisse nur, wenn die Öffnung nach draußen im Bild ist
   */
  private paintBackground(ctx: CanvasRenderingContext2D, t: number, cx: number, cy: number, W = this.w, H = this.h): void {
    if (this.place?.draw?.(ctx, W, H, clamp(cx * 2 - 1, -1, 1) * 0.7, clamp(cy * 2 - 1, -1, 1) * 0.7, t)) {
      ctx.fillStyle = 'rgba(2,4,8,0.42)';
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 0.55;
      this.stars.draw(ctx, -this.camY * 0.3, this.side === 'xenon' ? '#ffd0d0' : this.side === 'khaak' ? '#e6d4ff' : '#cfe4ff', -this.camX * 0.3);
      ctx.globalAlpha = 1;
      return;
    }
    if (this.tube && this.camY + this.h / this.zoom < this.tube.entryY - 60) { ctx.fillStyle = '#040109'; ctx.fillRect(0, 0, this.w, this.h); return; }
    this.backdrop ??= new BattleBackdrop(this.side, this.bgSeed, this.mission);
    this.backdrop.draw(ctx, W, H, this.camX + this.w / 2 / this.zoom, this.camY + this.h / 2 / this.zoom, this.zoom, t);
  }

  /** Umgebung dieses Bild auf der WebGL-Ebene */
  private glOn = false;
  /** Messanzeige: Teilchen, Gegner und welche Ebenen auf der Grafikkarte laufen */
  /** Steuerung dieses Einsatzes (für das Kamera-Bedienfeld im Pause-Menü) */
  camCtrl(): 'eins' | 'zwei' | 'lenk' { return this.ctrl as 'eins' | 'zwei' | 'lenk'; }
  perfInfo(): string {
    const gl = !!this.hudCv && this.hudCv.style.visibility !== 'hidden';
    return `Teilchen ${this.fx.list.length}/${this.fx.max} (${gl ? 'WebGL' : '2D'}) · Gegner ${this.enemies.length}${this.tube ? ` · Hive ${this.glOn ? 'WebGL' : '2D'}` : ''}`;
  }
  /** Anzeigen-Fläche über der Teilchen-Ebene */
  private hudCv: HTMLCanvasElement | null = null;
  /**
   * Ebenen über der Spielwelt: Teilchen (WebGL) und darüber Anzeigen und Tasten (2D, durchsichtig gelöscht). Liegen als
   * Geschwister direkt hinter der Spielfläche und lassen Berührungen durch. null: kein WebGL 2 – alles wie bisher in 2D
   */
  private layers(ctx: CanvasRenderingContext2D): { fx: FxGL; hud: CanvasRenderingContext2D } | null {
    const fx = typeof document === 'undefined' ? null : fxGL(), c2 = ctx.canvas, parent = c2.parentElement;
    if (!fx || !parent) { if (this.hudCv) this.hudCv.style.visibility = 'hidden'; return null; }
    const hud = (this.hudCv ??= document.createElement('canvas'));
    for (const [el, after] of [[fx.canvas, c2], [hud, fx.canvas]] as const) {
      if (after.nextSibling !== el) { el.className = 'mg-canvas'; el.style.pointerEvents = 'none'; el.dataset.gl = 'oben'; parent.insertBefore(el, after.nextSibling); }
      el.style.visibility = '';
    }
    if (hud.width !== c2.width || hud.height !== c2.height) { hud.width = c2.width; hud.height = c2.height; }
    const h = hud.getContext('2d')!;
    h.setTransform(1, 0, 0, 1, 0, 0);
    h.clearRect(0, 0, hud.width, hud.height);
    h.imageSmoothingEnabled = true;
    h.imageSmoothingQuality = 'high';
    // auf der Grafikkarte kosten Teilchen fast nichts: deutlich mehr gleichzeitig (dichtere Explosionen, Rauch, Funken)
    this.fx.max = 4000;
    // Kristallsplitter der Kha'ak aus den Hive-Kristallbildern
    if (this.side === 'khaak') fx.setCrystals([projectileSprite('hive-kristall-c'), projectileSprite('hive-kristall-d')]);
    return { fx, hud: h };
  }
  /**
   * Fläche hinter einem Schließmuskel (Seite sd: 1 = darüber, -1 = darunter): ferner Bogen des Muskelrings, dann den
   * Wänden entlang (um grow nach außen erweitert) bis 1 400 Punkte weit; to: Welt → Zielkoordinaten
   */
  /** Hive-Inneres auf der WebGL-Ebene (nur, wenn glOn): Geometrie und Werte je Bild zusammenstellen und zeichnen */
  private glTris = { floor: new TriBuf(), saum: new TriBuf(), saumOut: new TriBuf() };
  private glEdges = new Float32Array(1024);
  /** Wandkanten des letzten Bilds (auch für Dunkelheit und Torschatten auf der Effekt-Ebene); n = 0: keine */
  private glEdgeY0 = 0;
  private glEdgeN = 0;
  private glWaves = new Float32Array(HIVE_GL_WAVES * 4);
  private glWaveA = new Float32Array(HIVE_GL_WAVES * 2);
  private drawTubeGL(ctx: CanvasRenderingContext2D, vx0: number, vy0: number, vx1: number, vy1: number): void {
    const T = this.tube!, gl = hiveGL(), time = this.time;
    const { wand, boden, glanz, adern, adernRot, saum } = hiveBaked;
    if (!gl || !wand || !boden || !glanz || !adern || !adernRot || !saum) return;
    const m = ctx.getTransform(), bo = (i: number) => this.branchOpen[i] ?? 0;
    // Wandkanten (wie in 2D: Stützstellen alle 14 Punkte, unter der Öffnung weicht die Außenhülle zurück)
    const step = 14, yA = Math.floor(vy0 / step) * step, yB = Math.min(vy1, T.entryY + 160);
    const n = yB > yA ? Math.floor((yB - yA) / step) + 1 : 0;
    if (this.glEdges.length < n * 4) this.glEdges = new Float32Array(n * 8);
    const E = this.glEdges, L: [number, number][] = [], R: [number, number][] = [];
    this.glEdgeY0 = yA; this.glEdgeN = n;
    for (let k = 0; k < n; k++) {
      const y = yA + k * step, out = y > T.entryY ? (y - T.entryY) * 2.2 : 0, yy = Math.min(y, T.entryY), cx = tubeCx(T, yy);
      const xl = cx - this.sideAt(yy, -1, true) - out, xr = cx + this.sideAt(yy, 1, true) + out;
      // Schatten am Wandfuß nur im Hauptschlauch, nicht über Gangmündungen
      const foot = (x: number) => (y >= T.capY && y <= T.entryY && inBranch(T, x, y, -30, bo) < 0 ? 1 : 0);
      E[k * 4] = xl; E[k * 4 + 1] = xr; E[k * 4 + 2] = foot(xl); E[k * 4 + 3] = foot(xr);
      L.push([xl, y]); R.push([xr, y]);
    }
    // Aderwellen: Ringe (oder Flecken) mit Deckkraft lila/rot je nach Unruhe
    const u = clamp(this.unrest / 100, 0, 1), W = this.glWaves, WA = this.glWaveA;
    let wn = 0;
    for (const w of this.veinWaves) {
      if (w.t <= 0 || wn >= HIVE_GL_WAVES) continue;
      const f = w.t / w.life, a = w.wave ? 0.7 * (1 - f) * Math.min(1, f * 6) : 0.5 * Math.sin(Math.PI * f);
      let outer = w.size, inner = -1;
      if (w.wave) { const r = 30 + f * w.size, bw = 40 + f * 50; outer = r + bw / 2; inner = Math.max(0, r - bw / 2); }
      W[wn * 4] = w.x; W[wn * 4 + 1] = w.y; W[wn * 4 + 2] = outer; W[wn * 4 + 3] = inner;
      WA[wn * 2] = a * (1 - u); WA[wn * 2 + 1] = u > 0.05 ? a * u * 1.2 : 0;
      wn++;
    }
    // Kernschein und Herz
    const beat = 0.5 + 0.5 * Math.sin(time * (this.hiveEsc ? 7 : 2.4)), KR = 700;
    const glowOn = Math.abs(this.fY - (vy0 + vy1) / 2) < KR + (vy1 - vy0);
    const core = this.enemies.find((q) => q.nest);
    const heartImg = core && Math.abs(core.y - (vy0 + vy1) / 2) < 1400 ? hiveHeart(this.hiveLook.herz) : null;
    // Saum: Stücke entlang der Kanten als Vierecke mit Bildausschnitt
    const tr = this.glTris;
    tr.floor.reset(); tr.saum.reset(); tr.saumOut.reset();
    const H = HIVE_SAUM_H, tw = (saum.width / saum.height) * H, k = saum.width / tw;
    const pieces = (buf: TriBuf) => (x0: number, y0: number, tx: number, ty: number, nx: number, ny: number, len: number, seg: number, al: number) => {
      let sx = (seg % tw) * k, rest = len + 1.5, off = 0;
      const P = (lx: number, ly: number): [number, number] => [x0 + tx * lx - nx * ly, y0 + ty * lx - ny * ly];
      while (rest > 0.01) {
        const w = Math.min(rest, (saum.width - sx) / k), u0 = sx / saum.width, u1 = (sx + w * k) / saum.width;
        const a = P(off, -H * 0.55), b = P(off + w + 0.6, -H * 0.55), c = P(off + w + 0.6, H * 0.45), d = P(off, H * 0.45);
        buf.quad(a[0], a[1], u0, 0, b[0], b[1], u1, 0, c[0], c[1], u1, 1, d[0], d[1], u0, 1, al);
        rest -= w; off += w; sx = 0;
      }
    };
    const mid = (_x: number, y: number): [number, number] => [tubeCx(T, Math.min(y, T.entryY)), y];
    const sealed = (y: number) => !this.hiveEsc && T.seals.some((z) => Math.abs(y - z) < 90);
    const sealFade = (y: number) => (this.hiveEsc ? 1 : T.seals.reduce((mm, z) => Math.min(mm, clamp((Math.abs(y - z) - 90) / 220, 0, 1)), 1));
    const inB = (x: number, y: number) => inBranch(T, x, y, -14, bo) >= 0 || y > T.entryY || sealed(y);
    saumWalk(L.filter((q) => q[1] >= T.capY), tw, mid, inB, true, sealFade, pieces(tr.saum));
    saumWalk(R.filter((q) => q[1] >= T.capY), tw, mid, inB, true, sealFade, pieces(tr.saum));
    // Nebengänge: Boden als Band mit runden Gelenken, Saum nur außerhalb des Hauptschlauchs
    const hwIn = (y: number, sd: -1 | 1) => this.sideAt(y, sd, true);
    for (const [i, b] of T.branches.entries()) {
      const o = bo(i);
      if (o <= 0.02 || b.box[2] < vx0 || b.box[0] > vx1 || b.box[3] < vy0 || b.box[1] > vy1) continue;
      const hw = b.hw * o, seg = Math.max(12, Math.min(40, Math.ceil(hw / 4)));
      for (let kk = 0; kk < b.pts.length; kk++) {
        const [x0, y0] = b.pts[kk];
        tr.floor.disc(x0, y0, hw, seg);
        const nx = b.pts[kk + 1];
        if (!nx) continue;
        const dx = nx[0] - x0, dy = nx[1] - y0, l = Math.hypot(dx, dy) || 1, ox = (-dy / l) * hw, oy = (dx / l) * hw;
        tr.floor.quad(x0 + ox, y0 + oy, 0, 0, nx[0] + ox, nx[1] + oy, 0, 0, nx[0] - ox, nx[1] - oy, 0, 0, x0 - ox, y0 - oy, 0, 0, 1);
      }
      const end = b.pts[b.pts.length - 1];
      if (b.endR) tr.floor.disc(end[0], end[1], b.endR * o, 48);
      for (const sd of [-1, 1]) {
        const off: [number, number][] = b.pts.map(([px, py], kk) => {
          const [ax, ay] = b.pts[Math.max(0, kk - 1)], [bx, by] = b.pts[Math.min(b.pts.length - 1, kk + 1)], l = Math.hypot(bx - ax, by - ay) || 1;
          return [px - ((by - ay) / l) * sd * hw, py + ((bx - ax) / l) * sd * hw];
        });
        const pts: [number, number][] = [];
        off.forEach((q, kk) => { pts.push(q); const nx = off[kk + 1]; if (nx) pts.push([(q[0] + nx[0]) / 2, (q[1] + nx[1]) / 2]); });
        const near = (x: number, y: number): [number, number] => { let best = b.pts[0], bd = Infinity; for (const q of b.pts) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < bd) { bd = d; best = q; } } return [best[0], best[1]]; };
        saumWalk(pts, tw, near, (x, y) => inTubeAt(T, x, y, hwIn), false, undefined, pieces(tr.saumOut));
      }
      if (b.endR) {
        const [ex, ey] = end, R0 = b.endR * o, nn = Math.max(12, Math.ceil(R0 / 14)), ring: [number, number][] = [];
        for (let kk = 0; kk <= nn * 2; kk++) { const a = (kk / (nn * 2)) * Math.PI * 2; ring.push([ex + Math.cos(a) * R0, ey + Math.sin(a) * R0]); }
        saumWalk(ring, tw, () => [ex, ey], (x, y) => nearBranchCorridor(b, x, y, hw), false, undefined, pieces(tr.saumOut));
      }
    }
    const kern = hiveTex.kernboden;
    gl.render({
      W: ctx.canvas.width, H: ctx.canvas.height, s: m.a, ox: m.e, oy: m.f,
      box: [vx0, vy0, vx1, vy1], camX: this.camX, camY: this.camY,
      entryY: T.entryY, coreY: T.coreY, capY: T.capY,
      edgeY0: yA, edgeStep: step, edgeN: n, edges: E,
      light: [this.px, this.py, this.aimA, HIVE_LIGHT_R],
      waveN: wn, waves: W, waveA: WA,
      glow: [this.fX, this.fY, KR, glowOn ? 0.16 + 0.07 * beat : 0],
      heart: heartImg && core ? [core.x, core.y, 1300 * (1 + 0.03 * this.beatPulse)] : null,
      floor: tr.floor.data, floorN: tr.floor.n, saum: tr.saum.data, saumN: tr.saum.n, saumOut: tr.saumOut.data, saumOutN: tr.saumOut.n,
    }, { wand, boden, glanz, adern, adernRot, saum, kernboden: kern?.complete ? kern : null, heart: heartImg });
    // Sporen: schweben und glimmen – nur im Schlauch (über der WebGL-Ebene würden sie sonst auf den Wänden liegen)
    const hash = (q: number) => { const v = Math.sin(q * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
    const yIn = Math.min(vy1, T.entryY + 40), cell = 150;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let gy = Math.floor(vy0 / cell); gy <= Math.ceil(Math.min(yIn, vy1) / cell); gy++) for (let gx = Math.floor(vx0 / cell); gx <= Math.ceil(vx1 / cell); gx++) {
      const h = hash(gx * 73 + gy * 151), x = (gx + hash(gx * 11 + gy)) * cell + Math.sin(time * 0.4 + h * 9) * 18, y = (gy + hash(gy * 7 + gx * 3)) * cell + Math.cos(time * 0.3 + h * 5) * 14;
      if (y < T.coreY + 320 || !inTubeAt(T, x, y, hwIn)) continue;
      ctx.fillStyle = rgba(h < 0.5 ? '#c79bff' : '#7fd8ff', 0.15 + 0.2 * (0.5 + 0.5 * Math.sin(time * 1.5 + h * 20)));
      ctx.beginPath(); ctx.arc(x, y, 1.2 + h * 1.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  private gateShadow(gt: { y: number }, sd: -1 | 1, grow: number, to: (x: number, y: number) => [number, number]): Path2D {
    const T = this.tube!, cx = tubeCx(T, gt.y), rx = tubeHw0(T, gt.y) + HIVE_GATE_RIM + grow, ry = (tubeHw0(T, gt.y) + HIVE_GATE_RIM) * 0.5, p = new Path2D();
    const L: [number, number][] = [], R: [number, number][] = [];
    for (let k = 0; k <= 16; k++) { const a = Math.PI + (k / 16) * Math.PI; L.push([cx + Math.cos(a) * rx, gt.y + sd * Math.sin(a) * ry * 0.6]); }
    for (let dy = ry; dy <= 1400; dy += 40) { const y = gt.y - sd * dy, c = tubeCx(T, y); R.push([c + this.sideAt(y, 1, true) + 60 + grow, y]); L.unshift([c - this.sideAt(y, -1, true) - 60 - grow, y]); }
    [...L, ...R].forEach(([x, y], i) => { const [sx, sy] = to(x, y); if (i) p.lineTo(sx, sy); else p.moveTo(sx, sy); });
    p.closePath();
    return p;
  }

  /** Dunkelheit im Hive für die Effekt-Ebene (wie drawHiveDark, in Weltkoordinaten; sc: HUD-Punkt → Gerätepixel) */
  private darkFrame(sc: number): DarkFrame {
    const T = this.tube!, coreK = clamp(1 - Math.hypot(this.fX - this.px, this.fY - this.py) / 1500, 0, 1);
    const gates: DarkFrame['gates'] = [];
    for (const gt of T.gates) {
      const d = this.py - gt.y;
      if (Math.abs(d) < 70 || Math.abs(d) > 1400) continue;
      const hw0 = tubeHw0(T, gt.y), hw = this.tubeHwAt(gt.y);
      gates.push({ cx: tubeCx(T, gt.y), y: gt.y, sd: Math.sign(d), rx: hw0 + HIVE_GATE_RIM, ry: (hw0 + HIVE_GATE_RIM) * 0.5, open: clamp(hw / hw0, 0, 1), hw });
    }
    const uq = clamp(this.unrest / 100, 0, 1);
    return {
      base: this.hiveEsc ? [6 / 255, 1 / 255, 8 / 255, 0.97] : [2 / 255, 0, 5 / 255, 1],
      light: [this.px, this.py, this.aimA], coneR: HIVE_LIGHT_R, hazeR: 560, coneHalf: HIVE_CONE_HALF,
      glow: [[this.px, this.py, 300 * (1 + 0.05 * this.beatPulse), 0.62], [this.fX, this.fY, 760, 0.75 * coreK]],
      gates,
      edgeY0: this.glEdgeY0, edgeStep: 14, edgeN: this.glOn ? this.glEdgeN : 0, edges: this.glEdges,
      vig: [(this.w / 2) * sc, (this.h / 2) * sc, Math.min(this.w, this.h) * 0.3 * sc, Math.hypot(this.w, this.h) * 0.6 * sc, uq > 0.05 ? (0.35 + 0.15 * this.beatPulse) * uq : 0],
    };
  }

  private drawHiveDark(ctx: CanvasRenderingContext2D, xf: DOMMatrix): void {
    // weiche Maske ohne Einzelheiten: halbe CSS-Auflösung genügt (beim Hochskalieren geglättet) – spart auf dem Handy
    // bei dreifacher Pixeldichte über 97 % der Bildpunkte je Bild
    const k = 0.5, W = Math.round(this.w * k), H = Math.round(this.h * k);
    const cv = (this.darkCv ??= document.createElement('canvas'));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d')!;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    g.globalCompositeOperation = 'source-over';
    // außerhalb des Lichts ist es schwarz: man sieht nicht, wohin der Weg führt
    g.fillStyle = this.hiveEsc ? 'rgba(6,1,8,0.97)' : '#020005';
    g.fillRect(0, 0, this.w, this.h);
    g.globalCompositeOperation = 'destination-out';
    const z = this.zoom, sx = (this.px - this.camX) * z, sy = (this.py - this.camY) * z, a = this.aimA;
    // Lichtkegel nach vorn: stufenlos (fertiges Lichtbild, ein Zeichenaufruf)
    const L = HIVE_LIGHT_R * z, cone = hiveConeSprite(null);
    g.save(); g.translate(sx, sy); g.rotate(a);
    g.drawImage(cone, 0, -(HIVE_CONE_H / HIVE_CONE_W) * L / 2, L, (HIVE_CONE_H / HIVE_CONE_W) * L);
    g.restore();
    // Schein ums Schiff und Licht des Kerns
    // Licht des Kerns nur, wenn man schon nah ist
    const coreK = clamp(1 - Math.hypot(this.fX - this.px, this.fY - this.py) / 1500, 0, 1);
    // Rundumschein nur als Dämmerlicht (klein, schwach): sehen kann man vor allem im Kegel
    for (const [x, y, r, al] of [[sx, sy, 300 * z * (1 + 0.05 * this.beatPulse), 0.62], [(this.fX - this.camX) * z, (this.fY - this.camY) * z, 760 * z, 0.75 * coreK]] as const) {
      if (al <= 0.01) continue;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(0,0,0,${al})`); gr.addColorStop(0.45, `rgba(0,0,0,${al * 0.7})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    // hinter einem Schließmuskel: völlig dunkel, auch der Scheinwerfer reicht nicht hindurch – nur durch die Öffnung
    // schimmert, je nachdem wie weit sie gerade offen ist, ein schwacher Blick auf die andere Seite
    const T = this.tube;
    if (T) for (const gt of T.gates) {
      const d = this.py - gt.y;
      if (Math.abs(d) < 70 || Math.abs(d) > 1400) continue;
      const sd = Math.sign(d) as -1 | 1, hw0 = tubeHw0(T, gt.y), hw = this.tubeHwAt(gt.y), ry = (hw0 + HIVE_GATE_RIM) * 0.5;
      // Dunkelheit folgt dem Gang hinter dem Tor: beginnt am fernen Rand des Muskelrings, wird über ~160 Punkte dicht
      // und läuft seitlich weich in die Wände aus (drei Lagen, nach außen breiter und blasser)
      const y0 = gt.y - sd * ry * 0.6, y1 = gt.y - sd * (ry + 160);
      const gr = g.createLinearGradient(0, (y0 - this.camY) * z, 0, (y1 - this.camY) * z);
      gr.addColorStop(0, 'rgba(2,0,5,0)'); gr.addColorStop(1, 'rgba(2,0,5,1)');
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = gr;
      for (const [grow, a] of [[220, 0.35], [110, 0.5], [0, 1]] as const) {
        g.globalAlpha = a;
        g.fill(this.gateShadow(gt, sd, grow, (x, y) => [(x - this.camX) * z, (y - this.camY) * z]));
      }
      g.globalAlpha = 1;
      // Blick durch die Öffnung
      const open = clamp(hw / hw0, 0, 1);
      if (open > 0.15) {
        const ox = (tubeCx(T, gt.y) - this.camX) * z, oy = (gt.y - sd * 160 - this.camY) * z, R = hw * z * 1.1;
        g.globalCompositeOperation = 'destination-out';
        const pg = g.createRadialGradient(ox, oy, 0, ox, oy, R);
        pg.addColorStop(0, `rgba(0,0,0,${0.55 * open})`); pg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = pg; g.beginPath(); g.arc(ox, oy, R, 0, Math.PI * 2); g.fill();
      }
    }
    g.globalCompositeOperation = 'source-over';
    // Unruhe: die Ränder färben sich dunkelrot, im Herzschlag etwas stärker
    const uq = clamp(this.unrest / 100, 0, 1);
    if (uq > 0.05) {
      const vg = g.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.3, this.w / 2, this.h / 2, Math.hypot(this.w, this.h) * 0.6);
      vg.addColorStop(0, 'rgba(70,0,14,0)'); vg.addColorStop(1, `rgba(70,0,14,${(0.35 + 0.15 * this.beatPulse) * uq})`);
      g.fillStyle = vg; g.fillRect(0, 0, this.w, this.h);
    }
    ctx.save();
    ctx.setTransform(xf);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cv, 0, 0, this.w, this.h);
    ctx.restore();
  }

  /**
   * Lichter über der Dunkelheit (Weltebene): Wandsaum und Adern leuchten auf, wo du vorbeifliegst, und verglimmen mit der
   * Entfernung; Schläfer verraten sich durch schwach pulsierende Augen; Funde glimmen als Leuchtpunkte
   */
  private drawHiveLights(ctx: CanvasRenderingContext2D, t: number, hazeInGL = false): void {
    const T = this.tube!, time = this.time, R = 620;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    // Streulicht im Lichtkegel: Dunst wird vom Scheinwerfer angestrahlt – nicht durch einen Schließmuskel hindurch
    // (auf der Effekt-Ebene rechnet das der Dunkelheits-Durchgang)
    if (!hazeInGL) {
      ctx.save();
      for (const gt of T.gates) {
        const d = this.py - gt.y;
        if (Math.abs(d) < 70 || Math.abs(d) > 1400) continue;
        // Schleier endet dort, wo die Dunkelheit hinter dem Tor schon dicht ist (Kante liegt im Dunkeln, folgt dem Gang)
        const sd = Math.sign(d) as -1 | 1, ex = new Path2D();
        ex.rect(this.px - 6000, this.py - 6000, 12000, 12000);
        ex.addPath(this.gateShadow({ y: gt.y - sd * 110 }, sd, 0, (x, y) => [x, y]));
        ctx.clip(ex, 'evenodd');
      }
      // stufenloser Dunst im Kegel (fertiges Lichtbild)
      const L = 560, haze = hiveConeSprite('c4bff0');
      ctx.translate(this.px, this.py); ctx.rotate(this.aimA);
      ctx.drawImage(haze, 0, -(HIVE_CONE_H / HIVE_CONE_W) * L / 2, L, (HIVE_CONE_H / HIVE_CONE_W) * L);
      ctx.restore();
    }
    // Schwebeteilchen: glitzern nur, wo der Scheinwerfer sie trifft (Feld um den Jäger, das beim Fliegen mitwandert)
    {
      const B = 1000, hh = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
      for (let i = 0; i < 70; i++) {
        const fx = hh(i + 1) * B + Math.sin(time * 0.3 + i) * 30 + time * 6, fy = hh(i + 101) * B + Math.cos(time * 0.25 + i * 1.3) * 30 + time * 4;
        const x = this.px + ((((fx - this.px) % B) + B) % B) - B / 2, y = this.py + ((((fy - this.py) % B) + B) % B) - B / 2;
        const d = Math.hypot(x - this.px, y - this.py), da = Math.abs(Math.atan2(Math.sin(Math.atan2(y - this.py, x - this.px) - this.aimA), Math.cos(Math.atan2(y - this.py, x - this.px) - this.aimA)));
        let a = d < HIVE_LIGHT_R && da < 0.55 ? (1 - d / HIVE_LIGHT_R) * (1 - da / 0.55) : 0;
        a = Math.max(a, d < 160 ? 0.25 * (1 - d / 160) : 0);
        if (a < 0.03) continue;
        const tw = 0.6 + 0.4 * Math.sin(time * 5 + i * 2.1), r = 0.8 + hh(i + 7) * 1.6;
        ctx.fillStyle = rgba(i % 4 ? '#e8dcff' : '#c9f0ff', 0.75 * a * tw);
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    // Wandsaum nahe dem Jäger
    const y0 = Math.max(T.capY, this.py - R), y1 = Math.min(T.entryY, this.py + R), bo = (i: number) => this.branchOpen[i] ?? 0;
    // Nebengänge: Saum leuchtet ebenso; Scheingänge locken mit warmem Licht am Ende, versteckte verraten sich nur durch
    // Adern, die an der Stelle der Wand zusammenlaufen und schwach pochen
    const hwIn = (y: number, sd: -1 | 1) => this.sideAt(y, sd, true);
    for (const [i, b] of T.branches.entries()) {
      const o = bo(i);
      if (b.box[2] < this.px - R || b.box[0] > this.px + R || b.box[3] < this.py - R || b.box[1] > this.py + R) continue;
      if (b.kind === 'hidden' && o < 0.5) {
        const [mx, my] = b.mouth;
        softDot(ctx, mx, my, 60, dotAB('#b46bff', '#6a2bb0'), 0.12 + 0.12 * this.beatPulse);
      }
      if (o <= 0.02) continue;
      const hw = b.hw * o, lines = !hiveBaked.saum;
      // gezeichnete Kantenlinien nur ohne Texturen (mit Texturen zeigt der Saum die Kante)
      for (const sd of lines ? [-1, 1] : []) {
        let qx = NaN, qy = NaN;
        for (let k = 0; k < b.pts.length; k++) {
          const [ax, ay] = b.pts[Math.max(0, k - 1)], [bx, by] = b.pts[Math.min(b.pts.length - 1, k + 1)], l = Math.hypot(bx - ax, by - ay) || 1;
          const x = b.pts[k][0] - ((by - ay) / l) * sd * hw, y = b.pts[k][1] + ((bx - ax) / l) * sd * hw;
          const inside = inTubeAt(T, x, y, hwIn);
          if (!inside && !Number.isNaN(qx)) {
            const f = Math.max(0, 1 - Math.hypot(x - this.px, y - this.py) / R) * (1 + 0.5 * this.beatPulse);
            if (f > 0.02) { ctx.strokeStyle = rgba(this.hiveEsc ? '#ff8a5c' : '#b46bff', (hiveTex.saum ? 0.22 : 0.55) * f * f); ctx.lineWidth = hiveTex.saum ? 2 : 3; ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(x, y); ctx.stroke(); }
          }
          if (inside) { qx = NaN; qy = NaN; } else { qx = x; qy = y; }
        }
      }
      const [ex, ey] = b.pts[b.pts.length - 1];
      if (b.endR && lines) {
        const f = Math.max(0, 1 - Math.hypot(ex - this.px, ey - this.py) / R);
        if (f > 0.02) { ctx.strokeStyle = rgba('#b46bff', 0.5 * f * f); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ex, ey, b.endR * o, 0, Math.PI * 2); ctx.stroke(); }
      }
      if (b.kind === 'false') {
        softDot(ctx, ex, ey, 90, dotAB('#ffe2b0', '#ff9a5c'), 0.3 * o * (0.8 + 0.2 * Math.sin(time * 1.7)));
      }
    }
    for (const sd of hiveBaked.saum ? [] : [-1, 1]) {
      let px = 0, py = 0;
      for (let y = y0; y <= y1; y += 12) {
        const x = tubeCx(T, y) + sd * this.sideAt(y, sd as -1 | 1, true);
        const gap = inBranch(T, x, y, -10, bo) >= 0;
        if (y > y0 && !gap) {
          const d = Math.hypot(x - this.px, y - this.py), f = Math.max(0, 1 - d / R) * (1 + 0.5 * this.beatPulse);
          if (f > 0.02) {
            ctx.strokeStyle = rgba(this.hiveEsc ? '#ff8a5c' : '#b46bff', (hiveTex.saum ? 0.22 : 0.55) * f * f); ctx.lineWidth = hiveTex.saum ? 2 : 3;
            ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
            // Ader dahinter: wandernde Pulse
            const near = 1 - clamp((y - T.coreY) / (T.entryY - T.coreY), 0, 1), pulse = Math.max(0, Math.sin(y * 0.02 - time * (3 + 6 * near)));
            ctx.strokeStyle = rgba('#d9a8ff', (hiveTex.saum ? 0.14 : 0.4) * f * pulse); ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(px + sd * 20, py); ctx.lineTo(x + sd * 20, y); ctx.stroke();
          }
        }
        px = x; py = y;
      }
    }
    // Schläfer: zwei Augenpunkte, die langsam glimmen
    for (const e of this.enemies) {
      if (!e.sleep) continue;
      const open = this.hEvent?.kind === 'augen' && this.hEvent.e === e;
      const b = open ? 0.95 : 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 1.3 + e.x * 0.05));
      const ca = Math.cos(e.ang), sa = Math.sin(e.ang);
      for (const s of [-1, 1]) {
        const x = e.x + ca * e.r * 0.35 - sa * s * e.r * 0.22, y = e.y + sa * e.r * 0.35 + ca * s * e.r * 0.22;
        softDot(ctx, x, y, 9, dotAB('#ff6a9a', '#ff6a9a'), b);
      }
    }
    // Funde: Kristallnest (kalt leuchtend) bzw. Wrack (blinkendes Positionslicht)
    for (const rl of this.relics) {
      if (rl.got) continue;
      const cyan = rl.kind === 'kristall', b = cyan ? 0.5 + 0.2 * Math.sin(time * 2) : Math.sin(time * 3) > 0.6 ? 0.9 : 0.15;
      softDot(ctx, rl.x, rl.y, cyan ? 46 : 26, cyan ? dotAB('#9ff0ff', '#5fb4ff') : dotAB('#ffd27a', '#ff9a3c'), b);
    }
    // Leuchtknoten: jeder blinkt so oft, wie seine Stelle in der Reihenfolge (1, 2, 3); getroffene leuchten ruhig
    for (const nd of this.nodes) {
      const c = time % 2.6;
      let on = nd.lit ? 1 : 0;
      if (!nd.lit) for (let k = 0; k <= nd.step; k++) if (c >= k * 0.36 && c < k * 0.36 + 0.2) on = 1;
      const b = Math.max(on ? (nd.lit ? 0.75 : 0.95) : 0.18, nd.flash * 1.5);
      softDot(ctx, nd.x, nd.y, 26, [[0, rgba(nd.lit ? '#9fffc8' : '#9ff0ff', 1)], [0.4, rgba('#5fb4ff', 0.5)], [1, rgba('#5fb4ff', 0)]], b);
      ctx.fillStyle = rgba('#e8fbff', 0.5 + 0.5 * b);
      ctx.beginPath(); ctx.arc(nd.x, nd.y, 5, 0, Math.PI * 2); ctx.fill();
    }
    // Echo-Schläfer im Dunkeln: nur zwei schwache Augen
    if (this.echo && !this.echo.lit && Math.hypot(this.echo.x - this.px, this.echo.y - this.py) < 900) {
      const e = this.echo, a = Math.atan2(this.py - e.y, this.px - e.x), b = 0.35 + 0.2 * Math.sin(time * 1.3);
      for (const s2 of [-1, 1]) {
        const ex = e.x + Math.cos(a) * 8 + Math.cos(a + Math.PI / 2) * s2 * 6, ey = e.y + Math.sin(a) * 8 + Math.sin(a + Math.PI / 2) * s2 * 6;
        ctx.fillStyle = rgba('#ff4d6a', b); ctx.beginPath(); ctx.arc(ex, ey, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = rgba('#ff4d6a', b * 0.25); ctx.beginPath(); ctx.arc(ex, ey, 8, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Sporenwolken: schwebende, grünlich glimmende Teilchen (nach dem Durchfliegen blass, bis sie nachgewachsen sind)
    for (const sp of this.spores) {
      if (Math.abs(sp.y - this.py) > 1200) continue;
      const k = sp.cd > 0 ? 0.25 : 1;
      for (let i = 0; i < 26; i++) {
        const h = Math.sin(i * 91.7 + sp.y) * 0.5 + 0.5, a = time * (0.2 + h * 0.3) + i;
        const x = sp.x + Math.cos(a) * sp.r * (0.2 + 0.8 * h), y = sp.y + Math.sin(a * 1.3) * sp.r * (0.2 + 0.7 * ((h * 7) % 1));
        ctx.fillStyle = rgba(i % 3 ? '#9fffc8' : '#7fd8ff', (0.18 + 0.2 * Math.sin(time * 2 + i)) * k);
        ctx.beginPath(); ctx.arc(x, y, 2 + h * 3, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Naht des Kerns (alle Fragmente gefunden): helle, pochende Linie an seiner Unterseite
    if (this.coreWeak) {
      const core = this.enemies.find((q) => q.nest);
      if (core) {
        ctx.strokeStyle = rgba('#ffe2a8', 0.55 + 0.4 * this.beatPulse); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(core.x, core.y, core.r * 0.85, Math.PI * 0.25, Math.PI * 0.75); ctx.stroke();
      }
    }
    // Ereignis: fernes Licht – erlischt, wenn du näher kommst
    const ev = this.hEvent;
    // Ereignis Schatten: schwaches Gegenlicht hinter der Membran, vor dem sich die Gestalt abzeichnet
    if (ev?.kind === 'schatten') {
      const hw = tubeHw0(T, ev.y), a = Math.sin((1 - ev.t / 3) * Math.PI) * 0.35;
      softDot(ctx, ev.x, ev.y - 20, hw, dotAB('#b46bff', '#6a2bb0'), a);
    }
    if (ev?.kind === 'licht') {
      const d = Math.hypot(ev.x - this.px, ev.y - this.py);
      if (d < 380 && ev.t > 0.8) ev.t = 0.8;
      const a = Math.min(1, ev.t / 0.8) * 0.8;
      softDot(ctx, ev.x, ev.y, 60, dotAB('#e8f4ff', '#7fa8ff'), a);
    }
    ctx.restore();
    // Ereignis: Schatten huscht hinter dem Schließmuskel vorbei (dunkle Gestalt, über die Membran gezogen)
    if (ev?.kind === 'schatten') {
      const T2 = this.tube!, p = 1 - ev.t / 3, hw = tubeHw0(T2, ev.y), x = ev.x - hw + p * hw * 2, a = Math.sin(p * Math.PI) * 0.6;
      ctx.save();
      ctx.fillStyle = `rgba(0,0,0,${a})`;
      ctx.translate(x, ev.y - 20);
      ctx.beginPath(); ctx.ellipse(0, 0, 34, 12, 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-10, -6); ctx.lineTo(-30, -26); ctx.lineTo(4, -8); ctx.moveTo(-10, 6); ctx.lineTo(-30, 26); ctx.lineTo(4, 8); ctx.fill();
      ctx.restore();
    }
    if (ev) this.drawHiveEvent(ctx, ev);
    void t;
  }

  /** neue Erscheinungen: Spiegelbild, Geisterjäger, Flüstern, falscher Gang, Spur, Fenster, Blicke */
  private drawHiveEvent(ctx: CanvasRenderingContext2D, ev: NonNullable<ShooterGame['hEvent']>): void {
    const T = this.tube!, time = this.time, life = ev.t / ev.dur, p = 1 - life;
    // weich ein- und ausblenden
    const fade = Math.min(1, p * ev.dur * 2, ev.t * 2);
    ctx.save();
    if (ev.kind === 'spiegel') {
      const sprite = shipSprite(this.ship.sprite, this.ship.fallback);
      const size = (this.ship.size === 40 ? SPRITE_SIZE * 0.86 : this.ship.size), y = 2 * ev.y - this.py;
      if (sprite && y < this.py - 60) {
        // gespiegelte Blickrichtung, leicht versetzte, blasse Doppelbilder (wie ein schlechtes Echo)
        for (const [dx, a] of [[-2.5, 0.16], [2.5, 0.16], [0, 0.4]] as const) {
          ctx.save();
          ctx.globalAlpha = a * fade * (0.8 + 0.2 * Math.sin(time * 23));
          ctx.translate(ev.x + dx, y);
          // Punktspiegelung: das Gegenbild schaut dich an
          ctx.rotate(this.aimA + Math.PI * 1.5);
          ctx.drawImage(sprite.img, -size / 2, -size / 2, size, size);
          ctx.restore();
        }
        // die Spiegelfläche: ein kaum sichtbares Flimmern quer durch den Schlauch
        const hw = tubeHw0(T, ev.y), cx = tubeCx(T, ev.y);
        ctx.globalAlpha = 0.12 * fade;
        ctx.strokeStyle = '#b8d8ff'; ctx.lineWidth = 1;
        ctx.beginPath(); for (let x = -hw; x <= hw; x += 12) ctx.lineTo(cx + x, ev.y + Math.sin(x * 0.05 + time * 4) * 3); ctx.stroke();
      }
    } else if (ev.kind === 'phantom' && ev.e) {
      const spr = enemySprite(this.spriteKey(ev.e), 'khaak');
      const a = ev.t > 1 ? fade : ev.t, ang = Math.atan2(this.py - ev.y, this.px - ev.x) + Math.PI / 2;
      const gr = ctx.createRadialGradient(ev.x, ev.y, 0, ev.x, ev.y, 70);
      gr.addColorStop(0, rgba('#c08bff', 0.35 * a)); gr.addColorStop(1, rgba('#6a2bb0', 0));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(ev.x, ev.y, 70, 0, Math.PI * 2); ctx.fill();
      if (spr) {
        const size = ev.e.r * spr.scale;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.45 * a * (0.7 + 0.3 * Math.sin(time * 31));
        ctx.translate(ev.x, ev.y); ctx.rotate(ang);
        ctx.drawImage(spr.img, -size / 2, -size / 2 - spr.oy * size, size, size);
      }
    } else if (ev.kind === 'fluestern' && ev.pts && ev.txt) {
      ctx.font = 'italic 500 15px Barlow, sans-serif';
      ctx.textAlign = 'center';
      for (const [i, q] of ev.pts.entries()) {
        // Wort für Wort, jedes taucht auf und verblasst wieder
        const k = clamp(p * ev.dur - i * 0.7, 0, 3), a = Math.sin((k / 3) * Math.PI) * 0.55;
        if (a <= 0.01) continue;
        ctx.save();
        ctx.translate(q.x, q.y); ctx.scale(q.a, 1);
        ctx.fillStyle = rgba('#d8c8ff', a);
        ctx.shadowColor = '#b46bff'; ctx.shadowBlur = 10;
        ctx.fillText(ev.txt[i], Math.sin(time * 3 + i) * 2, 0);
        ctx.restore();
      }
    } else if (ev.kind === 'gang' && ev.side) {
      // heller Durchgang, der sich öffnet (Lippen auseinander) und wieder schließt
      const open = Math.min(1, p * ev.dur / 1.5) * Math.min(1, ev.t / 0.8);
      const h = 70 * open, x = ev.x - ev.side * 10;
      const gr = ctx.createRadialGradient(x, ev.y, 0, x, ev.y, 90);
      gr.addColorStop(0, rgba('#ffe9c8', 0.5 * open)); gr.addColorStop(0.5, rgba('#b46bff', 0.2 * open)); gr.addColorStop(1, rgba('#6a2bb0', 0));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, ev.y, 90, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rgba('#fff4e0', 0.55 * open);
      ctx.beginPath(); ctx.ellipse(x, ev.y, 14, Math.max(1, h / 2), 0, 0, Math.PI * 2); ctx.fill();
    } else if (ev.kind === 'spur' && ev.pts) {
      ctx.globalCompositeOperation = 'lighter';
      for (const q of ev.pts) {
        // die Spur verglüht von hinten nach vorn
        const a = clamp(q.a * 1.2 - p * 1.2, 0, 1) * Math.min(1, p * ev.dur * 3) * 0.5;
        if (a <= 0.01) continue;
        const gr = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, 14);
        gr.addColorStop(0, rgba('#9fd8ff', a)); gr.addColorStop(1, rgba('#3f7fff', 0));
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(q.x, q.y, 14, 0, Math.PI * 2); ctx.fill();
      }
    } else if (ev.kind === 'sterne' && ev.pts) {
      // Fenster in der Wand: tiefes Blau mit Sternen
      const R = 55;
      ctx.globalAlpha = fade * 0.9;
      ctx.beginPath(); ctx.ellipse(ev.x, ev.y, R * 0.7, R, 0, 0, Math.PI * 2); ctx.clip();
      const gr = ctx.createRadialGradient(ev.x, ev.y, 0, ev.x, ev.y, R);
      gr.addColorStop(0, '#0c1838'); gr.addColorStop(1, '#02030a');
      ctx.fillStyle = gr; ctx.fillRect(ev.x - R, ev.y - R, R * 2, R * 2);
      for (const q of ev.pts) { ctx.fillStyle = rgba('#e8f0ff', q.a * (0.6 + 0.4 * Math.sin(time * 4 + q.a * 9))); ctx.fillRect(ev.x + q.x * R * 0.7, ev.y + q.y * R, 1.6, 1.6); }
    } else if (ev.kind === 'blicke' && ev.pts) {
      for (const q of ev.pts) {
        // jedes Paar öffnet sich zu seiner Zeit; im Lichtkegel oder zu nah: weg
        const k = p * ev.dur - q.a;
        if (k < 0 || k > 3.5 || Math.hypot(q.x - this.px, q.y - this.py) < 240) continue;
        const blink = Math.abs(Math.sin(time * 0.9 + q.a * 4)) > 0.12 ? 1 : 0.1, a = Math.min(1, k * 2, (3.5 - k) * 2) * blink;
        for (const s of [-1, 1]) {
          const gx = q.x + s * 7;
          ctx.fillStyle = rgba('#ff5c6c', 0.85 * a);
          ctx.beginPath(); ctx.ellipse(gx, q.y, 3.6, 1.6, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = rgba('#ff5c6c', 0.18 * a);
          ctx.beginPath(); ctx.arc(gx, q.y, 10, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  /** Logbuch eines Fundes: Fenster unten über den Sticks, blendet ein und aus */
  /** Fragment gelesen: weiterfliegen (Finger und Tasten neu ansetzen, nichts „hängt“) */
  private closeLog(): void {
    if (!this.logShow) return;
    this.logShow.hold = false; this.logShow.t = 0.4;
    this.keys.clear(); this.mouseFire = false; this.joy = null; this.aim = null;
  }

  private drawHiveLog(ctx: CanvasRenderingContext2D): void {
    const lg = this.logShow!, lines = lg.text.split('\n'), a = lg.hold ? 1 : lg.t / 0.4;
    const w = Math.min(this.w - 24, 420), x = (this.w - w) / 2;
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    ctx.font = '500 11.5px Barlow, sans-serif';
    // Zeilen umbrechen
    const rows: [string, boolean][] = [];
    for (const [i, l] of lines.entries()) {
      let cur = '';
      for (const word of l.split(' ')) { const nx = cur ? `${cur} ${word}` : word; if (ctx.measureText(nx).width > w - 24) { rows.push([cur, i === 0]); cur = word; } else cur = nx; }
      rows.push([cur, i === 0]);
    }
    const h = 36 + rows.length * 15, y = TOP + 70;
    this.logRect = [x, y, w, h];
    ctx.fillStyle = 'rgba(6,3,12,0.88)';
    ctx.strokeStyle = 'rgba(255,210,122,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'left';
    for (const [i, [txt, head]] of rows.entries()) {
      ctx.fillStyle = head ? '#ffd27a' : '#e4f3f0';
      ctx.font = head ? '600 12px "Chakra Petch", Barlow, sans-serif' : '500 11.5px Barlow, sans-serif';
      ctx.fillText(txt, x + 12, y + 20 + i * 15);
    }
    if (lg.hold) {
      ctx.textAlign = 'right'; ctx.fillStyle = rgba('#ffd27a', 0.55 + 0.25 * Math.sin(performance.now() / 400));
      ctx.font = '600 10.5px "Chakra Petch", Barlow, sans-serif';
      ctx.fillText(this.pc ? 'LEERTASTE – WEITER' : 'HIER TIPPEN – WEITER', x + w - 12, y + h - 10);
    }
    ctx.restore();
  }

  /**
   * Wandschmuck verteilen (fest aus der Lage abgeleitet, ohne den Spielzufall zu verschieben): an beiden Wänden etwa alle
   * 230 Punkte eine Kristallgruppe oder ein Brutsack – nicht an Verwachsungen, Toren, Kammern, Sperren und Mündungen;
   * dazu einige an den Umwegen und Brutsäcke in Schläfernestern
   */
  private makeHiveDecor(): { x: number; y: number; img: string; size: number; rot: number }[] {
    const t = this.tube!, out: { x: number; y: number; img: string; size: number; rot: number }[] = [];
    const h = (n: number) => { const v = Math.sin(n * 91.37 + 17.1) * 43758.5453; return v - Math.floor(v); };
    const pick = (n: number) => (h(n * 3.1) < 0.55 ? `hive-kristall-${'abcd'[Math.floor(h(n * 5.7) * 4)]}` : `hive-brut-${'abcd'[Math.floor(h(n * 7.3) * 4)]}`);
    const busy = (x: number, y: number) => t.seals.some((z) => Math.abs(y - z) < 320) || t.gates.some((g) => Math.abs(y - g.y) < 360)
      || t.chokes.some((c) => Math.abs(y - c) < 220) || t.pockets.some((p) => Math.abs(y - p.y) < p.r + 60)
      || t.branches.some((b) => Math.hypot(b.mouth[0] - x, b.mouth[1] - y) < b.hw + 140) || y < t.coreY + 400;
    let n = 0;
    for (let y = t.coreY + 400; y < t.entryY - 250; y += 230) for (const sd of [-1, 1] as const) {
      n++;
      const yy = y + (h(n) - 0.5) * 120;
      if (h(n * 1.7) < 0.4) continue;
      const x = tubeCx(t, yy) + sd * (tubeHw0(t, yy) + 30);
      if (busy(x, yy)) continue;
      const img = pick(n);
      out.push({ x, y: yy, img, size: (img.includes('brut') ? 90 : 75) + h(n * 2.3) * 50, rot: h(n * 4.1) * Math.PI * 2 });
    }
    for (const b of t.branches) {
      if (b.kind !== 'loop') continue;
      for (let k = 3; k < b.pts.length - 3; k += 4) {
        n++;
        if (h(n * 1.3) < 0.45) continue;
        const [ax, ay] = b.pts[k - 1], [bx, by] = b.pts[k + 1], l = Math.hypot(bx - ax, by - ay) || 1, sd = h(n * 2.9) < 0.5 ? -1 : 1;
        out.push({ x: b.pts[k][0] - ((by - ay) / l) * sd * (b.hw + 25), y: b.pts[k][1] + ((bx - ax) / l) * sd * (b.hw + 25), img: pick(n), size: 70 + h(n * 2.3) * 40, rot: h(n * 4.1) * Math.PI * 2 });
      }
    }
    // nichts, dessen Mitte frei im Gang schwebt (z. B. Umweg-Rand, der in den Hauptschlauch fällt)
    const hw = (y: number) => tubeHw0(t, y), all = () => 1;
    for (let i = out.length - 1; i >= 0; i--) if (inMaze(t, out[i].x, out[i].y, 12, hw, all)) out.splice(i, 1);
    for (const [i, p] of t.pockets.entries()) if (p.content === 'nest') for (const f of [0.6, 0.85]) {
      const y = p.y + (f - 0.72) * p.r * 2.2;
      out.push({ x: tubeCx(t, y) + p.side * (tubeHw0(t, y) + pocketExtra(p, y) * f), y, img: `hive-brut-${'abc'[(i + Math.round(f * 10)) % 3]}`, size: 110, rot: h(y) * 6 });
    }
    return out;
  }

  /**
   * Karte im Kopf, lebende Wand und Echo-Schläfer:
   * - Karte: was im Licht lag, merkt sich das Radar (Felder im Labyrinth)
   * - Wand: wer reglos im weichen Gewebe hängt, wird nach 1,5 s von Fasern gehalten – sie bremsen und machen unruhig, bis
   *   man sich losreißt
   * - Echo: ein Kha'ak-Jäger folgt lautlos, solange er nicht im Licht ist; im Licht erstarrt er. Erreicht er den Jäger,
   *   schlägt er zu und verschwindet
   */
  private updateHiveMind(dt: number, hwAt: (y: number, sd: -1 | 1) => number, bo: (i: number) => number, cy: number | undefined): void {
    const t = this.tube!;
    // Karte
    this.mapT -= dt;
    if (this.mapSeen && this.mapT <= 0) {
      this.mapT = 0.25;
      const C = HIVE_MAP_CELL, W = Math.ceil(t.WW / C), R = 520;
      for (let gy = Math.max(0, Math.floor((this.py - R) / C)); gy <= Math.floor((this.py + R) / C); gy++) for (let gx = Math.max(0, Math.floor((this.px - R) / C)); gx < W && gx <= Math.floor((this.px + R) / C); gx++) {
        const k = gy * W + gx;
        if (this.mapSeen[k] || k >= this.mapSeen.length) continue;
        const x = (gx + 0.5) * C, y = (gy + 0.5) * C, d = Math.hypot(x - this.px, y - this.py);
        const inCone = d < R && Math.abs(Math.atan2(Math.sin(Math.atan2(y - this.py, x - this.px) - this.aimA), Math.cos(Math.atan2(y - this.py, x - this.px) - this.aimA))) < 0.62;
        if ((d < 300 || inCone) && inMaze(t, x, y, 0, hwAt, bo, cy)) this.mapSeen[k] = 1;
      }
    }
    // lebende Wand
    const speed = Math.hypot(this.pvx, this.pvy), inLip = mazeClamp(t, this.px, this.py, 58, hwAt, bo, cy, this.hiveEsc);
    this.stickT = inLip.hit && speed < 45 ? this.stickT + dt : Math.max(0, this.stickT - dt * 3);
    if (!this.grab && this.stickT > 1.5) {
      const dx = inLip.x - this.px, dy = inLip.y - this.py, dl = Math.hypot(dx, dy) || 1;
      this.grab = { x: this.px - (dx / dl) * 60, y: this.py - (dy / dl) * 60, t: 0 };
      sfx.flesh(0.7);
    }
    if (this.grab) {
      this.grab.t += dt;
      this.pvx *= Math.max(0, 1 - 2.6 * dt); this.pvy *= Math.max(0, 1 - 2.6 * dt);
      this.stir(3 * dt);
      // losgerissen: weit genug weg vom Haltepunkt
      if (Math.hypot(this.px - this.grab.x, this.py - this.grab.y) > 140 || this.hiveEsc) {
        for (let k = 0; k < 10; k++) this.fx.add({ x: this.px, y: this.py, vx: (Math.random() - 0.5) * 140, vy: (Math.random() - 0.5) * 140, color: Math.random() < 0.5 ? '#8a3a8a' : '#5a2a6a', size: 2 + Math.random() * 2, kind: 'spark', max: 0.8, drag: 2 });
        sfx.flesh(0.8);
        this.grab = null; this.stickT = 0;
      }
    }
    // Echo-Schläfer
    const prog = (t.entryY - this.py) / (t.entryY - t.coreY);
    this.echoCd -= dt;
    if (!this.echo && this.echoCd <= 0 && prog > 0.2 && !this.hiveEsc && this.enemies.some((e) => e.sleep)) {
      // taucht hinter dem Jäger auf, außer Sicht
      const y = Math.min(t.entryY - 100, this.py + 620), q = mazeClamp(t, tubeCx(t, y), y, 20, hwAt, bo, cy);
      this.echo = { x: q.x, y: q.y, lit: false };
    }
    if (this.echo) {
      const e = this.echo, d = Math.hypot(this.px - e.x, this.py - e.y);
      const ang = Math.atan2(e.y - this.py, e.x - this.px), da = Math.abs(Math.atan2(Math.sin(ang - this.aimA), Math.cos(ang - this.aimA)));
      e.lit = d < 300 || (d < HIVE_LIGHT_R && da < 0.6);
      if (!e.lit) {
        const sp = 95 * HIVE_SLOW * 2;
        // gleitet lautlos auch durch das Gewebe – an keine Wand gebunden
        e.x += ((this.px - e.x) / Math.max(1, d)) * sp * dt; e.y += ((this.py - e.y) / Math.max(1, d)) * sp * dt;
      }
      if (d < 45) {
        this.damagePlayer(6 + this.level * 2, 0.6, [e.x, e.y]);
        this.stir(28); this.shake = Math.max(this.shake, 0.5); this.beatPulse = 1;
        sfx.flesh(1); sfx.heartbeat(1);
        for (let k = 0; k < 16; k++) this.fx.add({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 220, vy: (Math.random() - 0.5) * 220, color: Math.random() < 0.5 ? '#c08bff' : '#2a0f3a', size: 2 + Math.random() * 3, kind: 'spark', max: 0.7, drag: 2 });
        this.echo = null; this.echoCd = 45 + this.r() * 25;
      } else if (this.hiveEsc || d > 1600) { this.echo = null; this.echoCd = 30; }
    }
  }

  /** Nebengänge: versteckte öffnen sich bei Annäherung, Scheingänge schließen sich kurz davor */
  private updateBranches(dt: number): void {
    const t = this.tube!;
    for (const [i, b] of t.branches.entries()) {
      const d = Math.hypot(b.mouth[0] - this.px, b.mouth[1] - this.py);
      if (b.kind === 'hidden' && this.branchGoal[i] === 0 && d < 300) {
        this.branchGoal[i] = 1;
        // die Wand reißt auf: Fasern, ein tiefes, nasses Geräusch
        for (let k = 0; k < 26; k++) this.fx.add({ x: b.mouth[0] + (Math.random() - 0.5) * 30, y: b.mouth[1] + (Math.random() - 0.5) * 160, vx: b.side * (30 + Math.random() * 80), vy: (Math.random() - 0.5) * 60, color: Math.random() < 0.5 ? '#b46bff' : '#5a2a8a', size: 2 + Math.random() * 2.5, kind: 'spark', max: 1, drag: 1.4 });
        sfx.heartbeat(0.7); sfx.flesh(0.9);
        this.shake = Math.max(this.shake, 0.25);
      }
      if (b.kind === 'false' && this.branchGoal[i] === 1 && d < 330) {
        this.branchGoal[i] = 0;
        sfx.heartbeat(0.5); sfx.flesh(0.6);
      }
      const g = this.branchGoal[i], rate = b.kind === 'false' ? 2.2 : 0.9;
      this.branchOpen[i] += clamp(g - this.branchOpen[i], -rate * dt, rate * dt);
    }
  }

  /**
   * Ein unheimliches Ereignis: ein Schatten huscht hinter einem Schließmuskel vorbei, ein Schläfer öffnet kurz die Augen,
   * Funkrauschen der „Kreuzotter“ aus der Tiefe oder ein fernes Licht, das erlischt, wenn man näher kommt
   */
  private startHiveEvent(): void {
    const t = this.tube!, r = () => this.r();
    const gate = t.gates.find((g) => g.y < this.py && this.py - g.y < 900);
    const sleeper = this.enemies.filter((e) => e.sleep && Math.hypot(e.x - this.px, e.y - this.py) < 700)[0];
    // nie zweimal dasselbe hintereinander
    const opts: HiveEv[] = ['funk', 'licht', 'spiegel', 'phantom', 'fluestern', 'gang', 'spur', 'stoerung', 'sterne', 'blicke'];
    if (gate) opts.push('schatten');
    if (sleeper) opts.push('augen');
    const pool = opts.filter((k) => k !== this.lastEv && (k !== 'phantom' || this.enemies.some((e) => e.sleep)));
    const kind = pool[Math.floor(r() * pool.length)];
    this.lastEv = kind;
    const side = (r() < 0.5 ? -1 : 1) as -1 | 1;
    const ev = (o: { t: number; x: number; y: number; e?: Enemy; side?: -1 | 1; pts?: { x: number; y: number; a: number }[]; txt?: string[] }) => { this.hEvent = { kind, dur: o.t, ...o }; };
    const ahead = (d: number) => Math.max(t.capY + 200, this.py - d);
    if (kind === 'schatten') ev({ t: 3, x: tubeCx(t, gate!.y), y: gate!.y });
    else if (kind === 'augen') ev({ t: 1.8, x: sleeper.x, y: sleeper.y, e: sleeper });
    else if (kind === 'funk') {
      ev({ t: 2, x: this.px, y: this.py });
      sfx.radioStatic();
      const lines = ['… Kreuzotter … hört uns … jemand …', '… Ilm … melde dich … Ilm …', '… Naht … unten … zielen …', '… Vash an alle … nicht zurück … Gang schließt …', '… wir sind schon drin … wir waren immer drin …'];
      this.floats.add(this.px, this.py - 70, lines[Math.floor(r() * lines.length)], '#8fa3a8', 12);
    } else if (kind === 'licht') { const y = ahead(750); ev({ t: 12, x: tubeCx(t, y) + (r() - 0.5) * 200, y }); }
    // Spiegelbild: ein blasser Jäger wie deiner kommt dir entgegen, spiegelt jede Bewegung und verschwindet kurz vor dir
    else if (kind === 'spiegel') ev({ t: 8, x: 0, y: ahead(240) });
    // Geisterjäger: ein Kha'ak-Jäger rast auf dich zu – und fliegt durch dich hindurch
    else if (kind === 'phantom') { const y = ahead(700); ev({ t: 6, x: tubeCx(t, y) + (r() - 0.5) * 120, y, e: this.enemies.find((e) => e.sleep) }); }
    // Flüstern: blasse Worte an den Wänden, manche spiegelverkehrt
    else if (kind === 'fluestern') {
      const sets = [['kehr', 'um'], ['du', 'warst', 'schon', 'hier'], ['Ilm?'], ['nicht', 'atmen'], ['es', 'träumt', 'dich'], ['Kesh', 'hört', 'zu'], ['zähl', 'die', 'Herzschläge']];
      const words = sets[Math.floor(r() * sets.length)];
      const pts = words.map((_, i) => { const y = this.py - 160 - i * 70 - r() * 40, sd = i % 2 ? side : -side; return { x: tubeCx(t, y) + sd * (tubeHw0(t, y) - 70 - r() * 40), y, a: r() < 0.35 ? -1 : 1 }; });
      ev({ t: 6, x: this.px, y: this.py, pts, txt: words });
    }
    // falscher Gang: in der Wand öffnet sich ein heller Durchgang – und schließt sich, wenn du näher kommst
    else if (kind === 'gang') { const y = ahead(520); ev({ t: 14, x: tubeCx(t, y) + side * tubeHw0(t, y), y, side }); }
    // Spur: frische Triebwerksspuren vor dir, als sei gerade jemand hier entlanggeflogen
    else if (kind === 'spur') {
      const pts: { x: number; y: number; a: number }[] = [];
      let x = this.px;
      for (let i = 0; i < 40; i++) { const y = this.py - 120 - i * 22; x += (tubeCx(t, y) - x) * 0.08 + Math.sin(i * 0.5) * 6; pts.push({ x, y, a: 1 - i / 40 }); }
      ev({ t: 6, x: this.px, y: this.py, pts });
    }
    // Störung: Anzeigen flackern, der Weg zum Kern springt, Rauschen
    else if (kind === 'stoerung') { ev({ t: 2.6, x: this.px, y: this.py }); sfx.radioStatic(); }
    // Fenster: ein Stück Wand wird durchsichtig – dahinter Sterne, wo keine sein können
    else if (kind === 'sterne') {
      const y = ahead(330), pts = Array.from({ length: 30 }, () => ({ x: (r() - 0.5) * 2, y: (r() - 0.5) * 2, a: 0.3 + r() * 0.7 }));
      ev({ t: 7, x: tubeCx(t, y) + side * (tubeHw0(t, y) - 20), y, side, pts });
    }
    // Blicke: Augenpaare in den Wänden öffnen sich, eines nach dem anderen – im Licht sind sie fort
    else {
      const pts = Array.from({ length: 7 }, (_, i) => { const y = this.py - 140 - r() * 600, sd = i % 2 ? 1 : -1; return { x: tubeCx(t, y) + sd * (tubeHw0(t, y) + 6), y, a: r() * 2.5 }; });
      ev({ t: 7, x: this.px, y: this.py, pts });
    }
  }

  /** laufendes Ereignis: was sich bewegt oder auf Nähe reagiert */
  private updateHiveEvent(dt: number): void {
    const ev = this.hEvent!, t = this.tube!;
    if (ev.kind === 'spiegel') {
      // Spiegel quer zum Schlauch bei ev.y: das Bild steht so weit dahinter wie du davor
      ev.x = 2 * tubeCx(t, ev.y) - this.px;
      if (this.py - ev.y < 120 && ev.t > 0.5) ev.t = 0.5;
    } else if (ev.kind === 'phantom') {
      const d = Math.hypot(this.px - ev.x, this.py - ev.y), sp = 300;
      if (ev.t > 1) { ev.x += ((this.px - ev.x) / Math.max(1, d)) * sp * dt; ev.y += ((this.py - ev.y) / Math.max(1, d)) * sp * dt; }
      else ev.y += sp * dt;
      if (d < 50 && ev.t > 1) { ev.t = 1; this.beatPulse = 1; sfx.heartbeat(0.9); }
    } else if ((ev.kind === 'gang' || ev.kind === 'sterne') && Math.hypot(ev.x - this.px, ev.y - this.py) < (ev.kind === 'gang' ? 280 : 200) && ev.t > 0.8) ev.t = 0.8;
  }

  /** ein Gegner im Schlauch bei y, quer verteilt (k) */
  private spawnTubeFoe(kind: EKind, y: number, k: number): void {
    const t = this.tube!, hw = Math.max(40, tubeHw0(t, y) - 60), x = tubeCx(t, y) + (((k * 0.37) % 1) * 2 - 1) * hw;
    const e = this.makeEnemy(kind, x, y);
    e.target = 'p';
    this.enemies.push(e);
  }

  /** Gegner ohne Punkte und Beute entfernen (Einsturz) – mit Explosion */
  private killEnemyQuiet(e: Enemy): void {
    this.explode(e.x, e.y, '#c77dff', 0.6, false, 5.4, this.foeStyle(e));
    this.enemies = this.enemies.filter((q) => q !== e && q.parent !== e);
  }

  private spawnNest(): void {
    const core = this.makeEnemy('boss', this.fX, this.fY);
    const st = enemyStats('boss', this.level, { extra: 2.4, tune: this.tune });
    core.hp = core.max = st.hp;
    core.sh = core.shMax = st.sh;
    const lay = NEST_LAYOUT[this.side === 'khaak' ? 'khaak' : 'xenon'];
    core.r = this.side === 'khaak' ? 36 : 52;
    core.nest = true;
    // das Nest steht fest, Bild wie geliefert: Kern oben, das untere Brutmodul zeigt zu dir
    core.ang = -Math.PI / 2;
    core.target = 'p';
    this.enemies.push(core);
    const parts: [number, number, 'brut' | 'laser'][] = [];
    for (const m of lay.mods) for (const [x, y] of m.opens) parts.push([x * NEST_SCALE, y * NEST_SCALE, 'brut']);
    for (const [x, y] of lay.lasers) parts.push([x * NEST_SCALE, y * NEST_SCALE, 'laser']);
    for (const [ox, oy, weapon] of parts) {
      const t = this.makeEnemy('turret', core.x + ox, core.y + oy);
      t.parent = core; t.ox = ox; t.oy = oy; t.weapon = weapon;
      if (weapon === 'brut') { const b = enemyStats('turret', this.level, { extra: 2.2, tune: this.tune }); t.hp = t.max = b.hp; t.sh = t.shMax = b.sh; t.r = 16; }
      t.cd = weapon === 'brut' ? 2 + this.r() * 4 : 2 + this.r() * 2;
      this.enemies.push(t);
    }
    this.bossT = 0;
    this.spawnNestSurroundings();
  }

  /**
   * Umgebung des Nests: zwei Nebennester (brüten Späher-Cluster bzw. Xenon-Drohnen) seitlich davor und vier
   * Turmplattformen auf dem Anflugweg – alles freiwillige Ziele, die das Ausheben schwerer machen
   */
  private spawnNestSurroundings(): void {
    const kh = this.side === 'khaak';
    const hives = kh ? ['khaak-nebennest-a-ki', 'khaak-nebennest-b-ki'] : ['xenon-nebennest-a-ki', 'xenon-nebennest-b-ki'];
    const plats = (kh ? ['dreifach', 'zwilling', 'lanze', 'strahl'] : ['xgatling', 'xzwilling', 'xlaser', 'xgatling']) as (keyof typeof PLATS)[];
    for (const [dx, dy, img] of [[-600, 520, hives[0]], [600, 520, hives[1]]] as const) {
      const h = this.makeEnemy('boss', this.fX + dx, this.fY + dy);
      const st = enemyStats('boss', this.level, { mini: true, tune: this.tune });
      h.hp = h.max = st.hp; h.sh = h.shMax = st.sh;
      h.r = 52; h.mini = true; h.hive = { img }; h.target = 'p';
      h.ang = this.r() * Math.PI * 2;
      h.broodT = 6 + this.r() * 6;
      this.enemies.push(h);
    }
    this.spawnPlats([[this.fX - 380, this.fY + 950, plats[0]], [this.fX + 380, this.fY + 950, plats[1]], [this.fX - 900, this.fY + 150, plats[2]], [this.fX + 900, this.fY + 150, plats[3]]]);
  }

  /** Turmplattformen an festen Punkten der Karte */
  private spawnPlats(list: [number, number, keyof typeof PLATS][]): void {
    for (const [x, y, type] of list) {
      const t = this.makeEnemy('turret', x, y);
      const st = enemyStats('turret', this.level, { extra: 2, tune: this.tune });
      t.hp = t.max = st.hp; t.sh = t.shMax = st.sh;
      t.r = 20; t.plat = PLATS[type]; t.target = 'p';
      t.ang = Math.atan2(this.py - t.y, this.px - t.x);
      t.cd = 2 + this.r() * 2;
      this.enemies.push(t);
    }
  }

  /**
   * Turmplattformen bei Bergung und Flucht (nur Xenon und Kha'ak – für Piraten gibt es keine): bei der Bergung bewachen
   * drei das Wrackfeld (ihre Geschosse zerstören auch Container), bei der Flucht stehen drei im Halbkreis um den
   * Frachter und nehmen ihn ins Visier, wenn du außer Reichweite bist
   */
  private spawnMissionPlats(): void {
    if (this.side === 'pirate' || this.side === 'heg') return;
    const kh = this.side === 'khaak';
    if (this.mission === 'bergung') {
      const x = this.fX, y = this.fY - 1200;
      this.spawnPlats([[x - 600, y, kh ? 'dreifach' : 'xgatling'], [x + 600, y, kh ? 'zwilling' : 'xzwilling'], [x, y - 350, kh ? 'lanze' : 'xlaser']]);
    } else if (this.mission === 'flucht') {
      const x = this.fX, y = this.fY;
      this.spawnPlats([[x - 430, y - 260, kh ? 'dreifach' : 'xgatling'], [x + 430, y - 260, kh ? 'zwilling' : 'xzwilling'], [x, y - 560, kh ? 'strahl' : 'xlaser']]);
    }
  }

  /** Turmplattform: Kopf dreht sich mit begrenzter Rate zu dir, lädt sichtbar und feuert Kyon-Strahlen aus den Mündungen */
  private updatePlat(e: Enemy, dt: number): void {
    const d = e.plat!;
    e.vx = 0; e.vy = 0;
    // Ziel: du, solange du in Reichweite bist – sonst ein Schutzziel in Reichweite (Flucht: der Frachter)
    let tx = this.px, ty = this.py, dist = Math.hypot(this.px - e.x, this.py - e.y);
    if (dist > d.len + 30) {
      const w = this.wardOf(e);
      if (w) { const wd = Math.hypot(this.wx(w) - e.x, this.wy(w) - e.y); if (wd < d.len) { tx = this.wx(w); ty = this.wy(w); dist = wd; } }
    }
    const want = Math.atan2(ty - e.y, tx - e.x);
    // während des Ladens bleibt die Richtung stehen (wer ausweicht, entkommt)
    // Kanone im Feuerstoß: folgt dem Ziel weiter, Schuss um Schuss (Zwilling: abwechselnd aus beiden Rohren)
    if (e.burst) {
      e.ang = wrapA(turnTo(e.ang, want, d.turn * dt));
      e.burstT = (e.burstT ?? 0) - dt;
      if (e.burstT <= 0) {
        e.burstT = d.gap ?? 0.1;
        const sd = d.side[e.burst % d.side.length], [mx, my] = this.platMuzzle(e, sd), v = d.v ?? 400;
        const a = e.ang + (this.r() - 0.5) * 0.06;
        this.bullets.push({ x: mx, y: my, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dmg: d.dmg * this.enemyDmg * TURRET_DMG, from: 'e', life: d.len / v, color: d.color ?? '#ff5c6c', w: d.w ?? 2, pierce: 0 });
        e.burst--;
        if (this.onScreen(e.x, e.y)) sfx.enemyShot(this.panAt(e.x));
      }
      return;
    }
    if (e.plT == null) e.ang = wrapA(turnTo(e.ang, want, d.turn * dt));
    if (e.plT != null) {
      e.plT -= dt;
      if (e.plT <= 0) {
        e.plT = undefined;
        if (d.fire === 'gun') { e.burst = d.burst ?? 8; e.burstT = 0; return; }
        for (const a of d.fan ? [-d.fan, 0, d.fan] : [0]) for (const sd of d.side) {
          const [mx, my] = this.platMuzzle(e, sd);
          if (d.fire === 'beam') this.fireKyon(e, e.ang + a, d.dmg * TURRET_DMG, d.len, [mx, my], d.color, 1);
          else this.fireKyon(e, e.ang + a, d.dmg * TURRET_DMG, d.len, [mx, my]);
        }
      }
      return;
    }
    e.cd -= dt;
    if (e.cd <= 0 && dist < d.len + 30 && this.outcome !== 'player' && Math.abs(wrapA(want - e.ang)) < 0.25) {
      e.cd = (d.cd * (this.level >= 4 ? 0.85 : 1) + this.r() * 0.6) / TURRET_RATE;
      e.plT = d.charge;
    }
  }

  /** Mündung eines Plattformturms (sd = Querversatz des Rohrs) */
  private platMuzzle(e: Enemy, sd: number): [number, number] {
    const d = e.plat!, c = Math.cos(e.ang), sn = Math.sin(e.ang);
    return [e.x + c * d.muzzle - sn * sd, e.y + sn * d.muzzle + c * sd];
  }

  /** Nebennest: steht still, dreht sich langsam und entlässt alle paar Sekunden einen Vierer-Cluster Späher */
  private updateHive(e: Enemy, dt: number): void {
    e.vx = 0; e.vy = 0;
    e.ang = wrapA(e.ang + dt * 0.04);
    // im Hive brüten die Säcke erst, wenn du in der Nähe bist
    if (this.tube && (this.unrestLevel < 2 || Math.abs(e.y - this.py) > 1000)) return;
    e.broodT = (e.broodT ?? 8) - dt;
    if (e.broodT > 0) return;
    e.broodT = Math.max(9, 16 - this.level) + this.r() * 4;
    const a = Math.atan2(this.py - e.y, this.px - e.x);
    if (this.side !== 'khaak') {
      // Xenon: drei N-Drohnen, solange nicht schon viele unterwegs sind
      if (this.enemies.filter((q) => q.kind === 'n').length >= 10 * this.big || this.enemies.length > this.fieldCap) return;
      for (let q = 0; q < 3; q++) {
        const j = this.makeEnemy('n', e.x + Math.cos(a) * 70 + (q - 1) * 16, e.y + Math.sin(a) * 70);
        const aa = a + (q - 1) * 0.5;
        j.ang = aa; j.vx = Math.cos(aa) * 200; j.vy = Math.sin(aa) * 200; j.target = 'p';
        this.enemies.push(j);
      }
      this.fx.add({ x: e.x, y: e.y, color: '#ff5c6c', size: 5, kind: 'ring', max: 0.5 });
      return;
    }
    if (!this.broodRoom()) return;
    this.spawnCluster(4, e.x + Math.cos(a) * 70, e.y + Math.sin(a) * 70);
    this.fx.add({ x: e.x, y: e.y, color: '#c77dff', size: 5, kind: 'ring', max: 0.5 });
  }

  /** Nest-Kern: steht still und dreht sich; ohne Brutöffnungen feuert er Ringe */
  private updateNest(e: Enemy, dt: number): void {
    e.vx = 0; e.vy = 0;
    e.cd -= dt;
    if (e.shielded || e.cd > 0 || Math.hypot(this.px - e.x, this.py - e.y) > 620) return;
    e.cd = this.level >= 4 ? 2.4 : 3;
    const o = this.r() * Math.PI;
    if (this.side === 'khaak') for (let q = 0; q < 8; q++) this.fireKyon(e, o + (q / 8) * Math.PI * 2, 9, KYON_LEN + 260);
    else for (let q = 0; q < 12; q++) this.enemyShot(e, o + (q / 12) * Math.PI * 2, 230, 8, '#ff3b4a', 2.5, 2.8);
  }

  /** Brutöffnung des Nests: alle paar Sekunden zwei Drohnen, solange nicht schon viele unterwegs sind */
  private nestBrood(e: Enemy): void {
    const small = this.smallKind;
    if (this.enemies.filter((q) => q.kind === small).length >= (4 + this.level * 2) * this.big || this.enemies.length > this.fieldCap) return;
    const p = e.parent!, a0 = Math.atan2(e.y - p.y, e.x - p.x);
    for (let q = 0; q < 2; q++) {
      const j = this.makeEnemy(small, e.x + Math.cos(a0) * 16, e.y + Math.sin(a0) * 16);
      const a = a0 + (q - 0.5) * 0.8;
      j.ang = a; j.vx = Math.cos(a) * 200; j.vy = Math.sin(a) * 200; j.target = 'p';
      this.enemies.push(j);
    }
    this.fx.add({ x: e.x, y: e.y, color: this.side === 'khaak' ? '#c77dff' : '#ff5c6c', size: 4, kind: 'ring', max: 0.5 });
  }

  /** Piratenkonvoi: drei Frachter in lockerer Reihe, dazu Begleitjäger */
  private spawnConvoy(): void {
    for (let k = 0; k < CARGO_N; k++) {
      const e = this.makeEnemy('cargo', this.fX + (k - 1) * 190, this.fY + Math.abs(k - 1) * 90);
      e.ang = -Math.PI / 2;
      e.target = 'p';
      e.orbit = (k - 1) * 120;
      this.enemies.push(e);
    }
    this.cargoTotal = CARGO_N;
    this.spawnGroup(['jaeger', 'jaeger', 'jaeger', 'jaeger', 'schild', ...(this.level >= 3 ? ['kanone'] as EKind[] : [])], 0);
    // Begleitschutz direkt am Konvoi statt weit draußen
    for (const e of this.enemies) if (e.grp === this.grpN) { e.x = this.fX + (this.r() - 0.5) * 300; e.y = this.fY - 120 + this.r() * 80; }
  }

  /** Piratenfrachter: fliegt zum Tor (leicht versetzt), zwei schwache Abwehrtürme; am Tor entkommt er */
  private updateCargo(e: Enemy, dt: number): void {
    const gx = this.gateX + e.orbit * Math.min(1, Math.max(0, (e.y - this.gateCy) / 900)), gy = this.gateCy;
    const a = Math.atan2(gy - e.y, gx - e.x);
    e.ang = wrapA(turnTo(e.ang, a, TURN.cargo * dt));
    const sp = SPEC.cargo.speed * (1 + 0.08 * (this.level - 1));
    e.vx = Math.cos(e.ang) * sp; e.vy = Math.sin(e.ang) * sp;
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (Math.hypot(gx - e.x, gy - e.y) < 50) {
      this.enemies = this.enemies.filter((q) => q !== e);
      this.cargoEscaped++;
      this.fx.add({ x: e.x, y: e.y, color: '#9fe6ff', size: 10, kind: 'ring', max: 0.6 });
      this.floats.add(e.x, e.y - 40, 'Piratenfrachter entkommen', '#ff9aa4', 15);
      sfx.alarm();
      return;
    }
    e.cd -= dt;
    if (e.cd <= 0 && Math.hypot(this.px - e.x, this.py - e.y) < 400) {
      e.cd = 1.3 + this.r() * 0.4;
      for (const oy of [-26, 30]) {
        const c = Math.cos(e.ang + Math.PI / 2), sn = Math.sin(e.ang + Math.PI / 2);
        const sx = e.x - oy * sn, sy = e.y + oy * c;
        const aa = Math.atan2(this.py + this.pvy * 0.3 - sy, this.px + this.pvx * 0.3 - sx);
        this.bullets.push({ x: sx, y: sy, vx: Math.cos(aa) * 300, vy: Math.sin(aa) * 300, dmg: 4.5 * this.enemyDmg, from: 'e', life: 1.45, color: '#ffd27a', w: 1.6, pierce: 0 });
      }
    }
  }

  // ---------- Ablauf ----------

  update(dt: number): void {
    if (this.done) return;
    const real = dt;
    if (this.prologOn) { this.prolog ??= new Prolog(this.prologHost(), this.prologMark); dt *= this.prolog.slow; }
    this.foesOn = foesTest() && hegTest();
    // Tasten anordnen: das Spiel steht still
    if (this.layEdit) return;
    // taktische Karte: Zeitlupe
    if (this.tac) { if (this.endT >= 0 || this.choosing) this.closeTac(); else dt *= 0.25; }
    // Torpedo zielen: Zeitlupe für TORP_SLOW s (echte Zeit), danach läuft das Spiel wieder normal – zielen geht weiter
    else if (this.torpAim?.on && this.torpSlow < TORP_SLOW) { this.torpSlow += dt; dt *= 0.25; }
    // Manöver zeichnen: starke Zeitlupe, solange der Vorrat reicht
    else if (this.cmd) dt *= this.tickCmd(dt);
    if (this.slowT > 0) { this.slowT -= dt; dt *= 0.4; }
    this.fx.update(dt);
    this.floats.update(dt);
    this.shake = Math.max(0, this.shake - dt);
    this.banner = Math.max(0, this.banner - dt);
    if (this.endT >= 0) {
      this.endT += dt;
      if (this.gateT >= 0) this.gateT += dt;
      this.followCam(dt, true);
      // ein zerbrechendes Großkampfschiff (z. B. der Boss) explodiert auch nach dem Sieg zu Ende
      this.updateDying(dt);
      this.updateDebris(dt);
      if (this.outcome === 'player' && !this.tube) this.driftOn(dt);
      // (höchstens so lange, bis das letzte Wrack zerborsten ist und die Trümmer auseinandertreiben)
      if (this.dying.length) this.endMin = Math.min(7, this.endT + 1.2);
      if (this.endT > Math.max(2.2, this.endMin)) this.done = this.finish();
      return;
    }
    if (this.choosing) return;
    // Logbuch-Fragment lesen: die Zeit steht, bis man tippt
    if (this.logShow?.hold) return;
    this.time += dt;
    this.score.update(dt);
    // Nebelschwaden vorab berechnen (eines je Sekunde, solange ein Nebelfeld ansteht), damit es beim Aufziehen nicht ruckelt
    if (this.fogWarm < FOG_VEILS && this.time > 2 + this.fogWarm && this.fogged && fogVeil(this.side, this.fogWarm, this.veilRgb)) this.fogWarm++;
    // Nebel zieht weich auf bzw. lichtet sich
    this.fog += ((this.fogged ? 1 : 0) - this.fog) * Math.min(1, dt * 0.7);
    this.updateWeather(dt);
    this.shieldHit = Math.max(0, this.shieldHit - dt);
    if (this.wave < 0 && this.time > 0.8 && !this.schoolCfg && !this.prologOn) this.spawnWave();
    if (this.schoolCfg && !this.school) this.school = new FlightSchool(this.schoolHost(), this.schoolCfg);
    this.waveT += dt;
    if (this.bossT >= 0) this.bossT += dt;
    this.updateWards(dt);
    this.updateMission(dt);
    if (this.outcome) return;
    // höchstens rund 60 Gegner zugleich (Großschiff: entsprechend mehr) – weitere Gruppen warten, bis Platz ist
    // Großkampfschiffe (Xenon K, Fregatte, Brutschiff): höchstens eines zugleich (ab Stufe 4 zwei), nach einem Abschuss
    // eine kurze Pause – ein wartendes kommt erst, wenn Platz ist
    this.bigCd = Math.max(0, this.bigCd - dt);
    // Großkampfschiffe nacheinander – die Schiffe der Hegemonie nicht: Korvetten und Fregatten kommen wie Gruppen, nur der
    // Zerstörer einzeln; der verborgene Träger zählt nie mit
    const bigRoom = this.bigCd <= 0 && this.enemies.filter((q) => q.kind === 'boss' && !q.nest && !q.hive && !q.model).length < this.maxBigs;
    const hegRoom = (k: HegKind) => k !== 'z' || !this.enemies.some((q) => q.model === 'heg');
    // Hegemonie: ist kein Gegner der Welle mehr im Feld, kommt der nächste Nachschub sofort (kein Warten auf den Zeitplan)
    if (this.side === 'heg' && this.reinforce.length && this.pendingSpawn < 0 && !this.enemies.some((q) => !q.parent && !q.carried && q.model !== 'heg-c')) {
      const next = Math.min(...this.reinforce.map((g) => g.t));
      if (next > this.waveT) this.waveT = next;
    }
    const due = this.enemies.length < this.fieldCap + 4 + this.sysN ? this.reinforce.find((g) => this.waveT >= g.t && (g.kinds[0] !== 'boss' || (g.heg ? hegRoom(g.heg) : bigRoom))) : undefined;
    if (this.pendingSpawn >= 0) {
      this.pendingSpawn -= dt;
      if (this.pendingSpawn < 0) { this.pendingSpawn = -1; this.spawnWave(); }
    } else if (due) {
      if (due.hegSq) this.spawnHegSquadron(due.hegSq, due.from, { bomber: due.hegBomb });
      else if (due.heg) { const [fx, fy] = this.farPoint(due.from); this.spawnHeg(due.heg, Math.atan2(fy - this.fY, fx - this.fX), 0); }
      else if (due.kinds[0] === 'boss') this.spawnBoss(!due.full, due.from, due.carrier, due.full);
      else this.spawnGroup(due.kinds, due.from, due.swarm);
      this.reinforce = this.reinforce.filter((g) => g !== due);
      this.floats.add(this.px, this.py - 40, due.hegSq ? `${due.hegBomb ? 'Bomberstaffel' : 'Jägerstaffel'} im Anflug! (${due.hegSq})` : due.heg ? `${HEG_NAME[due.heg]} im Anflug!` : due.kinds[0] === 'boss' ? (this.side === 'pirate' ? (due.carrier ? 'Piratenträger im Anflug!' : 'Piratenfregatte im Anflug!') : this.side === 'xenon' ? 'Xenon K im Anflug!' : 'Brutschiff im Anflug!') : due.swarm ? (this.side === 'khaak' ? `Cluster im Anflug! (${due.kinds.length})` : `Schwarm im Anflug! (${due.kinds.length})`) : 'Weitere Gruppe im Anflug!', '#ff9aa4', 14);
      sfx.alarm();
    } else if (this.mission !== 'hive' && this.wave >= 0 && this.waveCleared && !this.reinforce.length && !this.dying.some((d) => d.e.cap) && this.time > this.capRest) {
      // (erst, wenn ein untergehendes Großkampfschiff zerborsten ist – sonst verdecken die Karten seinen Untergang)
      // Welle besiegt
      if (this.wave + 1 >= this.totalWaves) {
        this.winRound();
        return;
      }
      if (this.mode === 'endless') {
        this.score.add(300 * (this.wave + 1), 'Wellen überstanden');
        for (const w of this.liveWards) w.hull = Math.min(w.max, w.hull + w.max * 0.1);
        setGoal(this.goals, 'wave6', this.wave + 2 >= 6 || this.goals.find((g) => g.id === 'wave6')?.done === true);
        setGoal(this.goals, 'wave10', this.wave + 2 >= 10 || this.goals.find((g) => g.id === 'wave10')?.done === true);
      }
      this.section = 'none';
      this.offerCards();
      return;
    } else if (this.mission !== 'hive' && this.wave >= 0 && this.waveT > (!this.counted ? 35 : this.isBossWave(this.wave + 1) ? 100 : 75) && !this.isBossWave(this.wave) && this.wave + 1 < this.totalWaves
      && !this.reinforce.length && this.liveFoes <= Math.max(10, this.fieldCap * 0.35)) {
      // zu langsam: nächste Welle kommt trotzdem (ohne Verbesserung) – aber erst, wenn die alte ausgedünnt ist und keine
      // Gruppe mehr wartet; sonst würden sich die Wellen endlos stapeln
      this.spawnWave();
    }
    const pro = this.prolog;
    if (!pro?.steers) this.updatePlayer(dt);
    this.updateEnv(dt);
    this.emitSmoke(dt);
    // freie Sicht oder Karte ohne Eingabe: Jäger bremsen ab und halten die Stelle (der Träger behält seinen Kurs)
    if ((this.camMode !== 'schiff' || this.tac) && !this.joy) { const k = Math.max(0, 1 - dt * 1.2); this.pvx *= k; this.pvy *= k; }
    // Hive: alle Gegner langsamer (Bewegung, Wenden, Takt) – lauernd statt hektisch
    if (!pro?.still) this.updateEnemies(this.tube ? dt * HIVE_SLOW : dt);
    // Schläfer bleiben reglos an der Wand
    if (this.tube) for (const e of this.enemies) if (e.sleep) { e.x = e.sleep.x; e.y = e.sleep.y; e.vx = e.vy = 0; e.ang = e.sleep.ang; e.cd = 1e9; }
    this.updateDying(dt);
    this.updateBlasts(dt);
    this.updateShots(dt);
    // Rauchringe: dehnen sich aus, treiben langsamer werdend weiter, verwehen
    for (const r of this.smokeRings) { r.t += dt; const k = Math.exp(-2.2 * dt); r.vx *= k; r.vy *= k; r.x += r.vx * dt; r.y += r.vy * dt; }
    if (this.smokeRings.length) this.smokeRings = this.smokeRings.filter((r) => r.t < r.max);
    for (const z of this.muzzleZaps) z.t += dt;
    if (this.muzzleZaps.length) this.muzzleZaps = this.muzzleZaps.filter((z) => z.t < z.max);
    for (const q of this.xlTrails) q.t += dt;
    if (this.xlTrails.length) this.xlTrails = this.xlTrails.filter((q) => q.t < (q.red ? AP_TRAIL : XL_TRAIL));
    this.updateField(dt);
    this.updatePickups(dt);
    this.school?.update(dt);
    if (pro) {
      pro.update(real);
      this.prologCam(real);
      if (pro.done) this.done = this.finish();
      return;
    }
    this.followCam(dt, false);
    this.minHull = Math.min(this.minHull, this.hull);
    setGoal(this.goals, 'tough', this.minHull >= 50 && this.outcome !== 'player');
    setGoal(this.goals, 'combo3', this.score.maxCombo >= 3);
    setGoal(this.goals, 'combo4', this.score.maxCombo >= 4);
    setGoal(this.goals, 'loot3', this.loot >= 3);
    setGoal(this.goals, 'boss2', this.bossKills >= 2);
    setGoal(this.goals, 'nomissile', this.missilesUsed === 0);
    setGoal(this.goals, 'kills40', this.kills >= 40);
    // alle Schutzziele verloren
    if (this.wards.length && !this.liveWards.length && !this.outcome) {
      this.outcome = 'freighter';
      this.endT = 0;
    }
    if (this.hull <= 0 && !this.outcome) {
      this.outcome = 'player';
      this.endT = 0;
      this.ownDeath();
    }
  }

  /**
   * Schutzziele: Frachter fliegen (Geleit, Konvoi) bis zum Ende des Abschnitts und warten dort; ihre Abwehrtürme zielen
   * frei – Raketen zuerst. Die Station hat sechs stärkere Türme mit eigener Hülle.
   */
  private updateWards(dt: number): void {
    const prev = this.fY;
    if (this.wave >= 0 && this.moving) this.fY = Math.max(this.fGoal, this.fY - F_SPEED * dt);
    this.fVy = (this.fY - prev) / Math.max(dt, 1e-6);
    for (const w of this.wards) {
      w.flash = Math.max(0, w.flash - dt);
      if (w.dead) continue;
      const st = w.kind === 'station';
      const range = (st ? 270 : 240) * RANGE_X, cd = st ? (this.prologOn ? this.prologCd : 0.8) : F_GAT.cd, dmg = st ? 3.2 : F_GAT.dmg, x0 = this.wx(w), y0 = this.wy(w);
      for (const t of w.tur) {
        if (t.hp <= 0) continue;
        t.cd -= dt;
        // Gatling: Magazin leer → nachladen, dann wieder voll
        if (!st && t.rl != null) { t.rl -= dt; if (t.rl > 0) continue; t.rl = undefined; t.mag = F_GAT.mag; }
        const tx0 = x0 + t.ox, ty0 = y0 + t.oy;
        let tgt: { x: number; y: number; vx: number; vy: number } | null = null, bd = range;
        for (const m of this.eMissiles) { const d = Math.hypot(m.x - tx0, m.y - ty0); if (d < bd) { bd = d; tgt = m; } }
        if (!tgt) {
          bd = range - 30;
          for (const e of this.enemies) {
            if (e.kind === 'boss' && e.shielded) continue;
            const d = Math.hypot(e.x - tx0, e.y - ty0);
            if (d < bd) { bd = d; tgt = e; }
          }
        }
        if (!tgt) continue;
        const lt = bd / 520;
        t.a = Math.atan2(tgt.y + tgt.vy * lt - ty0, tgt.x + tgt.vx * lt - tx0);
        if (t.cd <= 0) {
          t.cd = cd;
          // Gatling streut etwas
          const a = st ? t.a : t.a + (this.r() - 0.5) * 0.08;
          this.bullets.push({ x: tx0 + Math.cos(a) * 10, y: ty0 + Math.sin(a) * 10, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, dmg, from: 'p', src: 'ward', life: range / 520, color: st ? '#ffb070' : TURRETS.neutron.color, w: st ? 2 : 1.6, pierce: 0 });
          if (!st) { t.mag = (t.mag ?? F_GAT.mag) - 1; if (t.mag <= 0) t.rl = F_GAT.reload; }
        }
      }
    }
  }

  /** Treffer am Schutzziel; bei der Station trifft es zuerst einen Turm in der Nähe. Ohne Hülle: zerstört */
  private hitWard(w: Ward, dmg: number, x: number, y: number): void {
    if (w.dead) return;
    if (w.kind === 'station') {
      const x0 = this.wx(w), y0 = this.wy(w);
      const t = w.tur.find((q) => q.hp > 0 && Math.hypot(x0 + q.ox - x, y0 + q.oy - y) < 24);
      if (t) {
        t.hp = Math.max(0, t.hp - dmg);
        if (t.hp <= 0) { this.explode(x0 + t.ox, y0 + t.oy, '#ffb070', 1); this.floats.add(x0 + t.ox, y0 + t.oy - 20, 'Stationsturm zerstört', '#ff9aa4', 13); }
        dmg *= 0.3;
      }
    }
    // Schadensbremse: Vorrat füllt sich mit der Zeit; was darüber einschlägt, wirkt nur abgeschwächt
    w.budget = Math.min(w.max * WARD_CAP, (w.budget ?? w.max * WARD_CAP) + (this.time - (w.budgetT ?? this.time)) * w.max * WARD_RATE);
    w.budgetT = this.time;
    const full = Math.min(dmg, w.budget);
    w.budget -= full;
    // (die Karrak im spielbaren Anfang hat keinen solchen Schutz: ohne Geleit ist sie verloren)
    dmg = w.mortal ? dmg * KARRAK_DMG : full + (dmg - full) * WARD_OVER;
    const was = w.hull / w.max;
    w.hull = Math.max(this.prologOn && !w.mortal ? w.max * 0.3 : 0, w.hull - dmg);
    w.flash = 0.12;
    if (this.prologOn && w.hull <= 0) { w.dead = true; this.prolog?.onWardLost(w as PrologWard); return; }
    if (this.prologOn) { this.fx.burst(x, y, '#ffb070', 4, 120, 1.2, 'spark', 0.25); return; }
    // Meldung, wenn er unter die Hälfte bzw. ein Viertel fällt
    for (const q of [0.5, 0.25]) if (was > q && w.hull / w.max <= q && w.hull > 0) {
      this.floats.add(this.wx(w), this.wy(w) - 60, `${w.kind === 'station' ? 'Station' : `Frachter ${w.name}`}: Hülle ${q * 100} %`, '#ff9aa4', 14);
      sfx.warn();
    }
    this.fx.burst(x, y, '#ffb070', 4, 120, 1.2, 'spark', 0.25);
    if (w.hull <= 0) {
      w.dead = true;
      this.explode(this.wx(w), this.wy(w), '#5ff0d8', w.kind === 'station' ? 4 : 2.4);
      if (this.wards.length > 1) { this.floats.add(this.wx(w), this.wy(w) - 60, `Frachter ${w.name} verloren`, '#ff9aa4', 15); sfx.alarm(); }
    }
  }

  /** Welle besiegt? (Nest und Piratenfrachter zählen nicht mit – sie bleiben) */
  /** Großkampfschiffe, die zugleich im Feld sein dürfen */
  private get maxBigs(): number { return this.level >= 4 ? 2 : 1; }

  /** fliegende Gegner (ohne Türme, Nester, Plattformen) */
  private get liveFoes(): number { return this.enemies.filter((e) => !e.parent && !e.nest && !e.plat && !e.hive).length; }

  private get waveCleared(): boolean {
    // Träger der Hegemonie und seine Staffeln zählen nicht: er bleibt verborgen, die Welle endet auch ohne ihn
    return this.enemies.every((e) => e.nest || e.parent?.nest || e.kind === 'cargo' || e.plat || e.hive || e.carried || e.model === 'heg-c' || e.parent?.model === 'heg-c');
  }

  /** Runde gewonnen: Punkte und Abschluss je Einsatz */
  private winRound(): void {
    this.outcome = 'win';
    this.endT = 0;
    const live = this.liveWards;
    const f = (w?: Ward) => (w ? w.hull / w.max : 0);
    if (this.moving || this.mission === 'flucht') {
      // Sprungtor öffnet sich vor dem Frachter (Konvoi: vor der Mitte)
      this.gateT = 0;
      this.gateX = this.mission === 'konvoi' ? this.fX : this.fx1;
      this.gateY = this.fY - 330;
    }
    switch (this.mission) {
      case 'konvoi':
        for (const w of live) { this.score.add(1500, 'Frachter am Tor'); this.score.add(Math.round(f(w) * 1000), 'Frachter-Hülle'); }
        setGoal(this.goals, 'all3', live.length === 3);
        setGoal(this.goals, 'kv60', live.length > 0 && live.every((w) => f(w) > 0.6));
        break;
      case 'station': {
        const w = this.wards[0], intact = w.tur.filter((t) => t.hp > 0).length;
        this.score.add(1000, 'Alle Wellen abgewehrt');
        this.score.add(Math.round(f(w) * 2000), 'Stations-Hülle');
        this.score.add(300 * intact, 'Stationstürme');
        setGoal(this.goals, 'turrets', intact === 6);
        setGoal(this.goals, 'st80', f(w) > 0.8);
        break;
      }
      case 'flucht':
        this.score.add(1000, 'Gesprungen');
        this.score.add(Math.round(f(this.wards[0]) * 2000), 'Frachter-Hülle');
        setGoal(this.goals, 'fl50', f(this.wards[0]) > 0.5);
        break;
      case 'bergung':
        this.score.add(Math.round(f(this.wards[0]) * 1000), 'Bergungsschiff');
        setGoal(this.goals, 'crate8', this.crateDone === CRATES);
        setGoal(this.goals, 'nolost', this.crateLost === 0);
        break;
      case 'ueberfall':
        if (this.cargoKilled === CARGO_N) this.score.add(1000, 'Ganzer Konvoi');
        setGoal(this.goals, 'cargo3', this.cargoKilled === CARGO_N);
        break;
      case 'ueberleben':
        this.score.add(1000, 'Alle Wellen überstanden');
        this.score.add(Math.round((this.hull / 100) * 2000), 'Eigene Hülle');
        setGoal(this.goals, 'sv80', this.hull > 80);
        break;
      case 'hive':
        this.score.add(1500, 'Aus dem Hive entkommen');
        this.score.add(Math.round((this.hull / 100) * 2000), 'Eigene Hülle');
        setGoal(this.goals, 'quiet', this.unrestMax < UNREST_STIR);
        setGoal(this.goals, 'relics', this.relics.every((q) => q.got));
        setGoal(this.goals, 'sleepers', this.woken === 0);
        break;
      case 'nest':
        this.score.add(Math.max(0, Math.round(2000 - this.time * 6.67)), 'Tempo');
        setGoal(this.goals, 'nest150', this.time < 150);
        setGoal(this.goals, 'hives', !this.enemies.some((q) => q.hive));
        setGoal(this.goals, 'plats', !this.enemies.some((q) => q.plat));
        break;
      default:
        this.score.add(1000, 'Sprungtor erreicht');
        this.score.add(Math.round(f(this.wards[0]) * 2000), 'Frachter-Hülle');
        setGoal(this.goals, 'hull80', f(this.wards[0]) > 0.8);
    }
    sfx.success();
  }

  /** Ziele der Einsätze, die nicht an Wellen hängen: Sprungantrieb, Container, Piratenkonvoi */
  private updateMission(dt: number): void {
    // Überleben: Bezugspunkt (Anflug der Wellen, Kamera am Ende) ist der eigene Jäger
    if (this.mission === 'ueberleben') { this.fX = this.px; this.fY = this.py; }
    if (this.wave < 0) return;
    if (this.tube) { this.updateTube(dt); return; }
    if (this.mission === 'flucht') {
      this.charge = Math.min(1, this.charge + dt / this.fluchtT);
      // gegen Ende ein Großkampfschiff, das den Sprung verhindern soll
      if (this.charge >= 0.62 && !this.fluchtBoss) {
        this.fluchtBoss = true;
        // Xenon (bzw. Kha'ak gegen einen Jäger) auf Stufe 1: statt des Großkampfschiffs zwei Fregatten bzw. Korvetten
        if (this.side === 'heg') this.reinforce.push({ t: this.waveT, kinds: ['boss'], from: Math.floor(this.r() * 5), heg: this.finalBigs ? 'z' : 'f' });
        else if (!this.finalBigs) this.reinforce.push({ t: this.waveT, kinds: this.side === 'khaak' ? ['kk', 'kk', 'ka'] : ['p', 'p', 'm'], from: Math.floor(this.r() * 5) });
        else this.reinforce.push({ t: this.waveT, kinds: ['boss'], from: Math.floor(this.r() * 5) });
      }
      if (this.charge >= 1 && this.liveWards.length) { this.winRound(); return; }
    }
    if (this.mission === 'bergung') {
      this.updateCrates(dt);
      const open = this.crates.filter((c) => !c.done).length;
      if (!open || CRATES - this.crateLost < CRATES_MIN) {
        if (this.crateDone >= CRATES_MIN) this.winRound();
        else { this.outcome = 'fail'; this.endT = 0; }
        return;
      }
    }
    if (this.mission === 'ueberfall') {
      this.gateT += dt;
      // Konvoi-Mitte folgt den Frachtern (für Anflugrichtungen und Kamera am Ende)
      const cg = this.enemies.filter((e) => e.kind === 'cargo');
      if (cg.length) { this.fX = cg.reduce((a, e) => a + e.x, 0) / cg.length; this.fY = cg.reduce((a, e) => a + e.y, 0) / cg.length; }
      if (this.cargoKilled + this.cargoEscaped >= this.cargoTotal && this.cargoTotal) {
        if (this.cargoKilled > 0) this.winRound();
        else { this.outcome = 'fail'; this.endT = 0; }
      }
    }
  }

  /** Endlos-Modus: alles um dy nach unten verschieben, damit die Route nie zu Ende geht */
  private shiftWorld(dy: number): void {
    this.fY += dy; this.fGoal += dy; this.py += dy; this.camY += dy;
    for (const o of [...this.enemies, ...this.bullets, ...this.missiles, ...this.eMissiles, ...this.pickups, ...this.rocks, ...this.mines, ...this.clusters.values()]) o.y += dy;
  }

  private followCam(dt: number, toFreighter: boolean): void {
    // sanft zoomen, dabei die Bildmitte festhalten
    if (this.zoom !== this.zoomGoal) {
      const cx = this.camX + this.w / 2 / this.zoom, cy = this.camY + this.h / 2 / this.zoom;
      this.zoom += (this.zoomGoal - this.zoom) * Math.min(1, dt * 8);
      if (Math.abs(this.zoom - this.zoomGoal) < 0.002) this.zoom = this.zoomGoal;
      this.camX = cx - this.w / 2 / this.zoom;
      this.camY = cy - this.h / 2 / this.zoom;
    }
    // camX/camY: Weltpunkt in der linken oberen Bildschirmecke; Bildschirm = (Welt − cam) · Zoom
    const Z = this.zoom, vw = this.w / Z, vh = this.h / Z;
    if (!toFreighter && this.camMode !== 'schiff') {
      const f = this.camFollow;
      if (f && ('state' in f ? f.state === 'dead' || f.state === 'dock' : !this.enemies.includes(f))) this.camFollow = null;
      if (this.camFollow) {
        const k = Math.min(1, dt * 4);
        this.camFX += (this.camFollow.x - this.camFX) * k; this.camFY += (this.camFollow.y - this.camFY) * k;
      } else if (this.camMode === 'auto' && !this.camTouch.size) {
        if ((this.autoT -= dt) <= 0) { this.autoT = 1.5; [this.autoX, this.autoY] = this.hotspot(); }
        const k = Math.min(1, dt * 1.2);
        this.camFX += (this.autoX - this.camFX) * k; this.camFY += (this.autoY - this.camFY) * k;
      }
      this.camFX = clamp(this.camFX, 0, this.WW); this.camFY = clamp(this.camFY, 0, this.WH);
      this.camX = this.camFX - vw / 2;
      this.camY = this.camFY - (TOP + (this.h - TOP) * 0.5) / Z;
      return;
    }
    // Lenkrad „Kamera dreht mit“: die Blickrichtung folgt dem Schiff mit einstellbarem Nachlauf, die Welt dreht sich
    // darum (Ein- und Ausblenden weich); „Blick nach vorn“ rückt das Schiff im Bild nach hinten
    const cs = camSettings(), rot = !toFreighter && this.rotWant();
    // gedämpfte Feder (kritisch gedämpft): weicher Anlauf und Auslauf ohne Ruck, Drehgeschwindigkeit begrenzt
    const w0 = 1.2 + (1 - cs.lag) * 6, err = wrapA(this.aimA - this.camHead);
    this.camHeadV += (w0 * w0 * err - 2 * w0 * this.camHeadV) * Math.min(dt, 0.05);
    this.camHeadV = clamp(this.camHeadV, -2.6, 2.6);
    this.camHead = wrapA(this.camHead + this.camHeadV * dt);
    if (!rot) this.camHeadV *= 0.9;
    // Komfort: bei schneller Drehung den Rand abdunkeln (wie in VR-Spielen) – weniger Bewegung im Augenwinkel
    this.comfort(rot && cs.vignette ? Math.min(1, Math.abs(this.camHeadV) / 1.8) * this.rotMix : 0, dt);
    this.rotMix += ((rot ? 1 : 0) - this.rotMix) * Math.min(1, dt * 3);
    if (!rot && this.rotMix < 0.002) this.rotMix = 0;
    this.camRot = this.rotMix ? wrapA(-Math.PI / 2 - this.camHead) * this.rotMix : 0;
    const ahead = toFreighter ? 0 : (cs.ahead * this.rotMix + cs.aheadFixed * (1 - this.rotMix)) * ((this.h - TOP) / Z);
    // Träger: Kamera längs des Rumpfs verschoben (Schieber rechts) – so lässt sich das ganze Schiff aus der Nähe ansehen
    const pan = !toFreighter && this.ship.aspect ? -this.camPan * this.ship.size * 0.46 : 0;
    const tx = (toFreighter ? this.fx1 : this.px + Math.cos(this.aimA) * pan + Math.cos(this.camHead) * ahead) - vw / 2;
    const ty = (toFreighter ? this.fy1 : this.py + Math.sin(this.aimA) * pan + Math.sin(this.camHead) * ahead) - (TOP + (this.h - TOP) * 0.5) / Z;
    const k = Math.min(1, dt * 4);
    // lange Schiffe (Träger) ragen über den Kartenrand: die Kamera darf entsprechend weiter hinaus
    const mg = 40 + (this.ship.aspect ? this.ship.size / 2 : 0);
    this.camX += (clamp(tx, -mg, this.WW - vw + mg) - this.camX) * k;
    this.camY += (clamp(ty, -TOP / Z - mg, this.WH - vh + mg) - this.camY) * k;
  }

  /**
   * Triebwerksrauch: aus jeder Düse des eigenen Schiffs, je nach Schub, und hinter fliegenden Begleitern – wenige,
   * große, sehr durchsichtige Flocken, die nach hinten ausgestoßen werden und mit der Zeit zur Ruhe kommen
   */
  private emitSmoke(dt: number): void {
    this.smoke.update(dt);
    const p = this.thrust * (1 + this.cruise * 0.5);
    this.smokeAcc += dt * (4 + 30 * p);
    const back = this.aimA + Math.PI;
    while (this.smokeAcc >= 1) {
      this.smokeAcc -= 1;
      for (const j of this.jetPts) {
        const a = back + (Math.random() - 0.5) * 0.5, v = 50 + 90 * p;
        this.smoke.emit(j.x, j.y, Math.cos(a) * v + this.pvx * 0.4, Math.sin(a) * v + this.pvy * 0.4, j.w * (1.8 + Math.random()) + 4, j.col);
      }
    }
    for (const w of this.wings) {
      if (w.state !== 'fly' || Math.hypot(w.vx, w.vy) < 20 || Math.random() > dt * 9) continue;
      const S = w.def.size, bx = w.x - Math.cos(w.a) * S * 0.42, by = w.y - Math.sin(w.a) * S * 0.42;
      this.smoke.emit(bx, by, -Math.cos(w.a) * 60 + w.vx * 0.4, -Math.sin(w.a) * 60 + w.vy * 0.4, S / 14 + 3, '#ffb070');
    }
  }

  private updatePlayer(dt: number): void {
    this.stepDt = dt;
    if (!this.steered) this.steerGoal = null;
    this.steered = false;
    // Joystick: Richtung = Kurs (der Jäger dreht sich mit begrenzter Rate dorthin), Ausschlag = Schub nach vorn
    // Trägheit wie in der Schwerelosigkeit: Schub beschleunigt in Blickrichtung, ohne Schub driftet der Jäger weiter.
    // Leichter Ausschlag (innerer Ring) dreht nur – so kann man im Driften wenden und nach hinten schießen.
    const j = this.joy;
    const defl = j ? Math.min(1, Math.hypot(j.kx, j.ky)) : 0;
    let thr: number, thrA = this.aimA, eff = 1;
    if (this.pc && j?.id !== 99) {
      // PC: Schiff dreht sich (mit seiner Wendigkeit) zur Maus; W/A/S/D geben Schub aus Sicht des Schiffs
      this.pcT += dt;
      if (this.mouseX >= 0 && this.camMode === 'schiff' && !this.tac) {
        const [wx, wy] = this.sw(this.mouseX, this.mouseY);
        if (Math.hypot(wx - this.px, wy - this.py) > 8) this.steerTo(Math.atan2(wy - this.py, wx - this.px));
      }
      if (this.fireId !== 99) this.fireId = this.mouseFire ? MOUSE_ID : null;
      const k = this.keys;
      const fx = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
      const fy = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
      thr = fx || fy ? 1 : 0;
      if (thr) {
        // wie der linke Stick bei zwei Sticks: oben = geradeaus, zur Seite = seitwärts, unten = rückwärts
        const rel = Math.atan2(fy, fx) + Math.PI / 2;
        thrA = wrapA(this.aimA + rel);
        const c = Math.cos(rel);
        eff = this.thrustEff(c);
      }
    } else if (this.ctrl !== 'eins' && j?.id !== 99) {
      // zwei Sticks: rechts bestimmt die Blickrichtung (weit ausgelenkt: feuern), links der Schub in jede Richtung –
      // auch seitwärts und rückwärts, dort schwächer
      const a = this.aim, ad = a ? Math.min(1, Math.hypot(a.kx, a.ky)) : 0;
      if (this.ctrl === 'lenk') {
        // Lenkachse: entlang der Achse drehen (je weiter aus der Mitte, desto schneller; in der Ruhezone geradeaus)
        const { s } = this.lenkAxes(a);
        const { lenkDead: dz, lenkCurve: cv } = camSettings();
        if (Math.abs(s) > dz) this.yawWant = Math.sign(s) * ((Math.abs(s) - dz) / (1 - dz)) ** cv * this.turnRate;
      } else if (a && ad > AIM_DEAD) this.steerTo(Math.atan2(a.ky, a.kx), aimStrength(ad, this.stick.full));
      // Zielhaltung: Bug mit Vorhalt auf das gehaltene Ziel (volle Drehrate), Feuern über die Fadenkreuz-Taste
      if (this.hold) {
        const e = this.hold, sp = this.wpn.speed > 0 && this.wpn.speed < 1e5 ? this.wpn.speed : 0;
        const lt = sp ? interceptTime(e.x - this.px, e.y - this.py, e.vx - this.pvx * 0.3, e.vy - this.pvy * 0.3, sp) : 0;
        const tt = Number.isFinite(lt) && lt > 0 ? lt : 0;
        this.steerTo(Math.atan2(e.y + e.vy * tt - this.py, e.x + e.vx * tt - this.px), 1);
      }
      if (this.fireId !== 99 && !this.hold) {
        // Lenkachse: über die Feuerlinie quer zur Achse; zwei Sticks: über den Feuerring hinaus
        const fire = a && (this.ctrl === 'lenk' ? this.lenkAxes(a).f > LENK_FIRE : ad > this.stick.fire) ? a.id : null;
        // Rückmeldung: Vibrieren, sobald die volle Drehrate erreicht ist (mittlerer Ring) – darüber hinaus feuert man; beim
        // Auslösen der Waffen ein leiser Klick und ein Aufleuchten des Rings
        const full = !!a && this.ctrl !== 'lenk' && ad >= this.stick.full;
        if (full && !this.aimFull) vibrate(20);
        this.aimFull = full;
        if (fire !== null && this.fireId === null) { sfx.tick(); this.ringFlash = 0.25; }
        this.fireId = fire;
      }
      thr = clamp((defl - 0.12) / 0.88, 0, 1);
      if (j && thr > 0) {
        // Stick aus Sicht des Jägers: nach oben = geradeaus Schub, zur Seite = seitwärts, nach unten = rückwärts
        const rel = Math.atan2(j.ky, j.kx) + Math.PI / 2;
        thrA = wrapA(this.aimA + rel);
        // Steuerdüsen: seitwärts ein Viertel, rückwärts ein Drittel von Schub und Tempo nach vorn
        const c = Math.cos(rel);
        eff = this.thrustEff(c);
      }
    } else {
      if (j && defl > 0.12) this.steerTo(Math.atan2(j.ky, j.kx));
      thr = clamp((defl - TURN_ONLY) / (1 - TURN_ONLY), 0, 1);
      thrA = this.aimA;
    }
    // Drehen mit Trägheit: die Drehgeschwindigkeit folgt dem Wunsch höchstens mit der Drehbeschleunigung des Schiffs
    // (Anlaufen, Abbremsen und Richtungswechsel brauchen Zeit – große Schiffe deutlich mehr)
    const lim = this.yawAcc * dt;
    this.yawV += clamp(this.yawWant - this.yawV, -lim, lim);
    this.aimA = wrapA(this.aimA + this.yawV * dt);
    this.yawWant = 0;
    // Schub mit Trägheit: Triebwerke und Steuerdüsen fahren in agility.spool Sekunden hoch bzw. schwenken um
    const want = thr * eff, sk = 1 - Math.exp((-dt * 3) / (this.ship.agility?.spool ?? 0.12));
    this.thrX += (Math.cos(thrA) * want - this.thrX) * sk;
    this.thrY += (Math.sin(thrA) * want - this.thrY) * sk;
    const tMag = Math.hypot(this.thrX, this.thrY);
    if (tMag > 1e-3) {
      thrA = Math.atan2(this.thrY, this.thrX);
      const c = Math.cos(wrapA(thrA - this.aimA));
      eff = this.thrustEff(c);
    }
    const thrNow = tMag > 1e-3 ? clamp(tMag / eff, 0, 1) : 0;
    this.thrust = thrNow;
    // Reiseantrieb: ohne Gegner in der Nähe und bei vollem Schub deutlich schneller
    const calm = this.fireId === null && !this.enemies.some((e) => Math.hypot(e.x - this.px, e.y - this.py) < 560) && !this.eMissiles.some((m) => Math.hypot(m.x - this.px, m.y - this.py) < 400);
    this.cruise = clamp(this.cruise + (calm && thr > 0.85 ? dt * 0.7 : -dt * 3), 0, 1);
    const vmax = this.speed * (1 + 1.5 * this.cruise);
    // Schub in Blickrichtung; etwas Flugassistent bremst die Drift langsam ab
    // in Schubrichtung höchstens so schnell, wie die Düsen dorthin schaffen (seitlich und rückwärts weniger)
    const along = this.pvx * Math.cos(thrA) + this.pvy * Math.sin(thrA);
    const acc = along < vmax * eff ? this.speed * ACCEL * (this.ship.handling?.accel ?? 1) * thrNow * eff * (1 + this.cruise) : 0;
    this.pvx += Math.cos(thrA) * acc * dt;
    this.pvy += Math.sin(thrA) * acc * dt;
    const damp = Math.exp(-DRIFT_DAMP * dt);
    this.pvx *= damp;
    this.pvy *= damp;
    const v = Math.hypot(this.pvx, this.pvy);
    // über dem Höchsttempo (z. B. nach dem Reiseantrieb) zügig zurück
    if (v > vmax) { const f = Math.max(vmax / v, Math.exp(-2.5 * dt)); this.pvx *= f; this.pvy *= f; }
    let vx = this.pvx, vy = this.pvy;
    if (this.dashT > 0) { this.dashT -= dt; vx = this.dashVx; vy = this.dashVy; if (Math.random() < 0.7) this.fx.add({ x: this.px, y: this.py, color: '#9ffff0', size: 2, max: 0.25 }); }
    if (this.cruise > 0.4 && Math.random() < this.cruise) this.fx.add({ x: this.px - Math.cos(this.aimA) * 14, y: this.py - Math.sin(this.aimA) * 14, color: '#9ffff0', size: 1.4, max: 0.35 });
    this.px = clamp(this.px + vx * dt, 14, this.WW - 14);
    this.py = clamp(this.py + vy * dt, 14, this.WH - 14);
    this.missileCd = Math.max(0, this.missileCd - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.shieldWait = Math.max(0, this.shieldWait - dt);
    if (!this.shieldWait && this.mutator?.id !== 'ion') this.shield = Math.min(this.shieldMax, this.shield + 12 * this.ship.regen * this.sh.regen * (1 + 0.5 * this.c('regen')) * (1 + this.m('regen')) * (this.place?.shieldRegen ?? 1) * dt);
    this.odT = Math.max(0, this.odT - dt);
    this.speerT = Math.max(0, this.speerT - dt);
    this.updateFireControl(dt);
    if (this.hold && !this.enemies.includes(this.hold)) { this.hold = null; if (this.holdPad?.id != null && this.fireId === this.holdPad.id) this.fireId = null; this.holdPad = null; }
    if (this.specials !== this.specSeen) { this.specSeen = this.specials; this.specFlash = 0.5; }
    this.specFlash = Math.max(0, this.specFlash - dt);
    this.sprintT = Math.max(0, this.sprintT - dt);
    if (this.sprintT > 0 && Math.random() < 0.8) this.fx.add({ x: this.px - Math.cos(this.aimA) * this.ship.size * 0.4, y: this.py - Math.sin(this.aimA) * this.ship.size * 0.4, color: '#ffb070', size: 1.8, max: 0.3 });
    // Vorhaltepunkte: für jeden Gegner in Feuerreichweite (nach vorn und zur Seite); Hauptziel ist der, dessen
    // Vorhaltepunkt der Mittelachse am nächsten liegt – auf ihn schwenken die Bordkanonen
    // im Nebel reicht die Zielerfassung nur so weit, wie man sieht
    const lockR = Math.min(Math.max(520, this.reach) * (1 + this.m('lock')), this.fogSee + this.hullReach);
    const leads: { e: Enemy; x: number; y: number; off: number; d: number }[] = [];
    for (const e of this.enemies) {
      if (e.kind === 'boss' && e.shielded) continue;
      const d = Math.hypot(e.x - this.px, e.y - this.py);
      if (d > lockR) continue;
      const t = leadTime(this.wpn, d);
      const lx = e.x + (e.vx - this.pvx * 0.3) * t, ly = e.y + (e.vy - this.pvy * 0.3) * t;
      const off = Math.abs(wrapA(Math.atan2(ly - this.py, lx - this.px) - this.aimA));
      if (off <= LEAD_CONE) leads.push({ e, x: lx, y: ly, off, d });
    }
    // gleich weit seitlich: der nähere zuerst
    leads.sort((p, q) => p.off - q.off || p.d - q.d);
    const best = leads[0];
    this.lock = best ? { e: best.e, x: best.x, y: best.y, off: best.off, ok: best.off < this.aimAssist } : null;
    this.leads = leads.sort((p, q) => p.d - q.d).slice(0, LEAD_MAX).filter((l) => l.e !== best?.e);
    // Bordkanonen: grob geradeaus; liegt der Vorhaltepunkt fast genau vorn, hilft eine kleine Zielhilfe (wie in X4),
    // und die Kanonen schwenken auf einen gemeinsamen Punkt (siehe gunAngle)
    this.fireCd -= dt;
    this.ringFlash = Math.max(0, this.ringFlash - dt);
    this.markT = Math.max(0, this.markT - dt);
    if (this.reloading) { this.reloadLeft = Math.max(0, this.fireCd); if (this.fireCd <= 0) this.reloading = false; }
    this.beams = [];
    for (const r of this.rails) r.t -= dt;
    this.rails = this.rails.filter((r) => r.t > 0);
    for (const z of this.zaps) z.t -= dt;
    this.zaps = this.zaps.filter((z) => z.t > 0);
    this.updateIons(dt);
    const w = this.wpn;
    // Magazin bzw. Salve: nach einer Pause ohne Feuern ist es wieder voll (wie in X4)
    if (this.fireId === null) {
      this.idle += dt;
      if (w.mag && this.idle >= w.reload * this.tempo) this.mag = w.mag;
    } else this.idle = 0;
    if (w.beam) {
      if (this.fireId !== null) { this.fireBeams(dt); sustain('beam', 'beam', 0.8); }
    } else if (this.fireId !== null && this.fireCd <= 0) {
      this.fired++;
      sfx.shot(this.wpnId, this.panAt(this.px));
      // versetzt: je Takt nur ein Rohr, der Reihe nach (erst nach allen Rohren zählt der Schuss fürs Magazin)
      const nG = this.guns.length, stag = this.staggerOn, first = !stag || this.gunIdx % nG === 0;
      // Zielhilfe: gebündelt aufs erfasste Ziel. Versetzt hält sie das Ziel der ersten Kugel für die ganze Runde – wie
      // bei der Salve gehen alle Rohre einer Runde auf dasselbe Ziel; ist es zerstört, fliegen die übrigen dorthin, wo
      // es war (der Überschaden schwerer Waffen gegen kleine Ziele bleibt). Ein neues Ziel erst zur nächsten Runde.
      let a0 = this.aimA, tx: number | null = null, ty = 0;
      if (first) {
        this.roundE = this.lock?.e ?? null;
        if (this.lock) { tx = this.lock.x; ty = this.lock.y; }
      } else if (this.roundE && this.enemies.includes(this.roundE)) {
        const e = this.roundE, t = w.speed > 0 && w.speed < 1e5 ? interceptTime(e.x - this.px, e.y - this.py, e.vx, e.vy, w.speed) : 0;
        const tt = Number.isFinite(t) && t > 0 ? t : 0;
        tx = e.x + e.vx * tt; ty = e.y + e.vy * tt;
      } else if (this.roundE) { tx = this.roundX; ty = this.roundY; }
      if (tx != null) {
        this.roundX = tx; this.roundY = ty;
        const la = Math.atan2(ty - this.py, tx - this.px);
        if (Math.abs(wrapA(la - this.aimA)) < this.aimAssist * w.gimbal) a0 = la;
      }
      const spread = this.c('spread');
      const guns = stag ? [this.guns[this.gunIdx % nG]] : this.guns;
      // Überladung (Lanze): jeder dritte Salvenschuss, mit zwei Karten jeder zweite
      if (!stag || this.gunIdx % nG === 0) this.railN++;
      const over = !!w.rail && this.c('overload') > 0 && this.railN % (this.c('overload') >= 2 ? 2 : 3) === 0;
      const c = Math.cos(this.aimA), sn = Math.sin(this.aimA);
      const conv = this.convergeDist(w.range);
      // Kettenblitz: eine Entladung aus dem Bug statt Geschossen aus jeder Kanone
      if (this.chainGun) {
        const fwd = this.ship.size * (this.ship.gunFwd ?? 0.3);
        this.fireChain(this.px + c * fwd, this.py + sn * fwd, a0);
      } else for (const gx of guns) {
        // alle Bordkanonen feuern (versetzt: nur das nächste Rohr); Lage quer zur Flugrichtung, jede auf den gemeinsamen Punkt geschwenkt
        const fwd = this.ship.size * (this.ship.gunFwd ?? 0.3);
        const ox = this.px - sn * gx + c * fwd, oy = this.py + c * gx + sn * fwd;
        const ag = this.gunAngle(ox, oy, a0, conv);
        const pellets = w.pellets + (w.pellets > 1 ? 2 * this.c('pellets') : 0), cone = 1 + 0.4 * this.c('cone');
        for (let s2 = -spread; s2 <= spread; s2++) for (let p = 0; p < pellets; p++) {
          const a = ag + s2 * 0.16 + (this.r() - 0.5) * 2 * w.jitter * cone;
          // Lanze: Durchschlag wie bei Geschossen; Überladung: jeder dritte (zweite) Schuss trifft doppelt
          this.logSrc = 'gun'; this.logShot();
          if (w.rail) { this.fireRail(ox, oy, a, this.damage * (s2 === 0 ? 1 : 0.7) * (over ? 2 : 1), w.range, over ? '#ffd27a' : w.color, this.ship.gunSize === 'l' || over, this.c('pierce')); continue; }
          const slug = !!WEAPONS[this.wpnId as WeaponId]?.slug;
          this.bullets.push({ x: ox, y: oy, vx: Math.cos(a) * w.speed + this.pvx * 0.3, vy: Math.sin(a) * w.speed + this.pvy * 0.3, dmg: this.damage * (s2 === 0 ? 1 : 0.7), from: 'p', src: 'gun', life: w.life, color: w.color, w: w.w, pierce: this.c('pierce') + (slug ? 1 : 0), hullPierce: w.hullPierce || undefined, splash: Math.max(w.splash ?? 0, this.c('splash') ? 30 + 25 * this.c('splash') : 0) || undefined, slug: slug || undefined, burn: this.pairGun || undefined, pierceS: this.speerT > 0 || undefined, kS: w.shieldK, kH: w.hullK, ...(w.falloff ? { x0: ox, y0: oy, reach: w.range } : {}), knock: w.knock });
          // Mass Driver: Mündungsblitz und kleine Druckwelle an der Mündung
          // Reißzahn: greller Abschuss und kurzer Feuerstoß aus der Mündung
          if (this.pairGun) { this.fx.add({ x: ox, y: oy, color: '#fff2d0', size: 9, max: 0.08 }); this.fx.add({ x: ox + Math.cos(a) * 7, y: oy + Math.sin(a) * 7, vx: Math.cos(a) * 40 + this.pvx * 0.5, vy: Math.sin(a) * 40 + this.pvy * 0.5, color: w.color, size: 6, kind: 'fire', max: 0.2, drag: 5 }); }
          if (slug) muzzleFx(this.fx, 'massdriver', w.color, ox, oy, a);
        }
      }
      // nächster Schuss; ist das Magazin leer, erst nachladen. Versetzt: die Rohre teilen sich die Schusspause – und der
      // gemeinsame Energiespeicher lädt für jeden Einzelschuss neu, das kostet Zeit (STAGGER_RATE der Feuerrate)
      this.fireCd = (w.interval * this.tempo) / (stag ? nG * STAGGER_RATE : 1);
      const round = !stag || ++this.gunIdx % nG === 0;
      if (round && w.mag && --this.mag <= 0) { this.mag = w.mag; this.fireCd = w.reload * this.tempo; this.reloadLeft = this.reloadMax = this.fireCd; this.reloading = true; this.gunIdx = 0; }
    }
    this.updateTurrets(dt);
    this.updateTorpAim(dt);
    if (this.tBeams.length) sustain('turretBeam', 'beam', 0.45);
    this.updateLTurrets(dt);
    this.updateWings(dt);
    // Drohnen kreisen und feuern selbst
    const drones = this.droneN;
    if (drones) {
      this.droneA += dt * 2.4;
      this.droneCd -= dt;
      for (let k = 0; k < drones; k++) this.droneAim[k] = wrapA(turnTo(this.droneAim[k] ?? this.aimA, this.aimA, dt * 1.5));
      if (this.droneCd <= 0) {
        this.droneCd = 0.6 / drones;
        const k2 = Math.floor(this.time * 10) % drones;
        const [dx, dy] = this.dronePos(k2);
        let tgt: Enemy | null = null, td = 230;
        for (const e of this.enemies) { const d = Math.hypot(e.x - dx, e.y - dy); if (d < td && !(e.kind === 'boss' && this.enemies.some((q) => q.parent === e))) { td = d; tgt = e; } }
        if (tgt) {
          const a = Math.atan2(tgt.y - dy, tgt.x - dx);
          this.droneAim[k2] = a;
          this.bullets.push({ x: dx + Math.cos(a) * 10, y: dy + Math.sin(a) * 10, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, dmg: 5, from: 'p', src: 'drone', life: 0.5, color: '#ffb547', w: 1.6, pierce: 0 });
        }
      }
    }
  }

  /** Bosonenlanze: blitzschneller Strahl, trifft sofort das erste Ziel auf der Linie */
  /**
   * Lanzenschuss: trifft sofort das erste Ziel auf der Linie; pierce = so viele weitere Gegner dahinter (Karte
   * „Durchschlag“, je 70 % Schaden)
   */
  private fireRail(ox: number, oy: number, a: number, dmg: number, range: number, color: string, heavy = false, pierce = 0): void {
    const c = Math.cos(a), sn = Math.sin(a);
    // Wrack im Weg: die Lanze endet dort
    const cs = this.coverStop(ox, oy, a, range);
    let hitT = cs ?? range, hitM: EMissile | null = null, hitMine: (typeof this.mines)[number] | null = null;
    const along = (x: number, y: number, r: number): number | null => {
      const t = (x - ox) * c + (y - oy) * sn;
      if (t < 0 || t > hitT) return null;
      return Math.abs(-(x - ox) * sn + (y - oy) * c) < r ? t : null;
    };
    // Hindernisse (Rakete, Mine, Fels) halten die Lanze auf
    for (const m of this.eMissiles) { const t = along(m.x, m.y, 8); if (t != null) { hitT = t; hitM = m; hitMine = null; } }
    for (const m of this.mines) { const t = along(m.x, m.y, 10); if (t != null) { hitT = t; hitMine = m; hitM = null; } }
    let hitRock: Rock | null = null;
    for (const k of this.rocks) { const t = along(k.x, k.y, k.r * 0.8); if (t != null) { hitT = t; hitM = null; hitMine = null; hitRock = k; } }
    // Gegner davor, von vorn nach hinten: das erste und pierce weitere
    const hits: [number, Enemy][] = [];
    for (const e of this.enemies) {
      if (e.kind === 'boss' && e.shielded) continue;
      const t = e.cap ? this.spineAlong(e, ox, oy, c, sn, hitT) : along(e.x, e.y, e.r + 3);
      if (t != null) hits.push([t, e]);
    }
    hits.sort((p, q) => p[0] - q[0]);
    const hitList = hits.slice(0, 1 + pierce);
    const hitE = hitList[0]?.[1] ?? null;
    if (hitList.length) {
      if (hitList.length === 1 + pierce) { hitT = hitList[hitList.length - 1][0]; hitM = null; hitMine = null; hitRock = null; }
      else if (hitList.length) { /* Lanze geht durch alle hindurch bis zum Hindernis bzw. ans Ende */ }
    }
    const x2 = ox + c * hitT, y2 = oy + sn * hitT;
    for (const [k, [t, e]] of hitList.entries()) {
      this.logHit();
      this.damageEnemy(e, dmg * (k ? 0.7 : 1));
      if (k) this.fx.burst(ox + c * t, oy + sn * t, '#f2e6ff', 4, 140, 1.4, 'spark', 0.2);
    }
    if (hitM) { hitM.hp -= dmg; if (hitM.hp <= 0) { this.explode(hitM.x, hitM.y, '#ff8a5c', 0.5, false); this.gain(30, hitM.x, hitM.y, 'Raketen abgeschossen'); } }
    if (hitMine) { hitMine.hp -= dmg; if (hitMine.hp <= 0) this.detonate(hitMine); }
    // Fels im Weg: die Lanze trägt ihn ab
    if (hitRock) this.damageRock(hitRock, dmg);
    if (hitE || hitM || hitMine || hitRock || (cs != null && hitT === cs)) hitFx(this.fx, 'boson', color, x2, y2);
    if (cs != null && hitT === cs) { const w = wreckAt(this.cover, x2, y2, 4); if (w) markHit(w, x2, y2); }
    // schwere L-Lanze glüht lange nach, M-Lanze blitzt nur kurz auf
    this.rails.push({ x1: ox, y1: oy, x2, y2, t: heavy ? 1.8 : 0.16, max: heavy ? 1.8 : 0.16, heavy, seed: Math.random() * 100, color });
  }

  /** Strahler: je feuernde Bordkanone ein Strahl geradeaus; trifft das erste Ziel im Strahl (Schaden pro Sekunde) */
  private fireBeams(dt: number): void {
    const c0 = Math.cos(this.aimA), s0 = Math.sin(this.aimA);
    // Zielhilfe wie bei den Geschossen: liegt der Gegner fast genau vorn, schwenkt der Strahl auf ihn
    let ba = this.aimA;
    if (this.lock) {
      const la = Math.atan2(this.lock.y - this.py, this.lock.x - this.px);
      if (Math.abs(wrapA(la - this.aimA)) < this.aimAssist * this.wpn.gimbal) ba = la;
    }
    const conv = this.convergeDist(this.wpn.range);
    // Schaden pro Sekunde aus den Daten; Mk-Stufe und Verbesserungen wirken wie auf den Takt; Fokus-Karte: +20 % je Stufe
    const dps = (this.damage / TIME / this.tempo) * (1 + 0.2 * this.c('focus'));
    const range = this.wpn.range * (1 + 0.2 * this.c('focus')), pierce = this.c('pierce');
    this.logSrc = 'gun';
    for (const gx of this.guns) {
      const fwd = this.ship.size * (this.ship.gunFwd ?? 0.3);
      const ox = this.px - s0 * gx + c0 * fwd, oy = this.py + c0 * gx + s0 * fwd;
      // jeder Strahl auf den gemeinsamen Punkt geschwenkt
      const ag = this.gunAngle(ox, oy, ba, conv), c = Math.cos(ag), sn = Math.sin(ag);
      // Hindernisse (Rakete, Fels) und Gegner entlang des Strahls; Durchschlag: der Strahl geht durch weitere Gegner
      let hitT = this.coverStop(ox, oy, ag, range) ?? range, hitM: EMissile | null = null;
      const along = (x: number, y: number, r: number): number | null => {
        const t = (x - ox) * c + (y - oy) * sn;
        if (t < 0 || t > hitT) return null;
        return Math.abs(-(x - ox) * sn + (y - oy) * c) < r ? t : null;
      };
      for (const m of this.eMissiles) { const t = along(m.x, m.y, 8); if (t != null) { hitT = t; hitM = m; } }
      let hitRock: Rock | null = null;
      for (const k of this.rocks) { const t = along(k.x, k.y, k.r * 0.8); if (t != null) { hitT = t; hitM = null; hitRock = k; } }
      const hits: [number, Enemy][] = [];
      for (const e of this.enemies) {
        if (e.kind === 'boss' && e.shielded) continue;
        const t = e.cap ? this.spineAlong(e, ox, oy, c, sn, hitT) : along(e.x, e.y, e.r + 3);
        if (t != null) hits.push([t, e]);
      }
      hits.sort((p, q) => p[0] - q[0]);
      const hitList = hits.slice(0, 1 + pierce), hitE = hitList[0]?.[1] ?? null;
      if (hitList.length === 1 + pierce) { hitT = hitList[hitList.length - 1][0]; hitM = null; hitRock = null; }
      // Fels im Strahl: wird abgetragen
      if (hitRock) this.damageRock(hitRock, dps * dt);
      // auf Schilde ausgelegt: fremde Schutzschilde halten den Strahl nicht ab; durchschlagene Gegner bekommen 60 %
      for (const [k, [t, e]] of hitList.entries()) {
        this.damageEnemy(e, dps * dt * (k ? 0.6 : 1), 1);
        if (Math.random() < 0.5) this.fx.add({ x: ox + c * t, y: oy + sn * t, color: '#bffff6', size: 1.6, max: 0.15 });
      }
      // Kettenstrahl: vom ersten Ziel springt der Strahl auf den nächsten Gegner in der Nähe (je Karte einer mehr)
      if (hitE && this.c('chain')) {
        let from = hitE;
        const done = new Set<Enemy>(hitList.map(([, e]) => e));
        for (let j = 0; j < this.c('chain'); j++) {
          let next: Enemy | null = null, nd = 240;
          for (const e of this.enemies) { if (done.has(e) || (e.kind === 'boss' && e.shielded)) continue; const d = Math.hypot(e.x - from.x, e.y - from.y); if (d < nd) { nd = d; next = e; } }
          if (!next) break;
          this.damageEnemy(next, dps * dt * 0.5, 1);
          this.beams.push([from.x, from.y, next.x, next.y]);
          done.add(next);
          from = next;
        }
      }
      if (hitM) { hitM.hp -= dps * dt; if (hitM.hp <= 0) { this.explode(hitM.x, hitM.y, '#ff8a5c', 0.5, false); this.gain(30, hitM.x, hitM.y, 'Raketen abgeschossen'); } }
      this.beams.push([ox, oy, ox + c * hitT, oy + sn * hitT]);
    }
  }

  /** Eigene Türme (Korvette): zielen frei mit Vorhalt – Raketen zuerst, sonst der nächste Gegner */
  private updateTurrets(dt: number): void {
    this.tBeams = [];
    if (!this.pTur.length) return;
    // Feuer bündeln gegen L-Schiffe und Strukturen: unter den großen Zielen, die gerade beschossen werden, das am
    // stärksten angeschlagene – dorthin wechseln die anderen Türme, die ein großes Ziel bekämpfen (gegen S und M bleibt
    // die Abwehr verteilt)
    this.focusL = null;
    let fk = Infinity;
    for (const t of this.pTur) {
      const e = t.tgt as Enemy | null | undefined;
      if (!e || !this.enemies.includes(e) || !this.isBig(e)) continue;
      const k = (e.hp + e.sh) / Math.max(1, e.max + e.shMax);
      if (k < fk) { fk = k; this.focusL = e; }
    }
    const c = Math.cos(this.aimA + Math.PI / 2), sn = Math.sin(this.aimA + Math.PI / 2);
    for (const [i, t] of this.pTur.entries()) {
      const [tx0, ty0] = this.ship.turrets[i];
      const x = this.px + tx0 * c - ty0 * sn, y = this.py + tx0 * sn + ty0 * c;
      t.cd -= dt;
      // Träger: jeder Turm mit eigener Waffe und eigenem Drehtempo
      const w = t.w ?? this.tw, range = w.range * this.tRangeMul, turn = (t.turn ?? this.turTurn) * this.tTurnMul;
      // Raketenabwehr nur bei „alle“ und „S“; wer die Türme auf M- oder L-Schiffe ansetzt, gibt sie auf.
      // Zielbindung: der Turm bleibt bei seinem Ziel (siehe turretAim)
      const order = t.g != null ? this.orderOf(`g${t.g}`) : t.L ? this.orders.l : this.orders.m;
      // Kampfprotokoll: je Turmgruppe (Träger) bzw. alle M-Türme zusammen
      const key = t.g != null ? `g${t.g}` : 'tm';
      if (w.missile) { this.missileTurret(t, x, y, w, range, order, dt, key); continue; }
      // in Ruhe nachladen wie die Bordwaffen: nach einer Feuerpause von der Länge der Nachladezeit ist das Magazin voll
      t.idle = (t.idle ?? 0) + dt;
      if (w.mag && t.mag < w.mag && t.cd <= 0 && t.idle >= w.reload * this.tempo) t.mag = w.mag;
      if (w.cutter) { this.cutterTurret(t, x, y, w, range, turn, order, dt, key); continue; }
      // Feuerleitung: alle Türme auf das markierte Ziel, weiter und schneller schwenkend, ohne Streuung (keine Raketenabwehr)
      const fl = this.flT > 0 && this.flE && Math.hypot(this.flE.x - x, this.flE.y - y) < range * FL_RANGE ? this.flE : null;
      if (fl) { this.fireControlTurret(t, x, y, w, range * FL_RANGE, turn * FL_TURN, fl, dt, key); continue; }
      const gunAim: TurretGun = { a: t.a, turn, speed: w.beam || w.rail ? 0 : w.speed, tol: w.beam ? 0.08 : w.interval < 0.2 ? 0.035 : 0.15 };
      const aim = this.turretAim(t, x, y, range, order, order === 'alle' || order === 'S', dt, undefined, gunAim);
      if (!aim) { t.a = wrapA(turnTo(t.a, this.aimA, dt * 3)); continue; }
      const tgt = aim.tgt;
      // Vorhalt: exakter Abfangpunkt (Strahlen und Lanzen treffen sofort)
      const lt = w.beam || w.rail ? 0 : interceptTime(tgt.x - x, tgt.y - y, aim.vx, aim.vy, w.speed);
      const want = Math.atan2(tgt.y + aim.vy * lt - y, tgt.x + aim.vx * lt - x);
      t.a = wrapA(turnTo(t.a, want, dt * turn));
      if (w.beam) {
        // Dauerstrahl: trifft sofort, solange der Turm auf dem Ziel liegt (Schaden pro Sekunde wie die Bordstrahler)
        if (Math.abs(wrapA(want - t.a)) > 0.08) continue;
        const dps = (this.tDmg * w.dmg) / TIME / this.tempo;
        const [bx, by] = t.b ? this.bellyExit(t, i, x, y, t.a, w.color, 0.6) : [x + Math.cos(t.a) * 6, y + Math.sin(t.a) * 6];
        this.tBeams.push([bx, by, tgt.x, tgt.y]);
        if (this.eMissiles.includes(tgt as EMissile)) {
          const m = tgt as EMissile;
          m.hp -= dps * dt;
          if (m.hp <= 0) { this.explode(m.x, m.y, '#ff8a5c', 0.5, false); this.gain(30, m.x, m.y, 'Raketen abgeschossen'); }
        } else { this.logSrc = key; this.damageEnemy(tgt as Enemy, dps * dt, 0.3); }
        if (Math.random() < 0.3) this.fx.add({ x: tgt.x, y: tgt.y, color: '#bffff6', size: 1.4, max: 0.15 });
        continue;
      }
      // Dauerfeuer (Gatling) erst, wenn der Turm fast genau auf dem Ziel liegt – sonst geht beim Schwenken die halbe
      // Garbe ins Leere; Einzelschüsse dürfen schon im Nachführen fallen
      // Sperrfeuer: Dauerfeuer auch, wenn gerade ein anderer Gegner vor den Rohren vorbeizieht (gegen einen Schwarm, der
      // zu dicht und zu schnell um das Schiff kreist, um ihn nachzuführen)
      const stream = w.interval < 0.2;
      if (t.cd <= 0 && (Math.abs(wrapA(want - t.a)) < (stream ? this.streamTol(x, y, tgt) : 0.15) || (stream && this.enemyAlong(x, y, t.a, range)))) {
        // Jagdrepeater: nach einer kurzen Pause beginnt die Kette wieder eng, sonst wächst die Streuung je Schuss
        let jit = w.jitter;
        if (w.spreadUp) {
          if ((t.idle ?? 0) >= w.spreadUp.rest * this.tempo) t.seq = 0;
          jit += Math.min(w.spreadUp.max, w.spreadUp.grow * (t.seq ?? 0)) * JITTER;
          t.seq = (t.seq ?? 0) + 1;
        }
        t.idle = 0;
        // Mehrlingsturm: jeder Schuss kommt aus dem nächsten Rohr (Mündung laut Turmbild), mit Mündungsfeuer
        let mx = x, my = y, fwd = 8;
        const mz = t.b ? null : turretMuzzles(t.type ?? this.turType, this.ship.sprite);
        if (t.b) { [mx, my] = this.bellyExit(t, i, x, y, t.a, w.color, t.L ? 1.8 : 1); fwd = 2; }
        if (mz) {
          const Wt = (this.ship.size * ((t.L ? this.ship.turretDL : undefined) ?? this.ship.turretD ?? 0.1)) / mz.d;
          const [side, ahead] = mz.pts[(t.barrel = ((t.barrel ?? -1) + 1) % mz.pts.length)];
          const ca = Math.cos(t.a), sa = Math.sin(t.a);
          mx = x + ca * ahead * Wt - sa * side * Wt; my = y + sa * ahead * Wt + ca * side * Wt; fwd = 0;
          this.fx.add({ x: mx, y: my, vx: ca * 30, vy: sa * 30, color: '#ffe0a0', size: w.spreadUp ? 4.5 : 3.2, max: w.spreadUp ? 0.09 : 0.07 });
          if (w.spreadUp) this.fx.add({ x: mx + ca * 4, y: my + sa * 4, vx: ca * 60, vy: sa * 60, color: w.color, size: 3, kind: 'fire', max: 0.1, drag: 6 });
          this.fx.add({ x: mx + ca * 3, y: my + sa * 3, vx: ca * 25, vy: sa * 25, color: '#ff9a4a', size: 2.4, kind: 'fire', max: 0.12, drag: 4 });
          // Energiegeschosse (Hetzer): kein Rauch
          if (!w.spreadUp) this.fx.add({ x: mx, y: my, vx: ca * 18 + this.pvx * 0.5, vy: sa * 18 + this.pvy * 0.5, color: '#4a4440', size: 3.5, kind: 'smoke', max: 0.5, drag: 2 });
        }
        for (let p = 0; p < w.pellets; p++) {
          const a = t.a + (this.r() - 0.5) * 2 * jit;
          // L-Türme des Trägers: schwere Lanze (orange, dick, langes Nachglühen)
          this.logSrc = key; this.logShot();
          if (w.rail) { this.fireRail((t.b ? mx : x) + Math.cos(a) * 8, (t.b ? my : y) + Math.sin(a) * 8, a, this.tDmg * w.dmg, range, w.color, !!t.L); continue; }
          // Flak: Zeitzünder knapp hinter dem Ziel, dazu der Annäherungszünder (siehe updateShots)
          // Flak: Zeitzünder knapp hinter dem Abfangpunkt; vorher zündet meist schon der Annäherungszünder
          const life = w.flak ? Math.min(w.life * this.tRangeMul, (Math.hypot(tgt.x + aim.vx * lt - mx, tgt.y + aim.vy * lt - my) + 20) / w.speed) : w.life * this.tRangeMul;
          this.bullets.push({ x: mx + Math.cos(a) * fwd, y: my + Math.sin(a) * fwd, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, dmg: this.tDmg * w.dmg, from: 'p', src: key, life, color: w.color, w: Math.min(w.w, 4), ex: t.b ? mx : undefined, ey: t.b ? my : undefined, pierce: 0, pflak: w.flak || undefined, glow: w.spreadUp ? true : undefined, hullPierce: w.hullPierce || undefined, splash: w.splash, kS: w.shieldK, kH: w.hullK });
        }
        t.cd = (w.interval * this.tempo) / this.tRateMul;
        if (w.mag && --t.mag <= 0) { t.mag = w.mag; t.cd = w.reload * this.tempo; }
        if (t.type && t.L) sfx.heavyShot(t.type as LTurretId, this.panAt(x));
        else sfx.turretShot(t.type ?? this.turType, this.panAt(x));
      }
    }
  }

  /**
   * Bauchturm: Der Turm sitzt unter dem Rumpf und ist von oben nicht zu sehen. Sein Schuss kommt dort hervor, wo die
   * Schussrichtung den Rumpfrand kreuzt; an dieser Stelle scheint kurz Licht unter dem Rand heraus (drawBellyGlow).
   */
  private bellyExit(t: (typeof this.pTur)[number], i: number, x: number, y: number, a: number, col: string, k: number): [number, number] {
    const S = this.ship.size, [tx, ty] = this.ship.turrets[i], l = a - this.aimA - Math.PI / 2, dx = Math.cos(l), dy = Math.sin(l);
    const d = this.ship.modell ? bisZumRand(this.ship.modell, tx / S, ty / S, dx, dy) * S : 0;
    t.gl = { x: tx + dx * d, y: ty + dy * d, t: 1, col, k };
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  }
  /** Lichtschein der Bauchtürme: in Schiffslage unter dem Schiffsbild gezeichnet, so ist nur zu sehen, was über den Rand hinausscheint */
  private drawBellyGlow(ctx: CanvasRenderingContext2D): void {
    if (!this.ship.belly) return;
    const S = this.ship.size, dt = Math.min(0.1, Math.max(0, this.time - this.bellyAt));
    this.bellyAt = this.time;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const t of this.pTur) {
      const g = t.gl;
      if (!g) continue;
      const im = glowSprite(g.col), r = (S ** 0.5 * 0.75 + 3) * g.k * (0.7 + 0.3 * g.t);
      if (im) { ctx.globalAlpha = Math.min(1, g.t * 1.2); ctx.drawImage(im, g.x - r, g.y - r, r * 2, r * 2); ctx.globalAlpha *= 0.8; ctx.drawImage(im, g.x - r / 2, g.y - r / 2, r, r); }
      g.t -= dt / 0.16;
      if (g.t <= 0) t.gl = undefined;
    }
    ctx.restore();
  }
  private bellyAt = 0;

  /**
   * Feuerleitung: feine Zielleitlinien von jedem Turm zum markierten Ziel, pulsierende Klammern um das Ziel und das
   * Schild „markiert“ – gegen Ende flackernd wie der Ring an der Taste
   */
  private drawFireControl(ctx: CanvasRenderingContext2D): void {
    const e = this.flE;
    if (this.flT <= 0 || !e || !this.enemies.includes(e)) return;
    const k = this.flT < 2 ? 0.55 + 0.45 * Math.abs(Math.sin(this.time * 10)) : 1, col = '#ffc04a';
    const c = Math.cos(this.aimA + Math.PI / 2), sn = Math.sin(this.aimA + Math.PI / 2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.setLineDash([6 / this.zoom, 5 / this.zoom]);
    ctx.lineDashOffset = -this.time * 40 / this.zoom;
    ctx.strokeStyle = rgba(col, 0.38 * k);
    ctx.lineWidth = 1.1 / this.zoom;
    for (const [i] of this.pTur.entries()) {
      const [tx0, ty0] = this.ship.turrets[i];
      ctx.beginPath(); ctx.moveTo(this.px + tx0 * c - ty0 * sn, this.py + tx0 * sn + ty0 * c); ctx.lineTo(e.x, e.y); ctx.stroke();
    }
    ctx.setLineDash([]);
    // Klammern: atmen leicht, Ecken in der Zielfarbe
    const R = e.r + 8 / this.zoom + Math.sin(this.time * 6) * 2 / this.zoom, L = Math.max(6 / this.zoom, R * 0.45);
    ctx.strokeStyle = rgba(col, 0.95 * k);
    ctx.lineWidth = 2.2 / this.zoom;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      ctx.beginPath();
      ctx.moveTo(e.x + sx * R, e.y + sy * (R - L)); ctx.lineTo(e.x + sx * R, e.y + sy * R); ctx.lineTo(e.x + sx * (R - L), e.y + sy * R);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.font = `600 ${11 / this.zoom}px "Chakra Petch", Barlow, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = rgba(col, 0.95 * k);
    ctx.fillText('markiert', e.x, e.y - R - 6 / this.zoom);
    ctx.restore();
  }

  /** Zielhaltung: kreisende Klammern in Türkis um das gehaltene Ziel */
  private drawHeld(ctx: CanvasRenderingContext2D): void {
    const e = this.hold;
    if (!e) return;
    const R = e.r + 10 / this.zoom, a0 = this.time * 1.6;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = rgba('#7ff0ff', 0.85);
    ctx.lineWidth = 2 / this.zoom;
    ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) { const a = a0 + (k * Math.PI) / 2; ctx.beginPath(); ctx.arc(e.x, e.y, R, a, a + 0.7); ctx.stroke(); }
    ctx.restore();
  }

  /** größte Reichweite der eigenen Türme (für die Zielwahl der Feuerleitung) */
  private turretReach(): number {
    let r = 0;
    for (const t of this.pTur) r = Math.max(r, (t.w ?? this.tw).range * this.tRangeMul);
    return r;
  }

  private setMark(e: Enemy): void {
    this.flE = e;
    this.flAt = { x: e.x, y: e.y, kind: e.kind, cls: ECLASS[e.kind], parent: e.parent ?? null };
  }

  /**
   * Feuerleitung: fällt das markierte Ziel, geht sie auf das nächste über – zuerst dieselbe Art (bei Modulen bevorzugt am
   * selben Schiff: Turm folgt auf Turm), dann dieselbe Klasse, dann das nächstgelegene überhaupt; gemessen von dort, wo das
   * alte Ziel zuletzt war, nur in Reichweite der Türme
   */
  private updateFireControl(dt: number): void {
    if (this.flT <= 0) { this.flE = null; return; }
    this.flT = Math.max(0, this.flT - dt);
    if (this.flE && this.enemies.includes(this.flE)) { this.setMark(this.flE); return; }
    const at = this.flAt;
    if (!at) { this.flE = null; return; }
    const reach = this.turretReach() * FL_RANGE;
    const pool = this.enemies.filter((e) => !(e.kind === 'boss' && e.shielded) && Math.hypot(e.x - this.px, e.y - this.py) < reach);
    const near = (list: Enemy[]) => list.sort((p, q) => Math.hypot(p.x - at.x, p.y - at.y) - Math.hypot(q.x - at.x, q.y - at.y))[0];
    const same = pool.filter((e) => e.kind === at.kind);
    const next = near(same.filter((e) => at.parent && e.parent === at.parent)) ?? near(same) ?? near(pool.filter((e) => ECLASS[e.kind] === at.cls)) ?? near(pool);
    if (next) { this.setMark(next); this.floats.add(next.x, next.y - next.r - 16, 'markiert', '#ffc04a', 12); } else this.flE = null;
  }

  /** Turm unter Feuerleitung: genaues Nachführen mit Vorhalt, keine Streuung, Takt und Magazin wie sonst */
  private fireControlTurret(t: (typeof this.pTur)[number], x: number, y: number, w: GameGun, range: number, turn: number, e: Enemy, dt: number, key: string): void {
    t.tgt = e;
    const lt = w.beam || w.rail ? 0 : interceptTime(e.x - x, e.y - y, e.vx, e.vy, w.speed);
    const tt = Number.isFinite(lt) && lt > 0 ? lt : 0;
    const want = Math.atan2(e.y + e.vy * tt - y, e.x + e.vx * tt - x);
    t.a = wrapA(turnTo(t.a, want, dt * turn));
    const off = Math.abs(wrapA(want - t.a));
    if (w.beam) {
      if (off > 0.08) return;
      const [bx, by] = t.b ? this.bellyExit(t, this.pTur.indexOf(t), x, y, t.a, w.color, 0.6) : [x + Math.cos(t.a) * 6, y + Math.sin(t.a) * 6];
      this.tBeams.push([bx, by, e.x, e.y]);
      this.logSrc = key; this.damageEnemy(e, ((this.tDmg * w.dmg) / TIME / this.tempo) * dt, 0.3);
      return;
    }
    if (t.cd > 0 || off > 0.06) return;
    t.idle = 0;
    let mx = x, my = y, fwd = 8;
    const mz = t.b ? null : turretMuzzles(t.type ?? this.turType, this.ship.sprite);
    if (t.b) { [mx, my] = this.bellyExit(t, this.pTur.indexOf(t), x, y, t.a, w.color, t.L ? 1.8 : 1); fwd = 2; }
    if (mz) {
      const Wt = (this.ship.size * ((t.L ? this.ship.turretDL : undefined) ?? this.ship.turretD ?? 0.1)) / mz.d;
      const [side, ahead] = mz.pts[(t.barrel = ((t.barrel ?? -1) + 1) % mz.pts.length)];
      const ca = Math.cos(t.a), sa = Math.sin(t.a);
      mx = x + ca * ahead * Wt - sa * side * Wt; my = y + sa * ahead * Wt + ca * side * Wt; fwd = 0;
      this.fx.add({ x: mx, y: my, vx: ca * 30, vy: sa * 30, color: '#ffe0a0', size: 3.2, max: 0.07 });
    }
    for (let p = 0; p < w.pellets; p++) {
      // Mehrlingsgeschosse (Tau) behalten ihren Fächer, sonst genau aufs Ziel
      const a = t.a + (w.pellets > 1 ? (this.r() - 0.5) * 2 * w.jitter : 0);
      this.logSrc = key; this.logShot();
      if (w.rail) { this.fireRail(mx + Math.cos(a) * 8, my + Math.sin(a) * 8, a, this.tDmg * w.dmg, range, w.color, !!t.L); continue; }
      const life = w.flak ? Math.min(w.life * FL_RANGE * this.tRangeMul, (Math.hypot(e.x + e.vx * tt - mx, e.y + e.vy * tt - my) + 20) / w.speed) : w.life * FL_RANGE * this.tRangeMul;
      this.bullets.push({ x: mx + Math.cos(a) * fwd, y: my + Math.sin(a) * fwd, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, dmg: this.tDmg * w.dmg, from: 'p', src: key, life, color: w.color, w: Math.min(w.w, 4), ex: t.b ? mx : undefined, ey: t.b ? my : undefined, pierce: 0, pflak: w.flak || undefined, glow: w.spreadUp ? true : undefined, hullPierce: w.hullPierce || undefined, splash: w.splash, kS: w.shieldK, kH: w.hullK });
    }
    t.cd = (w.interval * this.tempo) / this.tRateMul;
    if (w.mag && --t.mag <= 0) { t.mag = w.mag; t.cd = w.reload * this.tempo; }
    if (t.type && t.L) sfx.heavyShot(t.type as LTurretId, this.panAt(x));
    else sfx.turretShot(t.type ?? this.turType, this.panAt(x));
  }

  /**
   * Schneidstrahl (Schlächter): zündet, sobald der Turm auf dem Ziel liegt, und brennt dann eine feste Zeit – auch wenn
   * das Ziel aus dem Strahl wandert, das Zeitfenster ist verbraucht; danach kühlt er ab. Getroffen wird je Schritt
   * geometrisch, was in Rohrrichtung zuerst im Strahl liegt (Wrack, Fels, Rakete oder Schiff; ein Modul eines Großschiffs
   * zählt als eigenes Ziel). Am selben Ziel wächst die Wirkung mit der zusammenhängenden Kontaktzeit; ein anderes Ziel
   * oder abgerissener Kontakt beginnt den Aufbau von vorn.
   */
  private cutterTurret(t: (typeof this.pTur)[number], x: number, y: number, w: GameGun, range: number, turn: number, order: TurretOrder, dt: number, key: string): void {
    const cu = w.cutter!;
    // Glut des Strahlkopfs verblasst über die Abkühlzeit
    if (!((t.burn ?? 0) > 0)) t.heat = Math.max(0, (t.heat ?? 0) - dt / (cu.cool * this.tempo));
    // Raketen nur, wenn sie zufällig im Strahl liegen – als Ziel wählt er Schiffe und Strukturen; Jäger nur, wenn nichts
    // Größeres in Reichweite ist (wie das Raketensilo)
    const bigOnly = this.enemies.some((e) => ECLASS[e.kind] !== 'S' && !(e.kind === 'boss' && e.shielded) && Math.hypot(e.x - x, e.y - y) < range);
    const aim = this.turretAim(t, x, y, range, order, false, dt, bigOnly ? (e) => ECLASS[e.kind] !== 'S' : undefined, { a: t.a, turn, speed: 0, tol: 0.08 });
    const want = aim ? Math.atan2(aim.tgt.y - y, aim.tgt.x - x) : null;
    const burning = (t.burn ?? 0) > 0;
    if (want != null) t.a = wrapA(turnTo(t.a, want, dt * turn));
    else if (!burning) t.a = wrapA(turnTo(t.a, this.aimA, dt * 3));
    if (!burning) {
      if (want == null || t.cd > 0 || Math.abs(wrapA(want - t.a)) > 0.08) return;
      t.burn = cu.on * this.tempo; t.cut = 0; t.cutE = null;
      this.logSrc = key; this.logShot();
      sfx.heavyShot('schlaechter', this.panAt(x));
    }
    // Jäger zerschnitten: der Stoß ist vorbei (der Rest verpufft) – so mäht er keine Schwärme in einem Zug nieder; an
    // Großschiffen schneidet er nach einem zerstörten Modul weiter
    if (t.cutE && ECLASS[t.cutE.kind] === 'S' && !this.enemies.includes(t.cutE)) { t.burn = 0; t.cut = 0; t.cutE = null; t.cd = (cu.cool * this.tempo) / this.tRateMul; return; }
    t.burn = (t.burn ?? 0) - dt;
    // Strahlaustritt vorn am Strahlkopf (laut Turmbild)
    const ca = Math.cos(t.a), sa = Math.sin(t.a);
    const mz = turretMuzzles(t.type ?? 'schlaechter', this.ship.sprite);
    const Wt = mz ? (this.ship.size * ((t.L ? this.ship.turretDL : undefined) ?? this.ship.turretD ?? 0.1)) / mz.d : 0;
    const ahead = mz ? mz.pts[0][1] * Wt : 8;
    const [ox, oy] = t.b ? this.bellyExit(t, this.pTur.indexOf(t), x, y, t.a, w.color, 1.6) : [x + ca * ahead, y + sa * ahead];
    const hit = this.beamHit(ox, oy, t.a, range);
    // Kontaktzeit am selben Ziel
    if (hit.e && hit.e === t.cutE) t.cut = (t.cut ?? 0) + dt;
    else { t.cutE = hit.e; t.cut = hit.e ? dt : 0; }
    const k = cu.start + (cu.peak - cu.start) * Math.min(1, (t.cut ?? 0) / (cu.on * this.tempo));
    const dmg = ((this.tDmg * w.dmg) / TIME / this.tempo) * k * dt;
    if (hit.e) { this.logSrc = key; this.damageEnemy(hit.e, dmg); }
    else if (hit.m) { hit.m.hp -= dmg; if (hit.m.hp <= 0) { this.explode(hit.m.x, hit.m.y, '#ff8a5c', 0.5, false); this.gain(30, hit.m.x, hit.m.y, 'Raketen abgeschossen'); } }
    else if (hit.rock) this.damageRock(hit.rock, dmg);
    const x2 = ox + ca * hit.t, y2 = oy + sa * hit.t;
    this.tBeams.push([ox, oy, x2, y2, w.color, 0.9 + 0.9 * (k / cu.peak)]);
    // glühender Auftreffpunkt: Funken, mit der Wirkung dichter
    if (hit.e || hit.m || hit.rock || hit.cover) {
      if (Math.random() < 0.5 + 0.4 * (k / cu.peak)) this.fx.add({ x: x2, y: y2, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120, color: Math.random() < 0.5 ? '#ffd9a0' : w.color, size: 1.6 + k, kind: 'spark', max: 0.25, drag: 3 });
      if (Math.random() < 0.35) this.fx.add({ x: x2, y: y2, color: '#fff2d8', size: 3 + 2 * k, max: 0.08 });
      // Schmelztropfen spritzen zurück, glühen nach und verlöschen; dazu dunkler Rauch aus dem Schnitt
      if (Math.random() < 0.3 + 0.3 * (k / cu.peak)) { const a = t.a + Math.PI + (Math.random() - 0.5) * 2.2, sp = 60 + Math.random() * 120; this.fx.add({ x: x2, y: y2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color: Math.random() < 0.4 ? '#ffd27a' : '#ff6a2a', size: 2 + Math.random() * 1.6, kind: 'fire', max: 0.5 + Math.random() * 0.4, drag: 2.5 }); }
      if (Math.random() < 0.12) this.fx.add({ x: x2, y: y2, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, color: '#3a3030', size: 4 + 2 * k, kind: 'smoke', max: 0.9, drag: 1.5 });
    }
    // Feuerstoß vorbei: abkühlen, der Aufbau beginnt beim nächsten Stoß von vorn
    t.heat = 1;
    if (t.burn <= 0) { t.burn = 0; t.cut = 0; t.cutE = null; t.cd = (cu.cool * this.tempo) / this.tRateMul; }
  }

  /** Erstes Hindernis im Strahl ab (ox, oy) in Richtung a: Abstand und was dort liegt (Wrack: cover) */
  private beamHit(ox: number, oy: number, a: number, range: number): { t: number; e: Enemy | null; m: EMissile | null; rock: Rock | null; cover: boolean } {
    const c = Math.cos(a), sn = Math.sin(a);
    const cs = this.coverStop(ox, oy, a, range);
    let hitT = cs ?? range, e: Enemy | null = null, m: EMissile | null = null, rock: Rock | null = null;
    const along = (px: number, py: number, r: number): number | null => {
      const t = (px - ox) * c + (py - oy) * sn;
      if (t < 0 || t > hitT) return null;
      return Math.abs(-(px - ox) * sn + (py - oy) * c) < r ? t : null;
    };
    for (const q of this.eMissiles) { const t = along(q.x, q.y, 8); if (t != null) { hitT = t; m = q; } }
    for (const k of this.rocks) { const t = along(k.x, k.y, k.r * 0.8); if (t != null) { hitT = t; rock = k; m = null; } }
    for (const q of this.enemies) {
      if (q.kind === 'boss' && q.shielded) continue;
      const t = q.cap ? this.spineAlong(q, ox, oy, c, sn, hitT) : along(q.x, q.y, q.r + 3);
      if (t != null) { hitT = t; e = q; m = null; rock = null; }
    }
    return { t: hitT, e, m, rock, cover: !e && !m && !rock && cs != null };
  }

  /**
   * Senkrechtstart aus dem Silo in der Draufsicht: erst kommt die Rakete auf uns zu (man sieht die Spitze, darum den
   * Feuerring des Triebwerks, sie wird größer), dann kippt sie im Bogen über – der Rumpf wird aus der Verkürzung heraus
   * länger, bis sie flach Richtung Ziel liegt und wieder normal groß ist
   */
  private drawRisingMissile(ctx: CanvasRenderingContext2D, m: Missile, img: HTMLImageElement, size: number): void {
    const p = 1 - Math.max(0, m.rise ?? 0) / (m.riseMax ?? SILO_RISE);
    const fl = 0.75 + 0.25 * Math.random();
    ctx.save();
    ctx.translate(m.x, m.y);
    if (p < 0.5) {
      // Steigen: Spitze von oben, ringsum das Triebwerksfeuer; wächst, weil sie näher kommt
      const q = p / 0.5, s = 0.8 + 1.7 * Math.sin((q * Math.PI) / 2), r = size * 0.22 * s;
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.6 * fl);
      g.addColorStop(0, rgba('#fff2c8', 0.9));
      g.addColorStop(0.35, rgba(m.def.color, 0.75));
      g.addColorStop(1, rgba(m.def.color, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r * 2.6 * fl, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      // Rumpf im Querschnitt mit hellerer Spitze (Licht von oben links)
      const n = ctx.createRadialGradient(-r * 0.35, -r * 0.35, 0, 0, 0, r);
      n.addColorStop(0, '#d9dcdf'); n.addColorStop(0.45, '#8b8f94'); n.addColorStop(1, '#3a3d42');
      ctx.fillStyle = n;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    } else {
      // Überkippen: in Flugrichtung gedreht, der Rumpf streckt sich aus der Verkürzung, die Größe sinkt zurück
      const q = (p - 0.5) / 0.5, s = 2.5 - 1.5 * q, f = Math.max(0.18, Math.sin((q * Math.PI) / 2));
      ctx.rotate((m.ra ?? 0) + Math.PI / 2);
      ctx.scale(s, s);
      ctx.fillStyle = rgba(m.def.color, 0.65 + 0.3 * Math.random());
      const tail = size * 0.46 * f;
      ctx.beginPath();
      ctx.moveTo(-2.4, tail); ctx.lineTo(2.4, tail); ctx.lineTo(0, tail + (5 + Math.random() * 6) * (0.6 + q));
      ctx.closePath(); ctx.fill();
      ctx.scale(1, f);
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
    }
    ctx.restore();
  }

  /**
   * Raketenturm: Vierling (M) schwenkt aufs Ziel und schickt alle Raketen zugleich los, das Silo (L) steht fest im Rumpf
   * und feuert seine Schächte kurz nacheinander. Raketen kosten kein Lager, Schaden wächst mit den Turm-Verbesserungen.
   */
  private missileTurret(t: (typeof this.pTur)[number], x: number, y: number, w: GameGun, range: number, order: TurretOrder, dt: number, key: string): void {
    const m = w.missile!;
    if (m.fixed) t.a = this.aimA;
    // gegen Raketen wirkungslos: nur Schiffe und Strukturen als Ziel
    // kein Ziel, das schon genug Raketen im Anflug hat (sonst schicken alle Türme ihre Salven auf denselben Späher)
    const dmg = MISSILE_DMG * (this.tDmg / 6) * m.dmg, md = TURRET_MISSILES[m.kind];
    const left = (e: Enemy) => (e.hp + e.sh) * 1.1 - this.incoming(e);
    // Silo (Panzerbrecher): Boote und Großziele zuerst – auf Jäger nur, wenn nichts Größeres in Reichweite ist
    const bigOnly = md.lock === 'big' && this.enemies.some((e) => ECLASS[e.kind] !== 'S' && !(e.kind === 'boss' && e.shielded) && Math.hypot(e.x - x, e.y - y) < range);
    const aim = this.turretAim(t, x, y, range, order, false, dt, (e) => left(e) > 0 && (!bigOnly || ECLASS[e.kind] !== 'S'));
    const tgt = aim?.tgt as Enemy | undefined;
    // Vorrat verschossen: schweigt, bis Nachschub kommt (nach jeder Welle, Munitionskisten)
    const empty = t.ammo != null && t.ammo <= 0;
    // ohne Ziel bleiben die restlichen Raketen der Salve in den Rohren (kein Gratis-Nachladen)
    if (!tgt || empty) { if (!m.fixed) t.a = wrapA(turnTo(t.a, this.aimA, dt * 3)); if (empty) t.salvo = 0; return; }
    const want = Math.atan2(tgt.y - y, tgt.x - x);
    if (!m.fixed) {
      t.a = wrapA(turnTo(t.a, want, dt * (t.turn ?? this.turTurn) * this.tTurnMul));
      // Lenkraketen finden ihr Ziel selbst: grob ausgerichtet genügt
      if ((m.gap === 0 || !t.salvo) && Math.abs(wrapA(want - t.a)) > 0.35) return;
    }
    if (t.cd > 0) return;
    if (!t.salvo) t.salvo = m.n;
    // Schächte im Turmbild (Anteile der Bildbreite; quer, längs nach unten): Vierling vier Rohre nebeneinander,
    // Silo zwei Reihen zu vier
    const tubes: [number, number][] = m.fixed
      ? [[-0.142, -0.249], [0.142, -0.249], [-0.142, -0.089], [0.142, -0.089], [-0.142, 0.082], [0.142, 0.082], [-0.142, 0.254], [0.142, 0.254]]
      : [[-0.21, -0.3], [-0.145, -0.3], [0.145, -0.3], [0.21, -0.3]];
    const art = m.fixed ? 0.54 : 0.36;
    const s = (this.ship.size * ((t.L ? this.ship.turretDL : undefined) ?? this.ship.turretD ?? 0.1)) / art;
    const ux = Math.cos(t.a), uy = Math.sin(t.a), rx = -uy, ry = ux;
    // nur so viele Raketen, wie das Ziel braucht (+10 % Spielraum); der Rest bleibt für das nächste Ziel
    const need = Math.max(1, Math.ceil(left(tgt) / (dmg * (md.vs?.[ECLASS[tgt.kind]] ?? 1))));
    const n = Math.min(m.gap > 0 ? 1 : t.salvo, need, t.ammo ?? Infinity);
    for (let k = 0; k < n; k++) {
      const [tx, ty] = tubes[(m.n - t.salvo) % tubes.length];
      // Silo: senkrechter Start, dann zum Ziel; Vierling: aus den Rohren in Turmrichtung
      const a = m.fixed ? want + (this.r() - 0.5) * 0.6 : t.a + (this.r() - 0.5) * 0.12;
      const [ox, oy] = t.b ? this.bellyExit(t, this.pTur.indexOf(t), x, y, a, '#ffb070', 1.3) : [x + (rx * tx - ux * ty) * s, y + (ry * tx - uy * ty) * s];
      this.logSrc = key; this.logShot();
      // Silo: steigt erst senkrecht auf (auf die Kamera zu), kippt dann im Bogen zum Ziel über
      if (m.fixed && !t.b) this.missiles.push({ x: ox, y: oy, vx: 0, vy: 0, target: tgt, life: md.life * m.range + SILO_RISE, def: md, dmg, src: key, rise: SILO_RISE, riseMax: SILO_RISE, ra: a });
      else this.missiles.push({ x: ox, y: oy, vx: Math.cos(a) * (m.fixed ? 220 : 160), vy: Math.sin(a) * (m.fixed ? 220 : 160), target: tgt, life: md.life * m.range, def: md, dmg, src: key });
      t.salvo--;
      if (t.ammo != null) t.ammo--;
    }
    if (t.ammo != null && t.ammo <= 0) t.salvo = 0;
    // Pause leicht schwankend (±12 %): die Türme eines Clusters bleiben gegeneinander versetzt
    // Rest der Salve: nach kurzer Pause aufs nächste Ziel (Vierling), sonst Takt der Schächte (Silo)
    t.cd = ((t.salvo > 0 ? (m.gap > 0 ? m.gap : 0.3) : m.reload * (0.88 + this.rv() * 0.24)) * this.tempo) / this.tRateMul;
    sfx.missile();
  }

  /**
   * Schwere L-Türme (Zerstörer): schwenken nur in ihrem Bereich – nach außen und hinten, aber auch spitz nach vorn
   * über den Bug (die Schüsse fliegen über den Rumpf hinweg). Ohne Ziel zurück in Ruhestellung (geradeaus).
   */
  private updateLTurrets(dt: number): void {
    const mounts = this.ship.lMounts, w = this.lt;
    if (!mounts?.length || !w) return;
    const S = this.ship.size;
    const c = Math.cos(this.aimA + Math.PI / 2), sn = Math.sin(this.aimA + Math.PI / 2);
    for (const [i, t] of this.pL.entries()) {
      const mt = mounts[i], side = mt.x < 0 ? -1 : 1;
      const lx = mt.x * S, ly = mt.y * S;
      const x = this.px + lx * c - ly * sn, y = this.py + lx * sn + ly * c;
      t.cd -= dt;
      t.recoil = Math.max(0, t.recoil - dt * 3.5);
      t.flash = Math.max(0, t.flash - dt);
      const lo = (mt.min * Math.PI) / 180, hi = (mt.max * Math.PI) / 180;
      // Ziel im Schwenkbereich, nach Turmbefehl
      const relTo = (e: Enemy, d: number) => {
        const lead = w.rail ? 0 : d / w.speed;
        return wrapA(Math.atan2(e.y + e.vy * lead - y, e.x + e.vx * lead - x) - this.aimA) * side;
      };
      const tgt = this.turretAim(t, x, y, w.range * this.tRangeMul, this.orders.l, false, dt, (e, d) => { const r = relTo(e, d); return r >= lo && r <= hi; })?.tgt as Enemy | undefined;
      const want = tgt ? relTo(tgt, Math.hypot(tgt.x - x, tgt.y - y)) : 0;
      t.rel = clamp(turnTo(t.rel, tgt ? want : 0, dt * this.lTurn * this.tTurnMul), lo, hi);
      if (!tgt || t.cd > 0 || Math.abs(want - t.rel) > 0.1) continue;
      // Schuss aus der Mündung
      const a0 = this.aimA + side * t.rel, L = S * LB_LEN * (1 - LB_ROOT);
      const mx = x + Math.cos(a0) * L, my = y + Math.sin(a0) * L;
      for (let p = 0; p < w.pellets; p++) {
        const a = a0 + (this.r() - 0.5) * 2 * w.jitter;
        this.logSrc = 'lt'; this.logShot();
        if (w.rail) { this.fireRail(mx, my, a, this.tDmg * w.dmg, w.range * this.tRangeMul, w.color, true); continue; }
        this.bullets.push({ x: mx, y: my, vx: Math.cos(a) * w.speed + this.pvx * 0.3, vy: Math.sin(a) * w.speed + this.pvy * 0.3, dmg: this.tDmg * w.dmg, from: 'p', src: 'lt', life: w.life * this.tRangeMul, color: w.color, w: Math.min(w.w, 5), pierce: 0, hullPierce: w.hullPierce || undefined, splash: w.splash });
      }
      t.cd = (w.interval * this.tempo) / this.tRateMul;
      if (w.mag && --t.mag <= 0) { t.mag = w.mag; t.cd = w.reload * this.tempo; }
      t.recoil = 1;
      t.flash = 0.09;
      sfx.heavyShot(this.lTurType, this.panAt(x));
    }
  }

  private dronePos(k: number): [number, number] {
    const a = this.droneA + (k * Math.PI * 2) / Math.max(1, this.droneN);
    const r = this.ship.size * 0.5 + 18;
    return [this.px + Math.cos(a) * r, this.py + Math.sin(a) * r];
  }

  /**
   * Gegnerstärke wurde (z. B. im Pausenmenü) verstellt: alle Gegner im Feld im selben Verhältnis anpassen –
   * angeschlagene bleiben anteilig angeschlagen
   */
  retune(): void {
    const v = enemyTuneVersion();
    if (v === this.tuneVer) return;
    this.tuneVer = v;
    const t = enemyTune(), rh = t.hull / this.tune.hull, rs = t.shield / this.tune.shield;
    this.tune = t;
    for (const e of this.enemies) { e.hp *= rh; e.max *= rh; e.sh *= rs; e.shMax *= rs; }
  }

  /** aktuelle Stufe (für die Werte-Tabelle im Pausenmenü) */
  get tuneLevel(): Level { return this.level; }

  private updateEnemies(dt: number): void {
    this.retune();
    if (this.carriers.length) this.updateCarriers(dt);
    this.updateClusters(dt);
    // Schilde laden nach 3 s ohne Treffer wieder auf (ein Viertel je Sekunde)
    for (const e of this.enemies) {
      e.shT += dt;
      e.shFlash = Math.max(0, e.shFlash - dt);
      if (e.ion) e.ion = Math.max(0, e.ion - dt);
      // Piratenfrachter haben keinen Schildgenerator, der nachlädt
      if (e.shT > 3 && e.sh < e.shMax && e.kind !== 'cargo') e.sh = Math.min(e.shMax, e.sh + e.shMax * 0.25 * dt);
      if (e.dodgeCd) e.dodgeCd = Math.max(0, e.dodgeCd - dt);
    }
    // Kommandant: lädt die Schilde naher Verbündeter, auch unter Beschuss
    const cmds = this.enemies.filter((e) => e.elite === 'kommandant');
    for (const e of this.enemies) {
      e.cmdBy = undefined;
      if (!cmds.length || e.elite === 'kommandant' || e.parent || e.plat || e.hive || e.nest) continue;
      const c = cmds.find((q) => Math.hypot(q.x - e.x, q.y - e.y) < CMD_R);
      if (!c) continue;
      e.cmdBy = c;
      if (e.sh < e.shMax) e.sh = Math.min(e.shMax, e.sh + e.shMax * 0.2 * dt);
    }
    const fx = this.fx1, fy = this.fy1;
    for (const e of [...this.enemies]) if (e.kind === 'p' && !e.armed) this.armP(e);
    // Schildträger schützen Verbündete in der Nähe
    const shielders = this.enemies.filter((e) => e.kind === 'schild' || e.kind === 'xs');
    // Ohne Verbündete fliehen Schildträger aus dem Feld
    const alone = shielders.length > 0 && shielders.length === this.enemies.length;
    if (alone) for (const e of shielders) {
      // vom Frachter weg; außer Sicht und weit genug weg verschwinden sie
      const ax = e.x - fx, ay = e.y - fy, ad = Math.hypot(ax, ay) || 1;
      if (ad > 1100 && Math.hypot(e.x - this.px, e.y - this.py) > 700) { this.enemies = this.enemies.filter((q) => q !== e); continue; }
      e.ang = turnTo(e.ang, Math.atan2(ay, ax), TURN[e.kind] * dt);
      e.vx = Math.cos(e.ang) * 130;
      e.vy = Math.sin(e.ang) * 130;
      e.x = clamp(e.x + e.vx * dt, 20, this.WW - 20);
      e.y = clamp(e.y + e.vy * dt, 20, this.WH - 20);
    }
    if (alone) return;
    for (const e of this.enemies) {
      if (e.parent) { e.shielded = false; continue; }
      e.shielded = e.cap ? this.capShield(e) : e.kind === 'boss' ? e.model !== 'heg-f' && e.model !== 'heg-k' && this.enemies.some((q) => q.parent === e) : shielders.some((s) => s !== e && Math.hypot(s.x - e.x, s.y - e.y) < 115);
    }
    for (const e of this.enemies) {
      const s = SPEC[e.kind];
      e.flash = Math.max(0, e.flash - dt);
      if (e.boje) { e.vx = 0; e.vy = 0; continue; }
      // spielbarer Anfang: fliegt nach Drehbuch
      if (e.regie) continue;
      if (e.parent) {
        // Geschützturm am Boss (dreht frei, sitzt fest auf seinem Sockel)
        const p = e.parent, a = p.ang + Math.PI / 2;
        const c = Math.cos(a), sn = Math.sin(a);
        e.x = p.x + e.ox! * c - e.oy! * sn;
        e.y = p.y + e.ox! * sn + e.oy! * c;
        e.vx = p.vx; e.vy = p.vy;
        // Schiffssysteme schießen nicht; ohne Brücke arbeiten die Geschütze langsamer, bei offenem Reaktor hastiger
        if (e.sys) continue;
        const td = dt * this.capPace(p);
        const pw = this.wardOf(p);
        const pfx = pw ? this.wx(pw) : this.px, pfy = pw ? this.wy(pw) : this.py;
        if (e.weapon === 'laser') { this.updateLaser(e, e.beamT && e.beamT > 0 ? dt : td, pfx, pfy); continue; }
        e.cd -= td;
        if (e.weapon === 'brut' && p.nest) {
          if (e.cd <= 0) { e.cd = Math.max(6, 10 - this.level * 0.6) + this.r() * 3; this.nestBrood(e); }
          continue;
        }
        if (e.weapon === 'brut') {
          // Brutkammer des Brutschiffs: solange sie steht, schlüpft etwa jede Sekunde ein Späher (manchmal zwei) –
          // wer die Kammern nicht schnell ausschaltet, hat bald einen Schwarm am Hals. Obergrenze, damit es spielbar bleibt.
          if (e.cd <= 0) {
            // Strom: je Kammer Stufe 1 etwa 3, Stufe 5 gut 13 Späher je Sekunde, ein bis drei je Takt hintereinander.
            // Obergrenze zählt nur die eigene Brut (nicht die Späher der Wellen): Stufe 1 bis 40, Stufe 5 bis 100 zugleich
            const high = Math.max(0, this.level - 3);
            e.cd = BROOD_EVERY[this.level - 1] * (0.75 + this.r() * 0.5);
            const brood = this.enemies.filter((q) => q.kind === 'ks' && q.bred).length, cap = BROOD_CAP[this.level - 1] * (this.big > 1 ? 1.5 : 1);
            if (this.enemies.length < this.fieldCap + this.sysN + cap && brood < cap) {
              const n = high ? 2 + (this.r() < 0.4 ? 1 : 0) : this.r() < 0.35 ? 2 : 1;
              const a0 = p.ang + (this.r() - 0.5) * (high ? 0.7 : 1.6);
              for (let q = 0; q < n; q++) {
                // hintereinander in Flugrichtung versetzt – so sieht es wie ein fließender Strom aus
                const a = a0 + (this.r() - 0.5) * 0.25, back = q * 16;
                const j = this.makeEnemy('ks', e.x - Math.cos(a) * back, e.y - Math.sin(a) * back);
                // die Brut stürzt sich auf dich (nicht auf den Frachter) – wer die Kammern zerstört, stoppt den Strom
                j.ang = a; j.vx = Math.cos(a) * 240; j.vy = Math.sin(a) * 240; j.target = 'p'; j.bred = true;
                this.enemies.push(j);
              }
              this.fx.add({ x: e.x, y: e.y, color: '#c77dff', size: 5, kind: 'ring', max: 0.45 });
              this.fx.burst(e.x, e.y, '#d9a8ff', 5, 90, 1.1, 'spark', 0.3);
            }
          }
          continue;
        }
        // Ziel: die nächstgelegene gegnerische Hülle in Reichweite (dein Schiff, Schutzziel oder Begleiter) – gemessen bis
        // zur Hülle, nicht bis zur Schiffsmitte
        const range = this.turretRange(e), tg = this.turretTarget(e, range);
        const tx = tg ? tg[0] : this.px, ty = tg ? tg[1] : this.py;
        if (e.weapon === 'plasma') {
          if (e.cd <= 0 && tg) {
            e.cd = ((this.level >= 4 ? 2.6 : 3.2) + this.r() * 0.8) / this.tRate(e);
            // dicke Plasmakugel: leicht gestreut, gut sichtbar, schwer; auf große Reichweite entsprechend schneller
            const a2 = Math.atan2(ty - e.y, tx - e.x) + (this.r() - 0.5) * 0.08, v = Math.min(420, 175 * Math.sqrt(range / PLASMA_RANGE));
            // großer L-Plasmaturm: ab Stufe 3 90 Schaden je Kugel – zwei Treffer zerstören eine Mamba (100 Hülle, bis
            // 100 Schild); auf Stufe 2 braucht es vier, auf Stufe 1 gut zwölf Treffer (Einstieg)
            this.enemyShot(e, a2, v, ((90 * [0.15, 0.5, 1, 1, 1][this.level - 1]) / this.enemyDmg) * this.tHit(e), '#ff6a3d', 11, (range + 60) / v);
            // aus den Mündungen, nicht aus der Turmmitte
            const pb = this.bullets[this.bullets.length - 1];
            // Mündung des großen L-Plasmaturms: gut die Hälfte der Bildgröße vor dem Drehpunkt
            pb.x += Math.cos(a2) * e.r * 2.97; pb.y += Math.sin(a2) * e.r * 2.97;
          }
          continue;
        }
        if (e.weapon === 'splitter') {
          // Zwillingsgeschütz: das nächste Ziel (auch andere Fraktionen im Test)
          let st: HegTarget | null = null;
          for (const q of this.hegTargets(e, range)) if (!st || q.d < st.d) st = q;
          this.fireSplitter(e, st, range, td);
          continue;
        }
        if (e.weapon === 'xl') { this.fireXl(e, range, td); continue; }
        if (e.weapon === 'lgun') { this.fireLgun(e, range, td); continue; }
        if (e.weapon === 'm' || e.weapon === 'flak') {
          // Salventürme: Repeater zwei, Flak vier Schüsse kurz nacheinander aus den Läufen, dann Pause
          const flak = e.weapon === 'flak', a2 = Math.atan2(ty - e.y, tx - e.x);
          if ((e.salvo ?? 0) > 0) {
            e.salvoT = (e.salvoT ?? 0) - td;
            if (e.salvoT <= 0) {
              const n = flak ? 4 : 2, i = n - e.salvo!, size = e.r * (flak ? 5.3 : 5);
              const lat = (flak ? [-0.2, -0.07, 0.07, 0.2] : [-0.025, 0.025])[i] * size, fwd = size * 0.55;
              // Repeater: schnelle, leichte Geschosse (drei Zweierstöße je Sekunde)
              const v = flak ? 320 : 720;
              this.enemyShot(e, a2 + (this.r() - 0.5) * 0.05, v, (flak ? FLAK_DMG : 1.2) * this.capTurretDmg * this.tHit(e), flak ? '#ffb070' : '#ff3b4a', flak ? 2.2 : 2.5, flak ? (Math.hypot(tx - e.x, ty - e.y) + 40) / v : (range + 60) / v);
              if (flak) this.bullets[this.bullets.length - 1].flak = true;
              const pb = this.bullets[this.bullets.length - 1], c = Math.cos(a2), sn = Math.sin(a2);
              pb.x += c * fwd - sn * lat; pb.y += sn * fwd + c * lat;
              e.salvo!--; e.salvoT = flak ? 0.07 : 0.06;
            }
          } else if (e.cd <= 0 && tg) {
            e.cd = (flak ? 1.4 + this.r() * 0.5 : 0.31 + this.r() * 0.05) / this.tRate(e);
            e.salvo = flak ? 4 : 2; e.salvoT = 0;
          }
          continue;
        }
        if (e.cd <= 0 && tg) {
          e.cd = (1.5 + this.r() * 0.6) / this.tRate(e);
          const a2 = Math.atan2(ty - e.y, tx - e.x), v = this.side === 'pirate' ? 250 : 280;
          for (let q = 0; q < 2; q++) this.enemyShot(e, a2 + (q - 0.5) * 0.1, v, 5.5 * this.tHit(e), this.side === 'pirate' ? '#ffd27a' : '#ff5c6c', 2, (TURRET_RANGE + 40) / v);
        }
        continue;
      }
      // Störblitz: lahmgelegt – kein Antrieb, keine Waffen; kommt binnen einer Sekunde zum Stehen und trudelt
      if (e.stunLock) e.stunLock = Math.max(0, e.stunLock - dt);
      if (e.stun && e.stun > 0) {
        e.stun -= dt;
        // Sperre: nach STUN_MAX s am Stück ist Schluss, danach eine Weile unempfindlich
        e.stunT = (e.stunT ?? 0) + dt;
        if (e.stunT >= STUN_MAX) e.stun = 0;
        if (e.stun <= 0) { e.stun = 0; e.stunT = 0; e.stunLock = STUN_LOCK; }
        if (e.beamT && e.beamT > 0) e.beamT = 0; // laufender Strahl bricht ab
        const k = Math.exp(-5 * dt);
        e.vx *= k; e.vy *= k;
        e.ang = wrapA(e.ang + (e.stunSpin ?? 1) * dt);
        e.x = clamp(e.x + e.vx * dt, 20, this.WW - 20);
        e.y = clamp(e.y + e.vy * dt, 20, this.WH - 20);
        // Funken aus der überlasteten Bordelektrik
        if (Math.random() < dt * 6) this.fx.add({ x: e.x + (Math.random() - 0.5) * e.r * 1.4, y: e.y + (Math.random() - 0.5) * e.r * 1.4, color: '#bff8ff', size: 1.6, kind: 'spark', vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, max: 0.18 });
        continue;
      }
      // Kha'ak-Turmplattformen und Nebennester (Nest-Einsatz) stehen fest
      if (e.plat) { this.updatePlat(e, dt); continue; }
      if (e.hive) { this.updateHive(e, dt); continue; }
      // Kha'ak im Cluster: Platz im Dreieck halten (Spitze in Flugrichtung), nicht feuern
      if (e.cl != null) {
        const c = this.clusters.get(e.cl);
        if (c) {
          const cr = Math.cos(c.ang + Math.PI / 2), sr = Math.sin(c.ang + Math.PI / 2);
          const gx = c.x + e.slotX! * cr - e.slotY! * sr, gy = c.y + e.slotX! * sr + e.slotY! * cr;
          // fest im Verbund: Platz genau halten
          e.vx = c.vx + (gx - e.x) * 12; e.vy = c.vy + (gy - e.y) * 12;
          e.x = clamp(e.x + e.vx * dt, 20, this.WW - 20);
          e.y = clamp(e.y + e.vy * dt, 20, this.WH - 20);
          e.ang = wrapA(turnTo(e.ang, e.slotFlip ? c.ang + Math.PI : c.ang, TURN[e.kind] * 3 * dt));
          continue;
        }
        e.cl = undefined;
      }
      // Kyon-Strahl fertig geladen: trifft sofort entlang der Blickrichtung (Korvette: Fächer aus drei Strahlen)
      if (e.kyT != null) {
        e.kyT -= dt;
        if (e.kyT <= 0) {
          e.kyT = undefined;
          if (e.kind === 'kk') for (let q = -1; q <= 1; q++) this.fireKyon(e, e.ang + q * 0.22, 8);
          else this.fireKyon(e, e.ang, e.kind === 'ka' ? 7 : 8);
        }
      }
      // Abfangjäger: zu lange im Visier oder getroffen → Phasensprung zur Seite
      if (e.kind === 'ka') {
        e.jumpCd = (e.jumpCd ?? 1) - dt;
        const pa = Math.atan2(e.y - this.py, e.x - this.px), pd = Math.hypot(e.x - this.px, e.y - this.py);
        const aimed = pd < this.reach + 40 && Math.abs(wrapA(pa - this.aimA)) < 0.12;
        e.aimedT = aimed ? (e.aimedT ?? 0) + dt : Math.max(0, (e.aimedT ?? 0) - dt);
        if (e.jumpCd <= 0 && (e.jumpReq || e.aimedT > 0.6)) this.phaseJump(e);
      }
      // Korvette: alle 10 s abwechselnd aus einem ihrer zwei Brutkästen ein Vierer-Cluster Späher (höchstens zweimal)
      if (e.kind === 'kk') {
        e.broodT = (e.broodT ?? 3 + this.r() * 3) - dt;
        if (e.broodT <= 0 && (e.brood ?? 0) < 2) {
          e.broodT = 10;
          if (this.broodRoom()) {
            e.brood = (e.brood ?? 0) + 1;
            // Brutöffnungen im Bild: seitlich hinten (Bildanteil ±0,18 quer, 0,16 hinter der Mitte)
            const size = e.r * 3.5, a = e.ang + Math.PI / 2, c = Math.cos(a), sn = Math.sin(a);
            const ox = (e.brood % 2 ? -0.18 : 0.18) * size, oy = 0.16 * size;
            const bx = e.x + ox * c - oy * sn, by = e.y + ox * sn + oy * c;
            this.spawnCluster(4, bx, by);
            this.fx.add({ x: bx, y: by, color: '#c77dff', size: 2, kind: 'ring', max: 0.4 });
          }
        }
      }
      // Piratenträger: Jäger von der Startbahn
      if (e.kind === 'boss' && e.launchT != null) this.carrierLaunch(e, dt);
      // Piratenfrachter (Überfall) fliegen stur zum Tor
      if (e.kind === 'cargo') { this.updateCargo(e, dt); continue; }
      // Nest: steht still; ohne Brutöffnungen feuert der Kern Ringe
      if (e.nest) { this.updateNest(e, dt); continue; }
      // Hegemonie-Jäger: fliegen und feuern nur im Verband ihrer Staffel
      if (e.model === 'heg-j' || e.model === 'heg-b') { this.updateHegJ(e, dt); continue; }
      // Abfangen: wer dem Jäger nahe kommt, kämpft mit ihm; Raketen- und Kanonenboote bleiben stur am Frachter
      const toP = Math.hypot(this.px - e.x, this.py - e.y);
      const ew = this.wardOf(e);
      if (!ew || e.role === 'abfang') e.target = 'p';
      else if (e.kind !== 'kanone' && e.kind !== 'rakete' && e.kind !== 'boss') {
        // Konvoi: die Angreifer bleiben stur an ihrem Frachter, nur ganz nah lassen sie sich ablenken
        // (Jagd auf die Karrak im spielbaren Anfang: nur wer ihnen direkt vor der Nase fliegt, lenkt sie kurz ab)
        if (ew.mortal) e.target = toP < 120 ? 'p' : toP > 300 ? 'f' : e.target;
        else if (e.target === 'f' && toP < (this.mission === 'konvoi' || this.mission === 'station' ? AGGRO * 0.55 : AGGRO) && this.outcome !== 'player') e.target = 'p';
        else if (e.target === 'p' && toP > AGGRO * 2.2) e.target = 'f';
      } else e.target = 'f';
      const onP = e.target === 'p' || !ew;
      // Begleitschiffe ziehen Gegner auf sich: ein fliegendes eigenes Schiff näher als du wird angegriffen
      let foeW: { x: number; y: number; vx: number; vy: number } | null = onP ? this.wingFor(e, toP) : null;
      // Fraktionen gegeneinander: ein näheres Ziel der Hegemonie (Turm oder ungeschützter Rumpf) wird angegriffen
      if (this.foesOn && onP && !isHeg(e)) {
        let hd = foeW ? Math.hypot(foeW.x - e.x, foeW.y - e.y) : toP;
        for (const q of this.enemies) if (isHeg(q) && !(q.kind === 'boss' && q.shielded)) { const d = Math.hypot(q.x - e.x, q.y - e.y) - q.r; if (d < hd) { hd = d; foeW = q; } }
      }
      const tx = foeW ? foeW.x : onP || !ew ? this.px : this.wx(ew), ty = foeW ? foeW.y : onP || !ew ? this.py : this.wy(ew);
      const tvx = foeW ? foeW.vx : onP ? this.pvx : 0, tvy = foeW ? foeW.vy : onP ? this.pvy : this.moving ? this.fVy : 0;
      const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
      // Vorhaltepunkt für die eigenen Bordkanonen
      const lt = d / (SHOT_V[e.kind] ?? 300);
      const aimAt = Math.atan2(ty + tvy * lt - e.y, tx + tvx * lt - e.x);
      const fighter = FIGHTERS.has(e.kind);
      let want: number, sp = s.speed, face = aimAt;
      if (fighter) {
        // Formation: der Führer fliegt geradewegs aufs Ziel, die anderen halten ihren Platz im Keil – bis sie nah dran
        // sind, einer getroffen wird oder die Zeit um ist; dann einzelne Anflüge wie sonst
        const formed = e.form != null ? this.formationStep(e, dt, d, dx, dy, s.speed) : null;
        if (formed) { want = formed.want; sp = formed.sp; face = formed.face; } else {
          // Angriff in Anflügen: anfliegen, Salve abgeben, abdrehen und in einem Bogen weg, dann neuer Anflug.
          // Auf den Jäger greifen höchstens zwei zugleich an – die anderen kreisen solange in Abstand.
          if (e.brk && e.brk > 0) {
            e.brk -= dt;
            want = e.brkA!;
            sp = s.speed * 1.15;
          } else {
            const attackers = onP ? this.enemies.filter((q) => q !== e && q.target === 'p' && FIGHTERS.has(q.kind) && (q.runT ?? 0) > 0).length : 0;
            // je Gruppe höchstens zwei zugleich, insgesamt je nach Stärke deines Schiffs mehr (mehr Gruppen = mehr Druck)
            const mates = onP && e.grp != null ? this.enemies.filter((q) => q !== e && q.grp === e.grp && q.target === 'p' && (q.runT ?? 0) > 0).length : 0;
            // Schwärme greifen breiter an: bis zu fünf aus dem Schwarm zugleich, dazu drei über der Gesamtgrenze
            // Kha'ak-Späher kennen keine Warteschleife: jeder fliegt seine eigenen Anflüge, alle zugleich
            if (e.kind !== 'ks' && onP && (attackers >= this.attackCap + (e.swarm ? 3 : 0) || mates >= (e.swarm ? 6 : 3)) && d < 420) {
              // warten: seitlich um den Jäger kreisen (zählt nicht mehr als Angreifer – sonst blieben alle in der
              // Warteschleife, sobald einmal genug Anflüge begonnen hatten)
              want = Math.atan2(dy, dx) + e.dir * (d < 260 ? 2.1 : 1.4);
              sp = s.speed * 0.8;
              e.runT = 0;
            } else {
              want = aimAt;
              e.runT = (e.runT ?? 0) + dt;
              // Kyon-Jäger: zwei Strahlen je Anflug
              const salvo = e.kind === 'kj' || e.kind === 'ka' ? 3 : 5;
              // Anflug vorbei: Salve abgegeben, zu nah dran oder zu lange
              if ((e.shots ?? 0) >= salvo || d < (onP ? 90 : 50 + 46 * this.fk) || e.runT > 5) {
                e.dir = this.r() < 0.5 ? 1 : -1;
                e.brk = 0.9 + this.r() * 0.8;
                e.brkA = e.ang + e.dir * (0.9 + this.r() * 0.6);
                e.shots = 0;
                e.runT = 0;
              }
            }
          }
          face = want;
        }
      } else {
        let wx: number, wy: number;
        if (e.kind === 'schild' || e.kind === 'xs') {
          // zur Mitte der Verbündeten
          const allies = this.enemies.filter((q) => q !== e && !q.parent && q.kind !== 'schild' && q.kind !== 'xs');
          const mx = allies.length ? allies.reduce((a2, q) => a2 + q.x, 0) / allies.length : fx;
          const my = allies.length ? allies.reduce((a2, q) => a2 + q.y, 0) / allies.length : fy - 200;
          const ddx = mx - e.x, ddy = my - e.y, dd = Math.hypot(ddx, ddy) || 1;
          wx = (ddx / dd) * clamp(dd / 60, 0, 1); wy = (ddy / dd) * clamp(dd / 60, 0, 1);
          // Abstand zum Jäger halten
          if (toP < 120) { wx -= (this.px - e.x) / toP; wy -= (this.py - e.y) / toP; }
          face = Math.atan2(wy, wx);
        } else {
          // Kanonen-, Raketenboote, Xenon M und Boss: Abstand halten, langsam kreisen, Bug zum Ziel drehen
          // große Schiffe halten Abstand um ihren Rumpf herum
          // schwere Schiffe halten Abstand am Rand ihrer Waffenreichweite (dazu der halbe Frachter, wenn er das Ziel ist)
          const keep = this.standoff(e) + (onP ? 0 : 46 * this.fk);
          const radial = clamp((d - keep) / 60, -1, 1);
          // Großkampfschiffe (mindestens doppelte Grundgröße, z. B. Xenon K, Piratenträger) kreisen nicht, sondern halten
          // ihre Stellung und gleiten nur wenig seitwärts; kleinere Bosse umkreisen ihr Ziel wie bisher
          const capital = e.kind === 'boss' && e.r >= s.r * 2;
          const side = capital ? (Math.abs(radial) < 0.5 ? 0.12 : 0) : Math.abs(radial) < 0.5 ? 0.45 : 0.15;
          wx = (dx / d) * radial + (-dy / d) * e.dir * side;
          wy = (dy / d) * radial + (dx / d) * e.dir * side;
          if (e.kind === 'boss' && !capital) face = Math.atan2(e.vy, e.vx);
          else if (capital) {
            // nur drehen, wenn es wirklich auf ein Ziel zufliegt (mit Spielraum, damit es nicht hin und her pendelt);
            // in Stellung behält es seinen Kurs – die Türme schwenken selbst
            if (d > keep * 1.4) e.appr = true;
            else if (d < keep * 1.1) e.appr = false;
            face = e.appr ? aimAt : e.ang;
          }
          // Korvette und Fregatte der Hegemonie: Bug zum Ziel (dort sitzen die festen Bugwaffen)
          if (e.model === 'heg-f' || e.model === 'heg-k') face = aimAt;
        }
        const wl = Math.hypot(wx, wy);
        want = Math.atan2(wy, wx);
        sp = s.speed * clamp(wl, 0, 1) * (e.model === 'heg-k' ? HEG_K_SPEED : e.model === 'heg-f' ? HEG_F_SPEED : 1);
      }
      if (e.hold) sp = 0;
      // zerschossener Antrieb: langsamer, dreht schlecht; ohne Triebwerke treibt das Schiff nur noch
      const drive = e.cap ? this.capDrive(e) : 1;
      sp *= drive;
      if (e.elite === 'gepanzert') sp *= 0.7;
      else if (e.elite === 'flink') sp *= 1.25;
      // Wracks: Jäger und Boote biegen ab, statt hineinzufliegen
      if (this.cover.length && e.kind !== 'boss') { const dv = steerAround(this.cover, e.x, e.y, want, 70 + e.r * 3); if (dv) { want += dv; if (fighter) face = want; } }
      // am Kartenrand umkehren
      if (e.x < 60 || e.x > this.WW - 60 || e.y < 60 || e.y > this.WH - 60) {
        want = Math.atan2(clamp(e.y, 200, this.WH - 200) - e.y, clamp(e.x, 200, this.WW - 200) - e.x);
        if (fighter) face = want;
      }
      // große Schiffe drehen langsamer (Xenon K etwa wie der Raptor, gut 4° je Sekunde)
      const turnK = e.kind === 'boss' ? 1 / Math.max(1, (e.r / s.r) * 0.5) : 1;
      e.ang = wrapA(turnTo(e.ang, face, TURN[e.kind] * turnK * drive * (e.elite === 'flink' ? 1.4 : 1) * dt));
      // Jäger fliegen dorthin, wohin ihre Nase zeigt; die schweren Schiffe können seitlich versetzen
      const mvA = fighter ? e.ang : want;
      const k = Math.min(1, dt * (fighter ? 3 : 2));
      e.vx += (Math.cos(mvA) * sp - e.vx) * k;
      e.vy += (Math.sin(mvA) * sp - e.vy) * k;
      e.x = clamp(e.x + e.vx * dt, 20, this.WW - 20);
      e.y = clamp(e.y + e.vy * dt, 20, this.WH - 20);
      // Bordkanonen: nur wenn das Ziel genau vor dem Bug liegt
      e.cd -= dt;
      const off = Math.abs(wrapA(aimAt - e.ang));
      const range = this.gunRange(e);
      const cone = e.kind === 'kanone' ? 0.3 : e.kind === 'rakete' ? 0.6 : e.kind === 'kk' ? 0.35 : e.kind === 'ks' ? 0.35 : 0.16;
      // Jäger feuern nur im Anflug, nicht beim Abdrehen
      const breaking = fighter && !!e.brk && e.brk > 0;
      if (e.kind === 'rakete') this.rocketBoat(e, dt, !breaking && d < range && off < cone, onP);
      // vereinzelte Lenkraketen (Jäger, Kanonenboote, Xenon M und P) – nicht aus Schwärmen und nicht bei den Kha'ak
      const sm = SIDE_MSL[e.kind];
      if (sm && !e.swarm && this.side !== 'khaak') {
        e.mslCd = (e.mslCd ?? sm.cd * (0.4 + this.r() * 0.6)) - dt;
        if (e.mslCd <= 0 && !breaking && d < 520 && off < 0.5) {
          e.mslCd = sm.cd * (0.8 + this.r() * 0.4);
          for (let q = 0; q < sm.n; q++) this.launchEMissile(e, e.ang + (q - (sm.n - 1) / 2) * 0.3, false);
        }
      }
      if (e.model === 'heg-f' || e.model === 'heg-k') this.hegBow(e, dt, aimAt, d);
      if (e.kind !== 'rakete' && e.cd <= 0 && !breaking && e.kyT == null && d < range && (e.kind === 'boss' || off < cone)) {
        const a = e.ang + (this.r() - 0.5) * (fighter ? 0.14 : 0.06);
        if (e.kind === 'jaeger') { e.cd = 0.3; e.shots = (e.shots ?? 0) + 1; this.enemyShot(e, a, 300, 6, '#ffb070'); }
        else if (e.kind === 'kanone') { e.cd = 1.6; for (let q = 0; q < 3; q++) this.enemyShot(e, a + (q - 1) * 0.08, 240, 8, '#ffd27a'); }
        else if (e.kind === 'n') { e.cd = 0.26; e.shots = (e.shots ?? 0) + 1; this.enemyShot(e, a, 340, 4, '#ff5c6c'); }
        else if (e.kind === 'm') { e.cd = 0.8; e.shots = (e.shots ?? 0) + 1; this.enemyShot(e, a, 430, 11, '#ff3b4a', 3); }
        // Späher: kurzer Kyon-Puls (trifft sofort, etwas Streuung) – schwächer je Treffer als ein Geschoss, weil er nicht
        // ausweichbar ist
        else if (e.kind === 'ks') { e.cd = 0.4; e.shots = (e.shots ?? 0) + 1; this.fireKyon(e, aimAt + (this.r() - 0.5) * 0.12, 1.1, this.gunRange(e), undefined, '#e2b8ff', undefined, true); }
        // Kyon: erst laden (dünne Ziellinie), dann trifft der Strahl
        else if (e.kind === 'kj' || e.kind === 'ka') { e.cd = e.kind === 'ka' ? 0.6 : 0.75; e.shots = (e.shots ?? 0) + 1; e.kyT = 0.35; }
        else if (e.kind === 'kk') { e.cd = 2.6; e.kyT = 0.6; }
        else if (e.kind === 'boss') {
          e.cd = 2.6;
          // erst ohne Türme feuert der Kern: Fächer bzw. Ring (Korvette und Fregatte der Hegemonie haben dafür Bugwaffen)
          // (zerlegbare Schiffe: ohne Geschütze oder mit offenem Reaktor)
          if (!e.shielded && e.model !== 'heg-f' && e.model !== 'heg-k' && (!e.cap || e.cap.coreOpen || !this.enemies.some((q) => q.parent === e && !q.sys))) {
            if (e.model === 'heg') {
              // Hegemonie-Zerstörer ohne Türme: gezielter Fächer aus dem Bug
              for (let q = 0; q < 5; q++) this.enemyShot(e, aimAt + (q - 2) * 0.12, 300, 9, '#ffd27a', 2.6);
            } else if (this.side === 'khaak') {
              // Brutschiff-Kern: Ring aus Kyon-Strahlen, leicht versetzt
              const o = this.r() * Math.PI;
              for (let q = 0; q < 8; q++) this.fireKyon(e, o + (q / 8) * Math.PI * 2, 10, KYON_LEN + 200);
            } else {
              const n = this.side === 'pirate' ? 5 : 10;
              for (let q = 0; q < n; q++) this.enemyShot(e, this.side === 'pirate' ? aimAt + (q - 2) * 0.16 : (q / n) * Math.PI * 2, 240, 9, this.side === 'pirate' ? '#ffd27a' : '#ff3b4a', 2.5);
            }
          }
        } else e.cd = 0.7;
      }
    }
    this.updateCapitals(dt);
    this.separateEnemies(dt);
    // gegnerische Raketen
    for (const m of this.eMissiles) {
      const mw = m.target === 'f' ? this.wardOf(m) : null;
      const tx = mw ? this.wx(mw) : this.px, ty = mw ? this.wy(mw) : this.py;
      if (m.torp) { this.updateTorpedo(m, tx, ty, mw, dt); continue; }
      const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy) || 1;
      const acc = m.small ? 300 : 220, vmax = m.small ? 195 : 150;
      m.vx += (dx / d) * acc * dt;
      m.vy += (dy / d) * acc * dt;
      const v = Math.hypot(m.vx, m.vy);
      if (v > vmax) { m.vx *= vmax / v; m.vy *= vmax / v; }
      if (this.cover.length) {
        const dv = steerAround(this.cover, m.x, m.y, Math.atan2(m.vy, m.vx), 110);
        if (dv) { const v0 = Math.hypot(m.vx, m.vy), a0 = Math.atan2(m.vy, m.vx) + clamp(dv, -1, 1) * 4 * dt; m.vx = Math.cos(a0) * v0; m.vy = Math.sin(a0) * v0; }
      }
      if (this.anomaly) { const [ax, ay] = anomalyPull(this.anomaly, m.x, m.y, 2.2); m.vx += ax * dt; m.vy += ay * dt; }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.life -= dt;
      if (this.cover.length && wreckAt(this.cover, m.x, m.y)) { m.life = 0; this.explode(m.x, m.y, '#ff8a5c', 0.4, false); continue; }
      if (Math.random() < 0.6) this.fx.add({ x: m.x, y: m.y, color: '#ff8a5c', size: m.small ? 0.9 : 1.2, max: m.small ? 0.22 : 0.3 });
      const hw = this.wardAt(m.x, m.y, 2), boom = m.small ? 0.35 : 0.6;
      if (hw) { this.hitWard(hw, m.dmg * this.enemyDmg * this.fScale, m.x, m.y); m.life = 0; this.explode(m.x, m.y, '#ff8a5c', boom, false); }
      else if (this.onHull(m.x, m.y, 2)) { this.damagePlayer(m.dmg * this.enemyDmg, 1, [m.x, m.y]); m.life = 0; this.explode(m.x, m.y, '#ff8a5c', boom, false); }
    }
    this.eMissiles = this.eMissiles.filter((m) => m.life > 0 && m.hp > 0);
    this.missileWarning(dt);
  }

  /** Gegnerische Lenkrakete starten (leicht: aus der Salve eines Raketenboots) */
  private launchEMissile(e: Enemy, a: number, small: boolean): void {
    const v = small ? 150 : 90;
    this.eMissiles.push({ x: e.x + Math.cos(a) * e.r * 0.8, y: e.y + Math.sin(a) * e.r * 0.8, vx: Math.cos(a) * v, vy: Math.sin(a) * v, hp: small ? 2 : 6, life: small ? 6 : 7, target: e.target, wd: e.wd, dmg: small ? RB_DMG : 18, small });
    this.fx.burst(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r, '#ffb070', 3, 60, 1, 'spark', 0.2);
  }

  /** Raketenboote, die zugleich auf Schutzziele zielen oder feuern dürfen (je nach Stufe 2–4, große Kämpfe einer mehr) */
  private get bomberCap(): number { return Math.min(4, 2 + Math.floor((this.level - 1) / 2)) + (this.big > 1 ? 1 : 0); }

  /**
   * Raketenboot: laufende Salve abgeben; sonst bei freiem Schussfeld zielen (sichtbare Ziellinie) und nach der Zielzeit
   * eine Salve auslösen. Treffer stören die Zielerfassung; auf Schutzziele zielen nur bomberCap Boote zugleich.
   */
  private rocketBoat(e: Enemy, dt: number, can: boolean, onP: boolean): void {
    e.jam = Math.max(0, (e.jam ?? 0) - dt);
    if (e.mslQ) {
      e.mslT = (e.mslT ?? 0) - dt;
      if (e.mslT <= 0) {
        e.mslQ--;
        e.mslT = 0.11;
        // Fächer: abwechselnd links und rechts vom Bug
        const k = RB_SALVO - 1 - e.mslQ, side = (k % 2 ? 1 : -1) * (0.12 + Math.floor(k / 2) * 0.12);
        this.launchEMissile(e, e.ang + side, true);
        if (!e.mslQ) e.mslQ = undefined;
      }
      return;
    }
    if (!can || e.cd > 0) { if (!can && e.lockT != null) e.lockT = Math.max(0, e.lockT - dt * 2) || undefined; return; }
    if (!onP && e.lockT == null && this.enemies.filter((q) => q !== e && q.target === 'f' && (q.lockT != null || q.mslQ)).length >= this.bomberCap) return;
    // gestört: die Erfassung fällt langsam zurück
    e.lockT = e.jam > 0 ? Math.max(0, (e.lockT ?? 0) - dt * 0.5) : (e.lockT ?? 0) + dt;
    if (e.lockT >= (onP ? RB_LOCK_P : RB_LOCK)) { e.lockT = undefined; e.mslQ = RB_SALVO; e.mslT = 0; e.cd = RB_CD; }
  }

  /** Raketen im Anflug auf dich: Warnton, schneller je näher (die Anzeige zeichnet drawMissileWarn) */
  private warnT = 0;
  private missileThreats(): EMissile[] {
    return this.eMissiles.filter((m) => {
      if (m.target === 'f' && this.wardOf(m)) return false;
      const dx = this.px - m.x, dy = this.py - m.y, d = Math.hypot(dx, dy);
      return d < MSL_WARN_R && dx * m.vx + dy * m.vy > 0;
    });
  }
  private missileWarning(dt: number): void {
    this.warnT -= dt;
    if (this.outcome === 'player') return;
    const th = this.missileThreats();
    if (!th.length || this.warnT > 0) return;
    const d = Math.min(...th.map((m) => Math.hypot(this.px - m.x, this.py - m.y)));
    this.warnT = 0.18 + (d / MSL_WARN_R) * 0.55;
    sfx.missileWarn();
  }

  /**
   * Kyon-Strahl: trifft sofort alles auf der Linie (Jäger, Frachter); gegen Schilde ×1,5 – Kha'ak brennen Schilde
   * schnell durch, die Hülle hält länger
   */
  private fireKyon(e: Enemy, a: number, dmg: number, len = KYON_LEN, start: [number, number] = [e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r], color = '#b45cff', vsShield = KYON_SHIELD, pulse = false): void {
    const cx = Math.cos(a), cy = Math.sin(a);
    const [x0, y0] = start;
    // Wrack im Weg: der Strahl endet dort (dahinter ist man sicher)
    const lim = this.coverStop(x0, y0, a, len) ?? len;
    const dist = (x: number, y: number): number => {
      const t = clamp((x - x0) * cx + (y - y0) * cy, 0, lim);
      return Math.hypot(x0 + cx * t - x, y0 + cy * t - y);
    };
    let end = lim;
    const kyonAt = this.beamOnHull(dist, 2);
    if (kyonAt) {
      this.damagePlayer(dmg * this.enemyDmg, vsShield, kyonAt);
      end = Math.min(end, (this.px - x0) * cx + (this.py - y0) * cy);
    }
    for (const w of this.wards) {
      if (w.dead || !this.beamOnWard(w, dist)) continue;
      const wx = this.wx(w), wy = this.wy(w), t = Math.max(0, (wx - x0) * cx + (wy - y0) * cy);
      this.hitWard(w, dmg * this.enemyDmg * this.fScale, x0 + cx * t, y0 + cy * t);
      end = Math.min(end, t);
    }
    // Puls (Späher): kurz und dünn, nur jeder dritte hörbar – sonst überdeckt der Schwarm alles
    this.rails.push({ x1: x0, y1: y0, x2: x0 + cx * end, y2: y0 + cy * end, t: pulse ? 0.12 : 0.22, max: pulse ? 0.12 : undefined, color });
    if (this.onScreen(e.x, e.y) && (!pulse || this.r() < 0.33)) sfx.kyon(this.panAt(e.x));
  }

  /** Phasensprung des Abfangjägers: 90–140 px quer zur Schusslinie des Jägers versetzen */
  private phaseJump(e: Enemy): void {
    const pa = Math.atan2(e.y - this.py, e.x - this.px) + (this.r() < 0.5 ? 1 : -1) * Math.PI / 2;
    const jd = 90 + this.r() * 50;
    this.fx.burst(e.x, e.y, '#d08cff', 10, 120, 1, 'spark', 0.3);
    e.x = clamp(e.x + Math.cos(pa) * jd, 30, this.WW - 30);
    e.y = clamp(e.y + Math.sin(pa) * jd, 30, this.WH - 30);
    this.fx.add({ x: e.x, y: e.y, color: '#d08cff', size: 3, kind: 'ring', max: 0.35 });
    e.jumpCd = 3.5; e.aimedT = 0; e.jumpReq = false;
    sfx.phase(this.panAt(e.x));
  }

  /**
   * Schaden je Treffer des Kettenblitzes gegen S-Schiffe: fester Wert – ein Späher der Stufe 1 (Hülle und Schild) in
   * der Grundausrüstung. Er wächst wie alle Waffen mit Ausrüstungsstufe, Schadens-Mods und -Karten, nicht mit der
   * Schwierigkeitsstufe (auf höheren Stufen braucht ein Späher dann mehr als einen Treffer)
   */
  private get swarmDmg(): number {
    const s = enemyStats('ks', 1, {});
    return (s.hp + s.sh) * 1.02 * (this.baseDmg / 6);
  }
  private get chainGun(): boolean { return !!WEAPONS[this.wpnId as WeaponId]?.chain; }

  /**
   * Kettenblitz: trifft das Ziel vor dem Bug (Hauptziel, sonst das nächste im Kegel) und springt von dort zum jeweils
   * nächsten noch nicht getroffenen Gegner in Sprungweite. Gegen S-Schiffe genau ein Späher je Treffer, gegen M kaum ein
   * Drittel, gegen Türme und Großkampfschiffe ein Zehntel.
   */
  private fireChain(ox: number, oy: number, a0: number): void {
    const emp = !!WEAPONS[this.wpnId as WeaponId]?.emp;
    const range = this.wpn.range, hop = (emp ? EMP_HOP : ZAP_HOP) * (1 + 0.15 * this.c('zap'));
    const jumps = (emp ? EMP_JUMPS : ZAP_JUMPS) + this.ship.x4.weapons + 2 * this.c('zap');
    const ok = (e: Enemy) => !(e.kind === 'boss' && e.shielded);
    let cur: Enemy | null = this.lock?.e && ok(this.lock.e) && Math.hypot(this.lock.e.x - ox, this.lock.e.y - oy) < range + this.lock.e.r ? this.lock.e : null;
    if (!cur) {
      let bd = Infinity;
      for (const e of this.enemies) {
        if (!ok(e)) continue;
        const d = Math.hypot(e.x - ox, e.y - oy), off = Math.abs(wrapA(Math.atan2(e.y - oy, e.x - ox) - a0));
        if (d > range + e.r || off > ZAP_CONE || (this.cover.length && coverHit(this.cover, ox, oy, e.x, e.y) != null)) continue;
        const sc = d * (1 + off * 2);
        if (sc < bd) { bd = sc; cur = e; }
      }
    }
    const paths: [number, number][][] = [], hits: [number, number][] = [];
    this.logSrc = 'gun';
    this.logShot();
    if (!cur) {
      // ins Leere: kurzer, zuckender Blitz
      const ex = ox + Math.cos(a0) * range * 0.45, ey = oy + Math.sin(a0) * range * 0.45;
      paths.push(jagged([ox, oy], [ex, ey], range * 0.12, 4));
    } else {
      const hit = new Set<Enemy>();
      let from: [number, number] = [ox, oy];
      const dmg = this.swarmDmg;
      for (let k = 0; cur && k <= jumps; k++) {
        const to: [number, number] = [cur.x, cur.y];
        paths.push(jagged(from, to, Math.min(60, Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.22), 4));
        hit.add(cur);
        const cls = cur.parent || cur.nest || cur.plat || cur.hive ? 'L' : ECLASS[cur.kind];
        this.logHit();
        hits.push(to);
        this.fx.burst(to[0], to[1], emp ? '#c8fff6' : '#d8ecff', 3, 140, 1.1, 'spark', 0.2);
        if (emp) this.empHit(cur, cls);
        else this.damageEnemy(cur, dmg * SWARM_K[cls], 0, 0);
        from = to;
        let next: Enemy | null = null, nd = Infinity;
        for (const e of this.enemies) {
          if (hit.has(e) || !ok(e)) continue;
          const d = Math.hypot(e.x - to[0], e.y - to[1]) - e.r;
          if (d < hop && d < nd && (!this.cover.length || coverHit(this.cover, to[0], to[1], e.x, e.y) == null)) { nd = d; next = e; }
        }
        cur = next;
      }
    }
    // Nebenfaden je Abschnitt (eigener Zickzack, dünner) und hier und da eine kurze Verästelung
    const fil = paths.map((p) => jagged(p[0], p[p.length - 1], Math.min(40, Math.hypot(p[p.length - 1][0] - p[0][0], p[p.length - 1][1] - p[0][1]) * 0.16), 4));
    const forks: [number, number][][] = [];
    for (const p of paths) for (let i = 2; i < p.length - 2; i += 3) {
      if (Math.random() > 0.35) continue;
      const [x, y] = p[i], a = Math.random() * Math.PI * 2, l = 12 + Math.random() * 22;
      forks.push(jagged([x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l], l * 0.4, 2));
    }
    this.zaps.push({ paths, fil, forks, hits, t: 0.22, max: 0.22, emp });
    this.flares.push({ x: ox, y: oy, r: 120, color: '#9fc8ff', t: 0, max: 0.2 });
    sfx.zap(emp ? 0.2 : 1, this.panAt(ox));
  }

  /**
   * Störblitz-Treffer: S- und M-Schiffe sind EMP_STUN Sekunden lahmgelegt (ein Späher-Cluster zerfällt); L-Schiffe und
   * Strukturen verlieren je Treffer einen Teil ihres Schilds, der so lange nicht nachlädt
   */
  private empHit(e: Enemy, cls: 'S' | 'M' | 'L'): void {
    if (cls === 'L') {
      e.sh = Math.max(0, e.sh - e.shMax * EMP_SHIELD);
      e.shT = 0; e.shFlash = 0.35;
      // ionisiert: nimmt eine Weile mehr Schaden (verlängert sich mit jedem Treffer)
      e.ion = EMP_STUN;
      return;
    }
    // Überladung: schon gelähmt – die Bordelektrik brennt durch, geringer Schaden (der Aufschlag für gelähmte Ziele ist
    // herausgerechnet: ein Späher der Stufe 1 in der Grundausrüstung fällt nach genau vier solchen Treffern)
    if (e.stun && e.stun > 0) {
      this.damageEnemy(e, (this.swarmDmg * EMP_OVERLOAD * SWARM_K[cls]) / EMP_VULN, 0, 0);
      this.fx.burst(e.x, e.y, '#d8fff8', 4, 110, 1.2, 'spark', 0.25);
      // verlängert die Lähmung nicht und hinterlässt keine neue Wolke – sonst ließe sich ein Ziel dauerhaft lahmhalten
      return;
    }
    // gerade erst aus einer Lähmung erwacht: abgeschirmt – kein Stoß, keine Lähmung, keine Wolke
    if (e.stunLock && e.stunLock > 0) { this.fx.burst(e.x, e.y, '#a8f4ff', 3, 70, 1, 'spark', 0.2); return; }
    this.stunEnemy(e);
    // Ionenstoß: vom eigenen Schiff weg, nur im Nahbereich (Sicherheitsblase) – je näher, desto kräftiger; weiter
    // entfernte Ziele bleiben stehen, wo sie sind (in Reichweite der Türme). Die Lähmung bremst ihn binnen 1 s ab
    const dx = e.x - this.px, dy = e.y - this.py, d = Math.hypot(dx, dy) || 1, kn = EMP_KNOCK * clamp((EMP_BUBBLE - d) / 250, 0, 1);
    e.vx = (dx / d) * kn; e.vy = (dy / d) * kn;
    // Ionenwolke am Einschlag (höchstens 16 zugleich, die älteste weicht)
    this.ions.push({ x: e.x, y: e.y, t: ION_T, seed: Math.random() * 10 });
    if (this.ions.length > 16) this.ions.shift();
  }

  /** S- oder M-Schiff lahmlegen (Störblitz, Ionenwolke) */
  private stunEnemy(e: Enemy, t = EMP_STUN): void {
    if (e.stunLock && e.stunLock > 0) return;
    if (!e.stun || e.stun <= 0) { e.stunSpin = (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 2.5); e.flash = 0.08; }
    e.stun = Math.max(e.stun ?? 0, t);
    if (e.cl != null) this.breakCluster(e.cl);
  }

  /** Ionenwolken: verblassen; S- und M-Schiffe darin sind gelähmt (Neuankömmlinge voll, wer drin bleibt, mindestens kurz) */
  private updateIons(dt: number): void {
    if (!this.ions.length) return;
    for (const c of this.ions) c.t -= dt;
    this.ions = this.ions.filter((c) => c.t > 0);
    for (const e of this.enemies) {
      if (e.parent || e.nest || e.plat || e.hive || e.boje || e.kind === 'boss' || ECLASS[e.kind] === 'L') continue;
      const c = this.ions.find((q) => Math.hypot(q.x - e.x, q.y - e.y) < ION_R * Math.min(1, q.t / 0.5) + e.r);
      if (!c) continue;
      if (!e.stun || e.stun <= 0) this.stunEnemy(e);
      else e.stun = Math.max(e.stun, 0.3);
    }
  }

  /** Ionenwolken zeichnen: türkiser, wabernder Schleier mit feinen Funken (k: Stärke, im Nebel schwächer) */
  private drawIons(ctx: CanvasRenderingContext2D, k = 1): void {
    if (!this.ions.length || this.glShots) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const c of this.ions) {
      const life = Math.min(1, c.t / 0.5) * Math.min(1, (ION_T - c.t) / 0.15 + 0.3), tt = this.time + c.seed;
      for (let j = 0; j < 3; j++) {
        const ox = Math.sin(tt * (0.9 + j * 0.4) + j * 2) * ION_R * 0.25, oy = Math.cos(tt * (0.7 + j * 0.5) + j) * ION_R * 0.25;
        const r = ION_R * (0.75 + 0.2 * Math.sin(tt * 1.3 + j));
        const g = ctx.createRadialGradient(c.x + ox, c.y + oy, 0, c.x + ox, c.y + oy, r);
        g.addColorStop(0, `rgba(120,255,240,${(0.13 * life * k).toFixed(3)})`);
        g.addColorStop(0.6, `rgba(60,200,220,${(0.06 * life * k).toFixed(3)})`);
        g.addColorStop(1, 'rgba(40,160,200,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(c.x + ox, c.y + oy, r, 0, Math.PI * 2); ctx.fill();
      }
      // feine Entladungsfunken im Schleier
      if (Math.random() < 0.25 * life) {
        const a = Math.random() * Math.PI * 2, r0 = Math.random() * ION_R * 0.7;
        ctx.strokeStyle = `rgba(210,255,250,${(0.7 * life * k).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(c.x + Math.cos(a) * r0, c.y + Math.sin(a) * r0);
        ctx.lineTo(c.x + Math.cos(a + 0.4) * (r0 + 10), c.y + Math.sin(a + 0.4) * (r0 + 10)); ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Kettenblitze zeichnen: weiter blauer Schein, heller Kern, weißer Faden (k: Stärke, im Nebel schwächer) */
  private drawZaps(ctx: CanvasRenderingContext2D, k = 1): void {
    if (!this.zaps.length || this.glShots) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const stroke = (list: [number, number][][]) => {
      ctx.beginPath();
      for (const p of list) { ctx.moveTo(p[0][0], p[0][1]); for (const q of p) ctx.lineTo(q[0], q[1]); }
      ctx.stroke();
    };
    const lw = (w: number) => Math.max(w, (w * 0.55) / this.zoom);
    const halo = glowSprite('#8fb4ff');
    for (const z of this.zaps) {
      // flackert: jede Entladung pulsiert zwei-, dreimal, bevor sie erlischt
      const u = z.t / z.max, flick = 0.7 + 0.3 * Math.abs(Math.sin(u * 19));
      const a = u ** 0.6 * k * flick;
      // Tiefe in Schichten: weiter, sehr blasser Schein – kühler Mantel – heller Kern – weißer Faden
      // Störblitz: kälter, ins Türkise (Ionenentladung), sonst gleich aufgebaut
      const layers = z.emp
        ? [[11, '40,170,190', 0.1], [5.5, '90,230,240', 0.28], [2.4, '190,255,250', 0.7], [0.9, '255,255,255', 1]] as const
        : [[11, '60,90,230', 0.1], [5.5, '110,160,255', 0.28], [2.4, '185,220,255', 0.7], [0.9, '255,255,255', 1]] as const;
      for (const [w, col, al] of layers) {
        ctx.globalAlpha = Math.min(1, a * al);
        ctx.strokeStyle = `rgb(${col})`;
        ctx.lineWidth = lw(w);
        stroke(z.paths);
      }
      // Nebenfaden und Verästelungen: dünn, etwas violetter, schneller verblasst
      ctx.globalAlpha = Math.min(1, a * a * 0.55);
      ctx.strokeStyle = 'rgb(170,175,255)';
      ctx.lineWidth = lw(1.1);
      stroke(z.fil);
      ctx.globalAlpha = Math.min(1, a * a * 0.7);
      ctx.strokeStyle = 'rgb(210,225,255)';
      ctx.lineWidth = lw(0.8);
      stroke(z.forks);
      // Einschläge: kurzer, heller Lichtpunkt
      if (halo) {
        for (const [x, y] of z.hits) {
          const r = 16 + 10 * u;
          ctx.globalAlpha = Math.min(1, a * 0.8);
          ctx.drawImage(halo, x - r, y - r, r * 2, r * 2);
        }
      }
    }
    ctx.restore();
  }

  /**
   * Annäherungszünder der eigenen Flakgranate: zündet dicht an einem Gegner oder einer feindlichen Rakete – und sonst im
   * Moment des geringsten Abstands, wenn sie an einem Gegner innerhalb gut der halben Wolkenweite vorbeifliegt
   */
  private pflakFuse(b: Bullet): boolean {
    const { x, y } = b;
    let near = Infinity;
    for (const m of this.eMissiles) near = Math.min(near, Math.hypot(m.x - x, m.y - y) - 6);
    for (const e of this.enemies) if (!(e.kind === 'boss' && e.shielded) && !e.parent) near = Math.min(near, Math.hypot(e.x - x, e.y - y) - e.r);
    if (near < PFLAK_FUSE) return true;
    const passing = b.near != null && b.near < PFLAK_R * 0.55 && near > b.near + 0.5;
    b.near = Math.min(b.near ?? Infinity, near);
    return passing;
  }

  /**
   * Eigene Flakgranate zerplatzt: Sprengwolke, die alles im Umkreis trifft (zum Rand hin schwächer). Gegen S-Schiffe gut
   * die Hälfte eines Spähers je Wolke, gegen größere Ziele nach Klasse weniger; feindliche Raketen vergehen.
   */
  private pflakBurst(b: Bullet): void {
    const { x, y } = b;
    flakCloud(this.fx, x, y, PFLAK_R);
    this.flares.push({ x, y, r: 120, color: '#ffa04a', t: 0, max: 0.3 });
    const fall = (d: number) => Math.max(0, 1 - 0.6 * (d / PFLAK_R));
    // Flak: dieselbe Grundlage wie der Kettenblitz, aber mit dem Turmschaden (Ausrüstung, Turm-Mods und -Karten)
    const s = this.swarmDmg * 0.7 * (this.tDmg / this.baseDmg);
    this.logSrc = b.src ?? 'tm';
    for (const e of [...this.enemies]) {
      if (e.kind === 'boss' && e.shielded) continue;
      const d = Math.hypot(e.x - x, e.y - y) - e.r;
      if (d > PFLAK_R) continue;
      const cls = e.parent || e.nest || e.plat || e.hive ? 'L' : ECLASS[e.kind];
      this.logHit();
      this.damageEnemy(e, s * FLAK_K[cls] * fall(Math.max(0, d)), 0.3);
    }
    for (const m of this.eMissiles) if (Math.hypot(m.x - x, m.y - y) < PFLAK_R) { m.hp = 0; this.explode(m.x, m.y, '#ff8a5c', 0.5, false); }
    this.eMissiles = this.eMissiles.filter((m) => m.hp > 0);
  }

  /** Flak zündet, wenn sie einem Ziel nahe kommt: deinem Schiff, einem Begleiter oder einem Schutzziel */
  private flakFuse(x: number, y: number): boolean {
    if (this.outcome !== 'player' && this.gapOr(x, y, this.ship.r) < FLAK_FUSE) return true;
    if (this.wings.some((w) => (w.state === 'fly' || w.state === 'home') && Math.hypot(w.x - x, w.y - y) < FLAK_FUSE + w.def.size * 0.4)) return true;
    return !!this.wardAt(x, y, FLAK_FUSE);
  }

  /** Flakgranate zerplatzt: kleine Sprengwolke mit Splittern, Schaden im Umkreis (zum Rand hin schwächer) */
  private flakBurst(b: Bullet): void {
    const { x, y } = b;
    this.fx.add({ x, y, color: '#fff0c8', size: 14, max: 0.08 });
    this.fx.add({ x, y, color: '#ff8a2a', size: FLAK_FX * 0.75, kind: 'fire', max: 0.42 });
    for (let k = 0; k < 2; k++) {
      const a = Math.random() * Math.PI * 2, d = FLAK_FX * 0.25;
      this.fx.add({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, color: '#ffb24a', size: FLAK_FX * 0.4, kind: 'fire', max: 0.3 });
    }
    this.fx.add({ x, y, color: '#ffb070', size: FLAK_FX * 0.5, kind: 'ring', max: 0.3 });
    this.fx.burst(x, y, '#ffcf80', 10, 320, 1.2, 'spark', 0.35);
    // dunkle Sprengwolke, die noch einen Moment stehen bleibt
    this.fx.add({ x, y, color: '#2e2925', size: FLAK_FX * 1.0, kind: 'smoke', solid: true, max: 1.5, drag: 0.7 });
    this.flares.push({ x, y, r: 150, color: '#ffa04a', t: 0, max: 0.35 });
    if (this.onScreen(x, y)) sfx.hit(this.panAt(x));
    const fall = (d: number) => Math.max(0, 1 - 0.75 * (d / FLAK_R));
    if (this.outcome !== 'player') {
      const g = this.gapOr(x, y, this.ship.r);
      if (g < FLAK_R) this.damagePlayer(b.dmg * fall(g), 1, this.ship.aspect ? undefined : [x, y], 0.5);
    }
    for (const w of [...this.wings]) if ((w.state === 'fly' || w.state === 'home') && Math.hypot(w.x - x, w.y - y) < FLAK_R + w.def.size * 0.4) this.damageWing(w, b.dmg * 0.7, x, y);
    const hw = this.wardAt(x, y, FLAK_R * 0.5);
    if (hw) this.hitWard(hw, b.dmg * this.fScale * 0.6, x, y);
  }

  /** Ziel des XL-Drillingsturms: nächstes Ziel in Reichweite ab Klasse M (Frachter, Stationen, Schiffe) – Jäger nicht */
  private xlTarget(e: Enemy, range: number): HegTarget | null {
    let best: HegTarget | null = null;
    for (const t of this.hegTargets(e, range)) if (t.cls !== 'S' && (!best || t.d < best.d)) best = t;
    return best;
  }

  /** Ziel der L-Zwillingskanone: vorrangig Klasse M, dann L/XL (auch Frachter, Stationen), Jäger nur ohne anderes Ziel */
  private lgTarget(e: Enemy, range: number): HegTarget | null {
    const rank = { M: 0, L: 1, XL: 1, S: 2 } as const;
    let best: HegTarget | null = null;
    for (const t of this.hegTargets(e, range)) if (!best || rank[t.cls] < rank[best.cls] || (rank[t.cls] === rank[best.cls] && t.d < best.d)) best = t;
    return best;
  }

  /**
   * XL-Drillingsturm: lädt gemeinsam (XL_RELOAD s), dreht langsam auf das Ziel (mit Vorhalt), richtet sich XL_LOCK s fest aus
   * (Ziellinie als Ankündigung) und feuert Rohr 1 – 2 – 3 im Abstand XL_GAP entlang dieser Richtung
   */
  private fireXl(e: Enemy, range: number, dt: number): void {
    const p = e.parent!;
    e.aimA ??= p.ang; e.xlFlash ??= [0, 0, 0]; e.xlCharge ??= 0; e.xlFired ??= 0;
    for (let i = 0; i < 3; i++) e.xlFlash[i] = Math.max(0, e.xlFlash[i] - dt);
    // Salve läuft
    if (e.xlT != null) {
      e.xlT += dt;
      while (e.xlFired < 3 && e.xlT >= e.xlFired * XL_GAP) { this.xlShot(e, e.xlFired, range); e.xlFired++; }
      if (e.xlFired >= 3) { e.xlT = undefined; e.xlCharge = 0; }
      return;
    }
    // Ausrichten mit Ziellinie: die Richtung steht fest – wer jetzt ausweicht, entgeht der Salve
    if (e.xlLock != null) {
      e.xlLock -= dt;
      if (e.xlLock <= 0) { e.xlLock = undefined; e.xlT = 0; e.xlFired = 0; }
      return;
    }
    if (e.xlCharge < 1) { e.xlCharge = Math.min(1, e.xlCharge + dt / XL_RELOAD); if (e.xlCharge >= 1) e.xlFired = 0; }
    const tg = this.xlTarget(e, range);
    // ohne Ziel langsam zurück Richtung Bug
    const want = tg ? (() => { const lt = Math.hypot(tg.x - e.x, tg.y - e.y) / XL_V; return Math.atan2(tg.y + tg.vy * lt - e.y, tg.x + tg.vx * lt - e.x); })() : p.ang;
    e.aimA = turnTo(e.aimA, want, XL_TURN * dt);
    // ausgerichtet, sobald die Rohre auf das Ziel zeigen (Toleranz nach Zielgröße)
    if (tg && e.xlCharge >= 1 && Math.abs(wrapA(want - e.aimA)) < Math.max(0.02, Math.atan2(tg.r, Math.hypot(tg.x - e.x, tg.y - e.y))) && this.time - (p.xlLast ?? -99) >= XL_STAGGER) { e.xlLock = XL_LOCK; p.xlLast = this.time; }
  }

  /** ein Schuss des XL-Drillingsturms aus Rohr i: schnelle, schwere Granate mit blauem Schweif, Mündungsblitz */
  private xlShot(e: Enemy, i: number, range: number): void {
    const a = e.aimA!, size = e.r * (2 / XL_HOUSING), c = Math.cos(a), sn = Math.sin(a);
    const lat = (i - 1) * XL_LAT * size, fwd = XL_FWD * size;
    this.enemyShot(e, a, XL_V, XL_DMG * this.capTurretDmg * this.tHit(e), '#a8dcff', 3.2, (range + 120) / XL_V);
    const b = this.bullets[this.bullets.length - 1];
    b.x += c * fwd - sn * lat; b.y += sn * fwd + c * lat; b.xl = true; b.slug = true;
    e.xlFlash![i] = 0.28;
    // Mündung: gleißender blau-weißer Blitz, Feuerzunge, blaue Wolke als Ring quer zum Rohr (wie die Ringe der Splittergranate,
    // nur größer und blau), Rauch, dazu elektrische Entladungen um die Mündung
    this.fx.add({ x: b.x, y: b.y, color: '#f0f8ff', size: 26, max: 0.08 });
    this.fx.add({ x: b.x + c * 10, y: b.y + sn * 10, color: '#7fc6ff', size: 20, kind: 'fire', max: 0.22 });
    this.fx.burst(b.x, b.y, '#bfe6ff', 10, 280, 1.1, 'spark', 0.25);
    this.fx.add({ x: b.x + c * 14, y: b.y + sn * 14, color: '#2c3a4e', size: 26, kind: 'smoke', max: 1.6, drag: 0.7, vx: c * 40, vy: sn * 40 });
    if (this.smokeRings.length < 60) this.smokeRings.push({ x: b.x + c * 8, y: b.y + sn * 8, vx: c * 70, vy: sn * 70, a, t: 0, max: RING_LIFE * 1.5, R: size * 0.09, seed: this.r() * 100, blue: true });
    for (let q = 0; q < 4; q++) this.muzzleZaps.push({ x: b.x, y: b.y, a: a + (this.r() - 0.5) * 2.6, r: size * (0.12 + this.r() * 0.12), t: -q * 0.04, max: 0.35 + this.r() * 0.15 });
    this.flares.push({ x: b.x, y: b.y, r: 170, color: '#9fd0ff', t: 0, max: 0.25 });
    if (this.onScreen(b.x, b.y, 120)) sfx.heavyShot('massdriver', this.panAt(b.x));
  }

  /**
   * L-Zwillingskanone: dreht mittelschnell auf das Ziel (mit Vorhalt; Ziele wie beim XL-Turm: ab Klasse M, Frachter,
   * Stationen) und feuert, sobald die Rohre darauf zeigen, abwechselnd links und rechts im festen Takt LG_GAP
   */
  private fireLgun(e: Enemy, range: number, dt: number): void {
    const p = e.parent!;
    e.aimA ??= p.ang; e.lgFlash ??= [0, 0]; e.lgSide ??= 0;
    for (let i = 0; i < 2; i++) e.lgFlash[i] = Math.max(0, e.lgFlash[i] - dt);
    const tg = this.lgTarget(e, range);
    let want = p.ang, d = 0;
    if (tg) { d = Math.hypot(tg.x - e.x, tg.y - e.y); const lt = d / LG_V; want = Math.atan2(tg.y + tg.vy * lt - e.y, tg.x + tg.vx * lt - e.x); }
    e.aimA = turnTo(e.aimA, want, LG_TURN * dt);
    if (!tg || e.cd > 0 || Math.abs(wrapA(want - e.aimA)) > Math.max(0.03, Math.atan2(tg.r, d))) return;
    // fester Takt: der Überhang eines Bildes zählt mit (kein Aufschlag durch die Bildrate); nach einer Wartezeit ohne Ziel
    // beginnt der Takt neu
    e.cd = Math.max(e.cd, -dt) + LG_GAP;
    this.lgShot(e, e.lgSide, range);
    e.lgSide = 1 - e.lgSide;
  }

  /** ein Schuss der L-Zwillingskanone aus Rohr i (0 links, 1 rechts): Mündungsblitz und kurzer Rauch an genau dieser Mündung */
  private lgShot(e: Enemy, i: number, range: number): void {
    const a = e.aimA!, size = e.r * (2 / LG_HOUSING), c = Math.cos(a), sn = Math.sin(a);
    const lat = (i ? 1 : -1) * LG_LAT * size, fwd = LG_FWD * size;
    this.enemyShot(e, a, LG_V, LG_DMG * this.capTurretDmg * this.tHit(e), '#ff4a2a', 2.8, (range + 100) / LG_V);
    const b = this.bullets[this.bullets.length - 1];
    b.x += c * fwd - sn * lat; b.y += sn * fwd + c * lat; b.ap = true; b.slug = true;
    e.lgFlash![i] = 0.12;
    this.fx.add({ x: b.x, y: b.y, color: '#fff4dc', size: 15, max: 0.06 });
    this.fx.add({ x: b.x + c * 7, y: b.y + sn * 7, color: '#ffb35a', size: 12, kind: 'fire', max: 0.14 });
    this.fx.add({ x: b.x + c * 5, y: b.y + sn * 5, color: '#9fd4ff', size: 8, kind: 'ring', max: 0.12 });
    this.fx.burst(b.x, b.y, '#ffd9a0', 5, 220, 1, 'spark', 0.18);
    this.fx.add({ x: b.x + c * 10, y: b.y + sn * 10, color: '#2d3038', size: 14, kind: 'smoke', max: 0.9, drag: 0.7, vx: c * 30, vy: sn * 30 });
    this.flares.push({ x: b.x, y: b.y, r: 110, color: '#ffc880', t: 0, max: 0.16 });
    if (this.onScreen(b.x, b.y, 120)) sfx.heavyShot('massdriver', this.panAt(b.x));
  }

  /** Einschlag der Panzerbrechergranate: kurzer, gleißender Durchschlag, enger Feuerkern, Funkenkegel nach vorn */
  private apImpact(x: number, y: number, a: number): void {
    this.fx.add({ x, y, color: '#fff6e6', size: 14, max: 0.06 });
    this.fx.add({ x, y, color: '#ff8c32', size: 10, kind: 'fire', max: 0.25 });
    for (let q = 0; q < 8; q++) {
      const aa = a + (Math.random() - 0.5) * 1.1, v = 160 + Math.random() * 260;
      this.fx.add({ x, y, color: q % 2 ? '#ffc070' : '#fff0c8', size: 1.3, kind: 'spark', vx: Math.cos(aa) * v, vy: Math.sin(aa) * v, max: 0.25 + Math.random() * 0.25 });
    }
    this.fx.add({ x, y, color: '#2a2724', size: 10, kind: 'smoke', solid: true, max: 0.9, drag: 0.6 });
    if (this.onScreen(x, y)) sfx.explosion(0.7, this.panAt(x));
  }

  /** Einschlag einer XL-Granate: heller Kontaktblitz, kräftige, eng begrenzte Explosion, glühende Trümmer */
  private xlImpact(x: number, y: number, a: number): void {
    this.fx.add({ x, y, color: '#f2f9ff', size: 26, max: 0.07 });
    this.fx.add({ x, y, color: '#ff9a3a', size: 20, kind: 'fire', max: 0.35 });
    this.fx.add({ x, y, color: '#8fd0ff', size: 14, kind: 'fire', max: 0.18 });
    for (let q = 0; q < 12; q++) {
      const aa = a + Math.PI + (Math.random() - 0.5) * 2.4, v = 120 + Math.random() * 260;
      this.fx.add({ x, y, color: q % 3 ? '#ffb45a' : '#ffe6b0', size: 1.6, kind: 'spark', vx: Math.cos(aa) * v, vy: Math.sin(aa) * v, max: 0.4 + Math.random() * 0.4 });
    }
    this.fx.add({ x, y, color: '#2e2a26', size: 18, kind: 'smoke', solid: true, max: 1.4, drag: 0.6 });
    this.flares.push({ x, y, r: 200, color: '#ffa04a', t: 0, max: 0.35 });
    if (this.onScreen(x, y)) sfx.explosion(1.2, this.panAt(x));
  }

  /**
   * Zwillingsgeschütz der Hegemonie: Stoß – Stoß – Pause (je Stoß ein Schuss aus jedem Rohr), gezielt auf den
   * Vorhaltepunkt; die Granate zerlegt sich kurz davor in eine Garbe (siehe splitShell)
   */
  private fireSplitter(e: Enemy, tg: HegTarget | null, range: number, dt: number): void {
    // ohne Ziel läuft ein begonnener Stoß weiter auf den letzten Punkt
    if (tg) e.splitTg = tg;
    const tx = e.splitTg?.x ?? this.px, ty = e.splitTg?.y ?? this.py;
    if ((e.salvo ?? 0) > 0) {
      e.salvoT = (e.salvoT ?? 0) - dt;
      if (e.salvoT > 0) return;
      const i = SPLIT_SEQ.length - e.salvo!;
      // Vorhaltepunkt: wo das Ziel ist, wenn die Garbe ankommt
      const d0 = Math.hypot(tx - e.x, ty - e.y), lt = d0 / SPLIT_V;
      const ax = tx + (e.splitTg?.vx ?? 0) * lt, ay = ty + (e.splitTg?.vy ?? 0) * lt;
      const a = Math.atan2(ay - e.y, ax - e.x) + (this.r() - 0.5) * 0.02;
      this.enemyShot(e, a, SPLIT_V, SPLIT_DMG * this.capTurretDmg * this.tHit(e), '#ffd27a', 2.6, (range + 80) / SPLIT_V);
      const pb = this.bullets[this.bullets.length - 1], size = e.r * (2 / 0.628), c = Math.cos(a), sn = Math.sin(a);
      const lat = (i % 2 ? 1 : -1) * HEG_M_LAT * size, fwd = HEG_M_FWD * size;
      pb.x += c * fwd - sn * lat; pb.y += sn * fwd + c * lat;
      // Annäherungszünder: kurz gesichert, dann zündet er vor der ersten Hülle (siehe splitFuse)
      pb.split = SPLIT_ARM;
      this.splitterMuzzle(pb.x, pb.y, a, size);
      e.salvo!--;
      e.salvoT = SPLIT_SEQ[SPLIT_SEQ.length - e.salvo!] ?? 0;
      return;
    }
    if (e.cd <= 0 && tg) {
      // Pause gerechnet ab dem letzten Schuss der beiden Stöße
      e.cd = SPLIT_SEQ.reduce((x, y) => x + y, 0) + (SPLIT_PAUSE + this.r() * 0.4) / this.tRate(e);
      e.salvo = SPLIT_SEQ.length; e.salvoT = 0;
    }
  }

  /**
   * Ladebeleuchtung des XL-Drillingsturms (über dem Turmbild, im selben Maßstab): je Rohr wächst das blau-weiße Licht weich
   * vom Verschluss zur Mündung; geladene Rohre glimmen ruhig, beim Schuss ein heller Impuls, danach dunkel; das Gehäuse
   * leuchtet dezent mit der mittleren Ladung
   */
  private drawXlGlow(ctx: CanvasRenderingContext2D, e: Enemy, size: number, top: number, t: number): void {
    const tex = xlGlowTex();
    if (!tex) return;
    const k = size / XL_SQ, fired = e.xlFired ?? 0, charge = e.xlCharge ?? 0, salvo = e.xlT != null || e.xlLock != null;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    let sum = 0;
    for (let i = 0; i < 3; i++) {
      const bt = tex.barrels[i];
      // Ladung dieses Rohrs: in der Salve geladen bis zum eigenen Schuss, sonst gemeinsamer Ladestand
      const prog = salvo ? (i < fired ? 0 : 1) : charge >= 1 ? (i < fired ? 0 : 1) : charge;
      sum += prog;
      // kurz vor voller Ladung und beim Ausrichten: unruhiges Flackern und Entladungen entlang des Rohrs
      const crackle = (!salvo && charge > 0.85 && charge < 1) || (e.xlLock != null && i >= fired);
      const glowBase = crackle ? 0.9 + Math.random() * 0.6 : prog >= 1 ? 1.05 + 0.2 * Math.sin(t * 3 + i) : 1.1;
      if (prog > 0.002) {
        const yTop = XL_YB - prog * (XL_YB - XL_YM);
        const part = (y0: number, y1: number, a: number) => {
          const s0 = Math.max(bt.y0, y0), s1 = Math.min(bt.y1, y1);
          if (s1 <= s0) return;
          ctx.globalAlpha = a;
          ctx.drawImage(bt.c, 0, s0 - bt.y0, bt.c.width, s1 - s0, -size / 2 + bt.x0 * k, top + s0 * k, bt.c.width * k, (s1 - s0) * k);
        };
        part(yTop, XL_YB + 20, Math.min(1, glowBase));
        // zweite Lage: weißer Kern, macht das Licht kräftiger
        ctx.globalAlpha = Math.min(1, glowBase * 0.55);
        { const s0 = Math.max(bt.y0, yTop), s1 = Math.min(bt.y1, XL_YB + 20); if (s1 > s0) ctx.drawImage(bt.w, 0, s0 - bt.y0, bt.w.width, s1 - s0, -size / 2 + bt.x0 * k, top + s0 * k, bt.w.width * k, (s1 - s0) * k); }
        // weiche Vorderkante: zwei schwächere Streifen vor der Ladefront
        if (prog < 1) { part(yTop - 45, yTop, Math.min(1, glowBase * 0.5)); part(yTop - 100, yTop - 45, Math.min(1, glowBase * 0.2)); }
        if (crackle && Math.random() < 0.6) {
          const bx = -size / 2 + XL_BARREL_X[i] * k, y0 = top + XL_YB * k, y1 = top + Math.max(XL_YM, yTop) * k;
          const ya = y0 + (y1 - y0) * Math.random(), yb = ya + (y1 - y0) * (0.15 + Math.random() * 0.3);
          zapLine(ctx, bx + (Math.random() - 0.5) * size * 0.05, ya, bx + (Math.random() - 0.5) * size * 0.05, yb, size * 0.02, '#bfe8ff');
        }
      }
      const fl = e.xlFlash?.[i] ?? 0;
      if (fl > 0) {
        ctx.globalAlpha = Math.min(1, fl / 0.28) * 1.2;
        ctx.drawImage(bt.c, -size / 2 + bt.x0 * k, top + bt.y0 * k, bt.c.width * k, bt.c.height * k);
        ctx.drawImage(bt.w, -size / 2 + bt.x0 * k, top + bt.y0 * k, bt.c.width * k, bt.c.height * k);
      }
    }
    // Gehäuse: dezent im Mittel der drei Rohre
    ctx.globalAlpha = 0.6 * (sum / 3);
    ctx.drawImage(tex.side.c, -size / 2 + tex.side.x0 * k, top + tex.side.y0 * k, tex.side.c.width * k, tex.side.c.height * k);
    ctx.restore();
  }

  /** glühende Schneise der XL-Granaten: breiter blauer Schein und heller Kern, die langsam verglühen */
  private drawXlTrails(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const q of this.xlTrails) {
      if (q.red) {
        // Brandspur: glühend orange am Geschoss, kühlt nach dunkelrot ab, schmal
        const f = 1 - q.t / AP_TRAIL, a = f * f;
        ctx.strokeStyle = rgba('#ff3a1a', 0.3 * a); ctx.lineWidth = 5 + 4 * (1 - f);
        ctx.beginPath(); ctx.moveTo(q.x1, q.y1); ctx.lineTo(q.x2, q.y2); ctx.stroke();
        ctx.strokeStyle = rgba(f > 0.6 ? '#ffb070' : '#ff5a30', 0.7 * a); ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(q.x1, q.y1); ctx.lineTo(q.x2, q.y2); ctx.stroke();
        continue;
      }
      const f = 1 - q.t / XL_TRAIL, a = f * f;
      ctx.strokeStyle = rgba('#3c8cff', 0.22 * a); ctx.lineWidth = 9 + 10 * (1 - f);
      ctx.beginPath(); ctx.moveTo(q.x1, q.y1); ctx.lineTo(q.x2, q.y2); ctx.stroke();
      ctx.strokeStyle = rgba('#bfe6ff', 0.55 * a * f); ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(q.x1, q.y1); ctx.lineTo(q.x2, q.y2); ctx.stroke();
    }
    ctx.restore();
  }

  /** elektrische Entladung an der Mündung: zuckende Blitze vom Mittelpunkt nach außen, jedes Bild neu verästelt */
  private drawZap(ctx: CanvasRenderingContext2D, z: { x: number; y: number; a: number; r: number; t: number; max: number }): void {
    const f = 1 - z.t / z.max;
    if (Math.random() > 0.35 + 0.65 * f) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5 + 0.5 * f;
    const a = z.a + (Math.random() - 0.5) * 0.6, L = z.r * (0.6 + Math.random() * 0.6);
    zapLine(ctx, z.x, z.y, z.x + Math.cos(a) * L, z.y + Math.sin(a) * L, L * 0.15, '#c8ecff');
    ctx.restore();
  }

  /** Ziellinie der XL-Drillingstürme beim Ausrichten: dünne blaue Linie von den Mündungen zum Zielpunkt, pulsierend */
  private drawXlAim(ctx: CanvasRenderingContext2D): void {
    for (const e of this.enemies) {
      if (e.weapon !== 'xl' || e.xlLock == null) continue;
      const a = e.aimA!, size = e.r * (2 / XL_HOUSING), fwd = XL_FWD * size, L = this.turretRange(e), c = Math.cos(a), sn = Math.sin(a);
      const k = 1 - e.xlLock / XL_LOCK, pulse = 0.5 + 0.5 * Math.sin(k * 18);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba('#6fc4ff', 0.18 + 0.32 * k + 0.15 * pulse);
      ctx.lineWidth = 1.5 + k;
      ctx.setLineDash([14, 10]);
      ctx.beginPath(); ctx.moveTo(e.x + c * fwd, e.y + sn * fwd); ctx.lineTo(e.x + c * (fwd + L), e.y + sn * (fwd + L)); ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * Rauchringe zeichnen: Ballen auf einem Kreis senkrecht zur Flugachse, von oben gesehen – quer zur Flugbahn verteilt
   * (cos), in Flugrichtung nur ganz flach (kleiner Blickwinkel von hinten, Anteil RING_TILT); die Projektion häuft die Ballen
   * an den Enden, dort ist der Ring dichter. Anfangs vom Feuer warm angeleuchtet, dann grau; wächst, wird dünner, verweht
   */
  private drawSmokeRings(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const r of this.smokeRings) {
      const q = r.t / r.max, grow = 1 - Math.pow(1 - Math.min(1, r.t / 0.7), 3);
      // weich ein- und ausblenden; die Glut des Feuers klingt in knapp einer halben Sekunde ab
      const fade = smooth(0, 0.05, q) * (1 - smooth(0.1, 1, q)), warm = 1 - smooth(0, 0.45, r.t);
      if (fade <= 0.003) continue;
      const tex = ringTex(Math.floor(r.seed) % RING_VARIANTS, !!r.blue);
      if (!tex) continue;
      // Vorlage: Ring mit Radius RING_TEX_R quer, Vorderseite oben (−y) → gedreht, sodass oben in Flugrichtung zeigt
      const k = (r.R * (1 + 1.1 * grow)) / RING_TEX_R;
      ctx.save();
      ctx.translate(r.x, r.y); ctx.rotate(r.a + Math.PI / 2); ctx.scale(k, k);
      const w = tex.smoke.width, h = tex.smoke.height;
      ctx.globalAlpha = fade * (1 - warm);
      if (ctx.globalAlpha > 0.003) ctx.drawImage(tex.smoke, -w / 2, -h / 2);
      if (warm > 0.003) {
        ctx.globalAlpha = fade * warm;
        ctx.drawImage(tex.warm, -w / 2, -h / 2);
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(tex.glow, -w / 2, -h / 2);
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
    }
    ctx.restore();
  }

  /** auf dem Bildschirm (für Klänge) */
  private onScreen(x: number, y: number, m = 40): boolean {
    const [sx, sy] = this.ws(x, y);
    return sx > -m && sx < this.w + m && sy > -m && sy < this.h + m;
  }

  /**
   * Mündungsfeuer des Zwillingsgeschützes: Blitz und kleine Flamme an der Mündung, dazu je Seite ein kurzer Gasstoß quer
   * aus den Öffnungen der Mündungsbremse und ein feiner Rauchpuff
   */
  private splitterMuzzle(x: number, y: number, a: number, size: number): void {
    const c = Math.cos(a), sn = Math.sin(a), k = Math.max(0.6, size / 20);
    this.fx.add({ x, y, color: '#fff2d0', size: 5 * k, max: 0.05 });
    this.fx.add({ x: x + c * 3 * k, y: y + sn * 3 * k, color: '#ffb050', size: 4 * k, kind: 'fire', max: 0.1 });
    for (const side of [-1, 1]) for (let q = 0; q < 3; q++) {
      const v = 120 + Math.random() * 80;
      this.fx.add({ x, y, color: q ? '#ffd9a0' : '#fff0d0', size: 1.3, kind: 'spark', vx: -sn * side * v + c * 50, vy: c * side * v + sn * 50, max: 0.1 + Math.random() * 0.05 });
    }
    this.fx.add({ x: x + c * 4 * k, y: y + sn * 4 * k, color: '#4a443e', size: 5 * k, kind: 'smoke', max: 0.55, drag: 0.8, vx: c * 25, vy: sn * 25 });
    if (this.onScreen(x, y)) sfx.splitterShot(this.panAt(x));
  }

  /**
   * Annäherungszünder der Splittergranate: zündet, sobald eine Hülle näher als SPLIT_FUSE ist, oder wenn die Granate am
   * Ziel vorbeizieht (der Abstand wächst wieder, nachdem sie schon nah war)
   */
  private splitFuse(b: Bullet): boolean {
    let g = Infinity;
    if (this.outcome !== 'player') g = this.gapOr(b.x, b.y, this.ship.r);
    for (const w of this.wings) if (w.state === 'fly' || w.state === 'home') g = Math.min(g, Math.hypot(w.x - b.x, w.y - b.y) - w.def.size * 0.4);
    if (this.wardAt(b.x, b.y, SPLIT_FUSE)) g = 0;
    if (this.foesOn && b.fac === 'heg') for (const q of this.enemies) if (!isHeg(q) && !(q.kind === 'boss' && q.shielded)) g = Math.min(g, Math.hypot(q.x - b.x, q.y - b.y) - q.r);
    if (g < SPLIT_FUSE) return true;
    const passing = b.near != null && b.near < SPLIT_FUSE * 4 && g > b.near + 0.5;
    b.near = Math.min(b.near ?? Infinity, g);
    return passing;
  }

  /**
   * Splittergranate zerlegt sich: kleine Detonation (Blitz, Feuerkugel, Druckring, dunkler Rauchpuff, der kurz stehen bleibt –
   * deutlich kleiner als die Flakwolke), im Nebel ein kurzer Lichtschein; die Splitter fliegen im Kegel nach vorn weiter
   */
  private splitShell(b: Bullet): void {
    const a0 = Math.atan2(b.vy, b.vx), v = Math.hypot(b.vx, b.vy) * 0.85;
    this.fx.add({ x: b.x, y: b.y, color: '#fff4dc', size: 10, max: 0.06 });
    this.fx.add({ x: b.x, y: b.y, color: '#ff9a3a', size: 11, kind: 'fire', max: 0.26 });
    // Rauchringwolke quer zur Flugbahn (statt eines flachen Kreises)
    if (this.smokeRings.length < 60) this.smokeRings.push({ x: b.x, y: b.y, vx: b.vx * 0.12, vy: b.vy * 0.12, a: a0, t: 0, max: RING_LIFE * (0.9 + this.r() * 0.2), R: 22 + this.r() * 5, seed: this.r() * 100 });
    this.fx.burst(b.x, b.y, '#ffcf80', 5, 180, 1.2, 'spark', 0.2);
    this.flares.push({ x: b.x, y: b.y, r: 100, color: '#ffa04a', t: 0, max: 0.22 });
    if (this.onScreen(b.x, b.y)) sfx.splitterBurst(this.panAt(b.x));
    for (let q = 0; q < SPLIT_N; q++) {
      const a = a0 + ((q + 0.5) / SPLIT_N - 0.5) * 2 * SPLIT_CONE + (this.r() - 0.5) * 0.04, vv = v * (0.92 + this.r() * 0.16);
      this.bullets.push({ x: b.x, y: b.y, vx: Math.cos(a) * vv, vy: Math.sin(a) * vv, dmg: b.dmg / SPLIT_N, from: 'e', life: SHARD_LIFE * (0.85 + this.r() * 0.3), color: '#ffc46a', w: 1.3, pierce: 0, shard: true, fac: b.fac });
    }
  }

  private enemyShot(e: Enemy, a: number, v: number, dmg: number, color: string, w = 2, life = 1.8): void {
    // Feuerleitung ausgefallen: die Geschütze streuen
    if (e.parent?.cap && this.capLost(e.parent, 'bruecke')) a += (this.r() - 0.5) * 0.24;
    this.bullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dmg: dmg * this.enemyDmg, from: 'e', life, color, w, pierce: 0, fac: isHeg(e) ? 'heg' : undefined });
    // nur hörbar, wenn der Schütze im Bild ist
    if (this.onScreen(e.x, e.y)) sfx.enemyShot(this.panAt(e.x));
  }

  /**
   * Laserturm: zielt auf Jäger oder Frachter, lädt LASER_CHARGE s sichtbar auf (dünne Ziellinie, Richtung steht fest),
   * dann brennt der Strahl LASER_FIRE s – wer rechtzeitig ausweicht, bleibt heil.
   */
  private updateLaser(e: Enemy, dt: number, fx: number, fy: number): void {
    if (e.beamT && e.beamT > 0) {
      e.beamT -= dt;
      const dur = e.beamDur ?? LASER_FIRE;
      if (e.beamT > 0 && e.beamT < dur) {
        // Kyon: schwenkt langsam dem Ziel nach
        if (e.beamDur && e.beamDur > LASER_FIRE) {
          const tx = e.beamTgt === 'f' && this.liveWards.length ? fx : this.px, ty = e.beamTgt === 'f' && this.liveWards.length ? fy : this.py;
          e.beamA = turnTo(e.beamA!, Math.atan2(ty - e.y, tx - e.x), KYON_SWEEP * (this.level <= 2 ? 0.75 : 1) * dt);
        }
        const a = e.beamA!, cx = Math.cos(a), cy = Math.sin(a);
        // Wrack im Weg: der Strahl endet dort (auch gezeichnet)
        e.beamCut = this.coverStop(e.x, e.y, a, beamLen(e)) ?? undefined;
        const lim = e.beamCut ?? beamLen(e);
        const dist = (x: number, y: number): number => {
          const t = clamp((x - e.x) * cx + (y - e.y) * cy, 0, lim);
          return Math.hypot(e.x + cx * t - x, e.y + cy * t - y);
        };
        const laserAt = this.beamOnHull(dist, -3);
        if (laserAt) this.damagePlayer(LASER_DPS * (e.beamK ?? 1) * this.enemyDmg * dt, 1, laserAt, 0.25);
        // Schutzziele: Frachter entlang der Längsachse prüfen; Schaden gesammelt, damit nicht jedes Bild Funken sprühen
        const hw = this.wards.find((w) => !w.dead && this.beamOnWard(w, dist));
        if (hw) {
          // Kyon brennt dreimal so lange und schwenkt nach: am großen Frachter je Sekunde weniger, insgesamt gut 40 % mehr als ein Laser
          e.beamAcc = (e.beamAcc ?? 0) + LASER_DPS * (e.beamK ?? 1) * this.enemyDmg * dt * (e.beamDur && e.beamDur > LASER_FIRE ? 0.45 : 1);
          if (e.beamAcc > 4) { const t = clamp((this.wx(hw) - e.x) * cx + (this.wy(hw) - e.y) * cy, 0, beamLen(e)); this.hitWard(hw, e.beamAcc * this.fScale, e.x + cx * t, e.y + cy * t); e.beamAcc = 0; }
        }
      }
      return;
    }
    e.cd -= dt;
    const toP = this.r() < 0.55 || !this.liveWards.length;
    const tx = toP ? this.px : fx, ty = toP ? this.py : fy;
    if (e.cd <= 0 && Math.hypot(tx - e.x, ty - e.y) < beamLen(e) - 20) {
      // Kha'ak-Kyon-Türme laden etwas länger nach (das Brutschiff bringt dafür Jäger mit)
      e.cd = ((this.level >= 4 ? 3 : 3.8) + this.r() + (this.side === 'khaak' ? 1.5 : 0)) / this.tRate(e);
      // Kha'ak: Kyon-Strahl, lang brennend und nachschwenkend – beim Zerstörer und beim Brutschiff
      // (Kyon-Türme am Nest behalten den kurzen Strahl)
      e.beamDur = this.side !== 'khaak' ? undefined : !e.beamLen ? LASER_FIRE : this.level <= 2 && !e.parent?.mini ? KYON_FIRE * 0.8 : KYON_FIRE;
      e.beamT = LASER_CHARGE + (e.beamDur ?? LASER_FIRE);
      e.beamA = Math.atan2(ty - e.y, tx - e.x);
      e.beamTgt = toP ? 'p' : 'f';
      e.beamAcc = 0;
    }
  }

  /** Schaden an einem Asteroiden; zerplatzt, wenn seine Festigkeit verbraucht ist */
  private damageRock(k: Rock, dmg: number): void {
    if (k.r <= 0) return;
    k.hp -= dmg;
    k.flash = 0.08;
    if (k.hp <= 0) this.breakRock(k);
  }

  /** Asteroid zerplatzt: Brocken, Staub, kleine Explosion; verschwindet beim nächsten Aufräumen */
  private breakRock(k: Rock): void {
    if (k.r <= 0) return;
    this.fx.burst(k.x, k.y, '#a89a8a', 10, 160, 2.2, 'chunk', 0.9);
    this.fx.burst(k.x, k.y, '#d8c8b4', 6, 90, 1.4, 'spark', 0.5);
    this.explode(k.x, k.y, '#c8a080', 0.5, true, k.r * 0.9);
    k.r = 0;
  }

  private rockAt(x: number, y: number): Rock | undefined {
    return this.rocks.find((k) => Math.hypot(k.x - x, k.y - y) < k.r);
  }

  private updateShots(dt: number): void {
    const keep: Bullet[] = [];
    for (const b of this.bullets) {
      const bx0 = b.x, by0 = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      // Reißzahn: glühende Plasmafetzen lösen sich vom Geschoss, flackern auf und verlöschen hinter ihm
      if (b.burn) for (let k = 0; k < 4; k++) {
        const f = Math.random();
        this.fx.add({ x: bx0 + (b.x - bx0) * f + (Math.random() - 0.5) * 3, y: by0 + (b.y - by0) * f + (Math.random() - 0.5) * 3, vx: -b.vx * 0.04 + (Math.random() - 0.5) * 30, vy: -b.vy * 0.04 + (Math.random() - 0.5) * 30, color: Math.random() < 0.35 ? '#ffe2a8' : Math.random() < 0.6 ? b.color : '#ff5a24', size: 3.5 + Math.random() * 3.5, kind: 'fire', max: 0.35 + Math.random() * 0.3, drag: 3 });
      }
      // Hetzer: ab und zu ein glimmender Funke in der Spur
      if (b.glow && Math.random() < 0.35) this.fx.add({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 25, vy: (Math.random() - 0.5) * 25, color: Math.random() < 0.5 ? '#ffe6b0' : b.color, size: 1.4 + Math.random(), kind: 'spark', max: 0.18 + Math.random() * 0.12, drag: 4 });
      if ((b.xl || b.ap) && this.xlTrails.length < 600) this.xlTrails.push({ x1: bx0, y1: by0, x2: b.x, y2: b.y, t: 0, red: b.ap });
      b.life -= dt;
      // Hive: Geschosse schlagen in die Wände ein
      if (this.tube && !inMaze(this.tube, b.x, b.y, 0, (y, sd) => this.sideAt(y, sd), (i) => this.branchOpen[i] ?? 0, this.collapseY ?? undefined)) {
        if (b.from === 'p') { this.stir(1); for (const e of this.enemies) if (e.sleep && Math.hypot(e.x - b.x, e.y - b.y) < 150) this.wake(e, 'aufgeschreckt'); }
        if (Math.random() < 0.6) this.fx.add({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, color: Math.random() < 0.5 ? '#d9a8ff' : b.color, size: 2, kind: 'spark', max: 0.25, drag: 3 });
        continue;
      }
      if (this.anomaly) { const [ax, ay] = anomalyPull(this.anomaly, b.x, b.y, 0.35); b.vx += ax * dt; b.vy += ay * dt; }
      // Wrack im Weg: Geschoss bleibt hängen (alle Seiten), Flak zerplatzt dort
      if (this.cover.length) {
        const ht = coverHit(this.cover, bx0, by0, b.x, b.y);
        if (ht != null) {
          const hx = bx0 + (b.x - bx0) * ht, hy = by0 + (b.y - by0) * ht;
          b.x = hx; b.y = hy;
          if (b.flak) { this.flakBurst(b); continue; }
          if (b.pflak) { this.pflakBurst(b); continue; }
          const w = wreckAt(this.cover, hx, hy, 3);
          if (w) markHit(w, hx, hy);
          this.fx.burst(hx, hy, '#ffd0a0', 3, 110, 1.2, 'spark', 0.25);
          continue;
        }
      }
      // Splittergranate: zerlegt sich kurz vor dem Ziel (vorher trifft sie nichts)
      if (b.split != null) { b.split -= dt; if (b.life <= 0 || (b.split <= 0 && this.splitFuse(b))) { this.splitShell(b); continue; } keep.push(b); continue; }
      // Flak: Annäherungszünder – zündet nahe dem Ziel oder spätestens am Ende der Flugbahn
      if (b.flak && (b.life <= 0 || this.flakFuse(b.x, b.y))) { this.flakBurst(b); continue; }
      if (b.pflak && (b.life <= 0 || this.pflakFuse(b))) { this.pflakBurst(b); continue; }
      if (b.life <= 0) continue;
      // Asteroiden bieten Deckung vor gegnerischem Feuer; eigene Waffen tragen sie ab
      const rock = this.rocks.length ? this.rockAt(b.x, b.y) : undefined;
      if (rock) { this.fx.burst(b.x, b.y, '#a89a8a', 3, 90, 1.4, 'chunk', 0.3); if (b.from === 'p') this.damageRock(rock, b.dmg); continue; }
      if (b.from === 'p') {
        const em = this.eMissiles.find((m) => Math.hypot(m.x - b.x, m.y - b.y) < (m.torp ? this.torpR : 9));
        if (em) { em.hp -= b.dmg; if (em.hp <= 0) { this.explode(em.x, em.y, '#ff8a5c', em.torp ? 0.8 : 0.5, false); this.gain(em.torp ? 60 : 30, em.x, em.y, em.torp ? 'Torpedos abgeschossen' : 'Raketen abgeschossen'); } continue; }
        const mine = this.mines.find((m) => Math.hypot(m.x - b.x, m.y - b.y) < 10);
        if (mine) { mine.hp -= b.dmg; if (mine.hp <= 0) this.detonate(mine); continue; }
        // Der geschützte Boss-Rumpf lässt Geschosse durch – so erreicht man auch die Türme dahinter
        // Treffer entlang der Flugstrecke dieses Bilds (nicht nur am Endpunkt): sonst fliegen Geschosse durch Ziele, die
        // dicht am eigenen Schiff kleben, oder an schnellen Querfliegern vorbei
        let e = this.enemies.find((q) => !q.cap && !b.hit?.has(q) && !(q.kind === 'boss' && q.shielded) && segDist(bx0, by0, b.x, b.y, q.x, q.y) < q.r + 3);
        // Großkampfschiffe: erst die Teile, dann der Rumpf entlang seines Rückgrats; durch den Schild geht der Schuss mit
        // einem Aufleuchten hindurch (so erreicht man die Teile auf der anderen Seite)
        if (!e) for (const q of this.enemies) if (q.cap && !b.hit?.has(q) && this.spineHit(q, bx0, by0, b.x, b.y)) {
          if (q.shielded) { this.shieldRipple(q, b.x, b.y); continue; }
          e = q; this.scar(q, b.x, b.y, 0.008 + Math.min(0.02, b.dmg / 2500));
          break;
        }
        if (e) {
          this.logSrc = b.src ?? 'other';
          this.logHit();
          // Schrot: voll bis ein Drittel der Reichweite, dann fallend bis auf 40 %
          const fall = b.reach && b.x0 != null ? 1 - 0.6 * clamp((Math.hypot(b.x - b.x0, b.y - b.y0!) / b.reach - 1 / 3) * 1.5, 0, 1) : 1;
          this.damageEnemy(e, b.dmg * fall, 0.3, b.hullPierce ?? 0, b.kS != null || b.kH != null ? { s: b.kS ?? 1, h: b.kH ?? 1 } : undefined);
          // Wucht: S-Schiffe werden ein Stück zurückgestoßen (je näher, desto kräftiger)
          if (b.knock && ECLASS[e.kind] === 'S' && !e.parent && this.enemies.includes(e)) { const v = Math.hypot(b.vx, b.vy) || 1; e.vx += (b.vx / v) * b.knock * fall; e.vy += (b.vy / v) * b.knock * fall; }
          if (b.hullPierce) hitFx(this.fx, 'thermal', b.color, b.x, b.y);
          if (b.splash) {
            // Torpedo: Flächenschaden in der Umgebung
            for (const q of [...this.enemies]) if (q !== e && !(q.kind === 'boss' && q.shielded) && Math.hypot(q.x - b.x, q.y - b.y) < b.splash + q.r) this.damageEnemy(q, b.dmg * 0.5);
            this.fx.add({ x: b.x, y: b.y, color: b.color, size: b.splash * 0.5, kind: 'ring', max: 0.3 });
          }
          hitFx(this.fx, b.w >= 5 && !b.burn ? 'plasma' : b.slug ? 'massdriver' : 'puls', b.color, b.x, b.y);
          // Mass Driver: beim Durchschlag weiter mit halber Wucht
          if (b.slug) {
            if (b.pierce > 0) b.dmg *= 0.5;
          }
          // Durchbrand: durch den Jäger hindurch, mit Feuerstoß auf der Austrittsseite – weiter mit voller Wucht
          if (b.pierceS && ECLASS[e.kind] === 'S' && !e.parent) {
            const v = Math.hypot(b.vx, b.vy) || 1;
            this.fx.add({ x: b.x, y: b.y, color: '#fff0c8', size: 10, max: 0.09 });
            for (let k = 0; k < 6; k++) { const a = Math.atan2(b.vy, b.vx) + (Math.random() - 0.5) * 0.9, sp = 80 + Math.random() * 160; this.fx.add({ x: b.x + (b.vx / v) * e.r, y: b.y + (b.vy / v) * e.r, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color: Math.random() < 0.5 ? '#ffd27a' : b.color, size: 2.5 + Math.random() * 2.5, kind: 'fire', max: 0.35 + Math.random() * 0.25, drag: 3 }); }
            (b.hit ??= new Set()).add(e); keep.push(b);
            continue;
          }
          if (b.pierce > 0) { b.pierce--; (b.hit ??= new Set()).add(e); keep.push(b); }
          continue;
        }
      } else {
        // Fraktionen gegeneinander: Hegemonie-Geschosse treffen die übrigen Gegner, deren Geschosse die Hegemonie
        if (this.foesOn) {
          const heg = b.fac === 'heg';
          const q = this.enemies.find((q) => isHeg(q) !== heg && !(q.kind === 'boss' && q.shielded) && !q.boje && (q.cap ? this.spineHit(q, bx0, by0, b.x, b.y) : segDist(bx0, by0, b.x, b.y, q.x, q.y) < q.r + 3));
          if (q) {
            this.factionHit(q, b.dmg * (b.shard ? SHARD_CLS[eCls(q)] : 1));
            if (b.xl) this.xlImpact(b.x, b.y, Math.atan2(b.vy, b.vx));
            if (b.ap) this.apImpact(b.x, b.y, Math.atan2(b.vy, b.vx));
            this.fx.burst(b.x, b.y, b.color, 4, 120, 1.2, 'spark', 0.2);
            continue;
          }
        }
        if (this.onHull(b.x, b.y, 0)) {
          this.damagePlayer(b.dmg * (b.shard ? SHARD_CLS[this.ship.cls] : 1), 1, [b.x, b.y]);
          if (b.xl) this.xlImpact(b.x, b.y, Math.atan2(b.vy, b.vx));
          if (b.ap) this.apImpact(b.x, b.y, Math.atan2(b.vy, b.vx));
          this.fx.burst(b.x, b.y, b.color, 4, 120, 1.2, 'spark', 0.2);
          // Splitter: kleiner Funkenregen in Flugrichtung
          if (b.shard) { const v = Math.hypot(b.vx, b.vy) || 1; for (let q = 0; q < 3; q++) this.fx.add({ x: b.x, y: b.y, color: '#ffe2b0', size: 1.2, kind: 'spark', vx: (b.vx / v) * 90 + (Math.random() - 0.5) * 140, vy: (b.vy / v) * 90 + (Math.random() - 0.5) * 140, max: 0.15 }); }
          continue;
        }
        const hitW = this.wingAt(b.x, b.y);
        if (hitW) { this.damageWing(hitW, b.dmg, b.x, b.y); continue; }
        const hw = this.wardAt(b.x, b.y);
        if (hw) { this.hitWard(hw, b.dmg * this.fScale * (b.shard ? SHARD_CLS.L : 1), b.x, b.y); if (b.xl) this.xlImpact(b.x, b.y, Math.atan2(b.vy, b.vx)); if (b.ap) this.apImpact(b.x, b.y, Math.atan2(b.vy, b.vx)); continue; }
        // geschleppte und treibende Container (Bergung) gehen zu Bruch
        const cr = this.crates.length ? this.crates.find((c) => !c.done && Math.hypot(c.x - b.x, c.y - b.y) < 11) : undefined;
        if (cr) { this.hitCrate(cr, b.dmg); continue; }
      }
      keep.push(b);
    }
    this.bullets = keep;
    const km: Missile[] = [];
    for (const m of this.missiles) {
      m.life -= dt;
      if (m.target && !this.enemies.includes(m.target)) m.target = null;
      // Senkrechtstart (Silo): erst gerade nach oben (am Ort, mit dem Schiff mitgetragen), dann im Bogen über – die
      // Abflugrichtung folgt dem Ziel; erst danach lenkt und trifft sie wie jede Lenkrakete
      if (m.rise != null && m.rise > 0) {
        m.rise -= dt;
        const p = 1 - Math.max(0, m.rise) / (m.riseMax ?? SILO_RISE);
        if (m.target) m.ra = turnTo(m.ra ?? 0, Math.atan2(m.target.y - m.y, m.target.x - m.x), dt * 4);
        const ra = m.ra ?? 0, v = p < 0.5 ? 0 : 200 * (p - 0.5) * 2;
        m.vx = Math.cos(ra) * v + this.pvx; m.vy = Math.sin(ra) * v + this.pvy;
        m.x += m.vx * dt; m.y += m.vy * dt;
        // Startqualm: dicht und grau am Silo, dann dünner
        if (Math.random() < (p < 0.5 ? 0.9 : 0.5)) this.fx.add({ x: m.x + (Math.random() - 0.5) * 6, y: m.y + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, color: '#9a9590', size: 7 + 7 * (1 - p), kind: 'smoke', solid: true, max: 0.9, drag: 2 });
        if (m.rise <= 0) { m.rise = 0; m.vx = Math.cos(ra) * 220 + this.pvx * 0.3; m.vy = Math.sin(ra) * 220 + this.pvy * 0.3; }
        km.push(m);
        continue;
      }
      // Ziel verloren (zerstört, ausgewichen oder nie eins gehabt): Lenk-, Schwere und Störrakete suchen sich ein neues –
      // bevorzugt vor sich, in Reichweite ihres restlichen Treibstoffs. Schwarmraketen (und ihre Lenkköpfe) nicht.
      // (vorbeigeflogene Raketen haben die Erfassung verloren; Lenkköpfe der Schwarmrakete suchen weiter)
      if (!m.target && !m.lost && (!m.def.split || m.mini) && m.life > 0.3) { m.target = this.missileRetarget(m); m.near = undefined; }
      if (m.target) {
        const dx = m.target.x - m.x, dy = m.target.y - m.y, d = Math.hypot(dx, dy) || 1;
        // Flinker Elite-Gegner: weicht kurz vor dem Einschlag zur Seite aus, die Rakete verliert ihr Ziel
        if (m.target.elite === 'flink' && d < 150 && !m.target.dodgeCd) { this.dodgeMissile(m.target, m); m.target = null; }
      }
      if (m.tk == null) {
        // nie schlechter als die Rakete laut Daten (Reichweite, Lenkung), nur unterschiedlich viel besser
        m.tk = 1 + this.rv() * 0.3; m.vk = 1 + this.rv() * 0.15;
        m.wob = this.rv() * Math.PI * 2; m.wf = 3 + this.rv() * 3.5;
        const oa = this.rv() * Math.PI * 2, orr = Math.sqrt(this.rv()) * 0.6;
        m.ox = Math.cos(oa) * orr; m.oy = Math.sin(oa) * orr;
      }
      if (m.target) {
        const dx = m.target.x - m.x, dy = m.target.y - m.y, d = Math.hypot(dx, dy) || 1;
        // Lenkung: die Rakete dreht ihren Flugvektor (begrenzte Drehrate) auf den Abfangpunkt – dort, wo das Ziel
        // ankommt, wenn sie es erreicht – statt nur dorthin zu beschleunigen (das ließ sie um das Ziel kreisen).
        // Jede Rakete zielt auf ihren eigenen Punkt am Ziel und pendelt leicht um den Kurs (nah am Ziel kaum noch)
        let v = Math.hypot(m.vx, m.vy) || 1;
        const t = Math.min(2, d / Math.max(200, v));
        const tr = m.target.r * 0.9;
        const ix = m.target.x + m.target.vx * t + (m.ox ?? 0) * tr - m.x, iy = m.target.y + m.target.vy * t + (m.oy ?? 0) * tr - m.y;
        const wob = Math.sin(this.time * (m.wf ?? 4) + (m.wob ?? 0)) * 0.2 * clamp((d - 60) / 360, 0, 1);
        // Wracks: freien Kurs zum Ziel suchen (so weit voraus, wie sie in gut einer halben Sekunde fliegt, höchstens bis
        // zum Ziel) – sie fliegt im Bogen herum, statt hineinzusteuern
        let da = Math.atan2(iy, ix) + wob;
        if (this.cover.length) { const h = clearHeading(this.cover, m.x, m.y, da, Math.min(d, 120 + v * 0.6), 16, m.av ?? 0); da = h.a; m.av = h.side; }
        const cur = Math.atan2(m.vy, m.vx), err = wrapA(da - cur);
        const turn = m.def.turn * (m.mini ? 1.3 : 1) * (1 + this.m('mturn')) * (m.tk ?? 1) * dt;
        const na = cur + clamp(err, -turn, turn);
        // weit vom Kurs (Ziel seitlich oder hinter ihr): Gas weg, damit der Wendekreis enger wird
        const want = (Math.abs(err) > 1.2 ? m.def.v * 0.55 : m.def.v) * (m.vk ?? 1);
        v = v < want ? Math.min(want, v + m.def.acc * dt) : Math.max(want, v - m.def.acc * 1.5 * dt);
        m.vx = Math.cos(na) * v;
        m.vy = Math.sin(na) * v;
        // Sprengrakete: Annäherungszünder – zündet neben dem Ziel
        if (m.def.prox && d < m.target.r + m.def.prox) { this.missileBlast(m); continue; }
        // Schwarmrakete trifft erst als Lenkköpfe (vorher fliegt sie durch)
        if (d < m.target.r + 4 && m.split == null) { this.missileHit(m, m.target); continue; }
        // Vorbeiflug: der Abstand wächst wieder, nachdem sie dicht dran war – die Rakete verliert die Erfassung (fliegt
        // geradeaus weiter und zerlegt sich), die Sprengrakete zündet am nächsten Punkt. Lenkköpfe der Schwarmrakete
        // wenden und bleiben dran.
        if (!m.mini && m.split == null) {
          if (m.near == null || d < m.near) m.near = d;
          else if (m.near < m.target.r + 70 && d > m.near + 20) {
            if (m.def.prox) { this.missileBlast(m); continue; }
            m.target = null; m.lost = true; m.life = Math.min(m.life, 0.7);
          }
        }
      }
      // Schwarmrakete: kurz nach dem Start in kleine Lenkköpfe zerfallen, die sich verschiedene Ziele suchen
      if (m.split != null && (m.split -= dt) <= 0) {
        const near = [...this.enemies].filter((e) => !(e.kind === 'boss' && e.shielded)).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y));
        const k0 = Math.floor(this.r() * 3);
        for (let k = 0; k < (m.def.split ?? 0); k++) {
          const a = Math.atan2(m.vy, m.vx) + (k - 1.5) * 0.5;
          km.push({ x: m.x, y: m.y, vx: Math.cos(a) * 360, vy: Math.sin(a) * 360, target: near[(k0 + k) % Math.max(1, near.length)] ?? null, life: m.def.life, def: m.def, dmg: m.dmg, mini: true });
        }
        this.fx.burst(m.x, m.y, '#ffd27a', 6, 120, 1.2, 'spark', 0.2);
        continue;
      }
      // Wracks: im Bogen herum; Anomalie: zieht kräftig
      if (this.cover.length && !m.target) {
        const dv = steerAround(this.cover, m.x, m.y, Math.atan2(m.vy, m.vx), 120);
        if (dv) { const v0 = Math.hypot(m.vx, m.vy), a0 = Math.atan2(m.vy, m.vx) + clamp(dv, -1, 1) * 4 * dt; m.vx = Math.cos(a0) * v0; m.vy = Math.sin(a0) * v0; }
      }
      if (this.anomaly) { const [ax, ay] = anomalyPull(this.anomaly, m.x, m.y, 2.2); m.vx += ax * dt; m.vy += ay * dt; }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (this.cover.length && wreckAt(this.cover, m.x, m.y)) { this.explode(m.x, m.y, '#ffb070', 0.5, false); continue; }
      // Rauchspur hinter dem Heck
      const v = Math.hypot(m.vx, m.vy) || 1;
      if (Math.random() < 0.8) this.fx.add({ x: m.x - (m.vx / v) * 12, y: m.y - (m.vy / v) * 12, color: fighterKind() === 'argon' ? '#7fe8ff' : '#ffb070', size: 1.3, max: 0.3 });
      if (m.life > 0) km.push(m);
    }
    this.missiles = km;
  }

  private updateField(dt: number): void {
    for (const k of this.rocks) {
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      k.rot += k.vr * dt;
      k.flash = Math.max(0, k.flash - dt);
      k.bumpCd = Math.max(0, k.bumpCd - dt);
      // Zusammenstoß mit dem eigenen Schiff, je nach Klasse: S prallt ab und nimmt Schaden (der Fels bleibt heil),
      // M prallt ab und nimmt Schaden, beim zweiten Stoß zerplatzt der Fels; L zerplatzt ihn ohne Schaden und wird
      // leicht gebremst, XL zerplatzt ihn einfach
      const d = Math.hypot(this.px - k.x, this.py - k.y);
      const pr = k.r + this.ship.r - 2;
      const cls = this.ship.cls;
      // L und XL: Zusammenstoß an der echten Hülle (sie ist viel größer als der Trefferradius)
      if (k.r > 0 && (cls === 'L' || cls === 'XL')) {
        const g = this.hullGapAt(k.x, k.y);
        if (g != null ? g < k.r * 0.8 : d < pr) {
          this.breakRock(k);
          if (cls === 'L') { this.pvx *= 0.82; this.pvy *= 0.82; }
        }
        continue;
      }
      if (k.r > 0 && d < pr && d > 0) {
        const nx = (this.px - k.x) / d, ny = (this.py - k.y) / d;
        this.px = k.x + nx * pr;
        this.py = k.y + ny * pr;
        this.pvx = nx * 120; this.pvy = ny * 120;
        if (k.bumpCd > 0) continue;
        k.bumpCd = 0.5;
        if (this.dashT <= 0) this.damagePlayer(8, 1, [k.x + nx * k.r, k.y + ny * k.r]);
        if (cls === 'M' && ++k.bumps >= 2) this.breakRock(k);
      }
    }
    // Felsen weit hinter dem Frachter: solange der Abschnitt dauert, voraus neu; danach verschwinden sie
    // (im Hive liegen die Kristallsperren fest im Schlauch)
    if (!this.tube) for (const k of this.rocks) if (k.y > this.fY + 700) {
      if (this.section === 'rocks') { [k.x, k.y] = this.fieldPoint(); k.y = Math.min(k.y, this.fY - LEG * 0.6); }
      else k.r = 0;
    }
    this.rocks = this.rocks.filter((k) => k.r > 0);
    for (const m of this.mines) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.armed < 0) {
        const near = this.gapOr(m.x, m.y, this.ship.r) < 44 - 12 || !!this.wardAt(m.x, m.y, 14) || this.enemies.some((e) => Math.hypot(e.x - m.x, e.y - m.y) < 40);
        if (near) { m.armed = 0.7; sfx.warn(); }
      } else {
        m.armed -= dt;
        if (m.armed <= 0) this.detonate(m);
      }
    }
    this.mines = this.mines.filter((m) => m.hp > 0);
    if (this.section !== 'mines' && this.mutator?.id !== 'mines' && this.mines.length && this.waveT < 0.1) this.mines = [];
  }

  private detonate(m: Mine): void {
    if (m.hp <= -99) return;
    m.hp = -100;
    this.explode(m.x, m.y, '#ffb547', 1.2);
    this.fx.add({ x: m.x, y: m.y, color: '#ffd27a', size: 20, kind: 'ring', max: 0.4 });
    if (this.gapOr(m.x, m.y, this.ship.r) < 70 - 12 && this.dashT <= 0) this.damagePlayer(25);
    for (const w of this.wards) if (!w.dead && this.wardHit(w, m.x, m.y, 40)) this.hitWard(w, 30, m.x, m.y);
    this.logSrc = 'other';
    for (const e of [...this.enemies]) if (Math.hypot(e.x - m.x, e.y - m.y) < 70) this.damageEnemy(e, 60);
    this.gain(20, m.x, m.y, 'Minen gesprengt');
  }

  private updatePickups(dt: number): void {
    for (const p of this.pickups) {
      p.life -= dt;
      const d = Math.hypot(this.px - p.x, this.py - p.y);
      if (d < 80) { p.x += ((this.px - p.x) / d) * 200 * dt; p.y += ((this.py - p.y) / d) * 200 * dt; }
      if (d < 22) {
        p.life = 0;
        this.loot++;
        if (p.kind === 'repair') {
          for (const w of this.liveWards) w.hull = Math.min(w.max, w.hull + w.max * 0.08);
          this.hull = Math.min(100, this.hull + 20);
          // Station: ein zerstörter Turm wird wieder instand gesetzt
          const st = this.wards.find((w) => w.kind === 'station' && !w.dead);
          const broken = st?.tur.find((t) => t.hp <= 0);
          if (broken) broken.hp = broken.max;
          this.floats.add(this.px, this.py - 20, broken ? 'Reparatur: Stationsturm instand' : 'Reparatur', '#6be38f', 13);
        }
        else if (p.kind === 'shield') { this.shield = this.shieldMax; this.floats.add(this.px, this.py - 20, 'Schild voll', '#7fd8ff', 13); }
        else if (p.kind === 'ammo') { this.refillTurrets(Infinity); this.missileCd = 0; this.ammo = this.ammoMax; this.floats.add(this.px, this.py - 20, this.launchers.length ? 'Munitionskiste: Raketenlager voll' : 'Munition (kein Werfer)', '#ffd27a', 13); }
        // Raketen-Fundstück: die Hälfte des Lagers (mindestens vier), Werfer sofort bereit
        else { this.refillTurrets(10); this.missileCd = 0; this.ammo = Math.min(this.ammoMax, this.ammo + Math.max(4, Math.round(this.ammoMax * 0.5))); this.floats.add(this.px, this.py - 20, this.launchers.length ? 'Raketen nachgeladen' : 'Raketen (kein Werfer)', '#ffd27a', 13); }
        sfx.pickup();
      }
    }
    this.pickups = this.pickups.filter((p) => p.life > 0);
  }

  private gain(base: number, x: number, y: number, cat = 'Abschüsse'): void {
    const p = this.score.add(base, cat);
    if (p >= 50) this.floats.add(x, y - 14, `+${p}`, '#ffd27a', p >= 500 ? 18 : 13);
  }

  /** bypass: Anteil des Schadens, der durch fremde Schilde dringt (Thermal-Desintegrator: teilweise) */
  /** Raketentreffer: Schaden, bei schweren Raketen Druckwelle, bei Störraketen Schild aus */
  /** Sprengrakete: Explosion im Umkreis (Schaden je Klasse aus vs, gegen große gepanzerte Ziele fast nichts) */
  private missileBlast(m: Missile): void {
    const R = m.def.blast ?? 60;
    this.logSrc = m.src ?? 'other';
    this.logHit();
    for (const q of [...this.enemies]) {
      if (q.kind === 'boss' && q.shielded) continue;
      if (Math.hypot(q.x - m.x, q.y - m.y) >= R + q.r) continue;
      const cls = q.parent || q.nest || q.plat || q.hive ? 'L' : ECLASS[q.kind];
      this.logSrc = m.src ?? 'other';
      this.damageEnemy(q, m.dmg * (m.def.vs?.[cls] ?? 1));
    }
    this.explode(m.x, m.y, '#ffd27a', 0.9, false);
    this.fx.add({ x: m.x, y: m.y, color: '#ffd27a', size: R * 0.5, kind: 'ring', max: 0.3 });
  }

  private missileHit(m: Missile, e: Enemy): void {
    const def = m.def;
    // Wirkung je Zielklasse (schwere Raketen gegen große Ziele stark, gegen Jäger schwach)
    let dmg = m.dmg * (def.vs?.[ECLASS[e.kind]] ?? 1);
    // kleine Ladungen (Schwarm): nur ein Teil wirkt auf den Schild, der Rest verpufft
    if (def.vsShield != null && e.sh > 0 && !e.shielded) {
      const onShield = Math.min(e.sh, dmg * def.vsShield);
      e.sh -= onShield;
      e.shFlash = 0.18;
      dmg -= onShield / def.vsShield;
    }
    this.logSrc = m.src ?? 'other';
    this.logHit();
    if (dmg > 0) this.damageEnemy(e, dmg);
    else e.shT = 0;
    // Störrakete: Waffen kurz gestört
    if (def.jam) e.cd = Math.max(e.cd, def.jam);
    // Störrakete: Schild weg; geladen wird erst wieder nach stun Sekunden (sonst nach 3 s ohne Treffer)
    if (def.stun && !(e.kind === 'boss' && e.shielded)) { e.sh = 0; e.shT = 3 - def.stun; e.shFlash = 0.4; }
    if (def.splash) {
      const [rad, f] = def.splash;
      for (const q of [...this.enemies]) if (q !== e && Math.hypot(q.x - m.x, q.y - m.y) < rad + q.r) { this.logSrc = m.src ?? 'other'; this.damageEnemy(q, m.dmg * f); }
      // Torpedo: große Explosion mit Druckwelle (hörbar), Rakete: kleine
      if (def === TORPEDO) { this.explode(m.x, m.y, '#ffb070', 2.4); this.fx.add({ x: m.x, y: m.y, color: '#ffd27a', size: rad * 0.55, kind: 'ring', max: 0.45 }); }
      else this.explode(m.x, m.y, '#ffb070', 1.2, false);
    }
    this.fx.burst(m.x, m.y, def.stun ? '#8fe0ff' : '#ffd27a', m.mini ? 7 : 12, 180, 1.8, 'spark', 0.35);
  }

  /** toHull: Anteil, der den eigenen Schild umgeht und sofort die Hülle trifft (Thermal-Desintegrator) */
  /** k: Wirkung auf Schild (s) und Hülle (h) – Pulslaser Schildbrecher, Bolzenrepetierer Hüllenbrecher */
  /** Treffer durch die andere Fraktion (Test): Schild, dann Hülle; kein Eintrag ins Kampfprotokoll, keine Belohnung */
  private factionHit(e: Enemy, dmg: number): void {
    if (e.sys === 'kern') { e.flash = 0.08; this.factionHit(e.parent!, dmg * CORE_K); return; }
    if (e.kind === 'boss' && e.shielded) { e.flash = 0.05; return; }
    e.shT = 0;
    if (e.sh > 0) { const a = Math.min(e.sh, dmg); e.sh -= a; dmg -= a; e.shFlash = 0.18; }
    e.hp -= dmg;
    e.flash = 0.08;
    if (e.cl != null) this.breakCluster(e.cl);
    if (e.hp <= 0) this.killEnemy(e, false);
  }

  private damageEnemy(e: Enemy, dmg: number, bypass = 0.3, toHull = 0, k?: { s: number; h: number }): void {
    // offener Reaktor: der Schaden trifft das ganze Schiff, mehrfach
    if (e.sys === 'kern') { e.flash = 0.08; this.damageEnemy(e.parent!, dmg * CORE_K, bypass, toHull, k); return; }
    if (e.kind === 'boss' && e.shielded) { e.flash = 0.05; return; }
    // Hive: alle Fragmente gefunden – die Naht des Kerns ist bekannt
    if (this.coreWeak && e.nest) dmg *= 1.5;
    // Feuerleitung: das markierte Ziel nimmt von allem mehr Schaden
    if (this.flT > 0 && e === this.flE) dmg *= FL_MARK;
    // vom Störblitz gelähmt: Systeme und Schildregelung ausgefallen – nimmt mehr Schaden
    if (e.stun && e.stun > 0) dmg *= EMP_VULN;
    else if (e.ion && e.ion > 0) dmg *= ION_VULN;
    // Raketenboot unter deinem Beschuss (Schiff, Türme, Raketen, Staffel): Zielerfassung gestört – die Türme des
    // Frachters allein halten es nicht auf, sonst käme nie eine Salve
    if (e.lockT != null && dmg > 0 && this.logSrc !== 'ward') e.jam = 0.4;
    let d = e.shielded ? dmg * bypass : dmg;
    // Protokoll: was wirklich ankommt (höchstens, was Schild und Hülle noch hatten)
    const row = this.logRow();
    row.dmg += Math.min(d, Math.max(0, e.hp) + Math.max(0, e.sh));
    if (e.hp - Math.max(0, d - e.sh) <= 0 && e.hp > 0) row.kills++;
    const ks = k?.s ?? 1, kh = k?.h ?? 1;
    if (toHull > 0) { e.hp -= d * toHull * kh; d *= 1 - toHull; }
    // eigener Schild fängt zuerst ab (mit der Schildwirkung der Waffe; was durchgeht, trifft mit der Hüllenwirkung)
    e.shT = 0;
    if (e.sh > 0) {
      const a = Math.min(e.sh, d * ks);
      e.sh -= a;
      d -= a / ks;
      e.shFlash = 0.18;
    }
    e.hp -= d * kh;
    e.flash = 0.08;
    // Kha'ak: Treffer im Cluster lässt ihn aufbrechen; Abfangjäger springen nach Treffern weg
    if (e.cl != null) this.breakCluster(e.cl);
    if (e.kind === 'ka') e.jumpReq = true;
    if (e.hp <= 0) this.killEnemy(e, true);
    else sfx.hit(this.panAt(e.x));
  }

  private killEnemy(e: Enemy, byPlayer: boolean): void {
    if (!this.enemies.includes(e)) return;
    // spielbarer Anfang: dieses Schiff fällt erst, wenn es an der Reihe ist
    if (this.prolog?.keeps.has(e)) { e.hp = Math.max(1, e.max * 0.14); return; }
    if (e.boje) {
      this.enemies = this.enemies.filter((q) => q !== e);
      this.explode(e.x, e.y, '#ff8a5c', 1, true, e.r * 2.2, this.foeStyle(e));
      this.floats.add(e.x, e.y - 30, 'Boje getroffen', '#ffb547', 13);
      return;
    }
    // Türme gehen mit dem Schiff unter
    for (const q of this.enemies) if (q.parent === e) this.explode(q.x, q.y, '#ffb070', 0.6, false, this.visualR(q) * 0.9, this.foeStyle(q));
    this.enemies = this.enemies.filter((q) => q !== e && q.parent !== e);
    if (e.parent?.cap) this.capPartLost(e.parent, e);
    // letzter Treffer: einen Augenblick lang läuft die Zeit langsamer
    if (e.cap && byPlayer) this.slowT = 0.6;
    if (e.kind === 'boss' && !e.nest && !e.hive && !e.model) this.bigCd = 15;
    // Explosion in der Größe des Schiffsbilds; große Schiffe (Korvetten aufwärts) brechen in einer Folge von Explosionen
    // auseinander, bevor sie verglühen – statt sich einfach in Luft aufzulösen
    const vis = this.visualR(e);
    if (vis >= 60 && !e.parent && !e.nest && !e.hive && !e.plat) this.startDying(e, vis);
    else this.explode(e.x, e.y, SPEC[e.kind].color, e.kind === 'boss' ? 4 : Math.max(0.6, e.r / 10), true, vis * 1.1, this.foeStyle(e));
    if (e.elite) this.eliteDeath(e);
    // spielbarer Anfang: es zählt nur, was der eigene Jäger holt, nicht die Türme der Werft
    if (this.prolog && !e.parent && byPlayer && this.logSrc !== 'ward' && this.logSrc !== 'wing') this.prolog.onKill(e);
    if (!byPlayer || this.prologOn) return;
    this.kills++;
    this.score.bump(0.5, 2.5);
    this.gain(SPEC[e.kind].pts * (e.mini ? 0.5 : 1) * (e.elite ? 1.5 : 1) * (this.mutator?.id === 'bounty' ? 1.5 : 1), e.x, e.y, e.kind === 'boss' ? (e.mini ? 'Großziele' : 'Boss') : e.sys ? 'Schiffssysteme' : e.kind === 'turret' ? 'Geschütztürme' : e.elite ? 'Elite-Gegner' : 'Abschüsse');
    if (e.kind === 'cargo') {
      this.cargoKilled++;
      if (this.firstCargoT < 0) { this.firstCargoT = this.time; setGoal(this.goals, 'cargo45', this.time < 45); }
      this.floats.add(e.x, e.y - 40, `Piratenfrachter zerstört (${this.cargoKilled}/${CARGO_N})`, '#6be38f', 15);
    }
    if (e.nest && this.mission === 'nest' && !this.outcome) { this.bossKills++; this.winRound(); return; }
    if (e.nest && this.tube && !this.hiveEsc && !this.outcome) { this.bossKills++; this.startEscape(); return; }
    if (e.hive && this.tube) { this.sacsLeft = Math.max(0, this.sacsLeft - 1); this.stir(15); }
    if (e.kind === 'boss' && !e.mini) {
      this.bossKills++;
      setGoal(this.goals, 'boss30', this.bossT < 60);
      this.bossT = -1;
      buzz(120);
    }
    const chance = (this.mutator?.id === 'bounty' ? 0.3 : 0.14) * (e.elite ? 2.5 : 1);
    if (e.kind !== 'turret' && this.r() < chance) {
      const kinds: Pickup['kind'][] = ['repair', 'shield', 'missile'];
      // selten (jedes zehnte Fundstück, nur mit Raketenwerfern): Munitionskiste
      const kind = this.launchers.length && this.r() < 0.1 ? 'ammo' : kinds[Math.floor(this.r() * 3)];
      this.pickups.push({ x: e.x, y: e.y, kind, life: 12 });
    }
  }

  /** Ausweichen eines flinken Elite-Gegners: kräftiger Satz quer zur Flugbahn der Rakete */
  private dodgeMissile(e: Enemy, m: Missile): void {
    const v = Math.hypot(m.vx, m.vy) || 1, side = this.r() < 0.5 ? 1 : -1;
    const nx = (-m.vy / v) * side, ny = (m.vx / v) * side;
    e.vx += nx * 520; e.vy += ny * 520;
    e.x = clamp(e.x + nx * 26, 20, this.WW - 20); e.y = clamp(e.y + ny * 26, 20, this.WH - 20);
    e.dodgeCd = 3;
    this.fx.burst(e.x, e.y, ELITES.flink.color, 6, 160, 1, 'spark', 0.25);
    this.floats.add(e.x, e.y - 24, 'ausgewichen!', ELITES.flink.color, 12);
  }

  /** Splitter zerfällt, Rächer zündet, Kommandant fällt (Gruppe löst sich auf) */
  private eliteDeath(e: Enemy): void {
    if (e.elite === 'splitter') {
      for (let q = 0; q < 2; q++) {
        const a = e.ang + (q ? 1 : -1) * Math.PI / 2;
        const k = this.makeEnemy(this.smallKind, e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14);
        k.hp = k.max = k.max * 0.7; k.sh = k.shMax = k.shMax * 0.5;
        k.ang = a; k.vx = Math.cos(a) * 240; k.vy = Math.sin(a) * 240;
        k.grp = e.grp; k.wd = e.wd; k.target = e.target;
        k.brk = 0.6; k.brkA = a;
        this.enemies.push(k);
      }
      this.fx.burst(e.x, e.y, ELITES.splitter.color, 10, 200, 1.4, 'spark', 0.4);
    } else if (e.elite === 'raecher') {
      this.blasts.push({ x: e.x, y: e.y, t: BLAST_T, dmg: 20 * this.enemyDmg });
      this.floats.add(e.x, e.y - 26, 'Rächer – weg da!', ELITES.raecher.color, 13);
    } else if (e.elite === 'kommandant') {
      // Verbündete in seiner Nähe und aus seiner Gruppe: Schild weg, drehen ab und feuern kurz nicht
      let n = 0;
      for (const q of this.enemies) {
        if (q === e || q.parent || q.plat || q.hive || q.nest || q.kind === 'boss' || q.kind === 'cargo') continue;
        if (q.cmdBy !== e && (q.grp == null || q.grp !== e.grp)) continue;
        q.sh = 0; q.shT = 0; q.shFlash = 0.4; q.cmdBy = undefined;
        q.cd = Math.max(q.cd, 1.8);
        q.brk = 1.6 + this.r() * 0.8; q.brkA = Math.atan2(q.y - e.y, q.x - e.x);
        n++;
      }
      this.floats.add(e.x, e.y - 26, n ? 'Kommandant gefallen – Gruppe löst sich auf' : 'Kommandant gefallen', ELITES.kommandant.color, 13);
    }
  }

  /** Rächer-Sprengungen: zünden nach kurzer Zeit und treffen alles im Umkreis */
  private updateBlasts(dt: number): void {
    if (!this.blasts.length) return;
    const keep: typeof this.blasts = [];
    for (const b of this.blasts) {
      b.t -= dt;
      if (b.t > 0) { keep.push(b); continue; }
      this.explode(b.x, b.y, ELITES.raecher.color, 2.4);
      this.fx.add({ x: b.x, y: b.y, color: '#ffb070', size: BLAST_R / 6, kind: 'ring', max: 0.5 });
      if (this.outcome !== 'player' && this.gapOr(b.x, b.y, 12) < BLAST_R) this.damagePlayer(b.dmg);
      for (const w of this.wards) if (!w.dead && Math.hypot(this.wx(w) - b.x, this.wy(w) - b.y) < BLAST_R + 60) this.hitWard(w, b.dmg, b.x, b.y);
      this.logSrc = 'other';
      for (const q of [...this.enemies]) if (!q.parent && Math.hypot(q.x - b.x, q.y - b.y) < BLAST_R + q.r) this.damageEnemy(q, (q.max + q.shMax) * 0.4, 1);
    }
    this.blasts = keep;
  }

  /** Zeichengröße und Trefferform des eigenen Schiffs (wie in drawPlayer); null ohne geladenes Bild (z. B. in Tests) */
  private hullGeo(): { m: HullMask; sw: number; sh: number } | null {
    // je Takt einmal ermitteln (wird für Treffer und Nebel sehr oft gefragt)
    if (this.geoAt === this.time && this.geoMemo !== undefined) return this.geoMemo;
    this.geoAt = this.time;
    this.geoMemo = this.hullGeoNow();
    return this.geoMemo;
  }
  private geoAt = -1;
  private geoMemo: { m: HullMask; sw: number; sh: number } | null | undefined = undefined;
  private hullGeoNow(): { m: HullMask; sw: number; sh: number } | null {
    const spr = shipSprite(this.ship.sprite, this.ship.fallback);
    if (!spr) return null;
    const m = hullMaskOf(spr.img);
    if (!m) return null;
    const size = this.ship.size === 40 ? (shipArt() === 'ai' ? SPRITE_SIZE * 0.86 : SPRITE_SIZE) : this.ship.size;
    return { m, sw: size * (this.ship.aspect ?? 1), sh: size };
  }

  /** Abstand eines Punkts zur Außenhülle des eigenen Schiffs (0 = auf der Hülle); null ohne Trefferform */
  private hullGapAt(x: number, y: number): number | null {
    const geo = this.hullGeo();
    if (!geo) return null;
    const th = this.aimA + Math.PI / 2, c = Math.cos(th), s = Math.sin(th), dx = x - this.px, dy = y - this.py;
    return hullGap(geo.m, dx * c + dy * s, -dx * s + dy * c, geo.sw, geo.sh);
  }

  /** Abstand zur Hülle; ohne Trefferform der Abstand zur Mitte minus r (bisheriges Verhalten) */
  private gapOr(x: number, y: number, r: number): number {
    if (this.ship.aspect) return Math.hypot(this.px - x, this.py - y) - r;
    return this.hullGapAt(x, y) ?? Math.hypot(this.px - x, this.py - y) - r;
  }

  /** Schild: Treffergrenze liegt so weit vor der Hülle */
  private get shieldPad(): number { return clamp(this.ship.size * 0.04, 1.5, 30); }

  /** Schaden am Jäger: erst Schild, dann Hülle; vsShield > 1 trifft den Schild stärker (Kyon) */
  /**
   * Trifft ein Punkt das eigene Schiff? Sonst ein Kreis (Trefferradius); lange Schiffe (Träger) als Kapsel längs der
   * Flugrichtung – so trifft ein Schuss auf Bug oder Heck, nicht nur nahe der Mitte.
   */
  private onHull(x: number, y: number, pad: number): boolean {
    const asp = this.ship.aspect;
    if (!asp) {
      // Hülle aus dem Schiffsbild; mit Schild liegt die Grenze leicht außerhalb
      const g = this.hullGapAt(x, y);
      // innerhalb der Hülle ist der Abstand 0; ein negativer Spielraum (schmaler Laser) zählt dort wie 0
      if (g != null) return g <= Math.max(0, pad) + (this.shield > 0 ? this.shieldPad : 0);
      return Math.hypot(this.px - x, this.py - y) < this.ship.r + pad;
    }
    const dx = x - this.px, dy = y - this.py, c = Math.cos(this.aimA), s = Math.sin(this.aimA);
    const along = dx * c + dy * s, across = -dx * s + dy * c;
    // Rumpf ohne die Gitterstreben am Rand: gut vier Fünftel der Bildbreite
    const hw = this.ship.size * asp * 0.42, hl = this.ship.size / 2 - hw;
    return Math.hypot(Math.max(0, Math.abs(along) - hl), across) < hw + pad;
  }

  /**
   * Strahl (Abstand eines Punkts zur Strahllinie) trifft das eigene Schiff – beim Träger an Punkten längs des Rumpfs.
   * Liefert die getroffene Stelle (Rumpfachse) oder null.
   */
  private beamOnHull(dist: (x: number, y: number) => number, pad: number): [number, number] | null {
    const asp = this.ship.aspect;
    const geo = asp ? null : this.hullGeo();
    if (geo) {
      // Strahl trifft, sobald er einem Umrisspunkt der Hülle nahe kommt (getroffen wird dieser Punkt)
      const { m, sw, sh } = geo, th = this.aimA + Math.PI / 2, c = Math.cos(th), s = Math.sin(th);
      const lim = pad + (this.shield > 0 ? this.shieldPad : 0) + sw / m.w;
      let best: [number, number] | null = null, bd = lim;
      for (const [u, v] of m.edge) {
        const lx = (u - 0.5) * sw, ly = (v - 0.5) * sh;
        const x = this.px + lx * c - ly * s, y = this.py + lx * s + ly * c, d = dist(x, y);
        if (d < bd) { bd = d; best = [x, y]; }
      }
      return best;
    }
    if (!asp) return dist(this.px, this.py) < this.ship.r + pad ? [this.px, this.py] : null;
    const hw = this.ship.size * asp * 0.42, hl = this.ship.size / 2 - hw, c = Math.cos(this.aimA), s = Math.sin(this.aimA);
    for (let k = -1; k <= 1.0001; k += 0.1) {
      const x = this.px + c * hl * k, y = this.py + s * hl * k;
      if (dist(x, y) < hw + pad) return [x, y];
    }
    return null;
  }

  private damagePlayer(dmg: number, vsShield = 1, at?: [number, number], fxChance = 1): void {
    if (this.dashT > 0 || this.prolog?.still) return;
    this.shieldWait = (2.5 * this.sh.delay * this.ship.delay) / (1 + 0.5 * this.c('regen')) * (1 - this.m('delay'));
    // Treffer sitzen direkt am Schiff – Schild blitzt blau mit kleiner Welle, Hülle sprüht rote Funken
    const mark = !!at && Math.random() < fxChance;
    if (this.shield > 0) {
      const s = Math.min(this.shield, dmg * vsShield);
      this.shield -= s;
      dmg -= s / vsShield;
      this.shieldHit = 0.25;
      if (dmg <= 0) sfx.shield();
      if (mark) {
        const [x, y] = at!;
        this.fx.add({ x, y, color: '#dff6ff', size: 3.2, max: 0.12 });
        this.fx.add({ x, y, color: '#7fd8ff', size: 2.2, kind: 'ring', max: 0.32 });
        this.fx.burst(x, y, '#9fe6ff', 4, 90, 1, 'spark', 0.18);
      }
    }
    if (dmg > 0 && mark) {
      const [x, y] = at!;
      this.fx.burst(x, y, '#ff5a3a', 5, 150, 1.1, 'spark', 0.28);
      this.fx.burst(x, y, '#ffb070', 2, 90, 0.9, 'spark', 0.2);
    }
    if (dmg > 0) {
      // Hülle in Prozent: größere Schiffe halten entsprechend mehr aus
      this.hull = Math.max(this.prologOn ? 18 : 0, this.hull - dmg / (this.ship.hull * Math.max(0.5, 1 + this.m('hull')) * (1 + 0.25 * this.c('hull'))));
      this.shake = Math.max(this.shake, 0.2);
      sfx.hull();
      buzz(20);
    }
  }

  /**
   * Explosion: Trümmer, Funken, Feuerball, Rauch und Druckwelle. rad = Größe in Spielpunkten (etwa halbe Schiffslänge);
   * ohne Angabe aus size abgeleitet
   */
  private explode(x: number, y: number, color: string, size: number, sound = true, rad = 9 * size, style: ExplStyle = 'std'): void {
    explodeFx(this.fx, style, x, y, color, size, rad);
    this.shake = Math.max(this.shake, Math.min(0.5, 0.12 * size, 0.12 + rad / 1500));
    if (sound) sfx.explosion(size, this.panAt(x));
    else sfx.hit(this.panAt(x));
    // im Nebel: der Feuerball erhellt den Dunst ringsum (größer und heller als die Explosion selbst)
    this.flares.push({ x, y, r: Math.max(160, rad * 6), color: style === 'std' ? '#ffa04a' : EXPL[style].fire, t: 0, max: 0.55 + Math.min(1, rad / 250) });
  }

  /** Explosion eines Gegners: Machart seiner Fraktion (Testverbände der Hegemonie auch in anderen Einsätzen) */
  private foeStyle(e: Enemy): ExplStyle {
    return e.model?.startsWith('heg') ? 'heg' : this.side;
  }

  /** Stereo-Position (−1 links … 1 rechts) eines Weltpunkts auf dem Bildschirm */
  private panAt(x: number): number {
    return Math.max(-1, Math.min(1, (this.ws(x, this.py)[0] / Math.max(1, this.w)) * 2 - 1));
  }

  private finish(): GameResult {
    if (this.prologOn) return this.finishProlog();
    if (this.schoolCfg) return this.finishSchool();
    const r = this.finishCore();
    r.report = this.report();
    r.hullLeft = this.outcome === 'player' ? 0 : this.hull / 100;
    const lost: Partial<Record<string, number>> = {};
    for (const w of this.wings) if (w.state === 'dead') lost[w.ship] = (lost[w.ship] ?? 0) + 1;
    if (Object.keys(lost).length) r.wingLost = lost;
    return r;
  }

  /** Flugschule: keine Sterne, keine Punkte – nur Zeit und Bestzeit */
  private finishSchool(): GameResult {
    const c = this.schoolCfg!, s = this.school, ok = !!s?.done, b = schoolBest(c);
    return {
      success: ok,
      stars: 0,
      score: 0,
      points: 0,
      goals: [],
      headline: ok ? `Lektion ${SCHOOL_NAME[c]} geschafft` : 'Übung abgebrochen',
      lines: ok
        ? [['Testflug', fmtTime(s!.testTime)], ['Bestzeit', `${b != null ? fmtTime(b) : '–'}${this.schoolNew ? ' · neu' : ''}`]]
        : [['Station', `${(s?.st ?? 0) + 1} von ${s?.stations ?? 5}`]],
      school: true,
    };
  }

  private finishCore(): GameResult {
    if (this.mission !== 'geleit') return this.finishMission();
    const f = this.wards[0].hull / this.wards[0].max;
    let ok: boolean, stars: 0 | 1 | 2 | 3, headline: string;
    // vor der ersten Welle abgebrochen: null Wellen, nicht −1
    const waves = Math.max(0, this.wave + (this.outcome === 'win' ? 1 : 0));
    if (this.mode === 'endless') {
      ok = waves >= 3;
      stars = waves >= 10 ? 3 : waves >= 7 ? 2 : waves >= 4 ? 1 : 0;
      headline = `Welle ${this.wave + 1} erreicht`;
    } else {
      ok = this.outcome === 'win';
      stars = !ok ? 0 : f >= 0.85 ? 3 : f >= 0.55 ? 2 : 1;
      headline = ok ? 'Frachter in Sicherheit' : this.outcome === 'player' ? 'Jäger zerstört' : 'Frachter verloren';
    }
    if (!ok) for (const g of this.goals) if (g.id === 'nomissile' || g.id === 'tough' || g.id === 'hull80') g.done = false;
    const hull = `Frachter-Hülle ${Math.round(f * 100)} %`;
    const starRules = this.mode === 'endless'
      ? [4, 7, 10].map((n, i) => ({ text: this.rules.stars[i], ok: waves >= n, got: `${waves} Wellen` }))
      : [
        { text: this.rules.stars[0], ok, got: ok ? undefined : headline },
        { text: this.rules.stars[1], ok: ok && f >= 0.55, got: hull },
        { text: this.rules.stars[2], ok: ok && f >= 0.85, got: hull },
      ];
    return {
      success: ok,
      stars,
      starRules,
      breakdown: this.score.breakdown(),
      score: Math.round(f * 100),
      points: this.score.points,
      ...(this.mode === 'endless' ? { wave: this.wave + 1 } : {}),
      goals: this.goals.map((g) => ({ ...g })),
      headline,
      lines: [
        ...(this.mode === 'endless' ? [['Wellen', `${Math.max(0, this.wave)}`] as [string, string]] : []),
        ['Frachter-Hülle', `${Math.round(f * 100)} %`],
        ['Abschüsse', `${this.kills}`],
        ['Beste Kombo', `×${String(this.score.maxCombo).replace('.', ',')}`],
        ['Verbesserungen', `${Object.values(this.cards).reduce((a, b) => a + b, 0)}`],
      ],
    };
  }

  /** Auswertung der Einsätze: Sterne nach Einsatzziel, Zeilen passend zum Einsatz */
  private finishMission(): GameResult {
    const win = this.outcome === 'win';
    const w0 = this.wards[0];
    const f = w0 && !w0.dead ? w0.hull / w0.max : 0;
    const pct = (x: number) => `${Math.round(x * 100)} %`;
    const lost = this.outcome === 'player' ? 'Jäger zerstört' : '';
    let ok = win, stars: 0 | 1 | 2 | 3 = 0, headline = '', got: string[] = [], oks: boolean[] = [];
    const lines: [string, string][] = [];
    const mm = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    switch (this.mission) {
      case 'konvoi': {
        const n = win ? this.liveWards.length : 0;
        oks = [n >= 1, n >= 2, n >= 3];
        got = [`${n} am Tor`, `${n} am Tor`, `${n} am Tor`];
        headline = win ? (n === 3 ? 'Ganzer Konvoi in Sicherheit' : `${n} von 3 Frachtern in Sicherheit`) : lost || 'Konvoi verloren';
        lines.push(['Frachter am Tor', `${n} von 3`]);
        break;
      }
      case 'station':
        oks = [win, win && f >= 0.55, win && f >= 0.85];
        got = [win ? '' : lost || 'Station zerstört', pct(f), pct(f)];
        headline = win ? 'Station gehalten' : lost || 'Station zerstört';
        lines.push(['Stations-Hülle', pct(f)], ['Stationstürme', `${w0.tur.filter((t) => t.hp > 0).length} von 6`]);
        break;
      case 'flucht':
        oks = [win, win && f >= 0.35, win && f >= 0.6];
        got = [win ? '' : lost || 'Frachter verloren', pct(f), pct(f)];
        headline = win ? 'Sprung geglückt' : lost || 'Frachter verloren';
        lines.push(['Sprungantrieb', pct(this.charge)], ['Frachter-Hülle', pct(f)]);
        break;
      case 'bergung': {
        const n = this.crateDone;
        ok = win && n >= CRATES_MIN;
        oks = [ok, ok && n >= 6, ok && n >= CRATES];
        got = [`${n} geborgen`, `${n} geborgen`, `${n} geborgen`];
        headline = ok ? `${n} Container geborgen` : lost || (this.outcome === 'freighter' ? 'Bergungsschiff verloren' : 'Zu viele Container verloren');
        lines.push(['Container', `${n} von ${CRATES}`], ['Verloren', `${this.crateLost}`], ['Bergungsschiff', pct(f)]);
        break;
      }
      case 'ueberfall': {
        const n = this.cargoKilled;
        ok = win && n >= 1;
        oks = [n >= 1 && ok, n >= 2 && ok, n >= 3 && ok];
        got = [`${n} zerstört`, `${n} zerstört`, `${n} zerstört`];
        headline = ok ? (n === CARGO_N ? 'Ganzer Konvoi zerstört' : `${n} von ${CARGO_N} Frachtern zerstört`) : lost || 'Konvoi entkommen';
        lines.push(['Zerstört', `${n} von ${CARGO_N}`], ['Entkommen', `${this.cargoEscaped}`]);
        break;
      }
      case 'ueberleben': {
        const hf = this.outcome === 'player' ? 0 : this.hull / 100;
        if (this.mode === 'endless') {
          const waves = this.wave + (win ? 1 : 0);
          ok = waves >= 3;
          oks = [waves >= 4, waves >= 7, waves >= 10];
          got = oks.map(() => `${Math.max(0, waves)} Wellen`);
          headline = `Welle ${this.wave + 1} erreicht`;
          lines.push(['Wellen', `${Math.max(0, this.wave)}`]);
        } else {
          oks = [win, win && hf >= 0.5, win && hf >= 0.8];
          got = [win ? '' : lost, pct(hf), pct(hf)];
          headline = win ? 'Alle Wellen überstanden' : lost || 'Abgebrochen';
          lines.push(['Hülle', pct(hf)]);
        }
        break;
      }
      case 'hive': {
        const hf = this.hull / 100;
        oks = [win, win && this.unrestMax < UNREST_ALARM, win && this.wallHits <= 2];
        got = [win ? '' : lost || (this.hiveEsc ? 'Nicht entkommen' : 'Kern steht noch'), `Unruhe höchstens ${Math.round(this.unrestMax)} %`, `${this.wallHits}× Wand`];
        void hf;
        headline = win ? 'Hive zerstört – entkommen' : lost || (this.hiveEsc ? 'Im Hive verschüttet' : 'Kern steht noch');
        lines.push(['Zeit', mm(this.time)], ['Wand berührt', `${this.wallHits}×`], ['Höchste Unruhe', `${Math.round(this.unrestMax)} %`], ['Funde', `${this.relics.filter((q) => q.got).length}/${this.relics.length}`]);
        break;
      }
      case 'nest':
        oks = [win, win && this.time < 240, win && this.time < 150];
        got = [win ? '' : lost || 'Nest steht noch', mm(this.time), mm(this.time)];
        headline = win ? 'Nest ausgehoben' : lost || 'Nest steht noch';
        lines.push(['Zeit', mm(this.time)]);
        break;
    }
    stars = (oks.filter(Boolean).length as 0 | 1 | 2 | 3);
    if (!ok) { stars = 0; for (const g of this.goals) g.done = false; }
    const rules = this.rules.stars;
    return {
      success: ok,
      stars,
      starRules: rules.map((text, i) => ({ text, ok: oks[i] ?? false, got: got[i] || undefined })),
      breakdown: this.score.breakdown(),
      score: Math.round(f * 100),
      points: this.score.points,
      ...(this.mode === 'endless' ? { wave: this.wave + 1 } : {}),
      goals: this.goals.map((g) => ({ ...g })),
      headline,
      lines: [...lines, ['Abschüsse', `${this.kills}`], ['Beste Kombo', `×${String(this.score.maxCombo).replace('.', ',')}`]],
    };
  }

  result(): GameResult | null {
    return this.done;
  }

  abort(): GameResult {
    const r = this.finish();
    if (this.mode !== 'endless') { r.success = false; r.stars = 0; }
    for (const g of r.goals) g.done = false;
    r.headline = 'Rückzug';
    return r;
  }

  /** Für Tests */
  get state(): { wave: number; enemies: number; fHull: number; hull: number; outcome: string | null; choosing: boolean; time: number; mission: Mission; wards: number; charge: number; crates: number; cargo: number } {
    return { wave: this.wave, enemies: this.enemies.length, fHull: this.wards.reduce((a, w) => a + (w.dead ? 0 : w.hull), 0), hull: this.hull, outcome: this.outcome, choosing: !!this.choosing, time: this.time, mission: this.mission, wards: this.liveWards.length, charge: this.charge, crates: this.crateDone, cargo: this.cargoKilled };
  }

  // ---------- Darstellung ----------

  private cvParent: HTMLElement | null = null;
  draw(ctx: CanvasRenderingContext2D, now: number): void {
    const t = now / 1000;
    this.cvParent = ctx.canvas.parentElement;
    // Grundtransformation (Bildschirm, mit Pixeldichte) – für die Dunkelheit im Hive
    const screenXf = ctx.getTransform();
    // Kampf aus der Spielwelt: die Szene des Sektors dahinter, abgedunkelt; die Kamera verschiebt sie leicht
    const cx = (this.camX + this.w / 2 / this.zoom) / Math.max(1, this.WW), cy = (this.camY + this.h / 2 / this.zoom) / Math.max(1, this.WH);
    // Hive-Inneres auf der WebGL-Ebene: diese Fläche wird durchsichtig gelöscht (die Ebene liegt darunter); an der Öffnung
    // (Kulisse draußen sichtbar), ohne WebGL 2 oder ohne Texturen zeichnet alles wie bisher in 2D
    const T0 = this.tube;
    const glr = T0 && hiveBaked.wand && hiveBaked.saum && this.camY + this.h / this.zoom < T0.entryY - 60 ? hiveGL() : null;
    this.glOn = !!glr;
    if (glr) {
      const c2 = ctx.canvas, gc = glr.canvas;
      if (gc.nextSibling !== c2) { gc.className = 'mg-canvas'; gc.style.pointerEvents = 'none'; gc.dataset.gl = 'hive'; c2.parentElement?.insertBefore(gc, c2); }
      gc.style.visibility = '';
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c2.width, c2.height); ctx.restore();
    } else if (T0) { const gc = hiveGL.peek()?.canvas; if (gc) gc.style.visibility = 'hidden'; }
    // Hintergrund (Sektor-Szene bzw. eigener Schauplatz) auf einer WebGL-Ebene unter der Spielwelt: die Zeichen-Logik
    // zeichnet in eine Aufzeichnung, die Ebene spielt sie ab; diese Fläche wird durchsichtig gelöscht. Ohne WebGL 2 hier
    let shadeBelow = false;
    if (this.glOn) hideBelow(ctx.canvas);
    else {
      // dreht die Kamera mit, wird der Hintergrund als Quadrat um den Drehpunkt gezeichnet (deckt in jeder Lage alles ab)
      const bg = (c: CanvasRenderingContext2D) => {
        if (!this.camRot) { this.paintBackground(c, t, cx, cy); return; }
        const D = 2 * Math.max(Math.hypot(this.pivX, this.pivY), Math.hypot(this.w - this.pivX, this.h - this.pivY), Math.hypot(this.pivX, this.h - this.pivY), Math.hypot(this.w - this.pivX, this.pivY));
        c.save(); c.translate(this.pivX, this.pivY); c.rotate(this.camRot); c.translate(-D / 2, -D / 2);
        this.paintBackground(c, t, cx, cy, D, D);
        c.restore();
      };
      // Schattenkeile der Wracks gleich mit auf die WebGL-Ebene: riesige Flächen, die in 2D die Bildrate drücken
      const [bx0, by0, bx1, by1] = this.viewBox(0), near = this.cover.filter((w) => { const m = w.size * 2.6; return !w.piece && w.x + m > bx0 && w.x - m < bx1 && w.y + m > by0 && w.y - m < by1; });
      shadeBelow = drawBelow(ctx, (c) => {
        bg(c);
        if (!near.length) return;
        c.save(); this.applyRot(c); c.scale(this.zoom, this.zoom); c.translate(-this.camX, -this.camY);
        for (const w of near) drawWreck(c, w, this.lightA, this.zoom, ['shade']);
        c.restore();
      });
      if (!shadeBelow) bg(ctx);
    }
    ctx.save();
    if (this.shake > 0 && !document.documentElement.classList.contains('calm')) ctx.translate((Math.random() - 0.5) * 12 * this.shake, (Math.random() - 0.5) * 12 * this.shake);
    this.applyRot(ctx);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX, -this.camY);
    // Rand des Spielfelds (im Hive die Wände des Schlauchs)
    if (this.tube) this.drawTube(ctx, t);
    else {
      ctx.strokeStyle = 'rgba(110,220,205,0.12)';
      ctx.setLineDash([6, 10]);
      ctx.lineWidth = 1;
      ctx.strokeRect(0, 0, this.WW, this.WH);
      ctx.setLineDash([]);
    }
    if (this.gateT >= 0) this.drawGate(ctx, t);
    if (this.anomaly) drawAnomaly(ctx, this.anomaly, t);
    // Rumpfmaske für das Anstrahlen (nur mit Effekt-Ebene): alle Körper ab hier werden verkleinert mitgezeichnet
    const hullEnd = this.beginHull(ctx);
    for (const k of this.rocks) this.drawRock(ctx, k, t);
    for (const m of this.mines) this.drawMine(ctx, m, t);
    for (const p of this.pickups) this.drawPickup(ctx, p, t);
    if (this.crates.length) this.drawSalvage(ctx, t);
    this.smoke.draw(ctx);
    // Wracks auf der Spielebene: belichtet, mit Schlagschatten; frisch erschienen leuchten sie kurz auf
    // nur was im Bild liegt (mit Platz für den Schattenkeil)
    const [vx0, vy0, vx1, vy1] = this.viewBox(0);
    for (const w of this.cover) { const m = w.size * 2.6; if (w.x + m > vx0 && w.x - m < vx1 && w.y + m > vy0 && w.y - m < vy1) drawWreck(ctx, w, this.lightA, this.zoom, shadeBelow ? ['body', 'fx'] : undefined); }
    if (this.coverIntro > 0) for (const w of this.cover) drawWreckIntro(ctx, w, Math.min(1, this.coverIntro) * (0.6 + 0.4 * Math.sin(t * 6)));
    this.school?.drawWorld(ctx);
    this.prolog?.drawWorld(ctx, t);
    // ganz unten die Großkampfschiffe der Gegner (Xenon K, Träger, Nester samt Türmen) – auch unter dem Frachter
    for (const e of this.enemies) if (this.inBack(e)) this.drawFoe(ctx, e, t);
    this.drawWards(ctx, t);
    this.prolog?.drawProps(ctx, t);
    // Ebenen: ganz hinten die Großkampfschiffe (eigenes L/XL-Schiff, Xenon K, Träger, Nester samt ihren Türmen),
    // darüber alle kleineren Schiffe und die Staffel, ganz oben alle Schüsse, Strahlen und Explosionen
    const bigMe = this.bigPlayer;
    if (bigMe && this.outcome !== 'player') this.drawPlayer(ctx, t);
    this.drawDying(ctx);
    this.drawWreckBits(ctx);
    // Schluss des spielbaren Anfangs: Das eigene Schiff liegt im Vordergrund, die Xenon ziehen dahinter vorbei
    const vorn = !!this.prolog?.still;
    if (!bigMe && !vorn && this.outcome !== 'player') this.drawPlayer(ctx, t);
    // Staffel im Flug über dem eigenen Schiff (ohne Träger auch beim Start, den es dann nicht gibt)
    for (const w of this.wings) if (w.state === 'fly' || w.state === 'home' || (!this.ship.hullLayer && (w.state === 'in' || w.state === 'out'))) this.drawWing(ctx, w, t);
    this.drawClusterMass(ctx, t);
    this.prolog?.drawShade(ctx);
    for (const e of this.enemies) if (!this.inBack(e)) this.drawFoe(ctx, e, t);
    this.prolog?.drawTop(ctx);
    if (vorn) { this.jetPts = []; this.drawEngineGlows(ctx, 1); this.prolog!.drawUnder(ctx); this.drawPlayer(ctx, t); }
    hullEnd?.();
    if (!vorn) this.drawEngineGlows(ctx, 1);
    // Markierungen gehören zur Steuerung: in den Kamerafahrten des spielbaren Anfangs bleiben sie weg
    const marks = !this.prologOn || (this.prolog?.hudA ?? 0) > 0.5;
    if (marks) { this.drawSystems(ctx, t); this.drawCmdMarks(ctx, t); this.drawTargetMarks(ctx, t); this.drawRocketLocks(ctx, t); }
    this.drawBlasts(ctx, t);
    this.drawBeams(ctx, t);
    this.drawIons(ctx);
    this.drawZaps(ctx);
    // Effekt-Ebene (WebGL) über der Spielwelt: Dunkelheit im Hive, Teilchen, Nebel. Was darüber liegen muss (Lichter
    // und Schüsse im Hive, Schüsse im Nebel, schwebende Texte, Anzeigen, Tasten), kommt auf die Anzeigen-Fläche.
    // Ohne WebGL 2 wie bisher alles auf dieser Fläche
    const lay = this.layers(ctx), worldXf = ctx.getTransform();
    const glDark = !!lay && !!this.tube, glFog = !!lay && this.fog > 0.01;
    this.glShots = !!lay;
    // Hive: Dunkelheit über Wänden und Schiffen, Lichtkegel des Jägers; darüber leuchten Adern, Schläferaugen und Funde
    if (this.tube && !glDark) {
      this.drawHiveDark(ctx, screenXf);
      this.drawHiveLights(ctx, t);
    }
    // Geschosse über den Schiffen: die Türme liegen oben auf dem Rumpf, ihre Schüsse fliegen darüber hinweg
    const shots = (c: CanvasRenderingContext2D) => {
      this.drawShots(c);
      if (this.outcome !== 'player' && marks) { this.drawLock(c); this.drawMissileWarn(c, t); }
    };
    if (!glDark) shots(ctx);
    // spielbarer Anfang: Nacht am Tor, im Licht des Suchers und in der Stille
    const night = lay ? this.prolog?.night() ?? null : null;
    if (!night) this.prolog?.drawLights(ctx);
    if (!lay) { this.fx.draw(ctx); this.floats.draw(ctx, this.camRot); }
    ctx.restore();
    if (!glFog) { this.drawFog(ctx, t); this.drawShotsInFog(ctx); }
    if (lay) {
      lay.fx.render(this.fx.list, worldXf, ctx.canvas.width, ctx.canvas.height, {
        dark: glDark ? this.darkFrame(screenXf.a) : night ? { base: [2 / 255, 3 / 255, 9 / 255, night.a], light: night.light, coneR: night.R, hazeR: night.R * 0.92, coneHalf: night.half, glow: night.glow, gates: [], edgeY0: 0, edgeStep: 14, edgeN: 0, edges: this.glEdges, vig: [0, 0, 1, 2, 0] } : null,
        lights: { emit: this.emitBuf, n: this.collectLights(ctx.canvas.width, ctx.canvas.height) },
        fog: glFog ? this.fogFrame(ctx.canvas.width, ctx.canvas.height, t) : null,
        hull: hullEnd ? this.hullCv : null,
        bolts: this.boltFrame(),
        time: this.time,
        glow: camSettings().glow,
      });
      ctx = lay.hud;
      ctx.setTransform(worldXf);
      if (glDark) { this.drawHiveLights(ctx, t, true); shots(ctx); }
      if (night) this.prolog!.drawLights(ctx);
      this.floats.draw(ctx, this.camRot);
      ctx.setTransform(screenXf);
      if (glFog) this.drawShotsInFog(ctx, true);
    }
    if (this.prologOn) {
      // spielbarer Anfang: nur Richtungspfeile, Radar, Hülle und Steuerung – bei Kamerafahrten blenden sie aus
      const p = this.prolog, a = p?.hudA ?? 0;
      if (a > 0.02 && (lay || a > 0.5)) {
        this.drawIndicators(ctx); this.drawRadar(ctx); this.drawHullBars(ctx); this.drawControls(ctx, t);
        if (a < 0.98 && lay) { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = `rgba(0,0,0,${1 - a})`; ctx.fillRect(0, 0, this.w, this.h); ctx.restore(); }
      }
      if (p) p.drawHud(ctx); else { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, this.w, this.h); }
      return;
    }
    this.drawIndicators(ctx);
    this.drawCapPanel(ctx, t);
    this.drawRadar(ctx);
    this.drawHullBars(ctx);
    this.drawControls(ctx, t);
    if (this.school) this.school.drawHud(ctx); else this.drawProgress(ctx);
    if (this.logShow) this.drawHiveLog(ctx);
    if (this.tac) this.drawTac(ctx);
    this.drawCmdHud(ctx);
    if (this.banner > 0) {
      const a = Math.min(1, this.banner * 2) * Math.min(1, (this.bannerMax - this.banner) * 4);
      ctx.save();
      // klein und durchscheinend: darunter wird gekämpft
      ctx.globalAlpha = a * 0.78;
      ctx.textAlign = 'center';
      ctx.font = `700 ${this.bannerText === 'BOSS' ? 22 : 18}px "Chakra Petch", Barlow, sans-serif`;
      ctx.fillStyle = this.bannerText === 'BOSS' ? '#ff9aa4' : this.side === 'xenon' ? '#ff8a96' : this.side === 'khaak' ? '#d9a6ff' : '#ffc77a';
      // unter dem Schiffsriss, falls der gerade zu sehen ist
      const cp = this.quer ? null : this.capPanel(), by = this.quer ? this.h - 84 : Math.max(TOP + 236, cp ? cp.y + cp.h + 30 : 0);
      ctx.fillText(this.bannerText, this.w / 2, by);
      ctx.font = '500 12px Barlow, sans-serif';
      // lange Zeilen verkleinern, damit sie aufs Handy passen
      const sw = ctx.measureText(this.bannerSub).width;
      if (sw > this.w - 24) ctx.font = `500 ${Math.max(10, Math.floor((12 * (this.w - 24)) / sw))}px Barlow, sans-serif`;
      ctx.fillStyle = 'rgba(228,243,240,0.85)';
      ctx.fillText(this.bannerSub, this.w / 2, by + 17);
      ctx.restore();
    }
    if (this.choosing) this.drawCards(ctx);
    if (this.layEdit) this.drawLayout(ctx, t);
  }

  /**
   * Kha'ak-Cluster: dunkle Kristallmasse in den Lücken zwischen den Schiffen (umgedrehte Dreiecke), mit violett
   * glimmenden Kanten – sie hält den Verbund zusammen und zerspringt, sobald er aufbricht
   */
  private drawClusterMass(ctx: CanvasRenderingContext2D, t: number): void {
    if (!this.clusters.size) return;
    ctx.save();
    ctx.lineJoin = 'round';
    for (const c of this.clusters.values()) {
      if (!c.mass.length) continue;
      const ca = Math.cos(c.ang + Math.PI / 2), sa = Math.sin(c.ang + Math.PI / 2);
      ctx.beginPath();
      for (const tri of c.mass) {
        for (const [i, [x, y]] of tri.entries()) {
          const wx = c.x + x * ca - y * sa, wy = c.y + x * sa + y * ca;
          if (i) ctx.lineTo(wx, wy); else ctx.moveTo(wx, wy);
        }
        ctx.closePath();
      }
      ctx.fillStyle = '#1c1028';
      ctx.fill();
      // Facetten: von jeder Ecke ein feiner Grat zur Mitte
      ctx.strokeStyle = rgba('#3a2552', 0.9);
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      for (const tri of c.mass) {
        const mx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, my = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
        const cx = c.x + mx * ca - my * sa, cy = c.y + mx * sa + my * ca;
        for (const [x, y] of tri) { ctx.moveTo(cx, cy); ctx.lineTo(c.x + x * ca - y * sa, c.y + x * sa + y * ca); }
      }
      ctx.stroke();
      // glimmende Kanten (Kyon-Adern)
      ctx.beginPath();
      for (const tri of c.mass) {
        for (const [i, [x, y]] of tri.entries()) {
          const wx = c.x + x * ca - y * sa, wy = c.y + x * sa + y * ca;
          if (i) ctx.lineTo(wx, wy); else ctx.moveTo(wx, wy);
        }
        ctx.closePath();
      }
      ctx.strokeStyle = rgba('#b45cff', 0.45 + 0.2 * Math.sin(t * 4 + c.x * 0.01));
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Laserstrahlen der Xenon-Türme (Kha'ak: Kyon-Türme, violett): erst dünne, blinkende Ziellinie, dann der Strahl */
  private drawBeams(ctx: CanvasRenderingContext2D, t: number): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const kh = this.side === 'khaak';
    const [c1, c2, c3] = kh ? ['#a855f7', '#c98cff', '#f6ecff'] : ['#ff3b4a', '#ff7a84', '#fff0f0'];
    // Kyon-Strahl lädt: dünne, flackernde Ziellinie entlang der Blickrichtung
    for (const e of this.enemies) {
      if (e.kyT == null) continue;
      const k = 1 - e.kyT / (e.kind === 'kk' ? 0.6 : 0.35);
      ctx.strokeStyle = rgba('#c98cff', 0.2 + 0.4 * k * (0.6 + 0.4 * Math.sin(t * 50)));
      ctx.lineWidth = 0.8 + k;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      for (let q = e.kind === 'kk' ? -1 : 0; q <= (e.kind === 'kk' ? 1 : 0); q++) {
        const a = e.ang + q * 0.22;
        ctx.moveTo(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r);
        ctx.lineTo(e.x + Math.cos(a) * KYON_LEN, e.y + Math.sin(a) * KYON_LEN);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      // Kristall an der Spitze glüht auf
      ctx.fillStyle = rgba('#e0b8ff', 0.4 + 0.5 * k);
      ctx.beginPath();
      ctx.arc(e.x + Math.cos(e.ang) * e.r * 0.8, e.y + Math.sin(e.ang) * e.r * 0.8, 1.5 + 2.5 * k, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const e of this.enemies) {
      if (!e.beamT || e.beamT <= 0) continue;
      // feuernde Strahlen mit Effekt-Ebene dort (boltFrame); die Ladelinie bleibt hier
      if (this.glShots && e.beamT <= (e.beamDur ?? LASER_FIRE)) continue;
      const c = Math.cos(e.beamA!), sn = Math.sin(e.beamA!);
      const ex = e.x + c * (e.beamCut ?? beamLen(e)), ey = e.y + sn * (e.beamCut ?? beamLen(e));
      ctx.beginPath();
      // ab der Spitze des Laserrohrs
      ctx.moveTo(e.x + c * 26, e.y + sn * 26);
      ctx.lineTo(ex, ey);
      const dur = e.beamDur ?? LASER_FIRE;
      if (e.beamT > dur) {
        const k = 1 - (e.beamT - dur) / LASER_CHARGE;
        ctx.strokeStyle = rgba(c1, 0.25 + 0.35 * k * (0.6 + 0.4 * Math.sin(t * 40)));
        ctx.lineWidth = 1 + k;
        ctx.setLineDash([6, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (e.beamDur) {
        this.drawKyonBeam(ctx, e, t, 1);
      } else {
        const k = Math.min(1, e.beamT / 0.12, (LASER_FIRE - e.beamT) / 0.06);
        ctx.strokeStyle = rgba(c1, 0.35 * k);
        ctx.lineWidth = 14;
        ctx.stroke();
        ctx.strokeStyle = rgba(c2, 0.8 * k);
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.strokeStyle = rgba(c3, k);
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /**
   * Kyon-Strahl (Kha'ak-Großschiffe): weiter violetter Schein, flackernder Kern, Energiekugeln, die durch den Strahl zum
   * Ziel fließen, gleißender Austritt am Turm. k: Stärke; fogOnly: nur Schein und Kugeln (über dem Nebel)
   */
  private drawKyonBeam(ctx: CanvasRenderingContext2D, e: Enemy, t: number, k: number, fogOnly = false): void {
    const dur = e.beamDur ?? KYON_FIRE, a = e.beamA!, c = Math.cos(a), sn = Math.sin(a);
    const env = Math.min(1, e.beamT! / 0.15, (dur - e.beamT!) / 0.1);
    if (env <= 0) return;
    const x0 = e.x + c * 26, y0 = e.y + sn * 26, L = Math.max(0, (e.beamCut ?? beamLen(e)) - 26), x1 = x0 + c * L, y1 = y0 + sn * L;
    // stärkere Strahlen (Brutschiff) sind breiter
    const fl = (0.85 + 0.15 * Math.sin(t * 47 + e.x) * Math.sin(t * 29)) * ((e.beamK ?? 1) > 1 ? 1.3 : 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    const line = (w: number, col: string, al: number) => {
      ctx.strokeStyle = rgba(col, Math.min(1, al * env * k));
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    };
    line(46 * fl, '#7b2fd0', fogOnly ? 0.22 : 0.12);
    line(22 * fl, '#a855f7', fogOnly ? 0.3 : 0.28);
    if (!fogOnly) { line(8 * fl, '#c98cff', 0.75); line(2.4, '#f6ecff', 1); }
    // Energiekugeln fließen vom Turm zum Ziel
    const halo = glowSprite('#d7a8ff');
    const gap = 170, sp = 1250, off = (t * sp + e.x * 3) % gap;
    for (let d = off; d < L; d += gap) {
      const px = x0 + c * d, py = y0 + sn * d, pulse = 0.7 + 0.3 * Math.sin(d * 0.05 + t * 9);
      if (halo) { ctx.globalAlpha = Math.min(1, 0.8 * env * k * pulse); ctx.drawImage(halo, px - 20, py - 20, 40, 40); }
      if (!fogOnly) { ctx.globalAlpha = env; ctx.fillStyle = '#fbf4ff'; ctx.beginPath(); ctx.arc(px, py, 3.2 * pulse, 0, Math.PI * 2); ctx.fill(); }
    }
    // gleißender Austritt am Turm
    if (halo) { ctx.globalAlpha = Math.min(1, env * k * fl); ctx.drawImage(halo, x0 - 34, y0 - 34, 68, 68); }
    ctx.restore();
  }

  private drawShots(ctx: CanvasRenderingContext2D): void {
    if (this.smokeRings.length) this.drawSmokeRings(ctx);
    this.drawXlAim(ctx);
    if (this.xlTrails.length) this.drawXlTrails(ctx);
    if (this.muzzleZaps.length) for (const z of this.muzzleZaps) if (z.t >= 0) this.drawZap(ctx, z);
    // Bosonenlanze: kurz aufblitzender Strahl (über den Schiffen, wie die Geschosse); mit Effekt-Ebene dort (boltFrame)
    if (this.rails.length && !this.glShots) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const r of this.rails) {
        const k = r.t / (r.max ?? 0.22);
        ctx.beginPath();
        ctx.moveTo(r.x1, r.y1);
        ctx.lineTo(r.x2, r.y2);
        if (r.heavy) {
          // schwere L-Lanze (orange): dicker gleißender Schuss, dann knapp zwei Sekunden Nachglühen, das sanft erlischt –
          // der helle Kern verblasst zuerst, die Glut wird stetig schwächer und schmaler und flackert dabei leicht
          const q = 1 - k, env = Math.pow(k, 1.6), core = Math.max(0, 1 - q / 0.18) ** 2;
          const seed = r.seed ?? 0, flick = 0.82 + 0.18 * Math.sin(seed + q * 38) * Math.sin(seed * 1.7 + q * 21);
          ctx.strokeStyle = rgba(r.color, 0.38 * env * flick);
          ctx.lineWidth = 10 + 30 * core + 12 * env;
          ctx.stroke();
          ctx.strokeStyle = rgba(r.color, 0.85 * env * flick);
          ctx.lineWidth = 3 + 10 * core + 5 * env;
          ctx.stroke();
          ctx.strokeStyle = rgba('#fff2d0', 0.95 * core + 0.25 * env * flick);
          ctx.lineWidth = 1.5 + 4 * core + env;
          ctx.stroke();
        } else {
          // M-Lanze: schmaler, blasser Blitz
          ctx.strokeStyle = rgba(r.color, 0.4 * k);
          ctx.lineWidth = 1.5 + 4 * k;
          ctx.stroke();
          ctx.strokeStyle = rgba('#ffffff', 0.8 * k);
          ctx.lineWidth = 0.8 + 0.8 * k;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    // Strahlentürme: dünner, flackernder Dauerstrahl
    if (this.tBeams.length && !this.glShots) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const [x1, y1, x2, y2, col, bw] of this.tBeams) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = rgba(col ?? this.tw.color, 0.28);
        ctx.lineWidth = 5 * (bw ?? 1);
        ctx.stroke();
        // Schneidstrahl: weiter Hitzehof, ein heißer Saum in der Strahlfarbe (wächst mit der Wirkung), Glut an Austritt und Ziel
        if (bw) {
          ctx.strokeStyle = rgba(col ?? this.tw.color, 0.1);
          ctx.lineWidth = 16 * bw;
          ctx.stroke();
          for (const [gx, gy, r] of [[x1, y1, 7 * bw], [x2, y2, (10 + 4 * Math.random()) * bw]] as const) {
            const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
            g.addColorStop(0, rgba('#fff6e0', 0.95)); g.addColorStop(0.3, rgba(col ?? this.tw.color, 0.7)); g.addColorStop(1, rgba(col ?? this.tw.color, 0));
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.fill();
          }
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.strokeStyle = rgba(col ?? this.tw.color, 0.55 + 0.25 * Math.random());
          ctx.lineWidth = 2.2 * bw;
          ctx.stroke();
        }
        ctx.strokeStyle = rgba(bw ? '#fff4e0' : '#e8ffff', 0.75 + 0.25 * Math.random());
        ctx.lineWidth = 1.2 * (bw ? Math.sqrt(bw) : 1);
        ctx.stroke();
      }
      ctx.restore();
    }
    this.drawFireControl(ctx);
    this.drawHeld(ctx);
    // Lichtschein um jedes Geschoss: je dicker, desto größer und heller
    if (!this.glShots) this.drawShotGlow(ctx, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const b of this.glShots ? [] : this.bullets) {
      if (b.slug) {
        // Mass Driver: lange, dünne Leuchtspur hinter einem gleißenden Kern (Länge nach Tempo)
        const v = Math.hypot(b.vx, b.vy) || 1, L = Math.min(190, v * 0.11), ux = b.vx / v, uy = b.vy / v;
        ctx.lineCap = 'round';
        // breiter, schwacher Schein der Spur, darüber die schmale helle Spur
        for (const [w, a] of [[b.w * 4, 0.22], [b.w * 1.5, 0.85]] as const) {
          const g = ctx.createLinearGradient(b.x, b.y, b.x - ux * L, b.y - uy * L);
          g.addColorStop(0, rgba(b.color, a));
          g.addColorStop(0.35, rgba(b.color, a * 0.45));
          g.addColorStop(1, rgba(b.color, 0));
          ctx.strokeStyle = g;
          ctx.lineWidth = w;
          ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - ux * L, b.y - uy * L); ctx.stroke();
        }
        // gleißender Kern mit kurzem Leuchthof
        const halo = glowSprite(b.color);
        if (halo) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.7; ctx.drawImage(halo, b.x - 14, b.y - 14, 28, 28); ctx.restore(); }
        ctx.strokeStyle = '#f6fcff';
        ctx.lineWidth = b.w * 0.8;
        ctx.beginPath(); ctx.moveTo(b.x + ux * 3, b.y + uy * 3); ctx.lineTo(b.x - ux * 16, b.y - uy * 16); ctx.stroke();
        continue;
      }
      if (b.glow) {
        // Hetzer: schmale, glühende Leuchtspur mit hellem Kopf und weichem Hof
        const v = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / v, uy = b.vy / v, L = 34;
        const halo = glowSprite(b.color);
        if (halo) { ctx.save(); ctx.globalAlpha = 0.55; ctx.drawImage(halo, b.x - 11, b.y - 11, 22, 22); ctx.restore(); }
        for (const [wd, col, a, len] of [[b.w * 3.2, b.color, 0.28, L], [b.w * 1.4, b.color, 0.85, L * 0.8], [b.w * 0.6, '#fff6dc', 1, L * 0.45]] as const) {
          const g = ctx.createLinearGradient(b.x, b.y, b.x - ux * len, b.y - uy * len);
          g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
          ctx.strokeStyle = g; ctx.lineWidth = wd;
          ctx.beginPath(); ctx.moveTo(b.x + ux * 2, b.y + uy * 2); ctx.lineTo(b.x - ux * len, b.y - uy * len); ctx.stroke();
        }
        continue;
      }
      if (b.burn) {
        // Reißzahn: flackernde Flammenzunge hinter dem weißglühenden Kern – innen hell, außen orange bis rot
        const v = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / v, uy = b.vy / v, px = -uy, py = ux;
        const L = 80 + Math.random() * 25, fl = 0.85 + Math.random() * 0.3;
        for (const [wd, col, a] of [[b.w * 2.4, '#ff4a1c', 0.45], [b.w * 1.5, b.color, 0.8], [b.w * 0.7, '#fff0c8', 0.95]] as const) {
          const len = L * (wd / (b.w * 2.4)) ** 0.5;
          const g = ctx.createLinearGradient(b.x, b.y, b.x - ux * len, b.y - uy * len);
          g.addColorStop(0, rgba(col, a)); g.addColorStop(0.5, rgba(col, a * 0.45)); g.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = g;
          // Zunge: breit am Kern, spitz zum Ende, leicht gewellt
          const wob = Math.sin(this.time * 40 + b.x * 0.05) * wd * 0.35;
          ctx.beginPath();
          ctx.moveTo(b.x + px * wd * fl, b.y + py * wd * fl);
          ctx.quadraticCurveTo(b.x - ux * len * 0.5 + px * (wd * 0.6 + wob), b.y - uy * len * 0.5 + py * (wd * 0.6 + wob), b.x - ux * len, b.y - uy * len);
          ctx.quadraticCurveTo(b.x - ux * len * 0.5 - px * (wd * 0.6 - wob), b.y - uy * len * 0.5 - py * (wd * 0.6 - wob), b.x - px * wd * fl, b.y - py * wd * fl);
          ctx.closePath(); ctx.fill();
        }
      }
      if (b.w >= 5) {
        // Plasmakugel: glühender Kern mit Hof
        const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.w * 2.2);
        g.addColorStop(0, '#fff1d8');
        g.addColorStop(0.3, b.color);
        g.addColorStop(1, rgba(b.color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.w * 2.2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      if (b.split != null) {
        // Splittergranate: heller Kopf mit warmem Schweif – man sieht die Doppelstöße kommen, bevor sie zerplatzen
        const v = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / v, uy = b.vy / v, L = 30;
        const g = ctx.createLinearGradient(b.x, b.y, b.x - ux * L, b.y - uy * L);
        g.addColorStop(0, rgba('#ffd27a', 0.55)); g.addColorStop(1, rgba('#ff8a3a', 0));
        ctx.strokeStyle = g; ctx.lineWidth = b.w * 2.6;
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - ux * L, b.y - uy * L); ctx.stroke();
        ctx.fillStyle = rgba('#ffd28a', 0.4);
        ctx.beginPath(); ctx.arc(b.x, b.y, b.w * 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = b.w;
        ctx.beginPath(); ctx.moveTo(b.x + ux * 2, b.y + uy * 2); ctx.lineTo(b.x - ux * 9, b.y - uy * 9); ctx.stroke();
        continue;
      }
      if (b.shard) {
        // Splitter: glühender Faden, der im Flug abkühlt (hellgelb → orange → dunkelrot) und verblasst
        const v = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / v, uy = b.vy / v, age = clamp(1 - b.life / SHARD_LIFE, 0, 1);
        const col = shardColor(age), a = 1 - age * age, L = 10 + 12 * (1 - age);
        // langer, schwacher Nachglüh-Faden, darüber der kurze helle Kopf (ohne Farbverlauf – schnell)
        ctx.strokeStyle = rgba(col, 0.35 * a); ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - ux * L, b.y - uy * L); ctx.stroke();
        ctx.strokeStyle = rgba(col, 0.95 * a); ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - ux * L * 0.4, b.y - uy * L * 0.4); ctx.stroke();
        continue;
      }
      const v = Math.hypot(b.vx, b.vy) || 1, L = b.pflak ? 22 : b.from === 'p' ? 12 : 8;
      // Flakgranate: glühender Kopf und lange, warme Leuchtspur (gut zu sehen, wohin die Granaten fliegen)
      if (b.pflak) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = rgba('#ffd28a', 0.35);
        ctx.beginPath(); ctx.arc(b.x, b.y, b.w * 2.4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - (b.vx / v) * L, b.y - (b.vy / v) * L);
      ctx.strokeStyle = rgba(b.color, b.pflak ? 0.45 : 0.3);
      ctx.lineWidth = b.w * 3;
      ctx.stroke();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.w;
      ctx.stroke();
    }
    // Eigene Raketen: passend zur Bauart des Jägers als Bild, sonst als Leuchtpunkt
    const ownKind = fighterKind();
    const ownMissile = projectileSprite(`${ownKind}-rakete-ki`);
    if (!ownMissile) for (const m of this.missiles) {
      ctx.fillStyle = '#fff2c8';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (ownMissile) for (const m of this.missiles) {
      // Größe nach Raketenart: schwere größer, Lenkköpfe der Schwarmrakete klein; Störrakete mit blauem Schein
      const size = m.mini ? 11 : m.def.size;
      if (m.rise != null && m.rise > 0) { this.drawRisingMissile(ctx, m, ownMissile, size); continue; }
      ctx.save();
      ctx.translate(m.x, m.y);
      if (m.def.stun) {
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.7);
        g.addColorStop(0, rgba('#8fe0ff', 0.55));
        g.addColorStop(1, rgba('#8fe0ff', 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.rotate(Math.atan2(m.vy, m.vx) + Math.PI / 2);
      ctx.fillStyle = rgba(ownKind === 'argon' ? '#7fe8ff' : m.def.color, 0.6 + 0.3 * Math.random());
      ctx.beginPath();
      ctx.moveTo(-1.8, size * 0.46); ctx.lineTo(1.8, size * 0.46); ctx.lineTo(0, size * 0.46 + 4 + Math.random() * 5);
      ctx.closePath();
      ctx.fill();
      ctx.drawImage(ownMissile, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    for (const m of this.eMissiles) {
      if (m.torp) { this.drawTorpedo(ctx, m); continue; }
      const a = Math.atan2(m.vy, m.vx);
      ctx.save();
      ctx.translate(m.x, m.y);
      const img = projectileSprite('pirat-rakete-ki');
      if (img) {
        // Bild: Spitze zeigt im Bild nach oben, Flamme flackert am Heck
        ctx.rotate(a + Math.PI / 2);
        const size = m.small ? 16 : 24;
        ctx.fillStyle = rgba('#ff9a4a', 0.6 + 0.3 * Math.random());
        ctx.beginPath();
        ctx.moveTo(-2, size * 0.44); ctx.lineTo(2, size * 0.44); ctx.lineTo(0, size * 0.44 + 5 + Math.random() * 5);
        ctx.closePath();
        ctx.fill();
        ctx.drawImage(img, -size / 2, -size / 2, size, size);
      } else {
        ctx.rotate(a);
        ctx.fillStyle = '#2a1008';
        ctx.strokeStyle = '#ff8a5c';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(8, 0); ctx.lineTo(-6, 4); ctx.lineTo(-6, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      // Warnring: abschießen!
      ctx.strokeStyle = 'rgba(255,138,92,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawRock(ctx: CanvasRenderingContext2D, k: Rock, t: number): void {
    ctx.save();
    ctx.translate(k.x, k.y);
    ctx.rotate(k.rot);
    // Gestein; bei den Kha'ak wachsen lila Kristalle darauf (nur dort)
    const kh = this.side === 'khaak', hiveImg = this.tube ? projectileSprite(`hive-kristall-${'abcd'[Math.floor(k.rot * 7) % 4]}`) : null;
    // im Hive: Kristallsperren aus Hive-Kristallen statt Gestein
    if (hiveImg) {
      const size = k.r * 2.5;
      ctx.drawImage(hiveImg, -size / 2, -size / 2, size, size);
      if (k.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, k.flash * 4) * 0.6; ctx.drawImage(hiveImg, -size / 2, -size / 2, size, size); }
      ctx.restore();
      return;
    }
    const img = projectileSprite(k.spr ?? (kh ? `asteroid-kristall-${(k.v % 6) + 1}` : `asteroid-stein-${(k.v % 5) + 1}`));
    if (img) {
      // so groß, dass die deckende Fläche des Bilds der Trefferfläche entspricht
      const size = (k.r * 1.05) / Math.sqrt(spriteFill(img) / Math.PI);
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
      ctx.globalCompositeOperation = 'lighter';
      if (kh) {
        // Kristalle glimmen in eigenem Takt
        const cg = crystalGlow(img);
        if (cg) { ctx.globalAlpha = 0.22 + 0.2 * Math.sin(t * 1.6 + k.x * 0.01 + k.v); ctx.drawImage(cg, -size / 2, -size / 2, size, size); }
      }
      // Treffer: der Fels leuchtet kurz auf
      if (k.flash > 0) { ctx.globalAlpha = Math.min(1, k.flash / 0.08) * 0.45; ctx.drawImage(img, -size / 2, -size / 2, size, size); }
      ctx.restore();
      return;
    }
    ctx.beginPath();
    for (let i = 0; i < k.pts.length; i++) {
      const a = (i / k.pts.length) * Math.PI * 2, r = k.r * k.pts[i];
      i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(-k.r * 0.3, -k.r * 0.3, 0, 0, 0, k.r);
    g.addColorStop(0, '#4d443c');
    g.addColorStop(1, '#1a1612');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,230,200,0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  private drawMine(ctx: CanvasRenderingContext2D, m: Mine, t: number): void {
    const blink = m.armed >= 0 ? Math.sin(t * 40) > 0 : Math.sin(t * 3 + m.x) > 0.7;
    const img = projectileSprite('mine-ki');
    if (img) {
      // Bild-Grafik: dreht sich langsam, rote Lampe in der Mitte blinkt (scharf: schnell und hell), Wirkungskreis
      ctx.save();
      ctx.translate(m.x, m.y);
      if (m.armed >= 0) {
        ctx.strokeStyle = 'rgba(255,92,108,0.35)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 70, 0, Math.PI * 2);
        ctx.stroke();
      }
      // schwacher Warnschein, damit die dunkle Mine auch weit herausgezoomt auffällt
      const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, 22);
      halo.addColorStop(0, m.armed >= 0 ? 'rgba(255,92,108,0.35)' : 'rgba(255,181,71,0.28)');
      halo.addColorStop(1, 'rgba(255,181,71,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(t * 0.3 + m.y * 0.01);
      const size = 30;
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
      if (blink) {
        ctx.globalCompositeOperation = 'lighter';
        const r = m.armed >= 0 ? 7 : 4.5;
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        g.addColorStop(0, 'rgba(255,200,200,0.95)');
        g.addColorStop(0.35, 'rgba(255,60,70,0.8)');
        g.addColorStop(1, 'rgba(255,40,50,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.strokeStyle = m.armed >= 0 ? '#ff5c6c' : 'rgba(255,181,71,0.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6); ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 10); }
    ctx.stroke();
    ctx.fillStyle = '#1a1008';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = blink ? '#ff5c6c' : 'rgba(255,92,108,0.3)';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    if (m.armed >= 0) {
      ctx.strokeStyle = 'rgba(255,92,108,0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 70, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPickup(ctx: CanvasRenderingContext2D, p: Pickup, t: number): void {
    if (p.life < 3 && Math.sin(t * 16) < 0) return;
    const col = p.kind === 'repair' ? '#6be38f' : p.kind === 'shield' ? '#7fd8ff' : p.kind === 'ammo' ? '#ff9a4a' : '#ffd27a';
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(t * 1.5);
    ctx.fillStyle = rgba(col, 0.2);
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(10, 0); ctx.lineTo(0, 10); ctx.lineTo(-10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.rotate(-t * 1.5);
    ctx.fillStyle = col;
    ctx.font = '700 10px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.kind === 'repair' ? '+' : p.kind === 'shield' ? 'S' : p.kind === 'ammo' ? 'R+' : 'R', 0, 0.5);
    ctx.restore();
  }

  private drawGate(ctx: CanvasRenderingContext2D, t: number): void {
    const gx = this.gateX, gy = this.gateCy;
    const img = projectileSprite('sprungtor-ki');
    if (img) {
      // Bild-Grafik (von oben, flach im Raum): öffnet sich mit einem Lichtblitz, darüber ein sich drehender Lichtwirbel
      const open = Math.min(1, this.gateT / 0.6);
      const size = 300 * (0.55 + 0.45 * (1 - Math.pow(1 - open, 3)));
      ctx.save();
      ctx.translate(gx, gy);
      ctx.globalAlpha = open;
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
      ctx.globalCompositeOperation = 'lighter';
      ctx.rotate(t * 0.8);
      ctx.strokeStyle = 'rgba(160,230,255,0.35)';
      ctx.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(0, 0, size * (0.16 + k * 0.08), k * 2.1, k * 2.1 + 2.2);
        ctx.stroke();
      }
      const flash = Math.max(0, 1 - this.gateT * 1.6);
      if (flash > 0) {
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.5);
        g.addColorStop(0, `rgba(230,250,255,${0.9 * flash})`);
        g.addColorStop(1, 'rgba(120,200,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.translate(gx, gy);
    ctx.scale(1, 0.45);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 80);
    g.addColorStop(0, 'rgba(160,230,255,0.75)');
    g.addColorStop(0.6, 'rgba(60,140,255,0.25)');
    g.addColorStop(1, 'rgba(60,140,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 80, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9fe6ff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 70, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(t);
    ctx.strokeStyle = 'rgba(200,245,255,0.5)';
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, 54, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /** Schutzziele: Frachter, Bergungsschiff und Station samt Türmen und Hüllenbalken */
  private drawWards(ctx: CanvasRenderingContext2D, t: number): void {
    for (const w of this.wards) {
      if (w.dead) continue;
      if (w.kind === 'station') this.drawStation(ctx, w, t);
      else this.drawFreighter(ctx, w, t);
    }
  }

  private drawFreighter(ctx: CanvasRenderingContext2D, w: Ward, t: number): void {
    const x = this.wx(w), y = this.wy(w);
    const jump = this.gateT >= 0 && this.mission !== 'ueberfall';
    const shrink = jump ? Math.max(0, 1 - Math.max(0, this.gateT - 1.2) * 1.6) : 1;
    if (shrink <= 0) return;
    // Bergungsschiff: Abladezone als gestrichelter Ring
    if (w.kind === 'berger') {
      ctx.save();
      ctx.strokeStyle = rgba('#6be38f', this.towing ? 0.55 + 0.25 * Math.sin(t * 5) : 0.25);
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, TOW_DROP, t * 0.3, t * 0.3 + Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(shrink * this.fk, shrink * this.fk);
    const spr = projectileSprite('frachter-m-ki');
    if (spr) {
      // Bild-Grafik: Containerschiff, gut 105 px lang; vier flackernde Triebwerke; Treffer blitzen hell auf
      const size = 110;
      ctx.fillStyle = rgba('#ffa040', 0.5 + 0.3 * Math.random());
      // Flucht: Triebwerke aus, der Antrieb lädt (blaues Flackern am Heck)
      if (this.mission === 'flucht' && !jump) ctx.fillStyle = rgba('#7fd8ff', 0.25 + 0.5 * this.charge * Math.random());
      for (const fx of [-0.104, -0.053, 0.05, 0.105]) {
        const ex = fx * size, ey = 0.462 * size;
        ctx.beginPath();
        ctx.moveTo(ex - 2, ey); ctx.lineTo(ex + 2, ey); ctx.lineTo(ex, ey + 5 + Math.random() * 5 + (jump ? 10 : 0));
        ctx.closePath();
        ctx.fill();
      }
      ctx.drawImage(spr, -size / 2, -size / 2, size, size);
      if (w.flash > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.5;
        ctx.drawImage(spr, -size / 2, -size / 2, size, size);
      }
    } else {
      const col = w.flash > 0 ? '#ffffff' : w.kind === 'berger' ? '#6be38f' : '#5ff0d8';
      ctx.beginPath();
      ctx.moveTo(0, -48); ctx.lineTo(12, -36); ctx.lineTo(14, 34); ctx.lineTo(8, 46); ctx.lineTo(-8, 46); ctx.lineTo(-14, 34); ctx.lineTo(-12, -36);
      ctx.closePath();
      ctx.fillStyle = '#0c1d29';
      ctx.fill();
      ctx.strokeStyle = rgba(col, 0.22);
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      for (let k = 0; k < 4; k++) {
        for (const sd of [-1, 1]) {
          ctx.fillStyle = '#10283a';
          ctx.fillRect(sd * 15 - (sd < 0 ? 10 : 0), -24 + k * 13, 10, 11);
          ctx.strokeStyle = rgba('#8fd3ff', 0.7);
          ctx.lineWidth = 1;
          ctx.strokeRect(sd * 15 - (sd < 0 ? 10 : 0) + 0.5, -24 + k * 13 + 0.5, 9, 10);
        }
      }
      ctx.fillStyle = rgba('#7fd8ff', 0.6 + 0.3 * Math.sin(t * 25));
      ctx.fillRect(-7, 46, 5, 6 + Math.random() * 4);
      ctx.fillRect(2, 46, 5, 6 + Math.random() * 4);
    }
    // Flucht: Ladering des Sprungantriebs um den Frachter
    if (this.mission === 'flucht' && !jump) {
      ctx.strokeStyle = rgba('#7fd8ff', 0.25);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = rgba('#9fe6ff', 0.75 + 0.2 * Math.sin(t * 6));
      ctx.beginPath();
      ctx.arc(0, 0, 68, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.charge);
      ctx.stroke();
    }
    ctx.restore();
    if (!jump) this.drawWardTurrets(ctx, w);
    this.drawWardHull(ctx, w, x, y + 62 * this.fk, 60 * Math.min(this.fk, 1.6));
    if (this.wards.length > 1 || w.kind === 'berger') {
      ctx.save();
      ctx.font = '600 11px "Chakra Petch", Barlow, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(228,243,240,0.75)';
      ctx.fillText(w.kind === 'berger' ? 'Bergungsschiff' : w.name, x, y + 62 * this.fk + 18);
      ctx.restore();
    }
  }

  /** Station: Bild mit sechs Turmsockeln, darauf die Stationstürme; zerstörte Türme rauchen */
  private drawStation(ctx: CanvasRenderingContext2D, w: Ward, t: number): void {
    const x = this.wx(w), y = this.wy(w), S = w.size ?? STATION_SIZE;
    const spr = projectileSprite(w.spr ?? 'split-station-kern-mittel-ki');
    ctx.save();
    ctx.translate(x, y);
    if (w.rot) ctx.rotate(w.rot);
    if (spr) {
      ctx.drawImage(spr, -S / 2, -S / 2, S, S);
      if (w.flash > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.35;
        ctx.drawImage(spr, -S / 2, -S / 2, S, S);
      }
    } else {
      // Neon-Ersatz: Sechseck mit Speichen
      ctx.strokeStyle = w.flash > 0 ? '#ffffff' : '#ffb070';
      ctx.fillStyle = '#1a0f0a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 3; ctx.lineTo(Math.cos(a) * 52, Math.sin(a) * 52); }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (const tu of w.tur) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(tu.ox, tu.oy); ctx.stroke(); }
    }
    ctx.restore();
    this.drawWardTurrets(ctx, w);
    // Rauch über zerstörten Türmen
    for (const tu of w.tur) if (tu.hp <= 0 && Math.random() < 0.3) this.fx.add({ x: x + tu.ox + (Math.random() - 0.5) * 8, y: y + tu.oy, vy: -14, color: '#6a5a52', size: 2.4, max: 0.9 });
    if (!w.spr) this.drawWardHull(ctx, w, x, y + S / 2 + 6, 110);
    void t;
  }

  /** Abwehrtürme eines Schutzziels (zielen frei); Stationstürme mit Bild und eigenem Hüllenbalken */
  private drawWardTurrets(ctx: CanvasRenderingContext2D, w: Ward): void {
    const x = this.wx(w), y = this.wy(w), st = w.kind === 'station';
    // Station: Tau-Türme; Frachter und Bergungsschiff: Neutronen-Gatling
    const ts = turretSprite(st ? 'tau' : 'neutron', 'split-cobra');
    for (const tur of w.tur) {
      ctx.save();
      ctx.translate(x + tur.ox, y + tur.oy);
      if (st && tur.hp <= 0) {
        // zerstört: verkohlter Sockel
        ctx.fillStyle = '#1a1210';
        ctx.strokeStyle = 'rgba(255,92,108,0.6)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        continue;
      }
      if (ts) {
        const W = (st ? 30 : F_GAT.size * this.fk) / ts.d;
        ctx.rotate(tur.a + Math.PI / 2);
        ctx.drawImage(ts.img, -ts.px * W, -ts.py * W, W, W);
      } else {
        const r = st ? 8 : 4.5 * this.fk;
        ctx.fillStyle = '#0a1a24';
        ctx.strokeStyle = st ? '#ffb070' : '#9fe6ff';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(Math.cos(tur.a) * r * 0.6, Math.sin(tur.a) * r * 0.6);
        ctx.lineTo(Math.cos(tur.a) * r * 2, Math.sin(tur.a) * r * 2);
        ctx.stroke();
      }
      ctx.restore();
      if (st && tur.hp < tur.max) {
        ctx.fillStyle = 'rgba(14,30,44,0.85)';
        ctx.fillRect(x + tur.ox - 12, y + tur.oy + 16, 24, 3);
        ctx.fillStyle = tur.hp / tur.max > 0.5 ? '#ffb070' : '#ff5c6c';
        ctx.fillRect(x + tur.ox - 12, y + tur.oy + 16, 24 * (tur.hp / tur.max), 3);
      }
    }
  }

  /** Hüllenbalken unter einem Schutzziel */
  private drawWardHull(ctx: CanvasRenderingContext2D, w: Ward, x: number, y: number, width: number): void {
    const f = w.hull / w.max;
    ctx.fillStyle = 'rgba(14,30,44,0.85)';
    ctx.fillRect(x - width / 2, y, width, 4);
    ctx.fillStyle = f > 0.5 ? '#3fe0c5' : f > 0.25 ? '#ffb547' : '#ff5c6c';
    ctx.fillRect(x - width / 2, y, width * f, 4);
  }

  /** Container im Wrackfeld; geschleppt mit leuchtendem Traktorstrahl (die Wracks zeichnet die Deckung) */
  private drawSalvage(ctx: CanvasRenderingContext2D, t: number): void {
    for (const c of this.crates) {
      if (c.done) continue;
      if (c.tow) {
        // Traktorstrahl: flimmernde Doppellinie vom Jäger zum Container
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = rgba('#9ffff0', 0.25 + 0.15 * Math.sin(t * 20));
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(this.px, this.py); ctx.lineTo(c.x, c.y); ctx.stroke();
        ctx.strokeStyle = rgba('#e6fffb', 0.8);
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 5]);
        ctx.lineDashOffset = -t * 40;
        ctx.beginPath(); ctx.moveTo(this.px, this.py); ctx.lineTo(c.x, c.y); ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      // Container: Kasten mit Rippen und Warnstreifen, Leuchtpunkt blinkt
      ctx.fillStyle = '#3a2a18';
      ctx.strokeStyle = c.tow ? '#9ffff0' : '#ffb547';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-10, -7, 20, 14);
      ctx.strokeRect(-10, -7, 20, 14);
      ctx.strokeStyle = 'rgba(255,181,71,0.55)';
      for (const k of [-5, 0, 5]) { ctx.beginPath(); ctx.moveTo(k, -7); ctx.lineTo(k, 7); ctx.stroke(); }
      ctx.fillStyle = Math.sin(t * 5 + c.x) > 0 ? '#ffd27a' : '#6a4a20';
      ctx.fillRect(-2, -2, 4, 4);
      ctx.restore();
      if (c.hp < 60) {
        ctx.fillStyle = 'rgba(14,30,44,0.85)';
        ctx.fillRect(c.x - 11, c.y + 12, 22, 3);
        ctx.fillStyle = '#ffb547';
        ctx.fillRect(c.x - 11, c.y + 12, 22 * Math.max(0, c.hp / 60), 3);
      }
    }
  }

  /**
   * Nest aus Bildern: Module, Verbindungsblitze (Kha'ak), dann der Kern; zerstörte Brutöffnungen verkohlt und rauchend,
   * ein Modul ohne lebende Öffnung brennt aus und sein Blitz erlischt. false, solange die Bilder noch laden (dann
   * Neon-Zeichnung).
   */
  private drawNestSprites(ctx: CanvasRenderingContext2D, e: Enemy, t: number): boolean {
    const lay = NEST_LAYOUT[this.side === 'khaak' ? 'khaak' : 'xenon'];
    const core = projectileSprite(lay.core);
    const mods = lay.mods.map((m) => projectileSprite(m.name));
    if (!core || mods.some((m) => !m)) return false;
    const S = NEST_SCALE, size = 1024 * S;
    const alive = (x: number, y: number) => this.enemies.some((q) => q.parent === e && q.weapon === 'brut' && Math.abs(q.ox! - x * S) < 1 && Math.abs(q.oy! - y * S) < 1);
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.ang + Math.PI / 2);
    // Glimmen unter dem Nest
    softDot(ctx, 0, 60, 260, [[0, `rgba(${lay.glow},1)`], [1, `rgba(${lay.glow},0)`]], 0.18);
    for (const [i, m] of lay.mods.entries()) {
      const dead = m.opens.every(([x, y]) => !alive(x, y));
      ctx.globalAlpha = dead ? 0.5 : 1;
      ctx.drawImage(mods[i]!, m.x * S - size / 2, m.y * S - size / 2, size, size);
      ctx.globalAlpha = 1;
      // Kha'ak: lila Blitze vom Kern zum Modul – zucken ständig neu, erlöschen mit dem Modul
      if (m.link && !dead) this.drawNestBolt(ctx, m.link.from[0] * S, m.link.from[1] * S, m.link.to[0] * S, m.link.to[1] * S, t);
    }
    ctx.drawImage(core, -size / 2, -size / 2, size, size);
    if (e.flash > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.4;
      ctx.drawImage(core, -size / 2, -size / 2, size, size);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    // Brutöffnungen: lebende pulsieren, zerstörte sind verkohlt
    for (const m of lay.mods) for (const [x, y] of m.opens) {
      const ox = x * S, oy = y * S;
      if (alive(x, y)) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        softDot(ctx, ox, oy, 18, [[0, `rgba(${lay.glow},1)`], [1, `rgba(${lay.glow},0)`]], 0.35 + 0.25 * Math.sin(t * 3 + x));
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(12,8,12,0.85)';
        ctx.beginPath(); ctx.arc(ox, oy, 13, 0, Math.PI * 2); ctx.fill();
        if (Math.random() < 0.25) {
          const c = Math.cos(e.ang + Math.PI / 2), sn = Math.sin(e.ang + Math.PI / 2);
          this.fx.add({ x: e.x + ox * c - oy * sn + (Math.random() - 0.5) * 10, y: e.y + ox * sn + oy * c, vy: -16, color: '#5a4a46', size: 2.6, max: 1 });
        }
      }
    }
    // Schild um den Kern, solange Teile stehen
    if (e.shielded) {
      ctx.strokeStyle = rgba('#7fd8ff', 0.3 + 0.2 * Math.sin(t * 6));
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, e.r * 1.7, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    return true;
  }

  /** Turmplattform: Sockel (fest), darauf der drehende Turmkopf; beim Laden flackernde Ziellinien aus den Mündungen */
  private drawPlat(ctx: CanvasRenderingContext2D, e: Enemy, t: number): void {
    const d = e.plat!, base = projectileSprite(d.base), head = projectileSprite(d.head);
    ctx.save();
    ctx.translate(e.x, e.y);
    if (base) ctx.drawImage(base, -d.baseSize / 2, -d.baseSize / 2, d.baseSize, d.baseSize);
    else { ctx.strokeStyle = '#9b5cff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 32, 0, Math.PI * 2); ctx.stroke(); }
    ctx.rotate(e.ang + Math.PI / 2);
    if (head) {
      ctx.drawImage(head, -d.size / 2, -d.py * d.size, d.size, d.size);
      if (e.flash > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.45;
        ctx.drawImage(head, -d.size / 2, -d.py * d.size, d.size, d.size);
      }
    } else {
      ctx.fillStyle = '#2a1640'; ctx.strokeStyle = '#d9a6ff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -d.muzzle); ctx.stroke();
    }
    ctx.restore();
    if (e.plT != null) {
      const k = 1 - e.plT / d.charge, glow = d.color === '#ff3b4a' || d.color === '#ff5c6c' ? ['255,200,200', '255,59,74'] : ['240,210,255', '180,92,255'];
      ctx.save();
      // Kanonen laufen nur warm (Mündungsglühen), Strahlwaffen zeigen dazu die Ziellinie
      ctx.strokeStyle = rgba(d.fire === 'gun' ? '#000000' : d.color === '#ff3b4a' ? '#ff8a96' : '#c98cff', d.fire === 'gun' ? 0 : 0.2 + 0.45 * k * (0.6 + 0.4 * Math.sin(t * 50)));
      ctx.lineWidth = 0.8 + k * 1.4;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      for (const a of d.fan ? [-d.fan, 0, d.fan] : [0]) for (const sd of d.side) {
        const [mx, my] = this.platMuzzle(e, sd), aa = e.ang + a;
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + Math.cos(aa) * d.len, my + Math.sin(aa) * d.len);
      }
      ctx.stroke();
      // Mündungen glühen auf
      ctx.setLineDash([]);
      ctx.globalCompositeOperation = 'lighter';
      for (const sd of d.side) {
        const [mx, my] = this.platMuzzle(e, sd);
        softDot(ctx, mx, my, 6 + 8 * k, [[0, `rgba(${glow[0]},1)`], [1, `rgba(${glow[1]},0)`]], 0.9);
      }
      ctx.restore();
    }
  }

  /** Nebennest: Kristallbild, dreht sich langsam; Treffer blitzen hell */
  private drawHive(ctx: CanvasRenderingContext2D, e: Enemy, t: number): void {
    const img = projectileSprite(e.hive!.img), size = 190, col = this.side === 'khaak' ? '180,92,255' : '255,59,74';
    ctx.save();
    ctx.translate(e.x, e.y);
    softDot(ctx, 0, 0, size * 0.6, [[0, `rgba(${col},1)`], [1, `rgba(${col},0)`]], 0.16 + 0.06 * Math.sin(t * 2 + e.x));
    ctx.rotate(e.ang);
    if (img) {
      ctx.drawImage(img, -size / 2, -size / 2, size, size);
      if (e.flash > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.4; ctx.drawImage(img, -size / 2, -size / 2, size, size); }
    } else {
      ctx.strokeStyle = '#d9a6ff'; ctx.lineWidth = 2;
      ctx.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, r = k % 2 ? 30 : 60; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
  }

  /** Lila Blitz zwischen zwei Punkten: zwei zuckende Zickzack-Bahnen mit Schein, alle paar Hundertstel neu gewürfelt */
  private drawNestBolt(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, t: number): void {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const seed = Math.floor(t * 18) + Math.round(x1 * 7 + y1 * 13);
    const rnd = rng(seed);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let strand = 0; strand < 2; strand++) {
      const n = 6;
      const pts: [number, number][] = [[x1, y1]];
      for (let k = 1; k < n; k++) {
        const f = k / n, off = (rnd() - 0.5) * Math.min(14, len * 0.45);
        pts.push([x1 + dx * f + nx * off, y1 + dy * f + ny * off]);
      }
      pts.push([x2, y2]);
      for (const [w, col] of [[5, 'rgba(180,92,255,0.25)'], [2, 'rgba(217,166,255,0.85)'], [0.8, 'rgba(255,240,255,0.95)']] as const) {
        ctx.strokeStyle = col;
        ctx.lineWidth = strand ? w * 0.6 : w;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (const [px, py] of pts.slice(1)) ctx.lineTo(px, py);
        ctx.stroke();
      }
    }
    // Glühpunkte an beiden Anschlüssen
    for (const [px, py] of [[x1, y1], [x2, y2]]) softDot(ctx, px, py, 7, [[0, 'rgba(240,210,255,1)'], [1, 'rgba(180,92,255,0)']], 0.9);
    ctx.restore();
  }

  /** Nest: Neon-Wabe (Xenon: Metallringe mit rotem Auge; Kha'ak: Kristallstacheln mit violettem Kern) */
  private drawNest(ctx: CanvasRenderingContext2D, e: Enemy, t: number): void {
    if (this.drawNestSprites(ctx, e, t)) return;
    const kh = this.side === 'khaak', col = kh ? '#b45cff' : '#ff3b4a', r = e.r;
    ctx.save();
    ctx.translate(e.x, e.y);
    // Glimmen
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.2);
    g.addColorStop(0, rgba(col, 0.35));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2); ctx.fill();
    if (kh) {
      // Kristallstacheln, langsam drehend
      for (let k = 0; k < 9; k++) {
        const a = t * 0.08 + (k / 9) * Math.PI * 2, L = r * (1.25 + 0.25 * ((k * 7) % 3));
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath(); ctx.moveTo(-r * 0.28, 0); ctx.lineTo(0, -L); ctx.lineTo(r * 0.28, 0); ctx.closePath();
        ctx.fillStyle = '#2a1640';
        ctx.fill();
        ctx.strokeStyle = rgba('#d9a6ff', 0.75);
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      }
    } else {
      // drei Sechseck-Ringe, gegenläufig
      for (let ring = 0; ring < 3; ring++) {
        const rr = r * (1.25 - ring * 0.3), a0 = t * (ring % 2 ? -0.15 : 0.12);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) { const a = a0 + (k * Math.PI) / 3; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        ctx.closePath();
        ctx.fillStyle = ring === 0 ? '#1a1416' : 'rgba(40,30,34,0.9)';
        ctx.fill();
        ctx.strokeStyle = rgba('#ff8a96', 0.55 - ring * 0.1);
        ctx.lineWidth = 2;
        ctx.stroke();
        // leuchtende Segmente
        ctx.strokeStyle = rgba(col, 0.6 + 0.3 * Math.sin(t * 3 + ring));
        ctx.lineWidth = 3;
        for (let k = 0; k < 6; k += 2) {
          const a = a0 + (k * Math.PI) / 3, b = a0 + ((k + 1) * Math.PI) / 3;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); ctx.lineTo(Math.cos(b) * rr, Math.sin(b) * rr); ctx.stroke();
        }
      }
    }
    // Kern: pulsierendes Auge, beim Treffer hell
    const pulse = 0.75 + 0.25 * Math.sin(t * 4);
    const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.5);
    cg.addColorStop(0, e.flash > 0 ? '#ffffff' : kh ? '#f2e0ff' : '#ffd0d4');
    cg.addColorStop(0.4, rgba(col, pulse));
    cg.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2); ctx.fill();
    // Schild, solange Brutöffnungen oder Türme stehen
    if (e.shielded) {
      ctx.strokeStyle = rgba('#7fd8ff', 0.3 + 0.2 * Math.sin(t * 6));
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  /** Gegner zeichnen; kommt er gerade aus dem Tor (spielbarer Anfang), wächst er aus dem Wirbel heraus */
  private drawFoe(ctx: CanvasRenderingContext2D, e: Enemy, t: number): void {
    const k = this.prolog ? this.prolog.scaleOf(e.parent ?? e) : 1;
    if (k >= 1) { this.drawEnemy(ctx, e, t); return; }
    if (k <= 0) return;
    const [gx, gy] = this.prolog!.gate;
    ctx.save();
    ctx.translate(gx, gy); ctx.scale(k, k); ctx.translate(-gx, -gy);
    ctx.globalAlpha = Math.min(1, k * 1.6);
    this.drawEnemy(ctx, e, t);
    ctx.restore();
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, t: number): void {
    if (e.boje) { this.drawBuoy(ctx, e, t); return; }
    // Schiffssysteme sitzen im Schiffsbild; ihre Markierung kommt später über alle Rümpfe
    if (e.sys) return;
    // Hive: Schläfer liegen eingesponnen im Kokon (Bug zur Gangmitte); beim Aufwachen reißt er auf
    if (this.tube && e.sleep) {
      const v = Math.floor(Math.abs(e.sleep.x * 0.37 + e.sleep.y * 0.11)) % 2, coc = projectileSprite(v ? 'hive-kokon-b' : 'hive-kokon-a');
      if (coc) {
        const sz = e.r * 6.5 * (1 + 0.02 * Math.sin(t * 1.3 + e.sleep.y));
        ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.sleep.ang + (v ? Math.PI / 2 : 0));
        ctx.drawImage(coc, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
        return;
      }
    }
    if (e.nest) { this.drawNest(ctx, e, t); this.drawEnemyStatus(ctx, e); return; }
    if (e.plat) { this.drawPlat(ctx, e, t); this.drawEnemyStatus(ctx, e); return; }
    if (e.hive) { this.drawHive(ctx, e, t); this.drawEnemyStatus(ctx, e); return; }
    if (e.parent?.nest && e.weapon === 'brut' && projectileSprite(NEST_LAYOUT[this.side === 'khaak' ? 'khaak' : 'xenon'].core)) { this.drawEnemyStatus(ctx, e); return; }
    const s = SPEC[e.kind];
    const xen = this.side === 'xenon', kh = this.side === 'khaak';
    const base = e.kind === 'turret' ? (kh ? '#c77dff' : xen ? '#ff5c6c' : '#ffd27a') : e.kind === 'boss' ? (kh ? '#a855f7' : xen ? '#ff3b4a' : '#ffb547') : s.color;
    const col = e.flash > 0 ? '#ffffff' : base;
    // Blickrichtung (Bordkanonen und Boss-Sockel hängen daran)
    const a = e.ang + Math.PI / 2;
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.shielded && !e.cap) {
      ctx.strokeStyle = rgba('#7fd8ff', 0.35 + 0.2 * Math.sin(t * 6));
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      // Boss: Schild umschließt den ganzen Rumpf
      ctx.arc(0, 0, e.kind === 'boss' ? e.r * (xen || kh ? 2.4 : 2.1) : e.r + 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Brutkästen drehen nicht, sie sitzen fest auf dem Rumpf
    ctx.rotate(e.beamT && e.beamT > 0 ? e.beamA! + Math.PI / 2 : e.weapon === 'brut' ? e.parent!.ang + Math.PI / 2 : e.weapon === 'xl' || e.weapon === 'lgun' ? (e.aimA ?? e.parent!.ang) + Math.PI / 2 : e.parent ? Math.atan2(this.py - e.y, this.px - e.x) + Math.PI / 2 : a);
    const spr = enemySprite(this.spriteKey(e), this.side === 'pirate' ? 'pirat' : this.side);
    if (spr) {
      // Bild-Grafik: flackernde Triebwerke, Schiff, bei Treffern kurz hell aufblitzen
      const size = e.r * spr.scale;
      const ep = e.parent ? 0 : 0.35 + 0.65 * Math.min(1, Math.hypot(e.vx, e.vy) / Math.max(1, SPEC[e.kind].speed));
      if (ep > 0) for (const [i, fx] of spr.engines.xs.entries()) if (!e.cap || !this.jetDead(e.cap, fx)) drawJet(ctx, fx * size, spr.engines.y * size, Math.max(1.5, size / 26), Math.min(size, 100) * 0.42, spr.engines.color, ep, t, i * 1.3 + e.orbit * 5);
      const top = -size / 2 - spr.oy * size;
      // Elite: leuchtende Umrandung in der Farbe der Eigenschaft (Silhouette des Bilds, dahinter gezeichnet)
      if (e.elite) {
        const g = eliteGlow(spr.img, ELITES[e.elite].color), k = size * (1 + 2 * GLOW_PAD);
        ctx.globalAlpha = this.eliteAlpha(e);
        ctx.drawImage(g, -k / 2, top - size * GLOW_PAD, k, k);
        ctx.globalAlpha = 1;
      }
      if (e.cap) this.drawCapShield(ctx, e, spr.img, size, top, t);
      ctx.drawImage(e.cap?.sheet?.pick(this.devPx(ctx, size)) ?? spr.img, -size / 2, top, size, size);
      if (e.cap) this.drawCapDamage(ctx, e, t);
      if (e.weapon === 'xl') this.drawXlGlow(ctx, e, size, top, t);
      if (e.kind === 'schild' || e.kind === 'xs') {
        // Reichweite des Schutzschilds
        ctx.strokeStyle = rgba('#7fd8ff', 0.5);
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 9]);
        ctx.beginPath();
        ctx.arc(0, 0, 115, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (e.flash > 0) {
        // (Großkampfschiffe nur ganz schwach: sie werden dauernd getroffen, der Einschlag selbst ist zu sehen)
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = e.cap ? 0.08 : 0.55;
        ctx.drawImage(spr.img, -size / 2, top, size, size);
      }
      ctx.restore();
      this.drawEnemyStatus(ctx, e);
      return;
    }
    const r = e.r;
    ctx.beginPath();
    switch (e.kind) {
      case 'jaeger': ctx.moveTo(0, -r); ctx.lineTo(r * 0.9, r * 0.7); ctx.lineTo(0, r * 0.3); ctx.lineTo(-r * 0.9, r * 0.7); break;
      case 'kanone': for (let k = 0; k < 6; k++) { const q = (k / 6) * Math.PI * 2; ctx.lineTo(Math.cos(q) * r, Math.sin(q) * r * 1.15); } break;
      case 'rakete': ctx.moveTo(0, -r); ctx.lineTo(r * 0.6, -r * 0.2); ctx.lineTo(r * 0.6, r); ctx.lineTo(-r * 0.6, r); ctx.lineTo(-r * 0.6, -r * 0.2); break;
      case 'schild': case 'xs': ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2); break;
      case 'n': ctx.moveTo(0, -r); ctx.lineTo(r * 0.8, r * 0.8); ctx.lineTo(-r * 0.8, r * 0.8); break;
      case 'p': ctx.moveTo(0, -r * 1.4); ctx.lineTo(r * 0.45, -r * 0.3); ctx.lineTo(r * 0.5, r * 1.1); ctx.lineTo(-r * 0.5, r * 1.1); ctx.lineTo(-r * 0.45, -r * 0.3); break;
      case 'm': ctx.moveTo(0, -r * 1.2); ctx.lineTo(r * 0.5, -r * 0.2); ctx.lineTo(r, r); ctx.lineTo(0, r * 0.5); ctx.lineTo(-r, r); ctx.lineTo(-r * 0.5, -r * 0.2); break;
      case 'turret':
        if (e.weapon === 'plasma') { ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2); ctx.moveTo(r * 0.3, -r * 0.6); ctx.lineTo(r * 0.3, -r * 1.3); ctx.moveTo(-r * 0.3, -r * 0.6); ctx.lineTo(-r * 0.3, -r * 1.3); break; }
        if (e.weapon === 'brut') { for (let k = 0; k < 6; k++) { const q = (k / 6) * Math.PI * 2; ctx.lineTo(Math.cos(q) * r * 0.9, Math.sin(q) * r * 0.9); } ctx.closePath(); ctx.moveTo(r * 0.45, 0); ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2); break; }
        if (e.weapon === 'laser') { ctx.moveTo(0, -r * 1.7); ctx.lineTo(r * 0.7, r * 0.7); ctx.lineTo(-r * 0.7, r * 0.7); ctx.lineTo(0, -r * 1.7); break; }
        ctx.rect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4); ctx.moveTo(0, -r * 0.7); ctx.lineTo(0, -r * 1.5); break;
      // Kha'ak: kantige Kristallformen ohne Flügel und Triebwerke
      case 'ks': ctx.moveTo(0, -r); ctx.lineTo(r * 0.75, r * 0.55); ctx.lineTo(0, r * 0.25); ctx.lineTo(-r * 0.75, r * 0.55); break;
      case 'kj': ctx.moveTo(0, -r); ctx.lineTo(r * 0.35, -r * 0.2); ctx.lineTo(r * 0.95, r * 0.7); ctx.lineTo(0, r * 0.45); ctx.lineTo(-r * 0.95, r * 0.7); ctx.lineTo(-r * 0.35, -r * 0.2); break;
      case 'ka': ctx.moveTo(0, -r * 1.2); ctx.lineTo(r * 0.45, 0); ctx.lineTo(r * 0.7, r * 0.8); ctx.lineTo(0, r * 0.35); ctx.lineTo(-r * 0.7, r * 0.8); ctx.lineTo(-r * 0.45, 0); break;
      case 'kk': ctx.moveTo(0, -r * 1.1); ctx.lineTo(r * 0.6, -r * 0.5); ctx.lineTo(r, r * 0.3); ctx.lineTo(r * 0.45, r); ctx.lineTo(-r * 0.45, r); ctx.lineTo(-r, r * 0.3); ctx.lineTo(-r * 0.6, -r * 0.5); break;
      case 'boss':
        if (kh) { for (let k = 0; k < 8; k++) { const q = (k / 8) * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? r * 0.75 : r * 1.25; ctx.lineTo(Math.cos(q) * rr, Math.sin(q) * rr); } break; }
        if (xen) for (let k = 0; k < 6; k++) { const q = (k / 6) * Math.PI * 2 + Math.PI / 6; ctx.lineTo(Math.cos(q) * r, Math.sin(q) * r); }
        else { ctx.moveTo(0, -r * 1.5); ctx.lineTo(r * 0.7, -r * 0.6); ctx.lineTo(r * 0.8, r); ctx.lineTo(0, r * 1.3); ctx.lineTo(-r * 0.8, r); ctx.lineTo(-r * 0.7, -r * 0.6); }
        break;
    }
    ctx.closePath();
    if (e.elite) {
      // Elite: leuchtende Umrandung der Neon-Form
      ctx.save();
      ctx.globalAlpha = this.eliteAlpha(e);
      ctx.shadowColor = ELITES[e.elite].color;
      ctx.shadowBlur = 12;
      ctx.strokeStyle = ELITES[e.elite].color;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = kh ? '#140a1e' : '#1a0c10';
    ctx.fill();
    ctx.strokeStyle = rgba(col, 0.25);
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = e.kind === 'boss' ? 2.2 : 1.5;
    ctx.stroke();
    if (e.kind === 'schild' || e.kind === 'xs') {
      ctx.strokeStyle = rgba('#7fd8ff', 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, 115, 0, Math.PI * 2);
      ctx.setLineDash([3, 9]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (xen || kh || e.kind === 'boss') {
      ctx.fillStyle = rgba(kh ? '#c77dff' : xen ? '#ff3b4a' : '#ffb547', 0.6 + 0.4 * Math.sin(t * 8 + e.orbit));
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    this.drawEnemyStatus(ctx, e);
  }

  /** Schild-Aufblitzen sowie Hülle und Schild als feine Linien über dem Gegner (Deckkraft einstellbar) */
  /** Deckkraft der Elite-Umrandung: leicht atmend; der Rächer pulst schnell, wenn er angeschlagen ist */
  private eliteAlpha(e: Enemy): number {
    if (e.elite === 'raecher' && e.hp < e.max * 0.5) return 0.55 + 0.45 * Math.sin(this.time * 14);
    return 0.8 + 0.2 * Math.sin(this.time * 3 + e.orbit);
  }

  /** Rächer-Sprengung vor dem Zünden: roter Kreis, der sich zusammenzieht und immer schneller pulst */
  private drawBlasts(ctx: CanvasRenderingContext2D, t: number): void {
    for (const b of this.blasts) {
      const k = 1 - b.t / BLAST_T, pulse = 0.5 + 0.5 * Math.sin(t * (10 + k * 30));
      ctx.fillStyle = rgba(ELITES.raecher.color, 0.06 + 0.12 * k * pulse);
      ctx.beginPath(); ctx.arc(b.x, b.y, BLAST_R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = rgba(ELITES.raecher.color, 0.5 + 0.4 * pulse);
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(b.x, b.y, BLAST_R, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = rgba('#ffe0c0', 0.6 + 0.4 * pulse);
      ctx.beginPath(); ctx.arc(b.x, b.y, 4 + 8 * k, 0, Math.PI * 2); ctx.fill();
    }
  }

  private drawEnemyStatus(ctx: CanvasRenderingContext2D, e: Enemy): void {
    const base = SPEC[e.kind].color;
    // Kommandant: feine goldene Linie zu jedem Verbündeten, dessen Schild er lädt
    if (e.cmdBy) {
      ctx.strokeStyle = rgba(ELITES.kommandant.color, 0.28);
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.cmdBy.x, e.cmdBy.y); ctx.stroke();
    }
    // Störblitz: lahmgelegt – flackernder, türkiser Ionenschimmer um das Schiff, verblasst zum Ende hin
    if ((e.stun && e.stun > 0) || (e.ion && e.ion > 0)) {
      const k = Math.min(1, Math.max(e.stun ?? 0, e.ion ?? 0) / 0.3), fl = 0.55 + 0.45 * Math.abs(Math.sin(this.time * 37 + e.orbit * 5));
      const g = ctx.createRadialGradient(e.x, e.y, e.r * 0.3, e.x, e.y, e.r * 1.5);
      g.addColorStop(0, `rgba(150,255,245,${(0.18 * k * fl).toFixed(3)})`);
      g.addColorStop(1, 'rgba(150,255,245,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Schild-Aufblitzen: Treffer auf den Schild zeigen eine dünne Blase
    if (e.shFlash > 0 && !e.cap) {
      ctx.strokeStyle = rgba('#8fe0ff', e.shFlash * 2.5);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r * (e.kind === 'boss' ? 1.6 : 1.5), 0, Math.PI * 2);
      ctx.stroke();
    }
    // Hülle und Schild: zwei feine Linien über dem Gegner, Deckkraft einstellbar; unbeschädigt noch blasser
    const alpha = this.barAlpha * (e.hp < e.max || e.sh < e.shMax ? 1 : 0.45);
    if (alpha > 0.01 && !(e.cap && e === this.capShown)) {
      const bw = e.kind === 'boss' ? 80 : Math.max(18, e.r * 2.2), by = e.y - e.r - (e.kind === 'boss' ? 30 : 9);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(14,30,44,0.9)';
      ctx.fillRect(e.x - bw / 2, by - 3, bw, 5);
      if (e.shMax > 0) { ctx.fillStyle = '#8fe0ff'; ctx.fillRect(e.x - bw / 2, by - 3, bw * (e.sh / e.shMax), 2); }
      ctx.fillStyle = base;
      ctx.fillRect(e.x - bw / 2, by, bw * Math.max(0, e.hp / e.max), 2);
      ctx.restore();
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, t: number): void {
    // Drohnen
    const dImg = projectileSprite('split-drohne-ki');
    for (let k = 0; k < this.droneN; k++) {
      const [dx, dy] = this.dronePos(k);
      const img = dImg;
      if (img) {
        // Bild-Grafik: Split-Drohne, Bug zum Ziel, flackernde Düse
        const size = 24;
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate((this.droneAim[k] ?? this.aimA) + Math.PI / 2);
        ctx.fillStyle = rgba('#ffa040', 0.5 + 0.3 * Math.random());
        ctx.beginPath();
        ctx.moveTo(-1.2, 0.4 * size); ctx.lineTo(1.2, 0.4 * size); ctx.lineTo(0, 0.4 * size + 3 + Math.random() * 3);
        ctx.closePath();
        ctx.fill();
        ctx.drawImage(img, -size / 2, -size / 2, size, size);
        ctx.restore();
        continue;
      }
      ctx.fillStyle = '#1a1030';
      ctx.strokeStyle = '#b690ff';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(dx, dy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Strahler: Strahlen unter dem Schiff
    if (this.beams.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const [x1, y1, x2, y2] of this.beams) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = rgba(this.wpn.color, 0.3);
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.strokeStyle = rgba('#e8ffff', 0.85 + 0.15 * Math.random());
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.restore();
    }
    const asp = this.ship.aspect;
    ctx.save();
    ctx.translate(this.px, this.py);
    if (this.dashT > 0) ctx.globalAlpha = 0.55;
    // keine Schildblase: Treffer blitzen direkt am Schiff auf, der Schild steht als Balken am unteren Bildrand
    ctx.rotate(this.aimA + Math.PI / 2);
    // Flamme nach Schub (driftet der Jäger ohne Schub, glimmen die Düsen nur)
    const thrust = Math.min(1.6, 0.15 + this.thrust * (1 + this.cruise * 0.6));
    const sprite = shipSprite(this.ship.sprite, this.ship.fallback);
    if (sprite) {
      // Bild-Grafik: flackernde Triebwerksflammen hinter den Düsen, darüber das Schiff.
      // Jäger: KI-Bilder füllen das Bild fast ganz aus, die gerenderten haben mehr Rand – daher kleiner gezeichnet.
      const size = this.ship.size === 40 ? (shipArt() === 'ai' ? SPRITE_SIZE * 0.86 : SPRITE_SIZE) : this.ship.size;
      const { xs, y, color, w: ew, neck } = sprite.engines;
      const fw = ew ? ew * size : size / 22, rot = this.aimA + Math.PI / 2, rc = Math.cos(rot), rs = Math.sin(rot);
      this.jetPts = [];
      const an = this.prolog?.flame ?? 1;
      if (an > 0.02) for (const [i, fx] of xs.entries()) {
        const ex = fx * size, ey = y * size;
        drawJet(ctx, ex, ey, fw, Math.min(size, 120) * 0.6 * an, color, thrust, t, i * 1.7, neck);
        this.jetPts.push({ x: this.px + ex * rc - ey * rs, y: this.py + ex * rs + ey * rc, w: fw, col: color });
      }
      // lange Schiffe (Träger): Bild im eigenen Seitenverhältnis, size ist die Länge
      const sw = size * (asp ?? 1);
      this.drawBellyGlow(ctx);
      ctx.drawImage(sprite.img, -sw / 2, -size / 2, sw, size);
      if (this.prolog?.still) { const ch = charred(sprite.img); if (ch) { ctx.globalAlpha = 0.28; ctx.drawImage(ch, -sw / 2, -size / 2, sw, size); ctx.globalAlpha = 1; } }
      // Träger: startende und landende Schiffe liegen zwischen Schiffsbild und Rumpf-Ebene – auf dem Flugdeck
      // sichtbar, unter den roten Panzerplatten verdeckt
      const layer = this.ship.hullLayer ? projectileSprite(this.ship.hullLayer + '-ki') : null;
      if (layer && this.wings.some((w) => w.state === 'in' || w.state === 'out')) {
        ctx.save();
        ctx.rotate(-(this.aimA + Math.PI / 2));
        ctx.translate(-this.px, -this.py);
        for (const w of this.wings) if (w.state === 'in' || w.state === 'out') this.drawWing(ctx, w, t);
        ctx.restore();
        ctx.drawImage(layer, -sw / 2, -size / 2, sw, size);
      }
      if (this.pL.length) this.drawLTurrets(ctx, sprite.img, size);
      if (this.odT > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.3 + 0.2 * Math.sin(t * 30);
        ctx.drawImage(sprite.img, -sw / 2, -size / 2, sw, size);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }
    } else {
      ctx.scale(this.ship.size / 40, this.ship.size / 40);
      drawJet(ctx, 0, 10, 2.6, 22, '#9ffff0', thrust, t);
      drawFighterVector(ctx);
    }
    ctx.restore();
    // eigene Türme (zielen frei)
    const c = Math.cos(this.aimA + Math.PI / 2), sn = Math.sin(this.aimA + Math.PI / 2);
    // gehaltener Befehlsknopf: die Türme dieser Gruppe leuchten auf dem Schiff auf
    const held = this.orderDrag?.which;
    const glowOf = (tur: { L?: boolean; g?: number }) => !!held && (held === `g${tur.g}` || (tur.g == null && (held === 'm' ? !tur.L : held === 'l' && !!tur.L)));
    for (const [i, tur] of this.pTur.entries()) {
      const [tx0, ty0] = this.ship.turrets[i];
      ctx.save();
      ctx.translate(this.px + tx0 * c - ty0 * sn, this.py + tx0 * sn + ty0 * c);
      if (glowOf(tur)) {
        const rr = this.ship.size * ((tur.L ? this.ship.turretDL : undefined) ?? this.ship.turretD ?? 0.1) * 0.9 + 3 / this.zoom;
        ctx.fillStyle = rgba('#ffd27a', 0.22 + 0.12 * Math.sin(t * 9));
        ctx.strokeStyle = rgba('#ffd27a', 0.9);
        ctx.lineWidth = 1.6 / this.zoom;
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        if (tur.b) ctx.setLineDash([3 / this.zoom, 2.5 / this.zoom]); // gestrichelt: dieser Turm sitzt unter dem Rumpf
        else ctx.fill();
        ctx.stroke();
      }
      if (tur.b) { ctx.restore(); continue; }
      // Turmbild in der Farbe, die zum Rumpf passt; der runde Sockel deckt den Sockel im Schiffsbild
      const ts = turretSprite(tur.type ?? this.turType, this.ship.sprite);
      if (ts) {
        const W = (this.ship.size * ((tur.L ? this.ship.turretDL : undefined) ?? this.ship.turretD ?? 0.1)) / ts.d;
        ctx.rotate(tur.a + Math.PI / 2);
        ctx.drawImage(ts.img, -ts.px * W, -ts.py * W, W, W);
        // Schlächter: der Strahlkopf glüht nach dem Feuerstoß nach und kühlt über die Abkühlzeit ab
        if (tur.heat) {
          const mz = turretMuzzles(tur.type ?? '', this.ship.sprite), hy = mz ? -mz.pts[0][1] * W : -W * 0.45, r = W * 0.16 * (0.6 + 0.4 * tur.heat);
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createRadialGradient(0, hy, 0, 0, hy, r);
          g.addColorStop(0, rgba('#ffe2a8', 0.85 * tur.heat)); g.addColorStop(0.4, rgba('#ff6a2a', 0.6 * tur.heat)); g.addColorStop(1, rgba('#ff3a1a', 0));
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, hy, r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        continue;
      }
      ctx.fillStyle = '#2a1408';
      ctx.strokeStyle = '#ffb070';
      ctx.lineWidth = 1.4;
      // Größe passend zu den Sockeln im Schiffsbild
      const tr = this.ship.size * ((tur.L ? this.ship.turretDL : undefined) ?? this.ship.turretD ?? 0.1) * 0.4;
      ctx.beginPath();
      ctx.arc(0, 0, tr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffd0a0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(tur.a) * tr * 0.6, Math.sin(tur.a) * tr * 0.6);
      ctx.lineTo(Math.cos(tur.a) * tr * 2.6, Math.sin(tur.a) * tr * 2.6);
      ctx.stroke();
      ctx.restore();
    }

    void t;
  }

  /**
   * Schwere L-Türme in Schiffslage (Bug oben, Mitte = 0): erst alle Rohre über dem Rumpf, mit dem Schatten der Flügelkante,
   * dann die erhöhten Flügelplatten noch einmal aus dem Schiffsbild darüber – so kommt das Rohr unter dem Flügel hervor.
   */
  private drawLTurrets(ctx: CanvasRenderingContext2D, hull: HTMLImageElement, size: number): void {
    const mounts = this.ship.lMounts!, L = size * LB_LEN;
    const bimg = projectileSprite(LTURRETS[this.lTurType].barrel);
    const col = this.lt?.color ?? '#ffb070';
    const cover = (pts: [number, number][], dx = 0, dy = 0) => {
      ctx.beginPath();
      pts.forEach(([x, y], k) => (k ? ctx.lineTo(x * size + dx, y * size + dy) : ctx.moveTo(x * size + dx, y * size + dy)));
      ctx.closePath();
    };
    // Rohr in seiner Lage: Mündung zeigt nach oben (-y), Drehpunkt im Ursprung; Rückstoß schiebt es zurück
    const frame = (k: number) => {
      const mt = mounts[k], tt = this.pL[k], side = mt.x < 0 ? -1 : 1;
      ctx.translate(mt.x * size, mt.y * size);
      ctx.rotate(side * tt.rel);
      ctx.translate(0, tt.recoil * L * 0.14);
    };
    const bw = (bimg ? (L * bimg.naturalWidth) / bimg.naturalHeight : L * 0.12) * LB_WIDE;
    for (const [k, mt] of mounts.entries()) {
      ctx.save();
      frame(k);
      // Schlagschatten aufs tiefere Deck, damit sich das dunkle Rohr auch über dem Rumpf abhebt
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = 3;
      ctx.shadowOffsetX = 1.5;
      ctx.shadowOffsetY = 2.5;
      if (bimg) ctx.drawImage(bimg, -bw / 2, -L * (1 - LB_ROOT), bw, L);
      else {
        ctx.fillStyle = '#3a3d42';
        ctx.fillRect(-bw / 2, -L * (1 - LB_ROOT), bw, L);
      }
      ctx.shadowColor = 'transparent';
      // Schatten der Flügelkante nur auf dem Rohr
      ctx.beginPath();
      ctx.rect(-bw / 2, -L * (1 - LB_ROOT), bw, L);
      ctx.clip();
      const tt = this.pL[k], side = mt.x < 0 ? -1 : 1;
      ctx.translate(0, -tt.recoil * L * 0.14);
      ctx.rotate(-side * tt.rel);
      ctx.translate(-mt.x * size, -mt.y * size);
      const u = size / 200;
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      cover(mt.cover, 1.2 * u, 1.8 * u);
      ctx.fill();
      cover(mt.cover, 2.6 * u, 3.6 * u);
      ctx.fill();
      ctx.restore();
    }
    // erhöhte Flügelplatten wieder obenauf
    for (const mt of mounts) {
      ctx.save();
      cover(mt.cover);
      ctx.clip();
      ctx.drawImage(hull, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    // Mündungsfeuer
    for (const [k, tt] of this.pL.entries()) {
      if (tt.flash <= 0) continue;
      ctx.save();
      frame(k);
      const f = tt.flash / 0.09, y = -L * (1 - LB_ROOT) - L * 0.04, r = L * (0.18 + 0.22 * f);
      const g = ctx.createRadialGradient(0, y, 0, 0, y, r);
      g.addColorStop(0, rgba('#ffffff', 0.95 * f));
      g.addColorStop(0.35, rgba(col, 0.8 * f));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, y - r * 0.3, r * 0.6, r * 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /** Vorhaltekreuz: Kreis am Vorhaltepunkt des Ziels, grün wenn die Nase genau darauf zeigt; dazu die Visierlinie */
  /** Raketenboot zielt: gestrichelte Linie zum Ziel, wird mit der Zielzeit kräftiger; Ring am Boot füllt sich */
  private drawRocketLocks(ctx: CanvasRenderingContext2D, t: number): void {
    ctx.save();
    for (const e of this.enemies) {
      if (e.lockT == null || e.kind !== 'rakete') continue;
      const w = e.target === 'f' ? this.wardOf(e) : null;
      const tx = w ? this.wx(w) : this.px, ty = w ? this.wy(w) : this.py;
      const k = clamp(e.lockT / (w ? RB_LOCK : RB_LOCK_P), 0, 1), jam = (e.jam ?? 0) > 0;
      const col = jam ? '#9fe6ff' : '#ff5c6c';
      ctx.globalAlpha = 0.25 + 0.6 * k * (jam ? 0.6 : 0.75 + 0.25 * Math.sin(t * 18));
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.2 + k * 1.3;
      ctx.setLineDash([6, 7]);
      ctx.lineDashOffset = -t * 40;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 9, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  /** Raketenwarnung am eigenen Schiff: pulsierende Bögen in Richtung jeder anfliegenden Rakete, Schriftzug darüber */
  private drawMissileWarn(ctx: CanvasRenderingContext2D, t: number): void {
    const th = this.missileThreats();
    if (!th.length) return;
    const R = this.ship.r + 26;
    ctx.save();
    ctx.strokeStyle = '#ff5c6c';
    ctx.lineCap = 'round';
    for (const m of th) {
      const a = Math.atan2(m.y - this.py, m.x - this.px), d = Math.hypot(m.x - this.px, m.y - this.py);
      const k = 1 - d / MSL_WARN_R;
      ctx.globalAlpha = 0.35 + 0.55 * k * (0.6 + 0.4 * Math.sin(t * (10 + k * 14)));
      ctx.lineWidth = 2 + k * 3;
      ctx.beginPath(); ctx.arc(this.px, this.py, R, a - 0.22, a + 0.22); ctx.stroke();
    }
    ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 14);
    ctx.fillStyle = '#ff7a84';
    ctx.font = `700 ${12 / Math.max(0.35, this.zoom)}px "Chakra Petch", Barlow, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(th.length > 1 ? `RAKETEN ×${th.length}` : 'RAKETE', this.px, this.py - R - 8 / Math.max(0.35, this.zoom));
    ctx.restore();
  }

  private drawLock(ctx: CanvasRenderingContext2D): void {
    const L = this.lock;
    ctx.save();
    // kurze Visierlinie vor der Nase (Reichweite der Bordkanonen)
    const reach = this.reach;
    ctx.strokeStyle = 'rgba(127,255,240,0.12)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 8]);
    ctx.beginPath();
    ctx.moveTo(this.px + Math.cos(this.aimA) * 24, this.py + Math.sin(this.aimA) * 24);
    ctx.lineTo(this.px + Math.cos(this.aimA) * reach, this.py + Math.sin(this.aimA) * reach);
    ctx.stroke();
    ctx.setLineDash([]);
    // Kreuze auf dem Bildschirm etwa gleich groß, auch weit herausgezoomt
    const q = clamp(0.8 / this.zoom, 1, 5);
    // weitere Gegner in Feuerreichweite: kleines, blasses Vorhaltekreuz
    ctx.strokeStyle = 'rgba(255,224,138,0.5)';
    ctx.lineWidth = 1.2 * q;
    for (const o of this.leads) {
      ctx.beginPath();
      ctx.arc(o.x, o.y, 4.5 * q, 0, Math.PI * 2);
      ctx.moveTo(o.x - 8 * q, o.y); ctx.lineTo(o.x - 3 * q, o.y);
      ctx.moveTo(o.x + 3 * q, o.y); ctx.lineTo(o.x + 8 * q, o.y);
      ctx.moveTo(o.x, o.y - 8 * q); ctx.lineTo(o.x, o.y - 3 * q);
      ctx.moveTo(o.x, o.y + 3 * q); ctx.lineTo(o.x, o.y + 8 * q);
      ctx.stroke();
    }
    if (L) {
      const col = L.ok ? '#6bffb0' : '#ffe08a';
      ctx.strokeStyle = rgba(col, 0.35);
      ctx.lineWidth = q;
      ctx.beginPath();
      ctx.moveTo(L.e.x, L.e.y);
      ctx.lineTo(L.x, L.y);
      ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6 * q;
      ctx.beginPath();
      ctx.arc(L.x, L.y, 7 * q, 0, Math.PI * 2);
      ctx.moveTo(L.x - 11 * q, L.y); ctx.lineTo(L.x - 4 * q, L.y);
      ctx.moveTo(L.x + 4 * q, L.y); ctx.lineTo(L.x + 11 * q, L.y);
      ctx.moveTo(L.x, L.y - 11 * q); ctx.lineTo(L.x, L.y - 4 * q);
      ctx.moveTo(L.x, L.y + 4 * q); ctx.lineTo(L.x, L.y + 11 * q);
      ctx.stroke();
      // Ziel markieren
      ctx.strokeStyle = rgba(col, 0.6);
      ctx.lineWidth = 1.2 * q;
      const r = L.e.r + 8 * q;
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.arc(L.e.x, L.e.y, r, a - 0.3, a + 0.3);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Pfeile am Rand für Gegner (und Frachter) außerhalb des Bildes */
  /**
   * Lage eines Randpfeils (bzw. seiner Beschriftung mit halber Breite m): am Bildrand, aber frei von Fortschrittstext
   * oben links, Radar und Zoom oben rechts, Befehlsknöpfen links und Kameraschieber rechts
   */
  private indicatorPos(sx: number, sy: number, m = 0): [number, number] {
    let x = clamp(sx, 12 + m, this.w - 12 - m);
    const btns = this.orderBtns;
    if (btns.length) {
      const y0 = Math.min(...btns.map(([, , by, r]) => by - r)) - 8, y1 = Math.max(...btns.map(([, , by, r]) => by + r)) + 8;
      const x1 = Math.max(...btns.map(([, bx, , r]) => bx + r)) + 10;
      if (sy > y0 && sy < y1) x = Math.max(x, x1 + m);
    }
    if (this.ship.aspect) {
      const t = this.panTrack;
      if (sy > t.y0 - 22 && sy < t.y1 + 22) x = Math.min(x, t.x - 18 - m);
    }
    // oben rechts Radar und Zoom, oben links der Fortschritt
    // rechts oben liegen Radar und Tasten (quer auch links neben dem Radar): Pfeile darunter halten
    const right = this.quer ? x > this.w - 240 - m : x > this.w - 150 - m;
    const y = clamp(sy, right ? (this.quer ? TOP + 148 : TOP + 162) : x < this.w * 0.62 ? TOP + 46 : TOP + 12, this.h - 12);
    return [x, y];
  }

  private drawIndicators(ctx: CanvasRenderingContext2D): void {
    const arrow = (wx: number, wy: number, color: string, size = 6): [number, number] | null => {
      const [sx, sy] = this.ws(wx, wy);
      if (sx > 0 && sx < this.w && sy > TOP && sy < this.h) return null;
      const [x, y] = this.indicatorPos(sx, sy);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(sy - y, sx - x));
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(size + 1, 0); ctx.lineTo(-size + 1, size - 1); ctx.lineTo(-size + 1, -size + 1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return [x, y];
    };
    // Gruppen im Anflug auf den Frachter: Restzeit am Pfeil des vordersten Schiffs
    const lead = new Map<number, { e: Enemy; d: number }>();
    for (const e of this.enemies) {
      if (e.parent || e.target !== 'f' || e.grp == null || !this.seen(e.x, e.y, e.r)) continue;
      const d = this.wardDist(e.x, e.y);
      const cur = lead.get(e.grp);
      if (!cur || d < cur.d) lead.set(e.grp, { e, d });
    }
    ctx.save();
    ctx.font = '600 11px "Chakra Petch", Barlow, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const e of this.enemies) {
      if (e.parent || e.unseen || !this.seen(e.x, e.y, e.r)) continue;
      const pos = arrow(e.x, e.y, rgba(e.kind === 'boss' ? '#ff5c6c' : SPEC[e.kind].color, 0.85), e.kind === 'boss' || e.kind === 'cargo' ? 9 : 6);
      const L = e.grp != null ? lead.get(e.grp) : undefined;
      if (pos && L && L.e === e && L.d > 220) {
        const eta = Math.max(1, Math.ceil((L.d - 120) / SPEC[e.kind].speed));
        const [tx, ty] = this.indicatorPos(pos[0] + (pos[0] < 30 ? 18 : pos[0] > this.w - 30 ? -18 : 0), pos[1] + (pos[1] > this.h - 30 ? -16 : 16), 18);
        ctx.fillStyle = 'rgba(5,14,22,0.8)';
        ctx.fillRect(tx - 17, ty - 8, 34, 16);
        ctx.fillStyle = eta <= 8 ? '#ff9aa4' : '#ffd27a';
        ctx.fillText(`${eta} s`, tx, ty + 0.5);
      }
    }
    ctx.restore();
    const threats = new Set(this.missileThreats());
    for (const m of this.eMissiles) arrow(m.x, m.y, threats.has(m) ? `rgba(255,70,90,${0.6 + 0.4 * Math.sin(this.time * 16)})` : 'rgba(255,138,92,0.9)', threats.has(m) ? 8 : m.small ? 4 : 5);
    for (const w of this.liveWards) arrow(this.wx(w), this.wy(w), w.flash > 0 ? '#ff5c6c' : w.kind === 'berger' ? '#6be38f' : '#5ff0d8', w.flash > 0 ? 11 : 9);
    // Bergung: ohne Container am Seil zeigt ein Pfeil zum nächsten Container
    if (this.mission === 'bergung' && !this.towing) {
      const c = this.crates.filter((q) => !q.done).sort((a, b) => Math.hypot(a.x - this.px, a.y - this.py) - Math.hypot(b.x - this.px, b.y - this.py))[0];
      if (c) arrow(c.x, c.y, '#ffd27a', 7);
    }
    if (this.mission === 'ueberfall') arrow(this.gateX, this.gateCy, '#9fe6ff', 8);
  }

  /**
   * Zielmarkierung: beim Wischen am Befehlsknopf (gewählte Richtung) und kurz nach dem Setzen eines Befehls leuchten die
   * Gegner auf, die die Türme zuerst angreifen – so ist sichtbar, wer was angreift
   */
  private drawTargetMarks(ctx: CanvasRenderingContext2D, t: number): void {
    const raw = this.orderDrag?.pick ?? (this.markT > 0 ? this.markOrder : null);
    // Staffel: Angriff markiert alle Gegner, Strukturen die festen Ziele; Schutz und Landen nichts
    const o = this.orderDrag?.which === 'w' ? (raw === 'angriff' ? 'alle' : raw === 'struktur' ? 'struktur' : null) : raw;
    if (!o) return;
    const a = this.orderDrag ? 0.85 : Math.min(1, this.markT / 0.4);
    const pulse = 0.6 + 0.4 * Math.sin(t * 12);
    ctx.save();
    ctx.strokeStyle = rgba('#ffd27a', a * pulse);
    ctx.lineWidth = 2 / this.zoom;
    for (const e of this.enemies) {
      const hit = o === 'alle' ? true : o === 'struktur' ? isStructure(e) : ECLASS[e.kind] === o;
      if (!hit) continue;
      const r = e.r + 8 / this.zoom, k = r * 0.45;
      // Eckklammern um das Ziel
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        ctx.beginPath();
        ctx.moveTo(e.x + sx * r, e.y + sy * (r - k));
        ctx.lineTo(e.x + sx * r, e.y + sy * r);
        ctx.lineTo(e.x + sx * (r - k), e.y + sy * r);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** Kameraschieber des Trägers: schmale Schiene mit Schiffsumriss, oben Bug, unten Heck */
  private drawPanTrack(ctx: CanvasRenderingContext2D): void {
    const t = this.panTrack, y = t.y0 + ((this.camPan + 1) / 2) * (t.y1 - t.y0), on = this.panId != null;
    ctx.save();
    ctx.fillStyle = 'rgba(5,14,22,0.55)';
    ctx.beginPath();
    ctx.roundRect(t.x - 9, t.y0 - 14, 18, t.y1 - t.y0 + 28, 9);
    ctx.fill();
    // Schiffsumriss als Schiene: spitz zum Bug
    ctx.strokeStyle = on ? 'rgba(159,255,240,0.6)' : 'rgba(110,220,205,0.3)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y0 - 8); ctx.lineTo(t.x + 4, t.y0 + 10); ctx.lineTo(t.x + 4, t.y1 + 4); ctx.lineTo(t.x - 4, t.y1 + 4); ctx.lineTo(t.x - 4, t.y0 + 10);
    ctx.closePath();
    ctx.stroke();
    // Mitte
    ctx.fillStyle = 'rgba(110,220,205,0.35)';
    ctx.fillRect(t.x - 6, (t.y0 + t.y1) / 2 - 0.5, 12, 1);
    // Griff
    ctx.fillStyle = on ? '#9ffff0' : 'rgba(159,255,240,0.75)';
    ctx.beginPath();
    ctx.roundRect(t.x - 8, y - 4, 16, 8, 4);
    ctx.fill();
    ctx.font = '600 8px "Chakra Petch", Barlow, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(169,195,198,0.7)';
    ctx.fillText('BUG', t.x, t.y0 - 18);
    ctx.fillText('HECK', t.x, t.y1 + 26);
    ctx.restore();
  }

  /**
   * Schild und Hülle als schmale Balken mittig am unteren Bildrand (alle Schiffe) – unaufdringlich, damit das Schiff frei bleibt.
   * Schild hellblau (blitzt bei Treffern kurz auf), darunter die Hülle als dünne Linie (rot, wenn sie knapp wird).
   */
  private drawHullBars(ctx: CanvasRenderingContext2D): void {
    const W = Math.min(260, this.w * 0.5), x = (this.w - W) / 2, y = this.h - 14;
    const sf = clamp(this.shield / Math.max(1, this.shieldMax), 0, 1), hf = clamp(this.hull / 100, 0, 1);
    const flash = this.shieldHit > 0 ? Math.min(1, this.shieldHit * 4) : 0;
    ctx.save();
    ctx.fillStyle = 'rgba(5,14,22,0.45)';
    ctx.fillRect(x, y - 1, W, 3);
    ctx.fillStyle = rgba('#7fd8ff', 0.55 + 0.4 * flash);
    ctx.fillRect(x, y - 1, W * sf, 3);
    ctx.fillStyle = 'rgba(5,14,22,0.45)';
    ctx.fillRect(x, y + 4, W, 1.5);
    ctx.fillStyle = hf > 0.3 ? 'rgba(232,214,190,0.55)' : 'rgba(255,90,70,0.85)';
    ctx.fillRect(x, y + 4, W * hf, 1.5);
    ctx.restore();
  }

  /** Radar um den eigenen Jäger (±RADAR Welteinheiten); Gegner außerhalb erscheinen am Rand */
  /** Test-Schalter im Pausenmenü: Nebel sofort an bzw. aus, und für alle folgenden Wellen */
  setFogTest(on: boolean): void {
    this.fogged = on;
  }

  /**
   * Lichtschein der Geschosse und Raketen (additiv). k: Stärke; vis: Anteil je Ort (im Nebel nur dort, wo der Dunst die
   * Geschosse verschluckt hätte – so leuchten sie durch den Nebel und erhellen ihn, ohne nah bei dir doppelt hell zu werden)
   */
  private drawShotGlow(ctx: CanvasRenderingContext2D, k: number, vis: (x: number, y: number) => number = () => 1): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = (x: number, y: number, color: string, w: number) => {
      const a = vis(x, y) * k;
      if (a <= 0.02) return;
      const img = glowSprite(color);
      if (!img) return;
      const R = 7 + w * 6.5;
      ctx.globalAlpha = Math.min(0.85, (0.22 + w * 0.09) * a);
      ctx.drawImage(img, x - R, y - R, R * 2, R * 2);
    };
    for (const b of this.bullets) halo(b.x, b.y, b.color, b.w);
    for (const m of this.missiles) halo(m.x, m.y, '#ffb070', 2.6);
    for (const m of this.eMissiles) halo(m.x, m.y, '#ff8a5c', m.small ? 1.8 : 2.6);
    ctx.restore();
  }

  /**
   * Lichter im Nebel fortschreiben: Explosionsschein vergeht; Gewitter (rein optisch) – alle 4–11 s leuchtet irgendwo im
   * Bild eine Wolkenpartie auf, oft zwei-, dreimal kurz hintereinander, etwa jedes dritte Mal mit sichtbarem Blitz
   */
  private updateWeather(dt: number): void {
    for (const f of this.flares) f.t += dt;
    this.flares = this.flares.filter((f) => f.t < f.max);
    for (const s of this.storms) s.t += dt;
    this.storms = this.storms.filter((s) => s.t < s.max);
    if (this.fog < 0.6) { this.stormT = 2 + Math.random() * 3; return; }
    this.stormT -= dt;
    if (this.stormT > 0) return;
    this.stormT = 4 + Math.random() * 7;
    const vw = this.w / this.zoom, vh = this.h / this.zoom;
    // eher am Rand des Sichtbereichs als direkt über dir
    const a = Math.random() * Math.PI * 2, d = 0.25 + Math.random() * 0.35;
    const x = this.camX + vw / 2 + Math.cos(a) * vw * d, y = this.camY + vh / 2 + Math.sin(a) * vh * d;
    const r = (500 + Math.random() * 700) * (0.6 + 0.4 * Math.min(2, 1 / Math.max(0.3, this.zoom)));
    let bolt: [number, number][][] | null = null;
    if (Math.random() < 0.35) {
      // Blitz quer durch die Wolke: Hauptast durch fortgesetzte Mittelpunkt-Verschiebung (feine Zacken), dazu 2–3 Äste
      const ang = Math.random() * Math.PI * 2, L = r * (0.9 + Math.random() * 0.5);
      const a0: [number, number] = [x - Math.cos(ang) * L / 2, y - Math.sin(ang) * L / 2];
      const main = jagged(a0, [x + Math.cos(ang) * L / 2, y + Math.sin(ang) * L / 2], L * 0.22, 6);
      bolt = [main];
      for (let k = 0, n = 2 + Math.floor(Math.random() * 2); k < n; k++) {
        const from = main[Math.floor(main.length * (0.2 + Math.random() * 0.6))];
        const ba = ang + (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.6), bl = L * (0.15 + Math.random() * 0.25);
        bolt.push(jagged(from, [from[0] + Math.cos(ba) * bl, from[1] + Math.sin(ba) * bl], bl * 0.25, 4));
      }
    }
    this.storms.push({ x, y, r, t: 0, max: 0.9 + Math.random() * 0.6, flick: Math.floor(1 + Math.random() * 3), bolt });
    sfx.thunder(Math.random() * 0.6 + 0.4, this.panAt(x));
  }

  /** Helligkeit eines Wetterleuchtens zur Zeit t: schnelles Aufflackern (1–3 Mal), dann Nachglühen */
  private stormGlow(s: { t: number; max: number; flick: number }): number {
    const p = s.t / s.max;
    const pulse = Math.max(0, Math.sin(p * Math.PI * (s.flick * 2 + 1))) ** 3;
    return pulse * (1 - p) ** 0.7;
  }

  /** Dichte des Dunsts an einem Ort (0 = klar … 1 = voll), wie drawFog sie zeichnet */
  private fogAt(x: number, y: number): number {
    if (this.fog <= 0.01) return 0;
    const ramp = (d: number, R: number) => Math.min(1, Math.max(0, (d / R - 0.4) / 0.6));
    const see = this.seeR * 1.25;
    let f = ramp(this.selfDist(x, y), see);
    for (const w of this.liveWards) f = Math.min(f, ramp(Math.hypot(x - this.wx(w), y - this.wy(w)), FOG_WARD * 1.25));
    return f * this.fog;
  }

  /**
   * Über dem Nebel: Geschosse leuchten durch den Dunst (man sieht, wohin man schießt) und erhellen ihn mit größerem
   * Schein – nur so stark, wie der Dunst am Ort dicht ist
   */
  /**
   * Leuchtende Triebwerke der kleinen Schiffe (Jäger, Späher): Schein am Heck und eine kurze Leuchtspur gegen die
   * Flugrichtung. Kha'ak violett und kräftig – so sieht man den Strom der Brut als Fluss leuchtender Punkte, auch im
   * Nebel (k: Stärke; im Nebel nach Dichte). Größe wie das Schiff: beim Herauszoomen schrumpft der Schein mit, nur ganz
   * klein gezoomt bleibt er knapp sichtbar
   */
  private drawEngineGlows(ctx: CanvasRenderingContext2D, k: number): void {
    if (k <= 0.01 || this.glShots) return;
    const kh = this.side === 'khaak', z = this.zoom;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const e of this.enemies) {
      if (!FIGHTERS.has(e.kind) || e.kind === 'm' || e.parent) continue;
      const col = kh ? '#b45cff' : this.side === 'xenon' ? '#ff4a5a' : '#ff9a4a';
      const halo = glowSprite(col);
      if (!halo) continue;
      const c = Math.cos(e.ang), s = Math.sin(e.ang), tx = e.x - c * e.r * 0.8, ty = e.y - s * e.r * 0.8;
      const v = Math.hypot(e.vx, e.vy), a = (kh ? 0.95 : 0.6) * k * (0.6 + 0.4 * Math.min(1, v / 150));
      // Leuchtspur gegen die Flugrichtung
      if (v > 20) {
        const L = Math.min(v * 0.12, 38), ux = -e.vx / v, uy = -e.vy / v;
        const g = ctx.createLinearGradient(tx, ty, tx + ux * L, ty + uy * L);
        g.addColorStop(0, rgba(kh ? '#e2c4ff' : col, a * 0.8));
        g.addColorStop(1, rgba(col, 0));
        ctx.strokeStyle = g;
        ctx.lineWidth = Math.max(e.r * 0.45, 1 / z);
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + ux * L, ty + uy * L); ctx.stroke();
      }
      // Schein: nie kleiner als ein paar Bildschirmpunkte
      const R = Math.max(e.r * (kh ? 2.4 : 1.8), (kh ? 2.5 : 2) / z);
      ctx.globalAlpha = Math.min(1, a);
      ctx.drawImage(halo, tx - R, ty - R, R * 2, R * 2);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  private drawShotsInFog(ctx: CanvasRenderingContext2D, lit = false): void {
    if (this.fog <= 0.01) return;
    ctx.save();
    this.applyRot(ctx);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX, -this.camY);
    // Schein auf den Schwaden: größer als ohne Nebel (lit: echtes Streulicht auf der Effekt-Ebene statt aufgemaltem Schein)
    if (!lit) this.drawShotGlow(ctx, 1.6, (x, y) => 0.35 * this.fog + this.fogAt(x, y));
    // Explosionen leuchten durch den Dunst: heller Kern und weiter Schein (je dichter der Dunst am Ort, desto mehr)
    ctx.globalCompositeOperation = 'lighter';
    for (const f of lit ? [] : this.flares) {
      const a = (1 - f.t / f.max) ** 1.4 * (0.3 * this.fog + this.fogAt(f.x, f.y));
      const img = glowSprite(f.color);
      if (!img || a <= 0.02) continue;
      // weicher, breiter Schein ohne harten Kern (der Feuerball selbst kommt aus den Partikeln)
      ctx.globalAlpha = Math.min(0.6, a * 0.32);
      ctx.drawImage(img, f.x - f.r * 0.45, f.y - f.r * 0.45, f.r * 0.9, f.r * 0.9);
      ctx.globalAlpha = Math.min(0.6, a * 0.22);
      ctx.drawImage(img, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
    }
    // Kyon-Strahlen leuchten durch den Dunst
    if (!this.glShots) for (const e of this.enemies) if (e.beamDur && e.beamT && e.beamT <= e.beamDur) this.drawKyonBeam(ctx, e, this.time, 0.35 + this.fog, true);
    // Triebwerke der Jäger und Späher: als leuchtende Punkte auch im Nebel zu sehen
    this.drawEngineGlows(ctx, this.fog);
    this.drawIons(ctx, 0.5 * this.fog);
    this.drawZaps(ctx, 0.5 * this.fog);
    ctx.globalCompositeOperation = 'lighter';
    // Blitze: feine gezackte Linien mit weichem Leuchtsaum (Breite in Bildschirmpunkten), Äste schwächer
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const s of this.storms) {
      if (!s.bolt) continue;
      const a = this.stormGlow(s);
      if (a <= 0.05) continue;
      s.bolt.forEach((path, bi) => {
        const br = bi ? 0.55 : 1;
        for (const [w, col, al] of [[9, '120,150,255', 0.16], [4, '170,195,255', 0.35], [1.4, '240,245,255', 1]] as const) {
          ctx.globalAlpha = a * al * br;
          ctx.strokeStyle = `rgb(${col})`;
          ctx.lineWidth = (w * (bi ? 0.7 : 1)) / this.zoom;
          ctx.beginPath();
          path.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.stroke();
        }
      });
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const b of this.bullets) {
      // lit (Streulicht auf der Effekt-Ebene): im dichten Nebel wird die Leuchtspur selbst teils verschluckt
      const fa = this.fogAt(b.x, b.y), a = lit ? fa * (1 - 0.5 * fa) : fa;
      if (a <= 0.02) continue;
      const v = Math.hypot(b.vx, b.vy) || 1, L = b.from === 'p' ? 12 : 8;
      ctx.globalAlpha = a;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = Math.max(1.2, Math.min(b.w, 6));
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - (b.vx / v) * L, b.y - (b.vy / v) * L); ctx.stroke();
    }
    ctx.restore();
  }

  /** Farbe der Nebelschwaden je Gegner */
  private get veilRgb(): [number, number, number] { return this.side === 'pirate' ? [168, 140, 116] : this.side === 'xenon' ? [178, 98, 106] : this.side === 'heg' ? [112, 136, 168] : [136, 112, 190]; }
  /** Sichtweite im Nebel (Spielpunkte um dein Schiff); ohne Nebel unbegrenzt */
  private get fogSee(): number { return this.fog > 0.05 ? this.seeR : Infinity; }
  /**
   * Sichtweite im Nebel, gemessen von der Außenhülle: in der ersten Welle weiter (man orientiert sich noch), ab der
   * dritten die volle Enge; auf höheren Stufen etwas weniger. Beim Aufziehen des Nebels weit offen.
   */
  private get seeR(): number {
    const waveK = this.wave <= 0 ? 1.3 : this.wave === 1 ? 1.12 : 1;
    const levelK = 1.08 - 0.06 * this.level;
    return FOG_SEE * waveK * levelK + (1 - this.fog) * 3000;
  }
  /** Abstand eines Punkts zum eigenen Schiff – zur Außenhülle, wo die Trefferform bekannt ist (große Schiffe!) */
  private selfDist(x: number, y: number): number {
    return this.hullGapAt(x, y) ?? Math.max(0, Math.hypot(x - this.px, y - this.py) - this.ship.r);
  }
  /** wie weit die Hülle über die Mitte hinausreicht (für Abstände, die von der Mitte aus gemessen werden) */
  private get hullReach(): number { return this.ship.aspect ? this.ship.size / 2 : this.ship.size > 60 ? this.ship.size * 0.45 : this.ship.r; }
  /** im Nebel sichtbar? Nah an dir, nah an einem Schutzziel (dessen Sensoren) oder ein Großkampfschiff im Umriss */
  private seen(x: number, y: number, r = 0): boolean {
    if (this.fog <= 0.05) return true;
    if (this.selfDist(x, y) < this.fogSee + r) return true;
    return this.liveWards.some((w) => Math.hypot(x - this.wx(w), y - this.wy(w)) < FOG_WARD + r);
  }

  /**
   * Nebel über dem Kampfgeschehen, zwei Wirkungen wie bei echtem Dunst: (1) Dunst schluckt Licht – mit der Entfernung von
   * dir (und vom Schutzziel, dessen Sensoren) verschwindet alles allmählich in der Nebelfarbe; (2) Schwaden streuen Licht –
   * umgefärbte Gasnebelbilder, per Bildschirm-Mischung aufgelegt (hellen auf, decken nichts ab, keine Kanten). Gezeichnet
   * in voller Bildschirmauflösung.
   */
  /**
   * Sichtbereich in den Nebel schneiden – im Abstand R um die Außenhülle (nicht als Kreis um die Mitte: bei großen
   * Schiffen läge sonst der halbe Rumpf im Dunst). Berechnet auf einem groben Raster (Abstand zur Hülle je Zelle),
   * weich vergrößert aufgelegt.
   */
  private clearAroundHull(f: CanvasRenderingContext2D, R: number, stops: [number, number][], k: number): void {
    const cw = f.canvas.width, ch = f.canvas.height, CELL = 12;
    const gw = Math.ceil(cw / CELL), gh = Math.ceil(ch / CELL);
    const dist = this.fogDistGrid(gw, gh, CELL, k, R);
    const mc = this.fogCv[3] ?? (this.fogCv[3] = document.createElement('canvas'));
    if (mc.width !== gw || mc.height !== gh) { mc.width = gw; mc.height = gh; }
    const mg = mc.getContext('2d')!;
    const img = mg.createImageData(gw, gh), px = img.data;
    // Verlauf als Tabelle (256 Stufen über 0..R)
    const lut = new Uint8ClampedArray(257);
    for (let i = 0; i <= 256; i++) {
      const q = i / 256;
      let a = 0;
      for (let j = 1; j < stops.length; j++) {
        const [o1, a1] = stops[j];
        if (q <= o1) { const [o0, a0] = stops[j - 1]; a = a0 + (a1 - a0) * ((q - o0) / (o1 - o0 || 1)); break; }
      }
      lut[i] = Math.round(a * 255);
    }
    for (let i = 0; i < gw * gh; i++) {
      const q = dist[i] / R;
      if (q < 1) px[i * 4 + 3] = lut[Math.floor(q * 256)];
    }
    mg.putImageData(img, 0, 0);
    f.save();
    f.globalCompositeOperation = 'destination-out';
    f.imageSmoothingEnabled = true;
    f.imageSmoothingQuality = 'high';
    f.drawImage(mc, 0, 0, gw * CELL, gh * CELL);
    f.restore();
  }

  /** Abstand jeder Rasterzelle zur Außenhülle (Welteinheiten), einmal je Takt für beide Nebellagen */
  private fogDistGrid(gw: number, gh: number, CELL: number, k: number, R: number): Float32Array {
    const key = `${this.time}|${gw}x${gh}|${this.camX}|${this.camY}|${this.zoom}`;
    if ((this.fogDistKey === key || this.fogDistKey === key + `|${this.camRot}`) && this.fogDist) return this.fogDist;
    const d = this.fogDist && this.fogDist.length === gw * gh ? this.fogDist : new Float32Array(gw * gh);
    d.fill(1e9);
    const s = this.zoom * k, geo = this.hullGeo();
    // nur der Bereich um das Schiff (größter Radius beider Lagen, R ist der Dunst)
    const reach = R * 1.15 + this.hullReach + 40;
    const x0 = Math.max(0, Math.floor(((this.px - reach - this.camX) * s) / CELL)), x1 = Math.min(gw - 1, Math.ceil(((this.px + reach - this.camX) * s) / CELL));
    const y0 = Math.max(0, Math.floor(((this.py - reach - this.camY) * s) / CELL)), y1 = Math.min(gh - 1, Math.ceil(((this.py + reach - this.camY) * s) / CELL));
    const th = this.aimA + Math.PI / 2, c = Math.cos(th), sn = Math.sin(th);
    if (this.camRot) {
      // Kamera dreht mit: Weltlage jeder Zelle über die Rückdrehung, nur Zellen nahe am Schiff
      for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
        const [wx, wy] = this.sw(((gx + 0.5) * CELL) / k, ((gy + 0.5) * CELL) / k);
        const dx = wx - this.px, dy = wy - this.py;
        if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
        d[gy * gw + gx] = geo ? hullGap(geo.m, dx * c + dy * sn, -dx * sn + dy * c, geo.sw, geo.sh) : this.selfDist(wx, wy);
      }
      this.fogDist = d;
      this.fogDistKey = key + `|${this.camRot}`;
      return d;
    }
    for (let gy = y0; gy <= y1; gy++) {
      const dy = this.camY + ((gy + 0.5) * CELL) / s - this.py;
      for (let gx = x0; gx <= x1; gx++) {
        const dx = this.camX + ((gx + 0.5) * CELL) / s - this.px;
        d[gy * gw + gx] = geo ? hullGap(geo.m, dx * c + dy * sn, -dx * sn + dy * c, geo.sw, geo.sh) : this.selfDist(this.px + dx, this.py + dy);
      }
    }
    this.fogDist = d;
    this.fogDistKey = key;
    return d;
  }
  private fogDist: Float32Array | null = null;
  /** Lichtquellen im Nebel (je 7 Zahlen), wiederverwendet */
  private emitBuf = new Float32Array(7 * 512);
  private fogDistKey = '';

  /** Nebel für die Effekt-Ebene (wie drawFog: Dunst, Schwaden, Licht darauf; Gerätepixel cw × ch) */
  private fogFrame(cw: number, ch: number, t: number): FogFrame {
    const k = cw / this.w, see = this.seeR, CELL = 12, gw = Math.ceil(cw / CELL), gh = Math.ceil(ch / CELL), s = this.zoom * k;
    const dist = this.fogDistGrid(gw, gh, CELL, k, see * 1.25);
    const tint = this.side === 'pirate' ? [52, 43, 38] : this.side === 'xenon' ? [56, 32, 36] : this.side === 'heg' ? [32, 40, 52] : [40, 32, 56];
    const tl = 0.75 + this.fogTone * 0.35;
    const veils: FogFrame['veils'] = [], veilRgb = this.veilRgb, side = this.side, vw = this.w / this.zoom, vh = this.h / this.zoom;
    for (const [lay, par, CELL2, a0, sz] of [[0, 0.85, 1500, 0.85, 1], [1, 1, 1150, 0.9, 0.8], [2, 1.08, 650, 0.65, 0.42]] as const) {
      const ox = this.camX * par + t * (lay === 2 ? 16 : lay ? 7 : -4), oy = this.camY * par + t * (lay === 2 ? -5 : lay ? 3 : 2);
      const i0 = Math.floor((ox - 1800) / CELL2), i1 = Math.floor((ox + vw + 1800) / CELL2);
      const j0 = Math.floor((oy - 1800) / CELL2), j1 = Math.floor((oy + vh + 1800) / CELL2);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const h1 = cellHash(i, j, lay, 11), h2 = cellHash(i, j, lay, 12), h3 = cellHash(i, j, lay, 13);
        const img = fogVeil(side, Math.floor(h1 * FOG_VEILS), veilRgb);
        if (!img) continue;
        const size = (1700 + h2 * 1800) * sz, wx = (i + 0.2 + h2 * 0.6) * CELL2, wy = (j + 0.2 + h3 * 0.6) * CELL2;
        const W = size * s;
        // Kamera dreht mit: Schwaden um den Drehpunkt mitdrehen
        let vx = (wx - ox) * s, vy = (wy - oy) * s;
        if (this.camRot) {
          const c = Math.cos(this.camRot), sn = Math.sin(this.camRot), px = this.pivX * k, py = this.pivY * k, dx = vx - px, dy = vy - py;
          vx = px + dx * c - dy * sn; vy = py + dx * sn + dy * c;
        }
        veils.push({ img, x: vx, y: vy, w: W, h: W * (img.height / img.width), rot: h3 * Math.PI * 2 + this.camRot, a: Math.min(1, (a0 - h1 * 0.45) * this.fogTone * this.fog) });
      }
    }
    const lights: FogFrame['lights'] = [];
    const light = (wx: number, wy: number, r: number, rgb: [number, number, number], a: number) => {
      if (a > 0.01) lights.push([this.ws(wx, wy)[0] * k, this.ws(wx, wy)[1] * k, r * s, rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, Math.min(1, a)]);
    };
    for (const st of this.storms) light(st.x, st.y, st.r, [214, 226, 255], this.stormGlow(st) * 0.95);
    for (const e of this.enemies) {
      if (!e.beamDur || !e.beamT || e.beamT > e.beamDur) continue;
      const c = Math.cos(e.beamA!), sn = Math.sin(e.beamA!), env = Math.min(1, e.beamT / 0.15, (e.beamDur - e.beamT) / 0.1);
      for (let d = 60; d < (e.beamCut ?? beamLen(e)); d += 160) light(e.x + c * d, e.y + sn * d, 260, [176, 110, 255], 0.55 * env);
    }
    return {
      emit: this.emitBuf, emitN: this.emitN,
      s, camX: this.camX, camY: this.camY, rot: this.camRot, piv: [this.pivX * k, this.pivY * k],
      haze: [(tint[0] * tl) / 255, (tint[1] * tl) / 255, (tint[2] * tl) / 255, 0.86 * this.fog], hazeR: see * 1.25, veilR: see * 1.1,
      dist, gw, gh, cell: CELL,
      wards: this.liveWards.map((w) => [this.wx(w), this.wy(w)] as [number, number]), wardR: FOG_WARD * 1.25,
      veils, lights,
    };
  }

  private emitN = 0;
  /**
   * Lichtquellen dieses Bilds (Welt → Gerätepixel, je 7 Zahlen in emitBuf): Geschosse, Raketen, Explosionen, Triebwerke,
   * Strahlen. Ihr Licht fällt auf die Rümpfe und wird im Nebel gestreut
   */
  private collectLights(cw: number, ch: number): number {
    const s = this.zoom * (cw / this.w);
    let en = 0;
    const emit = (wx: number, wy: number, r: number, color: string | [number, number, number], I: number) => {
      if (I <= 0.01) return;
      const [qx, qy] = this.ws(wx, wy), x = qx * (s / this.zoom), y = qy * (s / this.zoom), R = r * s * 1.6;
      if (x < -R || y < -R || x > cw + R || y > ch + R) return;
      if (this.emitBuf.length < (en + 1) * 7) { const b = new Float32Array(this.emitBuf.length * 2 + 70); b.set(this.emitBuf); this.emitBuf = b; }
      const [cr, cg, cb] = typeof color === 'string' ? rgbOf(color) : color, i = en * 7;
      this.emitBuf[i] = x; this.emitBuf[i + 1] = y; this.emitBuf[i + 2] = R;
      this.emitBuf[i + 3] = cr; this.emitBuf[i + 4] = cg; this.emitBuf[i + 5] = cb; this.emitBuf[i + 6] = I;
      en++;
    };
    for (const b of this.bullets) emit(b.x, b.y, b.xl ? 300 : 140 + 40 * b.w, b.color, b.xl ? 0.6 : 0.22 + 0.05 * b.w);
    for (const m of this.missiles) emit(m.x, m.y, 210, '#ffb070', 0.4);
    for (const m of this.eMissiles) emit(m.x, m.y, m.small ? 150 : 210, '#ff8a5c', m.small ? 0.28 : 0.4);
    for (const f of this.flares) emit(f.x, f.y, f.r * 2.2, f.color, 0.8 * (1 - f.t / f.max) ** 1.4);
    for (const st of this.storms) emit(st.x, st.y, st.r, [214 / 255, 226 / 255, 1], this.stormGlow(st) * 0.7);
    const kh = this.side === 'khaak', eng = kh ? '#b45cff' : this.side === 'xenon' ? '#ff4a5a' : '#ff9a4a';
    for (const e of this.enemies) {
      // Triebwerke der Jäger und Späher
      if (FIGHTERS.has(e.kind) && e.kind !== 'm' && !e.parent) emit(e.x - Math.cos(e.ang) * e.r * 0.8, e.y - Math.sin(e.ang) * e.r * 0.8, e.r * 9, eng, kh ? 0.2 : 0.14);
      // Laser- und Kyon-Strahlen: Licht entlang des Strahls
      if (e.beamT && e.beamT > 0 && e.beamT <= (e.beamDur ?? LASER_FIRE)) {
        const c = Math.cos(e.beamA!), sn = Math.sin(e.beamA!), len = e.beamCut ?? beamLen(e);
        for (let d = 40; d < len; d += 90) emit(e.x + c * d, e.y + sn * d, 200, kh ? '#c98cff' : '#ff7a84', 0.22);
      }
    }
    // brennende Großkampfschiffe beleuchten ihren eigenen Rumpf
    for (const [fx, fy, r, col, I] of this.capLights) emit(fx, fy, r, col, I);
    for (const w of this.cover) if (w.piece && w.piece.t < 40) for (const f of w.piece.fires) { const c = Math.cos(w.rot), sn = Math.sin(w.rot); emit(w.x + f.x * c - f.y * sn, w.y + f.x * sn + f.y * c, f.s * 6, '#ff8a3a', 0.35 * (1 - w.piece.t / 40)); }
    for (const io of this.ions) emit(io.x, io.y, 160, '#8fb4ff', 0.22);
    for (const z of this.zaps) for (const [hx, hy] of z.hits) emit(hx, hy, 170, z.emp ? '#9ffff0' : '#bcd4ff', 0.4 * (1 - z.t / z.max));
    // Lanzen: gleißender Schuss, dann Nachglühen; Strahlentürme: Licht entlang des Strahls und am Ziel
    for (const r of this.rails) {
      const k2 = r.t / (r.max ?? 0.22), len = Math.hypot(r.x2 - r.x1, r.y2 - r.y1), I = r.heavy ? 0.55 * k2 ** 1.2 : 0.3 * k2;
      for (let d = 0; d <= len; d += 110) emit(r.x1 + ((r.x2 - r.x1) * d) / len, r.y1 + ((r.y2 - r.y1) * d) / len, r.heavy ? 260 : 170, r.color, I);
    }
    for (const [x1, y1, x2, y2, col, bw] of this.tBeams) {
      const len = Math.hypot(x2 - x1, y2 - y1) || 1, c = col ?? this.tw.color;
      for (let d = 0; d <= len; d += 120) emit(x1 + ((x2 - x1) * d) / len, y1 + ((y2 - y1) * d) / len, 150 + 60 * (bw ?? 0), c, 0.12 + 0.08 * (bw ?? 0));
      emit(x2, y2, 180 + 60 * (bw ?? 0), c, 0.3 + 0.1 * (bw ?? 0));
    }
    this.emitN = en;
    return en;
  }

  /** mit Effekt-Ebene: Geschosse, Lanzen und Strahlen dort (boltFrame) statt in 2D */
  private glShots = false;
  private boltBuf = new Float32Array(BOLT_STRIDE * 512);
  /** Geschosse, Lanzen, Strahlen und Raketenschweife für die Effekt-Ebene (Welt) */
  private boltFrame(): { data: Float32Array; n: number } {
    let n = 0;
    const [vx0, vy0, vx1, vy1] = this.viewBox(300);
    const put = (x: number, y: number, ang: number, L: number, core: number, halo: number, kind: number, seed: number, color: string | [number, number, number], a: number) => {
      if (a <= 0.01) return;
      if (this.boltBuf.length < (n + 1) * BOLT_STRIDE) { const b = new Float32Array(this.boltBuf.length * 2); b.set(this.boltBuf); this.boltBuf = b; }
      const [r, g, bl] = typeof color === 'string' ? rgbOf(color) : color, i = n * BOLT_STRIDE, B = this.boltBuf;
      B[i] = x; B[i + 1] = y; B[i + 2] = ang; B[i + 3] = L;
      B[i + 4] = core; B[i + 5] = halo; B[i + 6] = kind; B[i + 7] = seed;
      B[i + 8] = r; B[i + 9] = g; B[i + 10] = bl; B[i + 11] = a;
      n++;
    };
    const seg = (x1: number, y1: number, x2: number, y2: number, core: number, halo: number, seed: number, color: string, a: number) => {
      if (Math.max(x1, x2) < vx0 || Math.min(x1, x2) > vx1 || Math.max(y1, y2) < vy0 || Math.min(y1, y2) > vy1) return;
      put(x2, y2, Math.atan2(y2 - y1, x2 - x1), Math.hypot(x2 - x1, y2 - y1), core, halo, 3, seed, color, a);
    };
    for (const r of this.rails) {
      const k = r.t / (r.max ?? 0.22), sd = r.seed ?? 0;
      if (r.heavy) {
        // schwere Lanze: gleißender Schuss, dann flackerndes Nachglühen, das schmaler wird
        const q = 1 - k, env = Math.pow(k, 1.6), core = Math.max(0, 1 - q / 0.18) ** 2;
        const flick = 0.82 + 0.18 * Math.sin(sd + q * 38) * Math.sin(sd * 1.7 + q * 21);
        seg(r.x1, r.y1, r.x2, r.y2, 1.2 + 3.5 * core + 1.6 * env, 4 + 9 * core + 4 * env, sd, r.color, Math.min(1.4, (0.9 * env + 0.9 * core) * flick));
        if (core > 0.02) put(r.x2, r.y2, 0, 0, 5 + 10 * core, 18 + 26 * core, 2, sd, r.color, core);
      } else seg(r.x1, r.y1, r.x2, r.y2, 0.5 + 0.7 * k, 2 + 3 * k, sd, r.color, k);
    }
    for (const [x1, y1, x2, y2, col, bw] of this.tBeams) {
      const c = col ?? this.tw.color, w = bw ?? 0;
      seg(x1, y1, x2, y2, w ? 0.9 * Math.sqrt(w) : 0.7, w ? 4.5 * w : 2.4, x1 * 0.013, c, 0.9);
      if (w) {
        put(x1, y1, 0, 0, 2.2 * w, 5 * w, 2, 0.3, c, 0.9);
        put(x2, y2, 0, 0, (3 + Math.random() * 1.2) * w, 8 * w, 2, 0.7, c, 1);
      }
    }
    for (const b of this.bullets) {
      if (b.x < vx0 || b.x > vx1 || b.y < vy0 || b.y > vy1) continue;
      const v = Math.hypot(b.vx, b.vy) || 1, ang = Math.atan2(b.vy, b.vx), sd = (b.x * 0.37 + b.y * 0.11) % 1;
      // Bauchturm: nur das Stück der Leuchtspur, das schon unter dem Rumpf hervorgekommen ist
      const spur = (L: number) => (b.ex == null ? L : Math.min(L, Math.hypot(b.x - b.ex, b.y - b.ey!)));
      if (b.slug) { put(b.x, b.y, ang, spur(Math.min(190, v * 0.11)), b.w * 0.45, b.w * 1.7, 0, sd, b.color, 1); continue; }
      if (b.glow) { put(b.x, b.y, ang, spur(38), b.w * 0.5, b.w * 1.4 + 1.5, 0, sd, b.color, 1); continue; }
      // Reißzahn: Speergeschoss mit Flammenschweif
      if (b.burn) { put(b.x, b.y, ang, spur(72 + 12 * Math.sin(this.time * 23 + b.x)), b.w * 1.3, b.w * 1.7, 1, sd, b.color, 1); continue; }
      // Plasma: kochender Ball – eigener deutlich größer als sein Kaliber, gegnerische (Kaliber 11) etwa wie ihr Kaliber
      if (b.w >= 5) { const R = b.w * (b.from === 'p' ? 1.75 : 1); put(b.x, b.y, ang, spur(R * 4.2), R, R * 0.9, 5, b.seed ??= Math.random(), b.color, 1); continue; }
      if (b.split != null) { put(b.x, b.y, ang, spur(30), b.w * 0.55, b.w * 1.8, 0, sd, '#ffc070', 1); continue; }
      if (b.shard) {
        const age = clamp(1 - b.life / SHARD_LIFE, 0, 1);
        put(b.x, b.y, ang, 10 + 12 * (1 - age), 0.6, 1.5, 0, sd, shardColor(age), 1 - age * age);
        continue;
      }
      // Standard: Spur nach Tempo, Kern und Hof nach Kaliber; Flakgranate mit langer, warmer Spur
      const L = b.pflak ? 30 : Math.max(b.from === 'p' ? 16 : 11, Math.min(36, v * 0.016));
      put(b.x, b.y, ang, spur(L), b.w * 0.5, b.w * (b.pflak ? 2.2 : 1.6) + 1, 0, sd, b.color, 1);
    }
    // Laser (Xenon) und Kyon-Strahlen (Kha'ak): breiter Schein, flackernder Kern; Kyon mit Energiekugeln, die zum Ziel
    // fließen, und gleißendem Austritt am Turm
    const kh = this.side === 'khaak', t = this.time;
    for (const e of this.enemies) {
      if (!e.beamT || e.beamT <= 0 || e.beamT > (e.beamDur ?? LASER_FIRE)) continue;
      const a = e.beamA!, c = Math.cos(a), sn = Math.sin(a), x0 = e.x + c * 26, y0 = e.y + sn * 26;
      const L = Math.max(0, (e.beamCut ?? beamLen(e)) - 26), x1 = x0 + c * L, y1 = y0 + sn * L;
      if (e.beamDur) {
        const env = Math.min(1, e.beamT / 0.15, (e.beamDur - e.beamT) / 0.1), fl = (e.beamK ?? 1) > 1 ? 1.3 : 1;
        if (env <= 0) continue;
        seg(x0, y0, x1, y1, 1.2 + 2.2 * fl, 18 * fl, e.x * 0.01, '#a855f7', env * 1.1);
        seg(x0, y0, x1, y1, 1.6 * fl, 5 * fl, e.y * 0.01, '#c98cff', env);
        const gap = 170, off = (t * 1250 + e.x * 3) % gap;
        for (let d = off; d < L; d += gap) {
          const px = x0 + c * d, py = y0 + sn * d;
          if (px > vx0 && px < vx1 && py > vy0 && py < vy1) put(px, py, a, 0, 2.6, 9, 2, d * 0.001, '#d7a8ff', env * (0.7 + 0.3 * Math.sin(d * 0.05 + t * 9)));
        }
        put(x0, y0, a, 0, 6 * fl, 16 * fl, 2, 0.5, '#d7a8ff', env);
      } else {
        const k = Math.min(1, e.beamT / 0.12, (LASER_FIRE - e.beamT) / 0.06);
        seg(x0, y0, x1, y1, 1.6, 6, e.x * 0.01, kh ? '#c98cff' : '#ff7a84', k * 1.1);
        put(x0, y0, a, 0, 4, 10, 2, 0.2, kh ? '#c98cff' : '#ff7a84', k);
      }
    }
    // Triebwerke der Jäger und Späher: heller Kern, Leuchtspur gegen die Flugrichtung (Länge nach Tempo)
    const engCol = kh ? '#b45cff' : this.side === 'xenon' ? '#ff4a5a' : '#ff9a4a';
    for (const e of this.enemies) {
      if (!FIGHTERS.has(e.kind) || e.kind === 'm' || e.parent || e.x < vx0 || e.x > vx1 || e.y < vy0 || e.y > vy1) continue;
      const c = Math.cos(e.ang), s2 = Math.sin(e.ang), tx = e.x - c * e.r * 0.8, ty = e.y - s2 * e.r * 0.8;
      const v = Math.hypot(e.vx, e.vy), a = (kh ? 0.95 : 0.7) * (0.6 + 0.4 * Math.min(1, v / 150));
      const w = Math.max(e.r * 0.16, 0.8 / this.zoom);
      put(tx, ty, v > 20 ? Math.atan2(e.vy, e.vx) : e.ang, v > 20 ? Math.min(v * 0.14, 44) : 0, w, Math.max(e.r * 0.55, 2 / this.zoom), 0, 0, engCol, a);
    }
    this.capShieldBolts(seg);
    this.cmdLines(seg);
    this.capGlowBolts(put);
    // Ionenschleier
    for (const io of this.ions) {
      const life = Math.min(1, io.t / 0.5) * Math.min(1, (ION_T - io.t) / 0.15 + 0.3);
      put(io.x, io.y, 0, 0, 0, ION_R * 1.05, 4, io.seed % 1, [0.47, 1, 0.94], life * 0.8);
    }
    // Kettenblitze: gezackte Pfade als Strahlstücke, Verästelungen schwächer; Einschläge als Lichtpunkt
    for (const z of this.zaps) {
      const u = z.t / z.max, a = u ** 0.6 * (0.7 + 0.3 * Math.abs(Math.sin(u * 19)));
      const col = z.emp ? ZAP_COLOR.stoerblitz : ZAP_COLOR.blitz, lw = Math.max(1, 0.6 / this.zoom);
      for (const [list, cw, hw, al] of [[z.paths, 0.9, 3.2, 1], [z.fil, 0.5, 1.8, a * 0.55], [z.forks, 0.45, 1.6, a * 0.7]] as const)
        for (const p of list) for (let i = 1; i < p.length; i++) seg(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], cw * lw, hw * lw, i * 0.37, col, a * al);
      for (const [x, y] of z.hits) put(x, y, 0, 0, 3 + 2 * u, 9 + 5 * u, 2, 0.4, col, a);
    }
    // Raketen: kurzer, heißer Abgasschweif hinter dem Rumpf
    for (const m of this.missiles) {
      if (m.x < vx0 || m.x > vx1 || m.y < vy0 || m.y > vy1 || (m.rise != null && m.rise > 0)) continue;
      const v = Math.hypot(m.vx, m.vy) || 1, ux = m.vx / v, uy = m.vy / v, sz = m.mini ? 11 : m.def.size;
      put(m.x - ux * sz * 0.45, m.y - uy * sz * 0.45, Math.atan2(uy, ux), 26 + sz * 0.6, 1.3, 4.5, 0, 0, '#ffb070', 0.9);
    }
    for (const m of this.eMissiles) {
      if (m.x < vx0 || m.x > vx1 || m.y < vy0 || m.y > vy1) continue;
      const v = Math.hypot(m.vx, m.vy) || 1, ux = m.vx / v, uy = m.vy / v, sz = m.small ? 10 : 16;
      put(m.x - ux * sz * 0.45, m.y - uy * sz * 0.45, Math.atan2(uy, ux), m.small ? 20 : 30, m.small ? 1 : 1.4, m.small ? 3.5 : 5, 0, 0, '#ff8a5c', 0.9);
    }
    return { data: this.boltBuf, n };
  }

  /** Rumpfmaske: Körper in geringer Auflösung (für das Anstrahlen auf der Effekt-Ebene) */
  private hullCv: HTMLCanvasElement | null = null;
  private beginHull(ctx: CanvasRenderingContext2D): (() => void) | null {
    if (typeof document === 'undefined' || !fxGL()) return null;
    const cv = (this.hullCv ??= document.createElement('canvas'));
    const f = Math.min(1, this.w / ctx.canvas.width), W = Math.ceil(ctx.canvas.width * f), H = Math.ceil(ctx.canvas.height * f);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const m = cv.getContext('2d')!;
    m.setTransform(1, 0, 0, 1, 0, 0);
    m.globalAlpha = 1;
    m.clearRect(0, 0, W, H);
    const orig = ctx.drawImage, self = ctx as unknown as { drawImage: (...a: unknown[]) => void };
    self.drawImage = (...a: unknown[]) => {
      (orig as (...a: unknown[]) => void).apply(ctx, a);
      if (ctx.globalCompositeOperation !== 'source-over' || ctx.globalAlpha < 0.25) return;
      const t = ctx.getTransform();
      m.setTransform(t.a * f, t.b * f, t.c * f, t.d * f, t.e * f, t.f * f);
      m.globalAlpha = ctx.globalAlpha;
      (m.drawImage as (...a: unknown[]) => void).apply(m, a);
    };
    return () => { delete (self as { drawImage?: unknown }).drawImage; };
  }

  private drawFog(ctx: CanvasRenderingContext2D, t: number): void {
    if (this.fog <= 0.01 || typeof document === 'undefined') return;
    const cw = ctx.canvas.width, ch = ctx.canvas.height, k = cw / this.w;
    const layer = (i: number): CanvasRenderingContext2D => {
      const cv = this.fogCv[i] ?? (this.fogCv[i] = document.createElement('canvas'));
      if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
      const f = cv.getContext('2d')!;
      f.setTransform(1, 0, 0, 1, 0, 0);
      f.globalCompositeOperation = 'source-over';
      f.globalAlpha = 1;
      f.clearRect(0, 0, cw, ch);
      return f;
    };
    // Sichtkreis (beim Aufziehen weit offen): stops = [Anteil des Radius, wie viel Nebel weggenommen wird]
    const see = this.seeR;
    const hole = (f: CanvasRenderingContext2D, wx: number, wy: number, r: number, stops: [number, number][]) => {
      const sx = this.ws(wx, wy)[0] * k, sy = this.ws(wx, wy)[1] * k, R = r * this.zoom * k;
      const g = f.createRadialGradient(sx, sy, 0, sx, sy, R);
      for (const [o, a] of stops) g.addColorStop(o, `rgba(0,0,0,${a})`);
      f.fillStyle = g;
      f.beginPath(); f.arc(sx, sy, R, 0, Math.PI * 2); f.fill();
    };
    const tint = this.side === 'pirate' ? [52, 43, 38] : this.side === 'xenon' ? [56, 32, 36] : this.side === 'heg' ? [32, 40, 52] : [40, 32, 56];
    // 1. Dunst: schluckt Licht – was weiter weg ist, verschwindet allmählich in der Nebelfarbe (breiter Übergang,
    //    keine Kante), nah bei dir nur ein Hauch
    const d = layer(0);
    // heller Nebel: auch der Dunst etwas heller (leuchtendes Gas), dunkler: Qualm
    const tl = 0.75 + this.fogTone * 0.35;
    d.fillStyle = `rgba(${Math.round(tint[0] * tl)},${Math.round(tint[1] * tl)},${Math.round(tint[2] * tl)},${0.86 * this.fog})`;
    d.fillRect(0, 0, cw, ch);
    d.globalCompositeOperation = 'destination-out';
    const haze: [number, number][] = [[0, 0.9], [0.4, 0.85], [0.75, 0.3], [1, 0]];
    this.clearAroundHull(d, see * 1.25, haze, k);
    for (const w of this.liveWards) hole(d, this.wx(w), this.wy(w), FOG_WARD * 1.25, haze);
    // 2. Schwaden: weiche Schleier, die Licht streuen – hellen auf (Bildschirm-Mischung) statt Dinge abzudecken;
    //    in der Spielwelt verteilt (je Zelle fest gewürfelt), drei Lagen treiben verschieden schnell
    const v = layer(1);
    const veilRgb = this.veilRgb, side = this.side;
    const vw = this.w / this.zoom, vh = this.h / this.zoom;
    for (const [lay, par, CELL, a0, sz] of [[0, 0.85, 1500, 0.85, 1], [1, 1, 1150, 0.9, 0.8], [2, 1.08, 650, 0.65, 0.42]] as const) {
      const ox = this.camX * par + t * (lay === 2 ? 16 : lay ? 7 : -4), oy = this.camY * par + t * (lay === 2 ? -5 : lay ? 3 : 2);
      const i0 = Math.floor((ox - 1800) / CELL), i1 = Math.floor((ox + vw + 1800) / CELL);
      const j0 = Math.floor((oy - 1800) / CELL), j1 = Math.floor((oy + vh + 1800) / CELL);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const h1 = cellHash(i, j, lay, 11), h2 = cellHash(i, j, lay, 12), h3 = cellHash(i, j, lay, 13);
        const img = fogVeil(side, Math.floor(h1 * FOG_VEILS), veilRgb);
        if (!img) continue;
        const size = (1700 + h2 * 1800) * sz;
        const wx = (i + 0.2 + h2 * 0.6) * CELL, wy = (j + 0.2 + h3 * 0.6) * CELL;
        const sx = (wx - ox) * this.zoom * k, sy = (wy - oy) * this.zoom * k;
        const W = size * this.zoom * k, H = W * (img.height / img.width);
        v.save();
        v.translate(sx, sy);
        v.rotate(h3 * Math.PI * 2);
        // jede Schwade etwas anders hell, dazu die Grundhelligkeit des Felds
        v.globalAlpha = Math.min(1, (a0 - h1 * 0.45) * this.fogTone * this.fog);
        v.globalCompositeOperation = 'screen';
        v.drawImage(img, -W / 2, -H / 2, W, H);
        v.restore();
      }
    }
    // Licht auf den Schwaden: Gewitter und Explosionen erhellen nur dort, wo Gas ist ('source-atop')
    v.globalCompositeOperation = 'source-atop';
    const light = (wx: number, wy: number, r: number, rgb: string, a: number) => {
      if (a <= 0.01) return;
      const sx = this.ws(wx, wy)[0] * k, sy = this.ws(wx, wy)[1] * k, R = r * this.zoom * k;
      const g = v.createRadialGradient(sx, sy, 0, sx, sy, R);
      g.addColorStop(0, `rgba(${rgb},${Math.min(1, a)})`);
      g.addColorStop(0.45, `rgba(${rgb},${Math.min(1, a) * 0.45})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      v.globalAlpha = 1;
      v.fillStyle = g;
      v.fillRect(sx - R, sy - R, R * 2, R * 2);
    };
    for (const s of this.storms) light(s.x, s.y, s.r, '214,226,255', this.stormGlow(s) * 0.95);
    for (const f of this.flares) light(f.x, f.y, f.r, '255,170,90', (1 - f.t / f.max) ** 1.5 * 0.8);
    // Kyon-Strahlen tauchen die Schwaden längs des Strahls in violettes Licht
    for (const e of this.enemies) {
      if (!e.beamDur || !e.beamT || e.beamT > e.beamDur) continue;
      const c = Math.cos(e.beamA!), sn = Math.sin(e.beamA!), env = Math.min(1, e.beamT / 0.15, (e.beamDur - e.beamT) / 0.1);
      for (let d = 60; d < (e.beamCut ?? beamLen(e)); d += 160) light(e.x + c * d, e.y + sn * d, 260, '176,110,255', 0.55 * env);
    }
    // nah bei dir dünner, damit das Geschehen lesbar bleibt
    v.globalAlpha = 1;
    v.globalCompositeOperation = 'destination-out';
    this.clearAroundHull(v, see * 1.1, [[0, 0.55], [0.5, 0.4], [1, 0]], k);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(d.canvas, 0, 0);
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(v.canvas, 0, 0);
    ctx.restore();
  }

  private drawRadar(ctx: CanvasRenderingContext2D): void {
    const RADAR = 1500, [x0, y0, rw, rh] = this.radarRect;
    const sc = rw / (RADAR * 2);
    ctx.save();
    // Fassung wie bei den Kampftasten: dunkles Metall mit Fase und Schlagschatten
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3;
    const bez = ctx.createLinearGradient(0, y0 - 4, 0, y0 + rh + 4);
    bez.addColorStop(0, '#33454f'); bez.addColorStop(0.5, '#18242c'); bez.addColorStop(1, '#070e13');
    ctx.fillStyle = bez;
    ctx.beginPath(); ctx.roundRect(x0 - 4, y0 - 4, rw + 8, rh + 8, 10); ctx.fill();
    ctx.restore();
    const rim = ctx.createLinearGradient(0, y0 - 4, 0, y0 + rh + 4);
    rim.addColorStop(0, 'rgba(255,255,255,0.3)'); rim.addColorStop(0.45, 'rgba(255,255,255,0.05)'); rim.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.strokeStyle = rim; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x0 - 3.5, y0 - 3.5, rw + 7, rh + 7, 9.5); ctx.stroke();
    // Bildschirm: dunkles Glas, zur Mitte hin leicht grünlich
    ctx.beginPath();
    ctx.roundRect(x0, y0, rw, rh, 6);
    ctx.clip();
    const cx = x0 + rw / 2, cy = y0 + rh / 2;
    const scr = ctx.createRadialGradient(cx, cy, 2, cx, cy, rw * 0.75);
    scr.addColorStop(0, 'rgba(18,58,60,0.95)'); scr.addColorStop(1, 'rgba(2,8,12,0.97)');
    ctx.fillStyle = scr;
    ctx.fillRect(x0, y0, rw, rh);
    // feines Raster und Entfernungsringe
    ctx.strokeStyle = 'rgba(95,240,216,0.07)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (const f of [0.25, 0.5, 0.75]) { ctx.moveTo(x0 + rw * f, y0); ctx.lineTo(x0 + rw * f, y0 + rh); ctx.moveTo(x0, y0 + rh * f); ctx.lineTo(x0 + rw, y0 + rh * f); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(95,240,216,0.1)';
    for (const f of [0.22, 0.44]) { ctx.beginPath(); ctx.arc(cx, cy, rw * f, 0, Math.PI * 2); ctx.stroke(); }
    // umlaufender Abtaststrahl mit nachglimmender Spur
    if (ctx.createConicGradient) {
      const sa = (this.time * 1.4) % (Math.PI * 2), sw = ctx.createConicGradient(sa - 1.1, cx, cy);
      sw.addColorStop(0, 'rgba(95,240,216,0)'); sw.addColorStop(0.17, 'rgba(95,240,216,0.13)'); sw.addColorStop(0.175, 'rgba(95,240,216,0)'); sw.addColorStop(1, 'rgba(95,240,216,0)');
      ctx.fillStyle = sw; ctx.fillRect(x0, y0, rw, rh);
    }
    // Kamera dreht mit: auch das Radar zeigt in Flugrichtung nach oben
    if (this.camRot) { ctx.translate(cx, cy); ctx.rotate(this.camRot); ctx.translate(-cx, -cy); }
    const pos = (x: number, y: number, edge = false): [number, number] | null => {
      let rx = (x - this.px) * sc, ry = (y - this.py) * sc;
      const m = Math.max(Math.abs(rx) / (rw / 2 - 3), Math.abs(ry) / (rh / 2 - 3));
      if (m > 1) { if (!edge) return null; rx /= m; ry /= m; }
      return [cx + rx, cy + ry];
    };
    // Hive: Karte im Kopf – nur die gesehenen Gänge (bzw. alle, sobald Ilms Plan gefunden ist)
    if (this.tube && this.mapSeen) {
      const t = this.tube, C = HIVE_MAP_CELL, W = Math.ceil(t.WW / C), cs = C * sc + 0.6, seen = new Path2D(), plan = new Path2D();
      for (let gy = Math.max(0, Math.floor((this.py - RADAR) / C)); gy <= Math.floor((this.py + RADAR) / C); gy++) for (let gx = Math.max(0, Math.floor((this.px - RADAR) / C)); gx < W && gx <= Math.floor((this.px + RADAR) / C); gx++) {
        const k = gy * W + gx, x = gx * C, y = gy * C;
        if (k >= this.mapSeen.length) continue;
        const p = pos(x, y);
        if (!p) continue;
        if (this.mapSeen[k]) seen.rect(p[0], p[1], cs, cs);
        else if (this.mapPlan?.[k]) plan.rect(p[0], p[1], cs, cs);
      }
      ctx.fillStyle = 'rgba(180,107,255,0.16)'; ctx.fill(plan);
      ctx.fillStyle = 'rgba(180,107,255,0.38)'; ctx.fill(seen);
    }
    // Kartenrand und Bildausschnitt
    ctx.strokeStyle = 'rgba(110,220,205,0.18)';
    ctx.strokeRect(cx + (0 - this.px) * sc, cy + (0 - this.py) * sc, this.WW * sc, this.WH * sc);
    ctx.strokeStyle = this.camRot ? 'rgba(0,0,0,0)' : 'rgba(228,243,240,0.3)';
    ctx.strokeRect(cx + (this.camX - this.px) * sc, cy + (this.camY + TOP / this.zoom - this.py) * sc, (this.w / this.zoom) * sc, ((this.h - TOP) / this.zoom) * sc);
    // Kreis um jedes Schutzziel: ab hier wird es für es gefährlich
    const wps = this.liveWards.map((w) => pos(this.wx(w), this.wy(w), true)!);
    ctx.strokeStyle = 'rgba(95,240,216,0.25)';
    for (const fp of wps) {
      ctx.beginPath();
      ctx.arc(fp[0], fp[1], 300 * sc, 0, Math.PI * 2);
      ctx.stroke();
    }
    const dot = (p: [number, number] | null, c: string, r = 1.6) => { if (!p) return; ctx.fillStyle = c; ctx.fillRect(p[0] - r, p[1] - r, r * 2, r * 2); };
    for (const c of this.crates) if (!c.done) dot(pos(c.x, c.y), c.tow ? '#9ffff0' : '#ffd27a', 1.6);
    if (this.mission === 'ueberfall') dot(pos(this.gateX, this.gateCy, true), '#9fe6ff', 3);
    for (const k of this.rocks) dot(pos(k.x, k.y), 'rgba(168,154,138,0.6)', 1.2);
    // Wracks als graue Flecken in ihrer Größe, die Anomalie als Ring
    for (const w of this.cover) { const p = pos(w.x, w.y); if (p) { ctx.fillStyle = 'rgba(150,150,160,0.55)'; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.5, w.size * 0.3 * sc), 0, Math.PI * 2); ctx.fill(); } }
    if (this.anomaly) { const p = pos(this.anomaly.x, this.anomaly.y, true); if (p) { ctx.strokeStyle = 'rgba(200,170,255,0.6)'; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(2, this.anomaly.R * sc * 0.5), 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(p[0], p[1], 1.6, 0, Math.PI * 2); ctx.fill(); } }
    for (const m of this.mines) dot(pos(m.x, m.y), 'rgba(255,181,71,0.7)', 1);
    for (const p of this.pickups) dot(pos(p.x, p.y), '#6be38f', 1.4);
    for (const e of this.enemies) if (!e.parent && !e.unseen && this.seen(e.x, e.y, e.r)) dot(pos(e.x, e.y, true), e.kind === 'boss' ? '#ff5c6c' : SPEC[e.kind].color, e.kind === 'boss' || e.kind === 'cargo' ? 3 : 1.7);
    // Nebel: Radar rauscht, Sichtkreis eingezeichnet
    if (this.fog > 0.05) {
      ctx.fillStyle = `rgba(160,170,180,${0.08 * this.fog})`;
      for (let i = 0; i < 40; i++) ctx.fillRect(x0 + Math.random() * rw, y0 + Math.random() * rh, 1, 1);
      ctx.strokeStyle = `rgba(228,243,240,${0.3 * this.fog})`;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.arc(cx, cy, (this.fogSee + this.hullReach) * sc, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const fp of wps) dot(fp, '#5ff0d8', 2.8);
    // eigener Jäger als kleiner Pfeil
    ctx.translate(cx, cy);
    ctx.rotate(this.aimA + Math.PI / 2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -4); ctx.lineTo(3, 3); ctx.lineTo(-3, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Glas: Lichtkante oben und dunkle Innenkante
    ctx.save();
    const gl = ctx.createLinearGradient(0, y0, 0, y0 + rh * 0.45);
    gl.addColorStop(0, 'rgba(255,255,255,0.13)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl;
    ctx.beginPath(); ctx.roundRect(x0 + 1, y0 + 1, rw - 2, rh * 0.45, [5, 5, 0, 0]); ctx.fill();
    ctx.strokeStyle = 'rgba(95,240,216,0.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x0 + 0.5, y0 + 0.5, rw - 1, rh - 1, 6); ctx.stroke();
    ctx.restore();
    // Hinweis: antippen öffnet die taktische Karte (kleine Ecken unten rechts)
    const [rx, ry, rw2, rh2] = this.radarRect, ex = rx + rw2 - 4, ey = ry + rh2 - 4;
    ctx.save();
    ctx.strokeStyle = 'rgba(159,255,240,0.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ex - 7, ey); ctx.lineTo(ex, ey); ctx.lineTo(ex, ey - 7);
    ctx.moveTo(ex - 3, ey - 3); ctx.lineTo(ex - 8, ey - 8);
    ctx.stroke();
    ctx.restore();
  }

  private drawProgress(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.font = '600 11px "Chakra Petch", Barlow, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(169,195,198,0.85)';
    const x = 12, y = TOP + 14;
    const bar = (label: string, f: number, col: string) => {
      ctx.fillText(label, x, y);
      const bx = x + ctx.measureText(label).width + 8;
      ctx.fillStyle = 'rgba(110,220,205,0.2)';
      ctx.fillRect(bx, y - 6, 110, 4);
      ctx.fillStyle = col;
      ctx.fillRect(bx, y - 6, 110 * clamp(f, 0, 1), 4);
    };
    const m = this.mission;
    if (m === 'flucht') bar('SPRUNGANTRIEB', this.charge, '#7fd8ff');
    else if (m === 'hive' && this.tube) {
      // Hive: Weg zum Kern (bzw. bei der Flucht zum Ausgang) und offene Brutöffnungen, Brutsäcke
      const t = this.tube, go = this.hiveEsc ? clamp((this.py - t.coreY) / (t.entryY - t.coreY), 0, 1) : clamp((t.entryY - this.py) / (t.entryY - t.coreY), 0, 1);
      // Störung: der Weg zum Kern springt, Zeichen zerfallen
      const glitch = this.hEvent?.kind === 'stoerung';
      bar(glitch && Math.random() < 0.5 ? 'Z█M K█RN' : this.hiveEsc ? 'FLUCHT ZUM AUSGANG' : 'ZUM KERN', glitch ? Math.random() : go, this.hiveEsc ? '#ff9a5c' : '#c77dff');
      if (glitch) {
        ctx.save();
        for (let i = 0; i < 7; i++) { ctx.fillStyle = rgba(i % 2 ? '#b46bff' : '#9ff0ff', 0.04 + Math.random() * 0.07); ctx.fillRect(0, Math.random() * this.h, this.w, 2 + Math.random() * 12); }
        ctx.restore();
      }
      const open = this.enemies.filter((e) => e.parent?.nest && e.weapon === 'brut').length;
      ctx.fillStyle = 'rgba(169,195,198,0.85)';
      // Unruhe: ruhig (blassviolett), unruhig (gelb), alarmiert (rot, pulsierend)
      const lv = this.unrestLevel, ucol = lv === 2 ? '#ff5c6c' : lv === 1 ? '#ffb547' : '#a98bd8';
      const uy = y + 16, ul = lv === 2 ? 'ALARMIERT' : lv === 1 ? 'UNRUHIG' : 'UNRUHE';
      ctx.fillStyle = lv === 2 ? rgba('#ff8a96', 0.7 + 0.3 * Math.sin(this.time * 8)) : 'rgba(169,195,198,0.85)';
      ctx.fillText(ul, x, uy);
      const ubx = x + ctx.measureText(ul).width + 8;
      ctx.fillStyle = 'rgba(110,220,205,0.2)';
      ctx.fillRect(ubx, uy - 6, 110, 4);
      ctx.fillStyle = ucol;
      ctx.fillRect(ubx, uy - 6, 110 * clamp(this.unrest / 100, 0, 1), 4);
      // Schwellen als feine Striche
      ctx.fillStyle = 'rgba(228,243,240,0.5)';
      for (const th of [UNREST_STIR, UNREST_ALARM]) ctx.fillRect(ubx + 110 * (th / 100), uy - 8, 1, 8);
      ctx.fillStyle = 'rgba(169,195,198,0.85)';
      if (!this.hiveEsc) ctx.fillText(`${open ? `BRUTÖFFNUNGEN ${open}/${NEST_OPEN}` : this.enemies.some((e) => e.nest) ? 'KERN UNGESCHÜTZT' : ''}`, x, uy + 16);
    }
    else if (m === 'bergung') bar(`CONTAINER ${this.crateDone}/${CRATES}${this.crateLost ? ` · ${this.crateLost} VERLOREN` : ''}`, this.crateDone / CRATES, '#6be38f');
    else if (m === 'ueberfall') {
      ctx.fillText(`PIRATENKONVOI · ${this.cargoKilled} ZERSTÖRT${this.cargoEscaped ? ` · ${this.cargoEscaped} ENTKOMMEN` : ''}`, x, y);
      // Vorsprung des vordersten Frachters zum Tor
      const lead = this.enemies.filter((e) => e.kind === 'cargo').reduce((a, e) => Math.min(a, e.y - this.gateCy), Infinity);
      if (Number.isFinite(lead)) { ctx.fillStyle = lead < 600 ? '#ff9aa4' : 'rgba(169,195,198,0.85)'; ctx.fillText(`TOR IN ${Math.max(0, Math.round(lead / (SPEC.cargo.speed * (1 + 0.08 * (this.level - 1)))))} s`, x, y + 16); }
    } else if (m === 'nest') {
      const open = this.enemies.filter((e) => e.parent?.nest && e.weapon === 'brut').length;
      ctx.fillText(open ? `BRUTÖFFNUNGEN ${open}/${NEST_OPEN}` : this.enemies.some((e) => e.nest) ? 'KERN UNGESCHÜTZT' : 'NEST', x, y);
    } else if (m === 'station') {
      ctx.fillText(`WELLE ${Math.max(1, this.wave + 1)} VON ${this.nWaves}${this.isBossWave(Math.max(0, this.wave)) ? ' · GROSSKAMPFSCHIFF' : ''}`, x, y);
      const st = this.wards[0];
      ctx.fillStyle = 'rgba(169,195,198,0.85)';
      if (st) ctx.fillText(`STATIONSTÜRME ${st.tur.filter((q) => q.hp > 0).length}/6`, x, y + 16);
    } else if (this.mode === 'endless' || m === 'ueberleben') {
      ctx.fillText(`WELLE ${Math.max(1, this.wave + 1)}${this.mode === 'endless' ? '' : ` VON ${this.nWaves}`}${this.isBossWave(Math.max(0, this.wave)) ? ' · BOSS' : ''}`, x, y);
    } else {
      ctx.fillText('STRECKE', x, y);
      for (let i = 0; i < this.nWaves; i++) {
        const bx = x + 58 + i * 26;
        const doneW = i < this.wave || (i === this.wave && this.enemies.length === 0 && this.wave >= 0);
        ctx.fillStyle = doneW ? '#5ff0d8' : i === this.wave ? '#ffb547' : 'rgba(110,220,205,0.2)';
        if (i === this.nWaves - 1) { ctx.beginPath(); ctx.arc(bx + 8, y - 4, 5, 0, Math.PI * 2); ctx.fill(); }
        else ctx.fillRect(bx, y - 6, 20, 4);
      }
    }
    const waiting = this.moving && this.fY <= this.fGoal + 1 && this.wave >= 0 && this.enemies.length > 0 && this.gateT < 0;
    if (waiting) {
      ctx.fillStyle = '#ffb547';
      ctx.fillText(this.mission === 'konvoi' ? 'KONVOI WARTET' : 'FRACHTER WARTET', x, y + 18);
    }
    if (this.towing) {
      ctx.fillStyle = '#9ffff0';
      ctx.fillText('CONTAINER AM SEIL', x, y + 18);
    }
    if (this.cruise > 0.3) {
      ctx.fillStyle = rgba('#9ffff0', 0.5 + 0.5 * this.cruise);
      ctx.fillText('REISEANTRIEB', x, y + (waiting || this.towing || m === 'station' || m === 'ueberfall' ? 34 : 18));
    }
    ctx.restore();
  }

  /**
   * Magazinanzeige rechts unten: Füllstand als Segmente (bei kleinen Magazinen) oder Balken, Schusszahl,
   * beim Nachladen ein bernsteinfarbener Fortschrittsbalken mit Restzeit. Strahlwaffen haben kein Magazin.
   */
  /** Befehlsknöpfe der Türme; beim Halten klappen die vier Befehle um den Knopf auf (oben alle, links S, rechts M, unten L) */
  private drawOrders(ctx: CanvasRenderingContext2D): void {
    const btns = this.orderBtns;
    if (!btns.length) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // beim Aufklappen nur der gehaltene Knopf (die Auswahl liegt sonst über den anderen)
    const shown = this.orderDrag ? btns.filter(([w]) => w === this.orderDrag!.which) : btns;
    for (const [which, x, y, r] of shown) {
      const isW = which === 'w', cur = this.orderOf(which), open = this.orderDrag?.which === which, small = r < 18, tiny = r < 13;
      drawKnob(ctx, x, y, r, { color: isW ? '#7fd8ff' : cur === 'alle' ? '#5ff0d8' : '#ffb547', on: open, t: this.time });
      ctx.fillStyle = '#e4f3f0';
      ctx.font = `700 ${tiny ? 9 : small ? 10 : 13}px "Chakra Petch", Barlow, sans-serif`;
      ctx.fillText(this.orderLabel(which), x, y - (small ? 3.5 : 5));
      ctx.fillStyle = isW ? '#9fe6ff' : cur === 'alle' ? 'rgba(169,195,198,0.85)' : '#ffb547';
      ctx.font = `600 ${small ? 7 : 9}px "Chakra Petch", Barlow, sans-serif`;
      ctx.fillText(isW ? (this.man ? { bahn: 'BAHN', zange: 'ZANGE', kessel: 'KESSEL', ring: 'RING', sturm: 'STURM' }[this.man.kind] : WING_SHORT[this.orders.w]) : cur === 'alle' ? 'ALLE' : cur === 'struktur' ? 'STR' : `→ ${cur}`, x, y + (small ? 5.5 : 8));
      if (!open) continue;
      // aufgeklappte Auswahl; beim Träger der Name der Feuergruppe darüber
      const pick = this.orderDrag!.pick, dist = small ? 44 : 52, br = small ? 17 : 19;
      if (small) {
        ctx.font = '600 11px "Chakra Petch", Barlow, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(5,14,22,0.82)';
        const name = this.orderName(which), tw = ctx.measureText(name).width;
        ctx.fillRect(x + dist + br + 8, y - 9, tw + 12, 18);
        ctx.fillStyle = '#e4f3f0';
        ctx.fillText(name, x + dist + br + 14, y);
        ctx.textAlign = 'center';
      }
      const opts: [string, number, number, string][] = isW
        ? WING_DIRS.map(([o, ox, oy]) => [o, ox, oy, o === 'landen' && !this.ship.bays ? 'SAM' : WING_SHORT[o]])
        : ORDER_DIRS.map(([o, ox, oy]) => [o, ox, oy, ORDER_SHORT[o]]);
      for (const [o, dx, dy, label] of opts) {
        const bx = x + dx * dist, by = y + dy * dist, on = pick === o, active = isW ? this.orders.w === o : cur === o;
        ctx.fillStyle = on ? 'rgba(255,181,71,0.9)' : 'rgba(5,14,22,0.88)';
        ctx.strokeStyle = active ? '#ffb547' : 'rgba(110,220,205,0.5)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = on ? '#1a1206' : '#e4f3f0';
        ctx.font = `700 ${label.length > 1 ? 10 : 13}px "Chakra Petch", Barlow, sans-serif`;
        ctx.fillText(label, bx, by);
      }
    }
    ctx.restore();
  }

  /**
   * Vorrat der Raketentürme (Vierlinge, Silos): je Art eine Zeile mit Restzahl und Balken, unter dem Magazin bzw. an
   * seiner Stelle; beim Träger links neben dem Kameraschieber
   */
  private drawTurretAmmo(ctx: CanvasRenderingContext2D): void {
    const rows: [string, number, number][] = [];
    for (const [label, fixed] of [['VIERLINGE', false], ['SILOS', true]] as const) {
      let n = 0, max = 0;
      for (const t of this.pTur) {
        const m = (t.w ?? this.tw).missile;
        if (!m || !!m.fixed !== fixed || t.ammo == null) continue;
        n += t.ammo; max += m.salvos * m.n;
      }
      if (max) rows.push([label, n, max]);
    }
    if (!rows.length) return;
    // etwas breiter als das Magazin (Zahlen bis 1.280), rechtsbündig darunter
    const W = 108, H = 4, mag = !!this.wpn.mag && !this.wpn.beam && this.guns.length > 0;
    const x = this.w - W - (this.ship.aspect ? 48 : 20);
    let y = (this.quer ? TOP + 122 : TOP + 184) + (mag ? 32 : 0);
    ctx.save();
    this.ammoXf(ctx);
    for (const [label, n, max] of rows) {
      const f = n / max, low = f <= 0.2, col = n <= 0 ? '#ff5c6c' : low ? '#ffb547' : '#ffb070';
      ctx.fillStyle = 'rgba(5,14,22,0.72)';
      ctx.strokeStyle = 'rgba(255,176,112,0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x - 6, y - 14, W + 12, H + 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.font = '600 9px "Chakra Petch", Barlow, sans-serif';
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(169,195,198,0.85)';
      ctx.fillText(n <= 0 ? `${label} LEER` : label, x, y - 4);
      ctx.textAlign = 'right';
      ctx.fillStyle = col;
      ctx.fillText(`${n} / ${max}`, x + W, y - 4);
      ctx.fillStyle = 'rgba(255,176,112,0.16)';
      ctx.fillRect(x, y, W, H);
      ctx.fillStyle = col;
      ctx.fillRect(x, y, W * f, H);
      y += 32;
    }
    ctx.restore();
  }

  private drawAmmo(ctx: CanvasRenderingContext2D): void {
    const w = this.wpn;
    // ohne Bordkanonen (Träger) kein Magazin
    if (!w.mag || w.beam || !this.guns.length || this.prologOn) return;
    // klein und unaufdringlich unter den Zoom-Knöpfen – frei vom großen Zielstick
    const W = 84, H = 4;
    const x = this.w - W - 20, y = this.quer ? TOP + 122 : TOP + 184;
    ctx.save();
    this.ammoXf(ctx);
    ctx.fillStyle = 'rgba(5,14,22,0.72)';
    ctx.strokeStyle = 'rgba(110,220,205,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - 6, y - 14, W + 12, H + 20, 6);
    ctx.fill();
    ctx.stroke();
    ctx.font = '600 9px "Chakra Petch", Barlow, sans-serif';
    ctx.textBaseline = 'alphabetic';
    if (this.reloading) {
      const f = 1 - this.reloadLeft / Math.max(0.01, this.reloadMax);
      ctx.fillStyle = '#ffb547';
      ctx.textAlign = 'left';
      ctx.fillText('NACHLADEN', x, y - 4);
      ctx.textAlign = 'right';
      ctx.fillText(`${this.reloadLeft.toFixed(1).replace('.', ',')} s`, x + W, y - 4);
      ctx.fillStyle = 'rgba(255,181,71,0.18)';
      ctx.fillRect(x, y, W, H);
      ctx.fillStyle = '#ffb547';
      ctx.fillRect(x, y, W * f, H);
    } else {
      const n = this.mag, max = w.mag;
      const low = n / max <= 0.25;
      ctx.fillStyle = low ? '#ffb547' : 'rgba(169,195,198,0.85)';
      ctx.textAlign = 'left';
      ctx.fillText('MAGAZIN', x, y - 4);
      ctx.textAlign = 'right';
      ctx.fillStyle = low ? '#ffb547' : '#e4f3f0';
      ctx.fillText(`${n} / ${max}`, x + W, y - 4);
      if (max <= 24) {
        const gap = max > 12 ? 1 : 2, sw = (W - gap * (max - 1)) / max;
        for (let i = 0; i < max; i++) {
          ctx.fillStyle = i < n ? (low ? '#ffb547' : '#7ffff0') : 'rgba(127,255,240,0.14)';
          ctx.fillRect(x + i * (sw + gap), y, sw, H);
        }
      } else {
        ctx.fillStyle = 'rgba(127,255,240,0.14)';
        ctx.fillRect(x, y, W, H);
        ctx.fillStyle = low ? '#ffb547' : '#7ffff0';
        ctx.fillRect(x, y, (W * n) / max, H);
      }
    }
    ctx.restore();
  }

  /** PC: Belegung der Tasten – nach dem Umschalten deutlich, danach nur noch blass unten links */
  private drawPcHint(ctx: CanvasRenderingContext2D): void {
    const a = this.pcT < 10 ? 0.85 : this.pcT < 12 ? 0.85 - (this.pcT - 10) * 0.3 : 0.25;
    const lines = ['W/A/S/D  fliegen (vor, zurück, seitwärts)', 'Maus  zielen · Linksklick  feuern', `Rechtsklick / R  Raketen · Leertaste  ${SPECIALS[this.ship.special].name}`, 'Mausrad  Zoom'];
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = '600 11px "Chakra Petch", Barlow, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#a9c3c6';
    for (const [i, l] of lines.entries()) ctx.fillText(l, 14, this.h - 18 - (lines.length - 1 - i) * 15);
    ctx.restore();
  }

  /**
   * Auslenkung auf der Lenkachse: s entlang der Achse (-1 … 1, positiv = rechts drehen), f quer dazu zur Feuerseite hin
   * (Anteil von AIM_R). Waagerecht: rechts = rechts drehen; senkrecht: oben = links drehen (wie am Lenkradkranz rechts)
   */
  private lenkAxes(a: { kx: number; ky: number } | null): { s: number; f: number } {
    if (!a) return { s: 0, f: 0 };
    const { axis, flip } = this.lenk;
    if (axis === 'h') return { s: clamp(a.kx / LENK_W, -1, 1), f: flip ? a.ky : -a.ky };
    return { s: clamp(a.ky / LENK_W, -1, 1), f: flip ? -a.kx : a.kx };
  }

  /** Lenkachse zeichnen: Achse mit Ruhezone, Feuerlinie auf der gewählten Seite, Griff am Daumen */
  private drawLenk(ctx: CanvasRenderingContext2D, a: { ox: number; oy: number; kx: number; ky: number }): void {
    const { axis, flip } = this.lenk, R = this.aimR, L = R * LENK_W, firing = this.fireId !== null;
    // Achsenrichtung (ux, uy) und Richtung zur Feuerseite (fx, fy)
    const [ux, uy] = axis === 'h' ? [1, 0] : [0, 1];
    const [fx, fy] = axis === 'h' ? [0, flip ? 1 : -1] : [flip ? -1 : 1, 0];
    const col = firing ? '#ffb547' : '#3fe0c5';
    ctx.save();
    ctx.lineCap = 'round';
    // Achse
    ctx.strokeStyle = rgba(col, 0.4);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(a.ox - ux * L, a.oy - uy * L); ctx.lineTo(a.ox + ux * L, a.oy + uy * L); ctx.stroke();
    // Ruhezone und Endmarken
    ctx.lineWidth = 2;
    const dz = camSettings().lenkDead;
    for (const k of [-dz, dz, -1, 1]) {
      const m = Math.abs(k) === 1 ? 10 : 6;
      ctx.beginPath(); ctx.moveTo(a.ox + ux * L * k - fx * m, a.oy + uy * L * k - fy * m); ctx.lineTo(a.ox + ux * L * k + fx * m, a.oy + uy * L * k + fy * m); ctx.stroke();
    }
    // Pfeile: Drehrichtung an den Enden (links/rechts drehen)
    ctx.fillStyle = rgba(col, 0.45);
    for (const k of [-1, 1]) {
      const cx = a.ox + ux * (L + R * 0.18) * k, cy = a.oy + uy * (L + R * 0.18) * k;
      ctx.beginPath(); ctx.moveTo(cx + ux * k * 8, cy + uy * k * 8); ctx.lineTo(cx - fx * 6 - ux * k * 2, cy - fy * 6 - uy * k * 2); ctx.lineTo(cx + fx * 6 - ux * k * 2, cy + fy * 6 - uy * k * 2); ctx.closePath(); ctx.fill();
    }
    // Feuerlinie quer zur Achse auf der Feuerseite, darüber hinaus ein Band
    const fl = R * LENK_FIRE;
    ctx.strokeStyle = rgba('#ffb547', firing ? 0.22 : 0.1);
    ctx.lineWidth = R * 0.2;
    ctx.beginPath(); ctx.moveTo(a.ox - ux * L + fx * (fl + R * 0.1), a.oy - uy * L + fy * (fl + R * 0.1)); ctx.lineTo(a.ox + ux * L + fx * (fl + R * 0.1), a.oy + uy * L + fy * (fl + R * 0.1)); ctx.stroke();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = rgba('#ffd27a', this.ringFlash > 0 ? Math.min(1, this.ringFlash * 3) : 0.55);
    ctx.lineWidth = this.ringFlash > 0 ? 4 : 2;
    ctx.beginPath(); ctx.moveTo(a.ox - ux * L + fx * fl, a.oy - uy * L + fy * fl); ctx.lineTo(a.ox + ux * L + fx * fl, a.oy + uy * L + fy * fl); ctx.stroke();
    ctx.setLineDash([]);
    // Griff
    ctx.fillStyle = rgba(col, 0.4);
    ctx.beginPath(); ctx.arc(a.ox + a.kx * R, a.oy + a.ky * R, 22, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /**
   * Zielhaltung: Taste „Ziel halten“ (Schloss mit Klammern, leuchtet, solange sie hält) und – während sie hält – rechts
   * die Fadenkreuz-Feuertaste an Stelle des Sticks
   */
  private drawHold(ctx: CanvasRenderingContext2D, t: number): void {
    if (!this.holdShown) return;
    const [hx, hy, hr] = this.btnHold, on = !!this.hold, col = '#7ff0ff';
    drawKnob(ctx, hx, hy, hr, { color: on ? col : '#5ff0d8', on, dim: !on && !this.lock?.ok, t });
    ctx.save();
    ctx.strokeStyle = on ? '#e8ffff' : this.lock?.ok ? '#bffff6' : 'rgba(159,255,240,0.4)';
    ctx.lineWidth = 2; ctx.lineCap = 'round';
    const s = hr * 0.5;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { ctx.beginPath(); ctx.moveTo(hx + sx * s, hy + sy * s * 0.45); ctx.lineTo(hx + sx * s, hy + sy * s); ctx.lineTo(hx + sx * s * 0.45, hy + sy * s); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(hx, hy, s * 0.32, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    hudLabel(ctx, on ? 'HÄLT' : 'HALTEN', hx, hy + hr + 12, on ? 'rgba(127,240,255,0.95)' : 'rgba(169,195,198,0.75)');
    if (!on) return;
    // Fadenkreuz-Feuertaste rechts: liegt der Finger drauf, wird gefeuert
    const pad = this.holdPad, px = pad?.x ?? this.w - 96, py = pad?.y ?? this.h - 150, R = 52, firing = pad?.id != null;
    ctx.save();
    ctx.globalAlpha = firing ? 1 : 0.8;
    ctx.fillStyle = firing ? 'rgba(255,181,71,0.22)' : 'rgba(6,20,26,0.55)';
    ctx.strokeStyle = firing ? '#ffb547' : col;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(px, py, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const pulse = firing ? 1 + 0.06 * Math.sin(t * 18) : 1;
    ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(px, py, R * 0.42 * pulse, 0, Math.PI * 2); ctx.stroke();
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) { ctx.beginPath(); ctx.moveTo(px + dx * R * 0.58, py + dy * R * 0.58); ctx.lineTo(px + dx * R * 0.86, py + dy * R * 0.86); ctx.stroke(); }
    ctx.fillStyle = ctx.strokeStyle;
    ctx.beginPath(); ctx.arc(px, py, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    hudLabel(ctx, 'FEUER', px, py + R + 14, firing ? 'rgba(255,181,71,0.95)' : 'rgba(127,240,255,0.8)');
  }

  private drawControls(ctx: CanvasRenderingContext2D, t: number): void {
    const j = this.joy;
    if (this.pc) this.drawPcHint(ctx);
    // linker Stick: innerer Ring = ein Stick nur drehen (ohne Schub), zwei Sticks Totzone
    // Deckkraft der Sticks nach Einstellung
    ctx.save();
    ctx.globalAlpha = this.stick.alpha;
    if (j && j.id < 98 && !this.pc) drawStick(ctx, j, this.joyR, { color: '#3fe0c5', t, rings: [{ r: this.ctrl === 'zwei' ? 0.12 : TURN_ONLY, dashed: true }] });
    this.drawHold(ctx, t);
    if (this.hold) { /* rechts die Fadenkreuz-Feuertaste statt des Sticks */ }
    else if (this.aim && this.ctrl === 'lenk') this.drawLenk(ctx, this.aim);
    else if (this.aim) {
      // mittlerer Ring (gestrichelt): volle Lenkung; Band außen ab dem Feuerring: feuern (leuchtet kurz beim Überschreiten)
      const firing = this.fireId !== null;
      drawStick(ctx, this.aim, this.aimR, {
        color: firing ? '#ffb547' : '#3fe0c5', t, rings: [{ r: this.stick.full, dashed: true }],
        band: { from: this.stick.fire, to: 1, color: '#ffb547', on: firing },
        flash: this.ringFlash > 0 ? { r: this.stick.fire, a: Math.min(1, this.ringFlash * 3) } : undefined,
      });
    }
    ctx.restore();
    this.drawAmmo(ctx);
    this.drawTurretAmmo(ctx);
    this.drawOrders(ctx);
    if (this.ship.aspect) this.drawPanTrack(ctx);
    for (const [btn, plus, can] of [[this.btnZoomOut, false, this.zoomGoal > ZOOMS[ZOOMS.length - 1]], [this.btnZoomIn, true, this.zoomGoal < ZOOMS[0]]] as const) {
      const [zx, zy, zr] = btn;
      drawKnob(ctx, zx, zy, zr, { color: '#5ff0d8', dim: !can, t });
      // Plus/Minus als Striche (schärfer als ein Schriftzeichen)
      ctx.strokeStyle = can ? '#bffff6' : 'rgba(159,255,240,0.3)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(zx - zr * 0.38, zy); ctx.lineTo(zx + zr * 0.38, zy);
      if (plus) { ctx.moveTo(zx, zy - zr * 0.38); ctx.lineTo(zx, zy + zr * 0.38); }
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
    hudLabel(ctx, 'ZOOM', (this.btnZoomOut[0] + this.btnZoomIn[0]) / 2, this.zoomLabelY, 'rgba(169,195,198,0.75)');
    // Kamerataste: Auge; Beschriftung zeigt den Modus
    {
      const [cx, cy, cr] = this.btnCam, on = this.camMode !== 'schiff';
      drawKnob(ctx, cx, cy, cr, { color: on ? '#ffb547' : '#5ff0d8', on, t });
      ctx.strokeStyle = on ? '#ffd27a' : '#bffff6';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(cx, cy, 8, 4.6, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = on ? '#ffd27a' : '#9ffff0';
      ctx.beginPath(); ctx.arc(cx, cy, 2.2, 0, Math.PI * 2); ctx.fill();
      hudLabel(ctx, this.camMode === 'frei' ? (this.camFollow ? 'FOLGEN' : 'FREI') : this.camMode === 'auto' ? 'AUTO' : 'SICHT', cx, this.zoomLabelY, on ? '#ffd27a' : 'rgba(169,195,198,0.75)');
      if (on) {
        // Grenze: oben Kamera, unten Steuerung – dezent
        const yz = this.camZoneY;
        ctx.save();
        ctx.strokeStyle = 'rgba(255,210,122,0.3)';
        ctx.setLineDash([4, 8]);
        ctx.beginPath(); ctx.moveTo(this.w * 0.15, yz); ctx.lineTo(this.w * 0.85, yz); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,210,122,0.7)';
        ctx.font = '600 9px "Chakra Petch", Barlow, sans-serif';
        ctx.fillText('KAMERA ↑   ↓ STEUERN', this.w / 2, yz - 6);
        ctx.restore();
      }
    }
    // Feuerart: drei Rohre als Striche – gebündelt gleich lang (alle zugleich), versetzt gestaffelt (der Reihe nach)
    if (this.fireModeShown) {
      const [fx, fy, fr] = this.btnFireMode, on = this.staggered;
      drawKnob(ctx, fx, fy, fr, { color: on ? '#ffb547' : '#5ff0d8', on, t });
      ctx.strokeStyle = on ? '#ffd27a' : '#bffff6';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (let k = -1; k <= 1; k++) {
        const top = on ? fy - 6 + (k + 1) * 3 : fy - 6, bot = on ? top + 5 : fy + 6;
        ctx.beginPath(); ctx.moveTo(fx + k * 5, bot); ctx.lineTo(fx + k * 5, top); ctx.stroke();
      }
      ctx.lineCap = 'butt';
      hudLabel(ctx, on ? 'VERSETZT' : 'GEBÜNDELT', fx, fy + fr + 13, on ? '#ffd27a' : 'rgba(169,195,198,0.75)');
    }
    const [fbx, fby, fbr] = this.btnFire;
    if (this.ctrl === 'eins' && !this.pc && this.fireId !== null && this.fireId !== 99) {
      ctx.fillStyle = 'rgba(127,255,240,0.25)';
      ctx.beginPath();
      ctx.arc(fbx, fby, fbr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Feuertaste nur mit Bordkanonen (der Träger hat nur Türme, die selbst feuern)
    if (this.ctrl === 'eins' && !this.pc && this.guns.length) drawButton(ctx, fbx, fby, fbr, 1, '#7ffff0', (x, y, sz, col) => drawHudIcon(ctx, 'fire', x, y, sz * 1.15, col), t);
    const [bx, by, br] = this.btnMissile;
    if (this.launchers.length && !this.prolog?.peace) {
      drawButton(ctx, bx, by, br, this.ammo > 0 ? 1 - this.missileCd / this.missileCdMax : 0, '#ffb547', (x, y, sz, col) => drawHudIcon(ctx, 'rocket', x, y, sz * 1.1, col), t);
      // Raketen im Lager
      ctx.fillStyle = this.ammo > 0 ? 'rgba(255,210,122,0.9)' : 'rgba(255,92,108,0.9)';
      ctx.font = '600 11px "Chakra Petch", Barlow, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(this.ammo), bx, by - br - 6);
    }
    const [dx, dy, dr] = this.btnDash;
    const sp = this.ship.special;
    this.drawTorpAim(ctx, t, dx, dy, dr);
    drawButton(ctx, dx, dy, dr, 1 - this.dashCd / this.dashCdMax, '#5ff0d8', (x, y, sz, col) => drawSpecialIcon(ctx, sp, x, y, sz, col), t);
    this.drawSpecialRun(ctx, t, dx, dy, dr);
  }

  /** Laufende Spezialfähigkeit: Anteil der verbleibenden Wirkdauer (null = läuft nicht oder wirkt sofort) */
  private get specialRun(): { f: number; left: number } | null {
    const run: Partial<Record<string, [number, number]>> = { speer: [this.speerT, SPEER_T], sprint: [this.sprintT, SPRINT_T], overdrive: [this.odT, OD_T], feuerleitung: [this.flT, FL_T] };
    const r = run[this.ship.special];
    return r && r[0] > 0 ? { f: r[0] / r[1], left: r[0] } : null;
  }

  /**
   * Spezialtaste: solange die Fähigkeit wirkt, glüht sie in ihrer Farbe, und ein Glutring leert sich mit der Restzeit
   * (gegen Ende flackernd); beim Auslösen geht ein Lichtring von der Taste aus – auch bei Fähigkeiten, die sofort wirken
   */
  private drawSpecialRun(ctx: CanvasRenderingContext2D, t: number, dx: number, dy: number, dr: number): void {
    const col = SPECIAL_GLOW[this.ship.special] ?? '#5ff0d8', run = this.specialRun;
    if (!run && this.specFlash <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    if (this.specFlash > 0) {
      const p = 1 - this.specFlash / 0.5;
      ctx.strokeStyle = rgba(col, 0.85 * (1 - p)); ctx.lineWidth = 4 * (1 - p) + 1;
      ctx.beginPath(); ctx.arc(dx, dy, dr * (1 + 0.9 * p), 0, Math.PI * 2); ctx.stroke();
    }
    if (run) {
      const warn = Math.min(2, run.left / run.f * 0.3), end = run.left < warn ? 0.55 + 0.45 * Math.abs(Math.sin(t * 10)) : 1;
      const g = ctx.createRadialGradient(dx, dy, dr * 0.5, dx, dy, dr * 1.6);
      g.addColorStop(0, rgba(col, 0.32 * end)); g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(dx, dy, dr * 1.6, 0, Math.PI * 2); ctx.fill();
      const a0 = -Math.PI / 2, a1 = a0 + Math.PI * 2 * run.f;
      for (const [w, c, al] of [[9, col, 0.35], [4.5, col, 0.9], [1.6, '#fff4e0', 0.95]] as const) {
        ctx.strokeStyle = rgba(c, al * end); ctx.lineWidth = w;
        ctx.beginPath(); ctx.arc(dx, dy, dr + 7, a0, a1); ctx.stroke();
      }
      // heller Funke an der Spitze des Rings
      ctx.fillStyle = rgba('#fff4dc', end);
      ctx.beginPath(); ctx.arc(dx + Math.cos(a1) * (dr + 7), dy + Math.sin(a1) * (dr + 7), 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /** Torpedo zielen: Zielkreis in der Welt, Linie vom Schiff, Klammern um das erfasste Ziel, Knüppel auf der Taste */
  private drawTorpAim(ctx: CanvasRenderingContext2D, t: number, bx: number, by: number, br: number): void {
    const a = this.torpAim;
    if (!a) return;
    ctx.save();
    // Knüppel: Griff auf der Taste folgt dem Finger
    ctx.fillStyle = 'rgba(255,210,122,0.85)';
    ctx.beginPath(); ctx.arc(bx + a.kx * br * 0.7, by + a.ky * br * 0.7, br * 0.38, 0, Math.PI * 2); ctx.fill();
    // verbleibende Zeitlupe als schwindender Ring um die Taste
    if (a.on && this.torpSlow < TORP_SLOW) {
      ctx.strokeStyle = 'rgba(159,232,255,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(bx, by, br + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - this.torpSlow / TORP_SLOW)); ctx.stroke();
    }
    if (a.on) {
      const S = (wx: number, wy: number): [number, number] => this.ws(wx, wy);
      const [px, py] = S(this.px, this.py), [rx, ry] = S(a.rx, a.ry);
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(255,210,122,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(rx, ry); ctx.stroke();
      ctx.setLineDash([]);
      // Zielkreis mit Fadenkreuz, langsam drehend
      const R = 34, rot = t * 1.2;
      ctx.strokeStyle = a.pick ? '#ffd27a' : 'rgba(255,210,122,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(rx, ry, R, 0, Math.PI * 2); ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const ang = rot + (k * Math.PI) / 2;
        ctx.beginPath(); ctx.moveTo(rx + Math.cos(ang) * (R - 8), ry + Math.sin(ang) * (R - 8)); ctx.lineTo(rx + Math.cos(ang) * (R + 8), ry + Math.sin(ang) * (R + 8)); ctx.stroke();
      }
      if (a.pick) {
        // Klammern um das Ziel, pulsierend
        const [ex, ey] = S(a.pick.x, a.pick.y), r = a.pick.r * this.zoom + 10 + 3 * Math.sin(t * 8), c = r * 0.45;
        ctx.strokeStyle = '#ff9a5c';
        ctx.lineWidth = 2.5;
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
          ctx.beginPath();
          ctx.moveTo(ex + sx * r, ey + sy * (r - c)); ctx.lineTo(ex + sx * r, ey + sy * r); ctx.lineTo(ex + sx * (r - c), ey + sy * r);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffd27a';
        ctx.font = '600 11px "Chakra Petch", Barlow, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('ZIEL ERFASST', ex, ey - r - 8);
      }
    }
    ctx.restore();
  }

  private drawCards(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(1,5,10,0.6)';
    ctx.fillRect(0, 0, this.w, this.h);
    const rects = this.cardRects();
    ctx.textAlign = 'center';
    ctx.font = '700 20px "Chakra Petch", Barlow, sans-serif';
    ctx.fillStyle = '#ffd27a';
    ctx.fillText(`Welle ${this.wave + 1} geschafft`, this.w / 2, rects[0][1] - 38);
    ctx.font = '500 14px Barlow, sans-serif';
    ctx.fillStyle = 'rgba(228,243,240,0.85)';
    ctx.fillText('Wähle eine Verbesserung', this.w / 2, rects[0][1] - 16);
    for (const [i, c] of this.choosing!.entries()) {
      const [x, y, w, h] = rects[i];
      ctx.fillStyle = '#0b1a28';
      ctx.strokeStyle = 'rgba(63,224,197,0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect?.(x, y, w, h, 14);
      if (!ctx.roundRect) ctx.rect(x, y, w, h);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e4f3f0';
      ctx.font = '600 17px "Chakra Petch", Barlow, sans-serif';
      const q = this.quer ? 5 : 0;
      ctx.fillText(c.name, x + 16, y + 30 - q);
      ctx.fillStyle = 'rgba(169,195,198,0.95)';
      ctx.font = '500 14px Barlow, sans-serif';
      ctx.fillText(c.desc, x + 16, y + 54 - 2 * q);
      // Stufe als Rauten
      const lvl = this.c(c.id);
      if (c.max < 10) for (let k = 0; k < c.max; k++) {
        ctx.fillStyle = k < lvl ? '#ffb547' : k === lvl ? 'rgba(255,181,71,0.5)' : 'rgba(110,220,205,0.2)';
        ctx.save();
        ctx.translate(x + w - 18 - k * 14, y + 24 - q);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-4, -4, 8, 8);
        ctx.restore();
      }
    }
  }
}

/** Beschriftung unter einer Kampftaste: kleine Versalien mit etwas Sperrung und dunklem Schatten (lesbar über hellem Nebel) */
function hudLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
  ctx.save();
  ctx.font = '600 10px "Chakra Petch", Barlow, sans-serif';
  ctx.textAlign = 'center';
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0.8px';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 3;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}
