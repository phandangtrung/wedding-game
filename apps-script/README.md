# Backend – Google Apps Script

## 1. Tạo Sheet + script
1. Tạo Google Sheet mới (để **private**, không chia sẻ link).
2. Trong Sheet: **Extensions → Apps Script**, xoá code mẫu, dán toàn bộ `Code.gs`, lưu.
3. Chọn hàm `setupSheet` → **Run** (lần đầu Google hỏi quyền → cho phép). Tab `guests` + hàng tiêu đề được tạo.

## 2. Nhập danh sách khách
Cột được tìm theo **tên tiêu đề** ở hàng 1, nên thứ tự cột không quan trọng và có thể thêm cột riêng (vd. `note`).
Điền từ hàng 2, để trống `code`, `status`, `inviteUrl`:

| code | name | nickname | gender | honorific | side | status | guests | wish | joinedAt | inviteUrl |
|---|---|---|---|---|---|---|---|---|---|---|
| | Vũ Hà Thanh Vân | Vân | female | chị | nha_gai | | | | | |

- `nickname`: tên gọi ngắn để Mimi xưng hô ("Xin chào chị Vân!"); trống → dùng `name`. Họ tên đầy đủ chỉ dùng trong mail báo.
- `gender`: `male` / `female`
- `honorific`: `anh` / `chị` / `cô` / `chú` (trống hoặc `bạn` → anh/chị theo giới tính)
- `side`: `nha_trai` / `nha_gai`

Chạy hàm `fillMissingCodes` → mỗi khách có mã mời 10 ký tự ngẫu nhiên, status = `pending`, và cột `inviteUrl`
có link mời riêng (cần `SITE_URL`, xem mục 3) → copy link gửi khách.
Đổi tên miền thiệp: sửa `SITE_URL` rồi chạy `refreshInviteUrls` (mã mời giữ nguyên).
Sheet cũ thiếu cột mới (`nickname`, `inviteUrl`): chạy lại `setupSheet` – cột được thêm vào cuối, dữ liệu giữ nguyên.

## 3. Cấu hình
**Project Settings (bánh răng) → Script properties**:
- `ADMIN_EMAIL` = email nhận báo khi khách xác nhận (bỏ trống = không gửi mail).
- `SITE_URL` = địa chỉ thiệp, vd. `https://thiep.example.com` (chưa deploy thì tạm dùng `http://localhost:5173` để thử).
- `SHEET_ID` (tuỳ chọn) = chỉ cần khi script tạo riêng, không gắn với Sheet.

## 4. Deploy Web App
**Deploy → New deployment → Web app**:
- Execute as: **Me**
- Who has access: **Anyone**

Copy URL dạng `https://script.google.com/macros/s/.../exec` → điền vào `.env.local`
(và biến môi trường `VITE_API_URL` trên Vercel/Netlify):

```
VITE_API_URL=https://script.google.com/macros/s/.../exec
```

Sửa `Code.gs` sau này: **Deploy → Manage deployments → Edit → Version: New version** (giữ nguyên URL).

## 5. Kiểm tra nhanh
Mở trên trình duyệt: `<URL>?action=guest&code=<một code trong sheet>` → thấy `{"ok":true,"guest":{...}}`.

Khi chưa có `VITE_API_URL`, bản debug dùng mã giả `DEMO1234` (chị Lan, nhà gái), `DEMO5678` (anh Minh, nhà trai),
`JOINED01` (đã xác nhận) để thử giao diện.
