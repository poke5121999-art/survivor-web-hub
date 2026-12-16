# gs-funnel

Phễu hướng dẫn người chơi mới cho trang `ftue-funnel.html`. Giữ khoá mcp của GameSpark (dùng chung secret với `gs-design`: `GS_BASE/GS_PROJECT/GS_KEY/GS_SECRET` cho DEV, `GS_LIVE_*` cho LIVE chỉ đọc), cùng cổng đăng nhập (token hub + `DESIGNER_EMAILS`). Không có đường ghi nào vào GameSpark: chỉ `POST .../analytics/game/query`.

Body `{ env: "dev"|"live", range: 7|30, platform: "all"|"mobile"|"steam", build?: "<bản>" }` hay `{ action: "info" }` (môi trường có khoá). Trả `{ ok, state, data, computedAt, ageSec, options, ... }` với `state`:
- `fresh`: cache dưới 60 phút, không tốn truy vấn nào.
- `computed`: vừa tính lại (23 truy vấn, +1 cho danh sách bản build ở bộ lọc mặc định) rồi lưu cache.
- `stale`: cần tính lại nhưng không được (`why`: `quota` hết hạn mức hay GameSpark 429, `busy` đang có lần tính khác, `error`), phát bản cũ kèm `computedAt`.
- `empty`: chưa có bản nào và không tính được.

Cache ở Supabase Storage, bucket riêng `funnel-cache` (tự tạo lần ghi đầu): `<env>/f_<range>_<nền tảng>_<build>.json`, `<env>/options.json`, `<env>/quota.json` (sổ truy vấn 1 giờ qua + khoá chống tính chồng; trần 50/60 để chừa cho CLI). Mở trang không tốn hạn mức.

`funnel-core.js` là bản chép nguyên văn của `REPO_Meta/tools/ftue-funnel-core.mjs` (cùng định nghĩa truy vấn với CLI `tools/ftue-funnel.mjs`); sửa ở REPO_Meta rồi chép lại.

## Deploy

```
npx supabase functions deploy gs-funnel --project-ref jvdguaecnllejdmgytia --no-verify-jwt --use-api
```
Không cần secret mới. `--no-verify-jwt` vì cổng JWT chặn preflight CORS; hàm tự kiểm token.

## Chạy và kiểm thử

- `node test/ftue-funnel.js`: logic (đếm người, cache, hạn mức, mô hình trang), không mạng.
- `node test/ftue-funnel-page.js`: trang bằng Chromium của Playwright với hàm giả.
- `node --experimental-strip-types supabase/functions/gs-funnel/dev-server.mjs`: chạy THẬT `index.ts` trên máy (Supabase giả, GameSpark thật; `GS_LIVE=1` thêm LIVE chỉ đọc), rồi `API=http://127.0.0.1:8788/ node test/ftue-funnel-page.js --real`.
