// Rechnen, ohne dass das Bild stockt: Alles Aufwendige läuft in kleinen Stücken. Im Hintergrund höchstens ein paar
// Millisekunden je Bild und gar nicht, solange der Spieler dreht oder zoomt; wartet der Spieler, in größeren Stücken.

const LEISE = 4, EILIG = 12, HOECHSTENS = 80;
/** an: Der Spieler wartet gerade auf etwas. stoert: Hintergrundarbeit muss jetzt pausieren */
export const eile = { an: true, stoert: (): boolean => false };
/** Zeitstücke richten sich nach der Zeit, die der Browser dazwischen für ein Bild braucht: im Hintergrund höchstens ein Viertel davon, sonst gut die Hälfte */
let leise = LEISE, eilig = EILIG;
let seit = performance.now(), naechste: Promise<void> | null = null, zuletzt = -1e9;

export const pause = (ms = 0) => new Promise<void>((f) => { setTimeout(f, ms); });
/** Zeitstück aufgebraucht? Dann „await luft()“ */
export const voll = (): boolean => performance.now() - seit > (eile.an ? eilig : leise);
/** vor Kurzem im Hintergrund gerechnet: So lange sagt die Bildzeit nichts über das Gerät */
export const arbeitet = (): boolean => performance.now() - zuletzt < 400;

/** Den Browser zeichnen lassen und danach weiterrechnen */
export function luft(): Promise<void> {
  const ab = (zuletzt = performance.now());
  return (naechste ??= new Promise((f) => {
    const los = () => { if (!eile.an && eile.stoert()) { warte(); return; } naechste = null; seit = zuletzt = performance.now(); const bild = Math.min(seit - ab, 500); eilig = Math.min(HOECHSTENS, Math.max(EILIG, bild * 0.6)); leise = Math.min(HOECHSTENS, Math.max(LEISE, bild * 0.24)); f(); };
    const warte = () => { if (eile.an || typeof document === 'undefined' || document.hidden) setTimeout(los, 0); else requestAnimationFrame(() => setTimeout(los, 0)); };
    warte();
  }));
}
