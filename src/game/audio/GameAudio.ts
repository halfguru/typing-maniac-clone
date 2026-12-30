import type Phaser from 'phaser';

import { originalSoundKey } from '../assets/manifest';
import {
  getEffectsVolume,
  getMusicVolume,
  isEffectsEnabled,
  isMusicEnabled,
} from './audioSettings';

export const MUSIC_PRIORITY = {
  'typing maniac musica': 1,
  'typing maniac musica nivel 2': 1,
  'typing maniac musica nivel 3': 1,
  'typing maniac musica ice_slow': 2,
  'typing maniac musica estas por perder': 3,
  'musica pasa nivel': 4,
  'musica perdes': 5,
} as const;

export function musicCueForLevel(level: number): string {
  const cycle = level % 7;
  if (cycle < 3) {
    return 'typing maniac musica';
  }
  if (cycle < 5) {
    return 'typing maniac musica nivel 2';
  }
  return 'typing maniac musica nivel 3';
}

/**
 * Gameplay audio controller: music priority/requests, persisted toggles,
 * and SFX playback. Keeps sound state out of GameScene.
 */
export class GameAudio {
  private readonly scene: Phaser.Scene;
  private music?: Phaser.Sound.BaseSound;
  private currentMusicCue: string | null = null;
  private readonly musicRequests = new Map<string, number>();

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  requestMusic(cue: string, priority: number): void {
    this.musicRequests.set(cue, priority);
    this.refreshMusic();
  }

  releaseMusic(cue: string): void {
    if (this.musicRequests.delete(cue)) {
      this.refreshMusic();
    }
  }

  clearRequests(): void {
    this.musicRequests.clear();
    this.refreshMusic();
  }

  refreshMusic(): void {
    let bestCue: string | null = null;
    let bestPriority = -1;
    for (const [cue, priority] of this.musicRequests) {
      if (priority > bestPriority) {
        bestCue = cue;
        bestPriority = priority;
      }
    }

    const activeCue = isMusicEnabled() ? bestCue : null;
    if (activeCue === this.currentMusicCue) {
      this.applyMusicVolume();
      return;
    }

    this.stopMusic();
    this.currentMusicCue = activeCue;
    if (activeCue === null) {
      return;
    }
    const key = originalSoundKey(activeCue);
    if (!this.scene.cache.audio.exists(key)) {
      return;
    }
    this.music = this.scene.sound.add(key, { loop: true, volume: 0.2 * getMusicVolume() });
    this.music.play();
  }

  private applyMusicVolume(): void {
    if (!this.music || this.currentMusicCue === null) {
      return;
    }
    const adjustable = this.music as Phaser.Sound.BaseSound & {
      setVolume?: (value: number) => unknown;
    };
    const volume = isMusicEnabled() ? 0.2 * getMusicVolume() : 0;
    adjustable.setVolume?.(volume);
  }

  stopMusic(): void {
    if (this.music) {
      this.music.stop();
      this.music.destroy();
      this.music = undefined;
    }
  }

  playSfx(cue: string, volume = 1): void {
    if (!isEffectsEnabled()) {
      return;
    }
    const key = originalSoundKey(cue);
    if (!this.scene.cache.audio.exists(key)) {
      return;
    }
    this.scene.sound.play(key, { volume: volume * getEffectsVolume() });
  }

  destroy(): void {
    this.musicRequests.clear();
    this.stopMusic();
    this.currentMusicCue = null;
  }
}
