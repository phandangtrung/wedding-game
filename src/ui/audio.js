// Âm thanh của game: nhạc nền + hiệu ứng (sfx.js) dùng chung một AudioContext và một nút ♪ Bật/Tắt.
// Nhạc nền là thẻ Audio nằm ngoài Phaser nên đổi scene không bị phát lại từ đầu.
// Trình duyệt mobile chặn autoplay: chỉ tạo AudioContext + phát sau lần chạm/nhấn đầu tiên.
import { mountUI } from './overlay.js';
import './controls.css';

// Thử lần lượt: bgm.mp3 (bài bạn tự đặt) rồi bgm.m4a (bản hộp nhạc tạo bởi npm run make-bgm).
// Đường dẫn tương đối như assets.js (vite base './').
const SOURCES = ['assets/audio/bgm.mp3', 'assets/audio/bgm.m4a'];
const VOLUME = 0.2; // nhạc nền nhỏ để hiệu ứng (sfx.js) nghe rõ
const FADE_IN_MS = 1000;
const FADE_OUT_MS = 300;
const STORE_KEY = 'wedding.bgm'; // 'on' | 'off' – tắt là tắt cả nhạc nền lẫn hiệu ứng
const UNLOCK_EVENTS = ['pointerup', 'touchend', 'keydown', 'click'];

let audio = null;
let context = null; // Web Audio: chỉnh âm lượng được cả trên iOS (audio.volume ở iOS bị bỏ qua) + phát hiệu ứng
let gain = null;
let level = 0;
let frame = 0;
let enabled = readPreference();
let started = false;
let bgmMissing = false; // không có file nhạc nào hoặc file lỗi (hiệu ứng vẫn chạy)
let source = null; // file nhạc dùng được (dò lúc khởi động)
let button = null;
const unlockListeners = new Set();

function readPreference() {
  try {
    return localStorage.getItem(STORE_KEY) !== 'off';
  } catch {
    return true;
  }
}

function savePreference() {
  try {
    localStorage.setItem(STORE_KEY, enabled ? 'on' : 'off');
  } catch {
    // chế độ riêng tư: bỏ qua
  }
}

/** Bật âm thanh? (nút ♪) – hiệu ứng kiểm tra trước khi phát. */
export const isSoundOn = () => enabled;

/** AudioContext đang chạy, hoặc null (chưa có lần chạm đầu tiên / tab đang ẩn / trình duyệt không hỗ trợ). */
export function getAudioContext() {
  return context?.state === 'running' ? context : null;
}

/** Gọi fn(context) ngay khi AudioContext sẵn sàng (sfx.js dùng để nạp file ghi âm tuỳ chọn). */
export function onAudioUnlocked(fn) {
  if (context) fn(context);
  else unlockListeners.add(fn);
}

/**
 * Tìm file có thật. Phải kiểm tra content-type: dev server của Vite trả về index.html (200, text/html)
 * cho file không tồn tại, nên chỉ xem res.ok là không đủ.
 */
export async function findAudioFile(candidates) {
  for (const src of candidates) {
    try {
      const res = await fetch(src, { method: 'HEAD' });
      if (res.ok && (res.headers.get('content-type') ?? '').startsWith('audio/')) return src;
    } catch {
      // mạng lỗi: thử file kế
    }
  }
  return null;
}

/** Tạo AudioContext trong lúc người dùng chạm (bắt buộc với iOS). */
function ensureContext() {
  if (context) return context;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  try {
    context = new AudioContextClass();
  } catch {
    return null;
  }
  unlockListeners.forEach((fn) => fn(context));
  unlockListeners.clear();
  return context;
}

function ensureAudio() {
  if (audio) return audio;
  audio = new Audio(source);
  audio.loop = true;
  audio.preload = 'auto';
  audio.addEventListener('error', () => {
    bgmMissing = true;
    console.warn('[audio] Không phát được nhạc nền:', source);
  });
  if (context) {
    try {
      gain = context.createGain();
      gain.gain.value = 0;
      context.createMediaElementSource(audio).connect(gain).connect(context.destination);
    } catch {
      gain = null;
    }
  }
  setLevel(0);
  return audio;
}

function setLevel(value) {
  level = value;
  if (gain) gain.gain.value = value;
  else if (audio) audio.volume = value;
}

function fadeTo(target, duration, done) {
  cancelAnimationFrame(frame);
  const from = level;
  const startedAt = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - startedAt) / duration);
    setLevel(from + (target - from) * k);
    if (k < 1) frame = requestAnimationFrame(step);
    else done?.();
  };
  frame = requestAnimationFrame(step);
}

async function playMusic() {
  if (bgmMissing || !enabled || !source) return false; // chưa dò xong file: thử lại ở lần chạm sau
  const element = ensureAudio();
  try {
    await element.play();
  } catch {
    return false; // bị chặn autoplay: thử lại ở lần chạm sau
  }
  started = true;
  fadeTo(VOLUME, FADE_IN_MS);
  return true;
}

function onGesture() {
  const ctx = ensureContext();
  ctx?.resume?.().catch(() => {}); // không await: chỉ resolve khi đã có thao tác người dùng
  if (started || bgmMissing || !enabled) return ctx && removeUnlock();
  playMusic().then((ok) => ok && removeUnlock());
}

function removeUnlock() {
  for (const type of UNLOCK_EVENTS) window.removeEventListener(type, onGesture, true);
}

function toggle() {
  enabled = !enabled;
  savePreference();
  refreshButton();
  if (enabled) {
    ensureContext()?.resume?.().catch(() => {});
    playMusic();
  } else if (audio) {
    fadeTo(0, FADE_OUT_MS, () => audio.pause());
  }
}

function refreshButton() {
  if (!button) return;
  button.textContent = enabled ? '♪ Bật' : '♪ Tắt';
  button.classList.toggle('is-off', !enabled);
  button.setAttribute('aria-pressed', String(enabled));
  button.setAttribute('aria-label', enabled ? 'Tắt âm thanh' : 'Bật âm thanh');
}

export function initAudio() {
  button = document.createElement('button');
  button.type = 'button';
  button.className = 'ctl ctl--pill ctl--skip ctl--music';
  button.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  button.addEventListener('pointerup', toggle);
  button.addEventListener('click', (e) => e.detail === 0 && toggle()); // Enter từ bàn phím
  mountUI(button, 'top-right');
  refreshButton();

  findAudioFile(SOURCES).then((found) => {
    source = found;
    if (!found) {
      bgmMissing = true;
      console.warn('[audio] Không có public/assets/audio/bgm.mp3 hoặc bgm.m4a – chỉ còn hiệu ứng âm thanh');
    }
  });

  for (const type of UNLOCK_EVENTS) window.addEventListener(type, onGesture, true);

  // Ẩn tab thì dừng, quay lại thì phát tiếp nếu đang bật
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      audio?.pause();
      context?.suspend?.().catch(() => {});
      return;
    }
    context?.resume?.().catch(() => {});
    if (audio && started && enabled) {
      setLevel(0);
      audio.play().catch(() => {});
      fadeTo(VOLUME, 400);
    }
  });
}
