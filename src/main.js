import Phaser from 'phaser';
import { GAME_HEIGHT, COLORS } from './game/config.js';
import { getGameWidth, initResponsive } from './game/responsive.js';
import BootScene from './game/scenes/BootScene.js';
import GateScene from './game/scenes/GateScene.js';
import SchoolScene from './game/scenes/SchoolScene.js';
import StageScene from './game/scenes/StageScene.js';
import { initOverlay } from './ui/overlay.js';
import { initControls } from './ui/controls.js';
import { initOrientation } from './ui/orientation.js';
import { initAudio } from './ui/audio.js';
import './ui/ui.css';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: COLORS.night,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: getGameWidth(),
    height: GAME_HEIGHT,
  },
  scene: [BootScene, GateScene, SchoolScene, StageScene],
});

initOverlay(game);
initAudio(); // trước initControls để nút nhạc nằm bên trái nút Xem thiệp
initControls();
initResponsive(game);
initOrientation(game);