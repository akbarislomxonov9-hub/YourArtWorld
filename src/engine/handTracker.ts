import { FilesetResolver, HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';

export type DrawFingerMode = 'thumb' | 'index' | 'pinch';

export interface HandFrameState {
  hasHand: boolean;
  handCount: number;
  cursorX: number; // mirrored screen px [0..vw]
  cursorY: number; // screen px [0..vh]
  isDrawingPose: boolean;
  brushWidth: number;
  neonMode: boolean;
  detectedGestureCode: string | null;
  detectedGestureLabel: string;
  panDeltaX: number; // -1..1 when panning with open palm
  zoomDelta: number; // -1..1 when zooming with two hands
  orbitDeltaYaw: number; // second hand rotates 3D world/object left/right
  orbitDeltaPitch: number; // second hand rotates 3D world/object up/down
  rawThumbX: number;
  rawThumbY: number;
}

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [5, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [9, 13], [13, 14], [14, 15], [15, 16],// Ring
  [13, 17], [17, 18], [18, 19], [19, 20], // Pinky
  [0, 17],
];

function dist(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isFingerExtended(lm: NormalizedLandmark[], tipIdx: number, pipIdx: number, wristIdx = 0): boolean {
  return dist(lm[tipIdx], lm[wristIdx]) > dist(lm[pipIdx], lm[wristIdx]) * 1.12;
}

export class HandTrackerEngine {
  private landmarker: HandLandmarker | null = null;
  private video: HTMLVideoElement | null = null;
  private overlayCanvas: HTMLCanvasElement | null = null;
  private stream: MediaStream | null = null;
  private raf = 0;
  private running = false;
  private cancelled = false;
  private lastVideoTime = -1;
  private lastDetectMs = 0;
  private lastTimestampMs = 0;
  private snapCanvas: HTMLCanvasElement;
  private snapCtx: CanvasRenderingContext2D | null;
  private smoothX = window.innerWidth / 2;
  private smoothY = window.innerHeight / 2;
  private prevPalmX: number | null = null;
  private prevTwoHandDist: number | null = null;
  private prevHand2X: number | null = null;
  private prevHand2Y: number | null = null;
  private drawFingerMode: DrawFingerMode = 'thumb';
  private lastEmitTime = 0;
  private onFrame: (state: HandFrameState) => void;
  private onStatus?: (status: 'loading' | 'ready' | 'error', message?: string) => void;

  constructor(
    onFrame: (state: HandFrameState) => void,
    onStatus?: (status: 'loading' | 'ready' | 'error', message?: string) => void
  ) {
    this.onFrame = onFrame;
    this.onStatus = onStatus;
    this.snapCanvas = document.createElement('canvas');
    this.snapCanvas.width = 320;
    this.snapCanvas.height = 240;
    this.snapCtx = this.snapCanvas.getContext('2d', { willReadFrequently: true });
  }

  public setDrawFingerMode(mode: DrawFingerMode) {
    this.drawFingerMode = mode;
  }

  public async start(videoEl: HTMLVideoElement, overlayEl: HTMLCanvasElement): Promise<boolean> {
    this.video = videoEl;
    this.overlayCanvas = overlayEl;
    this.cancelled = false;
    this.onStatus?.('loading', 'Kamera va qo‘l aniqlagich yuklanmoqda...');

    // 1. Request webcam stream cleanly
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 320 },
          height: { ideal: 240 },
        },
        audio: false,
      });
    } catch {
      this.onStatus?.('error', 'Kameraga ruxsat berilmadi yoki kamera topilmadi');
      return false;
    }

    if (this.cancelled) {
      this.stop();
      return false;
    }

    videoEl.srcObject = this.stream;
    await videoEl.play().catch(() => {});

    if (this.cancelled) {
      this.stop();
      return false;
    }

    // 2. Load MediaPipe HandLandmarker strictly on CPU WASM delegate!
    // Avoids `gl_texture_buffer.cc:242 Check failed: prod_token` & Aborted() crashes on WebGL/D3D9Ex/sandboxed browsers.
    try {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
      );
      if (this.cancelled) {
        this.stop();
        return false;
      }
      this.landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
    } catch {
      this.onStatus?.('error', 'Qo‘l aniqlagichni yuklab bo‘lmadi (internetni tekshiring)');
      this.stop();
      return false;
    }

    if (this.cancelled) {
      this.stop();
      return false;
    }

    this.running = true;
    this.onStatus?.('ready', 'Tayyor — bosh barmog‘ingiz bilan chizing!');
    this.raf = requestAnimationFrame(this.loop);
    return true;
  }

  public stop() {
    this.cancelled = true;
    this.running = false;
    cancelAnimationFrame(this.raf);
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
    }
    try {
      this.landmarker?.close();
    } catch {
      // ignore close errors
    }
    this.landmarker = null;
    this.prevPalmX = null;
    this.prevTwoHandDist = null;
  }

  private drawSkeleton(ctx: CanvasRenderingContext2D, w: number, h: number, hands: NormalizedLandmark[][]) {
    ctx.clearRect(0, 0, w, h);
    hands.forEach((lm, handIdx) => {
      const isSecond = handIdx === 1;
      // Hand 1 (draw) = gold/amber, Hand 2 (rotate 3D) = cyan/turquoise
      ctx.strokeStyle = isSecond ? 'rgba(56, 189, 248, 0.88)' : 'rgba(251, 191, 36, 0.86)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const [a, b] of HAND_CONNECTIONS) {
        const ax = (1 - lm[a].x) * w;
        const ay = lm[a].y * h;
        const bx = (1 - lm[b].x) * w;
        const by = lm[b].y * h;
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
      }
      ctx.stroke();

      lm.forEach((p, idx) => {
        const x = (1 - p.x) * w;
        const y = p.y * h;
        const isThumbTip = idx === 4;
        const isIndexTip = idx === 8;
        ctx.beginPath();
        ctx.arc(x, y, isThumbTip ? 5.5 : isIndexTip ? 4.5 : 2.3, 0, Math.PI * 2);
        ctx.fillStyle = isSecond
          ? '#38BDF8'
          : isThumbTip
          ? '#F59E0B'
          : isIndexTip
          ? '#38BDF8'
          : '#FFFFFF';
        ctx.fill();
      });
    });
  }

  private classify(hands: NormalizedLandmark[][]): HandFrameState {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const lm = hands[0];
    const handCount = hands.length;

    const wrist = lm[0];
    const thumbTip = lm[4];
    const thumbIp = lm[3];
    const indexTip = lm[8];
    const indexMcp = lm[5];

    const thumbExt = dist(thumbTip, indexMcp) > dist(thumbIp, indexMcp) * 1.18;
    const indexExt = isFingerExtended(lm, 8, 6);
    const middleExt = isFingerExtended(lm, 12, 10);
    const ringExt = isFingerExtended(lm, 16, 14);
    const pinkyExt = isFingerExtended(lm, 20, 18);
    const extCount = [thumbExt, indexExt, middleExt, ringExt, pinkyExt].filter(Boolean).length;

    const pinchDist = dist(thumbTip, indexTip);
    const isPinching = pinchDist < 0.055;
    const isOkSign = isPinching && middleExt && ringExt && pinkyExt;

    // Pick cursor point based on selected drawFingerMode (thumb by default!)
    let targetLm = thumbTip;
    if (this.drawFingerMode === 'index') targetLm = indexTip;
    else if (this.drawFingerMode === 'pinch') targetLm = { x: (thumbTip.x + indexTip.x) / 2, y: (thumbTip.y + indexTip.y) / 2, z: 0, visibility: 1 };

    const rawX = (1 - targetLm.x) * vw;
    const rawY = targetLm.y * vh;
    this.smoothX = this.smoothX + (rawX - this.smoothX) * 0.36;
    this.smoothY = this.smoothY + (rawY - this.smoothY) * 0.36;

    // Two-hand simultaneous 3D sculpting:
    // Hand 2 rotates 3D world/object in yaw & pitch WHILE Hand 1 keeps drawing!
    let panDeltaX = 0;
    let zoomDelta = 0;
    let orbitDeltaYaw = 0;
    let orbitDeltaPitch = 0;
    let detectedGestureCode: string | null = null;
    let detectedGestureLabel = 'Qo‘l aniqlandi';

    if (handCount === 2) {
      const lm2 = hands[1];
      const dCenters = dist(wrist, lm2[0]);
      if (dCenters < 0.14) {
        detectedGestureCode = 'spawn_clap';
        detectedGestureLabel = 'Qarsak — syurpriz!';
      } else if (wrist.y < 0.25 && lm2[0].y < 0.25) {
        detectedGestureCode = 'fx_celebration';
        detectedGestureLabel = 'Mushakbozlik bayrami!';
      } else if (Math.abs(lm[4].y - lm2[8].y) < 0.09 && Math.abs(lm[8].y - lm2[4].y) < 0.09 && dCenters > 0.25) {
        detectedGestureCode = 'snap_png';
        detectedGestureLabel = 'Ramka — rasmga olish';
      } else if (dist(indexTip, lm2[8]) < 0.09 && dist(thumbTip, lm2[4]) < 0.09) {
        detectedGestureCode = 'two_hand_circle';
        detectedGestureLabel = 'Ikki qo‘l doira — Quyosh/Oy';
      } else {
        // Compute continuous 2nd-hand 3D orbit deltas!
        const h2x = lm2[9].x;
        const h2y = lm2[9].y;
        if (this.prevHand2X !== null && this.prevHand2Y !== null) {
          const dx2 = h2x - this.prevHand2X;
          const dy2 = h2y - this.prevHand2Y;
          if (Math.abs(dx2) > 0.004 || Math.abs(dy2) > 0.004) {
            orbitDeltaYaw = dx2 * 18; // mirrored left/right spin
            orbitDeltaPitch = -dy2 * 12;
            detectedGestureLabel = '2-qo‘l: 3D burish · 1-qo‘l: chizish';
          }
        }
        this.prevHand2X = h2x;
        this.prevHand2Y = h2y;
      }
      this.prevTwoHandDist = dCenters;
    } else {
      this.prevTwoHandDist = null;
      this.prevHand2X = null;
      this.prevHand2Y = null;
    }

    // Single-hand pose classification
    let isDrawingPose = false;
    let brushWidth = 4.5;
    let neonMode = false;

    if (!detectedGestureCode) {
      const isFist = !indexExt && !middleExt && !ringExt && !pinkyExt && !thumbExt;
      const isOpenPalm = indexExt && middleExt && ringExt && pinkyExt && thumbExt;
      const isThumbOnly = thumbExt && !indexExt && !middleExt && !ringExt && !pinkyExt;
      const isPeace = indexExt && middleExt && !ringExt && !pinkyExt;
      const isThree = indexExt && middleExt && ringExt && !pinkyExt;
      const isFour = indexExt && middleExt && ringExt && pinkyExt && !thumbExt;
      const isRock = indexExt && pinkyExt && !middleExt && !ringExt && !thumbExt;
      const isShaka = thumbExt && pinkyExt && !indexExt && !middleExt && !ringExt;
      const isSpider = thumbExt && indexExt && pinkyExt && !middleExt && !ringExt;
      const isPinkyOnly = pinkyExt && !indexExt && !middleExt && !ringExt && !thumbExt;

      if (isOkSign) {
        detectedGestureCode = 'ok_recolor';
        detectedGestureLabel = 'OK — obyektni bo‘yash';
      } else if (isFist) {
        detectedGestureCode = 'fist_commit';
        detectedGestureLabel = 'Musht — chizishni tugatish';
      } else if (isOpenPalm) {
        if (this.prevPalmX !== null) {
          const dx = wrist.x - this.prevPalmX;
          if (Math.abs(dx) > 0.038) {
            // mirrored
            panDeltaX = dx > 0 ? -1 : 1;
            detectedGestureCode = dx > 0 ? 'cam_left' : 'cam_right';
            detectedGestureLabel = dx > 0 ? 'Chapga surish' : 'O‘ngga surish';
          }
        }
        this.prevPalmX = wrist.x;
        if (!detectedGestureCode) {
          if (wrist.y < 0.24) {
            detectedGestureCode = 'spawn_tree';
            detectedGestureLabel = 'Kaft tepada — Daraxt';
          } else {
            detectedGestureCode = 'palm_erase';
            detectedGestureLabel = 'Kaft — o‘chirg‘ich';
          }
        }
      } else if (isThumbOnly) {
        if (this.drawFingerMode === 'thumb') {
          isDrawingPose = true;
          detectedGestureCode = 'thumb_draw';
          detectedGestureLabel = 'Bosh barmoq bilan chizish';
        } else if (thumbTip.y < thumbIp.y - 0.04) {
          detectedGestureCode = 'view_overview';
          detectedGestureLabel = 'Yuqoridan ko‘rish';
        } else {
          detectedGestureCode = 'view_valley';
          detectedGestureLabel = 'Vodiy ko‘rinishi';
        }
      } else if (isPeace) {
        isDrawingPose = true;
        brushWidth = 10;
        detectedGestureCode = 'peace_brush';
        detectedGestureLabel = 'V-belgi — qalin chiziq';
      } else if (isThree) {
        isDrawingPose = true;
        neonMode = true;
        brushWidth = 7;
        detectedGestureCode = 'three_neon';
        detectedGestureLabel = 'Uch barmoq — neon nur';
      } else if (isFour) {
        detectedGestureCode = 'spawn_building';
        detectedGestureLabel = 'To‘rt barmoq — bino qurish';
      } else if (isRock) {
        detectedGestureCode = 'color_rainbow';
        detectedGestureLabel = 'Rock — kamalak rangi';
      } else if (isShaka) {
        detectedGestureCode = 'spawn_car';
        detectedGestureLabel = 'Shaka — transport';
      } else if (isSpider) {
        detectedGestureCode = 'spawn_myth';
        detectedGestureLabel = 'Sehr — afsonaviy ajdar';
      } else if (isPinkyOnly) {
        detectedGestureCode = 'color_prev';
        detectedGestureLabel = 'Oldingi rang';
      } else if (indexExt && !middleExt && !ringExt && !pinkyExt) {
        if (this.drawFingerMode === 'index' || this.drawFingerMode === 'thumb') {
          isDrawingPose = this.drawFingerMode === 'index';
          detectedGestureCode = 'index_draw';
          detectedGestureLabel = 'Ko‘rsatkich qalam';
        }
      } else if (this.drawFingerMode === 'pinch' && isPinching) {
        isDrawingPose = true;
        detectedGestureCode = 'pinch_draw';
        detectedGestureLabel = 'Chimchilab chizish';
      } else if (extCount >= 2 && this.drawFingerMode === 'thumb' && thumbExt) {
        isDrawingPose = true;
        detectedGestureCode = 'thumb_draw';
        detectedGestureLabel = 'Bosh barmoq bilan chizish';
      }

      if (!isOpenPalm) this.prevPalmX = null;
    }

    return {
      hasHand: true,
      handCount,
      cursorX: this.smoothX,
      cursorY: this.smoothY,
      isDrawingPose,
      brushWidth,
      neonMode,
      detectedGestureCode,
      detectedGestureLabel,
      panDeltaX,
      zoomDelta,
      orbitDeltaYaw,
      orbitDeltaPitch,
      rawThumbX: (1 - thumbTip.x) * vw,
      rawThumbY: thumbTip.y * vh,
    };
  }

  private loop = () => {
    if (!this.running) return;
    const video = this.video;
    const canvas = this.overlayCanvas;
    if (
      video &&
      canvas &&
      this.landmarker &&
      this.snapCtx &&
      video.readyState >= 2 &&
      video.videoWidth > 0 &&
      video.videoHeight > 0
    ) {
      const nowMs = performance.now();
      if (video.currentTime !== this.lastVideoTime && nowMs - this.lastDetectMs >= 48) {
        this.lastVideoTime = video.currentTime;
        this.lastDetectMs = nowMs;
        const ts = Math.max(this.lastTimestampMs + 1, Math.floor(nowMs));
        this.lastTimestampMs = ts;
        try {
          // Copy video frame to CPU-backed 2D canvas to prevent WebGL texture prod_token aborts
          this.snapCtx.drawImage(video, 0, 0, this.snapCanvas.width, this.snapCanvas.height);
          const result = this.landmarker.detectForVideo(this.snapCanvas, ts);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            this.drawSkeleton(ctx, canvas.width, canvas.height, result.landmarks || []);
          }
          if (result.landmarks && result.landmarks.length > 0) {
            const state = this.classify(result.landmarks);
            this.lastEmitTime = nowMs;
            this.onFrame(state);
          } else if (nowMs - this.lastEmitTime > 120) {
            this.lastEmitTime = nowMs;
            this.prevPalmX = null;
            this.prevTwoHandDist = null;
            this.onFrame({
              hasHand: false,
              handCount: 0,
              cursorX: this.smoothX,
              cursorY: this.smoothY,
              isDrawingPose: false,
              brushWidth: 4.5,
              neonMode: false,
              detectedGestureCode: null,
              detectedGestureLabel: 'Qo‘lingizni kameraga ko‘rsating',
              panDeltaX: 0,
              zoomDelta: 0,
              orbitDeltaYaw: 0,
              orbitDeltaPitch: 0,
              rawThumbX: this.smoothX,
              rawThumbY: this.smoothY,
            });
          }
        } catch {
          // skip transient frame error cleanly
        }
      }
    }
    this.raf = requestAnimationFrame(this.loop);
  };
}
