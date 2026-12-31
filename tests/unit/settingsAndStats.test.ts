import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  AUDIO_SETTINGS_STORAGE_KEY,
  DEFAULT_AUDIO_SETTINGS,
  parseAudioSettings,
} from '../../src/game/audio/audioSettings';
import {
  DEFAULT_DISPLAY_SETTINGS,
  DISPLAY_SETTINGS_STORAGE_KEY,
  parseDisplaySettings,
} from '../../src/game/core/displaySettings';
import {
  EMPTY_GAME_STATS,
  GAME_STATS_STORAGE_KEY,
  parseGameStats,
  updateGameStats,
} from '../../src/game/core/stats';

function installStorage(): Map<string, string> {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  });
  return store;
}

describe('audio settings', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('parses defaults, legacy toggles, and clamps volumes', () => {
    expect(parseAudioSettings(null)).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(parseAudioSettings('not json')).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(parseAudioSettings('{"music":false,"effects":false}')).toEqual({
      music: false,
      effects: false,
      musicVolume: 0.7,
      effectsVolume: 0.8,
    });
    expect(
      parseAudioSettings('{"music":true,"effects":false,"musicVolume":2,"effectsVolume":-1}'),
    ).toEqual({ music: true, effects: false, musicVolume: 1, effectsVolume: 0 });
  });

  it('persists toggles and volume setters through localStorage', async () => {
    const store = installStorage();
    vi.resetModules();
    const settings = await import('../../src/game/audio/audioSettings');

    settings.setMusicEnabled(false);
    settings.setEffectsVolume(0.35);
    settings.setMusicVolume(0.5);
    settings.setEffectsEnabled(true);

    expect(settings.getAudioSettings()).toEqual({
      music: false,
      effects: true,
      musicVolume: 0.5,
      effectsVolume: 0.35,
    });
    expect(JSON.parse(store.get(AUDIO_SETTINGS_STORAGE_KEY) ?? 'null')).toEqual({
      music: false,
      effects: true,
      musicVolume: 0.5,
      effectsVolume: 0.35,
    });
  });
});

describe('display settings', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('parses defaults and valid toggle values', () => {
    expect(parseDisplaySettings(null)).toEqual(DEFAULT_DISPLAY_SETTINGS);
    expect(parseDisplaySettings('{bad')).toEqual(DEFAULT_DISPLAY_SETTINGS);
    expect(parseDisplaySettings('{"reducedMotion":true,"highContrast":true}')).toEqual({
      reducedMotion: true,
      highContrast: true,
    });
    expect(parseDisplaySettings('{"reducedMotion":"yes","highContrast":1}')).toEqual(
      DEFAULT_DISPLAY_SETTINGS,
    );
  });

  it('persists reduced motion and high contrast toggles', async () => {
    const store = installStorage();
    vi.resetModules();
    const display = await import('../../src/game/core/displaySettings');

    display.setReducedMotion(true);
    display.setHighContrast(true);
    expect(display.isReducedMotion()).toBe(true);
    expect(display.isHighContrast()).toBe(true);
    expect(JSON.parse(store.get(DISPLAY_SETTINGS_STORAGE_KEY) ?? 'null')).toEqual({
      reducedMotion: true,
      highContrast: true,
    });

    display.setReducedMotion(false);
    expect(display.isReducedMotion()).toBe(false);
  });
});

describe('local game stats', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('parses safely and clamps invalid values', () => {
    expect(parseGameStats(null)).toEqual(EMPTY_GAME_STATS);
    expect(parseGameStats('nope')).toEqual(EMPTY_GAME_STATS);
    expect(
      parseGameStats(
        '{"gamesPlayed":2.9,"totalWords":14,"bestStreak":7,"bestAccuracy":150,"totalScore":900}',
      ),
    ).toEqual({
      gamesPlayed: 2,
      totalWords: 14,
      bestStreak: 7,
      bestAccuracy: 100,
      totalScore: 900,
    });
    expect(parseGameStats('{"gamesPlayed":-1,"bestStreak":"3"}')).toEqual(EMPTY_GAME_STATS);
  });

  it('accumulates runs and keeps bests', () => {
    const first = updateGameStats(EMPTY_GAME_STATS, {
      score: 402,
      wordsTyped: 3,
      bestStreak: 2,
      accuracy: 75.4,
    });
    expect(first).toEqual({
      gamesPlayed: 1,
      totalWords: 3,
      bestStreak: 2,
      bestAccuracy: 75,
      totalScore: 402,
    });

    const second = updateGameStats(first, {
      score: 100,
      wordsTyped: 1,
      bestStreak: 5,
      accuracy: 50,
    });
    expect(second).toEqual({
      gamesPlayed: 2,
      totalWords: 4,
      bestStreak: 5,
      bestAccuracy: 75,
      totalScore: 502,
    });
  });

  it('loads and saves stats through localStorage', async () => {
    const store = installStorage();
    vi.resetModules();
    const stats = await import('../../src/game/core/stats');
    stats.saveGameStats({
      gamesPlayed: 1,
      totalWords: 9,
      bestStreak: 6,
      bestAccuracy: 100,
      totalScore: 3216,
    });
    expect(store.get(GAME_STATS_STORAGE_KEY)).toBe(
      '{"gamesPlayed":1,"totalWords":9,"bestStreak":6,"bestAccuracy":100,"totalScore":3216}',
    );
    expect(stats.loadGameStats()).toEqual({
      gamesPlayed: 1,
      totalWords: 9,
      bestStreak: 6,
      bestAccuracy: 100,
      totalScore: 3216,
    });
  });
});
