import type Phaser from 'phaser';

import type { OriginalTexts } from '../assets/data';
import {
  ORIGINAL_SPRITE_DISPLAY_SCALE,
  ORIGINAL_SPRITE_FRAMES,
  type OriginalSpriteName,
  originalSpriteTexture,
} from '../assets/manifest';
import { GAME_CONFIG, STAGE, WORLD } from '../config/constants';
import { isHighContrast, isReducedMotion } from '../core/displaySettings';
import { COLORS, CSS, drawPanel, FONTS, hdTextStyle } from './theme';

const TOWER_GOOD_FRAMES = 15;
const TOWER_BAD_FRAMES = 38;
const INDICATOR_FRAMES = 50;
const BLINK_INTERVAL_MS = 200;
const BADGE_BOTTOM_Y = 462;
const BADGE_TRAVEL = 142.5;
const BADGE_WIDTH = 68;
const BADGE_HEIGHT = 28;
const BADGE_GAP = 8;

const CARD_X = 512;
const CARD_WIDTH = 96;
const CARD_HEIGHT = 46;
const LEVEL_CARD_Y = 46;
const SCORE_CARD_Y = 98;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function frameFromRatio(ratio: number, totalFrames: number): number {
  const clamped = clamp(ratio, 0, 1);
  return clamp(1 + Math.round(clamped * (totalFrames - 1)), 1, totalFrames);
}

function numericSpriteKey(prefix: string, frame: number): OriginalSpriteName {
  return `${prefix}.${frame}` as OriginalSpriteName;
}

export interface HudCallbacks {
  onBadAlarmChange(active: boolean): void;
}

/**
 * Gameplay HUD with a modern HD sidebar plus the original progress towers,
 * percent arrows, and vertical indicators (kept for faithful feedback).
 */
export class OriginalHud {
  private readonly scene: Phaser.Scene;
  private readonly texts: OriginalTexts;
  private readonly callbacks: HudCallbacks;

  private readonly levelCard: Phaser.GameObjects.Container;
  private readonly scoreCard: Phaser.GameObjects.Container;
  private readonly levelCardBaseX: number;
  private readonly scoreCardBaseX: number;
  private readonly levelText: Phaser.GameObjects.Text;
  private readonly scoreText: Phaser.GameObjects.Text;
  private readonly towerGood: Phaser.GameObjects.Image;
  private readonly towerBad: Phaser.GameObjects.Image;
  private readonly indicatorGood: Phaser.GameObjects.Image;
  private readonly indicatorBad: Phaser.GameObjects.Image;

  private readonly goodBadge: Phaser.GameObjects.Container;
  private readonly badBadge: Phaser.GameObjects.Container;
  private readonly goodBadgeGraphics: Phaser.GameObjects.Graphics;
  private readonly badBadgeGraphics: Phaser.GameObjects.Graphics;
  private readonly arrowGoodText: Phaser.GameObjects.Text;
  private readonly arrowBadText: Phaser.GameObjects.Text;

  private displayedScore = 0;
  private scoreTween?: Phaser.Tweens.Tween;
  private progressTween?: Phaser.Tweens.Tween;
  private progressTargetGood = 0;
  private progressTargetBad = 0;
  private levelWiggleTween?: Phaser.Tweens.Tween;
  private scoreWiggleTween?: Phaser.Tweens.Tween;
  private goodRatio = 0;
  private badRatio = 0;
  private goodBlinking = false;
  private badBlinking = false;
  private blinkAccumulatorMs = 0;
  private blinkOn = false;

  constructor(scene: Phaser.Scene, texts: OriginalTexts, callbacks: HudCallbacks) {
    this.scene = scene;
    this.texts = texts;
    this.callbacks = callbacks;

    this.drawLimitSign();

    // Modern level/score cards in the right rail.
    const levelCard = this.createStatCard(
      LEVEL_CARD_Y,
      this.texts.game.Level,
      '1',
      COLORS.amber,
      CSS.brassBright,
    );
    this.levelCard = levelCard.container;
    this.levelCardBaseX = levelCard.container.x;
    this.levelText = levelCard.valueText;
    const scoreCard = this.createStatCard(
      SCORE_CARD_Y,
      this.texts.game.Points,
      '0',
      COLORS.teal,
      CSS.paper,
    );
    this.scoreCard = scoreCard.container;
    this.scoreCardBaseX = scoreCard.container.x;
    this.scoreText = scoreCard.valueText;

    // Good paper tower at world (267, 196).
    const towerGoodFrame = ORIGINAL_SPRITE_FRAMES['towerGood.1'];
    const towerGoodTexture = originalSpriteTexture('towerGood.1');
    this.towerGood = scene.add
      .image(
        STAGE.holderX + 267 + towerGoodFrame.offsetX,
        STAGE.holderY + 196 + towerGoodFrame.offsetY,
        towerGoodTexture.key,
        towerGoodTexture.frame,
      )
      .setOrigin(0, 0)
      .setScale(ORIGINAL_SPRITE_DISPLAY_SCALE)
      .setDepth(5);

    // Bad paper tower at world (-19, 185).
    const towerBadFrame = ORIGINAL_SPRITE_FRAMES['towerBad.1'];
    const towerBadTexture = originalSpriteTexture('towerBad.1');
    this.towerBad = scene.add
      .image(
        STAGE.holderX - 19 + towerBadFrame.offsetX,
        STAGE.holderY + 185 + towerBadFrame.offsetY,
        towerBadTexture.key,
        towerBadTexture.frame,
      )
      .setOrigin(0, 0)
      .setScale(ORIGINAL_SPRITE_DISPLAY_SCALE)
      .setDepth(5);

    // Modern percentage badges flanking the LIMIT sign post.
    const postX = STAGE.holderX + WORLD.limitSignX;
    const goodBadge = this.createPercentBadge(
      postX + BADGE_GAP + BADGE_WIDTH / 2,
      BADGE_BOTTOM_Y,
      'good',
    );
    this.goodBadge = goodBadge.container;
    this.goodBadgeGraphics = goodBadge.graphics;
    this.arrowGoodText = goodBadge.text;
    const badBadge = this.createPercentBadge(
      postX - BADGE_GAP - BADGE_WIDTH / 2,
      BADGE_BOTTOM_Y,
      'bad',
    );
    this.badBadge = badBadge.container;
    this.badBadgeGraphics = badBadge.graphics;
    this.arrowBadText = badBadge.text;

    const indicatorGoodFrame = ORIGINAL_SPRITE_FRAMES['indicatorGood.1'];
    const indicatorGoodTexture = originalSpriteTexture('indicatorGood.1');
    this.indicatorGood = scene.add
      .image(
        STAGE.holderX + 152 + indicatorGoodFrame.offsetX,
        STAGE.holderY + 210 + indicatorGoodFrame.offsetY,
        indicatorGoodTexture.key,
        indicatorGoodTexture.frame,
      )
      .setOrigin(0, 0)
      .setScale(ORIGINAL_SPRITE_DISPLAY_SCALE)
      .setDepth(6)
      .setAlpha(0);
    const indicatorBadFrame = ORIGINAL_SPRITE_FRAMES['indicatorBad.1'];
    const indicatorBadTexture = originalSpriteTexture('indicatorBad.1');
    this.indicatorBad = scene.add
      .image(
        STAGE.holderX + 152 + indicatorBadFrame.offsetX,
        STAGE.holderY + 210 + indicatorBadFrame.offsetY,
        indicatorBadTexture.key,
        indicatorBadTexture.frame,
      )
      .setOrigin(0, 0)
      .setScale(ORIGINAL_SPRITE_DISPLAY_SCALE)
      .setDepth(6)
      .setAlpha(0);

    this.updatePercentBadges();
  }

  private createStatCard(
    y: number,
    label: string,
    initialValue: string,
    accent: number,
    valueColor: string,
  ): { container: Phaser.GameObjects.Container; valueText: Phaser.GameObjects.Text } {
    const centerX = CARD_X + CARD_WIDTH / 2;
    const centerY = y + CARD_HEIGHT / 2;
    const container = this.scene.add.container(centerX, centerY).setDepth(30);
    const graphics = this.scene.add.graphics();
    drawPanel(graphics, {
      x: -CARD_WIDTH / 2,
      y: -CARD_HEIGHT / 2,
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
      radius: 10,
      fillTop: COLORS.surfaceLight,
      fillBottom: COLORS.surfaceDeep,
      fillAlpha: 0.94,
      border: COLORS.brass,
      borderAlpha: 0.9,
      borderWidth: 1.4,
    });
    graphics.fillStyle(accent, 0.95);
    graphics.fillRoundedRect(-CARD_WIDTH / 2 + 7, -CARD_HEIGHT / 2 + 9, 3, CARD_HEIGHT - 18, 2);

    const labelText = this.scene.add
      .text(
        -CARD_WIDTH / 2 + 18,
        -CARD_HEIGHT / 2 + 13,
        label,
        hdTextStyle({
          fontFamily: FONTS.ui,
          fontSize: '9px',
          fontStyle: 'bold',
          color: CSS.muted,
          letterSpacing: 1.4,
        }),
      )
      .setOrigin(0, 0.5);
    const valueText = this.scene.add
      .text(
        -CARD_WIDTH / 2 + 18,
        -CARD_HEIGHT / 2 + 31,
        initialValue,
        hdTextStyle({
          fontFamily: FONTS.display,
          fontSize: '19px',
          color: valueColor,
        }),
      )
      .setOrigin(0, 0.5);
    container.add([graphics, labelText, valueText]);
    return { container, valueText };
  }

  private createPercentBadge(
    x: number,
    y: number,
    kind: 'good' | 'bad',
  ): {
    container: Phaser.GameObjects.Container;
    text: Phaser.GameObjects.Text;
    graphics: Phaser.GameObjects.Graphics;
  } {
    const container = this.scene.add.container(x, y).setDepth(8);
    const graphics = this.scene.add.graphics();
    this.drawPercentBadge(graphics, kind);

    const text = this.scene.add
      .text(
        0,
        0,
        '%0',
        hdTextStyle({
          fontFamily: FONTS.display,
          fontSize: '12px',
          color: this.percentBadgeTextColor(kind),
          letterSpacing: 0.4,
        }),
      )
      .setOrigin(0.5);
    container.add([graphics, text]);
    return { container, text, graphics };
  }

  private drawPercentBadge(graphics: Phaser.GameObjects.Graphics, kind: 'good' | 'bad'): void {
    const highContrast = isHighContrast();
    const accent =
      kind === 'good'
        ? highContrast
          ? 0x00ff66
          : COLORS.good
        : highContrast
          ? 0xff3333
          : COLORS.bad;
    const fillTop = highContrast ? 0x000000 : kind === 'good' ? 0x17382b : 0x3a1d1b;
    const fillBottom = highContrast ? 0x000000 : kind === 'good' ? 0x0a1b15 : 0x1d0c0b;

    graphics.clear();
    graphics.lineStyle(6, accent, highContrast ? 0.25 : 0.14);
    graphics.strokeRoundedRect(
      -BADGE_WIDTH / 2 - 2,
      -BADGE_HEIGHT / 2 - 2,
      BADGE_WIDTH + 4,
      BADGE_HEIGHT + 4,
      9,
    );
    drawPanel(graphics, {
      x: -BADGE_WIDTH / 2,
      y: -BADGE_HEIGHT / 2,
      width: BADGE_WIDTH,
      height: BADGE_HEIGHT,
      radius: 8,
      fillTop,
      fillBottom,
      fillAlpha: highContrast ? 1 : 0.96,
      border: accent,
      borderAlpha: highContrast ? 1 : 0.88,
      borderWidth: highContrast ? 2.4 : 1.4,
      shadowAlpha: highContrast ? 0 : 0.35,
      highlight: !highContrast,
    });
    // Accent strip on the side facing the LIMIT post.
    graphics.fillStyle(accent, highContrast ? 1 : 0.9);
    const stripX = kind === 'good' ? -BADGE_WIDTH / 2 + 4 : BADGE_WIDTH / 2 - 6.5;
    graphics.fillRoundedRect(stripX, -BADGE_HEIGHT / 2 + 6, 2.5, BADGE_HEIGHT - 12, 1.25);
  }

  private percentBadgeTextColor(kind: 'good' | 'bad'): string {
    if (isHighContrast()) {
      return '#ffffff';
    }
    return kind === 'good' ? '#dcff8c' : '#ff9d90';
  }

  /** Re-applies the current high-contrast palette to existing LIMIT badges. */
  refreshTheme(): void {
    this.drawPercentBadge(this.goodBadgeGraphics, 'good');
    this.drawPercentBadge(this.badBadgeGraphics, 'bad');
    this.arrowGoodText.setColor(this.percentBadgeTextColor('good'));
    this.arrowBadText.setColor(this.percentBadgeTextColor('bad'));
  }

  private drawLimitSign(): void {
    const sign = this.scene.add
      .container(STAGE.holderX + WORLD.limitSignX, STAGE.holderY)
      .setDepth(4);

    const post = this.scene.add.graphics();
    // Soft icy glow behind the post.
    post.lineStyle(10, COLORS.teal, 0.1);
    post.lineBetween(0, 40, 0, 184);
    post.lineStyle(4, COLORS.teal, 0.24);
    post.lineBetween(0, 40, 0, 184);
    // Post body + highlight + outline.
    post.fillStyle(0x0c2229, 0.96);
    post.fillRoundedRect(-3.2, 38, 6.4, 146, 3);
    post.fillStyle(COLORS.teal, 0.35);
    post.fillRoundedRect(-3.2, 38, 1.8, 146, 1);
    post.lineStyle(1, COLORS.inkDeep, 0.9);
    post.strokeRoundedRect(-3.2, 38, 6.4, 146, 3);
    // Base cap.
    post.fillStyle(0x142d35, 0.96);
    post.fillEllipse(0, 185, 26, 7);
    post.lineStyle(1, COLORS.teal, 0.3);
    post.strokeEllipse(0, 185, 26, 7);
    sign.add(post);

    const plaque = this.scene.add.container(0, 19).setRotation(-0.045);
    const plate = this.scene.add.graphics();
    plate.lineStyle(7, COLORS.teal, 0.14);
    plate.strokeRoundedRect(-38, -16, 76, 30, 7);
    drawPanel(plate, {
      x: -37,
      y: -15,
      width: 74,
      height: 28,
      radius: 7,
      fillTop: 0x1a3943,
      fillBottom: 0x08171d,
      fillAlpha: 0.97,
      border: COLORS.brass,
      borderAlpha: 0.95,
      borderWidth: 1.5,
      shadowAlpha: 0.35,
    });
    plate.fillStyle(COLORS.brassBright, 0.85);
    plate.fillCircle(-31, -1, 1.4);
    plate.fillCircle(31, -1, 1.4);
    const label = this.scene.add
      .text(
        0,
        -1,
        'LIMIT',
        hdTextStyle({
          fontFamily: FONTS.display,
          fontSize: '13px',
          color: CSS.brassBright,
          letterSpacing: 1.2,
        }),
      )
      .setOrigin(0.5);
    plaque.add([plate, label]);
    sign.add(plaque);
  }

  setLevel(level: number): void {
    this.levelText.setText(String(level));
  }

  /** Updates the level number and plays the original-style label wiggle. */
  announceLevel(level: number): void {
    this.setLevel(level);
    this.wiggleCard(this.levelCard, this.levelCardBaseX, 'level');
  }

  setScore(score: number): void {
    this.stopScoreTween();
    this.displayedScore = score;
    this.scoreText.setText(String(score));
  }

  /** Counts the score up over the original 10-frame duration, then wiggles the card. */
  animateScoreTo(score: number, durationMs = 334): void {
    this.stopScoreTween();
    if (this.displayedScore === score) {
      return;
    }
    if (isReducedMotion()) {
      this.displayedScore = score;
      this.scoreText.setText(String(score));
      return;
    }
    const proxy = { value: this.displayedScore };
    this.scoreTween = this.scene.tweens.add({
      targets: proxy,
      value: score,
      duration: Math.max(1, durationMs),
      ease: 'Linear',
      onUpdate: () => {
        const value = Math.trunc(proxy.value);
        if (value !== this.displayedScore) {
          this.displayedScore = value;
          this.scoreText.setText(String(value));
        }
      },
      onComplete: () => {
        this.scoreTween = undefined;
        this.displayedScore = score;
        this.scoreText.setText(String(score));
        this.wiggleCard(this.scoreCard, this.scoreCardBaseX, 'score');
      },
    });
  }

  setProgress(goodCount: number, goodTarget: number, badCount: number, badTarget: number): void {
    const goodRatio = goodTarget > 0 ? clamp(goodCount / goodTarget, 0, 1) : 0;
    const badRatio = badTarget > 0 ? clamp(badCount / badTarget, 0, 1) : 0;
    this.animateRatiosTo(goodRatio, badRatio);
  }

  /**
   * Original next-level transition: towers, indicators, and percentage badges
   * retract to zero over 800ms (paired with the "baja fila libros" sound).
   */
  resetProgressAnimated(durationMs = 800): void {
    this.animateRatiosTo(0, 0, durationMs);
  }

  private animateRatiosTo(goodRatio: number, badRatio: number, forcedDurationMs?: number): void {
    if (
      this.progressTween &&
      Math.abs(goodRatio - this.progressTargetGood) < 1e-4 &&
      Math.abs(badRatio - this.progressTargetBad) < 1e-4
    ) {
      return;
    }
    const decreasing = goodRatio < this.goodRatio - 1e-4 || badRatio < this.badRatio - 1e-4;
    this.stopProgressTween();
    this.progressTargetGood = goodRatio;
    this.progressTargetBad = badRatio;
    const durationMs = forcedDurationMs ?? (decreasing ? 800 : 250);
    const updateBlink = !decreasing;
    if (decreasing) {
      this.stopBlinking();
    }
    if (isReducedMotion()) {
      this.applyRatios(goodRatio, badRatio, updateBlink);
      return;
    }

    const fromGood = this.goodRatio;
    const fromBad = this.badRatio;
    if (Math.abs(goodRatio - fromGood) < 1e-4 && Math.abs(badRatio - fromBad) < 1e-4) {
      this.applyRatios(goodRatio, badRatio, updateBlink);
      return;
    }

    const proxy = { t: 0 };
    this.progressTween = this.scene.tweens.add({
      targets: proxy,
      t: 1,
      duration: Math.max(1, durationMs),
      ease: 'Linear',
      onUpdate: () => {
        this.applyRatios(
          fromGood + (goodRatio - fromGood) * proxy.t,
          fromBad + (badRatio - fromBad) * proxy.t,
          updateBlink,
        );
      },
      onComplete: () => {
        this.progressTween = undefined;
        this.applyRatios(goodRatio, badRatio, updateBlink);
        if (decreasing) {
          this.stopBlinking();
        }
      },
    });
  }

  private applyRatios(goodRatio: number, badRatio: number, updateBlink: boolean): void {
    this.goodRatio = clamp(goodRatio, 0, 1);
    this.badRatio = clamp(badRatio, 0, 1);

    const towerGoodTexture = originalSpriteTexture(
      numericSpriteKey('towerGood', frameFromRatio(this.goodRatio, TOWER_GOOD_FRAMES)),
    );
    this.towerGood.setTexture(towerGoodTexture.key, towerGoodTexture.frame);
    const towerBadTexture = originalSpriteTexture(
      numericSpriteKey('towerBad', frameFromRatio(this.badRatio, TOWER_BAD_FRAMES)),
    );
    this.towerBad.setTexture(towerBadTexture.key, towerBadTexture.frame);

    const indicatorGoodFrame = frameFromRatio(this.goodRatio, INDICATOR_FRAMES);
    const indicatorBadFrame = frameFromRatio(this.badRatio, INDICATOR_FRAMES);
    const goodIndicatorTexture = originalSpriteTexture(
      numericSpriteKey('indicatorGood', indicatorGoodFrame),
    );
    this.indicatorGood
      .setTexture(goodIndicatorTexture.key, goodIndicatorTexture.frame)
      .setAlpha(this.goodRatio > 0 ? 1 : 0);
    const badIndicatorTexture = originalSpriteTexture(
      numericSpriteKey('indicatorBad', indicatorBadFrame),
    );
    this.indicatorBad
      .setTexture(badIndicatorTexture.key, badIndicatorTexture.frame)
      .setAlpha(this.badRatio > 0 ? 1 : 0);

    this.updatePercentBadges();

    if (updateBlink) {
      this.setGoodBlinking(this.goodRatio * 100 >= GAME_CONFIG.greenTintThresholdPercent);
      this.setBadBlinking(this.badRatio * 100 >= GAME_CONFIG.redTintThresholdPercent);
    }
  }

  private stopScoreTween(): void {
    if (this.scoreTween) {
      this.scoreTween.stop();
      this.scoreTween.remove();
      this.scoreTween = undefined;
    }
  }

  private stopProgressTween(): void {
    if (this.progressTween) {
      this.progressTween.stop();
      this.progressTween.remove();
      this.progressTween = undefined;
    }
  }

  private wiggleCard(
    container: Phaser.GameObjects.Container,
    baseX: number,
    which: 'level' | 'score',
  ): void {
    const previous = which === 'level' ? this.levelWiggleTween : this.scoreWiggleTween;
    if (previous) {
      previous.stop();
      previous.remove();
    }
    container.x = baseX;
    if (isReducedMotion()) {
      return;
    }
    const proxy = { t: 0 };
    const tween = this.scene.tweens.add({
      targets: proxy,
      t: 1,
      duration: 320,
      ease: 'Linear',
      onUpdate: () => {
        const damp = 1 - proxy.t;
        container.x = baseX - Math.sin(proxy.t * Math.PI * 4) * 4 * damp;
      },
      onComplete: () => {
        container.x = baseX;
      },
    });
    if (which === 'level') {
      this.levelWiggleTween = tween;
    } else {
      this.scoreWiggleTween = tween;
    }
  }

  update(deltaMs: number): void {
    if (!this.goodBlinking && !this.badBlinking) {
      return;
    }
    this.blinkAccumulatorMs += deltaMs;
    while (this.blinkAccumulatorMs >= BLINK_INTERVAL_MS) {
      this.blinkAccumulatorMs -= BLINK_INTERVAL_MS;
      this.blinkOn = !this.blinkOn;
      this.applyBlinkTint();
    }
  }

  /** Stop tower blinking/tints immediately (level complete, game over). */
  stopBlinking(): void {
    this.blinkAccumulatorMs = 0;
    this.blinkOn = false;
    this.setGoodBlinking(false);
    this.setBadBlinking(false);
  }

  private updatePercentBadges(): void {
    const goodPercent = Math.round(this.goodRatio * 100);
    const badPercent = Math.round(this.badRatio * 100);
    this.arrowGoodText.setText(`%${goodPercent}`);
    this.arrowBadText.setText(`%${badPercent}`);
    this.goodBadge.setY(BADGE_BOTTOM_Y - BADGE_TRAVEL * this.goodRatio);
    this.badBadge.setY(BADGE_BOTTOM_Y - BADGE_TRAVEL * this.badRatio);
  }

  private setGoodBlinking(active: boolean): void {
    if (this.goodBlinking === active) {
      return;
    }
    this.goodBlinking = active;
    if (!active) {
      this.towerGood.clearTint();
    } else {
      this.blinkAccumulatorMs = 0;
      this.blinkOn = false;
      this.applyBlinkTint();
    }
  }

  private setBadBlinking(active: boolean): void {
    if (this.badBlinking === active) {
      return;
    }
    this.badBlinking = active;
    if (!active) {
      this.towerBad.clearTint();
    } else {
      this.blinkAccumulatorMs = 0;
      this.blinkOn = false;
      this.applyBlinkTint();
    }
    this.callbacks.onBadAlarmChange(active);
  }

  private applyBlinkTint(): void {
    if (this.goodBlinking) {
      if (this.blinkOn) {
        this.towerGood.setTint(0x9cff6a);
      } else {
        this.towerGood.clearTint();
      }
    } else {
      this.towerGood.clearTint();
    }

    if (this.badBlinking) {
      if (this.blinkOn) {
        this.towerBad.setTint(0xff6666);
      } else {
        this.towerBad.clearTint();
      }
    } else {
      this.towerBad.clearTint();
    }
  }

  get levelLabel(): string {
    return this.texts.game.Level;
  }
}
