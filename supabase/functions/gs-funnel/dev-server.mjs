// Chạy THẬT index.ts (xác thực, ký truy vấn, adapter Storage) trên máy mình, không cần Deno: Node 22 với --experimental-strip-types.
//   node --experimental-strip-types supabase/functions/gs-funnel/dev-server.mjs
// Thay Deno bằng một lớp mỏng, nghe 127.0.0.1:8788 (PORT đổi được). Khoá GameSpark đọc từ %USERPROFILE%/.hlo-gs/credentials (DEV, và LIVE nếu GS_LIVE=1: chỉ đọc).
// Supabase giả ở cổng kế: /auth/v1/user nhận token "designer" (email trong DESIGNER_EMAILS) hay "other"; Storage ghi vào thư mục tạm (CACHE_DIR).
// Chỉ dùng trên máy mình; không phải đường triển khai.
import http from "node:http";
import { readFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const PORT = Number(process.env.PORT || 8788), SPORT = PORT + 1;
const cacheDir = process.env.CACHE_DIR || join(tmpdir(), "gs-funnel-cache");
const creds = JSON.parse(readFileSync(homedir() + "/.hlo-gs/credentials", "utf8")).credentials;
const pick = (base) => creds.find((c) => c.base === base && c.project === "repo-2d-topdown");
const dev = pick("https://gamespark-dev.hlo.vn"), live = pick("https://gamespark.hlo.vn");
const env = {
  SUPABASE_URL: `http://127.0.0.1:${SPORT}`, SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service",
  GS_BASE: dev.base, GS_PROJECT: dev.project, GS_KEY: dev.key, GS_SECRET: dev.secret, DESIGNER_EMAILS: "designer@example.com",
};
if (process.env.GS_LIVE === "1" && live) Object.assign(env, { GS_LIVE_BASE: live.base, GS_LIVE_PROJECT: live.project, GS_LIVE_KEY: live.key, GS_LIVE_SECRET: live.secret });

let handler;
globalThis.Deno = { env: { get: (n) => env[n] }, serve: (h) => { handler = h; } };
await import(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), "index.ts")).href);

http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const r = new Request(`http://127.0.0.1:${PORT}${req.url}`, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks) });
  const out = await handler(r);
  res.writeHead(out.status, Object.fromEntries(out.headers)); res.end(Buffer.from(await out.arrayBuffer()));
}).listen(PORT, "127.0.0.1", () => console.log(`gs-funnel dev http://127.0.0.1:${PORT} (cache ${cacheDir})`));

http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/auth/v1/user") {
    const t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (t === "designer") { res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify({ email: "designer@example.com" })); }
    if (t === "other") { res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify({ email: "other@example.com" })); }
    res.writeHead(401); return res.end("{}");
  }
  const m = /^\/storage\/v1\/object\/funnel-cache\/(.+)$/.exec(u.pathname);
  if (m) {
    const f = join(cacheDir, m[1].replace(/\//g, "__"));
    if (req.method === "GET") { if (!existsSync(f)) { res.writeHead(404); return res.end('{"error":"not found"}'); } res.writeHead(200); return res.end(readFileSync(f)); }
    mkdirSync(cacheDir, { recursive: true }); writeFileSync(f, Buffer.concat(chunks)); res.writeHead(200); return res.end("{}");
  }
  res.writeHead(404); res.end("{}");
}).listen(SPORT, "127.0.0.1");
