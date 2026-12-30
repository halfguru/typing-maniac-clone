/**
 * Lightweight global audio toggles shared by the menu and gameplay scenes.
 * The chrome controls update these flags; scenes apply them when playing audio.
 */

let musicEnabled = true;
let effectsEnabled = true;

export function isMusicEnabled(): boolean {
  return musicEnabled;
}

export function setMusicEnabled(enabled: boolean): void {
  musicEnabled = enabled;
}

export function isEffectsEnabled(): boolean {
  return effectsEnabled;
}

export function setEffectsEnabled(enabled: boolean): void {
  effectsEnabled = enabled;
}
