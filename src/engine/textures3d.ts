import * as THREE from 'three';
import { PatternType } from '../types/world';

const textureCache = new Map<string, THREE.CanvasTexture>();

export function getPatternTexture(
  pattern: PatternType,
  primary: string,
  secondary: string,
  accent: string,
  maxAniso = 4
): THREE.CanvasTexture {
  const key = `${pattern}|${primary}|${secondary}|${accent}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, size, size);

  switch (pattern) {
    case 'stripes': {
      ctx.fillStyle = secondary;
      for (let x = -32; x < size + 32; x += 38) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 14, 0);
        ctx.lineTo(x + 2, size * 0.5);
        ctx.lineTo(x + 16, size);
        ctx.lineTo(x + 2, size);
        ctx.lineTo(x - 10, size * 0.5);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'spots':
    case 'rosettes': {
      for (let i = 0; i < 28; i++) {
        const sx = ((i * 73.1) % size);
        const sy = ((i * 129.7) % size);
        const r = 8 + (i % 4) * 4;
        ctx.fillStyle = secondary;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
        if (pattern === 'rosettes') {
          ctx.fillStyle = primary;
          ctx.beginPath();
          ctx.arc(sx + 1, sy - 1, r * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'scales': {
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 4;
      const step = 32;
      for (let y = 0; y <= size + step; y += step * 0.65) {
        for (let x = -step; x <= size + step; x += step) {
          const ox = (Math.round(y / (step * 0.65)) % 2) * (step / 2);
          ctx.beginPath();
          ctx.arc(x + ox, y, step * 0.48, 0, Math.PI);
          ctx.stroke();
        }
      }
      break;
    }
    case 'checker': {
      ctx.fillStyle = secondary;
      const cell = 32;
      for (let y = 0; y < size; y += cell) {
        for (let x = 0; x < size; x += cell) {
          if ((x / cell + y / cell) % 2 === 0) ctx.fillRect(x, y, cell, cell);
        }
      }
      break;
    }
    case 'suzani': {
      // Rich Uzbek decorative tile & embroidery texture
      ctx.strokeStyle = accent;
      ctx.lineWidth = 5;
      for (let gy = 64; gy < size; gy += 128) {
        for (let gx = 64; gx < size; gx += 128) {
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            ctx.fillStyle = i % 2 === 0 ? secondary : accent;
            ctx.beginPath();
            ctx.ellipse(gx + Math.cos(a) * 26, gy + Math.sin(a) * 26, 14, 7, a, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(gx, gy, 11, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, size - 6, size - 6);
      break;
    }
    case 'brick': {
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 4;
      const bh = 32;
      const bw = 64;
      for (let y = 0; y < size; y += bh) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
        const off = ((y / bh) % 2) * (bw / 2);
        for (let x = off; x < size; x += bw) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + bh);
          ctx.stroke();
        }
      }
      break;
    }
    case 'wood': {
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 3;
      for (let y = 6; y < size; y += 14) {
        ctx.globalAlpha = 0.25 + (y % 3) * 0.1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(size * 0.3, y + 8, size * 0.7, y - 8, size, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'bands': {
      ctx.fillStyle = secondary;
      ctx.fillRect(0, size * 0.25, size, size * 0.16);
      ctx.fillStyle = accent;
      ctx.fillRect(0, size * 0.62, size, size * 0.12);
      break;
    }
    case 'rings': {
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 10;
      for (let r = 24; r < size; r += 36) {
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'swirl': {
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 9;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 8; a += 0.12) {
        const rr = a * 4.5;
        const x = size / 2 + Math.cos(a) * rr;
        const y = size / 2 + Math.sin(a) * rr;
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      break;
    }
    case 'floral': {
      for (let i = 0; i < 16; i++) {
        const fx = (i * 83.7) % size;
        const fy = (i * 59.3) % size;
        ctx.fillStyle = accent;
        for (let p = 0; p < 5; p++) {
          const a = (p * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(a) * 8, fy + Math.sin(a) * 8, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(fx, fy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    default: {
      // Subtle organic fur / stone micro-grain so surfaces never look plastic flat
      for (let i = 0; i < 240; i++) {
        const gx = (i * 97.3) % size;
        const gy = (i * 53.7) % size;
        ctx.fillStyle = i % 2 === 0 ? secondary : accent;
        ctx.globalAlpha = 0.08;
        ctx.fillRect(gx, gy, 3 + (i % 5), 2 + (i % 4));
      }
      ctx.globalAlpha = 1;
      break;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  textureCache.set(key, tex);
  return tex;
}

export function createGrassGroundTexture(maxAniso = 4): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bctx = b.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2800; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * size;
    const py = Math.abs(y) * size;
    const shade = 210 + (i % 42);
    ctx.fillStyle = `rgba(${shade - 12}, ${shade + 4}, ${shade - 18}, 0.25)`;
    ctx.fillRect(px, py, 3, 7 + (i % 8));

    const bShade = 100 + (i % 100);
    bctx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
    bctx.fillRect(px, py, 3, 6);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(36, 36);
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(36, 36);

  return { map, bumpMap };
}

export function createWaterNormalHint(maxAniso = 4): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#7f7f7f';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 180; i++) {
    const x = (i * 59.1) % size;
    const y = (i * 31.7) % size;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(220,220,220,0.28)' : 'rgba(60,60,60,0.25)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(x, y, 22 + (i % 16), 5 + (i % 4), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.anisotropy = maxAniso;
  return tex;
}
