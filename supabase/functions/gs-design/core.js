// Proxy logic shared by the Supabase Edge shell (Deno) and the local dev server (Node).
// Web-standard APIs only. No auth here: callers authenticate before handleAction.

export const KNOWN = [
  "wallet_start", "crew", "tactics", "upgrade", "passives", "gacha_banners", "gacha_rules",
  "shop_packs", "shop_rules", "shop_exchange", "loadout", "quests", "maps", "run_reward",
  "stage_houses", "stage_theme_houses", "stage_rules", "extract_quota", "loot_cap", "loot_sizes", "loot_materials",
  "loot_items", "safes_chests", "station_upgrades", "station_gear", "station_healthpacks",
  "station_vehicles", "station_rules", "gacha_wheel", "foes", "run_timers",
  "endless_rules", "rank_rewards", "endless_seasons",
  "coop_rules", "modes", "decor_lights", "pvp_maps", "skins", "mail_campaigns", "notify", "run_plan", "auction_rules",
  // Nâng cấp vũ khí (cloudcode lib/weaponup.js): chỉ sống ở cd_live_config (LIVE_WHOLE dưới), không có bản md_.
  "weapon_upgrade",
  // Nâng cấp hero 20 cấp cho app gửi cờ up: 2 (cloudcode lib/tables.js upgradeV2); app cũ vẫn đọc "upgrade".
  "upgrade_v2",
];

// Table key (what the game and this editor call it) → logical name of its md_ table on GameSpark, only where the two
// differ. On DEV the legacy runtime collection cd_crew owns the logical name "crew" (NAME_TAKEN), so crew lives in
// md_characters. Same map as COLLECTION in cloudcode lib/tables.js and REPO_Meta tools/gamespark-drift.mjs.
export const COLLECTION = { crew: "characters" };
const logical = (table) => COLLECTION[table] || table;

// Tables tuned online live in the runtime collection cd_live_config, one doc per table (_id = table key), NOT in md_: md_
// content ships inside the LIVE snapshot, so a quest reward or a mode switch on md_ needs a new snapshot, while a cd_ doc
// bites at once (the server re-reads it every 10 s). Same lists as cloudcode lib/liveconfig.js WHOLE / GROUPS.
//   LIVE_WHOLE   doc { rows: [ ...the docs the md_ table used to hold ] }
//   LIVE_GROUPS  doc { fields: { <key>: ... } } for these top-level keys of the "default" doc; the other keys stay in md_.
// No doc yet: the table reads from md_ (migration not run), and the first save writes the doc.
export const LIVE_WHOLE = [
  "quests", "run_reward", "modes", "coop_rules", "endless_rules", "endless_seasons", "gacha_banners", "rank_rewards",
  "shop_exchange", "wallet_start", "maps", "skins", "mail_campaigns", "notify", "run_plan",
  // 2026-12-10 (REPO_Meta docs/live-config-census-2026-12-10.md): prices, rates, timers, caps, counts.
  "gacha_rules", "gacha_wheel", "upgrade", "tactics", "passives", "loadout", "loot_cap", "extract_quota", "safes_chests", "run_timers",
  "station_rules", "station_gear", "station_healthpacks", "station_upgrades", "station_vehicles", "shop_rules",
  // Đấu Giá Kho Ma (cloudcode lib/auction.js): công tắc open + mọi số, chỉnh là ăn trong 10 s.
  "auction_rules",
  // Nâng cấp vũ khí: server CHỈ đọc cd_live_config; ghi vào md_weapon_upgrade thì game không đổi gì. upgrade_v2 cũng vậy.
  "weapon_upgrade", "upgrade_v2",
];
export const LIVE_GROUPS = { stage_rules: ["audio", "voice", "tts", "camera", "bot", "coop", "features"] };
export const LIVE_COLLECTION = "cd_live_config";
const isLive = (table) => LIVE_WHOLE.includes(table) || Object.prototype.hasOwnProperty.call(LIVE_GROUPS, table);

const MAX_BODY_BYTES = 400 * 1024;
const QUERY_LIMIT = 50;
const MAX_DOCS = 2000;
const enc = new TextEncoder();

const isPlain = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256hex = async (s) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));

// Mongo Extended JSON numbers to plain JSON numbers.
export function normalize(v) {
  if (Array.isArray(v)) return v.map(normalize);
  if (!isPlain(v)) return v;
  const keys = Object.keys(v);
  if (keys.length === 1) {
    const k = keys[0];
    if (k === "$numberInt" || k === "$numberDouble" || k === "$numberLong" || k === "$numberDecimal") {
      return Number(v[k]);
    }
  }
  const out = {};
  for (const k of keys) out[k] = normalize(v[k]);
  return out;
}

function sortKeys(v) {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (!isPlain(v)) return v;
  const out = {};
  for (const k of Object.keys(v).sort()) out[k] = sortKeys(v[k]);
  return out;
}

export async function hashDocs(docs) {
  const sorted = [...docs].sort((a, b) => (a._id < b._id ? -1 : a._id > b._id ? 1 : 0));
  return sha256hex(JSON.stringify(sorted.map(sortKeys)));
}

const fail = (status, code, message, extra = {}) => ({
  status,
  json: { ok: false, error: { code, message }, ...extra },
});

class UpstreamError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function makeClient(env, fetchImpl) {
  const prefix = `/admin/api/projects/${env.project}`;
  return async function call(sub, bodyObj) {
    const path = prefix + sub;
    const body = JSON.stringify(bodyObj);
    const ts = String(Math.floor(Date.now() / 1000));
    const nonce = hex(crypto.getRandomValues(new Uint8Array(12)));
    const key = await crypto.subtle.importKey(
      "raw", enc.encode(env.secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const msg = `${path}\n${ts}\n${nonce}\n${await sha256hex(body)}`;
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
    const b64 = btoa(String.fromCharCode(...new Uint8Array(sig)));
    let res;
    try {
      res = await fetchImpl(env.base + path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-GS-Key": env.key, "X-GS-Ts": ts, "X-GS-Nonce": nonce, "X-GS-Sign": b64,
        },
        body,
      });
    } catch (e) {
      throw new UpstreamError(0, "UNREACHABLE", `không gọi được GameSpark: ${e.message}`);
    }
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* non-JSON upstream body */ }
    if (!res.ok || !json || json.ok === false) {
      const e = json && json.error;
      throw new UpstreamError(res.status, (e && e.code) || "HTTP_" + res.status,
        (e && e.message) || text.slice(0, 300));
    }
    return json;
  };
}

const stripStamps = ({ _createdAt, _updatedAt, _by, ...rest }) => rest;

// Every cd_live_config doc by _id (a handful of docs, one query).
async function readLiveAll(call) {
  const r = await call("/data/query", { collection: LIVE_COLLECTION, limit: QUERY_LIMIT });
  const out = {};
  for (const d of normalize(r.docs || [])) if (typeof d._id === "string") out[d._id] = d;
  return out;
}

async function readLive(call, table) {
  const r = await call("/data/query", { collection: LIVE_COLLECTION, filter: { _id: table }, limit: 1 });
  return normalize(r.docs || [])[0] || null;
}

// LIVE_GROUPS: the md_ "default" doc with the group keys taken from the live doc only (pure; same as the server's compose).
export function composeGroups(table, mdDocs, fields) {
  const keys = LIVE_GROUPS[table];
  const f = isPlain(fields) ? fields : {};
  let seen = false;
  const out = mdDocs.map((d) => {
    if (d._id !== "default") return d;
    seen = true;
    const c = {};
    for (const k of Object.keys(d)) if (!keys.includes(k)) c[k] = d[k];
    for (const k of keys) if (k in f) c[k] = f[k];
    return c;
  });
  if (!seen) {
    const c = { _id: "default" };
    for (const k of keys) if (k in f) c[k] = f[k];
    if (Object.keys(c).length > 1) out.push(c);
  }
  return out;
}

// Read-only GET client for the admin API (logs, incidents). Signed like POST over the path without the query string
// and the sha256 of an empty body. Never sends anything but GET.
function makeGetClient(env, fetchImpl) {
  return async function get(path, query) {
    const qs = new URLSearchParams(query || {}).toString();
    const ts = String(Math.floor(Date.now() / 1000));
    const nonce = hex(crypto.getRandomValues(new Uint8Array(12)));
    const key = await crypto.subtle.importKey(
      "raw", enc.encode(env.secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const msg = `${path}\n${ts}\n${nonce}\n${await sha256hex("")}`;
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
    const b64 = btoa(String.fromCharCode(...new Uint8Array(sig)));
    let res;
    try {
      res = await fetchImpl(env.base + path + (qs ? "?" + qs : ""), {
        method: "GET",
        headers: { "X-GS-Key": env.key, "X-GS-Ts": ts, "X-GS-Nonce": nonce, "X-GS-Sign": b64 },
      });
    } catch (e) {
      throw new UpstreamError(0, "UNREACHABLE", `không gọi được GameSpark: ${e.message}`);
    }
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* non-JSON upstream body */ }
    if (!res.ok || !json || json.ok === false) {
      const e = json && json.error;
      throw new UpstreamError(res.status, (e && e.code) || "HTTP_" + res.status,
        (e && e.message) || text.slice(0, 200));
    }
    return json;
  };
}

// A missing table queries as an empty list, so "exists" means "has docs". source: "md" (md_ table), "live" (cd_live_config
// doc), "live+md" (stage_rules: md_ with the live groups). liveDocs: readLiveAll result, so list reads cd_live_config once.
async function readTable(call, table, liveDocs) {
  if (isLive(table)) {
    const live = liveDocs ? liveDocs[table] || null : await readLive(call, table);
    if (live && LIVE_WHOLE.includes(table)) {
      const docs = (Array.isArray(live.rows) ? live.rows : []).filter((d) => isPlain(d) && typeof d._id === "string").map(stripStamps);
      return { exists: docs.length > 0, docs, hash: await hashDocs(docs), source: "live" };
    }
    if (live) {
      const md = await readMd(call, table);
      const docs = composeGroups(table, md, live.fields);
      return { exists: docs.length > 0, docs, hash: await hashDocs(docs), source: "live+md" };
    }
  }
  const docs = await readMd(call, table);
  return { exists: docs.length > 0, docs, hash: await hashDocs(docs), source: "md" };
}

async function readMd(call, table) {
  // The server caps limit at 50 whatever we ask, so page with skip until hasMore is false.
  const raw = [];
  for (;;) {
    const r = await call("/data/query", { collection: "md_" + logical(table), limit: QUERY_LIMIT, skip: raw.length });
    raw.push(...(r.docs || []));
    if (!r.hasMore || !(r.docs || []).length) break;
    if (raw.length >= MAX_DOCS) throw new UpstreamError(200, "TOO_MANY_DOCS", `bảng ${table} có hơn ${MAX_DOCS} dòng`);
  }
  // Server-stamped bookkeeping fields are not designer data and would break hash round trips.
  return normalize(raw).map(({ _createdAt, _updatedAt, ...rest }) => rest);
}

// Same shape as /data/sync's answer, for tables saved into cd_live_config.
export function diffDocs(before, after) {
  const key = (d) => JSON.stringify(sortKeys(d));
  const old = new Map(before.map((d) => [d._id, d]));
  const changes = [];
  const counts = { insert: 0, update: 0, delete: 0, unchanged: 0 };
  for (const d of after) {
    const o = old.get(d._id);
    const op = !o ? "insert" : key(o) === key(d) ? "unchanged" : "update";
    counts[op]++;
    if (op === "update") {
      const fields = [...new Set([...Object.keys(o), ...Object.keys(d)])].filter((k) => k !== "_id" && key(o[k] ?? null) !== key(d[k] ?? null)).sort();
      changes.push({ op, _id: d._id, fields });
    } else if (op === "insert") changes.push({ op, _id: d._id });
    old.delete(d._id);
  }
  for (const id of old.keys()) {
    counts.delete++;
    changes.push({ op: "delete", _id: id });
  }
  return { changes, counts };
}

async function writeLive(call, table, set) {
  try {
    await call("/data/update", { collection: LIVE_COLLECTION, filter: { _id: table }, set });
  } catch (e) {
    if (!(e instanceof UpstreamError) || e.status !== 404) throw e;
    await call("/data/insert", { collection: LIVE_COLLECTION, doc: { _id: table, ...set } });
  }
}

// Edit history: every save (this proxy, and LIVE_CONFIG_SET in cloudcode lib/liveedit.js) appends one doc to the runtime collection
// cd_live_config_log, the owner's call (2026-11-25: history must be visible on the page, one place for DEV and LIVE). No email: the
// row carries the designer's label (DESIGNER_LABELS, else the part of the email before @). Append only: nothing here updates or
// deletes a row. Same row shape as lib/liveedit.js record(); a JSON line also goes to the function log.
export const HISTORY_COLLECTION = "cd_live_config_log";
const VALUE_CHARS = 120;
const MAX_CHANGES = 100;

function leaves(v, path, out) {
  if (Array.isArray(v)) {
    if (!v.length) out[path] = "[]";
    v.forEach((x, i) => leaves(x, path + "[" + i + "]", out));
    return out;
  }
  if (isPlain(v)) {
    const ks = Object.keys(v);
    if (!ks.length && path) out[path] = "{}";
    for (const k of ks) leaves(v[k], path ? path + "." + k : k, out);
    return out;
  }
  out[path] = JSON.stringify(v === undefined ? null : v);
  return out;
}

const short = (x) => (x === undefined ? null : x.length > VALUE_CHARS ? x.slice(0, VALUE_CHARS - 1) + "…" : x);

// [{ p, from, to }] per leaf cell, rows keyed by _id: "daily.list[1].reward.gold".
export function cellChanges(before, after) {
  const a = {}, b = {};
  for (const d of before) { const { _id, ...rest } = d; leaves(rest, _id, a); }
  for (const d of after) { const { _id, ...rest } = d; leaves(rest, _id, b); }
  const out = [];
  for (const k of [...Object.keys(a), ...Object.keys(b).filter((k) => !(k in a))]) if (a[k] !== b[k]) out.push({ p: k, from: short(a[k]), to: short(b[k]) });
  return out;
}

const two = (n) => String(n).padStart(2, "0");
export function vnTime(ms) {
  const d = new Date(ms + 7 * 3600000);
  return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())} ${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

async function logSave(call, env, table, source, before, after) {
  const changes = cellChanges(before, after);
  const at = Date.now();
  const row = {
    _id: String(9999999999999 - at).padStart(13, "0") + "-" + String(100000 + Math.floor(Math.random() * 900000)),
    at, atVn: vnTime(at), env: env.envName || "dev", via: "hub", playerId: "", label: env.actorLabel || "hub", table,
    changes: changes.slice(0, MAX_CHANGES), more: Math.max(0, changes.length - MAX_CHANGES),
  };
  console.log(JSON.stringify({ ev: "gs_design_save", at: new Date(at).toISOString(), who: env.actor || "", project: env.project, table, source, changes: changes.length }));
  try {
    await call("/data/insert", { collection: HISTORY_COLLECTION, doc: row });
  } catch (e) {
    // The save itself went through; a lost history row is reported in the function log, not as a failed save.
    console.log(JSON.stringify({ ev: "gs_design_history_failed", table, error: String(e && e.message) }));
  }
  return row;
}

// One page of history, newest first: _id = (9999999999999 - ms) so ascending _id is newest first. Cursor = the last _id of the
// page before; the next page is _id > cursor with the same filter, so rows written meanwhile (newer) never shift a later page.
async function readHistory(call, body) {
  const filter = {};
  if (typeof body.table === "string" && body.table) filter.table = body.table;
  if (typeof body.who === "string" && body.who) filter.$or = [{ label: body.who }, { playerId: body.who }];
  if (typeof body.cursor === "string" && body.cursor) filter._id = { $gt: body.cursor };
  const limit = Number.isInteger(body.limit) && body.limit >= 1 ? Math.min(body.limit, 100, QUERY_LIMIT) : QUERY_LIMIT;
  const r = await call("/data/query", { collection: HISTORY_COLLECTION, filter, sort: { _id: 1 }, limit });
  const rows = normalize(r.docs || []).map(({ _createdAt, _updatedAt, _by, _rev, ...rest }) => rest);
  const next = r.hasMore && rows.length ? rows[rows.length - 1]._id : null;
  return { status: 200, json: { ok: true, rows, next } };
}

async function saveLive(call, env, table, docs, current, dryRun) {
  const diff = diffDocs(current.docs, docs);
  if (dryRun) return { status: 200, json: { ok: true, applied: false, dryRun: true, ...diff, hash: current.hash, source: current.source } };
  if (LIVE_WHOLE.includes(table)) {
    await writeLive(call, table, { rows: docs });
  } else {
    // Group keys go to the live doc; the rest of the table stays in md_ (and loses the group keys it may still carry).
    const keys = LIVE_GROUPS[table];
    const def = docs.find((d) => d._id === "default") || {};
    const fields = {};
    for (const k of keys) if (k in def) fields[k] = def[k];
    await writeLive(call, table, { fields });
    const mdDocs = docs.map((d) => {
      if (d._id !== "default") return d;
      const c = {};
      for (const k of Object.keys(d)) if (!keys.includes(k)) c[k] = d[k];
      return c;
    });
    await call("/data/sync", { collection: "md_" + logical(table), docs: mdDocs, dryRun: false });
  }
  await logSave(call, env, table, current.source, current.docs, docs);
  const source = LIVE_WHOLE.includes(table) ? "live" : "live+md";
  return { status: 200, json: { ok: true, applied: true, dryRun: false, ...diff, hash: await hashDocs(docs), source } };
}

function validateDocs(docs) {
  if (!Array.isArray(docs)) return "docs không phải mảng";
  const seen = new Set();
  const badKey = (v) => {
    if (Array.isArray(v)) return v.some(badKey);
    if (!isPlain(v)) return false;
    return Object.keys(v).some((k) => k.startsWith("$") || badKey(v[k]));
  };
  for (let i = 0; i < docs.length; i++) {
    const d = docs[i];
    if (!isPlain(d)) return `dòng ${i} không phải object`;
    if (typeof d._id !== "string" || d._id === "") return `dòng ${i} thiếu _id kiểu chuỗi`;
    if (seen.has(d._id)) return `_id "${d._id}" bị trùng`;
    seen.add(d._id);
    if (badKey(d)) return `dòng "${d._id}" có khóa bắt đầu bằng $`;
  }
  if (enc.encode(JSON.stringify(docs)).length > MAX_BODY_BYTES) return "docs vượt 400 KB";
  return null;
}

const NET_BACKENDS = ["ngo", "rtd", "steam"];
const APP_NETS = ["eos", "utp"];

const MODE_IDS = ["coop", "pvp", "endless_solo", "endless_coop"];

// md_modes.pvp.fake: [min, max, integer] per number. A missing field falls back to the game's own value.
const FAKE_NUMS = {
  queueMin: [0, 120], queueMax: [0, 120], estimate: [0, 120], fullHold: [0, 10], countdown: [1, 10, true],
  pingMin: [0, 999, true], pingMax: [0, 999, true], levelFloor: [1, 999, true], levelSpread: [0, 100, true],
};

function fakeRule(f) {
  if (!isPlain(f)) return `Màn tìm trận giả (fake) là ${JSON.stringify(f)}, không phải object.`;
  for (const [k, [lo, hi, int]] of Object.entries(FAKE_NUMS)) {
    const v = f[k];
    if (v === undefined) continue;
    if (typeof v !== "number" || !Number.isFinite(v) || v < lo || v > hi || (int && !Number.isInteger(v))) {
      return `fake.${k} là ${JSON.stringify(v)}, không phải số${int ? " nguyên" : ""} từ ${lo} đến ${hi}.`;
    }
  }
  if (f.queueMin > f.queueMax) return `Đủ người sớm nhất (${f.queueMin} giây) lớn hơn muộn nhất (${f.queueMax} giây).`;
  if (f.pingMin > f.pingMax) return `Ping thấp nhất (${f.pingMin} ms) lớn hơn cao nhất (${f.pingMax} ms).`;
  if (f.names !== undefined && typeof f.names !== "string") return `Tên bot giả ${JSON.stringify(f.names)} không phải chuỗi.`;
  return null;
}

// md_modes.pvp.score: [min, max, min exclusive] per number. A missing field falls back to the game's own value.
const SCORE_NUMS = { money: [0, Infinity], kill: [0, Infinity], assist: [0, Infinity], death: [0, Infinity], assistWindow: [0, 60, true] };

function scoreRule(s) {
  if (!isPlain(s)) return `Bảng xếp hạng cuối trận (score) là ${JSON.stringify(s)}, không phải object.`;
  for (const [k, [lo, hi, open]] of Object.entries(SCORE_NUMS)) {
    const v = s[k];
    if (v === undefined) continue;
    if (typeof v !== "number" || !Number.isFinite(v) || v < lo || v > hi || (open && v <= lo)) {
      return `score.${k} là ${JSON.stringify(v)}, không phải số ${open ? `lớn hơn ${lo}` : `từ ${lo}`}${Number.isFinite(hi) ? ` đến ${hi}` : " trở lên"}.`;
    }
  }
  return null;
}

// md_modes.pvp.bots / arena: [min, max, integer] per number, the ranges RemoteTables clamps to in the game.
const BOTS_NUMS = {
  fumblePerSec: [0, 1], regrabDelay: [0, 10], carryDither: [0, 1], swingArc: [1, 180], aimErrDeg: [0, 90], aimLag: [0, 2],
  strafeFlipMin: [0.05, 30], strafeFlipMax: [0.05, 30], backstepChance: [0, 1], retreatHp: [0, 1], retreatExitHp: [0, 1],
  retreatMaxT: [0, 60], castReactMin: [0, 10], castReactMax: [0, 10], teamCastGap: [0, 60], lootMemoryT: [0, 600], freeDither: [0, 1],
  wpPauseMin: [0, 10], wpPauseMax: [0, 10], wpRing: [0, 1], coverR: [0, 6], coverChance: [0, 1],
  chaseCarrierR: [0, 30], idleThink: [0, 5],
};
const TRAITS_NUMS = {
  engageMin: [0.1, 3], engageMax: [0.1, 3], reactMin: [0, 5], reactMax: [0, 5],
  retreatMin: [0, 5], retreatMax: [0, 5], aimMin: [0, 5], aimMax: [0, 5],
};
// md_modes.pvp.bots.brains: one row per bot brain { id, weight, jobs, traits }, the ranges RemoteTables.PvpBrainsDoc clamps to.
const BRAIN_JOBS = ["loot", "hunt", "chase", "escort", "hold", "foe", "retreat"];
const BRAIN_TRAITS = ["aggression", "caution", "aim"];

function brainsRule(list) {
  if (!Array.isArray(list)) return `bots.brains là ${JSON.stringify(list)}, không phải danh sách.`;
  if (list.length > 20) return `bots.brains có ${list.length} kiểu não, tối đa 20.`;
  const ids = new Set();
  let total = 0;
  for (const [i, r] of list.entries()) {
    const at = `Kiểu não thứ ${i + 1}`;
    if (!isPlain(r)) return `${at} không phải object.`;
    if (typeof r.id !== "string" || !/^[a-z0-9_]{1,40}$/.test(r.id)) return `${at}: mã ${JSON.stringify(r.id)} chỉ gồm chữ thường không dấu, số và dấu _, tối đa 40 ký tự.`;
    if (ids.has(r.id)) return `${at}: mã "${r.id}" trùng.`;
    ids.add(r.id);
    const bad = numsRule(`bots.brains.${r.id}`, r, { weight: [0, 100] }) ||
      (r.jobs !== undefined ? numsRule(`bots.brains.${r.id}.jobs`, r.jobs, Object.fromEntries(BRAIN_JOBS.map((k) => [k, [0, 10]]))) : null) ||
      (r.traits !== undefined ? numsRule(`bots.brains.${r.id}.traits`, r.traits, Object.fromEntries(BRAIN_TRAITS.map((k) => [k, [-1, 1]]))) : null);
    if (bad) return bad;
    for (const k of Object.keys(r)) if (!["id", "weight", "jobs", "traits"].includes(k)) return `${at} (${r.id}): trường lạ "${k}".`;
    for (const k of Object.keys(r.jobs || {})) if (!BRAIN_JOBS.includes(k)) return `${at} (${r.id}): việc lạ "${k}", chỉ nhận ${BRAIN_JOBS.join(", ")}.`;
    for (const k of Object.keys(r.traits || {})) if (!BRAIN_TRAITS.includes(k)) return `${at} (${r.id}): tính nết lạ "${k}", chỉ nhận ${BRAIN_TRAITS.join(", ")}.`;
    total += r.weight === undefined ? 1 : r.weight;
  }
  if (list.length && total <= 0) return "Tổng tỉ lệ bốc của các kiểu não bằng 0: không bot nào bốc được kiểu nào.";
  return null;
}

const REDROP_NUMS = { snap: [0, 120], pad: [0, 120], flee: [0, 120], fight: [0, 120], rescue: [0, 120], down: [0, 120], grab: [0, 120] };
const ARENA_NUMS = { lootCount: [0, 200, true], respawnDelay: [0, 600], foeCount: [0, 100, true], chestCount: [0, 100, true], safeCount: [0, 100, true] };
const ARENA_RESPAWN_MODES = ["broken", "empty"];

function numsRule(name, o, spec) {
  if (!isPlain(o)) return `${name} là ${JSON.stringify(o)}, không phải object.`;
  for (const [k, [lo, hi, int]] of Object.entries(spec)) {
    const v = o[k];
    if (v === undefined) continue;
    if (typeof v !== "number" || !Number.isFinite(v) || v < lo || v > hi || (int && !Number.isInteger(v))) {
      return `${name}.${k} là ${JSON.stringify(v)}, không phải số${int ? " nguyên" : ""} từ ${lo} đến ${hi}.`;
    }
  }
  return null;
}

function botsRule(b) {
  const bad = numsRule("bots", b, BOTS_NUMS);
  if (bad) return bad;
  if (b.traits !== undefined) {
    const t = numsRule("bots.traits", b.traits, TRAITS_NUMS);
    if (t) return t;
    for (const [lo, hi] of [["engageMin", "engageMax"], ["reactMin", "reactMax"], ["retreatMin", "retreatMax"], ["aimMin", "aimMax"]]) {
      if (b.traits[lo] > b.traits[hi]) return `bots.traits.${lo} (${b.traits[lo]}) lớn hơn ${hi} (${b.traits[hi]}).`;
    }
  }
  if (b.redropCooldown !== undefined) {
    const r = numsRule("bots.redropCooldown", b.redropCooldown, REDROP_NUMS);
    if (r) return r;
  }
  if (b.brains !== undefined) {
    const r = brainsRule(b.brains);
    if (r) return r;
  }
  for (const [lo, hi] of [["strafeFlipMin", "strafeFlipMax"], ["castReactMin", "castReactMax"], ["wpPauseMin", "wpPauseMax"]]) {
    if (b[lo] > b[hi]) return `bots.${lo} (${b[lo]}) lớn hơn ${hi} (${b[hi]}).`;
  }
  if (b.retreatExitHp !== undefined && b.retreatHp !== undefined && b.retreatExitHp <= b.retreatHp) {
    return `Máu thôi rút lui (${b.retreatExitHp}) phải lớn hơn máu bắt đầu rút lui (${b.retreatHp}).`;
  }
  return null;
}

const DECOR_CURVES = ["noise", "surge", "pattern", "pulse", "heartbeat", "glitch"];

// Same rules the client applies (RemoteTablesRun.DecorLights): a doc that breaks one is dropped there, so refuse it here.
function decorLightRule(d) {
  const id = `Kiểu sáng "${d._id}"`;
  if (typeof d.color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(d.color)) return `${id}: màu ${JSON.stringify(d.color)} phải có dạng #rrggbb.`;
  if (!DECOR_CURVES.includes(d.curve)) return `${id}: kiểu nhấp nháy ${JSON.stringify(d.curve)} không hợp lệ, chỉ nhận ${DECOR_CURVES.join(", ")}.`;
  if (d.pattern !== undefined && (typeof d.pattern !== "string" || !/^[a-z]*$/.test(d.pattern))) return `${id}: chuỗi tắt bật chỉ nhận chữ thường a đến z.`;
  if (d.curve === "pattern" && !d.pattern) return `${id}: kiểu Chuỗi tắt bật cần một chuỗi, ví dụ mmamammm.`;
  if (!Array.isArray(d.decors) || !d.decors.length || d.decors.some((n) => typeof n !== "string" || !n)) return `${id}: danh sách decor trống hoặc có tên rỗng.`;
  return null;
}

const PVP_THEMES = ["vampire", "pyramid", "vietnam", "spacestation", "asylum"];

// md_pvp_maps: the hub only flips open and picks themes; rows and legend are read-only there, so just check what it can change.
function pvpMapRule(d) {
  const id = `Bố cục "${d._id}"`;
  if (typeof d.open !== "boolean") return `${id}: open là ${JSON.stringify(d.open)}, phải là true hoặc false.`;
  if (!Array.isArray(d.themes) || !d.themes.length || d.themes.some((t) => !PVP_THEMES.includes(t))) {
    return `${id}: themes phải là danh sách không trống, mỗi phần tử một trong ${PVP_THEMES.join(", ")}.`;
  }
  if (!Array.isArray(d.rows) || !d.rows.length || d.rows.some((r) => typeof r !== "string")) return `${id}: thiếu rows.`;
  if (!isPlain(d.legend)) return `${id}: thiếu legend.`;
  return null;
}

// cd_live_config/weapon_upgrade: same limits as CHECK.weapon_upgrade in cloudcode lib/tables.js. A row the server refuses switches the whole
// feature off for every player (no fallback numbers there), so refuse it here with the name of the bad cell.
function weaponUpgradeRule(d) {
  if (d._id !== "default") return `Bảng nâng cấp vũ khí chỉ nhận dòng "default", không nhận "${d._id}".`;
  const bad = (k, lo, hi) => `Ô ${k} là ${JSON.stringify(d[k])}, phải là số nguyên từ ${lo} đến ${hi}.`;
  const int = (k, lo, hi = 1e6) => (Number.isInteger(d[k]) && d[k] >= lo && d[k] <= hi ? null : bad(k, lo, hi));
  const pct = (k) => (typeof d[k] === "number" && d[k] >= 0 && d[k] <= 100 ? null : `Ô ${k} là ${JSON.stringify(d[k])}, phải là số từ 0 đến 100.`);
  const errs = [int("maxLevel", 2, 999),
    ...["milestoneEvery", "depthEvery", "depthCapTier", "gachaPityPulls", "gachaPullGem", "gachaPull10Gem"].map((k) => int(k, 1)),
    ...["goldPerLevel", "commonShardsPerLevel", "dropCommonMin", "dropCommonMax", "dropCommonMaxStep", "winCommon", "gachaCommonMin", "gachaExactMin", "gachaPityShards"].map((k) => int(k, 0)),
    int("gachaCommonMax", d.gachaCommonMin), int("gachaExactMax", d.gachaExactMin),
    ...["dropExactPct", "dropExactPctStep", "dropExactPctCap", "winExactPct", "gachaCommonPct", "heroGachaWeaponPct", "heroGachaWeaponCommonPct"].map(pct)];
  const first = errs.find((e) => e);
  if (first) return first;
  if (!Array.isArray(d.exactShardsAtMilestone) || d.exactShardsAtMilestone.some((n) => !Number.isInteger(n) || n < 0 || n > 1e6)) return "exactShardsAtMilestone phải là danh sách số nguyên từ 0.";
  const gears = Array.isArray(d.weapons) ? d.weapons.map((w) => isPlain(w) && w.gear) : [];
  if (!gears.length || gears.length > 40) return "weapons phải có từ 1 đến 40 món.";
  if (new Set(gears).size !== gears.length || gears.some((g) => typeof g !== "string" || !/^[a-zA-Z0-9_]{1,24}$/.test(g))) return "weapons có món thiếu mã, mã sai hoặc trùng.";
  if (d.weapons.some((w) => !["ranged", "bomb", "melee"].includes(w.category))) return "weapons: loại của món chỉ nhận ranged, bomb hoặc melee.";
  if (d.heroRate4 !== undefined && !(typeof d.heroRate4 === "number" && d.heroRate4 > 0 && d.heroRate4 < 1)) return `Ô heroRate4 là ${JSON.stringify(d.heroRate4)}, phải là số lớn hơn 0 và nhỏ hơn 1.`;
  if (d.allApps !== undefined && typeof d.allApps !== "boolean") return `Ô allApps là ${JSON.stringify(d.allApps)}, phải là true hoặc false.`;
  return null;
}

// cd_live_config/upgrade_v2: CHECK.upgrade + planOk in cloudcode lib/tables.js. A refused row drops new apps back to the old "upgrade" table, and a
// plan that does not match steps switches the 20-level system off without an error, so both are refused here.
function upgradeV2Rule(d) {
  if (d._id !== "default") return `Bảng nâng cấp hero 20 cấp chỉ nhận dòng "default", không nhận "${d._id}".`;
  if (!Array.isArray(d.steps) || d.steps.length < 1 || d.steps.length > 100) return "steps phải có từ 1 đến 100 cấp.";
  const whole = (n) => Number.isInteger(n) && n >= 0;
  for (let i = 0; i < d.steps.length; i++) {
    for (const k of ["star3", "star4", "star5"]) {
      const c = isPlain(d.steps[i]) ? d.steps[i][k] : null;
      if (!isPlain(c) || !whole(c.gold) || !whole(c.shard)) return `Giá cấp ${i} → ${i + 1}, ${k}: vàng và mảnh phải là số nguyên từ 0.`;
    }
  }
  if (!Array.isArray(d.plan) || d.plan.length !== d.steps.length) return `plan có ${Array.isArray(d.plan) ? d.plan.length : 0} cấp, steps có ${d.steps.length}: phải bằng nhau.`;
  const wrong = d.plan.findIndex((k) => !["cung", "stat", "half"].includes(k));
  if (wrong >= 0) return `Loại của cấp ${wrong + 1} là ${JSON.stringify(d.plan[wrong])}, chỉ nhận cung, stat hoặc half.`;
  const growthOk = d.growth === undefined || d.growth === null || (Array.isArray(d.growth) && d.growth.every((g) => isPlain(g) && typeof g.crew === "string" &&
    ["hp", "atk", "spd", "carry", "grit"].every((k) => g[k] === undefined || (typeof g[k] === "number" && g[k] >= 0))));
  return growthOk ? null : "growth có dòng thiếu mã nhân vật hoặc số âm.";
}

const TABLE_RULES = {
  weapon_upgrade: weaponUpgradeRule,
  upgrade_v2: upgradeV2Rule,
  gacha_banners: (d) => (d.open !== undefined && typeof d.open !== "boolean" ? `Giá trị open của băng "${d._id}" là ${JSON.stringify(d.open)}, phải là true hoặc false.` : null),
  decor_lights: decorLightRule,
  coop_rules: (d) => (!NET_BACKENDS.includes(d.netBackend) ? `Mạng co-op "${d.netBackend}" không hợp lệ, chỉ nhận ngo, rtd hoặc steam.`
    : d.appNet !== undefined && !APP_NETS.includes(d.appNet) ? `Mạng co-op của app "${d.appNet}" không hợp lệ, chỉ nhận eos hoặc utp.`
    : d.localStun !== undefined && typeof d.localStun !== "string" ? `Máy STUN Local ${JSON.stringify(d.localStun)} phải là chuỗi, trống là không lọc cùng mạng.`
    : d.localIce !== undefined && typeof d.localIce !== "string" ? `Máy ICE Local ${JSON.stringify(d.localIce)} phải là chuỗi, trống là chỉ cùng mạng.`
    : null),
  modes: (d) => (!MODE_IDS.includes(d._id) ? `Chế độ "${d._id}" không hợp lệ, chỉ nhận ${MODE_IDS.join(", ")}.`
    : typeof d.open !== "boolean" ? `Giá trị open của "${d._id}" là ${JSON.stringify(d.open)}, phải là true hoặc false.`
    : d.order !== undefined && numsRule(d._id, d, { order: [0, 99, true] }) ? numsRule(d._id, d, { order: [0, 99, true] })
    : d.featured !== undefined && typeof d.featured !== "boolean" ? `Giá trị featured của "${d._id}" là ${JSON.stringify(d.featured)}, phải là true hoặc false.`
    : d.lobbyUnlockRuns !== undefined && d._id !== "coop" ? `Chế độ "${d._id}" không có trường lobbyUnlockRuns, chỉ "coop" có.`
    : d.lobbyUnlockRuns !== undefined && numsRule("coop", d, { lobbyUnlockRuns: [0, 1000, true] }) ? numsRule("coop", d, { lobbyUnlockRuns: [0, 1000, true] })
    : d.localOpen !== undefined && d._id !== "coop" ? `Chế độ "${d._id}" không có trường localOpen, chỉ "coop" có.`
    : d.localOpen !== undefined && typeof d.localOpen !== "boolean" ? `Giá trị localOpen là ${JSON.stringify(d.localOpen)}, phải là true hoặc false.`
    : d.unlockRuns !== undefined && d._id !== "pvp" ? `Chế độ "${d._id}" không có trường unlockRuns, chỉ "pvp" có.`
    : d.unlockRuns !== undefined && numsRule("pvp", d, { unlockRuns: [0, 1000, true] }) ? numsRule("pvp", d, { unlockRuns: [0, 1000, true] })
    : d.fakeOnline !== undefined && d._id !== "pvp" ? `Chế độ "${d._id}" không có trường fakeOnline, chỉ "pvp" có.`
    : d.fakeOnline !== undefined && typeof d.fakeOnline !== "boolean" ? `Giá trị fakeOnline là ${JSON.stringify(d.fakeOnline)}, không phải true hoặc false.`
    : d.fake !== undefined && d._id !== "pvp" ? `Chế độ "${d._id}" không có trường fake, chỉ "pvp" có.`
    : d.fake !== undefined && fakeRule(d.fake) ? fakeRule(d.fake)
    : d.score !== undefined && d._id !== "pvp" ? `Chế độ "${d._id}" không có trường score, chỉ "pvp" có.`
    : d.score !== undefined && scoreRule(d.score) ? scoreRule(d.score)
    : d.bots !== undefined && d._id !== "pvp" ? `Chế độ "${d._id}" không có trường bots, chỉ "pvp" có.`
    : d.bots !== undefined && botsRule(d.bots) ? botsRule(d.bots)
    : d.arena !== undefined && d._id !== "pvp" ? `Chế độ "${d._id}" không có trường arena, chỉ "pvp" có.`
    : d.arena !== undefined ? (numsRule("arena", d.arena, ARENA_NUMS) || (d.arena.respawnMode !== undefined && !ARENA_RESPAWN_MODES.includes(d.arena.respawnMode) ? `arena.respawnMode là ${JSON.stringify(d.arena.respawnMode)}, chỉ nhận ${ARENA_RESPAWN_MODES.join(", ")}.` : null)) : null),
  pvp_maps: pvpMapRule,
  skins: skinRule,
  mail_campaigns: mailRule,
};

// cd_live_config/skins rows (docs/skins-7day contract §1): the shape the client's RemoteSkins reads. Images are optional (empty = art
// shipped in the build); a sha256 and a url must look right when present.
export const SKIN_MAX_BYTES = 512 * 1024;
export const SKIN_MAX_SIDE = 2048;
export const SKIN_MAX_FRAMES = 32;
// Full art / its backdrop: big pictures (the 2816 px class). 4096 px is the GPU texture ceiling of the cheap phones (a bigger one is drawn as a fake texture).
export const SKIN_FULL_MAX_BYTES = 6 * 1024 * 1024;
export const SKIN_FULL_MAX_SIDE = 4096;
export const SKIN_VFX_MAX_FRAMES = 64;
export const SKIN_KINDS = ["still", "walk", "vfx", "fullart", "fullbg"];
export const SKIN_BUCKET = "skins";
const SKIN_ID = /^[a-z0-9_]{2,24}$/;
const SKIN_CURS = ["gold", "gem", "ticketX", "paidGem"];
const SKIN_SOURCES = ["shop", "quest7d", "event"];
const isInt = (v) => typeof v === "number" && Number.isInteger(v);
function skinImage(name, im, isWalk) {
  if (im === undefined) return null;
  if (!isPlain(im)) return `${name} không phải object.`;
  if (im.url !== undefined && typeof im.url !== "string") return `${name}.url không phải chuỗi.`;
  if (im.url && !/^https:\/\//.test(im.url)) return `${name}.url phải là link https.`;
  if (im.sha256 !== undefined && !/^[0-9a-f]{64}$/.test(String(im.sha256))) return `${name}.sha256 không phải 64 ký tự hex.`;
  for (const k of ["bytes", "w", "h"]) if (im[k] !== undefined && !(isInt(im[k]) && im[k] > 0)) return `${name}.${k} là ${JSON.stringify(im[k])}, phải là số nguyên dương.`;
  if (im.bytes > SKIN_MAX_BYTES) return `${name}.bytes ${im.bytes} vượt ${SKIN_MAX_BYTES} byte.`;
  if (im.w > SKIN_MAX_SIDE || im.h > SKIN_MAX_SIDE) return `${name} lớn hơn ${SKIN_MAX_SIDE} px.`;
  if (isWalk && im.n !== undefined && !(isInt(im.n) && im.n >= 1 && im.n <= SKIN_MAX_FRAMES)) return `${name}.n là ${JSON.stringify(im.n)}, phải là số nguyên từ 1 đến ${SKIN_MAX_FRAMES}.`;
  if (isWalk && im.w && im.n && im.w % im.n) return `${name}: chiều rộng ${im.w} không chia hết cho ${im.n} khung.`;
  if (im.h && im.h % 2) return `${name}: chiều cao ${im.h} phải chia hết cho 2 (2 hàng).`;
  return null;
}
// Skin VFX parts (brain plan 21 "Hợp đồng dữ liệu"): placement, trigger and layer of each part. Same rules as skinVfxRule in js/design.js.
export const SKIN_VFX_MODES = ["replace", "add"];
export const SKIN_VFX_ON = ["skill", "skillEnd", "frame", "always"];
export const SKIN_VFX_PLAY = ["once", "loopSkill", "loop"];
export const SKIN_VFX_ANCHOR = ["feet", "body", "head"];
export const SKIN_VFX_LAYER = ["underDecor", "floor", "behind", "front", "top"];
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
export function skinVfxRule(vfx) {
  for (const [part, p] of Object.entries(vfx)) {
    const nm = `vfx.${part}`;
    if (!isPlain(p)) return `${nm} không phải object.`;
    for (const k of ["dx", "dy"]) if (p[k] !== undefined && !(isNum(p[k]) && p[k] >= -480 && p[k] <= 480)) return `${nm}.${k} là ${JSON.stringify(p[k])}, phải là số từ -480 đến 480.`;
    if (p.size !== undefined && !(isNum(p.size) && p.size > 0 && p.size <= 960)) return `${nm}.size là ${JSON.stringify(p.size)}, phải là số lớn hơn 0 và tối đa 960.`;
    if (p.order !== undefined && !(isInt(p.order) && p.order >= 0 && p.order <= 99)) return `${nm}.order là ${JSON.stringify(p.order)}, phải là số nguyên từ 0 đến 99.`;
    for (const k of ["follow", "flip", "glow"]) if (p[k] !== undefined && typeof p[k] !== "boolean") return `${nm}.${k} là ${JSON.stringify(p[k])}, phải là true hoặc false.`;
    if (p.anchor !== undefined && !SKIN_VFX_ANCHOR.includes(p.anchor)) return `${nm}.anchor là ${JSON.stringify(p.anchor)}, chỉ nhận ${SKIN_VFX_ANCHOR.join(", ")}.`;
    if (p.layer !== undefined && !SKIN_VFX_LAYER.includes(p.layer)) return `${nm}.layer là ${JSON.stringify(p.layer)}, chỉ nhận ${SKIN_VFX_LAYER.join(", ")}.`;
    if (p.play !== undefined && !SKIN_VFX_PLAY.includes(p.play)) return `${nm}.play là ${JSON.stringify(p.play)}, chỉ nhận ${SKIN_VFX_PLAY.join(", ")}.`;
    const st = p.start;
    if (st !== undefined && !isPlain(st)) return `${nm}.start không phải object.`;
    const on = st ? st.on : "skill";
    if (!SKIN_VFX_ON.includes(on)) return `${nm}.start.on là ${JSON.stringify(on)}, chỉ nhận ${SKIN_VFX_ON.join(", ")}.`;
    if (on === "skill" && st && st.at !== undefined && !(isNum(st.at) && st.at >= 0)) return `${nm}.start.at là ${JSON.stringify(st.at)}, phải là số từ 0 (giây).`;
    if (on === "skillEnd" && !(isNum(st.before) && st.before >= 0)) return `${nm}.start.before là ${JSON.stringify(st.before)}, phải là số từ 0 (giây).`;
    if ((p.layer === "behind" || p.layer === "front") && p.follow !== true) return `${nm}: lớp ${p.layer} chỉ dùng khi bật follow (bám theo người).`;
    const play = p.play || (on === "always" ? "loop" : "once");
    if (on === "always" && p.follow !== true) return `${nm}: bắt đầu "luôn hiện" bắt buộc bật follow (bám theo người).`;
    if (on === "always" && play !== "loop") return `${nm}: bắt đầu "luôn hiện" bắt buộc play là loop.`;
    if (play === "loop" && on !== "always") return `${nm}: play loop chỉ đi với bắt đầu "luôn hiện".`;
    if (on === "frame") {
      const t = vfx[st.of];
      if (typeof st.of !== "string" || !Object.prototype.hasOwnProperty.call(vfx, st.of)) return `${nm}.start.of là ${JSON.stringify(st.of)}, không có phần VFX nào tên đó.`;
      if (st.of === part) return `${nm}.start.of trỏ về chính nó.`;
      if (isPlain(t) && t.start && t.start.on === "always") return `${nm}.start.of là "${st.of}" đang luôn hiện, không có khung để chờ.`;
      if (!isInt(st.frame) || st.frame < 0) return `${nm}.start.frame là ${JSON.stringify(st.frame)}, phải là số nguyên từ 0.`;
      if (isPlain(t) && isInt(t.n) && st.frame >= t.n) return `${nm}.start.frame ${st.frame} vượt số khung (${t.n}) của "${st.of}".`;
    }
  }
  for (const first of Object.keys(vfx)) {
    const seen = new Set();
    for (let k = first; vfx[k] && vfx[k].start && vfx[k].start.on === "frame"; k = vfx[k].start.of) {
      if (seen.has(k)) return `vfx.${first}: các phần chờ khung của nhau thành vòng (${[...seen].join(" → ")}).`;
      seen.add(k);
    }
  }
  return null;
}
export function skinRule(d) {
  if (!SKIN_ID.test(d._id)) return `Mã skin "${d._id}" sai dạng: chỉ chữ thường không dấu, số, dấu _, 2 đến 24 ký tự.`;
  if (typeof d.crew !== "string" || !d.crew) return `Skin "${d._id}" chưa chọn xác (crew).`;
  if (typeof d.name !== "string" || !d.name.trim()) return `Skin "${d._id}" chưa có tên.`;
  if (!isInt(d.ver) || d.ver < 1) return `Skin "${d._id}": ver là ${JSON.stringify(d.ver)}, phải là số nguyên từ 1.`;
  if (!SKIN_SOURCES.includes(d.source)) return `Skin "${d._id}": source là ${JSON.stringify(d.source)}, chỉ nhận ${SKIN_SOURCES.join(", ")}.`;
  if (typeof d.on !== "boolean") return `Skin "${d._id}": on là ${JSON.stringify(d.on)}, phải là true hoặc false.`;
  for (const k of ["from", "until", "order"]) if (d[k] !== undefined && !(typeof d[k] === "number" && Number.isFinite(d[k]) && d[k] >= 0)) return `Skin "${d._id}": ${k} là ${JSON.stringify(d[k])}, phải là số từ 0.`;
  if (d.from && d.until && d.until <= d.from) return `Skin "${d._id}": giờ ngừng bán phải sau giờ bắt đầu bán.`;
  if (!Array.isArray(d.price)) return `Skin "${d._id}": price không phải danh sách.`;
  const seen = new Set();
  for (const p of d.price) {
    if (!isPlain(p) || !SKIN_CURS.includes(p.cur)) return `Skin "${d._id}": loại tiền ${JSON.stringify(p && p.cur)} không hợp lệ, chỉ nhận ${SKIN_CURS.join(", ")}.`;
    if (!isInt(p.amount) || p.amount < 1) return `Skin "${d._id}": giá ${p.cur} là ${JSON.stringify(p.amount)}, phải là số nguyên từ 1.`;
    if (seen.has(p.cur)) return `Skin "${d._id}": loại tiền ${p.cur} có hai giá.`;
    seen.add(p.cur);
  }
  const bad = skinImage("still", d.still, false) || skinImage("walk", d.walk, true);
  if (bad) return bad;
  if (d.subtitle !== undefined && (typeof d.subtitle !== "string" || d.subtitle.length > 40)) return `Skin "${d._id}": subtitle phải là chữ tối đa 40 ký tự.`;
  if (d.vfx !== undefined && d.vfx !== null) {
    if (!isPlain(d.vfx) || Object.keys(d.vfx).length > 8) return `Skin "${d._id}": vfx phải là object tối đa 8 phần.`;
    for (const [part, im] of Object.entries(d.vfx)) {
      if (!/^[a-z0-9_]{1,16}$/.test(part)) return `Skin "${d._id}": tên phần VFX "${part}" sai dạng (chữ thường, số, _, tối đa 16).`;
      const e = skinImage(`vfx.${part}`, im, true);
      if (e) return e;
      if (im && im.fps !== undefined && !(isInt(im.fps) && im.fps >= 1 && im.fps <= 60)) return `vfx.${part}.fps là ${JSON.stringify(im.fps)}, phải là số nguyên từ 1 đến 60.`;
    }
    const vr = skinVfxRule(d.vfx);
    if (vr) return vr;
  }
  if (d.vfxMode !== undefined && !SKIN_VFX_MODES.includes(d.vfxMode)) return `Skin "${d._id}": vfxMode là ${JSON.stringify(d.vfxMode)}, chỉ nhận ${SKIN_VFX_MODES.join(", ")}.`;
  for (const k of ["fullArt", "fullBg"]) {
    const im = d[k];
    if (im === undefined || im === null) continue;
    if (!isPlain(im)) return `${k} không phải object.`;
    if (im.url && !/^https:\/\//.test(im.url)) return `${k}.url phải là link https.`;
    if (im.sha256 !== undefined && !/^[0-9a-f]{64}$/.test(String(im.sha256))) return `${k}.sha256 không phải 64 ký tự hex.`;
    if (im.bytes > SKIN_FULL_MAX_BYTES) return `${k}.bytes ${im.bytes} vượt ${SKIN_FULL_MAX_BYTES} byte.`;
    if (im.w > SKIN_FULL_MAX_SIDE || im.h > SKIN_FULL_MAX_SIDE) return `${k} lớn hơn ${SKIN_FULL_MAX_SIDE} px (GPU máy yếu không vẽ được ảnh lớn hơn).`;
  }
  return null;
}

// cd_live_config/mail_campaigns rows (contract mail-campaigns): a bad row is dropped alone by the server, so refuse it here.
// Same checks as rowErrors in js/mail-campaigns.js (the page runs it first).
const MAIL_ID = /^[a-z0-9_]{3,40}$/;
function mailRule(d) {
  const id = `Thư "${d._id}"`;
  if (!MAIL_ID.test(String(d._id))) return `Mã thư "${d._id}" sai dạng: chỉ chữ thường không dấu, số, dấu _, 3 đến 40 ký tự.`;
  if (typeof d.title !== "string" || !d.title.trim() || d.title.length > 80) return `${id}: tiêu đề phải là chữ 1 đến 80 ký tự.`;
  if (typeof d.text !== "string" || d.text.length > 500) return `${id}: nội dung phải là chữ tối đa 500 ký tự.`;
  for (const k of ["gold", "gem", "ticketX"]) if (!(isInt(d[k]) && d[k] >= 0)) return `${id}: ${k} là ${JSON.stringify(d[k])}, phải là số nguyên từ 0.`;
  if (!(typeof d.sendAt === "number" && Number.isFinite(d.sendAt) && d.sendAt >= 0)) return `${id}: sendAt là ${JSON.stringify(d.sendAt)}, phải là mili giây epoch từ 0.`;
  if (!["none", "daily", "weekly"].includes(d.repeat)) return `${id}: repeat là ${JSON.stringify(d.repeat)}, chỉ nhận none, daily, weekly.`;
  if (!(typeof d.until === "number" && Number.isFinite(d.until) && d.until >= 0)) return `${id}: until là ${JSON.stringify(d.until)}, phải là mili giây epoch từ 0.`;
  if (d.until && d.repeat !== "none" && d.until < d.sendAt) return `${id}: until phải sau sendAt.`;
  if (!isInt(d.expiresDays) || d.expiresDays < 1 || d.expiresDays > 30) return `${id}: expiresDays là ${JSON.stringify(d.expiresDays)}, phải là số nguyên từ 1 đến 30.`;
  if (!["existing", "everyone"].includes(d.audience)) return `${id}: audience là ${JSON.stringify(d.audience)}, chỉ nhận existing, everyone.`;
  if (typeof d.on !== "boolean") return `${id}: on là ${JSON.stringify(d.on)}, phải là true hoặc false.`;
  if (typeof d.note !== "string" || d.note.length > 200) return `${id}: note phải là chữ tối đa 200 ký tự.`;
  return null;
}

function checkTable(table, docs) {
  const rule = TABLE_RULES[table];
  if (!rule) return null;
  for (const d of docs) {
    const bad = rule(d);
    if (bad) return bad;
  }
  return null;
}

function localInserts(docs) {
  return {
    changes: docs.map((d) => ({ op: "insert", _id: d._id })),
    counts: { insert: docs.length, update: 0, delete: 0, unchanged: 0 },
  };
}

async function doSave(call, body, env) {
  const { table, docs, baseHash } = body;
  const bad = validateDocs(docs);
  if (bad) return fail(400, "INVALID", bad);
  const badRule = checkTable(table, docs);
  if (badRule) return fail(400, "INVALID", badRule);
  if (typeof baseHash !== "string") return fail(400, "INVALID", "thiếu baseHash");
  if (body.dryRun !== undefined && typeof body.dryRun !== "boolean") {
    return fail(400, "INVALID", "dryRun không phải boolean");
  }
  const dryRun = body.dryRun !== false; // omitted means the safe mode

  const current = await readTable(call, table);
  if (current.hash !== baseHash) {
    return fail(409, "CONFLICT", "Bảng vừa được sửa ở nơi khác.", { current });
  }
  if (isLive(table)) return await saveLive(call, env, table, docs, current, dryRun);
  if (dryRun && !current.exists) {
    return { status: 200, json: { ok: true, applied: false, dryRun: true, ...localInserts(docs), hash: current.hash } };
  }
  if (!dryRun && !current.exists) {
    try {
      await call("/data/collections", { name: logical(table), kind: "metadata" });
    } catch (e) {
      // 409 is fine when the name is an empty metadata table; when a runtime (cd_) collection owns the
      // logical name, sync could never succeed, so surface the platform's own explanation.
      if (!(e instanceof UpstreamError) || e.status !== 409) throw e;
      if (!/loại metadata/.test(e.message)) return fail(409, "NAME_TAKEN", e.message);
    }
  }
  const r = await call("/data/sync", { collection: "md_" + logical(table), docs, dryRun });
  if (!dryRun) await logSave(call, env, table, "md", current.docs, docs);
  return {
    status: 200,
    json: {
      ok: true, applied: !dryRun && r.applied !== false, dryRun,
      changes: r.changes || [], counts: r.counts || {},
      hash: dryRun ? current.hash : await hashDocs(docs),
    },
  };
}

// Cost guard lives in runtime collections (cd_*), not md_ tables: an emergency switch must bite on LIVE at once,
// while md_ content only changes through a DEV edit plus deploy. Fields per service, one table for the check.
const GUARD_FIELDS = {
  relay: ["capUsd", "forceClosed", "perGiB", "freeGiBPerCcu", "freeGiBCap", "perCcu", "freeCcu", "overheadBytes", "bytesFactor"],
  vivox: ["capUsd", "forceClosed", "reserve", "freePcu", "stepPcu", "perStep"],
};
// Optional fields: cloudcode lib/costguard.js falls back to its own default when one is missing, and the seed
// (gamespark-config/runtime/cost_guard.json) carries maxBytesPerMin. The Online switch saves the row it read back,
// so refusing them would break that switch as soon as the seed reaches DEV.
const GUARD_OPTIONAL = {
  relay: {
    maxBytesPerMin: (v) => (typeof v === "number" && Number.isFinite(v) && v >= 1 ? null : "phải là số từ 1 trở lên"),
    mixEvery: (v) => (Number.isInteger(v) && v >= 1 ? null : "phải là số nguyên từ 1 trở lên"),
  },
  vivox: {},
};

export function checkGuardDoc(d) {
  if (!isPlain(d)) return "doc không phải object";
  const fields = GUARD_FIELDS[d._id];
  if (!fields) return `Dịch vụ "${d._id}" không hợp lệ, chỉ nhận ${Object.keys(GUARD_FIELDS).join(", ")}.`;
  const optional = GUARD_OPTIONAL[d._id];
  for (const k of Object.keys(d)) {
    if (k === "_id") continue;
    if (k in optional) {
      const bad = optional[k](d[k]);
      if (bad) return `${k} của "${d._id}" là ${JSON.stringify(d[k])}, ${bad}.`;
    } else if (!fields.includes(k)) return `Dịch vụ "${d._id}" không có trường "${k}".`;
  }
  for (const k of fields) {
    const v = d[k];
    if (v === undefined) return `Dịch vụ "${d._id}" thiếu trường "${k}".`;
    if (k === "forceClosed") {
      if (typeof v !== "boolean") return `forceClosed của "${d._id}" là ${JSON.stringify(v)}, phải là true hoặc false.`;
    } else if (typeof v !== "number" || !Number.isFinite(v) || v < 0) {
      return `${k} của "${d._id}" là ${JSON.stringify(v)}, phải là số từ 0 trở lên.`;
    }
  }
  return null;
}

const monthId = (d) => d.toISOString().slice(0, 7);

async function readGuard(call) {
  const now = new Date();
  const month = monthId(now);
  const prevMonth = monthId(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)));
  const [g, m] = await Promise.all([
    call("/data/query", { collection: "cd_cost_guard", limit: QUERY_LIMIT }),
    call("/data/query", { collection: "cd_cost_meter", filter: { _id: { $in: [month, prevMonth] } }, limit: QUERY_LIMIT }),
  ]);
  const rows = normalize(g.docs || []).filter((d) => GUARD_FIELDS[d._id]).map(({ _createdAt, _updatedAt, ...rest }) => rest);
  const meters = { [month]: null, [prevMonth]: null };
  for (const d of normalize(m.docs || [])) if (d._id in meters) meters[d._id] = d;
  return { rows, meters, month, prevMonth };
}

async function saveGuard(call, doc) {
  const bad = checkGuardDoc(doc);
  if (bad) return fail(400, "INVALID", bad);
  const { _id, ...set } = doc;
  try {
    await call("/data/update", { collection: "cd_cost_guard", filter: { _id }, set });
  } catch (e) {
    if (!(e instanceof UpstreamError) || e.status !== 404) throw e;
    await call("/data/insert", { collection: "cd_cost_guard", doc });
  }
  return { status: 200, json: { ok: true, ...(await readGuard(call)) } };
}

// Client gate (force update + maintenance): runtime collection cd_client_gate, one doc "default", read by cloudcode
// with a 30 s cache. A missing doc or field is "gate off", so reads fill the shape with these values.
const GATE_ID = "default";
const GATE_PLATFORMS = ["webgl", "android", "ios"];
const GATE_STORES = ["android", "ios"];
const GATE_MSG_MAX = 300;
const GATE_BUILD_MAX = 1e9;
// Network maintenance switches: eos = app Online co-op rooms, utp = Unity Relay (web co-op, app fallback).
const NET_IDS = ["eos", "utp"];
export const GATE_OFF = Object.freeze({
  _id: GATE_ID,
  maintenance: { on: false, message: "", until: null },
  netMaintenance: { eos: { on: false, message: "", until: null }, utp: { on: false, message: "", until: null } },
  minBuild: { webgl: 0, android: 0, ios: 0 },
  storeUrls: { android: "", ios: "" },
});

// ISO-8601 UTC with Z, minutes at least; the round trip refuses dates V8 would roll over (2026-02-30).
function isUtcIso(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/.test(s)) return false;
  const t = Date.parse(s);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 16) === s.slice(0, 16);
}

function isHttpsUrl(s) {
  if (typeof s !== "string" || s.length > 500 || /\s/.test(s)) return false;
  try { return new URL(s).protocol === "https:"; } catch { return false; }
}

const sameKeys = (o, keys) => isPlain(o) && Object.keys(o).length === keys.length && keys.every((k) => k in o);

// The whole doc every time, nothing extra: the client renders exactly these fields.
export function checkGateDoc(d) {
  if (!isPlain(d)) return "doc không phải object";
  if (d._id !== GATE_ID) return `_id là ${JSON.stringify(d._id)}, phải là "${GATE_ID}".`;
  const top = ["_id", "maintenance", "netMaintenance", "minBuild", "storeUrls"];
  for (const k of Object.keys(d)) if (!top.includes(k)) return `Cổng phiên bản không có trường "${k}".`;
  const m = d.maintenance;
  if (!sameKeys(m, ["on", "message", "until"])) return "maintenance phải có đúng ba trường on, message, until.";
  if (typeof m.on !== "boolean") return `Bảo trì (maintenance.on) là ${JSON.stringify(m.on)}, phải là true hoặc false.`;
  if (typeof m.message !== "string") return `Lời nhắn bảo trì là ${JSON.stringify(m.message)}, phải là chuỗi.`;
  if (m.message.length > GATE_MSG_MAX) return `Lời nhắn bảo trì dài ${m.message.length} ký tự, tối đa ${GATE_MSG_MAX}.`;
  if (m.until !== null && !isUtcIso(m.until)) return `Giờ dự kiến xong ${JSON.stringify(m.until)} phải là null hoặc giờ UTC dạng 2026-10-20T03:00:00Z.`;
  if (!sameKeys(d.netMaintenance, NET_IDS)) return `netMaintenance phải có đúng các trường ${NET_IDS.join(", ")}.`;
  for (const id of NET_IDS) {
    const n = d.netMaintenance[id];
    if (!sameKeys(n, ["on", "message", "until"])) return `netMaintenance.${id} phải có đúng ba trường on, message, until.`;
    if (typeof n.on !== "boolean") return `Bảo trì mạng ${id} (on) là ${JSON.stringify(n.on)}, phải là true hoặc false.`;
    if (typeof n.message !== "string") return `Lời nhắn bảo trì mạng ${id} là ${JSON.stringify(n.message)}, phải là chuỗi.`;
    if (n.message.length > GATE_MSG_MAX) return `Lời nhắn bảo trì mạng ${id} dài ${n.message.length} ký tự, tối đa ${GATE_MSG_MAX}.`;
    if (n.until !== null && !isUtcIso(n.until)) return `Giờ dự kiến xong của bảo trì mạng ${id} ${JSON.stringify(n.until)} phải là null hoặc giờ UTC dạng 2026-10-20T03:00:00Z.`;
  }
  if (!sameKeys(d.minBuild, GATE_PLATFORMS)) return `minBuild phải có đúng các trường ${GATE_PLATFORMS.join(", ")}.`;
  for (const p of GATE_PLATFORMS) {
    const v = d.minBuild[p];
    if (!Number.isInteger(v) || v < 0 || v > GATE_BUILD_MAX) return `Bản tối thiểu ${p} là ${JSON.stringify(v)}, phải là số nguyên từ 0 đến ${GATE_BUILD_MAX}.`;
  }
  if (!sameKeys(d.storeUrls, GATE_STORES)) return `storeUrls phải có đúng các trường ${GATE_STORES.join(", ")}.`;
  for (const p of GATE_STORES) {
    const v = d.storeUrls[p];
    if (v !== "" && !isHttpsUrl(v)) return `Link cửa hàng ${p} ${JSON.stringify(v)} phải trống hoặc là link https://.`;
  }
  return null;
}

// Missing or ill-typed fields read as the gate-off value, same as the server treats them.
export function fillGate(raw) {
  const pick = (v, ok, dflt) => (ok(v) ? v : dflt);
  const m = isPlain(raw && raw.maintenance) ? raw.maintenance : {};
  const nm = isPlain(raw && raw.netMaintenance) ? raw.netMaintenance : {};
  const b = isPlain(raw && raw.minBuild) ? raw.minBuild : {};
  const u = isPlain(raw && raw.storeUrls) ? raw.storeUrls : {};
  const doc = {
    _id: GATE_ID,
    maintenance: {
      on: m.on === true,
      message: pick(m.message, (v) => typeof v === "string", ""),
      until: pick(m.until, isUtcIso, null),
    },
    netMaintenance: {},
    minBuild: {},
    storeUrls: {},
  };
  for (const id of NET_IDS) {
    const n = isPlain(nm[id]) ? nm[id] : {};
    doc.netMaintenance[id] = {
      on: n.on === true,
      message: pick(n.message, (v) => typeof v === "string", ""),
      until: pick(n.until, isUtcIso, null),
    };
  }
  for (const p of GATE_PLATFORMS) doc.minBuild[p] = pick(b[p], (v) => Number.isInteger(v) && v >= 0, 0);
  for (const p of GATE_STORES) doc.storeUrls[p] = pick(u[p], (v) => typeof v === "string", "");
  return doc;
}

async function readGate(call) {
  const r = await call("/data/query", { collection: "cd_client_gate", filter: { _id: GATE_ID }, limit: 1 });
  const raw = normalize(r.docs || [])[0] || null;
  return { exists: !!raw, doc: fillGate(raw) };
}

async function saveGate(call, doc) {
  const bad = checkGateDoc(doc);
  if (bad) return fail(400, "INVALID", bad);
  const { _id, ...set } = doc;
  try {
    await call("/data/update", { collection: "cd_client_gate", filter: { _id }, set });
  } catch (e) {
    if (!(e instanceof UpstreamError) || e.status !== 404) throw e;
    await call("/data/insert", { collection: "cd_client_gate", doc });
  }
  return { status: 200, json: { ok: true, ...(await readGate(call)) } };
}


// ---- skin images (Supabase Storage, public bucket "skins") ----
// A skin PNG is stored as <sha256>.png with an immutable one-year cache header, so the same URL serves DEV and LIVE and the
// Deploy button only copies rows. Same bytes = same name = no second upload. The browser checks first (js/design.js skinCheck);
// this is the same rule again, because the proxy is the one that writes.

// { w, h } from a PNG's IHDR, or null when the bytes are not a PNG.
export function pngSize(bytes) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!bytes || bytes.length < 33 || sig.some((b, i) => bytes[i] !== b)) return null;
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(12) !== 0x49484452) return null; // first chunk must be IHDR
  return { w: dv.getUint32(16), h: dv.getUint32(20) };
}

// Message for a bad image, null when fine. kind "still" = 1 column x 2 rows; "walk" = n columns x 2 rows.
export function skinImageError(kind, n, bytes, size) {
  if (!SKIN_KINDS.includes(kind)) return `kind "${kind}" không hợp lệ, chỉ nhận ${SKIN_KINDS.join(", ")}.`;
  if (!size) return "Tệp không phải ảnh PNG.";
  const full = kind === "fullart" || kind === "fullbg";
  const maxBytes = full ? SKIN_FULL_MAX_BYTES : SKIN_MAX_BYTES, maxSide = full ? SKIN_FULL_MAX_SIDE : SKIN_MAX_SIDE;
  if (bytes > maxBytes) return `Ảnh nặng ${full ? (bytes / 1048576).toFixed(1) + " MB" : Math.ceil(bytes / 1024) + " KB"}, tối đa ${full ? maxBytes / 1048576 + " MB" : maxBytes / 1024 + " KB"}.`;
  if (!size.w || !size.h || size.w > maxSide || size.h > maxSide) return `Ảnh ${size.w}×${size.h} px, mỗi cạnh tối đa ${maxSide} px${full ? " (GPU máy yếu không vẽ được ảnh lớn hơn 4096)" : ""}.`;
  if (kind === "still" || kind === "walk") {
    if (size.h % 2) return `Ảnh cao ${size.h} px, phải chia hết cho 2 (2 hàng: nhìn thẳng và lật).`;
  }
  if (kind === "walk" || kind === "vfx") {
    const max = kind === "vfx" ? SKIN_VFX_MAX_FRAMES : SKIN_MAX_FRAMES;
    if (!isInt(n) || n < 1 || n > max) return `Số khung n là ${JSON.stringify(n)}, phải là số nguyên từ 1 đến ${max}.`;
    if (size.w % n) return `Ảnh rộng ${size.w} px không chia hết cho ${n} khung.`;
  }
  return null;
}

function fromBase64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const bucketMissing = (status, text) => status === 404 || /bucket not found/i.test(text);
const duplicate = (status, text) => status === 409 || /duplicate|already exists/i.test(text);

async function uploadSkin(body, env, fetchImpl) {
  const st = env.storage;
  if (!st || !st.url || !st.key) return fail(500, "CONFIG", "chưa cấu hình Supabase Storage cho gs-design (SUPABASE_SERVICE_ROLE_KEY)");
  if (typeof body.data !== "string" || !body.data) return fail(400, "INVALID", "thiếu data (PNG dạng base64)");
  const fullKind = body.kind === "fullart" || body.kind === "fullbg";
  const cap = fullKind ? SKIN_FULL_MAX_BYTES : SKIN_MAX_BYTES;
  if (body.data.length > Math.ceil(cap / 3) * 4 + 8) return fail(400, "SKIN_IMAGE", `Ảnh nặng hơn ${fullKind ? cap / 1048576 + " MB" : cap / 1024 + " KB"}.`);
  let bytes;
  try { bytes = fromBase64(body.data); } catch { return fail(400, "INVALID", "data không phải base64"); }
  const size = pngSize(bytes);
  const bad = skinImageError(body.kind, body.n, bytes.length, size);
  if (bad) return fail(400, "SKIN_IMAGE", bad);
  const sha256 = hex(await crypto.subtle.digest("SHA-256", bytes));
  const base = String(st.url).replace(/\/+$/, "") + "/storage/v1";
  const url = `${base}/object/public/${SKIN_BUCKET}/${sha256}.png`;
  const out = { ok: true, url, sha256, bytes: bytes.length, w: size.w, h: size.h };
  const auth = { Authorization: `Bearer ${st.key}`, apikey: st.key };
  const text = async (r) => { try { return await r.text(); } catch { return ""; } };
  try {
    // Same bytes already stored: nothing to send.
    const head = await fetchImpl(url, { method: "HEAD" });
    if (head.ok) return { status: 200, json: { ...out, existed: true } };
    // A bucket made before full art existed caps files at 512 KB: raise it once before the first big upload (missing bucket = the create step below).
    if (fullKind) {
      await fetchImpl(`${base}/bucket/${SKIN_BUCKET}`, {
        method: "PUT", headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({ public: true, file_size_limit: SKIN_FULL_MAX_BYTES, allowed_mime_types: ["image/png"] }),
      }).catch(() => null);
    }
    const put = () => fetchImpl(`${base}/object/${SKIN_BUCKET}/${sha256}.png`, {
      method: "POST",
      headers: { ...auth, "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, immutable", "x-upsert": "false" },
      body: bytes,
    });
    let r = await put();
    let t = r.ok ? "" : await text(r);
    if (!r.ok && bucketMissing(r.status, t)) {
      // First upload ever: create the public bucket (a second creator losing the race is fine), then retry once.
      const mk = await fetchImpl(`${base}/bucket`, {
        method: "POST", headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({ id: SKIN_BUCKET, name: SKIN_BUCKET, public: true, file_size_limit: SKIN_FULL_MAX_BYTES, allowed_mime_types: ["image/png"] }),
      });
      const mt = mk.ok ? "" : await text(mk);
      if (!mk.ok && !duplicate(mk.status, mt)) return fail(502, "STORAGE", `không tạo được bucket ${SKIN_BUCKET}: HTTP ${mk.status} ${mt.slice(0, 200)}`);
      r = await put();
      t = r.ok ? "" : await text(r);
    }
    if (!r.ok && !duplicate(r.status, t)) return fail(502, "STORAGE", `không lưu được ảnh: HTTP ${r.status} ${t.slice(0, 200)}`);
    return { status: 200, json: { ...out, existed: !r.ok } };
  } catch (e) {
    return fail(502, "STORAGE", `không gọi được Supabase Storage: ${e.message}`);
  }
}

// Designer self-registration for the player-level write path (LIVE_CONFIG_*, cloudcode lib/liveedit.js). The design page on LIVE
// or STAGING sends the playerId it logged in as when LIVE_CONFIG_GET says it is not on the list; this writes the row
// { _id: playerId, label, stage, at } into DEV md_live_editors with the DEV admin key. A snapshot DEV -> staging / LIVE carries
// md_* (never cd_*), so the next snapshot grants the write without the owner adding playerIds by hand. The label comes from the
// hub login (DESIGNER_LABELS / email name), never from the page; no email is stored. Only hub designers reach this action.
const EDITORS_MD = "md_live_editors";
const PLAYER_ID = /^[A-Za-z0-9_:.-]{3,80}$/;

async function editorRequest(call, body, env) {
  const playerId = body.playerId;
  if (typeof playerId !== "string" || !PLAYER_ID.test(playerId)) return fail(400, "INVALID", "playerId không hợp lệ");
  // "dev": the chat moderation pane logs in on DEV as a player too (GCHAT_MOD); DEV reads its own md_live_editors directly.
  if (body.stage !== "live" && body.stage !== "staging" && body.stage !== "dev") return fail(400, "INVALID", "stage không phải dev, live hoặc staging");
  const row = { label: String(env.actorLabel || "designer").slice(0, 40), stage: body.stage, at: Date.now() };
  const r = await call("/data/query", { collection: EDITORS_MD, filter: { _id: playerId }, limit: 1 });
  const had = normalize(r.docs || [])[0] || null;
  if (had && had.label === row.label && had.stage === row.stage) {
    return { status: 200, json: { ok: true, playerId, label: had.label, stage: had.stage, created: false } };
  }
  if (had) await call("/data/update", { collection: EDITORS_MD, filter: { _id: playerId }, set: row });
  else await call("/data/insert", { collection: EDITORS_MD, doc: { _id: playerId, ...row } });
  console.log(JSON.stringify({ gsDesign: "editor_request", playerId, label: row.label, stage: row.stage, created: !had }));
  return { status: 200, json: { ok: true, playerId, label: row.label, stage: row.stage, created: !had } };
}

// ---------- Tra cứu người chơi: CHỈ ĐỌC ----------
// Chỉ dùng /data/query (đọc) và GET logs, incidents, export. Không gọi một đường ghi nào; test/design-player.js khoá điều đó.
// Dữ liệu cá nhân: không log, không cache, trả thẳng về trình duyệt của designer.

const PID_RE = /^player_[A-Za-z0-9]{4,40}$/;
const TAG_RE = /^\d{7}$/;
const DAY_MS = 86400000;
const LOG_DAYS = 7;
const MAX_FRIEND_PAGES = 4;
const INCIDENT_GROUPS = 4;

const dateMs = (v) => {
  if (isPlain(v) && "$date" in v) v = v.$date;
  if (typeof v === "number") return v;
  if (typeof v === "string") { const t = Date.parse(v); return Number.isNaN(t) ? null : t; }
  return null;
};

// Mongo extended JSON to plain JSON: numbers, dates become epoch ms, ObjectIds become hex strings.
function plain(v) {
  v = normalize(v);
  const walk = (x) => {
    if (Array.isArray(x)) return x.map(walk);
    if (!isPlain(x)) return x;
    const k = Object.keys(x);
    if (k.length === 1 && k[0] === "$date") return dateMs(x);
    if (k.length === 1 && k[0] === "$oid") return x.$oid;
    const o = {};
    for (const key of k) o[key] = walk(x[key]);
    return o;
  };
  return walk(v);
}

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const errInfo = (e) => (e instanceof UpstreamError
  ? { code: e.code, message: e.message }
  : { code: "INTERNAL", message: String((e && e.message) || e) });

async function section(fn) {
  try { return { ok: true, v: await fn() }; } catch (e) { return { ok: false, err: errInfo(e) }; }
}

async function queryDocs(call, collection, filter, extra = {}) {
  const r = await call("/data/query", { collection, filter, limit: QUERY_LIMIT, ...extra });
  return { docs: plain(r.docs || []), hasMore: !!r.hasMore };
}

async function resolvePlayer(call, input, isLive) {
  const q = String(input == null ? "" : input).trim().replace(/^#/, "");
  if (!q) return { fail: fail(400, "INVALID", "chưa nhập #ID, playerId hoặc tên") };
  if (q.length > 80) return { fail: fail(400, "INVALID", "chuỗi tra cứu quá dài") };
  if (TAG_RE.test(q)) {
    const r = await queryDocs(call, "cd_fr_tag", { _id: q }, { limit: 1 });
    const pid = r.docs[0] && r.docs[0].pid;
    if (!pid) return { fail: fail(404, "NOT_FOUND", `không có người chơi nào mang #ID ${q}${isLive ? " (LIVE chưa có #ID bạn bè)" : ""}`) };
    return { pid, tag: q, via: "tag" };
  }
  if (PID_RE.test(q)) return { pid: q, via: "playerId" };
  if (isLive) return { fail: fail(400, "INVALID", "LIVE chỉ tra theo playerId (player_…): khoá chỉ đọc không cho tìm theo tên") };
  const r = await queryDocs(call, "players", { displayNameLower: { $regex: escRe(q.toLowerCase()) } }, { limit: 10 });
  if (!r.docs.length) return { fail: fail(404, "NOT_FOUND", `không có người chơi nào tên chứa "${q}"`) };
  const cand = r.docs.map((d) => ({
    playerId: d._id, name: d.displayName || "", tag: (d.data && d.data.frTag != null) ? String(d.data.frTag) : "",
    lastSeenAt: dateMs(d.lastSeenAt),
  }));
  if (cand.length === 1) return { pid: cand[0].playerId, tag: cand[0].tag, via: "name" };
  return { candidates: cand, more: r.hasMore };
}

function slimLog(l) {
  let attrs = "";
  if (l.attrs && Object.keys(l.attrs).length) { try { attrs = JSON.stringify(l.attrs).slice(0, 400); } catch { /* skip */ } }
  return { at: l.at, level: String(l.level || "").toLowerCase(), src: l.src || "", msg: String(l.msg || "").slice(0, 300), attrs, traceId: l.traceId || "" };
}

async function readLogs(get, pid, isLive) {
  const since = Date.now() - LOG_DAYS * DAY_MS;
  // LIVE: gs_logs with level returns 0 lines (hlo-gs#61), so read unfiltered there and filter here.
  const query = isLive ? { playerId: pid, limit: "200" } : { playerId: pid, level: "warn", limit: "100" };
  const r = await get("/admin/api/logs", query);
  const all = (r.lines || []).map(slimLog);
  const recent = all.filter((l) => { const t = Date.parse(l.at); return Number.isNaN(t) || t >= since; });
  const lines = recent.filter((l) => l.level === "warn" || l.level === "error");
  return { source: r.source || "", note: r.note || "", read: all.length, hasMoreOlder: !!r.hasMoreOlder, days: LOG_DAYS, lines: lines.slice(0, 100) };
}

async function readIncidents(get, cfg, pid) {
  const base = `/admin/api/projects/${cfg.project}`;
  const r = await get(`${base}/incidents`, { q: pid, range: "7d" });
  const groups = (r.groups || []).slice().sort((a, b) => (b.lastSeenMs || 0) - (a.lastSeenMs || 0));
  const take = groups.slice(0, INCIDENT_GROUPS);
  const details = await Promise.all(take.map((g) => get(`${base}/incidents/groups/${encodeURIComponent(g.fingerprint)}`, {})
    .then((d) => d.incidents || []).catch(() => [])));
  const items = [];
  for (const list of details) {
    for (const i of list) {
      if (i.playerId !== pid) continue;
      items.push({
        incidentId: i.incidentId, kind: i.kind, title: i.title, scene: i.scene, appVersion: i.appVersion, platform: i.platform,
        deviceModel: i.deviceModel, osVersion: i.osVersion, at: i.occurredAtMs,
      });
    }
  }
  items.sort((a, b) => (b.at || 0) - (a.at || 0));
  return { range: "7d", groupsMatched: groups.length, groupsRead: take.length, items: items.slice(0, 30) };
}

async function readEdges(call, pid) {
  const all = [];
  let more = false;
  for (let page = 0; page < MAX_FRIEND_PAGES; page++) {
    const r = await queryDocs(call, "social_edges", { a: pid }, { skip: all.length });
    all.push(...r.docs);
    more = r.hasMore;
    if (!r.hasMore || !r.docs.length) break;
  }
  return { edges: all.map((e) => ({ pid: e.b, st: e.st, at: dateMs(e.at) })), more };
}

async function friendCards(call, ids) {
  const out = {};
  for (let i = 0; i < ids.length; i += QUERY_LIMIT) {
    const chunk = ids.slice(i, i + QUERY_LIMIT);
    const r = await queryDocs(call, "players", { _id: { $in: chunk } }, { limit: QUERY_LIMIT });
    for (const d of r.docs) {
      out[d._id] = { name: d.displayName || "", tag: d.data && d.data.frTag != null ? String(d.data.frTag) : "", lastSeenAt: dateMs(d.lastSeenAt) };
    }
  }
  return out;
}

// Which GameSpark to read: the DEV config itself, or the optional read-only LIVE config at cfg.live.
function pickStage(body, cfg) {
  const st = body.stage == null ? "dev" : body.stage;
  if (st !== "dev" && st !== "live") return { fail: fail(400, "INVALID", `stage "${st}" không hợp lệ (dev hoặc live)`) };
  const use = st === "live" ? cfg.live : cfg;
  if (!use) return { fail: fail(503, "NO_LIVE", "hàm chưa được cấp khoá LIVE chỉ đọc (GS_LIVE_*)") };
  return { st, use };
}

async function lookupPlayer(body, cfg, fetchImpl) {
  const pick = pickStage(body, cfg);
  if (pick.fail) return pick.fail;
  const { st, use } = pick;
  const isLive = st === "live";
  const call = makeClient(use, fetchImpl);
  const get = makeGetClient(use, fetchImpl);

  const res = await resolvePlayer(call, body.q, isLive);
  if (res.fail) return res.fail;
  if (res.candidates) return { status: 200, json: { ok: true, stage: st, candidates: res.candidates, more: res.more } };
  const pid = res.pid;

  const [pl, save, wal, itm, iap, mail, tagRev, edges, logs, inc] = await Promise.all([
    section(() => queryDocs(call, "players", { _id: pid }, { limit: 1 })),
    section(() => queryDocs(call, "cd_save", { _id: pid }, { limit: 1 })),
    section(() => queryDocs(call, "econ_wallets", { playerId: pid })),
    section(() => queryDocs(call, "econ_items", { playerId: pid })),
    section(() => queryDocs(call, "iap_purchases", { playerId: pid }, { sort: { purchasedAt: -1 }, limit: 10 })),
    // LIVE read key only lets cd_mail be read by playerId/_id, while mail docs carry pid: no mail on LIVE.
    isLive ? Promise.resolve({ ok: false, err: { code: "LIVE_READ_MODEL", message: "LIVE không cho khoá chỉ đọc tra thư theo người chơi" } })
      : section(() => queryDocs(call, "cd_mail", { pid }, { sort: { _createdAt: -1 }, limit: 10 })),
    section(() => queryDocs(call, "cd_fr_tag", { _id: "p:" + pid }, { limit: 1 })),
    isLive ? Promise.resolve({ ok: false, err: { code: "LIVE_READ_MODEL", message: "LIVE không mở bảng bạn bè cho khoá chỉ đọc (client 0.3.114 cũng chưa có bạn bè)" } })
      : section(() => readEdges(call, pid)),
    section(() => readLogs(get, pid, isLive)),
    section(() => readIncidents(get, use, pid)),
  ]);

  const p = pl.ok ? pl.v.docs[0] : null;
  const s = save.ok ? save.v.docs[0] : null;
  if (pl.ok && !p && !(save.ok && s)) {
    return fail(404, "NOT_FOUND", `không có người chơi ${pid} trên ${isLive ? "LIVE" : "DEV"}`);
  }
  const errors = {};
  const note = (name, sec) => { if (!sec.ok) errors[name] = sec.err; };
  note("player", pl); note("save", save); note("wallets", wal); note("items", itm); note("purchases", iap);
  note("mail", mail); note("friends", edges); note("logs", logs); note("incidents", inc);

  let tag = res.tag || (p && p.data && p.data.frTag != null ? String(p.data.frTag) : "") || (tagRev.ok && tagRev.v.docs[0] ? String(tagRev.v.docs[0].t || "") : "");
  if (tag === "0") tag = "";

  let friends = null;
  if (edges.ok) {
    const byState = (x) => edges.v.edges.filter((e) => e.st === x);
    const fr = byState("friend");
    let cards = {};
    if (fr.length) {
      const c = await section(() => friendCards(call, fr.map((x) => x.pid)));
      if (c.ok) cards = c.v; else errors.friendNames = c.err;
    }
    friends = {
      list: fr.map((x) => ({ playerId: x.pid, since: x.at, name: (cards[x.pid] || {}).name || "", tag: (cards[x.pid] || {}).tag || "", lastSeenAt: (cards[x.pid] || {}).lastSeenAt || null })),
      outgoing: byState("out").length, incoming: byState("in").length,
      blocked: byState("blocked").length, blockedBy: byState("blockedBy").length,
      more: edges.v.more,
    };
  }

  const player = p ? (({ links, ...rest }) => ({
    ...rest,
    createdAt: dateMs(rest.createdAt), lastSeenAt: dateMs(rest.lastSeenAt),
    // The device hash in links[] is a credential-grade identifier: drop it, keep kind and time.
    links: (links || []).map((l) => ({ kind: l.kind, linkedAt: dateMs(l.linkedAt) })),
  }))(p) : null;

  return {
    status: 200,
    json: {
      ok: true, stage: st, project: use.project, playerId: pid, tag, via: res.via,
      player, save: s || null,
      wallets: wal.ok ? wal.v.docs.map((d) => ({ code: d.code, balance: d.balance, reserved: d.reserved, updatedAt: dateMs(d.updatedAt) })) : null,
      items: itm.ok ? itm.v.docs.map((d) => ({ item: d.item, qty: d.qty, updatedAt: dateMs(d.updatedAt) })) : null,
      purchases: iap.ok ? iap.v.docs.map((d) => ({ id: d._id, store: d.store, productId: d.productId, packCode: d.packCode, state: d.state, environment: d.environment, purchasedAt: dateMs(d.purchasedAt) })) : null,
      mail: mail.ok ? mail.v.docs : null,
      friends,
      logs: logs.ok ? logs.v : null,
      incidents: inc.ok ? inc.v : null,
      errors,
    },
  };
}

// Phần nặng, chỉ chạy khi designer bấm: export của nền tảng (GET) cho quốc gia, nền tảng, bản app, sổ cái gần đây.
async function lookupExtra(body, cfg, fetchImpl) {
  const pick = pickStage(body, cfg);
  if (pick.fail) return pick.fail;
  const { st, use } = pick;
  if (typeof body.playerId !== "string" || !PID_RE.test(body.playerId)) return fail(400, "INVALID", "playerId không hợp lệ");
  const get = makeGetClient(use, fetchImpl);
  const r = await get(`/admin/api/projects/${use.project}/players/${encodeURIComponent(body.playerId)}/export`, {});
  const rows = plain(r.rows || []);
  const by = (src) => rows.filter((x) => x.source === src).map((x) => x.document);
  const logins = by("ch:logins").sort((a, b) => String(b.time).localeCompare(String(a.time)));
  const prof = by("ch:players")[0] || null;
  const ledger = by("econ_ledger").sort((a, b) => (dateMs(b.at) || 0) - (dateMs(a.at) || 0)).slice(0, 15);
  return {
    status: 200,
    json: {
      ok: true, stage: st, playerId: body.playerId, done: r.done !== false, rows: rows.length,
      logins: logins.slice(0, 10).map((x) => ({ time: x.time, kind: x.kind, plat: x.plat, app: x.app, sdk: x.sdk, country: x.country, region: x.region, city: x.city, created: x.created })),
      profile: prof ? { country: prof.country, city: prof.city, created: prof.created, seen: prof.seen, minutes: prof.minutes, days: prof.days, devices: prof.devices, paidUsd: prof.paid_usd, purchases: prof.purchases, network: prof.network, banned: prof.banned, banUntil: prof.ban_until } : null,
      ledger: ledger.map((x) => ({ at: dateMs(x.at), kind: x.kind, code: x.code, delta: x.delta, balance: x.balance, reason: x.reason, event: x.event })),
    },
  };
}

// Runtime (cd_*) actions carry no table name.
const RUNTIME_ACTIONS = ["guard", "guard_save", "gate", "gate_save", "history", "event_targets", "upload_skin", "editor_request"];
// Chỉ đọc, có stage riêng (dev|live).
const PLAYER_ACTIONS = ["player", "player_extra"];

export async function handleAction(body, env, fetchImpl = fetch) {
  if (!isPlain(body)) return fail(400, "INVALID", "body không phải object JSON");
  if (PLAYER_ACTIONS.includes(body.action)) {
    try {
      return body.action === "player" ? await lookupPlayer(body, env, fetchImpl) : await lookupExtra(body, env, fetchImpl);
    } catch (e) {
      if (e instanceof UpstreamError) {
        return fail(502, "GAMESPARK", `GameSpark lỗi ${e.code}: ${e.message}`, { upstream: { status: e.status, code: e.code, message: e.message } });
      }
      throw e;
    }
  }
  if (!["list", "get", "save", ...RUNTIME_ACTIONS].includes(body.action)) {
    return fail(400, "INVALID", `action "${body.action}" không hợp lệ`);
  }
  if (!RUNTIME_ACTIONS.includes(body.action) && body.action !== "list" && !KNOWN.includes(body.table)) {
    return fail(400, "INVALID", `bảng "${body.table}" không nằm trong danh sách`);
  }
  if (body.action === "upload_skin") return await uploadSkin(body, env, fetchImpl);
  const call = makeClient(env, fetchImpl);
  try {
    if (body.action === "history") return await readHistory(call, body);
    // Client keys (the apiKey/apiSecret every game build carries, never a server key) for the page to log in as a player on an
    // environment this proxy holds no admin key for (LIVE), and call LIVE_CONFIG_* there.
    if (body.action === "event_targets") return { status: 200, json: { ok: true, targets: env.eventTargets || {} } };
    if (body.action === "editor_request") return await editorRequest(call, body, env);
    if (body.action === "guard") return { status: 200, json: { ok: true, ...(await readGuard(call)) } };
    if (body.action === "guard_save") return await saveGuard(call, body.doc);
    if (body.action === "gate") return { status: 200, json: { ok: true, ...(await readGate(call)) } };
    if (body.action === "gate_save") return await saveGate(call, body.doc);
    if (body.action === "list") {
      const liveDocs = await readLiveAll(call);
      const rows = await Promise.all(KNOWN.map((t) => readTable(call, t, liveDocs)));
      const tables = {};
      KNOWN.forEach((t, i) => {
        tables[t] = rows[i];
      });
      return { status: 200, json: { ok: true, project: env.project, env: "dev", tables } };
    }
    if (body.action === "get") {
      const t = await readTable(call, body.table);
      return { status: 200, json: { ok: true, table: body.table, ...t } };
    }
    return await doSave(call, body, env);
  } catch (e) {
    if (e instanceof UpstreamError) {
      return fail(502, "GAMESPARK", `GameSpark lỗi ${e.code}: ${e.message}`,
        { upstream: { status: e.status, code: e.code, message: e.message } });
    }
    throw e;
  }
}
