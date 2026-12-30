/**
 * Original level/difficulty rules.
 * Sources: juego/Nivel/Control/ReglaDeJuego.as and ReglasDeJuego/*.
 * See docs/ORIGINAL_SPEC.md §8.
 */

import type { RngLike } from '../core/rng';

export interface RuleParameterConfig {
  /** First level where this row applies (inclusive). */
  levelFrom: number;
  meanMin: number;
  meanMax: number;
  meanBase: number;
  meanIncrement: number;
  meanEveryLevels: number;
  deltaMin: number;
  deltaMax: number;
  deltaBase: number;
  deltaIncrement: number;
  deltaEveryLevels: number;
}

type RawConfig = readonly [
  meanMin: number,
  meanMax: number,
  meanBase: number,
  meanIncrement: number,
  meanEveryLevels: number,
  levelFrom: number,
  deltaMin?: number,
  deltaMax?: number,
  deltaBase?: number,
  deltaIncrement?: number,
  deltaEveryLevels?: number,
];

/**
 * The original `ConfiguracionParametroEstandar` constructor takes `int` args,
 * so fractional literals in the source are truncated at runtime.
 */
function config(raw: RawConfig): RuleParameterConfig {
  const [
    meanMin,
    meanMax,
    meanBase,
    meanIncrement,
    meanEveryLevels,
    levelFrom,
    deltaMin = 0,
    deltaMax = 0,
    deltaBase = 0,
    deltaIncrement = 0,
    deltaEveryLevels = 1,
  ] = raw;

  return {
    levelFrom: Math.trunc(levelFrom),
    meanMin: Math.trunc(meanMin),
    meanMax: Math.trunc(meanMax),
    meanBase: Math.trunc(meanBase),
    meanIncrement: Math.trunc(meanIncrement),
    meanEveryLevels: Math.trunc(meanEveryLevels),
    deltaMin: Math.trunc(deltaMin),
    deltaMax: Math.trunc(deltaMax),
    deltaBase: Math.trunc(deltaBase),
    deltaIncrement: Math.trunc(deltaIncrement),
    deltaEveryLevels: Math.trunc(deltaEveryLevels),
  };
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) {
    return min;
  }
  if (value > max) {
    return max;
  }
  return value;
}

export class ParameterRule {
  private readonly configs: RuleParameterConfig[];

  constructor(rawConfigs: readonly RawConfig[]) {
    this.configs = rawConfigs.map(config).sort((a, b) => a.levelFrom - b.levelFrom);
  }

  private configForLevel(level: number): RuleParameterConfig {
    const first = this.configs[0];
    if (!first) {
      throw new Error('ParameterRule requires at least one configuration');
    }
    let current = first;
    for (const candidate of this.configs) {
      if (candidate.levelFrom === level) {
        return candidate;
      }
      if (candidate.levelFrom > level) {
        return current;
      }
      current = candidate;
    }
    return current;
  }

  private valueAt(
    level: number,
    base: keyof Pick<RuleParameterConfig, 'meanBase' | 'deltaBase'>,
    increment: keyof Pick<RuleParameterConfig, 'meanIncrement' | 'deltaIncrement'>,
    every: keyof Pick<RuleParameterConfig, 'meanEveryLevels' | 'deltaEveryLevels'>,
    min: keyof Pick<RuleParameterConfig, 'meanMin' | 'deltaMin'>,
    max: keyof Pick<RuleParameterConfig, 'meanMax' | 'deltaMax'>,
  ): number {
    const current = this.configForLevel(level);
    const stepsSinceStart = level - current.levelFrom;
    const steps = Math.floor(stepsSinceStart / current[every]);
    const value = current[base] + current[increment] * steps;
    return clamp(value, current[min], current[max]);
  }

  valueWithoutDeviation(level: number): number {
    return this.valueAt(
      level,
      'meanBase',
      'meanIncrement',
      'meanEveryLevels',
      'meanMin',
      'meanMax',
    );
  }

  deltaWithoutDeviation(level: number): number {
    return this.valueAt(
      level,
      'deltaBase',
      'deltaIncrement',
      'deltaEveryLevels',
      'deltaMin',
      'deltaMax',
    );
  }

  /**
   * Mirrors `ReglaDeJuego.ValorConDesviacion`:
   * mean + round(mean * (randomInt(-delta, delta) / 100)), clamped to [meanMin, meanMax].
   * Always consumes RNG from `rng` (even when delta is 0), as the original does.
   */
  valueWithDeviation(level: number, rng: RngLike): number {
    const current = this.configForLevel(level);
    const mean = this.valueWithoutDeviation(level);
    const delta = this.deltaWithoutDeviation(level);
    const rolled = rng.nextIntRange(-delta, delta);
    const percent = rolled / 100;
    const value = mean + Math.round(mean * percent);
    return clamp(value, current.meanMin, current.meanMax);
  }
}

export const Rules = {
  /** Milliseconds between word spawns. */
  spawnInterval: new ParameterRule([
    [150, 10000, 1300, -150, 1, 1, 0, 50, 30, 0, 1],
    [150, 10000, 850, -50, 1, 4, 0, 50, 30, 0, 1],
    [150, 10000, 770, -20, 1, 8, 0, 50, 30, 0, 1],
    [150, 10000, 690, -10, 1, 12, 0, 50, 30, 0, 1],
  ]),
  /** Seconds a word takes to fall from y=-250 to y=200 (before truncation quirks). */
  descentTime: new ParameterRule([
    [3.33, 50, 21.66, -3.33, 1, 1, 0, 60, 0, 9, 2],
    [3.33, 50, 15, -2.66, 1, 3, 0, 60, 18, 9, 2],
    [3.33, 50, 9.66, -1.33, 1, 5, 0, 60, 18, 9, 2],
    [2.6, 50, 5.66, -0.6, 2, 8, 0, 60, 18, 9, 2],
  ]),
  /** Target word length (dictionary lookup length). */
  wordLength: new ParameterRule([[3, 10, 4, 1, 4, 1, 0, 50, 12, 7, 4]]),
  /** Maximum concurrent words in the library. */
  maxWordsOnScreen: new ParameterRule([[5, 100, 15, 0, 1, 1]]),
  /** Correct words required to advance a level. */
  wordsToLevelUp: new ParameterRule([[5, 100, 8, 2, 2, 1]]),
  /** Lost words allowed before game over. */
  wordsToLose: new ParameterRule([
    [5, 100, 8, 2, 2, 1],
    [5, 100, 14, 1, 2, 7],
    [5, 100, 17, 1, 8, 13],
  ]),
} as const;

export function spawnInterval(level: number, rng: RngLike): number {
  return Rules.spawnInterval.valueWithDeviation(level, rng);
}

export function descentDuration(level: number, rng: RngLike): number {
  return Rules.descentTime.valueWithDeviation(level, rng);
}

export function targetWordLength(level: number, rng: RngLike): number {
  return Rules.wordLength.valueWithDeviation(level, rng);
}

export function maxWordsOnScreen(level: number, rng: RngLike): number {
  return Rules.maxWordsOnScreen.valueWithDeviation(level, rng);
}

export function wordsToLevelUp(level: number, rng: RngLike): number {
  return Rules.wordsToLevelUp.valueWithDeviation(level, rng);
}

export function wordsToLose(level: number, rng: RngLike): number {
  return Rules.wordsToLose.valueWithDeviation(level, rng);
}
