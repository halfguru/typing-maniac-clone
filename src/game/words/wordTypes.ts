/**
 * Falling-word and bonus-book definitions from the original game.
 * Sources: juego/Generador/ConstructorDePalabras*.as, juego/Palabra/Vista/*.as,
 * juego/Generador/ConstructorDeLibro*.as, juego/Configuracion/ConfiguracionDeNivel.as.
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
  NEGRA: {
    kind: 'NEGRA',
    unlockLevel: WORD_TYPE_WEIGHTS.NEGRA.unlockLevel,
    weightPercent: WORD_TYPE_WEIGHTS.NEGRA.weight,
    isBonus: false,
    errorSpeedFactor: GAME_CONFIG.blackWordErrorSpeedFactor,
    normalColor: 0xffffff,
    highlightColor: 0x0099ff,
    borderColorTransform: {
      multiplier: [0.55, 0.55, 0.55, 1],
      offset: [41, 41, 47, 0],
    },
  },
  FUEGO: {
    kind: 'FUEGO',
    unlockLevel: WORD_TYPE_WEIGHTS.FUEGO.unlockLevel,
    weightPercent: WORD_TYPE_WEIGHTS.FUEGO.weight,
    isBonus: true,
    errorSpeedFactor: GAME_CONFIG.defaultErrorSpeedFactor,
    normalColor: 0xffff99,
    highlightColor: 0x8f0149,
    bookKind: 'FIRE',
  },
  FRIO: {
    kind: 'FRIO',
    unlockLevel: WORD_TYPE_WEIGHTS.FRIO.unlockLevel,
    weightPercent: WORD_TYPE_WEIGHTS.FRIO.weight,
    isBonus: true,
    errorSpeedFactor: GAME_CONFIG.defaultErrorSpeedFactor,
    normalColor: 0xffffff,
    highlightColor: 0x0f367b,
    bookKind: 'ICE',
  },
  LENTO: {
    kind: 'LENTO',
    unlockLevel: WORD_TYPE_WEIGHTS.LENTO.unlockLevel,
    weightPercent: WORD_TYPE_WEIGHTS.LENTO.weight,
    isBonus: true,
    errorSpeedFactor: GAME_CONFIG.defaultErrorSpeedFactor,
    normalColor: 0xcc0000,
    highlightColor: 0x014b26,
    bookKind: 'SLOW',
  },
  VIDA: {
    kind: 'VIDA',
    unlockLevel: WORD_TYPE_WEIGHTS.VIDA.unlockLevel,
    weightPercent: WORD_TYPE_WEIGHTS.VIDA.weight,
    isBonus: true,
    errorSpeedFactor: GAME_CONFIG.defaultErrorSpeedFactor,
    normalColor: 0xffff00,
    highlightColor: 0xff9900,
    bookKind: 'WIND',
  },
};

export const WORD_KIND_ORDER: readonly WordKind[] = [
  'NORMAL',
  'FUEGO',
  'FRIO',
  'NEGRA',
  'LENTO',
  'VIDA',
];

export const ALL_WORD_KINDS: readonly WordKind[] = [
  'NORMAL',
  'NEGRA',
  'FUEGO',
  'FRIO',
  'LENTO',
  'VIDA',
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
 * The original `EstadoBonus` constructor picks the word type whose unlock level
 * equals the current level (falling back to NORMAL for levels without one).
 */
export function magicWordKindForLevel(level: number): WordKind {
  const match = ALL_WORD_KINDS.find((kind) => WORD_TYPES[kind].unlockLevel === level);
  return match ?? 'NORMAL';
}
