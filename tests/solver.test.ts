import { describe, expect, it } from 'vitest';
import { solve, validateLevel } from '../src/core/solver';
import { Level } from '../src/core/types';
import { getLevel } from '../src/levels/levelProvider';

describe('solver and level validation', () => {
  it('solves a valid dependent level', () => {
    const level: Level = {
      id: 'solvable',
      gridW: 4,
      gridH: 4,
      creatures: [
        { id: 'front', cells: [{ x: 2, y: 1 }], dir: 'up', color: 'mint', kind: 'Dot' },
        { id: 'back', cells: [{ x: 0, y: 1 }], dir: 'right', color: 'coral', kind: 'Dot' },
      ],
    };
    const res = solve(level);
    expect(res.solvable).toBe(true);
    expect(res.rounds).toBe(2);
    expect(res.order).toEqual(['front', 'back']);
  });

  it('detects a deadlock (two creatures facing each other)', () => {
    const deadlock: Level = {
      id: 'deadlock',
      gridW: 4,
      gridH: 4,
      creatures: [
        { id: 'left', cells: [{ x: 1, y: 1 }], dir: 'right', color: 'peach', kind: 'Dot' },
        { id: 'right', cells: [{ x: 2, y: 1 }], dir: 'left', color: 'lavender', kind: 'Dot' },
      ],
    };
    const res = validateLevel(deadlock);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('unsolvable'))).toBe(true);
  });

  it('validates the first 30 infinite procedural levels', () => {
    for (let lv = 1; lv <= 30; lv++) {
      const level = getLevel(lv);
      const res = validateLevel(level);
      expect(res.errors, `Level ${lv} errors`).toEqual([]);
      expect(res.valid, `Level ${lv} valid`).toBe(true);
    }
  });
});
