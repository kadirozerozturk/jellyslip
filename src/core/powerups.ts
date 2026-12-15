import { GameState } from './gameState';
import { canExit } from './grid';
import { SeededRng } from './rng';
import { solve } from './solver';
import { ALL_DIRS, Creature, Dir } from './types';

export function getHint(state: GameState): string | null {
  if (state.remaining.length === 0) return null;

  const remainingMap = new Map(state.remaining.map((c) => [c.id, c]));
  const { gridW, gridH } = state.level;

  if (state.level.solution) {
    for (const id of state.level.solution) {
      const candidate = remainingMap.get(id);
      if (candidate && canExit(candidate, state.remaining, gridW, gridH)) {
        return id;
      }
    }
  }

  for (const creature of state.remaining) {
    if (canExit(creature, state.remaining, gridW, gridH)) {
      return creature.id;
    }
  }

  return null;
}

export function shuffleEyes(state: GameState, rng: SeededRng): boolean {
  if (state.remaining.length === 0) return false;

  const { gridW, gridH } = state.level;

  for (let attempt = 0; attempt < 60; attempt++) {
    let changed = false;
    const candidate: Creature[] = state.remaining.map((c) => {
      const others = ALL_DIRS.filter((d) => d !== c.dir);
      const nextDir: Dir = rng.next() < 0.8 ? rng.pick(others) : c.dir;
      if (nextDir !== c.dir) changed = true;
      return { ...c, dir: nextDir };
    });

    if (!changed && state.remaining.length > 0) continue;

    const res = solve({ id: 'shuffle-check', gridW, gridH, creatures: candidate });
    if (res.solvable) {
      for (let i = 0; i < state.remaining.length; i++) {
        state.remaining[i] = { ...state.remaining[i], dir: candidate[i].dir };
      }
      return true;
    }
  }

  const placed: Creature[] = [];
  for (const orig of state.remaining) {
    const dirs = rng.shuffle(ALL_DIRS);
    let pickedDir: Dir = orig.dir;
    for (const d of dirs) {
      const test: Creature = { ...orig, dir: d };
      if (canExit(test, placed, gridW, gridH)) {
        pickedDir = d;
        break;
      }
    }
    placed.push({ ...orig, dir: pickedDir });
  }

  const check = solve({ id: 'shuffle-fallback', gridW, gridH, creatures: placed });
  if (check.solvable) {
    for (let i = 0; i < state.remaining.length; i++) {
      state.remaining[i] = { ...state.remaining[i], dir: placed[i].dir };
    }
    return true;
  }

  return false;
}
