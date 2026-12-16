import { computeDifficultyScore, getLevelTarget, LEVEL_DESIGN_CONFIG, LevelTarget } from './levelDesign.config';
import { SeededRng } from './rng';
import { SHAPE_CATALOG, SHAPE_SIZE, SHAPES_BY_SIZE, ShapeKind } from './shapes';
import { computeLevelMetrics } from './solver';
import { ALL_COLORS, ALL_DIRS, Cell, Creature, DIR_VEC, JellyColor, Level } from './types';

function countClearRayCells(
  cells: readonly Cell[],
  dirIdx: number,
  occ: Int16Array,
  gridW: number,
  gridH: number,
): number {
  const vec = DIR_VEC[ALL_DIRS[dirIdx]];
  let clearCount = 0;
  for (let i = 0; i < cells.length; i++) {
    let cx = cells[i].x + vec.x;
    let cy = cells[i].y + vec.y;
    while (cx >= 0 && cx < gridW && cy >= 0 && cy < gridH) {
      if (occ[cy * gridW + cx] !== -1) return -1;
      clearCount++;
      cx += vec.x;
      cy += vec.y;
    }
  }
  return clearCount;
}

function buildShapeBag(target: LevelTarget, rng: SeededRng): { bag: ShapeKind[]; maxOnes: number } {
  const unlockedSet = new Set<ShapeKind>(target.unlockedShapes);
  const count = target.jellyCount;
  const maxPerShape = Math.max(
    2,
    Math.floor(count * LEVEL_DESIGN_CONFIG.constraints.maxSingleShapeShare),
  );
  const maxOnes = Math.floor(count * target.singleCellCap);

  const sizeCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  const weights = [1, 2, 3, 4, 5, 6].map((s) => ({
    s,
    w: target.sizeMix[s as keyof typeof target.sizeMix],
  }));
  const totalW = weights.reduce((acc, x) => acc + x.w, 0) || 100;

  let assigned = 0;
  for (const { s, w } of weights) {
    const c =
      s === 1
        ? Math.min(maxOnes, Math.round((count * w) / totalW))
        : Math.round((count * w) / totalW);
    sizeCounts[s] = c;
    assigned += c;
  }

  const adjustOrder = [3, 4, 2, 5, 6];
  let idx = 0;
  while (assigned < count) {
    const s = adjustOrder[idx % adjustOrder.length];
    if (SHAPES_BY_SIZE[s].some((k) => unlockedSet.has(k))) {
      sizeCounts[s]++;
      assigned++;
    }
    idx++;
    if (idx > 40) break;
  }
  while (assigned > count) {
    const s = adjustOrder[idx % adjustOrder.length];
    if (sizeCounts[s] > 0) {
      sizeCounts[s]--;
      assigned--;
    } else if (sizeCounts[1] > 0) {
      sizeCounts[1]--;
      assigned--;
    }
    idx++;
    if (idx > 40) break;
  }

  const shapeCounts = new Map<ShapeKind, number>();
  const bag: ShapeKind[] = [];

  for (const s of [6, 5, 4, 3, 2, 1]) {
    const need = sizeCounts[s];
    if (need <= 0) continue;
    const pool = rng.shuffle(SHAPES_BY_SIZE[s].filter((k) => unlockedSet.has(k)));
    if (pool.length === 0) continue;

    for (let i = 0; i < need; i++) {
      let bestShape = pool[0];
      let bestCount = shapeCounts.get(bestShape) ?? 0;
      for (let j = 1; j < pool.length; j++) {
        const candidate = pool[j];
        const c = shapeCounts.get(candidate) ?? 0;
        if (c < bestCount) {
          bestShape = candidate;
          bestCount = c;
        }
      }
      if (bestCount >= maxPerShape) {
        const alt = target.unlockedShapes.find(
          (k) => k !== 'Dot' && (shapeCounts.get(k) ?? 0) < maxPerShape,
        );
        if (alt) {
          bag.push(alt);
          shapeCounts.set(alt, (shapeCounts.get(alt) ?? 0) + 1);
          continue;
        }
      }
      bag.push(bestShape);
      shapeCounts.set(bestShape, bestCount + 1);
    }
  }

  const large = rng.shuffle(bag.filter((k) => SHAPE_SIZE[k] >= 5));
  const medium = rng.shuffle(bag.filter((k) => SHAPE_SIZE[k] === 4));
  const small = rng.shuffle(bag.filter((k) => SHAPE_SIZE[k] === 2 || SHAPE_SIZE[k] === 3));
  const dots = bag.filter((k) => SHAPE_SIZE[k] === 1);
  const ordered: ShapeKind[] = [];
  const maxLen = Math.max(large.length, medium.length, small.length);
  for (let i = 0; i < maxLen; i++) {
    if (i < large.length) ordered.push(large[i]);
    if (i < medium.length) ordered.push(medium[i]);
    if (i < small.length) ordered.push(small[i]);
  }
  ordered.push(...dots);
  return { bag: ordered, maxOnes };
}

function assignColors(
  placed: Creature[],
  occ: Int16Array,
  gridW: number,
  gridH: number,
  rng: SeededRng,
): void {
  const n = placed.length;
  const neighbors: Set<number>[] = Array.from({ length: n }, () => new Set<number>());

  for (let i = 0; i < n; i++) {
    for (const c of placed[i].cells) {
      if (c.x + 1 < gridW) {
        const j = occ[c.y * gridW + (c.x + 1)];
        if (j >= 0 && j !== i) {
          neighbors[i].add(j);
          neighbors[j].add(i);
        }
      }
      if (c.y + 1 < gridH) {
        const j = occ[(c.y + 1) * gridW + c.x];
        if (j >= 0 && j !== i) {
          neighbors[i].add(j);
          neighbors[j].add(i);
        }
      }
    }
  }

  const order = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => neighbors[b].size - neighbors[a].size,
  );
  const assigned: (JellyColor | null)[] = new Array(n).fill(null);
  const colorOffset = rng.int(0, ALL_COLORS.length - 1);

  for (const idx of order) {
    const used = new Set<JellyColor>();
    for (const nb of neighbors[idx]) {
      const col = assigned[nb];
      if (col) used.add(col);
    }
    let picked: JellyColor = ALL_COLORS[0];
    for (let k = 0; k < ALL_COLORS.length; k++) {
      const candidate = ALL_COLORS[(colorOffset + k + (idx % 3)) % ALL_COLORS.length];
      if (!used.has(candidate)) {
        picked = candidate;
        break;
      }
    }
    assigned[idx] = picked;
    placed[idx].color = picked;
  }
}

function buildOnce(levelNumber: number, seed: number, target: LevelTarget): Level {
  const rng = new SeededRng(seed);
  const { gridW, gridH } = target;
  const totalCells = gridW * gridH;

  const occ = new Int16Array(totalCells).fill(-1);
  const STRIDE = 10;
  const rayOwners = new Int16Array(totalCells * STRIDE).fill(-1);
  const rayCounts = new Uint8Array(totalCells);

  const freeIndices = new Int16Array(totalCells);
  for (let i = 0; i < totalCells; i++) freeIndices[i] = i;
  let freeLen = totalCells;

  const { bag, maxOnes } = buildShapeBag(target, rng);
  const maxCount = bag.length + 16;
  const jellyBlocked = new Uint8Array(maxCount);
  const jellyChainLen = new Uint8Array(maxCount);
  const gazeCounts = [0, 0, 0, 0];

  const placed: Creature[] = [];
  let dotsPlaced = 0;
  let currentMaxChain = 1;
  let currentFreeCount = 0;

  const desiredFreeCount = Math.max(
    LEVEL_DESIGN_CONFIG.constraints.minInitiallyFree,
    Math.round(
      bag.length *
        target.freeShareTarget *
        (target.freeShareTarget < 0.45 ? 0.65 : 1.0),
    ),
  );
  const maxAllowedChain = Math.max(
    2,
    Math.floor(bag.length * LEVEL_DESIGN_CONFIG.constraints.maxChainDepthRatio),
  );

  const scratchCells: Cell[] = Array.from({ length: 6 }, () => ({ x: 0, y: 0 }));
  const candidateAnchors = new Int16Array(totalCells);

  const tryPlaceShape = (
    kind: ShapeKind,
    requireBlockFree: boolean,
    thorough: boolean,
  ): boolean => {
    if (kind === 'Dot') {
      if (dotsPlaced >= maxOnes) return false;
      if ((dotsPlaced + 1) / Math.max(1, placed.length + 1) > target.singleCellCap + 0.0001) {
        return false;
      }
    }
    if (freeLen === 0) return false;

    const orientations = SHAPE_CATALOG[kind];
    const maxDirCap = Math.max(
      2,
      Math.floor((placed.length + 4) * LEVEL_DESIGN_CONFIG.constraints.maxSingleGazeShare),
    );

    const dirOrder = [0, 1, 2, 3].sort((a, b) => {
      const diff = gazeCounts[a] - gazeCounts[b];
      return diff !== 0 ? diff : rng.next() - 0.5;
    });

    const needMoreBlocked = currentFreeCount >= desiredFreeCount;
    const needDeeperChain = currentMaxChain < target.chainDepthTarget;

    // Build anchor list: prioritize cells on exit rays of UNBLOCKED jellies
    let anchorCount = 0;
    if (placed.length >= 1 && (needMoreBlocked || needDeeperChain || requireBlockFree)) {
      let freeRayLen = 0;
      for (let i = 0; i < freeLen; i++) {
        const fi = freeIndices[i];
        const rc = rayCounts[fi];
        if (rc === 0) continue;
        const base = fi * STRIDE;
        let hasFree = false;
        for (let r = 0; r < rc; r++) {
          const owner = rayOwners[base + r];
          if (owner >= 0 && !jellyBlocked[owner]) {
            hasFree = true;
            break;
          }
        }
        if (hasFree) {
          candidateAnchors[freeRayLen++] = fi;
        }
      }
      const limit = thorough ? freeRayLen : Math.min(freeRayLen, 28);
      for (let i = 0; i < limit; i++) {
        const j = rng.int(i, freeRayLen - 1);
        const tmp = candidateAnchors[i];
        candidateAnchors[i] = candidateAnchors[j];
        candidateAnchors[j] = tmp;
      }
      anchorCount = limit;
    }

    if (!requireBlockFree) {
      if (thorough) {
        const seen = new Set<number>();
        for (let i = 0; i < anchorCount; i++) seen.add(candidateAnchors[i]);
        for (let i = 0; i < freeLen; i++) {
          if (!seen.has(freeIndices[i])) {
            candidateAnchors[anchorCount++] = freeIndices[i];
          }
        }
      } else {
        const randomSamples = Math.min(freeLen, 14);
        for (let i = 0; i < randomSamples; i++) {
          candidateAnchors[anchorCount++] = freeIndices[rng.int(0, freeLen - 1)];
        }
      }
    }

    if (anchorCount === 0) return false;

    let bestScore = -1e9;
    let bestOriIdx = -1;
    let bestAx = 0;
    let bestAy = 0;
    let bestDirIdx = 0;
    const oriOffset = rng.int(0, orientations.length - 1);

    const testCandidateAt = (
      ax: number,
      ay: number,
      oIdx: number,
      ori: (typeof orientations)[number],
    ) => {
      if (ax < 0 || ay < 0 || ax + ori.spanX > gridW || ay + ori.spanY > gridH) return;

      let fits = true;
      let maxOwnerChain = 0;
      let maxFreeOwnerChain = 0;
      let hitsFreeOwner = 0;
      let rayHits = 0;

      for (let ci = 0; ci < ori.cells.length; ci++) {
        const cx = ax + ori.cells[ci].x;
        const cy = ay + ori.cells[ci].y;
        const idx = cy * gridW + cx;
        if (occ[idx] !== -1) {
          fits = false;
          break;
        }
        scratchCells[ci].x = cx;
        scratchCells[ci].y = cy;

        const rc = rayCounts[idx];
        if (rc > 0) {
          rayHits += rc;
          const base = idx * STRIDE;
          for (let r = 0; r < rc; r++) {
            const owner = rayOwners[base + r];
            if (owner >= 0) {
              const cLen = jellyChainLen[owner];
              if (cLen > maxOwnerChain) maxOwnerChain = cLen;
              if (!jellyBlocked[owner]) {
                hitsFreeOwner++;
                if (cLen > maxFreeOwnerChain) maxFreeOwnerChain = cLen;
              }
            }
          }
        }
      }
      if (!fits) return;
      if (requireBlockFree && hitsFreeOwner === 0) return;

      const cellsSlice = scratchCells.slice(0, ori.cells.length);

      for (let d = 0; d < 4; d++) {
        const dirIdx = dirOrder[d];
        if (!thorough && gazeCounts[dirIdx] >= maxDirCap && d < 3) continue;
        const clearRay = countClearRayCells(cellsSlice, dirIdx, occ, gridW, gridH);
        if (clearRay < 0) continue;

        const progress = placed.length / Math.max(1, bag.length);
        // In Tiers C-G (freeShareTarget < 0.45), avoid dead-end outward-edge placements early
        if (target.freeShareTarget < 0.45 && clearRay === 0 && progress < 0.72 && !thorough) {
          continue;
        }

        let s = rng.next() * 1.5 - gazeCounts[dirIdx] * 2.5;
        const newChain = maxOwnerChain + 1;

        // Center-outward bias in Tiers C-G so outer-ring jellies can block inner jellies
        if (target.freeShareTarget < 0.45 && progress < 0.5) {
          const midX = (gridW - 1) * 0.5;
          const midY = (gridH - 1) * 0.5;
          const distFromCenter =
            Math.abs(ax + ori.spanX * 0.5 - midX) + Math.abs(ay + ori.spanY * 0.5 - midY);
          s += (midX + midY - distFromCenter) * 4.5;
        }

        if (target.freeShareTarget < 0.45 && placed.length < bag.length - desiredFreeCount) {
          if (clearRay === 0) s -= 320;
          else if (clearRay >= 2) s += 65 + Math.min(clearRay, 8) * 3;
        }

        if (newChain > maxAllowedChain) {
          s -= 260;
        } else if (needDeeperChain) {
          if (maxOwnerChain === currentMaxChain) s += 100;
          else if (maxOwnerChain > 0) s += maxOwnerChain * 18;
        } else if (newChain > target.chainDepthTarget) {
          s -= 40;
        }

        if (needMoreBlocked) {
          if (hitsFreeOwner > 0) {
            s += 180 + hitsFreeOwner * 60 + maxFreeOwnerChain * 32;
          } else {
            s -= 110;
          }
        } else if (currentFreeCount < desiredFreeCount) {
          s -= hitsFreeOwner * 55;
          if (rayHits === 0) s += 16;
        }

        if (s > bestScore) {
          bestScore = s;
          bestOriIdx = oIdx;
          bestAx = ax;
          bestAy = ay;
          bestDirIdx = dirIdx;
        }
      }
    };

    for (let a = 0; a < anchorCount; a++) {
      const flatIdx = candidateAnchors[a];
      const fx = flatIdx % gridW;
      const fy = (flatIdx / gridW) | 0;

      for (let oi = 0; oi < orientations.length; oi++) {
        const oIdx = (oriOffset + oi) % orientations.length;
        const ori = orientations[oIdx];
        testCandidateAt(fx, fy, oIdx, ori);
        if (ori.cells.length > 1 && rayCounts[flatIdx] > 0) {
          const last = ori.cells[ori.cells.length - 1];
          testCandidateAt(fx - last.x, fy - last.y, oIdx, ori);
        }
        if (!thorough && bestScore > 450) break;
      }
      if (!thorough && bestScore > 450) break;
    }

    if (bestOriIdx === -1) return false;

    const ori = orientations[bestOriIdx];
    const finalCells: Cell[] = ori.cells.map((c) => ({ x: bestAx + c.x, y: bestAy + c.y }));
    const creatureIdx = placed.length;
    const dir = ALL_DIRS[bestDirIdx];
    const vec = DIR_VEC[dir];

    let maxBlockedChain = 0;

    for (let i = 0; i < finalCells.length; i++) {
      const idx = finalCells[i].y * gridW + finalCells[i].x;
      occ[idx] = creatureIdx;
      const rc = rayCounts[idx];
      const base = idx * STRIDE;
      for (let r = 0; r < rc; r++) {
        const owner = rayOwners[base + r];
        if (owner >= 0) {
          if (!jellyBlocked[owner]) {
            jellyBlocked[owner] = 1;
            currentFreeCount--;
          }
          if (jellyChainLen[owner] > maxBlockedChain) {
            maxBlockedChain = jellyChainLen[owner];
          }
        }
      }
    }

    for (let i = 0; i < finalCells.length; i++) {
      let cx = finalCells[i].x + vec.x;
      let cy = finalCells[i].y + vec.y;
      while (cx >= 0 && cx < gridW && cy >= 0 && cy < gridH) {
        const idx = cy * gridW + cx;
        if (occ[idx] === -1) {
          const rc = rayCounts[idx];
          if (rc < STRIDE) {
            rayOwners[idx * STRIDE + rc] = creatureIdx;
            rayCounts[idx] = rc + 1;
          }
        }
        cx += vec.x;
        cy += vec.y;
      }
    }

    for (let i = freeLen - 1; i >= 0; i--) {
      if (occ[freeIndices[i]] !== -1) {
        freeLen -= 1;
        freeIndices[i] = freeIndices[freeLen];
      }
    }

    jellyBlocked[creatureIdx] = 0;
    const chainLen = Math.min(255, maxBlockedChain + 1);
    jellyChainLen[creatureIdx] = chainLen;
    if (chainLen > currentMaxChain) currentMaxChain = chainLen;
    currentFreeCount++;
    gazeCounts[bestDirIdx]++;
    if (kind === 'Dot') dotsPlaced++;

    placed.push({
      id: `L${levelNumber}-c${creatureIdx + 1}`,
      cells: finalCells,
      dir,
      color: 'mint',
      kind,
    });
    return true;
  };

  const unlockedNonDot = target.unlockedShapes.filter((k) => k !== 'Dot');
  const pending = [...bag];

  while (pending.length > 0 && freeLen > 0) {
    const kind = pending.shift()!;
    const mustBlock = currentFreeCount >= desiredFreeCount + 1 && placed.length >= 2;

    if (mustBlock) {
      // 1. Try placing this shape so it blocks a free jelly
      if (tryPlaceShape(kind, true, false)) continue;

      // 2. If this big shape can't block a free jelly, swap a smaller pending shape from bag!
      let swapped = false;
      for (let i = 0; i < pending.length; i++) {
        if (SHAPE_SIZE[pending[i]] < SHAPE_SIZE[kind] && pending[i] !== 'Dot') {
          const smallKind = pending[i];
          if (tryPlaceShape(smallKind, true, false)) {
            pending[i] = kind;
            swapped = true;
            break;
          }
        }
      }
      if (swapped) continue;

      // 3. Thorough ray-only scan with smaller unlocked shapes before allowing a new free jelly
      if (tryPlaceShape(kind, true, true)) continue;
      for (let i = 0; i < pending.length; i++) {
        if (SHAPE_SIZE[pending[i]] <= 4 && pending[i] !== 'Dot') {
          const smallKind = pending[i];
          if (tryPlaceShape(smallKind, true, true)) {
            pending[i] = kind;
            swapped = true;
            break;
          }
        }
      }
      if (swapped) continue;

      // 4. If pending had no small shapes left, still try blocking with a Domino/L3/I3
      if (target.freeShareTarget < 0.45) {
        let blockedWithSmall = false;
        for (const fb of rng.shuffle(unlockedNonDot.filter((k) => SHAPE_SIZE[k] <= 3))) {
          if (tryPlaceShape(fb, true, true)) {
            blockedWithSmall = true;
            break;
          }
        }
        if (blockedWithSmall) continue;
      }
    }

    if (tryPlaceShape(kind, false, false)) continue;
    if (tryPlaceShape(kind, false, true)) continue;

    // Fallback to smaller unlocked non-Dot shapes
    const fallbacks = rng.shuffle(unlockedNonDot.filter((k) => SHAPE_SIZE[k] <= 3));
    let placedFallback = false;
    for (const fb of fallbacks) {
      if (tryPlaceShape(fb, false, true)) {
        placedFallback = true;
        break;
      }
    }
    if (!placedFallback) {
      tryPlaceShape('Dot', false, true);
    }
  }

  // Extra fill pass if density/count fell short on dense boards
  const smallFillers = rng.shuffle(unlockedNonDot.filter((k) => SHAPE_SIZE[k] <= 3));
  let fillAttempts = 0;
  while (placed.length < target.jellyCount && freeLen > 0 && fillAttempts < 14) {
    fillAttempts++;
    let added = false;
    for (const fb of smallFillers) {
      if (tryPlaceShape(fb, currentFreeCount >= desiredFreeCount, true)) {
        added = true;
        break;
      }
    }
    if (!added) {
      for (const fb of smallFillers) {
        if (tryPlaceShape(fb, false, true)) {
          added = true;
          break;
        }
      }
    }
    if (!added) break;
  }

  assignColors(placed, occ, gridW, gridH, rng);
  tuneGazeDirections(placed, gridW, gridH, target);

  const level: Level = {
    id: `gen-${levelNumber}-${seed}`,
    gridW,
    gridH,
    creatures: placed,
    solution: [...placed].reverse().map((c) => c.id),
    seed,
    isBreather: target.isBreather,
    isMilestone: target.isMilestone,
    targetScore: target.targetScore,
  };
  level.metrics = computeLevelMetrics(level);
  return level;
}

function violationPenalty(level: Level, target: LevelTarget): number {
  const m = level.metrics!;
  let penalty = Math.abs(m.difficultyScore - target.targetScore);

  if (m.initiallyFree < LEVEL_DESIGN_CONFIG.constraints.minInitiallyFree) penalty += 100;
  if (m.singleCellShare > target.singleCellCap + 0.0001) penalty += 80;
  if (m.distinctShapes < target.minDistinctShapes) penalty += 40;
  if (
    m.chainDepth >
    Math.max(2, Math.floor(m.jellyCount * LEVEL_DESIGN_CONFIG.constraints.maxChainDepthRatio))
  ) {
    penalty += 50;
  }

  const shapeCounts = new Map<ShapeKind, number>();
  const gazeCounts = [0, 0, 0, 0];
  for (const c of level.creatures) {
    shapeCounts.set(c.kind, (shapeCounts.get(c.kind) ?? 0) + 1);
    gazeCounts[ALL_DIRS.indexOf(c.dir)]++;
  }
  const maxShapeShare = Math.max(...shapeCounts.values()) / Math.max(1, m.jellyCount);
  const maxGazeShare = Math.max(...gazeCounts) / Math.max(1, m.jellyCount);
  if (maxShapeShare > LEVEL_DESIGN_CONFIG.constraints.maxSingleShapeShare + 0.0001) penalty += 60;
  if (maxGazeShare > LEVEL_DESIGN_CONFIG.constraints.maxSingleGazeShare + 0.0001) penalty += 60;

  return penalty;
}

export function deriveSeedForLevel(levelNumber: number): number {
  return (Math.imul(levelNumber, 2654435761) ^ 0x9e3779b9) >>> 0;
}

export function generateLevel(
  levelNumber: number,
  seed?: number,
  adaptiveMultiplier = 1,
): Level {
  const baseSeed = seed ?? deriveSeedForLevel(levelNumber);
  const target = getLevelTarget(levelNumber, adaptiveMultiplier);

  let bestLevel: Level | null = null;
  let bestPenalty = Infinity;

  const maxAttempts = target.gridW >= 16 ? 4 : 4;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const attemptSeed = (baseSeed + Math.imul(attempt, 104729)) >>> 0;
    const candidate = buildOnce(levelNumber, attemptSeed, target);
    const penalty = violationPenalty(candidate, target);
    const scoreDiff = Math.abs(candidate.metrics!.difficultyScore - target.targetScore);

    if (penalty <= target.scoreTolerance && scoreDiff <= target.scoreTolerance) {
      return { ...candidate, seed: baseSeed };
    }

    if (penalty < bestPenalty) {
      bestPenalty = penalty;
      bestLevel = { ...candidate, seed: baseSeed };
    }
  }

  return bestLevel!;
}

/**
 * Acyclic gaze-tuning post-pass:
 * Because placed[0..n-1] was built in reverse construction order, changing placed[i].dir
 * to ANY direction d that is clear of placed[0..i-1] preserves solvability 100%
 * (even if d hits placed[j] for j > i).
 * We use this to steer freeShare and chainDepth directly toward target.targetScore.
 */
function tuneGazeDirections(
  placed: Creature[],
  gridW: number,
  gridH: number,
  target: LevelTarget,
): void {
  const n = placed.length;
  if (n <= 2) return;

  const totalCells = gridW * gridH;
  const occPrefix = new Int16Array(totalCells).fill(-1);
  const validDirMask = new Uint8Array(n);

  let occupiedCells = 0;
  for (let i = 0; i < n; i++) {
    const cr = placed[i];
    occupiedCells += cr.cells.length;
    let mask = 0;
    for (let d = 0; d < 4; d++) {
      if (countClearRayCells(cr.cells, d, occPrefix, gridW, gridH) >= 0) {
        mask |= 1 << d;
      }
    }
    validDirMask[i] = mask;
    for (const c of cr.cells) {
      occPrefix[c.y * gridW + c.x] = i;
    }
  }

  const occFull = occPrefix; // Now holds all 0..n-1
  const density = occupiedCells / totalCells;
  const maxAllowedChain = Math.max(
    2,
    Math.floor(n * LEVEL_DESIGN_CONFIG.constraints.maxChainDepthRatio),
  );
  const maxGazeCap = Math.max(
    2,
    Math.floor(n * LEVEL_DESIGN_CONFIG.constraints.maxSingleGazeShare),
  );

  const gazeCounts = [0, 0, 0, 0];
  for (const c of placed) {
    gazeCounts[ALL_DIRS.indexOf(c.dir)]++;
  }

  // Helper to evaluate direction d for creature i against occFull (only j > i can block i!)
  const evalDir = (i: number, d: number, depth: Uint8Array): { hitMaxDepth: number; blocked: boolean } => {
    const vec = DIR_VEC[ALL_DIRS[d]];
    const cells = placed[i].cells;
    let hitMaxDepth = 0;
    let blocked = false;
    for (let ci = 0; ci < cells.length; ci++) {
      let cx = cells[ci].x + vec.x;
      let cy = cells[ci].y + vec.y;
      while (cx >= 0 && cx < gridW && cy >= 0 && cy < gridH) {
        const j = occFull[cy * gridW + cx];
        if (j !== -1 && j !== i) {
          blocked = true;
          if (depth[j] > hitMaxDepth) hitMaxDepth = depth[j];
          break;
        }
        cx += vec.x;
        cy += vec.y;
      }
    }
    return { hitMaxDepth, blocked };
  };

  const depth = new Uint8Array(n);

  for (let pass = 0; pass < 3; pass++) {
    let freeCount = 0;
    let maxChain = 1;

    // Bottom-up DP: placed[n-1] can only be blocked by nothing (it's last), so compute from n-1 down to 0
    for (let i = n - 1; i >= 0; i--) {
      const d = ALL_DIRS.indexOf(placed[i].dir);
      const { hitMaxDepth, blocked } = evalDir(i, d, depth);
      if (!blocked) {
        depth[i] = 1;
        freeCount++;
      } else {
        depth[i] = Math.min(255, hitMaxDepth + 1);
        if (depth[i] > maxChain) maxChain = depth[i];
      }
    }

    const score = computeDifficultyScore(freeCount / n, maxChain, density, n);
    if (Math.abs(score - target.targetScore) <= 2.5) break;

    const wantHarder = score < target.targetScore;
    const wantEasier = score > target.targetScore;

    for (let i = n - 2; i >= 0; i--) {
      const curD = ALL_DIRS.indexOf(placed[i].dir);
      const curEval = evalDir(i, curD, depth);
      const mask = validDirMask[i];

      let bestD = curD;
      let bestMetric = wantHarder
        ? (curEval.blocked ? 100 + curEval.hitMaxDepth * 15 : 0)
        : (curEval.blocked ? 0 : 100);

      for (let d = 0; d < 4; d++) {
        if (d === curD) continue;
        if ((mask & (1 << d)) === 0) continue;
        if (gazeCounts[d] >= maxGazeCap) continue;

        const ev = evalDir(i, d, depth);
        if (wantHarder) {
          if (!ev.blocked) continue;
          const newD = ev.hitMaxDepth + 1;
          if (newD > maxAllowedChain) continue;
          const m = 100 + Math.min(ev.hitMaxDepth, target.chainDepthTarget) * 15 - gazeCounts[d] * 0.5;
          if (m > bestMetric) {
            bestMetric = m;
            bestD = d;
          }
        } else if (wantEasier) {
          if (ev.blocked) continue;
          if (freeCount >= n - 2) continue;
          const m = 100 - gazeCounts[d] * 0.5;
          if (m > bestMetric) {
            bestMetric = m;
            bestD = d;
          }
        }
      }

      if (bestD !== curD) {
        const newEv = evalDir(i, bestD, depth);
        gazeCounts[curD]--;
        gazeCounts[bestD]++;
        placed[i].dir = ALL_DIRS[bestD];

        if (curEval.blocked && !newEv.blocked) {
          freeCount++;
          depth[i] = 1;
        } else if (!curEval.blocked && newEv.blocked) {
          if (freeCount > LEVEL_DESIGN_CONFIG.constraints.minInitiallyFree) {
            freeCount--;
            depth[i] = Math.min(255, newEv.hitMaxDepth + 1);
            if (depth[i] > maxChain) maxChain = depth[i];
          } else {
            // Revert to keep minInitiallyFree >= 2
            gazeCounts[bestD]--;
            gazeCounts[curD]++;
            placed[i].dir = ALL_DIRS[curD];
          }
        } else if (newEv.blocked) {
          depth[i] = Math.min(255, newEv.hitMaxDepth + 1);
          if (depth[i] > maxChain) maxChain = depth[i];
        }

        const curScore = computeDifficultyScore(freeCount / n, maxChain, density, n);
        if (wantHarder && curScore >= target.targetScore - 1.0) break;
        if (wantEasier && curScore <= target.targetScore + 1.0) break;
      }
    }
  }
}
