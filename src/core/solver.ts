import { canExit, hasTouchingSameColor, validateStructure } from './grid';
import { computeDifficultyScore } from './levelDesign.config';
import { Creature, DIR_VEC, Level, LevelMetrics } from './types';

export interface SolveResult {
  solvable: boolean;
  order: string[];
  rounds: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  rounds: number;
  order: string[];
}

/**
 * Deadlock-free property:
 * Levels built by reverse construction form an acyclic blocking graph.
 * Because exiting a creature only frees grid cells (monotone), any creature
 * that is currently free can exit without ever creating a cycle among the
 * remaining creatures. Therefore, greedy peeling is a complete solver and
 * tapping ANY currently free creature always preserves solvability.
 */
export function solve(level: Level): SolveResult {
  const { gridW, gridH, creatures } = level;
  const n = creatures.length;
  if (n === 0) return { solvable: true, order: [], rounds: 0 };

  const occ = new Int16Array(gridW * gridH).fill(-1);
  for (let i = 0; i < n; i++) {
    for (const c of creatures[i].cells) {
      occ[c.y * gridW + c.x] = i;
    }
  }

  const active = new Uint8Array(n).fill(1);
  let remainingCount = n;
  const order: string[] = [];
  let rounds = 0;
  const roundFree: number[] = [];

  while (remainingCount > 0) {
    roundFree.length = 0;
    for (let i = 0; i < n; i++) {
      if (!active[i]) continue;
      const cr = creatures[i];
      const vec = DIR_VEC[cr.dir];
      let blocked = false;
      for (const cell of cr.cells) {
        let cx = cell.x + vec.x;
        let cy = cell.y + vec.y;
        while (cx >= 0 && cx < gridW && cy >= 0 && cy < gridH) {
          const hit = occ[cy * gridW + cx];
          if (hit !== -1 && hit !== i) {
            blocked = true;
            break;
          }
          cx += vec.x;
          cy += vec.y;
        }
        if (blocked) break;
      }
      if (!blocked) {
        roundFree.push(i);
      }
    }

    if (roundFree.length === 0) {
      return { solvable: false, order, rounds };
    }

    for (const idx of roundFree) {
      active[idx] = 0;
      for (const c of creatures[idx].cells) {
        occ[c.y * gridW + c.x] = -1;
      }
      order.push(creatures[idx].id);
    }
    remainingCount -= roundFree.length;
    rounds += 1;
  }

  return { solvable: true, order, rounds };
}

export function computeLevelMetrics(level: Level): LevelMetrics {
  const { gridW, gridH, creatures } = level;
  const n = creatures.length;
  if (n === 0) {
    return {
      jellyCount: 0,
      density: 0,
      singleCellShare: 0,
      distinctShapes: 0,
      avgSize: 0,
      initiallyFree: 0,
      freeShare: 0,
      chainDepth: 0,
      difficultyScore: 0,
    };
  }

  const occ = new Int16Array(gridW * gridH).fill(-1);
  let occupiedCells = 0;
  let singleCells = 0;
  const shapesSeen = new Set<string>();

  for (let i = 0; i < n; i++) {
    const cr = creatures[i];
    shapesSeen.add(cr.kind);
    if (cr.cells.length === 1) singleCells++;
    for (const c of cr.cells) {
      occ[c.y * gridW + c.x] = i;
      occupiedCells++;
    }
  }

  const active = new Uint8Array(n).fill(1);
  let remainingCount = n;
  let round = 0;
  let initiallyFree = 0;
  const roundFree: number[] = [];

  while (remainingCount > 0) {
    round += 1;
    roundFree.length = 0;
    for (let i = 0; i < n; i++) {
      if (!active[i]) continue;
      const cr = creatures[i];
      const vec = DIR_VEC[cr.dir];
      let blocked = false;
      for (const cell of cr.cells) {
        let cx = cell.x + vec.x;
        let cy = cell.y + vec.y;
        while (cx >= 0 && cx < gridW && cy >= 0 && cy < gridH) {
          const hit = occ[cy * gridW + cx];
          if (hit !== -1 && hit !== i) {
            blocked = true;
            break;
          }
          cx += vec.x;
          cy += vec.y;
        }
        if (blocked) break;
      }
      if (!blocked) roundFree.push(i);
    }

    if (roundFree.length === 0) break;

    if (round === 1) {
      initiallyFree = roundFree.length;
    }

    for (const idx of roundFree) {
      active[idx] = 0;
      for (const c of creatures[idx].cells) {
        occ[c.y * gridW + c.x] = -1;
      }
    }
    remainingCount -= roundFree.length;
  }

  const chainDepth = round;
  const freeShare = initiallyFree / n;
  const density = occupiedCells / (gridW * gridH);
  const singleCellShare = singleCells / n;
  const distinctShapes = shapesSeen.size;
  const avgSize = occupiedCells / n;
  const difficultyScore = computeDifficultyScore(freeShare, chainDepth, density, n);

  return {
    jellyCount: n,
    density,
    singleCellShare,
    distinctShapes,
    avgSize,
    initiallyFree,
    freeShare,
    chainDepth,
    difficultyScore,
  };
}

export function validateLevel(level: Level): ValidationResult {
  const errors = validateStructure(level);
  if (errors.length > 0) {
    return { valid: false, errors, rounds: 0, order: [] };
  }

  if (hasTouchingSameColor(level)) {
    errors.push('Touching jellies share the same color');
  }

  const result = solve(level);
  if (!result.solvable) {
    errors.push('Level is unsolvable (deadlock detected)');
  }

  if (level.solution) {
    if (level.solution.length !== level.creatures.length) {
      errors.push(
        `Provided solution length (${level.solution.length}) does not match creature count (${level.creatures.length})`,
      );
    } else {
      let remaining: Creature[] = [...level.creatures];
      for (const id of level.solution) {
        const creature = remaining.find((c) => c.id === id);
        if (!creature) {
          errors.push(`Solution references missing or already-exited creature: ${id}`);
          break;
        }
        if (!canExit(creature, remaining, level.gridW, level.gridH)) {
          errors.push(`Solution step '${id}' is blocked`);
          break;
        }
        remaining = remaining.filter((c) => c.id !== id);
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    rounds: result.rounds,
    order: result.order,
  };
}
