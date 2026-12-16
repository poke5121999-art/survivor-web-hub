import { handleFunnel, BUCKET } from "./funnel.js";

const ALLOWED_ORIGIN = "https://poke5121999-art.github.io";
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;
const enc = new TextEncoder();

function corsHeaders(origin: string | null): Record<string, string> {
  const ok = origin !== null && (origin === ALLOWED_ORIGIN || LOCAL_ORIGIN.test(origin));
  return {
    ...(ok ? { "Access-Control-Allow-Origin": origin! } : {}),
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function reply(status: number, json: unknown, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(json), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
const err = (code: string, message: string) => ({ ok: false, error: { code, message } });

const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

// Khoá mcp của từng môi trường. LIVE chỉ để ĐỌC (analytics/game/query); hàm này không có đường ghi nào.
function gsEnv(name: string): { base: string; project: string; key: string; secret: string } | null {
  if (name === "live") {
    const base = Deno.env.get("GS_LIVE_BASE"), key = Deno.env.get("GS_LIVE_KEY"), secret = Deno.env.get("GS_LIVE_SECRET");
    return base && key && secret ? { base, project: Deno.env.get("GS_LIVE_PROJECT") ?? "repo-2d-topdown", key, secret } : null;
  }
  return { base: Deno.env.get("GS_BASE")!, project: Deno.env.get("GS_PROJECT")!, key: Deno.env.get("GS_KEY")!, secret: Deno.env.get("GS_SECRET")! };
}

// Gọi admin API (chỉ đọc: analytics/game/query và data/query), ký như SDK (HMAC-SHA256 path\nts\nnonce\nsha256(body)).
async function gsCall(envName: string, sub: string, payload: unknown) {
  const e = gsEnv(envName);
  if (!e) throw Object.assign(new Error(`chưa có khoá ${envName} chỉ đọc`), { code: "NO_ENV" });
  const path = `/admin/api/projects/${e.project}/${sub}`;
  const body = JSON.stringify(payload);
  const ts = String(Math.floor(Date.now() / 1000));
  const nonce = hex(crypto.getRandomValues(new Uint8Array(12)).buffer);
  const key = await crypto.subtle.importKey("raw", enc.encode(e.secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const msg = `${path}\n${ts}\n${nonce}\n${hex(await crypto.subtle.digest("SHA-256", enc.encode(body)))}`;
  const sig = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(msg)))));
  const res = await fetch(e.base + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-GS-Key": e.key, "X-GS-Ts": ts, "X-GS-Nonce": nonce, "X-GS-Sign": sig },
    body,
  });
  const text = await res.text();
  let j: any = null;
  try { j = JSON.parse(text); } catch { /* không phải JSON */ }
  if (res.status === 429 || (j && j.error && j.error.code === "RATE_LIMITED")) {
    const wait = Number((/(\d+)\s*(?:giây|s\b)/.exec(text) ?? [])[1] ?? 4);
    throw Object.assign(new Error("hết hạn mức truy vấn"), { code: "RATE_LIMITED", retryAfter: wait });
  }
  if (!res.ok || !j || j.ok === false) throw Object.assign(new Error((j && j.error && j.error.message) || `HTTP ${res.status} ${text.slice(0, 160)}`), { code: "UPSTREAM" });
  return j;
}
async function gsQuery(envName: string, metric: unknown, view: unknown) {
  const j = await gsCall(envName, "analytics/game/query", { metric, view });
  if (!j.answer) throw Object.assign(new Error("câu trả lời thiếu answer"), { code: "UPSTREAM" });
  return j.answer;
}
// Bảng beat online: md_ftue_rules.default.beats. LIVE chưa có bảng thì dùng của DEV (cùng dữ liệu thiết kế).
async function beatsTable(envName: string) {
  const read = async (n: string) => {
    const j = await gsCall(n, "data/query", { collection: "md_ftue_rules", limit: 1 });
    const d = (j.docs || [])[0];
    return d && Array.isArray(d.beats) ? d.beats : null;
  };
  return (await read(envName).catch(() => null)) ?? (envName !== "dev" ? await read("dev") : null);
}

// Cache trong Supabase Storage, bucket riêng (không public). Khoá service-role do nền tảng cấp sẵn cho Edge Function.
function storage() {
  const base = Deno.env.get("SUPABASE_URL")!.replace(/\/+$/, "") + "/storage/v1";
  const auth = { Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""}`, apikey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "" };
  let bucketOk = false;
  return {
    async get(path: string) {
      const r = await fetch(`${base}/object/${BUCKET}/${path}`, { headers: auth, cache: "no-store" });
      if (!r.ok) { await r.text(); return null; }
      try { return await r.json(); } catch { return null; }
    },
    async put(path: string, obj: unknown) {
      const body = JSON.stringify(obj);
      const up = () => fetch(`${base}/object/${BUCKET}/${path}`, { method: "POST", headers: { ...auth, "Content-Type": "application/json", "x-upsert": "true" }, body });
      let r = await up();
      if (!r.ok && !bucketOk) {
        const t = await r.text();
        if (r.status === 404 || /bucket not found/i.test(t)) {
          const mk = await fetch(`${base}/bucket`, { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }) });
          await mk.text();
          r = await up();
        }
      }
      if (!r.ok) throw new Error(`không lưu được cache: HTTP ${r.status} ${(await r.text()).slice(0, 160)}`);
      bucketOk = true;
    },
  };
}

Deno.serve(async (req: Request) => {
  const cors = corsHeaders(req.headers.get("Origin"));
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reply(405, err("INVALID", "chỉ nhận POST"), cors);

  const need = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "GS_BASE", "GS_PROJECT", "GS_KEY", "GS_SECRET", "DESIGNER_EMAILS"];
  for (const n of need) if (!Deno.env.get(n)) return reply(500, err("CONFIG", `thiếu biến môi trường ${n}`), cors);

  // Cùng cổng với gs-design: token đăng nhập hub + DESIGNER_EMAILS.
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return reply(401, err("UNAUTHENTICATED", "thiếu token đăng nhập"), cors);
  let email = "";
  try {
    const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}`, apikey: Deno.env.get("SUPABASE_ANON_KEY")! } });
    if (!r.ok) return reply(401, err("UNAUTHENTICATED", "token đăng nhập không hợp lệ"), cors);
    email = String((await r.json()).email ?? "").toLowerCase();
  } catch (e) {
    return reply(401, err("UNAUTHENTICATED", `không xác thực được token: ${(e as Error).message}`), cors);
  }
  const designers = Deno.env.get("DESIGNER_EMAILS")!.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!email || !designers.includes(email)) return reply(403, err("NOT_DESIGNER", "tài khoản này không có quyền xem số liệu"), cors);

  let body: any;
  try { body = await req.json(); } catch { return reply(400, err("INVALID", "body không phải JSON"), cors); }
  if (body && body.action === "info") return reply(200, { ok: true, envs: ["dev", ...(gsEnv("live") ? ["live"] : [])] }, cors);
  if (body && body.env === "live" && !gsEnv("live")) return reply(400, err("NO_LIVE", "hàm chưa được cấp khoá LIVE chỉ đọc"), cors);

  try {
    const { status, json } = await handleFunnel(body, {
      query: gsQuery, beatsTable, store: storage(), now: () => Date.now(), sleep: (ms: number) => new Promise((r) => setTimeout(r, ms)),
    });
    return reply(status, json, cors);
  } catch (e) {
    return reply(500, err("INTERNAL", (e as Error).message), cors);
  }
});
