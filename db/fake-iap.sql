-- Sự kiện của cửa hàng nạp giả (js/fake-shop.js). Chạy trong Supabase SQL editor, một lần, sau schema.sql. Chạy lại vô hại.
-- CHƯA áp vào CSDL thật: chủ hub phải tự chạy. Chưa chạy thì module vẫn chạy, chỉ giữ sự kiện trong localStorage.
--
-- Ai làm được gì:
--   anon, authenticated  chỉ gửi thêm hàng (insert), không đọc, không sửa, không xoá.
--   Đọc số liệu: dashboard Supabase hoặc service_role (không có policy select cho client, vì anon_id là định danh người chơi).
-- Client gửi kèm header Prefer: return=minimal, bắt buộc vì không có quyền select.

create table if not exists public.fake_iap_events (
  id         bigint      generated always as identity primary key,
  game_id    text        not null check (game_id ~ '^[a-z0-9-]{1,40}$'),
  anon_id    text        not null check (char_length(anon_id) between 8 and 64),
  session_no int         not null default 1 check (session_no between 0 and 100000),
  name       text        not null check (name ~ '^[a-z0-9_]{1,40}$'),
  data       jsonb       not null default '{}'::jsonb check (pg_column_size(data) <= 2048),
  client_ts  timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists fake_iap_events_game_idx on public.fake_iap_events (game_id, created_at desc);

alter table public.fake_iap_events enable row level security;

revoke all on public.fake_iap_events from anon, authenticated;
grant insert (game_id, anon_id, session_no, name, data, client_ts) on public.fake_iap_events to anon, authenticated;

drop policy if exists "fake_iap_events_insert_any" on public.fake_iap_events;
create policy "fake_iap_events_insert_any" on public.fake_iap_events
  for insert to anon, authenticated with check (true);
