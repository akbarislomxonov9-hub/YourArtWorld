import { ActiveEvent, WorldEntity } from '../types/world';
import { drawEntityArtwork, drawEventOverlays, drawWorldBackdrop } from './renderer';

interface Node2D {
  data: WorldEntity;
  x: number;
  z: number;
  vx: number;
  vz: number;
  birthTime: number;
  hopPhase: number;
}

/**
 * Seamless high-craft 2.5D Canvas fallback engine used automatically when
 * a device/driver (e.g. Intel HD Graphics Direct3D9Ex) cannot create a WebGL context.
 * Matches World3DEngine's public API so all 500 entities, custom mystery creatures,
 * 150 world events, drawing, recoloring, erasing, camera pan/zoom, and PNG export work cleanly.
 */
export class World2DFallbackEngine {
  public readonly isSoftwareGl = true;
  public readonly isFallback2D = true;
  public readonly controls = { target: { x: 0, y: 1.8, z: 0 } };

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly mountEl: HTMLElement;
  private readonly nodes = new Map<string, Node2D>();
  private activeEvent: ActiveEvent | null = null;
  private userName = '';
  private mode: 'draw' | 'orbit' | 'recolor' | 'erase' = 'draw';
  private camX = 0;
  private camZoom = 1;
  private dragging = false;
  private lastDragX = 0;
  private keys = new Set<string>();
  private raf = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsedSec = 0;

  constructor(mountEl: HTMLElement) {
    this.mountEl = mountEl;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'w-full h-full block';
    this.canvas.style.touchAction = 'none';
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D_CANVAS_UNAVAILABLE');
    }
    this.ctx = ctx;
    mountEl.appendChild(this.canvas);

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerUp);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });

    this.raf = requestAnimationFrame(this.loop);
  }

  private handleResize = () => {
    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = this.mountEl.clientHeight || window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(1, Math.floor(w * dpr));
    this.canvas.height = Math.max(1, Math.floor(h * dpr));
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys.add(e.key.toLowerCase());
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.mode !== 'orbit') return;
    this.dragging = true;
    this.lastDragX = e.clientX;
    this.canvas.setPointerCapture(e.pointerId);
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastDragX;
    this.lastDragX = e.clientX;
    this.camX -= dx / (16 * this.camZoom);
    this.controls.target.x = this.camX;
  };

  private handlePointerUp = () => {
    this.dragging = false;
  };

  private handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.92 : 1.08;
    this.camZoom = Math.max(0.55, Math.min(2.1, this.camZoom * factor));
  };

  public setUserName(name: string) {
    this.userName = name;
  }

  public setActiveEvent(ev: ActiveEvent | null) {
    this.activeEvent = ev;
  }

  public setInteractionMode(mode: 'draw' | 'orbit' | 'recolor' | 'erase') {
    this.mode = mode;
    this.canvas.style.cursor = mode === 'orbit' ? 'grab' : 'default';
  }

  public setCameraPreset(preset: 'valley' | 'overview' | 'lake' | 'sky') {
    if (preset === 'overview') {
      this.camZoom = 0.72;
      this.camX = 0;
    } else if (preset === 'lake') {
      this.camZoom = 1.1;
      this.camX = 16;
    } else if (preset === 'sky') {
      this.camZoom = 0.95;
      this.camX = -8;
    } else {
      this.camZoom = 1.0;
      this.camX = 0;
    }
    this.controls.target.x = this.camX;
  }

  public nudgeCamera(panX: number, zoomDelta: number, rotateDelta = 0) {
    if (panX !== 0 || rotateDelta !== 0) {
      this.camX += (panX + rotateDelta) * 4.5;
      this.controls.target.x = this.camX;
    }
    if (zoomDelta !== 0) {
      this.camZoom = Math.max(0.55, Math.min(2.1, this.camZoom * (1 + zoomDelta * 0.14)));
    }
  }

  public projectScreenToWorld(screenX: number, screenY: number, zone: 'sky' | 'land' | 'water') {
    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = this.mountEl.clientHeight || window.innerHeight;
    const worldX = this.camX + (screenX - w / 2) / (18 * this.camZoom);
    const depthNorm = Math.max(0, Math.min(1, screenY / Math.max(1, h)));
    const worldZ =
      zone === 'water'
        ? 30 + (depthNorm - 0.5) * 20
        : zone === 'sky'
        ? -20 + (depthNorm - 0.3) * 22
        : -8 + (depthNorm - 0.5) * 26;
    return { x: worldX, z: worldZ };
  }

  public addEntity(e: WorldEntity, x3: number, z3: number) {
    const speed =
      e.gait === 'still' || e.gait === 'sway' || e.gait === 'spin' || e.gait === 'pulse'
        ? 0
        : e.gait === 'gallop' || e.gait === 'drive' || e.gait === 'fly' || e.gait === 'soar'
        ? 4.2
        : 1.9;
    const ang = Math.random() * Math.PI * 2;
    this.nodes.set(e.uid, {
      data: e,
      x: x3,
      z: z3,
      vx: Math.cos(ang) * speed,
      vz: Math.sin(ang) * speed * 0.45,
      birthTime: performance.now(),
      hopPhase: Math.random() * Math.PI * 2,
    });
  }

  public removeEntity(uid: string) {
    this.nodes.delete(uid);
  }

  public recolorEntity(uid: string, colorHex: string) {
    const node = this.nodes.get(uid);
    if (!node) return;
    node.data.primary = colorHex;
  }

  public clearAll() {
    this.nodes.clear();
  }

  private getScreenRect(node: Node2D, w: number, h: number) {
    const depthScale = Math.max(0.55, Math.min(1.45, (1 - (node.z - 12) * 0.012) * this.camZoom));
    const sx = w / 2 + (node.x - this.camX) * 18 * this.camZoom;
    let sy = h * 0.72 + node.z * 1.15;
    if (node.data.zone === 'sky') {
      sy = h * 0.28 + Math.sin(this.elapsedSec * 1.4 + node.hopPhase) * 16 + node.z * 0.4;
    } else if (node.data.zone === 'water') {
      sy = h * 0.84 + Math.sin(this.elapsedSec * 1.8 + node.hopPhase) * 5;
    } else {
      const hop =
        node.data.gait === 'hop' || node.data.gait === 'leap'
          ? Math.abs(Math.sin(this.elapsedSec * 4.2 + node.hopPhase)) * 18
          : 0;
      sy = Math.min(h * 0.79, Math.max(h * 0.56, sy)) - hop;
    }
    const radius = Math.max(24, Math.min(72, 34 * (node.data.size || 1) * depthScale));
    return { sx, sy, depthScale, radius };
  }

  public pickEntityUid(screenX: number, screenY: number): string | null {
    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = this.mountEl.clientHeight || window.innerHeight;
    const sorted = Array.from(this.nodes.values()).sort((a, b) => b.z - a.z);
    for (const node of sorted) {
      const { sx, sy, radius } = this.getScreenRect(node, w, h);
      if (Math.hypot(screenX - sx, screenY - sy) <= radius * 1.15) {
        return node.data.uid;
      }
    }
    return null;
  }

  public capturePng(): string {
    return this.canvas.toDataURL('image/png');
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsedSec += dt;

    // Keyboard horizontal navigation
    const panSpeed = 24 / this.camZoom;
    if (this.keys.has('arrowleft') || this.keys.has('a')) this.camX -= panSpeed * dt;
    if (this.keys.has('arrowright') || this.keys.has('d')) this.camX += panSpeed * dt;
    this.controls.target.x = this.camX;

    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = this.mountEl.clientHeight || window.innerHeight;
    const ctx = this.ctx;

    // Backdrop (always lush infinite valley with sky, rolling hills, water, weather!)
    drawWorldBackdrop(ctx, w, h, this.camX * 18, 1, this.activeEvent, this.elapsedSec);

    // Subtle distant mountains + clouds for spacious depth
    ctx.save();
    ctx.fillStyle = this.activeEvent?.def.effect === 'night' ? 'rgba(30,41,59,0.7)' : 'rgba(255,255,255,0.72)';
    for (let i = 0; i < 6; i++) {
      const cx = (((i * 290 - this.camX * 4 + this.elapsedSec * 9) % (w + 320)) + (w + 320)) % (w + 320) - 160;
      const cy = h * (0.14 + (i % 3) * 0.08);
      ctx.beginPath();
      ctx.arc(cx, cy, 28, 0, Math.PI * 2);
      ctx.arc(cx + 26, cy - 8, 34, 0, Math.PI * 2);
      ctx.arc(cx + 58, cy, 24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Update & depth-sort entities
    const sorted = Array.from(this.nodes.values()).sort((a, b) => a.z - b.z);
    for (const node of sorted) {
      if (node.vx !== 0 || node.vz !== 0) {
        node.x += node.vx * dt;
        node.z += node.vz * dt;
        if (node.x > 65 || node.x < -65) node.vx *= -1;
        if (node.data.zone === 'water' && (node.z < 18 || node.z > 52)) node.vz *= -1;
        if (node.data.zone !== 'water' && (node.z < -26 || node.z > 24)) node.vz *= -1;
        node.data.facing = node.vx >= 0 ? 1 : -1;
      }

      const { sx, sy, depthScale } = this.getScreenRect(node, w, h);
      const age = Math.min(1, (now - node.birthTime) / 480);
      const bloom = 1 - Math.pow(1 - age, 3);

      // Soft ground contact shadow
      if (node.data.zone !== 'sky') {
        ctx.save();
        ctx.fillStyle = 'rgba(15,23,42,0.16)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 20 * depthScale, 26 * depthScale * bloom, 7 * depthScale, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(depthScale * bloom * (node.data.size || 1) * 0.92, depthScale * bloom * (node.data.size || 1) * 0.92);
      const renderCopy: WorldEntity = { ...node.data, x: 0, y: 0 };
      drawEntityArtwork(ctx, renderCopy, this.elapsedSec);
      ctx.restore();
    }

    // Weather, rainbow, aurora, eclipse, star name event overlays
    drawEventOverlays(ctx, w, h, this.activeEvent, this.elapsedSec, this.userName);

    this.raf = requestAnimationFrame(this.loop);
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    this.canvas.remove();
  }
}
