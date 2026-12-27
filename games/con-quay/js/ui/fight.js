// Màn đấu: HUD hai bên, món nào vừa ra đòn, số mất khoá, chữ lớn. Bảng kết quả ở result.js, màn ra mắt hai con quay ở versus.js.
// Giá của HUD trên máy yếu: mỗi thứ chuyển động nằm lớp riêng và chỉ đổi transform/opacity; trận đang chạy không đọc bố cục;
// thanh và hồi chiêu đọc lại 10 lần một giây, CSS nối giữa hai lần. Đừng thêm filter, box-shadow động hay dựng lại nút vào đây.
import { Match, resonance, HAND, KEEP, CROWD } from '../sim/match.js';
import { BEASTS, RIVAL } from '../data/beasts.js';
import { banTime } from '../data/banner.js';
import { PART, ELEMENTS, nameOf } from '../data/parts.js';
import { COMBOS } from '../data/combos.js';
import { battleSound, play, playMusic, loopSet, loopStop, duck } from '../audio.js';
import { ICON, esc, art, faceOf, thumb } from './widgets.js';
import { icon } from './brief.js';
import { tyIcon } from './types.js';
import { typeOfTop } from '../data/types.js';
/** Chiêu cuối tự tung khi đầy Nộ. Tắt trong Cài đặt thì về lối canh nhịp THẢ! cũ. */
export const autoUlt = () => localStorage.getItem('conquay.ult') !== '0';
export const setAutoUlt = (on) => localStorage.setItem('conquay.ult', on ? '1' : '0');
export const byHand = () => (autoUlt() ? { auto: 1 } : { hand: 1 });
/** Hệ số nhân, viết theo tiếng đang dùng: 1,35 hay 1.35. */
const num = (k) => { const s = String(Math.round(k * 100) / 100); return document.documentElement.lang === 'en' ? s : s.replace('.', ','); };
import { ArcLayer, strip } from './arcs.js';
import { TEAM } from '../data/team.js';
import { verbOf, ICON_OF, endOf } from '../data/verbs.js';
import { w as W, has } from '../data/words.js';
import { voice } from './voice.js';

const $ = (s, r = document) => r.querySelector(s);
/** Lời hứa của một trận đã bị bỏ: không bao giờ trả lời, nên ai đang đợi nó cũng đứng yên. */
const GONE = new Promise(() => {});
const TICK = 100, OUT = 'cubic-bezier(.15,.9,.3,1)', LONG_AGO = -1e9;
/** Nhãn tác động viết trong sim có số lẻ: trong trận chỉ hiện số tròn, nhỏ hơn 1 thì coi là 1. */
const round = (t) => String(t || '').replace(/\d+,\d+/g, (x) => Math.max(1, Math.round(+x.replace(',', '.'))));
/** Tín hiệu nào đáng kể hơn thì được đứng ở dòng "vừa ra đòn". */
const WEIGHT = { freeze: 6, stun: 6, bad: 4, dmg: 3, drain: 3, burn: 3, poison: 3, shield: 3, heal: 3, charge: 2, buff: 2, slow: 2, stat: 1, use: 0 };

export class FightScreen {
  constructor(root, getView) {
    this.root = root; this.getView = getView; this.speed = +(localStorage.getItem('conquay.speed') || 1); this.rc = new Map(); this.W = innerWidth; this.H = innerHeight;
    root.innerHTML = `${[0, 1].map((s) => `<i class="mk" aria-hidden="true"><svg viewBox="0 0 20 12"><path d="M1.500 1.500h17L10 10.500z" fill="${TEAM[s]}" stroke="#0a0e16" stroke-width="2" stroke-linejoin="round" paint-order="stroke"/></svg></i>`).join('')}<div class="fh fh--me" data-side="0"></div><div class="fh fh--foe" data-side="1"></div>
      <div class="fx-num" aria-hidden="true"><b class="s0"></b><b class="s1"></b></div><div class="cue" aria-live="polite"><b></b></div><div class="ct" aria-live="polite"><i class="ct__k"></i><div class="ct__b"><div class="ct__w"><img alt=""></div><i class="ct__l"></i><i class="ct__l"></i></div><b></b></div>
      <button class="fc--menu hud__menu" data-a="menu" aria-label="Cài đặt">${ICON.menu}</button><button class="btn fc fc--skip" data-a="skip"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5l7 7-7 7zM12 5l7 7-7 7zM19 5h2.500v14H19z" fill="currentColor"/></svg><small>Bỏ qua</small></button><button class="btn fc fc--speed" data-a="speed"><b></b><small>Tốc độ</small></button>
      <div class="aims" aria-hidden="true"><i class="aim"><i></i><u></u></i></div><img class="rdy" alt=""><div class="les" aria-hidden="true"><img alt=""><i></i><b></b></div><button class="tha" aria-label="${W('tha')}"><img alt=""><b>${W('tha')}</b></button>`;
    this.nums = [0, 1].map((s) => ({ d: $('.fx-num .s' + s, root), t: LONG_AGO, v: 0, hp: 0 })); this.big = $('.cue b', root); this.ct = $('.ct', root); this.spEl = $('.fc--speed b', root); this.mk = [...root.querySelectorAll('.mk')].map((e) => ({ e, on: 0 })); this.arcs = new ArcLayer(root);
    this.tha = $('.tha', root); this.aim = $('.aim', root); this.rdy = $('.rdy', root); this.les = $('.les', root);
    // Nộ đầy thì chạm đâu trên sân cũng là THẢ!, trừ hai nút nhỏ; phím cách và Enter cũng vậy (tay cầm sau này gọi unleash()).
    root.addEventListener('pointerdown', (e) => { if (e.button > 0 || e.target.closest('[data-a]')) return; if (this.unleash()) e.preventDefault(); });
    addEventListener('keydown', (e) => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter') && !root.hidden && this.unleash()) e.preventDefault(); });
    root.addEventListener('click', (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'menu') { play('ui_click'); this.menu?.(); } else if (a === 'speed') { this.speed = this.speed === 1 ? 2 : 1; localStorage.setItem('conquay.speed', this.speed); this.applySpeed(); play('ui_click'); } else if (a === 'skip') { play('ui_click'); this.view?.skip(); } });
    addEventListener('resize', () => { this.W = innerWidth; this.H = innerHeight; if (this.h && !root.hidden) { this.fitCards(); this.measure(); if (this.view) { this.view.clearX = 1 - 2 * Math.max(this.edge[0], this.W - this.edge[1]) / this.W; this.view.hole = this.hole; } } });
  }
  /** Bấm THẢ!: điểm canh tính theo bước đang thấy trên hình, chiêu ra ngay sau đó. */
  unleash() {
    if (!this.live || !this.m) return false; const sn = Math.round(this.view.sn || this.m.n), at = this.m.ringAt(sn), g = this.m.release(sn); this.armed(false); if (g < 0) return false; this.tapped = g; if (this.slowed) { this.slowed = false; this.view.setSpeed(this.speed); } this.teach = 0; play('launch_rip', { vol: 0.9, rate: 1.1 + 0.15 * g }); play(g === 2 ? 'clash_crit' : 'ui_snap', { vol: 0.9, vary: 0 });
    this.rdy.animate([{ scale: 1, opacity: 1 }, { scale: 3.2, opacity: 0 }], { duration: 320, easing: 'ease-out' }); const T = this.m.t[0]; this.say(T.ctr === 2 ? W('counter') + ' x' + num(T.relK) : g === 3 ? W('over', { n: Math.round((T.relK - 1) * 100) }) : (g === 2 ? W('perfect') + ' x' + num(T.relK) : W(T.ctr ? 'block' : 'early')), 'cue--top cue--now ' + (g >= 2 || T.ctr === 2 ? 'cue--edge' : ''), 7, 800); this.onHand?.(g); return true;
  }
  /** Nút, vòng ngắm và huy hiệu linh thú trên con quay của mình: chỉ có mặt khi chiêu đang chờ. */
  armed(on) { if (on) this.aimR = this.aim.offsetWidth / 2 || 50; if (!on && this.slowed) { this.slowed = false; this.view.setSpeed(this.speed); } this.live = on; this.root.classList.toggle('is-armed', on); if (on) { play('ui_levelup', { vol: 0.8, rate: 1.15 }); this.hotA = this.wdA = null; } }
  /** Vòng ngoài khép vào vòng trong quanh địch; khít thì sáng vàng. Mỗi khung hai phép dời. */
  aimTick() {
    if (!this.m.alive) return this.armed(false); // trận đã ngã ngũ: bấm nữa cũng không ăn thì đừng mời bấm
    const v = this.view, p = v?.match === this.m && !v.koE && v.disc?.(1), q = p && v.markPos(0); this.aim.style.opacity = p ? 1 : 0; this.rdy.style.opacity = q ? 1 : 0; if (!p) return;
    const k = this.m.ringAt(v.sn), g = this.m.grade(v.sn), ov = this.m.overAt(v.sn), s = k < 1 ? 1.4 - 0.4 * k : 1; { const pc = ov > 0 ? Math.round(ov * HAND.over * 20) * 5 : 0; if (pc !== this.pcA) { this.pcA = pc; this.tha.lastElementChild.textContent = pc ? '+' + pc + '%' : W('tha'); this.tha.classList.toggle('is-over', pc > 0); this.aim.classList.toggle('is-gone', ov > 0); } } this.lesson(k); const wd = this.m.winding; if (wd !== this.wdA) { this.wdA = wd; this.aim.classList.toggle('is-foe', wd); this.tha.classList.toggle('is-foe', wd); } this.aim.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) scale(${(p.r / 1.2 / this.aimR).toFixed(3)})`; this.aim.firstChild.style.transform = `scale(${s.toFixed(3)})`; if (g !== this.hotA) { this.hotA = g; this.aim.dataset.g = this.tha.dataset.g = g; }
    if (q) this.rdy.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`;
  }
  /** Lần đầu trong đời: gần khít vòng thì cả trận chậm lại còn một phần tư, nút nháy đúng lúc nên bấm. */
  lesson(k) { const on = this.teach && k > 0.72 && k < 1.12; if (on !== this.slowed) { this.slowed = on; this.view.setSpeed(this.speed * (on ? 0.25 : 1)); } }
  applySpeed() { this.spEl.textContent = 'x' + this.speed; this.view?.setSpeed(this.speed); }

  // ───── dựng HUD
  hud(side, spec) {
    if (this.bare) spec = { ...spec, ring: [], disk: null, joint: null, tip: null, launcher: null }; // giải nhỏ chỉ có hai thanh: khỏi chụp ảnh món
    const el = $(`[data-side="${side}"]`, this.root), b = BEASTS[spec.core], face = faceOf(spec);
    el.className = `fh fh--${side ? 'foe' : 'me'}`; el.style.setProperty('--tm', TEAM[side]);
    el.innerHTML = `<div class="fh__p"><img class="fh__face" src="${face}" alt=""><div class="bar bar--lock"><i class="ghost"></i><i class="fill"></i><i class="ov ov--burn"></i><i class="ov ov--psn"></i><i class="shield"></i><u></u><u></u><b class="fh__n">${esc(spec.name || this.who?.[side] || '')}</b><span><em class="sh"></em><strong></strong></span></div>
      <div class="bar bar--spin"><i class="fill"></i><span>${icon('spin')}<strong></strong></span></div><div class="bar bar--rage"><i class="fill"></i><span>${icon('burn')}Nộ</span></div><div class="sts">${'<span class="st" hidden><i></i><b></b></span>'.repeat(3)}</div></div>
      <div class="feed"><span class="feed__p"></span><b></b><em></em><em></em></div>${strip(spec)}`;
    const q = (s) => $(s, el), cells = new Map([...el.querySelectorAll('[data-pt]')].map((x) => [x.dataset.pt, { el: x, cd: x.querySelector('.pt__cd'), bd: x.querySelector('.pt__bd'), k: -1, at: 0 }])), F = { el: q('.fh__face'), at: 0, face: 1 };
    cells.set('core', F); cells.set('rival', F);
    const h = { el, side, spec, cells, last: {}, lock: q('.bar--lock .fill'), ghost: q('.ghost'), sh: q('.shield'), burn: q('.ov--burn'), psn: q('.ov--psn'), lockT: q('.bar--lock strong'), shT: q('.bar--lock .sh'), bar: q('.bar--lock'), spin: q('.bar--spin .fill'), spinT: q('.bar--spin strong'), spinB: q('.bar--spin'), rage: q('.bar--rage .fill'), rageB: q('.bar--rage'), sts: [...el.querySelectorAll('.st')].map((x) => ({ x, i: x.firstChild, b: x.lastChild })), feed: q('.feed'), fp: q('.feed__p'), fn: q('.feed > b'), fv: [...el.querySelectorAll('.feed em')], strip: q('.strip'), pics: new Map(), now: null, next: null, lit: null };
    if (side && spec.worn && this.small) { h.bar.style.setProperty('--cap', (0.93 ** 1.2) ** spec.worn); h.bar.classList.add('is-worn'); } // còn trầy: thanh khoá ngắn đi đúng phần nó đã mất
    // Hình cho dòng "vừa ra đòn" dựng và giải nén sẵn: món trên vòng, đồ khảm, bốn món thân, linh thú.
    const add = (k, src) => { const i = new Image(); i.src = src; i.alt = ''; h.pics.set(k, i); }; add('core', face); h.pics.set('rival', h.pics.get('core'));
    for (const r of spec.ring || []) { add('r' + r.at, thumb(r)); (r.in || []).forEach((x, i) => add(`i${r.at}-${i}`, thumb(x))); }
    for (const z of ['disk', 'joint', 'tip', 'launcher']) if (spec[z] && PART[spec[z].id]) add(z, thumb(spec[z]));
    return h;
  }
  /** Cỡ thẻ: vừa hết cột dưới thanh khoá; quá thấp thì xếp hai cột. Chỉ tính lúc vào trận và khi màn đổi cỡ. */
  fitCards() {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, top = this.h[0].strip.getBoundingClientRect().top || 4.5 * rem, room = this.H - top - 8;
    for (const h of this.h) { const n = Math.max(1, (h.spec.ring || []).length), two = n > 3 && room / n < 2.75 * rem, rows = two ? Math.ceil(n / 2) : n, ch = Math.floor(Math.min(4 * rem, (room - (rows - 1) * 4) / rows)); const pw = Math.round(ch * 1.14); for (const [k, v] of [['--rows', rows], ['--ch', ch + 'px'], ['--pw', pw + 'px'], ['--cw', (two ? pw * 2 + 4 : pw) + 'px']]) h.el.style.setProperty(k, v); }
  }
  /** Đo chỗ của từng ô đúng một lần; trong trận HUD đứng yên nên không phải đo lại. */
  measure() {
    this.rc.clear(); const put = (e) => { const r = e.getBoundingClientRect(); this.rc.set(e, { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, r: r.right }); };
    for (const h of this.h) { put(h.bar); put(h.spinB); put(h.fp); for (const c of h.cells.values()) put(c.el); }
    this.edge = [0, 1].map((s) => { const v = [...this.h[s].cells.values()].filter((c) => !c.face).map((c) => this.rc.get(c.el)).filter((r) => r.r > r.l); /* giải nhỏ không vẽ cột thẻ */ return v.length ? (s ? Math.min(...v.map((r) => r.l)) : Math.max(...v.map((r) => r.r))) : s ? this.W - 60 : 60; });
    { const l = this.h[0].el.getBoundingClientRect().right, r = this.h[1].el.getBoundingClientRect().left; const q = this.h[0].feed; this.gap = [l, r]; this.hole = [l, r, 40, this.h[0].el.getBoundingClientRect().bottom + 6 + q.offsetHeight + 6]; /* phần trống của màn: giữa hai bảng, mép trên giữa màn, mép dưới dòng "vừa ra đòn" */ this.root.style.setProperty('--c0', l + 'px'); this.root.style.setProperty('--c1', this.W - r + 'px'); }
    this.root.style.setProperty('--bt', Math.max(...this.h.map((h) => h.el.firstElementChild.getBoundingClientRect().bottom)) + 'px'); this.root.style.setProperty('--e0', this.edge[0] + 'px'); this.root.style.setProperty('--e1', this.W - this.edge[1] + 'px');
  }

  // ───── một trận
  bout(me, foe, seed) {
    this.lead = 0; this.turn = null;
    const m = (this.m = new Match(me, foe, seed)); if (voice.on) voice.scout(me, foe, seed);
    // Tách đòn va chạm thường khỏi đòn của nội tại linh thú, chỉ để kể ở bảng kết quả: trong lúc quật thì inHit bật, nội tại thì không.
    for (const t of m.t) { const c = t.parts.find((p) => p.slot === 'core'), f = c.ctx.dmg; t.base = 0; c.ctx.dmg = function (n, o) { const a = c.dmg; f.call(this, n, o); if (t.inHit) t.base += c.dmg - a; }; }
    return m;
  }
  /** Ai đang dẫn, tính bằng phần máu còn lại; `turn`: món (hay 'ult') của địch đã làm mình tụt lại lần cuối cùng, cho câu nói ở màn thua. */
  tide(e) { const [a, b] = this.m.t.map((t) => Math.max(0, t.lock) / t.lockMax), d = a - b; if (d > 0.06) { this.lead = 1; this.turn = null; } else if (this.lead && d < -0.03 && (e.side === 0 || e.k === 'ulthit')) { this.lead = 0; this.turn = e.k === 'ulthit' || e.ult ? 'ult' : e.part?.id || null; } }
  /** Người chơi vừa đổi chỗ món ở màn chờ: dựng lại con quay và trận, giữ nguyên địch và hạt giống. */
  async remake(me) { const id = this.runN; me = { ...me, ...byHand() }; const { seed } = this.m, foe = this.m.t[1].spec; this.view.phase = 'idle'; await this.view.load({ specs: [me, foe], arena: this.arena, calm: true }); if (id !== this.runN) return GONE; this.h[0] = this.hud(0, me); this.fitCards(); this.measure(); this.bout(me, foe, seed); this.sync(true); return this.m; }
  /** `scene`: màn ra mắt đang che (versus.js). Trận chỉ bắt đầu khi sân, ảnh và HUD đều xong, rồi màn che mở ra. */
  async run({ me, foe, seed, arena, watch, scene, cord, onStart }) {
    const id = (this.runN = (this.runN || 0) + 1), old = () => id !== this.runN; // lượt mới mở hay màn đã đóng: lượt cũ dừng ở chỗ nó đang đợi, không quay lại giành sân
    this.wipe(); if (me.bonds && !this.bd) import('./bond.js').then(({ Bond }) => { this.bd ||= new Bond(this); }).catch((e) => console.warn('mối nối', e)); if (!watch) me = { ...me, ...byHand() }; { const b = BEASTS[me.core] && me.core !== 'thep' ? me.core : 'neutral', src = art('emblem-' + b); for (const i of [this.rdy, this.tha.firstChild]) if (i.getAttribute('src') !== src) i.src = src; this.root.style.setProperty('--my', ELEMENTS[BEASTS[me.core]?.el]?.color || '#ffc640'); } this.bare = !!scene?.bare; this.small = !!scene?.near; this.watch = !!watch; this.who = [me.name, foe.name]; this.root.hidden = false; this.root.classList.add('is-wait'); this.first = [true, true]; this.ch = 0; this.chT = 0; this.chBest = 0;
    await scene?.shown; if (old()) return GONE;
    const ready = this.getView().then(async (v) => { this.view = v; v.onCue = (n) => { if (n === 'ult-hush') duck(-30, -40, 0.12 / Math.max(1, this.speed), 0.2, 0.1); }; /* lúc lao: nín tiếng chừng 0,4 giây rồi dâng lại đúng lúc trúng */ await v.load({ specs: [me, foe], arena, soon: scene?.soon, also: scene?.also, calm: !!scene }); return v; }); ready.catch(() => {});
    await new Promise((ok) => setTimeout(ok, 30)); if (old()) return GONE; this.h = [this.hud(0, me), this.hud(1, foe)]; this.fitCards(); this.measure();
    const pics = Promise.all(this.h.flatMap((h) => [...h.pics.values(), ...h.el.querySelectorAll('img')]).concat([me, foe].filter((q) => BEASTS[q.core] && q.core !== 'thep').map((q) => Object.assign(new Image(), { src: art('cutin-' + q.core) }))).map((i) => i.decode().catch(() => {}))), v = await ready; await Promise.race([pics, new Promise((ok) => setTimeout(ok, 1500))]); if (old()) return GONE;
    v.clearX = 1 - 2 * Math.max(this.edge[0], this.W - this.edge[1]) / this.W; v.hole = this.hole; this.lite = !!v.lite; this.root.classList.toggle('is-lite', this.lite);
    this.arena = arena; const m0 = this.bout(me, foe, seed);
    if (cord) m0.cord(); this.applySpeed(); this.sync(true); if (voice.on) voice.fetch(me.auto ? 'calls' : 'commentator'); await scene?.ready(); if (old()) return GONE; v.windK = 1; /* còn đợi thì con quay rung lên như đang được lên dây */ await v.settled(); if (old()) return GONE; const m = this.m; playMusic('music_battle');
    const over = new Promise((ok) => v.start(m, { countdown: false, near: scene?.near, speed: this.speed, onEvent: (e) => this.on(e), onDone: ok }));
    this.root.classList.remove('is-wait'); scene?.open(); if (voice.on) voice.begin(this); play('launch_rip'); play('launch_rip', { delay: 0.09, rate: 0.93 }); onStart?.();
    await over; this.sync(true); loopStop('s0'); loopStop('s1');
    return { ...m.result, chain: this.chBest, base: m.t.map((t) => t.base), end: m.t.map((t) => ({ lock: Math.max(0, t.lock / t.lockMax), spin: Math.max(0, Math.min(1, t.spin / 100)) })), ...(m.t.every((t) => t.state !== 'spin') && { both: m.t.map((t) => ({ st: t.state, k: Math.round((t.lock / t.lockMax + t.spin / 100) * 100) })) }) };
  }
  /** Xoá số và chữ còn treo từ trận trước. */
  wipe() { for (const n of this.nums) { n.a?.cancel(); n.t = LONG_AGO; n.d.textContent = ''; } this.bigA?.cancel(); for (const a of this.ctA || []) a.cancel(); clearTimeout(this.cutH); this.root.classList.remove('is-cut'); this.bigP = 0; this.bigT = 0; this.gt = {}; this.syT = 0; this.arcs.clear(); this.bd?.clear(); this.armed(false); this.root.classList.remove('is-ult', 'is-done'); }
  close() { if (voice.on) voice.leave(); this.runN = (this.runN || 0) + 1; this.wipe(); this.root.hidden = true; this.view?.stop?.(); this.m = null; }

  // ───── sự kiện trong trận
  on(e) {
    if (voice.on) voice.event(e);
    if (e.k === 'bondup' || e.k === 'lone') { this.bd?.[e.k === 'lone' ? 'lone' : 'up'](e); return; }
    if (e.k === 'bond') { if (!this.bd) import('./bond.js').then(({ Bond }) => { this.bd ||= new Bond(this); this.bd.show(e); }); else this.bd.show(e); return; } if (this.small && (e.k === 'dmg' || e.k === 'ulthit')) this.tide(e); if (e.k === 'dmg' && e.bond) { this.pulse(1 - e.side, e.part, 1); return; } /* số của mối nối do ui/bond.js nói, không nói hai lần */
    // Bão sự kiện: mỗi bước chỉ vẽ chừng 22 tín hiệu nhỏ, còn lại bỏ hình (luật vẫn tính đủ).
    const fr = this.m.n >> 1; if (this.frN !== fr) { this.frN = fr; this.frC = 0; } if (++this.frC > CROWD && !KEEP.test(e.k)) return;
    const S = e.side, p = S != null && this.view ? this.view.screenPos(S) : null;
    if (e.k === 'ult' && !S) this.hitK = e.x; if (e.k === 'ult') { e.first = this.first[S]; this.first[S] = false; } if (e.k === 'ulthit') { e.core = this.m.t[S].spec.core; e.el = BEASTS[e.core].el; }
    battleSound(e, p ? (p.x / this.W) * 2 - 1 : 0, this.speed);
    const h = S != null ? this.h[S] : null, O = 1 - S;
    switch (e.k) {
      case 'clash': this.pulse(0, e.pa, 0.55); this.pulse(1, e.pb, 0.55); break;
      case 'use': case 'fx': this.pulse(S, e.part, 1); this.tell(S, e.part, 'use', 0); if (S === 0) this.chain(); break;
      case 'combo': { const k = COMBOS.find((x) => 'kb-' + x.id === e.id); if (S === 0) this.chain(3); if (!this.gate('kb' + e.id + S, 2600)) break; this.say((k?.name || e.name) + '!', 'cue--top s' + S, 5, 1200); play('ui_merge', { rate: 1.15 }); break; }
      case 'ready': if (S === 0) { this.tapped = 0; if (this.m.alive) { this.armed(true); if (this.teach) this.say(W('tha_teach'), 'cue--top cue--now', 6, 2600); } } break;
      case 'counter': play('clash_heavy', { vary: 0 }); break;
      case 'late': this.say(W('late_run'), 'cue--top cue--now cue--ko', 6, 1100); play('f_gong', { vol: 0.7 }); break;
      case 'cord': this.say(W('cord'), 'cue--top cue--now cue--edge', 6, 1200); play('clash_crit', { vary: 0 }); break;
      case 'edge': this.say('ĐÚNG BÀI!', 'cue--top cue--edge', 5, 1500); break;
      case 'freeze': this.mark(S, e.part, 'is-frz', true); if (e.from) this.tell(O, e.from, 'freeze', Math.max(1, Math.round(e.t)), 's'); if (S === 1) this.chain(); break;
      case 'thaw': this.mark(S, e.part, 'is-frz', false); break;
      case 'partbreak': this.mark(S, e.part, 'is-dead', true); this.word(S, 'Vỡ món!'); break;
      case 'dmg': {
        if (e.dot) break; if (e.part && (e.hp || 0) > 0.004) { this.pulse(O, e.part, 1); this.tell(O, e.part, 'dmg', e.n); if (e.hp > 0.03) this.send(e.crit ? 'crit' : 'dmg', O, e.part, p); }
        this.hurt(e); if (this.gate('hit' + S, 220)) h.bar.animate([{ transform: 'none' }, { transform: `translateX(${S ? 4 : -4}px)` }, { transform: 'none' }], 160); break;
      }
      case 'notch': if (e.left === 1) this.say(`Khoá ${this.watch ? this.who[S] : S ? 'địch' : 'của bạn'} sắp bung!`, `cue--top cue--notch s${S}`, 4, 1100); break;
      case 'burn': case 'poison': case 'drain': if (e.part && e.n >= 0.5) { this.tell(O, e.part, e.k, e.n); if (this.gate(e.k + S, 700)) this.send(e.k, O, e.part, this.rc.get(e.k === 'drain' ? h.spinB : h.bar)); } break;
      case 'shield': if (this.bare && !this.small && e.part && e.n >= 3) { const x = this.nums[S], now = performance.now(); if (now - x.t > 500 / this.speed && this.gate('arm' + S, 600)) { x.t = now; x.v = x.hp = 0; x.open = false; x.vb = 'shield'; x.pic = this.pop?.(e.part) || ''; this.float(S, '+' + Math.round(e.n), 'arm', 1, 700); } }
      // eslint-disable-next-line no-fallthrough
      case 'charge': if (e.part && e.n >= 1) { this.tell(S, e.part, e.k, e.n); if (this.gate(e.k + S, 700)) this.send(e.k, S, e.part, this.rc.get(h.bar)); } break;
      case 'repair': if (e.part && e.n >= 1) { this.tell(S, e.part, 'heal', e.n); if (this.gate('hp' + S, 700)) this.send('heal', S, e.part, this.rc.get(h.bar)); } break;
      case 'stun': if (e.part) this.tell(O, e.part, 'stun', 0); this.word(S, 'Choáng'); break;
      case 'slow': if (e.part && this.gate('sl' + S, 900)) this.tell(O, e.part, 'slow', 0); break;
      case 'buff': { const c = this.cell(S, e.part); if (c && e.from && this.gate('bf' + S + e.part.id, 450)) { this.badge(c, e.bad); this.send(e.bad ? 'slow' : 'haste', S, e.from, this.rc.get(c.el)); this.tell(S, e.from, e.bad ? 'bad' : 'buff', 0, round(e.label)); } if (S === 0) this.chain(); break; }
      case 'stat': { const c = this.cell(S, e.part); if (c && this.gate('st' + S + e.part.id, 1500)) { this.badge(c); this.tell(S, e.part, 'stat', 0, round(e.label)); } break; }
      case 'double': this.pulse(S, e.part, 1); if (S === 0) this.chain(); break;
      case 'cling': if (this.gate('cl' + S, 2500)) this.word(S, 'Bám thành!'); break;
      case 'evade': this.word(S, 'Né'); break;
      // ba luật của tam giác kiểu (data/types.js): hất, khựng, chảy
      case 'cool': { const c = !this.small && this.cell(S, e.part), now = performance.now(); if (c?.el && !c.face && now - (c.cool || LONG_AGO) > 280) { c.cool = now; c.el.animate([{ filter: 'grayscale(1) brightness(.6)' }, { filter: 'none' }], { duration: 260, easing: 'ease-in' }); } break; } /* món bị gọi khi vừa đánh xong: ô của nó xám đi một nhịp */
      case 'douse': case 'jam': case 'melt': if (this.small) this.lessonOf(e.k, S, e.part); break;
      case 'block': this.word(S, 'Chặn'); break;
      case 'stance': this.say(`${this.watch ? this.who[S] : S ? 'Địch' : 'Bạn'} chọn đúng thế!`, `cue--top s${S}`, 3, 1000); break;
      case 'ult': {
        if (S === 0) this.armed(false);
        this.root.classList.add('is-ult'); clearTimeout(this.ulH); this.ulH = setTimeout(() => this.root.classList.remove('is-ult'), (e.first ? 2500 : 1150) / this.speed);
        this.banner(S, h.spec.core, e.first && h.spec.core !== 'thep'); break;
      }
      case 'molt': this.say('Lột xác!', `cue--top s${S}`, 3, 900); break;
      case 'ko': this.onKo?.(e); this.armed(false); this.root.classList.add('is-done'); { const lost = S === 0 && !this.watch; if (this.small && has('won_' + e.how)) this.say(lost ? W('lost_' + e.how) : e.how === 'time' ? W('won_time') : W('end_' + endOf(e)), 'cue--ko cue--small' + (lost ? ' cue--lost' : ''), 9, 1100); else this.say(W('end_' + endOf(e)), 'cue--ko' + (lost ? ' cue--lost' : ''), 9, 2600); } break;
      default:
    }
  }
  /** Mỗi loại tín hiệu tối đa một lần trong `ms`. */
  gate(k, ms) { const n = performance.now(); if (n - (this.gt[k] ?? LONG_AGO) < ms / this.speed) return false; this.gt[k] = n; return true; }
  key(p) { return !p ? '' : p.slot === 'ring' ? 'r' + p.at : p.slot === 'inlay' ? `i${p.at}-${p.host.inlays.indexOf(p)}` : p.slot; }
  /** Ô của một món. Khoá: r<cung>, i<cung>-<thứ tự khảm>, core/rival là mặt linh thú. Món thân (đĩa, khớp, mũi, bệ) không có thẻ, chỉ hiện ở dòng "vừa ra đòn". */
  cell(side, p) { return (p && this.h?.[side].cells.get(this.key(p))) || null; }
  /** Thẻ ra đòn: bật về phía sân rồi về chỗ. k < 1 là chỉ chạm nhẹ. */
  pulse(side, part, k) {
    const c = this.cell(side, part); if (!c) return; const now = performance.now(); if (now - c.at < (k < 1 ? 380 : 260) / this.speed) return; c.at = now; const to = side ? -1 : 1, z = this.lite ? 0 : 0.22 * k; // phóng to thì Chrome phải tô lại thẻ ở cỡ mới: máy yếu chỉ trượt
    c.el.animate([{ transform: 'none' }, { transform: `translateX(${to * (z ? 10 : 16) * k}px) scale(${1 + z})`, offset: 0.22, easing: 'ease-in-out' }, { transform: 'none' }], { duration: 420 / Math.sqrt(this.speed), easing: OUT });
  }
  mark(side, part, cls, on) { this.cell(side, part)?.el.classList.toggle(cls, on); }
  /** Món vừa được giúp (mũi tên lên) hay bị ghìm (mũi tên xuống). */
  badge(c, bad) { if (!c.bd) return; c.bd.classList.toggle('bad', !!bad); c.bd.animate([{ opacity: 0, transform: `translateY(${bad ? -8 : 8}px)` }, { opacity: 1, transform: 'none', offset: 0.18 }, { opacity: 1, transform: 'none', offset: 0.75 }, { opacity: 0, transform: 'none' }], 900); }
  /** Vệt bay từ món gây ra tới chỗ nhận. */
  send(kind, side, part, to) { const c = this.cell(side, part), a = this.rc.get(c ? c.el : this.h[side].fp); if (a && to) this.arcs.fly(kind, a.x, a.y, to.x, to.y, 1 / this.speed); }

  /** Dòng "vừa ra đòn" dưới thanh khoá: hình, tên món và việc nó làm. Mỗi bên một dòng, đứng ít nhất 0,7 giây; trong lúc chờ thì giữ lại tín hiệu đáng kể nhất. */
  tell(side, part, kind, n, text = '') {
    if (!part) return; const h = this.h[side], k = this.key(part), w = (WEIGHT[kind] ?? 2) + Math.min(3, n / 20);
    const add = (o) => { const x = (o.out[kind] ||= { n: 0, text }); if (kind === 'freeze') x.n = Math.max(x.n, n); else x.n += n; if (text) x.text = text; o.w = Math.max(o.w, w); o.dirty = 1; return o; };
    if (h.now?.k === k && performance.now() - h.now.t < 900) { add(h.now); return; }
    if (h.next?.k === k) add(h.next); else if (!h.next || w > h.next.w) h.next = add({ k, part, out: {}, w: 0, t: 0 });
  }
  /** Viết dòng kể, tối đa 10 lần một giây (gọi từ sync). */
  feed(h, now) {
    if (h.next && (!h.now || now - h.now.t > 700 / Math.sqrt(this.speed))) { h.now = h.next; h.next = null; h.now.t = now; h.now.fresh = h.now.dirty = 1; }
    const o = h.now; if (!o) return; if (now - o.t > 1500) { h.now = null; h.fA?.cancel(); h.lit?.classList.remove('lit'); h.lit = null; return; }
    if (!o.dirty) return; o.dirty = 0;
    if (o.fresh) {
      o.fresh = 0; const pic = h.pics.get(o.k); if (h.fp.firstChild !== pic) h.fp.replaceChildren(...(pic ? [pic] : []));
      h.fn.textContent = PART[o.part.id] ? nameOf(o.part.id, o.part.tier) : (o.k === 'rival' && RIVAL[h.spec.rival]?.trickName) || (o.k === 'core' && BEASTS[h.spec.core]?.passiveName) || o.part.def?.name || h.spec.name;
      h.fn.className = h.fn.textContent.length > 12 ? 'long' : '';
      h.fA = h.feed.animate([{ opacity: 0, transform: `translateX(${h.side ? 14 : -14}px)` }, { opacity: 1, transform: 'none' }], { duration: 130, fill: 'forwards', easing: OUT });
      h.lit?.classList.remove('lit'); h.lit = h.cells.get(o.k)?.el || null; h.lit?.classList.add('lit');
    }
    const l = Object.entries(o.out).filter(([k]) => k !== 'use').sort((a, b) => (WEIGHT[b[0]] ?? 2) - (WEIGHT[a[0]] ?? 2)).slice(0, 2);
    h.fv.forEach((e, i) => {
      const x = l[i]; if (e.hidden !== !x) e.hidden = !x; if (!x) return; const [k, v] = x, word = /^(buff|stat|bad)$/.test(k);
      if (e.dataset.k !== k) { e.dataset.k = k; e.innerHTML = (word ? '' : icon(k)) + '<b></b>'; } const t = v.n ? Math.max(1, Math.round(v.n)) + v.text : v.text; if (e.lastChild.textContent !== t) e.lastChild.textContent = t;
    });
  }

  /** Số mất khoá: mỗi con quay đúng một số, màu của phe mất, đứng về phía không có đối thủ. Đòn trong 0,45 giây cộng dồn. */
  hurt(e) {
    if (this.small) { // giải nhỏ: chỉ đòn (dồn trong nửa giây) từ 6% khoá tối đa trở lên mới có số, mỗi bên nhiều nhất một số
      const q = this.nums[e.side], now = performance.now(), max = this.m.t[e.side].lockMax; if (now - (q.w0 ?? LONG_AGO) > 500 / this.speed) { q.w0 = now; q.sum = 0; q.lit = 0; } q.sum += e.n; if (!q.lit) { if (q.sum < 0.06 * max) return; q.lit = 1; e = { ...e, n: q.sum, hp: Math.max(e.hp || 0, q.sum / max) }; }
    }
    const n = this.nums[e.side], now = performance.now(), hot = !!(e.ult || (e.crit && (e.hp || 0) > 0.04)); if (now - n.t > 450 / this.speed) { n.v = n.hp = 0; n.hot = n.open = false; n.vb = n.pic = n.up = null; }
    if (e.ult && e.side === 1 && this.tapped > 0) n.up = Math.round(((this.hitK || 1) - 1) * 100) || null; n.v += e.n; n.hp += e.hp || 0; n.hot ||= hot; const v = this.bare && (e.dot === 1 ? 'burn' : e.dot === 2 ? 'poison' : e.ult ? null : verbOf(e.part?.id)), late = v && !n.vb; if (late) { n.vb = v; n.pic = e.dot ? '' : this.pop?.(e.part) || ''; } if (n.hp < 0.006 && !n.hot) return; const t = '−' + (Math.round(n.v) || 1);
    if (n.open) { if (late) this.face(n); if (n.txt !== t) { n.txt = t; for (const x of n.d.childNodes) if (x.nodeType === 3) x.data = t; } n.d.classList.toggle('hot', n.hot); return; }
    n.open = true; n.t = now; n.txt = t; this.float(e.side, t, n.hot ? 'hot' : '', Math.min(1.8, 0.95 + Math.sqrt(n.hp) * 1.6), 750);
  }
  /** Chữ trạng thái dùng chung chỗ với số, nên không bao giờ có quá hai thứ trôi nổi trên sân. */
  word(side, t) { const n = this.nums[side], now = performance.now(); if (now < (this.bd?.till || 0) /* mối nối đang nói: chữ khác nhường, khỏi đè số của nó */ || now - n.t < 500 / this.speed || !this.gate('w' + side + t, 1100)) return; n.t = now; n.v = n.hp = 0; n.open = false; this.float(side, t, 'txt', 1, 800); }
  /** Hình món vừa làm việc, đứng ngay trước con số. */
  face(n) { n.d.insertAdjacentHTML('afterbegin', n.pic ? `<img src="${n.pic}" alt="">` : icon(ICON_OF[n.vb])); }
  float(side, t, cls, z, ms) {
    const v = this.view, n = this.nums[side]; if (!v || (this.bigP >= 8 && performance.now() < this.bigT)) return;
    const p = v.screenPos(side), q = v.screenPos(1 - side), s = Math.abs(p.x - q.x) < 6 ? (side ? 1 : -1) : Math.sign(p.x - q.x), wide = (12 + t.length * (cls === 'txt' ? 11 : 17)) * z, lo = this.edge[0] + 8 + wide / 2, hi = this.edge[1] - 8 - wide / 2;
    let x = p.x + s * (60 + wide / 2), y = p.y - 14; if (x < lo || x > hi) { x = Math.max(lo, Math.min(hi, p.x)); y = p.y - 78; if (y < 96) y = p.y + 62; } y = Math.max(100, Math.min(this.H - 40, y));
    n.d.className = `s${side} ${cls}`; n.d.textContent = t; if (n.vb && cls !== 'txt') this.face(n); if (n.up && cls !== 'txt') { n.d.insertAdjacentHTML('beforeend', `<small> +${n.up}%</small>`); n.up = null; } n.a?.cancel(); const T = (dy, k) => `translate(${x | 0}px,${(y + dy) | 0}px) translate(-50%,-50%) scale(${k.toFixed(2)})`;
    n.a = n.d.animate([{ transform: T(this.lite ? 16 : 6, this.lite ? z : z * 1.5), opacity: 1 }, { transform: T(0, z), opacity: 1, offset: 0.16 }, { transform: T(-8, z), opacity: 1, offset: 0.72 }, { transform: T(-20, z * 0.94), opacity: 0 }], { duration: ms, easing: OUT });
  }
  /** Chữ trên chỉ có khoảng giữa hai bảng khoá: tự chọn chỗ xuống dòng cho hai dòng gần bằng nhau, rồi mới thu cỡ. Đo bằng canvas nên không đụng bố cục. */
  split(t, top) {
    const g = (this.pen ||= document.createElement('canvas').getContext('2d')); g.font = this.penF ||= `100px ${getComputedStyle(this.big).fontFamily}`; const w = (s) => g.measureText(s).width / 100, room = this.gap[1] - this.gap[0] - 20, a = t.split(' '); let best = [w(t), t];
    if (best[0] * top > room) for (let i = 1; i < a.length; i++) { const l = [a.slice(0, i).join(' '), a.slice(i).join(' ')], m = Math.max(w(l[0]), w(l[1])); if (m < best[0]) best = [m, l.join('\n')]; }
    return [best[1], Math.max(15, Math.min(top, Math.floor(room / best[0])))];
  }
  /** Mũi tên màu phe bám trên đầu con quay, mỗi khung một phép dời. Lúc linh thú ra đòn và lúc phân thắng bại thì cất đi. */
  /** Nhãn dạy tam giác, mỗi lúc một cái: hất lửa (Công), khựng (Thủ, kèm ảnh món vừa bị khựng xám đi), chảy giáp (Bào). Bám trên đầu con quay liên quan. */
  lessonOf(k, side, part) { if (performance.now() < (this.bd?.till || 0) || !this.gate('les', k === 'jam' ? 1300 : 1100)) return; let [ty] = { douse: ['cong'], jam: ['thu'], melt: ['ben'] }[k]; if (typeOfTop(this.m.t[side].spec) !== ty) ty = ''; /* dấu hệ là của chủ nó; con khác hệ mà đánh được chiêu này thì chỉ để chữ */ const [img, i, b] = this.les.children, pic = k === 'jam' && this.pop?.(part); this.les.className = 'les on ty-' + ty; img.hidden = !pic; if (pic) img.src = pic; i.innerHTML = ty ? tyIcon(ty) : ''; b.textContent = W(k); this.lesS = side; if (k === 'jam') play('st_block', { vol: 0.9 }); this.les.animate([{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1.15, offset: 0.12 }, { opacity: 1, scale: 1, offset: 0.2 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: (k === 'jam' ? 1500 : 1050) / this.speed, fill: 'forwards' }).onfinish = () => { this.lesS = null; }; }
  lesTick(v) { const p = this.lesS != null && v?.markPos(this.lesS); this.les.style.visibility = p ? 'visible' : 'hidden'; if (p) this.les.style.transform = `translate(${Math.max(innerWidth * 0.14, Math.min(innerWidth * 0.86, p.x)).toFixed(1)}px,${Math.max(innerHeight * 0.23, p.y).toFixed(1)}px) translate(-50%,${this.lesS === 0 && this.live ? -210 : -115}%)`; }
  marks() {
    const v = this.view, live = v && v.match === this.m && v.phase === 'fight' && !v.stageBusy?.();
    for (let i = 0; i < 2; i++) {
      const k = this.mk[i], p = live && v.markPos(i), on = p ? 1 : 0; if (k.on !== on) { k.on = on; k.e.style.opacity = on; } if (!on) continue;
      const x = Math.max(this.edge[0] + 16, Math.min(this.edge[1] - 16, p.x)), lo = x < this.gap[0] + 12 || x > this.gap[1] - 12 ? 112 : 24, y = Math.max(lo, Math.min(this.H - 14, p.y)); k.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)${p.y < lo - 30 ? ' rotate(180deg)' : ''}`;
    }
  }
  /** Chữ lớn: cả màn mỗi lúc một chữ. Chữ quan trọng hơn thay chữ đang đứng, chữ kém hơn thì thôi. */
  /** Dải tên chiêu, nhịp mở màn của chiêu cuối: mắt linh thú và tên chiêu trong một dải chéo ngay dưới hai thanh khoá. Lướt vào từ phía người tung, đứng, rồi quất đi theo hướng đòn; sim đứng yên đúng chừng ấy (beasts.js). full: lần đầu trong trận; các lần sau là dải mảnh chỉ có tên. */
  /** full: dải mắt chéo suốt màn, tên chiêu thật lớn, hết giờ là cắt thẳng (không trôi ra). Lần sau: dải mảnh chỉ có đôi mắt. Bên địch soi gương. */
  banner(S, core, full) {
    const d = this.ct, [k, box, b] = d.children, [w, l0, l1] = box.children, im = w.firstElementChild, T = banTime(full, this.speed) * 1000, port = this.W < this.H, bh = Math.round(full ? (port ? Math.min(this.H * 0.42, this.W * 0.86) : this.H * 0.6) : Math.min(this.H * 0.17, this.W * 0.24)), t = BEASTS[core].ultName, name = art('cutin-' + core);
    d.className = `ct s${S}${full ? '' : ' is-slim'}`; d.style.setProperty('--el', ELEMENTS[BEASTS[core].el]?.color || '#c9d6ea'); d.style.setProperty('--bh', bh + 'px'); this.root.classList.toggle('is-cut', !!full); clearTimeout(this.cutH); this.cutH = setTimeout(() => this.root.classList.remove('is-cut'), T); im.hidden = core === 'thep'; if (!im.hidden && im.getAttribute('src') !== name) im.src = name;
    b.textContent = t; const g = (this.pen ||= document.createElement('canvas').getContext('2d')); g.font = this.penF ||= `100px ${getComputedStyle(this.big).fontFamily}`; b.style.fontSize = Math.min(full ? this.H * 0.16 : bh * 0.36, (this.W * (full ? 0.8 : 0.42)) / (g.measureText(t).width / 100)) + 'px';
    for (const a of this.ctA || []) a.cancel(); const o = Math.min(0.4, (full ? 170 : 80) / (T * this.speed || 1)), line = o * 0.35, ease = 'cubic-bezier(.1,.8,.3,1)', an = (e, kf, x = {}) => e.animate(kf, { duration: T, fill: 'none', ...x }), half = bh / 2;
    this.ctA = [an(d, [{ opacity: 1 }, { opacity: 1 }]), an(k, [{ opacity: 0 }, { opacity: 1, offset: o }, { opacity: 1 }]),
      an(w, [{ clipPath: 'inset(50% 0 50% 0)' }, { clipPath: 'inset(50% 0 50% 0)', offset: line, easing: ease }, { clipPath: 'inset(0 0 0 0)', offset: o }, { clipPath: 'inset(0 0 0 0)' }]),
      ...[l0, l1].map((l, i) => an(l, [{ transform: 'translateY(0) scaleX(0)', easing: 'ease-out' }, { transform: 'translateY(0) scaleX(1)', offset: line, easing: ease }, { transform: `translateY(${i ? half : -half}px) scaleX(1)`, offset: o }, { transform: `translateY(${i ? half : -half}px) scaleX(1)` }])),
      an(im, [{ transform: `scale(${S ? -1.16 : 1.16},1.16)`, easing: 'cubic-bezier(.1,.7,.4,1)' }, { transform: `scale(${S ? -1.02 : 1.02},1.02)` }]),
      an(b, [{ transform: `translateX(${S ? 60 : -60}%)`, opacity: 0 }, { transform: `translateX(${S ? 60 : -60}%)`, opacity: 0, offset: line, easing: ease }, { transform: 'translateX(0)', opacity: 1, offset: o * 1.35 }, { transform: `translateX(${S ? -1.5 : 1.5}%)`, opacity: 1 }])];
    for (const n of this.nums) n.a?.cancel();
  }
  say(t, cls, pri, ms, core) {
    if (!this.m) return; const now = performance.now(); if (pri < 8 && now < (this.bd?.till || 0)) return; /* mối nối đang nói thì câu khác nhường */ if (now < this.bigT && pri < this.bigP) return; this.bigP = pri; this.bigT = now + ms; const b = this.big; b.className = cls; const sm = /cue--small/.test(cls), fit = (sm || /cue--(top|ult)/.test(cls)) && this.split(sm ? t.replace(/ /g, '\u00a0') : t, (sm ? 52 : /edge|ult/.test(cls) ? 28 : 22) * Math.max(1, Math.min(2.2, this.H / 500))); b.textContent = fit ? fit[0] : t; b.style.fontSize = fit ? fit[1] + 'px' : ''; if (core) b.style.setProperty('--el', ELEMENTS[BEASTS[core].el].color);
    if (pri >= 8) for (const n of this.nums) n.a?.cancel(); const R = ' rotate(-4deg)';
    const K = pri === 9 ? [{ transform: 'scale(1.7)' + R, opacity: 0 }, { transform: 'scale(.95)' + R, opacity: 1, offset: 0.07 }, { transform: 'scale(1)' + R, opacity: 1, offset: 0.12 }, { transform: 'scale(1.03)' + R, opacity: 1, offset: 0.88 }, { transform: 'scale(1.06)' + R, opacity: 0 }]
      : pri === 8 ? [{ transform: 'translateX(-4%)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.08 }, { transform: 'none', opacity: 1, offset: 0.86 }, { transform: 'translateX(4%)', opacity: 0 }] /* chỉ xê dịch chút ít: trượt xa là đè lên số khoá hai bên */
        : [{ transform: this.lite ? 'translateY(-14px)' : 'scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.12 }, { transform: 'none', opacity: 1, offset: 0.8 }, { transform: 'none', opacity: 0 }];
    this.bigA?.cancel(); this.bigA = b.animate(K, { duration: ms, easing: 'ease-out' });
  }
  /** Chuỗi liên hoàn: các món của bạn nối nhau ra đòn trong 0,9 giây. Chỉ báo ở mốc 10, 25, 40; tiếng cao dần. */
  chain(w = 1) {
    const now = performance.now(), gap = now - this.chT; if (w === 1 && gap < 85 / this.speed) return; // đòn dồn cùng lúc tính một, con số mới có nghĩa
    const was = gap < 900 / this.speed ? this.ch : 0, n = (this.ch = was + w); this.chT = now; if (n > this.chBest) this.chBest = n; if (n < 10) return;
    const hit = [40, 25, 10].find((x) => n >= x && was < x); if (hit) this.say(`Liên hoàn x${hit}`, 'cue--top s0', 2, 1000); if (n % 3 === 0) play('ui_snap', { vol: 0.35, rate: Math.min(2, 0.9 + n * 0.03) });
  }

  /** Gọi mỗi khung nhưng chỉ làm 10 lần một giây: đọc trạng thái trận, đổi transform của thanh và hồi chiêu. */
  sync(force) {
    const m = this.m; if (!m) return; this.marks(); if (this.small) this.lesTick(this.view); if (this.live) this.aimTick(); const now = performance.now(); if (!force && now - this.syT < TICK) return; this.syT = now; if (voice.on) voice.tick();
    const live = this.view?.match === m; // sim chạy trước hình 0,35 giây: thanh đọc theo lúc đang hiện, kẻo khoá tụt trước cú đánh
    for (const t of m.t) {
      const s = live ? this.view.hud(t.side) : t, h = this.h[t.side], L = h.last, set = (k, v, fn) => { if (force || L[k] !== v) { L[k] = v; fn(v); } }, lk = Math.max(0, Math.min(1, s.lock / s.lockMax));
      set('lk', Math.round(lk * 300), (v) => { h.lock.style.transform = h.ghost.style.transform = `scaleX(${v / 300})`; });
      set('ln', Math.max(0, Math.ceil(s.lock)), (v) => { h.lockT.textContent = v; }); set('sn', s.shield >= 1 ? Math.round(s.shield) : 0, (v) => { h.shT.textContent = v ? '+' + v : ''; });
      set('sh', Math.round(Math.min(1, s.shield / s.lockMax) * 100), (v) => { h.sh.style.transform = `scaleX(${v / 100})`; });
      // Phần khoá sắp mất vì Nung (cam) và Độc (xanh) vẽ thẳng ở đuôi thanh.
      const bn = Math.min(lk, s.burn * 2.4 * (1 + (t.burnSrc?.mods.burnAmp || 0)) / s.lockMax), ps = Math.min(lk - bn, t.poison * 1.5 / s.lockMax), d = t.side ? -100 : 100, at = (x, w) => (w < 0.004 ? 'scaleX(0)' : `translateX(${Math.round(x * d)}%) scaleX(${w.toFixed(2)})`);
      set('bn', at(lk - bn, bn), (v) => { h.burn.style.transform = v; }); set('ps', at(lk - bn - ps, ps), (v) => { h.psn.style.transform = v; });
      set('sp', Math.round(s.spin), (v) => { h.spin.style.transform = `scaleX(${Math.min(1, v / 100)})`; h.spinT.textContent = v + '%'; }); set('lo', s.spin < 30, (v) => h.el.classList.toggle('is-low', v));
      set('en', Math.round(s.energy / 2), (v) => { h.rage.style.transform = `scaleX(${v / 50})`; }); set('fu', s.energy > 88, (v) => h.rageB.classList.toggle('is-full', v)); set('sl', t.slow > 0, (v) => h.strip.classList.toggle('is-slow', v));
      const st = [s.stun > 0 && ['stun', ''], t.slow > 0 && ['slow', ''], s.burn >= 0.5 && ['burn', Math.max(1, Math.round(s.burn))], t.poison >= 0.5 && ['poison', Math.max(1, Math.round(t.poison))], s.charge >= 1 && ['charge', Math.round(s.charge)], t.regen >= 0.5 && ['heal', '+' + Math.round(t.regen)], t.ghost > 0 && ['evade', '']].filter(Boolean);
      for (let i = 0; i < 3; i++) { const x = st[i], q = h.sts[i]; set('s' + i, x ? x[0] : '', (v) => { q.x.hidden = !v; if (v) { q.i.innerHTML = icon(v); q.x.dataset.k = v; } }); if (x) set('v' + i, x[1], (v) => { q.b.textContent = v; }); }
      for (const p of t.parts) {
        const c = this.cell(t.side, p); if (!c || c.face) continue; if (c.cd && p.cd) { const k = Math.round(Math.min(1, p.cdT / p.cd) * 25); if (c.k !== k) { c.k = k; c.cd.style.transform = `translateY(${-k * 4}%)`; } }
        if ((p.dead || p.ammo === 0) !== !!c.dead) { c.dead = !c.dead; c.el.classList.toggle('is-dead', c.dead); }
      }
      this.feed(h, now);
      if (t.state === 'spin' && !m.over) loopSet('s' + t.side, 'spin', { vol: (0.25 + 0.75 * t.spin / 100) * 0.8, rate: Math.min(1.35, 0.45 + 0.9 * t.spin / 100) * (t.side ? 0.93 : 1) }); else loopStop('s' + t.side);
    }
  }
}
export { resonance, art, duck };
