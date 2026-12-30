// Zeichnet einen Sektor: Sechseck, Felder, Tore, Stationen, Schiffe, Routen.
import { ladeStand } from '../engine/fleet';
import { antriebStand, reiseAnteil, type Fliegend } from '../engine/flug';
import { drawBelow, hideBelow } from '../minigames/bgGL';
import { hudScale } from '../ui/hudScale';
import { MODULE_MAP } from '../data/modules';
import { FACTIONS, NPC_MAP, SECTOR_MAP, SECTOR_RADIUS, gatesOf, hexCorners } from '../data/sectors';
import { quadrantCovered } from '../engine/intel';
import { SHIP_MAP } from '../data/ships';
import { WARES } from '../data/wares';
import { endOf, sectorFlows, segIn, type FlowSeg } from '../engine/flows';
import { fieldById } from '../engine/logistics';
import { buildProgress, storageCap, usedVolume } from '../engine/economy';
import type { GameState, ModuleDef, NpcStationDef, Ship, Station } from '../engine/types';
import { hashStr } from '../engine/util';
import { FOE_NAME, hostilesIn, type Foe, type Hostile } from '../engine/hostiles';
import { bigDoing, bigName, TOLL } from '../engine/heavy';
import { FOES } from '../minigames/duelFoe';
import { FIGHT_R, aliveOf, hostileHp, wrecksOf } from '../engine/battle';
import { HOLD_FILL } from './camera';
import type { Selection, UIState } from '../ui/uistate';
import type { Camera } from './camera';
import { fmtCr } from '../ui/format';
import { Effects } from './effects';
import { drawMiningRock, drawRockDetail, drawRockField } from './fields';
import { drawWareGlyph } from './glyphs';
import { ensurePlaced, layoutReach, plannedPlaces, productionKind, stationStyle, tubeCurve } from './stationLayout';
import { SIGNAL_NAME, signaleIn } from '../engine/signale';
import { sectorImageId, sectorLayers } from './bgImages';
import { drawScene, hasScene } from './sceneBg';
import { paintSun, nebulaLayer, sectorTheme, starParams } from './sectorTheme';
import { backgroundSprite, fieldSprite, hexToRgb, isGas, rgba } from './sprites';
import { litEnabled, litFrame, litSprite, type SunLight } from './litBake';
import { enemySprite, mapShipSprite, moduleSprite, stationCoreSprite } from './shipArt';

const C = {
  teal: '#3fe0c5',
  tealDim: 'rgba(63,224,197,0.35)',
  amber: '#ffb547',
  red: '#ff5c6c',
  text: '#e4f3f0',
  muted: '#8aa5ab',
  miner: '#ffc45e',
  trader: '#5ff0d8',
  fighter: '#ff7a66',
  tug: '#ffa04d',
  npc: '#9fb4c8',
};

/** Streifen der Familien und freie Händler */
const STREIFE = '#8fbcff', HANDEL = '#e6cf9a';
export const NPC_COLOR: Record<string, string> = { wharf: '#ffb547', defence: '#ff7a6b', factory: '#6fb6ff', habitat: '#8fe08a' };

const FONT = '"Chakra Petch", "Barlow", system-ui, sans-serif';

const SECTOR_TINT: Record<string, [string, string]> = {
  zhin: ['#1f5f8a', '#0e6f66'],
  tkr: ['#7a4a22', '#3b3f6d'],
  cascade: ['#1d6f9c', '#35a07f'],
  ravine: ['#5b2c6f', '#2b3f66'],
  rhy: ['#8a2f2f', '#4a2d5e'],
  hoa: ['#2a5e7a', '#2f7a5a'],
  zyarth: ['#7a2f4a', '#8a5a22'],
};

/** Nebelebene ist größer als der Bildschirm (Spielraum für Parallaxe) */
const NEBULA_PAD = 1.35;

interface Float { sector: string; x: number; z: number; value: number; life: number; row: number }
/**
 * Beschriftung: minRel = Zoomstufe (relativ zur Gesamtansicht), ab der sie erscheint – verschoben durch den
 * Regler „Beschriftung“. force = immer zeigen (ausgewählt).
 */
/** Farben der Gegner: Piraten rot, Xenon karminrot, Kha’ak violett */
const FOE_COLOR: Record<Foe, string> = { pirates: '#ff5a46', xenon: '#ff3d6e', khaak: '#c58cff', heg: '#8fb8ff' };

interface QLabel { text: string; x: number; ys: number[]; size: number; color: string; weight: number; prio: number; minRel: number; force?: boolean; sub?: { text: string; color: string } }

/** Ab welcher Zoomstufe (relativ zur Gesamtansicht) Beschriftungen bei mittlerer Einstellung erscheinen */
const LABEL_AT = { station: 0.8, trade: 0.8, gate: 1.4, npc: 1.8, field: 1.8, amount: 1.25 };
interface Trail { pts: { x: number; z: number }[]; acc: number; sector: string }

/** Licht des Reiseantriebs */
const ANTRIEB = '#7fdcff';

export class SectorRenderer {
  private bg: HTMLCanvasElement | null = null;
  private bgKey = '';
  private nebula: HTMLCanvasElement | null = null;
  private comp: HTMLCanvasElement | null = null;
  private imgBase: HTMLCanvasElement | null = null;
  private imgStars: HTMLCanvasElement | null = null;
  private imgKey = '';
  private flowCache: { sector: string; state: GameState | null; at: number; flows: FlowSeg[] } = { sector: '', state: null, at: 0, flows: [] };
  private compKey = '';
  private floats: Float[] = [];
  private trails = new Map<string, Trail>();
  /** Zoom der Karte (Bildpunkte je Kilometer) – Schiffsbilder wachsen damit im gleichen Maß */
  private lastZoom = 1;
  private stars: { x: number; y: number; s: number; a: number }[] = [];
  private labels: QLabel[] = [];
  private obstacles: { x: number; y: number; w: number; h: number }[] = [];
  /** Problemsymbole der letzten Zeichnung (für Treffer beim Antippen) */
  private markers: { x: number; y: number; r: number; station: string; tab: string }[] = [];
  private density = 50;
  /** Letzter bekannter Sektor je Schiff und sichtbare NPC-Schiffe – für Sprungblitze an den Toren */
  private shipSector = new Map<string, string>();
  private npcSeen = new Map<string, { sector: string; x: number; z: number }>();
  private jumpsReady = false;
  private fx = new Effects();

  constructor() {
    for (let i = 0; i < 140; i++) this.stars.push({ x: Math.random(), y: Math.random(), s: Math.random() < 0.15 ? 1.6 : 1, a: 0.2 + Math.random() * 0.5 });
  }

  /**
   * Betrag über einem Ort einblenden. Mehrere Käufe bzw. Verkäufe an derselben Stelle werden zusammengezählt
   * (je eine Zeile für Einnahmen und Ausgaben) – statt einer ganzen Zahlenkolonne.
   */
  addFloat(sector: string, x: number, z: number, value: number): void {
    const same = this.floats.find((f) => f.sector === sector && f.life > 0.35 && Math.sign(f.value) === Math.sign(value) && Math.hypot(f.x - x, f.z - z) < 8);
    if (same) {
      same.value += value;
      same.life = 1;
      return;
    }
    if (this.floats.length > 30) this.floats.shift();
    const other = this.floats.some((f) => f.sector === sector && f.life > 0.35 && Math.hypot(f.x - x, f.z - z) < 8);
    this.floats.push({ sector, x, z, value, life: 1, row: other ? 1 : 0 });
  }


  /**
   * Sternenhimmel, Nebel und Sonne (auch für die Galaxiekarte). Jeder Sektor hat seinen Charakter: Gas-Sektoren
   * liegen in farbigen Gasschleiern, Gesteins-Sektoren hinter Staubbändern, die Sonne leuchtet nach Sonnenlicht.
   * Nebel und Sterne verschieben sich beim Bewegen leicht gegeneinander (ferne Ebenen).
   */
  drawBackdrop(ctx: CanvasRenderingContext2D, cam: Camera, sectorId: string, now: number, mode: 'image' | 'procedural' = 'procedural', extra?: (g: CanvasRenderingContext2D) => void): void {
    // auf einer WebGL-Ebene unter der Karte (bildschirmfüllende Bilder, Verläufe, Gasschleier auf der Grafikkarte);
    // ohne WebGL 2 hier in 2D
    if (drawBelow(ctx, (rec) => { this.paintBackdrop(rec, cam, sectorId, now, mode, true); extra?.(rec); })) return;
    hideBelow(ctx.canvas);
    this.paintBackdrop(ctx, cam, sectorId, now, mode, false);
    extra?.(ctx);
  }

  private paintBackdrop(ctx: CanvasRenderingContext2D, cam: Camera, sectorId: string, now: number, mode: 'image' | 'procedural', gl: boolean): void {
    const W = cam.w, H = cam.h;
    // Bild-Hintergrund in zwei Ebenen: das Bild füllt den Bildschirm (ohne Verzerrung); beim Verschieben gleitet
    // es leicht mit, eine eigene Ebene feiner Sterne etwa doppelt so weit – so entsteht Tiefe (das Bild liegt nur einmal).
    // Mehrschichtige Szene (eigene Ebenen und Effekte), wenn der Sektor eine hat und sein eigenes Bild gewählt ist
    if (mode === 'image' && hasScene(sectorId) && sectorImageId(sectorId) === sectorId) {
      const limit = SECTOR_RADIUS * 1.1;
      const fx = Math.max(-1, Math.min(1, cam.x / limit)), fz = Math.max(-1, Math.min(1, cam.z / limit));
      drawScene(ctx, sectorId, W, H, fx, fz, now / 1000);
      return;
    }
    const lay = mode === 'image' ? sectorLayers(sectorId) : undefined;
    if (lay === null) {
      // Bild lädt noch: dunkler Grund statt kurz aufblitzendem erzeugtem Himmel
      ctx.fillStyle = '#03060c';
      ctx.fillRect(0, 0, W, H);
      return;
    }
    if (lay && gl) {
      // Grafikkarte: Originalbilder direkt (Mipmaps sorgen für saubere Verkleinerung), kein Vorrechnen
      const k = Math.max(W / lay.w, H / lay.h) * 1.14, iw = lay.w * k, ih = lay.h * k;
      const limit = SECTOR_RADIUS * 1.1;
      const fx = Math.max(-1, Math.min(1, cam.x / limit)), fz = Math.max(-1, Math.min(1, cam.z / limit));
      const layer = (c: HTMLCanvasElement, depth: number) => ctx.drawImage(c, (W - iw) / 2 - fx * (iw - W) * 0.5 * depth, (H - ih) / 2 - fz * (ih - H) * 0.5 * depth, iw, ih);
      ctx.fillStyle = '#03060c';
      ctx.fillRect(0, 0, W, H);
      layer(lay.base, 0.55);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      layer(lay.stars, 1.15);
      ctx.restore();
      return;
    }
    if (lay) {
      // Einmal passend in Geräteauflösung vorrechnen, danach nur noch verschieben (kein Skalieren je Bild)
      const res = Math.max(1, Math.min(3, ctx.getTransform().a || 1));
      const ikey = `${lay.id}:${Math.round(W)}x${Math.round(H)}@${res}`;
      if (ikey !== this.imgKey || !this.imgBase || !this.imgStars) {
        const k = Math.max(W / lay.w, H / lay.h) * 1.14;
        const make = (src: HTMLCanvasElement) => {
          const c = document.createElement('canvas');
          c.width = Math.round(lay.w * k * res);
          c.height = Math.round(lay.h * k * res);
          const g = c.getContext('2d')!;
          g.imageSmoothingQuality = 'high';
          g.drawImage(src, 0, 0, c.width, c.height);
          return c;
        };
        this.imgBase = make(lay.base);
        this.imgStars = make(lay.stars);
        this.imgKey = ikey;
      }
      const iw = this.imgBase.width / res, ih = this.imgBase.height / res;
      const limit = SECTOR_RADIUS * 1.1;
      const fx = Math.max(-1, Math.min(1, cam.x / limit)), fz = Math.max(-1, Math.min(1, cam.z / limit));
      const snap = (v: number) => Math.round(v * res) / res;
      const layer = (c: HTMLCanvasElement, depth: number) => {
        const x = snap((W - iw) / 2 - fx * (iw - W) * 0.5 * depth), y = snap((H - ih) / 2 - fz * (ih - H) * 0.5 * depth);
        ctx.drawImage(c, x, y, iw, ih);
      };
      ctx.fillStyle = '#03060c';
      ctx.fillRect(0, 0, W, H);
      layer(this.imgBase, 0.55);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      layer(this.imgStars, 1.15);
      ctx.restore();
      return;
    }
    // Hintergrund in Geräteauflösung (höchstens doppelt) – beim Anzeigen wird kaum vergrößert, kein Pixelraster
    const res = Math.max(1, Math.min(2, ctx.getTransform().a || 1));
    const key = `${sectorId}:${Math.round(W)}x${Math.round(H)}@${res}`;
    const theme = SECTOR_MAP[sectorId] ? sectorTheme(sectorId) : null;
    if (key !== this.bgKey) {
      const glow = theme ? 0.08 : 1;
      this.bg = backgroundSprite(Math.round(W), Math.round(H), hashStr(sectorId), SECTOR_TINT[sectorId] ?? ['#1f5f8a', '#0e6f66'], glow, theme ? starParams(theme).stars : 1, res, theme ? starParams(theme).warm : 0.2);
      if (theme) {
        const bctx = this.bg.getContext('2d')!;
        bctx.setTransform(res, 0, 0, res, 0, 0);
        paintSun(bctx, Math.round(W), Math.round(H), theme);
        bctx.setTransform(1, 0, 0, 1, 0, 0);
      }
      this.nebula = theme ? nebulaLayer(Math.round(W * NEBULA_PAD), Math.round(H * NEBULA_PAD), theme, res) : null;
      this.bgKey = key;
      this.comp = null;
    }
    const limit = SECTOR_RADIUS * 1.1;
    if (this.nebula && theme && gl) {
      // Grafikkarte: Hintergrund und Nebel getrennt übereinander, stufenlos verschoben (kein Zusammensetzen nötig)
      const px = Math.max(-1, Math.min(1, cam.x / limit)) * W * 0.12, py = Math.max(-1, Math.min(1, cam.z / limit)) * H * 0.08;
      ctx.drawImage(this.bg!, 0, 0, W, H);
      const nw = this.nebula.width / res, nh = this.nebula.height / res;
      ctx.drawImage(this.nebula, (W - nw) / 2 - px, (H - nh) / 2 - py, nw, nh);
    } else if (this.nebula && theme) {
      // Ferne Ebene: verschiebt sich um bis zu 12 % der Bildbreite. Hintergrund und Nebel werden zu einem Bild
      // zusammengesetzt – neu nur, wenn sich die Verschiebung um ein Pixel ändert (im Stillstand ein einziges Bild).
      const px = Math.round(Math.max(-1, Math.min(1, cam.x / limit)) * W * 0.12 * res), py = Math.round(Math.max(-1, Math.min(1, cam.z / limit)) * H * 0.08 * res);
      const ck = `${key}:${px}:${py}`;
      if (ck !== this.compKey || !this.comp) {
        if (!this.comp || this.comp.width !== this.bg!.width || this.comp.height !== this.bg!.height) {
          this.comp = document.createElement('canvas');
          this.comp.width = this.bg!.width;
          this.comp.height = this.bg!.height;
        }
        const c = this.comp.getContext('2d')!;
        c.drawImage(this.bg!, 0, 0);
        c.drawImage(this.nebula, Math.round((this.comp.width - this.nebula.width) / 2) - px, Math.round((this.comp.height - this.nebula.height) / 2) - py);
        this.compKey = ck;
      }
      ctx.drawImage(this.comp, 0, 0, W, H);
    } else ctx.drawImage(this.bg!, 0, 0, W, H);
    ctx.fillStyle = '#cfe9ff';
    for (const st of this.stars) {
      const px = (((st.x * W - cam.x * cam.zoom * 0.08) % W) + W) % W;
      const py = (((st.y * H - cam.z * cam.zoom * 0.08) % H) + H) % H;
      ctx.globalAlpha = st.a * (0.7 + 0.3 * Math.sin(now / 900 + st.x * 40));
      ctx.fillRect(px, py, st.s, st.s);
    }
    ctx.globalAlpha = 1;
  }

  /** Gasfelder als driftende, atmende Schleier in zwei Ebenen (mit dem Hintergrund, unter Sechseck und Aufklärung) */
  private paintGas(ctx: CanvasRenderingContext2D, cam: Camera, ui: UIState, now: number, motion: boolean, rel: number): void {
    const W = cam.w, H = cam.h, t = motion ? now : 0, parallax = Math.min(0.45, 0.15 + 0.08 * rel);
    for (const f of SECTOR_MAP[ui.sector].fields) {
      if (!isGas(f.ware)) continue;
      const [sx, sy] = cam.toScreen(f.x, f.z);
      const rad = f.r * cam.zoom;
      if (sx + rad * 1.4 < 0 || sx - rad * 1.4 > W || sy + rad * 1.4 < 0 || sy - rad * 1.4 > H) continue;
      const size = rad * 2 * 1.3, sel = ui.selection?.kind === 'field' && ui.selection.id === f.id;
      for (const layer of [0, 1]) {
        const spr = fieldSprite(f.id, f.ware, hashStr(f.id), layer);
        const depth = layer ? 1.1 : 0.9;
        const ox = (sx - W / 2) * (depth - 1) * parallax, oy = (sy - H / 2) * (depth - 1) * parallax;
        const breathe = 1 + (layer ? 0.05 : 0.03) * Math.sin(t / (layer ? 9000 : 13000) + layer * 2);
        ctx.save();
        ctx.translate(sx + ox, sy + oy);
        ctx.rotate((layer ? -1 : 1) * t / (layer ? 160000 : 240000));
        ctx.scale(breathe * depth, depth / breathe);
        ctx.globalAlpha = (sel ? 1 : 0.9) * (layer ? 0.8 : 1);
        ctx.drawImage(spr, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
    }
  }

  /**
   * Sonnenlicht: Bilder von Stationen und Schiffen werden ab hier gegen ihre vorberechnete, beleuchtete Fassung getauscht
   * (Lichtrichtung aus Lage der Sonne und Drehung des Bilds). Kein Zusatzaufwand je Bild außer dem Nachschlagen
   */
  private litZoom = 0;
  private litZoomAt = 0;
  private beginLit(ctx: CanvasRenderingContext2D, cam: Camera, sectorId: string): () => void {
    if (!litEnabled()) return () => {};
    // neu gerechnet wird erst, wenn der Zoom eine Viertelsekunde stillsteht
    const tNow = performance.now();
    if (Math.abs(cam.zoom - this.litZoom) > cam.zoom * 0.002) { this.litZoom = cam.zoom; this.litZoomAt = tNow; }
    litFrame(tNow - this.litZoomAt > 250);
    const theme = SECTOR_MAP[sectorId] ? sectorTheme(sectorId) : null;
    const ang = theme?.sunAngle ?? -2.4;
    const [r, g, b] = hexToRgb(theme?.sunColor ?? '#e8f0ff');
    const k = Math.max(0.55, Math.min(1.35, 0.55 + 0.45 * (theme?.sun ?? 1)));
    const sun: SunLight = { color: [r / 255, g / 255, b / 255], k, key: `${theme?.sunColor ?? 'w'}:${k.toFixed(2)}` };
    const dpr = ctx.getTransform().a || 1;
    const sx0 = (cam.w / 2 + Math.cos(ang) * cam.w * 0.6) * dpr, sy0 = (cam.h / 2 + Math.sin(ang) * cam.h * 0.5) * dpr;
    const orig = ctx.drawImage, self = ctx as unknown as { drawImage: (...a: unknown[]) => void };
    self.drawImage = (...a: unknown[]) => {
      const img = a[0];
      if (a.length === 5 && ctx.globalCompositeOperation === 'source-over' && (img instanceof HTMLCanvasElement || img instanceof HTMLImageElement)) {
        const w0 = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
        if (w0 >= 96) {
          const t = ctx.getTransform(), x = (a[1] as number) + (a[3] as number) / 2, y = (a[2] as number) + (a[4] as number) / 2;
          const dx = sx0 - (t.a * x + t.c * y + t.e), dy = sy0 - (t.b * x + t.d * y + t.f);
          const det = t.a * t.d - t.b * t.c || 1;
          const px = Math.max(Math.abs(a[3] as number), Math.abs(a[4] as number)) * Math.sqrt(Math.abs(det));
          a[0] = litSprite(img, Math.atan2((-t.b * dx + t.a * dy) / det, (t.d * dx - t.c * dy) / det), sun, px);
        }
      }
      (orig as (...a: unknown[]) => void).apply(ctx, a);
    };
    return () => { delete (self as { drawImage?: unknown }).drawImage; };
  }

  private cine = false;
  /** Mindestlänge des Schiffsbilds (Kinoansicht, verfolgtes Schiff) */
  private heroL = 0;
  draw(ctx: CanvasRenderingContext2D, state: GameState, ui: UIState, cam: Camera, now: number, dt: number): void {
    this.cine = !!ui.cine;
    const sec = SECTOR_MAP[ui.sector];
    const W = cam.w, H = cam.h;
    const motion = !ui.reducedMotion;
    this.fx.enabled = motion;
    this.fx.update(dt);
    const s = cam.iconScale();
    const rel = cam.zoom / (cam.fitZoom || 1);
    this.lastZoom = cam.zoom;
    this.drawBackdrop(ctx, cam, ui.sector, now, ui.bgMode, (g) => this.paintGas(g, cam, ui, now, motion, rel));
    this.labels = [];
    this.obstacles = [];
    this.markers = [];
    this.density = ui.labelDensity;

    if (!ui.cine) {
      this.drawHex(ctx, cam, sec.faction === 'zya' ? '#ff8a5c' : C.amber, state.sectors.includes(ui.sector), s);
      if (state.start) this.drawIntel(ctx, cam, state, ui.sector);
    }

    // Felder: Gas als driftender Schleier, Gestein als Brockenwolke
    for (const f of sec.fields) {
      const [sx, sy] = cam.toScreen(f.x, f.z);
      const rad = f.r * cam.zoom;
      if (sx + rad * 1.4 < 0 || sx - rad * 1.4 > W || sy + rad * 1.4 < 0 || sy - rad * 1.4 > H) continue;
      const color = WARES[f.ware].color;
      const sel = ui.selection?.kind === 'field' && ui.selection.id === f.id;
      if (sel) {
        const g = ctx.createRadialGradient(sx, sy, rad * 0.2, sx, sy, rad * 1.25);
        g.addColorStop(0, rgba(color, 0.18));
        g.addColorStop(1, rgba(color, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, rad * 1.25, 0, Math.PI * 2);
        ctx.fill();
      }
      // Parallaxe: beim Heranzoomen stärker – die Ebenen gleiten beim Verschieben gegeneinander
      const parallax = Math.min(0.45, 0.15 + 0.08 * rel);
      // Gasschleier zeichnet paintGas zusammen mit dem Hintergrund (auf der Grafikkarte)
      if (!isGas(f.ware)) {
        drawRockField(ctx, cam, f, hashStr(f.id), 0, sel, parallax);
        // Nah herangezoomt: kleinere Brocken bis hinunter zu Geröll (erscheinen stufenweise)
        drawRockDetail(ctx, cam, f, hashStr(f.id));
      }
      // Feldnamen erst beim Heranzoomen (Gesamtansicht bleibt ruhig)
      {
        this.labels.push({ text: WARES[f.ware].name, x: sx, ys: [sy + rad * 0.15, sy - rad * 0.55, sy + rad * 0.7], size: 12, color: rgba(color, 0.95), weight: 600, prio: 2, minRel: LABEL_AT.field, force: sel,
          sub: f.richness !== 1 && rel > 2 ? { text: `Ertrag ${Math.round(f.richness * 100)} %`, color: C.muted } : undefined });
      }
    }

    // Tore: rotierender Ring
    for (const g of gatesOf(sec.id)) {
      const [sx, sy] = cam.toScreen(g.x, g.z);
      const target = SECTOR_MAP[g.to];
      const owned = state.sectors.includes(g.to);
      const sel = ui.selection?.kind === 'gate' && ui.selection.id === g.to;
      this.drawGate(ctx, sx, sy, s, motion ? now : 0, sel);
      const ox = Math.cos(g.angle), oz = Math.sin(g.angle);
      const lx = sx - ox * 26 * s, ly = sy - oz * 22 * s;
      this.labels.push({ text: target.name, x: lx, ys: [ly, ly - 14, ly + 14], size: rel < 1.5 ? 10 : 11, color: owned ? '#ffd9a0' : C.muted, weight: 600, prio: 1, minRel: LABEL_AT.gate, force: sel });
    }

    // Handelsposten
    {
      const ts = sec.tradeStation;
      const [sx, sy] = cam.toScreen(ts.x, ts.z);
      const sel = ui.selection?.kind === 'trade';
      const r = Math.max(13 * s, Math.min(60, cam.zoom * 3.2));
      this.drawTradeStation(ctx, sx, sy, r, motion ? now : 0, FACTIONS[sec.faction].color, sel);
      const off = r + 10;
      this.labels.push({ text: ts.name, x: sx, ys: [sy + off, sy - off], size: rel < 1.5 ? 11 : 12, color: '#ffd9a0', weight: 600, prio: 3, minRel: LABEL_AT.trade, force: sel });
      this.obstacles.push({ x: sx - r, y: sy - r, w: r * 2, h: r * 2 });
    }

    // Sonnenlicht: Stationen und Schiffe werden ab hier verkleinert in eine Maske mitgezeichnet (nur Bilder)
    const litEnd = this.beginLit(ctx, cam, ui.sector);
    // NPC-Käuferstationen
    for (const n of sec.npcStations) {
      const [sx, sy] = cam.toScreen(n.x, n.z);
      const nm = cam.zoom > NEAR_ZOOM ? 6 * stationScale(cam.zoom) : 40;
      if (sx < -nm || sx > W + nm || sy < -nm || sy > H + nm) continue;
      const col = NPC_COLOR[n.kind];
      const sel = ui.selection?.kind === 'npcst' && ui.selection.id === n.id;
      // Nah herangezoomt: aus Modulbildern zusammengesetzt wie die eigenen Stationen
      const unit = stationScale(cam.zoom);
      if (cam.zoom / (cam.fitZoom || 1) >= 2.4 && unit >= 5) {
        const st = npcStation(n, state);
        const reach = stationReach(st) * unit;
        const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, reach * 1.2 + 12);
        g.addColorStop(0, rgba(col, 0.14));
        g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, reach * 1.2 + 12, 0, Math.PI * 2);
        ctx.fill();
        this.drawStationStructure(ctx, st, sx, sy, unit, now, cam, 0);
        if (sel) this.selectionRing(ctx, sx, sy, reach + 8, now, col);
        this.labels.push({ text: n.name, x: sx, ys: [sy + reach + 16, sy - reach - 16], size: 12, color: rgba(col, 0.95), weight: 600, prio: 2, minRel: LABEL_AT.npc, force: sel });
        this.obstacles.push({ x: sx - Math.min(reach, 60), y: sy - Math.min(reach, 60), w: Math.min(reach, 60) * 2, h: Math.min(reach, 60) * 2 });
        continue;
      }
      const r = Math.max(8 * s, Math.min(26, cam.zoom * 1.8));
      ctx.save();
      ctx.translate(sx, sy);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.2);
      g.addColorStop(0, rgba(col, 0.22));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(motion ? now / 14000 : 0);
      ctx.fillStyle = '#0d1822';
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.2, 1.8 * s);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (sel) this.selectionRing(ctx, sx, sy, r + 4, now, col);
      this.labels.push({ text: n.name, x: sx, ys: [sy + r + 12, sy - r - 12], size: 11, color: rgba(col, 0.95), weight: 600, prio: 2, minRel: LABEL_AT.npc, force: sel });
      this.obstacles.push({ x: sx - r, y: sy - r, w: r * 2, h: r * 2 });
    }

    // Versorgungslinien und Flugrouten
    // Kartenebenen: Warenflüsse und Handelsrouten einzeln schaltbar
    if (ui.flows && !ui.cine) this.drawFlows(ctx, state, ui, cam, now, motion);
    if (ui.routes && !ui.cine && !ui.fp) this.drawTradeRoutes(ctx, state, ui, cam, now);

    // Stationen
    for (const st of state.stations) {
      if (st.sector !== sec.id) continue;
      this.drawStation(ctx, st, cam, motion ? now : 0, ui.selection?.kind === 'station' && ui.selection.id === st.id, s, dt);
    }

    // NPC-Schiffe
    const shipS = Math.max(0.6, Math.min(1.8, s * 1.1));
    for (const n of state.npcs) {
      if (n.sector !== sec.id) continue;
      if (n.phase === 'docked') continue;
      const [sx, sy] = cam.toScreen(n.x, n.z);
      if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;
      this.trail(n.id, sec.id, n.x, n.z, dt);
      this.drawTrail(ctx, cam, n.id, n.kind === 'courier' ? C.teal : '#9fc3ff', 0.3, shipS);
      const col = n.kind === 'courier' ? C.teal : n.kind === 'traffic' ? `hsl(${n.hue},25%,70%)` : C.npc;
      this.drawShipGlyph(ctx, sx, sy, n.heading, 3.4 * shipS, col, false);
    }

    if (state.fluss) this.drawVerkehr(ctx, state, ui, cam, now, dt, shipS, motion);

    // Eigene Schiffe
    const selShip = ui.selection?.kind === 'ship' ? ui.selection.id : '';
    for (const sh of state.ships) {
      if (sh.sector !== sec.id) continue;
      const cls = SHIP_MAP[sh.cls];
      const docked = sh.phase === 'docking' || sh.phase === 'unloading' || sh.phase === 'selling' || (sh.phase === 'waiting' && !sh.path.length);
      const [sx, sy] = cam.toScreen(sh.x, sh.z);
      const sm = Math.max(30, shipLength(cls.size, cam.zoom));
      if (sx < -sm || sx > W + sm || sy < -sm || sy > H + sm) continue;
      const color = cls.role === 'fighter' ? C.fighter : cls.role === 'tug' ? C.tug : cls.role === 'miner' ? C.miner : C.trader;
      const moving = !docked && sh.phase !== 'mining' && sh.path.length > 0;
      // Angedockte Schiffe liegen im Dock – nicht über dem Stationssymbol zeichnen (ausgewählte bleiben sichtbar)
      if (docked && sh.id !== selShip && sh.id !== ui.follow && state.stations.some((x) => x.sector === sec.id && Math.hypot(x.x - sh.x, x.z - sh.z) < 8)) continue;
      if (!docked) {
        this.trail(sh.id, sec.id, sh.x, sh.z, dt);
        if (!ui.cine) this.drawTrail(ctx, cam, sh.id, color, 0.55, shipS);
      }
      if (sh.phase === 'mining') this.drawMining(ctx, sh, sx, sy, cam, motion ? now : 0, shipS, dt);
      const size = (cls.size === 'XL' ? 8 : cls.size === 'L' ? 6.5 : cls.size === 'M' ? 5 : 4) * shipS;
      // Kinoansicht: das verfolgte Schiff ist Hauptdarsteller und groß im Bild (sonst maßstabsgetreu zu den Stationen)
      // Selbst geflogen: ebenfalls gut zu sehen, aber kleiner, damit die Stationen daneben groß bleiben
      this.heroL = ui.cine && sh.id === ui.follow ? Math.min(cam.w, cam.h) * 0.22 : state.steuer?.ship === sh.id ? Math.min(cam.w, cam.h) * 0.15 : 0;
      const drawn = this.drawShip(ctx, sh.cls, sx, sy, sh.heading, size, color, docked ? 0.55 : 1, moving, motion ? now : 0, hashStr(sh.id));
      this.heroL = 0;
      if (moving) this.drawReise(ctx, sh, sx, sy, drawn, motion ? now : 0);
      if (sh.id === selShip) this.selectionRing(ctx, sx, sy, 10 + drawn, now, color);
      // Kampfschiff beschädigt: kleiner Hüllenbalken
      if (sh.hp != null && sh.hp < 1) {
        const bw = 18 * shipS, by = sy + drawn + 5 * shipS;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(sx - bw / 2, by, bw, 3 * shipS);
        ctx.fillStyle = sh.hp > 0.5 ? '#7fe08a' : sh.hp > 0.25 ? '#ffc45e' : '#ff5a46';
        ctx.fillRect(sx - bw / 2, by, bw * Math.max(0, sh.hp), 3 * shipS);
      }
      // Frachter am Dock: Balken, der sich beim Laden füllt und beim Entladen leert
      const nah = rel > 1.3 || sh.id === selShip || sh.id === ui.follow, lade = nah ? ladeStand(sh) : null, antrieb = nah && moving ? antriebStand(sh) : null;
      // Reiseantrieb lädt: derselbe Balken in der Farbe des Triebwerks
      if (antrieb != null) {
        const bw = 22 * shipS, by = sy + drawn + 9 * shipS;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(sx - bw / 2 - 1, by - 1, bw + 2, 3 * shipS + 2);
        ctx.fillStyle = ANTRIEB;
        ctx.fillRect(sx - bw / 2, by, bw * antrieb, 3 * shipS);
      }
      if (lade != null) {
        const bw = 22 * shipS, by = sy + drawn + 9 * shipS;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(sx - bw / 2 - 1, by - 1, bw + 2, 3 * shipS + 2);
        ctx.fillStyle = WARES[sh.lade!.ware].color;
        ctx.fillRect(sx - bw / 2, by, bw * (sh.lade!.rein ? lade : 1 - lade), 3 * shipS);
      }
      if (sh.cargo && !docked && rel > 1.3) {
        ctx.fillStyle = WARES[sh.cargo.ware].color;
        ctx.beginPath();
        ctx.arc(sx + drawn * 1.2, sy - drawn * 1.2, 1.6 + shipS, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    litEnd();
    if (state.signale?.list.length) this.drawSignale(ctx, state, ui, cam, motion ? now : 0, shipS);
    if (state.steuer) this.drawHand(ctx, state, sec.id, cam, motion ? now : 0, shipS);
    // Wracks: graue Trümmer, die langsam treiben
    for (const w of wrecksOf(state)) {
      if (w.sector !== sec.id) continue;
      const [wx, wy] = cam.toScreen(w.x, w.z);
      if (wx < -40 || wx > W + 40 || wy < -40 || wy > H + 40) continue;
      const sel = ui.selection?.kind === 'wreck' && ui.selection.id === String(w.id);
      ctx.save();
      ctx.translate(wx, wy);
      const rot = motion ? now / 9000 + w.id : w.id;
      for (let i = 0; i < 5; i++) {
        const a = rot + i * 1.26, d = (3 + (i % 3) * 2.2) * shipS;
        ctx.save();
        ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
        ctx.rotate(a * 2.3);
        ctx.fillStyle = i % 2 ? '#8a8f96' : '#5d6168';
        ctx.fillRect(-2 * shipS, -1.2 * shipS, (3 + i % 2) * shipS, 2.2 * shipS);
        ctx.restore();
      }
      ctx.strokeStyle = sel ? 'rgba(255,214,140,0.9)' : 'rgba(200,205,215,0.35)';
      ctx.setLineDash([2, 4]);
      ctx.beginPath(); ctx.arc(0, 0, 12 * shipS, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      if (sel || rel > 1.6) this.labels.push({ text: `Wrack · ${w.scrap} Hüllenteile`, x: wx, ys: [wy + 18 * shipS, wy - 18 * shipS], size: 10, color: 'rgba(210,214,222,0.9)', weight: 600, prio: 1, minRel: 0, force: sel });
    }

    // Fernfeuer der Zerstörer: dicke orange Lanze, die in gut einer Sekunde sanft verglüht
    for (const a of this.arty) {
      if (a.sector !== sec.id) continue;
      const f = 1 - (now - a.t0) / 1300;
      if (f <= 0) continue;
      const [ax, ay] = cam.toScreen(a.x, a.z), [bx, by] = cam.toScreen(a.tx, a.tz);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const [w, al, col] of [[7, 0.25, '#ff8a2a'], [3.2, 0.6, '#ffb070'], [1.3, 0.95, '#fff2d8']] as const) {
        ctx.strokeStyle = rgba(col, al * Math.pow(f, 1.6));
        ctx.lineWidth = w * shipS;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      }
      ctx.restore();
    }

    // Gefechte: Feuer zwischen eigenen Kampfschiffen und der Rotte
    for (const h of hostilesIn(state, sec.id)) {
      if (!h.fighting) continue;
      const [hx, hy] = cam.toScreen(h.x, h.z);
      // Staffeln der Träger: Mambas umschwirren die Rotte und feuern
      for (const c of state.ships) {
        if (!(c.wing ?? 0) || c.sector !== sec.id || c.disabled || Math.hypot(c.x - h.x, c.z - h.z) > FIGHT_R) continue;
        const n = Math.min(12, c.wing ?? 0), k0 = hashStr(c.id) % 97;
        for (let i = 0; i < n; i++) {
          const ph = (motion ? now / (900 + (i % 3) * 170) : 0) + (i / n) * Math.PI * 2 + k0;
          const rr = (16 + (i % 4) * 5) * shipS;
          const wx = hx + Math.cos(ph) * rr, wy = hy + Math.sin(ph) * rr * 0.8;
          this.drawShipGlyph(ctx, wx, wy, ph + Math.PI / 2, 2.6 * shipS, '#5ff0d8', true);
          if (motion && Math.sin(now / 70 + i * 2.3 + k0) > 0.6) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = 'rgba(159,255,240,0.8)';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(hx + (wx - hx) * 0.25, hy + (wy - hy) * 0.25); ctx.stroke();
            ctx.restore();
          }
        }
      }
      for (const f of state.ships) {
        if (!SHIP_MAP[f.cls].combat || f.sector !== sec.id || Math.hypot(f.x - h.x, f.z - h.z) > FIGHT_R) continue;
        const [fx, fy] = cam.toScreen(f.x, f.z);
        const k = hashStr(f.id) % 997;
        const on = motion ? (Math.sin(now / 90 + k) > 0.2) : true;
        const back = motion ? (Math.sin(now / 110 + k * 1.7) > 0.4) : false;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineWidth = 1.4;
        if (on) { ctx.strokeStyle = 'rgba(255,190,110,0.85)'; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(hx + Math.sin(k + now / 200) * 6, hy + Math.cos(k + now / 170) * 6); ctx.stroke(); }
        if (back) { ctx.strokeStyle = rgba(FOE_COLOR[h.foe], 0.8); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(fx, fy); ctx.stroke(); }
        ctx.restore();
      }
    }

    // Gegnerrotten: kleine Formation in der Farbe der Gegner, Warnring, gestrichelte Linie zum Ziel
    for (const h of hostilesIn(state, sec.id)) {
      const [hx, hy] = cam.toScreen(h.x, h.z);
      if (hx < -80 || hx > W + 80 || hy < -80 || hy > H + 80) continue;
      if (h.big) { this.drawBig(ctx, cam, state, h, hx, hy, ui.selection?.kind === 'hostile' && ui.selection.id === String(h.id), shipS, motion ? now : 0); continue; }
      const col = FOE_COLOR[h.foe];
      const sel = ui.selection?.kind === 'hostile' && ui.selection.id === String(h.id);
      const tgt = h.target ? state.ships.find((x) => x.id === h.target) : undefined;
      if (tgt && tgt.sector === sec.id && h.phase !== 'leave') {
        const [tx, ty] = cam.toScreen(tgt.x, tgt.z);
        ctx.save();
        ctx.setLineDash([4, 6]);
        ctx.lineDashOffset = -now / 40;
        ctx.strokeStyle = rgba(col, sel ? 0.85 : 0.5);
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.restore();
      }
      const pulse = motion ? 0.5 + 0.5 * Math.sin(now / 320 + h.id) : 0.7;
      ctx.save();
      ctx.strokeStyle = rgba(col, (h.phase === 'attack' ? 0.6 : 0.35) + 0.25 * pulse);
      ctx.lineWidth = sel ? 2 : 1.3;
      ctx.beginPath(); ctx.arc(hx, hy, (13 + 4 * pulse) * shipS, 0, Math.PI * 2); ctx.stroke();
      // Formation: Pfeile in Flugrichtung
      const sz = 4.2 * shipS;
      const alive = aliveOf(h);
      for (let i = 0; i < alive; i++) {
        const off = i === 0 ? [0, 0] : [-(Math.ceil(i / 2)) * 1.6 * sz, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.5 * sz];
        const cs = Math.cos(h.heading), sn = Math.sin(h.heading);
        const px = hx + off[0] * cs - off[1] * sn, py = hy + off[0] * sn + off[1] * cs;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(h.heading);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(sz * 1.3, 0); ctx.lineTo(-sz, sz * 0.8); ctx.lineTo(-sz * 0.45, 0); ctx.lineTo(-sz, -sz * 0.8); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      const wait = h.phase === 'gather' ? ` · Angriff in ${Math.max(1, Math.ceil(((h.ready ?? 0) - state.time) / 60))} min` : '';
      this.labels.push({ text: `${FOE_NAME[h.foe]} · ${alive}${hostileHp(h) < h.power ? ` (${Math.round((hostileHp(h) / h.power) * 100)} %)` : ''}${wait}`, x: hx, ys: [hy + 24 * shipS, hy - 24 * shipS], size: 11, color: rgba(col, 0.95), weight: 700, prio: 4, minRel: 0, force: true });
    }

    // Befehlsgruppe: Ringe um die Schiffe; Patrouillengebiet bzw. Zielpunkt eines einzelnen ausgewählten Kampfschiffs;
    // beim Aufziehen einer Patrouille der Kreis unter dem Finger
    const group = new Set(ui.group);
    for (const sh of state.ships) {
      if (!group.has(sh.id) || sh.sector !== sec.id) continue;
      const [gx, gy] = cam.toScreen(sh.x, sh.z);
      ctx.save();
      ctx.strokeStyle = rgba(C.fighter, 0.85);
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.lineDashOffset = -now / 60;
      ctx.beginPath(); ctx.arc(gx, gy, 13 * shipS + 4, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    const selF = selShip ? state.ships.find((x) => x.id === selShip) : undefined;
    const po = ui.order?.kind === 'patrol' && ui.order.x != null ? ui.order : null;
    const fo = po ? { kind: 'patrol' as const, sector: sec.id, x: po.x!, z: po.z ?? 0, r: Math.max(2, po.r ?? 0) } : selF?.combat;
    if (fo && (fo.kind === 'patrol' || fo.kind === 'move') && fo.sector === sec.id) {
      const [cx, cy] = cam.toScreen(fo.x, fo.z);
      const r = fo.kind === 'patrol' ? fo.r * cam.zoom : 6;
      ctx.save();
      ctx.setLineDash([5, 7]);
      ctx.lineDashOffset = -now / 80;
      ctx.strokeStyle = rgba(C.fighter, po ? 0.9 : 0.55);
      ctx.fillStyle = rgba(C.fighter, po ? 0.1 : 0.05);
      ctx.lineWidth = po ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      if (fo.kind === 'patrol') ctx.fill();
      ctx.stroke();
      ctx.restore();
      if (po) this.labels.push({ text: `${Math.round(fo.kind === 'patrol' ? fo.r : 0)} km`, x: cx, ys: [cy - r - 12, cy + r + 14], size: 12, color: rgba(C.fighter, 0.95), weight: 700, prio: 5, minRel: 0, force: true });
    }

    // Geste: Ring füllt sich beim Halten, danach die Lasso-Linie (der letzte Abschnitt schließt sich gestrichelt)
    const g = ui.gesture;
    if (g?.kind === 'hold') {
      const f = Math.min(1, (performance.now() - g.t0) / HOLD_FILL);
      ctx.save();
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(g.x, g.y, 34, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = rgba(C.fighter, 0.95);
      ctx.beginPath(); ctx.arc(g.x, g.y, 34, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2); ctx.stroke();
      ctx.restore();
    } else if (g?.kind === 'lasso' && g.pts.length > 1) {
      ctx.save();
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = rgba(C.fighter, 0.95);
      ctx.fillStyle = rgba(C.fighter, 0.08);
      ctx.beginPath();
      ctx.moveTo(g.pts[0][0], g.pts[0][1]);
      for (const p of g.pts.slice(1)) ctx.lineTo(p[0], p[1]);
      ctx.stroke();
      ctx.closePath();
      ctx.fill();
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      const last = g.pts[g.pts.length - 1];
      ctx.moveTo(last[0], last[1]); ctx.lineTo(g.pts[0][0], g.pts[0][1]);
      ctx.stroke();
      ctx.restore();
    }

    this.gateJumps(state);

    // Effekte (Funken, Splitter, Gas)
    this.fx.draw(ctx, cam, sec.id, s);

    // Bei offenem Flugplan stehen die Namen auf den Schildern
    if (!ui.cine && !ui.fp) this.flushLabels(ctx, rel, ui.labelDensity);

    // Schwebende Texte (Verkäufe)
    // Ein- und Ausgaben folgen dem Regler „Beschriftung“ – herausgezoomt standardmäßig ausgeblendet
    const showAmounts = rel >= LABEL_AT.amount * Math.pow(2, (50 - ui.labelDensity) / 25);
    for (const f of this.floats) {
      f.life -= dt / 2.2;
      if (f.sector !== sec.id || !showAmounts) continue;
      const [sx, sy] = cam.toScreen(f.x, f.z);
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 2));
      this.label(ctx, (f.value > 0 ? '+' : '') + fmtCr(f.value), sx, sy - 20 * s - 10 - f.row * 15 - (1 - f.life) * 40, rel < 1.5 ? 11 : 12, f.value > 0 ? '#8ff5b0' : '#ffb4a0', 700);
      ctx.globalAlpha = 1;
    }
    this.floats = this.floats.filter((f) => f.life > 0);

    // Platzierungsvorschau
    if (ui.placing && ui.placing.x !== undefined) {
      const [sx, sy] = cam.toScreen(ui.placing.x, ui.placing.z);
      const col = ui.placing.valid ? C.teal : C.red;
      ctx.strokeStyle = col;
      ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -now / 60;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      this.coreIcon(ctx, sx, sy, 12, col, 0.8);
      ctx.strokeStyle = rgba(col, 0.4);
      ctx.beginPath();
      ctx.moveTo(sx - 34, sy); ctx.lineTo(sx - 26, sy);
      ctx.moveTo(sx + 26, sy); ctx.lineTo(sx + 34, sy);
      ctx.moveTo(sx, sy - 34); ctx.lineTo(sx, sy - 26);
      ctx.moveTo(sx, sy + 26); ctx.lineTo(sx, sy + 34);
      ctx.stroke();
    }
    this.cleanupTrails(state);
  }

  /**
   * Sprungblitze: eigene Schiffe, die den Sektor wechseln, leuchten am Tor auf (auf beiden Seiten). NPC-Schiffe
   * blitzen auf, wenn sie an einem Tor erscheinen oder dort verschwinden.
   */
  private gateJumps(state: GameState): void {
    const flashAtGate = (sectorId: string, to: string) => {
      const g = gatesOf(sectorId).find((x) => x.to === to);
      if (g) this.fx.flash(sectorId, g.x, g.z, '#9fdcff');
    };
    for (const sh of state.ships) {
      const prev = this.shipSector.get(sh.id);
      if (prev && prev !== sh.sector && SECTOR_MAP[prev]) {
        flashAtGate(prev, sh.sector);
        flashAtGate(sh.sector, prev);
      }
      this.shipSector.set(sh.id, sh.sector);
    }
    const nearGate = (sectorId: string, x: number, z: number) => gatesOf(sectorId).find((g) => Math.hypot(g.x * 0.96 - x, g.z * 0.96 - z) < 6);
    const alive = new Set<string>();
    for (const n of state.npcs) {
      alive.add(n.id);
      if (!this.npcSeen.has(n.id)) {
        const g = this.jumpsReady ? nearGate(n.sector, n.x, n.z) : undefined;
        if (g) this.fx.flash(n.sector, g.x * 0.96, g.z * 0.96, '#9fdcff');
      }
      this.npcSeen.set(n.id, { sector: n.sector, x: n.x, z: n.z });
    }
    for (const [id, p] of this.npcSeen) {
      if (alive.has(id)) continue;
      const g = nearGate(p.sector, p.x, p.z);
      if (g) this.fx.flash(p.sector, g.x * 0.96, g.z * 0.96, '#9fdcff');
      this.npcSeen.delete(id);
    }
    this.jumpsReady = true;
  }

  /** Funkenregen an einer Station (Modul fertig, Schiff vom Stapel) */
  /** Salven der Zerstörer-Hauptbatterie auf Fernkampfdistanz: kurz glühende orange Lanzen (Sektor, von, nach, Zeit) */
  private arty: { sector: string; x: number; z: number; tx: number; tz: number; t0: number }[] = [];
  artyAt(sector: string, x: number, z: number, tx: number, tz: number): void {
    const now = performance.now();
    this.arty = this.arty.filter((a) => now - a.t0 < 1500);
    this.arty.push({ sector, x, z, tx, tz, t0: now });
  }

  burstAt(sector: string, x: number, z: number, color: string, power = 1): void {
    this.fx.burst(sector, x, z, color, power);
  }

  // ---------- Bausteine ----------

  /** Beschriftungen ohne Überlappung setzen: wichtige zuerst, sonst Ausweichposition oder weglassen */
  /**
   * Beschriftungen setzen: Jede erscheint ab ihrer Zoomstufe und blendet beim Heranzoomen weich ein. Der Regler
   * „Beschriftung“ verschiebt alle Schwellen gemeinsam (wenig = erst nah, viel = schon in der Gesamtansicht).
   * Überlappende werden weggelassen – nur ausgewählte Objekte behalten ihren Namen immer.
   */
  private flushLabels(ctx: CanvasRenderingContext2D, rel: number, density: number): void {
    const placed = [...this.obstacles];
    const hit = (r: { x: number; y: number; w: number; h: number }) =>
      placed.some((p) => r.x < p.x + p.w && r.x + r.w > p.x && r.y < p.y + p.h && r.y + r.h > p.y);
    const factor = Math.pow(2, (50 - density) / 25);
    this.labels.sort((a, b) => Number(!!b.force) - Number(!!a.force) || b.prio - a.prio);
    // HUD-Größe (Einstellungen) gilt auch für die Namen auf der Karte
    const hk = hudScale();
    const shrink = (rel < 1.5 ? 0.88 : 1) * hk;
    for (const l of this.labels) {
      const need = l.minRel * factor;
      if (!l.force && rel < need) continue;
      // Weiches Einblenden zwischen Schwelle und 1,25-facher Schwelle
      const alpha = l.force ? 1 : Math.min(1, 0.25 + ((rel / need - 1) / 0.25) * 0.75);
      l.size = Math.round(l.size * shrink);
      ctx.font = `${l.weight} ${l.size}px ${FONT}`;
      const w = ctx.measureText(l.text).width + 6;
      const h = l.size + 4 + (l.sub ? 13 * hk : 0);
      let chosen: number | null = null;
      for (const y of l.ys) {
        const r = { x: l.x - w / 2, y: y - l.size / 2 - 2, w, h };
        if (!hit(r)) { chosen = y; placed.push(r); break; }
      }
      if (chosen === null) {
        if (!l.force) continue;
        chosen = l.ys[0];
      }
      ctx.globalAlpha = alpha;
      this.label(ctx, l.text, l.x, chosen, l.size, l.color, l.weight);
      if (l.sub) this.label(ctx, l.sub.text, l.x, chosen + 14 * hk, Math.round(10 * hk), l.sub.color, 500);
      ctx.globalAlpha = 1;
    }
  }

  private label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, weight = 600, shadow = true): void {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (shadow) {
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(2,8,16,0.85)';
      ctx.lineJoin = 'round';
      ctx.strokeText(text, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  /** Marktwissen: nicht abgedeckte Quadranten leicht abgedunkelt, Satelliten als kleines Symbol */
  private drawIntel(ctx: CanvasRenderingContext2D, cam: Camera, state: GameState, sectorId: string): void {
    const pts = hexCorners(SECTOR_RADIUS).map((p) => cam.toScreen(p.x, p.z));
    const R = SECTOR_RADIUS;
    ctx.save();
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.clip();
    for (const q of [0, 1, 2, 3] as const) {
      const x0 = q % 2 ? 0 : -R, z0 = q >= 2 ? 0 : -R;
      const [ax, ay] = cam.toScreen(x0, z0);
      const [bx, by] = cam.toScreen(x0 + R, z0 + R);
      ctx.fillStyle = quadrantCovered(state, sectorId, q) ? 'rgba(63,224,197,0.04)' : 'rgba(2,6,12,0.45)';
      ctx.fillRect(ax, ay, bx - ax, by - ay);
    }
    ctx.restore();
    for (const sat of state.satellites ?? []) {
      if (sat.sector !== sectorId) continue;
      const [x, y] = cam.toScreen(sat.q % 2 ? R * 0.42 : -R * 0.42, sat.q >= 2 ? R * 0.42 : -R * 0.42);
      const r = 5 * Math.max(0.8, cam.iconScale());
      ctx.save();
      ctx.strokeStyle = 'rgba(63,224,197,0.9)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - r * 2.2, y); ctx.lineTo(x - r, y); ctx.moveTo(x + r, y); ctx.lineTo(x + r * 2.2, y); ctx.stroke();
      ctx.globalAlpha = 0.25;
      ctx.beginPath(); ctx.arc(x, y, r * 4, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  private drawHex(ctx: CanvasRenderingContext2D, cam: Camera, color: string, owned: boolean, scale = 1): void {
    const pts = hexCorners(SECTOR_RADIUS).map((p) => cam.toScreen(p.x, p.z));
    ctx.save();
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = 'rgba(20,60,80,0.10)';
    ctx.fill();
    ctx.clip();
    // Raster
    const step = cam.zoom > 3 ? 10 : cam.zoom > 1.6 ? 25 : 50;
    ctx.strokeStyle = 'rgba(63,224,197,0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let v = -SECTOR_RADIUS; v <= SECTOR_RADIUS; v += step) {
      const [x1, y1] = cam.toScreen(v, -SECTOR_RADIUS);
      const [x2, y2] = cam.toScreen(v, SECTOR_RADIUS);
      ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      const [x3, y3] = cam.toScreen(-SECTOR_RADIUS, v);
      const [x4, y4] = cam.toScreen(SECTOR_RADIUS, v);
      ctx.moveTo(x3, y3); ctx.lineTo(x4, y4);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(63,224,197,0.16)';
    ctx.beginPath();
    const [a1, b1] = cam.toScreen(0, -SECTOR_RADIUS), [a2, b2] = cam.toScreen(0, SECTOR_RADIUS);
    const [a3, b3] = cam.toScreen(-SECTOR_RADIUS, 0), [a4, b4] = cam.toScreen(SECTOR_RADIUS, 0);
    ctx.moveTo(a1, b1); ctx.lineTo(a2, b2); ctx.moveTo(a3, b3); ctx.lineTo(a4, b4);
    ctx.stroke();
    ctx.restore();
    // Rand mit Leuchten
    ctx.save();
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    if (!owned) ctx.setLineDash([8, 8]);
    // Leuchten ohne Weichzeichner: breiter blasser Strich unter dem schmalen
    ctx.strokeStyle = rgba(color, owned ? 0.14 : 0.07);
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = rgba(color, owned ? 0.75 : 0.4);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = color;
    for (const [x, y] of pts) {
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.6, 2.6 * scale), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Sprungtor: leuchtender Ring mit rotierenden Segmenten und pulsierendem Kern */
  private drawGate(ctx: CanvasRenderingContext2D, sx: number, sy: number, s: number, now: number, sel: boolean): void {
    const R = 11 * s + 3;
    ctx.save();
    ctx.translate(sx, sy);
    const pulse = 0.5 + 0.5 * Math.sin(now / 500);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 2.2);
    grad.addColorStop(0, rgba(C.amber, 0.32 + pulse * 0.15));
    grad.addColorStop(1, rgba(C.amber, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, R * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.8, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(C.amber, 0.2);
    ctx.lineWidth = (sel ? 2.6 : 1.8) * 3;
    ctx.stroke();
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = sel ? 2.6 : 1.8;
    ctx.stroke();
    // rotierende Segmente
    ctx.rotate(now / 2200);
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = rgba(C.amber, 0.7);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, R * 1.15, a, a + 1.1);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.5, R * 0.28 * (0.8 + pulse * 0.3)), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private coreIcon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.fillStyle = 'rgba(6,20,30,0.9)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    const d = r * 0.5;
    ctx.moveTo(0, -d); ctx.lineTo(d, 0); ctx.lineTo(0, d); ctx.lineTo(-d, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private selectionRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, now: number, color: string): void {
    const p = (now % 1600) / 1600;
    ctx.strokeStyle = rgba(color, 0.9 * (1 - p));
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r + p * 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = rgba(color, 0.9);
    ctx.lineWidth = 1.5;
    const seg = Math.PI / 6;
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2) + now / 1500;
      ctx.beginPath();
      ctx.arc(x, y, r + 3, a - seg / 2, a + seg / 2);
      ctx.stroke();
    }
  }

  private drawTradeStation(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, now: number, color: string, sel: boolean): void {
    ctx.save();
    ctx.translate(x, y);
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.2);
    glow.addColorStop(0, rgba(color, 0.28));
    glow.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(now / 9000);
    // Ring
    ctx.strokeStyle = rgba(color, 0.9);
    ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(10,20,30,0.9)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
      ctx.lineTo(Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08);
      ctx.stroke();
    }
    // Speichen
    ctx.strokeStyle = rgba(color, 0.55);
    ctx.lineWidth = Math.max(1, r * 0.07);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.fillStyle = '#1b1208';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const px = Math.cos(a) * r * 0.42, py = Math.sin(a) * r * 0.42;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Blinklichter
    const blink = Math.sin(now / 300) > 0.6;
    if (blink) {
      ctx.fillStyle = '#fff1c9';
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        ctx.fillRect(Math.cos(a) * r - 1.5, Math.sin(a) * r - 1.5, 3, 3);
      }
    }
    ctx.restore();
    if (sel) this.selectionRing(ctx, x, y, r + 6, now, color);
  }

  private drawStation(ctx: CanvasRenderingContext2D, st: Station, cam: Camera, now: number, selected: boolean, s: number, dt: number): void {
    const [sx, sy] = cam.toScreen(st.x, st.z);
    // Ganz nah ist die Station viel größer als der Bildschirm: erst ausblenden, wenn auch ihr Rand draußen ist
    const m = Math.max(140, (stationReach(st) * stationScale(cam.zoom)) * 1.3 + 40);
    if (sx < -m || sx > cam.w + m || sy < -m || sy > cam.h + m) return;
    const problem = st.modules.some((m) => m.stall === 'input');
    const color = problem ? C.amber : C.teal;
    const rel = cam.zoom / (cam.fitZoom || 1);
    const unit = stationScale(cam.zoom);
    const detail = rel >= 2.4 && unit >= 5;
    const reach = detail ? stationReach(st) * unit : 0;
    // Leuchten (in der Gesamtansicht klein)
    const gr = detail ? reach * 1.2 + 12 : 24 * s;
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, gr);
    glow.addColorStop(0, rgba(color, detail ? 0.16 : 0.26));
    glow.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, gr, 0, Math.PI * 2);
    ctx.fill();
    if (detail) this.drawStationStructure(ctx, st, sx, sy, unit, now, cam, dt);
    else {
      const pulse = 0.5 + 0.5 * Math.sin(now / 700);
      ctx.strokeStyle = rgba(color, 0.2 + pulse * 0.25);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx, sy, (14 + pulse * 2.5) * s + 2, 0, Math.PI * 2);
      ctx.stroke();
      this.hubIcon(ctx, sx, sy, 9 * s + 2, color, now);
      // Bau-Fortschritt als Ring mit Baudrohnen
      if (st.build) {
        const p = buildProgress(st);
        const r = 13 * s + 3;
        ctx.lineWidth = Math.max(1.5, 2.6 * s);
        ctx.strokeStyle = rgba(C.amber, 0.22);
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = st.waiting === 'material' ? rgba(C.amber, 0.55 + 0.35 * Math.sin(now / 250)) : C.amber;
        ctx.beginPath();
        ctx.arc(sx, sy, r, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
        ctx.stroke();
        for (let i = 0; i < 3; i++) {
          const a = now / 700 + (i * Math.PI * 2) / 3;
          ctx.fillStyle = '#ffe0a0';
          ctx.fillRect(sx + Math.cos(a) * (r + 4 * s) - 1, sy + Math.sin(a) * (r + 4 * s) - 1, 2, 2);
        }
      }
    }
    const ring = detail ? reach + 8 : 16 * s + 4;
    if (selected) this.selectionRing(ctx, sx, sy, ring, now, color);
    const ly = sy + (detail ? reach + 16 : 20 * s + 9);
    this.labels.push({ text: st.name, x: sx, ys: [ly, sy - (ly - sy)], size: rel < 1.5 ? 13 : 14, color: problem ? '#ffd28a' : '#bff7ec', weight: 700, prio: 4, minRel: LABEL_AT.station, force: selected });
    const ob = detail ? Math.min(reach, 60) : 12 * s + 4;
    this.obstacles.push({ x: sx - ob, y: sy - ob, w: ob * 2, h: ob * 2 });
    // Problemsymbole: was die Station gerade ausbremst (Tipp öffnet den passenden Reiter)
    const issues = stationIssues(st);
    if (issues.length) {
      const o = detail ? Math.min(reach * 0.75, 70) : 12 * s + 4;
      if (!this.cine) this.problemMarkers(ctx, st, issues, sx, sy, o, now, rel, detail ? reach : 14 * s + 3);
    }
  }

  /**
   * Problemsymbole über einer Station. Herausgezoomt nur farbige Punkte, ab der Beschriftungs-Zoomstufe als Symbol:
   * rot pulsierend = Vorprodukt fehlt, Kiste = Lager voll, Kran mit Sanduhr = Baulager wartet auf Material.
   */
  private problemMarkers(ctx: CanvasRenderingContext2D, st: Station, issues: Issue[], sx: number, sy: number, o: number, now: number, rel: number, ringR: number): void {
    const full = rel >= LABEL_AT.station * 1.2 * Math.pow(2, (50 - this.density) / 25);
    if (issues.includes('input')) {
      // Langsames rotes Pulsieren um die ganze Station
      const p = 0.5 + 0.5 * Math.sin(now / 520);
      ctx.strokeStyle = rgba(C.red, 0.12 + 0.3 * p);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(sx, sy, ringR + 3 + p * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = rgba(C.red, 0.35 + 0.45 * p);
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
    const r = full ? 8.5 : 3.2;
    const gap = full ? 19 : 8;
    let x = sx + o, y = sy - o;
    if (full) { x += 2; y -= 2; }
    for (const kind of issues) {
      const col = ISSUE_COLOR[kind];
      ctx.save();
      ctx.translate(x, y);
      if (!full) {
        ctx.fillStyle = rgba(col, 0.25);
        ctx.beginPath();
        ctx.arc(0, 0, r * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const pulse = kind === 'input' ? 0.5 + 0.5 * Math.sin(now / 520) : 1;
        ctx.fillStyle = 'rgba(6,14,22,0.92)';
        ctx.strokeStyle = rgba(col, 0.3);
        ctx.lineWidth = 4;
        roundRect(ctx, -r, -r, r * 2, r * 2, 4);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = rgba(col, 0.6 + 0.4 * pulse);
        ctx.lineWidth = 1.3;
        ctx.stroke();
        this.issueGlyph(ctx, kind, col);
      }
      ctx.restore();
      this.markers.push({ x, y, r: Math.max(14, r + 6), station: st.id, tab: ISSUE_TAB[kind] });
      x += gap;
    }
  }

  /** Kleine Bildzeichen in den Problemsymbolen (Größe ca. ±5 px) */
  private issueGlyph(ctx: CanvasRenderingContext2D, kind: Issue, col: string): void {
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = 1.4;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (kind === 'input') {
      // Ausrufezeichen
      ctx.fillRect(-1, -5, 2, 6.5);
      ctx.fillRect(-1, 3, 2, 2);
      return;
    }
    if (kind === 'storage') {
      // Volle Kiste mit Deckel
      ctx.rect(-4.5, -2, 9, 7);
      ctx.moveTo(-5.5, -2); ctx.lineTo(-3.5, -5); ctx.lineTo(3.5, -5); ctx.lineTo(5.5, -2);
      ctx.moveTo(-1.5, 1); ctx.lineTo(1.5, 1);
      ctx.stroke();
      return;
    }
    // Kran mit Haken und Sanduhr
    ctx.moveTo(-5, 5.5); ctx.lineTo(-5, -5); ctx.lineTo(5, -5);
    ctx.moveTo(-5, -2.5); ctx.lineTo(-2.5, -5);
    ctx.moveTo(2.5, -5); ctx.lineTo(2.5, -2.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0.3, -1.6); ctx.lineTo(4.7, -1.6); ctx.lineTo(0.3, 5.2); ctx.lineTo(4.7, 5.2); ctx.closePath();
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  /** Problemsymbol unter dem Finger: öffnet die Station mit dem passenden Reiter */
  /**
   * Porträt einer Station für Listen und Kopfbilder: derselbe Aufbau wie auf der Karte (Kern, Module, Rohre),
   * mittig und passend zur Ausdehnung skaliert. Ohne Partikel (dt = 0).
   */
  /** Fremde Station groß im Stationsblatt: aus ihren Modulen zusammengesetzt, Handelsposten als Sinnbild */
  drawFremd(ctx: CanvasRenderingContext2D, state: GameState, key: string, w: number, h: number, cam: Camera, now: number): void {
    const n = NPC_MAP[key];
    if (n) { this.drawPortrait(ctx, npcStation(n, state), w, h, cam, now, 0.4); return; }
    const sec = SECTOR_MAP[key];
    if (sec) this.drawTradeStation(ctx, w / 2, h / 2, Math.min(w, h) * 0.3, now, FACTIONS[sec.faction].color, false);
  }

  drawPortrait(ctx: CanvasRenderingContext2D, st: Station, w: number, h: number, cam: Camera, now: number, pad = 0.35): void {
    ensurePlaced(st);
    const places = st.modules.filter((m) => m.at && MODULE_MAP[m.def]?.kind !== 'core').map((m) => ({ p: m.at!, def: m.def }));
    const reach = layoutReach(places);
    const unit = Math.min(w, h) / 2 / (reach + pad);
    this.drawStationStructure(ctx, st, w / 2, h / 2, unit, now, cam, 0);
  }

  markerAt(sx: number, sy: number): { station: string; tab: string } | null {
    let best: { station: string; tab: string } | null = null, bd = Infinity;
    for (const m of this.markers) {
      const d = Math.hypot(m.x - sx, m.y - sy);
      if (d <= m.r && d < bd) { bd = d; best = { station: m.station, tab: m.tab }; }
    }
    return best;
  }

  /** Stationskern: Neon-Sechseck mit langsam kreisendem Außenring */
  private hubIcon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, now: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#071722';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(color, 0.22);
    ctx.lineWidth = Math.max(1.2, r * 0.16) * 3;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.2, r * 0.16);
    ctx.stroke();
    ctx.fillStyle = color;
    const d = r * 0.42;
    ctx.beginPath();
    ctx.moveTo(0, -d); ctx.lineTo(d, 0); ctx.lineTo(0, d); ctx.lineTo(-d, 0);
    ctx.closePath();
    ctx.fill();
    if (r > 7) {
      ctx.rotate(now / 4000);
      ctx.strokeStyle = rgba(color, 0.45);
      ctx.lineWidth = 1;
      ctx.setLineDash([r * 0.5, r * 0.35]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  /**
   * Detaillierte Stationsansicht: Module an vier Armen um den Kern, jede Modulart mit eigener Neon-Form.
   * Das Modul im Bau entsteht als Drahtgitter, das sich mit dem Baufortschritt füllt; geplante Module als Schatten.
   */
  private drawStationStructure(ctx: CanvasRenderingContext2D, st: Station, sx: number, sy: number, unit: number, now: number, cam: Camera, dt: number): void {
    const rot = ((hashStr(st.id) % 90) * Math.PI) / 180;
    const mods = st.modules.filter((m) => MODULE_MAP[m.def]?.kind !== 'core');
    const building = st.build && MODULE_MAP[st.build.def] && MODULE_MAP[st.build.def].kind !== 'core' ? st.build : null;
    const ghosts = st.queue.slice(0, 3);
    const solid = mods.length + (building ? 1 : 0);
    // Feste Plätze der gebauten Module, voraussichtliche für Bau und Bauliste
    ensurePlaced(st);
    const planned = plannedPlaces(st, [...(building ? [building.def] : []), ...ghosts.map((q) => q.def)]);
    const places = [...mods.map((m) => m.at!), ...planned];
    const pos = (i: number) => {
      const p = places[i];
      return { ang: p.ang, px: p.x * unit, py: p.y * unit, seed: Math.abs(Math.round(p.x * 7 + p.y * 13)) };
    };
    const defAt = (i: number) => (i < mods.length ? mods[i].def : i === mods.length && building ? building.def : ghosts[i - solid]?.def);
    const cap = storageCap(st), used = usedVolume(st);
    const fill = (k: 'Container' | 'Solid' | 'Liquid') => (cap[k] > 0 ? Math.min(1, used[k] / cap[k]) : 0);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Verbindungsrohre zwischen Anschlüssen: fest zu gebauten Modulen, als Umriss zu geplanten
    places.forEach((p, i) => {
      const c = tubeCurve(p, MODULE_MAP[defAt(i) ?? '']);
      if (c) this.drawTube(ctx, c, unit, i >= solid ? 'plan' : i >= mods.length ? 'build' : 'solid', now);
    });
    // Stationskern: Bild passend zur Bauform (Arme liegen auf den Trägern, dreht mit der Station) – vor den Modulen,
    // damit deren Anschlüsse über den Armenden liegen; ohne Bild das Neon-Sechseck (nach den Modulen, s. u.)
    const style = stationStyle(st.id);
    const core = stationCoreSprite(style, hashStr(st.id));
    if (core) {
      const cs = unit * CORE_SIZE[style];
      ctx.save();
      // Bildarm oben (−90°) auf die Trägerrichtungen der Bauform legen: Ring/Block 0°, 60°, …
      ctx.rotate(CORE_TURN[style]);
      ctx.drawImage(core, -cs / 2, -cs / 2, cs, cs);
      ctx.restore();
    }
    mods.forEach((m, i) => {
      const p = pos(i);
      ctx.save();
      ctx.translate(p.px, p.py);
      ctx.rotate(p.ang);
      this.drawModule(ctx, MODULE_MAP[m.def], unit, now, p.seed, { running: m.running, stall: m.stall, fill, yardBusy: !!st.yard?.build });
      ctx.restore();
    });
    // Modul im Bau: Drahtgitter, füllt sich mit dem Fortschritt
    if (building) {
      const d = MODULE_MAP[building.def];
      const p = pos(mods.length);
      const prog = buildProgress(st);
      const waiting = st.waiting === 'material';
      const w = unit * 1.12, h = unit * 0.9;
      ctx.save();
      ctx.translate(p.px, p.py);
      ctx.rotate(p.ang);
      // fertiger Anteil als echtes Modul (von innen nach außen)
      ctx.save();
      ctx.beginPath();
      ctx.rect(-w / 2 - 2, -h * 1.4, (w + 4) * prog, h * 2.8);
      ctx.clip();
      ctx.globalAlpha = 0.9;
      this.drawModule(ctx, d, unit, now, p.seed, { running: false, stall: '', fill, yardBusy: false });
      ctx.restore();
      // Gitter darüber
      ctx.strokeStyle = rgba(C.amber, waiting ? 0.45 + 0.3 * Math.sin(now / 250) : 0.85);
      ctx.lineWidth = Math.max(1, unit * 0.05);
      ctx.setLineDash([Math.max(2, unit * 0.12), Math.max(2, unit * 0.1)]);
      ctx.lineDashOffset = -now / 90;
      roundRect(ctx, -w / 2, -h / 2, w, h, unit * 0.1);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = rgba(C.amber, 0.25);
      ctx.beginPath();
      ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(w / 2, h / 2);
      ctx.moveTo(-w / 2, h / 2); ctx.lineTo(w / 2, -h / 2);
      ctx.stroke();
      // Leuchtkante am Baufortschritt
      const ex = -w / 2 + w * prog;
      ctx.beginPath();
      ctx.moveTo(ex, -h / 2); ctx.lineTo(ex, h / 2);
      if (!waiting) {
        ctx.strokeStyle = rgba(C.amber, 0.3);
        ctx.lineWidth = Math.max(1.2, unit * 0.07) * 4;
        ctx.stroke();
      }
      ctx.strokeStyle = waiting ? rgba(C.amber, 0.5) : '#ffe7b0';
      ctx.lineWidth = Math.max(1.2, unit * 0.07);
      ctx.stroke();
      ctx.restore();
      // Schweißfunken an der Baukante (nur wenn gebaut wird)
      if (!waiting && Math.random() < dt * 12) {
        const lx = p.px + Math.cos(p.ang) * ex, ly = p.py + Math.sin(p.ang) * ex;
        const wx = sx + Math.cos(rot) * lx - Math.sin(rot) * ly, wy = sy + Math.sin(rot) * lx + Math.cos(rot) * ly;
        const [wxw, wzw] = cam.toWorld(wx, wy);
        this.fx.weld(st.sector, wxw, wzw, (unit * 0.6) / cam.zoom);
      }
    }
    // Geplante Module als blasse Schatten
    ghosts.forEach((q, k) => {
      const d = MODULE_MAP[q.def];
      if (!d) return;
      const p = pos(solid + k);
      ctx.save();
      ctx.translate(p.px, p.py);
      ctx.rotate(p.ang);
      ctx.globalAlpha = 0.22;
      this.drawModule(ctx, d, unit, now, p.seed, { running: false, stall: '', fill, yardBusy: false });
      ctx.restore();
    });
    // Werft baut ein Schiff: Schweißfunken an der Werft
    if (st.yard?.build && Math.random() < dt * 8) {
      const idx = mods.findIndex((m) => MODULE_MAP[m.def]?.kind === 'shipyard');
      if (idx >= 0) {
        const p = pos(idx);
        const wx = sx + Math.cos(rot) * p.px - Math.sin(rot) * p.py, wy = sy + Math.sin(rot) * p.px + Math.cos(rot) * p.py;
        const [wxw, wzw] = cam.toWorld(wx, wy);
        this.fx.weld(st.sector, wxw, wzw, (unit * 0.8) / cam.zoom);
      }
    }
    ctx.restore();
    if (!core) this.hubIcon(ctx, sx, sy, Math.max(8, unit * 0.55), C.teal, now);
  }

  /** Ein Modul in lokalen Koordinaten (x zeigt vom Kern weg) */
  private drawModule(ctx: CanvasRenderingContext2D, d: ModuleDef, unit: number, now: number, seed: number,
    o: { running: boolean; stall: string; fill: (k: 'Container' | 'Solid' | 'Liquid') => number; yardBusy: boolean }): void {
    const w = unit * 1.0, h = unit * 0.72;
    const lw = Math.max(1, unit * 0.06);
    const neon = (col: string) => {
      ctx.strokeStyle = rgba(col, 0.9);
      ctx.lineWidth = lw;
    };
    /** Neon-Linie ohne teuren Weichzeichner: breiter, blasser Strich unter einem schmalen, hellen */
    const neonStroke = (col: string, glow = true) => {
      if (glow) {
        ctx.strokeStyle = rgba(col, 0.18);
        ctx.lineWidth = lw * 3.2;
        ctx.stroke();
      }
      ctx.strokeStyle = rgba(col, 0.92);
      ctx.lineWidth = lw;
      ctx.stroke();
    };
    ctx.fillStyle = '#0a1721';
    const det = unit >= 16, fine = unit >= 26;
    const thin = Math.max(0.6, lw * 0.55);
    /** Kleines Licht (an/aus) */
    const lamp = (x: number, y: number, on: boolean, c = '#9fffe8', r = Math.max(0.9, unit * 0.035)) => {
      ctx.fillStyle = on ? c : rgba(c, 0.22);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    // Wohn- und Verteidigungsmodule (nur an NPC-Stationen)
    if (d.kind === 'habitat' && this.drawModuleImage(ctx, 'habitat', unit, seed)) return;
    if ((d.kind === 'defence' || d.kind === 'cooling') && this.drawModuleImage(ctx, 'defence', unit, seed, DEFENCE_IMG)) return;
    if (d.kind === 'storage') {
      const col = d.storage === 'Liquid' ? '#5fb4ff' : d.storage === 'Solid' ? '#ffae5c' : '#8fd3ff';
      const n = d.id.endsWith('_l') ? 3 : d.id.endsWith('_m') ? 2 : 1;
      const level = o.fill(d.storage ?? 'Container');
      if (this.drawModuleImage(ctx, d.storage ?? 'Container', unit, seed)) {
        // Füllstand als schmale Leiste entlang der Modulachse
        if (det) {
          const bw = w * 0.7, bh = Math.max(1.4, unit * 0.06);
          ctx.fillStyle = 'rgba(5,11,20,0.8)';
          ctx.fillRect(-bw / 2 - 1, -bh / 2 - 1, bw + 2, bh + 2);
          ctx.fillStyle = rgba(level > 0.92 ? C.amber : col, 0.95);
          ctx.fillRect(-bw / 2, -bh / 2, bw * level, bh);
        }
        return;
      }
      if (d.storage === 'Container') {
        // gestapelte Container: Füllstand leuchtet; nah mit Rippen, Kran und Ladelicht
        const b = unit * 0.3, cols = 2, rows = n;
        const total = cols * rows, lit = Math.round(level * total);
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const x = -b + c * b * 1.05 - b * 0.02, y = (r - (rows - 1) / 2) * b * 1.05 - b / 2;
          const k = r * cols + c;
          ctx.fillStyle = k < lit ? rgba(col, 0.35) : '#0a1721';
          ctx.fillRect(x, y, b, b);
          neon(col);
          ctx.strokeRect(x, y, b, b);
          if (det) {
            // Wellblech-Rippen
            ctx.strokeStyle = rgba(col, k < lit ? 0.5 : 0.25);
            ctx.lineWidth = thin;
            ctx.beginPath();
            const ribs = fine ? 4 : 2;
            for (let q = 1; q <= ribs; q++) { const xx = x + (b * q) / (ribs + 1); ctx.moveTo(xx, y + b * 0.12); ctx.lineTo(xx, y + b * 0.88); }
            ctx.stroke();
          }
        }
        if (det) {
          // Portalkran über dem Stapel, fährt langsam auf und ab
          const top = (-(rows - 1) / 2) * b * 1.05 - b / 2 - b * 0.18;
          const bot = ((rows - 1) / 2) * b * 1.05 + b / 2 + b * 0.18;
          const cy = top + (bot - top) * (0.5 + 0.5 * Math.sin(now / 2200 + seed));
          ctx.strokeStyle = rgba(col, 0.75);
          ctx.lineWidth = thin;
          ctx.beginPath();
          ctx.moveTo(-b * 1.22, top); ctx.lineTo(-b * 1.22, bot);
          ctx.moveTo(b * 1.18, top); ctx.lineTo(b * 1.18, bot);
          ctx.stroke();
          ctx.strokeStyle = rgba('#ffd27a', 0.85);
          ctx.lineWidth = Math.max(0.8, lw * 0.8);
          ctx.beginPath();
          ctx.moveTo(-b * 1.22, cy); ctx.lineTo(b * 1.18, cy);
          ctx.stroke();
          if (fine) lamp(-b * 0.05 + Math.sin(now / 900 + seed) * b * 0.8, cy, true, '#ffd27a');
        }
      } else {
        const r = unit * (0.2 + n * 0.03);
        const offs = n === 3 ? [-0.38, 0, 0.38] : n === 2 ? [-0.21, 0.21] : [0];
        if (det && offs.length > 1) {
          // Verbindungsrohre zwischen den Behältern
          ctx.strokeStyle = rgba(col, 0.4);
          ctx.lineWidth = Math.max(1, lw * 1.4);
          ctx.beginPath();
          ctx.moveTo(r * 0.75, offs[0] * unit); ctx.lineTo(r * 0.75, offs[offs.length - 1] * unit);
          ctx.stroke();
        }
        for (const [oi, off] of offs.entries()) {
          ctx.save();
          ctx.translate(0, off * unit);
          ctx.beginPath();
          if (d.storage === 'Solid') {
            for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
            ctx.closePath();
          } else ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fillStyle = '#0a1721';
          ctx.fill();
          // Füllstand von unten
          ctx.save();
          ctx.clip();
          ctx.fillStyle = rgba(col, 0.32);
          ctx.fillRect(-r, r - 2 * r * level, 2 * r, 2 * r * level);
          if (det && d.storage === 'Liquid' && level > 0.02) {
            // leicht wogende Oberfläche
            const sy = r - 2 * r * level;
            ctx.strokeStyle = rgba(col, 0.8);
            ctx.lineWidth = thin;
            ctx.beginPath();
            for (let q = 0; q <= 8; q++) {
              const xx = -r + (2 * r * q) / 8;
              const yy = sy + Math.sin(now / 500 + q * 1.3 + seed + oi) * r * 0.04;
              q ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
            }
            ctx.stroke();
          }
          ctx.restore();
          neonStroke(col);
          if (d.storage === 'Liquid') {
            ctx.strokeStyle = 'rgba(255,255,255,0.35)';
            ctx.lineWidth = Math.max(0.8, lw * 0.7);
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.65, -Math.PI * 0.85, -Math.PI * 0.55);
            ctx.stroke();
            if (det) {
              // Haltebänder
              ctx.strokeStyle = rgba(col, 0.35);
              ctx.lineWidth = thin;
              ctx.beginPath();
              for (const f of [-0.45, 0.45]) { const hw = Math.sqrt(1 - f * f) * r; ctx.moveTo(-hw, f * r); ctx.lineTo(hw, f * r); }
              ctx.stroke();
            }
            if (fine) {
              // Ventil mit Druckanzeige
              ctx.fillStyle = '#0a1721';
              ctx.beginPath();
              ctx.arc(r * 0.75, 0, r * 0.18, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = rgba(col, 0.9);
              ctx.stroke();
              lamp(r * 0.75, 0, Math.sin(now / 700 + seed + oi * 2) > 0.3, level > 0.92 ? '#ffb547' : '#9fffe8');
            }
          } else if (det) {
            // Silo: innerer Ring und Speichen zur Ladeluke
            ctx.strokeStyle = rgba(col, 0.4);
            ctx.lineWidth = thin;
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = (i / 6) * Math.PI * 2;
              ctx.moveTo(Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32);
              ctx.lineTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
            }
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
            ctx.fillStyle = '#0a1721';
            ctx.fill();
            ctx.strokeStyle = rgba(col, 0.85);
            ctx.stroke();
            if (fine) {
              // Luke dreht sich beim Befüllen
              const a0 = now / 1500 + seed;
              ctx.beginPath();
              ctx.moveTo(Math.cos(a0) * r * 0.3, Math.sin(a0) * r * 0.3);
              ctx.lineTo(-Math.cos(a0) * r * 0.3, -Math.sin(a0) * r * 0.3);
              ctx.stroke();
            }
          }
          ctx.restore();
        }
      }
      if (fine) lamp(-unit * 0.42, -unit * 0.42, Math.sin(now / 600 + seed * 1.3) > 0.5, '#ff6b6b');
      return;
    }
    if (d.kind === 'dock' || d.kind === 'pier') {
      const col = '#a0e6f0';
      if (d.kind === 'dock' && this.drawModuleImage(ctx, 'dock', unit, seed)) {
        // Ganz nah: ab und zu steht ein Schiff im Kartenmaßstab auf einem Landefeld – ein M-Schiff auf einem der drei
        // M-Felder in der Mitte (±0,27 Einheiten entlang der Achse), ein S-Schiff auf einem S-Feld daneben (±0,19 quer)
        if (fine) {
          const cycle = (now / 7000 + seed * 0.37) % 1;
          if (cycle < 0.55) {
            const al = cycle < 0.08 ? cycle / 0.08 : cycle > 0.47 ? (0.55 - cycle) / 0.08 : 1;
            const k = Math.floor(now / 7000 + seed);
            const small = k % 2 === 1;
            const cls = small ? DOCK_S[k % DOCK_S.length] : DOCK_M[k % DOCK_M.length];
            const sprite = mapShipSprite(cls);
            const px = ((k % 3) - 1) * unit * 0.27, py = small ? (k % 4 < 2 ? -1 : 1) * unit * 0.19 : 0;
            const len = SHIP_UNIT[small ? 'S' : 'M'] * unit;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(seed * 1.3);
            ctx.globalAlpha = al;
            if (sprite) ctx.drawImage(sprite.img, -len / 2, -len / 2, len, len);
            else {
              const r = len * 0.45;
              ctx.fillStyle = '#0a1721';
              ctx.beginPath();
              ctx.moveTo(r, 0); ctx.lineTo(-r * 0.7, r * 0.6); ctx.lineTo(-r * 0.4, 0); ctx.lineTo(-r * 0.7, -r * 0.6);
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = rgba(C.trader, 0.9);
              ctx.lineWidth = thin;
              ctx.stroke();
            }
            ctx.restore();
          }
        }
        return;
      }
      if (d.kind === 'pier') {
        // Pier: nur unten ein Anschluss (zum Kern), Arme nach außen; Bild so verschoben, dass der Anschluss an
        // derselben Stelle sitzt wie bei den anderen Modulen
        const img = moduleSprite('pier', seed);
        if (img) {
          const s = unit * PIER_IMG;
          ctx.save();
          ctx.translate(unit * (PIER_PORT * PIER_IMG - MODULE_IMG * 0.475), 0);
          ctx.rotate(Math.PI / 2);
          ctx.drawImage(img, -s / 2, -s / 2, s, s);
          ctx.restore();
          return;
        }
      }
      if (d.kind === 'dock') {
        const r = unit * 0.36;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        neonStroke(col);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
        ctx.stroke();
        if (det) {
          // Landefeld: Markierungen und eine kreisende Anflugleuchte
          ctx.strokeStyle = rgba(col, 0.4);
          ctx.lineWidth = thin;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            ctx.moveTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62);
            ctx.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86);
          }
          ctx.stroke();
          const a = now / 900 + seed;
          ctx.strokeStyle = rgba('#9fffe8', 0.6);
          ctx.lineWidth = Math.max(1, lw);
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.74, a, a + 0.6);
          ctx.stroke();
          // Landekreuz in der Mitte
          ctx.strokeStyle = rgba(col, 0.55);
          ctx.lineWidth = thin;
          ctx.beginPath();
          ctx.moveTo(-r * 0.22, 0); ctx.lineTo(r * 0.22, 0);
          ctx.moveTo(0, -r * 0.22); ctx.lineTo(0, r * 0.22);
          ctx.stroke();
        }
        if (fine) {
          // Ab und zu steht ein kleines Schiff auf dem Feld
          const cycle = (now / 7000 + seed * 0.37) % 1;
          if (cycle < 0.55) {
            const al = cycle < 0.08 ? cycle / 0.08 : cycle > 0.47 ? (0.55 - cycle) / 0.08 : 1;
            ctx.save();
            ctx.rotate(seed * 1.3);
            ctx.globalAlpha = al;
            ctx.fillStyle = '#0a1721';
            ctx.beginPath();
            ctx.moveTo(r * 0.36, 0); ctx.lineTo(-r * 0.24, r * 0.2); ctx.lineTo(-r * 0.14, 0); ctx.lineTo(-r * 0.24, -r * 0.2);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = rgba(C.trader, 0.9);
            ctx.lineWidth = thin;
            ctx.stroke();
            ctx.restore();
          }
        }
        for (let k = 0; k < 3; k++) {
          const on = Math.floor(now / 350 + seed) % 3 === k;
          const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
          ctx.fillStyle = on ? '#9fffe8' : 'rgba(159,255,232,0.25)';
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r, Math.sin(a) * r, Math.max(1, unit * 0.06), 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillRect(-w * 0.5, -h * 0.12, w * 1.1, h * 0.24);
        ctx.fillRect(w * 0.45, -h * 0.7, w * 0.16, h * 1.4);
        ctx.beginPath();
        ctx.rect(-w * 0.5, -h * 0.12, w * 1.1, h * 0.24);
        ctx.rect(w * 0.45, -h * 0.7, w * 0.16, h * 1.4);
        neonStroke(col);
        if (det) {
          // Versorgungsleitung im Steg und Andockklammern am Querarm
          ctx.strokeStyle = rgba(col, 0.4);
          ctx.lineWidth = thin;
          ctx.beginPath();
          ctx.moveTo(-w * 0.45, 0); ctx.lineTo(w * 0.42, 0);
          for (const k of [-1, 1]) {
            const y = k * h * 0.6;
            ctx.moveTo(w * 0.61, y); ctx.lineTo(w * 0.72, y);
            ctx.moveTo(w * 0.72, y - h * 0.08); ctx.lineTo(w * 0.72, y + h * 0.08);
          }
          ctx.stroke();
          // Lauflicht entlang des Stegs
          const t = (now / 1200 + seed * 0.3) % 1;
          lamp(-w * 0.45 + t * w * 0.87, 0, true, '#9fffe8', Math.max(0.8, unit * 0.028));
        }
        if (fine) {
          // Schiff am Liegeplatz, wechselt zwischen oben und unten
          const slot = Math.floor(now / 6000 + seed) % 3;
          if (slot < 2) {
            const y = (slot ? 1 : -1) * h * 0.6;
            ctx.fillStyle = '#0a1721';
            ctx.beginPath();
            ctx.moveTo(w * 1.08, y); ctx.lineTo(w * 0.76, y - h * 0.16); ctx.lineTo(w * 0.8, y); ctx.lineTo(w * 0.76, y + h * 0.16);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = rgba(C.trader, 0.85);
            ctx.lineWidth = thin;
            ctx.stroke();
          }
        }
        for (let k = -1; k <= 1; k++) {
          const on = Math.floor(now / 300 + seed + k) % 3 === 0;
          ctx.fillStyle = on ? '#9fffe8' : 'rgba(159,255,232,0.25)';
          ctx.fillRect(w * 0.53 - 1, k * h * 0.45 - 1, 2.2, 2.2);
        }
      }
      return;
    }
    if (d.kind === 'shipyard') {
      const yardImg = moduleSprite('yard_' + d.yardSize, seed);
      if (yardImg) {
        // Werft als Bild (Anschluss unten, Bucht nach außen offen); baut sie, liegt das Schiff in der Bucht und es sprühen Funken
        const s = unit * YARD_IMG[d.yardSize ?? 'M'];
        ctx.save();
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(yardImg, -s / 2, -s / 2, s, s);
        ctx.restore();
        if (o.yardBusy) {
          const L = s * 0.56, H2 = s * (d.yardSize === 'M' ? 0.13 : 0.2);
          ctx.strokeStyle = rgba(C.trader, 0.55 + 0.25 * Math.sin(now / 300));
          ctx.lineWidth = Math.max(1, lw);
          ctx.beginPath();
          ctx.moveTo(L * 0.45, 0); ctx.lineTo(-L * 0.25, H2); ctx.lineTo(-L * 0.4, 0); ctx.lineTo(-L * 0.25, -H2);
          ctx.closePath();
          ctx.stroke();
          if (fine) {
            for (let k = 0; k < 3; k++) {
              const ph = Math.floor(now / 160 + k * 7 + seed);
              const rnd = Math.sin(ph * 12.9898 + k * 78.233) * 43758.5453;
              const f = rnd - Math.floor(rnd);
              if (f > 0.55) continue;
              ctx.fillStyle = k % 2 ? '#fff4c2' : '#8fe8ff';
              ctx.beginPath();
              ctx.arc(L * 0.4 - (f / 0.55) * L * 0.7, (k - 1) * H2 * 0.7, Math.max(0.8, unit * 0.03), 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        return;
      }
      // Bauportal: zwei Schienen mit Querträgern; nah mit Fachwerk, Laufkran und Schweißfunken
      const col = C.amber;
      const L = unit * (d.yardSize === 'XL' ? 1.5 : d.yardSize === 'L' ? 1.3 : 1.1), H2 = unit * (d.yardSize === 'M' ? 0.42 : 0.55);
      ctx.fillStyle = 'rgba(255,181,71,0.06)';
      ctx.fillRect(-L / 2, -H2, L, H2 * 2);
      ctx.beginPath();
      ctx.moveTo(-L / 2, -H2); ctx.lineTo(L / 2, -H2);
      ctx.moveTo(-L / 2, H2); ctx.lineTo(L / 2, H2);
      ctx.moveTo(-L / 2, -H2); ctx.lineTo(-L / 2, H2);
      neonStroke(col);
      ctx.strokeStyle = rgba(col, 0.45);
      ctx.lineWidth = Math.max(0.8, lw * 0.7);
      for (let k = 1; k < 4; k++) { const x = -L / 2 + (L * k) / 4; ctx.beginPath(); ctx.moveTo(x, -H2); ctx.lineTo(x, H2); ctx.stroke(); }
      if (det) {
        // Fachwerk in den Schienen
        const band = H2 * 0.16;
        ctx.strokeStyle = rgba(col, 0.35);
        ctx.lineWidth = thin;
        ctx.beginPath();
        for (const sgn of [-1, 1]) {
          const y0 = sgn * H2, y1 = sgn * (H2 - band);
          ctx.moveTo(-L / 2, y1); ctx.lineTo(L / 2, y1);
          const seg = fine ? 12 : 6;
          for (let k = 0; k < seg; k++) {
            const xa = -L / 2 + (L * k) / seg, xb = -L / 2 + (L * (k + 1)) / seg;
            ctx.moveTo(xa, k % 2 ? y0 : y1); ctx.lineTo(xb, k % 2 ? y1 : y0);
          }
        }
        ctx.stroke();
        // Laufkran: fährt beim Bauen hin und her, sonst in Parkstellung
        const cx = o.yardBusy ? Math.sin(now / 1800 + seed) * L * 0.38 : L * 0.42;
        ctx.strokeStyle = rgba('#ffd27a', 0.9);
        ctx.lineWidth = Math.max(1, lw);
        ctx.beginPath();
        ctx.moveTo(cx, -H2 * 1.08); ctx.lineTo(cx, H2 * 1.08);
        ctx.stroke();
        if (o.yardBusy) {
          const hy = Math.sin(now / 700 + seed * 2) * H2 * 0.5;
          ctx.fillStyle = '#ffd27a';
          ctx.fillRect(cx - unit * 0.04, hy - unit * 0.04, unit * 0.08, unit * 0.08);
        }
      }
      if (o.yardBusy) {
        // Schiff im Portal
        ctx.strokeStyle = rgba(C.trader, 0.55 + 0.25 * Math.sin(now / 300));
        ctx.lineWidth = Math.max(1, lw);
        ctx.beginPath();
        ctx.moveTo(L * 0.35, 0); ctx.lineTo(-L * 0.25, H2 * 0.6); ctx.lineTo(-L * 0.35, 0); ctx.lineTo(-L * 0.25, -H2 * 0.6);
        ctx.closePath();
        ctx.stroke();
        if (fine) {
          // Schweißfunken an wechselnden Stellen der Hülle
          for (let k = 0; k < 3; k++) {
            const ph = Math.floor(now / 160 + k * 7 + seed);
            const rnd = Math.sin(ph * 12.9898 + k * 78.233) * 43758.5453;
            const f = rnd - Math.floor(rnd);
            if (f > 0.55) continue;
            const t = f / 0.55;
            const x = L * 0.35 - t * L * 0.6, y = (k - 1) * H2 * 0.3 * (1 - t * 0.3);
            ctx.fillStyle = k % 2 ? '#fff4c2' : '#8fe8ff';
            ctx.beginPath();
            ctx.arc(x, y, Math.max(0.8, unit * 0.03), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      if (fine) {
        // Warnlichter an den Portalecken
        const on = Math.sin(now / 450 + seed) > 0.4;
        lamp(-L / 2, -H2, on, '#ffb547');
        lamp(-L / 2, H2, !on, '#ffb547');
      }
      return;
    }
    // Produktion: Bauart nach Warentyp, Details wachsen mit dem Zoom
    const col = d.ware ? WARES[d.ware].color : C.teal;
    const kind = productionKind(d.ware);
    const stalled = o.stall === 'input' || o.stall === 'heat' ? C.red : o.stall === 'storage' ? C.amber : '';
    if (this.drawModuleImage(ctx, kind, unit, seed)) {
      // Stillstand: Modul abgedunkelt; rot (fehlende Eingänge) oder gelb (Lager voll) blinkender Rahmen
      if (!o.running) {
        ctx.fillStyle = 'rgba(5,11,20,0.35)';
        roundRect(ctx, -w * 0.5, -h * 0.4, w, h * 0.8, unit * 0.1);
        ctx.fill();
      }
      if (stalled) {
        roundRect(ctx, -w * 0.53, -h * 0.45, w * 1.06, h * 0.9, unit * 0.12);
        ctx.strokeStyle = rgba(stalled, 0.2 + 0.5 * (Math.sin(now / 220 + seed) > 0 ? 1 : 0));
        ctx.lineWidth = Math.max(1, unit * 0.03);
        ctx.stroke();
      }
      if (fine && d.ware) {
        const t = ctx.getTransform();
        ctx.save();
        ctx.rotate(-Math.atan2(t.b, t.a));
        drawWareGlyph(ctx, d.ware, Math.min(h * 0.5, 26), col, o.running ? 1 : 0.6);
        ctx.restore();
      }
      return;
    }
    if (kind === 'solar') {
      // Solarflügel mit wanderndem Glanz und Zellenraster
      for (const sgn of [-1, 1]) {
        const y0 = sgn < 0 ? -h * 1.15 : h * 0.55;
        ctx.fillStyle = '#0a2240';
        ctx.fillRect(-w * 0.55, y0, w * 1.1, h * 0.6);
        ctx.strokeStyle = 'rgba(120,190,255,0.55)';
        ctx.lineWidth = Math.max(0.8, lw * 0.8);
        ctx.strokeRect(-w * 0.55, y0, w * 1.1, h * 0.6);
        ctx.beginPath();
        const cols = fine ? 8 : 4;
        for (let k = 1; k < cols; k++) { const x = -w * 0.55 + (w * 1.1 * k) / cols; ctx.moveTo(x, y0); ctx.lineTo(x, y0 + h * 0.6); }
        if (det) { ctx.moveTo(-w * 0.55, y0 + h * 0.3); ctx.lineTo(w * 0.55, y0 + h * 0.3); }
        ctx.stroke();
        const gx = ((now / 2600 + seed * 0.3) % 1.6 - 0.3) * w * 1.1 - w * 0.55;
        if (gx > -w * 0.55 && gx < w * 0.55) {
          ctx.fillStyle = 'rgba(200,235,255,0.35)';
          ctx.fillRect(gx, y0, Math.max(1, w * 0.08), h * 0.6);
        }
      }
    }
    if (kind === 'bio') {
      // Biokuppeln: zwei Glaskuppeln mit Rippen, darin grünes Leuchten
      const r = h * 0.5;
      for (const cx of [-w * 0.24, w * 0.24]) {
        ctx.beginPath();
        ctx.arc(cx, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = '#0a1d1a';
        ctx.fill();
        const glow = 0.18 + 0.1 * Math.sin(now / 1400 + seed + cx);
        ctx.fillStyle = rgba(col, o.running ? glow : 0.08);
        ctx.fill();
        neonStroke(col, o.running);
        if (det) {
          ctx.strokeStyle = rgba(col, 0.4);
          ctx.lineWidth = Math.max(0.6, lw * 0.6);
          ctx.beginPath();
          for (let k = -1; k <= 1; k++) { ctx.moveTo(cx + k * r * 0.5, -r * Math.sqrt(1 - (k * 0.5) ** 2)); ctx.lineTo(cx + k * r * 0.5, r * Math.sqrt(1 - (k * 0.5) ** 2)); }
          ctx.moveTo(cx - r, 0); ctx.lineTo(cx + r, 0);
          ctx.stroke();
        }
      }
      // Verbindungsgang
      ctx.fillStyle = '#0a1721';
      ctx.fillRect(-w * 0.06, -h * 0.1, w * 0.12, h * 0.2);
    } else if (kind === 'arms') {
      // Rüstwerk: Sechseckbau mit rotierendem Feldring
      const r = h * 0.62;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath();
      ctx.fillStyle = '#0a1721';
      ctx.fill();
      neonStroke(col, o.running);
      if (det) {
        ctx.save();
        ctx.rotate(o.running ? now / 1600 + seed : seed);
        ctx.setLineDash([r * 0.35, r * 0.25]);
        ctx.strokeStyle = rgba(col, 0.55);
        ctx.lineWidth = Math.max(0.8, lw * 0.8);
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    } else {
      roundRect(ctx, -w / 2, -h / 2, w, h, unit * 0.14);
      ctx.fillStyle = '#0a1721';
      ctx.fill();
      neonStroke(col, o.running);
      if (det && kind === 'smelter') {
        // Schlote mit glühender Hitze
        for (const [cx, cy] of [[-w * 0.3, -h * 0.22], [-w * 0.3, h * 0.22]]) {
          const heat = o.running ? 0.45 + 0.3 * Math.sin(now / 300 + seed + cy) : 0.12;
          ctx.beginPath();
          ctx.arc(cx, cy, h * 0.16, 0, Math.PI * 2);
          ctx.fillStyle = rgba('#ff8a3c', heat);
          ctx.fill();
          ctx.strokeStyle = rgba(col, 0.8);
          ctx.lineWidth = Math.max(0.7, lw * 0.7);
          ctx.stroke();
        }
      } else if (det && kind === 'chem') {
        // Kugeltanks mit Füllstand und Rohrleitung
        ctx.strokeStyle = rgba(col, 0.5);
        ctx.lineWidth = Math.max(0.7, lw * 0.6);
        ctx.beginPath();
        ctx.moveTo(-w * 0.32, 0); ctx.lineTo(w * 0.02, 0);
        ctx.stroke();
        for (const cy of [-h * 0.22, h * 0.22]) {
          const r = h * 0.17;
          ctx.beginPath();
          ctx.arc(-w * 0.3, cy, r, 0, Math.PI * 2);
          ctx.fillStyle = '#0a1721';
          ctx.fill();
          ctx.save();
          ctx.clip();
          const lv = 0.4 + 0.35 * Math.sin(now / 2400 + seed + cy);
          ctx.fillStyle = rgba(col, 0.4);
          ctx.fillRect(-w * 0.3 - r, cy + r - 2 * r * lv, 2 * r, 2 * r * lv);
          ctx.restore();
          ctx.strokeStyle = rgba(col, 0.85);
          ctx.lineWidth = Math.max(0.7, lw * 0.7);
          ctx.stroke();
        }
      } else if (det && kind === 'fab') {
        // Fertigungshalle: Fensterraster, einzelne Fenster flackern
        const cols = fine ? 4 : 3, rows = 2;
        const fw = w * 0.11, fh = h * 0.14;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          const on = o.running && (Math.sin(now / 700 + seed * 3 + r * 5 + c * 2.3) > -0.4);
          ctx.fillStyle = on ? rgba(col, 0.55) : 'rgba(255,255,255,0.06)';
          ctx.fillRect(-w * 0.4 + c * fw * 1.5, (r ? h * 0.08 : -h * 0.3), fw, fh);
        }
        if (d.ware === 'scanningarrays') {
          ctx.strokeStyle = rgba(col, 0.85);
          ctx.lineWidth = Math.max(0.7, lw * 0.7);
          ctx.beginPath();
          ctx.arc(w * 0.62, 0, h * 0.28, -Math.PI / 2, Math.PI / 2);
          ctx.moveTo(w * 0.5, 0); ctx.lineTo(w * 0.78, 0);
          ctx.stroke();
        }
      }
    }
    // Leuchtband am Rand: läuft, wenn produziert wird; rot bei fehlenden Eingängen, gelb bei vollem Lager
    const bx = -w * 0.36, bw = w * 0.72, bh = h * (det ? 0.12 : 0.22), by = det ? h * 0.5 - bh * 1.6 : -bh / 2;
    if (kind !== 'bio' || det) {
      const y = kind === 'bio' ? h * 0.52 : by;
      ctx.fillStyle = stalled ? rgba(stalled, 0.35 + 0.35 * (Math.sin(now / 220 + seed) > 0 ? 1 : 0)) : rgba(col, o.running ? 0.28 : 0.15);
      ctx.fillRect(bx, y, bw, bh);
      if (o.running && !stalled) {
        const x = bx + ((now / 900 + seed * 0.37) % 1) * (bw - bw * 0.22);
        ctx.fillStyle = rgba(col, 0.35);
        ctx.fillRect(x - bw * 0.04, y - bh * 0.4, bw * 0.3, bh * 1.8);
        ctx.fillStyle = col;
        ctx.fillRect(x, y, bw * 0.22, bh);
      }
    }
    // Positionslichter an den Ecken
    if (det) {
      const blink = Math.sin(now / 500 + seed * 1.7) > 0.6;
      ctx.fillStyle = blink ? '#ff6b6b' : 'rgba(255,107,107,0.25)';
      ctx.fillRect(w * 0.44, -h * 0.46, Math.max(1.2, unit * 0.05), Math.max(1.2, unit * 0.05));
      ctx.fillStyle = !blink ? '#6bffb0' : 'rgba(107,255,176,0.25)';
      ctx.fillRect(w * 0.44, h * 0.46 - Math.max(1.2, unit * 0.05), Math.max(1.2, unit * 0.05), Math.max(1.2, unit * 0.05));
    }
    // Ganz nah: Warensymbol aufrecht auf dem Modul
    if (fine && d.ware) {
      const t = ctx.getTransform();
      const ang = Math.atan2(t.b, t.a);
      ctx.save();
      ctx.translate(kind === 'bio' ? 0 : w * 0.16, kind === 'bio' ? 0 : -h * 0.05);
      ctx.rotate(-ang);
      drawWareGlyph(ctx, d.ware, Math.min(h * 0.62, 30), col, o.running ? 1 : 0.6);
      ctx.restore();
    }
  }

  /**
   * Verbindungsrohr im Split-Stil entlang einer Bézierkurve von Anschluss zu Anschluss: dunkler Mantel, rote
   * Panzerringe, Messingleitung und Lauflicht; im Bau blasser, geplant nur als gestrichelter Umriss.
   */
  private drawTube(ctx: CanvasRenderingContext2D, c: [number, number][], unit: number, mode: 'solid' | 'build' | 'plan', now: number): void {
    const P = c.map(([x, y]) => [x * unit, y * unit]);
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(P[0][0], P[0][1]);
      ctx.bezierCurveTo(P[1][0], P[1][1], P[2][0], P[2][1], P[3][0], P[3][1]);
    };
    const wTube = Math.max(1.5, unit * 0.2);
    ctx.save();
    ctx.lineCap = 'butt';
    if (mode === 'plan') {
      path();
      ctx.setLineDash([Math.max(2, unit * 0.12), Math.max(2, unit * 0.1)]);
      ctx.strokeStyle = 'rgba(255,170,120,0.35)';
      ctx.lineWidth = Math.max(1, unit * 0.04);
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (mode === 'build') ctx.globalAlpha *= 0.7;
    // Mantel mit dunklem Rand und hellerer Mitte
    path();
    ctx.strokeStyle = '#141619';
    ctx.lineWidth = wTube * 1.25;
    ctx.stroke();
    path();
    ctx.strokeStyle = '#4a4d52';
    ctx.lineWidth = wTube;
    ctx.stroke();
    path();
    ctx.strokeStyle = '#6d7076';
    ctx.lineWidth = wTube * 0.45;
    ctx.stroke();
    // Punkte entlang der Kurve (gleichmäßig nach Länge) für Ringe und Lichter
    const pt = (t: number) => {
      const m = 1 - t, w = [m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t];
      return [w.reduce((s, v, i) => s + v * P[i][0], 0), w.reduce((s, v, i) => s + v * P[i][1], 0)];
    };
    const samples: number[][] = [];
    let len = 0;
    for (let i = 0; i <= 40; i++) {
      const q = pt(i / 40);
      if (i) len += Math.hypot(q[0] - samples[i - 1][0], q[1] - samples[i - 1][1]);
      samples.push([q[0], q[1], len]);
    }
    const at = (dist: number) => {
      for (let i = 1; i < samples.length; i++) {
        if (samples[i][2] >= dist) {
          const a = samples[i - 1], b = samples[i];
          const f = (dist - a[2]) / Math.max(1e-6, b[2] - a[2]);
          return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
        }
      }
      const a = samples[samples.length - 2], b = samples[samples.length - 1];
      return { x: b[0], y: b[1], ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    };
    // Messingleitung seitlich am Rohr
    if (unit >= 14) {
      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) {
        const a = at(samples[i][2]);
        const ox = -Math.sin(a.ang) * wTube * 0.3, oy = Math.cos(a.ang) * wTube * 0.3;
        i ? ctx.lineTo(a.x + ox, a.y + oy) : ctx.moveTo(a.x + ox, a.y + oy);
      }
      ctx.strokeStyle = '#b8873a';
      ctx.lineWidth = Math.max(0.6, unit * 0.025);
      ctx.stroke();
    }
    // Rote Panzerringe in festen Abständen, Kragen an beiden Enden
    const step = unit * 0.32;
    const rings = Math.max(1, Math.round(len / step));
    for (let k = 0; k <= rings; k++) {
      const a = at((len * k) / rings);
      const end = k === 0 || k === rings;
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.ang);
      const rw = end ? unit * 0.09 : unit * 0.06, rh = wTube * (end ? 0.78 : 0.66);
      ctx.fillStyle = end ? '#2a2c30' : '#c8382c';
      ctx.fillRect(-rw / 2, -rh, rw, rh * 2);
      if (end && unit >= 14) {
        ctx.fillStyle = '#ffb547';
        ctx.fillRect(-rw * 0.2, -rh * 0.85, rw * 0.4, rh * 0.25);
        ctx.fillRect(-rw * 0.2, rh * 0.6, rw * 0.4, rh * 0.25);
      }
      ctx.restore();
    }
    // Lauflicht: Waren fließen durchs Rohr
    if (mode === 'solid' && unit >= 10) {
      const a = at(((now / 1600) % 1) * len);
      ctx.fillStyle = 'rgba(255,190,90,0.9)';
      ctx.beginPath();
      ctx.arc(a.x, a.y, Math.max(0.8, unit * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Modulbild (Anschlüsse oben/unten im Bild) entlang der Modulachse zeichnen; false, wenn es keins gibt */
  private drawModuleImage(ctx: CanvasRenderingContext2D, kind: string, unit: number, seed: number, size = MODULE_IMG): boolean {
    const img = moduleSprite(kind, seed);
    if (!img) return false;
    const s = unit * size;
    ctx.save();
    // Bild oben = vom Kern weg (+x)
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, -s / 2, -s / 2, s, s);
    ctx.restore();
    return true;
  }

  private drawShipGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, heading: number, size: number, color: string, own: boolean, alpha = 1): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.beginPath();
    ctx.moveTo(size * 1.3, 0);
    ctx.lineTo(-size * 0.9, size * 0.8);
    ctx.lineTo(-size * 0.45, 0);
    ctx.lineTo(-size * 0.9, -size * 0.8);
    ctx.closePath();
    if (own) {
      ctx.strokeStyle = rgba(color, 0.25);
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  /** Eigene Schiffe: Umriss je Klasse im Neon-Stil, flackerndes Triebwerk im Flug */
  /** Zeichnet ein eigenes Schiff; Rückgabe: Halbmesser des Gezeichneten (für Auswahlring und Ladungspunkt) */
  /**
   * Großschiff: echtes Schiffsbild in erkennbarer Größe, sein Wirkungskreis und was es gerade tut (Zoll, Messstrahl,
   * Beschlagnahme, Fraß am Feld)
   */
  private drawBig(ctx: CanvasRenderingContext2D, cam: Camera, state: GameState, h: Hostile, x: number, y: number, sel: boolean, shipS: number, now: number): void {
    const b = h.big!, F = FOES[b.id], col = F.shield, z = cam.zoom, work = h.phase === 'attack', t = now / 1000;
    // in der Szene ist es Hauptdarsteller: groß, ohne Marken und Balken
    const L = this.cine ? Math.min(cam.w, cam.h) * (F.m > 200 ? 0.62 : 0.4) : Math.max(34 * shipS + 6 * Math.sqrt(F.m / 60), shipLength(b.id === 'senkblei' ? 'L' : 'M', z) * 1.1), pulse = now ? 0.5 + 0.5 * Math.sin(t * 2.2 + h.id) : 0.6;
    ctx.save();
    // Wirkungskreis
    const R = (b.id === 'rate' ? TOLL.r : b.id === 'khaak' ? 15 : 0) * z;
    if (R && work) {
      const g = ctx.createRadialGradient(x, y, R * 0.55, x, y, R); g.addColorStop(0, rgba(col, 0)); g.addColorStop(1, rgba(col, 0.13));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = rgba(col, 0.5); ctx.lineWidth = 1.2; ctx.setLineDash([9, 7]); ctx.lineDashOffset = -t * 9; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    const st = b.at.station ? state.stations.find((q) => q.id === b.at.station) : undefined;
    if (st && work && !b.run) {
      const [sx, sy] = cam.toScreen(st.x, st.z), a = Math.atan2(sy - y, sx - x), d = Math.hypot(sx - x, sy - y);
      ctx.globalCompositeOperation = 'lighter';
      if (b.id === 'richtmass') {
        // Messstrahl: ein Fächer, der die Station Handbreit für Handbreit abtastet
        const w = 0.34 * Math.sin(t * 0.8), g = ctx.createLinearGradient(x, y, sx, sy); g.addColorStop(0, rgba(col, 0.75)); g.addColorStop(1, rgba(col, 0.08));
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a + w - 0.03) * d * 1.2, y + Math.sin(a + w - 0.03) * d * 1.2); ctx.lineTo(x + Math.cos(a + w + 0.03) * d * 1.2, y + Math.sin(a + w + 0.03) * d * 1.2); ctx.fill();
        ctx.strokeStyle = rgba('#dfe9ff', 0.6); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a + w) * d * 1.15, y + Math.sin(a + w) * d * 1.15); ctx.stroke();
      } else for (let i = 0; i < 5; i++) {
        // Frachtkapseln auf dem Weg von der Station zur Fregatte
        const f = (t * 0.09 + i / 5) % 1, px = sx + (x - sx) * f, py = sy + (y - sy) * f, r = 1.7 * shipS + 0.6;
        ctx.fillStyle = rgba('#ffd9a0', 0.9 * Math.sin(f * Math.PI)); ctx.fillRect(px - r, py - r, r * 2, r * 2);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    const tgt = h.target ? state.ships.find((q) => q.id === h.target && q.sector === h.sector) : undefined;
    if (tgt) { const [tx, ty] = cam.toScreen(tgt.x, tgt.z); ctx.setLineDash([4, 6]); ctx.lineDashOffset = -now / 40; ctx.strokeStyle = rgba(col, 0.75); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([]); }
    // Warnring: Winkelmarken statt Kreis, damit man ihn nicht für eine Rotte hält
    const q = L * 0.62 + 3 * pulse, k = q * 0.34;
    if (!this.cine) {
    ctx.strokeStyle = rgba(sel ? '#ffffff' : col, sel ? 0.95 : 0.55 + 0.35 * pulse); ctx.lineWidth = sel ? 2.2 : 1.7; ctx.beginPath();
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.moveTo(x + i * q, y + j * (q - k)); ctx.lineTo(x + i * q, y + j * q); ctx.lineTo(x + i * (q - k), y + j * q); }
    ctx.stroke();
    }
    const sp = enemySprite(F.art, F.side);
    if (sp) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(h.heading + Math.PI / 2);
      if (h.path.length && now) { ctx.fillStyle = rgba(sp.engines.color, 0.75); const fl = 0.75 + 0.25 * Math.sin(now / 45); for (const fx of sp.engines.xs) { ctx.beginPath(); ctx.moveTo((fx - 0.03) * L, sp.engines.y * L); ctx.lineTo((fx + 0.03) * L, sp.engines.y * L); ctx.lineTo(fx * L, (sp.engines.y + 0.24 * fl) * L); ctx.fill(); } }
      ctx.imageSmoothingQuality = 'high'; ctx.drawImage(sp.img, -L / 2, -L / 2, L, L); ctx.restore();
    } else this.drawShipGlyph(ctx, x, y, h.heading, 6 * shipS, col, true);
    // Begleitung
    for (let i = 0; i < b.wing[0] + b.wing[1] + b.wing[2]; i++) { const a = h.heading + Math.PI + (i % 2 ? 1 : -1) * (0.5 + 0.28 * (i >> 1)), d = L * 0.72; this.drawShipGlyph(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d, h.heading, (i < b.wing[0] ? 2.4 : 3.4) * shipS, col, true); }
    const hull = hostileHp(h) / h.power;
    if (hull < 0.995 && !this.cine) { const w = L * 0.8; ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x - w / 2, y + q + 4, w, 3.4); ctx.fillStyle = hull > 0.5 ? '#ff9a6a' : '#ff5a46'; ctx.fillRect(x - w / 2, y + q + 4, w * hull, 3.4); }
    ctx.restore();
    this.labels.push({ text: `${bigName(b.id)} · ${bigDoing(state, h)}`, x, ys: [y + q + 16, y - q - 10], size: 12, color: rgba(col, 1), weight: 700, prio: 6, minRel: 0, force: true });
  }

  /** Reiseantrieb: Beim Laden sammelt sich Licht am Heck, im Reiseflug zieht das Schiff einen langen Schweif – je schneller, desto länger */
  private drawReise(ctx: CanvasRenderingContext2D, s: Fliegend, x: number, y: number, r: number, now: number): void {
    const lade = antriebStand(s), t = lade == null ? reiseAnteil(s) : 0;
    if (lade == null && t < 0.04) return;
    const hx = x - Math.cos(s.heading) * r * 0.95, hy = y - Math.sin(s.heading) * r * 0.95;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (lade != null) {
      const R = r * (0.35 + 0.75 * lade) * (now ? 1 + 0.08 * Math.sin(now / 60) : 1), g = ctx.createRadialGradient(hx, hy, 0, hx, hy, R);
      g.addColorStop(0, `rgba(235,252,255,${0.35 + 0.6 * lade})`);
      g.addColorStop(0.35, `rgba(120,215,255,${0.2 + 0.45 * lade})`);
      g.addColorStop(1, 'rgba(60,150,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(hx, hy, R, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.translate(hx, hy);
      ctx.rotate(s.heading);
      const L = r * (0.8 + 4.6 * t), b = r * 0.26, g = ctx.createLinearGradient(0, 0, -L, 0);
      g.addColorStop(0, `rgba(225,250,255,${0.75 * t})`);
      g.addColorStop(0.2, `rgba(110,205,255,${0.5 * t})`);
      g.addColorStop(1, 'rgba(60,140,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -b);
      ctx.quadraticCurveTo(-L * 0.35, -b * 0.7, -L, 0);
      ctx.quadraticCurveTo(-L * 0.35, b * 0.7, 0, b);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  private drawShip(ctx: CanvasRenderingContext2D, cls: string, x: number, y: number, heading: number, size: number, color: string, alpha: number, moving: boolean, now: number, seed: number): number {
    const sprite = mapShipSprite(cls);
    // KI-Bild im selben Maßstab wie die Stationsmodule: ein S-Schiff passt auf einen S-Landeplatz des Andockmoduls,
    // ein M-Schiff auf einen M-Platz; L rund 3,5-mal so lang wie M. Ist es dafür noch zu klein, zeigt die Karte das
    // Symbol und blendet beim Heranzoomen weich zum Bild über.
    const L = sprite ? Math.max(this.heroL, shipLength(SHIP_MAP[cls]?.size ?? 'M', this.lastZoom)) : 0;
    const t = sprite ? Math.max(0, Math.min(1, (L - SPRITE_MIN) / SPRITE_FADE)) : 0;
    if (sprite && t < 1) {
      // noch zu klein fürs Bild: kleiner Marker (je Klasse etwas größer), damit nichts größer wirkt als es ist
      const g = { S: 3, M: 3.6, L: 4.4, XL: 5.2 }[SHIP_MAP[cls]?.size ?? 'M'];
      this.drawShipGlyph(ctx, x, y, heading, g, color, true, alpha * (1 - t));
      if (t <= 0) return g;
    } else if (size < 3.2) { this.drawShipGlyph(ctx, x, y, heading, size, color, true, alpha); return size; }
    if (sprite && t > 0) {
      ctx.save();
      ctx.globalAlpha = alpha * t;
      ctx.translate(x, y);
      ctx.rotate(heading + Math.PI / 2);
      if (moving) {
        const fl = 0.75 + 0.25 * Math.sin(now / 45 + seed);
        const { xs, y: ey, color: fc } = sprite.engines;
        ctx.fillStyle = rgba(fc, 0.75);
        for (const fx of xs) {
          ctx.beginPath();
          ctx.moveTo(fx * L - L * 0.035, ey * L);
          ctx.lineTo(fx * L + L * 0.035, ey * L);
          ctx.lineTo(fx * L, ey * L + L * (0.12 + 0.1 * fl));
          ctx.closePath();
          ctx.fill();
        }
      }
      // nicht quadratische Bilder (Raptor) im eigenen Seitenverhältnis, Länge = Bildhöhe
      const ar = sprite.img.naturalHeight ? sprite.img.naturalWidth / sprite.img.naturalHeight : 1;
      ctx.drawImage(sprite.img, (-L * ar) / 2, -L / 2, L * ar, L);
      ctx.restore();
      return Math.max(4.4, L * 0.4);
    }
    const shape = SHIP_SHAPES[cls] ?? SHIP_SHAPES.boa;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(heading);
    if (moving) {
      const fl = 0.75 + 0.25 * Math.sin(now / 45 + seed);
      const len = size * (1.2 + fl * 0.9);
      const x0 = shape.tail * size;
      const g = ctx.createLinearGradient(x0, 0, x0 - len, 0);
      g.addColorStop(0, rgba('#ffffff', 0.9));
      g.addColorStop(0.25, rgba(color, 0.7));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x0, -size * 0.28);
      ctx.lineTo(x0 - len, 0);
      ctx.lineTo(x0, size * 0.28);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    shape.hull.forEach(([px, py], i) => (i ? ctx.lineTo(px * size, py * size) : ctx.moveTo(px * size, py * size)));
    ctx.closePath();
    ctx.fillStyle = '#081520';
    ctx.fill();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = rgba(color, 0.2);
    ctx.lineWidth = Math.max(1, size * 0.17) * 3.2;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, size * 0.17);
    ctx.stroke();
    // Details: Frachtmodule, Tank, Abbaukrallen
    ctx.lineWidth = Math.max(0.8, size * 0.1);
    ctx.strokeStyle = rgba(color, 0.65);
    if (shape.pods) {
      for (const [px, py, pw, ph] of shape.pods) ctx.strokeRect(px * size, py * size, pw * size, ph * size);
    }
    if (shape.tank) {
      ctx.beginPath();
      ctx.arc(shape.tank[0] * size, 0, shape.tank[1] * size, 0, Math.PI * 2);
      ctx.fillStyle = rgba(color, 0.25);
      ctx.fill();
      ctx.stroke();
    }
    // Cockpit-Licht
    ctx.fillStyle = '#e8fffb';
    ctx.beginPath();
    ctx.arc(shape.nose * size * 0.72, 0, Math.max(0.8, size * 0.12), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return size;
  }

  private trail(id: string, sector: string, x: number, z: number, dt: number): void {
    let t = this.trails.get(id);
    if (!t || t.sector !== sector) {
      t = { pts: [], acc: 0, sector };
      this.trails.set(id, t);
    }
    t.acc += dt;
    const last = t.pts[t.pts.length - 1];
    if (!last || (t.acc > 0.08 && Math.hypot(last.x - x, last.z - z) > 0.3)) {
      if (last && Math.hypot(last.x - x, last.z - z) > 60) t.pts = [];
      t.pts.push({ x, z });
      t.acc = 0;
      if (t.pts.length > 16) t.pts.shift();
    }
  }

  private drawTrail(ctx: CanvasRenderingContext2D, cam: Camera, id: string, color: string, alpha: number, scale = 1): void {
    const t = this.trails.get(id);
    if (!t || t.pts.length < 2) return;
    ctx.lineCap = 'round';
    for (let i = 1; i < t.pts.length; i++) {
      const [x1, y1] = cam.toScreen(t.pts[i - 1].x, t.pts[i - 1].z);
      const [x2, y2] = cam.toScreen(t.pts[i].x, t.pts[i].z);
      ctx.strokeStyle = rgba(color, (i / t.pts.length) * alpha * 0.6);
      ctx.lineWidth = (0.6 + (i / t.pts.length) * 1.4) * Math.min(1.3, scale);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }

  private cleanupTrails(state: GameState): void {
    if (this.trails.size < 150) return;
    const alive = new Set([...state.ships.map((s) => s.id), ...state.npcs.map((n) => n.id)]);
    for (const k of this.trails.keys()) if (!alive.has(k)) this.trails.delete(k);
  }

  /** Abbau: Mineral-Miner mit pulsierendem Laser und Splittern, Gassammler mit Sog-Kegel und Gasteilchen */
  private drawMining(ctx: CanvasRenderingContext2D, sh: Ship, sx: number, sy: number, cam: Camera, now: number, s: number, dt: number): void {
    const info = fieldById(sh.miningField);
    if (!info) return;
    const color = WARES[info.field.ware].color;
    const h = hashStr(sh.id);
    const a = ((h % 360) * Math.PI) / 180 + Math.sin(now / 900 + h) * 0.4;
    const rel = cam.zoom / (cam.fitZoom || 1);
    // Herausgezoomt kein Abbau-Effekt (Laser, Glanzpunkt, Teilchen) – die Karte bleibt ruhig
    if (rel < 1.6) return;
    // Abbaustrahl kurz und fein: Länge an der Schiffsgröße orientiert, damit bei mittlerem Zoom nichts überdeckt wird
    let len = Math.max(6, Math.min(70, 8 * s + cam.zoom * 1.3));
    let tx = sx + Math.cos(a) * len, ty = sy + Math.sin(a) * len;
    // Nah herangezoomt: der Laser trifft einen echten Brocken (etwas größer als das Schiff, fest im Raum)
    const shipPx = shipLength(SHIP_MAP[sh.cls]?.size ?? 'S', cam.zoom);
    if (!isGas(info.field.ware) && shipPx * 1.3 >= 6) {
      const a0 = ((h % 360) * Math.PI) / 180;
      const rd = shipPx * (1.1 + (h % 5) * 0.08);
      const dist = shipPx * 0.55 + rd * 0.55 + 4;
      const rx = sx + Math.cos(a0) * dist, ry = sy + Math.sin(a0) * dist;
      drawMiningRock(ctx, rx, ry, rd, info.field.ware, h);
      len = dist - rd * 0.3;
      tx = sx + Math.cos(a0 + Math.sin(now / 900 + h) * 0.12) * len;
      ty = sy + Math.sin(a0 + Math.sin(now / 900 + h) * 0.12) * len;
    }
    if (isGas(info.field.ware)) {
      // Gas: zarter Sog-Schleier, in den feine Fäden eingesogen werden
      const spread = len * 0.4;
      const nx = -Math.sin(a), ny = Math.cos(a);
      const g = ctx.createLinearGradient(sx, sy, tx, ty);
      g.addColorStop(0, rgba(color, 0.14));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(tx + nx * spread * 0.4, ty + ny * spread * 0.4, tx + nx * spread, ty + ny * spread);
      ctx.lineTo(tx - nx * spread, ty - ny * spread);
      ctx.quadraticCurveTo(tx - nx * spread * 0.4, ty - ny * spread * 0.4, sx, sy);
      ctx.fill();
      if (Math.random() < dt * 14) {
        const k = (Math.random() - 0.5) * 2;
        const far = 1 + Math.random() * 0.5;
        const [wx, wz] = cam.toWorld(sx + Math.cos(a) * len * far + nx * spread * k, sy + Math.sin(a) * len * far + ny * spread * k);
        this.fx.suck(sh.sector, wx, wz, sh.x, sh.z, color);
      }
      return;
    }
    // Erz: feiner Laser, kleiner Glanz an der Abbaustelle, unförmige Bröckchen
    const flick = 0.5 + 0.5 * Math.sin(now / 60 + h);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.strokeStyle = rgba(color, 0.1 + flick * 0.1);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.strokeStyle = rgba(color, 0.45 + flick * 0.4);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    // Glanz als kleiner Lichtstern statt Kugel
    const gl = 1.2 + flick * 1.3;
    ctx.strokeStyle = rgba('#ffffff', 0.5 + flick * 0.4);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(tx - gl, ty); ctx.lineTo(tx + gl, ty);
    ctx.moveTo(tx, ty - gl); ctx.lineTo(tx, ty + gl);
    ctx.stroke();
    if (Math.random() < dt * 7) {
      const [wx, wz] = cam.toWorld(tx, ty);
      this.fx.debris(sh.sector, wx, wz, color);
    }
  }

  /** Warenflüsse: gemessene Mengen; ist eine Station ausgewählt, treten die übrigen Flüsse zurück */
  private drawFlows(ctx: CanvasRenderingContext2D, state: GameState, ui: UIState, cam: Camera, now: number, motion: boolean): void {
    const selStation = ui.selection?.kind === 'station' ? ui.selection.id : '';
    const rel = cam.zoom / (cam.fitZoom || 1);
    const s = cam.iconScale();
    // Flüsse ändern sich langsam: höchstens alle 0,3 s neu ermitteln
    if (this.flowCache.sector !== ui.sector || this.flowCache.state !== state || now - this.flowCache.at > 300 || now < this.flowCache.at) {
      this.flowCache = { sector: ui.sector, state, at: now, flows: sectorFlows(state, ui.sector, (w) => WARES[w]?.volume ?? 1) };
    }
    const flows = this.flowCache.flows.filter((f) => !ui.flowWares.length || ui.flowWares.includes(f.ware));
    // Mehrere Waren zwischen denselben Orten: nebeneinander gefächert
    const lane = new Map<string, number>();
    flows.sort((a, b) => b.volume - a.volume);
    for (const f of flows) {
      const pair = `${f.fromKey}>${f.toKey}`;
      const idx = lane.get(pair) ?? 0;
      lane.set(pair, idx + 1);
      const touches = !!selStation && (f.fromKey === selStation || f.toKey === selStation);
      const dim = selStation && !touches ? 0.3 : 1;
      this.wareFlow(ctx, cam, f, now, motion, idx, dim * (f.kind === 'npc' ? 0.55 : 1), s);
      // Menge pro Stunde an der ausgewählten Station oder nah herangezoomt
      if (f.rate >= 1 && (touches || rel >= 3) && !f.viaGate) {
        const [x1, y1] = cam.toScreen(f.ax, f.az), [x2, y2] = cam.toScreen(f.bx, f.bz);
        const [mx, my] = bendPoint(x1, y1, x2, y2, idx);
        this.labels.push({ text: `${WARES[f.ware].name} ${Math.round(f.rate).toLocaleString('de-DE')}/h`, x: mx, ys: [my - 9, my + 11], size: 9.5, color: rgba(WARES[f.ware].color, 0.85), weight: 500, prio: 1, minRel: LABEL_AT.amount, force: touches && rel >= 1.2 });
      }
    }
  }

  /**
   * Handelsrouten: feste Versorgungsrouten als Linie zwischen ihren Endpunkten (in andere Sektoren bis zum Tor) und
   * die aktuellen Flugwege aller eigenen Schiffe gestrichelt. Ausgewähltes Schiff bzw. Schiffe der ausgewählten
   * Station kräftig mit Pfeil, die übrigen dezent.
   */
  private drawTradeRoutes(ctx: CanvasRenderingContext2D, state: GameState, ui: UIState, cam: Camera, now: number): void {
    const selStation = ui.selection?.kind === 'station' ? ui.selection.id : '';
    const selShip = ui.selection?.kind === 'ship' ? ui.selection.id : '';
    const anySel = !!(selStation || selShip);
    // Feste Routen
    const drawn = new Set<string>();
    for (const sh of state.ships) {
      if (sh.mode !== 'route' || !sh.route) continue;
      const a = endOf(state, sh.route.from), b = endOf(state, sh.route.to);
      if (!a || !b) continue;
      const seg = segIn(ui.sector, a, b);
      if (!seg) continue;
      const hl = sh.id === selShip || sh.home === selStation;
      const key = `${a.key}>${b.key}:${sh.route.ware}`;
      if (drawn.has(key) && !hl) continue;
      drawn.add(key);
      const [x1, y1] = cam.toScreen(seg.ax, seg.az), [x2, y2] = cam.toScreen(seg.bx, seg.bz);
      const alpha = hl ? 0.9 : anySel ? 0.25 : 0.55;
      ctx.strokeStyle = rgba(C.trader, alpha * 0.35);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = rgba(C.trader, alpha);
      ctx.lineWidth = 1.1;
      ctx.stroke();
      // Ware als Punkt an beiden Enden, Richtungspfeil in der Mitte
      const wc = WARES[sh.route.ware]?.color ?? C.trader;
      ctx.fillStyle = rgba(wc, alpha);
      for (const [x, y] of [[x1, y1], [x2, y2]]) {
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      if (Math.hypot(x2 - x1, y2 - y1) > 60) this.arrowHead(ctx, (x1 + x2) / 2 + (x2 - x1) * 0.04, (y1 + y2) / 2 + (y2 - y1) * 0.04, Math.atan2(y2 - y1, x2 - x1), rgba(C.trader, alpha));
    }
    // Abschleppen: Zugseil vom Schlepper zur Last; liegengebliebene Schiffe mit pulsierendem Warnring
    const shipS = 1, motion = !ui.reducedMotion;
    for (const sh of state.ships) {
      if (sh.sector !== ui.sector) continue;
      if (sh.tow && sh.tow.stage !== 'fly') {
        const t = state.ships.find((x) => x.id === sh.tow!.ship);
        if (t && t.sector === sh.sector) {
          const [ax, ay] = cam.toScreen(sh.x, sh.z), [bx, by] = cam.toScreen(t.x, t.z);
          ctx.setLineDash(sh.tow.stage === 'hook' ? [2, 4] : []);
          ctx.strokeStyle = rgba(C.tug, sh.tow.stage === 'hook' ? 0.5 + 0.3 * Math.sin(now / 160) : 0.75);
          ctx.lineWidth = 1.6 * shipS;
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      if (sh.disabled) {
        const [x, y] = cam.toScreen(sh.x, sh.z);
        const k = motion ? 0.5 + 0.5 * Math.sin(now / 300) : 0.7;
        ctx.strokeStyle = rgba('#ff5a46', 0.35 + 0.4 * k);
        ctx.lineWidth = 1.5 * shipS;
        ctx.beginPath(); ctx.arc(x, y, (11 + 3 * k) * shipS, 0, Math.PI * 2); ctx.stroke();
      }
    }
    // Aktuelle Flüge
    for (const sh of state.ships) {
      if (sh.sector !== ui.sector || !sh.path.length) continue;
      const cls = SHIP_MAP[sh.cls];
      const hl = sh.id === selShip || sh.home === selStation;
      const color = cls.role === 'fighter' ? C.fighter : cls.role === 'tug' ? C.tug : cls.role === 'miner' ? C.miner : C.trader;
      ctx.setLineDash(hl ? [6, 7] : [3, 7]);
      ctx.lineDashOffset = -now / 50;
      ctx.strokeStyle = rgba(color, hl ? 0.8 : anySel ? 0.12 : 0.3);
      ctx.lineWidth = hl ? 1.4 : 1;
      ctx.beginPath();
      let [px, py] = cam.toScreen(sh.x, sh.z);
      ctx.moveTo(px, py);
      let endX = px, endY = py;
      for (const p of sh.path) {
        if (p.sector !== ui.sector) break;
        [px, py] = cam.toScreen(p.x, p.z);
        ctx.lineTo(px, py);
        endX = px; endY = py;
        if (p.gateTo) break;
      }
      ctx.stroke();
      ctx.setLineDash([]);
      if (hl) {
        const [hx, hy] = cam.toScreen(sh.x, sh.z);
        this.arrowHead(ctx, endX, endY, Math.atan2(endY - hy, endX - hx), color);
      }
    }
  }

  /**
   * Eine Flusslinie im technischen Stil: feine Haarlinie, darauf kurze Striche, die in Transportrichtung laufen.
   * Mehr Menge pro Stunde = dichtere Striche und eine minimal kräftigere Linie. Angekündigte Aufträge
   * (noch nichts geliefert) nur fein gepunktet.
   */
  private wareFlow(ctx: CanvasRenderingContext2D, cam: Camera, f: FlowSeg, now: number, motion: boolean, lane: number, alpha: number, s: number): void {
    const [x1, y1] = cam.toScreen(f.ax, f.az);
    const [x2, y2] = cam.toScreen(f.bx, f.bz);
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len < 6) return;
    const minX = Math.min(x1, x2), maxX = Math.max(x1, x2), minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
    if (maxX < -40 || minX > cam.w + 40 || maxY < -40 || minY > cam.h + 40) return;
    const color = WARES[f.ware]?.color ?? '#9fb4c8';
    const [cx, cy] = bendPoint(x1, y1, x2, y2, lane);
    const curve = () => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(cx, cy, x2, y2);
    };
    ctx.lineCap = 'butt';
    if (f.volume <= 0) {
      ctx.setLineDash([1.5, 5]);
      ctx.lineDashOffset = motion ? -now / 80 : 0;
      ctx.strokeStyle = rgba(color, 0.35 * alpha);
      ctx.lineWidth = 0.8;
      curve();
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    // 0 … 1 nach Volumen pro Stunde (logarithmisch)
    const k = Math.min(1, Math.log2(1 + f.volume / 400) / 6);
    const base = (0.7 + 0.6 * k) * Math.min(1.1, 0.7 + s * 0.3);
    ctx.strokeStyle = rgba(color, (0.22 + 0.12 * k) * alpha);
    ctx.lineWidth = base;
    curve();
    ctx.stroke();
    // Laufende Striche („Pakete“)
    const gap = 34 - 18 * k;
    ctx.setLineDash([5, gap]);
    ctx.lineDashOffset = motion ? -((now / 1000) * 30) % (gap + 5) : 0;
    ctx.strokeStyle = rgba(color, 0.85 * alpha);
    ctx.lineWidth = base + 0.7;
    ctx.stroke();
    ctx.setLineDash([]);
    // Kleiner Richtungswinkel in der Mitte
    if (len > 90) {
      const px = 0.25 * x1 + 0.5 * cx + 0.25 * x2, py = 0.25 * y1 + 0.5 * cy + 0.25 * y2;
      const a = Math.atan2(y2 - y1, x2 - x1);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a);
      ctx.strokeStyle = rgba(color, 0.7 * alpha);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-3, -3); ctx.lineTo(1, 0); ctx.lineTo(-3, 3);
      ctx.stroke();
      ctx.restore();
    }
  }

  private arrowHead(ctx: CanvasRenderingContext2D, x: number, y: number, a: number, color: string): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-9, 5);
    ctx.lineTo(-9, -5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ---------- Treffertest ----------

  /** Neue Spiele: Streifen der Familien und freie Händler – jedes Schiff gibt es wirklich */
  private drawVerkehr(ctx: CanvasRenderingContext2D, state: GameState, ui: UIState, cam: Camera, now: number, dt: number, shipS: number, motion: boolean): void {
    const rel = cam.zoom / (cam.fitZoom || 1), sel = ui.selection;
    for (const h of state.haendler ?? []) {
      if (h.sector !== ui.sector || h.phase === 'laedt' || h.phase === 'loescht') continue;
      const [x, y] = cam.toScreen(h.x, h.z), an = sel?.kind === 'haendler' && sel.id === String(h.id);
      if (x < -40 || x > cam.w + 40 || y < -40 || y > cam.h + 40) continue;
      this.trail('hd' + h.id, ui.sector, h.x, h.z, dt);
      if (!ui.cine) this.drawTrail(ctx, cam, 'hd' + h.id, HANDEL, 0.35, shipS);
      const r = this.drawShip(ctx, h.cls, x, y, h.heading, 4.2 * shipS, HANDEL, 1, h.path.length > 0, motion ? now : 0, h.id);
      if (h.path.length) this.drawReise(ctx, h, x, y, r, motion ? now : 0);
      if (h.ware && rel > 1.3) { ctx.fillStyle = WARES[h.ware].color; ctx.beginPath(); ctx.arc(x + r * 1.2, y - r * 1.2, 1.6 + shipS, 0, Math.PI * 2); ctx.fill(); }
      if (an) this.selectionRing(ctx, x, y, 10 + r, now, HANDEL);
      if (an || rel > 3) this.labels.push({ text: h.name, x, ys: [y + r + 13, y - r - 13], size: 10, color: 'rgba(232,214,176,0.9)', weight: 500, prio: 0, minRel: 0, force: an });
    }
    for (const s of state.streifen ?? []) {
      if (s.sector !== ui.sector || !s.ships.length) continue;
      const [x, y] = cam.toScreen(s.x, s.z), an = sel?.kind === 'streife' && sel.id === String(s.id);
      if (x < -90 || x > cam.w + 90 || y < -90 || y > cam.h + 90) continue;
      const h = s.ziel != null ? hostilesIn(state, ui.sector).find((q) => q.id === s.ziel && q.streife) : undefined, hp = h && cam.toScreen(h.x, h.z);
      const sn = Math.sin(s.heading), cs = Math.cos(s.heading), abst = Math.max(9 * shipS, shipLength('S', cam.zoom) * 1.05);
      let weit = 0;
      s.ships.forEach((q, i) => {
        // Keil: vorn das Führungsschiff, die anderen links und rechts versetzt; im Gefecht löst er sich auf
        const reihe = Math.ceil(i / 2), seite = i % 2 ? 1 : -1, wild = h && motion ? 0.5 * Math.sin(now / 700 + i * 2.1) : 0;
        const a = -reihe * abst * (1 + wild), b = seite * reihe * abst * (0.85 + wild), px = x + a * cs - b * sn, py = y + a * sn + b * cs;
        const r = this.drawShip(ctx, q.cls, px, py, s.heading + wild * 0.5, 4 * shipS, STREIFE, 1, s.path.length > 0 || !!h, motion ? now : 0, hashStr(q.name));
        weit = Math.max(weit, Math.hypot(px - x, py - y) + r);
        if (q.dein) { ctx.fillStyle = '#4be5cb'; ctx.beginPath(); ctx.arc(px, py - r - 3 * shipS, 1.7 * shipS, 0, Math.PI * 2); ctx.fill(); }
        if (hp && (!motion || Math.sin(now / 95 + i * 1.9) > 0.15)) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(150,205,255,0.85)'; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(hp[0] + Math.sin(i * 3 + now / 210) * 8, hp[1] + Math.cos(i * 5 + now / 180) * 8); ctx.stroke();
          if (Math.sin(now / 120 + i * 2.7) > 0.45) { ctx.strokeStyle = rgba(FOE_COLOR[h!.foe], 0.8); ctx.beginPath(); ctx.moveTo(hp[0], hp[1]); ctx.lineTo(px, py); ctx.stroke(); }
          ctx.restore();
        }
      });
      if (an) this.selectionRing(ctx, x, y, weit + 8, now, STREIFE);
      const text = s.neu ? 'Neues Schiff für die Streife' : `Streife · ${s.ships.length}`;
      if (an || h || rel > 1.3) this.labels.push({ text: h ? `${text} · im Gefecht` : text, x, ys: [y + weit + 13, y - weit - 13], size: 10, color: 'rgba(170,208,255,0.95)', weight: 600, prio: h ? 4 : 1, minRel: 0, force: an });
    }
  }

  /** Signale: ein Punkt mit „?“, von dem Ortungswellen ausgehen. Erst aus der Nähe steht dort, was es ist */
  private drawSignale(ctx: CanvasRenderingContext2D, state: GameState, ui: UIState, cam: Camera, now: number, shipS: number): void {
    for (const q of signaleIn(state, ui.sector)) {
      const [x, y] = cam.toScreen(q.x, q.z), an = ui.selection?.kind === 'signal' && ui.selection.id === String(q.id), r = 9 * shipS;
      if (x < -40 || x > cam.w + 40 || y < -40 || y > cam.h + 40) continue;
      ctx.save();
      for (let i = 0; i < 2; i++) {
        const f = now ? (now / 2600 + i / 2 + q.id * 0.37) % 1 : 0.4 + i * 0.3;
        ctx.strokeStyle = `rgba(150,240,255,${(0.5 * (1 - f)).toFixed(3)})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(x, y, r + f * 20 * shipS, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = 'rgba(6,30,40,0.92)';
      ctx.strokeStyle = an ? '#ffffff' : '#96f0ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.rect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5); ctx.fill(); ctx.stroke();
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = '#d6fbff';
      ctx.font = `700 ${(r * 1.35).toFixed(1)}px Rajdhani, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(q.erkannt ? '!' : '?', 0, r * 0.08);
      ctx.restore();
      this.labels.push({ text: q.erkannt ? SIGNAL_NAME[q.art] : 'Unbekanntes Signal', x, ys: [y + r + 14, y - r - 14], size: 11, color: 'rgba(170,240,255,0.95)', weight: 600, prio: 4, minRel: 0, force: an || q.erkannt });
    }
  }

  /** Selbst geflogenes Schiff: Reichweite der Ortung, Kursstrich und die Entfernung zum Andocken */
  private drawHand(ctx: CanvasRenderingContext2D, state: GameState, sec: string, cam: Camera, now: number, shipS: number): void {
    const h = state.steuer!, s = state.ships.find((q) => q.id === h.ship);
    if (!s || s.sector !== sec) return;
    const [x, y] = cam.toScreen(s.x, s.z), kraft = Math.min(1, Math.hypot(h.dx, h.dz));
    ctx.save();
    ctx.strokeStyle = 'rgba(120,230,220,0.32)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 7]);
    ctx.lineDashOffset = -now / 90;
    ctx.beginPath(); ctx.arc(x, y, 26 * shipS, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    if (kraft > 0.05) {
      const l = (40 + 70 * kraft) * shipS, g = ctx.createLinearGradient(x, y, x + Math.cos(s.heading) * l, y + Math.sin(s.heading) * l);
      g.addColorStop(0.25, 'rgba(140,255,235,0.55)'); g.addColorStop(1, 'rgba(140,255,235,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(s.heading) * 14 * shipS, y + Math.sin(s.heading) * 14 * shipS); ctx.lineTo(x + Math.cos(s.heading) * l, y + Math.sin(s.heading) * l); ctx.stroke();
    }
    ctx.restore();
  }

  hitTest(state: GameState, ui: UIState, cam: Camera, sx: number, sy: number): Selection | null {
    const sec = SECTOR_MAP[ui.sector];
    let best: { sel: Selection; d: number } | null = null;
    const consider = (sel: Selection, x: number, z: number, radius: number) => {
      const [px, py] = cam.toScreen(x, z);
      const d = Math.hypot(px - sx, py - sy);
      if (d <= radius && (!best || d < best.d)) best = { sel, d };
    };
    // Fliegende Schiffe zuerst, angedockte Schiffe treten hinter die Station zurück
    const docked = (s: GameState['ships'][number]) => !s.path.length && s.phase !== 'mining';
    for (const h of hostilesIn(state, ui.sector)) consider({ kind: 'hostile', id: String(h.id) }, h.x, h.z, 24);
    for (const w of wrecksOf(state)) if (w.sector === ui.sector) consider({ kind: 'wreck', id: String(w.id) }, w.x, w.z, 18);
    for (const q of signaleIn(state, ui.sector)) consider({ kind: 'signal', id: String(q.id) }, q.x, q.z, 24);
    if (best) return (best as { sel: Selection }).sel;
    for (const s of state.ships) if (s.sector === ui.sector && !docked(s)) consider({ kind: 'ship', id: s.id }, s.x, s.z, 16);
    for (const q of state.streifen ?? []) if (q.sector === ui.sector && q.ships.length) consider({ kind: 'streife', id: String(q.id) }, q.x, q.z, 22);
    for (const q of state.haendler ?? []) if (q.sector === ui.sector && q.path.length) consider({ kind: 'haendler', id: String(q.id) }, q.x, q.z, 15);
    if (best) return (best as { sel: Selection }).sel;
    for (const st of state.stations) if (st.sector === ui.sector) consider({ kind: 'station', id: st.id }, st.x, st.z, Math.max(28, Math.min(90, stationScale(cam.zoom) * 4.5)));
    if (best) return (best as { sel: Selection }).sel;
    for (const s of state.ships) if (s.sector === ui.sector && docked(s)) consider({ kind: 'ship', id: s.id }, s.x, s.z, 12);
    consider({ kind: 'trade', id: sec.id }, sec.tradeStation.x, sec.tradeStation.z, Math.max(26, Math.min(60, cam.zoom * 3.5)));
    for (const n of sec.npcStations) consider({ kind: 'npcst', id: n.id }, n.x, n.z, 24);
    for (const g of gatesOf(sec.id)) consider({ kind: 'gate', id: g.to }, g.x, g.z, 26);
    if (best) return (best as { sel: Selection }).sel;
    for (const f of sec.fields) consider({ kind: 'field', id: f.id }, f.x, f.z, Math.max(24, f.r * cam.zoom));
    return best ? (best as { sel: Selection }).sel : null;
  }
}

export type Issue = 'input' | 'storage' | 'build';
const ISSUE_COLOR: Record<Issue, string> = { input: '#ff5c6c', storage: '#ffb547', build: '#ffd27a' };
const ISSUE_TAB: Record<Issue, string> = { input: 'overview', storage: 'storage', build: 'modules' };

/** Was die Station gerade ausbremst: fehlendes Vorprodukt, volles Lager, Baulager ohne Material */
export function stationIssues(st: Station): Issue[] {
  const out: Issue[] = [];
  if (st.modules.some((m) => m.stall === 'input')) out.push('input');
  if (st.modules.some((m) => m.stall === 'storage')) out.push('storage');
  if (st.build && st.waiting === 'material') out.push('build');
  return out;
}

/** Kontrollpunkt einer Flusskurve: leicht gebogen, Hin- und Rückweg liegen so nebeneinander, weitere Waren gefächert */
function bendPoint(x1: number, y1: number, x2: number, y2: number, lane: number): [number, number] {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
  const bend = len * 0.05 + 4 + lane * 6;
  return [(x1 + x2) / 2 + nx * bend, (y1 + y2) / 2 + ny * bend];
}

/** Stationen werden überhöht gezeichnet, damit ihre Module schon bei mittlerem Zoom erkennbar sind */
function stationScale(zoom: number): number {
  // Nah herangezoomt dürfen Module groß werden – dann sind ihre Details erkennbar. Über Zoom 40 hinaus (Nahansicht
  // bis ein S-Schiff den Bildschirm füllt) wächst die Station mit der Karte weiter, damit sie neben den Schiffen stimmt.
  return zoom <= NEAR_ZOOM ? Math.min(68, zoom * 2.7) : 68 * (zoom / NEAR_ZOOM);
}
/** bisherige Zoomgrenze; darüber beginnt die Nahansicht */
const NEAR_ZOOM = 40;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const NPC_STATIONS = new Map<string, Station>();

/**
 * NPC-Station als Modulstation zum Zeichnen (fest je Kennung): Wohnstation mit Wohnmodulen und Versorgung,
 * Verteidigungsstation mit Geschützringen, Werft mit Werftmodulen, Fabrik mit Produktion der Waren, die sie
 * selbst herstellt (geschätzt aus ihren Ankäufen).
 */
function npcStation(n: NpcStationDef, state: GameState): Station {
  const eco = state.npcEco?.[n.id];
  let st = NPC_STATIONS.get(n.id);
  if (!st) {
    const h = hashStr(n.id);
    const pick = <T,>(a: T[]) => a[h % a.length];
    const base: Record<NpcStationDef['kind'], string[]> = {
      habitat: ['habitat_m', 'habitat_m', 'habitat_m', 'storage_container', 'prod_cheltmeat', 'habitat_m', 'dock_m', 'prod_medicalsupplies', 'habitat_m', 'npc_defence', 'storage_liquid'],
      defence: ['npc_defence', 'npc_defence', 'storage_container', 'dock_m', 'npc_defence', 'prod_energycells', 'habitat_m', 'npc_defence', pick(['pier_l', 'dock_m'])],
      wharf: ['storage_container_m', 'yard_m', 'storage_solid', 'prod_hullparts', 'prod_hullparts', 'yard_l', 'dock_m', 'prod_claytronics', 'habitat_m', pick(['yard_xl', 'pier_l'])],
      factory: ['storage_container', 'storage_solid', 'dock_m', 'prod_energycells', 'habitat_m'],
    };
    st = {
      id: n.id, name: n.name, sector: '', x: n.x, z: n.z,
      modules: ['core', ...base[n.kind]].filter((d) => MODULE_MAP[d]).map((def, i) => ({ uid: i, def, t: 0, running: true, stall: '' as const, util: 1 })),
      queue: [], build: null, inventory: {}, trade: {},
    } as unknown as Station;
    NPC_STATIONS.set(n.id, st);
  }
  // NPC-Fabrik: so viele Produktionsmodule wie sie wirklich hat – neue Module beim Ausbau hinten anhängen
  if (eco) {
    for (const [w, k] of Object.entries(eco.prod)) {
      const def = 'prod_' + w;
      if (!MODULE_MAP[def]) continue;
      let have = st.modules.filter((m) => m.def === def).length;
      while (have++ < k) st.modules.push({ uid: st.modules.length, def, t: 0, running: true, stall: '', util: 1 });
    }
    for (const m of st.modules) {
      const w = MODULE_MAP[m.def]?.ware;
      if (w && eco.util[w] !== undefined) m.running = eco.util[w] > 0.2;
    }
  }
  return st;
}

/** Ausdehnung der Station in Moduleinheiten (belegte Plätze inkl. Bau und geplanter Module) */
function stationReach(st: Station): number {
  ensurePlaced(st);
  const mods = st.modules.filter((m) => MODULE_MAP[m.def]?.kind !== 'core' && m.at).map((m) => ({ p: m.at!, def: m.def }));
  const pend = [...(st.build && MODULE_MAP[st.build.def]?.kind !== 'core' ? [st.build.def] : []), ...st.queue.slice(0, 3).map((q) => q.def)];
  const planned = plannedPlaces(st, pend);
  return layoutReach([...mods, ...pend.map((def, i) => ({ p: planned[i], def }))]);
}

/** Schiffsumrisse (Bug zeigt nach +x, Einheit = Schiffsgröße) */
interface ShipShape { hull: [number, number][]; nose: number; tail: number; pods?: [number, number, number, number][]; tank?: [number, number] }
/** Drehung der Kernbilder (Arm oben) auf die Trägerrichtungen je Bauform */
const CORE_TURN: Record<string, number> = { ring: Math.PI / 6, block: Math.PI / 6, tri: Math.PI, spine: Math.PI / 2 };
/** Kantenlänge der Kernbilder in Moduleinheiten; beim Rückgrat treffen die Seitenanschlüsse die Äste bei ±0,575 */
const CORE_SIZE: Record<string, number> = { ring: 2.1, block: 2.1, tri: 2.1, spine: 2.65 };
/** Kantenlänge der Modulbilder in Moduleinheiten (Anschluss zu Anschluss rund 1,05) */
const MODULE_IMG = 1.1;
/** Kantenlänge des Verteidigungsrings (NPC) in Moduleinheiten */
const DEFENCE_IMG = 1.4;
/** Kantenlänge der Werftbilder in Moduleinheiten (Anschluss bis Spitze 95 %) */
const YARD_IMG: Record<string, number> = { M: 1.25, L: 1.79, XL: 2.42 };
/** Pierbild: Kantenlänge (Moduleinheiten) und Abstand des Anschlusses von der Bildmitte (Anteil der Kante) */
const PIER_IMG = 2.0;
const PIER_PORT = 469 / 1254;
/**
 * Bildkante der Schiffsbilder in Moduleinheiten (wie die Stationen). Das Andockmodul (1,1 Einheiten) hat M-Landeplätze
 * von rund 0,19 und S-Plätze von rund 0,13 Einheiten: ein M-Schiff füllt seinen Platz, ein S-Schiff steht mit Rand auf
 * seinem. Verhältnisse wie in X4: L rund 3,5-mal so lang wie M, S 0,4-mal.
 */
const SHIP_UNIT: Record<'S' | 'M' | 'L' | 'XL', number> = { S: 0.08, M: 0.2, L: 0.7, XL: 1.2 };
/** Bildlänge eines Schiffs in Bildpunkten bei diesem Zoom – passend zu den Stationsmodulen */
/** Schiffe, die ganz nah zur Zierde auf den Landefeldern der Andockmodule stehen */
const DOCK_M = ['boa', 'alligator_min', 'alligator_gas'];
const DOCK_S = ['tuatara', 'tuatara_min'];
export function shipLength(size: 'S' | 'M' | 'L' | 'XL', zoom: number): number {
  return SHIP_UNIT[size] * stationScale(zoom);
}
/** Ab dieser Bildlänge (Bildpunkte) wird statt des Symbols das Bild gezeigt, mit weichem Übergang */
const SPRITE_MIN = 12;
const SPRITE_FADE = 10;

const SHIP_SHAPES: Record<string, ShipShape> = {
  tuatara: { hull: [[1.5, 0], [0.2, 0.42], [-0.9, 0.5], [-0.7, 0], [-0.9, -0.5], [0.2, -0.42]], nose: 1.5, tail: -0.75 },
  boa: { hull: [[1.4, 0], [1.0, 0.3], [-1.0, 0.34], [-1.1, 0], [-1.0, -0.34], [1.0, -0.3]], nose: 1.4, tail: -1.05, pods: [[-0.7, 0.36, 1.2, 0.22], [-0.7, -0.58, 1.2, 0.22]] },
  buffalo: { hull: [[1.3, 0], [1.0, 0.45], [-1.1, 0.5], [-1.2, 0], [-1.1, -0.5], [1.0, -0.45]], nose: 1.3, tail: -1.15, pods: [[-0.85, -0.32, 0.5, 0.64], [-0.25, -0.32, 0.5, 0.64], [0.35, -0.32, 0.45, 0.64]] },
  alligator_min: { hull: [[1.35, 0.55], [0.6, 0.28], [0.6, -0.28], [1.35, -0.55], [0.35, -0.62], [-1.0, -0.42], [-1.1, 0], [-1.0, 0.42], [0.35, 0.62]], nose: 0.6, tail: -1.05 },
  tuatara_min: { hull: [[1.4, 0.45], [0.55, 0.22], [0.55, -0.22], [1.4, -0.45], [0.3, -0.5], [-0.9, -0.45], [-0.7, 0], [-0.9, 0.45], [0.3, 0.5]], nose: 0.55, tail: -0.75 },
  wyvern_min: { hull: [[1.35, 0.6], [0.55, 0.3], [0.55, -0.3], [1.35, -0.6], [0.3, -0.7], [-1.1, -0.5], [-1.2, 0], [-1.1, 0.5], [0.3, 0.7]], nose: 0.55, tail: -1.15, pods: [[-0.8, -0.25, 0.9, 0.5]] },
  alligator_gas: { hull: [[1.25, 0], [0.6, 0.45], [-1.0, 0.4], [-1.1, 0], [-1.0, -0.4], [0.6, -0.45]], nose: 1.25, tail: -1.05, tank: [0.05, 0.3] },
  wyvern_gas: { hull: [[1.25, 0], [0.6, 0.55], [-1.1, 0.5], [-1.2, 0], [-1.1, -0.5], [0.6, -0.55]], nose: 1.25, tail: -1.15, tank: [-0.1, 0.38] },
};
