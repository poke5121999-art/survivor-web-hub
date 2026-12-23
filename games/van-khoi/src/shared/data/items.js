// Items, tools, food, gear, recipes, smelting and block drops (M2). Pure data + small helpers, shared by server and
// client; the Sổ Vạn Vật and tools/check-content.mjs read the same tables. Block items use the block id (< 1000);
// every other item has an id >= 1000 that must never be reused once shipped.
import { BLOCKS, ID as B, KIND, BASE, MACHINE_LIKE, TERRAIN_SLAB } from '../blocks.js?v=20261223a';
import { GUNS, ATTACH } from './guns.js?v=20261223a';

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
  lacquer_post: 'Cột sơn son', crafting_table: 'Bàn Thợ', furnace: 'Lò Luyện', chest: 'Rương', da_dan_duong: 'Đá Dẫn Đường', farmland: 'Đất ruộng',
  sapling: 'Cây non', bed: 'Giường', barometer: 'Phong Vũ Biểu', tallgrass: 'Cỏ cao', fern: 'Dương xỉ', flower_red: 'Hoa đỏ', flower_yellow: 'Hoa vàng',
  flower_blue: 'Hoa lam', drybush: 'Bụi khô', maple_leaves: 'Lá phong', pine_leaves: 'Lá thông', ore_coal: 'Quặng than', ore_copper: 'Quặng đồng',
  redsand: 'Cát đỏ', xt_adobe: 'Đất nung trát', xt_lime: 'Vôi trắng', xt_sandstone: 'Sa thạch son', xt_brick: 'Gạch sa thạch', xt_terracotta: 'Ngói đất nung', xt_turquoise: 'Gạch men lam', xt_carved: 'Sa thạch chạm', xt_awning: 'Mái bạt sọc', xt_paving: 'Đá lát son', xt_jar: 'Bình gốm', xt_fountain: 'Đài nước', xt_pillar: 'Cột sa thạch', rug_turquoise: 'Thảm lam', mangrove_leaves: 'Lá đước', snow_leaves: 'Lá tuyết', bamboo_leaves: 'Lá tre',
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
  depot: 'Kho Tổng', blueprint_table: 'Bàn Bản Vẽ', shaft: 'Trục', mech_workbench: 'Bàn Thợ Cơ' });
Object.assign(VI, { rail: 'Ray', mine_cart: 'Xe goòng' });
// M6 trains (CONTENT §6)
Object.assign(VI, { rail_lever: 'Ghi Bẫy', rail_sw: 'Ghi Ray Giao Cắt', ship_counter: 'Quầy Gửi Hàng' });   // M6 boss 3: the switch lever of Vòng Ray Cổ (decorative when placed by a player)
Object.assign(VI, { bogey: 'Bộ Bánh Toa', train_controls: 'Ghế Lái Tàu', station: 'Nhà Ga', schedule: 'Bảng Lịch Trình', loader: 'Cửa Bốc Dỡ', signal: 'Đèn Tín Hiệu', coupler: 'Móc Nối' });   // M5 generator v6: Mỏ Bỏ Hoang
const MAT_VI = { grass: 'cỏ', dirt: 'đất', sand: 'cát', snow: 'tuyết', gravel: 'sỏi', redrock: 'đá son', xt_brick: 'gạch sa thạch', xt_terracotta: 'ngói đất nung', xt_lime: 'vôi trắng', xt_turquoise: 'gạch men lam', roof_tile: 'ngói', planks: 'ván', stone_brick: 'gạch đá', jade_tile: 'ngói ngọc', thatch: 'rơm', cobble: 'đá cuội', black_lacquer: 'sơn mài', ancient_brick: 'gạch cổ', lacquer_red: 'gỗ sơn son', lacquer_jade: 'ván sơn mài ngọc', lacquer_gold: 'ván sơn mài vàng', lacquer_ink: 'ván sơn mài mực', slate: 'đá phiến', limestone: 'đá vôi', granite: 'đá hoa cương', basalt: 'đá bazan', concrete: 'bê tông', steel_block: 'thép', glass: 'kính', mossy: 'đá rêu', bamboo_wall: 'vách tre', gold_trim: 'viền vàng', steel_plate_block: 'sàn thép', stone: 'đá', log: 'gỗ sồi', pine_log: 'gỗ thông', mangrove_log: 'gỗ đước', bamboo: 'tre' };
BLOCKS.forEach((b, i) => {
  if (!b) return;
  let vi = VI[b.id] || VI[b.id.replace(/_[nesw]$|_[xyz]$/, '')];
  const m = b.id.match(/^(.*)_(slab|stairs_[nesw])$/);
  if (m) vi = (m[2] === 'slab' ? 'Nửa khối ' : 'Bậc ') + (MAT_VI[m[1]] || m[1]);
  if (/^rice_/.test(b.id)) vi = 'Lúa';
  if (/^rail_sw_/.test(b.id)) vi = 'Ghi Ray Giao Cắt';
  if (/^rail_(c_|up_)/.test(b.id)) vi = 'Ray';   // M6: every rail piece is the Ray item
  if (b.id === 'loader_unload') vi = 'Cửa Bốc Dỡ'; if (b.id === 'signal_red') vi = 'Đèn Tín Hiệu';
  def(i, b.id, vi || b.id, b.id.replace(/_/g, ' '), 'block', { block: i, hidden: BASE[i] !== i || /_stairs_[esw]$/.test(b.id) || /^rice_/.test(b.id) || /^chair_[new]$|_z$/.test(b.id) || KIND[i] === 2 || i === B.bedrock || i === B.farmland || i === B.cloudstone || TERRAIN_SLAB[i] });   // cloudstone: Tầng Mây (dimension, later)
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
// washed dust is a different item from plain dust: the washer's output cannot be washed again (acceptance M4 #6),
// and it smelts to the same ingot as the plain dust does
def(1070, 'iron_dust_w', 'Bột sắt đã rửa', 'Washed iron dust', 'material'); def(1071, 'copper_dust_w', 'Bột đồng đã rửa', 'Washed copper dust', 'material'); def(1072, 'tin_dust_w', 'Bột thiếc đã rửa', 'Washed tin dust', 'material');
def(1054, 'sulfur_dust', 'Bột lưu huỳnh', 'Sulfur dust', 'material'); def(1055, 'silver_ingot', 'Thỏi thanh ngân', 'Silver ingot', 'material');

// M5-B towns: trade goods of Xích Thạch (ids 2300–2399 are this block's)
def(2300, 'xt_amphora', 'Bình Gốm Xích Thạch', 'Xich Thach amphora', 'material', { era: 2 });
def(2301, 'xt_pigment', 'Bột Màu Son', 'Ochre pigment', 'material', { era: 2 });
def(2302, 'xt_carpet', 'Thảm Dệt Sa Mạc', 'Desert carpet', 'material', { era: 2 });
def(2303, 'xt_dates', 'Chà Là Khô', 'Dried dates', 'food', { food: 14 });
def(2304, 'xt_flatbread', 'Bánh Nướng Đá', 'Stone-baked flatbread', 'food', { food: 20 });
// M5 fauna (ids 2400–2499): taming and Rối Gỉ
def(2405, 'rope_halter', 'Dây Cương', 'Rope halter', 'material');
// W-7.6: Bột Mực comes from filling Sổ Sinh Vật pages; it buys decorative blueprints (plan: the recipes it opens, see PLANS below)
def(2407, 'bot_muc', 'Bột Mực', 'Ink powder', 'material', { lore: 'Điền một trang Sổ Sinh Vật thì được một ít. Đổi bản vẽ trang trí ở Thầy Nghề hoặc thương nhân.' });
def(2430, 'bv_xt_da', 'Bản Vẽ Đá Xích Thạch', 'Plan: Xich Thach stone', 'material', { era: 2, stack: 1, plan: 'xt_da', lore: 'Dùng để học cách chế đá lát, sa thạch chạm và cột sa thạch ở bàn chế.' });
def(2431, 'bv_xt_men', 'Bản Vẽ Men Lam', 'Plan: blue glaze', 'material', { era: 2, stack: 1, plan: 'xt_men', lore: 'Dùng để học cách chế gạch men lam, thảm lam và ngói đất nung.' });
def(2432, 'bv_xt_nuoc', 'Bản Vẽ Đài Nước', 'Plan: fountain', 'material', { era: 2, stack: 1, plan: 'xt_nuoc', lore: 'Dùng để học cách chế đài nước, bình gốm và mái bạt sọc.' });
def(2406, 'rust_gear', 'Bánh Răng Gỉ', 'Rusty gear', 'material', { era: 2 });

// M6 trains and vehicles (ids 2600–2649): the rail ruler lays a run of rails between two clicked points; the minecart and
// the bamboo raft are ready-made vehicles (CONTENT §4: no physics body)
def(2600, 'thuoc_ray', 'Thước Ray', 'Rail ruler', 'tool', { era: 3, stack: 1, lore: 'Bấm chuột phải điểm đầu rồi điểm cuối: đặt ray theo đường thẳng, rẽ cong, lên dốc. Mỗi ô tốn 1 Ray trong túi (chế độ sáng tạo thì miễn phí).' });
def(2601, 'minecart', 'Xe Goòng', 'Minecart', 'material', { era: 3, stack: 1, vehicle: 'minecart', lore: 'Bấm chuột phải lên ray để đặt. Ngồi vào rồi W/S để đẩy theo ray, Shift để xuống.' });
def(2602, 'raft_bamboo', 'Bè Tre', 'Bamboo raft', 'material', { era: 1, stack: 1, vehicle: 'raft', lore: 'Bấm chuột phải lên mặt nước để thả bè. Ngồi lên, W/A/S/D để chèo, Shift để lên bờ.' });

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
// the sixth piece of a set (A4-8): a belt, id 1305 + set*20
GEAR_SETS.forEach((st, si) => { def(1305 + si * 20, `belt_${st.key}`, `Đai ${st.vi}`, `${st.key} belt`, 'gear', { gear: { slot: 'belt', set: st.key, tier: st.tier, base: { def: st.def, hp: 5 * (si + 1) } } }); });
def(1380, 'shield_wood', 'Khiên gỗ', 'Wooden shield', 'gear', { gear: { slot: 'off', set: null, tier: 0, base: { def: 2, block: 0.3 } } });
def(1381, 'cloak_wind', 'Áo choàng gió', 'Wind cloak', 'gear', { gear: { slot: 'back', set: null, tier: 1, base: { speed: 0.05, def: 1 } } });
def(1382, 'jade_ring', 'Nhẫn ngọc', 'Jade ring', 'gear', { gear: { slot: 'ring', set: null, tier: 1, base: { luck: 3, hp: 5 } } });
def(1383, 'bone_necklace', 'Chuỗi xương', 'Bone necklace', 'gear', { gear: { slot: 'neck', set: null, tier: 0, base: { atk: 1 } } });
def(1384, 'leather_belt', 'Thắt lưng da', 'Leather belt', 'gear', { gear: { slot: 'belt', set: null, tier: 0, base: { hp: 5 } } });
// M5-D bosses (ids 2200-2299): summon items, boss materials, named gear (fixed base stats; `named.r` is the fixed rarity,
// the rest of the rolls are drawn when it drops). Loot tables live in data/bosses.js.
def(2200, 'root_seed', 'Hạt Rễ Đen', 'Black root seed', 'material', { summon: 'moc_quy', stack: 4, lore: 'Gọi Mộc Quỷ Rễ Sâu: cầm nó, bấm phải tại bàn thờ rễ trong hang.' });
def(2201, 'ore_bait', 'Mồi Quặng', 'Ore bait', 'material', { summon: 'giun_khoan', stack: 4, era: 2, lore: 'Gọi Giun Khoan Mỏ Sâu: cầm nó, bấm phải tại Hố Khoan.' });
def(2202, 'living_sap_core', 'Lõi Nhựa Sống', 'Living sap core', 'material');
def(2203, 'heartwood', 'Gỗ Lõi', 'Heartwood', 'material');
def(2204, 'live_steel_scale', 'Vảy Thép Sống', 'Living steel scale', 'material', { era: 2 });
def(2205, 'rough_drill_bit', 'Mũi Khoan Thô', 'Rough drill bit', 'material', { era: 2 });
def(2206, 'elite_essence', 'Tinh Chất Tinh Anh', 'Elite essence', 'material');
// M6 boss 3 (Đầu Tàu Ma, kỷ 3): the whistle that calls it, and what it leaves behind (PROGRESSION §2: Lò Tim Than ×1, Ray Cổ ×16)
def(2207, 'coi_tau_ma', 'Còi Tàu Ma', 'Ghost whistle', 'material', { summon: 'dau_tau_ma', stack: 4, era: 3, lore: 'Gọi Đầu Tàu Ma: cầm còi, bấm phải ở bàn thờ giữa Vòng Ray Cổ (Hẻm Đá Son).' });
def(2208, 'coal_heart_core', 'Lò Tim Than', 'Coal-heart firebox', 'material', { era: 3, lore: 'Lò đốt của Đầu Tàu Ma, than trong đó cháy mãi không tàn. Chế Phôi Thép và Bình Hơi.' });
def(2209, 'ancient_rail', 'Ray Cổ', 'Ancient rail', 'material', { era: 3, lore: 'Thanh ray của tuyến cổ, thép tốt hơn thép bây giờ. Hai thanh rèn được 24 ô ray.' });
const NAMED = (id, key, vi, en, slot, base, named) => def(id, key, vi, en, 'gear', { gear: { slot, set: null, tier: named.r >= 4 ? 3 : 2, base }, named });
NAMED(2210, 'named_root_crown', 'Mão Rễ Ngàn Năm', 'Thousand-year root crown', 'head', { def: 6, hp: 20, regen: 1 }, { r: 3, by: 'moc_quy', colors: [0x4a3a22, 0x6fbf4a], aura: { color: '#7ddf5a', kind: 'mote' }, lore: 'Mão mọc từ đỉnh đầu Mộc Quỷ; mỗi mùa mưa nó lại nảy thêm một cành non.' });
NAMED(2211, 'named_sap_amulet', 'Dây Chuyền Nhựa Sống', 'Living sap amulet', 'neck', { hp: 25, regen: 3, luck: 3 }, { r: 4, by: 'moc_quy', colors: [0x5a4a2a, 0x8aff6a], aura: { color: '#9aff6a', kind: 'mote' }, lore: 'Một giọt nhựa còn đập như trái tim, kẻ đeo nó nghe thấy rừng thở.' });
NAMED(2212, 'named_heart_blade', 'Lưỡi Gỗ Lõi', 'Heartwood blade', 'main', { atk: 6, crit: 4 }, { r: 3, by: 'moc_quy', colors: [0x6b4423, 0xc9a24a], aura: { color: '#d9b25a', kind: 'mote' }, lore: 'Chặt từ lõi cây già nhất rừng tre, lưỡi chưa mài mà vẫn cắt được sương.' });
NAMED(2213, 'named_bark_cloak', 'Áo Choàng Vỏ Rêu', 'Mossbark cloak', 'back', { def: 4, hp: 15, speed: 0.05 }, { r: 3, by: 'moc_quy', colors: [0x3a5a2a, 0x8aff6a], aura: { color: '#7ddf5a', kind: 'mote' }, lore: 'Vỏ rêu xanh khoác lên vai ấm như bếp, đứng yên một lúc là chim sẻ đậu.' });
NAMED(2220, 'named_drill_helm', 'Mũ Khoan Đồng', 'Brass drill helm', 'head', { def: 8, hp: 15, atk: 2 }, { r: 3, by: 'giun_khoan', colors: [0xb8683a, 0xffb040], aura: { color: '#ffa030', kind: 'spark' }, lore: 'Mũ rèn từ mũi khoan gãy, đội vào là nghe tiếng bánh răng đếm nhịp tim.' });
NAMED(2221, 'named_gear_belt', 'Đai Bánh Răng Sống', 'Living gear belt', 'belt', { hp: 30, def: 3, crit: 3 }, { r: 4, by: 'giun_khoan', colors: [0x8a929c, 0xffb040], aura: { color: '#ffb040', kind: 'spark' }, lore: 'Những bánh răng trên đai tự xoay khi chủ nhân bước, không cần ai lên dây.' });
NAMED(2222, 'named_scale_cuirass', 'Giáp Vảy Thép', 'Steel-scale cuirass', 'chest', { def: 12, hp: 35 }, { r: 4, by: 'giun_khoan', colors: [0xa7b0bb, 0xff7a2a], aura: { color: '#ff8a3a', kind: 'spark' }, lore: 'Mỗi vảy là một mảnh da giun, nguội rồi vẫn nóng như vừa ra lò.' });
NAMED(2223, 'named_pitch_ring', 'Nhẫn Mũi Khoan', 'Drillpoint ring', 'ring', { atk: 5, crit: 8, hp: 20 }, { r: 5, by: 'giun_khoan', colors: [0xffe27a, 0xff7a2a], aura: { color: '#ffe27a', kind: 'crown' }, lore: 'Kỷ Vật của kỷ Bánh Răng: đào xuyên đá chưa đủ, nó đòi xuyên cả số phận.' });
NAMED(2230, 'named_wolf_fang', 'Nanh Sói Đầu Đàn', 'Packleader fang', 'neck', { atk: 2, crit: 3, speed: 0.04 }, { r: 3, by: 'elite', colors: [0xd8d2c4, 0x8a929c], aura: { color: '#b0c8ff', kind: 'mote' }, lore: 'Chiếc nanh của con sói dẫn đàn; đeo nó, đêm tối bớt đáng sợ.' });
NAMED(2231, 'named_elite_band', 'Vòng Tay Thủ Lĩnh', 'Warlord band', 'ring', { def: 3, hp: 12, luck: 2 }, { r: 3, by: 'elite', colors: [0xc9a24a, 0xb05cff], aura: { color: '#c080ff', kind: 'mote' }, lore: 'Vòng của kẻ từng cầm đầu cả bầy, đã nhẵn vì máu và sương.' });
NAMED(2240, 'named_ghost_lamp', 'Đèn Bão Tàu Ma', 'Ghost-train storm lamp', 'neck', { hp: 30, regen: 2, luck: 3 }, { r: 4, by: 'dau_tau_ma', colors: [0x2a2f3a, 0x7af0ff], aura: { color: '#7af0ff', kind: 'mote' }, lore: 'Ngọn đèn treo đầu tàu ma, gió nào cũng không thổi tắt; ban đêm nó soi cả đường ray đã mất.' });
NAMED(2241, 'named_conductor_coat', 'Áo Khoác Trưởng Tàu', 'Conductor coat', 'chest', { def: 14, hp: 30 }, { r: 3, by: 'dau_tau_ma', colors: [0x1d2433, 0xc9a24a], aura: { color: '#c9a24a', kind: 'spark' }, lore: 'Áo của người lái chuyến tàu cuối cùng; khuy đồng vẫn sáng như hôm tàu rời ga.' });
NAMED(2242, 'named_rail_spike', 'Đinh Ray Gãy', 'Broken rail spike', 'main', { atk: 8, crit: 5 }, { r: 3, by: 'dau_tau_ma', colors: [0x6a6f78, 0xff7a2a], aura: { color: '#ff8a3a', kind: 'spark' }, lore: 'Cây đinh nhổ lên từ tà vẹt cổ, đầu đinh còn nóng hơi của đầu tàu.' });
NAMED(2243, 'named_whistle_ring', 'Nhẫn Còi Hú', 'Howling whistle ring', 'ring', { atk: 6, crit: 9, hp: 25, speed: 0.04 }, { r: 5, by: 'dau_tau_ma', colors: [0xffe27a, 0x7af0ff], aura: { color: '#bff6ff', kind: 'crown' }, lore: 'Kỷ Vật của kỷ Hơi Nước: thổi vào nhẫn thì xa xa có tiếng còi tàu đáp lại.' });

// M5-A classes (ids 2000-2099): job-change rewards and respec items; granted by the class server, so hidden from the book
{
  const W = (id, key, vi, en, type, dmg, job) => def(id, key, vi, en, 'tool', { hidden: true, era: 2, tool: { type, tier: 2, speed: 5, dur: 600, dmg }, req: { lv: 15, job } });
  W(2000, 'cle_tho_may', 'Cờ Lê Thợ Máy', 'Mechanist wrench', 'pick', 9, 'tho_may');
  W(2001, 'riu_hoa_tieu', 'Rìu Hoa Tiêu', 'Pilot hatchet', 'axe', 9, 'hoa_tieu');
  W(2002, 'dao_xa_thu', 'Dao Găm Xạ Thủ', 'Gunner dagger', 'sword', 10, 'xa_thu');
  W(2003, 'kiem_kiem_khach', 'Trường Kiếm Kiếm Khách', 'Swordsman blade', 'sword', 13, 'kiem_khach');
  W(2004, 'chia_van_co_su', 'Chìa Vặn Cơ Sư', 'Clockwork spanner', 'pick', 9, 'co_su');
  def(2010, 'sach_doi_huong', 'Sách Đổi Hướng', 'Branch-change book', 'material', { era: 2, lore: 'Đổi sang nhánh còn lại ở bậc 2 (K, Đổi nhánh). Chế ở Bàn Thợ hoặc mua ở thương nhân.' });
  def(2011, 'binh_quen_lang', 'Bình Quên Lãng', 'Flask of Oblivion', 'material', { hidden: true, era: 2 });
  def(2012, 'sach_quen_ky', 'Sách Quên Kỹ', 'Skill-forgetting book', 'material', { hidden: true, era: 2 });
}

// M5 class/gear pass (ids 2400-2499): enhancement materials (CONTENT §14), the bamboo crossbow and its bolts, the steam canister.
// Phôi = a metal billet per era (copper, iron, steel); Bột Tinh Luyện pays the refining; Đá Tẩy Ấn seals +4 and +5.
def(2400, 'phoi_dong', 'Phôi Đồng', 'Copper billet', 'material', { era: 1, lore: 'Cường hoá đồ da và đồng ở đe.' });
def(2401, 'phoi_sat', 'Phôi Sắt', 'Iron billet', 'material', { era: 2, lore: 'Cường hoá đồ sắt ở đe.' });
def(2402, 'phoi_thep', 'Phôi Thép', 'Steel billet', 'material', { era: 3, lore: 'Cường hoá đồ thép và đồ có tên ở đe.' });
def(2403, 'bot_tinh_luyen', 'Bột Tinh Luyện', 'Refining powder', 'material', { era: 1, lore: 'Xương nghiền với lưu huỳnh. Mỗi lần cường hoá tốn thêm.' });
def(2404, 'da_tay_an', 'Đá Tẩy Ấn', 'Seal-cleansing stone', 'material', { era: 2, lore: 'Tẩy ấn cũ trên món đồ để chạm +4 và +5.' });
// the crossbow is a tool for the slots (main hand, durability) but LMB shoots a bolt: damage 18, 1 s to reload (CONTENT §8)
def(2410, 'no_tre', 'Nỏ Tre', 'Bamboo crossbow', 'tool', { era: 1, tool: { type: 'crossbow', tier: 0, speed: 1, dur: 240, dmg: 2 }, ranged: { dmg: 18, reload: 1, speed: 70, range: 60, spread: 1.4, recoil: 1.6, ammo: 'ten_tre' },
  lore: 'Chuột trái bắn một mũi tên tre theo tâm ngắm, không tự nhắm. Mỗi phát tốn một Tên Tre.' });
def(2411, 'ten_tre', 'Tên Tre', 'Bamboo bolt', 'material', { era: 1, ammo: true });
// M6 C-8.10: Nỏ Hơi, the heavier crossbow of kỷ 3. LMB shoots like Nỏ Tre but each shot eats steam from a Bình Hơi in the bag; the bolt
// flies fast, goes through 2 creatures and a block of leaves (CONTENT §8: 60 per shot)
def(2412, 'steam_ballista', 'Nỏ Hơi', 'Steam ballista', 'tool', { era: 3, tool: { type: 'crossbow', tier: 0, speed: 1, dur: 400, dmg: 3 }, ranged: { dmg: 60, reload: 1.8, speed: 110, range: 90, spread: 0.5, recoil: 3.2, ammo: 'ten_tre', steam: 6, pierce: 2, leafPass: 1 },
  lore: 'Nỏ nặng chạy bằng hơi. Chuột trái bắn một mũi theo tâm ngắm, xuyên hai con và một lớp lá; mỗi phát ăn 6 hơi trong Bình Hơi và một Tên Tre.' });
def(2420, 'steam_canister', 'Bình Hơi', 'Steam canister', 'material', { era: 3, stack: 1, canister: { max: 100, burst: 25 },
  lore: 'Chuột phải vào Nồi Hơi đang đun để nạp hơi. Chuột phải lên không: Bật Hơi, bắn mình tới trước.' });
// level (and, for class weapons, job) needed to equip: gear by its tier, named pieces by rarity (A4-7)
{
  const LV = [1, 6, 14, 28], NAMED_LV = { 3: 16, 4: 26, 5: 40 };
  for (const it of ITEMS) if (it && it.gear && !it.req) it.req = { lv: it.named ? NAMED_LV[it.named.r] || 16 : LV[it.gear.tier] || 1 };
}

// eras of the M4 items (PROGRESSION: kỷ 2 wood, brass and iron machines; kỷ 3 steam, steel and the smelter; kỷ 4 oil and blueprints).
// The Sổ Vạn Vật prints it/filters by it from here, so it is data, not a guess in the UI.
{
  const ERA_OF = { 2: ['mech_workbench', 'cog_small', 'cog_large', 'shaft', 'gearbox', 'clutch', 'waterwheel', 'windmill', 'sail', 'belt', 'arm', 'crusher', 'press', 'funnel', 'splitter', 'washer',
      'iron_dust', 'copper_dust', 'tin_dust', 'coal_dust', 'sulfur_dust', 'iron_dust_w', 'copper_dust_w', 'tin_dust_w', 'iron_plate', 'copper_plate', 'brass_plate', 'iron_block', 'bronze_ingot', 'silver_ingot', 'lime', 'dye_red', 'dye_yellow', 'dye_blue', 'dye_jade', 'dye_black'],
    3: ['steam_engine', 'boiler', 'mixer', 'smelter', 'depot', 'steel_ingot', 'steel_plate', 'steel_block', 'steel_plate_block', 'gunpowder', 'concrete'],
    4: ['blueprint_table', 'blueprint', 'oil_well', 'refinery', 'combustion_engine', 'fuel_oil', 'crude_oil'] };
  const era = {}; for (const e in ERA_OF) for (const k of ERA_OF[e]) era[k] = +e;
  for (const it of ITEMS) if (it) { const e = era[it.key.replace(/_[nesw]$|_[xyz]$/, '')] ?? era[it.key]; if (e) it.era = e; }
  for (const it of ITEMS) if (it && BASE[it.id] !== it.id && ITEMS[BASE[it.id]]) it.era = ITEMS[BASE[it.id]].era;   // a rotated twin is its base's era
}

// --- recipes: shaped, '#tag' or item key; station 'hand' (2x2) or 'table' (3x3) -----------------------------------
export const TAGS = { log: ['log', 'pine_log', 'mangrove_log'], leaves: ['leaves', 'pine_leaves', 'maple_leaves', 'mangrove_leaves', 'bamboo_leaves', 'snow_leaves'], stone: ['cobble', 'stone', 'slate', 'limestone', 'granite', 'basalt'], flower: ['flower_red', 'flower_yellow', 'flower_blue'] };
export const RECIPES = [];
function R(out, n, grid, keys, station = 'table', plan) { RECIPES.push({ out: ITEM[out], n, grid, keys, station, ...(plan ? { plan } : {}) }); }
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
R('rope_halter', 1, ['LLL', 'L L', 'S S'], { L: 'leather', S: 'stick' });   // M5 fauna: puts a halter on a wild buffalo (taming)
R('leather_belt', 1, ['LCL'], { L: 'leather', C: 'copper_ingot' });
R('jade_ring', 1, [' J ', 'G G', ' G '], { J: 'jade_gem', G: 'brass_ingot' });
R('brass_ingot', 2, ['CT'], { C: 'copper_ingot', T: 'tin_ingot' });
R('da_dan_duong', 1, ['SJS', 'SBS', 'SSS'], { S: 'stone_brick', J: 'jade_gem', B: 'brass_ingot' });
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
// M5-D bosses: the summon items are crafted (PROGRESSION §3: a boss is never a surprise)
R('root_seed', 1, ['GM', 'S '], { G: 'glow_spores', M: 'mud_clump', S: 'sapling' }, 'hand');
R('ore_bait', 1, ['RC', 'BR'], { R: 'raw_iron', C: 'coal', B: 'crab_shell' }, 'hand');
R('rail_lever', 1, ['R', 'I', 'B'], { R: 'lacquer_red', I: 'iron_ingot', B: 'black_lacquer' });
R('coi_tau_ma', 1, [' B ', 'SCS', ' S '], { B: 'brass_plate', S: 'steel_plate', C: 'coal' });   // M6 boss 3: kỷ 3 steel from the smelter and the press
// M6 boss 3: what Đầu Tàu Ma leaves feeds the kỷ 3 recipes (rails, steel billets, steam canisters)
R('rail_x', 24, ['AA'], { A: 'ancient_rail' }, 'hand'); R('phoi_thep', 4, ['H', 'S'], { H: 'coal_heart_core', S: 'steel_ingot' }, 'hand');

// M5 class/gear pass: enhancement materials, belts (sixth set piece), the crossbow, Sách Đổi Hướng, Bình Hơi, Bàn Thợ Cơ
R('phoi_dong', 1, ['CC', 'CC'], { C: 'copper_ingot' }); R('phoi_sat', 1, ['II', 'II'], { I: 'iron_ingot' }); R('phoi_thep', 1, ['SS', 'SS'], { S: 'steel_ingot' });
R('bot_tinh_luyen', 3, ['BS'], { B: 'bone', S: 'sulfur' }, 'hand');
R('da_tay_an', 1, ['SJS', ' B '], { S: 'silver_dust', J: 'jade_gem', B: 'bot_tinh_luyen' });
GEAR_SETS.forEach(st => { R(`belt_${st.key}`, 1, ['LML'], { L: 'leather', M: st.mat }); });
R('no_tre', 1, ['BSB', 'SCS', ' L '], { B: 'bamboo', S: 'stick', C: 'copper_ingot', L: 'leather' });
R('ten_tre', 8, ['B', 'F'], { B: 'bamboo', F: 'feather' }, 'hand');
R('sach_doi_huong', 1, ['PPP', 'PJP', 'PSP'], { P: 'paper', J: 'jade_gem', S: 'silver_dust' });
R('mech_workbench', 1, ['PPP', 'PCP', 'PPP'], { P: 'planks', C: 'cog_small_x' });
// M6 trains (kỷ 3, Bàn Thợ): rails come by the sixteen; the rail ruler lays them
R('rail_x', 16, ['I I', 'ISI', 'I I'], { I: 'iron_ingot', S: 'stick' }); R('thuoc_ray', 1, ['I', 'P', 'S'], { I: 'iron_ingot', P: 'paper', S: 'stick' });
R('bogey_x', 1, ['ICI', 'PSP'], { I: 'iron_ingot', C: 'cog_small_x', P: 'iron_plate', S: 'shaft_x' }); R('train_controls', 1, [' B ', 'PCP', 'PPP'], { B: 'brass_ingot', C: 'cog_small_x', P: 'planks' });
R('station', 1, ['PPP', 'PCP', 'BBB'], { P: 'planks', C: 'copper_ingot', B: 'stone_brick' }); R('schedule', 1, ['PPP', 'PCP', ' S '], { P: 'paper', C: 'coal', S: 'stick' });
R('loader', 1, ['IHI', 'ICI', 'III'], { I: 'iron_plate', H: 'chest', C: 'cog_small_x' }); R('signal', 2, [' T ', 'GIG', ' I '], { T: 'torch', G: 'glass', I: 'iron_ingot' });
R('rail_sw', 1, ['IRI', 'RBR', ' S '], { I: 'iron_ingot', R: 'rail_x', B: 'brass_ingot', S: 'stick' }); R('ship_counter', 1, ['PPP', 'CHC', 'PPP'], { P: 'planks', C: 'copper_ingot', H: 'chest' });
R('coupler', 2, ['II ', ' B ', ' II'], { I: 'iron_ingot', B: 'brass_ingot' }); R('minecart', 1, ['I I', 'III'], { I: 'iron_ingot' }); R('raft_bamboo', 1, ['BSB', 'BBB'], { B: 'bamboo', S: 'stick' });
// at the mech workbench the parts come out in greater numbers, and it is the only place the steam canister is made
R('cog_small_x', 4, [' P ', 'PBP', ' P '], { P: 'planks', B: 'brass_ingot' }, 'mech_workbench'); R('shaft_x', 6, ['I', 'I', 'I'], { I: 'iron_ingot' }, 'mech_workbench');
R('belt_s', 8, ['LLL', 'SBS'], { L: 'leather', S: 'shaft_x', B: 'brass_ingot' }, 'mech_workbench');
R('steam_ballista', 1, ['PBP', 'SNS', ' L '], { P: 'steel_plate', B: 'brass_plate', S: 'shaft_x', N: 'no_tre', L: 'leather' }, 'mech_workbench');
R('steam_canister', 1, ['SPS', 'S S', 'SPS'], { S: 'steel_plate', P: 'copper_plate' }, 'mech_workbench');
R('steam_canister', 1, ['SHS'], { S: 'steel_plate', H: 'coal_heart_core' }, 'mech_workbench');   // M6 boss 3: the coal heart keeps a canister hot

// M5-C quests: respec charms, quest parcels and culture trade goods (ids 2100-2199 are reserved for this block)
def(2100, 'bua_tay_an', 'Bùa Tẩy Ấn', 'Seal-cleansing charm', 'material', { stack: 5, era: 1, use: 'respec' });
def(2101, 'bua_tay_nhanh', 'Bùa Tẩy Nhánh', 'Branch-cleansing charm', 'material', { stack: 5, era: 1, use: 'respec_branch' });
def(2110, 'thu_goi', 'Thư gửi', 'Sealed letter', 'material', { stack: 1, quest: true });
def(2111, 'goi_hang', 'Gói hàng', 'Parcel', 'material', { stack: 1, quest: true });
def(2112, 'vat_that_lac', 'Vật thất lạc', 'Lost keepsake', 'material', { stack: 1, quest: true });
def(2120, 'lua', 'Lụa Đại Phong', 'Silk', 'material', { trade: 'dai_phong' });
def(2121, 'tra', 'Trà sương', 'Mist tea', 'material', { trade: 'dai_phong' });
def(2122, 'do_gom', 'Đồ gốm Xích Thạch', 'Red-rock pottery', 'material', { trade: 'xich_thach' });
def(2123, 'ca_muoi', 'Cá muối', 'Salted fish', 'food', { food: 20, trade: 'bac_tuyet' });
def(2124, 'long_thu', 'Lông thú Bắc Tuyết', 'Northern fur', 'material', { trade: 'bac_tuyet' });
def(2125, 'giay_dan', 'Giấy dó Thuỷ Liên', 'River paper', 'material', { trade: 'thuy_lien' });
export const BUA_TAY_AN = 2100, BUA_TAY_NHANH = 2101;   // the boss-1 loot table (boss agent) drops BUA_TAY_AN

// --- furnace -----------------------------------------------------------------------------------------------------
export const SMELT = [['limestone', 'lime'], ['raw_copper', 'copper_ingot'], ['raw_iron', 'iron_ingot'], ['raw_tin', 'tin_ingot'], ['raw_meat', 'cooked_meat'], ['raw_fish', 'cooked_fish'], ['venison', 'cooked_venison'],
  ['sand', 'glass'], ['cobble', 'stone'], ['log', 'coal'], ['pine_log', 'coal'], ['clay', 'roof_tile']].map(([a, b]) => ({ in: ITEM[a], out: ITEM[b], time: 6 }));
export const FUEL = { [ITEM.coal]: 8, [ITEM.planks]: 1.5, [ITEM.log]: 1.5, [ITEM.pine_log]: 1.5, [ITEM.mangrove_log]: 1.5, [ITEM.stick]: 0.5, [ITEM.bamboo]: 0.5 };   // smelts per item

// --- digging: material class, harvest tier, drops ---------------------------------------------------------------
const ORE_TIER = { ore_coal: 0, ore_copper: 1, ore_tin: 1, ore_sulfur: 1, ore_saltpeter: 1, ore_iron: 2, ore_silver: 2, ore_jade: 2 };
export function blockClass(b) {
  const id = BLOCKS[b].id;
  if (KIND[b] === 1 || KIND[b] === 3) return 'plant';
  if (/leaves/.test(id)) return 'leaves';
  if (MACHINE_LIKE[b]) return 'machine';   // M4: any hand gets them back (the list is built from the machine block table)
  if (/log|planks|bamboo|thatch|lacquer|fence|post|wall|table|chest|bed|barometer/.test(id)) return 'wood';
  if (/sand|gravel|snow|dirt|grass|clay|path|farmland/.test(id)) return 'soil';
  return 'stone';
}
const HARD = { plant: 0.05, leaves: 0.3, soil: 0.6, wood: 2.0, stone: 3.0, machine: 1.2 };
const BEST = { soil: 'shovel', wood: 'axe', stone: 'pick', leaves: 'hoe', machine: 'pick' };
// seconds to dig block b with item (or empty hand), and whether it drops anything. mods (optional, from the class passives):
// swordDig (Lực Phá) makes a sword dig like the pick of its tier, machineBuild (Cờ Lê Nhanh) digs machine blocks faster
export function digTime(b, itemId, mods) {
  const id = BLOCKS[b].id, cls = blockClass(b); let t = itemId ? ITEMS[itemId] && ITEMS[itemId].tool : null;
  if (b === B.bedrock || b === B.da_dan_duong) return { time: Infinity, drops: false };
  if (t && t.type === 'sword' && mods && mods.swordDig > 0 && BEST[cls] && BEST[cls] !== 'hoe') t = { ...t, type: BEST[cls], speed: TIERS[t.tier].speed };   // a pick/axe/shovel of the same tier
  let time = HARD[cls] * (/ore_/.test(id) ? 1.3 : 1) * (id === 'obsidian' ? 10 : 1);
  const right = t && BEST[cls] === t.type;
  if (right) time /= t.speed;
  const need = ORE_TIER[id] ?? (cls === 'stone' ? 0 : -1);
  const drops = need < 0 || (t && t.type === 'pick' && t.tier >= need);
  if (cls === 'stone' && !(t && t.type === 'pick')) time *= 1.7;
  if (cls === 'machine' && mods && mods.machineBuild > 0) time /= 1 + mods.machineBuild;
  return { time: Math.max(0.05, time), drops };
}
// experience for digging an ore by hand (PR-1.2): coal and copper are common and give none; the rarer the ore, the more
export const ORE_XP = { ore_saltpeter: 4, ore_tin: 4, ore_iron: 6, ore_sulfur: 8, ore_silver: 12, ore_jade: 16 };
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
    case 'ore_saltpeter': return [[ITEM.saltpeter, 2]];
    case 'ore_jade': return [[ITEM.jade_gem, 1]];
    case 'tallgrass': case 'fern': return rnd() < 0.15 ? [[ITEM.rice_grain, 1]] : [];
    case 'rice_3': return [[ITEM.rice_grain, 2 + Math.floor(rnd() * 3)]];
    case 'rice_0': case 'rice_1': case 'rice_2': return [[ITEM.rice_grain, 1]];
    case 'lava': case 'water': case 'bedrock': case 'da_dan_duong': return [];
    case 'grass_slab': case 'dirt_slab': return [[B.dirt, 1]];   // terrain half blocks (v5) give the full block's drop
    case 'stone_slab': return [[B.cobble, 1]];
    case 'sand_slab': return [[B.sand, 1]];
    case 'snow_slab': return [[B.snow, 1]];
    case 'gravel_slab': return [[B.gravel, 1]];
    case 'redrock_slab': return [[B.redrock, 1]];
  }
  if (/leaves/.test(id)) { const r = rnd(); return r < 0.06 ? [[B.sapling, 1]] : r < 0.12 ? [[ITEM.stick, 1]] : r < 0.16 && id === 'leaves' ? [[ITEM.apple, 1]] : []; }
  return [[BASE[b], 1]];   // rotated twins drop their base item
}
export const itemName = (id, lang = 'vi') => { const it = ITEMS[id]; return it ? (lang === 'en' ? it.en : it.vi) : '?'; };

// W-7.6: recipes that only a bought blueprint (item.plan, learnt by using it) opens. Bột Mực pays for them at a scholar or a trader.
export const PLANS = { xt_da: 'Đá Xích Thạch', xt_men: 'Men Lam', xt_nuoc: 'Đài Nước' };
R('xt_paving', 4, ['SS', 'SS'], { S: 'xt_sandstone' }, 'table', 'xt_da'); R('xt_carved', 2, ['S', 'S'], { S: 'xt_sandstone' }, 'table', 'xt_da'); R('xt_pillar', 2, ['S', 'S', 'S'], { S: 'xt_sandstone' }, 'table', 'xt_da');
R('xt_turquoise', 2, ['BP'], { B: 'xt_brick', P: 'xt_pigment' }, 'table', 'xt_men'); R('rug_turquoise', 2, ['CP'], { C: 'xt_carpet', P: 'xt_pigment' }, 'table', 'xt_men'); R('xt_terracotta', 4, ['AA', 'AA'], { A: 'xt_amphora' }, 'table', 'xt_men');
R('xt_fountain', 1, ['SAS', 'SSS'], { S: 'xt_sandstone', A: 'xt_amphora' }, 'table', 'xt_nuoc'); R('xt_jar', 2, ['A', 'A'], { A: 'xt_amphora' }, 'table', 'xt_nuoc'); R('xt_awning', 2, ['WWW', 'S S'], { W: 'xt_carpet', S: 'stick' }, 'table', 'xt_nuoc');

// M7 physics vehicles (CONTENT §7, kỷ 4; appended). Block items take their names here: the table above was read before
// these blocks existed. Recipes at the Bàn Thợ; the engines and the anchor core need kỷ 3–4 metals.
{
  const M7_VI = { anchor_core: 'Lõi Neo', pilot_seat: 'Ghế Phi Công', seat: 'Ghế Ngồi', balloon: 'Bóng Khí', burner: 'Lò Khí Nóng', float: 'Phao',
    propeller_water: 'Chân Vịt', propeller_air: 'Cánh Quạt', jet: 'Động Cơ Phụt', wing: 'Cánh Nâng', flap: 'Cánh Lái', rudder: 'Bánh Lái', fuel_tank: 'Bình Nhiên Liệu' };
  const M7_EN = { anchor_core: 'Anchor core', pilot_seat: 'Pilot seat', seat: 'Seat', balloon: 'Balloon', burner: 'Hot-air burner', float: 'Float',
    propeller_water: 'Water propeller', propeller_air: 'Propeller', jet: 'Jet engine', wing: 'Wing', flap: 'Flap', rudder: 'Rudder', fuel_tank: 'Fuel tank' };
  const LORE = { anchor_core: 'Đặt vào công trình (≤ 2 048 khối nối nhau) rồi bấm chuột phải: Kích hoạt biến nó thành phương tiện, Hạ neo đặt lại thành khối.',
    pilot_seat: 'Ghế lái: chỗ ngồi này điều khiển phương tiện. Hướng nhìn của ghế là mũi phương tiện.', seat: 'Ghế hành khách trên phương tiện.',
    balloon: 'Nâng 2,5 t khi được hâm nóng (Lò Khí Nóng) hoặc giữ cố định khi không có lò.', burner: 'Hâm Bóng Khí: Space/Shift chỉnh độ cao. Ăn nhiên liệu.',
    float: 'Thể tích nổi 1 m³, rất nhẹ.', propeller_water: 'Đẩy 8 kN dưới nước, theo trục đặt. Ăn nhiên liệu.', propeller_air: 'Đẩy 6 kN trên không theo trục đặt: trục dọc mũi là lực tiến, trục đứng là cánh quạt nâng (trực thăng), trục ngang là cánh quạt đuôi.',
    jet: 'Đẩy 30 kN theo trục đặt, ăn nhiều nhiên liệu.', wing: 'Diện tích 3 m², C_L tối đa 1,2 ở 15°. Đặt sau trọng tâm thì thành đuôi ngang.', flap: 'Cánh lái ±25°: ở đầu cánh là cánh liệng (nghiêng), gần thân là cánh lên xuống.',
    rudder: 'Tấm lái đứng: dưới nước bẻ lái thuyền, trên không là đuôi đứng của máy bay (A/D).', fuel_tank: 'Chứa 400 đơn vị nhiên liệu. Bấm chuột phải lên phương tiện với Than (25) hoặc Dầu Đốt (100) trong tay để nạp.' };
  BLOCKS.forEach((b, i) => {
    if (!b || !ITEMS[i]) return; const base = b.id.replace(/_[nesw]$|_[xyz]$/, '');
    if (!M7_VI[base] || (b.id !== base && !/_[nesw]$|_[xyz]$/.test(b.id))) return;
    Object.assign(ITEMS[i], { vi: M7_VI[base], en: M7_EN[base], era: 4 }); if (BASE[i] === i) ITEMS[i].lore = LORE[base];
  });
  R('anchor_core', 1, ['BJB', 'JSJ', 'BJB'], { B: 'brass_ingot', J: 'jade_gem', S: 'steel_ingot' });
  R('pilot_seat_s', 1, [' B ', 'LPL', 'III'], { B: 'brass_ingot', L: 'leather', P: 'planks', I: 'iron_ingot' });
  R('seat_s', 2, ['L', 'P'], { L: 'leather', P: 'planks' });
  R('balloon', 2, ['PLP', 'L L', 'PLP'], { P: 'paper', L: 'leather' });
  R('burner', 1, ['I I', 'IFI', 'III'], { I: 'iron_plate', F: 'furnace' });
  R('float', 4, ['BBB', 'B B', 'BBB'], { B: 'bamboo' });
  R('propeller_water_x', 1, [' B ', 'BSB', ' B '], { B: 'brass_plate', S: 'shaft_x' });
  R('propeller_air_x', 1, [' P ', 'PCP', ' P '], { P: 'planks', C: 'cog_small_x' });
  R('jet_x', 1, ['SSS', 'BCB', 'SSS'], { S: 'steel_plate', B: 'brass_plate', C: 'combustion_engine_s' });
  R('wing', 3, ['LLL', 'SSS'], { L: 'leather', S: 'stick' });
  R('flap', 2, ['LL', 'IB'], { L: 'leather', I: 'iron_ingot', B: 'brass_ingot' });
  R('rudder_x', 1, ['PI', 'PP', 'PP'], { P: 'planks', I: 'iron_ingot' });
  R('fuel_tank', 1, ['III', 'I I', 'III'], { I: 'iron_plate' });
}
// M7 sky and boss 4 (ids 2750-2799; CONTENT §10, §13, §16; PROGRESSION §2 kỷ 4). Phượng Bão leaves Lông Sấm ×4, Mắt Bão ×1 and
// Mảnh Lõi ×1; Mảnh Lõi goes into the kỷ 4 vehicle parts (Lõi Neo Bão, Động Cơ Phụt Gió) that the vehicle system mounts.
// Tù Và Gió calls the boss on its sky arena; Lõi Neo Hỏng lies in the chest of Xác Khí Cầu, Bản Đồ Gió in Thành Chìm.
def(2750, 'core_shard', 'Mảnh Lõi', 'Core shard', 'material', { era: 4, lore: 'Một mảnh lõi đồng hồ trời, rơi ra từ boss kỷ 4, 5, 6. Lắp vào Lõi Neo Bão hoặc Động Cơ Phụt Gió; ba mảnh gọi được Đồng Hồ.' });
def(2751, 'long_sam', 'Lông Sấm', 'Thunder feather', 'material', { era: 4, lore: 'Lông cánh Phượng Bão, cầm lâu tê cả tay. Chế động cơ phụt và áo chống gió.' });
def(2752, 'mat_bao', 'Mắt Bão', 'Eye of the storm', 'material', { era: 4, lore: 'Viên đá xoáy lấy từ ngực Phượng Bão; bên trong gió vẫn còn quay.' });
def(2753, 'tu_va_gio', 'Tù Và Gió', 'Wind horn', 'material', { summon: 'phuong_bao', stack: 4, era: 4, lore: 'Gọi Phượng Bão: cầm tù và, bấm phải ở bàn thờ giữa Đấu Trường Mây trên đảo trời lớn.' });
def(2754, 'vay_ca_duoi', 'Vây Cá Đuối Trời', 'Sky-ray fin', 'material', { era: 4, lore: 'Vây mỏng như giấy mà dai như da. Cá Đuối Trời lượn quanh các đảo trời.' });
def(2755, 'loi_neo_hong', 'Lõi Neo Hỏng', 'Broken anchor core', 'material', { era: 4, lore: 'Lõi Neo nứt của chiếc khí cầu rơi. Sửa ở Bàn Thợ Cơ thì nó lại nâng được cả khí cầu.' });
// 2756: was Lõi Neo here; the vehicle work's anchor_core block (Lõi Neo) is the real one
def(2757, 'ban_do_gio', 'Bản Đồ Gió', 'Wind chart', 'material', { era: 4, lore: 'Hải đồ của Thành Chìm, vẽ đường gió tới đảo trời lớn nhất, nơi Phượng Bão làm tổ.' });
def(2758, 'loi_neo_bao', 'Lõi Neo Bão', 'Storm anchor core', 'material', { era: 4, lore: 'Lõi Neo có Mảnh Lõi bên trong: khí cầu và tàu bay lắp nó lên cao hơn và chịu được gió bão.' });
def(2759, 'dong_co_phut', 'Động Cơ Phụt Gió', 'Wind jet', 'material', { era: 4, lore: 'Động cơ phụt của kỷ 4: Mảnh Lõi quay gió trong ống thép, đẩy máy bay đi nhanh gấp đôi.' });
NAMED(2760, 'named_storm_eye', 'Mặt Dây Mắt Bão', 'Storm-eye pendant', 'neck', { hp: 35, regen: 2, speed: 0.05 }, { r: 4, by: 'phuong_bao', colors: [0x1f2a44, 0x7ad8ff], aura: { color: '#7ad8ff', kind: 'mote' }, lore: 'Gió trong mặt dây không bao giờ ngừng; đeo nó, cơn giông nào cũng nhường đường.' });
NAMED(2761, 'named_thunder_cloak', 'Áo Choàng Lông Sấm', 'Thunder-feather cloak', 'back', { def: 8, hp: 25, speed: 0.06 }, { r: 3, by: 'phuong_bao', colors: [0x2a3550, 0xe8f2ff], aura: { color: '#bfe6ff', kind: 'spark' }, lore: 'Kết từ lông cánh Phượng Bão, gặp gió là phồng lên như một đôi cánh nhỏ.' });
NAMED(2762, 'named_storm_talon', 'Vuốt Phượng Bão', 'Stormroc talon', 'main', { atk: 10, crit: 6 }, { r: 3, by: 'phuong_bao', colors: [0x3a3f4a, 0xffe27a], aura: { color: '#ffe27a', kind: 'spark' }, lore: 'Móng vuốt bẻ từ chân chim bão, chém xuống là nghe tiếng sấm nhỏ.' });
NAMED(2763, 'named_sky_ring', 'Nhẫn Trời Quang', 'Clear-sky ring', 'ring', { atk: 7, crit: 10, hp: 30, speed: 0.05 }, { r: 5, by: 'phuong_bao', colors: [0xffe27a, 0x7ad8ff], aura: { color: '#dff4ff', kind: 'crown' }, lore: 'Kỷ Vật của kỷ Bầu Trời: đeo nó lên, mây tự dạt ra hai bên.' });
R('tu_va_gio', 1, [' V ', 'CSC', ' C '], { V: 'vay_ca_duoi', C: 'cloudstone', S: 'steel_plate' });
R('anchor_core', 1, ['BSB', 'SLS', 'BSB'], { B: 'brass_plate', S: 'steel_plate', L: 'loi_neo_hong' }, 'mech_workbench');   // the wreck's core mended: a second way to a Lõi Neo
R('loi_neo_bao', 1, ['FCF', 'FLF'], { F: 'long_sam', C: 'core_shard', L: 'anchor_core' }, 'mech_workbench');
R('dong_co_phut', 1, ['SFS', 'BCB', 'S S'], { S: 'steel_plate', F: 'long_sam', B: 'brass_plate', C: 'core_shard' }, 'mech_workbench');
// the M7 blocks were added after the block-item table was named: their names, and Đá Mây (sky islands) is a real item now
for (const [k, vi, hidden] of [['sky_waystone', 'Đá Dịch Chuyển', true], ['sea_lamp', 'Đèn Đáy Biển', false], ['balloon_cloth', 'Vải Khí Cầu', false], ['vine', 'Dây Leo', false], ['rust_plate', 'Thép Gỉ', false]]) if (B[k] !== undefined) Object.assign(ITEMS[B[k]], { vi, hidden, era: k === 'vine' ? 1 : 4 });
if (B.cloudstone !== undefined) Object.assign(ITEMS[B.cloudstone], { vi: 'Đá Mây', hidden: false, era: 1 });
R('rust_plate', 4, ['II', 'ID'], { I: 'iron_plate', D: 'dirt' });
R('sea_lamp', 2, ['GLG'], { G: 'glass', L: 'lantern' }); R('balloon_cloth', 4, ['PP', 'PP'], { P: 'paper' });
// the level rule (A4-7) ran over the table before the M7 named pieces were added: kỷ 4 boss pieces ask the Hiếm/Huyền Thoại levels
for (const k of ['named_storm_eye', 'named_thunder_cloak', 'named_storm_talon', 'named_sky_ring']) { const it = ITEMS[ITEM[k]]; if (it && !it.req) it.req = { lv: it.named.r >= 5 ? 40 : 26 }; }

// ---- M8 guns, attachments, ammunition and the explosives chain (ids 2800-2849; CONTENT §8, §16, GDD §3.6) ------------------------------
// Guns are main-hand tools (tool.type 'gun', no digging) whose numbers live in data/guns.js. Their mag and attachments ride on the
// stack's data: d = { mag: rounds loaded, att: { optic, muzzle, mag, stock }, ammo: the launcher's chosen load }.
// Chain: Diêm Tiêu (desert crust) + lưu huỳnh + than → Thuốc Nổ (Thùng Trộn); lưu huỳnh + nước → Axit (Thùng Trộn with water
// touching it); Thuốc Nổ + Axit → Thuốc Nổ Mạnh; Thuốc Nổ Mạnh → Bom, Đạn Rồng; Mạch Dẫn (thanh ngân + Mảnh Lõi) → Tên Lửa Dẫn.

{
  const LORE = {
    gun_pistol: 'Súng ngắn bán tự động của thợ Xích Thạch. Chuột trái bắn theo tâm, chuột phải ngắm, R nạp. Nhẹ, nhanh tay, giật gọn.',
    gun_rifle: 'Súng trường tự động, báng sơn son. Giữ chuột trái để bắn liên thanh; tâm nảy lên theo một mẫu học được, ghì chuột xuống để giữ.',
    gun_sniper: 'Súng khoá nòng, nòng dài như cổ hạc. Mỗi phát phải kéo khoá; xuyên hai mục tiêu. Gắn Kính ×4 hoặc ×8 để bắn xa.',
    gun_shotgun: 'Súng bơm, chín viên chì mỗi phát. Gần thì xé gió, xa thì tản. Nạp từng viên.',
    gun_launcher: 'Ống phóng bọc tre, đầu rồng chạm. Đạn Rồng nổ bán kính 3 m; Tên Lửa Dẫn bay theo tâm ngắm chừng nào còn giữ chuột trái (Shift+R đổi đạn).',
  };
  Object.entries(GUNS).forEach(([key, G], i) => def(2800 + i, key, G.vi, G.en, 'tool', { era: 5, tool: { type: 'gun', tier: 0, speed: 1, dur: 0, dmg: 3 }, gun: key, lore: LORE[key] }));
  const ALORE = {
    att_scope2: 'Kính ngắm phản xạ: chấm đỏ, phóng ×2. Gắn được lên mọi súng.',
    att_scope4: 'Ống kính ×4 có vạch chữ thập. Súng Trường, Súng Ngắm Xa, Ống Phóng.',
    att_scope8: 'Ống kính ×8 nòng dài. Súng Trường và Súng Ngắm Xa. Nín thở để kính đứng yên.',
    att_silencer: 'Ống giảm thanh: tiếng nổ nhỏ hẳn, gần như không chớp đầu nòng, quái nghe từ gần mới biết.',
    att_mag: 'Băng đạn lớn: +50 % số đạn mỗi băng, nạp chậm hơn một chút.',
    att_stock: 'Báng chống giật: −25 % độ giật, ngắm chậm hơn một chút.',
  };
  Object.entries(ATTACH).forEach(([key, A], i) => def(2810 + i, key, A.vi, A.en, 'material', { era: 5, stack: 4, att: key, lore: ALORE[key] + ' Kéo phụ kiện thả lên khẩu súng trong túi để gắn; chuột phải lên súng để tháo.' }));
  def(2820, 'ammo_pistol', 'Đạn Ngắn', 'Pistol rounds', 'material', { era: 5, ammo: true, lore: 'Đạn cho Súng Ngắn "Sẻ".' });
  def(2821, 'ammo_rifle', 'Đạn Trường', 'Rifle rounds', 'material', { era: 5, ammo: true, lore: 'Đạn cho Súng Trường "Cò Lửa".' });
  def(2822, 'ammo_sniper', 'Đạn Xa', 'Sniper rounds', 'material', { era: 5, ammo: true, lore: 'Đạn đầu thép cho Súng Ngắm Xa "Hạc Xa".' });
  def(2823, 'ammo_shell', 'Đạn Chùm', 'Shotgun shells', 'material', { era: 5, ammo: true, lore: 'Vỏ giấy sơn đỏ, chín viên chì. Cho Súng Chùm "Ngỗng Đá".' });
  def(2824, 'rocket', 'Đạn Rồng', 'Dragon rocket', 'material', { era: 5, ammo: true, stack: 16, lore: 'Đạn nổ cho Ống Phóng "Rồng Tre": nổ bán kính 3 m, 260 sát thương, phá khối mềm.' });
  def(2825, 'guided_missile', 'Tên Lửa Dẫn', 'Guided missile', 'material', { era: 5, ammo: true, stack: 8, lore: 'Bay theo tâm ngắm của người bắn khi còn giữ chuột trái; không tự tìm mục tiêu.' });
  def(2830, 'saltpeter', 'Diêm Tiêu', 'Saltpetre', 'material', { era: 3, lore: 'Lớp muối trắng trên mặt Sa Mạc Đồng. Trộn với lưu huỳnh và than thành thuốc nổ.' });
  def(2831, 'acid', 'Axit', 'Acid', 'material', { era: 5, lore: 'Lưu huỳnh tan trong nước ở Thùng Trộn có nước kề bên. Dùng làm Thuốc Nổ Mạnh.' });
  def(2832, 'high_explosive', 'Thuốc Nổ Mạnh', 'High explosive', 'material', { era: 5, lore: 'Thuốc nổ trộn axit, mạnh gấp ba thuốc nổ thường. Làm bom và đạn rồng.' });
  def(2833, 'bomb', 'Bom', 'Bomb', 'material', { era: 5, stack: 16, bomb: true, lore: 'Chuột phải để ném. Nổ sau 2,4 s, bán kính 4 m, phá khối mềm. Không phá được gì trong làng và quanh ga.' });
  def(2834, 'mach_dan', 'Mạch Dẫn', 'Guidance circuit', 'material', { era: 5, lore: 'Mạch thanh ngân quanh một Mảnh Lõi: nghe theo tâm ngắm của người cầm ống phóng.' });
}
if (B.ore_saltpeter !== undefined) Object.assign(ITEMS[B.ore_saltpeter], { vi: 'Quặng Diêm Tiêu', era: 3 });
// guns and attachments at the Bàn Thợ Cơ; ammunition at the Bàn Thợ (Đạn Tự Chế makes ×1.5)
R('gun_pistol', 1, ['SSB', ' WS', ' W '], { S: 'steel_plate', B: 'brass_plate', W: 'lacquer_red' }, 'mech_workbench');
R('gun_rifle', 1, ['SSS', 'WBS', 'W  '], { S: 'steel_plate', B: 'brass_plate', W: 'lacquer_red' }, 'mech_workbench');
R('gun_sniper', 1, ['SSS', 'WGS', 'WW '], { S: 'steel_ingot', G: 'silver_ingot', W: 'black_lacquer' }, 'mech_workbench');
R('gun_shotgun', 1, ['SSS', 'WBW', 'W  '], { S: 'steel_plate', B: 'brass_plate', W: 'planks' }, 'mech_workbench');
R('gun_launcher', 1, ['BBB', 'SHS', ' W '], { B: 'bamboo', S: 'steel_plate', H: 'high_explosive', W: 'lacquer_red' }, 'mech_workbench');
R('att_scope2', 1, ['BGB'], { B: 'brass_plate', G: 'glass' }, 'mech_workbench');
R('att_scope4', 1, ['SGS', 'BGB'], { S: 'steel_plate', B: 'brass_plate', G: 'glass' }, 'mech_workbench');
R('att_scope8', 1, ['SGS', 'GSG', 'BSB'], { S: 'steel_plate', B: 'brass_plate', G: 'glass' }, 'mech_workbench');
R('att_silencer', 1, ['SLS'], { S: 'steel_plate', L: 'leather' }, 'mech_workbench');
R('att_mag', 1, ['S', 'S', 'B'], { S: 'steel_plate', B: 'brass_plate' }, 'mech_workbench');
R('att_stock', 1, ['WW ', ' WS'], { W: 'lacquer_red', S: 'steel_plate' }, 'mech_workbench');
R('ammo_pistol', 12, ['B', 'G'], { B: 'brass_plate', G: 'gunpowder' });
R('ammo_rifle', 10, ['B', 'G', 'G'], { B: 'brass_plate', G: 'gunpowder' });
R('ammo_sniper', 5, ['S', 'B', 'G'], { S: 'steel_ingot', B: 'brass_plate', G: 'gunpowder' });
R('ammo_shell', 6, ['P', 'I', 'G'], { P: 'paper', I: 'iron_ingot', G: 'gunpowder' });
R('rocket', 2, [' S ', 'SHS', 'GGG'], { S: 'steel_plate', H: 'high_explosive', G: 'gunpowder' }, 'mech_workbench');
R('mach_dan', 1, ['GCG'], { G: 'silver_ingot', C: 'core_shard' }, 'mech_workbench');
R('guided_missile', 2, ['M', 'R', 'R'], { M: 'mach_dan', R: 'rocket' }, 'mech_workbench');
R('bomb', 2, [' I ', 'IHI', ' I '], { I: 'iron_plate', H: 'high_explosive' });
