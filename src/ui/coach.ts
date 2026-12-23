// Geführte erste Schritte: Ein pulsierender Rahmen und eine Sprechblase zeigen, was als Nächstes anzutippen ist.
// Die Schritte ergeben sich aus dem Spielstand – wer anders vorgeht, bekommt trotzdem den passenden Hinweis.
import { hudScale } from './hudScale';
import { WARES } from '../data/wares';
import { buildDemand, buildMoveLimits } from '../engine/economy';
import { currentMission, missionComplete, storyOf } from '../engine/story';
import { SHIP_MAP } from '../data/ships';
import { hostilesIn } from '../engine/hostiles';
import { scouts } from '../engine/explore';
import { isDelivery } from '../engine/contracts';
import { inTransitForContract } from '../engine/fleet';
import type { GameState } from '../engine/types';
import { esc } from './dom';
import type { UIState } from './uistate';
import { unreadNews } from './newsView';

export interface CoachStep {
  id: string;
  /** CSS-Selektor des Ziels; null = Blase mittig ohne Ziel */
  sel: string | null;
  text: string;
  /** Mit „Weiter“-Knopf: Schritt gilt nach dem Antippen als gesehen */
  next?: boolean;
  /** Aktion, die den Schritt erledigt (z. B. Tempo geändert) */
  doneOn?: string;
}

const act = (a: string, data: Record<string, string> = {}) =>
  `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('');

export function coachSeen(state: GameState, id: string): boolean {
  return !!state.help?.seen?.includes(id);
}

export function markCoachSeen(state: GameState, id: string): void {
  state.help ??= {};
  state.help.seen = [...new Set([...(state.help.seen ?? []), id])];
}

/** Erledigt Schritte, die auf eine bestimmte Aktion warten */
export function coachNotify(state: GameState, ui: UIState, action: string): void {
  const s = coachStep(state, ui);
  if (s?.doneOn === action) markCoachSeen(state, s.id);
}

/** Schiff kaufen: Weg über Flotte → Kaufdialog → passendes Schiff */
function buyShipStep(ui: UIState, id: string, cls: string, intro: string, buy: string): CoachStep {
  if (ui.modal?.type === 'buyShip') {
    // im Schauraum erst das Schiff wählen, dann kaufen
    const chosen = document.querySelector(`#modal [data-act="buyship"][data-cls="${cls}"]`);
    return chosen ? { id: id + '-buy', sel: `#modal [data-act="buyship"][data-cls="${cls}"]`, text: buy } : { id: id + '-pick', sel: `#modal [data-act="buyship-sel"][data-cls="${cls}"]`, text: buy };
  }
  if (ui.modal) return { id: id + '-wait', sel: null, text: '' };
  if (ui.panel?.type === 'station' && ui.panel.tab === 'ships') return { id: id + '-open', sel: '#panel [data-act="buyship-modal"]', text: 'Hier kaufst du Schiffe für diese Station.' };
  if (ui.panel?.type === 'fleet') return { id: id + '-open', sel: '#panel [data-act="buyship-modal"]', text: 'Tippe auf „Schiff kaufen“.' };
  return { id: id + '-nav', sel: '#nav [data-tab="fleet"]', text: intro };
}

/**
 * Lieferaufträge: beim ersten Mal Schritt für Schritt – Auftrag ansehen, Einkaufsort und Schiff wählen, losschicken.
 * undefined = kein Lieferhinweis fällig (andere Hinweise dürfen kommen).
 */
function deliveryStep(state: GameState, ui: UIState, chapter: boolean): CoachStep | null | undefined {
  if (coachSeen(state, 'dl-done')) return undefined;
  const live = state.contracts.filter((c) => isDelivery(c) && (c.status === 'offer' || c.status === 'active'));
  const sent = live.some((c) => c.status === 'active' && inTransitForContract(state, c.id) > 0);
  if (ui.modal?.type === 'courierShip') {
    if (!coachSeen(state, 'dl-src')) return { id: 'dl-src', sel: '#modal .dl-sources h3', text: 'Hier wählst du, wo du einkaufst. Der Abnehmer zahlt einen festen Preis je Einheit – je günstiger du einkaufst, desto größer dein Gewinn. Das beste Angebot ist vorausgewählt.', next: true };
    return { id: 'dl-go', sel: '#modal [data-act="cs-go"]', text: 'Schiff und Einkaufsort passen? Dann losschicken – der Transporter kauft ein und liefert ab.' };
  }
  if (sent) return { id: 'dl-done', sel: null, text: 'Unterwegs! Der Lohn kommt mit der Lieferung und zählt als Ertrag des Schiffs. Aufträge, die du annimmst, erledigen Transporter im Autohandel auch selbst.', next: true };
  // Ohne Kapitel nur, wenn schon ein Auftrag angenommen ist, der noch auf ein Schiff wartet
  const waiting = live.find((c) => c.status === 'active');
  if (!chapter && !waiting) return undefined;
  if (!live.length || ui.modal) return null;
  const target = waiting ?? live[0];
  if (ui.panel?.type === 'missions') return { id: 'dl-open', sel: `#panel [data-key="c${target.id}"] [data-act="courier-ship-modal"]`, text: waiting ? 'Dieser Auftrag wartet noch auf ein Schiff. Tippe hier, um Einkaufsort und Transporter zu wählen.' : 'Ein Lieferauftrag: Eine Station braucht dringend Ware und zahlt gut. Tippe hier, um ihn dir anzusehen.' };
  if (ui.panel) return null;
  return { id: 'dl-nav', sel: '#nav [data-tab="missions"]', text: waiting ? 'Dein Lieferauftrag wartet auf ein Schiff. Tippe auf „Aufträge“.' : 'Willkommen, Kommandant! Unter „Aufträge“ warten Lieferaufträge – Stationen, die dringend Ware brauchen und gut zahlen. Tippe hier.' };
}

/**
 * Alle Hinweise aus: nur wenn der Spieler sie ausgeblendet hat. Nach den Grundlagen („finish“) schaltet das Spiel nur die
 * Kapitelführung ab – die einmaligen Tipps zu neuen Systemen (Sektorenkarte, Erkundung, Kampfschiffe) kommen weiter.
 */
function allOff(state: GameState): boolean {
  const h = state.help;
  return !!h?.coachOff && (!!h.userOff || !h.seen?.includes('finish'));
}

export function coachStep(state: GameState, ui: UIState): CoachStep | null {
  if (allOff(state) || !state.stations[0] || ui.placing || ui.modal?.type === 'help') return null;
  if (ui.view === 'galaxy') return galaxyTip(state, ui);
  return (state.help?.coachOff ? null : chapterStep(state, ui)) ?? tipStep(state, ui);
}

const once = (state: GameState, id: string, sel: string | null, text: string): CoachStep | null => (coachSeen(state, id) ? null : { id, sel, text, next: true });

/** Erstes sichtbares Element zu einer Aktion – in der Karte unten oder auf der Detailseite */
const find = (a: string): string | null => [`#card [data-act="${a}"]`, `#panel [data-act="${a}"]`].find((q) => document.querySelector(q)) ?? null;

/** Ab dem Kapitel mit dem ersten Späher (oder sobald einer da ist) gehört die Sektorenkarte zum Spiel */
function exploring(state: GameState): boolean {
  const i = storyOf(state).findIndex((m) => m.id === 'x-signal');
  return scouts(state).length > 0 || (state.frontier?.signatures.length ?? 0) > 0 || (i >= 0 && state.story.index >= i);
}

/** Erkundung: Späher, Peilung, Tore – dort, wo die Knöpfe stehen (Sektorenkarte, Sektorinfo, Detailseite) */
function exploreTip(state: GameState): CoachStep | null {
  let q: string | null;
  if ((q = find('gate-through'))) return once(state, 'tip-gate-open', q, 'Das Tor läuft. Ein Späher fliegt hindurch und meldet, was dahinter liegt. Der neue Sektor kommt in die Forschungsakte – und kann selbst wieder tote Tore haben.');
  if ((q = find('gate-deliver'))) return once(state, 'tip-gate-site', q, 'Geliefert wird direkt aus deinen Stationslagern, ganz ohne Schiff. Was fehlt, verkaufen Händler mit 40 % Aufschlag („Rest zukaufen“). Sind alle Waren da, dauert die Montage eine halbe Stunde.');
  if ((q = find('gate-repair'))) return once(state, 'tip-gate-sig', q, 'Der Späher hat ein erloschenes Tor gefunden. „Baustelle einrichten“ zeigt, was es braucht: Hüllenteile für die Ringsegmente, Energiezellen für die Kopplung, weiter draußen auch Elektronik.');
  if ((q = find('scout-peil'))) return once(state, 'tip-peil', q, 'Peilen: links wischen dreht die Antenne, rechts wischen stimmt die Frequenz ab. Wer das Signal hält, findet ein vorhandenes Tor sicher – „Nur schicken“ nur in drei von zehn Fällen. Ob es überhaupt eins gibt, verrät die Suche nicht.');
  if ((q = find('scout-buy'))) return once(state, 'tip-scout', q, 'Späher sind kleine Schiffe mit Richtantenne. Sie handeln nicht und bauen nichts ab: Sie fliegen in einen Sektor und suchen dort nach erloschenen Toren in den unbekannten Raum.');
  return null;
}

/** Sektorenkarte: einmal erklären, dann die Erkundung (Reiter „Erkundung“ in der Karte eines Sektors) */
function galaxyTip(state: GameState, ui: UIState): CoachStep | null {
  if (ui.modal || ui.panel) return null;
  const t = once(state, 'tip-galaxy-map', null, 'Die Sektorenkarte: Linien sind Sprungtore, deine Sektoren leuchten. Einen Sektor antippen zeigt Fraktion, Lizenz, Wirtschaft und Erkundung; „Hinfliegen“ wechselt dorthin. Der Stern oben öffnet die Forschungsakte mit allem, was im unbekannten Raum gefunden wurde.');
  if (t) return t;
  if (!ui.galaxySel) return null;
  const e = exploreTip(state);
  if (e) return e;
  if (exploring(state) && document.querySelector('#card .sec-tabs [data-tab="explore"]:not(.active)')) {
    return once(state, 'tip-explore-tab', '#card .sec-tabs [data-tab="explore"]', 'Unter „Erkundung“ schickst du Späher los, peilst Torsignale an und setzt gefundene Tore instand.');
  }
  return null;
}

/** Kampfschiffe auf der Karte: Auswahl, Befehlskugel, Gegner */
function combatTip(state: GameState, ui: UIState): CoachStep | null {
  if (ui.order || ui.gesture) return null;
  if (state.ships.some((x) => x.disabled)) {
    const t = once(state, 'tip-tow', null, state.ships.some((x) => SHIP_MAP[x.cls].role === 'tug')
      ? 'Ein großes Schiff ist liegen geblieben. Dein Bergungsschlepper holt es von selbst ab und schleppt es zur Reparatur an seine Heimatstation – das Zugseil siehst du auf der Karte.'
      : 'Ein großes Schiff ist liegen geblieben (roter Ring auf der Karte). Nach Hause bringt es nur ein Bergungsschlepper: Schiff antippen → ⓘ → „Bergungsschlepper kaufen“. Er holt es dann von selbst ab.');
    if (t) return t;
  }
  if (ui.group.length && !ui.orbOpen && document.querySelector('#cmd .orb')) {
    return once(state, 'tip-orb', '#cmd .orb', 'Die Kugel gehört zu deiner Auswahl. Antippen zeigt die Befehle: Flieg zu, Patrouille, Wache, Geleit, Angreifen. Danach tippst du das Ziel auf der Karte an.');
  }
  if (hostilesIn(state, ui.sector).some((h) => h.big && h.phase !== 'leave')) {
    const t = once(state, 'tip-big', null, 'Ein Großschiff, zu erkennen an den Winkelmarken. Antippen und „Lage ansehen“ zeigt, was es vorhat und welche deiner Schiffe es stellen können. Hingeschickte Schiffe warten auf dich: selbst fliegen oder die Kapitäne kämpfen lassen.');
    if (t) return t;
  }
  if (hostilesIn(state, ui.sector).some((h) => !h.big && h.phase !== 'leave')) {
    const t = once(state, 'tip-hostile', null, 'Gegner im Sektor: Die rote Rotte antippen zeigt Stärke, Ziel und „Kampfschiffe schicken“. Neue Rotten sammeln sich erst zehn Minuten am Rand – Zeit genug, Kampfschiffe hinzuschicken oder Frachter umzuleiten.');
    if (t) return t;
  }
  if (!ui.group.length && state.ships.some((x) => x.sector === ui.sector && SHIP_MAP[x.cls].combat)) {
    return once(state, 'tip-lasso', null, 'Kampfschiffe steuerst du direkt auf der Karte: eines antippen – oder auf die Karte drücken und halten, bis es kurz vibriert und sich der Ring füllt. Dann mit dem Finger einen Kreis um mehrere Kampfschiffe ziehen.');
  }
  return null;
}

/**
 * Einmalige Tipps zu den Systemen, die man sonst leicht übersieht (Orders, Schürfrechte, Wirtschaftszweige, Konto,
 * Nachrichten). Jeder erscheint höchstens einmal – dort, wo er gebraucht wird – und verschwindet mit „Weiter“.
 */
function tipStep(state: GameState, ui: UIState): CoachStep | null {
  const tip = (id: string, sel: string | null, text: string): CoachStep | null => (coachSeen(state, id) ? null : { id, sel, text, next: true });
  const m = ui.modal;
  if (m?.type === 'buy' && m.mode === 'order') return tip('tip-order-buy', '#modal #buyOrderPrice', 'Kauforder: Du legst nur Höchstpreis und Füllstand fest – fremde Händler und Fabrikfrachter liefern an, ganz ohne eigenes Schiff. Je besser dein Gebot, desto öfter kommen sie.');
  if (m?.type === 'sell' && m.mode === 'order') return tip('tip-order-sell', '#modal #sellOrderPrice', 'Verkaufsorder: Mindestpreis und Restbestand festlegen – fremde Händler kaufen direkt an deiner Station. Mit einer Kauforder derselben Ware wird deine Station zum Handelsplatz.');
  if (m) return null;
  const p = ui.panel;
  if (p?.type === 'sector' && state.start && !state.sectors.includes(p.id ?? '')) {
    // Schürfrechte stehen im Reiter „Wirtschaft“ – ist er nicht offen, zeigt der Tipp auf den Reiter
    const open = !!document.querySelector('#panel .section.rights h3');
    return tip('tip-rights', open ? '#panel .section.rights h3' : '#panel .sec-tabs [data-tab="economy"]', `Abbauen darfst du hier erst mit Schürfrecht: Grundrohstoffe ab Ruf 2, Nividium mit mehr Ruf.${open ? '' : ' Kaufen kannst du es unter „Wirtschaft“.'} Ruf bringen Kapitel, Aufträge und Handel mit der Fraktion.`);
  }
  if (p?.type === 'ledger') return tip('tip-ledger-panel', null, 'Das Kontobuch: oben die Summen der letzten Stunde und des Tages, darunter jede Buchung mit Grund. Antippen springt zum Schiff, zur Station oder zum Auftrag.');
  if (p?.type === 'news') return tip('tip-news-panel', null, 'Hier landen alle Meldungen. „Jetzt kaufen …“ öffnet ein Sonderangebot direkt, „Annehmen …“ einen Lieferauftrag; „NEU“ markiert, was seit dem letzten Blick dazukam.');
  if (p?.type === 'sector') return exploreTip(state);
  if (p) return null;
  const c = combatTip(state, ui);
  if (c) return c;
  if (ui.selection?.kind === 'sector') {
    const e = exploreTip(state);
    if (e) return e;
  }
  const mission = currentMission(state)?.id;
  if (mission === 'm-buyers') {
    const t = tip('tip-economy', null, 'Erz geht an die Metallhütte (daraus werden Hüllenteile), Silizium an das Siliziumwerk (Grundstoff für Claytronik). Welchen Zweig du versorgst, entscheidest du: Flotte → dein Miner → Rohstoff fest einstellen.');
    if (t) return t;
  }
  if (state.start === 'trading' && coachSeen(state, 'dl-done')) {
    const t = tip('tip-two-ships', '#nav [data-tab="fleet"]', 'Zwei Tuatara: Der erste handelt Energiezellen im Sektorhandel, der zweite ist frei – für Lieferaufträge, Einkäufe oder eine eigene Route. In der Flotte gibst du ihm Befehle.');
    if (t) return t;
  }
  if (state.story.index >= 1 && (state.ledger?.length ?? 0) >= 5) {
    const t = tip('tip-ledger', '#hud [data-act="open-ledger"]', 'Tippe auf dein Guthaben: Das Kontobuch zeigt jede Ein- und Ausgabe mit Grund.');
    if (t) return t;
  }
  if (state.story.index >= 1 && unreadNews(state) >= 3) {
    const t = tip('tip-news', '#hud [data-act="open-news"]', 'Meldungen verschwinden unten schnell – hier im Nachrichtenblatt kannst du alles nachlesen und direkt hinspringen, z. B. zu einem Sonderangebot.');
    if (t) return t;
  }
  if (exploring(state)) {
    const t = tip('tip-galaxy', '#hud .hb-sector', 'Tippe auf den Sektornamen: Die Sektorenkarte zeigt alle bekannten Sektoren, die Sprungtore dazwischen und den unbekannten Raum. Dort schickst du auch Späher los.');
    if (t) return t;
  }
  return null;
}

function chapterStep(state: GameState, ui: UIState): CoachStep | null {
  const st0 = state.stations[0];
  const m = currentMission(state);
  if (!m) return null;
  // Belohnung abholen hat Vorrang – in den ersten Kapiteln mit Hinweis
  if (state.story.index <= (state.start ? 7 : 4) && missionComplete(state)) {
    if (ui.panel?.type === 'missions') return { id: 'claim', sel: '#panel [data-act="claim"]', text: 'Ziel erreicht! Hol dir die Belohnung ab – danach beginnt das nächste Kapitel.' };
    if (ui.modal) return { id: 'claim-close', sel: '#modal .modal-foot [data-act="modal-close"]', text: 'Ziel erreicht! Schließe den Dialog – dann holst du die Belohnung ab.' };
    if (!ui.panel) return { id: 'claim-open', sel: '#objective .objective', text: 'Kapitel geschafft. Tippe hier, um die Belohnung abzuholen.' };
    return { id: 'claim-nav', sel: '#nav [data-tab="missions"]', text: 'Kapitel geschafft! Unter „Aufträge“ holst du die Belohnung ab.' };
  }
  const dl = deliveryStep(state, ui, m.id === 't-courier');
  if (dl !== undefined) return dl;
  if (m.id === 'm-first') {
    if (!coachSeen(state, 'mine-intro') && !ui.modal && !ui.panel) {
      return { id: 'mine-intro', sel: null, text: 'Dein Tuatara-Miner fliegt schon los: Er fördert selbst und verkauft an die NPC-Fabrik, die gerade am besten zahlt. Unten steht dein Ziel.', next: true };
    }
    if (!coachSeen(state, 'speed') && !ui.modal) {
      return { id: 'speed', sel: '#hud [data-act="speed"]', text: 'Abbau und Flüge brauchen Zeit. Hier beschleunigst du das Spiel (bis ×60).', next: true, doneOn: 'speed' };
    }
    return null;
  }
  if (m.id === 'm-fleet') {
    return buyShipStep(ui, 'fleet2', 'tuatara', 'Zeit für ein zweites Schiff. Öffne die Flotte.', 'Der Tuatara ist ein kleiner Transporter – günstig und genau richtig für Lieferaufträge. Kaufen.');
  }
  if (m.id === 't-fleet') {
    return buyShipStep(ui, 'fleet2', 'alligator_min', 'Zeit für ein drittes Schiff. Öffne die Flotte.', 'Der Alligator fördert Erz und Silizium und verkauft es selbst an die NPC-Fabriken. Kaufen.');
  }
  if (m.id === 'refinery') {
    const queued = st0.queue.some((q) => q.def === 'prod_refinedmetals') || st0.build?.def === 'prod_refinedmetals';
    if (!queued) {
      if (ui.modal?.type === 'modules') return { id: 'ref-pick', sel: '#modal [data-act="queue"][data-def="prod_refinedmetals"]', text: 'Die Fabrik für Veredelte Metalle macht aus Erz und Energiezellen Metall. Tippe auf „Einplanen“.' };
      if (ui.modal) return null;
      if (ui.panel?.type === 'station' && ui.panel.id === st0.id) {
        if (ui.panel.tab === 'modules') return { id: 'ref-add', sel: '#panel [data-act="modal-modules"]', text: 'Hier planst du neue Module ein. Tippe auf „Modul einplanen“.' };
        return { id: 'ref-tab', sel: '#panel .tabs [data-tab="modules"]', text: 'Bauen geht im Reiter „Module“.' };
      }
      if (ui.panel?.type === 'stations') return { id: 'ref-station', sel: `#panel [data-act="open-station"][data-id="${st0.id}"]`, text: 'Das ist deine erste Station. Öffne sie.' };
      return { id: 'ref-nav', sel: '#nav [data-tab="stations"]', text: 'Willkommen, Kommandant! Erste Aufgabe: eine Fabrik bauen. Tippe auf „Stationen“.' };
    }
    if (ui.modal?.type === 'modules') return { id: 'ref-done', sel: '#modal .modal-foot [data-act="modal-close"]', text: 'Eingeplant! Schließe die Auswahl mit „Fertig“.' };
    if (!coachSeen(state, 'buildstore') && ui.panel?.type === 'station' && ui.panel.tab === 'modules' && !ui.modal) {
      return { id: 'buildstore', sel: '#panel .buildstore', text: 'Das Baulager: NPC-Händler liefern hier das Baumaterial an – du siehst „x von y vorhanden“. Mit jeder Lieferung wächst das Modul ein Stück.', next: true };
    }
    // Eigene Ware fürs Baulager: einmal das Umladen zeigen
    const movable = Object.keys(buildDemand(st0)).find((id) => buildMoveLimits(st0, id).toBuild >= 1);
    if (!coachSeen(state, 'umladen')) {
      if (ui.modal?.type === 'buildMove') return { id: 'umladen', sel: '#modal [data-act="build-move"]', text: 'Den Regler kannst du verschieben. Tippe auf „Ins Baulager laden“.', doneOn: 'build-move' };
      if (movable && !ui.modal && ui.panel?.type === 'station' && ui.panel.tab === 'modules') {
        return { id: 'umladen', sel: `#panel [data-act="build-move-open"][data-ware="${movable}"]`, text: `${WARES[movable].name} hat die Station schon selbst. Lade sie per „Umladen“ ins Baulager – ohne Schiff und Einkauf.` };
      }
    }
    if (ui.modal?.type === 'buildMove') return { id: 'umladen-close', sel: '#modal .modal-foot [data-act="modal-close"]', text: 'Erledigt. Schließe den Dialog mit „Fertig“.' };
    if (!coachSeen(state, 'speed') && !ui.modal) {
      return { id: 'speed', sel: '#hud [data-act="speed"]', text: 'Bau und Lieferungen brauchen Zeit. Hier beschleunigst du das Spiel (bis ×60).', next: true, doneOn: 'speed' };
    }
    return null;
  }
  if (m.id === 'miners') {
    return buyShipStep(ui, 'miner', 'alligator_min', 'Mehr Miner bringen mehr Erz. Öffne die Flotte.', 'Der Alligator fördert Erz und Silizium. Kaufen – er fliegt dann selbst zu den Feldern.');
  }
  if (m.id === 'trader') {
    return buyShipStep(ui, 'trader', 'boa', 'Jetzt ein Transporter: Er verkauft Überschüsse und kauft ein, was fehlt. Öffne die Flotte.', 'Die Boa ist ein Transporter. Kaufen – sie handelt automatisch für ihre Heimatstation.');
  }
  if (m.id === 'graphene' && !coachSeen(state, 'finish') && !ui.modal) {
    return { id: 'finish', sel: null, text: 'Die Grundlagen sitzen: bauen, fördern, handeln. Die Kampagne unten führt dich weiter. Erklärungen zu allem findest du im Menü unter „Hilfe“ und an den kleinen „?“-Knöpfen.', next: true };
  }
  return null;
}

let lastStep = '';
let scrollTries = 0;

/** Rahmen und Sprechblase zeichnen (nach jedem Neuaufbau der Oberfläche) */
export function renderCoach(state: GameState, ui: UIState): void {
  let host = document.getElementById('coach');
  if (!host) {
    host = document.createElement('div');
    host.id = 'coach';
    document.getElementById('app')?.appendChild(host);
  }
  const step = coachStep(state, ui);
  const target = step?.sel ? (document.querySelector(step.sel) as HTMLElement | null) : null;
  const rect = target?.getBoundingClientRect();
  const visible = !!rect && rect.width > 0 && rect.height > 0;
  if (!step || !step.text || (step.sel && !visible)) {
    host.hidden = true;
    lastStep = step?.id ?? '';
    return;
  }
  // Ziel außerhalb des sichtbaren Bereichs (auch unter dem Kopf eines Panels): hinscrollen, höchstens dreimal je Hinweis
  if (step.id !== lastStep) scrollTries = 0;
  const box = target?.closest('.sheet-body')?.getBoundingClientRect();
  const top = Math.max(60, box?.top ?? 0), bottom = Math.min(window.innerHeight - 80, box?.bottom ?? window.innerHeight);
  // auch seitlich (z. B. Schiff in der Leiste der Werft)
  if (target && scrollTries < 3 && (rect!.top < top || rect!.bottom > bottom || rect!.left < 0 || rect!.right > window.innerWidth)) {
    scrollTries++;
    target.scrollIntoView({ block: 'center', inline: 'center' });
  }
  lastStep = step.id;
  const r = target?.getBoundingClientRect();
  const pad = 6;
  const ring = r ? `<div class="coach-ring" style="left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px"></div>` : '';
  const vw = window.innerWidth, vh = window.innerHeight;
  // die Blase ist mit der HUD-Größe gezoomt: Lage und Breite hier in Bildschirmpixeln, unten in ihre CSS-Pixel umgerechnet
  const k = hudScale();
  const w = Math.min(320 * k, vw - 32);
  let style: string;
  let arrow = '';
  if (r) {
    const left = Math.max(16, Math.min(vw - w - 16, r.left + r.width / 2 - w / 2));
    const ax = Math.max(18, Math.min(w - 18, r.left + r.width / 2 - left));
    // Höhe der Blase grob nach Textlänge (etwa 40 Zeichen je Zeile): unten nur, wenn sie dort ganz hinpasst,
    // sonst auf die Seite mit mehr Platz
    const estH = (70 + Math.ceil(step.text.length / 40) * 21) * k;
    const below = r.bottom + pad + 12 + estH < vh || (r.top - pad - 12 - estH < 0 && vh - r.bottom > r.top);
    style = below ? `left:${left / k}px;top:${(r.bottom + pad + 12) / k}px;width:${w / k}px` : `left:${left / k}px;bottom:${(vh - r.top + pad + 12) / k}px;width:${w / k}px`;
    arrow = `<i class="coach-arrow ${below ? 'up' : 'down'}" style="left:${ax / k}px"></i>`;
  } else {
    style = `left:${(vw - w) / 2 / k}px;top:${Math.max(80, vh / 2 - 110) / k}px;width:${w / k}px`;
  }
  const buttons = `<div class="coach-actions"><button class="linkish" ${act('coach-off')}>Hilfe ausblenden</button>${step.next ? `<button class="btn small primary" ${act('coach-next', { id: step.id })}>Weiter</button>` : ''}</div>`;
  const html = `${ring}<div class="coach-bubble" role="note" style="${style}">${arrow}<p>${esc(step.text)}</p>${buttons}</div>`;
  if (host.innerHTML !== html) host.innerHTML = html;
  host.hidden = false;
}
