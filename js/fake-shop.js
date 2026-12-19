/*
 * FakeShop: cửa hàng "nạp giả" dùng chung cho game trong hub. Không thu tiền, không xin thông tin thanh toán.
 * Luật bán lấy từ brain/plans/mobile-iap-portfolio.md A3/A6; chặng web ở brain/plans/web-fake-iap-prototypes.md.
 *
 * Dùng:
 *   <link rel="stylesheet" href="../../css/fake-shop.css">
 *   <script type="module"> import { FakeShop } from '../../js/fake-shop.js'; // hoặc dùng window.FakeShop
 *   FakeShop.init({ gameId, lang:'vi', currency:{hard:{id,name,icon, get(), spend(n)}}, catalog, offers, items, onGrant, adPolicy });
 *   FakeShop.event('win'|'fail'|'out_of_currency'|'feature_unlock'|'shop_open'|'session_start'|..., data)
 *   FakeShop.openShop('featured'|'gems'|'pass'); FakeShop.offerRevive({costHard,onAccept,onDecline});
 *   FakeShop.rewardedAd({reason,onReward}); FakeShop.stats(); FakeShop.renderStats(el)  // ?stats=1
 *
 * Khác bản đặc tả (bổ sung, không đổi tên gì):
 *   - currency.hard.get() -> số dư và currency.hard.spend(n) -> bool: offerRevive cần chúng để biết "đủ tiền" và trừ tiền.
 *   - init({ items: {itemId:{name,icon}} }) để vẽ icon/tên vật phẩm; adPolicy = { dailyCap=5, durationSec=3 }.
 *   - Phần tử có data-fs-hud="<itemId>" là đích bay của icon khi nhận quà (không có thì bay về góc trên phải).
 *   - Vật phẩm id "remove_ads" trong gói đã mua = bỏ quảng cáo: rewardedAd thưởng ngay (vé bỏ qua).
 *   - FakeShop.event trả về offer vừa bật (hoặc null); FakeShop.summary() là số liệu mà renderStats vẽ.
 *   - Game tự phát 'session_start' nếu muốn offer loại đó; 'win' / 'fail' tự cộng bộ đếm thắng / thua.
 *   - decideOffer(state, event, offers) là hàm thuần, export riêng; event.now là mili giây (mặc định Date.now()).
 */

const DAY = 86400000;

/**
 * Hình dạng state (lưu localStorage theo gameId):
 * { sessions, firstTs, lastSeen, playSec, wins, fails,
 *   purchases: {productId: n}, shows: {offerId: {n, last, first}}, ads: {day, n}, skipTickets }
 */
export function newState(now = Date.now()) {
  return { sessions: 0, firstTs: now, lastSeen: 0, playSec: 0, wins: 0, fails: 0, purchases: {}, shows: {}, ads: { day: '', n: 0 }, skipTickets: 0 };
}

export function dayNumber(state, now) {
  return Math.floor((now - state.firstTs) / DAY) + 1;
}

// Luật A3: phiên 1 không bán gì; không offer trước lần thắng đầu; trần lượt hiện + hồi chiêu; offer 1 lần/tài khoản.
// Trả về offer đầu tiên (theo thứ tự khai báo) qua hết mọi cổng, hoặc null. Không có tác dụng phụ.
export function decideOffer(state, event, offers) {
  const now = event.now ?? Date.now();
  if (state.sessions < 2 || state.wins < 1) return null;
  for (const o of offers) {
    if (o.trigger !== event.name) continue;
    const w = o.when || {};
    const sh = state.shows[o.id] || { n: 0, last: 0, first: 0 };
    if (w.minSession && state.sessions < w.minSession) continue;
    if (w.minWins && state.wins < w.minWins) continue;
    if (w.minDay && dayNumber(state, now) < w.minDay) continue;
    if (sh.n >= (w.maxShows ?? 7)) continue;
    if (w.cooldownMin && sh.last && now - sh.last < w.cooldownMin * 60000) continue;
    if (o.oncePerAccount && (state.purchases[o.productId] || 0) > 0) continue;
    if (o.ttlHours && sh.first && now - sh.first > o.ttlHours * 3600000) continue;
    return o;
  }
  return null;
}

const T = {
  buyTest: 'Mua thử — không trừ tiền',
  confirmTitle: 'Xác nhận mua thử',
  confirmNote: 'Đây là bản chơi thử: không có khoản tiền nào bị trừ.',
  confirmBtn: 'Mua thử',
  cancel: 'Để sau',
  close: 'Đóng',
  featured: 'Nổi bật',
  pass: 'Thẻ',
  owned: 'Đã sở hữu',
  free: 'Miễn phí',
  adCard: 'Xem quảng cáo nhận thưởng',
  adLeft: (n) => `Còn ${n} lượt hôm nay`,
  adCapped: 'Hôm nay hết lượt xem quảng cáo. Mai quay lại nhé.',
  adTitle: 'Quảng cáo (giả lập)',
  adWait: (s) => `Nhận thưởng sau ${s}s`,
  adClaim: 'Nhận thưởng',
  adSkipTicket: 'Có vé bỏ qua quảng cáo: nhận thưởng ngay',
  ttl: (h) => `Còn ${h}`,
  reviveTitle: 'Hồi sinh?',
  revivePay: (n, name) => `Hồi sinh với ${n} ${name}`,
  reviveAd: 'Xem quảng cáo để hồi sinh',
  reviveDecline: 'Thôi, chơi lại',
  reviveShort: (n, name) => `Chưa đủ ${name} (cần ${n}). Chọn một gói để tiếp tục:`,
  gained: 'Nhận được',
  testBadge: 'MUA THỬ'
};

const fmtVnd = (v) => v.toLocaleString('vi-VN') + '₫';
const fmtUsd = (v) => '$' + v.toFixed(2);

let cfg = null;
let state = null;
let log = [];
let queue = [];
let flushTimer = 0;
let sinkOff = false;
let tickTimer = 0;
let openCount = 0;
let anon = '';

const K = (suffix) => `fakeshop.${cfg.gameId}.${suffix}`;
const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } }
};

function save() { ls.set(K('state'), state); }
const todayKey = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);

function rec(name, data) {
  const row = { t: Date.now(), name, data: data || {} };
  log.push(row);
  if (log.length > 600) log = log.slice(-500);
  ls.set(K('log'), log);
  queue.push(row);
  if (queue.length >= 12) flush();
  else if (!flushTimer) flushTimer = setTimeout(flush, 15000);
}

// Gửi theo lô, nuốt mọi lỗi: game không được hỏng vì bảng chưa có hay mất mạng. Bảng chưa chạy db/fake-iap.sql => tắt sink.
function flush() {
  clearTimeout(flushTimer);
  flushTimer = 0;
  if (sinkOff || !queue.length || typeof fetch !== 'function') return;
  const c = (typeof window !== 'undefined' && window.SUPABASE_CONFIG) || {};
  if (!c.url || !c.anonKey) return;
  const rows = queue.splice(0, queue.length).map((r) => ({
    game_id: cfg.gameId, anon_id: anon, session_no: state.sessions, name: r.name, data: r.data, client_ts: new Date(r.t).toISOString()
  }));
  try {
    fetch(String(c.url).replace(/\/+$/, '') + '/rest/v1/fake_iap_events', {
      method: 'POST', keepalive: true,
      headers: { 'Content-Type': 'application/json', apikey: c.anonKey, Authorization: 'Bearer ' + c.anonKey, Prefer: 'return=minimal' },
      body: JSON.stringify(rows)
    }).then((res) => { if (res.status === 404 || res.status === 401 || res.status === 403) sinkOff = true; }, () => { /* offline */ });
  } catch (e) { /* ignore */ }
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function btn(cls, text, onClick) {
  const b = el('button', 'fs-btn ' + cls, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

const itemMeta = (id) => {
  const hard = cfg.currency && cfg.currency.hard;
  if (hard && hard.id === id) return { name: hard.name, icon: hard.icon || '💎' };
  return (cfg.items && cfg.items[id]) || (id === 'remove_ads' ? { name: 'Bỏ quảng cáo', icon: '🚫' } : { name: id, icon: '🎁' });
};
const hasRemoveAds = () => Object.keys(state.purchases).some((pid) => {
  const p = cfg.catalog.find((x) => x.id === pid);
  return state.purchases[pid] > 0 && p && p.items.some((i) => i.id === 'remove_ads');
});
const product = (id) => cfg.catalog.find((p) => p.id === id);

/* ---------- lớp phủ ---------- */

let layer = null;
function root() {
  if (!layer || !layer.isConnected) {
    layer = el('div', 'fs-root');
    layer.setAttribute('lang', 'vi');
    document.body.appendChild(layer);
  }
  return layer;
}

// Một lớp phủ mỗi lần; trả về hàm đóng.
function modal(build, { onClose, cls } = {}) {
  closeModal();
  const ov = el('div', 'fs-ov' + (cls ? ' ' + cls : ''));
  const sheet = el('div', 'fs-sheet');
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  ov.appendChild(sheet);
  let closed = false;
  const close = (reason) => {
    if (closed) return;
    closed = true;
    ov.classList.add('fs-out');
    setTimeout(() => ov.remove(), 160);
    if (layer && layer.__close === close) layer.__close = null;
    openCount = Math.max(0, openCount - 1);
    if (onClose) onClose(reason);
  };
  build(sheet, close);
  root().appendChild(ov);
  layer.__close = close;
  openCount++;
  return close;
}
function closeModal() { if (layer && layer.__close) layer.__close('replaced'); }
const busy = () => openCount > 0;

function productCard(p, { onBuy, compact, ttlLeft }) {
  const owned = p.kind === 'once' && state.purchases[p.id] > 0;
  const c = el('div', 'fs-card' + (p.badge || p.valueMultiplier ? ' fs-card--hot' : '') + (compact ? ' fs-card--compact' : ''));
  const badge = p.badge || (p.valueMultiplier ? `x${p.valueMultiplier} giá trị` : '');
  if (badge) c.appendChild(el('span', 'fs-badge', badge));
  c.appendChild(el('div', 'fs-card__title', p.title));
  const items = el('div', 'fs-items');
  p.items.forEach((i) => {
    const m = itemMeta(i.id);
    const it = el('div', 'fs-item');
    it.appendChild(el('span', 'fs-item__ico', m.icon));
    it.appendChild(el('span', 'fs-item__qty', '×' + i.qty.toLocaleString('vi-VN')));
    it.title = m.name;
    items.appendChild(it);
  });
  c.appendChild(items);
  if (ttlLeft) c.appendChild(el('div', 'fs-ttl', T.ttl(ttlLeft)));
  const price = el('div', 'fs-price');
  price.appendChild(el('strong', null, fmtVnd(p.priceVnd)));
  price.appendChild(el('span', null, fmtUsd(p.priceUsd)));
  const b = btn('fs-btn--buy', owned ? T.owned : 'Mua', () => onBuy(p));
  if (owned) b.disabled = true;
  c.appendChild(price);
  c.appendChild(b);
  return c;
}

/* ---------- mua thử + hoạt cảnh ---------- */

function purchase(p, ctx, done) {
  rec('purchase_confirm_shown', { productId: p.id, ...ctx });
  modal((sheet, close) => {
    sheet.classList.add('fs-confirm');
    sheet.appendChild(el('div', 'fs-test-tag', T.buyTest));
    sheet.appendChild(el('h2', 'fs-h', T.confirmTitle));
    sheet.appendChild(productCard(p, { compact: true, onBuy: () => {} })).querySelector('.fs-btn--buy').remove();
    sheet.appendChild(el('p', 'fs-note', T.confirmNote));
    const row = el('div', 'fs-row');
    row.appendChild(btn('fs-btn--ghost', T.cancel, () => { rec('purchase_cancelled', { productId: p.id, ...ctx }); close('cancel'); if (done) done(false); }));
    row.appendChild(btn('fs-btn--buy fs-btn--confirm', `${T.confirmBtn} · ${fmtVnd(p.priceVnd)}`, () => {
      state.purchases[p.id] = (state.purchases[p.id] || 0) + 1;
      save();
      rec('purchase', { productId: p.id, priceUsd: p.priceUsd, priceVnd: p.priceVnd, ...ctx });
      celebrate(p, () => { close('bought'); finishGrant(p); if (done) done(true); });
    }));
    sheet.appendChild(row);
  }, { onClose: (r) => { if (r === 'dismiss' && done) done(false); } });
}

function finishGrant(p) {
  try { cfg.onGrant && cfg.onGrant(p, p.items.map((i) => ({ ...i }))); } catch (e) { console.error('[FakeShop] onGrant', e); }
}

// Dưới 2 giây: nổ hạt, đếm số, icon bay lên HUD. Tự chạy tiếp dù tab ẩn (setTimeout, không dựa vào rAF).
function celebrate(p, done) {
  const ov = el('div', 'fs-cele');
  const burst = el('div', 'fs-burst');
  const COLORS = ['#ffd24a', '#ff6bb5', '#6be3ff', '#9dff6b', '#ffffff'];
  for (let i = 0; i < 28; i++) {
    const s = el('i', 'fs-spark');
    const a = (i / 28) * Math.PI * 2 + Math.random() * 0.3;
    const d = 90 + Math.random() * 120;
    s.style.setProperty('--dx', Math.cos(a) * d + 'px');
    s.style.setProperty('--dy', Math.sin(a) * d + 'px');
    s.style.background = COLORS[i % COLORS.length];
    burst.appendChild(s);
  }
  ov.appendChild(burst);
  ov.appendChild(el('div', 'fs-cele__title', T.gained));
  const list = el('div', 'fs-cele__items');
  const counters = [];
  p.items.forEach((i) => {
    const m = itemMeta(i.id);
    const row = el('div', 'fs-cele__item');
    const ico = el('span', 'fs-cele__ico', m.icon);
    const num = el('span', 'fs-cele__num', '0');
    row.appendChild(ico);
    row.appendChild(num);
    list.appendChild(row);
    counters.push({ ico, num, qty: i.qty, id: i.id });
  });
  ov.appendChild(list);
  root().appendChild(ov);

  const t0 = performance.now();
  const COUNT_MS = 800;
  const iv = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / COUNT_MS);
    const e = 1 - Math.pow(1 - k, 3);
    counters.forEach((c) => { c.num.textContent = '+' + Math.round(c.qty * e).toLocaleString('vi-VN'); });
    if (k >= 1) clearInterval(iv);
  }, 33);

  setTimeout(() => {
    counters.forEach((c, idx) => {
      const target = document.querySelector(`[data-fs-hud="${c.id}"]`);
      const from = c.ico.getBoundingClientRect();
      const to = target ? target.getBoundingClientRect() : { left: innerWidth - 48, top: 24, width: 0, height: 0 };
      const fly = el('span', 'fs-fly', c.ico.textContent);
      fly.style.left = from.left + 'px';
      fly.style.top = from.top + 'px';
      ov.appendChild(fly);
      if (fly.animate) {
        fly.animate([
          { transform: 'translate(0,0) scale(1)', opacity: 1 },
          { transform: `translate(${to.left + to.width / 2 - from.left}px, ${to.top + to.height / 2 - from.top}px) scale(.45)`, opacity: .9 }
        ], { duration: 520, delay: idx * 60, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' });
      }
      c.ico.style.visibility = 'hidden';
      if (target && target.animate) target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 300, delay: 520 + idx * 60 });
    });
  }, 950);
  setTimeout(() => { clearInterval(iv); ov.remove(); done(); }, 1650);
}

/* ---------- offer popup, shop, revive, quảng cáo ---------- */

function showOffer(o) {
  const p = product(o.productId);
  if (!p) return null;
  const sh = state.shows[o.id] || { n: 0, last: 0, first: 0 };
  const now = Date.now();
  state.shows[o.id] = { n: sh.n + 1, last: now, first: sh.first || now };
  save();
  rec('offer_shown', { offerId: o.id, productId: p.id, trigger: o.trigger });
  let left = '';
  if (o.ttlHours) {
    const ms = Math.max(0, state.shows[o.id].first + o.ttlHours * 3600000 - now);
    left = ms >= 3600000 ? Math.floor(ms / 3600000) + ' giờ' : Math.ceil(ms / 60000) + ' phút';
  }
  modal((sheet, close) => {
    sheet.classList.add('fs-offer');
    const x = btn('fs-x', '✕', () => { rec('offer_closed', { offerId: o.id }); close('dismiss'); });
    x.setAttribute('aria-label', T.close);
    sheet.appendChild(x);
    const card = productCard(p, {
      ttlLeft: left,
      onBuy: () => {
        rec('offer_clicked', { offerId: o.id, productId: p.id });
        purchase(p, { offerId: o.id, source: 'offer' });
      }
    });
    sheet.appendChild(card);
    sheet.appendChild(el('p', 'fs-note fs-note--small', T.buyTest));
  });
  return o;
}

let shopOpen = false;
function openShop(tab) {
  const tabs = [['featured', T.featured], ['gems', cfg.currency.hard.name], ['pass', T.pass]];
  let cur = tabs.some((t) => t[0] === tab) ? tab : 'featured';
  rec('shop_open', { tab: cur });
  modal((sheet, close) => {
    sheet.classList.add('fs-shop');
    const head = el('div', 'fs-shop__head');
    head.appendChild(el('h2', 'fs-h', 'Cửa hàng'));
    const x = btn('fs-x fs-x--inline', '✕', () => close('dismiss'));
    x.setAttribute('aria-label', T.close);
    head.appendChild(x);
    sheet.appendChild(head);
    const bar = el('div', 'fs-tabs');
    bar.setAttribute('role', 'tablist');
    const body = el('div', 'fs-grid');
    const draw = () => {
      body.textContent = '';
      [...bar.children].forEach((b, i) => { b.setAttribute('aria-selected', String(tabs[i][0] === cur)); });
      const list = cfg.catalog.filter((p) => cur === 'featured' ? (p.badge || p.valueMultiplier || p.kind === 'once') : cur === 'gems' ? p.kind === 'consumable' : (p.kind === 'pass' || p.kind === 'sub'));
      if (cur === 'featured') body.appendChild(adCard());
      list.forEach((p) => body.appendChild(productCard(p, {
        onBuy: () => purchase(p, { source: 'shop', tab: cur }, (ok) => { if (ok && shopOpen) openShop(cur); })
      })));
      if (!list.length && cur !== 'featured') body.appendChild(el('p', 'fs-note', 'Chưa có gói nào ở mục này.'));
    };
    tabs.forEach(([id, label]) => {
      const b = btn('fs-tab', label, () => { cur = id; rec('shop_tab', { tab: id }); draw(); });
      b.setAttribute('role', 'tab');
      bar.appendChild(b);
    });
    sheet.appendChild(bar);
    sheet.appendChild(body);
    sheet.appendChild(el('p', 'fs-note fs-note--small', T.buyTest + ' · không thu tiền thật'));
    draw();
  }, { cls: 'fs-ov--shop', onClose: () => { shopOpen = false; } });
  shopOpen = true;
}

function adCard() {
  const left = adsLeft();
  const c = el('div', 'fs-card fs-card--ad');
  c.appendChild(el('div', 'fs-card__title', T.adCard));
  c.appendChild(el('div', 'fs-items', '📺'));
  c.appendChild(el('div', 'fs-ttl', left > 0 ? T.adLeft(left) : T.adCapped));
  const b = btn('fs-btn--buy', T.free, () => rewardedAd({ reason: 'shop', onReward: (r) => { try { cfg.onGrant && cfg.onGrant({ id: 'ad_reward', title: 'Quảng cáo', kind: 'consumable', priceUsd: 0, priceVnd: 0, items: [] }, [], r); } catch (e) { /* ignore */ } } }));
  if (left <= 0) b.disabled = true;
  c.appendChild(b);
  return c;
}

function adsLeft() {
  const cap = (cfg.adPolicy && cfg.adPolicy.dailyCap) ?? 5;
  const today = todayKey();
  if (state.ads.day !== today) { state.ads = { day: today, n: 0 }; save(); }
  return Math.max(0, cap - state.ads.n);
}

function rewardedAd({ reason, onReward } = {}) {
  const reward = (extra) => { try { onReward && onReward({ reason, ...extra }); } catch (e) { console.error('[FakeShop] onReward', e); } };
  if (hasRemoveAds()) {
    state.skipTickets++;
    save();
    rec('ad_skip_ticket', { reason });
    toast(T.adSkipTicket);
    reward({ skipTicket: true });
    return true;
  }
  if (adsLeft() <= 0) {
    rec('ad_capped', { reason });
    toast(T.adCapped);
    return false;
  }
  state.ads.n++;
  save();
  const dur = (cfg.adPolicy && cfg.adPolicy.durationSec) ?? 3;
  rec('ad_started', { reason });
  modal((sheet, close) => {
    sheet.classList.add('fs-ad');
    sheet.appendChild(el('div', 'fs-test-tag', T.adTitle));
    sheet.appendChild(el('div', 'fs-ad__screen', '📺'));
    const bar = el('div', 'fs-ad__bar');
    const fill = el('i');
    bar.appendChild(fill);
    sheet.appendChild(bar);
    const go = btn('fs-btn--buy', T.adWait(dur), () => { rec('ad_watched', { reason }); close('done'); reward({}); });
    go.disabled = true;
    sheet.appendChild(go);
    const x = btn('fs-x', '✕', () => { rec('ad_abandoned', { reason }); close('dismiss'); });
    x.hidden = true;
    sheet.appendChild(x);
    fill.style.transition = `width ${dur}s linear`;
    requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.width = '100%'; }));
    let s = dur;
    const iv = setInterval(() => {
      s--;
      if (s > 0) go.textContent = T.adWait(s);
      else { clearInterval(iv); go.textContent = T.adClaim; go.disabled = false; }
    }, 1000);
    setTimeout(() => { x.hidden = false; }, Math.min(dur, 1) * 1000);
  }, { cls: 'fs-ov--ad' });
  return true;
}

function toast(text) {
  const t = el('div', 'fs-toast', text);
  root().appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function offerRevive({ costHard, onAccept, onDecline } = {}) {
  const hard = cfg.currency.hard;
  const have = () => (hard.get ? hard.get() : 0);
  const accept = () => {
    if (hard.spend && !hard.spend(costHard)) return false;
    rec('revive_paid', { costHard });
    onAccept && onAccept();
    return true;
  };
  const decline = () => { rec('revive_declined', { costHard }); onDecline && onDecline(); };
  rec('revive_offered', { costHard, have: have() });
  if (have() >= costHard) {
    modal((sheet, close) => {
      sheet.classList.add('fs-revive');
      sheet.appendChild(el('h2', 'fs-h', T.reviveTitle));
      sheet.appendChild(el('div', 'fs-revive__ico', '💖'));
      sheet.appendChild(btn('fs-btn--buy fs-btn--confirm', `${T.revivePay(costHard, hard.name)} ${hard.icon || ''}`, () => { close('paid'); accept(); }));
      reviveExtras(sheet, close, onAccept, decline);
    }, { onClose: (r) => { if (r === 'dismiss') decline(); } });
    return;
  }
  rec('out_of_currency', { costHard, have: have(), via: 'revive' });
  const need = costHard - have();
  const pack = cfg.catalog.filter((p) => p.kind === 'consumable' && p.items.some((i) => i.id === hard.id && i.qty >= need))
    .sort((a, b) => a.priceUsd - b.priceUsd)[0] || cfg.catalog.filter((p) => p.items.some((i) => i.id === hard.id)).sort((a, b) => b.priceUsd - a.priceUsd)[0];
  modal((sheet, close) => {
    sheet.classList.add('fs-revive');
    sheet.appendChild(el('h2', 'fs-h', T.reviveTitle));
    sheet.appendChild(el('p', 'fs-note', T.reviveShort(costHard, hard.name)));
    if (pack) {
      sheet.appendChild(productCard(pack, {
        onBuy: () => {
          rec('offer_clicked', { offerId: 'revive_pack', productId: pack.id });
          purchase(pack, { offerId: 'revive_pack', source: 'revive' }, (ok) => {
            if (ok && have() >= costHard) accept();
            else if (!ok) decline();
          });
        }
      }));
      rec('offer_shown', { offerId: 'revive_pack', productId: pack.id, trigger: 'revive' });
    }
    reviveExtras(sheet, close, onAccept, decline);
  }, { onClose: (r) => { if (r === 'dismiss') decline(); } });
}

function reviveExtras(sheet, close, onAccept, decline) {
  if (adsLeft() > 0 || hasRemoveAds()) {
    sheet.appendChild(btn('fs-btn--ghost', T.reviveAd, () => {
      close('ad');
      rewardedAd({ reason: 'revive', onReward: () => { rec('revive_ad', {}); onAccept && onAccept(); } });
    }));
  }
  sheet.appendChild(btn('fs-btn--link', T.reviveDecline, () => { close('declined'); decline(); }));
}

/* ---------- API ---------- */

function init(opts) {
  cfg = { lang: 'vi', offers: [], catalog: [], ...opts };
  const now = Date.now();
  state = { ...newState(now), ...(ls.get(K('state')) || {}) };
  log = ls.get(K('log')) || [];
  anon = ls.get('fakeshop.anon') || (Math.random().toString(36).slice(2) + Date.now().toString(36));
  ls.set('fakeshop.anon', anon);
  if (now - state.lastSeen > 30 * 60000) state.sessions++;
  state.lastSeen = now;
  save();
  rec('session', { n: state.sessions, day: dayNumber(state, now) });
  clearInterval(tickTimer);
  tickTimer = setInterval(() => {
    if (document.hidden) return;
    state.playSec += 5;
    state.lastSeen = Date.now();
    save();
  }, 5000);
  addEventListener('pagehide', flush);
  addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  if (new URLSearchParams(location.search).get('stats') === '1') {
    const holder = el('div', 'fs-statspage');
    document.body.appendChild(holder);
    renderStats(holder);
  }
  return api;
}

function event(name, data) {
  if (!state) return null;
  const now = Date.now();
  if (name === 'win') state.wins++;
  if (name === 'fail') state.fails++;
  save();
  rec(name, data);
  if (busy()) return null;
  const o = decideOffer(state, { name, now }, cfg.offers);
  return o ? showOffer(o) : null;
}

function summary() {
  const offers = {};
  const get = (id) => offers[id] || (offers[id] = { shown: 0, clicked: 0, bought: 0 });
  const ads = { started: 0, watched: 0, capped: 0, skipTickets: 0 };
  let revenue = 0;
  log.forEach((r) => {
    const d = r.data || {};
    if (r.name === 'offer_shown') get(d.offerId).shown++;
    else if (r.name === 'offer_clicked') get(d.offerId).clicked++;
    else if (r.name === 'purchase') { revenue += d.priceUsd || 0; if (d.offerId) get(d.offerId).bought++; }
    else if (r.name === 'ad_started') ads.started++;
    else if (r.name === 'ad_watched') ads.watched++;
    else if (r.name === 'ad_capped') ads.capped++;
    else if (r.name === 'ad_skip_ticket') ads.skipTickets++;
  });
  return {
    sessions: state.sessions, days: dayNumber(state, Date.now()), playSec: state.playSec, wins: state.wins, fails: state.fails,
    offers, ads, purchases: { ...state.purchases }, fakeRevenueUsd: Math.round(revenue * 100) / 100
  };
}

function renderStats(target) {
  const s = summary();
  target.textContent = '';
  target.classList.add('fs-stats');
  target.appendChild(el('h2', 'fs-h', `Số liệu mua thử · ${cfg.gameId}`));
  const grid = el('div', 'fs-stats__grid');
  const cell = (k, v) => { const c = el('div', 'fs-stat'); c.appendChild(el('b', null, String(v))); c.appendChild(el('span', null, k)); grid.appendChild(c); };
  cell('Số phiên', s.sessions);
  cell('Số ngày', s.days);
  cell('Thời gian chơi', Math.floor(s.playSec / 60) + ' phút ' + (s.playSec % 60) + ' giây');
  cell('Thắng', s.wins);
  cell('Thua', s.fails);
  cell('Doanh thu giả', fmtUsd(s.fakeRevenueUsd));
  cell('Quảng cáo đã xem', s.ads.watched);
  cell('Bị chặn trần ngày', s.ads.capped);
  target.appendChild(grid);
  target.appendChild(el('h3', 'fs-h3', 'Offer: hiện → bấm → mua'));
  const tbl = el('table', 'fs-table');
  const hr = el('tr');
  ['Offer', 'Hiện', 'Bấm', 'Mua'].forEach((h) => hr.appendChild(el('th', null, h)));
  tbl.appendChild(hr);
  const ids = Object.keys(s.offers);
  ids.forEach((id) => {
    const o = s.offers[id];
    const r = el('tr');
    [id, o.shown, o.clicked, o.bought].forEach((v) => r.appendChild(el('td', null, String(v))));
    tbl.appendChild(r);
  });
  if (!ids.length) { const r = el('tr'); const td = el('td', null, 'Chưa offer nào hiện.'); td.colSpan = 4; r.appendChild(td); tbl.appendChild(r); }
  target.appendChild(tbl);
  target.appendChild(el('h3', 'fs-h3', 'Sự kiện gần nhất'));
  const ul = el('ul', 'fs-log');
  log.slice(-30).reverse().forEach((r) => ul.appendChild(el('li', null, `${new Date(r.t).toLocaleTimeString('vi-VN')} · ${r.name}${r.data && Object.keys(r.data).length ? ' ' + JSON.stringify(r.data) : ''}`)));
  target.appendChild(ul);
}

function reset() {
  if (!cfg) return;
  try { localStorage.removeItem(K('state')); localStorage.removeItem(K('log')); } catch (e) { /* ignore */ }
  state = newState(); log = []; queue = [];
  save();
}

const api = {
  init, event, openShop, offerRevive, rewardedAd, renderStats, summary, reset,
  stats: () => log.slice(),
  decideOffer,
  state: () => state
};

export const FakeShop = api;
if (typeof window !== 'undefined') window.FakeShop = api;
export default api;
