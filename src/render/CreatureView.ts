import Phaser from 'phaser';
import { Cell, Creature, Dir, DIR_VEC, JellyColor, ShapeKind } from '../core/types';
import { TrayMetrics } from './TrayView';

export type Expression = 'happy' | 'worried' | 'excited';

const GRADIENTS: Record<JellyColor, [string, string, string]> = {
  mint: ['#B9FFE7', '#7FE0C3', '#3CA187'],
  peach: ['#FFDBC9', '#FFB48A', '#E29B73'],
  lavender: ['#E8DEFF', '#B9A4FF', '#7D6AC0'],
  sky: ['#CCE5FF', '#7CC4FF', '#4C97CF'],
  lemon: ['#FFF0C5', '#FFE27A', '#E0C560'],
  coral: ['#FFDADB', '#FF7F8E', '#E46A79'],
};

interface Point {
  x: number;
  y: number;
}

function outlinePolygon(localCells: readonly Cell[]): Point[] {
  const occupied = new Set(localCells.map((c) => `${c.x},${c.y}`));
  const edges = new Map<string, Point>();

  for (const { x, y } of localCells) {
    if (!occupied.has(`${x},${y - 1}`)) edges.set(`${x},${y}`, { x: x + 1, y });
    if (!occupied.has(`${x + 1},${y}`)) edges.set(`${x + 1},${y}`, { x: x + 1, y: y + 1 });
    if (!occupied.has(`${x},${y + 1}`)) edges.set(`${x + 1},${y + 1}`, { x, y: y + 1 });
    if (!occupied.has(`${x - 1},${y}`)) edges.set(`${x},${y + 1}`, { x, y });
  }

  const firstKey = edges.keys().next().value as string;
  const [sx, sy] = firstKey.split(',').map(Number);
  const raw: Point[] = [];
  let cx = sx;
  let cy = sy;

  for (let guard = 0; guard < 100; guard++) {
    raw.push({ x: cx, y: cy });
    const next = edges.get(`${cx},${cy}`);
    if (!next) break;
    cx = next.x;
    cy = next.y;
    if (cx === sx && cy === sy) break;
  }

  const minimal: Point[] = [];
  const n = raw.length;
  for (let i = 0; i < n; i++) {
    const prev = raw[(i - 1 + n) % n];
    const curr = raw[i];
    const next = raw[(i + 1) % n];
    const cross =
      (curr.x - prev.x) * (next.y - curr.y) - (curr.y - prev.y) * (next.x - curr.x);
    if (cross !== 0) {
      minimal.push(curr);
    }
  }
  return minimal;
}

function pickFaceAnchor(
  localCells: readonly Cell[],
  kind: ShapeKind,
  dir: Dir,
  spanX: number,
  spanY: number,
  cellStep: number,
  cellGap: number,
): Point {
  const cellSize = cellStep - cellGap;

  if (spanX > 1 && spanY === 1 && (dir === 'left' || dir === 'right')) {
    const targetX = dir === 'left' ? 0 : spanX - 1;
    return { x: targetX * cellStep + cellSize / 2, y: cellSize / 2 };
  }
  if (spanY > 1 && spanX === 1 && (dir === 'up' || dir === 'down')) {
    const targetY = dir === 'up' ? 0 : spanY - 1;
    return { x: cellSize / 2, y: targetY * cellStep + cellSize / 2 };
  }
  if (kind === 'L') {
    const set = new Set(localCells.map((c) => `${c.x},${c.y}`));
    const corner =
      localCells.find((c) => {
        let neighbors = 0;
        if (set.has(`${c.x + 1},${c.y}`)) neighbors++;
        if (set.has(`${c.x - 1},${c.y}`)) neighbors++;
        if (set.has(`${c.x},${c.y + 1}`)) neighbors++;
        if (set.has(`${c.x},${c.y - 1}`)) neighbors++;
        return neighbors === 2;
      }) ?? localCells[0];
    return {
      x: corner.x * cellStep + cellSize / 2,
      y: corner.y * cellStep + cellSize / 2,
    };
  }

  return {
    x: (spanX * cellStep - cellGap) / 2,
    y: (spanY * cellStep - cellGap) / 2,
  };
}

/**
 * Bakes both the glossy jelly body AND the default happy face into one cached Canvas2D texture
 * so 100+ idle creatures render as lightweight Image sprites with zero per-creature Graphics.
 */
function buildCreatureTexture(
  scene: Phaser.Scene,
  key: string,
  localCells: readonly Cell[],
  kind: ShapeKind,
  color: JellyColor,
  dir: Dir,
  spanX: number,
  spanY: number,
  cellStep: number,
  cellGap: number,
): void {
  if (scene.textures.exists(key)) return;

  const cellSize = cellStep - cellGap;
  const f = cellSize / 47; // scale relative to 47px design cell
  const pad = Math.ceil(4 * f);
  const bodyW = spanX * cellStep - cellGap;
  const bodyH = spanY * cellStep - cellGap;
  const texW = Math.ceil(bodyW + pad * 2);
  const texH = Math.ceil(bodyH + pad * 2);

  const canvasTex = scene.textures.createCanvas(key, texW, texH);
  if (!canvasTex) return;
  const ctx = canvasTex.getContext();

  const poly = outlinePolygon(localCells);
  const inset = 2 * f;

  const pts: Point[] = poly.map((p) => ({
    x: pad + p.x * cellStep - (p.x === spanX ? cellGap : p.x > 0 ? cellGap * 0.5 : 0),
    y: pad + p.y * cellStep - (p.y === spanY ? cellGap : p.y > 0 ? cellGap * 0.5 : 0),
  }));

  const n = pts.length;
  const insetPts: Point[] = [];
  const isConvex: boolean[] = [];

  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const curr = pts[i];
    const next = pts[(i + 1) % n];

    const d1x = Math.sign(curr.x - prev.x);
    const d1y = Math.sign(curr.y - prev.y);
    const d2x = Math.sign(next.x - curr.x);
    const d2y = Math.sign(next.y - curr.y);

    const n1x = -d1y;
    const n1y = d1x;
    const n2x = -d2y;
    const n2y = d2x;

    insetPts.push({
      x: curr.x + (n1x + n2x) * inset,
      y: curr.y + (n1y + n2y) * inset,
    });

    const cross = d1x * d2y - d1y * d2x;
    isConvex.push(cross > 0);
  }

  const convexR = Math.min(20 * f, cellSize * 0.42);
  const concaveR = Math.min(8 * f, cellSize * 0.18);

  const tracePath = () => {
    ctx.beginPath();
    const last = insetPts[n - 1];
    const first = insetPts[0];
    ctx.moveTo((last.x + first.x) / 2, (last.y + first.y) / 2);
    for (let i = 0; i < n; i++) {
      const curr = insetPts[i];
      const next = insetPts[(i + 1) % n];
      const r = isConvex[i] ? convexR : concaveR;
      ctx.arcTo(curr.x, curr.y, next.x, next.y, r);
    }
    ctx.closePath();
  };

  const [c0, c1, c2] = GRADIENTS[color];
  const gx = pad + bodyW * 0.35;
  const gy = pad + bodyH * 0.28;
  const gr = Math.max(bodyW, bodyH) * 0.72;
  const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
  grad.addColorStop(0, c0);
  grad.addColorStop(0.55, c1);
  grad.addColorStop(1, c2);

  tracePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Glossy top highlight
  ctx.save();
  tracePath();
  ctx.clip();
  const topY = Math.min(...localCells.map((c) => c.y));
  const topRowCells = localCells.filter((c) => c.y === topY);
  const topMinX = Math.min(...topRowCells.map((c) => c.x));
  const topSpanX = Math.max(...topRowCells.map((c) => c.x)) - topMinX + 1;
  const hlCx = pad + (topMinX + topSpanX * 0.38) * cellStep;
  const hlCy = pad + topY * cellStep + 9.5 * f;
  const hlRx = Math.min(26 * f, topSpanX * cellSize * 0.24);
  const hlRy = 3.2 * f;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
  ctx.beginPath();
  ctx.ellipse(hlCx, hlCy, hlRx, hlRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outer 3px plum stroke
  tracePath();
  ctx.lineWidth = Math.max(1.8, 2.8 * f);
  ctx.strokeStyle = '#3B2A4D';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Baked happy face
  const anchor = pickFaceAnchor(localCells, kind, dir, spanX, spanY, cellStep, cellGap);
  const vec = DIR_VEC[dir];
  const cx = pad + anchor.x + vec.x * cellSize * 0.12;
  const cy = pad + anchor.y + vec.y * cellSize * 0.12;

  const eyeSpacing = 7.4 * f;
  const eyeY = cy - 1 * f;
  const eyeR = 5.4 * f;
  const pupilR = 3.1 * f;
  const gazeShift = 2.2 * f;

  // Blush
  ctx.fillStyle = 'rgba(255, 127, 142, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx - eyeSpacing - 2 * f, eyeY + 6 * f, 3 * f, 1.6 * f, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx + eyeSpacing + 2 * f, eyeY + 6 * f, 3 * f, 1.6 * f, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const ex of [cx - eyeSpacing, cx + eyeSpacing]) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();

    const px = ex + vec.x * gazeShift;
    const py = eyeY + vec.y * gazeShift;
    ctx.fillStyle = '#3B2A4D';
    ctx.beginPath();
    ctx.arc(px, py, pupilR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(px - 1 * f, py - 1 * f, 1.2 * f, 0, Math.PI * 2);
    ctx.fill();
  }

  // Smile
  const mouthY = cy + 8 * f;
  ctx.strokeStyle = '#3B2A4D';
  ctx.lineWidth = Math.max(1.5, 2.1 * f);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 4 * f, mouthY);
  ctx.quadraticCurveTo(cx, mouthY + 3.4 * f, cx + 4 * f, mouthY);
  ctx.stroke();

  canvasTex.refresh();
}

export class CreatureView {
  readonly creature: Creature;
  readonly container: Phaser.GameObjects.Container;
  readonly baseAngle: number;
  readonly baseX: number;
  readonly baseY: number;
  readonly phase: number;
  idleEnabled = true;

  private readonly scene: Phaser.Scene;
  private readonly metrics: TrayMetrics;
  private readonly spanX: number;
  private readonly spanY: number;
  private readonly localCells: Cell[];
  private readonly shapeSig: string;
  private readonly bodyImage: Phaser.GameObjects.Image;
  private readonly cellScale: number;
  private overlayGraphics?: Phaser.GameObjects.Graphics;
  private hintRing?: Phaser.GameObjects.Graphics;
  private hintTween?: Phaser.Tweens.Tween;
  private expression: Expression = 'happy';

  constructor(scene: Phaser.Scene, creature: Creature, metrics: TrayMetrics) {
    this.scene = scene;
    this.creature = creature;
    this.metrics = metrics;
    this.cellScale = metrics.cellSize / 47;
    this.phase = Math.random() * Math.PI * 2;

    const minX = Math.min(...creature.cells.map((c) => c.x));
    const maxX = Math.max(...creature.cells.map((c) => c.x));
    const minY = Math.min(...creature.cells.map((c) => c.y));
    const maxY = Math.max(...creature.cells.map((c) => c.y));
    this.spanX = maxX - minX + 1;
    this.spanY = maxY - minY + 1;

    this.localCells = creature.cells.map((c) => ({ x: c.x - minX, y: c.y - minY }));
    this.shapeSig = this.localCells
      .map((c) => `${c.x}_${c.y}`)
      .sort()
      .join('-');

    const texKey = this.ensureTexture(creature.dir);

    const bboxLeft = metrics.innerLeft + minX * metrics.cellStep;
    const bboxTop = metrics.innerTop + minY * metrics.cellStep;
    const bodyW = this.spanX * metrics.cellStep - metrics.cellGap;
    const bodyH = this.spanY * metrics.cellStep - metrics.cellGap;

    const vec = DIR_VEC[creature.dir];
    const leanPx = 1.4 * this.cellScale;
    this.baseX = bboxLeft + bodyW / 2 + vec.x * leanPx;
    this.baseY = bboxTop + bodyH / 2 + vec.y * leanPx;
    this.baseAngle = creature.dir === 'right' ? 1.5 : creature.dir === 'left' ? -1.5 : 0;

    this.container = scene.add.container(this.baseX, this.baseY);
    this.container.setAngle(this.baseAngle);

    this.bodyImage = scene.add.image(0, 0, texKey);
    this.bodyImage.setAlpha(0.95);
    this.container.add(this.bodyImage);
  }

  private ensureTexture(dir: Dir): string {
    const texKey = `jelly_${this.creature.color}_${this.shapeSig}_${dir}_${Math.round(this.metrics.cellStep)}`;
    buildCreatureTexture(
      this.scene,
      texKey,
      this.localCells,
      this.creature.kind,
      this.creature.color,
      dir,
      this.spanX,
      this.spanY,
      this.metrics.cellStep,
      this.metrics.cellGap,
    );
    return texKey;
  }

  setHinted(active: boolean): void {
    this.hintTween?.stop();
    if (!active) {
      this.hintRing?.setVisible(false);
      return;
    }

    if (!this.hintRing) {
      const bodyW = this.spanX * this.metrics.cellStep - this.metrics.cellGap;
      const bodyH = this.spanY * this.metrics.cellStep - this.metrics.cellGap;
      this.hintRing = this.scene.add.graphics();
      this.hintRing.lineStyle(3.5 * this.cellScale, 0xffe27a, 0.95);
      this.hintRing.strokeRoundedRect(
        -bodyW / 2 - 4 * this.cellScale,
        -bodyH / 2 - 4 * this.cellScale,
        bodyW + 8 * this.cellScale,
        bodyH + 8 * this.cellScale,
        18 * this.cellScale,
      );
      this.container.add(this.hintRing);
    }

    this.hintRing.setVisible(true);
    this.hintRing.setAlpha(1);
    this.hintTween = this.scene.tweens.add({
      targets: this.hintRing,
      alpha: 0.35,
      duration: 450,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  updateDirection(nextDir: Dir): void {
    this.creature.dir = nextDir;
    const texKey = this.ensureTexture(nextDir);
    this.bodyImage.setTexture(texKey);
  }

  setExpression(expr: Expression): void {
    if (this.expression === expr) return;
    this.expression = expr;

    if (expr === 'happy') {
      this.overlayGraphics?.setVisible(false);
      return;
    }

    if (!this.overlayGraphics) {
      this.overlayGraphics = this.scene.add.graphics();
      this.container.add(this.overlayGraphics);
    }

    const g = this.overlayGraphics;
    g.clear();
    g.setVisible(true);

    const f = this.cellScale;
    const bodyW = this.spanX * this.metrics.cellStep - this.metrics.cellGap;
    const bodyH = this.spanY * this.metrics.cellStep - this.metrics.cellGap;
    const anchor = pickFaceAnchor(
      this.localCells,
      this.creature.kind,
      this.creature.dir,
      this.spanX,
      this.spanY,
      this.metrics.cellStep,
      this.metrics.cellGap,
    );
    const vec = DIR_VEC[this.creature.dir];
    const cx = anchor.x - bodyW / 2 + vec.x * this.metrics.cellSize * 0.12;
    const cy = anchor.y - bodyH / 2 + vec.y * this.metrics.cellSize * 0.12;
    const eyeSpacing = 7.4 * f;
    const eyeY = cy - 1 * f;

    if (expr === 'worried') {
      // Worried eyebrows + sweat drop overlaid cleanly over the baked happy eyes
      g.lineStyle(2 * f, 0x3b2a4d, 1);
      g.beginPath();
      g.moveTo(cx - eyeSpacing - 4 * f, eyeY - 6 * f);
      g.lineTo(cx - eyeSpacing + 3 * f, eyeY - 8 * f);
      g.moveTo(cx + eyeSpacing + 4 * f, eyeY - 6 * f);
      g.lineTo(cx + eyeSpacing - 3 * f, eyeY - 8 * f);
      g.strokePath();

      const sx = cx + eyeSpacing + 7.5 * f;
      const sy = eyeY - 9.5 * f;
      g.fillStyle(0x7cc4ff, 1);
      g.fillCircle(sx, sy + 2.2 * f, 2.2 * f);
      g.fillTriangle(sx, sy - 2 * f, sx - 2.1 * f, sy + 2 * f, sx + 2.1 * f, sy + 2 * f);
      g.lineStyle(1.2 * f, 0x3b2a4d, 1);
      g.strokeCircle(sx, sy + 2.2 * f, 2.2 * f);
    }
  }

  pauseIdle(): void {
    this.idleEnabled = false;
  }

  resumeIdle(): void {
    this.idleEnabled = true;
    this.container.setScale(1, 1);
  }

  destroy(): void {
    this.idleEnabled = false;
    this.hintTween?.stop();
    this.container.destroy(true);
  }
}
