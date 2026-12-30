import { readLocalStorage, writeLocalStorage } from './storage';

export interface GameRecords {
  readonly bestScore: number;
  readonly bestLevel: number;
}

export interface GameRecordUpdate {
  readonly records: GameRecords;
  readonly isNewBestScore: boolean;
  readonly isNewBestLevel: boolean;
}

export const EMPTY_GAME_RECORDS: GameRecords = {
  bestScore: 0,
  bestLevel: 0,
};

export const GAME_RECORDS_STORAGE_KEY = 'typing-maniac:records:v1';

function toNonNegativeInt(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.floor(value);
}

export function parseGameRecords(raw: string | null): GameRecords {
  if (!raw) {
    return EMPTY_GAME_RECORDS;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return EMPTY_GAME_RECORDS;
    }
    const record = parsed as Record<string, unknown>;
    return {
      bestScore: toNonNegativeInt(record.bestScore),
      bestLevel: toNonNegativeInt(record.bestLevel),
    };
  } catch {
    return EMPTY_GAME_RECORDS;
  }
}

export function updateGameRecords(
  current: GameRecords,
  score: number,
  level: number,
): GameRecordUpdate {
  const safeScore = toNonNegativeInt(score);
  const safeLevel = toNonNegativeInt(level);
  const isNewBestScore = safeScore > current.bestScore;
  const isNewBestLevel = safeLevel > current.bestLevel;
  return {
    records: {
      bestScore: Math.max(current.bestScore, safeScore),
      bestLevel: Math.max(current.bestLevel, safeLevel),
    },
    isNewBestScore,
    isNewBestLevel,
  };
}

export function loadGameRecords(): GameRecords {
  return parseGameRecords(readLocalStorage(GAME_RECORDS_STORAGE_KEY));
}

export function saveGameRecords(records: GameRecords): void {
  writeLocalStorage(GAME_RECORDS_STORAGE_KEY, JSON.stringify(records));
}
