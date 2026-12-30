import type Phaser from 'phaser';

import { STAGE } from '../config/constants';
import type { LevelSummary } from '../scoring/levelSummary';
import { COLORS, CSS, drawPanel, FONTS, hdTextStyle } from './theme';

// Original timings (30 FPS): 20 frames per counter, accuracy counts for 40,
// panel alpha/size intro runs for 2 seconds.
const INTRO_DURATION_MS = 2000;
const ACCURACY_DURATION_MS = 1333;
const STEP_DURATION_MS = 667;
const SMILE_BEAT_MS = 360;
const TICK_THROTTLE_MS = 55;

type ValueKey = 'accuracy' | 'accuracyBonus' | 'perfectBonus' | 'total';

export interface LevelCompleteOverlayOptions {
  readonly onReady: () => void;
  readonly onTick: () => void;
  readonly onFace: (happy: boolean) => void;
}

function padValue(value: number, target: number): string {
  return String(value).padStart(String(target).length, '0');
}

/**
 * Modern glass-panel equivalent of the original `VistaPasarNivel` animation:
 * the panel grows in over 2 seconds while the counters run in sequence; Enter
 * during the animation skips to the final values, then a second Enter continues.
 */
export class LevelCompleteOverlay {
  readonly container: Phaser.GameObjects.Container;

  private readonly scene: Phaser.Scene;
  private readonly summary: LevelSummary;
  private readonly options: LevelCompleteOverlayOptions;
  private readonly backdrop: Phaser.GameObjects.Rectangle;
  private readonly panel: Phaser.GameObjects.Container;
  private readonly face: Phaser.GameObjects.Container;
  private readonly values: Record<ValueKey, Phaser.GameObjects.Text>;
  private readonly prompt: Phaser.GameObjects.Container;
  private readonly promptKey: Phaser.GameObjects.Text;
  private readonly tweens: Phaser.Tweens.Tween[] = [];

  private promptPulse?: Phaser.Tweens.Tween;
  private ready = false;
  private faceShown = false;
  private destroyed = false;
  private lastTickAt = 0;

  constructor(scene: Phaser.Scene, summary: LevelSummary, options: LevelCompleteOverlayOptions) {
    this.scene = scene;
    this.summary = summary;
    this.options = options;

    const centerX = STAGE.width / 2;
    const centerY = STAGE.height / 2;
    this.container = scene.add.container(0, 0).setDepth(100);

    this.backdrop = scene.add
      .rectangle(centerX, centerY, STAGE.width, STAGE.height, 0x000000, 1)
      .setAlpha(0);
    this.container.add(this.backdrop);

    this.panel = scene.add.container(centerX, centerY);
    this.container.add(this.panel);

    const panelWidth = 390;
    const panelHeight = 342;
    const panelX = -panelWidth / 2;
    const panelY = -panelHeight / 2;
    const panelGraphics = scene.add.graphics();
    drawPanel(panelGraphics, {
      x: panelX,
      y: panelY,
      width: panelWidth,
      height: panelHeight,
      radius: 22,
      fillTop: COLORS.surfaceLight,
      fillBottom: COLORS.surfaceDeep,
      fillAlpha: 0.97,
      border: COLORS.brass,
      borderAlpha: 0.95,
      borderWidth: 2,
      shadowAlpha: 0.5,
    });
    panelGraphics.lineStyle(1, COLORS.brassBright, 0.22);
    panelGraphics.lineBetween(panelX + 46, panelY + 66, panelX + panelWidth - 46, panelY + 66);
    panelGraphics.lineStyle(1, COLORS.brass, 0.45);
    panelGraphics.lineBetween(panelX + 46, panelY + 190, panelX + panelWidth - 46, panelY + 190);
    this.panel.add(panelGraphics);

    this.panel.add(
      scene.add
        .text(
          0,
          panelY + 38,
          'LEVEL COMPLETE',
          hdTextStyle({
            fontFamily: FONTS.display,
            fontSize: '24px',
            color: CSS.brassBright,
            letterSpacing: 1.5,
          }),
        )
        .setOrigin(0.5),
    );

    const labelStyle = hdTextStyle({
      fontFamily: FONTS.ui,
      fontSize: '12px',
      fontStyle: 'bold',
      color: CSS.muted,
      letterSpacing: 1.2,
    });
    const valueStyle = hdTextStyle({
      fontFamily: FONTS.display,
      fontSize: '18px',
      color: CSS.paper,
    });
    const rows: Array<{ key: ValueKey; label: string; y: number }> = [
      { key: 'accuracy', label: 'ACCURACY', y: panelY + 96 },
      { key: 'accuracyBonus', label: 'ACCURACY BONUS', y: panelY + 132 },
      { key: 'perfectBonus', label: 'ERROR FREE BONUS', y: panelY + 168 },
    ];
    const values = {} as Record<ValueKey, Phaser.GameObjects.Text>;
    let perfectLabel: Phaser.GameObjects.Text | undefined;
    for (const row of rows) {
      const labelText = scene.add.text(panelX + 46, row.y, row.label, labelStyle).setOrigin(0, 0.5);
      if (row.key === 'perfectBonus') {
        perfectLabel = labelText;
      }
      this.panel.add(labelText);
      const valueText = scene.add
        .text(panelX + panelWidth - 46, row.y, '', valueStyle)
        .setOrigin(1, 0.5);
      values[row.key] = valueText;
      this.panel.add(valueText);
    }

    this.panel.add(
      scene.add
        .text(panelX + 46, panelY + 224, 'TOTAL', {
          ...labelStyle,
          fontSize: '14px',
          color: CSS.brassBright,
        })
        .setOrigin(0, 0.5),
    );
    const totalText = scene.add
      .text(
        panelX + panelWidth - 46,
        panelY + 224,
        '',
        hdTextStyle({
          fontFamily: FONTS.display,
          fontSize: '28px',
          color: CSS.amber,
          shadow: { offsetX: 0, offsetY: 2, color: '#000000', blur: 4, fill: true },
        }),
      )
      .setOrigin(1, 0.5);
    values.total = totalText;
    this.panel.add(totalText);
    this.values = values;

    // The face sits next to the ERROR FREE BONUS row, matching the original scroll layout.
    const faceX = perfectLabel ? perfectLabel.x + perfectLabel.width + 22 : panelX + 46;
    const faceY = panelY + 168;
    this.face = this.createFace(faceX, faceY, summary.perfectBonus !== 0);
    this.panel.add(this.face);

    const prompt = scene.add.container(0, panelY + panelHeight - 34).setVisible(false);
    const promptBaseStyle = hdTextStyle({
      fontFamily: FONTS.ui,
      fontSize: '10px',
      fontStyle: 'bold',
      color: CSS.muted,
      letterSpacing: 1.6,
    });
    const promptPrefix = scene.add.text(0, 0, 'PRESS ', promptBaseStyle).setOrigin(0, 0.5);
    const promptKey = scene.add
      .text(
        0,
        0,
        '<ENTER>',
        hdTextStyle({
          ...promptBaseStyle,
          color: CSS.amber,
        }),
      )
      .setOrigin(0, 0.5);
    const promptSuffix = scene.add.text(0, 0, ' TO CONTINUE', promptBaseStyle).setOrigin(0, 0.5);
    const promptWidth = promptPrefix.width + promptKey.width + promptSuffix.width;
    const promptStart = -promptWidth / 2;
    promptPrefix.setX(promptStart);
    promptKey.setX(promptStart + promptPrefix.width);
    promptSuffix.setX(promptStart + promptPrefix.width + promptKey.width);
    prompt.add([promptPrefix, promptKey, promptSuffix]);
    this.prompt = prompt;
    this.promptKey = promptKey;
    this.panel.add(prompt);

    // Start values at zero.
    this.values.accuracy.setText('0%');
    this.values.accuracyBonus.setText(padValue(0, summary.accuracyBonus));
    this.values.perfectBonus.setText(padValue(0, summary.perfectBonus));
    this.values.total.setText(padValue(0, summary.total));

    this.startIntro();
    this.startCountUp();
  }

  get isReady(): boolean {
    return this.ready;
  }

  /** Completes the panel intro and all counters immediately. */
  skip(): void {
    if (this.ready || this.destroyed) {
      return;
    }
    this.stopTweens();
    this.finishIntroInstant();
    this.values.accuracy.setText(`${this.summary.accuracy}%`);
    this.values.accuracyBonus.setText(
      padValue(this.summary.accuracyBonus, this.summary.accuracyBonus),
    );
    this.values.perfectBonus.setText(
      padValue(this.summary.perfectBonus, this.summary.perfectBonus),
    );
    this.values.total.setText(padValue(this.summary.total, this.summary.total));
    this.showFace(true);
    this.markReady(true);
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.stopTweens();
    this.container.destroy();
  }

  private startIntro(): void {
    this.panel.setScale(0.05);
    this.panel.setAlpha(0);

    this.trackTween(
      this.scene.tweens.add({
        targets: this.backdrop,
        alpha: 0.62,
        duration: 300,
        ease: 'Quad.easeOut',
      }),
    );
    this.trackTween(
      this.scene.tweens.add({
        targets: this.panel,
        alpha: 1,
        duration: INTRO_DURATION_MS,
        ease: 'Quad.easeIn',
      }),
    );
    this.trackTween(
      this.scene.tweens.add({
        targets: this.panel,
        scaleX: 1,
        scaleY: 1,
        duration: INTRO_DURATION_MS,
        ease: 'Elastic.easeOut',
      }),
    );
  }

  private startCountUp(): void {
    this.animateValue(
      'accuracy',
      this.summary.accuracy,
      ACCURACY_DURATION_MS,
      (value) => `${value}%`,
      () => {
        this.animateValue(
          'accuracyBonus',
          this.summary.accuracyBonus,
          STEP_DURATION_MS,
          (value) => padValue(value, this.summary.accuracyBonus),
          () => {
            this.playSmileBeat(() => {
              const perfectDuration = this.summary.perfectBonus !== 0 ? STEP_DURATION_MS : 40;
              this.animateValue(
                'perfectBonus',
                this.summary.perfectBonus,
                perfectDuration,
                (value) => padValue(value, this.summary.perfectBonus),
                () => {
                  this.animateValue(
                    'total',
                    this.summary.total,
                    STEP_DURATION_MS,
                    (value) => padValue(value, this.summary.total),
                    () => this.markReady(false),
                  );
                },
              );
            });
          },
        );
      },
    );
  }

  private animateValue(
    key: ValueKey,
    target: number,
    durationMs: number,
    format: (value: number) => string,
    onComplete: () => void,
  ): void {
    let lastShown = -1;
    const proxy = { value: 0 };
    const apply = (raw: number): void => {
      const value = Math.max(0, Math.trunc(raw));
      if (value === lastShown) {
        return;
      }
      lastShown = value;
      this.values[key].setText(format(value));
      const now = this.scene.time.now;
      if (now - this.lastTickAt >= TICK_THROTTLE_MS) {
        this.lastTickAt = now;
        this.options.onTick();
      }
    };
    apply(0);
    this.trackTween(
      this.scene.tweens.add({
        targets: proxy,
        value: target,
        duration: Math.max(1, durationMs),
        ease: 'Linear',
        onUpdate: () => apply(proxy.value),
        onComplete: () => {
          if (this.destroyed) {
            return;
          }
          this.values[key].setText(format(target));
          onComplete();
        },
      }),
    );
  }

  private createFace(x: number, y: number, happy: boolean): Phaser.GameObjects.Container {
    const container = this.scene.add.container(x, y).setVisible(false);
    const graphics = this.scene.add.graphics();

    graphics.fillStyle(0x000000, 0.32);
    graphics.fillCircle(1, 2.5, 16);
    graphics.fillStyle(0xffe6a8, 1);
    graphics.fillCircle(0, 0, 15.5);
    graphics.fillStyle(0xffffff, 0.35);
    graphics.fillEllipse(-5, -6, 10, 6);
    graphics.lineStyle(2, COLORS.brass, 0.95);
    graphics.strokeCircle(0, 0, 15.5);

    graphics.fillStyle(0x3b2110, 1);
    graphics.fillCircle(-5.2, -3, 1.8);
    graphics.fillCircle(5.2, -3, 1.8);
    graphics.fillStyle(0xe88b7c, 0.5);
    graphics.fillCircle(-9, 2.5, 2.2);
    graphics.fillCircle(9, 2.5, 2.2);

    graphics.lineStyle(2.2, 0x3b2110, 1);
    graphics.beginPath();
    if (happy) {
      graphics.arc(0, 2, 8, Math.PI * 0.2, Math.PI * 0.8);
    } else {
      graphics.arc(0, 10, 7.5, Math.PI * 1.18, Math.PI * 1.82);
    }
    graphics.strokePath();

    container.add(graphics);
    return container;
  }

  private showFace(immediate: boolean): void {
    if (this.faceShown) {
      return;
    }
    this.faceShown = true;
    this.face.setVisible(true);
    if (immediate) {
      this.face.setAlpha(1).setScale(1);
      return;
    }
    this.face.setAlpha(0).setScale(0.2);
    this.trackTween(
      this.scene.tweens.add({
        targets: this.face,
        alpha: 1,
        scaleX: 1,
        scaleY: 1,
        duration: 320,
        ease: 'Back.easeOut',
      }),
    );
    this.options.onFace(this.summary.perfectBonus !== 0);
  }

  private playSmileBeat(onComplete: () => void): void {
    this.showFace(false);
    this.trackTween(
      this.scene.tweens.add({
        targets: this.panel,
        scaleX: 1.035,
        scaleY: 1.035,
        duration: SMILE_BEAT_MS / 2,
        yoyo: true,
        ease: 'Quad.easeOut',
        onComplete: () => {
          if (!this.destroyed) {
            onComplete();
          }
        },
      }),
    );
  }

  private markReady(immediate: boolean): void {
    if (this.ready || this.destroyed) {
      return;
    }
    this.ready = true;
    this.prompt.setVisible(true);
    if (immediate) {
      this.prompt.setAlpha(1);
      this.startPromptPulse();
    } else {
      this.prompt.setAlpha(0);
      this.trackTween(
        this.scene.tweens.add({
          targets: this.prompt,
          alpha: 1,
          duration: 220,
          ease: 'Quad.easeOut',
          onComplete: () => this.startPromptPulse(),
        }),
      );
    }
    this.options.onReady();
  }

  private startPromptPulse(): void {
    if (this.destroyed || this.promptPulse) {
      return;
    }
    this.promptKey.setAlpha(1);
    this.promptPulse = this.scene.tweens.add({
      targets: this.promptKey,
      alpha: 0.25,
      duration: 500,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.trackTween(this.promptPulse);
  }

  private finishIntroInstant(): void {
    this.backdrop.setAlpha(0.62);
    this.panel.setAlpha(1);
    this.panel.setScale(1);
  }

  private trackTween(tween: Phaser.Tweens.Tween): void {
    this.tweens.push(tween);
  }

  private stopTweens(): void {
    for (const tween of this.tweens) {
      tween.stop();
      tween.remove();
    }
    this.tweens.length = 0;
  }
}
