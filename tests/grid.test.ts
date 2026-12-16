import { describe, expect, it } from 'vitest';
import {
  canExit,
  findBlocker,
  hasTouchingSameColor,
  inferShapeKind,
  pathCells,
  validateStructure,
} from '../src/core/grid';
import { ALL_SHAPES, SHAPE_CATALOG } from '../src/core/shapes';
import { Creature, Level } from '../src/core/types';

function cellSet(cells: { x: number; y: number }[]): string[] {
  return cells.map((c) => `${c.x},${c.y}`).sort();
}

describe('grid logic & 20-shape polyomino catalog', () => {
  it('computes pathCells for all four directions on a non-square 6x4 grid', () => {
    const base: Omit<Creature, 'dir'> = {
      id: 'c1',
      cells: [{ x: 2, y: 2 }],
      color: 'mint',
      kind: 'Dot',
    };

    expect(cellSet(pathCells({ ...base, dir: 'up' }, 6, 4))).toEqual(['2,0', '2,1']);
    expect(cellSet(pathCells({ ...base, dir: 'down' }, 6, 4))).toEqual(['2,3']);
    expect(cellSet(pathCells({ ...base, dir: 'left' }, 6, 4))).toEqual(['0,2', '1,2']);
    expect(cellSet(pathCells({ ...base, dir: 'right' }, 6, 4))).toEqual(['3,2', '4,2', '5,2']);
  });

  it('computes swept pathCells for an L3 creature excluding own cells', () => {
    const lShape: Creature = {
      id: 'L1',
      cells: [
        { x: 1, y: 2 },
        { x: 2, y: 2 },
        { x: 1, y: 3 },
      ],
      dir: 'up',
      color: 'coral',
      kind: 'L3',
    };

    expect(cellSet(pathCells(lShape, 5, 5))).toEqual(['1,0', '1,1', '2,0', '2,1']);
  });

  it('findBlocker returns the nearest blocking creature along the path', () => {
    const mover: Creature = {
      id: 'mover',
      cells: [{ x: 0, y: 2 }],
      dir: 'right',
      color: 'sky',
      kind: 'Dot',
    };
    const near: Creature = {
      id: 'near',
      cells: [{ x: 2, y: 2 }],
      dir: 'up',
      color: 'peach',
      kind: 'Dot',
    };
    const far: Creature = {
      id: 'far',
      cells: [{ x: 4, y: 2 }],
      dir: 'down',
      color: 'lemon',
      kind: 'Dot',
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
        { id: 'a', cells: [{ x: 1, y: 1 }], dir: 'up', color: 'mint', kind: 'Dot' },
        {
          id: 'b',
          cells: [
            { x: 1, y: 1 },
            { x: 4, y: 1 },
          ],
          dir: 'right',
          color: 'coral',
          kind: 'Domino',
        },
      ],
    };

    const errors = validateStructure(badLevel);
    expect(errors.some((e) => e.includes('Overlap'))).toBe(true);
    expect(errors.some((e) => e.includes('out of bounds'))).toBe(true);
  });

  it('infers all 20 polyomino shapes across all orientations', () => {
    expect(ALL_SHAPES).toHaveLength(20);
    for (const kind of ALL_SHAPES) {
      for (const ori of SHAPE_CATALOG[kind]) {
        expect(inferShapeKind(ori.cells)).toBe(kind);
      }
    }
    expect(inferShapeKind([{ x: 0, y: 0 }, { x: 2, y: 2 }])).toBeNull();
  });

  it('detects touching same-color jellies', () => {
    const badColorLevel: Level = {
      id: 'bad-color',
      gridW: 4,
      gridH: 4,
      creatures: [
        { id: 'a', cells: [{ x: 1, y: 1 }], dir: 'up', color: 'mint', kind: 'Dot' },
        { id: 'b', cells: [{ x: 2, y: 1 }], dir: 'right', color: 'mint', kind: 'Dot' },
      ],
    };
    expect(hasTouchingSameColor(badColorLevel)).toBe(true);
  });
});
