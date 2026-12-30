import type Phaser from 'phaser';

import { STAGE } from '../config/constants';
import { createPillButton } from './PillButton';
import { COLORS, CSS, drawPanel, FONTS, hdTextStyle } from './theme';

export interface PauseOverlayOptions {
  readonly autoPaused: boolean;
  readonly onResume: () => void;
  readonly onRestart: () => void;
  readonly onQuit: () => void;
  readonly onSettings: () => void;
  readonly onHelp: () => void;
}

/**
 * Pause overlay (manual Esc/P, pause button, or auto-pause on focus loss)
 * with resume/restart/settings/help/quit actions.
 */
export class PauseOverlay {
  readonly container: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, options: PauseOverlayOptions) {
    const centerX = STAGE.width / 2;
    const centerY = STAGE.height / 2;
    this.container = scene.add.container(0, 0).setDepth(150);

    const backdrop = scene.add
      .rectangle(centerX, centerY, STAGE.width, STAGE.height, 0x000000, 0.68)
      .setInteractive({ useHandCursor: true });
    backdrop.on('pointerdown', options.onResume);
    this.container.add(backdrop);

    const panelWidth = 300;
    const panelHeight = 328;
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
    graphics.lineBetween(panelX + 34, panelY + 72, panelX + panelWidth - 34, panelY + 72);
    panel.add(graphics);

    panel.add(
      scene.add
        .text(
          0,
          panelY + 38,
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
          panelY + 56,
          options.autoPaused
            ? 'Auto-paused when the window lost focus'
            : 'Press Enter, Space or Esc to resume',
          hdTextStyle({
            fontFamily: FONTS.ui,
            fontSize: '9px',
            fontStyle: 'bold',
            color: CSS.paper,
            letterSpacing: 0.5,
          }),
        )
        .setOrigin(0.5),
    );

    const buttonWidth = 224;
    panel.add(
      createPillButton(scene, {
        x: 0,
        y: panelY + 106,
        width: buttonWidth,
        height: 36,
        label: 'RESUME',
        variant: 'primary',
        fontSize: '16px',
        onClick: options.onResume,
      }),
    );
    const secondaryButtons: Array<{
      label: string;
      y: number;
      variant?: 'secondary' | 'danger';
      onClick: () => void;
    }> = [
      { label: 'RESTART', y: panelY + 150, onClick: options.onRestart },
      { label: 'SETTINGS', y: panelY + 192, onClick: options.onSettings },
      { label: 'HOW TO PLAY', y: panelY + 234, onClick: options.onHelp },
      { label: 'QUIT TO MENU', y: panelY + 276, variant: 'danger', onClick: options.onQuit },
    ];
    for (const button of secondaryButtons) {
      panel.add(
        createPillButton(scene, {
          x: 0,
          y: button.y,
          width: buttonWidth,
          height: 32,
          label: button.label,
          variant: button.variant ?? 'secondary',
          fontSize: '11px',
          onClick: button.onClick,
        }),
      );
    }
    this.container.add(panel);
  }

  destroy(): void {
    this.container.destroy();
  }
}
