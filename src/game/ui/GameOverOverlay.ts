import type Phaser from 'phaser';

import type { OriginalTexts } from '../assets/data';
import { STAGE } from '../config/constants';
import { COLORS, CSS, drawPanel, FONTS, hdTextStyle } from './theme';

const DROP_DURATION_MS = 680;

/**
 * Modern equivalent of the original `MCHasPerdidoCartel` game-over sign:
 * the panel drops in from above and bounces to rest, then the continue prompt fades in.
 */
export class GameOverOverlay {
  readonly container: Phaser.GameObjects.Container;

  private readonly scene: Phaser.Scene;
  private readonly panel: Phaser.GameObjects.Container;
  private readonly backdrop: Phaser.GameObjects.Rectangle;
  private readonly prompt: Phaser.GameObjects.Container;
  private readonly promptKey: Phaser.GameObjects.Text;
  private readonly tweens: Phaser.Tweens.Tween[] = [];
  private promptPulse?: Phaser.Tweens.Tween;
  private destroyed = false;

  constructor(
    scene: Phaser.Scene,
    texts: OriginalTexts,
    level: number,
    score: number,
    newBest = false,
    delayMs = 0,
  ) {
    this.scene = scene;
    const centerX = STAGE.width / 2;
    const centerY = STAGE.height / 2;
    this.container = scene.add.container(0, 0).setDepth(100);

    this.backdrop = scene.add
      .rectangle(centerX, centerY, STAGE.width, STAGE.height, 0x000000, 1)
      .setAlpha(0);
    this.container.add(this.backdrop);

    this.panel = scene.add.container(centerX, centerY - 350);
    this.container.add(this.panel);

    const panelWidth = 360;
    const panelHeight = 272;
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
      border: COLORS.bad,
      borderAlpha: 0.72,
      borderWidth: 2,
      shadowAlpha: 0.5,
    });
    panelGraphics.lineStyle(1, COLORS.bad, 0.35);
    panelGraphics.lineBetween(panelX + 46, panelY + 78, panelX + panelWidth - 46, panelY + 78);
    this.panel.add(panelGraphics);

    if (newBest) {
      const badge = scene.add.container(0, panelY);
      const badgeGraphics = scene.add.graphics();
      badgeGraphics.fillStyle(0x000000, 0.35);
      badgeGraphics.fillRoundedRect(-47, -8, 94, 20, 10);
      badgeGraphics.fillGradientStyle(0xffe6ae, 0xffe6ae, 0xdfa554, 0xdfa554, 1, 1, 1, 1);
      badgeGraphics.fillRoundedRect(-48, -10, 96, 20, 10);
      badgeGraphics.lineStyle(1.4, 0xfff0c8, 0.95);
      badgeGraphics.strokeRoundedRect(-48, -10, 96, 20, 10);
      badge.add(badgeGraphics);
      badge.add(
        scene.add
          .text(
            0,
            0,
            'NEW BEST!',
            hdTextStyle({
              fontFamily: FONTS.display,
              fontSize: '9px',
              color: '#21110a',
              letterSpacing: 1.2,
            }),
          )
          .setOrigin(0.5),
      );
      this.panel.add(badge);
    }

    this.panel.add(
      scene.add
        .text(
          0,
          panelY + 46,
          texts.game.HasPerdido,
          hdTextStyle({
            fontFamily: FONTS.display,
            fontSize: '36px',
            color: '#ffe1d6',
            stroke: CSS.inkDeep,
            strokeThickness: 6,
            shadow: { offsetX: 0, offsetY: 4, color: '#000000', blur: 10, fill: true },
          }),
        )
        .setOrigin(0.5),
    );

    const statWidth = 126;
    const statHeight = 68;
    const statY = panelY + 102;
    const stats: Array<{ label: string; value: string; x: number }> = [
      { label: texts.game.Level, value: String(level), x: -statWidth - 9 },
      { label: texts.game.Points, value: String(score), x: 9 },
    ];
    for (const stat of stats) {
      const card = scene.add.graphics();
      drawPanel(card, {
        x: stat.x,
        y: statY,
        width: statWidth,
        height: statHeight,
        radius: 12,
        fillTop: COLORS.surfaceLight,
        fillBottom: COLORS.ink,
        fillAlpha: 0.9,
        border: COLORS.brass,
        borderAlpha: 0.6,
        borderWidth: 1.2,
        shadowAlpha: 0.25,
      });
      this.panel.add(card);
      this.panel.add(
        scene.add
          .text(
            stat.x + statWidth / 2,
            statY + 20,
            stat.label,
            hdTextStyle({
              fontFamily: FONTS.ui,
              fontSize: '9px',
              fontStyle: 'bold',
              color: CSS.muted,
              letterSpacing: 1.5,
            }),
          )
          .setOrigin(0.5),
      );
      this.panel.add(
        scene.add
          .text(
            stat.x + statWidth / 2,
            statY + 44,
            stat.value,
            hdTextStyle({
              fontFamily: FONTS.display,
              fontSize: '22px',
              color: CSS.paper,
            }),
          )
          .setOrigin(0.5),
      );
    }

    const prompt = scene.add.container(0, panelY + panelHeight - 36).setVisible(false);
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

    this.startIntro(centerX, centerY, delayMs);
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    for (const tween of this.tweens) {
      tween.stop();
      tween.remove();
    }
    this.tweens.length = 0;
    this.container.destroy();
  }

  private startIntro(centerX: number, centerY: number, delayMs: number): void {
    this.panel.setAlpha(0);
    this.track(
      this.scene.tweens.add({
        targets: this.backdrop,
        alpha: 0.66,
        delay: delayMs,
        duration: 250,
        ease: 'Quad.easeOut',
      }),
    );
    this.track(
      this.scene.tweens.add({
        targets: this.panel,
        alpha: 1,
        delay: delayMs,
        duration: 180,
        ease: 'Quad.easeOut',
      }),
    );
    this.track(
      this.scene.tweens.add({
        targets: this.panel,
        y: centerY,
        delay: delayMs,
        duration: DROP_DURATION_MS,
        ease: 'Bounce.easeOut',
        onComplete: () => {
          if (this.destroyed) {
            return;
          }
          this.prompt.setVisible(true).setAlpha(0);
          this.track(
            this.scene.tweens.add({
              targets: this.prompt,
              alpha: 1,
              duration: 220,
              ease: 'Quad.easeOut',
              onComplete: () => this.startPromptPulse(),
            }),
          );
        },
      }),
    );
    // `centerX` is the panel's fixed x; kept explicit for clarity.
    this.panel.x = centerX;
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
    this.track(this.promptPulse);
  }

  private track(tween: Phaser.Tweens.Tween): void {
    this.tweens.push(tween);
  }
}
