import type Phaser from 'phaser';

import { STAGE } from '../config/constants';
import { COLORS, CSS, drawPanel, FONTS, hdTextStyle } from './theme';

const PANEL_WIDTH = 280;
const PANEL_HEIGHT = 96;
const BAR_WIDTH = 208;
const BAR_HEIGHT = 7;

/**
 * Modern loading card shown while GameScene lazily fetches gameplay sheets,
 * background art, and sounds on the first Play click.
 */
export class GameLoadingOverlay {
  private readonly container: Phaser.GameObjects.Container;
  private readonly barFill: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene) {
    const centerX = STAGE.width / 2;
    const centerY = STAGE.height / 2;
    this.container = scene.add.container(0, 0).setDepth(1000);

    this.container.add(
      scene.add
        .rectangle(centerX, centerY, STAGE.width, STAGE.height, COLORS.ink, 1)
        .setOrigin(0.5),
    );

    const panel = scene.add.graphics();
    drawPanel(panel, {
      x: centerX - PANEL_WIDTH / 2,
      y: centerY - PANEL_HEIGHT / 2,
      width: PANEL_WIDTH,
      height: PANEL_HEIGHT,
      radius: 14,
      fillTop: COLORS.surfaceLight,
      fillBottom: COLORS.surfaceDeep,
      fillAlpha: 0.97,
      border: COLORS.brass,
      borderAlpha: 0.9,
      borderWidth: 1.5,
      shadowAlpha: 0.45,
    });
    this.container.add(panel);

    this.container.add(
      scene.add
        .text(
          centerX,
          centerY - 18,
          'LOADING LIBRARY',
          hdTextStyle({
            fontFamily: FONTS.ui,
            fontSize: '11px',
            fontStyle: 'bold',
            color: CSS.brassBright,
            letterSpacing: 2.2,
          }),
        )
        .setOrigin(0.5),
    );

    const barX = centerX - BAR_WIDTH / 2;
    const barY = centerY + 16;
    const track = scene.add.graphics();
    track.fillStyle(COLORS.inkDeep, 0.95);
    track.fillRoundedRect(barX, barY - BAR_HEIGHT / 2, BAR_WIDTH, BAR_HEIGHT, BAR_HEIGHT / 2);
    track.lineStyle(1, COLORS.brass, 0.45);
    track.strokeRoundedRect(barX, barY - BAR_HEIGHT / 2, BAR_WIDTH, BAR_HEIGHT, BAR_HEIGHT / 2);
    this.container.add(track);

    this.barFill = scene.add
      .rectangle(barX + 1, barY, 0, BAR_HEIGHT - 2, COLORS.brassBright, 1)
      .setOrigin(0, 0.5);
    this.container.add(this.barFill);
  }

  setProgress(progress: number): void {
    const clamped = Math.max(0, Math.min(1, progress));
    this.barFill.width = Math.max(0, (BAR_WIDTH - 2) * clamped);
  }

  destroy(): void {
    this.container.destroy(true);
  }
}
