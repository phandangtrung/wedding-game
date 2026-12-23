// Âm thanh của game: nhạc nền + hiệu ứng (sfx.js) dùng chung một AudioContext và một nút ♪ Bật/Tắt.
// Nhạc nền là thẻ Audio nằm ngoài Phaser; mỗi scene một bài (setSceneMusic), đổi scene thì crossfade.
// Trình duyệt mobile chặn autoplay: chỉ tạo AudioContext + phát sau lần chạm/nhấn đầu tiên.
import { mountUI } from './overlay.js';
import './controls.css';

// Mỗi scene một bài (scripts/make-bgm.mjs tạo bgm_<scene>.m4a). Thử lần lượt:
//   bgm_<scene>.mp3 (bài bạn tự đặt cho scene đó) → bgm.mp3 (bài bạn đặt cho cả game)
//   → bgm_<scene>.m4a (bản tự soạn) → bgm_gate.m4a (dự phòng).
// Đường dẫn tương đối như assets.js (vite base './').
const sourcesFor = (scene) => [
  `assets/audio/bgm_${scene}.mp3`,
  'assets/audio/bgm.mp3',
  `assets/audio/bgm_${scene}.m4a`,
  'assets/audio/bgm_gate.m4a',
];
const VOLUME = 0.2; // nhạc nền nhỏ để hiệu ứng (sfx.js) nghe rõ
const FADE_IN_MS = 1000;
const FADE_OUT_MS = 300;
const CROSSFADE_OUT_MS = 800; // đổi scene: bài cũ nhỏ dần, bài mới lớn dần (FADE_IN_MS)
const STORE_KEY = 'wedding.bgm'; // 'on' | 'off' – tắt là tắt cả nhạc nền lẫn hiệu ứng
const UNLOCK_EVENTS = ['pointerup', 'touchend', 'keydown', 'click'];

let context = null; // Web Audio: chỉnh âm lượng được cả trên iOS (audio.volume ở iOS bị bỏ qua) + phát hiệu ứng
let enabled = readPreference();
let unlocked = false; // đã có lần chạm đầu tiên và phát được nhạc
let wantedSrc = null; // bài của scene hiện tại (null: chưa dò xong / không có file)
let current = null; // kênh đang phát (hoặc sẽ phát sau lần chạm đầu)
let button = null;
let sceneToken = 0;
const channels = new Map(); // src → kênh { audio, gain, level, frame, broken } – giữ lại để quay về scene cũ phát tiếp
const lookups = new Map(); // scene → Promise<src|null>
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

/** Kênh phát cho một file: thẻ Audio → gain riêng (để 2 bài crossfade được). */
function channelFor(src) {
  let channel = channels.get(src);
  if (channel) return channel;
  const audio = new Audio(src);
  audio.loop = true;
  audio.preload = 'auto';
  channel = { src, audio, gain: null, level: 0, frame: 0, broken: false };
  audio.addEventListener('error', () => {
    channel.broken = true;
    console.warn('[audio] Không phát được nhạc nền:', src);
  });
  if (context) {
    try {
      channel.gain = context.createGain();
      channel.gain.gain.value = 0;
      context.createMediaElementSource(audio).connect(channel.gain).connect(context.destination);
    } catch {
      channel.gain = null;
    }
  }
  setLevel(channel, 0);
  channels.set(src, channel);
  return channel;
}

function setLevel(channel, value) {
  channel.level = value;
  if (channel.gain) channel.gain.gain.value = value;
  else channel.audio.volume = value;
}

function fadeTo(channel, target, duration, done) {
  cancelAnimationFrame(channel.frame);
  const from = channel.level;
  const startedAt = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - startedAt) / duration);
    setLevel(channel, from + (target - from) * k);
    if (k < 1) channel.frame = requestAnimationFrame(step);
    else done?.();
  };
  channel.frame = requestAnimationFrame(step);
}

function fadeOutAndPause(channel, duration) {
  fadeTo(channel, 0, duration, () => channel.audio.pause());
}

/** Phát bài của scene hiện tại (nếu được phép); bài khác đang phát thì nhỏ dần rồi dừng. */
async function playWanted() {
  if (!enabled || !wantedSrc || !context) return false; // chưa chạm lần nào / chưa dò xong file
  const channel = channelFor(wantedSrc);
  if (channel.broken) return false;
  if (current && current !== channel) fadeOutAndPause(current, CROSSFADE_OUT_MS);
  current = channel;
  try {
    await channel.audio.play();
  } catch {
    return false; // bị chặn autoplay: thử lại ở lần chạm sau
  }
  if (current !== channel) return true; // đã đổi scene trong lúc chờ play()
  unlocked = true;
  fadeTo(channel, VOLUME, FADE_IN_MS);
  return true;
}

/**
 * Đổi nhạc theo scene (gọi khi scene bắt đầu / được đánh thức). Cùng file với bài đang phát thì không làm gì,
 * quay lại scene cũ thì bài cũ phát tiếp từ chỗ dừng.
 */
export function setSceneMusic(scene) {
  const key = String(scene).toLowerCase();
  const token = ++sceneToken;
  if (!lookups.has(key)) lookups.set(key, findAudioFile(sourcesFor(key)));
  lookups.get(key).then((src) => {
    if (token !== sceneToken) return; // đã sang scene khác
    if (!src) {
      console.warn(`[audio] Không có nhạc nền cho scene ${scene} – chỉ còn hiệu ứng âm thanh`);
      wantedSrc = null;
      if (current) fadeOutAndPause(current, CROSSFADE_OUT_MS);
      current = null;
      return;
    }
    if (src === wantedSrc && current?.src === src && !current.audio.paused) return;
    wantedSrc = src;
    if (unlocked || context) playWanted();
  });
}

function onGesture() {
  const ctx = ensureContext();
  ctx?.resume?.().catch(() => {}); // không await: chỉ resolve khi đã có thao tác người dùng
  if (unlocked || !enabled) return ctx && removeUnlock();
  playWanted().then((ok) => ok && removeUnlock());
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
    playWanted();
  } else if (current) {
    fadeOutAndPause(current, FADE_OUT_MS);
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

  for (const type of UNLOCK_EVENTS) window.addEventListener(type, onGesture, true);

  // Ẩn tab thì dừng, quay lại thì phát tiếp nếu đang bật
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      current?.audio.pause();
      context?.suspend?.().catch(() => {});
      return;
    }
    context?.resume?.().catch(() => {});
    if (current && unlocked && enabled) {
      setLevel(current, 0);
      current.audio.play().catch(() => {});
      fadeTo(current, VOLUME, 400);
    }
  });
}
