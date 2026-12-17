// Kinh tế và tiến trình người chơi: xu, mạng, trợ giúp, chuỗi thắng, mở khoá tính năng, làng, ống heo, vé mùa.
// Mọi số kinh tế nằm ở ECON để chỉnh một chỗ; tools/econ.mjs đọc cùng bảng này khi ước doanh thu.
export const ECON = {
  livesMax: 5,
  lifeRegenMin: 30,
  winCoins: 25,
  continueCost: 300,         // +2 ghế chờ khi thua, lần đầu trong màn; lần sau giá x1.5
  boosterCost: { magnet: 260, addBench: 200, shuffle: 160, lift: 220 },
  starter: { coins: 1200, magnet: 2, addBench: 2, shuffle: 2, lives: 'inf60', price: '25.000đ' },
  packs: [
    { id: 'p1', coins: 500, price: '25.000đ' },
    { id: 'p2', coins: 1400, price: '59.000đ', tag: 'Phổ biến' },
    { id: 'p3', coins: 3200, price: '119.000đ' },
    { id: 'p4', coins: 9000, price: '299.000đ', tag: 'Lời nhất' },
  ],
  noAds: { price: '79.000đ', coins: 800 },
  piggyCap: 3000, piggyPerWin: 120, piggyPrice: '49.000đ',
  failOffer: { coins: 900, magnet: 1, addBench: 1, price: '25.000đ' },
  streakBoost: [0, 1, 2, 3],   // số trợ giúp đặt sẵn đầu màn theo bậc chuỗi thắng (0..3)
  interstitialFrom: 16, interstitialEvery: 3,
  pass: { price: '99.000đ', tiers: 20, starsPerTier: 3 },
};

// Mở khoá theo màn: mỗi mục là một thứ mới người chơi khám phá. intro trong levels.js trỏ tới khoá này.
export const UNLOCKS = {
  tap: { lv: 1, title: 'Chạm để lên đò', text: 'Chạm một người có đường ra bến. Người cùng màu đò sẽ lên đò.' },
  bench: { lv: 2, title: 'Ghế chờ', text: 'Người khác màu ngồi ghế chờ, đò hợp màu tới là tự lên. Đầy ghế là thua.' },
  path: { lv: 3, title: 'Đường ra bến', text: 'Chỉ người có lối đi thông ra bến mới đi được. Mở lối từ ngoài vào.' },
  magnet: { lv: 4, title: 'Đom Đóm', text: 'Gọi đủ người cùng màu lên đò đang đậu, ở đâu cũng tới.', booster: 'magnet', gift: 2 },
  hidden: { lv: 6, title: 'Khách che mặt', text: 'Đèn chưa thắp: chỉ hiện màu khi có lối ra bến.' },
  addBench: { lv: 8, title: 'Thêm Ghế', text: 'Kê thêm một ghế chờ cho màn này.', booster: 'addBench', gift: 2 },
  village: { lv: 2, title: 'Làng Bến Đèn', text: 'Mỗi màn thắng được 1 ngọn đèn. Dùng đèn để dựng lại làng ven sông.' },
  lift: { lv: 17, title: 'Đèn Bay', text: 'Nhấc bất kỳ ai lên, kể cả người bị chắn lối.', booster: 'lift', gift: 2 },
  ice: { lv: 11, title: 'Khách đóng băng', text: 'Mỗi chuyến đò rời bến làm tan một lớp băng.' },
  shuffle: { lv: 13, title: 'Đổi Áo', text: 'Đổi màu áo mọi người trên bến (giữ nguyên số lượng mỗi màu).', booster: 'shuffle', gift: 2 },
  tunnel: { lv: 15, title: 'Nhà ga', text: 'Nhà ga đưa từng người ra khi ô trước cửa trống.' },
  streak: { lv: 20, title: 'Chuỗi Thắng', text: 'Thắng liền nhiều màn: đầu màn được tặng trợ giúp. Thua là mất chuỗi.' },
  rope: { lv: 21, title: 'Đôi bạn', text: 'Hai người buộc dây phải cùng có lối ra, đi một lượt cả hai.' },
  event: { lv: 23, title: 'Đua Đò Đêm Rằm', text: 'Sự kiện tuần: thắng màn để đua đò với người chơi khác.' },
  sleep: { lv: 26, title: 'Khách ngủ gật', text: 'Đánh thức bằng cách mở một ô cạnh người đó.' },
  star: { lv: 30, title: 'Đèn sao', text: 'Người cầm đèn sao lên đò thì được thêm sao vé mùa.' },
  gate: { lv: 31, title: 'Rào màu', text: 'Rào mở khi đủ số đò màu đó rời bến.' },
  pass: { lv: 35, title: 'Vé Mùa Hoa Đăng', text: 'Thắng màn tích sao, mở quà theo bậc. Vé vàng mở thêm quà.' },
};

// Làng: mỗi khu 5 hạng mục, mỗi hạng mục tốn đèn. Dựng xong khu này mở khu sau (khám phá cảnh mới).
export const AREAS = [
  { id: 'ben', name: 'Bến Đò Đầu Làng', tasks: [['Lát lại cầu tàu', 1], ['Treo dây đèn', 2], ['Dựng quán nước', 2], ['Trồng hàng tre', 3], ['Thả đèn hoa đăng', 3]] },
  { id: 'cho', name: 'Chợ Nổi', tasks: [['Neo ghe trái cây', 2], ['Căng mái bạt', 3], ['Dựng sạp bánh', 3], ['Thắp đèn ghe', 4], ['Mời nhạc công', 4]] },
  { id: 'chua', name: 'Chùa Trên Đồi', tasks: [['Quét bậc đá', 3], ['Sửa cổng tam quan', 4], ['Trồng sen hồ', 4], ['Đúc chuông', 5], ['Treo đèn kéo quân', 5]] },
  { id: 'cau', name: 'Cầu Ánh Trăng', tasks: [['Bắc nhịp cầu', 4], ['Sơn lan can', 4], ['Treo lồng đèn', 5], ['Dựng đình hóng mát', 5], ['Pháo hoa khai cầu', 6]] },
];

const KEY = 'do-den-save-v1';

export function fresh() {
  return {
    level: 1, coins: 200, lives: ECON.livesMax, lifeAt: 0, infUntil: 0,
    boosters: { magnet: 0, addBench: 0, shuffle: 0, lift: 0 },
    streak: 0, lamps: 0, village: {}, seen: {}, noAds: false, starterBought: false,
    piggy: 0, passStars: 0, passGold: false, passClaimed: {}, sinceAd: 0,
    settings: { music: true, sfx: true, haptics: true },
    stats: { wins: 0, fails: 0, plays: 0, spendSim: 0, adsRewarded: 0, adsInter: 0, continues: 0 },
    log: [],
  };
}

export function load() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && v.level) return { ...fresh(), ...v }; } catch (e) { /* hỏng thì làm mới */ }
  return fresh();
}

export function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* chế độ riêng tư: bỏ qua */ } }

// Hồi mạng theo đồng hồ thật, kể cả khi tắt game.
export function tickLives(st, now = Date.now()) {
  if (st.lives >= ECON.livesMax) { st.lifeAt = 0; return; }
  if (!st.lifeAt) st.lifeAt = now;
  const per = ECON.lifeRegenMin * 60000;
  const gained = Math.floor((now - st.lifeAt) / per);
  if (gained > 0) {
    st.lives = Math.min(ECON.livesMax, st.lives + gained);
    st.lifeAt = st.lives >= ECON.livesMax ? 0 : st.lifeAt + gained * per;
  }
}

export const infinite = (st, now = Date.now()) => st.infUntil > now;
export const unlocked = (st, key) => st.level >= UNLOCKS[key].lv;

export function streakTier(st) { return Math.min(3, st.streak >= 7 ? 3 : st.streak >= 4 ? 2 : st.streak >= 2 ? 1 : 0); }

// Nhật ký sự kiện kinh tế (để soi phễu trong bảng gỡ lỗi và để tools/econ.mjs so với giả định).
export function track(st, name, data = {}) {
  st.log.push({ t: Date.now(), name, lv: st.level, ...data });
  if (st.log.length > 400) st.log.splice(0, st.log.length - 400);
}

export function areaProgress(st) {
  for (const a of AREAS) {
    const done = st.village[a.id] || 0;
    if (done < a.tasks.length) return { area: a, done };
  }
  return { area: null, done: 0 };
}
