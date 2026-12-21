// Chặn chế độ dọc: hiện màn nhắc xoay máy và tạm dừng game.
import Phaser from 'phaser';

// Chỉ áp dụng cho thiết bị cảm ứng, để cửa sổ desktop hẹp không bị chặn.
const PORTRAIT_QUERY = '(orientation: portrait) and (pointer: coarse)';

function createRotateScreen() {
  const screenEl = document.createElement('div');
  screenEl.id = 'rotate';
  screenEl.setAttribute('role', 'alert');
  screenEl.hidden = true;

  const icon = document.createElement('div');
  icon.className = 'rotate__icon';
  icon.textContent = '📱';
  icon.setAttribute('aria-hidden', 'true');

  const text = document.createElement('p');
  text.textContent = 'Vui lòng xoay ngang điện thoại 📱↻';

  screenEl.append(icon, text);
  document.body.appendChild(screenEl);
  return screenEl;
}

/** Android có thể khoá xoay; iOS Safari không hỗ trợ nên lỗi được bỏ qua. */
function tryLockLandscape() {
  try {
    window.screen.orientation?.lock?.('landscape')?.catch(() => {});
  } catch {
    // không hỗ trợ: đã có màn nhắc xoay máy
  }
}

export function initOrientation(game) {
  const query = window.matchMedia(PORTRAIT_QUERY);
  const screenEl = createRotateScreen();
  const pausedByUs = new Set(); // không resume nhầm scene bị dừng vì lý do khác (dialog...)

  const pauseActive = () => {
    if (!query.matches) return;
    for (const scene of game.scene.getScenes(true)) {
      pausedByUs.add(scene.scene.key);
      scene.scene.pause();
    }
  };

  const apply = () => {
    screenEl.hidden = !query.matches;
    if (query.matches) {
      pauseActive();
    } else {
      pausedByUs.forEach((key) => game.scene.resume(key));
      pausedByUs.clear();
      // iOS cập nhật kích thước chậm sau khi xoay
      setTimeout(() => game.scale.refresh(), 300);
    }
  };

  query.addEventListener('change', apply);
  // Bắt cả scene khởi động trong lúc máy đang dọc
  game.events.on(Phaser.Core.Events.PRE_STEP, pauseActive);
  window.addEventListener('pointerup', tryLockLandscape, { once: true });
  apply();
}
