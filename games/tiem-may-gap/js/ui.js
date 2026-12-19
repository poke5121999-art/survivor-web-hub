// Giao diện DOM: HUD, tờ nâng cấp, nhân viên, bong bóng cảm xúc, chữ nổi, thẻ giá trên ô mở khoá. Toàn tiếng Việt.
import { UPGRADES, MACHINES, WORKER_ROLES, DECOS, AREAS, PADS, WAREHOUSE, WORKER_MAX, TIERS, PRIZES, ALBUM_SETS, ECON } from './data.js';
import { sfx } from './fx.js';

const $ = id => document.getElementById(id);
export const fmt = n => {
  n = Math.floor(n + 1e-6);
  if (n < 1000) return String(n);
  if (n < 1e6) return (n / 1000).toFixed(n < 10000 ? 2 : n < 100000 ? 1 : 0).replace(/\.?0+$/, '').replace('.', ',') + 'K';
  return (n / 1e6).toFixed(n < 1e7 ? 2 : 1).replace(/\.?0+$/, '').replace('.', ',') + 'M';
};
const fmtTime = s => { s = Math.max(0, Math.ceil(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? `${h}g ${String(m).padStart(2, '0')}p` : `${m}:${String(s % 60).padStart(2, '0')}`; };
export const padName = p => p.kind === 'machine' ? MACHINES[p.type].name : p.kind === 'worker' ? 'Thuê ' + WORKER_ROLES[p.role].name : p.kind === 'deco' ? DECOS[p.deco].name : p.kind === 'snack' ? 'Quầy Snack' : 'Mở ' + AREAS[p.to - 1].name;
export const padIcon = p => p.kind === 'machine' ? '🕹️' : p.kind === 'worker' ? WORKER_ROLES[p.role].icon : p.kind === 'deco' ? '🌿' : p.kind === 'snack' ? '🍩' : '🚪';

export class UI {
  constructor(game) {
    this.g = game; this.bubbles = new Map(); this.tags = []; this.floaters = []; this.tab = 'up'; this.sheetOpen = false;
    this.el = { overlay: $('overlay'), hud: $('hud'), cash: $('cash'), gems: $('gems'), obj: $('obj'), carry: $('carry'), carryN: $('carryN'), sheet: $('sheet'), body: $('sheetBody'), claw: $('claw'), rate: $('ratePill'), area: $('areaPill'), boost: $('boostPill'), boostT: $('boostT'), crateTxt: $('crateTxt'), upDot: $('upDot') };
    this.arrow = document.createElement('div'); this.arrow.className = 'arrow hide'; this.arrow.textContent = '▼'; this.el.overlay.appendChild(this.arrow);
    for (let i = 0; i < 5; i++) { const t = document.createElement('div'); t.className = 'padtag hide' + (i === 4 ? ' locked' : ''); this.el.overlay.appendChild(t); this.tags.push(t); }
    this.shownCash = 0; this.lastCash = -1; this.sheetT = 0; this.lastObj = '';
    document.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { sfx.play('pop'); this.openSheet(b.dataset.open); }));
    document.querySelectorAll('#sheet .tabs button').forEach(b => b.addEventListener('click', () => { sfx.play('pop'); this.tab = b.dataset.tab; this.renderSheet(); }));
    $('sheetClose').addEventListener('click', () => this.closeSheet());
  }
  show() { this.el.hud.classList.remove('hide'); }
  toast(msg, ms = 1800) { const box = $('toast'); while (box.children.length >= 2) box.firstChild.remove(); const t = document.createElement('div'); t.className = 'tst'; t.textContent = msg; $('toast').appendChild(t); setTimeout(() => t.remove(), ms); }
  banner(html, ms = 2600) { const b = $('banner'); b.innerHTML = html; b.classList.remove('hide'); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; clearTimeout(this.bt); this.bt = setTimeout(() => b.classList.add('hide'), ms); }

  // ---------- Chữ nổi / bay về HUD ----------
  float(x, y, z, text, cls = '') {
    const p = this.g.world.project(x, y, z); if (!p.vis) return;
    const d = document.createElement('div'); d.className = 'float ' + cls; d.textContent = text; d.style.left = p.x + 'px'; d.style.top = p.y + 'px';
    this.el.overlay.appendChild(d); setTimeout(() => d.remove(), 1100);
  }
  flyToHud(x, y, z, text, target = 'cash') {
    const p = this.g.world.project(x, y, z); const to = $(target === 'gems' ? 'gemChip' : 'cashChip').getBoundingClientRect();
    const d = document.createElement('div'); d.className = 'flycoin'; d.textContent = text; d.style.left = p.x + 'px'; d.style.top = p.y + 'px';
    this.el.overlay.appendChild(d);
    const a = d.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(${to.left + to.width / 2 - p.x - 0}px,${to.top + to.height / 2 - p.y}px) scale(.5)`, opacity: 0.9, offset: 0.85 }, { opacity: 0 }], { duration: 750, easing: 'cubic-bezier(.4,0,.6,1)' });
    a.onfinish = () => { d.remove(); this.pulse($('cashChip')); };
  }
  bigWin(prize, tier) { const d = document.createElement('div'); d.id = 'bigwin'; d.className = 't' + tier; d.innerHTML = `<small>${tier >= 3 ? '★ HUYỀN THOẠI ★' : '✦ CỰC HIẾM ✦'}</small><b>${PRIZES[prize].name}</b>`; document.body.querySelectorAll('#bigwin').forEach(x => x.remove()); document.body.appendChild(d); setTimeout(() => d.remove(), 1700); }
  pulse(el) { el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); }

  // ---------- Cập nhật mỗi khung ----------
  frame(dt) {
    const g = this.g, sim = g.sim, S = sim.S, W = g.world;
    this.shownCash += (S.cash - this.shownCash) * Math.min(1, dt * 10);
    if (Math.abs(S.cash - this.shownCash) < 0.6) this.shownCash = S.cash;
    const cs = fmt(this.shownCash); if (this.el.cash.textContent !== cs) this.el.cash.textContent = cs;
    $('gems').textContent = fmt(S.gems);
    this.el.area.textContent = AREAS[S.area - 1].name;
    this.el.rate.textContent = '≈ $' + fmt(sim.incomePerMin()) + '/phút';
    const cap = sim.bagCap(); this.el.carryN.textContent = `${S.p.carry.length}/${cap}`; this.el.carry.classList.toggle('full', S.p.carry.length >= cap);
    this.el.carry.classList.toggle('hide', !S.p.carry.length && sim.claw.phase === 'off');
    // mục tiêu
    const o = sim.objective(); const clawOn = sim.claw.phase !== 'off';
    const stuck = S.p.carry.length >= cap && clawOn;
    let txt = stuck ? 'Túi đầy! Ra ngoài giao quà vào máy' : o.text;
    const np = sim.visiblePads().sort((a, b) => a.cost - b.cost)[0];
    if (np && o.k !== 'pad' && !stuck) txt += ` · ô kế ${fmt(S.cash + (S.padPaid[np.id] || 0))}/${fmt(np.cost)}`;
    if (this.el.obj.textContent !== txt) this.el.obj.textContent = txt;
    document.body.classList.toggle('clawmode', clawOn);
    this.el.obj.classList.toggle('hide', clawOn);
    // mũi tên dẫn đường
    if (!clawOn && !this.sheetOpen) {
      const p = W.project(o.x, 1.5 + Math.sin(performance.now() / 220) * 0.08, o.z);
      const near = Math.hypot(S.p.x - o.x, S.p.z - o.z) < 0.9;
      if (near) this.arrow.classList.add('hide'); else {
        this.arrow.classList.remove('hide');
        const x = Math.max(24, Math.min(innerWidth - 24, p.x)), y = Math.max(120, Math.min(innerHeight - 150, p.y));
        const off = !p.vis || x !== p.x || y !== p.y;
        this.arrow.style.left = x + 'px'; this.arrow.style.top = y + 'px';
        this.arrow.style.transform = off ? `translate(-50%,-50%) rotate(${Math.atan2(p.y - innerHeight / 2, p.x - innerWidth / 2) * 180 / Math.PI - 90}deg)` : 'translate(-50%,-100%)';
      }
    } else this.arrow.classList.add('hide');
    // thẻ giá trên ô
    const vis = sim.visiblePads();
    const lockedP = sim.lockedPads()[0];
    this.tags.forEach((t, i) => {
      if (clawOn) { t.classList.add('hide'); return; }          // chế độ gắp: ẩn thẻ giá để khỏi đè lên hố
      if (i === 4) {
        if (!lockedP) { t.classList.add('hide'); return; }
        const q = sim.padPos(lockedP), pr = W.project(q.x, 0.95, q.z);
        if (!pr.vis) { t.classList.add('hide'); return; }
        t.classList.remove('hide'); t.style.left = Math.max(120, Math.min(innerWidth - 120, pr.x)) + 'px'; t.style.top = Math.max(185, pr.y) + 'px';
        const html = `<i>🔒</i><span>${padName(lockedP)}</span><b>Ngày ${lockedP.minDay}</b>`; if (t._h !== html) { t.innerHTML = html; t._h = html; } return;
      }
      const p = vis[i]; if (!p) { t.classList.add('hide'); return; }
      const q = sim.padPos(p), pr = W.project(q.x, 0.95, q.z);
      if (!pr.vis) { t.classList.add('hide'); return; }
      const paid = S.padPaid[p.id] || 0, afford = S.cash + paid >= p.cost;
      t.classList.remove('hide'); t.style.left = Math.max(120, Math.min(innerWidth - 120, pr.x)) + 'px'; t.style.top = Math.max(185, pr.y) + 'px'; t.classList.toggle('afford', afford);
      const html = `<i>${padIcon(p)}</i><span>${padName(p)}</span><b>$${fmt(p.cost - paid)}</b>`;
      if (t._h !== html) { t.innerHTML = html; t._h = html; }
    });
    // bong bóng khách
    const alive = new Set();
    for (const c of sim.customers) {
      if (!c.bubble) continue;
      alive.add(c.id); let d = this.bubbles.get(c.id);
      if (!d) { d = document.createElement('div'); d.className = 'bubble'; d.textContent = c.bubble.e; this.el.overlay.appendChild(d); this.bubbles.set(c.id, d); }
      if (d.textContent !== c.bubble.e) d.textContent = c.bubble.e;
      const p = W.project(c.x, 1.55, c.z); d.style.left = p.x + 'px'; d.style.top = p.y + 'px'; d.style.opacity = Math.min(1, c.bubble.t * 3);
    }
    for (const [id, d] of this.bubbles) if (!alive.has(id)) { d.remove(); this.bubbles.delete(id); }
    // thanh tăng tốc / rương ngày
    const bl = S.boostLeft; this.el.boost.classList.toggle('hide', bl <= 0); if (bl > 0) this.el.boostT.textContent = fmtTime(bl);
    this.el.crateTxt.textContent = sim.crateReady() ? 'Nhận rương!' : 'Mai có rương';
    $('crateBtn').classList.toggle('ready', sim.crateReady());
    this.el.claw.classList.toggle('hide', !clawOn && !g.clawUi);
    if (clawOn) { const ph = sim.claw.phase; $('clawHint').textContent = ph === 'sweepX' ? 'Chạm để dừng móc theo chiều ngang' : ph === 'sweepZ' ? 'Chạm lần nữa để dừng móc theo chiều sâu' : ph === 'result' ? (sim.claw.miss ? 'Trượt rồi! Thử lại' : 'Trúng! Quà vào túi') : '…'; }
    // chấm đỏ nâng cấp
    const can = Object.keys(UPGRADES).some(k => { const c = sim.upgradeCost(k); return c != null && S.cash >= c; });
    this.el.upDot.classList.toggle('hide', !can);
    this.sheetT -= dt; if (this.sheetOpen && this.sheetT <= 0) { this.sheetT = 0.35; this.renderSheet(true); }
  }

  // ---------- Tờ nâng cấp / nhân viên / ngọc ----------
  openSheet(tab) { this.tab = tab || this.tab; this.sheetOpen = true; this.el.sheet.classList.remove('hide'); this.renderSheet(); }
  closeSheet() { this.sheetOpen = false; this.el.sheet.classList.add('hide'); }
  renderSheet(soft) {
    const sim = this.g.sim, S = sim.S;
    document.querySelectorAll('#sheet .tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === this.tab));
    const sig = JSON.stringify([this.tab, S.up, S.workers.map(w => w.lvl), Math.floor(S.cash / 5), S.gems, S.album, S.albumClaimed, S.branches, S.padsDone.r8]);
    if (soft && sig === this._sig) return; this._sig = sig;
    const body = this.el.body; const keep = body.scrollTop; body.innerHTML = '';
    const row = (icon, name, desc, val, costTxt, can, onBuy, pips) => {
      const r = document.createElement('div'); r.className = 'row';
      r.innerHTML = `<div class="ic">${icon}</div><div class="tx"><b>${name}</b><small>${desc}</small><small class="val">${val}</small>${pips != null ? `<div class="pips">${pips}</div>` : ''}</div>`;
      const b = document.createElement('button'); b.className = 'buy' + (can ? '' : ' no'); b.innerHTML = costTxt; b.disabled = !can && costTxt === 'TỐI ĐA';
      b.addEventListener('click', () => { if (onBuy()) { sfx.play('pop'); this.pulse(b); this._sig = ''; this.renderSheet(); } else sfx.play('drop'); });
      r.appendChild(b); body.appendChild(r);
    };
    if (this.tab === 'up') {
      for (const [k, U] of Object.entries(UPGRADES)) {
        const lv = S.up[k], c = sim.upgradeCost(k), max = c == null;
        const pips = U.vals.map((_, i) => `<i class="${i <= lv ? 'on' : ''}"></i>`).join('');
        row(U.icon, U.name, U.desc, max ? U.fmt(U.vals[lv]) : `${U.fmt(U.vals[lv])} → ${U.fmt(U.vals[lv + 1])}`, max ? 'TỐI ĐA' : `$${fmt(c)}`, !max && S.cash >= c, () => sim.buyUpgrade(k), pips);
      }
    } else if (this.tab === 'staff') {
      if (!S.workers.length) body.innerHTML = '<p class="empty">Chưa có nhân viên. Đứng lên ô <b>Thuê Thợ Gắp</b>, <b>Giao Hàng</b>, <b>Thu Ngân</b> trong tiệm để thuê. Thợ Gắp tự gắp quà thường, Giao Hàng mang quà vào máy, Thu Ngân tự nhặt tiền.</p>';
      for (const w of S.workers) {
        const R = WORKER_ROLES[w.role], c = sim.workerCost(w), max = c == null || w.lvl >= WORKER_MAX;
        const pips = Array.from({ length: WORKER_MAX }, (_, i) => `<i class="${i < w.lvl ? 'on' : ''}"></i>`).join('');
        row(R.icon, `${R.name} · cấp ${w.lvl}`, R.desc, `Tốc độ ×${(1 + 0.3 * (w.lvl - 1)).toFixed(1)}${max ? '' : ' → ×' + (1 + 0.3 * w.lvl).toFixed(1)}`, max ? 'TỐI ĐA' : `$${fmt(c)}`, !max && S.cash >= c, () => sim.upgradeWorker(w), pips);
      }
    } else if (this.tab === 'album') {
      this.renderAlbum(body);
    } else {
      const r1 = () => { const m = sim; return m.restockAll(); };
      row('📦', 'Hồi hàng tức thì', 'Lấp đầy mọi máy bằng quà ngẫu nhiên', `Máy đang có ${sim.totalStock()} quà`, '💎 8', S.gems >= 8, r1);
      row('💵', 'Gói vốn 15 phút', 'Nhận ngay thu nhập của 15 phút', `≈ $${fmt(sim.incomePerMin() * 15)}`, '💎 20', S.gems >= 20, () => sim.gemCash());
      const note = document.createElement('p'); note.className = 'empty'; note.innerHTML = 'Ngọc nhận từ <b>Cửa hàng</b> (mua thử, không trừ tiền thật).'; body.appendChild(note);
      if (!document.body.classList.contains('s1')) {   // phiên 1: không bán gì (A3)
        const sb = document.createElement('button'); sb.className = 'buy big'; sb.textContent = '🛍️ Mở cửa hàng'; sb.onclick = () => this.g.openShop(); body.appendChild(sb);
      }
    }
    body.scrollTop = keep;
  }

  // ---------- Hộp thoại ----------
  // Hộp thoại của game đi qua hàng đợi popup chung với FakeShop (không chồng nhau). now=true: do người chơi chủ động bấm, mở ngay.
  modal(html, buttons, now) { const sh = this.g.shop; if (now || !sh) this._modal(html, buttons); else sh.showModal(() => this._modal(html, buttons)); }
  _modal(html, buttons) {
    const m = $('modal'); m.classList.remove('hide');
    m.innerHTML = `<div class="card">${html}<div class="btns"></div></div>`;
    const bs = m.querySelector('.btns');
    for (const b of buttons) { const e = document.createElement('button'); e.className = 'buy big ' + (b.cls || ''); e.innerHTML = b.text; e.onclick = () => { sfx.play('pop'); m.classList.add('hide'); b.fn && b.fn(); if (this.g.shop) setTimeout(() => this.g.shop.pump(), 50); }; bs.appendChild(e); }
  }

  // ---------- Album thú bông + chi nhánh ----------
  renderAlbum(body) {
    const sim = this.g.sim, S = sim.S;
    const have = ALBUM_SETS.reduce((a, st) => a + st.ids.filter(id => S.album[id] > 0).length, 0), tot = ALBUM_SETS.reduce((a, st) => a + st.ids.length, 0);
    const head = document.createElement('p'); head.className = 'empty';
    head.innerHTML = `Gắp được món nào là món đó vào album (${have}/${tot}). Đủ bộ nhận <b>💎 ngọc</b> và <b>thu nhập +% vĩnh viễn</b> (đang +${Math.round(sim.albumBonus() * 100)}%).`; body.appendChild(head);
    ALBUM_SETS.forEach((st, i) => {
      const done = sim.albumSetDone(i), cl = !!S.albumClaimed[i];
      const r = document.createElement('div'); r.className = 'row album';
      const items = st.ids.map(id => { const P = PRIZES[id], n = S.album[id] || 0; return `<span class="pl t${P.tier}${n ? ' got' : ''}">${n ? P.name + ' ×' + n : '❔ ' + TIERS[P.tier].name}</span>`; }).join('');
      r.innerHTML = `<div class="ic">📒</div><div class="tx"><b>${st.name}</b><small>Thưởng: 💎 ${st.gems} · thu nhập +${Math.round(st.bonus * 100)}%</small><div class="pls">${items}</div></div>`;
      const b = document.createElement('button'); b.className = 'buy' + (done && !cl ? '' : ' no'); b.textContent = cl ? 'ĐÃ NHẬN' : done ? 'NHẬN' : 'Chưa đủ'; b.disabled = cl || !done;
      b.addEventListener('click', () => { if (sim.claimAlbumSet(i)) { sfx.play('pop'); this.toast(`Đủ ${st.name}: +${st.gems} ngọc, thu nhập +${Math.round(st.bonus * 100)}%`); this._sig = ''; this.renderSheet(); this.g.persist(); } });
      r.appendChild(b); body.appendChild(r);
    });
    const br = document.createElement('div'); br.className = 'row branch';
    const ready = sim.branchReady(), n = S.branches || 0;
    br.innerHTML = `<div class="ic">🏬</div><div class="tx"><b>Mở chi nhánh mới${n ? ' (đã mở ' + n + ')' : ''}</b><small>Tiệm làm lại từ đầu (ô, máy, nhân viên, nâng cấp, tiền). Giữ album, ngọc, VIP, Pass. Mỗi chi nhánh: thu nhập <b>+${Math.round(ECON.branchMult * 100)}%</b> vĩnh viễn.</small><small class="val">Đang ×${sim.branchMult().toFixed(1)} → ×${(sim.branchMult() + ECON.branchMult).toFixed(1)}</small>${ready ? '' : '<small>Mở khoá khi xong ô Máy Điện Tử ở Sảnh Pha Lê.</small>'}</div>`;
    const bb = document.createElement('button'); bb.className = 'buy' + (ready ? '' : ' no'); bb.textContent = ready ? 'MỞ' : 'Chưa mở'; bb.disabled = !ready;
    bb.addEventListener('click', () => this.g.confirmBranch());
    br.appendChild(bb); body.appendChild(br);
  }
}
