import { describe, expect, it } from 'vitest';

import { ParkMillerRng } from '../../src/game/core/rng';

describe('ParkMillerRng', () => {
  it('matches the original Park–Miller LCG sequence', () => {
    const rng = new ParkMillerRng(1);
    expect(rng.nextInt()).toBe(16807);
    expect(rng.nextInt()).toBe(282475249);
    expect(rng.nextInt()).toBe(1622650073);
  });

  it('computes nextDouble as nextInt / 2147483647', () => {
    const rng = new ParkMillerRng(1);
    expect(rng.nextDouble()).toBeCloseTo(16807 / 2147483647, 12);
  });

  it('reproduces the 0.4999-adjusted nextIntRange rounding', () => {
    const rng = new ParkMillerRng(1);
    // nextDouble ≈ 0.000007826 -> round(-30.4999 + 60.9998 * 0.000007826) = -30
    expect(rng.nextIntRange(-30, 30)).toBe(-30);
    // nextDouble ≈ 0.131533 -> round(-30.4999 + 60.9998 * 0.131533) = -22
    expect(rng.nextIntRange(-30, 30)).toBe(-22);
  });

  it('supports nextDoubleRange and rejects zero seeds', () => {
    const rng = new ParkMillerRng(1);
    expect(rng.nextDoubleRange(10, 20)).toBeGreaterThanOrEqual(10);
    expect(rng.nextDoubleRange(10, 20)).toBeLessThan(20);
    expect(() => new ParkMillerRng(0)).toThrow();
  });

  it('produces a time-based non-zero seed for -1', () => {
    const rng = new ParkMillerRng(-1);
    expect(rng.seed).toBeGreaterThanOrEqual(1);
    expect(rng.seed).toBeLessThanOrEqual(65534);
  });

  it('supports reading and resetting the seed', () => {
    const rng = new ParkMillerRng(5);
    expect(rng.seed).toBe(5);
    rng.seed = 1;
    expect(rng.nextInt()).toBe(16807);
    expect(() => {
      rng.seed = 0;
    }).toThrow();
  });
});
