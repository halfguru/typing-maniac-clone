/**
 * Asset manifest for the faithful original recreation.
 * Clean-room generated classic assets live in `public/assets/classic/` (see scripts/generate-clean-*.py).
 */

import {
  CHARACTER_POSE_PIXEL_SCALE,
  CHARACTER_POSE_SHEET,
  CHARACTER_POSES,
  type CharacterPoseName,
  type CharacterPoseSheet,
} from './generated/characterPoses.generated';
import {
  HAND_FRAMES,
  HANDS_PIXEL_SCALE,
  HANDS_SHEET,
  type HandSide,
  type HandsSheet,
} from './generated/hands.generated';
import {
  ORIGINAL_SOUNDS,
  type OriginalSoundAsset,
  type OriginalSoundKind,
} from './generated/originalSounds.generated';
import {
  ORIGINAL_SPRITE_FRAMES,
  ORIGINAL_SPRITE_PIXEL_SCALE,
  ORIGINAL_SPRITE_SHEETS,
  type OriginalSpriteFrame,
  type OriginalSpriteName,
  type OriginalSpriteSheet,
  type OriginalSpriteSheetName,
} from './generated/originalSprites.generated';
import {
  SCENE_PROP_PIXEL_SCALE,
  SCENE_PROPS,
  type ScenePropAsset,
  type ScenePropName,
} from './generated/sceneProps.generated';

export {
  CHARACTER_POSE_PIXEL_SCALE,
  CHARACTER_POSE_SHEET,
  CHARACTER_POSES,
  HAND_FRAMES,
  HANDS_PIXEL_SCALE,
  HANDS_SHEET,
  ORIGINAL_SOUNDS,
  ORIGINAL_SPRITE_FRAMES,
  ORIGINAL_SPRITE_PIXEL_SCALE,
  ORIGINAL_SPRITE_SHEETS,
  SCENE_PROP_PIXEL_SCALE,
  SCENE_PROPS,
};
export type {
  CharacterPoseName,
  CharacterPoseSheet,
  HandSide,
  HandsSheet,
  ScenePropAsset,
  ScenePropName,
};

/** Spritesheets are packed at 2x for the HD backing canvas; draw frames at 0.5 scale. */
export const ORIGINAL_SPRITE_DISPLAY_SCALE = 1 / ORIGINAL_SPRITE_PIXEL_SCALE;
export type {
  OriginalSoundAsset,
  OriginalSoundKind,
  OriginalSpriteFrame,
  OriginalSpriteName,
  OriginalSpriteSheet,
  OriginalSpriteSheetName,
};

export const ORIGINAL_ASSET_ROOT = 'assets/classic';

export const ORIGINAL_DATA = {
  dictionary: 'data/dictionary.txt',
  textsGame: 'data/texts-game.json',
  textsMode: 'data/texts-mode.json',
} as const;

/** Modern HD presentation assets (vector-based, original for this recreation). */
export const MODERN_ASSETS = {
  'modern.menuBackground': { file: 'menu-background.svg', width: 1250, height: 1020 },
  'modern.gameBackground': { file: 'game-background.svg', width: 1250, height: 1020 },
} as const;

export type ModernAssetName = keyof typeof MODERN_ASSETS;

export function originalAssetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${ORIGINAL_ASSET_ROOT}/${relativePath}`;
}

export function modernAssetUrl(file: string): string {
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}assets/modern/${file}`;
}

export function modernAssetKey(name: ModernAssetName): ModernAssetName {
  return name;
}

export function originalSoundKey(cue: string): string {
  return `original/sound/${cue}`;
}

export function originalSpriteSheetKey(sheet: OriginalSpriteSheetName): string {
  return `original/sheet/${sheet}`;
}

export function originalSpriteTexture(name: OriginalSpriteName): { key: string; frame: number } {
  const meta = ORIGINAL_SPRITE_FRAMES[name];
  return { key: originalSpriteSheetKey(meta.sheet), frame: meta.frame };
}

export const CHARACTER_POSE_DISPLAY_SCALE = 1 / CHARACTER_POSE_PIXEL_SCALE;

export function characterPoseSheetKey(): string {
  return 'classic/character/poses';
}

export function characterPoseTexture(name: CharacterPoseName): { key: string; frame: number } {
  return { key: characterPoseSheetKey(), frame: CHARACTER_POSES[name].frame };
}

export const SCENE_PROP_DISPLAY_SCALE = 1 / SCENE_PROP_PIXEL_SCALE;

export function scenePropKey(name: ScenePropName): string {
  return `classic/prop/${name}`;
}

export const HANDS_DISPLAY_SCALE = 1 / HANDS_PIXEL_SCALE;

export function handsSheetKey(): string {
  return 'classic/character/hands';
}

export function handsTexture(side: HandSide): { key: string; frame: number } {
  return { key: handsSheetKey(), frame: HAND_FRAMES[side].frame };
}
