/* Auto Arena web: the game modes module (window.AA.modes). Every screen here mirrors a Godot script of
 * D:/auto-arena-remake/client-godot/shell (screens/*.gd, popups/*.gd and the helpers campaign.gd boss.gd raid.gd
 * home_base.gd daily.gd settings.gd): the campaign map and its stage popup, the boss team and the boss hunt, the home
 * base and its upgrade, the raid team and target and the ticket popup, the daily gift (login calendar and spin), the daily
 * quests, the arena quests, settings, the arena and streak infos, the unlock popup and the friend-battle leaderboard.
 * Rules and numbers come from the engine (AA.act, AA.views, AAE views); texts from AA.t; data from AAD (the shell JSON).
 * Layout is Godot's: legacy 1920x1080 px at 2/3 on the 1560x720 stage, an anchor (L, R, C, S) per part for the wider stage. */
"use strict";
(() => {
const AA = window.AA;
if (!AA) return;
const {t, esc, fmt, ui, E, G, D, $, $$} = AA;
const K = 2 / 3, SW = 1560;
const n1 = n => Math.round(n * 10) / 10;
const save = () => AA.save();
const sfx = c => AA.sfx && AA.sfx(c);

/* ---------------- placement ---------------- */
/** A legacy px rect [x, y, w, h, anchor] as the stage's CSS (ShellKit.place: L left, R right, C centred, S/F stretched). */
function R(r){
  const [x, y, w, h, a = "L"] = r, dx = x * K, dw = w * K;
  let left = dx, width = dw;
  if (a[0] === "R") left = SW - (1280 - dx);
  else if (a[0] === "S" || a[0] === "F") width = SW - (1280 - dw);
  else if (a[0] === "C") left = dx - 640 + SW / 2;
  return {s: `left:${n1(left)}px;top:${n1(y * K)}px;width:${n1(width)}px;height:${n1(h * K)}px;`, h: n1(h * K), w: n1(width)};
}
/** A percent rect "x y w h" of 1920x1080 (ShellKit.place) under an anchor. */
const RP = (s, a = "L") => { const p = s.split(" ").map(Number); return R([p[0] * 19.2, p[1] * 10.8, p[2] * 19.2, p[3] * 10.8, a]); };
/** A design px rect {x, y, w, h} (inside a parent) as CSS. */
const D_ = (x, y, w, h) => ({s: `left:${n1(x)}px;top:${n1(y)}px;width:${n1(w)}px;height:${n1(h)}px;`, h});
/** A legacy px rect inside a parent (design px are 2/3 of them). */
const DK = (x, y, w, h) => D_(x * K, y * K, w * K, h * K);

/* ---------------- 9-slice sprites (ui.json `nine`: left, top, right, bottom) ---------------- */
const NINE = {border_15: [16, 23, 24, 18], border_20: [23, 29, 25, 24], border_20_part: [23, 22, 23, 3], border_20_part2: [23, 5, 23, 21], border_15_part_1: [21, 19, 22, 4],
  bar_black_50: [11, 10, 11, 10], btn_yellow: [18, 45, 32, 22], btn_blue: [21, 45, 18, 20], btn_green: [18, 46, 19, 21], btn_red: [19, 47, 18, 22], btn_purple: [20, 47, 18, 19],
  btn_gray: [18, 45, 18, 19], btn_black: [19, 46, 31, 20], bar_transparent: [43, 0, 44, 0], q_panel: [16, 23, 24, 18], white_15_border: [12, 13, 16, 13], bar_winstreak_black: [5, 5, 5, 7],
  btn_pink: [19, 46, 17, 19], btn_yellow2: [18, 0, 64, 0]};
/** A 9-slice filling its parent (ShellNine); `tint` multiplies the (white) sprite: a CSS colour, as a mask over the sprite's alpha. */
function nn(name, tint, extra = ""){
  const [l, tp, r, b] = NINE[name], src = `url(a/ui/${name}.webp)`, sl = `${tp} ${r} ${b} ${l}`, w = `${n1(tp * K)}px ${n1(r * K)}px ${n1(b * K)}px ${n1(l * K)}px`;
  if (!tint || typeof tint === "number") return `<i class="nn" style="border-image:${src} ${sl} fill / ${w} stretch;${typeof tint === "number" ? `opacity:${tint};` : ""}${extra}"></i>`;
  return `<i class="nn" style="-webkit-mask-box-image:${src} ${sl} fill / ${w} stretch;background:${tint};${extra}"></i>`;
}
/** A colour times a grey (the popup sheet's white-to-grey shade multiplies its tint). */
const mul = (hex, k) => "#" + [1, 3, 5].map(i => Math.round(parseInt(hex.substr(i, 2), 16) * k).toString(16).padStart(2, "0")).join("");

/* ---------------- parts ---------------- */
const U = s => `<div class="dot-w">${s}</div>`;
const dotHtml = (on, style = "") => `<span class="rdot m-dot${on ? "" : " off"}" style="${style}"></span>`;
/** A label: `r` a legacy rect (or the CSS of D_()), one line at `size` design px; `o`: face (title|body), color, align (l|c|r), up, shadow, lines, cls. */
function L(text, r, o = {}){
  const rr = Array.isArray(r) ? R(r) : r, size = o.size || 20, lines = o.lines || 1;
  const lh = lines === 1 ? `line-height:${rr.h}px;white-space:nowrap;` : `line-height:${n1(size * 1.12)}px;white-space:normal;`;
  return `<div class="lb ${o.face || "title"} ${o.align || "c"}${o.cls ? " " + o.cls : ""}" data-fit="${lines}" style="${rr.s}${lh}font-size:${size}px;${o.color ? `color:${o.color};` : ""}${o.shadow === false ? "text-shadow:none;" : ""}${o.css || ""}"${o.id ? ` data-id="${o.id}"` : ""}>${o.raw ? text : esc(o.up ? String(text).toUpperCase() : text)}</div>`;
}
/** A legacy-style button (ShellButton on a 9-slice face): label at `size`, an optional price row `sub` ({icon, text, short}) over it. */
function B(id, sprite, text, r, o = {}){
  const rr = Array.isArray(r) ? R(r) : r, size = o.size || 26;
  const sub = o.sub ? `<span class="mb-s${o.sub.short ? " short" : ""}">${o.sub.html || `${o.sub.icon && o.sub.first ? `<img src="${ui(o.sub.icon)}" alt="">` : ""}${esc(o.sub.text || "")}${o.sub.icon && !o.sub.first ? `<img src="${ui(o.sub.icon)}" alt="">` : ""}`}</span>` : "";
  return `<div class="mb${o.dis ? " dis" : ""}${o.cls ? " " + o.cls : ""}" data-act="${id}" style="${rr.s}">${nn(sprite)}<div class="mb-b${o.below ? " below" : ""}">${o.below ? "" : sub}<span class="mb-l${o.wrap ? " wrap" : ""}" data-fit="${o.wrap ? 2 : 1}" style="font-size:${size}px">${esc(String(text).toUpperCase())}</span>${o.below ? sub : ""}</div>${o.dot !== undefined ? dotHtml(o.dot, o.dotStyle || `right:-6px;top:-10px;`) : ""}${o.html || ""}</div>`;
}
const X_BTN = (r, size = 28) => B("close", "btn_red", "X", r, {size, cls: "xb"});
/** Shrinks a `data-fit` text to its box (ShellKit.fit: down to 70% of its size). */
function fit(root){
  $$("[data-fit]", root || document).forEach(el => {
    const lines = +el.dataset.fit;
    let s = el._base || (el._base = parseFloat(el.style.fontSize) || parseFloat(getComputedStyle(el).fontSize));
    el.style.fontSize = s + "px";
    const over = () => lines === 1 ? el.scrollWidth > el.clientWidth + 0.5 : el.scrollHeight > el.clientHeight + 0.5;
    for (let i = 0; i < 50 && s > el._base * 0.7 && over(); i++) { s -= 0.5; el.style.fontSize = s + "px"; }
  });
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fit(document));
/** Fits `root` now and once more next frame (the screen is laid out by then). */
const fitSoon = root => { fit(root); requestAnimationFrame(() => fit(root)); };
const clock = s => { s = Math.max(0, Math.floor(s)); return `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
/** The seconds to the next daily reset on the device's clock (ShellDaily.seconds_left): the data's reset hour, UTC. */
function secondsLeft(){
  const hour = (D.daily && D.daily.resetHourUtc) || 4, now = Math.floor(AA.now() / 1000);
  return ((hour * 3600 - now) % 86400 + 86400) % 86400;
}
/** Binds `[data-act]` clicks of `root` to `handlers[act](el, event)`. */
function bind(root, handlers){
  root.addEventListener("click", e => {
    const a = e.target.closest("[data-act]");
    if (!a || !root.contains(a) || a.classList.contains("off")) return;
    const f = handlers[a.dataset.act];
    if (f) f(a, e);
  });
}
/** The first screen that exists among `ids` (other modules name theirs: arena.js, heroes.js, shop.js). */
function goFirst(ids, arg){
  const id = ids.find(i => AA.SCR[i]);
  if (id) AA.go(id, arg); else AA.notice(t("coming_soon"));
  return !!id;
}
/** A horizontal drag over `view` scrolling `content` (the map and the boss pages): the offset clamps to [0, range()]. */
function dragScroll(view, content, range, st){
  const apply = x => { st.offset = Math.max(0, Math.min(range(), x)); content.style.transform = `translateX(${-st.offset}px)`; };
  let px = null, po = 0;
  let cap = false;
  view.addEventListener("pointerdown", e => { px = e.clientX; po = st.offset; cap = false; });
  view.addEventListener("pointermove", e => { if (px === null) return; if (!cap && Math.abs(e.clientX - px) > 6) { cap = true; try { view.setPointerCapture(e.pointerId); } catch (x) {} } if (cap) apply(po - (e.clientX - px) / (AA.scale || 1)); });
  const up = () => { px = null; };
  view.addEventListener("pointerup", up); view.addEventListener("pointercancel", up);
  apply(st.offset);
  return apply;
}
/** Persistent local flags (ShellSettings seen: legacy's local red-dot flags) in the profile. */
const seen = k => !!(AA.P && AA.P.seen && AA.P.seen[k]);
const markSeen = k => { if (!AA.P) return; AA.P.seen = {...(AA.P.seen || {}), [k]: true}; AA.persist(); };

/* ---------------- popups in the shell's frame (popups/popup.gd frame) ---------------- */
/** A framed popup at design size w x h: a title bar (67 px), the sheet's tint with Godot's white-to-grey shade, the X. `inner(w, h)`
 * returns the body HTML in sheet coordinates. Returns AA.popup's handle. */
function framed(o){
  const sheetTint = o.sheet || "#142735", barTint = o.bar || "#1f5073", w = o.w, h = o.h;
  const bg = nn(o.sheetSprite || "border_20", `linear-gradient(${sheetTint},${mul(sheetTint, 0.596)})`);
  const bar = `<div class="sh-bar" style="height:67px">${nn(o.barSprite || "border_20_part", barTint)}<div class="sh-ttl" data-fit="1" style="color:${o.titleColor || "#fdc416"};font-size:${o.titleSize || 33}px">${esc(String(o.title || "").toUpperCase())}</div></div>`;
  const x = o.noX ? "" : B("close", "btn_red", "X", o.xRect || D_(w - 14 - 52, (67 - 44) / 2, 52, 44), {size: 26, cls: "xb"});
  const p = AA.popup({cls: "m-pop " + (o.cls || ""), w, h, noX: true, tapClose: o.tapClose !== false, body: `<div class="m-sheet" style="width:${w}px;height:${h}px">${bg}${bar}<div class="sh-in">${o.inner(w, h)}</div>${x}</div>`, onClose: o.onClose});
  p.sheet = $(".m-sheet", p.el);
  bind(p.el, Object.assign({close: () => p.close()}, o.acts || {}));
  fitSoon(p.el);
  return p;
}

/* ---------------- shared data ---------------- */
const walletCode = {gold: "GOLD", gem: "GEM"};
/** A wallet code's reward-card look and name (heroic.json cards), as ShellShop.card_name reads them. */
const cardName = c => c.kind === "hero" || c.kind === "overflow" ? AA.heroName(c.base) : ((D.heroic.cards[c.code] || {}).name || c.code);
const heroFirst = id => { const n = AA.heroName(id) || id; return n.charAt(0).toUpperCase() + n.slice(1); };
const roster = () => save().heroes;
const power = h => AA.views.hero(h).power;
const activeHero = a => (a && a.hero && AA.heroById(a.hero)) || AA.hero();
/** The `events` of an answer of `kind`. */
const ev = (r, kind) => r.events.find(e => e.kind === kind);
/** After a fight of the campaign, boss or raid: the fight view when arena.js has it (AA.playFight), then its result screen. */
function playAndShow(r, f, o){
  const then = () => {
    if (AA.SCR.result) AA.go("result", {kind: o.kind, events: r.events, back: o.back, backArg: o.backArg, hero: o.hero});
    else if (o.cards && o.cards.length) AA.rewards(o.cards, () => AA.go(o.back, o.backArg));
    else AA.go(o.back, o.backArg);
  };
  (AA.playFight || ((l, op) => op.then()))(f.log, {kind: o.kind, foeName: o.foeName, then, hero: o.hero, team: o.team});
}
/** A red-dot refusal: the text of a refusal kind the engine answered. */
const refuse = r => AA.notice(AA.refusalText(r.refusal));

/* ---------------- the standing hero (the sprite atlas' idle pose) ---------------- */
/** The hero's idle pose, `hpx` design px tall, its feet at the parent's origin (a zero-size box placed at the feet). */
function figure(base, hpx){
  const S = D.sprites[base];
  if (!S) return `<img class="fg-bust" src="${ui("bust_" + base)}" alt="" style="left:${-hpx * 0.8}px;top:${-hpx}px;height:${hpx}px">`;
  const [x, sw, sh, ax, ay] = S.idle, k = hpx / sh;
  return `<div class="fg" style="left:${n1(-ax * k)}px;top:${n1(-ay * k)}px;width:${n1(sw * k)}px;height:${n1(sh * k)}px;background:url(a/sp/${base}.webp) ${n1(-x * k)}px 0/${n1(S.w * k)}px ${n1(S.h * k)}px no-repeat"></div>`;
}

/* ================= the campaign map (screens/campaign.gd) and the stage popup (popups/stage_popup.gd) ================= */
const FOUGHT = "campaign_fight";
const campaignState = () => { const total = D.campaign.stages.length, cleared = save().campaign.cleared; return {total, cleared, next: cleared < total ? cleared + 1 : 0}; };
/** Stage `n`'s mark on the content (design px): the dump's rect drawn at markScale about its centre. */
function markRect(n){
  const m = D.campaign.marks[n - 1] || [0, 0, 0, 0], k = D.campaign.markScale || 1, w = m[2] * K * k, h = m[3] * K * k;
  return {x: (m[0] + m[2] / 2) * K - w / 2, y: (m[1] + m[3] / 2) * K - h / 2, w, h};
}
const campaignView = {offset: 0, placed: false, hero: ""};
function backToSelect(hero, campaign){ goFirst(["fsel", "fightSelect", "select", "home"], {hero, campaign: !!campaign}); }

function renderCampaign(el, arg){
  const cs = campaignState(), V = campaignView, mp = D.campaign.map;
  V.hero = (arg && arg.hero) || (AA.hero() || {}).id;
  const focus = cs.next || cs.cleared;
  let h = `<div class="cp-view"><div class="cp-c" style="width:${n1(mp.content * K)}px"><img class="cp-art" src="${ui(mp.art)}" alt="" draggable="false" style="left:${n1(mp.x * K)}px;top:${n1(mp.y * K)}px;width:${n1(mp.w * K)}px;height:${n1(mp.h * K)}px">`;
  for (let n = 1; n <= cs.cleared; n++) { const r = markRect(n); h += `<img class="cp-mk" data-stage="${n}" src="${ui("campaign_cleared")}" alt="" draggable="false" style="${D_(r.x, r.y, r.w, r.h).s}">`; }
  if (cs.next) {
    const r = markRect(cs.next), cur = D.campaign.current || {w: 115, h: 142}, w = cur.w * K, hh = cur.h * K;
    for (let i = 0; i < 2; i++) h += `<i class="cp-ring" style="left:${n1(r.x + r.w / 2)}px;top:${n1(r.y + r.h - 14 * K)}px;animation-delay:${i * 0.6}s"></i>`;
    h += `<img class="cp-cur" src="${ui("campaign_current")}" alt="" draggable="false" style="${D_(r.x + r.w / 2 - w / 2, r.y + r.h - hh, w, hh).s}">`;
  }
  h += `</div></div>`;
  const dot = cs.next > 0 && !seen(FOUGHT);
  h += B("back2", "btn_blue", "", RP("1.51 85.46 11.61 13.06", "LB"), {html: `<img class="m-img" src="${ui("back_icon")}" alt="" style="${D_((11.61 * 19.2 * K - 50) / 2, (13.06 * 10.8 * K - 50) / 2 - 4, 50, 50).s}">`});
  h += B("fight", "btn_yellow", t("fight"), RP("70.73 85.46 27.86 13.06", "RB"), {size: 55 * K, dot, dotStyle: "right:-4px;top:-8px", dis: cs.next === 0, cls: "cp-fight"});
  el.innerHTML = h;
  AA.topbar(el, t("campaign"), {back: () => backToSelect(V.hero, true), pills: ["SKILL_TOKEN", "WEAPON_TOKEN", "PET_TOKEN", "GOLD", "GEM"]});
  const view = $(".cp-view", el), c = $(".cp-c", el);
  const range = () => Math.max(0, mp.content * K - SW);
  if (!V.placed || arg && arg.fresh !== false) { V.offset = focus ? markRect(focus).x + markRect(focus).w / 2 - SW / 2 : 0; V.placed = true; }
  V.apply = dragScroll(view, c, range, V);
  V.range = range;
  fitSoon(el);
}
AA.screen("campaign", {
  music: "menu",
  build(el){
    el.classList.remove("aa"); el.classList.add("m-scr"); el.style.background = "#020103";
    bind(el, {
      back2: () => { sfx("back"); backToSelect(campaignView.hero, true); },
      fight: () => {
        const cs = campaignState();
        if (!cs.next) { AA.notice(t("remake.campaign.done")); return; }
        sfx("tap"); stagePopup(campaignView.hero, cs.next);
      },
    });
  },
  show(el, arg){ renderCampaign(el, arg); },
});


function stagePopup(hero, stage){
  const data = D.campaign.stages[stage - 1] || {}, enemy = (data.enemies || [])[0];
  const lines = (data.reward || []).filter(l => l.amount > 0);
  let done = stage <= 0 || !data.enemies;
  const inner = (w, h) => {
    let s = `<i class="m-rect" style="${D_(75.3, 84.7, 636.7, 2).s}background:#a4a4a4"></i>` + L(t("rival"), D_(75.3, 87, 240, 30), {face: "body", size: 35 * K, color: "#d6d6d6", align: "l", up: true});
    if (enemy) s += `<div class="m-card" style="left:322.7px;top:104.7px"><img class="fr" src="${ui("rank_" + enemy.rarity)}" alt=""><img class="po" src="${ui("avatar_" + enemy.base)}" alt=""><span class="lv">Lv.${enemy.level}</span><i class="st"></i><img class="md" src="${ui("medal_" + enemy.rarity)}" alt=""></div>`;
    s += `<i class="m-rect" style="${D_(75.3, 305.3, 636.7, 2).s}background:#a4a4a4"></i>` + L(t("rewards"), D_(75.3, 307.7, 240, 30), {face: "body", size: 35 * K, color: "#d6d6d6", align: "l", up: true});
    const CELL = [166.7, 100], GRID = [0.7, 261.3, 770, 356.7], rows = Math.ceil(lines.length / 3), top = GRID[1] + (GRID[3] - rows * CELL[1]) / 2;
    lines.forEach((l, i) => {
      const inRow = Math.min(3, lines.length - Math.floor(i / 3) * 3), left = GRID[0] + (GRID[2] - inRow * CELL[0]) / 2, sz = l.box ? [109.3, 80] : [109.3, 60];
      s += `<div class="m-box" data-icon="${l.icon}" style="${D_(left + (i % 3) * CELL[0], top + Math.floor(i / 3) * CELL[1], CELL[0], CELL[1]).s}"><img class="m-img" src="${ui(l.icon)}" alt="" style="${D_(-30, CELL[1] / 2 - sz[1] / 2, sz[0], sz[1]).s}">${L(fmt(l.amount), D_(88.7, 30, 108, 40), {size: 55 * K, align: "l", css: "text-shadow:0 2px 0 rgba(0,0,0,.5);"})}</div>`;
    });
    s += B("fight", "btn_yellow", t("fight"), D_(279.3, 563.3, 213.3, 92.7), {size: 55 * K, dis: done, cls: "sp-fight"});
    return s;
  };
  const p = framed({w: 770.7, h: 673.3, title: `${t("campaign")} ${stage}`, inner, xRect: D_(702, 7.3, 61.3, 55.3), acts: {
    fight: () => {
      if (done) { AA.notice(t("remake.campaign.done")); return; }
      sfx("fight");
      const r = AA.act({kind: "stage", hero}, {quiet: true});
      if (!r.ok) {
        if (r.refusal.kind === "campaignDone") { done = true; $(".sp-fight", p.el).classList.add("dis"); AA.notice(t("remake.campaign.done")); }
        else AA.notice(r.refusal.kind === "short" ? AA.refusalText(r.refusal) : t("error_battle"));
        return;
      }
      markSeen(FOUGHT);
      const f = ev(r, "stageFought");
      p.close(true);
      playAndShow(r, f, {kind: "stage", foeName: t("remake.campaign.enemy"), back: "campaign", backArg: {hero}, hero, cards: f.outcome === "win" ? f.cards : []});
    },
  }});
  return p;
}

/* ================= shared popups: the info sheet, the ticket popup ================= */
/** The info popup (popups/shop_info_popup.gd for spin_info and boss_info): `infomation`, then the words, a tap closes it. */
function infoPopup(text){
  const inner = (w, h) => L(text, D_(40, 80, w - 80, h - 110), {face: "body", size: 40 * K, align: "l", lines: 12, css: "white-space:pre-line;overflow-y:auto;line-height:1.3;"});
  return framed({w: 686.7, h: 547, title: t("infomation"), inner});
}
/** The refresh hooks of the screens (a popup over a screen asks it to show the wallet again). */
const REFRESH = {};
const refreshScreen = () => { const f = REFRESH[AA.cur]; if (f) f(); };
// a popup or a result closing over the map: the marks are drawn again from the save (cleared flags, the current flag on the next stage), the drag kept
REFRESH.campaign = () => { const el = AA.section("campaign"); if (el && AA.cur === "campaign") renderCampaign(el, {fresh: false, hero: campaignView.hero}); };

function raidView(){
  const hb = save().homeBase, target = save().raid.target, heaps = target && target.kind === "bot" ? target.heaps : {gold: 0, tokens: 0};
  return E.raidView(G, save().raid, hb ? hb.level : 1, heaps);
}
const tickets = () => AA.wallet("RAID_TICKET");

function buyTicketPopup(){
  let count = 1;
  const v = raidView(), gems = v.ticketGems, max = Math.max(1, v.buyMax);
  const inner = () => `${`<img class="m-img" src="${ui("raid_ticket")}" alt="" style="${D_(306.7, 117.3, 73.3, 102.7).s}">`}<div class="m-box" style="${D_(217.3, 276, 255.3, 61.3).s}">${nn("border_20", "#043012")}${L(count, D_(0, 0, 255.3, 61.3), {face: "body", size: 60 * K, id: "count"})}</div>${B("minus", "btn_green", "-", D_(158.7, 268.7, 80, 80), {size: 100 * K})}${B("plus", "btn_green", "+", D_(448, 268.7, 80, 80), {size: 100 * K})}${B("buy", "btn_yellow", "", D_(236.7, 427.3, 213.3, 92.7), {html: `<div class="mb-b" style="flex-direction:row;gap:6px"><span class="mb-l" data-id="price" style="font-size:${45 * K}px">${fmt(count * gems)}</span><img src="${ui("gem")}" alt="" style="height:40px"></div>`})}`;
  const show = () => { $("[data-id=count]", p.el).textContent = count; $("[data-id=price]", p.el).textContent = fmt(count * gems); };
  const p = framed({w: 686.7, h: 546.7, title: t("confirm"), barSprite: "border_15_part_1", inner, acts: {
    minus: () => { const n = Math.max(1, count - 1); if (n !== count) { sfx("tap"); count = n; show(); } },
    plus: () => { const n = Math.min(max, count + 1); if (n !== count) { sfx("tap"); count = n; show(); } },
    buy: () => {
      if (count * gems > AA.wallet("GEM")) { AA.notice(t("not_enough_gem")); return; }
      sfx("tap");
      const r = AA.act({kind: "ticketBuy", count});
      if (!r.ok) return;
      p.close(true); refreshScreen();
    },
  }});
  return p;
}

/* ================= the team screens (screens/boss_team.gd, raid_team.gd, home_base.gd) ================= */
const SLOT_X = [679, 1172, 1664];
const PART = {tap: [-100, 300, 200, 470], shadow: [-154.5, 697, 309, 54], figure: [-109, 325, 218, 420], plus: [-90, 430, 180, 135], rank: [-150, 222, 300, 56], name: [-160, 278, 320, 44], trophy: [-105, 810, 209, 45], power: [-142, 865, 247, 62]};
const TEAM = {
  boss: {title: "select_character", dy: 0, list: "0.7 18.5 21.1 80.1", tabY: 45.19, btn: {key: "boss_hunt", rect: [1479, 943, 346, 124]}},
  raid: {title: "select_character", dy: 0, list: "0.7 18.5 21.1 81.4", tabY: 45.93, btn: {key: "raid_mode", rect: [1436, 943, 446, 124]}},
  defence: {title: "gold_miner", dy: -51, list: "0.7 18.5 21.1 81.4", tabY: 45.93, btn: null},
};
/** A defender or team hero's standing figure, rank, name, trophies and power at slot `i` (the same parts on the raid target screen). */
function heroSlot(i, d, dy, xs = SLOT_X, parts = PART){
  const P = k => R([xs[i] + parts[k][0], parts[k][1] + dy, parts[k][2], parts[k][3], "C"]);
  const feetX = R([xs[i], 0, 0, 0, "C"]).s.match(/left:([\-\d.]+)px/)[1], feetY = n1((parts.shadow[1] + dy + parts.shadow[3] / 2 - 4) * K);
  const rid = d.rarity;
  return `<div class="fgw" style="left:${feetX}px;top:${feetY}px">${figure(d.base, 400 * K)}</div>
    <div class="m-row" style="${P("rank").s}gap:8px"><img src="${ui("medal_" + rid)}" alt="" style="width:34px;height:32px"><span class="lb title ol" style="position:static;font-size:${34 * K}px;color:${AA.colour(rid)};text-transform:uppercase;line-height:1">${esc(t(rid))}</span></div>
    <div class="m-row" style="${P("name").s}gap:10px"><span class="lb title" style="position:static;font-size:${30 * K}px;text-shadow:1px 1px 0 #000;line-height:1">Lv.${d.level}</span><span class="lb body" style="position:static;font-size:${36 * K}px;line-height:1">${esc(heroFirst(d.base))}</span></div>
    ${(() => { const rr = P("trophy"); return `<div class="m-box" style="${rr.s}">${nn("border_15", "rgba(0,0,0,.31)")}<img class="m-img" src="${ui("trophy")}" alt="" style="left:-8px;top:-4px;width:${rr.h + 8}px;height:${rr.h + 8}px">${L(fmt(d.trophies === undefined ? 1000 : d.trophies), D_(rr.h, 0, rr.w - rr.h - 6, rr.h), {size: 30 * K})}</div>`; })()}
    <div class="m-box" style="${P("power").s}">${nn("border_15", "#000")}<div class="m-row" style="position:absolute;inset:0;gap:14px"><img src="${ui("battle_point")}" alt="" style="width:28px;height:28px"><span class="lb title" style="position:static;font-size:30px;line-height:1">${fmt(d.power)}</span></div></div>`;
}
const teamIds = kind => save().teams[kind] || [null, null, null];

function renderTeam(el, S, ext){
  const cfg = TEAM[S.kind], team = teamIds(S.kind), list = AA.sortRoster(roster());
  const keep = $(".tm-scroll", el) ? $(".tm-scroll", el).scrollTop : 0;
  let h = "";
  const lr = RP(cfg.list, "LF");
  // the list head and the list
  h += `<div class="m-box tm-head" style="${RP("0.7 11.3 21.1 7.2", "LT").s}${S.folded ? "display:none;" : ""}">${nn("border_20_part", "#000")}${L(t("characters"), D_(24, 0, 200, 51.8), {size: 30, align: "l", up: true})}${L(list.length, D_(0, 0, 270.1 - 20, 51.8), {face: "body", size: 23, align: "r"})}</div>`;
  const w = lr.w, k = Math.min(1, (w - 16) / (2 * 126 + 26)), cw = 126 * k, ch = 174 * k, gx = 26 * k, gy = 22 * k, left = (w - (2 * cw + gx)) / 2, rows = Math.ceil(list.length / 2);
  h += `<div class="m-box tm-list" style="${lr.s}${S.folded ? "display:none;" : ""}">${nn("border_20_part2", "rgba(0,0,0,.33)")}<div class="tm-scroll"><div class="tm-grid" style="height:${n1(36 + rows * ch + Math.max(0, rows - 1) * gy)}px">`;
  list.forEach((c, i) => {
    const inTeam = team.includes(c.id);
    h += `<div class="tm-card" data-act="card" data-id="${c.id}" style="left:${n1(left + (i % 2) * (cw + gx))}px;top:${n1(18 + Math.floor(i / 2) * (ch + gy))}px;transform:scale(${n1(k * 1000) / 1000})">
      <img class="fr" src="${ui("rank_" + c.rarity)}" alt=""><img class="po" src="${ui("avatar_" + c.base)}" alt=""><span class="lv">Lv.${c.level}</span>
      <img class="tr" src="${ui("trophy")}" alt=""><span class="tn">${fmt(c.trophies)}</span>${inTeam ? `<div class="in"><img src="${ui("tick")}" alt=""></div>` : ""}</div>`;
  });
  h += `</div></div></div>`;
  // the fold tab
  const tab = RP(`${S.folded ? "0" : "21.77"} ${cfg.tabY} 3.59 19.35`, "LM");
  h += `<div class="m-box tm-tab" data-act="fold" style="${tab.s}"><img class="m-img" src="${ui("expand_button")}" alt="" style="inset:0;width:100%;height:100%;object-fit:fill"><img class="m-img" src="${ui("triangle")}" alt="" style="left:${n1((tab.w - 10) / 2)}px;top:${n1((tab.h - 25) / 2)}px;width:10px;height:25px;transform:rotate(${S.folded ? 180 : 0}deg)"></div>`;
  // the three positions
  for (let i = 0; i < 3; i++) {
    const hero = team[i] ? roster().find(x => x.id === team[i]) : null, P = k2 => R([SLOT_X[i] + PART[k2][0], PART[k2][1] + cfg.dy, PART[k2][2], PART[k2][3], "C"]);
    h += `<img class="m-img" src="${ui("shadow")}" alt="" style="${P("shadow").s}opacity:.38;object-fit:fill">`;
    if (hero) h += heroSlot(i, {base: hero.base, rarity: hero.rarity, level: hero.level, trophies: hero.trophies, power: power(hero)}, cfg.dy);
    else h += `<img class="m-img" src="${ui("shadow_character")}" alt="" style="${P("figure").s}opacity:.21">${L("+", P("plus"), {size: 172 * K, color: "#8cf34f", cls: "tm-plus"})}`;
    h += `<div class="m-box tm-tap" data-act="slot" data-i="${i}" data-hero="${hero ? hero.id : ""}" style="${P("tap").s}cursor:${hero ? "pointer" : "default"}"></div>`;
  }
  if (ext.bottom) h += ext.bottom(S);
  else if (cfg.btn) h += B("go", "btn_yellow", t(cfg.btn.key), R(cfg.btn.rect.concat("RB")), {size: 40 * K});
  el.innerHTML = h;
  AA.topbar(el, t(cfg.title), {back: () => AA.go("home"), pills: ext.pills || ["GOLD", "GEM"]});
  if (ext.shield) $(".cur", el).insertAdjacentHTML("afterbegin", `<div class="pill" data-shield><span data-id="shield">0:00:00</span><img src="${ui("icon_shield")}" alt=""></div>`);
  if ($(".tm-scroll", el)) $(".tm-scroll", el).scrollTop = keep;
  fitSoon(el);
}

function teamScreen(kind, ext = {}){
  const S = {kind, folded: false};
  const refresh = el => { renderTeam(el, S, ext); if (ext.after) ext.after(el, S); };
  const place = (el, i, id) => {
    const r = AA.act({kind: "team", team: kind, position: i, hero: id || null});
    if (r.ok) sfx("tap"), refresh(el);
  };
  const acts = {
    card: (a, e) => {
      const id = a.dataset.id, team = teamIds(kind), at = team.indexOf(id);
      if (at >= 0) { place(S.el, at, null); return; }
      const empty = team.indexOf(null);
      if (empty < 0) { AA.notice(t("full_slot_team")); return; }
      place(S.el, empty, id);
    },
    slot: a => { if (a.dataset.hero) place(S.el, +a.dataset.i, null); },
    fold: () => { sfx("tap"); S.folded = !S.folded; refresh(S.el); },
    go: () => {
      if (teamIds(kind).every(x => !x)) { AA.notice(t("notice_add_character_to_fight")); return; }
      if (ext.go) { ext.go(S); return; }
      sfx("tap"); AA.go(ext.next || "bossHunt", {team: kind});
    },
    ...(ext.acts ? ext.acts(S) : {}),
  };
  return {
    music: "menu",
    build(el){ S.el = el; el.classList.remove("aa"); el.classList.add("aa", "m-scr"); bind(el, acts); },
    show(el, arg){ S.el = el; S.folded = false; refresh(el); if (ext.show) ext.show(el, S); },
    hide(el){ if (ext.hide) ext.hide(el, S); },
    refresh: () => refresh(S.el),
  };
}

/* ================= the boss team and the boss hunt (screens/boss_team.gd, boss_hunt.gd) ================= */
const BOSS_PAGES = [
  {id: "mummy", back: [1056, 0, 1049, 1080], mask: "", art: "arena_4", art_rect: [517, 0, 2383, 1080], boss: "boss_mummy", boss_rect: [1159, 135, 807, 591], name: "remake.boss.mummy", name_x: 1565, rewards_x: 1152, button: [1226, 911, 364, 152],
    icons: [["gem", [1159, 797, 90, 90]], ["treasure_mummy", [1387, 749, 163, 180]], ["token_all_cards", [1643, 781, 213, 129]]], live: false},
  {id: "thorn", back: null, mask: "mask1", mask_rect: [-164, 0, 1213, 1080], art: "boss_bg", art_rect: [-619, 0, 2381, 1080], boss: "boss_thorn", boss_rect: [78, 215, 740, 535], name: "remake.boss.thorn", name_x: 526, rewards_x: 57, button: [288, 910, 364, 151], icons: [], live: true},
  {id: "knightslayer", back: null, mask: "mask2", mask_rect: [1917, 0, 1387, 1080], art: "arena_5", art_rect: [1469, 0, 2443, 1105], boss: "boss_knightslayer", boss_rect: [1919, 173, 1019, 682], name: "remake.boss.knightslayer", name_x: 2613, rewards_x: 2179, button: [2305, 911, 364, 152],
    icons: [["gold", [2182, 797, 90, 90]], ["treasure_orc", [2401, 749, 180, 180]], ["token_all_cards", [2666, 781, 213, 129]]], live: false},
];
const THORN_ROW = [[117, 797, 90, 90], [376, 789, 100, 100], [622, 789, 170, 103]];
const BOSS_BANDS = [[[-164, 688, 3469, 391], "#414141c2"], [[-164, 688, 3469, 66], "#23232382"], [[-164, 920, 3469, 159], "#232323d4"]];
const BOSS_INFO = [670, 953, 65, 65], BOSS_W = 3060;
const bossView = {offset: 0, timer: 0};
const CP = (x, y, w, h) => D_(x * K, y * K, w * K, h * K).s;

function renderBossHunt(el, arg){
  const V = bossView, bv = AA.views.boss();
  let h = `<div class="cp-view bh-view"><div class="cp-c" style="width:${BOSS_W * K}px">`;
  BOSS_PAGES.forEach(p => {
    if (p.back) h += `<i class="m-rect" style="${CP(...p.back)}background:#121113"></i>`;
    if (p.mask) {
      const m = p.mask_rect, rel = r => CP(r[0] - m[0], r[1] - m[1], r[2], r[3]);
      h += `<div class="m-abs bh-mask" style="${CP(...m)}-webkit-mask:url(a/ui/${p.mask}.webp) 0 0/100% 100% no-repeat;mask:url(a/ui/${p.mask}.webp) 0 0/100% 100% no-repeat"><img class="m-img" src="${ui(p.art)}" alt="" style="${rel(p.art_rect)}"><img class="m-img" src="${ui(p.boss)}" alt="" style="${rel(p.boss_rect)}"></div>`;
    } else h += `<img class="m-img" src="${ui(p.art)}" alt="" style="${CP(...p.art_rect)}"><img class="m-img" src="${ui(p.boss)}" alt="" style="${CP(...p.boss_rect)}">`;
  });
  BOSS_BANDS.forEach(b => { h += `<i class="m-rect" style="${CP(...b[0])}background:${b[1]}"></i>`; });
  BOSS_PAGES.forEach(p => {
    const nx = p.name_x;
    h += L(t(p.name), D_((nx - 300) * K, 20 * K, 600 * K, 60 * K), {face: "body", size: 50 * K, up: true, cls: "ol"});
    h += L(t("rewards"), D_(p.rewards_x * K, 694 * K, 400 * K, 60 * K), {face: "body", size: 30 * K, align: "l", up: true});
    let icons = p.icons;
    if (p.live) icons = D.boss.row.map((r, i) => [r.icon, THORN_ROW[i]]);
    icons.forEach(ic => { h += `<img class="m-img" data-icon="${ic[0]}" src="${ui(ic[0])}" alt="" style="${CP(...ic[1])}">`; });
    if (p.live) {
      h += L("", D_((nx - 350) * K, 78 * K, 700 * K, 50 * K), {face: "body", size: 35 * K, cls: "ol", id: "timer"});
      h += B("fight", "btn_yellow", t("fight"), D_(p.button[0] * K, p.button[1] * K, p.button[2] * K, p.button[3] * K), {size: 50 * K, cls: "bh-fight", sub: {}});
      h += `<div class="m-box" data-act="info" style="${CP(...BOSS_INFO)}cursor:pointer"><img class="m-img" src="${ui("info")}" alt="" style="inset:0;width:100%;height:100%"></div>`;
    } else h += B("soon_" + p.id, "btn_gray", t("coming_soon"), D_(p.button[0] * K, p.button[1] * K, p.button[2] * K, p.button[3] * K), {size: 50 * K, cls: "soon", wrap: true});
  });
  h += `</div></div>`;
  el.innerHTML = h;
  AA.topbar(el, "", {back: () => AA.go("bossTeam", {team: "boss"}), pills: ["GEM"]});
  bossPrice(el);
  const view = $(".bh-view", el), c = $(".cp-c", el);
  if (arg && arg.fresh !== false) V.offset = 0;
  V.apply = dragScroll(view, c, () => Math.max(0, BOSS_W * K - SW), V);
  clearInterval(V.timer);
  const tick = () => { const tm = $("[data-id=timer]", el); if (tm) tm.textContent = `${t("reset_after")} ${clock(secondsLeft())}`; };
  tick(); V.timer = setInterval(tick, 1000);
  fitSoon(el);
}
/** FIGHT's price (the server's ladder): the ad mark on the ad rung, "free", or the gems. */
function bossPrice(el){
  const bv = AA.views.boss(), f = $(".bh-fight", el); if (!f) return;
  const s = f.querySelector(".mb-b"), old = s.querySelector(".mb-s"); if (old) old.remove();
  const html = bv.ad ? `<img src="${ui("ads")}" alt="" style="height:22px;width:34px">` : bv.gems === 0 ? esc(t("free")) : `${fmt(bv.gems)}<img src="${ui("gem")}" alt="">`;
  s.insertAdjacentHTML("afterbegin", `<span class="mb-s">${html}</span>`);
  f.dataset.price = bv.gems; f.dataset.ad = bv.ad ? 1 : "";
}
AA.screen("bossHunt", {
  music: "menu",
  build(el){
    el.classList.remove("aa"); el.classList.add("m-scr"); el.style.background = "#020103";
    bind(el, {
      info: () => { sfx("tap"); infoPopup(D.boss.info); },
      fight: () => {
        const bv = AA.views.boss();
        if (bv.gems > AA.wallet("GEM")) { AA.notice(t("not_enough_gem")); return; }
        sfx("fight");
        const go = () => {
          const r = AA.act({kind: "boss"});
          if (!r.ok) { bossPrice(el); return; }
          const f = ev(r, "bossFought");
          playAndShow(r, f, {kind: "boss", foeName: t("remake.boss.thorn"), back: "bossHunt", backArg: {team: "boss", fresh: false}, team: "boss"});
        };
        if (bv.ad) AA.fakeAd("boss", go); else go();
      },
    });
  },
  show(el, arg){ renderBossHunt(el, arg); },
  hide(){ clearInterval(bossView.timer); },
});
REFRESH.bossHunt = () => { const el = AA.section("bossHunt"); bossPrice(el); };
AA.screen("bossTeam", teamScreen("boss", {next: "bossHunt"}));

/* ================= the raid team and target (screens/raid_team.gd, raid_target.gd) ================= */
/** A raid find, `reroll` none|gold|ad; the target screen on the answer. */
function raidFind(reroll){
  const r = AA.act({kind: "raidFind", reroll});
  if (!r.ok) return false;
  if (!save().raid.target) { AA.notice(t("error_battle")); return false; }
  if (AA.cur === "raidTarget") renderRaidTarget(AA.section("raidTarget")); else AA.go("raidTarget");
  return true;
}
AA.screen("raidTeam", teamScreen("raid", {
  pills: ["RAID_TICKET", "GOLD", "GEM"],
  go: S => {
    if (tickets() <= 0) { sfx("tap"); buyTicketPopup(); return; }
    sfx("tap"); raidFind("none");
  },
}));
REFRESH.raidTeam = () => { const s = AA.SCR.raidTeam; if (s && s.refresh) s.refresh(); };

const RT_SLOT = [226, 716, 1207];
const RT_PART = {shadow: [-154.5, 689, 309, 54], rank: [-150, 215, 300, 56], name: [-160, 270, 320, 44], trophy: [-105, 748, 209, 45], power: [-142, 804, 247, 62]};
const botName = nm => { const a = D.shell.names.adjectives, n = D.shell.names.nouns; return Array.isArray(nm) ? `${a[nm[0] % a.length]} ${n[nm[1] % n.length]}` : String(nm); };
function renderRaidTarget(el){
  const v = raidView(), tg = v.target;
  let h = "";
  if (tg) {
    tg.defenders.slice(0, 3).forEach((d, i) => {
      const rr = R([RT_SLOT[i] + RT_PART.shadow[0], RT_PART.shadow[1], RT_PART.shadow[2], RT_PART.shadow[3], "C"]);
      h += `<img class="m-img" src="${ui("shadow")}" alt="" style="${rr.s}opacity:.38;object-fit:fill">` + heroSlot(i, d, 0, RT_SLOT, RT_PART);
    });
  }
  // the target panel: owner and name, REWARDS and the loot
  h += `<div class="m-box" style="${R([1396, 210, 494, 682, "R"]).s}">${nn("border_20", "rgba(0,0,0,.25)")}</div>`;
  if (tg) {
    const flag = tg.flag ? ui(["br", "id", "ph", "th", "vn"].includes(tg.flag) ? "flag_" + tg.flag : "flag_vn") : "";
    h += `<div class="m-row rt-owner" style="${R([1406, 290, 474, 56, "R"]).s}gap:10px">${flag ? `<img src="${flag}" alt="" style="width:36px;height:24px">` : `<span class="rt-bot">${esc(t("remake.solo.bot"))}</span>`}<span class="lb body" style="position:static;font-size:${39 * K}px;line-height:1.2">${esc(botName(tg.name))}</span></div>`;
  }
  h += `<div class="m-box" style="${R([1466, 440, 354, 361, "R"]).s}">${nn("border_20", "rgba(255,255,255,.15)")}</div>` + L(t("rewards"), [1476, 485, 334, 54, "R"], {size: 39 * K, up: true});
  [["gold", 560], ["tokens", 667]].forEach(([heap, y]) => {
    const l = D.raid.loot.find(x => x.heap === heap), rr = R([1499, y, 259, 60, "R"]), k = rr.h / 60;
    h += `<div class="m-box" data-loot="${heap}" style="${rr.s}">${nn("border_15", "rgba(0,0,0,.31)")}${L(fmt(tg ? tg.loot[heap] : 0), D_(10 * k, 0, 208 * k, rr.h), {size: 39 * K})}<img class="m-img" src="${ui(l.icon)}" alt="" style="${D_(228 * k, -6 * k, 61 * k, 72 * k).s}"></div>`;
  });
  // the tip, the rerolls, FIGHT
  // Godot shows tip_first on target.weak alone; here the engine's weak flag also needs the defenders to be actually weaker than the raid team
  const mine = teamIds("raid").map(id => id ? roster().find(x => x.id === id) : null).filter(Boolean).reduce((s, x) => s + power(x), 0);
  const theirs = tg ? tg.defenders.slice(0, 3).reduce((s, d) => s + (d.power || 0), 0) : 0;
  const tips = D.shell.tips, key = tg && tg.weak && theirs < mine ? "remake.raid.tip_first" : tips[save().revision % tips.length];
  h += L(`<span><span style="color:#00ffef">${esc(t("tip"))}:</span> ${esc(t(key))}</span>`, [676, 923, 686, 143, "C"], {face: "body", size: 35 * K, raw: true, lines: 3, css: "display:grid;align-items:center;justify-items:center;"});
  h += B("rerollAd", "btn_blue", t("reroll"), [36, 923, 287, 143, "LB"], {size: 40 * K, below: true, sub: {html: `<img src="${ui("ads")}" alt="" style="height:22px;width:34px">`}});
  h += B("rerollGold", "btn_blue", t("reroll"), [354, 923, 287, 143, "LB"], {size: 40 * K, below: true, sub: {icon: "gold", first: true, text: fmt(v.rerollGold)}});
  const fw = 494 * K, fh = 143 * K;
  h += B("fight", "btn_yellow", t("fight"), [1396, 923, 494, 143, "RB"], {size: 50 * K, cls: "rt-fight", html: `<div class="m-box" style="${D_(374 * K, 24 * K, 121 * K, 90 * K).s}">${nn("border_20_part", "rgba(0,0,0,.25)")}${L("-1", D_(0, 0, 121 * K * 0.55, 90 * K), {size: 50 * K, align: "r", cls: "ol"})}<img class="m-img" src="${ui("raid_ticket")}" alt="" style="${D_(121 * K * 0.55, 90 * K * 0.12, 121 * K * 0.38, 90 * K * 0.76).s}"></div>`});
  el.innerHTML = h;
  AA.topbar(el, t("gold_miner"), {back: () => AA.go("raidTeam"), pills: ["RAID_TICKET", "GOLD", "GEM"]});
  const lab = $(".rt-fight .mb-l", el); if (lab) { lab.style.maxWidth = n1(374 * K - 24) + "px"; lab.style.marginRight = n1(fw - 374 * K + 12) + "px"; }
  fitSoon(el);
}
AA.screen("raidTarget", {
  music: "menu",
  build(el){
    el.classList.add("m-scr");
    bind(el, {
      rerollGold: () => {
        const price = raidView().rerollGold;
        if (price > AA.wallet("GOLD")) { AA.notice(t("not_enough_gold")); return; }
        sfx("tap"); raidFind("gold");
      },
      rerollAd: () => { sfx("tap"); AA.fakeAd("raid", () => raidFind("ad")); },
      fight: () => {
        if (tickets() <= 0) { sfx("tap"); buyTicketPopup(); return; }
        sfx("fight");
        const target = raidView().target, r = AA.act({kind: "raid"}, {quiet: true});
        if (!r.ok) {
          const k = r.refusal.kind;
          if (k === "short" && r.refusal.code === "RAID_TICKET") { renderRaidTarget(el); buyTicketPopup(); return; }
          if (k === "targetShielded" || k === "targetGone" || k === "noRaidTarget") { if (k !== "noRaidTarget") AA.notice(AA.refusalText(r.refusal)); raidFind("none"); return; }
          AA.notice(AA.refusalText(r.refusal)); renderRaidTarget(el); return;
        }
        const f = ev(r, "raided");
        playAndShow(r, f, {kind: "raid", foeName: target ? botName(target.name) : "", back: "raidTeam", team: "raid", cards: f.cards});
      },
    });
  },
  show(el){ renderRaidTarget(el); },
});
REFRESH.raidTarget = () => { renderRaidTarget(AA.section("raidTarget")); };

/* ================= the home base (screens/home_base.gd, popups/home_base_upgrade.gd) ================= */
const PILL_X = {gold: 460, xp: 700, tokens: 916, tickets: 1139};
const HB_ICON = {gold: [150, -6, 61, 69], xp: [143, -11, 55, 77], tokens: [148, -10, 62, 73], tickets: [143, -11, 55, 77]};
const rateText = n => `+${fmt(n)}/h`;
const heaps = () => D.home_base.heaps;
const hasDefence = () => teamIds("defence").some(x => x);
/** Whether a heap holds a unit a claim pays (the XP heap only with a defence hero: ShellAccount.base_claimable). */
function baseClaimable(){
  const v = AA.views.base();
  return !!v && heaps().some(({heap}) => (heap !== "xp" || hasDefence()) && v.heaps[heap].held >= 1);
}
const baseUpgradable = () => { const v = AA.views.base(); return !!v && !!v.next && v.stars >= v.need; };

function baseBottom(){
  let h = `<div class="m-box" style="${R([418, 945, 1501, 134, "S"]).s}">${nn("border_20_part", "rgba(0,0,0,.25)")}</div>`;
  heaps().forEach(({heap, icon}) => {
    const x = PILL_X[heap], pr = R([x, 983, 164, 58, "LB"]), ic = HB_ICON[heap];
    h += L("", R([x + 11, 947, 142, 40, "LB"]), {size: 25 * K, id: "rate_" + heap, cls: "hb-rate"});
    h += `<div class="m-box" style="${pr.s}">${nn("border_15", "rgba(0,0,0,.15)")}${L("", D_(4 * K, 0, 72 * K, pr.h), {size: 30 * K, align: "r", color: "#00ff00", id: "held_" + heap})}${L("", D_(78 * K, 0, 70 * K, pr.h), {size: 30 * K, align: "l", id: "cap_" + heap})}<img class="m-img" src="${ui(icon)}" alt="" style="${D_(ic[0] * K, ic[1] * K, ic[2] * K, ic[3] * K).s}"></div>`;
  });
  h += B("level", "btn_purple", "", [1372, 960, 235, 109, "RB"], {size: 35 * K, dot: false, dotStyle: `left:${184 * K}px;top:${-3 * K}px`});
  h += B("claim", "btn_green", t("claim"), [1638, 960, 235, 109, "RB"], {size: 35 * K, dot: false, dotStyle: `left:${179 * K}px;top:${-3 * K}px`});
  return h;
}
/** The heaps as they stand now (ticked on the device's clock), the level on BASE LV, both red dots, the shield's time. */
function updateBase(el){
  const v = AA.views.base(); if (!v || !el) return;
  const set = (sel, text) => { const n = $(sel, el); if (n && n.textContent !== text) { n.textContent = text; n._base = 0; fit(n.parentNode); } };
  heaps().forEach(({heap}) => { const r = v.heaps[heap]; set(`[data-id=rate_${heap}]`, rateText(r.rate)); set(`[data-id=held_${heap}]`, fmt(r.held)); set(`[data-id=cap_${heap}]`, "/" + fmt(r.cap)); });
  set(".mb[data-act=level] .mb-l", t("remake.base.level", v.level).toUpperCase());
  const dc = $(".mb[data-act=claim] .m-dot", el), dl = $(".mb[data-act=level] .m-dot", el);
  if (dc) dc.classList.toggle("off", !baseClaimable());
  if (dl) dl.classList.toggle("off", !baseUpgradable());
  const sp = $("[data-shield]", el);
  if (sp) { sp.style.display = v.shield > 0 ? "" : "none"; const s = Math.max(0, Math.ceil(v.shield / 1000)); set("[data-id=shield]", `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`); }
}
const baseCards = c => { const cards = (c.cards || []).slice(); if (c.xp > 0) cards.push({kind: "xp", code: "HERO_XP", amount: c.xp}); return cards; };
let baseTimer = 0;
AA.screen("homeBase", teamScreen("defence", {
  pills: ["RAID_TICKET", "GOLD", "GEM"], shield: true, bottom: baseBottom,
  after: el => updateBase(el),
  show: el => { clearInterval(baseTimer); baseTimer = setInterval(() => updateBase(el), 1000); },
  hide: () => clearInterval(baseTimer),
  acts: S => ({
    claim: () => {
      if (!baseClaimable()) { AA.notice(t("nothing_in_stock")); return; }
      sfx("tap");
      const r = AA.act({kind: "homeBaseClaim"}); if (!r.ok) return;
      AA.SCR.homeBase.refresh();
      const cards = baseCards(ev(r, "homeBaseClaimed") || {});
      if (cards.length) AA.rewards(cards, null, {source: "base"});
    },
    level: () => {
      const v = AA.views.base();
      if (!v || !v.next) { AA.notice(t("max_level_home_base")); return; }
      sfx("tap"); baseUpgradePopup();
    },
  }),
}));
REFRESH.homeBase = () => { if (AA.SCR.homeBase.refresh) AA.SCR.homeBase.refresh(); };

function baseUpgradePopup(){
  const ROW_Y = [130.7, 230.7, 331.3, 435.3], SIDES = [{pill: 14, icon: 138, rate: 17.3, max: 17.3}, {pill: 342, icon: 465.3, rate: 345.3, max: 347.3}];
  const arrow = (cx, cy, w = 41.7, h = 47.5) => `<img class="m-img" src="${ui("icon_levelup")}" alt="" style="${D_(cx - w / 2, cy - h / 2, w, h).s}">`;
  const render = p => {
    const v = AA.views.base(), next = v.next, stars = v.stars, need = v.need, frac = need <= 0 ? 1 : Math.max(0, Math.min(1, stars / need));
    const set = (id, text) => { const n = $(`[data-id=${id}]`, p.el); if (n) n.textContent = text; };
    set("lv_now", `Lv. ${v.level}`); set("lv_next", next ? `Lv. ${v.level + 1}` : t("max").toUpperCase());
    heaps().forEach(({heap}) => {
      const now = v.heaps[heap], after = next ? next[heap] : now;
      set(`r_${heap}`, rateText(now.rate)); set(`m_${heap}`, `${fmt(now.cap)} ${t("max")}`); set(`nr_${heap}`, rateText(after.rate)); set(`nm_${heap}`, `${fmt(after.cap)} ${t("max")}`);
    });
    set("stars", `${fmt(stars)}/${fmt(need)}`);
    $("[data-id=fill]", p.el).style.width = n1(257.3 * frac) + "px";
    fit(p.el);
  };
  const inner = () => {
    let s = L("", D_(93.3, 69, 181.3, 46.7), {size: 70 * K, align: "r", id: "lv_now"}) + arrow(364, 99) + L("", D_(440.7, 69, 181.3, 46.7), {size: 70 * K, align: "l", color: "#2ff055", id: "lv_next"});
    heaps().forEach(({heap, icon}, i) => {
      s += `<div class="m-box" style="${D_(100.7, ROW_Y[i], 541.3, 83.3).s}">${nn("border_15", "#25273e")}`;
      SIDES.forEach((sd, side) => {
        s += `<div class="m-box" style="${D_(sd.pill, 9.3, 139.3, 38.7).s}">${nn("border_15", "rgba(0,0,0,.15)")}</div><img class="m-img" src="${ui(icon)}" alt="" style="${D_(sd.icon, 5.3, 40.7, 46).s}">`;
        s += L("", D_(sd.rate, 17.7, 114.7, 26), {size: 35 * K, color: side ? "#38ef5b" : "#fff", id: (side ? "nr_" : "r_") + heap});
        s += L("", D_(sd.max, 56.3, 114.7, 22), {size: 30 * K, color: side ? "#49cd64" : "#fff", id: (side ? "nm_" : "m_") + heap});
      });
      s += arrow(270.7, 41.7) + `</div>`;
    });
    s += `<i class="m-rect hb-track" style="${D_(226, 544, 257.3, 25.3).s}"></i><i class="m-rect hb-fill" data-id="fill" style="${D_(226, 544, 257.3, 25.3).s}"></i>`;
    s += `<img class="m-img" src="${ui("star_05")}" alt="" style="${D_(471.3, 529.3, 58, 56.7).s}">` + L("", D_(226, 544, 257.3, 25.3), {face: "body", size: 35 * 0.826 * K, cls: "ol", id: "stars"});
    s += B("upgrade", "btn_yellow", t("upgrade"), D_(225.3, 587.3, 292, 85.3), {size: 45 * K});
    return s;
  };
  const p = framed({w: 743.3, h: 681.3, title: t("home_base"), barSprite: "border_15_part_1", sheetSprite: "border_15", sheet: "#090b1f", bar: "#501192", titleColor: "#fff", xRect: D_(668.7, 6, 61.3, 55.3), inner, acts: {
    upgrade: () => {
      const v = AA.views.base();
      if (!v || !v.next) { AA.notice(t("max_level_home_base")); return; }
      if (v.stars < v.need) { AA.notice(t("not_enough_star")); return; }
      sfx("tap");
      const r = AA.act({kind: "homeBaseUpgrade"}); if (!r.ok) { render(p); return; }
      p.close(true); AA.notice(t("upgrade_home_base_success")); refreshScreen();
      const cards = baseCards(ev(r, "homeBaseClaimed") || {});
      if (cards.length) AA.rewards(cards, null, {source: "base_upgrade"});
    },
  }});
  render(p);
  return p;
}

/* ================= the daily gift (screens/daily_reward.gd) ================= */
const DAY_CYAN = "#04fbeb", GREY = "#8c8c8c", TURN = 150, TURNS = [6, 12, 18];
const daily = () => AA.views.daily();
/** How many of the calendar's days show claimed (ShellDaily.claimed_days). */
function claimedDays(d){
  const n = D.daily.login.length;
  if (d.login.open) return d.login.next - 1;
  return d.login.logins === 0 ? 0 : ((d.login.logins - 1) % n) + 1;
}
const dailyDot = () => { const d = daily(); return d.login.open || (d.spin.gems === 0 && !d.spin.ad); };
const dailyState = {spinning: false, busy: false, timer: 0, day: -1, el: null};
const PX = (x, y, w, h) => `left:${n1(x * K)}px;top:${n1(y * K)}px;width:${n1(w * K)}px;height:${n1(h * K)}px;`;
const prizeIcon = code => (D.heroic.cards[code] || {}).icon || "gem";

function renderDaily(el, keepSlots){
  const d = daily(), V = dailyState, claimed = claimedDays(d), openDay = d.login.open ? d.login.next : 0;
  V.day = d.day;
  let h = "";
  D.daily.login.forEach((look, i) => {
    const n = i + 1, done = n <= claimed, r = R([75 + 255 * i, 148, 239, 338, "C"]);
    const col = done ? `color:${GREY};` : "";
    h += `<div class="m-box dy-day" data-day="${n}" style="${r.s}">${nn("bar_black_50", 0.71)}
      ${L(`${t("day")} ${n}`, DK(10, 10, 219, 45), {size: 30 * K, color: done ? GREY : DAY_CYAN, css: "text-shadow:1px 1px 0 rgba(0,0,0,.5);"})}
      <img class="m-img" src="${ui(look.icon)}" alt="" style="${DK(68, 57, 103, 106).s}">
      ${look.medal ? `<img class="m-img" src="${ui(look.medal)}" alt="" style="${DK(146, 128, 36, 40).s}">` : ""}
      ${L(fmt(look.amount), DK(20, 177, 199, 59), {face: "body", size: 40 * K, css: `text-shadow:1px 1px 0 rgba(0,0,0,.5);${col}`})}
      ${n === openDay ? B("claim", "btn_yellow", t("claim"), DK(21, 234, 199, 94), {size: 40 * K, dot: true, dotStyle: `left:${(181 - 21) * K}px;top:${(226 - 234) * K}px`}).replace('data-act="claim"', `data-act="claim" data-day="${n}"`) : ""}
      ${done ? `<img class="m-img dy-tick" src="${ui("tick")}" alt="" style="${DK(120 - 83.5, 281 - 74, 167, 148).s}">` : ""}</div>`;
  });
  const pr = R([76, 507, 1766, 552, "C"]), ad = d.spin.ad, price = d.spin.gems, spinDot = price === 0 && !ad && !V.spinning;
  const sub = ad ? {html: `<img src="${ui("ads")}" alt="" style="height:22px;width:34px">`} : {icon: price === 0 ? "" : "gem", text: price === 0 ? t("free") : fmt(price)};
  h += `<div class="m-box dy-panel" style="${pr.s}"><div class="dy-bg">${nn("border_15", "linear-gradient(#3de9fd,#94fc34)")}</div><div class="dy-clip"><img class="dy-rays" src="${ui("rays")}" alt="" style="${PX(1505 - 457, 233 - 457, 914, 914)}"></div>
    <div class="dy-head" style="left:${111 * K}px;top:${30 * K}px;height:${70 * K}px"><span class="lb title sh" style="position:static;font-size:36px;text-transform:uppercase;line-height:${70 * K}px">${esc(t("daily_spin"))}</span><span class="lb body sh" style="position:static;font-size:20px;line-height:${70 * K}px">${esc(t("des_daily_spin"))}</span></div>`;
  [129, 529, 935].forEach((x, j) => {
    h += `<div class="m-box dy-slot" data-slot="${j}" style="${PX(x, 120, 365, 410)}">${nn("border_20", "rgba(0,0,0,.25)")}
      <div class="m-box dy-sq" style="${DK(102, 125, 160, 160).s}">${nn("border_20", "rgba(255,255,255,.1)")}<div class="dy-clipsq"><img class="m-img dy-ia" src="${ui("gem")}" alt="" style="${DK(24, 24, 112, 112).s}display:none"><img class="m-img dy-ib" src="${ui("gem")}" alt="" style="${DK(24, 24, 112, 112).s}display:none"></div></div>
      ${L("?", DK(102, 125, 160, 160), {face: "body", size: 150 * K, cls: "dy-q"})}${L("", DK(10, 49, 345, 62), {face: "body", size: 40 * K, id: "pn", css: "text-shadow:1px 1px 0 rgba(0,0,0,.6);"})}${L("", DK(32, 295, 300, 70), {face: "body", size: 45 * K, id: "pa", css: "text-shadow:1px 1px 0 rgba(0,0,0,.6);"})}</div>`;
  });
  h += `<div class="m-box" style="${PX(1339, 145, 320, 358)}">${nn("border_20", "rgba(0,0,0,.25)")}</div>
    ${B("spin", "btn_yellow", t("spin"), DK(1358, 168, 288, 113), {size: 40 * K, below: true, sub, dot: spinDot, dotStyle: `left:${(1611 - 1358) * K}px;top:${-10 * K}px`, dis: V.spinning})}
    ${L(t("new_free_spin"), DK(1358, 329, 288, 74), {face: "body", size: 30 * K, lines: 1})}${L(clock(secondsLeft()), DK(1358, 379, 288, 99), {face: "body", size: 53 * K, id: "left"})}
    <div class="m-box" data-act="spinInfo" style="${PX(1641, 4, 100, 100)}cursor:pointer"><img class="m-img" src="${ui("info")}" alt="" style="${PX(18, 18, 65, 65)}"></div></div>`;
  el.innerHTML = h;
  AA.topbar(el, t("daily_gift"), {back: () => { if (!V.busy && !V.spinning) AA.go("home"); }, pills: ["GOLD", "GEM"]});
  fitSoon(el);
}
function dailyTick(){
  const el = dailyState.el; if (!el || AA.cur !== "daily") return;
  const n = $("[data-id=left]", el); if (n) n.textContent = clock(secondsLeft());
  if (!dailyState.busy && !dailyState.spinning && daily().day !== dailyState.day) renderDaily(el);
}
/** The three slots turning through the data's icons, landing left to right on the spin's prizes, then the rewards popup. */
function animateSpin(el, prizes, cards){
  const V = dailyState, icons = D.daily.spinIcons;
  V.spinning = true;
  $$(".dy-slot", el).forEach(s => { $(".dy-q", s).style.display = "none"; $("[data-id=pn]", s).textContent = ""; $("[data-id=pa]", s).textContent = ""; });
  $(".mb[data-act=spin]", el).classList.add("dis");
  $$(".dy-slot", el).forEach((slot, j) => {
    const a = $(".dy-ia", slot), b = $(".dy-ib", slot), turns = TURNS[j], prize = prizes[j] || {};
    a.style.display = ""; b.style.display = "none";
    for (let i = 0; i < turns; i++) setTimeout(() => {
      if (AA.cur !== "daily") return;
      a.src = ui(icons[(i + 2 * j) % icons.length]); a.classList.remove("dy-turn"); void a.offsetWidth; a.classList.add("dy-turn"); sfx("flip");
    }, i * TURN);
    setTimeout(() => {
      if (AA.cur !== "daily") return;
      a.classList.remove("dy-turn"); a.src = ui(prizeIcon(prize.code)); sfx("spin_end");
      $("[data-id=pn]", slot).textContent = cardName({kind: "wallet", code: prize.code});
      $("[data-id=pa]", slot).textContent = "X" + fmt(prize.amount);
      fit(slot);
    }, turns * TURN);
  });
  setTimeout(() => {
    V.spinning = false; V.busy = false;
    if (AA.cur !== "daily") return;
    renderDaily(el);
    AA.closePopups();   // no info sheet stays under the result
    AA.rewards(cards, () => { if (AA.cur === "daily") renderDaily(el); }, {source: "spin"});
    $$(".dy-slot", el).forEach((slot, j) => { const prize = prizes[j] || {}; $(".dy-q", slot).style.display = "none"; const a = $(".dy-ia", slot); a.style.display = ""; a.src = ui(prizeIcon(prize.code)); $("[data-id=pn]", slot).textContent = cardName({kind: "wallet", code: prize.code}); $("[data-id=pa]", slot).textContent = "X" + fmt(prize.amount); fit(slot); });
  }, 2900);
}
AA.screen("daily", {
  music: "menu",
  build(el){
    el.classList.add("m-scr"); dailyState.el = el;
    bind(el, {
      claim: a => {
        const V = dailyState; if (V.busy || V.spinning) return;
        sfx("tap"); V.busy = true;
        const r = AA.act({kind: "login"});
        if (!r.ok) { V.busy = false; renderDaily(el); return; }
        const cards = (ev(r, "loginClaimed") || {cards: []}).cards, day = +a.dataset.day;
        renderDaily(el);
        const tk = $(`.dy-day[data-day="${day}"] .dy-tick`, el); if (tk) tk.classList.add("stamp");
        setTimeout(() => { V.busy = false; if (AA.cur !== "daily") return; AA.rewards(cards, () => { if (AA.cur === "daily") renderDaily(el); }, {source: "login"}); }, 1000);
      },
      spin: () => {
        const V = dailyState; if (V.busy || V.spinning) return;
        const d = daily();
        if (d.spin.gems > AA.wallet("GEM")) { AA.notice(t("not_enough_gem")); return; }
        sfx("tap"); V.busy = true;
        const run = () => {
          const r = AA.act({kind: "spin"});
          if (!r.ok) { V.busy = false; renderDaily(el); return; }
          const sp = ev(r, "spun"), cards = sp.prizes.map(p => ({kind: "wallet", code: p.code, amount: p.amount}));
          animateSpin(el, sp.prizes, cards);
        };
        if (d.spin.ad) AA.fakeAd("spin", run, () => { V.busy = false; }); else run();
      },
      spinInfo: () => { if (dailyState.busy || dailyState.spinning) return; sfx("tap"); infoPopup(D.daily.spinOdds); },
    });
    clearInterval(dailyState.timer); dailyState.timer = setInterval(dailyTick, 1000);
  },
  show(el){ dailyState.el = el; dailyState.busy = false; dailyState.spinning = false; renderDaily(el); },
});

/* ================= the daily quests popup (popups/daily_quests_popup.gd) ================= */
const DQ_ICON = {box: [130, 140], frag: [90, 120], plain: [67, 120]};
/** A quest's GO target: the Godot screen name of daily.json, as a list of the web screens that may hold it. */
const GO_SCREEN = {fsel: ["fsel", "fightSelect", "select", "home"], home_base: ["homeBase"], raid_team: ["raidTeam"], heroic: ["heroic", "shop", "home"], boss_team: ["bossTeam"], roster: ["roster", "heroes", "home"], fusion: ["fusion", "home"]};
function dailyQuestsPopup(){
  let timer = 0;
  const rowsHtml = () => {
    const d = daily(), list = D.daily.quests;
    return list.map((q, i) => {
      const st = d.quests[i] || "o", n = d.progress[i] || 0, count = q.count, shown = st !== "o" ? count : Math.min(n, count), rw = q.reward, sz = DQ_ICON[rw.size] || DQ_ICON.plain;
      let s = `<div class="m-box" data-q="${q.id}" style="${D_(25 * K, (12 + i * (176 + 30)) * K, 1279 * K, 176 * K).s}">${nn("border_20", "rgba(255,255,255,.25)")}
        <div class="m-box" style="${DK(52, 18, 232, 144).s}">${nn("border_20", "rgba(0,0,0,.25)")}<img class="m-img" src="${ui(rw.icon)}" alt="" style="${DK(81 - sz[0] / 2, 72 - sz[1] / 2, sz[0], sz[1]).s}">${L(fmt(rw.amount), DK(140, 47, 88, 60), {size: 34 * K, css: "text-shadow:2px 2px 0 rgba(0,0,0,.6);"})}</div>
        ${L(t(q.id), DK(315, 12, 664, 76), {face: "body", size: 40 * K, align: "l", css: "text-shadow:2px 2px 0 rgba(0,0,0,.6);"})}
        <div class="m-box" style="${DK(311, 101, 628, 39).s}">${nn("bar_winstreak_black", 1)}<i class="m-rect" style="left:2px;top:2px;right:2px;bottom:2px;background:#151526"></i><i class="m-rect" style="left:2px;top:2px;bottom:2px;width:calc((100% - 4px) * ${Math.max(0, Math.min(1, shown / Math.max(1, count)))});background:#00a8ff"></i>${L(`${fmt(shown)}/${fmt(count)}`, D_(0, 0, 628 * K, 39 * K), {size: 35 * K})}</div>`;
      if (st === "c") s += `<div class="m-box" style="${DK(1005, 8, 227, 161).s}"><img class="m-img" src="${ui("shop_decal")}" alt="" style="inset:0;width:100%;height:100%">${L(t("received"), DK(14, 44, 199, 74), {size: 45 * K, up: true, css: "transform:rotate(-12deg);text-shadow:2px 2px 0 rgba(0,0,0,.6);"})}</div>`;
      else s += B(st === "f" ? "dqClaim" : "dqGo", st === "f" ? "btn_yellow" : "btn_blue", st === "f" ? t("claim") : t("go"), DK(1005, 51, 227, 97), {size: 35 * K, dot: st === "f", dotStyle: `left:${(1202 - 1005) * K}px;top:${(34 - 51) * K}px`}).replace(/data-act="(dqClaim|dqGo)"/, `data-act="$1" data-q="${q.id}"`);
      return s + "</div>";
    }).join("");
  };
  const head = () => { const d = daily(), done = [...d.quests].filter(c => c === "f" || c === "c").length; return `${done}/${D.daily.quests.length}`; };
  const inner = (w, h) => `<div class="m-box" style="${D_(0, 170 * K, 1341 * K, 780 * K).s}overflow:hidden"><div class="dq-scroll" style="position:absolute;inset:0;overflow-y:auto"><div class="dq-rows" style="position:relative;height:${(24 + D.daily.quests.length * 206 - 30) * K}px">${rowsHtml()}</div></div></div>
    <div class="lb body sh" style="${D_(26 * K, 102 * K, 400, 57 * K).s}line-height:${57 * K}px;font-size:${35 * K}px;text-align:left"><span>${esc(t("reset_after"))}</span> <span data-id="left" style="color:#b6ff3b"></span></div>${L(head(), D_(1081 * K, 102 * K, 201 * K, 57 * K), {face: "body", size: 40 * K, align: "r", id: "done", css: "text-shadow:2px 2px 0 rgba(0,0,0,.6);"})}`;
  const refresh = () => { const sc = $(".dq-scroll", p.el), top = sc.scrollTop; $(".dq-rows", p.el).innerHTML = rowsHtml(); $("[data-id=done]", p.el).textContent = head(); sc.scrollTop = top; fit(p.el); };
  const p = framed({w: 893.9, h: 640, title: t("daily_quest"), barSprite: "border_15_part_1", inner, onClose: () => clearInterval(timer), acts: {
    dqClaim: a => {
      sfx("tap");
      const r = AA.act({kind: "daily", quest: a.dataset.q}); if (!r.ok) { refresh(); return; }
      refresh();
      const f = ev(r, "dailyQuestClaimed");
      AA.rewards(f ? f.cards : [], null, {source: "quest"});
      if (AA.refreshDots) AA.refreshDots();
    },
    dqGo: a => {
      sfx("tap");
      const q = D.daily.quests.find(x => x.id === a.dataset.q), ids = GO_SCREEN[q.go] || [q.go];
      p.close(true);
      const id = ids.find(i => AA.SCR[i]);
      if (id) AA.go(id, q.args && Object.keys(q.args).length ? q.args : undefined); else AA.notice(t("coming_soon"));
    },
  }});
  const tick = () => { const n = $("[data-id=left]", p.el); if (n) n.textContent = clock(secondsLeft()); };
  tick(); timer = setInterval(tick, 1000);
  return p;
}

/* ================= the arena quests (screens/quests.gd) ================= */
const questState = {arena: 1};
const payable = reward => reward.kind !== "item" || D.shell.walletItems.includes(reward.id);
const questText = (q, arena) => t(q.text).replace("{0}", fmt(q.count)).replace("{1}", arena);
const BAR_C = {track: "#606060", progress: "#daa53c", claimable: "#47e500", done: "#019c34"};
function renderQuests(el, arg){
  const V = questState, av = AA.views.arena(), cur = av.arena, arenas = D.shell.arenas;
  if (arg && arg.arena) V.arena = arg.arena;
  const n = V.arena, a = arenas[n - 1], states = av.quests[n - 1] || "", list = a.list;
  const done = [...states].filter(c => c !== "o").length, pay = av.pay[n - 1];
  const waits = k => av.claimable.includes(k);
  let h = `<img class="m-img qs-bg" src="${ui("arena_" + n)}" alt=""><i class="m-rect" style="inset:0;background:rgba(0,0,0,.35)"></i>`;
  h += L(t(`name_arena_${n}`), RP("22 0.6 56 9.0", "CT"), {size: 40, up: true, cls: "sh"});
  h += `<div class="m-row" style="${RP("25.4 9.4 49.2 6.9", "CT").s}gap:0">${Array.from({length: 10}, (_, i) => `<i class="qs-star${i < done ? " on" : ""}"></i>`).join("")}</div>`;
  h += L(`${t("remake.solo.pay")}: ${fmt(pay.xp)} XP · ${fmt(pay.gold)} ${t("gold")}`, RP("30 16.6 40 6.4", "CT"), {face: "body", size: 24, color: "#6efff9", css: "text-shadow:0 2px 0 #000;"});
  h += L(t(`story_title_arena_${n}`), RP("4.6 26.6 43.9 7.2", "LT"), {size: 24, color: "#ffd200", align: "l", up: true});
  const sr = RP("4.6 34.0 43.9 64.4", "LF"), qr = RP("51.5 34.0 43.9 64.4", "RF");
  h += `<div class="m-box" style="${sr.s}">${nn("q_panel", 1)}<div class="qs-story">${AA.tb(`story_quest_arena_${n}`)}</div>${n > cur ? `<div class="qs-lock"><img src="${ui("lock")}" alt=""><span>${esc(t("require_complete_all_quest_unlock_arena", n - 1))}</span></div>` : ""}</div>`;
  h += L(t("quest"), RP("51.5 26.6 42.7 7.2", "RT"), {size: 26, align: "l", up: true}) + L(`${done}/${list.length}`, RP("80.0 26.6 14.0 7.2", "RT"), {size: 26, align: "r"});
  h += `<div class="m-box" style="${qr.s}">${nn("q_panel", 1)}<div class="qs-rows" style="position:absolute;inset:0;overflow-y:auto"><div style="position:relative;height:${16 + list.length * 86}px">`;
  list.forEach((q, i) => {
    const st = states[i] || "o", here = n === cur, count = q.count, value = st !== "o" ? count : (here ? (av.progress[i] || 0) : 0), block = here ? av.blocked[i] : null, rw = q.reward;
    const gold = payable(rw), claimable = st === "f" && gold, w = qr.w - 16 - 8;
    const barCol = st === "c" || (st === "f" && !gold) ? BAR_C.done : claimable ? BAR_C.claimable : BAR_C.progress, frac = st !== "o" ? 1 : Math.max(0, Math.min(1, value / Math.max(1, count)));
    const label = block === "heroes" ? t("remake.solo.needs_hero") : ({c: t("claimed"), f: claimable ? t("claim") : t("completed")})[st] || "";
    const ricon = rw.kind === "gold" ? "gold" : rw.kind === "gem" ? "gem" : "item_" + (rw.id || "");
    h += `<div class="m-box" data-i="${i}" style="left:8px;top:${8 + i * 86}px;width:${n1(qr.w - 16)}px;height:82px"><i class="m-rect" style="inset:0;background:rgba(255,255,255,${i % 2 === 0 ? .06 : 0})"></i>
      <i class="qs-star sm${st !== "o" ? " on" : ""}" style="left:8px;top:26px;position:absolute"></i>
      ${L(questText(q, n), D_(46, 4, (qr.w - 16) * 0.5, 48), {face: "body", size: 18, align: "l", lines: 2, css: "line-height:1.15;"})}
      <div class="m-box" style="${D_(46, 56, (qr.w - 16) * 0.42, 20).s}background:${BAR_C.track}"><i class="m-rect" style="left:0;top:0;bottom:0;width:${frac * 100}%;background:${barCol}"></i>${L(`${fmt(value)} / ${fmt(count)}`, D_(0, 0, (qr.w - 16) * 0.42, 20), {size: 15})}</div>
      <img class="m-img" src="${ui(ricon)}" alt="" style="${D_((qr.w - 16) * 0.58, 8, 44, 44).s}">
      ${L("x" + fmt(rw.amount), D_((qr.w - 16) * 0.58 - 10, 46, 64, 22), {size: 16, css: "text-shadow:0 1px 0 #000;"})}
      ${st === "f" && !gold ? `<img class="m-img" src="${ui("lock")}" alt="" style="${D_((qr.w - 16) * 0.58 + 30, 4, 20, 20).s}">` : ""}
      ${st !== "o" || block ? `<div class="mb qs-act${claimable ? " cl" : ""}" data-act="qAct" data-i="${i}" style="${D_((qr.w - 16) * 0.72, 10, (qr.w - 16) * 0.26, 62).s}">${nn(claimable ? "btn_green" : "border_15", claimable ? null : "rgba(0,0,0,.4)")}<div class="mb-b" style="padding:2px 6px"><span class="mb-l${claimable ? "" : " body"}" data-fit="2" style="font-size:${claimable ? 18 : 15}px;line-height:1.1;white-space:normal;text-transform:${claimable ? "uppercase" : "none"};max-height:2.3em">${esc(label)}</span></div></div>` : ""}
      ${dotHtml(claimable, `left:${(qr.w - 16) * 0.98 - 22}px;top:2px;width:26px;height:26px`)}</div>`;
  });
  h += `</div></div></div>`;
  h += `<div class="m-box qs-arr${n > 1 ? "" : " off"}" data-act="qPrev" style="${RP("0.4 56.0 4.0 9.0", "LM").s}"><img class="m-img" src="${ui("swipe_l")}" alt="" style="inset:0;width:100%;height:100%">${dotHtml(arenas.slice(0, n - 1).some((_, k) => waits(k + 1)), "left:20px;top:-10px")}</div>`;
  h += `<div class="m-box qs-arr${n < arenas.length ? "" : " off"}" data-act="qNext" style="${RP("95.6 56.0 4.0 9.0", "RM").s}"><img class="m-img" src="${ui("swipe_r")}" alt="" style="inset:0;width:100%;height:100%">${dotHtml(arenas.slice(n).some((_, k) => waits(n + 1 + k)), "left:20px;top:-10px")}</div>`;
  el.innerHTML = h;
  AA.topbar(el, t("quest"), {back: () => AA.go("home"), pills: ["GOLD", "GEM"]});
  fitSoon(el);
}
AA.screen("quests", {
  music: "menu",
  build(el){
    el.classList.add("m-scr");
    bind(el, {
      qPrev: () => { if (questState.arena > 1) { sfx("swipe"); questState.arena--; renderQuests(el); } },
      qNext: () => { if (questState.arena < D.shell.arenas.length) { sfx("swipe"); questState.arena++; renderQuests(el); } },
      qAct: a => {
        const i = +a.dataset.i, n = questState.arena, q = D.shell.arenas[n - 1].list[i], av = AA.views.arena(), st = (av.quests[n - 1] || "")[i];
        const block = n === av.arena ? av.blocked[i] : null, gold = payable(q.reward);
        if (block === "heroes") { AA.notice(t("remake.solo.needs_hero")); return; }
        if (st === "f" && !gold) { AA.notice(t("remake.solo.reward_later")); return; }
        if (st !== "f") return;
        sfx("tap");
        const r = AA.act({kind: "quest", quest: q.id}); if (!r.ok) return;
        const f = ev(r, "questClaimed"), cards = f ? f.cards : [];
        if (cards.length && cards.some(c => c.kind === "hero" || c.kind === "overflow") || (q.reward.kind === "item" && cards.length)) { AA.rewards(cards, () => AA.go("quests", {arena: n})); return; }
        sfx(q.reward.kind === "gold" ? "get_gold" : "get_gems");
        renderQuests(el);
      },
    });
  },
  show(el, arg){ questState.arena = (arg && arg.arena) || AA.views.arena().arena; renderQuests(el); },
});
REFRESH.quests = () => renderQuests(AA.section("quests"));

/* ================= settings (popups/settings_popup.gd, settings.gd) ================= */
const NAME_MIN = 4, NAME_MAX = 20;
const NAME_WORD = "[A-Za-z0-9\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u01BF\\u01C4-\\u024F\\u1E00-\\u1EFF\\u0E01-\\u0E3A\\u0E40-\\u0E4E\\u0E50-\\u0E59]+";
const NAME_RE = new RegExp(`^${NAME_WORD}( ${NAME_WORD})*$`, "u");
/** The typed name as stored (src/server/name.ts tidyName / chosenName): NFC, single spaces; its length and characters checked. */
const tidyName = s => s.normalize("NFC").trim().replace(/\s+/gu, " ");
function chosenName(typed){
  const name = tidyName(typed), n = [...name].length;
  if (n < NAME_MIN || n > NAME_MAX) return {refused: "length"};
  if (!NAME_RE.test(name)) return {refused: "chars"};
  return {name};
}
const soundOn = k => !(AA.P && AA.P.settings && AA.P.settings[k] === false);
function setSound(k, on){
  AA.P.settings = {music: soundOn("music"), sfx: soundOn("sfx"), ...(AA.P.settings || {}), [k]: on};
  if (window.AAS) { try { if (k === "music") AAS.setMusic(on); else AAS.setSfx(on); } catch (e) {} }
  AA.persist();
}
function settingsPopup(typed = ""){
  const A = (x, y, w, h) => D_((x - 365) * K, 67 + (y - 75) * K, w * K, h * K);
  const hm = AA.views.home(), name = (AA.P && AA.P.name) || "", av = AA.views.arena(), raid = save().raid, share = hm.masterNext > 0 ? Math.max(0, Math.min(1, hm.masterXp / hm.masterNext)) : 0;
  const pair = (group, text, on, y) => `${L(text, A(386, y - 4, 297, 36), {size: 30 * K, up: true, css: "text-shadow:0 2px 0 #000;"})}<div class="m-box" style="${A(386, y + 34, 297, 84).s}">${nn("border_15", "rgba(0,0,0,.25)")}</div>
    ${[["off", 386, "btn_red", !on, t("off")], ["on", 535, "btn_green", on, t("on")]].map(([v, x, sp, chosen, lab]) => `<div class="mb st-opt${chosen ? "" : " dim"}" data-act="opt" data-group="${group}" data-v="${v}" style="${A(x, y + 34, 148, 84).s}">${nn(chosen ? sp : "border_15", chosen ? null : "rgba(0,0,0,.5)")}<div class="mb-b"><span class="mb-l" data-fit="1" style="font-size:19px;${chosen ? "" : "color:rgba(255,255,255,.62);text-shadow:none"}">${esc(lab.toUpperCase())}</span></div></div>`).join("")}`;
  const inner = () => `<div class="m-box" style="${A(395, 90, 130, 130).s}background:rgba(0,0,0,.27);overflow:hidden"><img class="m-img" src="${ui("avatar_default")}" alt="" style="inset:0;width:100%;height:100%;opacity:.64"></div><img class="m-img" src="${ui("avatar_border")}" alt="" style="${A(395, 90, 130, 130).s}object-fit:fill">
    ${L("Lv." + hm.masterLevel, A(541, 86, 184, 80), {face: "body", size: 76 * K, align: "l", css: "text-shadow:0 2px 0 rgba(0,0,0,.6);"})}${L(t("exp_master"), A(732, 87, 664, 76), {face: "body", size: 27 * K, align: "l", lines: 2, css: "text-shadow:0 2px 0 rgba(0,0,0,.6);"})}
    <div class="m-box" style="${A(541, 168, 883, 42).s}overflow:hidden;border-radius:12px">${nn("border_15", "#262525")}<i class="m-rect" style="left:0;top:0;bottom:0;width:${share * 100}%;background:#00c9ff;"></i>${L(hm.masterNext > 0 ? `${fmt(hm.masterXp)}/${fmt(hm.masterNext)}` : fmt(hm.masterXp), D_(0, 0, 883 * K, 42 * K), {face: "body", size: 30 * K, css: "text-shadow:0 1px 0 #000;"})}</div>
    ${L(`${t("name")}: ${name}`, A(404, 248, 1120, 72), {face: "body", size: 60 * K, align: "l", css: "text-shadow:0 2px 0 rgba(0,0,0,.6);"})}
    <div class="m-box" style="${A(388, 328, 857, 89).s}">${nn("border_20", "rgba(255,255,255,.61)")}<input class="st-in" data-id="name" maxlength="40" placeholder="${esc(t("enter_new_name"))}" value="${esc(typed)}" autocomplete="off" spellcheck="false" style="font-size:${42 * K}px"></div>
    ${L(t("new_name_rule"), A(396, 414, 1130, 46), {face: "body", size: 27 * K, align: "l", css: "text-shadow:0 2px 0 rgba(0,0,0,.6);"})}${B("rename", "btn_yellow", t("ok"), A(1278, 332, 250, 90), {size: 30 * K})}
    <div class="m-box" style="${A(385, 495, 1150, 150).s}">${nn("btn_black", "rgba(0,0,0,.2)")}</div>${L(t("stats"), A(400, 472, 400, 36), {size: 30 * K, align: "l", up: true, css: "text-shadow:0 2px 0 #000;"})}
    ${[[["solo_fights", t("remake.settings.solo_fights"), fmt(av.fights)]], [["raid_wins", t("remake.settings.raid_wins"), fmt(raid.wins)], ["raid_losses", t("remake.settings.raid_losses"), fmt(raid.losses)]], [["arena", t("arena"), String(av.arena)], ["campaign", t("campaign"), `${save().campaign.cleared}/${D.campaign.stages.length}`]]].map((col, c) => col.map((row, r) => `${L(row[1], A(410 + c * 377, 515 + r * 58, 250, 50), {face: "body", size: 27 * K, align: "l", id: "stat_" + row[0]})}${L(row[2], A(410 + c * 377 + 250, 515 + r * 58, 100, 50), {face: "body", size: 27 * K, align: "r", id: "value_" + row[0]})}`).join("")).join("")}
    ${pair("music", t("music"), soundOn("music"), 659)}${pair("sfx", t("sound_fx"), soundOn("sfx"), 795)}`;
  const rename = () => {
    const typedNow = $("[data-id=name]", p.el).value;
    sfx("tap");
    const c = chosenName(typedNow);
    if (c.refused === "length") { AA.notice(t("new_name_rule")); return; }
    if (c.refused) { AA.notice(t("INVALID_MASTER_NAME")); return; }
    AA.P.name = c.name; AA.persist();
    p.close(true);
    if (AA.cur === "home") AA.go("home", AA.arg);
    settingsPopup(); AA.notice(t("change_name_success"));
  };
  const p = framed({w: 793.6, h: 633.6, title: t("setting"), inner, acts: {
    rename,
    opt: a => { const typedNow = $("[data-id=name]", p.el).value; sfx("tap"); setSound(a.dataset.group, a.dataset.v === "on"); p.close(true); settingsPopup(typedNow); },
  }});
  const inp = $("[data-id=name]", p.el); if (inp) inp.addEventListener("keydown", e => { if (e.key === "Enter") rename(); });
  return p;
}

/* ================= the arena info and the streak info (popups/arena_info_popup.gd, streak_info_popup.gd) ================= */
function arenaInfoPopup(){
  const cur = AA.views.arena().arena;
  return framed({w: 844.8, h: 576, title: t("arena"), inner: (w, h) => `<div class="m-row" style="${D_(16, 67 + 18, w - 32, 132).s}gap:8px;pointer-events:none">${D.shell.arenas.map(a => `<div class="m-box" style="position:relative;width:96px;height:124px;flex:none"><img class="m-img" src="${ui("arena_" + a.n)}" alt="" style="inset:0;width:100%;height:100%;object-fit:cover${a.n > cur ? ";filter:grayscale(1)" : ""}">${L(a.n, D_(0, 0, 96, 124), {size: 30, color: a.n === cur ? "#ffd200" : "#fff", css: "text-shadow:0 2px 0 #000;"})}${a.n === cur ? `<div class="m-box" style="${D_(-4, -4, 104, 132).s}">${nn("white_15_border", "#ffd200")}</div>` : ""}</div>`).join("")}</div>
    ${L(t("remake.solo.arena_info"), D_(30, 67 + 168, w - 60, h - 67 - 190), {face: "body", size: 20, align: "l", lines: 8, css: "white-space:pre-line;"})}`});
}
function streakInfoPopup(heroId){
  const hero = heroId ? AA.heroById(heroId) : AA.hero(), streak = hero ? hero.streak : 0, paid = AA.views.arena().streakPaid;
  return framed({w: 588.8, h: 518.4, title: t("win_streak"), inner: (w, h) => {
    let s = "";
    D.shell.streak.forEach((st, i) => {
      const today = paid[i] || 0, used = today >= st.perDay, on = streak >= st.wins;
      s += `<div class="m-row" style="${D_(24, 67 + 12 + i * 36, w - 48, 30).s}gap:10px;justify-content:flex-start"><span class="lb title" style="position:static;flex:1;font-size:22px;line-height:30px;text-transform:uppercase;color:${on ? "#ffd200" : "#fff"}">${st.wins} ${esc(t("win_streak"))}</span><img src="${ui("gem")}" alt="" style="width:30px;height:30px${used ? ";filter:grayscale(1)" : ""}"><span class="lb title" style="position:static;font-size:20px;line-height:30px;opacity:${used ? .6 : 1}">x${st.gems}</span><span class="lb body" style="position:static;font-size:18px;line-height:30px;opacity:${used ? .6 : .85}">${today}/${st.perDay}</span></div>`;
    });
    const y = 67 + 12 + D.shell.streak.length * 36 + 6;
    s += L(t("info_win_streak"), D_(24, y, w - 48, 72), {face: "body", size: 18, align: "l", lines: 3, color: "rgba(255,255,255,.85)"}) + L(t("remake.solo.streak_rule"), D_(24, y + 78, w - 48, 72), {face: "body", size: 18, align: "l", lines: 3, color: "rgba(255,255,255,.85)"});
    return s;
  }});
}

/* ================= the unlock popup (popups/unlock_popup.gd): the new arena, a tap closes it ================= */
function unlockPopup(n = 2){
  const W = SW, H = 720;
  const p = AA.popup({cls: "m-pop m-unlock", w: W, h: H, noX: true, tapClose: true, body: `<div class="m-sheet" style="width:${W}px;height:${H}px"><img class="m-img" src="${ui("arena_" + n)}" alt="" style="inset:0;width:100%;height:100%;object-fit:cover"><i class="m-rect" style="inset:0;background:rgba(0,0,0,.62)"></i>
    ${L(t("unlock_arena", n), D_(0, H * 0.04, W, H * 0.1), {size: 40, up: true, cls: "sh"})}${L(t(`name_arena_${n}`), D_(W * 0.06, H * 0.16, W * 0.46, H * 0.08), {size: 34, color: "#ecd300", css: "text-shadow:0 2px 0 #000;"})}
    <img class="m-img dy-rays un-rays" src="${ui("rays")}" alt="" style="${D_(W * 0.02, H * 0.12, W * 0.54, H * 0.86).s}opacity:.5">
    <img class="m-img" src="${ui("arena_" + n)}" alt="" style="${D_(W * 0.08, H * 0.28, W * 0.42, H * 0.52).s}object-fit:cover"><div class="m-box" style="${D_(W * 0.08 - 6, H * 0.28 - 6, W * 0.42 + 12, H * 0.52 + 12).s}">${nn("white_15_border", "#ecd300")}</div>
    <div class="m-box" style="${D_(W * 0.08 - 10, H * 0.28 - 18, 96, 36).s}background:#e0262c">${L(t("remake.new_tag"), D_(0, 0, 96, 36), {size: 26})}</div>
    ${L(t(`story_title_arena_${n}`), D_(W * 0.56, H * 0.18, W * 0.38, H * 0.12), {size: 24, color: "#ffd200", align: "l", up: true, lines: 2})}
    <div class="un-story" style="${D_(W * 0.56, H * 0.32, W * 0.38, H * 0.6).s}">${AA.tb(`story_quest_arena_${n}`)}</div></div>`});
  p.el.addEventListener("click", () => p.close());
  sfx("victory");
  return p;
}

/* ================= the leaderboard's friend battle (screens/leaderboard.gd) =================
 * The friend battle needs another player's hero, which the server holds (AA_FRIEND_FIGHT). Offline, an account's
 * friend code is made from its player id and a hero's code is `<code>-<n>`; a friend's code that names another hero of this
 * account fights it, any other code answers battle_friend_id_wrong, as a code that names no one does on the server. */
const FRIEND_LETTERS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
function friendCode(){
  const text = `${save().player}:0`;
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  let code = "";
  for (let i = 0; i < 8; i++) { h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = (h + 0x9e3779b9) >>> 0; code += FRIEND_LETTERS[(h >>> 7) % FRIEND_LETTERS.length]; }
  return code;
}
const heroCode = id => `${friendCode()}-${String(id).replace(/^h/, "")}`;
const heroOfCode = code => { const pre = friendCode() + "-"; if (!code.startsWith(pre)) return null; return roster().find(h => h.id === "h" + code.slice(pre.length)) || null; };
const lbState = {own: "", friend: ""};
function renderLeaderboard(el, arg){
  if (arg) { lbState.own = arg.own || ""; lbState.friend = arg.friend || ""; }
  if (!lbState.own) { const hh = AA.hero(); lbState.own = hh ? heroCode(hh.id) : ""; }
  const TABS = [["master_league", "master_league", "0.21 24.81 11.2 9.72"], ["heroes_league", "heroes_league", "0.21 39.17 11.2 9.72"], ["battle_with_friends", "battle_with_friends", "0.26 53.52 12.45 9.72"]];
  let h = `<div class="m-box" style="${RP("11.56 0 88.39 100", "SF").s}">${nn("border_20", "rgba(0,0,0,.25)")}<i class="m-rect" style="inset:0;background:rgba(0,0,0,.18)"></i></div>`;
  h += B("back", "bar_transparent", "", RP("-1.8 0 10.2 10.4", "LT"), {html: `<img class="m-img" src="${ui("back_icon")}" alt="" style="${D_(10.2 * 12.8 - 22 - 50 + 1.8 * 12.8, (10.4 * 7.2 - 50) / 2, 50, 50).s}">`, cls: "lb-back"});
  TABS.forEach(([id, key, rect]) => {
    const sel = id === "battle_with_friends", r = RP(rect, "LM");
    h += `<div class="mb lb-tab${sel ? " sel" : " lock"}" data-act="tab" data-id="${id}" style="${r.s}">${nn(sel ? "btn_yellow2" : "btn_pink")}<div class="mb-b" style="padding:0 ${sel ? 46 : 38}px 4px 8px"><span class="mb-l" data-fit="2" style="font-size:${40 * K}px;white-space:normal;text-transform:uppercase;line-height:1.05;max-height:2.2em;text-shadow:-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,1px 1px 0 #000">${esc(t(key))}</span></div>${sel ? "" : `<img class="m-img" src="${ui("lock")}" alt="" style="left:${n1(r.w - 8 - 22)}px;top:6px;width:22px;height:22px">`}</div>`;
  });
  h += L(t("battle_with_friends"), RP("16.4 1.4 45 10.4", "LT"), {size: 60 * K, align: "l", up: true, css: "text-shadow:1px 1px 0 #000;"});
  const field = (id, rect, val) => `<div class="m-box" style="${RP(rect, "CM").s}">${nn("border_15", "rgba(0,0,0,.29)")}<input class="lb-in" data-id="${id}" maxlength="32" placeholder="${esc(t("enter_id_hero"))}" value="${esc(val)}" autocomplete="off" spellcheck="false" style="font-size:${40 * K}px"></div>`;
  const lab = (key, rect) => L(t(key), RP(rect, "CM"), {size: 50 * K, color: "#61baff", align: "l", up: true, css: "text-shadow:2px 2px 0 #000;"});
  h += lab("your_hero_id", "35.89 23.61 20.73 8.15") + B("copy", "btn_green", t("COPY"), RP("61.0 24.4 10.8 6.9", "CM"), {size: 24});
  h += field("own", "35.52 31.76 36.30 11.02", lbState.own) + B("clearOwn", "btn_blue", t("clear"), RP("73.13 31.67 16.15 10.56", "CM"), {size: 40 * K});
  h += lab("friend_hero_id", "35.89 49.44 20.73 8.15") + field("friend", "35.52 57.69 36.30 11.02", lbState.friend) + B("clearFriend", "btn_blue", t("clear"), RP("73.13 57.96 16.15 10.56", "CM"), {size: 40 * K});
  h += B("fight", "btn_yellow", t("fight"), RP("44.01 80.74 20.73 12.69", "CM"), {size: 50 * K});
  el.innerHTML = h;
  fitSoon(el);
}
AA.screen("leaderboard", {
  music: "menu",
  build(el){
    el.classList.add("m-scr");
    const val = id => { const i = $(`[data-id=${id}]`, el); return i ? i.value.trim().toUpperCase() : ""; };
    const keep = () => { lbState.own = val("own"); lbState.friend = val("friend"); };
    bind(el, {
      back: () => { sfx("back"); AA.go("home"); },
      tab: a => { if (a.classList.contains("lock")) AA.notice(t("coming_soon")); else sfx("tap"); },
      copy: () => {
        const code = val("own"); if (!code) { AA.notice(t("enter_id_your_hero")); return; }
        sfx("tap"); try { navigator.clipboard.writeText(code); } catch (e) {}
        AA.notice(t("remake.friend.copied", code));
      },
      clearOwn: () => { sfx("tap"); $("[data-id=own]", el).value = ""; },
      clearFriend: () => { sfx("tap"); $("[data-id=friend]", el).value = ""; },
      fight: () => {
        keep();
        if (!lbState.own) { AA.notice(t("enter_id_your_hero")); return; }
        if (!lbState.friend) { AA.notice(t("enter_id_rival_hero")); return; }
        $("[data-id=own]", el).value = lbState.own; $("[data-id=friend]", el).value = lbState.friend;
        const mine = heroOfCode(lbState.own), theirs = heroOfCode(lbState.friend);
        if (!mine || !theirs || mine.id === theirs.id) { AA.notice(t("battle_friend_id_wrong")); return; }
        sfx("fight");
        const f = E.friendFight(G, mine, theirs, (AA.now() >>> 0) % 4294967296), foe = heroFirst(theirs.base);
        const back = () => AA.go("leaderboard", {own: lbState.own, friend: lbState.friend});
        // The shared result screen has no friend kind (no reward, nothing written): the outcome in a sheet, CONTINUE comes back here.
        const then = () => {
          back();
          const win = f.outcome === "win", draw = f.outcome === "draw";
          framed({w: 560, h: 330, title: draw ? t("remake.solo.draw") : t(win ? "victory" : "defeat"), titleColor: win ? "#7dff6a" : draw ? "#fff" : "#ff6a6a", noX: true, tapClose: false,
            inner: (w, h) => L(`${heroFirst(mine.base)}  VS  ${foe}`, D_(20, 110, w - 40, 60), {face: "body", size: 30}) + B("done", "btn_yellow", t("continue"), D_((w - 213) / 2, 215, 213, 92.7), {size: 30}), acts: {done: () => { AA.closePopups(); sfx("tap"); }}});
        };
        (AA.playFight || ((l, o) => o.then()))(f.log, {kind: "friend", foeName: foe, then, hero: mine.id});
      },
    });
  },
  show(el, arg){ renderLeaderboard(el, arg); },
});

/* ================= the API other modules call ================= */
AA.dots = AA.dots || {};
AA.dots.daily = AA.dots.daily_gift = dailyDot;
AA.dots.dailyQuests = AA.dots.daily_quest = () => AA.views.daily().quests.includes("f");
AA.dots.homeBase = AA.dots.home_base = baseClaimable;
/** An arena quest's reward waiting: in arena `n`, or (no `n`) in the shown current arena. */
AA.dots.quests = n => { const a = AA.views.arena(); return a.claimable.includes(n || a.arena); };
AA.dots.questsAny = () => AA.views.arena().claimable.length > 0;
AA.dots.baseUpgrade = baseUpgradable;
AA.modes = {
  campaign: arg => AA.go("campaign", arg),
  stage: stagePopup,
  bossTeam: () => AA.go("bossTeam", {team: "boss"}),
  bossHunt: () => AA.go("bossHunt", {team: "boss"}),
  homeBase: () => AA.go("homeBase"),
  homeBaseUpgrade: baseUpgradePopup,
  raidTeam: () => AA.go("raidTeam"),
  raidTarget: () => AA.go("raidTarget"),
  buyTicket: buyTicketPopup,
  daily: () => AA.go("daily"),
  dailyQuests: dailyQuestsPopup,
  quests: arena => AA.go("quests", arena ? {arena} : undefined),
  leaderboard: () => AA.go("leaderboard"),
  settings: settingsPopup,
  arenaInfo: arenaInfoPopup,
  streakInfo: streakInfoPopup,
  unlock: unlockPopup,
  chosenName, friendCode, heroCode,
};
})();
