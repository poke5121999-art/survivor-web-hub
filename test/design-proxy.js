// Real GameSpark DEV test of the gs-design proxy core. Saves are dryRun only: nothing is written.
const fs = require("node:fs");
const path = require("node:path");

const cred = JSON.parse(fs.readFileSync(process.env.USERPROFILE + "/.hlo-gs/credentials", "utf8"))
  .credentials.find((c) => c.project === "repo-2d-topdown");
const env = { base: cred.base, project: cred.project, key: cred.key, secret: cred.secret };

let failed = 0;
function check(name, ok, detail) {
  if (!ok) failed++;
  console.log(`${ok ? "✔" : "✘"} ${name} — ${detail}`);
}

function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function shuffleKeys(v) {
  if (Array.isArray(v)) return v.map(shuffleKeys);
  if (v && typeof v === "object") return Object.fromEntries(shuffle(Object.keys(v)).map((k) => [k, shuffleKeys(v[k])]));
  return v;
}

(async () => {
  const core = await import("file:///" + path.resolve(__dirname, "../supabase/functions/gs-design/core.js").replace(/\\/g, "/"));
  const { KNOWN, hashDocs, handleAction } = core;
  const act = (b) => handleAction(b, env);

  const list = await act({ action: "list" });
  const names = Object.keys(list.json.tables || {});
  check("list names", list.status === 200 && names.length === KNOWN.length && names.every((n, i) => n === KNOWN[i]) && KNOWN.includes("weapon_upgrade"),
    `status ${list.status}, ${names.length} tables`);
  check("list quests.exists", list.json.tables.quests.exists === true, `exists=${list.json.tables.quests.exists}`);

  // Online-tuned tables read cd_live_config (cloudcode lib/liveconfig.js), the rest md_; stage_rules is md_ + live groups.
  const src = (t) => list.json.tables[t].source;
  // Moved 2026-12-10: no cd_live_config doc until tools/live-config-migrate.mjs --apply or the first save, so md_ until then.
  const NEW_1210 = ["gacha_rules", "gacha_wheel", "upgrade", "tactics", "passives", "loadout", "loot_cap", "extract_quota", "safes_chests", "run_timers",
    "station_rules", "station_gear", "station_healthpacks", "station_upgrades", "station_vehicles", "shop_rules"];
  check("live tables read cd_live_config", core.LIVE_WHOLE.every((t) => src(t) === "live" || ((t === "mail_campaigns" || t === "auction_rules" || t === "weapon_upgrade" || t === "upgrade_v2" || NEW_1210.includes(t)) && src(t) === "md" /* no doc until the first save */)) && src("stage_rules") === "live+md" && src("foes") === "md",
    core.LIVE_WHOLE.map((t) => t + ":" + src(t)).join(" ") + " stage_rules:" + src("stage_rules") + " foes:" + src("foes"));
  const composed = core.composeGroups("stage_rules", [{ _id: "default", fireRange: 4, voice: { refR: 6 }, tts: { on: 1 } }], { voice: { refR: 9 }, features: { cartHoldClose: false }, fireRange: 99 });
  check("composeGroups: group keys only from live, md_ group keys dropped, other keys kept",
    JSON.stringify(composed) === JSON.stringify([{ _id: "default", fireRange: 4, voice: { refR: 9 }, features: { cartHoldClose: false } }]), JSON.stringify(composed));
  const dd = core.diffDocs([{ _id: "a", x: 1, y: 2 }, { _id: "b", x: 1 }], [{ _id: "a", x: 1, y: 3 }, { _id: "c", x: 1 }]);
  check("diffDocs: update with fields, insert, delete", JSON.stringify(dd) ===
    JSON.stringify({ changes: [{ op: "update", _id: "a", fields: ["y"] }, { op: "insert", _id: "c" }, { op: "delete", _id: "b" }], counts: { insert: 1, update: 1, delete: 1, unchanged: 0 } }), JSON.stringify(dd));

  // crew is stored in md_characters (cd_crew owns the logical name "crew" on DEV): the card must read and dry-save it.
  const crewSeed = JSON.parse(fs.readFileSync("D:/REPO_Meta/gamespark-config/crew.json", "utf8"));
  const crew = await act({ action: "get", table: "crew" });
  check("crew reads md_characters", core.COLLECTION.crew === "characters" && crew.status === 200 && crew.json.exists === true &&
    list.json.tables.crew.exists === true && crew.json.docs.length === crewSeed.length, `status ${crew.status}, ${crew.json.docs && crew.json.docs.length} docs`);
  const crewDry = await act({ action: "save", table: "crew", docs: crew.json.docs, baseHash: crew.json.hash, dryRun: true });
  check("crew dryRun save on md_characters", crewDry.status === 200 && crewDry.json.applied === false && crewDry.json.changes.length === 0,
    `status ${crewDry.status}, counts=${JSON.stringify(crewDry.json.counts)}`);

  const got = await act({ action: "get", table: "quests" });
  const daily = got.json.docs.find((d) => d._id === "daily");
  check("quests daily.pick is number", !!daily && typeof daily.pick === "number", `pick=${JSON.stringify(daily && daily.pick)}`);
  check("get hash equals list hash", got.json.hash === list.json.tables.quests.hash, got.json.hash.slice(0, 12));

  const shuffled = shuffle(got.json.docs).map(shuffleKeys);
  check("hash order-independent", (await hashDocs(shuffled)) === got.json.hash, "shuffled docs and keys");

  const edited = JSON.parse(JSON.stringify(got.json.docs));
  edited.find((d) => d._id === "daily").pick += 1;
  const dry = await act({ action: "save", table: "quests", docs: edited, baseHash: got.json.hash, dryRun: true });
  const j = dry.json;
  check("dryRun quests", dry.status === 200 && j.applied === false && j.counts && j.counts.update === 1 &&
    j.changes.length === 1 && j.changes[0].fields.join() === "pick",
    `status ${dry.status}, applied=${j.applied}, counts=${JSON.stringify(j.counts)}, changes=${JSON.stringify(j.changes)}`);

  const wrong = await act({ action: "save", table: "quests", docs: got.json.docs, baseHash: "0".repeat(64), dryRun: true });
  check("wrong baseHash conflict", wrong.status === 409 && wrong.json.error.code === "CONFLICT" && wrong.json.current.hash === got.json.hash,
    `status ${wrong.status}, ${wrong.json.error && wrong.json.error.code}`);

  const h = got.json.hash;
  const modesSeed = JSON.parse(fs.readFileSync("D:/REPO_Meta/gamespark-config/modes.json", "utf8"));
  const pvpFake = modesSeed.find((d) => d._id === "pvp").fake;
  const pvpScore = modesSeed.find((d) => d._id === "pvp").score;
  const pvpBots = modesSeed.find((d) => d._id === "pvp").bots;
  const pvpArena = modesSeed.find((d) => d._id === "pvp").arena;
  const mapsSeed = JSON.parse(fs.readFileSync("D:/REPO_Meta/gamespark-config/pvp_maps.json", "utf8"));
  const seedWin = {};
  new Function("window", fs.readFileSync(path.resolve(__dirname, "../data/design-defaults.js"), "utf8"))(seedWin);
  const upV2 = seedWin.DESIGN_DEFAULTS.tables.upgrade_v2[0], weaponUp = seedWin.DESIGN_DEFAULTS.tables.weapon_upgrade[0];
  for (const [t, d] of [["upgrade_v2", upV2], ["weapon_upgrade", { ...weaponUp, heroRate4: 0.044, allApps: true }]]) {
    const r = await act({ action: "save", baseHash: (await act({ action: "get", table: t })).json.hash, dryRun: true, table: t, docs: [d] });
    check(t + " số gốc qua được luật kiểm", r.status === 200 && r.json.applied === false, `status ${r.status}, ${r.json.error ? r.json.error.message : JSON.stringify(r.json.counts)}`);
  }
  const invalid = [
    ["unknown table", { table: "nope", docs: [] }],
    ["duplicate _id", { table: "quests", docs: [{ _id: "a" }, { _id: "a" }] }],
    ["$ key", { table: "quests", docs: [{ _id: "a", $bad: 1 }] }],
    ["non-array docs", { table: "quests", docs: { _id: "a" } }],
    ["gacha_banners open không phải boolean", { table: "gacha_banners", docs: [{ _id: "char", open: "yes" }] }],
    ["modes _id lạ", { table: "modes", docs: [{ _id: "arena", open: true }] }],
    ["modes open không phải boolean", { table: "modes", docs: [{ _id: "coop", open: "yes" }] }],
    ["modes localOpen không phải boolean", { table: "modes", docs: [{ _id: "coop", open: true, localOpen: "yes" }] }],
    ["modes localOpen ngoài coop", { table: "modes", docs: [{ _id: "pvp", open: true, localOpen: true }] }],
    ["modes fakeOnline ngoài pvp", { table: "modes", docs: [{ _id: "coop", open: true, fakeOnline: true }] }],
    ["modes fakeOnline không phải boolean", { table: "modes", docs: [{ _id: "pvp", open: true, fakeOnline: "yes" }] }],
    ["modes fake ngoài pvp", { table: "modes", docs: [{ _id: "endless_coop", open: false, fake: { ...pvpFake } }] }],
    ["modes fake không phải object", { table: "modes", docs: [{ _id: "pvp", open: true, fake: 5 }] }],
    ["modes fake queueMin > queueMax", { table: "modes", docs: [{ _id: "pvp", open: true, fake: { ...pvpFake, queueMin: 20, queueMax: 12 } }] }],
    ["modes fake pingMin > pingMax", { table: "modes", docs: [{ _id: "pvp", open: true, fake: { ...pvpFake, pingMin: 200, pingMax: 144 } }] }],
    ["modes fake countdown 0", { table: "modes", docs: [{ _id: "pvp", open: true, fake: { ...pvpFake, countdown: 0 } }] }],
    ["modes fake countdown 11", { table: "modes", docs: [{ _id: "pvp", open: true, fake: { ...pvpFake, countdown: 11 } }] }],
    ["modes fake countdown lẻ", { table: "modes", docs: [{ _id: "pvp", open: true, fake: { ...pvpFake, countdown: 2.5 } }] }],
    ["modes fake ping lẻ", { table: "modes", docs: [{ _id: "pvp", open: true, fake: { ...pvpFake, pingMin: 14.5 } }] }],
    ["modes fake số âm", { table: "modes", docs: [{ _id: "pvp", open: true, fake: { ...pvpFake, fullHold: -1 } }] }],
    ["modes fake số quá lớn", { table: "modes", docs: [{ _id: "pvp", open: true, fake: { ...pvpFake, queueMax: 1000 } }] }],
    ["modes fake số là chuỗi", { table: "modes", docs: [{ _id: "pvp", open: true, fake: { ...pvpFake, estimate: "8" } }] }],
    ["modes fake names không phải chuỗi", { table: "modes", docs: [{ _id: "pvp", open: true, fake: { ...pvpFake, names: ["An", "Bình"] } }] }],
    ["modes score ngoài pvp", { table: "modes", docs: [{ _id: "coop", open: true, score: { ...pvpScore } }] }],
    ["modes score không phải object", { table: "modes", docs: [{ _id: "pvp", open: true, score: 5 }] }],
    ["modes score kill âm", { table: "modes", docs: [{ _id: "pvp", open: true, score: { ...pvpScore, kill: -1 } }] }],
    ["modes score death âm", { table: "modes", docs: [{ _id: "pvp", open: true, score: { ...pvpScore, death: -0.5 } }] }],
    ["modes score assistWindow 0", { table: "modes", docs: [{ _id: "pvp", open: true, score: { ...pvpScore, assistWindow: 0 } }] }],
    ["modes score assistWindow 61", { table: "modes", docs: [{ _id: "pvp", open: true, score: { ...pvpScore, assistWindow: 61 } }] }],
    ["modes score số là chuỗi", { table: "modes", docs: [{ _id: "pvp", open: true, score: { ...pvpScore, money: "0.01" } }] }],
    ["modes score kill âm khi doc có fake hợp lệ", { table: "modes", docs: [{ _id: "pvp", open: true, fakeOnline: true, fake: modesSeed.find((d) => d._id === "pvp").fake, score: { ...pvpScore, kill: -1 } }] }],
    ["modes bots ngoài pvp", { table: "modes", docs: [{ _id: "coop", open: true, bots: { ...pvpBots } }] }],
    ["modes bots không phải object", { table: "modes", docs: [{ _id: "pvp", open: true, bots: 5 }] }],
    ["modes bots swingArc 0", { table: "modes", docs: [{ _id: "pvp", open: true, bots: { ...pvpBots, swingArc: 0 } }] }],
    ["modes bots brains không phải danh sách", { table: "modes", docs: [{ _id: "pvp", open: true, bots: { ...pvpBots, brains: { id: "a" } } }] }],
    ["modes bots brains mã trùng", { table: "modes", docs: [{ _id: "pvp", open: true, bots: { ...pvpBots, brains: [pvpBots.brains[0], pvpBots.brains[0]] } }] }],
    ["modes bots brains mã có dấu", { table: "modes", docs: [{ _id: "pvp", open: true, bots: { ...pvpBots, brains: [{ ...pvpBots.brains[0], id: "săn" }] } }] }],
    ["modes bots brains hunt 11", { table: "modes", docs: [{ _id: "pvp", open: true, bots: { ...pvpBots, brains: [{ ...pvpBots.brains[0], jobs: { ...pvpBots.brains[0].jobs, hunt: 11 } }] } }] }],
    ["modes bots brains việc lạ", { table: "modes", docs: [{ _id: "pvp", open: true, bots: { ...pvpBots, brains: [{ ...pvpBots.brains[0], jobs: { dance: 1 } }] } }] }],
    ["modes bots brains caution -2", { table: "modes", docs: [{ _id: "pvp", open: true, bots: { ...pvpBots, brains: [{ ...pvpBots.brains[0], traits: { caution: -2 } }] } }] }],
    ["modes bots brains tổng tỉ lệ 0", { table: "modes", docs: [{ _id: "pvp", open: true, bots: { ...pvpBots, brains: pvpBots.brains.map((r) => ({ ...r, weight: 0 })) } }] }],
    ["modes bots fumblePerSec 2", { table: "modes", docs: [{ _id: "pvp", open: true, bots: { ...pvpBots, fumblePerSec: 2 } }] }],
    ["modes bots strafeFlipMin > Max", { table: "modes", docs: [{ _id: "pvp", open: true, bots: { ...pvpBots, strafeFlipMin: 3, strafeFlipMax: 2 } }] }],
    ["modes bots retreatExitHp <= retreatHp", { table: "modes", docs: [{ _id: "pvp", open: true, bots: { ...pvpBots, retreatExitHp: 0.2 } }] }],
    ["modes bots traits engageMin > Max", { table: "modes", docs: [{ _id: "pvp", open: true, bots: { ...pvpBots, traits: { ...pvpBots.traits, engageMin: 1.5 } } }] }],
    ["modes bots traits engageMax 4", { table: "modes", docs: [{ _id: "pvp", open: true, bots: { ...pvpBots, traits: { ...pvpBots.traits, engageMax: 4 } } }] }],
    ["modes bots redropCooldown âm", { table: "modes", docs: [{ _id: "pvp", open: true, bots: { ...pvpBots, redropCooldown: { ...pvpBots.redropCooldown, pad: -1 } } }] }],
    ["modes arena ngoài pvp", { table: "modes", docs: [{ _id: "coop", open: true, arena: { ...pvpArena } }] }],
    ["modes arena lootCount lẻ", { table: "modes", docs: [{ _id: "pvp", open: true, arena: { ...pvpArena, lootCount: 1.5 } }] }],
    ["modes arena foeCount 101", { table: "modes", docs: [{ _id: "pvp", open: true, arena: { ...pvpArena, foeCount: 101 } }] }],
    ["modes arena respawnMode lạ", { table: "modes", docs: [{ _id: "pvp", open: true, arena: { ...pvpArena, respawnMode: "always" } }] }],
    ["modes arena respawnDelay 601", { table: "modes", docs: [{ _id: "pvp", open: true, arena: { ...pvpArena, respawnDelay: 601 } }] }],
    ["pvp_maps open không phải boolean", { table: "pvp_maps", docs: [{ ...mapsSeed[0], open: "yes" }] }],
    ["pvp_maps theme lạ", { table: "pvp_maps", docs: [{ ...mapsSeed[0], themes: ["vampire", "moon"] }] }],
    ["pvp_maps themes rỗng", { table: "pvp_maps", docs: [{ ...mapsSeed[0], themes: [] }] }],
    ["coop_rules netBackend lạ", { table: "coop_rules", docs: [{ _id: "default", netBackend: "udp" }] }],
    ["decor_lights màu sai", { table: "decor_lights", docs: [{ ...{ _id: "candle", color: "#ffa040", curve: "noise", pattern: "", decors: ["candlestick_triple"] }, color: "orange" }] }],
    ["decor_lights kiểu nhấp nháy lạ", { table: "decor_lights", docs: [{ ...{ _id: "candle", color: "#ffa040", curve: "noise", pattern: "", decors: ["candlestick_triple"] }, curve: "strobe" }] }],
    ["decor_lights pattern thiếu chuỗi", { table: "decor_lights", docs: [{ ...{ _id: "candle", color: "#ffa040", curve: "noise", pattern: "", decors: ["candlestick_triple"] }, curve: "pattern" }] }],
    ["decor_lights decors rỗng", { table: "decor_lights", docs: [{ ...{ _id: "candle", color: "#ffa040", curve: "noise", pattern: "", decors: ["candlestick_triple"] }, decors: [] }] }],
    ["upgrade_v2 plan thiếu một cấp", { table: "upgrade_v2", docs: [{ ...upV2, plan: upV2.plan.slice(1) }] }],
    ["upgrade_v2 loại cấp lạ", { table: "upgrade_v2", docs: [{ ...upV2, plan: ["bonus", ...upV2.plan.slice(1)] }] }],
    ["upgrade_v2 vàng âm", { table: "upgrade_v2", docs: [{ ...upV2, steps: [{ ...upV2.steps[0], star4: { gold: -1, shard: 0 } }, ...upV2.steps.slice(1)] }] }],
    ["upgrade_v2 dòng lạ", { table: "upgrade_v2", docs: [upV2, { ...upV2, _id: "test" }] }],
    ["weapon_upgrade heroRate4 bằng 4,4 thay vì 0,044", { table: "weapon_upgrade", docs: [{ ...weaponUp, heroRate4: 4.4 }] }],
    ["weapon_upgrade allApps là chuỗi", { table: "weapon_upgrade", docs: [{ ...weaponUp, allApps: "yes" }] }],
  ];
  const okDecor = await act({ action: "save", baseHash: (await act({ action: "get", table: "decor_lights" })).json.hash, dryRun: true, table: "decor_lights",
    docs: JSON.parse(fs.readFileSync("D:/REPO_Meta/gamespark-config/decor_lights.json", "utf8")) });
  check("decor_lights seed qua được luật kiểm", okDecor.status === 200, `status ${okDecor.status}, ${okDecor.json.error && okDecor.json.error.message}`);
  const okModes = await act({ action: "save", baseHash: (await act({ action: "get", table: "modes" })).json.hash, dryRun: true, table: "modes", docs: modesSeed });
  check("modes seed (pvp giả online) qua được luật kiểm", okModes.status === 200 && okModes.json.applied === false,
    `status ${okModes.status}, ${okModes.json.error ? okModes.json.error.message : JSON.stringify(okModes.json.counts)}`);
  const okMaps = await act({ action: "save", baseHash: (await act({ action: "get", table: "pvp_maps" })).json.hash, dryRun: true, table: "pvp_maps", docs: mapsSeed });
  check("pvp_maps seed qua được luật kiểm", okMaps.status === 200 && okMaps.json.applied === false, `status ${okMaps.status}, ${okMaps.json.error ? okMaps.json.error.message : JSON.stringify(okMaps.json.counts)}`);
  for (const [n, b] of invalid) {
    const r = await act({ action: "save", baseHash: h, dryRun: true, ...b });
    check("INVALID " + n, r.status === 400 && r.json.error.code === "INVALID", `status ${r.status}, ${r.json.error && r.json.error.message}`);
  }

  const listed = await act({ action: "list" });
  const gone = KNOWN.find((t) => !listed.json.tables[t].exists && fs.existsSync(`D:/REPO_Meta/gamespark-config/${t}.json`));
  if (!gone) console.log("ℹ dryRun missing table — bỏ qua: cả 37 bảng đều đã có trên DEV");
  else {
    const want = JSON.parse(fs.readFileSync(`D:/REPO_Meta/gamespark-config/${gone}.json`, "utf8"));
    const dm = await act({ action: "save", table: gone, docs: want, baseHash: listed.json.tables[gone].hash, dryRun: true });
    check(`dryRun missing table ${gone}`, dm.status === 200 && dm.json.counts.insert === want.length,
      `status ${dm.status}, insert=${dm.json.counts && dm.json.counts.insert}, expected ${want.length}`);
  }


  const li = await act({ action: "get", table: "loot_items" });
  const liFile = JSON.parse(fs.readFileSync("D:/REPO_Meta/gamespark-config/loot_items.json", "utf8"));
  check("loot_items đọc đủ qua nhiều trang (server cắt 50 dòng mỗi lần)", li.status === 200 && li.json.docs.length === liFile.length && li.json.hash === await hashDocs(liFile),
    `status ${li.status}, ${li.json.docs && li.json.docs.length} dòng, khớp file=${li.json.hash === await hashDocs(liFile)}`);

  // Cost guard: read is live and read-only; every guard_save below is refused before any write.
  const g = await act({ action: "guard" });
  const mNow = new Date().toISOString().slice(0, 7);
  check("guard đọc được", g.status === 200 && Array.isArray(g.json.rows) && g.json.rows.every((r) => r._id === "relay" || r._id === "vivox") &&
    g.json.month === mNow && mNow in g.json.meters && g.json.prevMonth in g.json.meters,
    `status ${g.status}, rows=${g.json.rows && g.json.rows.length}, months=${Object.keys(g.json.meters || {})}`);
  const relay = { _id: "relay", capUsd: 50, forceClosed: false, perGiB: 0.16, freeGiBPerCcu: 3, freeGiBCap: 150, perCcu: 0.16, freeCcu: 50, overheadBytes: 40, bytesFactor: 1 };
  const badGuard = [
    ["_id lạ", { ...relay, _id: "unity" }],
    ["số âm", { ...relay, capUsd: -1 }],
    ["số là chuỗi", { ...relay, capUsd: "20" }],
    ["relay mang reserve (chỉ vivox có)", { ...relay, reserve: 20 }],
    ["forceClosed không phải boolean", { ...relay, forceClosed: 1 }],
    ["trường lạ", { ...relay, freePcu: 5000 }],
    ["thiếu trường", (({ perCcu, ...rest }) => rest)(relay)],
    ["vivox mang trường của relay", { _id: "vivox", capUsd: 0, forceClosed: false, reserve: 250, freePcu: 5000, stepPcu: 5000, perStep: 2000, perGiB: 1 }],
  ];
  badGuard.push(["maxBytesPerMin 0", { ...relay, maxBytesPerMin: 0 }], ["maxBytesPerMin là chuỗi", { ...relay, maxBytesPerMin: "1048576" }],
    ["mixEvery số lẻ", { ...relay, mixEvery: 1.5 }], ["vivox mang maxBytesPerMin", { _id: "vivox", capUsd: 0, forceClosed: false, reserve: 250, freePcu: 5000, stepPcu: 5000, perStep: 2000, maxBytesPerMin: 1 }]);
  // The seed carries relay.maxBytesPerMin; the Online switch saves the row it read back, so the seed must pass as is.
  const seed = JSON.parse(fs.readFileSync("D:/REPO_Meta/gamespark-config/runtime/cost_guard.json", "utf8"));
  const seedBad = seed.map((d) => core.checkGuardDoc(d)).filter(Boolean);
  check("guard: hạt giống cost_guard.json (có maxBytesPerMin) qua được luật kiểm", seedBad.length === 0 && seed[0].maxBytesPerMin > 0,
    seedBad.join(" | ") || `maxBytesPerMin=${seed[0].maxBytesPerMin}`);
  check("guard: relay có mixEvery 3 qua được luật kiểm", core.checkGuardDoc({ ...relay, mixEvery: 3 }) === null, "");
  for (const [n, doc] of badGuard) {
    const r = await act({ action: "guard_save", doc });
    check("guard_save INVALID " + n, r.status === 400 && r.json.error.code === "INVALID", `status ${r.status}, ${r.json.error && r.json.error.message}`);
  }

  // Client gate: read is live and read-only; every gate_save below is refused before any write.
  const gate = await act({ action: "gate" });
  const off = JSON.stringify(core.GATE_OFF);
  check("gate đọc được, đủ hình doc", gate.status === 200 && typeof gate.json.exists === "boolean" &&
    Object.keys(gate.json.doc).join() === "_id,maintenance,netMaintenance,minBuild,storeUrls" && core.checkGateDoc(gate.json.doc) === null &&
    (gate.json.exists || JSON.stringify(gate.json.doc) === off),
    `status ${gate.status}, exists=${gate.json.exists}, doc=${JSON.stringify(gate.json.doc)}`);
  check("gate: doc tắt cổng qua được luật kiểm", core.checkGateDoc(JSON.parse(off)) === null, off);
  const gOk = { _id: "default", maintenance: { on: true, message: "x".repeat(300), until: "2026-10-20T01:30:00Z" },
    netMaintenance: { eos: { on: true, message: "EOS bảo trì", until: "2026-10-20T01:30:00Z" }, utp: { on: false, message: "", until: null } },
    minBuild: { webgl: 1234, android: 120, ios: 1e9 }, storeUrls: { android: "https://play.google.com/store/apps/details?id=a", ios: "" } };
  check("gate: doc đầy đủ hợp lệ qua được luật kiểm", core.checkGateDoc(gOk) === null, core.checkGateDoc(gOk) || "");
  const filled = core.fillGate({ _id: "default", maintenance: { on: true, message: "m", until: null } });
  check("gate: fillGate điền netMaintenance khi doc cũ thiếu", JSON.stringify(filled.netMaintenance) === JSON.stringify(core.GATE_OFF.netMaintenance) &&
    filled.netMaintenance.eos.on === false && filled.netMaintenance.utp.message === "" && filled.maintenance.on === true && core.checkGateDoc(filled) === null,
    JSON.stringify(filled.netMaintenance));
  const half = core.fillGate({ netMaintenance: { eos: { on: true, message: "e", until: "2026-10-20T01:30:00Z" }, utp: { on: "yes", message: 5, until: "bad" } } });
  check("gate: fillGate giữ eos hợp lệ, utp hỏng về giá trị tắt", half.netMaintenance.eos.on === true && half.netMaintenance.eos.message === "e" &&
    half.netMaintenance.utp.on === false && half.netMaintenance.utp.message === "" && half.netMaintenance.utp.until === null, JSON.stringify(half.netMaintenance));
  const seedFile = "D:/REPO_Meta/gamespark-config/runtime/client_gate.json";
  if (!fs.existsSync(seedFile)) console.log("ℹ gate: chưa có hạt giống runtime/client_gate.json — bỏ qua so khớp");
  else {
    const raw = JSON.parse(fs.readFileSync(seedFile, "utf8"));
    const docs = Array.isArray(raw) ? raw : [raw];
    check("gate: hạt giống client_gate.json qua được luật kiểm", docs.length === 1 && core.checkGateDoc(docs[0]) === null,
      docs.map((d) => core.checkGateDoc(d)).filter(Boolean).join(" | ") || JSON.stringify(docs[0]));
  }
  const gm = (patch) => ({ ...gOk, ...patch });
  check("gate: lời nhắn mạng đúng 300 ký tự qua được", core.checkGateDoc(gm({ netMaintenance: { ...gOk.netMaintenance, utp: { on: true, message: "x".repeat(300), until: null } } })) === null, "300 ký tự");
  const badGate = [
    ["_id lạ", gm({ _id: "live" })],
    ["trường lạ", gm({ note: "x" })],
    ["thiếu storeUrls", (({ storeUrls, ...rest }) => rest)(gOk)],
    ["maintenance.on là chuỗi", gm({ maintenance: { ...gOk.maintenance, on: "true" } })],
    ["maintenance thiếu until", gm({ maintenance: { on: false, message: "" } })],
    ["maintenance có trường lạ", gm({ maintenance: { ...gOk.maintenance, by: "a" } })],
    ["lời nhắn 301 ký tự", gm({ maintenance: { ...gOk.maintenance, message: "x".repeat(301) } })],
    ["lời nhắn là số", gm({ maintenance: { ...gOk.maintenance, message: 5 } })],
    ["until không có Z", gm({ maintenance: { ...gOk.maintenance, until: "2026-10-20T08:30:00" } })],
    ["until +07:00", gm({ maintenance: { ...gOk.maintenance, until: "2026-10-20T08:30:00+07:00" } })],
    ["until ngày 30/2", gm({ maintenance: { ...gOk.maintenance, until: "2026-02-30T00:00:00Z" } })],
    ["until là số", gm({ maintenance: { ...gOk.maintenance, until: 1792458000000 } })],
    ["minBuild số lẻ", gm({ minBuild: { ...gOk.minBuild, android: 1.5 } })],
    ["minBuild âm", gm({ minBuild: { ...gOk.minBuild, ios: -1 } })],
    ["minBuild quá 10^9", gm({ minBuild: { ...gOk.minBuild, webgl: 1e9 + 1 } })],
    ["minBuild là chuỗi", gm({ minBuild: { ...gOk.minBuild, webgl: "5" } })],
    ["minBuild thiếu ios", gm({ minBuild: { webgl: 0, android: 0 } })],
    ["minBuild có editor", gm({ minBuild: { ...gOk.minBuild, editor: 0 } })],
    ["storeUrls http", gm({ storeUrls: { ...gOk.storeUrls, ios: "http://apps.apple.com/app/id1" } })],
    ["storeUrls không phải link", gm({ storeUrls: { ...gOk.storeUrls, android: "play store" } })],
    ["storeUrls javascript:", gm({ storeUrls: { ...gOk.storeUrls, android: "javascript:alert(1)" } })],
    ["storeUrls có trường lạ", gm({ storeUrls: { ...gOk.storeUrls, webgl: "" } })],
    ["thiếu netMaintenance", (({ netMaintenance, ...rest }) => rest)(gOk)],
    ["netMaintenance thiếu utp", gm({ netMaintenance: { eos: gOk.netMaintenance.eos } })],
    ["netMaintenance có id lạ", gm({ netMaintenance: { ...gOk.netMaintenance, relay: gOk.netMaintenance.utp } })],
    ["netMaintenance.eos.on là chuỗi", gm({ netMaintenance: { ...gOk.netMaintenance, eos: { ...gOk.netMaintenance.eos, on: "yes" } } })],
    ["netMaintenance.utp lời nhắn 301 ký tự", gm({ netMaintenance: { ...gOk.netMaintenance, utp: { on: false, message: "x".repeat(301), until: null } } })],
    ["netMaintenance.eos until không có Z", gm({ netMaintenance: { ...gOk.netMaintenance, eos: { ...gOk.netMaintenance.eos, until: "2026-10-20T08:30:00" } } })],
    ["netMaintenance.eos thiếu until", gm({ netMaintenance: { ...gOk.netMaintenance, eos: { on: true, message: "" } } })],
    ["doc không phải object", []],
  ];
  for (const [n, doc] of badGate) {
    const r = await act({ action: "gate_save", doc });
    check("gate_save INVALID " + n, r.status === 400 && r.json.error.code === "INVALID", `status ${r.status}, ${r.json.error && r.json.error.message}`);
  }


  // ---- skins: LIVE_WHOLE, row rules, image upload (offline: storage and GameSpark are stubbed, nothing real is called) ----
  check("skins is KNOWN and LIVE_WHOLE", KNOWN.includes("skins") && core.LIVE_WHOLE.includes("skins"), "ok");
  const okSkin = { _id: "bao_lady", crew: "bao", name: "Flare Lady", ver: 1, price: [{ cur: "gem", amount: 300 }], source: "shop", from: 0, until: 0, order: 10, on: true };
  const badSkins = [["mã hoa", { ...okSkin, _id: "Bao-Lady" }], ["thiếu crew", { ...okSkin, crew: "" }], ["tên trống", { ...okSkin, name: " " }], ["cur lạ", { ...okSkin, price: [{ cur: "diamond", amount: 1 }] }],
    ["giá 0", { ...okSkin, price: [{ cur: "gem", amount: 0 }] }], ["trùng cur", { ...okSkin, price: [{ cur: "gem", amount: 1 }, { cur: "gem", amount: 2 }] }],
    ["source lạ", { ...okSkin, source: "gift" }], ["until trước from", { ...okSkin, from: 5000, until: 4000 }], ["sha sai", { ...okSkin, still: { sha256: "xyz" } }],
    ["walk rộng không chia n", { ...okSkin, walk: { w: 384, h: 128, n: 5 } }], ["still cao lẻ", { ...okSkin, still: { w: 64, h: 127 } }], ["url http", { ...okSkin, still: { url: "http://x/y.png" } }]];
  {
    const r0 = await handleAction({ action: "save", table: "skins", docs: [{ ...okSkin, price: [{ cur: "paidGem", amount: 120 }, { cur: "gem", amount: 300 }] }], baseHash: "x", dryRun: true }, env, () => { throw new Error("không được gọi mạng"); });
    check("skins save nhận giá paidGem (Ngọc nạp): qua kiểm hàng, không INVALID", !(r0.status === 400 && r0.json.error && r0.json.error.code === "INVALID"), `status ${r0.status}, ${r0.json.error && r0.json.error.message}`);
  }
  {
    const okVfx = { ...okSkin, vfx: { cast: { url: "https://x.test/c.png", sha256: "a".repeat(64), bytes: 1000, w: 768, h: 96, n: 8, fps: 24 } }, fullArt: { url: "https://x.test/f.png", sha256: "b".repeat(64), bytes: 3000000, w: 2816, h: 4096 }, subtitle: "Beach" };
    const rOk = await handleAction({ action: "save", table: "skins", docs: [okVfx], baseHash: "x", dryRun: true }, env, () => { throw new Error("không được gọi mạng"); });
    check("skins save nhận vfx + fullArt 2816x4096 + subtitle (không INVALID)", !(rOk.status === 400 && rOk.json.error && rOk.json.error.code === "INVALID"), `status ${rOk.status}, ${rOk.json.error && rOk.json.error.message}`);
    const badExtra = [["vfx tên hoa", { ...okSkin, vfx: { Cast: { url: "" } } }], ["vfx fps 0", { ...okSkin, vfx: { cast: { url: "https://x.test/c.png", sha256: "a".repeat(64), bytes: 10, w: 96, h: 96, n: 1, fps: 0 } } }],
      ["fullArt 4097 px", { ...okSkin, fullArt: { url: "https://x.test/f.png", sha256: "b".repeat(64), bytes: 10, w: 4097, h: 100 } }], ["fullArt 7 MB", { ...okSkin, fullArt: { url: "https://x.test/f.png", sha256: "b".repeat(64), bytes: 7e6, w: 100, h: 100 } }],
      ["subtitle dài", { ...okSkin, subtitle: "x".repeat(41) }]];
    for (const [n, d] of badExtra) {
      const r1 = await handleAction({ action: "save", table: "skins", docs: [d], baseHash: "x", dryRun: true }, env, () => { throw new Error("không được gọi mạng"); });
      check("skins save INVALID " + n, r1.status === 400 && r1.json.error.code === "INVALID", `status ${r1.status}, ${r1.json.error && r1.json.error.message}`);
    }
    const { skinImageError } = core;
    check("skinImageError: fullart 2816x4096 3 MB hợp lệ", skinImageError("fullart", 0, 3e6, { w: 2816, h: 4096 }) === null, "");
    check("skinImageError: fullart 4500 px bị từ chối kèm lý do GPU", /4096.*GPU/.test(skinImageError("fullart", 0, 1e6, { w: 4500, h: 100 }) || ""), skinImageError("fullart", 0, 1e6, { w: 4500, h: 100 }));
    check("skinImageError: fullbg 7 MB bị từ chối", /tối đa 6 MB/.test(skinImageError("fullbg", 0, 7e6, { w: 100, h: 100 }) || ""), "");
    check("skinImageError: vfx 8 khung ok, n=0 lỗi", skinImageError("vfx", 8, 1000, { w: 768, h: 96 }) === null && /từ 1 đến 64/.test(skinImageError("vfx", 0, 1000, { w: 768, h: 96 }) || ""), "");
    const rBig = await handleAction({ action: "upload_skin", kind: "fullart", data: "A".repeat(9 * 1024 * 1024) }, Object.assign({}, env, { storage: { url: "https://x.test", key: "k" } }), () => { throw new Error("không được gọi mạng"); });
    check("upload fullart quá 6 MB bị từ chối trước khi gọi Storage", rBig.status === 400 && rBig.json.error.code === "SKIN_IMAGE" && /6 MB/.test(rBig.json.error.message), rBig.json.error && rBig.json.error.message);
  }
  for (const [n, d] of badSkins) {
    const r = await handleAction({ action: "save", table: "skins", docs: [d], baseHash: "x", dryRun: true }, env, () => { throw new Error("không được gọi mạng"); });
    check("skins save INVALID " + n, r.status === 400 && r.json.error.code === "INVALID", `status ${r.status}, ${r.json.error && r.json.error.message}`);
  }
  const png = (w, h) => { const b = new Uint8Array(40); b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]); const dv = new DataView(b.buffer); dv.setUint32(16, w); dv.setUint32(20, h); return b; };
  const b64 = (u) => Buffer.from(u).toString("base64");
  const store = { calls: [], objects: new Set(), bucket: false, headers: null };
  const fakeStore = async (url, init = {}) => {
    const m = init.method || "GET"; store.calls.push(m + " " + url.replace(/^https:\/\/x\.test/, ""));
    const R = (status, body) => new Response(body || "", { status });
    if (m === "HEAD") return R(store.objects.has(url.split("/").pop()) ? 200 : 404);
    if (url.endsWith("/storage/v1/bucket")) { if (store.bucket) return R(409, '{"error":"Duplicate"}'); store.bucket = true; return R(200, "{}"); }
    if (!store.bucket) return R(404, '{"statusCode":"404","error":"Bucket not found"}');
    const name = url.split("/").pop(); store.headers = init.headers;
    if (store.objects.has(name)) return R(409, '{"error":"Duplicate"}');
    store.objects.add(name); return R(200, "{}");
  };
  const stEnv = { ...env, storage: { url: "https://x.test", key: "svc" } };
  const up = (b, e = stEnv) => handleAction(b, e, fakeStore);
  let r = await up({ action: "upload_skin", kind: "still", data: b64(png(64, 127)) });
  check("upload: ảnh cao lẻ bị từ chối, không gọi Storage", r.status === 400 && r.json.error.code === "SKIN_IMAGE" && store.calls.length === 0, r.json.error && r.json.error.message);
  r = await up({ action: "upload_skin", kind: "walk", n: 5, data: b64(png(384, 128)) });
  check("upload: walk n không chia hết chiều rộng bị từ chối", r.status === 400 && /không chia hết/.test(r.json.error.message) && store.calls.length === 0, r.json.error && r.json.error.message);
  r = await up({ action: "upload_skin", kind: "still", data: b64(png(3000, 128)) });
  check("upload: rộng 3000 px bị từ chối", r.status === 400 && /2048/.test(r.json.error.message), r.json.error && r.json.error.message);
  r = await up({ action: "upload_skin", kind: "still", data: "A".repeat(800 * 1024) });
  check("upload: data quá 512 KB bị từ chối", r.status === 400 && r.json.error.code === "SKIN_IMAGE", r.json.error && r.json.error.message);
  r = await up({ action: "upload_skin", kind: "still", data: b64(new TextEncoder().encode("hello hello hello hello hello hello hello hello")) });
  check("upload: không phải PNG bị từ chối", r.status === 400 && /PNG/.test(r.json.error.message), r.json.error && r.json.error.message);
  r = await up({ action: "upload_skin", kind: "still", data: b64(png(64, 128)) }, env);
  check("upload: thiếu cấu hình storage trả CONFIG", r.status === 500 && r.json.error.code === "CONFIG", r.json.error && r.json.error.code);
  const good = png(64, 128), want = require("node:crypto").createHash("sha256").update(good).digest("hex");
  r = await up({ action: "upload_skin", kind: "still", data: b64(good) });
  check("upload: lần đầu tạo bucket public rồi lưu <sha256>.png", r.status === 200 && r.json.sha256 === want && r.json.url === `https://x.test/storage/v1/object/public/skins/${want}.png` && r.json.w === 64 && r.json.h === 128 &&
    r.json.bytes === good.length && store.bucket && store.objects.has(want + ".png"), store.calls.join(" ; "));
  check("upload: header cache-control immutable 1 năm", /max-age=31536000/.test(store.headers["Cache-Control"]) && /immutable/.test(store.headers["Cache-Control"]), store.headers["Cache-Control"]);
  const n1 = store.calls.length;
  r = await up({ action: "upload_skin", kind: "still", data: b64(good) });
  check("upload: cùng byte thì không gửi lại (chỉ HEAD)", r.status === 200 && r.json.existed === true && store.calls.length === n1 + 1 && store.calls[n1].startsWith("HEAD"), store.calls.slice(n1).join(" ; "));
  store.objects.clear(); store.bucket = true;
  r = await up({ action: "upload_skin", kind: "walk", n: 6, data: b64(png(384, 128)) });
  check("upload: bucket đã có (409 khi tạo) vẫn chạy đúng, không tạo lại", r.status === 200 && !store.calls.slice(-3).some((c) => c.endsWith("/bucket")), store.calls.slice(-2).join(" ; "));

  console.log(failed ? `FAIL (${failed} check(s) failed)` : "PASS");
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log("✘ exception — " + e.message); console.log("FAIL"); process.exit(1); });
