import { describe, expect, it } from 'vitest';

import {
  rectsIntersect,
  wordCollisionRect,
  wordCollisionWidth,
} from '../../src/game/gameplay/geometry';

describe('geometry', () => {
  it('returns collision widths by word length buckets', () => {
    expect(wordCollisionWidth(3)).toBe(64);
    expect(wordCollisionWidth(4)).toBe(64);
    expect(wordCollisionWidth(5)).toBe(84);
    expect(wordCollisionWidth(6)).toBe(84);
    expect(wordCollisionWidth(7)).toBe(125);
    expect(wordCollisionWidth(9)).toBe(125);
    expect(wordCollisionWidth(10)).toBe(175);
    expect(wordCollisionWidth(20)).toBe(175);
  });

  it('builds collision rectangles with fixed height 19', () => {
    expect(wordCollisionRect(4, -10, 50)).toEqual({ x: -10, y: 50, width: 64, height: 19 });
  });

  it('detects overlapping and edge-touching rectangles', () => {
    const a = { x: 0, y: 0, width: 10, height: 10 };
    expect(rectsIntersect(a, { x: 5, y: 5, width: 10, height: 10 })).toBe(true);
    expect(rectsIntersect(a, { x: 10, y: 0, width: 10, height: 10 })).toBe(false);
    expect(rectsIntersect(a, { x: 0, y: -10, width: 10, height: 10 })).toBe(false);
    expect(rectsIntersect(a, { x: -20, y: 0, width: 10, height: 10 })).toBe(false);
    expect(rectsIntersect(a, { x: 0, y: 20, width: 10, height: 10 })).toBe(false);
  });
});
