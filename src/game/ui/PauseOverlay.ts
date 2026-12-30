import type Phaser from 'phaser';

import { STAGE } from '../config/constants';
import { COLORS, CSS, drawPanel, FONTS, hdTextStyle } from './theme';

/**
 * Auto-pause overlay shown when the tab/window loses focus.
 * Click or press Enter/Space/Escape to resume.
 */
export class PauseOverlay {
  readonly container: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, onResume: () => void) {
    const centerX = STAGE.width / 2;
    const centerY = STAGE.height / 2;
    this.container = scene.add.container(0, 0).setDepth(150);

    const backdrop = scene.add
      .rectangle(centerX, centerY, STAGE.width, STAGE.height, 0x000000, 0.68)
      .setInteractive({ useHandCursor: true });
    backdrop.on('pointerdown', onResume);
    this.container.add(backdrop);

    const panelWidth = 292;
    const panelHeight = 152;
    const panelX = -panelWidth / 2;
    const panelY = -panelHeight / 2;
    const panel = scene.add.container(centerX, centerY);
    const graphics = scene.add.graphics();
    drawPanel(graphics, {
      x: panelX,
      y: panelY,
      width: panelWidth,
      height: panelHeight,
      radius: 20,
      fillTop: COLORS.surfaceLight,
      fillBottom: COLORS.surfaceDeep,
      fillAlpha: 0.97,
      border: COLORS.brass,
      borderAlpha: 0.92,
      borderWidth: 2,
      shadowAlpha: 0.45,
    });
    graphics.lineStyle(1, COLORS.brassBright, 0.2);
    graphics.lineBetween(panelX + 34, panelY + 68, panelX + panelWidth - 34, panelY + 68);
    panel.add(graphics);

    panel.add(
      scene.add
        .text(
          0,
          panelY + 42,
          'PAUSED',
          hdTextStyle({
            fontFamily: FONTS.display,
            fontSize: '28px',
            color: CSS.brassBright,
            letterSpacing: 2,
          }),
        )
        .setOrigin(0.5),
    );
    panel.add(
      scene.add
        .text(
          0,
          panelY + 88,
          'Press Enter or click to resume',
          hdTextStyle({
            fontFamily: FONTS.ui,
            fontSize: '11px',
            fontStyle: 'bold',
            color: CSS.paper,
            letterSpacing: 0.6,
          }),
        )
        .setOrigin(0.5),
    );
    panel.add(
      scene.add
        .text(
          0,
          panelY + 112,
          'Auto-paused when the window lost focus',
          hdTextStyle({
            fontFamily: FONTS.ui,
            fontSize: '9px',
            color: CSS.muted,
            letterSpacing: 0.4,
          }),
        )
        .setOrigin(0.5),
    );
    this.container.add(panel);
  }

  destroy(): void {
    this.container.destroy();
  }
}
