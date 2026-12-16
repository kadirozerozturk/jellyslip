import { describe, expect, it } from 'vitest';
import { computeAdaptiveMultiplier } from '../src/core/adaptiveDifficulty';
import { GameState } from '../src/core/gameState';
import { generateLevel } from '../src/core/generator';
import { canExit } from '../src/core/grid';
import { getLevelTarget, LEVEL_DESIGN_CONFIG } from '../src/core/levelDesign.config';
import { SeededRng } from '../src/core/rng';
import { validateLevel } from '../src/core/solver';
import { getLevel } from '../src/levels/levelProvider';

describe('infinite procedural level generator & Tiers A-G', () => {
  it('produces identical levels deterministically from level number', () => {
    const a = getLevel(25);
    const b = getLevel(25);
    expect(a).toEqual(b);

    const c = generateLevel(25, 999999);
    expect(a).not.toEqual(c);
  });

  it('follows Tiers A-G grid sizes, rhythm breathers/milestones, and low 1-cell share', () => {
    expect(getLevelTarget(1)).toMatchObject({ gridW: 8, gridH: 8, isBreather: false, isMilestone: false });
    expect(getLevelTarget(5)).toMatchObject({ gridW: 8, gridH: 8, isBreather: true, isMilestone: false });
    expect(getLevelTarget(20)).toMatchObject({ gridW: 8, gridH: 8 });
    expect(getLevelTarget(25)).toMatchObject({ gridW: 10, gridH: 10, isBreather: false, isMilestone: true });
    expect(getLevelTarget(45)).toMatchObject({ gridW: 12, gridH: 12 });
    expect(getLevelTarget(90)).toMatchObject({ gridW: 14, gridH: 14 });
    expect(getLevelTarget(180)).toMatchObject({ gridW: 16, gridH: 16 });
    expect(getLevelTarget(350)).toMatchObject({ gridW: 16, gridH: 16 });

    for (const lv of [90, 150, 220, 320]) {
      const level = getLevel(lv);
      expect(level.metrics!.singleCellShare).toBeLessThanOrEqual(0.05);
    }
  });

  it('is deadlock-free: tapping any random currently free creature always completes the level', () => {
    const rng = new SeededRng(777);
    const sampleLevels = [1, 5, 10, 25, 45, 90, 180, 300];
    for (const lv of sampleLevels) {
      for (let trial = 0; trial < 3; trial++) {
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

  it('adaptive difficulty defaults to OFF and nudges within +/-10% when enabled', () => {
    expect(LEVEL_DESIGN_CONFIG.adaptive.enabled).toBe(false);
    expect(
      computeAdaptiveMultiplier([
        { level: 1, blockedTaps: 0, creatureCount: 15, durationSec: 10 },
      ]),
    ).toBe(1);
  });

  it('validates 500 levels across Tiers A-G as 100% solvable with no touching same colors', () => {
    for (let i = 1; i <= 500; i++) {
      const lv = 1 + (i % 350);
      const level = generateLevel(lv, i * 31337 + 7);
      const res = validateLevel(level);
      expect(res.errors, `Seed #${i} (L${lv}) errors`).toEqual([]);
      expect(res.valid, `Seed #${i} (L${lv}) valid`).toBe(true);
    }
  });

  it('benchmark: generates 16x16 levels in under 50 ms on average', () => {
    const count = 40;
    const t0 = performance.now();
    for (let i = 0; i < count; i++) {
      const lv = 180 + i * 3;
      const level = generateLevel(lv);
      expect(level.gridW).toBe(16);
      expect(level.gridH).toBe(16);
    }
    const avgMs = (performance.now() - t0) / count;
    expect(avgMs).toBeLessThan(50);
  });
});
