/**
 * Asset manifest for the faithful original recreation.
 * Curated files live in `public/assets/original/` (see scripts/curate-original-assets.mjs).
 */

import {
  ORIGINAL_SOUNDS,
  type OriginalSoundAsset,
  type OriginalSoundKind,
} from './generated/originalSounds.generated';
import {
  ORIGINAL_SPRITE_FRAMES,
  type OriginalSpriteFrame,
  type OriginalSpriteName,
} from './generated/originalSprites.generated';

export { ORIGINAL_SOUNDS, ORIGINAL_SPRITE_FRAMES };
export type { OriginalSoundAsset, OriginalSoundKind, OriginalSpriteFrame, OriginalSpriteName };

export const ORIGINAL_ASSET_ROOT = 'assets/original';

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

export const ORIGINAL_FONTS = {
  arial: 'fonts/arial.ttf',
  arial12pt: 'fonts/arial_12pt_st.ttf',
  helveticaRoundedBlack: 'fonts/helvetica-rounded-black.ttf',
  chaparralPro: 'fonts/chaparral-pro.ttf',
  chaparralProBold: 'fonts/chaparral-pro-bold.ttf',
  myriadPro: 'fonts/myriad-pro.ttf',
  myriadPro2: 'fonts/myriad-pro-2.ttf',
} as const;

export type OriginalFontName = keyof typeof ORIGINAL_FONTS;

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

export function originalSpriteKey(name: OriginalSpriteName): string {
  return `original/sprite/${name}`;
}
