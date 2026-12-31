import type Phaser from 'phaser';

import { COLORS, CSS, drawPanel, FONTS, hdTextStyle } from './theme';

const SHELF_CENTER_X = 572;
const SHELF_X = 529;
const SHELF_Y = 184;
const SHELF_WIDTH = 86;
const SHELF_HEIGHT = 137;
const HINT_X = 438;
const HINT_Y = 218;

/**
 * Modern "SPECIAL" bookcase niche for power-up books plus the first-use
 * tutorial callout (modern equivalent of the original book-stack callout/arrow).
 */
export class PowerBookShelf {
  private readonly scene: Phaser.Scene;
  private readonly hint: Phaser.GameObjects.Container;
  private readonly hintTweens: Phaser.Tweens.Tween[] = [];
  private hintVisible = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.drawShelf();
    this.hint = this.createHint();
  }

  showHint(): void {
    if (this.hintVisible) {
      return;
    }
    this.hintVisible = true;
    this.stopHintTweens();
    this.hint
      .setVisible(true)
      .setAlpha(0)
      .setScale(0.86)
      .setY(HINT_Y - 14);
    const tween = this.scene.tweens.add({
      targets: this.hint,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      y: HINT_Y,
      duration: 260,
      ease: 'Back.easeOut',
    });
    this.hintTweens.push(tween);
  }

  hideHint(): void {
    if (!this.hintVisible) {
      return;
    }
    this.hintVisible = false;
    this.stopHintTweens();
    const tween = this.scene.tweens.add({
      targets: this.hint,
      alpha: 0,
      duration: 160,
      ease: 'Quad.easeIn',
      onComplete: () => this.hint.setVisible(false),
    });
    this.hintTweens.push(tween);
  }

  private drawShelf(): void {
    const container = this.scene.add.container(0, 0).setDepth(4);
    const graphics = this.scene.add.graphics();

    // Recessed wooden bookcase niche with brass trim and a small shelf plank.
    graphics.fillStyle(0x000000, 0.28);
    graphics.fillRoundedRect(SHELF_X + 2, SHELF_Y + 4, SHELF_WIDTH, SHELF_HEIGHT, 10);
    graphics.fillGradientStyle(0x3a2114, 0x3a2114, 0x190d08, 0x190d08, 1, 1, 1, 1);
    graphics.fillRoundedRect(SHELF_X, SHELF_Y, SHELF_WIDTH, SHELF_HEIGHT, 9);
    graphics.fillStyle(0x000000, 0.3);
    graphics.fillRoundedRect(SHELF_X + 4, SHELF_Y + 4, SHELF_WIDTH - 8, SHELF_HEIGHT - 8, 6);
    graphics.lineStyle(1.5, COLORS.brass, 0.55);
    graphics.strokeRoundedRect(SHELF_X, SHELF_Y, SHELF_WIDTH, SHELF_HEIGHT, 9);
    graphics.fillStyle(0x2e180e, 0.85);
    graphics.fillRect(SHELF_X + 2, SHELF_Y + 4, 4, SHELF_HEIGHT - 8);
    graphics.fillRect(SHELF_X + SHELF_WIDTH - 6, SHELF_Y + 4, 4, SHELF_HEIGHT - 8);

    // Bottom shelf plank where the book stack rests.
    graphics.fillStyle(0x5a2f1a, 0.96);
    graphics.fillRoundedRect(SHELF_X - 2, 309, SHELF_WIDTH + 4, 7, 3);
    graphics.lineStyle(1, 0x1a0c07, 0.9);
    graphics.strokeRoundedRect(SHELF_X - 2, 309, SHELF_WIDTH + 4, 7, 3);

    // "SPECIAL" plaque above the niche.
    drawPanel(graphics, {
      x: SHELF_CENTER_X - 32,
      y: 158,
      width: 64,
      height: 18,
      radius: 5,
      fillTop: 0x1a3943,
      fillBottom: 0x08171d,
      fillAlpha: 0.97,
      border: COLORS.brass,
      borderAlpha: 0.9,
      borderWidth: 1.2,
      shadowAlpha: 0.3,
      highlight: false,
    });
    container.add(graphics);

    container.add(
      this.scene.add
        .text(
          SHELF_CENTER_X,
          167.2,
          'SPECIAL',
          hdTextStyle({
            fontFamily: FONTS.display,
            fontSize: '8px',
            color: CSS.brassBright,
            letterSpacing: 1.1,
          }),
        )
        .setOrigin(0.5),
    );
  }

  private createHint(): Phaser.GameObjects.Container {
    const container = this.scene.add.container(HINT_X, HINT_Y).setDepth(16).setVisible(false);
    const graphics = this.scene.add.graphics();

    // Paper speech bubble with a pointer aimed right at the bookcase/books.
    graphics.fillStyle(0x000000, 0.32);
    graphics.fillRoundedRect(-75, -18, 156, 38, 9);
    graphics.fillTriangle(79, -6, 79, 8, 93, 1);
    graphics.fillGradientStyle(0xfff5dc, 0xfff5dc, 0xe3c48c, 0xe3c48c, 1, 1, 1, 1);
    graphics.fillRoundedRect(-78, -19, 156, 38, 9);
    graphics.fillStyle(0xe3c48c, 1);
    graphics.fillTriangle(77, -7, 77, 9, 91, 1);
    graphics.lineStyle(1.3, 0xb9874a, 0.95);
    graphics.strokeRoundedRect(-78, -19, 156, 38, 9);
    container.add(graphics);

    container.add(
      this.scene.add
        .text(
          0,
          -1,
          "TYPE THE BOOK'S WORD\nTO USE ITS POWER",
          hdTextStyle({
            fontFamily: FONTS.ui,
            fontSize: '9px',
            fontStyle: 'bold',
            color: '#4a2a14',
            align: 'center',
            lineSpacing: 2,
            letterSpacing: 0.6,
          }),
        )
        .setOrigin(0.5),
    );
    return container;
  }

  private stopHintTweens(): void {
    for (const tween of this.hintTweens) {
      tween.stop();
      tween.remove();
    }
    this.hintTweens.length = 0;
  }
}
