// Nhạc nền xuyên suốt các scene. Dùng thẻ Audio nằm ngoài Phaser nên đổi scene không bị phát lại từ đầu.
// Trình duyệt mobile chặn autoplay: chỉ bắt đầu sau lần chạm/nhấn đầu tiên.
import { mountUI } from './overlay.js';
import './controls.css';

const SRC = 'assets/audio/bgm.mp3'; // đường dẫn tương đối như assets.js (vite base './')
const VOLUME = 0.4;
const FADE_IN_MS = 1000;
const FADE_OUT_MS = 300;
const STORE_KEY = 'wedding.bgm'; // 'on' | 'off'
const UNLOCK_EVENTS = ['pointerup', 'touchend', 'keydown', 'click'];

let audio = null;
let context = null; // Web Audio để chỉnh âm lượng được cả trên iOS (audio.volume ở iOS bị bỏ qua)
let gain = null;
let level = 0;
let frame = 0;
let enabled = readPreference();
let started = false;
let unavailable = false; // chưa có file bgm.mp3 hoặc file lỗi
let button = null;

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

function ensureAudio() {
  if (audio) return audio;
  audio = new Audio(SRC);
  audio.loop = true;
  audio.preload = 'auto';
  audio.addEventListener('error', () => {
    unavailable = true;
    removeUnlock();
    refreshButton();
  });
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (AudioContextClass) {
    try {
      context = new AudioContextClass();
      gain = context.createGain();
      gain.gain.value = 0;
      context.createMediaElementSource(audio).connect(gain).connect(context.destination);
    } catch {
      context = gain = null;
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

async function play() {
  if (unavailable || !enabled) return false;
  const element = ensureAudio();
  context?.resume?.().catch(() => {}); // không await: chỉ resolve khi đã có thao tác người dùng
  try {
    await element.play();
  } catch {
    return false; // bị chặn autoplay hoặc chưa có file: thử lại ở lần chạm sau
  }
  started = true;
  fadeTo(VOLUME, FADE_IN_MS);
  return true;
}

function onFirstGesture() {
  if (started || unavailable) return removeUnlock();
  play().then((ok) => ok && removeUnlock());
}

function removeUnlock() {
  for (const type of UNLOCK_EVENTS) window.removeEventListener(type, onFirstGesture, true);
}

function toggle() {
  enabled = !enabled;
  savePreference();
  refreshButton();
  if (enabled) play();
  else if (audio) fadeTo(0, FADE_OUT_MS, () => audio.pause());
}

function refreshButton() {
  if (!button) return;
  button.hidden = unavailable; // không có file nhạc thì không cần nút
  button.textContent = enabled ? '♪ Bật' : '♪ Tắt';
  button.classList.toggle('is-off', !enabled);
  button.setAttribute('aria-pressed', String(enabled));
  button.setAttribute('aria-label', enabled ? 'Tắt nhạc nền' : 'Bật nhạc nền');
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

  for (const type of UNLOCK_EVENTS) window.addEventListener(type, onFirstGesture, true);

  // Ẩn tab thì dừng, quay lại thì phát tiếp nếu đang bật
  document.addEventListener('visibilitychange', () => {
    if (!audio || !started) return;
    if (document.hidden) {
      audio.pause();
    } else if (enabled) {
      setLevel(0);
      audio.play().catch(() => {});
      fadeTo(VOLUME, 400);
    }
  });
}