// Đồ dùng chung cho các màn sau trận của Hành Trình (road-loot, road-rooms, road-end).
import { tr, addTexts } from './road.js';
import texts from '../data/lang/en/roadrooms.js';
import { RoomShot } from '../view/roadrooms.js';
import { ARENA } from '../run/league.js';
import { nick } from '../run/lrun.js';
import { PART, nameOf } from '../data/parts.js';
import { art, esc, thumb } from './widgets.js';
import { play } from '../audio.js';
let said = 0;
/** Chữ của các màn này. Nạp ở lần gọi đầu, vì road.js và road-screens.js gọi vòng nhau. */
export const T = (k, v) => { if (!said) { said = 1; addTexts(texts); } return tr(k, v); };
export const nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), raf = () => Promise.race([new Promise((ok) => requestAnimationFrame(ok)), nap(120)]);
export const nameIt = (it) => esc(nick(it.id) || PART[it.id]?.name || nameOf(it.id, it.tier || 0)), pic = (it) => `<img src="${thumb(it)}" alt="">`;
export const ask = (s) => `<h2 class="rd__ask">${s}</h2>`, wide = () => innerWidth >= 1200 && innerHeight >= 600;
/** Mở một phòng: che, dọn, thanh trên, dựng cảnh. Trả cảnh, hoặc null nếu người chơi đã đi chỗ khác. */
export async function room(J, mode, kind, opt = {}) {
  await J.cover(); if (J.F.on) { J.F.close(); J.F.from = null; } const id = J.open(mode); J.bar(); const v = await J.view(ARENA[J.run.s.ch]); if (id !== J.id) return null; const s = await J.swap(async () => { const q = new RoomShot(v, kind); await q.build(opt); return q; }); if (s) { s.aim(); s.place = () => J.place?.(); } return s;
}
/** Phòng đã đứng xong: đặt nút, mở màn che. */
export async function ready(J) { J.place?.(); await raf(); await raf(); J.lit(); J.uncover(); }
/** Đặt e ở điểm ảnh (x, y), giữ trong màn. */
export const pin = (e, x, y) => { e.style.left = x.toFixed(1) + 'px'; e.style.top = y.toFixed(1) + 'px'; };
/** Vật nhỏ bay từ (x0, y0) tới phần tử `to` rồi gọi done. Dùng cho xu và tim. */
export function fly(J, html, n, [x0, y0], to, done) {
  const b = to?.getBoundingClientRect(); if (!b || J.still) { done?.(); return Promise.resolve(); } const L = []; for (let i = 0; i < n; i++) { const e = document.createElement('i'); e.className = 'rm__fly'; e.innerHTML = html; J.el.append(e); const x1 = b.x + b.width / 2, y1 = b.y + b.height / 2, a = (i / n - 0.5) * 2.2, xm = x0 + Math.sin(a) * 90, ym = y0 - 60 - Math.cos(a) * 60, at = (x, y, s) => `translate(${x.toFixed(0)}px,${y.toFixed(0)}px) translate(-50%,-50%) scale(${s})`; const q = e.animate([{ transform: at(x0, y0, 0.3), opacity: 0 }, { transform: at(xm, ym, 1.1), opacity: 1, offset: 0.35, easing: 'ease-in' }, { transform: at(x1, y1, 0.55), opacity: 1 }], { duration: 620, delay: i * 45, fill: 'both', easing: 'ease-out' }); L.push(Promise.race([q.finished.catch(() => {}), nap(1400)]).then(() => { e.remove(); if (!i) done?.(); })); } return Promise.all(L);
}
export const COIN = () => `<img src="${art('em-gold')}" alt="">`;
/** Số xu trên thanh trên, nhảy một cái khi đổi. */
export function gold(J, n) { const e = J.barEl.querySelector('.rd__g'); if (!e) return; if (e.textContent !== String(n)) e.animate([{ scale: 1 }, { scale: 1.3 }, { scale: 1 }], 260); e.textContent = n; }
/** Chọn một trong các nút data-p, thanh trên vẫn dùng được. */
export const choose = (J, ok = () => true) => new Promise((done) => { J.onPick = (k) => { if (J.barKey(k)) return; if (!ok(k)) return void play('ui_error', { vol: 0.4 }); J.onPick = null; done(k); }; });
