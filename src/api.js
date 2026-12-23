// Gọi Apps Script Web App (VITE_API_URL). Lỗi được đổi thành ApiError có câu thông báo thân thiện (tiếng Việt) để UI hiển thị.
// POST gửi text/plain (không phải application/json) để trình duyệt không gửi preflight CORS – Apps Script không trả lời OPTIONS.
// Thiếu VITE_API_URL (hoặc ?mock=1) + mode debug → dùng dữ liệu giả (code DEMO1234 / DEMO5678 / JOINED01) để thử giao diện không cần backend.
import { IS_DEBUG } from './game/config.js';

const API_URL = (import.meta.env.VITE_API_URL ?? '').trim();
const TIMEOUT_MS = 10000;
const GET_RETRIES = 1; // GET đọc dữ liệu: thử lại 1 lần khi lỗi mạng. POST không tự thử lại (tránh ghi trùng; server cũng chặn).

const MESSAGES = {
  network: 'Không kết nối được. Vui lòng kiểm tra mạng rồi thử lại nhé.',
  timeout: 'Mạng hơi chậm, chưa gửi được. Vui lòng thử lại nhé.',
  not_found: 'Không tìm thấy lời mời. Vui lòng mở bằng link mời riêng.',
  already_joined: 'Lời mời này đã được xác nhận tham dự rồi. Cảm ơn nhiều nha!',
  invalid_guests: 'Số người đi cùng chỉ từ 0 đến 5.',
  wish_too_long: 'Lời chúc tối đa 300 ký tự.',
  busy: 'Hệ thống đang bận, vui lòng thử lại sau giây lát.',
  no_api: 'Chưa cấu hình máy chủ, tạm thời chưa gửi được.',
  unknown: 'Có lỗi xảy ra, vui lòng thử lại nhé.',
};

export class ApiError extends Error {
  /** code: network | timeout | not_found | already_joined | invalid_guests | wish_too_long | busy | no_api | unknown */
  constructor(code) {
    super(MESSAGES[code] ?? MESSAGES.unknown);
    this.code = MESSAGES[code] ? code : 'unknown';
    this.retryable = ['network', 'timeout', 'busy', 'unknown'].includes(this.code);
  }
}

export const hasApi = () => Boolean(API_URL);

async function request(url, init) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  try {
    response = await fetch(url, { ...init, signal: controller.signal, redirect: 'follow' });
  } catch (err) {
    throw new ApiError(err?.name === 'AbortError' ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new ApiError('unknown');
  }
  if (!data?.ok) throw new ApiError(data?.error);
  return data;
}

// ---------- Chuẩn hoá dữ liệu khách (không tin dữ liệu trả về) ----------

const HONORIFICS = ['anh', 'chị', 'cô', 'chú', 'bạn'];
const SIDES = ['nha_trai', 'nha_gai'];

function normalizeGuest(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const honorific = String(raw.honorific ?? '').trim().toLowerCase();
  return {
    name: String(raw.name ?? '').trim().slice(0, 60),
    gender: raw.gender === 'female' ? 'female' : 'male',
    honorific: HONORIFICS.includes(honorific) ? honorific : '',
    side: SIDES.includes(raw.side) ? raw.side : '',
    status: raw.status === 'joined' ? 'joined' : 'pending',
  };
}

// ---------- Dữ liệu giả (chỉ debug, khi chưa có VITE_API_URL) ----------

const MOCK_GUESTS = {
  DEMO1234: { name: 'Lan', gender: 'female', honorific: 'chị', side: 'nha_gai', status: 'pending' },
  DEMO5678: { name: 'Minh', gender: 'male', honorific: 'anh', side: 'nha_trai', status: 'pending' },
  JOINED01: { name: 'Hùng', gender: 'male', honorific: 'chú', side: 'nha_trai', status: 'joined' },
};
// Debug: thêm ?mock=1 để dùng mã giả cả khi đã có VITE_API_URL (thử giao diện không ghi vào Sheet thật)
const useMock = () => IS_DEBUG && (!API_URL || new URLSearchParams(window.location.search).get('mock') === '1');
const mockDelay = () => new Promise((r) => setTimeout(r, 400));

// ---------- API ----------

/** Thông tin khách theo mã mời. Trả guest đã chuẩn hoá; code sai → ApiError('not_found'). */
export async function fetchGuest(code) {
  if (useMock()) {
    await mockDelay();
    if (!MOCK_GUESTS[code]) throw new ApiError('not_found');
    return normalizeGuest(MOCK_GUESTS[code]);
  }
  if (!API_URL) throw new ApiError('no_api');
  const url = `${API_URL}?action=guest&code=${encodeURIComponent(code)}`;
  for (let attempt = 0; ; attempt++) {
    try {
      const data = await request(url, { method: 'GET' });
      return normalizeGuest(data.guest);
    } catch (err) {
      if (attempt >= GET_RETRIES || !['network', 'timeout'].includes(err.code)) throw err;
    }
  }
}

/** Gửi xác nhận tham dự. guests: số nguyên 0–5; wish ≤ 300 ký tự. Thành công → { status: 'joined' }. */
export async function submitRsvp({ code, guests, wish = '' }) {
  const count = Number(guests);
  if (!Number.isInteger(count) || count < 0 || count > 5) throw new ApiError('invalid_guests');
  const text = String(wish).trim();
  if (text.length > 300) throw new ApiError('wish_too_long');

  if (useMock()) {
    await mockDelay();
    const guest = MOCK_GUESTS[code];
    if (!guest) throw new ApiError('not_found');
    if (guest.status === 'joined') throw new ApiError('already_joined');
    guest.status = 'joined';
    return { status: 'joined' };
  }
  if (!API_URL) throw new ApiError('no_api');
  await request(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ code, guests: count, wish: text }),
  });
  return { status: 'joined' };
}
