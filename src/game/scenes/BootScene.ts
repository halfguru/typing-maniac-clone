import Phaser from 'phaser';

import { loadOriginalDictionary, loadOriginalTexts } from '../assets/data';
import { preloadOriginalAssets } from '../assets/phaserLoader';
import { publishGameStatus } from '../ui/status';

export const REGISTRY_TEXTS = 'original.texts';
export const REGISTRY_DICTIONARY = 'original.dictionary';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    preloadOriginalAssets(this);
  }

  create(): void {
    publishGameStatus({ phase: 'loading' });
    const loadingText = this.add
      .text(this.scale.width / 2, this.scale.height / 2, 'LOADING', {
        fontFamily: 'Arial, Helvetica, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#fff6d2',
      })
      .setOrigin(0.5);

    void this.loadGameData(loadingText);
  }

  private async loadGameData(loadingText: Phaser.GameObjects.Text): Promise<void> {
    try {
      const [texts, dictionary] = await Promise.all([
        loadOriginalTexts(),
        loadOriginalDictionary(),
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
