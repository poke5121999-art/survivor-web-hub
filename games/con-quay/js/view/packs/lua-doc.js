// Mô hình và hiệu ứng gói lua-doc. Khuôn: docs/PACKS.md, docs/VIEW.md
// Mỗi dòng có một hình bóng riêng; bốn bậc đổi SỐ LƯỢNG và HÌNH (thêm đầu, thêm đuôi, thêm tầng), không chỉ đổi màu.
// Khung cục bộ của `on(b, r, a, y, {...})`: x hướng ra ngoài, y lên, z tiếp tuyến; r bán kính, a góc (độ).
import { THREE, DEG, TAU, plate, sector, lathe as lathe0, cyl, box, ball, gem, torus, tube, horn, seeded } from '../kit.js';
import { kit, V, E, sm, mix, cl } from '../sigkit.js';

const { sin, cos, PI, abs, min, max, floor, hypot } = Math, HALF = PI / 2, UPV = new THREE.Vector3(0, 1, 0);
const P = (r, a, y = 0) => [r * cos(a * DEG), y, r * sin(a * DEG)];
const flat = (g) => { const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f; };
const lathe = (prof, seg = 14) => { let s = 0; for (let i = 0; i < prof.length - 1; i++) s += (prof[i][0] + prof[i + 1][0]) * (prof[i + 1][1] - prof[i][1]); return lathe0(s < 0 ? prof.slice().reverse() : prof, seg); };
const E4 = new THREE.Euler(), Q4 = new THREE.Quaternion();
/** Khung con: mọi thứ add vào đây nằm theo hệ cục bộ. Lồng được nhiều lớp. */
function put(b, pos, { yaw = 0, pitch = 0, roll = 0, s = 1, spin = 0 } = {}) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), Q4.setFromEuler(E4.set(roll * DEG, -yaw * DEG, pitch * DEG, 'YZX')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
  if (spin) m.premultiply(new THREE.Matrix4().makeRotationY(-spin * DEG));
  return {
    trim: b.trim, tier: b.tier,
    add(mat, geo, color, { at, rot, scale, k, to, axis } = {}) {
      const g = geo.clone(); if (scale) Array.isArray(scale) ? g.scale(...scale) : g.scale(scale, scale, scale);
      if (rot) { g.rotateX(rot[0]); g.rotateY(rot[1]); g.rotateZ(rot[2]); } if (at) g.translate(...at); g.applyMatrix4(m); b.add(mat, g, color, { k, to, axis }); return this;
    },
  };
}
const on = (b, r, a, y, o = {}) => put(b, [r, y, 0], { ...o, spin: a });
/** Khay đế mỏng, mép ngoài tuỳ món, gờ trong màu bậc. */
function tray(b, size, { r1 = 0.86, color = '#39414e', mat = 'metal', y = -0.12, h = 0.09, n } = {}) {
  const H = size * 30 - 1.6, N = n || size * (size > 2 ? 4 : 6);
  b.add(mat, sector(0.52, r1, -H * DEG, H * DEG, { y, h, bevel: 0.014, seg: 1, n: N }), color);
  b.add('metal', sector(0.522, 0.572, -H * DEG, H * DEG, { y: y + h - 0.01, h: 0.045, bevel: 0, n: size * 4 }), b.trim);
  return H;
}
const cone = (r, h, n = 6) => cyl(r, 0.001, h, n);
/** Thuôn: w0 ở gốc, nhọn dần. */
const spike = (pts, w, h = w, seg = 6, rad = 6, p = 0.8) => horn(pts, (t) => w * (1 - t) ** p + 0.002, (t) => h * (1 - t) ** p + 0.002, seg, rad);
/** Khúc tròn mập giữa. */
const fat = (pts, w, h = w, seg = 8, rad = 7) => horn(pts, (t) => w * (0.35 + 0.65 * sin(PI * min(1, t * 0.9 + 0.08))), (t) => h * (0.35 + 0.65 * sin(PI * min(1, t * 0.9 + 0.08))), seg, rad);
const capsule = (r, L, seg = 14) => lathe([[0.001, -L / 2 - r * 0.55], [r * 0.6, -L / 2 - r * 0.42], [r, -L / 2], [r, L / 2], [r * 0.6, L / 2 + r * 0.42], [0.001, L / 2 + r * 0.55]], seg);
/** Khối đá góc cạnh. */
function rock(sd, r, sc = [1, 1, 1], d = 1, amp = 0.32) {
  const g = new THREE.IcosahedronGeometry(r, d), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = sin(Math.round(x / r * 90) * 12.9 + Math.round(y / r * 90) * 78.2 + Math.round(z / r * 90) * 37.7 + sd * 3.1) * 43758.5, k = 1 - amp * (h - floor(h)); p.setXYZ(i, x * k * sc[0], y * k * sc[1], z * k * sc[2]); }
  return flat(g);
}
/** Ngọn lửa hai lớp chĩa theo +x. */
function flame(g, x, y, z, len, w, { c0 = '#ff3a06', c1 = '#ffd86a', up = 0.25, k = 1.6, ax = 'r' } = {}) {
  g.add('glow', horn([[x, y, z], [x + len * 0.4, y + len * up * 0.2, z + w * 0.3], [x + len * 0.72, y + len * up * 0.7, z - w * 0.25], [x + len, y + len * up, z]], (t) => w * (t < 0.3 ? 0.55 + 1.5 * t : (1 - t) / 0.7) + 0.002, (t) => w * 0.8 * (t < 0.3 ? 0.55 + 1.5 * t : (1 - t) / 0.7) + 0.002, 6, 6), c1, { k, to: c0, axis: ax });
  g.add('glow', spike([[x, y + w * 0.42, z], [x + len * 0.3, y + w * 0.75, z], [x + len * 0.62, y + len * up * 0.55 + w * 0.4, z]], w * 0.5, w * 0.5, 4, 4), '#fff6d0', { k: k * 1.3 });
}
/** Lửa dựng đứng. */
const fire = (b, r, a, y, h, w, o) => flame(put(b, P(r, a, y), { pitch: 82 }), 0, 0, 0, h, w, { up: 0.06, ax: 'y', ...o });
const eye = (g, x, y, z, r, c = '#ffe03a', pupil = '#141208') => { g.add('glow', ball(r, 8, 6), c, { at: [x, y, z], k: 1.5 }); g.add('gloss', ball(r * 0.55, 6, 5), pupil, { at: [x + r * 0.62, y + r * 0.12, z + Math.sign(z) * r * 0.25] }); };
/** Vương miện nhỏ. */
function crown(g, x, y, z, r, n = 5, c = '#ffc53d') { g.add('metal', cyl(r, r * 1.05, r * 0.55, 12), c, { at: [x, y, z] }); for (let i = 0; i < n; i++) { const a = i / n * TAU; g.add('metal', cone(r * 0.32, r * 1.1, 4), c, { at: [x + cos(a) * r * 0.9, y + r * 0.7, z + sin(a) * r * 0.9] }); } g.add('glow', gem(r * 0.42), '#ff3a5a', { at: [x + r * 1.05, y + r * 0.1, z], k: 1.6 }); }
/** Tấm lá: gốc ở gốc toạ độ, vươn theo +x. */
const leafG = (len, w, th = 0.012) => plate([[0, -w * 0.12], [len * 0.22, -w * 0.42], [len * 0.5, -w * 0.5], [len * 0.78, -w * 0.3], [len, 0], [len * 0.78, w * 0.3], [len * 0.5, w * 0.5], [len * 0.22, w * 0.42], [0, w * 0.12]], { y: 0, h: th, bevel: 0 });
function leaf(g, pos, yaw, pitch, len, w, c = '#3f9a2a', to = '#a8e04a', vein = '#e8ffb0') { const q = put(g, pos, { yaw, pitch }); q.add('gloss', leafG(len, w), c, { to, axis: 'r' }); q.add('gloss', box(len * 0.86, 0.008, 0.012), vein, { at: [len * 0.45, 0.014, 0] }); }
/** Đầu rắn, dài 1 theo +x, há miệng nhe nanh. */
function snakeHead(g, { c = '#4fae2c', d = '#1f5a18', belly = '#e8f0a0', hood = 0, eyes = '#ffd21f', lite = 0 } = {}) {
  const sg = lite ? 3 : 7, rd = lite ? 6 : 8;
  g.add('gloss', horn([[-0.15, 0, 0], [0.25, 0.1, 0], [0.7, 0.1, 0], [1.05, 0.02, 0]], (t) => 0.24 + 0.24 * sin(PI * min(1, t * 1.25)) * (1 - t * 0.35), (t) => 0.2 + 0.1 * sin(PI * t) - 0.08 * t, sg, rd), c);
  g.add('gloss', horn([[0, -0.12, 0], [0.4, -0.26, 0], [0.92, -0.42, 0]], (t) => 0.32 - 0.12 * t, (t) => 0.1 - 0.05 * t, lite ? 2 : 4, lite ? 5 : 6), belly);
  g.add('glow', horn([[0.15, -0.06, 0], [0.5, -0.12, 0], [0.8, -0.18, 0]], (t) => 0.26 - 0.1 * t, (t) => 0.09, lite ? 1 : 3, lite ? 4 : 5), '#d81a3a', { k: 0.9 });
  for (const s of [-1, 1]) { g.add('gloss', spike([[0.86, 0, s * 0.15], [0.92, -0.2, s * 0.16], [0.86, -0.4, s * 0.14]], 0.07, 0.07, lite ? 1 : 3, lite ? 4 : 5), '#fffbe8'); g.add('glow', ball(0.1, lite ? 4 : 7, lite ? 3 : 5), eyes, { at: [0.55, 0.26, s * 0.27], k: 1.7 }); if (!lite) g.add('gloss', box(0.3, 0.06, 0.1), d, { at: [0.5, 0.37, s * 0.27], rot: [0, 0, -0.25] }); }
  if (hood) {
    const H = [[-0.05, 0], [0.12, 0.42], [-0.05, 0.85], [-0.5, 0.95], [-1.0, 0.6], [-1.25, 0.16]].map(([x, z]) => [x, z * hood]);
    g.add('gloss', plate([...H, ...H.slice().reverse().map(([x, z]) => [x, -z])], { y: -0.09, h: 0.12, bevel: 0.03, seg: 1 }), c, { rot: [0, 0, -0.5], at: [0.02, 0.02, 0] });
    for (const s of [-1, 1]) { g.add('glow', torus(0.17 * hood, 0.045, 4, 10), eyes, { rot: [0, 0, -0.5], at: [-0.42, 0.33, s * 0.48 * hood], k: 1.3 }); g.add('gloss', cyl(0.09, 0.09, 0.05, 8), '#14200c', { rot: [0, 0, -0.5], at: [-0.42, 0.33, s * 0.48 * hood] }); }
  }
}
/** Ong: đầu quay vào tâm, ngòi chĩa ra. Dài chừng 1. */
function bee(g, { y0 = '#ffc21a', dk = '#1c1510', wing = 1, queen = 0, trim, lo = 0 } = {}) {
  const prof = (x) => 0.3 * sin(PI * min(1, 0.16 + x * 0.86)) ** 0.7; // bụng nhìn ngang
  for (let i = 0; i < 5; i++) { const x0 = i / 5, x1 = (i + 1) / 5; g.add('gloss', lathe([[0.001, x0], [prof(x0), x0], [prof((x0 + x1) / 2) * 1.05, (x0 + x1) / 2], [prof(x1), x1]], lo ? 6 : 9), i % 2 ? dk : queen ? trim || y0 : y0, { rot: [0, 0, -HALF], scale: [1, 0.86, 1], at: [-0.05, 0, 0] }); }
  g.add('metal', cone(0.075, 0.46, 6), '#d8ff7a', { rot: [0, 0, -HALF], at: [0.98, 0, 0] }); g.add('glow', ball(0.06, 6, 5), '#9dff2a', { at: [1.2, 0, 0], k: 2.2 });
  g.add('gloss', ball(0.23, lo ? 6 : 9, lo ? 4 : 7), dk, { at: [-0.24, 0.05, 0] }); g.add('gloss', ball(0.2, lo ? 6 : 9, lo ? 4 : 7), y0, { at: [-0.55, 0.08, 0] });
  for (const s of [-1, 1]) {
    g.add('gloss', ball(0.1, 6, 4), '#7a1410', { at: [-0.62, 0.13, s * 0.14] }); g.add('gloss', spike([[-0.62, 0.22, s * 0.06], [-0.78, 0.42, s * 0.16], [-0.95, 0.42, s * 0.22]], 0.035, 0.035, 3, 4), dk);
    if (wing) { const w = put(g, [-0.2, 0.22, s * 0.08], { yaw: s * 72, pitch: 24 }); w.add('glass', leafG(1.0, 0.46, 0.02), '#dff6ff'); if (!lo) w.add('gloss', box(0.8, 0.03, 0.03), '#8a6a2a', { at: [0.42, 0.02, 0] }); const v = put(g, [-0.05, 0.2, s * 0.08], { yaw: s * 42, pitch: 16 }); v.add('glass', leafG(0.7, 0.34, 0.02), '#dff6ff'); }
  }
  if (queen) crown(g, -0.55, 0.3, 0, 0.15, 5);
}
/** Chảy nhớt: giọt dài treo ở mép ngoài. */
const drip = (b, r, a, y, len, w = 0.022, c = '#9dff2a') => { b.add('glow', horn([P(r, a, y), P(r + 0.012, a, y - len * 0.6), P(r + 0.014, a, y - len)], (t) => w * (0.6 + 0.9 * t ** 3), (t) => w * (0.6 + 0.9 * t ** 3), 5, 6), c, { k: 1.1 }); b.add('glow', ball(w * 1.35, 7, 5), c, { at: P(r + 0.014, a, y - len), k: 1.2 }); };
const mushroom = (b, r, a, y, s, { cap = '#e0241a', spot = '#fff6e0', stem = '#f2e6cc', glow = 0, tilt = 0, lean = 0, lo = 0 } = {}) => {
  const g = on(b, r, a, y, { s, pitch: -tilt, roll: lean });
  g.add('matte', lathe([[0.001, 0], [0.2, 0], [0.13, 0.35], [0.15, 0.62], [0.001, 0.62]], 9), stem); g.add('matte', lathe([[0.14, 0.44], [0.3, 0.4], [0.15, 0.48]], 9), stem);
  g.add(glow ? 'glow' : 'gloss', lathe([[0.001, 1.02], [0.26, 0.97], [0.47, 0.8], [0.56, 0.6], [0.5, 0.55], [0.12, 0.6]], lo ? 9 : 12), cap, glow ? { k: 0.75 } : {});
  const R = seeded(floor(a * 7 + 90)); for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + R() * 0.5, q = i % 2 ? 0.7 : 0.35, rr = 0.52 * sin(q * HALF * 1.05), yy = 0.62 + 0.4 * cos(q * HALF); g.add(glow ? 'glow' : 'gloss', ball(0.08 + R() * 0.03, lo ? 5 : 6, lo ? 3 : 4), spot, { scale: [1, 0.5, 1], at: [cos(an) * rr, yy, sin(an) * rr], ...(glow && { k: 1.6 }) }); }
  return g;
};
/** Bình thuỷ tinh: vỏ, nước, nút. */
function jar(g, prof, liquid, lp, { cork = '#8a5a2c', corkY = 0, corkR = 0.1, seg = 14, k = 0.75 } = {}) { g.add('glow', lathe(lp, seg), liquid, { k }); g.add('glass', lathe(prof, seg), '#e6fff0'); if (cork) g.add('matte', cyl(corkR * 0.92, corkR, corkR * 1.3, 9), cork, { at: [0, corkY, 0] }); }
/** Vảy, gai hay chân mọc dọc theo cung. */
const each = (n, a0, a1, fn) => { for (let i = 0; i < n; i++) fn(n < 2 ? (a0 + a1) / 2 : a0 + (a1 - a0) * i / (n - 1), i); };

const build = {
  // ═════════════ LỬA
  'bat-lua-ga'(b, t) {
    tray(b, 1, { r1: 0.8, color: '#4a3230' });
    const body = (g, c, metal) => {
      g.add(metal ? 'metal' : 'gloss', plate([[-0.2, -0.085], [0.1, -0.085], [0.1, 0.085], [-0.2, 0.085]], { y: -0.055, h: 0.11, bevel: 0.024, seg: 1 }), c);
      g.add('metal', plate([[0.095, -0.08], [0.19, -0.08], [0.19, 0.08], [0.095, 0.08]], { y: -0.05, h: 0.1, bevel: 0.012, seg: 1 }), '#d5dde8');
      g.add('metal', cyl(0.045, 0.045, 0.07, 10), '#7b8391', { rot: [HALF, 0, 0], at: [0.13, 0.075, 0] }); g.add('metal', cyl(0.028, 0.034, 0.05, 8), '#30343c', { rot: [0, 0, -HALF], at: [0.21, 0, 0] });
    };
    if (t < 3) each([1, 2, 2][t], t === 0 ? 0 : -15, 15, (a, i) => { const g = on(b, 0.76, a, 0.05, { s: t === 0 ? 1.1 : t === 1 ? 1 : 0.8 }); body(g, t === 1 ? '#c8ccd4' : ['#e8261a', '#ff9a14'][i], t === 1); if (t === 1) g.add('metal', plate([[0, -0.08], [0.14, -0.08], [0.14, 0.08], [0, 0.08]], { y: 0, h: 0.03, bevel: 0.006, seg: 1 }), '#aab2c0', { rot: [0, 0, 2.0], at: [0.1, 0.07, 0] }); flame(g, 0.22, 0, 0, 0.15, 0.05); });
    if (t === 2) { const g = on(b, 0.72, 0, 0.13); g.add('metal', capsule(0.085, 0.16, 12), '#2a62d8', { rot: [0, 0, HALF], at: [-0.03, 0, 0] }); g.add('metal', cyl(0.05, 0.065, 0.12, 10), '#ffb02e', { rot: [0, 0, -HALF], at: [0.14, 0, 0] }); g.add('metal', torus(0.066, 0.014, 5, 12), b.trim, { rot: [0, 0, HALF], at: [0.2, 0, 0] }); flame(g, 0.21, 0, 0, 0.24, 0.055, { c0: '#1a7aff', c1: '#dff6ff', up: 0 }); }
    if (t === 3) {
      for (const a of [-20, 20]) { const g = on(b, 0.74, a, 0.03, { s: 0.75 }); body(g, '#c4182a', 0); flame(g, 0.22, 0, 0, 0.2, 0.055); }
      const g = on(b, 0.7, 0, 0.12, { s: 0.3 }); // đầu rồng vàng ngậm vòi khò
      g.add('metal', fat([[-0.5, 0, 0], [0, 0.05, 0], [0.5, 0.05, 0], [0.95, 0.12, 0]], 0.38, 0.3, 8, 8), '#ffb52e'); g.add('metal', horn([[-0.1, -0.16, 0], [0.4, -0.3, 0], [0.85, -0.34, 0]], (q) => 0.3 - 0.12 * q, (q) => 0.09, 4, 6), '#d8801e');
      for (const s of [-1, 1]) { g.add('metal', spike([[-0.1, 0.24, s * 0.2], [-0.45, 0.5, s * 0.36], [-0.95, 0.52, s * 0.42]], 0.09), '#fff0c0'); eye(g, 0.36, 0.3, s * 0.22, 0.09, '#ff3a14'); g.add('metal', spike([[0.8, 0.2, s * 0.14], [1.0, 0.34, s * 0.3], [0.8, 0.4, s * 0.5]], 0.035), '#ffd76a'); }
      flame(g, 0.62, -0.08, 0, 0.85, 0.24, { up: 0.1 });
    }
  },
  'binh-ga'(b, t) {
    tray(b, 2, { r1: 0.84, color: '#4a4f5a' });
    const can = (r, a, y, s, L, yaw, c = '#e8501a', band = '#fff4dc') => { const g = on(b, r, a, y, { s, yaw });
      g.add('gloss', capsule(0.15, L, 14), c, { rot: [HALF, 0, 0] }); g.add('gloss', cyl(0.154, 0.154, 0.07, 14), band, { rot: [HALF, 0, 0] });
      g.add('metal', cyl(0.05, 0.05, 0.07, 8), '#d8a040', { rot: [HALF, 0, 0], at: [0, 0, L / 2 + 0.1] }); g.add('metal', torus(0.075, 0.016, 5, 10), '#c2281a', { rot: [HALF, 0, 0], at: [0, 0, L / 2 + 0.145] });
      g.add('glow', cone(0.045, 0.1, 5), '#ffb030', { rot: [0, 0, -HALF], at: [0.17, 0, 0], k: 1.6 }); return g; };
    if (t === 0) can(0.78, -4, 0.06, 1, 0.26, 0);
    if (t === 1) can(0.8, -4, 0.09, 1.28, 0.36, 0);
    if (t === 2) { can(0.78, -27, 0.08, 1.12, 0.28, 0); can(0.78, 24, 0.08, 1.12, 0.28, 0, '#ffa81a', '#c2281a'); }
    if (t === 3) {
      can(0.75, -1, 0.1, 1.3, 0.78, 0, '#d8dee8', '#e8501a'); for (const z of [-0.36, 0.36]) b.add('metal', cyl(0.2, 0.2, 0.03, 14), b.trim, { rot: [HALF, 0, 0], at: [0.75, 0.1, z] });
      for (const a of [-46, -18, 12, 38]) { const g = on(b, 1.0, a, -0.02); g.add('gloss', capsule(0.075, 0.12, 10), a % 4 ? '#e8501a' : '#ffa81a', { at: [0, 0.06, 0] }); g.add('metal', cyl(0.03, 0.03, 0.06, 6), '#d8a040', { at: [0, 0.18, 0] }); }
      fire(b, 0.62, 40, 0.1, 0.22, 0.05);
    }
    if (t >= 1) { const a = t === 2 ? -1 : t === 3 ? -52 : 34, g = on(b, t === 3 ? 0.72 : 0.84, a, 0.02); g.add('metal', cyl(0.03, 0.03, 0.12, 6), '#8a93a2', { at: [0, 0.04, 0] }); g.add('metal', cyl(0.09, 0.09, 0.045, 14), b.trim, { rot: [0, 0, -HALF - 0.4], at: [0, 0.14, 0] }); g.add('gloss', cyl(0.074, 0.074, 0.052, 14), '#fffaf0', { rot: [0, 0, -HALF - 0.4], at: [0.002, 0.14, 0] }); g.add('glow', box(0.06, 0.012, 0.014), '#ff2a14', { rot: [0.7, 0, -0.4], at: [0.03, 0.155, 0.01], k: 1.4 }); }
    if (t >= 2) b.add('metal', tube([P(0.6, -44, 0.05), P(0.56, -20, 0.15), P(0.56, 16, 0.15), P(0.6, 44, 0.05)], 0.02, 10, 5), '#d8a040');
  },
  'bep-than-hoa'(b, t) {
    const H = tray(b, 2, { r1: 0.98, color: '#30333b' });
    b.add('metal', sector(0.9, 0.99, -H * DEG, H * DEG, { y: -0.05, h: 0.11, bevel: 0.01, seg: 1, n: 12 }), '#565c68'); b.add('glow', sector(0.6, 0.9, (-H + 3) * DEG, (H - 3) * DEG, { y: -0.03, h: 0.03, bevel: 0, n: 10 }), '#c82204', { k: 0.9 });
    const R = seeded(3); for (let i = 0; i < 14; i++) { const a = -H + 7 + i * (2 * H - 14) / 13; b.add(i % 3 ? 'glow' : 'matte', rock(i, 0.05, [1, 0.8, 1], 0), i % 3 ? (i % 2 ? '#ff6a14' : '#ffb43a') : '#241c1a', { at: P(0.66 + (i % 3) * 0.09 + R() * 0.03, a, 0.015), ...(i % 3 && { k: 1.5 }) }); }
    for (let i = 0; i < 9; i++) { const a = -H + 6 + i * (2 * H - 12) / 8; b.add('metal', cyl(0.009, 0.009, 0.4, 4), '#c9d2de', { rot: [0, 0, HALF], at: [0.77, 0.075, 0], spin: a * DEG }); }
    const sausage = (r, a, yaw, c = '#c2401c') => on(b, r, a, 0.115, { yaw }).add('gloss', fat([[-0.13, 0, 0], [-0.04, 0, 0.02], [0.05, 0, 0.02], [0.13, 0, 0]], 0.045, 0.045, 6, 6), c);
    const kebab = (a) => { const g = on(b, 0.78, a, 0.115); g.add('matte', cyl(0.01, 0.01, 0.6, 4), '#e8c890', { rot: [0, 0, HALF], at: [0.04, 0, 0] }); [-0.14, -0.05, 0.04, 0.13].forEach((x, i) => g.add('gloss', box(0.075, 0.075, 0.085, 0.015), ['#8a3a18', '#3fa02a', '#b04a1e', '#ffb01e'][i], { at: [x, 0, 0] })); };
    const chicken = (a, s = 1) => { const g = on(b, 0.78, a, 0.17, { s }); g.add('gloss', ball(0.15, 10, 8), '#d0701e', { scale: [1.15, 0.8, 0.95] }); for (const q of [-1, 1]) { g.add('gloss', fat([[0.02, 0, q * 0.12], [0.12, 0.03, q * 0.17], [0.2, 0.05, q * 0.12]], 0.06, 0.055, 5, 6), '#b8581a'); g.add('gloss', cyl(0.018, 0.018, 0.09, 5), '#fff2d8', { rot: [0, 0, -HALF], at: [0.24, 0.055, q * 0.1] }); g.add('gloss', ball(0.03, 6, 5), '#fff2d8', { at: [0.29, 0.055, q * 0.1] }); } };
    if (t === 0) { sausage(0.78, -20, 10); sausage(0.8, -4, 0); sausage(0.78, 14, -10); }
    if (t === 1) { kebab(-32); kebab(-16); sausage(0.78, 4, 0); sausage(0.78, 18, 0); kebab(34); }
    if (t >= 2) chicken(t === 2 ? -2 : 0, t === 2 ? 1.15 : 1); if (t === 2) { kebab(-38); kebab(-25); kebab(26); kebab(39); }
    if (t === 3) {
      kebab(-26); kebab(26); for (const a of [-46, 46]) { fire(b, 0.8, a, 0.0, 0.3, 0.09); fire(b, 0.92, a - Math.sign(a) * 9, 0.0, 0.2, 0.06); }
      for (const a of [-44, 44]) for (const s of [-1, 1]) b.add('matte', tube([P(0.8 + s * 0.13, a, -0.02), P(0.8 - s * 0.03, a, 0.3)], 0.02, 3, 5), '#7a4a24'); b.add('metal', tube([P(0.8, -46, 0.25), P(0.86, -20, 0.19), P(0.86, 20, 0.19), P(0.8, 46, 0.25)], 0.014, 12, 5), b.trim);
    }
  },
  'xien-nuong'(b, t) {
    tray(b, 1, { r1: 0.78, color: '#6a4426', mat: 'matte' });
    if (t >= 2) for (const a of t === 2 ? [-16, 16] : [-22, 0, 22]) leaf(b, P(0.56, a * 0.6, 0.0), a * 1.1, 2, 0.46, 0.3, '#1f7a2a', '#5fc23a');
    const n = [1, 2, 3, 5][t], food = [['#a8481c', '#e8301a', '#3fa02a', '#c86a24'], ['#c85a1e', '#ffb01e', '#d8281a', '#8a3a18'], ['#4a2a16', '#3f8a2a', '#5a3018', '#3f8a2a'], ['#d87a24', '#e8301a', '#ffd23f', '#8a3a18']][t];
    each(n, n < 2 ? 0 : -[0, 9, 16, 22][t], n < 2 ? 0 : [0, 9, 16, 22][t], (a, i) => {
      const g = on(b, 0.56, a, 0.06 + (i % 2) * 0.03, { pitch: 5 + (i % 2) * 5, s: t === 0 ? 1.08 : t === 3 ? 0.92 : 0.98 });
      g.add('matte', horn([[-0.04, 0, 0], [0.3, 0, 0], [0.47, 0, 0]], (q) => 0.013, (q) => 0.013, 2, 5), '#f0d49a'); g.add('metal', cone(0.02, 0.08, 5), b.trim, { rot: [0, 0, -HALF], at: [0.5, 0, 0] });
      [0.06, 0.155, 0.25, 0.345].forEach((x, j) => g.add('gloss', j % 2 ? ball(0.05, 8, 6) : box(0.085, 0.095, 0.1, 0.018), food[j], { at: [x, 0, 0] }));
      if (t === 3) flame(g, 0.4, 0.03, 0, 0.16, 0.035, { up: 0.5 });
    });
    if (t === 1) b.add('gloss', lathe([[0.001, 0], [0.075, 0], [0.1, 0.07], [0.085, 0.07], [0.001, 0.045]], 12), '#fff', { at: P(0.66, 24, -0.03) }).add('glow', cyl(0.08, 0.08, 0.01, 10), '#e8301a', { at: P(0.66, 24, 0.03), k: 0.8 });
    if (t === 3) b.add('metal', gem(0.05), '#ffc53d', { at: P(0.58, 0, 0.14), scale: [1, 1.2, 1] });
  },
  'ot-hiem'(b, t) {
    tray(b, 1, { r1: 0.76, color: '#2c5a24', mat: 'matte' });
    const pep = (a, s, y, c = '#e8180c', curl = 1, yaw = 0) => { const g = on(b, 0.6, a, y, { s, yaw });
      g.add('gloss', horn([[0, 0.02, 0], [0.18, 0.07, 0.02 * curl], [0.33, 0.05, 0.07 * curl], [0.46, -0.02, 0.16 * curl]], (q) => 0.075 * (1 - q ** 1.6) ** 0.7 + 0.004, (q) => 0.075 * (1 - q ** 1.6) ** 0.7 + 0.004, 9, 8), c);
      g.add('gloss', cone(0.09, 0.07, 6), '#3f9a2a', { rot: [0, 0, HALF * 1.0], at: [0.0, 0.02, 0] }); g.add('gloss', tube([[-0.02, 0.02, 0], [-0.08, 0.07, 0], [-0.1, 0.13, 0.02]], 0.02, 4, 5), '#4fae2c'); return g; };
    if (t === 0) pep(-6, 1.12, 0.03);
    if (t === 1) { pep(-20, 0.95, 0.02, '#ff8a14'); pep(0, 1.0, 0.07); pep(18, 0.88, 0.02, '#e8180c', 0.8); }
    if (t === 2) { each(5, -23, 21, (a, i) => pep(a, 0.9 + (i % 2) * 0.12, i % 2 ? 0.1 : 0.0, i % 2 ? '#c80a10' : '#7a0a18', 0.7)); }
    if (t === 3) {
      pep(-23, 0.92, 0.0, '#ff5a14', 0.6); pep(22, 0.86, 0.0, '#ff5a14', 0.6); const g = pep(-7, 1.12, 0.08, '#e8180c', 0.9);
      for (const s of [-1, 1]) { eye(g, 0.13, 0.15, s * 0.055, 0.036); g.add('metal', spike([[0.05, 0.1, s * 0.05], [-0.02, 0.18, s * 0.1], [-0.1, 0.19, s * 0.12]], 0.026), b.trim); }
      flame(g, 0.35, 0.0, 0.12, 0.13, 0.06, { up: 0.1 }); for (const a of [-14, 9]) fire(b, 0.64, a, 0.08, 0.17, 0.045);
    }
    if (t >= 1) for (const a of [-25, 25]) leaf(b, P(0.58, a, 0.0), a * 1.4, 14, 0.2, 0.12);
  },
  'noi-ap-suat'(b, t) {
    tray(b, 2, { r1: 0.86, color: '#3c424e' });
    const pot = (r, a, y, s, c = '#d3dbe6', h = 0.2) => { const g = on(b, r, a, y, { s });
      g.add('metal', lathe([[0.001, 0], [0.17, 0], [0.2, 0.03], [0.2, h], [0.225, h + 0.01], [0.225, h + 0.04], [0.19, h + 0.07], [0.08, h + 0.1], [0.001, h + 0.105]], 20), c); g.add('gloss', torus(0.212, 0.014, 5, 20), '#1a1c22', { at: [0, h + 0.005, 0] });
      for (const s2 of [-1, 1]) { g.add('gloss', box(0.07, 0.045, 0.13, 0.014), '#1f232c', { at: [0, h - 0.005, s2 * 0.28] }); g.add('metal', box(0.06, 0.03, 0.05), b.trim, { at: [0, h + 0.045, s2 * 0.2] }); }
      g.add('metal', cyl(0.03, 0.03, 0.05, 8), '#8a93a2', { at: [0, h + 0.12, 0] }); g.add('gloss', cyl(0.055, 0.045, 0.05, 10), '#e8301a', { at: [0, h + 0.16, 0] }); return g; };
    const gauge = (r, a, y, s = 1) => { const g = on(b, r, a, y, { s, pitch: 20 }); g.add('metal', cyl(0.085, 0.085, 0.05, 14), b.trim, { rot: [0, 0, -HALF] }); g.add('gloss', cyl(0.07, 0.07, 0.056, 14), '#fffaf0', { rot: [0, 0, -HALF], at: [0.002, 0, 0] }); g.add('glow', box(0.06, 0.055, 0.012), '#ff3a14', { at: [0.012, 0.015, 0.015], rot: [0.7, 0, 0], k: 1.4 }); };
    const stack = (r, a, y, h, w = 0.05) => { b.add('metal', cyl(w * 1.2, w, h, 10), '#8f4a28', { at: P(r, a, y + h / 2) }); b.add('metal', torus(w * 1.15, 0.014, 5, 12), b.trim, { at: P(r, a, y + h) }); b.add('glow', cyl(w * 0.85, w * 0.85, 0.01, 8), '#ff7a1a', { at: P(r, a, y + h + 0.002), k: 1.8 }); };
    if (t === 0) { pot(0.78, 0, -0.03, 0.88); }
    if (t === 1) { pot(0.78, -14, -0.03, 1.02, '#e0c49a', 0.17); gauge(0.88, 22, 0.07, 1.1); on(b, 0.78, 40, 0.0).add('gloss', cyl(0.03, 0.03, 0.2, 6), '#fff2d8', { rot: [0, 0, HALF], at: [0, 0.03, 0] }).add('gloss', ball(0.05, 7, 5), '#fff2d8', { at: [0.1, 0.03, 0.03] }).add('gloss', ball(0.05, 7, 5), '#fff2d8', { at: [0.1, 0.03, -0.03] }); }
    if (t === 2) { pot(0.78, -27, -0.03, 0.9, '#d88a4a', 0.16); pot(0.78, 27, -0.03, 0.9, '#d88a4a', 0.16); stack(0.66, 0, -0.03, 0.27, 0.06); gauge(0.96, 0, 0.05, 1.15); b.add('metal', tube([P(0.86, -16, 0.1), P(0.84, 0, 0.17), P(0.86, 16, 0.1)], 0.026, 8, 6), b.trim); }
    if (t === 3) {
      b.add('metal', capsule(0.17, 0.72, 16), '#b8622e', { rot: [HALF, 0, 0], at: [0.76, 0.06, 0] }); for (const z of [-0.34, -0.11, 0.11, 0.34]) b.add('metal', cyl(0.18, 0.18, 0.03, 16), b.trim, { rot: [HALF, 0, 0], at: [0.76, 0.06, z] });
      for (const a of [-22, 0, 22]) stack(0.66, a, 0.12, 0.17, 0.045); for (const a of [-32, 32]) gauge(1.0, a, 0.02, 0.85);
      const g = on(b, 0.93, 0, 0.06); g.add('metal', cyl(0.12, 0.12, 0.05, 16), '#3c424e', { rot: [0, 0, -HALF] }); g.add('glow', cyl(0.085, 0.085, 0.056, 12), '#ff6a14', { rot: [0, 0, -HALF], at: [0.002, 0, 0], k: 1.5 }); for (const z of [-0.04, 0, 0.04]) g.add('metal', box(0.02, 0.17, 0.012), '#23252b', { at: [0.035, 0, z] });
    }
    if (t < 3) { const g = on(b, 0.78, t === 1 ? -14 : t === 2 ? -27 : 0, t === 0 ? 0.13 : 0.13); g.add('glass', ball(0.05, 8, 6), '#ffffff', { at: [0.13, 0.08, 0] }); }
  },
  'dau-may'(b, t) {
    const H = tray(b, 3, { r1: 0.88, color: '#2c3038' });
    b.add('metal', sector(0.95, 0.98, -H * DEG, H * DEG, { y: -0.12, h: 0.03, bevel: 0, n: 22 }), '#9aa4b4');
    const wheel = (a, s = 0.09, c = '#c2281a') => { const g = on(b, 0.965, a, -0.02); g.add('metal', cyl(s, s, 0.04, 9), '#23262e', { rot: [0, 0, HALF] }); g.add('metal', torus(s * 0.86, 0.017, 3, 9), b.trim, { rot: [0, 0, HALF], at: [0.022, 0, 0] }); g.add('gloss', cyl(s * 0.4, s * 0.4, 0.06, 6), c, { rot: [0, 0, HALF] }); };
    const coal = (a, y) => { for (let i = 0; i < 5; i++) b.add(i % 2 ? 'glow' : 'matte', rock(i, 0.055, [1, 1, 1], 0), i % 2 ? '#ff6a14' : '#1c1a1c', { at: P(0.72 + (i % 3) * 0.06, a - 6 + i * 3, y + (i % 2) * 0.02), ...(i % 2 && { k: 1.4 }) }); };
    const wagon = (a, w, c, load) => { b.add('gloss', sector(0.63, 0.93, (a - w) * DEG, (a + w) * DEG, { y: -0.03, h: load ? 0.13 : 0.2, bevel: 0, n: 3 }), c); if (load) coal(a, 0.11); else { b.add('gloss', sector(0.61, 0.95, (a - w - 1) * DEG, (a + w + 1) * DEG, { y: 0.17, h: 0.035, bevel: 0, n: 3 }), '#f0e4cc'); for (const q of [-0.4, 0.4]) on(b, 0.935, a + q * w, 0.09).add('glow', box(0.01, 0.07, 0.1), '#ffd27a', { k: 1.3 }); } wheel(a - w * 0.55, 0.065); wheel(a + w * 0.55, 0.065); };
    const engine = (a0, a1, c) => { // nồi hơi cong theo cung, đầu ở a1
      const pts = []; for (let i = 0; i <= 5; i++) pts.push(P(0.78, a0 + (a1 - a0) * i / 5, 0.08)); b.add('gloss', horn(pts, () => 0.13, () => 0.13, 7, 10), c); for (const q of [0.25, 0.6, 1]) { const a = a0 + (a1 - a0) * q; on(b, 0.78, a, 0.08).add('metal', cyl(0.139, 0.139, 0.028, 11), b.trim, { rot: [HALF, 0, 0] }); }
      const f = on(b, 0.78, a1 + 1.5, 0.08); f.add('metal', cyl(0.11, 0.11, 0.03, 14), '#30343c', { rot: [HALF, 0, 0] }); f.add('glow', cyl(0.05, 0.05, 0.05, 10), '#fff0b0', { rot: [HALF, 0, 0], at: [0, 0.03, 0.006], k: 2.4 });
      const s = on(b, 0.78, a1 - 7, 0.17); s.add('metal', cyl(0.045, 0.045, 0.1, 10), '#23262e', { at: [0, 0.03, 0] }); s.add('metal', cyl(0.05, 0.085, 0.05, 12), b.trim, { at: [0, 0.1, 0] }); s.add('glow', cyl(0.06, 0.06, 0.01, 10), '#ff7a1a', { at: [0, 0.125, 0], k: 2 });
      b.add('gloss', sector(0.62, 0.94, (a0 - 13) * DEG, a0 * DEG, { y: -0.04, h: 0.24, bevel: 0.014, seg: 1, n: 3 }), '#c2281a'); b.add('gloss', sector(0.6, 0.97, (a0 - 15) * DEG, (a0 + 2) * DEG, { y: 0.2, h: 0.03, bevel: 0.01, seg: 1, n: 3 }), '#23262e'); on(b, 0.945, a0 - 6.5, 0.11).add('glow', box(0.01, 0.08, 0.11), '#ffd27a', { k: 1.4 });
      each(3, a0 + 4, a1 - 5, (a) => wheel(a, 0.1)); b.add('metal', tube([P(0.995, a0 + 2, -0.02), P(0.995, (a0 + a1) / 2, 0.02), P(0.995, a1 - 4, -0.02)], 0.014, 5, 4), '#dfe7f2');
      const pl = on(b, 0.8, a1 + 5, -0.02); for (const z of [-0.13, -0.045, 0.045, 0.13]) pl.add('metal', spike([[z, 0.06, 0], [z * 0.7, -0.03, 0.1], [z * 0.4, -0.08, 0.2]], 0.026, 0.026, 3, 4), '#e8b23c'); };
    if (t === 0) { wagon(-22, 17, '#6a5a4a', 1); wagon(20, 17, '#8a6a42', 1); }
    if (t === 1) { engine(6, 58, '#2f5a3a'); wagon(-32, 15, '#6a5a4a', 1); }
    if (t === 2) { engine(26, 68, '#1f4a8a'); wagon(-8, 14, '#c2281a', 1); wagon(-40, 14, '#d8a040', 0); wagon(-71, 14, '#d8a040', 0); }
    if (t === 3) {
      engine(18, 56, '#c2281a'); wagon(-15, 14, '#e8a02a', 0); wagon(-45, 13, '#e8a02a', 0); wagon(-73, 12, '#e8a02a', 1);
      const g = on(b, 0.8, 63, 0.14, { yaw: 80, s: 0.32 }); g.add('metal', fat([[-0.4, 0, 0], [0.1, 0.1, 0], [0.55, 0.05, 0], [0.95, 0.12, 0]], 0.42, 0.34, 7, 8), '#ffc53d'); g.add('metal', horn([[0, -0.2, 0], [0.45, -0.35, 0], [0.85, -0.38, 0]], (q) => 0.32 - 0.1 * q, () => 0.09, 3, 6), '#d8801e');
      for (const s of [-1, 1]) { g.add('metal', spike([[-0.1, 0.28, s * 0.2], [-0.5, 0.52, s * 0.4], [-0.95, 0.5, s * 0.5]], 0.1), b.trim); eye(g, 0.4, 0.32, s * 0.24, 0.1, '#ff3a14'); } flame(g, 0.65, -0.1, 0, 0.7, 0.2, { up: 0 });
      each(1, -45, -45, (a) => fire(b, 0.6, a, 0.12, 0.17, 0.045));
    }
  },
  'duoi-cao'(b, t) {
    tray(b, 1, { r1: 0.72, color: '#6a2a14' }); const n = [1, 3, 6, 9][t];
    const tail = (a, s, y, lift, hot) => { const g = on(b, 0.56, a * 0.55, y, { yaw: a * 0.8, s });
      const c = hot ? '#ff4a10' : '#f0701a', f0 = [0.34, lift * 0.85, -0.05];
      g.add('matte', horn([[0, 0, 0], [0.12, lift * 0.35, 0.05], [0.24, lift * 0.75, 0.02], f0], (q) => 0.028 + 0.095 * q ** 0.8, (q) => 0.028 + 0.085 * q ** 0.8, 7, 7), hot ? '#a8180a' : '#a8400c', { to: c, axis: 'r' });
      g.add(hot ? 'glow' : 'matte', horn([f0, [0.42, lift + 0.03, -0.045], [0.5, lift + 0.09, 0.02], [0.53, lift + 0.17, 0.1]], (q) => 0.118 * (1 - q) ** 0.75 + 0.003, (q) => 0.106 * (1 - q) ** 0.75 + 0.003, 6, 7), hot ? '#ffe89a' : '#fff4e0', hot ? { k: 1.3 } : {});
      for (let i = 0; i < 6; i++) { const u = i / 6 * TAU, d = [cos(u) * 0.105, sin(u) * 0.1]; g.add('matte', cone(0.042, 0.13, 4), c, { rot: [0, 0, -HALF], at: [f0[0] + 0.055, f0[1] + d[0] * 0.9 + 0.012, f0[2] + d[1]] }); } };
    if (n === 1) tail(0, 1, 0.02, 0.12, 0); else if (n === 3) each(3, -34, 34, (a, i) => tail(a, 0.95, i === 1 ? 0.06 : 0.0, i === 1 ? 0.16 : 0.08, 0));
    else { const m = n === 6 ? 4 : 5; each(m, -50, 50, (a, i) => tail(a, n === 6 ? 0.88 : 0.86, -0.01, 0.05, t === 3)); each(n - m, -30, 30, (a) => tail(a, 0.8, 0.08, 0.2, t === 3)); }
    b.add('metal', torus(0.075, 0.022, 6, 14), b.trim, { rot: [0, 0, HALF], at: [0.585, 0.05, 0] }); b.add('glow', gem(0.045), '#ff5a14', { at: [0.57, 0.13, 0], k: 1.8 });
    if (t === 3) for (const a of [-20, 0, 20]) fire(b, 0.6, a, 0.12, 0.17, 0.04, { c0: '#ff2a5a', c1: '#ffd0f0' });
  },
  'nui-lua'(b, t) {
    const H = tray(b, 3, { r1: 0.92, color: '#2a2426', mat: 'matte' });
    const mount = (a, R0, h, sd, lava = 1) => { const n = 9, tri = [], R = seeded(sd), g = on(b, 0.77, a, -0.05), ring = (r, y, j) => Array.from({ length: n }, (_, i) => { const q = i / n * TAU, k = 1 + (R() - 0.5) * j; return [cos(q) * r * k * 0.86, y + (R() - 0.5) * j * 0.1, sin(q) * r * k]; });
      const L = [ring(R0, 0, 0.25), ring(R0 * 0.62, h * 0.5, 0.3), ring(R0 * 0.33, h, 0.2), ring(R0 * 0.22, h * 0.86, 0.1)];
      for (let l = 0; l < 3; l++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; tri.push(...L[l][i], ...L[l + 1][i], ...L[l][k], ...L[l][k], ...L[l + 1][i], ...L[l + 1][k]); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); q.computeVertexNormals(); g.add('matte', q, '#241c1e', { to: '#5a4440' });
      g.add('glow', cyl(R0 * 0.26, R0 * 0.26, 0.02, 9), '#ffb02a', { at: [0, h * 0.9, 0], k: 1.7 });
      if (lava) for (let i = 0; i < 3; i++) { const an = [0.2, 1.3, -1.1][i] + sd, r = [R0 * 0.34, R0 * 0.52, R0 * 0.72, R0 * 1.02]; g.add('glow', horn(r.map((rr, j) => [cos(an + j * 0.12) * rr * 0.92, [h * 0.97, h * 0.68, h * 0.4, 0.02][j], sin(an + j * 0.12) * rr]), (s) => 0.022 + 0.026 * s, () => 0.02, 6, 5), i ? '#ff4a0a' : '#ff7a1a', { k: 1.5 }); } };
    if (t === 0) { mount(0, 0.3, 0.2, 2, 0); mount(-46, 0.19, 0.1, 4, 0); mount(44, 0.2, 0.11, 5, 0); }
    if (t === 1) { mount(-26, 0.29, 0.22, 2); mount(32, 0.24, 0.16, 6); mount(-66, 0.16, 0.08, 5, 0); }
    if (t === 2) { mount(0, 0.32, 0.27, 2); mount(-50, 0.25, 0.19, 7); mount(50, 0.25, 0.19, 9); }
    if (t === 3) { mount(0, 0.34, 0.25, 2); mount(-46, 0.27, 0.2, 7); mount(46, 0.27, 0.2, 9); mount(-76, 0.16, 0.12, 3); mount(76, 0.16, 0.12, 8); fire(b, 0.77, 0, 0.15, 0.3, 0.13); for (const a of [-46, 46]) fire(b, 0.77, a, 0.12, 0.24, 0.085); for (let i = 0; i < 7; i++) b.add('glow', rock(i, 0.035, [1, 1, 1], 0), '#ffb43a', { at: P(0.7 + (i % 3) * 0.12, -62 + i * 21, 0.24 + (i % 2) * 0.05), k: 1.6 }); }
    if (t === 2) { each(3, -50, 50, (a, i) => fire(b, 0.77, a, i === 1 ? 0.2 : 0.12, 0.13, 0.055)); }
    if (t >= 1) b.add('glow', sector(0.86, 0.95, -H * DEG * 0.9, H * DEG * 0.9, { y: -0.09, h: 0.035, bevel: 0, n: 16 }), '#ff4a0a', { k: 1.2 });
    each(t >= 2 ? 8 : 5, -H + 6, H - 6, (a, i) => b.add('matte', rock(i + 20, 0.07, [1, 0.7, 1.2], 0), '#332a2c', { at: P(0.95, a, -0.05) }));
  },
  'mat-troi'(b, t) {
    const H = tray(b, 3, { r1: 0.72, color: '#7a3a0c' });
    const ray = (a, r0, len, w, c, y = 0) => b.add('metal', plate([P(r0, a - w).filter((_, i) => i !== 1), P(r0 + len * 0.55, a - w * 0.45).filter((_, i) => i !== 1), P(r0 + len, a).filter((_, i) => i !== 1), P(r0 + len * 0.55, a + w * 0.45).filter((_, i) => i !== 1), P(r0, a + w).filter((_, i) => i !== 1)], { y, h: 0.03, bevel: 0 }), c);
    const n = [5, 9, 13, 17][t]; each(n, -H + 6, H - 6, (a, i) => ray(a, 0.64, i % 2 ? 0.28 : [0.22, 0.38, 0.45, 0.5][t], [40, 70, 78, 78][t] / n, i % 2 ? '#ff8a1a' : '#ffc53d', i % 2 ? -0.05 : -0.01));
    if (t >= 2) each(n - 1, -H + 9, H - 9, (a, i) => ray(a, 0.6, 0.2, 60 / n, '#fff0b0', 0.03));
    b.add('metal', sector(0.6, 0.67, -H * DEG, H * DEG, { y: 0, h: 0.05, bevel: 0.012, seg: 1, n: 20 }), '#ffb02e');
    const R = [0.15, 0.17, 0.185, 0.2][t]; b.add('glow', ball(R, 12, 9), ['#7a1c0a', '#ff5a10', '#ff8a14', '#ffb02a'][t], { at: [0.76, 0.07, 0], k: 1.25 }); b.add('glow', ball(R * 0.82, 10, 7), ['#e0401a', '#ffb03a', '#ffe48a', '#ffffff'][t], { at: [0.8, 0.11, 0], k: 1.5 });
    if (t >= 1) for (let i = 0; i < 5; i++) { const a = -PI * 0.5 + i / 4 * PI; flame(put(b, [0.76 + cos(a) * R * 0.85, 0.07 + 0.02, sin(a) * R * 0.85], { yaw: a / DEG }), 0, 0, 0, 0.14, 0.05, { up: 0.2 }); }
    const s = b.sub(); for (let i = 0; i < [1, 1, 2, 3][t]; i++) s.add('metal', torus(R + 0.035 + i * 0.02, 0.011, 4, 24), i % 2 ? '#fff0b0' : b.trim, { rot: [0.3 + i * 0.35, 0, 0.3 - i * 0.35] }); s.group.position.set(0.76, 0.07, 0); b.anim((q) => { s.group.rotation.x = sin(q * 0.9) * 0.2; s.group.rotation.y = q * 0.8; });
    if (t >= 2) for (const a of t === 2 ? [-52, 52] : [-40, 40, -68, 68]) { const r = abs(a) > 60 ? 0.095 : 0.13; b.add('glow', ball(r, 9, 6), abs(a) > 60 ? '#ff5a1a' : '#ffb43a', { at: P(0.78, a, 0.08), k: 1.4 }); b.add('metal', torus(r + 0.025, 0.012, 3, 14), b.trim, { rot: [0, 0, 0.5], at: [0.78, 0.08, 0], spin: a * DEG }); }
  },
  'nhang-vong'(b, t) {
    tray(b, 1, { r1: 0.8, color: '#5a1a14', mat: 'gloss' });
    const coil = (r, a, y, R0, turns, h, w = 0.017) => { const q = [], N = floor(turns * 12); for (let i = 0; i <= N; i++) { const k = i / N, an = k * turns * TAU; q.push([r * cos(a * DEG) + cos(an) * R0 * (1 - k * 0.88), y + h * k, r * sin(a * DEG) + sin(an) * R0 * (1 - k * 0.88)]); }
      b.add('matte', tube(q, w, floor(turns * 14), 4), '#8a3a1c', { to: '#d88a3a' }); const e = q[0]; b.add('glow', ball(w * 1.9, 7, 5), '#ff4a10', { at: e, k: 2.4 }); b.add('glass', horn([e, [e[0] + 0.02, e[1] + 0.08, e[2] + 0.02], [e[0] - 0.02, e[1] + 0.17, e[2]]], (s) => 0.012 + 0.03 * s, (s) => 0.012 + 0.03 * s, 4, 5), '#ffffff');
      b.add('metal', gem(w * 2), b.trim, { at: [q[N][0], q[N][1] + 0.02, q[N][2]] }); };
    if (t === 0) coil(0.81, 0, -0.02, 0.23, 3, 0.1, 0.018);
    if (t === 1) coil(0.81, 0, -0.02, 0.3, 4.5, 0.24, 0.017);
    if (t === 2) { coil(0.76, 0, 0.0, 0.2, 4, 0.28, 0.015); coil(0.88, -23, -0.02, 0.16, 3, 0.16, 0.015); coil(0.88, 23, -0.02, 0.16, 3, 0.16, 0.015); }
    if (t === 3) { coil(0.81, 0, -0.03, 0.33, 4, 0.18, 0.021); // rồng cuộn trên đỉnh
      const q = []; for (let i = 0; i <= 14; i++) { const k = i / 14, an = k * 7.6 - 1.2, R0 = 0.24 - 0.1 * k; q.push([0.81 + cos(an) * R0, 0.05 + 0.18 * k, sin(an) * R0]); } b.add('metal', horn(q, (s) => 0.012 + 0.034 * min(1, s * 1.6), (s) => 0.012 + 0.034 * min(1, s * 1.6), 26, 6), '#ffc53d');
      const g = put(b, [0.9, 0.25, 0.03], { s: 0.2, yaw: 5 }); g.add('metal', fat([[-0.3, 0, 0], [0.2, 0.05, 0], [0.6, 0, 0], [0.95, 0.05, 0]], 0.36, 0.3, 6, 7), '#ffc53d'); g.add('metal', box(0.6, 0.1, 0.36, 0.03), '#d8801e', { at: [0.5, -0.26, 0], rot: [0, 0, -0.25] }); for (const s of [-1, 1]) { g.add('metal', spike([[-0.05, 0.2, s * 0.2], [-0.4, 0.5, s * 0.35], [-0.8, 0.55, s * 0.4]], 0.09), b.trim); eye(g, 0.35, 0.26, s * 0.22, 0.1, '#ff3a14'); }
      for (const a of [-26, 26]) { b.add('metal', lathe([[0.001, 0], [0.05, 0], [0.07, 0.07], [0.05, 0.07], [0.001, 0.05]], 9), b.trim, { at: P(0.64, a, -0.03) }); fire(b, 0.64, a, 0.03, 0.12, 0.03); } }
    if (t >= 1 && t < 3) for (const a of [-26, 26]) { b.add('metal', lathe([[0.001, 0], [0.045, 0], [0.06, 0.06], [0.001, 0.05]], 8), '#d8a040', { at: P(0.62, a, -0.03) }); }
  },
  'dau-lan'(b, t) {
    const H = tray(b, 2, { r1: 0.78, color: '#6a1410', mat: 'gloss' }), big = [0.86, 1, 1.02, 1.06][t], g = on(b, 0.74, 0, 0.05, { s: 0.3 * big }), C = ['#e8281a', '#e8281a', '#1f9a5a', '#ffb52e'][t], C2 = ['#ffb52e', '#ffb52e', '#ffc53d', '#e8281a'][t];
    g.add('gloss', ball(0.72, 10, 8), C, { scale: [0.95, 0.72, 1.12], at: [-0.02, 0.18, 0] }); g.add('gloss', fat([[0.3, 0.12, 0], [0.62, 0.2, 0], [0.95, 0.12, 0], [1.12, 0.12, 0]], 0.5, 0.2, 6, 8), C2); g.add('gloss', ball(0.15, 8, 6), t === 3 ? '#fff0c0' : C, { at: [1.05, 0.3, 0] });
    g.add('glow', ball(0.42, 9, 6), '#7a0a10', { scale: [0.95, 0.5, 1], at: [0.55, -0.12, 0], k: 0.8 }); g.add('gloss', horn([[0.05, -0.32, 0], [0.55, -0.44, 0], [1.0, -0.4, 0]], (q) => 0.52 - 0.14 * q, () => 0.1, 4, 8), C2);
    for (const s of [-1, 1]) for (const x of [0.66, 0.92]) g.add('gloss', cone(0.07, 0.17, 4), '#fff', { rot: [PI, 0, 0], at: [x, -0.02, s * (0.4 - (x - 0.62) * 0.5)] });
    for (const s of [-1, 1]) { g.add('gloss', ball(0.24, 8, 6), '#fff', { at: [0.5, 0.52, s * 0.42] }); g.add('gloss', ball(0.13, 6, 5), '#101014', { at: [0.68, 0.56, s * 0.45] }); g.add('metal', torus(0.25, 0.05, 4, 10), b.trim, { rot: [0, 0, HALF], at: [0.46, 0.52, s * 0.42] }); g.add('gloss', leafG(0.5, 0.34, 0.06), C2, { rot: [0, -s * 1.7, 0.2], at: [-0.1, 0.25, s * 0.75] }); for (let i = 0; i < 3; i++) g.add('matte', ball(0.13, 5, 4), '#fff6e0', { at: [0.62 - i * 0.24, 0.79 + i * 0.03, s * (0.3 + i * 0.14)] }); }
    g.add('metal', cyl(0.14, 0.14, 0.05, 12), '#dfe7f2', { rot: [0, 0, -1.0], at: [0.42, 0.72, 0] });
    if (t === 1) g.add('metal', spike([[0.15, 0.66, 0], [0.1, 0.9, 0], [0.3, 1.0, 0]], 0.13, 0.13, 5, 6), '#ffc53d');
    if (t >= 2) for (const s of [-1, 1]) { g.add('metal', spike([[0, 0.6, s * 0.3], [-0.3, 0.86, s * 0.6], [-0.75, 0.86, s * 0.8], [-1.0, 0.98, s * 0.75]], 0.12, 0.12, 7, 6), '#fff0c0'); g.add('metal', spike([[-0.35, 0.82, s * 0.62], [-0.4, 0.95, s * 0.9], [-0.55, 1.0, s * 1.05]], 0.07), '#fff0c0'); g.add('gloss', horn([[1.05, 0.2, s * 0.2], [1.25, 0.3, s * 0.6], [1.1, 0.2, s * 1.0], [1.25, 0.1, s * 1.35]], (q) => 0.05 * (1 - q) + 0.008, (q) => 0.05 * (1 - q) + 0.008, 8, 5), '#ffd76a'); }
    if (t >= 1) for (let i = -2; i <= 2; i++) g.add('matte', spike([[0.85 - abs(i) * 0.12, -0.46, i * 0.15], [0.95 - abs(i) * 0.1, -0.6, i * 0.19], [1.12 - abs(i) * 0.1, -0.6, i * 0.23]], 0.075), t === 3 ? '#e8281a' : '#fff6e0');
    if (t === 0) for (const a of [-34, 34]) b.add('gloss', ball(0.075, 8, 6), '#ffb52e', { at: P(0.7, a, 0.03) }); // quả bông
    if (t >= 1) for (const s of [-1, 1]) each([0, 2, 3, 3][t], s * 24, s * [0, 40, 50, 54][t], (a, i) => { b.add('gloss', ball(0.13 - i * 0.012, 6, 4), i % 2 ? C2 : C, { scale: [1.15, 0.95, 1], at: P(0.68, a, 0.03) }); b.add('matte', cone(0.05, 0.13, 4), '#fff6e0', { at: P(0.68, a, 0.16) }); });
    if (t === 3) { flame(g, 0.8, -0.14, 0, 0.58, 0.26, { up: 0 }); for (let i = 0; i < 4; i++) { const q = (i / 3 - 0.5) * 2.4; flame(put(g, [-0.25, 0.45 + cos(q) * 0.25, sin(q) * 0.85], { yaw: 180 + q * 40, pitch: 35 }), 0, 0, 0, 0.6, 0.16, { c0: '#ff2a14' }); } }
    void H;
  },
  // ═════════════ ĐỘC
  'ran-luc'(b, t) {
    tray(b, 1, { r1: 0.76, color: '#2a3a22' });
    const C = ['#5fc22e', '#3fae2c', '#c8a42a', '#1f8a5a'][t], D = ['#2a6a18', '#1f5a18', '#4a3210', '#0c3a2c'][t], n = [1.3, 2.1, 2, 2.4][t], q = [], N = 22;
    for (let i = 0; i <= N; i++) { const k = i / N, an = -k * n * TAU - (1 - k) * 0.4 + 0.0, R0 = 0.21 - 0.09 * k; q.push([0.72 + cos(an) * R0, -0.01 + 0.13 * k, sin(an) * R0]); }
    b.add('gloss', horn([...q, [0.84, 0.15, 0], [0.88, 0.17, 0]], (k) => 0.022 + 0.045 * min(1, k * 4), (k) => 0.022 + 0.045 * min(1, k * 4), 30, 7), C, { to: D, axis: 'r' });
    const s = [0.2, 0.22, 0.24, 0.27][t]; snakeHead(on(b, 0.88, 0, 0.17, { s, pitch: -6 }), { c: C, d: D, hood: [0, 0, 0.85, 1.05][t], eyes: t === 3 ? '#ff3a5a' : '#ffd21f' });
    if (t === 1) b.add('gloss', spike([P(0.66, 20, 0.0), P(0.74, 24, 0.1), P(0.86, 25, 0.13), P(0.96, 22, 0.24)], 0.042, 0.042, 8, 6), '#e8281a');
    if (t === 3) { crown(on(b, 0.9, 0, 0.245, { s: 1 }), 0, 0, 0, 0.055, 5); for (const a of [-24, 24]) { b.add('gloss', horn([P(0.62, a * 0.8, 0), P(0.7, a * 1.1, 0.1), P(0.82, a, 0.09)], () => 0.032, () => 0.032, 6, 6), C); snakeHead(on(b, 0.83, a, 0.09, { s: 0.15 }), { c: C, d: D, lite: 1, eyes: '#ff3a5a' }); } }
    b.add('glow', ball(0.02, 6, 5), '#9dff2a', { at: P(1.08, 2, 0.05 - t * 0.005), k: 2 });
  },
  'oc-sen'(b, t) {
    tray(b, 1, { r1: 0.78, color: '#3a5a2a', mat: 'matte' });
    const snail = (r, a, y, s, c = '#b87a3a', c2 = '#f0c88a', lo = s < 0.5) => { const g = on(b, r, a, y, { s });
      g.add('gloss', horn([[-0.25, 0.02, 0], [0, 0.05, 0], [0.26, 0.06, 0], [0.42, 0.14, 0]], (q) => 0.09 + 0.05 * sin(PI * q), (q) => 0.05 + 0.03 * q, 8, 7), '#c8d86a');
      g.add('gloss', ball(0.2, lo ? 7 : 12, lo ? 5 : 8), c, { scale: [1, 1, 0.62], at: [-0.06, 0.2, 0] }); g.add('gloss', torus(0.185, 0.045, lo ? 4 : 6, lo ? 11 : 18), c2, { rot: [HALF, 0, 0], at: [-0.06, 0.2, 0] });
      for (const z of [-1, 1]) { const q = []; for (let i = 0; i <= 20; i++) { const k = i / 20, an = 2.4 - k * 2.1 * TAU, R0 = 0.015 + 0.15 * k; q.push([-0.06 + cos(an) * R0, 0.2 + sin(an) * R0, z * (0.03 + 0.105 * Math.sqrt(max(0, 1 - (R0 / 0.2) ** 2)))]); } g.add('gloss', tube(q, 0.021, lo ? 14 : 26, lo ? 3 : 5), c2); }
      for (const z of [-1, 1]) { g.add('gloss', spike([[0.4, 0.17, z * 0.04], [0.47, 0.28, z * 0.07], [0.54, 0.34, z * 0.1]], 0.022, 0.022, 4, 5, 0.3), '#c8d86a'); g.add('glow', ball(0.034, 7, 5), '#ffe03a', { at: [0.55, 0.36, z * 0.105], k: 1.6 }); } return g; };
    if (t === 0) snail(0.72, 0, -0.03, 0.62);
    if (t === 1) { snail(0.73, 0, -0.03, 0.8, '#4f9a2a', '#c8f05a'); }
    if (t === 2) { const g = snail(0.73, 0, -0.03, 0.72, '#6a3a9a', '#d8a0ff'); for (let i = 0; i < 6; i++) { const an = 0.35 + i * 0.48; g.add('metal', cone(0.04, 0.16, 5), b.trim, { rot: [0, 0, an - HALF], at: [-0.06 + cos(an) * 0.28, 0.2 + sin(an) * 0.25, 0] }); } for (const a of [-22, 22]) snail(0.68, a, -0.03, 0.34, '#6a3a9a', '#d8a0ff'); }
    if (t === 3) { const g = snail(0.74, 0, -0.05, 0.66, '#3a8a6a', '#b0ffd8'); g.add('matte', rock(3, 0.2, [1, 0.6, 1.3], 1, 0.3), '#6a6a5a', { at: [-0.08, 0.33, 0] }); for (const [x, z, h, r] of [[-0.08, 0, 0.26, 0.15], [-0.02, 0.19, 0.17, 0.11], [-0.05, -0.19, 0.19, 0.11]]) { g.add('matte', flat(cone(r, h, 6)), '#7a7a6a', { at: [x, 0.35 + h / 2, z] }); g.add('gloss', flat(cone(r * 0.45, h * 0.45, 6)), '#ffffff', { at: [x, 0.355 + h * 0.79, z] }); } for (const [x, z] of [[0.1, 0.1], [0.12, -0.08], [-0.2, 0.2], [-0.2, -0.16]]) g.add('matte', cone(0.06, 0.14, 5), '#2f8a2a', { at: [x, 0.43, z] }); }
    const m = [3, 5, 7, 9][t]; each(m, -25, 25, (a, i) => b.add('glow', ball(0.028 + (i % 3) * 0.01, 7, 5), '#a8ff3a', { scale: [1.4, 0.5, 1.4], at: P(0.86 + (i % 2) * 0.08, a, -0.04), k: 1.1 })); b.add('glow', sector(0.78, [0.84, 0.88, 0.92, 0.95][t], -25 * DEG, 25 * DEG, { y: -0.1, h: 0.05, bevel: 0.01, seg: 1, n: 6 }), '#7ad82a', { k: 0.9 });
  },
  'la-ngon'(b, t) {
    tray(b, 1, { r1: 0.72, color: '#8a4a2a', mat: 'matte' });
    b.add('matte', sector(0.57, 0.72, -24 * DEG, 24 * DEG, { y: -0.04, h: 0.08, bevel: 0.015, seg: 1, n: 5 }), '#4a2a18');
    const twig = (a, y, len, pitch, lv, c, to) => { const g = on(b, 0.62, a, y, { pitch, yaw: a * 0.55 }); g.add('matte', spike([[0, 0, 0], [len * 0.5, 0.02, 0], [len, 0, 0]], 0.016, 0.016, 4, 5, 0.4), '#5a7a2a'); for (let i = 0; i < lv; i++) { const x = len * (0.25 + 0.7 * i / lv); for (const s of [-1, 1]) leaf(g, [x, 0.0, 0], s * 52, 6, len * 0.42, len * 0.26, c, to); } leaf(g, [len * 0.86, 0, 0], 0, 0, len * 0.44, len * 0.3, c, to); };
    const fl = (r, a, y, s = 1) => { const g = on(b, r, a, y, { s, pitch: -30 }); for (let i = 0; i < 5; i++) { const an = i / 5 * TAU; g.add('gloss', leafG(0.075, 0.055, 0.014), '#ffd21f', { rot: [0, -an, 0.35 * 0], at: [cos(an) * 0.012, 0.01, sin(an) * 0.012] }); } g.add('glow', ball(0.02, 6, 5), '#ff8a14', { at: [0, 0.025, 0], k: 1.6 }); };
    if (t === 0) twig(0, 0.06, 0.36, 12, 1, '#2f8a2a', '#8fe03a');
    if (t === 1) each(3, -26, 26, (a, i) => twig(a, i === 1 ? 0.1 : 0.04, 0.36, i === 1 ? 20 : 6, 2, '#2f8a2a', '#8fe03a'));
    if (t === 2) { each(3, -28, 28, (a, i) => twig(a, 0.03 + (i % 2) * 0.05, 0.38, 6 + (i % 2) * 14, 3, '#1f7a3a', '#7ad84a')); [[0.94, -22, 0.12], [0.8, 0, 0.13], [0.96, 20, 0.12]].forEach(([r, a, y]) => fl(r, a, y, 1.15)); }
    if (t === 3) { for (const z of [-1, 1]) b.add('matte', horn([P(0.64, z * 24, 0), P(0.84, z * 22, 0.18), P(0.98, z * 9, 0.26), P(1.0, 0, 0.27)], () => 0.02, () => 0.02, 8, 5), '#7a5a2a'); each(3, -20, 20, (a, i) => twig(a, 0.04, 0.34, 4, 1, '#d8b01e', '#fff07a')); each(9, -26, 26, (a, i) => fl(0.88 + 0.12 * cos((a) * 2.2 * DEG), a, 0.08 + 0.2 * cos(a * 2.9 * DEG), 1.1)); b.add('glow', gem(0.055), '#b0ff3a', { at: P(0.72, 0, 0.18), k: 1.5 }); }
  },
  'binh-ruou-ran'(b, t) {
    tray(b, 2, { r1: 0.84, color: '#5a3018', mat: 'matte' });
    const gjar = (r, a, s, extra = 0) => { const g = on(b, r, a, -0.03, { s }); jar(g, [[0.001, 0], [0.17, 0], [0.2, 0.04], [0.2, 0.2], [0.12, 0.27], [0.1, 0.3], [0.12, 0.32]], '#ffa81a', [[0.001, 0.015], [0.165, 0.015], [0.185, 0.05], [0.185, 0.17], [0.001, 0.17]], { cork: '#c2281a', corkY: 0.33, corkR: 0.1, k: 0.95 });
      const q = []; for (let i = 0; i <= 14; i++) { const k = i / 14, an = k * (9 + extra); q.push([cos(an) * 0.188, 0.045 + 0.17 * k, sin(an) * 0.188]); } g.add('gloss', horn(q, (k) => 0.012 + 0.024 * min(1, k * 3), (k) => 0.012 + 0.024 * min(1, k * 3), 26, 5), '#2f7a1c'); snakeHead(put(g, [0.17, 0.2, 0.02], { s: 0.13, yaw: 20 }), { lite: 1 }); g.add('metal', torus(0.105, 0.014, 5, 14), b.trim, { at: [0, 0.29, 0] }); };
    const urn = (r, a, s, dragon) => { const g = on(b, r, a, -0.04, { s }); g.add('gloss', lathe([[0.001, 0], [0.12, 0], [0.21, 0.09], [0.22, 0.17], [0.15, 0.25], [0.12, 0.27], [0.14, 0.295], [0.001, 0.295]], 16), '#5a2a14', { to: '#a85a2a' }); g.add('gloss', lathe([[0.16, 0.265], [0.15, 0.31], [0.1, 0.35], [0.001, 0.36]], 12), '#d8201a'); g.add('metal', torus(0.145, 0.016, 5, 14), '#ffc53d', { at: [0, 0.27, 0] });
      const lb = put(g, [0.215, 0.14, 0]); lb.add('gloss', box(0.02, 0.13, 0.13, 0.006), '#d8201a', { rot: [0, 0, 0.785 * 0] }); lb.add('glow', gem(0.035), '#9dff2a', { at: [0.02, 0, 0], k: 1.6 });
      if (dragon) { const q = []; for (let i = 0; i <= 12; i++) { const k = i / 12, an = -2.4 + k * 5.2; q.push([cos(an) * 0.23, 0.07 + 0.13 * k, sin(an) * 0.23]); } g.add('metal', horn(q, (k) => 0.01 + 0.025 * sin(PI * k), (k) => 0.01 + 0.025 * sin(PI * k), 18, 5), '#ffc53d'); } };
    if (t === 0) gjar(0.8, 0, 0.92);
    if (t === 1) { gjar(0.8, -17, 0.98); gjar(0.8, 25, 0.76, 2); }
    if (t === 2) { urn(0.78, -20, 1.0); gjar(0.8, 26, 0.86, 2); }
    if (t === 3) { urn(0.78, 0, 1.02, 1); urn(0.76, -38, 0.76, 1); urn(0.76, 38, 0.76, 1); b.add('gloss', horn([P(0.7, 10, 0.24), P(0.86, 14, 0.29), P(0.97, 9, 0.22), P(1.0, 5, 0.17)], () => 0.035, () => 0.035, 9, 6), '#2f9a2c'); snakeHead(on(b, 1.0, 5, 0.16, { s: 0.16 }), { lite: 1, eyes: '#ff3a5a' }); }
    each([2, 3, 4, 6][t], -42, 42, (a, i) => drip(b, 0.86, a + (i % 2) * 4, -0.04, 0.05 + (i % 2) * 0.03, 0.018));
  },
  'am-sac'(b, t) {
    tray(b, 1, { r1: 0.78, color: '#4a3424', mat: 'matte' });
    const pot = (r, a, y, s, c, to) => { const g = on(b, r, a, y, { s }); g.add('matte', lathe([[0.001, 0], [0.13, 0], [0.21, 0.08], [0.21, 0.13], [0.14, 0.21], [0.001, 0.22]], 16), c, { to }); g.add('matte', lathe([[0.15, 0.2], [0.13, 0.235], [0.001, 0.255]], 12), to); g.add('matte', ball(0.035, 7, 5), c, { at: [0, 0.275, 0] });
      g.add('matte', horn([[0.17, 0.1, 0], [0.29, 0.14, 0], [0.36, 0.24, 0]], (q) => 0.05 - 0.02 * q, (q) => 0.05 - 0.02 * q, 5, 7), c); g.add('glow', ball(0.03, 6, 5), '#9dff2a', { at: [0.365, 0.25, 0], k: 1.8 }); g.add('matte', horn([[0, 0.12, 0.19], [0.0, 0.15, 0.32], [0.0, 0.17, 0.42]], () => 0.03, () => 0.03, 4, 6), c); return g; };
    const steam = (r, a, y, s = 1) => b.add('glow', horn([P(r, a, y), P(r + 0.03 * s, a + 3, y + 0.05 * s), P(r - 0.01, a - 2, y + 0.1 * s), P(r + 0.03 * s, a + 2, y + 0.16 * s)], (q) => 0.02 * s * sin(PI * min(1, q + 0.15)) + 0.003, (q) => 0.02 * s * sin(PI * min(1, q + 0.15)) + 0.003, 7, 5), '#8fe03a', { k: 0.9 });
    if (t === 0) { pot(0.74, -3, -0.03, 0.88, '#a8582c', '#d88a4a'); steam(1.05, -2, 0.18, 0.7); }
    if (t === 1 || t === 2) { const s = t === 1 ? 0.78 : 0.8; b.add('matte', lathe([[0.001, 0], [0.15, 0], [0.19, 0.09], [0.16, 0.09], [0.001, 0.05]], 12), '#5a3a2a', { at: [0.74, -0.04, 0] }); for (let i = 0; i < 6; i++) b.add('glow', cone(0.035, 0.08, 4), '#ff6a14', { at: [0.74 + cos(i * 1.05) * 0.14, 0.06, sin(i * 1.05) * 0.14], k: 1.5 }); pot(0.74, 0, 0.055, s, t === 1 ? '#7a4a2a' : '#1f3a5a', t === 1 ? '#c87a3a' : '#8ab8e8'); steam(1.02, 0, 0.24, 0.8); }
    if (t === 2) { for (const a of [-25, 25]) { const g = on(b, 0.82, a, 0.0); g.add('matte', box(0.2, 0.07, 0.13, 0.015), '#f0dcae', { at: [0, 0.02, 0] }); g.add('gloss', box(0.03, 0.076, 0.136), '#d8201a', { at: [0, 0.02, 0] }); g.add('gloss', leafG(0.13, 0.09), '#5fc22e', { at: [-0.05, 0.065, 0] }); } }
    if (t === 3) { const g = on(b, 0.8, 0, -0.04, { s: 1.05 }); g.add('metal', lathe([[0.001, 0.04], [0.12, 0.05], [0.2, 0.11], [0.19, 0.17], [0.15, 0.185], [0.22, 0.195], [0.22, 0.21], [0.15, 0.25], [0.11, 0.26], [0.14, 0.27], [0.06, 0.31], [0.001, 0.32]], 16), '#8a4a1a', { to: '#ffc53d' }); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0; g.add('metal', spike([[cos(a) * 0.17, 0.1, sin(a) * 0.17], [cos(a) * 0.27, 0.05, sin(a) * 0.27], [cos(a) * 0.27, -0.07, sin(a) * 0.27]], 0.05, 0.05, 4, 6, 0.4), b.trim); }
      for (const s of [-1, 1]) g.add('metal', tube([[0, 0.2, s * 0.18], [0, 0.31, s * 0.26], [0, 0.22, s * 0.32], [0, 0.14, s * 0.2]], 0.022, 8, 5), b.trim); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.add('glow', box(0.02, 0.05, 0.07), '#9dff2a', { at: [0.2, 0.14, 0], rot: [0, a, 0], k: 1.8 }); }
      b.add('glow', ball(0.05, 10, 8), '#d8ff4a', { at: P(0.8, 0, 0.33), k: 1.7 }); for (const a of [-24, 24]) { steam(0.9, a, 0.05, 1.1); b.add('glow', ball(0.03, 7, 5), '#ffd21f', { at: P(0.66, a, 0.02), k: 1.5 }); } }
  },
  'dam-lay'(b, t) {
    const H = tray(b, 3, { r1: 0.98, color: '#3a2c1c', mat: 'matte', n: 20 });
    b.add('glow', sector((q) => 0.6 + 0.02 * sin(q * 40), (q) => 0.92 + 0.035 * sin(q * 30 + 1), (-H + 3) * DEG, (H - 3) * DEG, { y: -0.035, h: 0.015, bevel: 0, n: 30 }), '#4a9a1c', { k: 0.8 });
    each(9, -H + 6, H - 6, (a, i) => b.add('matte', rock(i, 0.07, [1, 0.5, 1.5], 0), i % 2 ? '#4a3a24' : '#5a4a2c', { at: P(i % 2 ? 0.97 : 0.59, a, -0.03) }));
    each([4, 6, 6, 5][t], -H + 14, H - 12, (a, i) => { b.add('glow', ball(0.035 + (i % 3) * 0.014, 7, 4), '#b0ff3a', { scale: [1, 0.7, 1], at: P(0.7 + (i * 0.37 % 1) * 0.18, a, -0.015), k: 1.1 }); });
    each([2, 3, 3, 3][t], -50, 56, (a) => { b.add('gloss', cyl(0.085, 0.085, 0.012, 10), '#2f8a2a', { at: P(0.82, a, -0.012) }); b.add('gloss', gem(0.035), '#ff8ad0', { at: P(0.82, a, 0.015) }); });
    const reed = (r, a, h) => { b.add('matte', cyl(0.009, 0.006, h, 4), '#7aa02a', { at: P(r, a, -0.03 + h / 2) }); b.add('matte', capsule(0.02, 0.05, 6), '#7a4318', { at: P(r, a, -0.03 + h) }); };
    [[-74, 0.2], [-68, 0.26], [70, 0.24], [76, 0.18]].forEach(([a, h]) => reed(0.66, a, h));
    if (t >= 1) for (const a of t === 3 ? [-60, 60] : [-30, 40]) for (let i = 0; i < 4; i++) { const an = i / 4 * TAU; b.add('matte', horn([P(0.76, a, 0.17), [P(0.76, a)[0] + cos(an) * 0.1, 0.12, P(0.76, a)[2] + sin(an) * 0.1], [P(0.76, a)[0] + cos(an) * 0.16, -0.05, P(0.76, a)[2] + sin(an) * 0.16]], (q) => 0.03 - 0.014 * q, (q) => 0.03 - 0.014 * q, 5, 5), '#6a4a2c'); }
    const tree = (a, h, w) => { b.add('matte', horn([P(0.76, a, 0.1), P(0.74, a + 3, 0.1 + h * 0.5), P(0.78, a, 0.1 + h)], (q) => 0.042 - 0.02 * q, (q) => 0.042 - 0.02 * q, 4, 6), '#5a4028'); b.add('matte', rock(a + 90, w, [1, 0.5, 1.15], 1, 0.28), '#2a6a24', { at: P(0.78, a, 0.12 + h), to: '#6ab83a' }); b.add('matte', horn([P(0.78 + w * 0.7, a, 0.1 + h), P(0.8 + w * 0.8, a + 1, 0.05 + h * 0.6), P(0.78 + w * 0.8, a, h * 0.4)], (q) => 0.016 * (1 - q) + 0.003, (q) => 0.016 * (1 - q) + 0.003, 3, 4), '#7aa83a'); };
    if (t === 1 || t === 2) for (const a of [-30, 40]) b.add('matte', horn([P(0.76, a, 0.15), P(0.74, a + 4, 0.24), P(0.82, a + 10, 0.3)], (q) => 0.035 * (1 - q) + 0.008, (q) => 0.035 * (1 - q) + 0.008, 4, 5), '#6a4a2c');
    if (t >= 2) { const g = on(b, t === 2 ? 0.7 : 0.72, 4, -0.02, { s: t === 2 ? 0.5 : 0.38, yaw: 4 }); g.add('matte', fat([[-0.35, 0.05, 0], [0.1, 0.12, 0], [0.55, 0.05, 0], [1.0, 0.03, 0]], 0.3, 0.16, 7, 7), '#4a6a2a'); for (const s of [-1, 1]) { g.add('matte', ball(0.12, 6, 4), '#4a6a2a', { at: [0.05, 0.24, s * 0.16] }); eye(g, 0.11, 0.28, s * 0.18, 0.09, '#ffd21f'); g.add('matte', ball(0.05, 5, 4), '#3a5420', { at: [0.92, 0.15, s * 0.07] }); for (let i = 0; i < 4; i++) g.add('gloss', cone(0.03, 0.1, 4), '#fff6e0', { rot: [PI, 0, 0], at: [0.4 + i * 0.16, -0.02, s * (0.24 - i * 0.035)] }); } for (let i = 0; i < 4; i++) g.add('matte', cone(0.05, 0.12, 4), '#33501c', { at: [-0.55 + i * 0.14, 0.14, 0] }); }
    if (t === 3) { tree(-60, 0.17, 0.2); tree(60, 0.17, 0.2); tree(-30, 0.11, 0.15); tree(36, 0.11, 0.15); each(8, -72, 72, (a, i) => b.add('glow', gem(0.02), '#fff07a', { at: P(0.92 + (i % 2) * 0.08, a, 0.1 + (i % 3) * 0.06), k: 2.4 })); }
  },
  'bo-cap'(b, t) {
    tray(b, 1, { r1: 0.74, color: '#4a4030', mat: 'matte' });
    const C = ['#8a5a2c', '#2f3a24', '#e8a01e', '#3a1f5a'][t], C2 = ['#c88a4a', '#6a8a3a', '#ffd86a', '#8a4ad8'][t], S = [0.82, 0.95, 1.0, 1.02][t], g = on(b, 0.76, 0, 0.0, { s: S });
    for (let i = 0; i < 4; i++) g.add('gloss', ball(0.13 - abs(i - 1.2) * 0.018, 8, 6), i % 2 ? C2 : C, { scale: [0.62, 0.6, 1.1], at: [-0.14 + i * 0.085, 0.05, 0] });
    g.add('gloss', ball(0.1, 8, 6), C, { scale: [1, 0.7, 1.1], at: [0.19, 0.055, 0] }); for (const s of [-1, 1]) g.add('glow', ball(0.022, 6, 5), '#ff3a1a', { at: [0.25, 0.1, s * 0.04], k: 2 });
    for (const s of [-1, 1]) {
      g.add('gloss', horn([[0.14, 0.05, s * 0.1], [0.16, 0.07, s * 0.24], [0.22, 0.06, s * 0.27]], () => 0.026, () => 0.026, 5, 5), C); const k = [0.85, 1, 1.15, 1.25][t];
      g.add('gloss', ball(0.075 * k, 8, 6), C2, { scale: [1.2, 0.75, 1], at: [0.235, 0.06, s * 0.255] }); g.add('gloss', spike([[0.24, 0.06, s * 0.3], [0.32, 0.06, s * 0.31], [0.36 + 0.03 * k, 0.05, s * 0.21]], 0.045 * k, 0.036, 5, 6), C2); g.add('gloss', spike([[0.26, 0.06, s * 0.2], [0.33, 0.06, s * 0.18], [0.365, 0.05, s * 0.2]], 0.03 * k, 0.028, 4, 5), C);
      for (let i = 0; i < 3; i++) g.add('gloss', horn([[-0.08 + i * 0.08, 0.04, s * 0.1], [-0.1 + i * 0.09, 0.12, s * 0.21], [-0.12 + i * 0.1, -0.05, s * 0.3]], (q) => 0.017 - 0.011 * q, (q) => 0.017 - 0.011 * q, 4, 4), C);
    }
    const tail = (z, lean, k) => { const N = [5, 6, 7, 7][t], pt = (u) => { const an = PI * 1.12 - u * PI * 1.1; return [-0.05 + cos(an) * 0.155 * k, 0.09 + sin(an) * 0.145 * k + 0.01, z + lean * u]; }; for (let i = 0; i < N; i++) { const p = pt(i / N * 0.92); g.add('gloss', ball(0.052 * k * (1 - i * 0.03), 7, 5), i % 2 ? C2 : C, { at: p }); } const e = pt(0.95); g.add('metal', ball(0.055 * k, 8, 6), b.trim, { at: e }); g.add('glow', spike([e, [e[0] + 0.07, e[1] - 0.01, e[2]], [e[0] + 0.12, e[1] - 0.09, e[2]]], 0.042 * k, 0.042 * k, 5, 6), '#a8ff2a', { k: 1.9 }); };
    if (t < 3) tail(0, 0, [1, 1.1, 1.25][t]); else { tail(-0.05, -0.15, 1.2); tail(0.05, 0.15, 1.2); crown(g, 0.17, 0.12, 0, 0.05, 5); }
    if (t === 2) for (const x of [-0.1, -0.02, 0.06]) g.add('metal', cone(0.03, 0.07, 4), b.trim, { at: [x, 0.13, 0] });
  },
  'cay-nap-am'(b, t) {
    const H = tray(b, 2, { r1: 0.78, color: '#5a3a24', mat: 'matte' }); b.add('matte', sector(0.57, 0.76, -H * DEG * 0.94, H * DEG * 0.94, { y: -0.04, h: 0.05, bevel: 0.01, seg: 1, n: 10 }), '#3a5a20');
    const trap = (r, a, y, s, open = 34, c = '#5fb82a', inn = '#e8204a') => { const g = on(b, r, a, y, { s });
      g.add('gloss', horn([[-0.42, -0.2, 0], [-0.3, -0.02, 0], [-0.08, 0, 0]], () => 0.06, () => 0.06, 5, 6), '#4f9a24');
      for (const q of [1, -1]) { const l = put(g, [-0.06, 0, 0], { pitch: q * open, roll: q < 0 ? 180 : 0 }), O = []; for (let i = 0; i <= 9; i++) { const u = i / 9 * PI - HALF; O.push([0.02 + cos(u) * 0.5, sin(u) * 0.4]); }
        l.add('gloss', plate(O, { y: 0.0, h: 0.07, bevel: 0.025, seg: 1 }), c); l.add('glow', plate(O.map(([x, z]) => [x * 0.86 + 0.02, z * 0.82]), { y: -0.012, h: 0.02, bevel: 0 }), inn, { k: 0.85 });
        for (let i = 1; i < 9; i++) { const [x, z] = O[i]; l.add('gloss', spike([[x * 0.95, 0.03, z * 0.95], [x * 1.12 + 0.02, 0.01, z * 1.1], [x * 1.18 + 0.03, -0.09, z * 1.14]], 0.035, 0.035, 3, 4), '#fdffd8'); } }
      g.add('glow', ball(0.05, 7, 5), '#b0ff3a', { at: [0.2, -0.08, 0.05], k: 1.6 }); };
    const pitcher = (r, a, s, lid = 1, c = '#8a2a5a') => { const g = on(b, r, a, -0.03, { s, pitch: -14 }); g.add('gloss', lathe([[0.001, 0], [0.07, 0.02], [0.13, 0.12], [0.11, 0.24], [0.13, 0.3]], 12), '#7ab83a', { to: c }); g.add('gloss', torus(0.125, 0.026, 6, 14), '#ffb0c8', { at: [0, 0.3, 0] }); g.add('glow', cyl(0.1, 0.1, 0.01, 10), '#a8ff2a', { at: [0, 0.27, 0], k: 1.2 }); if (lid) g.add('gloss', leafG(0.26, 0.24, 0.02), c, { rot: [0, 0, 0.55], at: [-0.12, 0.32, 0] }); };
    if (t === 0) { trap(0.84, 0, 0.09, 0.56); for (const a of [-30, 30]) leaf(b, P(0.6, a, 0), a * 1.2, 12, 0.32, 0.17); }
    if (t === 1) { trap(0.84, -13, 0.09, 0.6); pitcher(0.78, 28, 0.88); leaf(b, P(0.6, -40, 0), -60, 12, 0.3, 0.17); }
    if (t === 2) { trap(0.82, -22, 0.09, 0.6, 38, '#3f9a4a', '#ff3a14'); trap(0.82, 22, 0.09, 0.6, 38, '#3f9a4a', '#ff3a14'); pitcher(0.66, -50, 0.66); pitcher(0.66, 50, 0.66); }
    if (t === 3) { for (let i = 0; i < 8; i++) { const a = -98 + i * 28; leaf(put(b, [0.7, -0.01, 0]), [0, 0, 0], a, 2 + (i % 2) * 9, 0.4, 0.24, i % 2 ? '#c2185a' : '#7a1f9a', i % 2 ? '#ff8ab0' : '#e08aff', '#ffe0f0'); } trap(0.82, 0, 0.15, 0.64, 36, '#8a2ab8', '#ff2a4a'); trap(0.78, -46, 0.06, 0.44, 36, '#5fb82a'); trap(0.78, 46, 0.06, 0.44, 36, '#5fb82a'); }
  },
  'thung-phuy'(b, t) {
    const H = tray(b, 3, { r1: 0.9, color: ['#5a4a3a', '#2c3038', '#2c3038', '#3a4048'][t], mat: t ? 'metal' : 'matte' });
    const C = ['#a85a2a', '#ffc21a', '#3a4048', '#e8e4d8'][t], s = b.sub(), ends = {}, spots = t === 3 ? [[0.84, -30], [0.84, 0], [0.84, 30]] : [[0.76, -48], [0.76, 0], [0.76, 48]];
    spots.forEach(([r, a], i) => { const k = t === 3 ? 0.78 : [0.92, 1.02, 1.1][t], g = on(s, r, a, -0.04, { s: k, roll: t === 0 ? [10, -14, 6][i] : 0, pitch: t === 0 ? -8 : t === 1 && i === 1 ? -12 : 0 });
      g.add('metal', lathe([[0.001, 0], [0.155, 0], [0.165, 0.015], [0.155, 0.03], [0.155, 0.09], [0.168, 0.1], [0.155, 0.11], [0.155, 0.17], [0.168, 0.18], [0.155, 0.19], [0.155, 0.25], [0.165, 0.265], [0.14, 0.26]], 11), t === 2 ? '#dfe6ee' : C);
      g.add('gloss', cyl(0.158, 0.158, 0.05, 14), t === 0 ? '#4a3a2a' : t === 3 ? '#e8281a' : '#14161a', { at: [0, t === 2 ? 0.05 : 0.14, 0] }); if (t === 2) g.add('glow', cyl(0.159, 0.159, 0.085, 14), '#9dff2a', { at: [0, 0.145, 0], k: 1.2 });
      g.add('glow', cyl(0.11, 0.11, 0.012, 12), '#9dff2a', { at: [0.01, 0.262, 0], k: 1.3 }); const tr = put(g, [0.166, 0.14, 0], { yaw: 0 }); tr.add('gloss', cyl(0.06, 0.06, 0.014, 12), '#ffd21f', { rot: [0, 0, -HALF] }); for (let j = 0; j < 3; j++) { const u = j / 3 * TAU + HALF; tr.add('gloss', cyl(0.018, 0.018, 0.012, 5), '#14161a', { rot: [0, 0, -HALF], at: [0.01, sin(u) * 0.032, cos(u) * 0.032] }); }
      if (t >= 1) for (const z of [-0.07, 0.09]) g.add('glow', horn([[0.13, 0.265, z], [0.175, 0.23, z], [0.175, 0.23 - 0.08 - z * 0.4, z]], (q) => 0.02 + 0.008 * q, (q) => 0.016, 4, 5), '#9dff2a', { k: 1.1 });
      for (const m of ['metal', 'gloss', 'glow']) (ends[m] ||= []).push((s.bins[m] || []).reduce((n, q) => n + q.attributes.position.count, 0)); });
    each([2, 4, 6, 6][t], -H + 12, H - 12, (a, i) => b.add('glow', cyl(0.07 + (i % 2) * 0.03, 0.07 + (i % 2) * 0.03, 0.012, 9), '#7ad81a', { at: P(0.86, a, -0.022), k: 0.9 }));
    if (t >= 2) each(3, -H + 14, H - 14, (a) => drip(b, 0.92, a, -0.03, 0.08, 0.022));
    if (t === 2) for (const a of [-24, 24]) { const g = on(b, 0.72, a, -0.03); g.add('metal', cyl(0.05, 0.05, 0.16, 8), '#8a93a2', { at: [0, 0.08, 0] }); g.add('glow', ball(0.055, 8, 6), '#ff3a1a', { at: [0, 0.19, 0], k: 1.6 }); }
    if (t === 3) { for (const a of [-66, 66]) { const g = on(b, 0.75, a, -0.04); g.add('matte', lathe([[0.17, 0], [0.12, 0.14], [0.11, 0.21], [0.135, 0.3], [0.115, 0.3]], 11), '#dcd8cc'); g.add('gloss', cyl(0.121, 0.115, 0.035, 14), '#e8281a', { at: [0, 0.2, 0] }); g.add('glow', cyl(0.115, 0.115, 0.012, 12), '#9dff2a', { at: [0, 0.29, 0], k: 1.4 }); }
      b.add('metal', tube([P(0.62, -58, 0.12), P(0.6, -30, 0.18), P(0.6, 30, 0.18), P(0.62, 58, 0.12)], 0.028, 14, 6), b.trim); for (const a of [-15, 15]) on(b, 0.62, a, 0.16).add('metal', torus(0.055, 0.014, 5, 10), '#e8281a', { at: [0, 0.05, 0] }); }
    b.anim((q, st) => { const n = st.ammo ?? st.mem?.ammo ?? 3; for (const m of s.group.children) if (ends[m.name]) m.geometry.setDrawRange(0, n > 0 ? ends[m.name][min(3, n) - 1] : 0); });
  },
  'binh-axit'(b, t) {
    tray(b, 2, { r1: 0.84, color: '#46505e' });
    const flask = (r, a, s, liq = '#a8ff1a', round = 0) => { const g = on(b, r, a, -0.03, { s });
      if (round) { jar(g, [[0.001, 0], [0.1, 0.02], [0.17, 0.11], [0.12, 0.21], [0.05, 0.25], [0.05, 0.34], [0.065, 0.345]], liq, [[0.001, 0.01], [0.095, 0.025], [0.16, 0.11], [0.15, 0.15], [0.001, 0.15]], { cork: null, k: 0.95 }); }
      else jar(g, [[0.001, 0], [0.18, 0], [0.2, 0.02], [0.06, 0.24], [0.055, 0.33], [0.075, 0.34]], liq, [[0.001, 0.01], [0.175, 0.01], [0.185, 0.025], [0.115, 0.14], [0.001, 0.14]], { cork: null, k: 0.95 });
      for (let i = 0; i < 5; i++) g.add('glow', ball(0.014 + (i % 3) * 0.007, 6, 4), '#f0ffb0', { at: [cos(i * 2.4) * 0.05, 0.16 + i * 0.045, sin(i * 2.4) * 0.03], k: 1.4 }); return g; };
    if (t === 0) flask(0.8, 0, 0.86);
    if (t === 1) { flask(0.8, -19, 0.95); flask(0.8, 21, 0.85, '#ffd21a', 1); b.add('glass', tube([P(0.8, -19, 0.3), P(0.8, -8, 0.36), P(0.8, 10, 0.34), P(0.8, 21, 0.24)], 0.022, 12, 6), '#dfffe8'); }
    if (t === 2) { flask(0.8, -32, 0.85); flask(0.78, 2, 0.9, '#3affb0', 1); flask(0.8, 34, 0.85, '#ffd21a'); const q = []; for (let i = 0; i <= 30; i++) q.push(P(0.94 + 0.045 * cos(i * 1.25), -24 + i * 1.75, 0.2 + 0.045 * sin(i * 1.25))); b.add('metal', tube(q, 0.012, 60, 4), b.trim); for (const a of [-16, 18]) { b.add('metal', cyl(0.014, 0.014, 0.36, 6), '#c9d2de', { at: P(0.66, a, 0.12) }); b.add('metal', torus(0.05, 0.01, 4, 10), '#c9d2de', { at: P(0.7, a, 0.24) }); } b.add('metal', tube([P(0.66, -16, 0.28), P(0.64, 0, 0.29), P(0.66, 18, 0.28)], 0.012, 6, 5), '#c9d2de'); }
    if (t === 3) {
      b.add('metal', capsule(0.18, 0.4, 18), '#dfe6ee', { rot: [HALF, 0, 0], at: [0.76, 0.09, 0] }); for (const z of [-0.2, 0.2]) b.add('metal', cyl(0.19, 0.19, 0.035, 18), b.trim, { rot: [HALF, 0, 0], at: [0.76, 0.09, z] });
      const g = on(b, 0.94, 0, 0.09); g.add('metal', torus(0.105, 0.022, 6, 16), b.trim, { rot: [0, 0, HALF] }); g.add('glow', cyl(0.095, 0.095, 0.02, 14), '#a8ff1a', { rot: [0, 0, HALF], k: 1.25 }); for (let i = 0; i < 4; i++) g.add('glow', ball(0.018, 6, 4), '#f4ffc0', { at: [0.02, -0.04 + i * 0.03, cos(i * 2) * 0.05], k: 1.7 });
      flask(0.82, -43, 0.82); flask(0.82, 43, 0.82, '#3affb0', 1); for (const s of [-1, 1]) b.add('metal', tube([P(0.74, s * 17, 0.24), P(0.72, s * 26, 0.32), P(0.8, s * 38, 0.33), P(0.82, s * 43, 0.25)], 0.024, 10, 6), '#e8a04a'); each(4, -20, 20, (a) => drip(b, 0.9, a, -0.04, 0.07, 0.02));
    }
    if (t < 3) each([1, 2, 3][t], -40, 40, (a) => drip(b, 0.85, a + 12, -0.04, 0.05, 0.016, '#a8ff1a'));
  },
  'ong-vo-ve'(b, t) {
    tray(b, 1, { r1: 0.7, color: '#6a4a18', mat: 'matte' }); for (const a of [-20, -7, 7, 20]) b.add('gloss', cyl(0.05, 0.05, 0.05, 6), a % 2 ? '#ffb01e' : '#c87a14', { at: P(0.65, a, -0.02) });
    const L = [[[0.75, 0, 0.09, 0.31, 0]], [[0.78, -15, 0.08, 0.3, -10], [0.8, 16, 0.14, 0.3, 10]], [[0.78, -21, 0.06, 0.27, -14], [0.78, 0, 0.17, 0.29, 0], [0.78, 21, 0.06, 0.27, 14]], [[0.72, -24, 0.04, 0.22, -16], [0.72, 24, 0.04, 0.22, 16]]][t];
    const q = b.sub(); q.trim = b.trim; L.forEach(([r, a, y, s, yaw]) => bee(on(q, r, a, y, { s, yaw, pitch: -6 }), { y0: ['#ffc21a', '#ffb01a', '#ff8a14', '#ffc21a'][t], dk: t === 2 ? '#3a0f0a' : '#1c1510', lo: t === 3 }));
    if (t === 3) bee(on(q, 0.73, 0, 0.13, { s: 0.36, pitch: -4 }), { queen: 1, trim: '#ffd23f', dk: '#4a1a6a' });
    b.anim((k) => { q.group.position.y = 0.012 * sin(k * 9); });
  },
  'to-ong'(b, t) {
    tray(b, 2, { r1: 0.78, color: '#4a3420', mat: 'matte' }); b.add('matte', horn([P(0.58, -52, 0.0), P(0.6, -18, 0.07), P(0.6, 20, 0.05), P(0.6, 52, 0.0)], (q) => 0.045, () => 0.04, 10, 6), '#6a4a2c');
    const nest = (r, a, y, s, c0 = '#8a6a44', c1 = '#d8b888', holes = 1) => { const g = on(b, r, a, y, { s, pitch: -72 }), N = s > 0.9 ? 6 : 5; // miệng tổ chĩa ra ngoài
      for (let i = 0; i < N; i++) { const u = i / (N - 1), R0 = 0.1 + 0.16 * sin(PI * (0.18 + u * 0.66)); g.add('matte', lathe([[0.001, -0.02], [R0, 0], [R0 * 1.06, 0.03], [R0 * 0.86, 0.085]], s > 0.9 ? 11 : 8), i % 2 ? c1 : c0, { scale: [1, 6 / N, 1], at: [0, -0.2 + i * 0.375 / (N - 1), 0] }); }
      const hole = (x, yy, z, rr) => { g.add('matte', torus(rr, rr * 0.35, 4, 8), '#f0dcae', { at: [x, yy, z] }); g.add('glow', cyl(rr, rr, 0.02, 9), '#ffa01a', { at: [x, yy, z], k: 0.8 }); }; hole(0, 0.27, 0, 0.055); if (holes > 1) for (let i = 0; i < 3; i++) { const an = i / 3 * TAU + 0.5; hole(cos(an) * 0.13, 0.22, sin(an) * 0.13, 0.036); } };
    const bs = b.sub(), fly = (r, a, y, s, yaw) => bee(on(bs, r, a, y, { s, yaw }), { lo: 1 });
    if (t === 0) { nest(0.76, -6, 0.08, 0.82); fly(0.86, 30, 0.12, 0.2, 10); }
    if (t === 1) { nest(0.76, -22, 0.09, 0.88); nest(0.75, 24, 0.07, 0.72); fly(0.96, 2, 0.17, 0.17, 0); fly(0.92, 46, 0.1, 0.17, 20); }
    if (t === 2) { nest(0.76, 0, 0.08, 1.05, '#7a4a2c', '#e0a860', 3); fly(0.86, -40, 0.13, 0.2, -20); fly(0.86, 40, 0.13, 0.2, 20); fly(0.7, -50, 0.03, 0.15, -20); }
    if (t === 3) { nest(0.76, 0, 0.08, 1.0, '#c87a14', '#ffd86a', 3); nest(0.74, -40, 0.05, 0.78, '#c87a14', '#ffd86a'); nest(0.74, 40, 0.05, 0.78, '#c87a14', '#ffd86a'); crown(on(b, 0.7, 0, 0.29), 0, 0, 0, 0.08, 6); each(5, -46, 46, (a) => drip(b, 0.84, a, 0.0, 0.1, 0.022, '#ffb01a')); fly(0.98, 21, 0.17, 0.15, 10); }
    b.anim((q) => { bs.group.position.y = 0.02 * sin(q * 7); bs.group.rotation.y = 0.05 * sin(q * 2.3); });
  },
  'ong-tiem'(b, t) {
    tray(b, 1, { r1: 0.78, color: '#d3dbe6', mat: 'gloss' });
    const syr = (g, { metal = 0, L = 0.26, r = 0.062 } = {}) => { g.add('glow', cyl(r * 0.84, r * 0.84, L * 0.66, 10), '#8fff1a', { rot: [0, 0, HALF], at: [L * 0.14, 0, 0], k: 1.05 }); g.add('glass', cyl(r, r, L, 12), '#e6fff0', { rot: [0, 0, HALF] }); for (let i = 0; i < 4; i++) g.add('gloss', box(0.008, 0.01, r * 0.9), '#14161a', { at: [-L * 0.25 + i * L * 0.18, r * 0.96, 0] });
      g.add(metal ? 'metal' : 'gloss', cyl(r * 1.2, r * 1.2, 0.022, 12), metal ? '#d8a040' : '#fff', { rot: [0, 0, HALF], at: [-L / 2, 0, 0] }); g.add(metal ? 'metal' : 'gloss', cyl(r * 1.1, r * 0.5, 0.05, 10), metal ? '#d8a040' : '#fff', { rot: [0, 0, -HALF], at: [L / 2 + 0.02, 0, 0] }); g.add('metal', cone(0.014, 0.17, 5), '#eef4ff', { rot: [0, 0, -HALF], at: [L / 2 + 0.12, 0, 0] });
      g.add('metal', cyl(0.018, 0.018, 0.13, 6), '#c9d2de', { rot: [0, 0, HALF], at: [-L / 2 - 0.05, 0, 0] }); g.add(metal ? 'metal' : 'gloss', cyl(r * 0.8, r * 0.8, 0.022, 10), metal ? '#d8a040' : '#ff5a4a', { rot: [0, 0, HALF], at: [-L / 2 - 0.115, 0, 0] }); };
    if (t === 0) syr(on(b, 0.8, 0, 0.06, { s: 1 }));
    if (t === 1) { const g = on(b, 0.79, 0, 0.09, { s: 1.12 }); syr(g, { metal: 1, r: 0.09 }); for (const z of [-1, 1]) g.add('metal', torus(0.045, 0.014, 5, 12), b.trim, { at: [-0.13, 0, z * 0.13] }); }
    if (t >= 2) { b.add('metal', box(0.16, 0.13, t === 2 ? 0.32 : 0.36, 0.02), '#3c4654', { at: [0.63, 0.05, 0] }); b.add('gloss', box(0.12, 0.05, 0.12, 0.012), '#e8281a', { at: [0.62, 0.13, 0] }); }
    if (t === 2) { for (const z of [-0.09, 0.09]) syr(put(b, [0.82, 0.07, z]), { metal: 1, r: 0.068, L: 0.24 }); b.add('metal', torus(0.07, 0.018, 5, 12), b.trim, { rot: [HALF, 0, 0], at: [0.6, 0.02, 0.24] }); b.add('metal', horn([[0.66, 0.0, -0.26], [0.8, 0.0, -0.3], [0.95, 0.0, -0.26]], () => 0.02, () => 0.02, 5, 5), b.trim); }
    if (t === 3) { const s = b.sub(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; syr(put(s, [0.04, cos(a) * 0.105, sin(a) * 0.105]), { metal: 1, r: 0.044, L: 0.22 }); } s.add('metal', cyl(0.165, 0.165, 0.035, 18), b.trim, { rot: [0, 0, HALF], at: [0.1, 0, 0] }); s.add('metal', cyl(0.165, 0.165, 0.035, 18), '#d8a040', { rot: [0, 0, HALF], at: [-0.08, 0, 0] }); s.group.position.set(0.79, 0.09, 0); b.anim((q, st) => { s.group.rotation.x = q * (1.2 + (st.flash || 0) * 10); }); for (const z of [-1, 1]) { const g = put(b, [0.66, 0.0, z * 0.27]); g.add('glass', capsule(0.06, 0.09, 10), '#e6fff0', { at: [0, 0.04, 0] }); g.add('glow', capsule(0.048, 0.07, 8), '#8fff1a', { at: [0, 0.035, 0] }); } }
  },
  'trung-ky-sinh'(b, t) {
    tray(b, 1, { r1: 0.76, color: '#4a1a3a', mat: 'gloss' }); each([3, 5, 6, 7][t], -23, 23, (a, i) => b.add('gloss', ball(0.09 + (i % 2) * 0.02, 6, 5), i % 2 ? '#8a2a5a' : '#6a1f4a', { scale: [1.3, 0.6, 1], at: P(0.66 + (i % 2) * 0.04, a, -0.02) }));
    const worm = (a, s, lift, c = '#e8c0a0', c2 = '#c87a8a', yaw = 0) => { const g = on(b, 0.64, a, 0.0, { s, yaw }), N = t > 1 ? 6 : 7, pt = (u) => [u * 0.34 + 0.05 * sin(u * 3), lift * sin(min(1, u * 1.25) * HALF) - 0.02, 0.03 * sin(u * 5)]; for (let i = 0; i < N; i++) g.add('gloss', ball((t > 1 ? 0.08 : 0.075) + 0.028 * sin(i / (N - 1) * PI * 0.8), t > 1 ? 7 : 8, t > 1 ? 5 : 6), i % 2 ? c2 : c, { scale: [0.72, 1, 1], at: pt(i / (N - 1)) });
      const e = pt(1), m = put(g, [e[0] + 0.035, e[1], e[2]], { pitch: 8 }); m.add('gloss', torus(0.075, 0.028, 4, 10), c2, { rot: [0, 0, HALF] }); m.add('glow', cyl(0.07, 0.07, 0.01, 10), '#7a0a20', { rot: [0, 0, HALF], at: [0.0, 0, 0], k: 0.8 }); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; m.add('gloss', cone(0.02, 0.07, 3), '#fffbe8', { rot: [0, 0, -HALF], at: [0.045, sin(q) * 0.062, cos(q) * 0.062] }); } return m; };
    if (t === 0) worm(0, 1.08, 0.13);
    if (t === 1) { worm(-18, 0.86, 0.1, '#e8c0a0', '#c87a8a', -8); worm(4, 0.98, 0.18); worm(23, 0.78, 0.07, '#e8c0a0', '#c87a8a', 8); }
    if (t === 2) { each(5, -25, 25, (a, i) => worm(a, i % 2 ? 0.9 : 0.72, i % 2 ? 0.2 : 0.05, '#c8e07a', '#6a9a3a', a * 0.3)); }
    if (t === 3) { for (const a of [-25, 25]) worm(a, 0.66, 0.05, '#c8a0ff', '#6a2ab8', a * 0.4); const m = worm(0, 1.25, 0.12, '#d8b0ff', '#7a2ad0'); crown(put(m, [-0.06, 0.1, 0]), 0, 0, 0, 0.042, 5); for (const [x, y, z] of [[-0.12, 0.08, 0.05], [-0.12, 0.08, -0.05], [-0.2, 0.06, 0.07], [-0.2, 0.06, -0.07], [-0.05, 0.05, 0.1], [-0.05, 0.05, -0.1]]) eye(m, x, y, z, 0.03, '#a8ff2a'); }
    if (t >= 1) each(3, -20, 20, (a) => drip(b, 0.78, a, -0.04, 0.05, 0.016));
  },
  'nam-doc'(b, t) {
    tray(b, 1, { r1: 0.82, color: '#4a3a24', mat: 'matte' }); each(6, -24, 24, (a, i) => b.add('matte', rock(i, 0.06, [1.2, 0.4, 1.2], 0), i % 2 ? '#4f7a2a' : '#3a5a20', { at: P(0.62 + (i % 3) * 0.08, a, -0.03) }));
    if (t === 0) mushroom(b, 0.8, 0, -0.04, 0.34, { tilt: 10 });
    if (t === 1) { mushroom(b, 0.74, -2, -0.04, 0.36, { tilt: 6 }); mushroom(b, 0.92, -20, -0.05, 0.25, { tilt: 16, lean: 10 }); mushroom(b, 0.92, 20, -0.05, 0.22, { tilt: 16, lean: -10 }); }
    if (t === 2) { for (let i = 0; i < 7; i++) { const an = i / 7 * TAU + 0.2, x = 0.81 + cos(an) * 0.19, z = sin(an) * 0.29; mushroom(b, hypot(x, z), Math.atan2(z, x) / DEG, -0.04, 0.2 + (i % 2) * 0.05, { cap: i % 2 ? '#8a2ae8' : '#2ab8c8', spot: '#e8ffb0', glow: 1, stem: '#cfe8ff', lo: 1 }); } b.add('glow', cyl(0.13, 0.13, 0.012, 14), '#8fff2a', { at: P(0.81, 0, -0.022), k: 1 }); b.add('glow', torus(0.09, 0.012, 4, 14), '#f0ffb0', { at: P(0.81, 0, -0.01), k: 1.5 }); }
    if (t === 3) { const g = mushroom(b, 0.76, 0, -0.05, 0.4, { cap: '#c2185a', spot: '#ffe88a', tilt: 10 }); // mặt nấm tinh
      g.add('matte', ball(0.24, 10, 8), '#f2e6cc', { scale: [0.9, 1.05, 1], at: [0.02, 0.3, 0] }); for (const s of [-1, 1]) { eye(g, 0.47, 0.8, s * 0.2, 0.13, '#ffe03a'); g.add('gloss', box(0.07, 0.06, 0.26), '#5a0a2a', { at: [0.5, 0.96, s * 0.2], rot: [s * 0.4, 0, 0] }); g.add('matte', spike([[0.02, 0.24, s * 0.2], [0.3, 0.1, s * 0.5], [0.62, 0.26, s * 0.52]], 0.1, 0.1, 4, 6, 0.4), '#f2e6cc'); } g.add('glow', box(0.06, 0.09, 0.34), '#ff3a2a', { at: [0.56, 0.6, 0], k: 1 }); for (const z of [-0.1, 0, 0.1]) g.add('gloss', cone(0.035, 0.09, 4), '#fff', { rot: [PI, 0, 0], at: [0.6, 0.62, z] });
      for (const a of [-24, 24]) mushroom(b, 0.86, a, -0.05, 0.22, { tilt: 12 }); each(6, -26, 26, (a, i) => b.add('glow', ball(0.014, 5, 4), '#e8ff7a', { at: P(1.02, a, 0.1 + (i % 3) * 0.06), k: 2 })); }
  },
  'con-ret'(b, t) {
    tray(b, 2, { r1: 0.72, color: '#3a2c20', mat: 'matte' }); const n = [5, 9, 9, 9][t], span = [22, 46, 48, 44][t], S = [0.8, 0.92, 1.2, 1.15][t], C = ['#b8622c', '#8a1f14', '#2a1f3a', '#c2181a'][t], C2 = ['#ff9a2a', '#ffb52e', '#8fff2a', '#ffd23f'][t];
    each(n, -span, span - 6, (a, i) => { const y = 0.06 + 0.025 * sin(i * 0.9), g = on(b, 0.8 + 0.02 * sin(i * 1.1), a, y, { s: S }); g.add('gloss', ball(0.1, 8, 6), i % 2 ? C : C2, { scale: [1.12, 0.62, 0.78] }); g.add('gloss', box(0.13, 0.03, 0.05, 0.01), C, { at: [0, 0.062, 0] });
      for (const s of [-1, 1]) g.add('gloss', spike([[s * 0.08, 0, 0], [s * 0.17, 0.055, 0.02], [s * (s > 0 ? 0.27 : 0.2), -0.07, -0.02]], 0.022, 0.022, 4, 4, 0.6), C2); if (t >= 2) g.add('metal', cone(0.036, t === 2 ? 0.17 : 0.11, 4), b.trim, { at: [0, t === 2 ? 0.14 : 0.1, 0] }); });
    const head = (a, dir, s) => { const g = on(b, 0.82, a, 0.08, { yaw: dir * 82, s }); g.add('gloss', ball(0.13, 10, 7), C, { scale: [1.1, 0.7, 1.1] }); for (const q of [-1, 1]) { g.add('gloss', spike([[0.06, -0.01, q * 0.1], [0.2, -0.01, q * 0.17], [0.31, -0.02, q * 0.05]], 0.042, 0.036, 6, 6), C2); g.add('glow', ball(0.03, 7, 5), '#a8ff2a', { at: [0.08, 0.07, q * 0.065], k: 2 }); g.add('gloss', horn([[0.05, 0.05, q * 0.05], [0.14, 0.18, q * 0.16], [0.3, 0.2, q * 0.26]], (k) => 0.012 * (1 - k) + 0.003, (k) => 0.012 * (1 - k) + 0.003, 6, 4), C2); } g.add('glow', ball(0.022, 6, 5), '#a8ff2a', { at: [0.31, -0.03, 0], k: 2 }); return g; };
    head(span, 1, S * 1.05); if (t < 3) for (const s of [-1, 1]) b.add('gloss', spike([P(0.8, -span - 2, 0.05), P(0.8 + s * 0.06, -span - 7, 0.08), P(0.8 + s * 0.12, -span - 12, 0.1)], 0.02, 0.02, 4, 4), C2); else { const g = head(-span - 6, -1, S * 1.05); void g; for (const a of [span, -span - 6]) crown(on(b, 0.82, a, 0.17), 0, 0, 0, 0.042, 5); }
  },
  'binh-xit'(b, t) {
    tray(b, 2, { r1: 0.84, color: ['#3a5a8a', '#6a6a5a', '#4a4f5a', '#3a5a2a'][t], mat: 'gloss' });
    const cloud = (r, a, y, s, m = 5) => { for (let i = 0; i < m; i++) b.add('glow', ball((0.05 + 0.018 * (i % 3)) * s, 7, 5), i % 2 ? '#b8ff6a' : '#8fe03a', { k: 0.8, at: P(r + (i % 3) * 0.05 * s, a + (i - m / 2) * 4 * s, y + (i % 2) * 0.05 * s) }); };
    if (t === 0) { const g = on(b, 0.74, 0, 0.08); g.add('gloss', capsule(0.115, 0.24, 14), '#2f8ae8', { rot: [0, 0, HALF] }); g.add('gloss', cyl(0.118, 0.118, 0.1, 14), '#fff', { rot: [0, 0, HALF], at: [-0.02, 0, 0] }); g.add('gloss', cyl(0.075, 0.075, 0.07, 10), '#e8281a', { rot: [0, 0, HALF], at: [0.2, 0, 0] }); g.add('metal', cyl(0.02, 0.02, 0.05, 6), '#c9d2de', { rot: [0, 0, HALF], at: [0.25, 0.0, 0] }); // hình con muỗi bị gạch
      g.add('gloss', torus(0.06, 0.012, 4, 14), '#e8281a', { at: [-0.02, 0.118, 0] }); g.add('gloss', ball(0.026, 6, 4), '#14161a', { scale: [1.6, 0.4, 0.8], at: [-0.02, 0.12, 0] }); cloud(1.02, 1, 0.07, 0.7, 4); }
    if (t === 1) { const g = on(b, 0.72, -14, -0.03); g.add('gloss', lathe([[0.001, 0], [0.18, 0], [0.19, 0.04], [0.19, 0.2], [0.14, 0.26], [0.001, 0.27]], 16), '#f0e8d0'); g.add('gloss', cyl(0.193, 0.193, 0.05, 16), '#e8a01e', { at: [0, 0.1, 0] }); g.add('gloss', cyl(0.07, 0.07, 0.05, 10), '#e8281a', { at: [0, 0.29, 0] }); b.add('gloss', tube([P(0.78, 0, 0.03), P(0.7, 14, 0.05), P(0.66, 26, 0.12), P(0.72, 32, 0.13)], 0.022, 10, 5), '#23262e'); const w = on(b, 0.72, 32, 0.12); w.add('metal', cyl(0.02, 0.02, 0.36, 7), '#c9d2de', { rot: [0, 0, HALF], at: [0.14, 0, 0] }); w.add('gloss', box(0.1, 0.05, 0.05, 0.012), '#e8a01e'); w.add('metal', cyl(0.02, 0.06, 0.06, 10), b.trim, { rot: [0, 0, -HALF], at: [0.33, 0, 0] }); cloud(1.1, 32, 0.1, 0.6, 3); }
    if (t >= 2) { const s = t === 2 ? 1 : 0.62; for (const a of t === 2 ? [0] : [-41, 41]) { const g = on(b, 0.72, a, 0.07, { s }); g.add('metal', capsule(0.11, 0.18, 14), t === 2 ? '#e8501a' : '#c9d2de', { rot: [0, 0, HALF] }); g.add('metal', horn([[0.1, 0, 0], [0.22, 0, 0], [0.4, 0, 0]], (q) => 0.05 + 0.13 * q * q, (q) => 0.05 + 0.13 * q * q, 7, 14), '#8a93a2'); g.add('metal', torus(0.18, 0.02, 6, 20), b.trim, { rot: [0, 0, HALF], at: [0.4, 0, 0] }); g.add('glow', cyl(0.15, 0.15, 0.012, 14), '#a8ff2a', { rot: [0, 0, HALF], at: [0.395, 0, 0], k: 1.2 }); } }
    if (t === 2) { for (const a of [-34, 34]) { const g = on(b, 0.72, a, -0.03); g.add('gloss', capsule(0.1, 0.1, 12), '#f0e8d0', { at: [0, 0.1, 0] }); g.add('gloss', cyl(0.104, 0.104, 0.04, 12), '#2f8a2a', { at: [0, 0.1, 0] }); g.add('metal', cyl(0.035, 0.035, 0.05, 8), b.trim, { at: [0, 0.23, 0] }); } b.add('gloss', tube([P(0.7, -28, 0.1), P(0.6, 0, 0.18), P(0.7, 28, 0.1)], 0.02, 10, 5), '#23262e'); cloud(1.08, 0, 0.1, 0.5, 3); }
    if (t === 3) { const g = on(b, 0.72, 0, 0.09); g.add('gloss', fat([[-0.2, 0, 0], [0, 0.02, 0], [0.18, 0, 0], [0.32, -0.02, 0]], 0.15, 0.13, 8, 10), '#4f8a2a'); g.add('glass', ball(0.11, 10, 8), '#bfeaff', { scale: [1.1, 0.8, 1], at: [0.17, 0.05, 0] }); g.add('gloss', ball(0.075, 8, 6), '#1a2a3a', { at: [0.16, 0.04, 0] }); g.add('metal', cyl(0.02, 0.02, 0.1, 6), '#c9d2de', { at: [0, 0.15, 0] }); for (const s of [-1, 1]) g.add('metal', tube([[-0.1, -0.13, s * 0.13], [0.15, -0.13, s * 0.13], [0.24, -0.09, s * 0.13]], 0.012, 6, 4), b.trim);
      const r = b.sub(); for (let i = 0; i < 4; i++) r.add('gloss', box(0.36, 0.014, 0.065, 0), i % 2 ? '#e8281a' : '#f0f4fa', { at: [0.18, 0, 0], rot: [0.12, 0, 0], spin: i * HALF }); r.add('metal', cyl(0.04, 0.03, 0.04, 10), b.trim, {}); r.group.position.set(0.72, 0.295, 0); b.anim((q) => { r.group.rotation.y = q * 9; }); b.add('metal', tube([P(0.86, -46, 0.0), P(0.95, 0, -0.03), P(0.86, 46, 0.0)], 0.014, 10, 5), b.trim); }
  },
  'ca-noc'(b, t) {
    tray(b, 2, { r1: 0.76, color: '#1f5a7a', mat: 'gloss' }); each(5, -46, 46, (a, i) => b.add('glass', ball(0.035 + (i % 2) * 0.015, 7, 5), '#dff6ff', { at: P(0.66, a, 0.0) }));
    const fish = (parent, r, a, y, s, { sc = [1.1, 0.8, 0.95], spikes = 0, L = 0.2, c = '#e8b02a', cr = 0, lo = 0 } = {}) => { const g = on(parent, r, a, y, { s }); g.add('gloss', ball(0.5, lo ? 8 : 13, lo ? 6 : 9), c, { scale: sc }); g.add('gloss', ball(0.47, lo ? 7 : 11, lo ? 5 : 7), '#fffaf0', { scale: [sc[0], sc[1] * 0.9, sc[2]], at: [0.03, -0.09, 0] });
      if (!lo) for (let i = 0; i < 5; i++) g.add('gloss', ball(0.07, 5, 3), '#7a4a14', { scale: [1.2, 0.35, 1], at: [-0.3 + i * 0.13, sc[1] * 0.5 * Math.sqrt(max(0, 1 - ((-0.3 + i * 0.13) / 0.56) ** 2)) - 0.005, (i % 2 ? 0.1 : -0.1)] });
      for (const z of [-1, 1]) { g.add('gloss', ball(0.15, lo ? 6 : 9, lo ? 5 : 7), '#fff', { at: [0.4 * sc[0], 0.2 * sc[1] + 0.05, z * 0.27] }); g.add('gloss', ball(0.085, 6, 4), '#101014', { at: [0.4 * sc[0] + 0.09, 0.2 * sc[1] + 0.06, z * 0.31] }); const f = put(g, [0.02, -0.02, z * 0.45 * sc[2]], { yaw: z * 105, pitch: 10 }); f.add('gloss', leafG(0.34, 0.34, 0.04), '#ff7a1a'); }
      g.add('gloss', torus(0.085, 0.045, 4, 9), '#ff8a7a', { rot: [0, 0, HALF], scale: [1, 1, 1], at: [0.545 * sc[0], -0.04, 0] }); g.add('gloss', leafG(0.4, 0.5, 0.05), '#ff7a1a', { rot: [HALF, PI, 0], at: [-0.42 * sc[0], 0, 0] });
      const G = 2.39996; for (let i = 0; i < spikes; i++) { const yy = 1 - (i + 0.5) / spikes * 1.7, rr = Math.sqrt(max(0, 1 - yy * yy)), an = i * G, d = [cos(an) * rr, yy, sin(an) * rr]; if (d[0] > 0.72) continue; const p = [d[0] * 0.48 * sc[0], d[1] * 0.48 * sc[1], d[2] * 0.48 * sc[2]]; g.add('metal', spike([p, [p[0] + d[0] * L * 0.5, p[1] + d[1] * L * 0.5, p[2] + d[2] * L * 0.5], [p[0] + d[0] * L, p[1] + d[1] * L, p[2] + d[2] * L]], 0.05, 0.05, 1, 4), t === 3 ? b.trim : '#fff0b0'); }
      if (cr) crown(g, 0, sc[1] * 0.5 + 0.03, 0, 0.17, 6); return g; };
    const s = b.sub(); fish(s, 0.79, 0, 0.06, [0.42, 0.46, 0.5, 0.48][t], [{ sc: [1.25, 0.55, 0.75] }, { sc: [1.1, 0.75, 0.95], spikes: 22, L: 0.16 }, { sc: [1, 0.92, 1.12], spikes: 38, L: 0.2, c: '#9ac82a' }, { sc: [1, 0.88, 1.12], spikes: 44, L: 0.3, c: '#8a3ae8', cr: 1 }][t]);
    if (t === 1) fish(b, 0.74, -38, 0.0, 0.18, { sc: [1.2, 0.6, 0.8], lo: 1 }); if (t >= 2) for (const a of [-44, 44]) fish(b, 0.76, a, 0.02, 0.24, { sc: [1.1, 0.8, 0.9], spikes: 8, L: 0.18, lo: 1, c: t === 3 ? '#8a3ae8' : '#9ac82a' });
    b.anim((q, st) => { const m = min(5, +st.mem?.mem || (typeof st.mem === 'number' ? st.mem : 0) || 0), k = 1 + m * 0.035 + 0.012 * sin(q * 3); s.group.scale.setScalar(k); s.group.position.x = -0.79 * (k - 1); });
  },
  'xa-vuong'(b, t) {
    const H = tray(b, 3, { r1: 0.72, color: '#2a3a2c' }), C = ['#5f8a3a', '#3f9a3a', '#1f8a6a', '#5a2ab8'][t], D = '#122a18', D2 = ['#2f4a1c', '#1f5a24', '#0c4a3a', '#2a1260'][t], eyes = ['#ffd21f', '#ffd21f', '#ff5a2a', '#ff2a5a'][t];
    const q = []; for (let i = 0; i <= 20; i++) q.push(P(0.65 + 0.035 * sin(i * 1.1), -H + 6 + i * (2 * H - 12) / 20, 0.0)); b.add('gloss', horn(q, (k) => 0.05 + 0.05 * sin(PI * k), (k) => 0.05 + 0.05 * sin(PI * k), 18, 6), D2, { to: C });
    const neck = (a0, a1, y1, r1, s, main) => { b.add('gloss', horn([P(0.62, a0, 0.0), P(0.66, (a0 + a1) / 2, y1 * 0.75 + 0.05), P(r1 - 0.17, a1, y1 + 0.035), P(r1 - 0.02, a1, y1)], (k) => 0.06 * s / 0.2 * (1 - 0.3 * k), (k) => 0.06 * s / 0.2 * (1 - 0.3 * k), main ? 7 : 5, main ? 6 : 5), D2, { to: main && t === 3 ? '#ffd23f' : C, axis: 'r' }); snakeHead(on(b, r1 - 0.02, a1, y1, { s }), { c: C, d: D, eyes, lite: main ? 0 : 1, hood: main && t === 3 ? 0.8 : 0 }); };
    if (t === 0) { neck(-18, -24, 0.12, 0.92, 0.22, 1); neck(18, 24, 0.12, 0.92, 0.22, 1); }
    if (t === 1) { neck(-34, -44, 0.1, 0.92, 0.2, 0); neck(0, 0, 0.17, 0.94, 0.24, 1); neck(34, 44, 0.1, 0.92, 0.2, 0); }
    if (t === 2) { each(4, -66, 66, (a) => neck(a * 0.85, a, 0.03, 0.95, 0.17, 0)); each(3, -42, 42, (a, i) => neck(a * 0.7, a, i === 1 ? 0.22 : 0.18, 0.88, i === 1 ? 0.2 : 0.17, 0)); }
    if (t === 3) { each(5, -72, 72, (a, i) => (i === 2 ? 0 : neck(a * 0.86, a, 0.02, 0.95, 0.16, 0))); each(4, -56, 56, (a) => neck(a * 0.7, a, 0.18, 0.88, 0.155, 0)); neck(0, 0, 0.18, 0.96, 0.25, 1); crown(on(b, 0.98, 0, 0.255), 0, 0, 0, 0.06, 6); }
    if (t >= 1) each([0, 3, 5, 4][t], -50, 50, (a) => b.add('metal', cone(0.03, 0.09, 4), b.trim, { at: P(0.6, a, 0.11) }));
  },
  'vac-ngu-doc'(b, t) {
    const H = tray(b, 3, { r1: 0.78, color: '#2c3a34' }); const R0 = [0.24, 0.27, 0.28, 0.29][t], g = on(b, 0.78, 0, -0.02, { s: R0 / 0.28 }), BR = ['#5a6a4a', '#8a6a2a', '#3a6a5a', '#4a2a6a'][t];
    g.add('metal', lathe([[0.001, 0], [0.14, 0.01], [0.25, 0.07], [0.27, 0.14], [0.24, 0.21], [0.29, 0.235], [0.29, 0.255], [0.235, 0.25], [0.22, 0.2]], 18), BR); g.add('metal', torus(0.272, 0.016, 4, 18), b.trim, { at: [0, 0.14, 0] }); g.add('glow', cyl(0.235, 0.235, 0.02, 20), '#8fff1a', { at: [0, 0.215, 0], k: 1.05 });
    for (let i = 0; i < 6; i++) g.add('glow', ball(0.028 + (i % 3) * 0.014, 6, 4), i % 2 ? '#d8ff6a' : '#a8ff2a', { at: [cos(i * 2.4) * (0.05 + i * 0.022), 0.235, sin(i * 2.4) * (0.05 + i * 0.022)], k: 1.4 });
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; g.add('metal', spike([[cos(a) * 0.2, 0.08, sin(a) * 0.2], [cos(a) * 0.31, 0.03, sin(a) * 0.31], [cos(a) * 0.3, -0.1, sin(a) * 0.3]], 0.055, 0.055, 4, 6, 0.4), BR); }
    if (t !== 0) for (const s of [-1, 1]) g.add('metal', tube([[0, 0.2, s * 0.27], [0, 0.32, s * 0.34], [0, 0.26, s * 0.42], [0, 0.13, s * 0.3]], 0.026, 8, 6), b.trim); else g.add('metal', tube([[0, 0.2, 0.27], [0, 0.32, 0.34], [0, 0.26, 0.42], [0, 0.13, 0.3]], 0.026, 8, 6), BR);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; if (cos(a) > -0.5) b.add('glow', cone(0.045, 0.12, 5), i % 2 ? '#ff6a14' : '#ffb43a', { at: [0.78 + cos(a) * 0.16, -0.02, sin(a) * 0.16], k: 1.4 }); }
    const side1 = (a) => { const q = on(b, 0.7, a, -0.03); q.add('metal', lathe([[0.001, 0], [0.09, 0], [0.13, 0.07], [0.12, 0.13], [0.14, 0.145]], 8), BR); q.add('glow', cyl(0.11, 0.11, 0.012, 12), ['#ff4ad8', '#2ad8ff'][a > 0 ? 1 : 0], { at: [0, 0.13, 0], k: 1.1 }); };
    if (t === 0) each(4, -H + 14, H - 14, (a) => b.add('matte', rock(a, 0.1, [1, 0.6, 1.2], 0), '#5a5a4a', { at: P(0.68, a, -0.02) }));
    if (t >= 1) { side1(-52); side1(52); } if (t >= 2) { side1(-75); side1(75); }
    if (t >= 2) { // ngũ độc bám miệng vạc: hai rắn, bọ cạp, cóc, rết
      for (const s of [-1, 1]) { g.add('gloss', horn([[-0.1, 0.24, s * 0.26], [0.08, 0.3, s * 0.27], [0.24, 0.32, s * 0.2]], () => 0.034, () => 0.034, 4, 5), '#3f9a2c'); snakeHead(put(g, [0.24, 0.31, s * 0.2], { s: 0.15, yaw: s * 24 }), { lite: 1, eyes: '#ff3a5a' }); }
      const c2 = put(g, [0.31, 0.2, 0]); c2.add('gloss', ball(0.085, 9, 7), '#8a6a2a', { scale: [1, 0.75, 1.15] }); for (const s of [-1, 1]) eye(c2, 0.05, 0.065, s * 0.05, 0.028); // cóc
      for (const s of [-1, 1]) { const x = put(g, [0.18, 0.2, s * 0.3], { yaw: s * 40 }); for (let i = 0; i < 4; i++) x.add('gloss', ball(0.034, 5, 4), i % 2 ? '#c2181a' : '#ff9a2a', { at: [i * 0.05 - 0.02, -0.02 - i * 0.022, 0] }); } }
    if (t === 3) { // khói đầu lâu
      const k = put(g, [0.02, 0.36, 0], { s: 0.95 }); k.add('glow', ball(0.15, 9, 7), '#e8ffb8', { scale: [0.95, 0.95, 1], k: 0.9 }); k.add('glow', box(0.14, 0.09, 0.15, 0), '#d0ff8a', { at: [0.06, -0.11, 0], k: 0.9 }); for (const s of [-1, 1]) { k.add('gloss', ball(0.05, 7, 5), '#0a1a08', { at: [0.115, 0.03, s * 0.062] }); k.add('glow', ball(0.017, 6, 4), '#ff2a5a', { at: [0.158, 0.04, s * 0.064], k: 2.2 }); } for (let i = -1; i <= 1; i++) k.add('gloss', box(0.02, 0.07, 0.012), '#0a1a08', { at: [0.13, -0.135, i * 0.04] });
      for (const s of [-1, 1]) g.add('glow', horn([[0, 0.22, s * 0.12], [0.03, 0.32, s * 0.2], [-0.02, 0.4, s * 0.24], [0.02, 0.46, s * 0.18]], (q2) => 0.035 * sin(PI * min(1, q2 + 0.15)) + 0.004, (q2) => 0.035 * sin(PI * min(1, q2 + 0.15)) + 0.004, 7, 5), '#5ac81a', { k: 0.9 }); }
  },
};

// ═════════════ HIỆU ỨNG: đọc được trong 0,2 giây. Lửa: nổ, phun, xì. Độc: nhớt xanh, nanh, bọt, bào tử.
const UP = V(0, 1, 0), G0 = '#8fe03a', G1 = '#d8ff6a', FIRE = ['#fff6d8', '#ffb03a', '#b8320a'];
function H(fx, c) {
  const k = kit(fx), a = c.p.clone(), b = (c.q || c.foeP || fx.topPos(1 - c.side)).clone(), d = b.clone().sub(a); d.y = 0; const L = d.length(); L > 0.01 ? d.divideScalar(L) : d.set(1, 0, 0);
  const n = V(-d.z, 0, d.x), o = (p, x = 0, s = 0, y = 0) => V(p.x + d.x * x + n.x * s, p.y + y, p.z + d.z * x + n.z * s), r = (x, y) => k.r(x, y), m = o(b, -0.88, 0, 0.1);
  const rd = (y = 0.6) => { const an = r(TAU); return V(cos(an), r(y * 0.3, y), sin(an)); };
  return { fx, k, a, b, d, n, L, o, m, r, rd, side: c.side, foe: 1 - c.side,
    drops(p, q = 8, col = G0, v = 5, s = 0.4) { for (let i = 0; i < q; i++) k.q('drop', { p, s: r(s * 0.6, s * 1.2), c: col, v: rd(1.3).multiplyScalar(r(v * 0.5, v)), g: 12, dr: 1.4, life: r(0.45, 0.75), out: 0.7, bo: 1, h: 1.4 }); },
    bubbles(p, q = 6, col = G1, w = 1) { for (let i = 0; i < q; i++) k.q('bubble', { p: V(p.x + r(-w, w), p.y + r(-0.2, 0.5), p.z + r(-w, w)), s: r(0.3, 0.75), c: col, v: V(r(-0.4, 0.4), r(1.4, 3), r(-0.4, 0.4)), dr: 0.8, life: r(0.4, 0.75), d: r(0.18), s0: 0.3, h: 1.5, out: 0.8 }); },
    splat(p, s, col = G0, life = 0.8, dl = 0) { k.f('splat', { p, s, c: col, life, d: dl, r: [0.25, 1.2], rot: r(6), h: 1.1, add: 0.15, er: 0.9, out: 0.55, hot: 0.4 }); },
    boom(p, s, col = '#ffb03a', dl = 0) { k.q('burst', { p, s, d: dl, life: 0.13, in: 0, c: '#fff2c0', h: 2.3, add: 0.35, s0: 0.5, b: 2, rot: r(6) }); k.q('burst', { p, s: s * 1.35, d: dl + 0.02, life: 0.2, c: col, h: 1.7, add: 0.3, s0: 0.45, rot: r(6), b: 1.5 }); },
    smoke(p, q, col, s = 1.4, v = 2.2) { for (let i = 0; i < q; i++) fx.sprite('smoke', p, { size: s, life: 0.75, color: col, vel: rd(0.8).multiplyScalar(v), add: 0, alpha: 0.7 }); } };
}
/** Hàm trên và hàm dưới sập lại. */
const jaws = (h, p, s, col, col2, dur = 0.1) => {
  for (const y of [1, -1]) h.k.q(y > 0 ? 'jawU' : 'jawD', { p, s: [s, s * 0.8], c: col, life: dur + 0.36, in: 0.02, out: 0.6, h: 1.6, b: 1.8, u: (q, t) => { q.P.y += y * mix(s * 0.72, s * 0.24, E.in(cl(t / dur))); } });
  h.k.q('ringT', { p, s: s * 1.3, d: dur, life: 0.18, c: col2, h: 2, add: 0.7, s0: 0.4, b: 1 });
};
/** Hai nanh cắm từ trên xuống. */
const fangs = (h, p, s, col, sp = 0.5) => { for (const z of [-1, 1]) h.k.q('claw', { p: h.o(p, -0.25, z * sp, s * 0.85), s: [s * 0.5, s], Y: h.o(V(), 0.25, 0, -1).normalize(), c: col, life: 0.4, in: 0.02, er: 1, out: 0.45, h: 1.6, b: 1.4, u: (q, t) => { q.P.y -= s * 0.6 * E.in(cl(t / 0.08)); } }); };
/** Luồng phun hình nón từ mình tới đối thủ. */
const breath = (h, p0, col, col1, o = {}) => {
  const { k, r, d, n } = h, L = max(2.2, h.L), N = o.n || 12;
  for (let i = 0; i < N; i++) { const w = r(-0.5, 0.5); k.q(o.cell || 'flame', { p: p0, s: r(0.7, 1.2) * (o.s || 1), s0: 0.35, s1: 1.7, rot: r(6), spin: r(-3, 3), d: i * (o.gap ?? 0.018), life: r(0.32, 0.46), c: i % 3 ? col : col1, h: o.h || 1.7, add: o.add ?? 0.5, er: 0.9, out: 0.45, b: 1, a: o.a ?? 1, v: V(d.x + n.x * w, r(-0.04, 0.16), d.z + n.z * w).multiplyScalar(L / 0.36), dr: 0.6 }); }
};
/** Đàn ong lượn vòng cung sang chích. */
const bugs = (h, N, o = {}) => {
  const { k, r, fx } = h;
  for (let i = 0; i < N; i++) {
    const s = (i % 2 ? 1 : -1) * r(0.4, 1.5), y = r(0.5, 1.8), T = r(0.26, 0.38), d = i * 0.05, w = r(20, 40), p0 = h.a, P2 = V(), pos = (x, out) => { const q = fx.topPos(h.foe), e = sin(x * PI); out.lerpVectors(p0, q, x); out.y += 0.4 + e * y + sin(x * w) * 0.12; out.x += h.n.x * s * e; out.z += h.n.z * s * e; return out; };
    k.q('drop', { p: p0, s: [0.62, 0.95], Y: V(1, 0, 0), c: o.c || '#ffc21a', life: T, d, h: 1.9, b: 1.5, out: 0.95, in: 0.02, u: (q, t, x) => { pos(x, q.P); pos(min(1, x + 0.05), P2); q.Y.subVectors(P2, q.P); if (q.Y.lengthSq() < 1e-5) q.Y.copy(h.d); } });
    k.q('bar', { p: p0, s: [0.5, 0.17], c: '#1a1208', life: T, d, h: 1, b: 1.7, in: 0.02, out: 0.95, u: (q, t, x) => { pos(x, q.P); } });
    k.q('puff', { p: p0, s: 0.4, c: '#eaffff', a: 0.45, life: T, d, h: 1.2, b: 1.2, u: (q, t, x) => { pos(x, q.P); q.P.y += 0.3; q.ky = 0.3 + 0.7 * abs(sin(t * 90)); } });
    k.s({ f: (u, t, x, out) => pos(cl(x * 1.1 - (1 - u) * 0.3), out), w: 0.13, c: '#6a8a10', c1: G1, life: T, d, h: 1.8, wf: (u) => u });
    k.q('star4', { p: h.b, s: 0.9, d: d + T, life: 0.1, c: G1, h: 2.4, add: 0.7, b: 1.8, rot: r(6), u: (q) => { q.P.x += h.d.x * -0.6 + s * 0.25 * h.n.x; q.P.y += 0.3; q.P.z += h.d.z * -0.6 + s * 0.25 * h.n.z; } });
  }
};

/** Không món nào được cao quá mặt lõi hay thò quá mép: phần vượt nén lại, chỗ thấp giữ nguyên. Nhóm con tự quay (có đặt vị trí riêng) thì bỏ qua. */
const YM = 0.31, RM = 1.145;
function fit(b) {
  const L = [b, ...b.subs.filter((q) => q.group.position.lengthSq() < 1e-6)].flatMap((q) => Object.values(q.bins).flat()); let ym = 0, rm = 0;
  for (const g of L) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 3) { ym = max(ym, p[i + 1]); rm = max(rm, hypot(p[i], p[i + 2])); } }
  const ky = ym > YM ? (YM - 0.1) / (ym - 0.1) : 1, kr = rm > RM ? (RM - 0.9) / (rm - 0.9) : 1; if (ky === 1 && kr === 1) return;
  for (const g of L) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 3) { if (p[i + 1] > 0.1) p[i + 1] = 0.1 + (p[i + 1] - 0.1) * ky; const q = hypot(p[i], p[i + 2]); if (q > 0.9) { const m = (0.9 + (q - 0.9) * kr) / q; p[i] *= m; p[i + 2] *= m; } } }
}
for (const [id, f] of Object.entries(build)) build[id] = (b, t) => { f(b, t); fit(b); };

const sig = {
  // ───── LỬA
  'lighter'(fx, c) { const { k, m, d } = H(fx, c); fx.sparks({ p: m, n: 7, dir: d, cone: 40, speed: [4, 9], colors: FIRE, size: 0.05 }); k.q('flame', { p: V(m.x, m.y + 0.6, m.z), s: [0.6, 0.95], life: 0.24, s0: 0.2, e: 'back', h: 1.6, b: 1.2 }); },
  'gas-flash'(fx, c) { // luồng ga xanh hút về một điểm rồi bùng quả cầu lửa
    const h = H(fx, c), { k, b, r } = h;
    for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; k.s({ f: (u, t, x, out) => { const q = (1 - x) * 2.6 * (0.4 + u * 0.6), w = an + (1 - x) * 2.2 * u; out.set(b.x + cos(w) * q, b.y + 0.3, b.z + sin(w) * q); }, w: 0.22, c: '#1a6aff', c1: '#bfe6ff', life: 0.13, h: 2.4 }); }
    k.after(0.11, () => {
      h.boom(b, 4.4, '#ff6a14'); k.q('ringT', { p: b, s: 5.6, n: UP, life: 0.3, s0: 0.2, c: '#5aa8ff', h: 2.2, add: 0.8 });
      for (let i = 0; i < 9; i++) k.q('flame', { p: b, s: r(0.9, 1.6), rot: r(-0.5, 0.5), v: h.rd(1.2).multiplyScalar(r(3, 6)), dr: 3, life: r(0.35, 0.55), er: 1, out: 0.35, h: 1.6, b: 1 });
      fx.light(b, { color: '#ff8a2a', r: 6, k: 2, life: 0.35 }); fx.floor('scorch', b, { r: 1.8, life: 1.4 }); fx.shake(0.12, 0.2);
    });
  },
  'gas-boom'(fx, c) { // vỏ bình văng, cột lửa dựng, vòng ép
    const h = H(fx, c), { k, b, r } = h; h.boom(b, 6, '#ff5a14'); fx.wave(b, { k: 1.3, r: 6 }); fx.shake(0.18, 0.3); fx.stop(0.05); fx.light(b, { color: '#ffa03a', r: 7, k: 2.2, life: 0.4 }); fx.ring(b, { r0: 0.6, r1: 4.6, color: '#ffb03a', life: 0.35, width: 0.4 });
    for (let i = 0; i < 8; i++) k.q('flame', { p: V(b.x + r(-0.7, 0.7), b.y + 0.3 + i * 0.28, b.z + r(-0.7, 0.7)), s: [1.9 - i * 0.12, 2.2], d: i * 0.018, life: 0.5, s0: 0.3, er: 1, out: 0.4, v: V(0, 3.4, 0), h: 1.5, b: 1.4 });
    for (let i = 0; i < 7; i++) k.q('shardA', { p: b, s: r(0.4, 0.8), c: '#e8501a', tum: r(8, 16), v: h.rd(1.4).multiplyScalar(r(6, 11)), g: 14, life: 0.8, out: 0.8, bo: 1 });
    h.smoke(b, 4, '#4a4240', 1.7); fx.sparks({ p: b, n: 26, dir: UP, cone: 80, speed: [8, 18], colors: FIRE });
  },
  'grill'(fx, c) { // vân vỉ nướng in lên điểm chạm, mỡ xèo
    const { k, m } = H(fx, c); for (let i = 0; i < 4; i++) k.q('bar', { p: V(m.x + (i - 1.5) * 0.42, m.y + 0.5 - (i - 1.5) * 0.38, m.z), s: [0.22, 1.7], rot: 0.75, life: 0.34, c: '#ff6a14', h: 2.2, b: 1.6, in: 0.03, er: 0.8 });
    fx.sprite('smoke', V(m.x, m.y + 0.6, m.z), { size: 0.9, life: 0.5, color: '#d8cfc4', vel: V(0, 2.4, 0), add: 0, alpha: 0.5 }); fx.sparks({ p: m, n: 8, dir: UP, cone: 50, speed: [3, 8], colors: FIRE, size: 0.05 });
  },
  'skewer'(fx, c) { // que xiên phóng thẳng xuyên qua, ba miếng thịt lóc xóc
    const { k, b, o, d } = H(fx, c), Y = d.clone(), go = (t) => 1.8 * E.out(cl(t / 0.1)); k.q('needle', { p: o(b, -1.6, 0, 0.4), s: [0.3, 3.4], Y, life: 0.3, c: '#fff0c8', h: 2.2, b: 1.4, in: 0.02, u: (q, t) => { q.P.addScaledVector(Y, go(t)); } });
    ['#c2501c', '#3fa02a', '#e8301a'].forEach((q, i) => k.q('tile', { p: o(b, -1.4, 0, 0.45), s: 0.5, c: q, life: 0.34, h: 1.3, b: 1.8, rot: i, u: (z, t) => { z.P.addScaledVector(Y, -i * 0.5 + go(t)); } })); k.q('star4', { p: o(b, 0.3, 0, 0.4), s: 1.8, d: 0.07, life: 0.12, c: '#ffd27a', h: 2.4, add: 0.7, b: 1.6 });
  },
  'chili'(fx, c) { // trái ớt loé trên đầu, hơi cay phụt sang
    const h = H(fx, c); breath(h, h.o(h.a, 0.8, 0, 0.4), '#ff3a14', '#ffd23f', { n: 7, s: 0.62 }); h.k.q('fang', { p: V(h.a.x, h.a.y + 1.3, h.a.z), fol: h.side, s: [0.75, 1.5], rot: 2.6, c: '#ff2a14', life: 0.36, s0: 0.3, e: 'back', h: 1.8, b: 1.4 });
  },
  'kettle'(fx, c) { // còi hơi: hai tia trắng xì ra hai bên
    const { k, a, side } = H(fx, c); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) k.q('steam', { p: V(a.x, a.y + 0.9, a.z), fol: side, s: [0.8, 1.5], rot: -s * 1.2, d: i * 0.1, life: 0.35, h: 1.1, a: 0.85, b: 1, er: 0.8, u: (q, t, x) => { q.P.x += s * (0.5 + 1.4 * E.out(x)); q.P.y += 0.3 * x; } });
  },
  'pressure'(fx, c) { // nắp bay, luồng hơi trắng nóng đập thẳng đối thủ
    const h = H(fx, c), { k, a, b } = h; breath(h, h.o(a, 0.8, 0, 0.35), '#ffffff', '#ffe0b0', { cell: 'puff', n: 13, s: 1.15, h: 1.25, add: 0.15, a: 0.9, gap: 0.012 });
    k.q('lid', { p: V(a.x, a.y + 0.9, a.z), fol: h.side, s: 1.5, life: 0.6, b: 1.4, u: (q, t, x) => { q.P.y += 9 * x * (1 - x); q.rr = x * 7; } }); k.after(0.14, () => { k.q('burst', { p: b, s: 3, life: 0.14, c: '#fff0d8', h: 2, add: 0.4, b: 1.8 }); fx.wave(b, { k: 0.8, r: 4 }); fx.shake(0.09, 0.15); });
  },
  'coal'(fx, c) { // than văng, khói đen phụt khỏi ống khói
    const { k, a, r } = H(fx, c); for (let i = 0; i < 5; i++) k.q(i % 2 ? 'stoneA' : 'stoneB', { p: a, s: r(0.25, 0.42), c: '#3a3230', tum: 9, v: V(r(-2, 2), r(4, 6), r(-2, 2)), g: 14, life: 0.55, out: 0.8 });
    fx.sprite('smoke', V(a.x, a.y + 1, a.z), { size: 1.2, life: 0.6, color: '#2f2b2a', vel: V(0, 2.6, 0), add: 0 }); fx.sparks({ p: a, n: 10, dir: UP, cone: 40, speed: [5, 11], colors: FIRE });
  },
  'train'(fx, c) { // hai vệt ray nóng xuyên qua, đèn pha loé, khói đen
    const { k, b, o, m, d } = H(fx, c); for (const s of [-0.5, 0.5]) k.s({ f: (u, t, x, out) => out.copy(o(b, -3.4 + u * 4.8, s, 0.05)), w: 0.26, c: '#8a93a2', c1: '#ffe0a0', life: 0.3, hd: (x) => cl(x * 4), tl: (x) => sm(0.3, 1, x), h: 2 }); k.q('soft', { p: o(b, -1, 0, 0.4), s: 3.2, life: 0.16, c: '#ffe8a0', h: 2.2, add: 0.8, b: 1.6 });
    for (let i = 0; i < 3; i++) fx.sprite('smoke', o(b, -1.4 - i * 0.5, 0, 0.8 + i * 0.2), { size: 0.9 + i * 0.2, life: 0.55, color: '#3a3634', vel: V(0, 2.4, 0), delay: i * 0.03, add: 0 }); fx.sparks({ p: m, dir: d, n: 14, cone: 26, speed: [8, 18], colors: FIRE }); fx.shake(0.09, 0.15);
  },
  'fox-tail'(fx, c) { // một dải đuôi lửa quất cong chữ S sang đối thủ
    const { k, a, b, n, r } = H(fx, c), s = r(1) < 0.5 ? -1 : 1;
    for (let j = 0; j < 2; j++) k.s({ f: (u, t, x, out) => { const e = E.out(cl(x * 2)); out.lerpVectors(a, b, u * e * 1.08); out.addScaledVector(n, sin(u * PI) * 1.5 * s * (1 - x * 1.4) + sin(u * 7 - x * 9) * 0.16); out.y += 0.4 + sin(u * PI) * 0.8; }, w: j ? 0.42 : 1.05, st: j ? 0 : 3, c: j ? '#ffb03a' : '#ff4a10', c1: '#fff0d0', life: 0.42, h: j ? 1.4 : 1.7, wf: (u) => sin(PI * min(1, 0.12 + u * 0.85)) });
    k.q('flame', { p: b, s: 1.3, d: 0.14, life: 0.3, h: 1.6, b: 1.4, er: 1, out: 0.4 });
  },
  'eruption'(fx, c) { // cột dung nham vọt lên ở mình, bom lửa rơi vào đối thủ
    const { k, a, b, r, side } = H(fx, c); for (let i = 0; i < 6; i++) k.q('flame', { p: V(a.x + r(-0.4, 0.4), a.y + 0.6 + i * 0.35, a.z + r(-0.4, 0.4)), fol: side, s: [1.5 - i * 0.12, 1.9], d: i * 0.02, life: 0.5, s0: 0.25, er: 1, out: 0.45, v: V(0, 3, 0), h: 1.6, b: 1.2 });
    for (let i = 0; i < 6; i++) {
      const p1 = V(b.x + r(-1, 1), b.y + 0.1, b.z + r(-1, 1)), T = r(0.32, 0.46), y = r(2.4, 3.8), f = (x, out) => { out.lerpVectors(a, p1, x); out.y += 0.8 + sin(x * PI) * y - 0.8 * x; return out; };
      k.q('stoneA', { p: a, s: r(0.4, 0.75), c: '#ff7a3a', life: T, d: i * 0.03, h: 1.7, b: 1.2, spin: 9, out: 0.95, u: (q, t, x) => { f(x, q.P); } }); k.s({ f: (u, t, x, out) => f(cl(x - (1 - u) * 0.3), out), w: 0.34, c: '#a8200a', c1: '#ffd060', life: T, d: i * 0.03, h: 1.8, wf: (u) => u }); k.q('burst', { p: p1, s: 1.5, d: i * 0.03 + T, life: 0.12, c: '#ff8a2a', h: 2, add: 0.4, b: 1.6 });
    }
    k.f('crack', { p: b, s: 4.4, r: [0.2, 1], d: 0.36, life: 0.8, c: '#ff5a14', h: 2.4, add: 0.8 }); fx.light(a, { color: '#ff6a1a', r: 6, k: 1.8, life: 0.6 }); fx.shake(0.14, 0.4);
  },
  'sunflare'(fx, c) { // quầng nắng loé dưới chân mình, đốm cháy bên kia
    const { k, a, b, side } = H(fx, c); k.q('burst', { p: V(a.x, a.y + 0.2, a.z), fol: side, s: 4, life: 0.5, c: '#ffb02a', h: 1.1, add: 0.8, a: 0.55, s0: 0.6, spin: 1.2, b: -0.4 }); k.f('ringT', { p: a, fol: side, s: 4.6, c: '#ffd27a', life: 0.5, h: 1.6, r: [0.2, 1] }); k.q('flame', { p: b, s: 1.1, life: 0.35, d: 0.1, h: 1.5, b: 1.3, er: 1, out: 0.4 });
  },
  'sunburst'(fx, c) { // mặt trời nổi trên đầu đối thủ, tia đâm tứ phía
    const h = H(fx, c), { k, b } = h, p = V(b.x, b.y + 0.9, b.z); k.q('soft', { p, s: 5, life: 0.4, c: '#ff8a1a', h: 1.8, add: 0.8, b: 1.4 }); h.boom(p, 4.6, '#ffa01a');
    for (let i = 0; i < 12; i++) { const an = i / 12 * TAU; k.q('needle', { p, s: [0.34, i % 2 ? 2 : 3], Y: V(cos(an), 0.15, sin(an)).normalize(), life: 0.38, d: 0.04, c: i % 2 ? '#ff8a1a' : '#ffe08a', h: 2, add: 0.8, s0: 0.3, b: 1.2, u: (q, t, x) => { q.P.addScaledVector(q.Y, 1.1 + 1.1 * E.out(x)); } }); }
    fx.light(b, { color: '#ffc04a', r: 8, k: 2.4, life: 0.5 }); fx.shake(0.12, 0.25);
  },
  'incense'(fx, c) { // hai sợi khói mỏng xoắn lên từ mình
    const { k, b, side } = H(fx, c); for (let j = 0; j < 2; j++) k.s({ f: (u, t, x, out) => { const an = u * 8 + j * PI - t * 3, q = 0.35 + u * 0.55, p = fx.topPos(side); out.set(p.x + cos(an) * q, p.y + 0.5 + u * 2.1 * E.out(x), p.z + sin(an) * q); }, w: 0.24, st: 3, c: '#d8c8b8', c1: '#fff0e0', a: 0.75, life: 0.85, h: 0.9 }); k.q('soft', { p: b, s: 1.4, life: 0.3, c: '#ff6a14', h: 1.6, add: 0.8, b: 1.2 });
  },
  'dragon-breath'(fx, c) { // luồng lửa hình nón đặc, có lõi vàng
    const h = H(fx, c); breath(h, h.o(h.a, 0.9, 0, 0.35), '#ff5a14', '#ffd23f', { n: 18, s: 1.25, gap: 0.013 }); fx.light(h.b, { color: '#ff7a1f', r: 5, k: 1.6, life: 0.4 }); fx.floor('fire', h.b, { r: 2, color: '#ff6a1f', life: 0.7 });
  },
  // ───── ĐỘC
  'viper'(fx, c) { // hai nanh cắm phập, nọc bắn
    const h = H(fx, c); fangs(h, h.m, 1.7, '#f4ffd0', 0.42); h.k.after(0.08, () => { h.drops(h.m, 6, G0, 4.5, 0.36); h.k.q('ringT', { p: h.m, s: 1.8, life: 0.18, c: '#9dff2a', h: 2, add: 0.7, b: 1.2, s0: 0.3 }); });
  },
  'slime'(fx, c) { // vệt nhớt trườn trên sàn sang đối thủ
    const h = H(fx, c), { a, b, o, k, L } = h; for (let i = 0; i < 4; i++) k.f('splat', { p: o(a, L * (0.2 + i * 0.27), sin(i * 2) * 0.3), s: 1.1 + i * 0.32, d: i * 0.045, c: i % 2 ? '#7ad82a' : '#a8f04a', life: 0.7, rot: i * 2, r: [0.3, 1.2], h: 0.95, add: 0.1, er: 0.9, out: 0.5, hot: 0.3 }); h.bubbles(b, 4, G1, 0.7);
  },
  'slime-wave'(fx, c) { // khối nhớt trùm lên đối thủ rồi vỡ
    const h = H(fx, c), { k, b, foe } = h; h.splat(b, 6, '#8fe03a', 1.1); k.q('bubble', { p: V(b.x, b.y + 0.5, b.z), fol: foe, s: 3.4, c: '#9df04a', life: 0.5, h: 1.4, b: 1.2, s0: 0.3, e: 'el', out: 0.85 }); h.drops(b, 14, G0, 8, 0.5); fx.wave(b, { k: 0.9, r: 5 });
  },
  'leaf-grow'(fx, c) { // vòng lá đâm lên quanh chân đối thủ
    const { k, b } = H(fx, c); for (let i = 0; i < 5; i++) { const an = i / 5 * TAU + 0.4; k.q('leaf', { p: V(b.x + cos(an) * 0.95, b.y - 0.1, b.z + sin(an) * 0.95), s: [0.5, 1.1], Y: V(cos(an) * 0.5, 1, sin(an) * 0.5), d: i * 0.03, life: 0.5, s0: 0.1, e: 'back', c: '#a8f04a', h: 1.3, b: 1, out: 0.65 }); }
  },
  'bloom'(fx, c) { // hoa vàng xanh nở bung quanh đối thủ
    const h = H(fx, c), { k, b } = h, p = V(b.x, b.y + 0.7, b.z); for (let j = 0; j < 2; j++) for (let i = 0; i < 7; i++) { const an = i / 7 * TAU + j * 0.45; k.q('drop', { p, s: [1.35 - j * 0.35, 1.7 - j * 0.5], Y: V(-cos(an), -0.1 - j * 0.3, -sin(an)).normalize(), d: j * 0.06, life: 0.75, s0: 0.1, e: 'back', c: j ? '#fff07a' : '#ffc81a', h: 1.7, b: 1, out: 0.6, u: (q) => { q.P.addScaledVector(q.Y, -(1.25 - j * 0.5)); } }); }
    k.q('soft', { p, s: 1.3, life: 0.75, c: '#8fff2a', h: 2, add: 0.6, b: 1.6 }); h.boom(p, 2.2, '#c8ff3a', 0.05); h.splat(b, 5.4, '#a8f03a', 1); fx.light(b, { color: '#b0ff3a', r: 6, k: 1.8, life: 0.5 }); fx.shake(0.1, 0.2);
  },
  'snake-wine'(fx, c) { // bóng rắn vàng xanh cuộn quanh đối thủ siết lại
    const h = H(fx, c), { k, b, foe } = h; k.s({ f: (u, t, x, out) => { const p = fx.topPos(foe), an = u * 11 - t * 3, q = mix(2.1, 1.1, E.out(x)); out.set(p.x + cos(an) * q, p.y - 0.5 + u * 1.7, p.z + sin(an) * q); }, w: 0.4, st: 1, fr: 60, c: '#5a9a1a', c1: '#e8ff6a', life: 0.85, hd: (x) => cl(x * 3), h: 1.4, wf: (u) => 0.4 + 0.6 * sin(PI * u) }); h.bubbles(b, 6, '#ffd86a', 0.9);
  },
  'brew'(fx, c) { // hơi thuốc xanh bốc từ ấm
    const h = H(fx, c), { k, a, side } = h; for (let i = 0; i < 3; i++) k.q('steam', { p: V(a.x + (i - 1) * 0.6, a.y + 0.7, a.z), s: [0.9, 1.4], fol: side, d: i * 0.06, life: 0.55, c: '#b8ff7a', h: 1.1, a: 0.85, v: V(0, 1.8, 0), er: 0.8, out: 0.35, b: 1 }); h.drops(h.b, 4, G0, 3.5, 0.34);
  },
  'swamp'(fx, c) { // vũng lầy loang dưới chân, bọt sủi
    const h = H(fx, c), { k, b } = h; k.f('splat', { p: b, s: 4.4, c: '#4a7a1c', life: 1.1, r: [0.2, 1.3], h: 0.9, add: 0, er: 0.9, out: 0.55, hot: 0.2, spin: 0.5 }); h.bubbles(V(b.x, b.y - 0.4, b.z), 7, '#a8d84a', 1.3);
  },
  'scorpion'(fx, c) { // đuôi cong vụt qua đầu chích xuống
    const h = H(fx, c), { k, m, o } = h; k.s({ f: (u, t, x, out) => { const an = PI * 0.95 - u * PI * 0.95; out.copy(o(m, cos(an) - 0.6, 0, 0.2 + sin(an) * 1.4)); }, w: 0.34, st: 1, fr: 46, c: '#8a5a1a', c1: '#d8ff5a', life: 0.28, hd: (x) => cl(x * 5), h: 1.5, out: 0.5 }); k.q('star4', { p: m, s: 1.2, d: 0.06, life: 0.12, c: G1, h: 2.4, add: 0.7, b: 1.7 });
  },
  'venom-pop'(fx, c) { // ngòi cắm phập, độc phồng thành bong bóng rồi nổ xanh
    const h = H(fx, c), { k, b } = h, p = V(b.x, b.y + 0.5, b.z); k.q('needle', { p: V(p.x, p.y + 2.4, p.z), s: [0.6, 3], Y: UP.clone(), life: 0.18, c: '#e8ff9a', h: 2.6, b: 1.8, in: 0.02, u: (q, t) => { q.P.y -= 1.8 * E.in(cl(t / 0.07)); } }); k.q('bubble', { p, s: 3, d: 0.05, life: 0.14, s0: 0.3, c: '#b0ff3a', h: 1.7, b: 1.4, out: 0.95 });
    k.after(0.17, () => { k.q('burst', { p, s: 5, life: 0.18, in: 0, c: '#b8ff3a', h: 1.9, add: 0.3, s0: 0.4, b: 1.9 }); h.splat(b, 5, '#8fe03a', 1); h.drops(p, 15, '#a8ff3a', 9, 0.55); fx.light(b, { color: '#9dff2a', r: 6, k: 2, life: 0.35 }); fx.shake(0.13, 0.22); fx.wave(b, { k: 0.8, r: 4 }); });
  },
  'chomp'(fx, c) { const h = H(fx, c); jaws(h, V(h.b.x, h.b.y + 0.5, h.b.z), 2.7, '#a8e84a', '#ff4a6a'); h.k.after(0.1, () => { h.drops(h.m, 6, G0, 5, 0.4); fx.shake(0.07, 0.12); }); },
  'swallow'(fx, c) { // hàm khổng lồ nuốt trọn: tối sân, sập, khựng, lá bay
    const h = H(fx, c), { k, b, r } = h, p = V(b.x, b.y + 0.6, b.z); fx.dim(0.55, 0.7); jaws(h, p, 6.4, '#8fe03a', '#ff2a5a', 0.16);
    k.after(0.16, () => {
      fx.stop(0.1); fx.shake(0.28, 0.4); fx.wave(b, { k: 1.6, r: 7 }); h.boom(p, 5.4, '#ff3a6a'); h.splat(b, 7, '#8fe03a', 1.2); h.drops(p, 22, '#b0ff3a', 11, 0.7);
      for (let i = 0; i < 10; i++) k.q('leaf', { p, s: [0.6, 1.3], tum: r(5, 12), v: h.rd(1.4).multiplyScalar(r(5, 10)), g: 6, dr: 1.6, life: 0.95, c: i % 2 ? '#ff6a9a' : '#a8f04a', h: 1.3 }); fx.light(b, { color: '#c8ff4a', r: 8, k: 2.6, life: 0.6 });
    });
  },
  'barrel'(fx, c) { // thùng văng tới, nắp bay, sóng nhớt phát sáng
    const h = H(fx, c), { k, a, b } = h, p = V(b.x, b.y + 0.4, b.z); k.s({ f: (u, t, x, out) => { const z = cl(x - (1 - u) * 0.4); out.lerpVectors(a, p, z); out.y += 0.5 + sin(z * PI) * 1.4; }, w: 0.7, c: '#4a8a10', c1: '#d8ff6a', life: 0.16, wf: (u) => u, h: 1.8 });
    k.after(0.13, () => { h.boom(p, 5.2, '#8fe03a'); k.q('lid', { p, s: 1.6, v: V(2, 9, 1), g: 18, spin: 9, life: 0.8, c: '#ffd21f', b: 1.2 }); h.splat(b, 6, '#8fe03a', 1.2); h.drops(p, 16, '#b0ff3a', 9, 0.6); fx.ring(b, { r0: 0.6, r1: 4.6, color: '#b0ff3a', life: 0.36, width: 0.36 }); fx.shake(0.17, 0.3); fx.stop(0.04); fx.wave(b, { k: 1.2, r: 6 }); fx.light(b, { color: '#a8ff2a', r: 7, k: 2.2, life: 0.4 }); h.smoke(p, 3, '#5a6a3a', 1.6); });
  },
  'meltdown'(fx, c) { // ba nhịp vòng xanh dồn dập rồi cột sáng độc
    const h = H(fx, c), { k, b } = h; sig.barrel(fx, c); for (let i = 0; i < 3; i++) k.f('ringT', { p: b, s: 7.5, c: '#c8ff3a', d: 0.1 + i * 0.12, life: 0.4, r: [0.1, 1], h: 2.4, add: 0.8 });
    k.after(0.3, () => { fx.dim(0.4, 0.5); for (let i = 0; i < 3; i++) k.q('soft', { p: V(b.x, b.y + 1 + i * 1.6, b.z), s: [2.6, 4.4], life: 0.5, c: '#9dff2a', h: 1.8, add: 0.9, b: 0.8 }); h.bubbles(b, 14, '#e8ff9a', 1.6); fx.shake(0.22, 0.4); });
  },
  'acid'(fx, c) { // vệt axit tạt ngang, sàn sủi lỗ chỗ
    const h = H(fx, c), { k, b, o, r } = h; k.s({ f: (u, t, x, out) => out.copy(o(b, -1.1 + sin(u * PI) * 0.7, (u - 0.5) * 2.6, 0.5 - (u - 0.5) * 0.7)), w: 0.75, st: 3, c: '#6ad81a', c1: '#f0ffa0', life: 0.34, hd: (x) => cl(x * 4), h: 1.9, wf: (u) => sin(PI * u) });
    for (let i = 0; i < 3; i++) h.splat(o(b, r(-1, 0.6), (i - 1) * 0.9), r(1, 1.7), '#b8f03a', 0.7, 0.06 + i * 0.03); h.bubbles(b, 7, '#f0ffb0', 1);
  },
  'wasp'(fx, c) { bugs(H(fx, c), 1); },
  'queen-bee'(fx, c) { // ong chúa lao thẳng như mũi thương
    const h = H(fx, c), { k, a, b } = h; bugs(h, 3, { c: '#c86aff' }); const Y = h.d.clone(); k.q('needle', { p: a, s: [0.8, 3], Y, life: 0.24, c: '#ffd23f', h: 2.6, b: 1.8, u: (q, t, x) => { q.P.lerpVectors(a, b, E.in(x)); q.P.y += 0.5; } });
    k.after(0.22, () => { h.boom(b, 3.8, '#ffc21a'); h.drops(b, 9, G0, 7, 0.45); fx.shake(0.12, 0.2); fx.light(b, { color: '#ffd23f', r: 5, k: 1.8, life: 0.3 }); });
  },
  'swarm'(fx, c) { bugs(H(fx, c), 7); },
  'syringe'(fx, c) { // kim dài đâm chếch, thuốc chạy theo kim vào trong rồi phồng
    const { k, b, o, d } = H(fx, c), Y = d.clone().addScaledVector(UP, -0.35).normalize(), p = o(b, -1.7, 0, 1.0); k.q('needle', { p, s: [0.24, 2.4], Y, life: 0.32, c: '#eef6ff', h: 2, b: 1.6, in: 0.02, u: (q, t) => { q.P.addScaledVector(Y, 0.8 * E.out(cl(t / 0.07))); } });
    k.s({ f: (u, t, x, out) => { out.copy(p).addScaledVector(Y, -1.1 + u * 2.6); }, w: 0.34, c: '#6ad81a', c1: '#e8ff9a', life: 0.3, d: 0.05, hd: (x) => cl(x * 2.4), tl: (x) => sm(0.4, 1, x), h: 2.2 }); k.q('bubble', { p: V(b.x, b.y + 0.4, b.z), s: 1.5, d: 0.14, life: 0.26, s0: 0.2, c: '#b0ff3a', h: 1.7, b: 1.2 });
  },
  'parasite'(fx, c) { // con trùng uốn éo nhảy sang
    const h = H(fx, c), { k, a, b } = h, T = 0.32; k.s({ f: (u, t, x, out) => { const z = cl(x * 1.25 - (1 - u) * 0.25); out.lerpVectors(a, b, z); out.y += 0.4 + sin(z * PI) * 1.2 + sin(u * 9 + t * 40) * 0.09; }, w: 0.34, st: 1, fr: 50, c: '#a84a8a', c1: '#ffd0e0', life: T, h: 1.4, wf: (u) => 0.5 + 0.5 * u }); k.after(T * 0.85, () => h.drops(b, 5, '#a8ff3a', 4, 0.34));
  },
  'spores'(fx, c) { // bào tử hồng xanh phụt thành mây, đốm sáng bay
    const h = H(fx, c), { k, m, r } = h; for (let i = 0; i < 9; i++) k.q('puff', { p: m, s: r(0.4, 0.9), s0: 0.3, s1: 1.4, c: i % 3 ? '#c8f06a' : '#ff8ab0', v: h.rd(1).multiplyScalar(r(1.5, 4)), dr: 3, life: r(0.5, 0.8), a: 0.75, h: 1.1, b: 1, out: 0.4 });
    for (let i = 0; i < 6; i++) k.q('star4', { p: m, s: r(0.2, 0.4), v: h.rd(1.4).multiplyScalar(r(2, 4)), dr: 2, life: 0.7, d: r(0.1), c: '#f4ffa0', h: 2.2, add: 0.7, b: 1.2 });
  },
  'centipede'(fx, c) { // hàng chân cắm chạy dài qua người đối thủ
    const { k, b, o } = H(fx, c); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.q('claw', { p: o(b, -1.2 + i * 0.42, s * 0.55, 0.9), s: [0.34, 0.95], Y: o(V(), -0.1, s * 0.5, 1).normalize(), d: i * 0.03, life: 0.26, c: '#ffb04a', h: 1.7, b: 1.4, in: 0.02, u: (q, t) => { q.P.y -= 0.55 * E.in(cl(t / 0.06)); } });
    k.s({ f: (u, t, x, out) => out.copy(o(b, -1.4 + u * 2.6, sin(u * 8 + t * 20) * 0.14, 0.75)), w: 0.36, st: 1, fr: 44, c: '#8a2a14', c1: '#d8ff5a', life: 0.36, hd: (x) => cl(x * 2.6), h: 1.4 });
  },
  'spray'(fx, c) { const h = H(fx, c); breath(h, h.o(h.a, 0.8, 0, 0.4), '#a8e85a', '#e8ffb0', { cell: 'puff', n: 14, s: 1.1, h: 1.1, add: 0.1, a: 0.8, gap: 0.016 }); h.drops(h.b, 4, G0, 3, 0.3); },
  'spray-fire'(fx, c) { // khói xanh bén lửa: xanh ở gốc, bùng cam ở ngọn
    const h = H(fx, c), { k, b } = h; breath(h, h.o(h.a, 0.8, 0, 0.4), '#a8e85a', '#e8ffb0', { cell: 'puff', n: 8, s: 1, h: 1.1, add: 0.1, a: 0.8, gap: 0.014 }); k.after(0.12, () => { breath(h, h.o(h.a, 1, 0, 0.4), '#ff6a14', '#c8ff3a', { n: 12, s: 1.2, gap: 0.01 }); });
    k.after(0.26, () => { h.boom(b, 3.8, '#a8f03a'); fx.light(b, { color: '#ffb03a', r: 6, k: 1.8, life: 0.35 }); fx.shake(0.1, 0.18); });
  },
  'puffer'(fx, c) { // mình phồng tròn, gai xoè quanh
    const { k, a, side } = H(fx, c), p = V(a.x, a.y + 0.2, a.z); k.q('bubble', { p, fol: side, s: 3.1, life: 0.36, s0: 0.45, e: 'back', c: '#d8f06a', h: 1.2, a: 0.75, b: 0.6 });
    for (let i = 0; i < 12; i++) { const an = i / 12 * TAU; k.q('needle', { p, fol: side, s: [0.3, 0.95], Y: V(cos(an), 0.25, sin(an)).normalize(), life: 0.34, s0: 0.2, e: 'back', c: '#f4ffc0', h: 1.7, b: 0.9, u: (q, t, x) => { q.P.addScaledVector(q.Y, 1.2 + 0.4 * E.out(x)); } }); }
  },
  'puffer-jet'(fx, c) { // xì hơi phụt ngược, đâm sầm, gai bay
    const h = H(fx, c), { k, a, b, d, r } = h, back = d.clone().multiplyScalar(-1); for (let i = 0; i < 9; i++) k.q('puff', { p: a, s: r(0.6, 1.2), v: back.clone().multiplyScalar(r(3, 8)).addScaledVector(h.n, r(-1.5, 1.5)), dr: 3, life: 0.5, d: i * 0.012, c: '#eaffff', a: 0.8, b: 0.8 });
    k.after(0.12, () => { h.boom(b, 4.6, '#6ae0ff'); for (let i = 0; i < 12; i++) k.q('needle', { p: b, s: [0.3, 1], tum: 10, v: h.rd(1).multiplyScalar(r(6, 11)), dr: 2, life: 0.5, c: '#f4ffc0', h: 1.6 }); fx.wave(b, { k: 1.1, r: 5 }); fx.shake(0.16, 0.25); });
  },
  'hydra'(fx, c) { // nhiều cổ rắn vươn cong từ các phía rồi cắn
    const h = H(fx, c), { k, a, b, n } = h, N = min(5, max(3, c.part?.mem || 3));
    for (let i = 0; i < N; i++) {
      const s = (i - (N - 1) / 2) * 0.85, dl = i * 0.05; k.s({ f: (u, t, x, out) => { const z = u * E.out(cl(x * 2.4)); out.lerpVectors(a, b, z * 0.92); out.addScaledVector(n, sin(z * PI) * s * 1.4 + s * 0.35 * z); out.y += 0.6 + sin(z * PI) * (1.5 - abs(s) * 0.3); }, w: 0.46, st: 1, fr: 70, c: '#1f7a2a', c1: '#b8f04a', life: 0.42, d: dl, h: 1.3, wf: (u) => (u < 0.74 ? 0.5 : u < 0.86 ? mix(0.5, 1.35, (u - 0.74) / 0.12) : mix(1.35, 0.3, (u - 0.86) / 0.14)) });
      k.after(dl + 0.17, () => { const p = h.o(b, -0.6, s * 0.5, 0.5); k.q('jawU', { p: V(p.x, p.y + 0.26, p.z), s: 0.95, c: '#f0ffb0', life: 0.2, h: 1.7, b: 1.8 }); k.q('jawD', { p: V(p.x, p.y - 0.2, p.z), s: 0.95, c: '#f0ffb0', life: 0.2, h: 1.7, b: 1.8 }); h.drops(p, 3, G0, 4, 0.32); });
    }
    fx.shake(0.07, 0.3);
  },
  'hydra-nine'(fx, c) { // đủ chín đầu: chín cổ tím vàng dựng thành vành sau lưng, gầm một tiếng
    const { k, a, side } = H(fx, c); fx.dim(0.5, 0.9);
    for (let i = 0; i < 9; i++) { const an = (i / 8 - 0.5) * 2.7; k.s({ f: (u, t, x, out) => { const p = fx.topPos(side), l = u * E.back(cl(t / 0.3)) * 3.4, w = an * (0.35 + 0.65 * u); out.set(p.x + sin(w) * l, p.y + 0.2 + cos(w) * l * 0.95, p.z - 0.4 + sin(t * 9 + i) * 0.1 * u); }, w: 0.62, st: 1, fr: 60, c: '#4a12a0', c1: '#b04aff', life: 1.05, d: abs(i - 4) * 0.03, h: 1.5, out: 0.75, wf: (u) => (u < 0.74 ? 0.5 : u < 0.86 ? mix(0.5, 1.35, (u - 0.74) / 0.12) : mix(1.35, 0.3, (u - 0.86) / 0.14)) }); k.q('star4', { p: a, s: 0.55, d: 0.08, life: 0.95, c: '#ff3a5a', h: 2.6, add: 0.7, b: 1.6, u: (q, t) => { const p = fx.topPos(side), l = 0.87 * E.back(cl(t / 0.26)) * 3.4, w = an * (0.35 + 0.65 * 0.87); q.P.set(p.x + sin(w) * l, p.y + 0.2 + cos(w) * l * 0.95, p.z - 0.3); } }); }
    k.after(0.3, () => { fx.ring(V(a.x, a.y + 1.4, a.z), { r0: 0.8, r1: 6, color: '#ffd23f', life: 0.45, width: 0.45 }); fx.wave(a, { k: 1.5, r: 7 }); fx.shake(0.22, 0.4); sig.hydra(fx, c); }); fx.light(a, { color: '#b06aff', r: 8, k: 2.2, life: 1 });
  },
  'cauldron'(fx, c) { // vạc sủi bọt, một muôi độc vắt sang
    const h = H(fx, c), { k, a, b, side } = h; k.f('ringB', { p: a, fol: side, s: 3.6, c: '#9dff2a', life: 0.6, h: 1.8, spin: 3 }); h.bubbles(V(a.x, a.y + 0.5, a.z), 8, '#c8ff5a', 0.9);
    k.s({ f: (u, t, x, out) => { const z = cl(x * 1.3 - (1 - u) * 0.35); out.lerpVectors(a, b, z); out.y += 0.6 + sin(z * PI) * 1.8; }, w: 0.6, st: 3, c: '#5ab81a', c1: '#e8ff9a', life: 0.42, h: 1.8, wf: (u) => u }); k.after(0.36, () => h.splat(b, 2.6, '#8fe03a', 0.6));
  },
};
export default { build, sig };
