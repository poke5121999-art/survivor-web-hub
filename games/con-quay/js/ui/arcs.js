// Tác động bay từ món gây ra tới chỗ nhận, chữ dán trên món, và dải part trong trận. Học từ cách Chợ Phiên kể trận: mỗi loại một màu, chạm rồi số mới hiện.
import { PART, nameOf } from '../data/parts.js';
import { CHARMS } from '../data/combos.js';
import { esc, thumb } from './widgets.js';

/** Màu và thời gian bay (ms) theo loại tác động. */
export const KIND = {
  dmg: ['#ff5b3a', 210], crit: ['#ffd23d', 190], burn: ['#ff8a1f', 240], poison: ['#8fe03a', 300], shield: ['#ffe14a', 320], heal: ['#6dff9a', 340], drain: ['#c86bff', 260], charge: ['#4cc4ff', 220],
  haste: ['#5cf2d0', 240], slow: ['#a98bd6', 260], freeze: ['#c4f4ff', 240], buff: ['#b6ff7a', 200],
};
const N = 26, T = 14;
export class ArcLayer {
  constructor(root, replay, rect) {
    this.replay = replay; this.rect = rect;
    const box = document.createElement('div'); box.className = 'arcs'; box.setAttribute('aria-hidden', 'true'); this.o = []; this.t = []; this.i = this.j = 0; this.lastT = new WeakMap();
    for (let i = 0; i < N; i++) { const e = document.createElement('i'); box.append(e); this.o.push(e); }
    for (let i = 0; i < T; i++) { const e = document.createElement('b'); box.append(e); this.t.push(e); }
    root.append(box);
  }
  fly(kind, x0, y0, x1, y1, k = 1, done) {
    const [col, ms] = KIND[kind] || KIND.buff, e = this.o[(this.i = (this.i + 1) % N)], dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy); if (d < 4) return done?.();
    const bend = Math.min(70, d * 0.22) * (this.i & 1 ? 1 : -1), mx = (x0 + x1) / 2 - dy / d * bend, my = (y0 + y1) / 2 + dx / d * bend, a0 = Math.atan2(my - y0, mx - x0), a1 = Math.atan2(y1 - my, x1 - mx), big = kind === 'crit' ? 1.5 : 1, st = Math.min(3.2, 1 + d / 130);
    e.style.setProperty('--c', col); e.getAnimations().forEach((a) => a.cancel());
    const P = (x, y, a, s, sy) => `translate(${x}px,${y}px) rotate(${a}rad) scale(${s},${sy})`;
    const an = e.animate([{ transform: P(x0, y0, a0, 0.6, 0.6), opacity: 0.2 }, { transform: P(mx, my, (a0 + a1) / 2, st * big, big), opacity: 1, offset: 0.5 }, { transform: P(x1, y1, a1, 0.9 * big, big * 1.1), opacity: 1, offset: 0.94 }, { transform: P(x1, y1, a1, 1.8 * big, big * 1.8), opacity: 0 }], { duration: (ms + d * 0.12) * k, easing: 'linear' });
    if (done) setTimeout(done, (ms + d * 0.12) * k * 0.94);
  }
  /** Chữ nhỏ dán trên món vừa nhận tác động. Cùng một món thì không dồn dập hơn 0,35 giây. */
  tag(el, text, kind) {
    if (!el) return; const now = performance.now(); if (now - (this.lastT.get(el) || 0) < 350) return; this.lastT.set(el, now);
    const r = this.rect(el), e = this.t[(this.j = (this.j + 1) % T)], down = r.top < innerHeight / 2; e.textContent = text; e.style.color = (KIND[kind] || KIND.buff)[0]; e.getAnimations().forEach((a) => a.cancel());
    const land = innerWidth > innerHeight, x = land ? (r.left < innerWidth / 2 ? r.right + 38 : r.left - 38) : Math.max(34, Math.min(innerWidth - 34, r.left + r.width / 2)), y = land ? r.top + r.height / 2 : down ? r.bottom + 9 : r.top - 9, s = land ? 0 : down ? 1 : -1;
    e.animate([{ transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(1.5)`, opacity: 0 }, { transform: `translate(${x}px,${y}px) translate(-50%,-50%)`, opacity: 1, offset: 0.14 }, { transform: `translate(${x}px,${y + 12 * s}px) translate(-50%,-50%)`, opacity: 1, offset: 0.75 }, { transform: `translate(${x}px,${y + 18 * s}px) translate(-50%,-50%)`, opacity: 0 }], { duration: 900 });
    el.style.setProperty('--by', (KIND[kind] || KIND.buff)[0]); this.replay(el, 'is-hitby');
  }
}
/** Dải part của một con quay: part vòng theo đúng thứ tự cung, món khảm nằm trong món chủ, rồi bốn món thân. */
export function strip(spec) {
  const cell = (key, it, cls, inner = '') => `<div class="pt t${it.tier} el-${PART[it.id].el} ${cls}" data-pt="${key}" title="${esc(nameOf(it.id, it.tier))}"><img src="${thumb(it)}" alt=""><i class="pt__cd"></i>${it.charm ? `<u class="el-${CHARMS[it.charm].el}"></u>` : ''}${inner}</div>`;
  const ring = [...(spec.ring || [])].sort((a, b) => a.at - b.at).map((r) => cell('r' + r.at, r, 'n' + PART[r.id].size, (r.in || []).map((q, i) => `<div class="pt pt--in t${q.tier}" data-pt="i${r.at}-${i}"><img src="${thumb(q)}" alt=""></div>`).join(''))).join('');
  const body = ['disk', 'joint', 'tip', 'launcher'].filter((z) => spec[z] && PART[spec[z].id]).map((z) => cell(z, spec[z], 'pt--body')).join('');
  return `<div class="strip">${ring}<div class="strip__body">${body}</div></div>`;
}
