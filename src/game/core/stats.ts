import { readLocalStorage, writeLocalStorage } from './storage';

/**
 * Lifetime local play statistics shown on the menu and game-over panel.
 */
export interface GameStats {
  readonly gamesPlayed: number;
  readonly totalWords: number;
  readonly bestStreak: number;
  readonly bestAccuracy: number;
  readonly totalScore: number;
}

export interface GameRunStats {
  readonly score: number;
  readonly wordsTyped: number;
  readonly bestStreak: number;
  readonly accuracy: number;
}

export const GAME_STATS_STORAGE_KEY = 'typing-maniac:stats:v1';

export const EMPTY_GAME_STATS: GameStats = {
  gamesPlayed: 0,
  totalWords: 0,
  bestStreak: 0,
  bestAccuracy: 0,
  totalScore: 0,
};

function toNonNegativeInt(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.floor(value);
}

function toPercent(value: unknown): number {
  return Math.min(100, toNonNegativeInt(value));
}

export function parseGameStats(raw: string | null): GameStats {
  if (!raw) {
    return EMPTY_GAME_STATS;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return EMPTY_GAME_STATS;
    }
    const stats = parsed as Record<string, unknown>;
    return {
      gamesPlayed: toNonNegativeInt(stats.gamesPlayed),
      totalWords: toNonNegativeInt(stats.totalWords),
      bestStreak: toNonNegativeInt(stats.bestStreak),
      bestAccuracy: toPercent(stats.bestAccuracy),
      totalScore: toNonNegativeInt(stats.totalScore),
    };
  } catch {
    return EMPTY_GAME_STATS;
  }
}

export function updateGameStats(current: GameStats, run: GameRunStats): GameStats {
  return {
    gamesPlayed: current.gamesPlayed + 1,
    totalWords: current.totalWords + toNonNegativeInt(run.wordsTyped),
    bestStreak: Math.max(current.bestStreak, toNonNegativeInt(run.bestStreak)),
    bestAccuracy: Math.max(current.bestAccuracy, toPercent(Math.round(run.accuracy))),
    totalScore: current.totalScore + toNonNegativeInt(run.score),
  };
}

export function loadGameStats(): GameStats {
  return parseGameStats(readLocalStorage(GAME_STATS_STORAGE_KEY));
}

export function saveGameStats(stats: GameStats): void {
  writeLocalStorage(GAME_STATS_STORAGE_KEY, JSON.stringify(stats));
}
