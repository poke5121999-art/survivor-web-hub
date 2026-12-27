// Quay dị dựng lại cho hợp vật lý, chương 1: đồ vật được BẮT LÊN một con quay thật. Luật dáng: D:/con-quay-ref/r6/VAT-LY.md, đo bằng tools/physcheck.mjs.
// Mỗi con cùng một lối ráp, từ dưới lên: mũi thép, êcu, đáy, VÀNH THÉP nặng rộng nhất, vòng bi, thân, êcu trên đỉnh. Tất cả xâu trên một trục.
// Thân có mặt thì nằm trong D.still(b): ngồi trên vòng bi nên không quay theo vành, luôn nhìn về đối thủ (xem update trong rivals3d.js).
// Vành thép nằm cao vừa phải (mép dưới y >= 0,51 x bán kính - 0,74) để nghiêng 27 độ mới quệt sàn.
import { THREE, Builder, plate, polar } from './kit.js';
import { starGeo } from './parts-b.js';
import { on, cyl, lathe, torus, tube, surf, nrm, skin, onSkin, patch, ell, eye, tusk, steam, mix, TAU, H, STEEL, BRASS, DARK, SOOT } from './tin.js';

const { sin, cos, abs, max, min, PI, sqrt } = Math, P = (r, a, y) => [r * cos(a), y, r * sin(a)], IRON = '#6d737d';
const hex = (r, n = 6) => Array.from({ length: n }, (_, i) => polar(r, (i + 0.5) / n * TAU));
const M4 = (k, x = 0, y = 0, z = 0) => new THREE.Matrix4().makeScale(k, k, k).setPosition(x, y, z);

// ───── đồ sắt có tên
/** Vành: tiết diện chữ nhật bo góc, từ bán kính trong r0 tới ngoài r1. */
const tyre = (T, kind, r0, r1, y0, y1, c, o = {}) => { const e = min(0.045, (y1 - y0) * 0.3); return T.add(kind, lathe([[r0, y0], [r1 - e, y0], [r1 - e * 0.3, y0 + e * 0.3], [r1, y0 + e], [r1, y1 - e], [r1 - e * 0.3, y1 - e * 0.3], [r1 - e, y1], [r0, y1], [r0, y0]], T.n(o.n || 60)), c, { to: o.to }); };
/** Vành tiện sạch: thân tối, hai cạnh vát sáng ở mép ngoài. */
const hoop = (T, r0, r1, y0, y1, c = '#8d95a0', lip = '#eef2f6', n = 60) => { const e = min(0.05, (y1 - y0) * 0.24); T.add('mill', lathe([[r0, y0], [r1 - e, y0]], T.n(n)), c); T.add('mill', lathe([[r1 - e, y0], [r1, y0 + e]], T.n(n)), lip); T.add('mill', lathe([[r1, y0 + e], [r1, y1 - e]], T.n(n)), c); T.add('mill', lathe([[r1, y1 - e], [r1 - e, y1]], T.n(n)), lip); T.add('mill', lathe([[r1 - e, y1], [r0, y1], [r0, y0]], T.n(n)), c); };
/** Vành cắt theo đường bao f(a) (răng, thùy, tay nắm), có lỗ tròn. */
const cut = (T, f, r0, y, h, c, { n = 120, holes = [], kind = 'mill', bevel = 0.022 } = {}) => { const m = T.L ? Math.ceil(n / 2) : n, ring = (g) => Array.from({ length: m }, (_, i) => polar(g(i / m * TAU), i / m * TAU)); T.add(kind, plate(ring(f), { y, h, bevel, seg: 1, crease: 34, holes: [Array.from({ length: 28 }, (_, i) => polar(r0, -i / 28 * TAU)), ...(T.L ? [] : holes.map(([r, a, q]) => Array.from({ length: 12 }, (_, i) => { const [x, z] = polar(r, a), t = -i / 12 * TAU; return [x + q * cos(t), z + q * sin(t)]; })))] }), c); };
const nut = (T, y, r, h, c = STEEL, kind = 'steel') => T.add(kind, plate(hex(r), { y, h, bevel: h * 0.2, seg: 1, crease: 30 }), c);
const washer = (T, y, r, c = '#c9d0d8', kind = 'chrome', h = 0.03) => T.add(kind, lathe([[0.04, y], [r, y], [r, y + h], [0.04, y + h]], T.n(28)), c);
/** Đầu trục trên đỉnh: long đen, êcu, ren, đầu trục bo. */
const top = (T, y, k = 1, c = STEEL) => { washer(T, y, 0.17 * k); nut(T, y + 0.03 * k, 0.125 * k, 0.1 * k, c); T.add('steel', cyl(0.062 * k, 0.062 * k, 0.1 * k, T.n(14)), '#a7adb6', { at: [0, y + 0.17 * k, 0] }); if (!T.L) for (let i = 0; i < 2; i++) T.add('steel', torus(0.063 * k, 0.009 * k, 5, 14), IRON, { at: [0, y + (0.15 + i * 0.035) * k, 0] }); T.add('steel', lathe([[0.062 * k, y + 0.215 * k], [0.045 * k, y + 0.235 * k], [0.0001, y + 0.24 * k]], T.n(14)), '#cfd6de'); };
/** Êcu tai hồng bằng đồng: vặn đỉnh trục như khoá dây cót. */
const wing = (T, y, k = 1) => { washer(T, y, 0.17 * k, STEEL, 'steel'); T.add('brass', lathe([[0.12 * k, y + 0.03 * k], [0.12 * k, y + 0.07 * k], [0.08 * k, y + 0.15 * k], [0.05 * k, y + 0.17 * k], [0.05 * k, y + 0.2 * k], [0.0001, y + 0.21 * k]], T.n(20)), BRASS); for (const e of [-1, 1]) T.add('brass', torus(0.085 * k, 0.032 * k, T.n(7), T.n(20)), BRASS, { rot: [H, 0, 0], at: [e * 0.165 * k, y + 0.16 * k, 0] }); };
/** Vòng bi: vỏ ngoài, vỏ trong, bi mạ crôm lộ ra ở mặt trên. */
const bearing = (T, y, r0, r1, h, n = 10) => { const w = (r1 - r0) * 0.24, m = (r0 + r1) / 2; tyre(T, 'chrome', r1 - w, r1, y, y + h, '#cfd6de', { n: 40 }); tyre(T, 'steel', r0, r0 + w, y, y + h, '#a7adb6', { n: 32 }); T.add('cast', lathe([[r0 + w, y + h * 0.35], [r1 - w, y + h * 0.35]].reverse(), T.n(24)), SOOT); const b = min((r1 - r0) / 2 - w, h) * 0.95; for (let i = 0; i < n; i++) ell(T, 'chrome', P(m, i / n * TAU, y + h * 0.6), [b, b, b], '#e6ebf0', { w: 10, h: 7 }); };
/** Mũi quay: chốt thép nhọn, êcu hãm, ống đệm lên tới y0. Chạm sàn đúng -0,74. */
const spindle = (D, y0, r = 0.2, fn) => D.chunk('tip', 0, [0, -0.45, 0], (b) => { const T = on(b); T.add('steel', lathe([[0.0001, -0.74], [0.03, -0.735], [0.085, -0.665], [0.1, -0.64], [0.1, -0.6]], T.n(24)), '#cfd6de'); nut(T, -0.63, r * 0.9, 0.085); T.add('steel', lathe([[r * 0.95, -0.545], [r, -0.53], [r, y0 - 0.01], [r * 0.9, y0 + 0.02]], T.n(26)), '#a7adb6'); T.add('brass', torus(r * 0.98, 0.018, T.n(6), T.n(28)), BRASS, { at: [0, y0 - 0.02, 0] }); fn?.(T, b); });
/** Đáy: chảo thuôn từ ống đệm lên vành. */
const pan = (T, kind, r1, y1, c, to, o = {}) => T.add(kind, lathe([[0.16, -0.53], [0.3, -0.525], [0.46, -0.49], [r1 * 0.72, mix(-0.49, y1, 0.42)], [r1 * 0.93, mix(-0.49, y1, 0.82)], [r1, y1]], T.n(o.n || 52)), c, { to });

// ───── lấy lại hình cũ
/** Các khối của bản cũ, mỗi khối là hàm fn(b). */
const tap = (fn, D) => { const l = [], D2 = { blur: 0, keep: 0, anim: D.anim, glow: D.glow, chunk: (...a) => l.push(a) }; fn(D2); return l.map(([slot, ang, out, f]) => Object.assign((b) => (D2.scope ? D2.scope(() => f(b)) : f(b)), { slot, ang, out })); };
/** Dựng khối cũ vào một xưởng tạm rồi đặt lại chỗ, cỡ. */
const redo = (fn, m) => { const t = new Builder(0); fn(t); return move(t, m); };
const move = (t, m) => { for (const l of Object.values(t.bins)) for (const g of l) g.applyMatrix4(m); const k = new THREE.Vector3().setFromMatrixScale(m).x; for (const s of t.subs) { s.group.position.applyMatrix4(m); s.group.scale.setScalar(k); } return t; };
/** Bớt chói: màu gốc pha cho đèn yếu, dưới đèn sân thì vàng và trắng loá mất dáng. */
const dim = (t, k) => { for (const l of Object.values(t.bins)) for (const g of l) { const a = g.attributes.color?.array; if (a) for (let i = 0; i < a.length; i++) a[i] *= k; } t.subs.forEach((s) => dim(s, k)); return t; };
const pour = (b, t, subs = true) => { for (const [k, l] of Object.entries(t.bins)) (b.bins[k] ||= []).push(...l); if (subs) b.subs.push(...t.subs); return b; };
/** Đổi khối sơn kiểu cũ (gloss, matte, metal, glow) sang tôn sơn để cả thân tốn một lượt vẽ. */
const WT = { gloss: [0, 0.2, 0.3, 0], matte: [0, 0.5, 0.35, 0], metal: [1, 0.3, 0.4, 0], glow: [0, 0.3, 0, 0.3] };
const tin = (t, own = {}) => { const T = on(t); if (T.L) return t; for (const [k, w] of Object.entries({ ...WT, ...own })) if (t.bins[k]) { for (const g of t.bins[k]) { T.w(g, w); (t.bins.tin ||= []).push(g); } delete t.bins[k]; } t.subs.forEach((q) => tin(q, own)); return t; };

export { P, M4, IRON, tyre, hoop, cut, nut, washer, top, wing, bearing, spindle, pan, tap, redo, dim, pour, tin };
export const IRON9 = (R) => Object.fromEntries(Object.entries(R).map(([k, f]) => [k, (D) => { D.iron = 1; f(D); }])); // iron: vệt nhoè giữ màu thép thật (battle.js _disc)
export default (OLD) => IRON9({
  // ═════ Nắp Keng: nắp chai đóng đinh xuyên tâm, dưới là ba long đen thép và một nắp nữa úp ngược. Hai vấu than đối nhau là món nó đeo.
  'nap-keng'(D) {
    D.blur = 0.9; D.keep = 0.5; const R0 = '#8a0a10', R1 = '#e2242a';
    const f = (a, v) => { if (v < 0.5) { const t = v / 0.5; return P(0.8 * t, a, 0.14 - 0.02 * t * t); } if (v < 0.68) { const t = (v - 0.5) / 0.18 * H; return P(0.8 + 0.08 * sin(t), a, 0.12 - 0.08 * (1 - cos(t))); } const s = (v - 0.68) / 0.32, k = 0.5 + 0.5 * cos(a * 21); return P(0.88 + (0.06 + 0.1 * k) * s ** 1.2, a, 0.04 - 0.22 * s - 0.02 * k * s); };
    for (let i = 0; i < 4; i++) { const a0 = PI / 4 + i * H, a1 = a0 + H; D.chunk('ring', a0 + H / 2, [0.42, 0.12, 0], (b) => {
      const T = on(b), nu = T.L ? 21 : 63; T.add('enamel', surf(f, a0, a1, nu, 0.001, 0.93, T.n(20)), R0, { to: R1, axis: 'y' }); T.add('steel', surf(f, a0, a1, nu, 0.93, 1, 2), '#c4cad2'); T.add('steel', surf((a, v) => { const p = f(a, v); return [p[0] * 0.965, p[1] - 0.025, p[2] * 0.965]; }, a0, a1, T.L ? 12 : 42, 0.3, 1, T.n(9), true), '#9aa1ab');
      T.bead(Array.from({ length: nu + 1 }, (_, k) => f(mix(a0, a1, k / nu), 1)), 0.02, '#d5dbe2', 'chrome', nu * 1);
      if (i === 3) { const Q = (u, v, h) => { const x = 0.56 + v, r = min(0.86, Math.hypot(x, u)); return [x, 0.125 + h - (r > 0.8 ? (r - 0.8) ** 2 * 9 : 0), -u]; }; // mặt in trên nắp: mắt lác, răng cửa
        for (const s of [-1, 1]) eye(T, Q(s * 0.24, 0.02, 0.04), [0.75, 0.75, -s * 0.18], 0.135, { iris: '#0c0808', pup: 0.42, look: [-s * 0.3, s * 0.12], lid: s > 0 ? 0.52 : 0.34, tilt: -s * 0.35, lidC: R1 });
        T.bead([[-0.2, 0.18], [-0.1, 0.235], [0, 0.25], [0.1, 0.235], [0.2, 0.18]].map(([u, v]) => Q(u, v, 0.012)), 0.022, SOOT, 'cast', 20); for (const u of [-0.045, 0.045]) T.add('clean', plate([[-0.035, -0.03], [0.035, -0.03], [0.03, 0.04], [-0.03, 0.04]], { y: 0, h: 0.03, bevel: 0.008, seg: 1 }), '#f4ecd8', { at: Q(u, 0.265, 0.006), rot: [0, 0, 0] }); }
    }); }
    D.chunk('core', 0, [0, 0.6, 0], (b) => { const T = on(b); T.add('clean', starGeo(5, 0.6, 0.26, 0.02), '#f6e7c0', { at: [0, 0.135, 0], spin: PI }); T.add('steel', cyl(0.075, 0.075, 0.2, T.n(16)), '#a7adb6', { at: [0, 0.2, 0] }); washer(T, 0.15, 0.21); nut(T, 0.18, 0.17, 0.12); top(T, 0.3, 0.95); });
    D.chunk('disk', 0, [0, -0.2, 0], (b) => { const T = on(b); for (const [r, y, h, c] of [[0.78, -0.19, 0.09, '#8b929c'], [0.7, -0.285, 0.085, '#a9b0b9'], [0.6, -0.375, 0.08, '#8b929c']]) tyre(T, 'steel', 0.1, r, y, y + h, c, { n: 52 });
      for (const s of [0, PI]) { T.add('steel', plate([polar(0.7, s - 0.2), polar(1.02, s - 0.16), polar(1.02, s + 0.16), polar(0.7, s + 0.2)], { y: -0.17, h: 0.05, bevel: 0.012, seg: 1 }), IRON); T.add('lamp', tusk([P(0.98, s - 0.12, -0.12), P(1.07, s + 0.06, -0.1), P(1.08, s + 0.26, -0.04), P(1.02, s + 0.4, 0.05)], (t) => 0.07 * (1 - t) ** 0.7 + 0.003, (t) => 0.06 * (1 - t) ** 0.7 + 0.003, T.n(12), T.n(10)), '#ff4a08', { wear: 0, glow: 0.1 }); }
      T.add('enamel', surf((a, v) => { const k = 0.5 + 0.5 * cos(a * 15); return P(0.42 - 0.02 * v + 0.035 * k * (1 - v), a, -0.38 - 0.13 * v); }, 0, TAU, T.n(90), 0, 1, 3, false), '#0f4a92', { to: '#2c86d8' }); T.add('enamel', lathe([[0.1, -0.52], [0.34, -0.52], [0.4, -0.5]], T.n(30)), '#0f4a92'); });
    spindle(D, -0.5, 0.17);
  },

  // ═════ Bánh Bao: bánh tráng men ngồi trên vòng bi trong vành xửng thép, êcu đồng trên chóp cũng là van xì hơi
  'banh-bao'(D) {
    const O = tap(OLD['banh-bao'], D), m = M4(0.9, 0, 0.36);
    for (let i = 0; i < 4; i += 2) D.chunk('ring', PI / 4 + (i + 1) * H, [0.4, 0.2, 0], (b) => { const s = D.still(b); pour(s, dim(redo(O[i], m), 0.72)); pour(s, dim(redo(O[i + 1], m), 0.72)); });
    D.chunk('core', 0, [0, 0.55, 0], (b) => { const T = on(b); ell(T, 'cast', [0, 0.42, 0], [0.42, 0.34, 0.42], '#4a2414', { to: '#8a4a28', w: 22, h: 14 }); T.add('steel', cyl(0.07, 0.07, 1.3, T.n(16)), '#a7adb6', { at: [0, 0.35, 0] }); T.add('brass', lathe([[0.2, 0.95], [0.2, 0.985], [0.14, 1.02], [0.05, 1.03]], T.n(28)), BRASS); top(T, 1.02, 0.7, BRASS); steam(D, b, [0, 1.16, 0], 14, 0.05); });
    D.chunk('disk', 0, [0, -0.2, 0], (b) => { const T = on(b); // vành nồi hấp nhôm: mép cuộn tròn, hai quai đối nhau
      hoop(T, 0.72, 0.97, -0.215, -0.03, '#b4bcc6', '#f4f7fa'); T.add('mill', torus(0.955, 0.052, T.n(9), T.n(64)), '#dfe5eb', { at: [0, 0.0, 0] }); T.add('mill', lathe([[0.92, 0.0], [0.7, 0.03]], T.n(48)), '#c9d0d8');
      for (const s of [0, PI]) { T.add('cast', tube([P(0.94, s - 0.3, -0.05), P(1.09, s - 0.24, -0.045), P(1.13, s, -0.04), P(1.09, s + 0.24, -0.045), P(0.94, s + 0.3, -0.05)], 0.045, T.n(20), T.n(9)), '#1c1a18'); for (const e of [-0.3, 0.3]) ell(T, 'mill', P(0.98, s + e, -0.05), [0.06, 0.06, 0.06], '#eef2f6', { w: 14, h: 9 }); } pan(T, 'brass', 0.86, -0.2, '#5e3a10', '#b8863a');
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; T.add('lamp', cyl(0.036, 0.036, 0.02, 12), '#ff6a12', { at: P(0.69, a + 0.26, -0.318), rot: [0, 0, 0], wear: 0, glow: 0.3 }); }
      bearing(T, 0.0, 0.4, 0.66, 0.1, 12); });
    spindle(D, -0.5, 0.2);
  },

  // ═════ Vịt Vàng: ngồi phao bơi, phao ép trong vành thép; trục xuyên qua đầu, êcu tai hồng thay mũ
  'vit-vang'(D) {
    D.blur = 1; D.keep = 0.46; const O = tap(OLD['vit-vang'], D), Y = '#a96e00', Y2 = '#d29f10', f = (a, v) => { const t = v * PI, r = sin(t), x = cos(a) * r * 0.68 - 0.03, tail = max(0, -x - 0.26); return [x, 0.4 + 0.35 * cos(t) + 1.15 * tail * tail * (cos(t) > -0.4 ? 1.7 : 0.6), sin(a) * r * 0.54 * (1 - tail * 0.7)]; };
    for (const s of [1, -1]) D.chunk('ring', s * H, [0.4, 0.15, 0], (b) => { const q = D.still(b), T = on(q), a0 = s > 0 ? 0 : PI; T.add('paint', surf(f, a0, a0 + PI, T.n(44), 0.002, 0.998, T.n(26)), Y, { to: Y2 }); if (s > 0) for (const a of [0, PI]) T.bead(Array.from({ length: 14 }, (_, i) => f(a, mix(0.06, 0.94, i / 13))), 0.015, Y2, 'paint', 24); if (!T.L) for (let i = 0; i < 7; i++) { const v = mix(0.2, 0.7, i / 6), a = PI - s * 0.22; T.riv(f(a, v), nrm(f, a, v), 0.02); }
      const t = dim(redo(O[s > 0 ? 0 : 1], M4(0.82, -0.03, 0.36, s * 0.05)), 0.62); q.subs.push(...t.subs); });
    D.chunk('core', 0, [0.05, 0.6, 0], (b) => { const s = D.still(b); pour(s, dim(redo(O[2], M4(0.9, -0.27, 0.36)), 0.62)); wing(on(b), 1.17, 0.95); on(b).add('steel', cyl(0.06, 0.06, 0.5, 12), '#a7adb6', { at: [0, 0.98, 0] }); });
    D.chunk('disk', 0, [0, -0.2, 0], (b) => { const T = on(b); // tay van đồng thau: vành tám múi cho tay nắm
      cut(T, (a) => 1.0 + 0.055 * cos(a * 8), 0.8, -0.2, 0.17, '#b27a1c', { n: 128, bevel: 0.045 }); for (let i = 0; i < 8; i++) T.riv(P(0.93, i / 8 * TAU, -0.035), [0, 1, 0], 0.036, '#fbe7a8', 'mill');
      for (let i = 0; i < 8; i++) T.add('enamel', surf((a, v) => { const q = v * TAU; return P(0.7 + 0.165 * cos(q), a, 0.06 + 0.15 * sin(q)); }, i / 8 * TAU, (i + 1) / 8 * TAU, T.n(8), 0, 1, T.n(14), true), i % 2 ? '#f2eee4' : '#d02018'); for (let i = 0; i < 8; i++) T.add('steel', torus(0.17, 0.018, 6, T.n(20)), STEEL, { rot: [H, 0, 0], at: [0.7, 0.06, 0], spin: i / 8 * TAU });
      pan(T, 'paint', 0.88, -0.2, '#0a4a8c', '#3aa0dc'); });
    spindle(D, -0.5, 0.2);
  },

  // ═════ Gà Chọi: đứng trên đế đồng, trục xuyên lưng bắt êcu như yên ngựa; vành là đĩa xích xe đạp
  'ga-choi'(D) {
    D.blur = 0.8; D.keep = 0.8; const O = tap(OLD['ga-choi'], D), m = M4(0.84, 0.06, 0.34);
    D.chunk('core', 0, [0, 0.4, 0], (b) => { const s = D.still(b), t = redo(O[0], m); pour(s, t, false); const T = on(b); T.add('steel', cyl(0.07, 0.07, 1.2, T.n(14)), '#a7adb6', { at: [0, 0.25, 0] }); T.add('brass', lathe([[0.24, 0.735], [0.24, 0.765], [0.16, 0.8], [0.05, 0.8]], T.n(28)), BRASS); top(T, 0.79, 1.15); });
    D.chunk('ring', 0, [0.45, 0.35, 0], (b) => pour(D.still(b), redo(O[1], m))); for (const s of [1, -1]) D.chunk('ring', s * H, [0.42, 0.2, 0], (b) => pour(D.still(b), redo(O[s > 0 ? 2 : 3], m))); D.chunk('ring', PI, [0.45, 0.25, 0], (b) => pour(D.still(b), redo(O[4], m)));
    D.chunk('disk', 0, [0, -0.2, 0], (b) => { const T = on(b); // đĩa xích xe đạp mười sáu răng, lỗ tròn, bulông đồng
      { const N = 16; cut(T, (a) => { const q = (a / TAU * N) % 1, k = abs(q - 0.5) * 2; return 0.93 + 0.15 * min(1, max(0, (1 - k) * 1.9 - 0.25)) - 0.0; }, 0.3, -0.16, 0.1, '#767e89', { n: 96, bevel: 0.02, holes: Array.from({ length: 6 }, (_, i) => [0.7, (i + 0.5) / 6 * TAU, 0.1]) }); }
      hoop(T, 0.42, 0.88, -0.225, -0.15, '#5d646e', '#c3cad2'); T.add('mill', torus(0.885, 0.014, 6, T.n(56)), '#eef2f6', { at: [0, -0.058, 0] }); for (let i = 0; i < 8; i++) T.riv(P(0.55, i / 8 * TAU, -0.06), [0, 1, 0], 0.05, BRASS, 'brass'); pan(T, 'cast', 0.8, -0.2, '#34140c', '#7a2a14'); bearing(T, -0.03, 0.22, 0.42, 0.09, 9);
    });
    spindle(D, -0.5, 0.2);
  },

  // ═════ Nhím: nhím ngồi vòng bi, vành thép đóng mười sáu cây đinh chĩa ra
  'nhim'(D) {
    D.blur = 0.85; D.keep = 0.86; const O = tap(OLD.nhim, D), m = M4(0.74, -0.1, 0.42);
    for (let i = 0; i < 4; i++) D.chunk('ring', PI / 4 + (i + 0.5) * H, [0.42, 0.15, 0], (b) => pour(D.still(b), tin(redo(O[i], m)))); D.chunk('ring', 0, [0.5, 0.35, 0], (b) => pour(D.still(b), tin(redo(O[4], m))));
    D.chunk('disk', 0, [0, -0.2, 0], (b) => { const T = on(b); hoop(T, 0.72, 0.93, -0.215, -0.02, '#6d757f', '#e6ebf0', 44); pan(T, 'cast', 0.8, -0.2, '#3a2412', '#7a5630', { n: 32 }); washer(T, -0.09, 0.74, '#3f444c', 'mill', 0.05); tyre(T, 'chrome', 0.2, 0.44, -0.04, 0.05, '#cfd6de', { n: 22 });
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; T.add('chrome', new THREE.ConeGeometry(0.045, 0.24, 6), '#e6ebf0', { rot: [0, 0, -H], at: [1.03, -0.118, 0], spin: a }); T.add('steel', cyl(0.05, 0.05, 0.03, 6), IRON, { at: [0.82, -0.015, 0], spin: a }); } });
    D.chunk('core', 0, [0, 0.6, 0], (b) => { const T = on(b); T.add('steel', cyl(0.06, 0.06, 0.5, 10), '#a7adb6', { at: [0, 0.8, 0] }); top(T, 1.04, 0.7); });
    spindle(D, -0.5, 0.19);
  },

  // ═════ Kẹo Mút Đôi: hai cây kẹo xâu chung một que, que là trục; niền thép ôm viên lớn
  'keo-mut'(D) {
    D.blur = 0.95; D.keep = 0.3; const lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, SP = [[lin('#c8102c'), lin('#f0dcd0')], [lin('#0a49b4'), lin('#e8a810')]]; D.paint = (r, t, c) => { if (r > 0.86) return c; const q = r < 0.55 ? 1 : 0, k = 0.5 + 0.5 * Math.tanh(1.6 * sin(t * (q ? 5 : 6) + (q ? -21 : 17) * r)); return [0, 1, 2].map((i) => mix(SP[q][0][i], SP[q][1][i], 0.12 + 0.76 * k)); }; /* quay tít vẫn thấy vân xoắn */ const A = [['#b00420', '#f6e6dc'], ['#0a49b4', '#f4b010']];
    const disc = (b, R, y, h, cols, a0, a1, n, tw) => { const T = on(b), f = (u, v) => { const k = v < 0.72 ? v / 0.72 * 0.86 : 0.86 + 0.14 * sin((v - 0.72) / 0.28 * H), q = v < 0.72 ? 0 : (v - 0.72) / 0.28 * H, r = R * k; return P(r, u + tw * k, y + h * (v < 0.72 ? 1 + 0.12 * (1 - (v / 0.72) ** 2) : cos(q))); }, w = TAU / n; for (let j = Math.round(a0 / w); j < Math.round(a1 / w); j++) T.add('clean', surf(f, j * w, (j + 1) * w, T.L ? 1 : 3, 0.001, 0.999, T.L ? 7 : 16), cols[j % 2]); T.add('clean', surf((u, v) => P(R * (1 - 0.5 * v), u, y - h * 0.12 * v), a0, a1, T.n(24), 0, 1, 1), cols[0]); };
    for (let q = 0; q < 2; q++) D.chunk('ring', (q + 0.5) * PI, [0.45, 0.05, 0], (b) => disc(b, 0.9, 0.0, 0.13, A[0], q * PI, (q + 1) * PI, 12, 2.6));
    for (let q = 0; q < 2; q++) D.chunk('ring', q * PI, [0.3, 0.45, 0], (b) => disc(b, 0.56, 0.42, 0.13, A[1], (q - 0.5) * PI + H, (q + 0.5) * PI + H, 10, -2.4));
    D.chunk('core', 0, [0, 0.6, 0], (b) => { const T = on(b); T.add('cloth', cyl(0.085, 0.085, 0.95, T.n(16)), '#f3e8d2', { at: [0, 0.3, 0] }); for (let i = 0; i < 3; i++) T.add('clean', torus(0.087, 0.014, 5, T.n(16)), '#e0202c', { at: [0, 0.2 + i * 0.07, 0] }); washer(T, 0.145, 0.19); washer(T, 0.375, 0.17); // nơ giấy gói xoè trên đỉnh
      T.add('clean', surf((a, v) => P(0.06 + (0.17 + 0.05 * cos(a * 9)) * v, a, 0.56 + 0.17 * v + 0.03 * cos(a * 9) * v), 0, TAU, T.n(54), 0, 1, 3, true), '#8a0a3c'); T.add('clean', surf((a, v) => P(0.06 + (0.17 + 0.05 * cos(a * 9)) * v, a, 0.555 + 0.17 * v + 0.03 * cos(a * 9) * v), 0, TAU, T.n(54), 0, 1, 3), '#e8307c', { to: '#ffb0d0' }); top(T, 0.64, 1); });
    D.chunk('disk', 0, [0, -0.2, 0], (b) => { const T = on(b); // thành hộp bánh quy: tôn xanh, hai gờ cuộn vàng, hoa dập nổi
      tyre(T, 'clean', 0.9, 1.0, -0.2, 0.08, '#0b2f86', { to: '#1c56c8', n: 46 }); for (const y of [-0.19, 0.08]) T.add('mill', torus(1.0, 0.034, 6, T.n(44)), '#f2c653', { at: [0, y, 0] }); for (let i = 0; i < 12; i++) ell(T, 'mill', P(1.0, i / 12 * TAU, -0.055), [0.035, 0.062, 0.035], '#f7dc8c', { w: 8, h: 5 }); pan(T, 'enamel', 0.88, -0.18, '#7a0a34', '#d83a78', { n: 36 }); });
    spindle(D, -0.5, 0.19);
  },

  // ═════ Nho Tím: chùm nho xếp làm bi trong một vòng bi khổng lồ; ba tầng, lá nằm dưới êcu
  'nho-tim'(D) {
    const O = tap(OLD['nho-tim'], D), G = []; for (const [n, R, y, r, o] of [[11, 0.725, 0.08, 0.205, 0], [7, 0.42, 0.34, 0.2, 0.3], [4, 0.215, 0.6, 0.17, 0.1]]) for (let i = 0; i < n; i++) G.push([(i + o) / n * TAU, R, y, r, i]);
    for (let k = 0; k < 5; k++) D.chunk('ring', (k + 0.5) / 5 * TAU, [0.42, 0.18 + 0.1 * (k % 2), 0], (b) => { const T = on(b); for (const [a, R, y, r, i] of G) if (Math.floor(a % TAU / TAU * 5) === k) { ell(T, 'clean', P(R, a, y), [r, r * 1.04, r], i % 3 ? '#1c0452' : '#30086a', { to: i % 2 ? '#6420c0' : '#7c2cd8', w: 24, h: 15 }); T.add('cast', cyl(0.02, 0.03, 0.03, 8), '#6a5a2a', { at: P(R, a, y + r * 1.03) }); } });
    D.chunk('core', 0, [0, 0.55, 0], (b) => { const T = on(b); T.add('steel', cyl(0.07, 0.07, 1.2, T.n(14)), '#a7adb6', { at: [0, 0.25, 0] }); const t = new Builder(0); O[5](t); const l = t.subs[0]; for (const q of Object.values(l.bins)) for (const g of q) g.applyMatrix4(M4(0.72, 0, 0.77)); l.subs = []; pour(b, tin(l)); T.add('steel', lathe([[0.2, 0.79], [0.2, 0.82], [0.05, 0.83]], T.n(24)), '#5a8a2a'); top(T, 0.82, 1.15); });
    D.chunk('disk', 0, [0, -0.2, 0], (b) => { const T = on(b); // vòng bi thật: vỏ ngoài và vỏ trong mài bóng, lòng máng tối, rãnh phe quanh lưng vỏ ngoài
      T.add('mill', lathe([[0.88, -0.21], [1.0, -0.21], [1.04, -0.17], [1.04, -0.07], [1.005, -0.06], [1.005, -0.025], [1.04, -0.015], [1.04, 0.09], [1.0, 0.13], [0.95, 0.13], [0.935, 0.11], [0.9, 0.06], [0.885, -0.02], [0.9, -0.12]], T.n(64)), '#dfe5eb'); T.add('cast', lathe([[1.008, -0.06], [1.008, -0.025]], T.n(64)), SOOT); T.add('mill', lathe([[0.55, -0.12], [0.565, -0.02], [0.55, 0.06], [0.52, 0.11], [0.5, 0.13], [0.42, 0.13], [0.4, 0.1], [0.4, -0.12]], T.n(44)), '#c9d0d8'); T.add('cast', lathe([[0.92, -0.13], [0.4, -0.13]], T.n(40)), '#1a1020'); pan(T, 'enamel', 0.93, -0.2, '#1a0640', '#4a1a90'); for (const y of [0.225, 0.5]) T.add('brass', torus(y < 0.3 ? 0.56 : 0.31, 0.03, 7, T.n(40)), BRASS, { at: [0, y, 0] }); });
    spindle(D, -0.5, 0.2);
  },

  // ═════ Lật Đật: bầu gang nặng dưới đáy (con lật đật thật nào cũng thế), đai vàng viền thép, đầu trên vòng bi nên hoa mắt mà vẫn nhìn bạn
  'lat-dat'(D) {
    D.blur = 0; const O = tap(OLD['lat-dat'], D), m = M4(0.86, 0, 0.09), R0 = '#b80d14';
    for (let i = 0; i < 2; i++) D.chunk('ring', i * PI, [0.4, 0.35, 0], (b) => { const s = D.still(b); pour(s, tin(redo(O[i], m))); const T = on(s); T.add('clean', surf((a, v) => P(0.797, a, 0.31 - 0.3 * v), i * PI - H, i * PI + H, T.n(24), 0, 1, 1), R0); });
    D.chunk('disk', 0, [0, 0.08, 0], (b) => { const T = on(b), t = tin(redo(O[4], M4(1.0, 0, -0.17))); pour(b, t); T.add('mill', lathe([[0.7, -0.225], [0.98, -0.225], [1.02, -0.205]], T.n(48)), '#b8801c'); for (const y of [-0.215, 0.03]) T.add('mill', torus(1.0, 0.04, T.n(7), T.n(56)), '#ffd97a', { at: [0, y, 0] }); T.add('mill', lathe([[0.98, 0.05], [0.76, 0.07]], T.n(44)), '#d9a236'); });
    D.chunk('core', 0, [0, 0.3, 0], (b) => { const T = on(b); T.add('steel', cyl(0.065, 0.065, 1.2, T.n(14)), '#a7adb6', { at: [0, 0.3, 0] }); T.add('brass', lathe([[0.22, 0.85], [0.22, 0.885], [0.12, 0.91], [0.05, 0.91]], T.n(28)), BRASS); top(T, 0.9, 0.75); });
    D.chunk('tip', 0, [0, -0.45, 0], (b) => { const T = on(b); T.add('cast', lathe([[0.12, -0.56], [0.32, -0.54], [0.56, -0.45], [0.78, -0.31], [0.86, -0.22]], T.n(44)), '#33363d', { to: '#6d737d' }); if (!T.L) for (let i = 0; i < 8; i++) T.riv(P(0.62, i / 8 * TAU, -0.4), P(0.5, i / 8 * TAU, -1), 0.035); T.add('steel', lathe([[0.0001, -0.74], [0.03, -0.735], [0.085, -0.665], [0.1, -0.64], [0.1, -0.6]], T.n(24)), '#cfd6de'); nut(T, -0.63, 0.18, 0.085); });
  },

  // ═════ Gấu (trùm): ngồi trên chồng tạ gang, tay ôm hai bên, trục xuyên đầu, êcu tai hồng to làm mũ
  'gau-bong'(D) {
    D.blur = 0; const O = tap(OLD['gau-bong'], D), m = M4(0.96, -0.13, 0.545);
    for (let i = 0; i < 2; i++) D.chunk('ring', i * PI, [0.5, 0.1, 0], (b) => pour(D.still(b), redo(O[i], m), false)); for (const s of [1, -1]) D.chunk('ring', s * H, [0.6, 0.2, 0], (b) => pour(D.still(b), redo(O[s > 0 ? 2 : 3], m)));
    D.chunk('core', 0, [0, 0.65, 0], (b) => { const q = D.still(b); D.hold = q.group; pour(q, redo(O[4], m)); const T = on(b); T.add('steel', cyl(0.07, 0.07, 0.4, T.n(14)), '#a7adb6', { at: [0, 1.68, 0] }); wing(T, 1.785, 1.0); });
    D.chunk('disk', 0, [0, -0.2, 0], (b) => { const T = on(b), disk = (R, y, h, c0, c1, lip) => { // tạ đĩa phòng gym: vành dày nổi, lòng lõm, mặt đáy phẳng
        T.add('mill', lathe([[0.1, y], [R - 0.05, y]], T.n(40)), '#3a3d44'); T.add('mill', lathe([[R - 0.05, y], [R, y + 0.05]], T.n(56)), lip); T.add('paint', lathe([[R, y + 0.05], [R, y + h - 0.05]], T.n(56)), c0, { to: c1 }); T.add('mill', lathe([[R, y + h - 0.05], [R - 0.05, y + h]], T.n(56)), lip); T.add('paint', lathe([[R - 0.05, y + h], [R - 0.2, y + h], [R - 0.25, y + h - 0.06], [0.48, y + h - 0.06], [0.44, y + h], [0.1, y + h]], T.n(52)), c0, { to: c1 }); };
      disk(1.12, -0.2, 0.25, '#8a0c12', '#d0222a', '#f0f3f7'); disk(0.68, -0.42, 0.23, '#15161b', '#2c2f36', '#c3cad2'); for (let i = 0; i < 6; i++) T.riv(P(1.0, i / 6 * TAU, 0.05), [0, 1, 0], 0.045, '#eef2f6', 'mill'); tyre(T, 'mill', 0.2, 0.52, 0.03, 0.1, '#cfd6de', { n: 32 }); });
    spindle(D, -0.39, 0.24);
  },
});
