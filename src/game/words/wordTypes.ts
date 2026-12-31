/**
 * Falling-word and bonus-book definitions: word types, colors, weights, and
 * bonus-book mappings.
 */

import { GAME_CONFIG, WORD_TYPE_WEIGHTS } from '../config/constants';

export type WordKind = keyof typeof WORD_TYPE_WEIGHTS;

export type BookKind = 'FIRE' | 'ICE' | 'SLOW' | 'WIND';

export interface WordTypeDefinition {
  readonly kind: WordKind;
  readonly unlockLevel: number;
  readonly weightPercent: number;
  readonly isBonus: boolean;
  readonly errorSpeedFactor: number;
  readonly normalColor: number;
  readonly highlightColor: number;
  readonly borderColorTransform?: {
    readonly multiplier: readonly [number, number, number, number];
    readonly offset: readonly [number, number, number, number];
  };
  readonly bookKind?: BookKind;
}

export const WORD_TYPES: Record<WordKind, WordTypeDefinition> = {
  NORMAL: {
    kind: 'NORMAL',
    unlockLevel: WORD_TYPE_WEIGHTS.NORMAL.unlockLevel,
    weightPercent: WORD_TYPE_WEIGHTS.NORMAL.weight,
    isBonus: false,
    errorSpeedFactor: GAME_CONFIG.defaultErrorSpeedFactor,
    normalColor: 0x421a13,
    highlightColor: 0x0099ff,
  },
  BLACK: {
    kind: 'BLACK',
    unlockLevel: WORD_TYPE_WEIGHTS.BLACK.unlockLevel,
    weightPercent: WORD_TYPE_WEIGHTS.BLACK.weight,
    isBonus: false,
    errorSpeedFactor: GAME_CONFIG.blackWordErrorSpeedFactor,
    normalColor: 0xffffff,
    highlightColor: 0x0099ff,
    borderColorTransform: {
      multiplier: [0.55, 0.55, 0.55, 1],
      offset: [41, 41, 47, 0],
    },
  },
  FIRE: {
    kind: 'FIRE',
    unlockLevel: WORD_TYPE_WEIGHTS.FIRE.unlockLevel,
    weightPercent: WORD_TYPE_WEIGHTS.FIRE.weight,
    isBonus: true,
    errorSpeedFactor: GAME_CONFIG.defaultErrorSpeedFactor,
    normalColor: 0xffff99,
    highlightColor: 0x8f0149,
    bookKind: 'FIRE',
  },
  ICE: {
    kind: 'ICE',
    unlockLevel: WORD_TYPE_WEIGHTS.ICE.unlockLevel,
    weightPercent: WORD_TYPE_WEIGHTS.ICE.weight,
    isBonus: true,
    errorSpeedFactor: GAME_CONFIG.defaultErrorSpeedFactor,
    normalColor: 0xffffff,
    highlightColor: 0x0f367b,
    bookKind: 'ICE',
  },
  SLOW: {
    kind: 'SLOW',
    unlockLevel: WORD_TYPE_WEIGHTS.SLOW.unlockLevel,
    weightPercent: WORD_TYPE_WEIGHTS.SLOW.weight,
    isBonus: true,
    errorSpeedFactor: GAME_CONFIG.defaultErrorSpeedFactor,
    normalColor: 0xcc0000,
    highlightColor: 0x014b26,
    bookKind: 'SLOW',
  },
  WIND: {
    kind: 'WIND',
    unlockLevel: WORD_TYPE_WEIGHTS.WIND.unlockLevel,
    weightPercent: WORD_TYPE_WEIGHTS.WIND.weight,
    isBonus: true,
    errorSpeedFactor: GAME_CONFIG.defaultErrorSpeedFactor,
    normalColor: 0xffff00,
    highlightColor: 0xff9900,
    bookKind: 'WIND',
  },
};

export const WORD_KIND_ORDER: readonly WordKind[] = [
  'NORMAL',
  'FIRE',
  'ICE',
  'BLACK',
  'SLOW',
  'WIND',
];

export const ALL_WORD_KINDS: readonly WordKind[] = [
  'NORMAL',
  'BLACK',
  'FIRE',
  'ICE',
  'SLOW',
  'WIND',
];

export const BOOK_LABELS: Record<BookKind, string> = {
  FIRE: 'FIRE',
  ICE: 'ICE',
  SLOW: 'SLOW',
  WIND: 'WIND',
};

export function wordTypesAvailableAtLevel(level: number): WordTypeDefinition[] {
  return ALL_WORD_KINDS.map((kind) => WORD_TYPES[kind]).filter(
    (definition) => definition.unlockLevel <= level,
  );
}

/**
 * Bonus words pick the type whose unlock level
 * equals the current level (falling back to NORMAL for levels without one).
 */
export function magicWordKindForLevel(level: number): WordKind {
  const match = ALL_WORD_KINDS.find((kind) => WORD_TYPES[kind].unlockLevel === level);
  return match ?? 'NORMAL';
}
