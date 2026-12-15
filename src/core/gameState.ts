import { STAR_THRESHOLDS } from '../config';
import { findBlocker } from './grid';
import { Creature, Level } from './types';

export type TapResult =
  | { type: 'exit'; id: string; creature: Creature }
  | { type: 'blocked'; id: string; blockerId: string }
  | { type: 'noop'; id: string };

export class GameState {
  readonly level: Level;
  remaining: Creature[];
  exited: Creature[] = [];
  wrongTaps = 0;
  consecutiveBlocked = 0;

  constructor(level: Level) {
    this.level = level;
    this.remaining = level.creatures.map((c) => ({
      ...c,
      cells: c.cells.map((cell) => ({ ...cell })),
    }));
  }

  tap(id: string): TapResult {
    const idx = this.remaining.findIndex((c) => c.id === id);
    if (idx === -1) {
      return { type: 'noop', id };
    }

    const creature = this.remaining[idx];
    const blockerId = findBlocker(creature, this.remaining, this.level.gridW, this.level.gridH);
    if (blockerId !== null) {
      this.wrongTaps += 1;
      this.consecutiveBlocked += 1;
      return { type: 'blocked', id, blockerId };
    }

    this.remaining.splice(idx, 1);
    this.exited.push(creature);
    this.consecutiveBlocked = 0;
    return { type: 'exit', id, creature };
  }

  undo(): Creature | null {
    const last = this.exited.pop();
    if (!last) return null;
    this.remaining.push(last);
    this.consecutiveBlocked = 0;
    return last;
  }

  isWon(): boolean {
    return this.remaining.length === 0;
  }

  stars(): 1 | 2 | 3 {
    if (this.wrongTaps <= STAR_THRESHOLDS.three) return 3;
    if (this.wrongTaps <= STAR_THRESHOLDS.two) return 2;
    return 1;
  }

  progress(): number {
    const total = this.level.creatures.length;
    if (total === 0) return 1;
    return this.exited.length / total;
  }
}
