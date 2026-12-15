import { describe, expect, it } from 'vitest';
import { computeAdaptiveMultiplier } from '../src/core/adaptiveDifficulty';
import { getDifficultyConfig } from '../src/core/difficultyConfig';
import { GameState } from '../src/core/gameState';
import { generateLevel } from '../src/core/generator';
import { canExit } from '../src/core/grid';
import { SeededRng } from '../src/core/rng';
import { validateLevel } from '../src/core/solver';
import { getLevel } from '../src/levels/levelProvider';

describe('infinite procedural level generator & difficulty curve', () => {
  it('produces identical levels deterministically from level number', () => {
    const a = getLevel(25);
    const b = getLevel(25);
    expect(a).toEqual(b);

    const c = generateLevel(25, 999999);
    expect(a).not.toEqual(c);
  });

  it('scales grid from 6x6 through non-square transitions up to 16x16 cap with sawtooth breathers', () => {
    expect(getDifficultyConfig(1)).toMatchObject({ gridW: 6, gridH: 6, isBreather: false });
    expect(getDifficultyConfig(8)).toMatchObject({ gridW: 6, gridH: 8, isBreather: false });
    expect(getDifficultyConfig(15)).toMatchObject({ gridW: 8, gridH: 8, isBreather: true });
    expect(getDifficultyConfig(40)).toMatchObject({ gridW: 10, gridH: 12, isBreather: true });
    expect(getDifficultyConfig(100)).toMatchObject({ gridW: 16, gridH: 16, isBreather: true });
    expect(getDifficultyConfig(150)).toMatchObject({ gridW: 16, gridH: 16, isBreather: true });

    // Sawtooth breather at L5 is ~70% of L4's target difficulty
    const l4 = getDifficultyConfig(4);
    const l5 = getDifficultyConfig(5);
    expect(l5.isBreather).toBe(true);
    expect(l5.targetScore).toBeCloseTo(l4.targetScore * 0.7, 1);

    // Post-cap difficulty keeps rising via density/targetScore
    const l101 = getDifficultyConfig(101);
    const l141 = getDifficultyConfig(141);
    expect(l101.gridW).toBe(16);
    expect(l141.gridW).toBe(16);
    expect(l141.densityTarget).toBeGreaterThan(l101.densityTarget);
  });

  it('starts easy with fewer jellies and keeps 1x1 jelly share low', () => {
    for (let lv = 1; lv <= 5; lv++) {
      const level = getLevel(lv);
      expect(level.creatures.length, `Level ${lv} should not be crowded`).toBeLessThanOrEqual(8);
    }

    let total = 0;
    let ones = 0;
    for (let lv = 1; lv <= 30; lv++) {
      const level = getLevel(lv);
      for (const c of level.creatures) {
        total++;
        if (c.kind === '1x1') ones++;
      }
    }
    expect(ones / total).toBeLessThan(0.35);
  });

  it('is deadlock-free: tapping any random currently free creature always completes the level', () => {
    const rng = new SeededRng(777);
    const sampleLevels = [1, 5, 10, 18, 28, 40, 60, 85, 110];
    for (const lv of sampleLevels) {
      for (let trial = 0; trial < 5; trial++) {
        const level = generateLevel(lv, lv * 1009 + trial * 37);
        const state = new GameState(level);
        while (!state.isWon()) {
          const free = state.remaining.filter((c) =>
            canExit(c, state.remaining, level.gridW, level.gridH),
          );
          expect(free.length, `Deadlock at L${lv} trial ${trial}`).toBeGreaterThan(0);
          const pick = rng.pick(free);
          const res = state.tap(pick.id);
          expect(res.type).toBe('exit');
        }
        expect(state.isWon()).toBe(true);
      }
    }
  });

  it('adaptive difficulty nudges within +/-15% based on recent 3 runs', () => {
    const fastClean = computeAdaptiveMultiplier([
      { level: 1, blockedTaps: 0, creatureCount: 15, durationSec: 12 },
      { level: 2, blockedTaps: 0, creatureCount: 16, durationSec: 15 },
      { level: 3, blockedTaps: 0, creatureCount: 18, durationSec: 18 },
    ]);
    expect(fastClean).toBeCloseTo(1.15, 5);

    const struggling = computeAdaptiveMultiplier([
      { level: 1, blockedTaps: 8, creatureCount: 15, durationSec: 70 },
      { level: 2, blockedTaps: 7, creatureCount: 16, durationSec: 80 },
      { level: 3, blockedTaps: 9, creatureCount: 18, durationSec: 90 },
    ]);
    expect(struggling).toBeCloseTo(0.85, 5);
  });

  it('validates 2000 random levels across 8x8..16x16 as 100% solvable', () => {
    for (let i = 1; i <= 2000; i++) {
      const lv = 1 + (i % 120);
      const level = generateLevel(lv, i * 31337 + 7);
      const res = validateLevel(level);
      expect(res.errors, `Seed #${i} (L${lv}) errors`).toEqual([]);
      expect(res.valid, `Seed #${i} (L${lv}) valid`).toBe(true);
    }
  });

  it('benchmark: generates 16x16 levels in under 50 ms on average', () => {
    const count = 50;
    const t0 = performance.now();
    for (let i = 0; i < count; i++) {
      const lv = 100 + i;
      const level = generateLevel(lv);
      expect(level.gridW).toBe(16);
      expect(level.gridH).toBe(16);
    }
    const avgMs = (performance.now() - t0) / count;
    expect(avgMs).toBeLessThan(50);
  });
});
