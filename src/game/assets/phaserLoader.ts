import type Phaser from 'phaser';

import { STAGE } from '../config/constants';
import {
  MODERN_ASSETS,
  modernAssetKey,
  type ModernAssetName,
  modernAssetUrl,
  ORIGINAL_FONTS,
  ORIGINAL_SOUNDS,
  ORIGINAL_SPRITE_PIXEL_SCALE,
  ORIGINAL_SPRITE_SHEETS,
  originalAssetUrl,
  type OriginalFontName,
  originalSoundKey,
  originalSpriteSheetKey,
  type OriginalSpriteSheetName,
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
    if (cue === 'musica de interfaz') {
      loadSound(scene, cue, asset);
    }
  }
}

/**
 * True when any gameplay spritesheet, modern asset, or sound cue is not cached
 * yet (i.e. the first Play click after boot). Used to show a loading card.
 */
export function needsGameAssetLoad(scene: Phaser.Scene): boolean {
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

const FONT_FAMILIES: Record<OriginalFontName, string> = {
  helveticaRoundedBlack: 'Original Helvetica Rounded Black',
  chaparralProBold: 'Original Chaparral Pro Bold',
  myriadPro: 'Original Myriad Pro',
};

const loadedFonts = new Set<OriginalFontName>();

/**
 * Loads the curated original TTF fonts through the FontFace API.
 * Safe to call multiple times; already-loaded fonts are skipped.
 */
export async function loadOriginalFonts(): Promise<void> {
  if (typeof document === 'undefined' || typeof FontFace === 'undefined') {
    return;
  }

  for (const name of Object.keys(ORIGINAL_FONTS) as OriginalFontName[]) {
    if (loadedFonts.has(name)) {
      continue;
    }
    const face = new FontFace(
      FONT_FAMILIES[name],
      `url(${originalAssetUrl(ORIGINAL_FONTS[name])}) format('truetype')`,
    );
    await face.load();
    document.fonts.add(face);
    loadedFonts.add(name);
  }
}
