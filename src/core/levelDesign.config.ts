import { ShapeKind } from './shapes';

export type TierId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export interface TierSpec {
  id: TierId;
  startLevel: number;
  endLevel: number; // Infinity for G
  gridW: number;
  gridH: number;
  densityStart: number;
  densityEnd: number;
  oneCellStart: number;
  oneCellEnd: number;
  freeShareStart: number;
  freeShareEnd: number;
  chainDepthStart: number;
  chainDepthEnd: number;
  minDistinctShapes: number;
  unlockedShapes: readonly ShapeKind[];
}

export interface SizeMix {
  1: number;
  2: number;
  3: number;
  4: number;
  5: number;
  6: number;
}

const TIER_A_SHAPES: readonly ShapeKind[] = ['Dot', 'Domino', 'I3', 'L3', 'O'];
const TIER_B_SHAPES: readonly ShapeKind[] = [...TIER_A_SHAPES, 'I4', 'L4', 'T4'];
const TIER_C_SHAPES: readonly ShapeKind[] = [...TIER_B_SHAPES, 'S4', 'I5', 'L5', 'P5'];
const TIER_D_SHAPES: readonly ShapeKind[] = [...TIER_C_SHAPES, 'U5', 'Plus5', 'W5', 'V5', 'R6'];
const ALL_UNLOCKED: readonly ShapeKind[] = [...TIER_D_SHAPES, 'L6', 'S6', 'T6'];

export const LEVEL_DESIGN_CONFIG = {
  tiers: [
    {
      id: 'A',
      startLevel: 1,
      endLevel: 10,
      gridW: 8,
      gridH: 8,
      densityStart: 0.38,
      densityEnd: 0.46,
      oneCellStart: 0.15,
      oneCellEnd: 0.14,
      freeShareStart: 0.70,
      freeShareEnd: 0.60,
      chainDepthStart: 1,
      chainDepthEnd: 2,
      minDistinctShapes: 3,
      unlockedShapes: TIER_A_SHAPES,
    },
    {
      id: 'B',
      startLevel: 11,
      endLevel: 20,
      gridW: 8,
      gridH: 8,
      densityStart: 0.46,
      densityEnd: 0.54,
      oneCellStart: 0.14,
      oneCellEnd: 0.12,
      freeShareStart: 0.60,
      freeShareEnd: 0.48,
      chainDepthStart: 2,
      chainDepthEnd: 4,
      minDistinctShapes: 4,
      unlockedShapes: TIER_B_SHAPES,
    },
    {
      id: 'C',
      startLevel: 21,
      endLevel: 44,
      gridW: 10,
      gridH: 10,
      densityStart: 0.48,
      densityEnd: 0.60,
      oneCellStart: 0.12,
      oneCellEnd: 0.08,
      freeShareStart: 0.50,
      freeShareEnd: 0.38,
      chainDepthStart: 3,
      chainDepthEnd: 6,
      minDistinctShapes: 6,
      unlockedShapes: TIER_C_SHAPES,
    },
    {
      id: 'D',
      startLevel: 45,
      endLevel: 89,
      gridW: 12,
      gridH: 12,
      densityStart: 0.54,
      densityEnd: 0.66,
      oneCellStart: 0.08,
      oneCellEnd: 0.05,
      freeShareStart: 0.40,
      freeShareEnd: 0.28,
      chainDepthStart: 5,
      chainDepthEnd: 9,
      minDistinctShapes: 8,
      unlockedShapes: TIER_D_SHAPES,
    },
    {
      id: 'E',
      startLevel: 90,
      endLevel: 179,
      gridW: 14,
      gridH: 14,
      densityStart: 0.58,
      densityEnd: 0.70,
      oneCellStart: 0.05,
      oneCellEnd: 0.03,
      freeShareStart: 0.30,
      freeShareEnd: 0.18,
      chainDepthStart: 8,
      chainDepthEnd: 13,
      minDistinctShapes: 10,
      unlockedShapes: ALL_UNLOCKED,
    },
    {
      id: 'F',
      startLevel: 180,
      endLevel: 299,
      gridW: 16,
      gridH: 16,
      densityStart: 0.62,
      densityEnd: 0.74,
      oneCellStart: 0.03,
      oneCellEnd: 0.02,
      freeShareStart: 0.20,
      freeShareEnd: 0.12,
      chainDepthStart: 12,
      chainDepthEnd: 20,
      minDistinctShapes: 10,
      unlockedShapes: ALL_UNLOCKED,
    },
    {
      id: 'G',
      startLevel: 300,
      endLevel: Infinity,
      gridW: 16,
      gridH: 16,
      densityStart: 0.74,
      densityEnd: 0.78,
      oneCellStart: 0.02,
      oneCellEnd: 0.02,
      freeShareStart: 0.12,
      freeShareEnd: 0.08,
      chainDepthStart: 20,
      chainDepthEnd: 28,
      minDistinctShapes: 10,
      unlockedShapes: ALL_UNLOCKED,
    },
  ] as readonly TierSpec[],

  sizeMixAnchors: [
    { level: 1, mix: { 1: 15, 2: 35, 3: 35, 4: 15, 5: 0, 6: 0 } },
    { level: 20, mix: { 1: 12, 2: 28, 3: 32, 4: 22, 5: 6, 6: 0 } },
    { level: 44, mix: { 1: 8, 2: 22, 3: 30, 4: 28, 5: 10, 6: 2 } },
    { level: 89, mix: { 1: 5, 2: 20, 3: 30, 4: 28, 5: 12, 6: 5 } },
    { level: 179, mix: { 1: 3, 2: 16, 3: 30, 4: 30, 5: 14, 6: 7 } },
    { level: 299, mix: { 1: 2, 2: 12, 3: 28, 4: 30, 5: 18, 6: 10 } },
  ] as readonly { level: number; mix: SizeMix }[],

  rhythm: {
    breatherEvery: 5,
    breatherMultiplier: 0.88,
    milestoneEvery: 25,
    milestoneMultiplier: 1.08,
    milestoneRewardMultiplier: 2,
  },

  constraints: {
    minInitiallyFree: 2,
    maxChainDepthRatio: 0.45,
    maxSingleShapeShare: 0.35,
    maxSingleGazeShare: 0.40,
    scoreTolerance: 6,
    level90SingleCellCap: 0.05,
    tierGAsymptoticHalfLife: 220,
  },

  scoreFormula: {
    wFree: 0.35,
    wChain: 0.30,
    chainNorm: 28,
    wDensity: 0.20,
    densityBase: 0.35,
    densitySpan: 0.43,
    wCount: 0.15,
    countNorm: 55,
  },

  adaptive: {
    enabled: false,
    windowSize: 3,
    maxNudge: 0.10,
    fastSecPerCreature: 1.5,
    slowSecPerCreature: 4.0,
    highBlockedRate: 0.30,
  },
} as const;

export interface LevelTarget {
  levelNumber: number;
  tier: TierSpec;
  isBreather: boolean;
  isMilestone: boolean;
  gridW: number;
  gridH: number;
  densityTarget: number;
  singleCellCap: number;
  freeShareTarget: number;
  chainDepthTarget: number;
  jellyCount: number;
  avgSizeTarget: number;
  sizeMix: SizeMix;
  minDistinctShapes: number;
  unlockedShapes: readonly ShapeKind[];
  targetScore: number;
  scoreTolerance: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

export function computeDifficultyScore(
  freeShare: number,
  chainDepth: number,
  density: number,
  jellyCount: number,
): number {
  const f = LEVEL_DESIGN_CONFIG.scoreFormula;
  const freeTerm = f.wFree * clamp(1 - freeShare, 0, 1);
  const chainTerm = f.wChain * Math.min(1, chainDepth / f.chainNorm);
  const densityTerm = f.wDensity * clamp((density - f.densityBase) / f.densitySpan, 0, 1);
  const countTerm = f.wCount * Math.min(1, jellyCount / f.countNorm);
  return 100 * (freeTerm + chainTerm + densityTerm + countTerm);
}

function getTierForLevel(levelNumber: number): TierSpec {
  for (const tier of LEVEL_DESIGN_CONFIG.tiers) {
    if (levelNumber <= tier.endLevel) return tier;
  }
  return LEVEL_DESIGN_CONFIG.tiers[LEVEL_DESIGN_CONFIG.tiers.length - 1];
}

function interpolateSizeMix(levelNumber: number, unlocked: readonly ShapeKind[]): SizeMix {
  const anchors = LEVEL_DESIGN_CONFIG.sizeMixAnchors;
  let raw: SizeMix;

  if (levelNumber <= anchors[0].level) {
    raw = { ...anchors[0].mix };
  } else if (levelNumber >= anchors[anchors.length - 1].level) {
    raw = { ...anchors[anchors.length - 1].mix };
  } else {
    let a = anchors[0];
    let b = anchors[1];
    for (let i = 0; i < anchors.length - 1; i++) {
      if (levelNumber >= anchors[i].level && levelNumber <= anchors[i + 1].level) {
        a = anchors[i];
        b = anchors[i + 1];
        break;
      }
    }
    const t = (levelNumber - a.level) / Math.max(1, b.level - a.level);
    raw = {
      1: lerp(a.mix[1], b.mix[1], t),
      2: lerp(a.mix[2], b.mix[2], t),
      3: lerp(a.mix[3], b.mix[3], t),
      4: lerp(a.mix[4], b.mix[4], t),
      5: lerp(a.mix[5], b.mix[5], t),
      6: lerp(a.mix[6], b.mix[6], t),
    };
  }

  // Zero out any cell-count bucket that has no unlocked shapes in this tier,
  // redistributing its weight to the largest unlocked bucket so the sum stays 100.
  const hasSize = new Set<number>();
  for (const k of unlocked) {
    if (k === 'Dot') hasSize.add(1);
    else if (k === 'Domino') hasSize.add(2);
    else if (k === 'I3' || k === 'L3') hasSize.add(3);
    else if (k === 'I4' || k === 'O' || k === 'L4' || k === 'T4' || k === 'S4') hasSize.add(4);
    else if (
      k === 'I5' ||
      k === 'L5' ||
      k === 'P5' ||
      k === 'U5' ||
      k === 'Plus5' ||
      k === 'W5' ||
      k === 'V5'
    ) {
      hasSize.add(5);
    } else {
      hasSize.add(6);
    }
  }

  let maxUnlockedSize = 4;
  for (const s of [6, 5, 4, 3, 2, 1]) {
    if (hasSize.has(s)) {
      maxUnlockedSize = s;
      break;
    }
  }

  let extra = 0;
  for (const s of [1, 2, 3, 4, 5, 6] as const) {
    if (!hasSize.has(s)) {
      extra += raw[s];
      raw[s] = 0;
    }
  }
  raw[maxUnlockedSize as keyof SizeMix] += extra;
  return raw;
}

function avgSizeFromMix(mix: SizeMix): number {
  const sum = mix[1] + mix[2] + mix[3] + mix[4] + mix[5] + mix[6];
  if (sum <= 0) return 3;
  return (
    (mix[1] * 1 + mix[2] * 2 + mix[3] * 3 + mix[4] * 4 + mix[5] * 5 + mix[6] * 6) /
    sum
  );
}

export function getLevelTarget(levelNumber: number, adaptiveMultiplier = 1): LevelTarget {
  const cfg = LEVEL_DESIGN_CONFIG;
  const lv = Math.max(1, Math.floor(levelNumber));
  const tier = getTierForLevel(lv);

  let t: number;
  if (Number.isFinite(tier.endLevel)) {
    const span = Math.max(1, tier.endLevel - tier.startLevel);
    t = (lv - tier.startLevel) / span;
  } else {
    // Tier G (300+): smooth asymptotic climb toward cap
    const delta = lv - tier.startLevel;
    t = 1 - Math.exp(-delta / cfg.constraints.tierGAsymptoticHalfLife);
  }

  const densityTarget = lerp(tier.densityStart, tier.densityEnd, t);
  let singleCellCap = lerp(tier.oneCellStart, tier.oneCellEnd, t);
  if (lv >= 90) {
    singleCellCap = Math.min(singleCellCap, cfg.constraints.level90SingleCellCap);
  }
  const freeShareTarget = lerp(tier.freeShareStart, tier.freeShareEnd, t);
  const chainDepthTarget = Math.round(lerp(tier.chainDepthStart, tier.chainDepthEnd, t));

  const sizeMix = interpolateSizeMix(lv, tier.unlockedShapes);
  const avgSizeTarget = avgSizeFromMix(sizeMix);

  let jellyCount = Math.max(
    4,
    Math.round((tier.gridW * tier.gridH * densityTarget) / avgSizeTarget),
  );

  // Enforce non-decreasing jellyCount across tier boundaries
  if (lv > tier.startLevel && tier.startLevel > 1) {
    // Nothing special needed inside tier since density climbs
  } else if (tier.startLevel > 1) {
    const prevTier = getTierForLevel(tier.startLevel - 1);
    const prevMix = interpolateSizeMix(tier.startLevel - 1, prevTier.unlockedShapes);
    const prevAvg = avgSizeFromMix(prevMix);
    const prevEndCount = Math.round(
      (prevTier.gridW * prevTier.gridH * prevTier.densityEnd) / prevAvg,
    );
    jellyCount = Math.max(jellyCount, prevEndCount);
  }

  const clampedChain = Math.min(
    chainDepthTarget,
    Math.max(1, Math.floor(jellyCount * cfg.constraints.maxChainDepthRatio)),
  );

  const isMilestone = lv % cfg.rhythm.milestoneEvery === 0;
  const isBreather = !isMilestone && lv % cfg.rhythm.breatherEvery === 0;

  let baseScore = computeDifficultyScore(
    freeShareTarget,
    clampedChain,
    densityTarget,
    jellyCount,
  );

  const clampedAdaptive = clamp(
    adaptiveMultiplier,
    1 - cfg.adaptive.maxNudge,
    1 + cfg.adaptive.maxNudge,
  );
  baseScore *= clampedAdaptive;

  if (isMilestone) {
    baseScore *= cfg.rhythm.milestoneMultiplier;
  } else if (isBreather) {
    baseScore *= cfg.rhythm.breatherMultiplier;
  }

  return {
    levelNumber: lv,
    tier,
    isBreather,
    isMilestone,
    gridW: tier.gridW,
    gridH: tier.gridH,
    densityTarget,
    singleCellCap,
    freeShareTarget: isBreather
      ? Math.min(0.85, freeShareTarget * 1.12)
      : freeShareTarget,
    chainDepthTarget: isBreather
      ? Math.max(1, Math.round(clampedChain * 0.85))
      : clampedChain,
    jellyCount,
    avgSizeTarget,
    sizeMix,
    minDistinctShapes: tier.minDistinctShapes,
    unlockedShapes: tier.unlockedShapes,
    targetScore: clamp(baseScore, 10, 99),
    scoreTolerance: cfg.constraints.scoreTolerance,
  };
}
