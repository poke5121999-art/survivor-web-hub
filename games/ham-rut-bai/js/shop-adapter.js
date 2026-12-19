// Cầu nối mỏng giữa Hầm Rút Bài và module chung js/fake-shop.js (gói nạp giả, "Mua thử, không trừ tiền").
// Game chỉ gọi Shop.*; nếu ../../../js/fake-shop.js không tải được thì mọi hàm là no-op (game vẫn chạy).
import { buildCatalog, SHOP_ITEMS, SHOP_OFFERS, CHEST_PACK_ODDS, BOSS_DEPTH } from './data.js';
import { rollItem } from './meta.js';
import { Rng } from './rng.js';

let FS = null, meta = null, hooks = {}, freeRevive = false;
// Đối tượng này được FakeShop đọc mỗi lần xét quảng cáo (adsLeft đọc cfg.adPolicy.dailyCap): dailyCap = 0 là cách tắt quảng cáo mà không sửa fake-shop.js.
const adPolicy = { dailyCap: 0, durationSec: 3 };
const CHEST_NAME_TO_ID = Object.fromEntries(Object.entries(SHOP_ITEMS).filter(([id]) => id.startsWith('chest_')).map(([id, v]) => [v.name, id]));
export const Shop = {
  get enabled() { return !!FS; },
  /** Số phiên theo FakeShop (phiên 1 không bán gì). */
  sessions() { return FS && FS.state ? FS.state().sessions : 0; },
  /** Có cho bày nút xem quảng cáo thưởng không (từ phiên 2 và sau lần thắng đầu, luật A3). */
  adsAllowed() { return !!FS && this.sessions() >= 2 && meta.d.stats.clears >= 1; },
  /** Quảng cáo (cả nút hồi sinh bằng QC của FakeShop) chỉ từ phiên 2. */
  refreshAds() { adPolicy.dailyCap = this.adsAllowed() ? 5 : 0; },
  get adCap() { return adPolicy.dailyCap; },

  /** Cửa hàng chỉ mở từ phiên 2 (luật A3: phiên 1 không bán gì, kể cả khi người chơi tự bấm). */
  shopOpen() { return !!FS && this.sessions() >= 2; },

  async init(m, h) {
    meta = m; hooks = h || {};
    try {
      const mod = await import('../../../js/fake-shop.js');
      FS = mod.FakeShop || window.FakeShop;
      const day = Math.floor(Date.now() / 86400000);
      FS.init({
        gameId: 'ham-rut-bai', lang: 'vi',
        currency: { hard: { id: 'gems', name: 'Ngọc', icon: '💎', get: () => meta.d.gems, spend: n => meta.spendGems(n) } },
        catalog: buildCatalog(day), offers: SHOP_OFFERS, items: SHOP_ITEMS,
        adPolicy,
        onGrant: (p, items, r) => this.grant(p, items, r),
      });
      this.refreshAds(); observe(); relabelStats(document.body);
      return true;
    } catch (e) { console.warn('[HRB] fake-shop không tải được, bỏ qua gói nạp giả:', e.message); FS = null; return false; }
  },

  grant(p, items, adReward) {
    const gained = [];
    for (const it of items || []) {
      if (it.id === 'gems') { meta.addGems(it.qty); gained.push({ kind: 'gems', n: it.qty }); }
      else if (it.id === 'gold') { meta.addGold(it.qty); gained.push({ kind: 'gold', n: it.qty }); }
      else if (it.id === 'chest_rare' || it.id === 'chest_epic') {
        for (let i = 0; i < it.qty; i++) { const item = rollItem(new Rng((Date.now() + i * 7919) >>> 0), it.id === 'chest_epic' ? 3 : 2); gained.push({ kind: 'chest', item }); }
      } else if (it.id === 'skin_mage') { meta.unlockHero('Mage'); gained.push({ kind: 'hero', id: 'Mage' }); }
      else if (it.id === 'pass_premium') { meta.d.pass.premium = true; meta.save(); gained.push({ kind: 'pass' }); }
      else if (it.id === 'remove_ads') { meta.d.flags.noAds = true; meta.save(); }
      else if (it.id === 'skip_ticket') { meta.d.flags.skipTickets += it.qty; meta.save(); }
    }
    if (p && p.id === 'ad_reward') return;
    hooks.onGrant && hooks.onGrant(p, gained);
  },

  event(name, data) { return FS ? FS.event(name, data) : null; },
  /**
   * Hết một ván (chết hoặc thắng). 'win' của FakeShop = một ván kết thúc (không còn là mỗi phòng), nên "không offer trước lần thắng đầu"
   * nghĩa là trước ván đầu tiên kết thúc. Mọi offer chỉ bật ở đây, tức trên màn kết quả. Trả về id offer vừa bật hoặc null.
   */
  runEnd({ depth, bossKilled, vault }) {
    if (!FS) return null;
    this.refreshAds();
    FS.event('win', { depth, bossKilled: !!bossKilled, vault: !!vault });
    if (!bossKilled && !vault) FS.event('fail', { depth });
    let o = null;
    if (bossKilled || vault) { meta.d.stats.realWins = (meta.d.stats.realWins || 0) + 1; meta.save(); }
    // Lần thua trùm đầu chỉ có hồi sinh miễn phí (xem freeRevive); gói tiền thật chỉ từ lần thua trùm thứ hai (A3).
    if (!bossKilled && !vault && depth >= BOSS_DEPTH) { meta.d.stats.bossLosses++; meta.save(); if (meta.d.stats.bossLosses >= 2) o = FS.event('boss_loss', { depth }); }
    if (!o && !meta.d.flags.passPromo && meta.d.stats.runs >= 2) {
      o = FS.event('feature_unlock', { feature: 'pass' });
      if (o) { meta.d.flags.passPromo = true; meta.save(); }   // chỉ khoá cờ khi offer thật sự hiện (bản cũ khoá cờ khi bị chặn nên không bao giờ hiện)
    }
    return o ? o.id : null;
  },
  /** Mở cửa hàng; phiên 1 thì không mở. Trả về true nếu đã mở. */
  open(tab) {
    if (!FS) return false;
    if (!this.shopOpen()) { hooks.toast && hooks.toast('Cửa hàng mở từ lần chơi sau'); return false; }
    meta.markDealSeen(); FS.openShop(tab); return true;
  },
  /** Lần thua trùm đầu tiên của tài khoản, chưa hồi sinh lần nào trong ván: cho hồi sinh miễn phí, chưa chào gói tiền thật. */
  freeReviveFor(depth, revivesUsed) { return !!FS && depth >= BOSS_DEPTH && revivesUsed === 0 && (meta.d.stats.bossLosses || 0) < 1; },
  revive(costHard, onAccept, onDecline, free) {
    if (!FS) { onDecline && onDecline(); return; }
    this.refreshAds();
    freeRevive = !!free;
    FS.offerRevive({ costHard: free ? 0 : costHard, onAccept, onDecline });
  },
  ad(reason, onReward) { if (!FS) return false; FS.rewardedAd({ reason, onReward }); return true; },
  stats(el) { if (FS) FS.renderStats(el); },
};

// ---------- bổ sung giao diện lên cửa sổ của FakeShop (không sửa fake-shop.js) ----------
// FakeShop vẽ DOM rồi gắn vào .fs-root. Ta quan sát và (1) in tỉ lệ dưới mọi gói có rương (A6), (2) ẩn thẻ quảng cáo ở phiên 1,
// (3) thêm "Trùm còn X% máu" vào màn hồi sinh (A3: cho xem thứ sắp mất).
let observing = false;
function observe() {
  if (observing || typeof MutationObserver === 'undefined') return; observing = true;
  new MutationObserver(muts => { for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) enhance(n); }).observe(document.body, { childList: true, subtree: true });
}
// ?stats=1: 'win' của FakeShop đếm mọi ván kết thúc (kể cả thua). Gọi đúng tên, và thêm số thắng thật từ MetaSave.
function relabelStats(root) {
  const grid = root.querySelector && root.querySelector('.fs-stats__grid');
  if (!grid || grid.dataset.hrb) return; grid.dataset.hrb = '1';
  for (const c of grid.querySelectorAll('.fs-stat')) { const sp = c.querySelector('span'); if (sp && sp.textContent === 'Thắng') sp.textContent = 'Ván kết thúc'; else if (sp && sp.textContent === 'Thua') sp.textContent = 'Thua (hết máu)'; }
  const c = document.createElement('div'); c.className = 'fs-stat';
  c.innerHTML = '<b>' + ((meta && meta.d.stats.realWins) || 0) + '</b><span>Thắng thật (hạ trùm / mở hầm)</span>'; grid.appendChild(c);
}
function enhance(node) {
  relabelStats(node);
  if (freeRevive) { const b = node.matches('.fs-revive') ? node.querySelector('.fs-btn--confirm') : node.querySelector('.fs-revive .fs-btn--confirm'); if (b) { b.textContent = 'Hồi sinh miễn phí (lần đầu)'; } }
  const cards = node.matches('.fs-card') ? [node] : [...node.querySelectorAll('.fs-card')];
  for (const c of cards) {
    if (c.classList.contains('fs-card--ad') && adPolicy.dailyCap <= 0) { c.remove(); continue; }
    if (c.querySelector('.hrb-odds')) continue;
    const ids = [...c.querySelectorAll('.fs-item')].map(i => CHEST_NAME_TO_ID[i.title]).filter(Boolean);
    if (!ids.length) continue;
    const d = document.createElement('div'); d.className = 'hrb-odds';
    d.textContent = 'Tỉ lệ: ' + [...new Set(ids)].map(id => CHEST_PACK_ODDS[id]).join(' ');
    const price = c.querySelector('.fs-price'); c.insertBefore(d, price || null);
  }
  const rev = node.matches('.fs-revive') ? node : node.querySelector('.fs-revive');
  if (rev && !rev.querySelector('.hrb-revinfo') && hooks.reviveInfo) {
    const t = hooks.reviveInfo(); if (!t) return;
    const d = document.createElement('div'); d.className = 'hrb-revinfo'; d.innerHTML = t;
    const h = rev.querySelector('h2'); h ? h.after(d) : rev.prepend(d);
  }
}
