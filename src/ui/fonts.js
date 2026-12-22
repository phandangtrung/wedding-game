// Font viết tay có đủ dấu tiếng Việt (Dancing Script, đóng gói qua @fontsource – không gọi Google Fonts).
// 700.css chứa 3 bộ latin / latin-ext / vietnamese, trình duyệt chỉ tải bộ cần (unicode-range).
import '@fontsource/dancing-script/700.css';

export const HANDWRITING = "'Dancing Script', cursive";

/** Chữ vẽ trong canvas Phaser không tự vẽ lại khi font tải xong → chờ font trước khi vào game (tối đa timeoutMs). */
export function loadFonts(timeoutMs = 2500) {
  if (!document.fonts?.load) return Promise.resolve();
  const sample = 'Ngày đầu tiên của câu chuyện 2017 ♡'; // có chữ Việt → tải cả bộ vietnamese
  const load = document.fonts.load(`700 24px ${HANDWRITING}`, sample).catch(() => {});
  const timeout = new Promise((resolve) => setTimeout(resolve, timeoutMs));
  return Promise.race([load, timeout]);
}
