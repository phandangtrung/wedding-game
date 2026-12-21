// Map key → file trong public/assets và preload theo scene.
import { getGender } from '../state.js';

const files = (folder, names) => Object.fromEntries(names.map((n) => [n, `assets/${folder}/${n}.webp`]));
const layers = (name) => [`${name}_far`, `${name}_mid`, `${name}_near`];

export const ASSETS = {
  ...files('backgrounds', [...layers('gate'), ...layers('school'), ...layers('hallway'), ...layers('river'), 'stage']),
  // Tên file lễ cưới đang viết sai chính tả, key trong code thì viết đúng
  ceremony_far: 'assets/backgrounds/ceremory_far.webp',
  ceremony_mid: 'assets/backgrounds/ceremory_mid.webp',
  ceremony_near: 'assets/backgrounds/cermory_near.webp',
  ...files('characters', [
    'groom_idle', 'groom_wave', 'groom_big-smile', 'bride_idle', 'bride_wave', 'bride_big-smile',
    'couple_wave', 'groom-and-bride-pose-1',
    'guest_male_idle', 'guest_male_walk', 'guest_male_boat',
    'guest_female_idle', 'guest_female_walk', 'guest_female_boat',
    'mimi_avatar', 'mimi_walk', 'mimi_happy', 'mimi_jump', 'mimi_surprised', 'mimi_cry', 'mimi_wave',
  ]),
  // Chưa có mimi_idle.webp: tạm dùng ảnh happy. Có file riêng thì sửa dòng này.
  mimi_idle: 'assets/characters/mimi_happy.webp',
  ...files('objects', [
    'areca', 'cake', 'close', 'covered', 'key', 'lantern', 'open', 'pental_red_and_white',
    'rectangle', 'ring', 'song_hy', 'square', 'tea-candy',
  ]),
  ...files('photos', ['beach', 'cook', 'drive', 'student']),
};

const MIMI = ['idle', 'walk', 'happy', 'jump', 'surprised', 'cry', 'wave'].map((n) => `mimi_${n}`);
const guest = (...poses) => poses.map((p) => `guest_${getGender()}_${p}`);
const actors = () => [...guest('idle', 'walk'), ...MIMI];

const SCENE_ORDER = ['Gate', 'School', 'Hallway', 'River', 'Ceremony', 'Stage'];
const SCENE_ASSETS = {
  Gate: () => [...layers('gate'), ...actors()],
  School: () => [...layers('school'), ...actors(), 'student'],
  Hallway: () => [...layers('hallway'), ...actors(), 'key', 'open', 'close'],
  River: () => [...layers('river'), ...actors(), ...guest('boat'), 'ring'],
  Ceremony: () => [
    ...layers('ceremony'), ...actors(), 'groom_idle', 'bride_idle', 'areca', 'cake', 'covered',
    'tea-candy', 'square', 'rectangle', 'lantern', 'song_hy', 'pental_red_and_white',
  ],
  Stage: () => ['stage', 'couple_wave', 'groom-and-bride-pose-1', 'groom_wave', 'bride_wave'],
};

const missing = new Set(); // không tải lại file đã lỗi

/** Gọi trong preload(): nạp ảnh của scene này và scene kế tiếp. */
export function preloadScene(scene, name) {
  const next = SCENE_ORDER[SCENE_ORDER.indexOf(name) + 1];
  const keys = [name, next].flatMap((n) => SCENE_ASSETS[n]?.() ?? []);
  const queued = [...new Set(keys)].filter((k) => !scene.textures.exists(k) && !missing.has(k));
  queued.forEach((key) => scene.load.image(key, ASSETS[key]));

  // Kiểm tra sau khi tải: bắt được cả 404 lẫn file hỏng
  scene.load.once('complete', () => {
    for (const key of queued.filter((k) => !scene.textures.exists(k))) {
      missing.add(key);
      console.warn(`[assets] Thiếu hoặc lỗi file "${ASSETS[key]}" (key: ${key})`);
    }
  });
}