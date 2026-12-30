import { describe, expect, it } from 'vitest';

import { GAME_CONFIG, WORLD } from '../../src/game/config/constants';
import { WordMotion } from '../../src/game/gameplay/wordMotion';

describe('WordMotion', () => {
  it('falls linearly from its start position and lands at the floor', () => {
    const motion = new WordMotion(0, 10);
    expect(motion.advance(5000)).toBe(false);
    expect(motion.y).toBeCloseTo(100, 5);
    expect(motion.remainingSeconds).toBeCloseTo(5, 5);
    expect(motion.isAtRedLine).toBe(true);

    expect(motion.advance(5000)).toBe(true);
    expect(motion.y).toBe(WORLD.floorY);
    expect(motion.remainingSeconds).toBeCloseTo(0, 5);
  });

  it('reports red-line threshold', () => {
    expect(new WordMotion(WORLD.floorY - WORLD.redFaceThresholdY - 1, 10).isAtRedLine).toBe(false);
    expect(new WordMotion(WORLD.floorY - WORLD.redFaceThresholdY, 10).isAtRedLine).toBe(true);
  });

  it('pauses while frozen and resumes after unfreeze', () => {
    const motion = new WordMotion(0, 10);
    motion.freeze();
    expect(motion.advance(2000)).toBe(false);
    expect(motion.y).toBe(0);
    expect(motion.remainingSeconds).toBe(10);

    motion.unfreeze();
    expect(motion.advance(1000)).toBe(false);
    expect(motion.y).toBeCloseTo(20, 5);
  });

  it('slow stacks and speedUp restores time', () => {
    const motion = new WordMotion(0, 10);
    motion.slowdown();
    motion.slowdown();
    expect(motion.remainingSeconds).toBeCloseTo(40, 5);
    motion.speedUp();
    expect(motion.remainingSeconds).toBeCloseTo(20, 5);
    motion.speedUp();
    motion.speedUp();
    expect(motion.remainingSeconds).toBeCloseTo(10, 5);
  });

  it('applies error speed-up with a minimum remaining time and immediate landing near floor', () => {
    const motion = new WordMotion(0, 10);
    motion.applyErrorSpeedUp(2);
    expect(motion.remainingSeconds).toBe(5);
    motion.applyErrorSpeedUp(GAME_CONFIG.blackWordErrorSpeedFactor);
    expect(motion.remainingSeconds).toBeCloseTo(5 / 12, 5);
    motion.applyErrorSpeedUp(100);
    expect(motion.remainingSeconds).toBe(GAME_CONFIG.errorMinRemainingSeconds);
    motion.applyErrorSpeedUp(2);
    expect(motion.remainingSeconds).toBe(GAME_CONFIG.errorMinRemainingSeconds);

    const nearFloor = new WordMotion(WORLD.floorY - 1, 10);
    expect(nearFloor.applyErrorSpeedUp(2)).toBe(true);
  });
});
