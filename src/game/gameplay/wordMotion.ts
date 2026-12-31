import { GAME_CONFIG, WORLD } from '../config/constants';

/**
 * Pure movement/timing model for a falling word (framework-independent).
 * Mirrors the original Tween/continueTo behavior: remaining time can be reduced
 * (error speed-up) or multiplied (slow) without changing the current position.
 */
export class WordMotion {
  y: number;
  remainingSeconds: number;
  frozen = false;
  readonly durationSeconds: number;

  private slowCount = 0;

  constructor(y: number, durationSeconds: number) {
    this.y = y;
    this.durationSeconds = durationSeconds;
    this.remainingSeconds = durationSeconds;
  }

  get isAtRedLine(): boolean {
    return this.y >= WORLD.floorY - WORLD.redFaceThresholdY;
  }

  /** Advance for one frame. Returns true when the word reaches the floor. */
  advance(deltaMs: number): boolean {
    if (this.frozen) {
      return false;
    }
    const dt = deltaMs / 1000;
    const step = Math.min(dt, this.remainingSeconds);
    const velocity = (WORLD.floorY - this.y) / Math.max(this.remainingSeconds, 1e-6);
    this.y += velocity * step;
    this.remainingSeconds -= step;

    if (this.remainingSeconds <= 0 || this.y >= WORLD.floorY) {
      this.y = WORLD.floorY;
      return true;
    }
    return false;
  }

  /** Apply the original error speed-up; returns true when it should land now. */
  applyErrorSpeedUp(factor: number): boolean {
    if (this.y + 1 >= WORLD.floorY) {
      return true;
    }
    this.remainingSeconds = Math.max(
      GAME_CONFIG.errorMinRemainingSeconds,
      this.remainingSeconds / factor,
    );
    return false;
  }

  slowdown(factor: number = GAME_CONFIG.slowFactor): void {
    if (this.frozen) {
      return;
    }
    this.remainingSeconds *= factor;
    this.slowCount += 1;
  }

  speedUp(factor: number = GAME_CONFIG.slowFactor): void {
    if (this.slowCount <= 0) {
      return;
    }
    this.slowCount -= 1;
    this.remainingSeconds /= factor;
  }

  freeze(): void {
    this.frozen = true;
  }

  unfreeze(): void {
    this.frozen = false;
  }
}
