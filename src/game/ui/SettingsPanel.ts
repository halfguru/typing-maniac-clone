import type Phaser from 'phaser';

import {
  getAudioSettings,
  isEffectsEnabled,
  isMusicEnabled,
  setEffectsEnabled,
  setEffectsVolume,
  setMusicEnabled,
  setMusicVolume,
} from '../audio/audioSettings';
import { STAGE } from '../config/constants';
import {
  isHighContrast,
  isReducedMotion,
  setHighContrast,
  setReducedMotion,
} from '../core/displaySettings';
import { createPillButton } from './PillButton';
import { COLORS, CSS, drawPanel, FONTS, hdTextStyle } from './theme';

export interface SettingsPanelOptions {
  readonly onChange?: () => void;
  readonly onClose: () => void;
}

interface SliderRow {
  readonly trackLeft: number;
  readonly trackWidth: number;
  readonly apply: (ratio: number) => void;
  readonly refresh: () => void;
}

interface ToggleRow {
  readonly refresh: () => void;
}

const PANEL_WIDTH = 400;
const PANEL_HEIGHT = 400;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * Modal settings overlay: persisted music/effects volume sliders plus
 * reduced-motion and high-contrast accessibility toggles.
 */
export class SettingsPanel {
  readonly container: Phaser.GameObjects.Container;

  private readonly scene: Phaser.Scene;
  private readonly options: SettingsPanelOptions;
  private readonly sliderRows: SliderRow[] = [];
  private readonly toggleRows: ToggleRow[] = [];
  private readonly keyHandler: (event: KeyboardEvent) => void;
  private readonly pointerMoveHandler: (pointer: Phaser.Input.Pointer) => void;
  private readonly pointerUpHandler: () => void;
  private activeSlider?: SliderRow;
  private destroyed = false;

  constructor(scene: Phaser.Scene, options: SettingsPanelOptions) {
    this.scene = scene;
    this.options = options;

    const centerX = STAGE.width / 2;
    const centerY = STAGE.height / 2;
    const panelX = centerX - PANEL_WIDTH / 2;
    const panelY = centerY - PANEL_HEIGHT / 2;

    this.container = scene.add.container(0, 0).setDepth(220);

    const backdrop = scene.add
      .rectangle(centerX, centerY, STAGE.width, STAGE.height, 0x000000, 0.78)
      .setInteractive();
    backdrop.on('pointerdown', () => this.close());
    this.container.add(backdrop);

    const panel = scene.add.graphics();
    drawPanel(panel, {
      x: panelX,
      y: panelY,
      width: PANEL_WIDTH,
      height: PANEL_HEIGHT,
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
    panel.lineBetween(panelX + 36, panelY + 62, panelX + PANEL_WIDTH - 36, panelY + 62);
    panel.lineStyle(1, COLORS.brass, 0.4);
    panel.lineBetween(panelX + 36, panelY + 200, panelX + PANEL_WIDTH - 36, panelY + 200);
    this.container.add(panel);

    this.container.add(
      scene.add
        .text(
          centerX,
          panelY + 36,
          'SETTINGS',
          hdTextStyle({
            fontFamily: FONTS.display,
            fontSize: '23px',
            color: CSS.brassBright,
            letterSpacing: 1.6,
          }),
        )
        .setOrigin(0.5),
    );

    this.createSlider(panelX, panelY + 92, 'MUSIC', {
      getValue: () => getAudioSettings().musicVolume,
      getEnabled: () => isMusicEnabled(),
      setValue: (ratio) => {
        const rounded = Math.round(ratio * 20) / 20;
        setMusicVolume(rounded);
        if (rounded <= 0) {
          if (isMusicEnabled()) {
            setMusicEnabled(false);
          }
        } else if (!isMusicEnabled()) {
          setMusicEnabled(true);
        }
        this.options.onChange?.();
      },
    });
    this.createSlider(panelX, panelY + 150, 'SOUND EFFECTS', {
      getValue: () => getAudioSettings().effectsVolume,
      getEnabled: () => isEffectsEnabled(),
      setValue: (ratio) => {
        const rounded = Math.round(ratio * 20) / 20;
        setEffectsVolume(rounded);
        if (rounded <= 0) {
          if (isEffectsEnabled()) {
            setEffectsEnabled(false);
          }
        } else if (!isEffectsEnabled()) {
          setEffectsEnabled(true);
        }
        this.options.onChange?.();
      },
    });

    this.createToggle(
      panelX,
      panelY + 228,
      'REDUCED MOTION',
      'Skip big intros, bounces, pulses, and card wiggles.',
      () => isReducedMotion(),
      (enabled) => setReducedMotion(enabled),
    );
    this.createToggle(
      panelX,
      panelY + 282,
      'HIGH CONTRAST',
      'Bolder word cards, LIMIT badges, and power-book labels.',
      () => isHighContrast(),
      (enabled) => setHighContrast(enabled),
    );

    this.container.add(
      createPillButton(scene, {
        x: centerX,
        y: panelY + PANEL_HEIGHT - 42,
        width: 154,
        height: 32,
        label: 'CLOSE',
        variant: 'primary',
        fontSize: '14px',
        onClick: () => this.close(),
      }),
    );

    this.keyHandler = (event: KeyboardEvent) => {
      if (this.destroyed) {
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        this.close();
      }
    };
    scene.input.keyboard?.on('keydown', this.keyHandler);

    this.pointerMoveHandler = (pointer) => {
      if (this.activeSlider && pointer.isDown) {
        this.updateSliderFromPointer(this.activeSlider, pointer);
      }
    };
    this.pointerUpHandler = () => {
      this.activeSlider = undefined;
    };
    scene.input.on('pointermove', this.pointerMoveHandler);
    scene.input.on('pointerup', this.pointerUpHandler);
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
    this.scene.input.off('pointermove', this.pointerMoveHandler);
    this.scene.input.off('pointerup', this.pointerUpHandler);
    this.activeSlider = undefined;
    this.container.destroy();
  }

  private createSlider(
    panelX: number,
    labelY: number,
    label: string,
    config: {
      readonly getValue: () => number;
      readonly getEnabled: () => boolean;
      readonly setValue: (ratio: number) => void;
    },
  ): void {
    const scene = this.scene;
    const trackLeft = panelX + 36;
    const trackWidth = PANEL_WIDTH - 72;
    const sliderY = labelY + 26;

    const labelText = scene.add
      .text(
        trackLeft,
        labelY,
        label,
        hdTextStyle({
          fontFamily: FONTS.ui,
          fontSize: '10px',
          fontStyle: 'bold',
          color: CSS.brass,
          letterSpacing: 1.4,
        }),
      )
      .setOrigin(0, 0.5);
    const valueText = scene.add
      .text(
        trackLeft + trackWidth,
        labelY,
        '',
        hdTextStyle({
          fontFamily: FONTS.ui,
          fontSize: '10px',
          fontStyle: 'bold',
          color: CSS.paper,
          letterSpacing: 1.1,
        }),
      )
      .setOrigin(1, 0.5);
    const graphics = scene.add.graphics();
    this.container.add([labelText, valueText, graphics]);

    const refresh = (): void => {
      const value = clamp01(config.getValue());
      const enabled = config.getEnabled();
      const percent = Math.round(value * 100);
      valueText.setText(enabled ? `${percent}%` : `OFF · ${percent}%`);
      valueText.setColor(enabled ? CSS.paper : CSS.muted);
      labelText.setColor(enabled ? CSS.brass : CSS.muted);

      graphics.clear();
      graphics.fillStyle(COLORS.inkDeep, 0.95);
      graphics.fillRoundedRect(trackLeft, sliderY - 4, trackWidth, 8, 4);
      graphics.lineStyle(1, COLORS.brass, enabled ? 0.5 : 0.25);
      graphics.strokeRoundedRect(trackLeft, sliderY - 4, trackWidth, 8, 4);
      if (value > 0) {
        graphics.fillStyle(enabled ? COLORS.brassBright : COLORS.muted, enabled ? 1 : 0.55);
        graphics.fillRoundedRect(trackLeft + 1, sliderY - 3, (trackWidth - 2) * value, 6, 3);
      }
      const knobX = trackLeft + trackWidth * value;
      graphics.fillStyle(0x000000, 0.35);
      graphics.fillCircle(knobX + 1, sliderY + 1.5, 8);
      graphics.fillStyle(enabled ? COLORS.brassBright : COLORS.muted, 1);
      graphics.fillCircle(knobX, sliderY, 7);
      graphics.lineStyle(1.2, COLORS.ink, 0.75);
      graphics.strokeCircle(knobX, sliderY, 7);
    };

    const apply = (ratio: number): void => {
      config.setValue(clamp01(ratio));
      refresh();
    };

    const row: SliderRow = { trackLeft, trackWidth, apply, refresh };
    this.sliderRows.push(row);

    const hitZone = scene.add
      .zone(trackLeft + trackWidth / 2, sliderY, trackWidth + 16, 24)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    this.container.add(hitZone);
    hitZone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.activeSlider = row;
      this.updateSliderFromPointer(row, pointer);
    });

    refresh();
  }

  private updateSliderFromPointer(row: SliderRow, pointer: Phaser.Input.Pointer): void {
    const worldPoint = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const ratio = clamp01((worldPoint.x - row.trackLeft) / row.trackWidth);
    row.apply(ratio);
  }

  private createToggle(
    panelX: number,
    rowY: number,
    label: string,
    description: string,
    getValue: () => boolean,
    setValue: (enabled: boolean) => void,
  ): void {
    const scene = this.scene;
    const labelX = panelX + 36;
    const labelText = scene.add
      .text(
        labelX,
        rowY,
        label,
        hdTextStyle({
          fontFamily: FONTS.ui,
          fontSize: '10px',
          fontStyle: 'bold',
          color: CSS.brass,
          letterSpacing: 1.4,
        }),
      )
      .setOrigin(0, 0.5);
    const descText = scene.add
      .text(
        labelX,
        rowY + 18,
        description,
        hdTextStyle({
          fontFamily: FONTS.ui,
          fontSize: '10px',
          color: CSS.muted,
        }),
      )
      .setOrigin(0, 0.5);
    const pillX = panelX + PANEL_WIDTH - 36 - 30;
    const pillGraphics = scene.add.graphics();
    const pillText = scene.add
      .text(
        pillX,
        rowY,
        'OFF',
        hdTextStyle({
          fontFamily: FONTS.ui,
          fontSize: '9px',
          fontStyle: 'bold',
          color: CSS.paper,
          letterSpacing: 1,
        }),
      )
      .setOrigin(0.5);
    this.container.add([labelText, descText, pillGraphics, pillText]);

    const refresh = (): void => {
      const enabled = getValue();
      pillGraphics.clear();
      drawPanel(pillGraphics, {
        x: pillX - 28,
        y: rowY - 11,
        width: 56,
        height: 22,
        radius: 11,
        fillTop: enabled ? 0x3b7a4a : 0x1b2b33,
        fillBottom: enabled ? 0x1e4a2a : 0x0c1a20,
        fillAlpha: 1,
        border: enabled ? COLORS.good : COLORS.muted,
        borderAlpha: enabled ? 0.95 : 0.65,
        borderWidth: 1.4,
        shadowAlpha: 0.25,
        highlight: false,
      });
      pillText.setText(enabled ? 'ON' : 'OFF');
      pillText.setColor(enabled ? '#f4ffe8' : CSS.muted);
    };
    refresh();

    const hitZone = scene.add
      .zone(pillX, rowY, 68, 30)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    this.container.add(hitZone);
    hitZone.on('pointerdown', () => {
      setValue(!getValue());
      refresh();
      this.options.onChange?.();
    });

    this.toggleRows.push({ refresh });
  }

  /** Re-reads persisted settings into all controls (e.g. after quick toggles). */
  refresh(): void {
    for (const row of this.sliderRows) {
      row.refresh();
    }
    for (const row of this.toggleRows) {
      row.refresh();
    }
  }
}
