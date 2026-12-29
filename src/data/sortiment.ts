// Was ein Handelsposten überhaupt führt (neue Spiele): nur, was sein Sektor herstellt, verarbeitet oder verbraucht. Rohstoffe und
// Baumaterial gibt es überall. Wer etwas anderes loswerden will, muss in einen Sektor fliegen, der es brauchen kann.
import { NPC_STATIONS, SECTOR_MAP } from './sectors';
import { WARES } from './wares';

/** Einwohner rund um den Handelsposten bzw. im Habitat (Stand zu Spielbeginn) */
export const EINWOHNER: Record<string, number> = {
  zhin: 12_400, tkr: 9_100, cascade: 7_300, ravine: 2_600, rhy: 15_800, hoa: 8_200, zyarth: 61_000, 'hoa-habitat': 40_000,
  // Besatzungen der Werften und Wachstationen
  'zhin-werft': 1_900, 'cascade-werft': 1_700, 'rhy-werft': 3_200, 'zyarth-werft': 4_800,
  'zhin-wacht': 640, 'tkr-wacht': 900, 'ravine-bastion': 2_100, 'zyarth-arsenal': 2_800,
};

/** Baumaterial und Grundversorgung: überall zu haben */
const UEBERALL = ['energycells', 'hullparts', 'claytronics', 'water', 'cheltmeat', 'scruffinfruit'];

/** Besonderheiten je Handelsposten (dazu kommt alles, was die Fabriken des Sektors kaufen oder herstellen) */
const EIGEN: Record<string, string[]> = {
  // Handwerk und Wiederaufbau: hier fängt man an, deshalb das breiteste Angebot an Bauteilen
  zhin: ['refinedmetals', 'graphene', 'siliconwafers', 'microchips', 'antimattercells', 'engineparts', 'superfluidcoolant', 'quantumtubes', 'shieldcomponents', 'turretcomponents', 'weaponscomponents', 'plasmaconductors', 'scanningarrays', 'antimatterconverters', 'advancedcomposites', 'advancedelectronics', 'medicalsupplies', 'smartchips'],
  // Rumpfbauer: Metall, Verbundstoffe, Bordtechnik
  tkr: ['teladianium', 'metallicmicrolattice', 'advancedcomposites', 'microchips', 'engineparts', 'scrapmetal', 'smartchips', 'swampplant'],
  // Gas und Elektronik
  cascade: ['antimattercells', 'plasmaconductors', 'siliconcarbide', 'computronicsubstrate', 'smartchips', 'stimulants', 'proteinpaste', 'dronecomponents', 'fieldcoils', 'majasnails'],
  // Grenzposten: Waffen, haltbares Essen, Medizin
  ravine: ['foodrations', 'medicalsupplies', 'weaponscomponents', 'turretcomponents', 'shieldcomponents', 'missilecomponents', 'spaceweed', 'terranmre', 'scrapmetal', 'stimulants', 'sojahusk'],
  // Nachschub der Flotte und Landwirtschaft unter viel Licht
  rhy: ['engineparts', 'missilecomponents', 'shieldcomponents', 'antimatterconverters', 'nostropoil', 'sunriseflowers', 'sojabeans', 'sojahusk', 'meat', 'foodrations', 'majasnails', 'plankton', 'fieldcoils'],
  // 40.000 hungrige Split und die Apotheker nebenan
  hoa: ['foodrations', 'spacefuel', 'medicalsupplies', 'meat', 'spices', 'wheat', 'bogas', 'bofu', 'plankton', 'majasnails', 'majadust', 'swampplant', 'spaceweed', 'proteinpaste', 'terranmre', 'sojabeans', 'sunriseflowers'],
  // Der Thron: alles Teure
  zyarth: ['advancedelectronics', 'dronecomponents', 'fieldcoils', 'antimatterconverters', 'smartchips', 'engineparts', 'refinedmetals', 'graphene', 'siliconcarbide', 'metallicmicrolattice', 'computronicsubstrate', 'teladianium', 'nostropoil', 'majadust', 'spacefuel', 'bofu', 'bogas', 'foodrations', 'medicalsupplies', 'spices', 'missilecomponents'],
};

/** Alle Waren, die ein Handelsposten führt; null = alles (Sektoren jenseits der alten Tore) */
export function sortiment(sec: string): Set<string> | null {
  const s = SECTOR_MAP[sec];
  if (!s || !EIGEN[sec]) return null;
  const out = new Set([...UEBERALL, ...EIGEN[sec], ...s.surplus, ...s.demand, ...Object.values(WARES).filter((w) => w.mined && (w.id !== 'nividium' || s.fields.some((f) => f.ware === 'nividium') || sec === 'zyarth')).map((w) => w.id)]);
  for (const n of NPC_STATIONS) if (n.sector === sec && n.makes) for (const w of [...n.makes, ...n.makes.flatMap((m) => WARES[m].inputs.map((i) => i.ware))]) out.add(w);
  return out;
}
export const fuehrt = (sec: string, ware: string): boolean => sortiment(sec)?.has(ware) ?? true;

/** Verbrauch je 1.000 Einwohner und Stunde: Essen, Trinken, Medizin und was das Leben angenehm macht */
export const BEDARF: Record<string, number> = {
  cheltmeat: 9, scruffinfruit: 12, water: 9, foodrations: 14, medicalsupplies: 1.6, spices: 3, wheat: 4, meat: 3, spacefuel: 1.1, nostropoil: 3,
  bofu: 1.2, bogas: 1.5, plankton: 5, proteinpaste: 1, terranmre: 1.6, sojabeans: 1.4, sojahusk: 2.5, majasnails: 1.5, majadust: 0.4, spaceweed: 0.5,
  swampplant: 1, sunriseflowers: 1.2, stimulants: 0.3,
};
/** Grundnahrung: fehlt davon etwas, wird es im Habitat unruhig */
export const GRUND = ['cheltmeat', 'scruffinfruit', 'water', 'medicalsupplies'];
/** Umbauten, Reparaturen und Schiffe der Bewohner je 1.000 Einwohner und Stunde */
export const SIEDLUNG: Record<string, number> = { hullparts: 9, claytronics: 0.7, refinedmetals: 9, engineparts: 1.2, graphene: 3, teladianium: 4, siliconwafers: 1.2, microchips: 0.3 };
