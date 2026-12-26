// Quay dị dựng lại cho hợp vật lý, các trùm của Hành Trình. Cùng lối ráp và đồ sắt với rivals4-a.js; mỗi con một bộ vành riêng, lấy từ chính đời sống của nó.
import { THREE, plate, polar } from './kit.js';
import { on, cyl, lathe, torus, tube, surf, ell, tusk, TAU, H, STEEL, BRASS, SOOT, mix } from './tin.js';
import { P, M4, IRON, IRON9, tyre, hoop, cut, nut, washer, top, wing, bearing, spindle, pan, tap, redo, dim, pour, tin } from './rivals4-a.js';
const { sin, cos, abs, max, min, PI } = Math;
/** Lò xo xoắn quanh trục. */
const coil = (T, r, y0, y1, n, w, c = '#cfd6de') => T.add('mill', tube(Array.from({ length: n * 12 + 1 }, (_, i) => P(r, i / 12 * TAU, mix(y0, y1, i / (n * 12)))), w, T.n(n * 11), T.n(6)), c);

/** Đặt thân cũ (các khối 0..n-1, trừ `skip`) lên vòng bi: giữ chỗ và hướng bung của từng khối, thu lại theo m. */
const seat = (D, fn, n, m, { k = 1, skip = [], spin = [] } = {}) => { const O = tap(fn, D); for (let i = 0; i < n; i++) if (!skip.includes(i)) D.chunk(O[i].slot === 'tip' ? 'disk' : O[i].slot, O[i].ang, O[i].out, (b) => { const t = tin(redo(O[i], m)); pour(spin.includes(i) ? b : D.still(b), k === 1 ? t : dim(t, k)); }); return O; };
/** Trục lộ ra trên đỉnh. */
const mast = (D, y0, y1, fn) => D.chunk('core', 0, [0, 0.85, 0], (b) => { const T = on(b); T.add('steel', cyl(0.065, 0.065, y1 - y0, T.n(14)), '#a7adb6', { at: [0, (y0 + y1) / 2, 0] }); fn(T, b); });
const base = (D, fn, r = 0.2) => { D.chunk('disk', 0, [0, -0.2, 0], (b) => fn(on(b), b)); spindle(D, -0.5, r); };

export default (OLD) => IRON9({
  // ═════ Tủ Lạnh Ma: tủ đứng trên bàn xoay, vành là vòng đá đóng băng kẹp giữa hai niền thép, tám lưỡi băng chĩa ra
  'tu-lanh'(D) {
    const O = tap(OLD['tu-lanh'], D), m = M4(0.74, -0.09, 0.37);
    O.slice(0, 6).forEach((f, i) => D.chunk(i === 3 ? 'core' : i === 4 ? 'disk' : 'ring', [PI, H, -H, 0, 0, -0.6][i], [[0.5, 0.1, 0], [0.5, 0.1, 0], [0.5, 0.1, 0], [0.1, 0.6, 0], [0.25, 0, 0], [0.7, 0.15, 0]][i], (b) => { const t = redo(f, m); pour(D.still(b), t); if (i === 5) D.anim((q, st) => { t.subs[0].group.rotation.y = 1.0 + 0.1 * sin(q * 3) - (st.flash ? 0.7 : 0); }); /* cửa hé vừa đủ thấy lòng lạnh: mở toang thì lệch tâm */ }));
    D.chunk('core', 0, [0, 0.75, 0], (b) => { const T = on(b); T.add('steel', cyl(0.07, 0.07, 0.3, T.n(14)), '#a7adb6', { at: [0, 1.38, 0] }); washer(T, 1.36, 0.24, STEEL, 'steel', 0.035); top(T, 1.39, 1.2); });
    D.chunk('disk', 0, [0, -0.2, 0], (b) => { const T = on(b);
      hoop(T, 0.8, 1.04, -0.215, -0.13, '#7f8994', '#e6ebf0'); hoop(T, 0.8, 1.02, -0.01, 0.05, '#7f8994', '#e6ebf0'); T.add('glass', lathe([[0.99, -0.13], [1.03, -0.07], [0.99, -0.01]], T.n(48)), '#4a90c0', { to: '#d8f2ff', wear: 0, rough: 0.08, glow: 0.02 });
      for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; T.add('glass', tusk([P(0.98, a - 0.1, -0.07), P(1.09, a + 0.02, -0.065), P(1.15, a + 0.17, -0.05)], (t) => 0.075 * (1 - t) + 0.003, (t) => 0.055 * (1 - t) + 0.003, T.n(6), T.n(8)), '#5a9cc8', { to: '#eaf8ff', wear: 0, rough: 0.06, glow: 0.02 }); T.riv(P(0.92, a, 0.05), [0, 1, 0], 0.035, '#eef2f6', 'mill'); }
      pan(T, 'enamel', 0.86, -0.2, '#2f6660', '#a4d2c2'); tyre(T, 'chrome', 0.42, 0.72, 0.0, 0.09, '#cfd6de', { n: 32 }); });
    spindle(D, -0.5, 0.21);
  },
  // ═════ Từ Điển Dày: sách kẹp giữa long đen và lò xo trên một trục; vành là thước thép tròn khắc vạch, sáu cây bút chì giắt ngang
  'tu-dien'(D) {
    D.blur = 1; D.keep = 0.5; const O = tap(OLD['tu-dien'], D), m = M4(0.8, 0, 0.3);
    [0, 1, 2, 3, 4].forEach((i) => D.chunk(i === 3 ? 'core' : i === 4 ? 'disk' : 'ring', [PI, 0.7, -0.5, 0, 0][i], [[0.5, 0, 0], [0.5, 0.02, 0], [0.7, 0.1, 0], [0, 0.6, 0], [0, -0.1, 0]][i], (b) => pour(D.still(b), tin(redo(O[i], m)))));
    D.chunk('core', 0, [0, 0.85, 0], (b) => { const T = on(b); T.add('steel', cyl(0.06, 0.06, 1.2, T.n(14)), '#a7adb6', { at: [0, 0.4, 0] }); coil(T, 0.12, 0.66, 0.94, 4, 0.024); washer(T, 0.94, 0.2, BRASS, 'brass'); top(T, 0.965, 1.05); });
    D.chunk('disk', 0, [0, -0.2, 0], (b) => { const T = on(b); // thước thép uốn tròn: vạch đen dài ngắn
      hoop(T, 0.74, 1.05, -0.21, -0.03, '#aab2bc', '#f4f7fa', 48); if (!T.L) for (let i = 0; i < 36; i++) T.add('cast', plate([[-0.007, 0], [0.007, 0], [0.007, i % 3 ? 0.06 : 0.12], [-0.007, i % 3 ? 0.06 : 0.12]], { y: 0, h: 0.008, bevel: 0.001, seg: 1 }), SOOT, { at: [0, -0.034, 0.86 + (i % 3 ? 0.06 : 0)], spin: i / 36 * TAU });
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, q = (r, da, y) => P(r, a + da, y), C = ['#d8a010', '#c81c1c', '#1c5ab8'][i % 3]; T.add('paint', tube([q(1.02, -0.2, 0.0), q(1.07, 0.06, 0.0)], 0.042, 1, 6), C); T.add('cloth', tusk([q(1.07, 0.06, 0), q(1.09, 0.1, 0), q(1.115, 0.15, 0)], (t) => 0.042 * (1 - t) + 0.003, (t) => 0.042 * (1 - t) + 0.003, 3, 6), '#e8c890'); T.add('clean', tube([q(1.005, -0.25, 0), q(1.02, -0.2, 0)], 0.044, 1, 7), '#e07080'); }
      pan(T, 'paint', 0.88, -0.2, '#3a0a04', '#8a2c14'); washer(T, -0.03, 0.72, '#6a4a10', 'brass', 0.03); tyre(T, 'chrome', 0.3, 0.56, 0.0, 0.06, '#cfd6de', { n: 24 }); });
    spindle(D, -0.5, 0.2);
  },
  // ═════ Đầu Lân: đầu lân ngồi trên mặt trống, vành là tang trống đóng đinh đồng, hai niền thép
  'dau-lan'(D) {
    D.blur = 0.8; D.keep = 0.62; const O = tap(OLD['dau-lan'], D), m = M4(0.78, -0.05, 0.36);
    O.slice(0, 7).forEach((f, i) => D.chunk(i === 3 ? 'core' : 'ring', [0, TAU / 3, TAU * 2 / 3, 0, 0, 0.05, PI][i], [[0.42, 0, 0], [0.42, 0, 0], [0.42, 0, 0], [0, 0.55, 0], [0.5, 0.35, 0], [0.6, 0, 0], [0.42, 0.35, 0]][i], (b) => pour(D.still(b), dim(tin(redo(f, m)), 0.85))));
    D.chunk('core', 0, [0, 0.8, 0], (b) => { const T = on(b); T.add('steel', cyl(0.065, 0.065, 0.9, T.n(14)), '#a7adb6', { at: [0, 0.7, 0] }); wing(T, 1.12, 1.05); });
    D.chunk('disk', 0, [0, -0.2, 0], (b) => { const T = on(b);
      T.add('paint', lathe([[0.94, -0.2], [1.02, -0.14], [1.045, -0.08], [1.02, -0.02], [0.94, 0.04]], T.n(56)), '#8a0a0c', { to: '#d8201c' }); for (const y of [-0.2, 0.04]) hoop(T, 0.8, 0.985, y - 0.025, y + 0.03, '#b8862a', '#ffe09a'); for (let i = 0; i < 14; i++) for (const y of [-0.145, -0.015]) ell(T, 'mill', P(1.015, (i + (y > -0.1 ? 0.5 : 0)) / 14 * TAU, y), [0.032, 0.032, 0.032], '#ffe49a', { w: 7, h: 4 });
      T.add('cloth', lathe([[0.86, 0.05], [0.3, 0.065]], T.n(44)), '#c8a878', { to: '#f0e0c0' }); pan(T, 'paint', 0.86, -0.2, '#4a0808', '#a81c18'); tyre(T, 'chrome', 0.28, 0.5, 0.06, 0.13, '#cfd6de', { n: 24 }); });
    spindle(D, -0.5, 0.2);
  },
  // ═════ Nồi Áp Suất: nồi ngồi trên kiềng bếp ga; vành gang đen, mười hai lưỡi lửa xanh
  'noi-ap-suat'(D) {
    D.blur = 0.5; D.keep = 0.8; seat(D, OLD['noi-ap-suat'], 6, M4(0.74, 0, 0.36)); mast(D, 0.9, 1.3, (T) => top(T, 1.28, 0.9));
    base(D, (T) => { hoop(T, 0.72, 1.02, -0.215, -0.06, '#2a2d33', '#8d95a0'); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; T.add('lamp', tusk([P(0.9, a, -0.06), P(0.94, a + 0.03, 0.02), P(0.93, a + 0.08, 0.1)], (t) => 0.05 * (1 - t) + 0.003, (t) => 0.05 * (1 - t) + 0.003, 5, 7), '#0a4ad8', { to: '#5ac8ff', wear: 0, glow: 0.16 }); } for (let i = 0; i < 4; i++) T.add('cast', plate([polar(0.4, i * H + 0.7), polar(1.0, i * H + 0.74), polar(1.0, i * H + 0.84), polar(0.4, i * H + 0.88)], { y: -0.06, h: 0.07, bevel: 0.012, seg: 1 }), '#1a1c20'); pan(T, 'cast', 0.84, -0.2, '#1a1c20', '#4a4e56'); tyre(T, 'chrome', 0.3, 0.6, -0.03, 0.05, '#cfd6de', { n: 28 }); });
  },
  // ═════ Cá Chép: cá cuộn quanh trục trong chậu thau đồng, sóng nước quay theo chậu
  'ca-chep'(D) {
    D.blur = 0.8; D.keep = 0.7; seat(D, OLD['ca-chep'], 7, M4(0.84, 0, 0.3), { spin: [5, 6] }); mast(D, -0.1, 0.95, (T) => { T.add('brass', lathe([[0.3, 0.2], [0.24, 0.5], [0.1, 0.62], [0.06, 0.62]], T.n(26)), BRASS); wing(T, 0.93, 1); });
    base(D, (T) => { T.add('mill', lathe([[0.84, -0.21], [0.98, -0.19], [1.0, -0.1], [1.03, -0.04]], T.n(56)), '#8a5a16', { to: '#e0b050' }); T.add('mill', torus(1.03, 0.045, T.n(8), T.n(56)), '#ffe09a', { at: [0, -0.02, 0] }); T.add('mill', lathe([[1.0, -0.02], [0.9, -0.1], [0.3, -0.1]], T.n(48)), '#b07a24'); pan(T, 'brass', 0.88, -0.2, '#5e3a10', '#b8863a'); });
  },
  // ═════ Hộp Hề: hộp nhạc lên dây; vành là trống nhạc bằng đồng cắm chốt, bánh răng dưới đáy
  'hop-he'(D) {
    D.blur = 0.95; D.keep = 0.45; seat(D, OLD['hop-he'], 6, M4(0.7, 0.02, 0.4)); 
    base(D, (T) => { tyre(T, 'mill', 0.72, 1.0, -0.2, 0.0, '#c08a2a', { to: '#ffe09a' }); for (let i = 0; i < 36; i++) T.add('mill', new THREE.ConeGeometry(0.022, 0.07, 5), '#f4f7fa', { rot: [0, 0, -H], at: [1.02, -0.165 + 0.044 * ((i * 7) % 4), 0], spin: i / 36 * TAU }); cut(T, (a) => 0.86 + 0.05 * (cos(a * 24) > 0 ? 1 : 0), 0.3, -0.27, 0.05, '#7f8994', { n: 96, bevel: 0.01 }); pan(T, 'paint', 0.8, -0.24, '#2a0a5a', '#7a3ad0'); tyre(T, 'chrome', 0.3, 0.6, -0.01, 0.07, '#cfd6de', { n: 28 }); });
  },
  // ═════ Máy Gắp: tủ kính trên bàn xoay; vành hồng gắn xu vàng và bóng đèn
  'may-gap'(D) {
    D.blur = 0.95; D.keep = 0.5; seat(D, OLD['may-gap'], 6, M4(0.72, 0, 0.38)); mast(D, 0.95, 1.22, (T) => top(T, 1.18, 1));
    base(D, (T) => { hoop(T, 0.72, 1.02, -0.215, -0.02, '#d8327e', '#ffd0e6'); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, p = P(0.93, a, 0.0); T.add('mill', cyl(0.115, 0.115, 0.035, T.n(18)), '#e0a82c', { at: p }); T.add('mill', torus(0.095, 0.012, 5, T.n(18)), '#fff0b0', { at: [p[0], 0.02, p[2]] }); ell(T, 'lamp', P(1.02, a + 0.314, -0.115), [0.04, 0.04, 0.04], '#38c8d8', { w: 8, h: 6 }); } pan(T, 'paint', 0.86, -0.2, '#0a5a6a', '#3ad0d8'); tyre(T, 'chrome', 0.3, 0.6, -0.02, 0.06, '#cfd6de', { n: 28 }); });
  },
  // ═════ Bánh Sinh Nhật: bánh trên khay xoay thợ bánh; vành thép lượn sóng, nến quanh trục
  'banh-sinh-nhat'(D) {
    D.blur = 0; seat(D, OLD['banh-sinh-nhat'], 6, M4(0.88, 0, 0.32)); mast(D, 0.6, 1.0, (T) => top(T, 0.92, 0.95));
    base(D, (T) => { cut(T, (a) => 1.02 + 0.045 * abs(cos(a * 9)), 0.3, -0.13, 0.12, '#dfe5eb', { n: 108, bevel: 0.03 }); hoop(T, 0.6, 0.92, -0.215, -0.13, '#8d95a0', '#eef2f6'); for (let i = 0; i < 18; i++) ell(T, 'mill', P(0.96, (i + 0.5) / 18 * TAU, 0.0), [0.03, 0.025, 0.03], '#ffd97a', { w: 7, h: 4 }); pan(T, 'enamel', 0.82, -0.2, '#a8386a', '#ffb0d0'); tyre(T, 'chrome', 0.3, 0.55, -0.01, 0.05, '#cfd6de', { n: 28 }); });
  },
  // ═════ Đồng Hồ Báo Thức: mặt đồng hồ ngửa nhìn bạn; vành khía như vành đồng xu, mười hai vạch giờ
  'dong-ho-bao-thuc'(D) {
    D.blur = 0.85; D.keep = 0.5; seat(D, OLD['dong-ho-bao-thuc'], 7, M4(0.84, 0.1, 0.32)); mast(D, 0.2, 0.98, (T) => top(T, 0.94, 1));
    base(D, (T) => { cut(T, (a) => 1.02 + 0.022 * cos(a * 60), 0.7, -0.2, 0.17, '#b8c0ca', { n: 180, bevel: 0.03 }); for (let i = 0; i < 12; i++) T.add('paint', plate([polar(0.82, i / 12 * TAU - 0.035), polar(0.97, i / 12 * TAU - 0.03), polar(0.97, i / 12 * TAU + 0.03), polar(0.82, i / 12 * TAU + 0.035)], { y: -0.04, h: 0.025, bevel: 0.004, seg: 1 }), i % 3 ? '#1a1c20' : '#c81c1c'); pan(T, 'enamel', 0.86, -0.2, '#7a0c10', '#e0382c'); tyre(T, 'chrome', 0.3, 0.6, -0.02, 0.06, '#cfd6de', { n: 28 }); });
  },
  // ═════ Thuồng Luồng: rắn sông cuộn quanh cọc neo; vành sắt quấn xích neo, sóng quay theo vành
  'thuong-luong'(D) {
    D.blur = 0.8; D.keep = 0.7; seat(D, OLD['thuong-luong'], 7, M4(0.78, 0, 0.36), { spin: [5, 6] }); mast(D, -0.1, 1.24, (T) => { T.add('cast', lathe([[0.36, 0.1], [0.2, 0.35], [0.16, 0.9], [0.24, 0.98], [0.24, 1.04], [0.06, 1.06]], T.n(26)), '#33363d', { to: '#6d737d' }); top(T, 1.05, 1); });
    base(D, (T) => { hoop(T, 0.74, 0.98, -0.215, -0.02, '#3f444c', '#aab2bc'); for (let i = 0; i < 20; i++) T.add('mill', torus(0.095, 0.03, 6, T.n(12)), i % 2 ? '#dfe5eb' : '#aab2bc', { rot: [i % 2 ? H : 0, 0, 0], at: [i % 2 ? 0.96 : 0.97, -0.1, 0], spin: i / 20 * TAU }); pan(T, 'cast', 0.84, -0.2, '#0a2a4a', '#2a6a9a'); });
  },
  // ═════ Nỏ Thần: nỏ gắn trên mặt trống đồng; vành đồng tám mũi tên chĩa ra
  'no-than'(D) {
    D.blur = 0.85; D.keep = 0.6; seat(D, OLD['no-than'], 4, M4(0.82, -0.08, 0.1)); mast(D, -0.1, 0.62, (T) => { washer(T, 0.02, 0.3, BRASS, 'brass', 0.05); top(T, 0.58, 1.2, BRASS); });
    base(D, (T) => { hoop(T, 0.62, 1.0, -0.215, -0.02, '#6a4a1c', '#e0b868'); T.add('brass', lathe([[1.0, -0.02], [0.1, 0.0]], T.n(48)), '#8a6426'); for (const r of [0.3, 0.5, 0.7, 0.86]) T.add('mill', torus(r, 0.014, 5, T.n(40)), '#ffe09a', { at: [0, 0.0, 0] }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; T.add('mill', plate([polar(0.96, a - 0.09), polar(1.14, a), polar(0.96, a + 0.09)], { y: -0.14, h: 0.05, bevel: 0.015, seg: 1 }), '#eef2f6'); } pan(T, 'brass', 0.86, -0.2, '#4a2e0c', '#a87a30'); });
  },
});
