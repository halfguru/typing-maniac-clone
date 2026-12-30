import { describe, expect, it } from 'vitest';

import { computeLevelSummary } from '../../src/game/scoring/levelSummary';

describe('computeLevelSummary', () => {
  it('matches the original 100% level-1 perfect summary', () => {
    expect(
      computeLevelSummary({
        correctCount: 8,
        wrongSubmitCount: 0,
        lostCount: 0,
        level: 1,
        wordLengthMean: 4,
        wordsToLevelUp: 8,
      }),
    ).toEqual({
      accuracy: 100,
      accuracyBonus: 2080,
      perfectBonus: 2080,
      total: 4160,
    });
  });

  it('drops perfect bonus and scales accuracy bonus for imperfect levels', () => {
    const summary = computeLevelSummary({
      correctCount: 8,
      wrongSubmitCount: 1,
      lostCount: 1,
      level: 2,
      wordLengthMean: 4,
      wordsToLevelUp: 8,
    });
    // accuracy = floor(100 * 8 / 10) = 80; perfectRaw = 10*(24+4)*8 = 2240
    expect(summary).toEqual({
      accuracy: 80,
      accuracyBonus: 1792,
      perfectBonus: 0,
      total: 1792,
    });
  });

  it('returns zeroed stats when no words have been counted', () => {
    expect(
      computeLevelSummary({
        correctCount: 0,
        wrongSubmitCount: 0,
        lostCount: 0,
        level: 1,
        wordLengthMean: 4,
        wordsToLevelUp: 8,
      }),
    ).toEqual({ accuracy: 0, accuracyBonus: 0, perfectBonus: 0, total: 0 });
  });
});
