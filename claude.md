# PROJECT CONTEXT – Wedding Invitation Game
"Hành trình 10 năm đến ngày chung đôi"

## 1. Tổng quan
- Web game mobile-first, 2.5D side-scrolling, cốt truyện tuyến tính, style chibi cartoon dễ thương.
- Orientation: LANDSCAPE, chiều cao cố định 720; chiều rộng co giãn 960–1680 theo tỉ lệ màn hình
 (mốc bố cục 1280 = 16:9, src/game/responsive.js), Phaser.Scale.FIT, autoCenter CENTER_BOTH.
 Màn dọc → overlay "Vui lòng xoay ngang điện thoại" (+ "Nếu không xoay được, hãy tắt khoá xoay màn hình"), pause game.
 Thử screen.orientation.lock('landscape') sau chạm đầu tiên, bọc try/catch (iOS không hỗ trợ).
- Thời lượng chơi mục tiêu: ~3 phút. Có nút "Bỏ qua → Xem thiệp".

## 2. Stack
- Vite + Phaser 3 (JavaScript) cho game; vanilla DOM/CSS overlay (div#ui) cho dialog, nút, popup.
- Backend: Google Apps Script Web App + Google Sheet (tab `guests`) + Gmail (MailApp) báo admin.
- Deploy: Vercel/Netlify, biến môi trường VITE_API_URL.

## 3. Thông tin cưới (src/data/wedding.json)
- Chú rể: Đăng Trung. Cô dâu: Thanh Thuý.
- Tiệc: 11:00 ngày 16/05/2027 (TẠM, isTentative: true, có thể đổi – chỉ sửa wedding.json).
- Cấu trúc: { groom: {name}, bride: {name}, isTentative, events, mascot: {name, selfPronoun} }.
- events.nha_trai / events.nha_gai: { label, date: "YYYY-MM-DD", time: "HH:mm", venue: { name, address, mapUrl } }
 – venue hiện là placeholder (chuỗi rỗng).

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
- Khách: nam/nữ trung tính; idle + walk 4 frame + ngồi trong thuyền.
- Trung (vest đen, nơ đỏ) & Thuý (váy cưới trắng, voan, hoa hồng đỏ): idle, wave, big_smile; đôi: couple_wave, couple_pose.

## 6. Cốt truyện & Scenes
Boot → Gate → School → Hallway → River → Ceremony → Stage
- Gate (Mở đầu – Cổng hoa): cổng vòm Song Hỷ CÓ SẴN trong ảnh gate_mid (không vẽ cửa riêng), nút "Vào cổng";
 làm nổi bật bằng quầng sáng vàng nhịp thở sau lớp mid + mũi tên vàng nhún trong lòng vòm (ẩn khi đã tới).
 Vào cổng → lòng vòm sáng bừng + fade sang School. Mimi đứng gần cổng (nút "Nói chuyện") chào + hướng dẫn ▶.
 Chỉ đi được tới hơi quá cổng (walk.maxX) để khách không đi lạc.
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
- ◀ ▶ góc trái dưới (giữ để đi, multi-touch): nút tròn 72px, trắng kem rgba(255,248,235,.85), viền hồng pastel 3px,
 mũi tên SVG nâu ấm (#7A4A32). Nhấn: scale 0.92 + đậm màu, 100ms.
- Nút tương tác góc phải dưới = pill CÓ CHỮ (không icon), label khai báo trong story.json
 (vd. "Mở cửa", "Nói chuyện", "Nhặt chìa khoá", "Lên thuyền", "Mở mâm quả"). Chỉ hiện khi trong vùng trigger:
 fade + trượt lên 8px (200ms), thở scale 1→1.04. API: controls.showInteract(label, handler) / hideInteract().
- "Xem thiệp ngay ›" (pill nhỏ, nhạt) góc phải trên → hộp xác nhận "Bỏ qua câu chuyện và xem thiệp?"
 ["Xem thiệp" / "Chơi tiếp"] (src/ui/confirmDialog.js, không dùng window.confirm).
- Nút nhạc "♪ Bật/Tắt" cạnh nút Xem thiệp; nút cách mép ≥ 24px + env(safe-area-inset-*).
- Điểm tương tác trong story.json: scenes.<Scene>.triggers [{ id, x, radius, label, action }] và
 scenes.<Scene>.mimiSpots [{ x, facing, radius, label, dialogId }] (mỗi scene 1 Mimi, đứng yên).
 scenes.<Scene>.walk { startX, minX, maxX }: vị trí xuất phát + vùng đi được, mỗi scene tự đặt (thiếu → mặc định).
 Helper: src/game/triggers.js (getSceneStory, findActive: chọn điểm gần nhất trong bán kính).
 Hallway/River/Ceremony/Stage: thêm mimiSpots khi làm scene (Hallway gần cổng/chìa khoá; River trên thuyền,
 truyền y sàn thuyền; Ceremony cạnh mâm quả; Stage cạnh sân khấu).
- Nhạc nền: src/ui/audio.js, public/assets/audio/bgm.mp3 (thiếu file thì ẩn nút, không lỗi), loop, volume 0.4,
 fade-in 1s, chỉ phát sau lần chạm/nhấn đầu tiên, bật/tắt lưu localStorage 'wedding.bgm',
 tạm dừng khi tab ẩn, không restart khi đổi scene (thẻ Audio nằm ngoài Phaser).
- Chặn zoom/scroll/long-press. Desktop test: ←/→/Space.
- lockControls(true/false) khi đang thoại.
- DialogBox: avatar, tên, text chạy từng chữ, chạm để tiếp/skip, ▼ nhấp nháy.
- PhotoViewer: zoom từ vật thể ra giữa màn hình + caption.
- Màu: đỏ #C8102E, trắng #FFFFFF, vàng ánh kim #E8B04B, ánh đèn vàng ấm.

## 8. Animation (KHÔNG spritesheet frame-by-frame)
- Nhân vật: setOrigin(0.5, 1).
 - Walk = 4 frame <char>_walk_1..4 đổi theo QUÃNG ĐƯỜNG: cộng dồn |dx|, đủ STEP_PX (40, config.js)
 thì sang frame kế (1→2→3→4→1). Frame 2 và 4 nhấc lên WALK_LIFT_PX (2px, chỉ visual body2d.y).
 Dừng → idle ngay, reset quãng đường + bob. Đổi hướng chỉ flipX. Mimi dùng dx của chính Mimi.
 Thiếu frame walk → frame đó dùng ảnh idle. Logic ở Actor.animate (dùng chung guest + Mimi).
 - Idle = breathing scaleY 1→1.03 (1.5s). flipX khi lùi. Bóng ellipse dưới chân co theo bob.
 - Tăng/giảm tốc mượt.
- Mimi: ĐỨNG YÊN tại mimiSpots (không follow), luôn quay mặt về phía guest (flipX), idle thở nhẹ, đổi texture theo `emotion`.
 Walk frame của Mimi vẫn preload (dành cho sau này).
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
- Module: src/game/fx/motion.js (idleBreath, floatBob, sway, pulse),
 particles.js (sparkle, petals, fireworks, tears, ripple), transitions.js (fadeTo, flashWhite, zoomFromObject).
- Tôn trọng prefers-reduced-motion.

## 9. Assets (public/assets, WebP nền trong suốt, tổng < 10MB)
Quy ước: chữ thường, không dấu, nối "_"; key trong code = tên file bỏ thư mục & đuôi.
Map key → path trong src/game/assets.js; preload theo scene (hiện tại + kế tiếp).
Thiếu file → console.warn + placeholder, không crash.
Scale theo chiều cao mục tiêu trong world (nhân vật ~220px), không phụ thuộc kích thước file.

- characters/: groom_idle, groom_wave, groom_big_smile, bride_idle, bride_wave, bride_big_smile,
 couple_wave, couple_pose, guest_male_idle, guest_male_walk_1..4, guest_male_boat,
 guest_female_idle, guest_female_walk_1..4, guest_female_boat,
 mimi_happy, mimi_jump, mimi_surprised, mimi_cry, mimi_wave, mimi_walk_1..4, mimi_avatar
 (chưa có mimi_idle: key mimi_idle tạm trỏ tới mimi_happy trong assets.js)
 (walk_1..4: cùng canvas, đã căn đáy; 1 = contact phải, 2 = passing, 3 = contact trái, 4 = passing.
 File *_walk.webp không đánh số là bản cũ, không dùng. Chạy `npm run trim-assets` nếu frame còn viền trong suốt thừa.)
- objects/: frame_small (khung gỗ, tranh hành lang), frame_gold (khung vàng, bảng đen School), key,
 gate_closed, gate_open (cổng Hallway), boat, oar, ring,
 tray_closed (mâm phủ khăn), tray_trau_cau, tray_banh_phu_the, tray_tra_mut, tray_ruou (mâm đã mở),
 lantern, song_hy, petal_red, petal_white.
 Chưa có file: boat, oar, tray_ruou.
- backgrounds/: <scene>_far, <scene>_mid, <scene>_near với scene ∈ gate, school, hallway, river, ceremony;
 gate: far = trời (parallax 0.2, lặp), mid = sân + cổng (scrollFactor 1, vẽ 1 lần, thế giới rộng bằng ảnh mid = 2160px,
 cổng ở giữa ảnh → x 1080), near tắt.
 stage là 1 ảnh duy nhất (stage.webp).
- audio/: bgm.mp3 (nhạc nền, tự đặt; chưa có thì không lỗi).
- photos/: hallway_1..4 (tranh chibi: 1 ghế đá sân trường, 2 đi xe máy, 3 biển, 4 nấu ăn), real_school, real_proposal
 (chưa có real_school, real_proposal).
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
/public/assets/{characters,objects,backgrounds,photos,audio}
/src/game/scenes (BootScene, GateScene, SchoolScene, HallwayScene, RiverScene, CeremonyScene, StageScene)
/src/game/fx (motion.js, particles.js, transitions.js)
/src/game/entities (Actor, Player, Mimi), /src/game/assets.js, /src/game/triggers.js, /src/game/config.js, /src/game/responsive.js
/src/ui (overlay, controls, confirmDialog, audio, orientation, DialogBox, PhotoViewer, RSVPPopup)
/src/data (wedding.json, story.json)
/src/state.js, /src/api.js
/apps-script/Code.gs

## 13. Quy tắc làm việc với AI
- Mỗi step một chat mới; đính kèm file này + chỉ các file liên quan.
- Chỉ trả về file mới/đã sửa. Cuối mỗi step cập nhật mục Progress.

## Progress
- [x] Step 1 – Khung Vite + Phaser, landscape cao 720 (rộng co giãn), rotate overlay, BootScene, GateScene parallax placeholder, state.js đọc code, wedding.json
- [x] Step 2: UI v2: nút ◀ ▶ cartoon, nút tương tác pill có chữ (label từ story.json), "Xem thiệp ngay ›" + hộp xác nhận,
    Mimi đứng yên tại mimiSpots (bỏ follow), nhạc nền + nút bật/tắt, cổng Gate dùng ảnh mid + highlight, walk bounds theo scene
- [ ] Step 3 – DialogBox + template + story.json + TriggerSystem + PhotoViewer (Gate, School)
- [ ] Step 4 – HallwayScene (tranh, chìa khoá, cổng, gợi ý)
- [ ] Step 5 – RiverScene + CeremonyScene
- [ ] Step 6 – Apps Script + api.js
- [ ] Step 7 – StageScene + RSVP
- [ ] Step 8 – Hiệu ứng, nhạc, tối ưu mobile, OG meta, deploy