import { readLocalStorage, writeLocalStorage } from './storage';

/**
 * Persisted visual accessibility preferences shared across scenes.
 */
export interface DisplaySettings {
  readonly reducedMotion: boolean;
  readonly highContrast: boolean;
}

export const DISPLAY_SETTINGS_STORAGE_KEY = 'typing-maniac:display:v1';

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  reducedMotion: false,
  highContrast: false,
};

export function parseDisplaySettings(raw: string | null): DisplaySettings {
  if (!raw) {
    return DEFAULT_DISPLAY_SETTINGS;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return DEFAULT_DISPLAY_SETTINGS;
    }
    const settings = parsed as Record<string, unknown>;
    return {
      reducedMotion:
        typeof settings.reducedMotion === 'boolean'
          ? settings.reducedMotion
          : DEFAULT_DISPLAY_SETTINGS.reducedMotion,
      highContrast:
        typeof settings.highContrast === 'boolean'
          ? settings.highContrast
          : DEFAULT_DISPLAY_SETTINGS.highContrast,
    };
  } catch {
    return DEFAULT_DISPLAY_SETTINGS;
  }
}

function loadDisplaySettings(): DisplaySettings {
  return parseDisplaySettings(readLocalStorage(DISPLAY_SETTINGS_STORAGE_KEY));
}

let current = loadDisplaySettings();

function persist(): void {
  writeLocalStorage(DISPLAY_SETTINGS_STORAGE_KEY, JSON.stringify(current));
}

export function getDisplaySettings(): DisplaySettings {
  return current;
}

export function isReducedMotion(): boolean {
  return current.reducedMotion;
}

export function setReducedMotion(enabled: boolean): void {
  current = { ...current, reducedMotion: enabled };
  persist();
}

export function isHighContrast(): boolean {
  return current.highContrast;
}

export function setHighContrast(enabled: boolean): void {
  current = { ...current, highContrast: enabled };
  persist();
}
