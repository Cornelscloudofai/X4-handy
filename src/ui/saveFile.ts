// Speicherdatei auf das Gerät legen. Im Browser und in der App ein gewöhnlicher Download. Eingebettet im Claude-Artifact sind
// Downloads gesperrt; dort geht es über die Freigabe „downloads“ des Artifacts (Claude fragt vor dem Speichern nach).

interface Downloads { save(o: { filename: string; data: Blob }): Promise<unknown> }
interface ClaudePage { use(name: 'downloads'): Promise<Downloads | null> }

const isTop = (): boolean => { try { return window.self === window.top; } catch { return false; } };
let api: Promise<Downloads | null> | null = null;
/** beim Start aufrufen: Die Verbindung zur Freigabe braucht einen Moment und soll beim ersten Tippen schon stehen */
export function initSaveFile(): void {
  if (isTop()) return;
  const c = (window as unknown as { claude?: Partial<ClaudePage> }).claude;
  if (typeof c?.use === 'function') api = c.use('downloads').catch(() => null);
}

export type SaveResult = 'ok' | 'abgelehnt' | 'geht-nicht';

export async function saveFile(name: string, text: string): Promise<SaveResult> {
  const data = new Blob([text], { type: 'application/json' });
  if (!isTop()) {
    const d = api && (await Promise.race([api, new Promise<null>((ok) => setTimeout(() => ok(null), 8000))]));
    if (!d) return 'geht-nicht';
    try { await d.save({ filename: name, data }); return 'ok'; } catch (e) { return (e as { code?: string } | null)?.code === 'declined' || /declin/i.test(String((e as Error)?.message)) ? 'abgelehnt' : 'geht-nicht'; }
  }
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 20e3);
    return 'ok';
  } catch { return 'geht-nicht'; }
}
