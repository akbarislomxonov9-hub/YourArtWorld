import { WorldEntity } from '../types/world';
import {
  adjustColor,
  drawPatternOverlay,
  drawRoundedRect,
  drawStarPath,
  hexToRgba,
} from './drawHelpers';

export function drawPlant(ctx: CanvasRenderingContext2D, e: WorldEntity, t: number) {
  const f = e.form;
  const sway = Math.sin(t * 1.8 + e.phase) * 0.05;
  ctx.save();
  ctx.rotate(sway);

  // Fruits / veggies
  if (['melon', 'watermelon', 'pumpkin', 'tomato', 'pepper'].includes(f)) {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.ellipse(0, 6, f === 'melon' ? 24 : 20, f === 'pepper' ? 22 : 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, 24, 20, e.defId, t);
    ctx.restore();
    ctx.strokeStyle = '#15803D';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.quadraticCurveTo(6, -20, 10, -14);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Flowers
  if (['tulip', 'rose', 'sunflower', 'daisy', 'snowdrop', 'violet', 'daffodil', 'lotus', 'dandelion', 'flytrap', 'mushroom'].includes(f)) {
    // Stem
    ctx.strokeStyle = f === 'mushroom' ? '#FEF3C7' : '#16A34A';
    ctx.lineWidth = f === 'mushroom' ? 12 : 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.quadraticCurveTo(Math.sin(t * 2 + e.phase) * 4, 8, 0, -8);
    ctx.stroke();

    if (f === 'mushroom') {
      ctx.fillStyle = e.primary;
      ctx.beginPath();
      ctx.arc(0, -4, 22, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-8, -14, 4, 0, Math.PI * 2);
      ctx.arc(7, -12, 3.5, 0, Math.PI * 2);
      ctx.arc(1, -20, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (f === 'tulip') {
      ctx.fillStyle = e.primary;
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.quadraticCurveTo(-14, -30, -4, -22);
      ctx.lineTo(0, -32);
      ctx.lineTo(4, -22);
      ctx.quadraticCurveTo(14, -30, 14, -8);
      ctx.quadraticCurveTo(0, 2, -14, -8);
      ctx.fill();
    } else {
      const petals = f === 'sunflower' || f === 'daisy' || f === 'dandelion' ? 10 : 6;
      ctx.fillStyle = e.primary;
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * Math.PI * 2 + t * 0.1;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 14, -12 + Math.sin(a) * 14, 8, 5, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = f === 'sunflower' ? '#78350F' : e.secondary;
      ctx.beginPath();
      ctx.arc(0, -12, 8.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // Cactus
  if (f === 'cactus') {
    ctx.fillStyle = e.primary;
    drawRoundedRect(ctx, -9, -24, 18, 52, 9);
    ctx.fill();
    drawRoundedRect(ctx, -26, -6, 18, 10, 5);
    ctx.fill();
    drawRoundedRect(ctx, -26, -20, 10, 20, 5);
    ctx.fill();
    drawRoundedRect(ctx, 8, -2, 18, 10, 5);
    ctx.fill();
    drawRoundedRect(ctx, 16, -16, 10, 20, 5);
    ctx.fill();
    ctx.fillStyle = e.accent;
    ctx.beginPath();
    ctx.arc(0, -26, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Wheat / Cotton / Bamboo / Corn / Reed / Lavender
  if (['wheat', 'rice', 'bamboo', 'corn', 'reed', 'lavender', 'cotton', 'basil', 'mint', 'fern'].includes(f)) {
    const stalks = f === 'bamboo' ? 3 : 4;
    for (let i = 0; i < stalks; i++) {
      const ox = (i - (stalks - 1) / 2) * 10;
      ctx.strokeStyle = f === 'wheat' ? e.primary : '#16A34A';
      ctx.lineWidth = f === 'bamboo' ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(ox, 28);
      ctx.quadraticCurveTo(ox + Math.sin(t * 2 + i) * 5, 0, ox + 2, -26);
      ctx.stroke();
      if (f === 'cotton') {
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ox + 2, -20, 8, 0, Math.PI * 2);
        ctx.fill();
      } else if (f === 'wheat' || f === 'lavender' || f === 'corn') {
        ctx.fillStyle = e.primary;
        ctx.beginPath();
        ctx.ellipse(ox + 2, -22, 5.5, 11, 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  // Trees! Distinct silhouettes for conifers, palms, poplars, weeping willows, baobabs, fruit & blossom trees
  const isConifer = f === 'spruce' || f === 'pine';
  const isPalm = f === 'palm';
  const isPoplar = f === 'poplar';
  const isBaobab = f === 'baobab';

  ctx.fillStyle = f === 'birch' ? '#F8FAFC' : e.secondary;
  const trunkW = isBaobab ? 26 : 12;
  drawRoundedRect(ctx, -trunkW / 2, -6, trunkW, 38, 4);
  ctx.fill();
  if (f === 'birch') {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-5, 6, 7, 2.5);
    ctx.fillRect(-1, 18, 6, 2.5);
  }

  if (isConifer) {
    ctx.fillStyle = e.primary;
    for (let i = 0; i < 3; i++) {
      const y = -6 - i * 16;
      const w = 34 - i * 7;
      ctx.beginPath();
      ctx.moveTo(-w, y + 12);
      ctx.lineTo(0, y - 20);
      ctx.lineTo(w, y + 12);
      ctx.closePath();
      ctx.fill();
    }
  } else if (isPalm) {
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI + (i / 5) * Math.PI * 1.1;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.quadraticCurveTo(Math.cos(a) * 20, -28, Math.cos(a) * 38, -8 + Math.sin(a) * 14);
      ctx.stroke();
    }
  } else if (isPoplar) {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.ellipse(0, -22, 13, 36, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = e.primary;
    const crownR = isBaobab ? 34 : 26;
    ctx.beginPath();
    ctx.arc(-14, -14, crownR * 0.65, 0, Math.PI * 2);
    ctx.arc(14, -14, crownR * 0.65, 0, Math.PI * 2);
    ctx.arc(0, -28, crownR * 0.78, 0, Math.PI * 2);
    ctx.fill();
    if (f === 'willow') {
      ctx.strokeStyle = adjustColor(e.primary, 18);
      ctx.lineWidth = 3;
      for (let x = -24; x <= 24; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, -14);
        ctx.quadraticCurveTo(x + Math.sin(t * 2 + x) * 5, 8, x + 2, 24);
        ctx.stroke();
      }
    } else if (['apple_tree', 'apricot_tree', 'peach_tree', 'pomegranate', 'cherry_tree', 'pear_tree', 'quince_tree', 'fig_tree', 'sakura', 'almond_tree'].includes(f)) {
      ctx.fillStyle = e.accent;
      [[-12, -20], [10, -24], [0, -34], [-6, -10], [14, -10]].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.arc(dx, dy, f === 'sakura' ? 4.5 : 4, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }
  ctx.restore();
}

export function drawSkyNature(ctx: CanvasRenderingContext2D, e: WorldEntity, t: number) {
  const f = e.form;
  if (f === 'sun') {
    const g = ctx.createRadialGradient(0, 0, 12, 0, 0, 52);
    g.addColorStop(0, '#FEF08A');
    g.addColorStop(0.55, hexToRgba(e.primary, 0.55));
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.rotate(t * 0.45);
    ctx.strokeStyle = e.secondary;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 28, Math.sin(a) * 28);
      ctx.lineTo(Math.cos(a) * 38, Math.sin(a) * 38);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (f === 'full_moon' || f === 'planet' || f === 'ringed_planet') {
    if (f === 'ringed_planet') {
      ctx.strokeStyle = e.secondary;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(0, 2, 42, 11, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, 24, 24, e.defId, t);
    ctx.restore();
    return;
  }

  if (f === 'crescent') {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0.25 * Math.PI, 1.75 * Math.PI);
    ctx.quadraticCurveTo(-8, 0, Math.cos(0.25 * Math.PI) * 24, Math.sin(0.25 * Math.PI) * 24);
    ctx.fill();
    return;
  }

  if (f === 'star' || f === 'snowflake') {
    ctx.save();
    ctx.rotate(t * 0.5 + e.phase);
    drawStarPath(ctx, 0, 0, f === 'snowflake' ? 6 : 5, 24, 10);
    ctx.fillStyle = e.primary;
    ctx.fill();
    ctx.strokeStyle = e.secondary;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (f === 'rainbow') {
    const colors = ['#EF4444', '#F97316', '#FACC15', '#22C55E', '#3B82F6', '#8B5CF6'];
    colors.forEach((c, i) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.arc(0, 18, 48 - i * 5.2, Math.PI, 0);
      ctx.stroke();
    });
    return;
  }

  if (f === 'cloud' || f === 'rain_cloud') {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.arc(-18, 2, 16, 0, Math.PI * 2);
    ctx.arc(0, -10, 20, 0, Math.PI * 2);
    ctx.arc(20, 2, 15, 0, Math.PI * 2);
    ctx.fill();
    if (f === 'rain_cloud') {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        const drop = ((t * 45 + i * 11) % 24);
        ctx.beginPath();
        ctx.moveTo(i * 9, 14 + drop);
        ctx.lineTo(i * 9 - 2, 22 + drop);
        ctx.stroke();
      }
    }
    return;
  }

  if (f === 'lightning') {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.moveTo(4, -28);
    ctx.lineTo(-14, 2);
    ctx.lineTo(0, 2);
    ctx.lineTo(-6, 30);
    ctx.lineTo(16, -4);
    ctx.lineTo(2, -4);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (f === 'mountain' || f === 'snow_peak' || f === 'volcano') {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.moveTo(-46, 26);
    ctx.lineTo(0, -32);
    ctx.lineTo(46, 26);
    ctx.closePath();
    ctx.fill();
    if (f === 'snow_peak') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-16, -11);
      ctx.lineTo(0, -32);
      ctx.lineTo(16, -11);
      ctx.lineTo(6, -5);
      ctx.lineTo(-4, -12);
      ctx.closePath();
      ctx.fill();
    } else if (f === 'volcano') {
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(0, -30, 10 + Math.sin(t * 6) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (f === 'fire') {
    const fl = Math.sin(t * 10 + e.phase) * 5;
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.moveTo(-18, 22);
    ctx.quadraticCurveTo(-18, -12, fl, -30);
    ctx.quadraticCurveTo(22, -8, 18, 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(-10, 22);
    ctx.quadraticCurveTo(-8, -2, -fl * 0.5, -14);
    ctx.quadraticCurveTo(10, -2, 10, 22);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (f === 'crystal_gem') {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(18, -6);
    ctx.lineTo(12, 24);
    ctx.lineTo(-12, 24);
    ctx.lineTo(-18, -6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hexToRgba('#FFFFFF', 0.4);
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(8, -6);
    ctx.lineTo(0, 24);
    ctx.lineTo(-12, -6);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (['galaxy', 'black_hole', 'tornado', 'wind_gust', 'nebula', 'aurora'].includes(f)) {
    ctx.save();
    ctx.rotate(t * (f === 'tornado' ? 2.5 : 0.4));
    ctx.strokeStyle = e.primary;
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 10 + i * 9, i, i + Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Lakes, waves, rivers, islands, hills, deserts, raindrop
  ctx.fillStyle = e.primary;
  ctx.beginPath();
  ctx.ellipse(0, 4, 34, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.clip();
  drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, 34, 18, e.defId, t);
  ctx.restore();
}

export function drawBuilding(ctx: CanvasRenderingContext2D, e: WorldEntity, t: number) {
  const f = e.form;

  // Uzbek Yurt (O‘tov)
  if (f === 'yurt') {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.roundRect(-28, -4, 56, 30, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, -4, 28, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = e.secondary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-28, 2);
    ctx.lineTo(28, 2);
    ctx.stroke();
    ctx.fillStyle = '#92400E';
    drawRoundedRect(ctx, -8, 6, 16, 20, 4);
    ctx.fill();
    return;
  }

  // Uzbek Minaret / Lighthouse / Skyscraper
  if (['minaret', 'lighthouse', 'skyscraper'].includes(f)) {
    const h = 68;
    const w = f === 'minaret' ? 18 : 26;
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.moveTo(-w * 0.65, 28);
    ctx.lineTo(-w * 0.45, -h + 24);
    ctx.lineTo(w * 0.45, -h + 24);
    ctx.lineTo(w * 0.65, 28);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, w, h, e.defId, t);
    ctx.restore();
    if (f === 'minaret') {
      ctx.fillStyle = e.secondary;
      ctx.beginPath();
      ctx.arc(0, -h + 20, 11, Math.PI, 0);
      ctx.fill();
    } else if (f === 'lighthouse') {
      ctx.fillStyle = hexToRgba('#FEF08A', 0.42 + Math.sin(t * 4) * 0.2);
      ctx.beginPath();
      ctx.moveTo(0, -h + 18);
      ctx.lineTo(54, -h + 4);
      ctx.lineTo(54, -h + 32);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }

  // Uzbek Madrasa / Dome / Peshtoq / Teahouse
  if (['madrasa', 'dome', 'portal_arch', 'teahouse'].includes(f)) {
    ctx.fillStyle = e.primary;
    drawRoundedRect(ctx, -32, -8, 64, 36, 4);
    ctx.fill();
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.arc(0, -10, 22, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 28, 12, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = e.accent;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-26, -4, 52, 28);
    return;
  }

  // Pyramid
  if (f === 'pyramid') {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.moveTo(-36, 26);
    ctx.lineTo(0, -34);
    ctx.lineTo(36, 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = hexToRgba(e.secondary, 0.35);
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(36, 26);
    ctx.lineTo(4, 26);
    ctx.closePath();
    ctx.fill();
    return;
  }

  // Ferris wheel / Waterwheel (Charxpalak) / Windmill
  if (f === 'ferris_wheel' || f === 'waterwheel' || f === 'windmill') {
    ctx.save();
    ctx.rotate(t * (f === 'windmill' ? 1.1 : 0.7));
    if (f === 'windmill') {
      ctx.fillStyle = e.secondary;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillRect(-4, 0, 8, 36);
      }
    } else {
      ctx.strokeStyle = e.primary;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 28, Math.sin(a) * 28);
        ctx.stroke();
        ctx.fillStyle = i % 2 === 0 ? e.accent : e.secondary;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 28, Math.sin(a) * 28, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  // Bridge / Suspension bridge
  if (f === 'bridge' || f === 'suspension_bridge') {
    ctx.fillStyle = e.primary;
    ctx.fillRect(-44, 0, 88, 12);
    ctx.strokeStyle = e.secondary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-20, 24, 18, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(20, 24, 18, Math.PI, 0);
    ctx.stroke();
    return;
  }

  // Generic charming building / house / castle / circus tent / igloo
  ctx.fillStyle = e.primary;
  drawRoundedRect(ctx, -28, -8, 56, 36, f === 'igloo' ? 20 : 4);
  ctx.fill();
  ctx.save();
  ctx.clip();
  drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, 28, 28, e.defId, t);
  ctx.restore();
  // Roof
  ctx.fillStyle = e.secondary;
  ctx.beginPath();
  ctx.moveTo(-34, -6);
  ctx.lineTo(0, -32);
  ctx.lineTo(34, -6);
  ctx.closePath();
  ctx.fill();
  // Warm window & door
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(-18, 2, 11, 11);
  ctx.fillStyle = adjustColor(e.secondary, -25);
  drawRoundedRect(ctx, 4, 4, 14, 24, 3);
  ctx.fill();
}

export function drawTransport(ctx: CanvasRenderingContext2D, e: WorldEntity, t: number) {
  const f = e.form;
  const spin = t * 5;

  // Airplane / Glider
  if (f === 'airplane' || f === 'glider') {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.lineTo(-14, -24);
    ctx.lineTo(10, -2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-28, -2);
    ctx.lineTo(-36, -16);
    ctx.lineTo(-20, -2);
    ctx.closePath();
    ctx.fill();
    return;
  }

  // Helicopter / Drone
  if (f === 'helicopter' || f === 'drone') {
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 4;
    const rw = 22 + Math.sin(t * 28) * 14;
    ctx.beginPath();
    ctx.moveTo(-rw, -18);
    ctx.lineTo(rw, -18);
    ctx.stroke();
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-34, -3, 18, 6);
    return;
  }

  // Hot air balloon / Parachute
  if (f === 'hot_air_balloon' || f === 'parachute') {
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, 6);
    ctx.lineTo(-6, 22);
    ctx.moveTo(10, 6);
    ctx.lineTo(6, 22);
    ctx.stroke();
    ctx.fillStyle = '#92400E';
    drawRoundedRect(ctx, -9, 20, 18, 12, 3);
    ctx.fill();
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.arc(0, -10, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawPatternOverlay(ctx, 'stripes', e.secondary, e.accent, 24, 24, e.defId, t);
    ctx.restore();
    return;
  }

  // Rocket
  if (f === 'rocket' || f === 'spaceship') {
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.moveTo(-8, 22);
    ctx.lineTo(0, 38 + Math.sin(t * 22) * 8);
    ctx.lineTo(8, 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.moveTo(-12, 12);
    ctx.lineTo(-22, 26);
    ctx.lineTo(-8, 22);
    ctx.moveTo(12, 12);
    ctx.lineTo(22, 26);
    ctx.lineTo(8, 22);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(0, -6, 6, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // UFO
  if (f === 'ufo') {
    ctx.fillStyle = hexToRgba(e.secondary, 0.25);
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.lineTo(-28, 38);
    ctx.lineTo(28, 38);
    ctx.lineTo(12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#BAE6FD';
    ctx.beginPath();
    ctx.arc(0, -4, 15, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.ellipse(0, 2, 32, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Uzbek Magic Carpet!
  if (f === 'magic_carpet') {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.moveTo(-34, 4 + Math.sin(t * 4) * 3);
    ctx.quadraticCurveTo(0, -10 + Math.sin(t * 4 + 1) * 4, 34, 4 + Math.sin(t * 4) * 3);
    ctx.lineTo(30, 14 + Math.sin(t * 4) * 3);
    ctx.quadraticCurveTo(0, 0 + Math.sin(t * 4 + 1) * 4, -30, 14 + Math.sin(t * 4) * 3);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawPatternOverlay(ctx, 'suzani', e.secondary, e.accent, 34, 14, e.defId, t);
    ctx.restore();
    return;
  }

  // Boat / Sailboat / Steamboat / Liner / Submarine / Gondola
  if (['boat', 'sailboat', 'steamboat', 'liner', 'submarine', 'gondola', 'speedboat', 'raft'].includes(f)) {
    if (f === 'sailboat') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(-2, 4);
      ctx.lineTo(-2, -36);
      ctx.lineTo(24, -4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.moveTo(-30, 2);
    ctx.lineTo(30, 2);
    ctx.lineTo(22, 18);
    ctx.lineTo(-22, 18);
    ctx.closePath();
    ctx.fill();
    return;
  }

  // Wheeled vehicles (Car, Taxi, Bus, Train, Truck, Tractor, Bike, etc.)
  const w = ['bus', 'train', 'steam_train', 'metro', 'tram', 'trolleybus', 'truck', 'fire_truck'].includes(f) ? 38 : 26;
  const h = ['bus', 'train', 'tram', 'ambulance'].includes(f) ? 24 : 18;
  ctx.fillStyle = e.primary;
  drawRoundedRect(ctx, -w, -h + 4, w * 2, h, 7);
  ctx.fill();
  ctx.fillStyle = '#BAE6FD';
  drawRoundedRect(ctx, -w * 0.72, -h + 8, w * 1.44, h * 0.45, 4);
  ctx.fill();
  // Spinning wheels
  [-w * 0.58, w * 0.58].forEach((wx) => {
    ctx.save();
    ctx.translate(wx, 6);
    ctx.rotate(spin);
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

export function drawObject(ctx: CanvasRenderingContext2D, e: WorldEntity, t: number) {
  const f = e.form;

  // Uzbek Do‘ppi
  if (f === 'doppi') {
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.moveTo(-24, 14);
    ctx.lineTo(-16, -12);
    ctx.lineTo(16, -12);
    ctx.lineTo(24, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-8, 2, 4, 0, Math.PI * 2);
    ctx.arc(8, 2, 4, 0, Math.PI * 2);
    ctx.arc(0, -4, 3.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Choynak (teapot) with steam!
  if (f === 'teapot') {
    ctx.strokeStyle = e.secondary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-16, 2, 10, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(28, -12);
    ctx.stroke();
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.arc(0, 2, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawPatternOverlay(ctx, 'suzani', e.secondary, e.accent, 18, 18, e.defId, t);
    ctx.restore();
    // Gentle rising steam
    ctx.strokeStyle = 'rgba(148,163,184,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(28, -14);
    ctx.quadraticCurveTo(32, -24, 26 + Math.sin(t * 4) * 3, -32);
    ctx.stroke();
    return;
  }

  // Kite (Varrak)
  if (f === 'kite') {
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.quadraticCurveTo(Math.sin(t * 5) * 10, 36, -6, 48);
    ctx.stroke();
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(20, 0);
    ctx.lineTo(0, 24);
    ctx.lineTo(-20, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(20, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    return;
  }

  // Balloon
  if (f === 'balloon') {
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.quadraticCurveTo(Math.sin(t * 3) * 6, 26, 0, 38);
    ctx.stroke();
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.ellipse(0, -6, 18, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-6, -12, 5, 9, 0.3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Crown
  if (f === 'crown') {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.moveTo(-24, 14);
    ctx.lineTo(-22, -16);
    ctx.lineTo(-9, -2);
    ctx.lineTo(0, -22);
    ctx.lineTo(9, -2);
    ctx.lineTo(22, -16);
    ctx.lineTo(24, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.arc(0, 4, 4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Magic wand / Star wand
  if (f === 'magic_wand') {
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-18, 24);
    ctx.lineTo(12, -12);
    ctx.stroke();
    drawStarPath(ctx, 14, -14, 5, 14, 6);
    ctx.fillStyle = e.secondary;
    ctx.fill();
    return;
  }

  // Friendly Robot
  if (f === 'robot') {
    ctx.fillStyle = e.primary;
    drawRoundedRect(ctx, -16, -24, 32, 24, 6);
    ctx.fill();
    drawRoundedRect(ctx, -20, 4, 40, 26, 6);
    ctx.fill();
    ctx.fillStyle = e.secondary;
    ctx.beginPath();
    ctx.arc(-6, -12, 4, 0, Math.PI * 2);
    ctx.arc(6, -12, 4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Non bread / Lagan / Doira / Clock / Compass / Ball
  if (['non_bread', 'lagan', 'doira', 'clock', 'compass', 'ball'].includes(f)) {
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.clip();
    drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, 23, 23, e.defId, t);
    ctx.restore();
    ctx.strokeStyle = e.secondary;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    if (f === 'clock') {
      ctx.strokeStyle = '#1C1917';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(t) * 14, Math.sin(t) * 14);
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(t * 0.1) * 9, Math.sin(t * 0.1) * 9);
      ctx.stroke();
    }
    return;
  }

  // Dutor / Tanbur / Rubob / Guitar / Violin / Karnay
  if (['dutor', 'tanbur', 'rubob', 'guitar', 'violin'].includes(f)) {
    ctx.strokeStyle = e.secondary;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(0, -32);
    ctx.lineTo(0, 14);
    ctx.stroke();
    ctx.fillStyle = e.primary;
    ctx.beginPath();
    ctx.ellipse(0, 16, 13, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Default charming object silhouette (lantern, gift box, chest, book, umbrella, etc.)
  ctx.fillStyle = e.primary;
  drawRoundedRect(ctx, -20, -18, 40, 36, f === 'lantern' ? 14 : 7);
  ctx.fill();
  ctx.save();
  ctx.clip();
  drawPatternOverlay(ctx, e.pattern, e.secondary, e.accent, 20, 18, e.defId, t);
  ctx.restore();
  ctx.strokeStyle = adjustColor(e.primary, -45);
  ctx.lineWidth = 2;
  ctx.stroke();
}
