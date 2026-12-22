// Chiều cao cố định, chiều rộng co giãn theo tỉ lệ màn hình để luôn phủ kín.
export const GAME_HEIGHT = 720;
export const BASE_WIDTH = 1280; // 16:9, dùng làm mốc bố cục
export const MIN_WIDTH = 960; // 4:3 (iPad)
export const MAX_WIDTH = 1680; // 21:9

export const COLORS = {
  red: 0xc8102e,
  white: 0xffffff,
  gold: 0xe8b04b,
  lamp: 0xffd58a, // ánh đèn vàng ấm
  night: 0x2a0a12,
};

/** Đường mặt đất của từng scene, tỉ lệ theo chiều cao 720 (0 = đỉnh, 1 = đáy). */
export const GROUND_Y = {
  Gate: 0.86,
  School: 0.86,
  Hallway: 0.86,
  River: 0.86,
  Ceremony: 0.86,
};

/** Walk 4 frame đổi theo quãng đường (px), không theo thời gian. */
export const STEP_PX = 28; // đi đủ bấy nhiêu px thì sang frame kế (1→2→3→4→1)
export const WALK_LIFT_PX = 2; // frame 2 và 4 nhấc lên (chỉ hiển thị, không đổi y vật lý)
export const SPEED_BOOST = 0.1;
/** Đặt true sau khi thêm public/assets/objects/gate_door.webp; false thì cửa Gate vẽ bằng placeholder. */
export const GATE_DOOR_ASSET = false;

/** Tinh chỉnh dáng đi. */
export const ACTORS = {
  player: {
    height: 220, // chiều cao trong game (px)
    shadowWidth: 110,
    fadeMs: 120, // cross-fade khi đổi cảm xúc (walk/idle đổi ngay, không fade)
    shadowShrink: 0.15, // bóng co bao nhiêu khi nhún lên
  },
  mimi: {
    height: 120,
    shadowWidth: 70,
    fadeMs: 120,
    shadowShrink: 0.2,
  },
};