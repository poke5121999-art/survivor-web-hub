// Bosses, loot tables, named items and auras as data (M5 part D). Pure data plus small helpers, shared by the
// server (src/server/bosses.js), the client (boss-view.js, gear-visual.js) and the tests. Numbers are tuned by the
// scripted fights in tests/m5-bosses.test.mjs (CONTENT §10, §18; PROGRESSION §3).
import { FAUNA } from './fauna.js?v=20261214c';
import { ITEMS, ITEM } from './items.js?v=20261214c';
import { RARITY } from '../inventory.js?v=20261214c';

// A boss with n players near it has HP × HP_SCALE[n-1] (PROGRESSION §3); damage never scales with the party.
export const HP_SCALE = [1, 1.35, 1.7, 2.0];
export const hpScale = n => HP_SCALE[Math.max(0, Math.min(3, (n | 0) - 1))];
// every telegraphed attack warns for at least this long (PROGRESSION §3 says 0.8 s; enrage may shorten but never below this)
export const MIN_WIND = 0.7;

// Attack shapes: circle {r} at (x,z); line {len,w} from the boss along yaw; ring {r} around the boss (stand outside it).
// aim: where the shape is placed at the start of the wind-up: 'target' (on the player), 'self', 'scatter' (n spots near the player).
export const BOSSES = {
  moc_quy: {
    sp: 'boss_moc_quy', vi: 'Mộc Quỷ Rễ Sâu', era: 1, hp: 1500, armor: 1, rad: 2.3, height: 7, size: [3.6, 7, 3.6],
    xp: 420, coins: [160, 260], summon: 'root_seed', aggro: 22, leash: 60, speed: 1.5, melee: 3.4, enrageAt: 270,
    lair: { dist: [100, 135], radius: 13, style: 'root', salt: 0x51ed, vi: 'Đền Bậc Thang' },
    phases: [   // at: from this share of max HP downward
      { at: 1, vi: 'Rễ Trỗi', pick: [['dap_re', 3], ['quet_re', 2]], gap: [2.4, 3.4] },
      { at: 0.66, vi: 'Vỏ Rễ', pick: [['dap_re', 2], ['quet_re', 2], ['bao_tu', 2]], gap: [2.2, 3.0] },
      { at: 0.33, vi: 'Khô Héo', pick: [['dap_re', 2], ['quet_re', 2], ['bao_tu', 2], ['rung_dat', 2]], gap: [1.8, 2.6], adds: ['boss_sprout', 2, 4, 12] },
    ],
    shieldAt: [0.66, 0.33], rootsPerShield: 4, stunFor: 11, stunTake: 1.5,
    attacks: {
      dap_re: { vi: 'Rễ Đập', shape: 'circle', aim: 'target', r: 3.4, wind: 1.3, dmg: 22 },
      quet_re: { vi: 'Rễ Quét', shape: 'line', aim: 'target', len: 9.5, w: 3.2, wind: 1.2, dmg: 16 },
      bao_tu: { vi: 'Bào Tử', shape: 'circle', aim: 'scatter', n: 3, r: 2.3, wind: 1.1, dmg: 11 },
      rung_dat: { vi: 'Rung Đất', shape: 'ring', aim: 'self', r: 7.5, wind: 1.6, dmg: 20 },
    },
    adds: {
      boss_root: { vi: 'Rễ Cái', hp: 100, size: [1.2, 3.2, 1.2], cast: { shape: 'circle', r: 2.0, wind: 1.1, dmg: 8, every: 6.5 } },
      boss_sprout: { vi: 'Mầm Rễ', hp: 36, size: [0.7, 1.1, 0.7], speed: 2.5, melee: { dmg: 6, every: 1.5 } },
    },
  },
  giun_khoan: {
    sp: 'boss_giun_khoan', vi: 'Giun Khoan Mỏ Sâu', era: 2, hp: 4000, armor: 4, rad: 2.4, height: 6, size: [3.6, 6, 3.6],
    xp: 900, coins: [320, 520], summon: 'ore_bait', aggro: 22, leash: 60, speed: 2.1, melee: 3.6, enrageAt: 330,
    lair: { dist: [170, 215], radius: 14, style: 'mine', salt: 0x6a09, vi: 'Hố Khoan' },
    phases: [
      { at: 1, vi: 'Đào Hầm', pick: [['phun_soi', 3], ['quet_duoi', 2], ['chui_dat', 2]], gap: [2.4, 3.2] },
      { at: 0.66, vi: 'Bánh Răng Gầm', pick: [['phun_soi', 2], ['quet_duoi', 2], ['chui_dat', 3], ['mua_soi', 2]], gap: [2.0, 2.8], adds: ['boss_mite', 2, 4, 14] },
      { at: 0.33, vi: 'Quá Nhiệt', pick: [['phun_soi', 2], ['quet_duoi', 2], ['chui_dat', 3], ['mua_soi', 3]], gap: [1.6, 2.4], adds: ['boss_mite', 2, 4, 11], hot: 1.2 },
    ],
    exposeFor: 6, exposeTake: 1.35,
    attacks: {
      phun_soi: { vi: 'Phun Sỏi', shape: 'line', aim: 'target', len: 11, w: 3.6, wind: 1.2, dmg: 15 },
      quet_duoi: { vi: 'Quét Đuôi', shape: 'ring', aim: 'self', r: 6.5, wind: 1.3, dmg: 18 },
      mua_soi: { vi: 'Mưa Sỏi', shape: 'circle', aim: 'scatter', n: 4, r: 2.2, wind: 1.1, dmg: 11 },
      chui_dat: { vi: 'Chui Đất', shape: 'circle', aim: 'target', r: 4.2, wind: 1.5, dmg: 26, burrow: 1.8 },
    },
    adds: {
      boss_mite: { vi: 'Bọ Bánh Răng', hp: 44, size: [0.8, 0.6, 0.8], speed: 2.8, melee: { dmg: 7, every: 1.5 } },
    },
  },
  // kỷ 3 (M6): a spectral locomotive bound to the old loop of Hẻm Đá Son (src/shared/ghosttrack.js, src/server/boss-train.js).
  // It never leaves the rails: it creeps along the loop to the player, vents steam, and charges a full lap (the whole track
  // lights up first); at 66 % and 33 % it turns to Hơi Ma (nothing touches it) and laps until a player throws a Ghi Bẫy
  // just before it reaches the switch, so it runs into the dead end and lies derailed, open to every blow.
  dau_tau_ma: {
    sp: 'boss_dau_tau_ma', vi: 'Đầu Tàu Ma', era: 3, hp: 6000, armor: 3, rad: 3.0, height: 5, size: [3.2, 5, 9],
    xp: 2400, coins: [600, 900], summon: 'coi_tau_ma', aggro: 34, leash: 70, speed: 5.5, melee: 3, enrageAt: 480,
    lair: { dist: [300, 380], radius: 26, style: 'rail', salt: 0x7b31, vi: 'Vòng Ray Cổ' },
    track: { stalk: 5.5, charge: 17, ghost: 12, seg: 5.5, look: 2.2, crash: 26 }, castMax: 40,
    phases: [
      { at: 1, vi: 'Còi Hú', pick: [['phun_hoi', 3], ['xa_hoi', 2], ['lao_ray', 2]], gap: [2.4, 3.2] },
      { at: 0.66, vi: 'Toa Ma', pick: [['phun_hoi', 2], ['xa_hoi', 2], ['lao_ray', 2], ['mua_than', 2]], gap: [2.1, 2.9], adds: ['boss_ghost_wagon', 2, 4, 13] },
      { at: 0.33, vi: 'Lò Đỏ', pick: [['phun_hoi', 2], ['xa_hoi', 2], ['lao_ray', 3], ['mua_than', 3]], gap: [1.8, 2.6], adds: ['boss_ghost_wagon', 3, 4, 11], hot: 1.2 },
    ],
    derailAt: [0.66, 0.33], leverHold: 4, stunFor: 12, stunTake: 1.6,
    // ACCEPT-M6 #4: a broken Toa Ma bursts into the train (wagonBurst of its max HP), and while it is Hơi Ma, ghostBreak
    // broken wagons blow the ghost apart (it collapses on the loop as if derailed): hitting the wagons is never a trap
    wagonBurst: 0.03, ghostBreak: 3,
    attacks: {
      phun_hoi: { vi: 'Phun Hơi', shape: 'line', aim: 'target', len: 13, w: 3.4, wind: 1.2, dmg: 18 },
      xa_hoi: { vi: 'Xả Hơi', shape: 'ring', aim: 'self', r: 7, wind: 1.4, dmg: 22 },
      mua_than: { vi: 'Mưa Than', shape: 'circle', aim: 'scatter', n: 4, r: 2.3, wind: 1.2, dmg: 13 },
      lao_ray: { vi: 'Lao Ray', shape: 'track', aim: 'self', w: 3.6, wind: 1.6, dmg: 32 },
    },
    adds: {
      boss_ghost_wagon: { vi: 'Toa Ma', hp: 120, size: [1.6, 1.9, 2.6], speed: 3.0, melee: { dmg: 9, every: 1.6 } },
    },
  },
  // kỷ 4 (M7): the storm roc of the sky islands (src/server/boss-storm.js). It glides low round the arena on Đấu Trường Mây
  // (within reach), calls lightning down on marked spots, beats its wings in a gust that throws players toward the edge of
  // the island (no wall: the drop is the danger), sheds feather volleys, and dives: it climbs out of reach, marks a lane and
  // strikes down it, then stands grounded at the end of the lane for a few seconds, open to every blow. Linh Gió (wind
  // wisps) join from phase 2; Lốc Xoáy (a ring round it) in phase 3.
  phuong_bao: {
    sp: 'boss_stormroc', vi: 'Phượng Bão', era: 4, hp: 4200, armor: 0, rad: 3.2, height: 4, size: [5.5, 4, 5.5],
    xp: 5200, coins: [1000, 1500], summon: 'tu_va_gio', aggro: 30, leash: 60, speed: 5.5, melee: 4.5, enrageAt: 540,
    lair: { dist: [420, 600], radius: 19, style: 'sky', salt: 0x8c47, vi: 'Đấu Trường Mây' },
    sky: { hover: 2.3, high: 13, climb: 1.0, ground: 4.2, orbit: 5.5 }, castMax: 30,
    phases: [
      { at: 1, vi: 'Gió Lộng', pick: [['set_danh', 3], ['gio_quat', 2], ['mua_long', 2], ['bo_nhao', 2]], gap: [2.2, 3.0] },
      { at: 0.66, vi: 'Giông Tố', pick: [['set_danh', 3], ['gio_quat', 2], ['mua_long', 2], ['bo_nhao', 3]], gap: [1.9, 2.7], adds: ['boss_storm_wisp', 1, 4, 18] },
      { at: 0.33, vi: 'Mắt Bão', pick: [['set_danh', 3], ['gio_quat', 3], ['mua_long', 2], ['bo_nhao', 3], ['loc_xoay', 2]], gap: [1.6, 2.4], adds: ['boss_storm_wisp', 2, 4, 16], hot: 1.2 },
    ],
    exposeFor: 4.2, exposeTake: 1.4,
    // M8 balance (ACCEPT-M7 §3.3): it was 7 500 HP with armour 4 and the person-like bot took 146 s (Cơ Sư) to over 900 s
    // (Hoa Tiêu, whose tier-3 kit has no damage skill: its axe did 8 a hit through the armour). A bird has no plates: armour 0
    // lifts the weakest hitters most; 4 200 HP; the gale throws drones and robots about, so minions hit it at half.
    // Bot (tools/m8acc-boss4.mjs, reaction 0.4 s, 25 % skipped casts): every class wins in 68–376 s, enrage at 540 s.
    droneTake: 0.5,
    attacks: {
      set_danh: { vi: 'Sét Đánh', shape: 'circle', aim: 'scatter', n: 3, r: 2.6, wind: 1.5, dmg: 22, bolt: 1 },
      gio_quat: { vi: 'Gió Quật', shape: 'line', aim: 'target', len: 24, w: 7, wind: 1.5, dmg: 6, push: 6.5 },
      mua_long: { vi: 'Mưa Lông', shape: 'circle', aim: 'scatter', n: 6, r: 1.6, wind: 1.1, dmg: 11 },
      bo_nhao: { vi: 'Bổ Nhào', shape: 'line', aim: 'target', len: 20, w: 4, wind: 1.6, dmg: 32, dive: 1 },
      loc_xoay: { vi: 'Lốc Xoáy', shape: 'ring', aim: 'self', r: 7.5, wind: 1.5, dmg: 24 },
    },
    adds: {
      boss_storm_wisp: { vi: 'Linh Gió', hp: 90, size: [1.0, 1.3, 1.0], speed: 3.2, melee: { dmg: 7, every: 1.6 } },
    },
  },
};
export const BOSS_KEYS = Object.keys(BOSSES);
export const ADD_DEFS = {}; for (const k of BOSS_KEYS) for (const [sp, d] of Object.entries(BOSSES[k].adds)) ADD_DEFS[sp] = { ...d, boss: k };

// Bosses and their adds are mobs on the server (so melee, skills and drops share one damage path) but must never
// enter the spawn pool: FAUNA entries that Object.keys cannot see (spawn weight 0 as well).
function hide(sp, o) { if (!Object.getOwnPropertyDescriptor(FAUNA, sp)) Object.defineProperty(FAUNA, sp, { value: o, enumerable: false }); }
for (const k of BOSS_KEYS) { const B = BOSSES[k]; hide(B.sp, { hp: B.hp, dmg: 0, speed: B.speed, hostile: 2, xp: B.xp, armor: B.armor, scale: 1, spawn: { biomes: [], light: 'never', group: [0, 0], weight: 0 }, life: null, drops: [], boss: k }); }
for (const [sp, d] of Object.entries(ADD_DEFS)) hide(sp, { hp: d.hp, dmg: 0, speed: d.speed || 0, hostile: 2, xp: 8, armor: 0, scale: 1, spawn: { biomes: [], light: 'never', group: [0, 0], weight: 0 }, life: null, drops: [], boss: d.boss });

// ---- loot ------------------------------------------------------------------------------------------------------------
// drops: [item key, min, max, chance] every participant rolls for themselves (personal loot, D-23). `extra` is for
// other systems: the quest/economy agent pushes [key, min, max, chance] rows here (Bùa Tẩy Ấn into boss 1's table).
// gear: n guaranteed pieces drawn from sets up to `tier`, the first re-rolled until it is Hiếm or better;
// named: chance of one named item from `pool` ([key, weight]).
export const BOSS_LOOT = {
  moc_quy: { drops: [['living_sap_core', 1, 1, 1], ['heartwood', 8, 8, 1], ['apple', 2, 4, 0.6]], extra: [['bua_tay_an', 1, 1, 0.03, 25]],   /* CONTENT: Bùa Tẩy Ấn 3 %, sure by the 25th kill of the same boss */ gear: { n: [2, 4], tier: 1, bonus: 2 }, named: { chance: 0.08, pool: [['named_root_crown', 3], ['named_sap_amulet', 1], ['named_heart_blade', 3], ['named_bark_cloak', 3]] } },
  giun_khoan: { drops: [['live_steel_scale', 6, 6, 1], ['rough_drill_bit', 1, 1, 1], ['iron_plate', 2, 5, 0.8]], extra: [], gear: { n: [2, 4], tier: 2, bonus: 3 }, named: { chance: 0.1, pool: [['named_drill_helm', 3], ['named_gear_belt', 2], ['named_scale_cuirass', 2], ['named_pitch_ring', 1]] } },
  phuong_bao: { drops: [['long_sam', 4, 4, 1], ['mat_bao', 1, 1, 1], ['core_shard', 1, 1, 1], ['cloudstone', 4, 8, 0.7], ['steel_plate', 4, 8, 0.8]], extra: [], gear: { n: [3, 4], tier: 3, bonus: 4 }, named: { chance: 0.12, pool: [['named_storm_eye', 2], ['named_thunder_cloak', 3], ['named_storm_talon', 3], ['named_sky_ring', 1]] } },
  dau_tau_ma: { drops: [['coal_heart_core', 1, 1, 1], ['ancient_rail', 16, 16, 1], ['steel_plate', 3, 6, 0.8], ['coal', 8, 16, 0.7]], extra: [], gear: { n: [2, 4], tier: 3, bonus: 3 }, named: { chance: 0.1, pool: [['named_ghost_lamp', 2], ['named_conductor_coat', 3], ['named_rail_spike', 3], ['named_whistle_ring', 1]] } },
};
// Bùa Tẩy Ấn belongs to the quest/economy agent (ids 2100-2199): resolved by key when it exists, never hard-coded
export const RESPEC_KEYS = ['bua_tay_an', 'tay_an_charm', 'respec_charm'];
export const respecItem = () => { for (const k of RESPEC_KEYS) if (ITEM[k] !== undefined) return ITEM[k]; return undefined; };
// elites (Tinh Anh, Thủ Lĩnh): an essence and a small chance of a named piece, on top of the gear they already roll
export const ELITE_LOOT = {
  tinh_anh: { drops: [['elite_essence', 1, 1, 0.5]], named: { chance: 0.03, pool: [['named_wolf_fang', 1], ['named_elite_band', 1]] } },
  thu_linh: { drops: [['elite_essence', 1, 2, 1]], named: { chance: 0.12, pool: [['named_wolf_fang', 1], ['named_elite_band', 1]] } },
};

// every item key a loot table can give (check-content reads this for "has a source")
export function lootKeys() {
  const out = new Set();
  for (const T of [...Object.values(BOSS_LOOT), ...Object.values(ELITE_LOOT)]) { for (const [k] of [...T.drops, ...(T.extra || [])]) out.add(k); for (const [k] of (T.named ? T.named.pool : [])) out.add(k); }
  return out;
}

// ---- named items ---------------------------------------------------------------------------------------------------
const ROLL_POOL = [['hp', 4, 12], ['atk', 1, 3], ['def', 1, 3], ['crit', 1, 4], ['regen', 1, 2], ['luck', 1, 4]];
// a stack's per-item data: fixed rarity from the item definition, extra stats rolled like any gear of that rarity
export function rollNamed(key, rnd) {
  const it = ITEMS[ITEM[key]], r = it.named.r, rolls = [];
  for (let k = 0; k < Math.min(2, RARITY[r].rolls); k++) { const [stat, lo, hi] = ROLL_POOL[Math.floor(rnd() * ROLL_POOL.length)]; rolls.push([stat, lo + Math.floor(rnd() * (hi - lo + 1)) * (1 + r * 0.25) | 0]); }
  return { r, rolls, enh: 0, nm: 1 };
}
export const pickWeighted = (pool, rnd) => { let w = pool.reduce((s, p) => s + p[1], 0) * rnd(); for (const p of pool) { w -= p[1]; if (w <= 0) return p[0]; } return pool[0][0]; };

// ---- auras on worn gear (CONTENT §18) ------------------------------------------------------------------------------
// equip: { slot: stack }. Returns null or { color, kind, tier, n } — kind 'mote' (rising motes), 'spark' (orange sparks),
// 'crown' (gold ring of sparks, Kỷ Vật); tier 1..3 sets how many particles. A named piece or Quý+ gear shows an aura.
export function auraOf(equip) {
  let best = null, sets = {};
  for (const s of Object.values(equip || {})) {
    if (!s) continue; const it = ITEMS[s.id]; if (!it || !it.gear) continue;
    const r = (s.d && s.d.r) || 0; if (it.gear.set) sets[it.gear.set] = (sets[it.gear.set] || 0) + 1;
    let score = r >= 3 ? r : 0, color = RARITY[r].color, kind = 'mote';
    if (it.named) { score = Math.max(score, r) + 0.5; color = it.named.aura.color; kind = it.named.aura.kind; }
    if (score > 0 && (!best || score > best.score)) best = { score, color, kind, r };
  }
  const full = Object.values(sets).some(n => n >= 4);
  if (!best && !full) return null;
  if (!best) return { color: '#d9b25a', kind: 'mote', tier: 1 };
  return { color: best.color, kind: best.r >= 5 ? 'crown' : best.kind, tier: best.r >= 5 ? 3 : best.r >= 4 ? 2 : 1 };
}
