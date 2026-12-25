import { ActiveEvent, FaceConfig, SurfacePaintMark, WorldEntity } from '../types/world';
import { groundHeightAt, WATER_LEVEL } from './terrain3d';
import { drawEventOverlays } from './renderer';

interface Node3DSoft {
  data: WorldEntity;
  x: number;
  z: number;
  yOffset: number;
  vx: number;
  vz: number;
  yaw: number;
  birthTime: number;
  hopPhase: number;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Projected {
  sx: number;
  sy: number;
  depth: number;
  scale: number;
  visible: boolean;
}

interface DrawCmd {
  depth: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return hex;
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((num & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

/**
 * True Software 3D Perspective Engine (no WebGL required!).
 * Runs at silky FPS even on Intel HD Graphics Direct3D9Ex / sandboxed browsers
 * with real 360° yaw/pitch orbiting, shaded 3D terrain mesh, turquoise lake,
 * mountains, volumetric clouds, auto-inflating 3D creatures/buildings/transport,
 * customizable 3D eyes/mouths/colors, and rotatable 3D surface paint marks.
 */
export class World2DFallbackEngine {
  public readonly isSoftwareGl = true;
  public readonly isFallback2D = true;
  public readonly controls = { target: { x: 0, y: 1.6, z: 0 } };

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly mountEl: HTMLElement;
  private readonly nodes = new Map<string, Node3DSoft>();
  private activeEvent: ActiveEvent | null = null;
  private userName = '';
  private mode: 'draw' | 'orbit' | 'recolor' | 'erase' = 'draw';

  // Full 3D Spherical Orbit Camera
  private camYaw = 0.0;
  private camPitch = 0.34;
  private camDist = 34;
  private focusUid: string | null = null;

  private dragging = false;
  private lastDragX = 0;
  private lastDragY = 0;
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
    const dpr = Math.min(1.75, window.devicePixelRatio || 1);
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
    this.lastDragY = e.clientY;
    this.canvas.setPointerCapture(e.pointerId);
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastDragX;
    const dy = e.clientY - this.lastDragY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    this.camYaw -= dx * 0.008;
    this.camPitch = Math.max(0.08, Math.min(1.25, this.camPitch + dy * 0.006));
  };

  private handlePointerUp = () => {
    this.dragging = false;
  };

  private handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.camDist = Math.max(7, Math.min(92, this.camDist * (e.deltaY > 0 ? 1.09 : 0.92)));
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
    this.focusUid = null;
    if (preset === 'overview') {
      this.camYaw = 0.45;
      this.camPitch = 0.72;
      this.camDist = 58;
      this.controls.target = { x: 0, y: 1.0, z: 0 };
    } else if (preset === 'lake') {
      this.camYaw = -0.35;
      this.camPitch = 0.3;
      this.camDist = 32;
      this.controls.target = { x: 16, y: -1.0, z: 36 };
    } else if (preset === 'sky') {
      this.camYaw = 0.2;
      this.camPitch = 0.1;
      this.camDist = 30;
      this.controls.target = { x: 0, y: 10, z: 0 };
    } else {
      this.camYaw = 0.0;
      this.camPitch = 0.32;
      this.camDist = 32;
      this.controls.target = { x: 0, y: 1.6, z: 0 };
    }
  }

  public focusEntity(uid: string | null) {
    this.focusUid = uid;
    if (uid) {
      this.camDist = 11.5;
      this.camPitch = 0.24;
    }
  }

  public nudgeCamera(panX: number, zoomDelta: number, rotateYaw = 0, rotatePitch = 0) {
    if (panX !== 0) {
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);
      this.controls.target.x += rightX * panX * 3.0;
      this.controls.target.z += rightZ * panX * 3.0;
    }
    if (zoomDelta !== 0) {
      this.camDist = Math.max(7, Math.min(92, this.camDist * (1 - zoomDelta * 0.12)));
    }
    if (rotateYaw !== 0) {
      this.camYaw += rotateYaw * 0.16;
    }
    if (rotatePitch !== 0) {
      this.camPitch = Math.max(0.08, Math.min(1.25, this.camPitch + rotatePitch * 0.1));
    }
  }

  public getCameraYaw(): number {
    return this.camYaw;
  }

  private getCamBasis() {
    const cx = this.controls.target.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * this.camDist;
    const cy = this.controls.target.y + Math.sin(this.camPitch) * this.camDist;
    const cz = this.controls.target.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * this.camDist;

    const fx = this.controls.target.x - cx;
    const fy = this.controls.target.y - cy;
    const fz = this.controls.target.z - cz;
    const flen = Math.hypot(fx, fy, fz) || 1;
    const fwd = { x: fx / flen, y: fy / flen, z: fz / flen };

    const rx = fwd.z * -1;
    const rz = fwd.x;
    const rlen = Math.hypot(rx, rz) || 1;
    const right = { x: rx / rlen, y: 0, z: rz / rlen };

    const up = {
      x: right.y * fwd.z - right.z * fwd.y,
      y: right.z * fwd.x - right.x * fwd.z,
      z: right.x * fwd.y - right.y * fwd.x,
    };

    return { pos: { x: cx, y: cy, z: cz }, fwd, right, up };
  }

  private project(p: Vec3, w: number, h: number, cam: ReturnType<World2DFallbackEngine['getCamBasis']>): Projected {
    const dx = p.x - cam.pos.x;
    const dy = p.y - cam.pos.y;
    const dz = p.z - cam.pos.z;
    const depth = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
    if (depth < 0.8) {
      return { sx: 0, sy: 0, depth, scale: 0, visible: false };
    }
    const focal = Math.min(w, h) * 0.92;
    const scale = focal / depth;
    const camX = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
    const camY = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
    return {
      sx: w * 0.5 + camX * scale,
      sy: h * 0.5 - camY * scale,
      depth,
      scale,
      visible: true,
    };
  }

  public projectScreenToWorld(screenX: number, screenY: number, zone: 'sky' | 'land' | 'water') {
    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = this.mountEl.clientHeight || window.innerHeight;
    const cam = this.getCamBasis();
    const focal = Math.min(w, h) * 0.92;
    const nx = (screenX - w * 0.5) / focal;
    const ny = (h * 0.5 - screenY) / focal;
    const dir = {
      x: cam.fwd.x + cam.right.x * nx + cam.up.x * ny,
      y: cam.fwd.y + cam.right.y * nx + cam.up.y * ny,
      z: cam.fwd.z + cam.right.z * nx + cam.up.z * ny,
    };
    const planeY = zone === 'sky' ? 11 : zone === 'water' ? WATER_LEVEL : 0.4;
    if (Math.abs(dir.y) > 0.02) {
      const t = (planeY - cam.pos.y) / dir.y;
      if (t > 2 && t < 110) {
        return {
          x: Math.max(-68, Math.min(68, cam.pos.x + dir.x * t)),
          z: Math.max(-68, Math.min(68, cam.pos.z + dir.z * t)),
        };
      }
    }
    return {
      x: this.controls.target.x + (screenX - w * 0.5) * 0.04,
      z: zone === 'water' ? 36 : this.controls.target.z,
    };
  }

  public addEntity(e: WorldEntity, x3: number, z3: number) {
    const speed =
      e.gait === 'still' || e.gait === 'sway' || e.gait === 'spin' || e.gait === 'pulse'
        ? 0
        : e.gait === 'gallop' || e.gait === 'drive' || e.gait === 'fly' || e.gait === 'soar'
        ? 3.6
        : 1.5;
    const ang = Math.random() * Math.PI * 2;
    this.nodes.set(e.uid, {
      data: e,
      x: x3,
      z: z3,
      yOffset: e.zone === 'sky' ? 9 + Math.random() * 5 : 0,
      vx: Math.cos(ang) * speed,
      vz: Math.sin(ang) * speed,
      yaw: Math.atan2(Math.cos(ang), Math.sin(ang)),
      birthTime: performance.now(),
      hopPhase: Math.random() * Math.PI * 2,
    });
  }

  public removeEntity(uid: string) {
    this.nodes.delete(uid);
    if (this.focusUid === uid) this.focusUid = null;
  }

  public recolorEntity(uid: string, colorHex: string) {
    const node = this.nodes.get(uid);
    if (!node) return;
    node.data.primary = colorHex;
  }

  public updateEntityAppearance(uid: string, patch: Partial<WorldEntity>) {
    const node = this.nodes.get(uid);
    if (!node) return;
    Object.assign(node.data, patch);
  }

  public addSurfaceMark(uid: string, mark: SurfacePaintMark) {
    const node = this.nodes.get(uid);
    if (!node) return;
    const marks = node.data.surfaceMarks || [];
    marks.push(mark);
    if (marks.length > 260) marks.shift();
    node.data.surfaceMarks = marks;
  }

  public clearAll() {
    this.nodes.clear();
    this.focusUid = null;
  }

  public pickEntityUid(screenX: number, screenY: number): string | null {
    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = this.mountEl.clientHeight || window.innerHeight;
    const cam = this.getCamBasis();
    let bestUid: string | null = null;
    let bestDepth = Infinity;
    this.nodes.forEach((node) => {
      const baseH = node.data.zone === 'sky' ? node.yOffset : node.data.zone === 'water' ? WATER_LEVEL + 0.5 : groundHeightAt(node.x, node.z) + 1.4;
      const p = this.project({ x: node.x, y: baseH, z: node.z }, w, h, cam);
      if (!p.visible) return;
      const hitR = Math.max(24, 2.2 * (node.data.size || 1) * p.scale);
      if (Math.hypot(screenX - p.sx, screenY - p.sy) <= hitR && p.depth < bestDepth) {
        bestDepth = p.depth;
        bestUid = node.data.uid;
      }
    });
    return bestUid;
  }

  public capturePng(): string {
    return this.canvas.toDataURL('image/png');
  }

  private drawFaceOnHead(
    ctx: CanvasRenderingContext2D,
    hx: number,
    hy: number,
    r: number,
    face: FaceConfig | undefined,
    fallbackAccent: string
  ) {
    const eyeStyle = face?.eyeStyle || 'round';
    const eyeCount = Math.max(1, Math.min(5, face?.eyeCount || 2));
    const eyeColor = face?.eyeColor || fallbackAccent || '#111827';
    const mouthStyle = face?.mouthStyle || 'smile';
    const mouthColor = face?.mouthColor || '#7F1D1D';

    // Eyes
    for (let i = 0; i < eyeCount; i++) {
      const spread = eyeCount === 1 ? 0 : (i - (eyeCount - 1) / 2) * (r * 0.62);
      const ex = hx + spread;
      const ey = hy - r * 0.16;
      const er = Math.max(2.2, r * (eyeCount > 3 ? 0.18 : 0.24));

      if (eyeStyle === 'happy') {
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = Math.max(1.5, er * 0.45);
        ctx.beginPath();
        ctx.arc(ex, ey + er * 0.25, er, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else if (eyeStyle === 'sleepy') {
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = Math.max(1.5, er * 0.4);
        ctx.beginPath();
        ctx.moveTo(ex - er, ey);
        ctx.lineTo(ex + er, ey);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex, ey, er, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = eyeStyle === 'star' ? '#FACC15' : eyeColor;
        ctx.beginPath();
        ctx.arc(ex, ey, er * 0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex + er * 0.22, ey - er * 0.22, er * 0.22, 0, Math.PI * 2);
        ctx.fill();
        if (eyeStyle === 'fierce') {
          ctx.strokeStyle = '#111827';
          ctx.lineWidth = Math.max(1.4, er * 0.4);
          ctx.beginPath();
          const dir = spread >= 0 ? -1 : 1;
          ctx.moveTo(ex - er, ey - er * (1.1 + dir * 0.25));
          ctx.lineTo(ex + er, ey - er * (1.1 - dir * 0.25));
          ctx.stroke();
        }
        if (eyeStyle === 'glasses') {
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = Math.max(1.5, er * 0.32);
          ctx.beginPath();
          ctx.arc(ex, ey, er * 1.25, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // Blush
    if (face?.blush) {
      ctx.fillStyle = 'rgba(244, 114, 182, 0.42)';
      ctx.beginPath();
      ctx.ellipse(hx - r * 0.52, hy + r * 0.14, r * 0.18, r * 0.11, 0, 0, Math.PI * 2);
      ctx.ellipse(hx + r * 0.52, hy + r * 0.14, r * 0.18, r * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mouth
    const my = hy + r * 0.3;
    ctx.strokeStyle = mouthColor;
    ctx.fillStyle = mouthColor;
    ctx.lineWidth = Math.max(1.5, r * 0.1);
    ctx.lineCap = 'round';
    if (mouthStyle === 'smile') {
      ctx.beginPath();
      ctx.arc(hx, my - r * 0.1, r * 0.3, 0.18 * Math.PI, 0.82 * Math.PI);
      ctx.stroke();
    } else if (mouthStyle === 'open') {
      ctx.beginPath();
      ctx.arc(hx, my - r * 0.05, r * 0.28, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
    } else if (mouthStyle === 'teeth') {
      ctx.fillRect(hx - r * 0.3, my - r * 0.1, r * 0.6, r * 0.24);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(hx - r * 0.24, my - r * 0.08, r * 0.48, r * 0.1);
    } else if (mouthStyle === 'ooh') {
      ctx.beginPath();
      ctx.arc(hx, my, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    } else if (mouthStyle === 'beak') {
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(hx - r * 0.22, my - r * 0.1);
      ctx.lineTo(hx + r * 0.22, my - r * 0.1);
      ctx.lineTo(hx, my + r * 0.25);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(hx - r * 0.24, my);
      ctx.lineTo(hx + r * 0.24, my);
      ctx.stroke();
    }
  }

  private enqueueEntity3D(
    cmds: DrawCmd[],
    node: Node3DSoft,
    w: number,
    h: number,
    cam: ReturnType<World2DFallbackEngine['getCamBasis']>,
    now: number
  ) {
    const e = node.data;
    const t = this.elapsedSec;
    const age = Math.min(1, (now - node.birthTime) / 620);
    // Auto-3D Inflate bounce animation!
    const inflate = 1 - Math.pow(1 - age, 3) + Math.sin(age * Math.PI) * 0.12;
    const s = (e.size || 1) * Math.max(0.15, inflate);

    let baseY = 0;
    if (e.zone === 'sky') {
      baseY = node.yOffset + Math.sin(t * 1.5 + node.hopPhase) * 1.1;
    } else if (e.zone === 'water') {
      baseY = WATER_LEVEL + Math.sin(t * 2.1 + node.hopPhase) * 0.16;
    } else {
      baseY = groundHeightAt(node.x, node.z);
      if (e.gait === 'hop' || e.gait === 'leap') {
        baseY += Math.abs(Math.sin(t * 3.8 + node.hopPhase)) * 0.85;
      }
    }

    const centerProj = this.project({ x: node.x, y: baseY + 1.2 * s, z: node.z }, w, h, cam);
    if (!centerProj.visible) return;

    const toLocal = (lx: number, ly: number, lz: number): Vec3 => {
      const cy = Math.cos(node.yaw);
      const sy = Math.sin(node.yaw);
      return {
        x: node.x + (lx * cy + lz * sy) * s,
        y: baseY + ly * s,
        z: node.z + (-lx * sy + lz * cy) * s,
      };
    };

    const pushSphere = (lx: number, ly: number, lz: number, rad: number, color: string, outline = false) => {
      const p = this.project(toLocal(lx, ly, lz), w, h, cam);
      if (!p.visible) return;
      const pr = Math.max(2, rad * s * p.scale);
      cmds.push({
        depth: p.depth,
        draw: (ctx) => {
          const g = ctx.createRadialGradient(p.sx - pr * 0.3, p.sy - pr * 0.32, pr * 0.08, p.sx, p.sy, pr);
          g.addColorStop(0, shadeHex(color, 1.32));
          g.addColorStop(0.55, color);
          g.addColorStop(1, shadeHex(color, 0.6));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, pr, 0, Math.PI * 2);
          ctx.fill();
          if (outline) {
            ctx.strokeStyle = 'rgba(15,23,42,0.22)';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        },
      });
    };

    const pushBox = (lx: number, ly: number, lz: number, bw: number, bh: number, color: string) => {
      const p = this.project(toLocal(lx, ly, lz), w, h, cam);
      if (!p.visible) return;
      const rw = Math.max(3, bw * s * p.scale);
      const rh = Math.max(3, bh * s * p.scale);
      cmds.push({
        depth: p.depth,
        draw: (ctx) => {
          ctx.fillStyle = shadeHex(color, 0.96);
          ctx.fillRect(p.sx - rw / 2, p.sy - rh / 2, rw, rh);
          ctx.fillStyle = shadeHex(color, 1.2);
          ctx.fillRect(p.sx - rw / 2, p.sy - rh / 2, rw, rh * 0.24);
          ctx.strokeStyle = shadeHex(color, 0.6);
          ctx.lineWidth = 1;
          ctx.strokeRect(p.sx - rw / 2, p.sy - rh / 2, rw, rh);
        },
      });
    };

    // Ground contact shadow
    if (e.zone !== 'sky') {
      const sp = this.project({ x: node.x, y: groundHeightAt(node.x, node.z) + 0.05, z: node.z }, w, h, cam);
      if (sp.visible) {
        cmds.push({
          depth: sp.depth + 0.5,
          draw: (ctx) => {
            ctx.fillStyle = 'rgba(15,23,42,0.22)';
            ctx.beginPath();
            ctx.ellipse(sp.sx, sp.sy, Math.max(6, 1.3 * s * sp.scale), Math.max(3, 0.45 * s * sp.scale), 0, 0, Math.PI * 2);
            ctx.fill();
          },
        });
      }
    }

    // Build real multi-part 3D silhouette by category!
    if (e.category === 'mystery' && e.mystery && e.mystery.points.length >= 3) {
      // Extruded 3D ribbon/blob built from user's exact drawn stroke
      const pts = e.mystery.points;
      const sc = 0.032;
      const pFront = this.project(toLocal(0, 1.4, 0.35), w, h, cam);
      const pBack = this.project(toLocal(0, 1.4, -0.35), w, h, cam);
      cmds.push({
        depth: pBack.depth,
        draw: (ctx) => {
          ctx.fillStyle = shadeHex(e.primary, 0.62);
          ctx.beginPath();
          pts.forEach((pt, i) => {
            const p = this.project(toLocal(pt.x * sc, 1.5 - pt.y * sc, -0.36), w, h, cam);
            if (i === 0) ctx.moveTo(p.sx, p.sy);
            else ctx.lineTo(p.sx, p.sy);
          });
          if (e.mystery?.closed) ctx.closePath();
          ctx.fill();

          ctx.fillStyle = e.primary;
          ctx.beginPath();
          pts.forEach((pt, i) => {
            const p = this.project(toLocal(pt.x * sc, 1.5 - pt.y * sc, 0.36), w, h, cam);
            if (i === 0) ctx.moveTo(p.sx, p.sy);
            else ctx.lineTo(p.sx, p.sy);
          });
          if (e.mystery?.closed) ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = e.secondary;
          ctx.lineWidth = 2;
          ctx.stroke();

          if (pFront.visible) {
            this.drawFaceOnHead(ctx, pFront.sx, pFront.sy, Math.max(10, 0.68 * s * pFront.scale), e.face, e.accent);
          }
        },
      });
    } else if (e.category === 'buildings') {
      pushBox(0, 1.2, 0, 2.8, 2.4, e.primary);
      const apex = this.project(toLocal(0, 3.8, 0), w, h, cam);
      const lft = this.project(toLocal(-1.6, 2.35, 0), w, h, cam);
      const rgt = this.project(toLocal(1.6, 2.35, 0), w, h, cam);
      if (apex.visible && lft.visible && rgt.visible) {
        cmds.push({
          depth: apex.depth - 0.1,
          draw: (ctx) => {
            ctx.fillStyle = e.secondary;
            ctx.beginPath();
            ctx.moveTo(apex.sx, apex.sy);
            ctx.lineTo(lft.sx, lft.sy);
            ctx.lineTo(rgt.sx, rgt.sy);
            ctx.closePath();
            ctx.fill();
          },
        });
      }
      pushBox(0, 0.65, 1.35, 0.72, 1.3, '#5C3A21');
    } else if (e.category === 'plants') {
      pushBox(0, 1.2, 0, 0.45, 2.4, '#6B4226');
      pushSphere(0, 2.9, 0, 1.25, e.primary);
      pushSphere(-0.78, 2.55, 0.25, 0.85, e.primary);
      pushSphere(0.78, 2.6, -0.2, 0.88, e.primary);
    } else if (e.category === 'transport') {
      pushBox(0, 0.85, 0, 2.2, 0.9, e.primary);
      pushBox(0, 1.55, -0.1, 1.4, 0.68, '#BAE6FD');
      [-0.85, 0.85].forEach((wx) => {
        pushSphere(wx, 0.42, 0.75, 0.36, '#1C1917');
        pushSphere(wx, 0.42, -0.75, 0.36, '#1C1917');
      });
    } else {
      // Multi-part 3D Creature / Bird / Dino / Mythical / Object with live articulated gait!
      const swing = Math.sin(t * 6.5 + node.hopPhase) * 0.28;
      // 4 animated legs
      if (e.category !== 'aquatic' && e.category !== 'objects') {
        [-0.45, 0.45].forEach((lx, i) => {
          pushSphere(lx, 0.45, 0.55 + (i % 2 === 0 ? swing : -swing), 0.2, e.secondary);
          pushSphere(lx, 0.45, -0.55 + (i % 2 === 0 ? -swing : swing), 0.2, e.secondary);
        });
      }
      // Sculpted 3D torso
      pushSphere(0, 1.25, 0, e.category === 'objects' ? 0.92 : 0.88, e.primary, true);
      pushSphere(0, 1.22, -0.55, 0.68, e.primary);

      // Flapping wings for birds/mythical/winged insects
      if (e.category === 'birds' || e.category === 'mythical' || ['butterfly', 'bee', 'dragonfly'].includes(e.form)) {
        const wy = 1.65 + Math.sin(t * 8 + node.hopPhase) * 0.52;
        pushSphere(-1.15, wy, 0, 0.58, e.secondary);
        pushSphere(1.15, wy, 0, 0.58, e.secondary);
      }

      // Ears / Horns
      if (e.category === 'mammals' || e.category === 'mythical') {
        pushSphere(-0.42, 2.38, 0.85, 0.2, e.secondary);
        pushSphere(0.42, 2.38, 0.85, 0.2, e.secondary);
      }

      // Rotatable 3D Head + Eyes & Mouth
      const headLocal = { x: 0, y: 1.92, z: 0.92 };
      const headWorld = toLocal(headLocal.x, headLocal.y, headLocal.z);
      const hp = this.project(headWorld, w, h, cam);
      if (hp.visible) {
        const hr = Math.max(5, 0.56 * s * hp.scale);
        // Check if head is facing camera so eyes/mouth hide naturally when you rotate behind!
        const faceDirX = Math.sin(node.yaw);
        const faceDirZ = Math.cos(node.yaw);
        const toCamX = cam.pos.x - headWorld.x;
        const toCamZ = cam.pos.z - headWorld.z;
        const dot = (faceDirX * toCamX + faceDirZ * toCamZ) / (Math.hypot(toCamX, toCamZ) || 1);

        cmds.push({
          depth: hp.depth - 0.15,
          draw: (ctx) => {
            const g = ctx.createRadialGradient(hp.sx - hr * 0.28, hp.sy - hr * 0.3, hr * 0.08, hp.sx, hp.sy, hr);
            g.addColorStop(0, shadeHex(e.primary, 1.32));
            g.addColorStop(0.6, e.primary);
            g.addColorStop(1, shadeHex(e.primary, 0.58));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(hp.sx, hp.sy, hr, 0, Math.PI * 2);
            ctx.fill();
            if (dot > -0.15) {
              this.drawFaceOnHead(ctx, hp.sx, hp.sy, hr, e.face, e.accent);
            }
          },
        });
      }
    }

    // Render any user-painted 3D surface brushstrokes directly on the rotating 3D model!
    if (e.surfaceMarks && e.surfaceMarks.length > 0) {
      e.surfaceMarks.forEach((m) => {
        const mx = Math.sin(m.theta) * 0.95;
        const mz = Math.cos(m.theta) * 0.95;
        const my = 0.5 + m.ny * 2.1;
        const mp = this.project(toLocal(mx, my, mz), w, h, cam);
        if (!mp.visible) return;
        const dotR = Math.max(2.5, m.size * 0.16 * s * mp.scale);
        cmds.push({
          depth: mp.depth - 0.28,
          draw: (ctx) => {
            ctx.fillStyle = m.color;
            ctx.beginPath();
            ctx.arc(mp.sx, mp.sy, dotR, 0, Math.PI * 2);
            ctx.fill();
          },
        });
      });
    }
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsedSec += dt;

    // Keyboard 3D orbit/pan controls
    if (this.keys.has('arrowleft') || this.keys.has('a')) this.camYaw += 1.4 * dt;
    if (this.keys.has('arrowright') || this.keys.has('d')) this.camYaw -= 1.4 * dt;
    if (this.keys.has('arrowup') || this.keys.has('w')) this.camDist = Math.max(7, this.camDist - 18 * dt);
    if (this.keys.has('arrowdown') || this.keys.has('s')) this.camDist = Math.min(92, this.camDist + 18 * dt);

    // Smoothly track focused sculpture when painting its 3D surface
    if (this.focusUid) {
      const fNode = this.nodes.get(this.focusUid);
      if (fNode) {
        const ty = (fNode.data.zone === 'sky' ? fNode.yOffset : groundHeightAt(fNode.x, fNode.z)) + 1.5;
        this.controls.target.x += (fNode.x - this.controls.target.x) * 0.14;
        this.controls.target.y += (ty - this.controls.target.y) * 0.14;
        this.controls.target.z += (fNode.z - this.controls.target.z) * 0.14;
      }
    }

    const w = this.mountEl.clientWidth || window.innerWidth;
    const h = this.mountEl.clientHeight || window.innerHeight;
    const ctx = this.ctx;
    const cam = this.getCamBasis();
    const eff = this.activeEvent?.def.effect;
    const isNight = Boolean(
      eff && ['night', 'stars', 'aurora', 'lunar_eclipse', 'meteor_shower', 'star_name', 'lanterns', 'moon_sea'].includes(eff)
    );

    // 1. Atmospheric 3D Sky Gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
    skyGrad.addColorStop(0, isNight ? '#0B1120' : eff === 'dusk' ? '#5B21B6' : eff === 'dawn' ? '#4F46E5' : '#3B82D6');
    skyGrad.addColorStop(1, isNight ? '#1E293B' : eff === 'dusk' ? '#FB7185' : eff === 'dawn' ? '#FDBA74' : '#DCEEFF');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Drifting 3D sky clouds
    ctx.fillStyle = isNight ? 'rgba(148,163,184,0.16)' : 'rgba(255,255,255,0.72)';
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + this.elapsedSec * 0.025;
      const cp = this.project({ x: Math.cos(ang) * 75, y: 26 + (i % 3) * 5, z: Math.sin(ang) * 75 }, w, h, cam);
      if (cp.visible) {
        const cr = Math.max(12, 5.5 * cp.scale);
        ctx.beginPath();
        ctx.ellipse(cp.sx, cp.sy, cr * 1.9, cr * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Real 3D Perspective Shaded Terrain Mesh Grid + Shimmering Lake Basin
    const cmds: DrawCmd[] = [];
    const grid = 11;
    const step = 12;
    for (let gx = -grid; gx < grid; gx++) {
      for (let gz = -grid; gz < grid; gz++) {
        const x0 = gx * step;
        const z0 = gz * step;
        const x1 = x0 + step;
        const z1 = z0 + step;
        const y00 = Math.max(WATER_LEVEL, groundHeightAt(x0, z0));
        const y10 = Math.max(WATER_LEVEL, groundHeightAt(x1, z0));
        const y11 = Math.max(WATER_LEVEL, groundHeightAt(x1, z1));
        const y01 = Math.max(WATER_LEVEL, groundHeightAt(x0, z1));
        const avgY = (y00 + y10 + y11 + y01) * 0.25;
        const isWater = groundHeightAt(x0 + step / 2, z0 + step / 2) <= WATER_LEVEL + 0.1;

        const p0 = this.project({ x: x0, y: isWater ? WATER_LEVEL : y00, z: z0 }, w, h, cam);
        const p1 = this.project({ x: x1, y: isWater ? WATER_LEVEL : y10, z: z0 }, w, h, cam);
        const p2 = this.project({ x: x1, y: isWater ? WATER_LEVEL : y11, z: z1 }, w, h, cam);
        const p3 = this.project({ x: x0, y: isWater ? WATER_LEVEL : y01, z: z1 }, w, h, cam);
        if (!p0.visible && !p1.visible && !p2.visible && !p3.visible) continue;
        if (!p0.visible || !p1.visible || !p2.visible || !p3.visible) continue;

        const depth = (p0.depth + p1.depth + p2.depth + p3.depth) * 0.25;
        const shade = 0.85 + Math.max(-0.22, Math.min(0.25, (y10 - y00) * 0.06));
        const baseCol = isWater
          ? '#1E8FB5'
          : avgY > 14
          ? '#E2E8F0'
          : avgY > 6
          ? '#7C7A72'
          : avgY < WATER_LEVEL + 0.8
          ? '#D8C39A'
          : (gx + gz) % 2 === 0
          ? '#659B52'
          : '#5C8D4F';
        const col = shadeHex(baseCol, shade * (isNight ? 0.45 : 1));

        cmds.push({
          depth: depth + 12,
          draw: (c) => {
            c.fillStyle = col;
            c.beginPath();
            c.moveTo(p0.sx, p0.sy);
            c.lineTo(p1.sx, p1.sy);
            c.lineTo(p2.sx, p2.sy);
            c.lineTo(p3.sx, p3.sy);
            c.closePath();
            c.fill();
            c.strokeStyle = isWater ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)';
            c.lineWidth = 0.6;
            c.stroke();
          },
        });
      }
    }

    // 3. Update & Enqueue all 3D Entities
    this.nodes.forEach((node) => {
      if (this.focusUid !== node.data.uid && (node.vx !== 0 || node.vz !== 0)) {
        node.x += node.vx * dt;
        node.z += node.vz * dt;
        const d = Math.hypot(node.x, node.z);
        if (d > 62) {
          const pull = Math.atan2(-node.z, -node.x);
          const sp = Math.hypot(node.vx, node.vz);
          node.vx = Math.cos(pull) * sp;
          node.vz = Math.sin(pull) * sp;
        }
        node.yaw = Math.atan2(node.vx, node.vz);
      }
      this.enqueueEntity3D(cmds, node, w, h, cam, now);
    });

    // Painter's depth sort far → near
    cmds.sort((a, b) => b.depth - a.depth);
    for (let i = 0; i < cmds.length; i++) {
      cmds[i].draw(ctx);
    }

    // 4. Weather / Rainbow / Aurora / Celebration overlays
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
