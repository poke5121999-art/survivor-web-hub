// Hiệu ứng nhận diện của từng part: nhìn hình là biết part nào vừa ra tay. Khác nhau ở HÌNH và CÁCH ĐỘNG, không chỉ ở màu.
//   SIG[tên](fx, ctx)   ctx = { side, p (mình), q hoặc foeP (đối thủ), part, e }   Tên: mọi c.fx('...') + mọi `sig` trong parts.js
//   SIG.bolt | SIG['shot-feather'] SIG['hit-feather'] SIG['shot-mini'] SIG['hit-mini']
//   HIT_SIG: part đánh trúng mà sim không gọi c.fx — phần hình tự gọi SIG[HIT_SIG[id]] lúc `clash` nếu muốn thấy nét riêng.
// Tất cả vẽ qua sigkit.js: tối đa 3 lượt vẽ cho mọi hiệu ứng cộng lại, cộng tia lửa/khói/đèn của fx.js.
import { VIEW_PACKS } from './packs/index.js';
import { addSfx } from '../audio.js';
import { kit, V, R, TAU, E, sm, mix, cl, floorY } from './sigkit.js';
export { kit };
const UP = V(0, 1, 0);
export const HIT_SIG = { 'nanh-than': 'ember-bite', 'lo-ren': 'forge-glow', 'kim-thu-loi': 'rod-spark', 'canh-phuong': 'feather-cut', 'chong-chong': 'pinwheel', 'rang-doi': 'bat-bite', 'dinh-tan': 'rivet', 'bi-sat': 'balls-hit', 'man-suong': 'mist', 'da-ong': 'stone-grow', 'dong-xu-co': 'coin-tap', 'dao-xung': 'pulse-tap', 'dong-ho-cat': 'sand-tap' };

/** Khung làm việc: a mình, b đối thủ, d hướng tới đối thủ, n vuông góc, m điểm chạm; o(gốc, dọc, ngang, cao). */
function H(fx, c) {
  const k = kit(fx), a = c.p.clone(), b = (c.q || c.foeP || fx.topPos(1 - c.side)).clone(), d = b.clone().sub(a); d.y = 0; const L = d.length(); L > 0.01 ? d.divideScalar(L) : d.set(1, 0, 0);
  const n = V(-d.z, 0, d.x), o = (p, x = 0, s = 0, y = 0) => V(p.x + d.x * x + n.x * s, p.y + y, p.z + d.z * x + n.z * s), m = o(b, -R * 0.95);
  const ground = (p, y = 0.05) => V(p.x, floorY(p.x, p.z) + y, p.z);
  const ln = (p0, p1, w, col, x = {}) => k.s({ f: (u, t, q, out) => out.lerpVectors(p0, p1, u), w, c: col, ...x });
  const circ = (p, r, y, x = {}) => k.s({ f: (u, t, q, out) => { const an = (x.a0 || 0) + u * (x.sw ?? TAU) + (x.sp || 0) * t, rr = typeof r === 'function' ? r(q, u) : r; out.set(p.x + Math.cos(an) * rr, p.y + (typeof y === 'function' ? y(q, u) : y), p.z + Math.sin(an) * rr); }, w: 0.2, wf: x.sw ? undefined : () => 1, ...x });
  return { k, r: (x, y) => k.r(x, y), a, b, d, n, L, o, m, ground, ln, circ, side: c.side, foe: 1 - c.side, dir: (an, y = 0) => V(Math.cos(an), y, Math.sin(an)), rd: (y = 0.6) => { const an = k.r(TAU); return V(Math.cos(an), k.r(y * 0.3, y), Math.sin(an)); }, mul: (v, s) => v.clone().multiplyScalar(s) };
}
const FIRE = ['#fff6d8', '#ffb03a', '#b8320a'], BLUE = ['#ffffff', '#7ad4ff', '#1b4fd0'], STEEL = ['#ffffff', '#ffd9a0', '#a0400c'];

export const SIG = {
  // ═════════════ LỬA
  'ember-bite'(fx, c) { // một chiếc nanh than khổng lồ cắm xuống rồi vỡ vụn thành than
    const h = H(fx, c), { k, m, o, d } = h, Y = o(V(), -0.55, 0, 1).normalize();
    k.q('fang', { p: o(m, -0.6, 0, 3.0), s: [2.7, 4.3], Y, life: 0.5, er: 1, out: 0.42, in: 0.02, h: 1.5, b: 1.4, u: (q, t) => { const e = sm(0, 0.09, t); q.P.addScaledVector(Y, -1.5 * e); q.ky = 1 + 0.35 * (1 - e); } });
    k.f('crack', { p: m, s: 3.2, r: [0.2, 1], life: 0.7, d: 0.07, c: '#ff6a14', h: 2.4, add: 0.8, d1: 1 });
    fx.after(0.07, () => { fx.light(m, { color: '#ff7a1f', r: 3.4, k: 1.1, life: 0.3 }); fx.sparks({ p: m, n: 12, dir: UP, cone: 70, speed: [2, 7], life: [0.3, 0.7], gravity: 5, colors: FIRE, size: 0.06 }); });
  },
  'feather-cut'(fx, c) { // cánh phượng quét ngang: ba lông vũ xếp quạt chém qua điểm chạm
    const { k, m, o, n, d } = H(fx, c);
    for (let i = 0; i < 4; i++) { const an = -0.9 + i * 0.6, Y = o(V(), Math.cos(an), Math.sin(an) * 1.0, 0.35).normalize(); k.q('feather', { p: o(m, -1.0), s: [1.25, 3.7], Y, life: 0.36, d: i * 0.03, s0: 0.3, e: 'back', er: 1, h: 1.3, b: 1, u: (q, t, x) => q.P.addScaledVector(Y, 1.1 * E.out(x)) }); }
  },
  'feather-shot'(fx, c) { SIG['shot-feather'](fx, c); },
  'shot-feather'(fx, c) { // lông vũ dài xoáy như phi tiêu, vệt lửa mảnh
    const h = H(fx, c), { k, a, o, n } = h, T = c.e?.t || 0.34, foe = h.foe, p0 = o(a, 0.2, 0, 0.6), P = V(), pos = (x, out) => { const q = fx.topPos(foe); out.lerpVectors(p0, q, x); out.y += Math.sin(x * Math.PI) * 1.5; return out.addScaledVector(n, Math.sin(x * Math.PI) * 1.1); };
    k.q('feather', { p: p0, s: [1.5, 3.6], Y: V(1, 0, 0), life: T, in: 0.02, out: 0.95, h: 1.7, b: 1, u: (q, t, x) => { pos(x, q.P); pos(Math.min(1, x + 0.04), P); q.Y.subVectors(P, q.P).multiplyScalar(x > 0.97 ? 1 : 1); if (q.Y.lengthSq() < 1e-5) q.Y.copy(h.d); q.kx = 0.45 + 0.55 * Math.abs(Math.cos(t * 26)); } });
    k.s({ f: (u, t, x, out) => pos(cl(x * 1.3 - (1 - u) * 0.42), out), w: 0.75, c: '#ff3a08', c1: '#ffd27a', life: T * 1.25, out: 0.7, st: 3, wf: (u) => u ** 0.7, h: 1.6 });
    for (let i = 0; i < 3; i++) k.q('feather', { p: o(a, 0, 0, 0.5), s: [0.35, 0.9], tum: 7, v: h.rd(1.2).multiplyScalar(3), g: 5, dr: 1.5, life: 0.6, out: 0.4 });
  },
  'hit-feather'(fx, c) {
    const { k, b, r, rd } = H(fx, c);
    k.q('burst', { p: b, s: 3.4, life: 0.13, c: '#ffb03a', h: 2, add: 0.6, s0: 0.5, b: 1.6 });
    for (let i = 0; i < 9; i++) k.q('feather', { p: b, s: [0.65, 1.7], tum: r(4, 9), v: rd(1.1).multiplyScalar(r(3, 6)), g: 4, dr: 2.4, life: r(0.6, 0.95), er: 0.9, out: 0.35, h: 1.2 });
    fx.light(b, { color: '#ff8a2a', r: 3.5, k: 1.2, life: 0.25 }); fx.sprite('flame', b, { size: 1.2, life: 0.4, color: '#ff7a1f' });
  },
  'forge-glow'(fx, c) { // cửa lò mở: ô lưới sắt nung đỏ phóng to trước mặt, ba nhịp búa rèn làm nó loé
    const h = H(fx, c), { k, a, m, side } = h, p = V(a.x, a.y + 1.5, a.z), S = 1.15, beat = (t) => Math.exp(-((t % 0.15) * 22));
    k.q('soft', { p, fol: side, s: 5, life: 0.55, c: '#ff5a10', h: 1.8, add: 0.7, b: 1, u: (q, t) => { q.h = 1 + 2 * beat(t); } });
    for (let v = 0; v < 2; v++) for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.72 * S; k.q('bar', { p, fol: side, s: [0.44, 2.9 * S], rot: v * Math.PI / 2, life: 0.55, c: '#ff8a2a', h: 1.8, b: 1.5, out: 0.7, u: (q, t) => { q.h = 1.2 + 3 * beat(t); const e = E.out(cl(t / 0.08)); if (v) q.P.y += x; else q.P.x += x; q.ky = e; } }); }
    for (let i = 0; i < 3; i++) fx.sparks({ p: V(p.x, p.y - 0.4, p.z), n: 12, dir: UP, cone: 60, speed: [7, 15], delay: i * 0.15, colors: FIRE, size: 0.07, gravity: 26, life: [0.25, 0.5] });
    fx.light(a, { color: '#ff7a1f', r: 4, k: 1, life: 0.5 });
  },
  firecracker(fx, c) { // xác pháo giấy đỏ + ba tiếng nổ lệch nhịp + một cuộn khói
    const h = H(fx, c), { k, m, o, r, rd } = h;
    [[0, 0, 0.2], [0.07, 0.7, 0.9], [0.15, -0.65, 0.5]].forEach(([d, s, y], i) => {
      const p = o(m, r(-0.3, 0.3), s, y); k.q('burst', { p, s: 1.9 - i * 0.15, d, life: 0.09, in: 0, out: 0.5, c: ['#fff0b0', '#ffd23f', '#ff8a3a'][i], h: 2.2, add: 0.4, s0: 0.6, rot: r(6), b: 1.6 });
      for (let j = 0; j < 9; j++) k.q('paper', { p, d, s: r(0.22, 0.42), tum: r(8, 20), v: rd(1.4).multiplyScalar(r(3, 8)), g: 8, dr: 2.6, life: r(0.55, 0.9), out: 0.75, in: 0, bo: 1 });
      fx.sprite('smoke', p, { size: 0.9, life: 0.7, color: '#d9d4cc', alpha: 0.6, delay: d + 0.04, vel: V(0, 1.6, 0), add: 0 });
    });
    k.s({ f: (u, t, x, out) => { const an = u * 7 + t * 3, q = 0.1 + u * 0.5; out.set(m.x + Math.cos(an) * q, m.y + 0.4 + u * 2.3 * E.out(x), m.z + Math.sin(an) * q); }, w: 0.3, st: 3, c: '#cfc8c0', a: 0.75, life: 0.85, wf: (u) => 0.3 + u, h: 0.8 });
    fx.light(m, { color: '#ffb84a', r: 3, k: 1.1, life: 0.22 }); fx.shake(0.05, 0.12);
  },
  'firecracker-last'(fx, c) { // cả tràng nổ chạy vòng quanh đối thủ, rồi quả đùng
    const h = H(fx, c), { k, b, r, rd } = h;
    for (let i = 0; i < 7; i++) {
      const an = i / 7 * TAU, p = V(b.x + Math.cos(an) * 1.5, b.y + 0.3 + (i % 2) * 0.5, b.z + Math.sin(an) * 1.5), d = i * 0.045;
      k.q('burst', { p, s: 1.4, d, life: 0.09, in: 0, c: i % 2 ? '#ffd23f' : '#ff5a2a', h: 2, add: 0.4, rot: r(6), b: 1 });
      for (let j = 0; j < 4; j++) k.q('paper', { p, d, s: r(0.22, 0.4), tum: r(8, 18), v: rd(1.3).multiplyScalar(r(3, 7)), g: 7, dr: 2.2, life: 0.85, out: 0.8, bo: 1 });
    }
    k.after(0.34, () => {
      k.q('burst', { p: b, s: 5.4, life: 0.15, in: 0, c: '#fff2c0', h: 2.4, add: 0.35, s0: 0.5, b: 2 }); k.q('burst', { p: b, s: 7, life: 0.2, c: '#e01a1a', h: 1.6, add: 0.3, s0: 0.4, rot: 0.5, b: 1.4 });
      for (let j = 0; j < 26; j++) k.q('paper', { p: b, s: r(0.28, 0.6), tum: r(8, 20), v: rd(1.7).multiplyScalar(r(5, 12)), g: 8, dr: 2, life: r(0.7, 1), out: 0.8, bo: 1 });
      fx.sparks({ p: b, n: 30, dir: UP, cone: 85, speed: [8, 20], colors: FIRE }); fx.light(b, { color: '#ffb84a', r: 6, k: 2, life: 0.35 }); fx.wave(b, { k: 1.2, r: 6 }); fx.shake(0.16, 0.25); fx.stop(0.05);
      for (let i = 0; i < 4; i++) fx.sprite('smoke', b, { size: 1.6, life: 0.9, color: '#c9c2ba', vel: rd(0.6).multiplyScalar(2.4), add: 0 });
    });
  },
  'phoenix-open'(fx, c) { // hai cánh phượng bằng lông vũ xoè ra hai bên rồi vỗ một nhịp
    const h = H(fx, c), { k, a, side } = h;
    for (const s of [-1, 1]) for (let l = 0; l < 2; l++) for (let i = 0; i < 7 - l * 2; i++) {
      const u = i / 6; k.q('feather', { p: a, fol: side, s: [0.85, (2.5 - l * 0.8) * (1 - 0.28 * Math.abs(u - 0.45))], Y: V(s, 1, 0), life: 0.95, d: i * 0.022, in: 0.03, er: 1, out: 0.62, h: l ? 2 : 1.35, b: 1 - l * 0.2, u: (q, t) => {
        const op = E.back(cl(t / 0.22)), fl = Math.sin(cl((t - 0.34) / 0.3) * Math.PI) * 0.5, an = mix(1.45, 0.05 + u * 1.25, op) - fl; q.Y.set(Math.cos(an) * s, Math.sin(an) + 0.05, 0.12); q.P.addScaledVector(q.Y, 0.85 + (6 - i) * 0.08); q.P.x += s * (0.25 + (1 - u) * 0.5) * op; q.P.y += 0.3; q.ky = 0.4 + 0.6 * op; } });
    }
    fx.floor('fire', a, { r: 3.4, color: '#ff6a1f', life: 1.1 }); fx.light(a, { color: '#ff8a2a', r: 6, k: 1.7, life: 0.8 }); fx.wave(a, { k: 0.8, r: 5 }); fx.ring(a, { r0: 0.8, r1: 4, color: '#ffb03a', life: 0.4 });
  },
  flint(fx, c) { // một vệt quẹt thẳng băng trên sàn, đầu vệt bật lên MỘT ngọn lửa
    const h = H(fx, c), { k, a, o, n, ground } = h, p0 = ground(o(a, 0, -2.6)), p1 = ground(o(a, 0, 1.4));
    h.ln(p0, p1, 0.2, '#fff0b0', { life: 0.3, hd: (x) => cl(x * 4), tl: (x) => sm(0.35, 1, x), h: 3 }); fx.sparks({ p: p1, dir: n, n: 18, cone: 14, speed: [10, 20], colors: FIRE, delay: 0.05 });
    k.q('flame', { p: V(p1.x, p1.y + 1.0, p1.z), s: [1.5, 2.1], d: 0.07, life: 0.62, s0: 0.1, e: 'back', er: 0.95, out: 0.6, h: 1.5, b: 0.8, u: (q, t) => { q.ky = 1 + 0.12 * Math.sin(t * 30); q.kx = 1 - 0.1 * Math.sin(t * 30); } });
    k.after(0.08, () => fx.light(p1, { color: '#ffb84a', r: 3.4, k: 1.2, life: 0.4 }));
  },
  skid(fx, c) { // vệt cao su cháy ngắn sau mũi
    const { k, a, d } = H(fx, c); k.f('tread', { p: V(a.x - d.x * 1.5, 0, a.z - d.z * 1.5), s: 2.6, rot: Math.atan2(d.z, d.x) + Math.PI / 2, c: '#ff6a2a', add: 0.5, h: 2, life: 0.6 }); fx.sprite('smoke', a, { size: 0.6, life: 0.5, color: '#9a9088', alpha: 0.5, add: 0 });
  },
  'tire-worn'(fx, c) { // vân lốp đen hằn thành vòng tròn, khói cao su bốc quanh
    const h = H(fx, c), { k, a, r, side } = h;
    for (let i = 0; i < 6; i++) { const an = i / 6 * TAU, p = V(a.x + Math.cos(an) * 1.7, 0, a.z + Math.sin(an) * 1.7); k.f('tread', { p, s: 1.85, rot: an, d: i * 0.035, c: '#1c1614', add: 0, a: 0.95, life: 0.9, out: 0.7, hot: 0 }); fx.sprite('smoke', V(p.x, a.y - 0.2, p.z), { size: 1.2, life: 0.9, color: '#5a5450', vel: V(Math.cos(an) * 1.2, 1.4, Math.sin(an) * 1.2), delay: i * 0.035, add: 0 }); }
    h.circ(a, 1.7, -0.6, { c: '#ff5a1a', w: 0.16, life: 0.6, hd: (x) => cl(x * 3), h: 2 });
  },
  'grinder-entry'(fx, c) { // đĩa mài: tia lửa xoáy pháo hoa cà quay quanh chân con quay
    const h = H(fx, c), { k, a, dir, side } = h;
    for (let i = 0; i < 18; i++) { const a0 = i / 18 * TAU; k.q('needle', { p: a, fol: side, s: [0.24, 2.2], Y: UP.clone(), life: 0.8, d: (i % 3) * 0.05, c: i % 3 ? '#ffb03a' : '#fff2c0', h: 3, add: 0.9, u: (q, t, x) => { const an = a0 - t * 13, s = 0.9 + 1.3 * E.out(x); q.Y.set(Math.cos(an - 1.15), 0.05, Math.sin(an - 1.15)).multiplyScalar(-1); q.P.set(q.P.x + Math.cos(an) * s, q.P.y - 0.35, q.P.z + Math.sin(an) * s); } }); }
    k.f('ringT', { p: a, fol: side, s: 3.4, c: '#ff6a14', life: 0.8, h: 2, spin: 9 });
    for (let i = 0; i < 4; i++) fx.sparks({ p: a, n: 9, dir: dir(i * 1.57, 0.3), cone: 30, speed: [9, 20], delay: i * 0.09, colors: FIRE }); fx.light(a, { color: '#ffa03a', r: 5, k: 1.4, life: 0.8 });
  },

  // ═════════════ SÉT
  'rod-spark'(fx, c) { // sét từ TRỜI đánh thẳng đứng xuống cột, ba khoanh sứ trắng bật lên
    const h = H(fx, c), { k, a, side } = h, top = V(a.x + 0.3, a.y + 7, a.z - 0.4);
    fx.bolt(top, V(a.x, a.y + 0.6, a.z), { color: '#8fdcff', width: 0.2, life: 0.24, branches: 2, jitter: 0.12 }); h.ln(top, a, 0.5, '#3a9cff', { life: 0.16, a: 0.7, h: 1.5 });
    for (let i = 0; i < 3; i++) h.circ(a, 0.95 - i * 0.14, (x) => 0.5 + i * 0.5 * E.back(cl(x * 1.6)), { c: '#ffffff', c1: '#ffffff', w: 0.24, st: 1, fr: 0, life: 0.5, d: 0.05 * i, h: 1.1 });
    k.q('star4', { p: V(a.x, a.y + 0.7, a.z), fol: side, s: 2.6, life: 0.16, c: '#cdeeff', h: 2.6, add: 0.9, b: 1.4 }); fx.light(a, { color: '#5ab8ff', r: 5, k: 1.7, life: 0.2 });
  },
  'tesla-bolt'(fx, c) { // vòng xuyến điện co dần lên đỉnh cuộn dây rồi toé vương miện
    const h = H(fx, c), { k, a, dir, r } = h;
    for (let i = 0; i < 4; i++) h.circ(a, (x) => 1.7 - 0.9 * E.io(x), (x) => mix(-0.6, 1.4, E.in(x)), { c: '#3aa8ff', w: 0.24, life: 0.34, d: i * 0.06, h: 2.4 });
    k.after(0.26, () => { for (let i = 0; i < 5; i++) { const p = V(a.x, a.y + 1.5, a.z), q = dir(i / 5 * TAU + r(0.5), 0.6).multiplyScalar(1.9).add(p); fx.bolt(p, q, { color: '#9fdcff', width: 0.08, life: 0.22, branches: 0, jitter: 0.4 }); } k.q('soft', { p: V(a.x, a.y + 1.5, a.z), s: 2.4, life: 0.2, c: '#7ad0ff', h: 2.6, add: 0.9, b: 1 }); });
  },
  bolt(fx, c) { // tia sét ngang từ mình sang đối thủ
    const h = H(fx, c), { k, a, b, o } = h, p = V(a.x, a.y + 1.1, a.z);
    fx.bolt(p, b, { color: '#6fc8ff', width: 0.22, life: 0.3, branches: 4, jitter: 0.26 }); fx.bolt(p, b, { color: '#dff4ff', width: 0.09, life: 0.24, branches: 2, jitter: 0.36 });
    k.q('star4', { p: b, s: 3.6, life: 0.2, c: '#a8e0ff', h: 2.6, add: 0.9, rot: 0.3, b: 1.6 }); fx.sparks({ p: b, n: 16, dir: UP, cone: 90, speed: [6, 15], colors: BLUE }); fx.light(b, { color: '#5ab8ff', r: 5, k: 1.8, life: 0.25 }); fx.wave(b, { k: 0.5, r: 3 });
  },
  'pulse-tap'(fx, c) { const { m, n, o, ln } = H(fx, c); ln(o(m, 0, -1.7, 0.4), o(m, 0, 1.7, 0.1), 0.16, '#5ac8ff', { life: 0.14, h: 3, hd: (x) => cl(x * 3) }); },
  'pulse-cut'(fx, c) { // đường xung vuông như máy hiện sóng chạy xuyên qua, rồi hai nhát chém thẳng tắp
    const h = H(fx, c), { k, a, b, o, ln } = h, p0 = o(b, -3.4, 0, 0.5), p1 = o(b, 3.4, 0, 0.5);
    k.s({ f: (u, t, x, out, j) => { const q = u * 6, f = q % 1, lvl = (i) => ([0, 1, 1, 0, 0, 1, 1, 0])[i % 8]; const i = Math.floor(j / 2) + (j % 2); out.lerpVectors(p0, p1, Math.floor(j / 2) / 12.5 + 0); out.y += lvl(i) ? 1.1 : -0.25; }, w: 0.2, wf: () => 1, c: '#2ab0ff', c1: '#d8f6ff', life: 0.34, h: 3, in: 0.02 });
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; ln(o(b, -2.2, 1.7 * s, 1.0), o(b, 2.2, -1.7 * s, -0.2), 0.34, '#bff0ff', { d: 0.08 + i * 0.12, life: 0.2, h: 3.4, hd: (x) => cl(x * 5), tl: (x) => sm(0.4, 1, x) }); }
    fx.light(b, { color: '#5ad0ff', r: 4, k: 1.3, life: 0.3 });
  },
  magnet(fx, c) { // nam châm chữ U, đường sức cong hai bên và mạt sắt chảy ngược về mình
    const h = H(fx, c), { k, a, b, n, d, side, r, o } = h, L = Math.max(2.4, h.L), Y = d.clone().multiplyScalar(-1);
    k.q('magnet', { p: o(a, 0.5, 0, 1.5), fol: side, s: 2.5, Y, life: 0.8, s0: 0.3, e: 'back', b: 1.4, h: 1.25, out: 0.75 });
    for (let i = 0; i < 6; i++) { const s = (i % 2 ? 1 : -1), w = (0.55 + (i >> 1) * 0.75) * s; k.s({ f: (u, t, x, out) => { const q = Math.sin(u * Math.PI); out.copy(b).addScaledVector(d, -L * u).addScaledVector(n, w * q * 1.2); out.y += 0.35 + q * 0.5; }, w: 0.17, c: s > 0 ? '#ff4a4a' : '#4a8cff', c1: '#ffffff', life: 0.72, d: (i >> 1) * 0.05, h: 1.9, hd: (x) => cl(x * 2.4), out: 0.65 }); }
    for (let i = 0; i < 16; i++) { const w = r(-1.8, 1.8), y = r(0.1, 1.1); k.q('needle', { p: b, s: [0.14, 0.6], Y, life: r(0.35, 0.6), d: r(0.25), c: '#c9d6e6', h: 1.4, add: 0.2, u: (q, t, x) => { const u = E.in(x), v = Math.sin(u * Math.PI); q.P.copy(b).addScaledVector(d, -L * u).addScaledVector(n, w * v); q.P.y += y; q.Y.copy(d).multiplyScalar(-1).addScaledVector(n, w / L * 3 * Math.cos(u * Math.PI)); } }); }
  },
  'rail-charge'(fx, c) { // hai thanh ray + tà vẹt trải ra trên sàn, mũi tên chạy dọc
    const h = H(fx, c), { k, a, b, d, n, ground, o } = h, L = Math.max(5.4, h.L + 1.6), ang = Math.atan2(d.z, d.x) + Math.PI / 2;
    for (const s of [-1, 1]) k.s({ f: (u, t, x, out) => { out.copy(a).addScaledVector(d, u * L).addScaledVector(n, s * 1.05); out.y = floorY(out.x, out.z) + 0.14; }, w: 0.34, c: '#2a8cff', c1: '#cfeeff', life: 0.75, hd: (x) => cl(x * 4), h: 2.8, wf: () => 1 });
    const N = Math.round(L / 0.6); for (let i = 0; i < N; i++) { const p = ground(o(a, (i + 0.5) / N * L), 0.1); k.q('bar', { p, s: [0.5, 2.7], X: d, Y: n, life: 0.6, d: i * 0.018, c: '#4a8cff', h: 1.1, a: 0.85, in: 0.02 }); }
    for (let i = 0; i < 3; i++) k.f('chev', { p: a, s: 2.2, rot: ang, d: i * 0.09, life: 0.42, c: '#aeeaff', h: 2.6, u: (q, t, x) => { q.x = a.x + d.x * L * E.in(x); q.z = a.z + d.z * L * E.in(x); } });
    fx.light(a, { color: '#4ab0ff', r: 4, k: 1.2, life: 0.4 });
  },
  'rail-dash'(fx, c) { const h = H(fx, c), { k, a, d, ground } = h; k.q('gear', { p: V(a.x, a.y - 0.3, a.z), s: 2.4, n: UP, spin: -16, life: 0.45, h: 1.3, b: 0 }); fx.sparks({ p: ground(a), n: 14, dir: d.clone().multiplyScalar(-1), cone: 22, speed: [8, 18], colors: STEEL }); },
  'rail-hit'(fx, c) { // cú đâm đoàn tàu: chùm vạch ngang xuyên suốt, vòng điện zíc zắc khoá quanh đối thủ
    const h = H(fx, c), { k, b, o, r, ln } = h;
    for (let i = 0; i < 7; i++) { const s = (i - 3) * 0.33, y = 0.9 - Math.abs(i - 3) * 0.25; ln(o(b, -3.2, s, y), o(b, 4.2, s * 1.7, y), 0.3 - Math.abs(i - 3) * 0.04, i % 2 ? '#5ac0ff' : '#e6faff', { life: 0.3, d: r(0.03), hd: (x) => cl(x * 3.4), tl: (x) => sm(0.2, 1, x) ** 0.7, h: 3 }); }
    for (let i = 0; i < 2; i++) k.s({ f: (u, t, x, out, j) => { const an = u * TAU, q = 1.35 + (j % 2 ? 0.26 : -0.14); out.set(b.x + Math.cos(an) * q, b.y + 0.15 + i * 0.6 + (j % 2 ? 0.2 : -0.2), b.z + Math.sin(an) * q); }, w: 0.17, wf: () => 1, c: '#7ad4ff', life: 0.8, d: 0.1 + i * 0.06, h: 2.4, u: 1 });
    fx.light(b, { color: '#5ab8ff', r: 5.5, k: 2, life: 0.3 }); fx.shake(0.12, 0.2); fx.wave(b, { k: 1, r: 4 }); fx.sparks({ p: b, dir: h.d, n: 22, cone: 24, speed: [12, 26], colors: BLUE });
  },
  'fuse-blow'(fx, c) { // ống cầu chì phóng to, dây chì loé rồi đứt, ống ám khói đen vỡ đôi
    const h = H(fx, c), { k, a, b, side, r, rd } = h, p = V(a.x, a.y + 2.2, a.z);
    k.q('fuse', { p, fol: side, s: 3.4, life: 0.34, s0: 0.4, e: 'back', h: 1.4, b: 1.4, out: 0.85, u: (q, t) => { q.al *= t > 0.16 ? 0.5 + 0.5 * Math.sign(Math.sin(t * 90)) : 1; } });
    k.after(0.3, () => { k.q('star4', { p, s: 4.4, life: 0.13, h: 3, add: 0.9, b: 2, c: '#ffffff' }); for (const s of [-1, 1]) k.q('fuse', { p, s: 2.2, c: '#3a3230', v: V(s * 3, 2.5, 0), g: 14, spin: s * 9, life: 0.5, b: 1.2 }); for (let i = 0; i < 8; i++) k.q('needle', { p, s: [0.2, 0.7], tum: 14, v: rd(1).multiplyScalar(5), g: 10, life: 0.5, c: '#cfefff', h: 1.6 }); fx.sprite('smoke', p, { size: 1.6, life: 0.7, color: '#2a2624', vel: V(0, 1.5, 0), add: 0 }); fx.light(a, { color: '#d8f0ff', r: 6, k: 2, life: 0.25 }); });
    for (let i = 0; i < 3; i++) k.s({ f: (u, t, x, out, j) => { const an = u * TAU + i + t * 6, q = 1.4 + (j % 2 ? 0.22 : -0.1); out.set(b.x + Math.cos(an) * q, b.y - 0.2 + i * 0.5, b.z + Math.sin(an) * q); }, w: 0.13, wf: () => 1, c: '#ffe27a', life: 0.7, d: 0.32 + i * 0.05, h: 2.2 });
  },
  counter(fx, c) { // hai vành quay ngược chiều, tia điện nối giữa
    const h = H(fx, c), { a, side, dir, r } = h; for (const s of [-1, 1]) h.circ(a, 1.35, s * 0.32, { sw: 2.4, sp: s * 14, c: '#4ab8ff', c1: '#ffffff', w: 0.24, life: 0.45, h: 2.2 }); for (const s of [-1, 1]) h.circ(a, 1.35, s * 0.32, { sw: 2.4, a0: Math.PI, sp: s * 14, c: '#4ab8ff', c1: '#ffffff', w: 0.24, life: 0.45, h: 2.2 });
    for (let i = 0; i < 3; i++) { const p = dir(r(TAU)).multiplyScalar(1.3).add(a); fx.bolt(V(p.x, p.y - 0.3, p.z), V(p.x, p.y + 0.35, p.z), { width: 0.06, life: 0.15, branches: 0, delay: i * 0.09 }); }
  },
  revolver(fx, c) { // ổ đạn sáu nòng xoay từng nấc trên đầu, mỗi nấc loé một nòng
    const h = H(fx, c), { k, a, side } = h, p = V(a.x, a.y + 2.0, a.z), st = (t) => { const i = Math.min(5, Math.floor(t / 0.12)), f = cl((t / 0.12 - i) * 2.4); return (i + E.back(f)) * Math.PI / 3; };
    k.q('nut', { p, fol: side, s: 1.5, life: 0.85, c: '#dfe9f5', b: 1.3, u: (q, t) => { q.rr = st(t); } });
    for (let i = 0; i < 6; i++) k.q('ringT', { p, fol: side, s: 1.1, life: 0.85, c: '#9fc4ff', h: 1.2, b: 1.4, u: (q, t) => { const an = st(t) + i / 6 * TAU; q.P.x += Math.cos(an) * 1.05; q.P.y += Math.sin(an) * 1.05; const on = Math.floor(t / 0.12) === i; q.h = on ? 4 : 1.1; q.kx = q.ky = on ? 1.35 : 1; } });
    for (let i = 0; i < 6; i++) k.q('star4', { p: V(p.x, p.y + 1.05, p.z), fol: side, s: 1.6, d: 0.03 + i * 0.12, life: 0.1, c: '#bfe6ff', h: 3, add: 0.8, b: 1.7 });
  },
  'shot-mini'(fx, c) { // con quay mini vọt cầu vồng từ trên cao
    const h = H(fx, c), { k, a, o, n } = h, T = c.e?.t || 0.55, s = h.r() < 0.5 ? -1 : 1, p0 = o(a, 0, s * 0.8, 1.4), pos = (x, out) => { out.lerpVectors(p0, fx.topPos(h.foe), x); out.y += Math.sin(x * Math.PI) * 2.2; return out.addScaledVector(n, s * Math.sin(x * Math.PI) * 1.2); };
    k.q('mini', { p: p0, s: [1.15, 1.15], life: T, out: 0.97, in: 0.03, b: 1, h: 1.3, u: (q, t, x) => { pos(x, q.P); q.rr = 0.35 * Math.sin(t * 24); q.kx = 0.85 + 0.15 * Math.sin(t * 70); } });
    k.s({ f: (u, t, x, out) => pos(cl(x * 1.15 - (1 - u) * 0.3), out), w: 0.26, c: '#1f62ff', c1: '#dff4ff', life: T * 1.12, wf: (u) => u, h: 2 }); fx.light(p0, { color: '#7ad0ff', r: 2.4, k: 0.9, life: 0.12 });
  },
  'hit-mini'(fx, c) { const h = H(fx, c), { k, b, r } = h, an = r(TAU); k.q('ringT', { p: b, s: 2, s0: 0.3, life: 0.2, c: '#9fdcff', h: 2.4, add: 0.8, b: 1.4 }); k.q('mini', { p: b, s: 1.05, v: V(Math.cos(an) * 4, 7, Math.sin(an) * 4), g: 24, spin: 12, life: 0.6, out: 0.7, b: 0.8, bo: 1 }); fx.sparks({ p: b, n: 9, dir: UP, cone: 70, colors: BLUE, speed: [5, 12] }); },

  // ═════════════ GIÓ
  pinwheel(fx, c) { // chong chóng giấy bốn màu quay tít, bốn dải giấy màu xoáy ra
    const h = H(fx, c), { k, a, side } = h, C = ['#ff4d4d', '#ffd23f', '#3fe0b0', '#4f9dff'];
    k.q('pinwheel', { p: V(a.x, a.y + 1.5, a.z), fol: side, s: 2.3, life: 0.6, s0: 0.3, e: 'back', b: 1.2, spin: -18, h: 1.15, out: 0.75 });
    C.forEach((q, i) => k.s({ f: (u, t, x, out) => { const an = i / 4 * TAU - u * 3.4 - t * 7, rr = 0.9 + u * 2.2 * E.out(x); out.set(a.x + Math.cos(an) * rr, a.y + 0.1 + u * 0.7, a.z + Math.sin(an) * rr); }, w: 0.42, st: 1, fr: 40, c: q, c1: q, wf: (u) => Math.sin(Math.PI * cl(u * 0.9 + 0.1)), life: 0.6, h: 1.25 }));
  },
  gust(fx, c) { // quạt lá phẩy một cái, ba luồng gió bản rộng cuốn lá bay ra vành
    const h = H(fx, c), { k, a, b, d, n, o, r, side } = h;
    k.q('fan', { p: o(a, 0.3, 0, 1.4), fol: side, s: [2.5, 2.8], life: 0.6, b: 1.5, h: 1.2, out: 0.75, s0: 0.5, e: 'back', u: (q, t) => { q.rr = mix(1.25, -1.0, E.io(cl(t / 0.26))) * (d.x >= 0 ? 1 : -1); } });
    for (let i = 0; i < 7; i++) { const s = (i - 3) * 0.6, y = r(0.2, 1.4), L = r(6, 8); k.s({ f: (u, t, x, out) => { out.copy(a).addScaledVector(d, 0.6 + u * L).addScaledVector(n, s * (1 + u * 0.8) + Math.sin(u * 5 + i) * 0.3); out.y += y * 0.6 + Math.sin(u * 3.1) * 0.7; }, w: r(0.6, 1.1), wf: (u, x) => Math.sin(Math.PI * cl((u - sm(0.3, 1, x)) / Math.max(0.05, cl(x * 2.6) - sm(0.3, 1, x)))) ** 0.7, st: 3, fr: i * 7, c: '#3fe0b0', c1: '#eafff6', life: 0.55, d: 0.08 + r(0.08), hd: (x) => cl(x * 2.6), tl: (x) => sm(0.3, 1, x), h: 1.7 }); }
    for (let i = 0; i < 9; i++) k.q('leaf', { p: o(a, 0.6, r(-0.8, 0.8), r(1.2)), s: [0.34, 0.75], tum: r(5, 12), v: d.clone().multiplyScalar(r(9, 14)).add(V(0, r(1, 4), 0)).addScaledVector(n, r(-2, 2)), dr: 1.2, g: 3, d: 0.08 + r(0.12), life: 0.75, h: 1.1 });
    fx.wave(a, { k: 0.8, r: 6 });
  },
  'triple-claw'(fx, c) { // ba vết vuốt song song, lệch nhau 60 ms
    const h = H(fx, c), { k, b, o, r } = h;
    for (let i = 0; i < 3; i++) { const p = V(b.x + (i - 1) * 0.85, b.y + 0.4 - (i - 1) * 0.12, b.z); k.q('claw', { p, s: [1.5, 4.4], rot: -0.52, d: i * 0.06, life: 0.34, in: 0, er: 1, out: 0.3, c: '#eafff8', h: 2.4, add: 0.35, b: 2, u: (q, t) => { const e = cl(t / 0.06); q.ky = 0.2 + 0.8 * e; q.P.x += (1 - e) * 1.0; q.P.y += (1 - e) * 1.7; } }); fx.sparks({ p, n: 5, dir: V(-0.5, -0.8, 0), cone: 30, speed: [8, 16], delay: i * 0.06, colors: ['#ffffff', '#9ffbe0', '#0c6a63'] }); }
    fx.light(b, { color: '#8fffe0', r: 3.6, k: 1, life: 0.25 });
  },
  upper(fx, c) { // luồng xúc: ba lưỡi trăng khuyết dựng đứng phóng từ sàn lên trời
    const h = H(fx, c), { k, b, ground } = h, g = ground(b);
    for (let i = 0; i < 3; i++) k.q('slash', { p: V(g.x, g.y + 0.3, g.z), s: [3.6 - i * 0.6, 2.6], d: i * 0.07, life: 0.42, c: i ? '#3fe0b0' : '#f0fffa', h: 2, add: 0.5, b: 1.2, u: (q, t, x) => { q.P.y += 4.6 * E.out(x); q.ky = 1 + (1 - x) * 0.4; } });
    for (let i = 0; i < 8; i++) { const an = i / 8 * TAU; h.ln(V(g.x + Math.cos(an) * 1.1, g.y, g.z + Math.sin(an) * 1.1), V(g.x + Math.cos(an) * 0.8, g.y + 5, g.z + Math.sin(an) * 0.8), 0.14, '#9fffe6', { d: 0.02 * i, life: 0.34, hd: (x) => cl(x * 2.4), tl: (x) => sm(0.15, 1, x), h: 1.8 }); }
    k.f('swirl', { p: b, s: 4.2, c: '#3fe0b0', h: 1.8, spin: -12, life: 0.5 });
  },
  'combo-slash'(fx, c) { // mắt bão: nhát liềm xếp quanh đối thủ, mỗi đòn liên tiếp thêm một nhát
    const h = H(fx, c), { k, b } = h, N = Math.min(6, 2 + (c.part?.combo || c.e?.part?.combo || 2));
    for (let i = 0; i < N; i++) { const a0 = i / N * TAU; k.s({ f: (u, t, x, out) => { const an = a0 - u * 1.9 - t * 9, rr = 1.2 + 0.95 * Math.sin(u * Math.PI * 0.9) + x * 0.7; out.set(b.x + Math.cos(an) * rr, b.y + 0.25 + (i % 3) * 0.32 - 0.2, b.z + Math.sin(an) * rr); }, w: 0.75, wf: (u) => Math.sin(Math.PI * u ** 0.6), c: '#1fc79a', c1: '#f4fffc', life: 0.4, d: i * 0.035, h: 2.1 }); }
    k.f('swirl', { p: b, s: 5.4, c: '#1fb58c', h: 1.4, spin: -16, life: 0.45 }); fx.light(b, { color: '#3fe0b0', r: 3.8, k: 1, life: 0.3 });
  },
  flute(fx, c) { // tiếng sáo diều: năm dòng nhạc lượn sóng bay lên, cánh diều nhỏ kéo theo
    const h = H(fx, c), { k, a, side } = h;
    for (let i = 0; i < 5; i++) k.s({ f: (u, t, x, out) => { const q = u * 4.4; out.set(a.x + 0.2 + q, a.y + 1.0 + i * 0.2 + u * 1.5 + Math.sin(q * 2.1 - t * 11) * 0.34, a.z - 0.2); }, w: 0.09, wf: (u) => 1 - u * 0.6, c: i === 2 ? '#ff6a5a' : '#c8fff0', life: 0.8, hd: (x) => cl(x * 2.2), h: 1.7 });
    for (let i = 0; i < 3; i++) k.s({ f: (u, t, x, out) => { const an = -0.9 + u * 1.8, rr = 0.7 + i * 0.5 + x * 1.6; out.set(a.x - Math.cos(an) * rr, a.y + 1.1 + Math.sin(an) * rr, a.z); }, w: 0.13, c: '#8fffe0', life: 0.45, d: i * 0.1, h: 1.8 });
    k.q('stake', { p: V(a.x, a.y + 1.15, a.z), fol: side, s: [0.62, 2.4], rot: 1.35, c: '#ffe9a0', life: 0.8, h: 1.2, b: 1.3, s0: 0.5, e: 'back' });
  },
  offbeat(fx, c) { const h = H(fx, c), { k, a, side } = h; k.q('slash', { p: a, fol: side, s: [2.4, 1.8], life: 0.4, c: '#ff5a4a', h: 1.5, b: 1, u: (q, t) => { const an = t * 15; q.P.x += Math.cos(an) * 1.0; q.P.z += Math.sin(an) * 1.0; q.rr = -an + 1.57; } }); h.circ(V(a.x + 0.5, a.y, a.z), 1.3, -0.3, { c: '#3fe0b0', w: 0.14, life: 0.4, h: 1.6 }); },
  splash(fx, c) { // vương miện nước và một con cá vàng nhảy vọt
    const h = H(fx, c), { k, a, r } = h, g = h.ground(a);
    for (let i = 0; i < 12; i++) { const an = i / 12 * TAU, v = r(5, 7.5); k.s({ f: (u, t, x, out) => { const q = u * Math.min(1, x * 1.6); out.set(g.x + Math.cos(an) * (0.9 + q * 1.4), g.y + v * 0.34 * Math.sin(Math.min(1, x * 1.25) * Math.PI) * u, g.z + Math.sin(an) * (0.9 + q * 1.4)); }, w: 0.95, wf: (u) => 0.9 - u * 0.5, st: 3, c: '#2fb8e6', c1: '#f0ffff', life: 0.55, h: 1.7 }); k.q('drop', { p: V(g.x + Math.cos(an) * 1.6, g.y + 0.6, g.z + Math.sin(an) * 1.6), s: [0.2, 0.32], v: V(Math.cos(an) * 2.6, v, Math.sin(an) * 2.6), g: 20, life: 0.62, c: '#9fe8ff', h: 1.4 }); }
    k.q('fish', { p: V(a.x - 1.2, a.y, a.z), s: 1.5, v: V(3.6, 8.6, 0), g: 24, life: 0.7, h: 1.2, b: 1.4, u: (q, t) => { q.kx = -1; q.rr = 0.95 - t * 2.9; } }); fx.wave(a, { k: 1.4, r: 5 });
  },
  frost(fx, c) { // hai nét lưỡi trượt khắc cong trên băng, bông tuyết sáu cánh bật ra
    const h = H(fx, c), { k, a, d, n, r } = h; for (const s of [-1, 1]) k.s({ f: (u, t, x, out) => { out.copy(a).addScaledVector(d, -3.2 * (1 - u)).addScaledVector(n, s * 0.28 + Math.sin(u * 2.6) * 1.2 - 0.6); out.y = floorY(out.x, out.z) + 0.1; }, w: 0.17, c: '#6fd8ff', c1: '#ffffff', life: 0.75, hd: (x) => cl(x * 4), h: 2.4 });
    for (let i = 0; i < 5; i++) k.q('snow', { p: a, s: r(0.5, 1), tum: r(2, 4), v: h.rd(1.1).multiplyScalar(r(2, 4)), g: 3, dr: 1.6, life: 0.75, h: 1.6, add: 0.5 }); k.f('snow', { p: a, s: 3.4, rot: 0.3, c: '#8fe6ff', h: 1.4, life: 0.7, r: [0.1, 1] });
  },
  'sword-entry'(fx, c) { // thanh kiếm khổng lồ chém chéo cả sân, để lại một đường nứt sáng thẳng
    const h = H(fx, c), { k, b, r } = h, y = floorY(b.x, b.z) + 0.15, X0 = V(-6.4, 4.2, -4.4), X1 = V(6.4, y, 4.4), D = X1.clone().sub(X0).normalize();
    k.q('sword', { p: V(b.x, b.y, b.z), s: [3.2, 7.6], life: 0.4, in: 0.04, out: 0.72, h: 1.5, b: 2.4, u: (q, t) => { const e = E.in(cl(t / 0.2)); q.rr = mix(1.2, -2.0, e); q.P.x += mix(-2.4, 2.0, e); q.P.y += mix(4.2, 0.3, e); } });
    k.s({ f: (u, t, x, out) => { const q = mix(1.3, -1.9, u) + Math.PI / 2; out.set(b.x + mix(-2.4, 2, u) + Math.cos(q) * 3.2, b.y + mix(4.2, 0.3, u) + Math.sin(q) * 3.2, b.z + 0.4); }, w: 1.7, d: 0.1, life: 0.36, hd: (x) => cl(x * 2.8), tl: (x) => sm(0.2, 1, x), c: '#2a8cff', c1: '#e8fbff', h: 1.9, wf: (u) => Math.sin(Math.PI * u) });
    k.after(0.2, () => { k.s({ f: (u, t, x, out) => { out.set(b.x + (u - 0.5) * 8.6, 0, b.z + (u - 0.5) * 3.4); const q = Math.hypot(out.x, out.z); if (q > 7) out.multiplyScalar(7 / q); out.y = floorY(out.x, out.z) + 0.1; }, w: 0.3, c: '#9fe6ff', life: 0.65, hd: (x) => cl(x * 6), h: 3 }); fx.light(b, { color: '#7ad4ff', r: 6, k: 1.8, life: 0.3 }); fx.shake(0.1, 0.18); fx.sparks({ p: b, n: 24, dir: V(0.9, 0.5, 0.35), cone: 20, speed: [12, 24], colors: BLUE }); });
  },

  // ═════════════ ĐẤT
  drum(fx, c) { // một nhịp: vành hoa văn nhỏ nảy trên sàn, hạt bụi nhảy theo mặt trống. Trống Lệnh: trống trận đỏ + hai dùi
    const h = H(fx, c), { k, a, side, r } = h, war = c.part?.id === 'trong-lenh';
    if (war) {
      k.q('drumR', { p: V(a.x, a.y + 2.0, a.z), fol: side, s: 2.9, life: 0.85, s0: 0.4, e: 'back', b: 1.3, h: 1.2, u: (q, t) => { q.kx = q.ky = 1 + 0.12 * Math.exp(-((t * 6.6) % 1.65) * 5); } });
      for (const s of [-1, 1]) k.q('stick', { p: V(a.x + s * 1.35, a.y + 3.0, a.z), fol: side, s: [0.9, 2.3], life: 0.85, b: 2, h: 1.2, u: (q, t) => { q.rr = s * (0.95 + 0.6 * Math.max(0, Math.sin(t * 12.5 + (s > 0 ? 0 : Math.PI)))); } });
      for (let i = 0; i < 3; i++) k.q('ringT', { p: V(a.x, a.y + 2, a.z), fol: side, s: 6, s0: 0.45, d: i * 0.25, life: 0.42, c: '#ffc060', h: 1.8, add: 0.8, b: 1 });
    } else { k.f('dongson', { p: a, s: 3.8, r: [0.5, 1], life: 0.55, h: 1.4, spin: 0.6, c: '#ffcf80' }); for (let i = 0; i < 10; i++) { const an = i / 10 * TAU; k.q('soft', { p: V(a.x + Math.cos(an) * 1.6, a.y - 0.65, a.z + Math.sin(an) * 1.6), s: 0.3, v: V(0, r(3, 5), 0), g: 22, life: 0.42, c: '#ffd890', h: 2, bo: 1 }); } }
    fx.wave(a, { k: 0.6, r: 3.4 });
  },
  'drum-wave'(fx, c) { // cả mặt trống Đông Sơn nở kín sân từ ngôi sao ra vành, đàn chim Lạc bay toả
    const h = H(fx, c), { k, a } = h;
    k.f('dongson', { p: a, s: 12.5, r: [0.02, 1.02], life: 0.95, h: 1.15, spin: 0.35, c: '#ffc060', hot: 2, out: 0.55 }); k.f('dongson', { p: a, s: 6, r: [0.02, 1.02], d: 0.12, life: 0.6, h: 0.9, spin: -0.8, c: '#8fd8a0' });
    for (let i = 0; i < 8; i++) { const an = i / 8 * TAU, D = V(Math.cos(an), 0, Math.sin(an)); k.q('birdL', { p: V(a.x, a.y + 0.5, a.z), s: [1.5, 1.25], X: V(-D.x, -0.15, -D.z), Y: V(0, 1, 0).addScaledVector(D, 0), d: 0.08, life: 0.8, v: V(D.x * 8.5, 1.2, D.z * 8.5), dr: 1, c: '#ffd890', h: 1.8, add: 0.4, u: (q, t) => { q.ky = 0.75 + 0.35 * Math.sin(t * 24 + i); } }); }
    fx.wave(a, { k: 1.6, r: 8 }); fx.light(a, { color: '#ffc060', r: 7, k: 1.6, life: 0.5 }); fx.shake(0.14, 0.3);
  },
  'tile-crack'(fx, c) { // viên gạch men dựng đứng che trước mặt, nứt một nhát
    const h = H(fx, c), { k, o, a, n, d, rd } = h, p = o(a, 1.25, 0, 0.5);
    k.q('tile', { p, s: 2.3, life: 0.5, s0: 0.55, e: 'back', b: 1.5, h: 1.15, out: 0.7, u: (q, t) => { const x = Math.exp(-t * 12) * Math.sin(t * 70) * 0.14; q.P.x += x; q.rr = x * 0.6; } });
    for (const [x, y, rr] of [[-0.3, 0.3, 0.7], [0.25, -0.1, -0.5], [0.05, -0.6, 0.35]]) k.q('needle', { p: V(p.x + x, p.y + y, p.z), s: [0.6, 1.7], rot: rr, c: '#0a1a40', life: 0.45, d: 0.05, b: 1.8, out: 0.7 });
    k.q('star4', { p, s: 1.8, life: 0.12, c: '#eaf4ff', h: 2.4, add: 0.8, b: 2 }); for (let i = 0; i < 5; i++) k.q('shardB', { p, s: 0.3, tum: 12, v: rd(1).multiplyScalar(4), g: 14, life: 0.5, bo: 1 });
  },
  'tile-break'(fx, c) { // gạch vỡ tung: mảnh sứ hoa lam to nhỏ bay, rơi lanh tanh
    const h = H(fx, c), { k, a, o, r, rd, d } = h, p = o(a, 0.9, 0, 0.6);
    for (let i = 0; i < 18; i++) k.q(i % 2 ? 'shardA' : 'shardB', { p, s: i < 5 ? r(0.95, 1.3) : r(0.35, 0.7), tum: r(5, 14), v: rd(1.5).multiplyScalar(r(3, 7.5)).addScaledVector(d, 2.4), g: 15, dr: 0.8, life: r(0.7, 0.95), out: 0.8, gl: 1, bo: 1, h: 1.15 });
    k.q('burst', { p, s: 3.2, life: 0.11, in: 0, c: '#dcecff', h: 2, add: 0.4, b: 1.6 }); for (let i = 0; i < 3; i++) fx.sprite('smoke', p, { size: 1.1, life: 0.6, color: '#e8eef6', alpha: 0.5, vel: rd(0.6).multiplyScalar(2), add: 0 }); fx.light(p, { color: '#bcd8ff', r: 3.6, k: 1, life: 0.2 });
  },
  'shell-up'(fx, c) { // mảnh mai lục giác bay từ ngoài vào, khép thành vòm quanh con quay
    const h = H(fx, c), { k, a, side } = h, L = [[0.16, 6, 0], [0.62, 5, 0.4], [1.12, 1, 0]]; let j = 0;
    for (const [el, N, o0] of L) for (let i = 0; i < N; i++) { const an = i / N * TAU + o0, nn = V(Math.cos(an) * Math.cos(el * 1.2), Math.sin(el * 1.2) + 0.12, Math.sin(an) * Math.cos(el * 1.2)).normalize(), d = 0.018 * j++; k.q('hex', { p: a, fol: side, s: 1.5, n: nn, d, life: 0.85 - d, b: 0.2, h: 1.5, add: 0.25, u: (q, t) => { const e = E.back(cl(t / 0.2)); q.P.addScaledVector(nn, mix(3.6, 1.62, e)); q.rr = (1 - e) * 2; q.h = t > 0.2 && t < 0.34 ? 3.4 : 1.5; } }); }
    k.f('hex', { p: a, fol: side, s: 4.4, c: '#9fffd8', h: 1.4, life: 0.7, d: 0.16, r: [0.3, 1.1] }); fx.light(a, { color: '#5affc0', r: 4, k: 0.9, life: 0.5 });
  },
  'stone-grow'(fx, c) { // khối đá ong trồi khỏi sàn rồi bay dính vào mình
    const h = H(fx, c), { k, a, side, r } = h, g = h.ground(a);
    for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + r(0.4), s = r(1.1, 1.6); k.q(i % 2 ? 'stoneA' : 'stoneB', { p: g, s, spin: r(-4, 4), b: 0.8, d: i * 0.03, life: 0.6, s0: 0.2, e: 'back', out: 0.88, h: 1.15, u: (q, t, x) => { const e = E.in(x), rr = mix(2.3, 0.75, e); q.P.x += Math.cos(an) * rr; q.P.z += Math.sin(an) * rr; q.P.y += Math.sin(x * Math.PI) * 1.3 + e * 0.5; } }); }
    for (let i = 0; i < 4; i++) fx.sprite('puff', g, { size: 0.8, life: 0.6, color: '#b07848', vel: h.rd(0.4).multiplyScalar(2.6), alpha: 0.6, add: 0 });
  },
  stake(fx, c) { // cọc gỗ bịt sắt đâm chéo lên từ sàn, hàng này tới hàng kia
    const h = H(fx, c), { k, a, b, d, n, o, ground, r } = h;
    for (let j = 0; j < 3; j++) for (let i = -1; i <= 1; i++) { if (j === 2 && i) continue; const p = ground(o(b, -1.7 + j * 0.8, i * (0.85 - j * 0.1) + r(-0.1, 0.1))), Y = V(d.x * 0.5, 1, d.z * 0.5).normalize(), l = 3.8 - Math.abs(i) * 0.6; k.q('stake', { p, s: [1.0, l], Y, d: j * 0.05 + Math.abs(i) * 0.02, life: 0.62, in: 0.02, out: 0.9, b: 0.5, h: 1.2, u: (q, t, x) => { const e = E.out5(cl(t / 0.1)) * (1 - sm(0.72, 1, x)); q.P.addScaledVector(Y, (e - 0.5) * l * 0.95); } }); }
    fx.sparks({ p: h.m, n: 10, dir: UP, cone: 40, colors: STEEL }); for (let i = 0; i < 3; i++) fx.sprite('puff', ground(o(b, -1.2, i - 1)), { size: 0.7, life: 0.5, color: '#a8845a', vel: V(0, 1.2, 0), alpha: 0.6, add: 0 }); fx.shake(0.06, 0.12);
  },
  root(fx, c) { // rễ đa bò toả trên sàn như bàn tay bấu, mầm lá bật ra
    const h = H(fx, c), { k, a, r } = h;
    for (let i = 0; i < 8; i++) { const a0 = i / 8 * TAU + r(0.3), w = r(-0.5, 0.5), L = r(2.4, 3.4); k.s({ f: (u, t, x, out) => { const an = a0 + Math.sin(u * 5 + i) * 0.28 * u + w * u, rr = 0.4 + u * L; out.set(a.x + Math.cos(an) * rr, 0, a.z + Math.sin(an) * rr); out.y = floorY(out.x, out.z) + 0.12 + 0.55 * (1 - u) ** 3 + 0.14 * Math.sin(u * 9 + i); }, w: 0.42, wf: (u) => 1.05 - u, st: 1, fr: 46, c: '#8a5a30', c1: '#5a7a2a', life: 0.9, hd: (x) => E.out(cl(x * 2.6)), out: 0.8, in: 0.01, h: 1.35 }); const an = a0 + Math.sin(3.5 + i) * 0.2 + w * 0.7; if (i % 2) k.q('leaf', { p: V(a.x + Math.cos(an) * L * 0.8, a.y - 0.3, a.z + Math.sin(an) * L * 0.8), s: [0.5, 0.85], rot: r(-0.6, 0.6), d: 0.24, life: 0.6, s0: 0.1, e: 'back', h: 1.25 }); }
    k.f('ringB', { p: a, s: 4.2, c: '#ffd060', h: 1.2, life: 0.6 });
  },
  thud(fx, c) { const h = H(fx, c), { k, a } = h; for (let i = 0; i < 3; i++) k.f('nut', { p: a, s: 6, s0: 0.35, d: i * 0.07, life: 0.55, c: '#8a94a4', h: 0.8, add: 0.35, out: 0.3 }); for (let i = 0; i < 8; i++) { const an = i / 8 * TAU; fx.sprite('puff', h.ground(a), { size: 1, life: 0.6, color: '#8f8674', vel: V(Math.cos(an) * 5, 0.5, Math.sin(an) * 5), alpha: 0.7, add: 0 }); } fx.shake(0.12, 0.2); fx.wave(a, { k: 1.2, r: 5 }); },
  mill(fx, c) { const h = H(fx, c), { k, a, side } = h; k.f('mill', { p: a, fol: side, s: 4.2, c: '#d8d0bc', add: 0.4, h: 1.1, spin: 5, life: 0.8, r: [0.3, 1.1] }); for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; fx.sprite('smoke', V(a.x + Math.cos(an) * 1.7, a.y - 0.5, a.z + Math.sin(an) * 1.7), { size: 0.5, life: 0.5, color: '#efe8d8', alpha: 0.5, vel: V(-Math.sin(an) * 2, 0.4, Math.cos(an) * 2), add: 0 }); } },
  tighten(fx, c) { // đai ốc lục giác xoay từng khấc quanh thân, cờ-lê kéo theo
    const h = H(fx, c), { k, a, side } = h, st = (t) => { const i = Math.min(1, Math.floor(t / 0.16)), f = cl((t / 0.16 - i) * 1.8); return (i + E.out(f)) * Math.PI / 3; };
    k.q('nut', { p: a, fol: side, s: 3.3, n: UP, life: 0.45, b: 0.2, h: 1.25, a: 0.95, u: (q, t) => { q.rr = -st(t); } }); k.q('wrench', { p: a, fol: side, s: [1.2, 3], n: UP, life: 0.45, b: 0.5, h: 1.2, u: (q, t) => { q.rr = -st(t); q.P.x += -Math.sin(q.rr) * -2.4; q.P.z += -Math.cos(q.rr) * -2.4; } });
    for (let i = 0; i < 2; i++) k.q('star4', { p: V(a.x + 1.3, a.y + 0.3, a.z), fol: side, s: 1.2, d: 0.09 + i * 0.16, life: 0.1, h: 2.5, add: 0.8, b: 1.4 });
  },
  ratchet(fx, c) { const h = H(fx, c), { k, a, side } = h; for (let i = 0; i < 9; i++) { const an = i / 9 * TAU; k.q('chev', { p: a, fol: side, s: 0.62, X: V(-Math.sin(an), 0, Math.cos(an)), Y: V(Math.cos(an), 0, Math.sin(an)), d: i * 0.03, life: 0.42 - i * 0.012, c: '#ffc53d', h: 1.9, u: (q, t) => { const e = 1.75 - 0.4 * E.back(cl(t / 0.1)); q.P.x += Math.cos(an) * e; q.P.z += Math.sin(an) * e; q.P.y += -0.2; } }); } },
  'sky-drop'(fx, c) { // dây thun đỏ căng chữ V bật thẳng, cột gió giáng xuống, sàn nứt
    const h = H(fx, c), { k, a, r } = h, g = h.ground(a);
    for (let i = 0; i < 9; i++) { const an = r(TAU), q = r(0.3, 1.3); h.ln(V(g.x + Math.cos(an) * q, g.y + 8, g.z + Math.sin(an) * q), V(g.x + Math.cos(an) * q, g.y, g.z + Math.sin(an) * q), 0.2, i % 2 ? '#ffe0a0' : '#ffffff', { life: 0.26, hd: (x) => cl(x * 3), tl: (x) => sm(0.2, 0.9, x), h: 2 }); }
    k.s({ f: (u, t, x, out) => { const w = Math.exp(-t * 5) * Math.cos(t * 42), q = u * 2 - 1; out.set(a.x + q * 2.7, a.y + 2.4 - (1 - Math.abs(q)) * 2.6 * w, a.z); }, w: 0.34, wf: () => 1, st: 1, fr: 0, c: '#e02424', c1: '#ff7a5a', life: 0.7, h: 1.4, out: 0.75 });
    k.f('crack', { p: a, s: 6.4, r: [0.05, 1], c: '#e0a63a', h: 1.9, life: 0.9 }); fx.ring(a, { r0: 0.6, r1: 5.5, width: 0.5, color: '#ffe0a0', life: 0.4 }); for (let i = 0; i < 9; i++) { const an = i / 9 * TAU; fx.sprite('puff', g, { size: 1.1, life: 0.65, color: '#b39468', vel: V(Math.cos(an) * 6, 0.8, Math.sin(an) * 6), alpha: 0.7, add: 0 }); }
    fx.chips({ p: g, n: 9, kind: 'chip', color: '#8a7350', speed: [4, 9], size: 0.2 }); fx.shake(0.22, 0.32); fx.wave(a, { k: 1.8, r: 7 }); fx.light(a, { color: '#ffd890', r: 5, k: 1.3, life: 0.3 });
  },

  // ═════════════ ÁM
  'bat-bite'(fx, c) { // hàm dơi trên dưới đớp sập vào đối thủ, giọt tím chạy về mình
    const h = H(fx, c), { k, a, b, r, side } = h;
    for (const s of [1, -1]) k.q(s > 0 ? 'jawU' : 'jawD', { p: V(b.x, b.y + 0.25, b.z), s: 3.1, life: 0.42, in: 0.05, out: 0.7, b: 1.9, h: 1.3, u: (q, t) => { const e = E.in(cl(t / 0.11)); q.P.y += s * (mix(2.0, 0.62, e) + (t > 0.11 ? Math.exp(-(t - 0.11) * 20) * 0.12 : 0)); } });
    k.after(0.11, () => { k.q('star4', { p: b, s: 2.4, life: 0.12, c: '#e0a0ff', h: 2.6, add: 0.8, b: 2.2 }); for (let i = 0; i < 10; i++) { const w = V(r(-1, 1), r(0.4, 1.8), r(-1, 1)); k.q('drop', { p: b, s: [0.26, 0.4], d: r(0.12), life: 0.4, c: '#c060ff', h: 2, u: (q, t, x) => { q.P.lerpVectors(b, fx.topPos(side), E.in(x)).addScaledVector(w, Math.sin(x * Math.PI)); } }); } });
  },
  'rubber-grind'(fx, c) { // nhựa đen dính kéo sợi giữa hai con quay rồi đứt phựt
    const h = H(fx, c), { k, a, b, side, foe, r, n } = h;
    for (let i = 0; i < 6; i++) { const w = (i - 2.5) * 0.36, y = r(-0.3, 0.7), sag = r(0.2, 0.8), br = r(0.4, 0.6); for (const s of [0, 1]) k.s({ f: (u, t, x, out) => { const A = fx.topPos(s ? foe : side), B = fx.topPos(s ? side : foe), cut = x < 0.55 ? 0.5 : 0.5 * (1 - E.out((x - 0.55) / 0.45)), v = u * cut; out.lerpVectors(A, B, v).addScaledVector(n, w * (1 - v)); out.y += y * (1 - v) - sag * Math.sin(v * Math.PI) * (x < 0.55 ? 1 - x : 0.2); }, w: 0.4, wf: (u) => 1.05 - u * 0.84, st: 1, fr: 0, c: '#0c0812', c1: '#3c2456', life: 0.6, h: 1.5, in: 0.01, out: 0.85 }); }
    k.f('tread', { p: h.m, s: 2.6, rot: Math.atan2(h.d.z, h.d.x), c: '#9a50e0', h: 1, add: 0.4, life: 0.6 }); fx.sprite('smoke', h.m, { size: 1.1, life: 0.6, color: '#2a2030', vel: V(0, 1.4, 0), add: 0 });
  },
  mirror(fx, c) { // khung mảnh gương bảy sắc treo giữa không trung, dội lại ba bóng của cú đánh rồi rơi vỡ
    const h = H(fx, c), { k, m, b, r, d } = h, C = ['#ff5a7a', '#ffe07a', '#6affb0', '#6ab0ff'];
    for (let i = 0; i < 8; i++) { const an = i / 8 * TAU, q = 0.55 + (i % 2) * 0.55, p = V(b.x + Math.cos(an) * q * 1.4, b.y + 0.7 + Math.sin(an) * q * 1.2, b.z + 0.3); k.q('prism', { p, s: r(0.8, 1.25), rot: an + r(0.5), life: 0.72, d: 0.012 * i, s0: 0.2, e: 'back', b: 1.6, h: 0.85, out: 0.8, u: (o, t) => { if (t > 0.3) { const f = t - 0.3; o.P.y -= 12 * f * f; o.rr += f * (i % 2 ? 6 : -6); } } }); }
    for (let i = 0; i < 4; i++) k.q('slash', { p: V(b.x - 0.6 + i * 0.42, b.y + 0.5 + i * 0.12, b.z), s: [3.4, 3], rot: -0.6, d: 0.07 + i * 0.045, life: 0.2, c: C[i], h: 2.2, add: 0.8, b: 2 }); fx.aberr(0.005, 0.15);
  },
  mist(fx, c) { // vân mây khói hương cuộn quanh, khói tím dâng
    const h = H(fx, c), { k, a, side } = h;
    for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; k.q('cloud', { p: V(a.x, a.y - 0.1 + (i % 2) * 0.55, a.z), fol: side, s: [2.1, 1.5], life: 0.85, d: i * 0.03, s0: 0.4, c: i % 2 ? '#d8a0ff' : '#8a4ae0', h: 1.4, add: 0.25, b: 0.7, out: 0.5, u: (q, t, x) => { const e = an + t * 1.5, rr = 0.9 + 1.1 * E.out(x); q.P.x += Math.cos(e) * rr; q.P.z += Math.sin(e) * rr * 0.8; q.P.y += x * 0.8; } }); fx.sprite('smoke', V(a.x + Math.cos(an) * 0.9, a.y, a.z + Math.sin(an) * 0.9), { size: 1.3, life: 0.9, color: '#6a40a0', vel: V(Math.cos(an), 1, Math.sin(an)), alpha: 0.6, add: 0 }); }
  },
  'sand-tap'(fx, c) { const h = H(fx, c), { k, b, a } = h; k.s({ f: (u, t, x, out) => { out.lerpVectors(b, a, u); out.y += Math.sin(u * Math.PI) * 1.2; }, w: 0.4, st: 2, fr: 22, fl: -8, c: '#c878ff', c1: '#ffe0a0', life: 0.45, h: 1.8, wf: () => 1 }); },
  hourglass(fx, c) { // đồng hồ cát lật nửa vòng, cát tím đổ thành vòng cung
    const h = H(fx, c), { k, a, side } = h, p = V(a.x, a.y + 2.2, a.z);
    k.q('glass', { p, fol: side, s: [2.3, 3], life: 0.9, s0: 0.5, e: 'back', b: 1.4, h: 1.25, out: 0.8, u: (q, t) => { q.rr = Math.PI * E.back(cl((t - 0.12) / 0.3)); } });
    for (let i = 0; i < 3; i++) k.s({ f: (u, t, x, out) => { const an = -u * 4.4 - t * 2.4 + i * 2.1, rr = 0.5 + u * 1.7; out.set(a.x + Math.cos(an) * rr, a.y + 2.1 - 2.6 * u ** 1.6, a.z + Math.sin(an) * rr); }, w: 0.55, st: 2, fr: 34, fl: 14, c: '#b04bff', c1: '#ffd890', life: 0.8, d: 0.12, hd: (x) => cl(x * 2.4), h: 2, wf: () => 1 });
    fx.light(a, { color: '#b04bff', r: 4, k: 0.9, life: 0.6 });
  },
  'mask-red'(fx, c) { // mặt đỏ hầm hầm lao tới húc, râu chém toé ra hai bên
    const h = H(fx, c), { k, a, b, o, r } = h, p0 = o(a, 0, 0, 1.5), p1 = V(b.x, b.y + 0.7, b.z);
    k.q('maskR', { p: p0, s: [2.6, 3.1], life: 0.52, in: 0.05, out: 0.75, b: 2, h: 1.3, u: (q, t) => { const e = E.in(cl(t / 0.16)); q.P.lerpVectors(p0, p1, e); q.k = mix(0.55, 1.15, e) + (t > 0.16 ? 0.25 * Math.exp(-(t - 0.16) * 14) : 0); } });
    k.after(0.15, () => { for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, an = -0.7 + (i >> 1) * 0.26; k.q('needle', { p: V(p1.x + s * 1.3, p1.y - 0.2 + an, p1.z), s: [0.32, 2.3], rot: s * (1.57 + an) , life: 0.22, c: i % 3 ? '#ff3a24' : '#ffd23f', h: 2.6, add: 0.6, b: 1.8, v: V(s * 6, an * 5, 0) }); } fx.light(b, { color: '#ff3a24', r: 4, k: 1.3, life: 0.2 }); fx.shake(0.07, 0.12); });
  },
  'mask-white'(fx, c) { // mặt trắng đứng chắn, quạt xếp trắng xoè thành khiên
    const h = H(fx, c), { k, a, side, o } = h;
    k.q('maskW', { p: V(a.x, a.y + 1.7, a.z), fol: side, s: [2.2, 2.7], life: 0.65, s0: 0.6, e: 'back', b: 2, h: 1.05, out: 0.75 });
    for (let i = 0; i < 9; i++) { const an = mix(-0.35, Math.PI + 0.35, i / 8); k.q('needle', { p: V(a.x, a.y + 0.5, a.z), fol: side, s: [1.25, 2.4], life: 0.65, d: i * 0.014, c: i % 2 ? '#ffffff' : '#d8e4f4', h: 1.3, add: 0.1, b: 1.3, a: 0.85, u: (q, t) => { const e = E.out(cl(t / 0.16)), q2 = mix(Math.PI / 2, an, e); q.P.x += Math.cos(q2) * 1.9; q.P.y += Math.sin(q2) * 1.9; q.rr = q2 + Math.PI / 2; } }); }
    k.s({ f: (u, t, x, out) => { const an = mix(-0.35, Math.PI + 0.35, u), q = fx.topPos(side); out.set(q.x + Math.cos(an) * 2.95, q.y + 0.5 + Math.sin(an) * 2.95, q.z); }, w: 0.22, c: '#c4120e', d: 0.1, life: 0.5, h: 1.8, wf: () => 1 });
  },
  'mask-black'(fx, c) { // mặt đen há miệng hút: vạch tối xoáy từ đối thủ vào miệng mặt nạ
    const h = H(fx, c), { k, a, b, side, r } = h, p = V(a.x, a.y + 1.6, a.z);
    k.q('maskK', { p, fol: side, s: [2.4, 2.9], life: 0.75, s0: 0.5, e: 'back', b: 2, h: 1.5, out: 0.78, u: (q, t) => { q.kx = 1 + 0.05 * Math.sin(t * 40); q.ky = 1 + 0.05 * Math.cos(t * 40); } });
    for (let i = 0; i < 7; i++) { const a0 = i / 7 * TAU; k.s({ f: (u, t, x, out) => { const e = 1 - u, an = a0 + u * 3.2 + t * 7, rr = 1.7 * e; out.lerpVectors(b, p, u ** 0.8); out.x += Math.cos(an) * rr; out.y += Math.sin(an) * rr * 0.8 + 0.3; }, w: 0.38, wf: (u) => 1 - u * 0.8, c: i % 2 ? '#8a2be0' : '#e0a0ff', c1: '#2a0850', life: 0.55, d: 0.06 + i * 0.012, hd: (x) => cl(x * 2.4), tl: (x) => 0.9 * sm(0.45, 1, x), h: 1.8 }); }
  },
  beat(fx, c) { // đĩa than quay trên sàn, cột sóng nhạc nhảy quanh vành đúng nhịp
    const h = H(fx, c), { k, a, side, r } = h; k.f('vinyl', { p: a, fol: side, s: 4.6, s0: 0.5, e: 'back', add: 0, h: 1.5, spin: 9, life: 0.85, hot: 0, out: 0.8 });
    for (let i = 0; i < 16; i++) { const an = i / 16 * TAU, f = r(9, 18), q0 = r(3); k.q('bar', { p: a, fol: side, s: [0.42, 1.9], Y: UP, life: 0.85, c: ['#ff5a24', '#ff4ac0', '#b04bff', '#4ad0ff'][i % 4], h: 1.9, add: 0.35, b: 0.2, u: (q, t) => { const l = 0.25 + 0.75 * Math.abs(Math.sin(t * f + q0)) * Math.exp(-t * 1.6); q.ky = l; q.P.x += Math.cos(an) * 2.55; q.P.z += Math.sin(an) * 2.55; q.P.y += -0.6 + l * 0.95; } }); }
    fx.wave(a, { k: 0.8, r: 4.5 });
  },
  cicada(fx, c) { // vỏ ve sầu hổ phách nứt lưng bỏ lại, hai cánh trong xoè rồi vỏ bay lên tan
    const h = H(fx, c), { k, a, r } = h, p = V(a.x, a.y + 1.3, a.z);
    k.q('husk', { p, s: [2.3, 3.2], life: 0.95, er: 1, out: 0.45, h: 1.35, b: 1.2, s0: 0.7, v: V(0, 1.3, 0) });
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) k.q('wing', { p: V(p.x, p.y + 0.3, p.z), s: [1.5 * s, 3.2 - i * 0.7], life: 0.9, d: 0.08, h: 1.5, add: 0.35, b: 1.3, out: 0.6, v: V(0, 1.3, 0), u: (q, t) => { const an = mix(0.1, 0.95 + i * 0.75, E.back(cl(t / 0.2))) + Math.sin(t * 60) * 0.05; q.rr = -s * an; q.P.x += Math.sin(an) * s * 1.6; q.P.y += Math.cos(an) * 1.6; } });
    for (let i = 0; i < 8; i++) k.q('husk', { p, s: r(0.2, 0.36), tum: 10, v: h.rd(1).multiplyScalar(4), g: 9, life: 0.7, c: '#ffc060', h: 1.4 }); fx.light(a, { color: '#ffc060', r: 5, k: 1.4, life: 0.5 }); fx.ring(a, { r0: 0.6, r1: 3.6, color: '#ffd890', life: 0.4 });
  },
  morph(fx, c) { // bốn vành ống lồng lần lượt tụt xuống, chụm thành một mũi kim sáng
    const h = H(fx, c), { k, a, side } = h; for (let i = 0; i < 4; i++) h.circ(a, (x) => mix(1.9 - i * 0.32, 0.16, E.in(cl(x * 1.5))), (x) => mix(1.5 - i * 0.35, -0.65 + i * 0.1, E.in(cl(x * 1.5))), { c: '#b04bff', c1: '#f0d8ff', w: 0.3, st: 1, fr: 0, life: 0.5, d: i * 0.06, h: 1.8 });
    k.q('needle', { p: V(a.x, a.y + 0.5, a.z), fol: side, s: [0.6, 4.4], life: 0.35, d: 0.34, c: '#e8c8ff', h: 3.2, add: 0.8, b: 1.2, rot: Math.PI, s0: 1.3 }); k.f('star4', { p: a, fol: side, s: 3, d: 0.36, life: 0.35, c: '#c878ff', h: 2.4 });
  },

  // ═════════════ THÉP
  saw(fx, c) { // lưỡi cưa đĩa quay ngay điểm chạm, đuôi gà lửa phun liên tục một phía
    const h = H(fx, c), { k, m, n, d } = h, D = V(n.x, 0.55, n.z).normalize();
    k.q('sawd', { p: m, s: 3.0, spin: -34, life: 0.42, h: 1.2, b: 1.2, out: 0.8, u: (q, t) => { q.P.addScaledVector(d, Math.sin(t * 60) * 0.06); } }); k.q('ringT', { p: m, s: 3.5, life: 0.42, c: '#ff9a4a', h: 1.4, add: 0.8, b: 1.2 });
    for (let i = 0; i < 6; i++) fx.sparks({ p: m, n: 6, dir: D, cone: 10, speed: [13, 24], delay: i * 0.06, colors: STEEL, size: 0.06, life: [0.2, 0.42] });
    k.s({ f: (u, t, x, out) => { out.copy(m).addScaledVector(D, u * 4.2); out.y -= u * u * 1.7; }, w: 0.8, st: 3, fr: 3, wf: (u) => 0.25 + u * (1 - u) * 3, c: '#fff0c0', c1: '#ff7a1f', life: 0.42, h: 2.4 }); fx.light(m, { color: '#ffb060', r: 3, k: 1, life: 0.4 });
  },
  hammer(fx, c) { // búa tạ khổng lồ vung từ trên đập xuống, mặt búa in vuông xuống sàn
    const h = H(fx, c), { k, b, r } = h, s = h.d.x >= 0 ? 1 : -1;
    k.q('hammer', { p: V(b.x, b.y + 1.0, b.z), s: [3.7, 3.9], life: 0.5, in: 0.03, out: 0.78, b: 2.2, h: 1.35, u: (q, t) => { const e = E.in(cl(t / 0.12)); q.rr = s * mix(1.15, 0, e); q.P.x -= s * mix(2.3, 0, e); q.P.y += mix(2.6, 0, e) + (t > 0.12 ? Math.exp(-(t - 0.12) * 16) * Math.abs(Math.sin((t - 0.12) * 40)) * 0.35 : 0); } });
    k.after(0.12, () => {
      const g = h.ground(b), S = 2.6; for (let i = 0; i < 2; i++) k.s({ f: (u, t, x, out) => { const q = (S + i * 1.3) * (0.7 + 0.8 * E.out(x)), v = (u * 4) % 4, e = Math.floor(v), f = v - e, P = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]], A = P[e % 4], B = P[e % 4 + 1]; out.set(g.x + mix(A[0], B[0], f) * q * 0.62, 0, g.z + mix(A[1], B[1], f) * q * 0.62); out.y = floorY(out.x, out.z) + 0.1; }, w: 0.34, wf: () => 1, c: '#ffd9a0', c1: '#ffd9a0', life: 0.4, d: i * 0.05, h: 2.2 });
      k.f('crack', { p: b, s: 5.6, r: [0.05, 1], c: '#ffcf90', h: 2, life: 0.8 }); fx.sparks({ p: g, n: 24, dir: UP, cone: 86, speed: [8, 18], colors: STEEL }); fx.chips({ p: g, n: 8, kind: 'plate', color: '#4a5361', speed: [4, 9], size: 0.2 }); fx.shake(0.2, 0.28); fx.wave(b, { k: 1.6, r: 6 }); fx.light(b, { color: '#ffd9a0', r: 4.5, k: 1.5, life: 0.22 });
    });
  },
  rivet(fx, c) { const h = H(fx, c), { k, m } = h; for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; k.q('ball', { p: V(m.x + Math.cos(an) * 0.95, m.y + 0.4 + Math.sin(an) * 0.95, m.z), s: 0.5, d: i * 0.032, life: 0.42 - i * 0.02, s0: 2.4, e: 'out5', b: 1.7, h: 1.3 }); k.q('star4', { p: V(m.x + Math.cos(an) * 0.95, m.y + 0.4 + Math.sin(an) * 0.95, m.z), s: 1.1, d: 0.05 + i * 0.032, life: 0.09, c: '#ffe0b0', h: 2.6, add: 0.8, b: 2 }); } },
  balls(fx, c) { // chuỗi bi thép bung ra thành vòng (hoặc thu về tâm)
    const h = H(fx, c), { k, a, side } = h, out = c.part?.out ?? c.e?.part?.out ?? true; for (let i = 0; i < 9; i++) { const a0 = i / 9 * TAU; k.q('ball', { p: a, fol: side, s: 0.62, life: 0.75, b: 0.6, h: 1.25, out: 0.8, u: (q, t, x) => { const e = E.back(cl(x * 1.8)), rr = out ? mix(0.4, 2.2, e) : mix(2.2, 0.4, e), an = a0 - t * 9; q.P.x += Math.cos(an) * rr; q.P.z += Math.sin(an) * rr; q.P.y += 0.1; } }); }
    h.circ(a, (x) => (out ? mix(0.4, 2.2, E.back(cl(x * 1.8))) : mix(2.2, 0.4, E.back(cl(x * 1.8)))), 0.1, { c: '#8fb0d8', w: 0.12, life: 0.7, h: 1.5 });
  },
  'balls-hit'(fx, c) { const h = H(fx, c), { k, m, d, r } = h; for (let i = 0; i < 5; i++) k.q('ball', { p: m, s: 0.5, v: d.clone().multiplyScalar(r(4, 8)).add(V(r(-2, 2), r(3, 7), r(-2, 2))), g: 20, life: 0.55, bo: 1, h: 1.25, b: 0.8 }); fx.sparks({ p: m, n: 10, dir: d, colors: STEEL }); },
  spring(fx, c) { // lò xo thép bật dài từ mình tới đối thủ rồi co giật về
    const h = H(fx, c), { k, a, b, d, side, foe, n } = h, len = (t) => (t < 0.09 ? E.out(t / 0.09) : 1 - 0.75 * (1 - Math.exp(-(t - 0.09) * 9) * Math.cos((t - 0.09) * 34)));
    for (let s = 0; s < 3; s++) k.s({ f: (u, t, x, out) => { const v = (s + u) / 3, l = len(t) * Math.max(3.2, h.L + 1.2), an = v * TAU * 6; const A = fx.topPos(side); out.copy(A).addScaledVector(d, 0.4 + v * l).addScaledVector(n, Math.cos(an) * 0.72); out.y += 0.45 + Math.sin(an) * 0.72; }, w: 0.27, wf: () => 1, st: 1, fr: 0, c: '#8c9cb4', c1: '#8c9cb4', life: 0.6, h: 1.1, in: 0.01, out: 0.75 });
    k.q('ringT', { p: h.m, s: 3, s0: 0.3, d: 0.08, life: 0.2, c: '#ff5a4a', h: 2, add: 0.7, b: 1.4 }); fx.after(0.09, () => fx.sparks({ p: h.m, n: 10, dir: d, colors: STEEL }));
  },
  jelly(fx, c) { // gấu dẻo phồng lên lắc lư, sóng thạch tròn mềm lan ra
    const h = H(fx, c), { k, a, side, r } = h;
    k.q('jelly', { p: V(a.x, a.y + 1.1, a.z), fol: side, s: 3.2, life: 0.75, b: 1.4, a: 0.92, h: 1.25, out: 0.75, u: (q, t) => { const w = Math.exp(-t * 4.5) * Math.cos(t * 26); q.kx = 1 + 0.42 * w; q.ky = 1 - 0.4 * w; q.P.y -= 0.6 * w; } });
    for (let i = 0; i < 2; i++) k.s({ f: (u, t, x, out) => { const an = u * TAU, rr = 1.2 + 2 * E.out(x) + 0.26 * Math.sin(an * 4 + t * 20) * (1 - x); out.set(a.x + Math.cos(an) * rr, 0, a.z + Math.sin(an) * rr); out.y = floorY(out.x, out.z) + 0.25; }, w: 0.55, wf: () => 1, st: 1, fr: 0, c: '#ff3a5a', c1: '#ff3a5a', a: 0.75, life: 0.55, d: i * 0.1, h: 1.4 });
    for (let i = 0; i < 6; i++) k.q('bubble', { p: a, s: r(0.25, 0.5), v: h.rd(1).multiplyScalar(4), g: 12, life: 0.6, c: '#ff7a8a', h: 1.5, bo: 1 });
  },
  'coin-tap'(fx, c) { const { k, m } = H(fx, c); k.q('coin', { p: V(m.x, m.y + 0.5, m.z), s: 1.1, v: V(0, 3.4, 0), g: 14, life: 0.36, b: 1.5, h: 1.3, u: (q, t) => { q.kx = Math.cos(t * 26); } }); },
  coin(fx, c) { // xâu tiền lỗ vuông bung lên xoay tít, dây đỏ tuột
    const h = H(fx, c), { k, a, r } = h;
    for (let i = 0; i < 9; i++) { const an = i / 9 * TAU, f = r(14, 26); k.q('coin', { p: V(a.x, a.y + 0.6, a.z), s: i % 3 ? 0.85 : 1.25, v: V(Math.cos(an) * r(1.5, 3.2), r(6, 10.5), Math.sin(an) * r(1, 2.5)), g: 17, d: i * 0.025, life: 0.92, b: 1.2, h: 1.35, out: 0.85, bo: 1, u: (q, t) => { q.kx = Math.cos(t * f); q.h = 1.2 + 1.8 * Math.max(0, Math.cos(t * f)) ** 20; } }); }
    k.s({ f: (u, t, x, out) => { out.set(a.x + Math.sin(u * 5 + t * 6) * 0.6 * u, a.y + 0.5 + u * 3.4 * E.out(cl(x * 1.8)), a.z); }, w: 0.17, st: 1, fr: 70, c: '#e02424', life: 0.7, h: 1.4 }); k.q('star4', { p: V(a.x, a.y + 2.4, a.z), s: 2.6, d: 0.2, life: 0.22, c: '#ffe07a', h: 2.6, add: 0.8, b: 1.8 }); fx.light(a, { color: '#ffd060', r: 4, k: 1, life: 0.4 });
  },
  screw(fx, c) { // con ốc to khoan xiên vào đối thủ, ren xoắn cuộn theo, vụn gỉ rơi
    const h = H(fx, c), { k, a, b, d, n, o, m, r } = h, Y = V(-d.x, 0.75, -d.z).normalize(), S = V().crossVectors(Y, n).normalize();
    k.q('screw', { p: o(m, 0.3, 0, 0.4), s: [2.1, 4.2], Y, life: 0.5, in: 0.04, out: 0.75, b: 1.6, h: 1.4, u: (q, t) => { q.P.addScaledVector(Y, mix(2.4, 0.9, E.out(cl(t / 0.3)))); q.kx = Math.cos(t * 44) > 0 ? 1 : -1; } });
    k.s({ f: (u, t, x, out) => { const an = u * 15 - t * 30, rr = 0.25 + u * 0.85; out.copy(m).addScaledVector(Y, u * 2.8).addScaledVector(n, Math.cos(an) * rr).addScaledVector(S, Math.sin(an) * rr); out.y += 0.2; }, w: 0.24, c: '#ff9a4a', c1: '#ffe6c0', life: 0.42, h: 2, wf: (u) => 1 - u * 0.4 });
    for (let i = 0; i < 9; i++) k.q('stoneB', { p: m, s: r(0.14, 0.28), tum: 12, v: h.rd(1.1).multiplyScalar(r(2, 5)), g: 12, life: 0.55, c: '#ff9a5a', bo: 1 }); fx.sparks({ p: m, n: 10, dir: Y, cone: 30, colors: STEEL });
  },
  mercury(fx, c) { // giọt thuỷ ngân tách ra, treo lơ lửng rồi nhập lại về tâm
    const h = H(fx, c), { k, a, side, r } = h;
    for (let i = 0; i < 9; i++) { const an = i / 9 * TAU, y = r(0.4, 2.0), rr = r(1.3, 2.3), s = r(0.4, 0.85); k.q('ball', { p: a, fol: side, s, life: 0.62, d: i * 0.01, b: 1, h: 1.35, out: 0.9, u: (q, t, x) => { const e = Math.sin(x * Math.PI) ** 0.6; q.P.x += Math.cos(an + x) * rr * e; q.P.z += Math.sin(an + x) * rr * e; q.P.y += y * e; const w = Math.sin(t * 30 + i) * 0.22 * (1 - x); q.kx = 1 + w; q.ky = 1 - w; } }); }
    k.s({ f: (u, t, x, out) => { const an = u * TAU, rr = 0.9 + Math.sin(x * Math.PI) * (0.75 + 0.3 * Math.sin(an * 5 + t * 9)); out.set(a.x + Math.cos(an) * rr, a.y - 0.5, a.z + Math.sin(an) * rr); }, w: 0.5, wf: () => 1, st: 1, fr: 0, c: '#dfe8f4', c1: '#dfe8f4', life: 0.6, h: 1.2 });
  },
  halo(fx, c) { const h = H(fx, c), { k, a, side } = h; for (let i = 0; i < 3; i++) k.s({ f: (u, t, x, out) => { const an = u * TAU + t * 4, rr = 1.5 + i * 0.26, p = fx.topPos(side); out.set(p.x + Math.cos(an) * rr, p.y + Math.sin(an) * rr * 0.32, p.z + Math.sin(an) * rr * 0.9); }, w: 0.17, wf: () => 1, c: ['#ffe0a0', '#c8d8ff', '#8fb0e0'][i], life: 0.7, h: 1.6 }); },
  rip(fx, c) { const h = H(fx, c), { k, a, o } = h; for (let i = 0; i < 9; i++) k.q('chev', { p: V(a.x, a.y + 0.9, a.z), s: 0.6, rot: -1.57, c: '#ff8a2a', h: 1.6, d: i * 0.016, life: 0.24, b: 1.2, u: (q, t, x) => { q.P.x += mix(-3.4, 4.4, E.in(x)); } }); },
  none() {},

  // ═════════════ QUAY DỊ
  'grape-burst'(fx, c) { // chùm nho nổ: quả tím văng nảy, nước nho loang hình bắn toé trên sàn
    const h = H(fx, c), { k, a, r, rd } = h; k.f('splat', { p: a, s: 8, s0: 0.2, e: 'out5', c: '#7a1ec0', add: 0.1, h: 1.5, a: 0.9, life: 1, hot: 0, out: 0.7 });
    for (let i = 0; i < 16; i++) k.q('grape', { p: V(a.x, a.y + 0.6, a.z), s: r(0.45, 0.95), v: rd(1.7).multiplyScalar(r(4, 9)), g: 18, dr: 0.6, life: r(0.7, 0.95), out: 0.85, bo: 1, h: 1.3, b: 0.8, spin: r(-9, 9) }); for (let i = 0; i < 9; i++) k.q('drop', { p: a, s: [0.3, 0.5], v: rd(1.5).multiplyScalar(r(6, 12)), g: 18, life: 0.6, c: '#c05aff', h: 1.8 });
    k.q('burst', { p: a, s: 5, life: 0.14, in: 0, c: '#d890ff', h: 2, add: 0.4, b: 1.8 }); fx.light(a, { color: '#a040ff', r: 6, k: 1.8, life: 0.3 }); fx.shake(0.16, 0.25); fx.wave(a, { k: 1.3, r: 6 });
  },
  'roly-poly'(fx, c) { // con lật đật khổng lồ lắc qua lắc lại rồi đứng thẳng
    const h = H(fx, c), { k, a, side } = h; k.q('doll', { p: V(a.x, a.y - 0.4, a.z), fol: side, s: [3.2, 3.8], life: 0.95, s0: 0.7, e: 'back', b: 1.8, h: 1.25, out: 0.85, u: (q, t) => { q.rr = 1.15 * Math.exp(-t * 3.4) * Math.cos(t * 13); q.P.x += -Math.sin(q.rr) * 1.6; q.P.y += Math.cos(q.rr) * 1.7; } });
    k.s({ f: (u, t, x, out) => { const an = Math.PI / 2 + (u - 0.5) * 2.6 * Math.exp(-t * 2), p = fx.topPos(side); out.set(p.x + Math.cos(an) * 3.9, p.y - 0.4 + Math.sin(an) * 3.9, p.z); }, w: 0.2, c: '#ffd23f', life: 0.8, h: 1.8 }); k.f('ringT', { p: a, s: 4.4, c: '#ff5a4a', h: 1.6, r: [0.2, 1], life: 0.6 });
  },
  'demon-rage'(fx, c) { // mặt quỷ sừng cong trồi lên gầm, lửa đen đỏ liếm quanh
    const h = H(fx, c), { k, a, side, r } = h; k.q('demon', { p: V(a.x, a.y + 0.6, a.z), fol: side, s: 4.6, life: 0.95, s0: 0.5, out: 0.72, b: 2, h: 1.6, u: (q, t) => { q.P.y += 2.0 * E.back(cl(t / 0.26)); q.P.x += t > 0.26 && t < 0.6 ? Math.sin(t * 110) * 0.09 : 0; } });
    for (let i = 0; i < 10; i++) { const an = i / 10 * TAU; fx.sprite('flame', V(a.x + Math.cos(an) * 1.5, a.y + 0.2, a.z + Math.sin(an) * 1.5), { size: r(0.9, 1.4), life: r(0.5, 0.8), color: i % 2 ? '#5a0608' : '#ff2414', vel: V(0, 3.4, 0), delay: r(0.25), alpha: 0.85 }); } k.after(0.26, () => { fx.ring(V(a.x, a.y + 2.2, a.z), { r0: 0.8, r1: 5.6, color: '#ff3a24', life: 0.4, width: 0.4 }); fx.shake(0.16, 0.35); fx.wave(a, { k: 1.4, r: 6 }); }); fx.light(a, { color: '#ff2a1a', r: 6, k: 1.8, life: 0.9 });
  },
  steam(fx, c) { // nắp nồi bật tung lên trời, hơi trắng phụt hai bên rồi nắp rơi lại
    const h = H(fx, c), { k, a, side, r } = h; k.q('lid', { p: V(a.x, a.y + 0.9, a.z), fol: side, s: [2.7, 2.7], life: 0.95, b: 1.6, h: 1.1, in: 0.02, out: 0.9, u: (q, t) => { const x = cl(t / 0.8); q.P.y += 4 * x * (1 - x) * 2.9; q.rr = Math.sin(x * Math.PI * 2) * 0.55; } });
    for (const s of [-1, 1]) k.q('steam', { p: V(a.x, a.y + 1.3, a.z), fol: side, s: [2.2, 3], rot: -s * 0.85, life: 0.6, d: 0.03, er: 0.9, out: 0.3, h: 1.05, a: 0.95, b: 1, u: (q, t, x) => { const e = E.out(x); q.P.x += s * (0.7 + 2.1 * e); q.P.y += (1 - Math.abs(s) * 0.45) * 1.9 * e; q.k = 0.5 + 0.7 * e; } });
    for (let i = 0; i < 9; i++) { const an = i / 9 * TAU; k.q('puff', { p: V(a.x, a.y + 0.6, a.z), s: r(0.8, 1.4), s0: 0.4, s1: 1.4, v: V(Math.cos(an) * 5, r(0.5, 2.5), Math.sin(an) * 5), dr: 3, life: 0.65, a: 0.85, out: 0.4, b: 0.6 }); } fx.wave(a, { k: 1, r: 5 }); fx.shake(0.1, 0.2);
  },
};
for (const k of VIEW_PACKS) { Object.assign(SIG, k.sig); if (k.sfx) addSfx(k.sfx); }
export const SIG_NAMES = Object.keys(SIG).filter((n) => n !== 'none');
