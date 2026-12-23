// Aufgaben je Schiff im Schweren Gefecht: zwei Karten mit Aufgabe, Belohnung und Knopf zum Losfliegen. Steht im Flugbuch
// und auf der Seite des Schweren Gefechts; die Wahl der Fähigkeit steht im Gefechtshangar.
import { questDone, questsOf, specialsOf, type Quest } from '../minigames/duelQuests';
import { duelGear } from '../minigames/duelGear';
import { DUEL_SHIPS, DUEL_SHIP_IDS, SPECIAL, type DuelShipId, type Special } from '../minigames/duelShip';
import { FOES } from '../minigames/duelFoe';
import { trickSvg } from '../minigames/duelTrickView';
import { esc } from './dom';
import { icon } from './icons';

const up = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
function card(q: Quest): string {
  const day = questDone(q.id), X = SPECIAL[q.gives], on = duelGear(q.ship).special === q.gives;
  return `<div class="dq ${day ? 'done' : ''}" style="--c:${X.color}"><i class="dq-ic">${trickSvg(q.gives)}</i><div class="dq-txt"><small>${day ? 'Geschafft' : `Aufgabe · ab Stufe ${q.min}`}</small><b>${esc(q.title)}</b>${day ? '' : `<p>${esc(q.task)}</p>`}
    <p class="dq-win"><em>${day ? '' : 'Belohnung: '}${esc(X.name)}.</em> ${esc(up(X.text))}.</p>
    <button class="btn small" ${day ? `data-act="dq-use" data-ship="${q.ship}" data-id="${on ? DUEL_SHIPS[q.ship].special : q.gives}"` : `data-act="dq-fly" data-id="${q.id}"`}>${day ? (on ? `${icon('check', 14)}Eingebaut` : 'Einbauen') : `${icon('play', 14)}Gegen ${esc(FOES[q.foe].name)} fliegen`}</button></div></div>`;
}
export const hasQuests = (id: string): id is DuelShipId => (DUEL_SHIP_IDS as string[]).includes(id);
export function questsHtml(ship: DuelShipId): string {
  const Q = questsOf(ship), n = Q.filter((k) => questDone(k.id)).length;
  return `<div class="section"><h3>Aufgaben für ${esc(DUEL_SHIPS[ship].name)} · ${n} von ${Q.length}</h3><div class="dq-list">${Q.map(card).join('')}</div>${n < Q.length ? '<p class="small muted" style="margin:8px 0 0">Eine Aufgabe zählt nur, wenn kein Beuteschiff mit dir fliegt. Sie zählt im Simulator, in der Jagd und auf der Karte.</p>' : ''}</div>`;
}
/** Karten für die Schublade im Gefechtshangar: eigene Fähigkeit und die beiden der Aufgaben */
export function specialCards(ship: DuelShipId): string {
  const have = specialsOf(ship), cur = duelGear(ship).special ?? DUEL_SHIPS[ship].special;
  const one = (id: Special, q?: Quest) => { const X = SPECIAL[id], ok = have.includes(id); return `<button class="hgr-card dh-card dq-card ${id === cur ? 'on' : ''} ${ok ? '' : 'locked'}" style="--c:${X.color}" ${ok ? `data-act="duel-gear" data-slot="special" data-id="${id}"` : 'disabled'} aria-pressed="${id === cur}">${id === cur ? '<span class="hgr-badge">Eingebaut</span>' : ''}<span class="hgr-art">${trickSvg(id)}</span><span class="hgr-nm">${esc(X.name)}</span><span class="dh-text">${ok ? esc(up(X.text)) + '.' : `${icon('lock', 12)} ${esc(q!.task)} Ab Stufe ${q!.min}.`}</span></button>`; };
  return `<div class="hgr-cards" data-key="cards-special">${one(DUEL_SHIPS[ship].special)}${questsOf(ship).map((q) => one(q.gives, q)).join('')}</div>`;
}
