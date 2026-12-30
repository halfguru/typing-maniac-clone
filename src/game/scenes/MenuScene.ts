import Phaser from 'phaser';

import { modernAssetKey, originalSoundKey } from '../assets/manifest';
import { isMusicEnabled } from '../audio/audioSettings';
import { STAGE } from '../config/constants';
import { loadGameRecords } from '../core/records';
import { createStageChrome } from '../ui/chrome';
import { configureStageCamera } from '../ui/stage';
import { publishGameStatus } from '../ui/status';
import { CSS, drawPanel, FONTS, hdTextStyle, PRIMARY_BUTTON } from '../ui/theme';

/** Hit zone around the modern Play button, kept compatible with e2e clicks. */
const PLAY_BUTTON = {
  centerX: STAGE.width / 2 + 0.5,
  centerY: 252,
  width: 224,
  height: 56,
} as const;

const MENU_MUSIC_VOLUME = 0.2;

type AdjustableSound = Phaser.Sound.BaseSound & { setVolume(value: number): unknown };

export class MenuScene extends Phaser.Scene {
  private menuMusic?: AdjustableSound;
  private starting = false;

  constructor() {
    super('MenuScene');
  }

  create(): void {
    this.starting = false;
    configureStageCamera(this);
    publishGameStatus({ phase: 'menu' });
    this.cameras.main.setBackgroundColor('#071014');

    this.add
      .image(0, 0, modernAssetKey('modern.menuBackground'))
      .setOrigin(0, 0)
      .setDisplaySize(STAGE.width, STAGE.height)
      .setDepth(0);

    this.createHero();
    createStageChrome(this, {
      onMusicToggle: (enabled) => {
        this.menuMusic?.setVolume(enabled ? MENU_MUSIC_VOLUME : 0);
      },
    });
    this.attachInput();
    this.startMenuMusic();
  }

  private createHero(): void {
    const centerX = STAGE.width / 2;
    const titleStyle = hdTextStyle({
      fontFamily: FONTS.display,
      fontSize: '56px',
      color: CSS.paper,
      stroke: CSS.ink,
      strokeThickness: 5,
      shadow: {
        offsetX: 0,
        offsetY: 5,
        color: '#000000',
        blur: 10,
        fill: true,
        stroke: true,
      },
    });

    this.add
      .text(
        centerX,
        44,
        'THE CLASSIC TYPING CHALLENGE',
        hdTextStyle({
          fontFamily: FONTS.ui,
          fontSize: '10px',
          fontStyle: 'bold',
          color: CSS.brass,
          letterSpacing: 3,
        }),
      )
      .setOrigin(0.5)
      .setAlpha(0.92)
      .setDepth(2);

    this.add.text(centerX, 92, 'TYPING', titleStyle).setOrigin(0.5).setDepth(2);
    this.add
      .text(centerX, 148, 'MANIAC', { ...titleStyle, fontSize: '68px', color: CSS.brassBright })
      .setOrigin(0.5)
      .setDepth(2);

    this.add
      .text(
        centerX,
        204,
        'Type the falling words before they hit the floor.',
        hdTextStyle({
          fontFamily: FONTS.ui,
          fontSize: '15px',
          color: CSS.paperDim,
          shadow: { offsetX: 0, offsetY: 2, color: '#000000', blur: 4, fill: true },
        }),
      )
      .setOrigin(0.5)
      .setDepth(2);

    this.createPlayButton();
  }

  private createPlayButton(): void {
    const { centerX, centerY, width, height } = PLAY_BUTTON;
    const container = this.add.container(centerX, centerY).setDepth(10);
    const background = this.add.graphics();
    const label = this.add
      .text(
        6,
        0,
        'PLAY',
        hdTextStyle({
          fontFamily: FONTS.display,
          fontSize: '21px',
          color: PRIMARY_BUTTON.text,
          letterSpacing: 3,
        }),
      )
      .setOrigin(0.5);
    container.add([background, label]);

    const draw = (hover: boolean): void => {
      background.clear();
      drawPanel(background, {
        x: -width / 2,
        y: -height / 2,
        width,
        height,
        radius: height / 2,
        fillTop: hover ? 0xffe6ae : PRIMARY_BUTTON.fillTop,
        fillBottom: hover ? 0xe0ab59 : PRIMARY_BUTTON.fillBottom,
        fillAlpha: 1,
        border: PRIMARY_BUTTON.border,
        borderAlpha: 0.95,
        borderWidth: 2,
        shadowAlpha: 0.45,
      });
      // Tiny play glyph to the left of the word.
      background.fillStyle(0x2a1609, 0.9);
      background.fillTriangle(-56, -9, -56, 9, -41, 0);
    };
    draw(false);

    const hitZone = this.add
      .zone(0, 0, width, height)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    container.add(hitZone);

    hitZone.on('pointerover', () => {
      container.setScale(1.035);
      draw(true);
    });
    hitZone.on('pointerout', () => {
      container.setScale(1);
      draw(false);
    });
    hitZone.on('pointerdown', () => this.startGame());

    this.add
      .text(
        centerX,
        294,
        'Press Enter or Space',
        hdTextStyle({
          fontFamily: FONTS.ui,
          fontSize: '11px',
          color: CSS.muted,
          letterSpacing: 1,
        }),
      )
      .setOrigin(0.5)
      .setDepth(2);

    const records = loadGameRecords();
    if (records.bestScore > 0 || records.bestLevel > 0) {
      const parts: string[] = [];
      if (records.bestScore > 0) {
        parts.push(`BEST SCORE ${records.bestScore.toLocaleString('en-US')}`);
      }
      if (records.bestLevel > 0) {
        parts.push(`BEST LEVEL ${records.bestLevel}`);
      }
      this.add
        .text(
          centerX,
          322,
          parts.join('  ·  '),
          hdTextStyle({
            fontFamily: FONTS.ui,
            fontSize: '10px',
            fontStyle: 'bold',
            color: CSS.brass,
            letterSpacing: 1.5,
            shadow: { offsetX: 0, offsetY: 2, color: '#000000', blur: 4, fill: true },
          }),
        )
        .setOrigin(0.5)
        .setDepth(2)
        .setAlpha(0.95);
    }
  }

  private attachInput(): void {
    const startOnKey = (event: KeyboardEvent): void => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this.startGame();
      }
    };
    this.input.keyboard?.on('keydown', startOnKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown', startOnKey);
      this.menuMusic?.stop();
      this.menuMusic?.destroy();
      this.menuMusic = undefined;
    });
  }

  private startMenuMusic(): void {
    const key = originalSoundKey('musica de interfaz');
    if (!this.cache.audio.exists(key)) {
      return;
    }
    this.menuMusic = this.sound.add(key, {
      loop: true,
      volume: isMusicEnabled() ? MENU_MUSIC_VOLUME : 0,
    }) as AdjustableSound;
    this.menuMusic.play();
  }

  private startGame(): void {
    if (this.starting) {
      return;
    }
    this.starting = true;
    this.menuMusic?.stop();
    this.scene.start('GameScene');
  }
}
