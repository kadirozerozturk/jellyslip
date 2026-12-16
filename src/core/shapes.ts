export type ShapeKind =
  | 'Dot'
  | 'Domino'
  | 'I3'
  | 'L3'
  | 'I4'
  | 'O'
  | 'L4'
  | 'T4'
  | 'S4'
  | 'I5'
  | 'L5'
  | 'P5'
  | 'U5'
  | 'Plus5'
  | 'W5'
  | 'V5'
  | 'R6'
  | 'L6'
  | 'S6'
  | 'T6';

export interface GridPoint {
  x: number;
  y: number;
}

export interface ShapeOrientation {
  kind: ShapeKind;
  cellCount: number;
  cells: readonly GridPoint[];
  spanX: number;
  spanY: number;
  faceCell: GridPoint;
  sig: string;
}

const BASE_SHAPES: Record<ShapeKind, readonly [number, number][]> = {
  // 1 cell
  Dot: [[0, 0]],
  // 2 cells
  Domino: [[0, 0], [1, 0]],
  // 3 cells
  I3: [[0, 0], [1, 0], [2, 0]],
  L3: [[0, 0], [1, 0], [0, 1]],
  // 4 cells
  I4: [[0, 0], [1, 0], [2, 0], [3, 0]],
  O: [[0, 0], [1, 0], [0, 1], [1, 1]],
  L4: [[0, 0], [0, 1], [0, 2], [1, 2]],
  T4: [[0, 0], [1, 0], [2, 0], [1, 1]],
  S4: [[0, 0], [1, 0], [1, 1], [2, 1]],
  // 5 cells
  I5: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]],
  L5: [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]],
  P5: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]],
  U5: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
  Plus5: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
  W5: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]],
  V5: [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]],
  // 6 cells
  R6: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
  L6: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [1, 4]],
  S6: [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2], [3, 2]],
  T6: [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2], [1, 3]],
};

export function normalizeSignature(cells: readonly GridPoint[]): {
  normalized: GridPoint[];
  sig: string;
  spanX: number;
  spanY: number;
} {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of cells) {
    if (c.x < minX) minX = c.x;
    if (c.y < minY) minY = c.y;
    if (c.x > maxX) maxX = c.x;
    if (c.y > maxY) maxY = c.y;
  }
  const normalized = cells
    .map((c) => ({ x: c.x - minX, y: c.y - minY }))
    .sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));
  const sig = normalized.map((c) => `${c.x},${c.y}`).join(';');
  return {
    normalized,
    sig,
    spanX: maxX - minX + 1,
    spanY: maxY - minY + 1,
  };
}

function computeCentroidCell(cells: readonly GridPoint[]): GridPoint {
  let sx = 0;
  let sy = 0;
  for (const c of cells) {
    sx += c.x;
    sy += c.y;
  }
  const cx = sx / cells.length;
  const cy = sy / cells.length;

  let best = cells[0];
  let bestDist = Infinity;
  for (const c of cells) {
    const d = (c.x - cx) * (c.x - cx) + (c.y - cy) * (c.y - cy);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best;
}

function buildOrientations(kind: ShapeKind): ShapeOrientation[] {
  const base = BASE_SHAPES[kind].map(([x, y]) => ({ x, y }));
  const seen = new Set<string>();
  const list: ShapeOrientation[] = [];

  for (const mirror of [1, -1]) {
    let cur = base.map((p) => ({ x: p.x * mirror, y: p.y }));
    for (let rot = 0; rot < 4; rot++) {
      const { normalized, sig, spanX, spanY } = normalizeSignature(cur);
      if (!seen.has(sig)) {
        seen.add(sig);
        list.push({
          kind,
          cellCount: normalized.length,
          cells: normalized,
          spanX,
          spanY,
          faceCell: computeCentroidCell(normalized),
          sig,
        });
      }
      // Rotate 90 degrees clockwise: (x, y) -> (-y, x)
      cur = cur.map((p) => ({ x: -p.y, y: p.x }));
    }
  }
  return list;
}

export const ALL_SHAPES = Object.keys(BASE_SHAPES) as ShapeKind[];

export const SHAPE_CATALOG: Record<ShapeKind, readonly ShapeOrientation[]> = (() => {
  const out = {} as Record<ShapeKind, readonly ShapeOrientation[]>;
  for (const kind of ALL_SHAPES) {
    out[kind] = buildOrientations(kind);
  }
  return out;
})();

export const SHAPE_SIZE: Record<ShapeKind, number> = (() => {
  const out = {} as Record<ShapeKind, number>;
  for (const kind of ALL_SHAPES) {
    out[kind] = BASE_SHAPES[kind].length;
  }
  return out;
})();

export const SHAPES_BY_SIZE: Record<number, readonly ShapeKind[]> = (() => {
  const out: Record<number, ShapeKind[]> = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] };
  for (const kind of ALL_SHAPES) {
    out[SHAPE_SIZE[kind]].push(kind);
  }
  return out;
})();

export const SIG_TO_SHAPE: ReadonlyMap<string, ShapeKind> = (() => {
  const map = new Map<string, ShapeKind>();
  for (const kind of ALL_SHAPES) {
    for (const ori of SHAPE_CATALOG[kind]) {
      map.set(ori.sig, kind);
    }
  }
  return map;
})();
