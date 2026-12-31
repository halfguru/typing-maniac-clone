import { describe, expect, it } from 'vitest';

import { computeWordScore } from '../../src/game/scoring/wordScore';

describe('computeWordScore', () => {
  it('matches the original per-word formula without streak extra points', () => {
    expect(computeWordScore(1, 4, 0)).toBe(402);
    expect(computeWordScore(2, 4, 0)).toBe(404);
  });

  it('adds streak extra points per letter', () => {
    expect(computeWordScore(1, 4, 2)).toBe(482);
    expect(computeWordScore(5, 6, 4)).toBe(850);
  });
});
