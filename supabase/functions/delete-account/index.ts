// delete-account (Deno, Supabase Edge). Deletes the CALLER's hub account: the auth.users row, and with it every row
// that references it (profiles, game_saves, pokeone market rows: `on delete cascade`; feedback.reporter becomes null:
// `on delete set null`, see db/*.sql). Asked for by Vạn Khối (games/van-khoi, "Xoá tài khoản"), usable by any game.
//
// Safety:
//  - the caller is identified only by its own access token (GET /auth/v1/user); the body cannot name another user;
//  - the body must say {"confirm":"DELETE MY ACCOUNT"} so a stray call cannot delete anyone;
//  - off unless the secret ACCOUNT_DELETE_ENABLED is "1" (503 otherwise), so it can be deployed and tested dark;
//  - the service role key is read from the function's environment and never leaves the server.
// handle() takes its config and fetch as arguments so test.ts can run it against a fake Supabase.

export interface Config {
  url: string;
  anonKey: string;
  serviceKey: string;
  enabled: boolean;
}

export const CONFIRM = "DELETE MY ACCOUNT";

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export async function handle(req: Request, cfg: Config, f: typeof fetch = fetch): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ ok: false, error: "method not allowed" }, 405);
  if (!cfg.enabled) return json({ ok: false, error: "account deletion is switched off" }, 503);
  if (!cfg.url || !cfg.anonKey || !cfg.serviceKey) return json({ ok: false, error: "function environment incomplete" }, 500);

  const auth = req.headers.get("authorization") ?? "";
  const token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  if (!token) return json({ ok: false, error: "missing access token" }, 401);
  let body: { confirm?: unknown } = {};
  try { body = await req.json(); } catch { /* empty or not JSON */ }
  if (body.confirm !== CONFIRM) return json({ ok: false, error: "confirmation text missing" }, 400);

  // who is calling: Supabase Auth checks the token's signature and expiry
  const who = await f(`${cfg.url}/auth/v1/user`, { headers: { apikey: cfg.anonKey, Authorization: `Bearer ${token}` } });
  if (!who.ok) return json({ ok: false, error: "session expired" }, 401);
  const user = await who.json() as { id?: string };
  if (!user.id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id)) {
    return json({ ok: false, error: "session has no user" }, 401);
  }

  const admin = { apikey: cfg.serviceKey, Authorization: `Bearer ${cfg.serviceKey}` };
  // game saves first and explicitly (the cascade would also remove them): if this fails the account stays intact
  const saves = await f(`${cfg.url}/rest/v1/game_saves?user_id=eq.${user.id}`, {
    method: "DELETE",
    headers: { ...admin, Prefer: "return=minimal" },
  });
  if (!saves.ok) return json({ ok: false, error: `game saves not deleted (HTTP ${saves.status})` }, 502);
  const del = await f(`${cfg.url}/auth/v1/admin/users/${user.id}`, { method: "DELETE", headers: admin });
  if (!del.ok) return json({ ok: false, error: `account not deleted (HTTP ${del.status})` }, 502);
  console.log(JSON.stringify({ event: "account_deleted", user: user.id }));
  return json({ ok: true, deleted: user.id });
}

if (import.meta.main) {
  const cfg: Config = {
    url: Deno.env.get("SUPABASE_URL") ?? "",
    anonKey: Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    serviceKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    enabled: Deno.env.get("ACCOUNT_DELETE_ENABLED") === "1",
  };
  Deno.serve((req) => handle(req, cfg));
}
