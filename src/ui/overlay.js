// Lớp UI DOM nằm đè khít lên canvas, chia sẵn các vùng góc cho nút điều khiển.
import Phaser from 'phaser';

const ZONES = ['bottom-left', 'bottom-right', 'top-right'];
const zones = {};

const root = () => document.getElementById('ui');

export function initOverlay(game) {
  for (const name of ZONES) {
    const zone = document.createElement('div');
    zone.className = `ui-zone ui-zone--${name}`;
    root().appendChild(zone);
    zones[name] = zone;
  }

  const sync = () => {
    const canvas = game.canvas.getBoundingClientRect();
    const app = document.getElementById('app').getBoundingClientRect();
    Object.assign(root().style, {
      left: `${canvas.left - app.left}px`,
      top: `${canvas.top - app.top}px`,
      width: `${canvas.width}px`,
      height: `${canvas.height}px`,
    });
  };

  game.events.once(Phaser.Core.Events.READY, () => {
    game.scale.on(Phaser.Scale.Events.RESIZE, sync);
    sync();
  });
}

/**
 * Gắn element vào overlay; trả về hàm gỡ.
 * zone: 'bottom-left' (◀ ▶) | 'bottom-right' (✋) | 'top-right' (Bỏ qua) | bỏ trống (dialog, popup)
 */
export function mountUI(element, zone) {
  (zones[zone] ?? root()).appendChild(element);
  return () => element.remove();
}
