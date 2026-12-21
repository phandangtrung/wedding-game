// Đổi chiều rộng game theo kích thước thật của #game (kể cả khi xoay máy, ẩn thanh địa chỉ).
import { GAME_HEIGHT, BASE_WIDTH, MIN_WIDTH, MAX_WIDTH } from './config.js';

export function getGameWidth() {
  const { clientWidth: w, clientHeight: h } = document.getElementById('game');
  if (!w || !h) return BASE_WIDTH;
  const width = Math.round((GAME_HEIGHT * w) / h);
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width));
}

export function initResponsive(game) {
  const observer = new ResizeObserver(([entry]) => {
    const { width: w, height: h } = entry.contentRect;
    if (w < h) return; // đang dọc: giữ nguyên, đã có màn nhắc xoay máy
    const width = getGameWidth();
    if (width !== game.scale.gameSize.width) game.scale.setGameSize(width, GAME_HEIGHT);
    game.scale.refresh();
  });
  game.events.once('ready', () => observer.observe(document.getElementById('game')));
}