/**
 * Word dictionary matching the original `Lexico` behavior:
 * words are bucketed by exact length and a word of a requested length is picked
 * uniformly at random from that bucket.
 * See docs/ORIGINAL_SPEC.md §12.
 */

import type { RngLike } from './rng';

const MAX_SUPPORTED_LENGTH = 40;

export class WordDictionary {
  private readonly buckets: string[][] = Array.from({ length: MAX_SUPPORTED_LENGTH + 1 }, () => []);
  private readonly sets: Set<string>[] = Array.from(
    { length: MAX_SUPPORTED_LENGTH + 1 },
    () => new Set<string>(),
  );
  private minLength = Number.POSITIVE_INFINITY;
  private maxLength = 0;

  constructor(words: Iterable<string>) {
    for (const rawWord of words) {
      const word = rawWord.trim();
      if (word.length === 0 || word.length > MAX_SUPPORTED_LENGTH) {
        continue;
      }
      this.buckets[word.length]!.push(word);
      this.sets[word.length]!.add(word);
      this.minLength = Math.min(this.minLength, word.length);
      this.maxLength = Math.max(this.maxLength, word.length);
    }
  }

  static fromText(text: string): WordDictionary {
    return new WordDictionary(text.split(/\r?\n/));
  }

  get minWordLength(): number {
    return this.maxLength === 0 ? 0 : this.minLength;
  }

  get maxWordLength(): number {
    return this.maxLength;
  }

  get totalWords(): number {
    let total = 0;
    for (let length = 0; length <= MAX_SUPPORTED_LENGTH; length += 1) {
      total += this.buckets[length]?.length ?? 0;
    }
    return total;
  }

  wordsOfLength(length: number): readonly string[] {
    return this.buckets[length] ?? [];
  }

  hasWord(word: string): boolean {
    if (word.length > MAX_SUPPORTED_LENGTH) {
      return false;
    }
    return this.sets[word.length]?.has(word) ?? false;
  }

  /**
   * Mirrors `Lexico.ObtenerAlgunaPalabra(length)`:
   * clamp the requested length to the dictionary range, then pick
   * `bucket[rng.nextInt() % bucket.length]`.
   */
  pickWordForLength(targetLength: number, rng: RngLike): string {
    if (this.maxLength === 0) {
      throw new Error('Dictionary is empty');
    }
    let length = Math.trunc(targetLength);
    if (length < this.minLength) {
      length = this.minLength;
    }
    if (length > this.maxLength) {
      length = this.maxLength;
    }
    const bucket = this.buckets[length];
    if (!bucket || bucket.length === 0) {
      // The original assumes every length between min and max has entries.
      throw new Error(`No words of length ${length} in dictionary`);
    }
    const index = rng.nextInt() % bucket.length;
    const picked = bucket[index];
    if (picked === undefined) {
      throw new Error(`No word picked for length ${length}`);
    }
    return picked;
  }
}
