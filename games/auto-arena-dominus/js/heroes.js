/* Auto Arena web: the heroes module (window.AA.heroes). Screens: heroes (roster.gd + hero_screen.gd), hero (hero_detail.gd),
 * levelup (level_up.gd), fusion (fusion.gd), fusionDone (fusion_done.gd); popups: skill (skill_popup.gd), stats (stats_popup.gd),
 * reset (reset_popup.gd), fusion confirm (fusion_confirm.gd), master level up (master_level_up.gd).
 * Every rect is the Godot screen's own ("x y w h" in % of 1920x1080 under an anchor, ShellKit.place) on the 1560x720 stage;
 * every word is a Godot text key (AA.t); every number is the engine's (AA.act, AA.views.hero, AA.E.*). */
"use strict";
(() => {
const AA = window.AA;
if (!AA) return;
const E = AA.E, G = AA.G, D = AA.D, H = AA.H;
const {t, tb, bb, esc, fmt, ui, $, $$} = AA;
/* A key built at run time (tools/tcheck.cjs only reads literal keys: dynamic ones are checked by __aa.missing()). */
const T = (k, ...a) => AA.t(k, ...a);
const K = 2 / 3, W = 1560;
const RARITIES = AA.RARITIES;
const FILTERS = ["all", ...RARITIES];
const GLOWS = ["epic", "legendary", "mythical"];
const MUTED = "#ffffffb8", WARN = "#ffb347", GREEN = "#3ad100", TAG = "#9fe8ff";
const GAP = '<div class="h-gap"></div>';
/** The hero detail's controls a tap on a popup's dim still reaches (the popup sits over the kit, not over UPGRADE). */
const PASS_DETAIL = ".hbtn[data-b=upgrade],.hbtn[data-b=level_up],.hbtn[data-b=reset],[data-k],[data-b=unique],[data-b=entry_info]";
const TOKEN_OF = {skill: "SKILL_TOKEN", weapon: "WEAPON_TOKEN", companion: "PET_TOKEN"};
const TOKEN_SHORT = {SKILL_TOKEN: "not_enough_token_skill", WEAPON_TOKEN: "not_enough_token_weapon", PET_TOKEN: "not_enough_token_pet"};
const TOKEN_ICON = {SKILL_TOKEN: "token_skill", WEAPON_TOKEN: "token_weapon", PET_TOKEN: "token_pet"};
const TOKEN_PILLS = ["SKILL_TOKEN", "WEAPON_TOKEN", "PET_TOKEN", "GOLD", "GEM"];

/* ---------------- layout: ShellKit.place on the 1560 stage (design 1280x720, inset 0) ---------------- */
function R(rect, a = "LT"){
  const [x0, y0, w0, h0] = rect.split(" ").map(Number);
  const x = x0 * 12.8, y = y0 * 7.2; let w = w0 * 12.8; const h = h0 * 7.2; let l;
  switch (a[0]) {
    case "L": l = x; break;
    case "R": l = W - (1280 - x); break;
    case "S": case "F": l = x; w = W - (1280 - w); break;
    default: l = x - 640 + W / 2;
  }
  return {l, t: y, w, h, css: `left:${l.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;`};
}
/** A legacy rect in px of 1920x1080 as the percentages place() takes. */
const LR = (x, y, w, h) => `${x / 19.2} ${y / 10.8} ${w / 19.2} ${h / 10.8}`;
const px = (x, y, w, h) => `left:${x}px;top:${y}px;width:${w}px;height:${h}px;`;

/* ---------------- small parts ---------------- */
const NINE = {border_20: [23, 29, 25, 24], border_20_part: [23, 22, 23, 3], border_20_part2: [23, 5, 23, 21], border_15: [16, 23, 24, 18],
  white_15_border: [12, 13, 16, 13], outline_green: [25, 28, 26, 26]};
/** A tinted legacy 9-slice filling its parent (ShellNine: the border at 2/3 of the file's pixels). */
function nine(name, tint, cls = "", style = ""){
  const [l, tp, r, b] = NINE[name];
  return `<i class="nn ${cls}" style="background:${tint};-webkit-mask-box-image:url(${ui(name)}) ${tp} ${r} ${b} ${l} fill/${(tp * K).toFixed(1)}px ${(r * K).toFixed(1)}px ${(b * K).toFixed(1)}px ${(l * K).toFixed(1)}px stretch;${style}"></i>`;
}
/** A natural-colour legacy 9-slice (the sprite as it is). */
function nineN(name, cls = "", style = ""){
  const [l, tp, r, b] = NINE[name];
  const w = `${(tp * K).toFixed(1)}px ${(r * K).toFixed(1)}px ${(b * K).toFixed(1)}px ${(l * K).toFixed(1)}px`;
  return `<i class="nn ${cls}" style="border-style:solid;border-width:${w};border-image:url(${ui(name)}) ${tp} ${r} ${b} ${l} fill/${w} stretch;${style}"></i>`;
}
const maskOf = n => `-webkit-mask:url(${ui(n)}) 0 0/100% 100% no-repeat;mask:url(${ui(n)}) 0 0/100% 100% no-repeat;`;
/** A text box at a rect: align jl/jc/jr, class for the font, optional shrink-to-fit. */
function lab(rect, a, cls, text, extra = "", fit = true){
  const r = R(rect, a);
  return `<div class="h-lb ${cls}${fit ? " fit" : ""}" style="${r.css}${extra}"><span>${text}</span></div>`;
}
const img = (n, cls = "", style = "") => `<img class="${cls}" src="${ui(n)}" alt="" draggable="false" style="${style}">`;
const dotAt = (x, y) => `<span class="rdot" style="left:${x}px;top:${y}px;right:auto"></span>`;
/** Stars, `on` of 3 lit (ShellHeroes.stars). */
const stars = (on, w, h, gap) => `<span class="h-stars" style="gap:${gap}px;height:${h}px">${[0, 1, 2].map(i => `<img src="${ui("star")}" alt="" style="width:${w}px;height:${h}px;opacity:${i < on ? 1 : 0.28}">`).join("")}</span>`;
/** An XP bar (ShellBar): the sprite as its track, the same cut at `frac` in cyan, green when `full`. */
function bar(w, h, frac, full, spr = "expbar", track = "#000", text = "", fs = 16){
  const m = maskOf(spr);
  return `<div class="h-xb" style="width:${w}px;height:${h}px"><i style="background:${track};${m}"></i><span style="width:${(w * Math.max(0, Math.min(1, frac))).toFixed(1)}px"><i style="width:${w}px;background:${full ? "#5fff40" : "#6efff9"};${m}"></i></span>${text ? `<b style="font-size:${fs}px">${text}</b>` : ""}</div>`;
}
/** Shrinks a `.fit` label's font until its text fits its box (ShellKit.fit). */
function fitAll(root, again){
  if (!again && document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(() => fitAll(root, true));
  $$(".fit", root).forEach(el => {
    const s = el.firstElementChild; if (!s) return;
    if (el.dataset.fs === undefined) el.dataset.fs = el.style.fontSize;
    el.style.fontSize = el.dataset.fs;
    let fs = parseFloat(getComputedStyle(el).fontSize); const min = fs * 0.55;
    for (let i = 0; i < 40 && s.offsetWidth > el.clientWidth + 1 && fs > min; i++) { fs -= 1; el.style.fontSize = fs + "px"; }
  });
}
/** A scrolling box with a thumb and a fade that shows more lies below (ShellScroll). */
function sbox(rect, a, inner, cls = "", style = ""){
  const r = R(rect, a);
  return `<div class="sbox ${cls}" style="${r.css}${style}"><div class="si">${inner}</div><div class="cue"><i></i></div><div class="more"><img src="${ui("tip_arrow")}" alt=""></div></div>`;
}
function sboxFit(box){
  const si = $(".si", box); if (!si) return;
  const upd = () => {
    const over = si.scrollHeight > si.clientHeight + 2, end = si.scrollTop + si.clientHeight >= si.scrollHeight - 2;
    box.classList.toggle("over", over); box.classList.toggle("end", end);
    const th = $(".cue i", box);
    if (over && th) { const k = si.clientHeight / si.scrollHeight; th.style.height = Math.max(24, k * 100) + "%"; th.style.top = (si.scrollTop / si.scrollHeight * 100) + "%"; }
  };
  si.onscroll = upd; upd(); setTimeout(upd, 60);
}
const sboxAll = root => $$(".sbox", root).forEach(sboxFit);
/** A legacy button (hero_screen.gd legacy_button): colour yellow|blue|red|purple|green, a price row over the label. */
function btn(id, colour, label, rect, a, o = {}){
  const r = R(rect, a);
  const fs = o.fs || 26;
  const sub = o.sub ? `<div class="sub${o.short ? " short" : ""}">${o.sub}</div>` : "";
  const cls = `hbtn ${colour}${o.grey ? " grey" : ""}${o.lock ? " lockl" : ""}${o.hide ? " hid" : ""}`;
  return `<div class="${cls}" data-b="${id}" style="${r.css}"><i class="face"></i><div class="hbd">${o.subBelow ? "" : sub}<div class="bl fit" style="font-size:${fs}px"><span>${label}</span></div>${o.subBelow ? sub : ""}</div>${o.dot ? dotAt(r.w + 10 - 30, -18) : ""}</div>`;
}
const priceHtml = (icon, text, red) => `<img src="${ui(icon)}" alt=""><b${red ? ' class="red"' : ""}>${text}</b>`;
/** The four attribute pills of a hero panel (hero_screen.gd stat_pill/attr_pills). */
function attrPills(x, ys, wh, a, v){
  return AA.ATTRS.map((at, i) => {
    const r = R(`${x} ${ys[i]} ${wh}`, a);
    return `<div class="h-sp" data-stat="${at[0]}" style="${r.css}">${nine("border_15", "rgba(0,0,0,.26)")}<img class="si2" src="${ui(at[1])}" alt=""><span class="tg">${at[2]}</span><span class="vl">${v ? fmt(v.attrs[at[0]] || 0) : ""}</span></div>`;
  }).join("");
}
const infoBtn = (rect, a) => { const r = R(rect, a); return `<div class="h-info" data-b="info" style="${r.css}"><img src="${ui("info")}" alt=""></div>`; };
function powerPill(rect, a, v){
  const r = R(rect, a);
  return `<div class="h-pw" style="${r.css}">${nine("border_15", "#000")}<div class="row"><img src="${ui("battle_point")}" alt=""><b>${v ? fmt(v.power) : ""}</b></div></div>`;
}
const glowImg = (rect, a, rarity) => { const r = R(rect, a); return `<img class="h-glow" src="${ui("rglow_" + (GLOWS.includes(rarity) ? rarity : "epic"))}" alt="" style="${r.css}${GLOWS.includes(rarity) ? "" : "display:none"}">`; };
/** The hero's live model: its idle loop facing the camera (rev m; the 3D model's stand-in), else the fights' idle sprite. */
function model(rect, a, base){
  const r = R(rect, a), S = D.sprites[base];
  const I = D.idle && D.idle[base];
  if (I) { const k = Math.min(1.1, r.h * 0.86 / I.fh, r.w * 0.95 / I.fw); return `<div class="h-model" style="${r.css}"><div class="fg" style="left:50%;top:${(r.h * 0.93).toFixed(1)}px">${AA.idleLoop(base, k)}</div></div>`; }
  if (!S) return `<div class="h-model" style="${r.css}"><img class="bust" src="${ui("bust_" + base)}" alt=""></div>`;
  const [x, w, h, ax, ay] = S.idle;
  const k = Math.min(2.4, r.h * 0.8 / h, r.w * 0.95 / w);
  return `<div class="h-model" style="${r.css}"><div class="fg" style="left:50%;top:${(r.h * 0.9).toFixed(1)}px"><div class="sprite" style="left:${(-ax * k).toFixed(1)}px;top:${(-ay * k).toFixed(1)}px;width:${(w * k).toFixed(1)}px;height:${(h * k).toFixed(1)}px;background-image:url(a/sp/${base}.webp);background-size:${(S.w * k).toFixed(1)}px ${(S.h * k).toFixed(1)}px;background-position:${(-x * k).toFixed(1)}px 0"></div></div></div>`;
}
const shadowImg = (rect, a) => { const r = R(rect, a); return `<img class="h-sh" src="${ui("shadow")}" alt="" style="${r.css}">`; };
/** The unique cell: legacy's unique frame around the base's unique skill icon. */
function uniqueCell(rect, a, base, extra = ""){
  const r = R(rect, a), b = AA.base(base);
  return `<div class="h-uc" data-b="unique" style="${r.css}"><img class="uf" src="${ui("unique_border")}" alt="">${b.unique ? `<img class="ui" src="${ui("skill_" + b.unique)}" alt="" style="left:${r.w * 0.125}px;top:${r.h * 0.13}px;width:${r.w * 0.75}px;height:${r.h * 0.74}px">` : ""}${extra}</div>`;
}
const medalImg = (rect, a, rarity) => { const r = R(rect, a); return `<img class="h-md" src="${ui("medal_" + rarity)}" alt="" style="${r.css}">`; };
const rarLab = (rect, a, rarity, fs = 30) => lab(rect, a, "tt jl", T(rarity), `color:${AA.colour(rarity)};font-size:${fs}px;text-shadow:0 2px 0 rgba(0,0,0,.4);`);

/* ---------------- the hero data the screens read ---------------- */
const heroOf = id => AA.heroById(id);
const viewOf = h => AA.views.hero(h);
const nextOf = h => E.nextClaim(G, h.rarity, h.level);
const xpReady = h => { const n = nextOf(h); return !!n && h.xp >= n.xp; };
const slotsOf = v => v.slots;
/** The roster's cards sorted and filtered (roster.gd listed). */
const listed = f => AA.sortRoster(AA.save().heroes).filter(h => f === 0 || h.rarity === FILTERS[f]);
/** Why UPGRADE on `h`'s entry `key` is refused, as a text key, in legacy's order (account.gd upgrade_block); "" when it can be paid. */
function upgradeBlock(h, key, v){
  v = v || viewOf(h);
  const i = h.kit.findIndex(e => AA.keyOf(e) === key), ev = i >= 0 && v.kit ? v.kit[i] : null;
  if (!ev || !ev.next) return "max_level_item";
  if (ev.stars < ev.next.stars) return "not_enough_star";
  if (AA.wallet(ev.next.code) < ev.next.tokens) return TOKEN_SHORT[ev.next.code] || "not_enough_token_skill";
  if (AA.wallet("GOLD") < ev.next.gold) return "not_enough_gold";
  return "";
}
const anyUpgradable = h => AA.kitOf(h).some(e => !upgradeBlock(h, AA.keyOf(e)));
/** The fusion rule of a rarity ({count, same} or null at the last one). */
const fusionRule = rarity => (AA.rarity(rarity) || {}).fusion || null;
function fusionFits(kept, m){
  const rule = fusionRule(kept.rarity);
  if (!rule || m.id === kept.id || m.rarity !== kept.rarity) return false;
  return rule.same !== "base" || m.base === kept.base;
}
/** The heroes with enough partners for their own rule, as a set of ids (account.gd fusable_ids). */
function fusableIds(){
  const hs = AA.save().heroes, counts = {};
  hs.forEach(e => [e.rarity, `${e.rarity}|${e.base}`].forEach(k => { counts[k] = (counts[k] || 0) + 1; }));
  const out = {};
  hs.forEach(e => {
    const rule = fusionRule(e.rarity); if (!rule) return;
    const key = rule.same !== "base" ? e.rarity : `${e.rarity}|${e.base}`;
    if (counts[key] - 1 >= rule.count - 1) out[e.id] = true;
  });
  return out;
}
/** The text of a description's BBCode lines (a paragraph per entry; a gap between parts). */
const linesHtml = ls => ls.map(l => `<div>${bb(l)}</div>`).join("");
/** ShellHeroes.entry_desc: the weapon class, the flavour, the lines (with the next level's numbers in brackets). */
function entryDesc(key, level, next){
  const n = AA.nameOf(key);
  let out = "";
  if (n.type) out += `<div>${tb(n.type)}</div>${GAP}`;
  out += `<div style="color:${MUTED}">${esc(AA.flavour(n.face || ""))}</div>${GAP}`;
  return out + linesHtml(AA.lines(key, level, next));
}
/** ShellHeroes.unique_desc (decision ui.p2-unique). */
function uniqueDesc(h, ul){
  const b = AA.base(h.base), sig = AA.sigOf(h);
  let out = `<div style="color:${MUTED}">${esc(AA.flavour(b.unique || ""))}</div>${GAP}`;
  out += (sig ? linesHtml(AA.lines("skill:" + sig.id, sig.level)) : `<div>${tb("remake.no_signature")}</div>`) + GAP;
  if (ul < 10) out += `<div style="color:${WARN}">${tb(`next_unique_skill_${ul + 1}`)}</div>${GAP}`;
  return out + `<div style="color:${MUTED}">${tb("unique_skill_not_upgrade")}</div>`;
}
/** Where an attribute's value comes from (ShellHeroes.attr_from). */
function attrFrom(h, v, key){
  const a = v.attrs, points = h.training || {};
  const base = (a.base || {})[key] || 0, worth = (a.worth || {})[key] || 0;
  const parts = [t("remake.attr.from", base)];
  if ((points[key] || 0) > 0) parts.push(t("remake.attr.training", worth, points[key]));
  if (key !== "hp") {
    const skills = (a[key] || 0) - base - worth;
    if (skills !== 0) parts.push(t("remake.attr.hp_skills", (skills > 0 ? "+" : "") + skills));
    return parts.join(" · ");
  }
  const rules = H.attrs || {};
  let out = `${t("remake.attr.hp_points", base + worth)} (${parts.join(" · ")}) · ${t("remake.attr.hp_rule", rules.hpPerPoint || 0, rules.hpPerLevel || 0)}`;
  const skills = a.skillHp || 0;
  if (skills !== 0) out += " · " + t("remake.attr.hp_skills", (skills > 0 ? "+" : "−") + fmt(Math.abs(skills)));
  return out;
}

/* ---------------- popups ---------------- */
function mkPop(cls, html, o = {}){
  const m = document.createElement("div");
  m.className = "pop-m on h-pm " + cls;
  m.innerHTML = html;
  $("#stage").insertBefore(m, $("#toast"));
  let closed = false;
  const close = quiet => { if (closed) return; closed = true; m.remove(); if (!quiet) AA.sfx("close"); if (o.onClose) o.onClose(); };
  m.addEventListener("click", e => {
    if (e.target !== m || o.modal) return;
    const x = e.clientX, y = e.clientY;
    close();
    /* a tap on the dim over a screen control (UPGRADE, LEVEL UP, another kit square) still reaches it: the popup does not hide the button */
    if (o.pass) { const hit = document.elementsFromPoint(x, y).find(n => n.matches && n.matches(o.pass)); if (hit) hit.click(); }
  });
  return {el: m, close};
}
/** The shell's own popup frame (popup.gd frame): border_20 under #142735 and a white-to-grey multiply, the #1f5073 title bar. */
function shellPop(rect, title, body, o = {}){
  const r = R(rect, "CM");
  const p = mkPop("h-sp-pop", `<div class="h-sheet" style="left:${r.l}px;top:${r.t}px;width:${r.w}px;height:${r.h}px">${nine("border_20", "#142735")}${nine("border_20", "linear-gradient(#fff,#989898)", "shade")}
    <div class="bar">${nine("border_20_part", "#1f5073")}<span class="fit"><span>${esc(title)}</span></span></div>${o.noX ? "" : `<div class="xbtn" data-b="x"><i class="face"></i><span>X</span></div>`}<div class="pb">${body}</div></div>`, o);
  const x = $("[data-b=x]", p.el); if (x) x.onclick = () => p.close();
  fitAll(p.el);
  p.sheet = $(".h-sheet", p.el);
  return p;
}
/** The hero's inventory card as legacy's reset popup draws it (reset_popup.gd card). */
function invCard(h, w, hh, level){
  const k = w / 280;
  return `<div class="h-inv" style="width:${w}px;height:${hh}px"><img src="${ui("inv_" + h.rarity)}" alt="" style="left:0;top:0;width:100%;height:100%">
    <img src="${ui("avatar_" + h.base)}" alt="" style="left:${4 * k}px;top:${61 * k}px;width:${272 * k}px;height:${265 * k}px;object-fit:contain">
    <i style="left:0;top:0;width:100%;height:${50 * k}px"></i><i style="left:0;top:${337 * k}px;width:100%;height:${51 * k}px"></i>
    <b style="left:${10 * k}px;top:0;width:${258 * k}px;height:${50 * k}px;font-size:${38 * k}px">Lv.${level}</b>
    <img src="${ui("medal_" + h.rarity)}" alt="" style="left:${110 * k}px;top:${322 * k}px;width:${60 * k}px;height:${60 * k}px"></div>`;
}

/* ================= the roster (screens/roster.gd) ================= */
const CARD = {w: 126, h: 174}, CGAP = {x: 30, y: 22}, LPAD = {x: 12, y: 26};
/** A roster entry's card at 126x174 (roster.gd _card; fusion.gd shares it): frame, portrait, level, XP bar, optional marks. */
function cardHtml(h, o = {}){
  const w = o.w || CARD.w, hh = o.h || CARD.h, k = w / 126;
  const nx = nextOf(h), xp = h.xp || 0, frac = nx ? xp / Math.max(1, nx.xp) : 1, full = !nx || xp >= nx.xp;
  const ready = o.ready !== undefined ? o.ready : AA.claimable(h);
  const bars = o.bar === false ? "" : `<img class="xi${ready ? " hop" : ""}" src="${ui(ready ? "level_up_arrow" : "heroexp")}" alt="" style="left:${6 * k}px;top:${hh - 24 * k}px;width:${24 * k}px;height:${22 * k}px">
    <span class="xbar" style="left:${34 * k}px;top:${hh - 19 * k}px">${bar(w - 42 * k, 11 * k, frac, full, "card_exp_bar", "rgba(0,0,0,.55)")}</span>`;
  return `<div class="h-cd${o.cls ? " " + o.cls : ""}" data-id="${h.id}" style="${o.pos || ""}width:${w}px;height:${hh}px">
    <img class="fr" src="${ui("rank_" + h.rarity)}" alt="">
    <img class="po" src="${ui("avatar_" + h.base)}" alt="" style="left:${2 * k}px;top:${26 * k}px;width:${w - 4 * k}px;height:${hh - 52 * k}px">
    <span class="lv" style="left:${8 * k}px;top:${4 * k}px;font-size:${18 * k}px">Lv.${h.level}</span>${bars}${o.inner || ""}</div>`;
}
const RS = {filter: 0, picked: "", shown: ""};
AA.screen("heroes", {
  build(el){
    el.classList.add("h-scr");
    el.insertAdjacentHTML("beforeend", `<div class="h-fh" data-b="filter" style="${R("1.2 12.8 51.8 7.2", "LT").css}">${nine("border_20_part", "#000")}<span class="fn tt"></span><img class="fa" src="${ui("tip_arrow")}" alt=""><span class="cn"></span></div>
      <div class="h-lb2" style="${R("1.2 20.0 51.8 78.6", "LF").css}">${nine("border_20_part2", "rgba(0,0,0,.33)")}</div>
      <div class="sbox h-list" style="${R("1.2 20.0 51.8 78.6", "LF").css}"><div class="si"><div class="grid"></div></div><div class="cue"><i></i></div><div class="more"><img src="${ui("tip_arrow")}" alt=""></div></div>
      <div class="h-rp"></div>`);
    AA.topbar(el, t("characters"), {back: "home", pills: ["GOLD", "GEM"]});
    el.onclick = e => {
      const f = e.target.closest("[data-b=filter]");
      if (f) { AA.sfx("tap"); RS.filter = (RS.filter + 1) % FILTERS.length; renderRoster(el); return; }
      const c = e.target.closest(".h-cd");
      if (c && c.closest(".h-list")) { AA.sfx("tap"); RS.picked = c.dataset.id; AA.P.active = c.dataset.id; AA.persist(); renderRoster(el); return; }
      const u = e.target.closest("[data-b=unique]"); if (u) { AA.sfx("tap"); openDetail("unique"); return; }
      const i = e.target.closest("[data-b=info]"); if (i) { AA.sfx("tap"); const h = heroOf(RS.shown); if (h) statsPopup(h); return; }
      const g = e.target.closest("[data-b=info_and_upgrade]"); if (g) { AA.sfx("tap"); openDetail(""); }
    };
  },
  show(el, arg){
    arg = arg || {};
    RS.filter = arg.filter || 0;
    RS.picked = arg.hero || arg.id || AA.hero().id;
    renderRoster(el);
  },
});
function openDetail(entry){
  const h = heroOf(RS.shown); if (!h) return;
  AA.go("hero", {id: h.id, entry, filter: RS.filter});
}
function renderRoster(el){
  const list = listed(RS.filter);
  RS.shown = list.some(h => h.id === RS.picked) ? RS.picked : (list[0] ? list[0].id : "");
  $(".fn", el).textContent = t(FILTERS[RS.filter]);
  $(".cn", el).textContent = list.length;
  const fh = $(".h-fh", el), fn = $(".fn", el);
  $(".fa", el).style.left = (40 + fn.offsetWidth + 8) + "px";
  const span = 4 * CARD.w + 3 * CGAP.x, left = (R("1.2 20 51.8 78.6", "LF").w - span) / 2;
  const rows = Math.ceil(list.length / 4);
  const grid = $(".grid", el);
  grid.style.height = (LPAD.y * 2 + rows * CARD.h + Math.max(0, rows - 1) * CGAP.y) + "px";
  grid.innerHTML = list.map((h, i) => cardHtml(h, {pos: `left:${left + (i % 4) * (CARD.w + CGAP.x)}px;top:${LPAD.y + Math.floor(i / 4) * (CARD.h + CGAP.y)}px;`,
    inner: `${h.id === RS.shown ? nine("white_15_border", "#ffdc00", "sel", `inset:-6px;width:${CARD.w + 12}px;height:${CARD.h + 12}px;`) : ""}${AA.claimable(h) ? dotAt(CARD.w + 12 - 30, -12) : ""}`})).join("");
  sboxAll($(".h-list", el));
  const prev = $(".h-list .si", el);
  renderRosterPanel(el);
  fitAll(el);
}
function renderRosterPanel(el){
  const p = $(".h-rp", el), h = heroOf(RS.shown);
  if (!h) { p.innerHTML = ""; return; }
  const b = AA.base(h.base), v = viewOf(h), nx = nextOf(h), xp = h.xp || 0, full = !nx || xp >= nx.xp;
  const rbar = R("71.0 80.8 12.6 3.8", "CM");
  p.innerHTML = `${medalImg("72.6 11.6 2.6 4.6", "CM", h.rarity)}${rarLab("75.7 10.6 21 6", "CM", h.rarity)}
    <div class="h-lb" style="${R("72.6 16.6 25 5.4", "CM").css}"><span class="hn"><b class="tt" style="font-size:27px">Lv.${h.level}</b><b class="nm" style="font-size:24px">${esc(b.name || h.base)}</b></span></div>
    ${lab("58.75 21.7 8.4 4", "LM", "bd jl", `Lv.${v.unique}`, "font-size:21px;text-shadow:0 1px 0 #000;")}${uniqueCell("58.75 25.8 8.4 14.7", "LM", h.base)}
    ${glowImg("65.6 22 23.6 42", "CM", h.rarity)}${shadowImg("70.0 66.4 14.8 6.4", "CM")}${model("68.6 21.0 17.6 48.8", "CM", h.base)}
    ${attrPills(85.5, [26.1, 32.4, 38.6, 45.4], "9.2 4.2", "RM", v)}${infoBtn("89.3 52.5 3.4 5.8", "RM")}${powerPill("68.9 71.4 17.5 7.2", "CM", v)}
    <div class="h-bx" style="${rbar.css}">${bar(rbar.w, rbar.h, nx ? xp / Math.max(1, nx.xp) : 1, full, "expbar", "#000", nx ? `${fmt(xp)} / ${fmt(nx.xp)}` : t("max"), 16)}</div>${img("heroexp", "h-xi", R("82.6 79.4 3.2 5.9", "CM").css)}
    ${btn("info_and_upgrade", "blue", esc(t("info_and_upgrade")), "66.4 86.1 21.9 10.7", "CM", {dot: AA.claimable(h)})}`;
}

/* ================= the hero detail (screens/hero_detail.gd) ================= */
const SQ = 87, SQSTEP = {x: 130, y: 115}, SQUARES = 15;
const DS = {id: "", entry: "", filter: 0, back: null, busy: false, fx: null, flashT0: -1, master: null, flashed: []};
const tintImg = (name, colour, style = "") => `<i class="ti" style="background:${colour};${maskOf(name)}${style}"></i>`;
function detailBack(){
  const b = DS.back;
  if (typeof b === "function") { b(); return; }
  if (typeof b === "string" && b && b !== "heroes" && AA.SCR[b]) { AA.go(b, {hero: DS.id, id: DS.id}); return; }
  AA.go("heroes", {hero: DS.id, filter: DS.filter});
}
AA.screen("hero", {
  build(el){
    el.classList.add("h-scr");
    el.innerHTML = `<div class="h-dc"></div><div class="h-fx"></div><div class="h-flash"></div>`;
    AA.topbar(el, t("character_information"), {back: detailBack, pills: TOKEN_PILLS});
    el.onclick = e => detailClick(el, e);
  },
  show(el, arg){
    arg = arg || {};
    DS.id = arg.id || arg.hero || AA.hero().id; DS.entry = arg.entry && typeof arg.entry === "object" ? AA.keyOf(arg.entry) : (arg.entry || ""); const popKey = arg.entry && typeof arg.entry === "object" ? DS.entry : ""; DS.filter = arg.filter || 0; DS.back = arg.back || null;
    DS.busy = false; DS.fx = null; DS.master = arg.master && arg.master.to > arg.master.from ? arg.master : null; DS.flashT0 = -1;
    $(".h-flash", el).classList.remove("on"); $(".h-fx", el).classList.remove("on");
    if (!heroOf(DS.id)) { AA.go("heroes"); return; }
    renderDetail(el);
    if (popKey) openEntryPopup(DS.entry);
    if (arg.flash && arg.flash.length) flash(el, arg.flash);
    else if (DS.master) showMaster();
  },
  hide(el){ DS.fx = null; DS.flashT0 = -1; },
});
function detailClick(el, e){
  if (DS.flashT0 >= 0 || DS.fx) return;
  const q = s => e.target.closest(s);
  const sq = q("[data-k]"); if (sq) { selectEntry(el, sq.dataset.k, true); return; }
  if (q("[data-b=locked]")) { AA.notice(t("fusion_to_extend_slot")); return; }
  if (q("[data-b=unique]")) { selectEntry(el, "unique", true); return; }
  if (q("[data-b=info]")) { AA.sfx("tap"); const h = heroOf(DS.id); if (h) statsPopup(h); return; }
  if (q("[data-b=entry_info]")) { AA.sfx("tap"); openEntryPopup(DS.entry); return; }
  if (q("[data-b=level_up]")) { onLevelUp(el); return; }
  if (q("[data-b=upgrade]")) { onUpgrade(el); return; }
  if (q("[data-b=reset]")) { onReset(el); }
}
function selectEntry(el, key, popup){
  AA.sfx("tap");
  DS.entry = key;
  renderDetail(el);
  if (popup) openEntryPopup(key);
}
function openEntryPopup(key){
  const h = heroOf(DS.id); if (!h) return;
  const req = requestOfHero(h, viewOf(h).unique, key, "detail");
  if (req) skillPopup(req);
}
/** One kit square (hero_detail.gd _square). */
function squareHtml(h, v, i, e, open){
  const x = (i % 3) * SQSTEP.x, y = Math.floor(i / 3) * SQSTEP.y, pos = px(x, y, SQ, SQ);
  if (!e) {
    if (open) return `<div class="h-sq" style="${pos}"><img src="${ui("white_15")}" alt="" style="opacity:.09"></div>`;
    return `<div class="h-sq lk" data-b="locked" style="${pos}"><img src="${ui("white_15")}" alt="" style="opacity:.09"><img class="lkm" src="${ui("lock")}" alt="" style="left:${(SQ - 30) / 2}px;top:${(SQ - 30) / 2}px;width:30px;height:30px;opacity:.55"></div>`;
  }
  const key = AA.keyOf(e), nm = AA.nameOf(key);
  return `<div class="h-sq" data-k="${key}" style="${pos}"><img src="${ui("white_15")}" alt="" style="opacity:.09">${tintImg("white_15", "#2d0043")}
    <img class="ic" src="${ui(nm.icon || "skill_stat")}" alt="" style="left:5px;top:5px;width:${SQ - 10}px;height:${SQ - 10}px">
    ${key === DS.entry ? nine("white_15_border", "#ff9c00", "sel", `inset:-5px;width:${SQ + 10}px;height:${SQ + 10}px;`) : ""}
    <span class="lv16" style="left:-10px;top:-26px;width:${SQ + 20}px">Lv.${e.level}</span>
    <span class="stw" style="left:${(SQ - 44) / 2}px;top:${SQ - 5 - 13}px">${stars(e.stars, 14, 13, 1)}</span>
    ${!upgradeBlock(h, key, v) ? dotAt(SQ - 20, -8) : ""}</div>`;
}
function renderDetail(el){
  const h = heroOf(DS.id), v = viewOf(h);
  const kit = AA.kitOf(h);
  if (DS.entry !== "unique" && !kit.some(e => AA.keyOf(e) === DS.entry)) DS.entry = kit.length ? AA.keyOf(kit[0]) : "unique";
  const b = AA.base(h.base), nx = v.next, xp = h.xp || 0, total = v.slots.total;
  const unique = DS.entry === "unique";
  const e = unique ? null : h.kit.find(k => AA.keyOf(k) === DS.entry);
  const face = unique ? (b.unique || "") : (AA.nameOf(DS.entry).face || "");
  const level = unique ? v.unique : (e ? e.level : 1);
  const rbar = R("45.9 77.4 11.6 3.5", "CB");
  const gold = AA.wallet("GOLD");
  const lvUpBlock = !nx ? "" : btn("level_up", "yellow", esc(t("level_up")), "38.4 86.3 17.0 11.1", "CB", {sub: priceHtml("gold", fmt(nx.gold)), grey: !(xp >= nx.xp), dot: xp >= nx.xp && gold >= nx.gold});
  const maxLab = nx ? "" : lab("38.4 86.3 17.0 11.1", "CB", "bd jc", esc(t("max_level")), "font-size:27px;color:#ff4949;text-shadow:0 1px 0 #000;");
  const rr = R("56.6 86.6 5.6 10.5", "CB"), canReset = !!v.reset;
  // UPGRADE: price row, greying, dot, Require star (account.gd entry_view / upgrade_block)
  const ev = unique || !e ? null : v.kit[h.kit.indexOf(e)];
  const block = unique ? "" : upgradeBlock(h, DS.entry, v);
  let upBtn = "", req = "";
  if (!unique) {
    const nxt = ev && ev.next;
    const sub = nxt ? priceHtml("gold", fmt(nxt.gold), gold < nxt.gold) + '<span class="gp"></span>' + priceHtml(TOKEN_ICON[nxt.code] || "token_skill", fmt(nxt.tokens), AA.wallet(nxt.code) < nxt.tokens) : "";
    upBtn = btn("upgrade", "yellow", esc(t("upgrade")), "72.3 86.4 19.1 11.1", "RB", {sub: nxt ? sub : `<b>${esc(t("max"))}</b>`, grey: !!block, dot: !block});
    if (nxt) {
      const rq = R("66.9 79.4 30.1 5.6", "RB");
      req = `<div class="h-rq" style="${rq.css}"><div class="fit rl" style="width:${rq.w * 0.58}px;height:${rq.h}px"><span>${esc(t("require_star"))}</span></div><span class="rs" style="left:${rq.w * 0.58 + 12}px;top:${(rq.h - 24) / 2}px">${stars(nxt.stars, 26, 24, 4)}</span></div>`;
    }
  }
  const kitCells = Array.from({length: SQUARES}, (_, i) => squareHtml(h, v, i, kit[i], i < total)).join("");
  const dc = $(".h-dc", $("#s-hero"));
  dc.innerHTML = `
    <div class="h-pn" style="${R("0.7 10.6 34.8 88.0", "LF").css}">${nine("border_20", "rgba(0,0,0,.25)")}</div>
    <div class="h-fh" style="${R("0.7 10.6 34.8 7.0", "LT").css}">${nine("border_20_part", "#000")}<span class="fn tt">${esc(t("all"))}</span><span class="cn">${kit.length}</span></div>
    <div class="h-kit" style="${R("4.1 21.1 27.1 76.0", "LT").css}">${kitCells}</div>
    ${medalImg("45.0 11.0 2.6 4.6", "CT", h.rarity)}${rarLab("48.2 10.2 15 6", "CT", h.rarity)}
    ${lab("44.6 16.2 10.8 4.8", "CT", "bd jc", esc(b.name || h.base), "font-size:24px;")}
    ${lab("36.7 15.0 7.7 3.4", "CT", "bd jc", `Lv.${v.unique}`, "font-size:21px;text-shadow:0 1px 0 #000;")}
    ${uniqueCell("36.7 19.2 7.7 13.1", "CT", h.base, unique ? nine("white_15_border", "#ff9c00", "sel", "inset:-4px;width:calc(100% + 8px);height:calc(100% + 8px);") : "")}
    ${glowImg("38.6 20.0 22.8 40.6", "CM", h.rarity)}${shadowImg("43.0 64.2 14.0 6.4", "CM")}${model("41.0 18.0 18.0 49.6", "CM", h.base)}
    ${attrPills(57.6, [20.3, 25.7, 31.1, 36.5], "8.0 3.6", "CM", v)}${infoBtn("59.0 42.1 3.3 5.8", "CM")}
    <div class="h-pn" style="${R("37.0 73.0 26.0 25.4", "CB").css}">${nine("border_15", "rgba(0,0,0,.25)")}</div>
    ${powerPill("43.1 69.0 13.8 6.6", "CB", v)}
    ${lab("37.6 75.8 7.8 6.4", "CB", "tt jr", `Lv.${h.level}`, "font-size:30px;")}
    <div class="h-bx" style="${rbar.css}">${bar(rbar.w, rbar.h, nx ? xp / Math.max(1, nx.xp) : 1, !nx || xp >= nx.xp, "expbar", "#000", nx ? `${fmt(xp)} / ${fmt(nx.xp)}` : t("max"), 16)}</div>${img("heroexp", "h-xi", R("57.0 75.6 3.0 5.6", "CB").css)}
    ${lab("38.0 81.0 24.0 4.4", "CB", "bd jc", esc(t("remake.slots", v.slots.used, total)), "font-size:22px;")}
    ${lvUpBlock}${maxLab}
    <div class="hbtn red${canReset ? "" : " lockl"}" data-b="reset" style="${rr.css}"><i class="face"></i><img class="ri" src="${ui("reset_icon")}" alt="" style="left:${rr.w * 0.26}px;top:${rr.h * 0.24}px;width:${rr.w * 0.48}px;height:${rr.h * 0.52}px">${canReset ? "" : `<img class="lm" src="${ui("lock")}" alt="">`}</div>
    <div class="h-pn" style="${R("64.5 10.6 34.8 88.0", "RF").css}">${nine("border_20", "rgba(0,0,0,.25)")}</div>
    <div class="h-fh" style="${R("64.5 10.6 34.8 7.0", "RT").css}">${nine("border_20_part", "#000")}<span class="en tt fit"><span>${esc(face ? AA.faceName(face) : "")}</span></span></div>
    <div class="h-big" data-b="entry_info" style="${R("66.9 19.4 8.6 15.1", "RT").css}">${tintImg("white_15", "#2d0043")}<img class="ic" src="${ui(unique ? "skill_" + face : AA.nameOf(DS.entry).icon || "skill_stat")}" alt=""><i class="shine"></i></div>
    ${lab("77.4 20.6 19 6", "RT", "bd jl", esc(t("remake.entry_level", level)), "font-size:30px;color:#2cf6d1;", false).replace("h-lb", "h-lb elv")}
    ${unique ? lab("77.4 27.4 19 4.6", "RT", "bd jl", esc(t("skill_unique")), "font-size:21px;color:#ffd36b;") : `<div class="h-es" style="${R("77.4 27.4 19 4.6", "RT").css}">${stars(e ? e.stars : 1, 26, 24, 4)}</div>`}
    ${sbox("66.9 36.8 30.1 41.8", "RF", `<div class="dt">${unique ? uniqueDesc(h, v.unique) : entryDesc(DS.entry, level, true)}</div>`, "h-desc")}
    ${req}${upBtn}`;
  fitAll(dc);
  sboxAll(dc);
}

/* ---- LEVEL UP, UPGRADE, Reset ---- */
function onLevelUp(el){
  if (DS.busy) return;
  const h = heroOf(DS.id);
  if (!xpReady(h)) { AA.notice(t("not_enough_exp")); return; }
  AA.sfx("tap");
  AA.go("levelup", {hero: DS.id, filter: DS.filter, back: DS.back || undefined});
}
function onUpgrade(el){
  if (DS.busy) return;
  if (DS.entry === "unique") { AA.notice(t("unique_skill_not_upgrade")); return; }
  const h = heroOf(DS.id), block = upgradeBlock(h, DS.entry);
  if (block) { AA.notice(T(block)); return; }
  AA.sfx("tap");
  sendUpgrade(el, DS.entry);
}
/** Sends the upgrade (the refusals in legacy's words come from act); plays the effect, then shows the new level. */
function sendUpgrade(el, key){
  const h = heroOf(DS.id), i = h.kit.findIndex(e => AA.keyOf(e) === key);
  const from = h.kit[i].level, kit = h.kit[i];
  const r = AA.act({kind: "upgrade", hero: DS.id, entry: {kind: kit.kind, id: kit.id}}, {refusals: {}});
  if (!r.ok) { renderDetail(el); return; }
  const up = r.events.find(e => e.kind === "upgraded");
  if (!up) { renderDetail(el); return; }
  playUpgrade(el, key, from, up.level);
}
function onReset(el){
  if (DS.busy || DS.fx) return;
  const h = heroOf(DS.id), v = viewOf(h);
  if (!v.reset) { AA.sfx("warning"); return; }
  AA.sfx("tap");
  resetPopup(h, v);
}
function resetHero(){
  const el = $("#s-hero"), h = heroOf(DS.id);
  const r = AA.act({kind: "reset", hero: DS.id});
  if (r.ok) AA.sfx("get_gold");
  renderDetail(el);
}

/* ---- the upgrade's effect (legacy FxUpgradeSkillSuccess): light 1.28 s, glow 1 s, the level scaled at 1 s and back at 1.5 s ---- */
const UP = {light: 1.28, glow: 1.0, grow: 1.0, shrink: 1.5, step: 0.12, total: 1.62};
function playUpgrade(el, key, from, to){
  AA.sfx("level_up_skill");
  DS.fx = {t0: performance.now(), key, from, to};
  const fx = $(".h-fx", el);
  const big = $(".h-big", el).getBoundingClientRect(), st = $("#stage").getBoundingClientRect(), s = AA.scale || 1;
  const bx = (big.left - st.left) / s, by = (big.top - st.top) / s, bw = big.width / s, bh = big.height / s;
  fx.innerHTML = `<img class="lt" src="${ui("flash_light")}" alt=""><div class="gb" style="${px(bx, by, bw, bh)}"><i></i></div>`;
  fx.classList.add("on");
  $$(".hbtn[data-b=upgrade],.hbtn[data-b=level_up]", el).forEach(b => b.classList.add("grey"));
  $$(".hbtn .rdot", el).forEach(d => d.remove());
  const lt = $(".lt", fx), gl = $(".gb i", fx), elv = $(".elv", el);
  const side = Math.max(bw, bh) * 2.2;
  const tick = () => {
    if (!DS.fx || DS.fx.t0 === undefined) return;
    const ss = (performance.now() - DS.fx.t0) / 1000;
    if (ss >= UP.total) { DS.fx = null; fx.classList.remove("on"); fx.innerHTML = ""; renderDetail(el); return; }
    const lk = Math.min(1, ss / UP.light);
    lt.style.cssText = `left:${bx + bw / 2 - side / 2}px;top:${by + bh / 2 - side / 2}px;width:${side}px;height:${side}px;transform:scale(${0.3 + 1.0 * lk});opacity:${lk >= 1 ? 0 : lk < 0.3 ? lk / 0.3 : 1 - (lk - 0.3) / 0.7}`;
    const gk = Math.min(1, ss / UP.glow), gh = bh * 0.8;
    gl.style.cssText = `width:${bw}px;height:${gh}px;transform:translateY(${bh + (-gh - bh) * gk}px);opacity:${gk >= 1 ? 0 : 1}`;
    const grow = Math.min(1, Math.max(0, (ss - UP.grow) / UP.step)) - Math.min(1, Math.max(0, (ss - UP.shrink) / UP.step));
    if (elv) { elv.style.transformOrigin = "0 50%"; elv.style.transform = `scale(${1 + 0.5 * grow})`; const sp = $("span", elv); if (sp) sp.textContent = t("remake.entry_level", ss >= UP.grow ? DS.fx.to : DS.fx.from); }
    requestAnimationFrame(tick);
  };
  tick();
}

/* ---- the level-up flash (legacy 16): veil, rays, ring, ground glow, light and the gains rising ---- */
const FLASH = 2.3;
function flash(el, lines){
  const f = $(".h-flash", el);
  f.innerHTML = `<i class="veil"></i><img class="rays" src="${ui("rays")}" alt=""><i class="ground"></i><img class="ring" src="${ui("burst")}" alt=""><img class="light" src="${ui("flash_light")}" alt="">
    <div class="gain">${lines.map(l => `<div>${esc(l)}</div>`).join("")}</div>`;
  f.classList.add("on");
  DS.flashT0 = performance.now(); DS.flashed = lines.slice();
  AA.sfx("level_up");
  const m = R("41.0 18.0 18.0 49.6", "CM"), cx = m.l + m.w / 2, top = m.t;
  const place = (n, cx2, cy, sk, a, rot, wide) => {
    const e = $("." + n, f), w = +e.dataset.w, h = +e.dataset.h;
    e.style.cssText = `left:${cx2 - w / 2}px;top:${cy - h / 2}px;width:${w}px;height:${h}px;opacity:${Math.max(0, Math.min(1, a))};transform:${wide ? `scale(${sk},1)` : `scale(${sk})`} rotate(${rot}rad)`;
  };
  [["rays", 640, 640], ["ground", 460, 150], ["ring", 300, 300], ["light", 520, 520]].forEach(([n, w, h]) => { const e = $("." + n, f); e.dataset.w = w; e.dataset.h = h; });
  const gain = $(".gain", f);
  const tick = () => {
    if (DS.flashT0 < 0) return;
    const s = (performance.now() - DS.flashT0) / 1000;
    if (s >= FLASH) { DS.flashT0 = -1; f.classList.remove("on"); if (DS.master) showMaster(); return; }
    const k = s / FLASH;
    $(".veil", f).style.opacity = k < 0.08 ? k / 0.08 : k < 0.8 ? 1 : 1 - (k - 0.8) / 0.2;
    place("rays", cx, top + m.h * 0.5, 0.4 + 0.7 * k, 0.55 * Math.min(1, k / 0.15) * (k < 0.8 ? 0.9 : 0.8 * (1 - (k - 0.8) / 0.2)), 70 * Math.PI / 180 * k);
    const r = Math.min(1, Math.max(0, (s - 0.1) / 1.0));
    place("ring", cx, top + m.h * 0.55, 0.2 + 2.0 * r, s >= 0.1 ? 1 - r : 0, 0);
    const gk = s / 2.2;
    place("ground", cx, top + m.h * 0.97, gk >= 0.2 ? 1 : 0.3 + 0.7 * (gk / 0.2), gk < 0.2 ? gk / 0.2 : gk < 0.8 ? 1 : Math.max(0, 0.9 * (1 - (gk - 0.8) / 0.2)), 0, true);
    const lk = Math.min(1, s / 1.28);
    place("light", cx, top + m.h * 0.5, 0.3 + 1.0 * lk, 0.4 * (lk < 0.3 ? lk / 0.3 * 0.85 : 0.85 * (1 - (lk - 0.3) / 0.7)), 0);
    const g = Math.min(1, Math.max(0, (s - 0.25) / 1.65));
    gain.style.cssText = `left:${cx - 320}px;top:${top + m.h * 0.2 + (40 + (-50 - 40) * g)}px;width:640px;height:${m.h * 0.62}px;opacity:${s < 0.25 ? 0 : g < 0.18 ? g / 0.18 : g < 0.8 ? 1 : 1 - (g - 0.8) / 0.2}`;
    requestAnimationFrame(tick);
  };
  tick();
}

/* ================= the level-up offer (screens/level_up.gd) ================= */
const CARD_R = ["6.3 12.6 26.4 69.3", "36.8 12.6 26.4 69.3", "67.3 12.6 26.4 69.3"], CARD_A = ["LM", "CM", "RM"];
const STEP_S = 0.125, POP_S = 0.21, DET_DELAY = 0.5, DET_FADE = 0.3, WIN = {x: 116, y: 51, s: 106};
const seen = {};
const LS = {hero: "", picked: -1, infos: [], spinOn: false, spinning: false, t0: 0, landed: [], flips: 0, busy: false, filter: 0, back: null, raf: 0};
const ICONS = Object.values(H.names).map(n => n.icon);
/** The offer's cards as the screen writes them (level_up.gd infos). */
function offerInfos(h, v){
  const offer = h.offer, out = [];
  if (!offer) return out;
  out.push({name: T(`remake.attr.${offer.training}`), icon: "skill_stat", level: 0, stars: 0, full: false, training: offer.training});
  (offer.names || []).forEach(c => {
    const key = AA.keyOf(c), at = AA.cardLevel(h, key), n = AA.nameOf(key);
    out.push({name: AA.faceName(n.face || ""), icon: n.icon || "skill_stat", level: at.level, stars: at.stars, full: !at.owned && v.slots.used >= v.slots.total, key});
  });
  return out;
}
/** A Training card's text: what the attribute does, "+n TAG", "TAG before → after" (level_up.gd _write_training). */
function trainingHtml(h, v, attr){
  const at = AA.ATTRS.find(a => a[0] === attr), tag = at[2], g = (v.training || {})[attr] || {gain: 0};
  const gain = g.gain || 0, before = v.attrs[attr] || 0, paint = gain !== 0 ? GREEN : "#ffffff99";
  let out = `<div style="color:${MUTED}">${tb(`remake.attr.${attr}_des`)}</div>${GAP}<div class="trn"><img src="${ui(at[1])}" alt=""><span style="font-size:25px;color:${paint}">+${fmt(gain)} ${tag}</span></div>`;
  out += `<div>${tag} ${fmt(before)} → <span style="color:${gain !== 0 ? GREEN : "#ffffff"}">${fmt(before + gain)}</span></div>`;
  if (gain === 0 && g.rise != null) out += `${GAP}<div style="color:${WARN}">${esc(t("remake.train.later", tag, g.rise))}</div>`;
  return out;
}
function offerCard(i, info, h, v, rect){
  const r = R(rect, CARD_A[i]), w = r.w, hh = r.h;
  const names = info.level > 0 ? `<span class="lvl" style="left:17px;top:8px">Lv.${info.level}</span><span class="stw2" style="right:16px;top:13px">${stars(info.stars, 26, 24, 3)}</span>` : "";
  const note = esc(t("fusion_to_extend_slot"));
  const ph = 12 + 22 * 1.2 + 6 + 17 * 1.25 * 2 + 12;
  return `<div class="h-oc${info.full ? " full" : ""}" data-i="${i}" style="left:${r.l}px;top:${r.t}px;width:${w}px;height:${hh}px">
    ${nine("border_20", "rgba(0,0,0,.39)", "frame")}${nineN("outline_green", "outl")}
    <img class="burst" src="${ui("burst")}" alt="" style="left:89px;top:24px;width:160px;height:160px">
    <div class="win" style="left:${WIN.x}px;top:${WIN.y}px;width:${WIN.s}px;height:${WIN.s}px">${tintImg("white_15", "#2d0043")}<img class="r0" alt=""><img class="r1" alt="">${info.key ? '<span class="look" data-look="' + info.key + '"></span>' : ""}</div>
    <div class="det">${names}<div class="nm fit" style="left:12px;top:165px;width:${w - 24}px;height:42px"><span>${esc(info.name)}</span></div>
      <div class="sbox dsc" style="left:16px;top:210px;width:${w - 32}px;height:${hh - 210 - (info.full ? ph + 24 : 18)}px"><div class="si"><div class="dt">${info.level > 0 ? entryDesc(info.key, info.level) : trainingHtml(h, v, info.training)}</div></div><div class="cue"><i></i></div><div class="more"><img src="${ui("tip_arrow")}" alt=""></div></div></div>
    ${info.full ? `<div class="fullp" style="left:16px;top:${hh - 18 - ph}px;width:${w - 32}px;height:${ph}px"><div class="ms fit"><span>${esc(t("max_slot"))}</span></div><div class="fn2">${note}</div></div>` : ""}</div>`;
}
AA.screen("levelup", {
  build(el){
    el.classList.add("h-scr");
    el.insertAdjacentHTML("beforeend", `<div class="h-cards"></div><div class="h-lbtns"></div>`);
    AA.topbar(el, t("level_up"), {back: () => levelBack(), pills: TOKEN_PILLS});
    el.onclick = e => {
      if (LS.spinning || LS.busy) { const b0 = e.target.closest(".hbtn"); if (b0 || e.target.closest(".h-oc")) return; }
      const lk = e.target.closest("[data-look]");
      if (lk) { e.stopPropagation(); AA.sfx("tap"); offerLook(lk.dataset.look); return; }
      const c = e.target.closest(".h-oc"); if (c) { onCard(el, +c.dataset.i); return; }
      if (e.target.closest(".h-info")) { AA.sfx("tap"); oddsPopup(AA.offerOdds((viewOf(heroOf(LS.hero)).odds || {}).offer)); return; }
      const b = e.target.closest(".hbtn"); if (!b) return;
      if (b.dataset.b === "reroll") onReroll(el);
      else if (b.dataset.b === "reroll_ad") onAdReroll(el);
      else if (b.dataset.b === "select") onSelect(el);
    };
  },
  show(el, arg){
    arg = arg || {};
    LS.hero = arg.hero || arg.id || AA.hero().id; LS.filter = arg.filter || 0; LS.back = arg.back || null; LS.busy = false;
    if (!heroOf(LS.hero) || !heroOf(LS.hero).offer) { AA.notice(t("not_enough_exp")); setTimeout(levelBack, 0); return; }
    renderCards(el, arg.spin !== false);
  },
  hide(el){ cancelAnimationFrame(LS.raf); LS.spinning = false; },
});
/** The odds line of an offer (or of the offer a reset draws) in an information popup: the disclosure sits behind an (i), not on the screen. */
function oddsPopup(text){
  if (!text) return null;
  return shellPop("23.2 28 53.6 44", t("infomation"), `<div class="a rodds big fit" style="${px(30, 80, 626, 190)}"><span>${esc(text)}</span></div>`);
}
function levelBack(){
  const b = LS.back;
  if (typeof b === "function") { b(); return; }
  AA.go("hero", {id: LS.hero, filter: LS.filter, back: b || undefined});
}
function offerKey(h){ const o = h.offer || {}; return `${h.id}:${h.level}:${o.rerolls || 0}:${o.adRerolls || 0}`; }
function renderCards(el, spin){
  const h = heroOf(LS.hero), v = viewOf(h);
  LS.infos = offerInfos(h, v);
  const key = offerKey(h);
  LS.spinOn = spin && !seen[key] && LS.infos.length > 0; LS.spinning = LS.spinOn; seen[key] = true;
  LS.t0 = performance.now(); LS.landed = [!LS.spinOn, !LS.spinOn, !LS.spinOn]; LS.flips = 0; LS.picked = -1;
  $(".h-cards", el).innerHTML = LS.infos.map((info, i) => offerCard(i, info, h, v, CARD_R[i])).join("");
  fitAll(el); sboxAll(el);
  renderLevelButtons(el);
  cancelAnimationFrame(LS.raf);
  if (LS.infos.length) animateSpin(el);
}
function renderLevelButtons(el){
  const h = heroOf(LS.hero), v = viewOf(h);
  const gems = AA.wallet("GEM"), gold = AA.wallet("GOLD");
  const rr = v.reroll, price = rr ? rr.gems : null;
  const adLeft = !!rr && rr.adDone < rr.adMax;
  const nx = v.next, cg = nx ? nx.gold : 0, short = gold < cg;
  const odds = AA.offerOdds((v.odds || {}).offer);
  const selSub = short ? esc(t("remake.need_gold", fmt(cg))) : priceHtml("gold", fmt(cg));
  $(".h-lbtns", el).innerHTML =
    btn("reroll_ad", "blue", esc(t("reroll_skill")), "1.4 84.9 15.0 13.3", "LB", {fs: 22, subBelow: true, sub: `<img src="${ui("ads")}" alt="" style="width:34px;height:22px">`, grey: !adLeft || LS.spinning}) +
    btn("reroll", "blue", esc(t("reroll_skill")), "18.0 84.8 14.9 13.4", "LB", {fs: 22, subBelow: true, sub: price == null ? `<b>${esc(t("max"))}</b>` : `<b>${fmt(price)}</b><img src="${ui("gem")}" alt="">`, grey: price == null || gems < price || LS.spinning}) +
    lab("34.6 84.9 36.8 13.3", "CB", "bd jc hint2", esc(t("warning_level_up")), "font-size:27px;") +
    btn("select", "yellow", esc(t("select_skill")), "72.4 84.9 25.6 13.3", "RB", {sub: selSub, short, grey: LS.picked < 0 || short || LS.spinning}) +
    (odds ? infoBtn("94.6 12.6 3.4 5.8", "RM") : "");
  $$(".h-oc", el).forEach((c, i) => { c.classList.toggle("pick", i === LS.picked); });
  fitAll(el);
}
function offerLook(key){
  const h = heroOf(LS.hero), at = AA.cardLevel(h, key);
  const req = requestOfHero(h, 0, key, "offer");
  if (!req) return;
  if (at.owned) req.compare = at.level; else { req.level = at.level; req.compare = 0; }
  skillPopup(req);
}
function onCard(el, i){
  if (LS.spinning) return;
  if (LS.infos[i].full) { AA.notice(t("max_slot_fusion_to_get_more_slot")); return; }
  LS.picked = i; AA.sfx("choose");
  renderLevelButtons(el);
}
function onReroll(el){
  if (LS.spinning || LS.busy) return;
  const h = heroOf(LS.hero), rr = viewOf(h).reroll, price = rr ? rr.gems : null;
  if (price == null) { AA.notice(t("LIMITED")); return; }
  if (AA.wallet("GEM") < price) { AA.notice(t("not_enough_gem")); return; }
  AA.sfx("tap");
  const r = AA.act({kind: "reroll", hero: LS.hero, payer: "gems"});
  if (r.ok) renderCards(el, true); else renderLevelButtons(el);
}
function onAdReroll(el){
  if (LS.spinning || LS.busy) return;
  const rr = viewOf(heroOf(LS.hero)).reroll;
  if (!(rr && rr.adDone < rr.adMax)) { AA.notice(t("max_reroll_by_ads")); return; }
  AA.sfx("tap"); LS.busy = true;
  AA.fakeAd("levelUp", () => {
    LS.busy = false;
    const r = AA.act({kind: "reroll", hero: LS.hero, payer: "ad"});
    if (r.ok) renderCards(el, true); else renderLevelButtons(el);
  });
}
function onSelect(el){
  if (LS.spinning || LS.busy) return;
  if (LS.picked < 0) { AA.notice(t("warning_level_up")); return; }
  const h = heroOf(LS.hero), v = viewOf(h);
  if (v.next && AA.wallet("GOLD") < v.next.gold) { AA.notice(t("not_enough_gold")); return; }
  AA.sfx("tap");
  const info = LS.infos[LS.picked], before = v.attrs;
  AA.heroes._masterPending = null;
  const r = AA.act({kind: "claim", hero: LS.hero, card: LS.picked});
  if (!r.ok) { renderLevelButtons(el); return; }
  const after = viewOf(heroOf(LS.hero)).attrs;
  const cl = r.events.find(e => e.kind === "claimed");
  const given = cl && cl.entry ? cl.entry : null;
  const lines = [info.level > 0 ? `${info.name} Lv.${given ? given.level : info.level}` : info.name];
  AA.ATTRS.forEach(a => { const d = (after[a[0]] || 0) - (before[a[0]] || 0); if (d !== 0) lines.push(`${a[2]} ${d > 0 ? "+" : "−"}${fmt(Math.abs(d))}`); });
  const master = takeMaster();
  AA.go("hero", {id: LS.hero, entry: info.key || "", flash: lines, filter: LS.filter, master, back: LS.back || undefined});
}
/** The spin (level_up.gd _animate_spin): an icon passes each window every 0.125 s; card n lands after 6n of them. */
function animateSpin(el){
  const cards = $$(".h-oc", el);
  const tick = () => {
    if (!el.classList.contains("on")) return;
    const s = LS.spinOn ? (performance.now() - LS.t0) / 1000 : 99;
    cards.forEach((c, i) => {
      const win = $(".win", c), det = $(".det", c), burst = $(".burst", c);
      const spinning = LS.spinOn && s < STEP_S * 6 * (i + 1);
      const r0 = $(".r0", win), r1 = $(".r1", win), ws = WIN.s;
      if (spinning) {
        const n = Math.floor(Math.max(0, s) / STEP_S), k = (Math.max(0, s) % STEP_S) / STEP_S;
        [r0, r1].forEach((ic, r) => { ic.src = ui(ICONS[(n + r * 7 + i * 13) % ICONS.length] || "skill_stat"); ic.style.cssText = `left:${ws * 0.05}px;top:${ws * (k - r)}px;width:${ws * 0.9}px;height:${ws}px`; });
        det.style.opacity = 0;
        if (i === 2 && n + 1 > LS.flips) { LS.flips = n + 1; AA.sfx("flip"); }
        return;
      }
      if (!LS.landed[i]) { LS.landed[i] = true; AA.sfx("spin_end"); }
      r0.src = ui(LS.infos[i].icon); r0.style.cssText = `left:${ws * 0.05}px;top:0;width:${ws * 0.9}px;height:${ws}px`; r1.style.display = "none";
      const after = LS.spinOn ? s - STEP_S * 6 * (i + 1) : 9;
      const pk = Math.min(1, Math.max(0, after / POP_S));
      win.style.transform = `scale(${1.18 - 0.18 * pk})`;
      const bk = Math.min(1, Math.max(0, after / 0.75));
      burst.style.opacity = 0.9 * (1 - bk); burst.style.transform = `scale(${0.3 + 1.2 * bk})`;
      det.style.opacity = Math.min(1, Math.max(0, (after - DET_DELAY) / DET_FADE));
    });
    if (LS.spinning && s >= STEP_S * 6 * cards.length + DET_DELAY + DET_FADE) { LS.spinning = false; renderLevelButtons(el); }
    if (LS.spinning || (LS.spinOn && s < STEP_S * 6 * cards.length + 1)) LS.raf = requestAnimationFrame(tick);
  };
  tick();
}

/* ================= the fusion picker (screens/fusion.gd) ================= */
const KEPT_SLOT = [1222, 600, 158, 219], MAT_SLOTS = [[1442, 637, 111, 153], [1577, 637, 111, 153]];
const FS = {filter: 0, kept: "", materials: [], busy: false};
const fsNeed = () => { const h = heroOf(FS.kept); const rule = h && fusionRule(h.rarity); return h && rule ? Math.max(0, rule.count - 1) : 0; };
function fusionList(){
  const f = FS.filter;
  return AA.save().heroes.filter(h => f === 0 || h.rarity === FILTERS[f]).sort((a, b) => b.level - a.level || RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity) || (a.base < b.base ? 1 : -1));
}
AA.screen("fusion", {
  build(el){
    el.classList.add("h-scr");
    el.insertAdjacentHTML("beforeend", `<div class="h-fh" data-b="filter" style="${R("1.2 12.8 51.8 7.2", "LT").css}">${nine("border_20_part", "#000")}<span class="fn tt"></span><img class="fa" src="${ui("tip_arrow")}" alt=""><span class="cn"></span></div>
      <div class="h-lb2" style="${R("1.2 20.0 51.8 78.6", "LF").css}">${nine("border_20_part2", "rgba(0,0,0,.33)")}</div>
      <div class="sbox h-list" style="${R("1.2 20.0 51.8 78.6", "LF").css}"><div class="si"><div class="grid"></div></div><div class="cue"><i></i></div><div class="more"><img src="${ui("tip_arrow")}" alt=""></div></div>
      <div class="h-rp"></div><div class="h-tray"></div><div class="h-flights"></div>`);
    AA.topbar(el, t("fusion"), {back: "home", pills: ["GOLD", "GEM"]});
    el.onclick = e => {
      if (FS.busy) return;
      const f = e.target.closest("[data-b=filter]"); if (f) { AA.sfx("tap"); FS.filter = (FS.filter + 1) % FILTERS.length; renderFusion(el); return; }
      const c = e.target.closest(".h-cd[data-id]");
      if (c && c.closest(".h-list")) { fsCard(el, c.dataset.id); return; }
      const sl = e.target.closest("[data-slot]");
      if (sl) { const id = sl.dataset.hero; if (id) fsCard(el, id); return; }
      if (e.target.closest("[data-b=info]")) { const h = heroOf(FS.kept); if (h) { AA.sfx("tap"); statsPopup(h); } return; }
      if (e.target.closest("[data-b=fusion]")) fsFusion(el);
    };
  },
  show(el, arg){
    arg = arg || {};
    FS.filter = arg.filter || 0; FS.kept = ""; FS.materials = []; FS.busy = false;
    const pre = arg.id && heroOf(arg.id);
    if (pre && fusionRule(pre.rarity)) FS.kept = pre.id;
    renderFusion(el);
  },
});
function renderFusion(el){
  if (FS.kept && !heroOf(FS.kept)) FS.kept = "";
  FS.materials = FS.materials.filter(id => heroOf(id) && FS.kept);
  const list = fusionList();
  $(".fn", el).textContent = t(FILTERS[FS.filter]); $(".cn", el).textContent = list.length;
  $(".fa", el).style.left = (40 + $(".fn", el).offsetWidth + 8) + "px";
  const span = 4 * CARD.w + 3 * CGAP.x, left = (R("1.2 20 51.8 78.6", "LF").w - span) / 2, rows = Math.ceil(list.length / 4);
  const dots = FS.kept ? {} : fusableIds(), kept = FS.kept && heroOf(FS.kept);
  const grid = $(".grid", el);
  grid.style.height = (LPAD.y * 2 + rows * CARD.h + Math.max(0, rows - 1) * CGAP.y) + "px";
  grid.innerHTML = list.map((h, i) => {
    let inner = "";
    if (h.id === FS.kept) inner += `<img class="tk" src="${ui("tick")}" alt="" style="left:${(CARD.w - 67) / 2}px;top:57px;width:67px;height:60px">`;
    else if (FS.materials.includes(h.id)) inner += `<img class="tk" src="${ui("tick")}" alt="" style="left:${(CARD.w - 44) / 2}px;top:67px;width:44px;height:39px">`;
    else if (kept && !fusionFits(kept, h)) inner += `<i class="veil"></i><img class="lkv" src="${ui("lock")}" alt="" style="left:${(CARD.w - 36) / 2}px;top:81px;width:36px;height:36px">`;
    if (dots[h.id]) inner += dotAt(CARD.w + 12 - 30, -12);
    return cardHtml(h, {pos: `left:${left + (i % 4) * (CARD.w + CGAP.x)}px;top:${LPAD.y + Math.floor(i / 4) * (CARD.h + CGAP.y)}px;`, ready: false, inner});
  }).join("");
  sboxAll($(".h-list", el));
  renderFusionView(el); renderTray(el); fitAll(el);
}
function renderFusionView(el){
  const h = FS.kept && heroOf(FS.kept), p = $(".h-rp", el);
  let tip;
  if (!h) {
    p.innerHTML = `${glowImg(LR(1255, 230, 453, 454), "CM", "common")}${shadowImg(LR(1340, 712, 284, 69), "CM")}<img class="h-sil" src="${ui("shadow_character")}" alt="" style="${R(LR(1329, 224, 276, 532), "CM").css}">`;
    tip = t("tip_fusion");
  } else {
    const b = AA.base(h.base), v = viewOf(h);
    p.innerHTML = `${glowImg(LR(1255, 230, 453, 454), "CM", h.rarity)}${shadowImg(LR(1340, 712, 284, 69), "CM")}${model(LR(1312, 222, 340, 525), "CM", h.base)}
      ${medalImg(LR(1362, 132, 54, 50), "CM", h.rarity)}${rarLab(LR(1427, 126, 220, 60), "CM", h.rarity, 28)}
      ${lab(LR(1427, 187, 220, 44), "CM", "bd jl", esc(b.name || h.base), "font-size:24px;")}
      ${lab(LR(1215, 190, 200, 44), "CM", "tt jr", `Lv.${h.level}`, "font-size:27px;text-shadow:2px 3px 0 #000;")}
      ${lab(LR(1144, 236, 130, 34), "CM", "bd jc", `Lv.${v.unique}`, "font-size:21px;text-shadow:0 1px 0 #000;")}
      ${uniqueCell(LR(1124, 272, 170, 170), "CM", h.base)}`;
    const ys = [128, 195, 262, 338];
    p.insertAdjacentHTML("beforeend", AA.ATTRS.map((at, i) => { const r = R(LR(1638, ys[i], 180, 45), "RM"); return `<div class="h-sp" style="${r.css}">${nine("border_15", "rgba(0,0,0,.26)")}<img class="si2" src="${ui(at[1])}" alt=""><span class="tg">${at[2]}</span><span class="vl">${fmt(v.attrs[at[0]] || 0)}</span></div>`; }).join("") + infoBtn(LR(1700, 414, 65, 65), "RM"));
    tip = t(`tip_fusion_${h.rarity}`);
  }
  p.insertAdjacentHTML("beforeend", `<div class="h-tip" style="${R(LR(1149, 830, 638, 91), "CM").css}"><span>${bb(tip)}</span></div>`);
}
function renderTray(el){
  const tray = $(".h-tray", el), n = fsNeed();
  const rects = [KEPT_SLOT, ...MAT_SLOTS];
  let html = FS.kept ? `<img class="h-arrow" src="${ui("icon_levelup")}" alt="" style="${R(LR(1392, 690, 42, 48), "CM").css}">` : "";
  rects.forEach((r, i) => {
    if (!(FS.kept && i <= n)) return;
    const id = i === 0 ? FS.kept : (FS.materials[i - 1] || ""), rr = R(LR(...r), "CM"), h = id && heroOf(id);
    html += `<div class="h-slot" data-slot="${i}" data-hero="${id}" style="${rr.css}">${id ? "" : nine("border_15", "rgba(255,255,255,.15)")}${h ? cardHtml(h, {w: rr.w, h: rr.h, bar: false, ready: false, pos: "left:0;top:0;"}) : ""}</div>`;
  });
  html += btn("fusion", "purple", esc(t("fusion")), LR(1302, 928, 332, 131), "CM", {fs: 30});
  tray.innerHTML = html;
}
function fsCard(el, id){
  const e = heroOf(id); if (!e) return;
  if (!FS.kept) {
    if (!fusionRule(e.rarity)) { AA.notice(t("mythical_fusion")); return; }
    AA.sfx("tap"); FS.kept = id; FS.materials = [];
  } else if (id === FS.kept) { AA.sfx("tap"); FS.kept = ""; FS.materials = []; }
  else if (FS.materials.includes(id)) { AA.sfx("tap"); FS.materials = FS.materials.filter(m => m !== id); }
  else if (!fusionFits(heroOf(FS.kept), e)) { AA.notice(t("can_not_use_hero_fusion")); return; }
  else if (FS.materials.length >= fsNeed()) { AA.notice(t("full_slot_require")); return; }
  else {
    AA.sfx("tap");
    const from = $(`.h-list .h-cd[data-id="${id}"]`, el);
    FS.materials.push(id);
    renderFusion(el);
    flyCard(el, e, from, FS.materials.length);
    return;
  }
  renderFusion(el);
}
/** A copy of the grid card flying to its slot (legacy fxMoveCharacter, 0.3 s). */
function flyCard(el, h, from, slot){
  const to = $(`.h-slot[data-slot="${slot}"]`, el); if (!to || !from) return;
  const st = $("#stage").getBoundingClientRect(), s = AA.scale || 1, a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const fl = $(".h-flights", el);
  const node = document.createElement("div");
  node.innerHTML = cardHtml(h, {bar: false, ready: false, pos: "left:0;top:0;"});
  const c = node.firstElementChild;
  c.style.cssText += `;position:absolute;left:${(a.left - st.left) / s}px;top:${(a.top - st.top) / s}px;transform-origin:0 0;z-index:30`;
  fl.appendChild(c);
  const card = $(".h-cd", to); if (card) card.style.visibility = "hidden";
  const dx = (b.left - a.left) / s, dy = (b.top - a.top) / s, k = (b.width / s) / CARD.w;
  const an = c.animate([{transform: "translate(0,0) scale(1)"}, {transform: `translate(${dx}px,${dy}px) scale(${k})`}], {duration: 300, easing: "cubic-bezier(.25,.46,.45,.94)", fill: "forwards"});
  an.onfinish = () => { c.remove(); if (card) card.style.visibility = ""; };
}
function fsFusion(el){
  const n = fsNeed();
  if (!FS.kept || FS.materials.length < n) { AA.notice(t("initiate_ascension")); return; }
  AA.sfx("tap");
  fusionConfirm(heroOf(FS.kept), () => ascend(el));
}
function ascend(el){
  if (FS.busy || !FS.kept) return;
  const id = FS.kept, mats = FS.materials.slice();
  const r = AA.act({kind: "fuse", hero: id, materials: mats});
  if (!r.ok) { FS.kept = ""; FS.materials = []; renderFusion(el); return; }
  const fused = r.events.find(e => e.kind === "fused");
  FS.kept = ""; FS.materials = [];
  AA.go("fusionDone", {event: fused, hero: id, filter: FS.filter});
}
/** The confirm popup over the picker (popups/fusion_confirm.gd). */
function fusionConfirm(h, onAscend){
  const from = h.rarity, to = RARITIES[Math.min(RARITIES.indexOf(from) + 1, RARITIES.length - 1)];
  const old = AA.rarity(from), nw = AA.rarity(to), kk = K;
  const put = (r, inner, cls = "") => `<div class="a ${cls}" style="${px(r[0] * kk, r[1] * kk, r[2] * kk, r[3] * kk)}">${inner}</div>`;
  const row = (i, text, a, b) => { const y = [417, 534][i]; return put([20, y, 262, 125], `<span class="lb35">${esc(text)}:</span>`, "r35") + put([246, y + 15, 247, 91], `<b>${a}</b>`, "n91") + put([552, y + 15, 247, 91], `<b class="g">${b}</b>`, "n91"); };
  const mk = (rr, hh) => cardHtml({...h, rarity: rr}, {w: 197 * kk, h: 273 * kk, bar: false, ready: false, pos: "left:0;top:0;"});
  const body = put([163, 150, 197, 273], mk(from)) + put([666, 150, 197, 273], mk(to)) +
    [[484, 249, 60, 67], [484, 448, 60, 67], [484, 565, 60, 67]].map(r => put(r, `<img src="${ui("icon_levelup")}" alt="">`, "arr")).join("") +
    row(0, t("level_max"), old.levelCap || 0, nw.levelCap || 0) + row(1, t("max_slot"), old.slots || 0, nw.slots || 0) +
    put([367, 672, 295, 107], `<div class="hbtn purple" data-b="ascend" style="left:0;top:0;width:100%;height:100%"><i class="face"></i><div class="hbd"><div class="bl fit" style="font-size:27px"><span>${esc(t("fusion"))}</span></div></div></div>`);
  const p = shellPop("23.18 12.04 53.65 75.93", t("confirm"), body);
  $("[data-b=ascend]", p.el).onclick = () => { AA.sfx("tap"); p.close(true); onAscend(); };
  return p;
}

/* ================= the fusion's success (screens/fusion_done.gd) ================= */
const FD = {t0: 0, raf: 0, event: null, done: false};
AA.screen("fusionDone", {
  music: "menu",
  build(el){
    el.classList.add("h-fd");
    el.onclick = () => {
      if (!FD.done || (performance.now() - FD.t0) / 1000 < 1.3) return;
      AA.sfx("tap"); AA.go("fusion", {filter: FD.filter});
    };
  },
  show(el, arg){
    arg = arg || {};
    const ev = arg.event || {}, from = ev.from || "common", to = ev.to || "rare", h = heroOf(arg.hero) || {base: "", level: 1};
    FD.event = ev; FD.filter = arg.filter || 0; FD.done = false; FD.t0 = performance.now();
    const cells = D.heroic.rarityCells || {};
    const cellEl = (i, cls) => `<div class="cell ${cls}" style="background-image:url(${ui("clr_br")});background-size:${18 * W}px 720px;background-position:${-([1, 4, 7, 10, 13, 16][i] || 1) * W}px 0"></div>`;
    const card = (rar, cls) => { const w = 230 * K, hh = 321 * K, r = R(LR(845, 237, 230, 321), "CM");
      return `<div class="fdcard ${cls}" style="${r.css}"><img src="${ui("inv_" + rar)}" alt="" style="left:0;top:0;width:100%;height:100%"><img class="pt" src="${ui("avatar_" + h.base)}" alt="" style="left:0;top:${45 * K}px;width:${w}px;height:${231 * K}px"><i style="left:0;top:0;width:${w}px;height:${45 * K}px"></i><i style="left:0;top:${276 * K}px;width:${w}px;height:${45 * K}px"></i><b style="left:${6 * K}px;top:0;width:${200 * K}px;height:${45 * K}px;font-size:${39 * K}px">Lv.${h.level}</b><img src="${ui("medal_" + rar)}" alt="" style="left:${(230 - 70) / 2 * K}px;top:${262 * K}px;width:${70 * K}px;height:${70 * K}px"></div>`; };
    const row = (i, label, a, b, y) => `${lab(LR(363, y, 327, 91), "CM", "bd jr", esc(label), `font-size:${40 * K}px;text-transform:uppercase;text-shadow:2px 2px 0 rgba(0,0,0,.5);`)}${lab(LR(691, y, 247, 91), "CM", "bd jc", a, `font-size:${91 * K}px;text-shadow:2px 2px 0 rgba(0,0,0,.5);`)}${lab(LR(997, y, 247, 91), "CM", "bd jc", b, `font-size:${91 * K}px;color:#98f242;text-shadow:2px 2px 0 rgba(0,0,0,.5);`)}<img class="h-arrow" src="${ui("icon_levelup")}" alt="" style="${R(LR(930, y + 16, 60, 67), "CM").css}">`;
    el.innerHTML = `${cellEl(cells[from] || 0, "bo")}${cellEl(cells[to] || 0, "bn")}<div class="pat"></div><img class="lt" src="${ui("flash_light")}" alt="" style="${R(LR(410, -153, 1100, 1100), "CM").css}">
      ${card(from, "co")}${card(to, "cn")}<div class="pnl">${row(0, t("level_max"), ev.capBefore || 0, ev.capAfter || 0, 642)}${row(1, t("max_slot"), ev.slotsBefore || 0, ev.slotsAfter || 0, 777)}</div>
      ${lab(LR(660, 922, 600, 91), "CM", "bd jc hintd", esc(t("tap_to_continue")), `font-size:${40 * K}px;text-shadow:2px 2px 0 rgba(0,0,0,.5);`)}`;
    fitAll(el);
    let played = false;
    cancelAnimationFrame(FD.raf);
    const tick = () => {
      if (!el.classList.contains("on")) return;
      const s = (performance.now() - FD.t0) / 1000;
      const k = Math.min(1, Math.max(0, (s - 0.6) / 0.35));
      const co = $(".co", el), cn = $(".cn", el);
      co.style.display = k < 1 ? "block" : "none"; co.style.transform = `scale(${1 - 0.4 * k})`; co.style.opacity = 1 - k;
      cn.style.display = s >= 0.6 ? "block" : "none";
      const back = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
      cn.style.transform = `scale(${0.6 + 0.4 * back(k)})`;
      $(".bn", el).style.opacity = Math.min(1, Math.max(0, (s - 0.6) / 0.5));
      const lt = $(".lt", el); lt.style.display = s >= 0.6 ? "block" : "none"; lt.style.opacity = 0.8 * Math.min(1, Math.max(0, (s - 0.6) / 0.3)); lt.style.transform = `rotate(${s * 0.5}rad)`;
      const pk = Math.min(1, Math.max(0, (s - 1.0) / 0.3)), pn = $(".pnl", el); pn.style.opacity = pk; pn.style.display = pk > 0 ? "block" : "none";
      const hint = $(".hintd", el); hint.style.display = s >= 1.3 ? "flex" : "none"; FD.done = s >= 1.3;
      const pat = $(".pat", el), o = (s / 14 % 1) * 280 * K * 1.2; pat.style.transform = `translate(${o}px,${o}px) rotate(-20deg)`;
      if (s >= 0.6 && !played) { played = true; AA.sfx("show_card"); }
      FD.raf = requestAnimationFrame(tick);
    };
    tick();
  },
  hide(){ cancelAnimationFrame(FD.raf); },
});

/* ================= the skill popup (popups/skill_popup.gd; mockups/skill-info openSkill) ================= */
// CSS px -> stage px (the canvas's short side is 400 CSS px of them); rev m: 2.2 when the stage is drawn small (a
// phone), so the body text stays near 14 CSS px; the body scrolls when it is taller than the screen
const SKU = () => (AA.scale || 1) < 0.75 ? 2.2 : 1.8;
const plain = s => String(s).replace(/\[[^\]]*\]/g, "");
const GREEN_RE = /\[color=#3ad100\]([^\[]*)\[\/color\]/g;
const greens = s => [...String(s).matchAll(GREEN_RE)];
const KEYWORDS = ["block", "evasion", "counter", "reversal", "combo", "remake.pierce_evade", "remake.pierce_block", "armor", "critical_name", "remake.disarm"];
/** What kind of entry this is (skill_icon.gd kind_of). */
function kindOf(key, sig){
  if (sig) return "unique";
  if (key.startsWith("boss:")) return "boss";
  if (key === "fists") return "passive";
  const n = AA.nameOf(key);
  if (n.kind === "weapon") return "weapon";
  if (n.kind === "companion") return "pet";
  return n.hook === "superPick" ? "super" : "passive";
}
const rimClass = (key, sig) => { const k = kindOf(key, sig); return k === "weapon" ? `k-weapon w-${AA.nameOf(key).type || "regular_weapon"}` : `k-${k}`; };
function iconOf(key, sig, base){
  if (sig) { const f = AA.base(base).unique; if (f) return "skill_" + f; }
  if (key === "fists") return "stat_damage";
  return AA.nameOf(key).icon || "skill_stat";
}
/** The request for entry `key` (or "unique", the signature as the unique skill) of hero `h` (skill_popup.gd request_of_hero); null without one. */
function requestOfHero(h, uniqueLevel, key, ctx){
  const sig = key === "unique";
  let e;
  if (sig) { e = AA.sigOf(h); if (!e) return null; key = AA.keyOf(e); }
  else e = h.kit.find(k => AA.keyOf(k) === key);
  return {key, level: e ? e.level : 1, sig, hero: h.base, unique: sig ? uniqueLevel : 0, who: AA.heroName(h.base), face: "avatar_" + h.base, ctx};
}
const anchorLevel = s => s >= 8 ? 8 : s >= 5 ? 5 : 1;
const starsAt = l => l >= 8 ? 3 : l >= 5 ? 2 : 1;
function compareLine(a, b){
  const va = greens(a), vb = greens(b);
  const norm = s => String(s).replace(GREEN_RE, "#");
  if (va.length !== vb.length || norm(a) !== norm(b)) return `<span class="old">${bb(plain(a))}</span><br>${bb(b)}`;
  let out = "", at = 0;
  va.forEach((m, i) => {
    out += bb(a.slice(at, m.index));
    const v = m[1], w = vb[i][1];
    out += w === v ? bb(m[0]) : `${bb(m[0])} <span class="to">→ ${esc(w)}</span>`;
    at = m.index + m[0].length;
  });
  return out + bb(a.slice(at));
}
function keywordsHtml(html){
  const words = KEYWORDS.map(k => [k, plain(T(k)).trim()]).filter(([k, l]) => l && l !== k).sort((a, b) => b[1].length - a[1].length);
  let out = html;
  words.forEach(([k, l]) => {
    const re = new RegExp("(^|[>\\s])(" + l.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&") + ")(?=$|[<\\s,.;:])");
    out = out.replace(re, (m0, a, w) => `${a}<span class="kw" data-k="${k}">${w}</span>`);
  });
  return out;
}
function skillPopup(req){
  const key = req.key, sig = !!req.sig, kind = kindOf(key, sig), steps = H.maxLevel || 10;
  const level = req.level || 1, mine = sig && req.unique > 0 ? req.unique : level;
  const S = {view: mine, cmp: 0, cmpMode: false};
  if (req.ctx === "offer" && req.compare > 0) { S.view = level; S.cmp = req.compare; S.cmpMode = true; }
  const nm = AA.nameOf(key);
  const linesAt = step => step <= 0 ? [] : sig ? AA.lines(key, anchorLevel(step)) : AA.lines(key, Math.min(step, steps));
  const usesAt = l => { const ls = linesAt(l); if (!ls.length) return 1; const m = greens(ls[ls.length - 1]); return m.length && /^\d+$/.test(m[0][1]) ? +m[0][1] : 1; };
  const firstNumber = ls => { for (const l of ls) { const m = greens(l); if (m.length) return m[0][1]; } return ""; };
  const title = sig ? AA.faceName(AA.base(req.hero).unique || "") : key === "fists" ? t("remake.fists") : AA.faceName(nm.face || "");
  const kindLabel = kind === "unique" ? t("skill_unique") : kind === "weapon" ? t("remake.kind.weapon") : kind === "pet" ? t("remake.kind.companion") : T(`remake.kind.${kind}`);
  const flav = sig ? AA.flavour(AA.base(req.hero).unique || "") : (key === "fists" ? "" : AA.flavour(nm.face || ""));
  const cat = sig ? t("remake.cat.stance") : (kind === "weapon" || key === "fists") ? "" : (nm.category ? T(`remake.cat.${nm.category}`) : "");
  const trigger = () => {
    if (kind === "weapon") return t("remake.trigger.weapon");
    if (kind === "pet") return T(nm.category === "copy" ? "remake.trigger.copy" : "remake.trigger.beast");
    if (kind === "super") {
      let s = t("remake.trigger.super", usesAt(S.view));
      if (["heal", "tame"].includes(nm.effect)) s += " " + t("remake.trigger.super_heal");
      else if (nm.effect === "steal") s += " " + t("remake.trigger.super_steal");
      else if (["cry", "charm"].includes(nm.effect)) s += " " + t("remake.trigger.super_pet");
      return s;
    }
    const hook = nm.hook || "bonus";
    if (hook === "handBonus") return t("remake.trigger.handBonus", plain(T(`remake.when.${nm.when || ""}`)));
    return T(`remake.trigger.${hook}`);
  };
  const p = mkPop("h-skm", `<div class="skp" style="--u:${SKU()}px"><div class="head"><h3>${esc(title)}</h3><span class="kchip ${rimClass(key, sig)}">${esc(kindLabel)}</span><button class="x" data-x>X</button></div><div class="skb"></div></div>`, {pass: req.ctx === "detail" ? PASS_DETAIL : ""});
  const body = $(".skb", p.el);
  p.el.querySelector("[data-x]").onclick = () => p.close();
  const draw = () => {
    const a = linesAt(S.view), b = S.cmpMode && S.cmp > 0 ? linesAt(S.cmp) : [];
    const stars3 = starsAt(sig ? anchorLevel(S.view) : S.view);
    const levelBtn = lv => {
      const cls = ["lb"]; if (lv === S.view) cls.push("view"); if (S.cmpMode && lv === S.cmp) cls.push("cmpb");
      if (lv === mine && (req.who || req.ctx !== "fight")) cls.push("mine");
      const uses = kind === "super" ? usesAt(lv) : 1;
      return `<button class="${cls.join(" ")}" data-lv="${lv}"><b>Lv.${lv}</b><small>${esc(firstNumber(linesAt(lv)) + (uses > 1 ? "×" + uses : ""))}</small></button>`;
    };
    const ranges = [[1, 4], [5, 7], [8, steps]];
    const hint = S.cmpMode ? t("remake.pop.pick_second") : sig ? t("remake.pop.unique_rule") : t("remake.pop.anchors");
    let noteTxt = "";
    if (req.who) noteTxt = req.ctx === "offer"
      ? `${t("remake.pop.now")}: ${req.compare > 0 ? "Lv." + mine : "—"} · ${t("remake.pop.after_pick")}: Lv.${req.compare > 0 ? req.compare : (req.level || 1)}`
      : `${t("remake.pop.this", req.who)}: Lv.${mine}`;
    body.innerHTML = `<div class="top"><div class="left"><div class="big ${rimClass(key, sig)}"><img src="${ui(iconOf(key, sig, req.hero))}" alt=""></div>
      <div class="stars">${[0, 1, 2].map(i => `<img class="${i < stars3 ? "on" : ""}" src="${ui("star")}" alt="">`).join("")}</div><div class="lvl">Lv.${S.view}</div>
      <div class="tags">${cat ? `<span class="tag">${esc(cat)}</span>` : ""}${kind === "super" ? `<span class="tag">×${usesAt(S.view)}</span>` : ""}</div>${kind === "weapon" ? `<div class="wclass">${tb(nm.type || "")}</div>` : ""}</div>
      <div class="right">${flav ? `<div class="flav">${esc(flav)}</div>` : ""}
      ${a.length ? `<div class="skbx fx"><h4>${b.length ? `Lv.${S.view} → Lv.${S.cmp}` : `Lv.${S.view}`}</h4><div class="ls${a.length > 5 && !b.length ? " two" : ""}">${a.map((l, i) => `<div>${keywordsHtml(b.length && b[i] != null ? compareLine(l, b[i]) : bb(l))}</div>`).join("")}</div></div>` : ""}
      <div class="skbx"><h4>${esc(t("remake.trigger.title"))}</h4><div>${esc(trigger())}</div></div></div></div>
      <div class="lvrow"><div class="lvhead"><span>${esc(t("remake.pop.levels"))}</span><em>${esc(hint)}</em><button class="cmp${S.cmpMode ? " on" : ""}" data-cmp>${esc(plain(t("compare")))}</button></div>
      <div class="groups">${ranges.map(([lo, hi], gi) => `<div class="grp"><div class="st">${Array.from({length: gi + 1}, () => `<img src="${ui("star")}" alt="">`).join("")}</div><div class="bs">${Array.from({length: hi - lo + 1}, (_, i) => levelBtn(lo + i)).join("")}</div></div>`).join("")}</div>
      ${noteTxt ? `<div class="mine-note">${req.face ? `<img src="${ui(req.face)}" alt="">` : ""}<span>${esc(noteTxt)}</span></div>` : ""}
      ${sig && req.unique > 0 ? `<div class="unote">${req.unique < 10 ? tb(`next_unique_skill_${req.unique + 1}`) + "<br>" : ""}${tb("unique_skill_not_upgrade")}</div>` : ""}</div>`;
    $$("[data-lv]", body).forEach(bt => { bt.onclick = () => { const lv = +bt.dataset.lv; if (S.cmpMode && lv !== S.view) S.cmp = lv; else { S.view = lv; if (S.cmpMode) S.cmp = 0; } draw(); }; });
    $("[data-cmp]", body).onclick = () => { S.cmpMode = !S.cmpMode; S.cmp = 0; draw(); };
  };
  draw();
  body.addEventListener("click", e => {
    const k = e.target.closest(".kw");
    $$(".tip", body).forEach(x => x.remove());
    if (!k) return;
    const tip = document.createElement("div"); tip.className = "tip";
    tip.innerHTML = `<b>${esc(plain(T(k.dataset.k)))}</b>: ${esc(T(`remake.def.${k.dataset.k.replace(/^remake\./, "")}`))}`;
    body.style.position = "relative";
    const kr = k.getBoundingClientRect(), br = body.getBoundingClientRect(), s = AA.scale || 1;
    tip.style.left = Math.max(4, (kr.left - br.left) / s - 20 + body.scrollLeft) + "px";
    tip.style.top = ((kr.top - br.top) / s + kr.height / s + 4 + body.scrollTop) + "px";
    body.appendChild(tip);
  });
  return p;
}

/* ================= the all-stats popup (popups/stats_popup.gd) ================= */
function statsPopup(h){
  const v = viewOf(h), a = v.attrs;
  const ROW = 30, SUB = 22;
  const sw = R("23.2 9.0 53.6 82.0", "CM").w;
  const col = (sw - 40 - 44 - 28) / 2;
  const row = (key, label, tag, icon, value, sub, stripe, power) => {
    const size = power ? 28 : 21, color = power ? "#ffd200" : "#fff", side = power ? 36 : 30;
    const top = sub ? 3 : 0, hh = sub ? ROW : (power ? 42 : ROW + SUB + 6);
    return `<div class="srow${power ? " pw" : ""}" data-row="${key}" style="height:${power ? 42 : ROW + SUB + 6}px">${stripe ? '<i class="st"></i>' : ""}
      <div class="k" style="${px(20, top, col, hh)}font-size:${size}px;color:${color}"><span>${esc(label)}</span>${tag ? `<em style="font-size:${Math.round(size * 0.72)}px">${tag}</em>` : ""}</div>
      <img src="${ui(icon)}" alt="" style="left:${20 + col + 14 + (44 - side) / 2}px;top:${top + (hh - side) / 2}px;width:${side}px;height:${side}px">
      <div class="v" style="${px(20 + col + 14 + 44 + 14, top, col, hh)}font-size:${size}px;color:${color}">${fmt(value)}</div>
      ${sub ? `<div class="sb fit" style="${px(20, top + ROW, sw - 40, SUB)}"><span>${esc(sub)}</span></div>` : ""}</div>`;
  };
  const rows = row("power", t("power"), "", "battle_point", v.power, "", false, true) +
    AA.ATTRS.map((at, i) => row(at[0], T(`remake.attr.${at[0]}`), at[2], at[1], a[at[0]] || 0, attrFrom(h, v, at[0]), i % 2 === 0, false)).join("") +
    `<div class="snote">${esc(t("remake.attr.worth_note", (H.attrs || {}).halfAt || 0))}</div>`;
  return shellPop("23.2 9.0 53.6 82.0", t("infomation"), `<div class="srows">${rows}</div>`);
}

/* ================= the reset popup (popups/reset_popup.gd) ================= */
function resetPopup(h, v){
  const r = v.reset, k = 67;
  const rows = [["xp", "heroexp", r.xp, "#3ae73d"], ["GOLD", "gold", r.gold, "#fff"]];
  ["SKILL_TOKEN", "WEAPON_TOKEN", "PET_TOKEN"].forEach(c => { const n = (r.tokens || {})[c] || 0; if (n > 0) rows.push([c, TOKEN_ICON[c], n, "#fff"]); });
  const top = k + 62 + (175 - rows.length * 38) / 2;
  const body = `<div class="a" style="${px(20, k + 12, 646, 40)}"><div class="rdes fit"><span>${esc(t("reset_character_des"))}</span></div></div>
    <div class="a" style="${px(150, k + 62, 126, 175)}">${invCard(h, 126, 175, 1)}</div>
    ${rows.map((o, i) => `<img class="a" src="${ui(o[1])}" alt="" style="${px(316, top + i * 38 + 3, 32, 32)}"><div class="a ramt" style="${px(358, top + i * 38, 220, 38)}color:${o[3]}">${o[0] === "xp" ? "" : "+"}${fmt(o[2])}</div>`).join("")}
    ${AA.offerOdds((v.odds || {}).reset) ? `<div class="h-info" data-b="odds" style="${px(584, k + 168, 56, 56)}"><img src="${ui("info")}" alt=""></div>` : ""}
    <div class="hbtn yellow" data-b="reset_confirm" style="${px((686 - 210) / 2, k + 322, 210, 82)}"><i class="face"></i><div class="hbd rrow"><img src="${ui("gem")}" alt=""><b>${fmt(r.gems)}</b></div></div>`;
  const p = shellPop("23.2 12.1 53.6 75.8", t("reset_character"), body);
  const oi = $("[data-b=odds]", p.el); if (oi) oi.onclick = () => { AA.sfx("tap"); oddsPopup(AA.offerOdds((v.odds || {}).reset)); };
  $("[data-b=reset_confirm]", p.el).onclick = () => {
    if (AA.wallet("GEM") < r.gems) {
      p.close(true);
      if (AA.shop && AA.shop.openStore) AA.shop.openStore("reset"); else AA.notice(t("not_enough_gem"));
      return;
    }
    AA.sfx("tap"); p.close(true); resetHero();
  };
  return p;
}

/* ================= the master level-up (popups/master_level_up.gd) ================= */
const MST = {pending: null, timer: 0};
function takeMaster(){ const m = MST.pending; MST.pending = null; clearTimeout(MST.timer); return m; }
function showMaster(){
  const m = DS.master; DS.master = null;
  if (m) masterLevelUp(m.from, m.to, m.paid);
}
/** The master level-up popup: `paid` {code: amount} (a number is the gems), from the level it left to the one it reached. */
function masterLevelUp(from, to, paid){
  if (typeof paid === "number") paid = {GEM: paid};
  paid = paid || {};
  const rings = [["42.19 36.11 15.63 27.78", "rgba(115,84,243,.10)"], ["43.23 37.96 13.54 24.07", "rgba(115,84,243,.25)"], ["44.06 39.44 11.88 21.11", "#734df7"], ["44.79 40.74 10.42 18.52", "#23194c"]];
  const cards = D.heroic.cards || {};
  const codes = Object.keys(paid).filter(c => paid[c] > 0);
  const gem = $(`[data-pill=GEM]`);
  const rr = R("18.85 68.8 62.19 10.37", "CM");
  const p = mkPop("h-mst", `<div class="parts">
    ${[["31.56 17.22 36.77 65.37"], ["34.11 21.76 31.67 56.30"]].map((l, i) => `<i class="light l${i}" style="${R(l[0], "CM").css}background:#a972ff;${maskOf("rays")}"></i>`).join("")}
    ${rings.map((r, i) => `<i class="ring" style="${R(r[0], "CM").css}background:${r[1]};${maskOf("burst")}"></i>`).join("")}
    ${lab("25 12.4 50 15.8", "CM", "bd jc mtl", esc(t("level_up")), `font-size:${100 * K}px;`)}${lab("43.8 42.0 12.3 15.8", "CM", "bd jc mlv", String(to), `font-size:${120 * K}px;`)}
    <div class="mrw" style="${rr.css}">${codes.map(c => `<span class="it" data-code="${c}"><img src="${ui((cards[c] || {}).icon || "token_all")}" alt=""><b>${fmt(paid[c])}</b></span>`).join("")}</div></div>`, {modal: true, onClose: () => { if (gem) AA.pills(); }});
  const t0 = performance.now(); let flying = 0;
  AA.sfx("level_up");
  fitAll(p.el);
  const gemsAfter = AA.wallet("GEM"), pillSpan = gem;
  if (gem && paid.GEM > 0) gem.firstChild.textContent = fmt(gemsAfter - paid.GEM);
  const parts = $(".parts", p.el), lights = $$(".light", p.el), pops = [...$$(".ring", p.el), $(".mlv", p.el)];
  const back = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  const tick = () => {
    if (!p.el.isConnected) return;
    const s = (performance.now() - t0) / 1000;
    lights.forEach((l, i) => { l.style.transform = `rotate(${[18, -12][i] * s}deg)`; });
    const k = Math.min(1, s / 0.4);
    pops.forEach(c => { c.style.transform = `scale(${0.6 + 0.4 * back(k)})`; });
    if (!flying) parts.style.opacity = Math.min(1, s / 0.2);
    requestAnimationFrame(tick);
  };
  tick();
  p.el.onclick = () => {
    if ((performance.now() - t0) / 1000 < 0.5 || flying) return;
    AA.sfx("tap");
    const icon = $('[data-code=GEM] img', p.el);
    if (!gem || !paid.GEM || !icon) { p.close(true); return; }
    flying = 1;
    const st = $("#stage").getBoundingClientRect(), s = AA.scale || 1, a = icon.getBoundingClientRect(), b = $("img", gem).getBoundingClientRect();
    const fly = document.createElement("img"); fly.src = ui("gem"); fly.className = "mfly";
    fly.style.cssText = `left:${(a.left - st.left) / s}px;top:${(a.top - st.top) / s}px;width:${a.width / s}px;height:${a.height / s}px`;
    p.el.appendChild(fly); AA.sfx("get_gems");
    const dx = (b.left + b.width / 2 - a.left - a.width / 2) / s, dy = (b.top + b.height / 2 - a.top - a.height / 2) / s;
    const t1 = performance.now(), dur = 700;
    parts.style.transition = "opacity .3s"; parts.style.opacity = 0;
    const go = () => {
      const f = Math.min(1, (performance.now() - t1) / dur), e = f * f * (3 - 2 * f);
      fly.style.transform = `translate(${dx * e}px,${dy * e}px) scale(${1 - 0.5 * e})`;
      gem.firstChild.textContent = fmt(gemsAfter - paid.GEM + Math.round(paid.GEM * Math.max(0, (f - 0.5) * 2)));
      if (f < 1) requestAnimationFrame(go); else { p.close(true); AA.pills(); }
    };
    go();
  };
  return p;
}
AA.onAct.push((r, ask) => {
  if (!r.master || !(r.master.to > r.master.from)) return;
  const paid = {};
  try { E.masterPay(G, r.master.from, r.master.to).ops.forEach(o => { if (o.delta > 0) paid[o.code] = (paid[o.code] || 0) + o.delta; }); } catch (e) { /* the level pays no wallet ops */ }
  MST.pending = {from: r.master.from, to: r.master.to, paid};
  clearTimeout(MST.timer);
  MST.timer = setTimeout(() => { const m = takeMaster(); if (m) masterLevelUp(m.from, m.to, m.paid); }, 80);
});

/* ================= exports ================= */
AA.dots = AA.dots || {};
AA.dots.heroes = () => AA.save().heroes.some(h => AA.claimable(h));
AA.dots.fusion = () => Object.keys(fusableIds()).length > 0;
AA.heroes = {
  _ds: DS,
  stats: id => { const h = heroOf(id); if (h) return statsPopup(h); },
  requestOfHero, skillPopup, statsPopup, masterLevelUp, resetPopup, fusionConfirm,
  upgradeBlock, anyUpgradable, fusionRule, fusionFits, fusableIds, listed, cardHtml, entryDesc, uniqueDesc, kindOf, attrFrom,
  openRoster: arg => AA.go("heroes", arg), openDetail: (id, entry, back) => AA.go("hero", {id, entry: entry || "", back}),
  openLevelUp: (id, back) => AA.go("levelup", {hero: id, back}), openFusion: id => AA.go("fusion", {id}),
  get _masterPending(){ return MST.pending; }, set _masterPending(v){ MST.pending = v; },
};
})();
