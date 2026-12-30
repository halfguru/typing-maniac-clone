import type Phaser from 'phaser';

import {
  ORIGINAL_SPRITE_DISPLAY_SCALE,
  ORIGINAL_SPRITE_FRAMES,
  type OriginalSpriteName,
  originalSpriteTexture,
} from '../assets/manifest';
import { STAGE, WORLD } from '../config/constants';
import { COLORS, FONTS, hdTextStyle } from './theme';

const ANIMATION_FRAME_MS = 1000 / 30;
const TYPEWRITER_KEY_CENTER_X = STAGE.holderX + WORLD.activeWordX - 0.5;
const TYPEWRITER_KEY_BASE_Y = STAGE.holderY + WORLD.activeWordY - 1.3;
const TYPEWRITER_KEY_RAISED_Y = TYPEWRITER_KEY_BASE_Y - 7;
const TYPEWRITER_KEY_SPACING = 27;
const TYPEWRITER_KEY_SIZE = 24;
const ACTIVE_LETTER_COLOR = '#fff2d4';

export type CharacterAnimationState = 'normal' | 'relaxed' | 'angry' | 'celebrate';
export type HandIdleMode = 'left' | 'right' | 'singleRight' | 'singleLeft';

const CHARACTER_ANIMS: Record<
  CharacterAnimationState,
  { group: string; from: number; to: number }
> = {
  normal: { group: 'characterNormal', from: 1, to: 19 },
  relaxed: { group: 'characterRelaxed', from: 214, to: 255 },
  angry: { group: 'characterAngry', from: 256, to: 271 },
  celebrate: { group: 'characterCelebrate', from: 162, to: 212 },
};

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

interface CharacterFrameStep {
  readonly group: string;
  readonly from: number;
  readonly to: number;
  readonly onStart?: () => void;
}

/**
 * Phaser view for the character, hands, active-word keycaps/letters, and
 * character/hand/loss animations. Keeps GameScene focused on game flow.
 */
export class CharacterView {
  private readonly scene: Phaser.Scene;
  private readonly character: Phaser.GameObjects.Image;
  private readonly hands: Phaser.GameObjects.Image;
  private readonly activeKeys: Phaser.GameObjects.Graphics;
  private readonly activeLetters: Phaser.GameObjects.Text[] = [];

  private characterState: CharacterAnimationState | null = null;
  private characterTimer?: Phaser.Time.TimerEvent;
  private handIdle: HandIdleMode = 'left';
  private handTimer?: Phaser.Time.TimerEvent;
  private flashTimer?: Phaser.Time.TimerEvent;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    const character = ORIGINAL_SPRITE_FRAMES['characterNormal.1'];
    const characterTexture = originalSpriteTexture('characterNormal.1');
    this.character = scene.add
      .image(
        STAGE.holderX + WORLD.playerX + character.offsetX,
        STAGE.holderY + WORLD.playerY + character.offsetY,
        characterTexture.key,
        characterTexture.frame,
      )
      .setOrigin(0, 0)
      .setScale(ORIGINAL_SPRITE_DISPLAY_SCALE)
      .setDepth(2);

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
    this.characterTimer?.remove(false);
    this.characterTimer = undefined;

    const anim = CHARACTER_ANIMS[state];
    let frame = anim.from;
    this.setCharacterFrame(anim.group, frame);
    this.characterTimer = this.scene.time.addEvent({
      delay: ANIMATION_FRAME_MS,
      loop: true,
      callback: () => {
        if (!this.character.active) {
          return;
        }
        frame += 1;
        if (frame > anim.to) {
          frame = anim.from;
        }
        this.setCharacterFrame(anim.group, frame);
      },
    });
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
   * Plays one of the original loss animations and returns its duration in ms.
   * Variant 0 = `pierde` bend-down; variant 1 = `pierde2` paper-throw.
   */
  playLossAnimation(variant: number, onSound: (cue: string) => void): number {
    if (variant === 0) {
      this.playFrameSequence([
        {
          group: 'characterLoseBend',
          from: 20,
          to: 50,
          onStart: () => onSound('perdes animacion1 el tipo se agacha'),
        },
      ]);
      return (50 - 20) * ANIMATION_FRAME_MS;
    }
    this.playFrameSequence([
      { group: 'characterLoseThrow', from: 272, to: 296 },
      {
        group: 'characterLoseThrowPapers',
        from: 297,
        to: 322,
        onStart: () => onSound('perdes animacion2 el tipo tira papeles'),
      },
    ]);
    return (296 - 272 + (322 - 297)) * ANIMATION_FRAME_MS;
  }

  destroy(): void {
    this.characterTimer?.remove(false);
    this.characterTimer = undefined;
    this.stopHandTimer();
    this.flashTimer?.remove(false);
    this.flashTimer = undefined;
  }

  private playFrameSequence(steps: readonly CharacterFrameStep[]): void {
    this.characterTimer?.remove(false);
    this.characterTimer = undefined;
    let stepIndex = 0;

    const runStep = (): void => {
      if (!this.character.active) {
        return;
      }
      const step = steps[stepIndex];
      if (!step) {
        return;
      }
      step.onStart?.();
      let frame = step.from;
      this.setCharacterFrame(step.group, frame);
      if (step.to <= step.from) {
        stepIndex += 1;
        runStep();
        return;
      }
      const ticks = step.to - step.from;
      this.characterTimer = this.scene.time.addEvent({
        delay: ANIMATION_FRAME_MS,
        repeat: ticks - 1,
        callback: () => {
          if (!this.character.active) {
            return;
          }
          frame += 1;
          this.setCharacterFrame(step.group, frame);
          if (frame >= step.to) {
            stepIndex += 1;
            if (stepIndex < steps.length) {
              runStep();
            }
          }
        },
      });
    };
    runStep();
  }

  private setCharacterFrame(group: string, frame: number): void {
    const key = `${group}.${frame}` as OriginalSpriteName;
    const texture = originalSpriteTexture(key);
    if (this.scene.textures.exists(texture.key)) {
      this.character.setTexture(texture.key, texture.frame);
    }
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
