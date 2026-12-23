// Trạng thái dùng chung giữa các scene và lớp UI.
import { IS_DEBUG } from './game/config.js';
import { fetchGuest } from './api.js';

/** Đọc ?code=... và chỉ chấp nhận ký tự an toàn (chữ, số, _ , -). */
function readInviteCode() {
  const raw = new URLSearchParams(window.location.search).get('code');
  const code = raw?.trim() ?? '';
  return /^[A-Za-z0-9_-]{1,32}$/.test(code) ? code : null;
}

export const state = {
  code: readInviteCode(),
  guest: null, // { name, gender, honorific, side, status } – từ Apps Script (loadGuest)
  /** none: không có code · loading · ok · invalid: code sai · error: lỗi mạng/máy chủ (vẫn chơi được, Stage cho thử lại) */
  guestStatus: 'none',
};

const LOAD_GUEST_MAX_MS = 6000; // Boot không chờ quá lâu: quá hạn thì vào game như khách không tên

/** Lấy thông tin khách theo ?code= (BootScene gọi trước khi vào Gate). Không bao giờ reject. */
export async function loadGuest({ maxMs = LOAD_GUEST_MAX_MS } = {}) {
  if (!state.code) return (state.guestStatus = 'none');
  state.guestStatus = 'loading';
  const timeout = new Promise((resolve) => setTimeout(() => resolve('timeout'), maxMs));
  try {
    const guest = await Promise.race([fetchGuest(state.code), timeout]);
    if (guest === 'timeout') return (state.guestStatus = 'error');
    state.guest = guest;
    return (state.guestStatus = 'ok');
  } catch (err) {
    state.guestStatus = err?.code === 'not_found' ? 'invalid' : 'error';
    if (state.guestStatus === 'error') console.warn('[guest] không tải được thông tin khách:', err?.code);
    return state.guestStatus;
  }
}

/** Đã xác nhận tham dự (RSVP xong) → cập nhật để Stage hiện trạng thái mới. */
export function markJoined() {
  if (state.guest) state.guest.status = 'joined';
}

/** Có mời hợp lệ (hiện nút Tham gia); không code / code sai → ẩn nút, hiện "Vui lòng mở bằng link mời riêng". */
export const hasInvite = () => state.guestStatus === 'ok' && Boolean(state.guest);

// Mimi luôn xưng "em"; gọi khách bằng anh/chị/cô/chú. Không dùng "bạn": thiếu hoặc là "bạn" → anh/chị theo giới tính.
const HONORIFICS = ['anh', 'chị', 'cô', 'chú'];

/** Chỉ mode debug: thử cá nhân hoá bằng ?name=Lan&honorific=cô&gender=female (mode release bỏ qua). */
function devPreview(key) {
  return IS_DEBUG ? new URLSearchParams(window.location.search).get(key) : null;
}

/** Tên + xưng hô dùng trong thoại. Không có khách (không code / code sai) → anh/chị theo giới tính, không tên. */
export function getGuest() {
  const honorific = state.guest?.honorific ?? devPreview('honorific');
  return {
    name: (state.guest?.name ?? devPreview('name') ?? '').trim(),
    honorific: HONORIFICS.includes(honorific) ? honorific : getGender() === 'female' ? 'chị' : 'anh',
  };
}

/** 'male' | 'female'. Khi dev có thể thử bằng ?gender=female. */
export function getGender() {
  return (state.guest?.gender ?? devPreview('gender')) === 'female' ? 'female' : 'male';
}

/** ?debug=1 (chỉ mode debug): vẽ đường mặt đất, vùng tương tác để căn chỉnh. */
export const DEBUG = IS_DEBUG && new URLSearchParams(window.location.search).get('debug') === '1';