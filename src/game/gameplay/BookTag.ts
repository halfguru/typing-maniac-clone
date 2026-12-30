import type Phaser from 'phaser';

import { STAGE } from '../config/constants';
import { isHighContrast } from '../core/displaySettings';
import { FONTS, hdTextStyle } from '../ui/theme';
import type { BookKind } from '../words/wordTypes';
import { BOOK_FLY_TARGET_X } from './bookStack';

interface BookStyle {
  readonly fill: number;
  readonly stroke: number;
  readonly text: string;
}

const BOOK_STYLES: Record<BookKind, BookStyle> = {
  FIRE: { fill: 0xe01b1b, stroke: 0x8f0c0c, text: '#fff3c4' },
  ICE: { fill: 0x00a8ee, stroke: 0x006b9e, text: '#ffffff' },
  SLOW: { fill: 0xff9d1a, stroke: 0xb35f00, text: '#ffffff' },
  WIND: { fill: 0x8f5cff, stroke: 0x4e2aa8, text: '#ffe95c' },
};

const HIGH_CONTRAST_BOOK_STYLES: Record<BookKind, BookStyle> = {
  FIRE: { fill: 0xc40000, stroke: 0xffffff, text: '#ffffff' },
  ICE: { fill: 0x0057b8, stroke: 0xffffff, text: '#ffffff' },
  SLOW: { fill: 0xffe600, stroke: 0x000000, text: '#000000' },
  WIND: { fill: 0x7a1fd1, stroke: 0xffffff, text: '#ffffff' },
};

export const BOOK_NORMAL_WIDTH = 72;
export const BOOK_NORMAL_HEIGHT = 18;
export const BOOK_SELECTED_WIDTH = 80;
export const BOOK_SELECTED_HEIGHT = 21;

/**
 * Visual tag for a library book (FIRE / ICE / SLOW / WIND).
 * Original view swaps between `libro` and `libro_seleccionado` frames; this
 * recreates the same colored label with English text.
 */
export class BookTag {
  readonly kind: BookKind;
  readonly word: string;
  readonly container: Phaser.GameObjects.Container;

  y: number;
  selected = false;

  private readonly scene: Phaser.Scene;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, kind: BookKind, word: string, worldY: number) {
    this.scene = scene;
    this.kind = kind;
    this.word = word.toUpperCase();
    this.y = worldY;

    this.graphics = scene.add.graphics();
    this.label = scene.add
      .text(
        0,
        0,
        this.word,
        hdTextStyle({
          fontFamily: FONTS.serif,
          fontSize: '14px',
          fontStyle: 'bold',
          color: BOOK_STYLES[kind].text,
        }),
      )
      .setOrigin(0.5);

    this.container = scene.add
      .container(STAGE.holderX + BOOK_FLY_TARGET_X, STAGE.holderY + worldY, [
        this.graphics,
        this.label,
      ])
      .setDepth(12);

    this.redraw();
  }

  setMatched(matched: boolean): void {
    if (this.selected === matched) {
      return;
    }
    this.selected = matched;
    this.redraw();
    if (matched) {
      this.container.setDepth(13);
    } else {
      this.container.setDepth(12);
    }
  }

  setWorldY(worldY: number, animate = true): void {
    this.y = worldY;
    const targetStageY = STAGE.holderY + worldY;
    if (!animate) {
      this.container.setY(targetStageY);
      return;
    }
    this.scene.tweens.add({
      targets: this.container,
      y: targetStageY,
      duration: 110,
      ease: 'Quad.easeOut',
    });
  }

  dropTo(worldY: number, onDone?: () => void): void {
    this.y = worldY;
    const targetStageY = STAGE.holderY + worldY;
    this.container.setScale(0.8);
    this.scene.tweens.add({
      targets: this.container,
      y: targetStageY,
      duration: 170,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.scene.tweens.add({
          targets: this.container,
          scaleX: 1,
          scaleY: 1,
          duration: 320,
          ease: 'Back.easeOut',
          onComplete: () => onDone?.(),
        });
      },
    });
  }

  playActivation(onMagic: () => void): void {
    this.setMatched(true);
    const originalScale = this.container.scaleX;
    this.scene.tweens.add({
      targets: this.container,
      scaleX: originalScale * 1.22,
      scaleY: originalScale * 1.22,
      duration: 150,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => onMagic(),
    });
    this.scene.tweens.add({
      targets: this.container,
      alpha: 0,
      delay: 180,
      duration: 220,
      ease: 'Quad.easeIn',
      onComplete: () => this.container.destroy(),
    });
  }

  /** Re-applies the current high-contrast palette to an existing book. */
  refreshTheme(): void {
    this.redraw();
  }

  destroy(): void {
    this.container.destroy();
  }

  private redraw(): void {
    const highContrast = isHighContrast();
    const style = highContrast ? HIGH_CONTRAST_BOOK_STYLES[this.kind] : BOOK_STYLES[this.kind];
    const width = this.selected ? BOOK_SELECTED_WIDTH : BOOK_NORMAL_WIDTH;
    const height = this.selected ? BOOK_SELECTED_HEIGHT : BOOK_NORMAL_HEIGHT;

    this.graphics.clear();

    // Drop shadow.
    this.graphics.fillStyle(0x000000, 0.35);
    this.graphics.fillRoundedRect(-width / 2 + 2, -height / 2 + 3, width, height, 4);

    // Main colored ribbon.
    this.graphics.fillStyle(style.fill, 1);
    this.graphics.fillRoundedRect(-width / 2, -height / 2, width, height, 4);

    // Top gloss highlight.
    this.graphics.fillStyle(0xffffff, highContrast ? 0.1 : 0.18);
    this.graphics.fillRoundedRect(
      -width / 2 + 3,
      -height / 2 + 2,
      width - 6,
      Math.max(4, height / 3),
      3,
    );

    // Border (brighter when selected/matched; thicker in high contrast).
    const borderWidth = highContrast ? (this.selected ? 3 : 2.4) : this.selected ? 2.5 : 1.5;
    this.graphics.lineStyle(
      borderWidth,
      highContrast ? style.stroke : this.selected ? 0xffffff : style.stroke,
      highContrast || this.selected ? 0.98 : 1,
    );
    this.graphics.strokeRoundedRect(-width / 2, -height / 2, width, height, 4);

    this.label.setFontSize(this.selected ? 15 : 14);
    this.label.setColor(style.text);
    if (highContrast && style.text === '#000000') {
      this.label.setStroke('#ffffff', 0);
    } else if (highContrast) {
      this.label.setStroke('#000000', 2);
    } else {
      this.label.setStroke('transparent', 0);
    }
  }
}
