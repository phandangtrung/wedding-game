// Xem ảnh: phóng từ vị trí vật thể ra giữa màn hình + caption. Chạm / Space / Esc để đóng (thu về chỗ cũ).
import { mountUI, setUIState, hasUIState } from './overlay.js';
import { reducedMotion } from '../game/fx/motion.js';
import './story.css';

const ZOOM_MS = 420;
const OPEN_GUARD_MS = 250;

/** Transform đưa khung ảnh (đã căn giữa) về đúng hình chữ nhật `from` (px trong #ui). */
function transformFrom(card, from) {
  // Theo layout (offset*), không theo getBoundingClientRect – màn dọc thì cả khung game bị xoay 90° (orientation.js)
  const width = card.offsetWidth;
  const height = card.offsetHeight;
  const scale = Math.min(from.width / width, from.height / height);
  const dx = from.x + from.width / 2 - (card.offsetLeft + width / 2);
  const dy = from.y + from.height / 2 - (card.offsetTop + height / 2);
  return `translate(${dx}px, ${dy}px) scale(${scale})`;
}

/**
 * src: đường dẫn ảnh; caption: chữ dưới ảnh; from: { x, y, width, height } trong #ui (tuỳ chọn);
 * aspect: rộng / cao của ảnh (mặc định 1 = khung vuông). Ảnh dọc (ảnh cầu hôn) thì khung dọc theo, không bị cắt.
 */
export function showPhoto({ src, caption, from, aspect = 1 }) {
  return new Promise((resolve) => {
    setUIState('is-modal', true);
    const layer = document.createElement('div');
    layer.className = 'story-layer photo-viewer';
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-label', caption ?? 'Ảnh');

    const card = document.createElement('figure');
    card.className = 'photo-viewer__card';
    const frame = document.createElement('div');
    frame.className = 'photo-viewer__frame';
    const ratio = Math.min(2, Math.max(0.4, aspect || 1));
    frame.style.setProperty('--ratio', String(ratio));
    if (ratio < 0.95) frame.style.setProperty('--max-h', '64cqh');
    const img = document.createElement('img');
    img.className = 'photo-viewer__img';
    img.alt = caption ?? '';
    img.addEventListener('error', () => {
      // Chưa có ảnh thật: hiện thẻ chờ thay vì ảnh vỡ
      const empty = document.createElement('div');
      empty.className = 'photo-viewer__empty';
      empty.textContent = 'Ảnh đang được cập nhật 💌';
      img.replaceWith(empty);
    });
    img.src = src;
    frame.append(img);

    const text = document.createElement('figcaption');
    text.className = 'photo-viewer__caption';
    text.textContent = caption ?? '';
    const hint = document.createElement('div');
    hint.className = 'photo-viewer__hint';
    hint.textContent = 'Chạm để đóng';
    card.append(frame, text);
    layer.append(card, hint);
    const unmount = mountUI(layer);
    const openedAt = performance.now();
    const animate = from && !reducedMotion();

    if (animate) {
      card.style.transition = 'none';
      card.style.transform = transformFrom(card, from);
      card.style.opacity = '0.6';
      void card.offsetWidth;
      card.style.transition = `transform ${ZOOM_MS}ms cubic-bezier(.2,.8,.2,1), opacity ${ZOOM_MS}ms ease`;
      card.style.transform = 'none';
      card.style.opacity = '1';
    }
    requestAnimationFrame(() => layer.classList.add('is-open'));

    let closing = false;
    const close = (e) => {
      e?.preventDefault?.();
      if (closing || performance.now() - openedAt < OPEN_GUARD_MS || hasUIState('is-suspended')) return;
      closing = true;
      layer.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', onKey, true);
      layer.classList.remove('is-open');
      if (animate) {
        card.style.transform = transformFrom(card, from);
        card.style.opacity = '0';
      }
      setTimeout(() => {
        unmount();
        setUIState('is-modal', false);
        resolve();
      }, animate ? ZOOM_MS : 150);
    };
    const onKey = (e) => {
      if (!['Space', 'Enter', 'Escape'].includes(e.code) || document.querySelector('.dialog-backdrop')) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) close();
    };
    layer.addEventListener('pointerdown', close);
    window.addEventListener('keydown', onKey, true);
  });
}
