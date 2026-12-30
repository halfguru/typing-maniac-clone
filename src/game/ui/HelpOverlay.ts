import type Phaser from 'phaser';

import { STAGE } from '../config/constants';
import { createPillButton } from './PillButton';
import { COLORS, CSS, drawPanel, FONTS, hdTextStyle } from './theme';

export interface HelpOverlayOptions {
  readonly onClose: () => void;
}

interface HelpRow {
  readonly keys: string;
  readonly title: string;
  readonly description: string;
}

const HELP_ROWS: readonly HelpRow[] = [
  {
    keys: 'A-Z',
    title: 'TYPE',
    description: 'Type each falling word exactly as it appears on its card.',
  },
  {
    keys: 'ENTER / SPACE',
    title: 'SUBMIT',
    description: 'Submit your typed word. BACKSPACE deletes the last letter.',
  },
  {
    keys: 'ESC',
    title: 'PAUSE',
    description: 'Open the pause menu to resume, restart, change settings, or quit.',
  },
  {
    keys: 'LIMIT',
    title: 'GOAL',
    description:
      'Correct words fill the green tower; missed words fill the red tower. Finish the level before either reaches 100%.',
  },
  {
    keys: 'BOOKS',
    title: 'POWERS',
    description:
      'Bonus words become FIRE, ICE, SLOW, or WIND books. Type a book word to activate it.',
  },
  {
    keys: 'R',
    title: 'RETRY',
    description: 'Press R on the Game Over screen to retry instantly.',
  },
];

/**
 * Dismissible controls/rules card available from the menu and pause overlay.
 */
export class HelpOverlay {
  readonly container: Phaser.GameObjects.Container;

  private readonly scene: Phaser.Scene;
  private readonly options: HelpOverlayOptions;
  private readonly keyHandler: (event: KeyboardEvent) => void;
  private destroyed = false;

  constructor(scene: Phaser.Scene, options: HelpOverlayOptions) {
    this.scene = scene;
    this.options = options;

    const centerX = STAGE.width / 2;
    const centerY = STAGE.height / 2;
    this.container = scene.add.container(0, 0).setDepth(210);

    const backdrop = scene.add
      .rectangle(centerX, centerY, STAGE.width, STAGE.height, 0x000000, 0.78)
      .setInteractive();
    backdrop.on('pointerdown', () => this.close());
    this.container.add(backdrop);

    const panelWidth = 456;
    const panelHeight = 380;
    const panelX = centerX - panelWidth / 2;
    const panelY = centerY - panelHeight / 2;
    const panel = scene.add.graphics();
    drawPanel(panel, {
      x: panelX,
      y: panelY,
      width: panelWidth,
      height: panelHeight,
      radius: 22,
      fillTop: COLORS.surfaceLight,
      fillBottom: COLORS.surfaceDeep,
      fillAlpha: 0.98,
      border: COLORS.brass,
      borderAlpha: 0.95,
      borderWidth: 2,
      shadowAlpha: 0.5,
    });
    panel.lineStyle(1, COLORS.brassBright, 0.22);
    panel.lineBetween(panelX + 40, panelY + 64, panelX + panelWidth - 40, panelY + 64);
    this.container.add(panel);

    this.container.add(
      scene.add
        .text(
          centerX,
          panelY + 36,
          'HOW TO PLAY',
          hdTextStyle({
            fontFamily: FONTS.display,
            fontSize: '23px',
            color: CSS.brassBright,
            letterSpacing: 1.6,
          }),
        )
        .setOrigin(0.5),
    );

    let y = panelY + 88;
    for (const row of HELP_ROWS) {
      const keyText = scene.add
        .text(
          panelX + 34,
          y,
          row.keys,
          hdTextStyle({
            fontFamily: FONTS.display,
            fontSize: '10px',
            color: CSS.amber,
            letterSpacing: 0.8,
          }),
        )
        .setOrigin(0, 0);
      this.container.add(keyText);

      const descText = scene.add
        .text(
          panelX + 150,
          y - 1,
          row.description,
          hdTextStyle({
            fontFamily: FONTS.ui,
            fontSize: '11px',
            color: CSS.paper,
            lineSpacing: 2,
            wordWrap: { width: 272 },
          }),
        )
        .setOrigin(0, 0);
      this.container.add(descText);

      this.container.add(
        scene.add
          .text(
            panelX + 34,
            y + 14,
            row.title,
            hdTextStyle({
              fontFamily: FONTS.ui,
              fontSize: '8px',
              fontStyle: 'bold',
              color: CSS.muted,
              letterSpacing: 1.2,
            }),
          )
          .setOrigin(0, 0),
      );
      y += Math.max(34, descText.height + 14);
    }

    this.container.add(
      createPillButton(scene, {
        x: centerX,
        y: panelY + panelHeight - 34,
        width: 154,
        height: 32,
        label: 'GOT IT',
        variant: 'primary',
        fontSize: '14px',
        onClick: () => this.close(),
      }),
    );

    this.keyHandler = (event: KeyboardEvent) => {
      if (this.destroyed) {
        return;
      }
      if (
        event.key === 'Escape' ||
        event.key === 'Enter' ||
        event.key === ' ' ||
        event.key === '?' ||
        event.key === 'F1'
      ) {
        event.preventDefault();
        this.close();
      }
    };
    scene.input.keyboard?.on('keydown', this.keyHandler);
  }

  get isOpen(): boolean {
    return !this.destroyed;
  }

  close(): void {
    if (this.destroyed) {
      return;
    }
    this.destroy();
    this.options.onClose();
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.scene.input.keyboard?.off('keydown', this.keyHandler);
    this.container.destroy();
  }
}
