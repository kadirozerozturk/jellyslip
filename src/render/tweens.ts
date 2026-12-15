import Phaser from 'phaser';
import { Dir, DIR_VEC } from '../core/types';

function axisScale(dir: Dir, along: number, across: number): { scaleX: number; scaleY: number } {
  const horiz = dir === 'left' || dir === 'right';
  return horiz ? { scaleX: along, scaleY: across } : { scaleX: across, scaleY: along };
}

export function pressSquash(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Container,
  dir: Dir,
): Promise<void> {
  const { scaleX, scaleY } = axisScale(dir, 0.88, 1.12);
  return new Promise((resolve) => {
    scene.tweens.add({
      targets: target,
      scaleX,
      scaleY,
      duration: 100,
      ease: 'Back.easeOut',
      onComplete: () => resolve(),
    });
  });
}

export function slideOut(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Container,
  dir: Dir,
  exitX: number,
  exitY: number,
  distanceCells: number,
  onReachHole: () => void,
): Promise<void> {
  const stretch = axisScale(dir, 1.32, 0.74);
  const travelMs = Math.round(280 + Math.min(distanceCells, 6) * 28);

  return new Promise((resolve) => {
    scene.tweens.add({
      targets: target,
      x: exitX,
      y: exitY,
      scaleX: stretch.scaleX,
      scaleY: stretch.scaleY,
      duration: travelMs,
      ease: 'Quint.easeOut',
      onComplete: () => {
        onReachHole();
        const vec = DIR_VEC[dir];
        scene.tweens.add({
          targets: target,
          x: exitX + vec.x * 26,
          y: exitY + vec.y * 26,
          scaleX: 0.2,
          scaleY: 0.2,
          alpha: 0,
          duration: 150,
          ease: 'Quad.easeIn',
          onComplete: () => resolve(),
        });
      },
    });
  });
}

export function blockedWobble(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Container,
  baseAngle: number,
  dir: Dir,
): Promise<void> {
  const vec = DIR_VEC[dir];
  const baseX = target.x;
  const baseY = target.y;
  const nudge = 4;

  return new Promise((resolve) => {
    scene.tweens.chain({
      targets: target,
      tweens: [
        {
          angle: baseAngle - 4,
          x: baseX + vec.x * nudge,
          y: baseY + vec.y * nudge,
          duration: 75,
          ease: 'Sine.easeInOut',
        },
        {
          angle: baseAngle + 4,
          x: baseX - vec.x * (nudge * 0.5),
          y: baseY - vec.y * (nudge * 0.5),
          duration: 90,
          ease: 'Sine.easeInOut',
        },
        {
          angle: baseAngle - 3.5,
          x: baseX + vec.x * (nudge * 0.5),
          y: baseY + vec.y * (nudge * 0.5),
          duration: 90,
          ease: 'Sine.easeInOut',
        },
        {
          angle: baseAngle + 3,
          x: baseX - vec.x * (nudge * 0.3),
          y: baseY - vec.y * (nudge * 0.3),
          duration: 85,
          ease: 'Sine.easeInOut',
        },
        {
          angle: baseAngle,
          x: baseX,
          y: baseY,
          duration: 90,
          ease: 'Sine.easeOut',
        },
      ],
      onComplete: () => resolve(),
    });
  });
}

export function blockerSquish(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Container,
): void {
  scene.tweens.add({
    targets: target,
    scaleX: 1.05,
    scaleY: 0.96,
    duration: 90,
    yoyo: true,
    ease: 'Sine.easeInOut',
  });
}
