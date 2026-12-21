// Trạng thái dùng chung giữa các scene và lớp UI.

/** Đọc ?code=... và chỉ chấp nhận ký tự an toàn (chữ, số, _ , -). */
function readInviteCode() {
  const raw = new URLSearchParams(window.location.search).get('code');
  const code = raw?.trim() ?? '';
  return /^[A-Za-z0-9_-]{1,32}$/.test(code) ? code : null;
}

export const state = {
  code: readInviteCode(),
  guest: null, // { name, gender, honorific, side, status } - lấy từ Apps Script ở bước sau
};

/** 'male' | 'female'. Khi dev có thể thử bằng ?gender=female. */
export function getGender() {
  const preview = import.meta.env.DEV && new URLSearchParams(window.location.search).get('gender');
  return (state.guest?.gender ?? preview) === 'female' ? 'female' : 'male';
}

/** ?debug=1: vẽ đường mặt đất để căn chỉnh. */
export const DEBUG = new URLSearchParams(window.location.search).get('debug') === '1';