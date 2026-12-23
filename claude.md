# PROJECT CONTEXT – Wedding Invitation Game
"Hành trình 10 năm đến ngày chung đôi"

## 1. Tổng quan
- Web game mobile-first, 2.5D side-scrolling, cốt truyện tuyến tính, style chibi cartoon dễ thương.
- Orientation: LANDSCAPE, chiều cao cố định 720; chiều rộng co giãn 960–1680 theo tỉ lệ màn hình
 (mốc bố cục 1280 = 16:9, src/game/responsive.js), Phaser.Scale.FIT, autoCenter CENTER_BOTH.
 Màn dọc (điện thoại, pointer: coarse) → KHÔNG nhắc xoay máy: cả #app được xoay 90° bằng CSS (ui.css + src/ui/orientation.js)
 để game hiện luôn ở chế độ ngang, khách tự cầm ngang (kể cả khi khoá xoay). Vì vậy mọi phép đo kích thước phải theo LAYOUT
 (clientWidth, offsetLeft/Width…), KHÔNG dùng getBoundingClientRect (bị xoay theo): main.js vá Phaser ScaleManager
 getParentBounds + updateCenter, overlay.js / PhotoViewer dùng offset*; đơn vị CSS dùng cqh/cqw thay vh/vw;
 vùng an toàn dùng --safe-top/right/bottom/left (đổi theo hướng xoay). Vẫn thử screen.orientation.lock('landscape') (try/catch).
- Mở trong app (Messenger/Facebook/Zalo/Instagram – nhận qua user agent, src/ui/inAppBrowser.js + inapp.css): Android tự chuyển sang
 Chrome bằng intent:// (1 lần mỗi phiên, không có Chrome → browser_fallback_url ở lại); iPhone KHÔNG ép được (Meta chặn
 x-safari-https) → banner "Mở bằng trình duyệt để xem trọn vẹn nhé!" + hướng dẫn ⋯ → Mở trong Safari, nút thử Safari, "Sao chép link",
 "Xem luôn ở đây" (game vẫn chơi được trong webview). Banner gắn vào body (không xoay cùng khung game). Thử (debug): ?iab=ios | ?iab=android.
- Ảnh xem trước khi gửi link: og:* trong index.html (og.jpg 1200×630, VITE_SITE_URL). Messenger/Zalo lưu cache preview –
 đổi ảnh thì làm mới bằng Facebook Sharing Debugger. KHÔNG đặt og:url (Facebook dùng làm link chính → mất ?code=).
 Cảnh báo "fb:app_id" trong Debugger bỏ qua được. Preview giống nhau cho mọi khách (trang tĩnh, không cá nhân hoá được).
- Thời lượng chơi mục tiêu: ~3 phút. Có nút "Bỏ qua → Xem thiệp".

## 2. Stack
- Vite + Phaser 3 (JavaScript) cho game; vanilla DOM/CSS overlay (div#ui) cho dialog, nút, popup.
- Backend: Google Apps Script Web App + Google Sheet (tab `guests`) + Gmail (MailApp) báo admin.
- Deploy: GitHub Pages qua GitHub Actions (.github/workflows/deploy.yml) – push main là tự build + deploy.
 Biến: secret VITE_API_URL; VITE_SITE_URL CI tự điền (og:image cần URL tuyệt đối). Hướng dẫn: README.md mục Deploy.

## 3. Thông tin cưới (src/data/wedding.json)
- Chú rể: Đăng Trung. Cô dâu: Thanh Thuý.
- Tiệc: 11:00 ngày 16/05/2027 (TẠM, isTentative: true, có thể đổi – chỉ sửa wedding.json).
- Cấu trúc: { groom: {name, shortName}, bride: {name, shortName}, isTentative, events, mascot: {name, selfPronoun} }.
 shortName (Trung / Thuý) = tên gọi ngắn Mimi dùng trong thoại; thiệp, lịch… vẫn dùng name đầy đủ.
- events.nha_trai / events.nha_gai: { label, date: "YYYY-MM-DD", time: "HH:mm", venue: { name, address, mapUrl } }
 – venue TẠM: Nhà hàng Phong Lan, Cao Lãnh, Đồng Tháp, mapUrl = link tìm kiếm Google Maps (cập nhật khi có thông tin chính thức).

## 4. Cá nhân hoá khách mời
- URL: `?code=<INVITE_CODE>` (mã ngẫu nhiên ≥ 8 ký tự, không chứa tên).
- Apps Script trả về: { name, gender, honorific, side, status }.
 - gender (male/female) → ép sprite nhân vật khách.
 - honorific (anh/chị/cô/chú) → {xung}; {Xung} = viết hoa chữ đầu. Thiếu hoặc "bạn" → anh/chị theo gender.
 - side (nha_trai/nha_gai) → thông tin tiệc hiển thị ở sân khấu.
 - status (pending/joined).
- Không có code/code sai: vẫn chơi được, xưng anh/chị theo gender (mặc định male → anh), ẩn nút Tham gia,
 hiện "Vui lòng mở bằng link mời riêng".
- Template thoại: {name}, {xung}, {Xung}, {groom}, {bride} (tên đầy đủ), {groomShort}, {brideShort} (tên ngắn, thiếu → chữ cuối của name)
 (src/game/template.js, getGuest() trong state.js;
 {name} rỗng thì tự gọn dấu cách). Thử (chỉ MODE debug): ?name=Lan&honorific=chị&gender=female.

## 5. Nhân vật
- Mimi: mèo trắng mũm mĩm, KHÔNG phụ kiện, LUÔN xưng "em", gọi khách bằng {xung} (anh/chị/cô/chú, không dùng "bạn").
 Thoại Mimi: nhắc cô dâu chú rể bằng tên ngắn "anh {groomShort}", "chị {brideShort}"; giọng vui, chêm từ trending nhẹ nhàng
 theo trend TikTok 2026 khớp cảnh (vd. khê, nhiệm vụ hệ thống, peak, ủ tê,
 dự án ma, cổ điển tôn trọng, Hey Siri tua về…), câu NGẮN, nói tự nhiên như đời thường, KHÔNG sến;
 không nhắc chuyện ăn uống/tiết kiệm kiểu dễ bị hiểu là nhắc khéo (vd. "uống vừa thôi"); lịch sự, không cợt nhả (khách có cả cô/chú),
 KHÔNG khoe khoang về cô dâu chú rể (tránh "đỉnh chóp", "visual"…); hài kiểu tự trào/dễ thương (vd. lương trả bằng pate, run muốn rớt nhẫn).
 Emotions: happy, jump, surprised, cry, wave (+ walk nếu có, avatar cho dialog).
- Khách: nam/nữ trung tính; idle + walk 4 frame + ngồi trong thuyền.
- Trung (vest đen, nơ đỏ) & Thuý (váy cưới trắng, voan, hoa hồng đỏ): idle, wave, big_smile; đôi: couple_wave, couple_pose.

## 6. Cốt truyện & Scenes
Boot → Gate → School → Hallway → River → Ceremony → Stage
- Boot (màn tải = Mimi chạy trên sợi chỉ đỏ, src/ui/ThreadLoader.js + thread-loader.css, DOM + SVG): nền đỏ sẫm (cùng tông Gate, không chói),
 tiêu đề "Happy Wedding Day" (chữ viết tay vàng), sợi chỉ đỏ (tơ hồng) uốn lượn từ cuộn chỉ gỗ (nét viền nâu, ×1.5 – SPOOL.scale, lắc nhẹ) tới trái tim kiểu phẳng viền lệch
 (mảng màu lệch xuống phải, nét viền nâu lệch lên trái đứt 2 chỗ gần đáy trái, vệt sáng cong trắng; đập nhẹ + sao lấp lánh), đều vẽ SVG trong code; phần chỉ đỏ đậm dài ra theo %, Mimi chạy ở đầu sợi chỉ
 (4 frame đổi theo quãng đường, nghiêng theo độ dốc, rơi tim nhỏ mỗi 10%) + "Mimi đang chạy đi lấy thiệp… N%", cánh hoa CSS rơi.
 Ảnh Mimi bản nhỏ riêng cho màn tải: public/assets/loader/mimi_run_1..4 + mimi_jump (~15KB, tạo từ ảnh characters bằng sharp – đổi ảnh Mimi thì tạo lại).
 % = 85% tải ảnh; font + loadGuest chạy SONG SONG từ preload (Apps Script mất ~3s). Tải ảnh xong mà khách chưa về →
 loader.waiting("Mimi sắp tới nơi rồi…"), % bò chậm tới tối đa 97%; rồi ảnh đúng giới tính; tối thiểu 900ms.
 Xong: Mimi chạy nốt tới tim → mimi_jump nhảy lên, tim loé sáng + bung tim nhỏ, "Thiệp của {Xung} {name} đây rồi!" (không có lời mời
 → "Thiệp đã sẵn sàng!"), nút "Chạm để mở thiệp" (chạm đâu cũng được). Không lặp câu "Hành trình 10 năm…" (đã có ở School).
 Cú chạm = thao tác đầu tiên → nhạc nền Gate vào ngay (Boot gọi setSceneMusic trước khi chạm để dò sẵn file) + meow + chime,
 Mimi nhảy thêm cái nữa, mờ dần → Gate (onCardOut). Debug ?scene=… bỏ qua màn tải. Vùng nút góc trên phải z-index 7 (trên màn tải).
- Gate (Mở đầu – Cổng hoa): cổng vòm Song Hỷ CÓ SẴN trong ảnh gate_mid (không vẽ cửa riêng), nút "Vào cổng";
 làm nổi bật bằng quầng sáng vàng nhịp thở sau lớp mid + mũi tên vàng nhún trong lòng vòm (ẩn khi đã tới).
 Mimi ở x 720 (bên trái, vùng nói chuyện không chồng lên vùng cổng).
 Chưa nói chuyện với Mimi: sau 5–10s Mimi kêu "meo" 1 lần (mỗi scene) + vẫy tay làm gợi ý.
 Vào cổng → lòng vòm sáng bừng + fade sang School. Mimi đứng gần cổng (nút "Nói chuyện") chào + hướng dẫn ▶.
 BẮT BUỘC nói chuyện xong với Mimi mới vào cổng được (requires: ["mimi"]); mũi tên trên đầu Mimi
 tới khi đã/đang nói chuyện, sau đó mũi tên chuyển sang cổng.
 Chỉ đi được tới hơi quá cổng (walk.maxX) để khách không đi lạc.
- School (Ch1 – 2017, sân trường hoa phượng): khung ảnh trên bảng đen → ảnh thật cấp 3,
 caption "2017: Ngày đầu tiên của câu chuyện."
 Ảnh nền không có bảng: bảng nhỏ dễ thương vẽ bằng code (SchoolScene): giá chữ A, khung gỗ viền nâu, dây cờ,
 nét phấn "2017" ♡ ✿, ảnh polaroid nghiêng dán băng keo hồng (real_school cắt vuông; chưa có thì tim phấn).
 Nền: hoa phượng rơi chậm, thưa (14 cánh, fallingPetals trong fx/particles.js).
 Xong ảnh + thoại mà lối hành lang khuất màn hình → mũi tên ở mép phải chỉ sang phải; thấy lối vào thì ẩn.
 Chuỗi: Mimi (x 680) → bảng (x 1080, "Xem ảnh", zoom từ khung) → thoại sau ảnh → lối "Vào hành lang" (x 1900).
- Hallway (Ch2 – Cánh cổng thời gian): 4 tranh chibi trên tường (trigger photo);
 cổng khoá cuối hành lang; chìa khoá giấu trong chậu hoa (objects/flower_pot) gần cổng, chậu phát sáng + lấp lánh;
 gợi ý: mũi tên ◀ nhấp nháy, sau 10s Mimi nhắc "Lùi lại chút nữa nè {xung}!";
 nhặt chìa → icon HUD; mở cổng → flash sáng, sang River.
 Đã làm (HallwayScene): far = tường trong (parallax 0.5), mid = hàng cột (cột ở x ≈ 270/810/1350/1890),
 KHÔNG dùng near. Riêng scene này nhân vật + đồ vật nằm SAU lớp mid, TRÊN lớp far (options.actorsDepth,
 hằng LAYER trong HallwayScene: tranh 0.2, cổng 0.3, chậu hoa 0.4, Mimi 0.55, khách 0.6); GROUND_Y 0.845 (chân khuất sau lan can).
 Tranh treo dây vàng + nơ đỏ giữa các cột (x 965/1195/1505/1730), khung frame_small, ảnh cắt dọc vừa ô khung
 (thumbnail canvas), đung đưa nhẹ; lại gần → sáng + nhịp to nhỏ.
 Chuỗi: Mimi (x 600) → tranh (tuỳ chọn) → cổng (x 2045, "Mở cổng"). Chưa có chìa: cổng rung + tiếng khoá,
 Mimi nói chìa giấu trong chậu hoa → chậu (x 1620, "Tìm trong chậu hoa", requires: ["gate_locked"], đánh dấu bằng code)
 phát sáng + lấp lánh + rung nhẹ, mũi tên nhấp nháy (blink); mũi tên của cổng tạm ẩn (canGuide).
 Trong lúc tìm chìa (đã thử cổng, chưa lấy chìa) tranh tắt tương tác (canInteract) để gần chậu chỉ hiện "Tìm trong chậu hoa"; lấy chìa xong xem tranh lại được.
 10s chưa lấy mà khách không đang đi lùi / chưa đứng ở chậu → Mimi nhắc. Lấy chìa → chìa bật lên khỏi chậu,
 bay vòng cung lên ô HUD góc trái trên → Mimi "Tìm thấy chìa khoá rồi!".
 Mở cổng: chìa từ HUD bay vào ổ khoá → gate_open + camera flash + quầng sáng → River.
 Các câu thoại khoá/nhắc/nhặt chìa khai báo trên trigger cổng: lockedDialog, hintDialog, keyDialog.
- River (Ch3 – Sông Nho Quế, hoàng hôn hẻm núi): khách + Mimi trong thuyền, giữ nút "Chèo" để chèo (thay cho ◀ ▶, vì thuyền chỉ đi tới);
 tới điểm đích thuyền tự dừng, nhẫn trồi lên → ✋: fade tối, chữ
 "Em đồng ý bên cạnh anh cả đời nhé!" (font viết tay) → ảnh cầu hôn thật,
 caption "Và chị Thuý đã nói: Đồng ý ❤️"; Mimi đổi sang cry.
 Đã làm (RiverScene, không có guest đi bộ): walk.startX = chỗ thuyền xuất phát, walk.maxX = điểm đích (1450, ~6s chèo);
 thuyền = ảnh guest_<gender>_boat (đã có sẵn thuyền + mái chèo, nên chưa cần boat/oar). Mimi ngồi TRONG lòng thuyền ở mũi:
 thứ tự vẽ thuyền → Mimi → "mạn trước" (bản sao ảnh thuyền, xoá phần trên mép mạn gần, dò theo sọc đỏ dưới mép – BOAT.front).
 Camera bám thuyền (thuyền luôn giữa màn hình). Nước = dải cắt từ river_near, ghép bản lật gương để lặp liền; 5 dải gợn sóng.
 Chèo êm: tốc độ đuổi theo mục tiêu (cruise 150px/s + nhích nhẹ mỗi nhịp 800ms, thả nút giảm dần ~1s), không cộng giật.
 Mỗi nhịp: tiếng splash, gợn nước ở lưỡi chèo, nghiêng nhẹ; đang đi thì gợn nước ở mũi + mạn, bọt sau đuôi.
 Trời mưa nhẹ (hôm cầu hôn có mưa): rain() xiên theo gió + gợn nước khi giọt chạm mặt sông, lớp mây xám nhạt phủ trời;
 6 chiếc lá bay theo gió (windLeaves). Mũi tên ▶ ở mép phải chỉ hướng chèo cho tới khi tới nơi.
 Sát đích thuyền tự trôi nốt vào. Tới nơi → markDone("arrived"), ẩn nút Chèo (canMove = false) → nhẫn nhô lên khỏi nước trước mũi thuyền rồi bay vòng cung
 lên giữa màn hình, trên đầu thuyền (RING.top 175), to dần (70 → 110px), quầng sáng + lấp lánh + Mimi "Ơ kìa…".
 "Nhặt nhẫn" (action "proposal", once) → StoryCard (src/ui/StoryCard.js: màn tối + proposalText viết tay)
 → ảnh cầu hôn (khung dọc theo tỉ lệ ảnh) → river_after → Mimi giữ cry → "Lên bờ" (requires ["ring"]) → Ceremony.
 options: introDialog (tự phát khi vào), ringDialog.
- Ceremony (Ch4 – Lễ cưới): gian đỏ, Song Hỷ, đèn lồng; 4 mâm quả phủ khăn
 (trầu cau, bánh phu thê, trà mứt, rượu) – ✋ mở khăn + câu thoại; KHÔNG bắt buộc mở hết.
 Đã làm (CeremonyScene), ảnh nền 1728×576 (×1.25): far = chỉ tường + trần + Song Hỷ (x 850 ảnh), trôi CÙNG mid
 (factor 1, blur 1.5) để Song Hỷ luôn thẳng bàn thờ; mid = sàn + 4 bàn lễ mặt trống + bàn thờ giữa (x 845 ảnh) + cửa sang tiệc
 bên phải (x 1615 ảnh); near TẮT (đã thử hoa sát mép dưới, không hợp; StoryScene vẫn hỗ trợ near factor ≠ 1 có lặp).
 Đèn lồng không vẽ trong ảnh. 4 mâm (action "tray", once, tray: key ảnh mâm mở, dialogId) đặt giữa mặt khăn bàn lễ
 (đáy mâm TRAY.topY 131 trên mặt đất, gần mép trước; origin theo đáy thật từng ảnh mâm – TRAY_BOTTOM; TRAY_SCALE co riêng ảnh to hơn, vd. tray_ruou 0.86) x 416/784/1376/1743; lại gần → sáng + nhịp; mở → khăn trượt lên + mờ, mâm mở hiện, nảy + hạt vàng (burst).
 KHÔNG có nút mở: nói chuyện xong với Mimi lần đầu → 4 mâm TỰ mở lần lượt (openAllTrays, cách 260ms, 1 tiếng chime).
 Mâm (action "tray", KHÔNG once) còn phủ khăn thì không tương tác (canInteract); mở rồi lại gần → "Xem mâm quả" → thoại mâm đó (xem lại được). Thoại mỗi mâm 1 câu ngắn.
 Đổi ảnh mid thì đo lại tâm bàn + mặt bàn (ghi chú ở hằng TRAY). Ảnh mâm mới: khung 342×256, mâm rộng ~75% khung,
 thêm đáy vào TRAY_BOTTOM. Thiếu ảnh mâm mở → mâm + chai rượu vẽ bằng code.
 4 đèn lồng (lantern, cao 177, x 216/666/1526/1976) treo mép trên đối xứng quanh bàn thờ (bỏ đèn giữa để không che Song Hỷ), đung đưa ±5° lệch pha.
 Trung & Thuý trước bàn thờ giữa gian (options.coupleX 1084 = tâm bàn thờ nhìn thấy, mỗi người cách 80px): PHU THÊ GIAO BÁI – quay vào nhau,
 lặp: đứng 3.2s → cúi (đổi ảnh *_bow_1 → *_bow_2 + nghiêng 3° về phía nhau, cô dâu chậm 140ms) → giữ 1.3s, 3 tim bay lên
 → đứng dậy. Căn theo tâm bàn chân từng ảnh (BOW.feet) để đổi tư thế không xê dịch. Thiếu ảnh giao bái → groom_idle/bride_idle đứng thở.
 Mimi x 600 → (mâm tuỳ chọn) → "Vào tiệc cưới" (x 2020, trước cửa) → Stage.
- Stage (Kết – Sân khấu cưới): phông nền hiển thị thông tin tiệc theo side;
 Trung & Thuý vẫy tay; nút "Tham gia" → RSVP popup.
 Mở bằng "Xem thiệp ngay": scene đang chơi sleep() (giữ vị trí + tiến trình), Stage launch({ returnTo });
 nút "‹ Quay lại câu chuyện" (góc trái trên) → wake scene cũ, stop Stage. Đi hết truyện tới Stage thì không có nút này.
 Đã làm (StageScene, không kế thừa StoryScene, không có ◀ ▶): stage.webp 2400×800 co cao 720 (rộng 2160), camera đứng yên giữa ảnh;
 nhân vật đặt theo tỉ lệ khung nhìn (LAYOUT: đôi uyên ương x 0.36 trên sàn sân khấu, khách 0.17 + Mimi 0.07 dưới thảm đỏ)
 để thiệp bên phải không che ở mọi tỉ lệ 960–1680. Mở màn: phủ tối → 7 đèn rọi (SPOTS) sáng lần lượt + chime → sáng dần,
 couple_wave hiện ra (Back.out) + burst + sparkle, cánh hoa petal_red/petal_white rơi → thiệp (KHÔNG thoại lúc đầu;
 Mimi chỉ thoại stage_thanks sau khi gửi xác nhận); mở từ "Xem thiệp ngay": mở màn ngắn hơn.
 Thiệp (src/ui/InviteCard.js + invite.css, DOM, đơn vị cqh theo chiều cao canvas – #ui container-type: size):
 "Trân trọng kính mời" + {Xung} {name} (viết hoa xưng hô cho trang trọng, chữ viết tay) + tên đôi + tiệc theo side (không có side → các tiệc khác nhau của 2 bên)
 + giờ · thứ, ngày (+ "(dự kiến)" khi isTentative) + địa điểm + "Xem bản đồ ›" (chỉ link https) + "Còn N ngày nữa".
 Nút: Tham gia (có lời mời, pending) | "✓ Đã xác nhận tham dự" (joined) | "Vui lòng mở bằng link mời riêng…" (không code / code sai)
 | "Chưa tải được…" + Thử lại (guestStatus error → loadGuest lại); "Thêm vào lịch" (.ics, TZID Asia/Ho_Chi_Minh, 3 giờ);
 "Xem lại câu chuyện" (chỉ khi đi hết truyện) → Gate.
 RSVP: số người đi cùng − / + (0–5), lời chúc ≤300 + bộ đếm, "Để sau" / "Gửi xác nhận" → "Đang gửi…"; lỗi → thông báo + "Thử lại"
 (giữ lời chúc); already_joined → coi như đã xác nhận; Esc / chạm nền để đóng; phím gõ trong form không đi tới game.
 Thành công: markJoined → couple_pose + pháo hoa (burst nhiều màu) + Mimi nhảy + thoại stage_thanks.
 Lưu ý CSS: #ui > :not(.ui-zone) bật pointer-events cho mọi lớp → lớp phủ cả màn hình phải tự tắt (vd. #ui > .invite-layer.invite-layer).
- Toàn bộ thoại/trigger nằm trong src/data/story.json (data-driven).

## 7. Điều khiển & UI (DOM overlay)
- ◀ ▶ góc trái dưới (giữ để đi, multi-touch): nút tròn 72px, trắng kem rgba(255,248,235,.85), viền hồng pastel 3px,
 mũi tên SVG nâu ấm (#7A4A32). Nhấn: scale 0.92 + đậm màu, 100ms.
 Scene chỉ đi tới (River, this.rowControls = true): thay ◀ ▶ bằng một pill "Chèo" (icon mái chèo, cao 72px, giữ = đi tới,
 phím → / ↑). controls.show({ skip, row, move }); StoryScene.showControls() đọc rowControls / canMove (false = ẩn nút đi).
- Nút tương tác góc phải dưới = pill CÓ CHỮ (không icon), label khai báo trong story.json
 (vd. "Mở cửa", "Nói chuyện", "Nhặt chìa khoá", "Lên thuyền", "Mở mâm quả"). Chỉ hiện khi trong vùng trigger:
 fade + trượt lên 8px (200ms), thở scale 1→1.04. API: controls.showInteract(label, handler) / hideInteract().
- "Xem thiệp ngay ›" (pill nhỏ, nhạt) góc phải trên → hộp xác nhận "Bỏ qua câu chuyện và xem thiệp?"
 ["Xem thiệp" / "Chơi tiếp"] (src/ui/confirmDialog.js, không dùng window.confirm).
- Nút nhạc "♪ Bật/Tắt" cạnh nút Xem thiệp; nút cách mép ≥ 24px + env(safe-area-inset-*).
- story.json:
 - speakers { mimi: { name, avatar: <asset key> } }; dialogs { <dialogId>: [{ speaker, emotion, text }] }
 (emotion đổi texture Mimi theo từng câu, đọc xong về idle).
 - scenes.<Scene>.triggers [{ id, x, radius, label, action, requires?, arrowY?, ... }]
 action: "dialog" (dialogId) | "photo" (photo: asset key, caption, afterDialog?) | "enter" (next: scene kế)
 | "pickup" / "gate" (riêng Hallway: nhặt chìa / cổng khoá) | "proposal" (River) | "tray" (Ceremony).
 once: true → làm xong thì tắt hẳn (không hiện nút nữa). scenes.<Scene>.options: dữ liệu riêng của scene.
 - scenes.<Scene>.mimiSpots [{ x, facing, radius, label, dialogId }] (mỗi scene 1 Mimi, đứng yên; id luôn là "mimi",
 mũi tên mặc định trên đầu).
 - requires: [id...] – chỉ tương tác được khi các điểm đó đã xong. arrowY: độ cao mũi tên chỉ đường tính từ mặt đất;
 mũi tên (chỉ tam giác vàng viền nâu, không quầng) hiện khi đã mở khoá + chưa xong, ẩn khi đang thoại/xem ảnh;
 trigger thường còn ẩn khi đã đứng tới.
 edgeArrow (mặc định true): điểm đang được chỉ đường mà khuất khỏi khung nhìn → mũi tên cùng kiểu nằm ngang
 sát mép trái/phải màn hình (scrollFactor 0), nhún theo hướng cần đi; điểm vào màn hình thì ẩn.
 blink: true → mũi tên (cả mũi tên mép) nhấp nháy. Scene có thể tạm ẩn mũi tên một điểm bằng canGuide(item),
 tạm tắt hẳn một điểm (không nút, không chọn) bằng canInteract(item).
 requires còn nhận id do scene tự markDone (vd. "gate_locked"), không cần là trigger.
 - scenes.<Scene>.walk { startX, minX, maxX }: vị trí xuất phát + vùng đi được, mỗi scene tự đặt (thiếu → mặc định).
- Code: src/game/scenes/StoryScene.js (lớp chung: nền, guest, Mimi, thoại, ảnh, goNext, xem thiệp/quay lại, debug),
 src/game/TriggerSystem.js (điểm gần nhất, requires, mũi tên, nút pill), src/game/triggers.js (getSceneStory, getDialog,
 findActive). Scene con chỉ thêm phần riêng: createBehindMid / createProps / onFocus / handleAction / canGuide;
 say(dialogId) = thoại do scene tự gọi (gợi ý), ẩn mũi tên + nút pill như khi bấm tương tác.
 Mode debug/release: MODE trong src/game/config.js ('debug' | 'release', IS_DEBUG) – TỰ ĐỘNG: npm run dev = debug,
 npm run build = release; ép bằng VITE_MODE.
 - debug: nút "Debug" (pill viền nét đứt) bên trái nút nhạc → bảng danh sách scene (lấy từ các scene đăng ký trong main.js,
   trừ Boot; scene đang chạy tô hồng) → chọn để vào thẳng (tải lại trang với ?scene=<Key>, giữ ?name/?gender...).
   Esc / chạm ra ngoài / "Đóng" để đóng; bảng mở thì phím không đi tới game. Code: src/ui/debugMenu.js.
   Cũng chỉ chạy ở debug: ?scene=, ?debug=1, ?name= / ?honorific= / ?gender=, window.__game.
 - release: bản khách mời dùng, tắt hết những thứ trên. Bản build tự là release (build với VITE_MODE=debug sẽ console.warn).
 Hallway/River/Ceremony/Stage: thêm mimiSpots khi làm scene (Hallway gần cổng/chìa khoá; River trên thuyền,
 truyền y sàn thuyền; Ceremony cạnh mâm quả; Stage cạnh sân khấu).
- Nhạc nền: src/ui/audio.js, MỖI SCENE MỘT BÀI: setSceneMusic(sceneKey) (StoryScene gọi khi create + wake, StageScene khi create).
 Dò lần lượt bgm_<scene>.mp3 (bài tự đặt cho scene) → bgm.mp3 (bài tự đặt cho cả game) → bgm_<scene>.m4a (tự soạn)
 → bgm_gate.m4a. Kiểm tra content-type audio/* vì Vite dev trả index.html cho file thiếu.
 Đổi scene: bài cũ nhỏ dần 0.8s rồi dừng, bài mới lớn dần 1s; cùng file thì không phát lại; mỗi file một thẻ Audio + gain
 riêng, giữ lại → quay về scene cũ (vd. từ Stage) phát tiếp đúng chỗ. Không có file nhạc thì chỉ còn hiệu ứng, không lỗi.
 Loop, volume 0.2, chỉ phát sau lần chạm/nhấn đầu tiên, bật/tắt lưu localStorage 'wedding.bgm', tạm dừng khi tab ẩn.
 Bài tự soạn: `npm run make-bgm` (hoặc `node scripts/make-bgm.mjs river` cho một bài; cần afconvert của macOS),
 chuẩn hoá cùng độ to (-16 dBFS RMS), AAC 80kbps, lặp liền mạch:
 gate hộp nhạc Fa trưởng 80bpm · school guitar nylon Sol trưởng 92bpm · hallway celesta + pad Mi♭ trưởng 66bpm ·
 river đàn hạc + piano Rê thứ 72bpm · ceremony sáo + đàn gảy ngũ cung + mõ Đô trưởng 100bpm · stage valse 3/4 Rê trưởng 132bpm.
- Hiệu ứng âm thanh: src/ui/sfx.js, playSfx(name) – tổng hợp bằng Web Audio (dùng chung AudioContext với nhạc nền),
 nút ♪ Tắt là tắt HẾT (nhạc + hiệu ứng). step (bước chân, mỗi frame chạm đất walk_1/walk_3, 0.45),
 type (gõ chữ, cách 1 ký tự, 0.22), interact (bấm nút pill, "pi-póp", 0.55), meow (mèo con tổng hợp, 1.3),
 chime (chuông lấp lánh: chìa hiện ra, nhặt chìa, mở cổng, nhẫn, mở mâm, 0.42), locked (cổng khoá lạch cạch, 0.7),
 splash (mái chèo rẽ nước: "xẹt" cắm chèo → "xoàaa" nhiễu cộng hưởng trượt + rung lục bục ~0.8s → vài giọt nước, 0.85),
 seal (dấu sáp vỡ "tách", 0.8), paper (giấy sột soạt, 0.6), whoosh ("vút", 0.5) – còn trong sfx.js, hiện chưa dùng (từ màn tải phong bì cũ).
 Mức đã đo (OfflineAudioContext): nhạc ×0.2 rms -31 dBFS; step/type ~-28; interact -19; meow -17.
 Hiệu ứng đi qua DynamicsCompressor chung để không vỡ tiếng khi chồng nhau.
 Có file public/assets/audio/sfx_<name>.mp3|m4a|wav thì dùng file thay bản tổng hợp.
- Chặn zoom/scroll/long-press. Desktop test: ←/→/Space.
- lockControls(true/false) khi đang thoại.
- DialogBox (src/ui/DialogBox.js): avatar, tên, text chạy từng chữ, chạm bất kỳ đâu / Space / Enter để tiếp/skip,
 ▼ nhấp nháy. Không bấm: tự sang câu kế sau 2.2s + 45ms/ký tự (tối đa 7s), câu cuối tự đóng.
 Đoạn đã đọc hết lưu localStorage 'wedding.seenDialogs' → lần sau có nút "Bỏ qua ›" trên mép hộp thoại. Khi thoại/xem ảnh: #ui.is-modal ẩn ◀ ▶ + nút pill (Xem thiệp, nhạc vẫn dùng được).
- PhotoViewer (src/ui/PhotoViewer.js): zoom từ vật thể ra giữa màn hình + caption chữ viết tay; khung theo tỉ lệ ảnh
 (ảnh dọc → khung dọc, cao tới 64vh; viewPhoto tự truyền aspect từ texture); chạm/Space/Esc đóng
 (thu về chỗ cũ). Thiếu ảnh → thẻ "Ảnh đang được cập nhật 💌".
- Màu: đỏ #C8102E, trắng #FFFFFF, vàng ánh kim #E8B04B, ánh đèn vàng ấm.
- Font viết tay: Dancing Script 700 (@fontsource/dancing-script, đủ dấu tiếng Việt, tự host), khai báo ở src/ui/fonts.js
 (HANDWRITING). Dùng cho caption ảnh, chữ phấn, câu cầu hôn River. KHÔNG dùng Segoe Script / Bradley Hand…
 (thiếu glyph tiếng Việt → chữ có dấu bị lẫn font). Chữ trong canvas Phaser: BootScene chờ loadFonts() trước khi vào Gate.

## 8. Animation (KHÔNG spritesheet frame-by-frame)
- Nhân vật: setOrigin(0.5, 1).
 - Walk = 4 frame <char>_walk_1..4 đổi theo QUÃNG ĐƯỜNG: cộng dồn |dx|, đủ STEP_PX (40, config.js)
 thì sang frame kế (1→2→3→4→1). Frame 2 và 4 nhấc lên WALK_LIFT_PX (2px, chỉ visual body2d.y).
 Dừng → idle ngay, reset quãng đường + bob. Đổi hướng chỉ flipX. Mimi dùng dx của chính Mimi.
 Thiếu frame walk → frame đó dùng ảnh idle. Logic ở Actor.animate (dùng chung guest + Mimi).
 - Idle = breathing scaleY 1→1.03 (1.5s). flipX khi lùi. Bóng ellipse dưới chân co theo bob.
 - Tăng/giảm tốc mượt.
- Mimi: ĐỨNG YÊN tại mimiSpots (không follow), layer luôn DƯỚI guest (depth actors - 1), luôn quay mặt về phía guest (flipX), idle thở nhẹ, đổi texture theo `emotion`.
 Walk frame của Mimi vẫn preload (dành cho sau này).
- Vật tương tác: pulse 1→1.08 + glow vàng + sparkle khi lại gần.
- Chìa khoá: bounce; nhặt → bay vòng cung lên HUD. Cổng: rung khi khoá, mở → ảnh gate_open + flash.
- Mâm: khăn trượt lên + fade, đổi texture mở, nảy + hạt vàng. Đèn lồng: sway ±5° lệch pha.
- Particles: sparkle, petals (rơi sin), fireworks, tears, ripple. Tối đa ~60–80 hạt.
 Đã có: fallingPetals (cánh phượng hình thìa có móng vàng, mép nhăn – vẽ canvas 44×32, 3 sắc đỏ cam + cánh cờ
 vàng chấm đỏ hiếm; rơi 16–30px/s, đung đưa + lật cánh).
 sparkle(scene, x, y, { count, spread, depth, size }): vài sao 4 cánh loé tắt quanh một điểm, mỗi lần loé đổi chỗ.
 ripple(scene, x, y, {...}): vòng gợn nước. burst(scene, x, y, {...}): hạt vàng bung lên rồi rơi.
 softGlow(scene, x, y, w, h, color, alpha): quầng sáng gradient mềm (dùng thay ellipse đặc – không lộ viền tròn).
 rain(scene, { count, wind, onSplash }): mưa xiên gắn màn hình. windLeaves(scene, { count, wind, top, bottom }): lá bay theo gió.
- River:
 - Thuyền cố định giữa màn hình, thế giới trôi ngược.
 - Parallax: núi xa 0.1x, vách đá 0.4x, nước 1x (TileSprite).
 - Nước: TileSprite nền + 2 dải gợn sóng trôi lệch tốc độ (luôn trôi nhẹ khi đứng yên),
 vệt phản chiếu vàng nhấp nháy, phản chiếu thuyền (flipY, alpha 0.25, tint teal).
 - Thuyền: bob y ±5px/1.6s + angle ±2° lệch pha.
 - Giữ nút Chèo: nhịp chèo 800ms – oar sweep ±25° quanh tay cầm (sprite oar riêng),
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
 couple_wave, couple_pose, groom_bow_1/2, bride_bow_1/2 (giao bái: 1 đứng quay vào nhau, 2 cúi; 384×512), guest_male_idle, guest_male_walk_1..4, guest_male_boat,
 guest_female_idle, guest_female_walk_1..4, guest_female_boat,
 mimi_happy, mimi_jump, mimi_surprised, mimi_cry, mimi_wave, mimi_walk_1..4, mimi_avatar
 (chưa có mimi_idle: key mimi_idle tạm trỏ tới mimi_happy trong assets.js)
 (walk_1..4: cùng canvas, đã căn đáy; 1 = contact phải, 2 = passing, 3 = contact trái, 4 = passing.
 File *_walk.webp không đánh số là bản cũ, không dùng. Chạy `npm run trim-assets` nếu frame còn viền trong suốt thừa.)
- objects/: frame_small (khung gỗ, tranh hành lang), frame_gold (khung vàng, chưa dùng), key, flower_pot (chậu hoa trên bàn, giấu chìa),
 gate_closed, gate_open (cổng Hallway), boat, oar, ring,
 tray_closed (mâm phủ khăn), tray_trau_cau, tray_banh_phu_the, tray_tra_mut, tray_ruou (mâm đã mở),
 lantern, song_hy, petal_red, petal_white.
 Chưa có file: boat, oar.
- backgrounds/: <scene>_far, <scene>_mid, <scene>_near với scene ∈ gate, school, hallway, river, ceremony;
 gate: far = trời (parallax 0.2, lặp), mid = sân + cổng (scrollFactor 1, vẽ 1 lần, thế giới rộng bằng ảnh mid = 2160px,
 cổng ở giữa ảnh → x 1080), near tắt.
 stage là 1 ảnh duy nhất (stage.webp).
- audio/: bgm_gate / bgm_school / bgm_hallway / bgm_river / bgm_ceremony / bgm_stage .m4a (đã có, tự tạo),
 bgm_<scene>.mp3 hoặc bgm.mp3 (tuỳ chọn: bài bạn muốn dùng, được ưu tiên),
 sfx_meow / sfx_step / sfx_type / sfx_interact (.mp3|.m4a|.wav, tuỳ chọn – thay bản tổng hợp).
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
- Sheet `guests` cột (tìm theo TÊN tiêu đề, không theo vị trí; được thêm cột riêng): code, name, nickname, gender, honorific, side, status, guests, wish, joinedAt, inviteUrl.
 nickname = tên gọi ngắn → API trả name = nickname || name (họ tên đầy đủ chỉ dùng trong mail). inviteUrl = SITE_URL + /?code=, fillMissingCodes() điền,
 refreshInviteUrls() viết lại khi đổi SITE_URL; setupSheet() thêm cột thiếu vào cuối (chạy lại an toàn). Script properties: ADMIN_EMAIL, SITE_URL, SHEET_ID (tuỳ chọn).
- Frontend api.js: import.meta.env.VITE_API_URL, timeout, thông báo lỗi thân thiện + thử lại.
 Đã làm: fetchGuest(code) / submitRsvp({code, guests, wish}); timeout 10s, GET tự thử lại 1 lần khi lỗi mạng (POST không);
 lỗi → ApiError { code, message (tiếng Việt), retryable }; dữ liệu trả về được chuẩn hoá lại (không tin server).
 Apps Script không đặt được HTTP status → lỗi nằm trong JSON { ok: false, status, error } (404 not_found, 409 already_joined, 400, 503 busy).
 Thiếu VITE_API_URL hoặc có ?mock=1 + MODE debug → mã giả DEMO1234 (chị Lan, nhà gái) / DEMO5678 (anh Minh, nhà trai) / JOINED01 (đã joined).
 state.js: loadGuest() (BootScene chờ cùng font, tối đa 6s) → state.guestStatus none | ok | invalid | error; hasInvite(), markJoined().
 Boot tải lại ảnh nhân vật đúng giới tính sau khi biết khách (preload chạy trước, mặc định nam).
 Code.gs: lời chúc bắt đầu = + - @ được thêm ' (chặn công thức); tiện ích chạy tay setupSheet(), fillMissingCodes() (mã 10 ký tự).
 Hướng dẫn tạo Sheet + deploy: apps-script/README.md.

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
/src/ui (overlay, controls, confirmDialog, audio, orientation (xoay khung khi dọc), DialogBox, PhotoViewer, RSVPPopup)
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
- [x] Step 3 – DialogBox + template + story.json + TriggerSystem + PhotoViewer (Gate, School);
    Gate bắt buộc nói chuyện Mimi trước, mũi tên trên đầu Mimi; Stage có nút quay lại màn chơi đang dở;
    thoại tự chuyển + nút Bỏ qua, bảng School polaroid, hoa phượng rơi, nhạc nền bgm.m4a;
    hiệu ứng âm thanh (bước chân, gõ chữ, nút, mèo gợi ý) chung nút tắt; mũi tên mép màn hình; xưng anh/chị theo giới tính
- [x] Step 4 – HallwayScene (nhân vật sau hàng cột, tranh treo, chìa khoá giấu trong chậu hoa cạnh cổng, HUD chìa, cổng rung/mở + flash, gợi ý ◀ + Mimi nhắc 10s);
    sparkle (particles.js), âm chime/locked, TriggerSystem blink/canGuide, StoryScene.say, ?scene= khi dev
- [x] Step 5 – RiverScene (chèo thuyền, nhẫn, StoryCard cầu hôn, ảnh dọc) + CeremonyScene (4 mâm quả, đèn lồng, cô dâu chú rể);
    once / options trong story.json, ripple / burst / softGlow, âm splash;
    nút "Chèo" ở River, nhẫn bay lên giữa màn hình, tiếng chèo rẽ nước, nhạc nền riêng từng scene (crossfade)
- [x] Step 6 – Apps Script + api.js (Code.gs + README deploy, api.js timeout/thử lại/lỗi thân thiện, mã giả khi debug, Boot tải khách trước Gate)
- [x] Step 7 – StageScene + RSVP (mở màn đèn rọi, thiệp DOM theo side + đếm ngược + bản đồ + .ics, popup RSVP, ăn mừng, xoá watermark stage.webp)
- [x] Step 8 – Màn tải Mimi chạy trên sợi chỉ đỏ, thoại theo trend, tối ưu ảnh (25.8MB → 1MB: walk frame 512px, WebP q88),
    OG meta + og.jpg 1200×630 + favicon, MODE tự động (dev = debug, build = release), CI/CD GitHub Actions → GitHub Pages khi push main