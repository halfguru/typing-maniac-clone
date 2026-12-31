import type Phaser from 'phaser';

import {
  ORIGINAL_SPRITE_DISPLAY_SCALE,
  ORIGINAL_SPRITE_FRAMES,
  type OriginalSpriteName,
  originalSpriteTexture,
} from '../assets/manifest';
import { STAGE } from '../config/constants';

const DEFAULT_FRAME_MS = 1000 / 30;

export interface FrameEffectOptions {
  /** Generated manifest group prefix, e.g. "fireBurst" for frames "fireBurst.1". */
  readonly group: string;
  readonly from: number;
  readonly to: number;
  readonly worldX: number;
  readonly worldY: number;
  readonly frameMs?: number;
  readonly depth?: number;
  readonly repeat?: boolean;
  readonly onComplete?: () => void;
}

/**
 * Plays a curated sprite-frame sequence at a world position (holder-relative).
 * Returns the timer event so callers can cancel it; automatically destroys the image.
 */
export function playFrameEffect(
  scene: Phaser.Scene,
  options: FrameEffectOptions,
): Phaser.Time.TimerEvent | undefined {
  const firstKey = `${options.group}.${options.from}` as OriginalSpriteName;
  const meta = ORIGINAL_SPRITE_FRAMES[firstKey];
  if (!meta) {
    return undefined;
  }

  const firstTexture = originalSpriteTexture(firstKey);
  const image = scene.add
    .image(
      STAGE.holderX + options.worldX + meta.offsetX,
      STAGE.holderY + options.worldY + meta.offsetY,
      firstTexture.key,
      firstTexture.frame,
    )
    .setOrigin(0, 0)
    .setScale(ORIGINAL_SPRITE_DISPLAY_SCALE)
    .setDepth(options.depth ?? 11);

  let current = options.from;
  const repeat = options.repeat ?? false;
  const timer = scene.time.addEvent({
    delay: options.frameMs ?? DEFAULT_FRAME_MS,
    repeat: repeat ? -1 : Math.max(0, options.to - options.from),
    callback: () => {
      if (!image.active) {
        return;
      }
      current += 1;
      if (current > options.to) {
        if (repeat) {
          current = options.from;
        } else {
          timer.remove(false);
          image.destroy();
          options.onComplete?.();
          return;
        }
      }
      const key = `${options.group}.${current}` as OriginalSpriteName;
      const texture = originalSpriteTexture(key);
      if (scene.textures.exists(texture.key)) {
        image.setTexture(texture.key, texture.frame);
      }
    },
  });

  return timer;
}
