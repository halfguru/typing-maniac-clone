import type Phaser from 'phaser';

import { STAGE } from '../config/constants';
import {
  CHARACTER_POSE_PIXEL_SCALE,
  CHARACTER_POSE_SHEET,
  characterPoseSheetKey,
  HANDS_PIXEL_SCALE,
  HANDS_SHEET,
  handsSheetKey,
  MODERN_ASSETS,
  modernAssetKey,
  type ModernAssetName,
  modernAssetUrl,
  ORIGINAL_SOUNDS,
  ORIGINAL_SPRITE_PIXEL_SCALE,
  ORIGINAL_SPRITE_SHEETS,
  originalAssetUrl,
  originalSoundKey,
  originalSpriteSheetKey,
  type OriginalSpriteSheetName,
  SCENE_PROPS,
  scenePropKey,
  type ScenePropName,
} from './manifest';

function loadSound(scene: Phaser.Scene, cue: string, asset: { file: string }): void {
  const key = originalSoundKey(cue);
  if (!scene.cache.audio.exists(key)) {
    scene.load.audio(key, originalAssetUrl(asset.file));
  }
}

function loadModernAsset(scene: Phaser.Scene, name: ModernAssetName): void {
  const key = modernAssetKey(name);
  if (scene.textures.exists(key)) {
    return;
  }
  const asset = MODERN_ASSETS[name];
  scene.load.svg(key, modernAssetUrl(asset.file), {
    width: STAGE.width * STAGE.renderScale,
    height: STAGE.height * STAGE.renderScale,
  });
}

/**
 * Menu-critical assets only: the modern menu background and menu music.
 * Gameplay sprites/background/sounds load lazily when GameScene starts.
 */
export function preloadMenuAssets(scene: Phaser.Scene): void {
  loadModernAsset(scene, 'modern.menuBackground');
  for (const [cue, asset] of Object.entries(ORIGINAL_SOUNDS)) {
    if (cue === 'music_menu') {
      loadSound(scene, cue, asset);
    }
  }
}

/**
 * True when any gameplay spritesheet, modern asset, or sound cue is not cached
 * yet (i.e. the first Play click after boot). Used to show a loading card.
 */
export function needsGameAssetLoad(scene: Phaser.Scene): boolean {
  if (!scene.textures.exists(characterPoseSheetKey())) {
    return true;
  }
  if (!scene.textures.exists(handsSheetKey())) {
    return true;
  }
  for (const name of Object.keys(SCENE_PROPS) as ScenePropName[]) {
    if (!scene.textures.exists(scenePropKey(name))) {
      return true;
    }
  }
  for (const name of Object.keys(ORIGINAL_SPRITE_SHEETS) as OriginalSpriteSheetName[]) {
    if (!scene.textures.exists(originalSpriteSheetKey(name))) {
      return true;
    }
  }
  for (const name of Object.keys(MODERN_ASSETS) as ModernAssetName[]) {
    if (!scene.textures.exists(modernAssetKey(name))) {
      return true;
    }
  }
  for (const cue of Object.keys(ORIGINAL_SOUNDS)) {
    if (!scene.cache.audio.exists(originalSoundKey(cue))) {
      return true;
    }
  }
  return false;
}

/**
 * Registers gameplay spritesheets (14 packed 2x supersampled sheets instead
 * of 600+ 1x PNGs), the gameplay background, and audio. Missing items are
 * loaded on GameScene entry; already-cached items are skipped on scene restarts.
 */
export function preloadGameAssets(scene: Phaser.Scene): void {
  const poseKey = characterPoseSheetKey();
  if (!scene.textures.exists(poseKey)) {
    scene.load.spritesheet(poseKey, originalAssetUrl(CHARACTER_POSE_SHEET.file), {
      frameWidth: CHARACTER_POSE_SHEET.frameWidth * CHARACTER_POSE_PIXEL_SCALE,
      frameHeight: CHARACTER_POSE_SHEET.frameHeight * CHARACTER_POSE_PIXEL_SCALE,
    });
  }
  const handKey = handsSheetKey();
  if (!scene.textures.exists(handKey)) {
    scene.load.spritesheet(handKey, originalAssetUrl(HANDS_SHEET.file), {
      frameWidth: HANDS_SHEET.frameWidth * HANDS_PIXEL_SCALE,
      frameHeight: HANDS_SHEET.frameHeight * HANDS_PIXEL_SCALE,
    });
  }

  for (const name of Object.keys(SCENE_PROPS) as ScenePropName[]) {
    const key = scenePropKey(name);
    if (!scene.textures.exists(key)) {
      scene.load.image(key, originalAssetUrl(SCENE_PROPS[name].file));
    }
  }

  for (const name of Object.keys(ORIGINAL_SPRITE_SHEETS) as OriginalSpriteSheetName[]) {
    const key = originalSpriteSheetKey(name);
    if (scene.textures.exists(key)) {
      continue;
    }
    const sheet = ORIGINAL_SPRITE_SHEETS[name];
    scene.load.spritesheet(key, originalAssetUrl(sheet.file), {
      frameWidth: sheet.frameWidth * ORIGINAL_SPRITE_PIXEL_SCALE,
      frameHeight: sheet.frameHeight * ORIGINAL_SPRITE_PIXEL_SCALE,
    });
  }

  for (const name of Object.keys(MODERN_ASSETS) as ModernAssetName[]) {
    loadModernAsset(scene, name);
  }

  for (const [cue, asset] of Object.entries(ORIGINAL_SOUNDS)) {
    loadSound(scene, cue, asset);
  }
}
