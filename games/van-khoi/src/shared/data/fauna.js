// Creatures as data (Addendum 9, 10, 13): stats, behaviour, spawning, life cycle, drops. Models live in
// src/client/creatures.js under the same ids. Times in seconds of real time; a game day is 20 min (DAY_S).
export const DAY_S = 1200;
// hostile: 0 animal that flees, 1 animal that fights back, 2 hostile; spawn: where/when; life: adult age and
// lifespan in game days; breed: the item that makes two adults breed; diet: what it eats from the world
// scale: drawn and hit-tested larger than life so creatures read next to a 1.8 m player (review M2)
export const FAUNA = {
  buffalo_wind: { scale: 1.15, hp: 30, dmg: 5, speed: 1.6, hostile: 1, xp: 4, spawn: { biomes: ['plains', 'meadow'], light: 'day', group: [1, 3], weight: 6 }, life: { adult: 4, span: 120 }, breed: 'tallgrass', diet: 'grass', drops: [['raw_meat', 2, 3], ['leather', 1, 2], ['horn', 0, 1, 0.3]] },
  duck_reed: { scale: 1.6, hp: 6, dmg: 0, speed: 2.2, hostile: 0, xp: 1, spawn: { biomes: ['river', 'plains', 'meadow'], light: 'day', group: [2, 4], weight: 5, nearWater: true }, life: { adult: 2, span: 40 }, breed: 'rice_grain', diet: 'seeds', drops: [['raw_meat', 1, 1], ['feather', 1, 2], ['egg', 0, 1, 0.3]] },
  fox_ember: { scale: 1.5, hp: 12, dmg: 3, speed: 3.4, hostile: 0, xp: 2, spawn: { biomes: ['forest', 'plains', 'meadow'], light: 'dusk', group: [1, 2], weight: 3 }, life: { adult: 3, span: 60 }, breed: 'raw_meat', diet: 'duck_reed', drops: [['ember_fur', 1, 1]] },
  boar_moss: { scale: 1.35, hp: 22, dmg: 5, speed: 2.4, hostile: 1, xp: 3, spawn: { biomes: ['forest', 'bamboo', 'meadow'], light: 'any', group: [1, 3], weight: 5 }, life: { adult: 3, span: 70 }, breed: 'apple', diet: 'roots', drops: [['raw_meat', 1, 3], ['tusk', 0, 1, 0.4], ['leather', 0, 1, 0.5]] },
  crane_mist: { scale: 1.25, hp: 10, dmg: 0, speed: 2.6, hostile: 0, xp: 2, spawn: { biomes: ['river', 'meadow'], light: 'day', group: [1, 2], weight: 2, nearWater: true }, life: { adult: 4, span: 90 }, breed: 'raw_fish', diet: 'carp_gold', drops: [['feather', 2, 3]] },
  carp_gold: { scale: 1.4, hp: 4, dmg: 0, speed: 1.8, hostile: 0, xp: 1, spawn: { biomes: ['river'], light: 'any', group: [2, 5], weight: 4, water: true }, life: { adult: 2, span: 30 }, breed: 'rice_grain', diet: 'weed', drops: [['raw_fish', 1, 1]] },
  deer_spot: { scale: 1.3, hp: 14, dmg: 0, speed: 3.2, hostile: 0, xp: 2, spawn: { biomes: ['forest', 'meadow'], light: 'day', group: [2, 4], weight: 4 }, life: { adult: 4, span: 90 }, breed: 'apple', diet: 'grass', drops: [['venison', 2, 3], ['leather', 0, 1, 0.5]] },
  goat_crag: { scale: 1.35, hp: 20, dmg: 4, speed: 2.4, hostile: 1, xp: 3, spawn: { biomes: ['mountain', 'snow'], light: 'any', group: [1, 3], weight: 4 }, life: { adult: 3, span: 80 }, breed: 'tallgrass', diet: 'grass', drops: [['raw_meat', 1, 2], ['leather', 1, 1], ['goat_horn', 0, 1, 0.35]] },
  hen_forest: { scale: 1.7, hp: 5, dmg: 0, speed: 2.4, hostile: 0, xp: 1, spawn: { biomes: ['plains', 'meadow', 'forest'], light: 'day', group: [2, 4], weight: 4 }, life: { adult: 2, span: 40 }, breed: 'rice_grain', diet: 'seeds', drops: [['raw_meat', 1, 1], ['feather', 1, 2], ['egg', 0, 1, 0.35]] },
  wolf_ash: { scale: 1.45, hp: 20, dmg: 6, speed: 3.6, hostile: 2, xp: 5, spawn: { biomes: ['forest', 'snow', 'plains'], light: 'night', group: [2, 4], weight: 4 }, life: { adult: 3, span: 70 }, breed: null, diet: 'buffalo_wind', drops: [['bone', 1, 2], ['leather', 0, 1, 0.4]], coins: [2, 6] },
  skull_crawler: { scale: 1.6, hp: 18, dmg: 5, speed: 2.6, hostile: 2, xp: 5, spawn: { biomes: ['any'], light: 'dark', group: [1, 3], weight: 6 }, life: null, drops: [['bone', 1, 3]], coins: [3, 8] },
  spore_wraith: { scale: 1.2, hp: 16, dmg: 4, speed: 2.0, hostile: 2, xp: 6, spawn: { biomes: ['forest', 'bamboo', 'cave'], light: 'dark', group: [1, 2], weight: 4 }, life: null, drops: [['glow_spores', 1, 2]], coins: [3, 9], ranged: { range: 9, every: 2.5, dmg: 4 } },
  mudling: { scale: 1.4, hp: 24, dmg: 4, speed: 1.6, hostile: 2, xp: 4, spawn: { biomes: ['river', 'plains', 'meadow'], light: 'night', group: [1, 2], weight: 4, nearWater: true }, life: null, drops: [['mud_clump', 1, 3], ['clay', 0, 2]], coins: [2, 7], splits: 2 },
  lantern_ghost: { scale: 1.15, hp: 14, dmg: 5, speed: 2.8, hostile: 2, xp: 7, spawn: { biomes: ['any'], light: 'night', group: [1, 1], weight: 2 }, life: null, drops: [['ghost_wick', 1, 1]], coins: [5, 12], flies: true },
  rock_crab: { scale: 1.4, hp: 34, dmg: 7, speed: 1.4, hostile: 2, xp: 8, spawn: { biomes: ['cave', 'mountain', 'beach'], light: 'dark', group: [1, 1], weight: 2 }, life: null, drops: [['crab_shell', 1, 2], ['raw_meat', 0, 1]], coins: [4, 11], armor: 3 },
  // M5 (C-10.4): a rusty clockwork automaton; kỷ 2-3, so it only walks beyond 250 m from the village (minTier), and by
  // preference round the grand sites (the clock tower, the towns' workshops). It throws gears (ranged) and swings a claw up close.
  // M7 (C-10.5, C-10.6), kỷ 4: never in the normal spawn pool (minTier 99); src/server/sky.js puts Cá Đuối Trời round the sky
  // islands and Bè Cướp on wide water far from the village, and drives both. A sky-ray glides in rings round its island and
  // is passive until hit (then it dives and bites); a bandit raft drifts and its archer shoots arrows (a flight the player sees
  // and can step out of) at whoever comes within 26 m.
  mob_skyray: { scale: 1.6, hp: 80, dmg: 9, speed: 5.5, hostile: 1, xp: 30, spawn: { biomes: ['sky'], light: 'any', group: [1, 3], weight: 0, minTier: 99 }, life: null, drops: [['vay_ca_duoi', 1, 2], ['raw_fish', 0, 2, 0.5]], coins: [8, 18], flies: true, armor: 1 },
  mob_bandit_raft: { scale: 1, hp: 300, dmg: 7, speed: 2.4, hostile: 2, xp: 60, spawn: { biomes: ['river', 'ocean'], light: 'any', group: [1, 1], weight: 0, minTier: 99, water: true }, life: null, drops: [['planks', 3, 8], ['iron_ingot', 1, 3, 0.6], ['steel_plate', 0, 2, 0.3], ['cooked_fish', 1, 3, 0.5]], coins: [25, 60], armor: 2, ranged: { range: 26, every: 2.2, dmg: 7 } },
  mob_rustbot: { scale: 1.3, hp: 60, dmg: 6, speed: 2.0, hostile: 2, xp: 12, spawn: { biomes: ['any'], light: 'any', group: [1, 2], weight: 3, minTier: 2, site: 90 }, life: null, drops: [['rust_gear', 1, 2], ['iron_ingot', 0, 1, 0.35], ['coal', 0, 2, 0.4]], coins: [6, 15], armor: 2, ranged: { range: 10, every: 2.4, dmg: 6 } },
};
// Taming (W-6.10, WORLDS §6): how each species is won over. feed: `feeds` feedings inside `days` game days, at least `gap`
// days apart; halter: the item is put on once; bone: `feeds` bones, the wolf stops attacking for `calm` s after the first.
// Tamed animals have an owner, follow or stay (sit), and are saved with the owner. ride: the owner can mount and steer it.
export const TAME = {
  fox_ember: { how: 'feed', item: 'raw_meat', feeds: 3, days: 3, gap: 0.2 },
  buffalo_wind: { how: 'halter', item: 'rope_halter', ride: { speed: 6.2, seat: 1.45 } },
  wolf_ash: { how: 'bone', item: 'bone', feeds: 2, calm: 25 },
};
// Elites (Addendum 13): two ranks, modifiers that do not clash
export const ELITE = {
  tinh_anh: { vi: 'Tinh Anh', color: '#3b9cff', mods: [1, 1], scale: 1.2, hp: 2.5, dmg: 1.4, gear: [0.3, 1], coins: 4 },
  thu_linh: { vi: 'Thủ Lĩnh', color: '#ffc43d', mods: [2, 3], scale: 1.5, hp: 5, dmg: 1.8, gear: [1, 2], coins: 10 },
};
export const MODS = {
  toc_luot: { vi: 'Tốc Lướt', speed: 1.5 }, nham_thach: { vi: 'Nham Thạch', fireTrail: true, burstOnDeath: true },
  giap_guong: { vi: 'Giáp Gương', reflect: 0.25 }, lien_ket: { vi: 'Liên Kết', shareDamage: true },
  dich_chuyen: { vi: 'Dịch Chuyển', blink: 6 }, bao_sam: { vi: 'Bão Sấm', lightning: true },
  tuong_chan: { vi: 'Tường Chắn', walls: true }, hut_xoay: { vi: 'Hút Xoáy', pull: true },
  trieu_quan: { vi: 'Triệu Quân', summon: 2 }, khien_luan_phien: { vi: 'Khiên Luân Phiên', shield: 4 },
};
export const MOD_CLASH = [['toc_luot', 'hut_xoay'], ['dich_chuyen', 'tuong_chan']];
// gear drop chance per normal kill (A-25), by hostility
export const GEAR_CHANCE = { 0: 0, 1: 0.03, 2: 0.06 };
