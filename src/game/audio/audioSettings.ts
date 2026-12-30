import { readLocalStorage, writeLocalStorage } from '../core/storage';

/**
 * Global audio toggles shared by the menu and gameplay scenes.
 * Settings are persisted in localStorage so they survive reloads.
 */

export const AUDIO_SETTINGS_STORAGE_KEY = 'typing-maniac:audio:v1';

interface StoredAudioSettings {
  readonly music?: unknown;
  readonly effects?: unknown;
}

function loadAudioSettings(): { music: boolean; effects: boolean } {
  const raw = readLocalStorage(AUDIO_SETTINGS_STORAGE_KEY);
  if (!raw) {
    return { music: true, effects: true };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return { music: true, effects: true };
    }
    const settings = parsed as StoredAudioSettings;
    return {
      music: typeof settings.music === 'boolean' ? settings.music : true,
      effects: typeof settings.effects === 'boolean' ? settings.effects : true,
    };
  } catch {
    return { music: true, effects: true };
  }
}

const loaded = loadAudioSettings();
let musicEnabled = loaded.music;
let effectsEnabled = loaded.effects;

function persist(): void {
  writeLocalStorage(
    AUDIO_SETTINGS_STORAGE_KEY,
    JSON.stringify({ music: musicEnabled, effects: effectsEnabled }),
  );
}

export function isMusicEnabled(): boolean {
  return musicEnabled;
}

export function setMusicEnabled(enabled: boolean): void {
  musicEnabled = enabled;
  persist();
}

export function isEffectsEnabled(): boolean {
  return effectsEnabled;
}

export function setEffectsEnabled(enabled: boolean): void {
  effectsEnabled = enabled;
  persist();
}
