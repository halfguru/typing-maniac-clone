/**
 * Deterministic RNG matching the original game's GeneradorDeNumerosAleatorios
 * (Park–Miller LCG). See docs/ORIGINAL_SPEC.md §13.
 */

const MULTIPLIER = 16807;
const MODULUS = 2147483647;

export interface RngLike {
  nextInt(): number;
  nextDouble(): number;
  nextIntRange(min: number, max: number): number;
  nextDoubleRange(min: number, max: number): number;
}

export class ParkMillerRng implements RngLike {
  private state: number;

  constructor(seed: number = -1) {
    if (seed === 0) {
      throw new Error('La semilla no puede ser 0');
    }
    this.state = seed === -1 ? 1 + (Date.now() % 65534) : seed >>> 0;
  }

  /** Current raw seed value (mirrors `semilla` in the original). */
  get seed(): number {
    return this.state;
  }

  set seed(value: number) {
    if (value === 0) {
      throw new Error('La semilla no puede ser 0');
    }
    this.state = value >>> 0;
  }

  nextInt(): number {
    this.state = (this.state * MULTIPLIER) % MODULUS;
    return this.state;
  }

  nextDouble(): number {
    return this.nextInt() / MODULUS;
  }

  /**
   * Mirrors the original's quirky rounding range:
   * min -= 0.4999; max += 0.4999; round(min + (max - min) * nextDouble()).
   */
  nextIntRange(min: number, max: number): number {
    min -= 0.4999;
    max += 0.4999;
    return Math.round(min + (max - min) * this.nextDouble());
  }

  nextDoubleRange(min: number, max: number): number {
    return min + (max - min) * this.nextDouble();
  }
}
