import type Phaser from 'phaser';

import {
  CHARACTER_POSE_DISPLAY_SCALE,
  type CharacterPoseName,
  characterPoseTexture,
  ORIGINAL_SPRITE_DISPLAY_SCALE,
  ORIGINAL_SPRITE_FRAMES,
  type OriginalSpriteName,
  originalSpriteTexture,
} from '../assets/manifest';
import { STAGE, WORLD } from '../config/constants';
import { isReducedMotion } from '../core/displaySettings';
import { COLORS, FONTS, hdTextStyle } from './theme';

const ANIMATION_FRAME_MS = 1000 / 30;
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

export type CharacterAnimationState = 'normal' | 'relaxed' | 'angry' | 'celebrate';
export type HandIdleMode = 'left' | 'right' | 'singleRight' | 'singleLeft';

const HAND_ANIMS: Record<
  HandIdleMode | 'enter' | 'singleEnter',
  { group: string; from: number; to: number }
> = {
  left: { group: 'handLeft', from: 1, to: 6 },
  right: { group: 'handRight', from: 8, to: 13 },
  singleRight: { group: 'handSingleRight', from: 26, to: 31 },
  singleLeft: { group: 'handSingleLeft', from: 33, to: 38 },
  enter: { group: 'handEnter', from: 15, to: 24 },
  singleEnter: { group: 'handSingleEnter', from: 40, to: 53 },
};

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
 * Phaser view for the character poses, hands, active-word keycaps/letters, and
 * code-driven motion/blink/loss animations. Keeps GameScene focused on flow.
 */
export class CharacterView {
  private readonly scene: Phaser.Scene;
  private readonly character: Phaser.GameObjects.Image;
  private readonly characterBaseX: number;
  private readonly characterBaseY: number;
  private readonly hands: Phaser.GameObjects.Image;
  private readonly activeKeys: Phaser.GameObjects.Graphics;
  private readonly activeLetters: Phaser.GameObjects.Text[] = [];

  private characterState: CharacterAnimationState | null = null;
  private currentPose: CharacterPoseName = 'neutral';
  private motionTween?: Phaser.Tweens.Tween;
  private blinkTimer?: Phaser.Time.TimerEvent;

  private handIdle: HandIdleMode = 'left';
  private handTimer?: Phaser.Time.TimerEvent;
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

    const hands = ORIGINAL_SPRITE_FRAMES['handLeft.1'];
    const handsTexture = originalSpriteTexture('handLeft.1');
    this.hands = scene.add
      .image(
        STAGE.holderX + WORLD.handsX + hands.offsetX,
        STAGE.holderY + WORLD.handsY + hands.offsetY,
        handsTexture.key,
        handsTexture.frame,
      )
      .setOrigin(0, 0)
      .setScale(ORIGINAL_SPRITE_DISPLAY_SCALE)
      .setDepth(3);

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
    this.setIdleHand('left');
  }

  setState(state: CharacterAnimationState): void {
    if (this.characterState === state) {
      return;
    }
    this.characterState = state;
    this.stopMotion();
    this.stopBlink();
    this.setPose(CHARACTER_POSE_BY_STATE[state]);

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

  setIdleHand(mode: HandIdleMode): void {
    this.stopHandTimer();
    this.handIdle = mode;
    const anim = HAND_ANIMS[mode];
    this.setHandFrame(anim.group, anim.from);
  }

  hideHands(): void {
    this.stopHandTimer();
    this.hands.setVisible(false);
  }

  playHandAnimation(mode: keyof typeof HAND_ANIMS, idleAfter: HandIdleMode): void {
    this.stopHandTimer();
    this.handIdle = idleAfter;
    const anim = HAND_ANIMS[mode];
    let frame = anim.from;
    this.setHandFrame(anim.group, frame);
    this.handTimer = this.scene.time.addEvent({
      delay: ANIMATION_FRAME_MS,
      repeat: Math.max(0, anim.to - anim.from),
      callback: () => {
        if (!this.hands.active) {
          return;
        }
        frame += 1;
        if (frame > anim.to) {
          const rest = HAND_ANIMS[this.handIdle];
          this.setHandFrame(rest.group, rest.from);
          this.stopHandTimer();
          return;
        }
        this.setHandFrame(anim.group, frame);
      },
    });
  }

  updateMood(relaxed: boolean, close: boolean): void {
    if (relaxed) {
      this.setState('relaxed');
      return;
    }
    this.setState(close ? 'angry' : 'normal');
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
    this.stopHandTimer();
    this.flashTimer?.remove(false);
    this.flashTimer = undefined;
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

  private stopHandTimer(): void {
    this.handTimer?.remove(false);
    this.handTimer = undefined;
  }

  private setHandFrame(group: string, frame: number): void {
    const key = `${group}.${frame}` as OriginalSpriteName;
    const texture = originalSpriteTexture(key);
    if (this.scene.textures.exists(texture.key)) {
      this.hands.setVisible(true);
      this.hands.setTexture(texture.key, texture.frame);
    }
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
