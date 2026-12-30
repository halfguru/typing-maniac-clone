import { GAME_CONFIG } from '../config/constants';
import type { RngLike } from '../core/rng';
import { magicWordKindForLevel, WORD_KIND_ORDER, WORD_TYPES, type WordKind } from './wordTypes';

/**
 * Mirrors `ConjuntoAleatorio.DameUno()` over the weighted word constructors.
 * The pool order is [NORMAL, FUEGO, FRIO, NEGRA, LENTO, VIDA] as in the original.
 */
export function pickWeightedWordKind(level: number, rng: RngLike): WordKind {
  const available = WORD_KIND_ORDER.filter((kind) => WORD_TYPES[kind].unlockLevel <= level);
  const totalWeight = available.reduce((sum, kind) => sum + WORD_TYPES[kind].weightPercent, 0);
  let roll = rng.nextInt() % totalWeight;

  for (const kind of available) {
    const weight = WORD_TYPES[kind].weightPercent;
    if (weight > roll) {
      return kind;
    }
    roll -= weight;
  }

  return available[available.length - 1] ?? 'NORMAL';
}

/**
 * At levels 2–6, the 5th generated word of the level is forced to the current
 * level's magic word type; all other words come from the weighted pool.
 * `generatedThisLevel` is 1-based (1 = first word generated on the level).
 */
export function chooseWordKind(level: number, generatedThisLevel: number, rng: RngLike): WordKind {
  const isMagicLevel = level >= GAME_CONFIG.firstBonusLevel && level <= GAME_CONFIG.lastBonusLevel;
  const isMagicWord = isMagicLevel && generatedThisLevel % GAME_CONFIG.magicWordEvery === 0;
  if (isMagicWord) {
    return magicWordKindForLevel(level);
  }
  return pickWeightedWordKind(level, rng);
}
