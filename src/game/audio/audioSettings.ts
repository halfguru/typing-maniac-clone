import { readLocalStorage, writeLocalStorage } from '../core/storage';

/**
 * Global audio preferences shared by the menu and gameplay scenes.
 * Persisted in localStorage so toggles and volume sliders survive reloads.
 */

export const AUDIO_SETTINGS_STORAGE_KEY = 'typing-maniac:audio:v1';

export interface AudioSettings {
  readonly music: boolean;
  readonly effects: boolean;
  readonly musicVolume: number;
  readonly effectsVolume: number;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  music: true,
  effects: true,
  musicVolume: 0.7,
  effectsVolume: 0.8,
};

function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(1, Math.max(0, value));
}

export function parseAudioSettings(raw: string | null): AudioSettings {
  if (!raw) {
    return DEFAULT_AUDIO_SETTINGS;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return DEFAULT_AUDIO_SETTINGS;
    }
    const settings = parsed as Record<string, unknown>;
    return {
      music: typeof settings.music === 'boolean' ? settings.music : DEFAULT_AUDIO_SETTINGS.music,
      effects:
        typeof settings.effects === 'boolean' ? settings.effects : DEFAULT_AUDIO_SETTINGS.effects,
      musicVolume: clampVolume(settings.musicVolume, DEFAULT_AUDIO_SETTINGS.musicVolume),
      effectsVolume: clampVolume(settings.effectsVolume, DEFAULT_AUDIO_SETTINGS.effectsVolume),
    };
  } catch {
    return DEFAULT_AUDIO_SETTINGS;
  }
}

function loadAudioSettings(): AudioSettings {
  return parseAudioSettings(readLocalStorage(AUDIO_SETTINGS_STORAGE_KEY));
}

let current = loadAudioSettings();

function persist(): void {
  writeLocalStorage(AUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(current));
}

function update(next: AudioSettings): void {
  current = next;
  persist();
}

export function getAudioSettings(): AudioSettings {
  return current;
}

export function isMusicEnabled(): boolean {
  return current.music;
}

export function setMusicEnabled(enabled: boolean): void {
  update({ ...current, music: enabled });
}

export function isEffectsEnabled(): boolean {
  return current.effects;
}

export function setEffectsEnabled(enabled: boolean): void {
  update({ ...current, effects: enabled });
}

export function getMusicVolume(): number {
  return current.musicVolume;
}

export function setMusicVolume(volume: number): void {
  update({ ...current, musicVolume: clampVolume(volume, current.musicVolume) });
}

export function getEffectsVolume(): number {
  return current.effectsVolume;
}

export function setEffectsVolume(volume: number): void {
  update({ ...current, effectsVolume: clampVolume(volume, current.effectsVolume) });
}
