// Lớp UI DOM nằm đè khít lên canvas, chia sẵn các vùng góc cho nút điều khiển.
import Phaser from 'phaser';

const ZONES = ['bottom-left', 'bottom-right', 'top-right', 'top-left'];
const zones = {};
let gameRef = null;

const root = () => document.getElementById('ui');

export function initOverlay(game) {
  gameRef = game;
  for (const name of ZONES) {
    const zone = document.createElement('div');
    zone.className = `ui-zone ui-zone--${name}`;
    root().appendChild(zone);
    zones[name] = zone;
  }

  const sync = () => {
    // Theo layout (offset*), không theo getBoundingClientRect: màn dọc thì #app bị xoay 90° bằng CSS (orientation.js).
    // #game phủ kín #app nên toạ độ canvas trong #game = toạ độ trong #app.
    const canvas = game.canvas;
    Object.assign(root().style, {
      left: `${canvas.offsetLeft}px`,
      top: `${canvas.offsetTop}px`,
      width: `${canvas.offsetWidth}px`,
      height: `${canvas.offsetHeight}px`,
    });
  };

  game.events.once(Phaser.Core.Events.READY, () => {
    game.scale.on(Phaser.Scale.Events.RESIZE, sync);
    sync();
  });
}

/**
 * Gắn element vào overlay; trả về hàm gỡ.
 * zone: 'bottom-left' (◀ ▶) | 'bottom-right' (✋) | 'top-right' (Bỏ qua) | 'top-left' (Quay lại) | bỏ trống (dialog, popup)
 */
export function mountUI(element, zone) {
  (zones[zone] ?? root()).appendChild(element);
  return () => element.remove();
}

/** Đổi hình chữ nhật theo toạ độ màn hình game (px) sang px trong #ui (để PhotoViewer zoom từ đúng chỗ). */
export function gameRectToUI({ x, y, width, height }) {
  const k = root().clientWidth / gameRef.scale.width;
  return { x: x * k, y: y * k, width: width * k, height: height * k };
}

/** Bật/tắt trạng thái của lớp UI: 'is-modal' (đang thoại/xem ảnh: ẩn nút đi), 'is-suspended' (scene đang ngủ). */
export function setUIState(name, value) {
  root().classList.toggle(name, value);
}

export const hasUIState = (name) => root().classList.contains(name);
