import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { WordDictionary } from '../../src/game/core/dictionary';
import { ParkMillerRng } from '../../src/game/core/rng';
import { chooseWordKind } from '../../src/game/words/weightedPicker';
import {
  magicWordKindForLevel,
  WORD_KIND_ORDER,
  wordTypesAvailableAtLevel,
} from '../../src/game/words/wordTypes';

describe('WordDictionary', () => {
  it('buckets words by exact length and picks with nextInt() % bucket.length', () => {
    const dictionary = WordDictionary.fromText('cat\ndog\nbird\nfish\n');
    const rng = new ParkMillerRng(1); // first nextInt() = 16807, 16807 % 2 = 1

    expect(dictionary.totalWords).toBe(4);
    expect(dictionary.minWordLength).toBe(3);
    expect(dictionary.maxWordLength).toBe(4);
    expect(dictionary.hasWord('bird')).toBe(true);
    expect(dictionary.hasWord('cat')).toBe(true);
    expect(dictionary.hasWord('nope')).toBe(false);
    expect(dictionary.pickWordForLength(3, rng)).toBe('dog');
  });

  it('clamps requested length to the dictionary range', () => {
    const dictionary = WordDictionary.fromText('cat\ndog\nbird\nfish\n');
    expect(dictionary.pickWordForLength(1, new ParkMillerRng(1))).toHaveLength(3);
    expect(dictionary.pickWordForLength(99, new ParkMillerRng(1))).toHaveLength(4);
  });

  it('loads the curated original dictionary (27,963 words)', () => {
    const text = readFileSync(
      new URL('../../public/assets/original/data/dictionary.txt', import.meta.url),
      'utf8',
    );
    const dictionary = WordDictionary.fromText(text);
    expect(dictionary.totalWords).toBe(27963);
    expect(dictionary.minWordLength).toBeGreaterThan(0);
    expect(dictionary.maxWordLength).toBeLessThanOrEqual(40);
    expect(dictionary.hasWord('which')).toBe(true);
    expect(dictionary.hasWord('their')).toBe(true);
    expect(dictionary.wordsOfLength(4).length).toBeGreaterThan(0);
  });

  it('skips empty words and words longer than 40 letters', () => {
    const dictionary = WordDictionary.fromText('\n\n  \ncat\n' + 'a'.repeat(41));
    expect(dictionary.totalWords).toBe(1);
    expect(dictionary.hasWord('')).toBe(false);
    expect(dictionary.hasWord('a'.repeat(41))).toBe(false);
    expect(dictionary.wordsOfLength(99)).toEqual([]);
  });

  it('handles empty dictionaries and gaps in length buckets', () => {
    const empty = new WordDictionary([]);
    expect(empty.minWordLength).toBe(0);
    expect(empty.maxWordLength).toBe(0);
    expect(() => empty.pickWordForLength(4, new ParkMillerRng(1))).toThrow();

    const gapped = new WordDictionary(['cat', 'birds']);
    expect(gapped.minWordLength).toBe(3);
    expect(gapped.maxWordLength).toBe(5);
    expect(() => gapped.pickWordForLength(4, new ParkMillerRng(1))).toThrow();
  });
});

describe('word types', () => {
  it('unlocks types at the original levels and weights', () => {
    expect(wordTypesAvailableAtLevel(1).map((t) => t.kind)).toEqual(['NORMAL']);
    expect(wordTypesAvailableAtLevel(2).map((t) => t.kind)).toEqual(['NORMAL', 'NEGRA']);
    expect(wordTypesAvailableAtLevel(6).map((t) => t.kind)).toEqual([
      'NORMAL',
      'NEGRA',
      'FUEGO',
      'FRIO',
      'LENTO',
      'VIDA',
    ]);
    expect(WORD_KIND_ORDER).toEqual(['NORMAL', 'FUEGO', 'FRIO', 'NEGRA', 'LENTO', 'VIDA']);
  });

  it('forces the level-specific magic word at levels 2–6', () => {
    expect(magicWordKindForLevel(1)).toBe('NORMAL');
    expect(magicWordKindForLevel(2)).toBe('NEGRA');
    expect(magicWordKindForLevel(3)).toBe('FUEGO');
    expect(magicWordKindForLevel(4)).toBe('FRIO');
    expect(magicWordKindForLevel(5)).toBe('LENTO');
    expect(magicWordKindForLevel(6)).toBe('VIDA');
    expect(magicWordKindForLevel(7)).toBe('NORMAL');
  });

  it('turns every 5th generated word of levels 2–6 into the magic word', () => {
    const rng = new ParkMillerRng(1);
    expect(chooseWordKind(2, 4, rng)).toBeTypeOf('string');
    expect(chooseWordKind(2, 5, new ParkMillerRng(1))).toBe('NEGRA');
    expect(chooseWordKind(3, 5, new ParkMillerRng(1))).toBe('FUEGO');
    expect(chooseWordKind(4, 10, new ParkMillerRng(1))).toBe('FRIO');
    expect(chooseWordKind(5, 15, new ParkMillerRng(1))).toBe('LENTO');
    expect(chooseWordKind(6, 20, new ParkMillerRng(1))).toBe('VIDA');
  });
});
