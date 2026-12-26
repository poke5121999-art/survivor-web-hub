// Nút QUAY! cũng là sợi dây: chạm là phóng như thường; giữ thì dây căng dần, thả đúng vạch sáng là "Căng dây!", giữ quá thì dây tuột về như thường.
// Dùng chung cho mọi giải. Ai cầm nút thì gọi start(nút) lúc đặt tay, end() lúc nhấc tay (trả true khi căng đúng). Luật: Match.cord() ở sim/match.js.
import { play, loopSet, loopStop } from '../audio.js';

/** hold: chạm ngắn hơn chừng này thì chưa tính là giữ; t: từ đó tới lúc dây căng hết (giây); a..b: vạch sáng. */
export const CORD = { hold: 0.16, t: 1.3, a: 0.68, b: 0.94 };
export class Cord {
  /** onTick(k): dây căng tới đâu (0..1), để con quay rung theo. */
  constructor(onTick = () => {}) { this.onTick = onTick; this.btn = null; this.k = 0; }
  static skin(btn) { let e = btn.querySelector('.cord'); if (!e) { e = document.createElement('i'); e.className = 'cord'; e.innerHTML = '<i></i><u></u>'; e.style.setProperty('--a', CORD.a * 100 + '%'); e.style.setProperty('--b', CORD.b * 100 + '%'); btn.prepend(e); } return e; }
  start(btn) { if (this.btn) return; this.btn = btn; this.fill = Cord.skin(btn).firstChild; this.t0 = performance.now(); this.k = 0; this.slip = this.hot = false; btn.classList.add('is-wind'); const id = (this.run = (this.run || 0) + 1), f = () => { if (!this.btn || this.run !== id) return; this.tick(); requestAnimationFrame(f); }; requestAnimationFrame(f); }
  /** Nút bị vẽ lại giữa chừng: chuyển phần dây sang nút mới. */
  swap(btn) { this.btn = btn; this.fill = Cord.skin(btn).firstChild; btn.classList.add('is-wind'); if (this.hot) btn.classList.add('is-hot'); if (this.slip) btn.classList.add('is-slip'); }
  tick() {
    const t = (performance.now() - this.t0) / 1000 - CORD.hold; if (t <= 0) return; let k = t / CORD.t; if (k > 1) { if (!this.slip) { this.slip = true; this.btn.classList.add('is-slip'); } k = Math.max(0.12, 1 - (k - 1) * 6); }
    this.k = k; const hot = !this.slip && k >= CORD.a && k <= CORD.b; if (hot !== this.hot) { this.hot = hot; this.btn.classList.toggle('is-hot', hot); if (hot) play('ui_snap', { vol: 0.9, rate: 1.5 }); }
    this.fill.style.transform = `scaleX(${k.toFixed(3)})`; loopSet('cord', 'spin', { vol: 0.25 + 0.55 * k, rate: 0.55 + 1.25 * k }); this.onTick(this.slip ? 0 : k);
  }
  /** Nhấc tay. held: có giữ thật hay chỉ là một cú chạm. */
  end() { const b = this.btn; if (!b) return false; this.tick(); this.held = performance.now() - this.t0 > CORD.hold * 1000; const ok = this.hot; this.btn = null; loopStop('cord'); b.classList.remove('is-wind', 'is-hot', 'is-slip'); this.fill.style.transform = ''; this.onTick(0); return ok; }
}
