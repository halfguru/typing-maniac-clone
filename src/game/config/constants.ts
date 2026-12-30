/**
 * Original Typing Maniac constants.
 * Sources: juego/Configuracion/ConfiguracionDelJuego.as, ConfiguracionDeNivel.as,
 * and framework/modos/MindJolt.as. See docs/ORIGINAL_SPEC.md.
 */

export const STAGE = {
  width: 625,
  height: 510,
  fps: 30,
  /** Internal HD render multiplier; logical coordinates stay at 625x510. */
  renderScale: 2,
  /** Position of the `holderDelAreaSuperior` container in stage pixels. */
  holderX: 314,
  holderY: 260,
} as const;

/** Gameplay world coordinates are relative to the holder origin. */
export const WORLD = {
  spawnXMin: -145,
  spawnXMax: 175,
  spawnY: -250,
  floorY: 200,
  activeWordX: -2,
  activeWordY: 220,
  playerX: -4,
  playerY: 34,
  handsX: -3,
  handsY: 103,
  deskX: -74,
  deskY: 119,
  typewriterX: -4,
  typewriterY: 104,
  limitSignX: 152,
  limitSignY: 183,
  levelLabelX: 300,
  levelLabelY: -197,
  scoreLabelX: 300,
  scoreLabelY: -153,
  redFaceThresholdY: 120,
  countdownX: 0,
  countdownY: -100,
  lostSignX: -5,
  lostSignY: -260,
} as const;

export const ACTIVE_WORD = {
  maxLetters: 10,
  validLetters: [
    'A',
    'B',
    'C',
    'D',
    'E',
    'F',
    'G',
    'H',
    'I',
    'J',
    'K',
    'L',
    'M',
    'N',
    'O',
    'P',
    'Q',
    'R',
    'S',
    'T',
    'U',
    'V',
    'W',
    'X',
    'Y',
    'Z',
    'Ñ',
    'Ä',
    'Ö',
    'Ü',
    'Å',
  ],
  leftHandKeys: ['Y', 'U', 'I', 'O', 'P', 'H', 'J', 'K', 'L', 'Ñ', 'N', 'M', '7', '8', '9', '0'],
  rightHandKeys: [
    'Q',
    'W',
    'E',
    'R',
    'T',
    'A',
    'S',
    'D',
    'F',
    'G',
    'Z',
    'X',
    'C',
    'V',
    'B',
    'Ä',
    'Ö',
    'Ü',
    'Å',
  ],
} as const;

export const GAME_CONFIG = {
  scorePerLetter: 10,
  extraScorePerLetterInStreak: 2,
  extraScorePerWordPerLevel: 2,
  maxBonusBooks: 6,
  freezeDurationMs: 8000,
  slowDurationMs: 12000,
  slowFactor: 2,
  errorMinRemainingSeconds: 0.133,
  firstBonusLevel: 2,
  lastBonusLevel: 6,
  magicWordEvery: 5,
  defaultErrorSpeedFactor: 2,
  blackWordErrorSpeedFactor: 12,
  freezeWarningFactor: 0.7,
  slowWarningFactor: 0.7,
  redTintThresholdPercent: 50,
  greenTintThresholdPercent: 75,
} as const;

/** Word-type gates and weighted spawn percentages (ConfiguracionDeNivel). */
export const WORD_TYPE_WEIGHTS = {
  NORMAL: { unlockLevel: 1, weight: 80 },
  NEGRA: { unlockLevel: 2, weight: 10 },
  FUEGO: { unlockLevel: 3, weight: 2 },
  FRIO: { unlockLevel: 4, weight: 3 },
  LENTO: { unlockLevel: 5, weight: 3 },
  VIDA: { unlockLevel: 6, weight: 3 },
} as const;

/** Stack values that switch the streak indicator to IN A ROW. */
export const IN_A_ROW_VALUES = [
  10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650,
  700, 750, 800, 850,
] as const;

export const AUDIO_DEFAULTS = {
  musicVolume: 20,
  effectsVolume: 100,
  globalVolume: 100,
} as const;

export const UI_VOLUMES: Record<string, number> = {
  'principal/click': 50,
  'principal/over': 20,
  'secundario/click': 50,
  'secundario/over': 20,
  'tab/click': 50,
  'tab/over': 20,
  'scroll/click': 50,
  'scroll/over': 20,
};
