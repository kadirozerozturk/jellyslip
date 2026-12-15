export const STAR_THRESHOLDS = {
  three: 0,
  two: 2,
} as const;

export const STUCK_AFTER_BLOCKED = 3;

export const POWERUP_COSTS = {
  hint: 25,
  undo: 15,
  shuffle: 35,
} as const;

export const REWARDS = {
  levelCompleteBase: 15,
  starBonus: 5,
  rewardedAdCoins: 30,
} as const;

export const INITIAL_SAVE_DEFAULTS = {
  coins: 100,
  powerups: {
    hint: 3,
    undo: 5,
    shuffle: 2,
  },
} as const;
