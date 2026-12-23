// Erster Auftritt der Hegemonie in fünf Teilen. Welcher Teil läuft und was darin gesagt wird, folgt aus dem Spielstand
// (engine/heavy.ts, Abschnitt „Erzählung“). Bilder und Figuren stehen in scenes.ts, gespielt wird in ui/scene.ts.
import { storyImg, type PlanPart, type Scene, type Shot, type Step } from './scenes';

export type TaleId = 'messung' | 'gemessen' | 'aufgehalten' | 'abgebrochen' | 'depot' | 'depotfrei';
export interface TaleCtx {
  /** Station, Sektor, Uhrzeit, Zahl der Module ohne Kern */ station: string; sector: string; clock: string; mods: number;
  /** wer am Funk sitzt */ funk: string; /** Anteil der Vermessung, wenn sie abgebrochen wurde (0 … 1) */ work: number;
  /** Antwort aus dem ersten Teil */ first?: string; /** frühere Wahl: Mambas oder Schweißen */ help?: string;
  /** Kamerapunkte auf der Karte (fehlen beim Nachsehen, wenn das Schiff weg ist) */ foe?: { sector: string; x: number; z: number }; home?: { sector: string; x: number; z: number };
  plan: PlanPart[];
}
export const TALE_NAME: Record<TaleId, string> = { messung: 'Handbreit für Handbreit', gemessen: 'Auf den Hundertstel', aufgehalten: 'Blatt acht', abgebrochen: 'Halbe Zeichnung', depot: 'Bucht eins', depotfrei: 'Unser Name' };

const say = (who: string, mood: string, text: string): Step => ({ kind: 'say', who, mood, text });

export function tale(id: TaleId, c: TaleCtx): Scene {
  const N = c.station, n = Math.max(1, c.mods), words = ['', 'Ein Modul', 'Zwei Module', 'Drei Module', 'Vier Module', 'Fünf Module', 'Sechs Module', 'Sieben Module', 'Acht Module'][n] ?? `${n} Module`;
  /** Kamerafahrt auf der echten Karte; ohne Schiff vor Ort ein Bild der Werft */
  const map = (from: Shot | undefined, to: Shot | undefined, title: string, text: string, sec = 8): Step => (from && to ? { kind: 'map', from, to, sec, title, text } : { kind: 'image', img: storyImg('zhin-werft-heute')!, title, text, move: [[0.55, 0.5, 1.25], [0.45, 0.5, 1.05]] });
  const at = (p: { sector: string; x: number; z: number } | undefined, zoom: number, dx = 0, dz = 0): Shot | undefined => (p ? { ...p, x: p.x + dx, z: p.z + dz, zoom } : undefined);
  const mid = c.foe && c.home ? { sector: c.foe.sector, x: (c.foe.x + c.home.x) / 2, z: (c.foe.z + c.home.z) / 2 } : undefined;
  const steps: Record<TaleId, () => Step[]> = {
    messung: () => [
      map(at(c.foe, 30), at(mid, 13), `${c.sector} · ${c.clock}`, `Fünfzehn Kilometer vor ${N}. Kein Transponder, kein Gruß. Seit vier Minuten tastet ein Messstrahl die Außenhaut ab.`),
      say('sae', 'ungeduldig', 'Wer hat eine Korvette bestellt? 150 Meter, kein Kratzer im Lack, die Nähte wie mit dem Lineal gezogen. So schweißt bei uns keiner.'),
      map(at(c.home, 16, 4, 3), at(c.home, 30), N, `Der Strahl bleibt an jedem Modul genau vier Sekunden. ${words}, dann fängt er von vorn an.`, 7),
      say('sae', 'ungeduldig', 'Der sucht keine Fracht. Der nimmt Maß. So fange ich an, wenn ich irgendwo anbauen will.'),
      say('kerra', 'nachdenklich', 'Die Xenon kamen mit Geschützen. Der hier kommt mit einem Zollstock. Mir waren die Geschütze lieber.'),
      {
        kind: 'choice', who: 'kerra', mood: 'ernst', ask: 'Es ist deine Station. Was machen wir?',
        options: [
          { id: 'anruf', text: 'Ruf sie an. Ich will wissen, wer das ist.', hint: 'Wer spricht, wird gehört: Kerra zahlt danach das Anderthalbfache an Kopfgeld. Die Messung geht schneller voran.', then: [
            say('sae', 'ungeduldig', 'Kanal ist offen. Nichts. Doch, warte. Das kommt nicht von dem Schiff.'),
            say('stimme', 'ruhig', `${N}. ${words}, und keines davon zweimal vermessen. Das holen wir nach.`),
            say('kerra', 'kuehl', 'Hier spricht Kerra Zhin. Sie messen an einer Station, die unter meinem Schutz steht.'),
            say('stimme', 'zufrieden', 'Noch. Sehen Sie sich Ihre Andockringe an, Patriarchin. Sie sind einen Meter zu eng.'),
            say('sae', 'ungeduldig', 'Zu eng wofür?'),
          ] },
          { id: 'blenden', text: 'Alle Dockscheinwerfer auf ihre Messköpfe.', hint: 'Die Messung dauert doppelt so lange. Sie ruft zwei Jäger zur Deckung.', then: [
            say('sae', 'ungeduldig', 'Vierzig Scheinwerfer, volle Leistung. Soll er sich die Linsen putzen.'),
            say('stimme', 'ernst', `An ${N}. Schalten Sie das Licht aus. Eine Messung dauert dann länger. Sie fällt nicht aus.`),
            say('kerra', 'zufrieden', 'Er redet mit uns. Bis eben waren wir für ihn ein Bauteil.'),
          ] },
          { id: 'mitschreiben', text: `Still bleiben. ${c.funk.split(' ')[0]} schreibt jeden Strahl mit.`, hint: 'Wir finden den Takt ihres Schildgenerators: Er ist im Gefecht von Anfang an angeschlagen.', then: [
            say('sae', 'ungeduldig', `${c.funk.split(' ')[0]} hat was. Der Strahl trägt eine Stimme huckepack, ganz leise. Die gilt nicht uns.`),
            say('stimme', 'lage', 'Richtmaß, hier HG-1. Erst die Andockringe, dann die Werft. Das Personal zählen Sie beim zweiten Durchgang.'),
            say('kerra', 'ernst', 'Das Personal. Nicht die Leute. Merk dir das Wort.'),
          ] },
        ],
      },
      say('kerra', 'ernst', 'Wenn sie fertig ist, fliegt sie heim. Was danach kommt, ist größer als eine Korvette.'),
      say('sae', 'ungeduldig', 'Dann lass sie nicht fertig werden.'),
    ],
    gemessen: () => [
      { kind: 'image', img: storyImg('hegemonie-tor')!, title: `${c.sector} · ${c.clock}`, text: `Die Richtmaß geht mit den Maßen von ${N} durch das Tor. Hinter ihr bleibt es länger offen als nötig. Drüben wartet jemand.`, move: [[0.3, 0.45, 1.5], [0.42, 0.5, 1.08]] },
      say('stimme', 'zufrieden', `${c.first === 'anruf' ? 'Patriarchin. ' : ''}${N} ist vollständig, auf den Hundertstel. Danken Sie Ihren Leuten für die Geduld.`),
      say('stimme', 'lage', 'Das Schiff für die Übernahme heißt Senkblei. Halten Sie Bucht eins frei.'),
      say('kerra', 'zornig', 'Übernahme. Er sagt das, als hätte ich unterschrieben.'),
      say('sae', 'ungeduldig', 'Wir haben zwei Stunden, vielleicht vier. Ich kann Lagertore zuschweißen oder dir Schiffe klarmachen. Beides schaffe ich nicht.'),
      {
        kind: 'choice', who: 'sae', mood: 'ungeduldig', ask: 'Sag schnell.',
        options: [
          { id: 'schweissen', text: 'Schweiß die Lagertore zu.', hint: 'Die Senkblei bekommt mit jeder Ladung nur halb so viel.', then: [say('sae', 'ungeduldig', 'Dann brennt heute Nacht Licht in Halle zwei. Wer an sein Werkzeug will, holt es sich jetzt.')] },
          { id: 'mambas', text: 'Mach mir Schiffe klar.', hint: 'Zwei Mambas der Familie Zhin stoßen zu deiner Flotte. Sie bleiben.', then: [say('kerra', 'stolz', 'Nimm zwei von meinen. Die Piloten sind jung und hören schlecht, aber sie treffen.')] },
        ],
      },
    ],
    aufgehalten: () => [
      { kind: 'plan', parts: c.plan, station: N, title: 'Vom Zeichentisch der Richtmaß', text: `Jedes Modul von ${N}, jedes Rohr, auf den Hundertstel. In Rot steht, was es noch nicht gibt.` },
      say('sae', 'ungeduldig', 'Das ist unsere Station. Und das ist ein Ring, den es hier nicht gibt. 31 Meter. Bei uns ist jeder Ring 30.'),
      say('kerra', 'nachdenklich', 'Depot 8. Dann haben sie sieben andere.'),
      say('stimme', 'ruhig', 'HG-1 an Richtmaß. Ihre Meldung ist seit elf Minuten überfällig.'),
      say('stimme', 'ernst', 'Richtmaß. Antworten Sie.'),
      {
        kind: 'choice', who: 'kerra', mood: 'ernst', ask: 'Der Kanal ist noch offen. Er hört uns, wenn wir wollen.',
        options: [
          { id: 'antworten', text: '„Ihre Korvette kommt nicht mehr.“', hint: 'Er schickt die Senkblei, um nachzusehen. In etwa acht Stunden.', then: [
            say('stimme', 'wuetend', 'Dann weiß ich jetzt, mit wem ich es zu tun habe. Das hätte keine Vermessung ergeben.'),
            say('kerra', 'zufrieden', 'Er war kurz still. Das war es mir wert.'),
          ] },
          { id: 'schweigen', text: 'Schweigen. Soll er suchen.', hint: 'Die Richtmaß bleibt länger aus, die Senkblei kommt nicht.', then: [
            say('stimme', 'ruhig', `Vermerk. Richtmaß verschollen. Vermessung von ${N} verschoben.`),
            say('kerra', 'ernst', 'Verschoben. Nicht abgesagt.'),
          ] },
        ],
      },
    ],
    abgebrochen: () => [
      map(at(c.home, 30), at(c.home, 14), `${c.sector} · ${c.clock}`, 'Die Messstrahlen sind aus. Die Richtmaß ist gesprungen, bevor sie fertig war.', 7),
      say('sae', 'ungeduldig', `${Math.round(c.work * 100)} Prozent hat er geschafft. Mit einer halben Zeichnung baut keiner. Ich habe es versucht.`),
      say('stimme', 'ernst', `Richtmaß, hier HG-1. Mit Lücken kann ich nichts anfangen. Sie werden ${N} noch einmal vermessen.`),
      say('kerra', 'kuehl', 'Noch einmal. Gut. Dann wissen wir beim nächsten Mal, wonach sie sucht.'),
    ],
    depot: () => [
      map(at(c.foe, 34), at(mid, 14), `${c.sector} · ${c.clock}`, `420 Meter. ${N} hat keine Bucht, in die sie passt. Sie hält trotzdem vor Bucht eins.`),
      say('stimme', 'befehl', `Diese Station wird als Depot 8 geführt. Ihr Personal arbeitet weiter. Nur der Empfänger ändert sich.`),
      say('sae', 'ungeduldig', c.help === 'schweissen' ? 'Den Empfänger zeig ich ihm. Die Tore sind dicht, er kommt nur an die kleine Luke.' : 'Der Empfänger. Für diese Hallen habe ich drei Rümpfe liegen lassen.'),
      say('kerra', 'wuetend', 'Alle zwanzig Minuten nimmt sie, was sie tragen kann. Hol es dir zurück!'),
    ],
    depotfrei: () => [
      map(at(c.home, 14), at(c.home, 34), `${c.sector} · ${c.clock}`, `Vor Bucht eins ist wieder Platz. An ${N} hat niemand das Licht ausgemacht.`, 7),
      say('stimme', 'wuetend', 'Behalten Sie sie. Zählen Sie die Nieten, wenn Ihnen das hilft. Es ist nicht das größte Schiff, das ich habe.'),
      say('sae', 'ungeduldig', 'Das Schlimme ist, ich glaube ihm.'),
      say('kerra', 'stolz', 'Morgen vielleicht. Heute steht an dieser Station noch unser Name.'),
    ],
  };
  return { id: `tale:${id}`, title: TALE_NAME[id], steps: steps[id]() };
}
