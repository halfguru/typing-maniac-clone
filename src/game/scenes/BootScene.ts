import Phaser from 'phaser';

import { loadOriginalDictionary, loadOriginalTexts } from '../assets/data';
import {
  loadOriginalFonts,
  preloadModernAssets,
  preloadOriginalAssets,
} from '../assets/phaserLoader';
import { STAGE } from '../config/constants';
import { configureStageCamera } from '../ui/stage';
import { publishGameStatus } from '../ui/status';
import { CSS, FONTS, hdTextStyle } from '../ui/theme';

export const REGISTRY_TEXTS = 'original.texts';
export const REGISTRY_DICTIONARY = 'original.dictionary';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    preloadOriginalAssets(this);
    preloadModernAssets(this);
  }

  create(): void {
    configureStageCamera(this);
    publishGameStatus({ phase: 'loading' });
    this.cameras.main.setBackgroundColor('#071014');

    const loadingText = this.add
      .text(
        STAGE.width / 2,
        STAGE.height / 2,
        'LOADING',
        hdTextStyle({
          fontFamily: FONTS.ui,
          fontSize: '18px',
          fontStyle: 'bold',
          color: CSS.paper,
          letterSpacing: 3,
        }),
      )
      .setOrigin(0.5);

    void this.loadGameData(loadingText);
  }

  private async loadGameData(loadingText: Phaser.GameObjects.Text): Promise<void> {
    try {
      const [texts, dictionary] = await Promise.all([
        loadOriginalTexts(),
        loadOriginalDictionary(),
        loadOriginalFonts(),
      ]);
      this.registry.set(REGISTRY_TEXTS, texts);
      this.registry.set(REGISTRY_DICTIONARY, dictionary);
      loadingText.destroy();
      this.scene.start('MenuScene');
    } catch (error) {
      console.error('Failed to load original game data', error);
      loadingText.setText('FAILED TO LOAD');
    }
  }
}
