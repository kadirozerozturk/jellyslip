import { ShapeKind } from './shapes';

export type { ShapeKind };

export type Dir = 'up' | 'down' | 'left' | 'right';

export type JellyColor = 'mint' | 'peach' | 'lavender' | 'sky' | 'lemon' | 'coral';

export interface Cell {
  x: number;
  y: number;
}

export interface Creature {
  id: string;
  cells: Cell[];
  dir: Dir;
  color: JellyColor;
  kind: ShapeKind;
}

export interface LevelMetrics {
  jellyCount: number;
  density: number;
  singleCellShare: number;
  distinctShapes: number;
  avgSize: number;
  initiallyFree: number;
  freeShare: number;
  chainDepth: number;
  difficultyScore: number;
}

export interface Level {
  id: string;
  gridW: number;
  gridH: number;
  creatures: Creature[];
  solution?: string[];
  seed?: number;
  isBreather?: boolean;
  isMilestone?: boolean;
  targetScore?: number;
  metrics?: LevelMetrics;
}

export const DIR_VEC: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const ALL_DIRS: readonly Dir[] = ['up', 'down', 'left', 'right'];

export const ALL_COLORS: readonly JellyColor[] = [
  'mint',
  'peach',
  'lavender',
  'sky',
  'lemon',
  'coral',
];
