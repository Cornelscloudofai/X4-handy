// Kamera mit Verschieben, Pinch-Zoom und Trägheit
export class Camera {
  x = 0;
  z = 0;
  zoom = 1; // Pixel pro km
  w = 1;
  h = 1;
  minZoom = 0.5;
  maxZoom = 40;
  vx = 0;
  vz = 0;
  /** Zoom der Gesamtansicht (Sektor passt aufs Display) – Bezug für mitwachsende Symbole */
  fitZoom = 1;
  /** Mitverfolgen: Punkt, auf dem die Kamera zentriert bleibt (jedes Bild neu gesetzt) */
  followPos: { x: number; z: number } | null = null;
  /** Nachführen beim Folgen (größer = straffer; Kinoansicht weich) */
  followK = 8;
  /** Zählt, wie oft der Spieler die Karte selbst verschoben hat (beendet das Mitverfolgen) */
  panned = 0;
  /** Zielwerte für sanfte Kamerafahrten */
  private target: { x: number; z: number; zoom: number } | null = null;

  /**
   * Symbolmaßstab: in der Gesamtansicht klein (≈ 0,55), wächst beim Heranzoomen bis 1,5.
   * Stationen, Schiffe, Tore und Beschriftungen nutzen ihn, damit der Sektor nicht überladen wirkt.
   */
  iconScale(): number {
    const rel = this.zoom / (this.fitZoom || 1);
    return Math.max(0.45, Math.min(1.5, 0.55 + 0.45 * Math.log2(Math.max(0.5, rel))));
  }

  toScreen(x: number, z: number): [number, number] {
    return [(x - this.x) * this.zoom + this.w / 2, (z - this.z) * this.zoom + this.h / 2];
  }

  toWorld(sx: number, sy: number): [number, number] {
    return [(sx - this.w / 2) / this.zoom + this.x, (sy - this.h / 2) / this.zoom + this.z];
  }

  fit(radius: number, bottomPad = 0, topPad = 0): void {
    const usableH = this.h - bottomPad - topPad;
    this.zoom = Math.min(this.w / (radius * 2.08), usableH / (radius * 1.85));
    this.fitZoom = this.zoom;
    this.minZoom = this.zoom * 0.6;
    this.x = 0;
    this.z = (bottomPad - topPad) / 2 / this.zoom;
  }

  flyTo(x: number, z: number, zoom?: number): void {
    this.target = { x, z, zoom: zoom ?? this.zoom };
    this.vx = this.vz = 0;
  }

  /** Ist die Kamera gerade von selbst unterwegs? */
  get fliegt(): boolean { return !!this.target; }

  cancelFlight(): void {
    this.target = null;
  }

  zoomAt(factor: number, sx: number, sy: number): void {
    const [wx, wz] = this.toWorld(sx, sy);
    this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.zoom * factor));
    const [nx, nz] = this.toWorld(sx, sy);
    this.x += wx - nx;
    this.z += wz - nz;
    this.target = null;
  }

  update(dt: number, limit: number): void {
    if (this.followPos) {
      // Zoomfahrt läuft weiter, die Position folgt dem Ziel
      if (this.target) { this.target.x = this.followPos.x; this.target.z = this.followPos.z; }
      else {
        const k = 1 - Math.exp(-dt * this.followK);
        this.x += (this.followPos.x - this.x) * k;
        this.z += (this.followPos.z - this.z) * k;
        this.vx = this.vz = 0;
      }
    }
    if (this.target) {
      // Ein Ziel hinter dem Rand der Karte ist nie zu erreichen: Die Kamera wäre sonst für immer unterwegs
      const t = Math.hypot(this.target.x, this.target.z);
      if (t > limit) { this.target.x *= limit / t; this.target.z *= limit / t; }
      const k = 1 - Math.exp(-dt * 6);
      this.x += (this.target.x - this.x) * k;
      this.z += (this.target.z - this.z) * k;
      this.zoom *= Math.pow(this.target.zoom / this.zoom, k);
      if (Math.abs(this.target.x - this.x) < 0.05 && Math.abs(this.target.z - this.z) < 0.05 && Math.abs(this.target.zoom / this.zoom - 1) < 0.002) this.target = null;
    } else if (this.vx || this.vz) {
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      const decay = Math.exp(-dt * 5);
      this.vx *= decay;
      this.vz *= decay;
      if (Math.hypot(this.vx, this.vz) * this.zoom < 5) this.vx = this.vz = 0;
    }
    const m = Math.hypot(this.x, this.z);
    if (m > limit) {
      this.x *= limit / m;
      this.z *= limit / m;
    }
  }
}

export interface InputHandlers {
  onTap: (sx: number, sy: number) => void;
  /**
   * Gedrückt halten: nach HOLD_START ms ruhigem Halten beginnt das Halten (Rückmeldung, Ring füllt sich), nach
   * weiteren HOLD_FILL ms ist es fertig (z. B. Lasso). Wird vorher bewegt oder losgelassen: abgebrochen.
   */
  onHoldStart?: (sx: number, sy: number) => boolean;
  onHoldReady?: (sx: number, sy: number) => void;
  onHoldCancel?: () => void;
  /** Sofort ziehen statt die Karte zu verschieben (z. B. Radius aufziehen): true = Ziehen übernehmen */
  onPress?: (sx: number, sy: number) => boolean;
  /** Ziehen nach fertigem Halten oder übernommenem Druck; Ende beim Loslassen */
  onDrag?: (sx: number, sy: number) => void;
  onDragEnd?: (sx: number, sy: number) => void;
}

/** Halten: bis zum Beginn und bis der Ring voll ist (ms) */
export const HOLD_START = 330;
export const HOLD_FILL = 330;

/** Touch- und Maussteuerung für eine Kamera */
export function attachInput(el: HTMLElement, cam: () => Camera, handlers: InputHandlers): void {
  const pointers = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>();
  let pinchDist = 0;
  let moved = false;
  let lastMove = { t: 0, x: 0, y: 0 };
  let holdTimer = 0;
  /** none: normal (Tippen, Verschieben, Zoomen) · hold: Ring füllt sich · drag: Ziehen gehört dem Handler */
  let mode: 'none' | 'hold' | 'drag' = 'none';
  const local = (e: PointerEvent): [number, number] => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const cancelHold = () => { clearTimeout(holdTimer); if (mode === 'hold') { mode = 'none'; handlers.onHoldCancel?.(); } };

  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
    const c = cam();
    c.vx = c.vz = 0;
    c.cancelFlight();
    if (pointers.size === 1) {
      moved = false;
      mode = 'none';
      lastMove = { t: performance.now(), x: e.clientX, y: e.clientY };
      clearTimeout(holdTimer);
      const [lx, ly] = local(e);
      if (handlers.onPress?.(lx, ly)) { mode = 'drag'; moved = true; return; }
      if (handlers.onHoldStart) {
        holdTimer = window.setTimeout(() => {
          if (moved || pointers.size !== 1 || !handlers.onHoldStart!(lx, ly)) return;
          mode = 'hold';
          holdTimer = window.setTimeout(() => {
            if (mode !== 'hold' || pointers.size !== 1) return;
            mode = 'drag';
            moved = true;
            handlers.onHoldReady?.(lx, ly);
          }, HOLD_FILL);
        }, HOLD_START);
      }
    }
    if (pointers.size === 2) {
      cancelHold();
      if (mode === 'drag') { mode = 'none'; handlers.onDragEnd?.(-1, -1); }
      const [a, b] = [...pointers.values()];
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      moved = true;
    }
  });

  el.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const c = cam();
    const r = el.getBoundingClientRect();
    if (pointers.size === 1 && mode === 'drag') {
      const [lx, ly] = local(e);
      handlers.onDrag?.(lx, ly);
      p.x = e.clientX;
      p.y = e.clientY;
      return;
    }
    if (pointers.size === 1) {
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      // beim Halten etwas Zittern erlauben, erst deutliches Bewegen bricht ab und verschiebt die Karte
      if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > (mode === 'hold' ? 14 : 8)) { moved = true; cancelHold(); }
      if (moved) {
        if (c.followPos) { c.followPos = null; c.panned++; }
        c.x -= dx / c.zoom;
        c.z -= dy / c.zoom;
        const now = performance.now();
        const dtm = Math.max(1, now - lastMove.t) / 1000;
        c.vx = -((e.clientX - lastMove.x) / c.zoom) / dtm;
        c.vz = -((e.clientY - lastMove.y) / c.zoom) / dtm;
        lastMove = { t: now, x: e.clientX, y: e.clientY };
      }
    }
    p.x = e.clientX;
    p.y = e.clientY;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDist > 0) c.zoomAt(d / pinchDist, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
      pinchDist = d;
      c.vx = c.vz = 0;
    }
  });

  const end = (e: PointerEvent) => {
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    clearTimeout(holdTimer);
    if (!p) return;
    if (mode === 'drag') {
      mode = 'none';
      const [lx, ly] = local(e);
      handlers.onDragEnd?.(lx, ly);
      return;
    }
    if (mode === 'hold') { cancelHold(); return; }
    const c = cam();
    if (performance.now() - lastMove.t > 80) c.vx = c.vz = 0;
    if (!moved && pointers.size === 0 && e.type === 'pointerup') {
      const r = el.getBoundingClientRect();
      handlers.onTap(e.clientX - r.left, e.clientY - r.top);
    }
    if (pointers.size < 2) pinchDist = 0;
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);

  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = el.getBoundingClientRect();
    cam().zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
  }, { passive: false });
}
