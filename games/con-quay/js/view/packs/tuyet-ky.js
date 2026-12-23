// 36 tuyệt kỹ: mỗi cặp part một màn riêng, tên hiệu ứng = 'kb-' + id trong combos.js, combos2.js. Khác nhau ở HÌNH và CÁCH ĐỘNG, không chỉ ở màu.
// Vẽ hết qua sigkit.js (3 lượt vẽ chung) và kho hạt của fx.js: không thêm vật liệu, không cấp phát theo khung.
// Hình phẳng dựng trong mặt phẳng máy quay: x sang phải, y lên; `base` là 0|1 (bám theo con quay bên đó) hoặc một điểm cố định.
import { kit, V, E, sm, mix, cl, floorY } from '../sigkit.js';
const { sin, cos, PI, abs, min, max, sqrt, atan2 } = Math, TAU = PI * 2, UP = V(0, 1, 0);
const FIRE = ['#fff6d8', '#ffb03a', '#b8320a'], STEEL = ['#ffffff', '#ffd9a0', '#a0400c'], GOLD = ['#ffffff', '#ffd23f', '#c9781a'], ICE = ['#ffffff', '#a8ecff', '#2a86c8'], WOOD = ['#fff0c8', '#e0a860', '#7a4a1c'], TOXIC = ['#f4ffd0', '#a8f03a', '#2f7a12'];
const S = { x: 0, y: 0, r: 0, s: 1 }, one = () => 1, oval = (u) => sqrt(max(0, 1 - (u * 2 - 1) ** 2)), tri = (u) => 1 - u, taper = (u) => sin(PI * cl(u)) ** 0.7;
const ngon = (n, r, a0 = 0) => Array.from({ length: n + 1 }, (_, i) => [cos(a0 + i / n * TAU) * r, sin(a0 + i / n * TAU) * r]);
const CIRC = ngon(25, 1), HEX = ngon(6, 1);

function H(fx, c) {
  const k = kit(fx), side = c.side, foe = 1 - side, a = c.p.clone(), b = (c.q || fx.topPos(foe)).clone(), d = b.clone().sub(a); d.y = 0; if (d.length() > 0.01) d.normalize(); else d.set(1, 0, 0);
  const n = V(-d.z, 0, d.x), m = fx.camera.matrixWorld.elements, X = V(m[0], m[1], m[2]), Y = V(m[4], m[5], m[6]), Z = V(m[8], m[9], m[10]);
  let dx = d.dot(X), dy = d.dot(Y); const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L; const sx = dx < 0 ? -1 : 1, r = (x, y) => k.r(x, y);
  /** hai con quay chạy vòng rất nhanh: live() ngắm lại d, n theo vị trí hiện tại và trả khoảng cách; aim() là góc của d trên màn hình */
  const live = (from) => { const p = from || fx.topPos(side), q = fx.topPos(foe), x = q.x - p.x, z = q.z - p.z, l = Math.hypot(x, z) || 1; d.set(x / l, 0, z / l); n.set(-d.z, 0, d.x); return l; }, aim = () => atan2(d.dot(Y), d.dot(X));
  const at = (base) => (typeof base === 'number' ? fx.topPos(base) : base);
  /** điểm (x, y) trên mặt phẳng máy quay quanh base, ghi vào out */
  const pt = (out, base, x, y, z = 1.1) => out.copy(at(base)).addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(Z, z);
  /** nét dày theo dãy điểm; mv(t, k, S) dời, xoay, co cả hình */
  const fig = (base, pts, w, col, o = {}) => { const N = pts.length - 1; return k.s({ f: (u, t, x, out) => {
    S.x = S.y = S.r = 0; S.s = 1; if (o.mv) o.mv(t, x, S); const v = u * N, i = min(N - 1, v | 0), e = v - i, px = mix(pts[i][0], pts[i + 1][0], e) * S.s, py = mix(pts[i][1], pts[i + 1][1], e) * S.s, cs = cos(S.r), sn = sin(S.r);
    pt(out, base, S.x + px * cs - py * sn, S.y + px * sn + py * cs, o.z ?? 1.1); }, w, wf: one, st: 1, fr: 0, c: col, h: 1.4, in: 0.03, out: 0.8, life: 0.7, ...o }); };
  const disc = (base, x, y, R, col, o) => fig(base, [[x, y - R], [x, y + R]], R * 2, col, { wf: oval, ...o });
  /** hình có sẵn trong sigatlas; mv(q, t, k) được cộng thêm qua to(q, x, y) */
  const pic = (cell, base, x, y, s, o = {}) => k.q(cell, { p: pt(V(), base, x, y), fol: typeof base === 'number' ? base : undefined, s, life: 0.7, out: 0.8, in: 0.05, h: 1.3, b: 0.6, ...o });
  const to = (q, x, y) => q.P.addScaledVector(X, x).addScaledVector(Y, y);
  const go = (out, x, arc = 0) => { out.lerpVectors(fx.topPos(side), fx.topPos(foe), x); out.y += sin(x * PI) * arc; return out; };
  const G = (p, y = 0.05) => V(p.x, floorY(p.x, p.z) + y, p.z), off = (p, x = 0, s = 0, y = 0) => V(p.x + d.x * x + n.x * s, p.y + y, p.z + d.z * x + n.z * s);
  const spark = (p, N, colors, o) => fx.sparks({ p, dir: UP, cone: 80, n: N, speed: [6, 15], life: [0.2, 0.45], size: 0.055, colors, ...o });
  const hit = (base, col, s = 3, o = {}) => { const p = at(base); k.q('burst', { p: V(p.x, p.y + 0.6, p.z), s, life: 0.11, in: 0, s0: 0.5, c: col, h: 2.6, add: 0.5, rot: r(6), b: 1.4 }); fx.light(p, { color: col, r: 7, k: 2, life: 0.4 }); fx.wave(p, { k: 1.1, r: 6 }); fx.shake(o.sh ?? 0.13, 0.24); if (o.stop !== 0) fx.stop(0.04); };
  return { k, live, aim, side, foe, a, b, d, n, X, Y, Z, dx, dy, sx, ang: atan2(dy, dx), r, pt, fig, disc, pic, to, go, G, off, spark, hit };
}
const back = (x) => E.back(cl(x)), out3 = (x) => E.out(cl(x)), in3 = (x) => E.in(cl(x));

const sig = {
  // Quạt Ba Tiêu + lửa: cây quạt xanh khổng lồ phẩy một cái, tường lửa chạy sang rồi dựng thành núi lửa ba ngọn
  'kb-hoa-diem-son'(fx, c) {
    const h = H(fx, c), { k, sx, side, foe, pic, to, off, a, d, r } = h;
    pic('fan', side, 0, 0, 3.8, { life: 0.62, h: 1.5, u: (q, t) => { const w = sx * (0.95 - 2.1 * E.io(cl((t - 0.05) / 0.22))); q.rr = w; to(q, -sx * 1.2 - sin(w) * 1.6, 0.9 + cos(w) * 1.6); } });
    for (let i = 0; i < 12; i++) { const j = i / 11, s = 1 + j * 1.1; k.q('flame', { p: off(a, 0, 0, 0), s: [s, s * 1.7], d: 0.14 + j * 0.24, life: 0.36, e: 'back', s0: 0.2, er: 0.8, out: 0.5, h: 1.5, b: 0.8, u: (q) => { h.go(q.P, 0.25 + j * 0.7); q.P.y += s * 0.55; q.P.addScaledVector(h.n, (i % 3 - 1) * 0.75); } }); }
    k.after(0.38, () => { for (const [x, s, dl] of [[-1.25, 2.6, 0.05], [1.25, 2.6, 0.08], [0, 4, 0]]) pic('flame', foe, x, s * 0.42, [s, s * 1.25], { d: dl, life: 0.6, s0: 0.2, e: 'back', er: 0.95, out: 0.45, h: 1.6, u: (q, t) => { q.ky = 1 + 0.12 * sin(t * 30 + x); } }); h.hit(foe, '#ff6a1a', 3); k.f('soft', { p: h.b, fol: foe, s: 6, c: '#ff5a10', h: 2, life: 0.6 }); h.spark(fx.topPos(foe), 14, FIRE); });
  },
  // Nam Châm + Tích điện: móng ngựa chĩa vào đối thủ, tám đường sức cong nối hai bên siết lại rồi phóng sét
  'kb-tu-truong'(fx, c) {
    const h = H(fx, c), { k, side, foe, n, pic, to } = h;
    pic('magnet', side, 0, 1.3, 2.5, { life: 0.8, h: 1.7, s0: 0.4, e: 'back', u: (q, t) => { h.live(); q.rr = h.aim() + PI / 2; to(q, sin(t * 70) * 0.07, 0); } });
    for (let i = 0; i < 8; i++) { const w = i / 8 * PI, cw = cos(w), sw = sin(w); k.s({ f: (u, t, x, out) => { const s = sin(u * PI) * (2.9 * (1 - in3(t / 0.42)) + 0.12); h.go(out, u).addScaledVector(n, cw * s); out.y += 0.6 + sw * s * 1.1; }, w: 0.2, wf: one, c: '#ff3a3a', c1: '#3a8cff', life: 0.44, h: 2.6, out: 0.85, d: i * 0.008 }); }
    k.after(0.42, () => { const q = fx.topPos(foe); h.hit(foe, '#7ab8ff', 3.4); for (let i = 0; i < 5; i++) { const w = i / 5 * TAU + 0.3; fx.bolt(V(q.x, q.y + 0.6, q.z), V(q.x + cos(w) * 3, q.y + 1.2 + (i % 2) * 1.6, q.z + sin(w) * 3), { color: i % 2 ? '#ff7a8a' : '#9fdcff', width: 0.14, life: 0.36, branches: 3, jitter: 0.35 }); } k.f('crack', { p: q, fol: foe, s: 5, c: '#8fd0ff', h: 2.2, life: 0.4 }); h.spark(q, 18, ICE); });
  },
  // Hất lên + món nặng: ba món nặng tung hứng thành vòng trên đầu đối thủ rồi rơi lộp bộp từng món
  'kb-dap-muoi'(fx, c) {
    const h = H(fx, c), { k, foe, pic, to, b } = h;
    for (let i = 0; i < 3; i++) pic('chev', foe, 0, 0.2, 1.7, { d: i * 0.05, life: 0.28, c: '#c8fff0', h: 2.4, add: 0.7, u: (q, t, x) => to(q, 0, x * 2.8) });
    ['ball', 'stoneA', 'hammer'].forEach((cell, i) => { const T = 0.36 + i * 0.15; pic(cell, foe, 0, 0, i > 1 ? 2.1 : 1.35, { life: T + 0.12, in: 0.02, out: 0.9, h: 1.6, u: (q, t) => { const w = i / 3 * TAU - min(t, T - 0.1) * 13, e = in3((t - T + 0.1) / 0.1); to(q, cos(w) * 1.6 * (1 - e), mix(2.7 + sin(w) * 1.05, i > 1 ? 1.2 : 0.7, e)); q.rr = i > 1 ? 0.4 * (1 - e) : t * 9; } });
      k.after(T, () => { const p = fx.topPos(foe); h.hit(foe, '#ffd9a0', 1.6 + i * 0.9, { stop: i > 1 ? 1 : 0, sh: 0.07 + i * 0.06 }); k.f('ringT', { p, fol: foe, s: 3 + i * 1.6, r: [0.2, 1], c: '#ffe2b0', h: 1.8, life: 0.32 }); h.spark(p, 5 + i * 5, STEEL); if (i > 1) { k.f('crack', { p, s: 5.6, c: '#ffb45a', h: 1.7, life: 0.55 }); fx.chips({ p, n: 9, kind: 'plate', color: ['#2a6a9c', '#6fa9cf'], dir: UP, cone: 60, speed: [4, 9], size: 0.18 }); } }); });
  },
  // Trống Đồng + nhạc: trống hội dựng đứng, hai dùi nện ba nhịp, dây cờ đuôi nheo bung ngang trời
  'kb-hoi-lang'(fx, c) {
    const h = H(fx, c), { k, side, pic, to, fig } = h, B = [0.12, 0.3, 0.48], beat = (t) => { let e = 0; for (const q of B) if (t >= q) e = Math.exp(-(t - q) * 14); return e; }, col = ['#ff2f2f', '#ffd21e', '#1fb45a', '#ff7ac0', '#2a9cff', '#ff8a1e'], sag = (x) => 3.7 - (1 - (x / 3.4) ** 2) * 0.7;
    fig(side, Array.from({ length: 13 }, (_, i) => [-3.4 + i * 3.4 / 6, sag(-3.4 + i * 3.4 / 6)]), 0.1, '#fff0c0', { life: 0.95, hd: (x) => cl(x * 7), h: 1.8 });
    for (let i = 0; i < 9; i++) { const x = -3 + i * 0.75; fig(side, [[x, sag(x)], [x, sag(x) - 1]], 0.62, col[i % 6], { wf: tri, life: 0.92 - i * 0.02, d: i * 0.02, h: 1.9, mv: (t, q, s) => { s.y = beat(t) * 0.25; } }); }
    pic('drumR', side, 0, 1.2, 2.9, { life: 0.9, s0: 0.3, s1: 1, e: 'out5', h: 1.5, u: (q, t) => { q.kx = q.ky = 1 + beat(t) * 0.16; } });
    for (const s of [-1, 1]) pic('stick', side, 0, 0, 1.9, { life: 0.72, b: 1.2, h: 1.5, u: (q, t) => { const e = 1 - beat(t + 0.02); q.rr = s * (0.9 + e * 0.5); to(q, s * (1.1 + e * 0.5), 1.5 + e * 0.9); } });
    for (const t of B) k.after(t, () => { const p = fx.topPos(side); k.f('ringT', { p, fol: side, s: 7, r: [0.2, 1], c: '#ffcf4a', h: 2, life: 0.4 }); fx.wave(p, { k: 0.8, r: 5 }); fx.shake(0.07, 0.12); h.spark(p, 6, GOLD); });
  },
  // Mai Rùa + gạch, đá, đồng: mười tấm vách đồng dựng sầm sập thành thành luỹ, ánh thép chạy một vòng
  'kb-thanh-dong'(fx, c) {
    const h = H(fx, c), { k, side, a } = h, N = 10;
    for (let i = 0; i < N; i++) { const w = i / N * TAU + 0.2, up = i % 2 ? 2.2 : 1.65, cw = cos(w) * 1.85, sw = sin(w) * 1.85; k.s({ f: (u, t, x, out) => { const q = fx.topPos(side), e = back(t / 0.16); out.set(q.x + cw, q.y - 0.7 + (u * up) * e, q.z + sw); }, w: 1.05, wf: one, st: 1, fr: 9, c: i % 2 ? '#a04a12' : '#6a3412', c1: i % 2 ? '#ffb03a' : '#c8742a', d: i * 0.03, life: 0.85 - i * 0.02, in: 0.02, out: 0.82, h: 1.25 }); }
    k.q('star4', { p: a, s: 1.7, d: 0.34, life: 0.42, c: '#fff6c8', h: 3, add: 0.8, b: 1.4, u: (q, t, x) => { const w = x * TAU * 1.1 + 1.2, p = fx.topPos(side); q.P.set(p.x + cos(w) * 1.85, p.y + 1, p.z + sin(w) * 1.85); q.rr = t * 6; } });
    k.after(0.32, () => { const p = fx.topPos(side); h.hit(side, '#ffcf7a', 1, { stop: 1 }); k.f('ringT', { p, fol: side, s: 8, r: [0.4, 1], c: '#ffd98a', h: 1.8, life: 0.4 }); for (let i = 0; i < 8; i++) fx.sprite('puff', p, { vel: V(cos(i * 0.8) * 5, 0.5, sin(i * 0.8) * 5), size: 0.6, life: 0.5, color: '#b89a78', alpha: 0.35, grow: 1.4 }); });
  },
  // Răng Dơi: trăng máu mọc, dơi lớn vỗ cánh lao sang cắn, giọt máu chảy ngược về mình
  'kb-ma-ca-rong'(fx, c) {
    const h = H(fx, c), { k, side, foe, disc, fig, pic, to, pt, r } = h, o = V(), fly = (t, out) => h.go(out, E.io(cl((t - 0.14) / 0.28)), 0.9), Bt = { life: 0.46, in: 0.02, out: 0.92, fr: 0, st: 1 };
    fx.dim(0.5, 0.5); disc(side, 0, 2.1, 1.7, '#e01228', { c1: '#ff6a4a', life: 0.62, h: 1.7, z: -1.5, mv: (t, x, q) => { q.y = -1.2 * (1 - out3(t / 0.16)); } });
    for (const [g, cc, hh, zz] of [[0.16, '#ff3a6a', 2.2, 1.1], [0, '#1a0a2a', 1, 1.3]]) for (const q of [-1, 1]) { k.s({ f: (u, t, x, out) => { const fl = sin(t * 24) * 0.75, m = (1 - u) ** 0.7 * (0.75 + 0.5 * abs(sin(u * PI * 3))) + g; fly(t, o); pt(out, o, q * u * (2.5 + g), 1.75 + g * 0.5 + sin(u * PI * 0.8) * (0.75 + fl) + u * fl * 0.7 - m * 0.5, zz); }, w: 1.25, wf: (u) => (1 - u) ** 0.7 * (0.75 + 0.5 * abs(sin(u * PI * 3))) + g, c: cc, h: hh, ...Bt }); }
    for (const q of [-1, 1]) { k.s({ f: (u, t, x, out) => pt(out, fly(t, o), q * (0.24 + u * 0.08), 1.7 + u * 0.75, 1.4), w: 0.34, wf: tri, c: '#1a0a2a', h: 1, ...Bt }); k.s({ f: (u, t, x, out) => pt(out, fly(t, o), q * 0.2 + (u - 0.5) * 0.2, 1.55 + q * (u - 0.5) * 0.14, 1.6), w: 0.15, wf: one, c: '#ffe04a', h: 3, ...Bt }); }
    k.after(0.4, () => { for (const [cell, q] of [['jawU', 1], ['jawD', -1]]) pic(cell, foe, 0, 0.6, 3, { life: 0.28, h: 1.8, b: 1.2, in: 0.02, u: (z, t) => to(z, 0, q * (1.35 - 1.05 * in3(t / 0.1))) }); h.hit(foe, '#ff2a4a', 2.6); h.spark(fx.topPos(foe), 12, ['#ffffff', '#ff4a5a', '#7a0a1a']); });
    k.after(0.46, () => { for (let i = 0; i < 14; i++) { const q = r(-0.8, 0.8); k.q('drop', { p: h.b, s: r(0.45, 0.75), d: i * 0.018, life: 0.34, c: '#ff2a3a', h: 2.4, b: 2.2, rot: h.sx * PI / 2, u: (z, t, x) => { h.go(z.P, 1 - E.io(x), 1.9).addScaledVector(h.n, q * sin(x * PI)); z.P.y += 0.5; } }); } });
  },
  // Gương Vỡ + chuỳ: chuỳ vàng và bóng băng trong gương đập khép đối xứng, mặt gương vỡ tung
  'kb-song-chuy'(fx, c) {
    const h = H(fx, c), { k, foe, fig, pic, to, r } = h, T = 0.27, an = (t) => 1.75 * (1 - in3(t / T)) + 0.22 + 0.25 * out3((t - T) / 0.2);
    fig(foe, [[0, -0.9], [0, 4.2]], 0.42, '#d8f4ff', { life: T + 0.03, hd: (x) => cl(x * 4), h: 2, a: 0.75, wf: (u) => 0.4 + 0.6 * taper(u) });
    for (const s of [-1, 1]) { const C = s > 0 ? ['#a06a2a', '#ff9a1e', '#ffdc7a'] : ['#4a90d8', '#5ac8ff', '#c8f4ff'], L = 2.6, al = s > 0 ? 1 : 0.8; fig(foe, [[0, 0], [0, L]], 0.3, C[0], { life: 0.62, a: al, h: 1.7, mv: (t, x, q) => { q.x = s * 1.3; q.y = -1.3; q.r = -s * an(t) + s * 0.65; } });
      for (const [cell, z] of [['burst', 2.7], ['ball', 1.7]]) pic(cell, foe, 0, 0, z, { c: cell === 'ball' ? C[2] : C[1], life: 0.62, a: al, h: cell === 'ball' ? 2.4 : 1.7, b: 1, u: (q, t) => { const w = -s * an(t) + s * 0.65; to(q, s * 1.3 - sin(w) * L, -1.3 + cos(w) * L); q.rr = t * 5 * s; } }); }
    k.after(T, () => { const p = fx.topPos(foe); h.hit(foe, '#ffe0a0', 3.8); for (let i = 0; i < 12; i++) k.q('prism', { p: V(p.x, p.y + 1.6, p.z), s: r(0.4, 0.95), tum: 13, v: V(r(-7, 7), r(2, 8), r(-5, 5)), g: 14, dr: 1, life: 0.6, h: 1.6, gl: 1 }); h.spark(p, 16, ICE, { speed: [8, 20] }); k.f('ringB', { p, fol: foe, s: 6, r: [0.2, 1], c: '#c8f0ff', h: 2, life: 0.35 }); });
  },
  // Bánh Pháo + pháo hoa: ba quả thăng thiên vọt lên, nở ba kiểu: cầu đỏ, nhẫn xanh, liễu vàng
  'kb-giao-thua'(fx, c) {
    const h = H(fx, c), { k, side, a, pt, r } = h, K = [[-2.1, 2.1, '#ff1a3a', '#ffb04a'], [2.3, 1.9, '#0a8cff', '#7affe0'], [0.1, 3, '#ff8a0a', '#fff07a']]; fx.dim(0.45, 0.6);
    K.forEach(([x, y, c0, c1], i) => {
    const T = 0.16 + i * 0.12, e = pt(V(), a, x, y), s0 = a.clone(); k.s({ f: (u, t, q, out) => { const v = cl(q * 1.15 - (1 - u) * 0.45); out.lerpVectors(s0, e, E.out(v)).addScaledVector(h.X, sin(v * 16) * 0.09); }, w: 0.6, wf: (u) => u, c: c0, c1, life: T, h: 2.4, out: 0.95, in: 0.01 });
    k.after(T, () => { k.q('burst', { p: e, s: 2.6, life: 0.1, in: 0, c: c1, h: 2.6, add: 0.6, b: 1 }); fx.light(e, { color: c0, r: 8, k: 2, life: 0.45 }); fx.shake(0.06 + i * 0.04, 0.15); const N = i === 1 ? 10 : 11;
    for (let j = 0; j < N; j++) { const w = j / N * TAU + i, L = [j % 2 ? 2 : 1.35, 1.75, 2.5][i], cw = cos(w), sw = sin(w); k.s({ f: (u, t, q, out) => { const g = out3(q * 1.7), v = (i === 1 ? 0.62 + u * 0.38 : 0.12 + u * 0.88) * g * L; pt(out, e, cw * v, sw * v * (i === 1 ? 0.55 : 1) - (i > 1 ? 2.8 : 0.7) * (q * u) ** 2, 0); }, w: [0.34, 0.5, 0.3][i], wf: (u) => u ** 1.2 + 0.08, st: i === 1 ? 1 : 0, fr: 0, c: c0, c1, life: i > 1 ? 0.8 : 0.52, h: 1.9, out: 0.6, in: 0.01 }); }
    for (let j = 0; j < 7; j++) k.q('star4', { p: pt(V(), e, r(-1.9, 1.9), r(-1.5, 1.5)), s: r(0.5, 1), d: 0.12 + r(0.25), life: 0.18, c: c1, h: 3, add: 0.9, b: 1 }); }); });
    h.spark(a, 12, FIRE, { cone: 30 });
  },
  // Lưỡi Cưa: đĩa cưa dựng đứng lăn xẻ dọc khúc gỗ, hai nửa gỗ toác ra, mùn cưa phun
  'kb-may-xe'(fx, c) {
    const h = H(fx, c), { k, side, foe, fig, dx, dy, r } = h, L = 2.5, T = 0.16;
    for (const s of [-1, 1]) for (let j = 0; j < 2; j++) fig(foe, [[-dx * L, -dy * L], [dx * L, dy * L]], j ? 0.34 : 0.85, j ? '#ffe2a8' : '#8a5222', { c1: j ? '#ffe2a8' : '#b8783a', life: 0.8, h: 1.6, fr: j ? 0 : 5, z: j ? 1.15 : 1.1, mv: (t, x, q) => { const e = out3((t - 0.3) / 0.3), w = s * ((j ? 0.13 : 0.43) + e * 0.85); q.x = -dy * w; q.y = 0.4 + dx * w - e * 0.2; q.r = s * e * 0.16; } });
    k.q('sawd', { p: h.a, s: 3.5, life: 0.62, h: 1.5, b: 1.6, out: 0.85, u: (q, t) => { h.go(q.P, mix(0, 1.35, E.io(cl(t / 0.52)))); q.P.y += 0.75; q.rr = -h.sx * t * 34; } });
    for (let i = 0; i < 5; i++) k.after(T + i * 0.06, () => { const p = h.go(V(), 0.55 + i * 0.14); p.y += 0.5; fx.sparks({ p, dir: V(-h.d.x, 0.9, -h.d.z), cone: 24, n: 8, speed: [8, 18], life: [0.25, 0.5], size: 0.075, colors: i % 2 ? WOOD : STEEL }); fx.shake(0.06, 0.1); });
    k.after(0.32, () => { h.hit(foe, '#ffd08a', 2.2); const p = fx.topPos(foe); for (let i = 0; i < 6; i++) fx.sprite('puff', p, { vel: V(r(-3, 3), r(1, 3), r(-3, 3)), size: 0.6, life: 0.55, color: '#e8b878', alpha: 0.4, grow: 1.5 }); });
  },
  // Cọc Bạch Đằng: hàng cọc bịt sắt trồi lên giữa sóng, từ mình lan sang găm quanh đối thủ
  'kb-bay-song'(fx, c) {
    const h = H(fx, c), { k, foe, a, b, d, n, off, G, sx, r } = h, D = Math.hypot(b.x - a.x, b.z - a.z);
    const grow = (i) => { const q0 = fx.topPos(foe), j = i < 6 ? i / 5 : 1, w = (i - 6) / 6 * TAU, p = i < 6 ? G(off(a, 0.9 + j * max(0.4, D - 1.4), (i % 2 ? 1 : -1) * 0.95)) : G(V(q0.x + cos(w) * 1.55, 0, q0.z + sin(w) * 1.55)), s = i < 6 ? 1.6 + j * 0.7 : 2.6, T = i < 6 ? i * 0.045 : (i - 6) * 0.015, tl = i < 6 ? -sx * 0.3 : cos(w) * 0.42;
      k.q('stake', { p, s: [s * 0.8, s], rot: tl, d: T, life: i < 6 ? 0.8 - T * 0.6 : 0.6, in: 0.02, out: 0.82, h: 1.7, b: 0.3, u: (q, t) => { const e = back(t / 0.12); q.ky = max(0.05, e); q.P.y += s * 0.42 * e; } }); }; for (let i = 0; i < 6; i++) grow(i); k.after(0.24, () => { for (let i = 6; i < 12; i++) grow(i); });
    for (let i = 0; i < 3; i++) k.s({ f: (u, t, x, out) => { const v = u * 2 - 1; out.copy(a).addScaledVector(d, -0.6 + E.out(x) * (D + 2.6) - i * 0.5 - v * v * 1.3).addScaledVector(n, v * 3); out.y = floorY(out.x, out.z) + 0.25 + (1 - v * v) * 0.75 * sin(PI * cl(x * 1.1)); }, w: 0.95 - i * 0.22, wf: taper, st: 3, fr: i * 5, c: i ? '#1f8cff' : '#d8fbff', c1: i ? '#7fe0ff' : '#ffffff', life: 0.62, h: 2.2, out: 0.7 });
    k.after(0.3, () => { h.hit(foe, '#7ad0ff', 2.4); fx.chips({ p: fx.topPos(foe), n: 14, kind: 'droplet', color: ['#bff0ff', '#4ab0ff'], dir: UP, cone: 50, speed: [5, 11], size: 0.2, life: 0.8 }); });
  },
  // Sổ Nợ + tiền: đóng dấu phần trăm đỏ chót lên đối thủ, tiền chạy ngược về xếp thành cọc bên mình
  'kb-cho-vay'(fx, c) {
    const h = H(fx, c), { k, side, foe, fig, pic, a, r } = h, z = (t, x, s) => { s.s = mix(2.4, 1, in3(t / 0.16)); s.r = -0.16; s.y = 1.1; }, O = { life: 0.8, h: 2, mv: z, out: 0.75, z: 1.5 };
    fig(foe, [[-0.95, -1.25], [0.95, 1.25]], 0.42, '#ff1a24', O); for (const s of [-1, 1]) fig(foe, CIRC.map(([x, y]) => [x * 0.52 + s * 0.85, y * 0.52 - s * 0.75]), 0.34, '#ff1a24', O); fig(foe, HEX.map(([x, y]) => [x * 2.05, y * 2.05]), 0.17, '#ff5a4a', O);
    k.after(0.16, () => { h.hit(foe, '#ff3a3a', 3.4); h.spark(fx.topPos(foe), 12, ['#ffffff', '#ff5a4a', '#7a0a0a']); });
    for (let i = 0; i < 16; i++) { const s = r(-0.9, 0.9), T = 0.2 + i * 0.02; k.q('coin', { p: a, s: 0.62, d: T, life: 0.34, out: 0.95, h: 1.7, b: 1, u: (q, t, x) => { h.go(q.P, 1 - E.io(x), 2.4).addScaledVector(h.n, s * sin(x * PI)); q.P.y += 0.6 * x; q.kx = cos(t * 22 + i); } }); }
    for (let i = 0; i < 9; i++) k.q('coin', { p: V(a.x, a.y + 0.75 + i * 0.24, a.z), fol: side, n: V(0.1, 1, 0.1), s: 1.35, d: 0.46 + i * 0.03, life: 0.62 - i * 0.03, s0: 1.5, h: 1.9, e: 'out5', b: 1 });
  },
  // Móng Hổ + vuốt: năm cú cào ba vuốt đổi hướng liên tiếp, cú chót to gấp rưỡi
  'kb-lien-hoan'(fx, c) {
    const h = H(fx, c), { k, foe, fig, r } = h, A = [0.7, -0.75, 0.15, 2.3, -0.75];
    A.forEach((w, i) => { const big = i > 3 ? 1.55 : 1, T = i * 0.095 + (i > 3 ? 0.06 : 0), s = i % 2 ? -1 : 1, cx = i > 3 ? 0 : r(-0.6, 0.6), cy = 0.6 + (i > 3 ? 0 : r(-0.5, 0.5)); for (let j = 0; j < 3; j++) { const o = (j - 1) * 0.62 * big, L = (j === 1 ? 2.1 : 1.7) * big, pts = Array.from({ length: 9 }, (_, q) => { const v = (q / 4 - 1) * s, x = v * L, y = o + (1 - v * v) * 0.45; return [cx + x * cos(w) - y * sin(w), cy + x * sin(w) + y * cos(w)]; });
      fig(foe, pts, 0.4 * big, i > 3 ? '#ff3a0a' : i % 2 ? '#ff9a1e' : '#ff5a1a', { c1: i > 3 ? '#ffd23f' : '#fff0c0', wf: (u) => taper(u) * (0.4 + u * 0.6), d: T + j * 0.012, life: i > 3 ? 0.42 : 0.26, h: 2.2, hd: (x) => cl(x * 4), tl: (x) => sm(0.35, 1, x), in: 0.01, z: 1.4 }); }
      k.after(T + 0.03, () => { fx.sparks({ p: fx.topPos(foe), dir: V(cos(w) * s, 0.5, -sin(w) * s), cone: 25, n: i > 3 ? 18 : 7, speed: [8, 18], colors: ['#ffffff', '#ffc06a', '#d8501a'], size: 0.06 }); fx.shake(0.05 + (i > 3 ? 0.13 : 0), 0.12); if (i > 3) h.hit(foe, '#ffb05a', 3.6); }); });
  },
  // Cầu Dao + điện: cầu chì cháy đứt làm đôi, một tia sét chữ chi vàng viền đen cắm xuống đối thủ
  'kb-tran-dien'(fx, c) {
    const h = H(fx, c), { k, side, foe, fig, pic, to } = h, Zz = [[1.1, 4.3], [-0.55, 2.1], [0.55, 2.0], [-0.6, 0.15]], T = 0.26;
    pic('fuse', side, 0, 2, 3, { life: T, h: 1.9, in: 0.04, out: 0.98, u: (q, t) => { to(q, sin(t * 110) * 0.1, 0); q.rr = sin(t * 80) * 0.08; } });
    k.after(T, () => { const p = fx.topPos(side); fx.bolt(V(p.x - 1.4, p.y + 1.7, p.z), V(p.x + 1.4, p.y + 1.7, p.z), { color: '#fff2a0', width: 0.12, life: 0.16, branches: 4, jitter: 0.6 }); for (const s of [-1, 1]) pic('fuse', side, s * 0.6, 2, [1.4, 3], { life: 0.4, c: '#8a7a70', h: 1.1, u: (q, t) => { to(q, s * t * 5, t * 3 - 13 * t * t); q.rr = -s * t * 7; } });
      for (const [w, cc, hh, zz] of [[1.35, '#0a0a14', 1, 1.2], [0.85, '#ffd21e', 2.6, 1.4], [0.3, '#ffffff', 3, 1.5]]) fig(foe, Zz, w, cc, { wf: (u) => 1 - u * 0.75, fr: 0, st: cc === '#ffffff' ? 0 : 1, life: 0.46, hd: (x) => cl(x * 9), out: 0.7, h: hh, z: zz, in: 0.01 });
      k.after(0.05, () => { const q = fx.topPos(foe); h.hit(foe, '#ffe04a', 3.4); fx.aberr(0.007, 0.15); k.f('crack', { p: q, s: 5.4, c: '#ffe04a', h: 2.4, life: 0.45 }); h.spark(q, 22, ['#ffffff', '#ffe04a', '#d87a0a'], { speed: [8, 20] }); }); });
  },
  // Gương + bóng: kính vạn hoa sáu cánh, hai lớp lăng kính xoay ngược nhau nở ra rồi khép
  'kb-ao-anh'(fx, c) {
    const h = H(fx, c), { k, side, fig, pic, to } = h, C = ['#ff5ad0', '#5ae0ff', '#ffe05a'], op = (x) => sin(PI * cl(x * 0.92 + 0.04)) ** 0.6;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) { const s = j ? -1 : 1; pic(j ? 'leaf' : 'prism', side, 0, 0.7, j ? [0.95, 1.7] : 1.25, { life: 0.9, c: j ? C[i % 3] : '#ffffff', h: j ? 2.6 : 1.9, add: j ? 0.35 : 0, u: (q, t, x) => { const w = i / 6 * TAU + j * PI / 6 + s * t * 2.6, R = (j ? 1.25 : 2.35) * op(x); to(q, cos(w) * R, sin(w) * R); q.rr = w - PI / 2; } }); }
    for (let i = 0; i < 4; i++) fig(side, HEX, i % 2 ? 0.1 : 0.2, C[i % 3], { c1: C[(i + 1) % 3], st: 0, h: 3, life: 0.86, mv: (t, x, s) => { s.y = 0.7; s.s = (0.8 + i * 0.72) * op(x); s.r = (i % 2 ? -1 : 1) * t * 2.2; } });
    for (let i = 0; i < 6; i++) pic('star4', side, 0, 0.7, 0.9, { d: 0.2 + i * 0.05, life: 0.4, c: '#ffffff', h: 3, add: 0.8, u: (q, t, x) => { const w = i / 6 * TAU - t * 3; to(q, cos(w) * 3 * op(x), sin(w) * 3 * op(x)); } }); k.f('mill', { p: h.a, fol: side, s: 6.4, spin: 3, c: '#b06aff', h: 1.9, life: 0.85, s0: 0.3 });
  },
  // Nồi cơm nhà: úp vung bật lên, khói thơm cuộn, bát cơm trắng và đôi đũa gắp nhịp nhàng
  'kb-bep-nha'(fx, c) {
    const h = H(fx, c), { k, side, fig, pic, to, disc } = h, bob = (t, x, s) => { s.y = 1.3 * back(t / 0.16) - 0.5; };
    disc(side, 0, 0.62, 1.02, '#ffffff', { life: 0.95, h: 1.7, mv: bob, c1: '#fff8e8' }); fig(side, [[0, -0.75], [0, 0.62]], 2.7, '#c81e1e', { c1: '#ff4a34', wf: (u) => (u < 0.14 ? 0.42 : 0.5 + 0.5 * sin((u - 0.14) / 0.86 * PI / 2)), life: 0.95, h: 1.7, z: 1.3, mv: bob }); fig(side, [[-1.32, 0.52], [1.32, 0.52]], 0.17, '#ffd96a', { life: 0.95, h: 2, z: 1.4, mv: bob });
    pic('lid', side, 0, 1.9, 2.9, { life: 0.75, h: 1.6, b: 1.2, u: (q, t) => { const e = out3((t - 0.12) / 0.3); to(q, h.sx * -1.9 * e, 2.1 * e - (t > 0.5 ? (t - 0.5) * 3 : 0)); q.rr = h.sx * e * 0.75; } });
    for (let i = 0; i < 3; i++) pic('steam', side, (i - 1) * 0.85, 2.2, [1.1, 1.8], { d: 0.16 + i * 0.05, life: 0.7, c: '#fff2dc', h: 1.8, a: 0.9, add: 0.3, s0: 0.5, u: (q, t, x) => to(q, sin(t * 9 + i) * 0.14, x * 1.5) });
    for (const s of [0, 1]) fig(side, [[2.7, 3.2], [0.35, 1.65 + s * 0.12]], 0.13, '#e8a04a', { d: 0.3, life: 0.62, h: 2, z: 1.6, wf: (u) => 1.3 - u * 0.6, mv: (t, x, q) => { const e = out3(t / 0.1), p = sin(min(1, max(0, (t - 0.1) / 0.3)) * PI); q.x = (1 - e) * 2; q.y = (1 - e) * 1.5 + p * 0.9 + s * 0.26 * (1 - cl((t - 0.06) * 14)); } });
    k.after(0.14, () => { k.f('ringT', { p: h.a, fol: side, s: 6, r: [0.2, 1], c: '#8dff9a', h: 2, life: 0.55 }); fx.light(h.a, { color: '#ffd9a0', r: 6, k: 1.3, life: 0.6 }); }); for (let i = 0; i < 8; i++) pic('leaf', side, 0, 1.6, [0.24, 0.48], { d: 0.14, tum: 7, v: h.X.clone().multiplyScalar(cos(i / 8 * TAU) * 3.4).add(V(0, 3.2 + i % 3, 0)), g: 9, life: 0.7, h: 1.8 });
  },
  // Cánh Phượng + tro: phượng hoàng xoè hai cánh lông lửa từ đống tro, vút lên
  'kb-phuong-hoang'(fx, c) {
    const h = H(fx, c), { k, side, pic, to, fig, a, r } = h, rise = (t) => -0.7 + 1.5 * E.io(cl(t / 0.55)) + 2.2 * in3((t - 0.62) / 0.4);
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const L = 1.5 + 1.7 * sin((i + 1) / 9 * PI * 0.62), aa = mix(-0.5, 1.15, i / 7); pic('feather', side, 0, 0, [L * 0.62, L], { d: 0.02 * i, life: 0.95 - i * 0.02, h: 1.9, in: 0.04, b: 0.8, u: (q, t) => { const e = back(t / 0.26), w = mix(-1.2, aa, e) + sin(t * 13) * 0.16; to(q, s * (0.32 + cos(w) * L * 0.5), 0.9 + rise(t) + sin(w) * L * 0.5); q.rr = s * (w - PI / 2) ; } }); }
    pic('flame', side, 0, 1.1, [1.5, 3], { life: 0.95, h: 1.9, b: 1.1, u: (q, t) => { to(q, 0, rise(t)); q.ky = 1 + 0.1 * sin(t * 36); } }); pic('star4', side, 0, 2.3, 1.5, { life: 0.9, c: '#fff6c0', h: 3, add: 0.8, b: 1.6, u: (q, t) => to(q, 0, rise(t)) });
    for (let i = 0; i < 3; i++) k.s({ f: (u, t, x, out) => h.pt(out, side, (i - 1) * u * 1.1 + sin(u * 5 - t * 14 + i) * 0.24 * u, 0.6 + rise(t) - u * 2.1, 0.9), w: 0.42, wf: (u) => 1 - u * 0.7, c: '#ffd23f', c1: '#ff2a0a', life: 0.92, h: 2.4 });
    k.f('mill', { p: a, fol: side, s: 5.4, spin: -5, c: '#ff6a1a', h: 2.4, life: 0.8, s0: 0.2 }); fx.light(a, { color: '#ff8a2a', r: 9, k: 2.4, life: 0.7 }); h.spark(a, 22, FIRE, { life: [0.4, 0.9], gravity: -3, speed: [3, 9] }); fx.shake(0.1, 0.25);
  },
  // Bật Lửa + bình ga: dãy năm căn nhà nối từ mình sang, nổ dây chuyền từng căn, căn cuối nổ to nhất
  'kb-ca-day-pho'(fx, c) {
    const h = H(fx, c), { k, foe, pic, r, X, Y, Z } = h, W = ['#ffe08a', '#8ad0ff', '#ffb0a0', '#b8f0a0', '#f0c0ff'];
    for (let i = 0; i < 5; i++) { const T = 0.2 + i * 0.1, j = i / 4, s = 0.9 + j * 0.35, ps = (out, y) => { h.go(out, mix(-0.35, 1, j)).addScaledVector(Y, 0.2 + y * s + (i % 2) * 0.5).addScaledVector(Z, 0.9); return out; }, sh = (t) => out3(t / 0.1);
      k.s({ f: (u, t, x, out) => ps(out, u * 1.05 * sh(t)), w: 1.05 * s, wf: one, st: 1, fr: 0, c: W[i], life: T, out: 0.97, in: 0.02, h: 1.7 }); k.s({ f: (u, t, x, out) => ps(out, 1 + u * 0.72 * sh(t)), w: 1.6 * s, wf: tri, st: 1, fr: 0, c: '#d8341a', life: T, out: 0.97, in: 0.02, h: 1.8 }); k.s({ f: (u, t, x, out) => ps(out, u * 0.55 * sh(t)).addScaledVector(Z, 0.1), w: 0.34 * s, wf: one, st: 1, fr: 0, c: '#4a2414', life: T, out: 0.97, in: 0.02, h: 1.5 });
      k.after(T, () => { const p = ps(V(), 0.6), z = i > 3 ? 1.75 : 1; k.q('burst', { p, s: 2.3 * z, life: 0.12, in: 0, c: '#fff6d0', h: 2.4, add: 0.4, rot: i, b: 1.2 }); k.q('puff', { p, s: 1.9 * z, s0: 0.35, life: 0.42, c: '#ff7a1a', h: 1.7, er: 0.9, out: 0.3, rot: i }); k.q('flame', { p: p.clone().addScaledVector(Y, 0.6), s: [1.5 * z, 2 * z], s0: 0.4, life: 0.36, er: 0.9, h: 1.7, b: 0.9 }); fx.chips({ p, n: 4, kind: 'plate', color: ['#d8341a', W[i]], speed: [5, 11], size: 0.2, life: 0.8 }); fx.shake(0.07 + i * 0.03, 0.14); if (i > 3) { h.hit(foe, '#ff8a2a', 3.4); h.spark(fx.topPos(foe), 16, FIRE); } }); }
  },
  // Con Rết + ngũ độc: năm con trùng sọc uốn lượn từ năm phía bò vào, tụ lại nổ thành vũng độc mặt quỷ
  'kb-ngu-doc'(fx, c) {
    const h = H(fx, c), { k, foe, pic, r } = h, C = [['#3f9a14', '#c8ff4a'], ['#a81e2a', '#ff8a3a'], ['#5a1e9a', '#d07aff'], ['#b88a0a', '#fff04a'], ['#0a7a6a', '#4affd0']];
    C.forEach(([c0, c1], i) => { const pos = (v, t, out) => { const R = 4.2 * (1 - E.io(cl(v))), w = i / 5 * TAU + 0.35 + (1 - v) * 1.1, q = fx.topPos(foe), s = sin(v * 26 + i) * 0.26 * min(1, R); out.set(q.x + cos(w) * R - sin(w) * s, 0, q.z + sin(w) * R + cos(w) * s); out.y = floorY(out.x, out.z) + 0.35 + 0.5 * cl(v) ** 3; return out; };
      k.s({ f: (u, t, x, out) => pos(t / 0.42 - (1 - u) * 0.62, t, out), w: 0.62, wf: (u) => 0.35 + 0.65 * u ** 0.5 * (u > 0.92 ? (1 - u) * 12 : 1), st: 1, fr: 70, c: c0, c1, life: 0.56, h: 1.9, in: 0.02, out: 0.85 }); });
    k.f('soft', { p: h.b, fol: foe, s: 7, c: '#3a8a10', h: 1.6, life: 0.9 });
    k.after(0.42, () => { const p = fx.topPos(foe); k.f('splat', { p, fol: foe, s: 5.4, s0: 0.3, e: 'out5', c: '#7ae01e', h: 1.8, life: 0.62, add: 0.4 }); pic('demon', foe, 0, 1.3, 2.9, { life: 0.55, c: '#b8ff5a', h: 2, s0: 0.3, e: 'back' }); h.hit(foe, '#9aff3a', 2.6); h.spark(p, 14, TOXIC); for (let i = 0; i < 8; i++) k.q('bubble', { p, s: r(0.3, 0.75), v: V(r(-2.6, 2.6), r(1.5, 4), r(-2, 2)), life: 0.5, c: '#a8ff4a', h: 2, b: 0.8 }); });
  },
  // Tổ Ong vỡ: bảy ô lục giác vàng rung rồi vỡ rời, cả đàn ong túa sang bu kín đối thủ
  'kb-vo-to'(fx, c) {
    const h = H(fx, c), { k, side, foe, pic, to, r } = h, T = 0.22;
    for (let i = 0; i < 7; i++) { const w = i * PI / 3 + PI / 6, x = i < 6 ? cos(w) * 1.02 : 0, y = i < 6 ? sin(w) * 1.02 : 0; pic('hex', side, x, 1.6 + y, 1.28, { c: i % 2 ? '#ffc21e' : '#ff9a0a', life: 0.75, h: 2.6, rot: PI / 2 * 0, u: (q, t) => { const e = max(0, t - T); to(q, t < T ? sin(t * 90 + i) * 0.09 : x * e * 5 + (i > 5 ? 0 : 0), t < T ? 0 : (y + 0.8) * e * 5 - 13 * e * e); q.rr = e * (i % 2 ? 6 : -6); } }); }
    pic('puff', side, 0, 1.6, 2.4, { d: T, life: 0.3, c: '#ffd84a', h: 1.7, s0: 0.5 }); k.after(T, () => { fx.shake(0.09, 0.15); h.spark(fx.topPos(side), 10, GOLD); });
    for (let i = 0; i < 24; i++) { const w0 = r(TAU), R = r(0.7, 1.9), sp = (i % 2 ? 1 : -1) * r(9, 15), y0 = r(0.1, 1.9), T1 = r(0.26, 0.42); k.q('husk', { p: h.a, s: [0.44, 0.62], d: T + r(0.12), life: 0.72, c: i % 3 ? '#ffd84a' : '#ffa81e', h: 2, b: 1.1, u: (q, t) => { const e = E.io(cl(t / T1)), w = w0 + t * sp; h.go(q.P, e, 1.3); q.P.x += cos(w) * R; q.P.z += sin(w) * R * 0.8; q.P.y += y0 + sin(t * 40 + i) * 0.12; q.rr = -w * 0.5; } }); }
    k.after(0.56, () => { h.hit(foe, '#ffc21e', 1.8, { stop: 0 }); });
  },
  // Tủ Đá: bông tuyết khổng lồ xoay chậm, hàng nhũ băng treo rồi rụng xuống đối thủ
  'kb-ret-dam'(fx, c) {
    const h = H(fx, c), { k, foe, fig, pic, r } = h;
    pic('snow', foe, 0, 1.2, 5, { life: 0.85, s0: 0.2, e: 'el', spin: 0.9, c: '#a8ecff', h: 2, b: 0.2, a: 0.85, add: 0.5 });
    for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.66, L = 1.7 - abs(i - 3) * 0.2 + (i % 2) * 0.45, T = 0.34 + ((i * 3) % 7) * 0.035; fig(foe, [[x, 4], [x, 4 - L]], 0.56, '#5ab8f0', { c1: '#f0fdff', wf: (u) => 1 - u ** 1.4, life: T + 0.16, h: 2, z: 1.4, hd: (q) => cl(q * 6), out: 0.94, mv: (t, q, s) => { s.y = -min(3.6, max(0, t - T) ** 2 * 170); } }); k.after(T + 0.13, () => { const p = fx.topPos(foe); fx.chips({ p: V(p.x + x, p.y + 0.4, p.z), n: 3, kind: 'shard', color: ['#eafdff', '#8fdcff'], speed: [3, 8], size: 0.2, life: 0.6 }); fx.shake(0.06, 0.1); }); }
    k.after(0.48, () => { h.hit(foe, '#8fe6ff', 2.2, { stop: 0 }); fx.floor('frost', h.G(fx.topPos(foe)), { r: 2.6, color: '#a8f0ff', life: 0.9 }); }); for (let i = 0; i < 14; i++) pic('snow', foe, r(-3.2, 2.6), r(0.6, 3.8), r(0.25, 0.5), { d: r(0.25), life: 0.6, spin: 4, c: '#e8fbff', h: 2.2, v: h.X.clone().multiplyScalar(2.2).addScaledVector(h.Y, -2.6) });
  },
  // Kem + búa: đối thủ bị nhốt trong khối băng vuông, búa tạ vung ngang đập vỡ thành trăm mảnh
  'kb-dap-bang'(fx, c) {
    const h = H(fx, c), { k, foe, fig, pic, to, sx, r } = h, T = 0.36, B = [[-1.35, -0.75], [1.35, -0.75], [1.35, 1.75], [-1.35, 1.75], [-1.35, -0.75]], g = (t, x, s) => { s.s = back(t / 0.14); };
    fig(foe, [[0, -0.75], [0, 1.75]], 2.7, '#3a9ae0', { c1: '#c8f6ff', a: 0.72, life: T, out: 0.97, h: 1.5, mv: g }); fig(foe, [[-1.35, 1.75], [-0.75, 2.35], [1.95, 2.35], [1.35, 1.75]], 0.12, '#ffffff', { st: 0, life: T, out: 0.97, h: 2.6, mv: g }); fig(foe, [[1.95, 2.35], [1.95, -0.15], [1.35, -0.75]], 0.12, '#ffffff', { st: 0, life: T, out: 0.97, h: 2.6, mv: g }); fig(foe, B, 0.16, '#f0fdff', { st: 0, life: T, out: 0.97, h: 2.8, z: 1.3, mv: g });
    fig(foe, [[-0.95, 0.5], [-0.2, 1.45]], 0.26, '#ffffff', { st: 0, life: T, out: 0.97, h: 2, z: 1.35, mv: g });
    pic('hammer', foe, 0, 0, 2.9, { d: 0.1, life: 0.5, h: 1.7, b: 1.8, in: 0.05, u: (q, t) => { const e = in3(t / (T - 0.1)), w = sx * mix(-1.7, 0.95, e); q.rr = w; to(q, -sx * 2.7 + sin(w) * 1.9, 2.2 - cos(w) * 1.9); } });
    k.after(T, () => { const p = fx.topPos(foe); h.hit(foe, '#a8ecff', 4.4, { sh: 0.2 }); fx.stop(0.06); fx.chips({ p: V(p.x, p.y + 0.8, p.z), n: 24, kind: 'shard', color: ['#eafdff', '#9fe4ff', '#4ab4f0'], speed: [5, 13], dir: V(h.d.x, 0.6, h.d.z), cone: 70, size: 0.34, life: 0.9 }); for (let i = 0; i < 7; i++) { const w = i / 7 * TAU + 0.3; fig(foe, [[cos(w) * 0.4, 0.6 + sin(w) * 0.4], [cos(w) * 3.1, 0.6 + sin(w) * 3.1]], 0.5, '#d8f8ff', { st: 0, wf: (u) => 1 - u, life: 0.24, h: 2.6, tl: (x) => x * 0.9, in: 0.01 }); } h.spark(p, 14, ICE, { speed: [8, 20] }); fx.floor('frost', h.G(p), { r: 2.4, color: '#a8f0ff', life: 0.8 }); });
  },
  // Biến Áp: hai cột điện với dây võng, đèn trên dây tắt phụt từng bóng, cả sân tối om rồi biến áp nổ
  'kb-cup-dien'(fx, c) {
    const h = H(fx, c), { k, side, foe, fig, pic, a, r } = h, T = 0.5, sag = (x, y) => y - (1 - (x / 2.5) ** 2) * 0.75; fx.dim(0.95, 0.75);
    for (const s of [-1, 1]) { fig(side, [[s * 2.5, -1], [s * 2.5, 3.6]], 0.3, '#9aa6b8', { life: 0.98, h: 1.5, hd: (x) => cl(x * 9) }); for (const y of [3.3, 2.8]) fig(side, [[s * 2.5 - 0.7, y], [s * 2.5 + 0.7, y]], 0.17, '#c8d2e0', { life: 0.96, h: 1.5 }); }
    for (const y of [3.4, 2.9]) fig(side, Array.from({ length: 13 }, (_, i) => { const x = -2.5 + i * 5 / 12; return [x, sag(x, y)]; }), 0.07, '#e0e8f4', { wf: one, life: 0.94, h: 1.6 });
    for (let i = 0; i < 5; i++) { const x = -1.9 + i * 0.95; for (const [cell, s] of [['soft', 1.7], ['drop', 0.5]]) pic(cell, side, x, sag(x, 2.9) - 0.25, s, { life: 0.12 + i * 0.075, out: 0.93, c: '#ffd86a', h: cell === 'soft' ? 2.6 : 2, add: cell === 'soft' ? 0.8 : 0 }); }
    k.after(T, () => { const p = h.pt(V(), side, 2.5, 3), q = fx.topPos(foe); k.q('burst', { p, s: 3.4, life: 0.13, in: 0, c: '#d8f4ff', h: 2.6, add: 0.5, b: 1 }); fx.light(p, { color: '#8fd4ff', r: 9, k: 2.6, life: 0.4 }); fx.bolt(p, q, { color: '#a8e4ff', width: 0.2, life: 0.38, branches: 5, jitter: 0.3 }); fx.bolt(h.pt(V(), side, -2.5, 3), q, { color: '#ffffff', width: 0.13, life: 0.32, branches: 4, jitter: 0.35 }); h.spark(p, 24, ['#ffffff', '#9fdcff', '#ff9a3a'], { life: [0.3, 0.7], cone: 95 }); h.hit(foe, '#7fd0ff', 2.6); k.f('ringB', { p: q, fol: foe, s: 5.4, r: [0.2, 1], c: '#8fd4ff', h: 2.4, life: 0.36 }); });
  },
  // Bàn Bi, bóng bàn: hai mặt vợt đỏ xanh hai đầu, quả bóng trắng nảy chữ chi năm lần để lại vệt gấp khúc
  'kb-bong-ban'(fx, c) {
    const h = H(fx, c), { k, side, foe, fig, disc, n, sx, dx } = h, O = [0, 1, 0, 1, 0, 1], ST = 0.12, pos = (v, out) => { v = cl(v, 0, 4.999); const i = v | 0, e = v - i; h.go(out, mix(O[i], O[i + 1], e)).addScaledVector(n, mix((i % 2 ? 1 : -1) * (i * 0.42), (i % 2 ? -1 : 1) * ((i + 1) * 0.42), e)); out.y += 0.9 + sin(e * PI) * 1.2; return out; };
    for (const [bs, s, cc] of [[side, -1, '#ff2a2a'], [foe, 1, '#1f7aff']]) { const mv = (t, x, q) => { const v = t / ST - (s > 0 ? 1 : 0), e = v < 0 ? 0 : (v % 2) / 2; q.x = s * sx * (1.7 - 0.9 * Math.exp(-e * 9) * (t < 0.66 ? 1 : 0)); q.y = 1.4; q.r = -s * sx * (0.5 - 0.7 * Math.exp(-e * 9)); }; disc(bs, 0, 0.45, 0.95, cc, { life: 0.78, h: 1.9, mv, in: 0.05 }); fig(bs, [[0, -0.45], [0, -1.25]], 0.34, '#d89a50', { life: 0.78, h: 1.7, mv, in: 0.05 }); }
    k.s({ f: (u, t, x, out) => { pos(t / ST - (1 - u) * 2.4, out); }, w: 0.5, wf: (u) => u, c: '#ff9a3a', c1: '#ffffff', life: 0.62, h: 2.6, out: 0.95, in: 0.01 }); k.q('ball', { p: h.a, s: 0.95, life: 0.61, h: 2.6, c: '#ffffff', b: 1.6, out: 0.97, in: 0.01, u: (q, t) => { pos(t / ST, q.P); } }); k.q('soft', { p: h.a, s: 1.9, life: 0.61, h: 2, c: '#ffe0a0', add: 0.8, b: 1.4, out: 0.97, u: (q, t) => { pos(t / ST, q.P); } });
    for (let i = 1; i < 6; i++) k.after(i * ST, () => { const p = pos(i - 0.001, V()); k.q('ringB', { p, s: 1.6 + i * 0.35, s0: 0.3, life: 0.22, c: i % 2 ? '#8fd0ff' : '#ffb0a0', h: 2.4, add: 0.7, rot: i, b: 1 }); fx.sparks({ p, n: 4, dir: UP, cone: 85, speed: [4, 10], colors: STEEL }); if (i === 5) { h.hit(foe, '#ffd9a0', 3.4); k.f('ringT', { p, s: 6, r: [0.2, 1], c: '#ffe0b0', h: 2, life: 0.35 }); } });
  },
  // Cửa Chớp: sáu nan gỗ lật mở, năm dải gió lụa ùa qua khe cuốn lá và giấy sang đối thủ
  'kb-gio-lua'(fx, c) {
    const h = H(fx, c), { k, side, foe, fig, n, pic, d, r } = h, P = Array.from({ length: 6 }, (_, i) => 0.1 + i * 0.55);
    P.forEach((y, i) => { let e = 0; k.s({ f: (u, t, x, out) => { e = out3((t - 0.08 - i * 0.02) / 0.14); h.pt(out, side, (u * 2 - 1) * 1.6, y, 1.1); }, w: 0.56, wf: () => 1 - e * 0.68, st: 1, fr: 0, c: '#1f9a86', c1: '#4ad0b4', life: 0.72, h: 1.7, in: 0.04, out: 0.8 }); }); for (const s of [-1, 1]) fig(side, [[s * 1.72, -0.25], [s * 1.72, 3.25]], 0.24, '#f0e2c0', { life: 0.74, h: 1.6 });
    for (let i = 0; i < 5; i++) { const o = (i - 2) * 0.62; k.s({ f: (u, t, x, out) => { const v = u * 1.5 - 0.15; h.go(out, v).addScaledVector(n, o * (1 + v * 0.6) + sin(v * 5 - t * 11 + i) * 0.4 * v); out.y += 0.5 + (i % 3) * 0.55 + sin(v * PI) * 0.8; }, w: 0.8, wf: taper, st: 3, fr: i * 7, c: '#ffffff', c1: '#8ffbe0', d: 0.14 + i * 0.03, life: 0.55, h: 2.4, hd: (x) => cl(x * 3.2), tl: (x) => sm(0.5, 1, x), in: 0.02 }); }
    for (let i = 0; i < 14; i++) { const s = r(-1.2, 1.2), y = r(0.4, 2.2); k.q(i % 3 ? 'leaf' : 'paper', { p: h.a, s: i % 3 ? [0.32, 0.62] : 0.5, tum: 9, d: 0.15 + r(0.22), life: 0.5, h: 1.9, c: '#ffffff', b: 1, u: (q, t, x) => { h.go(q.P, x * 1.5, 0.7).addScaledVector(n, s + sin(t * 12 + i) * 0.35); q.P.y += y; } }); }
    k.after(0.36, () => { fx.shake(0.08, 0.2); const p = fx.topPos(foe); k.q('swirl', { p: V(p.x, p.y + 0.9, p.z), fol: foe, s: 3.4, spin: -14, life: 0.36, c: '#c8fff0', h: 2.4, add: 0.6, b: 1 }); fx.wave(p, { k: 0.9, r: 6 }); });
  },
  // Ruộng Bậc Thang: khóm lúa mọc vụt quanh mình, trĩu bông vàng, một đường liềm cắt ngang, thóc bay
  'kb-duoc-mua'(fx, c) {
    const h = H(fx, c), { k, side, a, r } = h, N = 14, T = 0.44;
    for (let i = 0; i < N; i++) { const w = i / N * TAU, cw = cos(w), sw = sin(w), L = 2.1 + (i % 3) * 0.3; k.s({ f: (u, t, x, out) => { const q = fx.topPos(side), e = out3(t / 0.28), f = max(0, t - T) * 5, bend = u * u * (0.95 + f * 1.4) + sin(t * 8 + i) * 0.08 * u; out.set(q.x + cw * (1.15 + bend), q.y - 0.75 + (u - 0.52 * u ** 4) * L * 1.2 * e - f * f * 0.12 * u, q.z + sw * (1.15 + bend)); }, w: 0.42, wf: (u) => (u < 0.45 ? 0.3 : 0.3 + 0.5 * sin((u - 0.45) / 0.55 * PI) ** 0.6 * (0.7 + 0.3 * abs(sin(u * 34)))), st: 1, fr: 46, c: '#3fae1e', c1: '#ffcf2a', d: (i % 4) * 0.025, life: 0.8, h: 2, in: 0.02, out: 0.75 }); }
    k.after(T, () => { const p = fx.topPos(side); k.s({ f: (u, t, x, out) => { const w = 2.6 - (u * 1.7 + E.out(x) * 5), q = fx.topPos(side); out.set(q.x + cos(w) * 2.35, q.y + 0.55, q.z + sin(w) * 2.35); }, w: 1.1, wf: (u) => u ** 0.6 * (u > 0.85 ? (1 - u) * 6.6 : 1), st: 1, fr: 0, c: '#8fa8c8', c1: '#ffffff', life: 0.38, h: 2.4, in: 0.01, out: 0.75 }); for (let i = 0; i < 24; i++) { const w = i / 24 * TAU; k.q('drop', { p: V(p.x + cos(w) * 1.8, p.y + 0.9, p.z + sin(w) * 1.8), s: r(0.24, 0.42), tum: 8, v: V(cos(w) * r(1.5, 4), r(4, 8), sin(w) * r(1.5, 4)), g: 13, life: 0.6, c: '#ffc21e', h: 2.2, d: r(0.08), b: 0.8 }); } k.f('ringT', { p, fol: side, s: 6.4, r: [0.3, 1], c: '#ffe04a', h: 2.2, life: 0.45 }); fx.light(p, { color: '#ffd23f', r: 7, k: 1.8, life: 0.5 }); fx.shake(0.08, 0.15); });
  },
  // Thành Cổ Loa: ba vòng thành xoắn ốc hiện trên sân, nỏ thần giương cung bắn chùm chín mũi
  'kb-co-loa'(fx, c) {
    const h = H(fx, c), { k, side, foe, fig, n, d } = h, bow = (t) => (t < 0.3 ? 0.3 * E.io(t / 0.3) : -0.12 * Math.exp(-(t - 0.3) * 12));
    for (let j = 0; j < 3; j++) k.s({ f: (u, t, x, out) => { const q = fx.topPos(side), w = u * TAU * 1.05 + j * 2.1 + t * 0.7, R = 1.25 + (j + u) * 0.72; out.set(q.x + cos(w) * R, 0, q.z + sin(w) * R); out.y = floorY(out.x, out.z) + 0.2; }, w: 0.42, wf: one, st: 1, fr: 44, c: '#d8641e', c1: '#ffb04a', d: j * 0.05, life: 0.9 - j * 0.05, hd: (x) => cl(x * 4.5), h: 1.9, in: 0.01 });
    fig(side, Array.from({ length: 13 }, (_, i) => { const v = i / 6 - 1; return [0.95 - v * v * 0.85, v * 2]; }), 0.36, '#ffcf3a', { c1: '#ffcf3a', wf: (u) => 0.45 + 0.75 * taper(u), life: 0.85, h: 2.2, z: 1.5, mv: (t, x, s) => { h.live(); s.r = h.aim(); s.y = 1.1; s.s = back(t / 0.14); } });
    k.s({ f: (u, t, x, out) => { const v = u * 2 - 1, X0 = 0.1 - (1 - abs(v)) * bow(t) * 4, Y0 = v * 2, w = h.aim(), cw = cos(w), sw = sin(w); h.pt(out, side, X0 * cw - Y0 * sw, 1.1 + X0 * sw + Y0 * cw, 1.5); }, w: 0.09, wf: one, c: '#ffffff', life: 0.85, h: 2.4, in: 0.1 });
    for (let i = 0; i < 9; i++) { const s = (i - 4) * 0.34, T = 0.3 + (i % 3) * 0.07; k.s({ f: (u, t, x, out) => { const v = 0.7 + x * (h.live() + 0.6) + (u - 1) * 1.9; out.copy(fx.topPos(side)).addScaledVector(d, v).addScaledVector(n, s * (1 + sin(x * PI) * 1.2)); out.y += 1.1 - x * 0.5; }, w: 0.62, wf: (u) => (u > 0.84 ? (1 - u) * 6.5 : u < 0.12 ? 0.6 : 0.24), st: 1, fr: 0, c: '#ff5a1a', c1: '#fff6c0', d: T, life: 0.3, h: 2.4, in: 0.01, out: 0.92 }); }
    k.after(0.5, () => { h.hit(foe, '#ffcf4a', 2.8); fx.sparks({ p: fx.topPos(foe), dir: d, cone: 45, n: 22, speed: [8, 18], colors: GOLD, size: 0.06 }); });
  },
  // Búp Bê Ghim: hình nhân lơ lửng nối chỉ tím, tám cây kim cắm phập từng nhát, bùa vàng bay quanh
  'kb-thay-bua'(fx, c) {
    const h = H(fx, c), { k, side, foe, fig, pic, to, r } = h, jab = (t) => { const v = (t - 0.14) / 0.055; return v > 0 && v < 8 ? 1 - v % 1 : 0; }; fx.dim(0.55, 0.6);
    for (let i = 0; i < 2; i++) k.s({ f: (u, t, x, out) => { h.go(out, u, 1.6 + i); out.y += 0.6 + u * 1.2; out.addScaledVector(h.n, sin(u * 11 - t * 15 + i * 3) * 0.3); }, w: 0.15, wf: one, c: '#ff4ad0', c1: '#a03aff', life: 0.85, h: 3, hd: (x) => cl(x * 6) });
    pic('doll', foe, 0, 1.7, 2.8, { life: 0.95, c: '#d8a0ff', h: 1.7, s0: 0.3, e: 'out5', u: (q, t) => { const e = jab(t); to(q, sin(t * 90) * 0.1 * e, 0); q.kx = 1 + e * 0.12; q.ky = 1 - e * 0.1; } });
    for (let i = 0; i < 8; i++) { const w = (i * 3 % 8) / 8 * TAU + 0.3, T = 0.12 + i * 0.055, cw = cos(w), sw = sin(w), mv = (t, x, s) => { const e = 1.9 * (1 - in3(t / 0.06)); s.x = cw * e; s.y = 1.6 + sw * e; }; fig(foe, [[cw * 0.45, sw * 0.45], [cw * 1.75, sw * 1.75]], 0.13, '#ffffff', { c1: '#c8d0e0', wf: (u) => 0.35 + u, life: 0.92 - T, d: T, h: 2.6, z: 1.6, mv }); pic('ball', foe, cw * 1.8, 1.6 + sw * 1.8, 0.42, { d: T, life: 0.92 - T, c: i % 2 ? '#ff2a4a' : '#ffd21e', h: 2.4, b: 1, u: (q, t) => { const e = 1.9 * (1 - in3(t / 0.06)); to(q, cw * e, sw * e); } }); }
    for (let i = 0; i < 3; i++) k.s({ f: (u, t, x, out) => { const w = i / 3 * TAU + t * 4.5, q = fx.topPos(foe); out.set(q.x + cos(w) * 2.5, q.y + 0.6 + u * 1.3, q.z + sin(w) * 2.1); }, w: 0.62, wf: one, st: 1, fr: 15, c: '#ffd21e', c1: '#ffe98a', life: 0.88, h: 1.8, in: 0.06 });
    k.after(0.56, () => { h.hit(foe, '#d05aff', 2.4); h.spark(fx.topPos(foe), 14, ['#ffffff', '#d58aff', '#4a128c']); });
  },
  // Dao Bầu + dao lam: thớt gỗ tròn, con dao phay chặt bốn nhát lách cách từ trái sang phải, lát văng
  'kb-thot-tre'(fx, c) {
    const h = H(fx, c), { k, foe, fig, disc, pic, r } = h, N = 4, ST = 0.13, y0 = 0.15, mv = (t, x, s) => { const v = min(N - 0.01, t / ST), i = v | 0, e = v - i; s.x = -1 + i * 0.68 + (e < 0.4 && i ? (e / 0.4 - 1) * 0.68 : 0); s.y = y0 + (t > N * ST ? 0 : (1 - in3((e - 0.45) / 0.45)) * 1.5 * (i || e > 0.1 ? 1 : 1)); s.r = (s.y - y0) * 0.16; };
    const fz = V(h.Z.x, 0, h.Z.z).normalize(), on = (out, x, z, y) => { out.copy(fx.topPos(foe)).addScaledVector(h.X, x).addScaledVector(fz, z); out.y = floorY(out.x, out.z) + y; return out; };
    for (const [q, y, cc, c1] of [[2.15, 0.06, '#4a240a', '#6a3814'], [2, 0.34, '#b06a2a', '#e09a50']]) k.s({ f: (u, t, x, out) => on(out, 0, (u * 2 - 1) * q * back(t / 0.1), y), w: q * 2, wf: oval, st: 1, fr: 0, c: cc, c1, life: 0.86, h: 1.4, in: 0.03, out: 0.82 }); for (const q of [1.6, 1.1]) k.s({ f: (u, t, x, out) => on(out, cos(u * TAU) * q, sin(u * TAU) * q, 0.4), w: 0.09, wf: one, st: 1, fr: 0, c: '#6a3814', life: 0.84, h: 1.2, in: 0.1, out: 0.82 });
    fig(foe, [[-0.25, 0.75], [1.95, 0.75]], 1.25, '#8fa4bc', { c1: '#e8f2ff', life: 0.84, h: 1.8, z: 1.7, mv, in: 0.02, out: 0.86 }); fig(foe, [[-0.25, 0.14], [1.95, 0.14]], 0.13, '#ffffff', { st: 0, life: 0.84, h: 3, z: 1.8, mv, in: 0.02, out: 0.86 }); fig(foe, [[1.95, 1.08], [3.2, 1.08]], 0.38, '#7a3c18', { c1: '#a85a28', life: 0.84, h: 1.6, z: 1.7, mv, in: 0.02, out: 0.86 });
    for (let i = 0; i < N; i++) k.after((i + 0.9) * ST, () => { const x = -1 + i * 0.68, p = h.pt(V(), foe, x + 0.8, 0.2); fig(foe, [[x - 0.7, 0.12], [x + 2.4, 0.12]], 0.3 + (i > 2 ? 0.3 : 0), '#ffffff', { st: 0, wf: taper, life: 0.13, h: 3, in: 0.01, z: 1.9 }); fx.chips({ p, n: 4, kind: i % 2 ? 'splinter' : 'coin', color: i % 2 ? ['#e0a860', '#c8843c'] : ['#a8f05a', '#ff7a3a'], dir: UP, cone: 60, speed: [4, 10], size: 0.22, life: 0.7 }); fx.sparks({ p, n: 5, dir: UP, cone: 75, speed: [5, 13], colors: STEEL }); fx.shake(0.06 + (i > 2 ? 0.1 : 0), 0.1); if (i > 2) h.hit(foe, '#ffe2b0', 3); });
  },
  // Rùa Vàng: mai rùa lục giác nổi khỏi mặt nước, thanh gươm thần dựng thẳng trên lưng toả sáng
  'kb-hoan-kiem'(fx, c) {
    const h = H(fx, c), { k, side, a, fig, pic, to, off } = h, up = (t) => E.out(cl(t / 0.3));
    for (let i = 0; i < 3; i++) k.f('ringT', { p: a, fol: side, s: 7.4, r: [0.15, 1], d: i * 0.12, life: 0.6, c: i % 2 ? '#8ff0ff' : '#2aa0e0', h: 2.2 }); k.f('soft', { p: a, fol: side, s: 6, c: '#1a8ac0', h: 1.8, life: 0.95 });
    for (let i = 0; i < 7; i++) { const w = i * PI / 3, R = i < 6 ? 1.3 : 0; k.q('hex', { p: V(a.x + cos(w) * R, a.y, a.z + sin(w) * R), fol: side, n: V(cos(w) * R * 0.42, 1, sin(w) * R * 0.42), s: 1.65, d: i * 0.012, life: 0.95, c: '#ffc21e', h: 2.6, b: 0.4, u: (q, t) => { q.P.y += mix(-0.8, i < 6 ? 0.7 : 1.05, up(t)); } }); }
    k.s({ f: (u, t, x, out) => { const q = fx.topPos(side); out.set(q.x, q.y + 0.6 + u * 7, q.z); }, w: 1.5, wf: (u) => 1 - u * 0.5, c: '#ffd23f', c1: '#fff6c0', d: 0.3, life: 0.6, h: 1.3, a: 0.32, hd: (x) => cl(x * 5) });
    pic('sword', side, 0, 0, [3.6, 3.6], { d: 0.14, life: 0.86, rot: PI * 0, c: '#ffffff', h: 1.7, b: 1.8, u: (q, t) => { to(q, 0, mix(-0.6, 2, back(t / 0.24))); } });
    k.after(0.36, () => { pic('star4', side, 0, 3.6, 2.6, { life: 0.34, c: '#fffbe0', h: 3.4, add: 0.9, b: 2, spin: 2 }); fx.light(fx.topPos(side), { color: '#ffd86a', r: 9, k: 2.4, life: 0.6 }); fx.shake(0.1, 0.2); h.spark(fx.topPos(side), 14, GOLD); fx.chips({ p: fx.topPos(side), n: 14, kind: 'droplet', color: ['#bff0ff', '#4ab0ff'], speed: [5, 10], size: 0.18, life: 0.8 }); });
  },
  // Ông Thần Tài: đồng tiền lớn lật mặt giữa trời, suối vàng phun vòng ra rồi đổ rào rào
  'kb-phat-tai'(fx, c) {
    const h = H(fx, c), { k, side, pic, to, a, r } = h;
    pic('coin', side, 0, 2.6, 3.1, { life: 0.95, s0: 0.2, e: 'back', h: 1.9, b: 1.4, u: (q, t) => { const v = cos(min(t, 0.62) * 15.2); q.kx = max(0.07, abs(v)); to(q, 0, sin(cl(t / 0.62) * PI) * 0.5); } });
    for (let i = 0; i < 9; i++) { const w = i / 9 * TAU + 0.2, cw = cos(w), sw = sin(w); k.s({ f: (u, t, x, out) => { const q = fx.topPos(side), v = u * 1.0; out.set(q.x + cw * v * 2.7, q.y + 0.3 + v * 5.6 - v * v * 6.3, q.z + sw * v * 2.7); }, w: 0.44, wf: (u) => 0.5 + u * 0.6, st: 3, fr: i * 3, c: '#ffb01e', c1: '#fff0a0', d: 0.1, life: 0.72, h: 2.4, hd: (x) => cl(x * 3), tl: (x) => sm(0.6, 1, x), in: 0.01 }); }
    for (let i = 0; i < 26; i++) { const w = i * 2.4, v = r(2, 4.4); k.q('coin', { p: V(a.x, a.y + 0.5, a.z), s: r(0.4, 0.7), tum: 13, v: V(cos(w) * v, r(8, 11.5), sin(w) * v), g: 23, d: 0.06 + i * 0.012, life: 0.85, bo: 1, h: 1.7, gl: 1, b: 0.8 }); } k.f('dongson', { p: a, fol: side, s: 4.6, c: '#ffb81e', h: 1.5, life: 0.7, s0: 0.5, spin: 1 }); fx.light(a, { color: '#ffd23f', r: 8, k: 2, life: 0.7 }); k.after(0.16, () => { pic('star4', side, 0.9, 3.5, 2, { life: 0.3, c: '#ffffff', h: 3.2, add: 0.9, b: 2 }); fx.shake(0.07, 0.15); });
  },
  // Cồng Chiêng: đèn sân khấu bốn màu quét, chiêng đồng rung sau cú vồ, cột âm lượng nhảy phía trước
  'kb-dai-nhac-hoi'(fx, c) {
    const h = H(fx, c), { k, side, foe, pic, to, fig, r } = h, C = ['#ff3a7a', '#ffd21e', '#2ad0ff', '#7aff4a'], T = 0.17; fx.dim(0.6, 0.6);
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 1.7; k.s({ f: (u, t, q, out) => h.pt(out, side, x * (1 - u * 0.4) + sin(t * 7 + i * 1.7) * 2 * u, 5 - u * 5.4, -0.6), w: 1.9, wf: (u) => 0.12 + u * 0.88, c: C[i], c1: C[i], life: 0.95, h: 1.5, a: 0.75, in: 0.06 }); }
    pic('dongson', side, 0, 1.9, 3.5, { life: 0.95, c: '#ffb84a', h: 1.9, s0: 0.5, e: 'out5', u: (q, t) => { const e = t > T ? Math.exp(-(t - T) * 5) : 0; to(q, sin(t * 85) * 0.13 * e, 0); q.kx = 1 + e * 0.1 * sin(t * 60); q.ky = 1 - e * 0.1 * sin(t * 60); } }); pic('stick', side, 0, 0, 2.6, { life: 0.42, h: 1.7, b: 1.8, u: (q, t) => { const e = in3(t / T); q.rr = mix(-1.5, 0.75, e); to(q, 1.9 - e * 0.35, 1.1 + (1 - e) * 1); } });
    for (let i = 0; i < 9; i++) pic('bar', side, (i - 4) * 0.68, -0.9, [0.95, 1.7], { d: 0.05, life: 0.88, c: C[i % 4], h: 2.4, b: 1.2, u: (q, t) => { const e = 0.35 + 0.65 * abs(sin(t * 11 + i * 1.9)); q.ky = e; to(q, 0, e * 0.8); } });
    k.after(T, () => { const p = fx.topPos(side); for (let i = 0; i < 3; i++) k.q('ringT', { p: h.pt(V(), side, 0, 1.9), fol: side, s: 5.6, s0: 0.55, d: i * 0.12, life: 0.34, c: C[i], h: 1.7, add: 0.7 }); fx.wave(p, { k: 1.4, r: 8 }); fx.shake(0.14, 0.3); k.f('ringT', { p: fx.topPos(foe), fol: foe, s: 4, r: [0.2, 1], c: '#ffd86a', h: 2, d: 0.12, life: 0.4 }); });
  },
  // Xe Hủ Tiếu: mái hiên sọc đỏ trắng, dây đèn lồng sáng dần từng chiếc, tô nóng bốc khói
  'kb-cho-dem'(fx, c) {
    const h = H(fx, c), { k, side, fig, pic, to } = h, e0 = (t, x, s) => { s.y = -1.4 * (1 - back(t / 0.16)); }, sag = (x) => 3.75 - (1 - (x / 3.4) ** 2) * 0.55; fx.dim(0.45, 0.7);
    for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.62; fig(side, [[x * 0.86, 2.75], [x * 1.08, 1.75]], 0.66, i % 2 ? '#ffffff' : '#f02a1e', { wf: (u) => (u > 0.72 ? sqrt(max(0, 1 - ((u - 0.72) / 0.28) ** 2)) : 1), life: 0.95, h: 1.7, z: 1.4, mv: e0 }); }
    for (const s of [-1, 1]) fig(side, [[s * 2, 2.1], [s * 2, -0.7]], 0.15, '#d8a05a', { life: 0.94, h: 1.6, z: 1.2, mv: e0 });
    fig(side, Array.from({ length: 13 }, (_, i) => { const x = -3.4 + i * 3.4 / 6; return [x, sag(x)]; }), 0.07, '#ffe0a0', { life: 0.95, h: 1.8 });
    for (let i = 0; i < 6; i++) { const x = -3 + i * 1.2, T = 0.08 + i * 0.06, cc = i % 2 ? '#ffb01e' : '#ff4a1e'; fig(side, [[x, sag(x)], [x, sag(x) - 0.92]], 0.78, cc, { c1: '#ffd86a', wf: (u) => oval(0.08 + u * 0.84), d: T, life: 0.9 - T, h: 2.4, in: 0.05 }); pic('soft', side, x, sag(x) - 0.45, 2, { d: T, life: 0.9 - T, c: cc, h: 2, add: 0.85, b: 0.2 }); }
    fig(side, [[0, 0.15], [0, 0.95]], 1.7, '#ffffff', { c1: '#d8ecff', wf: (u) => 0.45 + 0.55 * sin(u * PI / 2), life: 0.95, h: 1.6, z: 1.8, mv: e0 }); fig(side, [[-0.84, 0.74], [0.84, 0.74]], 0.14, '#2a6ae0', { life: 0.95, h: 1.9, z: 1.9, mv: e0 });
    for (let i = 0; i < 2; i++) pic('steam', side, (i - 0.5) * 0.8, 1.5, [0.9, 1.3], { d: 0.14 + i * 0.08, life: 0.7, c: '#ffffff', h: 1.8, add: 0.4, b: 1.8, u: (q, t, x) => to(q, 0, x * 0.9) }); fx.light(h.a, { color: '#ffb05a', r: 8, k: 1.8, life: 0.85 }); k.after(0.4, () => { k.f('ringT', { p: fx.topPos(side), fol: side, s: 6, r: [0.2, 1], c: '#7dffb0', h: 2, life: 0.45 }); h.spark(fx.topPos(side), 8, FIRE, { gravity: -2 }); });
  },
  // Voi Chín Ngà: đầu voi xám dựng tai, vòi cuộn, chín chiếc ngà cong xoè quạt húc sang đối thủ
  'kb-sinh-le'(fx, c) {
    const h = H(fx, c), { k, side, foe, d, n, disc, fig, sx } = h, push = (t) => -0.5 * sin(cl(t / 0.24) * PI) + 1.7 * in3((t - 0.2) / 0.14) - 0.6 * out3((t - 0.42) / 0.3);
    const mv = (t, x, s) => { const p = push(t) * 0.55; h.live(); const w = h.aim(); s.x = cos(w) * p; s.y = 1.3 + sin(w) * p; s.s = back(t / 0.14); }, flap = (sg) => (t, x, s) => { mv(t, x, s); s.r = sg * (0.15 + 0.22 * sin(t * 18)); };
    for (const s of [-1, 1]) { disc(side, s * 1.45, 0.45, 1.15, '#6a7488', { c1: '#a8b4c8', life: 0.85, h: 1.5, z: 0.7, mv: flap(s) }); disc(side, s * 1.45, 0.45, 0.72, '#e08a9a', { life: 0.85, h: 1.3, z: 0.75, mv: flap(s) }); }
    disc(side, 0, 0.5, 1.15, '#8a96ac', { c1: '#c8d4e8', life: 0.85, h: 1.5, z: 1, mv }); fig(side, Array.from({ length: 11 }, (_, i) => { const u = i / 10; return [sin(u * 5.2) * 0.55 * u * sx, 0.2 - u * 2.1 + u * u * u * 1.1]; }), 0.62, '#9aa6bc', { c1: '#c8d4e8', fr: 60, wf: (u) => 1 - u * 0.55, life: 0.85, h: 1.5, z: 1.3, mv }); for (const s of [-1, 1]) disc(side, s * 0.5, 0.75, 0.14, '#ffe04a', { life: 0.85, h: 3, z: 1.5, mv });
    for (let i = 0; i < 9; i++) { const s = (i - 4) / 4, L = 2.7 - abs(s) * 0.5; k.s({ f: (u, t, x, out) => { const q = fx.topPos(side), e = back((t - 0.06) / 0.14), p = push(t); out.copy(q).addScaledVector(d, 0.55 + p + u * L * e).addScaledVector(n, s * (0.4 + u * 2.3)); out.y += 0.45 + sin(u * PI * 0.85) * -0.35 + u * u * 1.25; }, w: 0.4, wf: (u) => (1 - u) ** 0.6 * min(1, 0.45 + u * 3), st: 1, fr: 0, c: '#e09a3a', c1: '#fffdf0', life: 0.85, h: 1.7, in: 0.02 }); }
    k.after(0.34, () => { h.hit(foe, '#fff0c0', 3.8, { sh: 0.2 }); fx.sparks({ p: fx.topPos(foe), dir: d, cone: 40, n: 24, speed: [8, 20], colors: GOLD, size: 0.06 }); k.f('crack', { p: fx.topPos(foe), s: 4.8, c: '#ffe0a0', h: 1.6, life: 0.45 }); });
  },
  // Cung Thạch Sanh: chằn tinh xanh vảy ngóc dậy sau lưng đối thủ, một mũi tên vàng xuyên thẳng qua đầu
  'kb-chan-tinh'(fx, c) {
    const h = H(fx, c), { k, side, foe, fig, pic, to, pt, sx, dx, dy, r } = h, T = 0.46, up = (t) => back(t / 0.26), hx = sx * 0.5, hy = 2.2;
    const body = (u, t, out, z) => { const e = up(t), v = u * PI * 2.3; pt(out, foe, (sx * 1.5 * cos(v) * (1 - u * 0.55) + hx * u) , (-0.8 + u * (hy + 0.8)) * e + sin(t * 9 + u * 5) * 0.08, z + sin(v) * 1.2); };
    k.s({ f: (u, t, x, out) => body(u, t, out, 0), w: 1.05, wf: (u) => 0.45 + 0.55 * sin(PI * cl(u * 0.85 + 0.1)), st: 1, fr: 85, c: '#0f7a3a', c1: '#8aff4a', life: T + 0.1, h: 1.9, in: 0.02, out: 0.88 });
    pic('demon', foe, 0, 0, 2.1, { life: T + 0.08, c: '#a8ff5a', h: 1.9, b: 1.6, out: 0.9, u: (q, t) => { const e = up(t); to(q, hx, hy * e + 0.2 + sin(t * 9 + 5) * 0.08); q.rr = sin(t * 8) * 0.12; } });
    const A = V(), bx = V(); let w0 = 0; const lock = () => { pt(A, side, 0, 1); pt(bx, foe, hx, hy + 0.2).sub(A); w0 = atan2(bx.dot(h.Y), bx.dot(h.X)); };
    fig(side, Array.from({ length: 13 }, (_, i) => { const v = i / 6 - 1; return [1 - v * v * 1, v * 1.9]; }), 0.32, '#ffb01e', { c1: '#ffe98a', wf: (u) => 0.4 + 0.8 * taper(u), life: 0.8, h: 2.3, z: 1.6, mv: (t, x, s) => { lock(); s.r = w0; s.y = 1; s.s = back(t / 0.12); } });
    k.s({ f: (u, t, x, out) => { const v = u * 2 - 1, X0 = -(1 - abs(v)) * (t < T - 0.08 ? 1.1 * E.io(cl(t / 0.3)) : 0), Y0 = v * 1.9; pt(out, side, X0 * cos(w0) - Y0 * sin(w0), 1 + X0 * sin(w0) + Y0 * cos(w0), 1.6); }, w: 0.09, wf: one, c: '#ffffff', life: 0.8, h: 2.4, in: 0.1 });
    k.s({ f: (u, t, x, out) => { pt(out, side, 0, 1, 1.7); const e = t < T - 0.08 ? -0.12 * E.io(cl(t / 0.3)) : ((t - T + 0.08) / 0.08), L = bx.length(); out.addScaledVector(bx, max(-0.2, e) + (u - 0.35) * 2.3 / L); }, w: 0.62, wf: (u) => (u > 0.78 ? (1 - u) * 4.5 : u < 0.14 ? 0.7 : 0.24), st: 1, fr: 0, c: '#ffb01e', c1: '#fffbe0', life: T + 0.2, h: 2.6, in: 0.1, out: 0.95 });
    k.after(T, () => { const p = pt(V(), foe, hx, hy); k.q('burst', { p, s: 4, life: 0.13, in: 0, c: '#fff6c0', h: 2.4, add: 0.4, b: 2 }); h.hit(foe, '#ffe04a', 1.6); fx.chips({ p, n: 16, kind: 'shell', color: ['#1f9a4a', '#8aff4a', '#0f5a2a'], speed: [5, 11], size: 0.24, life: 0.9 }); h.spark(p, 22, TOXIC, { speed: [8, 18] }); k.f('splat', { p: fx.topPos(foe), s: 4.4, c: '#4ac81e', h: 1.6, life: 0.5, s0: 0.3 }); });
  },
  // Xe Lu: quả lu thép sọc vàng đen lăn cán qua đối thủ, để lại mặt đường nhựa vạch kẻ, bụi và gạch
  'kb-cong-truong'(fx, c) {
    const h = H(fx, c), { k, foe, a, d, n, r } = h, x0 = -1.2, HT = 0.33; let D = h.live(a), L = D + 3.2; const track = (t) => { if (t < HT) { D = h.live(a); L = D + 3.2; } }, run = (t) => (t < HT ? (D - x0) * (t / HT) ** 1.4 : D - x0 + 2 * out3((t - HT) / 0.28)), gy = (o, y) => { o.y = floorY(o.x, o.z) + y; };
    k.s({ f: (u, t, x, out) => { track(t); out.copy(a).addScaledVector(d, x0 + u * run(t)); gy(out, 0.08); }, w: 2.7, wf: one, st: 1, fr: 0, c: '#30343e', c1: '#4a505c', life: 0.98, h: 1.3, a: 0.92, in: 0.02 }); for (let i = 0; i < 6; i++) k.s({ f: (u, t, x, out) => { out.copy(a).addScaledVector(d, min(x0 + run(t), x0 + (i + 0.25 + u * 0.5) * L / 6)); gy(out, 0.16); }, w: 0.26, wf: one, st: 1, fr: 0, c: '#ffe04a', life: 0.98, h: 2.2, in: 0.02 });
    const cy = (z, w, col, o) => k.s({ f: (u, t, x, out) => { out.copy(a).addScaledVector(d, x0 + run(t) + 0.1).addScaledVector(n, (u * 2 - 1) * z); gy(out, 1.05); }, w, wf: one, st: 1, fr: 0, c: col, life: 0.8, in: 0.03, out: 0.85, ...o });
    cy(1.7, 2.1, '#ffb81e', { c1: '#ffd84a', h: 1.7 }); for (let i = 0; i < 4; i++) { const w = i / 4 * TAU; k.s({ f: (u, t, x, out) => { const q = w + run(t) / 1.05, f = sin(q); out.copy(a).addScaledVector(d, x0 + run(t) + 0.1 + cos(q) * 0.5).addScaledVector(n, (u * 2 - 1) * 1.7); gy(out, 1.05 + f * 1.05); if (f < -0.1) out.y = -40; }, w: 0.34, wf: one, st: 1, fr: 0, c: '#1c1e26', life: 0.8, h: 1.2, in: 0.03, out: 0.85 }); }
    for (const s of [-1, 1]) k.q('nut', { p: a, s: 1.9, m: 1, n: n.clone(), life: 0.8, h: 1.6, b: 0.5, out: 0.85, u: (q, t) => { q.P.copy(a).addScaledVector(d, x0 + run(t) + 0.1).addScaledVector(n, s * 1.72); gy(q.P, 1.05); q.X.copy(d); q.Y.set(0, 1, 0); q.rr = -run(t); } });
    for (let i = 0; i < 6; i++) k.after(0.1 + i * 0.07, () => { const p = V().copy(a).addScaledVector(d, x0 + run(0.1 + i * 0.07)); fx.sprite('puff', p, { vel: V(r(-2, 2), 1.6, r(-2, 2)), size: 0.8, life: 0.5, color: '#c8b498', alpha: 0.4, grow: 1.4 }); fx.shake(0.06, 0.1); });
    k.after(0.33, () => { h.hit(foe, '#ffd86a', 3, { sh: 0.18 }); fx.chips({ p: fx.topPos(foe), n: 14, kind: 'plate', color: ['#c84a2a', '#e07a4a', '#5a606c'], dir: UP, cone: 60, speed: [5, 10], size: 0.24, life: 0.9 }); });
  },
  // Rối nước: thuỷ đình hai tầng mái cong, ba con rối giật dây nhún trên sóng, cá chép quẫy vòng cung
  'kb-thuy-dinh'(fx, c) {
    const h = H(fx, c), { k, side, a, fig, pic, to, sx } = h, up = (t, x, s) => { s.y = -2 * (1 - out3(t / 0.2)); }, roof = (y, w, q) => Array.from({ length: 13 }, (_, i) => { const v = i / 6 - 1; return [v * w, y + abs(v) ** 3 * q]; });
    for (const s of [-1, 1]) fig(side, [[s * 1.55, 0], [s * 1.55, 2.2]], 0.24, '#c81e14', { life: 0.95, h: 1.6, z: 0.6, mv: up }); fig(side, roof(2.25, 2.5, 0.75), 0.62, '#e0341a', { c1: '#e0341a', wf: (u) => 0.18 + 0.95 * taper(u), life: 0.95, h: 1.8, z: 0.8, mv: up }); fig(side, [[-0.85, 2.85], [0.85, 2.85]], 0.62, '#ffd86a', { life: 0.95, h: 1.7, z: 0.6, mv: up }); fig(side, roof(3.35, 1.65, 0.65), 0.55, '#ff5a24', { c1: '#ff5a24', wf: (u) => 0.18 + 0.95 * taper(u), life: 0.95, h: 1.8, z: 0.9, mv: up }); fig(side, roof(2.08, 2.5, 0.75), 0.09, '#ffe98a', { life: 0.95, h: 2.4, z: 1, mv: up });
    for (let i = 0; i < 3; i++) { const x = (i - 1) * 1.3, y = (t) => 0.15 + abs(sin(t * 10 + i * 1.1)) * 0.65; k.s({ f: (u, t, q, out) => h.pt(out, side, x + sin(t * 7 + i) * 0.1 * u, mix(4.6, y(t) + 0.5, u), 1.5), w: 0.06, wf: one, c: '#ffffff', life: 0.92, h: 2.2 }); pic('doll', side, x, 0, 1.45, { d: 0.05, life: 0.9, c: ['#ffffff', '#9af0a0', '#ffe08a'][i], h: 1.7, b: 1.2, u: (q, t) => { to(q, 0, y(t + 0.05)); q.rr = sin(t * 10 + i * 1.1) * 0.25; } }); }
    for (let i = 0; i < 3; i++) k.f(i ? 'ringT' : 'soft', { p: a, fol: side, s: 7.4, r: i ? [0.2, 1] : undefined, d: i * 0.16, life: i ? 0.6 : 0.95, c: i ? '#8ff0ff' : '#1a9ad0', h: 2 }); for (const s of [-1, 1]) { pic('fish', side, 0, 0, 1.4, { d: 0.2 + (s > 0 ? 0.12 : 0), life: 0.55, c: '#ffffff', h: 1.9, b: 1.8, u: (q, t, x) => { const w = x * PI; to(q, s * (3.3 - x * 1.5), sin(w) * 2.4 - 0.7); q.kx = s; q.rr = s * (0.9 * -cos(w)); } }); k.after(0.2, () => fx.chips({ p: h.pt(V(), side, s * 3, -0.5, 0), n: 6, kind: 'droplet', color: ['#bff0ff', '#4ab0ff'], dir: UP, cone: 40, speed: [4, 8], size: 0.17, life: 0.7 })); }
    fx.wave(a, { k: 1.2, r: 7 });
  },
};

/** [tên trong audio/manifest.json, âm lượng, tốc độ] */
const sfx = {
  'kb-hoa-diem-son': ['el_fire', 0.95, 0.75], 'kb-tu-truong': ['el_thunder', 0.8, 0.8], 'kb-dap-muoi': ['landing', 0.9, 0.85], 'kb-hoi-lang': ['el_earth', 0.85, 1.35], 'kb-thanh-dong': ['shield_up', 0.95, 0.7], 'kb-ma-ca-rong': ['el_shadow', 0.9, 1.25],
  'kb-song-chuy': ['clash_heavy', 0.95, 0.8], 'kb-giao-thua': ['burst', 0.9, 1.3], 'kb-may-xe': ['grind', 0.95, 1.35], 'kb-bay-song': ['landing', 0.85, 1.35], 'kb-cho-vay': ['ui_buy', 1, 0.75], 'kb-lien-hoan': ['el_wind', 0.95, 1.6],
  'kb-tran-dien': ['el_thunder', 0.9, 1.35], 'kb-ao-anh': ['heal', 0.8, 1.6], 'kb-bep-nha': ['heal', 0.8, 0.85], 'kb-phuong-hoang': ['beast_bird', 0.85, 1], 'kb-ca-day-pho': ['burst', 0.95, 0.8], 'kb-ngu-doc': ['el_shadow', 0.9, 0.7],
  'kb-vo-to': ['rim_scrape', 0.7, 1.75], 'kb-ret-dam': ['metal_ring', 0.8, 1.6], 'kb-dap-bang': ['clash_crit', 0.9, 1.3], 'kb-cup-dien': ['el_thunder', 0.9, 0.6], 'kb-bong-ban': ['ui_snap', 1, 1.45], 'kb-gio-lua': ['el_wind', 0.95, 0.8],
  'kb-duoc-mua': ['rail_dash', 0.75, 1.45], 'kb-co-loa': ['launch_rip', 0.8, 1.35], 'kb-thay-bua': ['el_shadow', 0.8, 1.7], 'kb-thot-tre': ['clash_light', 0.95, 0.75], 'kb-hoan-kiem': ['beast_tortoise', 0.8, 1.15], 'kb-phat-tai': ['ui_buy', 1, 1.3],
  'kb-dai-nhac-hoi': ['metal_ring', 0.95, 0.6], 'kb-cho-dem': ['crowd_cheer', 0.55, 1.2], 'kb-sinh-le': ['beast_dragon', 0.7, 0.7], 'kb-chan-tinh': ['beast_tiger', 0.8, 0.8], 'kb-cong-truong': ['grind', 0.95, 0.6], 'kb-thuy-dinh': ['go_hit', 0.7, 1.4],
};
export default { sig, sfx };
