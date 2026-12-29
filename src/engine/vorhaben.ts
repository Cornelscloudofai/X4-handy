// Was eine Station gerade vorhat und woran es hängt (neue Spiele) – für das Stationsblatt und für die Gespräche dort.
import { AUSBAU, NPC_MAP, marketInfo, sektorKurz } from '../data/sectors';
import { EINWOHNER } from '../data/sortiment';
import { SHIP_MAP } from '../data/ships';
import { UNTRADED_WARES, WARES } from '../data/wares';
import { flottePlatz, streifeIn, streifeText } from './flotten';
import type { GameState } from './types';
import { umsatz } from './umsatz';
import { leute, mangel } from './verbrauch';
import { deinAnteil, fehlt, fortschritt, istWerft, rumpfName, type Bau } from './werften';

export interface Teil { ware: string; hat: number; braucht: number; dein?: number }
export interface Vorhaben {
  art: 'schiff' | 'streife' | 'leute' | 'ausbau';
  titel: string;
  /** Stand in einem Satz, für das Stationsblatt */
  satz: string;
  /** dasselbe, wie es die Person dort sagen würde */
  gesagt: string;
  /** Was dafür gebraucht wird */
  teile: Teil[];
  /** 0 … 1 */
  fertig?: number;
  cls?: string;
  /** Anteil aus deinen Lieferungen (0 … 1) */
  dein?: number;
}

const z = (n: number): string => Math.round(n).toLocaleString('de-DE');
const und = (l: string[]): string => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} und ${l[l.length - 1]}`);
const ZWECK = (b: Bau): string => (b.zweck === 'flotte' && b.fuer ? `für die Streife in ${sektorKurz(b.fuer)}` : b.zweck === 'haendler' ? 'für einen freien Händler' : 'für einen Käufer im Süden');

function schiff(state: GameState, key: string, b: Bau): Vorhaben {
  const rest = fehlt(state, key, b), p = fortschritt(b), typ = SHIP_MAP[b.cls].name, dein = deinAnteil(b), wichtig = rest.filter((x) => x.pflicht);
  const teile = Object.keys(b.need).filter((w) => b.need[w] - (b.have[w] ?? 0) > 0.5).map((ware) => ({ ware, hat: Math.min(b.need[ware], (b.have[ware] ?? 0) + (state.markets[key]?.[ware]?.stock ?? 0)), braucht: b.need[ware], dein: b.dein[ware] }))
    .sort((x, y) => x.hat / x.braucht - y.hat / y.braucht).slice(0, 4);
  const hier = und(wichtig.slice(0, 2).map((x) => `${z(x.n)} ${WARES[x.ware].name}`));
  return {
    art: 'schiff', titel: rumpfName(key, b), cls: b.cls, fertig: p, dein, teile,
    satz: `Auf der Helling liegt eine ${typ} ${ZWECK(b)}. ${wichtig.length ? `Es fehlen noch ${hier}. Bis die da sind, geht es nicht weiter.` : 'Alles Wichtige ist da, es wird geschweißt.'}`,
    gesagt: `Auf der Helling liegt gerade ${rumpfName(key, b)}, eine ${typ} ${ZWECK(b)}. ${wichtig.length ? `Uns fehlen noch ${hier}, und so lange stehen die Leute mit dem Schweißgerät in der Hand herum.` : p > 0.8 ? 'Der ist fast fertig, wir ziehen eigentlich nur noch Schrauben nach.' : 'Teile sind genug da, jetzt braucht es nur noch ein bisschen Zeit.'}${dein >= 0.1 ? ' Ein gutes Stück davon habt ihr gebracht, das wissen wir hier schon.' : ''}`,
  };
}

/** Alles, was an einer Station gerade läuft; das Auffälligste zuerst */
export function vorhaben(state: GameState, key: string): Vorhaben[] {
  if (!state.start || !state.markets[key]) return [];
  const out: Vorhaben[] = [], n = NPC_MAP[key], sec = marketInfo(key).sector, m = state.markets[key];
  if (istWerft(key)) {
    const w = state.werften?.[key];
    for (const b of [w?.gross, w?.bau]) if (b) out.push(schiff(state, key, b));
    if (w && !w.bau) out.push({ art: 'schiff', titel: 'Die Helling ist frei', satz: 'Das letzte Schiff ist gerade raus. In ein paar Minuten wird der nächste Kiel gelegt.', gesagt: 'Im Moment fegen wir die Halle aus, das letzte Schiff ist gerade erst raus. Gleich legen wir den nächsten Kiel.', teile: [] });
  }
  if (n?.kind === 'defence') {
    const { da, soll, unterwegs } = streifeText(state, sec), s = streifeIn(state, sec), leer = flottePlatz(state, sec);
    const teile = ['missilecomponents', 'weaponscomponents', 'shieldcomponents'].filter((w) => m[w]).map((ware) => ({ ware, hat: Math.min(m[ware].stock, m[ware].cap * 0.4), braucht: m[ware].cap * 0.4 }));
    const knapp = teile.filter((t) => t.hat < t.braucht * 0.5).map((t) => WARES[t.ware].name);
    out.push({
      art: 'streife', titel: `Streife ${sektorKurz(sec)}`, fertig: soll ? da / soll : 1, teile,
      satz: `${da} von ${soll} Schiffen sind im Dienst${unterwegs ? `, ${unterwegs} ${unterwegs === 1 ? 'kommt' : 'kommen'} gerade neu dazu` : ''}. ${knapp.length ? `${und(knapp)} ${knapp.length > 1 ? 'werden' : 'wird'} knapp, damit kämpft die Streife schlechter.` : 'Die Magazine sind voll.'}`,
      gesagt: `Wir haben gerade ${da} von ${soll} Schiffen${s?.ziel ? ', und die sind im Moment draußen und jagen jemanden' : ''}. ${leer > unterwegs ? 'Der Rest muss erst noch gebaut werden, und das dauert, wenn der Werft die Teile fehlen.' : 'Mehr brauchen wir auch gar nicht, solange es ruhig bleibt.'}${knapp.length ? ` Und mit ${und(knapp)} sieht es ziemlich mager aus.` : ''}`,
    });
  }
  if (n?.makes) {
    const teile = Object.entries(AUSBAU).filter(([w]) => m[w]).map(([ware, braucht]) => ({ ware, hat: Math.min(braucht, m[ware].stock), braucht })), offen = teile.filter((t) => t.hat < t.braucht * 0.98);
    if (teile.length) out.push({
      art: 'ausbau', titel: 'Die nächste Halle', teile, fertig: teile.reduce((a, t) => a + t.hat / t.braucht, 0) / teile.length,
      satz: offen.length ? `Die Fabrik will anbauen. Dafür fehlen noch ${und(offen.map((t) => `${z(Math.ceil(t.braucht - t.hat))} ${WARES[t.ware].name}`))}. Danach stellt sie mehr her.` : 'Das Material für die nächste Halle liegt bereit. Gebaut wird, sobald die Fabrik gut ausgelastet ist.',
      gesagt: offen.length ? `Wir würden gern eine Halle anbauen, der Platz ist sogar schon markiert. Es fehlen noch ${und(offen.map((t) => `${z(Math.ceil(t.braucht - t.hat))} ${WARES[t.ware].name}`))}.` : 'Das Material für die neue Halle liegt schon draußen. Sobald wir hier richtig zu tun haben, wird gebaut.',
    });
  }
  if (EINWOHNER[key] && !istWerft(key) && n?.kind !== 'defence' || (key === sec && EINWOHNER[key])) {
    const l = leute(state, key), fehltHier = mangel(state, key).slice(0, 2).map((w) => WARES[w].name);
    out.push({
      art: 'leute', titel: `${z(l.n)} Leute wohnen hier`, teile: [], fertig: l.satt,
      satz: fehltHier.length ? `${und(fehltHier)} ${fehltHier.length > 1 ? 'gehen' : 'geht'} zur Neige. Bleibt das so, ziehen die ersten Familien weg.` : l.satt > 0.8 ? 'Es ist genug zu essen da, und es ziehen Leute zu.' : 'Die Vorräte reichen gerade so.',
      gesagt: `Wir sind inzwischen ${z(l.n)} Leute hier. ${fehltHier.length ? `Nur ${und(fehltHier)} ${fehltHier.length > 1 ? 'werden' : 'wird'} langsam knapp, und dann stehen die Leute bei mir vor der Tür.` : 'Die Regale sind voll, da beschwert sich ausnahmsweise mal keiner.'}`,
    });
  }
  return out;
}

export interface Dringend { ware: string; /** so lange reicht der Vorrat noch */ stunden: number }
/** Woran es der Station am ehesten fehlt: der kürzeste Vorrat zuerst */
export function dringend(state: GameState, key: string): Dringend[] {
  const m = state.markets[key];
  if (!m) return [];
  return Object.keys(m).filter((w) => !UNTRADED_WARES.has(w) && (!NPC_MAP[key] || NPC_MAP[key].buys.includes(w))).map((ware) => {
    const u = umsatz(state, key, ware);
    return { ware, stunden: u && u.bedarf > 0.5 ? m[ware].stock / u.bedarf : Infinity };
  }).filter((x) => x.stunden < 4).sort((a, b) => a.stunden - b.stunden).slice(0, 3);
}
/** Antwort auf „Was braucht ihr gerade?“ */
export function auskunft(state: GameState, key: string): string {
  const [a, b] = dringend(state, key);
  if (!a) return 'Gerade? Eigentlich nichts Eiliges. Ihr erwischt uns an einem Tag, an dem ausnahmsweise mal alles da ist.';
  const zweite = b ? ` Und bei ${WARES[b.ware].name} sieht es auch nicht viel besser aus.` : '';
  if (a.stunden < 0.4) return `Am dringendsten ${WARES[a.ware].name}. Davon ist so gut wie nichts mehr da, wir kratzen schon die Reste zusammen.${zweite}`;
  return `Vor allem ${WARES[a.ware].name}. Was wir haben, reicht noch für ${a.stunden < 1.5 ? 'ungefähr eine Stunde' : `ungefähr ${Math.round(a.stunden)} Stunden`}, danach wird es eng.${zweite}`;
}
