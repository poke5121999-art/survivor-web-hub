// Items, tools, food, gear, recipes, smelting and block drops (M2). Pure data + small helpers, shared by server and
// client; the Sổ Vạn Vật and tools/check-content.mjs read the same tables. Block items use the block id (< 1000);
// every other item has an id >= 1000 that must never be reused once shipped.
import { BLOCKS, ID as B, KIND, BASE } from '../blocks.js?v=20261212g';

export const ITEMS = [];          // by id: { id, key, vi, en, kind, stack, era, ... }
export const ITEM = {};           // key -> id
function def(id, key, vi, en, kind, extra = {}) { const it = { id, key, vi, en, kind, stack: kind === 'tool' || kind === 'gear' ? 1 : 99, era: 1, ...extra }; ITEMS[id] = it; ITEM[key] = id; return it; }

// --- blocks as items ---------------------------------------------------------------------------------------------
const VI = {
  stone: 'Đá', dirt: 'Đất', grass: 'Cỏ', sand: 'Cát', log: 'Gỗ sồi gió', leaves: 'Lá sồi', snow: 'Tuyết', redrock: 'Đá son', gravel: 'Sỏi',
  planks: 'Ván gỗ', bamboo: 'Tre', cobble: 'Đá cuội', clay: 'Đất sét', pine_log: 'Gỗ thông', mangrove_log: 'Gỗ đước', torch: 'Đuốc',
  lacquer_red: 'Gỗ sơn son', roof_tile: 'Ngói', glowshroom: 'Nấm sáng', mossy: 'Đá rêu', stone_brick: 'Gạch đá', ancient_brick: 'Gạch cổ',
  gold_trim: 'Viền vàng', path: 'Đường đất', thatch: 'Rơm lợp', lantern: 'Đèn lồng', jade_tile: 'Ngói ngọc', black_lacquer: 'Sơn mài đen',
  bamboo_wall: 'Vách tre', slate: 'Đá phiến', limestone: 'Đá vôi', granite: 'Đá hoa cương', basalt: 'Đá bazan', fence_post: 'Cọc rào',
  lacquer_post: 'Cột sơn son', crafting_table: 'Bàn Thợ', furnace: 'Lò Luyện', chest: 'Rương', waystone: 'Cột Ấn Khắc', farmland: 'Đất ruộng',
  sapling: 'Cây non', bed: 'Giường', barometer: 'Phong Vũ Biểu', tallgrass: 'Cỏ cao', fern: 'Dương xỉ', flower_red: 'Hoa đỏ', flower_yellow: 'Hoa vàng',
  flower_blue: 'Hoa lam', drybush: 'Bụi khô', maple_leaves: 'Lá phong', pine_leaves: 'Lá thông', ore_coal: 'Quặng than', ore_copper: 'Quặng đồng',
  redsand: 'Cát đỏ', mangrove_leaves: 'Lá đước', snow_leaves: 'Lá tuyết', bamboo_leaves: 'Lá tre',
  ore_iron: 'Quặng sắt', ore_tin: 'Quặng thiếc', ore_silver: 'Quặng thanh ngân', ore_sulfur: 'Quặng lưu huỳnh', ore_jade: 'Quặng ngọc',
};
// furniture, trade goods and mechanism parts (rotated twins reuse the base name)
Object.assign(VI, { table: 'Bàn', chair: 'Ghế', bench: 'Ghế dài', bookshelf: 'Giá sách', goods_shelf: 'Kệ hàng', wardrobe: 'Tủ áo', barrel: 'Thùng gỗ', crate: 'Hòm gỗ',
  pot: 'Chum sành', rug_red: 'Thảm đỏ', rug_jade: 'Thảm ngọc', cushion: 'Nệm ngồi', curtain: 'Rèm cửa', floor_lamp: 'Đèn đứng', hearth: 'Bếp lò', anvil: 'Đe sắt',
  counter: 'Quầy hàng', altar: 'Bàn thờ', drum: 'Trống', bell: 'Chuông đồng', banner: 'Cờ phướn', brass: 'Khối đồng thau', gear_face: 'Mặt bánh răng',
  iron_block: 'Khối Sắt', tool_wall: 'Giá dụng cụ', hanging_lamp: 'Đèn treo', bonsai: 'Cây cảnh', teaset: 'Bộ ấm trà', gear_plate: 'Tấm bánh răng',
  gear_tooth: 'Răng bánh', spoke: 'Nan bánh' });
// M4 kinetics and machines, named by their base id (without _s / _x)
Object.assign(VI, { glass: 'Kính', steel_block: 'Khối Thép', steel_plate_block: 'Sàn Thép', concrete: 'Bê Tông', lacquer_jade: 'Ván sơn mài ngọc', lacquer_gold: 'Ván sơn mài vàng', lacquer_ink: 'Ván sơn mài mực', washer: 'Máng Rửa', oil_well: 'Giếng Dầu', refinery: 'Tháp Chưng Cất', cog_small: 'Bánh Răng Nhỏ', cog_large: 'Bánh Răng Lớn', gearbox: 'Hộp Số', clutch: 'Ly Hợp', clutch_off: 'Ly Hợp', waterwheel: 'Guồng Nước',
  windmill: 'Trục Cối Gió', sail: 'Cánh Buồm', steam_engine: 'Máy Hơi Nước', boiler: 'Nồi Hơi', combustion_engine: 'Động Cơ Đốt', belt: 'Băng Chuyền',
  arm: 'Tay Gắp', crusher: 'Cối Nghiền', press: 'Búa Ép', mixer: 'Thùng Trộn', smelter: 'Lò Luyện Kim', funnel: 'Phễu Lọc', splitter: 'Máng Chia',
  depot: 'Kho Tổng', blueprint_table: 'Bàn Bản Vẽ', shaft: 'Trục' });
const MAT_VI = { roof_tile: 'ngói', planks: 'ván', stone_brick: 'gạch đá', jade_tile: 'ngói ngọc', thatch: 'rơm', cobble: 'đá cuội', black_lacquer: 'sơn mài', ancient_brick: 'gạch cổ', lacquer_red: 'gỗ sơn son', lacquer_jade: 'ván sơn mài ngọc', lacquer_gold: 'ván sơn mài vàng', lacquer_ink: 'ván sơn mài mực', slate: 'đá phiến', limestone: 'đá vôi', granite: 'đá hoa cương', basalt: 'đá bazan', concrete: 'bê tông', steel_block: 'thép', glass: 'kính', mossy: 'đá rêu', bamboo_wall: 'vách tre', gold_trim: 'viền vàng', steel_plate_block: 'sàn thép', stone: 'đá', log: 'gỗ sồi', pine_log: 'gỗ thông', mangrove_log: 'gỗ đước', bamboo: 'tre' };
BLOCKS.forEach((b, i) => {
  if (!b) return;
  let vi = VI[b.id] || VI[b.id.replace(/_[nesw]$|_[xyz]$/, '')];
  const m = b.id.match(/^(.*)_(slab|stairs_[nesw])$/);
  if (m) vi = (m[2] === 'slab' ? 'Nửa khối ' : 'Bậc ') + (MAT_VI[m[1]] || m[1]);
  if (/^rice_/.test(b.id)) vi = 'Lúa';
  def(i, b.id, vi || b.id, b.id.replace(/_/g, ' '), 'block', { block: i, hidden: BASE[i] !== i || /_stairs_[esw]$/.test(b.id) || /^rice_/.test(b.id) || /^chair_[new]$|_z$/.test(b.id) || KIND[i] === 2 || i === B.bedrock || i === B.farmland || i === B.cloudstone });   // cloudstone: Tầng Mây (dimension, later)
});

// --- materials, food ---------------------------------------------------------------------------------------------
def(1000, 'stick', 'Que gỗ', 'Stick', 'material');
def(1001, 'coal', 'Than', 'Coal', 'material', { fuel: 8 });
def(1002, 'raw_copper', 'Đồng thô', 'Raw copper', 'material');
def(1003, 'raw_iron', 'Sắt thô', 'Raw iron', 'material');
def(1004, 'copper_ingot', 'Thỏi đồng', 'Copper ingot', 'material');
def(1005, 'iron_ingot', 'Thỏi sắt', 'Iron ingot', 'material');
def(1006, 'raw_tin', 'Thiếc thô', 'Raw tin', 'material');
def(1007, 'tin_ingot', 'Thỏi thiếc', 'Tin ingot', 'material');
def(1008, 'brass_ingot', 'Thỏi đồng thau', 'Brass ingot', 'material', { era: 2 });
def(1009, 'silver_dust', 'Bột thanh ngân', 'Silverblue dust', 'material', { era: 2 });
def(1010, 'sulfur', 'Lưu huỳnh', 'Sulfur', 'material');
def(1011, 'jade_gem', 'Ngọc lục', 'Jade', 'material');
def(1012, 'rice_grain', 'Hạt lúa', 'Rice seeds', 'food', { food: 1, plant: 'rice_0' });
def(1013, 'rice_bowl', 'Bát cơm', 'Bowl of rice', 'food', { food: 22 });
def(1014, 'raw_meat', 'Thịt sống', 'Raw meat', 'food', { food: 6 });
def(1015, 'cooked_meat', 'Thịt nướng', 'Roast meat', 'food', { food: 30 });
def(1016, 'leather', 'Da thuộc', 'Leather', 'material');
def(1017, 'feather', 'Lông vũ', 'Feather', 'material');
def(1018, 'bone', 'Xương', 'Bone', 'material');
def(1019, 'egg', 'Trứng', 'Egg', 'food', { food: 4 });
def(1020, 'raw_fish', 'Cá sống', 'Raw fish', 'food', { food: 5 });
def(1021, 'cooked_fish', 'Cá nướng', 'Grilled fish', 'food', { food: 24 });
def(1022, 'horn', 'Sừng trâu', 'Buffalo horn', 'material');
def(1023, 'glow_spores', 'Bào tử sáng', 'Glow spores', 'material');
def(1024, 'ember_fur', 'Lông lửa', 'Ember fur', 'material');
def(1025, 'tusk', 'Ngà lợn', 'Boar tusk', 'material');
def(1026, 'paper', 'Giấy', 'Paper', 'material');
def(1027, 'travel_charm', 'Bùa Ấn', 'Travel charm', 'material', { era: 2 });
def(1028, 'mud_clump', 'Bùn dẻo', 'Sticky mud', 'material');
def(1029, 'ghost_wick', 'Bấc đèn ma', 'Ghost wick', 'material');
def(1030, 'crab_shell', 'Vỏ cua đá', 'Rock crab shell', 'material');
def(1031, 'apple', 'Táo dại', 'Wild apple', 'food', { food: 12 });
def(1032, 'venison', 'Thịt hươu', 'Raw venison', 'food', { food: 7 });
def(1033, 'cooked_venison', 'Thịt hươu nướng', 'Roast venison', 'food', { food: 34 });
def(1034, 'goat_horn', 'Sừng dê núi', 'Crag goat horn', 'material');
// M4: products of the machines (CONTENT §5, §16): dusts from the crusher (×2 per ore), plates from the press, alloys
// from the mixer, steel from the smelter, fuel oil for the combustion engine
def(1040, 'iron_dust', 'Bột sắt', 'Iron dust', 'material'); def(1041, 'copper_dust', 'Bột đồng', 'Copper dust', 'material');
def(1042, 'tin_dust', 'Bột thiếc', 'Tin dust', 'material'); def(1043, 'coal_dust', 'Bột than', 'Coal dust', 'material');
def(1044, 'iron_plate', 'Tấm sắt', 'Iron plate', 'material'); def(1045, 'copper_plate', 'Tấm đồng', 'Copper plate', 'material');
def(1046, 'brass_plate', 'Tấm đồng thau', 'Brass plate', 'material'); def(1047, 'steel_ingot', 'Thỏi thép', 'Steel ingot', 'material');
def(1048, 'steel_plate', 'Tấm thép', 'Steel plate', 'material'); def(1049, 'bronze_ingot', 'Thỏi đồng điếu', 'Bronze ingot', 'material');
def(1050, 'gunpowder', 'Thuốc nổ', 'Gunpowder', 'material'); def(1051, 'fuel_oil', 'Dầu đốt', 'Fuel oil', 'material');
def(1057, 'lime', 'Vôi', 'Lime', 'material'); def(1058, 'crude_oil', 'Dầu thô', 'Crude oil', 'material');
def(1056, 'blueprint', 'Bản Vẽ', 'Blueprint', 'tool', { stack: 1 });
[['red', 'Đỏ'], ['yellow', 'Vàng'], ['blue', 'Lam'], ['jade', 'Ngọc'], ['black', 'Đen']].forEach(([k, v], i) => def(1060 + i, 'dye_' + k, 'Bột màu ' + v.toLowerCase(), k + ' dye', 'material'));
def(1054, 'sulfur_dust', 'Bột lưu huỳnh', 'Sulfur dust', 'material'); def(1055, 'silver_ingot', 'Thỏi thanh ngân', 'Silver ingot', 'material');

// --- tools: 1100 + tier*10 + type -------------------------------------------------------------------------------
export const TOOL_TYPES = ['pick', 'axe', 'shovel', 'sword', 'hoe'];
export const TIERS = [
  { key: 'wood', vi: 'gỗ', speed: 2, dur: 60, dmg: 2, mat: 'planks' },
  { key: 'stone', vi: 'đá', speed: 4, dur: 130, dmg: 3, mat: 'cobble' },
  { key: 'copper', vi: 'đồng', speed: 5.5, dur: 220, dmg: 4, mat: 'copper_ingot' },
  { key: 'iron', vi: 'sắt', speed: 7, dur: 400, dmg: 5, mat: 'iron_ingot' },
  { key: 'steel', vi: 'thép', speed: 9, dur: 800, dmg: 6, mat: 'steel_ingot' },   // M4: kỷ 3, steel from the smelter
];
const TOOL_VI = { pick: 'Cuốc chim', axe: 'Rìu', shovel: 'Xẻng', sword: 'Kiếm', hoe: 'Cuốc đất' };
TIERS.forEach((tr, t) => TOOL_TYPES.forEach((ty, k) => def(1100 + t * 10 + k, `${ty}_${tr.key}`, `${TOOL_VI[ty]} ${tr.vi}`, `${tr.key} ${ty}`, 'tool',
  { tool: { type: ty, tier: t, speed: tr.speed, dur: tr.dur, dmg: ty === 'sword' ? tr.dmg * 2 + 2 : ty === 'axe' ? tr.dmg + 2 : tr.dmg }, era: t >= 2 ? 1 : 1 })));

// --- gear (Addendum 4): 1300 + set*20 + slot -----------------------------------------------------------------------
export const SLOTS = ['head', 'chest', 'legs', 'feet', 'hands', 'main', 'off', 'back', 'neck', 'ring1', 'ring2', 'belt'];
export const SLOT_VI = { head: 'Đầu', chest: 'Áo', legs: 'Quần', feet: 'Giày', hands: 'Găng', main: 'Vũ khí chính', off: 'Tay phụ', back: 'Lưng', neck: 'Dây chuyền', ring1: 'Nhẫn', ring2: 'Nhẫn', belt: 'Thắt lưng' };
export const GEAR_SETS = [
  { key: 'leather', vi: 'da', tier: 0, def: 1, mat: 'leather', color: '#7a4a2a', trim: '#c9a24a' },
  { key: 'copper', vi: 'đồng', tier: 1, def: 2, mat: 'copper_ingot', color: '#b8683a', trim: '#e8b070' },
  { key: 'iron', vi: 'sắt', tier: 2, def: 3, mat: 'iron_ingot', color: '#8a929c', trim: '#2b3f73' },
  { key: 'steel', vi: 'thép', tier: 3, def: 4, mat: 'steel_plate', color: '#a7b0bb', trim: '#7a1d16' },
];
const ARMOR = { head: ['Mũ', 1, ['XXX', 'X X']], chest: ['Áo giáp', 3, ['X X', 'XXX', 'XXX']], legs: ['Quần giáp', 2, ['XXX', 'X X', 'X X']], feet: ['Giày', 1, ['X X', 'X X']], hands: ['Găng', 1, ['X X', 'XX ']] };
GEAR_SETS.forEach((st, si) => Object.entries(ARMOR).forEach(([slot, [vi, k]], j) => def(1300 + si * 20 + j, `${slot}_${st.key}`, `${vi} ${st.vi}`, `${st.key} ${slot}`, 'gear',
  { gear: { slot, set: st.key, tier: st.tier, base: { def: st.def * k, hp: slot === 'chest' ? 10 * (si + 1) : 0 } } })));
def(1380, 'shield_wood', 'Khiên gỗ', 'Wooden shield', 'gear', { gear: { slot: 'off', set: null, tier: 0, base: { def: 2, block: 0.3 } } });
def(1381, 'cloak_wind', 'Áo choàng gió', 'Wind cloak', 'gear', { gear: { slot: 'back', set: null, tier: 1, base: { speed: 0.05, def: 1 } } });
def(1382, 'jade_ring', 'Nhẫn ngọc', 'Jade ring', 'gear', { gear: { slot: 'ring', set: null, tier: 1, base: { luck: 3, hp: 5 } } });
def(1383, 'bone_necklace', 'Chuỗi xương', 'Bone necklace', 'gear', { gear: { slot: 'neck', set: null, tier: 0, base: { atk: 1 } } });
def(1384, 'leather_belt', 'Thắt lưng da', 'Leather belt', 'gear', { gear: { slot: 'belt', set: null, tier: 0, base: { hp: 5 } } });

// --- recipes: shaped, '#tag' or item key; station 'hand' (2x2) or 'table' (3x3) -----------------------------------
export const TAGS = { log: ['log', 'pine_log', 'mangrove_log'], leaves: ['leaves', 'pine_leaves', 'maple_leaves', 'mangrove_leaves', 'bamboo_leaves', 'snow_leaves'], stone: ['cobble', 'stone', 'slate', 'limestone', 'granite', 'basalt'], flower: ['flower_red', 'flower_yellow', 'flower_blue'] };
export const RECIPES = [];
function R(out, n, grid, keys, station = 'table') { RECIPES.push({ out: ITEM[out], n, grid, keys, station }); }
R('planks', 4, ['L'], { L: '#log' }, 'hand');
R('stick', 4, ['P', 'P'], { P: 'planks' }, 'hand');
R('crafting_table', 1, ['PP', 'PP'], { P: 'planks' }, 'hand');
R('torch', 4, ['C', 'S'], { C: 'coal', S: 'stick' }, 'hand');
R('furnace', 1, ['CCC', 'C C', 'CCC'], { C: '#stone' });
R('chest', 1, ['PPP', 'P P', 'PPP'], { P: 'planks' });
R('bed', 1, ['WWW', 'PPP'], { W: 'leather', P: 'planks' });
R('barometer', 1, [' G ', 'PCP', ' P '], { G: 'copper_ingot', P: 'planks', C: 'paper' });
R('paper', 3, ['BBB'], { B: 'bamboo' });
R('fence_post', 4, ['S', 'S'], { S: 'stick' }, 'hand');
R('lantern', 2, ['PTP', 'PPP'], { P: 'paper', T: 'torch' });
R('stone_brick', 4, ['SS', 'SS'], { S: 'stone' }, 'hand');
R('path', 4, ['GG'], { G: 'gravel' }, 'hand');
R('thatch', 2, ['GGG'], { G: 'tallgrass' });
R('roof_tile', 4, ['CC', 'CC'], { C: 'clay' });
R('lacquer_red', 4, ['PPP', 'PFP', 'PPP'], { P: 'planks', F: 'flower_red' });
R('jade_tile', 4, ['TJT'], { T: 'roof_tile', J: 'jade_gem' });
R('rice_bowl', 1, ['RRR', ' P '], { R: 'rice_grain', P: 'planks' });
for (const m of ['roof_tile', 'planks', 'stone_brick', 'jade_tile', 'thatch', 'cobble', 'black_lacquer', 'ancient_brick']) {
  R(m + '_slab', 6, ['MMM'], { M: m }); R(m + '_stairs_n', 4, ['M  ', 'MM ', 'MMM'], { M: m });
}
TIERS.forEach(tr => {
  const M = tr.mat.startsWith('#') ? tr.mat : tr.mat === 'cobble' ? '#stone' : tr.mat;
  R(`pick_${tr.key}`, 1, ['MMM', ' S ', ' S '], { M, S: 'stick' });
  R(`axe_${tr.key}`, 1, ['MM', 'MS', ' S'], { M, S: 'stick' });
  R(`shovel_${tr.key}`, 1, ['M', 'S', 'S'], { M, S: 'stick' });
  R(`sword_${tr.key}`, 1, ['M', 'M', 'S'], { M, S: 'stick' });
  R(`hoe_${tr.key}`, 1, ['MM', ' S', ' S'], { M, S: 'stick' });
});
GEAR_SETS.forEach(st => Object.entries(ARMOR).forEach(([slot, [, , grid]]) => R(`${slot}_${st.key}`, 1, grid, { X: st.mat })));
R('shield_wood', 1, ['PCP', 'PPP', ' P '], { P: 'planks', C: 'copper_ingot' });
R('cloak_wind', 1, ['F F', 'LLL', 'LLL'], { F: 'feather', L: 'leather' });
R('bone_necklace', 1, ['S S', ' B '], { S: 'stick', B: 'bone' });
R('leather_belt', 1, ['LCL'], { L: 'leather', C: 'copper_ingot' });
R('jade_ring', 1, [' J ', 'G G', ' G '], { J: 'jade_gem', G: 'brass_ingot' });
R('brass_ingot', 2, ['CT'], { C: 'copper_ingot', T: 'tin_ingot' });
R('waystone', 1, ['SJS', 'SBS', 'SSS'], { S: 'stone_brick', J: 'jade_gem', B: 'brass_ingot' });
// furniture and decor (Addendum 15)
R('table', 1, ['PPP', 'S S'], { P: 'planks', S: 'stick' }); R('chair_s', 2, ['P  ', 'PPP', 'S S'], { P: 'planks', S: 'stick' }); R('bench_x', 2, ['PPP', 'S S'], { P: 'planks_slab', S: 'stick' });
R('bookshelf', 1, ['PPP', 'BBB', 'PPP'], { P: 'planks', B: 'paper' }); R('goods_shelf', 1, ['PPP', 'CCC', 'PPP'], { P: 'planks', C: 'clay' }); R('wardrobe', 1, ['PP', 'PP', 'PP'], { P: 'planks' });
R('barrel', 1, ['PIP', 'P P', 'PIP'], { P: 'planks', I: 'iron_ingot' }); R('crate', 2, ['P P', ' P ', 'P P'], { P: 'planks' }); R('pot', 2, ['C C', ' C '], { C: 'clay' });
R('rug_red', 2, ['WWW'], { W: 'flower_red' }); R('rug_jade', 2, ['WWW'], { W: 'fern' }); R('cushion', 2, ['LL'], { L: 'leather' }); R('curtain_x', 2, ['LL', 'LL', 'LL'], { L: 'feather' });
R('floor_lamp', 1, [' A ', ' S ', ' P '], { A: 'paper', S: 'stick', P: 'planks_slab' }); R('hanging_lamp', 2, [' S ', 'APA', ' A '], { A: 'paper', S: 'stick', P: 'torch' });
R('hearth', 1, ['CCC', 'C#C'], { C: '#stone', '#': 'coal' }); R('anvil', 1, ['III', ' I ', 'III'], { I: 'iron_ingot' }); R('counter', 2, ['PPP', 'PPP'], { P: 'planks' });
R('altar', 1, ['GGG', 'LLL', 'L L'], { G: 'gold_trim', L: 'lacquer_red' }); R('drum', 1, ['LLL', 'P P', 'PPP'], { L: 'leather', P: 'lacquer_red' }); R('bell', 1, [' I ', 'BBB', 'B B'], { I: 'iron_ingot', B: 'brass_ingot' });
R('banner_x', 2, ['FFF', 'FFF', ' S '], { F: 'feather', S: 'stick' }); R('brass', 1, ['BBB', 'BBB', 'BBB'], { B: 'brass_ingot' }); R('gear_face', 4, ['B B', ' I ', 'B B'], { B: 'brass_ingot', I: 'iron_ingot' });
R('iron_block', 1, ['III', 'III', 'III'], { I: 'iron_ingot' }); R('tool_wall', 1, ['PPP', 'TST', 'PPP'], { P: 'planks', T: 'stick', S: 'copper_ingot' }); R('bonsai', 1, [' L ', ' C '], { L: 'sapling', C: 'pot' });
R('gold_trim', 4, ['BB'], { B: 'brass_ingot' }); R('black_lacquer', 4, ['PPP', 'PCP', 'PPP'], { P: 'planks', C: 'coal' }); R('lacquer_post', 4, ['L', 'L', 'L'], { L: 'lacquer_red' }); R('bamboo_wall', 4, ['BB', 'BB'], { B: 'bamboo' });
R('gear_plate_x', 4, ['BBB', 'B B', 'BBB'], { B: 'brass' }); R('gear_tooth_x', 8, ['B B', ' B ', 'B B'], { B: 'brass' }); R('spoke_x', 4, ['I I', ' I ', 'I I'], { I: 'iron_ingot' });
R('shaft_x', 4, ['I', 'I', 'I'], { I: 'iron_ingot' }); R('teaset', 1, ['C C', 'CCC'], { C: 'clay' });
// M4 machines (Bàn Thợ). Kỷ 2: wood/brass/iron; kỷ 3 (steam, mixer, smelter, depot): steel and plates
R('cog_small_x', 2, [' P ', 'PBP', ' P '], { P: 'planks', B: 'brass_ingot' }); R('cog_large_x', 1, ['PPP', 'PCP', 'PPP'], { P: 'planks', C: 'cog_small_x' });
R('gearbox', 1, ['CIC', 'IPI', 'CIC'], { C: 'cog_small_x', I: 'iron_ingot', P: 'planks' }); R('clutch', 1, ['I', 'G', 'C'], { I: 'iron_ingot', G: 'gearbox', C: 'copper_ingot' });
R('waterwheel_x', 1, ['PPP', 'PSP', 'PPP'], { P: 'planks', S: 'shaft_x' }); R('windmill_x', 1, ['III', 'CSC', 'III'], { I: 'iron_ingot', C: 'cog_small_x', S: 'shaft_x' });
R('sail', 2, ['SSS', 'PPP'], { S: 'paper', P: 'stick' }); R('belt_s', 6, ['LLL', 'SBS'], { L: 'leather', S: 'shaft_x', B: 'brass_ingot' });
R('arm_s', 1, ['BB ', ' B ', 'ICI'], { B: 'brass_ingot', I: 'iron_ingot', C: 'cog_small_x' }); R('crusher_s', 1, ['ICI', 'C C', 'III'], { I: 'iron_ingot', C: 'cog_large_x' });
R('press_s', 1, ['ISI', 'IBI', 'III'], { I: 'iron_ingot', S: 'shaft_x', B: 'iron_block' }); R('funnel_s', 2, ['B B', ' P '], { B: 'brass_ingot', P: 'belt_s' });
R('splitter_s', 2, [' I ', 'PPP'], { I: 'iron_ingot', P: 'belt_s' });
R('boiler', 1, ['PPP', 'P P', 'PPP'], { P: 'copper_plate' }); R('steam_engine_s', 1, ['SSS', 'CGC', 'PPP'], { S: 'steel_plate', C: 'cog_large_x', G: 'gearbox', P: 'iron_plate' });
R('mixer_s', 1, ['PSP', 'P P', 'PCP'], { P: 'copper_plate', S: 'shaft_x', C: 'cog_small_x' }); R('smelter_s', 1, ['BBB', 'BFB', 'BIB'], { B: 'stone_brick', F: 'furnace', I: 'iron_plate' });
R('depot', 1, ['CPC', 'P P', 'CPC'], { C: 'chest', P: 'iron_plate' }); R('blueprint_table', 1, ['PPP', 'WWW', 'W W'], { P: 'paper', W: 'planks' });
R('blueprint', 1, ['PPP', 'PIP', 'PPP'], { P: 'paper', I: 'coal_dust' }, 'blueprint_table');
R('steel_block', 1, ['SSS', 'SSS', 'SSS'], { S: 'steel_ingot' }); R('steel_plate_block', 4, ['SS', 'SS'], { S: 'steel_plate' }, 'hand');
R('lacquer_jade', 4, ['PPP', 'PDP', 'PPP'], { P: 'planks', D: 'dye_jade' }); R('lacquer_gold', 4, ['PPP', 'PDP', 'PPP'], { P: 'planks', D: 'dye_yellow' }); R('lacquer_ink', 4, ['PPP', 'PDP', 'PPP'], { P: 'planks', D: 'dye_black' });
R('washer_s', 1, ['I I', 'IWI', 'ICI'], { I: 'iron_plate', W: 'bamboo', C: 'cog_small_x' }); R('oil_well', 1, ['SPS', ' P ', 'SGS'], { S: 'steel_plate', P: 'shaft_x', G: 'gearbox' });
R('refinery', 1, ['SPS', 'SFS', 'SPS'], { S: 'steel_plate', P: 'copper_plate', F: 'smelter_s' });
R('combustion_engine_s', 1, ['SSS', 'GBG', 'SSS'], { S: 'steel_plate', G: 'cog_large_x', B: 'bronze_ingot' });
R('redsand', 4, ['SR', 'RS'], { S: 'sand', R: 'redrock' }, 'hand');
R('travel_charm', 2, ['PSP', 'SJS', 'PSP'], { P: 'paper', S: 'silver_dust', J: 'jade_gem' });

// --- furnace -----------------------------------------------------------------------------------------------------
export const SMELT = [['limestone', 'lime'], ['raw_copper', 'copper_ingot'], ['raw_iron', 'iron_ingot'], ['raw_tin', 'tin_ingot'], ['raw_meat', 'cooked_meat'], ['raw_fish', 'cooked_fish'], ['venison', 'cooked_venison'],
  ['sand', 'glass'], ['cobble', 'stone'], ['log', 'coal'], ['pine_log', 'coal'], ['clay', 'roof_tile']].map(([a, b]) => ({ in: ITEM[a], out: ITEM[b], time: 6 }));
export const FUEL = { [ITEM.coal]: 8, [ITEM.planks]: 1.5, [ITEM.log]: 1.5, [ITEM.pine_log]: 1.5, [ITEM.mangrove_log]: 1.5, [ITEM.stick]: 0.5, [ITEM.bamboo]: 0.5 };   // smelts per item

// --- digging: material class, harvest tier, drops ---------------------------------------------------------------
const ORE_TIER = { ore_coal: 0, ore_copper: 1, ore_tin: 1, ore_sulfur: 1, ore_iron: 2, ore_silver: 2, ore_jade: 2 };
export function blockClass(b) {
  const id = BLOCKS[b].id;
  if (KIND[b] === 1 || KIND[b] === 3) return 'plant';
  if (/leaves/.test(id)) return 'leaves';
  if (/^(cog_|gearbox|clutch|waterwheel|windmill|sail|steam_engine|boiler|combustion_engine|belt_|arm_|crusher|press_|mixer|smelter|funnel|splitter|depot|blueprint_table|shaft_)/.test(id)) return 'machine';   // M4: any hand gets them back
  if (/log|planks|bamboo|thatch|lacquer|fence|post|wall|table|chest|bed|barometer/.test(id)) return 'wood';
  if (/sand|gravel|snow|dirt|grass|clay|path|farmland/.test(id)) return 'soil';
  return 'stone';
}
const HARD = { plant: 0.05, leaves: 0.3, soil: 0.6, wood: 2.0, stone: 3.0, machine: 1.2 };
const BEST = { soil: 'shovel', wood: 'axe', stone: 'pick', leaves: 'hoe', machine: 'pick' };
// seconds to dig block b with item (or empty hand), and whether it drops anything
export function digTime(b, itemId) {
  const id = BLOCKS[b].id, cls = blockClass(b), t = itemId ? ITEMS[itemId] && ITEMS[itemId].tool : null;
  if (b === B.bedrock || b === B.waystone) return { time: Infinity, drops: false };
  let time = HARD[cls] * (/ore_/.test(id) ? 1.3 : 1) * (id === 'obsidian' ? 10 : 1);
  const right = t && BEST[cls] === t.type;
  if (right) time /= t.speed;
  const need = ORE_TIER[id] ?? (cls === 'stone' ? 0 : -1);
  const drops = need < 0 || (t && t.type === 'pick' && t.tier >= need);
  if (cls === 'stone' && !(t && t.type === 'pick')) time *= 1.7;
  return { time: Math.max(0.05, time), drops };
}
// what digging block b drops: [[itemId, n]]; rnd() in [0,1) supplied by the caller (server, seeded)
export function dropsOf(b, rnd) {
  const id = BLOCKS[b].id;
  switch (id) {
    case 'stone': return [[B.cobble, 1]];
    case 'grass': case 'farmland': case 'path': return [[B.dirt, 1]];
    case 'ore_coal': return [[ITEM.coal, 1]];
    case 'ore_copper': return [[ITEM.raw_copper, 1 + (rnd() < 0.3)]];
    case 'ore_iron': return [[ITEM.raw_iron, 1]];
    case 'ore_tin': return [[ITEM.raw_tin, 1]];
    case 'ore_silver': return [[ITEM.silver_dust, 2]];
    case 'ore_sulfur': return [[ITEM.sulfur, 2]];
    case 'ore_jade': return [[ITEM.jade_gem, 1]];
    case 'tallgrass': case 'fern': return rnd() < 0.15 ? [[ITEM.rice_grain, 1]] : [];
    case 'rice_3': return [[ITEM.rice_grain, 2 + Math.floor(rnd() * 3)]];
    case 'rice_0': case 'rice_1': case 'rice_2': return [[ITEM.rice_grain, 1]];
    case 'lava': case 'water': case 'bedrock': case 'waystone': return [];
  }
  if (/leaves/.test(id)) { const r = rnd(); return r < 0.06 ? [[B.sapling, 1]] : r < 0.12 ? [[ITEM.stick, 1]] : r < 0.16 && id === 'leaves' ? [[ITEM.apple, 1]] : []; }
  return [[BASE[b], 1]];   // rotated twins drop their base item
}
export const itemName = (id, lang = 'vi') => { const it = ITEMS[id]; return it ? (lang === 'en' ? it.en : it.vi) : '?'; };
