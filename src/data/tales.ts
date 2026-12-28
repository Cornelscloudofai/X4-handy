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
      say('sae', 'ungeduldig', 'Sag mal, erwarten wir irgendwen? Da draußen steht eine Korvette, die sieht aus, als wäre sie gestern aus der Halle gekommen. Nicht ein Kratzer. So sauber schweißt bei uns keiner.'),
      map(at(c.home, 16, 4, 3), at(c.home, 30), N, `Der Strahl bleibt an jedem Modul genau vier Sekunden. ${words}, dann fängt er von vorn an.`, 7),
      say('sae', 'ungeduldig', 'Der interessiert sich gar nicht für die Fracht, der misst uns aus. Genau so fange ich auch an, wenn ich irgendwo anbauen will.'),
      say('kerra', 'nachdenklich', 'Das gefällt mir überhaupt nicht. Bei den Xenon wusste ich wenigstens, woran ich bin.'),
      {
        kind: 'choice', who: 'kerra', mood: 'ernst', ask: 'Es ist deine Station. Was machen wir?',
        options: [
          { id: 'anruf', text: 'Ruf sie an. Ich will wissen, wer das ist.', hint: 'Wer spricht, wird gehört: Kerra zahlt danach das Anderthalbfache an Kopfgeld. Die Messung geht schneller voran.', then: [
            say('sae', 'ungeduldig', 'So, der Kanal ist offen, aber da meldet sich keiner. Doch, warte mal. Da ist jemand. Aber das kommt gar nicht von dem Schiff.'),
            say('stimme', 'ruhig', `Guten Tag, ${N}. Lassen Sie sich bitte nicht stören. ${words}, wenn ich richtig zähle? Wir gehen das nur ein zweites Mal durch, dann sind wir fertig.`),
            say('kerra', 'kuehl', 'Hier spricht Kerra Zhin. Ich weiß nicht, wer Sie sind, aber diese Station steht unter meinem Schutz, und niemand hat Sie gebeten, hier irgendetwas zu vermessen.'),
            say('stimme', 'zufrieden', 'Das ist mir bekannt, Patriarchin. Aber wenn wir schon miteinander sprechen: Ihre Andockringe sind einen Meter zu eng. Das müssten wir ändern.'),
            say('sae', 'ungeduldig', 'Moment, zu eng wofür denn?'),
          ] },
          { id: 'blenden', text: 'Alle Dockscheinwerfer auf ihre Messköpfe.', hint: 'Die Messung dauert doppelt so lange. Sie ruft zwei Jäger zur Deckung.', then: [
            say('sae', 'ungeduldig', 'Das sind vierzig Scheinwerfer, und die drehe ich jetzt alle voll auf. Mal sehen, was er dann noch messen kann.'),
            say('stimme', 'ernst', `${N}, schalten Sie bitte das Licht aus. Wir messen so oder so zu Ende, es dauert dann nur für uns beide länger.`),
            say('kerra', 'zufrieden', 'Na also, jetzt redet er wenigstens mit uns. Eben hat er noch so getan, als wäre hier niemand zu Hause.'),
          ] },
          { id: 'mitschreiben', text: `Still bleiben. ${c.funk.split(' ')[0]} schreibt jeden Strahl mit.`, hint: 'Wir finden den Takt ihres Schildgenerators: Er ist im Gefecht von Anfang an angeschlagen.', then: [
            say('sae', 'ungeduldig', `${c.funk.split(' ')[0]} hat etwas gefunden. In dem Messstrahl steckt noch ein Funkkanal, ganz leise, da redet jemand. Hör mal, der meint gar nicht uns.`),
            say('stimme', 'lage', '… fangen Sie mit den Andockringen an, Richtmaß, und nehmen Sie sich danach die Werft vor. Das Personal können Sie beim zweiten Durchgang zählen, das läuft uns ja nicht weg.'),
            say('kerra', 'ernst', 'Hast du das gehört? Der hat meine Leute gerade ins Inventar aufgenommen.'),
          ] },
        ],
      },
      say('kerra', 'ernst', 'Wenn die fertig ist, fliegt sie mit unseren Maßen nach Hause. Und ich glaube nicht, dass sie danach wieder nur eine Korvette schicken.'),
      say('sae', 'ungeduldig', 'Dann sollten wir wohl dafür sorgen, dass sie nicht fertig wird.'),
    ],
    gemessen: () => [
      { kind: 'image', img: storyImg('hegemonie-tor')!, title: `${c.sector} · ${c.clock}`, text: `Die Richtmaß geht mit den Maßen von ${N} durch das Tor. Hinter ihr bleibt es länger offen als nötig. Drüben wartet jemand.`, move: [[0.3, 0.45, 1.5], [0.42, 0.5, 1.08]] },
      say('stimme', 'zufrieden', `${c.first === 'anruf' ? 'Patriarchin, ich noch einmal. ' : ''}Wir haben von ${N} jetzt alles, was wir brauchen. Richten Sie Ihren Leuten bitte meinen Dank für die Geduld aus.`),
      say('stimme', 'lage', 'Die Übernahme macht dann ein anderes Schiff, es heißt Senkblei. Es wäre freundlich, wenn Sie Bucht eins bis dahin freiräumen.'),
      say('kerra', 'zornig', 'Übernahme? Wovon redet der? Ich habe doch nirgendwo etwas unterschrieben!'),
      say('sae', 'ungeduldig', 'Wir haben zwei Stunden, vielleicht auch vier. In der Zeit kann ich dir die Lagertore zuschweißen oder ein paar Schiffe klarmachen. Beides schaffe ich nicht.'),
      {
        kind: 'choice', who: 'sae', mood: 'ungeduldig', ask: 'Also, was ist dir lieber? Aber sag es bitte schnell.',
        options: [
          { id: 'schweissen', text: 'Schweiß die Lagertore zu.', hint: 'Die Senkblei bekommt mit jeder Ladung nur halb so viel.', then: [say('sae', 'ungeduldig', 'Gut, dann machen wir heute Nacht eben durch. Sag deinen Leuten, wer noch etwas aus dem Lager braucht, soll es jetzt holen, danach kommt da keiner mehr rein.')] },
          { id: 'mambas', text: 'Mach mir Schiffe klar.', hint: 'Zwei Mambas der Familie Zhin stoßen zu deiner Flotte. Sie bleiben.', then: [say('kerra', 'stolz', 'Nimm zwei von meinen. Die Piloten sind noch jung, und sie hören nie zu, wenn man ihnen etwas sagt. Aber schießen können die beiden.')] },
        ],
      },
    ],
    aufgehalten: () => [
      { kind: 'plan', parts: c.plan, station: N, title: 'Vom Zeichentisch der Richtmaß', text: `Jedes Modul von ${N}, jedes Rohr, auf den Hundertstel. In Rot steht, was es noch nicht gibt.` },
      say('sae', 'ungeduldig', 'Schau mal, das ist ja unsere Station! Aber den Ring hier, den haben wir gar nicht. Der hat 31 Meter, und unsere haben alle 30. Die haben da schon etwas eingezeichnet, das sie erst noch bauen wollen.'),
      say('kerra', 'nachdenklich', 'Und unten steht „Depot 8“. Das heißt ja wohl, dass es schon sieben andere gibt.'),
      say('stimme', 'ruhig', 'Richtmaß, hier ist HG-1. Ich warte seit elf Minuten auf Ihre Meldung.'),
      say('stimme', 'ernst', 'Richtmaß, hören Sie mich? Antworten Sie bitte.'),
      {
        kind: 'choice', who: 'kerra', mood: 'ernst', ask: 'Der Kanal ist noch offen. Wenn wir jetzt etwas sagen, hört er uns. Willst du?',
        options: [
          { id: 'antworten', text: '„Ihre Korvette kommt nicht mehr zurück.“', hint: 'Er schickt die Senkblei, um nachzusehen. In etwa acht Stunden.', then: [
            say('stimme', 'wuetend', 'So. … An Bord waren einundvierzig Leute, von denen ich jeden mit Namen kenne. Ich komme auf Sie zurück.'),
            say('kerra', 'zufrieden', 'Hast du gehört, wie er kurz nichts mehr gesagt hat? Das hat gesessen.'),
          ] },
          { id: 'schweigen', text: 'Nein, sag nichts. Soll er doch suchen.', hint: 'Die Richtmaß bleibt länger aus, die Senkblei kommt nicht.', then: [
            say('stimme', 'ruhig', `Schreiben Sie auf, dass die Richtmaß sich nicht meldet und wir ${N} später vermessen. Und suchen Sie mir ein anderes Schiff dafür.`),
            say('kerra', 'ernst', 'Später, sagt er. Na, dann haben wir ja noch ein bisschen Zeit.'),
          ] },
        ],
      },
    ],
    abgebrochen: () => [
      map(at(c.home, 30), at(c.home, 14), `${c.sector} · ${c.clock}`, 'Die Messstrahlen sind aus. Die Richtmaß ist gesprungen, bevor sie fertig war.', 7),
      say('sae', 'ungeduldig', `${Math.round(c.work * 100)} Prozent hat er geschafft. Damit kann der gar nichts anfangen. Ich habe einmal versucht, nach einer halben Zeichnung zu bauen, das mache ich nie wieder.`),
      say('stimme', 'ernst', `Richtmaß, was Sie mir da geschickt haben, ist leider unbrauchbar, da fehlt ja die Hälfte. Sie fliegen noch einmal zurück zu ${N}.`),
      say('kerra', 'kuehl', 'Die kommt also wieder. Gut, dann wissen wir diesmal wenigstens, worauf wir achten müssen.'),
    ],
    depot: () => [
      map(at(c.foe, 34), at(mid, 14), `${c.sector} · ${c.clock}`, `420 Meter. ${N} hat keine Bucht, in die sie passt. Sie hält trotzdem vor Bucht eins.`),
      say('stimme', 'befehl', `Guten Tag. Ab heute führen wir diese Station als Depot 8. Für Ihr Personal ändert sich nichts, bitte arbeiten Sie einfach weiter. Die Ware holen in Zukunft wir ab.`),
      say('sae', 'ungeduldig', c.help === 'schweissen' ? 'Da wird er sich aber wundern. Die Tore sind alle dicht, der kommt höchstens noch an die kleine Luke.' : 'Die Ware holen wir ab, sagt der! Weißt du, wie lange ich an diesen Hallen gebaut habe? Dafür habe ich drei Rümpfe liegen lassen!'),
      say('kerra', 'wuetend', 'Die räumt uns alle zwanzig Minuten das Lager aus, und wir stehen daneben und schauen zu? Kommt nicht in Frage. Hol dir das zurück!'),
    ],
    depotfrei: () => [
      map(at(c.home, 14), at(c.home, 34), `${c.sector} · ${c.clock}`, `Vor Bucht eins ist wieder Platz. An ${N} hat niemand das Licht ausgemacht.`, 7),
      say('stimme', 'wuetend', 'Schön, dann behalten Sie Ihre Station. Aber machen Sie sich bitte nichts vor. Die Senkblei war nicht das größte Schiff, das ich habe. Sie war nur das, das gerade in der Nähe war.'),
      say('sae', 'ungeduldig', 'Weißt du, was das Schlimmste ist? Ich glaube ihm das sogar.'),
      say('kerra', 'stolz', 'Ja, ich auch. Aber heute steht da draußen immer noch unser Name dran, und darauf trinken wir jetzt etwas. Um den Rest kümmern wir uns morgen.'),
    ],
  };
  return { id: `tale:${id}`, title: TALE_NAME[id], steps: steps[id]() };
}
