import type Phaser from 'phaser';

import { ORIGINAL_SPRITE_FRAMES, originalSpriteKey } from '../assets/manifest';
import { GAME_CONFIG, STAGE, WORLD } from '../config/constants';
import type { WordTypeDefinition } from '../words/wordTypes';
import { type GameRect, wordCollisionRect } from './geometry';

const PARCHMENT = ORIGINAL_SPRITE_FRAMES['parchment.normal'];
const TEXT_CENTER_X = 2.7;
const TEXT_CENTER_Y = -0.4;
const PARCHMENT_FILL = 0xfff6d2;
const FROZEN_NORMAL_COLOR = 0xffffff;
const FROZEN_HIGHLIGHT_COLOR = 0x0f367b;
const FROZEN_COVER_COLOR = 0x3f6fa8;

const WORD_COVER_COLORS: Record<string, number> = {
  NORMAL: PARCHMENT_FILL,
  NEGRA: 0x3c3c3c,
  FUEGO: 0x8b2c16,
  FRIO: 0x2a5b8c,
  LENTO: 0xfff2a0,
  VIDA: 0x4b3f99,
};

const WORD_TINTS: Record<string, number> = {
  NEGRA: 0x666666,
  FUEGO: 0xff8888,
  FRIO: 0x88bbff,
  LENTO: 0xffee66,
  VIDA: 0xaaaaff,
};

function cssColor(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

export interface FallingWordOptions {
  word: string;
  definition: WordTypeDefinition;
  x: number;
  y: number;
  durationSeconds: number;
  scene: Phaser.Scene;
  onGround: (word: FallingWord) => void;
}

/**
 * A single falling word view + movement model.
 * Movement is time-based to mirror the original tween/continueTo behavior:
 * remaining time can be reduced (error speed-up) or doubled (slow) without
 * changing the current position.
 */
export class FallingWord {
  readonly word: string;
  readonly definition: WordTypeDefinition;
  readonly x: number;
  y: number;
  readonly durationSeconds: number;

  remainingSeconds: number;
  frozen = false;
  private slowCount = 0;
  private falling = true;
  private active = true;
  private matched = false;
  private prefixLength = 0;

  private readonly scene: Phaser.Scene;
  private readonly container: Phaser.GameObjects.Container;
  private readonly parchment: Phaser.GameObjects.Image;
  private readonly cover: Phaser.GameObjects.Rectangle;
  private readonly prefixText: Phaser.GameObjects.Text;
  private readonly suffixText: Phaser.GameObjects.Text;
  private readonly onGround: (word: FallingWord) => void;

  constructor(options: FallingWordOptions) {
    this.word = options.word.toUpperCase();
    this.definition = options.definition;
    this.x = options.x;
    this.y = options.y;
    this.durationSeconds = options.durationSeconds;
    this.remainingSeconds = options.durationSeconds;
    this.scene = options.scene;
    this.onGround = options.onGround;

    this.container = this.scene.add.container(STAGE.holderX + this.x, STAGE.holderY + this.y);
    this.container.setDepth(10);

    this.parchment = this.scene.add
      .image(PARCHMENT.offsetX, PARCHMENT.offsetY, originalSpriteKey('parchment.normal'))
      .setOrigin(0, 0)
      .setAlpha(0.98);
    const tint = WORD_TINTS[this.definition.kind];
    if (tint !== undefined) {
      this.parchment.setTint(tint);
    }

    this.cover = this.scene.add
      .rectangle(TEXT_CENTER_X, TEXT_CENTER_Y, 138, 14, this.coverColor())
      .setOrigin(0.5, 0.5);

    const textStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: '13px',
      fontStyle: 'bold',
      color: cssColor(this.definition.normalColor),
    };

    this.prefixText = this.scene.add.text(0, 0, '', textStyle).setOrigin(0, 0.5);
    this.suffixText = this.scene.add.text(0, 0, this.word, textStyle).setOrigin(0, 0.5);

    this.container.add([this.parchment, this.cover, this.prefixText, this.suffixText]);
    this.layoutText(0);
  }

  get isAlive(): boolean {
    return this.active && this.falling;
  }

  get isFrozen(): boolean {
    return this.frozen;
  }

  get isAtRedLine(): boolean {
    return this.y >= WORLD.floorY - WORLD.redFaceThresholdY;
  }

  get collisionRect(): GameRect {
    return wordCollisionRect(this.word.length, this.x, this.y);
  }

  /** Update position for a frame. `deltaMs` is the frame duration. */
  update(deltaMs: number): void {
    if (!this.active || !this.falling || this.frozen) {
      return;
    }

    const dt = deltaMs / 1000;
    const step = Math.min(dt, this.remainingSeconds);
    const velocity = (WORLD.floorY - this.y) / Math.max(this.remainingSeconds, 1e-6);
    this.y += velocity * step;
    this.remainingSeconds -= step;

    if (this.remainingSeconds <= 0 || this.y >= WORLD.floorY) {
      this.y = WORLD.floorY;
      this.syncPosition();
      this.land();
      return;
    }

    this.syncPosition();
  }

  /** Highlight the typed prefix if this word starts with it; otherwise return to normal. */
  setMatched(typedPrefix: string): void {
    if (!this.active) {
      return;
    }
    const matched = typedPrefix.length > 0 && this.word.startsWith(typedPrefix);
    this.matched = matched;
    this.prefixLength = matched ? typedPrefix.length : 0;
    this.refreshAppearance();
  }

  /** Apply the original error speed-up: remaining time / factor, minimum 0.133s. */
  speedUpOnError(factor: number = GAME_CONFIG.defaultErrorSpeedFactor): void {
    if (!this.isAlive) {
      return;
    }
    if (this.y + 1 >= WORLD.floorY) {
      this.land();
      return;
    }
    this.remainingSeconds = Math.max(
      GAME_CONFIG.errorMinRemainingSeconds,
      this.remainingSeconds / factor,
    );
  }

  slowdown(factor: number = GAME_CONFIG.slowFactor): void {
    if (!this.isAlive || this.frozen) {
      return;
    }
    this.remainingSeconds *= factor;
    this.slowCount += 1;
  }

  speedUp(factor: number = GAME_CONFIG.slowFactor): void {
    if (this.slowCount <= 0) {
      return;
    }
    this.slowCount -= 1;
    this.remainingSeconds /= factor;
  }

  freeze(): void {
    if (!this.isAlive || this.frozen) {
      return;
    }
    this.frozen = true;
    this.refreshAppearance();
  }

  unfreeze(): void {
    if (!this.frozen) {
      return;
    }
    this.frozen = false;
    this.refreshAppearance();
  }

  /** Word was typed correctly. Returns false if it was already inactive. */
  complete(): boolean {
    if (!this.active || !this.falling) {
      return false;
    }
    this.active = false;
    this.falling = false;
    this.parchment.setTexture(originalSpriteKey('parchment.correct'));
    this.cover.setFillStyle(PARCHMENT_FILL);
    this.cover.setVisible(true);
    this.prefixText.setVisible(false);
    this.suffixText.setVisible(false);
    this.scene.tweens.add({
      targets: this.container,
      alpha: 0,
      duration: 180,
      ease: 'Quad.easeIn',
      onComplete: () => this.container.destroy(),
    });
    return true;
  }

  /** Immediately hide/remove the word visual (used when BonusFlight takes over). */
  consumeInstant(): void {
    if (!this.active && !this.falling) {
      return;
    }
    this.active = false;
    this.falling = false;
    this.frozen = false;
    this.container.destroy();
  }

  /** Word hit the floor or was burned away. */
  remove(burnt = true): void {
    if (!this.active) {
      return;
    }
    this.active = false;
    this.falling = false;
    if (burnt) {
      this.parchment.setTexture(originalSpriteKey('parchment.burnt'));
    }
    this.cover.setFillStyle(PARCHMENT_FILL);
    this.cover.setVisible(true);
    this.prefixText.setVisible(false);
    this.suffixText.setVisible(false);
    this.scene.tweens.add({
      targets: this.container,
      alpha: 0,
      duration: 180,
      ease: 'Quad.easeIn',
      onComplete: () => this.container.destroy(),
    });
  }

  private land(): void {
    if (!this.active || !this.falling) {
      return;
    }
    this.falling = false;
    this.active = false;
    this.parchment.setTexture(originalSpriteKey('parchment.burnt'));
    this.cover.setFillStyle(PARCHMENT_FILL);
    this.cover.setVisible(true);
    this.prefixText.setVisible(false);
    this.suffixText.setVisible(false);
    this.onGround(this);
    this.scene.tweens.add({
      targets: this.container,
      alpha: 0,
      duration: 220,
      ease: 'Quad.easeIn',
      onComplete: () => this.container.destroy(),
    });
  }

  private syncPosition(): void {
    this.container.setPosition(STAGE.holderX + this.x, STAGE.holderY + this.y);
  }

  private refreshAppearance(): void {
    if (!this.active) {
      return;
    }
    const spriteName = this.frozen
      ? this.matched
        ? 'parchment.frozenHighlighted'
        : 'parchment.frozen'
      : this.matched
        ? 'parchment.typing'
        : 'parchment.normal';
    this.parchment.setTexture(originalSpriteKey(spriteName));
    this.cover.setFillStyle(this.coverColor());
    this.layoutText(this.prefixLength);
  }

  private coverColor(): number {
    if (this.frozen) {
      return FROZEN_COVER_COLOR;
    }
    return WORD_COVER_COLORS[this.definition.kind] ?? PARCHMENT_FILL;
  }

  private layoutText(prefixLength: number): void {
    const prefix = this.word.slice(0, prefixLength);
    const suffix = this.word.slice(prefixLength);

    const normalColor = this.frozen ? FROZEN_NORMAL_COLOR : this.definition.normalColor;
    const highlightColor = this.frozen ? FROZEN_HIGHLIGHT_COLOR : this.definition.highlightColor;

    this.prefixText.setText(prefix).setColor(cssColor(highlightColor));
    this.suffixText.setText(suffix).setColor(cssColor(normalColor));

    const prefixWidth = this.prefixText.width;
    const totalWidth = prefixWidth + this.suffixText.width;
    const startX = TEXT_CENTER_X - totalWidth / 2;
    this.prefixText.setPosition(startX, TEXT_CENTER_Y);
    this.suffixText.setPosition(startX + prefixWidth, TEXT_CENTER_Y);

    this.cover.setPosition(TEXT_CENTER_X, TEXT_CENTER_Y);
    this.cover.setSize(Math.max(138, totalWidth + 26), 14);
  }
}
