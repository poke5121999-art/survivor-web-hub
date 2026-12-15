import { handleAction } from "./core.js";

const ALLOWED_ORIGIN = "https://poke5121999-art.github.io";
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;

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
  return new Response(JSON.stringify(json), {
    status,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

const err = (code: string, message: string) => ({ ok: false, error: { code, message } });

// Constant-time compare of two secrets.
function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return d === 0;
}

// History label of a designer: DESIGNER_LABELS "email=Nhãn;email2=Nhãn 2", else the part of the email before @ (no email stored).
function labelOf(email: string): string {
  for (const pair of (Deno.env.get("DESIGNER_LABELS") ?? "").split(";")) {
    const i = pair.indexOf("=");
    if (i > 0 && pair.slice(0, i).trim().toLowerCase() === email) return pair.slice(i + 1).trim().slice(0, 40);
  }
  return email.split("@")[0].slice(0, 40);
}

// Player-level (client) keys per environment for the page's LIVE_CONFIG_* path; a target whose secrets are unset is left out.
function eventTargets(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [name, prefix, base] of [["live", "GS_LIVE", "https://gamespark.hlo.vn"], ["dev", "GS_DEV", "https://gamespark-dev.hlo.vn"]]) {
    const apiKey = Deno.env.get(prefix + "_CLIENT_KEY"), apiSecret = Deno.env.get(prefix + "_CLIENT_SECRET");
    if (apiKey && apiSecret) out[name] = { base: Deno.env.get(prefix + "_CLIENT_BASE") || base, project: Deno.env.get("GS_PROJECT")!, apiKey, apiSecret };
  }
  return out;
}

// Optional LIVE read-only key, used only by the "player" lookups (GET and /data/query); every write action stays on DEV.
function liveReadEnv(): Record<string, string> | undefined {
  const base = Deno.env.get("GS_LIVE_BASE"), key = Deno.env.get("GS_LIVE_KEY"), secret = Deno.env.get("GS_LIVE_SECRET");
  return base && key && secret ? { base, project: Deno.env.get("GS_LIVE_PROJECT") ?? "repo-2d-topdown", key, secret } : undefined;
}

Deno.serve(async (req: Request) => {
  const cors = corsHeaders(req.headers.get("Origin"));
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reply(405, err("INVALID", "chỉ nhận POST"), cors);

  const need = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "GS_BASE", "GS_PROJECT", "GS_KEY", "GS_SECRET", "DESIGNER_EMAILS"];
  for (const n of need) {
    if (!Deno.env.get(n)) return reply(500, err("CONFIG", `thiếu biến môi trường ${n}`), cors);
  }

  // Claude's CLI (REPO_Meta tools/skins.mjs) uploads skin images with a shared tool token instead of a designer login.
  // The token only unlocks upload_skin; every other action still needs a designer account.
  const toolToken = req.headers.get("X-GS-Tool-Token") ?? "";
  if (toolToken) {
    const want = Deno.env.get("GS_TOOL_TOKEN") ?? "";
    if (!want || !sameSecret(toolToken, want)) return reply(401, err("UNAUTHENTICATED", "tool token không đúng"), cors);
    let tbody: Record<string, unknown>;
    try { tbody = await req.json(); } catch { return reply(400, err("INVALID", "body không phải JSON"), cors); }
    if (!tbody || tbody.action !== "upload_skin") return reply(403, err("TOOL_SCOPE", "tool token chỉ dùng cho upload_skin"), cors);
    try {
      const { status, json } = await handleAction(tbody, {
        base: Deno.env.get("GS_BASE")!, project: Deno.env.get("GS_PROJECT")!,
        key: Deno.env.get("GS_KEY")!, secret: Deno.env.get("GS_SECRET")!, actor: "claude-tool", actorLabel: "Claude (tools/skins.mjs)", envName: "dev",
        eventTargets: eventTargets(),
        storage: { url: Deno.env.get("SUPABASE_URL")!, key: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "" },
      });
      return reply(status, json, cors);
    } catch (e) {
      return reply(500, err("INTERNAL", (e as Error).message), cors);
    }
  }

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return reply(401, err("UNAUTHENTICATED", "thiếu token đăng nhập"), cors);
  let email = "";
  try {
    const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: Deno.env.get("SUPABASE_ANON_KEY")! },
    });
    if (!r.ok) return reply(401, err("UNAUTHENTICATED", "token đăng nhập không hợp lệ"), cors);
    email = String((await r.json()).email ?? "").toLowerCase();
  } catch (e) {
    return reply(401, err("UNAUTHENTICATED", `không xác thực được token: ${(e as Error).message}`), cors);
  }
  const designers = Deno.env.get("DESIGNER_EMAILS")!.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!email || !designers.includes(email)) {
    return reply(403, err("NOT_DESIGNER", "tài khoản này không có quyền sửa số liệu"), cors);
  }

  let body: unknown;
  try { body = await req.json(); } catch { return reply(400, err("INVALID", "body không phải JSON"), cors); }

  try {
    const { status, json } = await handleAction(body, {
      base: Deno.env.get("GS_BASE")!, project: Deno.env.get("GS_PROJECT")!,
      key: Deno.env.get("GS_KEY")!, secret: Deno.env.get("GS_SECRET")!, actor: email, actorLabel: labelOf(email), envName: "dev",
      live: liveReadEnv(),
      eventTargets: eventTargets(),
      // Skin images go to the public Storage bucket "skins"; the service-role key is injected by the platform and never leaves the function.
      storage: { url: Deno.env.get("SUPABASE_URL")!, key: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "" },
    });
    return reply(status, json, cors);
  } catch (e) {
    return reply(500, err("INTERNAL", (e as Error).message), cors);
  }
});
