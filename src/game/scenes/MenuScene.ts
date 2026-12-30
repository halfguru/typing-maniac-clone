import Phaser from 'phaser';

import { ORIGINAL_SPRITE_FRAMES, originalSoundKey, originalSpriteKey } from '../assets/manifest';
import { originalFontFamily } from '../assets/phaserLoader';
import { STAGE } from '../config/constants';
import { publishGameStatus } from '../ui/status';

/** Stage-space bounds of the Play button area in the original menu. */
const PLAY_BUTTON = {
  centerX: 320,
  centerY: 258,
  width: 170,
  height: 58,
} as const;

export class MenuScene extends Phaser.Scene {
  private menuMusic?: Phaser.Sound.BaseSound;
  private starting = false;

  constructor() {
    super('MenuScene');
  }

  create(): void {
    this.starting = false;
    publishGameStatus({ phase: 'menu' });
    this.cameras.main.setBackgroundColor('#000000');

    const menuFrame = ORIGINAL_SPRITE_FRAMES['screen.menu'];
    this.add
      .image(
        STAGE.holderX + menuFrame.offsetX,
        STAGE.holderY + menuFrame.offsetY,
        originalSpriteKey('screen.menu'),
      )
      .setOrigin(0, 0);

    this.createPlayButton();
    this.attachInput();
    this.startMenuMusic();
  }

  private createPlayButton(): void {
    const { centerX, centerY, width, height } = PLAY_BUTTON;
    const button = this.add
      .rectangle(centerX, centerY, width - 12, height - 8, 0xf4e4c3)
      .setStrokeStyle(3, 0x6b3a1e)
      .setDepth(10);

    const label = this.add
      .text(centerX, centerY + 1, 'PLAY', {
        fontFamily: `"${originalFontFamily('chaparralProBold')}", Georgia, serif`,
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#6b3a1e',
      })
      .setOrigin(0.5)
      .setStroke('#fff0cf', 1)
      .setDepth(11);

    const hitZone = this.add
      .zone(centerX, centerY, width, height)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .setDepth(20);

    hitZone.on('pointerover', () => {
      button.setFillStyle(0xfff3d9);
      label.setScale(1.04);
    });
    hitZone.on('pointerout', () => {
      button.setFillStyle(0xf4e4c3);
      label.setScale(1);
    });
    hitZone.on('pointerdown', () => this.startGame());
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
    this.menuMusic = this.sound.add(key, { loop: true, volume: 0.2 });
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
