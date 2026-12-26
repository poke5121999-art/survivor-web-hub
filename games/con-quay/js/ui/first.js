// Mấy phút đầu của người mới (giải 1): vào là quay, thắng thì món của địch văng ra, chạm là lắp vào con quay của mình, đánh tiếp.
// Mỗi màn đúng một việc màu vàng; tính năng chưa mở thì không vẽ. Diễn lắp ráp ở view/bolt.js, luật ở run/lrun.js, giải ở run/league.js.
import { Bolt } from '../view/bolt.js';
import { verbOf, ICON_OF, linksOf } from '../data/verbs.js';
import { valueOf } from '../data/value.js';
import { sucTop, sucOf } from '../run/suc.js';
import { sellOf } from '../run/run.js';
import { LEAGUES, leagueName, promote, ARENA } from '../run/league.js';
import { w as t, has } from '../data/words.js';
import { nick, LRun } from '../run/lrun.js';
import { BEASTS, RIVAL } from '../data/beasts.js';
import { PART } from '../data/parts.js';
import { ICON, art, esc, em } from './widgets.js';
import { icon } from './brief.js';
import { play, playMusic, unlock } from '../audio.js';
import { Cord } from './cord.js';
import { Keo, Tug } from './keo.js';
import { Demo } from './demo.js';
import { Scout } from './scout.js';
import { tyIcon, triangle } from './types.js';
import { typeOf, typeOfTop, BEATS } from '../data/types.js';

const nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), raf = () => Promise.race([new Promise((ok) => requestAnimationFrame(ok)), nap(120)]);
/** Chỗ treo món rớt theo số món, phần của màn. */
const SPOT = { 1: [[0.735, 0.355]], 2: [[0.63, 0.4], [0.85, 0.4]], 3: [[0.555, 0.4], [0.73, 0.4], [0.905, 0.4]] };
const SPOTP = { 1: [[0.74, 0.42]], 2: [[0.625, 0.53], [0.855, 0.53]], 3: [[0.555, 0.53], [0.73, 0.53], [0.905, 0.53]] }, spot = (n) => (PC() ? SPOTP : SPOT)[n];

/** Màn máy tính: chỗ rộng, có chuột, hình to hơn và rê vào đâu hiện ra đó. */
const PC = () => innerWidth >= 1200 && innerHeight >= 600;
/** Từ món thứ ba (máy tính: thứ hai), còn từ hai lỗ thì mọi lỗ trống đều lộ ra. */
const s2 = (run) => run.s.ring.length > (PC() ? 0 : 1) && run.free.length > 1;
/** Một đơn vị: 1 ở màn 800x360, lớn dần theo màn. CSS dùng cùng công thức (--r). */
const U = () => Math.min(innerHeight / 360, innerWidth / 800);
/** Nhãn dưới món: biểu tượng, động từ, con số. Món trùng thì ghi số sau khi ghép. */
/** Tên con quay cuối giải theo động từ gây nhiều nhất. */
const EL_OF = { burn: 'lua', poison: 'doc', shield: 'dat', cut: 'gio', ram: 'thep', freeze: 'bang', zap: 'set_' };
/** Trùm đứng cuối mỗi giải, hiện thành bóng đen trên con đường ở màn hết giải. */
const BOSS = { 1: 'enc-rival-boss-teddy', 2: 'enc-rival-boss-fridge', 3: 'enc-rival-boss-jack-box', 4: 'enc-rival-kraken', 5: 'enc-rival-volcano' };
const DOES = { shield: 'shield', cut: 'dmg', big: 'heavy', evade: 'evade', thorn: 'struck', boom: 'burn', crit: 'crit', stay: 'spin', burn: 'burn', freeze: 'freeze', reach: 'push' };
let LGN = 1; /* giải đang chơi: con số dưới món là máu nó đáng trong một trận 10 giây ở giải này (data/value.js) */
const verbNum = (it) => valueOf(it, it.tier || 0, LGN);
const tagOf = (it, own) => { const v = verbOf(it.id), up = own && { ...own, tier: Math.min(3, own.tier === it.tier ? own.tier + 1 : it.tier) }; return `<em class="ty-${typeOf(it.id)}">${tyIcon(typeOf(it.id))}<i>${t('v_' + v)}</i>${own ? `<s>${fm(verbNum(own))}</s><u>${fm(verbNum(up))}</u>` : `<b>${fm(verbNum(it))}</b>`}</em>`; }, fm = (n) => String(n).replace('.', ',');
/** Tựa "Trận vừa rồi" chỉ có ở phiếu đầu tiên của người chơi. */
const raw0 = (F) => F.meta.rc && F.meta.rc !== F.run.s.seed + ':' + F.run.s.hist.length;
export class First {
  /** d: { app, shop, fight, getView, go, layout, save, saveMeta, meta, opts, over(lg) } do main.js đưa. */
  constructor(d) {
    Object.assign(this, d); this.on = false; this.pays = 0; const el = (this.el = document.createElement('div')); el.id = 'first'; el.hidden = true;
    el.innerHTML = `<div class="ft__bg"></div><div class="ft__halo"></div><div class="ft__c"></div><i class="ft__fl"></i><i class="ft__hole"></i><div class="ft__slots">${'<i><b></b></i>'.repeat(6)}</div><b class="ft__lk"></b><div class="ft__s ft__s--me"><small>${t('power')}</small><b></b></div><div class="ft__s ft__s--foe"><em></em></div><div class="ft__keo"></div><div class="ft__nx"></div><div class="ft__demo"></div><b class="ft__nm"></b><div class="ft__tri"></div><p class="ft__bb"></p><div class="ft__tip"></div><h2 class="ft__t"></h2><p class="ft__say"></p><div class="ft__hp"></div><div class="ft__gold">${ICON.gold}<b></b></div><button class="ft__sell"></button><button class="ft__flip"></button><div class="ft__items"></div><div class="ft__end"></div><button class="ft__m" aria-label="${t('menu')}">${ICON.menu}</button><button class="ft__mv" ><b>${t('move')}</b></button><button class="ft__go"><b></b></button>`; this.app.append(el);
    const $ = (q) => el.querySelector(q); this.stage = $('.ft__c'); this.haloEl = $('.ft__halo'); this.bgEl = $('.ft__bg'); this.flash = $('.ft__fl'); this.holeEl = $('.ft__hole'); this.meEl = $('.ft__s--me'); this.foeEl = $('.ft__s--foe'); this.tEl = $('.ft__t'); this.itEl = $('.ft__items'); this.endEl = $('.ft__end'); this.hpEl = $('.ft__hp'); this.goldEl = $('.ft__gold'); this.sellEl = $('.ft__sell'); this.flEl = $('.ft__flip'); this.goEl = $('.ft__go'); Cord.skin(this.goEl); this.cord = new Cord((k) => { if (this.fight.view) this.fight.view.windK = k; }); this.mEl = $('.ft__m'); this.slEl = $('.ft__slots'); this.lkEl = $('.ft__lk'); this.tipEl = $('.ft__tip'); this.keoEl = $('.ft__keo'); this.nxEl = $('.ft__nx'); this.demo = new Demo($('.ft__demo')); this.nmEl = $('.ft__nm'); this.triEl = $('.ft__tri'); this.bbEl = $('.ft__bb'); this.keo = new Keo(); this.scout = new Scout(); this.tug = new Tug(this.keoEl); this.mvEl = $('.ft__mv'); this.syEl = $('.ft__say'); this.pics = new Map(); this.fight.pop = (p) => this.pics.get(p.id + '|' + (p.tier || 0)); this.mEl.addEventListener('click', () => { play('ui_click'); this.settings(); });
    this.bolt = new Bolt(this.shop, { reduce: () => this.opts.reduce, onHit: () => this.count(), onFlash: (k, p, c) => { this.flash.style.setProperty('--c', c || '#ffd98a'); this.flash.style.left = p.x + 'px'; this.flash.style.top = p.y + 'px'; this.flash.animate([{ opacity: Math.min(0.95, 0.75 * k), transform: 'translate(-50%,-50%) scale(.5)' }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.25)' }], { duration: this.opts.reduce ? 160 : 320, easing: 'ease-out' }); } });
    el.addEventListener('pointerdown', (e) => this.down(e)); el.addEventListener('pointermove', (e) => this.move(e)); for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, (e) => this.up(e));
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); const m = this.shopOn && this.answer && this.wornAt(e.clientX, e.clientY); if (m) { this.sellUid = m.uid; this.answer('sell'); } }); addEventListener('keydown', (e) => this.key(e)); addEventListener('keyup', (e) => { if (this.cord.btn && (e.key === 'Enter' || e.key === ' ')) { this.pull(); this.answer?.('go'); e.preventDefault(); } });
    addEventListener('resize', () => { if (this.bolt.on) this.bolt.size(); });
  }
  /** Bắt đầu hoặc chơi tiếp một lượt của giải nhỏ. Chạy tới hết lượt. */
  async play(run) {
    this.run = run; LGN = run.s.lg; this.on = true; this.el.hidden = false; this.el.className = 'is-dark'; this.app.dataset.lg = run.s.lg; document.documentElement.classList.add('box-up'); this.show(); this.go('fight'); playMusic('music_shop'); this.last = null;
    try { if (run.s.lg > 1 && !run.s.met) await this.intro(); for (;;) { const k = run.s.phase.kind; if (k === 'fight') await this.duel(); else if (k === 'parts') await this.loot(); else if (k === 'shop') await this.stall(); else break; } await this.end(); } catch (e) { console.error(e); this.close(); throw e; }
  }
  /** Giải 3 trở lên chơi ở màn xưởng: chỉ mượn màn ra mắt linh thú và màn hết giải. */
  _take(run) { this.run = run; LGN = run.s.lg; this.on = true; this.el.hidden = false; this.el.className = 'is-dark'; document.documentElement.classList.add('box-up'); this.show(); this.go('fight'); }
  async reveal(run) { this._take(run); await this.intro(t('set')); this.close(); }
  finale(run) { this._take(run); return this.end(); }
  /** Ráp giáp trước trận ở giải 3, 4: sân dựng phía sau trong lúc các món bay vào con quay, xong thì lao thẳng xuống sân. Cùng khuôn với màn ra mắt (versus.js). */
  armor(run) {
    this.run = run; this.on = true; this.el.hidden = false; this.el.className = 'is-stage'; this.hole = null; this.show(); const b = this.bolt; Object.assign(b.g, { u: 0.5, v: 0.5, d: 4.6, pitch: 0.5 }); b.rev = 0; b.enter(this.stage, this.topSpec()); b.look(null); const done = b.parade(this.topSpec()).then(() => { b.rev = 1; });
    return { near: 1, shown: raf(), cover: nap(220), open() {}, ready: async () => { await done; const v = this.fight.view; v.stand(this.fight.m); const s = v.S[0]; s.group.visible = s.visible = false; await raf(); await raf(); const q = v.screenPos(0); this.el.classList.add('is-open'); await b.drop({ x: q.x, y: q.y + this.lift(v), r: this.rad(v, 0), pitch: v.c.pitch }); s.group.visible = s.visible = true; play('landing', { vol: 0.7 }); this.close(); await nap(120); } };
  }
  /** Bỏ ngang (Mở hết, về màn chờ): vòng chơi đang đợi ở đâu thì đứng luôn ở đó. */
  quit() { if (!this.on) return; this.answer = null; this.items = []; if (this.fight.view) this.fight.close(); this.close(); }
  close() { this.on = false; this.lit1(); this.bolt.leave(); this.el.hidden = true; delete this.app.dataset.lg; document.documentElement.classList.remove('box-up'); }
  /** Sân hoặc bàn lắp đã lên hình: bỏ màn lên dây cót. */
  lit1() { const b = document.getElementById('boot'); if (b) { b.style.transition = 'opacity .25s'; b.style.opacity = 0; b.style.pointerEvents = 'none'; setTimeout(() => b.remove(), 280); } }
  /** Hiện đúng những mảnh được kể tên, còn lại coi như không có. */
  show(...l) { this.vis = l; for (const [k, e] of Object.entries({ hole: this.holeEl, me: this.meEl, foe: this.foeEl, title: this.tEl, items: this.itEl, end: this.endEl, go: this.goEl, menu: this.mEl, hp: this.hpEl, gold: this.goldEl, sell: this.sellEl, flip: this.flEl, slots: this.slEl, move: this.mvEl, say: this.syEl, keo: this.keoEl, next: this.nxEl, name: this.nmEl, brag: this.bbEl, tri: this.triEl })) e.classList.toggle('on', l.includes(k)); this.peek(null); this.tip(null); this.demo.play(null); this.touchT = this.t || 0; if (this.focus != null && !this.picks().includes(this.focus)) this.focusOn(null); else if (this.focus != null) this.focusOn(this.focus, this.el.classList.contains('is-pad')); }
  /** Đợi người chơi: trả thứ được chạm. Nút, món, lỗ sáng, chỗ trống đều gọi vào đây. */
  wait(any = false) { this.any = any; return new Promise((ok) => { this.answer = (v) => { this.answer = null; this.any = false; ok(v); }; }); }

  // ───── tiêu điểm: mỗi màn đúng một thứ đang được chọn và một nút làm. Bàn phím dùng ngay; tay cầm sau này chỉ cần gọi step(), press(), back().
  /** Những thứ chọn được lúc này, theo thứ tự từ trái sang: số là món thứ mấy, còn lại là tên nút. */
  picks() { const l = this.vis?.includes('items') ? this.items.map((p, i) => (p.gone || this.itEl.children[i]?.hidden ? -1 : i)).filter((i) => i >= 0) : []; if (this.vis?.includes('sell')) l.unshift('sell'); if (this.vis?.includes('flip')) l.push('flip'); if (this.vis?.includes('go')) l.push('go'); return l; }
  focusOn(v, pad = true) { this.focus = v; this.el.classList.toggle('is-pad', pad && v != null); for (const [k, e] of [['go', this.goEl], ['sell', this.sellEl], ['flip', this.flEl]]) e.classList.toggle('is-f', v === k); [...this.itEl.children].forEach((e, i) => e.classList.toggle('is-f', v === i)); if (typeof v === 'number') this.peek(v); else if (v) this.peek(null); }
  /** Đang ngắm món thứ i: mọi lỗ trống sáng lên, lỗ nào thành mối thì hiện luôn tên mối. Rời chuột sang con quay vẫn giữ, để bấm thẳng vào lỗ. */
  peek(i) { this.lastPeek = i; const it = i != null && this.vis.includes('items') && !this.placing && !this.items[i]?.gone ? this.wares?.[i] : null, on = !!it && this.holes?.length > 0 && !this.run.heir(it); if (this.vis.includes('tri')) this.tri(it || null); this.peekI = on ? i : null; this.slotL = on ? this.holes : null; if (on) { this.slots(it); this.preview(it, this.run.bestHole(it)); } else if (this.pvA != null && !this.placing) { this.pvA = null; this.bolt.setLinks(linksOf(this.run.s.ring)); } this.slEl.classList.toggle('on', on || this.vis.includes('slots')); this.el.classList.toggle('is-peek', on); if (!this.placing && !this.sorting) this.bolt.still = on ? 1 : 0; }
  /** Món này đặt vào lỗ tốt nhất thì thành mối gì (chìa khoá của màn diễn nhỏ), hoặc null. */
  willLink(it) { if (!it || this.run.heir(it)) return null; const a = this.run.bestHole(it); return a == null ? null : this.run.linksAt(it, a)[0] || null; }
  /** Vẽ thử mối nối nếu món nằm ở lỗ `a`: vạch sáng bắc sang món bên cạnh, hai món cùng diễn việc của mình. */
  preview(it, a) { if (this.pvA === a && this.pvI === it) return; this.pvA = a; this.pvI = it; const l = linksOf([...this.run.s.ring, { id: it.id, at: a }]); this.bolt.setLinks(l); const k = l.find((x) => x.a === a || x.b === a), o = k && this.run.s.ring.find((x) => x.at === (k.a === a ? k.b : k.a)); if (o) { this.bolt.performAt(verbOf(o.id), o.at, 0.6); this.bolt.performAt(verbOf(it.id), a, 0.6); } }
  /** Hai con quay nhỏ diễn cho hiểu. key null: cất. */
  act1(key) { const f = this.run.nextFoe || this.run.s.phase.foe; this.demo.play(key, art('emblem-' + this.run.s.beast), art(f?.rival ? RIVAL[f.rival].art : 'emblem-neutral')); }
  /** Rê chuột vào món đang đeo: hiện tên, việc của nó và con số; ở sạp thì thêm giá bán lại. */
  tip(at) { if (at === this.tipA) return; this.tipA = at; const r = at == null ? null : this.run.s.ring.find((x) => x.at === at); this.tipEl.classList.toggle('on', !!r); if (!r) { this.tipEl.textContent = ''; return; } this.tipEl.className = 'ft__tip on el-' + PART[r.id].el; this.tipEl.innerHTML = `${esc(nick(r.id))}${tagOf(r)}${this.shopOn ? `<small>${ICON.gold}+${sellOf(r)}</small>` : ''}`; play('ui_click', { vol: 0.2, rate: 1.4 }); this.bolt.performAt(verbOf(r.id), at, 0.7); }
  step(d) { const l = this.picks(); if (!l.length) return; const i = l.indexOf(this.focus); this.focusOn(l[i < 0 ? (d > 0 ? 0 : l.length - 1) : (i + d + l.length) % l.length]); this.touchT = this.t; play('ui_click', { vol: 0.5 }); }
  press() { unlock(); if (this.bolt.busy) return this.bolt.skip(); if (!this.answer) return; if (this.any) return this.answer('go'); const l = this.picks(), f = l.includes(this.focus) ? this.focus : l.includes('go') ? 'go' : l[0]; if (f == null) return; if (f === 'go') play('ui_click'); this.answer(f); }
  back() { if (this.placing && this.items?.length) { const i = this.items.findIndex((q) => !q.off); return this.answer?.(i); } if (this.vis.includes('sell')) { this.sellUid = 0; this.ui(); } else if (this.vis.includes('menu')) this.settings(); }
  key(e) {
    if (!this.on || e.repeat || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || document.querySelector('#modal:not([hidden])')) return; const k = e.key;
    if ((k === 'Enter' || k === ' ') && this.stand && this.answer) { this.goEl.classList.remove('is-breathe'); this.cord.start(this.goEl); } else if (k === 'Enter' || k === ' ') this.press(); else if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'd') this.step(1); else if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'a') this.step(-1); else if (k === 'Escape') this.back(); else if (/^[1-3]$/.test(k) && this.picks().includes(k - 1)) { if (this.answer && !this.bolt.busy) this.answer(k - 1); } else return; e.preventDefault(); e.stopPropagation();
  }
  /** Chuột rê qua: món dưới con trỏ sáng lên và lỗ của nó nháy; con quay hiện bàn tay nắm. */
  hover(e) { const i = e.target.closest?.('[data-i]')?.dataset.i, v = i != null ? +i : e.target.closest?.('.ft__go') ? 'go' : e.target.closest?.('.ft__flip') ? 'flip' : null; if (v !== this.focus) { this.focusOn(v, false); if (typeof v === 'number') play('ui_click', { vol: 0.25, rate: 1.3 }); } if (v != null) this.touchT = this.t; const b = this.bolt, w = v == null && b.on && !b.busy && this.answer && !this.placing && this.held == null && (this.sorting || this.vis.includes('items')) ? this.wornAt(e.clientX, e.clientY) : null; this.tip(w ? w.at : null); const dk = e.target.closest?.('[data-act]')?.dataset.act; const it = this.placing ? this.items.find((q) => !q.off)?.it : this.slotL && this.wares?.[this.peekI]; let lk = null; if (it && v == null && b.on) { const a = this.slotAt(e.clientX, e.clientY, 50); if (a != null) { this.preview(it, a); lk = this.run.linksAt(it, a)[0]; } [...this.slEl.children].forEach((x, i) => x.classList.toggle('is-h', a != null && (this.slotL || this.holes)[i] === a)); } this.act1(dk || lk || (typeof v === 'number' && this.answer ? this.willLink(this.items[v]?.it) || verbOf(this.items[v]?.it.id) : null) || (w && !this.sorting ? verbOf(this.run.s.ring.find((x) => x.at === w.at)?.id) : null)); }

  // ───── ngón tay, chuột
  down(e) {
    if (e.button > 0 || e.target.closest('.ft__m')) return;
    unlock(); if (this.fight.live && this.fight.unleash()) return; /* lớp này nằm trên màn trận: Nộ đầy thì chạm đâu cũng là THẢ! */ this.touchT = this.t; this.now0 = e.timeStamp; const b = this.bolt; if (b.busy) { this.eat = 1; b.skip(); return; } this.eat = 0; this.p0 = [e.clientX, e.clientY]; this.lx = e.clientX;
    if (this.stand && e.target.closest('.ft__go')) { this.goEl.classList.remove('is-breathe'); this.cord.start(this.goEl); this.el.setPointerCapture?.(e.pointerId); } const i = e.target.closest('[data-i]')?.dataset.i; if (i != null) { this.dragI = +i; return; } if (this.sorting && !e.target.closest('.ft__go')) { const a = this.slotAt(e.clientX, e.clientY, 60); if (a != null) { if (this.run.s.ring.some((x) => x.at === a) && this.held == null) this.lift1(a, e.clientX, e.clientY); else this.tapAt = a; return; } } if (b.on && !e.target.closest('.ft__go,.ft__sell,.ft__flip') && !this.any) { this.spin = 1; b.grab(); this.el.setPointerCapture?.(e.pointerId); }
  }
  move(e) {
    if (this.p0 && this.sorting && this.held != null && this.ghost) { this.ghost.drag = { x: e.clientX, y: e.clientY }; this.slide = Math.hypot(e.clientX - this.p0[0], e.clientY - this.p0[1]) > 14 * U(); this.tryAt(this.slide ? this.slotAt(e.clientX, e.clientY, 90) : null); return; }
    if (!this.p0) { if (e.pointerType === 'mouse') this.hover(e); return; } const dx = e.clientX - this.p0[0], dy = e.clientY - this.p0[1]; if (this.dragI != null) { if (Math.hypot(dx, dy) > 9) { const p = this.items[this.dragI]; if (p) { if (!p.drag) { this.peek(this.dragI); this.tip(null); } p.drag = { x: e.clientX, y: e.clientY }; this.itEl.classList.add('is-drag'); } } return; }
    if (this.spin) { this.bolt.turn(e.clientX - this.lx, e.timeStamp); this.lx = e.clientX; }
  }
  up(e) {
    if (this.eat) { this.eat = 0; return; } if (!this.p0) return; const dist = Math.hypot(e.clientX - this.p0[0], e.clientY - this.p0[1]), i = this.dragI; this.p0 = null; this.dragI = null; this.itEl.classList.remove('is-drag');
    if (this.sorting && !e.target.closest('.ft__go')) { const a = this.slotAt(e.clientX, e.clientY, 90); if (this.held != null && (this.slide || this.tapAt != null)) { const from = this.held; this.slide = false; this.tapAt = null; this.answer?.({ from, to: a ?? from }); } else this.tapAt = null; if (this.ghost && this.held != null) this.ghost.drag = null; if (this.spin) { this.spin = 0; this.bolt.fling(); } return; }
    if (this.slotL && i == null && dist < 14 * U()) { const a = this.slotAt(e.clientX, e.clientY, 62); if (a != null) { this.spin = 0; this.bolt.finger = null; this.dropAt = a; return this.answer?.(this.peekI); } }
    if (this.vis.includes('slots') && i == null && dist < 14 * U()) { const a = this.slotAt(e.clientX, e.clientY, 62); if (a != null && this.holes?.includes(a)) { this.spin = 0; this.bolt.finger = null; return this.answer?.({ at: a }); } }
    if (i != null) { const p = this.items[i], dr = p?.drag; if (p) p.drag = null; this.dropAt = dr && (this.slotL || this.holes) ? this.slotAt(dr.x, dr.y, 80) : null; if (dr && this.vis.includes('slots')) { if (this.dropAt != null) this.answer?.({ at: this.dropAt }); return; } if (!dr || dr.x < p.u * innerWidth - 60 * U() || dist < 14) this.answer?.(i); return; }
    if (this.spin) { this.spin = 0; this.bolt.fling(); } if (e.type === 'pointercancel') return;
    if (this.cord.btn) { this.pull(); return this.answer?.('go'); }
    if (e.target.closest('.ft__go')) { play('ui_click'); return this.answer?.('go'); } if (this.any) { const v = this.fight.view, q = this.stand && this.vis.includes('move') && v?.S && this.pxOf(v, v.S[0].pos); return this.answer?.(q && (e.target.closest('.ft__mv') || Math.hypot(q.x - e.clientX, q.y - e.clientY) < this.rad(v, 0)) ? 'move' : 'go'); }
    if (this.shopOn && dist < 12) { if (e.target.closest('.ft__sell')) return this.answer?.('sell'); if (e.target.closest('.ft__flip')) return this.answer?.('flip'); const m = this.wornAt(e.clientX, e.clientY); if (m) return this.answer?.({ worn: m.uid }); if (this.vis.includes('sell')) { this.sellUid = 0; this.ui(); } }
    if (dist < 12 && this.items?.length) { const h = this.bolt.holePx(this.hole), near = Math.hypot(h.x - e.clientX, h.y - e.clientY) < 70 * U(); if (this.items.length === 1 && near) this.answer?.(0); else if (near) this.nudge(1); }
  }
  /** Nhấc tay khỏi nút QUAY!: căng đúng vạch thì trận này phóng mạnh hơn. */
  pull() { this.taut = this.cord.end(); if (this.taut) { this.meta.cord = (this.meta.cord || 0) + 1; this.saveMeta(); } else play('ui_click'); }
  /** Lỗ (hay món) gần ngón tay nhất trong tầm k đơn vị. */
  slotAt(x, y, k) { let b = null, m = k * U(); for (const a of this.slotL || this.holes || []) { const h = this.bolt.holePx(a), d = Math.hypot(h.x - x, h.y - y); if (d < m) { m = d; b = a; } } return b; }
  /** Bốn giây không ai chạm: món tự nhích về phía lỗ rồi lùi lại. */
  nudge(now) { if (!this.items?.length || this.bolt.busy) return; const k = now ? 1 : ((this.t - this.touchT - 4) % 2.4) / 0.9; if (now) this.touchT = this.t - 4; return k; }

  tick(dt) {
    if (!this.on) return; dt = Math.max(0, dt); /* khung đầu tiên có khi mang giờ cũ hơn lúc nạp mã */ this.t = (this.t || 0) + dt; const b = this.bolt; if (!b.on) { if (this.stand) this.tags(); return; }
    if (this.items?.length) { const q = this.t - this.touchT - 4, k = q > 0 ? Math.sin(Math.min(1, (q % 2.4) / 0.9) * Math.PI) : 0; this.items.forEach((p, i) => { p.pull = k * (this.items.length === 1 || i === Math.floor(q / 2.4) % this.items.length ? 1 : 0); }); }
    if (this.items?.length > 1 && this.vis.includes('items')) { const i = typeof this.focus === 'number' && this.focus < this.items.length ? this.focus : Math.floor(this.t / 1.7) % this.items.length, p = this.items[i]; if (!p.gone && !(this.shopOn && !this.vis.includes('hole'))) { this.hole = p.to; this.lit = i; } else this.lit = -1; [...this.itEl.children].forEach((e, j) => e.classList.toggle('lit', j === this.lit)); }
    this.acts(dt); b.frame(dt); const c = b.px(b.shop.pivot.position, this._c ||= {}); this.bgEl.style.backgroundPosition = `${(c.x - innerWidth).toFixed(0)}px ${(c.y - innerHeight).toFixed(0)}px,0 0`;
    const hl = this.haloEl.children; for (let i = 0; i < hl.length; i++) { const p = this.items[i]; if (!p || p.gone || p.held || p.off || p.t <= 0) { hl[i].style.opacity = 0; continue; } const h = b.itemPx(p, this._i ||= {}); hl[i].style.opacity = 1; hl[i].style.transform = `translate(${h.x.toFixed(1)}px,${h.y.toFixed(1)}px)`; }
    if (this.vis.includes('hole')) if (this.hole == null) this.holeEl.style.transform = 'translate(-300px,0)'; else { const h = b.holePx(this.hole, this._h ||= {}); this.holeEl.style.transform = `translate(${h.x.toFixed(1)}px,${h.y.toFixed(1)}px)`; }
    if (this.whyAt != null) { if (this.t > this.whyT || !this.lkEl.classList.contains('is-why')) this.whyAt = null; else this.whyPin(); }
    if (this.vis.includes('items')) this.pin(); if (this.tipA != null) { const h = b.holePx(this.tipA, this._h ||= {}), e = this.tipEl, w = e.offsetWidth / 2, H = e.offsetHeight, x = Math.max(w + 10 * U(), h.x), hit = (q) => { if (!q.classList.contains('on')) return false; const r = q.getBoundingClientRect(); return r.width && x + w > r.left && x - w < r.right && h.y - 62 * U() - H < r.bottom + 4; }, dn = hit(this.syEl) || hit(this.triEl) || h.y - 62 * U() - H < 8; e.style.transform = `translate(${x.toFixed(0)}px,${(dn ? h.y + 46 * U() + H : h.y - 62 * U()).toFixed(0)}px) translate(-50%,-100%)`; } if (this.slotL || this.vis.includes('slots')) (this.slotL || this.holes || []).forEach((a, i) => { const h = b.holePx(a, this._h ||= {}); this.slEl.children[i].classList.toggle('is-low', h.y > c.y); this.slEl.children[i].style.transform = `translate(${h.x.toFixed(1)}px,${h.y.toFixed(1)}px)`; });
  }
  /** Nhãn bám theo món. */
  pin() { const b = this.bolt; this.items.forEach((p, i) => { const e = this.itEl.children[i]; if (e) e.classList.toggle('is-off', !!p.off); if (e && !p.gone) { const h = b.itemPx(p, this._i ||= {}); e.style.transform = `translate(${h.x.toFixed(1)}px,${h.y.toFixed(1)}px)`; } }); }
  halos(l) { this.haloEl.innerHTML = l.map((it) => `<i class="ty-${typeOf(it.id)}" style="opacity:0"></i>`).join(''); }
  /** Số SỨC đếm lên khi món cắm vào. */
count(to = this.want) { if (to == null) return; const b = this.meEl.lastChild, was = +b.textContent || 0; b.textContent = to; if (this.bolt.on && !this.sorting && !this.vis.includes('me') && !this.vis.includes('items') && !this.vis.includes('end')) this.show(...this.vis, 'me'); if (to > was) b.animate([{ scale: 1.6 }, { scale: 1 }], { duration: 320, easing: 'ease-out' }); }

  // ───── mở giải mới: thùng bật nắp, linh thú mới hiện ra và ráp thành con quay của mình
  async intro(label = t('go')) {
    { const { run } = this, lg = run.s.lg, foe = run.s.phase.kind === 'fight' && lg < 3 && run.s.phase.foe; this.fight.getView().then((v) => (foe ? v.ahead({ specs: [{ ...run.spec(), name: t('me'), hand: 1 }, foe], arena: ARENA[lg] }) : v.warm(ARENA[lg]))).catch((e) => console.warn('nạp trước', e)); } // trận đầu đã biết trước: nạp cả sân, hai con quay, linh thú ngay lúc màn ra mắt đang diễn
    const { run, bolt } = this, s = run.s, b = BEASTS[s.beast]; this.hole = null; this.el.className = 'is-stage is-intro'; this.endEl.innerHTML = `<img src="${art('beast-' + s.beast + '-rise')}" alt=""><h2>${b.name}</h2>`; Object.assign(bolt.g, { u: 0.3, v: 0.52, d: 4.4, pitch: 0.5 }); bolt.rev = 0; bolt.enter(this.stage, this.topSpec()); this.lit1(); bolt.clear(); this.endEl.firstChild.decode?.().catch(() => {}); play('ui_build', { vary: 0 });
    this.show('end'); await bolt.parade(this.topSpec()); play('crowd_cheer', { vol: 0.6 }); this.goEl.lastChild.textContent = label; this.goEl.classList.remove('is-calm'); this.show('end', 'go'); await this.wait(); s.met = 1; this.save(); this.fresh = 1; this.show(); bolt.rev = 1;
  }

  // ───── trận
  async duel() {
    const { run, bolt } = this, ph = run.s.phase, me = run.spec(), foe = ph.foe, bare = !bolt.on, first = run.s.n === 0 && !run.s.lost, n = run.s.n; this.show(...(bare || first ? [] : ['me']));
    if (this.app.dataset.screen !== 'fight') this.go('fight');
    this.shop.visible = bolt.on; if (bolt.on) this.el.classList.add('is-load'); if (!first) this.prep();
    const scene = { near: 1, bare: 1, soon: bare && first, also: async () => { await bolt.first(this.topSpec()); return this.photos([...run.s.ring, ...(foe.ring || [])]); }, shown: null, open() {}, ready: async () => {
      const v = this.fight.view; v.brisk = 1; if (!bare) await this.whenIdle(); v.stand(this.fight.m); const s = v.S[0]; if (!bare) s.group.visible = s.visible = false; await raf(); await raf();
      if (!bare) { v.setPaused(true); this.show(); if (!this.fresh) await bolt.parade(this.topSpec()); this.fresh = 0; v.setPaused(false); await this.land(v); }
      if (bare && !first) await this.warmPics([...run.s.ring, ...(foe.ring || [])]); // dựng máy chụp ảnh món lúc màn dây cót còn che, kẻo sân khựng nửa giây
      if (first && v.arena?.T?.intro) { const cut = () => v.landed(), on = (f) => { for (const k of ['pointerdown', 'keydown']) window[f](k, cut, true); }; on('addEventListener'); v.sweep().then(() => on('removeEventListener')); await raf(); await raf(); /* màn che chỉ mở khi khung toàn cảnh đã vẽ */ } // lần đầu ra sân: máy quay liệng một vòng qua ao, nút QUAY! có ngay từ đầu; bấm là máy hạ xuống sân
      bolt.leave(); this.lit1(); this.el.className = 'is-clear'; if (!first) { this.foeEl.firstChild.innerHTML = esc(foe.name) + (this.clash(foe) ? `<i class="ty-${this.tyFoe(foe)}" data-act="t_${this.tyFoe(foe)}">${tyIcon(this.tyFoe(foe))}</i>` : ''); }
      for (;;) { this.stand = 1; this.bbEl.textContent = has('bg:' + foe.rival) ? t('bg:' + foe.rival) : ''; this.bbEl.classList.remove('is-off'); clearTimeout(this.bbT); this.bbT = setTimeout(() => this.bbEl.classList.add('is-off'), 3600); this.tags(); this.goEl.lastChild.textContent = t('go'); this.goEl.classList.toggle('is-mid', first); this.goEl.classList.remove('is-calm'); this.show('go', ...(first ? [] : ['foe', 'keo', 'menu', ...(this.crown() ? ['name'] : []), ...(has('bg:' + foe.rival) ? ['brag'] : []), ...(this.canSort(n) ? ['move'] : [])])); this.tags(); window.FT0 ??= performance.now(); if (!first) setTimeout(() => this.photos([...run.s.ring, ...(foe.ring || [])]), 500); this.taut = false; this.goEl.classList.toggle('is-breathe', !this.meta.cord); if ((await this.wait(true)) !== 'move') break; await this.arrange(v); this.el.className = 'is-clear'; this.prep(); } this.stand = 0; this.goEl.classList.remove('is-breathe'); if (this.taut) this.fight.m.cord(); this.show(); this.meEl.classList.remove('is-tag'); this.goEl.classList.remove('is-mid'); window.FT1 = performance.now(); this.el.classList.add('is-fight'); this.show('menu'); this.scout.ask(run, n + 1);
    } };
    this.fight.root.dataset.rage = n >= run.L.ultFrom ? 1 : 0; this.fight.teach = !this.meta.tha; this.fight.onHand = () => { this.meta.tha = (this.meta.tha || 0) + 1; this.saveMeta(); }; this.fight.onKo = (e) => { if (e.side !== 1 && run.L.shop) this.scout.ask(run, n); { const f2 = e.side !== 1 ? foe : n + 1 < run.L.fights ? run.foeSpec(n + 1) : null; if (f2?.rival) setTimeout(() => bolt.kin(f2.rival).catch(() => {}), 40); } /* dựng hình địch kế tiếp ngay trong khung khựng */ const g = 'gr:' + (foe.rival || 'nap-keng'); if (e.side !== 1 || !has(g)) return; setTimeout(() => { if (!this.on || !this.fight.m) return; const q = this.pxOf(v0(), v0().S[1].pos); this.speak(t(g), q.x, q.y - Math.max(60 * U(), this.rad(v0(), 1) * 1.35), 1300); }, 480); }; const v0 = () => this.fight.view; const res = await this.fight.run({ me: { ...me, name: t('me') }, foe, seed: run.fightSeed(), arena: ARENA[run.s.lg] || (n === 4 ? 'temple' : 'market'), scene });
    this.show(); const v = this.fight.view, w = res.win, at = { ...v.screenPos(1) }; this.from = { me: { x: v.screenPos(0).x, y: v.screenPos(0).y + this.lift(v), r: this.rad(v, 0), pitch: v.c.pitch }, foe: v.koP ? this.pxOf(v, v.koP) : at, win: w === 0 };
    const out = (this.out = run.finish(res)); this.meta.best = Math.max(this.meta.best || 0, 0); this.save(); v.bare(); this.fight.wipe(); this.fight.m = null; this.fight.root.hidden = true; playMusic('music_shop'); return out;
  }
  /** Con quay từ bàn lắp lao xuống đúng chỗ của nó trong sân. */
  async land(v) { const s = v.S[0], q = { ...v.screenPos(0) }; this.el.classList.add('is-open'); await this.bolt.drop({ x: q.x, y: q.y + this.lift(v), r: this.rad(v, 0), pitch: v.c.pitch }); s.group.visible = s.visible = true; v.fx?.shake?.(0.12, 0.2); play('landing', { vol: 0.7 }); await raf(); this.bolt.leave(); }
  pxOf(v, p) { const q = p.clone().project(v.cam3); return { x: (q.x * 0.5 + 0.5) * innerWidth, y: (0.5 - q.y * 0.5) * innerHeight }; }
  /** screenPos chỉ vào khoảng trên con quay; con quay thật thấp hơn chừng này. */
  lift(v) { return this.pxOf(v, v.S[0].pos).y - v.screenPos(0).y; }
  rad(v, side) { const s = v.S[side], p = s.pos.clone(), a = this.pxOf(v, p); p.addScaledVector(p.clone().set(1, 0, 0).applyQuaternion(v.cam3.quaternion), 1.26 * s.sc); return Math.abs(this.pxOf(v, p).x - a.x); }
  whenIdle() { return new Promise((ok) => { const f = () => (this.bolt.busy ? setTimeout(f, 30) : ok()); f(); }); }
  /** Tên địch đứng dưới nó, thanh kéo co bắc từ con quay của mình sang nó. */
  tags() {
    const v = this.fight.view; if (!v?.S) return; const a = this.pxOf(v, v.S[0].pos), b = this.pxOf(v, v.S[1].pos), ra = this.rad(v, 0), rb = this.rad(v, 1), e = this.foeEl, w = e.offsetWidth, k = U(), lim = innerWidth - (this.goEl.offsetWidth || 200) - 30 * k; const y = Math.min(innerHeight - 96 * k, b.y + rb * 0.95);
    const nw = this.vis.includes('name') ? this.nmEl.offsetWidth : 0, nl = Math.max(12 * k, a.x - nw / 2); /* tên hai bên không chạm nhau: tên địch né sang phải tên mình */
    e.style.transform = `translate(${Math.min(lim - w, Math.max(4, nw ? nl + nw + 14 * k : 0, b.x - w / 2)).toFixed(1)}px,${y.toFixed(1)}px)`; const h = this.keoEl.offsetHeight, l = Math.max(12 * k, a.x - ra * 0.7), r = Math.min(lim, b.x + rb * 0.6), yk = Math.min(innerHeight - h - 10 * k, Math.max(a.y + ra * 0.95, y + e.offsetHeight + 4 * k)); this.keoEl.style.width = Math.max(150 * k, r - l).toFixed(0) + 'px'; this.keoEl.style.transform = `translate(${l.toFixed(1)}px,${yk.toFixed(1)}px)`; { const n = this.nmEl, y1 = a.y + ra * 0.62; n.style.transform = `translate(${Math.max(12 * k, a.x - n.offsetWidth / 2).toFixed(1)}px,${Math.min(yk - n.offsetHeight - 2 * k, y1).toFixed(1)}px)`; const q = v.screenPos(1), e = this.bbEl; e.style.transform = `translate(${Math.max(8, b.x - rb * 0.9 - e.offsetWidth).toFixed(1)}px,${Math.max(58 * k, Math.min(q.y, b.y - rb * 1.7) - 6 * k).toFixed(1)}px)`; }
  }
  topSpec() { const s = this.run.s; return { core: s.beast, ring: s.ring.map(({ id, tier, at }) => ({ id, tier, at })).sort((a, b) => a.at - b.at), disk: s.disk, joint: s.joint, tip: s.tip, holes: this.holes || (this.hole == null ? [] : [this.hole]) }; }

  // ───── chọn lỗ, mối nối, đổi chỗ
  /** Có nên mời đổi chỗ không: từ trận bốn, hoặc khi dời một món sang lỗ khác thì thêm được mối nối. */
  canSort(n) { const { run } = this, r = run.s.ring; if (r.length < 2) return false; if (n >= 3 || run.s.lg > 1) return true; const now = linksOf(r).length; return r.some((x) => run.L.holes.some((h) => { if (h === x.at) return false; const l = r.map((y) => (y === x ? { ...y, at: h } : y.at === h ? { ...y, at: x.at } : y)); return linksOf(l).length > now; })); }
  /** Mỗi hai giây một món trên bàn chọn diễn việc của nó, lần lượt; chạm hay rê vào món nào thì con quay của mình diễn món đó. */
  acts(dt) {
    const b = this.bolt; if (b.busy || !this.items?.length || !this.vis.includes('items')) return; const l = this.items.filter((p) => !p.gone && !p.off && !p.held); if (!l.length) return; this.actT = (this.actT ?? 0.5) - dt;
    if (this.placing) { if (this.actT < 0) { this.actT = 1.6; const it = l[0].it, a = this.run.bestHole(it), k = linksOf([...this.run.s.ring, { id: it.id, at: a }]).find((x) => x.a === a || x.b === a); b.perform(verbOf(it.id), l[0].g.position, 0.9, l[0]); if (k) { const o = this.run.s.ring.find((x) => x.at === (k.a === a ? k.b : k.a)); if (o) b.performAt(verbOf(o.id), o.at, 0.6); b.performAt(verbOf(it.id), a, 0.6); } } return; }
    if (this.actT < 0) { this.actT = Math.max(0.7, 2 / l.length); this.actI = ((this.actI ?? -1) + 1) % l.length; const p = l[this.actI]; b.perform(verbOf(p.it.id), p.g.position, 0.9, p); }
    const f = this.dragI ?? (typeof this.focus === 'number' ? this.focus : null), p = f != null && this.items[f]; if (p && !p.gone) { if (this.trF !== f) { this.trF = f; this.trT = 0; } if ((this.trT -= dt) < 0) { this.trT = 0.9; if (p.to != null) b.performAt(verbOf(p.it.id), p.to, 0.75); } } else this.trF = null;
  }
  /** Các chấm sáng trên lỗ: lỗ nào thành mối thì to hơn và ghi tên mối. */
  slots(it) { [...this.slEl.children].forEach((e, i) => { const a = this.holes[i], k = a != null && it ? this.run.linksAt(it, a)[0] : null; e.hidden = a == null; e.className = k ? 'is-link' : ''; e.firstChild.textContent = k ? t('l_' + k) : ''; }); }
  /** Món đã chọn, giờ chọn lỗ. Trả cung, hoặc null khi đổi ý (chạm lại vào món). */
  async place(p, it) {
    const { run, bolt } = this, G = bolt.g, g0 = { ...G }, u0 = p.u, v0 = p.v; this.holes = run.free; for (const q of this.items) q.off = q !== p; p.u = 0.8; p.v = 0.3; Object.assign(G, { u: 0.42, v: 0.5, d: 4, pitch: 0.95 }); bolt.set(this.topSpec()); bolt.look(run.bestHole(it)); bolt.still = 1; this.slots(it); this.pvA = null; this.preview(it, run.bestHole(it)); this.itEl.classList.add('is-one'); const go = this.goEl.lastChild.textContent, calm = this.goEl.classList.contains('is-calm'); this.goEl.lastChild.textContent = t('bolt'); this.goEl.classList.remove('is-calm'); play('ui_snap'); this.placing = 1; this.show('items', 'slots', 'go'); this.act1(this.willLink(it) || verbOf(it.id)); const a = await this.wait(); this.placing = bolt.still = 0; this.itEl.classList.remove('is-one'); this.goEl.lastChild.textContent = go; this.goEl.classList.toggle('is-calm', calm);
    if (a === 'go') return run.bestHole(it); if (a?.at != null) return a.at; for (const q of this.items) q.off = false; p.u = u0; p.v = v0; Object.assign(G, g0); return null;
  }
  /** Lỗ cho món này: từ món thứ ba, còn từ hai lỗ trống thì người chơi tự chọn; kéo thả thẳng vào lỗ thì khỏi hỏi. */
  async where(p, it) { const { run } = this, d = this.dropAt; this.dropAt = null; const h = run.heir(it); if (h) return h.it.at; /* vòng đã đầy thì không còn lỗ trống, nhưng ghép vẫn phải được */ if (d != null && run.free.includes(d)) return d; return run.s.ring.length < 2 || run.free.length < 2 ? run.bestHole(it) : this.place(p, it); }
  links(at) { const l = linksOf(this.run.s.ring); this.bolt.setLinks(l); const m = at == null ? null : l.find((x) => x.a === at || x.b === at); if (!m) return 0; const h = this.bolt.holePx(m.b), e = this.lkEl; e.classList.remove('is-why'); e.textContent = t('l_' + m.k); e.style.left = h.x + 'px'; const cy = this.bolt.px(this.bolt.shop.pivot.position).y, low = h.y > cy; e.style.top = (low ? Math.min(innerHeight - 60 * U(), h.y + 34 * U()) : Math.max(20 * U(), h.y - 78 * U())) + 'px'; play('ui_merge', { vary: 0, rate: 1.2 }); e.animate([{ opacity: 0, transform: 'translate(-50%,0) scale(.4)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1.15)', offset: 0.15 }, { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: 0.75 }, { opacity: 0, transform: 'translate(-50%,-40%) scale(1)' }], 1300); return 1; }
  /** Chữ đi theo món vừa dời, kể cả khi vòng còn đang xoay. */
  whyPin() { const h = this.bolt.holePx(this.whyAt), e = this.lkEl, w = e.offsetWidth / 2 + 10 * U(); e.style.left = Math.max(w, Math.min(innerWidth - w, h.x)) + 'px'; e.style.top = Math.max(8 * U(), h.y - 40 * U() - e.offsetHeight) + 'px'; }
  /** Vừa dời món tới lỗ `at`: mất mối nào, thêm mối nào. */
  whyMoved(L0, at) {
    const n = (l) => l.reduce((m, x) => ((m[x.k] = (m[x.k] || 0) + 1), m), {}), a = n(L0), b = n(linksOf(this.run.s.ring)), out = [...Object.keys(a).filter((k) => a[k] > (b[k] || 0)).map((k) => `<i class="bad">${t('lose_l', { l: t('l_' + k) })}</i>`), ...Object.keys(b).filter((k) => b[k] > (a[k] || 0)).map((k) => `<i>${t('gain_l', { l: t('l_' + k) })}</i>`)]; if (!out.length) return; const e = this.lkEl; e.innerHTML = out.join(''); e.classList.add('is-why'); this.whyAt = at; this.whyT = this.t + 2.7; this.whyPin(); play(b && Object.keys(b).length ? 'ui_merge' : 'ui_snap', { vary: 0 }); e.animate([{ opacity: 0, transform: 'translate(-50%,0) scale(.5)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: 0.08 }, { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: 0.85 }, { opacity: 0, transform: 'translate(-50%,-30%) scale(1)' }], 2600);
  }
  /** Nhấc một món khỏi vòng để kéo sang chỗ khác. */
  lift1(at, x, y) { const it = this.run.s.ring.find((q) => q.at === at), b = this.bolt; this.held = at; this.slide = false; this.ghost = b.hang(it, x / innerWidth, y / innerHeight - 0.12, null, 0); this.ghost.t = 1; this.ghost.drag = { x, y }; const rec = b.shop.top.parts.get('ring' + at); if (rec) rec.group.visible = false; play('ui_click'); }
  /** Bàn đổi chỗ trước trận: kéo món sang lỗ khác, thả trúng món khác thì hai món đổi chỗ. */
  async arrange(v) {
    const { run, bolt } = this, s = v.S[0], from = { ...v.screenPos(0) }, sig = () => JSON.stringify(run.s.ring.map((x) => [x.uid, x.at])), was = sig(); from.y += this.lift(v); from.r = this.rad(v, 0); from.pitch = v.c.pitch; this.stand = 0; this.show(); this.el.className = 'is-stage'; this.holes = run.L.holes; bolt.rev = 0; bolt.enter(this.stage, this.topSpec()); this.links(); Object.assign(bolt.g, { u: 0.5, v: 0.47, d: 4, pitch: 1 }); s.group.visible = s.visible = false; bolt.look(0); bolt.still = 1; await bolt.rise(from, 0.4); this.slots(null);
    const ui = () => { this.want = sucTop(run.spec()); this.meEl.classList.remove('is-tag', 'win'); this.meEl.style.transform = ''; this.count(); this.goEl.classList.remove('is-breathe'); this.goEl.lastChild.textContent = t('done'); this.keoEl.style.transform = this.keoEl.style.width = ''; this.show('slots', 'go', 'keo'); }; this.sorting = 1; ui(); this.triA = undefined; this.bet(run, true);
    for (;;) { const a = await this.wait(); if (a === 'go') break; if (a?.from == null) continue; const g = this.ghost; this.ghost = null; this.held = null; this.triA = undefined; const L0 = linksOf(run.s.ring); if (run.shift(a.from, a.to)) { this.save(); this.bet(run, true); this.show(); bolt.setLinks(); await bolt.attach(g, this.topSpec(), a.to, { fast: true }); this.links(); this.whyMoved(L0, a.to); } else { this.bet(run, true); bolt._drop(g); bolt.shop.sig = ''; bolt.set(this.topSpec()); play('ui_snap'); } bolt.look(0); ui(); }
    if (this.ghost) { bolt._drop(this.ghost); this.ghost = this.held = null; bolt.shop.sig = ''; bolt.set(this.topSpec()); } this.sorting = bolt.still = 0; this.holes = null; this.show(); bolt.look(null); bolt.rev = 1; if (sig() !== was) await this.fight.remake({ ...run.spec(), name: t('me') }); v.stand(this.fight.m); { const n = v.S[0]; n.group.visible = n.visible = false; } await raf(); await this.land(v);
  }

  warmPics(l) { if (!document.getElementById('boot')) return this.bolt.ready(l.filter((x) => !this.run.s.ring.includes(x)), this.topSpec(), 2); return this.shop.lite ? null : Promise.race([this.photos(l), nap(2500)]); }
  /** Ảnh nhỏ của món, chụp sẵn lúc rảnh để trong trận bật ra cạnh con số. */
  async photos(l) { for (const { id, tier = 0 } of l) { const k = id + '|' + tier; if (!this.pics.has(k)) try { this.pics.set(k, await this.snap(id, tier)); } catch { /* không có ảnh thì hiện biểu tượng */ } } }
  /** Phiếu của trận vừa xong (LRun.story): thua thì một câu nói vì đâu; dưới là hai món giỏi nhất của mình, rồi món đau nhất của địch. Hình và số, không chữ. */
  tell(w) {
    if (!w || !w.mine) { this.syEl.textContent = ''; return false; } const head = !raw0(this) && !!w.mine.length; if (head) { this.meta.rc = this.run.s.seed + ':' + this.run.s.hist.length; this.saveMeta(); } const c = w.cause, who = has('sv:' + w.foe) ? t('sv:' + w.foe) : esc(RIVAL[w.foe]?.name || ''), pic = (x) => { const u = PART[x.id] && this.pics.get(x.id + '|' + x.tier); return u ? `<img src="${u}" alt="">` : ''; }, one = (x, bare) => `<q data-k="${x.verb}">${bare ? '' : pic(x)}${icon(ICON_OF[x.verb] || 'dmg')}<b>${x.n}</b></q>`;
    const raw = c ? t('c_' + c.k, { who, act: c.verb ? t('act_' + c.verb) : '', it: c.id ? nick(c.id) : '', n: `<b>${c.n ?? ''}</b>` }) : '', draw = () => { this.syEl.className = this.syEl.className.replace(/ ?is-lost/, '') + (w.won ? '' : ' is-lost'); const his = w.his && w.foe ? `<img class="ft__face" src="${art(RIVAL[w.foe].art)}" alt="">${c?.k === 'main' || raw.replace(/<[^>]*>/g, '').length > 19 ? '' : one(w.his, raw)}` : ''; this.syEl.innerHTML = `${head ? `<small>${t('last_f')}</small>` : ''}${raw ? `<i class="ft__r foe"><span>${raw[0].toUpperCase() + raw.slice(1)}</span>${his}</i>` : ''}${w.mine.length ? `<i class="ft__r me">${w.mine.map((x) => one(x)).join('')}</i>` : ''}${!raw && his ? `<i class="ft__r foe">${his}</i>` : ''}`; }; draw();
    const need = [...w.mine, w.his].filter((x) => x && PART[x.id] && !this.pics.has(x.id + '|' + x.tier)); if (need.length) this.photos(need).then(draw); return !!(raw || w.mine.length);
  }

  /** Tên oai của con quay, từ món thứ ba: linh thú và động từ mạnh nhất trên vòng. */
  title() { const r = this.run.s.ring; if (r.length < 3) return ''; const n = {}; for (const x of r) { const v = verbOf(x.id); if (v) n[v] = (n[v] || 0) + sucOf(x); } const v = Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0]; return v ? t('topName', { beast: BEASTS[this.run.s.beast].name, epi: t(EL_OF[v]) }) : ''; }
  /** Treo tên dưới con quay của mình; tên vừa đổi thì loé lên. */
  crown() { const s = this.run.s, n = this.title(), was = s.title; this.nmEl.innerHTML = (this.clash(this.run.s.phase.foe) ? tyIcon(typeOfTop(s)) : '') + `<span>${n}</span>`; if (!n || n === was) return true; s.title = n; this.save(); this.nmEl.animate([{ scale: 2.2, opacity: 0, filter: 'brightness(4)' }, { scale: 1, opacity: 1, filter: 'brightness(2.4)', offset: 0.35 }, { scale: 1.12, offset: 0.5 }, { scale: 1, filter: 'none' }], { duration: 700, delay: 250, fill: 'backwards', easing: 'ease-out' }); play('ui_levelup', { vol: 0.7, delay: 0.25 }); return true; }
  /** Bong bóng nói của địch, treo ở điểm (x, y). ms: nói xong thì tắt. */
  speak(text, x, y, ms = 0) { const e = this.bbEl; e.classList.remove('is-off'); e.textContent = text; e.classList.toggle('on', !!text); if (!text) return; const w = e.offsetWidth, k = U(); e.style.transform = `translate(${Math.max(8, Math.min(innerWidth - w - 8, x - w * 0.8)).toFixed(0)}px,${Math.max(8 * k, y - e.offsetHeight - 10 * k).toFixed(0)}px)`; e.animate([{ scale: 0.3, opacity: 0 }, { scale: 1.08, opacity: 1, offset: 0.6 }, { scale: 1 }], { duration: 260, easing: 'ease-out' }); clearTimeout(this.bbT); if (ms) this.bbT = setTimeout(() => e.classList.remove('on'), ms); }

  /** Có bên nào khắc bên nào không: chỉ khi đó mới treo dấu hệ cạnh tên. */
  clash(f) { const a = typeOfTop(this.run.s), b = this.tyFoe(f); return BEATS[a] === b || (b && BEATS[b] === a); }
  tyFoe(f) { return f?.rival ? typeOfTop(f) : null; }
  /** Tam giác ở màn chọn: hệ của mình (tính cả món đang ngắm) đấu hệ của địch kế tiếp. */
  tri(it = null) { const r = this.run.s.ring, me = typeOfTop({ ring: it ? [...r.filter((x) => x.id !== it.id), it] : r }), foe = this.tyFoe(this.run.nextFoe), k = me + foe; if (k === this.triK) return; this.triK = k; this.triEl.innerHTML = triangle(me, foe); }
  /** Góc phải trên: địch kế tiếp đang quay và hệ của nó. Trận 2 và 3 của giải đầu chỉ luôn nó sợ gì; từ trận 4 chỉ kể thói quen, người chơi tự suy ra. */
  foreshow() {
    const s = this.run.s, f = this.run.nextFoe, x = LRun.fear(f), ph = s.phase; if (!f?.rival) return false; const w = ph.why, lost = !!w && !w.won, no = (ph.kind === 'parts' && !ph.mercy ? s.n + 1 : s.n) + 1, teach = s.lg === 1 && no === 3, hb = (s.lg > 1 || no > 3) && has('hb:' + f.rival) ? t('hb:' + f.rival) : ''; this.nxEl.classList.toggle('is-lost', lost); this.el.classList.toggle('is-taken', !!ph.taken); this.triK = ''; this.tri();
    const mute = s.lg === 1 && no === 2 && !lost; /* món đầu tiên: chỉ một việc là chọn, địch chỉ thấy hình */ this.nxEl.innerHTML = mute ? '' : `<b>${lost || hb ? '' : esc(f.name)}<i data-act="t_${this.tyFoe(f)}">${tyIcon(this.tyFoe(f))}</i></b>${teach && x && !lost ? `<em><small>${t('fear')}</small><i class="ty-${x}" data-act="t_${x}">${tyIcon(x)}${t('ty_' + x)}</i></em>` : hb ? `<em class="is-hb">${hb}</em>` : ''}`;
    if (ph.taken) this.bolt.guest(f.rival, 0.88, 0.2, 0.34, s.taken); else this.bolt.guest(f.rival, 1 - 0.085 * Math.min(1.35, innerHeight / innerWidth * 1.778), 0.135, 0.22); return true;
  }

  // ───── kèo
  /** Tính trước kèo của trận sắp tới, lúc người chơi còn đang xem diễn lắp ráp. */
  prep() { const { run } = this, ph = run.s.phase; if (ph.kind === 'fight' && run.s.n + run.s.lg > 1) this.bet(run); }
  /** Hỏi kèo của bàn `r` (bàn thật hay bàn đang thử). moved: so với kèo đang treo để vẽ mũi tên. */
  bet(r, moved = false) { const was = this.tug.p, s = this.run.s; let one = 1; if (!moved) this.tug.reset(); this.keo.ask(r.spec(), s.phase.foe, { base: (s.seed ^ (s.n * 977 + s.lost * 31)) >>> 0, not: this.run.fightSeed(), cb: (p, n) => { this.tug.set(p, n, !!one); if (one && moved && was != null) this.tug.moved(was); one = 0; } }); }
  /** Đang kéo món lướt qua lỗ `at`: kèo chạy theo bàn sẽ thành. */
  tryAt(at) { if (at === this.triA) return; this.triA = at; const { run } = this; if (at == null || at === this.held) return this.bet(run, true); const r = run.constructor.prototype.constructor === run.constructor ? new run.constructor(structuredClone(run.s)) : null; if (r && r.shift(this.held, at)) this.bet(r, true); }

  /** Trùm giật món: nó hiện to, món bị bứt khỏi vòng bay sang tay nó, con quay của mình lảo đảo. */
  async heist() {
    const { run, bolt } = this, s = run.s, it = s.taken, F = this.from, foe = run.foeSpec(s.n); s.phase.seen = 1; this.save(); await this.warmPics([...s.ring, it]); this.el.className = 'is-stage is-heist'; Object.assign(bolt.g, { u: 0.29, v: 0.56, d: 4.5, pitch: 0.5 }); this.holes = null; const now = this.topSpec(); this.lit1(); bolt.rev = 0; this.halos([]); this.itEl.innerHTML = '';
    bolt.enter(this.stage, { ...now, ring: [...now.ring, { id: it.id, tier: it.tier, at: it.at }].sort((a, b) => a.at - b.at) }); bolt.setLinks(); bolt.look(it.at); const rise = bolt.rise(F?.win === false ? F.me : { x: innerWidth / 2, y: innerHeight * 0.7, r: 60 * U() }, 0.45); if (!F) bolt.skip(); await bolt.guest(foe.rival, 0.75, 0.47, 0.66); await rise; await nap(260);
    this.tEl.textContent = t('robbed', { foe: has('sv:' + foe.rival) ? t('sv:' + foe.rival) : foe.name, it: nick(it.id) }); this.tEl.classList.remove('is-back'); this.show('title'); play('f_chomp', { vary: 0 }); play('st_break', { vol: 0.8 }); const p = bolt.hang(it, 0.64, 0.42, bolt.holePx(it.at)); p.slow = 0.5; bolt._spray?.(it.at, 1, '#ffd98a', 1.2); bolt.set(now); bolt.jolt = 1; navigator.vibrate?.(60); bolt.kin(foe.rival, it).catch(() => {}); await nap(1300); { const at = bolt.gst?.t || 0; await bolt.guest(foe.rival, 0.75, 0.47, 0.66, it); if (bolt.gst) bolt.gst.t = bolt.gst.t0 = at; } bolt._drop(p); await nap(500); this.show(); this.from = { heist: 1, foe: { x: innerWidth * 0.75, y: innerHeight * 0.47 } };
  }

  // ───── món rớt
  async loot() {
    if (this.run.s.phase.taken && !this.run.s.phase.seen) await this.heist(); else if (await this.scout.apply(this.run, this.run.s.n + 1)) this.save();
    const { run, bolt } = this, ph = run.s.phase, l = ph.opts, mercy = ph.mercy; this.hole = run.hole; this.el.className = 'is-stage'; const G = bolt.g; Object.assign(G, PC() ? { u: l.length > 2 ? 0.25 : l.length > 1 ? 0.28 : 0.34, v: 0.53, d: l.length > 2 ? 4.3 : 4, pitch: 0.7 } : l.length === 3 ? { u: 0.23, v: 0.5, d: 5, pitch: 0.6 } : l.length === 2 ? { u: 0.27, v: 0.5, d: 4.6, pitch: 0.6 } : { u: 0.34, v: 0.48, d: 4.1, pitch: 0.6 });
    await this.warmPics([...run.s.ring, ...l]); this.lit1(); bolt.rev = 0; this.holes = s2(run) ? run.free : null; bolt.enter(this.stage, this.topSpec()); this.links(); const twin = l.length === 1 && run.heir(l[0]), tgt = twin ? twin.it.at : this.hole; bolt.face = null; if (tgt != null) bolt.look(tgt); this.want = sucTop(run.spec()); this.meEl.classList.remove('is-tag', 'win'); this.meEl.style.transform = ''; this.meEl.lastChild.textContent = this.want; this.items = []; this.itEl.innerHTML = ''; this.halos(l);
    const F = this.from, rise = F?.heist ? nap(500) : bolt.rise(F?.win ? F.me : { x: innerWidth / 2, y: innerHeight * 0.7, r: 60 * U() }, 0.55); if (!F) bolt.skip();
    l.forEach((it, i) => { const [u, v] = spot(l.length)[i], p = bolt.hang(it, u, v, F?.foe || { x: innerWidth, y: 0 }, 0.18 + i * 0.1); if (PC()) p.z = [0, 1.25, 1.05, 0.9][l.length]; this.items.push(p); }); this.wares = l; for (let i = 0; i < l.length; i++) play('f_whip', { vol: 0.35, rate: 1.2 + i * 0.12, delay: 0.18 + i * 0.1 }); await rise;
    this.itEl.innerHTML = l.map((it, i) => { const w = run.heir(it)?.it; return `<button data-i="${i}" class="ft__it el-${PART[it.id].el} ${w ? 'is-twin' : ''}"><span>${tagOf(it, w)}</span></button>`; }).join(''); this.pin();
    this.tEl.textContent = l.length > 1 ? (ph.taken ? t('revenge', { it: nick(run.s.taken.id) }) : t('choose')) : ''; this.tEl.classList.toggle('is-back', !!ph.taken && PC()); this.goEl.lastChild.textContent = t(mercy ? 'again' : 'bolt'); window.FT2 ??= performance.now();
    l.forEach((it, i) => { this.items[i].to = run.heir(it)?.it.at ?? run.bestHole(it); }); const said = this.tell(ph.why), nx = this.foreshow(); const ui = () => { this.show('items', 'hole', ...(nx ? ['next', ...(run.s.lg === 1 && run.s.n === 0 ? [] : ['tri'])] : []), ...(said ? ['say'] : []), ...(l.length < 2 ? ['go'] : nx && !ph.taken && run.s.n > 0 ? [] : ['title'])); this.hole = this.items[0].to; }; ui(); let i, at; do { i = await this.wait(); if (i === 'go') i = 0; at = await this.where(this.items[i], l[i]); if (at == null) { this.holes = run.free; bolt.set(this.topSpec()); ui(); } } while (at == null); this.holes = null; for (const q of this.items) if (q.off) bolt._drop(q); const p = this.items[i], old = run.heir(l[i])?.it, prev = old && { ...old }; this.show(); for (const q of [...this.items]) if (q !== p) bolt._drop(q); bolt.setLinks(); const r = run.pick(i, at); this.save(); this.prep(); this.hole = null; this.want = sucTop(run.spec()); Object.assign(G, { u: 0.5, v: 0.46, d: 4.4, pitch: 0.5 });
    if (prev) await bolt.fuse(p, this.topSpec(), r.at, prev, r.it); else await bolt.attach(p, this.topSpec(), r.at); window.FT3 ??= performance.now(); this.items = []; this.count(); const lk = this.links(r.at); bolt.look(null); bolt.rev = 1; await nap(lk ? 900 : 200);
  }

  // ───── sạp ba món (giải 2)
  /** Món nào của mình nằm dưới ngón tay. */
  wornAt(x, y) { let b = null; for (const r of this.run.s.ring) { const h = this.bolt.holePx(r.at), k = Math.hypot(h.x - x, h.y - y); if (k < 52 * U() && (!b || k < b.k)) b = { k, uid: r.uid, at: r.at }; } return b; }
  hearts(lost) { const n = this.run.s.hearts; this.hpEl.innerHTML = ICON.prestige.repeat(n) + (lost ? `<i>${ICON.prestige}</i>` : ''); }
  purse(to, ms = 0) { const b = this.goldEl.lastElementChild; setTimeout(() => { b.textContent = to; if (ms) this.goldEl.animate([{ scale: 1 }, { scale: 1.25 }, { scale: 1 }], 260); }, ms); }
  goods() {
    const { run } = this, l = run.s.phase.stock; this.itEl.innerHTML = l.map((x, i) => { const w = run.heir(x.it)?.it; return `<button data-i="${i}" class="ft__it el-${PART[x.it.id].el} ${w ? 'is-twin' : ''} ${x.cost > run.s.gold ? 'is-poor' : ''}" ${x.sold ? 'hidden' : ''}><q>${ICON.gold}${x.cost}</q><span>${tagOf(x.it, w)}</span></button>`; }).join('');
    this.pin(); this.goEl.classList.toggle('is-calm', l.some((x) => !x.sold && x.cost <= run.s.gold && (run.hole != null || run.heir(x.it))));
  }
  async stall() {
    if (await this.scout.apply(this.run, this.run.s.n)) this.save();
    const { run, bolt } = this, s = run.s, F = this.from; let l = s.phase.stock; await this.warmPics(s.ring); this.hole = run.hole; this.el.className = 'is-stage is-shop'; Object.assign(bolt.g, PC() ? { u: 0.25, v: 0.54, d: 4.3, pitch: 0.7 } : { u: 0.24, v: 0.54, d: 5, pitch: 0.6 }); this.items = []; this.itEl.innerHTML = ''; this.lit1(); this.halos(l.map((x) => x.it)); bolt.rev = 0; this.holes = s2(run) ? run.free : null; bolt.enter(this.stage, this.topSpec()); this.links(); bolt.look(this.hole); this.want = sucTop(run.spec()); this.meEl.classList.remove('is-tag', 'win'); this.meEl.style.transform = ''; this.meEl.lastChild.textContent = this.want;
    this.hearts(this.out?.heart); this.goldEl.lastElementChild.textContent = s.gold - (this.out?.gold || 0); this.show('hp', 'gold'); const rise = bolt.rise(F?.win ? F.me : { x: innerWidth * 0.3, y: innerHeight * 0.8, r: 50 * U() }, 0.55); if (!F) bolt.skip(); l.forEach((x, i) => { const [u] = SPOT[3][i], p = bolt.hang(x.it, u, PC() ? 0.47 : 0.33, F?.foe || { x: innerWidth, y: 0 }, 0.18 + i * 0.1); if (PC()) p.z = 0.9; if (x.sold) bolt._drop(p); this.items.push(p); }); await rise; if (this.out?.gold) { play('f_coins', { vol: 0.8 }); this.purse(s.gold, 1); this.out = null; }
    this.wares = l.map((x) => x.it); this.goods(); this.goEl.lastChild.textContent = t('go'); this.shopOn = 1; let quick = 0, said = this.tell(s.phase.why); this.foreshow(); const lost = s.phase.why && !s.phase.why.won; const ui = this.ui = (sell) => { l.forEach((x, i) => { this.items[i].to = run.heir(x.it)?.it.at ?? run.bestHole(x.it); }); this.show('items', 'go', 'gold', 'next', 'tri', ...(sell ? ['sell'] : ['hp', ...(said && !quick ? ['say'] : []),  ...(this.goEl.classList.contains('is-calm') ? ['hole'] : []), ...(run.canFlip ? ['flip'] : [])])); }; this.flEl.innerHTML = `${t('flip')} ${ICON.gold}1`; ui();
    for (;;) {
      const a = await this.wait(); if (a === 'go') break;
      if (a === 'flip') { if (!run.flip().ok) continue; play('ui_reroll'); this.save(); this.purse(s.gold, 1); this.show('gold', 'hp'); for (const p of this.items) if (!p.gone) bolt._drop(p); l = s.phase.stock; await this.warmPics(l.map((x) => x.it)); this.items = []; l.forEach((x, i) => { const p = bolt.hang(x.it, SPOT[3][i][0], PC() ? 0.47 : 0.33, { x: innerWidth, y: innerHeight * 0.4 }, i * 0.08); if (PC()) p.z = 0.9; this.items.push(p); }); this.halos(l.map((x) => x.it)); this.wares = l.map((x) => x.it); this.goods(); await nap(420); ui(); continue; }
      if (a?.worn) { const r = s.ring.find((x) => x.uid === a.worn), h = bolt.holePx(r.at); this.sellUid = r.uid; this.sellEl.innerHTML = `${t('sell')} ${ICON.gold}+${sellOf(r)}`; this.sellEl.style.transform = `translate(${h.x}px,${Math.max(20, h.y - 78 * U())}px) translateX(-50%)`; ui(1); play('ui_click'); continue; }
      if (a === 'sell') { const q = run.sell(this.sellUid); if (q.ok) { play('ui_sell'); this.save(); this.hole = run.hole; this.holes = s2(run) ? run.free : null; bolt.set(this.topSpec()); this.links(); bolt.look(this.hole); this.purse(s.gold, 120); this.count((this.want = sucTop(run.spec()))); } this.goods(); ui(); continue; }
      const p = this.items[a], x = l[a]; if (!p || x.sold) continue; let at = null; if (x.cost <= s.gold && !run.heir(x.it) && s2(run)) { this.shopOn = 0; at = await this.where(p, x.it); this.shopOn = 1; if (at == null) { this.holes = run.free; bolt.set(this.topSpec()); ui(); continue; } for (const q of this.items) q.off = false; Object.assign(bolt.g, PC() ? { u: 0.25, v: 0.54, d: 4.3, pitch: 0.7 } : { u: 0.24, v: 0.54, d: 5, pitch: 0.6 }); } this.holes = this.dropAt = null; const r = run.buy(a, at ?? undefined); if (!r.ok) { play('ui_error'); this.itEl.children[a].animate([{ translate: '0' }, { translate: '-.5rem' }, { translate: '.5rem' }, { translate: '0' }], 220); if (r.full && s.ring.length) { const low = [...s.ring].sort((q, w) => sucOf(q) - sucOf(w))[0]; this.after = low.uid; const h = bolt.holePx(low.at); this.sellUid = low.uid; this.sellEl.innerHTML = `${t('sell')} ${ICON.gold}+${sellOf(low)}`; this.sellEl.style.transform = `translate(${h.x}px,${Math.max(20, h.y - 78 * U())}px) translateX(-50%)`; ui(1); } else this.goldEl.animate([{ translate: 0 }, { translate: '-6px 0' }, { translate: '6px 0' }, { translate: 0 }], 240); continue; }
      play('ui_buy'); this.save(); this.purse(s.gold, 1); this.show('gold', 'hp'); this.hole = null; this.want = sucTop(run.spec()); if (r.prev) await bolt.fuse(p, this.topSpec(), r.at, r.prev, r.it, { fast: quick > 0 }); else await bolt.attach(p, this.topSpec(), r.at, { fast: quick > 0 }); quick++; this.count(); this.links(r.at); this.hole = run.hole; this.holes = s2(run) ? run.free : null; bolt.set(this.topSpec()); bolt.look(this.hole); this.goods(); ui();
    }
    this.shopOn = 0; run.leave(); this.save(); this.prep(); this.show(); for (const p of this.items) if (!p.gone) bolt._drop(p); this.items = []; bolt.look(null); bolt.rev = 1; Object.assign(bolt.g, { u: 0.5, v: 0.46, d: 4.4, pitch: 0.5 });
  }

  // ───── hết giải
  async end() {
    if (ARENA[this.run.s.lg + 1]) this.fight.view?.warm(ARENA[this.run.s.lg + 1]).catch(() => {});
    const { run, bolt, meta } = this, s = run.s, lg = s.lg, spec = this.topSpec(), els = {}; this.lit1(); for (const r of s.ring) els[PART[r.id].el] = (els[PART[r.id].el] || 0) + 1 + r.tier; const el = Object.entries(els).sort((a, b) => b[1] - a[1])[0]?.[0] || 'lua'; this.el.className = 'is-stage is-end'; this.hole = null; Object.assign(bolt.g, { u: PC() ? 0.26 : 0.27, v: PC() ? 0.45 : 0.5, d: PC() ? 4 : 4.3, pitch: 0.5 });
    meta.runs = (meta.runs || 0) + 1; meta.last = s.beast; const next = promote(meta, lg); this.saveMeta(); s.done = 1; this.save(); delete this.app.dataset.lim; bolt.rev = 0; bolt.enter(this.stage, spec); this.show(); play('victory', { vary: 0 }); await bolt.parade(spec); bolt.look(null); play('crowd_cheer', { vol: 0.8 });
    const top = Object.entries(s.per || {}).sort((a, b) => b[1] - a[1])[0], tv = top && verbOf(top[0]), lk = Object.entries(s.lk || {}).sort((a, b) => b[1] - a[1])[0], [la, lb, lkk] = lk ? lk[0].split('|') : [], vk = lk ? verbOf(la) : tv, up = lg + 1 <= 5 ? lg + 1 : 0;
    const why = lk ? t('build', { a: nick(la), b: nick(lb), link: t('l_' + lkk).toLowerCase(), n: `<b>${lk[1]}</b>` }) : top ? t('say_won', { who: nick(top[0]), act: t('act_' + tv), n: `<b>${top[1]}</b>` }) : '';
    this.endEl.innerHTML = `<h2>${this.title() || t('topName', { beast: BEASTS[s.beast].name, epi: t(EL_OF[tv] || (el === 'set' ? 'set_' : el)) })}</h2>${why ? `<p class="ft__why" data-k="${vk}">${icon(ICON_OF[vk])}<span>${why}</span></p>` : ''}<div class="ft__share"></div>${up ? `<div class="ft__card">${ARENA[up] ? `<img src="${art('road-' + ARENA[up])}" alt="">` : `<img src="${art('beast-cuu-vi-ho-rise')}" alt="">`}<b>${leagueName(up).replace(t('cup') + ' ', '')}</b><span>${t('opens', { l: t('open' + up) })}</span></div>` : ''}<div class="ft__road">${[1, 2, 3, 4, 5].map((g) => `<i class="${g <= lg ? 'is-done' : g === lg + 1 ? 'is-next' : ''}">${g === lg ? `<img src="${art('emblem-' + s.beast)}" alt="">` : g === lg + 1 ? `<img src="${art(BOSS[g])}" alt="">` : ''}</i>`).join('')}</div>`; // .ft__share: chỗ dành sẵn cho nút khoe (làm sau)
    this.goEl.lastChild.textContent = t(next ? 'next' : 'more'); this.show('end', 'go'); await this.wait(); this.close(); this.over(next || lg);
  }
}
