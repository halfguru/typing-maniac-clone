import type Phaser from 'phaser';

import {
  CHARACTER_POSE_DISPLAY_SCALE,
  type CharacterPoseName,
  characterPoseTexture,
  HANDS_DISPLAY_SCALE,
  type HandSide,
  handsTexture,
} from '../assets/manifest';
import { STAGE, WORLD } from '../config/constants';
import { isReducedMotion } from '../core/displaySettings';
import { COLORS, FONTS, hdTextStyle } from './theme';

const TYPEWRITER_KEY_CENTER_X = STAGE.holderX + WORLD.activeWordX - 0.5;
const TYPEWRITER_KEY_BASE_Y = STAGE.holderY + WORLD.activeWordY - 1.3;
const TYPEWRITER_KEY_RAISED_Y = TYPEWRITER_KEY_BASE_Y - 7;
const TYPEWRITER_KEY_SPACING = 27;
const TYPEWRITER_KEY_SIZE = 24;
const ACTIVE_LETTER_COLOR = '#fff2d4';

// Logical placement of the 235x198 character frame in stage coordinates.
const CHARACTER_ANCHOR_X = -119.14;
const CHARACTER_ANCHOR_Y = -77;
const BLINK_INTERVAL_MS = 3400;
const BLINK_DURATION_MS = 150;
const LOSS_BEND_DURATION_MS = 1000;
const LOSS_THROW_DURATION_MS = 1600;

// Hands sit over the typewriter keys (2x30x32 logical frames centered on the typewriter).
const HAND_FRAME_WIDTH = 30;
const HAND_TOP_Y = STAGE.holderY + 128;
const TYPEWRITER_CENTER_X = STAGE.holderX + WORLD.typewriterX + 2;
const HAND_LEFT_X = TYPEWRITER_CENTER_X - HAND_FRAME_WIDTH - 2;
const HAND_RIGHT_X = TYPEWRITER_CENTER_X + 2;
const LEFT_HAND_KEYS = new Set('QWERTASDFGZXCVB');
const HAND_TAP_DISTANCE = 2.5;
const HAND_TAP_MS = 55;

export type CharacterAnimationState = 'normal' | 'relaxed' | 'angry' | 'celebrate';

const CHARACTER_POSE_BY_STATE: Record<CharacterAnimationState, CharacterPoseName> = {
  normal: 'neutral',
  relaxed: 'relaxed',
  angry: 'angry',
  celebrate: 'celebrate',
};

interface MotionConfig {
  readonly x?: number;
  readonly y?: number;
  readonly duration: number;
  readonly yoyo?: boolean;
  readonly repeat?: number;
  readonly ease: string;
}

/**
 * Phaser view for the character poses, active-word keycaps/letters, and
 * code-driven motion/blink/loss animations. Keeps GameScene focused on flow.
 */
export class CharacterView {
  private readonly scene: Phaser.Scene;
  private readonly character: Phaser.GameObjects.Image;
  private readonly characterBaseX: number;
  private readonly characterBaseY: number;
  private readonly leftHand: Phaser.GameObjects.Image;
  private readonly rightHand: Phaser.GameObjects.Image;
  private readonly handSleeves: Phaser.GameObjects.Graphics;
  private readonly activeKeys: Phaser.GameObjects.Graphics;
  private readonly activeLetters: Phaser.GameObjects.Text[] = [];

  private characterState: CharacterAnimationState | null = null;
  private currentPose: CharacterPoseName = 'neutral';
  private motionTween?: Phaser.Tweens.Tween;
  private leftHandTween?: Phaser.Tweens.Tween;
  private rightHandTween?: Phaser.Tweens.Tween;
  private blinkTimer?: Phaser.Time.TimerEvent;
  private flashTimer?: Phaser.Time.TimerEvent;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    const poseTexture = characterPoseTexture('neutral');
    this.character = scene.add
      .image(
        STAGE.holderX + WORLD.playerX + CHARACTER_ANCHOR_X,
        STAGE.holderY + WORLD.playerY + CHARACTER_ANCHOR_Y,
        poseTexture.key,
        poseTexture.frame,
      )
      .setOrigin(0, 0)
      .setScale(CHARACTER_POSE_DISPLAY_SCALE)
      .setDepth(1);
    this.characterBaseX = this.character.x;
    this.characterBaseY = this.character.y;

    const leftHandTexture = handsTexture('left');
    this.leftHand = scene.add
      .image(HAND_LEFT_X, HAND_TOP_Y, leftHandTexture.key, leftHandTexture.frame)
      .setOrigin(0, 0)
      .setScale(HANDS_DISPLAY_SCALE)
      .setDepth(3);
    const rightHandTexture = handsTexture('right');
    this.rightHand = scene.add
      .image(HAND_RIGHT_X, HAND_TOP_Y, rightHandTexture.key, rightHandTexture.frame)
      .setOrigin(0, 0)
      .setScale(HANDS_DISPLAY_SCALE)
      .setDepth(3);

    // Short teal cardigan sleeves bridge the character's sides to the cuffs
    // behind the typewriter so the hands read as connected to the character.
    this.handSleeves = scene.add.graphics().setDepth(1.5);
    this.drawSleeve(256, 387, 282, 392);
    this.drawSleeve(364, 387, 344, 392);

    this.activeKeys = scene.add.graphics().setDepth(20);
    for (let index = 0; index < 13; index += 1) {
      this.activeLetters.push(
        scene.add
          .text(
            0,
            0,
            '',
            hdTextStyle({
              fontFamily: FONTS.ui,
              fontSize: '14px',
              fontStyle: 'bold',
              color: ACTIVE_LETTER_COLOR,
            }),
          )
          .setOrigin(0.5)
          .setDepth(21)
          .setVisible(false),
      );
    }

    this.setState('normal');
  }

  setState(state: CharacterAnimationState): void {
    if (this.characterState === state) {
      return;
    }
    this.characterState = state;
    this.stopMotion();
    this.stopBlink();
    this.setPose(CHARACTER_POSE_BY_STATE[state]);
    this.setHandsVisible(state !== 'celebrate');

    if (isReducedMotion()) {
      return;
    }
    switch (state) {
      case 'normal':
        this.startMotion({
          y: this.characterBaseY - 1.5,
          duration: 1200,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.scheduleBlink();
        break;
      case 'relaxed':
        this.startMotion({
          y: this.characterBaseY - 1,
          duration: 1800,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        break;
      case 'angry':
        this.startMotion({
          x: this.characterBaseX + 1.5,
          duration: 70,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        break;
      case 'celebrate':
        this.startMotion({
          y: this.characterBaseY - 9,
          duration: 300,
          yoyo: true,
          repeat: -1,
          ease: 'Quad.easeOut',
        });
        break;
    }
  }

  updateMood(relaxed: boolean, close: boolean): void {
    if (relaxed) {
      this.setState('relaxed');
      return;
    }
    this.setState(close ? 'angry' : 'normal');
  }

  /** Dips the hand that would type this letter; HALF the keyboard per hand. */
  tapLetter(letter: string): void {
    const upper = letter.toUpperCase();
    this.tapHand(LEFT_HAND_KEYS.has(upper) ? 'left' : 'right');
  }

  tapSubmit(): void {
    this.tapHand('left');
    this.tapHand('right');
  }

  tapDelete(): void {
    this.tapHand('right');
  }

  updateActiveDisplay(letters: readonly string[]): void {
    const count = Math.min(letters.length, 13);
    this.activeKeys.clear();
    for (let index = 0; index < count; index += 1) {
      const centerX = TYPEWRITER_KEY_CENTER_X + (index - (count - 1) / 2) * TYPEWRITER_KEY_SPACING;
      const raised = index === count - 1;
      this.drawActiveKey(centerX, raised ? TYPEWRITER_KEY_RAISED_Y : TYPEWRITER_KEY_BASE_Y, raised);
    }

    for (const [index, letter] of this.activeLetters.entries()) {
      if (index >= count) {
        letter.setVisible(false);
        continue;
      }
      const centerX = TYPEWRITER_KEY_CENTER_X + (index - (count - 1) / 2) * TYPEWRITER_KEY_SPACING;
      const centerY = index === count - 1 ? TYPEWRITER_KEY_RAISED_Y : TYPEWRITER_KEY_BASE_Y;
      letter
        .setText(letters[index] ?? '')
        .setPosition(centerX, centerY)
        .setColor(ACTIVE_LETTER_COLOR)
        .setVisible(true);
    }
  }

  flashActiveError(): void {
    for (const letter of this.activeLetters) {
      letter.setColor('#ff6b5a');
    }
    this.flashTimer?.remove(false);
    this.flashTimer = this.scene.time.delayedCall(170, () => {
      this.flashTimer = undefined;
      for (const letter of this.activeLetters) {
        letter.setColor(ACTIVE_LETTER_COLOR);
      }
    });
  }

  /**
   * Plays a loss pose with simple motion and returns its duration in ms.
   * Variant 0 = bend-down/sad pose; variant 1 = paper-throw pose.
   */
  playLossAnimation(variant: number, onSound: (cue: string) => void): number {
    this.characterState = null;
    this.stopMotion();
    this.stopBlink();
    this.setHandsVisible(false);
    this.setPose('neutral');
    if (variant === 0) {
      this.setPose('loseBend');
      onSound('loss_bend');
      if (!isReducedMotion()) {
        this.motionTween = this.scene.tweens.add({
          targets: this.character,
          y: this.characterBaseY + 10,
          duration: 700,
          ease: 'Quad.easeIn',
        });
      }
      return LOSS_BEND_DURATION_MS;
    }
    this.setPose('loseThrow');
    onSound('loss_throw');
    if (!isReducedMotion()) {
      this.motionTween = this.scene.tweens.add({
        targets: this.character,
        y: this.characterBaseY + 4,
        duration: 420,
        yoyo: true,
        ease: 'Quad.easeOut',
      });
    }
    return LOSS_THROW_DURATION_MS;
  }

  destroy(): void {
    this.stopMotion();
    this.stopBlink();
    this.stopHandTween('left');
    this.stopHandTween('right');
    this.flashTimer?.remove(false);
    this.flashTimer = undefined;
  }

  private setHandsVisible(visible: boolean): void {
    this.leftHand.setVisible(visible);
    this.rightHand.setVisible(visible);
    this.handSleeves.setVisible(visible);
    if (!visible) {
      this.stopHandTween('left');
      this.stopHandTween('right');
    }
  }

  private drawSleeve(x0: number, y0: number, x1: number, y1: number): void {
    this.handSleeves.lineStyle(14, 0x123a3e, 1);
    this.handSleeves.lineBetween(x0, y0, x1, y1);
    this.handSleeves.fillStyle(0x123a3e, 1);
    this.handSleeves.fillCircle(x0, y0, 7);
    this.handSleeves.fillCircle(x1, y1, 7);

    this.handSleeves.lineStyle(10, 0x307b81, 1);
    this.handSleeves.lineBetween(x0, y0, x1, y1);
    this.handSleeves.fillStyle(0x307b81, 1);
    this.handSleeves.fillCircle(x0, y0, 5);
    this.handSleeves.fillCircle(x1, y1, 5);
  }

  private tapHand(side: HandSide): void {
    const hand = side === 'left' ? this.leftHand : this.rightHand;
    this.stopHandTween(side);
    if (isReducedMotion() || !hand.visible) {
      return;
    }
    const tween = this.scene.tweens.add({
      targets: hand,
      y: HAND_TOP_Y + HAND_TAP_DISTANCE,
      duration: HAND_TAP_MS,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        hand.setY(HAND_TOP_Y);
        if (side === 'left') {
          this.leftHandTween = undefined;
        } else {
          this.rightHandTween = undefined;
        }
      },
    });
    if (side === 'left') {
      this.leftHandTween = tween;
    } else {
      this.rightHandTween = tween;
    }
  }

  private stopHandTween(side: HandSide): void {
    const hand = side === 'left' ? this.leftHand : this.rightHand;
    const tween = side === 'left' ? this.leftHandTween : this.rightHandTween;
    tween?.stop();
    tween?.remove();
    if (side === 'left') {
      this.leftHandTween = undefined;
    } else {
      this.rightHandTween = undefined;
    }
    hand?.setY(HAND_TOP_Y);
  }

  private setPose(name: CharacterPoseName): void {
    if (this.currentPose === name) {
      return;
    }
    this.currentPose = name;
    const texture = characterPoseTexture(name);
    if (this.scene.textures.exists(texture.key)) {
      this.character.setTexture(texture.key, texture.frame);
    }
  }

  private startMotion(config: MotionConfig): void {
    const targets: Partial<Record<'x' | 'y', number>> = {};
    if (config.x !== undefined) {
      targets.x = config.x;
    }
    if (config.y !== undefined) {
      targets.y = config.y;
    }
    this.motionTween = this.scene.tweens.add({
      targets: this.character,
      ...targets,
      duration: config.duration,
      yoyo: config.yoyo ?? false,
      repeat: config.repeat ?? 0,
      ease: config.ease,
    });
  }

  private stopMotion(): void {
    this.motionTween?.stop();
    this.motionTween?.remove();
    this.motionTween = undefined;
    this.character.setPosition(this.characterBaseX, this.characterBaseY).setAngle(0);
  }

  private scheduleBlink(): void {
    this.blinkTimer?.remove(false);
    this.blinkTimer = this.scene.time.delayedCall(BLINK_INTERVAL_MS, () => {
      if (this.characterState !== 'normal' || !this.character.active) {
        return;
      }
      this.setPose('blink');
      this.blinkTimer = this.scene.time.delayedCall(BLINK_DURATION_MS, () => {
        if (this.characterState !== 'normal' || !this.character.active) {
          return;
        }
        this.setPose('neutral');
        this.scheduleBlink();
      });
    });
  }

  private stopBlink(): void {
    this.blinkTimer?.remove(false);
    this.blinkTimer = undefined;
  }

  private drawActiveKey(centerX: number, centerY: number, raised: boolean): void {
    const half = TYPEWRITER_KEY_SIZE / 2;
    const graphics = this.activeKeys;
    const top = raised ? 0x3f7d89 : 0x274c57;
    const bottom = raised ? 0x1a3f4a : 0x10262f;
    const border = raised ? COLORS.teal : COLORS.brass;

    graphics.fillStyle(0x000000, 0.34);
    graphics.fillRoundedRect(
      centerX - half + 1.5,
      centerY - half + 2.5,
      TYPEWRITER_KEY_SIZE,
      TYPEWRITER_KEY_SIZE,
      6,
    );
    graphics.fillGradientStyle(top, top, bottom, bottom, 1, 1, 1, 1);
    graphics.fillRoundedRect(
      centerX - half,
      centerY - half,
      TYPEWRITER_KEY_SIZE,
      TYPEWRITER_KEY_SIZE,
      6,
    );
    graphics.fillStyle(0xffffff, 0.14);
    graphics.fillRoundedRect(centerX - half + 3, centerY - half + 2, TYPEWRITER_KEY_SIZE - 6, 7, 3);
    graphics.lineStyle(raised ? 1.6 : 1.2, border, raised ? 0.9 : 0.48);
    graphics.strokeRoundedRect(
      centerX - half,
      centerY - half,
      TYPEWRITER_KEY_SIZE,
      TYPEWRITER_KEY_SIZE,
      6,
    );
    graphics.fillStyle(raised ? COLORS.brassBright : COLORS.brass, raised ? 0.65 : 0.25);
    graphics.fillRoundedRect(centerX - 7, centerY + half - 4, 14, 1.5, 0.75);
  }
}
