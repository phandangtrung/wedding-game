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
import { initInAppBrowser } from './ui/inAppBrowser.js';
import './ui/ui.css';

// Màn dọc: #app bị xoay 90° bằng CSS (src/ui/orientation.js) → getBoundingClientRect trả kích thước đã xoay (đảo rộng/cao).
// Đo khung chứa theo layout (clientWidth/clientHeight) – không đổi gì khi màn ngang bình thường.
Phaser.Scale.ScaleManager.prototype.getParentBounds = function getParentBounds() {
  if (!this.parent) return false;
  const width = this.parent.clientWidth;
  const height = this.parent.clientHeight;
  if (this.parentSize.width === width && this.parentSize.height === height) return false;
  this.parentSize.setSize(width, height);
  return true;
};
// Căn giữa canvas: Phaser cũng đo canvas bằng getBoundingClientRect → dùng kích thước hiển thị (CSS px, không bị xoay).
Phaser.Scale.ScaleManager.prototype.updateCenter = function updateCenter() {
  if (this.autoCenter === Phaser.Scale.Center.NO_CENTER) return;
  const { width, height } = this.displaySize;
  let offsetX = Math.floor((this.parentSize.width - width) / 2);
  let offsetY = Math.floor((this.parentSize.height - height) / 2);
  if (this.autoCenter === Phaser.Scale.Center.CENTER_HORIZONTALLY) offsetY = 0;
  else if (this.autoCenter === Phaser.Scale.Center.CENTER_VERTICALLY) offsetX = 0;
  this.canvas.style.marginLeft = `${offsetX}px`;
  this.canvas.style.marginTop = `${offsetY}px`;
};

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
initInAppBrowser(); // mở trong Messenger/Zalo → mời mở bằng trình duyệt thật

if (IS_DEBUG) {
  window.__game = game; // cho script thử tự động đọc/đặt trạng thái
  if (import.meta.env.PROD) console.warn('[config] Bản build đang ở MODE = "debug" (VITE_MODE) – bản gửi khách phải là "release".');
}
