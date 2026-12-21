/* Auto Arena · Đấu trường Dominus — the browser client.
 * Rules: window.AAE (the repo's sim and progression core, bundled; AAE.act is the local server).
 * Data: window.AAD (names, texts, icons, sprite atlases; web-dominus/build.py).
 * Screens follow the approved mockup (web-dominus/mockup/template.html); fights play the sim's battle log. */
"use strict";
(() => {
const E = window.AAE, G = E.game, D = window.AAD;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const KEY = "aa-dominus-v1", SAVE_V = 1;
const RAR = {common: "Thường", rare: "Hiếm", elite: "Tinh anh", epic: "Sử thi", legendary: "Huyền thoại", mythical: "Thần thoại"};
const RCOL = Object.fromEntries(D.rarities.map(r => [r.id, r.colour]));
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const ATTR = {hp: "Máu", str: "Sức mạnh", agi: "Nhanh nhẹn", spd: "Tốc độ"};
const ATTR_ICON = {hp: "stat_hp", str: "stat_damage", agi: "stat_combo", spd: "stat_speed"};
const KIND = {skill: "Kỹ năng", weapon: "Vũ khí", companion: "Chiến thú"};
const CODE = {GOLD: ["Vàng", "gold"], GEM: ["Ngọc", "gem"], SKILL_TOKEN: ["Thẻ kỹ năng", "token_skill"], WEAPON_TOKEN: ["Thẻ vũ khí", "token_weapon"],
  PET_TOKEN: ["Thẻ chiến thú", "token_pet"], COMMON_FRAG: ["Mảnh thường", "frag_common"], RARE_FRAG: ["Mảnh hiếm", "frag_rare"],
  ELITE_FRAG: ["Mảnh tinh anh", "frag_elite"], EPIC_FRAG: ["Mảnh sử thi", "frag_elite"], RAID_TICKET: ["Vé đột kích", "raid_ticket"]};
const ITEM = {elite_frag: ["Mảnh tinh anh", "item_elite_frag"], rare_frag: ["Mảnh hiếm", "item_rare_frag"], common_frag: ["Mảnh thường", "frag_common"],
  random_all_hero: ["Anh hùng ngẫu nhiên", "random_all_hero"], random_all_token: ["Thẻ nâng cấp ngẫu nhiên", "token_all"],
  huge_box: ["Rương khổng lồ", "item_huge_box"], big_box: ["Rương lớn", "box_big"], small_box: ["Rương nhỏ", "box_small"]};
const QUEST = {wins: n => `Thắng ${n} trận`, winStreak: n => `Đạt chuỗi ${n} trận thắng`, goldCollected: n => `Kiếm ${fmt(n)} vàng ở đấu trường`,
  heroesUsed: n => `Ra trận với ${n} anh hùng khác nhau`, boxesOpened: n => `Mở ${n} rương`};
const ADJ = ["Xám", "Đỏ", "Bạc", "Lửa", "Gió", "Đêm", "Sấm", "Băng", "Rừng", "Núi", "Biển", "Vàng", "Tím", "Đen", "Trắng", "Nhỏ", "Lớn", "Già", "Trẻ", "Hung", "Lì", "Lặng", "Nhanh", "Say"];
const NOUN = ["Hổ", "Sói", "Ưng", "Gấu", "Báo", "Rắn", "Cáo", "Mèo", "Trâu", "Rồng", "Quạ", "Cú", "Kiếm Khách", "Võ Sĩ", "Lãng Khách", "Thợ Săn", "Hiệp Sĩ", "Đấu Sĩ", "Phù Thuỷ", "Cung Thủ"];
const SHOUTS = ["Đánh nữa đi!", "Hay lắm!", "Đứng dậy nào!", "Tao cược cho cô ấy!", "Nhanh lên chứ!", "Trúng rồi!", "Đừng lùi!", "Thêm một đòn nữa!", "Cố lên!", "Ối giời!"];
const TIPS = ["Mẹo: bộ đồ quyết định cách chiến binh đánh. Bạn chọn đồ, trận tự chạy.", "Mẹo: chiến thú đánh cùng chủ và có thanh máu riêng.",
  "Mẹo: thắng liền 1, 3, 5, 7, 10 trận để nhận ngọc chuỗi thắng.", "Mẹo: đối thủ xếp từ yếu tới mạnh; đối thủ mạnh trả thưởng cao hơn."];
const ARCH = {balanced: "Cân bằng", fast: "Nhanh nhẹn", tank: "Chống chịu", combo: "Đánh liên hoàn", evasive: "Né tránh", guard: "Phòng thủ", counter: "Phản đòn", reversal: "Đảo đòn", heavy: "Đòn nặng", "heavy hitter": "Đòn nặng", precise: "Chính xác", "quick combo": "Liên hoàn nhanh"};
const fmt = n => Math.round(n).toLocaleString("vi-VN");
const ui = n => `a/ui/${n}.webp`;
const ent = k => D.entries[k] || {n: k.split(":")[1] || k, d: "", l: [], i: "skill_stat"};
const heroName = b => (D.heroes[b] || {n: b}).n;
const rivalName = n => Array.isArray(n) ? `${NOUN[n[1] % NOUN.length]} ${ADJ[n[0] % ADJ.length]}` : String(n);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));

/* ---------------- profile and the local server ---------------- */
let P = null;
function now(){ return Date.now() + (P && P.shift || 0); }
function today(){ return E.dayOf(G, now()); }
function persist(){
  try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) { toast("Không lưu được tiến độ (bộ nhớ trình duyệt đầy?)."); }
}
function loadProfile(){
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { raw = null; }
  if (!raw || raw.v !== SAVE_V || !raw.store || raw.store.v !== E.STORE_VERSION) return null;
  try { E.parseSave(G, JSON.parse(JSON.stringify({...raw.store.save, homeBase: null}))); } catch (e) { console.warn("save unreadable", e); return null; }
  return raw;
}
const save = () => P.store.save;
const wallet = c => P.store.wallet[c] || 0;
function hero(){
  const hs = save().heroes;
  return hs.find(h => h.id === P.active) || hs[0];
}
const REFUSE = {
  fullSlots: r => `Bộ đồ đã dùng hết ${r.slots} ô. Chọn thẻ Huấn luyện hoặc một món đã có.`,
  noOffer: () => "Chưa có thẻ lên cấp.", noRival: () => "Đối thủ này không còn, bốc lại danh sách.",
  rerollLimit: () => "Đã đổi thẻ quá số lần cho cấp này.", noAdRerolls: () => "Đã dùng hết lượt đổi bằng quảng cáo ở cấp này.",
  loginClaimed: () => "Hôm nay đã nhận quà rồi.", questOpen: () => "Nhiệm vụ chưa xong.", questClaimed: () => "Đã nhận thưởng nhiệm vụ này.",
};
function refusalText(r){
  if (r.kind === "short") return `Không đủ ${(CODE[r.code] || [r.code])[0].toLowerCase()}: cần ${fmt(r.need)}, đang có ${fmt(r.have)}.`;
  return (REFUSE[r.kind] || (() => `Không làm được (${r.kind}).`))(r);
}
/** Runs an action through the engine; persists on success, toasts a refusal. */
function act(ask, quiet){
  const r = E.act(G, P.store, ask, now());
  if (!r.ok) { if (!quiet) toast(refusalText(r.refusal)); return r; }
  P.store = r.store; persist(); pills();
  if (r.master.to > r.master.from) setTimeout(() => toast(`Cấp tài khoản ${r.master.to}! Nhận quà cấp tài khoản.`), 600);
  return r;
}

/* ---------------- stage, screens ---------------- */
function fit(){
  const W = innerWidth, H = innerHeight, s = Math.min(W / 1560, H / 720);
  const st = $("#stage");
  st.style.transform = `scale(${s})`;
  st.style.left = (W - 1560 * s) / 2 + "px";
  st.style.top = (H - 720 * s) / 2 + "px";
}
addEventListener("resize", fit); fit();
let cur = "load";
function go(id, arg){
  stopFight(); hideGuide();
  if (id !== "fight") crowdOff();
  $$(".modal.on").forEach(m => m.classList.remove("on"));
  $$(".scr").forEach(e => e.classList.remove("on"));
  cur = id;
  if (id === "fight") { $("#s-fight").classList.add("on"); startFight(arg); return; }
  $("#s-" + id).classList.add("on");
  ({load: startLoad, login: showLogin, pick: showPicks, home: showHome, pre: showPre, win: showWin, after: showAfter}[id] || (() => {}))(arg);
}
document.addEventListener("click", e => { const g = e.target.closest("[data-go]"); if (g) go(g.dataset.go); });
function toast(t, ms = 2200){
  const el = $("#toast");
  el.textContent = t; el.classList.add("on");
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("on"), ms);
}
function pills(){
  if (!P || !P.store) return;
  $$("[data-pill]").forEach(p => { const v = fmt(wallet(p.dataset.pill)); if (p.firstChild.textContent !== v) { p.firstChild.textContent = v; p.classList.add("bump"); setTimeout(() => p.classList.remove("bump"), 220); } });
}
let cfmYes = null;
function confirmBox(title, text, yes){ $("#cfmTitle").textContent = title; $("#cfmText").textContent = text; cfmYes = yes; $("#confirmModal").classList.add("on"); }
$("#cfmNo").onclick = () => $("#confirmModal").classList.remove("on");
$("#cfmYes").onclick = () => { $("#confirmModal").classList.remove("on"); if (cfmYes) cfmYes(); };

/* ---------------- guide (Umi) ---------------- */
const GD = $("#guide");
let gAllow = null;
function stageRect(el){
  const st = $("#stage").getBoundingClientRect(), r = el.getBoundingClientRect(), k = st.width / 1560;
  return {x: (r.left - st.left) / k, y: (r.top - st.top) / k, w: r.width / k, h: r.height / k};
}
function guide(text, target, o = {}){
  GD.className = "on " + (o.side || "L") + (o.top ? " T" : "") + (text ? "" : " Q");
  GD.querySelector(".tx").textContent = text;
  const nx = GD.querySelector(".nx"); nx.style.display = o.next ? "" : "none"; nx.onclick = o.next || null;
  const hole = GD.querySelector(".hole"), hand = GD.querySelector(".hand");
  gAllow = target ? (o.allow || target) : (o.next ? ".nx" : null);
  if (!target) { hole.className = "hole none"; hand.style.display = "none"; return; }
  requestAnimationFrame(() => {
    const scope = o.modal ? "" : ".scr.on ";
    const els = (o.hole || target).split(",").map(s => document.querySelector(scope + s.trim())).filter(Boolean);
    if (!els.length) return;
    const rs = els.map(stageRect), x = Math.min(...rs.map(r => r.x)), y = Math.min(...rs.map(r => r.y));
    const w = Math.max(...rs.map(r => r.x + r.w)) - x, h = Math.max(...rs.map(r => r.y + r.h)) - y, pad = 8;
    hole.className = "hole"; Object.assign(hole.style, {left: x - pad + "px", top: y - pad + "px", width: w + pad * 2 + "px", height: h + pad * 2 + "px"});
    const tEl = document.querySelector(scope + (o.point || target).split(",")[0]);
    if (!tEl) return;
    const t = stageRect(tEl);
    hand.style.display = ""; hand.style.left = t.x + t.w / 2 + "px"; hand.style.top = t.y - 64 + "px";
  });
}
function hideGuide(){ GD.className = ""; gAllow = null; }
document.addEventListener("click", e => {
  if (!GD.classList.contains("on") || gAllow === null) return;
  if (!e.target.closest(gAllow)) { e.stopPropagation(); e.preventDefault(); }
}, true);

/* ---------------- loading ---------------- */
const KEEP = [];
// The fight's arena: painted background plus an animated crowd, mounted while the fight screen shows.
const ARENA = {bg: new Image(), atlas: new Image()};
ARENA.bg.src = "a/arena-bg.webp"; ARENA.atlas.src = "a/crowd-atlas.webp";
// Decoded up front, so the first fight frame does not pay for it.
for (const im of [ARENA.bg, ARENA.atlas]) im.decode().catch(() => {});
let crowd = null;
function crowdOn(){
  if (crowd || !window.ArenaCrowd || !ARENA.bg.complete || !ARENA.atlas.complete || !ARENA.bg.naturalWidth) return;
  if (new URLSearchParams(location.search).has("nocrowd")) return;
  crowd = ArenaCrowd.mount(fbg, {bg: ARENA.bg, atlas: ARENA.atlas, meta: D.crowd});
}
function crowdOff(){ if (crowd) { crowd.destroy(); crowd = null; } }
function cheer(){ if (crowd) crowd.hype(0.85, 1600); }
function startLoad(){
  $("#ltip").textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
  const list = [ui("bg"), ui("btn_yellow"), ui("btn_blue"), ui("platform2"), ui("vs_font"), ui("victory_decor"), ui("bust_umi"),
    ...Object.keys(D.sprites).map(i => `a/sp/${i}.webp`), ...Object.keys(D.heroes).map(h => ui("bust_" + h))];
  let done = 0, shown = 0;
  const step = () => {
    const p = Math.min(100, Math.round(100 * done / list.length));
    shown = Math.max(shown, p);
    $("#lfill").style.width = shown + "%"; $("#lpct").textContent = shown + "%";
    if (done >= list.length) setTimeout(() => go(P ? "home" : "login"), 250);
  };
  // Kept and decoded up front: the fight's first frames otherwise pay the arena and atlas decode.
  list.forEach(src => { const im = new Image(); KEEP.push(im); im.onload = () => { (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { done++; step(); }); }; im.onerror = () => { done++; step(); }; im.src = src; });
  step();
}

/* ---------------- account ---------------- */
const NAMES = ["Đấu Sĩ", "Kiếm Khách", "Hổ Con", "Mèo Lửa", "Gió Bắc", "Sói Bạc", "Lãng Khách", "Ưng Đêm"];
function randName(){ return NAMES[Math.floor(Math.random() * NAMES.length)] + " " + (1000 + Math.floor(Math.random() * 9000)); }
let pending = {name: "", hero: D.starters[0]};
function showLogin(){}
$("#playNow").onclick = () => { $("#nameIn").value = randName(); $("#nameErr").textContent = ""; $("#nameModal").classList.add("on"); };
$("#dice").onclick = () => { $("#nameIn").value = randName(); $("#nameErr").textContent = ""; };
$("#nameOk").onclick = () => {
  const v = $("#nameIn").value.trim().replace(/\s+/g, " ");
  if ([...v].length < 3) { $("#nameErr").textContent = "Tên cần ít nhất 3 ký tự."; return; }
  pending.name = v; $("#nameModal").classList.remove("on"); go("pick");
};

/* ---------------- first hero ---------------- */
function spriteHtml(id, pose, k = 1, extra = ""){
  const S = D.sprites[id]; if (!S) return "";
  const [x, w, h, ax, ay] = S[pose];
  return `<div class="sprite" style="left:${-ax * k}px;top:${-ay * k}px;width:${w * k}px;height:${h * k}px;background-image:url(a/sp/${id}.webp);background-size:${S.w * k}px ${S.h * k}px;background-position:${-x * k}px 0;${extra}"></div>`;
}
function startHero(base){ return {base, rarity: (G.progression.heroes.get(base) || {}).rarity || "common"}; }
function showPicks(){
  $("#picks").innerHTML = D.starters.map(id => {
    const H = D.heroes[id], st = startHero(id), sig = H.s ? ent("skill:" + H.s) : null;
    return `<div class="pick${id === pending.hero ? " on" : ""}" data-h="${id}"><div class="plat"></div>
      <div class="fig">${spriteHtml(id, "idle", 1.55)}</div>
      <div class="n">${esc(H.n)}</div><div class="l">${RAR[st.rarity]} · Lối đánh: ${esc(ARCH[H.a] || H.a)}<br><span style="opacity:.8">Kỹ năng riêng: ${esc(H.u)}</span></div>
      <div class="k"><img src="${ui(H.ui)}" title="${esc(H.u + (H.uf ? ": " + H.uf : ""))}" alt="">${sig ? `<img src="${ui(sig.i)}" title="Khởi đầu với ${esc(sig.n)}" alt="">` : ""}</div></div>`;
  }).join("");
  guide(`Chào ${pending.name}! Mình là Umi. Mỗi chiến binh có một kỹ năng riêng và lối đánh riêng. Vũ khí, chiến thú có dần khi lên cấp. Chọn một người rồi bấm Chọn.`, null, {side: "L"});
}
$("#picks").addEventListener("click", e => {
  const c = e.target.closest(".pick"); if (!c) return;
  pending.hero = c.dataset.h;
  $$(".pick").forEach(p => p.classList.toggle("on", p === c));
});
$("#pickGo").onclick = () => { hideGuide(); $("#cfBust").src = ui("bust_" + pending.hero); $("#cfName").textContent = heroName(pending.hero); { const H = D.heroes[pending.hero]; $("#cfSkill").innerHTML = `Kỹ năng riêng: <b>${esc(H.u)}</b>${H.uf ? "<br>" + esc(H.uf) : ""}`; } $("#pickModal").classList.add("on"); };
$("#pickBack").onclick = () => { $("#pickModal").classList.remove("on"); showPicks(); };
$("#pickOk").onclick = () => {
  $("#pickModal").classList.remove("on");
  const seed = (crypto.getRandomValues(new Uint32Array(1))[0] ^ Date.now()) >>> 0;
  const store = E.create(G, pending.hero, "local", Date.now(), E.seedFrom(seed));
  P = {v: SAVE_V, name: pending.name, store, ftue: "fight", speed: 1, active: store.save.heroes[0].id, shift: 0, made: Date.now()};
  persist();
  go("home");
};

/* ---------------- home ---------------- */
function arenaNo(){ return save().arena.arena; }
function arenaV(){ return E.arenaView(G, save().arena, save().heroes.length, save().streakClaims, today()); }
function dailyV(){ return E.dailyView(G, E.rollDay(save().daily, today()), true); }
function showHome(){
  const h = hero(), ftue = P.ftue;
  $("#homeAva").src = ui("avatar_" + h.base); $("#homeName").textContent = P.name;
  const m = E.homeOf(G.progression.master.xp, P.store.masterXp, arenaNo());
  const pct = m.masterNext ? Math.min(100, 100 * m.masterXp / m.masterNext) : 100;
  $("#homeLv").innerHTML = `Cấp ${m.masterLevel} <i><b style="width:${pct}%"></b></i>`;
  pills();
  const a = arenaNo(), av = arenaV(), qs = av.quests[a - 1] || "";
  const fin = [...qs].filter(c => c !== "o").length;
  $("#arenaName").textContent = `Đấu trường ${ROMAN[a] || a}`;
  $("#homeQuest").textContent = `Nhiệm vụ ${fin} / ${qs.length}`;
  $("#arenaCard").style.backgroundImage = `url(${ui("arena_" + Math.min(7, a))})`;
  $("#arenaStars").innerHTML = [...qs].map(c => `<img class="${c !== "o" ? "f" : ""}" src="${ui("star")}" alt="">`).join("");
  const pay = E.arenaPay(G, save().arena);
  $("#arenaChap").textContent = `${heroName(h.base)} · Lv.${h.level}`;
  $("#arenaSub").textContent = ftue === "fight" ? "Các trận đầu gặp đối thủ yếu để làm quen" : `Mỗi trận thắng tới ${fmt(pay.gold * 1.5)} vàng · ${h.trophies} cúp`;
  $("#heroCount").textContent = save().heroes.length > 1 ? save().heroes.length : "";
  const dv = dailyV(), early = ftue === "fight" || ftue === "level";
  const d = $("#ibDaily"); d.classList.toggle("off", early); d.classList.toggle("new", !early && dv.login.open);
  const q = $("#ibQuest"); q.classList.toggle("off", early); q.classList.toggle("new", !early && av.claimable.length > 0);
  $("#ibHeroes").classList.toggle("off", early);
  if (ftue === "fight") guide("Đây là sảnh. Bấm Đánh để vào trận đầu tiên ở Đấu trường I.", "#homeFight", {side: "L"});
  else if (ftue === "daily") guide("Còn một món quà: quà đăng nhập ngày 1. Bấm vào để nhận.", "#ibDaily", {side: "R", allow: "#ibDaily"});
}
$("#homeFight").onclick = () => { if (P.ftue === "daily") { toast("Nhận quà đăng nhập trước đã."); return; } go("pre"); };
$$(".ib.soon").forEach(b => b.addEventListener("click", () => toast(`${b.dataset.soon}: sắp có ở bản sau.`)));

/* login calendar */
function lineIcon(l){
  if (l.kind === "gem") return [ui("gem"), fmt(l.amount), "Ngọc"];
  if (l.kind === "gold") return [ui("gold"), fmt(l.amount), "Vàng"];
  const m = /^hero_(\w+)_(\w+)$/.exec(l.id || "");
  if (m) return [ui("avatar_" + m[1]), heroName(m[1]), `Anh hùng ${RAR[m[2]] || m[2]}`];
  const it = ITEM[l.id] || [l.id, "gacha_card"];
  return [ui(it[1]), "x" + fmt(l.amount), it[0]];
}
$("#ibDaily").onclick = () => {
  if ($("#ibDaily").classList.contains("off")) { toast("Mở sau trận thắng đầu tiên."); return; }
  const dv = dailyV(), L = G.progression.daily.login, done = dv.login.logins % L.length;
  $("#days").innerHTML = L.map((lines, i) => {
    const n = i + 1, today = dv.login.open && n === dv.login.next, got = dv.login.open ? n < dv.login.next : n <= (done || L.length) && dv.login.logins > 0;
    const [src, am] = lineIcon(lines[0]);
    return `<div class="day${today ? " today" : ""}${got ? " got" : ""}">Ngày ${n}<img src="${src}" alt=""><span class="am">${esc(am)}</span></div>`;
  }).join("");
  $("#dailyOk").classList.toggle("off", !dv.login.open);
  $("#dailyOk").firstChild.textContent = dv.login.open ? "Nhận" : "Mai quay lại";
  $("#dailyModal").classList.add("on");
  if (P.ftue === "daily") guide("", "#dailyOk", {modal: true});
};
$("#dailyClose").onclick = () => { if (P.ftue === "daily") return; $("#dailyModal").classList.remove("on"); };
$("#dailyOk").onclick = () => {
  if (!dailyV().login.open) { toast("Hôm nay đã nhận rồi, mai quay lại nhé."); return; }
  const r = act({kind: "login"});
  if (!r.ok) return;
  $("#dailyModal").classList.remove("on");
  const ev = r.events.find(e => e.kind === "loginClaimed");
  const wasFtue = P.ftue === "daily";
  if (wasFtue) { P.ftue = "done"; persist(); hideGuide(); }
  showGot(ev ? ev.cards : [], `Quà ngày ${ev ? ev.day : ""}`, () => {
    showHome();
    if (wasFtue) guide("Xong phần làm quen! Đánh thêm để lên cấp, làm nhiệm vụ đấu trường để mở đấu trường mới. Mai vào nhận quà ngày 2.", null, {side: "R", next: () => hideGuide()});
  });
};
function cardIcon(c){
  if (c.kind === "wallet") { const k = CODE[c.code] || [c.code, "gacha_card"]; return [ui(k[1]), "+" + fmt(c.amount), k[0]]; }
  if (c.kind === "hero") return [ui("avatar_" + c.base), heroName(c.base), `Anh hùng ${RAR[c.rarity] || c.rarity}`];
  if (c.kind === "overflow") { const k = CODE[c.code] || [c.code, "gacha_card"]; return [ui(k[1]), "+" + fmt(c.amount), `${k[0]} (đủ chỗ, đổi ${heroName(c.base)})`]; }
  return [ui("gacha_card"), "", c.kind];
}
let gotNext = null;
function showGot(cards, title, next){
  $("#gotTitle").textContent = title || "Bạn nhận được";
  $("#gotList").innerHTML = cards.length ? cards.map(c => { const [src, b, t] = cardIcon(c); return `<div class="gi"><img src="${src}" alt=""><b>${esc(b)}</b>${esc(t)}</div>`; }).join("") : "<p>Không có gì.</p>";
  gotNext = next || null;
  $("#gotModal").classList.add("on");
}
$("#gotOk").onclick = () => { $("#gotModal").classList.remove("on"); const n = gotNext; gotNext = null; if (n) n(); };

/* arena quests */
function rewardIcon(rw){ return lineIcon(rw); }
function showQuests(){
  const av = arenaV(), a = arenaNo();
  let html = "";
  for (let n = a; n >= 1; n--) {
    const rule = G.progression.arenas[n - 1], states = av.quests[n - 1] || "";
    if (n < a && ![...states].some(c => c === "f")) continue;
    html += `<div style="font:24px var(--title);text-align:left;margin:4px 0">Đấu trường ${ROMAN[n] || n}</div>`;
    rule.quests.forEach((q, i) => {
      const st = states[i] || "o", have = n === a ? Math.min(q.count, av.progress[i] || 0) : q.count;
      const [src, am] = rewardIcon(q.reward);
      html += `<div class="q ${st}" data-q="${q.id}"><div class="qt">${esc((QUEST[q.goal] || (x => q.goal + " " + x))(q.count))}</div>
        <div class="qb"><i style="width:${st === "o" ? 100 * have / q.count : 100}%"></i></div><div class="qn">${st === "o" ? `${fmt(have)}/${fmt(q.count)}` : "Xong"}</div>
        <div class="qr"><img src="${src}" alt="">${esc(am)}</div><div class="qc">${st === "c" ? "Đã nhận" : st === "f" ? "Nhận" : "Chưa xong"}</div></div>`;
    });
  }
  $("#qlist").innerHTML = html;
  $("#questModal").classList.add("on");
}
$("#ibQuest").onclick = () => { if ($("#ibQuest").classList.contains("off")) { toast("Mở sau trận thắng đầu tiên."); return; } showQuests(); };
$("#qlist").addEventListener("click", e => {
  const q = e.target.closest(".q.f"); if (!q || !e.target.closest(".qc")) return;
  const r = act({kind: "quest", quest: q.dataset.q});
  if (!r.ok) return;
  const ev = r.events.find(x => x.kind === "questClaimed");
  showGot(ev ? ev.cards : [], "Thưởng nhiệm vụ", () => { showQuests(); });
});
$("#questClose").onclick = () => { $("#questModal").classList.remove("on"); if (cur === "home") showHome(); };

/* heroes */
function showRoster(){
  const act0 = hero().id;
  $("#roster").innerHTML = save().heroes.map(h => `<div class="rh${h.id === act0 ? " on" : ""}" data-id="${h.id}" style="background:linear-gradient(transparent 40%,${RCOL[h.rarity]}55)">
    <img src="${ui("bust_" + h.base)}" alt=""><div class="rr" style="color:${RCOL[h.rarity]}">${RAR[h.rarity]}</div>${h.offer ? '<span class="of" title="Có thẻ lên cấp"></span>' : ""}
    <div class="rn">${esc(heroName(h.base))}</div><div class="rl">Lv.${h.level} · ${h.trophies} cúp · ${h.record.wins} thắng</div></div>`).join("");
  $("#heroModal").classList.add("on");
}
$("#ibHeroes").onclick = () => { if ($("#ibHeroes").classList.contains("off")) { toast("Mở sau trận thắng đầu tiên."); return; } showRoster(); };
$("#roster").addEventListener("click", e => {
  const c = e.target.closest(".rh"); if (!c) return;
  P.active = c.dataset.id; persist(); preIdx = 0;
  $("#heroModal").classList.remove("on");
  if (cur === "home") showHome(); else if (cur === "pre") showPre();
});
$("#heroClose").onclick = () => $("#heroModal").classList.remove("on");
$("#ibSettings").onclick = () => {
  const s = save(), h = hero();
  $("#setInfo").innerHTML = `Tên: <b>${esc(P.name)}</b><br>Anh hùng: ${s.heroes.length} · Trận đấu trường: ${s.arena.fights} · Thắng: ${s.arena.wins}<br>Đang ra trận: ${esc(heroName(h.base))} Lv.${h.level}<br>Bản ${esc(document.documentElement.dataset.rev || "")}`;
  $("#setModal").classList.add("on");
};
$("#setClose").onclick = () => $("#setModal").classList.remove("on");
$("#setReset").onclick = () => confirmBox("Chơi lại từ đầu?", "Xoá toàn bộ tiến độ trên máy này và bắt đầu lại từ màn tạo tài khoản.", () => { localStorage.removeItem(KEY); location.reload(); });

/* ---------------- rival select ---------------- */
let preIdx = 0;
function slotHtml(e, sig){
  const k = `${e.kind}:${e.id}`, en = ent(k), line = en.l[Math.max(0, (e.level || 1) - 1)] || "";
  return `<div class="slot" style="border-color:${e.stars >= 3 ? "#ffd23f" : e.stars === 2 ? "#3fdcff" : "rgba(255,255,255,.35)"}"><img src="${ui(en.i)}" alt="">${sig ? '<span class="sg">★</span>' : ""}<span class="lvl">${e.level || 1}</span>
    <span class="tip">${esc(en.n)} · Lv.${e.level || 1}${line ? " · " + esc(line.replace(/\[\/?color[^\]]*\]/g, "")) : ""}</span></div>`;
}
function kitHtml(base, kit){
  const sig = (D.heroes[base] || {}).s;
  return kit.map(e => slotHtml(e, e.kind === "skill" && e.id === sig)).join("");
}
function ensureRivals(){
  const h = hero();
  if (h.rivals.length) return true;
  const r = act({kind: "rivals", hero: h.id}, true);
  return r.ok;
}
function showPre(){
  const h = hero();
  if (!ensureRivals()) { toast("Không bốc được đối thủ."); return; }
  const H = hero(), rv = H.rivals;
  preIdx = Math.min(preIdx, rv.length - 1);
  $("#meBust").src = ui("bust_" + H.base); $("#meName").textContent = heroName(H.base);
  $("#meRar").innerHTML = `<span style="color:${RCOL[H.rarity]}">${RAR[H.rarity]}</span> · Lv.${H.level} <b>${H.trophies} cúp</b>`;
  $("#meKit").innerHTML = kitHtml(H.base, H.kit);
  const r = rv[preIdx], f = E.rivalFighter(G, r);
  $("#foeBust").src = ui("bust_" + f.base); $("#foeName").textContent = rivalName(r.name);
  $("#foeRar").innerHTML = `${esc(heroName(f.base))} · <span style="color:${RCOL[f.rarity]}">${RAR[f.rarity]}</span> · Lv.${f.level} <b>${r.trophies} cúp</b>`;
  $("#foeKit").innerHTML = kitHtml(f.base, f.kit);
  const pay = E.arenaPay(G, save().arena), w = E.fightReward(G, H, pay, r.rate, "win");
  $("#reward").textContent = fmt(w.gold); $("#rewardXp").textContent = `+${w.xp} XP`;
  $("#rivalNo").textContent = `${preIdx + 1} / ${rv.length} · thưởng ${Math.round(r.rate / 100)}%`;
  $("#preStrip").textContent = `Đấu trường ${ROMAN[arenaNo()] || arenaNo()} · Sức mạnh ${fmt(E.powerOf(G, H))} vs ${fmt(r.power)}${r.weak ? " · đối thủ tập" : ""}`;
  $("#rerollGemP").textContent = `${G.progression.reroll.rivalGems} ngọc`;
  $("#pickHeroN").textContent = `${save().heroes.length} anh hùng`;
  $("#pickHero").style.display = save().heroes.length > 1 ? "" : "none";
  const lock = P.ftue === "fight";
  ["#thumbDown", "#rerollGem", "#rerollAd"].forEach(s => $(s).classList.toggle("off", lock));
  $("#lvlNow").style.display = H.offer ? "" : "none";
  $("#preHint").textContent = H.offer ? "Anh hùng đang có thẻ lên cấp chưa chọn: bấm Lên cấp." : "Đối thủ xếp từ yếu tới mạnh. Đối thủ mạnh trả thưởng cao hơn.";
  if (P.ftue === "fight") guide(`Đối thủ đầu tiên là ${rivalName(r.name)}, một đối thủ tập. Các trận đầu luôn gặp đối thủ yếu để bạn làm quen. Bấm Đánh.`, "#thumbUp", {side: "L"});
}
$("#thumbDown").onclick = () => { if (P.ftue === "fight") { toast("Đổi đối thủ mở sau trận đầu."); return; } preIdx = (preIdx + 1) % hero().rivals.length; showPre(); };
$("#rerollGem").onclick = () => {
  if (P.ftue === "fight") { toast("Bốc lượt mới mở sau trận đầu."); return; }
  const r = act({kind: "rivalReroll", hero: hero().id, payer: "gems"});
  if (r.ok) { preIdx = 0; showPre(); toast(`Đã bốc 4 đối thủ mới (-${G.progression.reroll.rivalGems} ngọc).`); }
};
$("#rerollAd").onclick = () => {
  if (P.ftue === "fight") { toast("Bốc lượt mới mở sau trận đầu."); return; }
  fakeAd("rival", () => { const r = act({kind: "rivalReroll", hero: hero().id, payer: "ad"}); if (r.ok) { preIdx = 0; showPre(); toast("Đã bốc 4 đối thủ mới."); } });
};
$("#pickHero").onclick = () => showRoster();
$("#lvlNow").onclick = () => { LAST = LAST && LAST.heroId === hero().id ? LAST : {heroId: hero().id}; go("after", "lvl"); };
function fakeAd(placement, then){
  const r = act({kind: "adStart", placement}, true);
  if (!r.ok) { toast(refusalText(r.refusal)); return; }
  toast("Quảng cáo giả: không phát gì, nhận luôn.", 1200);
  setTimeout(then, 300);
}
let LAST = null;
$("#thumbUp").onclick = () => {
  const h = hero();
  const before = JSON.parse(JSON.stringify(h));
  const r = act({kind: "fight", hero: h.id, rival: preIdx});
  if (!r.ok) return;
  const fought = r.events.find(e => e.kind === "fought");
  LAST = {fought, events: r.events, before, heroId: h.id};
  preIdx = 0;
  go("fight", {log: fought.log, then: "win"});
};

/* ---------------- fight ---------------- */
let timer = null, speed = 1, paused = false, units = [], queue = [], fx = null, pos = [], fightThen = null, shoutN = 0;
const layer = $("#flayer"), fbg = $("#fbg");
const MARK = `<svg class="mark" viewBox="0 0 40 40"><path d="M6 6l28 28M34 6L6 34" stroke="#f08a1c" stroke-width="8" stroke-linecap="round"/></svg>`;
const SLOTS = [[650, 530], [560, 620], [470, 550], [745, 630], [400, 640]];
function unitName(f){ return f.companion ? (f.companion.id === "illusion" ? "Ảo ảnh" : ent("companion:" + f.companion.id).n) : heroName(f.hero); }
function sprKey(f){ return f.boss ? (D.sprites[f.boss.id] ? f.boss.id : "thorn") : f.companion && f.companion.id !== "illusion" ? f.companion.id : f.hero; }
function layout(fighters){
  const n = [0, 0];
  const order = fighters.map((f, i) => ({f, i})).sort((a, b) => (a.f.companion ? 1 : 0) - (b.f.companion ? 1 : 0) || a.i - b.i);
  const out = [];
  for (const {f, i} of order) {
    const s = SLOTS[n[f.team]++] || [520 + 40 * n[f.team], 540];
    out[i] = f.team ? [1560 - s[0], s[1]] : s.slice();
  }
  return out;
}
function startFight(arg){
  fx = arg.log; fightThen = arg.then;
  speed = P.speed || 1; $("#bSpeed").textContent = speed + "x";
  pos = layout(fx.fighters);
  fbg.style.transform = layer.style.transform = "";
  layer.innerHTML = MARK;
  units = fx.fighters.map((f, i) => makeUnit(i, f, f.hp, pos[i]));
  queue = fx.events.filter(e => e.kind !== "turnStart" && e.kind !== "turnEnd");
  paused = false; $("#paused").classList.remove("on"); $("#bPause").textContent = "❚❚";
  const a = fx.fighters.find(f => f.team === 0 && !f.companion), b = fx.fighters.find(f => f.team === 1 && !f.companion);
  $("#fhud").innerHTML = `<div class="tm"><img src="${ui("avatar_" + a.hero)}" alt="">${esc(P.name)}</div><div class="turn" id="turnNo">Lượt 1</div>
    <div class="tm foe"><img src="${ui("avatar_" + (b ? b.hero : a.hero))}" alt="">${esc(arg.foeName || (LAST && LAST.fought ? rivalName(LAST.fought.rival.name) : "Đối thủ"))}</div>`;
  shoutN = 0;
  crowdOn(); if (!crowd) paintArena();
  if (crowd) crowd.wave();
  timer = setTimeout(step, 400);
  if (P.ftue === "fight") { guide("Trận đấu tự chạy theo bộ đồ của bạn. Bấm 2x hoặc 3x để xem nhanh hơn.", "#bSpeed", {side: "L", top: true, allow: ".ctl"}); setTimeout(() => { if (cur === "fight") hideGuide(); }, 4200); }
}
// Without the crowd (?nocrowd, or images not ready yet) the background is painted once, cover-fit.
function paintArena(){
  if (!ARENA.bg.naturalWidth) return;
  const c = fbg, w = c.clientWidth, h = c.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const s = Math.max(c.width / 1344, c.height / 756), g = c.getContext("2d");
  g.drawImage(ARENA.bg, (c.width - 1344 * s) / 2, (c.height - 756 * s) / 2, 1344 * s, 1344 * s * 756 / 1344);
}
function makeUnit(i, f, hp, xy){
  const pet = !!(f.companion && f.companion.id !== "illusion"), ghost = !!(f.companion && f.companion.id === "illusion");
  const tall = pet ? 95 : f.boss ? 230 : 150;
  const u = {i, f, name: unitName(f), team: f.team, max: f.hp, hp, x: xy[0], y: xy[1], p: [xy[0], xy[1] + 14, xy[1] - tall], dead: false, face: f.team ? -1 : 1, dx: 0, dy: 0, key: sprKey(f), t: 0};
  const el = document.createElement("div");
  el.className = "unit" + (pet ? " pet" : "") + (ghost ? " ghost" : "") + (f.companion && f.companion.cause === "call" ? " gone" : "");
  el.style.left = u.x + "px"; el.style.top = u.y + "px"; el.style.zIndex = u.y;
  el.innerHTML = `<div class="sh"></div><div class="body"><div class="sprite"></div></div><div class="hp${f.team ? " foe" : ""}"><i style="width:${100 * hp / f.hp}%"></i><span class="nm">${esc(u.name)}</span></div>`;
  layer.appendChild(el);
  u.el = el; u.body = el.querySelector(".body"); u.spr = el.querySelector(".sprite"); u.bar = el.querySelector(".hp"); u.fill = u.bar.firstChild;
  u.atlas = D.sprites[u.key];
  if (u.atlas) { u.spr.style.backgroundImage = `url(a/sp/${u.key}.webp)`; u.spr.style.backgroundSize = `${u.atlas.w}px ${u.atlas.h}px`; }
  pose(u, "idle"); place(u);
  return u;
}
function pose(u, p){
  if (!u.atlas || u.pose === p) return;
  const [x, w, h, ax, ay] = u.atlas[p], s = u.spr.style;
  s.left = -ax + "px"; s.top = -ay + "px"; s.width = w + "px"; s.height = h + "px"; s.backgroundPosition = `${-x}px 0`;
  u.pose = p;
}
function place(u){ u.body.style.transform = `scaleX(${u.face})`; u.el.style.transform = `translate(${u.dx}px,${u.dy}px)`; }
function actPose(u, p, ms){
  pose(u, p); clearTimeout(u.t);
  u.t = setTimeout(() => { if (!u.dead) pose(u, "idle"); u.dx = u.dy = 0; place(u); }, ms / speed);
}
function stopFight(){ clearTimeout(timer); timer = null; units.forEach(u => u && clearTimeout(u.t)); }
function anchor(u){ return [u.p[0] + u.dx, u.p[1] + u.dy, u.p[2] + u.dy]; }
function pop(u, text, cls, dy = 0){
  if (!u) return;
  const a = anchor(u), el = document.createElement("div");
  el.className = "pop " + (cls || ""); el.textContent = text;
  el.style.left = a[0] + "px"; el.style.top = (a[2] - 40 + dy) + "px";
  layer.appendChild(el); setTimeout(() => el.remove(), 1300);
}
function shout(t){
  if (layer.querySelectorAll(".shout").length > 3) return;
  const el = document.createElement("div");
  el.className = "shout"; el.textContent = t || SHOUTS[Math.floor(Math.random() * SHOUTS.length)];
  el.style.left = (180 + Math.random() * 1100) + "px"; el.style.top = (70 + Math.random() * 170) + "px";
  layer.appendChild(el); setTimeout(() => el.remove(), 2700);
}
function mark(u){ const m = layer.querySelector(".mark"); if (!m || !u) return; if (m.parentNode !== u.el) u.el.appendChild(m); m.style.left = "0px"; m.style.top = (u.p[2] - u.y) + "px"; }
function setHp(u, hp){ if (!u) return; u.hp = Math.max(0, hp); u.fill.style.width = (100 * Math.min(1, u.hp / u.max)) + "%"; }
function hit(u){
  const a = anchor(u), f = document.createElement("div");
  f.className = "flash"; f.style.left = a[0] + "px"; f.style.top = (a[2] + 60) + "px";
  layer.appendChild(f); setTimeout(() => f.remove(), 320);
  fbg.classList.remove("shake"); void fbg.offsetWidth; fbg.classList.add("shake");
}
function ko(K){ if (!K) return; K.dead = true; setHp(K, 0); clearTimeout(K.t); pose(K, "ko"); K.dx = K.dy = 0; place(K); K.bar.classList.add("dead"); }
function spawn(e){
  const u = units[e.fighter];
  if (u) { u.el.classList.remove("gone"); if (e.hp) setHp(u, e.hp); return; }
  const f = fx.fighters[e.fighter];
  pos[e.fighter] = pos[e.fighter] || [e.team ? 1090 : 470, 520];
  units[e.fighter] = makeUnit(e.fighter, f, e.hp, pos[e.fighter]);
}
const W = k => "weapon:" + k;
function handle(e){
  const A = units[e.actor], T = units[e.target];
  if (e.turn && $("#turnNo")) $("#turnNo").textContent = "Lượt " + e.turn;
  switch (e.kind) {
    case "spawn": spawn(e); if (e.cause !== "loadout") pop(units[e.fighter], `${units[e.fighter].name} vào trận`, "skill"); return e.cause === "loadout" ? 120 : 500;
    case "draw": mark(A); pop(A, `Rút ${ent(W(e.weapon)).n}`, "info", -34); return 420;
    case "drop": pop(A, `Vứt ${ent(W(e.weapon)).n}`, "info", -34); return 360;
    case "swing": {
      if (!A || !T) return 100;
      mark(A); const r = e.result;
      if (!e.ranged) { A.face = T.x >= A.x ? 1 : -1; A.dx = T.x - A.x - A.face * 78; A.dy = T.y - A.y; place(A); }
      actPose(A, "attack", 420);
      A.el.style.zIndex = 3000; const zA = A; setTimeout(() => { zA.el.style.zIndex = zA.y; }, 420 / speed);
      if (e.ranged && e.weapon) pop(A, `Ném ${ent(W(e.weapon)).n}`, "info", -34);
      if (r.kind === "hit") { setHp(T, r.hp); hit(T); actPose(T, "hurt", 340); pop(T, r.crit ? `Chí mạng ${r.damage}` : r.damage, r.crit ? "crit" : ""); if (r.crit || r.damage >= T.max * 0.25) cheer(); }
      else if (r.kind === "block") pop(T, "Đỡ", "miss");
      else pop(T, "Né", "miss");
      return 640;
    }
    case "disarm": pop(T, `Mất ${ent(W(e.weapon)).n}`, "info", 34); shout("Mất vũ khí rồi kìa!"); return 520;
    case "sabotage": pop(T, `${ent(W(e.weapon)).n} bị phá`, "info", 34); return 480;
    case "steal": pop(A, e.taken ? `Cướp ${ent(W(e.weapon)).n}` : "Cướp hụt", e.taken ? "skill" : "miss"); return 560;
    case "grip": return 80;
    case "super": mark(A); pop(A, ent("skill:" + e.skill).n, "skill", -88); shout(); return 760;
    case "cower":
      if (e.fled) { ko(T); pop(T, "Bỏ chạy", "miss"); if (T) T.el.classList.add("gone"); }
      else { setHp(T, e.hp); hit(T); actPose(T, "hurt", 340); pop(T, e.damage); }
      return 560;
    case "charm":
      if (e.taken && T) { T.team = e.team; T.bar.classList.toggle("foe", !!e.team); T.face = e.team ? -1 : 1; place(T); pop(T, `${T.name} đổi phe!`, "skill"); shout(`${T.name} phản chủ!`); }
      else pop(T, "Không bị thôi miên", "miss");
      return 760;
    case "stun": pop(T, "Choáng", "info", 34); return 420;
    case "blast": setHp(T, e.hp); if (T) { hit(T); actPose(T, "hurt", 340); } pop(T, e.damage); return 560;
    case "snare": pop(T, "Dính lưới", "info", 34); return 420;
    case "heal": { const U = units[e.fighter]; setHp(U, e.hp); pop(U, "+" + e.amount, "heal"); return 480; }
    case "devour": pop(A, `Nuốt ${T ? T.name : ""}`, "skill"); if (T) T.el.classList.add("gone"); return 600;
    case "headStart": pop(units[e.fighter], "Ra đòn trước", "skill", -88); return 520;
    case "secondWind": pop(units[e.fighter], "Đánh lại", "info", -34); return 300;
    case "lastStand": pop(units[e.fighter], "Trụ lại 1 máu", "skill", -88); shout("Vẫn đứng được kìa!"); return 620;
    case "stubborn": pop(units[e.fighter], `Lì đòn -${e.absorbed}`, "info", 34); return 300;
    case "fade": { const U = units[e.fighter]; if (U) { U.dead = true; U.el.classList.add("gone"); } return 300; }
    case "sweep": mark(A); pop(A, "Quét", "skill", -88); return 500;
    case "sweepHit": setHp(T, e.hp); if (T) { hit(T); actPose(T, "hurt", 340); } pop(T, e.damage); return 260;
    case "rise": { const U = units[e.fighter]; if (U) { U.max = e.hp; setHp(U, e.hp); pose(U, "idle"); pop(U, `Giai đoạn ${e.phase}`, "skill", -88); } shout("Nó đứng dậy rồi!"); return 900; }
    case "ko": { const K = units[e.fighter]; ko(K); pop(K, "Gục", "ko"); shout("Hạ rồi!"); cheer(); return 900; }
    case "end": finish(e); return null;
  }
  return 120;
}
function finish(e){
  const lose = units.filter(u => u && u.dead && !u.f.companion && u.team !== e.winner).pop() || units.find(u => u && !u.f.companion && u.team !== e.winner);
  const a = lose ? anchor(lose) : [780, 520, 400];
  fbg.style.transformOrigin = layer.style.transformOrigin = `${a[0]}px ${a[2] + 80}px`;
  fbg.style.transform = layer.style.transform = "scale(1.32)";
  if (e.winner === 0) cheer();
  timer = setTimeout(() => go(fightThen || "win"), 1700);
}
function step(){
  timer = null;
  if (paused || !queue.length) return;
  const e = queue.shift(), wait = handle(e);
  if (e.kind === "swing" && Math.random() < .14) shout();
  if (wait !== null) timer = setTimeout(step, wait / speed);
}
$("#bPause").onclick = () => {
  paused = !paused;
  $("#paused").classList.toggle("on", paused);
  $("#bPause").textContent = paused ? "▶" : "❚❚";
  if (!paused) step(); else { clearTimeout(timer); timer = null; }
};
$("#bSpeed").onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 3 : 1; P.speed = speed; persist(); $("#bSpeed").textContent = speed + "x"; };
$("#bSkip").onclick = () => {
  clearTimeout(timer); timer = null;
  while (queue.length && queue[0].kind !== "end") {
    const e = queue.shift();
    if (e.kind === "spawn") spawn(e);
    if (e.kind === "swing" && e.result.kind === "hit") setHp(units[e.target], e.result.hp);
    if ((e.kind === "cower" && !e.fled) || e.kind === "blast" || e.kind === "sweepHit") setHp(units[e.target], e.hp);
    if (e.kind === "heal") setHp(units[e.fighter], e.hp);
    if (e.kind === "ko" || (e.kind === "cower" && e.fled)) ko(units[e.kind === "ko" ? e.fighter : e.target]);
    if (e.kind === "fade" && units[e.fighter]) units[e.fighter].el.classList.add("gone");
    if (e.kind === "charm" && e.taken && units[e.target]) { const T = units[e.target]; T.team = e.team; T.bar.classList.toggle("foe", !!e.team); T.face = e.team ? -1 : 1; place(T); }
  }
  units.forEach(u => { if (u && !u.dead) { clearTimeout(u.t); pose(u, "idle"); u.dx = u.dy = 0; place(u); } });
  paused = false; $("#paused").classList.remove("on"); $("#bPause").textContent = "❚❚";
  step();
};

/* ---------------- result ---------------- */
function showWin(){
  const s = $("#s-win"), F = LAST.fought, h = save().heroes.find(x => x.id === LAST.heroId) || hero();
  const win = F.outcome === "win", draw = F.outcome === "draw";
  s.classList.toggle("lose", !win);
  $("#wbg").style.backgroundImage = "url(a/arena-bg.webp)";
  $("#winDecor").src = ui(win ? "victory_decor" : "defeat_decor");
  $("#winTitle").textContent = win ? "Chiến thắng" : draw ? "Hoà" : "Thất bại";
  const th = G.progression.streak.thresholds, next = E.nextThreshold(G, F.streak);
  const paid = LAST.events.find(e => e.kind === "streakReward");
  if (win) {
    const goal = next || th[th.length - 1], prev = [...th].reverse().find(t => t <= F.streak) || 0;
    $("#winStreak").textContent = `Chuỗi thắng ${F.streak}${next ? ` / ${next}` : ""}`;
    $("#winSbar").style.width = Math.min(100, 100 * (F.streak - (next ? prev : 0)) / Math.max(1, (next || goal) - (next ? prev : 0))) + "%";
    const gi = th.indexOf(next); $("#winSgem").textContent = gi >= 0 ? G.progression.streak.rewards[gi].amount : "";
    $("#winSline").textContent = paid ? (paid.paid ? `Chuỗi ${paid.wins} trận: nhận ${paid.gems} ngọc!` : `Chuỗi ${paid.wins} trận: hôm nay đã nhận đủ lượt ngọc mốc này.`) : next ? `Thắng thêm ${next - F.streak} trận liền để nhận ${G.progression.streak.rewards[gi].amount} ngọc.` : "";
  } else {
    $("#winStreak").textContent = F.streakBefore > 0 ? `Mất chuỗi ${F.streakBefore} trận thắng` : "Chưa có chuỗi thắng";
    $("#winSbar").style.width = "0%"; $("#winSgem").textContent = G.progression.streak.rewards[0].amount;
    $("#winSline").textContent = "Thua vẫn được ít vàng. Lên cấp, đổi đồ rồi đánh tiếp!";
  }
  $("#winGain").innerHTML = `<span>+${fmt(F.gold)}<img src="${ui("gold")}" alt=""></span><span>+${F.xp} XP</span><span>${F.trophies >= 0 ? "+" : ""}${F.trophies}<img src="${ui("trophy")}" alt=""></span>`;
  $("#winBust").src = ui("bust_" + h.base);
  const v = E.heroView(G, h, false);
  $("#winLv").textContent = "Lv." + h.level + (h.offer ? " ▲" : "");
  $("#winXp").style.width = (h.offer ? 100 : v.next ? Math.min(100, 100 * h.xp / Math.max(1, v.next.xp)) : 100) + "%";
  const notes = [];
  if (h.offer) notes.push(`Đủ kinh nghiệm lên cấp ${h.level + 1}: chọn thẻ ở Sau trận › Lên cấp.`);
  LAST.events.filter(e => e.kind === "questFinished").forEach(e => notes.push(`Xong nhiệm vụ: ${questText(e.quest)}`));
  LAST.events.filter(e => e.kind === "arenaOpened").forEach(e => notes.push(`Mở Đấu trường ${ROMAN[e.arena] || e.arena}!`));
  if (LAST.events.some(e => e.kind === "boxOffered")) notes.push("Có rương ưu đãi sau trận (mở ở bản sau).");
  $("#winNotes").innerHTML = notes.map(esc).join("<br>");
  s.classList.remove("go"); void s.offsetWidth; s.classList.add("go");
  if (P.ftue === "fight") {
    if (win && h.offer) { P.ftue = "level"; persist(); guide(`Thắng trận đầu rồi! Bạn đủ kinh nghiệm để lên cấp ${h.level + 1}.`, "#goOn", {side: "L"}); }
    else if (win) { P.ftue = "daily"; persist(); guide("Thắng trận đầu rồi! Bấm Tiếp tục.", "#goOn", {side: "L"}); }
    else guide("Thua mất rồi, không sao. Mỗi trận là một lượt bốc ngẫu nhiên. Bấm Tiếp tục để đánh lại với đối thủ tập mới.", "#goOn", {side: "L"});
  }
}
function questText(id){
  for (const a of G.progression.arenas) { const q = a.quests.find(x => x.id === id); if (q) return (QUEST[q.goal] || (n => q.goal + " " + n))(q.count); }
  return id;
}
$("#replay").onclick = () => go("fight", {log: LAST.fought.log, then: "win"});
$("#goOn").onclick = () => {
  const h = save().heroes.find(x => x.id === LAST.heroId) || hero();
  if (P.ftue === "fight") { hideGuide(); go("pre"); return; }
  go("after", h.offer ? "lvl" : "res");
};

/* ---------------- after: result tab and level-up ---------------- */
let pick = 1;
function summary(){
  const F = LAST.fought, log = F.log, H = log.fighters, h = save().heroes.find(x => x.id === LAST.heroId) || hero();
  $("#arBust").src = ui("bust_" + h.base); $("#arName").textContent = heroName(h.base);
  const hp = H.map(f => f.hp);
  let last = null, dmg = [0, 0], hits = [0, 0], crits = 0;
  log.events.forEach(e => {
    if (e.kind === "swing" && e.result.kind === "hit") { hp[e.target] = e.result.hp; const side = H[e.actor] ? H[e.actor].team : 0; dmg[side] += e.result.damage; hits[side]++; if (side === 0 && e.result.crit) crits++; if (H[e.target] && H[e.target].team === 1 && !H[e.target].companion) last = e; }
    if (e.kind === "blast" || e.kind === "sweepHit" || (e.kind === "cower" && !e.fled)) hp[e.target] = e.hp;
    if (e.kind === "heal") hp[e.fighter] = e.hp;
  });
  const rival = F.rival, outcome = {win: "Thắng", loss: "Thua", draw: "Hoà"}[F.outcome];
  const rows = [
    ["Đối thủ", `${esc(rivalName(rival.name))} · ${esc(heroName(rival.recipe ? rival.recipe.base : rival.hero.base))} Lv.${rival.recipe ? rival.recipe.level : rival.hero.level}`],
    ["Kết quả", `${outcome} sau ${log.turns} lượt${log.reason === "turnCap" ? " (hết lượt)" : ""}`],
    ["Máu còn lại", `${Math.max(0, hp[0])} / ${H[0].hp}`],
    ["Sát thương gây ra", `${fmt(dmg[0])} (${hits[0]} đòn trúng, ${crits} chí mạng)`],
    ["Đòn quyết định", last ? `${last.weapon ? esc(ent(W(last.weapon)).n) : "Tay không"}, ${last.result.damage} sát thương` : "-"],
    ["Phần thưởng", `${fmt(F.gold)} vàng · ${F.xp} XP · ${F.trophies >= 0 ? "+" : ""}${F.trophies} cúp`],
  ];
  const v = E.heroView(G, h, false);
  rows.push(["Kinh nghiệm", h.offer ? `<span class="xp"><i style="width:100%"></i></span>Đủ lên cấp ${h.level + 1}` : v.next ? `<span class="xp"><i style="width:${Math.min(100, 100 * h.xp / Math.max(1, v.next.xp))}%"></i></span>${h.xp} / ${v.next.xp}` : "Cấp tối đa"]);
  $("#resList").innerHTML = rows.map(r => `<dt>${r[0]}:</dt><dd>${r[1]}</dd>`).join("");
  $("#flav").textContent = F.outcome === "win" ? `${heroName(h.base)} thắng ${rivalName(rival.name)}, còn ${Math.max(0, hp[0])} máu.` : F.outcome === "loss" ? `${heroName(h.base)} thua ${rivalName(rival.name)}.` : "Hai bên đứng tới lượt cuối.";
}
function offerHero(){ return save().heroes.find(x => x.id === (LAST ? LAST.heroId : P.active)) || hero(); }
function cards(){
  const h = offerHero(), o = h.offer;
  if (!o) { $("#cards").innerHTML = ""; return; }
  const v = E.heroView(G, h, false), star = ui("star");
  const tr = o.training, gain = v.training && v.training[tr] ? v.training[tr].gain : 1;
  const list = [{key: "train", html: `<div class="lv">Huấn luyện</div><div class="ic"><img src="${ui(ATTR_ICON[tr])}" alt=""></div><div class="cn">${ATTR[tr]}</div><div class="kind">Thẻ huấn luyện</div><p>+${gain} ${ATTR[tr].toLowerCase()} cho ${esc(heroName(h.base))}. Không tốn ô trong bộ đồ.</p>`}];
  o.names.forEach(n => {
    const k = `${n.kind}:${n.id}`, en = ent(k), had = h.kit.find(e => e.kind === n.kind && e.id === n.id);
    const stars = had ? Math.min(3, had.stars + 1) : 1, lv = had ? had.level : 1;
    const st = [1, 2, 3].map(i => `<img class="${i <= stars ? "f" : ""}" src="${star}" alt="">`).join("");
    const line = (en.l[lv - 1] || "").replace(/\[\/?color[^\]]*\]/g, "");
    list.push({key: k, html: `<div class="lv">${had ? "Đã có" : "Mới"}</div><div class="st">${st}</div><div class="ic"><img src="${ui(en.i)}" alt=""></div><div class="cn">${esc(en.n)}</div><div class="kind">${KIND[n.kind]}${had ? ` · lên ${stars} sao` : ""}</div><p>${esc(en.d)}</p>${line ? `<div class="lines">${esc(line)}</div>` : ""}`});
  });
  pick = Math.min(pick, list.length - 1);
  $("#cards").innerHTML = list.map((c, i) => `<div class="card3${i === pick ? " on" : ""}" data-i="${i}">${c.html}</div>`).join("");
  const price = E.rerollPrice(G, o.rerolls);
  $("#rerollP").textContent = price === null ? "hết lượt" : `${price} ngọc`;
  $("#rerollAdL").classList.toggle("off", o.adRerolls >= G.progression.reroll.ads);
  $("#chooseP").textContent = v.next ? `${fmt(v.next.gold)} vàng` : "";
  $("#lvMsg").textContent = `Lên cấp ${h.level + 1}: chọn 1 trong ${list.length} thẻ. Ô bộ đồ: ${v.slots.used} / ${v.slots.total}.`;
}
$("#cards").addEventListener("click", e => { const c = e.target.closest(".card3"); if (c) { pick = +c.dataset.i; cards(); } });
function tab(t){
  const h = offerHero();
  if (t === "lvl" && !h.offer) t = "res";
  $$(".ribbon").forEach(r => r.classList.toggle("on", r.dataset.tab === t));
  $("#tabLvl").style.display = h.offer ? "" : "none";
  $("#tab-res").style.display = t === "res" ? "" : "none";
  $("#tab-lvl").style.display = t === "lvl" ? "" : "none";
  $("#lvbar").style.display = t === "lvl" ? "" : "none";
  $("#resbar").style.display = t === "res" ? "" : "none";
  $("#afterHint").textContent = t === "res" && h.offer ? `Đủ kinh nghiệm lên cấp ${h.level + 1}: chọn thẻ ở tab Lên cấp.` : "";
  if (t === "lvl") cards();
}
$$(".ribbon").forEach(r => r.onclick = () => tab(r.dataset.tab));
function showAfter(t){
  pick = 1;
  const hasLog = !!(LAST && LAST.fought);
  if (hasLog) summary();
  $(".ribbon[data-tab=res]").style.display = hasLog ? "" : "none";
  tab(hasLog ? (t || "res") : "lvl");
  if (P.ftue === "level") guide("Quà lên cấp: chọn 1 trong 3 thẻ, rồi bấm Chọn thẻ.", "#choose", {side: "L", allow: ".card3,#choose", hole: "#cards,#choose"});
}
$("#afterBack").onclick = () => { if (P.ftue === "level") return; go("home"); };
$("#afterHome").onclick = () => go("home");
$("#afterNext").onclick = () => go("pre");
$("#choose").onclick = () => {
  const h = offerHero(); if (!h.offer) { tab("res"); return; }
  const r = act({kind: "claim", hero: h.id, card: pick});
  if (!r.ok) return;
  const ev = r.events.find(e => e.kind === "claimed");
  const c = ev.card, name = c.kind === "training" ? `Huấn luyện ${ATTR[c.attribute].toLowerCase()}` : ent(`${c.kind}:${c.id}`).n;
  toast(`${heroName(h.base)} lên cấp ${ev.level}! ${name}${ev.entry ? ` (${ev.entry.stars} sao)` : ""}.`);
  hideGuide();
  const h2 = offerHero();
  if (h2.offer) { pick = 1; cards(); return; }
  if (!(LAST && LAST.fought)) { setTimeout(() => { if (cur === "after") go("pre"); }, 1100); return; }
  if (P.ftue === "level") { P.ftue = "daily"; persist(); setTimeout(() => { if (cur === "after") go("home"); }, 1300); return; }
  setTimeout(() => { if (cur === "after") go("pre"); }, 1100);
};
$("#reroll").onclick = () => {
  const h = offerHero(); if (!h.offer) return;
  if (P.ftue === "level") { toast("Đổi thẻ mở sau khi xong phần làm quen."); return; }
  const r = act({kind: "reroll", hero: h.id, payer: "gems"}); if (r.ok) { pick = 1; cards(); }
};
$("#rerollAdL").onclick = () => {
  const h = offerHero(); if (!h.offer) return;
  if (P.ftue === "level") { toast("Đổi thẻ mở sau khi xong phần làm quen."); return; }
  if (h.offer.adRerolls >= G.progression.reroll.ads) { toast("Đã dùng hết lượt đổi bằng quảng cáo ở cấp này."); return; }
  fakeAd("levelUp", () => { const r = act({kind: "reroll", hero: h.id, payer: "ad"}); if (r.ok) { pick = 1; cards(); } });
};

/* ---------------- boot ---------------- */
document.documentElement.dataset.rev = (document.querySelector(".ver") || {textContent: ""}).textContent.replace("Bản ", "");
P = loadProfile();
if (P && P.ftue === "level" && !(P.store.save.heroes.some(h => h.offer))) P.ftue = "daily";
window.__aa = {
  cur: () => cur, profile: () => P, shiftDays: n => { P.shift = (P.shift || 0) + n * 86400000; persist(); }, go,
  hero: () => hero(), wallet: () => P && P.store.wallet, fightBusy: () => cur === "fight" && (timer !== null || queue.length > 0),
};
go("load");
})();
