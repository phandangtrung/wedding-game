// Nút điều khiển DOM + phím tắt. Scene đọc controls.direction mỗi frame.
// Nút tương tác là pill có chữ, label do scene truyền vào từ data.
import { mountUI } from './overlay.js';
import { showConfirm, isConfirmOpen } from './confirmDialog.js';
import './controls.css';

const held = { left: new Set(), right: new Set() }; // pointerId hoặc 'key' (multi-touch)
let locked = false;
let onInteract = null;
let onSkip = null;
let buttons = null;
let hideTimer = 0;
let rowMode = false; // River: một nút "Chèo" thay cho ◀ ▶ (giữ = chèo tới)

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Mũi tên chevron bo tròn đầu nét; direction: -1 (trái) | 1 (phải). */
function arrowIcon(direction) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'ctl__arrow');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', direction < 0 ? 'M14.5 5.5 8 12l6.5 6.5' : 'M9.5 5.5 16 12l-6.5 6.5');
  svg.append(path);
  return svg;
}

/** Nút "Chèo": mái chèo nhỏ + chữ. */
function rowContent() {
  const fragment = document.createDocumentFragment();
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'ctl__oar');
  const shaft = document.createElementNS(SVG_NS, 'path');
  shaft.setAttribute('d', 'M5 4 15.5 14.5');
  const blade = document.createElementNS(SVG_NS, 'path');
  blade.setAttribute('d', 'M14 13c1.6-1.6 3.6-1.4 5 0s1.6 3.4 0 5-3.4 1.4-5 0-1.6-3.4 0-5Z');
  svg.append(shaft, blade);
  const label = document.createElement('span');
  label.textContent = 'Chèo';
  fragment.append(svg, label);
  return fragment;
}

function createButton(className, content, label, zone) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `ctl ${className}`;
  if (content instanceof Node) button.append(content);
  else button.textContent = content;
  button.setAttribute('aria-label', label);
  // Chặn zoom, cuộn, long-press trên iOS
  button.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  mountUI(button, zone);
  return button;
}

function refresh() {
  if (!buttons) return;
  buttons.left.classList.toggle('is-down', held.left.size > 0);
  buttons.right.classList.toggle('is-down', held.right.size > 0);
  buttons.row.classList.toggle('is-down', held.right.size > 0);
}

function releaseAll() {
  held.left.clear();
  held.right.clear();
  refresh();
}

function bindHold(button, side) {
  button.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    // Bỏ capture mặc định để trượt ngón ra ngoài thì nhận pointerleave
    if (button.hasPointerCapture(e.pointerId)) button.releasePointerCapture(e.pointerId);
    if (!locked) held[side].add(e.pointerId);
    refresh();
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
    button.addEventListener(type, (e) => {
      held[side].delete(e.pointerId);
      refresh();
    });
  }
}

/** Bấm một lần: dùng pointer event để vẫn ăn khi ngón khác đang giữ nút đi. */
function bindPress(button, event, action) {
  button.addEventListener(event, action);
  button.addEventListener('click', (e) => e.detail === 0 && action()); // Enter từ bàn phím
}

const interact = () => !locked && onInteract?.();

/** Nút Xem thiệp ngay: hỏi lại bằng hộp xác nhận, khoá di chuyển trong lúc hỏi. */
async function askSkip() {
  if (isConfirmOpen() || !onSkip) return;
  const wasLocked = locked;
  lockControls(true);
  const yes = await showConfirm({
    message: 'Bỏ qua câu chuyện và xem thiệp?',
    confirmText: 'Xem thiệp',
    cancelText: 'Chơi tiếp',
  });
  lockControls(wasLocked);
  if (yes) onSkip?.();
}

function onKey(e) {
  if (isConfirmOpen() || e.target.closest?.('input, textarea, select') || buttons.skip.hidden) return; // ngoài scene chơi
  // Chế độ chèo: → (hoặc ↑) = chèo, không có lùi
  const keys = rowMode ? { ArrowRight: 'right', ArrowUp: 'right' } : { ArrowLeft: 'left', ArrowRight: 'right' };
  const side = buttons.left.hidden && buttons.row.hidden ? undefined : keys[e.code]; // nút đi đang ẩn → phím đi cũng tắt
  if (!side && e.code !== 'Space') return;
  e.preventDefault();
  if (e.type === 'keyup') held[side]?.delete('key');
  else if (side && !locked) held[side].add('key');
  else if (e.code === 'Space' && !e.repeat) interact();
  refresh();
}

export function initControls() {
  buttons = {
    left: createButton('ctl--round', arrowIcon(-1), 'Lùi', 'bottom-left'),
    right: createButton('ctl--round', arrowIcon(1), 'Tới', 'bottom-left'),
    row: createButton('ctl--pill ctl--row', rowContent(), 'Chèo thuyền (giữ để chèo)', 'bottom-left'),
    interact: createButton('ctl--pill ctl--interact', '', 'Tương tác', 'bottom-right'),
    skip: createButton('ctl--pill ctl--skip', 'Xem thiệp ngay ›', 'Bỏ qua câu chuyện, xem thiệp', 'top-right'),
  };
  bindHold(buttons.left, 'left');
  bindHold(buttons.right, 'right');
  bindHold(buttons.row, 'right');
  bindPress(buttons.interact, 'pointerdown', interact);
  bindPress(buttons.skip, 'pointerup', askSkip);

  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  window.addEventListener('blur', releaseAll);
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault()); // pinch-zoom iOS
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  controls.hide();
}

export const controls = {
  get direction() {
    if (locked) return 0;
    return (held.right.size ? 1 : 0) - (held.left.size ? 1 : 0);
  },

  /** Hiện nút đi (◀ ▶, hoặc nút "Chèo" khi row: true; move: false = ẩn nút đi) + Bỏ qua (scene chơi). */
  show({ skip, row = false, move = true } = {}) {
    onSkip = skip ?? null;
    rowMode = row;
    releaseAll();
    buttons.left.hidden = buttons.right.hidden = row || !move;
    buttons.row.hidden = !row || !move;
    buttons.skip.hidden = !skip;
  },

  hide() {
    releaseAll();
    this.hideInteract();
    buttons.left.hidden = buttons.right.hidden = buttons.row.hidden = buttons.skip.hidden = true;
  },

  showInteract(label, handler) {
    const button = buttons.interact;
    clearTimeout(hideTimer);
    onInteract = handler;
    button.textContent = label;
    button.setAttribute('aria-label', label);
    if (button.hidden) {
      button.hidden = false;
      void button.offsetWidth; // chốt trạng thái ẩn rồi mới thêm class để transition chạy
    }
    button.classList.add('is-visible');
  },

  hideInteract() {
    const button = buttons.interact;
    onInteract = null;
    button.classList.remove('is-visible');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => (button.hidden = true), 200); // đợi transition xong
  },

  releaseAll,
};

/** Khoá di chuyển và ✋ khi đang thoại. Nút Bỏ qua vẫn dùng được. */
export function lockControls(value) {
  locked = value;
  if (value) releaseAll();
  for (const key of ['left', 'right', 'row', 'interact']) buttons[key].disabled = value;
}