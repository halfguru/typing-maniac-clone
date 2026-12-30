import type Phaser from 'phaser';

import { STAGE } from '../config/constants';
import {
  MODERN_ASSETS,
  modernAssetKey,
  type ModernAssetName,
  modernAssetUrl,
  ORIGINAL_FONTS,
  ORIGINAL_SOUNDS,
  ORIGINAL_SPRITE_FRAMES,
  originalAssetUrl,
  type OriginalFontName,
  originalSoundKey,
  originalSpriteKey,
  type OriginalSpriteName,
} from './manifest';

/**
 * Registers all curated original audio and sprite assets with a Phaser scene loader.
 * Call this from a scene's `preload()`.
 */
export function preloadOriginalAssets(scene: Phaser.Scene): void {
  for (const [cue, asset] of Object.entries(ORIGINAL_SOUNDS)) {
    if (!scene.cache.audio.exists(originalSoundKey(cue))) {
      scene.load.audio(originalSoundKey(cue), originalAssetUrl(asset.file));
    }
  }

  for (const name of Object.keys(ORIGINAL_SPRITE_FRAMES) as OriginalSpriteName[]) {
    const key = originalSpriteKey(name);
    if (!scene.textures.exists(key)) {
      scene.load.image(key, originalAssetUrl(ORIGINAL_SPRITE_FRAMES[name].file));
    }
  }
}

/**
 * Loads modern HD vector backgrounds for the current presentation layer.
 */
export function preloadModernAssets(scene: Phaser.Scene): void {
  for (const name of Object.keys(MODERN_ASSETS) as ModernAssetName[]) {
    const key = modernAssetKey(name);
    if (scene.textures.exists(key)) {
      continue;
    }
    const asset = MODERN_ASSETS[name];
    scene.load.svg(key, modernAssetUrl(asset.file), {
      width: STAGE.width * STAGE.renderScale,
      height: STAGE.height * STAGE.renderScale,
    });
  }
}

const FONT_FAMILIES: Record<OriginalFontName, string> = {
  arial: 'Original Arial',
  arial12pt: 'Original Arial 12pt',
  helveticaRoundedBlack: 'Original Helvetica Rounded Black',
  chaparralPro: 'Original Chaparral Pro',
  chaparralProBold: 'Original Chaparral Pro Bold',
  myriadPro: 'Original Myriad Pro',
  myriadPro2: 'Original Myriad Pro 2',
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

export function originalFontFamily(name: OriginalFontName): string {
  return FONT_FAMILIES[name];
}
