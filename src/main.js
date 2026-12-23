import Phaser from 'phaser';
import { GAME_HEIGHT, COLORS, IS_DEBUG } from './game/config.js';
import { getGameWidth, initResponsive } from './game/responsive.js';
import BootScene from './game/scenes/BootScene.js';
import GateScene from './game/scenes/GateScene.js';
import SchoolScene from './game/scenes/SchoolScene.js';
import HallwayScene from './game/scenes/HallwayScene.js';
import RiverScene from './game/scenes/RiverScene.js';
import CeremonyScene from './game/scenes/CeremonyScene.js';
import StageScene from './game/scenes/StageScene.js';
import { initOverlay } from './ui/overlay.js';
import { initControls } from './ui/controls.js';
import { initOrientation } from './ui/orientation.js';
import { initAudio } from './ui/audio.js';
import { initDebugMenu } from './ui/debugMenu.js';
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
  scene: [BootScene, GateScene, SchoolScene, HallwayScene, RiverScene, CeremonyScene, StageScene],
});

initOverlay(game);
initDebugMenu(game); // mode debug: nút Debug nằm bên trái nút nhạc
initAudio(); // trước initControls để nút nhạc nằm bên trái nút Xem thiệp
initControls();
initResponsive(game);
initOrientation(game);

if (IS_DEBUG) {
  window.__game = game; // cho script thử tự động đọc/đặt trạng thái
  if (import.meta.env.PROD) console.warn('[config] Bản build đang ở MODE = "debug" (VITE_MODE) – bản gửi khách phải là "release".');
}
