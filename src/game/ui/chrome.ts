import type Phaser from 'phaser';

import {
  isEffectsEnabled,
  isMusicEnabled,
  setEffectsEnabled,
  setMusicEnabled,
} from '../audio/audioSettings';
import { STAGE } from '../config/constants';
import { COLORS, drawPanel } from './theme';

type ToggleKind = 'music' | 'effects';
type ControlKind = ToggleKind | 'fullscreen' | 'pause' | 'settings' | 'abort';

export interface StageChromeOptions {
  readonly showAbort?: boolean;
  readonly showPause?: boolean;
  readonly showSettings?: boolean;
  readonly onAbort?: () => void;
  readonly onPause?: () => void;
  readonly onSettings?: () => void;
  readonly onMusicToggle?: (enabled: boolean) => void;
  readonly onEffectsToggle?: (enabled: boolean) => void;
}

const BUTTON_SIZE = 26;
const BUTTON_Y = 25;
const BUTTON_X: Record<ControlKind, number> = {
  // Pause is shown in gameplay and Settings in the menu, sharing this slot.
  pause: 470,
  settings: 470,
  fullscreen: 502,
  music: 534,
  effects: 566,
  abort: 598,
};

async function toggleFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // Fullscreen may be unavailable or blocked by browser policy.
  }
}

function isEnabled(kind: ToggleKind): boolean {
  return kind === 'music' ? isMusicEnabled() : isEffectsEnabled();
}

/**
 * Draws the modern stage frame/border and top-right control buttons
 * (pause/settings, fullscreen, music, effects, and optional abort). Controls
 * are vector graphics so they stay crisp at the HD render scale.
 */
export function createStageChrome(scene: Phaser.Scene, options: StageChromeOptions = {}): void {
  drawFrame(scene);

  if (options.showPause) {
    createControlButton(scene, 'pause', options);
  }
  if (options.showSettings) {
    createControlButton(scene, 'settings', options);
  }
  createControlButton(scene, 'fullscreen', options);
  createControlButton(scene, 'music', options);
  createControlButton(scene, 'effects', options);
  if (options.showAbort) {
    createControlButton(scene, 'abort', options);
  }
}

function drawFrame(scene: Phaser.Scene): void {
  const frame = scene.add.graphics().setDepth(55);
  const { width, height } = STAGE;

  // Soft edge shading inside the frame.
  frame.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.34, 0.34, 0, 0);
  frame.fillRect(8, 8, width - 16, 20);
  frame.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 0.34, 0.34);
  frame.fillRect(8, height - 22, width - 16, 14);
  frame.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.3, 0, 0.3, 0);
  frame.fillRect(8, 8, 14, height - 16);
  frame.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0.3, 0, 0.3);
  frame.fillRect(width - 22, 8, 14, height - 16);

  // Opaque rounded frame band, drawn above gameplay content so falling words
  // emerge from behind the border instead of drawing over the stage edge.
  frame.lineStyle(8, 0x0a1a21, 1);
  frame.strokeRoundedRect(4, 4, width - 8, height - 8, 18);
  frame.lineStyle(1, 0x000000, 0.55);
  frame.strokeRoundedRect(1, 1, width - 2, height - 2, 21);

  // Rounded brass/glass border accents.
  frame.lineStyle(2, COLORS.brass, 0.9);
  frame.strokeRoundedRect(9, 9, width - 18, height - 18, 14);
  frame.lineStyle(1, COLORS.brassBright, 0.2);
  frame.strokeRoundedRect(10.5, 10.5, width - 21, height - 21, 13);

  // Small corner rivets on the frame band.
  frame.fillStyle(COLORS.brass, 0.75);
  for (const [x, y] of [
    [14, 14],
    [width - 14, 14],
    [14, height - 14],
    [width - 14, height - 14],
  ] as const) {
    frame.fillCircle(x, y, 1.6);
  }
}

function drawButtonBackground(
  graphics: Phaser.GameObjects.Graphics,
  hover: boolean,
  active: boolean,
): void {
  graphics.clear();
  drawPanel(graphics, {
    x: -BUTTON_SIZE / 2,
    y: -BUTTON_SIZE / 2,
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    radius: 7,
    fillTop: hover ? 0x2b515f : 0x1b3844,
    fillBottom: hover ? 0x17323d : 0x0c1c24,
    fillAlpha: 0.96,
    border: active ? COLORS.brass : 0x6d675d,
    borderAlpha: active ? 0.9 : 0.55,
    borderWidth: 1.2,
    shadowAlpha: 0.3,
    highlight: false,
  });
}

function drawIcon(icon: Phaser.GameObjects.Graphics, kind: ControlKind, enabled: boolean): void {
  icon.clear();
  const color = enabled ? COLORS.brassBright : COLORS.muted;
  const alpha = enabled ? 1 : 0.72;

  if (kind === 'music') {
    icon.fillStyle(color, alpha);
    icon.fillCircle(-5.2, 4.6, 2.7);
    icon.fillCircle(4.4, 2.8, 2.7);
    icon.fillRect(-3.2, -6.4, 1.8, 11);
    icon.fillRect(6.4, -8.2, 1.8, 11);
    icon.fillTriangle(-3.2, -6.6, 8.2, -8.6, 8.2, -5.4);
    icon.fillRect(-3.2, -6.4, 11.4, 2.4);
  } else if (kind === 'effects') {
    icon.fillStyle(color, alpha);
    icon.fillRect(-8.5, -2.8, 4, 5.6);
    icon.fillTriangle(-4.5, -2.8, 0.4, -6.8, 0.4, 6.8);
    icon.fillTriangle(-4.5, 2.8, -4.5, -2.8, 0.4, 6.8);
    icon.lineStyle(1.6, color, alpha);
    icon.beginPath();
    icon.arc(1.4, 0, 4.6, -0.85, 0.85);
    icon.strokePath();
    icon.beginPath();
    icon.arc(1.4, 0, 8, -0.8, 0.8);
    icon.strokePath();
  } else if (kind === 'fullscreen') {
    icon.lineStyle(1.9, color, 1);
    // Four outward corner brackets.
    icon.lineBetween(-8, -3.5, -8, -8);
    icon.lineBetween(-8, -8, -3.5, -8);
    icon.lineBetween(8, -3.5, 8, -8);
    icon.lineBetween(8, -8, 3.5, -8);
    icon.lineBetween(-8, 3.5, -8, 8);
    icon.lineBetween(-8, 8, -3.5, 8);
    icon.lineBetween(8, 3.5, 8, 8);
    icon.lineBetween(8, 8, 3.5, 8);
  } else if (kind === 'pause') {
    icon.fillStyle(color, 1);
    icon.fillRoundedRect(-6.5, -7.5, 4.2, 15, 1.5);
    icon.fillRoundedRect(2.3, -7.5, 4.2, 15, 1.5);
  } else if (kind === 'settings') {
    icon.lineStyle(1.8, color, 1);
    icon.strokeCircle(0, 0, 4.2);
    icon.fillStyle(color, 1);
    icon.fillCircle(0, 0, 1.6);
    for (let index = 0; index < 8; index += 1) {
      const angle = (index / 8) * Math.PI * 2;
      const inner = 5.8;
      const outer = 8.2;
      icon.lineBetween(
        Math.cos(angle) * inner,
        Math.sin(angle) * inner,
        Math.cos(angle) * outer,
        Math.sin(angle) * outer,
      );
    }
  } else {
    icon.lineStyle(2.4, color, 1);
    icon.lineBetween(-5, -5, 5, 5);
    icon.lineBetween(5, -5, -5, 5);
  }

  if (!enabled && (kind === 'music' || kind === 'effects')) {
    icon.lineStyle(2, COLORS.bad, 0.95);
    icon.lineBetween(-8, 8, 8, -8);
  }
}

function createControlButton(
  scene: Phaser.Scene,
  kind: ControlKind,
  options: StageChromeOptions,
): void {
  const x = BUTTON_X[kind];
  const y = BUTTON_Y;
  const container = scene.add.container(x, y).setDepth(62);

  const background = scene.add.graphics();
  const icon = scene.add.graphics();
  container.add([background, icon]);

  const getActive = (): boolean =>
    kind === 'abort' || kind === 'fullscreen' || kind === 'pause' || kind === 'settings'
      ? true
      : isEnabled(kind);

  const redraw = (hover = false): void => {
    const active = getActive();
    drawButtonBackground(background, hover, active);
    drawIcon(icon, kind, active);
  };
  redraw();

  const hitZone = scene.add
    .zone(0, 0, BUTTON_SIZE + 6, BUTTON_SIZE + 6)
    .setOrigin(0.5)
    .setInteractive({ useHandCursor: true });
  container.add(hitZone);

  hitZone.on('pointerover', () => {
    container.setScale(1.06);
    redraw(true);
  });
  hitZone.on('pointerout', () => {
    container.setScale(1);
    redraw(false);
  });
  hitZone.on('pointerdown', () => {
    if (kind === 'abort') {
      options.onAbort?.();
      return;
    }
    if (kind === 'pause') {
      options.onPause?.();
      return;
    }
    if (kind === 'settings') {
      options.onSettings?.();
      return;
    }
    if (kind === 'fullscreen') {
      void toggleFullscreen();
      redraw(true);
      return;
    }
    const next = !isEnabled(kind);
    if (kind === 'music') {
      setMusicEnabled(next);
      options.onMusicToggle?.(next);
    } else {
      setEffectsEnabled(next);
      options.onEffectsToggle?.(next);
    }
    redraw(true);
  });
}
