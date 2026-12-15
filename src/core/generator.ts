import { DifficultyConfig, getDifficultyConfig } from './difficultyConfig';
import { SeededRng } from './rng';
import { computeLevelMetrics } from './solver';
import { ALL_COLORS, ALL_DIRS, Cell, Creature, DIR_VEC, JellyColor, Level, ShapeKind } from './types';

// Relative offsets for each shape kind & orientation
const SHAPE_OFFSETS: Record<ShapeKind, readonly (readonly Cell[])[]> = {
  '1x1': [[{ x: 0, y: 0 }]],
  '2x1': [
    [{ x: 0, y: 0 }, { x: 1, y: 0 }],
    [{ x: 0, y: 0 }, { x: 0, y: 1 }],
  ],
  '3x1': [
    [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }],
    [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0, y: 2 }],
  ],
  L: [
    [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }],
    [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }],
    [{ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
    [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
  ],
};

function canExitFast(
  cells: readonly Cell[],
  dirIdx: number,
  occ: Int16Array,
  gridW: number,
  gridH: number,
): boolean {
  const dir = ALL_DIRS[dirIdx];
  const vec = DIR_VEC[dir];
  for (let i = 0; i < cells.length; i++) {
    let cx = cells[i].x + vec.x;
    let cy = cells[i].y + vec.y;
    while (cx >= 0 && cx < gridW && cy >= 0 && cy < gridH) {
      if (occ[cy * gridW + cx] !== -1) {
        return false;
      }
      cx += vec.x;
      cy += vec.y;
    }
  }
  return true;
}

function pickColorFast(
  cells: readonly Cell[],
  occ: Int16Array,
  colors: JellyColor[],
  gridW: number,
  gridH: number,
  rng: SeededRng,
): JellyColor {
  let mask = 0;
  for (let i = 0; i < cells.length; i++) {
    const { x, y } = cells[i];
    if (x + 1 < gridW) {
      const id = occ[y * gridW + (x + 1)];
      if (id >= 0) mask |= 1 << ALL_COLORS.indexOf(colors[id]);
    }
    if (x - 1 >= 0) {
      const id = occ[y * gridW + (x - 1)];
      if (id >= 0) mask |= 1 << ALL_COLORS.indexOf(colors[id]);
    }
    if (y + 1 < gridH) {
      const id = occ[(y + 1) * gridW + x];
      if (id >= 0) mask |= 1 << ALL_COLORS.indexOf(colors[id]);
    }
    if (y - 1 >= 0) {
      const id = occ[(y - 1) * gridW + x];
      if (id >= 0) mask |= 1 << ALL_COLORS.indexOf(colors[id]);
    }
  }

  const avail: JellyColor[] = [];
  for (let i = 0; i < ALL_COLORS.length; i++) {
    if ((mask & (1 << i)) === 0) avail.push(ALL_COLORS[i]);
  }
  return avail.length > 0 ? rng.pick(avail) : rng.pick(ALL_COLORS);
}

function buildOnceFast(
  levelNumber: number,
  seed: number,
  cfg: DifficultyConfig,
): Level {
  const rng = new SeededRng(seed);
  const { gridW, gridH } = cfg;
  const totalCells = gridW * gridH;

  const occ = new Int16Array(totalCells).fill(-1);
  const rayHits = new Uint16Array(totalCells);
  const freeIndices = new Int16Array(totalCells);
  for (let i = 0; i < totalCells; i++) freeIndices[i] = i;
  let freeLen = totalCells;

  const placed: Creature[] = [];
  const colors: JellyColor[] = [];
  let occupiedCells = 0;

  const dirOrder = [0, 1, 2, 3];

  while (
    freeLen > 0 &&
    placed.length < cfg.creatureCount &&
    occupiedCells / totalCells < cfg.densityTarget
  ) {
    // Choose target shape kind based on longCreatureRatio
    let desiredKind: ShapeKind = '1x1';
    if (rng.next() < cfg.longCreatureRatio) {
      const r = rng.next();
      desiredKind = r < 0.45 ? '2x1' : r < 0.72 ? 'L' : '3x1';
    }

    const tryKinds: ShapeKind[] =
      desiredKind === '1x1'
        ? ['1x1']
        : desiredKind === '2x1'
          ? ['2x1', '1x1']
          : [desiredKind, '2x1', '1x1'];

    let chosenCells: Cell[] | null = null;
    let chosenDirIdx = 0;
    let chosenKind: ShapeKind = '1x1';

    let fallbackCells: Cell[] | null = null;
    let fallbackDirIdx = 0;
    let fallbackKind: ShapeKind = '1x1';

    for (const kind of tryKinds) {
      const variants = SHAPE_OFFSETS[kind];
      const maxAnchors = Math.min(freeLen, 16);

      for (let a = 0; a < maxAnchors; a++) {
        const flatIdx = freeIndices[rng.int(0, freeLen - 1)];
        const ax = flatIdx % gridW;
        const ay = (flatIdx / gridW) | 0;

        const vOffset = rng.int(0, variants.length - 1);
        for (let vi = 0; vi < variants.length; vi++) {
          const tpl = variants[(vOffset + vi) % variants.length];
          let fits = true;
          const cells: Cell[] = new Array(tpl.length);
          let hitsAnyRay = false;

          for (let ci = 0; ci < tpl.length; ci++) {
            const cx = ax + tpl[ci].x;
            const cy = ay + tpl[ci].y;
            if (cx < 0 || cx >= gridW || cy < 0 || cy >= gridH) {
              fits = false;
              break;
            }
            const idx = cy * gridW + cx;
            if (occ[idx] !== -1) {
              fits = false;
              break;
            }
            if (rayHits[idx] > 0) hitsAnyRay = true;
            cells[ci] = { x: cx, y: cy };
          }
          if (!fits) continue;

          // Shuffle direction order in place
          for (let d = 3; d > 0; d--) {
            const j = rng.int(0, d);
            const tmp = dirOrder[d];
            dirOrder[d] = dirOrder[j];
            dirOrder[j] = tmp;
          }

          for (let d = 0; d < 4; d++) {
            const dirIdx = dirOrder[d];
            if (!canExitFast(cells, dirIdx, occ, gridW, gridH)) continue;

            if (!fallbackCells) {
              fallbackCells = cells;
              fallbackDirIdx = dirIdx;
              fallbackKind = kind;
            }

            if (placed.length >= 2 && hitsAnyRay) {
              chosenCells = cells;
              chosenDirIdx = dirIdx;
              chosenKind = kind;
              break;
            }
          }
          if (chosenCells) break;
        }
        if (chosenCells) break;
      }
      if (chosenCells || fallbackCells) break;
    }

    const finalCells = chosenCells ?? fallbackCells;
    if (!finalCells) break;

    const finalDirIdx = chosenCells ? chosenDirIdx : fallbackDirIdx;
    const finalKind = chosenCells ? chosenKind : fallbackKind;
    const creatureIdx = placed.length;
    const color = pickColorFast(finalCells, occ, colors, gridW, gridH, rng);
    const dir = ALL_DIRS[finalDirIdx];

    // Mark occupancy and update rayHits along exit path
    const vec = DIR_VEC[dir];
    for (let i = 0; i < finalCells.length; i++) {
      const { x, y } = finalCells[i];
      occ[y * gridW + x] = creatureIdx;
      let cx = x + vec.x;
      let cy = y + vec.y;
      while (cx >= 0 && cx < gridW && cy >= 0 && cy < gridH) {
        rayHits[cy * gridW + cx] += 1;
        cx += vec.x;
        cy += vec.y;
      }
    }

    // Compact freeIndices by swapping out occupied cells
    for (let i = freeLen - 1; i >= 0; i--) {
      if (occ[freeIndices[i]] !== -1) {
        freeLen -= 1;
        freeIndices[i] = freeIndices[freeLen];
      }
    }

    occupiedCells += finalCells.length;
    colors.push(color);
    placed.push({
      id: `L${levelNumber}-c${creatureIdx + 1}`,
      cells: finalCells,
      dir,
      color,
      kind: finalKind,
    });
  }

  const level: Level = {
    id: `gen-${levelNumber}-${seed}`,
    gridW,
    gridH,
    creatures: placed,
    solution: [...placed].reverse().map((c) => c.id),
    seed,
  };
  level.metrics = computeLevelMetrics(level);
  return level;
}

export function deriveSeedForLevel(levelNumber: number): number {
  return ((Math.imul(levelNumber, 2654435761) ^ 0x9e3779b9) >>> 0);
}

export function generateLevel(
  levelNumber: number,
  seed?: number,
  adaptiveMultiplier = 1,
): Level {
  const baseSeed = seed ?? deriveSeedForLevel(levelNumber);
  const cfg = getDifficultyConfig(levelNumber, adaptiveMultiplier);

  let bestLevel: Level | null = null;
  let bestDelta = Infinity;

  for (let attempt = 0; attempt < 8; attempt++) {
    const attemptSeed = (baseSeed + Math.imul(attempt, 104729)) >>> 0;
    const candidate = buildOnceFast(levelNumber, attemptSeed, cfg);
    const m = candidate.metrics!;

    const inBand =
      m.difficultyScore >= cfg.scoreBandMin &&
      m.difficultyScore <= cfg.scoreBandMax &&
      m.initiallyFree >= cfg.minInitiallyFree;

    if (inBand) {
      return { ...candidate, seed: baseSeed };
    }

    const delta =
      Math.abs(m.difficultyScore - cfg.targetScore) +
      (m.initiallyFree < cfg.minInitiallyFree ? 25 : 0);

    if (delta < bestDelta) {
      bestDelta = delta;
      bestLevel = { ...candidate, seed: baseSeed };
    }
  }

  return bestLevel!;
}
