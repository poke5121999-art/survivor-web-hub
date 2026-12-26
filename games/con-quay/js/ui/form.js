// Màn của hai dạng đấu nhiều hiệp: giải 3 "thắng thì treo món hay nhất" (form3.js), giải 4 "con dự bị" (form4.js). Luật ở run/forms.js.
// main.js gọi between() sau mỗi hiệp chưa ngã ngũ (trả màn che cho hiệp sau), last() khi đã phân thắng bại, close() lúc rời sân.
import { w as W } from '../data/words.js';
import { play } from '../audio.js';

export const nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), raf = () => Promise.race([new Promise((ok) => requestAnimationFrame(ok)), nap(120)]);
const GONE = new Promise(() => {}); // lượt đã bị bỏ ngang: ai đang đợi thì đứng yên luôn
export class Form {
  /** d: { app, fight, opts, meta, saveMeta }. */
  constructor(d) {
    Object.assign(this, d); this.id = 0; const el = (this.el = document.createElement('div')); el.id = 'form'; el.hidden = true;
    el.innerHTML = '<canvas class="fm__shot"></canvas><h2 class="fm__t"></h2><div class="fm__c"></div><p class="fm__rule"></p><button class="fm__go"><b></b></button><i class="fm__cut"></i>'; this.app.append(el); const $ = (q) => el.querySelector(q); this.shotEl = $('.fm__shot'); this.tEl = $('.fm__t'); this.cEl = $('.fm__c'); this.ruleEl = $('.fm__rule'); this.goEl = $('.fm__go'); this.cutEl = $('.fm__cut');
    this.goEl.addEventListener('click', () => this.answer?.()); el.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) this.hurry?.(); });
    addEventListener('keydown', (e) => { if (el.hidden || e.repeat || (e.key !== ' ' && e.key !== 'Enter') || e.target.closest?.('button:not(.fm__go)')) return; e.preventDefault(); if (this.answer) this.answer(); else this.hurry?.(); }); addEventListener('resize', () => { if (!el.hidden) requestAnimationFrame(() => this.placed?.()); });
  }
  show(cls = '') { this.el.hidden = false; this.el.className = cls; }
  /** Đang chạy lượt nào: bị close() thì mọi thứ còn đợi đều dừng. */
  guard(id, p) { return Promise.resolve(p).then((x) => (id === this.id ? x : GONE)); }
  title(s, cls = '') { const e = this.tEl; e.textContent = s; e.className = 'fm__t ' + cls; e.style.setProperty('--fit', Math.max(10.7, s.length)); if (s) e.animate([{ transform: 'translate(-50%,-50%) scale(2.1)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.94)', opacity: 1, offset: 0.6 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.8,.3,1)' }); }
  /** Câu luật chỉ hiện hai lần đầu trong đời. */
  rule(k) { const m = (this.meta.fr ||= {}); if ((m[k] || 0) >= 2) return ''; m[k] = (m[k] || 0) + 1; this.saveMeta(); return W('rule_' + k); }
  /** Cắt cảnh: loé trắng rất ngắn, đổi cảnh ở giữa. */
  async cut(fn) { const a = this.cutEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 110, fill: 'forwards' }); await Promise.race([a.finished.catch(() => {}), nap(200)]); fn(); await raf(); await raf(); this.cutEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards', easing: 'ease-out' }); a.cancel(); }
  /** Nút vàng: trả khi bấm. */
  go(text) { this.goEl.firstChild.textContent = text; this.el.classList.add('is-go'); return new Promise((ok) => { this.answer = () => { this.answer = null; this.el.classList.remove('is-go'); play('ui_click'); ok(); }; }); }
  /** Chụp khung đang thấy làm màn che, tên hiệp đập xuống; trả màn che đúng khuôn với versus.js cho fight.run(). */
  card(text, draw, near = 1) {
    const c = this.shotEl, s = this.fight.view.canvas, k = Math.min(1, 1280 / s.width); c.width = Math.round(s.width * k); c.height = Math.round(s.height * k); draw?.(); c.getContext('2d').drawImage(s, 0, 0, c.width, c.height); this.cEl.replaceChildren(); this.ruleEl.textContent = ''; this.show('is-card'); this.title(text, 'is-big'); play('f_drum', { vol: 0.9 }); const t0 = performance.now(), id = this.id;
    return { near, shown: raf(), cover: raf(), ready: async () => { const v = this.fight.view; v.stand(this.fight.m); await raf(); await raf(); await nap(Math.max(0, 780 - (performance.now() - t0))); }, open: () => { if (id !== this.id) return; const a = this.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-in' }); const end = () => { if (id === this.id) { this.el.hidden = true; this.title(''); } }; a.finished.then(end, () => {}); setTimeout(end, 500); } };
  }
  async impl(lg) { return (this.mod ||= {})[lg] ||= new (await (lg === 3 ? import('./form3.js') : import('./form4.js'))).default(this); }
  /** Trước trận đầu của giải này: nạp sẵn mã, và thứ phải có mặt từ đầu (bệ dự bị của giải 4). */
  async prepare(run, scene, foe) { const m = await this.impl(run.s.lg), id = this.id; if (!m.prepare) return scene; const { ready } = scene; return { ...scene, ready: async () => { await m.prepare(run, foe); if (id === this.id) await ready(); } }; }
  async between(o) { const id = this.id, m = await this.impl(o.run.s.lg); return this.guard(id, m.between(o, (p) => this.guard(id, p))); }
  async last(o) { const id = this.id, m = await this.impl(o.run.s.lg); return this.guard(id, m.last(o, (p) => this.guard(id, p))); }
  /** Rời sân: dọn hết, kể cả khi bị bỏ ngang. */
  close() { this.id++; this.answer = this.hurry = this.placed = null; for (const k in this.mod || {}) this.mod[k].close(); this.el.hidden = true; this.el.className = ''; this.cEl.replaceChildren(); this.title(''); this.ruleEl.textContent = ''; }
}
