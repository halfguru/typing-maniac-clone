import { describe, expect, it } from 'vitest';

import {
  BOOK_STACK_BASE_Y,
  BOOK_STACK_STEP,
  bookStackY,
  bookYAfterRemoval,
  canAddBook,
} from '../../src/game/gameplay/bookStack';

describe('book stack rules', () => {
  it('limits books to 6 concurrent slots including pending bonus conversions', () => {
    expect(canAddBook(0, 0)).toBe(true);
    expect(canAddBook(5, 0)).toBe(true);
    expect(canAddBook(5, 1)).toBe(false);
    expect(canAddBook(0, 6)).toBe(false);
    expect(canAddBook(2, 2, 4)).toBe(false);
    expect(canAddBook(2, 1, 4)).toBe(true);
  });

  it('stacks new books upward from the base floor position', () => {
    expect(BOOK_STACK_BASE_Y).toBe(40);
    expect(BOOK_STACK_STEP).toBe(14.5);
    expect(bookStackY(0)).toBe(40);
    expect(bookStackY(1)).toBe(25.5);
    expect(bookStackY(5)).toBeCloseTo(-32.5, 5);
  });

  it('slides only books above a removed book downward', () => {
    expect(bookYAfterRemoval(25.5, 40)).toBe(40);
    expect(bookYAfterRemoval(11, 25.5)).toBe(25.5);
    expect(bookYAfterRemoval(40, 25.5)).toBe(40);
  });
});
