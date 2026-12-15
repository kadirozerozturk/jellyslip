import { describe, expect, it } from 'vitest';
import { GameState } from '../src/core/gameState';
import { Level } from '../src/core/types';

const sampleLevel: Level = {
  id: 'sample',
  gridW: 5,
  gridH: 5,
  creatures: [
    { id: 'blocker', cells: [{ x: 3, y: 2 }], dir: 'up', color: 'mint', kind: '1x1' },
    { id: 'waiting', cells: [{ x: 1, y: 2 }], dir: 'right', color: 'coral', kind: '1x1' },
  ],
};

describe('GameState', () => {
  it('increments wrongTaps and consecutiveBlocked on blocked tap without removing creature', () => {
    const state = new GameState(sampleLevel);
    const r = state.tap('waiting');
    expect(r).toEqual({ type: 'blocked', id: 'waiting', blockerId: 'blocker' });
    expect(state.wrongTaps).toBe(1);
    expect(state.consecutiveBlocked).toBe(1);
    expect(state.remaining).toHaveLength(2);
    expect(state.isWon()).toBe(false);
  });

  it('exits creatures, resets consecutiveBlocked, detects win, and supports undo', () => {
    const state = new GameState(sampleLevel);
    state.tap('waiting');
    const r1 = state.tap('blocker');
    expect(r1.type).toBe('exit');
    expect(state.consecutiveBlocked).toBe(0);
    expect(state.progress()).toBeCloseTo(0.5);

    const undone = state.undo();
    expect(undone?.id).toBe('blocker');
    expect(state.remaining).toHaveLength(2);
    expect(state.progress()).toBe(0);

    expect(state.tap('blocker').type).toBe('exit');
    expect(state.tap('waiting').type).toBe('exit');
    expect(state.isWon()).toBe(true);
    expect(state.progress()).toBe(1);
  });

  it('computes stars from wrongTaps thresholds', () => {
    const state = new GameState(sampleLevel);
    expect(state.stars()).toBe(3);

    state.tap('waiting');
    expect(state.stars()).toBe(2);

    state.tap('waiting');
    expect(state.stars()).toBe(2);

    state.tap('waiting');
    expect(state.stars()).toBe(1);
  });
});
