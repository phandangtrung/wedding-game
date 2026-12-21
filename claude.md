Không trả lời
# PROJECT CONTEXT – Wedding Invitation Game
"Hành trình 10 năm đến ngày chung đôi"

## 1. Tổng quan
- Web game mobile-first, 2.5D side-scrolling, cốt truyện tuyến tính, style chibi cartoon dễ thương.
- Orientation: LANDSCAPE 1280x720 (16:9), Phaser.Scale.FIT, autoCenter CENTER_BOTH.
 Màn dọc → overlay "Vui lòng xoay ngang điện thoại" (+ "Nếu không xoay được, hãy tắt khoá xoay màn hình"), pause game.
 Thử screen.orientation.lock('landscape') sau chạm đầu tiên, bọc try/catch (iOS không hỗ trợ).
- Thời lượng chơi mục tiêu: ~3 phút. Có nút "Bỏ qua → Xem thiệp".

## 2. Stack
- Vite + Phaser 3 (JavaScript) cho game; vanilla DOM/CSS overlay (div#ui) cho dialog, nút, popup.
- Backend: Google Apps Script Web App + Google Sheet (tab `guests`) + Gmail (MailApp) báo admin.
- Deploy: Vercel/Netlify, biến môi trường VITE_API_URL.

## 3. Thông tin cưới (src/data/wedding.json)
- Chú rể: Đăng Trung. Cô dâu: Thanh Thuý.
- Tiệc: 11:00 ngày 16/05/2027 (TẠM, có thể đổi – chỉ sửa wedding.json).
- events.nha_trai / events.nha_gai: { date, time, venue } – venue hiện là placeholder.

## 4. Cá nhân hoá khách mời
- URL: `?code=<INVITE_CODE>` (mã ngẫu nhiên ≥ 8 ký tự, không chứa tên).
- Apps Script trả về: { name, gender, honorific, side, status }.
 - gender (male/female) → ép sprite nhân vật khách.
 - honorific (anh/chị/cô/chú/bạn) → {xung}; {Xung} = viết hoa chữ đầu.
 - side (nha_trai/nha_gai) → thông tin tiệc hiển thị ở sân khấu.
 - status (pending/joined).
- Không có code/code sai: vẫn chơi được, honorific "bạn", gender mặc định, ẩn nút Tham gia,
 hiện "Vui lòng mở bằng link mời riêng".
- Template thoại: {name}, {xung}, {Xung}, {groom}, {bride}.

## 5. Nhân vật
- Mimi: mèo trắng mũm mĩm, KHÔNG phụ kiện, xưng "em", gọi khách bằng {xung}.
 Emotions: happy, jump, surprised, cry, wave (+ walk nếu có, avatar cho dialog).
- Khách: nam/nữ trung tính; idle + walk (mid-step) + ngồi trong thuyền.
- Trung (vest đen, nơ đỏ) & Thuý (váy cưới trắng, voan, hoa hồng đỏ): idle, wave, couple_wave.

## 6. Cốt truyện & Scenes
Boot → Gate → School → Hallway → River → Ceremony → Stage
- Gate (Mở đầu – Cổng hoa): Mimi chào + hướng dẫn ▶ / ✋.
- School (Ch1 – 2017, sân trường hoa phượng): khung ảnh trên bảng đen → ảnh thật cấp 3,
 caption "2017: Ngày đầu tiên của câu chuyện."
- Hallway (Ch2 – Cánh cổng thời gian): 4 tranh chibi trên tường (trigger photo);
 cổng khoá cuối hành lang; chìa khoá phía SAU điểm xuất phát (bên trái), phát sáng + nảy;
 gợi ý: mũi tên ◀ nhấp nháy, sau 10s Mimi nhắc "Lùi lại chút nữa nè {xung}!";
 nhặt chìa → icon HUD; mở cổng → flash sáng, sang River.
- River (Ch3 – Sông Nho Quế, hoàng hôn hẻm núi): khách + Mimi trong thuyền, ▶ để chèo;
 tới điểm đích thuyền tự dừng, nhẫn trồi lên → ✋: fade tối, chữ
 "Em đồng ý bên cạnh anh cả đời nhé!" (font viết tay) → ảnh cầu hôn thật,
 caption "Và chị Thuý đã nói: Đồng ý ❤️"; Mimi đổi sang cry.
- Ceremony (Ch4 – Lễ cưới): gian đỏ, Song Hỷ, đèn lồng; 4 mâm quả phủ khăn
 (trầu cau, bánh phu thê, trà mứt, rượu) – ✋ mở khăn + câu thoại; KHÔNG bắt buộc mở hết.
- Stage (Kết – Sân khấu cưới): phông nền hiển thị thông tin tiệc theo side;
 Trung & Thuý vẫy tay; nút "Tham gia" → RSVP popup.
- Toàn bộ thoại/trigger nằm trong src/data/story.json (data-driven).

## 7. Điều khiển & UI (DOM overlay)
- ◀ ▶ góc trái dưới (giữ để đi, multi-touch), ✋ góc phải dưới (chỉ hiện khi gần vật thể, nảy + glow),
 "Bỏ qua → Xem thiệp" góc phải trên. Nút ≥ 64px, tôn trọng safe-area.
- Chặn zoom/scroll/long-press. Desktop test: ←/→/Space.
- lockControls(true/false) khi đang thoại.
- DialogBox: avatar, tên, text chạy từng chữ, chạm để tiếp/skip, ▼ nhấp nháy.
- PhotoViewer: zoom từ vật thể ra giữa màn hình + caption.
- Màu: đỏ #C8102E, trắng #FFFFFF, vàng ánh kim #E8B04B, ánh đèn vàng ấm.

## 8. Animation (KHÔNG spritesheet frame-by-frame)
- Nhân vật: setOrigin(0.5, 1).
 - Walk = 2-frame cycle: đổi texture <char>_idle ↔ <char>_walk mỗi 180ms, đồng bộ bob y ±5px
 + angle ±4° + squash nhẹ khi chạm đất. Thiếu ảnh walk → chỉ tween trên ảnh idle.
 - Idle = breathing scaleY 1→1.03 (1.5s). flipX khi lùi. Bóng ellipse dưới chân co theo bob.
 - Tăng/giảm tốc mượt.
- Mimi: theo sau bằng lerp, bob nhanh hơn, nhảy nhẹ khi nói, đổi texture theo `emotion`.
- Vật tương tác: pulse 1→1.08 + glow vàng + sparkle khi lại gần.
- Chìa khoá: bounce; nhặt → bay vòng cung lên HUD. Cổng: rung khi khoá, mở → ảnh gate_open + flash.
- Mâm: khăn trượt lên + fade, đổi texture mở, nảy + hạt vàng. Đèn lồng: sway ±5° lệch pha.
- Particles: sparkle, petals (rơi sin), fireworks, tears, ripple. Tối đa ~60–80 hạt.
- River:
 - Thuyền cố định giữa màn hình, thế giới trôi ngược.
 - Parallax: núi xa 0.1x, vách đá 0.4x, nước 1x (TileSprite).
 - Nước: TileSprite nền + 2 dải gợn sóng trôi lệch tốc độ (luôn trôi nhẹ khi đứng yên),
 vệt phản chiếu vàng nhấp nháy, phản chiếu thuyền (flipY, alpha 0.25, tint teal).
 - Thuyền: bob y ±5px/1.6s + angle ±2° lệch pha.
 - Giữ ▶: nhịp chèo 800ms – oar sweep ±25° quanh tay cầm (sprite oar riêng),
 ripple tại lưỡi chèo, surge tốc độ rồi giảm; thả nút → giảm tốc quán tính ~1s; bọt sau đuôi.
- Module: src/game/fx/motion.js (walkBob, idleBreath, floatBob, sway, pulse),
 particles.js (sparkle, petals, fireworks, tears, ripple), transitions.js (fadeTo, flashWhite, zoomFromObject).
- Tôn trọng prefers-reduced-motion.

## 9. Assets (public/assets, WebP nền trong suốt, tổng < 10MB)
Quy ước: chữ thường, không dấu, nối "_"; key trong code = tên file bỏ thư mục & đuôi.
Map key → path trong src/game/assets.js; preload theo scene (hiện tại + kế tiếp).
Thiếu file → console.warn + placeholder, không crash.
Scale theo chiều cao mục tiêu trong world (nhân vật ~220px), không phụ thuộc kích thước file.

- characters/: guest_male_idle, guest_male_walk, guest_male_boat,
 guest_female_idle, guest_female_walk, guest_female_boat,
 mimi_happy, mimi_jump, mimi_surprised, mimi_cry, mimi_wave, mimi_walk, mimi_avatar,
 groom_idle, groom_wave, bride_idle, bride_wave, couple_wave
- objects/: frame_small, frame_gold, key, gate_closed, gate_open, boat, oar, ring,
 tray_closed, tray_trau_cau, tray_banh_phu_the, tray_tra_mut, tray_ruou,
 lantern, song_hy, petal_red, petal_white
- backgrounds/: <scene>_far, <scene>_mid, <scene>_near
 với scene ∈ gate, school, hallway, river, ceremony, stage
- photos/: hallway_1..4, real_school, real_proposal
(Danh sách thực tế: xem assets-manifest.txt)

## 10. Backend (apps-script/Code.gs)
- doGet?action=guest&code=... → chỉ trả {name, gender, honorific, side, status}; sai code → 404 JSON.
- doPost (body text/plain JSON, tránh CORS preflight): {code, guests, wish}
 - Validate: code tồn tại; guests số nguyên 0–5; wish trim, ≤ 300 ký tự.
 - LockService chống ghi trùng; status đã joined → trả already_joined.
 - Ghi status, guests, wish, joinedAt.
 - MailApp gửi ADMIN_EMAIL lấy từ PropertiesService (không hardcode), nội dung plain text.
- Sheet `guests` cột: code, name, gender, honorific, side, status, guests, wish, joinedAt.
- Frontend api.js: import.meta.env.VITE_API_URL, timeout, thông báo lỗi thân thiện + thử lại.

## 11. Security rules
- Render dữ liệu khách bằng textContent, KHÔNG innerHTML.
- Không hardcode URL thật, email admin, danh sách khách; chỉ dùng placeholder/env.
- Không trả dữ liệu khách khác; không log dữ liệu cá nhân thừa.
- Sheet để private, chỉ Web App truy cập.

## 12. Cấu trúc thư mục
/public/assets/{characters,objects,backgrounds,photos}
/src/game/scenes (BootScene, GateScene, SchoolScene, HallwayScene, RiverScene, CeremonyScene, StageScene)
/src/game/fx (motion.js, particles.js, transitions.js)
/src/game/assets.js
/src/ui (controls, DialogBox, PhotoViewer, RSVPPopup, rotate overlay)
/src/data (wedding.json, story.json)
/src/state.js, /src/api.js
/apps-script/Code.gs

## 13. Quy tắc làm việc với AI
- Mỗi step một chat mới; đính kèm file này + chỉ các file liên quan.
- Chỉ trả về file mới/đã sửa. Cuối mỗi step cập nhật mục Progress.

## Progress
- [x] Step 1 – Khung Vite + Phaser, landscape 1280x720, rotate overlay, BootScene, GateScene parallax placeholder, state.js đọc code, wedding.json
- [ ] Step 2 – Player + Mimi + điều khiển + camera + fx/motion.js + assets.js (dùng asset thật)
- [ ] Step 3 – DialogBox + template + story.json + TriggerSystem + PhotoViewer (Gate, School)
- [ ] Step 4 – HallwayScene (tranh, chìa khoá, cổng, gợi ý)
- [ ] Step 5 – RiverScene + CeremonyScene
- [ ] Step 6 – Apps Script + api.js
- [ ] Step 7 – StageScene + RSVP
- [ ] Step 8 – Hiệu ứng, nhạc, tối ưu mobile, OG meta, deploy