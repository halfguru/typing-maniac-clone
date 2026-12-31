import type Phaser from 'phaser';

import { STAGE } from '../config/constants';

/** Modern HD theme shared by menu, HUD, overlays, and chrome controls. */

/**
 * Text objects are rasterized to a texture at 1x by default, which looks soft
 * under the 2x stage camera zoom. Set texture resolution to match the HD
 * backing canvas so type stays crisp (falling words, HUD, menu, overlays).
 */
export function hdTextStyle(
  style: Phaser.Types.GameObjects.Text.TextStyle,
): Phaser.Types.GameObjects.Text.TextStyle {
  return { resolution: STAGE.renderScale, ...style };
}

// System font stacks keep the build free of bundled third-party font files.
export const FONTS = {
  display: '"Arial Black", "Segoe UI Black", "Helvetica Neue", Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  ui: '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
} as const;

export const COLORS = {
  ink: 0x071014,
  inkDeep: 0x040a0d,
  surface: 0x11242c,
  surfaceDeep: 0x0a171d,
  surfaceLight: 0x1b3742,
  brass: 0xd7a45a,
  brassBright: 0xffe2a6,
  paper: 0xfff2d4,
  paperDim: 0xd8c29a,
  muted: 0x9d8b70,
  teal: 0x4fc7c6,
  tealDark: 0x1f6d70,
  good: 0x9be36b,
  bad: 0xff6b5a,
  amber: 0xf2b24c,
} as const;

export const CSS = {
  ink: '#071014',
  inkDeep: '#040a0d',
  paper: '#fff2d4',
  paperDim: '#d8c29a',
  brass: '#d7a45a',
  brassBright: '#ffe2a6',
  muted: '#9d8b70',
  amber: '#f2b24c',
  good: '#9be36b',
  bad: '#ff6b5a',
  teal: '#4fc7c6',
} as const;

export interface PanelOptions {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly radius?: number;
  readonly fillTop?: number;
  readonly fillBottom?: number;
  readonly fillAlpha?: number;
  readonly border?: number;
  readonly borderAlpha?: number;
  readonly borderWidth?: number;
  readonly shadowAlpha?: number;
  readonly highlight?: boolean;
}

/** Draws a modern glass/brass rounded panel into an existing Graphics object. */
export function drawPanel(graphics: Phaser.GameObjects.Graphics, options: PanelOptions): void {
  const {
    x,
    y,
    width,
    height,
    radius = 12,
    fillTop = COLORS.surfaceLight,
    fillBottom = COLORS.surfaceDeep,
    fillAlpha = 0.94,
    border = COLORS.brass,
    borderAlpha = 0.85,
    borderWidth = 1.5,
    shadowAlpha = 0.38,
    highlight = true,
  } = options;

  // Soft drop shadow.
  if (shadowAlpha > 0) {
    graphics.fillStyle(0x000000, shadowAlpha);
    graphics.fillRoundedRect(x + 2, y + 4, width, height, radius);
  }

  // Vertical gradient body.
  graphics.fillGradientStyle(
    fillTop,
    fillTop,
    fillBottom,
    fillBottom,
    fillAlpha,
    fillAlpha,
    fillAlpha,
    fillAlpha,
  );
  graphics.fillRoundedRect(x, y, width, height, radius);

  // Subtle top highlight.
  if (highlight) {
    graphics.fillStyle(0xffffff, 0.1);
    graphics.fillRoundedRect(x + 3, y + 2, width - 6, Math.min(12, height * 0.32), radius - 2);
  }

  // Brass border + inner shadow line.
  graphics.lineStyle(borderWidth, border, borderAlpha);
  graphics.strokeRoundedRect(x, y, width, height, radius);
  graphics.lineStyle(1, 0x000000, 0.28);
  graphics.strokeRoundedRect(x + 1.5, y + 1.5, width - 3, height - 3, Math.max(1, radius - 1.5));
}

export interface PillButtonStyle {
  readonly fillTop: number;
  readonly fillBottom: number;
  readonly border: number;
  readonly text: string;
}

export const PRIMARY_BUTTON: PillButtonStyle = {
  fillTop: 0xf8d58d,
  fillBottom: 0xcf9645,
  border: 0xfff0c8,
  text: '#21110a',
};

export const SECONDARY_BUTTON: PillButtonStyle = {
  fillTop: 0x274752,
  fillBottom: 0x10252d,
  border: 0xd7a45a,
  text: '#fff2d4',
};
