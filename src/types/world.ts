export type Zone = 'sky' | 'land' | 'water';

export type CategoryId =
  | 'mammals'
  | 'birds'
  | 'aquatic'
  | 'insects_reptiles'
  | 'mythical'
  | 'plants'
  | 'sky_nature'
  | 'buildings'
  | 'transport'
  | 'objects';

export type PatternType =
  | 'solid'
  | 'stripes'
  | 'spots'
  | 'rosettes'
  | 'rings'
  | 'scales'
  | 'tufts'
  | 'checker'
  | 'swirl'
  | 'gradient'
  | 'speckle'
  | 'zigzag'
  | 'bands'
  | 'floral'
  | 'crystal'
  | 'brick'
  | 'wood'
  | 'suzani'
  | 'glow'
  | 'marble';

export type GaitType =
  | 'prowl'
  | 'leap'
  | 'gallop'
  | 'waddle'
  | 'slither'
  | 'hop'
  | 'soar'
  | 'hover'
  | 'dive'
  | 'swim'
  | 'undulate'
  | 'pulse'
  | 'crawl'
  | 'drift'
  | 'sway'
  | 'roll'
  | 'drive'
  | 'fly'
  | 'bob'
  | 'float'
  | 'still'
  | 'spin'
  | 'walk';

export type SoundKind =
  | 'roar'
  | 'howl'
  | 'growl'
  | 'bark'
  | 'meow'
  | 'squeak'
  | 'trumpet'
  | 'neigh'
  | 'bray'
  | 'moo'
  | 'baa'
  | 'chirp'
  | 'hoot'
  | 'crow'
  | 'caw'
  | 'squawk'
  | 'whistle'
  | 'quack'
  | 'trill'
  | 'splash'
  | 'whale'
  | 'bubble'
  | 'sonar'
  | 'buzz'
  | 'croak'
  | 'hiss'
  | 'magic'
  | 'chime'
  | 'thunder'
  | 'wind'
  | 'rustle'
  | 'bell'
  | 'engine'
  | 'horn'
  | 'train'
  | 'rocket'
  | 'music'
  | 'drum'
  | 'pop'
  | 'mystery';

export interface EntityDef {
  id: number;
  name: string;
  category: CategoryId;
  zone: Zone;
  primary: string;
  secondary: string;
  accent: string;
  pattern: PatternType;
  gait: GaitType;
  sound: SoundKind;
  behavior: string;
  /** Preferred shape metrics for matching user stroke */
  hint: {
    closed?: boolean;
    /** ideal width / height ratio (1 = square/round, >1 = wide, <1 = tall) */
    aspect: number;
    /** ideal corner count (0 = round, 3-4 = angular/boxy, 5+ = jagged/star) */
    corners: number;
    /** 0 = straight, 1 = very curvy */
    curve: number;
  };
  /** Visual scale multiplier relative to base size */
  scale?: number;
  /** Anatomy / subtype keyword for distinct procedural rendering */
  form: string;
}

export interface Point {
  x: number;
  y: number;
}

export interface StrokeAnalysis {
  points: Point[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  length: number;
  area: number;
  aspect: number;
  closed: boolean;
  corners: number;
  cornerPoints: Point[];
  curvature: number;
  branchScore: number;
  zone: Zone;
  sizeClass: 'small' | 'medium' | 'large';
}

export type MysteryTemperament = 'qiziquvchan' | 'uyatchan' | 'ochko‘z' | 'uyquchi';

export interface MysteryDNA {
  name: string;
  temperament: MysteryTemperament;
  points: Point[]; // normalized relative to center
  closed: boolean;
  hornCount: number;
  eyeCount: number;
  mouthStyle: 'smile' | 'ooh' | 'wavy' | 'zig';
  locomotion: 'slither' | 'bounce' | 'spider' | 'ribbon';
  speedFactor: number;
  pattern: PatternType;
  secondary: string;
  accent: string;
  width: number;
  height: number;
}

export type EyeStyle = 'round' | 'happy' | 'fierce' | 'sleepy' | 'star' | 'glasses';
export type MouthStyle = 'smile' | 'open' | 'teeth' | 'ooh' | 'beak' | 'serious';

export interface SurfacePaintMark {
  theta: number; // azimuth around object (-PI..PI)
  ny: number; // vertical fraction (0..1)
  color: string;
  size: number;
}

export interface FaceConfig {
  eyeStyle: EyeStyle;
  eyeCount: number; // 1..5
  eyeColor: string;
  mouthStyle: MouthStyle;
  mouthColor: string;
  blush?: boolean;
}

export interface WorldEntity {
  uid: string;
  /** 1..500 for catalog entities, 0 for custom mystery creature */
  defId: number;
  name: string;
  category: CategoryId | 'mystery';
  zone: Zone;
  x: number; // world X coordinate
  y: number; // normalized or world Y coordinate (0..1 of viewport height)
  z3?: number; // 3D world Z coordinate
  size: number; // rendered visual scale in px
  vx: number;
  facing: 1 | -1;
  primary: string;
  secondary: string;
  accent: string;
  pattern: PatternType;
  gait: GaitType;
  sound: SoundKind;
  behavior: string;
  form: string;
  phase: number;
  birthTime: number; // ms timestamp for paint-bloom animation
  paintOriginX: number;
  paintOriginY: number;
  isGuest?: boolean;
  speech?: { text: string; until: number };
  mystery?: MysteryDNA;
  customStroke?: Point[]; // original drawn stroke normalized
  face?: FaceConfig;
  surfaceMarks?: SurfacePaintMark[];
}

export type EventGroupId = 'weather' | 'life' | 'nature' | 'city' | 'magic';

export type EventEffect =
  | 'dawn'
  | 'dew'
  | 'noon'
  | 'dusk'
  | 'night'
  | 'stars'
  | 'shooting_star'
  | 'lunar_eclipse'
  | 'solar_eclipse'
  | 'comet'
  | 'aurora'
  | 'rainbow'
  | 'double_rainbow'
  | 'rain'
  | 'heavy_rain'
  | 'thunder'
  | 'snow'
  | 'storm'
  | 'hail'
  | 'fog'
  | 'wind'
  | 'tornado'
  | 'sandstorm'
  | 'spring'
  | 'summer'
  | 'autumn'
  | 'winter'
  | 'thaw'
  | 'meteor_shower'
  | 'moon_sea'
  | 'fireworks'
  | 'petals'
  | 'music_notes'
  | 'hearts'
  | 'glow_all'
  | 'color_drain'
  | 'anti_gravity'
  | 'shrink_all'
  | 'star_name'
  | 'sky_fish'
  | 'lanterns'
  | 'portal'
  | 'bubbles'
  | 'sparkle_burst'
  | 'celebration';

export interface EventDef {
  id: number;
  title: string;
  group: EventGroupId;
  /** Entity IDs that participate; if absent, one or more enter as guests */
  requiredIds: number[];
  effect: EventEffect;
  caption: string;
  durationMs: number;
}

export interface ActiveEvent {
  def: EventDef;
  startedAt: number;
  endsAt: number;
}

export interface RecognitionCandidate {
  id: number; // 0 for mystery
  name: string;
  def?: EntityDef;
  mystery?: MysteryDNA;
  score: number;
  primary: string;
  secondary: string;
  accent: string;
}

export interface PendingStroke {
  analysis: StrokeAnalysis;
  rawPoints: Point[];
  startedAt: number;
  phase: 'glowing' | 'choosing';
  candidates: RecognitionCandidate[];
  choiceStartedAt: number;
  selectedIndex: number;
  colorOverride?: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'circle' | 'spark' | 'petal' | 'leaf' | 'snow' | 'rain' | 'note' | 'heart' | 'ring' | 'drop' | 'letter';
  char?: string;
  rotation?: number;
  vr?: number;
}

export type ToolMode = 'draw' | 'pan' | 'erase' | 'recolor';

export interface SavedWorldData {
  version: number;
  entities: WorldEntity[];
  discoveredIds: number[];
  triggeredEventIds: number[];
  userName: string;
  cameraX: number;
  lastSavedAt: number;
}
