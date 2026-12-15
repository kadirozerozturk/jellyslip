import { generateLevel } from '../core/generator';
import { Level } from '../core/types';

export function getLevel(levelNumber: number, adaptiveMultiplier = 1): Level {
  const lv = Math.max(1, Math.floor(levelNumber));
  return generateLevel(lv, undefined, adaptiveMultiplier);
}
