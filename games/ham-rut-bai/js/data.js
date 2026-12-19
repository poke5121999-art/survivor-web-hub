// Dữ liệu tĩnh của Hầm Rút Bài: kỹ năng, quái, trang bị, hạng hiếm, thẻ Hầm Pass, danh mục gói nạp giả.
// Không đụng DOM hay three.js: sim.js, meta.js, test và giao diện cùng đọc file này.

export const ROOM_W = 10;          // phòng rộng 10 đơn vị: x từ -5 đến 5 (hẹp và dài hợp màn dọc)
export const ROOM_D = 16;          // dài 16: z từ -8 (cửa, phía bắc) đến 8 (chỗ đứng, phía nam)
export const CHAPTER_ROOMS = 15;   // 15 phòng + 1 trùm
export const BOSS_DEPTH = CHAPTER_ROOMS + 1;
export const BOSS_HP_MUL = 4, BOSS_DMG_MUL = 2;   // hệ số riêng cho trùm (trước đây trùm ăn hệ số phòng 16: máu x4,72, sát thương x2,2)
export const SKILL_CARD_CHANCE = 0.3;                 // xác suất mỗi lần rút có lá kỹ năng (không bao giờ khô quá 2 lần liền)
export const MERCHANT_DEPTHS = [3, 6, 9, 12];          // Thương Nhân chắc chắn có mặt ở các phòng này (người chơi biết mà để dành vàng)
export const MERCHANT_CHANCE = 0.12;                  // xác suất một lá là Thương Nhân (từ phòng 3)
export const ELITE_DEPTHS = [5, 10];
export const REVIVE_FROM_DEPTH = 5; // chỉ chào hồi sinh khi chết từ phòng này trở đi
export const REVIVE_COST = 50;      // ngọc, +25 mỗi lần hồi sinh thêm trong cùng một ván

/** @typedef {{id:string,name:string,desc:(lv:number)=>string,max:number,icon:string}} Skill */
/** @type {Skill[]} */
export const SKILLS = [
  { id: 'multishot', name: 'Đa Tiễn', max: 3, icon: 'weapon/arrow_bundle', desc: lv => `+1 mũi tên mỗi lần bắn (giờ ${1 + lv}). Mỗi mũi yếu đi một chút` },
  { id: 'ricochet', name: 'Nảy Tường', max: 3, icon: 'weapon/shield_spikes_color', desc: lv => `Đạn nảy thêm 2 lần khi chạm tường hoặc quái (giờ ${2 * lv})` },
  { id: 'orbit', name: 'Lưỡi Xoay', max: 4, icon: 'weapon/dagger', desc: lv => `Thêm 1 lưỡi dao xoay quanh bạn, chặn được đạn (giờ ${lv})` },
  { id: 'pierce', name: 'Xuyên Thấu', max: 3, icon: 'weapon/arrow', desc: lv => `Đạn xuyên thêm 1 kẻ địch (giờ ${lv})` },
  { id: 'rapid', name: 'Tay Nhanh', max: 4, icon: 'weapon/quiver', desc: lv => `+25% tốc độ bắn (giờ +${25 * lv}%)` },
  { id: 'power', name: 'Sức Mạnh', max: 4, icon: 'weapon/sword_2handed_color', desc: lv => `+30% sát thương (giờ +${30 * lv}%)` },
  { id: 'crit', name: 'Chí Mạng', max: 4, icon: 'weapon/axe_2handed', desc: lv => `+12% tỉ lệ chí mạng, chí mạng gấp đôi sát thương (giờ ${12 * lv}%)` },
  { id: 'burn', name: 'Lửa Cháy', max: 3, icon: 'dungeon/torch_lit', desc: lv => `Đạn thiêu đốt: ${lv * 25}% sát thương mỗi giây trong 3 giây` },
  { id: 'frost', name: 'Băng Giá', max: 3, icon: 'weapon/spellbook_open', desc: lv => `Đạn làm chậm kẻ địch ${25 + 10 * lv}% trong 1,5 giây` },
  { id: 'vampire', name: 'Hút Máu', max: 3, icon: 'weapon/mug_full', desc: lv => `Hồi ${lv * 2}% máu tối đa mỗi kẻ địch bị hạ` },
  { id: 'vitality', name: 'Sinh Lực', max: 3, icon: 'dungeon/bottle_B_green', desc: lv => `+25% máu tối đa và hồi ngay 25% (giờ +${25 * lv}%)` },
  { id: 'boots', name: 'Giày Gió', max: 3, icon: 'weapon/smokebomb', desc: lv => `+12% tốc độ chạy (giờ +${12 * lv}%)` },
  { id: 'explosive', name: 'Đạn Nổ', max: 3, icon: 'dungeon/barrel_small', desc: lv => `Đạn nổ lan bán kính ${(1.4 + 0.3 * lv).toFixed(1)}, gây 50% sát thương cho cả đám` },
  { id: 'backshot', name: 'Bắn Sau Lưng', max: 2, icon: 'weapon/crossbow_1handed', desc: lv => lv === 1 ? 'Thêm một mũi tên bắn ngược ra sau lưng' : 'Thêm hai mũi tên bắn sang hai bên' },
  { id: 'chain', name: 'Sét Lan', max: 3, icon: 'weapon/wand', desc: lv => `${lv * 30}% cơ hội đòn đánh lan sang kẻ gần nhất (60% sát thương)` },
];
export const SKILL_BY_ID = Object.fromEntries(SKILLS.map(s => [s.id, s]));

/**
 * @typedef {{id:string,name:string,model:string,hp:number,speed:number,dmg:number,r:number,scale:number,xp:number,gold:number,cost:number,icon:string}} EnemyDef
 */
/** @type {Record<string,EnemyDef>} */
export const ENEMIES = {
  minion:  { id: 'minion',  name: 'Lính Xương',    plural: 'Lính Xương',    model: 'enemy/Skeleton_Minion',  weapon: 'Skeleton_Axe',          hp: 26, speed: 3.5, dmg: 11,  r: 0.45, scale: 1.0,  xp: 2, gold: 2, cost: 1 },
  warrior: { id: 'warrior', name: 'Chiến Binh Xương', plural: 'Chiến Binh Xương', model: 'enemy/Skeleton_Warrior', weapon: 'Skeleton_Blade',   offhand: 'Skeleton_Shield_Small_A', hp: 110, speed: 2.1, dmg: 22, r: 0.62, scale: 1.2, xp: 6, gold: 6, cost: 2.6 },
  rogue:   { id: 'rogue',   name: 'Sát Thủ Xương', plural: 'Sát Thủ Xương', model: 'enemy/Skeleton_Rogue',   weapon: 'Skeleton_Blade',        hp: 38, speed: 2.9, dmg: 18, r: 0.45, scale: 1.0,  xp: 4, gold: 4, cost: 1.6 },
  mage:    { id: 'mage',    name: 'Pháp Sư Xương', plural: 'Pháp Sư Xương', model: 'enemy/Skeleton_Mage',    weapon: 'Skeleton_Staff',        hp: 36, speed: 2.0, dmg: 14, r: 0.45, scale: 1.0,  xp: 5, gold: 5, cost: 1.8 },
  boss:    { id: 'boss',    name: 'Vua Xương',     plural: 'Vua Xương',     model: 'enemy/Skeleton_Warrior', weapon: 'Skeleton_Blade',        offhand: 'Skeleton_Shield_Large_A', hp: 2600, speed: 2.4, dmg: 28, r: 1.15, scale: 1.9, xp: 120, gold: 150, cost: 99, boss: true },

  // Chương 2: trùm biến thể dựng từ model Pháp Sư Xương có sẵn (không thêm model mới): dịch chuyển, bắn quạt, triệu hồi sát thủ.
  boss2:   { id: 'boss2',   name: 'Pháp Vương Xương', plural: 'Pháp Vương Xương', model: 'enemy/Skeleton_Mage', weapon: 'Skeleton_Staff', hp: 2300, speed: 2.2, dmg: 24, r: 1.0, scale: 2.1, xp: 180, gold: 200, cost: 99, boss: true },
};

/** Hai chương dùng chung bộ model hầm; chương 2 đổi ánh sáng/sương, hỗn hợp quái và trùm. Mở sau lần hạ trùm đầu tiên. */
export const CHAPTERS = {
  1: { id: 1, name: 'Hầm Xương', boss: 'boss', bossName: 'Vua Xương', hpMul: 1.0, dmgMul: 1.0 },
  2: { id: 2, name: 'Hầm Tro Tàn', boss: 'boss2', bossName: 'Pháp Vương Xương', hpMul: 1.3, dmgMul: 1.15, bossHpMul: 3.0, bossDmgMul: 1.8 },
};

export const RARITIES = [
  { id: 'common',    name: 'Thường',      mul: 1.0, color: '#c9c3b6' },
  { id: 'uncommon',  name: 'Tốt',         mul: 1.5, color: '#6fdc7a' },
  { id: 'rare',      name: 'Hiếm',        mul: 2.2, color: '#4aa3ff' },
  { id: 'epic',      name: 'Sử thi',      mul: 3.2, color: '#c07bff' },
  { id: 'legendary', name: 'Huyền thoại', mul: 4.6, color: '#ffb02e' },
];
export const GEAR_SLOTS = [
  { id: 'weapon', name: 'Vũ khí', icon: 'weapon/sword_1handed', stat: 'dmg' },
  { id: 'armor', name: 'Giáp', icon: 'weapon/shield_badge_color', stat: 'hp' },
  { id: 'charm', name: 'Bùa', icon: 'weapon/spellbook_closed', stat: 'charm' },
];
// Giá trị gốc (hạng Thường, cấp 0). Thực tế = gốc × mul hạng × (1 + 0,15 × cấp nâng).
export const GEAR_BASE = { dmg: 0.08, hp: 0.10, crit: 0.03, aspd: 0.04, gold: 0.08, regen: 0.004 };
export const CHARM_KINDS = [
  { kind: 'crit', name: 'Bùa Chí Mạng', label: 'chí mạng', pct: true },
  { kind: 'aspd', name: 'Bùa Tốc Bắn', label: 'tốc độ bắn', pct: true },
  { kind: 'gold', name: 'Bùa Tài Lộc', label: 'vàng nhặt được', pct: true },
];
export const WEAPON_NAMES = ['Nỏ Cũ', 'Nỏ Săn', 'Nỏ Thép', 'Nỏ Rồng', 'Nỏ Bão'];
export const ARMOR_NAMES = ['Áo Vải', 'Áo Da', 'Giáp Xích', 'Giáp Thép', 'Giáp Rồng'];
export const MAX_GEAR_LEVEL = 10;

export const HEROES = [
  { id: 'Rogue',        name: 'Thợ Săn',      model: 'hero/Rogue',        tint: 0xffd23f, free: true },
  { id: 'Rogue_Hooded', name: 'Bóng Đêm',     model: 'hero/Rogue_Hooded', tint: 0x9be7ff, unlock: 'pass-free-8' },
  { id: 'Barbarian',    name: 'Man Tộc',      model: 'hero/Barbarian',    tint: 0xff8a5c, unlock: 'pass-prem-15' },
  { id: 'Knight',       name: 'Hiệp Sĩ',      model: 'hero/Knight',       tint: 0xa9c8ff, unlock: 'pass-prem-30' },
  { id: 'Mage',         name: 'Pháp Sư',      model: 'hero/Mage',         tint: 0xd59bff, unlock: 'starter' },
];

// Lên cấp: cấp n -> n+1 cần xpForLevel(n).
export const MAX_LEVEL = 30;
export const xpForLevel = n => Math.round(30 * Math.pow(n, 1.45));
export const LEVEL_HP = 0.05, LEVEL_DMG = 0.04;

// Hầm Pass: 30 bậc, 100 điểm mỗi bậc; có đường miễn phí và đường cao cấp (mua giả).
export const PASS_TIERS = 30, PASS_XP_PER_TIER = 100;
export function passReward(tier, premium) {
  if (premium) {
    if (tier === 15) return { kind: 'hero', id: 'Barbarian', label: 'Trang phục Man Tộc' };
    if (tier === 30) return { kind: 'hero', id: 'Knight', label: 'Trang phục Hiệp Sĩ' };
    if (tier % 5 === 0) return { kind: 'chest', rarity: tier >= 25 ? 4 : tier >= 15 ? 3 : 2, label: 'Rương ' + RARITIES[tier >= 25 ? 4 : tier >= 15 ? 3 : 2].name.toLowerCase() };
    return tier % 2 ? { kind: 'gems', n: 20 + tier, label: `${20 + tier} ngọc` } : { kind: 'gold', n: 300 + tier * 40, label: `${300 + tier * 40} vàng` };
  }
  if (tier === 8) return { kind: 'hero', id: 'Rogue_Hooded', label: 'Trang phục Bóng Đêm' };
  if (tier % 5 === 0) return { kind: 'chest', rarity: tier >= 20 ? 2 : 1, label: 'Rương ' + RARITIES[tier >= 20 ? 2 : 1].name.toLowerCase() };
  return tier % 3 === 0 ? { kind: 'gems', n: 8, label: '8 ngọc' } : { kind: 'gold', n: 120 + tier * 15, label: `${120 + tier * 15} vàng` };
}

export const DAILY_KEYS = 3;
export const START_GEMS = 60;

// Danh mục gói nạp giả (thang A3 của plan mobile-iap-portfolio). Hình dạng theo js/fake-shop.js.
export function buildCatalog(dayNumber = 0) {
  const deals = [
    { title: 'Ưu đãi ngày: Túi vàng', items: [{ id: 'gold', qty: 6000 }, { id: 'chest_rare', qty: 1 }, { id: 'gems', qty: 60 }] },
    { title: 'Ưu đãi ngày: Rương hiếm', items: [{ id: 'chest_rare', qty: 3 }, { id: 'gold', qty: 2500 }] },
    { title: 'Ưu đãi ngày: Kho ngọc', items: [{ id: 'gems', qty: 220 }, { id: 'gold', qty: 3000 }] },
  ];
  const deal = deals[((dayNumber % deals.length) + deals.length) % deals.length];
  return [
    { id: 'starter_pack', title: 'Gói Khởi Đầu', kind: 'once', priceUsd: 1.99, priceVnd: 49000, valueMultiplier: 4, badge: 'x4 giá trị',
      items: [{ id: 'skin_mage', qty: 1 }, { id: 'gems', qty: 300 }, { id: 'chest_epic', qty: 1 }] },
    { id: 'gems_s', title: 'Túi Ngọc Nhỏ', kind: 'consumable', priceUsd: 0.99, priceVnd: 25000, items: [{ id: 'gems', qty: 80 }] },
    { id: 'gems_m', title: 'Túi Ngọc Vừa', kind: 'consumable', priceUsd: 4.99, priceVnd: 125000, items: [{ id: 'gems', qty: 450 }] },
    { id: 'gems_l', title: 'Hòm Ngọc', kind: 'consumable', priceUsd: 9.99, priceVnd: 250000, items: [{ id: 'gems', qty: 1000 }] },
    { id: 'gems_xl', title: 'Kho Ngọc Lớn', kind: 'consumable', priceUsd: 19.99, priceVnd: 499000, items: [{ id: 'gems', qty: 2200 }] },
    { id: 'ham_pass', title: 'Hầm Pass (30 bậc)', kind: 'pass', priceUsd: 4.99, priceVnd: 125000, badge: 'Cao cấp', items: [{ id: 'pass_premium', qty: 1 }, { id: 'gems', qty: 60 }] },
    { id: 'daily_deal', title: deal.title, kind: 'consumable', priceUsd: 2.99, priceVnd: 75000, badge: 'Ưu đãi ngày', items: deal.items },
  ];
}
export const SHOP_ITEMS = {
  gems: { name: 'Ngọc', icon: '💎' }, gold: { name: 'Vàng', icon: '🪙' }, chest_rare: { name: 'Rương hiếm', icon: '🧰' }, chest_epic: { name: 'Rương sử thi', icon: '🧰' },
  skin_mage: { name: 'Trang phục Pháp Sư', icon: '🧙' }, remove_ads: { name: 'Bỏ quảng cáo', icon: '🚫' }, skip_ticket: { name: 'Vé bỏ qua quảng cáo', icon: '🎟️' }, pass_premium: { name: 'Hầm Pass cao cấp', icon: '👑' },
};
// Chỉ 2 offer tự bật (luật A3: lúc ra mắt 2-3 loại), cả hai chỉ hiện trên màn kết quả, không bao giờ giữa ván hay lúc mở app:
//  - Gói Khởi Đầu: sau lần thua trùm (phiên >= 2), tối đa 3 lần, có hạn 48 giờ.
//  - Hầm Pass: ngay sau ván kết thúc đầu tiên của phiên >= 2 (sự kiện bắn lại cho tới khi hiện được).
// Ưu đãi ngày KHÔNG phải popup: nằm trong Cửa hàng, nút Cửa hàng ở sảnh có chấm đỏ. Bỏ Quảng Cáo bị gỡ vì game không có quảng cáo ép.
export const SHOP_OFFERS = [
  { id: 'starter_bossloss', trigger: 'boss_loss', productId: 'starter_pack', oncePerAccount: true, ttlHours: 48, when: { cooldownMin: 20, maxShows: 3 } },
  { id: 'pass_unlock', trigger: 'feature_unlock', productId: 'ham_pass', when: { minDay: 5, maxShows: 2, cooldownMin: 60 } },
];

// ---------- ngọc có chỗ tiêu (A3: gói ngọc chỉ có lý do mua khi ngọc mua được thứ người chơi đang thiếu) ----------
/** Đổi ngọc lấy vàng: tỉ lệ tăng dần theo gói to. */
export const GEM_EXCHANGE = [
  { gems: 20, gold: 500 },
  { gems: 60, gold: 1650 },
  { gems: 150, gold: 4500 },
];
/** Rương Ngọc: hạng ngẫu nhiên theo bảng này (khớp rollItem trong meta.js), phải hiện cho người chơi trước khi mở. */
export const GEM_CHEST_COST = 60;
export const GEM_CHEST_ODDS = [55, 27, 13, 4, 1];   // % cho Thường / Tốt / Hiếm / Sử thi / Huyền thoại
/** Đường mua thẳng, không ngẫu nhiên (A6): chọn ô, nhận món hạng Hiếm. */
export const GEM_DIRECT = { rarity: 2, cost: 170 };
/** Tỉ lệ in trên gói bán bằng tiền có rương: hạng cố định, chỉ ô và loại bùa là ngẫu nhiên đều. */
export const CHEST_PACK_ODDS = {
  chest_rare: 'Rương hiếm: 100% ra món hạng Hiếm. Ô đồ ngẫu nhiên đều: vũ khí 33%, giáp 33%, bùa 34% (bùa: chí mạng, tốc bắn, tài lộc chia đều).',
  chest_epic: 'Rương sử thi: 100% ra món hạng Sử thi. Ô đồ ngẫu nhiên đều: vũ khí 33%, giáp 33%, bùa 34% (bùa: chí mạng, tốc bắn, tài lộc chia đều).',
};

// Rương chuỗi ngày: 7 bậc lặp lại. Vào mỗi ngày nhận một lần; bỏ lỡ 1 ngày chuỗi vẫn nối (xem Meta.nextStreakN).
export const STREAK_REWARDS = [
  { gold: 400, label: '400 vàng' },
  { gems: 15, label: '15 ngọc' },
  { chest: 1, label: 'Rương hạng Tốt' },
  { gold: 900, label: '900 vàng' },
  { gems: 25, label: '25 ngọc' },
  { chest: 2, gold: 300, label: 'Rương hạng Hiếm + 300 vàng' },
  { chest: 3, gems: 40, label: 'Rương hạng Sử thi + 40 ngọc' },
];
