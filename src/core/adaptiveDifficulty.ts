import { LEVEL_DESIGN_CONFIG } from './levelDesign.config';

export interface LevelPerformanceRecord {
  level: number;
  blockedTaps: number;
  creatureCount: number;
  durationSec: number;
}

/**
 * Optional adaptive difficulty (disabled by default in LEVEL_DESIGN_CONFIG.adaptive.enabled).
 * Nudges the target score by at most +/-10% based on the last 3 completed levels.
 */
export function computeAdaptiveMultiplier(history: readonly LevelPerformanceRecord[]): number {
  const cfg = LEVEL_DESIGN_CONFIG.adaptive;
  if (!cfg.enabled || history.length === 0) return 1;

  const recent = history.slice(-cfg.windowSize);
  let totalBlocked = 0;
  let totalCreatures = 0;
  let totalDuration = 0;

  for (const run of recent) {
    totalBlocked += run.blockedTaps;
    totalCreatures += Math.max(1, run.creatureCount);
    totalDuration += Math.max(0.5, run.durationSec);
  }

  const blockedRate = totalBlocked / totalCreatures;
  const secPerCreature = totalDuration / totalCreatures;

  let nudge = 0;

  if (blockedRate === 0 && secPerCreature <= cfg.fastSecPerCreature) {
    nudge += cfg.maxNudge;
  } else if (blockedRate <= 0.08 && secPerCreature <= cfg.fastSecPerCreature * 1.4) {
    nudge += cfg.maxNudge * 0.5;
  }

  if (blockedRate >= cfg.highBlockedRate || secPerCreature >= cfg.slowSecPerCreature) {
    nudge -= cfg.maxNudge;
  } else if (blockedRate >= cfg.highBlockedRate * 0.6) {
    nudge -= cfg.maxNudge * 0.5;
  }

  return Math.max(1 - cfg.maxNudge, Math.min(1 + cfg.maxNudge, 1 + nudge));
}
