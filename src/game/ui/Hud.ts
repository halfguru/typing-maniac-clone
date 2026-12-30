import type Phaser from 'phaser';

import type { OriginalTexts } from '../assets/data';
import {
  ORIGINAL_SPRITE_FRAMES,
  originalSpriteKey,
  type OriginalSpriteName,
} from '../assets/manifest';
import { GAME_CONFIG, STAGE, WORLD } from '../config/constants';
import { COLORS, CSS, drawPanel, FONTS } from './theme';

const TOWER_GOOD_FRAMES = 15;
const TOWER_BAD_FRAMES = 38;
const ARROW_FRAMES = 50;
const INDICATOR_FRAMES = 50;
const BLINK_INTERVAL_MS = 200;
const ARROW_COVER_COLOR = 0x323a34;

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

  private readonly levelText: Phaser.GameObjects.Text;
  private readonly scoreText: Phaser.GameObjects.Text;
  private readonly towerGood: Phaser.GameObjects.Image;
  private readonly towerBad: Phaser.GameObjects.Image;
  private readonly arrowGood: Phaser.GameObjects.Image;
  private readonly arrowBad: Phaser.GameObjects.Image;
  private readonly indicatorGood: Phaser.GameObjects.Image;
  private readonly indicatorBad: Phaser.GameObjects.Image;

  private readonly arrowGoodCover: Phaser.GameObjects.Rectangle;
  private readonly arrowBadCover: Phaser.GameObjects.Rectangle;
  private readonly arrowGoodText: Phaser.GameObjects.Text;
  private readonly arrowBadText: Phaser.GameObjects.Text;

  private arrowGoodBaseX: number;
  private arrowGoodBaseY: number;
  private arrowBadBaseX: number;
  private arrowBadBaseY: number;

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
    const cards = scene.add.graphics().setDepth(30);
    drawPanel(cards, {
      x: CARD_X,
      y: LEVEL_CARD_Y,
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
    drawPanel(cards, {
      x: CARD_X,
      y: SCORE_CARD_Y,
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
    cards.fillStyle(COLORS.amber, 0.95);
    cards.fillRoundedRect(CARD_X + 7, LEVEL_CARD_Y + 9, 3, CARD_HEIGHT - 18, 2);
    cards.fillStyle(COLORS.teal, 0.95);
    cards.fillRoundedRect(CARD_X + 7, SCORE_CARD_Y + 9, 3, CARD_HEIGHT - 18, 2);

    const labelStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: FONTS.ui,
      fontSize: '9px',
      fontStyle: 'bold',
      color: CSS.muted,
      letterSpacing: 1.4,
    };
    scene.add
      .text(CARD_X + 18, LEVEL_CARD_Y + 13, this.texts.game.Level, labelStyle)
      .setOrigin(0, 0.5)
      .setDepth(31);
    this.levelText = scene.add
      .text(CARD_X + 18, LEVEL_CARD_Y + 31, '1', {
        fontFamily: FONTS.display,
        fontSize: '19px',
        color: CSS.brassBright,
      })
      .setOrigin(0, 0.5)
      .setDepth(31);

    scene.add
      .text(CARD_X + 18, SCORE_CARD_Y + 13, this.texts.game.Points, labelStyle)
      .setOrigin(0, 0.5)
      .setDepth(31);
    this.scoreText = scene.add
      .text(CARD_X + 18, SCORE_CARD_Y + 31, '0', {
        fontFamily: FONTS.display,
        fontSize: '19px',
        color: CSS.paper,
      })
      .setOrigin(0, 0.5)
      .setDepth(31);

    // Good paper tower at world (267, 196).
    const towerGoodFrame = ORIGINAL_SPRITE_FRAMES['towerGood.1'];
    this.towerGood = scene.add
      .image(
        STAGE.holderX + 267 + towerGoodFrame.offsetX,
        STAGE.holderY + 196 + towerGoodFrame.offsetY,
        originalSpriteKey(numericSpriteKey('towerGood', 1)),
      )
      .setOrigin(0, 0)
      .setDepth(5);

    // Bad paper tower at world (-19, 185).
    const towerBadFrame = ORIGINAL_SPRITE_FRAMES['towerBad.1'];
    this.towerBad = scene.add
      .image(
        STAGE.holderX - 19 + towerBadFrame.offsetX,
        STAGE.holderY + 185 + towerBadFrame.offsetY,
        originalSpriteKey(numericSpriteKey('towerBad', 1)),
      )
      .setOrigin(0, 0)
      .setDepth(5);

    // Percent arrows and indicators at world (152, 186) / (152, 210).
    const arrowGoodFrame = ORIGINAL_SPRITE_FRAMES['arrowGood.1'];
    const arrowGoodX = STAGE.holderX + 152 + arrowGoodFrame.offsetX;
    const arrowGoodY = STAGE.holderY + 186 + arrowGoodFrame.offsetY;
    this.arrowGood = scene.add
      .image(arrowGoodX, arrowGoodY, originalSpriteKey(numericSpriteKey('arrowGood', 1)))
      .setOrigin(0, 0)
      .setDepth(6);

    const arrowBadFrame = ORIGINAL_SPRITE_FRAMES['arrowBad.1'];
    const arrowBadX = STAGE.holderX + 152 + arrowBadFrame.offsetX;
    const arrowBadY = STAGE.holderY + 186 + arrowBadFrame.offsetY;
    this.arrowBad = scene.add
      .image(arrowBadX, arrowBadY, originalSpriteKey(numericSpriteKey('arrowBad', 1)))
      .setOrigin(0, 0)
      .setDepth(6);

    const indicatorGoodFrame = ORIGINAL_SPRITE_FRAMES['indicatorGood.1'];
    this.indicatorGood = scene.add
      .image(
        STAGE.holderX + 152 + indicatorGoodFrame.offsetX,
        STAGE.holderY + 210 + indicatorGoodFrame.offsetY,
        originalSpriteKey(numericSpriteKey('indicatorGood', 1)),
      )
      .setOrigin(0, 0)
      .setDepth(6)
      .setAlpha(0);
    const indicatorBadFrame = ORIGINAL_SPRITE_FRAMES['indicatorBad.1'];
    this.indicatorBad = scene.add
      .image(
        STAGE.holderX + 152 + indicatorBadFrame.offsetX,
        STAGE.holderY + 210 + indicatorBadFrame.offsetY,
        originalSpriteKey(numericSpriteKey('indicatorBad', 1)),
      )
      .setOrigin(0, 0)
      .setDepth(6)
      .setAlpha(0);

    const arrowTextStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: FONTS.ui,
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#c8ff00',
    };
    this.arrowGoodCover = scene.add
      .rectangle(arrowGoodX + 26, arrowGoodY + 86, 36, 24, ARROW_COVER_COLOR)
      .setOrigin(0.5)
      .setDepth(7);
    this.arrowGoodText = scene.add
      .text(arrowGoodX + 26, arrowGoodY + 86, '%0', arrowTextStyle)
      .setOrigin(0.5)
      .setDepth(8);

    this.arrowBadCover = scene.add
      .rectangle(arrowBadX + 40, arrowBadY + 86, 36, 24, ARROW_COVER_COLOR)
      .setOrigin(0.5)
      .setDepth(7);
    this.arrowBadText = scene.add
      .text(arrowBadX + 40, arrowBadY + 86, '%0', { ...arrowTextStyle, color: '#ff3333' })
      .setOrigin(0.5)
      .setDepth(8);

    this.arrowGoodBaseX = arrowGoodX;
    this.arrowGoodBaseY = arrowGoodY;
    this.arrowBadBaseX = arrowBadX;
    this.arrowBadBaseY = arrowBadY;
    this.updateArrowPositions(1, 1);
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
      .text(0, -1, 'LIMIT', {
        fontFamily: FONTS.display,
        fontSize: '13px',
        color: CSS.brassBright,
        letterSpacing: 1.2,
      })
      .setOrigin(0.5);
    plaque.add([plate, label]);
    sign.add(plaque);
  }

  setLevel(level: number): void {
    this.levelText.setText(String(level));
  }

  setScore(score: number): void {
    this.scoreText.setText(String(score));
  }

  setProgress(goodCount: number, goodTarget: number, badCount: number, badTarget: number): void {
    this.goodRatio = goodTarget > 0 ? clamp(goodCount / goodTarget, 0, 1) : 0;
    this.badRatio = badTarget > 0 ? clamp(badCount / badTarget, 0, 1) : 0;

    this.towerGood.setTexture(
      originalSpriteKey(
        numericSpriteKey('towerGood', frameFromRatio(this.goodRatio, TOWER_GOOD_FRAMES)),
      ),
    );
    this.towerBad.setTexture(
      originalSpriteKey(
        numericSpriteKey('towerBad', frameFromRatio(this.badRatio, TOWER_BAD_FRAMES)),
      ),
    );

    const arrowGoodFrame = frameFromRatio(this.goodRatio, ARROW_FRAMES);
    const arrowBadFrame = frameFromRatio(this.badRatio, ARROW_FRAMES);
    this.arrowGood.setTexture(originalSpriteKey(numericSpriteKey('arrowGood', arrowGoodFrame)));
    this.arrowBad.setTexture(originalSpriteKey(numericSpriteKey('arrowBad', arrowBadFrame)));
    this.updateArrowPositions(arrowGoodFrame, arrowBadFrame);

    const indicatorGoodFrame = frameFromRatio(this.goodRatio, INDICATOR_FRAMES);
    const indicatorBadFrame = frameFromRatio(this.badRatio, INDICATOR_FRAMES);
    this.indicatorGood
      .setTexture(originalSpriteKey(numericSpriteKey('indicatorGood', indicatorGoodFrame)))
      .setAlpha(this.goodRatio > 0 ? 1 : 0);
    this.indicatorBad
      .setTexture(originalSpriteKey(numericSpriteKey('indicatorBad', indicatorBadFrame)))
      .setAlpha(this.badRatio > 0 ? 1 : 0);

    const goodPercent = Math.round(this.goodRatio * 100);
    const badPercent = Math.round(this.badRatio * 100);
    this.arrowGoodText.setText(`%${goodPercent}`);
    this.arrowBadText.setText(`%${badPercent}`);

    this.setGoodBlinking(this.goodRatio * 100 >= GAME_CONFIG.greenTintThresholdPercent);
    this.setBadBlinking(this.badRatio * 100 >= GAME_CONFIG.redTintThresholdPercent);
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

  private updateArrowPositions(goodFrame: number, badFrame: number): void {
    const goodTop = 142.5 * (1 - (goodFrame - 1) / (ARROW_FRAMES - 1));
    const badTop = 142.5 * (1 - (badFrame - 1) / (ARROW_FRAMES - 1));
    const goodY = this.arrowGoodBaseY + goodTop + 15.5;
    const badY = this.arrowBadBaseY + badTop + 15.5;
    this.arrowGoodCover.setPosition(this.arrowGoodBaseX + 26, goodY);
    this.arrowGoodText.setPosition(this.arrowGoodBaseX + 26, goodY);
    this.arrowBadCover.setPosition(this.arrowBadBaseX + 40, badY);
    this.arrowBadText.setPosition(this.arrowBadBaseX + 40, badY);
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
