// Map key → file trong public/assets và preload theo scene.
import { getGender } from '../state.js';

const files = (folder, names) => Object.fromEntries(names.map((n) => [n, `assets/${folder}/${n}.webp`]));
const layers = (name) => [`${name}_far`, `${name}_mid`, `${name}_near`];
const walkFrames = (prefix) => [1, 2, 3, 4].map((i) => `${prefix}_walk_${i}`); // 1=contact phải, 2=passing, 3=contact trái, 4=passing
const TRAYS = ['tray_trau_cau', 'tray_banh_phu_the', 'tray_tra_mut', 'tray_ruou']; // mâm quả đã mở khăn
// Phu thê giao bái (Ceremony): 1 = đứng quay sang nhau, 2 = cúi đầu
const BOW_FRAMES = ['groom_bow_1', 'groom_bow_2', 'bride_bow_1', 'bride_bow_2'];
const HALLWAY_PHOTOS = [1, 2, 3, 4].map((i) => `hallway_${i}`); // 4 tranh chibi trên tường hành lang

export const ASSETS = {
  ...files('backgrounds', [
    ...layers('gate'), ...layers('school'), ...layers('hallway'), ...layers('river'), ...layers('ceremony'), 'stage',
  ]),
  ...files('characters', [
    'groom_idle', 'groom_wave', 'groom_big_smile', 'bride_idle', 'bride_wave', 'bride_big_smile',
    'couple_wave', 'couple_pose', ...BOW_FRAMES,
    'guest_male_idle', ...walkFrames('guest_male'), 'guest_male_boat',
    'guest_female_idle', ...walkFrames('guest_female'), 'guest_female_boat',
    'mimi_avatar', ...walkFrames('mimi'), 'mimi_happy', 'mimi_jump', 'mimi_surprised', 'mimi_cry', 'mimi_wave',
  ]),
  // Chưa có mimi_idle.webp: tạm dùng ảnh happy. Có file riêng thì sửa dòng này.
  mimi_idle: 'assets/characters/mimi_happy.webp',
  ...files('objects', [
    'frame_small', 'frame_gold', 'key', 'flower_pot', 'gate_closed', 'gate_open', 'boat', 'oar', 'ring',
    ...TRAYS, 'tray_closed', 'lantern', 'song_hy', 'petal_red', 'petal_white',
  ]),
  ...files('photos', [...HALLWAY_PHOTOS, 'real_school', 'real_proposal']),
};

const MIMI = [...['idle', 'happy', 'jump', 'surprised', 'cry', 'wave'].map((n) => `mimi_${n}`), ...walkFrames('mimi')];
const guest = (...poses) => poses.map((p) => `guest_${getGender()}_${p}`);
const actors = () => [...guest('idle', 'walk_1', 'walk_2', 'walk_3', 'walk_4'), ...MIMI];

const SCENE_ORDER = ['Gate', 'School', 'Hallway', 'River', 'Ceremony', 'Stage'];
const SCENE_ASSETS = {
  Gate: () => [...layers('gate'), ...actors()],
  School: () => [...layers('school'), ...actors(), 'real_school'],
  Hallway: () => [...layers('hallway'), ...actors(), 'frame_small', ...HALLWAY_PHOTOS, 'key', 'flower_pot', 'gate_closed', 'gate_open'],
  // guest_*_boat đã có sẵn thuyền + mái chèo nên chưa cần boat / oar riêng
  River: () => [...layers('river'), ...actors(), ...guest('boat'), 'ring', 'real_proposal'],
  Ceremony: () => [
    ...layers('ceremony'), ...actors(), 'groom_idle', 'bride_idle', ...BOW_FRAMES, 'tray_closed', ...TRAYS,
    'lantern', 'song_hy', 'petal_red', 'petal_white',
  ],
  Stage: () => ['stage', 'couple_wave', 'couple_pose', ...guest('idle'), ...MIMI, 'petal_red', 'petal_white'],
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