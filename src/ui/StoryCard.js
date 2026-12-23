// Màn tối + một câu chữ viết tay hiện dần ở giữa (khoảnh khắc cầu hôn ở River...).
// Màn tối giữ nguyên cho tới khi close() → có thể mở ảnh (PhotoViewer) đè lên trên rồi mới đóng.
import { mountUI, setUIState, hasUIState } from './overlay.js';
import { reducedMotion } from '../game/fx/motion.js';
import './story.css';

const FADE_MS = 700;
const OPEN_GUARD_MS = 600;

/**
 * Hiện màn tối + chữ. Trả về { shown, close }:
 *  - shown: Promise xong khi chữ đã hiện đủ holdMs (hoặc khách chạm / Space / Enter để đi tiếp sớm);
 *  - close(): làm mờ màn tối rồi gỡ khỏi trang (Promise).
 */
export function showStoryText(text, { holdMs = 2800 } = {}) {
  setUIState('is-modal', true);
  const layer = document.createElement('div');
  layer.className = 'story-layer story-card';
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-label', text);
  const line = document.createElement('p');
  line.className = 'story-card__text';
  line.textContent = text;
  layer.append(line);
  const unmount = mountUI(layer);
  const openedAt = performance.now();
  requestAnimationFrame(() => layer.classList.add('is-open'));

  let finishShown;
  const shown = new Promise((resolve) => (finishShown = resolve));
  const fade = reducedMotion() ? 0 : FADE_MS;
  let timer = setTimeout(done, fade + holdMs);

  function done() {
    clearTimeout(timer);
    layer.removeEventListener('pointerdown', skip);
    window.removeEventListener('keydown', onKey, true);
    line.classList.add('is-leaving'); // chữ mờ đi, màn tối ở lại
    setTimeout(finishShown, reducedMotion() ? 0 : 400);
  }
  function skip(e) {
    e?.preventDefault?.();
    if (performance.now() - openedAt < OPEN_GUARD_MS || hasUIState('is-suspended')) return;
    done();
  }
  function onKey(e) {
    if (!['Space', 'Enter'].includes(e.code)) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) skip();
  }
  layer.addEventListener('pointerdown', skip);
  window.addEventListener('keydown', onKey, true);

  const close = () =>
    new Promise((resolve) => {
      layer.classList.remove('is-open');
      setTimeout(() => {
        unmount();
        setUIState('is-modal', false);
        resolve();
      }, fade);
    });
  return { shown, close };
}
