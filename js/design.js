/*
 * Trang sửa thông số game REPO 2D. Mô hình: mỗi bảng có { remote, draft }.
 * Số liệu gốc (baseline) = remote.docs nếu bảng đã có trên GameSpark, nếu không thì
 * DESIGN_DEFAULTS. Designer chỉ sửa GIÁ TRỊ; hình dạng và kiểu lấy từ baseline.
 */
(function () {
  "use strict";

  var OUT_RUN = ["wallet_start", "crew", "tactics", "upgrade", "upgrade_v2", "weapon_upgrade", "passives", "gacha_banners", "gacha_rules",
    "shop_packs", "shop_rules", "starter_packs", "shop_exchange", "loadout", "quests", "skins", "maps", "run_reward", "rank_rewards", "endless_seasons", "coop_rules", "modes"];
  var IN_RUN = ["stage_houses", "stage_theme_houses", "stage_rules", "extract_quota", "loot_cap", "loot_sizes", "loot_materials",
    "loot_items", "safes_chests", "station_upgrades", "station_gear", "station_healthpacks", "station_vehicles",
    "station_rules", "gacha_wheel", "foes", "run_timers", "endless_rules", "decor_lights", "pvp_maps"];
  // Tabs with no md_ table of their own: label `view: { table, fields }` edits those fields of that table (saved with it),
  // and the table's own tab hides them.
  // starter_packs (gói tân thủ + ngọc miễn phí, trường của shop_rules) nằm trong OUT_RUN cạnh shop_rules; feedback_link ở nhóm "Liên kết".
  var VIEWS = ["feedback_link", "starter_packs"];
  var LINKS = ["feedback_link"];
  var MAIL = "mail_campaigns";
  var GROUPS = [["Liên kết", LINKS], ["Thư", [MAIL]], ["Ngoài ca", OUT_RUN], ["Trong ca", IN_RUN]];
  var ALL = OUT_RUN.concat(IN_RUN, LINKS, [MAIL]);
  // Not an md_ table: runtime collection cd_cost_guard with its own pane and its own save button.
  var GUARD = "cost_guard";
  var MODES = "modes";
  // md_modes fields drawn in the rows under coop / pvp, never as grid columns or "Chi tiết".
  var MODES_SIDE = ["localOpen", "fakeOnline", "fake", "score", "bots", "arena"];
  var GUARD_SERVICES = ["relay", "vivox"];
  // Main fields first, unit prices after (collapsed). Order is the form order; the proxy keeps the same list.
  var GUARD_FIELDS = {
    relay: { main: ["capUsd"], price: ["perGiB", "freeGiBPerCcu", "freeGiBCap", "perCcu", "freeCcu", "overheadBytes", "bytesFactor"] },
    vivox: { main: ["capUsd", "reserve"], price: ["freePcu", "stepPcu", "perStep"] }
  };
  // Shown when a service has no doc yet; saving creates it. Same numbers as the seed in gamespark-config/runtime/cost_guard.json.
  var GUARD_SEED = {
    relay: { capUsd: 50, forceClosed: false, perGiB: 0.16, freeGiBPerCcu: 3, freeGiBCap: 150, perCcu: 0.16, freeCcu: 50, overheadBytes: 80, bytesFactor: 1 },
    vivox: { capUsd: 0, forceClosed: false, reserve: 250, freePcu: 5000, stepPcu: 5000, perStep: 2000 }
  };
  var STALE_MS = 5 * 60 * 1000;
  // Not an md_ table either: runtime collection cd_client_gate (maintenance + minimum build), saved through gate_save.
  var GATE = "client_gate";
  // Edit history (cd_live_config_log): every save from this page or LIVE_CONFIG_SET, newest first.
  var HISTORY = "history";
  // Global chat moderation (cloudcode GCHAT_MOD): ban / unban / hide, as a logged-in player on the editor list, on DEV and LIVE alike.
  var CHAT = "chat_mod";
  var OPS = [GUARD, GATE, CHAT, HISTORY];
  // Tables tuned online (cd_live_config): same list as cloudcode lib/liveconfig.js and gs-design core.js LIVE_WHOLE / LIVE_GROUPS.
  // On LIVE the page edits only these, through LIVE_CONFIG_* events as a logged-in player; the rest change with a release snapshot.
  var LIVE_TABLES = ["quests", "run_reward", "modes", "coop_rules", "endless_rules", "endless_seasons", "gacha_banners", "rank_rewards",
    "shop_exchange", "wallet_start", "maps", "skins", "mail_campaigns", "notify", "run_plan", "stage_rules"];
  // Copied DEV -> STAGING / LIVE by the deploy dialog: WHOLE tables row by row, stage_rules group by group (its other keys are md_,
  // changed only by a release snapshot; LIVE_CONFIG_SET refuses them). Same group list as gs-design core.js LIVE_GROUPS.
  var DEPLOY_TABLES = LIVE_TABLES;
  // Sửa được khi chọn STAGING / LIVE nhưng KHÔNG chép hàng loạt từ DEV: hai bảng nâng cấp, server tự có số gốc (cloudcode lib/upgradeseed.js).
  var LIVE_SHOWN = LIVE_TABLES.concat(["upgrade_v2", "weapon_upgrade"]);
  var DEPLOY_GROUPS = { stage_rules: ["audio", "voice", "tts", "camera", "bot", "coop", "features"] };
  // Rows the "chọn tất cả" box leaves unticked: DEV test rows (mail test_campaign…).
  function deployTestRow(id) { return /test/i.test(String(id == null ? "" : id)); }
  var ENV_KEY = "hub.design.env";
  var GATE_PLATFORMS = ["webgl", "android", "ios"];
  var GATE_STORES = ["android", "ios"];
  var GATE_MSG_MAX = 300;
  var NET_IDS = ["eos", "utp"]; // same ids as NET_IDS in supabase/functions/gs-design/core.js
  var GATE_BUILD_MAX = 1e9;
  // Written by the WebGL client build next to the player ({ "build": <int> }); absent until that build exists.
  var HUB_VERSION_URL = "games/repo2d-unity/version.json";

  var LABELS = window.DESIGN_LABELS || {};
  var DEFAULTS = (window.DESIGN_DEFAULTS && window.DESIGN_DEFAULTS.tables) || {};
  var QS = new URLSearchParams(location.search);
  var ENV = (function () {
    var q = QS.get("env");
    if (q === "live" || q === "staging" || q === "dev") return q;
    try { var v = localStorage.getItem(ENV_KEY); return v === "live" || v === "staging" ? v : "dev"; } catch (e) { return "dev"; }
  })();
  // STAGING = stage staging của chính dự án LIVE: snapshot mới (s-N) chờ store duyệt, chỉ bản iOS/Android từ minClient được LIVE
  // chuyển sang (bootstrap đọc X-GS-App + X-GS-Platform). Trình duyệt không gửi hai header ấy nên LIVE luôn giữ trang ở stage live:
  // muốn sửa staging thì gọi thẳng endpoint staging, đăng nhập ở đó như một người chơi riêng (danh sách designer của staging riêng).
  var ON_LIVE = ENV === "live" || ENV === "staging";
  var ENV_NAME = ENV === "staging" ? "STAGING" : ENV === "live" ? "LIVE" : "DEV";
  var ENV_LABEL = ON_LIVE ? ENV_NAME : "DEV";
  var STAGING_BASE = QS.get("stagingBase") || "https://gamespark-staging.hlo.vn";
  var POLL_MS = Number(QS.get("poll")) || (ON_LIVE ? 60000 : 15000);
  var MAX_INLINE_COLS = 6;
  var SEP = "|";

  // ---------- pure helpers ----------

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function isObj(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }
  function isScalar(v) { return v === null || typeof v !== "object"; }
  function isNum(k) { return /^\d+$/.test(k); }
  function trimNum(x) { return String(+Number(x).toPrecision(12)); }

  function flatten(v, prefix, out) {
    if (isScalar(v) || (Array.isArray(v) && !v.length) || (isObj(v) && !Object.keys(v).length)) {
      out[prefix.join(SEP)] = { path: prefix, v: v };
    } else {
      Object.keys(v).forEach(function (k) { flatten(v[k], prefix.concat(k), out); });
    }
    return out;
  }

  function sameLeaf(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  // [{_id, path:[...keys], before, after}] — one entry per differing leaf value.
  function diffDocs(baseline, draft) {
    var base = {}, res = [], ids = [];
    baseline.forEach(function (d) { base[d._id] = d; });
    draft.forEach(function (d) { ids.push(d._id); });
    baseline.forEach(function (d) { if (ids.indexOf(d._id) < 0) ids.push(d._id); });
    var dmap = {};
    draft.forEach(function (d) { dmap[d._id] = d; });
    ids.forEach(function (id) {
      var a = base[id] ? flatten(base[id], [], {}) : {};
      var b = dmap[id] ? flatten(dmap[id], [], {}) : {};
      Object.keys(a).concat(Object.keys(b).filter(function (k) { return !(k in a); })).forEach(function (k) {
        var x = a[k], y = b[k];
        if (x && y && sameLeaf(x.v, y.v)) return;
        res.push({ _id: id, path: (x || y).path, before: x ? x.v : undefined, after: y ? y.v : undefined });
      });
    });
    return res;
  }

  function getAt(o, path) { return path.reduce(function (c, k) { return c == null ? c : c[k]; }, o); }
  function setAt(o, path, v) {
    var c = o;
    path.slice(0, -1).forEach(function (k) { if (c[k] == null) c[k] = {}; c = c[k]; });
    c[path[path.length - 1]] = v;
  }
  // Also drops objects the removal leaves empty, so the diff shows one removed value instead of a new "{}".
  function unsetAt(o, path) {
    for (var i = path.length; i > 1; i--) {
      var parent = getAt(o, path.slice(0, i - 1));
      if (!isObj(parent)) return;
      delete parent[path[i - 1]];
      if (Object.keys(parent).length) return;
    }
    if (path.length === 1) delete o[path[0]];
  }

  // Label lookup: exact path first, then with array indexes replaced by "*".
  function rawLabel(table, path) {
    var f = (LABELS[table] || {}).fields || {};
    var exact = path.join(".");
    if (f[exact]) return f[exact];
    // vfx.<part>.*: part names are free text, so the second segment of a vfx path is a wildcard too.
    return f[path.map(function (p, i) { return isNum(p) || (i === 1 && path[0] === "vfx") ? "*" : p; }).join(".")] || null;
  }

  // Display name of id from another table's rows (live rows when the table is on GameSpark, else the game's defaults).
  function nameFrom(nf, id) {
    var t = S.tables[nf.table];
    var src = (t && t.remote && t.remote.exists ? t.remote.docs : DEFAULTS[nf.table]) || [];
    var hit = src.filter(function (d) { return d._id === id; })[0];
    return hit && hit[nf.field] ? hit[nf.field] : null;
  }

  function fieldMeta(table, path) {
    var last = path[path.length - 1];
    var m = rawLabel(table, path);
    if (m) return Object.assign({ label: m.label || last }, m);
    // Key of an id-keyed map (gacha_banners.weights.<crewId>): the parent's keyNames names the key, "<parent>.*" gives
    // the rest (min, int, help); without a name the key itself is the label.
    var mapOf = path.length > 1 && !isNum(last) ? rawLabel(table, path.slice(0, -1)) : null;
    if (mapOf && mapOf.keyNames) {
      var each = rawLabel(table, path.slice(0, -1).concat("*")) || {};
      var nm = nameFrom(mapOf.keyNames, last);
      return Object.assign({}, each, { label: nm ? nm + " (" + last + ")" : last });
    }
    if (isNum(last) && path.length > 1) {
      var parent = rawLabel(table, path.slice(0, -1));
      var i = Number(last);
      var pk = path[path.length - 2];
      var base = parent ? Object.assign({}, parent) : {};
      delete base.items; delete base.help;
      base.label = parent && parent.items && parent.items[i] ? parent.items[i]
        : (parent && parent.label ? parent.label : (isNum(pk) ? "Mục" : pk)) + " " + (i + 1);
      return base;
    }
    return { label: last };
  }

  // choicesBy picks the choice list by row id (quest metrics differ per scope).
  function rowMeta(table, docId, path) {
    var m = fieldMeta(table, path);
    return m.choicesBy ? Object.assign({}, m, { choices: m.choicesBy[docId] || [] }) : m;
  }

  function numText(n, meta) { return meta.pct ? trimNum(n * 100) + "%" : trimNum(n); }

  function fmtVal(v, meta) {
    meta = meta || {};
    if (meta.choicesFrom && !meta.choices) meta = Object.assign({}, meta, { choices: choicesFor(meta.choicesFrom) });
    if (v === undefined) return "(không có)";
    if (v === null) return "—";
    if (typeof v === "boolean") return v ? "Bật" : "Tắt";
    if (typeof v === "number" && meta.vnTime) return vnText(v);
    if (typeof v === "number") return numText(v, meta) + (meta.unit && !meta.pct ? " " + meta.unit : "");
    if (typeof v === "string") {
      var ch = (meta.choices || []).filter(function (c) { return c.v === v; })[0];
      return ch ? ch.label : (v === "" ? "(trống)" : v);
    }
    return JSON.stringify(v);
  }

  function parseInput(text, meta) {
    var raw = String(text).trim();
    if (!raw) return { err: "Hãy nhập một số." };
    if (meta.int && /^[1-9]\d{0,2}(\.\d{3})+$/.test(raw)) {
      return { err: "Không gõ dấu chấm ngăn cách hàng nghìn (gõ 12000, không gõ 12.000)." };
    }
    var s = raw.replace(",", ".");
    if (!/^-?\d+(\.\d+)?$/.test(s)) return { err: "Chỉ nhập số." };
    var n = Number(s);
    if (meta.int && !Number.isInteger(n)) return { err: "Chỉ nhận số nguyên, không có phần thập phân." };
    if (meta.cents && !/^-?\d+(\.\d{1,2})?$/.test(s)) return { err: "Tối đa hai số lẻ (cent), ví dụ 4.99." };
    var v = meta.pct ? +(n / 100).toPrecision(12) : n;
    if (meta.min != null && v < meta.min) return { err: "Không được nhỏ hơn " + numText(meta.min, meta) + "." };
    if (meta.max != null && v > meta.max) return { err: "Không được lớn hơn " + numText(meta.max, meta) + "." };
    return { v: v };
  }

  // ---------- model ----------

  var S = { tables: {}, unserved: {}, current: null, loaded: false, conflict: {}, errors: {}, search: {}, open: {}, banner: null,
    guard: { loaded: false, rows: [], meters: {}, month: "", edited: false },
    // hubBuild: undefined = not read yet, null = no version.json (check skipped), else the hub WebGL build.
    gate: { loaded: false, doc: null, exists: false, dirty: { maint: false, build: false, net: false }, hubBuild: undefined },
    chat: { data: null, error: null, notReady: false, busy: false, q: "", me: null } };
  var session = window.HubSession ? window.HubSession.get() : null;
  var S_ME = null;

  function tableTitle(n) { return (LABELS[n] || {}).title || n; }
  function tableOf(n) { var v = (LABELS[n] || {}).view; return v ? v.table : n; }
  // Settings-form fields of tab n: a view shows only its own; a table hides the ones a view took.
  function formFields(n, doc) {
    var v = (LABELS[n] || {}).view;
    if (v) return v.fields.filter(function (k) { return k in doc; });
    var taken = [];
    VIEWS.forEach(function (w) { var x = (LABELS[w] || {}).view; if (x && x.table === n) taken = taken.concat(x.fields); });
    return Object.keys(doc).filter(function (k) { return k !== "_id" && taken.indexOf(k) < 0; });
  }
  function baseline(n) {
    var t = S.tables[n];
    return t && t.remote && t.remote.exists ? t.remote.docs : (DEFAULTS[n] || []);
  }
  // A field the game gained after this table was pasted on GameSpark shows with its default value, so it can be set.
  // Label fields with `def` (a key or dotted path inside the "default" doc, e.g. padEvery or camera.nearR) that the live doc does not hold yet:
  // shown with that default so designers can set them. Until edited they are stripped again on save (stripDefs) so the game's own default stays in force.
  function defPaths(n) {
    var f = (LABELS[n] || {}).fields || {}, out = [];
    Object.keys(f).forEach(function (k) { if (f[k].def !== undefined && k.indexOf("*") < 0) out.push(k); });
    return out;
  }
  function getPath(o, path) { for (var i = 0; i < path.length && o && typeof o === "object"; i++) o = o[path[i]]; return o; }
  function fillDefs(n, remote) {
    var paths = defPaths(n);
    if (!paths.length || !remote || !remote.exists) return remote;
    var docs = remote.docs.map(function (d) {
      if (d._id !== "default") return d;
      var out = clone(d);
      paths.forEach(function (k) {
        var parts = k.split("."), o = out;
        for (var i = 0; i < parts.length - 1; i++) { if (!o[parts[i]] || typeof o[parts[i]] !== "object") o[parts[i]] = {}; o = o[parts[i]]; }
        if (o[parts[parts.length - 1]] === undefined) o[parts[parts.length - 1]] = LABELS[n].fields[k].def;
      });
      return out;
    });
    return Object.assign({}, remote, { docs: docs });
  }
  // Draft docs for saving: a def field that is absent on the server and still equals its default is left out.
  function stripDefs(n, draft, raw) {
    var paths = defPaths(n);
    if (!paths.length || !raw || !raw.exists) return draft;
    var out = clone(draft);
    out.forEach(function (d) {
      if (d._id !== "default") return;
      var was = raw.docs.filter(function (r) { return r._id === "default"; })[0] || {};
      paths.forEach(function (k) {
        var parts = k.split("."), o = d;
        for (var i = 0; i < parts.length - 1 && o; i++) o = o[parts[i]];
        var last = parts[parts.length - 1];
        if (o && o[last] === LABELS[n].fields[k].def && getPath(was, parts) === undefined) delete o[last];
      });
    });
    return out;
  }
  function withNewFields(n, remote) {
    remote = fillDefs(n, remote);
    if (!(LABELS[n] || {}).fillMissing || !remote || !remote.exists) return remote;
    var seed = {};
    (DEFAULTS[n] || []).forEach(function (d) { seed[d._id] = d; });
    var docs = remote.docs.map(function (d) {
      var s = seed[d._id];
      if (!s) return d;
      var out = Object.assign({}, d);
      Object.keys(s).forEach(function (k) { if (out[k] === undefined) out[k] = clone(s[k]); });
      return out;
    });
    return Object.assign({}, remote, { docs: docs });
  }
  function setRemote(n, remote) {
    var raw = remote;
    remote = withNewFields(n, remote);
    S.tables[n] = { raw: raw, remote: remote, draft: clone(remote && remote.exists ? remote.docs : (DEFAULTS[n] || [])) };
    S.conflict[n] = null;
    S.errors[n] = {};
  }
  function changes(n) { var t = S.tables[n]; return t && t.remote ? diffDocs(baseline(n), t.draft) : []; }
  function errCount(n) { return Object.keys(S.errors[n] || {}).length; }
  function dirty(n) { return changes(n).length > 0 || errCount(n) > 0; }
  function anyDirty() { return ALL.some(function (n) { n = tableOf(n); return S.tables[n] && S.tables[n].remote && dirty(n); }); }
  function isMissing(n) { var t = S.tables[n]; return !!(t && t.remote && !t.remote.exists); }
  function isSettings(docs) { return docs.length === 1 && docs[0]._id === "default"; }

  // ---------- API ----------

  var API = QS.get("api") || (((window.SUPABASE_CONFIG || {}).url || "").replace(/\/+$/, "") + "/functions/v1/gs-design");

  function refreshSession() {
    var s = window.HubSession && window.HubSession.get();
    if (!window.HubAuth || !s || s.kind !== "member") return Promise.resolve(false);
    return window.HubAuth.refresh(s).then(function (r) {
      if (r && r.ok) { window.HubSession.set(r.session); session = r.session; return true; }
      return false;
    });
  }

  function call(body) {
    if (ON_LIVE && ["list", "get", "save", "history"].indexOf(body.action) >= 0) return liveCall(body);
    return callHub(body);
  }

  // ---------- LIVE: as a player, through LIVE_CONFIG_* ----------

  // One player per stage: LIVE and its staging stage hold different players, so each keeps its own device in localStorage.
  var DEFAULT_STAGE = ENV === "staging" ? "staging" : "live";
  var livePlayers = {};
  function stageName(stage) { return stage === "staging" ? "STAGING" : "LIVE"; }
  function player(stage) {
    stage = stage || DEFAULT_STAGE;
    if (livePlayers[stage]) return livePlayers[stage];
    var pr = livePlayers[stage] = callHub({ action: "event_targets" }).then(function (j) {
      var t = j.targets && j.targets.live;
      if (!t) {
        var e = new Error("gs-design chưa có khoá client của LIVE (GS_LIVE_CLIENT_KEY / GS_LIVE_CLIENT_SECRET).");
        e.code = "NO_LIVE_TARGET"; e.status = 0; throw e;
      }
      var store;
      try { store = window.localStorage; } catch (er) { store = { getItem: function () { return null; }, setItem: function () {} }; }
      var base = stage === "staging" && !t.testOnDev ? STAGING_BASE : t.base;
      var p = window.GsPlayer.create({ base: base, project: t.project, apiKey: t.apiKey, apiSecret: t.apiSecret, scope: t.testOnDev ? "live-on-dev" + (stage === "staging" ? "-staging" : "") : stage }, store);
      p.testOnDev = !!t.testOnDev;
      return p;
    });
    pr.catch(function () { delete livePlayers[stage]; });
    return pr;
  }

  function liveError(r, stage) {
    // Before a snapshot the events are missing, but the login worked: still show who this browser is, so its playerId can go on the list.
    if (r && r.error && r.error.code === "UNKNOWN_TYPE" && livePlayers[DEFAULT_STAGE]) livePlayers[DEFAULT_STAGE].then(function (p) { if (!S_ME && p.playerId) { S_ME = { playerId: p.playerId, allowed: false, label: "", noEvent: true }; renderEnvInfo(); registerEditor(DEFAULT_STAGE, p.playerId); } }, function () {});
    var er = (r && r.error) || {};
    var e = new Error(er.message || "LIVE lỗi");
    e.code = er.code || "LIVE"; e.status = 0; e.body = r;
    if (e.code === "UNKNOWN_TYPE") { e.code = "LIVE_NOT_READY"; e.message = stageName(stage || DEFAULT_STAGE) + " chưa có bản cloudcode hỗ trợ, cần snapshot."; }
    return e;
  }

  function ev(type, body, stage) {
    return player(stage).then(function (p) {
      return p.ev(type, body).then(function (r) {
        if (r && r.error && r.error.code === "LIVE_EDIT_DENIED") registerEditor(stage, p.playerId);
        if (!r || r.ok === false) throw liveError(r, stage);
        return r;
      });
    });
  }

  // Not on the designer list of LIVE / STAGING: gs-design (hub designer login checked there) writes this page's player into DEV
  // md_live_editors, and the next snapshot DEV → staging / LIVE carries it over. Once per stage per page load.
  var registered = {};
  function registerEditor(stage, playerId) {
    stage = stage || DEFAULT_STAGE;
    // "dev": the chat pane's DEV player; gs-design writes DEV md_live_editors, read by DEV at once (after its cache minute).
    if (!playerId || registered[stage]) return;
    registered[stage] = { pending: true };
    callHub({ action: "editor_request", playerId: playerId, stage: stage }).then(function (j) {
      registered[stage] = { ok: true, label: j.label };
    }, function (e) {
      registered[stage] = { error: errText(e) };
    }).then(function () { if (stage === DEFAULT_STAGE) renderEnvInfo(); });
  }

  // source "md": the table has no cd_live_config doc yet and runs the release numbers (md_); the first save creates the doc from them.
  // Bảng nâng cấp (nhãn takesOver) không có bản md_: chưa có doc thì server trả danh sách trống, trang phải hiện số gốc chứ không phải trang trắng.
  function liveRemote(n, t) {
    var docs = t.docs || [], none = t.source === "md" && !docs.length && !!(LABELS[n] || {}).takesOver;
    return { exists: !none, docs: docs, hash: String(t.rev || 0), source: none ? "" : t.source || "" };
  }

  function liveCall(body, stage) {
    if (body.action === "list") {
      return ev("LIVE_CONFIG_GET", { table: "*" }, stage).then(function (r) {
        if (!stage || stage === DEFAULT_STAGE) {
          S_ME = JSON.parse(r.meJson || "{}");
          renderEnvInfo();
          if (!S_ME.allowed) registerEditor(DEFAULT_STAGE, S_ME.playerId);
        }
        var all = JSON.parse(r.tableJson || "{}").tables || {}, out = {};
        Object.keys(all).forEach(function (n) { out[n] = liveRemote(n, all[n]); });
        return { ok: true, tables: out };
      });
    }
    if (body.action === "get") {
      return ev("LIVE_CONFIG_GET", { table: body.table }, stage).then(function (r) { return Object.assign({ ok: true }, liveRemote(body.table, JSON.parse(r.tableJson))); });
    }
    if (body.action === "history") {
      var q = { limit: body.limit || 50 };
      if (body.table) q.table = body.table;
      if (body.who) q.playerId = body.who;
      if (body.cursor) q.cursor = body.cursor;
      return ev("LIVE_CONFIG_HISTORY", q, stage).then(function (r) { return { ok: true, rows: JSON.parse(r.rowsJson || "[]"), next: r.next || null }; });
    }
    // save
    return ev("LIVE_CONFIG_SET", { table: body.table, docsJson: JSON.stringify(body.docs), baseRev: Number(body.baseHash) || 0, dryRun: body.dryRun !== false }, stage)
      .then(function (r) {
        var cells = JSON.parse(r.changesJson || "[]");
        return { ok: true, applied: !!r.applied, cells: cells, counts: { insert: 0, update: cells.length, delete: 0, unchanged: 0 } };
      }, function (e) {
        if (e.code !== "LIVE_EDIT_CONFLICT") throw e;
        return liveCall({ action: "get", table: body.table }, stage).then(function (cur) { e.code = "CONFLICT"; e.body = { current: cur }; throw e; });
      });
  }

  function renderEnvInfo() {
    var box = $("dz-envinfo");
    if (!box) return;
    box.textContent = "";
    if (!ON_LIVE) { box.appendChild(h("span", { text: "Đang sửa DEV qua hub (khoá quản trị DEV)." })); return; }
    var me = S_ME || {};
    box.appendChild(h("span", { text: ENV_NAME + " · đăng nhập người chơi " }));
    box.appendChild(h("code", { id: "dz-live-player", text: me.playerId || "…" }));
    if (me.playerId) {
      box.appendChild(h("button", { class: "btn btn--sm btn--ghost", type: "button", text: "Chép", onclick: function () {
        try { navigator.clipboard.writeText(me.playerId); toast("Đã chép playerId"); } catch (e) { /* clipboard blocked */ }
      } }));
    }
    var reg = registered[DEFAULT_STAGE] || {};
    box.appendChild(h("span", { id: "dz-live-allowed", class: me.allowed ? "dz-chip dz-chip--live" : "dz-chip dz-chip--missing",
      text: me.allowed ? "Designer: " + (me.label || "có") :
        reg.ok ? "Đã đăng ký designer (" + reg.label + "), có quyền ghi " + ENV_NAME + " sau lần chụp snapshot tới" :
        reg.error ? "Chưa có trong danh sách designer " + ENV_NAME + ", đăng ký tự động lỗi: " + reg.error :
        reg.pending ? "Chưa có trong danh sách designer " + ENV_NAME + ": đang đăng ký…" :
        me.noEvent ? ENV_NAME + " chưa có bản cloudcode hỗ trợ, cần snapshot" :
        "Chưa có trong danh sách designer " + ENV_NAME }));
    player().then(function (p) { if (p.testOnDev) box.appendChild(h("span", { class: "dz-chip", text: "đang thử: LIVE trỏ vào DEV" })); }, function () {});
  }

  function callHub(body, retried) {
    var pre = (window.HubSession && window.HubSession.isExpired() && !retried) ? refreshSession() : Promise.resolve();
    return pre.then(function () {
      var s = window.HubSession && window.HubSession.get();
      var h = { "Content-Type": "application/json" };
      var c = window.SUPABASE_CONFIG || {};
      if (c.anonKey) h.apikey = c.anonKey;
      if (s && s.accessToken) h.Authorization = "Bearer " + s.accessToken;
      return fetch(API, { method: "POST", headers: h, body: JSON.stringify(body) }).then(function (res) {
        return res.json().catch(function () { return null; }).then(function (j) {
          if (res.status === 401 && !retried) {
            return refreshSession().then(function (ok) { return ok ? callHub(body, true) : fail(res, j); });
          }
          if (!res.ok || !j || j.ok === false) return fail(res, j);
          return j;
        });
      }, function () {
        var e = new Error("Không kết nối được tới máy chủ");
        e.code = "NETWORK"; e.status = 0;
        throw e;
      });
    });
  }

  function fail(res, j) {
    var er = (j && j.error) || {};
    var e = new Error(er.message || ("HTTP " + res.status));
    e.code = er.code || ("HTTP_" + res.status);
    e.status = res.status;
    e.body = j;
    throw e;
  }

  function errText(e) {
    var code = e.code || "LỖI";
    if (code === "LIVE_NOT_READY") return e.message;
    if (code === "NO_LIVE_TARGET") return e.message;
    if (code === "LIVE_EDIT_DENIED") return "Chưa có quyền ghi LIVE (LIVE_EDIT_DENIED): " + e.message;
    if (code === "LIVE_DOCS_INVALID") return "LIVE chặn dữ liệu sai hình (LIVE_DOCS_INVALID): " + e.message;
    if (code === "LIVE_EDIT_RATE") return "Lưu quá nhanh (LIVE_EDIT_RATE): " + e.message;
    if (code === "NETWORK") return "Không kết nối được tới máy chủ (NETWORK). Kiểm tra mạng rồi thử lại.";
    if (e.status === 401) return "Phiên đăng nhập hết hạn hoặc không hợp lệ (" + code + "). Hãy đăng nhập lại.";
    if (code === "NOT_DESIGNER") {
      return "Tài khoản" + (session && session.email ? " " + session.email : "") +
        " chưa nằm trong danh sách designer (NOT_DESIGNER). Nhờ admin thêm vào.";
    }
    if (e.status === 403) return "Không có quyền thực hiện (" + code + "): " + e.message;
    if (e.status === 502 || code === "GAMESPARK") return "GameSpark đang lỗi (" + code + "): " + e.message;
    if (e.status === 400) return "Dữ liệu không hợp lệ (" + code + "): " + e.message;
    return "Có lỗi (" + code + "): " + e.message;
  }

  // ---------- DOM helpers ----------

  function $(id) { return document.getElementById(id); }
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    });
    (function add(list) {
      list.forEach(function (c) {
        if (c == null || c === false) return;
        if (Array.isArray(c)) add(c);
        else el.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
      });
    })([].slice.call(arguments, 2));
    return el;
  }

  function toast(msg) {
    var t = h("div", { class: "dz-toast", text: msg });
    $("dz-toasts").appendChild(t);
    setTimeout(function () { t.classList.add("is-out"); setTimeout(function () { t.remove(); }, 300); }, 3200);
  }

  function showBanner(msg, retry) {
    var b = $("dz-banner");
    b.textContent = "";
    if (!msg) { b.hidden = true; return; }
    b.appendChild(h("span", { text: msg }));
    if (retry) b.appendChild(h("button", { class: "btn btn--sm", type: "button", text: "Thử lại", onclick: retry }));
    b.hidden = false;
  }

  // ---------- sidebar ----------

  var navRefs = {};

  function buildNav() {
    var nav = $("dz-nav"), sel = $("dz-select");
    nav.textContent = ""; sel.textContent = ""; navRefs = {};
    GROUPS.forEach(function (g) {
      var names = ON_LIVE ? g[1].filter(function (n) { return LIVE_SHOWN.indexOf(tableOf(n)) >= 0; }) : g[1];
      if (!names.length) return;
      nav.appendChild(h("h2", { class: "dz-nav__group", text: g[0] }));
      var og = h("optgroup", { label: g[0] });
      names.forEach(function (n) {
        var chip = h("span", { class: "dz-chip" });
        var dot = h("span", { class: "dz-dot", title: "Có thay đổi chưa lưu", hidden: true });
        var btn = h("button", { class: "dz-nav__item", type: "button", "data-table": n, onclick: function () { openTable(n); } },
          h("span", { class: "dz-nav__title", text: tableTitle(n) }), dot, chip);
        nav.appendChild(btn);
        var opt = h("option", { value: n });
        og.appendChild(opt);
        navRefs[n] = { btn: btn, chip: chip, dot: dot, opt: opt };
      });
      sel.appendChild(og);
    });
    nav.appendChild(h("h2", { class: "dz-nav__group", text: "Vận hành" }));
    var go = h("optgroup", { label: "Vận hành" });
    visibleOps().forEach(function (n) {
      var b = h("button", { class: "dz-nav__item", type: "button", "data-table": n, onclick: function () { openTable(n); } },
        h("span", { class: "dz-nav__title", text: tableTitle(n) }));
      nav.appendChild(b);
      var o = h("option", { value: n, text: tableTitle(n) });
      go.appendChild(o);
      navRefs[n] = { btn: b, opt: o };
    });
    sel.appendChild(go);
    sel.onchange = function () { openTable(sel.value); };
  }

  // Cost guard and client gate live on DEV's admin API only; LIVE shows the history pane.
  function visibleOps() { return ON_LIVE ? [CHAT, HISTORY] : OPS; }
  function visibleTables() { return ON_LIVE ? ALL.filter(function (n) { return LIVE_SHOWN.indexOf(tableOf(n)) >= 0; }) : ALL; }

  function updateNav() {
    visibleOps().forEach(function (n) { navRefs[n].btn.classList.toggle("is-active", S.current === n); });
    ALL.forEach(function (n) {
      var r = navRefs[n], t = S.tables[tableOf(n)];
      if (!r) return;
      var known = t && t.remote;
      var live = known && t.remote.exists;
      r.chip.textContent = S.unserved[tableOf(n)] ? "Server chưa có" : !known ? "Đang tải" : live ? "Trên GameSpark" : "Chưa dán · số gốc";
      r.chip.className = "dz-chip " + (live ? "dz-chip--live" : "dz-chip--missing");
      var d = known && dirty(tableOf(n));
      r.dot.hidden = !d;
      r.btn.classList.toggle("is-active", n === S.current);
      r.opt.textContent = (d ? "● " : "") + tableTitle(n) + (known && !live ? " (chưa dán)" : "");
    });
    $("dz-select").value = S.current || "";
  }

  // ---------- field controls ----------

  // A section may name rows its own way (rowLabels / rowTitle); otherwise the table's naming applies.
  function rowTitle(table, doc, sec) {
    var L = LABELS[table] || {};
    if (sec && (sec.rowLabels || sec.rowTitle)) L = sec;
    if (L.rowLabels && L.rowLabels[doc._id]) return L.rowLabels[doc._id];
    if (L.rowPattern) {
      var re = new RegExp(L.rowPattern.re);
      if (re.test(doc._id)) return doc._id.replace(re, L.rowPattern.text);
    }
    if (L.rowTitle && typeof doc[L.rowTitle] === "string" && doc[L.rowTitle]) return doc[L.rowTitle];
    return doc._id;
  }

  // Square cell of a horizontal strip: spec.cell is a fixed index or the field holding it.
  // null when the table declares none or the row lacks a key.
  function rowSprite(table, doc) {
    var spec = (LABELS[table] || {}).rowSprite;
    var idx = spec && (typeof spec.cell === "number" ? spec.cell : doc[spec.cell]);
    if (typeof idx !== "number") return null;
    var missing = false;
    var src = spec.src.replace(/\{(\w+)\}/g, function (_, k) {
      var v = spec.names && spec.names[k] ? spec.names[k][doc[k]] : doc[k];
      if (v === undefined || v === null) missing = true;
      return v;
    });
    if (missing) return null;
    var img = h("img", { src: src, alt: "", loading: "lazy", decoding: "async" });
    img.style.marginLeft = "calc(var(--dz-sprite) * " + -idx + ")";
    var box = h("span", { class: "dz-row__sprite" + (spec.smooth ? " dz-row__sprite--smooth" : ""), "data-sprite": src + "#" + idx }, img);
    img.addEventListener("error", function () { box.hidden = true; });
    return box;
  }

  // Split a list table into the sections its labels declare. A section may list `rows` (doc _ids) to show only those
  // docs; otherwise it shows every doc. Fields no section lists land in a final "Khác" section, and docs no section
  // shows land in a final "Dòng khác" section, so nothing is hidden. null = no sections declared.
  function sectionsOf(table, docs) {
    var L = LABELS[table] || {};
    if (!L.sections || !L.sections.length) return null;
    var listed = {}, extra = [], shown = {}, allRows = false;
    L.sections.forEach(function (s) {
      s.fields.forEach(function (k) { listed[k] = 1; });
      if (!s.rows) allRows = true;
      else s.rows.forEach(function (id) { shown[id] = 1; });
    });
    docs.forEach(function (d) {
      Object.keys(d).forEach(function (k) { if (k !== "_id" && !listed[k] && extra.indexOf(k) < 0) extra.push(k); });
    });
    var res = L.sections.map(function (s, i) { return Object.assign({ idx: i }, s); });
    if (extra.length) res.push({ idx: res.length, title: "Khác", fields: extra });
    var orphans = allRows ? [] : docs.filter(function (d) { return !shown[d._id]; });
    if (orphans.length) {
      var keys = [];
      orphans.forEach(function (d) { Object.keys(d).forEach(function (k) { if (k !== "_id" && keys.indexOf(k) < 0) keys.push(k); }); });
      res.push({ idx: res.length, title: "Dòng khác", rows: orphans.map(function (d) { return d._id; }), fields: keys });
    }
    return res;
  }

  // Docs one section shows: its `rows` in that order (ids missing from docs skipped), else all docs.
  function sectionDocs(sec, docs) {
    if (!sec || !sec.rows) return docs;
    return sec.rows.map(function (id) { return docs.filter(function (d) { return d._id === id; })[0]; }).filter(Boolean);
  }

  // The section that shows field `key` of doc `docId` (a section with `rows` only counts for its own rows).
  function sectionOfField(table, docs, key, docId) {
    var secs = sectionsOf(table, docs);
    return secs && secs.filter(function (s) { return s.fields.indexOf(key) >= 0 && (!s.rows || docId === undefined || s.rows.indexOf(docId) >= 0); })[0] || null;
  }

  // Section note; noteWhen picks the text from a boolean field of another table's draft.
  function sectionNote(sec) {
    var w = sec.noteWhen;
    if (!w) return sec.note;
    var t = S.tables[w.table], d = t && t.draft && t.draft[0];
    var v = d ? d[w.field] : ((DEFAULTS[w.table] || [])[0] || {})[w.field];
    return w[String(!!v)] || sec.note;
  }

  // Nghe thử tiếng (nút ▶ cạnh ô độ to). Công thức như game: volume = clamp01(base * %) * MASTER 0,8 (SfxSamples.play); tiếng đã ở mức
  // 1 thì % trên 100 không to thêm. Tệp ở data/sfx/<cue>.ogg|.mp3 (tiếng Sonniss không đưa lên web: sfxLocked).
  var SFX_MASTER = 0.8, sfxCtx = null, sfxBuf = {}, sfxPlaying = null;
  function sfxGain(base, pct) { return Math.min(1, Math.max(0, base * pct)) * SFX_MASTER; }
  function sfxLoad(cue) {
    if (sfxBuf[cue]) return sfxBuf[cue];
    var a = document.createElement("audio");
    var url = a.canPlayType && a.canPlayType('audio/ogg; codecs="vorbis"') ? "data/sfx/" + cue + ".ogg" : "data/sfx/" + cue + ".mp3";
    sfxBuf[cue] = fetch(url).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.arrayBuffer(); })
      .then(function (ab) { return new Promise(function (ok, no) { sfxCtx.decodeAudioData(ab, ok, no); }); });
    sfxBuf[cue].catch(function () { delete sfxBuf[cue]; });
    return sfxBuf[cue];
  }
  // pctNow(): giá trị % đang nhập (chưa lưu cũng nghe được). duck: phát tiếng mẫu 1,5 s đầy rồi hạ về duck trong 2,5 s rồi lên lại.
  function sfxPlay(meta, pctNow, btn) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { btn.title = "Trình duyệt không hỗ trợ Web Audio."; return; }
    if (!sfxCtx) sfxCtx = new AC();
    if (sfxCtx.state === "suspended") sfxCtx.resume();
    var pct = pctNow(); if (pct == null) { btn.title = "Số trong ô chưa hợp lệ."; return; }
    btn.classList.add("is-busy");
    sfxLoad(meta.sfx).then(function (buf) {
      var src = sfxCtx.createBufferSource(), g = sfxCtx.createGain(), t = sfxCtx.currentTime + 0.02;
      src.buffer = buf; src.connect(g); g.connect(sfxCtx.destination);
      if (meta.duckDemo) {
        var full = sfxGain(meta.base, 1), low = full * Math.min(1, pct);
        src.loop = true;
        g.gain.setValueAtTime(full, t); g.gain.setValueAtTime(full, t + 1.5);
        g.gain.linearRampToValueAtTime(low, t + 1.52); g.gain.setValueAtTime(low, t + 4);
        g.gain.linearRampToValueAtTime(full, t + 4.35); g.gain.setValueAtTime(full, t + 5.2);
        g.gain.linearRampToValueAtTime(0, t + 5.4);
        src.start(t); src.stop(t + 5.5);
      } else {
        g.gain.value = sfxGain(meta.base, pct);
        src.start(t);
        src.stop(t + Math.min(buf.duration, 8) + 0.05);
      }
      if (sfxPlaying) { try { sfxPlaying.stop(); } catch (e) {} }
      sfxPlaying = src;
      src.onended = function () { btn.classList.remove("is-busy"); if (sfxPlaying === src) sfxPlaying = null; };
    }).catch(function (e) { btn.classList.remove("is-busy"); btn.title = "Không phát được: " + (e && e.message || e); });
  }
  function sfxButton(meta, input) {
    if (!meta.sfx) return null;
    if (meta.sfxLocked) return h("button", { type: "button", class: "dz-play is-locked", disabled: true, "data-sfx": meta.sfx,
      title: meta.sfxLocked, "aria-label": "Nghe thử: " + meta.sfxLocked, text: "▶" });
    var b = h("button", { type: "button", class: "dz-play", "data-sfx": meta.sfx,
      title: meta.duckDemo ? "Nghe thử mức hạ (tiếng nền mẫu: đầy rồi hạ theo ô này)" : "Nghe thử với độ to đang nhập",
      "aria-label": "Nghe thử " + meta.label, text: "▶" });
    b.addEventListener("click", function () {
      sfxPlay(meta, function () { var r = parseInput(input.value, meta); return r.err ? null : r.v; }, b);
    });
    return b;
  }

  // One editable leaf: input + unit + (filled later by updateMarks) "trước" and error lines.
  function cell(table, docId, doc, path, value, meta) {
    // choicesFrom: the choices are rows of another table (the crew a skin fits, the skin a quest gives), read when the cell is drawn.
    if (meta.choicesFrom) {
      meta = Object.assign({}, meta, { choices: choicesFor(meta.choicesFrom) });
      if (value === undefined) value = "";
    }
    var key = docId + SEP + path.join(".");
    var box = h("div", { class: "dz-cell__box" });
    var input;
    var wrap = h("div", { class: "dz-cell", "data-k": key });
    wrap._meta = meta;

    if (meta.readonly && isScalar(value)) {
      // readonly scalar: shown as text; namesFrom maps an id to the display name found in another table's rows.
      var nm = meta.namesFrom ? nameFrom(meta.namesFrom, value) : null;
      box.appendChild(h("span", { class: "dz-readonly", "data-readonly": path.join("."), text: nm || fmtVal(value, meta) }));
    } else if (typeof value === "boolean") {
      input = h("input", { type: "checkbox", class: "dz-switch", role: "switch", "aria-label": meta.label });
      input.checked = value;
      input.addEventListener("change", function () { setAt(doc, path, input.checked); onEdit(); });
      box.appendChild(input);
      box.appendChild(h("span", { class: "dz-switch__text", text: value ? "Bật" : "Tắt" }));
      input.addEventListener("change", function () { box.lastChild.textContent = input.checked ? "Bật" : "Tắt"; });
    } else if (typeof value === "number" || (value === undefined && meta.optional)) {
      // optional: an empty box means the field is absent (a reward the quest does not give).
      input = h("input", { type: "text", inputmode: "decimal", autocomplete: "off", class: "dz-input dz-input--num", "aria-label": meta.label,
        placeholder: meta.optional ? "0" : null });
      input.value = value === undefined ? "" : meta.pct ? trimNum(value * 100) : trimNum(value);
      input.addEventListener("input", function () {
        var errs = S.errors[table];
        if (meta.optional && !input.value.trim()) { delete errs[key]; unsetAt(doc, path); onEdit(); return; }
        var r = parseInput(input.value, meta);
        if (r.err) errs[key] = r.err; else { delete errs[key]; setAt(doc, path, r.v); }
        onEdit();
      });
      box.appendChild(input);
      var u = meta.pct ? "%" : meta.unit;
      if (u) box.appendChild(h("span", { class: "dz-unit", text: u }));
      var pb = sfxButton(meta, input); if (pb) box.appendChild(pb);
    } else if (typeof value === "string" && meta.choices) {
      input = h("select", { class: "dz-input", "aria-label": meta.label });
      meta.choices.forEach(function (c) { input.appendChild(h("option", { value: c.v, text: c.label })); });
      if (meta.choices.every(function (c) { return c.v !== value; })) input.appendChild(h("option", { value: value, text: value + " (không hợp lệ)" }));
      input.value = value;
      input.addEventListener("change", function () {
        // An optional choice left on its empty entry means the key is absent (a quest that gives no skin).
        if (input.value === "" && meta.optional) unsetAt(doc, path); else setAt(doc, path, input.value);
        onEdit();
      });
      box.appendChild(input);
    } else if (typeof value === "string") {
      // lines: a long comma list gets a box that wraps instead of one line that scrolls.
      input = h(meta.lines ? "textarea" : "input", { type: meta.lines ? null : "text", rows: meta.lines || null, autocomplete: "off",
        class: "dz-input" + (meta.lines ? " dz-input--area" : ""), "aria-label": meta.label });
      if (meta.lines) wrap.classList.add("dz-cell--wide");
      input.value = value;
      input.addEventListener("input", function () {
        setAt(doc, path, input.value);
        if (meta.re || meta.unique) checkColumn(table, docId, doc, path);
        onEdit();
      });
      box.appendChild(input);
    } else {
      box.appendChild(h("span", { class: "dz-readonly", text: fmtVal(value, meta) }));
    }
    wrap.appendChild(box);
    wrap.appendChild(h("div", { class: "dz-cell__old", hidden: true }));
    wrap.appendChild(h("div", { class: "dz-cell__err", hidden: true }));
    return wrap;
  }

  // Generic renderer: the value's shape picks the widget.
  function node(table, docId, doc, path, value) {
    var meta = fieldMeta(table, path);
    // readonly: shown as a monospace block (rows of a map, one char per cell), never an input.
    if (meta.readonly && !isScalar(value)) {
      var text = Array.isArray(value) ? value.join("\n") : Object.keys(value).map(function (k) { return k + "  =  " + value[k]; }).join("\n");
      return h("div", { class: "dz-fld dz-fld--wide" },
        h("div", { class: "dz-fld__label", text: meta.label }),
        h("div", { class: "dz-fld__ctl" }, h("pre", { class: "dz-readonly dz-readonly--pre", "data-readonly": path.join("."), text: text }),
          meta.help ? h("p", { class: "dz-help", text: meta.help }) : null));
    }
    if (isScalar(value)) {
      return h("div", { class: "dz-fld" },
        h("label", { class: "dz-fld__label", text: meta.label }),
        h("div", { class: "dz-fld__ctl" }, cell(table, docId, doc, path, value, meta),
          meta.help ? h("p", { class: "dz-help", text: meta.help }) : null));
    }
    if (Array.isArray(value) && value.length && value.every(isScalar)) {
      var row = h("div", { class: "dz-slots" });
      value.forEach(function (v, i) {
        var p = path.concat(String(i)), m = fieldMeta(table, p);
        row.appendChild(h("div", { class: "dz-slot" }, h("span", { class: "dz-slot__label", text: m.label }),
          cell(table, docId, doc, p, v, m)));
      });
      return h("div", { class: "dz-fld dz-fld--wide" },
        h("div", { class: "dz-fld__label", text: meta.label }),
        h("div", { class: "dz-fld__ctl" }, row, meta.help ? h("p", { class: "dz-help", text: meta.help }) : null));
    }
    if (Array.isArray(value) && value.length && value.every(isObj)) {
      return h("div", { class: "dz-fld dz-fld--wide" },
        h("div", { class: "dz-fld__label", text: meta.label }),
        h("div", { class: "dz-fld__ctl" }, subTable(table, docId, doc, path, value),
          meta.help ? h("p", { class: "dz-help", text: meta.help }) : null));
    }
    if (isObj(value) || Array.isArray(value)) {
      var g = h("fieldset", { class: "dz-group" }, h("legend", { text: meta.label }),
        meta.help ? h("p", { class: "dz-help", text: meta.help }) : null,
        // link: { href, text } — trang phụ của nhóm này (vd. tts.html nghe thử giọng đọc chat).
        meta.link ? h("p", { class: "dz-help dz-link" }, h("a", { href: meta.link.href, target: "_blank", rel: "noopener", text: meta.link.text })) : null);
      var keys = Array.isArray(value) ? value.map(function (_, i) { return String(i); }) : Object.keys(value);
      if (!keys.length) g.appendChild(h("p", { class: "dz-help", text: "(trống)" }));
      keys.forEach(function (k) { g.appendChild(node(table, docId, doc, path.concat(k), value[k])); });
      return g;
    }
    return h("span");
  }

  // Array of objects → small table. Columns: the label's cols first (so an optional field no item has yet still
  // gets a column), then any other leaf path found in the items. A label with add gets a button that appends
  // add.item under a fresh id; rows added since the last save can be dropped again, saved rows cannot.
  function subTable(table, docId, doc, path, items) {
    var conf = rawLabel(table, path) || {};
    // add.rows: only those rows may add/drop items; colsBy: a row's own column list (the 7-day record has no rewards per task).
    var addConf = conf.add && (!conf.add.rows || conf.add.rows.indexOf(docId) >= 0) ? conf.add : null;
    var cols = [], seen = {};
    ((conf.colsBy && conf.colsBy[docId]) || conf.cols || []).forEach(function (k) { var p = k.split("."); seen[p.join(SEP)] = 1; cols.push(p); });
    items.forEach(function (it) {
      var f = flatten(it, [], {});
      Object.keys(f).forEach(function (k) { if (!seen[k]) { seen[k] = 1; cols.push(f[k].path); } });
    });
    var saved = (getAt(baseDoc(table, docId), path) || []).length;
    var thead = h("tr", null, h("th", { class: "dz-sub__n", text: "#" }));
    cols.forEach(function (c) {
      var m = fieldMeta(table, path.concat("0", c));
      thead.appendChild(h("th", { text: m.label + (m.unit ? " (" + m.unit + ")" : ""), title: m.help || "" }));
    });
    if (addConf) thead.appendChild(h("th"));
    var tbody = h("tbody");
    items.forEach(function (it, i) {
      var tr = h("tr", null, h("td", { class: "dz-sub__n", text: conf.rowLabel ? conf.rowLabel.replace("{0}", i).replace("{1}", i + 1) : String(i + 1) }));
      cols.forEach(function (c) {
        var p = path.concat(String(i), c), v = getAt(it, c), m = rowMeta(table, docId, p), td = h("td", { "data-col": c.join(".") });
        if (v !== undefined || m.optional) td.appendChild(cell(table, docId, doc, p, v, m));
        tr.appendChild(td);
      });
      if (addConf) {
        var td = h("td");
        if (i >= saved && !conf.dropLast) td.appendChild(h("button", { class: "btn btn--sm dz-sub__drop", type: "button", text: "Bỏ",
          title: "Bỏ dòng mới thêm này (chưa lưu)", onclick: function () { dropItem(table, docId, doc, path, i); } }));
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    });
    return h("div", { class: "dz-sub" }, h("table", { class: "dz-sub__table" }, h("thead", null, thead), tbody),
      addConf ? h("div", { class: "dz-sub__add" }, h("button", { class: "btn btn--sm", type: "button", text: addConf.button,
        "data-add": docId, onclick: function () { addItem(table, docId, doc, path, addConf); } }),
        conf.dropLast ? h("button", { class: "btn btn--sm", type: "button", text: conf.dropLast.button, title: conf.dropLast.title || "",
          "data-drop-last": docId, disabled: items.length <= (conf.dropLast.min || 0),
          onclick: function () { dropItem(table, docId, doc, path, items.length - 1); } }) : null) : null);
  }

  function baseDoc(table, docId) { return baseline(table).filter(function (d) { return d._id === docId; })[0] || {}; }

  function addItem(table, docId, doc, path, add) {
    var list = getAt(doc, path), prefix = (add.idPrefix || {})[docId] || "";
    var n = 1;
    while (list.some(function (it) { return it.id === prefix + "new" + n; })) n++;
    var last = list[list.length - 1];
    var item = Object.assign(add.noId ? {} : { id: prefix + "new" + n }, clone(add.copyLast && last ? last : add.item));
    list.push(item);
    Object.keys(item).forEach(function (k) {
      var p = path.concat(String(list.length - 1), k), m = fieldMeta(table, p);
      if (m.re || m.unique) checkColumn(table, docId, doc, p);
    });
    renderMain();
  }

  function dropItem(table, docId, doc, path, i) {
    getAt(doc, path).splice(i, 1);
    var errs = S.errors[table], prefix = docId + SEP + path.join(".") + ".";
    Object.keys(errs).forEach(function (k) { if (k.indexOf(prefix) === 0) delete errs[k]; });
    var first = getAt(doc, path)[0] || {};
    Object.keys(first).forEach(function (k) {
      var p = path.concat("0", k), m = fieldMeta(table, p);
      if (m.re || m.unique) checkColumn(table, docId, doc, p);
    });
    renderMain();
  }

  // Validates one column of a list in every item, so fixing one of two duplicates clears both.
  function checkColumn(table, docId, doc, path) {
    var listPath = path.slice(0, -2), field = path[path.length - 1], meta = fieldMeta(table, path);
    var items = getAt(doc, listPath), errs = S.errors[table], count = {};
    items.forEach(function (it) { count[it[field]] = (count[it[field]] || 0) + 1; });
    items.forEach(function (it, i) {
      var key = docId + SEP + listPath.concat(String(i), field).join("."), v = it[field];
      var err = meta.re && !new RegExp(meta.re).test(v) ? meta.invalid
        : meta.unique && count[v] > 1 ? "Trùng với một dòng khác trong danh sách." : null;
      if (err) errs[key] = err; else delete errs[key];
    });
  }

  // ---------- main pane ----------

  function renderMain() {
    var n = S.current, pane = $("dz-pane");
    pane.textContent = "";
    document.querySelector(".dz-main").classList.toggle("dz-main--wide", !!(n && (LABELS[n] || {}).wide));
    if (!n) return;
    if (n === GUARD) { renderGuard(pane); return; }
    if (n === GATE) { renderGate(pane); return; }
    if (n === HISTORY) { renderHistory(pane); return; }
    if (n === CHAT) { renderChat(pane); return; }
    var tab = n;
    n = tableOf(tab);
    var t = S.tables[n];
    if (S.unserved[n]) {
      pane.appendChild(h("p", { class: "dz-loading dz-unserved", text: "Trang đã có bảng này nhưng server gs-design đang chạy bản cũ, chưa đọc được nó. " +
        "Cần deploy lại gs-design (supabase functions deploy gs-design --no-verify-jwt)." }));
      return;
    }
    if (!t || !t.remote) { pane.appendChild(h("p", { class: "dz-loading", text: "Đang tải…" })); return; }
    var L = LABELS[tab] || {};
    if (tab === "skins" && !SKIN_ART_UPLOAD) L = Object.assign({}, L, { blurb: "Mỗi thẻ là một skin: xác mặc được, tên, giá, nguồn bán, thời gian bán. Art của skin nằm trong bản build của game: thêm skin mới cần bản game có art đó. Skin mới thêm để TẮT sẵn, bật khi giá xong." });
    pane.appendChild(h("header", { class: "dz-pane__head" },
      h("h2", { class: "dz-pane__title", text: tableTitle(tab) }),
      L.blurb ? h("p", { class: "dz-pane__blurb", text: L.blurb }) : null,
      L.effect ? h("p", { class: "dz-pane__effect" }, h("strong", { text: "Có hiệu lực: " }), L.effect) : null,
      !ON_LIVE && DEPLOY_TABLES.indexOf(n) >= 0 ? h("div", { class: "dz-deploy-bar" },
        h("button", { class: "btn btn--sm", id: "btn-deploy-staging", type: "button", text: "Đưa lên STAGING…",
          title: "Xem DEV khác STAGING (bản chờ duyệt) ở những dòng nào, chọn hết hoặc từng dòng rồi ghi", onclick: function () { openDeploy(tab, "staging"); } }),
        h("button", { class: "btn btn--sm", id: "btn-deploy", type: "button", text: "Đưa lên LIVE…",
          title: "Xem DEV khác LIVE ở những dòng nào, chọn hết hoặc từng dòng rồi ghi lên LIVE", onclick: function () { openDeploy(tab, "live"); } }),
        h("span", { class: "dz-help", text: "Sau khi lưu ở DEV: chép mọi bảng chỉnh online sang STAGING hoặc LIVE trong một lần (chọn tất cả), hoặc từng dòng." })) : null));

    var conflict = h("div", { class: "dz-notice dz-notice--warn", id: "dz-conflict", role: "alert", hidden: !S.conflict[n] },
      h("span", { text: "Có người vừa sửa bảng này trên GameSpark. Số bạn đã sửa vẫn được giữ, nhưng chưa lưu được cho tới khi tải bản mới." }),
      h("button", { class: "btn btn--sm", id: "btn-reload", type: "button", text: "Tải bản mới", onclick: reloadTable }));
    pane.appendChild(conflict);

    if (ON_LIVE && t.remote.source === "md") {
      pane.appendChild(h("div", { class: "dz-notice", id: "dz-live-md" },
        h("span", { text: "Bảng này đang dùng số theo bản phát hành (md_ trong snapshot). Lần lưu đầu sẽ tạo bản chỉnh online từ chính các số này cộng phần bạn sửa; từ đó bảng sống ở bản chỉnh online." })));
    }
    if (!t.remote.exists && L.custom !== "skins" && L.custom !== "mail") {
      pane.appendChild(h("div", { class: "dz-notice", id: "dz-missing" },
        h("span", { text: L.takesOver ? "Chưa có bảng riêng trên " + ENV_LABEL + ": app mới đang dùng đúng các số gốc này, có sẵn trong server. Chỉ tạo bảng khi muốn đổi số."
          : "Bảng này chưa được dán lên GameSpark. Các số đang hiện là số gốc đã nằm sẵn trong game. Bấm lưu sẽ tạo bảng trên GameSpark (DEV) với các số này." })));
    }

    var docs = t.draft;
    if (L.custom === "skins") {
      pane.appendChild(skinsView(n, t));
    } else if (L.custom === "mail") {
      pane.appendChild(mailView(n, t));
    } else if (isSettings(docs)) {
      var form = h("div", { class: "dz-form" });
      // Nhãn `order`: các ô này lên trước theo thứ tự ghi, ô còn lại giữ thứ tự của bản ghi.
      var first = L.order || [], fields = formFields(tab, docs[0]);
      first.filter(function (k) { return fields.indexOf(k) >= 0; }).concat(fields.filter(function (k) { return first.indexOf(k) < 0; })).forEach(function (k) {
        form.appendChild(node(n, "default", docs[0], [k], docs[0][k]));
      });
      pane.appendChild(form);
    } else {
      var secs = sectionsOf(n, docs);
      if (L.addRow) pane.appendChild(addRowBar(n, docs, L.addRow));
      if (!secs) pane.appendChild(listGrid(n, docs, null));
      else secs.forEach(function (sec) {
        var note = sectionNote(sec);
        pane.appendChild(h("section", { class: "dz-section" },
          h("h3", { class: "dz-section__title", text: sec.title }),
          note ? h("p", { class: "dz-section__note", text: note }) : null,
          listGrid(n, sectionDocs(sec, docs), sec)));
      });
    }
    updateMarks();
  }

  // Tables whose labels declare addRow let designers add a row: an id typed as text (checked by
  // addRow.re), the other fields copied from the last row. Only endless_seasons uses it.
  function addRowBar(table, docs, cfg) {
    var input = h("input", { type: "text", class: "dz-input", id: "dz-add-id", autocomplete: "off", placeholder: cfg.placeholder, "aria-label": cfg.label, maxlength: "16" });
    var err = h("p", { class: "dz-cell__err", id: "dz-add-err", hidden: true });
    var btn = h("button", { class: "btn btn--sm", id: "dz-add-btn", type: "button", text: cfg.button });
    btn.addEventListener("click", function () {
      var id = input.value.trim();
      var msg = null;
      if (!new RegExp(cfg.re).test(id)) msg = cfg.invalid;
      else if (docs.some(function (d) { return d._id === id; })) msg = cfg.exists;
      err.hidden = !msg;
      if (msg) { err.textContent = msg; return; }
      var tpl = docs.length ? clone(docs[docs.length - 1]) : {};
      tpl._id = id;
      docs.push(tpl);
      docs.sort(function (a, b) { return a._id < b._id ? -1 : a._id > b._id ? 1 : 0; });
      S.errors[table] = S.errors[table] || {};
      renderMain(); updateBar(); updateNav();
    });
    return h("div", { class: "dz-addrow" }, h("label", { class: "dz-fld__label", for: "dz-add-id", text: cfg.label }), input, btn, err,
      h("p", { class: "dz-help", text: cfg.help }));
  }

  // sec (optional) restricts the grid to that section's fields, in its order.
  function listGrid(table, docs, sec) {
    var inSec = function (k) {
      return k !== "_id" && !(table === MODES && MODES_SIDE.indexOf(k) >= 0) && (!sec || sec.fields.indexOf(k) >= 0);
    };
    var cols = [];
    docs.forEach(function (d) {
      Object.keys(d).forEach(function (k) {
        if (inSec(k) && isScalar(d[k]) && cols.indexOf(k) < 0) cols.push(k);
      });
    });
    if (sec) cols.sort(function (a, b) { return sec.fields.indexOf(a) - sec.fields.indexOf(b); });
    // A section is already a curated subset: show all of it inline instead of hiding some behind "Chi tiết".
    cols = cols.slice(0, (sec && sec.inline) || (LABELS[table] || {}).inline || MAX_INLINE_COLS);
    var wrap = h("div", { class: "dz-list" });
    var tbody = h("tbody");

    if (docs.length > 10) {
      var q = h("input", { type: "search", class: "dz-search", id: "dz-search", placeholder: "Tìm theo tên hoặc mã…", "aria-label": "Tìm dòng" });
      q.value = S.search[table] || "";
      q.addEventListener("input", function () { S.search[table] = q.value; applySearch(); });
      wrap.appendChild(h("div", { class: "dz-list__tools" }, q, h("span", { class: "dz-list__count", id: "dz-list-count" })));
    }

    var head = h("tr", null, h("th", { class: "dz-grid__name", text: "Dòng" }));
    var colLabel = {};
    cols.forEach(function (c) {
      var m = fieldMeta(table, [c]);
      colLabel[c] = m.label + (m.unit ? " (" + m.unit + ")" : "");
      head.appendChild(h("th", { text: colLabel[c], title: m.help || "" }));
    });
    head.appendChild(h("th", { class: "dz-grid__more" }));

    docs.forEach(function (doc) {
      var title = rowTitle(table, doc, sec);
      var rest = Object.keys(doc).filter(function (k) { return inSec(k) && cols.indexOf(k) < 0; });
      var openKey = table + SEP + (sec ? sec.idx + SEP : "") + doc._id;
      var tr = h("tr", { class: "dz-row", "data-id": doc._id });
      tr._fields = sec ? sec.fields : null;
      tr._search = (title + " " + doc._id).toLowerCase();
      tr.appendChild(h("td", { class: "dz-grid__name" }, rowSprite(table, doc), h("span", { class: "dz-row__title", text: title }),
        title !== doc._id ? h("span", { class: "dz-row__id", text: doc._id }) : null));
      cols.forEach(function (c) {
        var td = h("td", { "data-label": colLabel[c] });
        if (doc[c] !== undefined) td.appendChild(cell(table, doc._id, doc, [c], doc[c], fieldMeta(table, [c])));
        tr.appendChild(td);
      });
      var moreTd = h("td", { class: "dz-grid__more" });
      tr.appendChild(moreTd);
      tbody.appendChild(tr);
      var reach = table === MODES && !sec && (LABELS[MODES].reach || {}).row === doc._id ? reachRow(table, doc, cols.length + 2) : null;
      if (reach) { tr._reach = reach; tbody.appendChild(reach); }
      if (table === MODES && !sec && LABELS[MODES].fakeRow === doc._id) tbody.appendChild(fakeRow(table, doc, cols.length + 2));
      if (rest.length) {
        if (S.open[openKey] == null) S.open[openKey] = !!(LABELS[table] || {}).expand;
        var detail = h("tr", { class: "dz-detail", hidden: !S.open[openKey] });
        var inner = h("div", { class: "dz-form dz-form--detail" });
        rest.forEach(function (k) { inner.appendChild(node(table, doc._id, doc, [k], doc[k])); });
        detail.appendChild(h("td", { colspan: String(cols.length + 2) }, inner));
        var btn = h("button", { class: "btn btn--sm dz-more", type: "button", "aria-expanded": S.open[openKey] ? "true" : "false" },
          "Chi tiết");
        btn.addEventListener("click", function () {
          S.open[openKey] = !S.open[openKey];
          detail.hidden = !S.open[openKey];
          btn.setAttribute("aria-expanded", S.open[openKey] ? "true" : "false");
        });
        btn.appendChild(h("span", { class: "dz-more__badge", hidden: true }));
        moreTd.appendChild(btn);
        tr._detail = detail;
        tr._btn = btn;
        tbody.appendChild(detail);
      }
    });
    wrap.appendChild(h("div", { class: "dz-grid__wrap" }, h("table", { class: "dz-grid" }, h("thead", null, head), tbody)));
    setTimeout(applySearch, 0);
    return wrap;
  }

  // Online / Local under the coop row. Local is md_modes.coop.localOpen (missing = open) and saves with the table.
  // Online is cd_cost_guard/relay.forceClosed inverted, saved at once through guard_save: one source of truth with the cost tab.
  function reachRow(table, doc, span) {
    var R = LABELS[MODES].reach;
    var localMeta = Object.assign({}, fieldMeta(table, ["localOpen"]), { label: R.local.label });
    var localCell = cell(table, doc._id, doc, ["localOpen"], doc.localOpen !== false, localMeta);

    var on = h("input", { type: "checkbox", class: "dz-switch", role: "switch", id: "reach-online", "aria-label": R.online.label });
    var txt = h("span", { class: "dz-switch__text", id: "reach-online-text" });
    var err = h("p", { class: "dz-cell__err", id: "reach-online-err", role: "alert", hidden: true });
    var info = guardRow("relay");
    function paint(closed) { on.checked = !closed; txt.textContent = closed ? "Tắt" : "Bật"; }
    if (!S.guard.loaded) { on.disabled = true; txt.textContent = R.loading; }
    else paint(!!info.row.forceClosed);
    on.addEventListener("change", function () {
      var want = on.checked, doc2 = Object.assign({}, guardRow("relay").row, { forceClosed: !want });
      S.reachBusy = true; on.disabled = true; err.hidden = true;
      call({ action: "guard_save", doc: doc2 }).then(function (j) {
        S.reachBusy = false; setGuard(j); paint(!want); on.disabled = false;
        toast(R.saved + ": " + (want ? "bật" : "tắt"));
      }, function (e) {
        S.reachBusy = false; paint(!!guardRow("relay").row.forceClosed); on.disabled = false;
        err.hidden = false; err.textContent = errText(e);
      });
    });

    var inner = h("div", { class: "dz-form dz-form--detail dz-reach" },
      h("div", { class: "dz-fld" },
        h("label", { class: "dz-fld__label", for: "reach-online", text: R.online.label }),
        h("div", { class: "dz-fld__ctl" }, h("div", { class: "dz-cell__box" }, on, txt), err, h("p", { class: "dz-help", text: R.online.help }))),
      h("div", { class: "dz-fld" },
        h("label", { class: "dz-fld__label", text: R.local.label }),
        h("div", { class: "dz-fld__ctl" }, localCell, h("p", { class: "dz-help", text: R.local.help }))));
    return h("tr", { class: "dz-detail dz-reach-row", "data-reach": doc._id }, h("td", { colspan: String(span) }, inner));
  }

  // Fake online under the pvp row. A doc saved before this option has no fakeOnline (= off) and no fake block
  // (= the game's own numbers, which the seed copies): show the seed, and the first edit writes the whole block.
  function fakeRow(table, doc, span) {
    var seed = (DEFAULTS[MODES] || []).filter(function (d) { return d._id === doc._id; })[0] || {};
    var group = node(table, doc._id, doc, ["fake"], doc.fake || clone(seed.fake || {}));
    group.addEventListener("input", function () { if (!isObj(doc.fake)) doc.fake = clone(seed.fake || {}); }, true);
    // Scoreboard weights: same rule, a doc without the block shows the seed and the first edit writes all five.
    var score = node(table, doc._id, doc, ["score"], doc.score || clone(seed.score || {}));
    score.addEventListener("input", function () { if (!isObj(doc.score)) doc.score = clone(seed.score || {}); }, true);
    // Bots and arena numbers: same rule again, the seed shows until the first edit writes the whole block.
    var bots = node(table, doc._id, doc, ["bots"], doc.bots || clone(seed.bots || {}));
    bots.addEventListener("input", function () { if (!isObj(doc.bots)) doc.bots = clone(seed.bots || {}); }, true);
    var arena = node(table, doc._id, doc, ["arena"], doc.arena || clone(seed.arena || {}));
    arena.addEventListener("input", function () { if (!isObj(doc.arena)) doc.arena = clone(seed.arena || {}); }, true);
    var inner = h("div", { class: "dz-form dz-form--detail" },
      node(table, doc._id, doc, ["fakeOnline"], doc.fakeOnline === true), group, score, bots, arena);
    return h("tr", { class: "dz-detail dz-fake-row", "data-fake": doc._id }, h("td", { colspan: String(span) }, inner));
  }

  function applySearch() {
    var q = ($("dz-search") || {}).value;
    q = (q || "").trim().toLowerCase();
    var shown = 0, total = 0;
    document.querySelectorAll("#dz-pane .dz-row").forEach(function (tr) {
      var ok = !q || tr._search.indexOf(q) >= 0;
      tr.hidden = !ok;
      total++; if (ok) shown++;
      if (tr._detail) tr._detail.classList.toggle("is-filtered", !ok);
    });
    var c = $("dz-list-count");
    if (c) c.textContent = shown + "/" + total + " dòng";
  }

  // Highlight changed leaves + inline errors + the bar/sidebar, all from the one diff.
  function updateMarks() {
    var n = tableOf(S.current);
    if (!n || !S.tables[n] || !S.tables[n].remote) { updateBar(); updateNav(); return; }
    var diff = changes(n), by = {};
    diff.forEach(function (d) { by[d._id + SEP + d.path.join(".")] = d; });
    var errs = S.errors[n] || {};
    document.querySelectorAll("#dz-pane [data-k]").forEach(function (el) {
      var k = el.getAttribute("data-k"), d = by[k], e = errs[k];
      el.classList.toggle("is-changed", !!d);
      el.classList.toggle("is-invalid", !!e);
      var old = el.querySelector(".dz-cell__old"), er = el.querySelector(".dz-cell__err");
      old.hidden = !d;
      if (d) old.textContent = "trước: " + fmtVal(d.before, el._meta);
      er.hidden = !e;
      if (e) er.textContent = e;
    });
    document.querySelectorAll("#dz-pane .dz-skin, #dz-pane .dz-mail").forEach(function (c) {
      var id = c.getAttribute("data-id");
      c.classList.toggle("is-changed", diff.some(function (d) { return d._id === id; }));
    });
    document.querySelectorAll("#dz-pane .dz-row").forEach(function (tr) {
      var id = tr.getAttribute("data-id");
      var c = diff.filter(function (d) { return d._id === id && (!tr._fields || tr._fields.indexOf(d.path[0]) >= 0); }).length;
      tr.classList.toggle("is-changed", c > 0);
      if (tr._btn) {
        var inDetail = 0;
        tr._detail.querySelectorAll(".is-changed").forEach(function () { inDetail++; });
        var b = tr._btn.querySelector(".dz-more__badge");
        b.hidden = !inDetail;
        b.textContent = String(inDetail);
      }
    });
    updateBar();
    updateNav();
  }

  function onEdit() { updateMarks(); }

  function updateBar() {
    var n = tableOf(S.current), bar = $("dz-bar");
    if (OPS.indexOf(n) >= 0) { bar.hidden = true; return; }
    if (!n || !S.tables[n] || !S.tables[n].remote) { bar.hidden = true; return; }
    var c = changes(n).length, e = errCount(n), missing = isMissing(n);
    var clean = !c && !e && !missing;
    bar.hidden = false;
    var txt = c ? c + " thay đổi" : (missing ? "Bảng chưa có trên GameSpark" : "");
    if (clean) txt = "Chưa sửa gì · số trên trang khớp GameSpark";
    if (e) txt += (txt ? " · " : "") + e + " ô nhập lỗi, cần sửa trước khi lưu";
    $("dz-bar-count").textContent = txt;
    $("btn-discard").hidden = !(c || e);
    var rv = $("btn-review");
    rv.textContent = !c && !e && missing ? "Tạo bảng trên GameSpark" : "Xem lại & lưu";
    rv.disabled = clean || e > 0 || !!S.conflict[n];
    if (clean) rv.title = "Sửa ít nhất một ô để lưu lên GameSpark"; else rv.removeAttribute("title");
  }

  // ---------- actions ----------

  function openTable(n) {
    S.current = n;
    try { history.replaceState(null, "", location.search + "#" + n); } catch (e) { /* file:// */ }
    if (n === GUARD) { S.guard.edited = false; loadGuard(); }
    else if (n === GATE) { S.gate.dirty = { maint: false, build: false, net: false }; loadGate(); loadHubBuild(); }
    else if (n === MODES && !ON_LIVE) loadGuard();
    else if (n === HISTORY) loadHistory();
    else if (n === CHAT) loadChat();
    renderMain();
    updateBar();
    updateNav();
    window.scrollTo(0, 0);
  }

  function discard() {
    var n = tableOf(S.current);
    if (!confirm("Bỏ hết thay đổi chưa lưu của bảng này?")) return;
    var pending = S.conflict[n];
    if (pending && pending.docs) setRemote(n, pending);
    else { S.tables[n].draft = clone(baseline(n)); S.errors[n] = {}; S.conflict[n] = null; }
    renderMain(); updateBar(); updateNav();
  }

  function reloadTable() {
    var n = tableOf(S.current);
    if (!confirm("Bỏ các thay đổi của bạn và tải bản mới từ GameSpark?")) return;
    call({ action: "get", table: n }).then(function (j) {
      setRemote(n, { exists: j.exists, docs: j.docs, hash: j.hash });
      renderMain(); updateBar(); updateNav();
      toast("Đã tải bản mới");
    }, function (e) { showBanner(errText(e)); });
  }

  function markConflict(n, remote) {
    S.conflict[n] = remote || { stale: true };
    // Only reveal the banner: re-rendering would wipe half-typed input.
    var b = $("dz-conflict");
    if (n === tableOf(S.current) && b) b.hidden = false;
    updateBar(); updateNav();
  }

  // Remote state arrived (poll / focus / list). Silent when nothing changed.
  function onRemote(n, remote) {
    var t = S.tables[n];
    if (!t || !t.remote) { setRemote(n, remote); return; }
    if (t.remote.hash === remote.hash && t.remote.exists === remote.exists) return;
    if (dirty(n)) { markConflict(n, remote); return; }
    setRemote(n, remote);
    if (n === tableOf(S.current)) { renderMain(); toast("Bảng vừa được cập nhật"); }
    updateBar(); updateNav();
  }

  function loadList() {
    return call({ action: "list" }).then(function (j) {
      showBanner(null);
      ALL.forEach(function (n) {
        // The deployed gs-design lists only its own KNOWN: a table added to the page later never arrives.
        S.unserved[tableOf(n)] = !(j.tables && j.tables[tableOf(n)]);
        var r = j.tables && j.tables[n];
        if (!r) return;
        var remote = { exists: !!r.exists, docs: r.docs || [], hash: r.hash };
        if (!S.tables[n]) setRemote(n, remote); else onRemote(n, remote);
      });
      S.loaded = true;
      if (!S.current) {
        var want = (location.hash || "").slice(1);
        S.current = visibleTables().indexOf(want) >= 0 || visibleOps().indexOf(want) >= 0 ? want : visibleTables()[0];
        if (S.current === HISTORY) loadHistory();
        if (S.current === CHAT) loadChat();
        if (S.current === GUARD) loadGuard();
        if (S.current === GATE) { loadGate(); loadHubBuild(); }
      }
      if (!$("dz-pane").querySelector(".dz-pane__head")) renderMain();
      updateBar(); updateNav();
    }, function (e) { showBanner(errText(e), loadList); });
  }

  function poll() {
    var n = S.current;
    if (document.visibilityState !== "visible" || !n || !S.loaded) return;
    if (n === GUARD) { if (!S.guard.edited) loadGuard(); return; }
    if (n === GATE) { if (!S.gate.dirty.maint && !S.gate.dirty.build && !S.gate.dirty.net) loadGate(); return; }
    if (n === HISTORY) return;
    if (n === CHAT) { if (!S.chat.busy && !S.chat.notReady) loadChat(true); return; }
    if (n === MODES && !ON_LIVE) loadGuard();
    n = tableOf(n);
    call({ action: "get", table: n }).then(function (j) {
      onRemote(n, { exists: j.exists, docs: j.docs, hash: j.hash });
    }, function () { /* a missed poll is not worth a banner; focus/list will surface real failures */ });
  }

  // ---------- cost guard ----------

  function GL() { return LABELS[GUARD] || {}; }
  function GFIELD(k) { return (GL().fields || {})[k] || { label: k }; }
  function usd(n) { return "$" + trimNum(+Number(n).toFixed(2)); }

  function loadGuard() {
    return call({ action: "guard" }).then(function (j) {
      showBanner(null);
      var was = S.guard.loaded ? !!guardRow("relay").row.forceClosed : null;
      setGuard(j);
      // The modes tab only shows relay's Online switch; redrawing it on every poll would drop focus from a box being typed in.
      var moved = was !== !!guardRow("relay").row.forceClosed;
      if (S.current === GUARD || (S.current === MODES && !S.reachBusy && moved)) renderMain();
    }, function (e) { showBanner(errText(e), loadGuard); });
  }

  function setGuard(j) {
    S.guard.rows = j.rows || [];
    S.guard.meters = j.meters || {};
    S.guard.month = j.month || "";
    S.guard.loaded = true;
  }

  function guardRow(id) {
    var r = S.guard.rows.filter(function (x) { return x._id === id; })[0];
    return r ? { row: r, exists: true } : { row: Object.assign({ _id: id }, GUARD_SEED[id]), exists: false };
  }

  function guardCard(id) {
    var L = GL(), SL = (L.services || {})[id] || {}, info = guardRow(id), row = info.row;
    var meter = S.guard.meters[S.guard.month] || null;
    var sm = meter && meter[id] || null;
    var gate = meter && meter.gate && meter.gate[id] || null;
    var fresh = !!(meter && meter.at && Date.now() - meter.at <= STALE_MS);

    var status;
    if (!info.exists) status = ["Không canh", "dz-pill--idle"];
    else if (!gate) status = ["Chưa rõ", "dz-pill--idle"];
    else if (gate.open) status = ["Mở", "dz-pill--open"];
    else status = ["Đóng" + ((L.why || {})[gate.why] ? " (" + L.why[gate.why] + ")" : ""), "dz-pill--closed"];

    var body = [];
    if (!info.exists) {
      body.push(h("p", { class: "dz-guard__note", text: "Chưa có dòng điều khiển cho dịch vụ này nên không bị canh (luôn mở). Số đang hiện là số gợi ý, bấm Lưu để bắt đầu canh." }));
    }
    if (!sm) {
      var nm = L.noMeter || "chưa có số đo tháng này";
      body.push(h("p", { class: "dz-guard__muted", "data-role": "nometer", text: nm.charAt(0).toUpperCase() + nm.slice(1) + "." }));
    } else {
      var cost = Number(sm.costUsd) || 0, cap = Number(row.capUsd) || 0;
      var pct = cap > 0 ? Math.min(100, cost / cap * 100) : (cost > 0 ? 100 : 0);
      var bar = h("div", { class: "dz-meter" + (pct >= 100 ? " is-over" : pct >= 80 ? " is-near" : ""), role: "progressbar",
        "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(Math.round(pct)) },
        h("div", { class: "dz-meter__fill", style: "width:" + pct + "%" }));
      var live = meter.live && meter.live[id];
      var stats = [
        ["Đang dùng", live == null ? "—" : String(live)],
        ["Cao nhất tháng", sm.peak == null ? "—" : String(sm.peak)]
      ];
      // Unity bills Relay by the month's AVERAGE CCU (connection minutes / 43,200), so the peak alone overstates it.
      if (id === "relay") stats.push(["CCU trung bình tháng", trimNum(+((Number(sm.minutes) || 0) / 43200).toFixed(2))]);
      if (id === "relay") stats.push(["Đã dùng (GiB)", sm.bytes == null ? "—" : trimNum(+(sm.bytes / 1073741824).toFixed(3))]);
      // Vivox bills by peak logins in steps, so "$0 / ngưỡng $0" alone hides how far the free tier still reaches.
      if (id === "vivox" && row.freePcu != null) stats.push(["Miễn phí tới (người)", String(row.freePcu)]);
      body.push(h("p", { class: "dz-guard__cost", "data-role": "cost", text: "≈ " + usd(cost) + " / ngưỡng " + usd(cap) }), bar,
        h("dl", { class: "dz-stats" }, stats.map(function (p) {
          return h("div", { class: "dz-stats__item" }, h("dt", { text: p[0] }), h("dd", { text: p[1] }));
        })),
        h("p", { class: "dz-guard__muted", "data-role": "at", text: meter.at ? "đo lúc " + new Date(meter.at).toLocaleString("vi-VN") : "chưa có thời điểm đo" }));
      if (!fresh) body.push(h("p", { class: "dz-guard__stale", "data-role": "stale", text: "Số đo cũ hơn 5 phút: " + L.stale + "." }));
    }
    if (SL.blocks) body.push(h("p", { class: "dz-guard__muted", text: SL.blocks }));
    body.push(guardForm(id, row));
    return h("article", { class: "dz-guard", id: "guard-" + id },
      h("header", { class: "dz-guard__head" },
        h("h3", { class: "dz-guard__title", text: SL.title || id }),
        h("span", { class: "dz-pill " + status[1], "data-role": "status", text: status[0] })),
      body);
  }

  function guardForm(id, row) {
    var inputs = {};
    var errEl = h("p", { class: "dz-guard__err", id: "guard-" + id + "-err", role: "alert", hidden: true });
    var saveBtn = h("button", { class: "btn btn--primary", id: "guard-" + id + "-save", type: "button", text: "Lưu" });
    var f = GUARD_FIELDS[id];

    function fld(k) {
      var meta = GFIELD(k);
      var inp = h("input", { class: "dz-input dz-input--num", id: "guard-" + id + "-" + k, type: "text", inputmode: "decimal", value: trimNum(row[k]) });
      inp.addEventListener("input", function () { S.guard.edited = true; check(); });
      inputs[k] = inp;
      return h("div", { class: "dz-fld" },
        h("label", { class: "dz-fld__label", for: inp.id, text: meta.label }),
        h("div", { class: "dz-fld__ctl" }, inp, meta.help ? h("p", { class: "dz-help", text: meta.help }) : null));
    }

    var fc = h("input", { type: "checkbox", id: "guard-" + id + "-forceClosed" });
    fc.checked = !!row.forceClosed;
    fc.addEventListener("change", function () { S.guard.edited = true; check(); });
    var fcMeta = GFIELD("forceClosed");
    var fcFld = h("div", { class: "dz-fld" },
      h("span", { class: "dz-fld__label", text: fcMeta.label }),
      h("div", { class: "dz-fld__ctl" },
        h("label", { class: "dz-switch" }, fc, h("span", { class: "dz-switch__text", text: "Đóng ngay" })),
        fcMeta.help ? h("p", { class: "dz-help", text: fcMeta.help }) : null));

    var mainFlds = [fld(f.main[0]), fcFld].concat(f.main.slice(1).map(fld));
    var priceFlds = f.price.map(fld);

    // Client pre-check so a typo never costs a round trip; the proxy repeats the same rule.
    function values() {
      var out = { _id: id, forceClosed: fc.checked }, bad = null;
      f.main.concat(f.price).forEach(function (k) {
        var t = inputs[k].value.trim().replace(",", "."), n = t === "" ? NaN : Number(t);
        var ok = isFinite(n) && n >= 0;
        if (ok) out[k] = n; else bad = bad || GFIELD(k).label + ": nhập một số từ 0 trở lên.";
        inputs[k].classList.toggle("is-invalid", !ok);
      });
      return { doc: out, bad: bad };
    }
    function check() {
      var v = values();
      errEl.hidden = !v.bad;
      errEl.textContent = v.bad || "";
      saveBtn.disabled = !!v.bad;
    }
    saveBtn.addEventListener("click", function () {
      var v = values();
      if (v.bad) { check(); return; }
      saveBtn.disabled = true;
      call({ action: "guard_save", doc: v.doc }).then(function (j) {
        S.guard.edited = false;
        setGuard(j);
        toast("Đã lưu " + (((GL().services || {})[id] || {}).title || id));
        if (S.current === GUARD) renderMain();
      }, function (e) {
        errEl.hidden = false;
        errEl.textContent = errText(e);
        saveBtn.disabled = false;
      });
    });

    return h("div", { class: "dz-guard__form" },
      h("div", { class: "dz-form" }, mainFlds),
      h("details", { class: "dz-guard__prices" }, h("summary", { text: GL().price || "Giá đơn vị" }),
        h("div", { class: "dz-form" }, priceFlds)),
      h("div", { class: "dz-guard__actions" }, saveBtn), errEl);
  }

  function renderGuard(pane) {
    var L = GL();
    pane.appendChild(h("header", { class: "dz-pane__head" },
      h("h2", { class: "dz-pane__title", text: tableTitle(GUARD) }),
      L.blurb ? h("p", { class: "dz-pane__blurb", text: L.blurb }) : null,
      L.effect ? h("p", { class: "dz-pane__effect" }, h("strong", { text: "Có hiệu lực: " }), L.effect) : null));
    if (!S.guard.loaded) { pane.appendChild(h("p", { class: "dz-loading", text: "Đang tải…" })); return; }
    if (L.note) pane.appendChild(h("div", { class: "dz-notice", id: "guard-note" }, h("span", { text: L.note })));
    pane.appendChild(h("div", { class: "dz-guards" }, GUARD_SERVICES.map(guardCard)));
  }

  // ---------- client gate (Phát hành & bảo trì) ----------

  function TL() { return LABELS[GATE] || {}; }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function fill(t, vars) { return String(t || "").replace(/\{(\w+)\}/g, function (_, k) { return vars[k]; }); }

  // datetime-local holds wall time on this machine; the doc holds UTC.
  function utcToLocalInput(iso) {
    var d = iso ? new Date(iso) : null;
    if (!d || isNaN(d)) return "";
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + "T" + pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }
  function localInputToUtc(v) {
    if (!v) return null;
    var d = new Date(v);
    return isNaN(d) ? undefined : d.toISOString().replace(/\.\d{3}Z$/, "Z");
  }
  function isHttps(s) {
    if (/\s/.test(s)) return false;
    try { return new URL(s).protocol === "https:"; } catch (e) { return false; }
  }

  function loadGate() {
    return call({ action: "gate" }).then(function (j) {
      showBanner(null);
      // Re-render only on change: the poll would otherwise reset focus every 15 s.
      var before = JSON.stringify([S.gate.loaded, S.gate.exists, S.gate.doc]);
      setGate(j);
      if (S.current === GATE && JSON.stringify([true, S.gate.exists, S.gate.doc]) !== before) renderMain();
    }, function (e) { showBanner(errText(e), loadGate); });
  }

  function setGate(j) {
    S.gate.doc = j.doc;
    S.gate.exists = !!j.exists;
    S.gate.loaded = true;
  }

  function loadHubBuild() {
    return fetch(HUB_VERSION_URL, { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (j) {
        S.gate.hubBuild = j && Number.isInteger(j.build) && j.build >= 0 ? j.build : null;
        if (S.gate.onHubBuild) S.gate.onHubBuild();
      });
  }

  // Saves the whole doc: the server copy with one part replaced, so a save never carries the other card's unsaved edits.
  function saveGateDoc(part) {
    return call({ action: "gate_save", doc: Object.assign({}, S.gate.doc, part) }).then(function (j) { setGate(j); return j; });
  }

  function gateField(id, label, help, ctl) {
    return h("div", { class: "dz-fld" },
      h("label", { class: "dz-fld__label", for: id, text: label }),
      h("div", { class: "dz-fld__ctl" }, ctl, help ? h("p", { class: "dz-help", text: help }) : null));
  }

  // Message + expected-end fields shared by the maintenance card and every network row.
  function readMsgUntil(msg, until) {
    var u = localInputToUtc(until.value), text = msg.value.trim();
    var bad = text.length > GATE_MSG_MAX ? "Lời nhắn dài " + text.length + " ký tự, tối đa " + GATE_MSG_MAX + "."
      : u === undefined ? "Giờ dự kiến xong không hợp lệ." : null;
    return { message: text, until: u === undefined ? null : u, bad: bad };
  }
  function paintMsgUntil(v, msg, count, utc) {
    count.textContent = msg.value.trim().length + "/" + GATE_MSG_MAX + " ký tự";
    utc.textContent = v.until ? "Lưu là " + v.until.slice(0, 16).replace("T", " ") + " UTC" : "Không đặt giờ";
  }

  function gateMaintCard(paintTop) {
    var L = TL().maint || {}, m = S.gate.doc.maintenance;
    var pill = h("span", { class: "dz-pill", "data-role": "status" });
    var on = h("input", { type: "checkbox", class: "dz-switch", role: "switch", id: "gate-maint", "aria-label": L.on.label });
    var onText = h("span", { class: "dz-switch__text", id: "gate-maint-text" });
    var msg = h("textarea", { class: "dz-input dz-input--area", id: "gate-msg", rows: "3", maxlength: String(GATE_MSG_MAX) });
    msg.value = m.message;
    var count = h("p", { class: "dz-help", id: "gate-msg-count" });
    var until = h("input", { type: "datetime-local", class: "dz-input dz-input--when", id: "gate-until" });
    until.value = utcToLocalInput(m.until);
    var utc = h("p", { class: "dz-help", id: "gate-until-utc" });
    var err = h("p", { class: "dz-guard__err", id: "gate-maint-err", role: "alert", hidden: true });
    var saveBtn = h("button", { class: "btn btn--primary", id: "gate-maint-save", type: "button", text: L.save });

    function paint() {
      var isOn = S.gate.doc.maintenance.on;
      on.checked = isOn;
      onText.textContent = isOn ? "Bật" : "Tắt";
      pill.textContent = isOn ? L.status.on : L.status.off;
      pill.className = "dz-pill " + (isOn ? "dz-pill--closed" : "dz-pill--open");
      paintTop();
    }
    function values() {
      return readMsgUntil(msg, until);
    }
    function check() {
      var v = values();
      paintMsgUntil(v, msg, count, utc);
      err.hidden = !v.bad;
      err.textContent = v.bad || "";
      saveBtn.disabled = !!v.bad;
      return v;
    }
    function edited() { S.gate.dirty.maint = true; check(); }
    msg.addEventListener("input", edited);
    until.addEventListener("input", edited);
    until.addEventListener("change", edited);

    function send(want, done) {
      var v = check();
      if (v.bad) { paint(); return; }
      on.disabled = true; saveBtn.disabled = true;
      saveGateDoc({ maintenance: { on: want, message: v.message, until: v.until } }).then(function () {
        S.gate.dirty.maint = false;
        on.disabled = false;
        paint(); check();
        toast(done);
      }, function (e) {
        on.disabled = false; saveBtn.disabled = false;
        paint();
        err.hidden = false;
        err.textContent = errText(e);
      });
    }
    // Instant, like the Online switch; turning maintenance ON locks players out, so it asks first.
    on.addEventListener("change", function () {
      var want = on.checked;
      if (want && !confirm(TL().confirmOn)) { paint(); return; }
      send(want, want ? L.saved.on : L.saved.off);
    });
    saveBtn.addEventListener("click", function () { send(S.gate.doc.maintenance.on, L.saved.msg); });

    paint(); check();
    return h("article", { class: "dz-guard", id: "gate-maint-card" },
      h("header", { class: "dz-guard__head" }, h("h3", { class: "dz-guard__title", text: L.title }), pill),
      h("div", { class: "dz-form dz-form--detail" },
        h("div", { class: "dz-fld" },
          h("label", { class: "dz-fld__label", for: "gate-maint", text: L.on.label }),
          h("div", { class: "dz-fld__ctl" }, h("div", { class: "dz-cell__box" }, on, onText), h("p", { class: "dz-help", text: L.on.help }))),
        gateField("gate-msg", L.message.label, L.message.help, h("div", null, msg, count)),
        gateField("gate-until", L.until.label, L.until.help, h("div", null, until, utc))),
      h("div", { class: "dz-guard__actions" }, saveBtn), err);
  }

  // One row per network switch (EOS, Netcode); one dirty flag and one Save for the whole card.
  function gateNetCard() {
    var L = TL().net || {}, rows = {};
    var err = h("p", { class: "dz-guard__err", id: "gate-net-err", role: "alert", hidden: true });
    var saveBtn = h("button", { class: "btn btn--primary", id: "gate-net-save", type: "button", text: L.save });
    var rowEls = NET_IDS.map(function (id) {
      var P = (L.ids || {})[id] || {}, n = S.gate.doc.netMaintenance[id];
      var on = h("input", { type: "checkbox", class: "dz-switch", role: "switch", id: "gate-net-" + id, "aria-label": P.label });
      on.checked = n.on;
      var onText = h("span", { class: "dz-switch__text", id: "gate-net-" + id + "-text", text: n.on ? "Bật" : "Tắt" });
      var msg = h("textarea", { class: "dz-input dz-input--area", id: "gate-net-" + id + "-msg", rows: "2", maxlength: String(GATE_MSG_MAX) });
      msg.value = n.message;
      var count = h("p", { class: "dz-help", id: "gate-net-" + id + "-count" });
      var until = h("input", { type: "datetime-local", class: "dz-input dz-input--when", id: "gate-net-" + id + "-until" });
      until.value = utcToLocalInput(n.until);
      var utc = h("p", { class: "dz-help", id: "gate-net-" + id + "-utc" });
      rows[id] = { on: on, onText: onText, msg: msg, until: until, count: count, utc: utc };
      on.addEventListener("change", function () { onText.textContent = on.checked ? "Bật" : "Tắt"; edited(); });
      msg.addEventListener("input", edited);
      until.addEventListener("input", edited);
      until.addEventListener("change", edited);
      return h("section", { class: "dz-form dz-form--detail", id: "gate-net-row-" + id },
        h("h4", { class: "dz-guard__title", text: P.label }),
        h("div", { class: "dz-fld" },
          h("label", { class: "dz-fld__label", for: "gate-net-" + id, text: L.on.label }),
          h("div", { class: "dz-fld__ctl" }, h("div", { class: "dz-cell__box" }, on, onText), P.help ? h("p", { class: "dz-help", text: P.help }) : null)),
        gateField("gate-net-" + id + "-msg", L.message.label, L.message.help, h("div", null, msg, count)),
        gateField("gate-net-" + id + "-until", L.until.label, L.until.help, h("div", null, until, utc)));
    });
    function values() {
      var out = {}, bad = null;
      NET_IDS.forEach(function (id) {
        var r = rows[id], v = readMsgUntil(r.msg, r.until);
        paintMsgUntil(v, r.msg, r.count, r.utc);
        if (v.bad && !bad) bad = ((L.ids || {})[id] || {}).label + ": " + v.bad;
        out[id] = { on: r.on.checked, message: v.message, until: v.until };
      });
      return { net: out, bad: bad };
    }
    function check() {
      var v = values();
      err.hidden = !v.bad;
      err.textContent = v.bad || "";
      saveBtn.disabled = !!v.bad;
      return v;
    }
    function edited() { S.gate.dirty.net = true; check(); }
    saveBtn.addEventListener("click", function () {
      var v = check();
      if (v.bad) return;
      var turnsOn = NET_IDS.filter(function (id) { return v.net[id].on && !S.gate.doc.netMaintenance[id].on; });
      if (turnsOn.length && !confirm(fill(L.confirmOn, { names: turnsOn.map(function (id) { return L.ids[id].label; }).join(", ") }))) return;
      saveBtn.disabled = true;
      saveGateDoc({ netMaintenance: v.net }).then(function () {
        S.gate.dirty.net = false;
        check();
        toast(L.saved);
      }, function (e) {
        saveBtn.disabled = false;
        err.hidden = false;
        err.textContent = errText(e);
      });
    });
    check();
    return h("article", { class: "dz-guard", id: "gate-net-card" },
      h("header", { class: "dz-guard__head" }, h("h3", { class: "dz-guard__title", text: L.title })),
      L.note ? h("p", { class: "dz-guard__note", text: L.note }) : null,
      h("div", null, rowEls),
      h("div", { class: "dz-guard__actions" }, saveBtn), err);
  }

  function gateBuildCard() {
    var L = TL().build || {}, doc = S.gate.doc, inputs = {}, stores = {};
    var err = h("p", { class: "dz-guard__err", id: "gate-build-err", role: "alert", hidden: true });
    var saveBtn = h("button", { class: "btn btn--primary", id: "gate-build-save", type: "button", text: L.save });
    var hub = h("span", { class: "dz-gate__hub", id: "gate-hub-build" });

    function edited() { S.gate.dirty.build = true; check(); }
    var buildFlds = GATE_PLATFORMS.map(function (p) {
      var P = L.platforms[p];
      var inp = h("input", { class: "dz-input dz-input--num", id: "gate-min-" + p, type: "text", inputmode: "numeric", autocomplete: "off" });
      inp.value = String(doc.minBuild[p]);
      inp.addEventListener("input", edited);
      inputs[p] = inp;
      return gateField(inp.id, P.label, P.help, h("div", { class: "dz-cell__box dz-gate__row" }, inp, p === "webgl" ? hub : null));
    });
    var storeFlds = GATE_STORES.map(function (p) {
      var P = L.stores[p];
      var inp = h("input", { class: "dz-input", id: "gate-store-" + p, type: "url", autocomplete: "off", placeholder: "https://…" });
      inp.value = doc.storeUrls[p];
      inp.addEventListener("input", edited);
      stores[p] = inp;
      return gateField(inp.id, P.label, P.help, inp);
    });

    // Client pre-check so a typo never costs a round trip; the proxy repeats the same rules except the hub build.
    function values() {
      var minBuild = {}, storeUrls = {}, bad = null;
      GATE_PLATFORMS.forEach(function (p) {
        var t = inputs[p].value.trim(), ok = /^\d+$/.test(t) && Number(t) <= GATE_BUILD_MAX;
        if (ok) minBuild[p] = Number(t);
        else bad = bad || L.platforms[p].label + ": nhập số nguyên từ 0 đến " + GATE_BUILD_MAX + ".";
        inputs[p].classList.toggle("is-invalid", !ok);
      });
      var hb = S.gate.hubBuild;
      if (typeof hb === "number" && minBuild.webgl > hb) {
        bad = bad || fill(L.overHub, { min: minBuild.webgl, hub: hb });
        inputs.webgl.classList.add("is-invalid");
      }
      GATE_STORES.forEach(function (p) {
        var t = stores[p].value.trim(), ok = t === "" || isHttps(t);
        if (ok) storeUrls[p] = t;
        else bad = bad || L.stores[p].label + ": để trống hoặc dán link bắt đầu bằng https://.";
        stores[p].classList.toggle("is-invalid", !ok);
      });
      return { minBuild: minBuild, storeUrls: storeUrls, bad: bad };
    }
    function check() {
      var hb = S.gate.hubBuild;
      hub.textContent = L.hub.label + ": " + (hb === undefined ? L.hub.loading : hb === null ? L.hub.none : String(hb));
      var v = values();
      err.hidden = !v.bad;
      err.textContent = v.bad || "";
      saveBtn.disabled = !!v.bad;
      return v;
    }
    S.gate.onHubBuild = check;
    saveBtn.addEventListener("click", function () {
      var v = check();
      if (v.bad) return;
      saveBtn.disabled = true;
      saveGateDoc({ minBuild: v.minBuild, storeUrls: v.storeUrls }).then(function () {
        S.gate.dirty.build = false;
        check();
        toast(L.saved);
      }, function (e) {
        err.hidden = false;
        err.textContent = errText(e);
        saveBtn.disabled = false;
      });
    });

    check();
    return h("article", { class: "dz-guard", id: "gate-build-card" },
      h("header", { class: "dz-guard__head" }, h("h3", { class: "dz-guard__title", text: L.title })),
      h("p", { class: "dz-guard__note", text: L.note }),
      h("div", { class: "dz-form dz-form--detail" }, buildFlds, storeFlds),
      h("div", { class: "dz-guard__actions" }, saveBtn), err);
  }

  function renderGate(pane) {
    var L = TL();
    pane.appendChild(h("header", { class: "dz-pane__head" },
      h("h2", { class: "dz-pane__title", text: tableTitle(GATE) }),
      L.blurb ? h("p", { class: "dz-pane__blurb", text: L.blurb }) : null,
      L.effect ? h("p", { class: "dz-pane__effect" }, h("strong", { text: "Có hiệu lực: " }), L.effect) : null));
    S.gate.onHubBuild = null;
    if (!S.gate.loaded) { pane.appendChild(h("p", { class: "dz-loading", text: "Đang tải…" })); return; }
    var missing = h("div", { class: "dz-notice", id: "gate-missing" }, h("span", { text: L.missing }));
    var onNote = h("div", { class: "dz-notice dz-notice--warn", id: "gate-on-note", role: "status" }, h("span", { text: L.onNote }));
    function paintTop() {
      onNote.hidden = !S.gate.doc.maintenance.on;
      missing.hidden = S.gate.exists;
    }
    pane.appendChild(missing);
    pane.appendChild(onNote);
    pane.appendChild(h("div", { class: "dz-gate" }, gateMaintCard(paintTop), gateNetCard(), gateBuildCard()));
  }

  // ---------- review & save ----------

  function plainChange(n, d) {
    var docs = baseline(n);
    var settings = isSettings(docs);
    var meta = rowMeta(n, d._id, d.path);
    var doc = (S.tables[n].draft.filter(function (x) { return x._id === d._id; })[0]) || { _id: d._id };
    var sec = settings ? null : sectionOfField(n, S.tables[n].draft, d.path[0], d._id);
    // A value inside a list item is named by that item (quest text, else its id), not just by its column.
    var at = -1;
    d.path.forEach(function (k, i) { if (at < 0 && isNum(k)) at = i; });
    var item = at < 0 ? null : getAt(doc, d.path.slice(0, at + 1)) || getAt(baseDoc(n, d._id), d.path.slice(0, at + 1));
    var listConf = at > 0 ? rawLabel(n, d.path.slice(0, at)) : null;
    var itemName = isObj(item) ? (item.text || item.id || (listConf && listConf.rowLabel ? listConf.rowLabel.replace("{1}", Number(d.path[at]) + 1) : "Dòng " + (Number(d.path[at]) + 1))) + " · " : "";
    // A section with `group` (rows of one theme…) names the group first: rows of two sections may share a title.
    return (settings ? "" : (sec && sec.group ? sec.group + " · " : "") + rowTitle(n, doc, sec) + " · ") + itemName + meta.label + ": " +
      fmtVal(d.before, meta) + " → " + fmtVal(d.after, meta);
  }

  function openReview() {
    var n = tableOf(S.current), t = S.tables[n], dlg = $("dz-dialog");
    var diff = changes(n), missing = isMissing(n);
    var primary = h("button", { class: "btn btn--primary", id: "btn-save", type: "button", disabled: true,
      text: ON_LIVE ? "Lưu lên " + ENV_NAME : !diff.length && missing ? "Tạo bảng trên GameSpark" : "Lưu lên GameSpark (DEV)" });
    var status = h("p", { class: "dz-dialog__status", id: "dz-dry", text: "Đang kiểm tra với GameSpark…" });
    var list = h("ul", { class: "dz-changes", id: "dz-changes" });
    diff.forEach(function (d) { list.appendChild(h("li", { text: plainChange(n, d) })); });
    dlg.textContent = "";
    dlg.appendChild(h("h2", { id: "dz-dialog-title", text: "Xem lại: " + tableTitle(n) }));
    if (missing) dlg.appendChild(h("p", { class: "dz-help", text: "Bảng này sẽ được tạo mới trên GameSpark (" + ENV_LABEL + ")." }));
    dlg.appendChild(diff.length ? list : h("p", { class: "dz-help", text: "Không sửa số nào, dùng nguyên số gốc trong game." }));
    dlg.appendChild(status);
    dlg.appendChild(h("div", { class: "dz-dialog__actions" },
      h("button", { class: "btn btn--ghost", id: "btn-back", type: "button", text: "Quay lại", onclick: function () { dlg.close(); } }), primary));
    if (!dlg.open) dlg.showModal();

    // Nhãn `takesOver`: tạo bảng là bảng thắng số gốc của server từ lúc đó, nên phải tích xác nhận có tên môi trường thì nút mới bấm được.
    var takesOver = missing ? (LABELS[n] || {}).takesOver : null, musts = [];
    if (takesOver) {
      var onTick = h("input", { type: "checkbox", id: "dz-takes-over" });
      musts.push(onTick);
      status.after(h("label", { class: "dz-help", for: "dz-takes-over" }, onTick, " Tôi hiểu: từ lúc lưu, app mới trên " + ENV_LABEL + " dùng " + takesOver + " theo bảng này, không theo số gốc của server nữa."));
    }
    // Thư báo bản mới: chặn quay ở nền tảng chưa có bản mới trên store là người chơi bị nhắc cập nhật mà không có gì để tải.
    if (n === MAIL) gatesTurnedOn(baseline(n), t.draft).forEach(function (g, i) {
      var tick = h("input", { type: "checkbox", id: "dz-gate-confirm-" + i, "data-gate-confirm": g.add.join(",") });
      musts.push(tick);
      status.after(h("label", { class: "dz-mail__must", for: tick.id }, tick, " " + ENV_LABEL + ": gửi thư \"" + g.id + "\" xong là app cũ (" + mailGateNames(g.add) +
        ") không quay được nhân vật tới khi cập nhật. Chỉ bấm khi CẢ HAI store đã có bản mới."));
    });
    var dryOk = false, wake = function () { primary.disabled = !dryOk || musts.some(function (x) { return !x.checked; }); };
    musts.forEach(function (x) { x.addEventListener("change", wake); });

    var payload = function (dry) { return { action: "save", table: n, docs: stripDefs(n, t.draft, t.raw), baseHash: t.remote.hash, dryRun: dry }; };
    call(payload(true)).then(function (j) {
      var c = j.counts || {};
      if (ON_LIVE) {
        // LIVE: the server's own cell-by-cell diff, and an explicit tick before the save button wakes up.
        status.textContent = "GameSpark báo: " + ENV_NAME + " sẽ đổi " + (j.cells || []).length + " ô.";
        var cells = h("ul", { class: "dz-changes", id: "dz-live-cells" });
        (j.cells || []).forEach(function (x) { cells.appendChild(h("li", { text: x.p + ": " + x.from + " → " + x.to })); });
        var tick = h("input", { type: "checkbox", id: "dz-live-confirm" });
        status.after(cells, h("label", { class: "dz-help", for: "dz-live-confirm" }, tick,
          " Tôi đã xem các ô trên, lưu lên " + ENV_NAME + (ENV === "staging" ? " (bản chờ duyệt thấy sau tối đa 10 giây)" : " (người chơi thật thấy sau tối đa 10 giây)")));
        tick.addEventListener("change", function () { dryOk = tick.checked && (j.cells || []).length > 0; wake(); });
        return;
      }
      status.textContent = "GameSpark báo: thêm " + (c.insert || 0) + " · sửa " + (c.update || 0) +
        " · xoá " + (c.delete || 0) + " · giữ nguyên " + (c.unchanged || 0) + " dòng.";
      dryOk = true; wake();
    }, function (e) { dryFailed(e, dlg, status); });

    primary.addEventListener("click", function () {
      primary.disabled = true;
      status.textContent = "Đang lưu…";
      call(payload(false)).then(function () {
        dlg.close();
        toast(ON_LIVE ? "Đã lưu lên " + ENV_NAME : "Đã lưu lên GameSpark (DEV)");
        return call({ action: "get", table: n }).then(function (j) {
          setRemote(n, { exists: j.exists, docs: j.docs, hash: j.hash });
          renderMain(); updateBar(); updateNav();
        });
      }).catch(function (e) { dryFailed(e, dlg, status); });
    });
  }

  function dryFailed(e, dlg, status) {
    if (e.code === "CONFLICT") {
      dlg.close();
      var cur = e.body && e.body.current;
      markConflict(tableOf(S.current), cur ? { exists: cur.exists, docs: cur.docs, hash: cur.hash } : null);
      return;
    }
    status.textContent = errText(e);
    status.classList.add("is-error");
  }

  // ---------- skins tab (cd_live_config/skins) ----------

  // Same limits and messages as skinImageError in supabase/functions/gs-design/core.js (the proxy checks again before it stores).
  var SKIN_MAX_BYTES = 512 * 1024, SKIN_MAX_SIDE = 2048, SKIN_MAX_FRAMES = 32;
  // Owner turned art upload off (art ships in the game build). false hides the still/walk/VFX/full-art editors; stored art fields stay in the docs untouched.
  // Tests force it on with window.__SKIN_ART_UPLOAD_FORCE = true before the page loads.
  var SKIN_ART_UPLOAD = window.__SKIN_ART_UPLOAD_FORCE === true;
  var SKIN_FULL_MAX_BYTES = 6 * 1024 * 1024, SKIN_FULL_MAX_SIDE = 4096, SKIN_VFX_MAX_FRAMES = 64;
  // Skill VFX of a skin: up to 8 named parts (brain plan 21 contract). A part with a name only is "cast"-style default: no field means the default.
  var SKIN_VFX_MAX_PARTS = 8, SKIN_VFX_NAME_RE = /^[a-z0-9_]{1,16}$/;
  var SKIN_VFX_ON = ["skill", "skillEnd", "frame", "always"], SKIN_VFX_PLAY = ["once", "loopSkill", "loop"], SKIN_VFX_ANCHOR = ["feet", "body", "head"];
  var SKIN_VFX_LAYERS = ["underDecor", "floor", "behind", "front", "top"];
  var SKIN_ID_RE = /^[a-z0-9_]{2,24}$/;
  var SKIN_CURS = ["gold", "gem", "ticketX", "paidGem"];
  var VN_OFFSET = 7 * 3600e3;

  // { w, h } from a PNG's IHDR, or null when the bytes are not a PNG.
  function pngSize(bytes) {
    var sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    if (!bytes || bytes.length < 33 || sig.some(function (b, i) { return bytes[i] !== b; })) return null;
    var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (dv.getUint32(12) !== 0x49484452) return null;
    return { w: dv.getUint32(16), h: dv.getUint32(20) };
  }

  function skinImageError(kind, n, bytes, size) {
    if (["still", "walk", "vfx", "fullart", "fullbg"].indexOf(kind) < 0) return "kind \"" + kind + "\" không hợp lệ, chỉ nhận still, walk, vfx, fullart, fullbg.";
    if (!size) return "Tệp không phải ảnh PNG.";
    var full = kind === "fullart" || kind === "fullbg";
    var maxBytes = full ? SKIN_FULL_MAX_BYTES : SKIN_MAX_BYTES, maxSide = full ? SKIN_FULL_MAX_SIDE : SKIN_MAX_SIDE;
    if (bytes > maxBytes) return "Ảnh nặng " + (full ? (bytes / 1048576).toFixed(1) + " MB" : Math.ceil(bytes / 1024) + " KB") + ", tối đa " + (full ? maxBytes / 1048576 + " MB" : maxBytes / 1024 + " KB") + ".";
    if (!size.w || !size.h || size.w > maxSide || size.h > maxSide) return "Ảnh " + size.w + "×" + size.h + " px, mỗi cạnh tối đa " + maxSide + " px" + (full ? " (GPU máy yếu không vẽ được ảnh lớn hơn 4096)" : "") + ".";
    if ((kind === "still" || kind === "walk") && size.h % 2) return "Ảnh cao " + size.h + " px, phải chia hết cho 2 (2 hàng: nhìn thẳng và lật).";
    if (kind === "walk" || kind === "vfx") {
      var max = kind === "vfx" ? SKIN_VFX_MAX_FRAMES : SKIN_MAX_FRAMES;
      if (!(Number.isInteger(n) && n >= 1 && n <= max)) return "Số khung n là " + JSON.stringify(n) + ", phải là số nguyên từ 1 đến " + max + ".";
      if (size.w % n) return "Ảnh rộng " + size.w + " px không chia hết cho " + n + " khung.";
    }
    return null;
  }

  function vnToInput(ms) { return ms ? new Date(ms + VN_OFFSET).toISOString().slice(0, 16) : ""; }
  function inputToVn(v) { var t = v ? Date.parse(v + ":00Z") : NaN; return isNaN(t) ? 0 : t - VN_OFFSET; }
  function vnText(ms) { return ms ? new Date(ms + VN_OFFSET).toISOString().slice(0, 16).replace("T", " ") + " giờ VN" : "không giới hạn"; }

  function b64(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }

  // Rows of a table by name for a dropdown: id + the field a label names (choicesFrom: { table, field, empty }).
  function choicesFor(cf) {
    var t = S.tables[cf.table];
    var src = t && t.draft ? t.draft : (DEFAULTS[cf.table] || []);
    var out = cf.empty ? [{ v: "", label: cf.empty }] : [];
    src.forEach(function (d) {
      var nm = d[cf.field || "name"];
      out.push({ v: d._id, label: nm ? nm + " (" + d._id + ")" : d._id });
    });
    return out;
  }

  // Raise the ver of a skin whose image changed against what is saved, so phones fetch the new picture; back to the saved ver when undone.
  function skinSyncVer(table, doc) {
    var base = baseline(table).filter(function (d) { return d._id === doc._id; })[0];
    if (!base) { doc.ver = doc.ver || 1; return; }
    var img = function (d, k) { return d[k] ? d[k].sha256 + "|" + (d[k].n || "") : ""; };
    var vf = function (d) { return JSON.stringify(Object.keys(d.vfx || {}).sort().map(function (k) { return [k, d.vfx[k] && d.vfx[k].sha256, d.vfx[k] && d.vfx[k].n]; })); };
    var changed = img(doc, "still") !== img(base, "still") || img(doc, "walk") !== img(base, "walk") || img(doc, "fullArt") !== img(base, "fullArt") || img(doc, "fullBg") !== img(base, "fullBg") || vf(doc) !== vf(base);
    doc.ver = (base.ver || 1) + (changed ? 1 : 0);
  }

  // Checks that need the whole row (a cell alone cannot know): writes into the same error map the cells and the save button read.
  function skinErrors(table, doc) {
    var errs = S.errors[table] = S.errors[table] || {}, id = doc._id;
    var put = function (p, msg) { var k = id + SEP + p; if (msg) errs[k] = msg; else delete errs[k]; };
    put("name", typeof doc.name === "string" && doc.name.trim() ? null : "Nhập tên skin.");
    put("crew", doc.crew ? null : "Chọn xác mặc được skin này.");
    put("until", doc.from && doc.until && doc.until <= doc.from ? "Ngừng bán phải sau giờ bắt đầu bán." : null);
    var seen = {};
    (doc.price || []).forEach(function (p, i) {
      put("price." + i + ".cur", seen[p.cur] ? "Loại tiền này đã có giá ở dòng trên." : null);
      seen[p.cur] = 1;
    });
    var noImg = doc.vfx && Object.keys(doc.vfx).filter(function (n) { return !doc.vfx[n].url; })[0];
    put("vfx", (doc.vfx && skinVfxRule(doc.vfx)) || (noImg ? "Phần VFX \"" + noImg + "\" chưa có ảnh: tải ảnh lên hoặc gỡ phần này." : null));
  }

  function skinAddBar(table, docs) {
    var input = h("input", { type: "text", class: "dz-input", id: "dz-skin-new", autocomplete: "off", placeholder: "mã skin, vd bao_lady", "aria-label": "Mã skin mới", maxlength: "24" });
    var err = h("p", { class: "dz-cell__err", id: "dz-skin-new-err", hidden: true });
    var btn = h("button", { class: "btn btn--primary btn--sm", id: "btn-skin-add", type: "button", text: "+ Thêm skin" });
    btn.addEventListener("click", function () {
      var id = input.value.trim(), msg = null;
      if (!SKIN_ID_RE.test(id)) msg = "Mã chỉ gồm chữ thường không dấu, số và dấu _, 2 đến 24 ký tự.";
      var crews = (S.tables.crew && S.tables.crew.draft) || DEFAULTS.crew || [];
      if (!msg && crews.some(function (c) { return c._id === id; })) msg = "Mã này trùng mã xác gốc (" + id + "). Đặt mã khác, vd " + id + "_lady: game dùng mã skin làm mã art nên trùng sẽ xoá hình gốc của xác.";
      if (!msg && docs.some(function (d) { return d._id === id; })) msg = "Đã có skin mã này.";
      err.hidden = !msg;
      if (msg) { err.textContent = msg; return; }
      var order = docs.reduce(function (m, d) { return Math.max(m, d.order || 0); }, 0) + 10;
      var doc = { _id: id, crew: crews[0] ? crews[0]._id : "", name: "", ver: 1, price: [], source: "shop", from: 0, until: 0, order: order, on: false };
      docs.push(doc);
      skinErrors(table, doc);
      renderMain(); updateBar(); updateNav();
    });
    return h("div", { class: "dz-addrow" }, h("label", { class: "dz-fld__label", for: "dz-skin-new", text: "Skin mới" }), input, btn, err,
      h("p", { class: "dz-help", text: "Skin mới được TẮT sẵn và chưa có giá: điền tên, ảnh, giá rồi bật." }));
  }

  // The picture: first row (facing front) of the still, and of the walk strip played frame by frame (n frames, one row of two).
  function skinPreview(doc) {
    var H = 96, box = h("div", { class: "dz-skin__pv" });
    var st = doc.still, wk = doc.walk;
    if (st && st.url && st.w && st.h) {
      var s1 = H / (st.h / 2);
      box.appendChild(h("div", { class: "dz-skin__img", "data-pv": "still", role: "img", "aria-label": "Ảnh đứng",
        style: "width:" + Math.round(st.w * s1) + "px;height:" + H + "px;background-image:url('" + st.url + "');background-size:" + Math.round(st.w * s1) + "px " + Math.round(st.h * s1) + "px" }));
    }
    if (wk && wk.url && wk.w && wk.h && wk.n) {
      var s2 = H / (wk.h / 2), W = Math.round(wk.w * s2), fw = Math.round(W / wk.n);
      box.appendChild(h("div", { class: "dz-skin__img dz-skin__walk", "data-pv": "walk", "data-n": String(wk.n), role: "img", "aria-label": "Ảnh đi bộ",
        style: "width:" + fw + "px;height:" + H + "px;background-image:url('" + wk.url + "');background-size:" + W + "px " + Math.round(wk.h * s2) + "px;" +
          "--walk-w:" + W + "px;animation:dz-walk 0.9s steps(" + wk.n + ") infinite" }));
    }
    var fa = doc.fullArt;
    if (fa && fa.url) box.appendChild(h("img", { class: "dz-skin__full", "data-pv": "fullart", src: fa.url, alt: "Full art", style: "max-height:120px;max-width:160px" }));
    Object.keys(doc.vfx || {}).forEach(function (part) {
      var im = doc.vfx[part];
      if (!(im && im.url && im.w && im.h && im.n)) return;
      var H2 = 64, sc = H2 / im.h, W2 = Math.round(im.w * sc), fw2 = Math.round(W2 / im.n);
      box.appendChild(h("div", { class: "dz-skin__img dz-skin__walk", "data-pv": "vfx:" + part, "data-n": String(im.n), role: "img", "aria-label": "VFX " + part,
        style: "width:" + fw2 + "px;height:" + H2 + "px;background-image:url('" + im.url + "');background-size:" + W2 + "px " + H2 + "px;" +
          "--walk-w:" + W2 + "px;animation:dz-walk 0.9s steps(" + im.n + ") infinite" }));
    });
    if (!box.firstChild) box.appendChild(h("p", { class: "dz-help dz-skin__none", text: "Chưa có ảnh riêng: game dùng art có sẵn trong bản build (art/crew/" + doc._id + "_still)." }));
    return box;
  }

  function dropZone(table, doc, kind, part) {
    // kind: still | walk | vfx (+ part) | fullart | fullbg. The image lives at doc.still / doc.walk / doc.vfx[part] / doc.fullArt / doc.fullBg.
    var key = part ? kind + ":" + part : kind;
    var slot = { still: "still", walk: "walk", fullart: "fullArt", fullbg: "fullBg" }[kind];
    var get = function () { return kind === "vfx" ? (doc.vfx || {})[part] : doc[slot]; };
    var put = function (o) { if (kind === "vfx") { doc.vfx = doc.vfx || {}; doc.vfx[part] = Object.assign({}, doc.vfx[part], o); } else doc[slot] = o; };
    var im = get(), id = doc._id, walk = kind === "walk" || kind === "vfx", full = kind === "fullart" || kind === "fullbg";
    var title = kind === "vfx" ? "Ảnh VFX " + part : kind === "fullart" ? "Full art" : kind === "fullbg" ? "Nền full art" : walk ? "Ảnh đi bộ" : "Ảnh đứng";
    var msg = h("p", { class: "dz-drop__msg", role: "status", "data-msg": key + SEP + id });
    var nIn = walk ? h("input", { type: "text", inputmode: "numeric", class: "dz-input dz-input--num dz-drop__n", "aria-label": "Số khung của ảnh đi bộ",
      "data-n": id + (part ? ":" + part : ""), value: String((im && im.n) || (kind === "vfx" ? 8 : 6)) }) : null;
    var file = h("input", { type: "file", accept: "image/png", class: "dz-drop__file", "data-file": key + SEP + id, "aria-label": "Chọn " + title });
    var info = im && im.url ? im.w + "×" + im.h + " px · " + Math.ceil(im.bytes / 1024) + " KB" + (walk ? " · " + im.n + " khung" : "") : "chưa có ảnh riêng";
    var zone = h("div", { class: "dz-drop", "data-drop": key + SEP + id },
      h("strong", { text: title }),
      h("span", { class: "dz-help", text: kind === "vfx" ? "n cột khung hiệu ứng (một hàng, mỗi khung vuông)" : full ? "Ảnh lớn nền trong suốt (full art) hoặc nền" : walk ? "n cột × 2 hàng (hàng 1 nhìn thẳng, hàng 2 lật)" : "1 cột × 2 hàng (hàng 1 nhìn thẳng, hàng 2 lật)" }),
      h("span", { class: "dz-drop__info", text: info }),
      walk ? h("label", { class: "dz-drop__nl" }, "Số khung ", nIn) : null,
      h("span", { class: "dz-help", text: full ? "PNG, tối đa 6 MB, mỗi cạnh tối đa 4096 px. Kéo thả ảnh vào đây hoặc bấm Chọn." : "PNG, tối đa 512 KB, mỗi cạnh tối đa 2048 px. Kéo thả ảnh vào đây hoặc bấm Chọn." }),
      h("button", { class: "btn btn--sm", type: "button", text: "Chọn ảnh…", onclick: function () { file.click(); } }), file, msg);

    function fail(text) { msg.textContent = text; msg.classList.add("is-error"); }
    function take(f) {
      if (!f) return;
      msg.classList.remove("is-error");
      msg.textContent = "Đang kiểm tra…";
      f.arrayBuffer().then(function (buf) {
        var bytes = new Uint8Array(buf), n = walk ? Number(nIn.value) : 0;
        var bad = skinImageError(kind, n, bytes.length, pngSize(bytes));
        if (bad) { fail(bad); return; }
        msg.textContent = "Đang tải lên…";
        return call({ action: "upload_skin", kind: kind, n: n, data: b64(bytes) }).then(function (r) {
          var o = { url: r.url, sha256: r.sha256, bytes: r.bytes, w: r.w, h: r.h };
          if (walk) o.n = n;
          put(o);
          skinSyncVer(table, doc);
          renderMain(); updateBar(); updateNav();
          toast("Đã tải ảnh lên" + (r.existed ? " (ảnh này đã có sẵn)" : ""));
        }, function (e) { fail(errText(e)); });
      }, function () { fail("Không đọc được tệp."); });
      file.value = "";
    }
    file.addEventListener("change", function () { take(file.files && file.files[0]); });
    ["dragenter", "dragover"].forEach(function (t) { zone.addEventListener(t, function (e) { e.preventDefault(); zone.classList.add("is-over"); }); });
    ["dragleave", "drop"].forEach(function (t) { zone.addEventListener(t, function () { zone.classList.remove("is-over"); }); });
    zone.addEventListener("drop", function (e) { e.preventDefault(); take(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]); });
    if (walk && im && im.url) {
      // Changing n on an image already uploaded only re-reads the same picture in more or fewer columns.
      nIn.addEventListener("change", function () {
        var n = Number(nIn.value), bad = skinImageError(kind, n, im.bytes, { w: im.w, h: im.h });
        if (bad) { fail(bad); nIn.value = String(im.n); return; }
        msg.classList.remove("is-error"); msg.textContent = "";
        put(Object.assign({}, im, { n: n }));
        skinSyncVer(table, doc);
        renderMain(); updateBar(); updateNav();
      });
    }
    return zone;
  }

  function skinCard(table, doc) {
    var id = doc._id;
    if (!Array.isArray(doc.price)) doc.price = [];
    skinErrors(table, doc);
    var C = function (p) { return cell(table, id, doc, p, getAt(doc, p), fieldMeta(table, p)); };
    var fld = function (key, ctl, cls) {
      var m = fieldMeta(table, [key]);
      return h("div", { class: "dz-skin__f" + (cls ? " " + cls : ""), "data-f": key }, h("span", { class: "dz-skin__lbl", text: m.label }), ctl, m.help ? h("p", { class: "dz-help", text: m.help }) : null);
    };
    var timeCell = function (key) {
      var meta = fieldMeta(table, [key]);
      var input = h("input", { type: "datetime-local", class: "dz-input dz-input--when", "aria-label": meta.label });
      input.value = vnToInput(doc[key] || 0);
      var w = h("div", { class: "dz-cell", "data-k": id + SEP + key },
        h("div", { class: "dz-cell__box" }, input, h("span", { class: "dz-unit", text: "giờ VN" })),
        h("div", { class: "dz-cell__old", hidden: true }), h("div", { class: "dz-cell__err", hidden: true }));
      w._meta = meta;
      input.addEventListener("input", function () { doc[key] = inputToVn(input.value); skinErrors(table, doc); onEdit(); });
      return w;
    };
    var price = h("div", { class: "dz-skin__price" });
    doc.price.forEach(function (p, i) {
      price.appendChild(h("div", { class: "dz-skin__prow", "data-price": id + SEP + i }, C(["price", String(i), "cur"]), C(["price", String(i), "amount"]),
        h("button", { class: "btn btn--sm", type: "button", text: "Xoá", "data-del-price": id + SEP + i, title: "Bỏ giá này",
          onclick: function () {
            doc.price.splice(i, 1);
            var errs = S.errors[table], pre = id + SEP + "price.";
            Object.keys(errs).forEach(function (k) { if (k.indexOf(pre) === 0) delete errs[k]; });
            renderMain(); updateBar(); updateNav();
          } })));
    });
    price.appendChild(h("button", { class: "btn btn--sm", type: "button", text: "+ Thêm giá", "data-add-price": id, onclick: function () {
      var free = SKIN_CURS.filter(function (c) { return !doc.price.some(function (p) { return p.cur === c; }); })[0];
      if (!free) { toast("Đã có giá đủ 4 loại tiền"); return; }
      doc.price.push({ cur: free, amount: 100 });
      renderMain(); updateBar(); updateNav();
    } }));
    var baseHas = baseline(table).some(function (d) { return d._id === id; });
    var head = h("header", { class: "dz-skin__head" },
      h("h3", { class: "dz-skin__title", text: doc.name || "(chưa đặt tên)" }),
      h("code", { class: "dz-skin__id", text: id }),
      h("span", { class: "dz-chip " + (doc.on ? "dz-chip--live" : "dz-chip--missing"), text: doc.on ? "Đang bán" : "Tắt" }),
      !baseHas ? h("button", { class: "btn btn--sm dz-skin__drop", type: "button", text: "Bỏ", "data-drop-skin": id, title: "Bỏ skin mới thêm này (chưa lưu)",
        onclick: function () {
          var docs = S.tables[table].draft;
          docs.splice(docs.indexOf(doc), 1);
          var errs = S.errors[table], pre = id + SEP;
          Object.keys(errs).forEach(function (k) { if (k.indexOf(pre) === 0) delete errs[k]; });
          renderMain(); updateBar(); updateNav();
        } }) : null);
    var nameCell = C(["name"]), crewCell = C(["crew"]);
    var nameIn = nameCell.querySelector("input");
    if (nameIn) nameIn.addEventListener("input", function () { skinErrors(table, doc); updateMarks(); });
    var crewSel = crewCell.querySelector("select");
    if (crewSel) crewSel.addEventListener("change", function () { skinErrors(table, doc); updateMarks(); });
    return h("article", { class: "dz-skin", "data-id": id },
      head,
      h("div", { class: "dz-skin__body" + (SKIN_ART_UPLOAD ? "" : " dz-skin__body--noart") },
        SKIN_ART_UPLOAD ? h("div", { class: "dz-skin__left" }, skinPreview(doc), h("p", { class: "dz-help", text: "Phiên bản ảnh " + (doc.ver || 1) })) : null,
        h("div", { class: "dz-skin__right" },
          h("div", { class: "dz-skin__grid" },
            fld("name", nameCell), fld("crew", crewCell), fld("source", C(["source"])), fld("on", C(["on"])),
            fld("from", timeCell("from")), fld("until", timeCell("until")), fld("order", C(["order"])), fld("price", price, "dz-skin__f--wide")),
          SKIN_ART_UPLOAD ? h("div", { class: "dz-skin__drops" }, dropZone(table, doc, "still"), dropZone(table, doc, "walk")) : null,
          SKIN_ART_UPLOAD ? skinVfxSection(table, doc) : null, SKIN_ART_UPLOAD ? skinFullArtSection(table, doc) : null,
          SKIN_ART_UPLOAD ? null : h("p", { class: "dz-help", "data-skin-art-note": id, text: "Art của skin nằm trong bản build của game, không tải ảnh lên ở đây." }))));
  }

  var skinOpen = {};   // sections opened by the designer (kept out of the doc so it never reaches a save)

  // Same rules and messages as skinVfxRule in supabase/functions/gs-design/core.js (the proxy checks again before it stores).
  function skinVfxRule(vfx) {
    var isI = function (v) { return typeof v === "number" && Number.isInteger(v); }, isN = function (v) { return typeof v === "number" && isFinite(v); };
    var parts = Object.keys(vfx);
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i], p = vfx[part], nm = "vfx." + part;
      if (!p || typeof p !== "object") return nm + " không phải object.";
      var bad = null;
      ["dx", "dy"].forEach(function (k) { if (!bad && p[k] !== undefined && !(isN(p[k]) && p[k] >= -480 && p[k] <= 480)) bad = nm + "." + k + " là " + JSON.stringify(p[k]) + ", phải là số từ -480 đến 480."; });
      if (bad) return bad;
      if (p.size !== undefined && !(isN(p.size) && p.size > 0 && p.size <= 960)) return nm + ".size là " + JSON.stringify(p.size) + ", phải là số lớn hơn 0 và tối đa 960.";
      if (p.order !== undefined && !(isI(p.order) && p.order >= 0 && p.order <= 99)) return nm + ".order là " + JSON.stringify(p.order) + ", phải là số nguyên từ 0 đến 99.";
      ["follow", "flip", "glow"].forEach(function (k) { if (!bad && p[k] !== undefined && typeof p[k] !== "boolean") bad = nm + "." + k + " là " + JSON.stringify(p[k]) + ", phải là true hoặc false."; });
      if (bad) return bad;
      if (p.anchor !== undefined && SKIN_VFX_ANCHOR.indexOf(p.anchor) < 0) return nm + ".anchor là " + JSON.stringify(p.anchor) + ", chỉ nhận " + SKIN_VFX_ANCHOR.join(", ") + ".";
      if (p.layer !== undefined && SKIN_VFX_LAYERS.indexOf(p.layer) < 0) return nm + ".layer là " + JSON.stringify(p.layer) + ", chỉ nhận " + SKIN_VFX_LAYERS.join(", ") + ".";
      if (p.play !== undefined && SKIN_VFX_PLAY.indexOf(p.play) < 0) return nm + ".play là " + JSON.stringify(p.play) + ", chỉ nhận " + SKIN_VFX_PLAY.join(", ") + ".";
      var st = p.start;
      if (st !== undefined && (!st || typeof st !== "object")) return nm + ".start không phải object.";
      var on = st ? st.on : "skill";
      if (SKIN_VFX_ON.indexOf(on) < 0) return nm + ".start.on là " + JSON.stringify(on) + ", chỉ nhận " + SKIN_VFX_ON.join(", ") + ".";
      if (on === "skill" && st && st.at !== undefined && !(isN(st.at) && st.at >= 0)) return nm + ".start.at là " + JSON.stringify(st.at) + ", phải là số từ 0 (giây).";
      if (on === "skillEnd" && !(isN(st.before) && st.before >= 0)) return nm + ".start.before là " + JSON.stringify(st.before) + ", phải là số từ 0 (giây).";
      if ((p.layer === "behind" || p.layer === "front") && p.follow !== true) return nm + ": lớp " + p.layer + " chỉ dùng khi bật follow (bám theo người).";
      var play = p.play || (on === "always" ? "loop" : "once");
      if (on === "always" && p.follow !== true) return nm + ": bắt đầu \"luôn hiện\" bắt buộc bật follow (bám theo người).";
      if (on === "always" && play !== "loop") return nm + ": bắt đầu \"luôn hiện\" bắt buộc play là loop.";
      if (play === "loop" && on !== "always") return nm + ": play loop chỉ đi với bắt đầu \"luôn hiện\".";
      if (on === "frame") {
        var t = vfx[st.of];
        if (typeof st.of !== "string" || !Object.prototype.hasOwnProperty.call(vfx, st.of)) return nm + ".start.of là " + JSON.stringify(st.of) + ", không có phần VFX nào tên đó.";
        if (st.of === part) return nm + ".start.of trỏ về chính nó.";
        if (t && t.start && t.start.on === "always") return nm + ".start.of là \"" + st.of + "\" đang luôn hiện, không có khung để chờ.";
        if (!isI(st.frame) || st.frame < 0) return nm + ".start.frame là " + JSON.stringify(st.frame) + ", phải là số nguyên từ 0.";
        if (t && isI(t.n) && st.frame >= t.n) return nm + ".start.frame " + st.frame + " vượt số khung (" + t.n + ") của \"" + st.of + "\".";
      }
    }
    for (var j = 0; j < parts.length; j++) {
      var seen = [];
      for (var k = parts[j]; vfx[k] && vfx[k].start && vfx[k].start.on === "frame"; k = vfx[k].start.of) {
        if (seen.indexOf(k) >= 0) return "vfx." + parts[j] + ": các phần chờ khung của nhau thành vòng (" + seen.join(" → ") + ").";
        seen.push(k);
      }
    }
    return null;
  }

  // Parts bottom to top: underDecor, [Sàn row], floor, behind, [Nhân vật row], front, top. Within a layer by order.
  // List position -> layer: below "Sàn" = underDecor; between "Sàn" and "Nhân vật" = floor until the first part that follows the hero,
  // then behind (a part that does not follow cannot sit above a behind part: no layer fits); above "Nhân vật" = front while parts follow,
  // top from the first part that does not follow. order = index inside the layer.
  function vfxRows(vfx) {
    var rank = function (n) { return SKIN_VFX_LAYERS.indexOf(vfx[n].layer || "floor"); };
    var names = Object.keys(vfx).sort(function (a, b) { return rank(a) - rank(b) || (vfx[a].order || 0) - (vfx[b].order || 0); });
    var rows = [], put = function (mark, upTo) { names.filter(function (n) { return rank(n) <= upTo; }).forEach(function (n) { if (rows.indexOf(n) < 0) rows.push(n); }); rows.push(mark); };
    put("@floor", 0); put("@char", 2);
    names.forEach(function (n) { if (rows.indexOf(n) < 0) rows.push(n); });
    return rows;
  }
  // Writes layer + order into vfx from rows (bottom to top). Returns an error text (and writes nothing) when a part has no legal layer.
  function vfxApplyRows(vfx, rows) {
    var region = 0, cur = "underDecor", count = {}, out = {};
    for (var i = 0; i < rows.length; i++) {
      var n = rows[i];
      if (n === "@floor") { region = 1; cur = "floor"; continue; }
      if (n === "@char") { region = 2; cur = "front"; continue; }
      var f = vfx[n].follow === true, layer;
      if (region === 0) layer = "underDecor";
      else if (region === 1) {
        if (f) { cur = "behind"; layer = "behind"; }
        else if (cur === "floor") layer = "floor";
        else return "Phần \"" + n + "\" không bám người nên không thể nằm trên phần bám người ở sau nhân vật. Kéo nó xuống dưới các phần bám người, hoặc bật bám cho nó.";
      } else {
        if (!f) cur = "top";
        layer = cur;
      }
      out[n] = { layer: layer, order: count[layer] = (count[layer] === undefined ? 0 : count[layer] + 1) };
    }
    Object.keys(out).forEach(function (n) { vfx[n].layer = out[n].layer; vfx[n].order = out[n].order; });
    return null;
  }
  // Drop fields equal to their default so a row stays as small as the contract allows.
  function vfxTidy(p) {
    var on = (p.start && p.start.on) || "skill";
    if (p.start && on === "skill" && !p.start.at) delete p.start;
    if (p.play === (on === "always" ? "loop" : "once")) delete p.play;
    [["anchor", "feet"], ["dx", 0], ["dy", 0], ["size", 48], ["follow", false], ["flip", false], ["glow", false], ["layer", "floor"], ["order", 0]].forEach(function (d) { if (p[d[0]] === d[1]) delete p[d[0]]; });
    return p;
  }

  // Optional skill VFX: "Dùng VFX mặc định" ticked = no vfx field (the hero's own VFX). Unticked: named parts, each with its picture and settings.
  function skinVfxSection(table, doc) {
    var id = doc._id, has = !!(doc.vfx && Object.keys(doc.vfx).length), meta = function (k) { return fieldMeta(table, ["vfx", "*", k]); };
    var def = h("input", { type: "checkbox", class: "dz-switch", "data-vfx-default": id, "aria-label": "Dùng VFX mặc định" });
    def.checked = !has && !skinOpen["vfx:" + id];
    var redraw = function () { skinSyncVer(table, doc); skinErrors(table, doc); renderMain(); updateBar(); updateNav(); };
    def.addEventListener("change", function () {
      if (def.checked) { delete doc.vfx; delete doc.vfxMode; delete skinOpen["vfx:" + id]; } else { skinOpen["vfx:" + id] = true; doc.vfx = doc.vfx || {}; }
      redraw();
    });
    var det = h("details", { class: "dz-skin__more", "data-sec": "vfx:" + id, open: has || !!skinOpen["vfx:" + id] },
      h("summary", { text: "VFX chiêu (tuỳ chọn)" }),
      h("label", { class: "dz-skin__defrow" }, def, " Dùng VFX mặc định của xác (bỏ chọn để tự thêm VFX cho skin)"));
    if (def.checked) return det;
    var msg = h("p", { class: "dz-cell__err", role: "alert", "data-vfx-msg": id, hidden: true });
    var say = function (t) { msg.textContent = t; msg.hidden = !t; };
    say(skinOpen["vfxmsg:" + id] || (S.errors[table] || {})[id + SEP + "vfx"] || "");
    delete skinOpen["vfxmsg:" + id];
    var vfx = doc.vfx = doc.vfx || {};
    // Try a change on a copy: the page refuses what the server would refuse (rule text shown), otherwise commits it.
    var attempt = function (fn) {
      var next = clone(vfx), err = fn(next) || vfxApplyRows(next, vfxRows(next));
      Object.keys(next).forEach(function (n) { vfxTidy(next[n]); });
      err = err || skinVfxRule(next);
      if (err) { skinOpen["vfxmsg:" + id] = err; renderMain(); return; }
      doc.vfx = next;
      redraw();
    };

    var mode = h("select", { class: "dz-input", "data-vfx-mode": id, "aria-label": "Cách dùng với VFX gốc" },
      h("option", { value: "replace", text: "Thay VFX gốc của chiêu" }), h("option", { value: "add", text: "Chồng lên VFX gốc" }));
    mode.value = doc.vfxMode || "replace";
    mode.addEventListener("change", function () { if (mode.value === "add") doc.vfxMode = "add"; else delete doc.vfxMode; redraw(); });
    det.appendChild(h("div", { class: "dz-skin__f" }, h("span", { class: "dz-skin__lbl", text: fieldMeta(table, ["vfxMode"]).label }), mode, h("p", { class: "dz-help", text: fieldMeta(table, ["vfxMode"]).help })));

    var names = Object.keys(vfx);
    var nameIn = h("input", { type: "text", class: "dz-input", "data-vfx-new": id, autocomplete: "off", maxlength: "16", placeholder: "tên phần, vd wings", "aria-label": "Tên phần VFX mới" });
    var addBtn = h("button", { class: "btn btn--sm", type: "button", "data-vfx-add": id, text: "Thêm VFX", onclick: function () {
      var n = nameIn.value.trim();
      if (!SKIN_VFX_NAME_RE.test(n)) { say("Tên phần \"" + n + "\" sai dạng: chữ thường không dấu, số, dấu _, 1 đến 16 ký tự."); return; }
      if (vfx[n]) { say("Đã có phần tên \"" + n + "\"."); return; }
      if (names.length >= SKIN_VFX_MAX_PARTS) { say("Đã có đủ " + SKIN_VFX_MAX_PARTS + " phần VFX."); return; }
      // New part goes right above "Sàn": a part that does not follow never sits above one that does.
      attempt(function (next) {
        var rows = vfxRows(next); next[n] = {};
        rows.splice(rows.indexOf("@floor") + 1, 0, n);
        return vfxApplyRows(next, rows);
      });
    } });
    det.appendChild(h("div", { class: "dz-skin__prow" }, nameIn, addBtn));
    det.appendChild(msg);

    var num = function (part, label, get, set, extra) {
      var inp = h("input", Object.assign({ type: "text", inputmode: "decimal", class: "dz-input dz-input--num", "aria-label": label, value: String(get()) }, extra));
      inp.addEventListener("change", function () {
        var v = inp.value.trim() === "" ? NaN : Number(inp.value);
        attempt(function (next) { set(next[part], v); });
      });
      return h("label", { class: "dz-vfx__f" }, h("span", { class: "dz-skin__lbl", text: label }), inp);
    };
    var sel = function (part, label, opts, value, set, attrs) {
      var s = h("select", Object.assign({ class: "dz-input", "aria-label": label }, attrs));
      opts.forEach(function (o) { s.appendChild(h("option", { value: o.v, text: o.label, disabled: !!o.off })); });
      s.value = value;
      s.addEventListener("change", function () { attempt(function (next) { set(next[part], s.value); }); });
      return h("label", { class: "dz-vfx__f" }, h("span", { class: "dz-skin__lbl", text: label }), s);
    };
    var chk = function (part, key, always) {
      var c = h("input", { type: "checkbox", class: "dz-switch", "data-vf": id + ":" + part + ":" + key, "aria-label": meta(key).label, disabled: !!always });
      c.checked = vfx[part][key] === true;
      c.addEventListener("change", function () { attempt(function (next) { next[part][key] = c.checked; }); });
      return h("label", { class: "dz-vfx__f dz-vfx__f--chk" }, c, " " + meta(key).label);
    };
    // Parts whose frames this part could wait for: not itself, not "always", and not waiting (even through others) on this part.
    var waitsOn = function (a, b) { for (var k = a, guard = 0; vfx[k] && vfx[k].start && vfx[k].start.on === "frame" && guard < 9; k = vfx[k].start.of, guard++) if (k === b || vfx[k].start.of === b) return true; return false; };

    names.forEach(function (part) {
      var p = vfx[part], st = p.start || { on: "skill" }, on = st.on, always = on === "always";
      var of = names.filter(function (o) { return o !== part && !(vfx[o].start && vfx[o].start.on === "always") && !waitsOn(o, part); });
      var kinds = meta("start.on").choices.map(function (c) { return { v: c.v, label: c.label, off: c.v === "frame" && !of.length }; });
      var startSel = sel(part, meta("start.on").label, kinds, on, function (q, v) {
        if (v === "skill") q.start = { on: "skill", at: 0 };
        else if (v === "skillEnd") q.start = { on: "skillEnd", before: 0 };
        else if (v === "frame") q.start = { on: "frame", of: of[0], frame: 0 };
        else { q.start = { on: "always" }; q.follow = true; q.play = "loop"; }
        if (v !== "always" && on === "always") q.play = "once";
      }, { "data-vf": id + ":" + part + ":start.on" });
      var startArgs = on === "skill" ? num(part, meta("start.at").label, function () { return st.at || 0; }, function (q, v) { q.start = { on: "skill", at: v }; }, { "data-vf": id + ":" + part + ":start.at" })
        : on === "skillEnd" ? num(part, meta("start.before").label, function () { return st.before || 0; }, function (q, v) { q.start = { on: "skillEnd", before: v }; }, { "data-vf": id + ":" + part + ":start.before" })
        : on === "frame" ? h("span", { class: "dz-vfx__pair" },
          sel(part, meta("start.of").label, of.map(function (o) { return { v: o, label: o }; }), st.of, function (q, v) { q.start = { on: "frame", of: v, frame: 0 }; }, { "data-vf": id + ":" + part + ":start.of" }),
          num(part, meta("start.frame").label, function () { return st.frame; }, function (q, v) { q.start = { on: "frame", of: st.of, frame: v }; }, { "data-vf": id + ":" + part + ":start.frame" }))
        : null;
      var play = sel(part, meta("play").label, meta("play").choices.map(function (c) { return { v: c.v, label: c.label, off: always ? c.v !== "loop" : c.v === "loop" }; }), p.play || (always ? "loop" : "once"),
        function (q, v) { q.play = v; }, { "data-vf": id + ":" + part + ":play" });
      det.appendChild(h("div", { class: "dz-vfx__part", "data-vfx-part": id + ":" + part },
        h("div", { class: "dz-vfx__head" }, h("strong", { text: part }), h("code", { class: "dz-skin__id", text: "lớp " + (p.layer || "floor") + (p.order ? " #" + p.order : "") }),
          h("button", { class: "btn btn--sm", type: "button", text: "Gỡ phần này", "data-vfx-remove": id + ":" + part, onclick: function () {
            attempt(function (next) {
              delete next[part];
              Object.keys(next).forEach(function (o) { if (next[o].start && next[o].start.on === "frame" && next[o].start.of === part) next[o].start = { on: "skill", at: 0 }; });
            });
          } })),
        dropZone(table, doc, "vfx", part),
        !(p.url) ? h("p", { class: "dz-help", text: "Phần này chưa có ảnh: tải ảnh lên trước khi lưu." }) : null,
        h("div", { class: "dz-vfx__grid" }, startSel, startArgs, play,
          sel(part, meta("anchor").label, meta("anchor").choices, p.anchor || "feet", function (q, v) { q.anchor = v; }, { "data-vf": id + ":" + part + ":anchor" }),
          num(part, meta("dx").label, function () { return p.dx || 0; }, function (q, v) { q.dx = v; }, { "data-vf": id + ":" + part + ":dx" }),
          num(part, meta("dy").label, function () { return p.dy || 0; }, function (q, v) { q.dy = v; }, { "data-vf": id + ":" + part + ":dy" }),
          num(part, meta("size").label, function () { return p.size || 48; }, function (q, v) { q.size = v; }, { "data-vf": id + ":" + part + ":size" }),
          chk(part, "follow", always), chk(part, "flip"), chk(part, "glow"))));
    });

    // Layer list, front on top: drag a part (or use the arrows) above/below the two fixed rows.
    if (names.length) {
      var rows = vfxRows(vfx), top = rows.slice().reverse();
      var move = function (name, to) {   // to: index in rows (bottom to top) the part is put at
        attempt(function (next) {
          var r = vfxRows(next); r.splice(r.indexOf(name), 1); r.splice(to, 0, name);
          return vfxApplyRows(next, r);
        });
      };
      var list = h("ol", { class: "dz-vfx__layers", "data-vfx-layers": id, "aria-label": "Thứ tự lớp VFX" });
      top.forEach(function (n, ti) {
        var bi = rows.length - 1 - ti, fixed = n.charAt(0) === "@";
        var li = h("li", { class: "dz-vfx__layer" + (fixed ? " is-fixed" : ""), "data-vfx-row": n, draggable: fixed ? "false" : "true" },
          h("span", { text: n === "@floor" ? "Sàn" : n === "@char" ? "Nhân vật" : n }));
        if (!fixed) {
          li.appendChild(h("button", { class: "btn btn--sm", type: "button", text: "Lên", "data-vfx-up": n, "aria-label": "Đưa " + n + " lên trên (vẽ sau, che phía trước)", disabled: bi === rows.length - 1, onclick: function () { move(n, bi + 1); } }));
          li.appendChild(h("button", { class: "btn btn--sm", type: "button", text: "Xuống", "data-vfx-down": n, "aria-label": "Đưa " + n + " xuống dưới", disabled: bi === 0, onclick: function () { move(n, bi - 1); } }));
          li.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", n); e.dataTransfer.effectAllowed = "move"; });
        }
        li.addEventListener("dragover", function (e) { e.preventDefault(); });
        li.addEventListener("drop", function (e) {
          e.preventDefault();
          var from = e.dataTransfer.getData("text/plain");
          if (!from || from === n || !vfx[from]) return;
          move(from, bi);   // takes the dropped-on row's place; the rows in between shift by one
        });
        list.appendChild(li);
      });
      det.appendChild(h("div", { class: "dz-skin__f" }, h("span", { class: "dz-skin__lbl", text: "Thứ tự lớp (trên cùng = vẽ sau cùng, che phía trước)" }), list,
        h("p", { class: "dz-help", text: "Kéo phần lên trên \"Nhân vật\" thì vẽ trước mặt người (cần bật bám người); giữa \"Sàn\" và \"Nhân vật\" thì vẽ dưới chân hoặc sau lưng; dưới \"Sàn\" thì vẽ dưới đồ đạc." })));
    }
    return det;
  }

  // Optional full art + its backdrop (hero screens, roll reveal, run-end board): ticked = the hero's own full art.
  function skinFullArtSection(table, doc) {
    var id = doc._id, has = !!((doc.fullArt && doc.fullArt.url) || (doc.fullBg && doc.fullBg.url));
    var def = h("input", { type: "checkbox", class: "dz-switch", "data-fullart-default": id, "aria-label": "Dùng full art mặc định" });
    def.checked = !has && !skinOpen["art:" + id];
    def.addEventListener("change", function () {
      if (def.checked) { delete doc.fullArt; delete doc.fullBg; delete skinOpen["art:" + id]; } else skinOpen["art:" + id] = true;
      skinSyncVer(table, doc);
      renderMain(); updateBar(); updateNav();
    });
    var det = h("details", { class: "dz-skin__more", "data-sec": "fullart:" + id, open: has || !!skinOpen["art:" + id] },
      h("summary", { text: "Full art (tuỳ chọn)" }),
      h("label", { class: "dz-skin__defrow" }, def, " Dùng full art mặc định của xác"),
      h("p", { class: "dz-help", text: "Ảnh lớn của skin khi xem ở màn xác, quay tuyển, bảng kết ca. Tối đa 4096 px mỗi cạnh (máy yếu không vẽ được ảnh lớn hơn) và 6 MB." }));
    if (!def.checked) { det.appendChild(dropZone(table, doc, "fullart")); det.appendChild(dropZone(table, doc, "fullbg")); }
    return det;
  }

  function skinsView(table, t) {
    var docs = t.draft, wrap = h("div", { class: "dz-skins", id: "dz-skins" });
    wrap.appendChild(skinAddBar(table, docs));
    var rows = docs.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0) || (a._id < b._id ? -1 : 1); });
    if (!rows.length) wrap.appendChild(h("p", { class: "dz-help", id: "dz-skins-empty", text: "Chưa có skin nào ngoài skin gốc. Bấm “+ Thêm skin” để tạo." }));
    rows.forEach(function (d) { wrap.appendChild(skinCard(table, d)); });
    return wrap;
  }

  // ---------- mail campaigns tab (cd_live_config/mail_campaigns) ----------

  var MC = window.MailCampaigns;

  // Row checks the cells cannot do alone, written into the same error map the cells and the save button read.
  function mailErrors(table, doc) {
    var errs = S.errors[table] = S.errors[table] || {}, id = doc._id;
    var e = MC.rowErrors(doc, null);
    ["title", "text", "sendAt", "until", "note"].forEach(function (f) {
      var k = id + SEP + f;
      if (e[f]) errs[k] = e[f]; else delete errs[k];
    });
  }

  function mailAddBar(table, docs) {
    var input = h("input", { type: "text", class: "dz-input", id: "dz-mail-new", autocomplete: "off", placeholder: "mã thư, vd welcome_gift", "aria-label": "Mã thư mới", maxlength: "40" });
    var err = h("p", { class: "dz-cell__err", id: "dz-mail-new-err", hidden: true });
    var btn = h("button", { class: "btn btn--primary btn--sm", id: "btn-mail-add", type: "button", text: "+ Thêm thư" });
    btn.addEventListener("click", function () {
      var id = input.value.trim(), msg = null;
      if (!MC.ID_RE.test(id)) msg = "Mã chỉ gồm chữ thường không dấu, số và dấu _, 3 đến 40 ký tự.";
      if (!msg && docs.some(function (d) { return d._id === id; })) msg = "Đã có thư mã này.";
      err.hidden = !msg;
      if (msg) { err.textContent = msg; return; }
      var hourAhead = Math.ceil((Date.now() + 3600e3) / 60e3) * 60e3;
      var doc = { _id: id, title: "", text: "", gold: 0, gem: 0, ticketX: 0, sendAt: hourAhead, repeat: "none", until: 0, expiresDays: 7, audience: "existing", on: false, note: "" };
      docs.push(doc);
      mailErrors(table, doc);
      renderMain(); updateBar(); updateNav();
    });
    return h("div", { class: "dz-addrow" }, h("label", { class: "dz-fld__label", for: "dz-mail-new", text: "Thư mới" }), input, btn, err,
      h("p", { class: "dz-help", text: "Thư mới được TẮT sẵn: điền tiêu đề, nội dung, quà, giờ gửi rồi bật." }));
  }

  // The mail as the player sees it, and what the server will do with it, redrawn on every edit.
  function mailPreview(doc) {
    var p = MC.preview(doc), nx = MC.nextText(doc, Date.now());
    var chips = h("div", { class: "dz-mail__chips" });
    p.chips.forEach(function (c) { chips.appendChild(h("span", { class: "dz-mail__chip dz-mail__chip--" + c.cur, "data-chip": c.cur, text: c.amount + " " + c.label })); });
    return [
      h("div", { class: "dz-mail__card", "data-pv": "mail" }, h("h4", { text: p.title || "(chưa có tiêu đề)" }), p.text ? h("p", { text: p.text }) : null, chips,
        h("div", { class: "dz-mail__exp", text: p.expires })),
      h("p", { class: "dz-mail__next" + (nx.warn ? " is-warn" : ""), "data-next": nx.state, text: nx.text })
    ];
  }

  var MAIL_GATE_PF = [{ v: "android", label: "Android" }, { v: "ios", label: "iOS" }];
  function mailGateOf(d) { return d && Array.isArray(d.gachaUpdate) ? d.gachaUpdate : []; }
  function mailGateNames(list) { return list.map(function (v) { var p = MAIL_GATE_PF.filter(function (x) { return x.v === v; })[0]; return p ? p.label : v; }).join(" và "); }
  // Thư đang bật mà lượt lưu này làm nó chặn thêm nền tảng so với bản trên server: [{ id, add }].
  function gatesTurnedOn(was, now) {
    return now.map(function (d) {
      var old = was.filter(function (x) { return x._id === d._id; })[0], had = old && old.on ? mailGateOf(old) : [];
      return { id: d.title || d._id, add: d.on ? mailGateOf(d).filter(function (p) { return had.indexOf(p) < 0; }) : [], all: mailGateOf(d) };
    }).filter(function (x) { return x.add.length; });
  }

  function mailCard(table, doc) {
    var id = doc._id;
    mailErrors(table, doc);
    var C = function (p) { return cell(table, id, doc, p, getAt(doc, p), fieldMeta(table, p)); };
    var fld = function (key, ctl, cls) {
      var m = fieldMeta(table, [key]);
      return h("div", { class: "dz-skin__f" + (cls ? " " + cls : ""), "data-f": key }, h("span", { class: "dz-skin__lbl", text: m.label }), ctl, m.help ? h("p", { class: "dz-help", text: m.help }) : null);
    };
    var timeCell = function (key) {
      var meta = fieldMeta(table, [key]);
      var input = h("input", { type: "datetime-local", class: "dz-input dz-input--when", "aria-label": meta.label });
      input.value = MC.vnToInput(doc[key] || 0);
      var w = h("div", { class: "dz-cell", "data-k": id + SEP + key },
        h("div", { class: "dz-cell__box" }, input, h("span", { class: "dz-unit", text: "giờ VN" })),
        h("div", { class: "dz-cell__old", hidden: true }), h("div", { class: "dz-cell__err", hidden: true }));
      w._meta = meta;
      input.addEventListener("input", function () { doc[key] = MC.inputToVn(input.value); mailErrors(table, doc); onEdit(); });
      return w;
    };
    var pv = h("div", { class: "dz-mail__pv" }, mailPreview(doc));
    var baseHas = baseline(table).some(function (d) { return d._id === id; });
    var head = h("header", { class: "dz-mail__head" },
      h("h3", { class: "dz-mail__title", text: doc.title || "(chưa có tiêu đề)" }),
      h("code", { class: "dz-mail__id", text: id }),
      h("span", { class: "dz-chip " + (doc.on ? "dz-chip--live" : "dz-chip--missing"), text: doc.on ? "Đang bật" : "Tắt" }),
      h("button", { class: "btn btn--sm dz-mail__now", type: "button", text: "Gửi ngay", "data-send-now": id,
        title: "Đặt giờ gửi = bây giờ (rồi lưu như thường). Cần bật gửi để server gửi.",
        onclick: function () {
          doc.sendAt = Date.now();
          mailErrors(table, doc);
          renderMain(); updateBar(); updateNav();
          toast(doc.on ? "Giờ gửi = bây giờ. Lưu để server gửi ở tick kế tiếp." : "Giờ gửi = bây giờ, nhưng thư đang TẮT: bật gửi rồi lưu.");
        } }),
      !baseHas ? h("button", { class: "btn btn--sm", type: "button", text: "Bỏ", "data-drop-mail": id, title: "Bỏ thư mới thêm này (chưa lưu)",
        onclick: function () {
          var docs = S.tables[table].draft;
          docs.splice(docs.indexOf(doc), 1);
          var errs = S.errors[table], pre = id + SEP;
          Object.keys(errs).forEach(function (k) { if (k.indexOf(pre) === 0) delete errs[k]; });
          renderMain(); updateBar(); updateNav();
        } }) : null);
    // Thư báo bản mới (cloudcode lib/mailcampaign.js syncGate): thư đã gửi mà còn bật thì app cũ của các nền tảng này không quay được nhân vật.
    var gateBox = h("input", { type: "checkbox", id: "dz-gate-" + id, "data-gate": id });
    var gatePf = MAIL_GATE_PF.map(function (p) { return h("input", { type: "checkbox", id: "dz-gate-" + id + "-" + p.v, "data-gate-pf": p.v }); });
    var gateNote = h("p", { class: "dz-help", "data-mail-blocks": "" });
    var gateSub = h("div", { class: "dz-mail__chips" }, gatePf.map(function (b, i) { return h("label", { class: "dz-help", for: b.id }, b, " " + MAIL_GATE_PF[i].label); }));
    var drawGate = function () {
      var g = mailGateOf(doc);
      gateBox.checked = !!g.length; gateSub.style.display = g.length ? "" : "none";
      gatePf.forEach(function (b, i) { b.checked = g.indexOf(MAIL_GATE_PF[i].v) >= 0; });
      gateNote.setAttribute("data-mail-blocks", g.join(", "));
      gateNote.className = "dz-help" + (g.length === 1 ? " is-warn" : "");
      gateNote.textContent = !g.length ? "Dùng cho thư báo có bản mới. Không tích thì thư chỉ là thư thường."
        : "Từ lúc thư gửi xong, app cũ (" + mailGateNames(g) + ") bấm quay nhân vật sẽ được nhắc cập nhật. Tắt thư là hết chặn; bật lại sẽ gửi thư lần nữa." +
          (g.length === 1 ? " Thư vẫn tới MỌI người chơi, kể cả nền tảng không chọn." : "");
    };
    var setGate = function (list) { if (list.length) doc.gachaUpdate = list; else delete doc.gachaUpdate; drawGate(); onEdit(); };
    gateBox.addEventListener("change", function () { setGate(gateBox.checked ? MAIL_GATE_PF.map(function (p) { return p.v; }) : []); });
    gatePf.forEach(function (b) { b.addEventListener("change", function () { setGate(MAIL_GATE_PF.filter(function (p, i) { return gatePf[i].checked; }).map(function (p) { return p.v; })); }); });
    drawGate();
    var gate = h("div", { class: "dz-mail__gate" }, h("label", { class: "dz-fld__label", for: gateBox.id }, gateBox, " Chặn app cũ quay nhân vật sau khi gửi"), gateSub, gateNote);
    var card = h("article", { class: "dz-mail", "data-id": id },
      head,
      gate,
      h("div", { class: "dz-mail__body" },
        h("div", { class: "dz-mail__left" }, pv),
        h("div", { class: "dz-skin__right" },
          h("div", { class: "dz-mail__grid" },
            fld("title", C(["title"]), "dz-skin__f--wide"), fld("text", C(["text"]), "dz-skin__f--wide"),
            fld("gold", C(["gold"])), fld("gem", C(["gem"])), fld("ticketX", C(["ticketX"])), fld("expiresDays", C(["expiresDays"])),
            fld("sendAt", timeCell("sendAt")), fld("repeat", C(["repeat"])), fld("until", timeCell("until")), fld("audience", C(["audience"])),
            fld("on", C(["on"])), fld("note", C(["note"]), "dz-skin__f--wide")))));
    // Runs after the cell's own handler (bubbling), so doc is already updated.
    var refresh = function () {
      mailErrors(table, doc);
      pv.textContent = "";
      mailPreview(doc).forEach(function (n) { pv.appendChild(n); });
      var t = card.querySelector(".dz-mail__title"); if (t) t.textContent = doc.title || "(chưa có tiêu đề)";
      var chip = card.querySelector(".dz-chip"); if (chip) { chip.textContent = doc.on ? "Đang bật" : "Tắt"; chip.className = "dz-chip " + (doc.on ? "dz-chip--live" : "dz-chip--missing"); }
      updateMarks();
    };
    card.addEventListener("input", refresh);
    card.addEventListener("change", refresh);
    return card;
  }

  function mailView(table, t) {
    var docs = t.draft, wrap = h("div", { class: "dz-mails", id: "dz-mails" });
    wrap.appendChild(mailAddBar(table, docs));
    var rows = docs.slice().sort(function (a, b) { return (b.sendAt || 0) - (a.sendAt || 0) || (a._id < b._id ? -1 : 1); });
    if (!rows.length) wrap.appendChild(h("p", { class: "dz-help", id: "dz-mails-empty", text: "Chưa có thư nào. Bấm \"+ Thêm thư\" để tạo." }));
    rows.forEach(function (d) { wrap.appendChild(mailCard(table, d)); });
    return wrap;
  }

  // ---------- deploy DEV -> LIVE (cd_live_config tables) ----------

  function sortDeep(v) {
    if (Array.isArray(v)) return v.map(sortDeep);
    if (!isObj(v)) return v;
    var o = {};
    Object.keys(v).sort().forEach(function (k) { o[k] = sortDeep(v[k]); });
    return o;
  }
  function sameDoc(a, b) { return JSON.stringify(sortDeep(a)) === JSON.stringify(sortDeep(b)); }

  // Rows that differ between the DEV docs and the LIVE docs, by _id: op "add" (only on DEV), "change", "remove" (only on LIVE).
  function deployDiff(devDocs, liveDocs) {
    var live = {}, dev = {}, out = [];
    liveDocs.forEach(function (d) { live[d._id] = d; });
    devDocs.forEach(function (d) { dev[d._id] = d; });
    devDocs.forEach(function (d) {
      if (!live[d._id]) out.push({ id: d._id, op: "add", cells: diffDocs([], [d]) });
      else if (!sameDoc(d, live[d._id])) out.push({ id: d._id, op: "change", cells: diffDocs([live[d._id]], [d]) });
    });
    liveDocs.forEach(function (d) { if (!dev[d._id]) out.push({ id: d._id, op: "remove", cells: [] }); });
    return out;
  }

  // The LIVE docs after writing the picked rows: LIVE order kept, picked DEV rows replace or are appended, a picked "remove" row is
  // dropped, and every row not picked stays exactly as LIVE has it (the set to send to LIVE_CONFIG_SET, which stores a whole table).
  // stage_rules: one "default" doc; a row per group key whose value differs. Merge keeps the target doc and swaps in the picked groups.
  // Công tắc tắt khẩn là của riêng từng môi trường: chép nhóm từ DEV không được bật lại (hay tắt) thứ đang tắt ở đích. Trả bản DEV mang giá trị của đích,
  // nên phần so, phần ghi và phần đọc lại đều coi ô này là không đổi.
  var DEPLOY_KEEP = { stage_rules: [["features", "newUpgrades"]] };
  function deployKeepTarget(table, devDocs, liveDocs) {
    if (!DEPLOY_KEEP[table]) return devDocs;
    var live = liveDocs.filter(function (d) { return d._id === "default"; })[0] || {};
    return devDocs.map(function (d) {
      if (d._id !== "default") return d;
      var out = clone(d);
      DEPLOY_KEEP[table].forEach(function (p) {
        if (!isObj(out[p[0]])) return;
        var v = isObj(live[p[0]]) ? live[p[0]][p[1]] : undefined;
        if (v === undefined) delete out[p[0]][p[1]]; else out[p[0]][p[1]] = v;
      });
      return out;
    });
  }
  function deployGroupDiff(table, devDocs, liveDocs) {
    var dev = devDocs.filter(function (d) { return d._id === "default"; })[0] || {}, live = liveDocs.filter(function (d) { return d._id === "default"; })[0] || {};
    var out = [];
    DEPLOY_GROUPS[table].forEach(function (k) {
      if (dev[k] === undefined || sameDoc(dev[k], live[k])) return;
      var a = {}, b = {}; a._id = b._id = "default"; a[k] = live[k]; b[k] = dev[k];
      out.push({ id: k, op: live[k] === undefined ? "add" : "change", cells: diffDocs(live[k] === undefined ? [] : [a], [b]) });
    });
    return out;
  }
  function deployGroupMerge(liveDocs, devDocs, picks) {
    var dev = devDocs.filter(function (d) { return d._id === "default"; })[0] || {};
    var cur = clone(liveDocs.filter(function (d) { return d._id === "default"; })[0] || { _id: "default" });
    Object.keys(picks).forEach(function (k) { if (picks[k] && dev[k] !== undefined) cur[k] = clone(dev[k]); });
    return [cur];
  }

  function deployMerge(liveDocs, devDocs, picks) {
    var dev = {}, out = liveDocs.map(clone);
    devDocs.forEach(function (d) { dev[d._id] = d; });
    Object.keys(picks).forEach(function (id) {
      if (!picks[id]) return;
      var at = -1;
      out.forEach(function (d, i) { if (d._id === id) at = i; });
      if (dev[id]) { if (at >= 0) out[at] = clone(dev[id]); else out.push(clone(dev[id])); }
      else if (at >= 0) out.splice(at, 1);
    });
    return out;
  }

  var OP_TEXT = { add: "Thêm mới", change: "Đã đổi", remove: "Chỉ có trên đích" };

  // Cells whose DEV value is missing while the target has one: LIVE_CONFIG_SET stores the whole row, so ticking it deletes them there.
  function deployRemovals(d) {
    return d.cells.filter(function (c) { return c.after === undefined && c.before !== undefined; });
  }
  function deployOtherCells(d) {
    return d.cells.filter(function (c) { return !(c.after === undefined && c.before !== undefined); });
  }

  function deployCells(table, d, SN) {
    var others = deployOtherCells(d);
    var shown = others.slice(0, 4).map(function (c) {
      var m = fieldMeta(table, c.path);
      return { danger: false, text: (m.label || c.path.join(".")) + ": " + SN + " hiện: " + fmtVal(c.before, m) + " → sau khi đưa: " + fmtVal(c.after, m) };
    });
    if (others.length > 4) shown.push({ danger: false, text: "… và " + (others.length - 4) + " ô nữa" });
    deployRemovals(d).forEach(function (c) {
      var m = fieldMeta(table, c.path);
      shown.push({ danger: true, text: "sẽ XOÁ trên " + SN + ": " + (m.label || c.path.join(".")) + " (đang " + fmtVal(c.before, m) + ")" });
    });
    return shown;
  }

  // Why a row must be ticked by hand and is skipped by "Chọn tất cả": test row, skin that is switched off, row that only the target has.
  function deployFlags(table, d, doc, title) {
    var out = [];
    if (deployTestRow(d.id) || deployTestRow(title)) out.push("dòng test");
    if (table === "skins" && d.op !== "remove" && doc && doc.on === false) out.push("skin đang TẮT");
    if (table === MAIL && d.op !== "remove" && doc && doc.on && mailGateOf(doc).length) out.push("CHẶN APP CŨ QUAY (" + mailGateNames(mailGateOf(doc)) + "): chỉ đưa khi cả hai store đã có bản mới");
    if (d.op === "remove") out.push("sẽ xoá cả dòng");
    return out;
  }

  // Do the picked rows of the target now equal DEV's? (read back after the write)
  function deployMatches(table, newDocs, devDocs, picks) {
    return Object.keys(picks).every(function (id) {
      if (DEPLOY_GROUPS[table]) {
        var a = newDocs.filter(function (d) { return d._id === "default"; })[0] || {}, b = devDocs.filter(function (d) { return d._id === "default"; })[0] || {};
        return b[id] === undefined || sameDoc(a[id], b[id]);
      }
      var x = newDocs.filter(function (d) { return d._id === id; })[0], y = devDocs.filter(function (d) { return d._id === id; })[0];
      return y ? !!x && sameDoc(x, y) : !x;
    });
  }

  function shortHash(v) { return String(v == null ? "" : v).slice(0, 7) || "—"; }

  function openDeploy(tab, stage) {
    stage = stage || "live";
    var SN = stageName(stage);
    var dlg = $("dz-dialog");
    dlg.textContent = "";
    dlg.classList.add("dz-dialog--wide");
    var status = h("p", { class: "dz-dialog__status", id: "dz-deploy-status", text: "Đang đọc lại DEV và " + SN + "…" });
    var box = h("div", { class: "dz-deploy", id: "dz-deploy-rows" });
    var same = h("p", { class: "dz-help", id: "dz-deploy-same", hidden: true });
    var go = h("button", { class: "btn btn--primary", id: "btn-deploy-go", type: "button", text: "Đưa lên " + SN, disabled: true });
    var all = h("input", { type: "checkbox", id: "dz-deploy-all" });
    var allRow = h("label", { class: "dz-help dz-deploy__all", for: "dz-deploy-all", hidden: true }, all,
      " Chọn tất cả dòng thêm / đổi của mọi bảng (bỏ dòng test, skin tắt, dòng chỉ có trên " + SN + " và dòng sẽ xoá ô trên " + SN + ")");
    var close = h("button", { class: "btn btn--ghost", id: "btn-deploy-close", type: "button", text: "Đóng", onclick: function () { dlg.close(); } });
    var tick = h("input", { type: "checkbox", id: "dz-deploy-confirm" });
    var conf = h("label", { class: "dz-help dz-deploy__confirm", for: "dz-deploy-confirm", hidden: true }, tick,
      " Tôi đã xem các dòng tick ở trên, đưa chúng lên " + SN + (stage === "staging"
        ? " (bản chờ duyệt thấy sau tối đa 10 giây; chỉ áp cho staging; khi phát hành, LIVE không nhận các dòng này — phải đưa DEV lên LIVE riêng)"
        : " (người chơi thật thấy sau tối đa 10 giây)"));
    var result = h("ul", { class: "dz-changes", id: "dz-deploy-result", hidden: true });
    dlg.addEventListener("close", function () { dlg.classList.remove("dz-dialog--wide"); }, { once: true });
    dlg.appendChild(h("h2", { id: "dz-dialog-title", text: "Đưa lên " + SN }));
    dlg.appendChild(h("p", { class: "dz-help", text: "Chép các dòng đang lưu trên DEV sang " + SN + ". Không có gì được tick sẵn; chỉ dòng bạn tick mới được ghi, dòng khác trên " + SN + " giữ nguyên. Mỗi dòng được ghi nguyên cả dòng: ô DEV không có sẽ bị xoá trên " + SN + " (hiện màu đỏ). Cài đặt chung (stage_rules) chép theo nhóm." }));
    dlg.appendChild(status); dlg.appendChild(allRow); dlg.appendChild(box); dlg.appendChild(same); dlg.appendChild(conf); dlg.appendChild(result);
    dlg.appendChild(h("div", { class: "dz-dialog__actions" }, close, go));
    if (!dlg.open) dlg.showModal();

    var groups = []; // { table, dev, live, rev, devRev, diff }
    function picked() {
      var out = {};
      box.querySelectorAll("input[data-deploy]:checked").forEach(function (c) {
        var k = c.getAttribute("data-deploy").split(SEP);
        (out[k[0]] = out[k[0]] || {})[k[1]] = true;
      });
      return out;
    }
    function refresh() {
      var n = 0, p = picked();
      Object.keys(p).forEach(function (t) { n += Object.keys(p[t]).length; });
      go.textContent = n ? "Đưa " + n + " dòng lên " + SN : "Đưa lên " + SN;
      go.disabled = !n || !tick.checked;
    }
    tick.addEventListener("change", refresh);
    all.addEventListener("change", function () {
      box.querySelectorAll("input[data-deploy]").forEach(function (c) {
        if (c.getAttribute("data-manual") !== "1" && !c.disabled) c.checked = all.checked;
      });
      refresh();
    });

    // DEV is read again now (the page may be minutes old and DEV changed elsewhere), together with the target.
    Promise.all([callHub({ action: "list" }), liveCall({ action: "list" }, stage)]).then(function (res) {
      var dv = res[0].tables || {}, j = res[1];
      var sameNames = [];
      DEPLOY_TABLES.forEach(function (t) {
        var s = dv[t];
        if (!s || !s.exists) return;
        var lv = j.tables[t];
        var devDocs = lv ? deployKeepTarget(t, s.docs || [], lv.docs) : s.docs || [];
        var diff = !lv ? null : DEPLOY_GROUPS[t] ? deployGroupDiff(t, devDocs, lv.docs) : deployDiff(devDocs, lv.docs);
        groups.push({ table: t, dev: devDocs, live: lv ? lv.docs : null, rev: lv ? lv.hash : "0", devRev: s.hash, diff: diff, dirty: dirty(t) });
      });
      var total = groups.reduce(function (n, g) { return n + (g.diff ? g.diff.length : 0); }, 0);
      status.textContent = total ? total + " dòng khác nhau giữa DEV (vừa đọc lại) và " + SN + ". Chưa tick dòng nào; tick từng dòng, hoặc \"Chọn tất cả\" (bỏ qua dòng test, skin tắt và dòng sẽ xoá ô)." : "DEV và " + SN + " giống nhau, không có gì để đưa lên.";
      allRow.hidden = !total;
      groups.forEach(function (g) {
        if (g.diff && !g.diff.length) { sameNames.push(tableTitle(g.table) + " (" + g.table + ")"); return; }
        var sec = h("section", { class: "dz-deploy__tbl", "data-table": g.table },
          h("h3", { text: tableTitle(g.table) + " (" + g.table + ")" + (g.diff ? " — " + g.diff.length + " dòng khác" : "") }),
          h("p", { class: "dz-help dz-deploy__rev", text: "DEV bản " + shortHash(g.devRev) + " · " + SN + " rev " + (g.live ? g.rev : "chưa có") }));
        if (g.dirty) sec.appendChild(h("p", { class: "dz-help is-warn", text: "Bảng này có số chưa lưu trên DEV; phần chưa lưu không được đưa lên." }));
        if (!g.diff) sec.appendChild(h("p", { class: "dz-help", text: SN + " chưa có bảng này (cần snapshot cloudcode mới), không đưa được." }));
        (g.diff || []).forEach(function (d) {
          var src = d.op === "remove" ? g.live : g.dev;
          var doc = DEPLOY_GROUPS[g.table] ? { _id: d.id } : src.filter(function (x) { return x._id === d.id; })[0] || { _id: d.id };
          var title = rowTitle(g.table, doc);
          var devDoc = DEPLOY_GROUPS[g.table] ? null : g.dev.filter(function (x) { return x._id === d.id; })[0];
          var flags = deployFlags(g.table, d, devDoc, title);
          var cells = deployCells(g.table, d, SN);
          var dels = deployRemovals(d);
          var cb = h("input", { type: "checkbox", "data-deploy": g.table + SEP + d.id, "data-op": d.op, "aria-label": tableTitle(g.table) + " " + d.id });
          if (flags.length || dels.length) cb.setAttribute("data-manual", "1");
          cb.addEventListener("change", refresh);
          var item = h("div", { class: "dz-deploy__item" + (dels.length ? " dz-deploy__item--danger" : ""), "data-row": g.table + SEP + d.id });
          item.appendChild(h("label", { class: "dz-deploy__row dz-deploy__row--" + d.op },
            cb, h("span", { class: "dz-deploy__op", text: OP_TEXT[d.op] }),
            h("span", { class: "dz-deploy__id" }, h("strong", { text: title }), title !== d.id ? h("code", { text: d.id }) : null,
              flags.length ? h("em", { class: "dz-deploy__flag", text: " [" + flags.join(", ") + "]" }) : null),
            cells.length ? h("ul", { class: "dz-deploy__cells" }, cells.map(function (c) { return h("li", { class: c.danger ? "is-danger" : "", text: c.text }); })) : null));
          if (dels.length) {
            // Deleting needs a second tick of its own: the row's box stays locked until this one is ticked.
            cb.disabled = true;
            var ack = h("input", { type: "checkbox", "data-ack": g.table + SEP + d.id });
            ack.addEventListener("change", function () { cb.disabled = !ack.checked; if (!ack.checked) cb.checked = false; refresh(); });
            item.appendChild(h("label", { class: "dz-help is-danger dz-deploy__ack" }, ack, " Tôi hiểu: đưa dòng này sẽ XOÁ " + dels.length + " ô trên " + SN + " (màu đỏ ở trên); tick xong mới tick được dòng."));
          }
          sec.appendChild(item);
        });
        box.appendChild(sec);
      });
      if (sameNames.length) { same.hidden = false; same.textContent = "Giống nhau: " + sameNames.join(", "); }
      conf.hidden = !total;
      refresh();
    }, function (e) { status.textContent = errText(e); status.classList.add("is-error"); });

    go.addEventListener("click", function () {
      var p = picked(), tables = Object.keys(p);
      go.disabled = true; tick.disabled = true; close.disabled = true;
      box.querySelectorAll("input").forEach(function (c) { c.disabled = true; });
      status.textContent = "Đang ghi lên " + SN + "…";
      result.hidden = false; result.textContent = "";
      var added = 0;
      tables.reduce(function (chain, t) {
        return chain.then(function () {
          var g = groups.filter(function (x) { return x.table === t; })[0];
          var docs = DEPLOY_GROUPS[t] ? deployGroupMerge(g.live, g.dev, p[t]) : deployMerge(g.live, g.dev, p[t]);
          return liveCall({ action: "save", table: t, docs: docs, baseHash: g.rev, dryRun: false }, stage).then(function (r) {
            added++;
            // Read the target back: what it holds now, not what the save call claimed.
            return liveCall({ action: "get", table: t }, stage).then(function (now) {
              var ok = deployMatches(t, now.docs || [], g.dev, p[t]);
              result.appendChild(h("li", { text: (ok ? "✔ " : "✘ ") + tableTitle(t) + " (" + t + "): " + Object.keys(p[t]).length + " dòng, " + SN + " rev " + g.rev + " → " + now.hash + ", khớp DEV: " + (ok ? "có" : "không") }));
            }, function () {
              result.appendChild(h("li", { text: "✔ " + tableTitle(t) + " (" + t + "): " + Object.keys(p[t]).length + " dòng, " + SN + " đổi " + (r.cells || []).length + " ô (chưa đọc lại được " + SN + ")" }));
            });
          });
        });
      }, Promise.resolve()).then(function () {
        status.textContent = "Đã đưa lên " + SN + " (" + added + " bảng). Có hiệu lực sau tối đa 10 giây.";
        toast("Đã đưa lên " + SN);
        return liveCall({ action: "history", limit: 3 }, stage).then(function (h2) {
          var r0 = (h2.rows || [])[0];
          if (r0) result.appendChild(h("li", { class: "dz-deploy__hist", text: "Lịch sử " + SN + ", dòng mới nhất: " + (r0.atVn || "") + " · " + (r0.label || r0.playerId || "") + " · " + tableTitle(r0.table) }));
        }, function () { /* the write succeeded; a failed history read is not worth an error */ });
      }).catch(function (e) {
        status.textContent = (e.code === "CONFLICT" ? SN + " vừa được sửa ở nơi khác, mở lại hộp này để tính lại. " : "") + errText(e) +
          (added ? " Đã ghi xong " + added + " bảng trước đó." : " Chưa ghi gì.");
        status.classList.add("is-error");
      }).then(function () { close.disabled = false; });
    });
  }

  // ---------- history ----------

  // pages[i] = cursor of page i (null = newest); next = cursor of the page after the one shown, null at the end.
  var HIST_PAGE = Number(QS.get("histPage")) || 50;
  S.history = { rows: null, table: "", who: "", error: null, pages: [null], index: 0, next: null };

  function loadHistory() {
    var H = S.history;
    H.error = null;
    return call({ action: "history", table: H.table, who: H.who, limit: HIST_PAGE, cursor: H.pages[H.index] }).then(function (j) {
      H.rows = j.rows || [];
      H.next = j.next || null;
      if (S.current === HISTORY) renderMain();
    }, function (e) {
      S.history.error = errText(e);
      if (S.current === HISTORY) renderMain();
    });
  }

  function renderHistory(pane) {
    var H = S.history;
    pane.appendChild(h("header", { class: "dz-pane__head" },
      h("h2", { class: "dz-pane__title", text: "Lịch sử chỉnh sửa (" + ENV_NAME + ")" }),
      h("p", { class: "dz-pane__blurb", text: "Mỗi lần lưu (trang này hoặc LIVE_CONFIG_SET) một dòng: ai, môi trường, bảng, từng ô cũ → mới, giờ Việt Nam. Mới nhất ở trên. Chỉ thêm, không sửa hay xoá được." })));
    var sel = h("select", { class: "dz-input", id: "dz-hist-table", style: "width:auto;max-width:280px" }, h("option", { value: "", text: "Mọi bảng" }));
    visibleTables().forEach(function (n) { var o = h("option", { value: tableOf(n), text: tableTitle(n) }); if (tableOf(n) === H.table) o.selected = true; sel.appendChild(o); });
    var who = h("input", { class: "dz-input", id: "dz-hist-who", style: "width:auto;max-width:280px", placeholder: ON_LIVE ? "playerId" : "nhãn hoặc playerId" });
    who.value = H.who;
    var go = function () { H.table = sel.value; H.who = who.value.trim(); H.rows = null; H.pages = [null]; H.index = 0; renderMain(); loadHistory(); };
    var turn = function (d) {
      if (d > 0) { if (!H.next) return; H.pages[H.index + 1] = H.next; H.index++; } else { if (!H.index) return; H.index--; }
      H.rows = null; renderMain(); loadHistory();
    };
    sel.addEventListener("change", go);
    who.addEventListener("change", go);
    pane.appendChild(h("div", { style: "display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 16px" }, sel, who, h("button", { class: "btn btn--sm", type: "button", text: "Tải lại", onclick: go })));
    if (H.error) { pane.appendChild(h("p", { class: "dz-notice dz-notice--warn", id: "dz-hist-err", text: H.error })); return; }
    if (!H.rows) { pane.appendChild(h("p", { class: "dz-loading", text: "Đang tải…" })); return; }
    if (!H.rows.length && !H.index) { pane.appendChild(h("p", { class: "dz-help", id: "dz-hist-empty", text: "Chưa có dòng nào." })); return; }
    var first = H.rows[0] || {}, last = H.rows[H.rows.length - 1] || {};
    var pager = h("div", { class: "dz-hist-pager", style: "display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px" },
      h("button", { class: "btn btn--sm", id: "dz-hist-prev", type: "button", text: "← Trang trước", disabled: !H.index, onclick: function () { turn(-1); } }),
      h("span", { class: "dz-help", id: "dz-hist-page", text: "Trang " + (H.index + 1) + " · " + H.rows.length + " dòng" +
        (H.rows.length ? " · từ " + (last.atVn || "") + " tới " + (first.atVn || "") : "") }),
      h("button", { class: "btn btn--sm", id: "dz-hist-next", type: "button", text: "Trang sau →", disabled: !H.next, onclick: function () { turn(1); } }));
    pane.appendChild(pager);
    var tb = h("tbody");
    H.rows.forEach(function (r) {
      var cells = h("ul", { class: "dz-changes" });
      (r.changes || []).forEach(function (c) { cells.appendChild(h("li", { text: c.p + ": " + c.from + " → " + c.to })); });
      if (r.more) cells.appendChild(h("li", { text: "… và " + r.more + " ô nữa" }));
      if (r.initFrom) cells.insertBefore(h("li", { text: "Khởi tạo bản chỉnh online từ số " + r.initFrom + " (bản phát hành)" }), cells.firstChild);
      tb.appendChild(h("tr", { class: "dz-hist-row" },
        h("td", { text: r.atVn || "" }),
        h("td", { text: String(r.env || "").toUpperCase() + (r.via ? " · " + r.via : "") }),
        h("td", { text: (r.label || "") + (r.playerId ? " (" + r.playerId + ")" : "") }),
        h("td", { text: tableTitle(r.table) }),
        h("td", null, cells)));
    });
    pane.appendChild(h("table", { class: "dz-table", id: "dz-hist" },
      h("thead", null, h("tr", null, h("th", { text: "Lúc (giờ VN)" }), h("th", { text: "Môi trường" }), h("th", { text: "Người sửa" }), h("th", { text: "Bảng" }), h("th", { text: "Ô đổi" }))),
      tb));
  }

  // ---------- chat moderation (GCHAT_MOD) ----------
  // The page logs in as a player (DEV: the proxy's DEV client key; LIVE / STAGING: the same player as LIVE_CONFIG_*) and calls
  // GCHAT_MOD. The server checks the editor list (live_config/_editors, md_live_editors), writes cd_chat_mod/config.bans / hidden
  // with ifRev, drops its config cache (the ban bites on the next send) and logs a cd_live_config_log row (table chat_mod).
  var BAN_CHOICES = [["1 giờ", 60], ["24 giờ", 1440], ["7 ngày", 10080], ["Vĩnh viễn", 0]];
  var chatPlayerP = null;
  function chatPlayer() {
    if (ON_LIVE) return player();
    if (chatPlayerP) return chatPlayerP;
    chatPlayerP = callHub({ action: "event_targets" }).then(function (j) {
      var t = j.targets && j.targets.dev;
      if (!t) {
        var e = new Error("gs-design chưa có khoá client DEV (GS_DEV_CLIENT_KEY / GS_DEV_CLIENT_SECRET), cần deploy gs-design bản mới.");
        e.code = "NO_DEV_TARGET"; e.status = 0; throw e;
      }
      var store;
      try { store = window.localStorage; } catch (er) { store = { getItem: function () { return null; }, setItem: function () {} }; }
      return window.GsPlayer.create({ base: t.base, project: t.project, apiKey: t.apiKey, apiSecret: t.apiSecret, scope: "dev" }, store);
    });
    chatPlayerP.catch(function () { chatPlayerP = null; });
    return chatPlayerP;
  }

  function chatEv(body) {
    return chatPlayer().then(function (p) {
      return p.ev("GCHAT_MOD", body).then(function (r) {
        S.chat.me = p.playerId || S.chat.me;
        if (r && r.ok !== false && !r.error) return r;
        var er = (r && r.error) || {};
        var e = new Error(er.message || "GCHAT_MOD lỗi");
        e.code = er.code || "GCHAT_MOD"; e.status = 0; e.playerId = p.playerId;
        if (e.code === "UNKNOWN_TYPE" || e.code === "FEATURE_NOT_CONFIGURED") {
          e.code = "CHAT_NOT_READY";
          e.message = ENV_NAME + " chưa có GCHAT_MOD: cần bản server kế tiếp (" + (er.code || "") + ").";
        }
        if (e.code === "LIVE_EDIT_DENIED") registerEditor(ON_LIVE ? DEFAULT_STAGE : "dev", p.playerId);
        throw e;
      });
    });
  }

  function loadChat(quiet) {
    var C = S.chat;
    if (!quiet) { C.error = null; }
    return chatEv({ action: "list" }).then(function (r) { C.data = parseChat(r); C.error = null; C.notReady = false; if (S.current === CHAT && !chatTyping()) renderMain(); },
      function (e) { chatFail(e); });
  }

  function chatTyping() {
    var a = document.activeElement;
    return !!(a && a.closest && a.closest("#dz-chat") && (a.tagName === "INPUT" || a.tagName === "SELECT"));
  }

  function parseChat(r) {
    var j = function (s, d) { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };
    return { bans: j(r.bansJson, []), hidden: j(r.hiddenJson, []), msgs: j(r.msgsJson, []) };
  }

  function chatFail(e) {
    var C = S.chat;
    C.notReady = e.code === "CHAT_NOT_READY";
    C.error = e.code === "CHAT_NOT_READY" ? e.message :
      e.code === "LIVE_EDIT_DENIED" ? "Người chơi " + (e.playerId || "?") + " của trang này chưa có trong danh sách designer " + ENV_NAME +
        " (LIVE_EDIT_DENIED). Trang đã tự đăng ký" + (ON_LIVE ? "; có quyền sau lần chụp snapshot tới." : "; thử lại sau 1 phút.") :
      e.code === "LIVE_EDIT_CONFLICT" ? "Vừa có người khác sửa (LIVE_EDIT_CONFLICT). Đã tải lại, làm lại thao tác." :
      e.code === "NO_DEV_TARGET" || e.code === "NO_LIVE_TARGET" ? e.message : errText(e);
    if (e.code === "LIVE_EDIT_CONFLICT") loadChat(true);
    if (S.current === CHAT) renderMain();
  }

  function chatDo(body, done) {
    var C = S.chat;
    if (C.busy) return;
    C.busy = true;
    renderMain();
    chatEv(body).then(function (r) {
      C.busy = false; C.error = null; C.data = parseChat(r);
      toast(done);
      renderMain();
    }, function (e) { C.busy = false; chatFail(e); });
  }

  function vnTime(sec) {
    if (!sec) return "";
    try { return new Date(sec * 1000).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour12: false }); } catch (e) { return new Date(sec * 1000).toISOString(); }
  }

  function banLeft(b) {
    if (!b.active) return "đã hết hạn";
    if (b.until === 0) return "vĩnh viễn";
    var m = Math.max(1, Math.round((b.until * 1000 - Date.now()) / 60000));
    return m < 60 ? "còn " + m + " phút" : m < 2880 ? "còn " + Math.round(m / 60) + " giờ" : "còn " + Math.round(m / 1440) + " ngày";
  }

  function banForm(pid, name) {
    var reason = h("input", { class: "dz-input", "data-chat-reason": pid, maxlength: "120", placeholder: "Lý do (chỉ designer thấy)", style: "width:auto;min-width:200px" });
    var row = h("div", { class: "dz-chat-banform", style: "display:flex;flex-wrap:wrap;gap:6px;align-items:center" }, reason);
    BAN_CHOICES.forEach(function (c) {
      row.appendChild(h("button", { class: "btn btn--sm" + (c[1] === 0 ? " btn--danger" : ""), type: "button", "data-ban": c[1], disabled: S.chat.busy, text: "Cấm " + c[0],
        onclick: function () {
          var who = (name ? name + " " : "") + "#" + pid;
          if (!confirm("Cấm chat " + who + " " + c[0].toLowerCase() + "?" + (reason.value.trim() ? "\nLý do: " + reason.value.trim() : ""))) return;
          chatDo({ action: "ban", playerId: pid, minutes: c[1], reason: reason.value.trim() }, "Đã cấm chat " + who + " (" + c[0].toLowerCase() + ")");
        } }));
    });
    return row;
  }

  function renderChat(pane) {
    var C = S.chat;
    pane.appendChild(h("header", { class: "dz-pane__head" },
      h("h2", { class: "dz-pane__title", text: "Chat chung: cấm chat (" + ENV_NAME + ")" }),
      h("p", { class: "dz-pane__blurb", text: "50 tin chat chung gần nhất. Cấm một người chat 1 giờ, 24 giờ, 7 ngày hoặc vĩnh viễn; có hiệu lực ở tin kế tiếp của họ, game hiện \"bị cấm chat\" kèm thời gian còn lại. Ẩn một tin thì người chơi tải chat sau đó không thấy nó nữa. Mỗi thao tác ghi một dòng vào Lịch sử chỉnh sửa (bảng chat_mod)." })));
    var wrap = h("div", { id: "dz-chat" });
    pane.appendChild(wrap);
    var me = C.me ? h("span", { class: "dz-help" }, h("span", { text: " · người chơi của trang: " }), h("code", { text: C.me })) : null;
    var search = h("input", { class: "dz-input", id: "dz-chat-q", placeholder: "Tìm theo tên hoặc #id người chơi", style: "width:auto;min-width:260px" });
    search.value = C.q;
    search.addEventListener("input", function () { C.q = search.value; drawLists(); });
    wrap.appendChild(h("div", { style: "display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px" }, search,
      h("button", { class: "btn btn--sm", type: "button", id: "dz-chat-reload", text: "Tải lại", disabled: C.busy, onclick: function () { loadChat(); } }), me));
    if (C.error) wrap.appendChild(h("p", { class: "dz-notice dz-notice--warn", id: "dz-chat-err", text: C.error }));
    if (!C.data) { if (!C.error) wrap.appendChild(h("p", { class: "dz-loading", text: "Đang tải…" })); return; }
    var lists = h("div");
    wrap.appendChild(lists);
    function drawLists() {
      lists.textContent = "";
      var q = C.q.trim().toLowerCase().replace(/^#/, "");
      var hit = function (pid, name) { return !q || String(pid || "").toLowerCase().indexOf(q) >= 0 || String(name || "").toLowerCase().indexOf(q) >= 0; };
      var names = {};
      C.data.msgs.forEach(function (m) { if (m.pid && m.name && !names[m.pid]) names[m.pid] = m.name; });
      // Ban list
      lists.appendChild(h("h3", { class: "dz-section__title", text: "Đang cấm (" + C.data.bans.filter(function (b) { return b.active; }).length + ")" }));
      var bans = C.data.bans.filter(function (b) { return hit(b.playerId, names[b.playerId]); });
      if (!bans.length) lists.appendChild(h("p", { class: "dz-help", id: "dz-chat-nobans", text: C.data.bans.length ? "Không ai khớp ô tìm." : "Chưa cấm ai." }));
      else {
        var bt = h("tbody");
        bans.forEach(function (b) {
          bt.appendChild(h("tr", { class: "dz-chat-ban" + (b.active ? "" : " is-expired"), "data-pid": b.playerId },
            h("td", null, h("strong", { text: names[b.playerId] || "" }), h("div", null, h("code", { text: "#" + b.playerId }))),
            h("td", { text: banLeft(b) + (b.until ? " · tới " + vnTime(b.until) : "") }),
            h("td", { text: b.reason || "" }),
            h("td", { text: (b.by || "") + (b.at ? " · " + vnTime(b.at) : "") }),
            h("td", null, h("button", { class: "btn btn--sm", type: "button", "data-unban": b.playerId, disabled: C.busy, text: "Bỏ cấm", onclick: function () {
              if (!confirm("Bỏ cấm chat #" + b.playerId + "?")) return;
              chatDo({ action: "unban", playerId: b.playerId }, "Đã bỏ cấm #" + b.playerId);
            } }))));
        });
        lists.appendChild(h("table", { class: "dz-table", id: "dz-chat-bans" },
          h("thead", null, h("tr", null, h("th", { text: "Người chơi" }), h("th", { text: "Thời hạn" }), h("th", { text: "Lý do" }), h("th", { text: "Người cấm" }), h("th"))), bt));
      }
      // Recent messages
      var msgs = C.data.msgs.filter(function (m) { return hit(m.pid, m.name); });
      lists.appendChild(h("h3", { class: "dz-section__title", text: "Tin gần nhất (" + msgs.length + "/" + C.data.msgs.length + ")" }));
      if (!msgs.length) { lists.appendChild(h("p", { class: "dz-help", id: "dz-chat-nomsgs", text: C.data.msgs.length ? "Không tin nào khớp ô tìm." : "Chưa có tin nào." })); return; }
      var banned = {};
      C.data.bans.forEach(function (b) { if (b.active) banned[b.playerId] = b; });
      var mt = h("tbody");
      msgs.forEach(function (m) {
        var acts = h("td", null);
        if (m.pid && !m.admin) {
          if (banned[m.pid]) acts.appendChild(h("span", { class: "dz-chip dz-chip--missing", text: "Đang cấm · " + banLeft(banned[m.pid]) }));
          else acts.appendChild(banForm(m.pid, m.name));
        }
        acts.appendChild(h("button", { class: "btn btn--sm btn--ghost", type: "button", "data-hide": m.id, disabled: C.busy, text: m.hidden ? "Hiện lại tin" : "Ẩn tin", onclick: function () {
          chatDo({ action: m.hidden ? "unhide" : "hide", msgId: m.id }, (m.hidden ? "Đã hiện lại" : "Đã ẩn") + " tin " + m.id);
        } }));
        mt.appendChild(h("tr", { class: "dz-chat-msg" + (m.hidden ? " is-hidden" : ""), "data-id": m.id },
          h("td", { text: m.t ? vnTime(Math.floor(m.t / 1000)) : "" }),
          h("td", null, h("strong", { text: m.name || "" }), h("div", null, h("code", { text: m.pid ? "#" + m.pid : "" }))),
          h("td", { text: (m.hidden ? "[đã ẩn] " : "") + (m.text || "") }),
          acts));
      });
      lists.appendChild(h("table", { class: "dz-table", id: "dz-chat-msgs" },
        h("thead", null, h("tr", null, h("th", { text: "Lúc (giờ VN)" }), h("th", { text: "Người gửi" }), h("th", { text: "Tin" }), h("th", { text: "Thao tác" }))), mt));
    }
    drawLists();
  }

  // ---------- environment switch ----------

  function buildEnvSwitch() {
    var links = document.querySelector(".dz-header__links");
    if (!links) return;
    var sel = h("select", { class: "dz-input", id: "dz-env", "aria-label": "Môi trường", style: "width:auto" },
      h("option", { value: "dev", text: "DEV (hub)" }), h("option", { value: "live", text: "LIVE (chỉ bảng chỉnh online)" }),
      h("option", { value: "staging", text: "STAGING (bản chờ duyệt, bảng chỉnh online)" }));
    sel.value = ENV;
    sel.addEventListener("change", function () {
      if (anyDirty() && !confirm("Còn thay đổi chưa lưu. Đổi môi trường sẽ bỏ chúng?")) { sel.value = ENV; return; }
      try { localStorage.setItem(ENV_KEY, sel.value); } catch (e) { /* query string still works */ }
      var q = new URLSearchParams(location.search); q.set("env", sel.value);
      location.search = q.toString();
    });
    links.insertBefore(sel, links.firstChild);
    // Ở DEV: hai nút luôn thấy trên đầu trang, mở hộp chép mọi bảng chỉnh online sang STAGING / LIVE (tick "Chọn tất cả" rồi ghi).
    if (!ON_LIVE) {
      var after = sel.nextSibling;
      [["staging", "Đưa DEV lên STAGING…"], ["live", "Đưa DEV lên LIVE…"]].forEach(function (x) {
        links.insertBefore(h("button", { class: "btn btn--ghost", id: "btn-deploy-top-" + x[0], type: "button", text: x[1],
          title: "So mọi bảng chỉnh online giữa DEV và " + stageName(x[0]) + ", chọn tất cả hoặc từng dòng rồi ghi",
          onclick: function () { openDeploy(S.current || "", x[0]); } }), after);
      });
    }
    var info = h("p", { class: "dz-help", id: "dz-envinfo" });
    var sub = document.querySelector(".hub-subtitle");
    if (sub) {
      if (ENV === "live") sub.textContent = "Sửa các bảng chỉnh online trên GameSpark LIVE, có hiệu lực sau tối đa 10 giây. Bảng khác đổi theo snapshot phát hành.";
      if (ENV === "staging") sub.textContent = "Sửa các bảng chỉnh online trên stage staging của LIVE (bản iOS/Android chờ duyệt), có hiệu lực sau tối đa 10 giây. Đưa staging lên LIVE thì các số này đi theo.";
      sub.after(info);
    }
    document.body.classList.toggle("dz-env-live", ON_LIVE);
    renderEnvInfo();
  }

  // ---------- boot ----------

  function boot() {
    buildEnvSwitch();
    buildNav();
    updateNav();
    $("btn-discard").addEventListener("click", discard);
    $("btn-review").addEventListener("click", openReview);
    loadList();
    setInterval(poll, POLL_MS);
    window.addEventListener("focus", function () { if (S.loaded) loadList(); });
    window.addEventListener("beforeunload", function (ev) {
      if (anyDirty()) { ev.preventDefault(); ev.returnValue = ""; }
    });
  }

  window.DesignEditor = { diffDocs: diffDocs, parseInput: parseInput, skinImageError: skinImageError, pngSize: pngSize, deployDiff: deployDiff,
    deployMerge: deployMerge, vnToInput: vnToInput, inputToVn: inputToVn };
  boot();
})();
