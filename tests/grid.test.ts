import { describe, expect, it } from 'vitest';
import { canExit, findBlocker, inferShapeKind, pathCells, validateStructure } from '../src/core/grid';
import { Creature, Level } from '../src/core/types';

function cellSet(cells: { x: number; y: number }[]): string[] {
  return cells.map((c) => `${c.x},${c.y}`).sort();
}

describe('grid logic (square and non-square)', () => {
  it('computes pathCells for all four directions on a non-square 6x4 grid', () => {
    const base: Omit<Creature, 'dir'> = {
      id: 'c1',
      cells: [{ x: 2, y: 2 }],
      color: 'mint',
      kind: '1x1',
    };

    expect(cellSet(pathCells({ ...base, dir: 'up' }, 6, 4))).toEqual(['2,0', '2,1']);
    expect(cellSet(pathCells({ ...base, dir: 'down' }, 6, 4))).toEqual(['2,3']);
    expect(cellSet(pathCells({ ...base, dir: 'left' }, 6, 4))).toEqual(['0,2', '1,2']);
    expect(cellSet(pathCells({ ...base, dir: 'right' }, 6, 4))).toEqual(['3,2', '4,2', '5,2']);
  });

  it('computes swept pathCells for an L-shaped creature excluding own cells', () => {
    const lShape: Creature = {
      id: 'L1',
      cells: [
        { x: 1, y: 2 },
        { x: 2, y: 2 },
        { x: 1, y: 3 },
      ],
      dir: 'up',
      color: 'coral',
      kind: 'L',
    };

    expect(cellSet(pathCells(lShape, 5, 5))).toEqual(['1,0', '1,1', '2,0', '2,1']);
  });

  it('findBlocker returns the nearest blocking creature along the path', () => {
    const mover: Creature = {
      id: 'mover',
      cells: [{ x: 0, y: 2 }],
      dir: 'right',
      color: 'sky',
      kind: '1x1',
    };
    const near: Creature = {
      id: 'near',
      cells: [{ x: 2, y: 2 }],
      dir: 'up',
      color: 'peach',
      kind: '1x1',
    };
    const far: Creature = {
      id: 'far',
      cells: [{ x: 4, y: 2 }],
      dir: 'down',
      color: 'lemon',
      kind: '1x1',
    };

    expect(findBlocker(mover, [mover, far, near], 6, 6)).toBe('near');
    expect(canExit(mover, [mover, far, near], 6, 6)).toBe(false);
    expect(canExit(mover, [mover], 6, 6)).toBe(true);
  });

  it('validateStructure catches overlaps and out-of-bounds cells', () => {
    const badLevel: Level = {
      id: 'bad',
      gridW: 4,
      gridH: 5,
      creatures: [
        { id: 'a', cells: [{ x: 1, y: 1 }], dir: 'up', color: 'mint', kind: '1x1' },
        {
          id: 'b',
          cells: [
            { x: 1, y: 1 },
            { x: 4, y: 1 },
          ],
          dir: 'right',
          color: 'coral',
          kind: '2x1',
        },
      ],
    };

    const errors = validateStructure(badLevel);
    expect(errors.some((e) => e.includes('Overlap'))).toBe(true);
    expect(errors.some((e) => e.includes('out of bounds'))).toBe(true);
  });

  it('infers shape kinds accurately', () => {
    expect(inferShapeKind([{ x: 0, y: 0 }])).toBe('1x1');
    expect(inferShapeKind([{ x: 0, y: 0 }, { x: 1, y: 0 }])).toBe('2x1');
    expect(inferShapeKind([{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 }])).toBe('3x1');
    expect(inferShapeKind([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }])).toBe('L');
    expect(inferShapeKind([{ x: 0, y: 0 }, { x: 2, y: 2 }])).toBeNull();
  });
});
