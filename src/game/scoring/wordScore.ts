import { GAME_CONFIG } from '../config/constants';

/** Per-word score formula from the original game (streak extra points + level bonus). */
export function computeWordScore(level: number, wordLength: number, extraPoints: number): number {
  return (
    10 * wordLength * (GAME_CONFIG.scorePerLetter + extraPoints) +
    GAME_CONFIG.extraScorePerWordPerLevel * level
  );
}
