# delete-account

Xoá **tài khoản hub của chính người gọi**: hàng `auth.users` và mọi hàng trỏ tới nó (`profiles`, `game_saves`, hàng chợ `pokeone` theo `on delete cascade`; `feedback.reporter` thành `null` theo `on delete set null`, xem `db/*.sql`). Vạn Khối gọi nó từ nút "Xoá tài khoản" (đang tắt bằng cờ). Viết bởi phiên Vạn Khối theo brief Addendum 16; **chưa deploy**, chờ điều phối viên xem.

## Giao kèo HTTP

| Gọi | Auth | Trả |
|---|---|---|
| `POST /functions/v1/delete-account`, JSON `{"confirm":"DELETE MY ACCOUNT"}` | `Authorization: Bearer <access token hub>` + `apikey: <anon>` | 200 `{"ok":true,"deleted":"<uuid>"}` |

- Cờ tắt (secret `ACCOUNT_DELETE_ENABLED` khác `"1"`): 503, không gọi gì ra ngoài.
- Thiếu token: 401. Token sai/hết hạn (`GET /auth/v1/user` từ chối): 401. Thiếu câu xác nhận: 400.
- Người bị xoá **chỉ lấy từ token**; `user_id`/`id` trong body bị bỏ qua.
- Xoá `game_saves` trước; nếu bước đó hỏng thì 502 và tài khoản còn nguyên. Xoá `auth.users` hỏng: 502.
- Service role key chỉ đọc từ biến môi trường của function, không bao giờ trả về client.

## Test

Offline, fake Supabase, không cần mạng hay key:

```sh
node --experimental-strip-types --no-warnings --test supabase/functions/delete-account/test.mjs
```

Kết quả lúc viết (2026-12-12, Node 22): 6/6 đạt (tắt → 503 không gọi gì; thiếu token/xác nhận; token sai bị từ chối trước mọi lệnh xoá; chỉ xoá người gọi dù body ghi id khác; xoá save hỏng thì giữ tài khoản; CORS).

## Deploy (điều phối viên làm)

```sh
supabase functions deploy delete-account --project-ref <project-ref>
# để tắt khi mới deploy (mặc định đã tắt vì secret chưa có); bật khi chủ dự án đồng ý:
supabase secrets set ACCOUNT_DELETE_ENABLED=1 --project-ref <project-ref>
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` Supabase tự cấp cho mọi Edge Function. Function kiểm token bằng `/auth/v1/user`, nên deploy với `--no-verify-jwt` hay không đều đúng; để mặc định (gateway cũng kiểm JWT) là chặt nhất.

## Kiểm sau deploy (trên một tài khoản thử, không dùng tài khoản thật)

1. Tạo tài khoản thử, đăng nhập hub, mở Vạn Khối cho nó lưu cài đặt (có 1 hàng `game_saves`).
2. Cờ tắt: gọi function → 503; tài khoản còn.
3. Bật cờ; gọi không có câu xác nhận → 400; tài khoản còn.
4. Gọi đúng → 200. Kiểm: `select count(*) from auth.users where id = '<uuid>'` = 0, `select count(*) from game_saves where user_id = '<uuid>'` = 0, `profiles` = 0; access token cũ gọi `/auth/v1/user` → 401 (có thể sau tối đa 1 giờ hết hạn token; refresh token bị huỷ ngay).
5. Tắt cờ lại nếu chủ dự án chưa muốn mở cho mọi người.
