/* Auto Arena web: the shared core every screen module uses (window.AA).
 * Rules: window.AAE (the repo's sim and progression core, bundled; AAE.act is the local server, web-dominus/engine/local.ts).
 * Data and words: window.AAD (web-dominus/build.py): the Godot shell's own JSON (client-godot/assets/shell/*.json, Vietnamese)
 * and its texts table (texts.csv, key -> Vietnamese). Every visible string goes through AA.t(key); the only hand-written
 * Vietnamese is the FTUE guide's lines (arena.js GUIDE), which Godot has none of.
 * Modules (arena.js, heroes.js, shop.js, modes.js) register screens with AA.screen() and popups with AA.popup(). */
"use strict";
(() => {
const E = window.AAE, G = E.game, D = window.AAD;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const AA = window.AA = {E, G, D, $, $$};

/* ---------------- words ---------------- */
const missing = new Set();
/** The shell text `key` (texts.csv), "{0}" "{1}"… filled from `args`. A key the table lacks is returned as is and logged. */
function t(key, ...args){
  let s = D.t[key];
  if (s === undefined) { if (!missing.has(key)) { missing.add(key); console.warn("text key missing:", key); } s = key; }
  return args.length ? s.replace(/\{(\d)\}/g, (m, i) => args[+i] !== undefined ? args[+i] : m) : s;
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
/** BBCode of the shell's texts ([color=#x], [b], [i], [font_size]) as HTML; everything else escaped. */
function bb(s){
  return esc(s).replace(/\[color=([#\w]+)\]/g, '<span style="color:$1">').replace(/\[\/color\]/g, "</span>")
    .replace(/\[b\]/g, "<b>").replace(/\[\/b\]/g, "</b>").replace(/\[i\]/g, "<i>").replace(/\[\/i\]/g, "</i>")
    .replace(/\[font_size=\d+\][^\[]*\[\/font_size\]/g, "").replace(/\[\/?[a-z_]+(=[^\]]*)?\]/g, "").replace(/\n/g, "<br>");
}
const tb = (key, ...args) => bb(t(key, ...args));
const fmt = n => Math.round(n).toLocaleString("vi-VN");
const ui = n => `a/ui/${n}.webp`;
const img = (n, cls = "", alt = "") => `<img class="${cls}" src="${ui(n)}" alt="${esc(alt)}" draggable="false">`;
Object.assign(AA, {t, tb, bb, esc, fmt, ui, img, missing});

/* ---------------- hero data (ShellHeroes, client-godot/shell/heroes.gd) ---------------- */
const H = D.heroes;
const RARITIES = H.rarities.map(r => r.id);
const rarity = id => H.rarities.find(r => r.id === id) || {};
const colour = id => rarity(id).colour || "#fff";
const base = id => H.bases[id] || {id, name: id};
const heroName = b => base(b).name || b;
// a full key ("companion:boar"), or a bare id ("boar") looked up across the kinds
const nameOf = key => H.names[key] || (String(key).includes(":") ? null : ["companion", "skill", "weapon"].map(k => H.names[k + ":" + key]).find(Boolean)) || {};
const keyOf = c => `${c.kind}:${c.id}`;
const faceName = face => t(face + "_name");
const entryName = key => faceName(nameOf(key).face || key.split(":")[1]);
const entryIcon = key => nameOf(key).icon || "skill_stat";
const flavour = face => H.flavours[face] || "";
/** A name's effect lines at `level` (BBCode lines); with `next`, the next level's numbers in brackets. */
function lines(key, level, next){
  const n = nameOf(key);
  if (next && n.up && level >= 1 && level <= n.up.length) return n.up[level - 1];
  const all = n.lines || [];
  return all.length ? all[Math.max(1, Math.min(level, all.length)) - 1] : [];
}
const isSig = (h, e) => e.kind === "skill" && e.id === base(h.base).signature;
const kitOf = h => h.kit.filter(e => !isSig(h, e));
const sigOf = h => h.kit.find(e => isSig(h, e)) || null;
/** The level and stars a card on `key` gives `h` (heroes.gd card_level). */
function cardLevel(h, key){
  const e = h.kit.find(x => keyOf(x) === key);
  if (!e) return {level: 1, stars: 1, owned: false};
  const stars = Math.min(e.stars + 1, H.anchors.length);
  return {level: Math.min(Math.max(e.level + 1, H.anchors[stars - 1]), H.maxLevel), stars, owned: true};
}
/** The roster's order (heroes.gd sort_roster): level, rarity (highest first), base. */
const sortRoster = hs => [...hs].sort((a, b) => b.level - a.level || RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || (a.base < b.base ? -1 : 1));
const ATTRS = [["hp", "stat_hp", "HP"], ["str", "stat_damage", "STR"], ["agi", "stat_evasion", "AGI"], ["spd", "stat_speed", "SPD"]];
const pct = bp => { const v = Math.round(bp / 10) / 10; return (Number.isInteger(v) ? v : v.toFixed(1)) + "%"; };
const rate = bp => (bp / 100).toFixed(2).replace(/\.?0+$/, "") + "%";
/** The level-up offer's odds line (heroes.gd offer_odds). */
function offerOdds(odds){
  if (!odds || !odds.training || !odds.cards || odds.cards.length !== 2) return "";
  const w = H.odds, kinds = w.kinds, cards = odds.cards;
  const list = r => Object.keys(kinds).map(k => `${kinds[k]} ${rate(r[k] || 0)}`).join(", ");
  const same = Object.keys(kinds).every(k => (cards[0][k] || 0) === (cards[1][k] || 0));
  const parts = same ? w.both.replace("{0}", list(cards[0])) : [w.cards[0].replace("{0}", list(cards[0])), w.cards[1].replace("{0}", list(cards[1]))].join("; ");
  const tr = Math.max(0, ...Object.values(odds.training));
  return w.line.replace("{0}", w.training.replace("{0}", rate(tr))).replace("{1}", parts).replace("{2}", w.name);
}
/** A hero's idle loop (select.gd and the roster's model: the model idling, facing the camera; build.py idles), its
 * feet at the box's origin, scaled by `k` (atlas px to stage px; 1 = as rendered); null when the base has none. Each
 * loop starts at a random point, so heroes side by side idle out of step. */
function idleLoop(id, k){
  const I = D.idle && D.idle[id]; if (!I) return null;
  const delay = -(Math.random() * I.dur).toFixed(2);
  return `<div class="idle" style="position:absolute;left:${(-I.ax * k).toFixed(1)}px;top:${(-I.ay * k).toFixed(1)}px;width:${(I.fw * k).toFixed(1)}px;height:${(I.fh * k).toFixed(1)}px;
    background:url(a/idle/${id}.webp) 0 0/${(I.fw * I.n * k).toFixed(1)}px 100% no-repeat;--end:${(-I.fw * I.n * k).toFixed(1)}px;animation:aaIdle ${I.dur}s steps(${I.n}) ${delay}s infinite"></div>`;
}
AA.idleLoop = idleLoop;
Object.assign(AA, {H, RARITIES, rarity, colour, base, heroName, nameOf, keyOf, faceName, entryName, entryIcon, flavour, lines, isSig, kitOf, sigOf, cardLevel, sortRoster, ATTRS, pct, rate, offerOdds});

/* ---------------- profile and the local server ---------------- */
const KEY = "aa-dominus-v1", SAVE_V = 1;
AA.P = null;
const now = () => Date.now() + (AA.P && AA.P.shift || 0);
const today = () => E.dayOf(G, now());
function persist(){
  try { localStorage.setItem(KEY, JSON.stringify(AA.P)); } catch (e) { notice(t("error_battle")); }
}
function loadProfile(){
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { raw = null; }
  if (!raw || raw.v !== SAVE_V || !raw.store || raw.store.v !== E.STORE_VERSION) return null;
  try { E.parseSave(G, JSON.parse(JSON.stringify({...raw.store.save, homeBase: null}))); } catch (e) { console.warn("save unreadable", e); return null; }
  return raw;
}
const save = () => AA.P.store.save;
const wallet = c => AA.P.store.wallet[c] || 0;
const heroById = id => save().heroes.find(h => h.id === id);
function hero(){ const hs = save().heroes; return hs.find(h => h.id === AA.P.active) || hs[0]; }
/** The refusal kinds' texts (the Godot screens' REFUSALS maps, by the core's refusal kind). */
const REFUSE = {
  notEnoughGems: "not_enough_gem", notEnoughGold: "not_enough_gold", rerollLimit: "LIMITED", noAdRerolls: "max_reroll_by_ads",
  fullSlots: "max_slot_fusion_to_get_more_slot", adNotDone: "view_ads_failed", maxLevel: "max_level_item", notEnoughStars: "not_enough_star",
  uniqueEntry: "unique_skill_not_upgrade", finalRarity: "mythical_fusion", badMaterial: "can_not_use_hero_fusion", fusionCount: "initiate_ascension",
  questOpen: "NOT_QUALIFY", questClaimed: "REWARD_ALREADY_CLAIMED", dailyOpen: "NOT_QUALIFY", noDailyQuest: "NOT_QUALIFY", dailyClaimed: "REWARD_ALREADY_CLAIMED",
  loginClosed: "NOT_QUALIFY", campaignDone: "remake.campaign.done", emptyTeam: "BATTLE_TEAM_NOT_SET", noHero: "CHARACTER_DOES_NOT_EXIST",
  targetShielded: "SHIELD_ACTIVATED", targetGone: "remake.raid.target_gone", homeBaseMaxLevel: "max_level_home_base", notEnoughRaidStars: "not_enough_star",
  nothingInStock: "nothing_in_stock", noPass: "buy_advancement_before_claim", questsUnfinished: "tip_advancement_quest", advancementClaimed: "REWARD_ALREADY_CLAIMED",
  storeHeld: "already_purchased", dealBought: "already_purchased", dealsBought: "already_purchased", noFragments: "not_enough_fragment", rosterFull: "remake.store.room",
  noOffer: "NOT_QUALIFY", noBoxOffer: "purchase_failed", noPackage: "purchase_failed", nothingToReset: "NOT_QUALIFY",
};
const SHORT = {GEM: "not_enough_gem", GOLD: "not_enough_gold", SKILL_TOKEN: "not_enough_token_skill", WEAPON_TOKEN: "not_enough_token_weapon", PET_TOKEN: "not_enough_token_pet",
  RAID_TICKET: "NOT_ENOUGH_TICKET", COMMON_FRAG: "not_enough_fragment", RARE_FRAG: "not_enough_fragment", ELITE_FRAG: "not_enough_fragment"};
function refusalText(r, extra){
  if (extra && extra[r.kind]) return t(extra[r.kind]);
  if (r.kind === "short") return t(SHORT[r.code] || "not_enough_gold");
  return t(REFUSE[r.kind] || "error_battle");
}
const onAct = [];
/** Runs `ask` through the engine: on success stores and persists the store, refreshes pills and dots, and pays the
 * master level popup; a refusal shows its notice (unless `o.quiet`). Returns the engine's result. */
function act(ask, o = {}){
  const r = E.act(G, AA.P.store, ask, now());
  if (!r.ok) { if (!o.quiet) notice(refusalText(r.refusal, o.refusals)); return r; }
  AA.P.store = r.store; persist(); pills();
  onAct.forEach(f => f(r, ask));
  return r;
}
Object.assign(AA, {KEY, SAVE_V, now, today, persist, loadProfile, save, wallet, heroById, hero, act, refusalText, onAct});

/* views (src/server/view.ts, home.ts) */
const views = {
  hero: h => E.heroView(G, h, true),
  arena: () => E.arenaView(G, save().arena, save().heroes.length, save().streakClaims, today()),
  daily: () => E.dailyView(G, E.rollDay(save().daily, today()), true),
  boss: () => E.bossView(G, save().boss, E.rollDay(save().daily, today()), true),
  store: () => E.storeView(G, save().store, save().ads, save().arena, today()),
  shop: () => E.shopView(G, save().shop),
  home: () => E.homeOf(G.progression.master.xp, AA.P.store.masterXp, save().arena.arena),
  base: () => save().homeBase ? E.homeBaseView(G, save().homeBase, now()) : null,
};
AA.views = views;
/** Legacy's IsNotiLevelUp on the view: below the cap, XP covering the next claim and gold its price. */
const claimable = h => { const v = E.nextClaim(G, h.rarity, h.level); return !!v && h.xp >= v.xp && wallet("GOLD") >= v.gold; };
AA.claimable = claimable;

/* ---------------- stage, screens, popups ---------------- */
function fit(){
  const W = innerWidth, Hh = innerHeight, s = Math.min(W / 1560, Hh / 720), st = $("#stage");
  st.style.transform = `scale(${s})`; st.style.left = (W - 1560 * s) / 2 + "px"; st.style.top = (Hh - 720 * s) / 2 + "px";
  AA.scale = s;
}
addEventListener("resize", fit); fit();
const SCR = {};
AA.cur = "load"; AA.arg = null;
/** Registers a screen: `def` {show(el, arg), hide(el)?, music: "menu"|"battle"|null (default "menu"), build(el)?}. The
 * section is made on first use when the page has none. */
function screen(id, def){ SCR[id] = def; }
function section(id){
  let el = $("#s-" + id);
  if (!el) { el = document.createElement("section"); el.className = "scr aa"; el.id = "s-" + id; $("#stage").insertBefore(el, $("#toast")); }
  if (!el._built && SCR[id] && SCR[id].build) { SCR[id].build(el); }
  el._built = true;
  return el;
}
const beforeGo = [];
function go(id, arg){
  const prev = AA.cur;
  beforeGo.forEach(f => f(id, prev));
  closePopups();
  if (SCR[prev] && SCR[prev].hide) SCR[prev].hide(section(prev));
  $$(".scr.on").forEach(e => e.classList.remove("on"));
  AA.cur = id; AA.arg = arg;
  const el = section(id);
  el.classList.add("on");
  const def = SCR[id] || {};
  music(def.music === undefined ? "menu" : def.music);
  if (def.show) def.show(el, arg);
  afterGo.forEach(f => f(id, arg, prev));
}
const afterGo = [];
document.addEventListener("click", e => {
  const g = e.target.closest("[data-go]"); if (g) { sfx(g.dataset.sfx || "tap"); go(g.dataset.go, g.dataset.arg ? JSON.parse(g.dataset.arg) : undefined); }
});
Object.assign(AA, {screen, section, go, beforeGo, afterGo, SCR});

/** A sheet popup (the shell's frame: dark sheet, title bar, red X): {title, body (HTML), cls, w, h, onClose, noX, tapClose}.
 * Returns {el, body, close}. */
function popup(o){
  const m = document.createElement("div");
  m.className = "pop-m on " + (o.cls || "");
  m.innerHTML = `<div class="sheet" style="${o.w ? `width:${o.w}px;` : ""}${o.h ? `height:${o.h}px;` : ""}">${o.title !== undefined ? `<div class="sh-t">${esc(o.title)}</div>` : ""}
    ${o.noX ? "" : `<div class="sh-x" ></div>`}<div class="sh-b">${o.body || ""}</div></div>`;
  $("#stage").insertBefore(m, $("#toast"));
  let closed = false;
  const close = (quiet) => { if (closed) return; closed = true; m.remove(); if (!quiet) sfx("close"); if (o.onClose) o.onClose(); };
  const x = $(".sh-x", m); if (x) x.onclick = () => close();
  m.addEventListener("click", e => { if (e.target === m && (o.tapClose || o.tapClose === undefined && !o.noX)) close(); });
  return {el: m, body: $(".sh-b", m), close};
}
function closePopups(){ $$(".pop-m").forEach(m => m.remove()); $$(".modal.on").forEach(m => m.classList.remove("on")); }
/** The shell's notice strip (a black band, the `warning` sound). */
function notice(text, ms = 2200){
  const el = $("#toast");
  el.innerHTML = bb(text); el.classList.add("on"); sfx("warning");
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("on"), ms);
}
/** Yes/no sheet (popups/confirm.gd): title key `confirm`, the text, Cancel and OK. */
function confirmBox(text, yes, o = {}){
  const p = popup({title: o.title || t("confirm"), w: 760, body: `<p class="cf-t">${bb(text)}</p><div class="row">
    <div class="btn red sm" data-a="no">${esc(t("cancel"))}</div><div class="btn green sm" data-a="yes">${esc(o.ok || t("ok"))}</div></div>`});
  $("[data-a=no]", p.el).onclick = () => p.close();
  $("[data-a=yes]", p.el).onclick = () => { p.close(true); sfx("tap"); yes(); };
  return p;
}
Object.assign(AA, {popup, closePopups, notice, confirmBox});

/* ---------------- components ---------------- */
/** The wallet pills: `codes` among GOLD, GEM, RAID_TICKET, SKILL_TOKEN, WEAPON_TOKEN, PET_TOKEN. They update after every act. */
const PILL = {GOLD: "gold", GEM: "gem", RAID_TICKET: "raid_ticket", SKILL_TOKEN: "token_skill", WEAPON_TOKEN: "token_weapon", PET_TOKEN: "token_pet"};
const pillsHtml = (codes = ["GOLD", "GEM"]) => `<div class="cur">${codes.map(c => `<div class="pill" data-pill="${c}">${fmt(AA.P ? wallet(c) : 0)}<img src="${ui(PILL[c])}" alt=""></div>`).join("")}</div>`;
function pills(){
  if (!AA.P || !AA.P.store) return;
  $$("[data-pill]").forEach(p => { const v = fmt(wallet(p.dataset.pill)); if (p.firstChild.textContent !== v) { p.firstChild.textContent = v; p.classList.add("bump"); setTimeout(() => p.classList.remove("bump"), 220); } });
}
/** A screen's top bar (hero_screen.gd): the back tab, the title, the pills. `back` is a screen id or a function. */
function topbar(el, title, o = {}){
  const bar = document.createElement("div");
  bar.className = "tbar";
  bar.innerHTML = `<div class="back"></div><div class="ttl">${esc(title)}</div>${pillsHtml(o.pills || ["GOLD", "GEM"])}`;
  el.prepend(bar);
  $(".back", bar).onclick = () => { sfx("back"); const b = o.back || "home"; typeof b === "function" ? b() : go(b); };
  return bar;
}
const dot = (on, cls = "") => on ? `<span class="rdot ${cls}"></span>` : "";
const stars = (on, n = 3) => `<span class="stars3">${Array.from({length: n}, (_, i) => `<img class="${i < on ? "f" : ""}" src="${ui("star")}" alt="">`).join("")}</span>`;
/** A roster card (hero_screen.gd hero_card): rarity frame, portrait, level, XP bar; `o.dot`, `o.tick`, `o.lock`, `o.on`. */
function heroCard(h, o = {}){
  const nx = E.nextClaim(G, h.rarity, h.level), xp = nx ? Math.min(1, h.xp / Math.max(1, nx.xp)) : 1;
  return `<div class="hc${o.on ? " on" : ""}${o.lock ? " lk" : ""}${o.cls ? " " + o.cls : ""}" data-id="${h.id}">
    <img class="fr" src="${ui("rank_" + h.rarity)}" alt=""><img class="po" src="${ui("avatar_" + h.base)}" alt="">
    <span class="lv">Lv.${h.level}</span><span class="xb"><img src="${ui(o.ready ? "level_up_arrow" : "heroexp")}" alt=""><i><b style="width:${100 * xp}%"></b></i></span>
    ${o.tick ? `<img class="tk" src="${ui("tick")}" alt="">` : ""}${o.lock ? `<img class="lkk" src="${ui("lock")}" alt="">` : ""}${dot(o.dot)}</div>`;
}
/** A reward card (shop.gd card): a hero, a wallet code or an overflow; `heroic.json cards[code]` gives the icon and back. */
function rewardCard(c, o = {}){
  const C = D.heroic.cards || {};
  if (c.kind === "hero") return `<div class="rc hero" style="--rc:${colour(c.rarity)}"><img class="fr" src="${ui("rank_" + c.rarity)}" alt=""><img class="po" src="${ui("avatar_" + c.base)}" alt="">
    <img class="md" src="${ui("medal_" + c.rarity)}" alt=""><span class="nm">${esc(heroName(c.base))}</span>${o.tag ? `<span class="tg">${esc(o.tag)}</span>` : ""}</div>`;
  const k = C[c.code] || {};
  return `<div class="rc"><img class="bk" src="${ui(k.back || "inv_common")}" alt=""><img class="ic" src="${ui(k.icon || "gem")}" alt="">
    <span class="am">X${fmt(c.amount)}</span>${c.kind === "overflow" ? `<span class="ov">${esc(t("remake.shop.overflow"))}</span>` : ""}${o.tag ? `<span class="tg">${esc(o.tag)}</span>` : ""}</div>`;
}
/** The rewards popup (popups/rewards_popup.gd): the cards fading in, `get_exp`, tap to continue, then `then`. A hero
 * among the cards goes to the reveal (shop.js) when it is loaded. */
function rewards(cards, then, o = {}){
  if (!o.noReveal && cards.some(c => c.kind === "hero") && SCR.reveal) { go("reveal", {cards, then: then || (() => go(AA.cur === "reveal" ? "home" : AA.cur)), source: o.source || "rewards"}); return; }
  const p = popup({cls: "rewards", noX: true, tapClose: false, body: `<div class="rw-h">${esc(t("you_got"))}</div><div class="rw-g">${cards.map((c, i) => `<div class="rw-c" style="animation-delay:${0.1 + 0.15 * i}s">${rewardCard(c)}</div>`).join("")}</div>
    <div class="rw-tap">${esc(t("tap_to_continue"))}</div>`});
  sfx("get_exp");
  const ready = performance.now() + 500 + 150 * cards.length;
  p.el.addEventListener("click", () => { if (performance.now() < ready) return; p.close(true); sfx("tap"); if (then) then(); });
  return p;
}
Object.assign(AA, {pillsHtml, pills, topbar, dot, stars, heroCard, rewardCard, rewards});

/* ---------------- sound (audio.js, window.AAS) ---------------- */
function sfx(cue){ if (window.AAS) try { AAS.ui(cue); } catch (e) {} }
function music(mode){ if (window.AAS) try { AAS.music(mode); } catch (e) {} }
const unlock = () => { if (window.AAS) try { AAS.unlock(); } catch (e) {} };
addEventListener("pointerdown", unlock, {capture: true});
addEventListener("keydown", unlock, {capture: true});
Object.assign(AA, {sfx, music});

/* ---------------- fake rewarded ad (ads.gd: adStart, a 5 s fake ad, the ticket done, then the action) ---------------- */
function fakeAd(placement, then){
  const r = act({kind: "adStart", placement}, {quiet: true});
  if (!r.ok) { notice(t("view_ads_failed")); return; }
  const p = popup({title: t("ads"), w: 640, noX: true, tapClose: false, body: `<div class="ad-box">${esc(t("remake.ad.fake"))}<div class="ad-bar"><i></i></div></div>`});
  setTimeout(() => { p.close(true); then(); }, 1200);
}
AA.fakeAd = fakeAd;

/* ---------------- boot ---------------- */
AA.boot = () => {
  AA.P = loadProfile();
  if (AA.P && AA.P.settings && window.AAS) { AAS.setMusic(AA.P.settings.music !== false); AAS.setSfx(AA.P.settings.sfx !== false); }
  window.__aa = Object.assign(window.__aa || {}, {
    cur: () => AA.cur, profile: () => AA.P, go, hero: () => hero(), wallet: () => AA.P && AA.P.store.wallet, missing: () => [...missing],
    shiftDays: n => { AA.P.shift = (AA.P.shift || 0) + n * 86400000; persist(); },
  });
  go("load");
};
})();
