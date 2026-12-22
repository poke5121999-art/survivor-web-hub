/* Auto Arena web, the loop screens: home, fsel (fight select), rivals, result.
 * Mirrors client-godot/shell/screens/{home,fight_select,rivals,result}.gd. Every rect is Godot's percent rect
 * ("x y w h" of the 1280x720 design); the stage is 1560 wide, so the design sits 140 px in from each side. */
"use strict";
(() => {
const AA = window.AA, E = AA.E, G = AA.G, D = AA.D;
const {t, esc, fmt, ui, $, $$} = AA;
const SH = D.shell;

/* ---------------- layout helpers ---------------- */
/** Godot's ShellKit.place on the 1560x720 stage: anchor "F" in x stretches to the full width. */
function R(rect, a = "L"){
  const p = rect.split(" ").map(Number), full = a[0] === "F";
  return `left:${(full ? p[0] * 12.8 : p[0] * 12.8 + 140).toFixed(1)}px;top:${(p[1] * 7.2).toFixed(1)}px;width:${(p[2] * 12.8 + (full ? 280 : 0)).toFixed(1)}px;height:${(p[3] * 7.2).toFixed(1)}px`;
}
const rectPx = rect => { const p = rect.split(" ").map(Number); return {x: p[0] * 12.8 + 140, y: p[1] * 7.2, w: p[2] * 12.8, h: p[3] * 7.2}; };
const px = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
const img = (n, cls = "", st = "") => `<img class="${cls}" src="${ui(n)}" alt="" draggable="false" style="${st}">`;
const num = n => fmt(Math.round(n));

/* the 9-slice sprites (ui.json `nine`: left top right bottom of the file, drawn at 2/3) */
const NINE = {b15: ["border_15", 16, 23, 24, 18], b20: ["border_20", 23, 29, 25, 24], b20p: ["border_20_part", 23, 22, 23, 3], b20p2: ["border_20_part2", 23, 5, 23, 21],
  b25: ["border_25", 25, 29, 28, 24], wst: ["ws_track", 5, 5, 5, 7], sel: ["sel_cyan", 12, 13, 16, 13]};
(() => {
  const css = Object.keys(NINE).map(k => {
    const [f, l, tp, r, b] = NINE[k], w = v => (v * 2 / 3).toFixed(2) + "px";
    return `.n-${k}::before{border-image:url(a/ui/${f}.webp) ${tp} ${r} ${b} ${l} fill / ${w(tp)} ${w(r)} ${w(b)} ${w(l)} stretch}`;
  }).join("\n");
  const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s);
})();
/** A 9-slice box; `a` is the black tint's alpha (null: the sprite as it is). */
const nn = (k, st, inner = "", a = null, cls = "") =>
  `<div class="lp-n n-${k} ${cls}" style="${st};${a === null ? "" : `--ta:${a};--tf:brightness(0)`}">${inner}</div>`;

const dotHtml = (x, y) => `<span class="rdot lp-dot" style="left:${x}px;top:${y}px"></span>`;
const sfx = c => AA.sfx(c);
const soon = () => AA.notice(t("coming_soon"));
const goScr = (id, arg) => { if (AA.SCR[id]) AA.go(id, arg); else soon(); };

/* ---------------- FTUE tutorial fight (owner decision A, 2026-12-21) ----------------
 * Legacy rigged its tutorial fights: the rival was "stripped of its kit" (docs/port/loop-screens.md 4.2). Here only the
 * first guided solo fight does that, and inside the shell: the engine is untouched and every fight after it is the
 * engine's own draw. Its four cards become Lv.1 rivals of the hero's rarity: stripped (no kit) or the engine's weak bot
 * (its signature only), whichever the starter beats in the real fight the engine then runs, and always shown below the
 * starter's power (a card never says the rival is stronger; a stripped hero's power can be below 0, off the fit's
 * ground, so those stay out). A fight's seed is the store's random state alone (engine/local.ts), so a dry run of
 * E.act on the same store is the fight the player will watch. A fresh guest's seed is picked so that every card has
 * such a rival (tutorial.seedOk); if the store ever has none for a card, the engine's own rival stays. */
const tutorial = (() => {
  const pending = () => AA.P && ["home", "fsel", "rivals", "fight"].includes(AA.P.ftue);
  const won = (store, hero, slot) => {
    const r = E.act(G, store, {kind: "fight", hero, rival: slot}, 0);
    const f = r.ok && r.events.find(e => e.kind === "fought");
    return !!f && f.outcome === "win";
  };
  const withRival = (store, hi, slot, rv) => ({...store, save: {...store.save, heroes: store.save.heroes.map((h, j) => j !== hi ? h : {...h, rivals: h.rivals.map((x, k) => k === slot ? rv : x)})}});
  /** The store with each card of `heroId` turned into a stripped Lv.1 rival the hero beats (a card with none keeps its rival). */
  function rivals(store, heroId){
    const hi = store.save.heroes.findIndex(h => h.id === heroId), hero = store.save.heroes[hi];
    if (!hero || !hero.rivals.length) return {store, found: 0, of: 0};
    // stripped bases and weak bots (signature only), above 0 and below the starter's power, the lowest first: the card
    // shows the engine's own power for its rival
    const mine = E.powerOf(G, hero), pool = [];
    for (const base of G.progression.heroes.keys()) {
      const snap = {base, rarity: hero.rarity, level: 1, training: {...hero.training}, kit: []};
      pool.push({base, power: E.powerOf(G, E.snapshotFighter(snap)), make: r0 => ({kind: "player", hero: snap, name: rivalName(r0), flag: null})});
      const recipe = {base, rarity: hero.rarity, level: 1, seed: 0};
      pool.push({base, power: E.powerOf(G, E.weakHero(G, recipe)), make: r0 => ({kind: "bot", recipe: {...recipe, seed: r0.recipe ? r0.recipe.seed : 0}, weak: true, name: r0.name})});
    }
    const fit = pool.filter(x => x.power > 0 && x.power < mine).sort((a, b) => a.power - b.power);
    // four different faces where the pool allows (rev m: four copies of one base read as a placeholder); a base already
    // on a card is tried only after every other
    let out = store, found = 0;
    const used = new Set();
    hero.rivals.forEach((r0, slot) => {
      const order = [...fit.filter(x => !used.has(x.base)), ...fit.filter(x => used.has(x.base))];
      for (const {make, power, base} of order) {
        const rv = {...make(r0), trophies: r0.trophies, power, elo: E.eloOf(G, power, r0.trophies, 0), rate: r0.rate, tutorial: true};
        const next = withRival(out, hi, slot, rv);
        if (won(next, heroId, slot)) { out = next; found++; used.add(base); return; }
      }
    });
    return {store: out, found, of: hero.rivals.length};
  }
  /** A fresh guest's store whose guided first fight has a stripped rival the starter beats on every card. */
  function seedOk(store){
    const h = store.save.heroes[0], r = E.act(G, store, {kind: "rivals", hero: h.id}, 0);
    if (!r.ok) return false;
    const t = rivals(r.store, h.id);
    return t.of > 0 && t.found === t.of;
  }
  /** After the guided first draw (or a reroll of it): the cards as tutorial rivals. */
  function apply(heroId){
    if (!pending()) return;
    const t = rivals(AA.P.store, heroId);
    if (t.found) { AA.P.store = t.store; AA.persist(); }
  }
  return {pending, rivals, seedOk, apply};
})();
AA.tutorial = tutorial;

/* ---------------- names, data ---------------- */
function rivalName(c){
  const n = c.name;
  if (typeof n === "string") return n;
  const names = SH.names || {};
  if (Array.isArray(n) && n.length === 2 && names.adjectives && names.nouns) return `${names.adjectives[n[0] % names.adjectives.length]} ${names.nouns[n[1] % names.nouns.length]}`;
  return "?";
}
const flagOf = c => (c.flag === null || c.flag === undefined) ? "" : (D && true ? "flag_" + c.flag : "");
const heroes = () => AA.save().heroes;
const hv = h => AA.views.hero(h);
const GLOWS = ["epic", "legendary", "mythical"];
const heroOf = id => AA.heroById(id);
/** A hero standing: the idle sprite of the arena atlas, feet at the foot of the box. */
function model(base, w, h){
  const S = D.sprites && D.sprites[base];
  const I = D.idle && D.idle[base];
  if (I) return `<div class="lp-spr" style="left:50%;top:${h * 0.93}px">${AA.idleLoop(base, Math.min(1.1, h * 0.88 / I.fh, w / I.fw))}</div>`;
  if (!S) return img("bust_" + base, "lp-bust");
  const [x, fw, fh, ax, ay] = S.idle, k = Math.min(h * 0.9 / fh, w / fw);
  return `<div class="lp-spr" style="left:50%;top:${h * 0.93}px"><div style="left:${-ax * k}px;top:${-ay * k}px;width:${fw * k}px;height:${fh * k}px;background:url(a/sp/${base}.webp) ${-x * k}px 0/${S.w * k}px ${S.h * k}px no-repeat"></div></div>`;
}
function secondsToReset(){
  const hour = SH.resetHourUtc === undefined ? 4 : SH.resetHourUtc, now = Math.floor(AA.now() / 1000);
  return (((hour * 3600 - now) % 86400) + 86400) % 86400;
}
const clock = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(v => String(v).padStart(2, "0")).join(":");
function stars(on, size, gap = 0){
  const n = 3;
  return `<div class="lp-st" style="width:${size * n + gap * (n - 1)}px;height:${size}px">${Array.from({length: n}, (_, i) => img("star", "", `left:${i * (size + gap)}px;width:${size}px;height:${size}px;opacity:${i < on ? 1 : 0.28}`)).join("")}</div>`;
}
const cleared = () => (AA.save().campaign || {}).cleared || 0;

/* ---------------- red dots: AA.dots.<name>() when another module gives one, else the same rule from the engine's views ---------------- */
const dots = {
  heroes: () => heroes().some(h => AA.claimable(h)),
  fusion: () => {
    const hs = heroes(), c = {};
    hs.forEach(h => { for (const k of [h.rarity, h.rarity + "|" + h.base]) c[k] = (c[k] || 0) + 1; });
    return hs.some(h => { const r = AA.rarity(h.rarity).fusion; if (!r) return false; const k = r.same === "base" ? h.rarity + "|" + h.base : h.rarity; return c[k] - 1 >= r.count - 1; });
  },
  daily_gift: () => { const d = AA.views.daily(); return d.login.open || (d.spin.gems === 0 && !d.spin.ad); },
  daily_quest: () => AA.views.daily().quests.includes("f"),
  home_base: () => {
    const b = AA.views.base(); if (!b) return false;
    const def = (AA.save().teams && AA.save().teams.defence || []).some(x => x);
    return Object.keys(b.heaps).some(k => (k !== "xp" || def) && b.heaps[k].held >= 1);
  },
};
const dot = name => { try { const f = AA.dots && AA.dots[name]; return !!(f ? f() : dots[name]()); } catch (e) { return false; } };
AA.loop = {rivalName, model, dots, nine: nn, R};

/* =================================================================== HOME */
const LEFT = [["daily_gift", "daily"], ["store", "store"], ["heroic", "heroic"], ["leaderboard", "leaderboard"], ["first_purchase_gift", "firstGift"]];
const RIGHT = [["daily_quest", null], ["library", "library"], ["fusion", "fusion"], ["mail", null]];
const BOTTOM = [["heroes", "3.4 85 8.0 14.5", "heroes"], ["inventory", "15.0 85 8.0 14.5", "inventory"], ["home_base", "71.4 85 10.8 14.5", "homeBase"], ["raid_mode", "84.9 85 10.8 14.5", "raidTeam"]];
const IDS = {daily_gift: "ibDaily", daily_quest: "ibQuest", heroes: "ibHeroes"};
const H = {carousel: 0, view: null, arenas: SH.arenas, timer: 0};

function column(spec, rect, cls){
  const r = rectPx(rect), items = spec.filter(i => !(i[0] === "first_purchase_gift" && AA.views.store().first));
  const total = items.length * 84.2 + (items.length - 1) * 10, y0 = (r.h - total) / 2;
  return nn("b20", `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`, items.map((it, i) => {
    const key = it[0], locked = key === "mail";
    return `<div class="lp-hb ${locked ? "lk" : ""}" data-k="${key}" ${IDS[key] ? `id="${IDS[key]}"` : ""} style="${px((r.w - 102.4) / 2, y0 + i * 94.2, 102.4, 84.2)}">
      ${img("ic_" + key, "ic")}<span class="lb">${esc(t(key))}</span>${locked ? img("lock", "lm", "left:68.4px;top:2px;width:22px;height:22px") : ""}
      ${dots[key] || (AA.dots && AA.dots[key]) ? `<span class="rdot lp-dot" data-dot="${key}" style="left:76.4px;top:-2px;display:none"></span>` : ""}</div>`;
  }).join(""), 0.25, "lp-col " + cls);
}

function card(key, rect, boss){
  const r = rectPx(rect), view = true;
  const art = boss
    ? `${img("boss_bg", "lp-cov")}<div class="lp-mask" style="left:0;width:44%;-webkit-mask-image:url(${ui("mask1")});mask-image:url(${ui("mask1")})">${img("arena_4", "lp-cov")}</div>
       <div class="lp-mask" style="left:56%;width:44%;-webkit-mask-image:url(${ui("mask2")});mask-image:url(${ui("mask2")})">${img("arena_5", "lp-cov")}</div>`
    : img("campaign", "lp-cov");
  return `<div class="lp-card lp-pop" data-card="${key}" style="${px(r.x, r.y, r.w, r.h)}">${nn("b25", "inset:0", "", 0.25)}
    <div class="lp-cin">${nn("b25", "inset:0", "", 1, "lp-fill")}<div class="lp-art">${art}</div>
      <div class="lp-ct" style="right:${16 + (boss ? 96 : 76)}px">${esc(t(key))}</div>
      <div class="lp-cp" data-prog="${key}" style="width:${boss ? 96 : 76}px"></div>
      ${img("info", "lp-grey", "left:10px;top:45px;width:43px;height:43px")}${img("lock", "", "left:30px;top:71px;width:16px;height:16px")}</div></div>`;
}

function homeHtml(v, arena){
  const gem = AA.wallet("GEM"), gold = AA.wallet("GOLD"), pct = v.masterNext <= 0 ? 0 : Math.max(0, Math.min(1, v.masterXp / v.masterNext));
  const pr = rectPx("0 0.1 27.1 14.6");
  const profile = `<div class="lp-prof" id="homeProfile" data-a="profile" style="${px(pr.x, pr.y, pr.w, pr.h)}">
    <div class="lp-ava" style="${px(21.8, 10.8, 73, 68.4)}">${img("avatar_default", "", "left:4%;bottom:0;width:92%;opacity:.64")}</div>
    <div style="${px(59.4, 59.9, 37.3, 21.3)};background:#000"></div>${img("flag_vn", "", px(61.4, 61.9, 33.3, 17.3))}
    <div class="lp-lv" style="${px(99.8, 11, 66.6, 46)}">${v.masterLevel}</div>
    <div class="lp-nm" style="${px(172.8, 13, 250, 40)};font-size:${Math.min(23, Math.floor(23 * 19 / Math.max(19, (AA.P.name || "").length)))}px">${esc(AA.P.name || "")}</div>
    <div class="lp-xpb" style="${px(102.4, 65.5, 211, 11.5)}"><i class="tr"></i><div class="fw" style="width:${pct * 100}%"><i class="fl"></i></div></div></div>`;
  const pill = (c, rect, v2) => { const p = rectPx(rect); return `<div class="lp-pill" data-pill="${c}" data-a="soon" style="${px(p.x, p.y, p.w, p.h)}">${num(v2)}${img(c === "GOLD" ? "gold" : "gem")}</div>`; };
  const bottom = BOTTOM.map(([k, rect]) => {
    const p = rectPx(rect), t2 = k === "raid_mode" ? `<div class="lp-tick">${num(AA.wallet("RAID_TICKET"))}${img("raid_ticket")}</div>` : "";
    return `<div class="lp-bb lp-up" data-k="${k}" ${IDS[k] ? `id="${IDS[k]}"` : ""} style="${px(p.x, p.y, p.w, p.h)}">${img("ic_" + k, "ic")}<span class="lb">${esc(t(k))}</span>${t2}
      ${k === "heroes" || k === "home_base" ? `<span class="rdot lp-dot" data-dot="${k}" style="left:${p.w - 22}px;top:0;display:none"></span>` : ""}</div>`;
  }).join("");
  const ac = rectPx("37.6 12.8 50.7 68.7"), vp = rectPx("38.8 20.0 48.3 50.4"), inner = rectPx("38.8 14.9 48.3 64.4");
  const L = (rect, extra = "") => rectPx(rect);
  const abs = (rect, cls, inn = "", extra = "") => { const p = rectPx(rect); return `<div class="${cls}" style="${px(p.x, p.y, p.w, p.h)};${extra}">${inn}</div>`; };
  const slides = H.arenas.map(a => `<div class="lp-slide" data-n="${a.n}">${img("arena_" + a.n, "lp-cov")}<div class="lp-veil"><span></span></div></div>`).join("");
  return `<div class="lp-home">
    ${profile}${pill("GOLD", "76.6 2.7 10.1 5.9", gold)}${pill("GEM", "86.7 2.7 10.1 5.9", gem)}
    <div class="lp-slideL">${column(LEFT, "1.7 12.4 8.4 69.1", "L")}</div><div class="lp-slideR">${column(RIGHT, "89.5 12.4 8.4 69.1", "R")}</div>
    ${card("campaign", "11.5 12.8 25.2 33.1", false)}${card("boss_hunt", "11.5 48.4 25.2 33.1", true)}
    ${nn("b25", px(ac.x, ac.y, ac.w, ac.h), "", 0.25, "lp-pop d2")}
    <div class="lp-parts lp-pop d2" style="transform-origin:${ac.x + ac.w / 2}px ${ac.y + ac.h / 2}px">
      ${nn("b25", px(inner.x, inner.y, inner.w, inner.h), "", 1)}
      <div class="lp-vp" id="homeVp" style="${px(vp.x, vp.y, vp.w, vp.h)}">${slides}</div>
      ${abs("38.8 19.9 48.3 14.6", "lp-gr t")}${abs("38.8 65.7 48.3 4.7", "lp-gr b")}
      ${abs("40.4 15.6 22 6", "lp-atitle")}
      ${abs("40.0 22.1 3.4 6.0", "lp-btn", img("info"), "").replace('class="lp-btn"', 'class="lp-btn" id="homeInfo" data-a="arenaInfo"')}
      ${abs("65.4 16.1 20.5 3.7", "lp-stars", Array.from({length: 10}, () => img("star")).join(""))}
      <div class="lp-btn lp-quest" id="homeQuest" data-a="quest" style="${(() => { const p = rectPx("64.0 20.5 13.5 10.3"); return px(p.x, p.y, p.w, p.h); })()}">${img("quest_icon", "qi")}<span class="ql">${esc(t("quest"))}</span><span class="rdot lp-dot" id="homeQuestDot" style="left:142.8px;top:-12px;display:none"></span></div>
      ${abs("77.6 20.4 5.3 4.6", "lp-pay", "", "").replace('class="lp-pay"', 'class="lp-pay" id="payXp"')}${abs("83.3 20.7 2.3 4.2", "lp-ic", img("heroexp"))}
      ${abs("77.6 25.6 5.3 4.6", "lp-pay", "").replace('class="lp-pay"', 'class="lp-pay" id="payGold"')}${abs("83.3 25.9 2.3 4.2", "lp-ic", img("gold"))}
      ${abs("39.6 40.9 5.2 9.3", "lp-btn lp-arr", img("swipe_l") + `<span class="rdot lp-dot" id="arrDotL" style="left:36px;top:-6px;display:none"></span>`).replace('class="lp-btn lp-arr"', 'class="lp-btn lp-arr" data-a="prev"')}
      ${abs("81.0 40.9 5.2 9.3", "lp-btn lp-arr", img("swipe_r") + `<span class="rdot lp-dot" id="arrDotR" style="left:36px;top:-6px;display:none"></span>`).replace('class="lp-btn lp-arr"', 'class="lp-btn lp-arr" data-a="next"')}
      ${abs("47.5 38.5 30.9 12.4", "lp-btn lp-chap", `${img("platform", "lp-st2")}<div class="ct" id="chapT"></div><div class="rm">${esc(t("read_more"))}</div>`).replace('class="lp-btn lp-chap"', 'class="lp-btn lp-chap" id="homeChap" data-a="quest"')}
      ${abs("51.0 64.6 24.1 13.6", "lp-btn lp-fight", `<i class="gl"></i><i class="fc"><u class="sh"></u></i>${img("sword", "sw a")}${img("sword", "sw b")}<span>${esc(t("fight"))}</span>`).replace('class="lp-btn lp-fight"', 'class="lp-btn lp-fight" id="homeFight" data-a="fight"')}
      ${abs("51.0 64.9 24.1 11", "lp-done", `${img("platform", "lp-st2")}<div class="dr">${img("tick")}<span>${esc(t("completed"))}</span></div>`).replace('class="lp-done"', 'class="lp-done" id="homeDone"')}
    </div>
    <div class="lp-bar lp-up" style="left:0;top:608.4px;width:1560px;height:112.3px"></div>${bottom}</div>`;
}

/** Shrinks a one-line label until it fits its box (ShellKit.fit). */
function fitText(n){ let s = parseFloat(getComputedStyle(n).fontSize); while (n.scrollWidth > n.clientWidth + 1 && s > 10) n.style.fontSize = (--s) + "px"; }
function renderHome(el){
  const n = H.arenas[H.carousel].n, cur = H.view.arena, av = AA.views.arena();
  $("#homeVp", el).dataset.pos = H.carousel;
  $$(".lp-slide", el).forEach((s, k) => {
    const d = Math.min(1, Math.abs(k - H.carousel)), locked = H.arenas[k].n > cur;
    s.style.transform = `translateX(${(k - H.carousel) * 100}%) scale(${1 - 0.5 * d})`;
    const veil = $(".lp-veil", s); veil.style.display = locked ? "flex" : "none";
    if (locked) $("span", veil).innerHTML = `${img("lock", "", "width:87px;height:87px;display:block;margin:0 auto 14px")}${esc(t("require_complete_all_quest_unlock_arena", H.arenas[k].n - 1))}`;
  });
  $(".lp-atitle", el).textContent = `${t("arena")} ${n}`;
  $("#chapT", el).textContent = `${t("chapter")} ${n}`;
  const q = (av.quests[n - 1] || "");
  $$(".lp-stars img", el).forEach((s, i) => { s.style.display = i < H.arenas[H.carousel].quests ? "" : "none"; s.style.opacity = (q[i] || "o") !== "o" ? 1 : 0.4; });
  const pay = av.pay[n - 1] || {xp: 0, gold: 0};
  $("#payXp", el).textContent = num(pay.xp); $("#payGold", el).textContent = num(pay.gold);
  const waits = k => av.claimable.includes(k);
  $("#homeQuestDot", el).style.display = waits(n) ? "" : "none";
  const ns = H.arenas.map(a => a.n);
  $("#arrDotL", el).style.display = ns.some(k => k < n && waits(k)) ? "" : "none";
  $("#arrDotR", el).style.display = ns.some(k => k > n && waits(k)) ? "" : "none";
  $$(".lp-arr", el)[0].style.display = H.carousel > 0 ? "" : "none";
  $$(".lp-arr", el)[1].style.display = H.carousel < H.arenas.length - 1 ? "" : "none";
  $("#homeFight", el).style.display = n === cur ? "" : "none";
  $("#homeDone", el).style.display = n < cur ? "" : "none";
  $("#homeChap", el).style.display = n <= cur ? "" : "none";
}
function tickHome(el){
  if (!el.classList.contains("on") || AA.cur !== "home") return;
  $$("[data-dot]", el).forEach(d => { d.style.display = dot(d.dataset.dot) ? "" : "none"; });
  const cp = $('[data-prog="campaign"]', el); if (cp) cp.textContent = `${cleared()}/${(D.campaign.stages || []).length}`;
  const bp = $('[data-prog="boss_hunt"]', el); if (bp) bp.textContent = clock(secondsToReset());
}
function homeAct(el, a, tgt){
  const hero = () => AA.hero();
  switch (a){
    case "profile": sfx("tap"); AA.modes && AA.modes.settings ? AA.modes.settings() : soon(); break;
    case "soon": soon(); break;
    case "arenaInfo": sfx("tap"); AA.modes && AA.modes.arenaInfo ? AA.modes.arenaInfo(H.arenas[H.carousel].n) : soon(); break;
    case "quest": sfx("tap"); goScr("quests", {arena: H.arenas[H.carousel].n}); break;
    case "prev": case "next": { const n = Math.max(0, Math.min(H.arenas.length - 1, H.carousel + (a === "next" ? 1 : -1))); if (n !== H.carousel){ H.carousel = n; sfx("swipe"); renderHome(el); } break; }
    case "fight": sfx("fight"); AA.go("fsel"); break;
    case "card": {
      sfx("tap");
      if (tgt === "campaign") AA.go("fsel", {campaign: true});
      else if (AA.SCR.bossTeam) AA.go("bossTeam", {team: "boss"}); else goScr("bossHunt", {team: "boss"});
      break;
    }
    case "tile": {
      const k = tgt;
      sfx("tap");
      if (k === "mail") { soon(); return; }
      if (k === "daily_quest") { AA.modes && AA.modes.dailyQuests ? AA.modes.dailyQuests() : soon(); return; }
      const m = {daily_gift: "daily", store: "store", heroic: "heroic", leaderboard: "leaderboard", first_purchase_gift: "firstGift", library: "library", fusion: "fusion", heroes: "heroes", inventory: "inventory", home_base: "homeBase", raid_mode: "raidTeam"};
      goScr(m[k]);
      break;
    }
  }
}
AA.screen("home", {
  show(el, arg){
    arg = arg || {};
    H.view = AA.views.home(); H.arenas = SH.arenas;
    H.carousel = Math.max(0, Math.min(H.arenas.length - 1, arg.carousel !== undefined ? arg.carousel : H.view.arena - 1));
    el.innerHTML = homeHtml(H.view, H.arenas[H.carousel]);
    if (!el._wired){
      el._wired = true;
      el.addEventListener("click", e => {
        if (el._dragged) { el._dragged = false; return; }
        const b = e.target.closest("[data-a],[data-k],[data-card]"); if (!b || !el.contains(b)) return;
        if (b.dataset.a) homeAct(el, b.dataset.a);
        else if (b.dataset.card) homeAct(el, "card", b.dataset.card);
        else homeAct(el, "tile", b.dataset.k);
      });
      let x0 = null, t0 = 0, dx = 0;
      el.addEventListener("pointerdown", e => { if (e.target.closest("#homeVp")){ x0 = e.clientX; t0 = performance.now(); dx = 0; } });
      el.addEventListener("pointermove", e => { if (x0 !== null) dx = (e.clientX - x0) / (AA.scale || 1); });
      const up = () => {
        if (x0 === null) return; x0 = null;
        const vw = rectPx("38.8 20.0 48.3 50.4").w;
        if (Math.abs(dx) > vw * 0.18 || (Math.abs(dx) > 30 && performance.now() - t0 < 300)){ el._dragged = true; setTimeout(() => el._dragged = false, 50); homeAct(el, dx < 0 ? "next" : "prev"); }
      };
      el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
      AA.onAct.push(() => { if (AA.cur === "home"){ H.view = AA.views.home(); tickHome(el); } });
    }
    renderHome(el); tickHome(el);
    $$(".lp-ct,.lp-hb .lb", el).forEach(fitText);
    if (arg.animate !== false){ el.classList.remove("enter"); void el.offsetWidth; el.classList.add("enter"); }
    clearInterval(H.timer); H.timer = setInterval(() => tickHome(el), 1000);
  },
  hide(){ clearInterval(H.timer); },
});

/* =================================================================== FIGHT SELECT */
const F = {picked: null, campaign: false, timer: 0};
const CARD = [126, 174], GAP = [26, 22];

function fselHeroCard(h, k, i, cols, left){
  const c = Math.floor(i / cols), x = left + (i % cols) * (CARD[0] * k + GAP[0] * k), y = 18 + c * (CARD[1] * k + GAP[1] * k);
  return `<div class="lp-hc" data-id="${h.id}" style="left:${x}px;top:${y}px;transform:scale(${k})">${img("rank_" + h.rarity, "fr")}
    ${img("avatar_" + h.base, "po")}<span class="lv">Lv.${h.level}</span>${img("trophy", "ti")}<span class="tr">${num(h.trophies === undefined ? 1000 : h.trophies)}</span>
    ${h.id === F.picked ? `<i class="sel"></i>` : ""}${AA.claimable(h) ? dotHtml(CARD[0] + 12 - 30, -12) : ""}</div>`;
}
function fselHtml(){
  const list = AA.sortRoster(heroes());
  if (!list.some(h => h.id === F.picked) && list.length) F.picked = list[0].id;
  const h = heroById(F.picked), v = hv(h), cp = F.campaign, rid = h.rarity;
  const lw = rectPx("0.7 18.5 21.1 80.1").w, kk = Math.min(1, (lw - 16) / (2 * CARD[0] + GAP[0])), left = (lw - (2 * CARD[0] * kk + GAP[0] * kk)) / 2;
  const rows = Math.ceil(list.length / 2), gh = 36 + rows * CARD[1] * kk + Math.max(0, rows - 1) * GAP[1] * kk;
  const a = AA.views.arena(), n = a.arena, pay = a.pay[n - 1] || {xp: 0, gold: 0}, capped = v.next === null;
  const nxt = v.streakNext, sk = (SH.streak || []).find(s => s.wins === nxt), per = (SH.streak && SH.streak[0] ? SH.streak[0].perDay : 3);
  const paid = nxt !== null && sk ? (a.streakPaid[SH.streak.indexOf(sk)] || 0) : 0;
  const p = r => { const q = rectPx(r); return px(q.x, q.y, q.w, q.h); };
  const attr = AA.ATTRS.map(([k, ic, tag], i) => `<div class="lp-pl" style="${p(`57.0 ${[27.6, 34.0, 40.4, 46.8][i]} 8.6 4.2`)}">${nn("b15", "inset:0", "", 0.26)}${img(ic, "ic")}<b>${tag}</b><span>${num(v.attrs[k] || 0)}</span></div>`).join("");
  const kit = AA.kitOf(h).map((e, i) => {
    const key = AA.keyOf(e), c = i % 4, rr = Math.floor(i / 4);
    return `<div class="lp-kit" data-key="${key}" style="${px(14 + c * 84, 14 + rr * 84, 74, 74)}">${img("unique_border", "fr")}${img(AA.entryIcon(key), "ic")}${stars(e.stars || 1, 14)}</div>`;
  }).join("");
  const kh = 28 + Math.ceil(AA.kitOf(h).length / 4) * 84;
  const uniq = AA.base(h.base).unique;
  const campaignCard = `${nn("b20p", p("70.8 79.4 27.9 6.6"), `<div class="t" style="left:20px;width:60%">${esc(t("campaign"))}</div><div class="r" style="left:60%;width:calc(40% - 20px)">${cleared()}/${(D.campaign.stages || []).length}</div>`, 1, "lp-fc")}
    <div class="btn lp-fb" id="fselCamp" style="${p("70.8 85.9 27.9 12.6")}">${esc(t("go_to_campaign"))}</div>`;
  const soloCard = `${nn("b20p", p("70.8 79.4 27.9 6.6"), `<div class="t" style="left:20px;width:40%">${esc(t("arena"))} ${n}</div><div class="r" style="left:42%;width:16%;${capped ? "color:#ff4d4d" : ""}">${capped ? 0 : num(pay.xp)}</div>${img("heroexp", "", "left:58%;margin-left:4px;top:20%;width:28px;height:28px")}
      <div class="r" style="left:68%;width:18%;${capped ? "color:#ff4d4d" : ""}">${capped ? 0 : num(pay.gold)}</div>${img("gold", "", "left:86%;margin-left:4px;top:20%;width:28px;height:28px")}`, 1, "lp-fc")}
    <div class="btn lp-fb" id="fselSolo" style="${p("70.8 85.9 27.9 12.6")}">${esc(t("solo_play"))}${capped ? `<small class="cap">${esc(t("require_fusion_earn_exp"))}</small>` : ""}</div>`;
  return `<div class="lp-fs">
    ${nn("b20p", p("0.7 11.3 21.1 7.2"), `<div class="t">${esc(t("characters"))}</div><div class="c">${list.length}</div>`, 1, "lp-hd")}
    ${nn("b20p2", p("0.7 18.5 21.1 80.1"), `<div class="lp-sc" id="fselList"><div style="position:relative;height:${gh}px">${list.map((x, i) => fselHeroCard(x, kk, i, 2, left)).join("")}</div></div>`, 0.33)}
    ${GLOWS.includes(rid) ? img("rglow_" + rid, "lp-glow", p("34.3 24.0 25.4 45.1")) : ""}
    ${img("medal_" + rid, "", p("40.4 12.6 2.6 4.6"))}
    <div class="lp-rar" style="${p("43.4 11.8 15 6")};color:${AA.colour(rid)}">${esc(t(rid))}</div>
    <div class="lp-hn" style="${p("34.0 17.8 26.0 5.4")}"><b>Lv.${h.level}</b><span>${esc(AA.heroName(h.base))}</span></div>
    <div class="lp-ul" style="${p("28.7 21.6 8.9 4")}">Lv.${v.unique}</div>
    <div class="lp-uc" data-a="unique" style="${p("28.7 25.7 8.9 15.7")}">${img("unique_border", "fr")}${uniq ? img("skill_" + uniq, "ic") : ""}</div>
    ${nn("b25", p("27.7 44.0 10.6 5.3"), `${img("trophy")}<span>${num(h.trophies === undefined ? 1000 : h.trophies)}</span>`, 0.5, "lp-tp")}
    ${img("shadow", "", p("39.6 69.4 14.8 6.4") + ";opacity:.45")}
    <div class="lp-model" style="${p("38.2 24.5 17.6 49.8")}">${model(h.base, rectPx("38.2 24.5 17.6 49.8").w, rectPx("38.2 24.5 17.6 49.8").h)}</div>
    ${attr}
    <div class="lp-btn" data-a="stats" style="${p("58.8 53.0 3.4 5.8")}">${img("info")}</div>
    ${nn("b15", p("38.3 76.2 17.6 7.2"), `${img("battle_point")}<b>${num(v.power)}</b>`, 1, "lp-pw")}
    <div class="btn blue lp-info" data-a="detail" style="${p("37.5 85.6 19.0 11.2")}">${esc(t("info_and_upgrade"))}${AA.claimable(h) ? `<span class="rdot lp-dot" style="right:-10px;left:auto;top:-18px"></span>` : ""}</div>
    ${nn("b20p2", p("70.8 18.2 27.8 35.9"), "", 0.33)}
    <div class="lp-sc lp-kits" style="${p("70.8 18.2 27.8 35.9")}"><div style="position:relative;height:${kh}px">${kit}</div></div>
    ${nn("b20p", p("70.8 11.2 27.8 7.0"), `<div class="t" style="font-size:28px">${esc(t("skills"))}</div>`, 1, "lp-hd")}
    ${nn("b20p2", p("70.8 61.6 27.9 16.2"), "", 0.33)}
    ${nn("b20p", p("70.8 55.3 27.9 6.3"), `<div class="t" style="font-size:26px">${esc(t("win_streak"))}</div><div class="lp-btn" data-a="streakInfo" style="right:16px;top:5.7px;width:34px;height:34px;left:auto">${img("info")}</div>`, 1, "lp-hd")}
    <div class="lp-cl" style="${p("72.6 62.2 18.4 4.2")}">${nxt !== null ? `${paid}/${per}` : ""}</div>
    ${nn("wst", p("72.6 66.6 18.4 6.0"), `<img src="${ui("ws_fill")}" alt="" style="left:4px;top:4px;height:calc(100% - 9px);width:calc((100% - 8px) * ${nxt === null ? 1 : Math.min(1, h.streak / nxt)})"><span>${nxt !== null ? `${h.streak}/${nxt}` : `${h.streak} ${esc(t("max_win_streak"))}`}</span>`, null, "lp-wt")}
    <div class="lp-sg" style="${p("91.8 63.4 5.2 9.6")}">${img("gem", "", "left:6px;top:0;width:52px;height:52px")}<b style="${nxt !== null && paid >= per ? "opacity:.45" : ""}">${sk ? sk.gems : 0}</b></div>
    <div class="lp-tm" id="fselTimer" style="${p("72.6 73.0 18.4 3.6")}"></div>
    ${cp ? campaignCard : soloCard}</div>`;
}
const heroById = id => AA.heroById(id) || heroes()[0];
function fselTick(el){ const x = $("#fselTimer", el); if (x) x.textContent = `${t("reset_after")} ${clock(secondsToReset())}`; }

AA.screen("fsel", {
  build(el){
    el.addEventListener("click", e => {
      const hc = e.target.closest(".lp-hc");
      if (hc){ sfx("tap"); F.picked = hc.dataset.id; AA.P.active = F.picked; AA.persist(); fselRender(el); return; }
      const kit = e.target.closest(".lp-kit");
      if (kit){ sfx("tap"); AA.go("hero", {id: F.picked, entry: kit.dataset.key}); return; }
      const b = e.target.closest("[data-a],#fselSolo,#fselCamp"); if (!b) return;
      const a = b.dataset.a || b.id;
      if (a === "unique" || a === "detail"){ sfx("tap"); AA.go("hero", a === "unique" ? {id: F.picked, entry: "unique"} : {id: F.picked}); }
      else if (a === "stats"){ sfx("tap"); AA.heroes && AA.heroes.stats ? AA.heroes.stats(F.picked) : soon(); }
      else if (a === "streakInfo"){ sfx("tap"); AA.modes && AA.modes.streakInfo ? AA.modes.streakInfo() : soon(); }
      else if (a === "fselCamp"){ sfx("tap"); AA.go("campaign", {hero: F.picked}); }
      else if (a === "fselSolo"){
        sfx("tap");
        if (!AA.act({kind: "rivals", hero: F.picked}).ok) return;
        tutorial.apply(F.picked);
        AA.go("rivals", {kind: "rivals", hero: F.picked});
      }
    });
  },
  show(el, arg){
    arg = arg || {};
    F.campaign = !!arg.campaign;
    F.picked = arg.hero || (AA.P && AA.P.active) || heroes()[0].id;
    fselRender(el);
    clearInterval(F.timer); F.timer = setInterval(() => fselTick(el), 1000);
  },
  hide(){ clearInterval(F.timer); },
});
function fselRender(el){
  const keep = $("#fselList", el) ? $("#fselList", el).scrollTop : 0, kb = $(".lp-kits", el) ? $(".lp-kits", el).scrollTop : 0;
  el.innerHTML = fselHtml();
  AA.topbar(el, t("select_character"), {back: "home"});
  const l = $("#fselList", el); if (l) l.scrollTop = keep;
  $$(".lp-wt>span", el).forEach(fitText);
  fselTick(el);
}

/* =================================================================== RIVALS */
const RV = {hero: null, sel: 0};
function ownerLine(c){
  const f = flagOf(c);
  const mark = f ? img(f, "fl") : `<span class="bt">${esc(t("remake.solo.bot"))}</span>`;
  return `<div class="lp-ow">${mark}<span>${esc(rivalName(c))}</span></div>`;
}
function rivalsHtml(h){
  const v = hv(h), cards = v.rivals, rate = SH.rateColours || ["#bcbcbc", "#22cc0d", "#0bb5ff", "#f89400"], // the first-fights tip says the rivals are weaker: only when the engine's weak bots (D10) are below the hero's
  // power too (at Lv.1 a weak bot is a fresh hero of its own base, often as strong as the starter)
  weak = cards.length > 0 && cards.every(c => c.weak && c.power < v.power);
  const row = rectPx("0 16.5 100 66"), margin = 1.6 * 12.8, gap = 12.8, n = Math.max(1, cards.length), w = (1560 - 280 - 2 * margin - (n - 1) * gap) / n;
  const html = cards.map((c, i) => {
    const hh = row.h, x = 140 + margin + i * (w + gap), rid = c.rarity;
    return `<div class="lp-rc${i === RV.sel ? " on" : ""}" data-i="${i}" style="${px(x, row.y, w, hh)}">${nn("b25", "inset:0", "", 0.45)}
      <div class="ow" style="left:4px;top:-40px;width:${w - 8}px;height:32px">${ownerLine(c)}</div>
      ${img("medal_" + rid, "", "left:10px;top:10px;width:34px;height:34px")}
      <div class="lrr" style="left:48px;top:8px;width:${w - 56}px;height:38px;color:${AA.colour(rid)}">${esc(t(rid))}</div>
      <div class="lrh" style="left:6px;top:48px;width:${w - 12}px;height:30px">Lv.${c.level} ${esc(AA.heroName(c.base))}</div>
      ${GLOWS.includes(rid) ? img("rglow_" + rid, "lp-glow", px(w * 0.1, hh * 0.18, w * 0.8, hh * 0.55)) : ""}
      ${img("shadow", "", px(w * 0.22, hh * 0.66, w * 0.56, hh * 0.07) + ";opacity:.45")}
      <div class="lp-model" style="${px(w * 0.12, hh * 0.17, w * 0.76, hh * 0.54)}">${model(c.base, w * 0.76, hh * 0.54)}</div>
      ${nn("b25", px(w * 0.08, hh * 0.74, w * 0.84, hh * 0.075), `${img("trophy")}<span>${num(c.trophies)}</span>`, 0.55, "lp-rp")}
      ${nn("b25", px(w * 0.08, hh * 0.83, w * 0.84, hh * 0.075), `${img("battle_point")}<span style="color:#ffd200">${num(c.power)}</span>`, 0.55, "lp-rp")}
      <div class="rt" style="left:4px;top:${hh * 0.915}px;width:${w - 8}px;height:${hh * 0.08}px;color:${rate[Math.min(i, rate.length - 1)]}">${esc(t("rewards"))}: ${Math.floor(c.rate / 100)}%</div>
      <div class="lp-ring"><i></i></div></div>`;
  }).join("");
  const price = SH.rivalRerollGems === undefined ? 10 : SH.rivalRerollGems, p = r => { const q = rectPx(r); return px(q.x, q.y, q.w, q.h); };
  return `${html}
    <div class="btn blue lp-rb" id="rivalReroll" data-a="gem" style="${p("2.3 85.9 13.0 12.9")}">${esc(t("reroll"))}<span class="pr">${img("gem")}${price}</span></div>
    <div class="btn blue lp-rb" id="rivalRerollAd" data-a="ad" style="${p("16.7 85.9 13.0 12.9")}">${esc(t("reroll"))}<span class="pr">${img("ads")}</span></div>
    <div class="lp-tip" style="${p("30.9 85.9 24.0 13.0")}">${AA.bb(`[b][color=#ffd200]${t("tip")}[/color][/b]  ${t(weak ? "remake.solo.tip_first" : "remake.solo.tip")}`)}</div>
    <div class="lp-own" style="${p("56.6 83.4 7.4 12.0")}">${img("rank_" + h.rarity, "fr")}${img("avatar_" + h.base, "po")}</div>
    <div class="lp-ol" style="${p("55.6 95.6 9.4 4.0")}">${img("medal_" + h.rarity)}<b>Lv.${h.level}</b></div>
    ${nn("b25", p("65.4 85.6 12.6 5.0"), `${img("trophy")}<span>${num(h.trophies === undefined ? 1000 : h.trophies)}</span>`, 0.5, "lp-rp lp-own-t")}
    ${nn("b15", p("65.4 91.6 12.6 5.6"), `${img("battle_point")}<b>${num(v.power)}</b>`, 1, "lp-pw lp-own-p")}
    <div class="btn lp-rf" id="rivalFight" data-a="fight" style="${p("79.7 85.9 18.4 13.0")}">${esc(t("fight"))}</div>`;
}
AA.screen("rivals", {
  build(el){
    el.addEventListener("click", e => {
      const rc = e.target.closest(".lp-rc");
      if (rc && !e.target.closest("[data-a]")){ sfx("tap"); RV.sel = +rc.dataset.i; $$(".lp-rc", el).forEach(c => c.classList.toggle("on", c === rc)); return; }
      const b = e.target.closest("[data-a]"); if (!b || RV.busy) return;
      const a = b.dataset.a, id = RV.hero;
      if (a === "gem"){
        const price = SH.rivalRerollGems === undefined ? 10 : SH.rivalRerollGems;
        if (AA.wallet("GEM") < price){ AA.notice(t("not_enough_gem")); return; }
        sfx("tap");
        if (AA.act({kind: "rivalReroll", hero: id, payer: "gems"}).ok) { tutorial.apply(id); AA.go("rivals", {hero: id}); }
      } else if (a === "ad"){
        sfx("tap");
        AA.fakeAd("rival", () => { if (AA.act({kind: "rivalReroll", hero: id, payer: "ad"}).ok) { tutorial.apply(id); AA.go("rivals", {hero: id}); } });
      } else if (a === "fight"){
        const v = hv(heroById(id)); if (!v.rivals.length) return;
        sfx("fight");
        const before = JSON.parse(JSON.stringify(heroById(id)));
        const r = AA.act({kind: "fight", hero: id, rival: RV.sel});
        if (!r.ok) return;
        const fought = r.events.find(x => x.kind === "fought");
        const done = () => AA.go("result", {kind: "solo", events: r.events, heroBefore: before, back: "fsel"});
        if (AA.playFight && fought) AA.playFight(fought.log, {kind: "solo", foeName: rivalName(fought.rival), meName: AA.P.name, then: done}); else done();
      }
    });
  },
  show(el, arg){
    RV.hero = (arg && arg.hero) || AA.P.active; RV.sel = 0; RV.busy = false;
    el.innerHTML = rivalsHtml(heroById(RV.hero));
    AA.topbar(el, t("select_rival"), {back: () => AA.go("fsel", {hero: RV.hero, animate: false})});
  },
});

/* =================================================================== RESULT */
// rev m (web.result-pace): legacy's beats at 0.55x, so the first reward shows inside a second instead of after 3.4 s
const STEPS = {hero: 0.45, battle: 0.8, streak: 0.95, bar: 1.1, trophies: 1.6, xp: 1.85, card: 2.05, gold: 2.25, panel: 2.45, buttons: 2.7};
const CSTEPS = {hero: 1.0, camp: 1.6, card: 2.0, rewards: 2.3, buttons: 2.6};
const RSTEPS = {hero: 1.0, camp: 1.6, line: 2.8, card: 3.0, rewards: 3.3, buttons: 3.6};
const OUT = {win: "#44fdfc", loss: "#f73250", draw: "#c8c8c8"};
const TEAM_X = [31.18, 45.08, 58.98];
const RES = {timers: [], raf: []};
const KIND_EV = {solo: "fought", stage: "stageFought", boss: "bossFought", raid: "raided"};

function heroCardHtml(h, o = {}){
  const nx = E.nextClaim(G, h.rarity, h.level), frac = nx ? Math.min(1, h.xp / Math.max(1, nx.xp)) : 1, ready = !!nx && h.xp >= nx.xp;
  return `<div class="lp-rcard ${o.bar === false ? "nb" : ""}" data-frac="${frac}" data-ready="${ready ? 1 : 0}" style="${o.st}">${img("rank_" + h.rarity, "fr")}${img("avatar_" + h.base, "po")}<span class="lv">Lv.${h.level}</span>
    ${o.bar === false ? "" : `<div class="xb"><i class="tr"></i><div class="fw"><i class="fl"></i></div></div>${img("level_up_arrow", "ar")}`}</div>`;
}
function lines(arr){ // [{icon, text}] centered row
  return arr.map(l => `<span class="lp-rl">${esc(l.text)}${img(l.icon, l.box ? "bx" : "")}</span>`).join("");
}
function resultState(arg){
  const ev = arg.events.find(e => e.kind === KIND_EV[arg.kind]) || {};
  return ev;
}
function finishResult(el){
  RES.timers.forEach(clearTimeout); RES.timers = []; RES.raf.forEach(cancelAnimationFrame); RES.raf = [];
  el.classList.add("done");
  (el._finals || []).forEach(f => f());
  $$(".lp-flyc", el).forEach(x => x.remove());
}
AA.screen("result", {
  music: null,
  build(el){
    el.addEventListener("click", e => {
      const b = e.target.closest("[data-a]");
      if (!b){ if (!el.classList.contains("done")) finishResult(el); return; }
      const a = b.dataset.a, arg = AA.arg;
      if (a === "replay"){
        sfx("tap");
        const again = Object.assign({}, arg, {replay: true}), ev = resultState(arg), back = () => AA.go("result", again);
        if (AA.playFight && ev.log) AA.playFight(ev.log, {kind: arg.kind, foeName: el._foe, meName: AA.P.name, then: back}); else back();
      } else if (a === "continue"){ sfx("tap"); resultContinue(arg); }
    });
  },
  hide(el){ RES.timers.forEach(clearTimeout); RES.timers = []; RES.raf.forEach(cancelAnimationFrame); RES.raf = []; },
  show(el, arg){ resultShow(el, arg); },
});
function resultContinue(arg){
  const ev = resultState(arg), kind = arg.kind, hero = ev.hero || (arg.heroBefore && arg.heroBefore.id) || AA.P.active;
  if (kind === "boss") { AA.SCR.bossHunt ? AA.go("bossHunt", {team: "boss"}) : AA.go("home"); return; }
  if (kind === "raid") { AA.SCR.raidTeam ? AA.go("raidTeam") : AA.go("home"); return; }
  if (kind === "stage"){
    const back = () => AA.go(AA.SCR.campaign ? "campaign" : "home", {hero});
    const cards = ev.cards || [];
    if (ev.outcome === "win" && cards.length && !arg.replay && (ev.reward || []).some(l => l.kind === "item")) AA.rewards(cards, back); else back();
    return;
  }
  const opened = (arg.events.find(e => e.kind === "arenaOpened") || {}).arena || 0, offered = arg.events.some(e => e.kind === "boxOffered");
  const then = () => {
    if (opened > 0){ AA.go("home", {carousel: opened - 1}); AA.modes && AA.modes.unlock && AA.modes.unlock(opened); }
    // the FTUE's next step (Umi points at Anh hùng) is on home
    else AA.go(AA.P.ftue === "hero" ? "home" : (arg.back || "fsel"), {hero});
  };
  // the FTUE goes straight on to the hero step: its first win skips the box offer (every later solo win makes one)
  if (offered && AA.SCR.boxOffer && AA.P.ftue !== "hero"){ const o = arg.events.find(e => e.kind === "boxOffered"); AA.go("boxOffer", {then, offer: o}); return; }
  then();
}

function resultShow(el, arg){
  RES.timers.forEach(clearTimeout); RES.timers = []; RES.raf.forEach(cancelAnimationFrame); RES.raf = [];
  const kind = arg.kind || "solo", ev = resultState(arg), outcome = ev.outcome || "loss", replay = !!arg.replay;
  const camp = kind === "stage", boss = kind === "boss", raid = kind === "raid", solo = kind === "solo";
  const S = raid ? RSTEPS : (camp || boss ? CSTEPS : STEPS);
  const col = OUT[outcome], p = r => { const q = rectPx(r); return px(q.x, q.y, q.w, q.h); };
  const pf = (r, a) => R(r, a);
  const st = (key, extra = "") => `st" style="--at:${(S[key] || 0)}s;${extra}`;
  const heroId = ev.hero || (arg.heroBefore && arg.heroBefore.id) || AA.P.active;
  const h = AA.heroById(heroId);
  const foe = solo ? rivalName(ev.rival || {}) : camp ? t("remake.campaign.enemy") : "";
  el._foe = foe;
  const finals = []; el._finals = finals;
  const wallet = c => AA.wallet(c);
  // what the fight paid
  const paidOps = boss ? Object.fromEntries((ev.paid || []).map(o => [o.code, o.delta])) : {};
  if (raid) for (const c of (ev.cards || [])) if (c.code) paidOps[c.code] = (paidOps[c.code] || 0) + (c.amount || 0);
  const reward = (arg.events.find(e => e.kind === "streakReward")) || null;
  const paidGold = replay ? 0 : (boss || raid ? (paidOps.GOLD || 0) : (ev.gold || 0));
  const paidGems = replay ? 0 : (raid ? 0 : boss ? (paidOps.GEM || 0) : (reward && reward.paid ? reward.gems : 0));
  const goldBefore = wallet("GOLD") - paidGold, gemsBefore = wallet("GEM") - paidGems;
  let body = "";
  const title = {win: t("victory"), loss: t("defeat"), draw: t("remake.solo.draw")}[outcome];
  body += `<div class="lp-band" style="background:${col}40;${R("0 6.4 100 10.4", "FT")}"></div>
    ${img(outcome === "win" ? "victory_decor" : "defeat_decor", "lp-decor", p("29.0 0.4 42.0 9.0") + (outcome === "draw" ? ";filter:grayscale(1)" : ""))}
    <div class="lp-ban" style="${p("15 6.6 70 13.4")};color:${col}">${esc(title)}</div>
    <div class="lp-strip ${st("hero")};${R("0 19.6 100 26.5", "FT")}"></div>`;
  // streak (solo)
  let streakEnd = null;
  if (solo){
    const before = ev.streakBefore || 0, after = ev.streak || 0, thr = (SH.streak || []).map(s => s.wins), shown = outcome === "win" ? after : before;
    const top = thr.find(w => w >= shown) || 0;
    let gems = reward ? reward.gems : 0;
    if (!reward) { const s = (SH.streak || []).find(x => x.wins === top); if (s) gems = s.gems; }
    const capped = !!reward && reward.paid !== true;
    const under = outcome !== "win" && before > 0 ? t("win_streak_broke") : capped ? t("max_reward_win_streak_today") : top === 0 ? t("max_win_streak") : "";
    const f0 = top > 0 ? before / top : 1, f1 = top > 0 ? after / top : 1;
    body += `<div class="lp-sl ${st("streak")};${p("20 20.6 60 9.0")}">${esc(t("win_streak"))}  ${top > 0 ? `${shown}/${top}` : shown}</div>
      ${nn("wst", p("34.5 31.2 30.1 4.9") + `;--at:${S.streak}s`, `<img id="resFill" src="${ui("ws_fill")}" alt="" style="left:4px;top:4px;height:calc(100% - 9px);width:0"><span></span>`, null, "lp-wt st")}
      <div class="lp-sg st" id="resGem" style="${p("64.0 27.8 4.6 9.6")};--at:${S.streak}s;${capped ? "opacity:.45" : ""}">${img("gem", "", "inset:0;width:100%;height:100%")}<b>${gems > 0 ? gems : ""}</b></div>
      <div class="lp-un ${st("streak")};${p("15 37.4 70 6.0")}">${esc(under)}</div>`;
    streakEnd = {f0, f1};
  }
  // numbers
  let trophyEl = null, xpEl = null;
  if (solo){
    const d = ev.trophies || 0;
    body += `<div class="lp-num ${st("trophies")};${p("31.0 49.6 13.4 7.4")};color:${d >= 0 ? "#ffd200" : "#ff4d4d"}" id="resTr"></div>${img("trophy", "st", p("44.8 50.0 3.4 6.6") + `;--at:${S.trophies}s`)}
      <div class="lp-num ${st("xp")};${p("48.4 49.6 6.6 7.4")};color:#6efff9" id="resXp"></div>${img("heroexp", "st", p("55.2 50.0 3.2 6.6") + `;--at:${S.xp}s`)}`;
  }
  // hero card (solo and a stage win)
  const showCard = h && (solo || (camp && outcome === "win"));
  if (showCard) body += heroCardHtml(h, {st: p("45.1 63.1 9.9 24.2") + `;--at:${S.card}s`}).replace('class="lp-rcard', 'class="lp-rcard st');
  if (solo && h && !E.nextClaim(G, h.rarity, h.level)) body += `<div class="lp-warn ${st("card")};${p("15 87.0 70 5.0")}">${esc(t("require_fusion_earn_exp"))}</div>`;
  // the bottom strip and the pills
  const goldRowLines = [];
  let rowHtml = "";
  if (solo) rowHtml = `<span class="lp-gold">+${num(ev.gold || 0)}${img("gold")}</span>`;
  else if (camp && outcome === "win"){
    const icons = D.campaign.icons || {};
    rowHtml = (ev.reward || []).map(l => { const k = l.kind === "item" ? "item:" + l.id : l.kind, lk = icons[k] || {icon: "gem", box: false}; return `<span class="lp-rl">+${num(l.amount)}${img(lk.icon, lk.box ? "bx" : "")}</span>`; }).join("");
  } else if (boss || raid){
    const codes = raid ? (D.raid.codes || []).map(c => ({code: c.code, icon: c.icon})) : Object.keys(paidOps).map(c => ({code: c, icon: (D.boss.icons || {})[c] || "token_all"}));
    rowHtml = codes.filter(c => paidOps[c.code] > 0).map(c => `<span class="lp-rl" data-code="${c.code}">+${num(paidOps[c.code])}${img(c.icon)}</span>`).join("");
  }
  const showStrip = !(camp && outcome !== "win") && !(boss || raid) || rowHtml;
  const stripStep = solo ? "gold" : "rewards";
  if (!(camp && outcome !== "win") && !(raid && outcome !== "win")) body += `<div class="lp-gs ${st(stripStep)};${R("0 92.5 100 7.5", "FB")}"></div><div class="lp-grow ${st(stripStep)};${p(boss || raid ? "23 92.5 52.5 7.5" : "20 92.5 60 7.5")}" id="resRow"><div class="in">${rowHtml}</div></div>`;
  const pill = (c, id, rect, v2) => { const q = rectPx(rect); return `<div class="lp-pill" id="${id}" style="${px(q.x, q.y, q.w, q.h)}"><span>${num(v2)}</span>${img(c === "GOLD" ? "gold" : "gem")}</div>`; };
  body += pill("GOLD", "resGoldP", "76.6 2.7 10.1 5.9", goldBefore) + pill("GEM", "resGemP", "86.7 2.7 10.1 5.9", gemsBefore);
  // camp / boss / raid panels
  const lose = () => `<div class="lp-lose ${st("camp")};${p("15 28.5 70 8")}">${esc(t("remake.campaign.lose"))}</div>` +
    ["remake.campaign.tip_level:35.63 52.69 29.9 9.26", "remake.campaign.tip_skill:35.63 65.65 29.9 9.26", "remake.campaign.tip_heroes:35.63 78.43 29.9 9.26"].map(s => {
      const [k, r] = s.split(":"); return nn("b20", p(r) + `;--at:${S.camp}s`, `<span>${esc(t(k))}</span>`, null, "lp-tipn st").replace('style="', 'style="--ta:.07;--tf:none;');
    }).join("");
  if (camp){
    if (outcome === "win"){
      const total = (D.campaign.stages || []).length, nextT = ev.cleared < total ? t("campaign_stage_unlocked", ev.cleared + 1) : t("remake.campaign.done");
      body += `<div class="lp-cleared ${st("camp")};${p("15 24.4 70 8.8")}">${AA.bb(t("campaign_stage_cleared", ev.stage))}</div><div class="lp-unl ${st("camp")};${p("25 30.65 50 12.31")}">${esc(nextT)}</div>`;
    } else body += lose();
  }
  if (boss){
    body += `<div class="lp-phase ${st("camp")};${p("15 23.0 70 10.0")}">${AA.bb(t("boss_phase").toUpperCase().replace("{0}", `[color=#7cfc00]${ev.level}[/color]/${D.boss.levels || 100}`))}</div>
      <div class="lp-unl ${st("camp")};${p("25 31.1 50 12.9")}">${esc(t(outcome === "win" ? "win_boss" : "lose_boss"))}</div>`;
  }
  if (raid){
    if (outcome !== "win") body += lose();
    else {
      body += [0, 1, 2].map(i => img("star_05", "lp-dstar st", `${R(`${[39.11, 46.67, 54.22][i]} 24.44 5.68 10.09`)};--at:${S.camp}s`)).join("") +
        [0, 1, 2].map(i => i < (ev.stars || 0) ? img("star_05", "lp-lstar", `${R(`${[39.11, 46.67, 54.22][i]} 24.44 5.68 10.09`)};--i:${i}`) : "").join("") +
        `<div class="lp-loot ${st("line")};${p("15 34.4 70 9.0")}">${AA.bb(t("loot_gold_miner", `${ev.share || 0}%`))}</div>`;
    }
  }
  if ((boss || (raid && outcome === "win"))){
    const team = (boss ? ev.team : (AA.save().teams.raid || [])).filter(x => x).map(id => AA.heroById(id)).filter(Boolean).slice(0, 3);
    const shift = (3 - team.length) * (TEAM_X[1] - TEAM_X[0]) / 2;
    body += team.map((m, i) => heroCardHtml(m, {bar: false, st: `${R(`${TEAM_X[i] + shift} 63.06 9.84 24.17`)};--at:${S.card}s`}).replace('class="lp-rcard', 'class="lp-rcard st')).join("");
  }
  // quest panel (solo)
  if (solo){
    const done = arg.events.filter(e => e.kind === "questFinished"), opened = (arg.events.find(e => e.kind === "arenaOpened") || {}).arena || 0;
    if (done.length || opened){
      const arenaN = ev.arena || 1, find = id => { for (const a of SH.arenas) for (const q of a.list) if (q.id === id) return q; return null; };
      const after = AA.views.arena().pay[(opened || arenaN) - 1] || {xp: 0, gold: 0}, bf = ev.pay || {xp: 0, gold: 0};
      body += nn("b25", p("64.4 47.4 32.0 34.0") + `;--at:${S.panel}s`, `<div class="pn">
        <b class="ph">${esc(opened ? t("unlock_arena", opened) : t("quest_completed"))}</b>
        ${done.map(e => { const q = find(e.quest); return q ? `<div class="pq">★ ${esc(t(q.text).replace("{0}", num(q.count)).replace("{1}", arenaN))}</div>` : ""; }).join("")}
        <div class="pp">${esc(t("remake.solo.pay"))}  ${num(bf.xp)} → ${num(after.xp)} XP · ${num(bf.gold)} → ${num(after.gold)} ${esc(t("gold"))}</div></div>`, 0.6, "lp-qp st");
    }
  }
  // during the FTUE the buttons show at once, so Umi's "Bấm Tiếp tục" points at a button that is there
  const stepB = AA.P.ftue === "result" || AA.P.ftue === "hero" ? 0 : S.buttons;
  body += `<div class="btn blue lp-rbtn st" data-a="replay" style="${p("1.9 88.3 13.7 10.5")};--at:${stepB}s">${esc(t("replay"))}</div>
    <div class="btn yellow2 lp-rbtn lp-cont st" id="resContinue" data-a="continue" style="${p("76.5 86.9 18.2 11.9")};--at:${stepB}s"><span>${esc(t("continue"))}</span></div>`;
  el.className = `scr on lp-res ${outcome}`;
  el.innerHTML = body;
  // a long reward row shrinks to its slot instead of running under the buttons
  const rowIn = $("#resRow .in", el);
  if (rowIn){ const room = rowIn.parentNode.offsetWidth, need = rowIn.scrollWidth; if (need > room && room > 0) rowIn.style.transform = `scale(${(room / need).toFixed(3)})`; }
  // timeline
  const later = (s, f) => { if (replay && false) return; RES.timers.push(setTimeout(f, s * 1000)); };
  const count = (node, from, to, at, dur, fm) => {
    const run = () => { const t0 = performance.now(); const step = () => { const k = Math.min(1, (performance.now() - t0) / (dur * 1000)); node.textContent = fm(from + (to - from) * k); if (k < 1) RES.raf.push(requestAnimationFrame(step)); }; step(); };
    node.textContent = fm(from); later(at, run); finals.push(() => node.textContent = fm(to));
  };
  if (solo){
    const d = ev.trophies || 0;
    const tr = $("#resTr", el); if (outcome === "loss" && d < 0){ tr.textContent = String(d); } else count(tr, 0, d, S.trophies, 0.3, v => `${d >= 0 ? "+" : ""}${Math.round(v)}`);
    count($("#resXp", el), 0, ev.xp || 0, S.xp, 0.2, v => `+${Math.round(v)}`);
    const fill = $("#resFill", el), w = f => `calc((100% - 8px) * ${Math.max(0, Math.min(1, f))})`;
    fill.style.width = w(streakEnd.f0); fill.style.transition = "none";
    later(S.bar, () => { fill.style.transition = "width .4s linear"; fill.style.width = w(streakEnd.f1); });
    finals.push(() => { fill.style.transition = "none"; fill.style.width = w(streakEnd.f1); });
  }
  const card = $(".lp-rcard:not(.nb)", el);
  if (card){
    const fl = $(".fw", card), ar = $(".ar", card), fr = +card.dataset.frac, ready = card.dataset.ready === "1", cs = camp ? CSTEPS.card : STEPS.card;
    const setBar = (k, last) => { fl.style.width = fr * k * 100 + "%"; fl.firstElementChild.classList.toggle("g", ready && last); ar.style.display = ready && last ? "block" : "none"; };
    setBar(0, false);
    later(cs, () => { fl.style.transition = "width .7s linear"; setBar(1, false); });
    later(cs + 0.7, () => setBar(1, true));
    finals.push(() => { fl.style.transition = "none"; setBar(1, true); });
  }
  // pills and flies
  const gp = $("#resGoldP span", el), gm = $("#resGemP span", el);
  const sound = (cue, at) => later(at, () => sfx(cue));
  sound(outcome === "win" ? "victory" : "defeat", 0.2);
  if (solo){ sound("get_exp", S.xp); sound("get_gold", S.gold); }
  if (camp && outcome === "win") sound("get_gems", CSTEPS.rewards);
  if (raid && Object.keys(paidOps).length) sound("get_gold", RSTEPS.rewards);
  if (boss && Object.keys(paidOps).length) sound("get_gems", CSTEPS.rewards);
  const fly = (icon, amount, from, to, at, pillNode, before) => {
    if (amount <= 0 || !from) { return; }
    const n = Math.max(3, Math.min(8, 3 + Math.floor(amount / 25)));
    for (let i = 0; i < n; i++) later(at + 0.06 * i, () => {
      if (el.classList.contains("done")) return;
      const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), sc = AA.scale || 1, st0 = $("#stage").getBoundingClientRect();
      const c = document.createElement("img"); c.className = "lp-flyc"; c.src = ui(icon);
      const x0 = (a.left + a.width / 2 - st0.left) / sc, y0 = (a.top + a.height / 2 - st0.top) / sc, x1 = (b.left + b.width / 2 - st0.left) / sc, y1 = (b.top + b.height / 2 - st0.top) / sc;
      const ang = 137.5 * i * Math.PI / 180, sx = x0 + Math.cos(ang) * 34, sy = y0 + Math.sin(ang) * 34;
      c.style.left = "-23px"; c.style.top = "-23px"; el.appendChild(c);
      c.animate([{transform: `translate(${sx}px,${sy}px) scale(1)`}, {transform: `translate(${(sx + x1) / 2}px,${(sy + y1) / 2 - 120}px) scale(.8)`, offset: .5}, {transform: `translate(${x1}px,${y1}px) scale(.6)`}], {duration: 550, easing: "ease-in", fill: "forwards"}).onfinish = () => c.remove();
    });
    later(at + 0.06 * (n - 1) + 0.55, () => { pillNode.textContent = num(before + amount); sfx(icon === "gem" ? "get_gems" : "get_gold"); });
    finals.push(() => pillNode.textContent = num(before + amount));
    pillNode.textContent = num(before);
  };
  const rowEl = $("#resRow", el);
  if (rowEl){ const inn = $(".in", rowEl), k = Math.min(1, rowEl.clientWidth / Math.max(1, inn.scrollWidth)); inn.style.transform = `scale(${k})`; }
  if (solo) fly("gold", paidGold, rowEl, $("#resGoldP img", el), S.gold, gp, goldBefore);
  if (solo) fly("gem", paidGems, $("#resGem", el), $("#resGemP img", el), S.bar + 0.4, gm, gemsBefore);
  if (boss || raid){
    fly("gold", paidGold, $('[data-code="GOLD"]', el) || rowEl, $("#resGoldP img", el), S.rewards + 0.3, gp, goldBefore);
    if (boss) fly("gem", paidGems, $('[data-code="GEM"]', el) || rowEl, $("#resGemP img", el), S.rewards + 0.5, gm, gemsBefore);
  }
  // raid stars light in turn
  $$(".lp-lstar", el).forEach((s, i) => { s.style.animationDelay = (RSTEPS.camp + 0.25 + 0.4 * i) + "s"; });
  if (replay === true && false) finishResult(el);
}
})();
