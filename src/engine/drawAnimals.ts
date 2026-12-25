import { WorldEntity } from '../types/world';
import {
  adjustColor,
  drawEye,
  drawPatternOverlay,
  drawStarPath,
  hexToRgba,
  seededRand,
} from './drawHelpers';

export function drawMysteryCreature(
  ctx: CanvasRenderingContext2D,
  e: WorldEntity,
  t: number
) {
  const dna = e.mystery;
  if (!dna || dna.points.length < 2) return;
  const phase = t * 2.8 * dna.speedFactor + e.phase;
  const ink = '#1C1917';
  const blink = Math.sin(t * 1.4 + e.phase) > 0.96;
  const mood =
    dna.temperament === 'uyquchi'
      ? 'sleepy'
      : dna.temperament === 'qiziquvchan'
      ? 'happy'
      : 'normal';

  ctx.save();
  // Locomotion transform
  if (dna.locomotion === 'bounce') {
    const hop = Math.abs(Math.sin(phase * 1.6));
    ctx.translate(0, -hop * 10);
    ctx.scale(1 + (1 - hop) * 0.08, 1 - (1 - hop) * 0.06);
  } else if (dna.locomotion === 'slither') {
    ctx.rotate(Math.sin(phase * 1.8) * 0.14);
  } else if (dna.locomotion === 'ribbon') {
    ctx.translate(0, Math.sin(phase * 1.5) * 6);
  }

  const pts = dna.points;

  // Spider legs if branched/complex
  if (dna.locomotion === 'spider') {
    ctx.strokeStyle = adjustColor(e.primary, -55);
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const side = i < 3 ? -1 : 1;
      const idx = i % 3;
      const stride = Math.sin(phase * 3.2 + i * 1.4) * 6;
      const bx = side * (12 + idx * 6);
      const by = 10 + (idx - 1) * 5;
      ctx.beginPath();
      ctx.moveTo(bx * 0.5, by * 0.2);
      ctx.quadraticCurveTo(bx * 1.25, by - 10 + stride * 0.4, bx * 1.55, by + 18 + stride);
      ctx.stroke();
    }
  }

  // Body exactly follows the user's drawn stroke!
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const wave =
      dna.locomotion === 'ribbon' || dna.locomotion === 'slither'
        ? Math.sin(phase * 2.4 + i * 0.45) * 4.5
        : 0;
    const px = pts[i].x;
    const py = pts[i].y + wave;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }

  if (dna.closed) {
    ctx.closePath();
    ctx.fillStyle = e.primary;
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawPatternOverlay(
      ctx,
      dna.pattern,
      dna.secondary,
      dna.accent,
      Math.max(30, dna.width * 0.7),
      Math.max(30, dna.height * 0.7),
      e.phase * 100 + pts.length,
      t
    );
    ctx.restore();
    ctx.strokeStyle = adjustColor(e.primary, -55);
    ctx.lineWidth = 3.2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  } else {
    // Open ribbon creature with plump glowing painted stroke
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = adjustColor(e.primary, -50);
    ctx.lineWidth = 17;
    ctx.stroke();
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 12;
    ctx.stroke();
    ctx.strokeStyle = hexToRgba(dna.accent, 0.75);
    ctx.lineWidth = 4;
    ctx.setLineDash([6, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Horns / spikes based on corner count
  if (dna.hornCount > 0) {
    for (let i = 0; i < dna.hornCount; i++) {
      const idx = Math.floor(((i + 0.5) / dna.hornCount) * (pts.length - 1));
      const p = pts[idx];
      const ang = Math.atan2(p.y, p.x);
      const len = 10 + (i % 2) * 5;
      ctx.fillStyle = i % 2 === 0 ? dna.accent : dna.secondary;
      ctx.beginPath();
      ctx.moveTo(p.x - Math.sin(ang) * 4, p.y + Math.cos(ang) * 4);
      ctx.lineTo(p.x + Math.cos(ang) * len, p.y + Math.sin(ang) * len);
      ctx.lineTo(p.x + Math.sin(ang) * 4, p.y - Math.cos(ang) * 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = hexToRgba(ink, 0.55);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  // 1-5 expressive mismatched eyes inside closed shape (or front of open shape)
  const rnd = seededRand(e.phase * 17 + dna.eyeCount);
  if (dna.closed) {
    for (let i = 0; i < dna.eyeCount; i++) {
      const spread = (i - (dna.eyeCount - 1) / 2) * 11;
      const ey = -4 + (rnd() - 0.5) * 8;
      const er = 4.2 + (i % 2) * 2.1;
      drawEye(ctx, spread, ey, er, dna.secondary, blink, mood);
    }
    // Cute mouth
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (dna.mouthStyle === 'smile') {
      ctx.arc(0, 8, 7, 0.1 * Math.PI, 0.9 * Math.PI);
    } else if (dna.mouthStyle === 'ooh') {
      ctx.arc(0, 10, 4.5, 0, Math.PI * 2);
    } else if (dna.mouthStyle === 'wavy') {
      ctx.moveTo(-8, 10);
      ctx.quadraticCurveTo(-3, 6, 0, 10);
      ctx.quadraticCurveTo(4, 14, 8, 10);
    } else {
      ctx.moveTo(-7, 11);
      ctx.lineTo(-2, 8);
      ctx.lineTo(2, 12);
      ctx.lineTo(7, 8);
    }
    ctx.stroke();
  } else {
    const head = pts[pts.length - 1];
    drawEye(ctx, head.x + 2, head.y - 3, 4.5, ink, blink, mood);
    drawEye(ctx, head.x - 4, head.y + 2, 3.2, ink, blink, mood);
  }

  ctx.restore();
}

export function drawMammal(ctx: CanvasRenderingContext2D, e: WorldEntity, t: number) {
  const f = e.form;
  const p = t * 4 + e.phase;
  const walk = Math.sin(p);
  const blink = Math.sin(t * 1.1 + e.phase) > 0.96;
  const dark = adjustColor(e.primary, -52);
  const light = adjustColor(e.primary, 40);

  // Dimensions tuned uniquely by species
  const isLongNeck = f === 'giraffe';
  const isHeavy = ['elephant', 'mammoth', 'rhino', 'hippo', 'bear', 'polar_bear', 'panda', 'buffalo', 'yak', 'gorilla'].includes(f);
  const isTall = ['kangaroo', 'deer', 'gazelle', 'ground_squirrel', 'koala', 'sloth', 'rabbit'].includes(f);
  const isBat = f === 'bat';

  if (isBat) {
    // Hanging or flapping violet bat
    const flap = Math.sin(t * 9 + e.phase) * 16;
    ctx.fillStyle = e.secondary;
    [-1, 1].forEach((side) => {
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.quadraticCurveTo(side * 22, -22 + flap, side * 42, -6 + flap);
      ctx.quadraticCurveTo(side * 30, 6 + flap * 0.5, side * 22, 10);
      ctx.quadraticCurveTo(side * 12, 4, 0, 8);
      ctx.closePath();
      ctx.fill();
    });
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.ellipse(0, 2, 13, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    // Pointed ears
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(s * 5, -10);
      ctx.lineTo(s * 11, -24);
      ctx.lineTo(s * 1, -13);
      ctx.closePath();
      ctx.fill();
    });
    drawEye(ctx, -4, -3, 3.2, e.accent, blink);
    drawEye(ctx, 4, -3, 3.2, e.accent, blink);
    return;
  }

  // Body proportions
  const bw = f === 'anteater' ? 30 : isHeavy ? 31 : f === 'cheetah' || f === 'fox' || f === 'otter' ? 27 : isTall ? 18 : 25;
  const bh = isHeavy ? 21 : f === 'sheep' ? 20 : f === 'giraffe' ? 17 : f === 'cheetah' ? 13 : 16;
  const bodyY = isLongNeck ? 4 : isHeavy ? 2 : 4;
  const legLen = f === 'giraffe' ? 34 : ['horse', 'zebra', 'deer', 'gazelle', 'camel', 'saiga', 'roe_deer'].includes(f) ? 24 : ['dachshund', 'otter', 'badger', 'platypus', 'hedgehog', 'mouse'].includes(f) ? 8 : 16;

  // Tail first (unique per creature!)
  ctx.save();
  ctx.strokeStyle = f === 'tiger' || f === 'snow_leopard' || f === 'lemur' || f === 'raccoon' ? e.primary : dark;
  ctx.lineWidth = f === 'squirrel' || f === 'fox' ? 11 : f === 'beaver' ? 9 : f === 'horse' || f === 'zebra' ? 6 : 4;
  ctx.lineCap = 'round';
  const tailWag = Math.sin(p * 1.4) * 8;
  ctx.beginPath();
  if (f === 'squirrel') {
    ctx.moveTo(-bw + 4, bodyY);
    ctx.bezierCurveTo(-bw - 24, bodyY - 4, -bw - 22, bodyY - 36, -bw + 6 + tailWag * 0.4, bodyY - 28);
    ctx.strokeStyle = e.primary;
    ctx.stroke();
    ctx.strokeStyle = e.secondary;
    ctx.lineWidth = 4;
    ctx.stroke();
  } else if (f === 'beaver') {
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.ellipse(-bw - 12, bodyY + 6 + tailWag * 0.3, 14, 6, 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (f === 'lemur' || f === 'raccoon' || f === 'snow_leopard') {
    ctx.moveTo(-bw + 4, bodyY);
    ctx.quadraticCurveTo(-bw - 20, bodyY - 14 + tailWag, -bw - 14, bodyY - 26 + tailWag * 0.5);
    ctx.stroke();
    if (f === 'lemur' || f === 'raccoon') {
      ctx.strokeStyle = e.secondary;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  } else if (f === 'lion') {
    ctx.moveTo(-bw + 2, bodyY);
    ctx.quadraticCurveTo(-bw - 20, bodyY + tailWag, -bw - 24, bodyY - 10 + tailWag * 0.5);
    ctx.stroke();
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.arc(-bw - 24, bodyY - 10 + tailWag * 0.5, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (f === 'rabbit' || f === 'sheep' || f === 'deer' || f === 'bear' || f === 'polar_bear' || f === 'panda') {
    ctx.fillStyle = f === 'bear' ? dark : '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-bw + 1, bodyY, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.moveTo(-bw + 4, bodyY);
    ctx.quadraticCurveTo(-bw - 14, bodyY + 4 + tailWag * 0.5, -bw - 18, bodyY - 6 + tailWag);
    ctx.stroke();
  }
  ctx.restore();

  // Legs
  const legColor = f === 'zebra' ? e.primary : isHeavy ? dark : adjustColor(e.primary, -22);
  ctx.strokeStyle = legColor;
  ctx.lineWidth = isHeavy ? 8.5 : f === 'giraffe' || f === 'deer' ? 4.2 : 5.2;
  ctx.lineCap = 'round';
  const legOffsets = [-bw * 0.58, -bw * 0.25, bw * 0.28, bw * 0.58];
  if (f === 'kangaroo') {
    // Big muscular hind leg + tiny front arms
    ctx.beginPath();
    ctx.moveTo(-8, bodyY + 10);
    ctx.lineTo(-4 + walk * 6, bodyY + 26);
    ctx.lineTo(14 + walk * 6, bodyY + 26);
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(10, bodyY - 2);
    ctx.lineTo(22, bodyY + 6 + Math.sin(p * 2.5) * 4);
    ctx.stroke();
  } else {
    legOffsets.forEach((lx, i) => {
      const swing = (i % 2 === 0 ? walk : -walk) * (f === 'cheetah' || f === 'horse' ? 10 : 5);
      ctx.beginPath();
      ctx.moveTo(lx, bodyY + bh * 0.45);
      ctx.lineTo(lx + swing, bodyY + bh * 0.45 + legLen);
      ctx.stroke();
    });
  }

  // Camel humps
  if (f === 'camel') {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.ellipse(-6, bodyY - bh + 2, 10, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(9, bodyY - bh + 4, 9, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main torso
  ctx.save();
  if (f === 'hedgehog') {
    // Spiky back
    ctx.fillStyle = e.secondary;
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * bw * 0.78, bodyY + Math.sin(a) * bh * 0.78);
      ctx.lineTo(Math.cos(a) * (bw + 9), bodyY + Math.sin(a) * (bh + 10));
      ctx.lineTo(Math.cos(a + 0.25) * bw * 0.78, bodyY + Math.sin(a + 0.25) * bh * 0.78);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.beginPath();
  if (f === 'sheep') {
    // Fluffy scalloped cloud wool!
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const cx = Math.cos(a) * bw * 0.65;
      const cy = bodyY + Math.sin(a) * bh * 0.65;
      ctx.moveTo(cx + 10, cy);
      ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    }
  } else {
    ctx.ellipse(0, bodyY, bw, bh, 0, 0, Math.PI * 2);
  }
  ctx.fillStyle = e.primary;
  ctx.fill();
  ctx.save();
  ctx.clip();
  drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, bw * 1.1, bh * 1.1, e.defId * 7.3, t);
  if (f === 'panda') {
    // Iconic black shoulder band
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(2, bodyY - bh, 18, bh * 2.2);
  }
  if (f === 'yak' || f === 'buffalo') {
    // Shaggy hanging fringe
    ctx.fillStyle = e.secondary;
    for (let x = -bw; x <= bw; x += 7) {
      ctx.beginPath();
      ctx.arc(x, bodyY + bh * 0.65, 6, 0, Math.PI);
      ctx.fill();
    }
  }
  ctx.restore();
  ctx.strokeStyle = hexToRgba(dark, 0.55);
  ctx.lineWidth = 1.8;
  if (f !== 'sheep') ctx.stroke();
  ctx.restore();

  // Neck + Head positioning
  let hx = bw * 0.78;
  let hy = bodyY - bh * 0.45;
  if (isLongNeck) {
    // Tall spotted giraffe neck
    ctx.save();
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bw * 0.45, bodyY - 6);
    ctx.lineTo(bw * 0.95, bodyY - 46 + Math.sin(p * 0.7) * 2);
    ctx.stroke();
    ctx.strokeStyle = e.secondary;
    ctx.lineWidth = 4;
    ctx.setLineDash([4, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    hx = bw * 1.02;
    hy = bodyY - 48 + Math.sin(p * 0.7) * 2;
  } else if (['horse', 'zebra', 'deer', 'camel', 'saiga', 'roe_deer', 'gazelle'].includes(f)) {
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bw * 0.45, bodyY - 4);
    ctx.lineTo(bw * 0.85, bodyY - 22);
    ctx.stroke();
    hx = bw * 0.92;
    hy = bodyY - 24;
  }

  // Lion billowing golden mane!
  if (f === 'lion') {
    ctx.save();
    ctx.fillStyle = e.secondary;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const sway = Math.sin(t * 3.5 + i) * 2.2;
      ctx.beginPath();
      ctx.arc(hx + Math.cos(a) * (15 + sway), hy + Math.sin(a) * (15 + sway), 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Ears / Horns / Antlers (unique silhouettes!)
  if (f === 'elephant' || f === 'mammoth') {
    ctx.fillStyle = adjustColor(e.primary, -15);
    ctx.beginPath();
    ctx.ellipse(hx - 10, hy + 2, 13, 18, -0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (f === 'rabbit') {
    [-1, 1].forEach((s) => {
      ctx.fillStyle = e.primary;
      ctx.beginPath();
      ctx.ellipse(hx + s * 4, hy - 20 + Math.sin(p * 1.8) * s * 2, 5, 16, s * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = e.accent;
      ctx.beginPath();
      ctx.ellipse(hx + s * 4, hy - 20 + Math.sin(p * 1.8) * s * 2, 2.5, 11, s * 0.15, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (f === 'deer' || f === 'roe_deer') {
    // Flowering antlers for Bug‘u!
    ctx.strokeStyle = '#6B4226';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(hx + s * 3, hy - 8);
      ctx.lineTo(hx + s * 11, hy - 26);
      ctx.moveTo(hx + s * 6, hy - 16);
      ctx.lineTo(hx + s * 18, hy - 19);
      ctx.stroke();
      if (f === 'deer') {
        ctx.fillStyle = e.accent;
        ctx.beginPath();
        ctx.arc(hx + s * 11, hy - 26, 3.8, 0, Math.PI * 2);
        ctx.arc(hx + s * 18, hy - 19, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  } else if (['wolf', 'fox', 'jackal', 'dog', 'cat', 'lynx', 'manul', 'donkey'].includes(f)) {
    const eh = f === 'donkey' ? 20 : f === 'lynx' ? 14 : 11;
    [-1, 1].forEach((s) => {
      ctx.fillStyle = e.primary;
      ctx.beginPath();
      ctx.moveTo(hx + s * 3 - 4, hy - 7);
      ctx.lineTo(hx + s * 7, hy - 7 - eh);
      ctx.lineTo(hx + s * 3 + 5, hy - 6);
      ctx.closePath();
      ctx.fill();
      if (f === 'lynx') {
        ctx.fillStyle = e.secondary;
        ctx.beginPath();
        ctx.arc(hx + s * 7, hy - 8 - eh, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  } else if (f === 'cow' || f === 'goat' || f === 'buffalo' || f === 'yak') {
    ctx.strokeStyle = f === 'goat' ? '#D97706' : '#E7E5E4';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(hx - 2, hy - 8);
    ctx.quadraticCurveTo(hx - 10, hy - 20, hx - 2, hy - 23);
    ctx.moveTo(hx + 4, hy - 8);
    ctx.quadraticCurveTo(hx + 12, hy - 20, hx + 6, hy - 23);
    ctx.stroke();
  } else {
    // Round ears (bear, panda, lion, tiger, koala, mouse)
    ctx.fillStyle = f === 'panda' ? '#1E293B' : f === 'koala' ? light : e.primary;
    ctx.beginPath();
    ctx.arc(hx - 7, hy - 10, f === 'mouse' || f === 'koala' ? 8 : 5.5, 0, Math.PI * 2);
    ctx.arc(hx + 4, hy - 11, f === 'mouse' || f === 'koala' ? 8 : 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head shape
  const hr = isHeavy ? 15 : f === 'sheep' || f === 'goat' ? 11 : 12.5;
  ctx.fillStyle = f === 'sheep' || f === 'badger' ? e.secondary : e.primary;
  ctx.beginPath();
  if (f === 'anteater') {
    ctx.ellipse(hx + 8, hy + 2, 20, 8, 0.12, 0, Math.PI * 2);
  } else if (f === 'hippo') {
    ctx.ellipse(hx + 6, hy + 2, 18, 13, 0, 0, Math.PI * 2);
  } else if (f === 'saiga') {
    ctx.ellipse(hx + 2, hy, hr, hr * 0.9, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(hx, hy, hr * 1.12, hr * 0.96, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.strokeStyle = hexToRgba(dark, 0.45);
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Panda eye patch
  if (f === 'panda') {
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.ellipse(hx + 5, hy - 2, 5.5, 4.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Raccoon mask
  if (f === 'raccoon') {
    ctx.fillStyle = '#1F2328';
    ctx.beginPath();
    ctx.ellipse(hx + 3, hy - 1, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Elephant swinging trunk + water spray! / Rhino horn / Mammoth tusks / Platypus bill
  if (f === 'elephant' || f === 'mammoth') {
    const trunkWave = Math.sin(t * 2.6 + e.phase) * 8;
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx + 10, hy + 2);
    ctx.quadraticCurveTo(hx + 24, hy + 8, hx + 20 + trunkWave * 0.5, hy + 26 - Math.abs(trunkWave) * 0.5);
    ctx.stroke();
    if (f === 'mammoth') {
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(hx + 8, hy + 8);
      ctx.quadraticCurveTo(hx + 26, hy + 18, hx + 30, hy - 4);
      ctx.stroke();
    } else if (Math.sin(t * 1.4 + e.phase) > 0.35) {
      // Water spray drops!
      ctx.fillStyle = '#38BDF8';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(hx + 25 + i * 5 + trunkWave * 0.4, hy + 14 - i * 4, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (f === 'rhino') {
    ctx.fillStyle = '#E7E5E4';
    ctx.beginPath();
    ctx.moveTo(hx + 11, hy - 2);
    ctx.quadraticCurveTo(hx + 24, hy - 16, hx + 16, hy - 24);
    ctx.quadraticCurveTo(hx + 14, hy - 10, hx + 6, hy - 4);
    ctx.closePath();
    ctx.fill();
  } else if (f === 'saiga') {
    // Signature wobbly trunk nose
    ctx.fillStyle = adjustColor(e.primary, -15);
    ctx.beginPath();
    ctx.ellipse(hx + 14, hy + 3 + Math.sin(t * 5) * 2, 7, 5, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (f === 'platypus') {
    ctx.fillStyle = e.accent;
    ctx.beginPath();
    ctx.ellipse(hx + 16, hy + 2, 11, 5, 0.08, 0, Math.PI * 2);
    ctx.fill();
  } else if (f === 'sabertooth') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(hx + 7, hy + 6);
    ctx.lineTo(hx + 10, hy + 22);
    ctx.lineTo(hx + 13, hy + 6);
    ctx.closePath();
    ctx.fill();
  }

  // Nose
  if (!['elephant', 'mammoth', 'platypus'].includes(f)) {
    ctx.fillStyle = f === 'pig' ? '#F472B6' : '#1C1917';
    ctx.beginPath();
    ctx.arc(hx + hr * 0.95, hy + 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eye
  drawEye(
    ctx,
    hx + 5,
    hy - 3,
    f === 'panda' ? 3.2 : 3.6,
    f === 'cat' || f === 'tiger' ? e.accent : '#1C1917',
    blink,
    f === 'manul' ? 'angry' : f === 'koala' || f === 'sloth' ? 'sleepy' : 'normal'
  );
}

export function drawBird(ctx: CanvasRenderingContext2D, e: WorldEntity, t: number) {
  const f = e.form;
  const flap = Math.sin(t * (f === 'hummingbird' ? 28 : 8) + e.phase);
  const blink = Math.sin(t * 1.3 + e.phase) > 0.96;
  const dark = adjustColor(e.primary, -45);

  // Peacock giant fanning emerald eyespot tail!
  if (f === 'peacock') {
    const spread = 0.72 + Math.sin(t * 1.4 + e.phase) * 0.2;
    ctx.save();
    for (let i = -5; i <= 5; i++) {
      const a = -Math.PI * 0.55 + i * 0.22 * spread;
      const lx = Math.cos(a) * 44;
      const ly = Math.sin(a) * 44;
      ctx.strokeStyle = '#0F766E';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-8, 4);
      ctx.lineTo(-8 + lx, 4 + ly);
      ctx.stroke();
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(-8 + lx, 4 + ly, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = e.accent;
      ctx.beginPath();
      ctx.arc(-8 + lx, 4 + ly, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Long legs for flamingo, stork, crane, ostrich, secretary bird
  if (['flamingo', 'stork', 'crane', 'ostrich', 'secretary_bird'].includes(f)) {
    ctx.strokeStyle = f === 'flamingo' ? '#EC4899' : '#B45309';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-3, 8);
    ctx.lineTo(-3, 34);
    if (f !== 'flamingo') {
      ctx.moveTo(5, 8);
      ctx.lineTo(5 + Math.sin(t * 4) * 5, 34);
    } else {
      // Iconic folded flamingo leg
      ctx.moveTo(3, 8);
      ctx.lineTo(10, 18);
      ctx.lineTo(1, 22);
    }
    ctx.stroke();
  }

  // Tail feathers
  ctx.fillStyle = e.secondary;
  ctx.beginPath();
  if (f === 'swallow') {
    // Forked swallow tail
    ctx.moveTo(-14, 2);
    ctx.lineTo(-34, -8);
    ctx.lineTo(-24, 2);
    ctx.lineTo(-34, 12);
    ctx.closePath();
  } else if (f === 'lyrebird' || f === 'bird_paradise') {
    ctx.moveTo(-14, 0);
    ctx.bezierCurveTo(-40, -30, -48, 2, -28, -16);
    ctx.lineTo(-14, 6);
    ctx.closePath();
  } else {
    ctx.moveTo(-12, 0);
    ctx.lineTo(-28, -8);
    ctx.lineTo(-26, 8);
    ctx.closePath();
  }
  ctx.fill();

  // Back wing
  const isSoarer = ['eagle', 'falcon', 'condor', 'vulture', 'albatross', 'seagull', 'stork'].includes(f);
  if (f !== 'penguin' && f !== 'kiwi') {
    ctx.fillStyle = adjustColor(e.secondary, 10);
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.quadraticCurveTo(isSoarer ? -12 : -4, -30 + flap * 14, isSoarer ? -34 : -22, -16 + flap * 16);
    ctx.lineTo(-6, 4);
    ctx.closePath();
    ctx.fill();
  }

  // Body
  ctx.save();
  ctx.beginPath();
  if (f === 'owl' || f === 'penguin' || f === 'puffin') {
    ctx.ellipse(0, 2, 17, 22, 0, 0, Math.PI * 2);
  } else if (f === 'swan' || f === 'duck' || f === 'goose') {
    ctx.ellipse(0, 4, 22, 14, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(0, 2, 18, 13, -0.1, 0, Math.PI * 2);
  }
  ctx.fillStyle = e.primary;
  ctx.fill();
  ctx.save();
  ctx.clip();
  drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, 22, 22, e.defId * 4.1, t);
  if (f === 'penguin' || f === 'puffin') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(4, 5, 11, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = hexToRgba(dark, 0.5);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // Head & Neck
  let hx = 14;
  let hy = -10;
  if (['swan', 'flamingo', 'stork', 'crane', 'ostrich'].includes(f)) {
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.bezierCurveTo(22, -16, 8, -28, 18, -32);
    ctx.stroke();
    hx = 20;
    hy = -32;
  } else if (f === 'owl' || f === 'penguin') {
    hx = 0;
    hy = -16;
  }

  ctx.fillStyle = f === 'owl' ? e.primary : e.primary;
  ctx.beginPath();
  ctx.arc(hx, hy, f === 'owl' ? 14 : 10.5, 0, Math.PI * 2);
  ctx.fill();

  // Hoopoe striped crest / Rooster comb!
  if (f === 'hoopoe') {
    ctx.fillStyle = e.primary;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(hx - 2, hy - 8);
      ctx.lineTo(hx - 8 + i * 5, hy - 22);
      ctx.lineTo(hx + i * 4, hy - 9);
      ctx.closePath();
      ctx.fill();
    }
  } else if (f === 'rooster' || f === 'hen') {
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(hx - 2, hy - 11, 4.5, 0, Math.PI * 2);
    ctx.arc(hx + 3, hy - 12, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Beak (distinct shapes!)
  ctx.fillStyle = f === 'toucan' ? '#FACC15' : f === 'hornbill' ? '#F59E0B' : f === 'flamingo' ? '#1E293B' : e.accent;
  ctx.beginPath();
  if (f === 'toucan' || f === 'hornbill') {
    ctx.ellipse(hx + 18, hy + 1, 18, 8.5, 0.08, 0, Math.PI * 2);
  } else if (f === 'pelican') {
    ctx.moveTo(hx + 8, hy - 3);
    ctx.lineTo(hx + 32, hy);
    ctx.quadraticCurveTo(hx + 22, hy + 14, hx + 8, hy + 4);
    ctx.closePath();
  } else if (f === 'hummingbird' || f === 'kiwi') {
    ctx.moveTo(hx + 8, hy - 1.5);
    ctx.lineTo(hx + 28, hy);
    ctx.lineTo(hx + 8, hy + 2);
    ctx.closePath();
  } else {
    ctx.moveTo(hx + 8, hy - 4);
    ctx.lineTo(hx + 20, hy);
    ctx.lineTo(hx + 8, hy + 4);
    ctx.closePath();
  }
  ctx.fill();

  // Front flapping wing
  if (f !== 'kiwi') {
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    if (f === 'penguin') {
      ctx.ellipse(-2, 4, 6, 15, 0.25 + flap * 0.15, 0, Math.PI * 2);
    } else {
      ctx.moveTo(4, -2);
      ctx.quadraticCurveTo(isSoarer ? 4 : 0, -26 - flap * 12, isSoarer ? -26 : -18, -10 - flap * 16);
      ctx.quadraticCurveTo(-4, 6, 4, 6);
      ctx.closePath();
    }
    ctx.fill();
  }

  // Owl double face discs & eyes
  if (f === 'owl') {
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.arc(-5, hy, 7, 0, Math.PI * 2);
    ctx.arc(5, hy, 7, 0, Math.PI * 2);
    ctx.fill();
    drawEye(ctx, -5, hy, 4.5, e.accent, blink);
    drawEye(ctx, 5, hy, 4.5, e.accent, blink);
  } else {
    drawEye(ctx, hx + 3, hy - 2, 3.2, '#1C1917', blink);
  }
}

export function drawAquatic(ctx: CanvasRenderingContext2D, e: WorldEntity, t: number) {
  const f = e.form;
  const sw = Math.sin(t * 4.5 + e.phase);
  const blink = Math.sin(t * 1.1 + e.phase) > 0.96;

  // Jellyfish
  if (f === 'jellyfish') {
    const pulse = 1 + Math.sin(t * 3.8 + e.phase) * 0.14;
    ctx.save();
    ctx.strokeStyle = hexToRgba(e.accent, 0.72);
    ctx.lineWidth = 2.6;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 6, 2);
      ctx.bezierCurveTo(i * 7 + sw * 6, 18, i * 6 - sw * 6, 28, i * 7 + sw * 8, 42);
      ctx.stroke();
    }
    ctx.fillStyle = hexToRgba(e.primary, 0.78);
    ctx.beginPath();
    ctx.arc(0, 2, 24 * pulse, Math.PI, 0);
    ctx.quadraticCurveTo(0, 10, -24 * pulse, 2);
    ctx.fill();
    ctx.strokeStyle = e.secondary;
    ctx.lineWidth = 2;
    ctx.stroke();
    drawEye(ctx, -6, -6, 3, '#1C1917', blink);
    drawEye(ctx, 6, -6, 3, '#1C1917', blink);
    ctx.restore();
    return;
  }

  // Octopus / Kraken
  if (f === 'octopus' || f === 'kraken') {
    const isK = f === 'kraken';
    const scale = isK ? 1.2 : 1;
    ctx.save();
    ctx.scale(scale, scale);
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i - 3.5) * 0.25;
      const wave = Math.sin(t * 4 + i * 0.9 + e.phase) * 10;
      ctx.beginPath();
      ctx.moveTo(a * 24, 6);
      ctx.quadraticCurveTo(a * 42 + wave * 0.5, 22, a * 48 + wave, 34);
      ctx.stroke();
    }
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.ellipse(0, -8, 22, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, 22, 20, e.defId, t);
    ctx.restore();
    drawEye(ctx, -7, -6, 4.5, '#1C1917', blink);
    drawEye(ctx, 7, -6, 4.5, '#1C1917', blink);
    ctx.restore();
    return;
  }

  // Starfish
  if (f === 'starfish') {
    ctx.save();
    ctx.rotate(Math.sin(t + e.phase) * 0.15);
    drawStarPath(ctx, 0, 0, 5, 28, 11);
    ctx.fillStyle = e.primary;
    ctx.fill();
    ctx.strokeStyle = e.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    drawEye(ctx, -5, -2, 2.8, '#1C1917', blink);
    drawEye(ctx, 5, -2, 2.8, '#1C1917', blink);
    ctx.restore();
    return;
  }

  // Crab / Lobster / Hermit crab
  if (f === 'crab' || f === 'lobster' || f === 'hermit_crab') {
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 3.5;
    [-1, 1].forEach((s) => {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(s * 14, 2 + i * 5);
        ctx.lineTo(s * (26 + (i % 2) * 3), 14 + i * 4 + sw * s * 2);
        ctx.stroke();
      }
      // Big pincers
      ctx.fillStyle = e.accent;
      ctx.beginPath();
      ctx.arc(s * 24, -12 + Math.sin(t * 5) * 3, 9, 0.25 * Math.PI, 1.75 * Math.PI);
      ctx.fill();
    });
    ctx.fillStyle = f === 'hermit_crab' ? e.secondary : e.primary;
    ctx.beginPath();
    ctx.ellipse(0, 2, 22, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    drawEye(ctx, -7, -6, 3.6, '#1C1917', blink);
    drawEye(ctx, 7, -6, 3.6, '#1C1917', blink);
    return;
  }

  // Seahorse
  if (f === 'seahorse') {
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.bezierCurveTo(16, -12, -10, 8, 6, 22);
    ctx.bezierCurveTo(16, 32, -8, 36, -6, 22);
    ctx.stroke();
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.arc(2, -20, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(8, -22, 12, 5);
    drawEye(ctx, 4, -22, 3, '#1C1917', blink);
    return;
  }

  // Pearl clam / Nautilus / Coral / Sea urchin
  if (f === 'pearl_clam') {
    const open = 0.28 + Math.abs(Math.sin(t * 1.4 + e.phase)) * 0.4;
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.arc(0, 6, 22, 0, Math.PI);
    ctx.fill();
    ctx.save();
    ctx.translate(0, 6);
    ctx.rotate(-open);
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.arc(0, 0, 22, Math.PI, 0);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 2, 7.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (f === 'nautilus') {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawPatternOverlay(ctx, 'swirl', e.secondary, e.accent, 22, 22, e.defId, t);
    ctx.restore();
    return;
  }

  if (f === 'coral' || f === 'anemone') {
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 22);
      ctx.quadraticCurveTo(i * 6 + sw * 3, 2, i * 11 + sw * 4, -18 - Math.abs(i % 2) * 8);
      ctx.stroke();
    }
    return;
  }

  if (f === 'sea_urchin') {
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (26 + (i % 2) * 5), Math.sin(a) * (26 + (i % 2) * 5));
      ctx.stroke();
    }
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Eel / Moray
  if (f === 'electric_eel' || f === 'moray') {
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = -34; x <= 28; x += 6) {
      const y = Math.sin(t * 6 + x * 0.14 + e.phase) * 9;
      if (x === -34) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    if (f === 'electric_eel') {
      ctx.strokeStyle = e.secondary;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([4, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawEye(ctx, 22, -4, 3, e.accent, blink);
    return;
  }

  // Ray / Manta
  if (f === 'ray' || f === 'manta') {
    const flap = Math.sin(t * 3.8 + e.phase) * 8;
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.quadraticCurveTo(0, -34 + flap, -18, 0);
    ctx.quadraticCurveTo(0, 34 - flap, 28, 0);
    ctx.fill();
    ctx.strokeStyle = e.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.quadraticCurveTo(-36, flap, -48, 0);
    ctx.stroke();
    drawEye(ctx, 14, -5, 2.8, '#FFFFFF', blink);
    return;
  }

  // Whales, Sharks, Dolphins, Fish, Axolotl, etc.
  const isWhale = ['blue_whale', 'orca', 'cloud_whale', 'leviathan'].includes(f);
  const isShark = f === 'shark' || f === 'hammerhead';
  const isPuffer = f === 'pufferfish';
  const puffScale = isPuffer ? 1 + Math.abs(Math.sin(t * 2 + e.phase)) * 0.35 : 1;
  const rx = isWhale ? 44 : isShark ? 36 : f === 'swordfish' || f === 'barracuda' ? 32 : isPuffer ? 19 * puffScale : 24;
  const ry = isWhale ? 20 : isPuffer ? 18 * puffScale : f === 'angelfish' ? 24 : 14;

  // Tail fin
  ctx.fillStyle = e.secondary;
  ctx.beginPath();
  ctx.moveTo(-rx + 4, 0);
  ctx.lineTo(-rx - 18, -14 + sw * 6);
  ctx.lineTo(-rx - 12, sw * 3);
  ctx.lineTo(-rx - 18, 14 + sw * 6);
  ctx.closePath();
  ctx.fill();

  // Dorsal fin
  if (isShark || f === 'dolphin' || f === 'orca' || f === 'angelfish') {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.moveTo(-4, -ry + 2);
    ctx.quadraticCurveTo(-12, -ry - 18, 6, -ry + 4);
    ctx.closePath();
    ctx.fill();
  }

  // Blue whale fountain spout!
  if (f === 'blue_whale' || f === 'cloud_whale') {
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 3;
    const h = 14 + Math.sin(t * 4) * 6;
    ctx.beginPath();
    ctx.moveTo(14, -ry);
    ctx.quadraticCurveTo(6, -ry - h, -2, -ry - h + 6);
    ctx.moveTo(14, -ry);
    ctx.quadraticCurveTo(22, -ry - h, 30, -ry - h + 6);
    ctx.stroke();
  }

  // Body
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = e.primary;
  ctx.fill();
  ctx.save();
  ctx.clip();
  drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, rx, ry, e.defId * 3.1, t);
  // Brighter belly
  ctx.fillStyle = hexToRgba(e.secondary, 0.35);
  ctx.beginPath();
  ctx.ellipse(0, ry * 0.72, rx * 0.9, ry * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = hexToRgba(adjustColor(e.primary, -50), 0.45);
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // Swordfish bill / Narwhal horn / Anglerfish lamp / Axolotl feathery gills
  if (f === 'swordfish' || f === 'narwhal') {
    ctx.strokeStyle = f === 'narwhal' ? e.accent : e.secondary;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rx - 2, 0);
    ctx.lineTo(rx + 28, -3);
    ctx.stroke();
  } else if (f === 'anglerfish') {
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, -ry + 2);
    ctx.quadraticCurveTo(24, -ry - 16, rx + 8, -6);
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(rx + 8, -6, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (f === 'axolotl') {
    ctx.strokeStyle = e.accent;
    ctx.lineWidth = 3.2;
    [-1, 1].forEach((s) => {
      for (let g = -1; g <= 1; g++) {
        ctx.beginPath();
        ctx.moveTo(rx * 0.55, g * 5);
        ctx.lineTo(rx * 0.55 + s * 11, g * 8 - 8);
        ctx.stroke();
      }
    });
  } else if (f === 'pufferfish') {
    ctx.strokeStyle = adjustColor(e.primary, -40);
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rx * 0.9, Math.sin(a) * ry * 0.9);
      ctx.lineTo(Math.cos(a) * (rx + 6), Math.sin(a) * (ry + 6));
      ctx.stroke();
    }
  }

  // Eye
  drawEye(ctx, rx * 0.55, -ry * 0.22, isWhale ? 4.2 : 3.2, '#1C1917', blink, f === 'axolotl' ? 'happy' : 'normal');
}

export function drawInsectOrReptile(ctx: CanvasRenderingContext2D, e: WorldEntity, t: number) {
  const f = e.form;
  const sw = Math.sin(t * 7 + e.phase);
  const blink = Math.sin(t * 1.2 + e.phase) > 0.96;

  // Butterfly / Moth / Glass butterfly
  if (f === 'butterfly' || f === 'moth' || f === 'glass_butterfly') {
    const flap = 0.55 + Math.abs(Math.sin(t * 8 + e.phase)) * 0.45;
    [-1, 1].forEach((s) => {
      ctx.save();
      ctx.scale(flap, 1);
      ctx.fillStyle = f === 'glass_butterfly' ? hexToRgba(e.primary, 0.5) : e.primary;
      ctx.beginPath();
      ctx.ellipse(s * 17, -9, 17, 13, s * -0.35, 0, Math.PI * 2);
      ctx.ellipse(s * 13, 10, 12, 10, s * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = e.secondary;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = e.accent;
      ctx.beginPath();
      ctx.arc(s * 18, -9, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.ellipse(0, 0, 3.5, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Bee / Bumblebee / Wasp / Firefly / Dragonfly / Ladybug
  if (['bee', 'bumblebee', 'wasp', 'firefly', 'dragonfly', 'ladybug', 'jewel_beetle', 'stag_beetle', 'ant', 'cicada'].includes(f)) {
    const isLong = f === 'dragonfly';
    const isGlow = f === 'firefly';
    if (isGlow) {
      ctx.fillStyle = hexToRgba('#FEF08A', 0.35 + Math.sin(t * 6) * 0.2);
      ctx.beginPath();
      ctx.arc(-10, 4, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    if (['bee', 'bumblebee', 'wasp', 'firefly', 'dragonfly', 'cicada'].includes(f)) {
      ctx.fillStyle = 'rgba(224,242,254,0.72)';
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.ellipse(s * 4, -14 + sw * 4, isLong ? 22 : 11, isLong ? 5 : 8, s * 0.35, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.ellipse(0, 0, isLong ? 24 : 15, isLong ? 6 : 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, 18, 12, e.defId, t);
    ctx.restore();
    drawEye(ctx, isLong ? 18 : 9, -2, 3, '#1C1917', blink);
    return;
  }

  // Dinosaurs (T-Rex, Triceratops, Brachiosaurus, Stegosaurus, Pterodactyl)
  if (['trex', 'triceratops', 'brachiosaurus', 'stegosaurus'].includes(f)) {
    const walk = Math.sin(t * 3.5 + e.phase) * 7;
    // Tail
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.quadraticCurveTo(-40, 2, -52, -8);
    ctx.lineTo(-14, 16);
    ctx.closePath();
    ctx.fill();

    // Stegosaurus back plates
    if (f === 'stegosaurus') {
      ctx.fillStyle = e.accent;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 11 - 5, -14);
        ctx.lineTo(i * 11, -30);
        ctx.lineTo(i * 11 + 5, -14);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Legs
    ctx.fillStyle = adjustColor(e.primary, -28);
    ctx.fillRect(-14 + walk * 0.5, 10, 11, 22);
    ctx.fillRect(6 - walk * 0.5, 10, 11, 22);

    // Body
    ctx.beginPath();
    ctx.ellipse(0, 2, 28, 18, f === 'trex' ? -0.35 : 0, 0, Math.PI * 2);
    ctx.fillStyle = e.primary;
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, 28, 18, e.defId, t);
    ctx.restore();

    if (f === 'brachiosaurus') {
      ctx.strokeStyle = e.primary;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(16, -6);
      ctx.quadraticCurveTo(30, -34, 38, -54);
      ctx.stroke();
      ctx.fillStyle = e.primary;
      ctx.beginPath();
      ctx.arc(42, -56, 10, 0, Math.PI * 2);
      ctx.fill();
      drawEye(ctx, 45, -58, 3, '#1C1917', blink);
    } else if (f === 'triceratops') {
      // Frill & 3 horns
      ctx.fillStyle = e.secondary;
      ctx.beginPath();
      ctx.arc(20, -4, 18, -1.6, 0.8);
      ctx.fill();
      ctx.fillStyle = e.primary;
      ctx.beginPath();
      ctx.arc(26, -2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.moveTo(28, -10);
      ctx.lineTo(44, -22);
      ctx.lineTo(32, -4);
      ctx.moveTo(35, 0);
      ctx.lineTo(48, -6);
      ctx.lineTo(36, 6);
      ctx.fill();
      drawEye(ctx, 29, -5, 3, '#1C1917', blink);
    } else if (f === 'trex') {
      // Giant chomping head + tiny arms
      ctx.fillStyle = e.primary;
      ctx.beginPath();
      ctx.roundRect(14, -36, 30, 22, 8);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(28, -18, 4, 5);
      ctx.fillRect(36, -18, 4, 5);
      drawEye(ctx, 26, -28, 3.6, e.accent, blink, 'angry');
    } else {
      ctx.fillStyle = e.primary;
      ctx.beginPath();
      ctx.arc(30, -2, 10, 0, Math.PI * 2);
      ctx.fill();
      drawEye(ctx, 32, -4, 3, '#1C1917', blink);
    }
    return;
  }

  // Pterodactyl
  if (f === 'pterodactyl') {
    const fl = Math.sin(t * 6 + e.phase) * 14;
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-42, -16 + fl);
    ctx.lineTo(-22, 10);
    ctx.lineTo(0, 6);
    ctx.lineTo(40, -14 + fl);
    ctx.lineTo(22, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(24, -10);
    ctx.lineTo(14, 0);
    ctx.lineTo(-10, -18);
    ctx.closePath();
    ctx.fill();
    drawEye(ctx, 8, -5, 2.8, '#1C1917', blink);
    return;
  }

  // Snakes (Cobra, Boa, Grass snake, Rainbow snake)
  if (['cobra', 'boa', 'grass_snake', 'rainbow_snake'].includes(f)) {
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-26, 16);
    ctx.bezierCurveTo(-12, 18, -14, -6, 6, -4);
    ctx.quadraticCurveTo(18, -2 + sw * 3, 18, -18);
    ctx.stroke();
    if (f === 'cobra') {
      ctx.fillStyle = e.primary;
      ctx.beginPath();
      ctx.ellipse(18, -14, 15, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = f === 'rainbow_snake' ? e.accent : e.primary;
    ctx.beginPath();
    ctx.arc(18, -18, 8, 0, Math.PI * 2);
    ctx.fill();
    drawEye(ctx, 21, -20, 2.6, '#1C1917', blink);
    return;
  }

  // Turtles & Tortoise
  if (f === 'tortoise' || f === 'sea_turtle' || f === 'lava_turtle') {
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.ellipse(24, 6, 9, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.arc(0, 6, 22, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, 22, 22, e.defId, t);
    ctx.restore();
    drawEye(ctx, 27, 4, 2.8, '#1C1917', blink);
    return;
  }

  // Frogs / Toads
  if (['frog', 'tree_frog', 'toad'].includes(f)) {
    const hop = Math.abs(Math.sin(t * 3.5 + e.phase)) * 8;
    ctx.save();
    ctx.translate(0, -hop);
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.ellipse(0, 6, 20, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.ellipse(0, 12, 13, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    drawEye(ctx, -9, -8, 6, '#1C1917', blink);
    drawEye(ctx, 9, -8, 6, '#1C1917', blink);
    ctx.restore();
    return;
  }

  // Spider / Scorpion / Snail / Centipede / Worm / Lizard / Croc
  if (f === 'spider') {
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 2.6;
    [-1, 1].forEach((s) => {
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(s * 6, 0);
        ctx.quadraticCurveTo(s * 22, -10 + i * 7, s * 28, 6 + i * 6 + sw * s * 2);
        ctx.stroke();
      }
    });
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.arc(0, 2, 12, 0, Math.PI * 2);
    ctx.fill();
    drawEye(ctx, -4, 0, 2.5, e.secondary, blink);
    drawEye(ctx, 4, 0, 2.5, e.secondary, blink);
    return;
  }

  if (f === 'snail') {
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.ellipse(2, 10, 22, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.arc(-4, -2, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawPatternOverlay(ctx, 'swirl', e.secondary, e.accent, 14, 14, e.defId, t);
    ctx.restore();
    drawEye(ctx, 20, 0, 2.8, '#1C1917', blink);
    return;
  }

  // Crocodile / Gharial / Lizards / Scorpions / Worms
  const rx = ['crocodile', 'gharial', 'komodo', 'centipede', 'earthworm', 'silkworm'].includes(f) ? 34 : 22;
  ctx.fillStyle = e.primary;
  ctx.beginPath();
  ctx.ellipse(0, 4, rx, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.clip();
  drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, rx, 11, e.defId, t);
  ctx.restore();
  if (f === 'scorpion') {
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-18, 2);
    ctx.bezierCurveTo(-36, -12, -26, -34, -8, -26);
    ctx.stroke();
  }
  drawEye(ctx, rx * 0.65, -2, 3.2, '#1C1917', blink);
}

export function drawMythical(ctx: CanvasRenderingContext2D, e: WorldEntity, t: number) {
  const f = e.form;
  const glow = 0.25 + Math.sin(t * 3 + e.phase) * 0.12;
  // Soft legendary aura
  ctx.save();
  const rg = ctx.createRadialGradient(0, 0, 6, 0, 0, 46);
  rg.addColorStop(0, hexToRgba(e.accent, glow));
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(0, 0, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (['simurgh', 'humo', 'phoenix', 'anqa', 'garuda', 'roc', 'glass_butterfly'].includes(f)) {
    drawBird(ctx, { ...e, form: f === 'roc' ? 'eagle' : 'bird_paradise' }, t);
    // Golden radiant crest
    ctx.fillStyle = e.accent;
    drawStarPath(ctx, 18, -26, 5, 8, 3.5);
    ctx.fill();
    return;
  }

  if (['dragon', 'lung_dragon', 'hydra', 'basilisk', 'rainbow_snake'].includes(f)) {
    const fl = Math.sin(t * 5 + e.phase) * 14;
    // Dragon wings
    if (f === 'dragon') {
      ctx.fillStyle = e.secondary;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(-28, -34 + fl);
      ctx.lineTo(-10, -10);
      ctx.lineTo(14, -36 + fl);
      ctx.lineTo(12, -2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-36, 6);
    ctx.bezierCurveTo(-16, -20 + fl * 0.4, 8, 22, 24, -12);
    ctx.stroke();
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.arc(28, -14, 11, 0, Math.PI * 2);
    ctx.fill();
    // Breath of fire for Ajdar!
    if (f === 'dragon' && Math.sin(t * 2 + e.phase) > 0.1) {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(38, -12);
      ctx.lineTo(58 + Math.sin(t * 20) * 5, -18);
      ctx.lineTo(54, -4);
      ctx.closePath();
      ctx.fill();
    }
    drawEye(ctx, 31, -17, 3.2, e.accent);
    return;
  }

  if (['unicorn', 'pegasus', 'tulpor', 'qilin', 'hippogriff'].includes(f)) {
    if (f === 'pegasus' || f === 'tulpor' || f === 'hippogriff') {
      const fl = Math.sin(t * 6 + e.phase) * 12;
      ctx.fillStyle = e.secondary;
      ctx.beginPath();
      ctx.moveTo(-4, -8);
      ctx.quadraticCurveTo(-22, -44 + fl, -38, -22 + fl);
      ctx.quadraticCurveTo(-18, -12, -6, 0);
      ctx.closePath();
      ctx.fill();
    }
    drawMammal(ctx, { ...e, form: 'horse' }, t);
    if (f === 'unicorn' || f === 'qilin') {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(34, -30);
      ctx.lineTo(50, -48);
      ctx.lineTo(39, -24);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  if (f === 'cloud_whale') {
    drawAquatic(ctx, { ...e, form: 'blue_whale' }, t);
    return;
  }
  if (f === 'kraken' || f === 'leviathan' || f === 'mermaid' || f === 'selkie' || f === 'naga') {
    drawAquatic(ctx, { ...e, form: f === 'kraken' ? 'kraken' : 'dolphin' }, t);
    return;
  }
  if (f === 'crystal_deer') {
    drawMammal(ctx, { ...e, form: 'deer' }, t);
    return;
  }
  if (f === 'moon_rabbit') {
    drawMammal(ctx, { ...e, form: 'rabbit' }, t);
    return;
  }
  if (f === 'star_wolf' || f === 'fenrir' || f === 'cerberus') {
    drawMammal(ctx, { ...e, form: 'wolf' }, t);
    return;
  }
  if (f === 'kitsune') {
    // 9 shimmering fox tails
    for (let i = -3; i <= 3; i++) {
      ctx.strokeStyle = i % 2 === 0 ? e.primary : e.secondary;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-20, 4);
      ctx.quadraticCurveTo(-40, -14 + i * 8, -32, -26 + i * 5);
      ctx.stroke();
    }
    drawMammal(ctx, { ...e, form: 'fox' }, t);
    return;
  }
  if (f === 'lava_turtle') {
    drawInsectOrReptile(ctx, { ...e, form: 'tortoise' }, t);
    return;
  }

  // Friendly humanoid mythical figures (Genie, Fairy, Gnome, Elf, Giant, Golem, Yeti, Ent, Cyclops, Spirit)
  const bob = Math.sin(t * 2.6 + e.phase) * 5;
  ctx.save();
  ctx.translate(0, bob);
  if (f === 'genie') {
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.moveTo(-10, 14);
    ctx.quadraticCurveTo(0, 38, 18, 30);
    ctx.quadraticCurveTo(4, 24, 10, 14);
    ctx.closePath();
    ctx.fill();
  }
  if (f === 'fairy') {
    ctx.fillStyle = hexToRgba(e.secondary, 0.72);
    [-1, 1].forEach((s) => {
      ctx.beginPath();
      ctx.ellipse(s * 18, -6, 16, 10, s * -0.4, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.fillStyle = e.primary;
  ctx.beginPath();
  ctx.ellipse(0, 6, 18, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.clip();
  drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, 18, 22, e.defId, t);
  ctx.restore();
  ctx.fillStyle = f === 'yeti' ? '#CBD5E1' : '#FDE68A';
  ctx.beginPath();
  ctx.arc(0, -18, 13, 0, Math.PI * 2);
  ctx.fill();
  if (f === 'gnome') {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.moveTo(-12, -22);
    ctx.lineTo(0, -44);
    ctx.lineTo(12, -22);
    ctx.closePath();
    ctx.fill();
  }
  if (f === 'cyclops') {
    drawEye(ctx, 0, -19, 6, e.accent);
  } else {
    drawEye(ctx, -4.5, -19, 3, '#1C1917');
    drawEye(ctx, 4.5, -19, 3, '#1C1917');
  }
  ctx.restore();
}
