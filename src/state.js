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

// Mimi luôn xưng "em"; gọi khách bằng anh/chị/cô/chú. Không dùng "bạn": thiếu hoặc là "bạn" → anh/chị theo giới tính.
const HONORIFICS = ['anh', 'chị', 'cô', 'chú'];

/** Chỉ khi chạy dev: thử cá nhân hoá bằng ?name=Lan&honorific=cô&gender=female (bản build bỏ qua). */
function devPreview(key) {
  return import.meta.env.DEV ? new URLSearchParams(window.location.search).get(key) : null;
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

/** ?debug=1: vẽ đường mặt đất để căn chỉnh. */
export const DEBUG = new URLSearchParams(window.location.search).get('debug') === '1';