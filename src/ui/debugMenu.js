// Chỉ mode debug (MODE trong src/game/config.js): nút "Debug" cạnh nút nhạc → bảng danh sách scene,
// chọn một scene để vào thẳng (tải lại trang với ?scene=<Key>, giữ các tham số khác như ?name=, ?gender=).
// Tải lại trang thay vì đổi scene tại chỗ để không sót thoại/ảnh/hẹn giờ của scene cũ.
import { IS_DEBUG } from '../game/config.js';
import { mountUI } from './overlay.js';

/** Tên hiển thị; scene mới thêm vào main.js mà chưa có ở đây vẫn hiện (bằng key). */
const LABELS = {
  Gate: 'Mở đầu – Cổng hoa',
  School: 'Ch1 – Sân trường 2017',
  Hallway: 'Ch2 – Hành lang thời gian',
  River: 'Ch3 – Sông Nho Quế',
  Ceremony: 'Ch4 – Lễ cưới',
  Stage: 'Kết – Sân khấu / Thiệp',
};
const HIDDEN = ['Boot'];

let panel = null;

/** Gắn sự kiện bấm giống các nút khác: chạm (pointerup) + Enter/Space từ bàn phím. */
function onPress(button, action) {
  button.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  button.addEventListener('pointerup', action);
  button.addEventListener('click', (e) => e.detail === 0 && action());
}

function makeButton(className, label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `ctl ctl--pill ${className}`;
  button.textContent = label;
  return button;
}

function goTo(key) {
  const url = new URL(window.location.href);
  url.searchParams.set('scene', key);
  window.location.assign(url.toString());
}

/** Chặn phím đi tới game khi bảng đang mở (Space không bấm nhầm nút tương tác). Esc để đóng. */
function onKey(e) {
  e.stopPropagation();
  // Space/Enter chỉ có tác dụng với nút trong bảng (không "bấm" lại nút Debug đang được focus → đóng bảng)
  if (!panel?.element.contains(e.target)) e.preventDefault();
  if (e.code === 'Escape' && e.type === 'keydown') closePanel();
}

function closePanel() {
  if (!panel) return;
  window.removeEventListener('keydown', onKey, true);
  window.removeEventListener('keyup', onKey, true);
  panel.unmount();
  panel = null;
}

function openPanel(game) {
  if (panel) return closePanel();
  const keys = game.scene.scenes.map((scene) => scene.scene.key).filter((key) => !HIDDEN.includes(key));
  const current = new Set(game.scene.getScenes(true).map((scene) => scene.scene.key)); // đang chạy (không tính scene ngủ)

  const backdrop = document.createElement('div');
  backdrop.className = 'dialog-backdrop debug-panel';
  backdrop.addEventListener('pointerup', (e) => e.target === backdrop && closePanel()); // chạm ra ngoài để đóng

  const card = document.createElement('div');
  card.className = 'dialog-card debug-panel__card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', 'Debug: chọn scene');

  const title = document.createElement('p');
  title.className = 'dialog-card__text';
  title.textContent = 'Debug – nhảy tới scene';

  const list = document.createElement('div');
  list.className = 'debug-panel__list';
  for (const key of keys) {
    const button = makeButton('debug-panel__scene', '');
    const name = document.createElement('strong');
    name.textContent = key;
    const label = document.createElement('span');
    label.textContent = LABELS[key] ?? '';
    button.append(name, label);
    if (current.has(key)) button.classList.add('is-current');
    onPress(button, () => goTo(key));
    list.append(button);
  }

  const close = makeButton('ctl--ghost', 'Đóng');
  onPress(close, closePanel);
  card.append(title, list, close);
  backdrop.append(card);

  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);
  panel = { element: backdrop, unmount: mountUI(backdrop) };
  (list.querySelector('.is-current') ?? list.firstElementChild)?.focus({ preventScroll: true });
}

export function initDebugMenu(game) {
  if (!IS_DEBUG) return;
  const button = makeButton('ctl--skip ctl--debug', 'Debug');
  button.setAttribute('aria-label', 'Debug: chọn scene');
  onPress(button, () => openPanel(game));
  mountUI(button, 'top-right');
}
