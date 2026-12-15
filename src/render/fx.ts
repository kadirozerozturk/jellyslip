import Phaser from 'phaser';
import { Dir, DIR_VEC, JellyColor } from '../core/types';

const COLOR_HEX: Record<JellyColor, number> = {
  mint: 0x7fe0c3,
  peach: 0xffb48a,
  lavender: 0xb9a4ff,
  sky: 0x7cc4ff,
  lemon: 0xffe27a,
  coral: 0xff7f8e,
};

export function jellyColorHex(color: JellyColor): number {
  return COLOR_HEX[color];
}

export function spawnExitRipple(
  scene: Phaser.Scene,
  x: number,
  y: number,
  color: JellyColor,
  unit: number,
): void {
  const ring = scene.add.graphics({ x, y });
  ring.lineStyle(3 * unit, COLOR_HEX[color], 0.85);
  ring.strokeCircle(0, 0, 14 * unit);

  scene.tweens.add({
    targets: ring,
    scaleX: 2.3,
    scaleY: 2.3,
    alpha: 0,
    duration: 360,
    ease: 'Quad.easeOut',
    onComplete: () => ring.destroy(),
  });
}

export function spawnExitDroplets(
  scene: Phaser.Scene,
  x: number,
  y: number,
  dir: Dir,
  color: JellyColor,
  unit: number,
): void {
  const vec = DIR_VEC[dir];
  const hex = COLOR_HEX[color];

  for (let i = 0; i < 4; i++) {
    const spread = (i - 1.5) * 9 * unit;
    const ox = vec.y !== 0 ? spread : -vec.x * (14 + i * 7) * unit;
    const oy = vec.x !== 0 ? spread : -vec.y * (14 + i * 7) * unit;
    const r = (3 + (i % 2) * 1.5) * unit;

    const drop = scene.add.circle(x + ox, y + oy, r, hex, 0.75);
    scene.tweens.add({
      targets: drop,
      x: drop.x - vec.x * 16 * unit,
      y: drop.y - vec.y * 16 * unit,
      scaleX: 0.2,
      scaleY: 0.2,
      alpha: 0,
      duration: 280 + i * 40,
      ease: 'Quad.easeOut',
      onComplete: () => drop.destroy(),
    });
  }
}

export function spawnWinConfetti(
  scene: Phaser.Scene,
  centerX: number,
  centerY: number,
  spread: number,
  unit: number,
): void {
  const palette = [0xff7f8e, 0x7fe0c3, 0xffe27a, 0xb9a4ff, 0x7cc4ff, 0xffb48a];
  for (let i = 0; i < 24; i++) {
    const angle = (Math.PI * 2 * i) / 24 + Phaser.Math.FloatBetween(-0.15, 0.15);
    const dist = Phaser.Math.FloatBetween(spread * 0.35, spread * 0.85);
    const color = palette[i % palette.length];
    const dot = scene.add.circle(centerX, centerY, Phaser.Math.FloatBetween(4, 7) * unit, color, 0.95);
    scene.tweens.add({
      targets: dot,
      x: centerX + Math.cos(angle) * dist,
      y: centerY + Math.sin(angle) * dist + 24 * unit,
      scaleX: 0.3,
      scaleY: 0.3,
      alpha: 0,
      duration: Phaser.Math.Between(520, 820),
      ease: 'Cubic.easeOut',
      onComplete: () => dot.destroy(),
    });
  }
}

export function spawnBlockedFeedback(
  scene: Phaser.Scene,
  x: number,
  y: number,
  unit: number,
): void {
  const ring = scene.add.graphics({ x, y });
  ring.lineStyle(3 * unit, 0xff7f8e, 0.9);
  ring.strokeCircle(0, 0, 16 * unit);
  scene.tweens.add({
    targets: ring,
    scaleX: 1.9,
    scaleY: 1.9,
    alpha: 0,
    duration: 340,
    ease: 'Quad.easeOut',
    onComplete: () => ring.destroy(),
  });

  const mark = scene.add.graphics({ x, y: y - 10 * unit });
  mark.fillStyle(0xff7f8e, 1);
  mark.fillCircle(0, 0, 10 * unit);
  mark.lineStyle(2 * unit, 0x3b2a4d, 1);
  mark.strokeCircle(0, 0, 10 * unit);
  const s = 4 * unit;
  mark.lineStyle(2.4 * unit, 0x3b2a4d, 1);
  mark.beginPath();
  mark.moveTo(-s, -s);
  mark.lineTo(s, s);
  mark.moveTo(s, -s);
  mark.lineTo(-s, s);
  mark.strokePath();

  scene.tweens.add({
    targets: mark,
    y: mark.y - 20 * unit,
    alpha: 0,
    scaleX: 0.85,
    scaleY: 0.85,
    duration: 480,
    ease: 'Cubic.easeOut',
    onComplete: () => mark.destroy(),
  });
}
