// Split-Sektoren rund um Familie Zhin. Rohstoffarten von Familie Zhin laut Egosoft-Wiki,
// Lage der Felder, Nachbarschaft und alle weiteren Sektoren sind schematisch für das Spiel.
import { WARES } from './wares';
import type { FactionId, FieldDef, Gate, NpcStationDef, SectorDef } from '../engine/types';

export const SECTOR_RADIUS = 200; // km, Eckpunkt-Abstand des Sektor-Sechsecks

export const FACTIONS: Record<FactionId, { name: string; short: string; color: string }> = {
  frf: { name: 'Freie Familien', short: 'FRF', color: '#ffb547' },
  zya: { name: 'Zyarth-Patriarchat', short: 'ZYA', color: '#ff6a5c' },
  rhk: { name: 'Familie Rhak', short: 'RHK', color: '#e0874f' },
};

export const SECTORS: SectorDef[] = [
  {
    id: 'zhin', name: 'Familie Zhin', faction: 'frf', q: 0, r: 0, sunlight: 100,
    schwerpunkt: 'Erz, Silizium und Rümpfe',
    fields: [
      { id: 'zhin-ore', ware: 'ore', x: -115, z: -10, r: 34, richness: 1 },
      { id: 'zhin-silicon', ware: 'silicon', x: -40, z: -112, r: 30, richness: 1 },
      { id: 'zhin-ice', ware: 'ice', x: 55, z: -118, r: 26, richness: 1 },
      { id: 'zhin-hydrogen', ware: 'hydrogen', x: 122, z: 0, r: 32, richness: 1 },
      { id: 'zhin-helium', ware: 'helium', x: -95, z: 95, r: 30, richness: 1 },
      { id: 'zhin-methane', ware: 'methane', x: 62, z: 105, r: 30, richness: 1 },
      // Nividium gibt es in neuen Spielen erst in Tkr und der Schlucht (Schürfrecht nötig)
      { id: 'zhin-nividium', ware: 'nividium', x: -22, z: 72, r: 18, richness: 0.8, legacy: true },
    ],
    tradeStation: { name: 'Zhin-Handelsposten', x: 25, z: -40 },
    npcStations: [
      { id: 'zhin-werft', name: 'Zhin-Werft', kind: 'wharf', x: 95, z: 50, buys: ['hullparts', 'claytronics', 'engineparts', 'advancedcomposites', 'scanningarrays', 'smartchips', 'dronecomponents', 'antimatterconverters', 'shieldcomponents', 'weaponscomponents', 'energycells'] },
      { id: 'zhin-wacht', name: 'Grenzposten Zhin', kind: 'defence', x: -80, z: 40, buys: ['weaponscomponents', 'turretcomponents', 'missilecomponents', 'shieldcomponents', 'medicalsupplies', 'cheltmeat', 'energycells'] },
      // Erz und Silizium getrennt: Die Hütte macht aus Erz Veredelte Metalle und Hüllenteile, das Siliziumwerk Siliziumscheiben
      // (die gehen weiter an das Elektronikwerk in Tharka's Cascade, das daraus Claytronik baut)
      { id: 'zhin-huette', name: 'Zhin-Metallhütte', kind: 'factory', x: 80, z: -60, buys: ['ore', 'refinedmetals', 'graphene', 'energycells'], makes: ['refinedmetals', 'hullparts'] },
      { id: 'zhin-silizium', name: 'Zhin-Siliziumwerk', kind: 'factory', x: -80, z: -150, buys: ['silicon', 'energycells'], makes: ['siliconwafers'] },
      // Von hier kommen die Energiezellen, die sich beim Handelsposten stapeln
      { id: 'zhin-sonne', name: 'Zhin-Sonnenwerk', kind: 'factory', x: 5, z: 50, buys: [], makes: ['energycells'], ausweich: { x: -20, z: 130 } },
    ],
    links: ['tkr', 'rhy', 'hoa', 'cascade'], licenseCost: 0, repRequired: 0,
    description: 'Stammsektor der Familie Zhin. Seit dem Xenon-Angriff stehen zwei der drei Werftdocks leer, die Hütte läuft im Notbetrieb. Für Hüllenteile und Claytronik zahlt die Werft einen Aufschlag.',
    note: 'Aushang an Werftdock 2: „Hüllenteile und Claytronik – Abnahme jede Menge, Aufschlag zwölf vom Hundert. Sae Zhin, Werftmeisterin.“',
    surplus: ['ore', 'silicon', 'energycells'], demand: ['refinedmetals', 'hullparts', 'engineparts'],
  },
  {
    id: 'tkr', name: 'Familie Tkr', faction: 'frf', q: 1, r: -1, sunlight: 80,
    schwerpunkt: 'Erz und Legierungen',
    fields: [
      { id: 'tkr-ore', ware: 'ore', x: -60, z: -80, r: 44, richness: 1.4 },
      { id: 'tkr-silicon', ware: 'silicon', x: 90, z: -60, r: 36, richness: 1.25 },
      { id: 'tkr-ice', ware: 'ice', x: -70, z: 95, r: 26, richness: 1 },
      { id: 'tkr-nividium', ware: 'nividium', x: 70, z: 90, r: 26, richness: 1.1 },
    ],
    tradeStation: { name: 'Tkr-Werft', x: 10, z: 20 },
    npcStations: [
      { id: 'tkr-schmiede', name: 'Tkr-Schmiede', kind: 'factory', x: -20, z: -10, buys: ['ore', 'refinedmetals', 'graphene', 'siliconwafers', 'engineparts', 'microchips', 'energycells'], makes: ['hullparts', 'refinedmetals', 'scanningarrays', 'dronecomponents'] },
      { id: 'tkr-wacht', name: 'Tkr-Wachstation', kind: 'defence', x: 100, z: 20, buys: ['weaponscomponents', 'turretcomponents', 'missilecomponents', 'cheltmeat', 'scruffinfruit', 'foodrations', 'stimulants', 'energycells'] },
      // Legierungen aus Tkr-Erz und Helium aus der Kaskade; dazu schmilzt der Ofen ein, was nach Gefechten übrig bleibt
      { id: 'tkr-legierung', name: 'Tkr-Legierungswerk', kind: 'factory', x: -75, z: 35, buys: ['ore', 'helium', 'rawscrap', 'energycells'], makes: ['teladianium', 'metallicmicrolattice', 'scrapmetal'], ausweich: { x: 20, z: -130 } },
    ],
    links: ['zhin', 'cascade', 'ravine'], licenseCost: 4_000_000, repRequired: 4,
    description: 'Die Familie Tkr baut Rümpfe für andere Familien. Erz liegt hier in dicken Adern, Sonnenlicht ist knapp. Alle vier Stunden läuft ein Schiff vom Stapel – kurz davor kauft die Werft, was noch fehlt.',
    note: 'Funk der Tkr-Werft, 06:40: „Rumpf 117 geht in zwei Stunden raus. Uns fehlen 340 Hüllenteile und die Scannerarrays für die Brücke. Wir zahlen den Stapellauf-Aufschlag.“',
    surplus: ['ore', 'teladianium', 'metallicmicrolattice'], demand: ['hullparts', 'claytronics', 'siliconwafers', 'microchips', 'scanningarrays'],
  },
  {
    id: 'cascade', name: "Tharka's Cascade XV", faction: 'frf', q: 1, r: 0, sunlight: 140,
    schwerpunkt: 'Helium und Elektronik',
    fields: [
      { id: 'cascade-hydrogen', ware: 'hydrogen', x: -60, z: -100, r: 44, richness: 1.3 },
      { id: 'cascade-helium', ware: 'helium', x: 100, z: -40, r: 40, richness: 1.3 },
      { id: 'cascade-methane', ware: 'methane', x: -20, z: 100, r: 42, richness: 1.2 },
      { id: 'cascade-ice', ware: 'ice', x: 110, z: 80, r: 26, richness: 1 },
    ],
    tradeStation: { name: 'Kaskaden-Raffinerie', x: 20, z: -10 },
    npcStations: [
      { id: 'cascade-werft', name: 'Kaskaden-Werft', kind: 'wharf', x: -90, z: 20, buys: ['hullparts', 'engineparts', 'claytronics', 'plasmaconductors', 'fieldcoils', 'antimatterconverters', 'siliconcarbide', 'shieldcomponents', 'weaponscomponents', 'energycells'] },
      { id: 'cascade-elektronik', name: 'Tharka-Elektronikwerk', kind: 'factory', x: 60, z: 60, buys: ['siliconwafers', 'graphene', 'superfluidcoolant', 'antimattercells', 'microchips', 'quantumtubes', 'energycells', 'helium'], makes: ['claytronics', 'microchips', 'quantumtubes', 'advancedelectronics', 'superfluidcoolant'], miner: { ware: 'helium' } },
      { id: 'cascade-labor', name: 'Kaskaden-Labor', kind: 'factory', x: 30, z: -95, buys: ['helium', 'hydrogen', 'silicon', 'ore', 'energycells'], makes: ['stimulants', 'computronicsubstrate'], ausweich: { x: -130, z: -15 } },
    ],
    links: ['zhin', 'tkr'], licenseCost: 6_000_000, repRequired: 8,
    description: 'Drei Gaswolken um einen hellen Stern, 140 % Sonnenlicht. Fast das ganze Helium der Gegend kommt von hier. Die Dichte der Wolken steigt und fällt im Drei-Stunden-Takt; Gassammler, die zur Flut kommen, sind schneller voll.',
    note: 'Logbuch der Kaskaden-Raffinerie: „Flut 14:10, Helium 148 %. Ebbe 15:40, 71 %. Sammler ab sofort nach Tabelle schicken, nicht nach Gefühl.“',
    surplus: ['helium', 'hydrogen'], demand: ['energycells', 'graphene', 'siliconwafers', 'antimattercells', 'plasmaconductors'],
  },
  {
    id: 'ravine', name: "Tharka's Ravine XVI", faction: 'frf', q: 0, r: -1, sunlight: 60,
    schwerpunkt: 'Silizium und Nividium',
    fields: [
      { id: 'ravine-nividium', ware: 'nividium', x: -40, z: -60, r: 38, richness: 1.6 },
      { id: 'ravine-ore', ware: 'ore', x: 100, z: -30, r: 38, richness: 1.3 },
      { id: 'ravine-silicon', ware: 'silicon', x: -60, z: 60, r: 36, richness: 1.5 },
    ],
    tradeStation: { name: 'Schluchtwacht', x: 30, z: -90 },
    npcStations: [
      { id: 'ravine-bastion', name: 'Schluchtbastion', kind: 'defence', x: 60, z: 60, buys: ['weaponscomponents', 'turretcomponents', 'shieldcomponents', 'missilecomponents', 'foodrations', 'medicalsupplies', 'terranmre', 'stimulants', 'energycells'] },
      { id: 'ravine-verbund', name: 'Schlucht-Verbundwerk', kind: 'factory', x: -100, z: 10, buys: ['graphene', 'refinedmetals', 'hullparts', 'microchips', 'energycells'], makes: ['advancedcomposites', 'missilecomponents', 'antimatterconverters'], ausweich: { x: 10, z: 125 } },
      // Direkt am größten Siliziumfeld: Scheiben und Chips für Tkr, Rhy und den Thron
      { id: 'ravine-halbleiter', name: 'Schlucht-Halbleiterwerk', kind: 'factory', x: -5, z: 12, buys: ['silicon', 'energycells'], makes: ['siliconwafers', 'microchips', 'smartchips'], ausweich: { x: -20, z: 130 } },
      { id: 'ravine-hof', name: 'Schluchthof', kind: 'factory', x: -150, z: -30, buys: ['water', 'spices', 'majasnails', 'energycells'], makes: ['swampplant', 'spaceweed', 'majadust'], ausweich: { x: 130, z: -90 } },
    ],
    links: ['tkr', 'rhy'], licenseCost: 9_000_000, repRequired: 12,
    description: 'Eine Schlucht aus Gesteinstrümmern mit dem reichsten Silizium und Nividium der Gegend und nur 60 % Licht. Etwa alle fünf Stunden kommt eine Xenon-Streife durch die Lücke im Nordosten. Solange sie da ist, fördert hier niemand.',
    note: 'Schluchtwacht an alle Miner: „Kontakt Nordost, drei Jäger. Felder räumen, Transponder aus, auf Freigabe warten.“',
    surplus: ['silicon', 'nividium', 'smartchips'], demand: ['foodrations', 'medicalsupplies', 'weaponscomponents', 'turretcomponents'],
  },
  {
    id: 'rhy', name: "Rhy's Defiance", faction: 'zya', q: -1, r: 0, sunlight: 110,
    schwerpunkt: 'Wasserstoff und Landwirtschaft',
    fields: [
      { id: 'rhy-ore', ware: 'ore', x: 60, z: -90, r: 34, richness: 1.1 },
      { id: 'rhy-hydrogen', ware: 'hydrogen', x: -100, z: -20, r: 40, richness: 1.1 },
      { id: 'rhy-helium', ware: 'helium', x: 40, z: 100, r: 34, richness: 1 },
    ],
    tradeStation: { name: 'Patriarchenhafen', x: 10, z: 10 },
    npcStations: [
      { id: 'rhy-werft', name: 'Patriarchenwerft', kind: 'wharf', x: -60, z: 70, buys: ['hullparts', 'engineparts', 'claytronics', 'shieldcomponents', 'weaponscomponents', 'advancedelectronics', 'antimatterconverters', 'metallicmicrolattice', 'energycells'] },
      { id: 'rhy-raffinerie', name: 'Rhy-Raffinerie', kind: 'factory', x: 80, z: 20, buys: ['hydrogen', 'refinedmetals', 'antimattercells', 'energycells'], makes: ['antimattercells', 'engineparts'] },
      { id: 'rhy-sonne', name: 'Rhy-Sonnenwerk', kind: 'factory', x: -20, z: -90, buys: [], makes: ['energycells'], ausweich: { x: 130, z: 70 } },
      { id: 'rhy-farm', name: 'Rhy-Agrarring', kind: 'factory', x: -45, z: 128, buys: ['water', 'energycells'], makes: ['wheat', 'spices', 'medicalsupplies', 'meat', 'foodrations'], ausweich: { x: 128, z: -45 } },
      { id: 'rhy-brennerei', name: 'Rhy-Brennerei', kind: 'factory', x: 95, z: -32, buys: ['water', 'wheat', 'spices', 'energycells'], makes: ['spacefuel', 'nostropoil', 'sunriseflowers'], ausweich: { x: -130, z: 60 } },
    ],
    links: ['zhin', 'zyarth', 'ravine'], licenseCost: 5_000_000, repRequired: 3,
    description: 'Grenzsektor des Patriarchats und Haltepunkt der Nachschubflotte. Patrouillen halten den Korridor frei, Frachter kommen hier schneller durch als anderswo. Aus der Wasserstoffwolke im Westen macht die Raffinerie Antimateriezellen für alle Nachbarn. Hinter dem Handelsposten liegt ein Tor, das seit 31 Jahren tot ist.',
    note: 'Tevka Rhy, Funkstelle Patriarchenhafen: „Korridor frei, Zhin bis Zyarth zwölf Minuten. Kanal 9 knackt wieder.“',
    surplus: ['hydrogen', 'energycells', 'spacefuel'], demand: ['refinedmetals', 'engineparts', 'missilecomponents', 'shieldcomponents'],
  },
  {
    id: 'hoa', name: 'Heart of Acrimony II', faction: 'zya', q: 0, r: 1, sunlight: 90,
    schwerpunkt: 'Eis, Methan und Nahrung',
    fields: [
      { id: 'hoa-ice', ware: 'ice', x: -60, z: -30, r: 38, richness: 1.4 },
      { id: 'hoa-methane', ware: 'methane', x: 100, z: 20, r: 40, richness: 1.3 },
      { id: 'hoa-silicon', ware: 'silicon', x: -40, z: 100, r: 30, richness: 1 },
    ],
    tradeStation: { name: 'Acrimony-Markt', x: 20, z: -20 },
    npcStations: [
      { id: 'hoa-habitat', name: 'Acrimony-Habitat', kind: 'habitat', x: 80, z: -70, buys: ['foodrations', 'medicalsupplies', 'spacefuel', 'water', 'cheltmeat', 'scruffinfruit', 'bofu', 'energycells'] },
      { id: 'hoa-chemie', name: 'Acrimony-Chemiewerk', kind: 'factory', x: 60, z: 80, buys: ['methane', 'graphene', 'superfluidcoolant', 'silicon', 'metallicmicrolattice', 'energycells'], makes: ['graphene', 'plasmaconductors', 'quantumtubes', 'fieldcoils', 'siliconcarbide'] },
      { id: 'hoa-farm', name: 'Acrimony-Zuchtstation', kind: 'factory', x: -115, z: 45, buys: ['ice', 'energycells'], makes: ['water', 'cheltmeat', 'scruffinfruit'], ausweich: { x: 10, z: -130 } },
      { id: 'hoa-algen', name: 'Acrimony-Algenwerk', kind: 'factory', x: -20, z: 45, buys: ['water', 'ice', 'methane', 'energycells'], makes: ['bofu', 'bogas', 'plankton', 'proteinpaste', 'terranmre'], ausweich: { x: -30, z: -120 } },
    ],
    links: ['zhin', 'zyarth'], licenseCost: 7_000_000, repRequired: 6,
    description: 'Ein Komet zieht durch den Sektor und schüttet Eis und Methan nach – die Felder wachsen doppelt so schnell nach wie anderswo. Im Habitat leben 40.000 Split, und Nahrung ist immer knapp.',
    note: 'Tafel am Dock des Acrimony-Markts: „Fleischrationen aus, nächste Lieferung unbekannt. Eis bitte nicht mehr anbieten, Lager voll.“',
    surplus: ['ice', 'methane', 'water', 'graphene'], demand: ['cheltmeat', 'scruffinfruit', 'foodrations', 'spacefuel', 'quantumtubes'],
  },
  {
    id: 'zyarth', name: "Zyarth's Dominion I", faction: 'zya', q: -1, r: 1, sunlight: 120,
    schwerpunkt: 'Schiffstechnik und Luxus',
    fields: [
      { id: 'zyarth-ore', ware: 'ore', x: -100, z: -40, r: 36, richness: 1.1 },
      { id: 'zyarth-silicon', ware: 'silicon', x: 80, z: -90, r: 32, richness: 1.1 },
      { id: 'zyarth-methane', ware: 'methane', x: 60, z: 110, r: 34, richness: 1.1 },
      { id: 'zyarth-hydrogen', ware: 'hydrogen', x: -60, z: 110, r: 30, richness: 1 },
    ],
    tradeStation: { name: 'Thron des Patriarchen', x: 0, z: 0 },
    npcStations: [
      { id: 'zyarth-werft', name: 'Thronwerft', kind: 'wharf', x: -60, z: 50, buys: ['claytronics', 'advancedelectronics', 'dronecomponents', 'fieldcoils', 'computronicsubstrate', 'siliconcarbide', 'hullparts', 'engineparts', 'shieldcomponents', 'weaponscomponents', 'turretcomponents', 'energycells'] },
      { id: 'zyarth-arsenal', name: 'Zyarth-Arsenal', kind: 'defence', x: 80, z: 20, buys: ['weaponscomponents', 'turretcomponents', 'shieldcomponents', 'missilecomponents', 'cheltmeat', 'energycells'] },
      { id: 'zyarth-sonne', name: 'Thron-Sonnenwerk', kind: 'factory', x: -10, z: -95, buys: [], makes: ['energycells'], ausweich: { x: 130, z: 60 } },
      { id: 'zyarth-ruestung', name: 'Thron-Rüstungswerk', kind: 'factory', x: -115, z: 25, buys: ['hullparts', 'plasmaconductors', 'quantumtubes', 'microchips', 'scanningarrays', 'energycells'], makes: ['shieldcomponents', 'weaponscomponents', 'turretcomponents'], ausweich: { x: 20, z: 75 } },
      { id: 'zyarth-garten', name: 'Thron-Garten', kind: 'factory', x: 60, z: -38, buys: ['water', 'spices', 'energycells'], makes: ['sojabeans', 'majasnails', 'sojahusk'], ausweich: { x: 0, z: 125 } },
    ],
    links: ['rhy', 'hoa'], licenseCost: 12_000_000, repRequired: 12,
    description: 'Thronwelt des Patriarchats. Zu fördern gibt es hier kaum etwas, fast alles kommt mit Frachtern herein. Thron und Thronwerft zahlen für Schiffstechnik mehr als jeder andere Markt. Eine Baulizenz bekommt nur, wer sich beim Patriarchen einen Namen gemacht hat.',
    note: 'Erlass des Throns, Abschnitt 4: „Waffen-, Schild- und Elektronikteile aus Familienwerften werden mit einem Zehntel über Marktpreis vergütet.“',
    surplus: ['energycells'], demand: ['advancedelectronics', 'claytronics', 'dronecomponents', 'fieldcoils', 'shieldcomponents', 'weaponscomponents'],
  },
];

/**
 * Rohstoffe der neuen Karte: Jeder Sektor hat, was er gut kann, und muss den Rest holen. Vorher gab es fast überall fast alles, und niemand
 * brauchte seinen Nachbarn. Gleiche Kennung heißt gleicher Ort wie früher. Welche Karte ein Sektor hat, entscheidet der Spielstand
 * (npcEconomy.ts, syncFields).
 */
export const FELDER_NEU: Record<string, FieldDef[]> = {
  zhin: [
    { id: 'zhin-ore', ware: 'ore', x: -115, z: -10, r: 34, richness: 1 },
    { id: 'zhin-silicon', ware: 'silicon', x: -40, z: -112, r: 30, richness: 1 },
    // Rest einer Wolke: genug für die erste eigene Graphenhalle, nicht für ein ganzes Werk
    { id: 'zhin-methane', ware: 'methane', x: 62, z: 105, r: 24, richness: 0.7 },
  ],
  tkr: [
    { id: 'tkr-ore', ware: 'ore', x: -60, z: -80, r: 48, richness: 1.8 },
    { id: 'tkr-ore2', ware: 'ore', x: 90, z: -60, r: 34, richness: 1.3 },
    { id: 'tkr-nividium', ware: 'nividium', x: 70, z: 90, r: 26, richness: 1.1 },
  ],
  cascade: [
    { id: 'cascade-helium', ware: 'helium', x: 100, z: -40, r: 46, richness: 1.7 },
    { id: 'cascade-helium2', ware: 'helium', x: -20, z: 100, r: 40, richness: 1.3 },
    { id: 'cascade-hydrogen', ware: 'hydrogen', x: -60, z: -100, r: 36, richness: 1 },
  ],
  ravine: [
    { id: 'ravine-silicon', ware: 'silicon', x: -60, z: 60, r: 42, richness: 1.9 },
    { id: 'ravine-nividium', ware: 'nividium', x: -40, z: -60, r: 38, richness: 1.6 },
  ],
  rhy: [
    { id: 'rhy-hydrogen', ware: 'hydrogen', x: -100, z: -20, r: 48, richness: 1.7 },
  ],
  hoa: [
    { id: 'hoa-ice', ware: 'ice', x: -60, z: -30, r: 42, richness: 1.7 },
    { id: 'hoa-methane', ware: 'methane', x: 100, z: 20, r: 44, richness: 1.6 },
  ],
  // Die alte Thronmine: seit Generationen in Betrieb und fast leer
  zyarth: [
    { id: 'zyarth-ore', ware: 'ore', x: -100, z: -40, r: 30, richness: 0.5 },
  ],
};

export const SECTOR_MAP: Record<string, SectorDef> = Object.fromEntries(SECTORS.map((s) => [s.id, s]));

export const NPC_STATIONS: (NpcStationDef & { sector: string })[] = SECTORS.flatMap((s) => s.npcStations.map((n) => ({ ...n, sector: s.id })));
/** Fabriken kaufen auch Baumaterial: Nur damit können sie ein weiteres Modul anbauen (neue Spiele) */
export const AUSBAU: Record<string, number> = { hullparts: 240, claytronics: 40 };
for (const n of NPC_STATIONS) if (n.makes) for (const w of Object.keys(AUSBAU)) if (!n.buys.includes(w) && !n.makes.includes(w)) n.buys.push(w);
/** Sektorname, wie man ihn im Satz sagt: „in Zhin“ statt „in Familie Zhin“ */
export const sektorKurz = (id: string): string => (SECTOR_MAP[id]?.name ?? id).replace(/^Familie /, '');
/** Kauft diese Fabrik die Ware nur zum Bauen, nicht zum Verarbeiten? */
export const istBaumaterial = (n: NpcStationDef, ware: string): boolean => !!n.makes && !!AUSBAU[ware] && !n.makes.some((m) => WARES[m]?.inputs.some((i) => i.ware === ware));
export const NPC_MAP: Record<string, NpcStationDef & { sector: string }> = Object.fromEntries(NPC_STATIONS.map((n) => [n.id, n]));

/** Ort, Name und Sektor eines Marktes (Handelsposten = Sektor-ID, sonst NPC-Station) */
export function marketInfo(key: string): { sector: string; name: string; x: number; z: number; npc: boolean } {
  const n = NPC_MAP[key];
  if (n) return { sector: n.sector, name: n.name, x: n.x, z: n.z, npc: true };
  const s = SECTOR_MAP[key];
  return { sector: key, name: s.tradeStation.name, x: s.tradeStation.x, z: s.tradeStation.z, npc: false };
}

export function sector(id: string): SectorDef {
  const s = SECTOR_MAP[id];
  if (!s) throw new Error('Unbekannter Sektor: ' + id);
  return s;
}

/** Winkel (Bildschirm, y nach unten) der Sechseck-Seite, die zum Nachbarn zeigt (flache Oberkante). */
function sideAngle(dq: number, dr: number): number {
  const key = `${dq},${dr}`;
  const map: Record<string, number> = { '0,-1': -90, '1,-1': -30, '1,0': 30, '0,1': 90, '-1,1': 150, '-1,0': 210 };
  const a = map[key];
  if (a === undefined) throw new Error('Keine Nachbarn: ' + key);
  return (a * Math.PI) / 180;
}

export function gatesOf(id: string): Gate[] {
  const s = sector(id);
  const apothem = (SECTOR_RADIUS * Math.sqrt(3)) / 2;
  return s.links.map((to) => {
    const t = sector(to);
    const angle = sideAngle(t.q - s.q, t.r - s.r);
    const d = apothem * 0.9;
    return { to, x: Math.cos(angle) * d, z: Math.sin(angle) * d, angle };
  });
}

export function gate(from: string, to: string): Gate {
  const g = gatesOf(from).find((x) => x.to === to);
  if (!g) throw new Error(`Kein Tor von ${from} nach ${to}`);
  return g;
}

/** Kürzester Pfad über Sprungtore (Breitensuche) */
export function sectorPath(from: string, to: string): string[] {
  if (from === to) return [from];
  const prev: Record<string, string> = {};
  const queue = [from];
  const seen = new Set([from]);
  while (queue.length) {
    const cur = queue.shift()!;
    for (const n of sector(cur).links) {
      if (seen.has(n)) continue;
      seen.add(n);
      prev[n] = cur;
      if (n === to) {
        const path = [to];
        let c = to;
        while (prev[c]) { c = prev[c]; path.unshift(c); }
        return path;
      }
      queue.push(n);
    }
  }
  return [from];
}

export function hexCorners(radius: number): { x: number; z: number }[] {
  const out = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i);
    out.push({ x: Math.cos(a) * radius, z: Math.sin(a) * radius });
  }
  return out;
}

export function insideHex(x: number, z: number, radius: number): boolean {
  const ax = Math.abs(x), az = Math.abs(z);
  const apothem = (radius * Math.sqrt(3)) / 2;
  if (az > apothem) return false;
  return apothem * radius - apothem * ax - (radius / 2) * az >= 0;
}
