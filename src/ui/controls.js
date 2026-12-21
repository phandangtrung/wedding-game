// Nút điều khiển DOM + phím tắt. Scene đọc controls.direction mỗi frame.
import { mountUI } from './overlay.js';
import './controls.css';

const held = { left: new Set(), right: new Set() }; // pointerId hoặc 'key' (multi-touch)
let locked = false;
let onInteract = null;
let onSkip = null;
let buttons = null;

function createButton(className, text, label, zone) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `ctl ${className}`;
  button.textContent = text;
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

const interact = () => !locked && !buttons.interact.hidden && onInteract?.();

function onKey(e) {
  if (e.target.closest?.('input, textarea, select') || buttons.left.hidden) return;
  const side = { ArrowLeft: 'left', ArrowRight: 'right' }[e.code];
  if (!side && e.code !== 'Space') return;
  e.preventDefault();
  if (e.type === 'keyup') held[side]?.delete('key');
  else if (side && !locked) held[side].add('key');
  else if (e.code === 'Space' && !e.repeat) interact();
  refresh();
}

export function initControls() {
  buttons = {
    left: createButton('ctl--round', '◀', 'Lùi', 'bottom-left'),
    right: createButton('ctl--round', '▶', 'Tới', 'bottom-left'),
    interact: createButton('ctl--round ctl--interact', '✋', 'Tương tác', 'bottom-right'),
    skip: createButton('ctl--skip', 'Bỏ qua → Xem thiệp', 'Bỏ qua, xem thiệp', 'top-right'),
  };
  bindHold(buttons.left, 'left');
  bindHold(buttons.right, 'right');
  bindPress(buttons.interact, 'pointerdown', interact);
  bindPress(buttons.skip, 'pointerup', () => onSkip?.());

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

  /** Hiện nút đi + Bỏ qua (scene chơi). */
  show({ skip } = {}) {
    onSkip = skip ?? null;
    buttons.left.hidden = buttons.right.hidden = false;
    buttons.skip.hidden = !skip;
  },

  hide() {
    releaseAll();
    this.hideInteract();
    buttons.left.hidden = buttons.right.hidden = buttons.skip.hidden = true;
  },

  showInteract(handler) {
    onInteract = handler;
    buttons.interact.hidden = false; // bỏ hidden là animation nảy chạy lại
  },

  hideInteract() {
    onInteract = null;
    buttons.interact.hidden = true;
  },

  releaseAll,
};

/** Khoá di chuyển và ✋ khi đang thoại. Nút Bỏ qua vẫn dùng được. */
export function lockControls(value) {
  locked = value;
  if (value) releaseAll();
  for (const key of ['left', 'right', 'interact']) buttons[key].disabled = value;
}