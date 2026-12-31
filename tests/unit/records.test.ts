import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  EMPTY_GAME_RECORDS,
  GAME_RECORDS_STORAGE_KEY,
  loadGameRecords,
  parseGameRecords,
  saveGameRecords,
  updateGameRecords,
} from '../../src/game/core/records';

describe('local game records', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('parses valid records and rejects invalid values safely', () => {
    expect(parseGameRecords(null)).toEqual(EMPTY_GAME_RECORDS);
    expect(parseGameRecords('not json')).toEqual(EMPTY_GAME_RECORDS);
    expect(parseGameRecords('null')).toEqual(EMPTY_GAME_RECORDS);
    expect(parseGameRecords('{"bestScore":1234.9,"bestLevel":3}')).toEqual({
      bestScore: 1234,
      bestLevel: 3,
    });
    expect(parseGameRecords('{"bestScore":-50,"bestLevel":"4"}')).toEqual({
      bestScore: 0,
      bestLevel: 0,
    });
  });

  it('updates records and reports new bests', () => {
    const first = updateGameRecords(EMPTY_GAME_RECORDS, 402, 1);
    expect(first).toEqual({
      records: { bestScore: 402, bestLevel: 1 },
      isNewBestScore: true,
      isNewBestLevel: true,
    });

    const lower = updateGameRecords(first.records, 200, 1);
    expect(lower).toEqual({
      records: { bestScore: 402, bestLevel: 1 },
      isNewBestScore: false,
      isNewBestLevel: false,
    });

    const higher = updateGameRecords(first.records, 900, 2);
    expect(higher).toEqual({
      records: { bestScore: 900, bestLevel: 2 },
      isNewBestScore: true,
      isNewBestLevel: true,
    });
  });

  it('loads and saves records through localStorage', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    });

    saveGameRecords({ bestScore: 7376, bestLevel: 2 });
    expect(store.get(GAME_RECORDS_STORAGE_KEY)).toBe('{"bestScore":7376,"bestLevel":2}');
    expect(loadGameRecords()).toEqual({ bestScore: 7376, bestLevel: 2 });
  });

  it('handles storage access failures without throwing', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
    });
    expect(loadGameRecords()).toEqual(EMPTY_GAME_RECORDS);
    expect(() => saveGameRecords({ bestScore: 1, bestLevel: 1 })).not.toThrow();
  });
});
