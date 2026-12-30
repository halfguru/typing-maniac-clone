import Phaser from 'phaser';

import { STAGE } from './config/constants';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { MenuScene } from './scenes/MenuScene';

export function startTypingManiac(): Phaser.Game {
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'game-container',
    width: STAGE.width,
    height: STAGE.height,
    backgroundColor: '#000000',
    antialias: true,
    roundPixels: false,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [BootScene, MenuScene, GameScene],
  };

  const game = new Phaser.Game(config);
  game.canvas.setAttribute('role', 'application');
  game.canvas.setAttribute('aria-label', 'Typing Maniac game');
  game.canvas.setAttribute('aria-describedby', 'game-instructions');
  game.canvas.tabIndex = 0;
  return game;
}
