import { INITIAL_SAVE_DEFAULTS, REWARDS } from '../config';
import { LevelPerformanceRecord } from '../core/adaptiveDifficulty';
import { LEVEL_DESIGN_CONFIG } from '../core/levelDesign.config';
import { JELLIES, JellyDef } from '../data/jellies';
import { IStorage } from './storage/Storage';

export type PowerupType = 'hint' | 'undo' | 'shuffle';
export type LanguageCode = 'en' | 'tr';

export interface SaveData {
  currentLevel: number;
  highestLevel: number;
  levelStars: Record<number, number>;
  coins: number;
  powerups: {
    hint: number;
    undo: number;
    shuffle: number;
  };
  unlockedJellies: string[];
  dailyStreak: {
    day: number;
    lastClaimDate: string | null;
  };
  adsRemoved: boolean;
  recentRuns: LevelPerformanceRecord[];
  settings: {
    sound: boolean;
    haptics: boolean;
    language: LanguageCode;
  };
}

const SAVE_KEY = 'jelly_slip_save_v1';

export const DAILY_REWARDS = [
  { day: 1, coins: 15, powerup: null },
  { day: 2, coins: 25, powerup: null },
  { day: 3, coins: 20, powerup: 'hint' as PowerupType },
  { day: 4, coins: 35, powerup: null },
  { day: 5, coins: 30, powerup: 'undo' as PowerupType },
  { day: 6, coins: 50, powerup: null },
  { day: 7, coins: 100, powerup: 'shuffle' as PowerupType },
] as const;

export function todayDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function defaultSave(): SaveData {
  return {
    currentLevel: 1,
    highestLevel: 1,
    levelStars: {},
    coins: INITIAL_SAVE_DEFAULTS.coins,
    powerups: { ...INITIAL_SAVE_DEFAULTS.powerups },
    unlockedJellies: ['mochi'],
    dailyStreak: {
      day: 1,
      lastClaimDate: null,
    },
    adsRemoved: false,
    recentRuns: [],
    settings: {
      sound: true,
      haptics: true,
      language: 'en',
    },
  };
}

export class SaveService {
  private readonly storage: IStorage;
  private data: SaveData;

  constructor(storage: IStorage) {
    this.storage = storage;
    this.data = this.load();
  }

  get state(): SaveData {
    return this.data;
  }

  load(): SaveData {
    const raw = this.storage.get(SAVE_KEY);
    if (!raw) {
      const fresh = defaultSave();
      this.data = fresh;
      return fresh;
    }
    try {
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const def = defaultSave();
      this.data = {
        ...def,
        ...parsed,
        powerups: { ...def.powerups, ...(parsed.powerups ?? {}) },
        dailyStreak: { ...def.dailyStreak, ...(parsed.dailyStreak ?? {}) },
        settings: { ...def.settings, ...(parsed.settings ?? {}) },
        levelStars: parsed.levelStars ?? {},
        recentRuns: Array.isArray(parsed.recentRuns) ? parsed.recentRuns.slice(-3) : [],
        unlockedJellies:
          Array.isArray(parsed.unlockedJellies) && parsed.unlockedJellies.length > 0
            ? parsed.unlockedJellies
            : def.unlockedJellies,
      };
    } catch {
      this.data = defaultSave();
    }
    return this.data;
  }

  save(): void {
    this.storage.set(SAVE_KEY, JSON.stringify(this.data));
  }

  totalStars(): number {
    return Object.values(this.data.levelStars).reduce((acc, s) => acc + s, 0);
  }

  setCurrentLevel(level: number): void {
    this.data.currentLevel = Math.max(1, level);
    this.save();
  }

  recordLevelWin(
    levelNumber: number,
    stars: 1 | 2 | 3,
    perf?: { blockedTaps: number; creatureCount: number; durationSec: number },
  ): { coinsEarned: number; newlyUnlockedJelly: JellyDef | null } {
    const prevStars = this.data.levelStars[levelNumber] ?? 0;
    if (stars > prevStars) {
      this.data.levelStars[levelNumber] = stars;
    }

    if (levelNumber >= this.data.highestLevel) {
      this.data.highestLevel = levelNumber + 1;
    }
    this.data.currentLevel = levelNumber + 1;

    if (perf) {
      this.data.recentRuns = [
        ...this.data.recentRuns.slice(-2),
        {
          level: levelNumber,
          blockedTaps: perf.blockedTaps,
          creatureCount: perf.creatureCount,
          durationSec: perf.durationSec,
        },
      ];
    }

    const isMilestone = levelNumber % LEVEL_DESIGN_CONFIG.rhythm.milestoneEvery === 0;
    const baseEarned = REWARDS.levelCompleteBase + stars * REWARDS.starBonus;
    const coinsEarned = isMilestone
      ? baseEarned * LEVEL_DESIGN_CONFIG.rhythm.milestoneRewardMultiplier
      : baseEarned;
    this.data.coins += coinsEarned;

    let newlyUnlockedJelly: JellyDef | null = null;
    for (const j of JELLIES) {
      if (j.unlockLevel <= levelNumber && !this.data.unlockedJellies.includes(j.id)) {
        this.data.unlockedJellies.push(j.id);
        if (!newlyUnlockedJelly) newlyUnlockedJelly = j;
      }
    }

    this.save();
    return { coinsEarned, newlyUnlockedJelly };
  }

  addCoins(amount: number): void {
    this.data.coins += Math.max(0, amount);
    this.save();
  }

  spendCoins(amount: number): boolean {
    if (this.data.coins < amount) return false;
    this.data.coins -= amount;
    this.save();
    return true;
  }

  usePowerup(type: PowerupType, coinFallbackCost: number): boolean {
    if (this.data.powerups[type] > 0) {
      this.data.powerups[type] -= 1;
      this.save();
      return true;
    }
    if (this.data.coins >= coinFallbackCost) {
      this.data.coins -= coinFallbackCost;
      this.save();
      return true;
    }
    return false;
  }

  addPowerup(type: PowerupType, qty = 1): void {
    this.data.powerups[type] += qty;
    this.save();
  }

  canClaimDaily(today = todayDateString()): boolean {
    return this.data.dailyStreak.lastClaimDate !== today;
  }

  claimDaily(today = todayDateString()): (typeof DAILY_REWARDS)[number] | null {
    if (!this.canClaimDaily(today)) return null;

    const dayIdx = ((this.data.dailyStreak.day - 1) % 7);
    const reward = DAILY_REWARDS[dayIdx];
    this.data.coins += reward.coins;
    if (reward.powerup) {
      this.data.powerups[reward.powerup] += 1;
    }

    this.data.dailyStreak.lastClaimDate = today;
    this.data.dailyStreak.day = (this.data.dailyStreak.day % 7) + 1;
    this.save();
    return reward;
  }

  setAdsRemoved(removed: boolean): void {
    this.data.adsRemoved = removed;
    this.save();
  }

  updateSettings(partial: Partial<SaveData['settings']>): void {
    this.data.settings = { ...this.data.settings, ...partial };
    this.save();
  }
}
