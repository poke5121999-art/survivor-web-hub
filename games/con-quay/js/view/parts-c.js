// Thân con quay: 6 lõi thần thú, 8 đĩa, 7 khớp, 8 mũi và 6 bệ phóng. Mỗi món một ý tưởng hình khối riêng, chỉ dùng chung vài hàm hình học thuần.
import { THREE, plate, sector, arcPts, cyl, box, ball, gem, torus, tube, horn, polar, lathe, seeded, DEG, TAU } from './kit.js';
import { toCreasedNormals } from '../../vendor/BufferGeometryUtils.js';

// ── Hình học thuần
/** Khối tròn xoay cạnh sắc: profile [[r, y]...] đi từ đáy lên mặt ngoài rồi vào tâm. */
const rev = (prof, seg = 48, crease = 32) => toCreasedNormals(lathe(prof, seg), crease * DEG);
const smooth = (pts, n = 40, closed = true) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'centripetal').getPoints(n).slice(0, closed ? n : n + 1).map((p) => [p.x, p.z]);
/** Nửa viền bên phải (x >= 0, từ sau ra trước) -> viền kín đối xứng. */
const bi = (half) => [...half, ...half.filter(([x]) => Math.abs(x) > 1e-4).reverse().map(([x, z]) => [-x, z])];
const circ = (r, n = 40, cx = 0, cz = 0) => Array.from({ length: n }, (_, i) => { const [x, z] = polar(r, i / n * TAU); return [x + cx, z + cz]; });
/** Khối phồng: viền kín hình sao quanh tâm c, phồng lên cao h. pow < 1 mặt bằng hơn, vai vuông hơn. */
function puff(pts, { y = 0, h = 0.1, c = [0, 0], rings = 6, skirt = 0.02, pow = 0.8, lean = [0, 0] } = {}) {
  const n = pts.length, pos = [], idx = [];
  const ring = (s, yy) => pts.forEach(([x, z]) => pos.push(c[0] + (x - c[0]) * s + lean[0] * (1 - s), yy, c[1] + (z - c[1]) * s + lean[1] * (1 - s)));
  ring(1, y - skirt);
  for (let k = 0; k < rings; k++) { const t = k / rings * Math.PI / 2; ring(Math.cos(t), y + h * Math.sin(t) ** pow); }
  const top = pos.length / 3; pos.push(c[0] + lean[0], y + h, c[1] + lean[1]);
  let ar = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; ar += a[0] * b[1] - b[0] * a[1]; }
  const F = (a, b, d) => (ar > 0 ? idx.push(a, d, b) : idx.push(a, b, d));
  for (let k = 0; k < rings; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; F(a, b, a + n); F(b, b + n, a + n); }
  for (let i = 0; i < n; i++) F(rings * n + i, rings * n + (i + 1) % n, top);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** Viền bánh răng: duty phần đỉnh, slope phần sườn, skew nghiêng răng một phía. */
const gear = (n, r0, r1, { duty = 0.4, slope = 0.12, skew = 0 } = {}) => {
  const o = [], p = TAU / n;
  for (let i = 0; i < n; i++) { const a = i * p; o.push(polar(r0, a), polar(r0, a + p * (1 - duty - slope * 2)), polar(r1, a + p * (1 - duty - slope + skew)), polar(r1, a + p * (1 - slope + skew))); }
  return o;
};
const taper = (w, p = 1) => (t) => Math.max(0.0015, w * (1 - t) ** p);
const leaf = (w, tip = 0.002) => (t) => Math.max(tip, w * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.18)) ** 0.9);
const coil = (R, y0, y1, turns, n = 12) => Array.from({ length: Math.round(turns * n) + 1 }, (_, i) => { const a = i / n * TAU; return [R * Math.cos(a), y0 + (y1 - y0) * i / (turns * n), R * Math.sin(a)]; });
const bolt = (b, x, y, z, r, color = '#d5dde8') => b.add('metal', cyl(r, r * 0.82, r * 0.7, 6), color, { at: [x, y + r * 0.35, z] });
const bent = (pts, h, bev = 0.03) => plate(pts.map(([x, y]) => [x, -y]), { y: -h / 2, h, bevel: bev }).rotateX(Math.PI / 2);
/** Con quay tí hon trên bệ phóng. */
function miniTop(b, at, s, main, rot) {
  const A = (m, g, c) => { if (rot) { g.rotateX(rot[0]); g.rotateY(rot[1]); g.rotateZ(rot[2]); } b.add(m, g, c, { scale: s, at }); };
  A('gloss', plate(gear(6, 0.68, 1, { duty: 0.3, slope: 0.1, skew: 0.18 }), { y: -0.12, h: 0.3, bevel: 0.05, seg: 1 }), main);
  A('metal', rev([[0, -0.75], [0.1, -0.68], [0.16, -0.45], [0.6, -0.28], [0.6, -0.14], [0, -0.14]], 12), '#aeb9c8');
  A('metal', rev([[0.46, 0.16], [0.42, 0.3], [0, 0.36]], 10), '#ffd070');
}

// ───────────────────────────────── LÕI (y 0.10 .. 0.34, r <= 0.50, mặt thú nhìn về +z)
/** Cổ khoá: vành thép có khấc, chỗ khớp ngàm cắn vào. Số khấc khác nhau theo từng thần thú. */
function collar(b, n, steel, dish, o = {}) {
  b.add('metal', plate(gear(n, 0.462, 0.5, { duty: 0.5, slope: 0.08 }), { y: 0.1, h: 0.052, bevel: 0.012, seg: 1 }), steel);
  b.add('metal', torus(0.436, 0.017, 6, 48), b.trim, { at: [0, 0.158, 0] });
  b.add(o.mat || 'matte', rev([[0.43, 0.14], [0.425, 0.162], [0.36, 0.172], [0, o.top || 0.19]], 40, 50), dish, { to: o.to || dish, axis: 'r' });
  if (b.tier >= 2) for (let i = 0; i < n; i++) if (i % 3 === 0) { const [x, z] = polar(0.462, (i + 0.71) / n * TAU); b.add('glow', gem(0.016), o.glow || '#fff', { k: 1.3, at: [x, 0.158, z] }); }
}
const CORES = {
  'core-chu-tuoc'(b) {
    collar(b, 12, '#c9a26a', '#4a0604', { to: '#9a160c', glow: '#ffb03a' });
    for (let i = 0; i < 13; i++) { const a = -Math.PI / 2 + (i - 6) * 25 * DEG, L = i % 2 ? 0.33 : 0.41; b.add('glow', plate(smooth([[0.1, 0.045], [0.2, 0.05], [L, -0.02], [0.24, -0.02], [0.12, -0.045]], 14), { y: 0.176, h: 0.02, bevel: 0 }), '#ff7a1e', { spin: a, k: 0.95 }); }
    // Mào lửa bảy ngọn, giữa cao nhất, cong lên
    for (let i = -3; i <= 3; i++) {
      const a = -Math.PI / 2 + i * 21 * DEG, k = 1 - Math.abs(i) * 0.08, cu = i * 0.035, P = (r, y, d) => { const [x, z] = polar(r, a + d); return [x, y, z]; };
      b.add('gloss', horn([P(0.06, 0.2, 0), P(0.17, 0.235 + 0.03 * k, -cu * 0.4), P(0.31 * k, 0.27 + 0.05 * k, cu), P(0.47 * k, 0.28 + 0.045 * k, cu * 3.2)], leaf(0.056), leaf(0.034), 10, 8), '#a80804', { to: '#ff8a08', axis: 'r' });
      b.add('glow', horn([P(0.16, 0.262 + 0.03 * k, -cu * 0.4), P(0.3 * k, 0.302 + 0.05 * k, cu), P(0.43 * k, 0.298 + 0.045 * k, cu * 2.6)], leaf(0.014), leaf(0.008), 6, 4), '#ffd23a', { k: 1.2 });
    }
    for (const s of [-1, 1]) {
      for (let j = 0; j < 3; j++) b.add('gloss', horn([[0.07 * s, 0.215, j * 0.035], [(0.19 + j * 0.01) * s, 0.235 - j * 0.012, 0.03 + j * 0.055], [(0.37 - j * 0.055) * s, 0.2 - j * 0.004, 0.03 + j * 0.11]], leaf(0.04), leaf(0.026), 8, 8), '#c01206', { to: '#ff9a14', axis: 'r' });
      b.add('metal', horn([[0.012 * s, 0.312, 0.17], [0.075 * s, 0.325, 0.085], [0.125 * s, 0.325, 0.0], [0.17 * s, 0.32, -0.08]], taper(0.034, 0.7), taper(0.02, 0.7), 10, 6), '#ffcf5a');
      b.add('matte', ball(0.042, 12, 8), '#1c0504', { scale: [1, 0.6, 1.35], at: [0.082 * s, 0.283, 0.095] });
      b.add('glow', ball(0.026, 10, 8), '#ffe27a', { k: 1.5, scale: [1, 0.7, 1.4], at: [0.09 * s, 0.297, 0.098] });
    }
    b.add('gloss', puff(smooth(bi([[0, -0.17], [0.085, -0.13], [0.135, -0.01], [0.115, 0.1], [0.06, 0.19], [0, 0.22]]), 30), { y: 0.18, h: 0.135, pow: 0.75, c: [0, 0.02] }), '#e8290c', { to: '#ff5a14' });
    b.add('metal', horn([[0, 0.275, 0.1], [0, 0.305, 0.2], [0, 0.285, 0.31], [0, 0.21, 0.4]], (t) => 0.068 * (1 - t * t) + 0.004, (t) => 0.05 * (1 - t * t) + 0.004, 12, 10), '#ffc23c');
    b.add('metal', horn([[0, 0.215, 0.14], [0, 0.212, 0.24], [0, 0.198, 0.32]], taper(0.052, 0.6), taper(0.024, 0.6), 6, 8), '#c97a1c');
    b.add('gloss', gem(0.042, 1), '#ffe9a0', { scale: [0.8, 0.5, 1.4], at: [0, 0.325, 0.03] });
  },
  'core-thanh-long'(b) {
    collar(b, 9, '#8fa8cc', '#06123a', { to: '#0f3588', glow: '#7fe0ff' });
    // Thân rồng cuộn quanh vành, vảy lưng là hàng gai
    const body = Array.from({ length: 15 }, (_, i) => { const a = (112 + i * 21) * DEG, r = 0.352 - i * 0.002, [x, z] = polar(r, a); return [x, 0.2 + 0.018 * Math.sin(i * 1.3), z]; });
    const bw = (t) => Math.sin(Math.PI * Math.min(1, t * 0.55 + 0.02)) ** 0.7;
    b.add('gloss', horn(body, (t) => 0.02 + 0.045 * bw(t), (t) => 0.016 + 0.04 * bw(t), 44, 9), '#1f7ad8', { to: '#36d2e8' });
    for (let i = 2; i < 25; i++) { const a = (112 + i * 11.4) * DEG, [x, z] = polar(0.35, a), k = 0.55 + 0.45 * Math.sin(i / 25 * Math.PI); b.add('metal', new THREE.ConeGeometry(0.02 * k + 0.006, 0.06 * k, 5), '#ffd45c', { at: [x, 0.265 + 0.012 * k, z] }); }
    b.add('gloss', puff(smooth(bi([[0, -0.17], [0.09, -0.15], [0.15, -0.05], [0.12, 0.06], [0.085, 0.15], [0.1, 0.24], [0.085, 0.33], [0, 0.36]]), 40), { y: 0.19, h: 0.11, c: [0, 0.05], pow: 0.6 }), '#1666c9', { to: '#2f9bea' });
    b.add('gloss', puff(smooth(bi([[0, -0.1], [0.06, -0.06], [0.05, 0.08], [0.045, 0.2], [0.06, 0.29], [0, 0.32]]), 26), { y: 0.27, h: 0.055, c: [0, 0.08], pow: 0.7 }), '#bff2ff', { to: '#5cc8f2' });
    for (const s of [-1, 1]) {
      b.add('metal', horn([[0.07 * s, 0.27, -0.06], [0.13 * s, 0.32, -0.17], [0.15 * s, 0.335, -0.29], [0.25 * s, 0.33, -0.41]], taper(0.034, 0.6), taper(0.03, 0.6), 12, 7), '#ffc94a');
      b.add('metal', horn([[0.135 * s, 0.32, -0.2], [0.2 * s, 0.33, -0.22], [0.29 * s, 0.325, -0.27]], taper(0.022, 0.7), taper(0.02, 0.7), 7, 6), '#ffe08a');
      b.add('metal', horn([[0.148 * s, 0.33, -0.28], [0.1 * s, 0.335, -0.35], [0.09 * s, 0.33, -0.42]], taper(0.02, 0.7), taper(0.018, 0.7), 7, 6), '#ffe08a');
      for (let j = 0; j < 3; j++) b.add('gloss', horn([[0.11 * s, 0.23, -0.04 + j * 0.055], [0.2 * s, 0.25, -0.07 + j * 0.06], [(0.29 - j * 0.02) * s, 0.235, -0.12 + j * 0.075]], leaf(0.03), leaf(0.02), 7, 6), '#0f3f9e', { to: '#56dcff', axis: 'r' });
      b.add('metal', horn([[0.045 * s, 0.315, 0.14], [0.11 * s, 0.32, 0.07], [0.165 * s, 0.305, -0.03]], leaf(0.026), leaf(0.02), 8, 6), '#ffd45c');
      b.add('glow', ball(0.031, 10, 8), '#ffe95c', { k: 1.4, scale: [0.8, 0.6, 1.4], at: [0.11 * s, 0.289, 0.11] });
      b.add('gloss', ball(0.03, 10, 8), '#2f9bea', { scale: [1, 0.6, 1.3], at: [0.05 * s, 0.285, 0.3] });
      b.add('matte', ball(0.011, 8, 6), '#04102c', { scale: [0.7, 0.5, 1.5], at: [0.062 * s, 0.298, 0.325] });
      b.add('matte', ball(0.046, 12, 8), '#04102c', { scale: [0.8, 0.55, 1.35], at: [0.102 * s, 0.276, 0.105] });
      b.add('glow', horn([[0.08 * s, 0.27, 0.33], [0.2 * s, 0.285, 0.36], [0.27 * s, 0.27, 0.27], [0.37 * s, 0.28, 0.22], [0.42 * s, 0.25, 0.09]], taper(0.013, 0.5), taper(0.011, 0.5), 18, 5), '#45d6ff', { k: 1.3 });
      b.add('gloss', horn([[0.055 * s, 0.2, 0.34], [0.06 * s, 0.19, 0.38], [0.05 * s, 0.175, 0.42]], taper(0.014), taper(0.012), 4, 6), '#ffffff');
    }
  },
  'core-bach-ho'(b) {
    collar(b, 10, '#dfe8ee', '#07211f', { to: '#12605a', glow: '#7dffdc' });
    for (let i = 0; i < 10; i++) b.add('metal', plate(smooth([[0.26, 0.05], [0.36, 0.035], [0.43, -0.045], [0.35, -0.035], [0.27, -0.01]], 14), { y: 0.166, h: 0.022, bevel: 0.005, seg: 1 }), '#58b9a4', { spin: i * 36 * DEG });
    const face = bi([[0, -0.235], [0.1, -0.25], [0.17, -0.225], [0.235, -0.15], [0.262, -0.05], [0.335, -0.02], [0.27, 0.035], [0.335, 0.085], [0.252, 0.115], [0.285, 0.185], [0.19, 0.19], [0.15, 0.26], [0, 0.285]]);
    b.add('gloss', puff(face.map(([x, z]) => [x * 1.13, z * 1.08 + 0.004]), { y: 0.176, h: 0.05, pow: 0.7, rings: 3 }), '#5b7f86', { to: '#c4d8dc' });
    b.add('gloss', puff(face, { y: 0.182, h: 0.095, pow: 0.75, c: [0, 0] }), '#9fb4bd', { to: '#ffffff' });
    for (const s of [-1, 1]) {
      b.add('gloss', puff(smooth([[0.09 * s, -0.22], [0.13 * s, -0.33], [0.24 * s, -0.385], [0.3 * s, -0.29], [0.275 * s, -0.17], [0.18 * s, -0.15]], 22), { y: 0.18, h: 0.09, c: [0.2 * s, -0.25], pow: 0.4 }), '#e9eff1');
      b.add('gloss', plate(smooth([[0.14 * s, -0.235], [0.165 * s, -0.305], [0.23 * s, -0.335], [0.262 * s, -0.275], [0.245 * s, -0.205]], 16), { y: 0.258, h: 0.02, bevel: 0.006, seg: 1 }), '#128a78');
      for (let j = 0; j < 3; j++) b.add('matte', horn([[(0.3 - j * 0.02) * s, 0.212, -0.06 + j * 0.085], [(0.235 - j * 0.008) * s, 0.262, -0.05 + j * 0.075], [(0.165 - j * 0.01) * s, 0.28, -0.015 + j * 0.065]], leaf(0.024), leaf(0.014), 7, 6), '#141b22');
      b.add('matte', horn([[0.135 * s, 0.262, -0.2], [0.09 * s, 0.283, -0.15], [0.03 * s, 0.288, -0.13]], leaf(0.022), leaf(0.012), 7, 6), '#141b22');
      b.add('matte', horn([[0.12 * s, 0.275, -0.14], [0.08 * s, 0.288, -0.095], [0.03 * s, 0.291, -0.08]], leaf(0.018), leaf(0.012), 7, 6), '#141b22');
      b.add('matte', plate(smooth([[0.045 * s, 0.045], [0.1 * s, 0.0], [0.165 * s, -0.035], [0.15 * s, 0.03], [0.09 * s, 0.062]], 16), { y: 0.272, h: 0.02, bevel: 0.004, seg: 1 }), '#0a1015');
      b.add('glow', plate(smooth([[0.062 * s, 0.042], [0.1 * s, 0.012], [0.148 * s, -0.018], [0.134 * s, 0.026], [0.092 * s, 0.05]], 14), { y: 0.284, h: 0.013, bevel: 0 }), '#4dffd0', { k: 1.4 });
      b.add('metal', horn([[0.03 * s, 0.302, 0.045], [0.09 * s, 0.313, -0.015], [0.18 * s, 0.3, -0.075]], leaf(0.021), leaf(0.016), 8, 6), '#dbe7ee');
      b.add('gloss', ball(0.074, 14, 10), '#ffffff', { scale: [1, 0.62, 0.95], at: [0.058 * s, 0.273, 0.175] });
      b.add('metal', horn([[0.082 * s, 0.262, 0.215], [0.095 * s, 0.268, 0.29], [0.078 * s, 0.215, 0.385]], taper(0.032, 0.65), taper(0.028, 0.65), 9, 8), '#e8f2f6');
      for (let j = 0; j < 2; j++) b.add('matte', ball(0.008, 6, 4), '#1c2730', { at: [(0.07 + j * 0.025) * s, 0.312 - j * 0.008, 0.17 + j * 0.022] });
    }
    b.add('gloss', puff(smooth(bi([[0, -0.1], [0.035, -0.06], [0.034, 0.05], [0.05, 0.11], [0, 0.14]]), 18), { y: 0.268, h: 0.05, c: [0, 0.03], pow: 0.6 }), '#ffffff');
    b.add('gloss', puff(smooth(bi([[0, 0.105], [0.045, 0.1], [0.035, 0.145], [0, 0.17]]), 14), { y: 0.3, h: 0.032, c: [0, 0.13] }), '#17a58a');
    b.add('matte', plate(smooth(bi([[0, 0.215], [0.06, 0.222], [0.055, 0.29], [0, 0.315]]), 16), { y: 0.2, h: 0.03, bevel: 0.006, seg: 1 }), '#7c1420');
    b.add('matte', horn([[0, 0.283, -0.235], [0, 0.293, -0.16], [0, 0.297, -0.07]], leaf(0.018), leaf(0.012), 7, 6), '#141b22');
  },
  'core-huyen-vu'(b) {
    collar(b, 8, '#a99468', '#1e1a0a', { to: '#4c4218', glow: '#ffd86a' });
    // Mai vòm: nền phát sáng ở khe, từng vảy lục giác nổi vát
    b.add('glow', rev([[0.33, 0.17], [0.31, 0.215], [0.2, 0.268], [0, 0.295]], 32, 60), '#e8a02c', { k: 0.85 });
    const hexA = (r, turn = 30) => Array.from({ length: 6 }, (_, i) => polar(r, (i * 60 + turn) * DEG));
    b.add('gloss', plate(hexA(0.108), { y: 0.27, h: 0.07, bevel: 0.026, seg: 2 }), '#3d8a4a');
    b.add('metal', plate(hexA(0.05), { y: 0.33, h: 0.016, bevel: 0.007, seg: 1 }), b.trim);
    for (let i = 0; i < 6; i++) {
      const a = i * 60 * DEG;
      b.add('gloss', plate(hexA(0.1), { y: -0.035, h: 0.07, bevel: 0.026, seg: 2 }), i % 2 ? '#2f6e3e' : '#4b7d2f', { rot: [0, 0, -23 * DEG], at: [0.193, 0.27, 0], spin: a });
      b.add('gloss', plate([[0.0, -0.07], [0.055, -0.095], [0.07, 0], [0.055, 0.095], [0.0, 0.07], [-0.035, 0]], { y: -0.03, h: 0.05, bevel: 0.018, seg: 2 }), '#6d6a2a', { rot: [0, 0, -38 * DEG], at: [0.283, 0.215, 0], spin: a + 30 * DEG });
    }
    // Rắn quấn vành, đầu ngóc lên trên mai
    const sn = Array.from({ length: 17 }, (_, i) => { const a = (78 + i * 21.5) * DEG, [x, z] = polar(0.378, a); return [x, 0.198 + 0.012 * Math.sin(i * 1.7), z]; });
    sn.push([0.3, 0.27, 0.27], [0.19, 0.325, 0.3], [0.1, 0.33, 0.3]);
    b.add('gloss', horn(sn, (t) => 0.006 + 0.036 * Math.min(1, t * 4) ** 0.8, (t) => 0.006 + 0.032 * Math.min(1, t * 4) ** 0.8, 60, 8), '#15181c', { to: '#2b2f3a' });
    for (let i = 3; i < 16; i++) { const a = (78 + i * 21.5) * DEG, [x, z] = polar(0.38, a); b.add('metal', gem(0.024), '#ffcf4a', { scale: [1.25, 0.5, 0.8], at: [x, 0.232 + 0.012 * Math.sin(i * 1.7), z] }); }
    b.add('gloss', puff(smooth([[0.16, 0.255], [0.08, 0.2], [-0.03, 0.22], [-0.12, 0.27], [-0.14, 0.3], [-0.12, 0.33], [-0.03, 0.375], [0.08, 0.395], [0.16, 0.345]], 28), { y: 0.3, h: 0.058, c: [0.03, 0.3], pow: 0.55, skirt: 0.03 }), '#2a3440', { to: '#3f5160' });
    for (const s of [-1, 1]) { b.add('glow', ball(0.02, 10, 8), '#ffd23a', { k: 1.5, scale: [1.3, 0.7, 0.8], at: [-0.015, 0.342, 0.3 + s * 0.052] }); b.add('metal', horn([[0.12, 0.345, 0.3 + s * 0.05], [0.04, 0.362, 0.3 + s * 0.052], [-0.05, 0.35, 0.3 + s * 0.036]], leaf(0.017), leaf(0.012), 6, 5), '#ffcf4a'); }
    for (const s of [-1, 1]) b.add('glow', horn([[-0.12, 0.305, 0.3], [-0.18, 0.305, 0.3], [-0.235, 0.298, 0.3 + 0.03 * s]], taper(0.01, 0.4), taper(0.007, 0.4), 5, 4), '#ff3b2a', { k: 1.2 });
    for (const a of [35, 145, 215, 325]) b.add('matte', horn([[0.27, 0.185, 0], [0.36, 0.2, 0], [0.445, 0.17, 0]], (t) => 0.06 - 0.018 * t, (t) => 0.03 - 0.012 * t, 5, 8), '#5d6b34', { spin: a * DEG });
  },
  'core-cuu-vi-ho'(b) {
    collar(b, 9, '#8d7ab0', '#12041f', { to: '#3a1470', glow: '#ff9dff' });
    // Chín đuôi xoè quanh, xoáy cùng một chiều, chóp trắng
    for (let i = 0; i < 9; i++) {
      const a = (i * 40 - 90) * DEG, P = (r, y, d) => { const [x, z] = polar(r, a + d); return [x, y, z]; };
      const w = (t) => 0.012 + 0.06 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 1.2 * (0.5 + t * 0.75);
      b.add('gloss', horn([P(0.13, 0.2, 0), P(0.25, 0.235, 0.02), P(0.37, 0.24, 0.16), P(0.452, 0.215, 0.4)], w, (t) => w(t) * 0.62, 12, 8), '#1d0650', { to: '#a03cf0', axis: 'r' });
      b.add('gloss', horn([P(0.375, 0.243, 0.155), P(0.425, 0.232, 0.27), P(0.478, 0.21, 0.47)], (t) => 0.004 + 0.056 * (1 - t) ** 0.8, (t) => 0.004 + 0.037 * (1 - t) ** 0.8, 6, 8), '#ffffff');
      b.add('glow', horn([P(0.2, 0.258, 0.0), P(0.3, 0.278, 0.06), P(0.385, 0.262, 0.2)], leaf(0.008), leaf(0.006), 6, 4), '#d65cff', { k: 1.25 });
    }
    b.add('gloss', puff(smooth(bi([[0, -0.115], [0.08, -0.125], [0.155, -0.075], [0.165, 0.01], [0.105, 0.09], [0.055, 0.19], [0, 0.245]]), 36), { y: 0.225, h: 0.085, c: [0, 0.01], pow: 0.55 }), '#fbf6ff', { to: '#ffffff' });
    for (const s of [-1, 1]) {
      b.add('gloss', puff([[0.035 * s, -0.09], [0.1 * s, -0.19], [0.165 * s, -0.285], [0.178 * s, -0.16], [0.165 * s, -0.045], [0.1 * s, -0.05]], { y: 0.225, h: 0.1, c: [0.12 * s, -0.12], pow: 0.5, lean: [0.012 * s, -0.03] }), '#fbf6ff');
      b.add('gloss', puff([[0.085 * s, -0.115], [0.115 * s, -0.17], [0.152 * s, -0.235], [0.158 * s, -0.14], [0.142 * s, -0.08]], { y: 0.302, h: 0.03, c: [0.13 * s, -0.14], rings: 3 }), '#c2185b');
      b.add('matte', horn([[0.028 * s, 0.302, 0.085], [0.075 * s, 0.308, 0.035], [0.14 * s, 0.302, -0.025]], leaf(0.027), leaf(0.014), 8, 6), '#1d0a33');
      b.add('glow', horn([[0.042 * s, 0.315, 0.075], [0.08 * s, 0.321, 0.035], [0.125 * s, 0.315, -0.008]], leaf(0.013), leaf(0.01), 8, 5), '#ff4fe0', { k: 1.5 });
      for (let j = 0; j < 2; j++) b.add('gloss', horn([[0.15 * s, 0.262, 0.03 + j * 0.035], [0.11 * s, 0.288, 0.055 + j * 0.032], [0.075 * s, 0.296, 0.09 + j * 0.026]], leaf(0.011), leaf(0.008), 5, 5), '#d1124f');
    }
    b.add('gloss', ball(0.02, 10, 8), '#1d0a33', { scale: [1.1, 0.8, 0.9], at: [0, 0.278, 0.232] });
    b.add('gloss', horn([[0, 0.31, -0.09], [0, 0.318, -0.045], [0, 0.318, 0.0]], leaf(0.018), leaf(0.012), 6, 6), '#d1124f');
    b.add('metal', gem(0.036), b.trim, { scale: [0.75, 0.5, 1.2], at: [0, 0.325, -0.03] });
  },
  'core-thep'(b) {
    collar(b, 12, '#c4ccd8', '#29303c', { mat: 'metal', to: '#4a5566', glow: '#ffffff' });
    b.add('metal', plate(gear(18, 0.35, 0.395, { duty: 0.34, slope: 0.13 }), { y: 0.165, h: 0.045, bevel: 0.01, seg: 1 }), '#5d6878');
    b.add('glow', torus(0.318, 0.01, 5, 44), '#cfe6ff', { k: 0.9, at: [0, 0.212, 0] });
    // Sao sáu cánh có sống giữa
    const V = [], y0 = 0.205, tri = (a, c, d) => V.push(...a, ...c, ...d);
    for (let i = 0; i < 6; i++) {
      const a = i * 60 * DEG, p = (r, d, y) => { const [x, z] = polar(r, a + d); return [x, y, z]; };
      const tip = p(0.345, 0, y0 + 0.02), l = p(0.155, -30 * DEG, y0 + 0.028), r = p(0.155, 30 * DEG, y0 + 0.028), c = [0, 0.325, 0], tb = p(0.345, 0, y0 - 0.03), lb = p(0.155, -30 * DEG, y0 - 0.03), rb = p(0.155, 30 * DEG, y0 - 0.03);
      tri(c, tip, l); tri(c, r, tip); tri(tip, lb, l); tri(tip, tb, lb); tri(tip, r, rb); tri(tip, rb, tb);
    }
    const star = new THREE.BufferGeometry(); star.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); star.computeVertexNormals();
    b.add('metal', star, '#dfe6ef');
    b.add('metal', plate(circ(0.1, 6), { y: 0.27, h: 0.056, bevel: 0.014, seg: 2 }), '#3b4452');
    b.add('metal', rev([[0.06, 0.32], [0.056, 0.337], [0.03, 0.337], [0.026, 0.325], [0, 0.325]], 20), b.trim);
    for (let i = 0; i < 6; i++) { const [x, z] = polar(0.265, (i * 60 + 30) * DEG); bolt(b, x, 0.18, z, 0.03, '#aab5c4'); }
  },
};

// ───────────────────────────────── ĐĨA (y -0.32 .. -0.13, r <= 0.78)
const DISKS = {
  'dia-goc'(b) {
    // Đĩa dập sáu lỗ hạt đậu, mép khía nhám; số chấm dập nổi theo bậc
    const holes = Array.from({ length: 6 }, (_, i) => arcPts(0.37, 0.55, (i * 60 + 11) * DEG, (i * 60 + 49) * DEG, 8));
    b.add('metal', plate(circ(0.7, 64), { y: -0.255, h: 0.07, bevel: 0.016, holes }), '#a9b6c8');
    b.add('metal', plate(gear(48, 0.755, 0.78, { duty: 0.42, slope: 0.12 }), { y: -0.285, h: 0.12, bevel: 0.012, seg: 1, holes: [circ(0.66, 48)] }), '#78869b');
    b.add('metal', torus(0.665, 0.014, 6, 56), b.trim, { at: [0, -0.166, 0] });
    b.add('metal', rev([[0.3, -0.3], [0.31, -0.18], [0.27, -0.15], [0.2, -0.14], [0.18, -0.165], [0, -0.165]], 40), '#d3dce8');
    b.add('matte', cyl(0.1, 0.1, 0.02, 6), '#1a2029', { at: [0, -0.158, 0] });
    for (let i = 0; i < 6; i++) { const [x, z] = polar(0.61, i * 60 * DEG); b.add('metal', ball(0.026, 10, 6), i <= b.tier ? b.trim : '#5c687a', { scale: [1, 0.6, 1], at: [x, -0.183, z] }); b.add('matte', sector(0.36, 0.56, 12 * DEG, 48 * DEG, { y: -0.29, h: 0.02, bevel: 0 }), '#2b3442', { spin: i * 60 * DEG }); }
    if (b.tier >= 2) for (let i = 0; i < 6; i++) b.add('metal', box(0.17, 0.02, 0.03, 0.006), b.trim, { at: [0.46, -0.181, 0], spin: i * 60 * DEG });
  },
  'nhan-tinh-cau'(b) {
    // Vành Sao Thổ: các dải vòng đồng tâm khác màu, ba nan mảnh, hành tinh sọc ở giữa
    b.add('metal', rev([[0.62, -0.29], [0.74, -0.31], [0.78, -0.27], [0.78, -0.19], [0.745, -0.15], [0.7, -0.145], [0.69, -0.16], [0.62, -0.17], [0.62, -0.29]], 72), '#e3c48c');
    b.add('metal', rev([[0.6, -0.27], [0.61, -0.165], [0.665, -0.15], [0.685, -0.158], [0.685, -0.17]], 72), '#8b5f3c');
    b.add('gloss', rev([[0.55, -0.235], [0.585, -0.235], [0.585, -0.205], [0.55, -0.205], [0.55, -0.235]], 64), '#f6e6c4');
    b.add('glow', torus(0.6, 0.007, 5, 64), '#ffd890', { k: 1, at: [0, -0.21, 0] });
    b.add('gloss', rev([[0.5, -0.228], [0.53, -0.228], [0.53, -0.212], [0.5, -0.212], [0.5, -0.228]], 56), '#9c7550');
    for (let i = 0; i < 3; i++) b.add('metal', horn([[0.14, -0.22, 0], [0.4, -0.22, 0], [0.64, -0.22, 0]], (t) => 0.02 + 0.016 * Math.abs(t * 2 - 1) ** 2, () => 0.016, 8, 8), '#cfd8e4', { spin: i * 120 * DEG });
    const band = (y0, y1, c) => { const f = (y) => [0.2 * Math.sqrt(Math.max(0, 1 - (y / 0.095) ** 2)), -0.225 + y], p = []; for (let i = 0; i <= 3; i++) p.push(f(y0 + (y1 - y0) * i / 3)); b.add('gloss', lathe(p, 32), c); };
    band(-0.095, -0.045, '#a8683a'); band(-0.045, -0.008, '#f0cf95'); band(-0.008, 0.018, '#c77f45'); band(0.018, 0.052, '#ffe9c2'); band(0.052, 0.078, '#d8995a'); band(0.078, 0.095, '#8b5f3c');
    const n = 3 + b.tier * 3; for (let i = 0; i < n; i++) { const [x, z] = polar(0.715, (i * 360 / n + 60) * DEG); b.add('metal', gem(0.028), b.trim, { scale: [1, 0.55, 1], at: [x, -0.146, z] }); }
  },
  'dia-gang'(b) {
    // Khối gang đúc bát giác sứt mẻ, hai quai khoét như bánh tạ, dấu tạ đúc nổi
    const R = seeded(7), out = [];
    for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) { const a = (i + j / 5) * 45 * DEG, k = Math.cos(22.5 * DEG) / Math.cos(((j / 5) * 45 - 22.5) * DEG), chip = R() > 0.86 ? 0.05 + R() * 0.035 : R() * 0.01; out.push(polar(0.78 * (0.35 + 0.65 * k) - chip, a)); }
    const ear = (s) => smooth([[-0.17, 0.5 * s], [0.17, 0.5 * s], [0.2, 0.42 * s], [0.13, 0.36 * s], [-0.13, 0.36 * s], [-0.2, 0.42 * s]], 18);
    b.add('matte', plate(out, { y: -0.32, h: 0.165, bevel: 0.035, seg: 2, holes: [ear(1), ear(-1)], crease: 20 }), '#3a3b40');
    b.add('matte', plate(out.map(([x, z]) => [x * 1.004, z * 1.004]), { y: -0.262, h: 0.05, bevel: 0.0, holes: [circ(0.5, 24)] }), '#8a4522');
    b.add('matte', plate(arcPts(0.6, 0.655, 0, TAU - 0.001, 48), { y: -0.165, h: 0.026, bevel: 0.009, seg: 1 }), '#54565e');
    b.add('metal', rev([[0.27, -0.17], [0.26, -0.135], [0.17, -0.132], [0.16, -0.16], [0, -0.16]], 8, 20), '#6b6e78');
    for (const s of [0, 180]) { b.add('matte', plate([[-0.05, -0.075], [0.05, -0.075], [0.07, 0.06], [-0.07, 0.06]], { y: -0.165, h: 0.03, bevel: 0.01, seg: 1 }), '#74767f', { rot: [0, 90 * DEG, 0], at: [0.45, 0, 0], spin: s * DEG }); b.add('matte', torus(0.034, 0.012, 5, 14), '#74767f', { at: [0.365, -0.146, 0], spin: s * DEG }); }
    for (let i = 0; i < 4; i++) { const [x, z] = polar(0.63, (i * 90 + 45) * DEG); b.add('metal', cyl(0.058, 0.05, 0.03, 6), i < b.tier + 1 ? b.trim : '#9a9ca6', { at: [x, -0.145, z] }); }
  },
  'dia-lech'(b) {
    // Trăng khuyết: nửa phải ba tầng chì dày, nửa trái chỉ còn sợi vành mảnh
    const moon = (r, half, e) => {
      const [px, pz] = polar(r, half * DEG), cx = (e * e - r * r) / (2 * (e - px)), cr = e - cx, A = Math.atan2(pz, px - cx), o = [];
      for (let i = 0; i <= 34; i++) o.push(polar(r, (-half + 2 * half * i / 34) * DEG));
      for (let i = 1; i < 22; i++) { const t = A - 2 * A * i / 22; o.push([cx + cr * Math.cos(t), cr * Math.sin(t)]); }
      return o;
    };
    b.add('gloss', plate(moon(0.77, 104, 0.1), { y: -0.31, h: 0.085, bevel: 0.024 }), '#17a487');
    b.add('gloss', plate(moon(0.7, 80, 0.3), { y: -0.235, h: 0.055, bevel: 0.018 }), '#3fe0b0');
    b.add('metal', plate(moon(0.63, 52, 0.45), { y: -0.185, h: 0.045, bevel: 0.016 }), '#dfe9ef');
    b.add('metal', torus(0.735, 0.017, 7, 40, 160 * DEG), '#c6d2dc', { at: [0, -0.268, 0], spin: 100 * DEG });
    b.add('gloss', cyl(0.068, 0.062, 0.03, 24), '#e3182a', { at: [0.545, -0.137, 0] });
    b.add('metal', torus(0.074, 0.011, 6, 24), b.trim, { at: [0.545, -0.142, 0] });
    b.add('metal', rev([[0.18, -0.31], [0.19, -0.2], [0.15, -0.165], [0.09, -0.165], [0.08, -0.19], [0, -0.19]], 28), '#8fa0ae');
    for (const a of [150, 210]) b.add('metal', horn([[0.15, -0.26, 0], [0.45, -0.262, 0], [0.735, -0.268, 0]], () => 0.013, () => 0.013, 4, 6), '#c6d2dc', { spin: a * DEG });
    for (let i = 0; i < 1 + b.tier; i++) for (const s of [-1, 1]) { const [x, z] = polar(0.655, s * (58 + i * 7) * DEG); bolt(b, x, -0.185, z, 0.024, b.trim); }
    if (b.tier >= 2) b.add('glow', torus(0.772, 0.008, 5, 44, 190 * DEG), '#8dffd8', { k: 1.1, at: [0, -0.268, 0], spin: -95 * DEG });
  },
  'dia-nuoc'(b) {
    // Bể kính tròn: đáy trắng, nước xanh gợn sóng, sỏi, rong, cá vàng bơi thật
    b.add('gloss', rev([[0.2, -0.315], [0.73, -0.32], [0.775, -0.295], [0.775, -0.262], [0.745, -0.255], [0.72, -0.285], [0.2, -0.29]], 56), '#f2fbff');
    b.add('gloss', rev([[0.72, -0.284], [0.46, -0.284], [0.2, -0.284]], 40), '#0a5fb0', { to: '#1fa8e0', axis: 'r' });
    b.add('gloss', rev([[0.765, -0.17], [0.765, -0.15], [0.74, -0.138], [0.7, -0.15], [0.71, -0.17]], 56), '#1c86d8');
    b.add('metal', rev([[0.2, -0.32], [0.205, -0.155], [0.17, -0.135], [0.1, -0.135], [0.09, -0.16], [0, -0.16]], 32), '#dbe9f2');
    b.add('metal', torus(0.2, 0.016, 6, 32), b.trim, { at: [0, -0.158, 0] });
    b.add('glass', rev([[0.755, -0.26], [0.768, -0.2], [0.75, -0.165]], 56, 60), '#d9f6ff');
    const wave = new THREE.RingGeometry(0.21, 0.745, 42, 4).rotateX(-Math.PI / 2), P = wave.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z); P.setY(i, -0.187 + 0.012 * Math.sin(a * 6 + r * 9) * Math.min(1, (r - 0.2) * 8)); }
    wave.computeVertexNormals(); b.add('glass', wave, '#1296f0');
    const R = seeded(11);
    for (let i = 0; i < 16; i++) { const [x, z] = polar(0.3 + R() * 0.38, R() * TAU), s = 0.018 + R() * 0.022; b.add('gloss', ball(s, 6, 4), ['#ffe9c0', '#ff9a7a', '#8fe3d0', '#ffffff'][i % 4], { scale: [1, 0.6, 1], at: [x, -0.275, z] }); }
    for (let i = 0; i < 12; i++) { const [x, z] = polar(0.28 + R() * 0.42, R() * TAU); b.add('gloss', ball(0.01 + R() * 0.014, 6, 5), '#ffffff', { at: [x, -0.178 + R() * 0.012, z] }); }
    for (const a of [20, 200]) for (let j = 0; j < 3; j++) { const [x, z] = polar(0.62 + j * 0.03, (a + j * 6) * DEG), [x2, z2] = polar(0.55 + j * 0.05, (a + j * 6 + 14) * DEG); b.add('gloss', horn([[x, -0.28, z], [(x + x2) / 2 + 0.02, -0.24, (z + z2) / 2], [x2, -0.215, z2]], leaf(0.018), leaf(0.006), 6, 5), '#2fd06a'); }
    const N = b.tier >= 2 ? 3 : 2, s = b.sub(), lo = N > 2 ? 2 : 0;
    for (let i = 0; i < N; i++) {
      const w = i === 1, F = (m, g, c, o = {}) => { const q = g.clone(); if (o.scale) q.scale(...o.scale); if (o.at) q.translate(...o.at); q.scale(1.25, 1.1, 1.25); q.rotateY(0.18); q.translate(0.47 + (i % 2) * 0.04, -0.2, 0); s.add(m, q, c, { spin: i / N * TAU, to: o.to, axis: o.axis }); };
      F('gloss', ball(0.075, 14 - lo, 10 - lo), w ? '#ffffff' : '#ff6a12', { scale: [0.62, 0.62, 1.25], to: w ? '#ff5a1c' : '#ffa52a' });
      for (const e of [-1, 1]) { F('gloss', ball(0.017, 8, 6), '#0b0d12', { at: [0.034 * e, 0.018, 0.06] }); F('gloss', horn([[0, 0, -0.075], [0.035 * e, 0.012, -0.13], [0.07 * e, 0.006, -0.19]], leaf(0.032), leaf(0.01), 6, 6), '#ffb03a'); F('gloss', horn([[0.035 * e, -0.005, 0.02], [0.08 * e, 0, -0.01], [0.105 * e, 0, -0.05]], leaf(0.02), leaf(0.006), 5, 5), '#ffd07a'); }
      F('gloss', horn([[0, 0.035, 0.03], [0, 0.058, -0.02], [0, 0.04, -0.07]], leaf(0.006), leaf(0.02), 5, 5), '#ffd07a');
    }
    b.anim((t) => { s.group.rotation.y = -t * 0.9; s.group.position.y = 0.006 * Math.sin(t * 3.1); });
  },
  'dia-than'(b) {
    // Máy hát: đĩa nhựa rãnh mịn quay riêng, cần kim vàng vắt ngang
    b.add('matte', rev([[0.5, -0.32], [0.56, -0.3], [0.56, -0.255], [0, -0.255]], 40), '#3b2032');
    const d = b.sub(), prof = [[0, -0.245], [0.76, -0.245], [0.772, -0.232], [0.76, -0.22]];
    for (let i = 0; i < 10; i++) { const r = 0.735 - i * 0.038; prof.push([r, -0.214], [r - 0.026, -0.217], [r - 0.032, -0.226]); }
    prof.push([0.29, -0.214], [0.27, -0.212]);
    d.add('gloss', rev(prof, 56, 24), '#121017', { to: '#1b1824', axis: 'r' });
    for (const a of [35, 215]) for (const [w, c] of [[11, '#231f30'], [4, '#5a4f78']]) d.add('metal', sector(0.31, 0.735, -w * DEG, w * DEG, { y: -0.2145, h: w > 9 ? 0.002 : 0.003, bevel: 0, n: 4 }), c, { spin: a * DEG });
    d.add('gloss', rev([[0.275, -0.215], [0.27, -0.2], [0, -0.198]], 36), '#ff4a14');
    d.add('gloss', sector(0.1, 0.245, -70 * DEG, 70 * DEG, { y: -0.2, h: 0.007, bevel: 0.002, seg: 1 }), '#ffb21e');
    d.add('gloss', sector(0.15, 0.2, 110 * DEG, 250 * DEG, { y: -0.2, h: 0.007, bevel: 0.002, seg: 1 }), '#fff1d6');
    d.add('metal', rev([[0.04, -0.2], [0.036, -0.15], [0.02, -0.135], [0, -0.135]], 14), '#e6ebf2');
    if (b.tier >= 2) d.add('gloss', torus(0.748, 0.008, 4, 48), '#d06bff', { k: 2.5, at: [0, -0.217, 0] });
    const n = b.sub();
    n.add('metal', tube([[0, -0.15, 0], [-0.12, -0.143, 0.06], [-0.3, -0.146, 0.3], [-0.34, -0.155, 0.47]], 0.017, 16, 7), '#ffc53d');
    n.add('metal', box(0.075, 0.04, 0.12, 0.012), b.tier ? b.trim : '#fff0c2', { rot: [0, 12 * DEG, 0], at: [-0.35, -0.17, 0.5] });
    n.add('metal', cyl(0.055, 0.055, 0.045, 16), '#b27a1c', { at: [0.05, -0.15, -0.025] });
    n.group.position.set(0.66, 0, -0.28);
    b.add('metal', rev([[0.1, -0.32], [0.105, -0.2], [0.085, -0.175], [0, -0.175]], 24), '#ffc53d', { at: [0.66, 0, -0.28] });
    b.add('matte', plate([[0.4, -0.35], [0.7, -0.42], [0.78, -0.24], [0.5, -0.1]], { y: -0.32, h: 0.06, bevel: 0.015 }), '#3b2032');
    b.anim((t, st = {}) => { d.group.rotation.y = -t * 1.6; n.group.rotation.y = 0.05 * Math.sin(t * 0.8) + (st.flash || 0) * 0.12; n.group.position.y = 0.004 * Math.sin(t * 9) + (st.flash || 0) * 0.02; });
  },
  'coi-xay'(b) {
    // Hai thớt đá, mặt trên rãnh xoáy, lỗ tra thóc, tay quay gỗ thò khỏi mép
    const R = seeded(3), rough = (r, n, j) => Array.from({ length: n }, (_, i) => polar(r - R() * j, i / n * TAU));
    b.add('matte', plate(rough(0.77, 44, 0.02), { y: -0.32, h: 0.075, bevel: 0.022, crease: 24 }), '#6b6d70');
    b.add('matte', rev([[0.71, -0.25], [0.71, -0.238], [0.5, -0.238]], 40), '#3d3f42');
    b.add('matte', plate(rough(0.7, 40, 0.014), { y: -0.24, h: 0.08, bevel: 0.022, crease: 24 }), '#8f8d84');
    for (let i = 0; i < 9; i++) {
      const p = [], q = []; for (let j = 0; j <= 8; j++) { const t = j / 8, r = 0.2 + t * 0.45, a = t * 0.95, w = (0.012 + 0.022 * t) / r; p.push(polar(r, a - w)); q.push(polar(r, a + w)); }
      b.add('matte', plate([...p, ...q.reverse()], { y: -0.166, h: 0.008, bevel: 0 }), '#4b4a47', { spin: i * 40 * DEG });
      b.add('matte', horn([[0.24, 0.35, -0.163], [0.42, 0.72, -0.158], [0.63, 1.12, -0.163]].map(([r, a, y]) => { const [x, z] = polar(r, a); return [x, y, z]; }), leaf(0.03), leaf(0.014), 7, 5), '#a9a69a', { spin: i * 40 * DEG });
    }
    b.add('metal', rev([[0.705, -0.225], [0.712, -0.215], [0.712, -0.195], [0.705, -0.185], [0.69, -0.185]], 44), '#6a5138');
    b.add('matte', rev([[0.17, -0.17], [0.165, -0.14], [0.115, -0.134], [0.1, -0.165], [0, -0.17]], 24), '#7b6a52');
    for (let i = 0; i < 9; i++) { const [x, z] = polar(0.03 + (i % 3) * 0.026, i * 2.4); b.add('gloss', ball(0.018, 6, 5), '#ffd257', { scale: [1.5, 0.8, 0.9], at: [x, -0.152, z] }); }
    b.add('matte', horn([[0.3, -0.158, 0], [0.55, -0.15, 0.0], [0.78, -0.165, 0.0]], (t) => 0.04 - 0.006 * t, () => 0.026, 6, 8), '#a5642c', { spin: 24 * DEG });
    b.add('matte', cyl(0.04, 0.034, 0.12, 10), '#c98442', { at: [0.74, -0.2, 0], spin: 24 * DEG });
    b.add('metal', torus(0.043, 0.012, 5, 14), b.trim, { at: [0.74, -0.16, 0], spin: 24 * DEG });
    for (const r of [0.38, 0.52]) b.add('metal', box(0.03, 0.03, 0.1, 0.006), b.trim, { at: [r, -0.143, 0], spin: 24 * DEG });
    if (b.tier >= 2) for (let i = 0; i < 6; i++) b.add('glow', box(0.05, 0.012, 0.012), '#ffce5a', { at: [0.735, -0.246, 0], spin: (i * 60 + 5) * DEG });
  },
  'dia-song-sinh'(b) {
    // Hai lưỡi mỏng khác dáng quay ngược nhau, giữa kẹp lõi điện
    const u = b.sub(), d = b.sub();
    const blade = (n, r0, r1, s) => { const o = []; for (let i = 0; i < n; i++) for (let j = 0; j < 7; j++) { const t = j / 7; o.push(polar(r0 + (r1 - r0) * t ** 1.8, s * (i + t) / n * TAU)); } return o; };
    u.add('metal', plate(blade(6, 0.52, 0.76, 1), { y: -0.172, h: 0.035, bevel: 0.01, seg: 1, holes: Array.from({ length: 6 }, (_, i) => arcPts(0.29, 0.43, (i * 60 + 12) * DEG, (i * 60 + 50) * DEG, 5)) }), '#48c4ff');
    u.add('metal', torus(0.48, 0.012, 5, 44), b.trim, { at: [0, -0.137, 0] });
    u.add('gloss', rev([[0.25, -0.17], [0.24, -0.14], [0.12, -0.132], [0, -0.132]], 28), '#0f3aa8');
    for (let i = 0; i < 6; i++) u.add('gloss', sector(0.53, 0.6, 37 * DEG, 50 * DEG, { y: -0.14, h: 0.01, bevel: 0.003, seg: 1, n: 5 }), '#eafaff', { spin: i * 60 * DEG });
    d.add('metal', plate(blade(9, 0.6, 0.78, -1), { y: -0.315, h: 0.035, bevel: 0.01, seg: 1 }), '#ffc833');
    d.add('gloss', plate(circ(0.52, 40), { y: -0.282, h: 0.012, bevel: 0.004, seg: 1 }), '#24304a');
    for (let i = 0; i < 9; i++) d.add('metal', gem(0.024), '#fff0b8', { scale: [1.4, 0.5, 0.8], at: [0.57, -0.278, 0], spin: i * 40 * DEG });
    b.add('metal', cyl(0.3, 0.3, 0.1, 24), '#1d2c52', { at: [0, -0.225, 0] });
    const n = 6 + b.tier * 2;
    for (let i = 0; i < n; i++) { const p = [], R = seeded(i + 5); for (let j = 0; j <= 6; j++) { const [x, z] = polar(0.36 + j * 0.055, (i / n * TAU) + (j % 2 ? 0.09 : -0.06) * (1 + R() * 0.5)); p.push([x, -0.228 + (R() - 0.5) * 0.05, z]); } b.add('glow', horn(p, taper(0.017, 0.45), taper(0.014, 0.45), 14, 4), '#8fe6ff', { k: 1.7 }); }
    b.add('glow', torus(0.33, 0.02, 6, 32), '#54cbff', { k: 1.4, at: [0, -0.228, 0] });
    b.anim((t) => { u.group.rotation.y = -t * 2.2; d.group.rotation.y = t * 2.2; });
  },
};

// ───────────────────────────────── KHỚP (y -0.50 .. -0.32, r <= 0.44)
const JOINTS = {
  'khop-goc'(b) {
    // Ống nhựa đen, ba ngàm móc chữ L
    b.add('matte', rev([[0.17, -0.5], [0.24, -0.49], [0.25, -0.4], [0.21, -0.385], [0.21, -0.33], [0, -0.33]], 32), '#262b34');
    for (let i = 0; i < 3; i++) {
      b.add('gloss', sector(0.2, 0.4, -19 * DEG, 19 * DEG, { y: -0.4, h: 0.075, bevel: 0.018 }), '#39414e', { spin: i * 120 * DEG });
      b.add('gloss', sector(0.345, 0.43, -19 * DEG, 32 * DEG, { y: -0.45, h: 0.13, bevel: 0.018 }), '#4a5464', { spin: i * 120 * DEG });
      b.add('metal', box(0.03, 0.05, 0.075, 0.008), b.trim, { at: [0.425, -0.385, 0], spin: (i * 120 + 5) * DEG });
      b.add('matte', box(0.012, 0.075, 0.05), '#12151b', { at: [0.248, -0.445, 0], spin: (i * 120 + 60) * DEG });
    }
    b.add('metal', torus(0.215, 0.014, 6, 32), b.trim, { at: [0, -0.338, 0] });
    b.add('metal', rev([[0.13, -0.33], [0.125, -0.32], [0.07, -0.32], [0.06, -0.345], [0, -0.345]], 20), '#9aa7b8');
    if (b.tier >= 2) for (let i = 0; i < 3; i++) b.add('glow', sector(0.372, 0.392, -14 * DEG, 27 * DEG, { y: -0.322, h: 0.008, bevel: 0, n: 6 }), '#bfe0ff', { k: 1.2, spin: i * 120 * DEG });
    if (b.tier >= 3) for (let i = 0; i < 3; i++) b.add('metal', gem(0.045), b.trim, { scale: [1.3, 0.6, 0.8], at: [0.29, -0.325, 0], spin: i * 120 * DEG });
  },
  'khop-lun'(b) {
    // Đế bẹt như giày sumo: đệm da mập, dây thừng bện quấn quanh, tua giấy trắng
    b.add('matte', puff(circ(0.4, 36), { y: -0.44, h: 0.09, pow: 0.4, skirt: 0.04 }), '#6b3f22');
    b.add('matte', rev([[0, -0.5], [0.33, -0.5], [0.385, -0.485], [0.4, -0.46]], 36), '#2f2119');
    for (let i = 0; i < 12; i++) b.add('matte', box(0.16, 0.014, 0.034, 0.004), '#8f5a30', { at: [0.27, -0.493, 0], spin: i * 30 * DEG });
    for (const ph of [0, 0.5]) { const T = 26, p = Array.from({ length: T * 6 }, (_, i) => { const a = i / (T * 6) * TAU, q = a * T + ph * TAU, r = 0.375 + 0.03 * Math.cos(q), [x, z] = polar(r, a); return [x, -0.405 + 0.03 * Math.sin(q), z]; }); b.add('matte', tube(p, 0.031, 190, 5, true), ph ? '#f0d79a' : '#cfa85a'); }
    // Bốn tua đỏ buộc nút vàng như đai lưng võ sĩ
    for (let i = 0; i < 4; i++) { const sp = (i * 90 + 45) * DEG; b.add('gloss', new THREE.ConeGeometry(0.05, 0.1, 9), '#e02a1e', { scale: [0.6, 1, 1], at: [0.408, -0.447, 0], spin: sp }); b.add('metal', ball(0.032, 10, 8), '#ffc53d', { at: [0.41, -0.385, 0], spin: sp }); b.add('metal', torus(0.036, 0.008, 5, 14), '#ffc53d', { scale: [0.6, 1, 1], at: [0.41, -0.448, 0], spin: sp }); }
    b.add('metal', rev([[0.23, -0.36], [0.225, -0.335], [0.15, -0.322], [0.13, -0.34], [0, -0.34]], 32), b.trim);
    if (b.tier >= 2) for (let i = 0; i < 4; i++) b.add('gloss', ball(0.04, 12, 8), '#e02a1e', { at: [0.4, -0.365, 0], spin: i * 90 * DEG });
  },
  'khop-ca-kheo'(b) {
    // Ba cây tre chống xoè, đốt tre, bàn đạp, dây buộc đỏ
    b.add('matte', cyl(0.13, 0.13, 0.055, 18), '#7a4a22', { at: [0, -0.35, 0] });
    b.add('metal', rev([[0.14, -0.345], [0.135, -0.322], [0.08, -0.32], [0.07, -0.335], [0, -0.335]], 20), b.trim);
    b.add('matte', cyl(0.05, 0.07, 0.15, 10), '#54331a', { at: [0, -0.42, 0] });
    for (let i = 0; i < 3; i++) {
      const a = i * 120 * DEG, L = (t) => [0.1 + 0.31 * t, -0.34 - 0.12 * t, 0], N = 4, w = (t) => 0.034 + 0.007 * Math.abs(t * 2 - 1) ** 3;
      for (let j = 0; j < N; j++) { const p = L(j / N), q = L((j + 0.94) / N), m = L((j + 0.5) / N); b.add('gloss', horn([p, m, q], w, w, 6, 9), j % 2 ? '#b8c94a' : '#d6cf5c', { spin: a }); b.add('matte', ball(0.041, 10, 6), '#6e7d22', { scale: [0.3, 1.06, 1.06], rot: [0, 0, -21 * DEG], at: q, spin: a }); }
      const m = L(0.52); b.add('gloss', horn([[m[0], m[1] - 0.005, -0.12], [m[0], m[1] - 0.005, 0], [m[0], m[1] - 0.005, 0.12]], () => 0.022, () => 0.022, 3, 7), '#e3dc86', { spin: a });
      for (let k = -1; k <= 1; k++) b.add('matte', torus(0.045, 0.011, 5, 12), k ? '#d42a1c' : '#ff5a3a', { rot: [0, 0, 63 * DEG], at: [m[0] + k * 0.02, m[1] - k * 0.01, 0], spin: a });
      b.add('matte', ball(0.05, 10, 7), '#3a2714', { scale: [1, 0.5, 1], at: [0.388, -0.462, 0], spin: a });
      if (b.tier >= 1) b.add('metal', torus(0.04, 0.01, 5, 12), b.trim, { rot: [0, 0, 63 * DEG], at: L(0.86), spin: a });
    }
    b.add('matte', tube([[0.21, -0.43, 0], [-0.105, -0.43, 0.182], [-0.105, -0.43, -0.182]], 0.01, 30, 5, true), '#d42a1c');
    if (b.tier >= 2) for (let i = 0; i < 3; i++) { const sp = (i * 120 + 60) * DEG; b.add('metal', ball(0.034, 12, 8), '#ffc53d', { at: [0.135, -0.46, 0], spin: sp }); b.add('metal', torus(0.034, 0.007, 4, 12), b.trim, { at: [0.135, -0.46, 0], spin: sp }); }
    if (b.tier >= 3) for (let i = 0; i < 3; i++) for (const s of [-1, 1]) b.add('gloss', horn([[0.2, -0.36, 0.02 * s], [0.27, -0.335, 0.07 * s], [0.33, -0.35, 0.13 * s]], leaf(0.024), leaf(0.005), 6, 6), '#7be03a', { spin: i * 120 * DEG });
  },
  'khop-chin-chot'(b) {
    // Vành răng cưa thép xoay, chín chốt vàng chĩa ra như vương miện
    const s = b.sub();
    s.add('metal', plate(gear(27, 0.29, 0.345, { duty: 0.08, slope: 0.1, skew: 0.18 }), { y: -0.375, h: 0.045, bevel: 0.007, seg: 1, holes: [circ(0.2, 32)] }), '#cdd7e4');
    b.add('metal', rev([[0.2, -0.5], [0.33, -0.495], [0.345, -0.46], [0.345, -0.405], [0.3, -0.39], [0, -0.39]], 45), '#3c4656');
    for (let i = 0; i < 9; i++) {
      const a = i * 40 * DEG;
      b.add('metal', plate([[0.3, -0.032], [0.395, -0.04], [0.44, 0.012], [0.395, 0.042], [0.3, 0.032]], { y: -0.475, h: 0.135, bevel: 0.014, seg: 1 }), '#ffc53d', { spin: a });
      b.add('metal', box(0.09, 0.02, 0.03, 0.005), '#fff0b8', { at: [0.335, -0.335, 0.008], spin: a });
      b.add('gloss', ball(0.013, 8, 6), '#1b2029', { at: [0.4, -0.337, 0.0], spin: a });
    }
    b.add('metal', rev([[0.19, -0.39], [0.19, -0.335], [0.165, -0.32], [0.09, -0.32], [0.08, -0.345], [0, -0.345]], 28), '#7d8ba0');
    b.add('metal', torus(0.19, 0.012, 6, 32), b.trim, { at: [0, -0.345, 0] });
    if (b.tier >= 2) for (let i = 0; i < 9; i++) b.add('glow', box(0.008, 0.03, 0.05), '#ffdf80', { at: [0.349, -0.435, 0], spin: (i * 40 + 20) * DEG, k: 1.2 });
    b.anim((t, st = {}) => { const n = t * 1.4 + (st.flash || 0), f = n % 1; s.group.rotation.y = -(Math.floor(n) + Math.min(1, f * 5)) * TAU / 27; });
  },
  'khop-tu-siet'(b) {
    // Đai ốc lục giác lớn, ren lộ, cờ-lê đỏ ngậm đầu ốc rồi tự xoay từng nấc
    b.add('metal', plate(circ(0.33, 6), { y: -0.47, h: 0.105, bevel: 0.028, seg: 2, holes: [circ(0.19, 30)] }), '#b9c3d0');
    b.add('metal', rev([[0.245, -0.367], [0.24, -0.357], [0.2, -0.355], [0.19, -0.37]], 36), b.trim);
    const th = [[0.15, -0.5]]; for (let i = 0; i < 5; i++) th.push([0.185, -0.488 + i * 0.027], [0.155, -0.475 + i * 0.027]); th.push([0.14, -0.362], [0, -0.362]);
    b.add('metal', rev(th, 28), '#8a7044');
    b.add('metal', rev([[0.2, -0.5], [0.36, -0.498], [0.37, -0.485], [0.36, -0.472], [0.2, -0.47]], 40), '#59636f');
    const w = b.sub();
    const head = [[0, 0.1], [0.1, 0.105], [0.14, 0.058], [0.05, 0.058], [0.015, 0], [0.05, -0.058], [0.14, -0.058], [0.1, -0.105], [0, -0.1], [-0.055, -0.045], [-0.2, -0.032], [-0.225, -0.062], [-0.28, -0.064], [-0.325, -0.03], [-0.325, 0.03], [-0.28, 0.064], [-0.225, 0.062], [-0.2, 0.032], [-0.055, 0.045]];
    w.add('gloss', plate(head.map(([x, z]) => [x - 0.085, z]), { y: -0.362, h: 0.034, bevel: 0.009, holes: [circ(0.026, 10, -0.355, 0)] }), '#ff4b22');
    w.add('metal', box(0.12, 0.012, 0.022, 0.003), '#ffe0c4', { at: [-0.21, -0.328, 0] });
    b.add('metal', plate(circ(0.056, 6), { y: -0.365, h: 0.045, bevel: 0.01, seg: 1 }), '#eef3f8');
    for (let i = 0; i < 6; i++) b.add('glow', box(0.012, 0.035, 0.07), '#ffb63a', { at: [0.284, -0.417, 0], spin: (i * 60 + 30) * DEG, k: b.tier >= 2 ? 1.3 : 0.55 });
    b.anim((t, st = {}) => { const n = t * 0.7, f = n % 1; w.group.rotation.y = (Math.floor(n) + (f < 0.35 ? Math.sin(f / 0.35 * Math.PI / 2) : 1)) * Math.PI / 3 + (st.flash || 0) * 0.8; });
  },
  'khop-ve-sau'(b) {
    // Vỏ ve hổ phách nằm ôm trụ khớp: đầu mắt lồi, bụng đốt, hai cặp cánh gân
    b.add('metal', rev([[0.1, -0.5], [0.15, -0.49], [0.15, -0.42], [0.11, -0.4], [0, -0.4]], 20), '#3a2a4c');
    b.add('metal', torus(0.152, 0.012, 6, 28), b.trim, { at: [0, -0.455, 0] });
    b.add('glow', ball(0.07, 14, 8), '#c46bff', { k: 1.1, scale: [1, 0.6, 1.7], at: [0, -0.4, 0.05] });
    for (let i = 0; i < 6; i++) { const z = 0.03 + i * 0.062, r = 0.135 - i * 0.017; b.add(i % 2 ? 'gloss' : 'glass', ball(r, 16, 8), i % 2 ? '#b8661a' : '#ffa62e', { scale: [1, 0.55, 0.36], at: [0, -0.385, z] }); }
    b.add('gloss', puff(smooth(bi([[0, -0.24], [0.09, -0.235], [0.15, -0.16], [0.145, -0.05], [0.1, 0.01], [0, 0.02]]), 26), { y: -0.4, h: 0.075, c: [0, -0.11], pow: 0.6, skirt: 0.04 }), '#d98324', { to: '#ffc04a' });
    b.add('matte', horn([[0, -0.323, -0.2], [0, -0.32, -0.12], [0, -0.327, -0.01]], leaf(0.01), leaf(0.006), 5, 5), '#3d1c08');
    b.add('gloss', ball(0.1, 16, 8), '#a85a16', { scale: [1.15, 0.5, 0.6], at: [0, -0.38, -0.27] });
    for (const s of [-1, 1]) {
      b.add('gloss', ball(0.048, 12, 8), '#e01f3c', { at: [0.115 * s, -0.37, -0.285] });
      b.add('matte', horn([[0.05 * s, -0.36, -0.31], [0.08 * s, -0.35, -0.37], [0.13 * s, -0.355, -0.42]], taper(0.008, 0.3), taper(0.008, 0.3), 5, 5), '#3d1c08');
      const W1 = smooth([[0.09 * s, -0.15], [0.24 * s, -0.17], [0.36 * s, -0.08], [0.42 * s, 0.1], [0.36 * s, 0.25], [0.25 * s, 0.2], [0.13 * s, 0.03]], 30);
      const W2 = smooth([[0.1 * s, 0.0], [0.2 * s, 0.13], [0.25 * s, 0.27], [0.19 * s, 0.37], [0.12 * s, 0.3], [0.08 * s, 0.12]], 22);
      b.add('glass', plate(W1, { y: -0.375, h: 0.014, bevel: 0.004, seg: 1 }), '#ffa52a'); b.add('glow', plate(W1, { y: -0.379, h: 0.004, bevel: 0 }), '#e8780a', { k: 0.5, to: '#ffc04a', axis: 'x' }); b.add('glow', plate(W2, { y: -0.404, h: 0.004, bevel: 0 }), '#c4520a', { k: 0.42 }); b.add('glass', plate(W2, { y: -0.4, h: 0.012, bevel: 0.004, seg: 1 }), '#ff7f1a');
      const vein = (pts, r = 0.006) => b.add('metal', tube(pts.map(([x, z]) => [x * s, -0.36, z]), r, 10, 4), '#c9791c');
      b.add('metal', tube(W1.map(([x, z]) => [x, -0.366, z]), 0.009, 36, 5, true), '#8a4a10');
      b.add('metal', tube(W2.map(([x, z]) => [x, -0.394, z]), 0.007, 26, 4, true), '#8a4a10');
      vein([[0.1, -0.12], [0.24, -0.08], [0.35, 0.04], [0.39, 0.15]]); vein([[0.12, -0.05], [0.24, 0.02], [0.34, 0.15], [0.35, 0.22]]); vein([[0.24, -0.08], [0.25, 0.02], [0.24, 0.17]], 0.005); vein([[0.33, 0.01], [0.3, 0.09]], 0.004); vein([[0.35, 0.05], [0.4, 0.06]], 0.004);
      for (let j = 0; j < 3; j++) b.add('matte', horn([[0.09 * s, -0.42, -0.18 + j * 0.09], [0.2 * s, -0.43, -0.23 + j * 0.1], [0.24 * s, -0.495, -0.24 + j * 0.11]], taper(0.016, 0.5), taper(0.016, 0.5), 7, 5), '#7a3f12');
    }
    if (b.tier >= 3) for (const s of [-1, 1]) b.add('glow', ball(0.014, 8, 6), '#e6b0ff', { k: 1.5, at: [0.36 * s, -0.36, 0.0] });
  },
  'khop-giam-chan'(b) {
    // Phuộc: ty bạc, lò xo vàng to, bình dầu phụ có ống đồng
    b.add('metal', rev([[0.16, -0.5], [0.34, -0.5], [0.365, -0.487], [0.36, -0.475], [0.2, -0.468], [0, -0.468]], 40), '#2c3340');
    b.add('metal', rev([[0.1, -0.47], [0.1, -0.35], [0, -0.35]], 24), '#f1f6fb');
    b.add('gloss', rev([[0.155, -0.47], [0.15, -0.425], [0.105, -0.415]], 24), '#d6202a');
    const cap = b.sub(), sp = b.sub();
    cap.add('metal', rev([[0.12, -0.365], [0.19, -0.362], [0.195, -0.345], [0.17, -0.328], [0.11, -0.322], [0.08, -0.322], [0.07, -0.34], [0, -0.34]], 32), '#dfe7f0');
    cap.add('metal', torus(0.192, 0.011, 6, 32), b.trim, { at: [0, -0.35, 0] });
    for (let i = 0; i < 3; i++) cap.add('metal', plate([[0.15, -0.05], [0.262, -0.026], [0.262, 0.026], [0.15, 0.05]], { y: -0.36, h: 0.03, bevel: 0.007, seg: 1 }), '#2c3340', { spin: (i * 120 + 60) * DEG });
    sp.add('metal', tube(coil(1, 0, 0.098, 3.1, 14).map(([x, y, z]) => { const r = 0.325 - y * 0.95; return [x * r, y, z * r]; }), 0.026, 110, 8), '#ffb51e');
    sp.group.position.y = -0.466;
    b.add('gloss', horn([[0.385, -0.425, -0.12], [0.385, -0.425, 0], [0.385, -0.425, 0.12]], () => 0.05, () => 0.05, 4, 12), '#d6202a');
    for (const z of [-0.13, 0.13]) b.add('metal', ball(0.05, 12, 8), '#dfe7f0', { scale: [1, 1, 0.4], at: [0.385, -0.425, z] });
    b.add('metal', tube([[0.385, -0.47, 0.06], [0.36, -0.49, 0.1], [0.28, -0.485, 0.12]], 0.014, 10, 6), '#c98442');
    if (b.tier >= 2) b.add('glow', torus(0.345, 0.009, 5, 40), '#ffd76a', { k: 1.2, at: [0, -0.474, 0] });
    if (b.tier >= 3) for (let i = 0; i < 3; i++) cap.add('metal', gem(0.032), b.trim, { scale: [1, 0.6, 1], at: [0.14, -0.327, 0], spin: i * 120 * DEG });
    b.anim((t, st = {}) => { const k = 0.5 + 0.5 * Math.sin(t * 5), q = Math.max(st.flash || 0, 0.12 * k); cap.group.position.y = -0.045 * q; sp.group.scale.y = 1 - 0.42 * q; });
  },
};

// ───────────────────────────────── MŨI (y -0.74 .. -0.50, r <= 0.24, chạm sàn -0.74)
const TIPS = {
  'mui-goc'(b) {
    // Nửa cầu nhựa trong, lõi sao màu nhìn xuyên qua
    const p = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; p.push([0.205 * Math.sin(a), -0.545 - 0.195 * Math.cos(a)]); }
    b.add('glass', lathe([...p, [0.205, -0.535]], 36), '#bfe4ff');
    ['#ff3a2a', '#ffc21e', '#2a8cff', '#25c46a'].forEach((c, i) => { const P = (r, y, a) => { const [x, z] = polar(r, a + i * TAU / 4); return [x, y, z]; }; b.add('glow', horn([P(0.03, -0.545, 0), P(0.105, -0.595, 0.5), P(0.1, -0.66, 1.15), P(0.02, -0.712, 1.7)], (t) => 0.008 + 0.034 * Math.sin(Math.PI * t), (t) => 0.004 + 0.012 * Math.sin(Math.PI * t), 14, 8), c, { k: 1.05 }); });
    b.add('gloss', rev([[0.205, -0.548], [0.226, -0.54], [0.226, -0.512], [0.2, -0.5], [0, -0.5]], 36), '#3c7fd6');
    for (let i = 0; i < 12; i++) b.add('gloss', box(0.014, 0.026, 0.03, 0.004), '#9fb2c8', { at: [0.225, -0.526, 0], spin: i * 30 * DEG });
    b.add('metal', torus(0.208, 0.011, 6, 32), b.trim, { at: [0, -0.55, 0] });
    if (b.tier >= 2) b.add('glow', ball(0.026 + b.tier * 0.006, 12, 8), '#fff2b0', { k: 1.4, at: [0, -0.63, 0] });
    b.add('gloss', rev([[0.16, -0.502], [0.155, -0.492], [0.12, -0.49], [0.115, -0.502]], 30), '#f2f7ff');
    for (let i = 0; i < 3; i++) b.add('matte', sector(0.04, 0.095, -32 * DEG, 32 * DEG, { y: -0.502, h: 0.006, bevel: 0, n: 6 }), '#0c1a34', { spin: i * 120 * DEG });
  },
  'mui-phang'(b) {
    // Trụ đỏ loe như chân tượng, mặt đáy phẳng rộng xẻ chữ thập
    for (let q = 0; q < 4; q++) { const o = [polar(0.05, 45 * DEG)]; for (let i = 0; i <= 8; i++) o.push(polar(0.215, (9 + 72 * i / 8) * DEG)); b.add('gloss', plate(o, { y: -0.74, h: 0.085, bevel: 0.014, seg: 1 }), '#e51f2c', { spin: q * 90 * DEG }); }
    b.add('matte', cyl(0.19, 0.19, 0.05, 28), '#3d0a10', { at: [0, -0.68, 0] });
    b.add('gloss', rev([[0.215, -0.66], [0.2, -0.63], [0.13, -0.585], [0.12, -0.55], [0.17, -0.52], [0.17, -0.5], [0, -0.5]], 32), '#c11220', { to: '#ff4a3c' });
    b.add('metal', torus(0.126, 0.018, 7, 28), b.trim, { at: [0, -0.568, 0] });
    for (let i = 0; i < 4; i++) b.add('metal', box(0.02, 0.05, 0.028, 0.004), '#ffd9c8', { rot: [0, 0, 0.9], at: [0.17, -0.615, 0], spin: (i * 90 + 45) * DEG });
    if (b.tier >= 2) for (let i = 0; i < 4; i++) b.add('metal', sector(0.206, 0.222, -24 * DEG, 24 * DEG, { y: -0.712, h: 0.024, bevel: 0.004, seg: 1, n: 6 }), b.trim, { spin: (i * 90 + 45) * DEG });
    if (b.tier >= 3) for (let i = 0; i < 4; i++) b.add('glow', box(0.1, 0.012, 0.018), '#ff9a6a', { k: 1.4, at: [0.12, -0.7, 0], spin: i * 90 * DEG });
    for (const a of [0, 90]) b.add('matte', box(0.24, 0.008, 0.04), '#3d0a10', { at: [0, -0.498, 0], spin: a * DEG });
    b.add('metal', torus(0.145, 0.011, 5, 28), b.trim, { at: [0, -0.499, 0] });
  },
  'mui-kim'(b) {
    // Kim thép cực mảnh mọc từ đài hoa vàng
    b.add('metal', rev([[0, -0.74], [0.007, -0.728], [0.022, -0.66], [0.034, -0.6], [0.04, -0.55], [0, -0.55]], 20, 40), '#f4f8fc');
    b.add('metal', rev([[0.046, -0.615], [0.052, -0.605], [0.046, -0.595], [0.05, -0.585], [0.056, -0.575], [0.05, -0.565], [0, -0.56]], 20), '#7e8a9b');
    for (let i = 0; i < 6; i++) b.add('metal', horn([[0.06, -0.51, 0], [0.125, -0.545, 0], [0.105, -0.6, 0], [0.05, -0.64, 0]], leaf(0.04), leaf(0.012), 9, 6), i % 2 ? '#ffc53d' : '#e0932a', { spin: i * 60 * DEG });
    b.add('metal', rev([[0.1, -0.53], [0.175, -0.52], [0.18, -0.508], [0.16, -0.5], [0, -0.5]], 30), '#495363');
    b.add('metal', torus(0.172, 0.01, 6, 30), b.trim, { at: [0, -0.519, 0] });
    for (let i = 0; i < 6; i++) b.add('gloss', gem(0.02), '#e8163c', { scale: [1, 0.8, 1], at: [0.145, -0.533, 0], spin: (i * 60 + 30) * DEG });
    if (b.tier >= 2) b.add('glow', torus(0.045, 0.006, 5, 18), '#cfeaff', { k: 1.3, at: [0, -0.648, 0] });
    b.add('metal', plate(gear(6, 0.045, 0.14, { duty: 0.02, slope: 0.48 }), { y: -0.502, h: 0.016, bevel: 0.006, seg: 1 }), '#ffc53d'); b.add('gloss', gem(0.034), '#e8163c', { scale: [1, 0.5, 1], at: [0, -0.486, 0] });
  },
  'mui-bi'(b) {
    // Bi thép nằm lỏng trong ổ bốn vấu
    const s = b.sub();
    s.add('metal', ball(0.112, 22, 16), '#eef4fa');
    s.add('metal', torus(0.1125, 0.006, 4, 32), '#5b6878'); s.add('metal', torus(0.1125, 0.006, 4, 32).rotateX(Math.PI / 2), '#5b6878');
    s.group.position.y = -0.628;
    b.add('metal', rev([[0.105, -0.56], [0.2, -0.572], [0.225, -0.55], [0.225, -0.515], [0.2, -0.5], [0, -0.5]], 36), '#a0702c');
    for (let i = 0; i < 4; i++) { b.add('metal', horn([[0.195, -0.55, 0], [0.19, -0.62, 0], [0.128, -0.672, 0]], (t) => 0.04 - 0.012 * t, (t) => 0.024 - 0.008 * t, 8, 8), '#d99a3a', { spin: i * 90 * DEG }); b.add('metal', ball(0.017, 8, 6), '#fff0c8', { at: [0.215, -0.58, 0], spin: i * 90 * DEG }); }
    for (let i = 0; i < 8; i++) b.add('gloss', ball(0.02, 8, 6), '#2a313c', { at: [0.222, -0.532, 0], spin: (i * 45 + 22.5) * DEG });
    b.add('metal', torus(0.212, 0.009, 6, 32), b.trim, { at: [0, -0.505, 0] });
    if (b.tier >= 2) for (let i = 0; i < 4; i++) b.add('gloss', gem(0.028 + b.tier * 0.003), '#ffb52e', { k: 1.6, scale: [0.7, 1.4, 1], at: [0.176, -0.592, 0], spin: (i * 90 + 45) * DEG });
    b.add('metal', plate(gear(8, 0.11, 0.165, { duty: 0.4, slope: 0.1 }), { y: -0.502, h: 0.014, bevel: 0.005, seg: 1, holes: [circ(0.07, 20)] }), '#ffd98a'); b.add('gloss', cyl(0.07, 0.07, 0.006, 20), '#20262f', { at: [0, -0.498, 0] });
    b.anim((t) => { s.group.rotation.set(t * 3.1, t * 0.7, t * 2.3); });
  },
  'mui-cao-su'(b) {
    // Lốp đua nằm: gai chữ V quanh vai, sọc trắng, mâm vàng
    b.add('matte', rev([[0, -0.738], [0.12, -0.74], [0.185, -0.73], [0.205, -0.7], [0.205, -0.6], [0.18, -0.575], [0.1, -0.57]], 36), '#c8161c');
    for (let i = 0; i < 14; i++) { const a = i * 360 / 14 * DEG; for (const s of [-1, 1]) b.add('matte', box(0.034, 0.078, 0.026, 0.008), '#8c0a10', { rot: [s * 0.62, 0, 0], at: [0.207, -0.65 + s * 0.029, 0], spin: a }); }
    b.add('matte', plate(gear(7, 0.05, 0.13, { duty: 0.3, slope: 0.08, skew: 0.2 }), { y: -0.7405, h: 0.01, bevel: 0 }), '#4a0508');
    b.add('gloss', torus(0.176, 0.009, 5, 36), '#ffffff', { at: [0, -0.578, 0] });
    b.add('metal', rev([[0.15, -0.585], [0.14, -0.55], [0.1, -0.535], [0.09, -0.5], [0, -0.5]], 28), b.tier ? b.trim : '#e0a94a');
    for (let i = 0; i < 5; i++) b.add('metal', horn([[0.05, -0.515, 0], [0.1, -0.545, 0], [0.145, -0.572, 0]], () => 0.018, () => 0.014, 4, 6), '#3a414d', { spin: i * 72 * DEG });
    b.add('metal', cyl(0.13, 0.15, 0.02, 28), '#2b313b', { at: [0, -0.508, 0] });
    for (let i = 0; i < 5; i++) b.add('metal', cyl(0.02, 0.016, 0.016, 6), '#ffcf6a', { at: [0.09, -0.492, 0], spin: i * 72 * DEG });
    b.add('gloss', cyl(0.036, 0.03, 0.014, 5), '#e51f2c', { at: [0, -0.492, 0] });
    if (b.tier >= 2) b.add('glow', torus(0.2, 0.008, 5, 36), '#ff6a1a', { k: 1.3, at: [0, -0.722, 0] });
    if (b.tier >= 3) b.add('metal', torus(0.196, 0.01, 5, 36), b.trim, { at: [0, -0.59, 0] });
  },
  'mui-banh-rang'(b) {
    // Bánh răng đồng mười hai răng to bè, trục thép, bánh răng con bên dưới
    const holes = Array.from({ length: 4 }, (_, i) => circ(0.026, 10, ...polar(0.115, (i * 90 + 45) * DEG)));
    b.add('metal', plate(gear(12, 0.182, 0.24, { duty: 0.3, slope: 0.12 }), { y: -0.655, h: 0.075, bevel: 0.011, seg: 1, holes }), '#d98a3a');
    b.add('gloss', rev([[0.168, -0.582], [0.162, -0.57], [0.085, -0.568]], 32), '#1f5fd0'); b.add('gloss', rev([[0.1, -0.662], [0.15, -0.664], [0.155, -0.655]], 28), '#1f5fd0');
    b.add('metal', plate(gear(8, 0.07, 0.1, { duty: 0.3, slope: 0.12 }), { y: -0.7, h: 0.045, bevel: 0.007, seg: 1 }), '#8f4f1c');
    b.add('metal', rev([[0, -0.74], [0.036, -0.734], [0.05, -0.715], [0.05, -0.55], [0.085, -0.535], [0.12, -0.52], [0.12, -0.5], [0, -0.5]], 24), '#c9d3df');
    b.add('metal', torus(0.058, 0.014, 6, 20), b.trim, { at: [0, -0.565, 0] });
    for (let i = 0; i < 3; i++) b.add('glow', box(0.05, 0.01, 0.012), '#7fdcff', { at: [0.115, -0.5695, 0], spin: i * 120 * DEG, k: 1.2 });
    if (b.tier >= 2) for (let i = 0; i < 12; i++) b.add('metal', ball(0.01, 6, 5), b.trim, { at: [0.205, -0.58, 0], spin: (i * 30 + 21.5) * DEG });
    for (let i = 0; i < 3; i++) b.add('gloss', cyl(0.024, 0.02, 0.014, 12), '#1f5fd0', { at: [0.07, -0.494, 0], spin: i * 120 * DEG }); b.add('metal', cyl(0.026, 0.022, 0.012, 6), '#d98a3a', { at: [0, -0.494, 0] });
  },
  'mui-bang'(b) {
    // Lưỡi giày trượt băng: sống dài một phương, mũi cong hất lên, đế giày trắng
    const blade = smooth([[-0.235, -0.6], [-0.225, -0.68], [-0.14, -0.733], [0, -0.74], [0.13, -0.733], [0.205, -0.68], [0.24, -0.57], [0.21, -0.585], [0.175, -0.65], [0.1, -0.68], [-0.1, -0.68], [-0.185, -0.65], [-0.215, -0.59]], 44);
    for (let i = 0; i < 3; i++) b.add('metal', new THREE.ConeGeometry(0.013, 0.04, 4), '#e8f4fa', { rot: [0, 0, -1.25 - i * 0.18], at: [0.226 - i * 0.012, -0.625 - i * 0.026, 0] });
    b.add('glass', bent(blade, 0.04, 0.016), '#3fc4ff');
    b.add('gloss', bent(blade.map(([x, y]) => [x * 0.985, -0.66 + (y + 0.66) * 0.96]), 0.016, 0.005), '#8fe0ff');
    for (const x of [-0.12, 0.1]) { b.add('metal', cyl(0.03, 0.024, 0.14, 10), '#dfe8f0', { at: [x, -0.618, 0] }); b.add('metal', torus(0.03, 0.01, 5, 14), b.trim, { at: [x, -0.6, 0] }); }
    b.add('gloss', plate(smooth([[-0.2, 0], [-0.15, 0.07], [0, 0.062], [0.13, 0.085], [0.215, 0.0], [0.13, -0.085], [0, -0.062], [-0.15, -0.07]], 30).map(([x, z]) => [x * 0.95, z * 0.93]), { y: -0.572, h: 0.026, bevel: 0.008, seg: 1 }), '#1f6fd0');
    b.add('gloss', puff(smooth([[-0.2, 0], [-0.15, 0.07], [0, 0.062], [0.13, 0.085], [0.215, 0.0], [0.13, -0.085], [0, -0.062], [-0.15, -0.07]], 30), { y: -0.545, h: 0.04, pow: 0.3, skirt: 0.012 }), '#ffffff');
    b.add('gloss', rev([[0.1, -0.52], [0.1, -0.5], [0, -0.5]], 24), '#2f86d8');
    b.add('metal', torus(0.1, 0.012, 6, 26), b.trim, { at: [0, -0.51, 0] });
    for (let i = 0; i < 5; i++) { const a = -0.6 + i * 0.3; b.add('glass', gem(0.032 - Math.abs(i - 2) * 0.004), '#dffaff', { scale: [0.6, 1.5, 0.6], rot: [0, 0, a], at: [-0.17 + i * 0.075, -0.57, i % 2 ? 0.05 : -0.05] }); }
    if (b.tier >= 2) for (const s of [-1, 1]) for (let i = 0; i < b.tier; i++) b.add('metal', horn([[0.05 - i * 0.02, -0.535 + i * 0.012, 0.07 * s], [-0.06 - i * 0.02, -0.53 + i * 0.014, 0.105 * s], [-0.17 + i * 0.012, -0.515 + i * 0.008, 0.135 * s]], leaf(0.012), leaf(0.02), 6, 6), b.trim);
    for (let i = 0; i < 3; i++) { b.add('gloss', box(0.15, 0.008, 0.016), '#ffffff', { at: [0, -0.497, 0], spin: i * 60 * DEG }); for (const s of [-1, 1]) for (const e of [-1, 1]) b.add('gloss', box(0.032, 0.008, 0.011), '#ffffff', { rot: [0, 0.8 * s * e, 0], at: [0.056 * s, -0.497, 0.011 * e], spin: i * 60 * DEG }); }
  },
  'mui-bien-hinh'(b) {
    // Ống lồng ba lớp lục giác; dưới nửa sức quay thì rút lên, kim tím lộ ra
    const hex = (r, y, h, c, S) => S.add('metal', plate(circ(r, 6), { y, h, bevel: 0.012, seg: 1, holes: [circ(0.035, 12)] }), c);
    hex(0.225, -0.585, 0.085, '#6a4f9c', b);
    b.add('metal', torus(0.19, 0.011, 6, 6), b.trim, { at: [0, -0.501, 0] });
    b.add('glow', plate(circ(0.196, 6), { y: -0.594, h: 0.014, bevel: 0, holes: [circ(0.04, 12)] }), '#b04bff', { k: 1.5 });
    const s = b.sub(), n = b.sub();
    hex(0.186, -0.665, 0.075, '#a48fd6', s); s.add('glow', plate(circ(0.15, 6), { y: -0.674, h: 0.014, bevel: 0, holes: [circ(0.04, 12)] }), '#e06bff', { k: 1.5 }); hex(0.142, -0.74, 0.07, '#e6dcfa', s);
    n.add('metal', rev([[0, -0.74], [0.006, -0.73], [0.026, -0.65], [0.03, -0.56], [0, -0.56]], 14), '#f7ecff'); n.add('metal', torus(0.021, 0.005, 5, 14), '#e85bff', { at: [0, -0.675, 0] });
    for (let i = 0; i < 6; i++) b.add('gloss', box(0.012, 0.04, 0.05, 0.004), i % 2 ? '#c46bff' : '#241736', { at: [0.194, -0.543, 0], spin: (i * 60 + 30) * DEG });
    let k = 0, last = null;
    if (b.tier >= 2) for (let i = 0; i < 6; i++) b.add('metal', horn([[0.19, -0.56, 0], [0.225, -0.585, 0], [0.215, -0.63, 0]], taper(0.022, 0.7), taper(0.016, 0.7), 5, 5), b.trim, { spin: i * 60 * DEG });
    b.anim((t, st = {}) => { const g = st.half ? 1 : 0, dt = last === null ? 9 : Math.max(0, Math.min(0.1, t - last)); last = t; k += (g - k) * Math.min(1, dt * 9); s.group.position.y = 0.115 * k; n.group.position.y = 0.05 * (1 - k); });
  },
};

// ───────────────────────────────── BỆ PHÓNG (dài khoảng 2, tâm ở gốc)
const LAUNCHERS = {
  'day-keo'(b) {
    // Hộp phóng đen tay cầm cong, dây răng cam xuyên ngang, khoen kéo
    b.add('gloss', rev([[0.3, -0.3], [0.4, -0.26], [0.42, 0.02], [0.36, 0.12], [0.2, 0.16], [0, 0.17]], 40).translate(-0.15, 0.2, 0), '#2a303b');
    b.add('gloss', bent(smooth([[-0.42, 0.28], [-0.2, 0.32], [-0.18, 0.0], [-0.3, -0.35], [-0.42, -0.78], [-0.66, -0.76], [-0.62, -0.3], [-0.56, 0.05]], 34), 0.24, 0.05), '#1c212a');
    for (let i = 0; i < 5; i++) b.add('matte', box(0.2, 0.035, 0.26, 0.012), '#ff7a1a', { rot: [0, 0, 0.22], at: [-0.4 - i * 0.03, -0.12 - i * 0.12, 0] });
    b.add('metal', rev([[0.24, 0.36], [0.24, 0.39], [0.12, 0.41], [0, 0.41]], 28).translate(-0.15, 0, 0), b.trim);
    b.add('metal', plate(gear(16, 0.16, 0.2, { duty: 0.3, slope: 0.12 }), { y: 0.4, h: 0.04, bevel: 0.008, seg: 1 }), '#c8d2de', { at: [-0.15, 0, 0] });
    const s = b.sub(), strip = [[-0.95, 0.045]]; for (let i = 0; i < 30; i++) { const x = -0.92 + i * 0.05; strip.push([x, 0.045], [x + 0.02, 0.085], [x + 0.034, 0.045]); } strip.push([0.66, 0.045], [0.66, -0.05], [-0.95, -0.05]);
    s.add('gloss', plate(strip, { y: 0.13, h: 0.05, bevel: 0.008, seg: 1 }), '#ffa838', { at: [0, 0, 0.3] });
    s.add('gloss', torus(0.17, 0.045, 10, 28), '#ff9a2e', { at: [0.82, 0.155, 0.3] }); s.add('gloss', box(0.1, 0.07, 0.16, 0.02), '#ffb65c', { at: [0.64, 0.155, 0.3] });
    b.add('gloss', box(0.5, 0.17, 0.16, 0.03), '#3a4352', { at: [-0.15, 0.155, 0.32] });
    for (const x of [-0.32, 0.02]) bolt(b, x, 0.24, 0.32, 0.035);
    b.add('metal', rev([[0.16, -0.24], [0.2, -0.22], [0.2, -0.05], [0, -0.05]], 24).translate(-0.05, 0, 0), '#8d99aa');
    miniTop(b, [-0.05, -0.36, 0], 0.27, '#ff5a2a');
    if (b.tier >= 2) for (let i = 0; i < 6; i++) { const [x, z] = polar(0.415, (i * 60 + 30) * DEG); if (z < 0.25) b.add('metal', box(0.03, 0.2, 0.07, 0.006), b.trim, { rot: [0, -(i * 60 + 30) * DEG, 0], at: [x - 0.15, 0.08, z] }); }
    if (b.tier >= 2) b.add('metal', torus(0.4, 0.02, 6, 40), b.trim, { at: [-0.15, -0.05, 0] });
    b.anim((t, st = {}) => { s.group.position.x = st.pull ?? 0.05 * Math.sin(t * 2); });
  },
  'kiem-phong'(b) {
    // Kiếm dài lưỡi sáng, chắn kiếm cánh chim, con quay nằm trong ổ ở chuôi
    const bl = (w, h, c, m) => b.add(m, plate([[-0.32, -w], [0.72, -w * 0.82], [1.0, 0], [0.72, w * 0.82], [-0.32, w]], { y: -h / 2, h, bevel: Math.min(0.03, h * 0.4), seg: 1 }), c);
    bl(0.115, 0.055, '#cfe6ff', 'metal'); bl(0.05, 0.085, '#2a6be0', 'gloss');
    for (const s of [-1, 1]) {
      b.add('glow', plate([[-0.25, 0.108 * s], [0.71, 0.09 * s], [0.985, 0], [0.73, 0.115 * s], [-0.25, 0.132 * s]], { y: -0.012, h: 0.024, bevel: 0 }), '#5ef0ff', { k: 1.5 });
      b.add('gloss', horn([[-0.4, 0, 0.05 * s], [-0.36, 0, 0.22 * s], [-0.24, 0.0, 0.36 * s], [-0.06, 0.0, 0.42 * s]], leaf(0.075), leaf(0.06), 12, 9), '#1b4fc4');
      b.add('metal', horn([[-0.44, 0.03, 0.05 * s], [-0.44, 0.04, 0.2 * s], [-0.36, 0.03, 0.33 * s]], leaf(0.035), leaf(0.03), 9, 7), b.trim);
    }
    for (let i = 0; i < 3; i++) b.add('glow', plate([[0.02, 0], [0.06, 0.03], [0.12, 0], [0.06, -0.03]], { y: 0.042, h: 0.008, bevel: 0 }), '#a8fbff', { at: [-0.12 + i * 0.24, 0, 0], k: 1.4 });
    b.add('metal', rev([[0, -0.13], [0.2, -0.12], [0.24, -0.06], [0.24, 0.03], [0.19, 0.05], [0.18, 0.01], [0, 0.01]], 32).translate(-0.46, 0, 0), '#3b4c74');
    b.add('matte', cyl(0.055, 0.055, 0.34, 14).rotateZ(Math.PI / 2), '#17213a', { at: [-0.82, 0, 0] });
    for (let i = 0; i < 5; i++) b.add('gloss', torus(0.06, 0.013, 6, 16).rotateZ(Math.PI / 2 + 0.35), '#3fe0b0', { at: [-0.71 - i * 0.055, 0, 0] });
    b.add('metal', gem(0.095, 0), b.trim, { scale: [0.9, 1, 1], at: [-1.02, 0, 0] });
    const s = b.sub(); miniTop(s, [0, 0, 0], 0.19, '#3fe0b0'); s.group.position.set(-0.46, 0.12, 0);
    if (b.tier >= 2) for (const s of [-1, 1]) for (let i = 0; i < b.tier; i++) b.add('metal', horn([[0.3 + i * 0.2, 0, 0.09 * s], [0.4 + i * 0.2, 0, 0.17 * s], [0.52 + i * 0.2, 0, 0.185 * s]], leaf(0.035), leaf(0.014), 6, 6), b.trim);
    b.anim((t) => { s.group.rotation.y = -t * 7; });
  },
  'may-mai'(b) {
    // Máy mài góc: thân cam đen, đầu hộp số, đĩa đá có chắn, chùm tia lửa
    const X = (prof, seg = 28) => rev(prof, seg).rotateZ(-Math.PI / 2);
    b.add('gloss', X([[0, -0.92], [0.13, -0.92], [0.165, -0.86], [0.15, -0.6], [0.13, -0.35], [0.15, -0.1], [0.185, -0.04], [0.185, 0.18], [0.15, 0.22], [0, 0.22]]), '#ff9c30');
    b.add('matte', X([[0.156, -0.62], [0.168, -0.6], [0.152, -0.34], [0.166, -0.14], [0.15, -0.12]]), '#20242c');
    for (let i = 0; i < 8; i++) b.add('matte', box(0.03, 0.03, 0.2, 0.008), '#14171d', { at: [-0.88 + i * 0.035, 0.145, 0] });
    for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.35; b.add('matte', box(0.16, 0.012, 0.024), '#1b1e25', { rot: [a, 0, 0], at: [0.07, 0.187 * Math.cos(a), 0.187 * Math.sin(a)] }); }
    b.add('metal', rev([[0.13, -0.2], [0.19, -0.16], [0.2, 0.1], [0.15, 0.18], [0, 0.19]], 24).translate(0.42, 0, 0), '#c6cfda'); b.add('metal', X([[0.17, 0.2], [0.17, 0.3], [0, 0.3]]), '#98a4b4');
    for (const s of [-1, 1]) bolt(b, 0.42 + 0.09 * s, 0.17, 0.09 * s, 0.035, '#5c6878');
    const hw = (t) => 0.045 + 0.02 * Math.sin(t * Math.PI * 3) ** 2;
    b.add('gloss', horn([[0.42, 0, -0.16], [0.42, 0.02, -0.4], [0.42, 0.02, -0.62]], hw, hw, 16, 10), '#20242c'); b.add('metal', cyl(0.07, 0.07, 0.03, 16).rotateX(Math.PI / 2), b.trim, { at: [0.42, 0.01, -0.2] });
    b.add('metal', sector(0.1, 0.5, 105 * DEG, 285 * DEG, { y: -0.27, h: 0.03, bevel: 0.008 }), '#434c5a', { at: [0.42, 0, 0] }); b.add('metal', sector(0.475, 0.5, 105 * DEG, 285 * DEG, { y: -0.38, h: 0.12, bevel: 0.006, seg: 1 }), '#434c5a', { at: [0.42, 0, 0] });
    const s = b.sub();
    s.add('matte', rev([[0, -0.03], [0.45, -0.03], [0.455, 0.015], [0.2, 0.02], [0, 0.01]], 44), '#8a5a4a', { to: '#4d332c', axis: 'r' }); s.add('glow', torus(0.45, 0.014, 5, 44), '#ff9a2a', { k: 1.6 }); s.add('metal', cyl(0.1, 0.08, 0.06, 6), '#e0e7ef', { at: [0, -0.05, 0] });
    for (let i = 0; i < 8; i++) s.add('metal', sector(0.2, 0.4, -4 * DEG, 4 * DEG, { y: 0.012, h: 0.012, bevel: 0.003, seg: 1, n: 2 }), '#c9a08c', { spin: i * 45 * DEG });
    s.group.position.set(0.42, -0.32, 0);
    const R = seeded(9), sp = b.sub();
    for (let i = 0; i < 18; i++) { const L = 0.14 + R() * 0.34, a = 0.35 + R() * 0.8, e = (R() - 0.35) * 0.5, x = Math.cos(a), z = Math.sin(a), o = 0.02 + R() * 0.16; sp.add('glow', horn([[x * o, e * o, z * o], [x * (o + L * 0.5), e * (o + L * 0.6), z * (o + L * 0.5)], [x * (o + L), e * (o + L) - 0.06, z * (o + L)]], taper(0.013, 0.6), taper(0.013, 0.6), 4, 4), i % 3 ? '#ffb02e' : '#fff2b0', { k: 1.7 }); }
    sp.group.position.set(0.58, -0.32, 0.42);
    b.add('matte', tube([[-0.92, 0, 0], [-1.02, -0.03, 0], [-1.05, -0.16, 0.05], [-0.96, -0.3, 0.08], [-0.98, -0.42, 0.02]], 0.03, 20, 7), '#14171d');
    if (b.tier >= 2) for (let i = 0; i < 2 + b.tier; i++) b.add('gloss', horn([[0.16, 0.16, -0.09 + i * 0.05], [-0.0, 0.18, -0.09 + i * 0.05], [-0.16 - (i % 2) * 0.12, 0.155, -0.08 + i * 0.045]], taper(0.03, 0.6), taper(0.02, 0.6), 6, 6), '#ffe23a');
    b.anim((t) => { s.group.rotation.y = -t * 14; const f = 0.75 + 0.35 * Math.abs(Math.sin(t * 23)); sp.group.scale.set(f, f, f); });
  },
  'na-thun'(b) {
    // Chạc cây to còn mắt gỗ, dây thun đỏ kéo căng, bao da ôm con quay
    const V = (p, w, c, o) => b.add('matte', horn(p, w, w, 16, 9), c, o);
    V([[0.02, -1, 0], [-0.03, -0.62, 0.02], [0.02, -0.3, 0], [0, -0.08, 0]], (t) => 0.135 - 0.012 * Math.sin(t * 9), '#7a4a22');
    V([[0, -0.2, 0], [-0.16, 0.06, 0], [-0.4, 0.36, 0.02], [-0.47, 0.86, 0]], (t) => 0.125 - 0.04 * t + 0.01 * Math.sin(t * 14), '#8a5528', { to: '#a86b35' });
    V([[0, -0.2, 0], [0.17, 0.05, 0], [0.4, 0.34, -0.02], [0.48, 0.82, 0]], (t) => 0.12 - 0.035 * t + 0.01 * Math.sin(t * 11 + 1), '#8a5528', { to: '#a86b35' });
    V([[0.02, -0.55, 0], [0.16, -0.46, 0.02], [0.24, -0.33, 0.03]], (t) => 0.055 * (1 - t * 0.35), '#8a5528'); b.add('matte', cyl(0.036, 0.036, 0.012, 9), '#e4b878', { rot: [0, 0, -0.55], at: [0.243, -0.322, 0.03] });
    for (const [x, y] of [[-0.47, 0.862], [0.48, 0.822]]) { b.add('matte', cyl(0.086, 0.084, 0.02, 14), '#e8c08a', { at: [x, y, 0] }); b.add('matte', torus(0.045, 0.006, 4, 16), '#b07c42', { at: [x, y + 0.011, 0] }); }
    for (const [x, y, z] of [[0.05, -0.78, 0.115], [-0.32, 0.27, 0.1]]) b.add('matte', torus(0.035, 0.012, 5, 14).rotateX(Math.PI / 2), '#5a3416', { at: [x, y, z] });
    for (let i = 0; i < 6; i++) b.add('matte', torus(0.128, 0.026, 6, 20), i % 2 ? '#e9dcc0' : '#cdb98e', { at: [-0.005, -0.62 + i * 0.048, 0.01] });
    const s = b.sub();
    for (const [x, y] of [[-0.462, 0.7], [0.47, 0.66]]) { for (let j = 0; j < 3; j++) b.add('gloss', torus(0.1, 0.021, 6, 20), '#e0141e', { at: [x, y + j * 0.04 - 0.04, 0] }); for (const d of [-0.03, 0.03]) s.add('gloss', horn([[x, y + d, 0.08], [x * 0.68, y - 0.17 + d, 0.36], [x * 0.24, y - 0.36 + d * 1.4, 0.62]], (t) => 0.02 + 0.012 * Math.abs(t * 2 - 1), (t) => 0.026 + 0.012 * Math.abs(t * 2 - 1), 8, 6), '#ff2a34'); }
    s.add('matte', bent(smooth([[-0.17, 0.42], [0, 0.45], [0.17, 0.4], [0.17, 0.2], [0, 0.16], [-0.17, 0.2]], 22), 0.05, 0.015).translate(0, 0.01, 0.66), '#5b2c16');
    miniTop(s, [0, 0.32, 0.6], 0.2, '#ffb52e', [-1.1, 0, 0]);
    b.add('metal', torus(0.135, 0.018, 6, 24), b.trim, { at: [0, -0.31, 0.0] }); b.add('metal', torus(0.14, 0.018, 6, 24), b.trim, { at: [0.01, -0.94, 0] });
    if (b.tier >= 2) for (const x of [-0.36, 0.37]) b.add('gloss', horn([[0.25, -0.33, 0.03], [0.34, -0.22 + x * 0.2, 0.03 + x * 0.3], [0.47, -0.2 + x * 0.35, 0.03 + x * 0.35]], leaf(0.065), leaf(0.012), 8, 6), '#7bdc3e');
    b.anim((t) => { s.group.position.z = 0.03 * Math.sin(t * 2.6); });
  },
  'trong-lenh'(b) {
    // Trống trận nằm nghiêng: thân phình đỏ, đinh vàng, mặt da vẽ xoáy, hai dùi bắt chéo lên trên
    const s = b.sub(), Q = (m, g, c) => b.add(m, g.clone().rotateX(0.95), c, { at: [0, 0.02, 0] });
    Q('gloss', rev([[0.52, -0.42], [0.62, -0.3], [0.67, 0], [0.62, 0.3], [0.52, 0.42]], 44, 60), '#c4161c');
    for (const y of [-0.42, 0.42]) { Q('gloss', rev([[0.53, y - 0.06], [0.575, y - 0.05], [0.575, y + 0.05], [0.53, y + 0.06]], 44), '#6e0c12'); Q('metal', torus(0.592, 0.014, 5, 44).translate(0, y - Math.sign(y) * 0.1, 0), '#ffc53d'); }
    for (let i = 0; i < 20; i++) for (const y of [-0.42, 0.42]) { const [x, z] = polar(0.578, i * 18 * DEG); Q('metal', ball(0.03, 5, 4).translate(x, y, z), '#ffd45c'); }
    Q('matte', rev([[0.53, 0.47], [0.5, 0.486], [0, 0.488]], 40), '#f6e0ae'); Q('matte', rev([[0, -0.488], [0.5, -0.486], [0.53, -0.47]], 32), '#f6e0ae');
    for (let i = 0; i < 3; i++) { const p = [], q = []; for (let j = 0; j <= 10; j++) { const t = j / 10, r = 0.03 + 0.3 * t, a = t * 2.5 + i * TAU / 3, w = 0.4 * Math.sin(Math.PI * (0.12 + t * 0.88)); p.push(polar(r, a - w)); q.push(polar(r, a + w)); } Q('gloss', plate([...p, ...q.reverse()], { y: 0.486, h: 0.012, bevel: 0.003, seg: 1 }), i === 0 ? '#c4161c' : i === 1 ? '#1c1a20' : '#e0932a'); }
    Q('gloss', plate(arcPts(0.4, 0.435, 0, TAU - 0.001, 44), { y: 0.486, h: 0.01, bevel: 0 }), '#c4161c');
    for (const d of [-1, 1]) for (const f of [-1, 1]) b.add('gloss', horn([[0.45 * d, -0.35, 0.2 * f], [0.56 * d, -0.62, 0.32 * f], [0.62 * d, -0.78, 0.42 * f]], () => 0.05, () => 0.05, 6, 8), '#4a0d10');
    for (const d of [-1, 1]) { b.add('gloss', horn([[0.62 * d, -0.7, -0.46], [0.62 * d, -0.76, 0], [0.62 * d, -0.7, 0.46]], () => 0.045, () => 0.04, 6, 8), '#6e0c12'); b.add('metal', torus(0.1, 0.022, 7, 20).rotateZ(Math.PI / 2), b.trim, { at: [0.72 * d, 0.02, 0] }); }
    for (const d of [-1, 1]) {
      const A = [-0.72 * d, 0.42, 0.72 + d * 0.035], B = [0.52 * d, 0.86, 0.06 + d * 0.035], M = A.map((v, i) => (v + B[i]) / 2), w = (t) => 0.032 + 0.012 * t;
      s.add('gloss', horn([A, M, B], w, w, 6, 8), '#e6b06a'); s.add('gloss', ball(0.1, 12, 9), '#ffffff', { at: B }); s.add('gloss', torus(0.1, 0.018, 6, 18).rotateZ(-0.9 * d), '#d6202a', { at: B });
      s.add('gloss', horn([A, [A[0] - 0.06 * d, A[1] - 0.12, A[2] + 0.05], [A[0] - 0.02 * d, A[1] - 0.27, A[2] + 0.04]], leaf(0.05), leaf(0.012), 7, 6), '#d6202a');
    }
    if (b.tier >= 2) { Q('metal', torus(0.672, 0.02, 4, 28), b.trim); for (let i = 0; i < 8; i++) { const [x, z] = polar(0.68, (i * 45 + 10) * DEG); Q('gloss', gem(0.05).scale(1, 1.3, 1).translate(x, 0, z), b.tier > 2 ? '#35b8ff' : '#ffc53d'); } }
    b.anim((t) => { const k = Math.abs(Math.sin(t * 5)); s.group.position.y = 0.05 * k; s.group.rotation.x = -0.06 * k; });
  },
  'be-luc-lien'(b) {
    // Ổ xoay sáu nòng crôm hướng lên chếch, mỗi nòng ngậm một con quay con; bệ và tay quay
    const T = 0.62, s = b.sub(), c = ['#ff5a2a', '#35b8ff', '#3fe0b0', '#ffc53d', '#b04bff', '#ff4f8a'];
    s.add('metal', plate(circ(0.56, 40), { y: -0.3, h: 0.1, bevel: 0.03, seg: 1 }), '#2f3d5c');
    for (let i = 0; i < 6; i++) {
      const [x, z] = polar(0.37, i * 60 * DEG);
      s.add('metal', rev([[0.17, -0.2], [0.18, -0.16], [0.18, 0.34], [0.195, 0.36], [0.195, 0.43], [0.17, 0.44], [0.15, 0.42], [0.15, 0.24], [0, 0.24]], 16), '#e6eef7', { at: [x, 0, z] });
      s.add('glow', torus(0.186, 0.009, 4, 18), '#4fc8ff', { k: 1.4, at: [x, 0.31, z] });
      miniTop(s, [x, 0.45, z], 0.135, c[i]);
      s.add('gloss', sector(0.47, 0.545, -11 * DEG, 11 * DEG, { y: -0.2, h: 0.42, bevel: 0.015, seg: 1, n: 2 }), '#1f59c9', { spin: (i * 60 + 30) * DEG });
    }
    s.add('metal', rev([[0.15, -0.2], [0.15, 0.47], [0.11, 0.53], [0, 0.55]], 20), b.trim);
    s.add('metal', torus(0.555, 0.022, 5, 36), b.trim, { at: [0, -0.22, 0] });
    s.group.position.set(0.08, 0.12, 0); s.group.rotation.order = 'ZYX'; s.group.rotation.z = -T;
    b.add('metal', cyl(0.2, 0.2, 0.34, 20).rotateZ(-T), '#56637c', { at: [0.08 - Math.sin(T) * 0.42, 0.12 - Math.cos(T) * 0.42, 0] });
    for (const f of [-1, 1]) b.add('gloss', bent(smooth([[-0.55, -0.72], [0.45, -0.72], [0.38, -0.56], [0.06, -0.36], [-0.05, -0.05], [-0.3, -0.05], [-0.42, -0.4]], 20), 0.09, 0.025).translate(0, 0, 0.27 * f), '#ffb21e');
    b.add('metal', plate([[-0.75, -0.44], [0.6, -0.44], [0.75, -0.25], [0.75, 0.25], [0.6, 0.44], [-0.75, 0.44]], { y: -0.82, h: 0.12, bevel: 0.03 }), '#2f3d5c');
    for (const x of [-0.62, 0.58]) for (const z of [-0.32, 0.32]) bolt(b, x, -0.7, z, 0.05, '#c9d3df');
    b.add('metal', tube([[-0.18, -0.2, 0.32], [-0.18, -0.2, 0.46], [-0.42, -0.1, 0.48], [-0.42, -0.1, 0.6]], 0.03, 20, 7), '#c9d3df'); b.add('gloss', ball(0.075, 12, 9), '#e3182a', { at: [-0.42, -0.1, 0.64] });
    if (b.tier >= 2) for (const f of [-1, 1]) b.add('glow', box(1.1, 0.02, 0.03), '#4fc8ff', { k: 1.3, at: [-0.05, -0.7, 0.4 * f] });
    b.anim((t, st = {}) => { const n = t * 1.5, f = n % 1; s.group.rotation.y = -(Math.floor(n) + Math.min(1, f * 3) ** 2) * TAU / 6 - (st.flash || 0); });
  },
};

// Đèn studio mạnh nên sơn bóng và vật liệu mờ dễ bạc màu: luỹ thừa hoá màu tuyến tính, giữ trắng là trắng mà màu đậm hẳn lên.
const DEPTH = { gloss: 1.75, matte: 1.4, metal: 1.15 }, tint = new THREE.Color();
const deep = (mat, c) => { const p = DEPTH[mat]; if (!p || !c) return c; tint.set(c); return new THREE.Color(tint.r ** p, tint.g ** p, tint.b ** p); };
function rich(b) {
  const add = b.add, sub = b.sub;
  b.add = function (mat, geo, color, o) { return add.call(this, mat, geo, deep(mat, color), o?.to ? { ...o, to: deep(mat, o.to) } : o); };
  b.sub = function () { return rich(sub.call(this)); };
  return b;
}
export const BODY = Object.fromEntries(Object.entries({ ...CORES, ...DISKS, ...JOINTS, ...TIPS, ...LAUNCHERS }).map(([id, f]) => [id, (b, tier) => f(rich(b), tier)]));
