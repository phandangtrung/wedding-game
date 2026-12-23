// Màn dọc trên điện thoại: KHÔNG nhắc xoay máy – cả khung game (#app) được xoay 90° bằng CSS (ui.css, media query bên dưới)
// để hiện luôn ở chế độ ngang; khách tự cầm ngang điện thoại, kể cả khi đang khoá xoay màn hình.
// Mọi phép đo kích thước phải theo layout (clientWidth/offsetLeft…), không theo getBoundingClientRect (bị xoay theo):
// Phaser đo #game bằng clientWidth (main.js), lớp UI khớp canvas bằng offset* (overlay.js), PhotoViewer cũng vậy.
export const ROTATED_QUERY = '(orientation: portrait) and (pointer: coarse)'; // giữ đồng bộ với ui.css

/** Android có thể khoá xoay ngang (thường chỉ khi toàn màn hình); iOS không hỗ trợ nên lỗi được bỏ qua. */
function tryLockLandscape() {
  try {
    window.screen.orientation?.lock?.('landscape')?.catch(() => {});
  } catch {
    // không hỗ trợ: khung game đã tự xoay ngang
  }
}

export function initOrientation(game) {
  const query = window.matchMedia(ROTATED_QUERY);
  // Đổi giữa xoay CSS ↔ ngang thật: iOS cập nhật kích thước chậm → đo lại sau một nhịp
  query.addEventListener('change', () => {
    game.scale.refresh();
    setTimeout(() => game.scale.refresh(), 300);
  });
  window.addEventListener('pointerup', tryLockLandscape, { once: true });
}
