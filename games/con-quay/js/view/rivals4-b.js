// Quay dị dựng lại cho hợp vật lý, các trùm của Hành Trình. Cùng lối ráp và đồ sắt với rivals4-a.js; mỗi con một bộ vành riêng, lấy từ chính đời sống của nó.
import { THREE, Builder, plate, polar } from './kit.js';
import { on, cyl, lathe, torus, tube, surf, ell, tusk, TAU, H, STEEL, BRASS, SOOT, mix } from './tin.js';
import { starGeo } from './parts-b.js';
import { P, M4, IRON, IRON9, tyre, hoop, cut, nut, washer, top, wing, bearing, spindle, pan, tap, redo, dim, pour, tin } from './rivals4-a.js';
const { sin, cos, abs, max, min, PI } = Math;
/** Lò xo xoắn quanh trục. */
const coil = (T, r, y0, y1, n, w, c = '#cfd6de') => T.add('mill', tube(Array.from({ length: n * 12 + 1 }, (_, i) => P(r, i / 12 * TAU, mix(y0, y1, i / (n * 12)))), w, T.n(n * 11), T.n(6)), c);

/** Đặt thân cũ (các khối 0..n-1, trừ `skip`) lên vòng bi: giữ chỗ và hướng bung của từng khối, thu lại theo m. */
/** Như redo, nhưng mỗi khối động nằm trong một khung riêng: hoạt hình cũ ghi thẳng scale, position của nó thì vẫn đúng cỡ và chỗ mới. */
const rig = (fn, m) => { const t = new Builder(0); fn(t); for (const l of Object.values(t.bins)) for (const g of l) g.applyMatrix4(m); const l = t.subs; t.subs = []; for (const q of l) { const w = t.sub(); w.group.applyMatrix4(m); w.subs.push(q); } return t; };
const OWN = { gloss: [0, 0.22, 0.1, 0], metal: [1, 0.32, 0.12, 0], glow: [0, 0.3, 0, 0.03] };
const seat = (D, fn, n, m, { k = 1, skip = [], spin = [], own, edit } = {}) => { const O = tap(fn, D); for (let i = 0; i < n; i++) if (!skip.includes(i)) D.chunk(O[i].slot === 'tip' ? 'disk' : O[i].slot, O[i].ang, O[i].out, (b) => { const t = rig(O[i], m); edit?.(t, i); tin(t, { ...OWN, ...own }); pour(spin.includes(i) ? b : D.still(b), k === 1 ? t : dim(t, k)); }); return O; };
/** Mặt sàn trong lòng vành: vành nặng phải liền một khối, không nhìn xuyên xuống đất. */
const deck = (T, kind, r1, y, c, to, o) => T.add(kind, lathe([[r1, y], [r1 * 0.7, y + 0.012], [0.1, y + 0.012]], T.n(48)), c, { to, ...o });
/** Trục lộ ra trên đỉnh. */
const mast = (D, y0, y1, fn) => D.chunk('core', 0, [0, 0.85, 0], (b) => { const T = on(b); T.add('steel', cyl(0.065, 0.065, y1 - y0, T.n(14)), '#a7adb6', { at: [0, (y0 + y1) / 2, 0] }); fn(T, b); });
/** Bộ vành. lean < 1: bớt cạnh cho con vốn ít tam giác. */
const base = (D, fn, lean = 1) => { D.chunk('disk', 0, [0, -0.2, 0], (b) => { const T = on(b), n = T.n; if (!T.L) T.n = (k) => n(k * lean); fn(T, b); }); spindle(D, -0.5, 0.2); };

export default (OLD) => IRON9({
  // ═════ Tủ Lạnh Ma: tủ đứng trên bàn xoay, vành là vòng đá đóng băng kẹp giữa hai niền thép, tám lưỡi băng chĩa ra
  'tu-lanh'(D) {
    D.peek = 0.3;
    const O = tap(OLD['tu-lanh'], D), m = M4(0.74, -0.09, 0.37);
    O.slice(0, 6).forEach((f, i) => D.chunk(i === 3 ? 'core' : i === 4 ? 'disk' : 'ring', [PI, H, -H, 0, 0, -0.6][i], [[0.5, 0.1, 0], [0.5, 0.1, 0], [0.5, 0.1, 0], [0.1, 0.6, 0], [0.25, 0, 0], [0.7, 0.15, 0]][i], (b) => { const t = dim(redo(f, m), 0.8); pour(D.still(b), t); if (i === 5) D.anim((q, st) => { t.subs[0].group.rotation.y = 1.5 + 0.1 * sin(q * 3) - (st.flash ? 0.35 : 0); }); /* cửa mở vuông góc cho thấy trọn mặt; mở toang hơn nữa thì lệch tâm */ }));
    D.chunk('core', 0, [0, 0.75, 0], (b) => { const T = on(b); T.add('steel', cyl(0.07, 0.07, 0.3, T.n(14)), '#a7adb6', { at: [0, 1.38, 0] }); washer(T, 1.36, 0.24, STEEL, 'steel', 0.035); top(T, 1.39, 1.2); });
    D.chunk('disk', 0, [0, -0.2, 0], (b) => { const T = on(b);
      hoop(T, 0.8, 1.04, -0.215, -0.13, '#7f8994', '#e6ebf0'); tyre(T, 'enamel', 0.8, 1.0, -0.01, 0.05, '#2f7468', { to: '#7fb3a6' }); T.add('mill', torus(1.0, 0.026, T.n(7), T.n(60)), '#f4f7fa', { at: [0, 0.028, 0] }); T.add('glass', lathe([[0.99, -0.13], [1.03, -0.07], [0.99, -0.01]], T.n(48)), '#4a90c0', { to: '#d8f2ff', wear: 0, rough: 0.08, glow: 0.02 });
      for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; T.add('glass', tusk([P(0.98, a - 0.1, -0.07), P(1.09, a + 0.02, -0.065), P(1.15, a + 0.17, -0.05)], (t) => 0.075 * (1 - t) + 0.003, (t) => 0.055 * (1 - t) + 0.003, T.n(6), T.n(8)), '#5a9cc8', { to: '#eaf8ff', wear: 0, rough: 0.06, glow: 0.02 }); T.riv(P(0.92, a, 0.05), [0, 1, 0], 0.035, '#eef2f6', 'mill'); }
      deck(T, 'clean', 0.84, 0.0, '#5f8798', '#a9c6d2'); pan(T, 'enamel', 0.86, -0.2, '#2f6660', '#a4d2c2'); tyre(T, 'mill', 0.42, 0.72, 0.0, 0.09, '#b4bcc6', { n: 36 }); });
    spindle(D, -0.5, 0.21);
  },
  // ═════ Từ Điển Dày: sách kẹp giữa long đen và lò xo trên một trục; vành là thước thép tròn khắc vạch, sáu cây bút chì giắt ngang
  'tu-dien'(D) {
    D.blur = 1; D.keep = 0.5; D.peek = 0.3; const O = tap(OLD['tu-dien'], D), m = M4(0.8, 0.1, 0.3);
    [0, 1, 2, 3, 4].forEach((i) => D.chunk(i === 3 ? 'core' : i === 4 ? 'disk' : 'ring', [PI, 0.7, -0.5, 0, 0][i], [[0.5, 0, 0], [0.5, 0.02, 0], [0.7, 0.1, 0], [0, 0.6, 0], [0, -0.1, 0]][i], (b) => pour(D.still(b), tin(redo(O[i], m), OWN))));
    D.chunk('core', 0, [0, 0.85, 0], (b) => { const T = on(b); T.add('steel', cyl(0.05, 0.05, 1.1, T.n(14)), '#a7adb6', { at: [0, 0.32, 0] }); coil(T, 0.09, 0.62, 0.8, 2.5, 0.024); washer(T, 0.8, 0.12, BRASS, 'mill'); top(T, 0.825, 0.6); });
    D.chunk('disk', 0, [0, -0.2, 0], (b) => { const T = on(b), n0 = T.n; if (!T.L) T.n = (k) => n0(k * 0.41); // thước thép uốn tròn: vạch đen dài ngắn
      hoop(T, 0.74, 1.05, -0.21, -0.03, '#aab2bc', '#f4f7fa', 48); if (!T.L) for (let i = 0; i < 24; i++) T.add('cast', plate([[-0.007, 0], [0.007, 0], [0.007, i % 2 ? 0.06 : 0.12], [-0.007, i % 2 ? 0.06 : 0.12]], { y: 0, h: 0.008, bevel: 0, seg: 1 }), SOOT, { at: [0, -0.034, 0.86 + (i % 2 ? 0.06 : 0)], spin: i / 24 * TAU });
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, q = (r, da, y) => P(r, a + da, y), C = ['#d8a010', '#c81c1c', '#1c5ab8'][i % 3]; T.add('paint', tube([q(1.02, -0.2, 0.0), q(1.07, 0.06, 0.0)], 0.042, 1, 6), C); T.add('cloth', tusk([q(1.07, 0.06, 0), q(1.09, 0.1, 0), q(1.115, 0.15, 0)], (t) => 0.042 * (1 - t) + 0.003, (t) => 0.042 * (1 - t) + 0.003, 3, 6), '#e8c890'); T.add('clean', tube([q(1.005, -0.25, 0), q(1.02, -0.2, 0)], 0.044, 1, 5), '#e07080'); }
      pan(T, 'paint', 0.88, -0.2, '#3a0a04', '#8a2c14'); deck(T, 'clean', 0.78, -0.03, '#5a120a', '#a83a20'); tyre(T, 'mill', 0.3, 0.56, 0.0, 0.06, '#cfd6de', { n: 18 }); });
    spindle(D, -0.5, 0.2);
  },
  // ═════ Đầu Lân: đầu lân ngồi trên mặt trống, vành là tang trống đóng đinh đồng, hai niền thép
  'dau-lan'(D) {
    D.blur = 0.8; D.keep = 0.62; const O = tap(OLD['dau-lan'], D), m = M4(0.78, -0.05, 0.36);
    O.slice(0, 7).forEach((f, i) => D.chunk(i === 3 ? 'core' : 'ring', [0, TAU / 3, TAU * 2 / 3, 0, 0, 0.05, PI][i], [[0.42, 0, 0], [0.42, 0, 0], [0.42, 0, 0], [0, 0.55, 0], [0.5, 0.35, 0], [0.6, 0, 0], [0.42, 0.35, 0]][i], (b) => pour(D.still(b), dim(tin(redo(f, m)), 0.85))));
    D.chunk('core', 0, [0, 0.8, 0], (b) => { const T = on(b); T.add('steel', cyl(0.065, 0.065, 0.8, T.n(14)), '#a7adb6', { at: [0, 0.62, 0] }); wing(T, 0.99, 1); });
    D.chunk('disk', 0, [0, -0.2, 0], (b) => { const T = on(b);
      T.add('paint', lathe([[0.94, -0.2], [1.02, -0.14], [1.045, -0.08], [1.02, -0.02], [0.94, 0.04]], T.n(56)), '#8a0a0c', { to: '#d8201c' }); for (const y of [-0.2, 0.04]) hoop(T, 0.8, 0.985, y - 0.025, y + 0.03, '#b8862a', '#ffe09a'); for (let i = 0; i < 14; i++) for (const y of [-0.145, -0.015]) ell(T, 'mill', P(1.015, (i + (y > -0.1 ? 0.5 : 0)) / 14 * TAU, y), [0.032, 0.032, 0.032], '#ffe49a', { w: 7, h: 4 });
      T.add('cloth', lathe([[0.86, 0.05], [0.3, 0.065]], T.n(44)), '#c8a878', { to: '#f0e0c0' }); pan(T, 'paint', 0.86, -0.2, '#4a0808', '#a81c18'); tyre(T, 'chrome', 0.28, 0.5, 0.06, 0.13, '#cfd6de', { n: 24 }); });
    spindle(D, -0.5, 0.2);
  },
  // ═════ Nồi Áp Suất: nồi nhôm bóng ngồi trên bếp ga gang; vành gang đen, mười hai lưỡi lửa; gioăng đỏ rực lên theo áp suất
  'noi-ap-suat'(D) {
    D.slim = 1; D.blur = 0.5; D.keep = 0.8; const O = seat(D, OLD['noi-ap-suat'], 6, M4(0.74, 0, 0.35), { k: 0.85, own: { metal: [1, 0.34, 0, 0], matte: [0, 0.6, 0, 0] } }); mast(D, 0.9, 1.26, (T) => top(T, 1.24, 0.72));
    D.chunk('disk', 0, [0, 0.1, 0], (b) => { const t = rig(O[6], M4(0.74, 0, 0.35)); t.bins = {}; pour(D.still(b), t); }); // gioăng và vết nứt phát sáng của bản cũ
    D.chunk('disk', 0, [0, -0.05, 0], (b) => { const T = on(D.still(b)); /* lửa cháy đứng, không quay theo vành: vành quay tít vẫn đen */ for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, f = (k, w, c, to, g) => T.add('lamp', tusk([P(0.88, a, -0.08), P(0.92, a + 0.02, -0.08 + 0.11 * k), P(0.89, a + 0.07, -0.08 + 0.24 * k)], (t) => w * sin(PI * (0.28 + 0.72 * t)) + 0.002, (t) => w * sin(PI * (0.28 + 0.72 * t)) + 0.002, T.n(8), T.n(9)), c, { to, wear: 0, glow: g }); f(1.15, 0.066, '#e01c00', '#ff8a10', 0.07); T.add('lamp', tusk([P(0.965, a - 0.005, -0.07), P(0.985, a + 0.02, -0.02), P(0.955, a + 0.05, 0.06)], (t) => 0.03 * (1 - t) + 0.002, (t) => 0.03 * (1 - t) + 0.002, 4, 6), '#ffb020', { to: '#ffe48a', wear: 0, glow: 0.14 }); } });
    base(D, (T) => { hoop(T, 0.72, 1.03, -0.215, -0.06, '#24262b', '#aab2bc'); deck(T, 'cast', 0.76, -0.1, '#17181b', '#34373d'); for (let i = 0; i < 4; i++) T.add('cast', plate([polar(0.4, i * H + 0.72), polar(1.0, i * H + 0.745), polar(1.0, i * H + 0.825), polar(0.4, i * H + 0.85)], { y: -0.06, h: 0.07, bevel: 0.012, seg: 1 }), '#24262b'); pan(T, 'cast', 0.84, -0.2, '#1a1c20', '#4a4e56'); tyre(T, 'mill', 0.3, 0.58, -0.09, 0.05, '#b4bcc6', { n: 32 }); });
  },
  // ═════ Cá Chép: cá koi cuộn quanh vòi nước trong chậu thau đồng đầy nước, sóng quay theo chậu
  'ca-chep'(D) {
    D.blur = 0.8; D.keep = 0.7; const k0 = 0.86, y0 = 0.27, C = (t) => { const a = 0.35 + t * 4.1, r = 0.66 - 0.1 * t; return [r * cos(a) * k0, (0.16 + 0.12 * sin(t * PI)) * k0 + y0, r * sin(a) * k0]; }, R = (t) => (0.29 * sin(PI * (0.3 + 0.62 * t)) ** 0.85 + 0.03) * k0;
    const RED = new THREE.Color('#e23a08'), DEEP = new THREE.Color('#a01c06'), WHT = new THREE.Color('#e6dccb'), Q = new THREE.Color();
    /** Thân koi: mảng đỏ mép sắc trên lưng trắng, hàng vảy so le. */
    const koi = (T, t0, t1) => { const nu = T.n(46), nv = T.n(22), pos = [], nor = [], col = [], w = [], G = []; for (let i = 0; i <= nu; i++) { const row = []; G.push(row); const t = mix(t0, t1, i / nu), c = C(t), q = C(t + 0.01), l = Math.hypot(q[0] - c[0], q[2] - c[2]), ex = (q[2] - c[2]) / l, ez = -(q[0] - c[0]) / l; for (let j = 0; j <= nv; j++) { const f = j / nv * TAU, x = cos(f), y = sin(f), rr = R(t), m = sin(t * 15 + 1.1) + 0.2 + 0.55 * sin(f * 2 + t * 9) + 0.5 * y, u = t * 34, v = f / TAU * 18 + (Math.floor(u) % 2) * 0.5, fu = u - Math.floor(u), fv = v - Math.floor(v) - 0.5, e = Math.hypot(fu * 0.95, fv * 1.5);
        Q.copy(WHT); const k = min(1, max(0, (m - 0.1) * 6)) * (y > -0.45 ? 1 : max(0, 1 + (y + 0.45) * 5)); Q.lerp(DEEP.clone().lerp(RED, 0.5 + 0.5 * y), k); if (y > -0.5) Q.multiplyScalar(e > 0.72 ? 0.66 : 1); row.push([[c[0] + ex * x * rr * 0.92, c[1] + y * rr * 1.08, c[2] + ez * x * rr * 0.92], [ex * x, y, ez * x], [Q.r, Q.g, Q.b]]); } }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { const p = G[i + a][j + b]; pos.push(...p[0]); nor.push(...p[1]); col.push(...p[2]); w.push(0, 0.2, 0, 0); } return T.raw(pos, nor, col, w); };
    seat(D, OLD['ca-chep'], 5, M4(k0, 0, y0), { own: { gloss: [0, 0.22, 0.04, 0] }, edit: (t, i) => { if (i > 2) return; t.bins.gloss.shift(); koi(on(t), i / 3, (i + 1) / 3); } });
    mast(D, -0.1, 0.95, (T) => { T.add('mill', lathe([[0.27, 0.0], [0.2, 0.14], [0.13, 0.42], [0.17, 0.5], [0.17, 0.56], [0.06, 0.58]], T.n(28)), '#b07a24', { to: '#f2cf7a' }); wing(T, 0.93, 1); });
    base(D, (T) => { T.add('mill', lathe([[0.84, -0.21], [0.98, -0.19], [1.0, -0.1], [1.03, -0.02]], T.n(56)), '#8a5a16', { to: '#e0b050' }); T.add('mill', torus(1.03, 0.045, T.n(8), T.n(56)), '#ffe09a', { at: [0, 0.0, 0] }); T.add('mill', lathe([[1.0, 0.0], [0.93, -0.06], [0.88, -0.12]], T.n(48)), '#c08a34'); pan(T, 'brass', 0.88, -0.2, '#5e3a10', '#b8863a');
      T.add('clean', surf((a, v) => { const r2 = 0.96 - 0.8 * v; return P(r2, a, -0.035 + 0.022 * sin(r2 * 30 - a * 3) * (1 - v * 0.6)); }, 0, TAU, T.n(72), 0, 1, T.n(24), true), '#064a94', { to: '#1f86d0', wear: 0, rough: 0.06 }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; T.add('clean', tusk([P(0.7, a, -0.06), P(0.84, a + 0.2, 0.06), P(0.94, a + 0.44, 0.13), P(0.9, a + 0.62, 0.2)], (t) => 0.1 * (1 - t) ** 0.8 + 0.006, (t) => 0.075 * (1 - t) ** 0.8 + 0.006, T.n(12), T.n(11)), '#0f6abc', { to: '#a8e0ff', wear: 0, rough: 0.08 }); for (let k = 0; k < 4; k++) ell(T, 'clean', P(0.95 - 0.02 * k, a + 0.5 + k * 0.07, 0.12 + k * 0.03), [0.045 - 0.006 * k, 0.04 - 0.006 * k, 0.045 - 0.006 * k], '#eef8ff', { w: 9, h: 6 }); } });
  },
  // ═════ Hộp Hề: hộp nhạc lên dây; vành là trống nhạc bằng đồng cắm chốt, mặt vành sơn nan như rạp xiếc; êcu đội trên chóp mũ hề, lò xo là trục
  'hop-he'(D) {
    D.blur = 0.95; D.keep = 0.45; seat(D, OLD['hop-he'], 6, M4(0.69, 0.02, 0.3), { edit: (t, i) => { if (i === 5) t.subs.forEach((w) => { const T = on(w.subs[0]); washer(T, 1.52, 0.15); nut(T, 1.55, 0.13, 0.1); T.add('steel', cyl(0.07, 0.07, 0.16, T.n(14)), '#a7adb6', { at: [0, 1.68, 0] }); }); } });
    base(D, (T) => { tyre(T, 'mill', 0.76, 1.0, -0.2, 0.0, '#c08a2a', { to: '#ffe09a' }); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, w = PI / 20; T.add('clean', plate([polar(0.58, a - w), polar(0.78, a - w), polar(0.965, a - w), polar(0.97, a), polar(0.965, a + w), polar(0.78, a + w), polar(0.58, a + w)], { y: -0.005, h: 0.022, bevel: 0.002, seg: 1 }), i % 2 ? '#c8141e' : '#f0e2c0'); } for (let i = 0; i < 28; i++) T.add('mill', new THREE.ConeGeometry(0.028, 0.08, 4), '#f4f7fa', { rot: [0, 0, -H], at: [1.02, -0.165 + 0.044 * ((i * 7) % 4), 0], spin: i / 28 * TAU }); cut(T, (a) => 0.86 + 0.05 * (cos(a * 12) > 0 ? 1 : 0), 0.3, -0.27, 0.05, '#7f8994', { n: 48, bevel: 0.01 }); pan(T, 'paint', 0.8, -0.24, '#2a0a5a', '#7a3ad0'); tyre(T, 'mill', 0.3, 0.6, -0.03, 0.025, '#b4bcc6', { n: 32 }); }, 0.7);
  },
  // ═════ Máy Gắp: tủ kính trên bàn xoay; vành hồng gắn xu vàng và bóng đèn
  'may-gap'(D) {
    D.blur = 0.95; D.keep = 0.5; D.peek = 0.5; seat(D, OLD['may-gap'], 6, M4(0.72, 0, 0.38)); mast(D, 0.95, 1.2, (T) => top(T, 1.17, 0.95));
    base(D, (T) => { hoop(T, 0.72, 1.02, -0.215, -0.02, '#c81e6c', '#ffd0e6'); deck(T, 'clean', 0.76, -0.03, '#0a4a5a', '#1c8a9a'); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, p = P(0.89, a, 0.0); T.add('mill', cyl(0.125, 0.125, 0.04, T.n(20)), '#e0a01c', { at: p }); T.add('mill', torus(0.105, 0.016, 5, T.n(20)), '#fff0b0', { at: [p[0], 0.024, p[2]] }); T.add('mill', starGeo(5, 0.06, 0.026, 0.012), '#fff0b0', { at: [p[0], 0.02, p[2]], spin: 0 }); ell(T, 'lamp', P(1.02, a + 0.314, -0.115), [0.045, 0.045, 0.045], i % 2 ? '#0ac0e0' : '#ffb400', { w: 7, h: 5, wear: 0 }); T.w(T.b.bins.tin?.at(-1) || T.b.bins.glow.at(-1), [0, 0.3, 0, 0.1]); } pan(T, 'paint', 0.86, -0.2, '#0a5a6a', '#3ad0d8'); tyre(T, 'mill', 0.3, 0.6, -0.02, 0.06, '#b4bcc6', { n: 32 }); }, 0.85);
  },
  // ═════ Bánh Sinh Nhật: bánh trên khay xoay thợ bánh; vành thép lượn sóng viền kem hồng, nến quanh trục
  'banh-sinh-nhat'(D) {
    D.blur = 0; seat(D, OLD['banh-sinh-nhat'], 6, M4(0.88, 0, 0.32), { k: 0.74, own: { gloss: [0, 0.3, 0.02, 0] } }); mast(D, 0.6, 1.0, (T) => top(T, 0.9, 0.8));
    base(D, (T) => { cut(T, (a) => 1.02 + 0.045 * abs(cos(a * 9)), 0.3, -0.13, 0.12, '#c9d0d8', { n: 60, bevel: 0.03 }); hoop(T, 0.6, 0.92, -0.215, -0.13, '#8d95a0', '#eef2f6'); for (let i = 0; i < 18; i++) { const a = (i + 0.5) / 18 * TAU; ell(T, 'clean', P(0.885, a, 0.01), [0.075, 0.055, 0.075], i % 2 ? '#e0447e' : '#fff0f4', { w: 8, h: 4 }); ell(T, 'mill', P(0.985, a, 0.0), [0.03, 0.025, 0.03], '#ffd97a', { w: 5, h: 3 }); } pan(T, 'enamel', 0.82, -0.2, '#a8386a', '#ffb0d0'); tyre(T, 'mill', 0.3, 0.6, -0.01, 0.05, '#b4bcc6', { n: 32 }); }, 0.62);
  },
  // ═════ Đồng Hồ Báo Thức: mặt đồng hồ ngửa nhìn bạn, êcu giữa mặt là trục kim; vành khía như vành đồng xu, mười hai vạch giờ
  'dong-ho-bao-thuc'(D) {
    D.blur = 0.85; D.keep = 0.5; seat(D, OLD['dong-ho-bao-thuc'], 7, M4(0.86, 0.05, 0.32), { k: 0.66, own: { matte: [0, 0.4, 0, 0] } }); mast(D, 0.1, 0.62, (T) => top(T, 0.62, 0.78, BRASS));
    base(D, (T) => { cut(T, (a) => 1.02 + 0.022 * cos(a * 24), 0.7, -0.2, 0.17, '#a4acb6', { n: 48, bevel: 0.02 }); deck(T, 'enamel', 0.76, -0.04, '#7a0c10', '#c8281e'); for (let i = 0; i < 12; i++) T.add('clean', plate([polar(0.8, i / 12 * TAU - 0.04), polar(0.97, i / 12 * TAU - 0.034), polar(0.97, i / 12 * TAU + 0.034), polar(0.8, i / 12 * TAU + 0.04)], { y: -0.04, h: 0.025, bevel: 0, seg: 1 }), i % 3 ? '#1a1c20' : '#c81c1c'); pan(T, 'enamel', 0.86, -0.2, '#7a0c10', '#e0382c'); tyre(T, 'mill', 0.3, 0.6, -0.03, 0.06, '#b4bcc6', { n: 32 }); }, 0.42);
  },
  // ═════ Thuồng Luồng: rắn sông cuộn quanh cọc neo giữa xoáy nước; vành sắt quấn xích neo
  'thuong-luong'(D) {
    D.blur = 0.8; D.keep = 0.7; seat(D, OLD['thuong-luong'], 5, M4(0.8, 0, 0.33)); mast(D, -0.1, 1.24, (T) => { T.add('cast', lathe([[0.36, 0.1], [0.2, 0.35], [0.16, 0.9], [0.24, 0.98], [0.24, 1.04], [0.06, 1.06]], T.n(26)), '#33363d', { to: '#6d737d' }); top(T, 1.05, 1); });
    base(D, (T) => { hoop(T, 0.74, 1.0, -0.215, -0.05, '#33373e', '#aab2bc'); for (let i = 0; i < 24; i++) T.add('mill', torus(0.088, 0.027, 6, T.n(14)), i % 2 ? '#e6ebf0' : '#aab2bc', { rot: [i % 2 ? H : 0.5, 0, 0], at: [0.9, -0.01, 0], spin: i / 24 * TAU }); pan(T, 'cast', 0.84, -0.2, '#0a2a4a', '#2a6a9a');
      T.add('clean', surf((a, v) => { const q = 0.8 - 0.68 * v; return P(q, a, -0.02 - 0.1 * v * v + 0.024 * sin(q * 26 - a * 4)); }, 0, TAU, T.n(72), 0, 1, T.n(20), true), '#03202e', { to: '#127a8a', wear: 0, rough: 0.06 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; T.add('clean', tusk([P(0.6, a, -0.06), P(0.74, a + 0.22, 0.05), P(0.82, a + 0.48, 0.13), P(0.78, a + 0.66, 0.2)], (t) => 0.095 * (1 - t) ** 0.8 + 0.006, (t) => 0.07 * (1 - t) ** 0.8 + 0.006, T.n(11), T.n(10)), '#045a72', { to: '#8af0e8', wear: 0, rough: 0.08 }); for (let k = 0; k < 3; k++) ell(T, 'clean', P(0.83 - 0.02 * k, a + 0.54 + k * 0.08, 0.13 + k * 0.03), [0.042 - 0.007 * k, 0.038 - 0.007 * k, 0.042 - 0.007 * k], '#e6fbff', { w: 8, h: 5 }); } });
  },
  // ═════ Nỏ Thần: nỏ gắn trên mặt trống đồng; vành đồng tám mũi tên chĩa ra
  'no-than'(D) {
    D.blur = 0.85; D.keep = 0.6; D.peek = 0.6; seat(D, OLD['no-than'], 4, M4(0.86, -0.1, 0.08)); mast(D, -0.1, 0.5, (T) => { washer(T, 0.02, 0.3, BRASS, 'mill', 0.05); top(T, 0.44, 1.1, BRASS); });
    base(D, (T) => { hoop(T, 0.62, 1.0, -0.215, -0.03, '#7a5420', '#f0cc80'); T.add('mill', lathe([[1.0, -0.03], [0.1, -0.005]], T.n(56)), '#a8762c'); // mặt trống Đông Sơn: ngôi sao mười bốn cánh, vòng gỉ xanh, hàng nụ
      T.add('mill', starGeo(14, 0.4, 0.17, 0.03), '#ffe7a8', { at: [0, 0.0, 0] }); for (const [q, w, c] of [[0.46, 0.02, '#1c6a58'], [0.62, 0.014, '#ffe09a'], [0.72, 0.028, '#1c6a58'], [0.86, 0.014, '#ffe09a']]) T.add(c[1] === 'f' ? 'mill' : 'clean', torus(q, w, 5, T.n(48)), c, { at: [0, 0.002 - q * 0.028, 0] }); for (let i = 0; i < 24; i++) ell(T, 'mill', P(0.93, i / 24 * TAU, -0.022), [0.028, 0.022, 0.028], '#ffe7a8', { w: 7, h: 4 });
      for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; T.add('mill', plate([polar(0.97, a - 0.13), polar(1.18, a), polar(0.97, a + 0.13)], { y: -0.15, h: 0.06, bevel: 0.02, seg: 1 }), '#eef2f6'); } pan(T, 'brass', 0.86, -0.2, '#4a2e0c', '#a87a30'); });
  },
});
