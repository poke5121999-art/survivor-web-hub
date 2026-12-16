// Logic của hàm gs-funnel, dùng chung cho vỏ Edge (Deno, index.ts) và bài kiểm Node: không có xác thực ở đây (index.ts xác thực designer trước).
// Trang mở ra chỉ ĐỌC cache (Supabase Storage, bucket riêng "funnel-cache"); chỉ khi cache quá 60 phút mới tính lại, và tính lại tốn
// truy vấn của khoá mcp (60 truy vấn/giờ mỗi khoá, dùng chung với CLI của người khác) nên có sổ hạn mức: không đủ thì phát bản cũ kèm giờ của nó.
import { computeFunnel, filterFor, queryCount, runOf } from "./funnel-core.js";

export const TTL_SEC = 3600;
export const QUOTA_LIMIT = 50;        // chừa 10 truy vấn cho người dùng CLI
export const LOCK_SEC = 150;          // một lần tính lại chạy tối đa ngần này giây
export const BUCKET = "funnel-cache";
const ENVS = ["dev", "live"];
const BUILD = /^[A-Za-z0-9._+-]{1,40}$/;
const fail = (status, code, message) => ({ status, json: { ok: false, error: { code, message } } });

export function parseRequest(body) {
  if (!body || typeof body !== "object") return { error: "body không phải object JSON" };
  const env = body.env === undefined ? "dev" : body.env;
  if (!ENVS.includes(env)) return { error: `env "${env}" không hợp lệ (dev hoặc live)` };
  const range = body.range === undefined ? 7 : body.range;
  if (range !== 7 && range !== 30) return { error: "range chỉ nhận 7 hoặc 30" };
  const platform = body.platform === undefined ? "all" : body.platform;
  if (!["all", "mobile", "steam"].includes(platform)) return { error: "platform chỉ nhận all, mobile hay steam" };
  const build = body.build === undefined || body.build === "" ? "" : body.build;
  if (build && (typeof build !== "string" || !BUILD.test(build))) return { error: "build không hợp lệ" };
  const test = body.test === undefined ? false : body.test;
  if (typeof test !== "boolean") return { error: "test phải là boolean" };
  return { env, range, platform, build, test };
}

export const cacheKey = ({ env, range, platform, build, test }) => `${env}/f_${range}_${platform}_${build ? build.replace(/[^A-Za-z0-9.-]/g, "_") : "all"}${test ? "_t" : ""}.json`;
export const CACHE_VER = 3;   // đổi cách tính thì tăng: bản cache cũ thành "cần tính lại" (vẫn phát làm bản cũ nếu không tính được)
const isDefault = (r) => r.platform === "all" && !r.build && !r.test;

// deps: { query(env, metric, view), store: { get(path) -> object|null, put(path, object) }, now() -> ms, sleep(ms) }
export async function handleFunnel(body, deps) {
  const r = parseRequest(body);
  if (r.error) return fail(400, "INVALID", r.error);
  const { store } = deps, now = deps.now ? deps.now() : Date.now();
  const key = cacheKey(r);
  const cached = await store.get(key);
  const ageSec = cached ? Math.max(0, Math.round((now - cached.computedAt) / 1000)) : null;
  const options = (await store.get(`${r.env}/options.json`)) || null;
  const reply = (extra) => ({ status: 200, json: Object.assign({ ok: true, env: r.env, range: r.range, platform: r.platform, build: r.build, test: r.test, options: options && options.builds ? options.builds : [] }, extra) });

  if (cached && cached.v === CACHE_VER && ageSec < TTL_SEC) return reply({ state: "fresh", data: cached.data, computedAt: cached.computedAt, ageSec });

  const stale = (why, message) => reply(cached
    ? { state: "stale", why, message, data: cached.data, computedAt: cached.computedAt, ageSec }
    : { state: "empty", why, message, data: null, computedAt: null, ageSec: null });

  // Sổ hạn mức: các lượt truy vấn trong 1 giờ qua của khoá môi trường này + khoá chống hai lần tính chồng nhau.
  const qpath = `${r.env}/quota.json`;
  const quota = (await store.get(qpath)) || { events: [], lock: null };
  quota.events = (quota.events || []).filter((e) => now - e[0] < 3600 * 1000);
  const used = quota.events.reduce((a, e) => a + e[1], 0);
  const needed = queryCount(true) + (isDefault(r) ? 1 : 0);
  if (quota.blocked && quota.blocked > now) return stale("quota", `GameSpark đang từ chối vì hết hạn mức truy vấn của khoá; thử lại sau khoảng ${Math.ceil((quota.blocked - now) / 60000)} phút.`);
  if (quota.lock && quota.lock > now) return stale("busy", "Đang có một lần tính lại khác, cho tới khi xong thì xem bản cũ.");
  if (used + needed > QUOTA_LIMIT) return stale("quota", `Hạn mức truy vấn (${used}/${QUOTA_LIMIT} trong 1 giờ qua) không đủ cho lần tính lại (${needed}).`);

  quota.lock = now + LOCK_SEC * 1000;
  await store.put(qpath, quota);
  let ran = 0;
  const query = async (metric, view) => {
    for (let attempt = 0; ; attempt++) {
      ran++;
      try { return await deps.query(r.env, metric, view); }
      catch (e) {
        // 429 một-truy-vấn-một-lúc (khoá đang chạy truy vấn khác): thử lại vài lần trước khi bỏ.
        // Chỉ thử lại khi phải chờ ngắn; "gọi lại sau 600 giây" là hết hạn mức giờ, thử lại chỉ phí thời gian.
        if (e && e.code === "RATE_LIMITED" && attempt < 3 && deps.sleep && (e.retryAfter || 4) <= 20) { await deps.sleep((e.retryAfter || 4) * 1000); continue; }
        throw e;
      }
    }
  };
  try {
    // Bảng beat online (thứ tự chơi + tên Việt). Đọc lỗi thì phễu vẫn chạy, mọi beat vào "BEAT KHÁC".
    const num = (v) => (v && typeof v === "object" ? Number(v.$numberInt ?? v.$numberLong ?? v.$numberDouble) : v);
    let beatsTable = null;
    if (deps.beatsTable) { try { beatsTable = ((await deps.beatsTable(r.env)) || []).map((b) => Object.assign({}, b, { run: num(b.run) })); } catch (_) { beatsTable = null; } }
    const data = await computeFunnel(query, { range: r.range, filter: filterFor(r), wantPct: true, includeTest: r.test, beatsTable });
    // Đủ để vẽ một bản chụp: trang không cần cấu trúc nào ngoài data.
    const stamp = deps.now ? deps.now() : Date.now();
    await store.put(key, { v: CACHE_VER, computedAt: stamp, data });
    let builds = options && options.builds;
    if (isDefault(r)) {
      try {
        builds = await listBuilds(deps.query, r.env);
        await store.put(`${r.env}/options.json`, { computedAt: stamp, builds });
        ran++;
      } catch (_) { /* danh sách bản build chỉ để lọc, thiếu thì thôi */ }
    }
    quota.events.push([now, ran]); quota.lock = null;
    await store.put(qpath, quota);
    return { status: 200, json: { ok: true, env: r.env, range: r.range, platform: r.platform, build: r.build, test: r.test, options: builds || [], state: "computed", data, computedAt: stamp, ageSec: 0, queries: ran } };
  } catch (e) {
    quota.events.push([now, ran]); quota.lock = null;
    await store.put(qpath, quota).catch(() => null);
    const why = e && e.code === "RATE_LIMITED" ? "quota" : "error";
    if (why === "quota") { quota.blocked = now + (e.retryAfter || 600) * 1000; await store.put(qpath, quota).catch(() => null); }
    return stale(why, why === "quota" ? "GameSpark từ chối vì hết hạn mức truy vấn của khoá." : `Tính lại lỗi: ${(e && e.message) || e}`);
  }
}

// Bản build có người mở game trong 14 ngày gần nhất, nhiều người nhất trước (chọn lọc theo bản).
async function listBuilds(query, env) {
  const a = await query(env, { kind: "players", event: "session_start" }, { range: 14, bucket: "week", show: "count", by: { builtin: "app" } });
  const rows = [];
  for (const s of a.series || []) {
    if (s.value === undefined || s.value === "unset" || s.value === "other" || !BUILD.test(String(s.value))) continue;
    rows.push([String(s.value), (s.points || []).reduce((x, p) => x + (((p.values || [])[0] || {}).count || 0), 0)]);
  }
  return rows.sort((x, y) => y[1] - x[1]).slice(0, 12).map(([name, n]) => ({ name, players: n }));
}

export { runOf };
