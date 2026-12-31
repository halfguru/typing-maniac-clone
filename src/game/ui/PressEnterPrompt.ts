import type Phaser from 'phaser';

import { isReducedMotion } from '../core/displaySettings';
import { CSS, FONTS, hdTextStyle } from './theme';

/**
 * Shared "PRESS <ENTER> TO CONTINUE" prompt used by the game-over and
 * level-complete panels: hidden initially, fades in on show, and pulses the
 * highlighted `<ENTER>` key while waiting for input.
 */
export class PressEnterPrompt {
  readonly container: Phaser.GameObjects.Container;

  private readonly scene: Phaser.Scene;
  private readonly keyText: Phaser.GameObjects.Text;
  private pulseTween?: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene, y: number) {
    this.scene = scene;
    this.container = scene.add.container(0, y).setVisible(false);

    const baseStyle = hdTextStyle({
      fontFamily: FONTS.ui,
      fontSize: '10px',
      fontStyle: 'bold',
      color: CSS.muted,
      letterSpacing: 1.6,
    });
    const prefix = scene.add.text(0, 0, 'PRESS ', baseStyle).setOrigin(0, 0.5);
    this.keyText = scene.add
      .text(0, 0, '<ENTER>', hdTextStyle({ ...baseStyle, color: CSS.amber }))
      .setOrigin(0, 0.5);
    const suffix = scene.add.text(0, 0, ' TO CONTINUE', baseStyle).setOrigin(0, 0.5);

    const width = prefix.width + this.keyText.width + suffix.width;
    const startX = -width / 2;
    prefix.setX(startX);
    this.keyText.setX(startX + prefix.width);
    suffix.setX(startX + prefix.width + this.keyText.width);
    this.container.add([prefix, this.keyText, suffix]);
  }

  show(immediate: boolean, trackTween: (tween: Phaser.Tweens.Tween) => void): void {
    this.container.setVisible(true);
    if (immediate) {
      this.container.setAlpha(1);
      this.startPulse(trackTween);
      return;
    }
    this.container.setAlpha(0);
    const tween = this.scene.tweens.add({
      targets: this.container,
      alpha: 1,
      duration: 220,
      ease: 'Quad.easeOut',
      onComplete: () => this.startPulse(trackTween),
    });
    trackTween(tween);
  }

  private startPulse(trackTween: (tween: Phaser.Tweens.Tween) => void): void {
    if (this.pulseTween || isReducedMotion()) {
      this.keyText.setAlpha(1);
      return;
    }
    this.keyText.setAlpha(1);
    this.pulseTween = this.scene.tweens.add({
      targets: this.keyText,
      alpha: 0.25,
      duration: 500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    trackTween(this.pulseTween);
  }
}
