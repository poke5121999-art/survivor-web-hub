// Cầu nối mỏng giữa game và js/fake-shop.js của hub (mua thử, không trừ tiền).
// Game chỉ gọi Shop.event/openShop/rewardedAd/showModal. Nếu ../../js/fake-shop.js không có thì mọi lệnh là no-op
// (rewardedAd thưởng ngay để game vẫn thử được). Luật bán (phiên 1 không bán, không offer trước lần thắng đầu) do FakeShop giữ.
export const CATALOG = [
  { id: 'starter', title: 'Gói Khởi Nghiệp', priceUsd: 1.99, priceVnd: 49000, kind: 'once', badge: 'Một lần', valueMultiplier: 5, items: [{ id: 'vipworker', qty: 1 }, { id: 'gem', qty: 300 }, { id: 'goldskin', qty: 1 }] },
  { id: 'gems_s', title: 'Túi Ngọc', priceUsd: 0.99, priceVnd: 25000, kind: 'consumable', items: [{ id: 'gem', qty: 80 }] },
  { id: 'gems_m', title: 'Hộp Ngọc', priceUsd: 4.99, priceVnd: 125000, kind: 'consumable', items: [{ id: 'gem', qty: 480 }] },
  { id: 'gems_l', title: 'Rương Ngọc', priceUsd: 9.99, priceVnd: 249000, kind: 'consumable', badge: 'Phổ biến', valueMultiplier: 1.3, items: [{ id: 'gem', qty: 1100 }] },
  { id: 'gems_xl', title: 'Kho Ngọc', priceUsd: 19.99, priceVnd: 499000, kind: 'consumable', badge: 'Hời nhất', valueMultiplier: 1.5, items: [{ id: 'gem', qty: 2400 }] },
  { id: 'noads', title: 'Bỏ Quảng Cáo + Vé', priceUsd: 3.99, priceVnd: 99000, kind: 'once', items: [{ id: 'remove_ads', qty: 1 }, { id: 'skip', qty: 5 }] },
  { id: 'boost4h', title: 'Tăng Tốc 4 Giờ', priceUsd: 2.99, priceVnd: 75000, kind: 'consumable', badge: '×2 thu nhập', items: [{ id: 'boost4h', qty: 1 }] },
  { id: 'area_early', title: 'Mở Khu Sớm', priceUsd: 5.99, priceVnd: 149000, kind: 'consumable', badge: 'Khu mới', valueMultiplier: 3, items: [{ id: 'cashmin', qty: 30 }, { id: 'gem', qty: 150 }] },
  { id: 'pass', title: 'Tiệm Pass (+ đường free)', priceUsd: 4.99, priceVnd: 125000, kind: 'pass', badge: '30 ngày', items: [{ id: 'pass', qty: 1 }, { id: 'gem', qty: 150 }] },
];
export const ITEMS = {
  gem: { name: 'Ngọc', icon: '💎' }, vipworker: { name: 'Cô Mai VIP (gắp siêu nhanh)', icon: '⭐' }, goldskin: { name: 'Máy gắp mạ vàng', icon: '🥇' },
  skip: { name: 'Vé bỏ qua quảng cáo', icon: '🎟️' }, boost4h: { name: '×2 thu nhập 4 giờ', icon: '⚡' }, cashmin: { name: 'phút thu nhập, nhận ngay bằng tiền (vốn mở khu)', icon: '💵' },
  pass: { name: 'Tiệm Pass 30 ngày (+50% thu nhập)', icon: '👑' }, remove_ads: { name: 'Bỏ quảng cáo', icon: '🚫' },
};
// Chỉ 3 loại offer lúc ra mắt (A3: 2–3 loại): gói khởi đầu và tăng tốc khi người chơi tự đứng ở ô thiếu tiền, Pass vào ngày 5–7.
// "Mở Khu Sớm" chỉ nằm trong cửa hàng (không bật khi vừa mở khu: lúc đó không còn nhu cầu).
// Pass không bật lúc mở app: game tự hiện tờ Pass (có đường free) rồi người chơi bấm "Xem Pass" mới phát 'pass_week'.
export const OFFERS = [
  { id: 'starter_oc', productId: 'starter', trigger: 'out_of_currency', when: { minSession: 2, minWins: 1, maxShows: 3, cooldownMin: 30 }, ttlHours: 48, oncePerAccount: true },
  { id: 'boost_oc', productId: 'boost4h', trigger: 'out_of_currency', when: { minSession: 2, minWins: 3, maxShows: 5, cooldownMin: 20 } },
  { id: 'pass_week', productId: 'pass', trigger: 'pass_week', when: { minSession: 3, minDay: 5, maxShows: 3, cooldownMin: 1440 } },
];

// ---------- Hàng đợi popup dùng chung (game + FakeShop) ----------
// FakeShop chỉ biết lớp phủ của chính nó. Mọi hộp thoại của game đi qua Shop.showModal, mọi sự kiện có thể bật offer đi qua Shop.event:
// chúng chỉ chạy khi không có popup nào đang mở (của game hay của FakeShop) và xếp hàng lần lượt, popup của game trước.
const OFFER_EVENTS = new Set(['session_start', 'feature_unlock', 'out_of_currency', 'pass_week', 'fail']);
export const Popups = {
  q: [], deferred: [], timer: 0, shown: [],
  fsBusy: () => typeof document !== 'undefined' && !!document.querySelector('.fs-ov:not(.fs-out)'),
  gameBusy: () => typeof document !== 'undefined' && !!document.querySelector('#modal:not(.hide)'),
  busy() { return this.fsBusy() || this.gameBusy(); },
  pending() { return this.q.length + this.deferred.length; },
  pump() {
    clearTimeout(this.timer);
    if (!this.pending()) return;
    if (this.busy()) { this.timer = setTimeout(() => this.pump(), 300); return; }
    if (this.q.length) { const f = this.q.shift(); this.shown.push('game'); f(); }
    else {
      const d = this.deferred.shift();
      if (Date.now() - d.t < 30000) { this.shown.push('shop:' + d.name); Shop._fire(d.name, d.data); }   // sự kiện cũ hơn 30 giây đã hết nhu cầu: bỏ
    }
    if (this.pending()) this.timer = setTimeout(() => this.pump(), 300);
  },
};



export const Shop = {
  fs: null, log: [], grants: [],
  async init({ gems, spendGems, onGrant }) {
    try {
      const mod = await import('../../../js/fake-shop.js');
      this.fs = mod.FakeShop || mod.default;
      this.fs.init({
        gameId: 'tiem-may-gap', lang: 'vi',
        currency: { hard: { id: 'gem', name: 'Ngọc', icon: '💎', get: gems, spend: spendGems } },
        catalog: CATALOG, offers: OFFERS, items: ITEMS,
        adPolicy: { dailyCap: 6, durationSec: 3 },
        onGrant: (p, items, r) => { this.grants.push(p.id); onGrant(p, items, r); },
      });
    } catch (e) { this.fs = null; }   // không có fake-shop.js: no-op
    return !!this.fs;
  },
  event(name, data) {
    this.log.push({ name, data }); if (this.log.length > 200) this.log.shift();
    if (!this.fs) return null;
    if (OFFER_EVENTS.has(name) && (Popups.busy() || Popups.pending())) {   // đang có popup: xếp hàng, không chồng
      if (!Popups.deferred.some(d => d.name === name)) Popups.deferred.push({ name, data, t: Date.now() });
      Popups.pump(); return null;
    }
    return this._fire(name, data);
  },
  _fire(name, data) { try { return this.fs ? this.fs.event(name, data) : null; } catch (e) { console.error(e); return null; } },
  showModal(fn) { Popups.q.push(fn); Popups.pump(); },
  pump() { Popups.pump(); },
  openShop(tab) { if (this.fs) this.fs.openShop(tab || 'featured'); },
  rewardedAd({ reason, onReward }) { if (this.fs) this.fs.rewardedAd({ reason, onReward }); else onReward({ reason, noShop: true }); },
  renderStats(el) { if (this.fs) this.fs.renderStats(el); },
  has: () => !!Shop.fs,
};
