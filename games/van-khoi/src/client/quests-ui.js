// M5-C client: quest log (J), quest tracker under the minimap, shop panel (buy / sell / buy back, price trends,
// reputation), dialogue box for quest offers. The server is authoritative; this only shows what it sends and sends
// clicks: {t:'quest', op}, {t:'shop', op, reqId}. Same look as the survival panels (lacquer panel, gold rule).
import { lockPointer } from './pointer.js?v=20261223a';
import { hcChip, hcMini } from './hud-compact.js?v=20261223a';
import { ITEMS, ITEM, itemName } from '../shared/data/items.js?v=20261223a';
import { RARITY } from '../shared/inventory.js?v=20261223a';
import { describeStep } from '../shared/data/quests.js?v=20261223a';
import { itemIcon } from './survival.js?v=20261223a';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NATION_VI = { dai_phong: 'Đại Phong', xich_thach: 'Xích Thạch', bac_tuyet: 'Bắc Tuyết', thuy_lien: 'Thuỷ Liên' };
const ROLE_VI = { elder: 'Trưởng làng', trader: 'Thương nhân', smith: 'Thợ rèn', farmer: 'Nông dân', master: 'Thầy Nghề', windgran: 'Người dẫn đường', builder: 'Thợ xây', guard: 'Lính gác', cook: 'Đầu bếp', miner: 'Thợ mỏ' };
const TIER_VI = ['Người lạ', 'Quen mặt', 'Được mến', 'Thân thiết', 'Tin cậy', 'Bạn của nước'];
const fmt = n => Number(n || 0).toLocaleString('vi-VN');

const CSS = `
#quests{position:fixed;inset:0;z-index:41;display:flex;align-items:center;justify-content:center;background:#0006;font:13px system-ui,sans-serif;color:#efe6d2}
#quests .panel{zoom:var(--ui,1);width:min(880px,calc(96vw / var(--ui,1)));height:min(560px,calc(90vh / var(--ui,1)));max-width:none;max-height:none;overflow:hidden;background:linear-gradient(#2a2018f4,#1b1410f4);border:1px solid #d9b25a66;border-radius:12px;padding:14px;box-shadow:0 10px 40px #000a;display:flex;flex-direction:column;gap:10px}
.qz h3{margin:0;font:600 17px Georgia,serif;color:#f0d890} .qz h4{margin:10px 0 4px;font:600 13px Georgia,serif;color:#d9b25a;letter-spacing:.04em}
.qz .hd{display:flex;align-items:center;gap:12px} .qz .hd .sp{flex:1}
.qz .x{background:#0004;border:1px solid #ffffff2a;color:#efe6d2;border-radius:6px;padding:3px 10px;cursor:pointer;font:12px system-ui}
.qz .tabs{display:flex;gap:6px} .qz .tab{background:#0004;border:1px solid #ffffff2a;color:#efe6d2;border-radius:6px;padding:5px 12px;cursor:pointer;font:600 13px system-ui} .qz .tab.on{border-color:#f0d890;background:#d9b25a33;color:#f0d890}
.qz .btn{background:linear-gradient(#7d2620,#5a1a16);border:1px solid #8a6a2c;color:#f3e8d2;border-radius:6px;padding:6px 12px;cursor:pointer;font:600 13px system-ui} .qz .btn:hover{filter:brightness(1.18)} .qz .btn:disabled{opacity:.4;cursor:default;filter:none}
.qz .btn.g{background:linear-gradient(#3d6b4f,#264a38)} .qz .btn.q{background:#0004;border-color:#ffffff33;font-weight:500}
.qz .cols{display:flex;gap:12px;flex:1;min-height:0} .qz .list{width:290px;overflow:auto;display:flex;flex-direction:column;gap:4px;padding-right:4px} .qz .det{flex:1;overflow:auto;background:#0003;border:1px solid #ffffff14;border-radius:8px;padding:12px 14px}
.qz .qi{padding:7px 9px;border:1px solid #ffffff14;border-radius:7px;background:#0003;cursor:pointer;display:flex;gap:7px;align-items:flex-start} .qz .qi:hover{border-color:#d9b25a88} .qz .qi.on{border-color:#f0d890;background:#d9b25a22}
.qz .qi b{display:block;font-weight:600} .qz .qi small{color:#b9a98d} .qz .star{color:#f0d890;font-size:15px;line-height:1.1} .qz .pin{color:#4f9f86}
.qz .step{display:flex;gap:8px;align-items:flex-start;padding:3px 0;color:#efe6d2} .qz .step i{font-style:normal;width:16px;color:#b9a98d} .qz .step.done{color:#8f9a86;text-decoration:line-through} .qz .step.done i{color:#4f9f86} .qz .step.now i{color:#f0d890}
.qz .rew{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;margin-top:4px} .qz .rew span{background:#0004;border:1px solid #ffffff1a;border-radius:6px;padding:3px 8px;display:inline-flex;gap:5px;align-items:center} .qz .rew img{width:20px;height:20px;image-rendering:pixelated}
.qz .gold{color:#f0d890} .qz .dim{color:#b9a98d} .qz .empty{color:#b9a98d;padding:18px;text-align:center}
.qz .bar{height:7px;background:#0008;border-radius:4px;overflow:hidden;position:relative;width:170px} .qz .bar i{position:absolute;top:0;bottom:0;left:50%;background:#4f9f86} .qz .bar i.neg{background:#a8302a}
.qz .rows{flex:1;overflow:auto;display:flex;flex-direction:column;gap:3px} .qz .row{display:flex;align-items:center;gap:10px;padding:5px 9px;border:1px solid #ffffff12;border-radius:7px;background:#0003} .qz .row:hover{border-color:#d9b25a66}
.qz .row img{width:32px;height:32px;image-rendering:pixelated} .qz .row .nm{flex:1;min-width:0} .qz .row .nm small{display:block;color:#b9a98d} .qz .row .pr{width:86px;text-align:right;font-weight:700;color:#f0d890} .qz .row.lock{opacity:.5} .qz .row.out{opacity:.55}
.qz .tr.up{color:#e8884a} .qz .tr.dn{color:#6fcf97} .qz .tr.eq{color:#8a8070} .qz .stk{width:64px;text-align:right;color:#b9a98d}
.qz .msg{min-height:18px;color:#f0d890} .qz .msg.bad{color:#e88a7a}
@media (max-width:600px){#quests .panel{height:calc(92vh / var(--ui,1))} .qz .hd{flex-wrap:wrap;gap:8px} .qz .cols{flex-direction:column} .qz .list{width:auto;max-height:38%} .qz .tab{padding:5px 8px}}   /* phone portrait: list above the details */
#qdlg{position:fixed;left:50%;bottom:92px;transform:translateX(-50%);zoom:var(--ui,1);width:min(720px,calc(94vw / var(--ui,1)));max-height:calc(78vh / var(--ui,1));overflow:auto;background:linear-gradient(#2a2018f6,#1b1410f6);border:1px solid #d9b25a88;border-radius:12px;padding:14px 16px;box-shadow:0 10px 40px #000b;display:flex;flex-direction:column;gap:8px}
.qz .who{display:flex;align-items:baseline;gap:10px} .qz .who b{font:600 18px Georgia,serif;color:#f0d890} .qz p{margin:2px 0 6px;font:italic 15px Georgia,serif;line-height:1.45}
.qz .of{border:1px solid #ffffff1a;border-radius:8px;background:#0003;padding:8px 10px;display:flex;gap:10px;align-items:center} .qz .of .t{flex:1} .qz .of b{display:block} .qz .of small{color:#b9a98d;display:block;margin-top:2px}
#qtrack{zoom:var(--ui,1);position:absolute;right:12px;width:230px;padding:8px 10px;background:#120d0acc;border:1px solid #8a6a2c;border-left:3px solid #d9b25a;border-radius:6px;font:12px/1.4 var(--f);color:#f3e8d2;text-shadow:0 1px 2px #000;pointer-events:none}
#qtrack b{display:block;font:600 13px Georgia,serif;color:#f0d890;margin-bottom:2px} #qtrack .s{display:block} #qtrack .d{color:#b9a98d;font-size:11px;margin-top:2px;display:flex;align-items:center;gap:6px} #qtrack .d .ar{display:inline-block;font:700 16px/1 system-ui;color:#5ad1ff;font-style:normal;transform-origin:50% 55%} #qtrack .d .hn{color:#9fe3ff}
`;

export class QuestsUI {
  constructor(game) {
    this.g = game; this.q = { active: [], done: [], tracked: null, rep: { nation: {}, town: {} }, offers: [], town: null }; this.mode = null; this.tab = 'active'; this.sel = null; this.shop = null; this.shopTab = 'buy'; this.msg = ''; this.reqN = 0; this.dlg = null; this.tt = 0;
    if (!document.getElementById('qcss')) { const st = document.createElement('style'); st.id = 'qcss'; st.textContent = CSS; document.head.appendChild(st); }
    document.body.insertAdjacentHTML('beforeend', '<div id="quests" class="qz hidden"><div class="panel"></div></div><div id="qdlg" class="qz hidden"></div>');
    const hud = $('#hud') || document.body; hud.insertAdjacentHTML('beforeend', '<div id="qtrack" class="hidden"></div>');
    $('#quests').addEventListener('mousedown', e => { if (e.target.id === 'quests') this.close(); });
  }
  send(m) { this.g.send(m); }

  // ---- messages ----
  onServer(m) {
    switch (m.t) {
      case 'quests': this.q = { ...this.q, ...m, offers: m.offers || this.q.offers, town: m.town !== undefined ? m.town : this.q.town }; if (!this.q.active.some(a => a.id === this.sel)) this.sel = null; this.track(); if (this.mode === 'log') this.renderLog(); return true;
      case 'rep': this.q.rep = m.rep; if (this.mode === 'log') this.renderLog(); return true;
      case 'qtoast': this.g.toast(m.title, m.sub); return true;
      case 'dialog': this.openDialog(m); return true;
      case 'shop': this.shop = m; this.openShop(); return true;
      case 'shopres': this.msg = { text: m.msg || '', bad: !m.ok }; if (this.mode === 'shop') { const el = $('#quests .msg'); if (el) { el.textContent = this.msg.text; el.className = 'msg' + (m.ok ? '' : ' bad'); } } return true;
      case 'wallet': this.xu = m.wallet.xu; return false;   // survival.js shows the wallet; we only keep the number
    }
    return false;
  }

  // ---- overlay plumbing ----
  show(mode) { this.mode = mode; this.g.overlay = 'quests'; document.exitPointerLock && document.exitPointerLock(); $('#quests').classList.remove('hidden'); $('#qdlg').classList.add('hidden'); }
  close() {
    if (!this.mode) return; const was = this.mode; this.mode = null; this.dlg = null; this.g.overlay = null; $('#quests').classList.add('hidden'); $('#qdlg').classList.add('hidden');
    if (was === 'shop') this.send({ t: 'shop', op: 'close' });
    lockPointer();
  }
  toggle() { if (this.mode === 'log') return this.close(); if (this.g.overlay) return; this.send({ t: 'quest', op: 'log' }); this.show('log'); this.renderLog(); }

  // ---- quest log ----
  rewardHtml(r) {
    if (!r) return '';
    const bits = [];
    if (r.xu) bits.push(`<span class="gold">◈ ${fmt(r.xu)} xu</span>`); if (r.xp) bits.push(`<span>${fmt(r.xp)} EXP</span>`);
    for (const [k, n] of r.items || []) if (ITEM[k] !== undefined) bits.push(`<span><img src="${itemIcon(ITEM[k], 24)}">${esc(itemName(ITEM[k]))} ×${n}</span>`);
    const rep = typeof r.rep === 'number' ? r.rep : r.rep && r.rep.n; if (rep) bits.push(`<span class="dim">Danh tiếng +${rep}</span>`);
    return `<div class="rew">${bits.join('')}</div>`;
  }
  stepsHtml(q) {
    return q.steps.map((s, i) => {
      const done = i < q.step || q.state === 'ready', now = i === q.step && q.state === 'active', prog = s.n > 1 && now ? ` <span class="dim">(${s.prog}/${s.n})</span>` : '';
      return `<div class="step ${done ? 'done' : now ? 'now' : ''}"><i>${done ? '✔' : now ? '▸' : '○'}</i><span>${esc(describeStep(s))}${prog}</span></div>`;
    }).join('');
  }
  listFor(tab) {
    if (tab === 'active') return this.q.active.slice().sort((a, b) => (b.kind === 'main') - (a.kind === 'main'));
    if (tab === 'offers') return this.q.offers || [];
    return this.q.done.map(id => ({ id, title: id, kind: id.startsWith('main') ? 'main' : 'side', done: true }));
  }
  renderLog() {
    const P = $('#quests .panel'), list = this.listFor(this.tab), sel = list.find(q => q.id === this.sel) || list[0]; this.sel = sel ? sel.id : null;
    const tab = (k, t) => `<button class="tab${this.tab === k ? ' on' : ''}" data-tab="${k}">${t}</button>`;
    const item = q => `<div class="qi${q.id === this.sel ? ' on' : ''}" data-id="${esc(q.id)}"><span class="star">${q.kind === 'main' ? '★' : '·'}</span><div><b>${esc(q.title)}</b><small>${q.done ? 'Đã xong' : q.state === 'ready' ? 'Xong, chờ trả việc' : q.giver ? esc(q.giver.name + ' · ' + q.giver.town) : ''}</small></div>${this.q.tracked === q.id ? '<span class="pin" title="Đang theo dõi">◉</span>' : ''}</div>`;
    let det = '<div class="empty">Chọn một việc bên trái.</div>';
    if (sel && !sel.done) {
      const q = sel, near = this.q.town && this.tab === 'offers';
      det = `<h3>${esc(q.title)}</h3><div class="dim">${q.kind === 'main' ? 'Chính tuyến' : 'Việc vặt'} · ${esc(q.giver.name)} (${esc(ROLE_VI[q.giver.role] || q.giver.role)}) · ${esc(q.giver.town)}${q.deadline ? ' · hạn ' + this.deadline(q) : ''}</div>
        <p>${esc(q.desc)}</p><h4>Mục tiêu</h4>${this.stepsHtml(q)}<h4>Phần thưởng</h4>${this.rewardHtml(q.reward)}
        <div class="rew" style="margin-top:14px">${this.tab === 'offers' ? `<button class="btn g" data-act="accept" ${near ? '' : 'disabled'}>Nhận việc</button><button class="btn q" data-act="mark">◎ Đánh dấu trên bản đồ</button>` : `<button class="btn" data-act="track">${this.q.tracked === q.id ? 'Đang theo dõi' : 'Theo dõi'}</button><button class="btn q" data-act="mark" title="Đặt điểm đánh dấu tại mục tiêu rồi mở bản đồ">◎ Đánh dấu trên bản đồ</button>${q.state === 'ready' ? '<button class="btn g" data-act="turnin">Trả việc</button>' : ''}${q.kind === 'main' ? '' : '<button class="btn q" data-act="abandon">Bỏ việc</button>'}`}</div>`;
    } else if (sel && sel.done) det = `<h3>${esc(sel.title)}</h3><div class="dim">Đã hoàn thành.</div>`;
    else det = `<div class="empty">${this.tab === 'offers' ? (this.q.town ? `Chưa có việc mới ở ${esc(this.q.town.name)}. Việc mới tới theo từng giờ trong ngày.` : 'Không có thị trấn nào gần đây. Việc vặt được giao ở làng và thị trấn.') : this.tab === 'active' ? 'Bạn chưa nhận việc nào.' : 'Chưa xong việc nào.'}</div>`;
    P.innerHTML = `<div class="hd"><h3>Sổ nhiệm vụ</h3><div class="tabs">${tab('active', `Đang làm (${this.q.active.length})`)}${tab('offers', `Có thể nhận (${(this.q.offers || []).length})`)}${tab('done', `Đã xong (${this.q.done.length})`)}</div><span class="sp"></span><span class="dim">J để đóng</span><button class="x" data-act="close">✕</button></div>
      <div class="cols"><div class="list">${list.length ? list.map(item).join('') : '<div class="empty">—</div>'}</div><div class="det">${det}</div></div>`;
    P.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { this.tab = b.dataset.tab; this.sel = null; this.renderLog(); });
    P.querySelectorAll('.qi').forEach(b => b.onclick = () => { this.sel = b.dataset.id; this.renderLog(); });
    P.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
      const a = b.dataset.act; if (a === 'close') return this.close();
      if (a === 'mark') return this.markOnMap(list.find(q => q.id === this.sel));
      if (a === 'accept') this.send({ t: 'quest', op: 'accept', id: this.sel, town: this.q.town.id }); else this.send({ t: 'quest', op: a, id: this.sel });
    });
  }
  // the log's map button: the quest's target becomes the waypoint, and the map opens on it
  markOnMap(q) {
    if (!q || !this.g.story || !this.g.story.markQuest(q)) return;
    const wp = this.g.story.wp; this.close(); this.g.openMap(); if (wp && this.g.mapView) { this.g.mapView.x = wp.pos[0]; this.g.mapView.z = wp.pos[2]; }
  }
  deadline(q) { const left = q.deadline - (this.g.days || 0); return left > 0 ? `còn ${left.toFixed(1)} ngày` : 'hết hạn'; }

  // ---- tracker on the HUD ----
  track() {
    const el = $('#qtrack'); if (!el) return;
    const q = this.q.active.find(a => a.id === this.q.tracked) || this.q.active[0];
    const av = !q && this.q.avail && this.q.avail[0], who = (av && av.who) || 'Bà Lão Gió', hint = av ? { id: 'hint', kind: 'main', title: 'Gặp ' + who, state: 'active', step: 0, giver: { pos: av.at || null }, steps: [{ type: 'talk', n: 1, prog: 0, at: av.at || null, text: `Nói chuyện với ${who} (chuột phải) để nhận ${av.title}` }] } : null;
    if ((!q && !hint) || !this.g.surv || !this.g.surv.on) { el.classList.add('hidden'); this.tq = null; return; }
    this.tq = q || hint; const q2 = q || hint; el.classList.remove('hidden');
    const st = q2.steps[Math.min(q2.step, q2.steps.length - 1)], text = q2.state === 'ready' ? `Quay lại ${q2.turnName || q2.giver.town} để trả việc` : describeStep(st), prog = q2.state === 'active' && st.n > 1 ? ` (${st.prog}/${st.n})` : '';
    const nth = q2.id === 'main1' && q2.state === 'active' ? ` · ${Math.min(q2.step, q2.steps.length - 1) + 1}/${q2.steps.length}` : '';   // the 8-step tutorial shows where you are
    el.innerHTML = `<b>${q2.kind === 'main' ? '★ ' : ''}${esc(q2.title)}${nth}</b><span class="s">${esc(text)}${prog}</span><span class="d"></span>`;
    const S = (this.g.settings && this.g.settings.minimap) ? hcMini(this.g.settings) : 0; el.style.top = (S ? S + 44 : 14) + 'px';
    this.upd(); hcChip(el);
  }
  // distance and compass letter to the tracked step's target, refreshed twice a second
  upd() {
    const q = this.tq, el = $('#qtrack .d'); if (!q || !el) return;
    const st = q.steps[Math.min(q.step, q.steps.length - 1)], T = this.g.tutor && this.g.tutor.cur, tp = q.id === 'main1' && T && T.step === q.step ? T : null;   // the chapter 1 tutor pointer: tree, stone, animal, bed
    const at = tp && tp.pos ? [tp.pos[0] + 0.5, tp.pos[1], tp.pos[2] + 0.5] : q.state === 'ready' ? (q.turnAt || q.giver.pos) : st.at || st.mark;
    if (!at || !this.g.player) { el.innerHTML = tp && tp.hint ? `<span class="hn">${esc(tp.hint)}</span>` : ''; return; }
    const p = this.g.player.pos, dx = at[0] - p[0], dz = at[2] - p[2], d = Math.hypot(dx, dz), a = Math.atan2(dz, dx), dirs = ['Đ', 'ĐN', 'N', 'TN', 'T', 'TB', 'B', 'ĐB'];
    const rot = (a - this.g.player.yaw) * 180 / Math.PI, dy = at[1] - p[1], ud = tp && Math.abs(dy) > 3 ? (dy > 0 ? ` · cao ${Math.round(dy)} m` : ` · thấp ${Math.round(-dy)} m`) : '';
    el.innerHTML = `<i class="ar" style="transform:rotate(${rot.toFixed(0)}deg)">↑</i><span>${dirs[Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8]} · ${Math.round(d)} m${ud}</span>${tp && tp.hint ? `<span class="hn">${esc(tp.hint)}</span>` : ''}`;
  }
  update(dt) { this.tt += dt; if (this.tt > (this.tq && this.tq.id === 'main1' ? 0.25 : 0.5)) { this.tt = 0; this.upd(); } }

  // ---- dialogue ----
  openDialog(m) {
    this.dlg = m; this.mode = 'dialog'; this.g.overlay = 'quests'; document.exitPointerLock && document.exitPointerLock(); $('#quests').classList.add('hidden');
    const el = $('#qdlg'); el.classList.remove('hidden');
    const offers = (m.offers || []).map(o => `<div class="of"><div class="t"><b>${esc(o.title)}</b><small>${esc(o.desc)}</small>${this.rewardHtml(o.reward)}</div><button class="btn g" data-acc="${esc(o.id)}">Nhận việc</button></div>`).join('');
    const ready = (m.ready || []).map(r => `<div class="of"><div class="t"><b>${esc(r.title)}</b><small>Đã xong, nhận thưởng</small>${this.rewardHtml(r.reward)}</div><button class="btn g" data-turn="${esc(r.id)}">Trả việc</button></div>`).join('');
    const main = (m.main || []).map(d => `<div class="of"><div class="t"><b>${esc(d.title)}</b><small>${esc(d.steps.join(' · '))}</small>${this.rewardHtml(d.reward)}</div><button class="btn g" data-main="${esc(d.id)}">Nhận chương</button></div>`).join('');
    const daily = m.daily ? `<div class="of"><div class="t"><b>Việc hôm nay: ${esc(m.daily.title)}</b><small>${esc(m.daily.desc)}</small>${this.rewardHtml(m.daily.reward)}<small>Mỗi ngày một việc · hạn ${m.daily.days} ngày</small></div><button class="btn g" data-daily="${esc(m.daily.npc)}">Nhận việc</button></div>` : '';
    const master = m.master ? this.masterHtml(m.master) : '';
    el.innerHTML = `<div class="who"><b>${esc(m.npc.name)}</b><small class="dim">${esc(ROLE_VI[m.npc.role] || '')}${m.npc.nation ? ' · ' + esc(NATION_VI[m.npc.nation] || '') : ''}${m.town ? ' · ' + esc(m.town.name) : ''}</small></div><p>“${esc(m.line)}”</p>${main}${master}${ready}${daily}${offers}
      <div class="rew">${m.trade ? '<button class="btn" data-act="trade">Giao dịch</button>' : ''}<button class="btn q" data-act="bye">Tạm biệt</button></div>`;
    el.querySelectorAll('[data-acc]').forEach(b => b.onclick = () => { this.send({ t: 'quest', op: 'accept', id: b.dataset.acc, town: m.town.id }); b.closest('.of').remove(); });
    el.querySelectorAll('[data-turn]').forEach(b => b.onclick = () => { this.send({ t: 'quest', op: 'turnin', id: b.dataset.turn }); b.closest('.of').remove(); });
    el.querySelectorAll('[data-main]').forEach(b => b.onclick = () => this.send({ t: 'quest', op: 'main', id: b.dataset.main }));
    el.querySelectorAll('[data-daily]').forEach(b => b.onclick = () => this.send({ t: 'quest', op: 'daily', npc: b.dataset.daily }));
    el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => this.send({ t: 'master', op: b.dataset.m, npc: b.dataset.npc, branch: b.dataset.branch }));
    el.querySelector('[data-act=bye]').onclick = () => this.close();
    const tr = el.querySelector('[data-act=trade]'); if (tr) tr.onclick = () => this.send({ t: 'quest', op: 'trade' });
  }

  // a job master's trial, as the server sees it for this player (story.js masterView)
  masterHtml(v) {
    const it = (v.items || []).map(i => `<span class="${i.have >= i.n ? 'gold' : 'dim'}">${esc(i.vi)} ${Math.min(i.have, i.n)}/${i.n}</span>`).join(' · ');
    const b = op => `data-m="${op}" data-npc="${esc(v.npc)}"`;
    let body = '';
    if (v.state === 'offer') body = `<small>Bậc ${v.tier}: ${esc(v.job || 'chọn nhánh')} · cần ${v.need_kills} quái${it ? ' · ' + it : ''}</small><div class="rew">${v.branches ? v.branches.map(([k, name, tag]) => `<button class="btn g" ${b('start')} data-branch="${k}">Nhánh ${esc(tag)}: ${esc(name)}</button>`).join('') : `<button class="btn g" ${b('start')}>Nhận Thử Thách</button>`}</div>`;
    else if (v.state === 'trial' || v.state === 'ready') body = `<small>Hạ quái ${v.kills}/${v.need_kills}${it ? ' · ' + it : ''}</small><div class="rew"><button class="btn g" ${b('claim')} ${v.state === 'ready' ? '' : 'disabled'}>Nộp thử thách, chuyển job</button><button class="btn q" ${b('cancel')}>Bỏ thử thách</button></div>`;
    else if (v.state === 'locked') body = `<small>Cần cấp ${v.need} (đang cấp ${v.level}) để nhận Thử Thách bậc ${v.tier}.</small>`;
    else return '';
    return `<div class="of"><div class="t"><b>Thử Thách Nghề${v.tier ? ' bậc ' + v.tier : ''}</b>${body}</div></div>`;
  }

  // ---- shop ----
  openShop() { if (this.mode !== 'shop') { this.show('shop'); this.shopTab = 'buy'; } this.renderShop(); }
  renderShop() {
    const S = this.shop, P = $('#quests .panel'), rep = S.rep, pct = Math.min(50, Math.abs(rep.value) / 2);
    const nm = (id, d) => { const r = d && d.r ? RARITY[d.r] : null; return `<span style="${r ? 'color:' + r.color : ''}">${esc(itemName(id))}</span>`; };
    const tr = t => (t > 0 ? '<span class="tr up" title="Giá đang lên">▲</span>' : t < 0 ? '<span class="tr dn" title="Giá đang xuống">▼</span>' : '<span class="tr eq" title="Giá ổn định">■</span>');
    let body = '';
    if (this.shopTab === 'buy') body = S.rows.map(r => `<div class="row${r.locked ? ' lock' : ''}${r.soldOut ? ' out' : ''}"><img src="${itemIcon(r.id, 32)}"><div class="nm">${nm(r.id)}<small>${ITEMS[r.id].kind === 'gear' || ITEMS[r.id].kind === 'tool' ? 'Trang bị' : ITEMS[r.id].trade ? 'Đặc sản ' + NATION_VI[ITEMS[r.id].trade] : ITEMS[r.id].use ? 'Vật phẩm đặc biệt' : 'Hàng thường'}${r.locked ? ` · cần danh tiếng bậc ${r.need} (${TIER_VI[r.need]})` : ''}</small></div>
      <span class="stk">${r.stock < 0 ? '∞' : r.soldOut ? 'hết' : 'còn ' + r.stock}</span>${tr(r.trend)}<span class="pr">${r.ink ? r.price + ' Bột Mực' : fmt(r.price) + ' ◈'}</span>
      <button class="btn" data-buy="${r.id}" data-n="1" ${r.locked || r.soldOut || (r.ink ? (S.inkHeld || 0) < r.price : S.xu < r.price) ? 'disabled' : ''}>${r.ink ? 'Đổi' : 'Mua'}</button><button class="btn q" ${r.ink ? 'hidden' : ''} data-buy="${r.id}" data-n="10" ${r.locked || r.soldOut || r.stock >= 0 && r.stock < 10 || S.xu < r.price * 10 ? 'disabled' : ''}>×10</button></div>`).join('');
    else if (this.shopTab === 'sell') body = S.sell.length ? S.sell.map(r => `<div class="row"><img src="${itemIcon(r.id, 32)}"><div class="nm">${nm(r.id, r.d)}<small>${fmt(r.unit)} ◈ một cái · cả ${r.n} cái: ${fmt(r.total)} ◈</small></div><span class="stk">×${r.n}</span><span class="pr">${fmt(r.unit)} ◈</span><button class="btn" data-sell="${r.slot}" data-n="1">Bán 1</button><button class="btn q" data-sell="${r.slot}" data-n="${r.n}">Bán hết</button></div>`).join('') : '<div class="empty">Không có món nào trong túi mà người bán muốn mua.</div>';
    else body = S.back.length ? S.back.map(r => `<div class="row"><img src="${itemIcon(r.id, 32)}"><div class="nm">${nm(r.id, r.d)}<small>Mua lại còn ${Math.floor(r.left / 60)} phút ${r.left % 60} giây</small></div><span class="stk">×${r.n}</span><span class="pr">${fmt(r.price)} ◈</span><button class="btn" data-back="${r.i}" ${S.xu < r.price ? 'disabled' : ''}>Mua lại</button></div>`).join('') : '<div class="empty">Không có gì để mua lại. Món bán đi mua lại được trong 10 phút, đúng giá đã bán.</div>';
    const tab = (k, t) => `<button class="tab${this.shopTab === k ? ' on' : ''}" data-tab="${k}">${t}</button>`;
    P.innerHTML = `<div class="hd"><div><h3>${esc(S.name)}</h3><div class="dim">${esc(S.npc)} · ${esc(S.nationName)}</div></div><div class="tabs">${tab('buy', 'Mua')}${tab('sell', `Bán (${S.sell.length})`)}${tab('back', `Mua lại (${S.back.length})`)}</div><span class="sp"></span>
      <div title="Danh tiếng ở ${esc(S.nationName)}: ${rep.value}"><div class="dim">Danh tiếng: <span class="gold">${esc(TIER_VI[rep.tier])}</span> (${rep.value})${rep.discount ? ` · giảm ${Math.round(rep.discount * 100)}%` : ''}</div><div class="bar"><i class="${rep.value < 0 ? 'neg' : ''}" style="${rep.value < 0 ? `right:50%;left:auto;width:${pct}%` : `width:${pct}%`}"></i></div></div>
      <div class="gold" style="font:700 16px system-ui;min-width:96px;text-align:right">◈ ${fmt(S.xu)}</div><button class="x" data-act="close">✕</button></div>
      <div class="rows">${body}</div><div class="msg${this.msg && this.msg.bad ? ' bad' : ''}">${esc(this.msg ? this.msg.text : '')}</div><div class="dim" style="font-size:12px">▲ giá đang lên (hàng khan) · ▼ đang xuống (hàng dư) · bán lại 25% giá gốc · hàng xoay mỗi 3 ngày game</div>`;
    P.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { this.shopTab = b.dataset.tab; this.msg = ''; this.renderShop(); });
    P.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => this.send({ t: 'shop', op: 'buy', id: +b.dataset.buy, n: +b.dataset.n, reqId: this.rid() }));
    P.querySelectorAll('[data-sell]').forEach(b => b.onclick = () => this.send({ t: 'shop', op: 'sell', slot: +b.dataset.sell, n: +b.dataset.n, reqId: this.rid() }));
    P.querySelectorAll('[data-back]').forEach(b => b.onclick = () => this.send({ t: 'shop', op: 'back', i: +b.dataset.back, reqId: this.rid() }));
    P.querySelector('[data-act=close]').onclick = () => this.close();
  }
  rid() { return 'c' + (this.g.myId || 0) + '-' + Date.now().toString(36) + '-' + (++this.reqN); }
}
