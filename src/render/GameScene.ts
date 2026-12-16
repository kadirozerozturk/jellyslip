import Phaser from 'phaser';
import { STUCK_AFTER_BLOCKED } from '../config';
import { GameState } from '../core/gameState';
import { getHint, shuffleEyes } from '../core/powerups';
import { SeededRng } from '../core/rng';
import { Creature, Dir } from '../core/types';
import { getLevel } from '../levels/levelProvider';
import { IAnalyticsService } from '../services/analytics/Analytics';
import { AudioManager } from '../services/audio';
import { HapticsManager } from '../services/haptics';
import { GameplayHud } from '../ui/screens/GameplayHud';
import { CreatureView } from './CreatureView';
import { spawnBlockedFeedback, spawnExitDroplets, spawnExitRipple, spawnWinConfetti } from './fx';
import { creatureExitLanes, TrayView } from './TrayView';
import { blockedWobble, blockerSquish, pressSquash, slideOut } from './tweens';

export interface GameSceneData {
  hud: GameplayHud;
  dpr: number;
  initialLevelNumber: number;
  audio: AudioManager;
  haptics: HapticsManager;
  analytics: IAnalyticsService;
  getAdaptiveMultiplier: () => number;
  onWin: (
    levelNumber: number,
    stars: 1 | 2 | 3,
    perf: { blockedTaps: number; creatureCount: number; durationSec: number },
  ) => void;
}

export class GameScene extends Phaser.Scene {
  private hud!: GameplayHud;
  private audio!: AudioManager;
  private haptics!: HapticsManager;
  private analytics!: IAnalyticsService;
  private getAdaptiveMultiplier!: () => number;
  private onWin!: GameSceneData['onWin'];
  private dpr = 1;
  private levelNumber = 1;
  private levelStartTime = 0;
  private state!: GameState;
  private trayView?: TrayView;
  private creatureViews = new Map<string, CreatureView>();
  private creatureIndexById = new Map<string, number>();
  private occGrid = new Int16Array(0);
  private animating = new Set<string>();
  private winPending = false;
  private hintedId: string | null = null;
  private shuffleCount = 0;

  // Pinch-zoom, pan & swipe-to-slide state
  private zoomEnabled = false;
  private maxZoom = 1;
  private isPanning = false;
  private gestureConsumed = false;
  private panStartX = 0;
  private panStartY = 0;
  private camStartScrollX = 0;
  private camStartScrollY = 0;
  private tapCandidateId: string | null = null;
  private lastPinchDist = 0;

  constructor() {
    super('GameScene');
  }

  init(data: GameSceneData): void {
    this.hud = data.hud;
    this.dpr = data.dpr;
    this.levelNumber = data.initialLevelNumber;
    this.audio = data.audio;
    this.haptics = data.haptics;
    this.analytics = data.analytics;
    this.getAdaptiveMultiplier = data.getAdaptiveMultiplier;
    this.onWin = data.onWin;
  }

  create(): void {
    this.input.addPointer(1);
    this.loadLevel(this.levelNumber);

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.handlePointerDown(pointer);
    });
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      this.handlePointerMove(pointer);
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      this.handlePointerUp(pointer);
    });
    this.input.on('pointerupoutside', (pointer: Phaser.Input.Pointer) => {
      this.handlePointerUp(pointer);
    });
    this.input.on(
      'wheel',
      (
        _pointer: Phaser.Input.Pointer,
        _currentlyOver: unknown,
        _dx: number,
        dy: number,
      ) => {
        if (!this.zoomEnabled || this.hud.isModalOpen()) return;
        const cam = this.cameras.main;
        const nextZoom = Phaser.Math.Clamp(cam.zoom - dy * 0.0015, 1, this.maxZoom);
        cam.setZoom(nextZoom);
        this.clampCameraScroll();
        this.hud.setFitVisible(cam.zoom > 1.05);
      },
    );
  }

  update(time: number): void {
    if (this.creatureViews.size === 0) return;
    const t = time * 0.003;
    for (const view of this.creatureViews.values()) {
      if (!view.idleEnabled) continue;
      const wave = 0.5 + 0.5 * Math.sin(t + view.phase);
      view.container.setScale(1 + wave * 0.018, 1 - wave * 0.024);
    }
  }

  setDpr(dpr: number): void {
    this.dpr = dpr;
    this.relayout();
  }

  startLevel(levelNumber: number): void {
    this.loadLevel(levelNumber);
  }

  restartLevel(): void {
    this.loadLevel(this.levelNumber);
  }

  private loadLevel(levelNumber: number): void {
    this.levelNumber = Math.max(1, levelNumber);
    this.winPending = false;
    this.hintedId = null;
    this.shuffleCount = 0;
    this.animating.clear();
    this.levelStartTime = performance.now();

    const mult = this.getAdaptiveMultiplier ? this.getAdaptiveMultiplier() : 1;
    const level = getLevel(this.levelNumber, mult);
    this.state = new GameState(level);

    this.hud.hideModal();
    this.hud.setLevel(this.levelNumber);
    this.hud.setProgress(0, this.state.stars());
    this.hud.refreshCounts();

    this.analytics.track('level_start', {
      level: this.levelNumber,
      gridW: level.gridW,
      gridH: level.gridH,
      creatures: level.creatures.length,
    });

    this.buildBoard();
  }

  relayout(): void {
    if (!this.state) return;
    this.buildBoard();
  }

  private buildBoard(): void {
    this.clearBoard();

    const cam = this.cameras.main;
    cam.setZoom(1);
    cam.setScroll(0, 0);

    const slot = this.hud.getTraySlotRect();
    if (slot.width <= 0 || slot.height <= 0) return;

    const slotW = slot.width * this.dpr;
    const slotH = slot.height * this.dpr;
    const centerX = (slot.left + slot.width / 2) * this.dpr;
    const centerY = (slot.top + slot.height / 2) * this.dpr;

    const margin = 16 * this.dpr;
    const maxW = Math.max(180 * this.dpr, Math.min(slotW - margin, 360 * this.dpr));
    const maxH = Math.max(180 * this.dpr, slotH - margin);

    const { gridW, gridH } = this.state.level;

    this.trayView = new TrayView(
      this,
      centerX,
      centerY,
      maxW,
      maxH,
      gridW,
      gridH,
      this.state.level.creatures,
    );

    this.zoomEnabled = Math.max(gridW, gridH) >= 12;
    this.maxZoom = this.zoomEnabled
      ? Math.min(2.8, Math.max(1.5, (40 * this.dpr) / this.trayView.metrics.cellStep))
      : 1;
    this.hud.setFitVisible(false);

    this.rebuildOccupancyGrid();

    for (const creature of this.state.remaining) {
      const view = new CreatureView(this, creature, this.trayView.metrics);
      this.creatureViews.set(creature.id, view);
    }

    if (this.hintedId) {
      this.creatureViews.get(this.hintedId)?.setHinted(true);
    }
  }

  private rebuildOccupancyGrid(): void {
    const { gridW, gridH } = this.state.level;
    this.occGrid = new Int16Array(gridW * gridH).fill(-1);
    this.creatureIndexById.clear();

    for (let i = 0; i < this.state.remaining.length; i++) {
      const c = this.state.remaining[i];
      this.creatureIndexById.set(c.id, i);
      for (const cell of c.cells) {
        this.occGrid[cell.y * gridW + cell.x] = i;
      }
    }
  }

  private clearBoard(): void {
    this.tweens.killAll();
    this.time.removeAllEvents();
    for (const view of this.creatureViews.values()) {
      view.destroy();
    }
    this.creatureViews.clear();
    this.trayView?.destroy();
    this.trayView = undefined;
  }

  useHint(): boolean {
    if (this.winPending || this.state.isWon()) return false;
    const id = getHint(this.state);
    if (!id) return false;

    if (this.hintedId && this.hintedId !== id) {
      this.creatureViews.get(this.hintedId)?.setHinted(false);
    }
    this.hintedId = id;
    this.creatureViews.get(id)?.setHinted(true);
    this.analytics.track('powerup_use', { type: 'hint', level: this.levelNumber });
    return true;
  }

  useUndo(): boolean {
    if (this.winPending || !this.trayView) return false;
    const restored = this.state.undo();
    if (!restored) return false;

    this.rebuildOccupancyGrid();
    const view = new CreatureView(this, restored, this.trayView.metrics);
    view.container.setScale(0.3);
    this.creatureViews.set(restored.id, view);
    this.tweens.add({
      targets: view.container,
      scaleX: 1,
      scaleY: 1,
      duration: 240,
      ease: 'Back.easeOut',
    });

    this.hud.setProgress(this.state.progress(), this.state.stars());
    this.analytics.track('powerup_use', { type: 'undo', level: this.levelNumber });
    return true;
  }

  useShuffleEyes(): boolean {
    if (this.winPending || !this.trayView || this.state.remaining.length === 0) return false;
    this.shuffleCount += 1;
    const rng = new SeededRng(this.levelNumber * 997 + this.shuffleCount * 101);
    const ok = shuffleEyes(this.state, rng);
    if (!ok) return false;

    this.clearHint();
    for (const c of this.state.remaining) {
      const view = this.creatureViews.get(c.id);
      if (view) {
        view.updateDirection(c.dir);
        this.tweens.add({
          targets: view.container,
          scaleX: 1.08,
          scaleY: 0.92,
          duration: 110,
          yoyo: true,
          ease: 'Sine.easeInOut',
        });
      }
    }
    this.trayView.refreshExitHoles([...this.state.remaining, ...this.state.exited]);
    this.analytics.track('powerup_use', { type: 'shuffle', level: this.levelNumber });
    return true;
  }

  private clearHint(): void {
    if (this.hintedId) {
      this.creatureViews.get(this.hintedId)?.setHinted(false);
      this.hintedId = null;
    }
  }

  private pointerCanvasXY(pointer: Phaser.Input.Pointer): { x: number; y: number } {
    const canvas = this.game.canvas;
    const ev = pointer.event as MouseEvent | TouchEvent | PointerEvent | undefined;
    if (canvas && ev) {
      let clientX: number | undefined;
      let clientY: number | undefined;
      if ('changedTouches' in ev && ev.changedTouches && ev.changedTouches.length > 0) {
        clientX = ev.changedTouches[0].clientX;
        clientY = ev.changedTouches[0].clientY;
      } else if ('clientX' in ev && typeof ev.clientX === 'number') {
        clientX = ev.clientX;
        clientY = ev.clientY;
      }
      if (clientX !== undefined && clientY !== undefined) {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          return {
            x: ((clientX - rect.left) / rect.width) * canvas.width,
            y: ((clientY - rect.top) / rect.height) * canvas.height,
          };
        }
      }
    }
    return { x: pointer.x, y: pointer.y };
  }

  private creatureAtPointer(pointer: Phaser.Input.Pointer): string | null {
    if (!this.trayView) return null;
    const pt = this.pointerCanvasXY(pointer);
    const worldPt = this.cameras.main.getWorldPoint(pt.x, pt.y);
    const { gridW, gridH } = this.state.level;
    const cell = this.trayView.worldToCell(worldPt.x, worldPt.y, gridW, gridH);
    if (!cell) return null;

    const idx = this.occGrid[cell.y * gridW + cell.x];
    if (idx < 0 || idx >= this.state.remaining.length) return null;
    return this.state.remaining[idx].id;
  }

  resetView(): void {
    const cam = this.cameras.main;
    cam.setZoom(1);
    cam.setScroll(0, 0);
    this.hud.setFitVisible(false);
  }

  private clampCameraScroll(): void {
    if (!this.trayView) return;
    const cam = this.cameras.main;
    if (cam.zoom <= 1.01) {
      cam.setScroll(0, 0);
      return;
    }
    const maxPanX = (this.trayView.metrics.outerW * (cam.zoom - 1)) / (2 * cam.zoom);
    const maxPanY = (this.trayView.metrics.outerH * (cam.zoom - 1)) / (2 * cam.zoom);
    cam.scrollX = Phaser.Math.Clamp(cam.scrollX, -maxPanX, maxPanX);
    cam.scrollY = Phaser.Math.Clamp(cam.scrollY, -maxPanY, maxPanY);
  }

  private handlePointerDown(pointer: Phaser.Input.Pointer): void {
    if (!this.trayView || this.winPending || this.hud.isModalOpen()) return;

    // Two-finger pinch start
    const p1 = this.input.pointer1;
    const p2 = this.input.pointer2;
    if (this.zoomEnabled && p1.isDown && p2.isDown) {
      this.tapCandidateId = null;
      this.isPanning = false;
      this.gestureConsumed = true;
      this.lastPinchDist = Phaser.Math.Distance.Between(p1.x, p1.y, p2.x, p2.y);
      return;
    }

    const pt = this.pointerCanvasXY(pointer);
    this.tapCandidateId = this.creatureAtPointer(pointer);
    this.isPanning = false;
    this.gestureConsumed = false;
    this.panStartX = pt.x;
    this.panStartY = pt.y;
    this.camStartScrollX = this.cameras.main.scrollX;
    this.camStartScrollY = this.cameras.main.scrollY;
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.trayView || this.winPending || this.hud.isModalOpen()) return;

    const p1 = this.input.pointer1;
    const p2 = this.input.pointer2;
    if (this.zoomEnabled && p1.isDown && p2.isDown) {
      const dist = Phaser.Math.Distance.Between(p1.x, p1.y, p2.x, p2.y);
      if (this.lastPinchDist > 0) {
        const cam = this.cameras.main;
        const ratio = dist / this.lastPinchDist;
        cam.setZoom(Phaser.Math.Clamp(cam.zoom * ratio, 1, this.maxZoom));
        this.clampCameraScroll();
        this.hud.setFitVisible(cam.zoom > 1.05);
      }
      this.lastPinchDist = dist;
      return;
    }

    if (!pointer.isDown || this.gestureConsumed) return;

    const pt = this.pointerCanvasXY(pointer);
    const dx = pt.x - this.panStartX;
    const dy = pt.y - this.panStartY;
    const dist = Math.hypot(dx, dy);

    // Swipe / slide in the creature's gaze direction
    if (this.tapCandidateId && !this.animating.has(this.tapCandidateId) && dist >= 12 * this.dpr) {
      const swipeDir: Dir =
        Math.abs(dx) >= Math.abs(dy)
          ? dx > 0
            ? 'right'
            : 'left'
          : dy > 0
            ? 'down'
            : 'up';
      const creatureDir = this.creatureViews.get(this.tapCandidateId)?.creature.dir;
      if (creatureDir === swipeDir) {
        const id = this.tapCandidateId;
        this.tapCandidateId = null;
        this.gestureConsumed = true;
        void this.onCreatureTap(id);
        return;
      }
    }

    // Pan when zoomed in on large grids
    const cam = this.cameras.main;
    if (this.zoomEnabled && cam.zoom > 1.02) {
      if (dist > 10 * this.dpr) {
        this.isPanning = true;
        this.tapCandidateId = null;
      }
      if (this.isPanning) {
        cam.scrollX = this.camStartScrollX - dx / cam.zoom;
        cam.scrollY = this.camStartScrollY - dy / cam.zoom;
        this.clampCameraScroll();
      }
    } else if (dist >= 18 * this.dpr) {
      // Cancel tap if user dragged away without matching swipe direction
      this.tapCandidateId = null;
    }
  }

  private handlePointerUp(_pointer: Phaser.Input.Pointer): void {
    if (!this.input.pointer1.isDown || !this.input.pointer2.isDown) {
      this.lastPinchDist = 0;
    }

    if (
      !this.gestureConsumed &&
      !this.isPanning &&
      this.tapCandidateId &&
      !this.animating.has(this.tapCandidateId)
    ) {
      const id = this.tapCandidateId;
      void this.onCreatureTap(id);
    }

    this.tapCandidateId = null;
    this.isPanning = false;
    this.gestureConsumed = false;
  }

  private async onCreatureTap(id: string): Promise<void> {
    const view = this.creatureViews.get(id);
    if (!view || !this.trayView) return;

    const prevStars = this.state.stars();
    const result = this.state.tap(id);
    if (result.type === 'noop') return;

    this.animating.add(id);
    view.pauseIdle();
    this.audio.playTap();
    this.haptics.tap();

    if (result.type === 'blocked') {
      view.setExpression('worried');
      this.audio.playBlocked();
      this.haptics.blocked();
      const blockerView = this.creatureViews.get(result.blockerId);
      if (blockerView && !this.animating.has(result.blockerId)) {
        blockerSquish(this, blockerView.container);
      }
      const nextStars = this.state.stars();
      this.hud.setProgress(this.state.progress(), nextStars);
      this.hud.notifyBlockedTap(nextStars, nextStars < prevStars);
      spawnBlockedFeedback(this, view.baseX, view.baseY, this.trayView.metrics.unit);

      await blockedWobble(this, view.container, view.baseAngle, view.creature.dir);
      view.setExpression('happy');
      view.resumeIdle();
      this.animating.delete(id);

      if (this.state.consecutiveBlocked >= STUCK_AFTER_BLOCKED && !this.hud.isModalOpen()) {
        this.state.consecutiveBlocked = 0;
        this.hud.showStuckModal();
      }
      return;
    }

    // Update occupancy immediately so tapped-behind creatures are responsive
    this.rebuildOccupancyGrid();

    this.clearHint();
    view.setExpression('excited');
    this.audio.playSlide();
    this.hud.setProgress(this.state.progress(), this.state.stars());

    const { exitX, exitY, distanceCells } = this.computeExitTarget(result.creature);
    const { edge, lanes } = creatureExitLanes(result.creature);

    spawnExitDroplets(
      this,
      view.baseX,
      view.baseY,
      result.creature.dir,
      result.creature.color,
      this.trayView.metrics.unit,
    );

    await pressSquash(this, view.container, result.creature.dir);
    await slideOut(this, view.container, result.creature.dir, exitX, exitY, distanceCells, () => {
      if (!this.trayView) return;
      this.trayView.gulp(edge, lanes);
      this.audio.playGulp();
      this.haptics.gulp();
      const holePos = this.trayView.holeWorldPos(edge, lanes[0]);
      if (holePos) {
        spawnExitRipple(this, holePos.x, holePos.y, result.creature.color, this.trayView.metrics.unit);
      }
    });

    view.destroy();
    this.creatureViews.delete(id);
    this.animating.delete(id);

    if (this.state.isWon() && !this.winPending) {
      this.winPending = true;
      const wonLevel = this.levelNumber;
      const earnedStars = this.state.stars();
      const durationSec = Math.max(1, (performance.now() - this.levelStartTime) / 1000);
      this.audio.playWin();
      this.haptics.win();

      if (this.trayView) {
        spawnWinConfetti(
          this,
          this.trayView.metrics.centerX,
          this.trayView.metrics.centerY,
          Math.max(this.trayView.metrics.outerW, this.trayView.metrics.outerH) * 0.65,
          this.trayView.metrics.unit,
        );
      }

      this.analytics.track('level_complete', {
        level: wonLevel,
        stars: earnedStars,
        wrongTaps: this.state.wrongTaps,
        durationSec: Math.round(durationSec),
      });

      this.time.delayedCall(450, () => {
        this.onWin(wonLevel, earnedStars, {
          blockedTaps: this.state.wrongTaps,
          creatureCount: this.state.level.creatures.length,
          durationSec,
        });
      });
    }
  }

  private computeExitTarget(creature: Creature): {
    exitX: number;
    exitY: number;
    distanceCells: number;
  } {
    const m = this.trayView!.metrics;
    const view = this.creatureViews.get(creature.id)!;
    const halfW = m.outerW / 2;
    const halfH = m.outerH / 2;

    if (creature.dir === 'right') {
      const targetX = m.centerX + halfW;
      return {
        exitX: targetX,
        exitY: view.baseY,
        distanceCells: Math.max(1, (targetX - view.baseX) / m.cellStep),
      };
    }
    if (creature.dir === 'left') {
      const targetX = m.centerX - halfW;
      return {
        exitX: targetX,
        exitY: view.baseY,
        distanceCells: Math.max(1, (view.baseX - targetX) / m.cellStep),
      };
    }
    if (creature.dir === 'down') {
      const targetY = m.centerY + halfH;
      return {
        exitX: view.baseX,
        exitY: targetY,
        distanceCells: Math.max(1, (targetY - view.baseY) / m.cellStep),
      };
    }
    const targetY = m.centerY - halfH;
    return {
      exitX: view.baseX,
      exitY: targetY,
      distanceCells: Math.max(1, (view.baseY - targetY) / m.cellStep),
    };
  }
}
