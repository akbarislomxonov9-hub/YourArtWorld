import { PatternType } from '../types/world';

export function seededRand(seed: number): () => number {
  let s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return () => {
    s = Math.sin(s * 12.9898 + 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
}

export function adjustColor(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(100,100,100,${alpha})`;
  const num = parseInt(clean, 16);
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

export function drawPatternOverlay(
  ctx: CanvasRenderingContext2D,
  pattern: PatternType,
  secondary: string,
  accent: string,
  w: number,
  h: number,
  seed: number,
  t: number
) {
  const rnd = seededRand(seed);
  ctx.save();
  switch (pattern) {
    case 'stripes': {
      ctx.fillStyle = hexToRgba(secondary, 0.55);
      for (let x = -w; x < w; x += Math.max(6, w * 0.24)) {
        ctx.beginPath();
        ctx.ellipse(x, 0, Math.max(2, w * 0.055), h * 0.8, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'spots': {
      ctx.fillStyle = hexToRgba(secondary, 0.62);
      for (let i = 0; i < 8; i++) {
        const sx = (rnd() - 0.5) * w * 1.4;
        const sy = (rnd() - 0.5) * h * 1.2;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(2.2, (0.08 + rnd() * 0.08) * Math.min(w, h)), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'rosettes': {
      for (let i = 0; i < 6; i++) {
        const sx = (rnd() - 0.5) * w * 1.3;
        const sy = (rnd() - 0.5) * h * 1.1;
        const rr = Math.max(3, Math.min(w, h) * 0.14);
        ctx.strokeStyle = hexToRgba(secondary, 0.72);
        ctx.lineWidth = Math.max(1.5, rr * 0.3);
        ctx.beginPath();
        ctx.arc(sx, sy, rr, 0, Math.PI * 1.7);
        ctx.stroke();
        ctx.fillStyle = hexToRgba(accent, 0.35);
        ctx.beginPath();
        ctx.arc(sx, sy, rr * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'rings': {
      ctx.strokeStyle = hexToRgba(secondary, 0.55);
      ctx.lineWidth = Math.max(1.5, Math.min(w, h) * 0.06);
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, w * 0.22 * i, h * 0.22 * i, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'scales': {
      ctx.strokeStyle = hexToRgba(secondary, 0.45);
      ctx.lineWidth = 1.3;
      const step = Math.max(5, Math.min(w, h) * 0.24);
      for (let y = -h; y < h; y += step * 0.75) {
        for (let x = -w; x < w; x += step) {
          ctx.beginPath();
          ctx.arc(x + ((Math.round(y / step) % 2) * step) / 2, y, step * 0.48, 0, Math.PI);
          ctx.stroke();
        }
      }
      break;
    }
    case 'tufts': {
      ctx.strokeStyle = hexToRgba(secondary, 0.42);
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 10; i++) {
        const sx = (rnd() - 0.5) * w * 1.3;
        const sy = (rnd() - 0.5) * h * 1.1;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + 3, sy - 4, sx + 5, sy + 2);
        ctx.stroke();
      }
      break;
    }
    case 'checker': {
      ctx.fillStyle = hexToRgba(secondary, 0.42);
      const cell = Math.max(5, Math.min(w, h) * 0.26);
      for (let y = -h; y < h; y += cell) {
        for (let x = -w; x < w; x += cell) {
          if ((Math.floor((x + w) / cell) + Math.floor((y + h) / cell)) % 2 === 0) {
            ctx.fillRect(x, y, cell, cell);
          }
        }
      }
      break;
    }
    case 'swirl': {
      ctx.strokeStyle = hexToRgba(secondary, 0.55);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 5; a += 0.2) {
        const rad = a * Math.min(w, h) * 0.055;
        const px = Math.cos(a + t * 0.4) * rad;
        const py = Math.sin(a + t * 0.4) * rad;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      break;
    }
    case 'gradient': {
      const gr = ctx.createLinearGradient(-w * 0.6, -h * 0.6, w * 0.6, h * 0.6);
      gr.addColorStop(0, hexToRgba(accent, 0.4));
      gr.addColorStop(1, hexToRgba(secondary, 0.45));
      ctx.fillStyle = gr;
      ctx.fillRect(-w, -h, w * 2, h * 2);
      break;
    }
    case 'speckle': {
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = i % 2 === 0 ? hexToRgba(secondary, 0.55) : hexToRgba(accent, 0.55);
        ctx.beginPath();
        ctx.arc((rnd() - 0.5) * w * 1.5, (rnd() - 0.5) * h * 1.3, 1.5 + rnd() * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'zigzag': {
      ctx.strokeStyle = hexToRgba(secondary, 0.55);
      ctx.lineWidth = 2;
      ctx.beginPath();
      const step = Math.max(6, w * 0.22);
      for (let x = -w; x <= w; x += step) {
        const y = ((Math.round(x / step) % 2) === 0 ? -1 : 1) * h * 0.2;
        if (x === -w) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      break;
    }
    case 'bands': {
      ctx.fillStyle = hexToRgba(secondary, 0.5);
      ctx.fillRect(-w, -h * 0.2, w * 2, h * 0.25);
      ctx.fillStyle = hexToRgba(accent, 0.35);
      ctx.fillRect(-w, h * 0.22, w * 2, h * 0.18);
      break;
    }
    case 'floral': {
      for (let i = 0; i < 4; i++) {
        const fx = (rnd() - 0.5) * w * 1.0;
        const fy = (rnd() - 0.5) * h * 0.9;
        ctx.fillStyle = hexToRgba(accent, 0.72);
        for (let p = 0; p < 5; p++) {
          const ang = (p * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(ang) * 3.5, fy + Math.sin(ang) * 3.5, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'suzani': {
      // Classic Uzbek decorative medallion motif
      ctx.strokeStyle = hexToRgba(accent, 0.85);
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.fillStyle = i % 2 === 0 ? hexToRgba(secondary, 0.75) : hexToRgba(accent, 0.75);
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * w * 0.26, Math.sin(a) * h * 0.26, w * 0.1, h * 0.06, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = hexToRgba(accent, 0.9);
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(w, h) * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'brick': {
      ctx.strokeStyle = hexToRgba(secondary, 0.4);
      ctx.lineWidth = 1.2;
      const bh = Math.max(5, h * 0.25);
      const bw = Math.max(9, w * 0.32);
      for (let y = -h; y < h; y += bh) {
        ctx.beginPath();
        ctx.moveTo(-w, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        const off = (Math.round(y / bh) % 2) * (bw / 2);
        for (let x = -w + off; x < w; x += bw) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + bh);
          ctx.stroke();
        }
      }
      break;
    }
    case 'wood': {
      ctx.strokeStyle = hexToRgba(secondary, 0.4);
      ctx.lineWidth = 1.3;
      for (let y = -h * 0.6; y <= h * 0.6; y += Math.max(5, h * 0.28)) {
        ctx.beginPath();
        ctx.moveTo(-w, y);
        ctx.quadraticCurveTo(0, y + 3, w, y);
        ctx.stroke();
      }
      break;
    }
    case 'crystal': {
      ctx.fillStyle = hexToRgba('#FFFFFF', 0.35);
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, -h * 0.6);
      ctx.lineTo(w * 0.2, -h * 0.6);
      ctx.lineTo(-w * 0.2, h * 0.6);
      ctx.lineTo(-w * 0.7, h * 0.6);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'glow': {
      const pulse = 0.28 + Math.sin(t * 3 + seed) * 0.12;
      const rg = ctx.createRadialGradient(0, 0, 2, 0, 0, Math.max(w, h) * 0.9);
      rg.addColorStop(0, hexToRgba('#FFFFFF', pulse + 0.18));
      rg.addColorStop(0.6, hexToRgba(accent, pulse));
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(-w, -h, w * 2, h * 2);
      break;
    }
    case 'marble': {
      ctx.strokeStyle = hexToRgba(secondary, 0.32);
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-w + rnd() * w * 0.5, -h + rnd() * h * 2);
        ctx.bezierCurveTo(
          (rnd() - 0.5) * w,
          (rnd() - 0.5) * h,
          (rnd() - 0.5) * w,
          (rnd() - 0.5) * h,
          w,
          (rnd() - 0.5) * h * 1.4
        );
        ctx.stroke();
      }
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

export function drawEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  iris = '#1C1917',
  blink = false,
  mood: 'normal' | 'angry' | 'sleepy' | 'happy' = 'normal'
) {
  ctx.save();
  if (blink || mood === 'sleepy') {
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = Math.max(1.2, r * 0.42);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.8, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (mood === 'happy') {
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = Math.max(1.2, r * 0.42);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y + r * 0.25, r * 0.8, 1.15 * Math.PI, 1.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
    return;
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(28,25,23,0.45)';
  ctx.lineWidth = Math.max(0.8, r * 0.18);
  ctx.stroke();

  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(x + r * 0.18, y, r * 0.56, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(x + r * 0.32, y - r * 0.24, r * 0.24, 0, Math.PI * 2);
  ctx.fill();

  if (mood === 'angry') {
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = Math.max(1.4, r * 0.36);
    ctx.beginPath();
    ctx.moveTo(x - r, y - r * 0.9);
    ctx.lineTo(x + r, y - r * 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerR);
  ctx.closePath();
}
