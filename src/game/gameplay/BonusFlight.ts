import type Phaser from 'phaser';

import {
  ORIGINAL_SPRITE_DISPLAY_SCALE,
  ORIGINAL_SPRITE_FRAMES,
  originalSoundKey,
  type OriginalSpriteName,
  originalSpriteTexture,
} from '../assets/manifest';
import { STAGE } from '../config/constants';

export interface BonusFlightOptions {
  readonly worldX: number;
  readonly worldY: number;
  readonly targetWorldX: number;
  readonly targetWorldY: number;
  /** Called at the end of the flight to know whether the plane becomes a book or crashes. */
  readonly shouldConvert: () => boolean;
  /** Called after the conversion/crash animation finishes. */
  readonly onFinished: (converted: boolean) => void;
}

const FRAME_MS = 1000 / 30;
const BOOK_TARGET_WORLD_X = 258;

/**
 * Original bonus-word conversion visual:
 * `estadoB` paper scroll → paper plane (frames 1–24) → Bezier flight to library
 * → `avion_a_libro` (94–122) or `avion_estrellado` (123–168).
 */
export class BonusFlight {
  private readonly scene: Phaser.Scene;
  private readonly options: BonusFlightOptions;
  private readonly container: Phaser.GameObjects.Container;
  private readonly image: Phaser.GameObjects.Image;
  private timer?: Phaser.Time.TimerEvent;
  private flightTween?: Phaser.Tweens.Tween;
  private destroyed = false;

  constructor(scene: Phaser.Scene, options: BonusFlightOptions) {
    this.scene = scene;
    this.options = options;

    const meta = ORIGINAL_SPRITE_FRAMES['bonusPlane.1'];
    const texture = originalSpriteTexture('bonusPlane.1');
    this.image = scene.add
      .image(meta.offsetX, meta.offsetY, texture.key, texture.frame)
      .setOrigin(0, 0)
      .setScale(ORIGINAL_SPRITE_DISPLAY_SCALE);
    this.container = scene.add
      .container(STAGE.holderX + options.worldX, STAGE.holderY + options.worldY, [this.image])
      .setDepth(25);

    this.playFrames('bonusPlane', 1, 24, () => this.startFlight());
  }

  private playFrames(group: string, from: number, to: number, onComplete: () => void): void {
    let current = from;
    this.timer = this.scene.time.addEvent({
      delay: FRAME_MS,
      repeat: Math.max(0, to - from),
      callback: () => {
        if (this.destroyed) {
          return;
        }
        current += 1;
        if (current > to) {
          this.timer?.remove(false);
          this.timer = undefined;
          onComplete();
          return;
        }
        this.setFrame(group, current);
      },
    });
  }

  private setFrame(group: string, frame: number): void {
    const key = `${group}.${frame}` as OriginalSpriteName;
    const texture = originalSpriteTexture(key);
    if (this.scene.textures.exists(texture.key)) {
      this.image.setTexture(texture.key, texture.frame);
    }
  }

  private startFlight(): void {
    const { worldX: x0, worldY: y0, targetWorldX: x1, targetWorldY: y1 } = this.options;
    const cx = x0;
    const cy = y1;
    const pointAt = (t: number): { x: number; y: number } => {
      const u = 1 - t;
      return {
        x: u * u * x0 + 2 * u * t * cx + t * t * x1,
        y: u * u * y0 + 2 * u * t * cy + t * t * y1,
      };
    };
    const tangentAt = (t: number): { x: number; y: number } => {
      const u = 1 - t;
      return {
        x: 2 * u * (cx - x0) + 2 * t * (x1 - cx),
        y: 2 * u * (cy - y0) + 2 * t * (y1 - cy),
      };
    };

    let length = 0;
    let previous = pointAt(0);
    for (let step = 1; step <= 20; step += 1) {
      const point = pointAt(step / 20);
      length += Math.hypot(point.x - previous.x, point.y - previous.y);
      previous = point;
    }
    const duration = Math.max(450, length * 2.5);

    this.playPowerUpSound();
    const progress = { t: 0 };
    this.flightTween = this.scene.tweens.add({
      targets: progress,
      t: 1,
      duration,
      ease: 'Linear',
      onUpdate: () => {
        if (this.destroyed) {
          return;
        }
        const point = pointAt(progress.t);
        const tangent = tangentAt(progress.t);
        this.container.setPosition(STAGE.holderX + point.x, STAGE.holderY + point.y);
        this.container.setRotation(Math.atan2(tangent.y, tangent.x));
      },
      onComplete: () => this.finishFlight(),
    });
  }

  private playPowerUpSound(): void {
    const key = originalSoundKey('acertas power up');
    if (this.scene.cache.audio.exists(key)) {
      this.scene.sound.play(key);
    }
  }

  private finishFlight(): void {
    const convert = this.options.shouldConvert();
    this.container.setRotation(0);
    if (!convert) {
      this.playFrames('bonusCrash', 123, 168, () => {
        this.destroy();
        this.options.onFinished(false);
      });
      return;
    }

    const targetStageX = STAGE.holderX + BOOK_TARGET_WORLD_X;
    if (Math.abs(this.container.x - targetStageX) > 0.5) {
      this.scene.tweens.add({
        targets: this.container,
        x: targetStageX,
        duration: 130,
        ease: 'Quad.easeOut',
        onComplete: () => this.playConversionAnimation(),
      });
    } else {
      this.playConversionAnimation();
    }
  }

  private playConversionAnimation(): void {
    this.container.setRotation(0);
    this.playFrames('bonusBook', 94, 122, () => {
      this.destroy();
      this.options.onFinished(true);
    });
  }

  private destroy(): void {
    this.destroyed = true;
    this.timer?.remove(false);
    this.timer = undefined;
    this.flightTween?.stop();
    this.flightTween = undefined;
    this.container.destroy();
  }
}
