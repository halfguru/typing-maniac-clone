import type Phaser from 'phaser';

import { COLORS, drawPanel, FONTS, hdTextStyle, PRIMARY_BUTTON, SECONDARY_BUTTON } from './theme';

export type PillButtonVariant = 'primary' | 'secondary' | 'danger';

export interface PillButtonOptions {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly label: string;
  readonly variant?: PillButtonVariant;
  readonly fontSize?: string;
  readonly onClick: () => void;
}

const DANGER_STYLE = {
  fillTop: 0x4a2220,
  fillBottom: 0x25100f,
  border: COLORS.bad,
  text: '#ffe1d6',
} as const;

/**
 * Reusable modern pill button with hover feedback, used by pause/settings/help
 * overlays and the menu's secondary actions.
 */
export function createPillButton(
  scene: Phaser.Scene,
  options: PillButtonOptions,
): Phaser.GameObjects.Container {
  const variant = options.variant ?? 'secondary';
  const style =
    variant === 'primary' ? PRIMARY_BUTTON : variant === 'danger' ? DANGER_STYLE : SECONDARY_BUTTON;
  const { x, y, width, height, label, onClick } = options;

  const container = scene.add.container(x, y);
  const background = scene.add.graphics();
  const text = scene.add
    .text(
      0,
      0,
      label,
      hdTextStyle({
        fontFamily: variant === 'primary' ? FONTS.display : FONTS.ui,
        fontSize: options.fontSize ?? (variant === 'primary' ? '16px' : '11px'),
        fontStyle: 'bold',
        color: style.text,
        letterSpacing: variant === 'primary' ? 1.5 : 1.2,
      }),
    )
    .setOrigin(0.5);
  container.add([background, text]);

  const draw = (hover: boolean): void => {
    background.clear();
    drawPanel(background, {
      x: -width / 2,
      y: -height / 2,
      width,
      height,
      radius: height / 2,
      fillTop: hover ? (variant === 'primary' ? 0xffe6ae : 0x2b515f) : style.fillTop,
      fillBottom: hover ? (variant === 'primary' ? 0xe0ab59 : 0x17323d) : style.fillBottom,
      fillAlpha: 1,
      border: style.border,
      borderAlpha: 0.95,
      borderWidth: variant === 'primary' ? 2 : 1.4,
      shadowAlpha: 0.35,
      highlight: variant === 'primary',
    });
  };
  draw(false);

  const hitZone = scene.add
    .zone(0, 0, width, height)
    .setOrigin(0.5)
    .setInteractive({ useHandCursor: true });
  container.add(hitZone);

  hitZone.on('pointerover', () => {
    container.setScale(1.025);
    draw(true);
  });
  hitZone.on('pointerout', () => {
    container.setScale(1);
    draw(false);
  });
  hitZone.on('pointerdown', onClick);

  return container;
}
