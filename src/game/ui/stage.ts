import type Phaser from 'phaser';

import { STAGE } from '../config/constants';

/**
 * Phaser 4 removed the old `resolution` config setting. We render the canvas at
 * `STAGE.renderScale` times the logical size and zoom the camera so all scenes
 * keep authoring in the original 625x510 logical coordinate space while UI,
 * text, and vector art stay crisp on high-DPI displays.
 */
export function configureStageCamera(scene: Phaser.Scene): void {
  const camera = scene.cameras.main;
  camera.setZoom(STAGE.renderScale);
  camera.centerOn(STAGE.width / 2, STAGE.height / 2);
}
