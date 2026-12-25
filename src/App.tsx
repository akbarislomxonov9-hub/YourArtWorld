import {
  BookOpen,
  Brush,
  Camera,
  ChevronDown,
  ChevronUp,
  Eraser,
  Hand,
  Orbit,
  Palette,
  Pencil,
  RotateCcw,
  Save,
  Sparkles,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CatalogDrawer } from './components/CatalogDrawer';
import { ChoiceOverlay } from './components/ChoiceOverlay';
import { EventsDrawer } from './components/EventsDrawer';
import { HandCameraPip } from './components/HandCameraPip';
import { HandGesturesDrawer } from './components/HandGesturesDrawer';
import { SurfacePainterPanel } from './components/SurfacePainterPanel';
import { CATALOG, CATALOG_BY_ID } from './data/catalog';
import { WORLD_EVENTS } from './data/events';
import { HAND_GESTURES } from './data/handGestures';
import { worldAudio } from './engine/audio';
import { DrawFingerMode, HandFrameState, HandTrackerEngine } from './engine/handTracker';
import { analyzeStroke, recognizeStroke } from './engine/recognizer';
import { clearSavedWorld, loadWorld, saveWorld } from './engine/storage';
import { World2DFallbackEngine } from './engine/World2DFallbackEngine';
import { World3DEngine } from './engine/World3DEngine';

type WorldEngine = World3DEngine | World2DFallbackEngine;
import {
  ActiveEvent,
  EntityDef,
  EventDef,
  PendingStroke,
  Point,
  SurfacePaintMark,
  WorldEntity,
} from './types/world';

const GLOW_DURATION_MS = 820;
const AUTO_SELECT_MS = 3800;

type Tool3D = 'draw' | 'orbit' | 'recolor' | 'erase';
type CamPreset = 'valley' | 'overview' | 'lake' | 'sky';

const PALETTE = [
  '#1C1917',
  '#DC2626',
  '#EA580C',
  '#F59E0B',
  '#16A34A',
  '#0284C7',
  '#2563EB',
  '#7C3AED',
  '#EC4899',
  '#F8FAFC',
];

function createEntityFromDef(
  def: EntityDef,
  x3: number,
  z3: number,
  size: number,
  colorOverride?: string,
  isGuest = false
): WorldEntity {
  return {
    uid: `ent-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    defId: def.id,
    name: def.name,
    category: def.category,
    zone: def.zone,
    x: x3,
    y: def.zone === 'sky' ? 0.24 : def.zone === 'water' ? 0.85 : 0.62,
    z3,
    size: size * (def.scale ?? 1),
    vx: 0,
    facing: 1,
    primary: colorOverride || def.primary,
    secondary: def.secondary,
    accent: def.accent,
    pattern: def.pattern,
    gait: def.gait,
    sound: def.sound,
    behavior: def.behavior,
    form: def.form,
    phase: Math.random() * Math.PI * 2,
    birthTime: performance.now(),
    paintOriginX: 0,
    paintOriginY: 0,
    isGuest,
  };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const strokeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<WorldEngine | null>(null);

  const entitiesRef = useRef<WorldEntity[]>([]);
  const drawingPtsRef = useRef<Point[]>([]);
  const isDrawingRef = useRef(false);
  const pendingRef = useRef<PendingStroke | null>(null);
  const recentlyUsedRef = useRef<Set<number>>(new Set());
  const activeEventRef = useRef<ActiveEvent | null>(null);
  const eventTimerRef = useRef<number>(0);

  const [tool, setTool] = useState<Tool3D>('draw');
  const [color, setColor] = useState('#1C1917');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [dockOpen, setDockOpen] = useState(true);
  const [muted, setMuted] = useState(false);
  const [entityCount, setEntityCount] = useState(0);
  const [discoveredIds, setDiscoveredIds] = useState<Set<number>>(() => new Set());
  const [triggeredEventIds, setTriggeredEventIds] = useState<Set<number>>(() => new Set());
  const [pendingUI, setPendingUI] = useState<PendingStroke | null>(null);
  const [activeEventUI, setActiveEventUI] = useState<ActiveEvent | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [eventsOpen, setEventsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [userName, setUserName] = useState('');
  const [webglLost, setWebglLost] = useState(false);
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight });

  // 3D surface painter & face/color studio state
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [selectedVersion, setSelectedVersion] = useState(0);
  const [surfacePaintActive, setSurfacePaintActive] = useState(false);
  const [surfaceBrushColor, setSurfaceBrushColor] = useState('#DC2626');
  const [surfaceBrushSize, setSurfaceBrushSize] = useState(1.6);

  // Hand-tracking camera & 50 gestures state
  const [handCamOpen, setHandCamOpen] = useState(false);
  const [handCamStatus, setHandCamStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [handCamMsg, setHandCamMsg] = useState('Kamera yuklanmoqda...');
  const [handGestureLabel, setHandGestureLabel] = useState('Qo‘lingizni ko‘rsating');
  const [activeGestureCode, setActiveGestureCode] = useState<string | null>(null);
  const [drawFingerMode, setDrawFingerMode] = useState<DrawFingerMode>('thumb');
  const [gesturesDrawerOpen, setGesturesDrawerOpen] = useState(false);
  const [enabledGestureIds, setEnabledGestureIds] = useState<Set<number>>(
    () => new Set(HAND_GESTURES.map((g) => g.id))
  );

  const handTrackerRef = useRef<HandTrackerEngine | null>(null);
  const handCursorRef = useRef<{ x: number; y: number; visible: boolean; drawing: boolean; neon: boolean; width: number }>({
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
    visible: false,
    drawing: false,
    neon: false,
    width: 4.5,
  });
  const handWasDrawingRef = useRef(false);
  const handStrokePtsRef = useRef<Point[]>([]);
  const lastGestureFireRef = useRef<Record<string, number>>({});
  const enabledGestureIdsRef = useRef(enabledGestureIds);
  enabledGestureIdsRef.current = enabledGestureIds;

  const toolRef = useRef<Tool3D>(tool);
  const colorRef = useRef(color);
  const drawFingerModeRef = useRef<DrawFingerMode>(drawFingerMode);
  const selectedUidRef = useRef<string | null>(selectedUid);
  const surfacePaintActiveRef = useRef(surfacePaintActive);
  const surfaceBrushColorRef = useRef(surfaceBrushColor);
  const surfaceBrushSizeRef = useRef(surfaceBrushSize);
  const isSurfacePaintingRef = useRef(false);
  const lastPaintMarkTimeRef = useRef(0);

  toolRef.current = tool;
  colorRef.current = color;
  drawFingerModeRef.current = drawFingerMode;
  selectedUidRef.current = selectedUid;
  surfacePaintActiveRef.current = surfacePaintActive;
  surfaceBrushColorRef.current = surfaceBrushColor;
  surfaceBrushSizeRef.current = surfaceBrushSize;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  const persistNow = useCallback(
    (showNotice = false) => {
      const ok = saveWorld({
        version: 2,
        entities: entitiesRef.current,
        discoveredIds: Array.from(discoveredIds),
        triggeredEventIds: Array.from(triggeredEventIds),
        userName,
        cameraX: 0,
        lastSavedAt: Date.now(),
      });
      if (showNotice) {
        showToast(ok ? '3D dunyo saqlandi' : 'Saqlab bo‘lmadi');
      }
    },
    [discoveredIds, triggeredEventIds, userName, showToast]
  );

  // Mount Three.js 3D Engine once inside isolated container
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let engine: WorldEngine;
    try {
      engine = new World3DEngine(mount, () => setWebglLost(true));
    } catch {
      engine = new World2DFallbackEngine(mount);
    }
    engineRef.current = engine;

    // Restore saved entities into the 3D scene
    const saved = loadWorld();
    if (saved && saved.entities.length > 0) {
      entitiesRef.current = saved.entities;
      saved.entities.forEach((e, i) => {
        const x3 = e.z3 !== undefined ? e.x : (i - saved.entities.length / 2) * 5;
        const z3 = e.z3 !== undefined ? e.z3 : Math.sin(i * 1.4) * 14;
        engine.addEntity(e, x3, z3);
      });
      setEntityCount(saved.entities.length);
      setDiscoveredIds(new Set(saved.discoveredIds || []));
      setTriggeredEventIds(new Set(saved.triggeredEventIds || []));
      if (saved.userName) {
        setUserName(saved.userName);
        engine.setUserName(saved.userName);
      }
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keep engine interaction mode synced with toolbar tool
  useEffect(() => {
    engineRef.current?.setInteractionMode(tool);
  }, [tool]);

  // Sync userName for star-name event #148
  useEffect(() => {
    engineRef.current?.setUserName(userName);
  }, [userName]);

  // Auto-save whenever state evolves
  useEffect(() => {
    if (entityCount > 0) {
      saveWorld({
        version: 2,
        entities: entitiesRef.current,
        discoveredIds: Array.from(discoveredIds),
        triggeredEventIds: Array.from(triggeredEventIds),
        userName,
        cameraX: 0,
        lastSavedAt: Date.now(),
      });
    }
  }, [entityCount, discoveredIds, triggeredEventIds, userName, selectedVersion]);

  const paintSurfaceAtScreen = useCallback((screenX: number, screenY: number) => {
    const uid = selectedUidRef.current;
    const engine = engineRef.current;
    if (!uid || !engine) return;
    const now = performance.now();
    if (now - lastPaintMarkTimeRef.current < 22) return;
    lastPaintMarkTimeRef.current = now;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const dx = (screenX - w * 0.5) / Math.max(120, Math.min(w, h) * 0.24);
    const dy = (screenY - h * 0.5) / Math.max(120, Math.min(w, h) * 0.28);
    const clampedDx = Math.max(-1.45, Math.min(1.45, dx));
    const clampedNy = Math.max(0.06, Math.min(0.95, 0.55 - dy * 0.45));

    const mark: SurfacePaintMark = {
      theta: engine.getCameraYaw() + clampedDx * 1.15,
      ny: clampedNy,
      color: surfaceBrushColorRef.current,
      size: surfaceBrushSizeRef.current,
    };
    engine.addSurfaceMark(uid, mark);
    const found = entitiesRef.current.find((item) => item.uid === uid);
    if (found) {
      const nextMarks = found.surfaceMarks ? [...found.surfaceMarks, mark] : [mark];
      if (nextMarks.length > 260) nextMarks.shift();
      found.surfaceMarks = nextMarks;
    }
  }, []);

  const updateSelectedEntity = useCallback(
    (patch: Partial<WorldEntity>) => {
      const uid = selectedUidRef.current;
      const engine = engineRef.current;
      if (!uid || !engine) return;
      const found = entitiesRef.current.find((item) => item.uid === uid);
      if (found) {
        Object.assign(found, patch);
      }
      engine.updateEntityAppearance(uid, patch);
      setSelectedVersion((v) => v + 1);
    },
    []
  );

  const clearSelectedSurfaceMarks = useCallback(() => {
    const uid = selectedUidRef.current;
    const engine = engineRef.current;
    if (!uid || !engine) return;
    const found = entitiesRef.current.find((item) => item.uid === uid);
    if (found) {
      found.surfaceMarks = [];
    }
    engine.updateEntityAppearance(uid, { surfaceMarks: [] });
    setSelectedVersion((v) => v + 1);
    showToast('Yuzadagi chiziqlar tozalandi');
  }, [showToast]);

  const openStudioForEntity = useCallback(
    (uid: string) => {
      setSelectedUid(uid);
      setSelectedVersion((v) => v + 1);
      engineRef.current?.focusEntity(uid);
    },
    []
  );

  const finalizeChoice = useCallback(
    (index: number) => {
      const pending = pendingRef.current;
      const engine = engineRef.current;
      if (!pending || pending.phase !== 'choosing' || !engine) return;
      const cand = pending.candidates[index] || pending.candidates[0];
      if (!cand) return;

      const { analysis } = pending;
      const baseSize = Math.max(0.95, Math.min(1.65, Math.hypot(analysis.width, analysis.height) / 140));
      const zone = cand.def?.zone ?? analysis.zone;
      const worldPos = engine.projectScreenToWorld(analysis.centerX, analysis.centerY, zone);

      let newEntity: WorldEntity;
      if (cand.id === 0 && cand.mystery) {
        newEntity = {
          uid: `mys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          defId: 0,
          name: cand.mystery.name,
          category: 'mystery',
          zone,
          x: worldPos.x,
          y: zone === 'sky' ? 0.24 : zone === 'water' ? 0.85 : 0.62,
          z3: worldPos.z,
          size: baseSize,
          vx: 0,
          facing: 1,
          primary: cand.primary,
          secondary: cand.mystery.secondary,
          accent: cand.mystery.accent,
          pattern: cand.mystery.pattern,
          gait: cand.mystery.locomotion === 'bounce' ? 'hop' : 'float',
          sound: 'mystery',
          behavior: cand.mystery.temperament,
          form: 'mystery',
          phase: Math.random() * Math.PI * 2,
          birthTime: performance.now(),
          paintOriginX: 0,
          paintOriginY: 0,
          mystery: cand.mystery,
        };
      } else {
        const def = cand.def || CATALOG_BY_ID.get(cand.id);
        if (!def) return;
        const customColor =
          pending.colorOverride && pending.colorOverride !== '#1C1917'
            ? pending.colorOverride
            : undefined;
        newEntity = createEntityFromDef(def, worldPos.x, worldPos.z, baseSize, customColor);
        recentlyUsedRef.current.add(def.id);
        if (recentlyUsedRef.current.size > 18) {
          const first = recentlyUsedRef.current.values().next().value;
          if (first !== undefined) recentlyUsedRef.current.delete(first);
        }
        setDiscoveredIds((prev) => {
          const next = new Set(prev);
          next.add(def.id);
          return next;
        });
      }

      entitiesRef.current = [...entitiesRef.current, newEntity];
      engine.addEntity(newEntity, newEntity.x, newEntity.z3 ?? 0);
      setEntityCount(entitiesRef.current.length);
      setSelectedUid(newEntity.uid);
      setSelectedVersion((v) => v + 1);
      setSurfacePaintActive(false);
      pendingRef.current = null;
      setPendingUI(null);

      worldAudio.playBloom();
      window.setTimeout(() => {
        worldAudio.playEntity(newEntity.sound, newEntity.defId || 7);
      }, 240);
      showToast(
        newEntity.defId === 0
          ? `Yangi 3D jonzot: ${newEntity.name} (${newEntity.behavior})`
          : `${newEntity.name} — ${newEntity.behavior}`
      );
    },
    [showToast]
  );

  const triggerEvent = useCallback((ev: EventDef) => {
    const engine = engineRef.current;
    const now = performance.now();
    const active: ActiveEvent = { def: ev, startedAt: now, endsAt: now + ev.durationMs };
    activeEventRef.current = active;
    setActiveEventUI(active);
    engine?.setActiveEvent(active);
    worldAudio.playEventFanfare();

    setTriggeredEventIds((prev) => {
      const next = new Set(prev);
      next.add(ev.id);
      return next;
    });

    // If a required entity isn't in the 3D world yet, invite it as a guest!
    if (engine) {
      const present = new Set(entitiesRef.current.map((e) => e.defId));
      const missing = ev.requiredIds.filter((id) => !present.has(id)).slice(0, 1);
      missing.forEach((id) => {
        const def = CATALOG_BY_ID.get(id);
        if (!def) return;
        const x = (Math.random() - 0.5) * 32;
        const z = def.zone === 'water' ? 36 + Math.random() * 14 : (Math.random() - 0.5) * 28;
        const guest = createEntityFromDef(def, x, z, 1.15, undefined, true);
        entitiesRef.current = [...entitiesRef.current, guest];
        engine.addEntity(guest, x, z);
        setEntityCount(entitiesRef.current.length);
        setDiscoveredIds((prev) => {
          const next = new Set(prev);
          next.add(def.id);
          return next;
        });
      });
    }
  }, []);

  const spawnFromCatalog = useCallback(
    (def: EntityDef) => {
      const engine = engineRef.current;
      if (!engine) return;
      const x = engine.controls.target.x + (Math.random() - 0.5) * 14;
      const z = def.zone === 'water' ? 38 + Math.random() * 14 : engine.controls.target.z + (Math.random() - 0.5) * 14;
      const ent = createEntityFromDef(def, x, z, 1.25);
      entitiesRef.current = [...entitiesRef.current, ent];
      engine.addEntity(ent, x, z);
      setEntityCount(entitiesRef.current.length);
      setDiscoveredIds((prev) => {
        const next = new Set(prev);
        next.add(def.id);
        return next;
      });
      worldAudio.playBloom();
      worldAudio.playEntity(def.sound, def.id);
      showToast(`${def.name} 3D dunyoga qo‘shildi`);
    },
    [showToast]
  );

  // Lightweight 2D stroke & glow overlay loop + event scheduler
  useEffect(() => {
    const canvas = strokeCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      setViewport({ w, h });
    };
    resize();
    window.addEventListener('resize', resize);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      // Update pending stroke state (glow -> choose -> auto-select 1st)
      const pending = pendingRef.current;
      if (pending) {
        if (pending.phase === 'glowing' && now - pending.startedAt >= GLOW_DURATION_MS) {
          const candidates = recognizeStroke(
            pending.analysis,
            recentlyUsedRef.current,
            pending.colorOverride && pending.colorOverride !== '#1C1917'
              ? pending.colorOverride
              : undefined
          );
          pending.phase = 'choosing';
          pending.candidates = candidates;
          pending.choiceStartedAt = now;
          setPendingUI({ ...pending });
        } else if (pending.phase === 'choosing' && now - pending.choiceStartedAt >= AUTO_SELECT_MS) {
          finalizeChoice(0);
        }

        // Draw luminous stroke glow on overlay canvas
        if (pendingRef.current && pendingRef.current.rawPoints.length > 1) {
          const age = (now - pendingRef.current.startedAt) / 1000;
          const pulse = 0.7 + Math.sin(age * 10) * 0.3;
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          pendingRef.current.rawPoints.forEach((p, i) => {
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          if (pendingRef.current.analysis.closed) ctx.closePath();
          ctx.strokeStyle = `rgba(250, 204, 21, ${0.42 * pulse})`;
          ctx.lineWidth = 18;
          ctx.stroke();
          ctx.strokeStyle = colorRef.current === '#1C1917' ? '#F59E0B' : colorRef.current;
          ctx.lineWidth = 4.5;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw live active ink stroke (mouse/touch OR thumb/hand camera!)
      const activePts = drawingPtsRef.current.length > 1 ? drawingPtsRef.current : handStrokePtsRef.current;
      if (activePts.length > 1) {
        ctx.save();
        if (handCursorRef.current.neon && handStrokePtsRef.current.length > 1) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
          ctx.lineWidth = handCursorRef.current.width + 12;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          activePts.forEach((p, i) => {
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.stroke();
        }
        ctx.strokeStyle = colorRef.current;
        ctx.lineWidth = handStrokePtsRef.current.length > 1 ? handCursorRef.current.width : 4.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        activePts.forEach((p, i) => {
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
        ctx.restore();
      }

      // Draw glowing virtual thumb/hand cursor dot when camera is tracking!
      if (handCursorRef.current.visible) {
        const hc = handCursorRef.current;
        ctx.save();
        ctx.beginPath();
        ctx.arc(hc.x, hc.y, hc.drawing ? 14 : 18, 0, Math.PI * 2);
        ctx.fillStyle = hc.drawing ? 'rgba(245, 158, 11, 0.28)' : 'rgba(56, 189, 248, 0.18)';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = hc.drawing ? '#F59E0B' : '#0284C7';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(hc.x, hc.y, hc.drawing ? 5.5 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = hc.drawing ? '#F59E0B' : '#FFFFFF';
        ctx.fill();
        ctx.restore();
      }

      // Expire active world event
      if (activeEventRef.current && now >= activeEventRef.current.endsAt) {
        activeEventRef.current = null;
        setActiveEventUI(null);
        engineRef.current?.setActiveEvent(null);
      }

      // Automatic world event scheduler every ~20s once world has creatures
      if (entitiesRef.current.length >= 2 && !activeEventRef.current) {
        eventTimerRef.current += dt;
        if (eventTimerRef.current >= 20) {
          eventTimerRef.current = 0;
          const present = new Set(entitiesRef.current.map((e) => e.defId));
          const matching = WORLD_EVENTS.filter((ev) => ev.requiredIds.some((id) => present.has(id)));
          const pool = matching.length > 0 && Math.random() < 0.72 ? matching : WORLD_EVENTS;
          const chosen = pool[Math.floor(Math.random() * pool.length)];
          if (chosen) triggerEvent(chosen);
        }
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [finalizeChoice, triggerEvent]);

  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (paletteOpen) setPaletteOpen(false);
    const engine = engineRef.current;
    const x = e.clientX;
    const y = e.clientY;

    // Direct freehand painting onto the selected 3D object's surface
    if (surfacePaintActiveRef.current && selectedUidRef.current) {
      isSurfacePaintingRef.current = true;
      paintSurfaceAtScreen(x, y);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (toolRef.current === 'erase' && engine) {
      const uid = engine.pickEntityUid(x, y);
      if (uid) {
        engine.removeEntity(uid);
        entitiesRef.current = entitiesRef.current.filter((item) => item.uid !== uid);
        if (selectedUidRef.current === uid) {
          setSelectedUid(null);
          setSurfacePaintActive(false);
        }
        setEntityCount(entitiesRef.current.length);
        worldAudio.playErase();
      }
      return;
    }

    if (toolRef.current === 'recolor' && engine) {
      const uid = engine.pickEntityUid(x, y);
      if (uid) {
        engine.recolorEntity(uid, colorRef.current);
        const found = entitiesRef.current.find((item) => item.uid === uid);
        if (found) {
          found.primary = colorRef.current;
          setSelectedVersion((v) => v + 1);
          worldAudio.playBloom();
          worldAudio.playEntity(found.sound, found.defId || 5);
          showToast(`${found.name} rangi o‘zgartirildi`);
        }
      }
      return;
    }

    if (toolRef.current === 'draw') {
      if (pendingRef.current && pendingRef.current.phase === 'choosing') {
        finalizeChoice(0);
      }
      isDrawingRef.current = true;
      drawingPtsRef.current = [{ x, y }];
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handleOverlayPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isSurfacePaintingRef.current && surfacePaintActiveRef.current && selectedUidRef.current) {
      paintSurfaceAtScreen(e.clientX, e.clientY);
      return;
    }
    if (!isDrawingRef.current || toolRef.current !== 'draw') return;
    const pts = drawingPtsRef.current;
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(e.clientX - last.x, e.clientY - last.y) >= 4) {
      pts.push({ x: e.clientX, y: e.clientY });
    }
  };

  const handleOverlayPointerUp = () => {
    if (isSurfacePaintingRef.current) {
      isSurfacePaintingRef.current = false;
      setSelectedVersion((v) => v + 1);
      return;
    }
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const pts = drawingPtsRef.current;
    drawingPtsRef.current = [];
    if (pts.length < 3) {
      // Tap on existing 3D creature to focus, open 3D studio & hear its voice!
      if (pts.length > 0 && engineRef.current) {
        const uid = engineRef.current.pickEntityUid(pts[0].x, pts[0].y);
        const found = uid ? entitiesRef.current.find((i) => i.uid === uid) : undefined;
        if (found) {
          openStudioForEntity(found.uid);
          worldAudio.playEntity(found.sound, found.defId || 5);
          showToast(`${found.name}: ${found.behavior}`);
        }
      }
      return;
    }

    const analysis = analyzeStroke(pts, window.innerHeight);
    worldAudio.playGlow();
    const pending: PendingStroke = {
      analysis,
      rawPoints: pts,
      startedAt: performance.now(),
      phase: 'glowing',
      candidates: [],
      choiceStartedAt: 0,
      selectedIndex: 0,
      colorOverride: colorRef.current,
    };
    pendingRef.current = pending;
    setPendingUI(pending);
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    worldAudio.setMuted(next);
  };

  const handleSnapshot = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const dataUrl = engine.capturePng();
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'siz-chizgan-3d-dunyo.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('3D rasm saqlandi');
  };

  const handleResetWorld = () => {
    engineRef.current?.clearAll();
    entitiesRef.current = [];
    activeEventRef.current = null;
    engineRef.current?.setActiveEvent(null);
    pendingRef.current = null;
    clearSavedWorld();
    setEntityCount(0);
    setSelectedUid(null);
    setSurfacePaintActive(false);
    setPendingUI(null);
    setActiveEventUI(null);
    setDiscoveredIds(new Set());
    setTriggeredEventIds(new Set());
    showToast('3D maydon tozalandi');
  };

  const setCam = (preset: CamPreset) => {
    engineRef.current?.setCameraPreset(preset);
    setTool('orbit');
  };

  const commitPointsAsStroke = useCallback((pts: Point[]) => {
    if (pts.length < 3) return;
    const analysis = analyzeStroke(pts, window.innerHeight);
    worldAudio.playGlow();
    const pending: PendingStroke = {
      analysis,
      rawPoints: pts,
      startedAt: performance.now(),
      phase: 'glowing',
      candidates: [],
      choiceStartedAt: 0,
      selectedIndex: 0,
      colorOverride: colorRef.current,
    };
    pendingRef.current = pending;
    setPendingUI(pending);
  }, []);

  // Unified executor for ALL 50 special hand-gesture functions!
  const executeHandGesture = useCallback(
    (code: string, cursorX?: number, cursorY?: number, bypassCooldown = false) => {
      const def = HAND_GESTURES.find((g) => g.code === code);
      if (def && !enabledGestureIdsRef.current.has(def.id) && !bypassCooldown) return;

      const now = performance.now();
      const cooldownMs = code.startsWith('cam_') || code.startsWith('zoom_') || code.startsWith('rotate_') ? 110 : 1200;
      if (!bypassCooldown && now - (lastGestureFireRef.current[code] || 0) < cooldownMs) return;
      lastGestureFireRef.current[code] = now;

      const engine = engineRef.current;
      const triggerById = (id: number) => {
        const d = CATALOG_BY_ID.get(id);
        if (d) spawnFromCatalog(d);
      };
      const fireEventByHint = (keywords: string[]) => {
        const found = WORLD_EVENTS.find((ev) =>
          keywords.some((k) => ev.title.toLowerCase().includes(k) || ev.effect.toLowerCase().includes(k))
        );
        if (found) triggerEvent(found);
      };

      switch (code) {
        case 'thumb_draw':
          setDrawFingerMode('thumb');
          handTrackerRef.current?.setDrawFingerMode('thumb');
          setHandCamOpen(true);
          if (bypassCooldown) showToast('Bosh barmoq bilan chizish yoqildi');
          break;
        case 'index_draw':
          setDrawFingerMode('index');
          handTrackerRef.current?.setDrawFingerMode('index');
          setHandCamOpen(true);
          if (bypassCooldown) showToast('Ko‘rsatkich barmoq qalami yoqildi');
          break;
        case 'pinch_draw':
          setDrawFingerMode('pinch');
          handTrackerRef.current?.setDrawFingerMode('pinch');
          setHandCamOpen(true);
          if (bypassCooldown) showToast('Chimchilab chizish yoqildi');
          break;
        case 'peace_brush':
          if (bypassCooldown) showToast('V-belgi: qalin kaligrafik chiziq');
          break;
        case 'three_neon':
          if (bypassCooldown) showToast('Uch barmoq: neon sehrli chiziq');
          break;
        case 'palm_erase': {
          if (engine && cursorX !== undefined && cursorY !== undefined) {
            const uid = engine.pickEntityUid(cursorX, cursorY);
            if (uid) {
              engine.removeEntity(uid);
              entitiesRef.current = entitiesRef.current.filter((item) => item.uid !== uid);
              setEntityCount(entitiesRef.current.length);
              worldAudio.playErase();
              showToast('Kaft bilan o‘chirildi');
            }
          } else if (bypassCooldown) {
            setTool('erase');
            showToast('O‘chirg‘ich rejimi yoqildi');
          }
          break;
        }
        case 'fist_commit':
          if (handStrokePtsRef.current.length >= 3) {
            const pts = handStrokePtsRef.current;
            handStrokePtsRef.current = [];
            handWasDrawingRef.current = false;
            commitPointsAsStroke(pts);
          } else if (pendingRef.current && pendingRef.current.phase === 'choosing') {
            finalizeChoice(0);
          } else if (bypassCooldown) {
            showToast('Musht ishorasi tayyor');
          }
          break;
        case 'two_hand_circle':
          triggerById(Math.random() < 0.5 ? 301 : 302);
          break;
        case 'heart_magic':
          triggerById(282); // Atirgul
          break;
        case 'star_spark':
          triggerById(304); // Yulduz
          break;
        case 'cam_left':
          engine?.nudgeCamera(-1, 0, 0);
          break;
        case 'cam_right':
          engine?.nudgeCamera(1, 0, 0);
          break;
        case 'zoom_in':
          engine?.nudgeCamera(0, 1, 0);
          break;
        case 'zoom_out':
          engine?.nudgeCamera(0, -1, 0);
          break;
        case 'view_overview':
          setCam('overview');
          break;
        case 'view_valley':
          setCam('valley');
          break;
        case 'view_sky':
          setCam('sky');
          break;
        case 'view_lake':
          setCam('lake');
          break;
        case 'rotate_cw':
          engine?.nudgeCamera(0, 0, 1);
          break;
        case 'rotate_ccw':
          engine?.nudgeCamera(0, 0, -1);
          break;
        case 'color_next': {
          const idx = PALETTE.indexOf(colorRef.current);
          const next = PALETTE[(idx + 1) % PALETTE.length];
          setColor(next);
          showToast('Keyingi rang tanlandi');
          break;
        }
        case 'color_prev': {
          const idx = PALETTE.indexOf(colorRef.current);
          const prev = PALETTE[(idx - 1 + PALETTE.length) % PALETTE.length];
          setColor(prev);
          showToast('Oldingi rang tanlandi');
          break;
        }
        case 'color_rainbow': {
          const pick = PALETTE[1 + Math.floor(Math.random() * (PALETTE.length - 2))];
          setColor(pick);
          showToast('Kamalak rangi tanlandi!');
          break;
        }
        case 'ok_recolor': {
          const targetX = cursorX ?? window.innerWidth / 2;
          const targetY = cursorY ?? window.innerHeight / 2;
          const uid = engine?.pickEntityUid(targetX, targetY);
          if (uid && engine) {
            engine.recolorEntity(uid, colorRef.current);
            showToast('Obyekt rangi yangilandi');
          } else if (bypassCooldown) {
            setTool('recolor');
            showToast('Rang berish rejimi');
          }
          break;
        }
        case 'color_red':
          setColor('#DC2626');
          showToast('Qizil rang');
          break;
        case 'color_gold':
          setColor('#F59E0B');
          showToast('Oltin rang');
          break;
        case 'color_blue':
          setColor('#0284C7');
          showToast('Moviy rang');
          break;
        case 'color_green':
          setColor('#16A34A');
          showToast('Yashil rang');
          break;
        case 'color_violet':
          setColor('#7C3AED');
          showToast('Binafsha rang');
          break;
        case 'color_white':
          setColor('#F8FAFC');
          showToast('Oq nur rangi');
          break;
        case 'spawn_lion':
          triggerById(1);
          break;
        case 'spawn_bird':
          triggerById(Math.random() < 0.5 ? 51 : 68);
          break;
        case 'spawn_fish':
          triggerById(101);
          break;
        case 'spawn_flower':
          triggerById(Math.random() < 0.5 ? 281 : 260);
          break;
        case 'spawn_building':
          triggerById([352, 360, 355][Math.floor(Math.random() * 3)]);
          break;
        case 'spawn_tree':
          triggerById(251);
          break;
        case 'spawn_dino':
          triggerById(Math.random() < 0.5 ? 194 : 324);
          break;
        case 'spawn_car':
          triggerById([404, 431, 434][Math.floor(Math.random() * 3)]);
          break;
        case 'spawn_myth':
          triggerById(Math.random() < 0.5 ? 203 : 201);
          break;
        case 'spawn_clap': {
          const rnd = CATALOG[Math.floor(Math.random() * CATALOG.length)];
          if (rnd) spawnFromCatalog(rnd);
          break;
        }
        case 'fx_rain':
          fireEventByHint(['rain', 'yomg‘ir']);
          break;
        case 'fx_snow':
          fireEventByHint(['snow', 'qor']);
          break;
        case 'fx_rainbow':
          fireEventByHint(['rainbow', 'kamalak']);
          break;
        case 'fx_thunder':
          fireEventByHint(['thunder', 'chaqmoq']);
          break;
        case 'fx_night':
          fireEventByHint(['night', 'tun', 'stars']);
          break;
        case 'toggle_mute':
          toggleMute();
          break;
        case 'snap_png':
          handleSnapshot();
          break;
        case 'save_world':
          persistNow(true);
          break;
        case 'fx_celebration':
          fireEventByHint(['celebration', 'bayram', 'fireworks']);
          break;
        case 'cancel_stroke':
          handStrokePtsRef.current = [];
          pendingRef.current = null;
          setPendingUI(null);
          showToast('Chiziq bekor qilindi');
          break;
      }
    },
    [commitPointsAsStroke, finalizeChoice, spawnFromCatalog, triggerEvent, showToast, persistNow]
  );

  const handleHandFrame = useCallback(
    (state: HandFrameState) => {
      setHandGestureLabel(state.detectedGestureLabel);
      setActiveGestureCode(state.detectedGestureCode);

      handCursorRef.current = {
        x: state.cursorX,
        y: state.cursorY,
        visible: state.hasHand,
        drawing: state.isDrawingPose,
        neon: state.neonMode,
        width: state.brushWidth,
      };

      // Hand 1 live drawing: either paints straight onto selected 3D surface OR air-draws a new auto-3D entity!
      if (state.hasHand && state.isDrawingPose) {
        if (surfacePaintActiveRef.current && selectedUidRef.current) {
          paintSurfaceAtScreen(state.cursorX, state.cursorY);
          handWasDrawingRef.current = false;
          handStrokePtsRef.current = [];
        } else if (!handWasDrawingRef.current) {
          handWasDrawingRef.current = true;
          handStrokePtsRef.current = [{ x: state.cursorX, y: state.cursorY }];
          if (pendingRef.current && pendingRef.current.phase === 'choosing') {
            finalizeChoice(0);
          }
        } else {
          const pts = handStrokePtsRef.current;
          const last = pts[pts.length - 1];
          if (!last || Math.hypot(state.cursorX - last.x, state.cursorY - last.y) >= 4.5) {
            pts.push({ x: state.cursorX, y: state.cursorY });
          }
        }
      } else if (handWasDrawingRef.current) {
        handWasDrawingRef.current = false;
        const pts = handStrokePtsRef.current;
        handStrokePtsRef.current = [];
        if (pts.length >= 4) {
          commitPointsAsStroke(pts);
        }
      }

      // Simultaneous 2-hand 3D sculpting: Hand 2 rotates the 3D world/object while Hand 1 draws!
      if (
        state.panDeltaX !== 0 ||
        state.zoomDelta !== 0 ||
        state.orbitDeltaYaw !== 0 ||
        state.orbitDeltaPitch !== 0
      ) {
        engineRef.current?.nudgeCamera(
          state.panDeltaX * 0.45,
          state.zoomDelta * 0.65,
          state.orbitDeltaYaw,
          state.orbitDeltaPitch
        );
      }

      // Trigger non-continuous hand gesture actions automatically!
      if (
        state.detectedGestureCode &&
        state.detectedGestureCode !== 'thumb_draw' &&
        state.detectedGestureCode !== 'index_draw' &&
        state.detectedGestureCode !== 'pinch_draw' &&
        state.detectedGestureCode !== 'peace_brush' &&
        state.detectedGestureCode !== 'three_neon'
      ) {
        executeHandGesture(state.detectedGestureCode, state.cursorX, state.cursorY);
      }
    },
    [commitPointsAsStroke, executeHandGesture, finalizeChoice, paintSurfaceAtScreen]
  );

  const handleMountHandCamera = useCallback(
    (video: HTMLVideoElement, canvas: HTMLCanvasElement) => {
      handTrackerRef.current?.stop();
      const tracker = new HandTrackerEngine(handleHandFrame, (status, message) => {
        setHandCamStatus(status);
        if (message) setHandCamMsg(message);
      });
      tracker.setDrawFingerMode(drawFingerModeRef.current);
      handTrackerRef.current = tracker;
      void tracker.start(video, canvas);
    },
    [handleHandFrame]
  );

  const closeHandCamera = useCallback(() => {
    handTrackerRef.current?.stop();
    handTrackerRef.current = null;
    handCursorRef.current.visible = false;
    handWasDrawingRef.current = false;
    handStrokePtsRef.current = [];
    setHandCamOpen(false);
    setActiveGestureCode(null);
  }, []);

  const toggleHandCamera = () => {
    if (handCamOpen) {
      closeHandCamera();
    } else {
      setHandCamStatus('loading');
      setHandCamMsg('Kamera va qo‘l aniqlagich yuklanmoqda...');
      setHandCamOpen(true);
    }
  };

  useEffect(() => {
    handTrackerRef.current?.setDrawFingerMode(drawFingerMode);
  }, [drawFingerMode]);

  useEffect(() => {
    return () => {
      handTrackerRef.current?.stop();
    };
  }, []);

  const toggleGestureEnabled = (id: number) => {
    setEnabledGestureIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedEntity = selectedUid
    ? entitiesRef.current.find((e) => e.uid === selectedUid) || null
    : null;
  void selectedVersion;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#DCEEFF] select-none">
      {/* Isolated WebGL 3D Mount Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Transparent 2D Stroke Overlay (passes pointer events straight to OrbitControls in orbit mode) */}
      <canvas
        ref={strokeCanvasRef}
        onPointerDown={handleOverlayPointerDown}
        onPointerMove={handleOverlayPointerMove}
        onPointerUp={handleOverlayPointerUp}
        onPointerCancel={handleOverlayPointerUp}
        className={`world-canvas absolute inset-0 w-full h-full z-10 ${
          tool === 'orbit' && !surfacePaintActive
            ? 'pointer-events-none'
            : tool === 'erase' && !surfacePaintActive
            ? 'cursor-cell'
            : 'cursor-crosshair'
        }`}
      />

      {webglLost && (
        <div className="fixed inset-0 z-50 bg-stone-900/90 text-white flex items-center justify-center p-6 text-center">
          <div>
            <h2 className="font-display text-2xl font-semibold">3D grafika vaqtincha to‘xtadi</h2>
            <p className="text-sm text-stone-300 mt-2">Iltimos, sahifani yangilang.</p>
          </div>
        </div>
      )}

      {/* Subtle floating opening invite */}
      {entityCount === 0 && !pendingUI && (
        <div className="pointer-events-none fixed top-[22%] left-1/2 -translate-x-1/2 z-20 px-6 text-center">
          <h1 className="font-display text-[clamp(1.9rem,4.5vw,3.2rem)] font-semibold tracking-tight text-stone-900 drop-shadow-[0_2px_12px_rgba(255,255,255,0.85)] leading-tight">
            Biror narsa chizing
          </h1>
          <p className="mt-2 text-xs sm:text-sm font-medium text-stone-700 bg-white/85 px-4 py-1.5 rounded-full inline-block border border-white/60 shadow-sm">
            Chizgan shaklingiz haqiqiy 3D bo‘lib katta dunyoda jonlanadi
          </p>
        </div>
      )}

      {/* Minimal Top Bar */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex items-center justify-between px-4 sm:px-6 py-3.5">
        <div className="pointer-events-auto bg-white/90 border border-stone-200/80 rounded-xl px-3.5 py-2 shadow-sm flex items-baseline gap-2.5">
          <span className="font-display text-base font-semibold text-stone-900 whitespace-nowrap">
            Siz chizgan dunyo 3D
          </span>
          <span className="text-[11px] text-stone-500 tabular-nums whitespace-nowrap hidden sm:inline">
            {discoveredIds.size}/500 · {triggeredEventIds.size}/150
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (selectedUid) {
                setSelectedUid(null);
                setSurfacePaintActive(false);
              } else if (entitiesRef.current.length > 0) {
                const latest = entitiesRef.current[entitiesRef.current.length - 1];
                openStudioForEntity(latest.uid);
              } else {
                showToast('Avval biror narsa chizing!');
              }
            }}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border rounded-xl shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedEntity
                ? 'bg-amber-500 text-stone-950 border-amber-600 hover:bg-amber-400'
                : 'bg-white/92 text-stone-800 border-stone-200 hover:bg-white'
            }`}
          >
            <Brush className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">3D ustaxona</span>
          </button>
          <button
            type="button"
            onClick={toggleHandCamera}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border rounded-xl shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              handCamOpen
                ? 'bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700'
                : 'bg-white/92 text-stone-800 border-stone-200 hover:bg-white'
            }`}
          >
            {handCamOpen ? <VideoOff className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5" />}
            <span>{handCamOpen ? 'Kamerani yopish' : 'Kamera'}</span>
          </button>
          <button
            type="button"
            onClick={() => setGesturesDrawerOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-800 bg-white/92 hover:bg-white border border-stone-200 rounded-xl shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Hand className="w-3.5 h-3.5 text-amber-600" />
            <span className="hidden sm:inline">50 qo‘l</span>
          </button>
          <button
            type="button"
            onClick={() => setCatalogOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-800 bg-white/92 hover:bg-white border border-stone-200 rounded-xl shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Katalog</span>
          </button>
          <button
            type="button"
            onClick={() => setEventsOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-stone-800 bg-white/92 hover:bg-white border border-stone-200 rounded-xl shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Voqealar</span>
          </button>
        </div>
      </header>

      {/* Active Event Caption */}
      {activeEventUI && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-20 px-4 max-w-[92vw] animate-fade-up">
          <div className="bg-white/95 border border-stone-200 rounded-2xl shadow-md px-4 py-2 text-center">
            <span className="text-xs font-semibold text-stone-900">{activeEventUI.def.title}</span>
            <span className="text-xs text-stone-600 ml-2 hidden sm:inline">
              {activeEventUI.def.caption}
            </span>
          </div>
        </div>
      )}

      {/* Subtle Toast */}
      {toast && !activeEventUI && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-20 animate-fade-up">
          <div className="bg-stone-900/92 text-white text-xs font-medium px-3.5 py-2 rounded-xl shadow-md whitespace-nowrap">
            {toast}
          </div>
        </div>
      )}

      {/* 3-Choice Recognition Overlay */}
      {pendingUI && pendingUI.phase === 'choosing' && (
        <ChoiceOverlay
          pending={pendingUI}
          cameraX={0}
          viewportWidth={viewport.w}
          viewportHeight={viewport.h}
          autoSelectMs={AUTO_SELECT_MS}
          onSelect={finalizeChoice}
          onCancel={() => {
            pendingRef.current = null;
            setPendingUI(null);
          }}
        />
      )}

      {/* Color Picker Popover */}
      {paletteOpen && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-30 bg-white border border-stone-200 rounded-2xl shadow-xl p-3 animate-fade-up">
          <div className="flex items-center gap-2 mb-2">
            {PALETTE.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => {
                  setColor(swatch);
                  if (tool === 'erase' || tool === 'orbit') setTool('draw');
                }}
                aria-label={`Rang ${swatch}`}
                className={`w-7 h-7 rounded-full border transition-transform cursor-pointer ${
                  color === swatch ? 'scale-110 ring-2 ring-amber-400 border-stone-400' : 'border-stone-200'
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
            <label className="w-7 h-7 rounded-full border border-stone-300 overflow-hidden cursor-pointer shrink-0 flex items-center justify-center text-[10px] font-bold text-stone-500">
              +
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="sr-only" />
            </label>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500">
            <span>3D obyektni bo‘yash:</span>
            <button
              type="button"
              onClick={() => {
                setTool(tool === 'recolor' ? 'draw' : 'recolor');
                setPaletteOpen(false);
              }}
              className="font-semibold text-amber-700 hover:text-amber-800 cursor-pointer"
            >
              {tool === 'recolor' ? 'Chizishga qaytish' : 'Rang berish rejimi'}
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Unified Bottom 3D Dock (no backdrop-blur over WebGL) */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96vw]">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="mb-1 px-3 py-1 bg-white/92 hover:bg-white border border-stone-200 rounded-t-xl rounded-b-md shadow-sm text-[11px] font-medium text-stone-600 flex items-center gap-1 cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>{dockOpen ? 'Boshqaruvni yashirish' : 'Boshqaruvni ochish'}</span>
        </button>

        {dockOpen && (
          <div className="flex items-center gap-1 p-1.5 bg-white/95 border border-stone-200 rounded-2xl shadow-xl overflow-x-auto max-w-[96vw]">
            <button
              type="button"
              onClick={() => setTool('draw')}
              title="Chizish"
              className={`w-10 h-10 sm:w-auto sm:px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                tool === 'draw' ? 'bg-stone-900 text-white' : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <Pencil className="w-4 h-4" />
              <span className="hidden sm:inline">Chizish</span>
            </button>

            <button
              type="button"
              onClick={() => setTool('orbit')}
              title="3D Kamera"
              className={`w-10 h-10 sm:w-auto sm:px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                tool === 'orbit' ? 'bg-stone-900 text-white' : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <Orbit className="w-4 h-4" />
              <span className="hidden sm:inline">Kamera</span>
            </button>

            <button
              type="button"
              onClick={() => setPaletteOpen((o) => !o)}
              title="Rang tanlash"
              className={`w-10 h-10 sm:w-auto sm:px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                tool === 'recolor' || paletteOpen
                  ? 'bg-amber-100 text-amber-900'
                  : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <span className="w-4 h-4 rounded-full border border-stone-300 shrink-0" style={{ backgroundColor: color }} />
              <Palette className="w-3.5 h-3.5 hidden sm:inline" />
              <span className="hidden sm:inline">Rang</span>
            </button>

            <button
              type="button"
              onClick={() => setTool('erase')}
              title="O‘chirg‘ich"
              className={`w-10 h-10 sm:w-auto sm:px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                tool === 'erase' ? 'bg-rose-600 text-white' : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <Eraser className="w-4 h-4" />
              <span className="hidden sm:inline">O‘chirg‘ich</span>
            </button>

            <div className="w-px h-6 bg-stone-200 mx-0.5 shrink-0 hidden md:block" />

            {/* 3D Camera View Presets */}
            <div className="hidden md:flex items-center gap-1">
              {([
                ['valley', 'Vodiy'],
                ['overview', 'Umumiy'],
                ['lake', 'Ko‘l'],
                ['sky', 'Osmon'],
              ] as [CamPreset, string][]).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCam(preset)}
                  className="px-2.5 py-2 text-xs font-medium text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="w-px h-6 bg-stone-200 mx-0.5 shrink-0" />

            <button
              type="button"
              onClick={toggleMute}
              title={muted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
              className="w-10 h-10 rounded-xl flex items-center justify-center text-stone-700 hover:bg-stone-100 shrink-0 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => persistNow(true)}
              title="Dunyoni saqlash"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-stone-700 hover:bg-stone-100 shrink-0 cursor-pointer"
            >
              <Save className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleSnapshot}
              title="Rasmga olish"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-stone-700 hover:bg-stone-100 shrink-0 cursor-pointer"
            >
              <Camera className="w-4 h-4" />
            </button>

            {entityCount > 0 && (
              <button
                type="button"
                onClick={handleResetWorld}
                title="Yangi 3D maydon"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-stone-500 hover:text-rose-600 hover:bg-rose-50 shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Compact Bottom-Left Floating Hand-Tracking Camera PiP */}
      <HandCameraPip
        open={handCamOpen}
        status={handCamStatus}
        statusMessage={handCamMsg}
        gestureLabel={handGestureLabel}
        drawMode={drawFingerMode}
        onChangeDrawMode={(m) => setDrawFingerMode(m)}
        onMountElements={handleMountHandCamera}
        onClose={closeHandCamera}
      />

      {/* 3D Surface Painter & Eye/Mouth/Color Studio */}
      {selectedEntity && (
        <SurfacePainterPanel
          entity={selectedEntity}
          paintActive={surfacePaintActive}
          brushColor={surfaceBrushColor}
          brushSize={surfaceBrushSize}
          onTogglePaintActive={(active) => {
            setSurfacePaintActive(active);
            if (active) engineRef.current?.focusEntity(selectedEntity.uid);
          }}
          onChangeBrushColor={setSurfaceBrushColor}
          onChangeBrushSize={setSurfaceBrushSize}
          onUpdateEntity={updateSelectedEntity}
          onClearMarks={clearSelectedSurfaceMarks}
          onRotateBy={(dyaw) => engineRef.current?.nudgeCamera(0, 0, dyaw, 0)}
          onClose={() => {
            setSelectedUid(null);
            setSurfacePaintActive(false);
          }}
        />
      )}

      {/* Drawers for all 500 Entities, 150 Events & 50 Hand Functions */}
      <HandGesturesDrawer
        open={gesturesDrawerOpen}
        cameraActive={handCamOpen}
        activeGestureCode={activeGestureCode}
        enabledIds={enabledGestureIds}
        onToggleEnabled={toggleGestureEnabled}
        onTrigger={(g) => executeHandGesture(g.code, undefined, undefined, true)}
        onToggleCamera={toggleHandCamera}
        onClose={() => setGesturesDrawerOpen(false)}
      />
      <CatalogDrawer
        open={catalogOpen}
        discoveredIds={discoveredIds}
        onClose={() => setCatalogOpen(false)}
        onSpawn={spawnFromCatalog}
      />
      <EventsDrawer
        open={eventsOpen}
        triggeredIds={triggeredEventIds}
        userName={userName}
        onChangeUserName={setUserName}
        onClose={() => setEventsOpen(false)}
        onTrigger={triggerEvent}
      />
    </div>
  );
}
