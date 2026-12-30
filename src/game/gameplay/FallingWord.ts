import type Phaser from 'phaser';

import { GAME_CONFIG, STAGE } from '../config/constants';
import { isHighContrast } from '../core/displaySettings';
import { FONTS, hdTextStyle } from '../ui/theme';
import type { WordTypeDefinition } from '../words/wordTypes';
import { type GameRect, wordCollisionRect } from './geometry';
import { WordMotion } from './wordMotion';

const CARD_HEIGHT = 26;
const CARD_MIN_WIDTH = 62;
const FROZEN_NORMAL_COLOR = 0xffffff;
const FROZEN_HIGHLIGHT_COLOR = 0x0f367b;

type WordCardState = 'normal' | 'matched' | 'frozen' | 'frozenMatched' | 'correct' | 'burnt';

interface CardPalette {
  readonly top: number;
  readonly bottom: number;
  readonly border: number;
  readonly accent: number;
  readonly textStroke?: string;
  readonly textStrokeThickness?: number;
}

const NORMAL_PALETTE: CardPalette = {
  top: 0xfff5dc,
  bottom: 0xe9cfa0,
  border: 0xb9874a,
  accent: 0x0099ff,
};

const CARD_PALETTES: Record<string, CardPalette> = {
  NORMAL: NORMAL_PALETTE,
  NEGRA: {
    top: 0x474c56,
    bottom: 0x252830,
    border: 0x9aa3b2,
    accent: 0x0099ff,
    textStroke: '#080a0c',
    textStrokeThickness: 2,
  },
  FUEGO: {
    top: 0xff9b74,
    bottom: 0xd94f3e,
    border: 0x982f22,
    accent: 0xffd27a,
    textStroke: '#6e1c12',
    textStrokeThickness: 2,
  },
  FRIO: {
    top: 0x9dd9fc,
    bottom: 0x5ba6d9,
    border: 0x2b6b9e,
    accent: 0xe6f7ff,
    textStroke: '#1a4266',
    textStrokeThickness: 2,
  },
  LENTO: {
    top: 0xfff3a8,
    bottom: 0xeed06a,
    border: 0xb9862b,
    accent: 0x014b26,
  },
  VIDA: {
    top: 0xb6a1ff,
    bottom: 0x7860cf,
    border: 0x4933a0,
    accent: 0xff9900,
    textStroke: '#2b1a63',
    textStrokeThickness: 2,
  },
};

const FROZEN_PALETTE: CardPalette = {
  top: 0xdff3ff,
  bottom: 0x8fc3e8,
  border: 0xf4fbff,
  accent: 0x4fc7c6,
  textStroke: '#1c4a6e',
  textStrokeThickness: 2,
};

const CORRECT_PALETTE: CardPalette = {
  top: 0xfff5cf,
  bottom: 0xf2c879,
  border: 0xffe2a6,
  accent: 0xffe9b0,
};

const BURNT_PALETTE: CardPalette = {
  top: 0x3a3330,
  bottom: 0x1a1513,
  border: 0x5c4a42,
  accent: 0x8a4a2e,
};

const HIGH_CONTRAST_PALETTE: CardPalette = {
  top: 0x141414,
  bottom: 0x000000,
  border: 0xffffff,
  accent: 0xffe600,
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
  readonly durationSeconds: number;

  private readonly motion: WordMotion;
  private falling = true;
  private active = true;
  private matched = false;
  private prefixLength = 0;
  private cardState: WordCardState = 'normal';
  private cardWidth = CARD_MIN_WIDTH;

  private readonly scene: Phaser.Scene;
  private readonly container: Phaser.GameObjects.Container;
  private readonly card: Phaser.GameObjects.Graphics;
  private readonly prefixText: Phaser.GameObjects.Text;
  private readonly suffixText: Phaser.GameObjects.Text;
  private readonly onGround: (word: FallingWord) => void;

  constructor(options: FallingWordOptions) {
    this.word = options.word.toUpperCase();
    this.definition = options.definition;
    this.x = options.x;
    this.durationSeconds = options.durationSeconds;
    this.motion = new WordMotion(options.y, options.durationSeconds);
    this.scene = options.scene;
    this.onGround = options.onGround;

    this.container = this.scene.add.container(
      STAGE.holderX + this.x,
      STAGE.holderY + this.motion.y,
    );
    this.container.setDepth(10);

    this.card = this.scene.add.graphics();
    const textStyle = hdTextStyle({
      fontFamily: FONTS.ui,
      fontSize: '14px',
      fontStyle: 'bold',
      color: cssColor(this.definition.normalColor),
    });
    this.prefixText = this.scene.add.text(0, 0, '', textStyle).setOrigin(0, 0.5);
    this.suffixText = this.scene.add.text(0, 0, this.word, textStyle).setOrigin(0, 0.5);

    this.container.add([this.card, this.prefixText, this.suffixText]);
    this.layoutText(0);
  }

  get y(): number {
    return this.motion.y;
  }

  get remainingSeconds(): number {
    return this.motion.remainingSeconds;
  }

  get frozen(): boolean {
    return this.motion.frozen;
  }

  get isAlive(): boolean {
    return this.active && this.falling;
  }

  get isFrozen(): boolean {
    return this.motion.frozen;
  }

  get isAtRedLine(): boolean {
    return this.motion.isAtRedLine;
  }

  get collisionRect(): GameRect {
    return wordCollisionRect(this.word.length, this.x, this.y);
  }

  /** Update position for a frame. `deltaMs` is the frame duration. */
  update(deltaMs: number): void {
    if (!this.active || !this.falling || this.motion.frozen) {
      return;
    }

    if (this.motion.advance(deltaMs)) {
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
    if (this.motion.applyErrorSpeedUp(factor)) {
      this.land();
    }
  }

  slowdown(factor: number = GAME_CONFIG.slowFactor): void {
    if (!this.isAlive || this.motion.frozen) {
      return;
    }
    this.motion.slowdown(factor);
  }

  speedUp(factor: number = GAME_CONFIG.slowFactor): void {
    this.motion.speedUp(factor);
  }

  freeze(): void {
    if (!this.isAlive || this.motion.frozen) {
      return;
    }
    this.motion.freeze();
    this.refreshAppearance();
  }

  unfreeze(): void {
    if (!this.motion.frozen) {
      return;
    }
    this.motion.unfreeze();
    this.refreshAppearance();
  }

  /** Word was typed correctly. Returns false if it was already inactive. */
  complete(): boolean {
    if (!this.active || !this.falling) {
      return false;
    }
    this.active = false;
    this.falling = false;
    this.hideText();
    this.cardState = 'correct';
    this.drawCard();
    this.scene.tweens.add({
      targets: this.container,
      alpha: 0,
      scaleX: 1.06,
      scaleY: 1.06,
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
    this.motion.unfreeze();
    this.container.destroy();
  }

  /** Word hit the floor or was burned away. */
  remove(burnt = true): void {
    if (!this.active) {
      return;
    }
    this.active = false;
    this.falling = false;
    this.hideText();
    if (burnt) {
      this.cardState = 'burnt';
      this.drawCard();
    }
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
    this.hideText();
    this.cardState = 'burnt';
    this.drawCard();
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
    this.cardState = this.motion.frozen
      ? this.matched
        ? 'frozenMatched'
        : 'frozen'
      : this.matched
        ? 'matched'
        : 'normal';
    this.layoutText(this.prefixLength);
  }

  /** Re-reads the high-contrast preference for an existing falling word. */
  refreshTheme(): void {
    if (!this.active) {
      return;
    }
    this.refreshAppearance();
  }

  private paletteForState(): CardPalette {
    if (this.cardState === 'frozen' || this.cardState === 'frozenMatched') {
      return FROZEN_PALETTE;
    }
    if (this.cardState === 'correct') {
      return CORRECT_PALETTE;
    }
    if (this.cardState === 'burnt') {
      return BURNT_PALETTE;
    }
    if (isHighContrast()) {
      return HIGH_CONTRAST_PALETTE;
    }
    return CARD_PALETTES[this.definition.kind] ?? NORMAL_PALETTE;
  }

  private hideText(): void {
    this.prefixText.setVisible(false);
    this.suffixText.setVisible(false);
  }

  private layoutText(prefixLength: number): void {
    const prefix = this.word.slice(0, prefixLength);
    const suffix = this.word.slice(prefixLength);

    const highContrast = isHighContrast() && !this.motion.frozen;
    const normalColor = this.motion.frozen
      ? FROZEN_NORMAL_COLOR
      : highContrast
        ? 0xffffff
        : this.definition.normalColor;
    const highlightColor = this.motion.frozen
      ? FROZEN_HIGHLIGHT_COLOR
      : highContrast
        ? 0xffe600
        : this.definition.highlightColor;
    const palette = this.paletteForState();
    const stroke = highContrast ? '#000000' : palette.textStroke;
    const strokeThickness = highContrast ? 2 : (palette.textStrokeThickness ?? 0);

    const applyStyle = (text: Phaser.GameObjects.Text, color: number): void => {
      text.setColor(cssColor(color));
      if (stroke && strokeThickness > 0) {
        text.setStroke(stroke, strokeThickness);
      } else {
        text.setStroke('transparent', 0);
      }
    };

    this.prefixText.setText(prefix);
    this.suffixText.setText(suffix);
    applyStyle(this.prefixText, highlightColor);
    applyStyle(this.suffixText, normalColor);
    this.prefixText.setVisible(true);
    this.suffixText.setVisible(true);

    const prefixWidth = prefix.length > 0 ? this.prefixText.width : 0;
    const suffixWidth = suffix.length > 0 ? this.suffixText.width : 0;
    const totalWidth = prefixWidth + suffixWidth;
    const startX = -totalWidth / 2;
    this.prefixText.setPosition(startX, 0);
    this.suffixText.setPosition(startX + prefixWidth, 0);

    this.cardWidth = Math.max(CARD_MIN_WIDTH, totalWidth + 28);
    this.drawCard();
  }

  private drawCard(): void {
    const palette = this.paletteForState();
    const halfWidth = this.cardWidth / 2;
    const halfHeight = CARD_HEIGHT / 2;
    const highlighted = this.cardState === 'matched' || this.cardState === 'frozenMatched';

    this.card.clear();

    // Drop shadow.
    this.card.fillStyle(0x000000, this.cardState === 'burnt' ? 0.2 : 0.3);
    this.card.fillRoundedRect(-halfWidth + 2, -halfHeight + 3, this.cardWidth, CARD_HEIGHT, 7);

    // Soft outer glow when the typed prefix matches.
    if (highlighted || this.cardState === 'frozen' || this.cardState === 'frozenMatched') {
      this.card.lineStyle(highlighted ? 5 : 3, palette.accent, highlighted ? 0.24 : 0.16);
      this.card.strokeRoundedRect(
        -halfWidth - 2,
        -halfHeight - 2,
        this.cardWidth + 4,
        CARD_HEIGHT + 4,
        9,
      );
    }

    // Paper card body with a subtle vertical gradient.
    this.card.fillGradientStyle(
      palette.top,
      palette.top,
      palette.bottom,
      palette.bottom,
      1,
      1,
      1,
      1,
    );
    this.card.fillRoundedRect(-halfWidth, -halfHeight, this.cardWidth, CARD_HEIGHT, 7);

    // Top gloss.
    this.card.fillStyle(0xffffff, 0.16);
    this.card.fillRoundedRect(-halfWidth + 3, -halfHeight + 2, this.cardWidth - 6, 8, 4);

    // Border.
    const highContrastBorder = isHighContrast() && this.cardState !== 'burnt';
    this.card.lineStyle(
      highContrastBorder ? 2.6 : highlighted ? 2.1 : 1.4,
      palette.border,
      highContrastBorder || highlighted ? 1 : 0.95,
    );
    this.card.strokeRoundedRect(-halfWidth, -halfHeight, this.cardWidth, CARD_HEIGHT, 7);

    if (this.cardState === 'correct') {
      this.card.lineStyle(2.6, 0x6b4a17, 0.95);
      this.card.beginPath();
      this.card.moveTo(-7, 0);
      this.card.lineTo(-2, 5);
      this.card.lineTo(8, -5);
      this.card.strokePath();
    } else if (this.cardState === 'burnt') {
      this.card.fillStyle(0x000000, 0.25);
      this.card.fillRoundedRect(-halfWidth + 5, -halfHeight + 5, this.cardWidth - 10, 5, 3);
      this.card.lineStyle(1.2, 0x8a4a2e, 0.55);
      this.card.lineBetween(-halfWidth + 12, -2, 0, 4);
      this.card.lineBetween(halfWidth - 12, -4, 3, 3);
    }
  }
}
