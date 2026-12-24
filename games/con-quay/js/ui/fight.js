// Màn đấu: kéo dây phóng, HUD hai bên, số sát thương, chữ chiêu cuối, bảng kết quả.
import { Match, STANCES, resonance } from '../sim/match.js';
import { BEASTS, RIVAL } from '../data/beasts.js';
import { PART, ELEMENTS, nameOf } from '../data/parts.js';
import { trOf } from '../data/training.js';
import { COMBOS } from '../data/combos.js';
import { battleSound, play, playMusic, loopSet, loopStop, duck } from '../audio.js';
import { ICON, esc, art, thumb } from './widgets.js';
import { ArcLayer, strip, KIND } from './arcs.js';
import { TEAM } from '../data/team.js';

const $ = (s, r = document) => r.querySelector(s);
const HOW = { burst: ['BUNG!', 'bị vỡ khoá, part văng tứ tung'], out: ['VĂNG SÂN!', 'bị hất khỏi thành sân'], spin: ['CẠN SỨC!', 'cạn sức quay, đổ xuống sàn'], time: ['HẾT GIỜ!', 'kém khoá và sức quay hơn khi hết giờ,'] };
export const howText = (h) => HOW[h][1];
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

export class FightScreen {
  constructor(root, getView) {
    this.root = root; this.getView = getView; this.speed = +(localStorage.getItem('conquay.speed') || 1); this.nums = []; this.rp = []; this.rc = new Map(); this.rcT = 0;
    root.innerHTML = `<div class="fh fh--foe" data-side="1"></div><div class="fh fh--me" data-side="0"></div><div class="fx-num" aria-hidden="true"></div>
      <div class="cue" aria-live="polite"></div><div class="chain" aria-hidden="true"><b></b><span></span></div><div class="fight__ctl"><button class="btn btn--sm" data-a="speed"></button><button class="btn btn--sm" data-a="skip">Bỏ qua</button></div><div class="pull" hidden></div>`;
    this.num = $('.fx-num', root); for (let i = 0; i < 28; i++) { const d = document.createElement('div'); this.num.append(d); this.nums.push({ d, t: 0 }); }
    this.arcs = new ArcLayer(root, (el, cls) => this.replay(el, cls), (el) => this.box(el)); this.cue = $('.cue', root); this.chainEl = $('.chain', root);
    root.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'speed') { this.speed = this.speed === 1 ? 2 : 1; localStorage.setItem('conquay.speed', this.speed); this.applySpeed(); play('ui_click'); } else if (a === 'skip') { play('ui_click'); this.view?.skip(); } });
  }
  /** Phát lại hiệu ứng CSS. Gom cả khung rồi ép tính bố cục đúng một lần (flush): ép theo từng sự kiện thì điện thoại khựng lúc nhiều part cùng ra đòn. */
  replay(el, cls) { const l = cls.split(' '); el.classList.remove(...l); this.rp.push(el, l); }
  flush() { const q = this.rp; if (!q.length) return; void this.root.offsetWidth; for (let i = 0; i < q.length; i += 2) q[i].classList.add(...q[i + 1]); q.length = 0; }
  /** Khung chữ nhật của một ô HUD, nhớ 0,4 giây (HUD đứng yên trong trận). */
  box(el) { const now = performance.now(); if (now - this.rcT > 400) { this.rc.clear(); this.rcT = now; } let r = this.rc.get(el); if (!r) this.rc.set(el, (r = el.getBoundingClientRect())); return r; }
  applySpeed() { $('[data-a=speed]', this.root).textContent = `Tốc độ x${this.speed}`; this.view?.setSpeed(this.speed); }
  hud(side, spec) {
    const el = $(`[data-side="${side}"]`, this.root), b = BEASTS[spec.core], col = ELEMENTS[spec.rival ? 'thep' : b.el];
    el.style.setProperty('--tm', TEAM[side]); el.style.setProperty('--el', col.color); el.style.setProperty('--hot', col.hot);
    el.innerHTML = `<div class="fh__top"><img class="fh__face" src="${spec.rival ? art(RIVAL[spec.rival].art) : art('emblem-' + (spec.core === 'thep' ? 'neutral' : spec.core))}" alt=""><div class="fh__name"><b>${esc(spec.name)}</b><span>${spec.rival ? esc(RIVAL[spec.rival].trickName) : esc(b.name)}, cấp ${spec.level}</span></div><div class="fh__st"></div></div>
      <div class="bar bar--lock"><i class="ghost"></i><i class="fill"></i><i class="ov ov--burn"></i><i class="ov ov--psn"></i><i class="shield"></i><u></u><u></u><span></span></div>
      <div class="fh__two"><div class="bar bar--spin"><i class="fill"></i><span></span></div><div class="bar bar--rage"><i class="fill"></i><span>Nộ</span></div></div>${strip(spec)}<div class="feed"></div>`;
    const q = (s) => $(s, el);
    return { el, lock: q('.bar--lock .fill'), ghost: q('.bar--lock .ghost'), sh: q('.bar--lock .shield'), lockT: q('.bar--lock span'), spin: q('.bar--spin .fill'), spinT: q('.bar--spin span'), rage: q('.bar--rage .fill'), rageBar: q('.bar--rage'), st: q('.fh__st'), g: 1, last: {}, burn: q('.ov--burn'), psn: q('.ov--psn'), bar: q('.bar--lock'), feed: q('.feed'), cells: new Map([...el.querySelectorAll('[data-pt]')].map((x) => [x.dataset.pt, { el: x, cd: x.querySelector('.pt__cd'), k: -1 }])) };
  }
  async run({ me, foe, seed, arena, watch }) {
    this.wipe(); this.watch = !!watch; this.who = [me.name, foe.name]; this.root.hidden = false; this.h = [this.hud(0, me), this.hud(1, foe)]; this.first = [true, true]; playMusic('music_battle');
    $('.fight__ctl', this.root).hidden = true;
    const ready = this.getView().then(async (v) => { this.view = v; await v.load({ specs: [me, foe], arena }); return v; });
    this.ch = 0; this.chT = 0; this.chBest = 0; this.chainEl.className = 'chain';
    me.power = watch ? (await Promise.race([ready, wait(9000)]), 0.8) : await this.pull(ready);
    const v = await ready, m = (this.m = new Match(me, foe, seed));
    this.applySpeed(); $('.fight__ctl', this.root).hidden = false; play('launch_rip'); play('launch_rip', { delay: 0.09, rate: 0.93 });
    this.sync(true);
    await new Promise((ok) => v.start(m, { countdown: false, speed: this.speed, onEvent: (e) => this.on(e), onDone: ok }));
    loopStop('s0'); loopStop('s1');
    return { ...m.result, chain: this.chBest };
  }
  /** Xoá số và chữ còn treo từ trận trước. */
  wipe() { for (const n of this.nums) { n.d.className = ''; n.d.textContent = ''; n.t = 0; } this.cue.replaceChildren(); this.piles = {}; this.words = {}; this.gt = {}; this.lastN = []; this.root.classList.remove('is-ult'); }
  close() { this.wipe(); this.root.hidden = true; this.view?.stop?.(); this.m = null; this.rp.length = 0; this.rc.clear(); }
  /** 3-2-1 rồi kéo dây đúng nhịp. Trả lực 0..1. */
  async pull(ready) {
    const el = $('.pull', this.root); el.hidden = false;
    el.innerHTML = `<div class="pull__ring"><i></i><b>3</b></div><p>Kéo dây đúng lúc vòng sáng chạm nhau</p><button class="pull__cord" aria-label="Kéo dây phóng"><span></span></button>`;
    const n = $('b', el), ring = $('.pull__ring i', el), cord = $('.pull__cord', el);
    await Promise.race([ready, wait(2500)]);
    const BEAT = 620, t0 = performance.now(), hit = BEAT * 3; let done = null, shown = 3;
    play('count_tick', { vary: 0 });
    const fire = (e) => { e?.preventDefault?.(); if (done == null) done = performance.now() - t0; };
    const key = (e) => { if (e.code === 'Space' || e.code === 'Enter') fire(e); }; el.addEventListener('pointerdown', fire); addEventListener('keydown', key);
    await new Promise((ok) => { const tick = () => { const t = performance.now() - t0, k = 3 - Math.floor(t / BEAT); if (k !== shown && k >= 0) { shown = k; n.textContent = k > 0 ? k : 'KÉO!'; n.className = k ? '' : 'go'; play(k ? 'count_tick' : 'go_hit', { vary: 0 }); } ring.style.transform = `scale(${Math.max(0.2, 1 + (hit - t) / hit * 1.9)})`; if (done != null || t > hit + 900) ok(); else requestAnimationFrame(tick); }; tick(); });
    el.removeEventListener('pointerdown', fire); removeEventListener('keydown', key);
    const err = done == null ? 1 : Math.abs(done - hit) / 620, pw = Math.max(0.15, 1 - Math.max(0, err - 0.1) * 0.95);
    cord.classList.add('is-pulled'); n.className = 'rate'; n.textContent = pw > 0.97 ? 'HOÀN HẢO!' : pw > 0.7 ? 'TỐT!' : done == null ? 'TRỄ MẤT RỒI' : 'HỤT NHỊP'; ring.style.opacity = 0;
    if (pw > 0.97) play('ui_levelup'); await wait(420); el.hidden = true;
    return pw;
  }
  /** Chuỗi liên hoàn: các part của bạn nối nhau ra đòn trong 0,9 giây thì chuỗi dài thêm, tiếng cao dần, chữ to dần. */
  chain(w = 1) {
    const now = performance.now(), gap = now - this.chT; if (w === 1 && gap < 85 / this.speed) return; // đòn dồn cùng lúc tính một, con số mới có nghĩa
    this.ch = gap < 900 / this.speed ? this.ch + w : w; this.chT = now; if (this.ch > this.chBest) this.chBest = this.ch;
    if (this.ch < 10) return; const n = this.ch, lv = n >= 40 ? 4 : n >= 25 ? 3 : n >= 14 ? 2 : 1, el = this.chainEl;
    el.firstChild.textContent = 'x' + n; el.lastChild.textContent = ['', 'Liên hoàn', 'Bùng nổ', 'Vô đối', 'THẦN THÁNH'][lv]; el.className = `chain on lv${lv}`; this.replay(el, 'hit');
    if (n % 3 === 0) play('ui_snap', { vol: 0.35, rate: Math.min(2, 0.9 + n * 0.03) });
    clearTimeout(this.chH); this.chH = setTimeout(() => { el.className = 'chain off'; }, 1000 / this.speed);
  }
  on(e) {
    // Bão sự kiện: mỗi khung chỉ vẽ chừng 22 tín hiệu nhỏ, còn lại bỏ hình (luật vẫn tính đủ).
    const fr = this.m.n >> 1; if (this.frN !== fr) { this.frN = fr; this.frC = 0; } if (++this.frC > 22 && !/^(clash|ko|ult|ulthit|notch|edge|combo|freeze|thaw|partbreak|stance|molt|meteor|clones)$/.test(e.k)) return;
    const p = e.side != null && this.view ? this.view.screenPos(e.side) : null, bx = p ? (p.x / innerWidth) * 2 - 1 : 0;
    if (e.k === 'ult') { e.first = this.first[e.side]; this.first[e.side] = false; }
    if (e.k === 'ulthit') e.el = BEASTS[this.m.t[e.side].spec.core].el;
    battleSound(e, bx);
    const h = e.side != null ? this.h[e.side] : null;
    switch (e.k) {
      case 'clash': this.flash(0, e.pa); this.flash(1, e.pb, 1); break;
      case 'use': case 'fx': this.flash(e.side, e.part); if (e.side === 0) this.chain(); break;
      case 'combo': { const k = COMBOS.find((x) => 'kb-' + x.id === e.id), now = performance.now(), L = (this.kbT ||= {}); if (e.side === 0) this.chain(3); if (now - (L[e.id + e.side] || 0) < 2600) break; L[e.id + e.side] = now; this.say((k?.name || e.name) + '!', 'cue--combo', e.side, 1200); play('ui_merge', { rate: 1.15 }); break; }
      case 'edge': this.say('ĐÚNG BÀI!', 'cue--edge', e.side, 1500); play('ui_levelup'); break;
      case 'freeze': this.mark(e.side, e.part, 'is-frz', true); if (e.from && this.gate('fz' + e.side, 800)) { const c = this.cell(e.side, e.part); if (c) this.send('freeze', { side: 1 - e.side, part: e.from }, { el: c.el }, `băng ${String(Math.round(e.t * 10) / 10).replace('.', ',')}s`); this.tellFeed(1 - e.side, e.from, e.part, 'đóng băng', true); } if (e.side === 1) this.chain(); break;
      case 'thaw': this.mark(e.side, e.part, 'is-frz', false); break;
      case 'partbreak': this.mark(e.side, e.part, 'is-dead', true); this.word(e.side, p, 'Vỡ!', 'n-block'); break;
      case 'dmg': if (e.part && !e.dot && (e.hp || 0) > 0.03) this.send(e.crit ? 'crit' : 'dmg', { side: 1 - e.side, part: e.part }, p); if (!e.dot) this.pile(e, p); if (!e.dot) this.replay(h.el, 'is-hit'); break;
      case 'notch': if (e.left === 1) this.say(e.left === 1 ? `Khoá ${this.watch ? this.who[e.side] : e.side ? 'địch' : 'của bạn'} sắp bung!` : 'Cạch!', 'cue--notch', e.side, e.left === 1 ? 1000 : 700); h.el.classList.add('is-notch'); setTimeout(() => h.el.classList.remove('is-notch'), 500); break;
      case 'burn': case 'poison': if (e.part && this.gate(e.k + e.side, 700)) this.send(e.k, { side: 1 - e.side, part: e.part }, { el: h.bar }); break;
      case 'shield': if (e.n >= 1 && e.part && this.gate('sh' + e.side, 600)) this.send('shield', e, { el: h.bar }); break;
      case 'drain': if (e.n >= 0.5 && e.part && this.gate('dr' + e.side, 600)) this.send('drain', { side: 1 - e.side, part: e.part }, { el: h.spin.parentNode }); break;
      case 'charge': if (e.part && e.n >= 1 && this.gate('ch' + e.side, 700)) this.send('charge', e, { el: h.st }); break;
      case 'slow': break;
      case 'buff': { const c = this.cell(e.side, e.part); if (c && e.from && this.gate('bf' + e.side + e.part?.id, 450)) { this.send(e.bad ? 'slow' : 'haste', { side: e.side, part: e.from }, { el: c.el }); this.tellFeed(e.side, e.from, e.part, e.label, e.bad); } if (e.side === 0) this.chain(); break; }
      case 'stat': { const c = this.cell(e.side, e.part); if (c) { if (innerWidth > innerHeight) this.tellFeed(e.side, e.part, null, e.label); else this.arcs.tag(c.el, e.label, 'buff'); } break; }
      case 'double': this.flash(e.side, e.part); this.word(e.side, p, 'Đánh kép', 'n-dbl'); if (e.side === 0) this.chain(); play('ui_snap', { rate: 1.6 }); break;
      case 'cling': this.say(this.watch ? 'Bám được thành!' : e.side ? 'Địch bám được thành!' : 'Bạn bám được thành!', 'cue--stance', e.side, 1100); play('rim_scrape'); break;
      case 'evade': this.word(e.side, p, 'Né', 'n-evade'); break;
      case 'block': this.word(e.side, p, 'Chặn', 'n-block'); break;
      case 'stun': this.word(e.side, p, 'Choáng', 'n-stun'); break;
      case 'repair': { const big = e.n > this.m.t[e.side].lockMax * 0.03; if (big && e.part) this.send('heal', e, { el: h.bar }); if (big) this.text(p, '+' + Math.round(e.n), 'n-heal'); break; }
      case 'spin': break;
      case 'stance': this.say(`${this.watch ? this.who[e.side] : e.side ? 'Địch' : 'Bạn'} chọn đúng thế: ${STANCES[this.m.t[e.side].spec.stance || 'thang'].name}!`, 'cue--stance', e.side, 1000); break;
      case 'ult': { const b = BEASTS[this.m.t[e.side].spec.core]; this.root.classList.add('is-ult'); clearTimeout(this.ulH); this.ulH = setTimeout(() => this.root.classList.remove('is-ult'), (e.first ? 2600 : 1700) / this.speed); setTimeout(() => this.say(b.ultName, 'cue--ult', e.side, 1500), e.first ? 900 / this.speed : 150); break; }
      case 'molt': this.say('Lột xác!', 'cue--stance', e.side, 900); break;
      case 'ko': this.say(HOW[e.how][0], 'cue--ko' + (e.side === 0 && !this.watch ? ' cue--lost' : ''), e.side, 2600); break;
      default:
    }
  }
  /** Mỗi loại tín hiệu tối đa một lần trong `ms`. */
  gate(k, ms) { const L = (this.gt ||= {}), n = performance.now(); if (n - (L[k] || 0) < ms / this.speed) return false; L[k] = n; return true; }
  /** Ô của một part trên dải part. Khoá: r<cung>, i<cung>-<thứ tự khảm>, hoặc tên chỗ lắp trên thân. */
  cell(side, p) { if (!p || !this.h) return null; const k = p.slot === 'ring' ? 'r' + p.at : p.slot === 'inlay' ? `i${p.at}-${p.host.inlays.indexOf(p)}` : p.slot; return this.h[side].cells.get(k) || null; }
  flash(side, part, struck) { const c = this.cell(side, part); if (!c) return; this.replay(c.el, struck ? 'is-struck' : 'is-fired'); }
  mark(side, part, cls, on) { this.cell(side, part)?.el.classList.toggle(cls, on); }
  say(t, cls, side, ms) { if (!this.m) return; const d = document.createElement('div'); d.className = 'cue__t ' + cls + ' s' + side; d.style.setProperty('--el', ELEMENTS[BEASTS[this.m.t[side].spec.core].el].color); d.textContent = t; d.dataset.t = t; if (/combo|edge|ult|stance/.test(cls)) { this.root.classList.add('is-named'); clearTimeout(this.nmH); this.nmH = setTimeout(() => this.root.classList.remove('is-named'), Math.min(ms, 1100)); for (const o of this.cue.querySelectorAll('.cue--combo,.cue--stance,.cue--notch')) if (o.classList.contains('s' + side)) o.remove(); } this.cue.append(d); setTimeout(() => d.remove(), ms); }
  /** Tác động bay từ món gây ra tới chỗ nhận: con quay đối thủ, thanh khoá của mình, hay một món khác. */
  send(kind, from, to, label) {
    const a = this.cell(from.side, from.part)?.el; if (!a || !to) return; const A = this.box(a); let x, y;
    if (to.el) { const B = this.box(to.el); x = B.left + B.width / 2; y = B.top + B.height / 2; } else { x = to.x; y = to.y; }
    this.arcs.fly(kind, A.left + A.width / 2, A.top + A.height / 2, x, y, 1 / this.speed, label ? () => this.arcs.tag(to.el, label, kind) : null);
  }
  /** Dòng kể: món nào vừa tác động lên món nào. */
  tellFeed(side, from, to, text, bad) {
    const f = this.h[side].feed, now = performance.now(), key = from?.id + '>' + to?.id + text; if (f.k === key && now - f.t < 700) return; f.k = key; f.t = now;
    const im = (p) => (PART[p?.id] ? `<img src="${thumb({ id: p.id, tier: p.tier })}" alt="">` : p?.def?.name ? `<em>${esc(p.def.name)}</em>` : '');
    f.innerHTML = `${im(from)}<i class="${bad ? 'bad' : ''}">▸</i>${im(to)}<span class="${bad ? 'bad' : ''}">${esc(text)}</span>`; this.replay(f, 'on');
  }
  /** Chữ trạng thái lặp lại trong 0,9 giây thì đếm lên (Choáng x3), không chồng nhiều chữ. */
  word(side, p, t, cls) {
    const W = (this.words ||= {}), k = cls + side + t, now = performance.now(), o = W[k];
    if (o && now - o.at < 900 && o.n.t === o.s) { o.c++; o.at = now; o.n.t = o.s = now; o.n.d.textContent = `${t} x${o.c}`; return; }
    if (!this.gate('w' + side, t === 'Vỡ!' || t === 'Choáng' ? 350 : 1100)) return; const n = this.text(p, t, cls); if (n) W[k] = { n, s: n.t, at: now, c: 1 };
  }
  /** Mỗi con quay chỉ mang một con số: đòn tới trong 0,45 giây thì cộng dồn vào số đang hiện. Đòn quá nhỏ để thanh khoá tự kể. */
  pile(e, p) {
    const now = performance.now(), q = (this.piles ||= {}), k = e.side, win = 450 / this.speed, z = (hp, c) => Math.min(2.3, 0.85 + Math.sqrt(hp) * 2.4) * (c ? 1.15 : 1); let o = q[k];
    if (!o || now - o.t > (o.n ? win : win * 2.6)) o = q[k] = { t: now, v: 0, hp: 0, crit: false, n: null, s: 0 };
    o.v += e.n; o.hp += e.hp || 0; o.crit ||= !!(e.ult || (e.crit && (e.hp || 0) > 0.04)); if (o.hp < 0.006 && !o.crit) return;
    if (o.n && o.n.t === o.s) { o.n.d.textContent = Math.round(o.v); o.n.d.style.setProperty('--z', z(o.hp, o.crit)); if (o.crit) o.n.d.classList.add('n-crit'); return; }
    o.t = now; const n = this.text(p, Math.round(o.v) || 1, (e.sh >= e.n - 0.5 ? 'n-sh' : 'n-dmg') + (o.crit ? ' n-crit' : '') + (e.side === 0 && !this.watch ? ' n-me' : ''), z(o.hp, o.crit), 1); if (n) { const L = (this.lastN ||= []), old = L[k]; if (old && old.n !== n && old.n.t === old.s) old.n.d.className = ''; L[k] = { n, s: n.t }; o.n = n; o.s = n.t; }
  }
  /** Số (num) đứng trên con quay, chữ trạng thái đứng dưới số: hai loại không đè nhau. */
  text(p, t, cls, size = 1, num = 0) {
    if (!p) return null; const n = this.nums.reduce((a, b) => (b.t < a.t ? b : a)); n.t = performance.now();
    n.d.className = ''; n.d.textContent = t; n.d.style.left = p.x + 'px'; n.d.style.top = Math.max(innerWidth > innerHeight ? 76 : 150, p.y - (num ? 62 : 40)) + (num ? 0 : 18) + 'px'; n.d.style.setProperty('--z', size); this.replay(n.d, cls + ' on'); return n;
  }
  /** Gọi mỗi khung: đồng bộ thanh và hồi chiêu với trạng thái trận. */
  sync(force) {
    this.flush(); if (!this.m) return;
    const live = this.view?.match === this.m; // sim chạy trước hình 0,35 giây: thanh đọc theo lúc đang hiện, kẻo khoá tụt trước cú đánh
    for (const t of this.m.t) {
      const s = live ? this.view.hud(t.side) : t, h = this.h[t.side], L = h.last, set = (k, v, fn) => { if (force || L[k] !== v) { L[k] = v; fn(v); } };
      const lk = Math.max(0, s.lock / s.lockMax);
      set('lk', Math.round(lk * 400), () => { h.lock.style.transform = `scaleX(${lk})`; h.lockT.innerHTML = `${Math.max(0, Math.ceil(s.lock))}${s.shield >= 1 ? ` <em class="sh">+${Math.round(s.shield)}</em>` : ''}${t.regen >= 0.5 ? ` <em class="rg">+${Math.round(t.regen)}/giây</em>` : ''}`; });
      if (h.g > lk) h.g += (lk - h.g) * 0.06; else h.g = lk; set('g', Math.round(h.g * 400), () => { h.ghost.style.transform = `scaleX(${h.g})`; });
      const sh = Math.min(1, s.shield / s.lockMax); set('sh', Math.round(sh * 200), () => { h.sh.style.transform = `scaleX(${sh})`; });
      // Phần khoá sắp mất vì Nung (cam) và Độc (xanh) vẽ thẳng ở đuôi thanh.
      const bn = Math.min(lk, s.burn * 2.4 * (1 + (t.burnSrc?.mods.burnAmp || 0)) / s.lockMax), ps = Math.min(lk - bn, t.poison * 1.5 / s.lockMax);
      set('bn', Math.round(lk * 400) * 1000 + Math.round(bn * 400), () => { h.burn.style.transform = `translateX(${(lk - bn) * (t.side ? -100 : 100)}%) scaleX(${bn})`; });
      set('ps', Math.round((lk - bn) * 400) * 1000 + Math.round(ps * 400), () => { h.psn.style.transform = `translateX(${(lk - bn - ps) * (t.side ? -100 : 100)}%) scaleX(${ps})`; });
      const sp = Math.min(1.2, s.spin / 100); set('sp', Math.round(sp * 200), () => { h.spin.style.transform = `scaleX(${Math.min(1, sp)})`; h.spinT.textContent = Math.round(s.spin) + '%'; h.el.classList.toggle('is-low', s.spin < 30); });
      set('en', Math.round(s.energy), (v) => { h.rage.style.transform = `scaleX(${v / 100})`; h.rageBar.classList.toggle('is-full', v > 88); });
      const st = [t.poison >= 0.5 && ['doc', '', 'Độc ' + Math.round(t.poison)], s.burn >= 0.5 && ['lua', ICON.flame, Math.round(s.burn)], s.charge >= 1 && ['set', ICON.bolt, Math.round(s.charge)], s.shield >= 1 && ['dat', ICON.shield, Math.round(s.shield)], s.stun > 0 && ['set', '', 'Choáng'], t.slow > 0 && ['am', '', 'Chậm'], t.regen >= 0.5 && ['gio', '', '+' + Math.round(t.regen) + '/giây'], t.ghost > 0 && ['am', '', 'Sương']].filter(Boolean);
      set('st', st.map((x) => x[0] + x[2]).join(), () => { h.st.innerHTML = st.map((x) => `<span class="st k-${x[0]}">${x[1]}${x[2]}</span>`).join(''); });
      for (const p of t.parts) { const c = this.cell(t.side, p); if (!c) continue; const k = p.cd ? Math.round(Math.min(1, p.cdT / p.cd) * 40) : 40; if (c.k !== k) { c.k = k; if (c.cd) c.cd.style.transform = `scaleY(${1 - k / 40})`; } if ((p.dead || p.ammo === 0) !== !!c.dead) { c.dead = !c.dead; c.el.classList.toggle('is-dead', c.dead); } }
      if (t.state === 'spin' && !this.m.over) loopSet('s' + t.side, 'spin', { vol: (0.25 + 0.75 * t.spin / 100) * 0.8, rate: Math.min(1.35, 0.45 + 0.9 * t.spin / 100) * (t.side ? 0.93 : 1) }); else loopStop('s' + t.side);
    }
  }
}
/** Bảng sát thương từng part sau trận. */
export function report(res, me, foe) {
  const SUM = { burn: ['Nung cháy', 'k-lua'], poison: ['Độc ngấm', 'k-doc'], ult: ['Chiêu cuối', 'k-gio'], other: ['Khắc thế, phản đòn', ''] };
  const nm = (p) => (PART[p.id] ? nameOf(p.id, p.tier || 0) : SUM[p.id]?.[0] || (p.id === 'core' ? 'Va chạm thường' : p.id === 'rival' ? 'Trò riêng' : (p.id.startsWith('tr-') ? trOf(p.id.slice(3)).t?.name : COMBOS.find((k) => 'kb-' + k.id === p.id)?.name) || p.id)), max = Math.max(1, ...res.parts.flat().map((p) => p.dmg));
  const col = (l, s, name) => { const rest = l.slice(6).reduce((a, p) => a + p.dmg, 0); return `<div><h4>${esc(name)} <small>gây ${res.total?.[s] ?? 0}</small></h4>${l.slice(0, 6).map((p) => `<div class="rep ${SUM[p.id]?.[1] || ''}"><span>${PART[p.id] ? `<img src="${thumb({ id: p.id, tier: p.tier || 0 })}" alt="">` : ''}${esc(nm(p))}</span><i style="width:${Math.max(4, p.dmg / max * 100)}%"></i><b>${p.dmg}</b></div>`).join('') || '<p class="muted">Chưa gây được sát thương.</p>'}${rest ? `<p class="muted">Món khác: ${rest}</p>` : ''}</div>`; };
  return `<div class="report">${col(res.parts[0], 0, me.name)}${col(res.parts[1], 1, foe.name)}</div>`;
}
export { resonance, art, duck };
