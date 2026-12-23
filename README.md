# Wedding Invitation Game

Cần Node 20.19+ hoặc 22.12+.

    npm install
    npm run dev       # mở http://localhost:5173/?code=TEST01
    npm run build     # xuất ra dist/
    npm run preview   # xem thử bản build

Test trên điện thoại cùng Wi-Fi: mở địa chỉ "Network" mà `npm run dev` in ra.

## Chế độ debug / release

`npm run dev` tự chạy chế độ **debug** (nút Debug, `?scene=`, `?mock=1`…); `npm run build` tự là **release** (bản gửi khách).
Ép chế độ khác: `VITE_MODE=debug npm run build`.

## Deploy (GitHub Pages + CI/CD)

Mỗi lần **push lên `main`**, GitHub Actions (`.github/workflows/deploy.yml`) tự build và đưa bản mới lên
`https://<tài-khoản>.github.io/<tên-repo>/` sau khoảng 1–2 phút. Theo dõi ở tab **Actions** của repo.

Cài đặt một lần:
1. Repo → **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Repo → **Settings → Secrets and variables → Actions → New repository secret**:
   `VITE_API_URL` = URL Apps Script Web App (giống trong `.env.local`).
3. Tab **Actions → Deploy → Run workflow** (hoặc push một commit) để deploy lần đầu.
4. Apps Script → Project Settings → Script properties: `SITE_URL` = địa chỉ trang ở trên (không cần `/` cuối),
   rồi chạy `refreshInviteUrls()` để cột `inviteUrl` trong Sheet dùng địa chỉ thật.
