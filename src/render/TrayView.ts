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

interface GateVisual {
  container: Phaser.GameObjects.Container;
  glow: Phaser.GameObjects.Graphics;
  edge: Dir;
  startLane: number;
  endLane: number;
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
  private readonly gates = new Map<string, GateVisual>();
  private readonly lanePos = new Map<string, { x: number; y: number }>();
  private gateContainerLayer?: Phaser.GameObjects.Container;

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
    this.gateContainerLayer = this.scene.add.container(0, 0);
    this.container.add(this.gateContainerLayer);
    this.drawExitGates(creatures);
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

  refreshExitHoles(creatures: readonly Creature[]): void {
    this.gateContainerLayer?.removeAll(true);
    this.gates.clear();
    this.lanePos.clear();
    this.drawExitGates(creatures);
  }

  private drawExitGates(creatures: readonly Creature[]): void {
    const lanesByEdge: Record<Dir, Set<number>> = {
      up: new Set<number>(),
      down: new Set<number>(),
      left: new Set<number>(),
      right: new Set<number>(),
    };

    for (const creature of creatures) {
      const { edge, lanes } = creatureExitLanes(creature);
      for (const lane of lanes) {
        lanesByEdge[edge].add(lane);
      }
    }

    const { centerX, centerY, outerW, outerH, innerLeft, innerTop, cellStep, cellSize, unit } =
      this.metrics;
    const halfW = outerW / 2;
    const halfH = outerH / 2;
    const wallThickness = 8 * unit;
    const capRadius = 3.2 * unit;

    for (const edge of ['up', 'down', 'left', 'right'] as const) {
      const sorted = Array.from(lanesByEdge[edge]).sort((a, b) => a - b);
      if (sorted.length === 0) continue;

      // Merge consecutive lanes into contiguous doorway spans
      const spans: { startLane: number; endLane: number }[] = [];
      let start = sorted[0];
      let prev = sorted[0];
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i] === prev + 1) {
          prev = sorted[i];
        } else {
          spans.push({ startLane: start, endLane: prev });
          start = sorted[i];
          prev = sorted[i];
        }
      }
      spans.push({ startLane: start, endLane: prev });

      const isHorizontalEdge = edge === 'up' || edge === 'down';

      for (const span of spans) {
        const spanLen =
          (span.endLane - span.startLane) * cellStep + cellSize - 4 * unit;
        const gateLen = Math.max(cellSize * 0.72, spanLen);

        let gx = centerX;
        let gy = centerY;

        if (isHorizontalEdge) {
          const firstStart = innerLeft + span.startLane * cellStep;
          const lastEnd = innerLeft + span.endLane * cellStep + cellSize;
          gx = (firstStart + lastEnd) / 2;
          gy = edge === 'up' ? centerY - halfH : centerY + halfH;
        } else {
          const firstStart = innerTop + span.startLane * cellStep;
          const lastEnd = innerTop + span.endLane * cellStep + cellSize;
          gx = edge === 'left' ? centerX - halfW : centerX + halfW;
          gy = (firstStart + lastEnd) / 2;
        }

        const w = isHorizontalEdge ? gateLen : wallThickness;
        const h = isHorizontalEdge ? wallThickness : gateLen;

        const gateContainer = this.scene.add.container(gx, gy);

        // 1. Cut out the plum tray border cleanly so it forms an open doorway
        const cutout = this.scene.add.graphics();
        cutout.fillStyle(0xfff9f1, 1);
        cutout.fillRect(-w / 2, -h / 2, w, h);

        // 2. Soft recessed doorway threshold inside the opening
        const threshold = this.scene.add.graphics();
        const tInset = 1.5 * unit;
        const tw = isHorizontalEdge ? w : w - tInset * 2;
        const th = isHorizontalEdge ? h - tInset * 2 : h;
        threshold.fillStyle(0xdfd0f0, 0.72);
        threshold.fillRoundedRect(-tw / 2, -th / 2, tw, th, 3 * unit);
        threshold.lineStyle(Math.max(1, 1.5 * unit), 0xb89fd4, 0.9);
        threshold.strokeRoundedRect(-tw / 2, -th / 2, tw, th, 3 * unit);

        // 3. Rounded Deep Plum end-posts where the tray border meets the doorway
        const posts = this.scene.add.graphics();
        posts.fillStyle(0x3b2a4d, 1);
        if (isHorizontalEdge) {
          posts.fillCircle(-w / 2, 0, capRadius);
          posts.fillCircle(w / 2, 0, capRadius);
        } else {
          posts.fillCircle(0, -h / 2, capRadius);
          posts.fillCircle(0, h / 2, capRadius);
        }

        // 4. Sky-blue gulp glow overlay
        const glow = this.scene.add.graphics();
        glow.fillStyle(0x7cc4ff, 0.88);
        glow.fillRoundedRect(-tw / 2 - 2 * unit, -th / 2 - 2 * unit, tw + 4 * unit, th + 4 * unit, 4 * unit);
        glow.setAlpha(0);

        gateContainer.add([cutout, threshold, glow, posts]);
        (this.gateContainerLayer ?? this.container).add(gateContainer);

        const gateVisual: GateVisual = {
          container: gateContainer,
          glow,
          edge,
          startLane: span.startLane,
          endLane: span.endLane,
        };

        for (let lane = span.startLane; lane <= span.endLane; lane++) {
          const key = holeKey(edge, lane);
          this.gates.set(key, gateVisual);
          const lx = isHorizontalEdge ? innerLeft + lane * cellStep + cellSize / 2 : gx;
          const ly = isHorizontalEdge ? gy : innerTop + lane * cellStep + cellSize / 2;
          this.lanePos.set(key, { x: lx, y: ly });
        }
      }
    }
  }

  gulp(edge: Dir, lanes: readonly number[]): void {
    const pulsed = new Set<GateVisual>();
    for (const lane of lanes) {
      const gate = this.gates.get(holeKey(edge, lane));
      if (!gate || pulsed.has(gate)) continue;
      pulsed.add(gate);

      gate.glow.setAlpha(1);
      this.scene.tweens.killTweensOf([gate.container, gate.glow]);
      this.scene.tweens.add({
        targets: gate.container,
        scaleX: 1.06,
        scaleY: 1.06,
        duration: 130,
        yoyo: true,
        ease: 'Back.easeOut',
      });
      this.scene.tweens.add({
        targets: gate.glow,
        alpha: 0,
        duration: 320,
        ease: 'Quad.easeOut',
      });
    }
  }

  holeWorldPos(edge: Dir, lane: number): { x: number; y: number } | null {
    return this.lanePos.get(holeKey(edge, lane)) ?? null;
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
    this.gates.clear();
    this.lanePos.clear();
  }
}
