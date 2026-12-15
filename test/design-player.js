// Player lookup in gs-design core.js. Part 1: offline, a fake fetch records every request and proves the lookup only reads.
// Part 2: real GameSpark DEV, read-only (and LIVE too when the credentials file has the LIVE key and PLAYER_LIVE_PID is set).
const fs = require("node:fs");
const path = require("node:path");

let failed = 0;
function check(name, ok, detail) {
  if (!ok) failed++;
  console.log(`${ok ? "✔" : "✘"} ${name} — ${detail}`);
}

(async () => {
  const core = await import("file:///" + path.resolve(__dirname, "../supabase/functions/gs-design/core.js").replace(/\\/g, "/"));
  const { handleAction } = core;

  // ---- offline: read-only guarantee ----
  const seen = [];
  const fake = async (url, init) => {
    const u = new URL(url);
    const method = (init && init.method) || "GET";
    const body = init && init.body ? JSON.parse(init.body) : null;
    seen.push({ method, host: u.host, path: u.pathname, body });
    const ok = (o) => ({ ok: true, status: 200, text: async () => JSON.stringify(o) });
    if (method === "GET") return ok({ ok: true, lines: [], groups: [], incidents: [], rows: [], done: true });
    if (u.pathname.endsWith("/data/query")) {
      if (body.collection === "cd_fr_tag" && body.filter._id === "4159048") return ok({ ok: true, docs: [{ _id: "4159048", pid: "player_aaaa1111" }] });
      if (body.collection === "players" && body.filter._id === "player_aaaa1111") return ok({ ok: true, docs: [{ _id: "player_aaaa1111", displayName: "Khách #1", links: [{ kind: "device", hash: "SECRET", linkedAt: { $date: { $numberLong: "1797088140914" } } }] }] });
      if (body.collection === "social_edges") return ok({ ok: true, docs: [{ a: "player_aaaa1111", b: "player_bbbb2222", st: "friend", at: { $date: { $numberLong: "1" } } }, { a: "player_aaaa1111", b: "player_cccc3333", st: "blocked" }] });
      return ok({ ok: true, docs: [] });
    }
    return { ok: false, status: 500, text: async () => "{}" };
  };
  const cfg = { base: "https://dev.example", project: "p", key: "k", secret: "s", live: { base: "https://live.example", project: "p", key: "lk", secret: "ls" } };
  const dev = await handleAction({ action: "player", q: "#4159048" }, cfg, fake);
  check("offline #ID resolves", dev.status === 200 && dev.json.playerId === "player_aaaa1111" && dev.json.tag === "4159048", `status ${dev.status}`);
  check("offline device hash stripped", !JSON.stringify(dev.json).includes("SECRET"), "no hash in response");
  check("offline friends counted", !!dev.json.friends && dev.json.friends.list.length === 1 && dev.json.friends.blocked === 1, JSON.stringify(dev.json.friends && { l: dev.json.friends.list.length, b: dev.json.friends.blocked }));
  const before = seen.length;
  const live = await handleAction({ action: "player", q: "player_aaaa1111", stage: "live" }, cfg, fake);
  check("offline live skips friends", live.status === 200 && live.json.friends === null && live.json.errors.friends.code === "LIVE_READ_MODEL", `status ${live.status}`);
  const liveReqs = seen.slice(before);
  check("offline live only talks to the LIVE host, never social_edges", liveReqs.length > 5 && liveReqs.every((r) => r.host === "live.example") && !liveReqs.some((r) => r.body && r.body.collection === "social_edges"), `${liveReqs.length} requests`);
  const liveName = await handleAction({ action: "player", q: "abc", stage: "live" }, cfg, fake);
  check("offline live refuses name search", liveName.status === 400, `status ${liveName.status}`);
  const noLive = await handleAction({ action: "player", q: "player_aaaa1111", stage: "live" }, { base: cfg.base, project: "p", key: "k", secret: "s" }, fake);
  check("offline NO_LIVE without key", noLive.status === 503 && noLive.json.error.code === "NO_LIVE", `status ${noLive.status}`);
  const bad = await handleAction({ action: "player", q: "x", stage: "prod" }, cfg, fake);
  check("offline bad stage", bad.status === 400, `status ${bad.status}`);
  await handleAction({ action: "player_extra", playerId: "player_aaaa1111" }, cfg, fake);
  const onlyRead = seen.every((r) => r.method === "GET" || r.path.endsWith("/data/query"));
  check("offline every request is a GET or /data/query", onlyRead && seen.length > 15, `${seen.length} requests`);

  // ---- real GameSpark, read-only ----
  const creds = JSON.parse(fs.readFileSync(process.env.USERPROFILE + "/.hlo-gs/credentials", "utf8")).credentials.filter((c) => c.project === "repo-2d-topdown");
  const d = creds.find((c) => /gamespark-dev/.test(c.base));
  const l = creds.find((c) => c.base === "https://gamespark.hlo.vn");
  const real = { base: d.base, project: d.project, key: d.key, secret: d.secret };
  if (l) real.live = { base: l.base, project: l.project, key: l.key, secret: l.secret };
  const act = (b) => handleAction(b, real);

  const r = await act({ action: "player", q: "4159048" });
  check("DEV #4159048 found", r.status === 200 && r.json.playerId === "player_2aca59bbd5dc1ffbdb27c06c", `status ${r.status} ${r.json.playerId}`);
  check("DEV profile + save + wallets", !!(r.json.player && r.json.save && r.json.wallets && r.json.wallets.some((w) => w.code === "GOLD")), `name ${r.json.player && r.json.player.displayName}`);
  check("DEV friends section present", r.json.friends !== null, JSON.stringify(r.json.errors));
  const back = await act({ action: "player", q: "player_2aca59bbd5dc1ffbdb27c06c" });
  check("DEV playerId gives same #ID", back.status === 200 && back.json.tag === "4159048", `tag ${back.json.tag}`);
  const nope = await act({ action: "player", q: "0000000" });
  check("DEV unknown #ID is 404", nope.status === 404 && nope.json.error.code === "NOT_FOUND", `status ${nope.status}`);
  const nm = await act({ action: "player", q: "Khách #9558" });
  check("DEV name search", nm.status === 200 && !!(nm.json.playerId || (nm.json.candidates || []).length), `${nm.json.playerId || (nm.json.candidates || []).length + " candidates"}`);
  const ex = await act({ action: "player_extra", playerId: "player_2aca59bbd5dc1ffbdb27c06c" });
  check("DEV extra (export)", ex.status === 200 && ex.json.rows > 0, `rows ${ex.json.rows} country ${ex.json.profile && ex.json.profile.country}`);

  if (l && process.env.PLAYER_LIVE_PID) {
    const lr = await act({ action: "player", q: process.env.PLAYER_LIVE_PID, stage: "live" });
    check("LIVE playerId found (read-only)", lr.status === 200 && !!lr.json.player, `status ${lr.status} errors ${JSON.stringify(lr.json.errors || lr.json.error)}`);
  } else console.log("- LIVE bỏ qua (cần khoá LIVE và PLAYER_LIVE_PID)");

  console.log(failed ? `\n${failed} FAILED` : "\nall passed");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
