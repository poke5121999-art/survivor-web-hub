// Cầu nối mỏng giữa Hầm Rút Bài và module chung js/fake-shop.js (gói nạp giả, "Mua thử, không trừ tiền").
// Game chỉ gọi Shop.*; nếu ../../../js/fake-shop.js không tải được thì mọi hàm là no-op (game vẫn chạy).
import { buildCatalog, SHOP_ITEMS, SHOP_OFFERS } from './data.js';
import { rollItem } from './meta.js';
import { Rng } from './rng.js';

let FS = null, meta = null, hooks = {}, adHooks = 0;
export const Shop = {
  get enabled() { return !!FS; },
  /** Số phiên theo FakeShop (phiên 1 không bán gì). */
  sessions() { return FS && FS.state ? FS.state().sessions : 0; },
  /** Có cho bày nút xem quảng cáo thưởng không (từ phiên 2 và sau lần thắng đầu, luật A3). */
  adsAllowed() { return !!FS && this.sessions() >= 2 && meta.d.stats.clears >= 1; },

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
        adPolicy: { dailyCap: 5, durationSec: 3 },
        onGrant: (p, items, r) => this.grant(p, items, r),
      });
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
  open(tab) { if (FS) FS.openShop(tab); },
  revive(costHard, onAccept, onDecline) {
    if (!FS) { onDecline && onDecline(); return; }
    FS.offerRevive({ costHard, onAccept, onDecline });
  },
  ad(reason, onReward) { if (!FS) return false; FS.rewardedAd({ reason, onReward }); return true; },
  stats(el) { if (FS) FS.renderStats(el); },
};
