import { describe, expect, it } from 'vitest';

import {
  maxWordsOnScreen,
  Rules,
  spawnInterval,
  targetWordLength,
  wordsToLevelUp,
  wordsToLose,
} from '../../src/game/config/levelRules';
import { ParkMillerRng } from '../../src/game/core/rng';

describe('ParameterRule', () => {
  it('evaluates spawn interval means per level', () => {
    expect(Rules.spawnInterval.valueWithoutDeviation(1)).toBe(1300);
    expect(Rules.spawnInterval.valueWithoutDeviation(2)).toBe(1150);
    expect(Rules.spawnInterval.valueWithoutDeviation(3)).toBe(1000);
    expect(Rules.spawnInterval.valueWithoutDeviation(4)).toBe(850);
    expect(Rules.spawnInterval.valueWithoutDeviation(5)).toBe(800);
    expect(Rules.spawnInterval.valueWithoutDeviation(7)).toBe(700);
    expect(Rules.spawnInterval.valueWithoutDeviation(8)).toBe(770);
    expect(Rules.spawnInterval.valueWithoutDeviation(11)).toBe(710);
    expect(Rules.spawnInterval.valueWithoutDeviation(12)).toBe(690);
    expect(Rules.spawnInterval.valueWithoutDeviation(13)).toBe(680);
  });

  it('clamps spawn interval to its minimum at very high levels', () => {
    expect(Rules.spawnInterval.valueWithoutDeviation(1000)).toBe(150);
  });

  it('truncates fractional descent-time config values like the original int getters', () => {
    expect(Rules.descentTime.valueWithoutDeviation(1)).toBe(21);
    expect(Rules.descentTime.valueWithoutDeviation(2)).toBe(18);
    expect(Rules.descentTime.valueWithoutDeviation(3)).toBe(15);
    expect(Rules.descentTime.valueWithoutDeviation(4)).toBe(13);
    expect(Rules.descentTime.valueWithoutDeviation(5)).toBe(9);
    expect(Rules.descentTime.valueWithoutDeviation(6)).toBe(8);
    expect(Rules.descentTime.valueWithoutDeviation(7)).toBe(7);
    expect(Rules.descentTime.valueWithoutDeviation(8)).toBe(5);
  });

  it('evaluates word length progression', () => {
    expect(targetWordLength(1, new ParkMillerRng(1))).toBe(4);
    expect(Rules.wordLength.valueWithoutDeviation(1)).toBe(4);
    expect(Rules.wordLength.valueWithoutDeviation(4)).toBe(4);
    expect(Rules.wordLength.valueWithoutDeviation(5)).toBe(5);
    expect(Rules.wordLength.valueWithoutDeviation(9)).toBe(6);
    expect(Rules.wordLength.valueWithoutDeviation(100)).toBe(10);
    expect(Rules.wordLength.deltaWithoutDeviation(1)).toBe(12);
    expect(Rules.wordLength.deltaWithoutDeviation(5)).toBe(19);
    expect(Rules.wordLength.deltaWithoutDeviation(100)).toBe(50);
  });

  it('evaluates words needed to level up and to lose', () => {
    expect(Rules.wordsToLevelUp.valueWithoutDeviation(1)).toBe(8);
    expect(Rules.wordsToLevelUp.valueWithoutDeviation(2)).toBe(8);
    expect(Rules.wordsToLevelUp.valueWithoutDeviation(3)).toBe(10);
    expect(Rules.wordsToLevelUp.valueWithoutDeviation(5)).toBe(12);

    expect(Rules.wordsToLose.valueWithoutDeviation(1)).toBe(8);
    expect(Rules.wordsToLose.valueWithoutDeviation(5)).toBe(12);
    expect(Rules.wordsToLose.valueWithoutDeviation(7)).toBe(14);
    expect(Rules.wordsToLose.valueWithoutDeviation(8)).toBe(14);
    expect(Rules.wordsToLose.valueWithoutDeviation(9)).toBe(15);
    expect(Rules.wordsToLose.valueWithoutDeviation(13)).toBe(17);
    expect(Rules.wordsToLose.valueWithoutDeviation(21)).toBe(18);
  });

  it('matches the original deterministic values with a fixed RNG seed', () => {
    const rng = new ParkMillerRng(1);
    expect(spawnInterval(1, rng)).toBe(910);
    expect(spawnInterval(1, rng)).toBe(1014);
    expect(maxWordsOnScreen(1, new ParkMillerRng(1))).toBe(15);
    expect(wordsToLevelUp(1, new ParkMillerRng(1))).toBe(8);
    expect(wordsToLose(1, new ParkMillerRng(1))).toBe(8);
  });

  it('always clamps deviated values into [min, max]', () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const rng = new ParkMillerRng(seed);
      for (let level = 1; level <= 40; level += 1) {
        const value = spawnInterval(level, rng);
        expect(value).toBeGreaterThanOrEqual(150);
        expect(value).toBeLessThanOrEqual(10000);
      }
    }
  });
});
