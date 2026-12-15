import { Cell, Creature, DIR_VEC, Level, ShapeKind } from './types';

export function cellKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function occupancy(
  _gridW: number,
  _gridH: number,
  creatures: readonly Creature[],
): Map<string, string> {
  const map = new Map<string, string>();
  for (const creature of creatures) {
    for (const cell of creature.cells) {
      map.set(cellKey(cell.x, cell.y), creature.id);
    }
  }
  return map;
}

export function pathCells(creature: Creature, gridW: number, gridH: number): Cell[] {
  const { x: dx, y: dy } = DIR_VEC[creature.dir];
  const own = new Set(creature.cells.map((c) => cellKey(c.x, c.y)));
  const seen = new Set<string>();
  const result: Cell[] = [];

  for (const start of creature.cells) {
    let cx = start.x + dx;
    let cy = start.y + dy;
    while (cx >= 0 && cx < gridW && cy >= 0 && cy < gridH) {
      const k = cellKey(cx, cy);
      if (!own.has(k) && !seen.has(k)) {
        seen.add(k);
        result.push({ x: cx, y: cy });
      }
      cx += dx;
      cy += dy;
    }
  }

  return result;
}

export function findBlocker(
  creature: Creature,
  creatures: readonly Creature[],
  gridW: number,
  gridH: number,
): string | null {
  const occ = occupancy(gridW, gridH, creatures);
  const own = new Set(creature.cells.map((c) => cellKey(c.x, c.y)));
  const { x: dx, y: dy } = DIR_VEC[creature.dir];
  const maxSteps = Math.max(gridW, gridH);

  for (let step = 1; step < maxSteps; step++) {
    for (const start of creature.cells) {
      const cx = start.x + dx * step;
      const cy = start.y + dy * step;
      if (cx < 0 || cx >= gridW || cy < 0 || cy >= gridH) continue;
      const k = cellKey(cx, cy);
      if (own.has(k)) continue;
      const hit = occ.get(k);
      if (hit && hit !== creature.id) {
        return hit;
      }
    }
  }

  return null;
}

export function canExit(
  creature: Creature,
  creatures: readonly Creature[],
  gridW: number,
  gridH: number,
): boolean {
  return findBlocker(creature, creatures, gridW, gridH) === null;
}

function isFourConnected(cells: readonly Cell[]): boolean {
  if (cells.length <= 1) return cells.length === 1;
  const remaining = new Map<string, Cell>();
  for (const c of cells) {
    remaining.set(cellKey(c.x, c.y), c);
  }
  const queue: Cell[] = [cells[0]];
  remaining.delete(cellKey(cells[0].x, cells[0].y));

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const neighbors: [number, number][] = [
      [cur.x + 1, cur.y],
      [cur.x - 1, cur.y],
      [cur.x, cur.y + 1],
      [cur.x, cur.y - 1],
    ];
    for (const [nx, ny] of neighbors) {
      const k = cellKey(nx, ny);
      const next = remaining.get(k);
      if (next) {
        remaining.delete(k);
        queue.push(next);
      }
    }
  }

  return remaining.size === 0;
}

export function inferShapeKind(cells: readonly Cell[]): ShapeKind | null {
  if (cells.length === 1) return '1x1';
  if (!isFourConnected(cells)) return null;

  if (cells.length === 2) return '2x1';
  if (cells.length === 3) {
    const allSameX = cells.every((c) => c.x === cells[0].x);
    const allSameY = cells.every((c) => c.y === cells[0].y);
    if (allSameX || allSameY) return '3x1';
    const xs = cells.map((c) => c.x);
    const ys = cells.map((c) => c.y);
    const spanX = Math.max(...xs) - Math.min(...xs);
    const spanY = Math.max(...ys) - Math.min(...ys);
    if (spanX === 1 && spanY === 1) return 'L';
  }
  return null;
}

export function validateStructure(level: Level): string[] {
  const errors: string[] = [];

  if (level.gridW < 2 || level.gridH < 2) {
    errors.push(`Invalid grid size: ${level.gridW}x${level.gridH}`);
  }
  if (level.creatures.length === 0) {
    errors.push('Level has no creatures');
  }

  const seenIds = new Set<string>();
  const occupied = new Map<string, string>();

  for (const creature of level.creatures) {
    if (seenIds.has(creature.id)) {
      errors.push(`Duplicate creature id: ${creature.id}`);
    }
    seenIds.add(creature.id);

    if (creature.cells.length === 0) {
      errors.push(`Creature ${creature.id} has no cells`);
      continue;
    }

    const ownKeys = new Set<string>();
    for (const cell of creature.cells) {
      if (cell.x < 0 || cell.x >= level.gridW || cell.y < 0 || cell.y >= level.gridH) {
        errors.push(`Creature ${creature.id} cell (${cell.x},${cell.y}) out of bounds`);
      }
      const k = cellKey(cell.x, cell.y);
      if (ownKeys.has(k)) {
        errors.push(`Creature ${creature.id} has duplicate cell (${cell.x},${cell.y})`);
      }
      ownKeys.add(k);

      const prev = occupied.get(k);
      if (prev && prev !== creature.id) {
        errors.push(`Overlap at (${cell.x},${cell.y}) between ${prev} and ${creature.id}`);
      } else {
        occupied.set(k, creature.id);
      }
    }

    if (!isFourConnected(creature.cells)) {
      errors.push(`Creature ${creature.id} cells are not 4-connected`);
    } else {
      const inferred = inferShapeKind(creature.cells);
      if (inferred !== creature.kind) {
        errors.push(
          `Creature ${creature.id} declared kind '${creature.kind}' does not match cells (inferred '${inferred}')`,
        );
      }
    }
  }

  return errors;
}
