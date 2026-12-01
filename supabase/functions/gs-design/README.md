# gs-design

Proxy cho trang design editor: trình duyệt không gọi thẳng được admin API của GameSpark (không có CORS), nên hàm này giữ khóa, ký HMAC và đọc/ghi các bảng metadata `md_<table>`. Riêng `crew` nằm ở `md_characters` (`COLLECTION` trong `core.js`): trên DEV collection runtime cũ `cd_crew` giữ tên logic `crew`.

**Khóa là MCP key của project `repo-2d-topdown` trên DEV. Tuyệt đối không commit khóa/secret vào repo.**

## Đặt secret

```
supabase secrets set GS_BASE=https://gamespark-dev.hlo.vn GS_PROJECT=repo-2d-topdown GS_KEY=... GS_SECRET=... DESIGNER_EMAILS=a@x.com,b@y.com
```

`DESIGNER_EMAILS`: danh sách email được sửa, cách nhau bằng dấu phẩy, không phân biệt hoa thường. `SUPABASE_URL` và `SUPABASE_ANON_KEY` do nền tảng cấp sẵn.

## Deploy

```
supabase functions deploy gs-design --no-verify-jwt
```

Bắt buộc `--no-verify-jwt`: cổng JWT của nền tảng chặn preflight CORS; hàm tự kiểm tra token bên trong.

## Chạy local

```
node supabase/functions/gs-design/dev-server.mjs
```

Đọc khóa từ `%USERPROFILE%/.hlo-gs/credentials`, nghe `127.0.0.1:8787` (đổi bằng `PORT`), không xác thực. Chỉ dùng trên máy mình.

## Kiểm thử

- `node test/design-proxy.js`: core.js với GameSpark DEV thật, chỉ dryRun, không ghi gì.
- `node test/design-live.js` (cần dev server đang chạy): mở `design.html` thật, GHI `quests/daily.pick` +1 lên DEV rồi hoàn lại.
- `node test/design-editor.js`: giao diện với proxy giả trong bộ nhớ, không chạm mạng.

Khoá MCP tạo được bảng metadata nhưng KHÔNG xoá được (`data/collections/drop` trả 403, chỉ mở cho phiên đăng nhập người). Bảng tạo nhầm phải xoá tay ở Data Explorer.

## Chi phí dịch vụ

Hai action `guard` (đọc `cd_cost_guard` và `cd_cost_meter` tháng này, tháng trước) và `guard_save` (kiểm rồi ghi một doc `cd_cost_guard` bằng `/data/update`, chưa có doc thì `/data/insert`). Không nằm trong `KNOWN` vì là collection runtime, không phải bảng `md_*`.

## Phát hành & bảo trì

Hai action `gate` (đọc doc `default` của `cd_client_gate`; chưa có doc hay thiếu trường thì trả giá trị tắt cổng, kèm `exists`) và `gate_save` (kiểm cả doc: `maintenance.on` boolean, `message` chuỗi tối đa 300 ký tự, `until` null hoặc giờ UTC ISO-8601 có `Z`, `netMaintenance.eos` và `netMaintenance.utp` (bảo trì mạng EOS và Netcode, mỗi mục đúng ba trường on, message, until như maintenance; doc cũ thiếu trường này thì đọc ra tắt), `minBuild.webgl/android/ios` số nguyên 0..10^9, `storeUrls.android/ios` trống hoặc link https; thừa hay thiếu trường là 400; rồi `/data/update`, chưa có doc thì `/data/insert`). Trang chặn thêm bản web tối thiểu lớn hơn `build` trong `games/repo2d-unity/version.json` (chưa có file thì bỏ qua); proxy không kiểm điều này.

## Skins (ảnh lên Supabase Storage)

Action `upload_skin` `{ kind: "still"|"walk", n, data: <PNG base64> }` (chỉ designer, như mọi action): kiểm PNG, ≤ 512 KB, mỗi cạnh ≤ 2048 px, 2 hàng (still 1 cột; walk n cột, rộng chia hết n), rồi lưu vào bucket công khai `skins` với tên `<sha256>.png`, `Cache-Control: public, max-age=31536000, immutable`. Bucket tự tạo ở lần đầu (idempotent); cùng byte thì chỉ HEAD, không gửi lại. Trả `{ url, sha256, bytes, w, h, existed }`. Dùng `SUPABASE_SERVICE_ROLE_KEY` do nền tảng cấp sẵn cho Edge Function (không cần đặt secret). Bảng `skins` ở `LIVE_WHOLE` và có luật kiểm dòng (`skinRule`). Local: đặt `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` cho dev-server nếu muốn thử upload thật; test dùng Storage giả.

## Thu (mail_campaigns)

Bang `mail_campaigns` o `KNOWN` + `LIVE_WHOLE` (cd_live_config, nhu `skins`) va co luat kiem dong (`mailRule`, khop `js/mail-campaigns.js`). Them bang nay can DEPLOY LAI gs-design: ban cu khong liet ke no, trang bao "server dang chay ban cu".
