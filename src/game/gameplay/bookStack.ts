import { GAME_CONFIG } from '../config/constants';

// Modern visual spacing (original 14.5 caused stacked labels to overlap).
export const BOOK_STACK_STEP = 20;
export const BOOK_STACK_BASE_Y = 40;
export const BOOK_FLY_TARGET_X = 258;
export const BOOK_FLY_TARGET_Y = -34;
export const BONUS_CRASH_X = 204;

/** Up to `maxBonusBooks` concurrent books, including bonus words still in flight. */
export function canAddBook(
  bookCount: number,
  pendingBonuses: number,
  maxBooks: number = GAME_CONFIG.maxBonusBooks,
): boolean {
  return bookCount + pendingBonuses < maxBooks;
}

/** World Y for the next book added to the stack (new books stack upward). */
export function bookStackY(bookCount: number): number {
  return BOOK_STACK_BASE_Y - bookCount * BOOK_STACK_STEP;
}

/** Books above a removed book slide down by one stack step. */
export function bookYAfterRemoval(bookY: number, removedBookY: number): number {
  return bookY < removedBookY ? bookY + BOOK_STACK_STEP : bookY;
}
