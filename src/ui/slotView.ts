// Seite „Mehr → Spielstand“: oben das laufende Spiel mit Bild (statt des üblichen Kopfbilds), darunter die anderen Spiele, neues Spiel und Laden aus einer
// Datei. Dazu die Fenster: ein Spiel (weiterspielen, umbenennen, Datei, löschen), neues Spiel, gefundene Datei, Auswahl am Start.
import type { SlotMeta, Slot } from './slots';
import type { UIState } from './uistate';
import { esc } from './dom';
import { fmtCr, whenText } from './format';
import { icon } from './icons';
import leer from '../assets/menu/spielstand-tresor.jpg';

const act = (a: string, data: Record<string, string | number> = {}): string => `data-act="${a}"` + Object.entries(data).map(([k, v]) => ` data-${k}="${esc(String(v))}"`).join('');

export type SlotModal =
  | { type: 'slots' }
  | { type: 'slot'; id: string; note?: string }
  | { type: 'slotNew'; name: string }
  | { type: 'slotFound'; slot: Slot };

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
const line = (s: SlotMeta): string => `Tag ${s.info.day} · ${fmtCr(s.info.credits)} · Kapitel ${s.info.chapter}`;
const fleet = (s: SlotMeta): string => `${count(s.info.stations, 'Station', 'Stationen')} · ${count(s.info.ships, 'Schiff', 'Schiffe')}`;
const pic = (s: SlotMeta): string => `background-image:url('${s.pic ?? leer}')`;

function hero(s: SlotMeta, badge: string): string {
  return `<div class="slot-hero" style="${pic(s)}">${badge ? `<span class="slot-badge">${esc(badge)}</span>` : ''}<div class="slot-txt"><b>${esc(s.name)}</b><span>${esc(line(s))}</span><small>${esc(fleet(s))}</small></div></div>`;
}
function slotRow(s: SlotMeta, action: string): string {
  return `<div class="row tap slot-row" ${act(action, { id: s.id })} data-key="slot-${esc(s.id)}"><span class="slot-pic" style="${pic(s)}"></span><div class="grow"><div class="title">${esc(s.name)}</div><div class="sub wrap">${esc(line(s))}</div><div class="sub wrap">zuletzt gespielt ${esc(whenText(s.saved))}</div></div>${icon('chev', 20, 'chev')}</div>`;
}
const fileBtn = (cls: string, label: string): string => `<label class="btn ${cls}">${icon('down', 18)}${label}<input type="file" accept=".json,.txt,application/json,text/plain" data-change="slot-file" hidden></label>`;

/** Abschnitte der Seite „Spielstand“ (ohne Kopfbild) */
export function slotPage(ui: UIState): string {
  const all = ui.slots, cur = all?.find((s) => s.id === ui.slot?.id), rest = all?.filter((s) => s !== cur) ?? [];
  const link = (ic: string, title: string, sub: string, a: string): string => `<div class="row tap" ${act(a)}>${icon(ic, 20)}<div class="grow"><div class="title" style="font-weight:500">${title}</div><div class="sub wrap">${sub}</div></div>${icon('chev', 20, 'chev')}</div>`;
  if (ui.slotsOff) return `
    <div class="section"><div class="box" style="padding:14px"><p class="small" style="margin:0">Dieser Browser erlaubt dem Spiel nur einen einzigen Spielstand (zum Beispiel in einem privaten Fenster). Sichere ihn als Datei, bevor du neu beginnst.</p></div>
      <div class="slot-btns"><button class="btn primary" ${act('slot-file', { id: '' })}>${icon('save', 18)}Datei sichern</button>${fileBtn('', 'Datei laden')}</div>
      <div class="slot-btns"><button class="btn danger" ${act('ask-newgame')}>Neues Spiel</button></div></div>`;
  return `
    <div class="section"><h3>Dein Spiel</h3>
      ${cur ? `<button class="slot-card" ${act('slot-open', { id: cur.id })}>${hero(cur, 'Läuft gerade')}</button>` : '<div class="slot-hero wait"></div>'}
      <p class="small muted slot-auto">${icon(ui.saveBad ? 'warn' : 'check', 16, ui.saveBad ? 'warn-text' : 'good')}${esc(ui.saveStatus || 'Speichert beim Spielen von selbst.')}</p>
      <div class="slot-btns"><button class="btn primary" ${act('slot-file', { id: cur?.id ?? '' })}>${icon('save', 18)}Datei sichern</button><button class="btn" ${act('slot-copy')}>${icon('plus', 18)}Kopie anlegen</button></div>
      ${ui.slotNote ? `<p class="small slot-note" role="status">${esc(ui.slotNote)}</p>` : ''}</div>
    <div class="section"><h3>Weitere Spielstände</h3>
      ${rest.length ? `<div class="box rows">${rest.map((s) => slotRow(s, 'slot-open')).join('')}</div>` : '<p class="small muted" style="margin:0 0 10px">Noch keine. Ein neues Spiel bekommt einen eigenen Platz, dein jetziges bleibt erhalten.</p>'}
      <div class="slot-btns"><button class="btn" ${act('ask-newgame')}>${icon('star', 18)}Neues Spiel</button>${fileBtn('', 'Datei laden')}</div></div>
    <div class="section"><h3>Falls etwas schiefgeht</h3><div class="box rows">
      ${link('clock', 'Frühere Stände', 'Alle 20 Minuten legt das Spiel eine Sicherung an. Hier gehst du zu einer zurück.', 'backups')}
      ${link('box', 'Spielstand als Text', 'Kopieren und einfügen, falls Dateien auf deinem Gerät nicht gehen', 'export')}</div></div>`;
}

type Shell = (title: string, body: string, foot: string) => string;
export function slotModal(m: SlotModal, ui: UIState, shell: Shell): string {
  const close = (label: string): string => `<button class="btn" ${act('modal-close')}>${label}</button>`;
  switch (m.type) {
    case 'slots': return shell('Deine Spielstände', ui.slots?.length ? `<div class="box rows">${ui.slots.map((s) => slotRow(s, 'slot-play')).join('')}</div>` : '<p class="small muted">Lade …</p>', `${close('Zurück')}${fileBtn('', 'Datei laden')}`);
    case 'slot': {
      const s = ui.slots?.find((x) => x.id === m.id);
      if (!s) return '';
      const on = s.id === ui.slot?.id;
      return shell(s.name, `${hero(s, on ? 'Läuft gerade' : '')}
        <label class="field slot-name"><span class="small muted">Name</span><input class="input" type="text" maxlength="40" value="${esc(s.name)}" data-change="slot-name" data-id="${esc(s.id)}" autocomplete="off"></label>
        <div class="slot-btns"><button class="btn" ${act('slot-file', { id: s.id })}>${icon('save', 18)}Datei sichern</button>${on ? `<button class="btn" ${act('slot-copy')}>${icon('plus', 18)}Kopie anlegen</button>` : `<button class="btn danger" ${act('slot-ask-drop', { id: s.id })}>${icon('trash', 18)}Löschen</button>`}</div>
        ${m.note ? `<p class="small slot-note" role="status">${esc(m.note)}</p>` : ''}
        ${on ? '' : `<p class="small muted">Beim Wechseln wird dein jetziges Spiel${ui.slot ? ` „${esc(ui.slot.name)}“` : ''} gespeichert. Du kannst jederzeit zurück.</p>`}`,
      on ? close('Schließen') : `${close('Abbrechen')}<button class="btn primary" ${act('slot-play', { id: s.id })}>${icon('play', 18)}Weiterspielen</button>`);
    }
    case 'slotNew': return shell('Neues Spiel', `<p class="lead">Du fängst ganz von vorn an, mit der Nachtwache über der Zhin-Werft.</p>
        <label class="field slot-name"><span class="small muted">Name des neuen Spiels</span><input class="input" id="slotName" type="text" maxlength="40" value="${esc(m.name)}" autocomplete="off"></label>
        <p class="small muted">Dein jetziges Spiel${ui.slot ? ` „${esc(ui.slot.name)}“` : ''} bleibt unter „Mehr → Spielstand“ erhalten. Auch Modteile, Rekorde und Flugbuch beginnen im neuen Spiel bei null. Ton, Steuerung und Anzeige bleiben, wie du sie eingestellt hast.</p>`,
    `${close('Abbrechen')}<button class="btn primary" ${act('slot-new')}>Neu beginnen</button>`);
    case 'slotFound': return shell('Spielstand gefunden', `${hero(m.slot, '')}<p class="small muted" style="margin-top:12px">Gesichert ${esc(whenText(m.slot.saved))}. Das Spiel kommt als eigener Spielstand dazu, nichts wird ersetzt.</p>`,
      ui.fresh ? `${close('Abbrechen')}<button class="btn primary" ${act('slot-add', { play: 1 })}>${icon('play', 18)}Weiterspielen</button>` : `<button class="btn" ${act('slot-add')}>Nur hinzufügen</button><button class="btn primary" ${act('slot-add', { play: 1 })}>${icon('play', 18)}Spielen</button>`);
  }
}

/** Zeile im Willkommensdialog: zurück zu einem vorhandenen Spiel */
export function slotWelcome(ui: UIState): string {
  const s = ui.slots?.[0];
  if (!s) return '';
  return `<div class="box rows wl-restore">${slotRow(s, 'slot-play')}${ui.slots!.length > 1 ? `<div class="row tap" ${act('slots')}>${icon('save', 20)}<div class="grow"><div class="title" style="font-weight:500">Alle Spielstände (${ui.slots!.length})</div></div>${icon('chev', 20, 'chev')}</div>` : ''}</div>`;
}
