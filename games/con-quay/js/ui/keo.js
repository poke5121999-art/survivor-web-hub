// Kèo: thanh kéo co nói thật cặp này ai dễ thắng. Số lấy từ các trận đánh thử (run/odds.js) trong một luồng phụ; máy không có luồng phụ thì tạm đoán bằng SỨC.
import { w as t } from '../data/words.js';
import { fight, seedOf, wordOf } from '../run/odds.js';
import { sucTop, sucFoe } from '../run/suc.js';

const FIRST = 24, FULL = 160;
/** Chỉ những thứ đổi được kết quả trận đấu mới vào khoá. */
const keyOf = (me, foe, base) => JSON.stringify([base, me, foe], (k, v) => (k === 'name' || k === 'paw' || k === 'uid' || k === 'does' || k === 'worn' ? undefined : v));
/** Chưa đánh thử được thì đoán: ngang con số in trên đầu địch là ba ăn một. */
const guess = (me, foe) => 1 / (1 + (1 / 3) * (sucTop(me) / Math.max(5, sucFoe(foe))) ** -8);
export class Keo {
  constructor() { this.memo = new Map(); this.id = 0; this.cur = null; }
  boot() { if (this.w !== undefined) return; try { this.w = new Worker(new URL('../run/odds-worker.js', import.meta.url), { type: 'module' }); this.w.onmessage = ({ data }) => this.got(data); this.w.onerror = () => { this.w = null; this.cur && this.slow(this.cur); }; } catch { this.w = null; } }
  /** Hỏi kèo của cặp (me, foe). `cb(p, n)` được gọi ngay khi có 24 trận, rồi mịn dần tới khi đủ. base: gốc để rút hạt giống; not: hạt của trận thật, không đụng tới. */
  ask(me, foe, { base = 1, not = -1, cb = () => {}, full = FULL } = {}) {
    this.boot(); const k = keyOf(me, foe, base); let m = this.memo.get(k); if (!m) { if (this.memo.size > 60) this.memo.delete(this.memo.keys().next().value); m = { w: 0, n: 0, i: 0, guess: guess(me, foe) }; this.memo.set(k, m); }
    const c = (this.cur = { id: ++this.id, m, cb, me, foe, base, not, to: full }); if (m.n >= FIRST || (m.i >= full && m.n)) cb(this.p(m), m.n, m); if (m.i >= full) return m;
    if (this.w) { this.w.postMessage({ id: c.id, me, foe, base, not, i: m.i, to: full, w: m.w, n: m.n }); clearTimeout(this.lateT); this.lateT = setTimeout(() => { if (this.cur === c && !m.n) this.slow(c); }, 4000); } else this.slow(c);
    return m;
  }
  /** Không có luồng phụ: báo ngay con số đoán, rồi đánh thử từng trận một mỗi 40 ms trên trang. */
  slow(c) { if (this.cur !== c) return; c.cb(c.m.guess, 0, c.m); const f = () => { if (this.cur !== c || c.m.i >= FIRST) return; const s = seedOf(c.base, c.m.i++); if (s !== c.not) { c.m.n++; if (fight(c.me, c.foe, s)) c.m.w++; } if (c.m.i >= FIRST) c.cb(this.p(c.m), c.m.n, c.m); else setTimeout(f, 40); }; if (this.w === null) f(); }
  got({ id, w, n, i }) { const c = this.cur; if (!c || c.id !== id) return; Object.assign(c.m, { w, n, i }); if (n >= FIRST) c.cb(this.p(c.m), n, c.m); }
  p(m) { return (m.w + 0.5) / (m.n + 1); }
}
/** Thanh kéo co: một chữ, một sợi dây hai màu, cái nút ở chỗ hai bên giằng nhau, mũi tên khi vừa đổi. */
export class Tug {
  constructor(el) { this.el = el; el.classList.add('keo'); el.innerHTML = '<b></b><i><s></s><u></u></i><em></em><div class="tks"></div><p class="why"></p>'; [this.b, this.i, this.em, this.tk, this.w] = el.children; this.T = new Map(); this.reset(); }
  reset() { this.last = null; this.word = ''; this.el.dataset.k = ''; this.b.textContent = ''; this.el.classList.add('is-think'); this.i.style.setProperty('--at', '50%'); this.em.className = ''; this.el.classList.remove('is-rest'); this.cause(''); this.ticks(); }
  /** Chưa ngắm gì: thanh đứng mờ ở kèo của bàn hiện có, chữ là việc cần làm. */
  rest(p, label) { this.el.classList.remove('is-think'); this.el.classList.add('is-rest'); this.word = ''; this.el.dataset.k = ''; this.b.textContent = label; this.i.style.setProperty('--at', this.at(p)); this.p = p; this.cause(''); for (const e of this.tk.children) e.classList.remove('on'); }
  at(p) { return (6 + Math.max(0, Math.min(1, p)) * 88).toFixed(1) + '%'; }
  /** Vết của món đã ngắm: vạch và hình nhỏ đứng lại ở chỗ thanh từng dừng, để so các món với nhau. */
  tick(i, p, src) { let e = this.T.get(i); if (!e) { e = document.createElement('i'); e.innerHTML = '<img alt="">'; this.T.set(i, e); this.tk.append(e); } if (src && e.firstChild.getAttribute('src') !== src) e.firstChild.src = src; e.p = p; for (const x of this.tk.children) x.classList.toggle('on', x === e); const l = [...this.tk.children].sort((a, b) => a.p - b.p), W = this.i.offsetWidth || 1, g = (e.firstChild.offsetWidth || 40) * 1.08, X = l.map((x) => (0.06 + x.p * 0.88) * W); for (let q = 0; q < 6; q++) for (let j = 1; j < X.length; j++) { const d = g - (X[j] - X[j - 1]); if (d > 0) { X[j] += d / 2; X[j - 1] -= d / 2; } } l.forEach((x, j) => { x.style.left = this.at(x.p); x.style.setProperty('--dx', (X[j] - (0.06 + x.p * 0.88) * W).toFixed(1) + 'px'); }); }
  ticks() { this.T.clear(); this.tk.textContent = ''; }
  /** Vì sao thanh vừa chạy, ngay dưới cái nút. */
  cause(text, bad = 0) { if (this.wT === text + bad) return; this.wT = text + bad; this.w.textContent = text; this.w.className = 'why' + (text ? ' on' : '') + (bad ? ' bad' : ''); this.w.style.left = `clamp(3.5em, ${this.i.style.getPropertyValue('--at') || '50%'}, calc(100% - 3.5em))`; if (text) this.w.animate([{ opacity: 0, translate: '0 -.4em' }, { opacity: 1, translate: '0 0' }], { duration: 180, easing: 'ease-out' }); }
  /** p: phần trận thắng. Chữ chỉ đổi khi qua hẳn mốc, kẻo số mịn dần làm chữ nhấp nháy. */
  set(p, n = 99, fresh = false) {
    let k = wordOf(p); if (!fresh && this.word && k !== this.word && n < 60) { const e = 0.03; if (wordOf(p - e) === this.word || wordOf(p + e) === this.word) k = this.word; }
    this.el.classList.remove('is-think', 'is-rest'); this.i.style.setProperty('--at', this.at(p)); if (k !== this.word) { this.word = k; this.el.dataset.k = k; this.b.textContent = Tug.plain ? Tug.plain('keo1_' + k) : t('keo_' + k); /* chuyến đầu: chữ nói thẳng thắng hay thua (road-why.js, oddsWords) */ this.b.animate([{ scale: 1.25 }, { scale: 1 }], { duration: 240, easing: 'ease-out' }); } this.p = p;
  }
  /** Bàn vừa đổi: mũi tên lên hay xuống so với kèo trước đó. */
  moved(was) { const d = this.p - was; this.em.className = ''; if (Math.abs(d) < 0.05) return 0; void this.em.offsetWidth; this.em.className = d > 0 ? 'up' : 'down'; return d; }
}
