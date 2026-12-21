/* Auto Arena web: the shop module (window.AA.shop). Screens: heroic, reveal, boxOffer, store, firstGift, inventory, library.
 * Each mirrors its Godot script (client-godot/shell/screens/*.gd: heroic, reveal, box_offer, store, first_purchase_gift,
 * inventory, library; popups/shop_info_popup.gd, open_store_popup.gd; helpers shop.gd, store.gd, items.gd). Every rule and
 * number comes from the engine (AA.act, AA.views, AAE.packageViews, the game config); every word from the shell's texts
 * (AA.t) or the shell JSON in AAD (heroic, store, inventory, library). Layout: each screen is drawn in Godot's legacy
 * 1920x1080 px inside a layer scaled by 2/3 (`.lg`), anchored left (l), centre (c) or right (r) of the 1560x720 stage,
 * which is how the Godot layout anchors ("LT", "CM", "RT") act on a wider canvas. */
"use strict";
(() => {
const AA = window.AA, E = AA.E, G = AA.G, D = AA.D;
if (!AA || !E) return;
const {t, tb, bb, esc, fmt, ui} = AA;
const K = 2 / 3;
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];

/* ---------------- drawing helpers (legacy px) ---------------- */
const L = (c, inner, st) => `<div class="lg ${c}"${st ? ` style="${st}"` : ""}>${inner}</div>`;
const A = (x, y, w, h, cls, inner, st) => `<div class="a ${cls || ""}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${st || ""}">${inner || ""}</div>`;
const IMG = (n, x, y, w, h, cls, st) => `<img class="a ${cls || ""}" src="${ui(n)}" alt="" draggable="false" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${st || ""}">`;
/** A text box: o.size legacy px, o.title (title face) / body, o.align l|c|r, o.up, o.sh (shadow), o.ol (outline), o.fit (shrink to the width). */
function X(x, y, w, h, txt, o = {}){
  const cls = ["a", "tx", o.title ? "tt" : "bd", o.align === "l" ? "al" : o.align === "r" ? "ar" : "", o.up ? "up" : "", o.sh ? "sh" : "", o.ol ? "ol" : "", o.wrap ? "wr" : "", o.cls || ""].join(" ");
  return `<div class="${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;font-size:${o.size || 30}px;${o.color ? `color:${o.color};` : ""}"${o.fit ? ' data-fit="1"' : ""}${o.attr ? " " + o.attr : ""}><span>${o.html ? txt : esc(txt)}</span></div>`;
}
/** A sprite-faced button (btn_yellow, btn_red, ...) with its label or inner html. */
const BTN = (x, y, w, h, sprite, inner, attr, cls) => `<div class="a bt sb ${cls || ""}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background-image:url(${ui(sprite)})" ${attr || ""}>${inner || ""}</div>`;
/** A button's label: title face, upper-case, shrunk to the button's width. */
const LBL = (text, size, cls) => `<b class="tt up sh ${cls || ""}" data-fit="1" style="font-size:${size}px"><span>${esc(text)}</span></b>`;
const grad = (keys, dir) => `linear-gradient(${dir},${keys.map(k => `rgb(${k[1].map(v => Math.round(v * 255)).join(",")}) ${(k[0] * 100).toFixed(2)}%`).join(",")})`;
/** Shrinks every [data-fit] text until it fits its box's width (Godot ShellKit.fit). */
function fit(root){
  $$("[data-fit]", root).forEach(el => {
    const s = el.firstElementChild; if (!s) return;
    if (!el.dataset.fs) el.dataset.fs = parseFloat(el.style.fontSize) || 30;
    let sz = +el.dataset.fs, n = 0; el.style.fontSize = sz + "px";
    while (s.offsetWidth > el.clientWidth + 0.5 && sz > 9 && n++ < 90) { sz *= 0.97; el.style.fontSize = sz + "px"; }
  });
}
/** The largest font size from `max` down to 60% at which the text's lines fit the box's height (ShellShop.fit_block). */
function fitBlock(el, max){
  let s = max; el.style.fontSize = s + "px";
  while (s > max * 0.6 && el.scrollHeight > el.clientHeight + 1) { s -= 0.5; el.style.fontSize = s + "px"; }
}
const refit = el => { fit(el); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => fit(el)); };
const rdot = (x, y, cls) => `<img class="a rdot-l ${cls || ""}" src="${ui("red_dot")}" alt="" style="left:${x}px;top:${y}px">`;
const dotBtn = (on, x, y) => on ? rdot(x, y) : "";
/** Runs `fn` for a click on a [data-a] inside `el`; a drag that moved more than 4 px swallows the click. */
function delegate(el, fn){ el.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (b && el.contains(b) && !b.classList.contains("off") && !(el._dragged)) { el._dragged = false; fn(b.dataset.a, b, e); } el._dragged = false; }); }
const goThen = then => { if (typeof then === "function") then(); else if (then && then.go) { AA.go(then.go, then.args); } else AA.go("home"); };

/* ---------------- the rarity colour cells (clr_br) behind the reveal and the offer ---------------- */
const CELL_FALLBACK = ["#9a8cc0", "#6fbf3a", "#2f86e0", "#b24fd6", "#f19a38", "#e24a4a"];
const CELL_X = [1, 4, 7, 10, 13, 16];
let cellGrad = null, cellLoading = false;
function paintCells(){
  $$("[data-cell]").forEach(el => { const i = +el.dataset.cell; el.style.background = cellGrad && cellGrad[i] ? cellGrad[i] : CELL_FALLBACK[i] || CELL_FALLBACK[0]; });
}
function loadCells(){
  if (cellGrad || cellLoading) return; cellLoading = true;
  const im = new Image();
  im.onload = () => {
    try {
      const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
      const g = c.getContext("2d"); g.drawImage(im, 0, 0);
      cellGrad = CELL_X.map(x => {
        const stops = []; for (let y = 0; y <= 1080; y += 60) { const d = g.getImageData(x, Math.min(1079, y), 1, 1).data; stops.push(`rgb(${d[0]},${d[1]},${d[2]}) ${(y / 1080 * 100).toFixed(1)}%`); }
        return `linear-gradient(180deg,${stops.join(",")})`;
      });
    } catch (e) { cellGrad = []; }
    paintCells();
  };
  im.src = ui("clr_br");
}
const cellOf = rarity => (D.heroic.rarityCells || {})[rarity] || 0;
const backdrop = cell => `<div class="bd-cell" data-cell="${cell}"></div><div class="bd-pat"></div>`;

/* ---------------- the shop's data (shop.gd) ---------------- */
const HE = D.heroic;
let PK = null;
const pkg = id => { if (!PK) PK = new Map(E.packageViews(G).map(p => [p.id, p])); return PK.get(id); };
const infoHead = payer => (HE.info[payer] || {}).head || "";
const infoOdds = payer => (HE.info[payer] || {}).odds || "";
const heroPack = kind => HE.hero.find(p => p.info === kind) || {};
const boxLook = box => HE.boxes.find(b => b.box === box) || {};
const trackSteps = track => HE.tracks[track] || [];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const cardName = c => c.kind === "hero" || c.kind === "overflow" ? cap(AA.heroName(c.base)) : ((HE.cards[c.code] || {}).name || "");
const flipSound = c => c.kind !== "hero" ? "" : c.rarity === "rare" ? "show_card_green" : c.rarity === "elite" ? "show_card_blue" : "show_card";
const revealOf = events => {
  const cards = [], milestones = [];
  for (const e of events || []) {
    if (e.kind === "purchased" || e.kind === "questClaimed" || e.kind === "crafted") cards.push(...(e.cards || []));
    else if (e.kind === "milestonePaid") milestones.push({track: e.track, step: e.step, cards: e.cards || []});
  }
  return {cards, milestones};
};
const finished = events => (events || []).filter(e => e.kind === "questFinished").map(e => ({quest: e.quest, arena: e.arena}));
const opened = events => { const e = (events || []).find(x => x.kind === "arenaOpened"); return e ? e.arena : 0; };
const questText = (id, arena) => {
  for (const a of D.shell.arenas) for (const q of a.list) if (q.id === id) return t(q.text).replace("{0}", fmt(q.count)).replace("{1}", String(arena));
  return "";
};
const cardsOf = (events, kinds) => (events || []).filter(e => kinds.includes(e.kind)).flatMap(e => e.cards || []);
const hasHeroes = cards => cards.some(c => c.kind === "hero" || c.kind === "overflow");

/** A reveal card (ShellShop.card) at legacy 280x388. */
function card(c, tag){
  const s = IMG, hero = c.kind === "hero";
  let h = "";
  const strips = A(0, 0, 280, 50, "cstrip") + A(0, 337, 280, 51, "cstrip");
  if (hero) {
    h += s("rank_" + c.rarity, 0, 0, 280, 388) + `<img class="a" src="${ui("avatar_" + c.base)}" alt="" draggable="false" style="left:4px;top:61px;width:272px;height:265px;object-fit:contain">`;
    h += strips + IMG("medal_" + c.rarity, 215, tag ? 102 : 52, 60, 60, "", "object-fit:contain");
  } else {
    const look = HE.cards[c.code] || {};
    h += s(look.back || "inv_common", 0, 0, 280, 388) + `<img class="a" src="${ui(look.icon || "token_all")}" alt="" draggable="false" style="left:60px;top:128px;width:156px;height:133px;object-fit:contain">`;
    h += strips;
    if (c.kind === "overflow") h += X(8, 285, 264, 44, t("remake.shop.overflow"), {size: 22.5, color: "#ffb347", sh: 1, fit: 1});
  }
  h += X(11, 0, 258, 50, cardName(c), {size: 35, fit: 1});
  h += X(11, 337, 258, 51, "X" + fmt(hero ? 1 : c.amount || 1), {size: 45, sh: 1, fit: 1, cls: "cnt"});
  if (tag) h += A(0, 50, 280, 48, "rib", "") + X(8, 50, 264, 48, tag, {size: 32, color: "#ffd200", fit: 1});
  return `<div class="sc" style="width:280px;height:388px">${h}</div>`;
}
/** A face-down card (ShellShop.card_back). */
function cardBack(rarity){
  return `<div class="sc" style="width:280px;height:388px">${IMG("inv_" + rarity, 0, 0, 280, 388)}${A(0, 0, 280, 50, "cstrip")}${A(0, 337, 280, 51, "cstrip")}${X(0, 100, 280, 190, "?", {size: 168, sh: 1, cls: "qm"})}</div>`;
}
const backRarity = c => c.kind === "hero" ? c.rarity : String(((HE.cards[c.code] || {}).back || "inv_common")).replace("inv_", "");

/* ---------------- info popups (popups/shop_info_popup.gd) ---------------- */
const PICS = {shop_common_pack: [688, 256, 243, 369], shop_mega_pack: [688, 256, 243, 369], box_small: [561, 198, 552, 447], box_big: [571, 161, 533, 483], box_huge: [535, 213, 566, 436], frag_common: [690, 270, 240, 257], frag_rare: [690, 270, 240, 257], frag_elite: [690, 270, 240, 257]};
function infoPopup(text, picture){
  const p = AA.popup({title: t("infomation"), w: 687, h: 547, cls: "si", body: `<div class="si-t" style="${picture ? "width:" + 596 * K + "px" : ""}"></div>${picture ? `<img class="si-p" src="${ui(picture)}" alt="">` : ""}`});
  const body = p.body, tx = $(".si-t", body); tx.textContent = text;
  const top = body.offsetTop; tx.style.cssText += `left:${33 * K}px;top:${Math.max(0, 120 * K - top)}px;width:${(picture ? 596 : 953) * K}px;height:${620 * K - Math.max(0, 120 * K - top) * 0}px`;
  const hh = Math.min(620 * K, body.clientHeight - 6); tx.style.height = hh + "px";
  fitBlock(tx, 40 * K);
  const pic = $(".si-p", body);
  if (pic) { const r = PICS[picture] || [688, 256, 243, 369]; pic.style.cssText = `left:${r[0] * K}px;top:${r[1] * K - top}px;width:${r[2] * K}px;height:${r[3] * K}px`; }
  p.el.addEventListener("click", () => p.close());
  return p;
}
function trackInfo(track){
  const sv = AA.views.shop().tracks[track], step = sv.step;
  const lines = [infoHead("track:" + track), ""];
  if (sv.need > 0) lines.push(`${t("remake.shop.milestone", step + 1)}: ${t("remake.shop.pts", fmt(sv.points) + "/" + fmt(sv.need))}`);
  else lines.push(t("remake.shop.track_done"));
  const next = [];
  const steps = trackSteps(track);
  // each milestone as the points to collect for it from the current step's start (the steps' own needs add up), so the
  // list reads upwards and matches the progress line above
  let sum = 0;
  for (let i = step; i < Math.min(step + 3, steps.length); i++) {
    const s = steps[i]; sum += s.points;
    // each step's own need, named by its milestone (Godot's "n. x points" read like a running total)
    next.push(`${t("remake.shop.milestone", i + 1)}: ${t("remake.shop.pts", fmt(sum))} → ${s.reward.map(l => `${l.name} x${fmt(l.amount)}`).join(", ")}`);
  }
  if (next.length) { lines.push(t("next_reward")); lines.push(...next); }
  lines.push(""); lines.push(infoOdds("track:" + track));
  infoPopup(lines.join("\n"));
}
function gachaInfo(kind){ const p = heroPack(kind); infoPopup(`${infoHead(p.package)}\n\n${infoOdds(p.package)}`, p.art); }
function boxInfo(box){ const l = boxLook(box); infoPopup(`${t(l.name)}\n${infoHead(l.package)}\n${infoOdds(l.package)}`, l.art); }
function craftInfo(code){
  const it = D.inventory.items.find(i => i.code === code); if (!it || !it.craft) return;
  infoPopup(`${t(it.id)}\n${it.craft.head}\n\n${it.craft.odds}`, it.icon);
}
function storeInfo(id){
  const i = (D.store.info || {})[id]; if (!i) return;
  infoPopup(`${i.head}\n\n${i.odds}`);
}
function openStorePopup(from){ AA.confirmBox(t("not_enough_gem_and_open_shop"), () => AA.go("store", {tab: "gems"})); }

/* ---------------- tabs (heroic, store, library) ---------------- */
const tabBtn = (x, y, w, h, label, on, a, size, up) => {
  const ext = Math.round(w * 239 / 215);
  return `<div class="a bt tabb ${on ? "on" : ""}" data-a="${a}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">
    <i class="sb" style="background-image:url(${ui(on ? "btn_yellow2" : "btn_pink")});left:${on ? -1 : 0}px;width:${on ? ext : w}px"></i>
    <b class="tt ${up ? "up" : ""}" style="font-size:${size}px;width:${w - 12}px"><span>${esc(label)}</span></b></div>`;
};

/* ======================= HEROIC (screens/heroic.gd) ======================= */
const VIOLET = [[0, [0.0613, 0.7854, 1]], [0.4882, [0.5216, 0.3725, 0.8588]], [1, [0.8104, 0.0302, 0.9151]]];
const ORANGE = [[0, [0.949, 0.651, 0.2706]], [0.4882, [0.8824, 0.3686, 0.4549]], [1, [0.7961, 0.1255, 0.6863]]];
const TEAL = [[0, [0.1255, 0.7176, 0.6863]], [0.4882, [0.1216, 0.7412, 0.5137]], [1, [0.1255, 0.7765, 0.302]]];
const LIME = [[0, [0.6039, 0.8667, 0.2667]], [0.4882, [0.3451, 0.7922, 0.5686]], [1, [0.1255, 0.6824, 0.7373]]];
const FLAME = [[0, [0.9811, 0.618, 0.1805]], [0.4882, [0.8941, 0.4157, 0.4078]], [1, [1, 0, 0.8529]]];
const PACK_CARDS = [{x: 306, head: VIOLET, pts: [767, 423, 158, 156], buy: [466, 902], rays: false}, {x: 1276, head: ORANGE, pts: [1732, 429, 158, 156], buy: [1437, 902], rays: true}];
const BOX_CARDS = [{x: 306, head: LIME, info: 707, art: [355, 349, 393, 318], rays: 0}, {x: 853, head: VIOLET, info: 1251, art: [889, 310, 417, 378], rays: 1}, {x: 1399, head: FLAME, info: 1796, art: [1417, 330, 454, 350], rays: 2}];
const shown = () => { const P = AA.P; P.seen = P.seen || {}; return P.seen; };
const NAMES = {shadow: "text-shadow:1.5px 1.5px 0 #000"};
const rayBox = (x, y, w, h, n, side, below) => `<div class="a rays" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">${Array.from({length: n}, (_, i) => `<img src="${ui("rays")}" alt="" class="ray ${i ? "rev" : ""}" style="width:${side}px;height:${side}px;left:${(w - side) / 2}px;top:${(h - side) / 2 + below}px;--ph:${45 * i}deg">`).join("")}</div>`;
const headBand = (x, y, w, h, keys, up, delay) => `<div class="a hb" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${grad(keys, up ? "to top" : "to right")}"><i class="shine" data-delay="${delay}"></i></div>`;
const infoDot = (x, y, a) => `<div class="a bt infod" data-a="${a}" style="left:${x}px;top:${y}px;width:91px;height:91px"><img src="${ui("info")}" alt="" draggable="false"></div>`;
const bobArt = (art, x, y, w, h, phase) => `<div class="a" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><img class="bob" src="${ui(art)}" alt="" draggable="false" style="animation-delay:${-phase}s"></div>`;
const badge = (id, x, y, w, h, size, points) => `<div class="a badge" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background-image:url(${ui("shop_decal")})"><span class="tt ol" style="font-size:${size}px">${esc(t("remake.shop.pts", fmt(points)))}</span></div>`;
const gemRow = (price, size) => `<span class="pr tt ol" style="font-size:${size}px">${fmt(price)}</span>${`<img class="pgm" src="${ui("gem")}" alt="">`}`;
const buyBtn = (x, y, w, h, id, price) => BTN(x, y, w, h, "btn_yellow", `<div class="brow">${gemRow(price, 40)}</div>`, `data-a="buy:${id}"`, "buy");
const bar = (x, y, w, h, frac, upward, label) => `<div class="a pbar" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${Math.min(w, h) / 2.4}px"><i style="${upward ? `left:0;right:0;bottom:0;height:${frac * 100}%` : `left:0;top:0;bottom:0;width:${frac * 100}%`}"></i>${label ? `<b class="bd sh">${esc(label)}</b>` : ""}</div>`;
const trackText = track => { const s = AA.views.shop().tracks[track]; return s.need <= 0 && s.step > 0 ? t("remake.shop.track_done") : t("remake.shop.pts", fmt(s.points) + "/" + fmt(s.need)); };
function trackReward(track){
  const s = AA.views.shop().tracks[track], done = s.need <= 0 && s.step > 0, step = trackSteps(track)[s.step];
  return {s, done, frac: done ? 1 : Math.max(0, Math.min(1, s.points / Math.max(1, s.need))), line: step && step.reward[0] || null};
}
function heroicHtml(tab){
  const seen = shown();
  let col = A(0, 126, 275, 953, "colp", "");
  col += tabBtn(31, 169, 215, 105, t("heroic"), tab === "hero", "tab:hero", 27.7) + tabBtn(31, 324, 215, 105, t("unity_boxes"), tab === "boxes", "tab:boxes", 27.7);
  const boxesDot = !seen.boxes_tab;
  if (boxesDot && tab !== "boxes") col += rdot(214, 309);
  let packs = "", boxes = "";
  HE.hero.slice(0, 2).forEach((p, i) => {
    const sp = PACK_CARDS[i], x = sp.x, v = pkg(p.package);
    packs += A(x, 126, 615, 930, "p15 dk25");
    if (sp.rays) packs += rayBox(x, 125, 615, 930, 1, 900, 62);
    packs += headBand(x, 125, 615, 256, sp.head, false, i * 1.0);
    packs += X(x + 40, 166, 480, 64, t(p.name), {title: 1, size: 68, sh: 1, fit: 1});
    packs += X(x + 40, 252, 535, 44, t(p.value), {size: 35, color: "#00c329", sh: 1, fit: 1});
    packs += infoDot(x + 523, 127, "info:" + p.info);
    packs += bobArt(p.art, x + 167, 451, 281, 427, sp.rays ? 0 : 0.7);
    if (v) packs += badge("pts_" + p.info, sp.pts[0], sp.pts[1], sp.pts[2], sp.pts[3], 40, v.points);
    if (v) packs += buyBtn(sp.buy[0], sp.buy[1], 270, 98, p.package, v.gems);
  });
  const tr = trackReward("hero");
  packs += A(967, 126, 279, 930, "p15 dk25") + headBand(967, 125, 279, 256, TEAL, true, 2);
  packs += X(977, 196, 259, 100, t("rewards"), {title: 1, size: 68, sh: 1, fit: 1});
  packs += X(977, 300, 259, 44, tr.done ? t("remake.shop.track_done") : t("remake.shop.milestone", tr.s.step + 1), {size: 35, color: "#00c329", sh: 1, fit: 1});
  packs += infoDot(1154, 126, "info:track:hero");
  if (tr.line) packs += IMG(tr.line.icon, 1068, 497, 76, 90, "", "object-fit:contain") + A(1046, 574, 120, 40, "p15 dk60", "") + X(1046, 574, 120, 40, fmt(tr.line.amount), {title: 1, size: 35, fit: 1});
  packs += bar(1072, 638, 68, 250, tr.frac, true) + X(977, 904, 259, 44, trackText("hero"), {size: 35, sh: 1, fit: 1});
  HE.boxes.slice(0, 3).forEach((b, i) => {
    const sp = BOX_CARDS[i], x = sp.x, v = pkg(b.package);
    boxes += A(x, 126, 490, 732, "p15 dk25");
    if (sp.rays) boxes += rayBox(x, 125, 490, 732, sp.rays, 599, 61);
    boxes += headBand(x, 126, 490, 186, sp.head, false, i);
    boxes += X(x + 30, 190, 400, 70, t(b.name), {title: 1, size: 68, sh: 1, fit: 1});
    boxes += infoDot(sp.info, 126, "info:box:" + b.box);
    boxes += bobArt(b.art, sp.art[0], sp.art[1], sp.art[2], sp.art[3], 0.5 * i);
    if (v) boxes += badge("pts_" + b.box, x + 391, 375, 100, 100, 30, v.points);
    if (v) boxes += buyBtn(x + 110, 737, 270, 91, b.package, v.gems);
  });
  const bx = trackReward("box");
  boxes += A(306, 881, 1583, 169, "p15 dk25") + X(361, 897, 1257, 64, t("notice_buy_boxes"), {size: 30, sh: 1, fit: 1});
  boxes += bar(361, 975, 1257, 57, bx.frac, false, trackText("box"));
  if (bx.line) boxes += `<div class="a bt" data-a="info:track:box" style="left:1728px;top:885px;width:97px;height:115px"><img src="${ui(bx.line.icon)}" alt="" style="width:100%;height:100%;object-fit:contain"></div>` + A(1702, 982, 139, 50, "p15 dk60", "") + X(1702, 982, 139, 50, fmt(bx.line.amount), {title: 1, size: 35, fit: 1});
  return L("l", col) + L("c", `<div class="tabc ${tab === "hero" ? "on" : ""}" data-t="hero">${packs}</div><div class="tabc ${tab === "boxes" ? "on" : ""}" data-t="boxes">${boxes}</div>`);
}
function startShines(root){
  (root._anims || []).forEach(a => a.cancel()); root._anims = [];
  $$(".shine", root).forEach(sh => {
    const cycle = 2 + 4 + (+sh.dataset.delay || 0);
    if (!sh.animate) return;
    root._anims.push(sh.animate([{left: "-50%", opacity: 1}, {left: "120%", opacity: 1, offset: 2 / cycle}, {left: "120%", opacity: 0}], {duration: cycle * 1000, iterations: Infinity}));
  });
}
const heroicState = {tab: "hero"};
function heroicRender(el, animate){
  const tab = heroicState.tab;
  if (tab === "boxes") shown().boxes_tab = true;
  el.querySelector(".sbody").innerHTML = heroicHtml(tab);
  const on = $(".tabc.on", el); if (on && animate) on.classList.add("tpop");
  AA.pills(); refit(el); startShines(el);
}
AA.screen("heroic", {
  build(el){
    el.insertAdjacentHTML("beforeend", '<div class="sbody"></div>');
    AA.topbar(el, t("heroic"));
    delegate(el, (a) => {
      if (a.startsWith("tab:")) { const id = a.slice(4); if (heroicState.tab !== id) { AA.sfx("tap"); heroicState.tab = id; if (id === "boxes") { shown().boxes_tab = true; AA.persist(); } heroicRender(el, true); } return; }
      if (a.startsWith("info:")) {
        AA.sfx("tap"); const p = a.slice(5).split(":");
        if (p[0] === "track") trackInfo(p[1]); else if (p[0] === "box") boxInfo(p[1]); else gachaInfo(p[0]);
        return;
      }
      if (a.startsWith("buy:")) heroicBuy(a.slice(4));
    });
  },
  show(el, arg){ heroicState.tab = arg && arg.tab === "boxes" ? "boxes" : "hero"; heroicState.busy = false; heroicRender(el, false); },
  hide(el){ (el._anims || []).forEach(a => a.cancel()); },
});
function heroicBuy(id){
  if (heroicState.busy) return;
  const v = pkg(id); if (!v) return;
  if (AA.wallet("GEM") < v.gems) { AA.notice(t("not_enough_gem")); return; }
  AA.sfx("tap");
  const tab = heroicState.tab, r = AA.act({kind: "buy", package: id});
  if (!r.ok) { heroicRender($("#s-heroic"), false); return; }
  const got = revealOf(r.events), look = (tab === "hero" ? HE.hero : HE.boxes).find(p => p.package === id) || {};
  AA.go("reveal", {cards: got.cards, milestones: got.milestones, art: look.art || "shop_common_pack", cell: look.cell == null ? 2 : look.cell, one_by_one: tab === "hero", source: "shop", then: () => AA.go("heroic", {tab})});
}

/* ======================= REVEAL (screens/reveal.gd) ======================= */
const R = {timers: [], arg: null};
const INTRO = 0.9, NO_ART_INTRO = 0.3, FLIP_AT = 0.25, FLIP = 0.3, NEXT_AFTER = 1.0, STAGGER = 0.15, DONE_AFTER = 0.5, GRID_SCALE = 0.7;
const ART_RECTS = {shop_common_pack: [819, 326, 281, 427], shop_mega_pack: [819, 326, 281, 427], box_small: [679, 285, 560, 509], box_big: [709, 313, 500, 453], box_huge: [687, 330, 544, 420]};
function revealClear(){ R.timers.forEach(clearTimeout); R.timers = []; }
function gridLayout(n){
  const cols = Math.min(5, n), rows = Math.ceil(n / 5), cell = [280 * K, 338 * K];
  const block = [cols * cell[0], rows * cell[1] + 50 * K], top = 135 * K, room = [1560 - 40, 720 - top - 60];
  const f = Math.min(1, room[0] / block[0], room[1] / block[1]);
  const o = [(1560 - block[0] * f) / 2, top + (room[1] - block[1] * f) / 2], out = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 5), col = i % 5, inRow = Math.min(5, n - row * 5);
    const x = o[0] + ((cols - inRow) * cell[0] / 2 + col * cell[0]) * f, y = o[1] + row * cell[1] * f, s = GRID_SCALE * f;
    out.push({x: x + (cell[0] * f - 280 * K * s) / 2, y: y + (388 * K * f - 388 * K * s) / 2, s: s * K});
  }
  return out;
}
AA.screen("reveal", {
  build(el){ el.classList.add("rv"); el.addEventListener("click", () => revealTap(el)); },
  hide(el){ revealClear(); },
  show(el, arg){
    arg = arg || {}; revealClear(); loadCells();
    const cards = arg.cards || [], mil = arg.milestones || [];
    const all = [], tags = [];
    cards.forEach(c => { all.push(c); tags.push(""); });
    mil.forEach(m => (m.cards || []).forEach(c => { all.push(c); tags.push(t("remake.shop.milestone", m.step + 1)); }));
    const one = !!(arg.one_by_one || arg.oneBy) && cards.length > 0;
    const art = arg.art === undefined ? "" : arg.art, intro = art ? INTRO : NO_ART_INTRO, cell = arg.cell == null ? 2 : arg.cell;
    const rect = ART_RECTS[art] || [819, 326, 281, 427];
    Object.assign(R, {el, arg, all, tags, cards, one, art, intro, index: -1, cardAt: 0, gridAt: -1, doneAt: 0, t0: performance.now(), played: {}, finished: false});
    const qs = (arg.quests || []).map(q => questText(q.quest, q.arena)).filter(Boolean);
    if (arg.opened > 0) qs.push(t("unlock_arena", arg.opened));
    const quest = qs.length ? `★ ${t("quest_completed")}: ${qs.join(" · ")}` : "";
    const lay = `${art ? `<div class="a rvart" style="left:${rect[0]}px;top:${rect[1]}px;width:${rect[2]}px;height:${rect[3]}px"><img class="nova" src="${ui("flash_light")}" alt=""><img class="pk" src="${ui(art)}" alt=""></div>` : ""}
      <div class="a sgl" style="left:820px;top:346px;width:280px;height:388px;display:none"></div>
      <div class="a rvcnt" style="left:851px;top:944px;width:201px;height:92px;display:none">${X(0, 21, 99, 51, "", {size: 59, align: "r", cls: "left"})}${IMG("gacha_card", 108, 19, 52, 58, "", "object-fit:contain")}</div>
      ${X(560, 60, 800, 70, t("you_got"), {size: 55, sh: 1, fit: 1, cls: "yg"})}`;
    el.innerHTML = `${backdrop(cell)}${L("c", lay)}<div class="rgrid"></div><div class="rv-hint hint-x" style="display:none">${esc(t("tap_to_continue"))}</div><div class="rv-quest" style="display:none">${esc(quest)}</div>`;
    R.cellEl = $(".bd-cell", el); paintCells(); refit(el);
    if (art) { AA.sfx("pack_explosion"); }
    if (one) later(intro, () => revealCard(0)); else later(intro, revealGrid);
  },
});
function later(s, fn){ R.timers.push(setTimeout(fn, s * 1000)); }
const rnow = () => (performance.now() - R.t0) / 1000;
function revealCard(i){
  const el = R.el; if (!el || R.finished) return;
  R.index = i; R.cardAt = rnow(); const c = R.all[i];
  const sg = $(".sgl", el); sg.style.display = ""; sg.className = "a sgl";
  void sg.offsetWidth; sg.classList.add("go");
  const rare = c.kind === "hero" && (c.rarity === "rare" || c.rarity === "elite");
  sg.innerHTML = `${rare ? `<div class="burst ${c.rarity === "rare" ? "bg-g" : "bg-b"}"></div>` : ""}<div class="a bk">${cardBack(backRarity(c))}</div><div class="a fc">${card(c)}</div>`;
  const cnt = $(".rvcnt", el); cnt.style.display = ""; $(".left span", cnt).textContent = String(R.cards.length - i - 1);
  const hint = $(".rv-hint", el); hint.style.display = "none";
  refit(sg);
  later(FLIP_AT + FLIP / 2, () => {
    const snd = flipSound(c); if (snd) AA.sfx(snd);
    if (c.kind === "hero") { R.cellEl.dataset.cell = cellOf(c.rarity); paintCells(); }
  });
  later(NEXT_AFTER, () => { if (R.index === i && R.gridAt < 0) hint.style.display = ""; });
}
function revealGrid(){
  const el = R.el; if (!el || R.finished || R.gridAt >= 0) return;
  R.gridAt = rnow(); const n = R.all.length;
  $(".sgl", el).style.display = "none"; $(".rvcnt", el).style.display = "none";
  const art = $(".rvart", el); if (art) art.classList.add("gone");
  const yg = $(".yg", el); yg.classList.add("on");
  const q = $(".rv-quest", el); if (R.arg && q.textContent) { q.style.display = ""; }
  const lay = gridLayout(n);
  $(".rgrid", el).innerHTML = R.all.map((c, i) => `<div class="gc" style="left:${lay[i].x}px;top:${lay[i].y}px;transform:scale(${lay[i].s * 1});animation-delay:${0.1 + STAGGER * i}s">${card(c, R.tags[i])}</div>`).join("");
  refit($(".rgrid", el));
  R.all.forEach((c, i) => later(0.1 + STAGGER * i, () => AA.sfx("show_card_all")));
  R.doneAt = R.gridAt + 0.1 + STAGGER * Math.max(0, n - 1) + STAGGER + DONE_AFTER;
  later(R.doneAt - R.gridAt, () => { const h = $(".rv-hint", el); if (h) h.style.display = ""; });
}
function revealTap(el){
  if (R.finished || !R.el) return;
  if (R.gridAt >= 0) {
    if (rnow() < R.doneAt) return;
    R.finished = true; revealClear(); AA.sfx("tap"); goThen(R.arg.then);
    return;
  }
  if (!R.one || R.index < 0 || rnow() - R.cardAt < NEXT_AFTER) return;
  if (R.index + 1 < R.cards.length) revealCard(R.index + 1); else revealGrid();
}

/* ======================= BOX OFFER (screens/box_offer.gd) ======================= */
const BO = {busy: false};
function offerNow(arg){ return AA.views.shop().offer || (arg && arg.offer) || null; }
AA.screen("boxOffer", {
  build(el){
    el.classList.add("bo");
    AA.topbar(el, t("shop_offer"), {pills: ["GEM"], back: () => offerSkip()});
    el.insertAdjacentHTML("beforeend", '<div class="sbody"></div>');
    delegate(el, a => {
      if (a === "info") { AA.sfx("tap"); $(".bubble", el).classList.toggle("on"); }
      else if (a === "skip") offerSkip();
      else if (a === "open") offerOpen();
    });
  },
  hide(){ BO.timer && clearTimeout(BO.timer); },
  show(el, arg){
    loadCells(); BO.arg = arg || {}; BO.busy = false;
    const offer = offerNow(arg); BO.offer = offer;
    const look = offer ? HE.offer[offer.package] || {} : {}; BO.look = look;
    const price = offer ? offer.gems : 0;
    const contents = offer ? `${infoHead(offer.package)}\n${infoOdds(offer.package)}\n${infoOdds("offer")}` : "";
    const btn = (id, x, w, sprite, label, p) => `<div class="a bt sb obtn" data-a="${id}" style="left:${x}px;top:888px;width:${w}px;height:138px;background-image:url(${ui(sprite)})"><b class="tt ol up" data-fit="1" style="font-size:40px;${p ? "top:12%;height:40%" : "top:0;height:100%"}"><span>${esc(label)}</span></b>${p ? `<span class="orow"><i class="tt ol" style="font-size:40px">${fmt(price)}</i><img src="${ui("gem")}" alt=""></span>` : ""}</div>`;
    $(".sbody", el).innerHTML = `<div class="bo-bg" data-cell="${look.cell || 0}"></div><div class="bd-pat"></div>
      ${L("c", `<div class="a bxbox" style="left:619px;top:255px;width:681px;height:525px"><img class="bxi" src="${ui(look.art || "box_small")}" alt=""></div>
        <div class="a bt bxinfo" data-a="info" style="left:1093px;top:326px;width:150px;height:150px"><img src="${ui("info")}" alt=""></div>
        <div class="a bubble"><i class="arrow"></i><div class="bb-s"></div>${X(42, 18, 517, 60, t(look.name || "small_box_name"), {size: 40, color: "#faaf06", fit: 1, align: "l"})}<div class="a bb-t" style="left:42px;top:92px;width:517px;height:496px"></div></div>`)}
      ${L("r", btn("skip", 1210, 237, "btn_red", t("skip"), false) + btn("open", 1490, 369, "btn_green", t("open"), true))}`;
    $(".bubble .bb-t", el).textContent = contents;
    $(".bubble", el).style.cssText = "left:1233px;top:221px;width:579px;height:620px";
    paintCells(); refit(el);
    const bt = $(".bubble .bb-t", el); bt.parentNode.classList.add("on"); fitBlock(bt, 35); bt.parentNode.classList.remove("on");
    BO.timer = setTimeout(() => AA.sfx("drop_box"), 500);
  },
});
function offerSkip(){ if (BO.busy) return; goThen(BO.arg && BO.arg.then || (() => AA.go(AA.SCR.fsel ? "fsel" : "home"))); }
function offerOpen(){
  if (BO.busy || !BO.offer) return;
  if (AA.wallet("GEM") < BO.offer.gems) { openStorePopup("offer"); return; }
  AA.sfx("tap");
  const r = AA.act({kind: "boxOffer"});
  if (!r.ok) return;
  const got = revealOf(r.events), op = opened(r.events);
  let then = BO.arg.then || (() => AA.go(AA.SCR.fsel ? "fsel" : "home"));
  if (op > 0) then = () => { AA.go("home", {carousel: op - 1}); if (typeof AA.unlockPopup === "function") AA.unlockPopup(op); };
  AA.go("reveal", {cards: got.cards, milestones: got.milestones, art: BO.look.art || "box_small", cell: BO.look.revealCell == null ? 1 : BO.look.revealCell, one_by_one: false, source: "offer", quests: finished(r.events), opened: op, then});
}

/* ======================= STORE (screens/store.gd, store.gd) ======================= */
const ST = D.store;
const BANNERS = [[7, 7, 493, 264], [502, 7, 491, 264], [999, 7, 493, 264], [1501, 7, 491, 264], [7, 298, 493, 297], [502, 272, 491, 323], [999, 331, 493, 264], [1501, 331, 491, 264], [7, 656, 491, 264], [502, 624, 491, 296], [999, 599, 491, 321], [1497, 652, 499, 274]];
const PURPLE = [[0, [0.7925, 0, 0.5581]], [1, [0.6129, 0, 0.9434]]];
const BANNER_G = [[0, [0, 0.7697, 0.9906]], [0.4706, [0.5333, 0.498, 0.8471]], [1, [1, 0.0142, 0.6475]]];
const STORE_TABS = [["starter", "starter_pack", 169], ["advancement", "advancement", 324], ["gems", "gem", 480], ["deal", "daily_deal", 636]];
const CARD_W = 473, CARD_H = 768, GAP = 40, PAD = 30, RISE = 62, LINE_H = 113;
const stState = {tab: "starter", busy: false, timer: null};
const pstate = id => { const i = ST.products.findIndex(p => p.id === id); return i < 0 ? "b" : AA.views.store().products[i]; };
const DEV = (x, y) => `<i class="a dev" style="left:${x}px;top:${y}px">DEV</i>`;
function lineHtml(line, i, y){
  const hero = line.medal != null;
  const ic = hero ? IMG(line.icon, 140, y + 10, 92, 92, "", "object-fit:contain") + IMG(line.medal, 212, y + 70, 30, 30, "", "object-fit:contain") : IMG(line.icon, 150, y + 28, 58, 58, "", "object-fit:contain");
  return ic + X(250, y + 22, 160, 70, fmt(line.amount), {title: 1, size: 45, sh: 1, align: "l", fit: 1});
}
function cardFrame(x, y, cell, title, lines, inner){
  const b = BANNERS[cell] || BANNERS[0];
  let h = A(0, 0, CARD_W, CARD_H, "p15", "", "background:rgba(0,0,0,.39)");
  h += `<div class="a" style="left:${(CARD_W - b[2]) / 2}px;top:${264 - b[3]}px;width:${b[2]}px;height:${b[3]}px;background:url(${ui("shop_banners")}) -${b[0]}px -${b[1]}px no-repeat"></div>`;
  h += X(20, 196, 433, 56, t(title), {size: 40, sh: 1, up: 1, fit: 1});
  h += A(51, 305, 371, 339, "p15 w15", "");
  const top = 305 + (339 - LINE_H * lines.length) / 2;
  lines.forEach((l, i) => { h += lineHtml(l, i, top + i * LINE_H); });
  return `<div class="a card" style="left:${x}px;top:${y}px;width:${CARD_W}px;height:${CARD_H}px">${h}${inner}</div>`;
}
const buyFace = (text, icon) => `<div class="brow">${icon ? `<img class="adi" src="${ui(icon)}" alt="">` : ""}<span class="pr tt ol" style="font-size:40px">${esc(text)}</span></div>`;
function productCard(p, i, bought){
  let inner = "";
  if (p.sale > 1) inner += `<div class="a badge" style="left:313px;top:35px;width:158px;height:156px;background-image:url(${ui("shop_decal")})"><span class="tt ol" style="font-size:40px">${esc("x" + p.sale)}</span></div>`;
  if (!bought) inner += BTN(87, 671, 300, 90, "btn_yellow", buyFace(p.price), `data-a="buy:${p.id}"`, "buy") + DEV(95, 655);
  else inner += X(60, 671, 353, 90, t("purchased"), {title: 1, size: 40, color: "#fde90f", sh: 1, up: 1, fit: 1});
  if (p.random) inner += `<div class="a bt infod" data-a="sinfo:${p.id}" style="left:395px;top:685px;width:62px;height:62px"><img src="${ui("info")}" alt=""></div>`;
  return cardFrame(PAD + i * (CARD_W + GAP), RISE, p.cell, p.title, p.lines, inner);
}
function adCard(i, bought){
  const d = ST.adDeal;
  const inner = bought ? X(60, 671, 353, 90, t("purchased"), {title: 1, size: 40, color: "#fde90f", sh: 1, up: 1, fit: 1}) : BTN(87, 671, 300, 90, "btn_yellow", buyFace(t("ads"), "ads"), 'data-a="addeal"', "buy");
  return cardFrame(PAD + i * (CARD_W + GAP), RISE, d.cell == null ? 6 : d.cell, d.title || "basic_set", d.lines, inner);
}
function rowHtml(id, y, h, scale, cards, n){
  const w = (PAD * 2 + n * (CARD_W + GAP) - GAP);
  const left = 276 / 1920 * 1560;
  /* every card fits the row at both sizes: the scale gives way when the row's content is wider than its room (a drag still scrolls a row that is) */
  const u = Math.min(scale * K, (1560 - left) / w);
  return `<div class="rowv" data-row="${id}" style="left:${left}px;top:${y * K}px;width:${1560 - left}px;height:${h * K}px"><div class="rowc" style="width:${w * u}px;height:${h * K}px"><div class="rows" style="width:${w}px;height:${h / scale}px;transform:scale(${u})">${cards}</div></div></div>`;
}
function storeTabHtml(tab){
  const sv = AA.views.store(), pass = sv.pass;
  let c = "", rows = "";
  if (tab === "starter") {
    c += `<div class="a head20" style="left:301px;top:126px;width:1593px;height:284px;background:${grad(PURPLE, "to top")}"><img class="tbg" src="${ui("shop_title_bg")}" alt=""><i class="tint"></i></div>`;
    c += IMG("shadow", 1497, 284, 341, 147, "", "opacity:.72") + IMG("boss_knightslayer", 1423, 145, 316, 228, "", "object-fit:contain");
    c += X(408, 157, 770, 86, t("remake.store.grow"), {size: 60, sh: 1, fit: 1, align: "r"}) + X(890, 239, 640, 100, t("remake.store.stronger"), {size: 80, sh: 1, fit: 1, align: "l"}) + X(465, 318, 770, 100, t("remake.store.once_note"), {size: 35, sh: 1, fit: 1, align: "l"});
    const ps = ST.products.filter(p => p.tab === "starter");
    rows = rowHtml("starter", 410, 670, 0.8, ps.map((p, i) => productCard(p, i, pstate(p.id) === "p")).join(""), ps.length);
  } else if (tab === "advancement") {
    const pp = ST.products.find(p => p.tab === "advancement") || {};
    c += `<div class="a head20" style="left:303px;top:126px;width:1586px;height:316px;background:${grad(BANNER_G, "to right")}"><img class="ray1" src="${ui("rays")}" alt="" style="width:900px;height:900px;left:${1418 - 303 - 450}px;top:${211 - 126 - 450}px"></div>`;
    c += X(329, 150, 960, 60, t("title_advancement_1"), {size: 45, ol: 1, fit: 1});
    c += `<div class="a tx tt ol" style="left:329px;top:232px;width:960px;height:76px;font-size:63px"><span>${bb(t("title_advancement_2").toUpperCase().replace(/\[COLOR=YELLOW\]/g, "[color=yellow]").replace(/\[\/COLOR\]/g, "[/color]"))}</span></div>`;
    c += X(329, 318, 945, 104, t("tip_advancement_receive_reward"), {size: 29, ol: 1, fit: 1});
    c += `<div class="a badge" style="left:1310px;top:104px;width:217px;height:215px;background-image:url(${ui("shop_decal")})"><span class="tt ol" style="font-size:${Math.round(42 * 1.17)}px">x${pp.sale}</span></div>`;
    c += IMG("shop_gem_6", 1605, 152, 265, 161, "", "object-fit:contain") + IMG("shop_gem_4", 1553, 251, 163, 109, "", "object-fit:contain") + IMG("shop_gem_5", 1582, 239, 312, 200, "", "object-fit:contain");
    c += pass ? X(1257, 316, 320, 90, t("purchased"), {title: 1, size: 50, color: "#fde90f", sh: 1, up: 1, fit: 1}) : BTN(1287, 306, 260, 110, "btn_yellow", buyFace(pp.price), `data-a="buy:${pp.id}"`, "buy") + DEV(1295, 292);
    const adv = ST.advancement;
    adv.rewards.forEach((rw, i) => {
      const x = 316 + i * 265.6, r0 = rw[0] || {}, letter = sv.arenas[i] || "l", n = i + 1;
      c += A(x, 512, 235, 414, "p15", "", "background:rgba(255,255,255,.25)") + A(x + 22, 526, 193, 156, "p15 dk25") + IMG(r0.icon || "gem", x + 87, 533, 62, 74, "", "object-fit:contain");
      c += X(x + 12, 620, 211, 56, fmt(r0.amount || 0), {title: 1, size: 40, sh: 1, fit: 1}) + X(x + 8, 684, 219, 46, `${t("arena")} ${n}`, {size: 30, color: "#00cde5", sh: 1, up: 1, fit: 1});
      c += X(x + 8, 726, 219, 36, t("quest_completed"), {size: 22, sh: 1, up: 1, fit: 1}) + X(x + 8, 758, 219, 46, `${sv.done[i] || 0}/${adv.quests[i] || 10}`, {size: 30, sh: 1, fit: 1});
      if (letter !== "x") c += BTN(x + 21, 814, 193, 90, "btn_yellow", LBL(t("claim"), 35), `data-a="claim:${n}"`, letter === "l" && pass ? "dim" : "") + (letter === "c" ? rdot(x + 179, 791) : "");
      else c += IMG("tick", x + 88, 829, 58, 51, "", "object-fit:contain");
    });
    c += X(300, 970, 1600, 60, t("tip_advancement_quest"), {size: 30, sh: 1, fit: 1});
  } else if (tab === "gems") {
    c += `<div class="a head20" style="left:301px;top:126px;width:1593px;height:227px;background:${grad(PURPLE, "to top")}"></div>`;
    c += IMG("shop_gem_6", 1577, 170, 265, 161, "", "object-fit:contain") + IMG("shop_gem_5", 1411, 178, 227, 145, "", "object-fit:contain") + IMG("shop_gem_1", 337, 255, 93, 67, "", "object-fit:contain");
    c += X(408, 153, 770, 86, t("remake.store.easier"), {size: 60, sh: 1, fit: 1, align: "r"}) + X(890, 235, 510, 100, t("remake.store.with_gems"), {size: 80, sh: 1, fit: 1, align: "l"});
    ST.products.filter(p => p.tab === "gems").forEach((p, i) => {
      const x = 301 + (i % 3) * 538, y = 372 + Math.floor(i / 3) * 352, l0 = p.lines[0] || {};
      c += `<div class="a bt gcard" data-a="buy:${p.id}" style="left:${x}px;top:${y}px;width:518px;height:332px">${A(0, 0, 518, 332, "p15", "", "background:rgba(0,0,0,.39)")}${X(20, 4, 478, 46, t(p.title), {size: 35, sh: 1, up: 1, fit: 1})}${A(31, 45, 456, 210, "p15 w15", "")}
        <img class="a pile" src="${ui(p.art)}" alt="" draggable="false" style="left:50%;bottom:156px;max-height:122px;transform:translateX(-50%)">
        <div class="a grow" style="left:31px;top:180px;width:456px;height:60px"><span class="tt sh" style="font-size:40px">${fmt(l0.amount || 0)}</span><img src="${ui("gem")}" alt=""></div>${X(20, 262, 478, 56, p.price, {title: 1, size: 35, sh: 1, fit: 1})}${DEV(430, 8)}</div>`;
    });
  } else {
    const ps = ST.products.filter(p => p.tab === "deal");
    const cards = ps.map((p, i) => productCard(p, i, pstate(p.id) === "p")).join("") + adCard(ps.length, sv.adDeal);
    rows = rowHtml("deal", 140, 860, 1, cards, ps.length + 1);
    c += X(276, 1006, 1644, 56, "", {size: 32, sh: 1, cls: "reset"});
  }
  return {c, rows};
}
const clock = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(v => String(v).padStart(2, "0")).join(":");
const resetLeft = () => Math.max(0, Math.ceil(AA.views.store().reset / 1000 - AA.now() / 1000));
function storeRender(el, keepScroll){
  const tab = stState.tab, saved = {};
  $$(".rowv", el).forEach(r => saved[r.dataset.row] = r.scrollLeft);
  let col = A(0, 126, 275, 953, "colp", "");
  STORE_TABS.forEach(s => { col += tabBtn(31, s[2], 215, 105, t(s[1]), s[0] === tab, "tab:" + s[0], 27.7 * 1.125); });
  const body = storeTabHtml(tab);
  $(".sbody", el).innerHTML = L("l", col) + L("c", body.c) + body.rows;
  if (keepScroll) $$(".rowv", el).forEach(r => r.scrollLeft = saved[r.dataset.row] || 0);
  const rs = $(".reset", el); if (rs) { const s = rs.firstElementChild; const upd = () => { s.textContent = `${t("daily_deal_will_reset")}: ${clock(resetLeft())}`; }; upd(); }
  AA.pills(); refit(el);
  $$(".rowv", el).forEach(dragRow);
}
function dragRow(v){
  let x0 = null, s0 = 0;
  v.addEventListener("pointerdown", e => { if (e.pointerType === "mouse") { x0 = e.clientX; s0 = v.scrollLeft; $("#s-store")._dragged = false; } });
  addEventListener("pointermove", e => { if (x0 === null || e.pointerType !== "mouse") return; const dx = (e.clientX - x0) / (AA.scale || 1); if (Math.abs(dx) > 4) $("#s-store")._dragged = true; v.scrollLeft = s0 - dx; });
  addEventListener("pointerup", () => { x0 = null; });
}
AA.screen("store", {
  build(el){
    el.insertAdjacentHTML("beforeend", '<div class="sbody"></div>');
    AA.topbar(el, t("shop"));
    delegate(el, (a) => {
      if (a.startsWith("tab:")) { const id = a.slice(4); if (id !== stState.tab && !stState.busy) { AA.sfx("tap"); stState.tab = id; storeRender(el); } return; }
      if (a.startsWith("sinfo:")) { AA.sfx("tap"); storeInfo(a.slice(6)); return; }
      if (a.startsWith("buy:")) storeBuy(a.slice(4));
      else if (a.startsWith("claim:")) storeClaim(+a.slice(6));
      else if (a === "addeal") storeAdDeal();
    });
  },
  hide(){ clearInterval(stState.timer); },
  show(el, arg){
    stState.tab = arg && STORE_TABS.some(s => s[0] === arg.tab) ? arg.tab : "starter"; stState.busy = false;
    storeRender(el);
    clearInterval(stState.timer);
    stState.timer = setInterval(() => {
      if (stState.tab !== "deal" || AA.cur !== "store") return;
      const rs = $(".reset", el); if (!rs) return;
      const left = resetLeft(); rs.firstElementChild.textContent = `${t("daily_deal_will_reset")}: ${clock(left)}`;
      if (left === 0 && !stState.reread) { stState.reread = true; storeRender(el, true); setTimeout(() => { stState.reread = false; }, 60000); }
    }, 1000);
  },
});
const STORE_REFUSE = {noProduct: "purchase_failed", noOffer: "purchase_failed"};
function showCards(cards, tab, after){
  if (!cards.length) { AA.notice(t("purchase_success")); after(); return; }
  if (hasHeroes(cards)) { AA.go("reveal", {cards, milestones: [], art: "", cell: 2, one_by_one: false, source: "store", then: () => AA.go("store", {tab})}); return; }
  AA.rewards(cards, after, {noReveal: true});
}
function storeBuy(id){
  if (stState.busy) return;
  AA.sfx("tap");
  const tab = stState.tab, el = $("#s-store");
  const r = AA.act({kind: "storeBuy", product: id}, {refusals: STORE_REFUSE});
  if (!r.ok) { storeRender(el, true); return; }
  const cards = cardsOf(r.events, ["packOpened"]);
  const wait = (r.events || []).some(e => e.kind === "packHeld" && e.room);
  storeRender(el, true);
  if (wait) AA.notice(t("remake.store.room"));
  showCards(cards, tab, () => storeRender(el, true));
}
function storeClaim(n){
  if (stState.busy) return;
  const sv = AA.views.store(), letter = sv.arenas[n - 1], el = $("#s-store");
  if (!sv.pass) { AA.notice(t("buy_advancement_before_claim")); return; }
  if (letter !== "c") { AA.notice(t("tip_advancement_quest")); return; }
  AA.sfx("tap");
  const r = AA.act({kind: "advancementClaim", arena: n});
  storeRender(el, true);
  if (!r.ok) return;
  showCards(cardsOf(r.events, ["advancementClaimed"]), "advancement", () => storeRender(el, true));
}
function storeAdDeal(){
  if (stState.busy) return;
  AA.sfx("tap"); stState.busy = true;
  AA.fakeAd("deal", () => {
    stState.busy = false;
    const el = $("#s-store"), r = AA.act({kind: "adDeal"});
    storeRender(el, true);
    if (!r.ok) return;
    showCards(cardsOf(r.events, ["adDealBought"]), "deal", () => storeRender(el, true));
  });
  setTimeout(() => { stState.busy = false; }, 2500);
}

/* ======================= FIRST PURCHASE GIFT (screens/first_purchase_gift.gd) ======================= */
const BAND = [[0, [0.9811, 0.0787, 0.8334]], [1, [0.949, 0.8663, 0.2706]]];
AA.screen("firstGift", {
  build(el){ el.insertAdjacentHTML("beforeend", '<div class="sbody"></div>'); AA.topbar(el, t("first_purchase_gift")); delegate(el, a => { if (a === "go") { AA.sfx("tap"); AA.go("store", {tab: "starter"}); } }); },
  show(el){
    const g = ST.gift || {}, u = K, gw = 888 * 1.1935 * u, gh = 636 * 1.1935 * u;
    const band = `<div class="a gband" style="left:0;top:${148 * K}px;width:1560px;height:${820 * K}px;background:${grad(BAND, "to top")}">
      <img class="ray1" src="${ui("rays")}" alt="" style="width:${1300 * u}px;height:${1300 * u}px;left:${780 + (1431 - 960) * u - 650 * u}px;top:${423 * u - 650 * u}px">
      <img class="a" src="${ui("girl")}" alt="" style="left:${780 + (1342 - 960) * u - gw / 2}px;top:${504 * u - gh / 2}px;width:${gw}px;height:${gh}px;object-fit:contain"></div>`;
    const cardH = A(397, 470, 322, 300, "p15", "", "background:rgba(255,255,255,.39)") + X(397 + 10, 470 + 8, 302, 44, g.name || "", {size: 35, up: 1, sh: 1, fit: 1}) + IMG(g.icon || "avatar_default", 397 + 41, 470 + 50, 240, 189, "", "object-fit:contain") + X(397 + 60, 470 + 236, 90, 56, fmt(g.amount || 1), {size: 45, align: "r", sh: 1}) + IMG(g.medal || "medal_elite", 397 + 156, 470 + 241, 46, 46, "", "object-fit:contain");
    $(".sbody", el).innerHTML = band + L("c", X(150, 230, 785, 86, t("title_first_purchase_gift"), {title: 1, size: 68, ol: 1, fit: 1}) + X(150, 327, 785, 143, t("des_first_purchase_gift"), {size: 40, sh: 1, wrap: 1}) + cardH + BTN(309, 818, 490, 119, "btn_green", LBL(t("go_to_shop_now"), 57), 'data-a="go"'));
    AA.pills(); refit(el);
  },
});

/* ======================= INVENTORY (screens/inventory.gd, items.gd) ======================= */
const INV = {shown: "", busy: false};
const held = code => AA.wallet(code);
const invList = () => D.inventory.items.filter(it => held(it.code) > 0);
const craftable = it => it.craft && held(it.code) >= it.craft.need;
AA.screen("inventory", {
  build(el){
    el.insertAdjacentHTML("beforeend", '<div class="sbody"></div>');
    AA.topbar(el, t("inventory"), {pills: ["RAID_TICKET", "GOLD", "GEM"]});
    delegate(el, a => {
      if (a.startsWith("item:")) { AA.sfx("tap"); INV.shown = a.slice(5); invRender(el); }
      else if (a === "craft") invCraft();
      else if (a === "cinfo") { AA.sfx("tap"); craftInfo(INV.shown); }
    });
  },
  show(el, arg){ INV.shown = arg && arg.code || INV.shown; INV.busy = false; invRender(el); },
});
function invRender(el){
  const list = invList();
  INV.shown = list.some(it => it.code === INV.shown) ? INV.shown : (list[0] ? list[0].code : "");
  const it = D.inventory.items.find(i => i.code === INV.shown);
  const cols = 3, CW = 189, CH = 261, SP = 50, w = 1127, left = (w - (Math.min(cols, Math.max(1, list.length)) * CW + (Math.min(cols, Math.max(1, list.length)) - 1) * SP)) / 2;
  const rows = Math.ceil(list.length / cols);
  const cells = list.map((i, n) => `<div class="a bt icell" data-a="item:${i.code}" style="left:${left + (n % cols) * (CW + SP)}px;top:${20 + Math.floor(n / cols) * (CH + SP)}px;width:${CW}px;height:${CH}px">
      ${IMG(i.back, 0, 0, CW, CH)}${A(0, 0, CW, 34, "cstrip")}${A(0, CH - 34, CW, 34, "cstrip")}${IMG(i.icon, 29, 76, 131, 109, "", "object-fit:contain")}${X(6, 0, CW - 12, 34, t(i.id), {size: 23, fit: 1})}${X(6, CH - 34, CW - 12, 34, fmt(held(i.code)), {size: 30, fit: 1})}
      ${i.code === INV.shown ? '<i class="selb"></i>' : ""}${craftable(i) ? rdot(CW - 6, -14) : ""}</div>`).join("");
  const left1 = A(46, 164, 1127, 874, "panel20", "") + A(46, 164, 1127, 77, "phead", "") + X(111, 164, 700, 77, t("items"), {title: 1, size: 33 / K, up: 1, align: "l", fit: 1});
  const scroll = `<div class="a iscroll" style="left:46px;top:241px;width:1127px;height:797px"><div style="position:relative;height:${40 + rows * CH + Math.max(0, rows - 1) * SP}px">${cells}</div></div>`;
  let det = A(1201, 164, 676, 874, "panel20", "") + A(1201, 164, 676, 77, "phead", "");
  if (it) {
    const n = held(it.code), cr = it.craft;
    det += X(1266, 164, 580, 77, t(it.id), {title: 1, size: 33 / K, up: 1, align: "l", fit: 1});
    det += `<div class="a p15 dk25 ibox" style="left:1256px;top:255px;width:150px;height:150px"><img class="ray2" src="${ui("rays")}" alt="" style="width:170px;height:170px;left:-10px;top:-10px">${IMG(it.icon, 20, 20, 110, 123, "", "object-fit:contain")}</div>`;
    det += X(1427, 255, 420, 45, `${t("quantity")}: ${fmt(n)}`, {size: 35, color: "#2ef6d0", align: "l", fit: 1});
    det += `<div class="a bd" style="left:1427px;top:300px;width:420px;height:110px;font-size:30px;line-height:1.25;overflow:hidden" data-blk="30">${esc(t("des_" + it.id))}</div>`;
    det += A(1256, 432, 556, 253, "p15 w15", "") + `<div class="a bd" style="left:1286px;top:442px;width:496px;height:233px;font-size:30px;line-height:1.25;overflow:hidden;white-space:pre-wrap" data-blk="30">${esc(t("des_full_" + it.id))}</div>`;
    if (cr) {
      det += A(1256, 715, 556, 143, "p15 w15", "") + X(1377, 750, 314, 71, `${fmt(n)}/${fmt(cr.need)}`, {size: 40, color: n >= cr.need ? "#9dff3a" : "#ff5a5a", fit: 1});
      det += BTN(1356, 891, 367, 119, "btn_yellow", LBL(t("craft"), 40), 'data-a="craft"') + (n >= cr.need ? rdot(1356 + 367 - 20, 891 - 14) : "");
      det += `<div class="a bt" data-a="cinfo" style="left:1748px;top:915px;width:70px;height:70px"><img src="${ui("info")}" alt="" style="width:100%;height:100%"></div>`;
    }
  }
  $(".sbody", el).innerHTML = L("l", left1 + scroll) + L("r", det);
  $$("[data-blk]", el).forEach(b => fitBlock(b, +b.dataset.blk));
  AA.pills(); refit(el);
}
function invCraft(){
  if (INV.busy) return;
  const it = D.inventory.items.find(i => i.code === INV.shown); if (!it || !it.craft) return;
  const code = INV.shown, n = held(code);
  if (n < it.craft.need) { AA.notice(t("not_enough_fragment")); return; }
  AA.sfx("tap");
  const r = AA.act({kind: "craft", code}, {refusals: {noFragments: "not_enough_fragment"}});
  if (!r.ok) { invRender($("#s-inventory")); return; }
  const cards = revealOf(r.events).cards;
  AA.go("reveal", {cards, milestones: [], art: "", cell: cellOf(String(it.back).replace("inv_", "")), one_by_one: true, source: "craft", then: () => AA.go("inventory", {code})});
}

/* ======================= LIBRARY (screens/library.gd) ======================= */
const LB = D.library;
const LTABS = ["skills", "weapons", "pets", "characters", "story"], LTAB_Y = [180, 336, 491, 647, 802];
const lib = {tab: "skills", picked: {}};
const S = (x, y, w, h) => `left:${x / 1920 * 1560}px;top:${y * K}px;width:${w / 1920 * 1560}px;height:${h * K}px`;
const entries = () => lib.tab === "characters" ? LB.characters.map(c => c.base) : lib.tab === "story" ? [] : LB.lists[lib.tab] || [];
const GAPH = '<div class="lgap"></div>';
function entryHtml(key){
  const n = AA.nameOf(key); let h = "";
  if (n.type) h += `<div>${tb(n.type)}</div>${GAPH}`;
  h += `<div class="muted">${esc(AA.flavour(n.face || ""))}</div>${GAPH}`;
  h += (LB.lines[key] || []).map(l => `<div>${bb(l)}</div>`).join("");
  return h;
}
/** A library entry's icon: its name's own; a pet without one reads the pet image a/ui/pet_<id>.webp (the id of "companion:<id>" or a bare id). */
const libIcon = (k, tab) => (AA.nameOf(k) || {}).icon || (tab === "pets" ? "pet_" + String(k).split(":").pop() : "skill_stat");
function libHtml(){
  const tab = lib.tab, list = entries();
  if (list.length && !list.includes(lib.picked[tab])) lib.picked[tab] = list[0];
  const pk = lib.picked[tab];
  let l = A(0, 137, 290, 912, "colp", "");
  LTABS.forEach((id, i) => { l += tabBtn(38, LTAB_Y[i], 215, 105, t(id), id === tab, "tab:" + id, 40 * 0.693, true); });
  let c = "";
  const main = `<div class="a panel20" style="${S(314, 137, 1558, 912)}"></div>`;
  let r = "", mid = "";
  if (tab === "story") {
    mid = `<div class="a lscroll" style="${S(344, 167, 1498, 862)}"><div class="ltxt" style="font-size:${37}px">${tb("story_start")}</div></div>`;
  } else {
    r += A(1262, 167, 570, 852, "panel20", "") + A(1262, 167, 570, 80, "phead2", "") + X(1282, 167, 530, 80, t(tab === "characters" ? "characters" : tab), {title: 1, size: 35, color: "#2bfdb0", fit: 1});
    const cells = list.map((k, i) => {
      const ic = tab === "characters" ? `<span class="ch"><img src="${ui("avatar_" + k)}" alt=""></span>` : `<img src="${ui(libIcon(k, tab))}" alt="" class="ci">`;
      return `<div class="a bt lcell ${pk === k ? "on" : ""}" data-a="pick:${k}" style="left:${29 + (i % 3) * 181}px;top:${5 + Math.floor(i / 3) * 176}px;width:150px;height:150px">${ic}</div>`;
    }).join("");
    r += `<div class="a lscroll" data-keep="list" style="left:1262px;top:247px;width:570px;height:772px"><div style="position:relative;height:${Math.ceil(list.length / 3) * 176 + 20}px">${cells}</div></div>`;
    if (tab !== "characters") {
      const n = AA.nameOf(pk) || {};
      mid += IMG(libIcon(pk, tab), 693, 197, 190, 190, "lib-ic", "object-fit:contain") + X(356, 400, 863, 60, AA.faceName(n.face || ""), {title: 1, size: 40, color: "#ffd700", sh: 1, fit: 1});
      mid += `<div class="a lscroll" style="left:356px;top:477px;width:863px;height:545px"><div class="ltxt" style="font-size:32px">${entryHtml(pk)}</div></div>`;
    } else {
      const ch = LB.characters.find(x => x.base === pk) || {};
      mid += IMG("medal_" + ch.rarity, 417, 170, 54, 50, "", "object-fit:contain") + X(482, 162, 236, 65, t(ch.rarity || "common"), {title: 1, size: 42.5, color: "#fed631", sh: 1, align: "l", fit: 1});
      mid += X(330, 222, 376, 44, ch.name || pk, {size: 36, sh: 1, fit: 1}) + IMG("unique_border", 442, 270, 170, 170, "", "") + IMG("skill_" + ch.unique, 465, 293, 125, 125, "", "object-fit:contain");
      AA.ATTRS.forEach((a, i) => {
        const x = 352 + (i % 2) * 190, y = 458 + Math.floor(i / 2) * 52;
        mid += `<div class="a p15 spill" style="left:${x}px;top:${y}px;width:160px;height:40px;background:rgba(0,0,0,.26)"><img src="${ui(a[1])}" alt=""><b class="tt">${a[2]}</b><span class="bd">${fmt((ch.attrs || {})[a[0]] || 0)}</span></div>`;
      });
      mid += IMG("shadow", 408, 940, 238, 66, "", "opacity:.45");
      const sp = D.sprites[pk];
      if (sp) {
        const idle = sp.idle, ax = idle[3] * 2, ay = idle[4] * 2, W = sp.w * 2, Hh = sp.h * 2, ff = 395 / (idle[2] * 2);
        mid += `<div class="a lmodel" style="left:${527 - ax * ff}px;top:${975 - ay * ff}px;width:${idle[1] * 2 * ff}px;height:${idle[2] * 2 * ff}px;background:url(a/sp/${pk}.webp) -${idle[0] * 2 * ff}px 0/${W * ff}px ${Hh * ff}px no-repeat"></div>`;
      }
      mid += `<div class="a lscroll" style="left:738px;top:167px;width:484px;height:862px"><div class="ltxt" style="font-size:32px;white-space:pre-wrap">${esc(ch.story || "")}</div></div>`;
    }
  }
  return `<div class="a" style="inset:0;pointer-events:none">${main}</div>` + L("l", l) + (tab === "story" ? `<div class="lgs" style="position:absolute;inset:0">${mid}</div>` : L("l", mid)) + L("r", r);
}
function libRender(el){
  const keep = {};
  $$("[data-keep]", el).forEach(s => keep[s.dataset.keep] = s.scrollTop);
  const html = libHtml();
  $(".sbody", el).innerHTML = html;
  $$("[data-keep]", el).forEach(s => s.scrollTop = keep[s.dataset.keep] || 0);
  AA.pills(); refit(el);
}
AA.screen("library", {
  build(el){
    el.insertAdjacentHTML("beforeend", '<div class="sbody"></div>');
    AA.topbar(el, t("library"), {pills: []});
    delegate(el, a => {
      if (a.startsWith("tab:")) { const id = a.slice(4); if (id !== lib.tab) { AA.sfx("tap"); lib.tab = id; libRender(el); } }
      else if (a.startsWith("pick:")) { const k = a.slice(5); if (lib.picked[lib.tab] !== k) { AA.sfx("tap"); lib.picked[lib.tab] = k; libRender(el); } }
    });
  },
  show(el, arg){ lib.tab = arg && LTABS.includes(arg.tab) ? arg.tab : "skills"; lib.picked = Object.assign({}, arg && arg.picked || {}); libRender(el); },
});

/* every shop screen carries .shp: shop.css rules apply only under it */
["heroic", "reveal", "boxOffer", "store", "firstGift", "inventory", "library"].forEach(id => { const d = AA.SCR[id], b = d.build; d.build = el => { el.classList.add("shp"); if (b) b(el); }; });
/* ======================= the module's API ======================= */
const vouchers = () => Object.values(AA.P.store.vouchers || {}).reduce((n, v) => n + v, 0);
AA.shop = {
  /** The end-of-fight box on offer ({package, box, gems}) or null (the server's shop view). */
  offer: () => AA.views.shop().offer,
  /** After a solo win's CONTINUE: the offer screen when one stands, else `then()`. (result.gd: the offer first, SKIP/reveal go on to `then`.) */
  afterFight(then){ if (AA.views.shop().offer) AA.go("boxOffer", {then}); else if (then) then(); },
  /** The first purchase gift's Home button shows until the gift is paid (home.gd). */
  giftOpen: () => !AA.views.store().first,
  /** Opens the vouchers the bag holds (store.gd open_held, at boot): calls then(cards) once. */
  openHeld(then){
    if (!vouchers()) { if (then) then([]); return; }
    const r = AA.act({kind: "packOpen"}, {quiet: true});
    const cards = r.ok ? cardsOf(r.events, ["packOpened"]) : [];
    if (r.ok && (r.events || []).some(e => e.kind === "packHeld" && e.room)) AA.notice(t("remake.store.room"));
    if (cards.length) AA.rewards(cards, () => then && then(cards)); else if (then) then(cards);
  },
  openStorePopup,
  card, revealOf,
};
AA.dots = AA.dots || {};
/* Godot's Home shows no red dot on STORE, HEROIC, INVENTORY or LIBRARY (home.gd: dots only on FUSION and the two daily buttons),
 * so no AA.dots.store / heroic / inventory is defined. The dots inside these screens (boxes tab, advancement CLAIM, a craftable
 * fragment) are drawn by the screens themselves. */
})();
