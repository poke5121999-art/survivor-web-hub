// Vệt bay từ món gây ra tới chỗ nhận, và cột thẻ món trong trận. Học từ cách Chợ Phiên kể trận: mỗi loại một màu, chạm rồi số mới hiện.
import { PART, nameOf } from '../data/parts.js';
import { esc, thumb } from './widgets.js';

/** Màu và thời gian bay (ms) theo loại tác động. */
export const KIND = {
  dmg: ['#ff5b3a', 210], crit: ['#ffd23d', 190], burn: ['#ff8a1f', 240], poison: ['#8fe03a', 300], shield: ['#ffe14a', 320], heal: ['#6dff9a', 340], drain: ['#c86bff', 260], charge: ['#4cc4ff', 220],
  haste: ['#5cf2d0', 240], slow: ['#a98bd6', 260],
};
const N = 6; // nhiều nhất sáu vệt cùng lúc: hơn nữa thì mắt không theo kịp mà máy yếu phải ghép thêm lớp
export class ArcLayer {
  constructor(root) {
    const box = document.createElement('div'); box.className = 'arcs'; box.setAttribute('aria-hidden', 'true'); this.o = []; this.i = 0;
    for (let i = 0; i < N; i++) { const e = document.createElement('i'); box.append(e); this.o.push({ e, a: null }); } root.append(box);
  }
  clear() { for (const q of this.o) q.a?.cancel(); }
  fly(kind, x0, y0, x1, y1, k = 1) {
    const [col, ms] = KIND[kind] || KIND.haste, q = this.o[(this.i = (this.i + 1) % N)], dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy); if (d < 4) return;
    const bend = Math.min(70, d * 0.22) * (this.i & 1 ? 1 : -1), mx = (x0 + x1) / 2 - dy / d * bend, my = (y0 + y1) / 2 + dx / d * bend, a0 = Math.atan2(my - y0, mx - x0), a1 = Math.atan2(y1 - my, x1 - mx), big = kind === 'crit' ? 1.5 : 1, st = Math.min(3.2, 1 + d / 130);
    const P = (x, y, a, s, sy) => `translate(${x | 0}px,${y | 0}px) rotate(${a.toFixed(2)}rad) scale(${s.toFixed(2)},${sy})`;
    if (q.c !== col) q.e.style.setProperty('--c', (q.c = col)); q.a?.cancel();
    q.a = q.e.animate([{ transform: P(x0, y0, a0, 0.6, 0.6), opacity: 0.2 }, { transform: P(mx, my, (a0 + a1) / 2, st * big, big), opacity: 1, offset: 0.5 }, { transform: P(x1, y1, a1, 0.9 * big, big * 1.1), opacity: 1, offset: 0.94 }, { transform: P(x1, y1, a1, 1.8 * big, big * 1.8), opacity: 0 }], (ms + d * 0.12) * k);
  }
}
/** Cột thẻ của một con quay: món trên vòng theo đúng thứ tự cung, đồ khảm là chấm tròn ở góc thẻ. Màn che và vạch sáng (pt__cd) chỉ kéo xuống khi món có hồi chiêu, kể cả hồi chiêu do bùa cho. */
export function strip(spec) {
  const cell = (r) => `<div class="pt t${r.tier} el-${PART[r.id].el}" data-pt="r${r.at}" title="${esc(nameOf(r.id, r.tier))}"><img src="${thumb(r)}" alt=""><span class="pt__w"><i class="pt__cd"></i></span><i class="pt__f"></i>${(r.in || []).map((q, i) => `<img class="pt--in" style="--i:${i}" data-pt="i${r.at}-${i}" src="${thumb(q)}" alt="">`).join('')}<i class="pt__bd"></i></div>`;
  return `<div class="strip">${[...(spec.ring || [])].sort((a, b) => a.at - b.at).map(cell).join('')}</div>`;
}
