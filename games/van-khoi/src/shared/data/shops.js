// Money and shops (M5-C, CONTENT §19 / Addendum 14). Pure data and pricing rules, shared by the server (authoritative)
// and the client (display). Everything here is a number you can change: base values, margins, stock targets, rotation.
//
// Pricing rule, in one place so the economy test can prove it:
//   value(item)   = what the item is worth in xu (seeded for raw goods, derived from the cheapest recipe otherwise)
//   m             = market multiplier of one (shop, item), from stock against target, clamped to [M_MIN, M_MAX]
//   buy price     = ceil(value * MARGIN * m * (1 - rep discount))                    (>= 0.5625 * value)
//   sell price    = floor(value * SELL_RATE * min(m, SELL_M_MAX) * fatigue)          (<= 0.375 * value)
// so buying and selling the same thing, in any shops, at any time, always loses money; crafting loops are checked
// against the real recipe list by tests/m5-economy.test.mjs.
import { ITEMS, ITEM, RECIPES, TAGS, SMELT } from './items.js?v=20261213c';
import { PROCESS } from './machines.js?v=20261213c';

export const MARGIN = 1.25, SELL_RATE = 0.25, M_MIN = 0.5, M_MAX = 2, SELL_M_MAX = 1.5, MAX_DISCOUNT = 0.10, QUOTA = 20;
export const BUYBACK_MS = 10 * 60 * 1000;   // buy back what you sold at the price you got, for 10 real minutes

export const NATIONS = {
  dai_phong: { vi: 'Đại Phong', coin: 'phong', capital: 'Kinh Thành Gió Lộng', color: '#4f9f86' },
  xich_thach: { vi: 'Xích Thạch', coin: 'xich', capital: 'Thành Đá Son', color: '#c8643a' },
  bac_tuyet: { vi: 'Bắc Tuyết', coin: 'tuyet', capital: 'Cảng Sừng Bạc', color: '#7aa8d8' },
  thuy_lien: { vi: 'Thuỷ Liên', coin: 'thuy', capital: 'Thành Trăm Cầu', color: '#5fc29a' },
};
export const JOBS = { trader: 'Thương nhân', smith: 'Thợ rèn', farmer: 'Nông dân', master: 'Thầy Nghề' };
export const nationOf = id => (NATIONS[id] ? id : 'dai_phong');

// ---- item values (xu) ------------------------------------------------------------------------------------------
const SEED = {
  xt_amphora: 14, xt_pigment: 10, xt_carpet: 40, xt_dates: 4, xt_flatbread: 5,   // M5-B Xích Thạch trade goods
  rust_gear: 16,   // M5 fauna: dropped by Rối Gỉ
  stick: 1, coal: 6, raw_copper: 10, raw_iron: 18, raw_tin: 12, sulfur: 12, jade_gem: 60, silver_dust: 30, rice_grain: 4, raw_meat: 8, leather: 12,
  feather: 3, bone: 3, egg: 5, raw_fish: 6, horn: 20, glow_spores: 8, ember_fur: 18, tusk: 14, mud_clump: 4, ghost_wick: 25, crab_shell: 20, apple: 5,
  venison: 9, goat_horn: 18, crude_oil: 14, log: 5, pine_log: 5, mangrove_log: 6, bamboo: 3, clay: 3, sand: 2, gravel: 2, tallgrass: 1, fern: 1,
  flower_red: 3, flower_yellow: 3, flower_blue: 3, sapling: 4, cobble: 2, stone: 2, limestone: 3, redrock: 3, snow: 1, dirt: 1,
  lua: 40, tra: 28, do_gom: 34, ca_muoi: 14, long_thu: 36, giay_dan: 12,
};
const NOSELL = new Set(['bua_tay_an', 'bua_tay_nhanh', 'thu_goi', 'goi_hang', 'vat_that_lac', 'blueprint'].map(k => ITEM[k]));
const tagIds = k => (k.startsWith('#') ? TAGS[k.slice(1)] : [k]).map(n => ITEM[n]);
// every way to make an item: [{ inp: [[ [alternative ids], n ]], n }]
const MAKERS = new Map();
const addMaker = (out, inp, n) => { if (!MAKERS.has(out)) MAKERS.set(out, []); MAKERS.get(out).push({ inp, n }); };
for (const r of RECIPES) { const need = new Map(); for (const row of r.grid) for (const ch of row) if (ch !== ' ') need.set(r.keys[ch], (need.get(r.keys[ch]) || 0) + 1); addMaker(r.out, [...need].map(([k, n]) => [tagIds(k), n]), r.n); }
for (const s of SMELT) addMaker(s.out, [[[s.in], 1]], 1);
for (const p of PROCESS) for (const [id, n] of p.out) addMaker(id, p.in.map(([i, k]) => [[i], k]), n);
const memo = new Map(), visiting = new Set();
// the value of one unit of an item id (0 = not for sale)
export function valueOf(id) {
  if (memo.has(id)) return memo.get(id);
  const it = ITEMS[id]; if (!it || NOSELL.has(id)) return 0;
  if (visiting.has(id)) return Infinity;   // a processing cycle (washing dust): not a way to derive a price
  visiting.add(id);
  let best = SEED[it.key] ?? Infinity;
  for (const mk of MAKERS.get(id) || []) {
    let cost = 0;
    for (const [alts, n] of mk.inp) cost += Math.min(...alts.map(valueOf)) * n;
    if (Number.isFinite(cost)) best = Math.min(best, cost * 1.15 / mk.n + 1);
  }
  visiting.delete(id);
  if (!Number.isFinite(best)) best = it.kind === 'block' ? 2 : 0;
  best = Math.ceil(best * 10) / 10; memo.set(id, best); return best;   // tenths of an xu, rounded up: cheap goods keep their ratios
}
// value of one stack: gear scales with rarity, tools with remaining durability
export function stackValue(s) {
  const base = valueOf(s.id), it = ITEMS[s.id]; if (!base || !it) return 0;
  let v = base;
  if (s.d && s.d.r) v *= 1 + 0.6 * s.d.r;
  if (it.tool && s.d && s.d.dur !== undefined) v *= Math.max(0.1, s.d.dur / it.tool.dur);
  return v;
}

// ---- market rules ----------------------------------------------------------------------------------------------
// listed goods get dearer as the shelf empties, cheaper as it overflows; goods the shop does not list only get cheaper
export function marketMult(stock, target, listed) {
  if (!listed) return stock <= target ? 1 : Math.max(M_MIN, Math.sqrt(target / stock));
  return Math.min(M_MAX, Math.max(M_MIN, Math.sqrt(target / Math.max(stock, target / 4))));
}
export const repDiscount = rep => (rep >= 30 ? MAX_DISCOUNT : rep >= 15 ? 0.05 : 0);
export const repTier = rep => Math.max(0, Math.min(5, Math.floor(rep / 20)));
export const buyPrice = (value, m, disc = 0) => Math.max(1, Math.ceil(value * MARGIN * m * (1 - disc)));
export const sellRaw = (value, m, fatigue = 1) => value * SELL_RATE * Math.min(m, SELL_M_MAX) * fatigue;   // before rounding: the unpaid fraction of an xu is credited to the seller (a torch can be sold back)
export const sellPrice = (value, m, fatigue = 1) => Math.floor(sellRaw(value, m, fatigue));
export const fatigueOf = sold => 1 / (1 + Math.max(0, sold - QUOTA) / QUOTA);
// Bùa Tẩy Ấn: round(80 L^1.5) xu, the branch charm 40 %; the n-th respec in 24 h costs x(1 + 0.25 n)
export const tayAnPrice = (L, n = 0, branch = false) => Math.round(80 * Math.pow(Math.max(1, L), 1.5) * (branch ? 0.4 : 1) * (1 + 0.25 * n));
export const levelFromXp = xp => { let L = 1, sum = 0; while (L < 100 && xp >= sum + Math.round(60 * Math.pow(L, 1.55))) { sum += Math.round(60 * Math.pow(L, 1.55)); L++; } return L; };

// ---- shops by culture and job ----------------------------------------------------------------------------------
// entry: [item key, target stock, options] options: rot (rotates every 3 game days), rep (reputation tier needed), fixed (never runs out, price follows its own rule)
const COMMON = {
  trader: [['torch', 40], ['coal', 40], ['paper', 30], ['rice_grain', 60], ['rice_bowl', 20], ['apple', 30], ['cooked_meat', 20], ['planks', 60], ['stick', 60],
    ['bv_xt_da', 99, { fixed: true, ink: 7 }], ['bv_xt_men', 99, { fixed: true, ink: 9 }], ['bv_xt_nuoc', 99, { fixed: true, ink: 11 }],
    ['travel_charm', 6, { rep: 1 }], ['sach_doi_huong', 2, { rep: 2 }], ['bed', 3, { rot: true }], ['lantern', 10, { rot: true }], ['chest', 5, { rot: true }], ['cooked_fish', 15, { rot: true }]],
  smith: [['coal', 40], ['copper_ingot', 24], ['iron_ingot', 14, { rep: 1 }], ['tin_ingot', 12], ['pick_wood', 5], ['axe_wood', 5], ['sword_wood', 5], ['shovel_wood', 5], ['hoe_wood', 5],
    ['pick_stone', 5], ['axe_stone', 5], ['sword_stone', 5], ['pick_copper', 3, { rep: 1 }], ['sword_copper', 3, { rep: 1 }], ['pick_iron', 2, { rep: 2 }], ['sword_iron', 2, { rep: 2 }],
    ['head_leather', 3, { rot: true }], ['chest_leather', 3, { rot: true }], ['legs_leather', 3, { rot: true }], ['feet_leather', 3, { rot: true }], ['chest_copper', 2, { rot: true, rep: 1 }], ['head_copper', 2, { rot: true, rep: 1 }],
    ['chest_iron', 1, { rot: true, rep: 3 }], ['shield_wood', 3, { rot: true }],
    ['phoi_dong', 12], ['phoi_sat', 6, { rep: 1 }], ['bot_tinh_luyen', 30], ['da_tay_an', 2, { rep: 3 }], ['no_tre', 2, { rot: true }], ['ten_tre', 40]],
  farmer: [['rice_grain', 80], ['hoe_wood', 6], ['hoe_stone', 4], ['shovel_wood', 5], ['apple', 30], ['egg', 20], ['rice_bowl', 20], ['cooked_meat', 15, { rot: true }], ['leather', 10, { rot: true }], ['bamboo', 20, { rot: true }]],
  master: [['bv_xt_da', 99, { fixed: true, ink: 6 }], ['bv_xt_men', 99, { fixed: true, ink: 8 }], ['bv_xt_nuoc', 99, { fixed: true, ink: 10 }], ['bua_tay_an', 99, { fixed: true, dyn: 'respec' }], ['bua_tay_nhanh', 99, { fixed: true, dyn: 'respec_branch' }], ['travel_charm', 8, { rep: 1 }]],
};
// what each culture adds (its specialities open with reputation tiers)
const SPECIAL = {
  dai_phong: { trader: [['lua', 10, { rep: 0 }], ['tra', 12, { rep: 0 }], ['bamboo', 40], ['jade_gem', 4, { rep: 3 }]], smith: [['brass_ingot', 6, { rep: 2 }]], farmer: [['lua', 6, { rot: true }]] },
  xich_thach: { trader: [['do_gom', 12, { rep: 0 }], ['xt_amphora', 8], ['xt_pigment', 12], ['xt_dates', 20], ['xt_flatbread', 20], ['xt_carpet', 4, { rep: 1 }], ['dye_red', 10, { rep: 1 }], ['dye_yellow', 10, { rep: 1 }], ['crude_oil', 6, { rep: 2 }], ['lime', 20]], smith: [['copper_ingot', 40], ['brass_ingot', 10, { rep: 1 }], ['bronze_ingot', 6, { rep: 2 }]], farmer: [['do_gom', 8, { rot: true }]] },
  bac_tuyet: { trader: [['long_thu', 10, { rep: 0 }], ['ca_muoi', 24, { rep: 0 }], ['leather', 20], ['silver_dust', 4, { rep: 3 }]], smith: [['iron_ingot', 30], ['tin_ingot', 24], ['steel_ingot', 4, { rep: 3 }]], farmer: [['ca_muoi', 20], ['leather', 20]] },
  thuy_lien: { trader: [['giay_dan', 20, { rep: 0 }], ['raw_fish', 30], ['cooked_fish', 30], ['jade_gem', 5, { rep: 2 }]], smith: [['tin_ingot', 20]], farmer: [['rice_grain', 120], ['raw_fish', 30], ['bamboo', 40]] },
};
export const SHOPS = {};
for (const n of Object.keys(NATIONS)) for (const j of Object.keys(JOBS)) {
  const stock = new Map();
  for (const e of [...COMMON[j], ...((SPECIAL[n] || {})[j] || [])]) stock.set(e[0], e);   // a speciality replaces the common line of the same item
  SHOPS[`${n}:${j}`] = { nation: n, job: j, vi: `${JOBS[j]} ${NATIONS[n].vi}`, stock: [...stock.values()].filter(e => ITEM[e[0]] !== undefined).map(([k, q, o = {}]) => ({ id: ITEM[k], key: k, q, rot: !!o.rot, rep: o.rep || 0, fixed: !!o.fixed, dyn: o.dyn || null, ink: o.ink || 0 })) };
}
// which goods a shop of this job takes from players
const BUY_KINDS = { smith: ['tool', 'gear'], farmer: ['food'] };
const SMITH_KEYS = new Set(['coal', 'raw_copper', 'raw_iron', 'raw_tin', 'copper_ingot', 'iron_ingot', 'tin_ingot', 'brass_ingot', 'steel_ingot', 'bronze_ingot', 'silver_ingot', 'iron_plate', 'copper_plate', 'long_thu']);
const FARM_KEYS = new Set(['rice_grain', 'leather', 'feather', 'egg', 'bamboo', 'horn', 'tusk', 'bone', 'raw_meat', 'raw_fish', 'venison', 'tallgrass', 'lua', 'long_thu', 'ca_muoi']);
export function shopTakes(job, id) {
  const it = ITEMS[id]; if (!it || !valueOf(id)) return false;
  if (job === 'master') return false;
  if (job === 'trader') return true;
  if (job === 'smith') return BUY_KINDS.smith.includes(it.kind) || SMITH_KEYS.has(it.key);
  return BUY_KINDS.farmer.includes(it.kind) || FARM_KEYS.has(it.key);
}
// the set of rotating items on the shelf for rotation window w (every 3 game days): about half of them, deterministic
export function rotatingOn(shopKey, w, entries) {
  const on = new Set(); let h = 2166136261; for (const ch of shopKey + ':' + w) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  entries.forEach((e, i) => { h = Math.imul(h ^ (i + 1), 2246822519) >>> 0; h ^= h >>> 13; if ((h & 255) < 140) on.add(e.id); });
  return on;
}
// item ids that a shop or a quest hands out, for tools/check-content.mjs (every item needs a source)
export function shopSources() { const s = new Set(); for (const sh of Object.values(SHOPS)) for (const e of sh.stock) s.add(e.id); for (const k of ['thu_goi', 'goi_hang', 'vat_that_lac']) s.add(ITEM[k]); return s; }
