/* Auto Arena web: boot, loading (loading.gd), the first hero (select.gd + popups/confirm.gd), the VS cover (vs.gd),
 * the fight (the Dominus-style 2D duel over the arena crowd; duel.gd's popups, with the shell's words) and the FTUE guide.
 * Every fight of every mode plays through AA.playFight(log, {kind, foeName, meName, then}).
 * Hand-written Vietnamese lives only in GUIDE below (the FTUE lines: the Godot client has no tutorial, port.no-tutorial). */
"use strict";
(() => {
const AA = window.AA, {E, G, D, $, $$, t, esc, ui} = AA;
const Q = new URLSearchParams(location.search);

/* ---------------- FTUE guide (Umi) ---------------- */
const GUIDE = {
  home: "Chào bạn! Mình là Umi. Bấm Chiến đấu để vào đấu trường.",
  fsel: "Đây là anh hùng của bạn. Bấm Đấu đơn để tìm đối thủ.",
  rivals: "Chọn một đối thủ rồi bấm Chiến đấu. Trận đấu tự chạy theo bộ kỹ năng và vũ khí của anh hùng.",
  fight: "Bấm nút tốc độ (x1) để xem nhanh hơn, hoặc Bỏ qua để tới kết quả.",
  result: "Thắng hay thua đều có vàng; thắng thì thêm kinh nghiệm và cúp. Bấm Tiếp tục.",
  hero: "Đủ kinh nghiệm và vàng thì anh hùng lên cấp, chọn một thẻ kỹ năng mới. Bấm vào đây để xem.",
  done: "",
};
const GD = document.createElement("div");
GD.id = "guide";
GD.innerHTML = `<div class="hole none"></div><svg class="hand" style="display:none" viewBox="0 0 54 58"><path d="M17 3h20v24h13L27 55 4 27h13z" fill="#ffd23f" stroke="#5a2a00" stroke-width="4" stroke-linejoin="round"/></svg>
  <img class="gal" src="${ui("bust_umi")}" alt=""><div class="say"><b>Umi</b><span class="gtx"></span><br><span class="nx" style="display:none"></span></div>`;
$("#stage").appendChild(GD);
let gAllow = null;
function stageRect(el){
  const st = $("#stage").getBoundingClientRect(), r = el.getBoundingClientRect(), k = st.width / 1560;
  return {x: (r.left - st.left) / k, y: (r.top - st.top) / k, w: r.width / k, h: r.height / k};
}
/** Umi's line `text`, a hole around `target` (a selector in the shown screen) and the hand on it; taps outside
 * `o.allow || target` are swallowed. */
function guide(text, target, o = {}){
  GD.className = "on " + (o.side || "L") + (o.top ? " T" : "") + (text ? "" : " Q");
  $(".gtx", GD).textContent = text;
  const hole = $(".hole", GD), hand = $(".hand", GD);
  gAllow = target ? (o.allow || target) : null;
  hole.className = "hole none"; hand.style.display = "none";
  gPlace = null;
  if (!target) return;
  const place = tries => {
    if (!GD.classList.contains("on") || gAllow === null) return;
    const el = document.querySelector(".scr.on " + target);
    // wait until the target is drawn where it stays: on screen, fully opaque, and no finite animation moving it or a parent
    if (!el || !el.getBoundingClientRect().width || !settled(el)) { if (tries > 0) setTimeout(() => place(tries - 1), 120); else hideGuide(); return; }
    gPlace = () => place(5);
    // the target's drawn box: the element and everything drawn inside it (a child may be shifted out of its box)
    // (an animated child, such as a moving shine, does not count; a child is clipped by any overflow-hidden box it sits in)
    const rs = [el, ...[...el.querySelectorAll("*")].filter(n => !n.getAnimations().length)].map(n => {
      let q = stageRect(n);
      for (let a = n.parentElement; a && a !== el.parentElement; a = a.parentElement) {
        if (a === n || getComputedStyle(a).overflow === "visible") continue;
        const c = stageRect(a), x = Math.max(q.x, c.x), y = Math.max(q.y, c.y);
        q = {x, y, w: Math.min(q.x + q.w, c.x + c.w) - x, h: Math.min(q.y + q.h, c.y + c.h) - y};
      }
      return q;
    }).filter(q => q.w > 0 && q.h > 0);
    const x0 = Math.min(...rs.map(q => q.x)), y0 = Math.min(...rs.map(q => q.y));
    const r = {x: x0, y: y0, w: Math.max(...rs.map(q => q.x + q.w)) - x0, h: Math.max(...rs.map(q => q.y + q.h)) - y0}, pad = 8;
    hole.className = "hole"; Object.assign(hole.style, {left: r.x - pad + "px", top: r.y - pad + "px", width: r.w + pad * 2 + "px", height: r.h + pad * 2 + "px"});
    hand.style.display = ""; hand.style.left = r.x + r.w / 2 + "px"; hand.style.top = Math.max(0, r.y - 64) + "px";
    // the bubble goes to the side away from the target, so it never covers it
    // (rev m) it stays at the bottom, as the mockup has it, unless the target sits under the bubble's bottom place
    const side = r.x + r.w / 2 < 780 ? "R" : "L", bx = side === "L" ? [0, 780] : [780, 1560];
    const under = r.x < bx[1] && r.x + r.w > bx[0] && r.y + r.h > 500;
    GD.className = "on " + side + (under ? " M" : "");
  };
  setTimeout(() => place(100), 120);
}
let gPlace = null;
/** Whether `el` is fully shown and still: every ancestor opaque, no finite animation or transition running on it or them. */
function settled(el){
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) if (parseFloat(getComputedStyle(n).opacity) < 0.99) return false;
  return !document.getAnimations().some(a => {
    const tg = a.effect && a.effect.target, tm = a.effect && a.effect.getComputedTiming();
    return a.playState === "running" && tg && tm && isFinite(tm.endTime) && tg.contains(el);
  });
}
addEventListener("resize", () => { if (gPlace) setTimeout(gPlace, 60); });
function hideGuide(){ GD.className = ""; gAllow = null; gPlace = null; }
document.addEventListener("click", e => {
  if (!GD.classList.contains("on") || gAllow === null) return;
  if (!e.target.closest(gAllow)) { e.stopPropagation(); e.preventDefault(); }
}, true);
/* The FTUE steps: P.ftue names the step the player is on; each screen shows its line once. */
const STEP = {home: ["home", "#homeFight"], fsel: ["fsel", "#fselSolo"], rivals: ["rivals", "#rivalFight"], fight: ["fight", "#bSpeed"], result: ["result", "#resContinue"]};
const NEXT = {home: "fsel", fsel: "rivals", rivals: "fight", fight: "result", result: "hero", hero: "done"};
AA.afterGo.push(id => {
  hideGuide();
  const P = AA.P; if (!P || !P.ftue || P.ftue === "done") return;
  if (P.ftue === "hero") {
    if (id === "home") guide(GUIDE.hero, "#ibHeroes");
    else if (id === "heroes" || id === "hero") { P.ftue = "done"; AA.persist(); }
    return;
  }
  const s = STEP[P.ftue];
  if (!s || s[0] !== id) return;
  if (id === "fight") { guide(GUIDE.fight, "#bSpeed", {allow: ".ctl"}); setTimeout(() => { if (AA.cur === "fight" && GD.classList.contains("on")) hideGuide(); }, 4200); }
  else guide(GUIDE[id], s[1]);
  P.ftue = NEXT[P.ftue]; AA.persist();
});
AA.guide = guide; AA.hideGuide = hideGuide;

/* ---------------- loading (loading.gd) ---------------- */
const KEEP = [];
AA.screen("load", {music: null,
  build(el){
    el.innerHTML = `<div class="logo">Auto Arena</div><img class="art" src="${ui("girl")}" alt="">
      <div class="ltip" id="ltip"></div><div class="lpct"><span>${esc(t("loading"))}</span> <b id="lpct">0%</b></div><div class="lbar"><i id="lfill"></i></div>
      <div class="ver">${esc(window.AA_REV || "")}</div>`;
  },
  show(){
    const tips = D.shell.tips || [];
    $("#ltip").innerHTML = tips.length ? `<b>${esc(t("tip"))}:</b> ${AA.tb(tips[Math.floor(Math.random() * tips.length)])}` : "";
    const P = AA.P, hs = P ? P.store.save.heroes.map(h => h.base) : (D.shell.starters || []).map(s => s.id);
    const list = [ui("bg"), ui("btn_yellow"), ui("btn_blue"), ui("btn_green"), ui("btn_red"), ui("vs_font"), ui("victory_decor"), ui("bust_umi"),
      ...[...new Set(hs)].flatMap(b => [ui("bust_" + b), ui("avatar_" + b), `a/sp/${b}.webp`])];
    let done = 0, shown = 0;
    const t0 = performance.now();
    const step = () => {
      const curve = 100 * (1 - Math.pow(1 - Math.min(1, (performance.now() - t0) / 2600), 3)); // legacy's 2.6 s ease-out
      shown = Math.max(shown, Math.min(Math.round(curve), Math.round(100 * done / list.length)));
      $("#lfill").style.width = shown + "%"; $("#lpct").textContent = shown + "%";
      if (shown >= 100) { setTimeout(() => { if (AA.cur === "load") AA.go(AA.P ? "home" : "select"); }, 250); return; }
      requestAnimationFrame(step);
    };
    list.forEach(src => { const im = new Image(); KEEP.push(im); im.onload = im.onerror = () => { done++; }; im.src = src; });
    step();
  }});

/* ---------------- the first hero (select.gd, popups/confirm.gd; the approved FTUE mockup's cards) ---------------- */
/** A starter as the save would hold it (its start kit and signature), for the cards and the skill popups. */
const preview = {};
function starterHero(id){
  if (!preview[id]) preview[id] = E.create(G, id, "ppreview", Date.now(), E.seedFrom(1)).save.heroes[0];
  return preview[id];
}
/** The unique skill's name and its one line (the signature's first effect line at the starter's level, else the
 * legacy flavour), as ui.p2-unique shows them. */
function uniqueOf(id){
  const h = starterHero(id), f = AA.base(id).unique || "", sig = AA.sigOf(h);
  const ls = sig ? AA.lines("skill:" + sig.id, sig.level) : [];
  return {name: f ? AA.faceName(f) : "", icon: f ? "skill_" + f : "", lines: ls.length ? ls : [AA.flavour(f)]};
}
/** The select's idle loop (select.gd: each starter idles out of step with the others, facing the camera), `px` tall. */
function idleHtml(id, px){
  const I = D.idle && D.idle[id];
  return I ? AA.idleLoop(id, px / I.fh) : `<div class="fig">${spriteHtml(id, "idle", 1.9)}</div>`;
}
function openUnique(id){
  const h = starterHero(id), req = AA.heroes && AA.heroes.requestOfHero(h, 1, "unique", "select");
  if (req) AA.heroes.skillPopup(req);
}
function openEntry(id, key){
  const h = starterHero(id), req = AA.heroes && AA.heroes.requestOfHero(h, 1, key, "select");
  if (req) AA.heroes.skillPopup(req);
}
AA.screen("select", {
  build(el){
    const st = D.shell.starters || [];
    el.innerHTML = `<div class="sel-t">${esc(t("select_a_new_warrior"))}</div><div class="sel-row">${st.map((s, i) => {
      const u = uniqueOf(s.id), h = starterHero(s.id);
      return `<div class="sel-c sel-s" data-h="${s.id}" style="--i:${i}"><div class="plat"></div><img class="sh" src="${ui("shadow")}" alt="">
        <div class="feet">${idleHtml(s.id, 262)}</div>
        <div class="nm">${esc(s.name)}</div>
        ${u.name ? `<div class="us" data-u="${s.id}"><div class="ub"><img src="${ui("unique_border")}" alt=""><img class="ic" src="${ui(u.icon)}" alt=""></div>
          <div class="ut"><small>${esc(t("skill_unique"))}</small><b>${esc(u.name)}</b>${u.lines.map(l => `<span class="ln">${AA.bb(l)}</span>`).join("")}</div></div>` : ""}
        ${AA.kitOf(h).length ? `<div class="kit">${AA.kitOf(h).map(e => `<img data-k="${AA.keyOf(e)}" src="${ui(AA.entryIcon(AA.keyOf(e)))}" alt="">`).join("")}</div>` : ""}</div>`;
    }).join("")}</div>
      <div class="sel-h">${esc(t("select_warrior_continue"))}</div>`;
    el.addEventListener("click", e => {
      const u = e.target.closest("[data-u]"); if (u) { AA.sfx("tap"); openUnique(u.dataset.u); return; }
      const k = e.target.closest("[data-k]"); if (k) { AA.sfx("tap"); openEntry(k.closest(".sel-c").dataset.h, k.dataset.k); return; }
      const c = e.target.closest(".sel-c"); if (c) { AA.sfx("tap"); confirmPick(c.dataset.h); }
    });
  }});
/** An atlas pose as a positioned div (the fight's sprites, D.sprites[id][pose] = [x, w, h, anchorX, anchorY]). */
function spriteHtml(id, pose, k = 1){
  const S = D.sprites[id]; if (!S) return "";
  const [x, w, h, ax, ay] = S[pose];
  return `<div class="sprite" style="position:absolute;left:${-ax * k}px;top:${-ay * k}px;width:${w * k}px;height:${h * k}px;background:url(a/sp/${id}.webp) ${-x * k}px 0/${S.w * k}px ${S.h * k}px no-repeat"></div>`;
}
AA.spriteHtml = spriteHtml;
function confirmPick(id){
  const s = (D.shell.starters || []).find(x => x.id === id) || {id, name: id}, u = uniqueOf(id);
  // legacy's composition (confirm.gd): the portrait stands on the plate's left end, the name and the unique skill beside it
  const p = AA.popup({title: t("confirm"), w: 760, cls: "cf-pop", body: `<div class="cf-sel"><div class="l">${esc(t("you_have_selected"))}</div>
    <div class="who"><div class="pl"><div class="pn">${esc(s.name)}</div>${u.name ? `<div class="pu" data-u="${id}"><div class="ub"><img src="${ui("unique_border")}" alt=""><img class="ic" src="${ui(u.icon)}" alt=""></div>
      <div class="ut"><b>${esc(u.name)}</b>${u.lines.map(l => `<span class="ln">${AA.bb(l)}</span>`).join("")}</div></div>` : ""}</div><img class="bust" src="${ui("bust_" + id)}" alt=""></div>
    <div class="row"><div class="btn red sm" data-a="no">${esc(t("cancel"))}</div><div class="btn green sm" data-a="yes">${esc(t("select"))}</div></div></div>`});
  const pu = $("[data-u]", p.el); if (pu) pu.onclick = () => { AA.sfx("tap"); openUnique(id); };
  $("[data-a=no]", p.el).onclick = () => p.close();
  $("[data-a=yes]", p.el).onclick = () => {
    AA.sfx("tap"); p.close(true);
    // the FTUE tutorial fight (loop.js tutorial): a seed whose guided first fight has a stripped rival the starter beats
    let seed, store;
    for (let i = 0; i < 512; i++) {
      seed = (crypto.getRandomValues(new Uint32Array(1))[0] ^ Date.now()) >>> 0;
      store = E.create(G, id, "p" + seed.toString(36), Date.now(), E.seedFrom(seed));
      if (!AA.tutorial || AA.tutorial.seedOk(store)) break;
    }
    const player = "p" + seed.toString(36);
    AA.P = {v: AA.SAVE_V, name: generatedName(player), player, store, ftue: "home", speed: 1, active: store.save.heroes[0].id, shift: 0, made: Date.now(), settings: {music: true, sfx: true}};
    AA.persist();
    AA.go("home");
  };
}
/** The name of a player who chose none (account.gd generated_name): "<adjective> <noun>" by the player id's FNV-1a hash. */
function generatedName(player){
  const N = D.shell.names || {}, a = N.adjectives || [], n = N.nouns || [];
  if (!a.length || !n.length) return player;
  let h = 0x811c9dc5;
  for (const c of new TextEncoder().encode(player)) h = Math.imul(h ^ c, 0x01000193) >>> 0;
  return `${a[h % a.length]} ${n[Math.floor(h / a.length) % n.length]}`;
}
AA.generatedName = generatedName;

/* ---------------- the arena: background and crowd ---------------- */
const ARENA = {bg: new Image(), atlas: new Image()};
ARENA.bg.src = "a/arena-bg.webp"; ARENA.atlas.src = "a/crowd-atlas.webp";
for (const im of [ARENA.bg, ARENA.atlas]) im.decode().catch(() => {});
let crowd = null, fbg = null, layer = null;
function crowdOn(){
  if (crowd || !window.ArenaCrowd || !ARENA.bg.complete || !ARENA.atlas.complete || !ARENA.bg.naturalWidth || Q.has("nocrowd")) return;
  crowd = ArenaCrowd.mount(fbg, {bg: ARENA.bg, atlas: ARENA.atlas, meta: D.crowd});
}
/** Mounts (or resizes) the crowd under a hidden fight screen and pauses it: the first paint of the big canvas is the
 * slow part, so it happens behind the VS cover, not on the fight's first frame. */
function crowdWarm(){
  const s = AA.section("fight");
  if (crowd && fbg.width) return;
  s.classList.add("warm");
  if (crowd) crowd.resize(); else { crowdOn(); if (crowd) crowd.pause(); else paintArena(); }
  s.classList.remove("warm");
}
function paintArena(){
  if (!ARENA.bg.naturalWidth) return;
  const c = fbg, w = c.clientWidth, h = c.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const s = Math.max(c.width / 1344, c.height / 756), g = c.getContext("2d");
  g.drawImage(ARENA.bg, (c.width - 1344 * s) / 2, (c.height - 756 * s) / 2, 1344 * s, 756 * s);
}
const cheer = () => { if (crowd) crowd.hype(0.85, 1600); };
const S = () => window.AAS;
const snd = (f, ...a) => { const s = S(); if (s && s[f]) try { s[f](...a); } catch (e) {} };

/* ---------------- VS cover (vs.gd, simplified: the band, both sides, the VS letters, the hold) ---------------- */
let FIGHT = null;
/** Plays a fight log: the VS cover, the duel, then `o.then()`. o: {kind: solo|stage|boss|raid|replay, foeName, meName}. */
AA.playFight = (log, o = {}) => { FIGHT = {log, o}; AA.go("vs"); };
AA.screen("vs", {music: null,
  build(el){ el.className = "scr vs"; },
  show(el){
    const {log, o} = FIGHT, side = tm => log.fighters.filter(f => f.team === tm && !f.companion);
    const fig = (f, foe) => `<img class="vb" src="${ui(f.boss ? "boss_" + f.boss.id : "bust_" + f.hero)}" alt="">`;
    el.innerHTML = `<div class="band"><div class="half me"></div><div class="half foe"></div></div>
      <div class="vside me">${side(0).slice(0, 3).map(f => fig(f)).join("")}<div class="vn">${esc(o.meName || AA.P.name)}</div></div>
      <div class="vside foe">${side(1).slice(0, 3).map(f => fig(f, true)).join("")}<div class="vn">${esc(o.foeName || "")}</div></div>
      <img class="vsl" src="${ui("vs_font")}" alt="VS">`;
    el.classList.remove("go"); void el.offsetWidth; el.classList.add("go");
    AA.sfx("vs");
    const weapons = [...new Set(log.fighters.flatMap(f => (f.loadout && f.loadout.weapons || []).map(w => w.id || w)))];
    snd("prime", weapons);
    const t0 = performance.now();
    setTimeout(() => { crowdWarm(); }, 60);
    setTimeout(() => { if (AA.cur === "vs") AA.go("fight"); }, Math.max(1500, 1500 - (performance.now() - t0)));
  }});

/* ---------------- the duel ---------------- */
let timer = null, speed = 1, units = [], queue = [], fx = null, pos = [], ended = false;
const MARK = `<svg class="mark" viewBox="0 0 40 40"><path d="M6 6l28 28M34 6L6 34" stroke="#f08a1c" stroke-width="8" stroke-linecap="round"/></svg>`;
const SLOTS = [[650, 530], [560, 620], [470, 550], [745, 630], [400, 640]];
const FACE_LEFT = {thorn: true}; // atlases drawn facing left (the boss); everyone else faces right
AA.screen("fight", {music: "battle",
  build(el){
    el.className = "scr";
    el.innerHTML = `<canvas class="bg" id="fbg"></canvas><div class="layer" id="flayer"></div><div class="fhud" id="fhud"></div>
      <div class="ctl"><div class="cbtn" id="bSpeed">x1</div><div class="cbtn" id="bSkip">${esc(t("skip"))} ▸▸</div></div>`;
    fbg = $("#fbg", el); layer = $("#flayer", el);
    $("#bSpeed", el).onclick = () => { AA.sfx("tap"); speed = speed === 1 ? 2 : 1; AA.P.speed = speed; AA.persist(); $("#bSpeed").textContent = "x" + speed; };
    $("#bSkip", el).onclick = () => { AA.sfx("tap"); skip(); };
  },
  show(){ startFight(); },
  hide(){ stopFight(); if (crowd) crowd.pause(); }});
function unitName(f){
  if (f.boss) return D.t["remake.boss." + f.boss.id] || f.boss.id;
  if (f.companion) return f.companion.id === "illusion" ? t("illusion_name") : AA.entryName("companion:" + f.companion.id);
  return AA.heroName(f.hero);
}
function sprKey(f){ return f.boss ? (D.sprites[f.boss.id] ? f.boss.id : "thorn") : f.companion && f.companion.id !== "illusion" ? f.companion.id : f.hero; }
function layout(fighters){
  const n = [0, 0], out = [];
  const order = fighters.map((f, i) => ({f, i})).sort((a, b) => (a.f.companion ? 1 : 0) - (b.f.companion ? 1 : 0) || a.i - b.i);
  for (const {f, i} of order) {
    const s = SLOTS[n[f.team]++] || [520 + 40 * n[f.team], 540];
    out[i] = f.team ? [1560 - s[0], s[1]] : s.slice();
  }
  return out;
}
function startFight(){
  const {log, o} = FIGHT;
  fx = log; ended = false;
  speed = AA.P.speed === 2 ? 2 : 1; $("#bSpeed").textContent = "x" + speed;
  pos = layout(fx.fighters);
  fbg.style.transform = layer.style.transform = "";
  layer.innerHTML = MARK;
  units = fx.fighters.map((f, i) => f.companion && f.companion.cause && f.companion.cause !== "loadout" ? null : makeUnit(i, f, f.hp, pos[i]));
  queue = fx.events.filter(e => e.kind !== "turnStart" && e.kind !== "turnEnd");
  const a = fx.fighters.find(f => f.team === 0 && !f.companion), b = fx.fighters.find(f => f.team === 1 && !f.companion);
  $("#fhud").innerHTML = `<div class="tm"><img src="${ui("avatar_" + a.hero)}" alt="">${esc(o.meName || AA.P.name)}</div>
    <div class="tm foe"><img src="${ui(b && b.boss ? "boss_" + b.boss.id : "avatar_" + (b ? b.hero : a.hero))}" alt="">${esc(o.foeName || "")}</div>`;
  if (crowd && !fbg.width) crowd.resize();
  if (!crowd) { crowdOn(); if (!crowd) paintArena(); }
  if (crowd) { crowd.resume(); crowd.wave(); }
  snd("battleStart");
  timer = setTimeout(step, 400);
}
function makeUnit(i, f, hp, xy){
  const pet = !!(f.companion && f.companion.id !== "illusion"), ghost = !!(f.companion && f.companion.id === "illusion");
  const tall = pet ? 95 : f.boss ? 230 : 150, key = sprKey(f);
  const u = {i, f, name: unitName(f), team: f.team, max: f.hp, hp, x: xy[0], y: xy[1], p: [xy[0], xy[1] + 14, xy[1] - tall], dead: false,
    face: f.team ? -1 : 1, flip: FACE_LEFT[key] ? -1 : 1, dx: 0, dy: 0, key, t: 0};
  const el = document.createElement("div");
  el.className = "unit" + (pet ? " pet" : "") + (ghost ? " ghost" : "") + (f.boss ? " boss" : "");
  el.style.left = u.x + "px"; el.style.top = u.y + "px"; el.style.zIndex = u.y;
  el.innerHTML = `<div class="sh"></div><div class="body"><div class="sprite"></div></div><div class="hp${f.team ? " foe" : ""}"><i style="width:${100 * hp / f.hp}%"></i><span class="nm">${esc(u.name)}</span></div>`;
  layer.appendChild(el);
  u.el = el; u.body = el.querySelector(".body"); u.spr = el.querySelector(".sprite"); u.bar = el.querySelector(".hp"); u.fill = u.bar.firstChild;
  u.atlas = D.sprites[key];
  if (u.atlas) { u.spr.style.backgroundImage = `url(a/sp/${key}.webp)`; u.spr.style.backgroundSize = `${u.atlas.w}px ${u.atlas.h}px`; }
  pose(u, "idle"); place(u);
  return u;
}
function pose(u, p){
  if (!u.atlas || u.pose === p) return;
  const [x, w, h, ax, ay] = u.atlas[p], s = u.spr.style;
  s.left = -ax + "px"; s.top = -ay + "px"; s.width = w + "px"; s.height = h + "px"; s.backgroundPosition = `${-x}px 0`;
  u.pose = p;
}
function place(u){ u.body.style.transform = `scaleX(${u.face * u.flip})`; u.el.style.transform = `translate(${u.dx}px,${u.dy}px)`; }
function actPose(u, p, ms){
  pose(u, p); clearTimeout(u.t);
  u.t = setTimeout(() => { if (!u.dead) pose(u, "idle"); u.dx = u.dy = 0; place(u); }, ms / speed);
}
function stopFight(){ clearTimeout(timer); timer = null; units.forEach(u => u && clearTimeout(u.t)); }
const anchor = u => [u.p[0] + u.dx, u.p[1] + u.dy, u.p[2] + u.dy];
function pop(u, text, cls, dy = 0){
  if (!u || text === "" || text == null) return;
  const a = anchor(u), el = document.createElement("div");
  el.className = "pop " + (cls || ""); el.textContent = text;
  el.style.left = a[0] + "px"; el.style.top = (a[2] - 40 + dy) + "px";
  layer.appendChild(el); setTimeout(() => el.remove(), 1300);
}
function mark(u){ const m = layer.querySelector(".mark"); if (!m || !u) return; if (m.parentNode !== u.el) u.el.appendChild(m); m.style.left = "0px"; m.style.top = (u.p[2] - u.y) + "px"; }
function setHp(u, hp){ if (!u) return; u.hp = Math.max(0, hp); u.fill.style.width = (100 * Math.min(1, u.hp / u.max)) + "%"; }
function flash(u){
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
/** The word duel.gd pops for a source (src: "w:axe", "p:critical", "s:net"): that entry's face name; the generic
 * words come from the texts table (counter, reversal, combo, evasion, block, critical_name). */
function srcName(src){
  if (!src || src === "base" || src === "hand") return "";
  const k = src[0], id = src.slice(2);
  return AA.entryName((k === "w" ? "weapon:" : k === "c" ? "companion:" : "skill:") + id);
}
const kindOf = u => u ? (u.f.boss ? "boss" : u.f.companion && u.f.companion.id !== "illusion" ? "pet" : "hero") : "hero";
const petOf = u => u && u.f.companion ? u.f.companion.id : undefined;
function handle(e){
  const A = units[e.actor], T = units[e.target];
  switch (e.kind) {
    case "spawn": spawn(e); if (e.cause !== "loadout") pop(units[e.fighter], unitName(fx.fighters[e.fighter]), "skill"); return e.cause === "loadout" ? 120 : 500;
    case "draw": mark(A); snd("weapon", "draw", e.weapon); return 300;
    case "drop": snd("weapon", "drop", e.weapon); return 260;
    case "swing": {
      if (!A || !T) return 100;
      mark(A); const r = e.result;
      if (!e.ranged) { A.face = T.x >= A.x ? 1 : -1; A.dx = T.x - A.x - A.face * 78; A.dy = T.y - A.y; place(A); }
      actPose(A, "attack", 420);
      A.el.style.zIndex = 3000; const zA = A; setTimeout(() => { zA.el.style.zIndex = zA.y; }, 420 / speed);
      snd(e.ranged ? "weapon" : "swing", e.ranged ? "throw" : kindOf(A), e.ranged ? e.weapon : (petOf(A) || e.weapon));
      if (e.by === "counter") pop(A, t("counter"), "skill", -88);
      else if (e.by === "reversal") pop(A, t("reversal"), "skill", -88);
      else if (e.combo > 1) pop(A, `${t("combo")} ${e.combo}`, "info", -88);
      if (r.kind === "hit") {
        setHp(T, r.hp); flash(T); actPose(T, "hurt", 340);
        pop(T, "-" + r.damage, r.crit ? "crit" : "");
        if (r.crit) pop(T, t("critical_name"), "info", -40);
        snd("hit", {crit: r.crit, heavy: r.damage >= T.max * 0.25, weapon: e.weapon, pet: petOf(A), boss: !!A.f.boss});
        if (kindOf(T) === "pet") snd("petHurt", petOf(T)); else snd("hurtVoice");
        if (r.crit || r.damage >= T.max * 0.25) cheer();
      } else if (r.kind === "block") { pop(T, srcName(r.src) || t("block"), "miss"); snd("block", e.weapon); }
      else { pop(T, srcName(r.src) || t("evasion"), "miss"); snd("evade"); }
      return 640;
    }
    case "disarm": pop(T, srcName(e.src) || t("remake.disarm"), "info", 34); snd("weapon", "disarm", e.weapon); return 520;
    case "sabotage": pop(T, t("sabotage_name"), "info", 34); return 480;
    case "steal": pop(A, AA.entryName("weapon:" + e.weapon), e.taken ? "skill" : "miss"); snd("weapon", "draw"); return 560;
    case "grip": return 80;
    case "super": mark(A); pop(A, AA.entryName("skill:" + e.skill), "skill", -88); snd("skill", e.skill); cheer(); return 760;
    case "cower":
      if (e.fled) { ko(T); if (T) T.el.classList.add("gone"); }
      else { setHp(T, e.hp); if (T) { flash(T); actPose(T, "hurt", 340); } pop(T, "-" + e.damage); }
      return 560;
    case "charm":
      if (e.taken && T) { T.team = e.team; T.bar.classList.toggle("foe", !!e.team); T.face = e.team ? -1 : 1; place(T); pop(T, t("hypnosis_name"), "skill"); }
      return 760;
    case "stun": return 420;
    case "blast": setHp(T, e.hp); if (T) { flash(T); actPose(T, "hurt", 340); } pop(T, "-" + e.damage); snd("hit", {}); return 560;
    case "snare": pop(T, t("net_name"), "info", 34); snd("skill", "snare"); return 420;
    case "heal": { const U = units[e.fighter]; setHp(U, e.hp); pop(U, "+" + e.amount, "heal"); snd("skill", "tonic"); return 480; }
    case "devour": if (T) T.el.classList.add("gone"); return 600;
    case "headStart": pop(units[e.fighter], t("first_strike_name"), "skill", -88); return 520;
    case "secondWind": pop(units[e.fighter], t("determination_name"), "info", -34); return 300;
    case "lastStand": pop(units[e.fighter], t("survival_name"), "skill", -88); cheer(); return 620;
    case "stubborn": pop(units[e.fighter], t("resistant_name"), "info", 34); return 300;
    case "fade": { const U = units[e.fighter]; if (U) { U.dead = true; U.el.classList.add("gone"); } return 300; }
    case "sweep": mark(A); actPose(A, "attack", 500); snd("swing", "boss"); return 500;
    case "sweepHit": setHp(T, e.hp); if (T) { flash(T); actPose(T, "hurt", 340); } pop(T, "-" + e.damage); snd("hit", {boss: true}); return 260;
    case "rise": { const U = units[e.fighter]; if (U) { U.dead = false; U.max = e.hp; setHp(U, e.hp); pose(U, "idle"); U.bar.classList.remove("dead"); pop(U, t("boss_phase", e.phase), "skill", -88); } snd("bossRise"); cheer(); return 900; }
    case "ko": { const K = units[e.fighter]; ko(K); pop(K, "KO", "ko"); if (kindOf(K) === "pet") snd("petDie", petOf(K)); else snd("dieVoice"); cheer(); return 900; }
    case "end": finish(e); return null;
  }
  return 120;
}
function finish(e){
  if (ended) return; ended = true;
  const lose = units.filter(u => u && u.dead && !u.f.companion && u.team !== e.winner).pop() || units.find(u => u && !u.f.companion && u.team !== e.winner);
  const a = lose ? anchor(lose) : [780, 520, 400];
  fbg.style.transformOrigin = layer.style.transformOrigin = `${a[0]}px ${a[2] + 80}px`;
  fbg.style.transform = layer.style.transform = "scale(1.32)";
  if (e.winner === 0) { cheer(); snd("victory"); } else snd("defeat");
  const then = FIGHT.o.then;
  timer = setTimeout(() => { if (AA.cur === "fight") (then || (() => AA.go("home")))(); }, 1700);
}
function step(){
  timer = null;
  if (!queue.length) return;
  const e = queue.shift(), wait = handle(e);
  if (wait !== null) timer = setTimeout(step, wait / speed);
}
function skip(){
  clearTimeout(timer); timer = null;
  while (queue.length && queue[0].kind !== "end") {
    const e = queue.shift();
    if (e.kind === "spawn") spawn(e);
    if (e.kind === "swing" && e.result.kind === "hit") setHp(units[e.target], e.result.hp);
    if ((e.kind === "cower" && !e.fled) || e.kind === "blast" || e.kind === "sweepHit") setHp(units[e.target], e.hp);
    if (e.kind === "heal") setHp(units[e.fighter], e.hp);
    if (e.kind === "rise" && units[e.fighter]) { const U = units[e.fighter]; U.dead = false; U.max = e.hp; setHp(U, e.hp); pose(U, "idle"); U.bar.classList.remove("dead"); }
    if (e.kind === "ko" || (e.kind === "cower" && e.fled)) ko(units[e.kind === "ko" ? e.fighter : e.target]);
    if ((e.kind === "fade" || e.kind === "devour") && units[e.kind === "fade" ? e.fighter : e.target]) units[e.kind === "fade" ? e.fighter : e.target].el.classList.add("gone");
    if (e.kind === "charm" && e.taken && units[e.target]) { const T = units[e.target]; T.team = e.team; T.bar.classList.toggle("foe", !!e.team); T.face = e.team ? -1 : 1; place(T); }
  }
  units.forEach(u => { if (u && !u.dead) { clearTimeout(u.t); pose(u, "idle"); u.dx = u.dy = 0; place(u); } });
  step();
}

/* ---------------- boot ---------------- */
// Old phase-1 saves kept their FTUE marks: anything past the first fight counts as done.
const P0 = AA.loadProfile();
if (P0 && !["home", "fsel", "rivals", "fight", "result", "hero", "done"].includes(P0.ftue)) { P0.ftue = P0.ftue === "fight" ? "home" : "done"; try { localStorage.setItem(AA.KEY, JSON.stringify(P0)); } catch (e) {} }
AA.FACE_LEFT = FACE_LEFT;
})();
