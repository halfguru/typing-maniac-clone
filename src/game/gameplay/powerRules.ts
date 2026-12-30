import { GAME_CONFIG } from '../config/constants';

export interface PowerWindow {
  readonly warningDelayMs: number;
  readonly endDelayMs: number;
}

export function freezeWindow(): PowerWindow {
  return {
    warningDelayMs: GAME_CONFIG.freezeDurationMs * GAME_CONFIG.freezeWarningFactor,
    endDelayMs: GAME_CONFIG.freezeDurationMs,
  };
}

export function slowWindow(): PowerWindow {
  return {
    warningDelayMs: GAME_CONFIG.slowDurationMs * GAME_CONFIG.slowWarningFactor,
    endDelayMs: GAME_CONFIG.slowDurationMs,
  };
}
