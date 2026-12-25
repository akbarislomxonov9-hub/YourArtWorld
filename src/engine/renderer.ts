import { ActiveEvent, PendingStroke, WorldEntity } from '../types/world';
import {
  drawAquatic,
  drawBird,
  drawInsectOrReptile,
  drawMammal,
  drawMysteryCreature,
  drawMythical,
} from './drawAnimals';
import { drawStarPath, hexToRgba } from './drawHelpers';
import {
  drawBuilding,
  drawObject,
  drawPlant,
  drawSkyNature,
  drawTransport,
} from './drawWorldItems';

export function drawEntityArtwork(
  ctx: CanvasRenderingContext2D,
  e: WorldEntity,
  t: number
) {
  switch (e.category) {
    case 'mystery':
      drawMysteryCreature(ctx, e, t);
      break;
    case 'mammals':
      drawMammal(ctx, e, t);
      break;
    case 'birds':
      drawBird(ctx, e, t);
      break;
    case 'aquatic':
      drawAquatic(ctx, e, t);
      break;
    case 'insects_reptiles':
      drawInsectOrReptile(ctx, e, t);
      break;
    case 'mythical':
      drawMythical(ctx, e, t);
      break;
    case 'plants':
      drawPlant(ctx, e, t);
      break;
    case 'sky_nature':
      drawSkyNature(ctx, e, t);
      break;
    case 'buildings':
      drawBuilding(ctx, e, t);
      break;
    case 'transport':
      drawTransport(ctx, e, t);
      break;
    case 'objects':
      drawObject(ctx, e, t);
      break;
  }
}

export function drawWorldBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cameraX: number,
  worldAlpha: number,
  activeEvent: ActiveEvent | null,
  t: number
) {
  // Always start pure white paper canvas!
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  if (worldAlpha <= 0.01) return;

  const eff = activeEvent?.def.effect;
  let skyTop = '#F0F9FF';
  let skyBot = '#FFFFFF';
  let hillColor = '#ECFDF5';
  let waterColor = '#E0F2FE';

  if (eff === 'dawn') {
    skyTop = '#FDE68A';
    skyBot = '#FFE4E6';
  } else if (eff === 'dusk') {
    skyTop = '#FB923C';
    skyBot = '#FBCFE8';
  } else if (eff === 'night' || eff === 'stars' || eff === 'lunar_eclipse' || eff === 'aurora' || eff === 'star_name' || eff === 'lanterns' || eff === 'meteor_shower' || eff === 'moon_sea') {
    skyTop = '#0F172A';
    skyBot = '#1E293B';
    hillColor = '#1E293B';
    waterColor = '#0C4A6E';
  } else if (eff === 'solar_eclipse') {
    skyTop = '#1E1B4B';
    skyBot = '#312E81';
  } else if (eff === 'spring' || eff === 'petals') {
    skyTop = '#E0F2FE';
    skyBot = '#F0FDF4';
  } else if (eff === 'summer' || eff === 'noon') {
    skyTop = '#BAE6FD';
    skyBot = '#FEFCE8';
  } else if (eff === 'autumn') {
    skyTop = '#FEF3C7';
    skyBot = '#FFEDD5';
    hillColor = '#FEF3C7';
  } else if (eff === 'winter' || eff === 'snow') {
    skyTop = '#E2E8F0';
    skyBot = '#F8FAFC';
    hillColor = '#F1F5F9';
    waterColor = '#CBD5E1';
  } else if (eff === 'rain' || eff === 'heavy_rain' || eff === 'thunder' || eff === 'storm') {
    skyTop = '#CBD5E1';
    skyBot = '#E2E8F0';
  } else if (eff === 'sandstorm') {
    skyTop = '#FDE68A';
    skyBot = '#FEF3C7';
    hillColor = '#FDE68A';
  } else if (eff === 'celebration') {
    skyTop = '#FEF9C3';
    skyBot = '#FCE7F3';
  }

  ctx.save();
  ctx.globalAlpha = worldAlpha;

  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.74);
  skyGrad.addColorStop(0, skyTop);
  skyGrad.addColorStop(1, skyBot);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h * 0.74);

  // Subtle infinite parallax rolling hills
  const groundY = h * 0.73;
  ctx.fillStyle = hillColor;
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let sx = 0; sx <= w + 40; sx += 40) {
    const wx = sx + cameraX * 0.35;
    const hy = groundY - 14 - Math.sin(wx * 0.004) * 18 - Math.cos(wx * 0.009) * 8;
    ctx.lineTo(sx, hy);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Gentle water horizon band at bottom
  const waterY = h * 0.78;
  ctx.fillStyle = waterColor;
  ctx.fillRect(0, waterY, w, h - waterY);

  // Soft animated water shimmer lines
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const wx = (((i * 220 - cameraX * 0.6) % (w + 260)) + (w + 260)) % (w + 260) - 130;
    const wy = waterY + 18 + (i % 3) * 26;
    const len = 32 + Math.sin(t * 2 + i) * 10;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + len, wy);
    ctx.stroke();
  }

  // Subtle ground line
  ctx.strokeStyle = 'rgba(15,23,42,0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, waterY);
  ctx.lineTo(w, waterY);
  ctx.stroke();

  ctx.restore();
}

export function drawEventOverlays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  activeEvent: ActiveEvent | null,
  t: number,
  userName: string
) {
  if (!activeEvent) return;
  const eff = activeEvent.def.effect;

  ctx.save();

  // Stars / Night sky sparkles
  if (['night', 'stars', 'meteor_shower', 'aurora', 'star_name', 'lunar_eclipse', 'lanterns', 'moon_sea'].includes(eff)) {
    ctx.fillStyle = '#FEF9C3';
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 197.3) % w);
      const sy = ((i * 89.7) % (h * 0.56));
      const tw = 0.35 + Math.abs(Math.sin(t * 2.2 + i * 1.7)) * 0.65;
      ctx.globalAlpha = tw;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.4 + (i % 3) * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Aurora ribbons
  if (eff === 'aurora') {
    const colors = ['rgba(16,185,129,0.28)', 'rgba(56,189,248,0.26)', 'rgba(168,85,247,0.24)'];
    colors.forEach((c, idx) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.38);
      for (let x = 0; x <= w + 40; x += 40) {
        const y = h * (0.18 + idx * 0.05) + Math.sin(x * 0.008 + t * 1.2 + idx) * 28;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h * 0.44);
      ctx.closePath();
      ctx.fill();
    });
  }

  // Rainbow / Double Rainbow
  if (eff === 'rainbow' || eff === 'double_rainbow') {
    const bands = ['#EF4444', '#F97316', '#FACC15', '#22C55E', '#3B82F6', '#8B5CF6'];
    const cx = w / 2;
    const cy = h * 0.72;
    const r = Math.min(w * 0.42, h * 0.58);
    bands.forEach((col, i) => {
      ctx.strokeStyle = hexToRgba(col, 0.42);
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, r - i * 10, Math.PI, 0);
      ctx.stroke();
      if (eff === 'double_rainbow') {
        ctx.strokeStyle = hexToRgba(col, 0.22);
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(cx, cy, r + 48 - i * 7, Math.PI, 0);
        ctx.stroke();
      }
    });
  }

  // Shooting star / Comet
  if (eff === 'shooting_star' || eff === 'comet' || eff === 'meteor_shower') {
    const count = eff === 'meteor_shower' ? 6 : 1;
    for (let i = 0; i < count; i++) {
      const prog = ((t * 0.45 + i * 0.23) % 1);
      const sx = w * (0.15 + prog * 0.85) - (i % 3) * 140;
      const sy = h * (0.08 + prog * 0.36);
      const grad = ctx.createLinearGradient(sx, sy, sx - 90, sy - 38);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.5, eff === 'comet' ? 'rgba(56,189,248,0.65)' : 'rgba(250,204,21,0.55)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = eff === 'comet' ? 7 : 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 90, sy - 38);
      ctx.stroke();
    }
  }

  // Solar / Lunar Eclipse
  if (eff === 'solar_eclipse' || eff === 'lunar_eclipse') {
    const cx = w * 0.5;
    const cy = h * 0.24;
    if (eff === 'solar_eclipse') {
      const corona = ctx.createRadialGradient(cx, cy, 32, cx, cy, 92);
      corona.addColorStop(0, '#FEF08A');
      corona.addColorStop(0.5, 'rgba(249,115,22,0.45)');
      corona.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(cx, cy, 92, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(cx, cy, 38, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.arc(cx, cy, 36, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rain / Heavy Rain / Lightning flash
  if (eff === 'rain' || eff === 'heavy_rain' || eff === 'thunder' || eff === 'storm') {
    const drops = eff === 'rain' ? 50 : 95;
    ctx.strokeStyle = 'rgba(56,189,248,0.48)';
    ctx.lineWidth = eff === 'rain' ? 1.5 : 2.1;
    for (let i = 0; i < drops; i++) {
      const x = ((i * 73 + t * (eff === 'storm' ? 380 : 120)) % (w + 60)) - 30;
      const y = ((i * 131 + t * 520) % (h + 40)) - 20;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - (eff === 'storm' ? 10 : 3), y + 18);
      ctx.stroke();
    }
    if (eff === 'thunder' && Math.sin(t * 9.5) > 0.96) {
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(0, 0, w, h);
    }
  }

  // Fog
  if (eff === 'fog') {
    ctx.fillStyle = 'rgba(241,245,249,0.52)';
    ctx.fillRect(0, h * 0.42, w, h * 0.58);
  }

  // Portal shimmer
  if (eff === 'portal') {
    const cx = w * 0.5;
    const cy = h * 0.52;
    const rg = ctx.createRadialGradient(cx, cy, 12, cx, cy, 120);
    rg.addColorStop(0, 'rgba(168,85,247,0.48)');
    rg.addColorStop(0.5, 'rgba(56,189,248,0.25)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, 120, 0, Math.PI * 2);
    ctx.fill();
  }

  // Event #148: User's name written in stars!
  if (eff === 'star_name') {
    const label = userName.trim() || 'SIZNING DUNYONGIZ';
    ctx.save();
    ctx.font = '600 clamp(24px, 4vw, 48px) Fraunces, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FEF08A';
    ctx.shadowColor = '#FACC15';
    ctx.shadowBlur = 18;
    ctx.fillText(label, w / 2, h * 0.25);
    ctx.restore();
  }

  // Celebration shimmer
  if (eff === 'celebration') {
    for (let i = 0; i < 12; i++) {
      const sx = ((i * 151 + t * 25) % w);
      const sy = h * 0.14 + Math.sin(t * 2 + i) * 38 + (i % 3) * 44;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(t * 1.6 + i);
      drawStarPath(ctx, 0, 0, 5, 9, 4);
      ctx.fillStyle = ['#FACC15', '#EC4899', '#38BDF8', '#10B981'][i % 4];
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}

export function drawPendingStroke(
  ctx: CanvasRenderingContext2D,
  pending: PendingStroke,
  cameraX: number,
  now: number,
  activeColor: string
) {
  const pts = pending.rawPoints;
  if (pts.length < 2) return;
  const age = (now - pending.startedAt) / 1000;
  const glowStrength = Math.min(1, age * 1.5);
  const pulse = 0.72 + Math.sin(age * 9) * 0.28;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawPath = () => {
    ctx.beginPath();
    pts.forEach((p, i) => {
      const sx = p.x - cameraX;
      if (i === 0) ctx.moveTo(sx, p.y);
      else ctx.lineTo(sx, p.y);
    });
    if (pending.analysis.closed) ctx.closePath();
  };

  // Soft outer luminous halo
  ctx.strokeStyle = hexToRgba(activeColor === '#1C1917' ? '#F59E0B' : activeColor, 0.35 * glowStrength * pulse);
  ctx.lineWidth = 18 + pulse * 6;
  drawPath();
  ctx.stroke();

  // Inner ink stroke
  ctx.strokeStyle = activeColor === '#1C1917' ? '#D97706' : activeColor;
  ctx.lineWidth = 4.5;
  drawPath();
  ctx.stroke();

  ctx.restore();
}
