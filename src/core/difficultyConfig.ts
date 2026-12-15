/**
 * Single tunable difficulty configuration for Jelly Slip.
 * Tweak any curve parameter here without touching generator or game logic.
 */
export const DIFFICULTY_CURVE_CONFIG = {
  gridSteps: [
    { maxLevel: 5, gridW: 6, gridH: 6 },
    { maxLevel: 10, gridW: 6, gridH: 8 },
    { maxLevel: 18, gridW: 8, gridH: 8 },
    { maxLevel: 26, gridW: 8, gridH: 10 },
    { maxLevel: 36, gridW: 10, gridH: 10 },
    { maxLevel: 46, gridW: 10, gridH: 12 },
    { maxLevel: 58, gridW: 12, gridH: 12 },
    { maxLevel: 70, gridW: 12, gridH: 14 },
    { maxLevel: 84, gridW: 14, gridH: 14 },
    { maxLevel: 96, gridW: 14, gridH: 16 },
    { maxLevel: Infinity, gridW: 16, gridH: 16 },
  ],
  sawtooth: {
    breatherEvery: 5,
    breatherFactor: 0.7,
  },
  density: {
    start: 0.28,
    capAtL100: 0.74,
    postCapPerLevel: 0.0015,
    max: 0.84,
  },
  longCreatureRatio: {
    start: 0.78,
    atCap: 0.9,
    max: 0.93,
  },
  chainDepth: {
    start: 2,
    perLevel: 0.12,
    max: 14,
  },
  minInitiallyFree: {
    early: 3,
    mid: 3,
    hard: 2,
  },
  scoreBandTolerance: 0.28,
  adaptive: {
    enabled: true,
    windowSize: 3,
    maxNudge: 0.15,
    fastSecPerCreature: 1.5,
    slowSecPerCreature: 4.0,
    highBlockedRate: 0.3,
  },
} as const;

export interface DifficultyConfig {
  levelNumber: number;
  isBreather: boolean;
  gridW: number;
  gridH: number;
  creatureCount: number;
  densityTarget: number;
  longCreatureRatio: number;
  maxChainDepth: number;
  minInitiallyFree: number;
  targetScore: number;
  scoreBandMin: number;
  scoreBandMax: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeBaseCurve(levelNumber: number, adaptiveMultiplier: number) {
  const cfg = DIFFICULTY_CURVE_CONFIG;
  const lv = Math.max(1, levelNumber);

  const step = cfg.gridSteps.find((s) => lv <= s.maxLevel) ?? cfg.gridSteps[cfg.gridSteps.length - 1];
  const { gridW, gridH } = step;

  const t100 = clamp((lv - 1) / 99, 0, 1);
  let densityTarget =
    lv <= 100
      ? cfg.density.start + t100 * (cfg.density.capAtL100 - cfg.density.start)
      : cfg.density.capAtL100 + (lv - 100) * cfg.density.postCapPerLevel;
  densityTarget = clamp(densityTarget * adaptiveMultiplier, 0.22, cfg.density.max);

  const longCreatureRatio = clamp(
    cfg.longCreatureRatio.start + t100 * (cfg.longCreatureRatio.atCap - cfg.longCreatureRatio.start),
    0.7,
    cfg.longCreatureRatio.max,
  );

  const maxChainDepth = clamp(
    Math.round((cfg.chainDepth.start + (lv - 1) * cfg.chainDepth.perLevel) * adaptiveMultiplier),
    2,
    cfg.chainDepth.max,
  );

  const minInitiallyFree =
    lv <= 15
      ? cfg.minInitiallyFree.early
      : lv <= 45
        ? cfg.minInitiallyFree.mid
        : cfg.minInitiallyFree.hard;

  // Estimate average cells per creature from longCreatureRatio (1x1=1 cell, long~2.35 cells)
  const avgCells = 1 * (1 - longCreatureRatio) + 2.35 * longCreatureRatio;
  const creatureCount = Math.max(3, Math.round((gridW * gridH * densityTarget) / avgCells));

  const estAvgDepth = clamp(maxChainDepth * 0.52, 1.5, maxChainDepth);
  const targetScore =
    densityTarget * 45 +
    estAvgDepth * 14 +
    maxChainDepth * 6 +
    12 / Math.max(1, minInitiallyFree);

  return {
    gridW,
    gridH,
    creatureCount,
    densityTarget,
    longCreatureRatio,
    maxChainDepth,
    minInitiallyFree,
    targetScore,
  };
}

export function getDifficultyConfig(levelNumber: number, adaptiveMultiplier = 1): DifficultyConfig {
  const cfg = DIFFICULTY_CURVE_CONFIG;
  const lv = Math.max(1, Math.floor(levelNumber));
  const clampedMult = clamp(
    adaptiveMultiplier,
    1 - cfg.adaptive.maxNudge,
    1 + cfg.adaptive.maxNudge,
  );

  const isBreather = lv > 1 && lv % cfg.sawtooth.breatherEvery === 0;
  const base = computeBaseCurve(lv, clampedMult);

  if (!isBreather) {
    const tol = cfg.scoreBandTolerance;
    return {
      levelNumber: lv,
      isBreather: false,
      ...base,
      scoreBandMin: base.targetScore * (1 - tol),
      scoreBandMax: base.targetScore * (1 + tol),
    };
  }

  // Sawtooth breather: ~70% of the previous level's difficulty
  const prev = computeBaseCurve(lv - 1, clampedMult);
  const f = cfg.sawtooth.breatherFactor;
  const densityTarget = clamp(prev.densityTarget * f, 0.2, cfg.density.max);
  const creatureCount = Math.max(3, Math.round(prev.creatureCount * f));
  const maxChainDepth = Math.max(2, Math.round(prev.maxChainDepth * f));
  const minInitiallyFree = prev.minInitiallyFree + 1;
  const targetScore = prev.targetScore * f;
  const tol = cfg.scoreBandTolerance + 0.05;

  return {
    levelNumber: lv,
    isBreather: true,
    gridW: base.gridW,
    gridH: base.gridH,
    creatureCount,
    densityTarget,
    longCreatureRatio: base.longCreatureRatio,
    maxChainDepth,
    minInitiallyFree,
    targetScore,
    scoreBandMin: targetScore * (1 - tol),
    scoreBandMax: targetScore * (1 + tol),
  };
}
