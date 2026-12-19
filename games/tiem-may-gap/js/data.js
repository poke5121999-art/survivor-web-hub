// Dữ liệu tĩnh của Tiệm Máy Gắp: không đụng THREE, dùng chung cho sim (node + trình duyệt) và hiển thị.
// Hình dạng dữ liệu (xem README "Mô hình dữ liệu"):
//   Prize    { id, name, tier, model, s, plush? }        món quà trong kho/máy/túi
//   Machine  { id, slot, type, stock:[prizeId], pile, lvl } máy chơi đã mở
//   Customer { id, state, x, z, plays, machine, ... }    khách (không lưu)
//   Worker   { id, role, lvl, vip }                      nhân viên
//   Pad      { id, area, kind, cost, x, z, ... }         ô mở khoá
//   Economy  hằng số ở đây + hàm trong sim.js
export const AISLE = 0;
export const SLOT_X = 2.5, STAND_X = 1.3;
export const ROWS = [[3.9, 2.3, 0.7, -0.9], [-3.5, -5.1, -6.7, -8.3], [-11.1, -12.7, -14.3, -15.9]];
export const AREA_Z = [{ min: -1.9, max: 5.6 }, { min: -9.4, max: -1.9 }, { min: -17.0, max: -9.4 }];
export const AREAS = [
  { id: 1, name: 'Tiệm Lề Phố', sub: 'Khởi nghiệp với một chiếc máy gắp' },
  { id: 2, name: 'Phố Đèn Neon', sub: 'Máy mới, quà hiếm, khách sành điệu' },
  { id: 3, name: 'Sảnh Pha Lê', sub: 'Quà huyền thoại cho khách VIP' },
];
export const DOOR = { x: 0, z: 6.4 }, ENTRY = { x: 0, z: 5.2 };
export const COUNTER = { x: -SLOT_X, z: 3.9, ux: -STAND_X, uz: 3.9 };
export const WAREHOUSE = { x: 2.2, z: 3.7, ux: 2.2, uz: 4.65, w: 1.8, d: 0.9 };
export const TRAY = { x: 0.95, z: 3.75, ux: 0.95, uz: 4.4 };
export const CRATE = { x: -1.8, z: 5.0 };
export const SNACK_SLOT = 'a1L3';
export const QUEUE = [0, 1, 2, 3].map(k => ({ x: -STAND_X, z: 3.9 + 0.65 * k }));

// Bậc quà: hệ số phí chơi, độ hấp dẫn khách.
export const TIERS = [
  { id: 0, name: 'Thường', mult: 1, attract: 0.07, col: '#cfd8dc', hex: 0xcfd8dc },
  { id: 1, name: 'Hiếm', mult: 2.6, attract: 0.16, col: '#6fd0ff', hex: 0x6fd0ff },
  { id: 2, name: 'Cực hiếm', mult: 7, attract: 0.30, col: '#d49bff', hex: 0xd49bff },
  { id: 3, name: 'Huyền thoại', mult: 20, attract: 0.55, col: '#ffd23f', hex: 0xffd23f },
];
// plush = model nhân vật Mini đóng vai thú bông (lấy hình tĩnh từ mesh skin ở tư thế gốc).
export const PRIZES = {
  potion: { name: 'Bình Thuốc', tier: 0, model: 'dungeon/potion', s: 1.0 },
  pot: { name: 'Hũ Gốm', tier: 0, model: 'dungeon/pot', s: 0.8 },
  barrel: { name: 'Thùng Gỗ', tier: 0, model: 'dungeon/barrel', s: 0.8 },
  key: { name: 'Chìa Khoá Vàng', tier: 1, model: 'dungeon/key', s: 0.85 },
  zombie: { name: 'Gấu Zombie Bông', tier: 1, model: 'characters/character-zombie', s: 0.85, plush: true },
  robot: { name: 'Rô-bốt Bông', tier: 1, model: 'characters/character-robot', s: 0.85, plush: true },
  alien: { name: 'Người Ngoài Hành Tinh Bông', tier: 2, model: 'characters/character-alien', s: 0.85, plush: true },
  knight: { name: 'Hiệp Sĩ Bông', tier: 2, model: 'characters/character-knight', s: 0.85, plush: true },
  coin: { name: 'Xu Khổng Lồ', tier: 2, model: 'dungeon/coin', s: 0.95 },
  trophy: { name: 'Cúp Vàng', tier: 3, model: 'arena/trophy', s: 0.65 },
  chest: { name: 'Rương Kho Báu', tier: 3, model: 'dungeon/chest', s: 0.8 },
};
export const PRIZE_IDS = Object.keys(PRIZES);
export const PRIZE_BY_TIER = [0, 1, 2, 3].map(t => PRIZE_IDS.filter(id => PRIZES[id].tier === t));
// Tỉ lệ bậc trong hố gắp theo khu (xác suất cộng dồn trong sim): [thường, hiếm, cực hiếm, huyền thoại]
export const PIT_ODDS = [[0.70, 0.24, 0.06, 0], [0.55, 0.30, 0.14, 0.01], [0.42, 0.32, 0.22, 0.04]];

// Máy chơi. fee = phí chơi gốc (nhân với hệ số bậc của quà trả ra).
export const MACHINES = {
  claw: { name: 'Máy Gắp Thú', model: 'arcade/claw-machine', fee: 13, play: 2.4, cap: 6, s: 1.25, h: 0.95 },
  basket: { name: 'Ném Rổ', model: 'arcade/basketball-game', fee: 14, play: 2.2, cap: 5, s: 1.15, h: 0.8 },
  pinball: { name: 'Pinball', model: 'arcade/pinball', fee: 19, play: 2.8, cap: 5, s: 1.2, h: 0.74 },
  dance: { name: 'Máy Nhảy', model: 'arcade/dance-machine', fee: 24, play: 3.0, cap: 6, s: 1.1, h: 0.95 },
  hockey: { name: 'Bóng Khúc Côn Cầu', model: 'arcade/air-hockey', fee: 58, play: 2.6, cap: 6, s: 1.1, h: 0.5 },
  vend: { name: 'Máy Bán Hàng', model: 'arcade/vending-machine', fee: 64, play: 2.0, cap: 6, s: 1.3, h: 0.75 },
  wheel: { name: 'Vòng Quay May Mắn', model: 'arcade/prize-wheel', fee: 68, play: 2.5, cap: 6, s: 1.3, h: 0.85 },
  ticket: { name: 'Máy Đổi Vé', model: 'arcade/ticket-machine', fee: 70, play: 2.2, cap: 6, s: 1.3, h: 0.93 },
  cabinet: { name: 'Máy Điện Tử', model: 'arcade/arcade-machine', fee: 84, play: 2.8, cap: 6, s: 1.5, h: 0.73 },
  gamble: { name: 'Máy Xèng Vàng', model: 'arcade/gambling-machine', fee: 96, play: 2.4, cap: 7, s: 1.35, h: 0.78 },
  gacha: { name: 'Máy Gacha', model: 'shop/gacha-machine', fee: 182, play: 3.0, cap: 8, s: 1.45, h: 0.98 },
};
export const CUSTOMERS = {
  1: ['male-a', 'male-b', 'female-a', 'female-b', 'male-c', 'female-c'],
  2: ['male-d', 'female-d', 'male-e', 'female-e'],
  3: ['male-f', 'female-f', 'male-g', 'worker'],
};
export const WORKER_ROLES = {
  mechanic: { name: 'Thợ Gắp', model: 'characters/character-worker', desc: 'Tự gắp quà thường vào khay kho', icon: '🦾' },
  runner: { name: 'Giao Hàng', model: 'characters/character-male-g', desc: 'Mang quà từ khay kho vào máy', icon: '🛒' },
  cashier: { name: 'Thu Ngân', model: 'arcade/character-employee', desc: 'Tự nhặt tiền ở quầy và máy', icon: '💵' },
  vip: { name: 'Cô Mai VIP', model: 'characters/character-female-f', desc: 'Gắp cực nhanh, hay trúng quà hiếm', icon: '⭐' },
};

// Ô mở khoá, theo thứ tự. req = id ô phải xong trước (mặc định ô liền trước). Giá do tools/balance.js chỉnh.
// kind: machine | worker | deco | snack | gate
export const PADS = [
  { id: 'p1', area: 1, kind: 'machine', type: 'claw', slot: 'a1L1', cost: 30 },
  { id: 'p2', area: 1, kind: 'worker', role: 'mechanic', x: 1.15, z: 2.9, cost: 100 },
  { id: 'p3', area: 1, kind: 'machine', type: 'basket', slot: 'a1R2', cost: 200 },
  { id: 'p4', area: 1, kind: 'deco', deco: 'flowers', x: -3.0, z: 5.1, cost: 150, attract: 0.06 },
  { id: 'p5', area: 1, kind: 'snack', slot: 'a1L3', cost: 280 },
  { id: 'p6', area: 1, kind: 'worker', role: 'cashier', x: -1.1, z: 2.9, cost: 410 },
  { id: 'p8', area: 1, kind: 'worker', role: 'runner', x: 1.15, z: 1.5, cost: 600 },
  { id: 'p7', area: 1, kind: 'machine', type: 'pinball', slot: 'a1L2', cost: 550 },
  { id: 'p9', area: 1, kind: 'machine', type: 'dance', slot: 'a1R3', cost: 850 },
  { id: 'g2', area: 1, kind: 'gate', to: 2, x: 0, z: -1.2, cost: 1700 },

  { id: 'q1', area: 2, kind: 'machine', type: 'wheel', slot: 'a2L0', cost: 940 },
  { id: 'q2', area: 2, kind: 'machine', type: 'gamble', slot: 'a2R0', cost: 1300 },
  { id: 'q3', area: 2, kind: 'deco', deco: 'column', x: 3.0, z: 5.1, cost: 1040, attract: 0.08 },
  { id: 'q4', area: 2, kind: 'worker', role: 'mechanic', x: 1.15, z: -3.6, cost: 1560 },
  { id: 'q5', area: 2, kind: 'machine', type: 'hockey', slot: 'a2L1', cost: 1980 },
  { id: 'q6', area: 2, kind: 'machine', type: 'ticket', slot: 'a2R1', cost: 2600 },
  { id: 'q7', area: 2, kind: 'worker', role: 'runner', x: -1.15, z: -4.3, cost: 3120 },
  { id: 'q8', area: 2, kind: 'machine', type: 'cabinet', slot: 'a2L2', cost: 3900 },
  { id: 'q9', area: 2, kind: 'deco', deco: 'neon', x: -3.0, z: -2.6, cost: 3120, attract: 0.1 },
  { id: 'q10', area: 2, kind: 'machine', type: 'vend', slot: 'a2R2', cost: 4940 },
  { id: 'q11', area: 2, kind: 'worker', role: 'cashier', x: 1.15, z: -6.0, cost: 4160 },
  { id: 'g3', area: 2, kind: 'gate', to: 3, x: 0, z: -8.9, cost: 5000 },

  { id: 'r1', area: 3, kind: 'machine', type: 'gacha', slot: 'a3L0', cost: 4500 },
  { id: 'r2', area: 3, kind: 'machine', type: 'gacha', slot: 'a3R0', cost: 6500 },
  { id: 'r3', area: 3, kind: 'worker', role: 'mechanic', x: 1.15, z: -10.2, cost: 7000 },
  { id: 'r4', area: 3, kind: 'machine', type: 'gamble', slot: 'a3L1', cost: 9500 },
  { id: 'r5', area: 3, kind: 'machine', type: 'wheel', slot: 'a3R1', cost: 12000 },
  { id: 'r6', area: 3, kind: 'worker', role: 'runner', x: -1.15, z: -11.8, cost: 13500 },
  { id: 'r7', area: 3, kind: 'deco', deco: 'crown', x: 3.0, z: -10.0, cost: 11000, attract: 0.12 },
  { id: 'r8', area: 3, kind: 'machine', type: 'cabinet', slot: 'a3L2', cost: 18000 },
  { id: 'r9', area: 3, kind: 'machine', type: 'dance', slot: 'a3R2', cost: 22500 },
  { id: 'r10', area: 3, kind: 'machine', type: 'claw', slot: 'a3L3', cost: 30000 },
  { id: 'r11', area: 3, kind: 'machine', type: 'gacha', slot: 'a3R3', cost: 40000 },
];
export const PAD_BY_ID = Object.fromEntries(PADS.map(p => [p.id, p]));

export const SLOTS = {};
ROWS.forEach((rows, a) => rows.forEach((z, r) => {
  SLOTS[`a${a + 1}L${r}`] = { id: `a${a + 1}L${r}`, area: a + 1, side: -1, x: -SLOT_X, z, ux: -STAND_X, uz: z, ry: Math.PI / 2 };
  SLOTS[`a${a + 1}R${r}`] = { id: `a${a + 1}R${r}`, area: a + 1, side: 1, x: SLOT_X, z, ux: STAND_X, uz: z, ry: -Math.PI / 2 };
}));
export const START_MACHINE = { id: 'm0', slot: 'a1R1', type: 'claw' };

export const DECOS = {
  flowers: { name: 'Chậu Hoa', model: 'shop/display-flowers', s: 1.15 },
  column: { name: 'Cột Trang Trí', model: 'arcade/column', s: 1.0 },
  neon: { name: 'Quầy Trái Cây', model: 'shop/display-fruit', s: 1.3 },
  crown: { name: 'Ma-nơ-canh Vương Giả', model: 'shop/mannequin', s: 1.3 },
};

// Nâng cấp người chơi / tiệm. cost[i] = giá lên cấp i+1.
export const UPGRADES = {
  bag: { name: 'Túi Đồ', icon: '🎒', desc: 'Mang được nhiều quà hơn', vals: [4, 6, 8, 10, 13, 17, 22], cost: [60, 210, 700, 2200, 7000, 22000], fmt: v => `${v} quà` },
  speed: { name: 'Giày Chạy', icon: '👟', desc: 'Chạy nhanh hơn', vals: [2.4, 2.65, 2.9, 3.15, 3.4, 3.7], cost: [90, 340, 1100, 3600, 11000], fmt: v => `${v.toFixed(2)} m/s` },
  radius: { name: 'Càng Rộng', icon: '🧲', desc: 'Càng móc rộng hơn, dễ trúng', vals: [0.17, 0.2, 0.23, 0.26, 0.29], cost: [140, 520, 1700, 5400], fmt: v => `${(v * 100) | 0} cm` },
  grab: { name: 'Móc Đa Năng', icon: '🪝', desc: 'Một lần thả gắp nhiều quà', vals: [1, 2, 3], cost: [450, 5200], fmt: v => `${v} quà/lần` },
  fee: { name: 'Giá Vé', icon: '🎟️', desc: 'Phí chơi cao hơn', vals: [1, 1.12, 1.26, 1.42, 1.6, 1.8, 2.05], cost: [200, 650, 2000, 6200, 19000, 52000], fmt: v => `×${v.toFixed(2)}` },
  stock: { name: 'Ngăn Chứa', icon: '📦', desc: 'Mỗi máy chứa thêm quà', vals: [0, 1, 2, 3, 4], cost: [260, 900, 3000, 9500], fmt: v => `+${v}` },
};
// Nâng cấp nhân viên: cấp 1 → hệ số tốc độ 1 + 0.3*(lvl-1)
export const WORKER_UP_COST = { mechanic: [150, 520, 1700, 5600, 17000], runner: [200, 680, 2200, 7200, 22000], cashier: [180, 600, 2000, 6500, 20000], vip: [400, 1400, 4500, 14000, 40000] };
export const WORKER_MAX = 6;
export const MECH_BASE_INT = 4.6; // giây / quà thường ở cấp 1

export const ECON = {
  tokenPrice: [8, 22, 50],            // phí đổi xu mỗi lượt, theo khu hiện có
  snackPrice: [10, 28, 60],
  snackChance: 0.55,
  spawnBase: 4.6,                    // giây giữa hai khách khi hệ số hấp dẫn = 1
  custCap: 7,
  walk: 1.55,
  patience: 7,                       // giây chờ khi mọi máy hết quà
  clawPeriodX: 1.5, clawPeriodZ: 1.15,
  deliverEvery: 0.11,
  offlineCap: 7200, offlineEff: 0.25,
  padRate: 1.3,                      // giây đổ tiền vào ô (tối thiểu)
  passMult: 1.5, boostMult: 2, boostSecs: 4 * 3600,
};
