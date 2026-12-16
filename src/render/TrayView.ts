import Phaser from 'phaser';
import { Creature, Dir } from '../core/types';

export interface TrayMetrics {
  centerX: number;
  centerY: number;
  outerW: number;
  outerH: number;
  innerLeft: number;
  innerTop: number;
  innerW: number;
  innerH: number;
  cellStep: number;
  cellSize: number;
  cellGap: number;
  unit: number; // proportional scale relative to 344px baseline
}

export function holeKey(edge: Dir, lane: number): string {
  return `${edge}:${lane}`;
}

export function creatureExitLanes(creature: Creature): { edge: Dir; lanes: number[] } {
  const lanes = new Set<number>();
  if (creature.dir === 'up' || creature.dir === 'down') {
    for (const c of creature.cells) lanes.add(c.x);
  } else {
    for (const c of creature.cells) lanes.add(c.y);
  }
  return { edge: creature.dir, lanes: Array.from(lanes).sort((a, b) => a - b) };
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export class TrayView {
  readonly container: Phaser.GameObjects.Container;
  readonly metrics: TrayMetrics;
  private readonly scene: Phaser.Scene;

  constructor(
    scene: Phaser.Scene,
    centerX: number,
    centerY: number,
    maxW: number,
    maxH: number,
    gridW: number,
    gridH: number,
    creatures: readonly Creature[],
  ) {
    this.scene = scene;
    this.container = scene.add.container(0, 0);

    // Base unit scaled from the 344px design reference
    const baseRef = Math.min(maxW, maxH);
    const unit = baseRef / 344;
    const border = 4 * unit;
    const pad = 16 * unit;
    const availW = maxW - (border + pad) * 2;
    const availH = maxH - (border + pad) * 2;

    // Keep square cells that auto-fit inside (availW, availH)
    const gapRatio = 0.078;
    const cellStep = Math.min(availW / gridW, availH / gridH);
    const cellGap = Math.max(1.5, cellStep * gapRatio);
    const cellSize = cellStep - cellGap;

    const innerW = gridW * cellStep - cellGap;
    const innerH = gridH * cellStep - cellGap;
    const outerW = innerW + (border + pad) * 2;
    const outerH = innerH + (border + pad) * 2;
    const innerLeft = centerX - innerW / 2;
    const innerTop = centerY - innerH / 2;

    this.metrics = {
      centerX,
      centerY,
      outerW,
      outerH,
      innerLeft,
      innerTop,
      innerW,
      innerH,
      cellStep,
      cellSize,
      cellGap,
      unit,
    };

    this.drawBakedTrayFrame(gridW, gridH);
    void creatures;
  }

  private drawBakedTrayFrame(gridW: number, gridH: number): void {
    const { centerX, centerY, outerW, outerH, innerLeft, innerTop, cellStep, cellSize, unit } =
      this.metrics;

    const shadowPadX = Math.ceil(12 * unit);
    const shadowPadTop = Math.ceil(6 * unit);
    const shadowPadBottom = Math.ceil(24 * unit);
    const texW = Math.ceil(outerW + shadowPadX * 2);
    const texH = Math.ceil(outerH + shadowPadTop + shadowPadBottom);

    const texKey = `tray_${gridW}x${gridH}_${Math.round(outerW)}x${Math.round(outerH)}`;
    if (!this.scene.textures.exists(texKey)) {
      const canvasTex = this.scene.textures.createCanvas(texKey, texW, texH);
      if (canvasTex) {
        const ctx = canvasTex.getContext();
        const left = shadowPadX;
        const top = shadowPadTop;
        const outerRadius = 32 * unit;

        // Soft plum drop shadow
        const shadowLayers = [
          { dy: 16 * unit, expand: 8 * unit, alpha: 0.04 },
          { dy: 12 * unit, expand: 4 * unit, alpha: 0.06 },
          { dy: 8 * unit, expand: 1 * unit, alpha: 0.07 },
        ];
        for (const s of shadowLayers) {
          ctx.fillStyle = `rgba(59, 42, 77, ${s.alpha})`;
          roundRectPath(
            ctx,
            left - s.expand / 2,
            top + s.dy - s.expand / 2,
            outerW + s.expand,
            outerH + s.expand,
            outerRadius + s.expand * 0.3,
          );
          ctx.fill();
        }

        // Frosted pastel acrylic fill
        ctx.fillStyle = 'rgba(255, 251, 255, 0.8)';
        roundRectPath(ctx, left, top, outerW, outerH, outerRadius);
        ctx.fill();

        // Inner top specular highlight
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.lineWidth = 3 * unit;
        ctx.beginPath();
        ctx.moveTo(left + outerRadius, top + 3.5 * unit);
        ctx.lineTo(left + outerW - outerRadius, top + 3.5 * unit);
        ctx.stroke();

        // Outer 4px plum border
        ctx.strokeStyle = '#3B2A4D';
        ctx.lineWidth = 4 * unit;
        roundRectPath(ctx, left, top, outerW, outerH, outerRadius);
        ctx.stroke();

        // Grid cells
        const cellRadius = Math.max(3, (12 / 47) * cellSize);
        const relInnerLeft = left + (innerLeft - (centerX - outerW / 2));
        const relInnerTop = top + (innerTop - (centerY - outerH / 2));
        ctx.fillStyle = 'rgba(248, 240, 227, 0.72)';
        ctx.strokeStyle = 'rgba(213, 190, 234, 0.9)';
        ctx.lineWidth = Math.max(1, 1 * unit);

        for (let gy = 0; gy < gridH; gy++) {
          for (let gx = 0; gx < gridW; gx++) {
            const cx = relInnerLeft + gx * cellStep;
            const cy = relInnerTop + gy * cellStep;
            roundRectPath(ctx, cx, cy, cellSize, cellSize, cellRadius);
            ctx.fill();
            ctx.stroke();
          }
        }

        canvasTex.refresh();
      }
    }

    const imgX = centerX - outerW / 2 - shadowPadX + texW / 2;
    const imgY = centerY - outerH / 2 - shadowPadTop + texH / 2;
    const trayImg = this.scene.add.image(imgX, imgY, texKey);
    this.container.add(trayImg);
  }

  refreshExitHoles(_creatures: readonly Creature[]): void {
    // No fixed exit holes in logic/visuals; board edges act as dynamic exits.
  }

  gulp(edge: Dir, lanes: readonly number[]): void {
    if (lanes.length === 0) return;
    const { centerX, centerY, outerW, outerH, innerLeft, innerTop, cellStep, cellSize, unit } =
      this.metrics;
    const halfW = outerW / 2;
    const halfH = outerH / 2;
    const isHorizontalEdge = edge === 'up' || edge === 'down';

    const minLane = Math.min(...lanes);
    const maxLane = Math.max(...lanes);
    const spanLen = Math.max(cellSize * 0.72, (maxLane - minLane) * cellStep + cellSize - 4 * unit);

    let gx = centerX;
    let gy = centerY;
    if (isHorizontalEdge) {
      gx = (innerLeft + minLane * cellStep + innerLeft + maxLane * cellStep + cellSize) / 2;
      gy = edge === 'up' ? centerY - halfH : centerY + halfH;
    } else {
      gx = edge === 'left' ? centerX - halfW : centerX + halfW;
      gy = (innerTop + minLane * cellStep + innerTop + maxLane * cellStep + cellSize) / 2;
    }

    const w = isHorizontalEdge ? spanLen : 8 * unit;
    const h = isHorizontalEdge ? 8 * unit : spanLen;

    const pulse = this.scene.add.graphics({ x: gx, y: gy });
    pulse.fillStyle(0x7cc4ff, 0.85);
    pulse.fillRoundedRect(-w / 2, -h / 2, w, h, 4 * unit);
    pulse.lineStyle(2 * unit, 0x3b2a4d, 0.9);
    pulse.strokeRoundedRect(-w / 2, -h / 2, w, h, 4 * unit);
    this.container.add(pulse);

    this.scene.tweens.add({
      targets: pulse,
      scaleX: 1.15,
      scaleY: 1.15,
      alpha: 0,
      duration: 320,
      ease: 'Quad.easeOut',
      onComplete: () => pulse.destroy(),
    });
  }

  holeWorldPos(edge: Dir, lane: number): { x: number; y: number } {
    const { centerX, centerY, outerW, outerH, innerLeft, innerTop, cellStep, cellSize } =
      this.metrics;
    const halfW = outerW / 2;
    const halfH = outerH / 2;
    if (edge === 'up') {
      return { x: innerLeft + lane * cellStep + cellSize / 2, y: centerY - halfH };
    }
    if (edge === 'down') {
      return { x: innerLeft + lane * cellStep + cellSize / 2, y: centerY + halfH };
    }
    if (edge === 'left') {
      return { x: centerX - halfW, y: innerTop + lane * cellStep + cellSize / 2 };
    }
    return { x: centerX + halfW, y: innerTop + lane * cellStep + cellSize / 2 };
  }

  worldToCell(wx: number, wy: number, gridW: number, gridH: number): { x: number; y: number } | null {
    const { innerLeft, innerTop, cellStep } = this.metrics;
    const gx = Math.floor((wx - innerLeft) / cellStep);
    const gy = Math.floor((wy - innerTop) / cellStep);
    if (gx < 0 || gx >= gridW || gy < 0 || gy >= gridH) return null;
    return { x: gx, y: gy };
  }

  destroy(): void {
    this.container.destroy(true);
  }
}
