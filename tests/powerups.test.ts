import { describe, expect, it } from 'vitest';
import { GameState } from '../src/core/gameState';
import { canExit } from '../src/core/grid';
import { getHint, shuffleEyes } from '../src/core/powerups';
import { SeededRng } from '../src/core/rng';
import { solve } from '../src/core/solver';
import { getLevel } from '../src/levels/levelProvider';

describe('power-ups (hint and shuffleEyes)', () => {
  it('getHint always returns a currently exitable creature or null when won', () => {
    for (let lv = 1; lv <= 10; lv++) {
      const level = getLevel(lv);
      const state = new GameState(level);
      while (!state.isWon()) {
        const hintId = getHint(state);
        expect(hintId).not.toBeNull();
        const creature = state.remaining.find((c) => c.id === hintId)!;
        expect(canExit(creature, state.remaining, level.gridW, level.gridH)).toBe(true);
        const res = state.tap(hintId!);
        expect(res.type).toBe('exit');
      }
      expect(getHint(state)).toBeNull();
    }
  });

  it('shuffleEyes preserves solvability across repeated shuffles', () => {
    const rng = new SeededRng(12345);
    for (let lv = 3; lv <= 12; lv++) {
      const level = getLevel(lv);
      const state = new GameState(level);
      for (let i = 0; i < 5; i++) {
        const ok = shuffleEyes(state, rng);
        expect(ok).toBe(true);
        const check = solve({
          id: 'check',
          gridW: level.gridW,
          gridH: level.gridH,
          creatures: state.remaining,
        });
        expect(check.solvable).toBe(true);
      }
    }
  });
});
