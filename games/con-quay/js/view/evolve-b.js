// Hình lên đời của đĩa, khớp, mũi, bệ phóng trong parts-c.js: chạy sau khi dựng part gốc, mỗi bậc CỘNG thêm khối để bóng dáng nở ra.
// Chỗ được phép khi đã lắp: đĩa y -0.32..-0.13, r tới 0.94 (nằm dưới vòng); khớp y -0.50..-0.32, r tới 0.58; mũi y -0.73..-0.50, r tới 0.34 (điểm chạm sàn giữ nguyên).
import { THREE, plate, sector, cyl, box, ball, gem, torus, tube, horn, polar, lathe, DEG, TAU } from './kit.js';
const { sin, cos, PI, max, abs } = Math, HALF = PI / 2, GOLD = '#ffc53d';
const same = (w) => () => w, thin = (w, p = 0.7) => (t) => max(0.0015, w * (1 - t) ** p), fat = (w) => (t) => max(0.002, w * sin(PI * Math.min(1, t * 0.8 + 0.2)) ** 0.85);
/** Chép một khối n lần quanh trục. fn(i) trả độ sáng, hoặc bỏ trống. */
const ring = (b, n, a0, m, g, c, o = {}) => { for (let i = 0; i < n; i++) b.add(m, g, Array.isArray(c) ? c[i % c.length] : c, { ...o, spin: (a0 + i * 360 / n) * DEG }); };
const more = (b, fn) => { const p = b._anim; b.anim((t, st, dt) => { p?.(t, st, dt); fn(t, st || {}); }); };
const flat = (pts, y, h, bev = 0.01, holes = []) => plate(pts, { y, h, bevel: bev, seg: 1, holes });
const circ = (r, n = 24) => Array.from({ length: n }, (_, i) => polar(r, i / n * TAU));
/** Lưỡi liềm nằm ngang nhô khỏi mép đĩa: từ r0 ra r1, dài `a` độ, ngả theo chiều quay. */
const fin = (r0, r1, a, y, h) => { const o = [], n = 7; for (let i = 0; i <= n; i++) o.push(polar(r0 + (r1 - r0) * (i / n) ** 1.7, a * i / n * DEG)); for (let i = n; i >= 0; i--) o.push(polar(r0 - 0.03 + (r1 - r0) * 0.55 * (i / n) ** 2.6, a * i / n * DEG)); return flat(o, y, h, 0.008); };
const swordPts = (x, L, w) => [[x, -w], [x + L * 0.8, -w * 0.8], [x + L, 0], [x + L * 0.8, w * 0.8], [x, w]];

export const EVOLVE_B = {
  // ═════════════ ĐĨA
  'dia-goc'(b, t) { // tai vuông quanh mép, vành khắc số, rồi ba lưỡi truyền đời
    if (t > 0) ring(b, 6, 0, 'metal', flat([[0.72, -0.09], [0.83, -0.07], [0.83, 0.07], [0.72, 0.09]], -0.28, 0.1, 0.016), '#8fa0b6');
    if (t > 1) { ring(b, 6, 30, 'metal', flat([[0.72, -0.13], [0.86, -0.1], [0.875, 0], [0.86, 0.1], [0.72, 0.13]], -0.26, 0.07, 0.014), '#c7d1de'); ring(b, 6, 30, 'glow', box(0.012, 0.012, 0.12), '#ffd27a', { at: [0.8, -0.186, 0], k: 1.3 }); }
    if (t > 2) { ring(b, 3, 10, 'metal', fin(0.76, 0.94, 58, -0.245, 0.08), GOLD); ring(b, 3, 62, 'gloss', gem(0.05), '#35c8ff', { at: [0.84, -0.17, 0], scale: [1, 0.6, 1] }); }
  },
  'nhan-tinh-cau'(b, t) { // thêm vành mảnh ngoài cùng, mỗi vành một đàn mặt trăng
    if (t > 0) { b.add('metal', torus(0.835, 0.011, 5, 64), '#ffe0a0', { at: [0, -0.23, 0] }); ring(b, 3, 20, 'gloss', ball(0.045, 12, 8), ['#e8b36a', '#c9dcff', '#ff9a6a'], { at: [0.835, -0.23, 0] }); ring(b, 3, 20, 'metal', horn([[0.76, -0.23, 0], [0.8, -0.23, 0], [0.84, -0.23, 0]], same(0.012), same(0.012), 3, 5), '#cfd8e4'); }
    if (t > 1) { b.add('gloss', lathe([[0.8, -0.236], [0.89, -0.236], [0.89, -0.224], [0.8, -0.224], [0.8, -0.236]], 64), '#a8683a'); ring(b, 5, 0, 'gloss', ball(0.034, 10, 7), ['#7fd0ff', '#ffd9a0'], { at: [0.885, -0.215, 0] }); }
    if (t > 2) { b.add('glow', torus(0.93, 0.009, 5, 72), '#b98aff', { at: [0, -0.225, 0], rot: [0.03, 0, 0.03], k: 1.5 }); ring(b, 9, 14, 'glow', gem(0.026), ['#ffffff', '#ffd27a', '#b98aff'], { at: [0.92, -0.215, 0], k: 1.7 }); ring(b, 3, 80, 'metal', horn([[0.8, -0.2, -0.1], [0.9, -0.19, 0.02], [0.9, -0.2, 0.2]], fat(0.035), fat(0.016), 9, 6), GOLD); b.add('gloss', ball(0.075, 16, 10), '#5ab8ff', { at: [0.9, -0.22, 0], spin: 200 * DEG }); b.add('metal', torus(0.11, 0.01, 5, 28), '#ffe0a0', { at: [0.9, -0.22, 0], rot: [0.4, 0, 0.3], spin: 200 * DEG }); }
  },
  'dia-gang'(b, t) { // hai quai xách, bốn nòng pháo, tám mỏ neo gang và khe nung
    if (t > 0) for (const a of [0, 180]) b.add('matte', horn([[0.7, -0.24, -0.2], [0.88, -0.24, -0.14], [0.9, -0.24, 0], [0.88, -0.24, 0.14], [0.7, -0.24, 0.2]], same(0.036), same(0.036), 14, 7), '#6b6e78', { spin: a * DEG });
    if (t > 1) for (const a of [45, 135, 225, 315]) { b.add('metal', lathe([[0.001, 0], [0.055, 0], [0.062, 0.06], [0.05, 0.075], [0.05, 0.2], [0.066, 0.21], [0.066, 0.24], [0.036, 0.24], [0.034, 0.1], [0.001, 0.1]], 14).rotateZ(-HALF), '#33363e', { at: [0.67, -0.235, 0], spin: a * DEG }); b.add('metal', torus(0.06, 0.012, 5, 14).rotateZ(HALF), b.trim, { at: [0.78, -0.235, 0], spin: a * DEG }); }
    if (t > 2) { ring(b, 8, 22.5, 'matte', flat([[0.72, -0.07], [0.87, -0.05], [0.94, 0], [0.87, 0.05], [0.72, 0.07]], -0.32, 0.1, 0.02), '#4b4e57'); ring(b, 8, 0, 'glow', box(0.16, 0.01, 0.014), '#ff6a1a', { at: [0.64, -0.146, 0], k: 1.7 }); }
  },
  'dia-lech'(b, t) { // bên nặng mọc sừng trăng, rồi trăng máu, rồi vành nhật thực
    if (t > 0) for (const s of [-1, 1]) b.add('metal', horn([[0.66, -0.25, 0.32 * s], [0.78, -0.25, 0.34 * s], [0.86, -0.25, 0.2 * s], [0.88, -0.25, 0.03 * s]], (u) => 0.012 + 0.05 * sin(PI * u), same(0.026), 10, 7), '#dfe9ef');
    if (t > 1) { b.add('gloss', ball(0.1, 16, 10), '#d8101e', { at: [0.8, -0.2, 0], scale: [1, 0.55, 1] }); b.add('metal', torus(0.108, 0.015, 6, 26), b.trim, { at: [0.8, -0.2, 0] }); for (const s of [-1, 1]) b.add('gloss', fin(0.74, 0.88, 42 * s, -0.3, 0.05), '#0f7f6a', { spin: 34 * s * DEG }); }
    if (t > 2) { for (let i = -5; i <= 5; i++) b.add('glow', new THREE.ConeGeometry(0.02, 0.13 - abs(i) * 0.007, 4).rotateZ(-HALF), i % 2 ? '#ff5a4a' : '#8dffd8', { at: [0.88, -0.235, 0], spin: i * 15 * DEG, k: 1.6 }); b.add('gloss', ball(0.085, 14, 9), '#0b0c12', { at: [0.8, -0.165, 0], scale: [1, 0.5, 1] }); }
  },
  'dia-nuoc'(b, t) { // sóng bạc đầu quanh mép, cánh sen hồng, rồi sóng cuộn ngậm ngọc
    if (t > 0) ring(b, 6, 0, 'gloss', horn([[0.74, -0.26, -0.13], [0.82, -0.2, -0.03], [0.84, -0.155, 0.07], [0.79, -0.16, 0.11]], fat(0.038), fat(0.018), 9, 6), ['#1c86d8', '#5cc8ff']);
    if (t > 1) { ring(b, 8, 22, 'gloss', horn([[0.72, -0.29, 0], [0.82, -0.27, 0], [0.89, -0.2, 0]], fat(0.085), fat(0.016), 8, 7), '#ff7ab8', { to: '#ffe0f0', axis: 'r' }); ring(b, 4, 0, 'gloss', ball(0.026, 8, 6), '#ffd23a', { at: [0.7, -0.145, 0] }); }
    if (t > 2) { ring(b, 4, 45, 'gloss', horn([[0.76, -0.28, -0.24], [0.9, -0.24, -0.12], [0.94, -0.19, 0.04], [0.88, -0.16, 0.13], [0.82, -0.18, 0.09]], fat(0.055), fat(0.03), 14, 7), '#0f5fc0', { to: '#d8f6ff', axis: 'y' }); ring(b, 4, 51, 'glow', ball(0.035, 12, 8), '#fff6d8', { at: [0.855, -0.185, 0], k: 1.3 }); }
  },
  'dia-than'(b, t) { // cột sóng âm quanh mép, ba loa kèn, rồi vành vàng với nốt nhạc
    if (t > 0) for (let i = 0; i < 24; i++) b.add('metal', box(0.05 + 0.05 * abs(sin(i * 1.7)), 0.05, 0.045, 0.006), i % 3 ? '#8a5af0' : b.trim, { at: [0.795 + 0.022 * abs(sin(i * 1.7)), -0.27, 0], spin: i * 15 * DEG });
    if (t > 1) for (const a of [90, 200, 320]) { b.add('metal', lathe([[0.02, 0], [0.025, 0.08], [0.05, 0.14], [0.095, 0.18], [0.085, 0.182], [0.02, 0.1]], 16).rotateZ(-HALF), '#ffb52a', { at: [0.72, -0.235, 0], spin: a * DEG }); b.add('gloss', cyl(0.04, 0.04, 0.012, 12).rotateZ(HALF), '#ff4a14', { at: [0.86, -0.235, 0], spin: a * DEG }); }
    if (t > 2) { b.add('metal', torus(0.915, 0.013, 6, 72), GOLD, { at: [0, -0.25, 0] }); ring(b, 6, 20, 'metal', horn([[0.78, -0.27, 0], [0.86, -0.265, 0.03], [0.915, -0.25, 0]], same(0.014), same(0.014), 5, 5), GOLD); ring(b, 6, 50, 'gloss', ball(0.036, 10, 7).scale(1.3, 0.7, 1), '#ff5ad0', { at: [0.88, -0.2, 0] }); ring(b, 6, 50, 'gloss', box(0.012, 0.012, 0.12), '#ff5ad0', { at: [0.92, -0.19, 0.06] }); }
  },
  'coi-xay'(b, t) { // tay quay gỗ bốn phía, răng đá, rồi sáu lưỡi đá khắc rune
    if (t > 0) ring(b, 3, 114, 'matte', horn([[0.6, -0.2, 0], [0.76, -0.21, 0.01], [0.87, -0.2, 0.0]], (u) => 0.036 + 0.01 * u, same(0.028), 6, 8), '#a5642c');
    if (t > 1) { ring(b, 10, 6, 'matte', flat([[0.72, -0.08], [0.85, -0.06], [0.86, 0.05], [0.72, 0.08]], -0.32, 0.085, 0.02), ['#77797c', '#8f8d84']); b.add('metal', torus(0.79, 0.012, 5, 52), b.trim, { at: [0, -0.23, 0] }); }
    if (t > 2) { ring(b, 6, 24, 'matte', fin(0.75, 0.94, 40, -0.26, 0.08), '#a9a69a'); ring(b, 6, 44, 'glow', box(0.1, 0.01, 0.018), '#ffce5a', { at: [0.83, -0.176, 0], k: 1.7 }); ring(b, 6, 14, 'glow', torus(0.03, 0.007, 4, 12), '#ffce5a', { at: [0.8, -0.23, 0], k: 1.5 }); }
  },
  'dia-song-sinh'(b, t) { // càng thu điện, cặp cực đối nhau, rồi hai vầng âm dương
    if (t > 0) { ring(b, 6, 30, 'metal', horn([[0.7, -0.2, -0.04], [0.8, -0.19, 0], [0.85, -0.215, 0.05]], thin(0.03, 0.5), thin(0.02, 0.5), 6, 6), '#7ad4ff'); ring(b, 6, 0, 'metal', horn([[0.7, -0.29, 0.04], [0.8, -0.3, 0], [0.85, -0.27, -0.05]], thin(0.03, 0.5), thin(0.02, 0.5), 6, 6), '#ffc833'); }
    if (t > 1) ring(b, 4, 45, 'metal', cyl(0.045, 0.04, 0.14, 12), ['#ff4a3a', '#2a7bff'], { at: [0.84, -0.235, 0] }), ring(b, 4, 45, 'glow', torus(0.05, 0.01, 5, 16), '#dff6ff', { at: [0.84, -0.235, 0], k: 1.8 });
    if (t > 2) for (const s of [0, 1]) { b.add('gloss', flat([...Array.from({ length: 15 }, (_, i) => polar(0.94, (-58 + i * 8.3) * DEG)), ...Array.from({ length: 13 }, (_, i) => { const u = 1 - i / 12; return polar(0.76 + 0.17 * abs(u * 2 - 1) ** 2, (-56 + u * 112) * DEG); })], -0.265, 0.06, 0.014), s ? '#f6faff' : '#15182a', { spin: s * PI }); b.add('glow', ball(0.034, 12, 8), s ? '#2a7bff' : '#dff6ff', { at: [0.85, -0.2, 0], spin: s * PI, k: 1.7 }); }
  },

  // ═════════════ KHỚP
  'khop-goc'(b, t) { // giáp thép bọc giữa ba ngàm, ngàm phụ, rồi vấu vàng của thợ cả
    if (t > 0) ring(b, 3, 67, 'metal', sector(0.3, 0.45, -18 * DEG, 18 * DEG, { y: -0.47, h: 0.12, bevel: 0.016, seg: 1, n: 6 }), '#aab5c4');
    if (t > 1) { ring(b, 6, 7, 'metal', flat([[0.4, -0.05], [0.49, -0.035], [0.5, 0.035], [0.4, 0.05]], -0.44, 0.075, 0.012), '#6d7a8e'); ring(b, 6, 7, 'metal', cyl(0.02, 0.018, 0.02, 6), b.trim, { at: [0.455, -0.36, 0] }); }
    if (t > 2) { b.add('metal', torus(0.5, 0.014, 6, 48), GOLD, { at: [0, -0.4, 0] }); ring(b, 3, 7, 'metal', horn([[0.44, -0.43, -0.06], [0.54, -0.41, 0], [0.56, -0.37, 0.08]], thin(0.05, 0.5), thin(0.035, 0.5), 7, 7), GOLD); }
  },
  'khop-lun'(b, t) { // chuông đai, bốn bàn chân bè, rồi đai vô địch
    if (t > 0) ring(b, 4, 0, 'metal', lathe([[0.05, -0.05], [0.046, -0.02], [0.03, 0.03], [0.001, 0.04]], 12), GOLD, { at: [0.44, -0.42, 0] });
    if (t > 1) ring(b, 4, 45, 'matte', horn([[0.36, -0.44, 0], [0.46, -0.45, 0], [0.52, -0.475, 0]], (u) => 0.07 + 0.01 * u, (u) => 0.045 - 0.02 * u, 6, 8), '#c98a5a');
    if (t > 2) { ring(b, 4, 0, 'metal', flat([[0.42, -0.12], [0.5, -0.1], [0.56, 0], [0.5, 0.1], [0.42, 0.12]], -0.385, 0.05, 0.014), GOLD); ring(b, 4, 0, 'gloss', gem(0.04), '#e0202a', { at: [0.49, -0.33, 0], scale: [1, 0.5, 1] }); }
  },
  'khop-ca-kheo'(b, t) { // guốc bịt đồng, cờ hội, rồi ba chân tre dài nữa
    if (t > 0) ring(b, 3, 0, 'metal', lathe([[0.001, -0.03], [0.07, -0.03], [0.06, 0.02], [0.046, 0.035], [0.001, 0.035]], 12), '#e0a050', { at: [0.42, -0.455, 0] });
    if (t > 1) for (const a of [60, 180, 300]) { b.add('gloss', horn([[0.12, -0.36, 0], [0.32, -0.35, 0], [0.5, -0.36, 0]], same(0.012), same(0.012), 5, 5), '#d6cf5c', { spin: a * DEG }); b.add('gloss', flat([[0.3, 0], [0.5, 0.01], [0.44, 0.06], [0.5, 0.13], [0.3, 0.14]], -0.362, 0.012, 0.003), ['#e0202a', '#ffc53d', '#2fae5a'][(a - 60) / 120], { spin: a * DEG }); }
    if (t > 2) for (const a of [30, 150, 270]) { b.add('gloss', horn([[0.14, -0.35, 0], [0.36, -0.42, 0], [0.56, -0.48, 0]], (u) => 0.03 + 0.005 * abs(sin(u * 9)), (u) => 0.03 + 0.005 * abs(sin(u * 9)), 14, 8), '#a8d04a', { spin: a * DEG }); b.add('metal', torus(0.038, 0.012, 5, 12), GOLD, { rot: [0, 0, 1.25], at: [0.5, -0.462, 0], spin: a * DEG }); }
  },
  'khop-chin-chot'(b, t) { // mũ chốt vàng, tường thành chín ô, rồi chín tia cổng trời
    if (t > 0) ring(b, 9, 0, 'metal', cyl(0.03, 0.024, 0.06, 8).rotateZ(-HALF), '#ffe08a', { at: [0.46, -0.41, 0] });
    if (t > 1) { ring(b, 9, 20, 'metal', box(0.07, 0.11, 0.12, 0.014), '#7d8ba0', { at: [0.43, -0.425, 0] }); b.add('metal', torus(0.47, 0.012, 5, 44), b.trim, { at: [0, -0.475, 0] }); }
    if (t > 2) { ring(b, 9, 20, 'metal', flat([[0.46, -0.04], [0.53, -0.02], [0.58, 0], [0.53, 0.02], [0.46, 0.04]], -0.43, 0.04, 0.01), GOLD); ring(b, 9, 0, 'glow', gem(0.02), '#fff0b0', { at: [0.505, -0.41, 0], k: 1.8 }); }
  },
  'khop-tu-siet'(b, t) { // cờ lê thứ hai ở mép, vành đai ốc ngoài, rồi sáu miệng cờ lê xoè ra
    const jaw = [[0.32, -0.022], [0.4, -0.022], [0.43, -0.055], [0.49, -0.055], [0.47, -0.02], [0.445, 0], [0.47, 0.02], [0.49, 0.055], [0.43, 0.055], [0.4, 0.022], [0.32, 0.022]];
    if (t > 0) ring(b, 2, 30, 'gloss', flat(jaw, -0.4, 0.035, 0.008), '#ff4b22');
    if (t > 1) { b.add('metal', plate(Array.from({ length: 6 }, (_, i) => polar(0.46, i * 60 * DEG)), { y: -0.495, h: 0.05, bevel: 0.014, seg: 1, holes: [Array.from({ length: 24 }, (_, i) => polar(0.32, i * 15 * DEG))] }), '#8f9bab'); ring(b, 6, 0, 'metal', cyl(0.028, 0.024, 0.03, 6), b.trim, { at: [0.41, -0.435, 0] }); }
    if (t > 2) { ring(b, 6, 30, 'metal', flat(jaw.map(([x, z]) => [x + 0.09, z * 1.1]), -0.475, 0.045, 0.01), GOLD); b.add('glow', torus(0.37, 0.009, 5, 36), '#ffb63a', { at: [0, -0.44, 0], k: 1.6 }); }
  },
  'khop-ve-sau'(b, t) { // cánh dài hơn, thêm cặp cánh trên, rồi bộ cánh vàng ròng
    const wing = (s, k, y, c, g) => { const W = [[0.1, -0.14], [0.26, -0.2], [0.42, -0.12], [0.5, 0.08], [0.42, 0.24], [0.28, 0.2], [0.14, 0.03]].map(([x, z]) => [x * s * k, z * k]); if (s < 0) W.reverse(); b.add(g, flat(W, y, 0.012, 0.004), c); b.add('metal', tube(W.map(([x, z]) => [x, y + 0.012, z]), 0.008, 30, 5, true), t > 2 ? GOLD : '#8a4a10'); for (const q of [[0.34, -0.02], [0.4, 0.12]]) b.add('metal', tube([[0.1 * s * k, y + 0.013, -0.08 * k], [q[0] * 0.6 * s * k, y + 0.013, q[1] * 0.5 * k], [q[0] * s * 1.1 * k, y + 0.013, q[1] * 1.1 * k]], 0.005, 6, 4), t > 2 ? GOLD : '#c9791c'); };
    if (t > 0) for (const s of [-1, 1]) wing(s, 1, -0.345, '#ffb84a', 'glass');
    if (t > 1) for (const s of [-1, 1]) { b.add('gloss', horn([[0.1 * s, -0.42, 0.1], [0.26 * s, -0.42, 0.24], [0.3 * s, -0.43, 0.42]], fat(0.06), fat(0.012), 9, 6), '#e8780a'); b.add('metal', horn([[0.05 * s, -0.36, -0.32], [0.12 * s, -0.34, -0.42], [0.22 * s, -0.35, -0.47]], thin(0.013), thin(0.013), 7, 5), b.trim); }
    if (t > 2) { for (const s of [-1, 1]) { wing(s, 1.14, -0.372, '#ffd45c', 'metal'); b.add('glow', ball(0.022, 10, 7), '#c46bff', { at: [0.46 * s, -0.345, 0.12], k: 1.8 }); } ring(b, 1, -90, 'metal', horn([[0.28, -0.35, 0], [0.38, -0.33, 0], [0.47, -0.345, 0]], thin(0.05, 0.6), thin(0.03, 0.6), 6, 7), GOLD); }
  },
  'khop-giam-chan'(b, t) { // thêm phuộc quanh thân, càng thép, rồi bánh gai địa hình
    if (t > 0) for (const a of [120, 240]) { b.add('metal', cyl(0.028, 0.028, 0.16, 10), '#f1f6fb', { at: [0.41, -0.41, 0], spin: a * DEG }); b.add('metal', tube(Array.from({ length: 25 }, (_, i) => [0.41 + 0.048 * cos(i * 1.05), -0.48 + i * 0.0058, 0.048 * sin(i * 1.05)]), 0.012, 44, 5), '#ff5a2a', { spin: a * DEG }); for (const y of [-0.34, -0.485]) b.add('metal', box(0.2, 0.02, 0.05, 0.006), '#2c3340', { at: [0.34, y, 0], spin: a * DEG }); }
    if (t > 1) ring(b, 4, 45, 'metal', horn([[0.2, -0.34, 0], [0.38, -0.35, 0], [0.5, -0.43, 0]], (u) => 0.04 - 0.012 * u, same(0.024), 8, 7), '#d6202a');
    if (t > 2) ring(b, 4, 45, 'matte', torus(0.045, 0.03, 7, 14).rotateX(HALF), '#1d2026', { at: [0.505, -0.43, 0] }), ring(b, 4, 45, 'metal', cyl(0.03, 0.03, 0.07, 8).rotateX(HALF), GOLD, { at: [0.505, -0.43, 0] }), b.add('metal', torus(0.5, 0.01, 5, 44), b.trim, { at: [0, -0.375, 0] });
  },

  // ═════════════ MŨI
  'mui-goc'(b, t) { // bi ve kẹp quanh cổ, vòng pha lê, rồi ngôi sao sáu cánh
    if (t > 0) ring(b, 5, 0, 'gloss', ball(0.034, 12, 8), ['#ff3a2a', '#ffc21e', '#2a8cff', '#25c46a', '#b04bff'], { at: [0.235, -0.525, 0] });
    if (t > 1) ring(b, 8, 20, 'glass', gem(0.05), '#bff0ff', { at: [0.225, -0.585, 0], scale: [0.7, 1.4, 0.7], rot: [0, 0, 0.5] });
    if (t > 2) { ring(b, 6, 0, 'metal', flat([[0.2, -0.05], [0.29, -0.02], [0.335, 0], [0.29, 0.02], [0.2, 0.05]], -0.55, 0.03, 0.009), GOLD); ring(b, 6, 0, 'glow', gem(0.018), '#fff2b0', { at: [0.3, -0.512, 0], k: 1.9 }); }
  },
  'mui-phang'(b, t) { // vây trượt, váy thép, rồi bốn lưỡi ủi
    if (t > 0) ring(b, 4, 45, 'metal', flat([[0.16, -0.02], [0.25, -0.03], [0.26, 0.03], [0.16, 0.02]], -0.7, 0.15, 0.008), '#ffd9c8');
    if (t > 1) { b.add('metal', lathe([[0.2, -0.665], [0.26, -0.7], [0.27, -0.69], [0.205, -0.64]], 28), '#aab5c4'); ring(b, 8, 0, 'metal', cyl(0.014, 0.012, 0.016, 6), b.trim, { at: [0.235, -0.665, 0] }); }
    if (t > 2) ring(b, 4, 0, 'metal', sector(0.285, 0.33, -30 * DEG, 30 * DEG, { y: -0.725, h: 0.11, bevel: 0.01, seg: 1, n: 7 }), GOLD), ring(b, 4, 0, 'metal', box(0.13, 0.03, 0.04, 0.006), '#5c6878', { at: [0.24, -0.63, 0] });
  },
  'mui-kim'(b, t) { // ống chỉ màu, hoa thêu nở to, rồi bó kim châm toả quanh
    if (t > 0) for (let i = 0; i < 4; i++) b.add('gloss', torus(0.075 - i * 0.004, 0.012, 6, 20), i % 2 ? '#ff5a8a' : '#e8163c', { at: [0, -0.6 + i * 0.018, 0] }); if (t > 0) ring(b, 3, 0, 'gloss', lathe([[0.001, -0.045], [0.04, -0.045], [0.04, -0.034], [0.03, -0.03], [0.03, 0.03], [0.04, 0.034], [0.04, 0.045], [0.001, 0.045]], 14), ['#e8163c', '#2a8cff', '#ffc21e'], { at: [0.2, -0.55, 0] });
    if (t > 1) ring(b, 6, 30, 'gloss', horn([[0.09, -0.52, 0], [0.2, -0.53, 0], [0.275, -0.565, 0]], fat(0.055), fat(0.012), 8, 7), '#ff4a7a', { to: '#ffd0dc', axis: 'r' });
    if (t > 2) { ring(b, 6, 0, 'metal', horn([[0.12, -0.52, 0], [0.24, -0.6, 0], [0.3, -0.71, 0]], thin(0.014, 0.5), thin(0.014, 0.5), 6, 6), '#f4f8fc'); ring(b, 6, 0, 'metal', torus(0.016, 0.006, 5, 10).rotateX(HALF), GOLD, { at: [0.185, -0.545, 0] }); }
  },
  'mui-bi'(b, t) { // vành ổ đồng, bốn bi con, rồi bốn vuốt rồng ngậm ngọc
    if (t > 0) b.add('metal', lathe([[0.215, -0.575], [0.265, -0.565], [0.27, -0.535], [0.24, -0.515], [0.2, -0.51]], 32), '#d98a3a');
    if (t > 1) { ring(b, 4, 45, 'metal', ball(0.05, 14, 10), '#eef4fa', { at: [0.245, -0.6, 0] }); ring(b, 4, 45, 'metal', torus(0.052, 0.009, 5, 16), b.trim, { at: [0.245, -0.58, 0] }); }
    if (t > 2) { ring(b, 4, 0, 'metal', horn([[0.2, -0.52, 0], [0.31, -0.55, 0], [0.32, -0.64, 0], [0.23, -0.7, 0]], thin(0.036, 0.6), thin(0.03, 0.6), 11, 7), GOLD); ring(b, 4, 0, 'glow', ball(0.02, 9, 7), '#ff8a2a', { at: [0.315, -0.55, 0], k: 1.8 }); }
  },
  'mui-cao-su'(b, t) { // gai to, lốp kép, rồi vây lửa cháy đường
    if (t > 0) ring(b, 9, 0, 'matte', box(0.05, 0.11, 0.045, 0.01), '#8c0a10', { at: [0.225, -0.65, 0], rot: [0.35, 0, 0] });
    if (t > 1) { b.add('matte', torus(0.235, 0.034, 8, 32), '#2a2226', { at: [0, -0.6, 0] }); b.add('gloss', torus(0.235, 0.008, 5, 32), '#ffffff', { at: [0, -0.566, 0] }); }
    if (t > 2) { ring(b, 7, 10, 'glow', horn([[0.22, -0.66, 0], [0.29, -0.64, 0.05], [0.335, -0.59, 0.14]], fat(0.032), fat(0.02), 7, 6), '#ff3a08', { to: '#ffd25a', axis: 'r', k: 1.5 }); b.add('metal', torus(0.21, 0.012, 5, 30), GOLD, { at: [0, -0.545, 0] }); }
  },
  'mui-banh-rang'(b, t) { // bánh răng đồng tầng trên, ba bánh phụ, rồi vành răng đầu máy
    const g = (n, r0, r1) => { const o = []; for (let i = 0; i < n; i++) for (const [u, r] of [[0, r0], [0.3, r0], [0.4, r1], [0.8, r1], [0.9, r0]]) o.push(polar(r, (i + u) / n * TAU)); return o; };
    const s = b.sub();
    if (t > 0) s.add('metal', flat(g(16, 0.235, 0.275), -0.59, 0.035, 0.006, [circ(0.2)]), '#ffc56a'), ring(s, 4, 0, 'metal', box(0.12, 0.02, 0.03, 0.005), '#c98a2e', { at: [0.15, -0.575, 0] });
    if (t > 1) { ring(b, 3, 0, 'metal', flat(g(8, 0.045, 0.065).map(([x, z]) => [x + 0.245, z]), -0.62, 0.05, 0.006), '#8d97a6'); ring(b, 3, 0, 'metal', cyl(0.018, 0.018, 0.08, 8), b.trim, { at: [0.245, -0.595, 0] }); }
    if (t > 2) { b.add('metal', flat(g(12, 0.3, 0.34), -0.545, 0.03, 0.005, [circ(0.275)]), GOLD); ring(b, 6, 15, 'metal', horn([[0.11, -0.51, 0], [0.2, -0.515, 0.02], [0.285, -0.53, 0]], same(0.016), same(0.012), 5, 5), GOLD); b.add('glow', torus(0.18, 0.008, 5, 28), '#7fdcff', { at: [0, -0.672, 0], k: 1.7 }); }
    if (t > 0) more(b, (q) => { s.group.rotation.y = q * 1.6; });
  },
  'mui-bang'(b, t) { // hai lưỡi phụ, mào băng, rồi cánh băng xoè
    if (t > 0) for (const s of [-1, 1]) b.add('glass', horn([[-0.17, -0.6, 0.075 * s], [-0.08, -0.7, 0.085 * s], [0.08, -0.7, 0.085 * s], [0.2, -0.6, 0.07 * s]], same(0.012), fat(0.045), 12, 6), '#5cd0ff');
    if (t > 1) for (let i = 0; i < 5; i++) b.add('glass', gem(0.055 - abs(i - 2) * 0.006), '#c8f6ff', { at: [-0.2 - abs(i - 2) * 0.004, -0.54, (i - 2) * 0.062], scale: [0.7, 1.3, 0.6], rot: [0, 0, 0.75] });
    if (t > 2) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add('gloss', horn([[0.08 - i * 0.07, -0.545, 0.08 * s], [0.02 - i * 0.08, -0.54 + i * 0.01, 0.22 * s], [-0.07 - i * 0.075, -0.53 + i * 0.012, (0.33 - i * 0.04) * s]], fat(0.036), fat(0.012), 8, 6), '#6fdcff', { to: '#ffffff', axis: 'z' });
  },
  'mui-bien-hinh'(b, t) { // lưỡi gập, đài sáu cánh, rồi cánh dài có mắt sáng
    if (t > 0) ring(b, 3, 0, 'metal', flat([[0.17, -0.05], [0.26, -0.035], [0.29, 0.02], [0.17, 0.05]], -0.545, 0.03, 0.008), '#8a6fd0');
    if (t > 1) ring(b, 6, 30, 'metal', horn([[0.19, -0.53, 0], [0.27, -0.56, 0], [0.285, -0.63, 0]], fat(0.05), fat(0.014), 8, 7), '#6a4f9c');
    if (t > 2) { ring(b, 6, 0, 'metal', horn([[0.18, -0.52, 0], [0.29, -0.525, 0.03], [0.34, -0.57, 0.09]], thin(0.045, 0.5), thin(0.018, 0.5), 8, 7), GOLD); ring(b, 6, 30, 'glow', gem(0.022), '#e06bff', { at: [0.28, -0.575, 0], k: 2 }); }
  },

  // ═════════════ BỆ PHÓNG
  'day-keo'(b, t) { // bánh răng thép bên hông, tay kéo thứ hai, rồi động cơ có ống xả
    if (t > 0) { const o = []; for (let i = 0; i < 14; i++) for (const [u, r] of [[0, 0.2], [0.4, 0.2], [0.5, 0.26], [0.9, 0.26]]) o.push(polar(r, (i + u) / 14 * TAU)); b.add('metal', flat(o, 0.44, 0.05, 0.01), '#c8d2de', { at: [-0.15, 0, 0] }); b.add('metal', cyl(0.09, 0.07, 0.1, 6), b.trim, { at: [-0.15, 0.52, 0] }); }
    if (t > 1) { b.add('gloss', box(0.9, 0.06, 0.07, 0.015), '#ffa838', { at: [-0.55, 0.155, -0.33] }); b.add('gloss', torus(0.17, 0.045, 9, 26), '#ff9a2e', { at: [-1.12, 0.155, -0.33] }); b.add('gloss', box(0.5, 0.17, 0.16, 0.03), '#3a4352', { at: [-0.15, 0.155, -0.33] }); }
    if (t > 2) { b.add('metal', cyl(0.2, 0.2, 0.42, 20).rotateX(HALF), '#d6202a', { at: [-0.15, 0.72, 0] }); for (let i = 0; i < 5; i++) b.add('metal', cyl(0.235, 0.235, 0.02, 20).rotateX(HALF), '#8d99aa', { at: [-0.15, 0.72, -0.16 + i * 0.08] }); for (const s of [-1, 1]) { b.add('metal', tube([[-0.3, 0.72, 0.12 * s], [-0.55, 0.78, 0.16 * s], [-0.75, 0.95, 0.18 * s]], 0.045, 14, 8), '#dfe6ee'); b.add('glow', horn([[-0.75, 0.95, 0.18 * s], [-0.84, 1.05, 0.19 * s], [-0.88, 1.2, 0.2 * s]], fat(0.055), fat(0.055), 7, 6), '#ff4a0c', { to: '#ffd25a', axis: 'y', k: 1.7 }); } }
  },
  'kiem-phong'(b, t) { // vây gió, hai kiếm con kề bên, rồi mũi kiếm ánh sáng xẻ trời
    if (t > 0) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) b.add('gloss', horn([[-0.1 + i * 0.3, 0.02, 0.1 * s], [0.0 + i * 0.3, 0.06, 0.24 * s], [-0.12 + i * 0.3, 0.1, 0.36 * s]], fat(0.06), fat(0.014), 9, 6), '#3fe0b0', { to: '#eafff6', axis: 'z' });
    if (t > 1) for (const s of [-1, 1]) { b.add('metal', flat(swordPts(-0.1, 0.95, 0.06), -0.02, 0.04, 0.012), '#e8f2ff', { at: [-0.2, 0, 0.42 * s], rot: [0, -0.16 * s, 0] }); b.add('glow', box(0.7, 0.01, 0.02), '#5ef0ff', { at: [0.1, 0.026, 0.44 * s], rot: [0, -0.16 * s, 0], k: 1.5 }); b.add('metal', box(0.05, 0.09, 0.2, 0.015), b.trim, { at: [-0.31, 0, 0.41 * s] }); }
    if (t > 2) { b.add('glow', flat([[0.62, -0.16], [1.0, -0.12], [1.42, 0], [1.0, 0.12], [0.62, 0.16], [0.82, 0]], -0.012, 0.024, 0), '#8ffbff', { k: 1.5 }); for (const s of [-1, 1]) b.add('metal', horn([[-0.42, 0.03, 0.2 * s], [-0.5, 0.08, 0.5 * s], [-0.34, 0.12, 0.74 * s]], fat(0.075), fat(0.02), 11, 7), GOLD); }
  },
  'may-mai'(b, t) { // đá mài thứ hai ở đuôi, tay cầm và khung chắn, rồi vầng sao lửa
    if (t > 0) { b.add('matte', cyl(0.3, 0.3, 0.05, 32), '#6a4438', { at: [-0.62, -0.26, 0] }); b.add('glow', torus(0.3, 0.012, 5, 36), '#ff9a2a', { at: [-0.62, -0.26, 0], k: 1.6 }); b.add('metal', cyl(0.06, 0.08, 0.16, 8), '#c6cfda', { at: [-0.62, -0.19, 0] }); }
    if (t > 1) { b.add('metal', tube([[-0.8, 0.12, 0], [-0.7, 0.42, 0], [0.1, 0.5, 0], [0.42, 0.42, 0], [0.42, 0.18, 0]], 0.04, 30, 8), '#ffb21e'); for (const x of [-0.45, -0.2, 0.02]) b.add('matte', torus(0.055, 0.018, 6, 16).rotateZ(HALF), '#20242c', { at: [x, 0.475 + x * 0.03, 0] }); b.add('gloss', box(0.3, 0.2, 0.26, 0.04), '#2a62d0', { at: [-1.02, 0.06, 0] }); }
    if (t > 2) { for (let i = 0; i < 12; i++) b.add('glow', horn([[0.46, 0, 0], [0.6, 0.02, 0.05], [0.72 - (i % 2) * 0.1, 0, 0.12]], thin(0.03, 0.6), thin(0.02, 0.6), 5, 5), i % 2 ? '#ff5a14' : '#ffe08a', { rot: [0, i * TAU / 12, 0], at: [0.42, -0.31, 0], k: 1.7 }); b.add('metal', torus(0.52, 0.02, 6, 44), GOLD, { at: [0.42, -0.25, 0] }); }
  },
  'na-thun'(b, t) { // thêm cuộn thun và lá ổi, chạc thứ ba, rồi hai đầu chạc hoá rồng
    if (t > 0) for (const [x, y] of [[-0.44, 0.5], [0.44, 0.48]]) { for (let j = 0; j < 3; j++) b.add('gloss', torus(0.12, 0.026, 6, 20), j % 2 ? '#ffc53d' : '#e0141e', { at: [x, y - j * 0.05, 0] }); b.add('gloss', horn([[x, y - 0.2, 0.05], [x * 1.35, y - 0.12, 0.1], [x * 1.65, y - 0.2, 0.12]], fat(0.085), fat(0.014), 9, 7), '#5fbf3a'); }
    if (t > 1) { b.add('matte', horn([[0, -0.15, 0], [0, 0.2, -0.16], [0, 0.6, -0.2], [0, 1.02, -0.14]], (u) => 0.105 - 0.03 * u + 0.008 * sin(u * 12), (u) => 0.105 - 0.03 * u, 14, 9), '#9a6230'); b.add('metal', torus(0.095, 0.024, 6, 20), b.trim, { at: [0, 0.86, -0.17] }); for (const s of [-1, 1]) b.add('gloss', horn([[0.02 * s, 0.86, -0.1], [0.06 * s, 0.62, 0.24], [0.08 * s, 0.4, 0.6]], same(0.024), same(0.024), 8, 6), '#ff2a34'); }
    if (t > 2) for (const [x, y] of [[-0.47, 0.88], [0.48, 0.84]]) { const s = Math.sign(x); b.add('metal', horn([[x, y - 0.05, 0], [x, y + 0.1, 0.02], [x + 0.04 * s, y + 0.16, 0.14], [x + 0.05 * s, y + 0.12, 0.3]], (u) => 0.1 - 0.05 * u, (u) => 0.095 - 0.05 * u, 12, 9), '#ffb52a'); for (const e of [-1, 1]) { b.add('metal', horn([[x + 0.05 * e, y + 0.16, 0.04], [x + 0.09 * e, y + 0.28, -0.04], [x + 0.08 * e, y + 0.4, -0.18]], thin(0.03), thin(0.03), 8, 6), '#fff0b8'); b.add('glow', ball(0.022, 8, 6), '#ff3a1a', { at: [x + 0.03 * s + 0.06 * e, y + 0.18, 0.14], k: 2 }); } }
  },
  'trong-lenh'(b, t) { // cờ lệnh sau lưng, hai trống con, rồi vòm rồng mây và cờ ngũ sắc
    const flag = (x, h, c, k = 1) => { b.add('gloss', cyl(0.025, 0.02, h, 8), '#6e2a14', { at: [x, h / 2 - 0.45, -0.72] }); b.add('metal', gem(0.055), b.trim, { at: [x, h - 0.42, -0.72], scale: [0.7, 1.5, 0.7] }); b.add('gloss', plate([[0, 0], [0.44 * k, -0.05], [0.34 * k, -0.17], [0.46 * k, -0.31], [0, -0.34]], { y: 0, h: 0.02, bevel: 0.006, seg: 1 }).rotateX(-HALF), c, { at: [x + 0.02, h - 0.85, -0.72] }); };
    if (t > 0) flag(0, 1.75, '#ffc53d');
    if (t > 1) for (const s of [-1, 1]) { const o = { at: [0.98 * s, -0.42, 0.16] }; b.add('gloss', lathe([[0.2, -0.2], [0.26, 0], [0.2, 0.2]], 24), '#c4161c', o); for (const y of [-0.2, 0.2]) b.add('metal', torus(0.21, 0.022, 6, 24), GOLD, { at: [0.98 * s, -0.42 + y, 0.16] }); b.add('matte', cyl(0.2, 0.2, 0.42, 22), '#f6e0ae', o); b.add('gloss', cyl(0.08, 0.08, 0.425, 14), '#c4161c', o); }
    if (t > 2) { flag(-0.62, 1.45, '#e0202a', 0.8); flag(0.62, 1.45, '#2a7bff', 0.8); for (const s of [-1, 1]) { b.add('metal', horn([[0.72 * s, -0.55, -0.3], [0.98 * s, -0.1, -0.3], [0.88 * s, 0.42, -0.28], [0.5 * s, 0.66, -0.3], [0.2 * s, 0.6, -0.26]], (u) => 0.075 - 0.03 * u, (u) => 0.07 - 0.03 * u, 22, 8), GOLD); for (let i = 0; i < 4; i++) b.add('metal', new THREE.ConeGeometry(0.035, 0.12, 5).rotateZ(-0.9 * s), '#ff8a2a', { at: [(1.0 - i * 0.07 - (i > 2 ? 0.08 : 0)) * s, -0.1 + i * 0.19, -0.3] }); b.add('glow', ball(0.03, 8, 6), '#ff3a1a', { at: [0.24 * s, 0.63, -0.21], k: 2 }); } }
  },
  'be-luc-lien'(b, t) { // nòng nối dài, giáp crôm và dây đạn, rồi vành sáu nòng phụ quay theo ổ
    const T = 0.62, s = b.sub(), prev = { y: 0 };
    if (t > 0) for (let i = 0; i < 6; i++) { const [x, z] = polar(0.37, i * 60 * DEG); s.add('metal', lathe([[0.19, 0.38], [0.215, 0.4], [0.205, 0.58], [0.235, 0.6], [0.235, 0.66], [0.2, 0.67], [0.185, 0.5]], 16), b.trim, { at: [x, 0, z] }); }
    if (t > 1) { for (const f of [-1, 1]) { b.add('metal', plate([[-0.55, 0], [0.4, 0.05], [0.55, 0.45], [0.2, 0.72], [-0.4, 0.6]], { y: 0, h: 0.05, bevel: 0.018, seg: 1 }).rotateX(-HALF), '#dfe9f5', { at: [-0.05, -0.05, 0.64 * f] }); b.add('gloss', torus(0.12, 0.03, 7, 20).rotateX(HALF), '#e3182a', { at: [-0.05, -0.38, 0.67 * f] }); } for (let i = 0; i < 9; i++) { const u = i / 8, x = -0.62 - 0.32 * sin(u * PI), y = -0.55 + u * 0.75; b.add('metal', cyl(0.045, 0.045, 0.24, 9).rotateX(HALF), i % 2 ? '#ffc53d' : '#e0932a', { at: [x, y, 0] }); } }
    if (t > 2) { for (let i = 0; i < 6; i++) { const [x, z] = polar(0.68, (i * 60 + 30) * DEG); s.add('metal', lathe([[0.001, -0.12], [0.09, -0.12], [0.1, 0.3], [0.075, 0.32], [0.07, 0.1], [0.001, 0.1]], 12), '#ffcf5a', { at: [x, 0, z] }); s.add('glow', torus(0.092, 0.012, 5, 14), '#4fc8ff', { at: [x, 0.31, z], k: 1.9 }); } s.add('metal', torus(0.66, 0.022, 6, 40), '#e6eef7', { at: [0, 0.02, 0] }); }
    s.group.position.set(0.08, 0.12, 0); s.group.rotation.order = 'ZYX'; s.group.rotation.z = -T;
    if (t > 0) more(b, (q, st) => { const n = q * 1.5, f = n % 1; s.group.rotation.y = prev.y = -(Math.floor(n) + Math.min(1, f * 3) ** 2) * TAU / 6 - (st.flash || 0); });
  },
};
