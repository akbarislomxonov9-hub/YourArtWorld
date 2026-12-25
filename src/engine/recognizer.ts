import { CATALOG } from '../data/catalog';
import {
  EntityDef,
  MysteryDNA,
  MysteryTemperament,
  PatternType,
  Point,
  RecognitionCandidate,
  StrokeAnalysis,
  Zone,
} from '../types/world';

const FUNNY_PREFIXES = [
  'Pufloq',
  'Tikonvoy',
  'Jingalak',
  'Qiyshiqjon',
  'Lopildoq',
  'Pildirvoy',
  'Shalpay',
  'Dumalok',
  'Chirpildoq',
  'Zingir',
  'G‘ijir',
  'Buraliq',
  'Po‘mpaq',
  'Sakrashvoy',
  'Tirqish',
  'Qitiqvoy',
  'O‘ynoqi',
  'Yaltirjon',
];

const TEMPERAMENTS: MysteryTemperament[] = [
  'qiziquvchan',
  'uyatchan',
  'ochko‘z',
  'uyquchi',
];

const MYSTERY_PATTERNS: PatternType[] = [
  'spots',
  'stripes',
  'swirl',
  'rosettes',
  'zigzag',
  'speckle',
  'glow',
  'rings',
];

function dist(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function simplifyRDP(pts: Point[], epsilon: number): Point[] {
  if (pts.length <= 2) return pts.slice();
  let dmax = 0;
  let index = 0;
  const start = pts[0];
  const end = pts[pts.length - 1];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy) || 1;

  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i];
    const d = Math.abs(dy * p.x - dx * p.y + end.x * start.y - end.y * start.x) / len;
    if (d > dmax) {
      dmax = d;
      index = i;
    }
  }
  if (dmax > epsilon) {
    const left = simplifyRDP(pts.slice(0, index + 1), epsilon);
    const right = simplifyRDP(pts.slice(index), epsilon);
    return left.slice(0, -1).concat(right);
  }
  return [start, end];
}

function polygonArea(pts: Point[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    area += pts[i].x * pts[j].y;
    area -= pts[j].x * pts[i].y;
  }
  return Math.abs(area / 2);
}

export function analyzeStroke(rawPoints: Point[], viewportHeight: number): StrokeAnalysis {
  const points = rawPoints.length > 0 ? rawPoints : [{ x: 0, y: 0 }];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let length = 0;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) length += dist(points[i - 1], p);
  }

  const width = Math.max(12, maxX - minX);
  const height = Math.max(12, maxY - minY);
  const diag = Math.hypot(width, height);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const endGap = dist(points[0], points[points.length - 1]);
  const closed = points.length >= 8 && endGap < Math.max(38, diag * 0.28);

  const simplified = simplifyRDP(points, Math.max(6, diag * 0.065));
  const cornerPoints: Point[] = [];
  let totalTurn = 0;
  let turnsCount = 0;

  for (let i = 1; i < simplified.length - 1; i++) {
    const a = simplified[i - 1];
    const b = simplified[i];
    const c = simplified[i + 1];
    const v1x = b.x - a.x;
    const v1y = b.y - a.y;
    const v2x = c.x - b.x;
    const v2y = c.y - b.y;
    const l1 = Math.hypot(v1x, v1y) || 1;
    const l2 = Math.hypot(v2x, v2y) || 1;
    const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2)));
    const angle = Math.acos(cos); // 0 straight, PI sharp reversal
    totalTurn += angle;
    turnsCount++;
    if (angle > 0.72) {
      cornerPoints.push(b);
    }
  }

  const corners = cornerPoints.length;
  const avgTurn = turnsCount > 0 ? totalTurn / turnsCount : 0;
  const straightness = length > 0 ? Math.min(1, endGap / length) : 1;
  // Curvature 0 = straight polygonal, 1 = very smooth curvy
  const cornerPenalty = Math.min(1, corners / 8);
  const curvature = Math.max(
    0.05,
    Math.min(1, (closed ? 0.65 : 0.45) + Math.min(0.4, avgTurn * 0.25) - cornerPenalty * 0.35 - (closed ? 0 : straightness * 0.35))
  );

  // Branch/complexity score from length vs bounding box perimeter
  const perimeterEst = 2 * (width + height);
  const branchScore = Math.max(0, Math.min(1, (length / Math.max(1, perimeterEst) - 0.85) * 0.75));
  const area = closed ? polygonArea(points) : width * height * 0.25;
  const aspect = Math.max(0.2, Math.min(4.0, width / height));

  const yNorm = centerY / Math.max(1, viewportHeight);
  const zone: Zone = yNorm < 0.34 ? 'sky' : yNorm > 0.73 ? 'water' : 'land';
  const sizeClass: 'small' | 'medium' | 'large' =
    diag < 105 ? 'small' : diag > 240 ? 'large' : 'medium';

  return {
    points,
    minX,
    maxX,
    minY,
    maxY,
    width,
    height,
    centerX,
    centerY,
    length,
    area,
    aspect,
    closed,
    corners,
    cornerPoints,
    curvature,
    branchScore,
    zone,
    sizeClass,
  };
}

function hashNumbers(a: number, b: number, c: number): number {
  const n = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = s / 100;
  const lig = l / 100;
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) { r = c; g = x; }
  else if (hue < 120) { r = x; g = c; }
  else if (hue < 180) { g = c; b = x; }
  else if (hue < 240) { g = x; b = c; }
  else if (hue < 300) { r = x; b = c; }
  else { r = c; b = x; }
  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function generateMysteryDNA(
  analysis: StrokeAnalysis,
  overridePrimary?: string
): { dna: MysteryDNA; primary: string } {
  const seed1 = hashNumbers(analysis.length, analysis.centerX, analysis.corners);
  const seed2 = hashNumbers(analysis.aspect, analysis.centerY, analysis.curvature * 100);
  const seed3 = hashNumbers(analysis.area, analysis.branchScore * 100, analysis.points.length);

  const hue = (analysis.length * 0.45 + analysis.curvature * 210) % 360;
  const primary = overridePrimary || hslToHex(hue, 72, 54);
  const secondary = hslToHex(hue + 145, 65, 38);
  const accent = hslToHex(hue + 48, 88, 66);

  // Normalize points centered at (0,0) scaled to unit radius ~50
  const scale = 96 / Math.max(analysis.width, analysis.height, 40);
  const normPoints: Point[] = [];
  const step = Math.max(1, Math.floor(analysis.points.length / 42));
  for (let i = 0; i < analysis.points.length; i += step) {
    const p = analysis.points[i];
    normPoints.push({
      x: (p.x - analysis.centerX) * scale,
      y: (p.y - analysis.centerY) * scale,
    });
  }
  const last = analysis.points[analysis.points.length - 1];
  normPoints.push({
    x: (last.x - analysis.centerX) * scale,
    y: (last.y - analysis.centerY) * scale,
  });

  const hornCount = Math.min(7, analysis.corners);
  const eyeCount = analysis.closed ? 1 + (Math.floor(seed1 * 5) % 5) : 2;
  const mouths: MysteryDNA['mouthStyle'][] = ['smile', 'ooh', 'wavy', 'zig'];
  const mouthStyle = mouths[Math.floor(seed2 * mouths.length) % mouths.length];

  let locomotion: MysteryDNA['locomotion'] = 'bounce';
  if (!analysis.closed) {
    locomotion = analysis.branchScore > 0.38 ? 'spider' : 'ribbon';
  } else if (analysis.branchScore > 0.42 || analysis.corners >= 6) {
    locomotion = 'spider';
  } else if (analysis.aspect > 1.65 || analysis.aspect < 0.55) {
    locomotion = 'slither';
  } else {
    locomotion = 'bounce';
  }

  const speedFactor =
    analysis.sizeClass === 'small' ? 1.55 : analysis.sizeClass === 'large' ? 0.55 : 1.0;

  const prefix = FUNNY_PREFIXES[Math.floor(seed3 * FUNNY_PREFIXES.length) % FUNNY_PREFIXES.length];
  const suffix = hornCount >= 3 ? 'shox' : analysis.closed ? '' : 'ip';
  const name = `${prefix}${suffix && !prefix.toLowerCase().includes(suffix) ? '-' + suffix : ''}`;
  const temperament = TEMPERAMENTS[Math.floor(seed1 * TEMPERAMENTS.length) % TEMPERAMENTS.length];
  const pattern = MYSTERY_PATTERNS[Math.floor(analysis.curvature * 10 + analysis.corners) % MYSTERY_PATTERNS.length];

  return {
    primary,
    dna: {
      name,
      temperament,
      points: normPoints,
      closed: analysis.closed,
      hornCount,
      eyeCount,
      mouthStyle,
      locomotion,
      speedFactor,
      pattern,
      secondary,
      accent,
      width: analysis.width * scale,
      height: analysis.height * scale,
    },
  };
}

function scoreEntity(def: EntityDef, analysis: StrokeAnalysis, recentlyUsed: Set<number>): number {
  let score = 0;

  // Zone match (strong natural signal!)
  if (def.zone === analysis.zone) {
    score += 38;
  } else if (
    (def.zone === 'land' && analysis.zone === 'sky' && def.category === 'birds') ||
    (def.zone === 'sky' && analysis.zone === 'land' && def.category === 'birds')
  ) {
    score += 18;
  }

  // Aspect ratio similarity (log scale)
  const aspectDiff = Math.abs(Math.log(analysis.aspect / Math.max(0.2, def.hint.aspect)));
  score += Math.max(0, 30 - aspectDiff * 24);

  // Corner count similarity
  const cornerDiff = Math.abs(analysis.corners - def.hint.corners);
  score += Math.max(0, 22 - cornerDiff * 4.5);

  // Curvature similarity
  const curveDiff = Math.abs(analysis.curvature - def.hint.curve);
  score += Math.max(0, 18 - curveDiff * 22);

  // Closedness bonus
  if ((def.hint.closed ?? true) === analysis.closed) {
    score += 10;
  }

  // Small organic preference heuristics for super intuitive recognition
  // Round circle in sky => Quyosh / Oy / Sayyora / Bulut
  if (analysis.zone === 'sky' && analysis.closed && analysis.corners <= 1 && Math.abs(analysis.aspect - 1) < 0.35) {
    if ([301, 302, 307, 314].includes(def.id)) score += 26;
  }
  // Sharp star shape in sky => Yulduz / Qor uchquni / Chaqmoq
  if (analysis.zone === 'sky' && analysis.corners >= 5) {
    if ([304, 317, 316, 201, 202].includes(def.id)) score += 22;
  }
  // Open wavy line in water => Ilonbaliq / To‘lqin / Daryo / Delfin
  if (analysis.zone === 'water' && !analysis.closed) {
    if ([332, 336, 337, 110, 186, 143].includes(def.id)) score += 22;
  }
  // Open wavy line in sky => Shamol / Kamalak / Qush
  if (analysis.zone === 'sky' && !analysis.closed) {
    if ([313, 320, 312, 68, 86, 305, 250].includes(def.id)) score += 22;
  }
  // Tall vertical shape on land => Daraxt / Minora / Jirafa / Gul
  if (analysis.zone === 'land' && analysis.aspect < 0.72) {
    if (def.category === 'plants' || [12, 357, 385, 439, 371].includes(def.id)) score += 18;
  }
  // Triangle peak on land => Tog‘ / O‘tov / Piramida / Archa
  if (analysis.zone === 'land' && analysis.closed && analysis.corners >= 2 && analysis.corners <= 4) {
    if ([322, 323, 324, 351, 352, 400, 255, 360].includes(def.id)) score += 12;
  }
  // Wide boxy shape on land => Avtobus / Mashina / Poyezd / Uy
  if (analysis.zone === 'land' && analysis.closed && analysis.aspect > 1.55) {
    if (def.category === 'transport' || def.category === 'mammals' || [351, 360, 363].includes(def.id)) score += 14;
  }
  // Round shape on land => Qo‘y / Panda / Koptok / Non / Olma / Tarvuz / Doira
  if (analysis.zone === 'land' && analysis.closed && analysis.corners <= 2 && Math.abs(analysis.aspect - 1) < 0.35) {
    if ([21, 10, 272, 273, 274, 275, 456, 464, 495, 454].includes(def.id)) score += 14;
  }

  // Encourage rich variety so users discover fresh entities from all 500!
  if (recentlyUsed.has(def.id)) {
    score -= 22;
  }
  // Gentle deterministic jitter based on stroke coordinates so slight shifts unlock all 500
  const jitter = hashNumbers(def.id * 1.31, analysis.centerX * 0.13, analysis.length * 0.07) * 14;
  score += jitter;

  return score;
}

export function recognizeStroke(
  analysis: StrokeAnalysis,
  recentlyUsed: Set<number>,
  overrideColor?: string
): RecognitionCandidate[] {
  const scored = CATALOG.map((def) => ({
    def,
    score: scoreEntity(def, analysis, recentlyUsed),
  }));

  scored.sort((a, b) => b.score - a.score);

  // Pick top 3 with distinct categories when possible so choices feel delightful
  const picked: { def: EntityDef; score: number }[] = [];
  const usedForms = new Set<string>();
  for (const item of scored) {
    if (picked.length === 0) {
      picked.push(item);
      usedForms.add(item.def.category);
    } else if (picked.length < 3) {
      if (!usedForms.has(item.def.category) || picked.length === 2) {
        if (!picked.some((p) => p.def.id === item.def.id)) {
          picked.push(item);
          usedForms.add(item.def.category);
        }
      }
    } else {
      break;
    }
  }

  const mysteryBuilt = generateMysteryDNA(analysis, overrideColor);

  // If the stroke is very scribbly/branched/unusual, put the mystery creature in the top 3!
  const isUnusual = analysis.branchScore > 0.52 || analysis.corners >= 9 || !analysis.closed && analysis.length > 260;

  const candidates: RecognitionCandidate[] = picked.map((p) => ({
    id: p.def.id,
    name: p.def.name,
    def: p.def,
    score: p.score,
    primary: overrideColor || p.def.primary,
    secondary: p.def.secondary,
    accent: p.def.accent,
  }));

  const mysteryCandidate: RecognitionCandidate = {
    id: 0,
    name: mysteryBuilt.dna.name,
    mystery: mysteryBuilt.dna,
    score: 99,
    primary: mysteryBuilt.primary,
    secondary: mysteryBuilt.dna.secondary,
    accent: mysteryBuilt.dna.accent,
  };

  if (isUnusual) {
    return [mysteryCandidate, candidates[0], candidates[1]].filter(Boolean);
  }
  return [candidates[0], candidates[1], mysteryCandidate].filter(Boolean);
}
