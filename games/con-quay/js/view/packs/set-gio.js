// Mô hình và hiệu ứng gói set-gio. Khuôn: docs/PACKS.md, docs/VIEW.md
// Mỗi món dựng trong khung riêng f = at(b, r, góc, y, xoay, cỡ, ngẩng): x hướng ra vành, z dọc theo vành, y lên. Nhìn từ trên xuống nên hình bóng phải đọc được khi nằm ngửa.
import { THREE, DEG, TAU, plate, sector, lathe as lathe0, cyl as cyl0, box, ball as ball0, gem, torus as torus0, tube, horn as horn0, seeded } from '../kit.js';
import { kit, V, R, E, sm, cl, floorY } from '../sigkit.js';
const { sin, cos, PI, abs, min, max, hypot, ceil } = Math, HALF = PI / 2;
// Bớt mặt so với mặc định của kit: món nhìn nhỏ trong trận, trần 3.500 tam giác.
const cyl = (a, b, h, n = 12) => cyl0(a, b, h, max(5, ceil(n * 0.75))), ball = (r, w = 12, h = 8) => ball0(r, max(6, ceil(w * 0.75)), max(4, ceil(h * 0.75))), torus = (R, r, a = 6, t = 24) => torus0(R, r, max(3, ceil(a * 0.7)), ceil(t * 0.8));
const horn = (p, w, h, n = 12, m = 8) => horn0(p, w, h, max(3, ceil(n * 0.72)), max(4, ceil(m * 0.8)));
/** Từ tâm (cx, 0) đi theo hướng yaw thì dài được bao nhiêu mà vẫn nằm trong vành và không quệt lõi. */
const reach = (cx, yaw, R1 = 1.15, R0 = 0.53) => { let L = 0.1; for (; L < 1; L += 0.01) { const r = hypot(cx + cos(yaw) * L, sin(yaw) * L); if (r > R1 || r < R0) break; } return L; };
const lerp = (a, b, t) => a + (b - a) * t;
const P = (r, a, y = 0) => [r * cos(a * DEG), y, r * sin(a * DEG)];
const lathe = (prof, seg = 20) => { let s = 0; for (let i = 0; i < prof.length - 1; i++) s += (prof[i][0] + prof[i + 1][0]) * (prof[i + 1][1] - prof[i][1]); return lathe0(s < 0 ? prof.slice().reverse() : prof, max(8, ceil(seg * 0.75))); };
/** Khung cục bộ: yaw và tilt tính bằng độ. tilt dương là ngẩng đầu ngoài lên. */
function at(b, r = 0.8, a = 0, y = 0, yaw = 0, s = 1, tilt = 0) {
  return (mat, geo, color, o = {}) => {
    const g = geo.clone(); if (o.scale) Array.isArray(o.scale) ? g.scale(...o.scale) : g.scale(o.scale, o.scale, o.scale);
    if (o.rot) { g.rotateX(o.rot[0]); g.rotateY(o.rot[1]); g.rotateZ(o.rot[2]); } if (o.at) g.translate(...o.at);
    if (s !== 1) g.scale(s, s, s); if (tilt) g.rotateZ(tilt * DEG); if (yaw) g.rotateY(-yaw * DEG); g.translate(r, y, 0); g.rotateY(-a * DEG);
    b.add(mat, g, color, { k: o.k, to: o.to, axis: o.axis });
  };
}
/** Máng đế: mỗi món một mép và một màu riêng, gờ trong theo màu bậc. */
function base(b, size, color, { outer = 0.84, mat = 'metal', h = 0.1, n } = {}) {
  const H = size * 30 - 1.6;
  b.add(mat, sector(0.52, outer, -H * DEG, H * DEG, { y: -0.12, h, bevel: 0.016, seg: 1, n: n || size * 8 }), color);
  b.add('metal', sector(0.522, 0.568, -H * DEG, H * DEG, { y: -0.04, h: 0.04, bevel: 0.01, seg: 1, n: size * 6 }), b.trim);
  return H;
}
const bar = (p, q, r, rad = 6) => tube([p, q], r, 1, rad);
const pipe = (pts, r, seg = 10, rad = 6) => tube(pts, r, seg, rad);
/** Lá/lưỡi nằm ngang dọc +x: dài L, rộng w; p là chỗ phình nhất, bend là độ cong lưỡi liềm. */
function leafPts(L, w, { p = 0.45, bend = 0, n = 6, base: w0 = 0.15 } = {}) {
  const wd = (t) => w / 2 * (t < p ? lerp(w0, 1, sin(t / p * HALF)) : Math.sqrt(max(0.0005, 1 - ((t - p) / (1 - p)) ** 2))), mid = (t) => bend * sin(t * PI * 0.9), up = [], dn = [];
  for (let i = 0; i <= n; i++) { const t = i / n; up.push([t * L, mid(t) + wd(t)]); if (i < n) dn.push([t * L, mid(t) - wd(t)]); }
  return up.concat(dn.reverse());
}
const leaf = (L, w, h = 0.02, o = {}) => plate(leafPts(L, w, o), { h, bevel: h > 0.015 ? min(0.008, h * 0.4) : 0, seg: 1, y: -h / 2 });
const starPts = (n, r0, r1, a0 = 0) => Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? r0 : r1, a = a0 + i / n / 2 * TAU; return [cos(a) * r, sin(a) * r]; });
const shine = (b, k) => { const m = b.group.children.find((c) => c.name === 'glow' && c.isMesh); if (!m) return; if (!m.userData.own) { m.material = m.material.clone(); m.userData.own = 1; } m.material.color.setScalar(k); };
const pulse = (b, sp = 4, lo = 0.8, hi = 0.25) => b.anim((t, st) => shine(b, lo + hi * sin(t * sp) + (st.flash || 0) * 1.6));
const zig = (f, p, q, w = 0.012, c = '#9fe0ff', k = 2.8, sd = 3) => { const R = seeded(sd), l = []; for (let i = 0; i <= 5; i++) { const t = i / 5, j = i % 5 ? 0.05 : 0; l.push([lerp(p[0], q[0], t) + (R() - 0.5) * j * 2, lerp(p[1], q[1], t) + (R() - 0.5) * j, lerp(p[2], q[2], t) + (R() - 0.5) * j * 2]); } for (let i = 0; i < 5; i++) f('glow', bar(l[i], l[i + 1], w, 4), c, { k }); };
const crystal = (f, x, z, L, r, yaw, up, c = '#4ab8f0', mat = 'gloss') => f(mat, horn([[x, 0, z], [x + cos(yaw) * L * 0.5, up * 0.5, z + sin(yaw) * L * 0.5], [x + cos(yaw) * L, up, z + sin(yaw) * L]], (t) => r * (t < 0.7 ? 0.8 + t * 0.3 : (1 - t) * 3.3 + 0.02), (t) => r * (t < 0.7 ? 0.8 + t * 0.3 : (1 - t) * 3.3 + 0.02), 6, 6), c, { to: '#bfe8ff', axis: 'r' });
const insul = (f, x, z, h = 0.24, s = 1, c = '#8a3b22') => { for (let i = 0; i < 4; i++) f('gloss', cyl((0.066 - i * 0.006) * s, (0.036 - i * 0.004) * s, h / 4 * 0.85, 8), c, { at: [x, h / 4 * (i + 0.5), z] }); f('metal', ball(0.03 * s, 8, 6), '#e8eef6', { at: [x, h + 0.01, z] }); };
const snow = (f, x, y, z, r, c = '#eafaff') => { for (let i = 0; i < 3; i++) f('glow', box(r * 2, 0.014, r * 0.2), c, { at: [x, y, z], rot: [0, 0, 0], k: 1.3, ...(i && { rot: [0, i * PI / 3, 0] }) }); };

const build = {
  // ═════════════ SÉT
  'chuong-cua'(b, T) {
    base(b, 1, '#e9dfc8', { mat: 'gloss', outer: 0.92 });
    const bell = (r, a, s, c = '#e8b23c') => { const f = at(b, r, a, 0.0, 0, s); f('metal', lathe([[0.2, 0], [0.205, 0.02], [0.17, 0.07], [0.14, 0.13], [0.08, 0.175], [0.001, 0.185]], 22), c); f('metal', ball(0.028, 8, 6), '#fff0c0', { at: [0, 0.195, 0] }); f('metal', torus(0.2, 0.014, 5, 22), b.trim, { at: [0, 0.01, 0] }); };
    const btn = (r, a, s = 1) => { const f = at(b, r, a, -0.02, 0, s); f('gloss', cyl(0.075, 0.07, 0.04, 16), '#f7f3ea'); f('glow', cyl(0.045, 0.04, 0.05, 14), '#ff3b2a', { at: [0, 0.02, 0], k: 1.6 }); };
    if (T === 0) { bell(0.82, 9, 1); btn(0.74, -19); }
    if (T === 1) { bell(0.82, 15, 0.86); bell(0.82, -15, 0.86); at(b, 1.0, 0, 0.06)('metal', bar([-0.24, 0, 0], [0.04, 0.04, 0], 0.014), '#cfd8e4'); at(b, 1.02, 0, 0.1)('metal', ball(0.045, 10, 8), '#cfd8e4'); btn(0.62, 0, 0.7); }
    if (T === 2) { bell(0.84, 0, 1.36, '#d89a2a'); btn(0.7, 24, 0.8); btn(0.7, -24, 0.8); const f = at(b, 1.02, 22, 0.1, 140); f('matte', bar([0, 0, 0], [0.34, 0.05, 0], 0.018), '#7a4a22'); f('metal', ball(0.05, 10, 8), '#f4d890', { scale: [1.2, 1, 1.2] }); }
    if (T === 3) {
      const f = at(b, 0.78, 0, 0); f('metal', cyl(0.15, 0.14, 0.05, 20), '#39414e'); f('glass', lathe([[0.125, 0], [0.13, 0.1], [0.09, 0.19], [0.001, 0.21]], 20), '#ff3a2a', { at: [0, 0.03, 0], k: 1.4 }); f('glow', cyl(0.05, 0.05, 0.13, 10), '#ff5a3a', { at: [0, 0.1, 0], k: 2.6 });
      for (const s of [-1, 1]) { const g = at(b, 0.8, s * 13, 0.07, s * 34); g('metal', lathe([[0.03, 0], [0.04, 0.12], [0.07, 0.24], [0.155, 0.36], [0.16, 0.37], [0.1, 0.33], [0.001, 0.2]], 18), '#f2c02c', { rot: [0, 0, -HALF] }); g('glow', cyl(0.06, 0.06, 0.012, 14), '#fff0b0', { rot: [0, 0, HALF], at: [0.29, 0, 0], k: 1.6 }); }
      btn(0.62, 25, 0.6); btn(0.62, -25, 0.6);
    }
    pulse(b, 6);
  },
  'vot-muoi'(b, T) {
    base(b, 1, ['#1d6b4a', '#1c4f86', '#5a2a86', '#6d4a10'][T], { mat: 'gloss', outer: 0.72 });
    const C = [['#22b06a'], ['#2f8cff'], ['#b04bff', '#ff4f8a'], ['#ffc53d', '#ffc53d', '#ffc53d']][T];
    const racket = (f, c, L, hot) => {
      f('gloss', new THREE.TorusGeometry(0.2, 0.022, 6, 26).rotateX(HALF), c, { scale: [1.25, 1, 1], at: [0, 0, 0] });
      for (let i = -3; i <= 3; i++) { const w = Math.sqrt(1 - (i / 4) ** 2); f(hot ? 'glow' : 'metal', bar([i * 0.0625, 0, -0.19 * w], [i * 0.0625, 0, 0.19 * w], 0.006, 4), hot ? '#7ad4ff' : '#dfe7f2', { k: hot ? 1.6 : 1 }); if (abs(i) < 3) f(hot ? 'glow' : 'metal', bar([-0.24 * w, 0.004, i * 0.052], [0.24 * w, 0.004, i * 0.052], 0.006, 4), hot ? '#7ad4ff' : '#dfe7f2', { k: hot ? 1.6 : 1 }); }
      f('gloss', horn([[-0.24, 0, 0], [-0.36, -0.01, 0], [-0.24 - L, -0.02, 0]], (t) => 0.026 + 0.018 * t, (t) => 0.026 + 0.012 * t, 6, 8), c); f('glow', ball(0.022, 8, 6), '#ff4a3a', { at: [-0.4, 0.03, 0], k: 2 });
    };
    if (T < 2) racket(at(b, 0.88, 10, 0.05, 105, T ? 1.12 : 0.95, 0), C[0], 0.28, T === 1);
    if (T === 1) { const f = at(b, 0.88, 10, 0.08); zig(f, [-0.15, 0.03, -0.1], [0.2, 0.05, 0.12]); }
    if (T === 2) { racket(at(b, 0.9, 13, 0.03, 125, 0.92), C[0], 0.28, 1); racket(at(b, 0.9, -13, 0.12, -125, 0.92), C[1], 0.28, 1); }
    if (T === 3) { for (const s of [-1, 0, 1]) racket(at(b, 0.93, s * 20, s ? 0.04 : 0.12, s * 38, 0.84), C[0], 0.14, 1); const f = at(b, 0.72, 0, 0.12); f('glow', gem(0.06), '#dff6ff', { k: 2.6, at: [-0.05, 0.05, 0] }); for (const s of [-1, 1]) zig(f, [0.1, 0.05, 0], [0.25, 0.06, s * 0.36], 0.013, '#c8f0ff', 3, 5 + s); }
    pulse(b, 13, 0.8, 0.3);
  },
  'luon-dien'(b, T) {
    base(b, 1, '#23505c', { mat: 'matte', outer: 0.78 });
    for (let i = 0; i < 5; i++) b.add('matte', ball(0.06, 7, 5), '#3f7a52', { at: P(0.62 + (i % 2) * 0.1, -24 + i * 12, -0.03), scale: [1, 0.5, 1] });
    const pts = [P(0.66, 27, -0.01), P(0.84, 24, 0.03), P(0.93, 10, 0.03), P(0.8, 1, 0.05), P(0.66, -8, 0.06), P(0.74, -20, 0.08), P(0.92, -19, 0.13), P(1.06, -10, 0.17)];
    const col = ['#22495a', '#1b5a6e', '#123f7a', '#0f6a8a'][T], w = 0.052 + T * 0.012;
    b.add('gloss', horn(pts, (t) => w * (0.25 + 0.75 * min(1, t * 3)), (t) => w * (0.25 + 0.75 * min(1, t * 3)), 34, 9), col, { to: ['#3f7a6a', '#4aa8a0', '#3aa8ff', '#5affe0'][T], axis: 'y' });
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    for (let i = 1; i < 11; i++) { const p = c.getPoint(i / 11.5); b.add('glow', ball(0.017 + T * 0.003, 6, 5), T > 1 ? '#bff4ff' : '#ffe45a', { at: [p.x, p.y + w * 0.85, p.z], k: 1.8 }); }
    if (T >= 1) for (let i = 2; i < 13; i++) { const p = c.getPoint(i / 13.5); b.add('gloss', new THREE.ConeGeometry(0.022, 0.1 + T * 0.015, 5), T === 3 ? '#ffc53d' : '#37d0c0', { at: [p.x, p.y + w + 0.025, p.z] }); }
    const f = at(b, 1.0, -13, 0.17, 12, 1 + T * 0.14); f('gloss', ball(0.085, 12, 9), col, { scale: [1.35, 0.8, 1.05], to: '#4ab8b0', axis: 'y' });
    for (const s of [-1, 1]) { f('glow', ball(0.022, 8, 6), '#ffe86a', { at: [0.04, 0.045, s * 0.055], k: 2 }); if (T >= 2) f('gloss', leaf(0.17, 0.1, 0.016), '#37d0c0', { rot: [0, -s * 2.2, 0], at: [-0.03, 0.02, s * 0.06] }); if (T >= 3) { f('metal', horn([[-0.03, 0.05, s * 0.04], [-0.12, 0.1, s * 0.09], [-0.24, 0.1, s * 0.08], [-0.28, 0.1, s * 0.15]], (t) => 0.02 * (1 - t) + 0.004, (t) => 0.02 * (1 - t) + 0.004, 8, 5), '#ffc53d'); f('metal', pipe([[0.09, 0, s * 0.03], [0.14, 0.02, s * 0.13], [0.05, 0.02, s * 0.24]], 0.007, 6, 4), '#ffe08a'); } }
    if (T >= 2) { b.add('glow', torus(0.15, 0.012, 5, 22), '#7ae4ff', { at: P(0.83, 4, 0.13), k: 2.4 }); }
    if (T >= 3) { b.add('glow', ball(0.055, 12, 8), '#e8fbff', { at: P(1.1, 6, 0.1), k: 2.2 }); b.add('metal', torus(0.07, 0.012, 5, 16), '#ffc53d', { at: P(1.1, 6, 0.1) }); }
    pulse(b, 8, 0.75, 0.4);
  },
  'dom-dom'(b, T) {
    base(b, 1, '#2f4a2c', { mat: 'matte', outer: (t) => 0.8 + 0.03 * sin(t * 20) });
    const bugs = (f, n, r, h, sd) => { const R = seeded(sd); for (let i = 0; i < n; i++) { const a = R() * TAU, q = Math.sqrt(R()) * r; f('glow', ball(0.02 + R() * 0.012, 6, 5), i % 3 ? '#f4ff5a' : '#a8ff4a', { at: [cos(a) * q, 0.05 + R() * h, sin(a) * q], k: 2.6 }); } };
    const jar = (r, a, s, n, c = '#d23b2f') => { const f = at(b, r, a, -0.03, 0, s); f('glass', lathe([[0.001, 0], [0.15, 0], [0.165, 0.03], [0.165, 0.16], [0.12, 0.2], [0.12, 0.23]], 20), '#cfffe0', { k: 1.2 }); f('gloss', lathe([[0.17, 0.2], [0.13, 0.225], [0.125, 0.26], [0.001, 0.275]], 14), c); f('metal', torus(0.128, 0.014, 5, 18), '#d8b070', { at: [0, 0.23, 0] }); bugs(f, n, 0.12, 0.13, 3 + a); };
    if (T === 0) jar(0.82, 0, 1.05, 7);
    if (T === 1) { const f = at(b, 0.82, 0, -0.02); f('glass', cyl(0.17, 0.17, 0.2, 6), '#e6ffc0', { at: [0, 0.1, 0] }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; f('gloss', bar([cos(a) * 0.18, 0, sin(a) * 0.18], [cos(a) * 0.18, 0.2, sin(a) * 0.18], 0.013), '#a82a1a'); } f('gloss', cyl(0.24, 0.06, 0.07, 6), '#c8331f', { at: [0, 0.235, 0] }); f('gloss', cyl(0.21, 0.21, 0.03, 6), '#c8331f'); bugs(f, 11, 0.13, 0.13, 5); f('metal', pipe([[-0.02, 0.25, -0.2], [0.27, 0.2, 0], [-0.02, 0.25, 0.2]], 0.012, 12, 5), '#d8b070'); }
    if (T === 2) { jar(0.76, 0, 1.0, 9); jar(0.93, 20, 0.72, 6, '#2f6ad2'); jar(0.93, -20, 0.72, 6, '#e0a02c'); }
    if (T === 3) { const f = at(b, 0.82, 0, 0.09); f('glass', ball(0.21, 22, 14), '#a8c8ff', { k: 1.2 }); bugs(at(b, 0.82, 0, -0.03), 20, 0.15, 0.2, 9); f('glow', ball(0.06, 10, 8), '#fff6c0', { k: 2.4 }); for (const [R0, t] of [[0.27, 0.35], [0.31, -0.3]]) f('metal', new THREE.TorusGeometry(R0, 0.013, 5, 34).rotateX(HALF).rotateZ(t), b.trim); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; f('glow', gem(0.026), i % 2 ? '#8fe0ff' : '#fff29a', { at: [cos(a) * 0.29, sin(a * 2) * 0.05, sin(a) * 0.29], k: 2.2 }); } f('gloss', cyl(0.13, 0.17, 0.05, 18), '#2a3a7a', { at: [0, -0.2, 0] }); }
    b.anim((t, st) => shine(b, 0.7 + 0.45 * abs(sin(t * 1.7)) + (st.flash || 0)));
  },
  'cong-to'(b, T) {
    base(b, 1, '#5a6472', { outer: 0.94 });
    const dial = (r, a, s, c, needle) => { const f = at(b, r, a, 0, 0, s); f('gloss', cyl(0.2, 0.19, 0.07, 24), c); f('gloss', cyl(0.165, 0.165, 0.01, 24), '#f6f3e6', { at: [0, 0.04, 0] }); f('metal', torus(0.18, 0.02, 6, 26), b.trim, { at: [0, 0.04, 0] }); for (let i = 0; i < 9; i++) { const q = (-120 + i * 30) * DEG; f('gloss', box(0.03, 0.006, 0.01), i > 6 ? '#e02a1a' : '#20242c', { rot: [0, -q, 0], at: [cos(q) * 0.135, 0.048, sin(q) * 0.135] }); } f('gloss', leaf(0.15, 0.03, 0.014, { p: 0.2 }), '#e02a1a', { rot: [0, needle, 0], at: [0, 0.056, 0] }); f('metal', cyl(0.022, 0.022, 0.03, 8), '#d8b070', { at: [0, 0.055, 0] }); };
    const nums = (r, a, n, s, c = '#ff5a2a') => { const f = at(b, r, a, 0.0, 0, s), L = n * 0.075; f('gloss', box(0.13, 0.07, L + 0.05, 0.01), '#12161d'); for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 0.075; f('glow', box(0.085, 0.01, 0.014), c, { at: [0, 0.04, z - 0.02], k: 2 }); f('glow', box(0.014, 0.01, 0.045), c, { at: [0.036, 0.04, z], k: 2 }); if (i % 2) f('glow', box(0.014, 0.01, 0.045), c, { at: [-0.036, 0.04, z], k: 2 }); } };
    if (T === 0) { const f = at(b, 0.83, 0, -0.02); f('gloss', box(0.36, 0.08, 0.42, 0.02), '#2b2f36'); f('metal', cyl(0.13, 0.13, 0.02, 26), '#dfe7f2', { at: [0.02, 0.11, 0] }); f('gloss', box(0.05, 0.022, 0.05), '#e02a1a', { at: [0.12, 0.112, 0] }); f('glass', lathe([[0.19, 0.03], [0.19, 0.12], [0.13, 0.2], [0.001, 0.225]], 22), '#dfefff'); f('metal', torus(0.195, 0.02, 6, 24), '#8794a8', { at: [0, 0.045, 0] }); }
    if (T === 1) { const f = at(b, 0.82, 0, -0.02); f('gloss', box(0.44, 0.13, 0.56, 0.03), '#e9edf2'); nums(0.9, 0, 5, 1.05); f('glow', box(0.06, 0.02, 0.4), '#35b8ff', { at: [-0.14, 0.07, 0], k: 1.6 }); for (const z of [-0.2, 0, 0.2]) f('metal', cyl(0.03, 0.03, 0.07, 8), b.trim, { at: [0.24, 0, z] }); }
    if (T === 2) { dial(0.92, 0, 0.92, '#b02a1a', 0.5); dial(0.76, 21, 0.72, '#e0a02c', -0.8); dial(0.76, -21, 0.72, '#1f6ad0', 1.6); }
    if (T === 3) { dial(0.88, 0, 1.24, '#14284e', -0.6); nums(0.6, 0, 5, 0.75, '#5affc0'); for (const s of [-1, 1]) { insul(at(b, 0.72, s * 24, -0.02), 0, 0, 0.2, 1.2, '#f2efe6'); zig(at(b, 0.8, 0, 0.16), [-0.06, 0.05, s * 0.32], [0.16, 0.02, s * 0.2], 0.012, '#9fe0ff', 3, s + 4); } }
    pulse(b, 5);
  },
  'que-kem'(b, T) {
    base(b, 1, ['#7a4a2a', '#3a6fb0', '#c8812e', '#2a7aa8'][T], { mat: 'gloss', outer: 0.74 });
    const pop = (f, c1, c2, bite) => { const o = []; for (let i = 0; i <= 8; i++) { const a = lerp(-HALF, HALF, i / 8); o.push([0.26 + cos(a) * 0.12, sin(a) * 0.12]); } o.push([-0.04, 0.12], [-0.04, -0.12]); if (bite) o.splice(5, 2, [0.33, 0.045], [0.27, 0.05], [0.25, 0.1]); f('gloss', plate(o, { h: 0.13, bevel: 0.035, seg: 2, y: -0.06 }), c1, { to: c2, axis: 'r' }); for (const z of [-0.045, 0.045]) f('gloss', box(0.24, 0.02, 0.025), '#ffffff', { at: [0.12, 0.07, z] }); f('matte', box(0.2, 0.035, 0.07, 0.01), '#e6c08a', { at: [-0.13, 0, 0] }); };
    if (T === 0) pop(at(b, 0.76, 0, 0.03, 18, 1.02, 6), '#ff5a8a', '#ff9ac0', 1);
    if (T === 1) { pop(at(b, 0.73, 10, 0.03, 24, 0.98, 6), '#ff8a1a', '#ffe08a'); pop(at(b, 0.73, -10, 0.03, -24, 0.98, 6), '#3ab0ff', '#e0f8ff', 1); }
    if (T >= 2) {
      const f = at(b, 0.72, 0, 0.05, 0, T === 3 ? 1.08 : 1, 6); f('matte', horn([[-0.17, 0, 0], [0.0, 0, 0], [0.12, 0, 0]], (t) => 0.02 + 0.12 * t, (t) => 0.02 + 0.12 * t, 8, 12), '#d8923a'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) f('matte', bar([-0.13 + i * 0.07, 0.03 + i * 0.026, -s * (0.02 + i * 0.022)], [-0.06 + i * 0.07, 0.03 + i * 0.03, s * (0.02 + i * 0.025)], 0.007, 4), '#a8641e');
      const S = T === 2 ? [[0.17, -0.1, '#ff9ac0'], [0.17, 0.1, '#8a4a22'], [0.3, 0, '#fff3d0']] : [[0.16, -0.15, '#7ad8ff'], [0.16, 0.15, '#7ad8ff'], [0.17, 0, '#c8f0ff'], [0.3, -0.08, '#ff9ac0'], [0.3, 0.08, '#fff3d0']];
      for (const [x, z, c] of S) f('gloss', ball(0.115, 14, 10), c, { at: [x, 0.03, z] }); f('gloss', ball(0.04, 8, 6), '#e0142a', { at: [T === 2 ? 0.33 : 0.32, 0.14, 0] });
      if (T === 3) for (const s of [-1, 0, 1]) crystal(f, 0.34, s * 0.12, s ? 0.24 : 0.12, 0.05, s * 0.9, 0.06, '#5ad0ff'); if (T === 3) for (const s of [-1, 1]) crystal(f, 0.12, s * 0.2, 0.26, 0.05, s * 1.35, 0.08, '#8fe6ff');
    }
    if (T >= 1) for (let i = 0; i < 5; i++) b.add('glow', gem(0.02), '#dff8ff', { at: P(0.64 + (i % 2) * 0.05, -24 + i * 12, 0.0), k: 1.7 });
    pulse(b, 3);
  },
  'bua-dap-da'(b, T) {
    base(b, 1, '#4a5a6a', { outer: 0.76 });
    const ice = (f, x, z, s, yaw = 0.3) => { f('gloss', box(s, s * 0.8, s, 0.012), '#2f9fe0', { rot: [0, yaw, 0], at: [x, s * 0.35, z], to: '#a8e2ff', axis: 'y' }); };
    const f0 = at(b, 0.78, 0, -0.04); ice(f0, 0.17, 0.2, 0.17); ice(f0, 0.02, 0.27, 0.12, 0.9); if (T) { ice(f0, 0.22, 0.02, 0.13, 0.7); } for (let i = 0; i < 4; i++) ice(f0, -0.12 + i * 0.05, -0.3 + i * 0.03, 0.06, i);
    const f = at(b, 0.84, 6, 0.13, 100, [0.85, 1.0, 1.05, 1.18][T], 0), len = 0.42;
    f('matte', horn([[-len - 0.02, -0.03, 0], [-0.2, 0, 0], [0.02, 0, 0]], () => 0.03, () => 0.03, 6, 8), T === 3 ? '#23486e' : '#a8682e'); f('gloss', torus(0.036, 0.012, 5, 12), b.trim, { rot: [0, 0, HALF], at: [-0.3, -0.02, 0] });
    if (T < 3) {
      f('metal', box(0.15, 0.15, T ? 0.34 : 0.26, 0.025), T ? '#aebccc' : '#6b7686'); for (const s of [-1, 1]) f('metal', cyl(T ? 0.1 : 0.085, T ? 0.1 : 0.085, 0.05, 12), b.trim, { rot: [HALF, 0, 0], at: [0, 0, s * (T ? 0.18 : 0.14)] });
      if (T === 2) { for (const [x, y] of [[0.045, 0.045], [-0.045, 0.045], [0.045, -0.045], [-0.045, -0.045], [0, 0]]) f('metal', new THREE.ConeGeometry(0.036, 0.13, 6), '#f2f6fb', { rot: [-HALF, 0, 0], at: [x, y, -0.26] }); f('metal', new THREE.ConeGeometry(0.085, 0.22, 4), '#ffc53d', { rot: [HALF, 0, 0], at: [0, 0, 0.3] }); f('glow', box(0.02, 0.16, 0.2), '#7ad8ff', { at: [0.075, 0, 0], k: 1.6 }); }
    } else {
      f('gloss', new THREE.IcosahedronGeometry(0.16, 0), '#1f8ae0', { scale: [0.85, 0.8, 1.25], to: '#8fd8ff', axis: 'y' }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; f('gloss', new THREE.ConeGeometry(0.055, 0.24, 5), '#4ab8f0', { rot: [s * HALF, 0, 0], at: [cos(a) * 0.075, sin(a) * 0.07, s * 0.25] }); } f('glow', gem(0.07), '#e8fcff', { at: [0, 0.12, 0], k: 2.2 }); f('metal', torus(0.14, 0.02, 6, 18), b.trim, { rot: [HALF, 0, 0] });
    }
    pulse(b, 3);
  },
  'nhiet-ke'(b, T) {
    base(b, 1, ['#c98a3a', '#2f7ad0', '#46566f', '#12305a'][T], { mat: T === 0 ? 'matte' : 'gloss', outer: T === 1 ? 0.96 : 0.8 });
    const thermo = (f, L, lvl, c) => { f('gloss', box(L + 0.1, 0.03, 0.17, 0.012), '#ffffff', { at: [0.02, -0.045, 0] }); f('glass', new THREE.CapsuleGeometry(0.05, L, 3, 10).rotateZ(HALF), '#eaf8ff', { k: 1.4 }); f('glow', bar([-L / 2, 0.01, 0], [-L / 2 + L * lvl, 0.01, 0], 0.032), c, { k: 1.7 }); f('gloss', ball(0.1, 16, 12), c, { at: [-L / 2 - 0.04, 0, 0] }); f('glow', ball(0.03, 8, 6), '#ffffff', { at: [-L / 2 - 0.02, 0.085, -0.03], scale: [1.5, 0.4, 1] }); for (let i = 0; i < 7; i++) f('gloss', box(0.012, 0.014, i % 2 ? 0.035 : 0.06), '#1b2230', { at: [-L * 0.3 + i * L * 0.12, -0.022, 0.06] }); };
    if (T === 0) thermo(at(b, 0.86, 0, 0.06, 90, 1.06), 0.52, 0.7, '#ff2a1a');
    if (T === 1) { thermo(at(b, 0.8, 0, 0.07, 90, 1.02), 0.52, 0.4, '#1f8aff'); for (let i = 0; i < 6; i++) b.add('matte', ball(0.062 + (i % 2) * 0.022, 8, 6), '#dff0fb', { at: P(1.0, -25 + i * 10, 0.0), scale: [1, 0.8, 1.2] }); }
    if (T === 2) { thermo(at(b, 1.0, 0, 0.1, 90, 1), 0.54, 0.35, '#1f8aff'); thermo(at(b, 0.74, 0, 0.06, -90, 0.86), 0.46, 0.2, '#8a3aff'); for (const q of [-1, 1]) at(b, 0.86, q * 15, 0.03)('metal', box(0.42, 0.05, 0.05), b.trim); }
    if (T === 3) { thermo(at(b, 0.86, 0, 0.13, 90, 1.15), 0.5, 0.2, '#5ad8ff'); const f = at(b, 0.84, 0, 0.02); for (let i = 0; i < 7; i++) { const a = -1.65 + i * 0.55; crystal(f, cos(a) * 0.06, sin(a) * 0.2, i % 2 ? 0.2 : 0.27, 0.06, a, 0.05 + 0.05 * (i % 2), i % 2 ? '#1f8ae0' : '#6fd0ff'); } snow(at(b, 0.98, 0, 0.2), 0, 0.02, 0.0, 0.11); }
    pulse(b, 2.4);
  },
  'tu-da'(b, T) {
    base(b, 2, ['#8a94a2', '#c8331f', '#39414e', '#1c4a78'][T], { mat: T === 1 ? 'gloss' : 'metal', outer: 0.86 });
    const f = at(b, 0.79, 0, -0.02);
    const cubes = (g, n, w, d, y) => { const R = seeded(4); for (let i = 0; i < n; i++) g('gloss', box(0.075, 0.07, 0.075, 0.01), '#3fa8e8', { rot: [0, R() * 3, 0], at: [(R() - 0.5) * w, y + R() * 0.03, (R() - 0.5) * d], to: '#b8e8ff', axis: 'y' }); };
    if (T === 0) { f('gloss', box(0.5, 0.18, 0.62, 0.03), '#f4f6f8', { at: [0, 0.07, -0.08] }); f('glow', box(0.38, 0.02, 0.5), '#7ad8ff', { at: [0, 0.165, -0.08], k: 1.3 }); cubes(f, 9, 0.3, 0.4, 0.19); for (const g of [at(b, 0.79, 24, 0.1, 0, 1, 0)]) { g('gloss', box(0.5, 0.06, 0.34, 0.02), '#f4f6f8', { rot: [-0.55, 0, 0], at: [0, 0.03, 0.1] }); g('metal', box(0.16, 0.03, 0.03), '#8794a8', { at: [0, 0.14, 0.16] }); } }
    if (T === 1) { f('gloss', box(0.5, 0.2, 1.0, 0.03), '#ffffff', { at: [0, 0.05, 0] }); f('gloss', box(0.06, 0.12, 1.02, 0.02), '#e0242a', { at: [0.25, 0.06, 0] }); f('glow', box(0.38, 0.02, 0.86), '#9fe4ff', { at: [-0.01, 0.145, 0], k: 1.1 }); const C = ['#ff5a8a', '#ffc53d', '#3fe0b0', '#ff8a1a', '#b04bff', '#ff5a8a']; C.forEach((c, i) => f('gloss', new THREE.CapsuleGeometry(0.05, 0.13, 3, 8).rotateZ(HALF), c, { at: [0.0, 0.19, -0.36 + i * 0.145] })); for (const s of [-1, 1]) f('glass', box(0.42, 0.02, 0.46), '#dff4ff', { at: [0, 0.25, s * 0.24], rot: [s * 0.08, 0, 0] }); }
    if (T === 2) { f('metal', box(0.5, 0.22, 0.5, 0.03), '#b9c6d6', { at: [0, 0.06, 0] }); f('glow', box(0.4, 0.02, 0.42), '#5ac8ff', { at: [0, 0.17, 0], k: 1.7 }); cubes(f, 12, 0.32, 0.34, 0.2); for (const s of [-1, 1]) { const g = at(b, 0.82, s * 33, 0.06, 0); g('metal', box(0.54, 0.08, 0.36, 0.025), '#dfe7f2', { rot: [-s * 0.35, 0, 0] }); g('metal', torus(0.08, 0.018, 6, 16), b.trim, { rot: [-s * 0.35, 0, 0], at: [0, 0.07, 0] }); g('metal', bar([-0.11, 0.07, 0], [0.11, 0.07, 0], 0.013), b.trim); } for (let i = 0; i < 5; i++) crystal(f, 0.24, -0.2 + i * 0.1, 0.1, 0.03, 0, -0.08, '#dff8ff'); }
    if (T === 3) { f('glow', ball(0.2, 14, 8), '#4ab8ff', { scale: [1, 0.6, 1.3], at: [0, 0.08, 0], k: 1.5 }); f('metal', torus(0.25, 0.045, 7, 24), '#dfe7f2', { scale: [1, 1, 1.25], at: [0, 0.1, 0] }); const n = 11; for (let i = 0; i < n; i++) { const t = i / (n - 1) * 2 - 1, a = t * 1.45; crystal(at(b, 0.72, t * 44, 0.02), 0, 0, 0.42 - 0.12 * (i % 2), 0.075, -t * 0.3, 0.08 + 0.09 * (i % 2), i % 2 ? '#1f8ae0' : '#4ac0f8'); } snow(f, 0, 0.23, 0, 0.13, '#ffffff'); }
    pulse(b, 2);
  },
  'dieu-hoa'(b, T) {
    base(b, 2, '#7f8ea0', { outer: 0.7 });
    const louver = (a0, a1, r0, r1, n) => { for (let i = 0; i < n; i++) b.add('gloss', sector(lerp(r0, r1, i / n), lerp(r0, r1, (i + 0.55) / n), a0 * DEG, a1 * DEG, { y: 0.0 - i * 0.012, h: 0.02, bevel: 0.004, seg: 1, n: 12 }), i % 2 ? '#cfd8e2' : '#aab6c4'); };
    const breeze = (a, r = 1.0) => { for (let i = -1; i <= 1; i++) b.add('glow', pipe([P(r - 0.04, a + i * 5, -0.02), P(r + 0.04, a + i * 7, -0.04), P(r + 0.1, a + i * 6, -0.02)], 0.009, 5, 4), '#a8ecff', { k: 1.7 }); };
    const fan = (f, r, c) => { f('metal', torus(r, 0.018, 6, 26), b.trim, { at: [0, 0.03, 0] }); f('metal', cyl(r, r, 0.03, 24), '#1a2230'); for (let i = 0; i < 5; i++) f('gloss', leaf(r * 0.92, r * 0.62, 0.02, { bend: r * 0.15 }), c, { rot: [0.25, i / 5 * TAU, 0], at: [0, 0.035, 0] }); f('metal', cyl(r * 0.2, r * 0.2, 0.05, 10), '#dfe7f2', { at: [0, 0.04, 0] }); };
    const unit = (H, y = 0, r1 = 0.93) => { b.add('gloss', sector(0.6, r1, -H * DEG, H * DEG, { y: y - 0.06, h: 0.2, bevel: 0.05, seg: 2, n: 18 }), '#f7f9fb'); b.add('gloss', sector(r1 - 0.09, r1 + 0.02, -(H - 6) * DEG, (H - 6) * DEG, { y: y - 0.04, h: 0.07, bevel: 0.01, seg: 1, n: 16 }), '#2a3340'); };
    if (T === 0) { unit(46); louver(-40, 40, 0.86, 0.98, 2); b.add('glow', box(0.03, 0.01, 0.1), '#4affa0', { at: [0.7, 0.145, 0.3], k: 2 }); for (const a of [-25, 0, 25]) breeze(a, 0.99); b.add('gloss', ball(0.026, 8, 6), '#5ac8ff', { at: P(0.99, 38, -0.05), scale: [1, 1.4, 1] }); }
    if (T === 1) { b.add('gloss', sector(0.6, 0.93, -52 * DEG, 6 * DEG, { y: -0.06, h: 0.2, bevel: 0.05, seg: 2, n: 14 }), '#f7f9fb'); b.add('gloss', sector(0.85, 0.96, -47 * DEG, 1 * DEG, { y: -0.04, h: 0.07, bevel: 0.01, seg: 1, n: 12 }), '#2a3340'); breeze(-36); breeze(-14); const f = at(b, 0.82, 33, 0.02); f('gloss', box(0.46, 0.18, 0.5, 0.03), '#dfe5ea'); fan(at(b, 0.82, 33, 0.12), 0.19, '#3a8cff'); b.add('metal', pipe([P(0.64, 4, 0.1), P(0.6, 10, 0.17), P(0.66, 18, 0.1)], 0.02, 8, 6), '#e0a05c'); }
    if (T === 2) { const f = at(b, 0.82, 0, 0.0); f('gloss', box(0.56, 0.16, 0.56, 0.05), '#f7f9fb'); fan(at(b, 0.82, 0, 0.09), 0.16, '#ffc53d'); for (let i = 0; i < 4; i++) f('gloss', box(0.055, 0.03, 0.36), '#2a3340', { at: [0.235, 0.085, 0], ...{ rot: [0, 0, 0] } }), 0; for (const s of [-1, 1]) { f('gloss', box(0.36, 0.03, 0.055), '#2a3340', { at: [0, 0.085, s * 0.235] }); const g = at(b, 0.8, s * 41, 0.0); g('gloss', box(0.36, 0.14, 0.4, 0.04), '#e8eef4'); fan(at(b, 0.8, s * 41, 0.08), 0.13, '#3a8cff'); breeze(s * 41, 0.98); } breeze(0, 1.06); }
    if (T === 3) { unit(20, 0.02, 0.9); fan(at(b, 0.76, 0, 0.17), 0.17, '#ffffff'); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const g = at(b, 0.7, s * (20 + i * 11), 0.02 + 0.04 * (i % 2), s * (6 + i * 9)); g('gloss', leaf(0.43 - i * 0.03, 0.15, 0.03, { p: 0.6 }), i % 2 ? '#2f9ae8' : '#8fd4f8', { rot: [0, 0, 0.12] }); g('glow', bar([0.04, 0.03, 0], [0.34 - i * 0.03, 0.07, 0], 0.008, 4), '#d8f8ff', { k: 1.7 }); } snow(at(b, 1.0, 0, 0.08), 0, 0, 0, 0.11, '#ffffff'); breeze(-14); breeze(14); }
    pulse(b, 2.6);
  },
  'cot-dien'(b, T) {
    const H = base(b, 2, ['#c8b48a', '#b8a078', '#8a96a8', '#46506a'][T], { mat: 'matte', outer: 0.78 }), R = seeded(12), cols = ['#14171d', '#e0341f', '#1f5ad0', '#14171d', '#f0a81a'];
    // Cột ngả ra vành để nhìn từ trên vẫn thấy cả thân lẫn xà.
    for (const a of [[0], [0], [-32, 32], [-46, 46]][T]) { const f = at(b, 0.58, a, 0, 0, 1); f('matte', horn([[0, 0.0, 0], [0.27, 0.12, 0], [0.55, 0.2, 0]], (t) => 0.066 - 0.016 * t, (t) => 0.066 - 0.016 * t, 5, 9), '#efe8d8'); for (const [x, w] of [[0.27, 0.27], [0.45, 0.19]].slice(0, T === 3 ? 1 : 2)) { const y = 0.05 + x * 0.36; f('matte', box(0.05, 0.045, w * 2), '#8a4a22', { at: [x, y + 0.035, 0] }); for (const q of [-0.92, -0.45, 0.45, 0.92]) f('gloss', cyl(0.032, 0.02, 0.065, 8), '#ffffff', { at: [x, y + 0.09, w * q] }); } }
    const n = [2, 5, 5, 6][T]; for (let i = 0; i < n; i++) { const r0 = 0.7 + 0.3 * (i + 0.5) / n, pts = []; for (let j = 0; j <= 6; j++) { const t = j / 6, m = T > 1 ? 1 : 2; pts.push(P(r0 + (T ? (R() - 0.5) * 0.07 : 0), lerp(-H + 3, H - 3, t), 0.15 - 0.1 * abs(sin(t * PI * m + (T > 1 ? HALF : 0))) - (T > 1 ? 0 : 0.02))); } b.add('gloss', pipe(pts, 0.02, 10, 4), cols[i % (T ? 5 : 1)]); }
    if (T === 0) { const f = at(b, 1.0, 8, 0.2); f('metal', cyl(0.075, 0.03, 0.05, 12), '#2f8a6a', { at: [0.02, 0, 0] }); f('glow', ball(0.05, 10, 7), '#ffd86a', { at: [0.05, -0.03, 0.02], k: 1.8 }); }
    if (T === 1) { const f = at(b, 0.93, 0, 0.16); for (let i = 0; i < 5; i++) f('gloss', torus(0.115 + i * 0.026, 0.021, 5, 18), cols[i], { rot: [0.22 * (i - 2), 0, 0.2 * (i % 2)], at: [0.02 * (i % 2), i * 0.008, 0.02 * (i % 3)] }); }
    if (T === 2) { for (let k = 0; k < 3; k++) b.add('glow', torus(0.1 + k * 0.095, 0.013, 4, 12), '#bfe8ff', { at: P(0.84, 0, 0.17), k: 1.3 }); const f = at(b, 0.84, 0, 0.17); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2; f('glow', bar([0, 0, 0], [cos(a) * 0.31, 0, sin(a) * 0.31], 0.011, 4), '#bfe8ff', { k: 1.3 }); } f('gloss', ball(0.07, 10, 8), '#14171d', { at: [0, 0.02, 0] }); f('glow', gem(0.04), '#ff4a2a', { at: [0, 0.08, 0], k: 2 }); for (const q of [-1, 1]) for (const z of [-7, 7]) b.add('glow', ball(0.028, 6, 5), '#7ad4ff', { at: P(0.88, q * 32 + z, 0.24), k: 2.2 }); }
    if (T === 3) { const f = at(b, 0.83, 0, 0.09); f('glow', ball(0.17, 14, 10), '#4ac0ff', { k: 1.7 }); for (let i = 0; i < 9; i++) f('gloss', torus(0.2 + (i % 3) * 0.022, 0.024, 5, 18), cols[i % 5], { rot: [R() * 3, R() * 3, R() * 3], scale: [1.05, 0.72, 1.2] }); for (const q of [-1, 1]) zig(f, [0.05, 0.12, q * 0.2], [0.1, 0.1, q * 0.62], 0.017, '#dff6ff', 3, 7 + q); }
    pulse(b, 9, 0.75, 0.35);
  },
  'ban-bi'(b, T) {
    base(b, 2, ['#7a4a22', '#1c2a6a', '#5a1a6a', '#8a1420'][T], { mat: 'gloss', outer: 1.0, h: 0.12 });
    b.add('gloss', sector(0.6, 0.97, -54 * DEG, 54 * DEG, { y: -0.005, h: 0.02, bevel: 0.006, seg: 1, n: 22 }), ['#d8a860', '#2f7ad0', '#1a1430', '#141a3a'][T]);
    for (const [r0, r1, a0, a1] of [[0.575, 0.61, -56, 56], [0.96, 1.0, -56, -24], [0.96, 1.0, 24, 56]]) b.add('metal', sector(r0, r1, a0 * DEG, a1 * DEG, { y: -0.02, h: 0.1, bevel: 0.01, seg: 1, n: 14 }), b.trim);
    const mush = (r, a, s, c) => { const f = at(b, r, a, 0.0, 0, s); f('metal', cyl(0.06, 0.06, 0.07, 14), '#dfe7f2', { at: [0, 0.03, 0] }); f('glow', torus(0.09, 0.018, 4, 14), c, { at: [0, 0.055, 0], k: 1.8 }); f('gloss', lathe([[0.11, 0.07], [0.1, 0.1], [0.001, 0.13]], 14), c); f('gloss', cyl(0.045, 0.04, 0.012, 8), '#ffffff', { at: [0, 0.13, 0] }); };
    const C = ['#ff4a3a', '#ffd23f', '#3fe0b0', '#ff5ac0', '#4f9dff'];
    [[[0.78, -22, 1], [0.78, 22, 1]], [[0.72, 0, 1], [0.82, -30, 1], [0.82, 30, 1]], [[0.72, 0, 1.15], [0.84, -24, 0.9], [0.84, 24, 0.9], [0.72, -42, 0.85], [0.72, 42, 0.85]], [[0.84, -20, 1], [0.84, 20, 1], [0.84, -44, 1], [0.84, 44, 1]]][T].forEach(([r, a, s], i) => mush(r, a, s, T ? C[i] : '#ff4a3a'));
    for (const s of [-1, 1]) { const f = at(b, 0.99, s * 22, 0.05, s * 107); f('gloss', horn([[0, 0, 0], [0.13, 0, 0], [0.27, 0, 0]], (t) => 0.05 - 0.028 * t, () => 0.035, 6, 8), T === 3 ? '#ffc53d' : '#ff3a2a'); f('metal', cyl(0.022, 0.022, 0.09, 8), '#fff'); }
    const nb = [1, 1, 2, 4][T]; for (let i = 0; i < nb; i++) b.add('metal', ball(0.05, 10, 7), '#f4f8fc', { at: P(0.93 + (i % 2) * 0.1, -6 + i * 9 - nb * 3, 0.06) });
    if (T === 2) b.add('metal', pipe([P(0.64, -52, 0.06), P(0.72, -34, 0.2), P(0.9, -8, 0.22), P(0.9, 12, 0.22), P(0.72, 34, 0.2), P(0.64, 52, 0.06)], 0.02, 26, 6), '#5affe0');
    if (T === 3) { const f = at(b, 0.66, 0, 0.1); f('gloss', box(0.17, 0.2, 0.56, 0.03), '#c8142a', { rot: [0, 0, 0.45] }); f('glow', box(0.12, 0.02, 0.46), '#ffe04a', { rot: [0, 0, 0.45], at: [-0.045, 0.1, 0], k: 1.4 }); f('metal', plate(starPts(5, 0.06, 0.14), { h: 0.03, bevel: 0.008, seg: 1 }), '#ffc53d', { at: [0.03, 0.12, 0] }); for (let i = 0; i < 9; i++) b.add('glow', ball(0.02, 6, 5), i % 2 ? '#ff5ac0' : '#5affe0', { at: P(0.595, -52 + i * 13, 0.1), k: 2.2 }); }
    pulse(b, 7, 0.75, 0.35);
  },
  'coi-hoi'(b, T) {
    base(b, 2, '#3a4250', { outer: 0.76 });
    const hn = (a, yaw, L, s, c = '#e8eef6', y = 0.06) => { const f = at(b, 0.62, a, y, yaw, 1); f('metal', lathe([[0.03 * s, 0], [0.032 * s, L * 0.5], [0.05 * s, L * 0.75], [0.09 * s, L * 0.92], [0.15 * s, L], [0.152 * s, L + 0.012], [0.085 * s, L * 0.92], [0.001, L * 0.7]], 20), c, { rot: [0, 0, -HALF] }); f('metal', torus(0.15 * s, 0.012, 5, 22), b.trim, { rot: [0, 0, HALF], at: [L + 0.005, 0, 0] }); f('gloss', cyl(0.05 * s, 0.05 * s, 0.06, 10), '#1a1d24', { rot: [0, 0, HALF], at: [0.02, 0, 0] }); };
    // Bình hơi đỏ cong theo vành trong.
    b.add('gloss', horn([P(0.64, -54, 0.03), P(0.64, -26, 0.03), P(0.64, 0, 0.03), P(0.64, 26, 0.03), P(0.64, 54, 0.03)], (t) => 0.085 * (t < 0.04 || t > 0.96 ? 0.6 : 1), (t) => 0.085 * (t < 0.04 || t > 0.96 ? 0.6 : 1), 20, 10), ['#c8241a', '#1f5ad0', '#e07a10', '#14284e'][T]);
    for (const a of [-40, 40]) b.add('metal', torus(0.09, 0.016, 5, 16), b.trim, { rot: [HALF, 0, 0], at: [0.64, 0.03, 0], spin: a * DEG });
    if (T === 0) { hn(-16, -4, 0.46, 0.9); hn(16, 4, 0.36, 0.85); }
    if (T === 1) { hn(-30, -8, 0.4, 0.9); hn(0, 0, 0.5, 1); hn(30, 8, 0.4, 0.9); }
    if (T === 2) { for (let i = 0; i < 5; i++) hn(-44 + i * 22, (i - 2) * 4, i % 2 ? 0.36 : 0.48, 0.92, '#ffd23f', i % 2 ? 0.13 : 0.05); }
    if (T === 3) { hn(0, 0, 0.5, 2.0, '#ffb82a', 0.06); for (const s of [-1, 1]) { hn(s * 38, s * 4, 0.44, 1.25, '#eaf2fa'); b.add('glow', torus(0.05, 0.014, 5, 14), '#7ae4ff', { rot: [0, 0, HALF], at: [1.08, 0.06, 0], spin: s * 40 * DEG, k: 2 }); } b.add('glow', torus(0.2, 0.02, 6, 26), '#fff0a0', { rot: [0, 0, HALF], at: [1.1, 0.06, 0], k: 1.8 }); b.add('gloss', torus(0.09, 0.02, 6, 16), '#c8241a', { at: P(0.6, 0, 0.17) }); }
    pulse(b, 4);
  },
  'bien-ap'(b, T) {
    base(b, 3, '#454b44', { mat: 'matte', outer: 0.88 });
    const body = ['#7d8f80', '#4a86b0', '#d8902a', '#3a4a8a'][T], f = at(b, 0.76, 0, -0.02);
    b.add('metal', sector(0.6, 0.93, -34 * DEG, 34 * DEG, { y: -0.06, h: 0.2, bevel: 0.03, n: 14 }), body); b.add('metal', sector(0.585, 0.95, -36 * DEG, 36 * DEG, { y: 0.12, h: 0.03, bevel: 0.01, n: 14 }), ['#a8b8aa', '#6fb0d8', '#ffc04a', '#5a6ad0'][T]);
    for (let i = 0; i < 9; i++) b.add('metal', box(0.15, 0.17, 0.05), ['#5f7062', '#2f5a80', '#a8621a', '#26346e'][T], { at: [0.96, 0.015, 0], spin: (-30.4 + i * 7.6) * DEG });
    const bolt = (g, s) => g('glow', plate([[0.11, 0.0], [0.02, 0.05], [0.03, 0.01], [-0.1, 0.03], [-0.01, -0.045], [-0.015, -0.005]].map(([x, z]) => [x * s, z * s]), { h: 0.012, bevel: 0 }), '#ffd21a', { k: 1.7 });
    { const g = at(b, 0.82, T ? -22 : 24, 0.15); g('gloss', plate([[0.12, 0], [-0.08, 0.11], [-0.08, -0.11]], { h: 0.014, bevel: 0.003, seg: 1 }), '#1a1d24'); const k = at(b, 0.81, T ? -22 : 24, 0.163); bolt(k, 0.8); }
    const ins = [[-12, 0, 12], [-4, 10, 24], [-24, -8, 8, 24], [-31, 31]][T]; for (const a of ins) insul(at(b, 0.7, a, 0.13), 0, 0, 0.17 + T * 0.015, 1.05 + T * 0.1, T >= 2 ? '#e9e4d6' : '#8a3b22');
    for (const s of [-1, 1]) { // hai cánh: thùng dầu, rồi cột sắt, rồi ống phóng điện
      if (T <= 1) { const g = at(b, 0.76, s * 62, -0.01); g('metal', cyl(0.14 + T * 0.02, 0.14 + T * 0.02, 0.2, 18), T ? '#8a9aa8' : '#6d7d70', { at: [0, 0.06, 0] }); g('metal', torus(0.14 + T * 0.02, 0.018, 5, 20), b.trim, { at: [0, 0.16, 0] }); if (T) insul(g, 0, 0, 0.32, 1, '#8a3b22'); b.add('gloss', pipe([P(0.7, s * 14, 0.3 - 0.02), P(0.7, s * 38, 0.2), P(0.76, s * 62, T ? 0.31 : 0.17)], 0.014, 10, 5), '#15181e'); }
      else { const g = at(b, 0.62, s * 62, 0), h = T === 3 ? 0.52 : 0.46; for (const z of [-0.09, 0.09]) g('metal', bar([0, 0, z * 1.6], [h, 0.12, z * 0.3], 0.018, 5), '#c8d2de'); for (let i = 0; i < 4; i++) g('metal', bar([0.05 + i * 0.1, 0.02 + i * 0.024, (i % 2 ? 1 : -1) * (0.13 - i * 0.025)], [0.15 + i * 0.1, 0.045 + i * 0.024, (i % 2 ? -1 : 1) * (0.105 - i * 0.025)], 0.011, 4), '#a8b4c2'); for (const x of [0.22, 0.38]) { g('metal', box(0.03, 0.03, 0.44 - x * 0.3), b.trim, { at: [x, 0.05 + x * 0.25, 0] }); for (const z of [-1, 1]) g('gloss', cyl(0.02, 0.026, 0.07, 8), '#6fe0ff', { at: [x, 0.09 + x * 0.25, z * (0.2 - x * 0.15)] }); }
        zig(at(b, 0.8, 0, 0.0), [-0.08, 0.32, s * 0.22], [0.05, 0.16, s * 0.72], 0.014, '#9fe0ff', 3, 11 + s); }
    }
    if (T === 3) { const g = at(b, 0.82, 0, 0.13); g('metal', torus(0.25, 0.055, 8, 26), '#ffc53d', { at: [0.02, 0.06, 0] }); g('glow', ball(0.17, 14, 10), '#6fd0ff', { at: [0.02, 0.1, 0], k: 1.9 }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.6; zig(g, [0.05, 0.14, 0], [0.05 + cos(a) * 0.3, 0.05, sin(a) * 0.34], 0.011, '#dff6ff', 3, i + 20); } }
    pulse(b, 11, 0.8, 0.3);
  },
  'du-quay'(b, T) {
    base(b, 3, ['#a83a2a', '#2a5ab0', '#7a2a90', '#14284e'][T], { mat: 'gloss', outer: (t) => 0.84 + 0.03 * abs(sin(t * PI * 9)), n: 36 });
    const C = ['#ff4a3a', '#ffd23f', '#3fe0b0', '#4f9dff', '#ff7ac0', '#ff9a2a'], W = [];
    const wheel = (r, a, R0, n, c, spin, lit, y = 0.13) => {
      const s = b.sub(), f = (m, g, k, o) => s.add(m, g, k, o); f('metal', new THREE.TorusGeometry(R0, 0.02, 4, T === 3 ? 18 : 24).rotateX(HALF), c); f('metal', new THREE.TorusGeometry(R0 * 0.62, 0.012, 3, 18).rotateX(HALF), c); f('metal', cyl(0.05, 0.05, 0.07, 12), b.trim);
      for (let i = 0; i < n; i++) { const q = i / n * TAU; f('metal', bar([0, 0, 0], [cos(q) * R0, 0, sin(q) * R0], 0.009, 4), '#e8eef6'); f('gloss', box(0.09, 0.08, 0.09), C[i % 6], { rot: [0, -q, 0], at: [cos(q) * R0, 0.03, sin(q) * R0] }); f('gloss', cyl(0.066, 0.012, 0.035, 6), '#fff6e0', { at: [cos(q) * R0, 0.085, sin(q) * R0] }); if (lit) f('glow', ball(0.017, 6, 5), i % 2 ? '#fff29a' : '#8ff0ff', { at: [cos(q + PI / n) * R0, 0.02, sin(q + PI / n) * R0], k: 2.2 }); }
      s.group.position.set(...P(r, a, y)); s.group.rotation.order = 'YXZ'; W.push([s.group, spin]);
      for (const z of [-1, 1]) at(b, r, a, 0)('metal', bar([-0.2, -0.06, z * 0.14], [0, y - 0.02, z * 0.02], 0.02, 6), '#8794a8'); return s;
    };
    const cap = (a, s, c) => { const f = at(b, 0.74, a, -0.03, 0, s); f('gloss', cyl(0.13, 0.13, 0.12, 10), '#fff3dc', { at: [0, 0.05, 0] }); f('gloss', cyl(0.18, 0.012, 0.13, 10), c, { at: [0, 0.17, 0] }); f('glow', ball(0.028, 8, 6), '#fff29a', { at: [0, 0.245, 0], k: 2 }); };
    if (T === 0) { wheel(0.82, 0, 0.27, 6, '#e8eef6', 0.5); cap(50, 1, '#ff4a3a'); cap(-50, 1, '#ffd23f'); }
    if (T === 1) { wheel(0.82, 0, 0.29, 9, '#ffd23f', 0.6, 1); cap(48, 1.1, '#4f9dff'); cap(-48, 1.1, '#ff7ac0'); cap(72, 0.75, '#3fe0b0'); cap(-72, 0.75, '#3fe0b0'); }
    if (T === 2) { wheel(0.82, 32, 0.28, 7, '#ff7ac0', 0.7, 1); wheel(0.82, -32, 0.28, 7, '#5affe0', -0.7, 1, 0.1); cap(75, 0.9, '#ffc53d'); cap(-75, 0.9, '#ffc53d'); cap(0, 0.8, '#4f9dff'); }
    if (T === 3) { const w = wheel(0.82, 0, 0.29, 8, '#ffc53d', 0.8, 0, 0.12); w.add('glow', ball(0.11, 14, 8), '#ffd23f', { scale: [1, 0.6, 1], at: [0, 0.04, 0], k: 1.9 }); for (let i = 0; i < 8; i++) w.add('metal', leaf(0.13, 0.06, 0.014, { p: 0.2 }), '#ffb020', { rot: [0, i / 8 * TAU, 0], at: [cos(i / 8 * TAU) * 0.08, 0.05, -sin(i / 8 * TAU) * 0.08] }); for (const s of [-1, 1]) { const m = wheel(0.82, s * 54, 0.2, 5, '#8fd0ff', -s * 1.1, 0, 0.08); m.add('glow', plate(leafPts(0.2, 0.1, { bend: 0.1 }), { h: 0.02, bevel: 0.004, seg: 1 }), '#e0f4ff', { at: [-0.1, 0.04, -0.04], k: 1.7 }); } }
    b.anim((t, st) => { for (const [g, s] of W) { g.rotation.y = t * s * (1 + (st.flash || 0) * 6); } });
  },
  'tam-set'(b, T) {
    base(b, 3, '#2c3242', { outer: (t) => 0.7 + 0.05 * abs(sin(t * PI * 5)), n: 20 });
    const stone = ['#8a8276', '#5f6b7c', '#3d5a86', '#23407a'][T], k = [0.8, 0.9, 1, 1.1][T], W = [40, 45, 50, 34][T];
    // Cán rìu chạy dọc theo cung, hai đầu bịt; lưỡi trăng xoè ra khỏi vành, sống nhọn hướng vào.
    b.add('matte', horn([P(0.7, -84, 0.03), P(0.7, -42, 0.08), P(0.7, 0, 0.1), P(0.7, 42, 0.08), P(0.7, 84, 0.03)], () => 0.05, () => 0.05, 22, 8), '#5a2f16'); for (const a of [-80, -62, 62, 80]) b.add('metal', torus(0.062, 0.02, 5, 16), b.trim, { rot: [HALF, 0, 0], at: [0.7, a % 80 ? 0.055 : 0.035, 0], spin: a * DEG });
    const edge = []; const n = 12; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1; edge.push([(1.0 + 0.13 * (1 - abs(t) ** 3)) * cos(t * W * k * DEG), (1.0 + 0.13 * (1 - abs(t) ** 3)) * sin(t * W * k * DEG)]); } const back = [[0.79 * cos(11 * DEG), 0.79 * sin(11 * DEG)], [0.66, 0.11], [0.66, -0.11], [0.79 * cos(11 * DEG), -0.79 * sin(11 * DEG)]];
    b.add(T < 1 ? 'matte' : 'metal', plate(edge.concat(back), { y: 0.03, h: 0.14, bevel: 0.05, seg: 2 }), stone, { to: ['#b8b0a0', '#c8d4e2', '#8fd0ff', '#ffe08a'][T], axis: 'r' });
    b.add('glow', pipe(edge.map(([x, z]) => [x * 0.995, 0.1, z * 0.995]), 0.014 + T * 0.002, 18, 5), ['#7ad4ff', '#7ad4ff', '#9fe6ff', '#fff2b0'][T], { k: 2.4 });
    const f = at(b, 0.84, 0, 0.175); f('metal', torus(0.075, 0.02, 6, 20), b.trim); f('glow', gem(0.06), '#dff6ff', { k: 2.4 });
    for (const s of [-1, 1]) { zig(f, [0.02, 0, s * 0.09], [0.12, -0.02, s * (0.34 + T * 0.05)], 0.013, '#8fe0ff', 2.6, 30 + s); for (let i = 0; i < 2; i++) f('metal', new THREE.TorusGeometry(0.045, 0.01, 4, 14, PI * 1.5).rotateX(HALF), b.trim, { at: [0.0 + i * 0.12, 0.0, s * (0.18 + i * 0.05)] }); }
    if (T === 2) for (const s of [-1, 1]) { const g = at(b, 0.7, s * 64, 0.08, 0); g('metal', plate(leafPts(0.3, 0.2, { p: 0.75 }), { h: 0.08, bevel: 0.025, seg: 1, y: -0.04 }), stone, { to: '#cfe8ff', axis: 'r' }); }
    if (T === 3) for (const s of [-1, 1]) { const g = at(b, 0.7, s * 66, 0.09, 0), o = []; for (let i = 0; i <= 8; i++) { const a = lerp(-1.25, 1.25, i / 8); o.push([0.1 + cos(a) * 0.33, sin(a) * 0.27]); } g('metal', plate(o.concat([[-0.03, 0.05], [-0.03, -0.05]]), { h: 0.1, bevel: 0.035, seg: 1, y: -0.05 }), '#2f6ad8', { to: '#bfe8ff', axis: 'r' }); g('glow', pipe(o.map(([x, z]) => [x, 0.0, z]), 0.016, 10, 4), '#9fe6ff', { k: 2.4 }); g('glow', gem(0.045), '#dff6ff', { at: [0.12, 0.07, 0], k: 2.4 }); }
    if (T >= 3) { for (const a of [-30, -15, 0, 15, 30]) { b.add('glow', horn([P(0.98, a, 0.06), P(1.06, a + 3, 0.1), P(1.14, a - 1, 0.12)], (t) => 0.03 * (1 - t) + 0.002, (t) => 0.02 * (1 - t) + 0.002, 5, 4), '#ffe86a', { k: 2.2 }); } for (let i = 0; i < 3; i++) b.add('metal', ball(0.07, 12, 8), '#ffc53d', { at: P(0.62, -20 + i * 20, 0.14), scale: [1, 0.6, 1] }); }
    pulse(b, 7, 0.8, 0.35);
  },

  // ═════════════ GIÓ
  'dieu-giay'(b, T) {
    base(b, 1, '#c8a060', { mat: 'matte', outer: 0.66 });
    const f = at(b, 0.8, 0, 0.09, 0, 1, 10), paper = (pts, c, c2, y = 0) => f('gloss', plate(pts, { h: 0.016, bevel: 0.004, seg: 1, y }), c, c2 ? { to: c2, axis: 'r' } : {}), rod = (p, q) => f('matte', bar(p, q, 0.009, 5), '#7a4a1a');
    const tail = (a, z, n, c) => { let x = -0.2; for (let i = 0; i < n; i++) { const th = i * 0.55 + a; b.add('gloss', plate([[0.05, 0.035], [0, 0.0], [0.05, -0.035], [-0.05, -0.035], [0, 0], [-0.05, 0.035]].slice(0, 6), { h: 0.012, bevel: 0 }), c[i % c.length], { rot: [0, th, 0], at: P(0.66 + 0.05 * sin(i * 1.4), z + Math.sign(z || 1) * i * 6.5, 0.04 + 0.015 * (i % 2)) }); } };
    if (T <= 1) { const w = T ? 0.3 : 0.25; paper([[0.28, 0], [0.02, w], [-0.24, 0]], '#e8321f'); paper([[0.28, 0], [-0.24, 0], [0.02, -w]], T ? '#2f8cff' : '#ffc53d'); rod([0.28, 0.022, 0], [-0.24, 0.022, 0]); rod([0.02, 0.022, w], [0.02, 0.022, -w]); f('gloss', cyl(0.05, 0.05, 0.02, 14), '#fff6e0', { at: [0.02, 0.02, 0] }); tail(0, 5, 4, ['#ffd23f', '#e8321f']); if (T) { tail(1, -5, 4, ['#3fe0b0', '#fff']); for (const s of [-1, 1]) f('gloss', leaf(0.2, 0.05, 0.014), '#ffd23f', { rot: [0, -s * 2.3, 0], at: [0.0, 0, s * w] }); } }
    if (T === 2) { for (const s of [-1, 1]) { f('gloss', leaf(0.42, 0.26, 0.018, { p: 0.7 }), '#ff7a1a', { rot: [0, -s * 0.85, 0], at: [0, 0, s * 0.02], to: '#ffe04a', axis: 'r' }); f('gloss', leaf(0.3, 0.2, 0.018, { p: 0.65 }), '#2f8cff', { rot: [0, -s * 2.0, 0], at: [-0.02, -0.01, s * 0.02], to: '#8ff0ff', axis: 'z' }); f('gloss', cyl(0.05, 0.05, 0.03, 12), '#14284e', { at: [0.2, 0.01, s * 0.22] }); f('glow', cyl(0.025, 0.025, 0.036, 10), '#fff6c0', { at: [0.2, 0.012, s * 0.22], k: 1.5 }); f('matte', pipe([[0.1, 0.02, s * 0.02], [0.26, 0.06, s * 0.06], [0.33, 0.06, s * 0.13]], 0.008, 6, 4), '#2a1a10'); } f('matte', new THREE.CapsuleGeometry(0.035, 0.26, 3, 8).rotateZ(HALF), '#3a2214', { at: [0, 0.02, 0] }); }
    if (T === 3) { for (const s of [-1, 1]) for (let i = 0; i < 5; i++) f('gloss', leaf(0.44 - i * 0.045, 0.12, 0.02, { p: 0.6 }), i % 2 ? '#ffc53d' : '#ff3a1a', { rot: [0.1 * s, -s * (0.55 + i * 0.32), 0], at: [0.02 - i * 0.025, 0.02 - i * 0.008, s * 0.03], to: '#fff0a0', axis: 'r' }); f('gloss', horn([[-0.16, 0.02, 0], [0.05, 0.04, 0], [0.2, 0.07, 0], [0.3, 0.06, 0]], (t) => 0.06 * (1 - t * 0.5), (t) => 0.05 * (1 - t * 0.5), 10, 8), '#e8321f', { to: '#ffb02a', axis: 'r' }); f('metal', new THREE.ConeGeometry(0.03, 0.09, 6), '#ffc53d', { rot: [0, 0, -HALF], at: [0.33, 0.06, 0] }); for (const z of [-0.04, 0, 0.04]) f('gloss', leaf(0.12, 0.035, 0.012), '#ff5a2a', { rot: [0, z * 12, 0.7], at: [0.26, 0.08, z] }); for (const s of [-1, 0, 1]) { f('gloss', pipe([[-0.14, 0.02, s * 0.03], [-0.2, 0.03, s * 0.22], [-0.12, 0.02, s * 0.4]], 0.016, 8, 5), '#ffc53d'); } f('glow', gem(0.035), '#7affdc', { at: [0.06, 0.1, 0], k: 2.4 }); tail(0, 8, 3, ['#ff5a2a', '#ffc53d']); tail(0, -8, 3, ['#ff5a2a', '#ffc53d']); }
    b.anim((t, st) => { b.group.rotation.x = 0.025 * sin(t * 3 + 1) * (1 + (st.flash || 0) * 3); });
  },
  'may-bay-giay'(b, T) {
    base(b, 1, ['#8a6a44', '#4a5a7a', '#3a4a5a', '#2a2a44'][T], { mat: 'matte', outer: 0.64 });
    const jet = (r, a, y, s, c, c2, lines) => { const f = at(b, r, a, y, a * -0.3, s, 8), tri = (A, B, C, col) => { const g = new THREE.BufferGeometry(), v = [...A, ...B, ...C], e = 0.012, w = v.map((q, i) => (i % 3 === 1 ? q - e : q)); g.setAttribute('position', new THREE.Float32BufferAttribute([...v, ...C.map((q, i) => (i === 1 ? q - e : q)), ...B.map((q, i) => (i === 1 ? q - e : q)), ...A.map((q, i) => (i === 1 ? q - e : q))], 3)); g.computeVertexNormals(); f('gloss', g, col); void w; };
      for (const s2 of [-1, 1]) { const A = [0.34, 0, 0], B = [-0.22, 0.05, s2 * 0.27], C = [-0.24, 0.035, s2 * 0.035]; if (s2 > 0) tri(A, C, B, c); else tri(A, B, C, c2 || c); const D = [-0.24, -0.09, 0]; if (s2 > 0) tri(A, D, C, '#c8ccd4'); else tri(A, C, D, '#aab0bc'); if (lines) for (let i = 1; i < 4; i++) f('gloss', bar([0.34 - i * 0.14, 0.014 + i * 0.01, s2 * (0.02 + i * 0.012)], [0.34 - i * 0.14, 0.016 + i * 0.013, s2 * i * 0.062], 0.004, 3), '#3a7ae0'); f('gloss', bar([0.3, 0.01, s2 * 0.012], [-0.23, 0.042, s2 * 0.036], 0.006, 3), '#8a94a8'); } };
    const trail = (r, a, L, c) => b.add('glow', horn([P(r, a, 0.02), P(r - L * 0.5, a, 0.01), P(r - L, a, 0.0)], (t) => 0.018 * (1 - t) + 0.002, (t) => 0.01 * (1 - t) + 0.002, 4, 4), c, { k: 1.5 });
    if (T === 0) jet(0.82, 0, 0.09, 0.95, '#fdfdf8', '#f0f0ea', 1);
    if (T === 1) { jet(0.82, 0, 0.09, 1.14, '#ff5a3a', '#ffd23f'); at(b, 0.8, 0, 0.14)('gloss', plate(starPts(5, 0.03, 0.07), { h: 0.012, bevel: 0 }), '#ffffff', { at: [-0.07, 0, 0.1] }); }
    if (T === 2) { jet(0.93, 0, 0.13, 0.72, '#3fe0b0', '#8ffadc'); jet(0.76, 20, 0.06, 0.68, '#fdfdf8', '#dfe8f0', 1); jet(0.76, -20, 0.06, 0.68, '#fdfdf8', '#dfe8f0', 1); }
    if (T === 3) { jet(0.97, 0, 0.16, 0.66, '#ffc53d', '#ffe89a'); for (const s of [-1, 1]) { jet(0.86, s * 15, 0.1, 0.55, '#ff4a6a', '#ff8aa0'); jet(0.72, s * 26, 0.04, 0.5, '#4f9dff', '#a8d0ff'); trail(0.78, s * 15, 0.2, '#ff9ab0'); trail(0.64, s * 26, 0.1, '#8fd0ff'); } trail(0.85, 0, 0.28, '#fff0a0'); }
    b.anim((t, st) => { b.group.position.y = 0.008 * sin(t * 4) + (st.flash || 0) * 0.05; });
  },
  'bong-bong'(b, T) {
    base(b, 1, '#d8c8f0', { mat: 'gloss', outer: 0.72 });
    const bal = (r, a, y, s, c) => { const f = at(b, r, a, y, 0, s); f('gloss', ball(0.17, 18, 13), c, { scale: [1.12, 0.95, 1] }); f('gloss', new THREE.ConeGeometry(0.03, 0.05, 8), c, { rot: [0, 0, -HALF], at: [-0.2, -0.02, 0] }); f('glow', ball(0.026, 8, 6), '#ffffff', { at: [0.06, 0.135, -0.06], scale: [1.6, 0.4, 1], k: 1.1 }); b.add('matte', pipe([P(r - 0.2 * s, a, y - 0.02), P(0.62, a * 0.4, y * 0.4), P(0.57, 0, -0.02)], 0.006, 8, 3), '#fff6e0'); };
    if (T === 0) bal(0.88, 0, 0.08, 1.15, '#ff2f3f');
    if (T === 1) { bal(0.87, 15, 0.07, 0.98, '#3fb0ff'); const f = at(b, 0.87, -15, 0.05, 0); f('metal', plate(starPts(5, 0.12, 0.24), { h: 0.12, bevel: 0.045, seg: 2, y: -0.04 }), '#ffc53d'); b.add('matte', pipe([P(0.72, -14, 0.03), P(0.57, 0, -0.02)], 0.006, 4, 3), '#fff6e0'); }
    if (T === 2) [[0.96, 0, 0.1, '#ff2f3f'], [0.88, 21, 0.06, '#ffd23f'], [0.88, -21, 0.06, '#3fe0b0'], [0.74, 11, 0.13, '#4f9dff'], [0.74, -11, 0.13, '#ff7ac0']].forEach(([r, a, y, c]) => bal(r, a, y, 0.76, c));
    if (T === 3) { const f = at(b, 0.93, 0, 0.1); for (let i = 0; i < 10; i++) f('gloss', new THREE.SphereGeometry(0.215, 4, 12, i / 10 * TAU, TAU / 10).rotateZ(-HALF), ['#ff3a2a', '#fff6e0'][i % 2], { scale: [1.05, 0.72, 1.2] }); f('metal', torus(0.21, 0.014, 5, 24), b.trim, { rot: [0, 0, HALF], scale: [1, 0.72, 1.2] }); const g = at(b, 0.63, 0, 0.03); g('matte', box(0.13, 0.13, 0.17, 0.02), '#a8682e'); g('metal', torus(0.09, 0.016, 5, 14), b.trim, { at: [0, 0.07, 0], scale: [0.85, 1, 1.1] }); g('glow', new THREE.ConeGeometry(0.045, 0.1, 8), '#ffa02a', { rot: [0, 0, -HALF], at: [0.09, 0.05, 0], k: 2.2 }); for (const s of [-1, 1]) { b.add('matte', bar(P(0.65, s * 7, 0.08), P(0.82, s * 13, 0.13), 0.007, 4), '#fff6e0'); b.add('gloss', plate([[0, 0], [0.12, 0.05], [0, 0.1]], { h: 0.014, bevel: 0 }), '#3fe0b0', { at: P(0.8, s * 22, 0.12) }); } }
    b.anim((t, st) => { b.group.position.y = 0.01 * sin(t * 2.2); b.group.scale.setScalar(1 + (st.flash || 0) * 0.08); });
  },
  'may-say'(b, T) {
    base(b, 1, ['#f0c0d0', '#2a2d36', '#5a2a86', '#39414e'][T], { mat: 'gloss', outer: 0.7 });
    const dry = (f, c, c2, wide) => { f('gloss', lathe([[0.001, -0.2], [0.08, -0.19], [0.125, -0.12], [0.125, 0.0], [0.09, 0.12], [0.075, 0.2], [0.08, 0.2], [0.001, 0.14]], 20), c, { rot: [0, 0, -HALF] }); f('metal', torus(0.125, 0.012, 5, 20), b.trim, { rot: [0, 0, HALF], at: [-0.1, 0, 0] }); f('glow', cyl(0.062, 0.062, 0.01, 14), '#ff9a3a', { rot: [0, 0, HALF], at: [0.19, 0, 0], k: 2 }); for (let i = 0; i < 4; i++) f('gloss', box(0.012, 0.014, 0.16), '#20242c', { at: [-0.17 + i * 0.03, 0.095 + (i > 1 ? 0.025 : 0), 0] }); if (wide) f('gloss', lathe([[0.075, 0.18], [0.17, 0.27], [0.18, 0.3], [0.16, 0.3], [0.001, 0.22]], 18), c2, { rot: [0, 0, -HALF] }); };
    const grip = (f, s, c) => { f('gloss', horn([[-0.08, -0.01, s * 0.06], [-0.1, -0.01, s * 0.2], [-0.13, -0.01, s * 0.34]], () => 0.05, () => 0.045, 8, 9), c); f('glow', box(0.03, 0.03, 0.06), '#5affc0', { at: [-0.09, 0.04, s * 0.19], k: 1.7 }); };
    if (T === 0) { const f = at(b, 0.86, -8, 0.06); dry(f, '#ff6fa8'); grip(f, 1, '#ff6fa8'); }
    if (T === 1) { const f = at(b, 0.8, -8, 0.06, 0, 1.08); dry(f, '#14161c', '#ff3a5a', 1); grip(f, 1, '#14161c'); }
    if (T === 2) for (const s of [-1, 1]) { const f = at(b, 0.82, s * 14, 0.06, s * -4, 0.98); dry(f, s > 0 ? '#ffc53d' : '#b04bff', '#ffffff', 1); if (s > 0) grip(f, 0.6, '#ffc53d'); else grip(f, -0.6, '#b04bff'); }
    if (T === 3) { const f = at(b, 0.83, 0, 0.07, 0, 1.12); f('metal', lathe([[0.13, -0.25], [0.19, -0.2], [0.215, -0.05], [0.2, 0.1], [0.13, 0.25], [0.12, 0.24], [0.16, 0.05], [0.001, 0.0]], 24), '#e8eef6', { rot: [0, 0, -HALF], scale: [1, 0.8, 1] }); f('gloss', torus(0.205, 0.026, 6, 26), '#e8321f', { rot: [0, 0, HALF], scale: [1, 0.8, 1], at: [-0.06, 0, 0] }); f('glow', horn([[0.2, 0, 0], [0.27, 0, 0], [0.31, 0, 0]], (t) => 0.105 * (1 - t) + 0.01, (t) => 0.085 * (1 - t) + 0.01, 5, 10), '#5ad8ff', { k: 2.4 }); for (const s of [-1, 1]) { f('metal', plate([[-0.12, 0], [0.08, 0], [-0.02, s * 0.24], [-0.16, s * 0.24]], { h: 0.035, bevel: 0.01, seg: 1 }), '#8794a8', { at: [0, -0.02, s * 0.19] }); f('glow', ball(0.026, 8, 6), s > 0 ? '#ff4a3a' : '#5affa0', { at: [-0.1, 0.02, s * 0.42], k: 2 }); } }
    pulse(b, 10, 0.85, 0.2);
  },
  'ga-gio'(b, T) {
    base(b, 1, '#4a4f58', { outer: 0.68 });
    const cu = ['#3f9a80', '#c8782e', '#d89a2a', '#ffc53d'][T], hi = ['#8fe0c0', '#ffb070', '#ffe08a', '#fff2b0'][T], f = at(b, 0.83, 0, 0.09, 90, [0.92, 1.02, 0.86, 1.08][T], 0);
    // Gà nằm nghiêng: đầu về phía +z, đuôi xoè về phía -z, chân gác lên mũi tên chỉ hướng.
    f('metal', plate([[0.2, -0.1], [0.24, -0.2], [0.31, -0.22], [0.33, -0.14], [0.3, -0.06], [0.24, 0.06], [0.12, 0.13], [-0.02, 0.13], [-0.14, 0.05], [-0.16, -0.05], [-0.06, 0.0], [0.08, -0.01]], { h: 0.07, bevel: 0.022, seg: 2, y: -0.02 }), cu, { to: hi, axis: 'r' });
    f('metal', new THREE.ConeGeometry(0.026, 0.09, 6), '#ffd23f', { rot: [0, 0, -HALF], at: [0.37, 0.015, -0.17] }); for (let i = 0; i < 3; i++) f('gloss', ball(0.032, 8, 6), '#e0142a', { at: [0.25 + i * 0.04, 0.02, -0.245 - (i % 2) * 0.012] }); f('gloss', ball(0.026, 7, 5), '#e0142a', { at: [0.335, 0.02, -0.095], scale: [0.8, 1, 1.5] }); f('glow', ball(0.014, 6, 5), T === 3 ? '#ff3a2a' : '#ffffff', { at: [0.29, 0.056, -0.17], k: 1.8 });
    const nt = [3, 5, 5, 6][T]; for (let i = 0; i < nt; i++) f('metal', leaf(0.3 + (T === 3 ? 0.03 : 0), 0.075, 0.03, { bend: -0.07, p: 0.6 }), i % 2 ? hi : cu, { rot: [0, HALF * 1.75 - i * (1.45 / nt) + 0.1, 0], at: [-0.1, 0.01 + i * 0.006, 0.0], ...(T >= 1 && i % 2 && { to: '#e0142a', axis: 'z' }) });
    f('metal', leaf(0.2, 0.11, 0.025, { bend: 0.02 }), hi, { rot: [0, 2.9, 0], at: [0.12, 0.06, 0.05] });
    f('metal', bar([0.03, 0, 0.1], [0.03, -0.02, 0.24], 0.012, 5), '#ffd23f'); f('metal', bar([-0.36, -0.03, 0.24], [0.36, -0.03, 0.24], 0.016, 6), '#20242c'); f('metal', plate([[0.43, 0], [0.32, 0.07], [0.32, -0.07]], { h: 0.03, bevel: 0.006, seg: 1 }), b.trim, { at: [0, -0.045, 0.24] });
    if (T === 2) { const g = at(b, 0.83, 0, 0.02); g('metal', new THREE.TorusGeometry(0.27, 0.018, 5, 30).rotateX(HALF), b.trim); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; g('metal', plate([[0.32, 0], [0.24, 0.055], [0.24, -0.055]], { h: 0.03, bevel: 0.006, seg: 1 }), '#e8eef6', { rot: [0, a, 0], at: [0, 0, 0] }); } }
    if (T === 3) for (const s of [0, 1]) for (let i = 0; i < 4; i++) f('metal', leaf(0.3 - i * 0.03, 0.085, 0.024, { p: 0.65 }), i % 2 ? '#ff7a1a' : '#ffe08a', { rot: [0, (s ? 0.75 : 2.05) + i * 0.3, 0.12], at: [0.05, 0.05 - i * 0.006, -0.02] });
    b.anim((t, st) => { shine(b, 1 + (st.flash || 0) * 2); b.group.rotation.y = 0.035 * sin(t * 1.6); });
  },
  'bu-me-rang'(b, T) {
    base(b, 1, ['#6a3a1a', '#5a4a3a', '#2a4a5a', '#2a2f5a'][T], { mat: 'matte', outer: 0.7 });
    const arm = (f, yaw, L, c, tip) => { f(T >= 2 ? 'metal' : 'gloss', plate(leafPts(L, 0.15, { p: 0.3, base: 0.8 }), { h: 0.06, bevel: 0.022, seg: 2, y: -0.03 }), c, { rot: [0, yaw, 0] }); for (let i = 0; i < 3; i++) f('gloss', box(0.022, 0.012, 0.1 - i * 0.008), ['#fff3dc', '#e8321f', '#fff3dc'][i], { rot: [0, yaw, 0], at: [cos(yaw) * (0.13 + i * 0.045), 0.033, -sin(yaw) * (0.13 + i * 0.045)] }); if (tip) f('metal', plate(leafPts(L * 0.42, 0.13, { p: 0.35, base: 0.9 }), { h: 0.075, bevel: 0.025, seg: 1, y: -0.036 }), '#f0b050', { rot: [0, yaw, 0], at: [cos(yaw) * L * 0.62, 0, -sin(yaw) * L * 0.62] }); };
    if (T <= 1) { const f = at(b, 1.0, 0, 0.07, 0, T ? 1.08 : 0.98), y = 2.08; arm(f, y, 0.44, '#a8562a', T); arm(f, -y, 0.44, '#a8562a', T); f('gloss', cyl(0.07, 0.07, 0.065, 14), '#8a3f1a', { at: [-0.03, 0, 0] }); if (T) f('metal', torus(0.05, 0.014, 5, 16), b.trim, { at: [-0.03, 0.035, 0] }); }
    if (T === 2) { const f = at(b, 0.85, 0, 0.08, 0, 0.98); for (let i = 0; i < 3; i++) arm(f, i / 3 * TAU + 0.0, 0.3, '#3fc8d0', 0); for (let i = 0; i < 3; i++) f('metal', plate(leafPts(0.2, 0.1, { bend: 0.06 }), { h: 0.05, bevel: 0.015, seg: 1, y: -0.02 }), '#ffc53d', { rot: [0, i / 3 * TAU + 0.35, 0], at: [cos(i / 3 * TAU) * 0.15, 0, -sin(i / 3 * TAU) * 0.15] }); f('metal', cyl(0.075, 0.075, 0.08, 16), '#ffc53d'); f('glow', gem(0.04), '#7affdc', { at: [0, 0.05, 0], k: 2.2 }); }
    if (T === 3) { const o = [], n = 16; for (let i = 0; i <= n; i++) { const a = lerp(-2.1, 2.1, i / n); o.push([cos(a) * 0.3, sin(a) * 0.36]); } for (let i = n; i >= 0; i--) { const a = lerp(-2.0, 2.0, i / n); o.push([cos(a) * 0.23 - 0.09, sin(a) * 0.29]); } const f = at(b, 0.83, 0, 0.09); f('metal', plate(o, { h: 0.09, bevel: 0.035, seg: 2, y: -0.04 }), '#eaf4ff', { to: '#8fd8ff', axis: 'r' }); f('glow', pipe(o.slice(1, n).map(([x, z]) => [x * 1.01, 0.01, z * 1.01]), 0.013, 24, 5), '#aefff0', { k: 2.4 }); f('glow', plate(starPts(5, 0.045, 0.1), { h: 0.04, bevel: 0.008, seg: 1 }), '#ffe04a', { at: [-0.04, 0, 0], k: 1.6 }); for (const s of [-1, 1]) f('glow', gem(0.03), '#aefff0', { at: [-0.1, 0.04, s * 0.17], k: 2 }); }
    b.anim((t, st) => { shine(b, 0.9 + 0.15 * sin(t * 4) + (st.flash || 0)); b.group.position.y = (st.flash || 0) * 0.04; });
  },
  'quat-tran'(b, T) {
    base(b, 2, ['#5a4a3a', '#4a3020', '#3a3040', '#2a3a4a'][T], { mat: 'matte', outer: 0.72 });
    const f = at(b, 0.8, 0, 0.08), wood = ['#c8925a', '#8a4a22', '#6a2f1a', '#dfe7f2'][T];
    const blade = (yaw, L, w, c = wood) => { f(T === 3 ? 'metal' : 'gloss', plate([[0.16, w * 0.32], [L * 0.5, w * 0.5], [L * 0.94, w * 0.5], [L, w * 0.3], [L, -w * 0.3], [L * 0.94, -w * 0.5], [L * 0.5, -w * 0.5], [0.16, -w * 0.32]], { h: 0.024, bevel: 0.008, seg: 1 }), c, { rot: [0.1, yaw, 0] }); f('metal', bar([cos(yaw) * 0.09, 0.02, -sin(yaw) * 0.09], [cos(yaw) * 0.24, 0.03, -sin(yaw) * 0.24], 0.02, 6), b.trim); };
    const motor = (r) => { f('metal', lathe([[0.001, -0.05], [r, -0.04], [r * 1.1, 0.02], [r * 0.85, 0.08], [r * 0.4, 0.11], [0.001, 0.115]], 22), T === 3 ? '#ffc53d' : '#e8e2d2'); f('metal', torus(r * 1.05, 0.013, 5, 22), b.trim, { at: [0, 0.03, 0] }); };
    const yaws = { 0: [0, 1.95, -1.95], 1: [0, 1.0, -1.0, 2.0, -2.0], 2: [0, 1.0, -1.0, 2.0, -2.0] }[T];
    const len = (y) => min(0.75, reach(0.8, y, 1.14) + (abs(y) > 1.7 ? 0.1 : 0));
    if (yaws) { yaws.forEach((y) => blade(y, len(y), T ? 0.17 : 0.2)); motor(T === 2 ? 0.12 : 0.13); }
    if (T === 0) f('matte', pipe([[0, 0.1, 0], [-0.06, 0.16, 0.05], [-0.16, 0.12, 0.14]], 0.008, 6, 4), '#fff6e0');
    if (T === 2) for (let i = 0; i < 5; i++) { const y = yaws[i] + 0.5, r = 0.2; f('metal', bar([0, 0.05, 0], [cos(y) * r, 0.07, -sin(y) * r], 0.012, 5), b.trim); f('glow', ball(0.055, 12, 8), '#ffe9a8', { at: [cos(y) * r, 0.1, -sin(y) * r], k: 1.5 }); f('gloss', cyl(0.05, 0.065, 0.03, 10), '#e0a02c', { at: [cos(y) * r, 0.06, -sin(y) * r] }); }
    if (T === 3) { for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const y = s * (0.62 + i * 0.26); f('metal', leaf(0.42 + i * 0.065, 0.12, 0.024, { p: 0.7 }), i % 2 ? '#3fc8a8' : '#eef4fa', { rot: [0.08 * s, y, 0.05], at: [0, 0.02 - i * 0.008, 0], to: '#ffffff', axis: 'z' }); } f('metal', leaf(0.33, 0.16, 0.03, { p: 0.5 }), '#ffc53d'); motor(0.14); f('glow', gem(0.055), '#7affdc', { at: [0, 0.14, 0], k: 2.4 }); }
    b.anim((t, st) => { shine(b, 0.95 + 0.1 * sin(t * 3) + (st.flash || 0)); b.group.rotation.y = 0.03 * sin(t * 5) * (1 + (st.flash || 0) * 3); });
  },
  'thuyen-buom'(b, T) {
    base(b, 2, '#1a5a78', { mat: 'gloss', outer: (t) => 0.9 + 0.04 * sin(t * PI * 8), n: 30 });
    // Thân thuyền cong sát lõi, buồm ngả ra vành nên nhìn từ trên thấy trọn cánh buồm.
    const wood = ['#5a9a2a', '#7a4522', '#6a3a1c', '#4a2410'][T], w = 0.095 + T * 0.008; b.add(T ? 'matte' : 'gloss', horn([P(0.7, -50, 0.13), P(0.67, -34, 0.02), P(0.66, 0, 0.0), P(0.68, 32, 0.02), P(0.76, 54, 0.15)], (t) => w * Math.pow(sin(PI * (0.1 + 0.84 * t)), 0.7), (t) => 0.085 * Math.pow(sin(PI * (0.1 + 0.84 * t)), 0.7), 22, 9), wood);
    const sail = (a, s, c, ribs) => { const f = at(b, 0.68, a, 0.05, 0, s, 17), top = [[0.04, -0.2], [0.44, -0.07], [0.45, 0.05], [0.33, 0.19], [0.04, 0.23]]; f('matte', bar([-0.02, -0.01, -0.02], [0.5, -0.01, -0.02], 0.02, 6), '#3a1f0e'); f('gloss', plate(top, { h: 0.028, bevel: 0.008, seg: 1 }), c[0]); for (let i = 0; i < ribs; i++) { const t = (i + 0.6) / ribs, x = lerp(0.06, 0.43, t); f('matte', bar([x, 0.036, lerp(-0.2, -0.08, t)], [x, 0.036, lerp(0.23, 0.08, t * t)], 0.011, 4), c[1]); } };
    if (T === 0) { sail(2, 1.0, ['#8ad03a', '#3f7a1a'], 0); const f = at(b, 0.68, 2, 0.05, 0, 1, 17); f('gloss', bar([0.05, 0.036, 0.01], [0.44, 0.036, 0.0], 0.014, 4), '#e0f8a0'); for (let i = 0; i < 4; i++) for (const q of [-1, 1]) f('gloss', bar([0.08 + i * 0.09, 0.034, 0.01], [0.14 + i * 0.085, 0.034, 0.01 + q * 0.13], 0.007, 3), '#4a8a1f'); }
    if (T === 1) { sail(12, 1.02, ['#c8521f', '#5a1f0a'], 4); sail(-26, 0.72, ['#d8762f', '#5a1f0a'], 3); }
    if (T === 2) { sail(31, 0.82, ['#e8a02a', '#7a3a0a'], 3); sail(0, 1.04, ['#d83a1a', '#5a0f0a'], 4); sail(-31, 0.82, ['#e8a02a', '#7a3a0a'], 3); }
    if (T === 3) { for (const [a, q, i] of [[36, 0.72, 1], [12, 1.0, 0], [-14, 1.0, 1], [-39, 0.76, 0]]) sail(a, q, [i ? '#f4ead0' : '#12b08a', i ? '#c88a1a' : '#ffd23f'], 3); b.add('metal', horn([P(0.76, 48, 0.12), P(0.84, 57, 0.15), P(1.0, 60, 0.12)], (t) => 0.06 * (1 - t) + 0.004, (t) => 0.06 * (1 - t) + 0.004, 8, 8), '#ffc53d'); for (const q of [-1, 1]) b.add('metal', horn([P(0.74, 50, 0.17), P(0.72 + q * 0.05, 57, 0.23), P(0.74 + q * 0.12, 54, 0.24)], (t) => 0.024 * (1 - t) + 0.003, (t) => 0.024 * (1 - t) + 0.003, 6, 5), '#ffc53d'); for (const a of [12, -14]) at(b, 0.87, a, 0.155, 0, 1, 17)('metal', plate(starPts(5, 0.035, 0.08), { h: 0.02, bevel: 0 }), a > 0 ? '#ffd23f' : '#e0341f'); }
    if (T >= 1) b.add('gloss', pipe([P(0.76, -42, 0.1), P(0.755, 0, 0.055), P(0.79, 44, 0.12)], 0.014, 10, 4), b.trim);
    b.anim((t, st) => { b.group.rotation.x = 0.02 * sin(t * 1.8); b.group.position.y = 0.006 * sin(t * 2.3) + (st.flash || 0) * 0.02; });
  },
  'cua-chop'(b, T) {
    base(b, 2, ['#8a7a64', '#a8683a', '#6a4a7a', '#1c5a58'][T], { mat: 'matte', outer: 0.7 });
    const green = ['#3a8a6a', '#2f9a7a', '#1f7a8a', '#ffc53d'][T];
    const shut = (a, s, open, y = 0.05) => { const f = at(b, 0.82, a, y, 0, s), W0 = 0.24; for (const z of [-W0 / 2, W0 / 2]) f('gloss', box(0.5, 0.04, 0.035, 0.008), green, { rot: [open, 0, 0], at: [0, -sin(open) * z, z * cos(open)] }); for (let i = 0; i < 7; i++) f('gloss', box(0.045, 0.014, W0), i % 2 ? '#5ac8a0' : '#7adcb8', { rot: [0, 0, 0.55], at: [-0.21 + i * 0.07, 0.01, 0] }); };
    const curtain = (a, dir) => { for (let i = 0; i < 3; i++) b.add('gloss', horn([P(0.74 + i * 0.09, a, 0.08), P(0.85 + i * 0.09, a + dir * 9, 0.13 - i * 0.02), P(0.92 + i * 0.09, a + dir * 20, 0.09)], (t) => 0.05 * (1 - t * 0.5), () => 0.012, 8, 6), '#fdfdf6'); };
    const frame = (a, w) => { const f = at(b, 0.82, a, 0.02); for (const s of [-1, 1]) { f('matte', box(0.56, 0.08, 0.05, 0.01), '#f2ead6', { at: [0, 0, s * w / 2] }); f('matte', box(0.05, 0.08, w, 0.01), '#f2ead6', { at: [s * 0.255, 0, 0] }); } f('glow', box(0.46, 0.01, w - 0.05), '#5affd0', { at: [0, -0.03, 0], k: 0.9 }); f('matte', box(0.46, 0.03, 0.025), '#f2ead6'); };
    if (T === 0) { frame(-14, 0.42); shut(22, 1, 0); curtain(-14, -1); }
    if (T === 1) { frame(0, 0.46); shut(32, 1.05, 0); shut(-32, 1.05, 0); curtain(-6, 1); }
    if (T === 2) { const f = at(b, 0.68, 0, 0.03), C = ['#ff4a5a', '#ffc53d', '#3fe0b0', '#4f9dff', '#b04bff']; for (let i = 0; i < 5; i++) f('glow', sector(0.12, 0.4, (-88 + i * 35.6) * DEG, (-55 + i * 35.6) * DEG, { h: 0.02, bevel: 0, n: 5 }), C[i], { k: 0.95 }); f('metal', new THREE.TorusGeometry(0.42, 0.03, 6, 24, PI).rotateX(HALF).rotateY(HALF), b.trim); f('metal', new THREE.TorusGeometry(0.11, 0.022, 5, 14, PI).rotateX(HALF).rotateY(HALF), b.trim); for (let i = 0; i <= 5; i++) { const a = (-90 + i * 36) * DEG; f('metal', bar([cos(a) * 0.1, 0.02, sin(a) * 0.1], [cos(a) * 0.42, 0.02, sin(a) * 0.42], 0.014, 5), b.trim); } shut(44, 1.0, 0); shut(-44, 1.0, 0); }
    if (T === 3) { const f = at(b, 0.83, 0, 0.06); f('metal', torus(0.27, 0.045, 8, 30), '#ffc53d'); f('metal', torus(0.27, 0.02, 5, 30), '#ffffff', { at: [0, 0.045, 0] }); for (let i = 0; i < 4; i++) f('glow', horn([[cos(i * HALF) * 0.22, 0, sin(i * HALF) * 0.22], [cos(i * HALF + 0.9) * 0.15, 0.02, sin(i * HALF + 0.9) * 0.15], [0, 0.03, 0]], (t) => 0.045 * (1 - t) + 0.004, () => 0.012, 8, 5), i % 2 ? '#3fe0b0' : '#c8fff0', { k: 1.7 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const g = at(b, 0.74, s * (28 + i * 11), 0.03 + i * 0.012, s * (8 + i * 8)); g('gloss', box(0.4 - i * 0.04, 0.03, 0.11, 0.01), i % 2 ? '#3fe0b0' : '#138a80', { at: [0.16, 0.02, 0] }); for (let j = 0; j < 4; j++) g('metal', box(0.03, 0.02, 0.1), '#ffe08a', { rot: [0, 0, 0.5], at: [0.03 + j * 0.08, 0.045, 0] }); } }
    pulse(b, 2.5, 0.85, 0.2);
  },
  'cao-cao'(b, T) {
    base(b, 2, '#4a5a2a', { mat: 'matte', outer: (t) => 0.7 + 0.03 * abs(sin(t * 30)), n: 40 });
    const g = ['#6ac83a', '#4fb02a', '#c8a84a', '#2f9a5a'][T], hi = ['#c8f07a', '#a8e84a', '#ffe08a', '#8ffac0'][T], f = at(b, 0.8, 0, 0.07, 84, [0.92, 1.05, 1.1, 1.14][T]);
    // Đầu về phía +z (cục bộ +x), đuôi thuôn về phía sau.
    f('gloss', horn([[-0.52, -0.02, 0], [-0.25, 0.03, 0], [0.05, 0.06, 0], [0.24, 0.05, 0]], (t) => 0.02 + 0.075 * sin(min(1, t * 1.15) * HALF), (t) => 0.02 + 0.07 * sin(min(1, t * 1.15) * HALF), 16, 10), g, { to: hi, axis: 'y' }); for (let i = 0; i < 5; i++) f('gloss', torus(0.05 + i * 0.008, 0.008, 4, 14), hi, { rot: [0, 0, HALF], at: [-0.32 + i * 0.075, 0.015 + i * 0.008, 0] });
    f('gloss', ball(0.095, 14, 10), g, { at: [0.31, 0.05, 0], scale: [1, 1.05, 0.95], to: hi, axis: 'y' }); for (const s of [-1, 1]) {
      f('gloss', ball(0.036, 10, 8), T === 3 ? '#ff3a2a' : '#1a1208', { at: [0.34, 0.1, s * 0.06] }); f('matte', pipe([[0.36, 0.12, s * 0.02], [0.44, 0.2, s * 0.12], [0.4, 0.2, s * 0.26]], 0.007, 8, 4), '#3a4a14');
      const k = 1 + T * 0.06; f('gloss', horn([[0.02, 0.03, s * 0.08], [-0.14, 0.12, s * 0.2 * k], [-0.32, 0.17, s * 0.27 * k]], (t) => [0.045, 0.075, 0.065, 0.065][T] * (1 - t * 0.6), (t) => 0.055 * (1 - t * 0.6), 8, 7), T === 1 ? '#e0a81a' : g, { to: hi, axis: 'y' }); f('gloss', horn([[-0.32, 0.17, s * 0.27 * k], [-0.12, 0.04, s * 0.32 * k], [0.1, -0.06, s * 0.33 * k]], (t) => 0.024 - 0.012 * t, (t) => 0.024 - 0.012 * t, 6, 5), '#a83a1a');
      for (const x of [0.14, 0.24]) f('gloss', pipe([[x, 0.03, s * 0.06], [x + 0.03, 0.08, s * 0.15], [x + 0.06, -0.06, s * 0.21]], 0.011, 6, 4), g);
      if (T >= 1) for (let i = 0; i < 4; i++) f('metal', new THREE.ConeGeometry(0.022, 0.085, 4), b.trim, { at: [-0.27 + i * 0.07, 0.17 - i * 0.03, s * (0.3 * k)], rot: [s * 0.5, 0, 0] });
      if (T === 2) for (let i = 0; i < 3; i++) f('metal', plate(leafPts(0.2, 0.14), { h: 0.03, bevel: 0.01, seg: 1 }), i % 2 ? '#a87a2a' : '#e8c86a', { rot: [s * 0.6, PI + s * 0.2, 0], at: [0.2 - i * 0.13, 0.1, s * 0.045] });
      if (T === 3) for (let i = 0; i < 3; i++) f(i ? 'glass' : 'gloss', leaf(0.52 - i * 0.05, 0.17, 0.012, { p: 0.65 }), ['#1f8a4a', '#aaffd8', '#ffe08a'][i], { rot: [0, PI + s * (0.35 + i * 0.4), 0.18], at: [0.12, 0.12 - i * 0.015, s * 0.04], k: i ? 1.3 : 1 });
    }
    if (T === 3) { for (let i = 0; i < 5; i++) { const a = -1.2 + i * 0.6; f('metal', new THREE.ConeGeometry(0.022, 0.1, 5), '#ffc53d', { at: [0.3 + cos(a) * 0.04, 0.17, sin(a) * 0.07] }); } f('glow', gem(0.028), '#ff4a3a', { at: [0.36, 0.15, 0], k: 2 }); }
    if (T === 0) for (const s of [-1, 1]) b.add('gloss', leaf(0.36, 0.09, 0.014), '#4a8a2a', { rot: [0, s * 0.5, 0], at: P(0.62, s * 40, -0.01) });
    b.anim((t, st) => { b.group.position.y = max(0, sin(t * 5)) * 0.008 + (st.flash || 0) * 0.07; });
  },
  'gang-dam'(b, T) {
    base(b, 2, ['#39414e', '#c81e4a', '#23272f', '#5a1420'][T], { mat: T === 1 ? 'gloss' : 'metal', outer: 0.72 });
    const spring = (f, x0, x1, r, n = 5) => { const q = []; for (let i = 0; i <= n * 7; i++) { const t = i / (n * 7), a = t * n * TAU; q.push([lerp(x0, x1, t), sin(a) * r, cos(a) * r]); } f('metal', pipe(q, 0.014, n * 11, 5), '#dfe7f2'); };
    const glove = (f, c, s = 1) => { const o = (x, y, z) => [x * s, y * s, z * s]; f('gloss', ball(0.145 * s, 16, 12), c, { scale: [1.1, 0.95, 1.15], at: o(0.13, 0.02, 0) }); f('gloss', ball(0.1 * s, 12, 9), c, { scale: [1.2, 0.95, 0.75], at: o(0.09, 0.05, 0.145) }); f('gloss', horn([o(-0.13, 0, 0), o(-0.02, 0, 0)], (t) => 0.095 * s + 0.02 * t * s, (t) => 0.095 * s + 0.02 * t * s, 3, 12), '#fff6e8'); f('gloss', torus(0.102 * s, 0.018 * s, 5, 16), T === 3 ? '#c8141a' : '#20242c', { rot: [0, 0, HALF], at: o(-0.04, 0, 0) }); for (const z of [-0.06, 0.0]) f('gloss', bar(o(0.2, 0.135, z), o(0.06, 0.155, z), 0.007 * s, 4), T === 3 ? '#a8701a' : '#7a0a10'); };
    if (T === 0) { const f = at(b, 0.86, 0, 0.08, 0, 1); glove(f, '#e0202a', 0.98); spring(f, -0.27, -0.12, 0.07, 3); f('metal', box(0.05, 0.18, 0.3, 0.02), '#6b7686', { at: [-0.28, -0.02, 0] }); for (const s of [-1, 1]) at(b, 0.62, s * 35, -0.02)('metal', cyl(0.06, 0.05, 0.05, 6), b.trim); }
    if (T === 1) { const f = at(b, 0.9, 0, 0.1, 0, 1); glove(f, '#e0202a', 0.95); spring(f, -0.27, -0.12, 0.07, 3); const g = at(b, 0.66, 0, -0.01); g('gloss', box(0.2, 0.2, 0.62, 0.02), '#ffd23f', { at: [-0.02, 0.05, 0] }); g('gloss', box(0.21, 0.21, 0.08), '#e0202a', { at: [-0.02, 0.05, 0.2] }); g('gloss', box(0.21, 0.21, 0.08), '#e0202a', { at: [-0.02, 0.05, -0.2] }); const l = at(b, 0.8, 38, 0.06); l('gloss', box(0.34, 0.05, 0.36, 0.015), '#ffd23f', { rot: [-0.5, 0, 0] }); l('gloss', box(0.35, 0.056, 0.07), '#e0202a', { rot: [-0.5, 0, 0] }); for (const s of [-1, 1]) l('gloss', ball(0.06, 10, 7), '#e0202a', { scale: [1.3, 0.6, 0.8], at: [s * 0.06, 0.07, 0] }); }
    if (T === 2) { for (const s of [-1, 1]) { const f = at(b, 0.86, s * 21, 0.08, s * -6); glove(f, s > 0 ? '#1f6ae0' : '#e0202a', 1.0); spring(f, -0.27, -0.12, 0.07, 3); f('metal', box(0.05, 0.18, 0.28, 0.02), '#8794a8', { at: [-0.28, -0.02, 0] }); } for (const s of [-1, 1]) at(b, 0.68, s * 50, 0)('metal', gem(0.08), b.trim); }
    if (T === 3) { const f = at(b, 0.83, 0, 0.09, 0, 1); glove(f, '#ffc53d', 1.36); f('glow', plate(starPts(5, 0.035, 0.085), { h: 0.02, bevel: 0 }), '#fff6c0', { at: [0.14, 0.2, -0.02], k: 1.7 }); b.add('gloss', sector(0.6, 0.78, -56 * DEG, 56 * DEG, { y: -0.03, h: 0.07, bevel: 0.015, n: 20 }), '#a8101a'); for (const a of [-42, 42]) { b.add('metal', cyl(0.13, 0.12, 0.05, 20), '#ffc53d', { at: P(0.72, a, 0.06) }); b.add('metal', plate(starPts(8, 0.06, 0.095), { h: 0.025, bevel: 0.006, seg: 1 }), '#fff2b0', { at: P(0.72, a, 0.085) }); b.add('glow', gem(0.035), '#ff4a3a', { at: P(0.72, a, 0.12), k: 2 }); } for (const s of [-1, 1]) for (let i = 0; i < 2; i++) b.add('metal', leaf(0.3, 0.09, 0.025), '#ffe08a', { rot: [0, -s * (0.45 + i * 0.45), 0], at: P(0.82, s * (22 + i * 5), 0.02) }); }
    b.anim((t, st) => { shine(b, 1 + (st.flash || 0)); b.group.position.x = (st.flash || 0) * 0.06; });
  },
  'dan-co'(b, T) {
    base(b, 2, '#7a8a2a', { mat: 'matte', outer: 0.68 });
    const R = seeded(8); for (let i = 0; i < 12; i++) { const a = -54 + i * (108 / 11); b.add('gloss', pipe([P(0.6, a, -0.03), P(0.66 + R() * 0.05, a + R() * 6 - 3, 0.04), P(0.74 + R() * 0.05, a + R() * 10 - 5, 0.0)], 0.01, 5, 4), T >= 1 ? '#ffc53d' : '#8ac83a'); }
    const bird = (r, a, y, s, crest) => { const f = at(b, r, a, y, 0, s, 6), w = '#fbfdff'; f('gloss', horn([[-0.24, 0, 0], [-0.08, 0.03, 0], [0.07, 0.03, 0], [0.13, 0.03, 0]], (t) => 0.02 + 0.055 * sin(t * PI), (t) => 0.018 + 0.05 * sin(t * PI), 8, 8), w); f('gloss', pipe([[0.1, 0.03, 0], [0.18, 0.05, 0.03], [0.25, 0.045, -0.015], [0.31, 0.04, 0]], 0.021, 9, 6), w); f('gloss', ball(0.034, 8, 6), crest ? '#e0142a' : w, { at: [0.32, 0.045, 0] }); f('gloss', new THREE.ConeGeometry(0.017, 0.14, 5), '#ffb020', { rot: [0, 0, -HALF], at: [0.41, 0.035, 0] }); for (const q of [-1, 1]) { for (let i = 0; i < 3; i++) f('gloss', leaf(0.36 - i * 0.06, 0.13, 0.014, { p: 0.6 }), i ? w : '#2a2f3a', { rot: [q * -0.12, -q * (1.15 + i * 0.24), 0], at: [0.05 - i * 0.025, 0.03 - i * 0.004, q * 0.03] }); f('gloss', bar([-0.2, 0, q * 0.012], [-0.38, -0.02, q * 0.02], 0.007, 4), '#e07a20'); } };
    if (T === 0) bird(0.76, 0, 0.1, 0.94); if (T === 1) { bird(0.77, 24, 0.07, 0.82); bird(0.79, -24, 0.12, 0.82); }
    if (T === 2) { bird(0.86, 0, 0.16, 0.76); for (const s of [-1, 1]) bird(0.78, s * 33, 0.08, 0.76); }
    if (T === 3) { bird(0.72, 0, 0.13, 1.08, 1); at(b, 0.72, 0, 0.15)('metal', torus(0.075, 0.014, 5, 16), '#ffc53d', { rot: [0, 0, HALF], at: [0.1, 0.03, 0] }); for (const s of [-1, 1]) { bird(0.78, s * 42, 0.05, 0.56); b.add('glow', gem(0.028), '#7affdc', { at: P(0.66, s * 18, 0.08), k: 2.2 }); } }
    b.anim((t, st) => { b.group.position.y = 0.01 * sin(t * 2.6) + (st.flash || 0) * 0.05; });
  },
  'coi-xay-gio'(b, T) {
    base(b, 3, ['#5a8a3a', '#5a8a3a', '#7a9a3a', '#2a7a98'][T], { mat: 'matte', outer: (t) => 0.8 + 0.02 * sin(t * 26), n: 40 });
    const f = at(b, 0.8, 0, 0.12);
    if (T < 3) {
      const g = at(b, 0.8, 0, -0.05); g('matte', cyl(0.2, 0.13, 0.17, 10), '#fff6e6', { at: [0, 0.06, 0] }); g('gloss', cyl(0.17, 0.03, 0.09, 10), '#d8321f', { at: [0, 0.18, 0] });
      const n = [4, 4, 8, 4][T], C = ['#ff4a5a', '#ffc53d', '#3fe0b0', '#4f9dff'];
      for (let i = 0; i < n; i++) { const y = n === 4 ? [0.62, -0.62, 2.35, -2.35][i] : [0, 0.72, -0.72, 1.36, -1.36, 1.98, -1.98, 3.1416][i], L = reach(0.8, y) - 0.02, w = n === 8 ? 0.14 : 0.19, c = T === 2 ? C[i % 4] : '#fdf4dc'; const rt = (x, z, h = 0.05) => [cos(y) * x + sin(y) * z, h, -sin(y) * x + cos(y) * z];
        f('matte', bar(rt(0, 0), rt(L, 0), 0.017, 5), '#7a4a22'); f('gloss', plate([[0.13, 0.0], [L, 0], [L, w], [0.13, w * 0.8]], { h: 0.012, bevel: 0 }), c, { rot: [0, y, 0], at: [0, 0.035, 0] }); f('matte', bar(rt(0.13, w * -0.8 * -1), rt(L, w), 0.009, 4), '#7a4a22'); for (let j = 0; j <= 4; j++) { const x = lerp(0.14, L, j / 4); f('matte', bar(rt(x, 0), rt(x, w * lerp(0.8, 1, j / 4)), 0.008, 3), '#7a4a22'); } }
      f('metal', ball(0.06, 12, 8), b.trim, { at: [0, 0.07, 0] });
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) b.add('matte', cyl(0.07, 0.05, 0.08, 9), '#e8c050', { at: P(0.7, s * (66 + i * 13), 0.0) });
    } else { for (const [a, s, y0] of [[0, 1, 0.1], [58, 0.62, 0.05], [-58, 0.62, 0.05]]) { const g = at(b, 0.82, a, y0, 0, s); g('gloss', cyl(0.11, 0.06, 0.16, 14), '#ffffff', { at: [0, -0.07, 0] }); for (const y of a ? [0, 2.09, -2.09] : [0, 1.75, -1.75]) { const L = min(a ? 0.4 : 0.9, reach(0.82, y, 1.14) / s); g('gloss', leaf(L, 0.13, 0.03, { p: 0.22, base: 0.5 }), '#f8fbff', { rot: [0.15, y, 0], at: [0, 0.05, 0] }); g('gloss', box(0.07, 0.035, 0.075), '#e8321f', { rot: [0, y, 0], at: [cos(y) * L * 0.78, 0.052, -sin(y) * L * 0.78] }); } g('metal', ball(0.075, 12, 9), b.trim, { at: [0, 0.07, 0] }); g('glow', ball(0.03, 8, 6), '#5affd0', { at: [0, 0.15, 0], k: 2.2 }); } for (let i = 0; i < 8; i++) b.add('gloss', new THREE.TorusGeometry(0.06, 0.012, 4, 10, PI).rotateY(HALF), '#dffaff', { at: P(0.88, -78 + i * 22, -0.04) }); }
    b.anim((t, st) => { shine(b, 1 + (st.flash || 0) * 2); b.group.rotation.y = 0.018 * sin(t * 2); });
  },
  'truc-thang'(b, T) {
    base(b, 3, ['#c8a02a', '#e8e2d2', '#4a5a3a', '#23272f'][T], { mat: T === 1 ? 'gloss' : 'metal', outer: 0.74 });
    const c = ['#ffb020', '#e8321f', '#5a7a3a', '#2f3a4a'][T], f = at(b, 0.79, 0, 0.05, 90, 1);
    // Mũi về phía +z.
    f('gloss', horn([[-0.2, 0.0, 0], [0.0, 0.03, 0], [0.24, 0.02, 0], [0.36, 0, 0]], (t) => 0.06 + 0.11 * sin(PI * min(1, t * 0.85 + 0.12)), (t) => 0.05 + 0.09 * sin(PI * min(1, t * 0.85 + 0.12)), 12, 12), c); f('glass', ball(0.14, 16, 10), '#8fe0ff', { at: [0.24, 0.045, 0], scale: [1.15, 0.8, 0.95], k: 1.6 }); f('gloss', ball(0.05, 8, 6), '#2a1a10', { at: [0.22, 0.04, 0] });
    b.add('gloss', horn([P(0.8, -12, 0.06), P(0.82, -40, 0.08), P(0.8, -76, 0.1)], (t) => 0.06 - 0.032 * t, (t) => 0.05 - 0.026 * t, 12, 8), c); const tl = at(b, 0.8, -78, 0.1); tl('gloss', plate([[0.16, -0.08], [0.18, 0.03], [-0.14, 0.05], [-0.14, -0.05]], { h: 0.03, bevel: 0.008, seg: 1 }), T === 1 ? '#ffffff' : c); for (let i = 0; i < 3; i++) tl('metal', leaf(0.13, 0.04, 0.012), '#dfe7f2', { rot: [0, i / 3 * TAU, 0], at: [0.02, 0.05, -0.01] });
    for (const s of [-1, 1]) { f('metal', pipe([[-0.22, -0.1, s * 0.21], [0.2, -0.1, s * 0.21], [0.33, -0.05, s * 0.21]], 0.016, 8, 5), '#c8d2de'); for (const x of [-0.08, 0.14]) f('metal', bar([x, 0, s * 0.1], [x, -0.1, s * 0.21], 0.012, 5), '#c8d2de'); if (T === 1) f('gloss', new THREE.CapsuleGeometry(0.05, 0.36, 3, 10).rotateZ(HALF), '#ffd23f', { at: [0.02, -0.07, s * 0.22] }); if (T === 3) { f('metal', box(0.14, 0.03, 0.2, 0.01), '#4a5868', { at: [0.0, 0, s * 0.18] }); for (const z of [0.2, 0.27]) { f('metal', cyl(0.028, 0.028, 0.3, 9), '#8794a8', { rot: [0, 0, HALF], at: [0.05, -0.01, s * z] }); f('glow', new THREE.ConeGeometry(0.027, 0.08, 8), '#ff5a2a', { rot: [0, 0, -HALF], at: [0.24, -0.01, s * z], k: 1.7 }); } } }
    if (T === 1) { f('gloss', box(0.13, 0.01, 0.04), '#ffffff', { at: [-0.03, 0.135, 0] }); f('gloss', box(0.04, 0.01, 0.13), '#ffffff', { at: [-0.03, 0.135, 0] }); }
    const s = b.sub(), rotor = (y, L, n, w, c2) => { for (let i = 0; i < n; i++) { const a = i / n * TAU + y * 9; const lim = min(L, reach(0.8, a, 1.14) - 0.03); s.add('metal', plate([[0.05, 0.022], [lim, w / 2], [lim, -w / 2], [0.05, -0.022]], { h: 0.016, bevel: 0.004, seg: 1 }), c2, { rot: [0.08, a, 0], at: [0, y, 0] }); s.add('gloss', box(0.06, 0.02, w), '#ffd23f', { rot: [0, a, 0], at: [cos(a) * (lim - 0.05), y + 0.008, -sin(a) * (lim - 0.05)] }); } s.add('metal', cyl(0.04, 0.035, 0.05, 10), b.trim, { at: [0, y + 0.01, 0] }); };
    if (T < 2) rotor(0.0, 0.95, T ? 4 : 2, 0.085, T ? '#e8eef6' : '#4a5260'); else { rotor(-0.03, 0.95, 4, 0.085, '#3a4250'); rotor(0.05, 0.7, 3, 0.085, T === 3 ? '#ffc53d' : '#aebccc'); }
    if (T === 3) { s.add('glow', ball(0.034, 8, 6), '#7affdc', { at: [0, 0.1, 0], k: 2.2 }); for (const q of [-1, 1]) { const g = at(b, 0.78, q * 64 + (q < 0 ? 12 : 0), 0.04); g('metal', torus(0.15, 0.024, 6, 22), '#ffc53d'); for (let i = 0; i < 4; i++) g('metal', leaf(0.14, 0.05, 0.014), '#aebccc', { rot: [0.2, i * HALF, 0] }); } }
    s.group.position.set(0.8, 0.185, 0.0); b.anim((t, st) => { shine(b, 1 + (st.flash || 0)); s.group.rotation.y = 0.12 * sin(t * 7) + (st.flash || 0); });
  },
  'cung-thach-sanh'(b, T) {
    base(b, 3, ['#5a3a1c', '#6a7a2a', '#5a1a14', '#14324a'][T], { mat: 'gloss', outer: 0.68 });
    const c = ['#8a4f22', '#a8b84a', '#ffc53d', '#ffd23f'][T];
    const bow = (r0, W, y, th, col) => { const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10 * 2 - 1, a = t * W; pts.push(P(r0 + 0.1 - 0.3 * abs(t) ** 1.6 + (abs(t) > 0.95 ? 0.1 : 0), a, y + 0.03 * abs(t))); } b.add(T >= 2 ? 'metal' : 'matte', horn(pts, (t) => th * (0.35 + 0.65 * sin(t * PI) ** 0.6), (t) => th * (0.35 + 0.65 * sin(t * PI) ** 0.6), 26, 7), col); b.add('glow', tube([pts[1], P(0.6, 0, y), pts[9]], 0.009, 12, 4), '#dffff4', { k: 1.8 }); for (const i of [2, 8]) b.add('metal', torus(th * 1.05, 0.013, 5, 14), b.trim, { rot: [HALF, 0, 0], at: [r0 + 0.1 - 0.3 * 0.6 ** 1.6, y + 0.018, 0], spin: (i / 5 - 1) * W * DEG }); return pts; };
    const pts = bow(0.98, [62, 70, 78, 82][T], 0.07, 0.042 + T * 0.006, c); b.add('gloss', horn([P(1.075, -7, 0.07), P(1.08, 0, 0.07), P(1.075, 7, 0.07)], () => 0.062, () => 0.062, 4, 10), '#a8141a');
    const n = [1, 3, 5, 7][T]; for (let i = 0; i < n; i++) { const a = n === 1 ? 0 : (i / (n - 1) * 2 - 1) * (9 + n * 4), f = at(b, 0.6, a, 0.12 + (i % 2) * 0.02, a * 0.12), L = 0.47; f('matte', bar([0, 0, 0], [L - 0.06, 0, 0], 0.012, 5), '#e8d8b0'); f(T >= 3 ? 'glow' : 'metal', plate([[L + 0.05, 0], [L - 0.07, 0.045], [L - 0.04, 0], [L - 0.07, -0.045]], { h: 0.022, bevel: 0.004, seg: 1, y: -0.01 }), T >= 3 ? '#8fffe0' : '#e8eef6', { k: T >= 3 ? 1.8 : 1 }); for (const s of [-1, 1]) f('gloss', plate([[0.0, 0], [0.1, 0], [0.06, s * 0.05], [-0.03, s * 0.05]], { h: 0.01, bevel: 0 }), i % 2 ? '#ffffff' : '#e8321f'); }
    if (T >= 2) for (const s of [-1, 1]) for (let i = 0; i < (T === 3 ? 5 : 3); i++) { const g = at(b, 0.68, s * (T === 3 ? 34 + i * 9 : 60 + i * 10), 0.02 + 0.012 * i, s * (4 + i * 4)); g(T === 3 ? 'metal' : 'gloss', leaf(T === 3 ? 0.42 - i * 0.03 : 0.3, 0.12, 0.022, { p: 0.65 }), T === 3 ? (i % 2 ? '#ffffff' : '#2fb8a0') : i % 2 ? '#c8141a' : '#ffe08a'); }
    const f = at(b, 0.68, 0, 0.1); if (T >= 2) { f('metal', torus(0.075, 0.02, 6, 18), b.trim, { at: [0, 0.07, 0] }); f('glow', gem(0.055), '#5affd0', { at: [0, 0.08, 0], k: 2.4 }); } if (T === 3) { bow(0.84, 46, 0.17, 0.034, '#fff2b0'); }
    void pts; pulse(b, 4, 0.85, 0.25);
  },
  'voi-rong'(b, T) {
    base(b, 3, '#0f4a5a', { mat: 'gloss', outer: (t) => 0.8 + 0.04 * sin(t * PI * 11), n: 33 });
    // Phễu xoáy: các vành xoắn to dần lên trên; nhìn từ trên là con mắt bão.
    const s = b.sub(), n = 5, arms = 3; for (let i = 0; i < n; i++) { const t = i / (n - 1), r = lerp(0.09, 0.3, t); s.add(i % 2 ? 'glow' : 'gloss', new THREE.TorusGeometry(r, 0.026 + 0.01 * t, 4, T === 3 ? 10 : 14, TAU * 0.86).rotateX(HALF), i % 2 ? '#3fe0c8' : '#dffff8', { rot: [0, i * 1.3, 0], at: [0, -0.06 + t * 0.27, 0], k: i % 2 ? 1.2 : 1 }); }
    for (let i = 0; i < arms; i++) { const q = []; for (let j = 0; j <= 8; j++) { const u = j / 8, a = i / arms * TAU + u * 3.6, r = lerp(0.05, 0.33, u); q.push([cos(a) * r, 0.02 + u * 0.19, sin(a) * r]); } s.add('glow', horn(q, (t) => 0.03 * sin(PI * (0.1 + t * 0.85)), () => 0.01, 12, 5), '#eafff8', { k: 1.4 }); } s.add('glow', ball(0.05, 10, 8), '#ffffff', { at: [0, 0.1, 0], k: 2.2 });
    s.group.position.set(...P(0.82, 0, 0));
    // Thân rồng uốn sóng dọc cung.
    const D = [], c = ['#2f8a8a', '#1fa08a', '#14a878', '#ffc53d'][T], tl = T < 2 ? 0 : 1, k = 0.05 + T * 0.012; for (let i = 0; i <= 12; i++) { const t = i / 12, a = lerp(-86, 80, t); D.push(P(0.8 + 0.12 * sin(t * PI * 3 + 0.4) * (abs(a) < 24 ? 0.4 : 1) + (abs(a) < 26 ? 0.22 : 0), a, 0.05 + 0.035 * cos(t * PI * 4))); }
    if (T >= 1) { b.add(T === 3 ? 'metal' : 'gloss', horn(D, (t) => k * (T === 3 ? 1 : 0.2 + 0.8 * min(1, t * 2.2)), (t) => k * (T === 3 ? 1 : 0.2 + 0.8 * min(1, t * 2.2)), 27, 7), c, { to: T === 3 ? '#fff2b0' : '#8fffd0', axis: 'y' }); const cv = new THREE.CatmullRomCurve3(D.map((p) => new THREE.Vector3(...p))); for (let i = 1; i < 9; i++) { const p = cv.getPoint(i / 9); b.add('gloss', new THREE.ConeGeometry(0.03, 0.09, 4), T === 3 ? '#e8321f' : '#ffc53d', { at: [p.x, p.y + k + 0.015, p.z] }); } }
    for (const e of T === 3 ? [1, -1] : tl ? [1] : []) { const f0 = at(b, 0.84, 84 * e, 0.09, 0, 1), sc = T === 3 ? 1.3 : 1.05, f = (m, g, col, o = {}) => { const q = g.clone(); if (o.scale) q.scale(...o.scale); if (o.rot) { q.rotateX(o.rot[0]); q.rotateY(o.rot[1]); q.rotateZ(o.rot[2]); } if (o.at) q.translate(...o.at); q.scale(sc, sc, sc); q.rotateY(-70 * e * DEG); f0(m, q, col, { k: o.k }); }; f(T === 3 ? 'metal' : 'gloss', ball(0.085, 10, 7), c, { scale: [1.2, 0.85, 1] }); f(T === 3 ? 'metal' : 'gloss', ball(0.055, 10, 7), c, { scale: [1.5, 0.7, 1.05], at: [0.11, -0.01, 0] }); for (const q of [-1, 1]) { f('metal', horn([[-0.03, 0.05, q * 0.04], [-0.12, 0.11, q * 0.08], [-0.24, 0.11, q * 0.07]], (t) => 0.02 * (1 - t) + 0.004, (t) => 0.02 * (1 - t) + 0.004, 5, 5), '#fff2b0'); f('glow', ball(0.022, 7, 5), '#ff4a2a', { at: [0.05, 0.05, q * 0.06], k: 2.2 }); f('gloss', pipe([[0.17, 0, q * 0.04], [0.22, 0.04, q * 0.14], [0.14, 0.05, q * 0.22]], 0.01, 4, 3), '#e8321f'); for (let i = 0; i < 2; i++) f('gloss', leaf(0.17, 0.065, 0.014), T === 3 ? '#e8321f' : '#3fe0b0', { rot: [0, PI - q * (0.35 + i * 0.4), 0.2], at: [-0.03, 0.02, q * 0.05] }); } }
    if (T === 3) { b.add('glow', ball(0.075, 10, 7), '#aefff0', { at: P(0.82, 0, 0.27), k: 2 }); b.add('metal', torus(0.1, 0.016, 5, 16), '#ffc53d', { at: P(0.82, 0, 0.26) }); for (const a of [-48, 48]) { const g = at(b, 0.7, a, 0.0); for (let i = 0; i < 3; i++) g('gloss', ball(0.06 - i * 0.008, 8, 6), '#dffff8', { at: [i * 0.07 - 0.04, 0, (i % 2) * 0.05], scale: [1, 0.6, 1] }); } }
    if (T < 2) for (const a of [-62, 62]) { const g = at(b, 0.76, a, 0); g('gloss', ball(0.09, 9, 7), '#dffff8', { scale: [1.1, 0.7, 1.3] }); g('gloss', ball(0.07, 9, 7), '#bff4ea', { scale: [1, 0.7, 1], at: [0.05, -0.01, 0.11] }); if (T) g('gloss', ball(0.07, 9, 7), '#ffffff', { scale: [1, 0.7, 1], at: [0.03, 0.01, -0.12] }); }
    b.anim((t, st) => { shine(b, 0.85 + 0.2 * sin(t * 5) + (st.flash || 0)); s.group.rotation.y = -t * (3 + (st.flash || 0) * 6); });
  },
};
// ═════════════ HIỆU ỨNG: vẽ qua sigkit (chung 3 lượt vẽ). Mỗi món một hình và một cách động riêng.
const UP = V(0, 1, 0), ICE = '#8fdcff', ELEC = ['#ffffff', '#7ad4ff', '#1b4fd0'];
/** a mình, b đối thủ, d hướng tới nó, n ngang, m điểm chạm; o(gốc, dọc, ngang, cao). */
function H(fx, c) {
  const k = kit(fx), a = c.p.clone(), b = (c.q || c.foeP || fx.topPos(1 - c.side)).clone(), d = b.clone().sub(a); d.y = 0; const L = d.length(); L > 0.01 ? d.divideScalar(L) : d.set(1, 0, 0);
  const n = V(-d.z, 0, d.x), o = (p, x = 0, s = 0, y = 0) => V(p.x + d.x * x + n.x * s, p.y + y, p.z + d.z * x + n.z * s), r = (x, y) => k.r(x, y);
  const arc = (p, rr, y, x = {}) => k.s({ f: (u, t, q, out) => { const an = u * TAU, R1 = typeof rr === 'function' ? rr(q) : rr; out.set(p.x + cos(an) * R1, p.y + y, p.z + sin(an) * R1); }, w: 0.2, wf: () => 1, ...x });
  const go = (p, q, h = 0) => (z, out) => { out.lerpVectors(p, q, z); out.y += sin(z * PI) * h; return out; };
  const rd = (y = 0.7) => { const an = r(TAU); return V(cos(an), r(y * 0.3, y), sin(an)); };
  return { k, a, b, d, n, L, o, r, arc, go, rd, m: o(b, -R * 0.95), side: c.side, foe: 1 - c.side, up: (p, y) => V(p.x, p.y + y, p.z), T: c.part?.tier || 0 };
}
/** Miếng phẳng đặc quay về máy ảnh: dải ngắn từ -Y tới +Y quanh điểm pos(t). prof(u) là bề rộng 0..1. */
const slabS = (k, pos, dir, len, w, prof, o) => { const A = V(), D = V(); return k.s({ f: (u, t, x, out, j) => { if (!j) { pos(t, A); dir(t, D); D.normalize(); } out.copy(A).addScaledVector(D, (u - 0.5) * len); }, w, st: 1, fr: 0, wf: prof, ...o }); };
const flakes = (h, p, n, sp = 5, s = 0.5) => { for (let i = 0; i < n; i++) h.k.q('snow', { p, s: h.r(s * 0.6, s * 1.2), spin: h.r(-6, 6), v: h.rd(1).multiplyScalar(h.r(sp * 0.5, sp)), dr: 2.6, g: 2, life: h.r(0.45, 0.8), c: '#c8f0ff', h: 1.6, add: 0.4 }); };
const icicles = (h, p, n, rad, len, life = 0.5) => { for (let i = 0; i < n; i++) { const an = i / n * TAU + h.r(0.4), Y = V(cos(an) * 0.6, 1, sin(an) * 0.6).normalize(); h.k.q('needle', { p: V(p.x + cos(an) * rad, p.y + 0.1, p.z + sin(an) * rad), s: [len * 0.75, len * h.r(0.9, 1.3)], Y, life, d: i * 0.012, s0: 0.1, e: 'back', c: ICE, h: 2, add: 0.15, er: 1, out: 0.55, b: 0.8 }); } };

const sig = {
  'doorbell'(fx, c) { // quả chuông lắc trên đầu, vạch rung hai bên, sóng ding-dong loang trên vành
    const { k, a, arc, up } = H(fx, c), p = up(a, 1.5);
    slabS(k, (t, A) => A.copy(p), (t, D) => D.set(sin(t * 46) * 0.5 * max(0, 1 - t * 2.2), 1, 0), 1.0, 1.15, (u) => (u < 0.12 ? 1 : u < 0.2 ? 0.82 : 0.78 * Math.sqrt(max(0, 1 - ((u - 0.2) / 0.8) ** 2)) + 0.05), { c: '#ffb01a', c1: '#fff0a0', life: 0.45, h: 1.7 });
    for (let i = 0; i < 2; i++) for (const s of [-1, 1]) k.s({ f: (u, t, x, out) => { const an = (u - 0.5) * 1.5 + (s > 0 ? 0 : PI), rr = 0.7 + i * 0.4 + x * 0.6; out.set(p.x + cos(an) * rr, p.y + sin(an) * rr, p.z); }, w: 0.17, c: i ? '#ffe9a0' : '#ff7a5a', life: 0.34, d: i * 0.13, h: 2 });
    arc(a, (x) => 0.9 + x * 1.4, 0.3, { c: '#ffd86a', life: 0.35, w: 0.12, h: 1.8 });
  },
  'zap-net'(fx, c) { // mặt vợt lưới ô vuông chớp sáng ngay điểm chạm
    const { k, m, o, r } = H(fx, c), p = o(m, 0, 0, 0.7);
    for (let i = -2; i <= 2; i++) { const w = Math.sqrt(1 - (i / 3) ** 2) * 0.95; k.s({ f: (u, t, x, out) => out.set(p.x + i * 0.32, p.y + (u - 0.5) * 2 * w, p.z), w: 0.07, wf: () => 1, c: '#7ad4ff', life: 0.17, h: 2.6 }); k.s({ f: (u, t, x, out) => out.set(p.x + (u - 0.5) * 2 * w, p.y + i * 0.32, p.z), w: 0.07, wf: () => 1, c: '#7ad4ff', life: 0.17, h: 2.6 }); }
    k.q('star4', { p: o(p, 0, r(-0.4, 0.4), r(-0.3, 0.3)), s: 1.5, life: 0.12, c: '#eafcff', h: 2.4, add: 0.9, b: 1.4 }); fx.sparks({ p, n: 6, dir: UP, cone: 90, speed: [4, 10], colors: ELEC, size: 0.05 });
  },
  'eel-coil'(fx, c) { // thân lươn xoắn ba vòng siết quanh đối thủ rồi loé điện
    const { k, b, arc } = H(fx, c);
    k.s({ f: (u, t, x, out) => { const an = u * TAU * 2.6 - t * 7, rr = 1.75 - 0.6 * E.out(x) + 0.12 * sin(u * 26); out.set(b.x + cos(an) * rr, b.y - 0.5 + u * 1.6, b.z + sin(an) * rr); }, w: 0.36, st: 1, fr: 40, c: '#0f7a7a', c1: '#8affd8', wf: (u) => 0.25 + 0.9 * sin(PI * min(1, u + 0.15)), life: 0.5, hd: (x) => cl(x * 4), h: 1.4 });
    k.after(0.12, () => { for (let i = 0; i < 3; i++) arc(b, 1.35, -0.2 + i * 0.5, { c: '#dffcff', w: 0.1, life: 0.16, d: i * 0.03, h: 3 }); fx.light(b, { color: '#5ad8ff', r: 4, k: 1.4, life: 0.2 }); });
  },
  'firefly'(fx, c) { // đốm vàng lượn vòng bay lên, cùng tắt cùng sáng
    const { k, a, r, T } = H(fx, c), N = 12 + T * 3;
    for (let i = 0; i < N; i++) { const an = r(TAU), rr = r(0.8, 2), y = r(0.1, 1.1), sp = r(1.4, 3) * (i % 2 ? 1 : -1); k.q('soft', { p: a, s: r(0.5, 0.85), life: r(0.7, 1.1), d: r(0.2), c: i % 3 ? '#f4ff5a' : '#9dff4a', h: 2.6, add: 0.9, b: 1, u: (q, t, x) => { const w = an + t * sp; q.P.set(a.x + cos(w) * rr * (0.6 + x), a.y + y + x * 1.1 + sin(t * 9 + an) * 0.15, a.z + sin(w) * rr * (0.6 + x)); q.h = 1.4 + 1.8 * abs(sin(t * 8)); } }); }
  },
  'meter-tick'(fx, c) { // ba ô số trên đầu, ô cuối lật một nấc
    const { k, a, up } = H(fx, c), p = up(a, 1.55);
    for (let i = 0; i < 3; i++) { const q0 = V(p.x + (i - 1) * 0.56, p.y, p.z); slabS(k, (t, A) => A.copy(q0), (t, D) => D.set(0, 1, 0), 0.8, 0.5, () => 1, { c: '#e8eef6', life: 0.42, h: 0.9 }); slabS(k, (t, A) => { const z = cl((t - (2 - i) * 0.04) / 0.16); A.copy(q0); A.y += z < 1 ? lerp(0.5, 0, z) : 0; A.z += 0.12; }, (t, D) => D.set(0, 1, 0), 0.55, 0.2, () => 1, { c: i === 2 ? '#ff2a1a' : '#14181f', life: 0.4, h: i === 2 ? 2.2 : 0.4 }); }
    fx.light(a, { color: '#ff7a4a', r: 2.6, k: 0.6, life: 0.2 });
  },
  'ice-lick'(fx, c) { // một vệt lạnh quét ngang, tuyết bám lại
    const h = H(fx, c), { k, m, o } = h;
    k.s({ f: (u, t, x, out) => out.copy(o(m, sin(u * PI) * 0.7 - 0.3, (u - 0.5) * 3, 0.4 + u * 0.3)), w: 0.7, wf: (u) => sin(PI * u), st: 3, fr: 5, c: ICE, c1: '#ffffff', life: 0.35, hd: (x) => cl(x * 5), h: 1.9 });
    flakes(h, o(m, 0, 0, 0.4), 5, 4, 0.55);
  },
  'ice-smash'(fx, c) { // búa nện, tảng băng vỡ thành mảnh vuông tung toé
    const { k, b, m, o, r, rd } = H(fx, c);
    k.q('hammer', { p: o(m, -0.5, 0, 1.5), s: 2.4, life: 0.3, c: '#bfe8ff', h: 1.2, b: 1.6, u: (q, t) => { q.rr = -1.2 + 1.5 * E.in(cl(t / 0.08)); } });
    k.after(0.07, () => { for (let i = 0; i < 12; i++) k.q(i % 2 ? 'shardA' : 'shardB', { p: m, s: r(0.4, 0.95), tum: r(6, 16), v: rd(1.2).multiplyScalar(r(4, 9)), g: 12, dr: 1.6, life: r(0.45, 0.8), c: '#9fe4ff', h: 1.5, gl: 1.5, bo: 1 }); k.q('burst', { p: m, s: 2.4, life: 0.1, c: '#dff8ff', h: 2, add: 0.5, b: 1.4 }); k.f('crack', { p: b, s: 3.4, r: [0.2, 1], life: 0.6, c: '#7ad8ff', h: 1.8 }); fx.shake(0.06, 0.12); fx.light(b, { color: '#8fe0ff', r: 4, k: 1.2, life: 0.2 }); });
  },
  'cold-snap'(fx, c) { // cột thuỷ ngân tụt xuống bên cạnh đối thủ, tụt hết thì vòng băng khép lại
    const h = H(fx, c), { k, b, foe, arc } = h, p = V(b.x + 1.45, b.y + 1.0, b.z), top = 1.9;
    slabS(k, (t, A) => { A.copy(p); }, (t, D) => D.set(0, 1, 0), 2.4, 0.44, () => 1, { c: '#dff0ff', life: 0.6, h: 1 }); k.q('ball', { p: V(p.x, p.y - 1.2, p.z), fol: foe, s: 0.72, c: '#2f8cff', life: 0.62, h: 1.7, b: 1.1 });
    k.s({ f: (u, t, x, out) => out.set(p.x, p.y - top / 2 + u * top * (1 - 0.88 * E.io(cl(t / 0.3))), p.z + 0.15), w: 0.2, st: 1, fr: 0, wf: () => 1, c: '#0f5aff', c1: '#3fb0ff', life: 0.6, h: 2 });
    k.after(0.26, () => { arc(b, (x) => 2 - 0.8 * E.out(x), -0.1, { c: '#bff0ff', w: 0.22, life: 0.35, h: 2.2 }); flakes(h, b, 6, 4, 0.5); });
  },
  'freezer'(fx, c) { // khói lạnh bò sát sàn tới nơi rồi băng mọc đứng quanh đối thủ
    const h = H(fx, c), { k, a, b, d, n, r } = h;
    for (let i = 0; i < 9; i++) { const s = (i - 4) * 0.32; k.q('puff', { p: a, s: r(1.0, 1.7), life: 0.65, d: i * 0.012, c: '#bfe8ff', h: 1.1, a: 0.55, out: 0.4, u: (q, t, x) => { q.P.copy(a).addScaledVector(d, 0.6 + E.out(x) * h.L).addScaledVector(n, s * (1 + x * 1.6)); q.P.y = floorY(q.P.x, q.P.z) + 0.35; } }); }
    k.after(0.16, () => { icicles(h, b, 10, 1.2, 1.8, 0.6); k.f('swirl', { p: b, s: 4, c: ICE, h: 1.4, life: 0.6, spin: 3 }); fx.floor('frost', b, { r: 2.3, color: '#9fe4ff', life: 1 }); fx.light(b, { color: '#7ad8ff', r: 5, k: 1.4, life: 0.35 }); });
  },
  'cold-wind'(fx, c) { // năm dải gió xanh thẳng hàng như khe điều hoà, kéo tuyết theo
    const { k, a, d, n, L, o, r } = H(fx, c);
    for (let i = 0; i < 5; i++) { const s = (i - 2) * 0.55; k.s({ f: (u, t, x, out) => { out.copy(a).addScaledVector(d, 0.8 + u * (L + 1.6)).addScaledVector(n, s); out.y += 0.35 + sin(u * 8 - t * 14 + i) * 0.13; }, w: 0.42, st: 3, fr: i * 5, c: '#5ac0ff', c1: '#f0fbff', life: 0.5, d: i * 0.02, hd: (x) => cl(x * 3), tl: (x) => sm(0.4, 1, x), h: 1.7 }); }
    for (let i = 0; i < 10; i++) k.q('snow', { p: o(a, 0.6, r(-1.2, 1.2), r(1)), s: r(0.25, 0.5), spin: r(-8, 8), v: d.clone().multiplyScalar(r(7, 11)), dr: 1.4, life: r(0.4, 0.7), c: '#dff6ff', h: 1.6, add: 0.3 });
  },
  'wire-run'(fx, c) { // đốm sáng chạy dọc ba sợi dây võng quanh con quay
    const { k, a, r } = H(fx, c), z0 = r(TAU);
    for (let i = 0; i < 3; i++) { const an = z0 + i / 3 * TAU, f = (u, t, x, out) => { const w = an + u * 2.1; return out.set(a.x + cos(w) * 1.5, a.y + 0.9 - 0.45 * sin(u * PI), a.z + sin(w) * 1.5); }; k.s({ f, w: 0.07, st: 1, fr: 0, wf: () => 1, c: '#20242c', life: 0.45 }); k.q('star4', { p: a, s: 0.75, life: 0.36, c: '#ffe86a', h: 2.6, add: 0.8, b: 1, d: i * 0.05, u: (q, t, x) => f(x, t, x, q.P) }); }
  },
  'flipper'(fx, c) { // cần gạt đỏ quật nửa vòng, ba vòng nấm bật sáng nối nhau
    const { k, m, b, o, d, n, r } = H(fx, c), base0 = o(m, 0.2, -1.2, 0.2);
    k.s({ f: (u, t, x, out) => { const an = lerp(-0.7, 0.75, E.out(cl(t / 0.1))); out.copy(base0).addScaledVector(n, cos(an) * u * 2.2).addScaledVector(d, -sin(an) * u * 1.6); }, w: 0.55, st: 1, fr: 0, wf: (u) => 1 - 0.6 * u, c: '#ff3a2a', c1: '#ff9a7a', life: 0.3, h: 1.5 });
    ['#ffd23f', '#3fe0b0', '#ff5ac0'].forEach((q, i) => k.q('ringB', { p: o(b, r(-0.5, 0.5), (i - 1) * 1.1, 0.6), s: 1.5, s0: 0.3, life: 0.24, d: 0.06 + i * 0.06, c: q, h: 2.3, add: 0.6, b: 1.2 })); k.q('burst', { p: m, s: 1.6, life: 0.09, c: '#fff6c0', h: 2, add: 0.5, b: 1.5 });
  },
  'horn-blast'(fx, c) { // sóng âm hình phễu: ba cung lớn dần đuổi nhau tới đối thủ
    const { k, a, d, n, L, b, T } = H(fx, c), N = 3 + (T > 1 ? 1 : 0);
    for (let i = 0; i < N; i++) k.s({ f: (u, t, x, out) => { const an = (u - 0.5) * 1.7, rr = 0.9 + E.out(x) * (L + 0.8); out.copy(a).addScaledVector(d, cos(an) * rr).addScaledVector(n, sin(an) * rr); out.y += 0.45 + 0.1 * i; }, w: 0.46 - i * 0.05, wf: (u) => max(0, sin(PI * u)) ** 0.5, c: i % 2 ? '#ffffff' : '#ffc53d', life: 0.4, d: i * 0.09, h: 2.1 });
    k.after(0.2, () => { fx.wave(b, { k: 0.8, r: 4 }); fx.shake(0.08, 0.2); });
  },
  'overload'(fx, c) { // vành điện bung nửa sân, ba cột sét dựng đứng, sàn cháy hoa sét
    const { k, a, b, arc, r, T } = H(fx, c), N = 3 + (T > 2 ? 2 : 0);
    arc(a, (x) => 0.8 + 2.6 * E.out(x), 0.2, { c: '#4ab8ff', w: 0.4, life: 0.34, h: 2.6 }); k.f('ringT', { p: a, s: 7, r: [0.1, 1], rb: 0.25, life: 0.45, c: '#7ad4ff', h: 1.8 });
    for (let i = 0; i < N; i++) { const an = i / N * TAU + r(0.6), q = V(b.x + cos(an) * 0.9, b.y, b.z + sin(an) * 0.9); fx.bolt(V(q.x + r(-0.5, 0.5), q.y + 6, q.z), q, { color: '#9fe0ff', width: 0.2, life: 0.26, branches: 2, jitter: 0.2 }); }
    fx.bolt(V(a.x, a.y + 0.8, a.z), b, { color: '#dff6ff', width: 0.3, life: 0.28, branches: 4, jitter: 0.25 }); k.q('star4', { p: b, s: 4, life: 0.18, c: '#cdeeff', h: 2.4, add: 0.9, b: 1.6 }); fx.floor('scorch', b, { r: 1.8, color: '#4ab8ff', life: 0.9 }); fx.sparks({ p: b, n: 22, dir: UP, cone: 90, speed: [6, 16], colors: ELEC }); fx.light(b, { color: '#7ad4ff', r: 6, k: 2, life: 0.3 }); fx.shake(0.12, 0.22);
  },
  'wheel-turn'(fx, c) { // vòng đu quay đứng xoay một nấc, cabin màu lắc theo
    const { k, a, up, side } = H(fx, c), p = up(a, 1.5);
    k.q('ringT', { p, fol: side, s: 2.0, life: 0.45, c: '#ffffff', h: 1.4, b: 1, add: 0.3 });
    ['#ff4a3a', '#ffd23f', '#3fe0b0', '#4f9dff', '#ff7ac0', '#ff9a2a'].forEach((q, i) => slabS(k, (t, A) => { const an = i / 6 * TAU + E.back(cl(t / 0.25)) * TAU / 6; A.set(p.x + cos(an) * 0.95, p.y + sin(an) * 0.95, p.z); }, (t, D) => D.set(sin(t * 22) * 0.3, 1, 0), 0.46, 0.42, () => 1, { c: q, life: 0.45, h: 1.9 }));
  },
  'sky-axe'(fx, c) { // lưỡi rìu trời bổ thẳng xuống, sàn nứt toác một đường sét
    const { k, b, o, T } = H(fx, c), s = 3.2 + T * 0.4, dir = c.p.x > b.x ? -1 : 1;
    k.q('slash', { p: o(b, 0, 0, 4.4), s: [s * 1.1, s * 0.95], life: 0.36, c: T > 2 ? '#ffe89a' : '#bfe8ff', h: 2.2, b: 1.6, add: 0.25, u: (q, t) => { q.P.y -= 3.7 * E.in(cl(t / 0.1)); q.rr = PI + dir * 0.5 * (1 - cl(t / 0.1)); } });
    k.after(0.1, () => { fx.bolt(V(b.x + 0.4, b.y + 7, b.z - 0.3), b, { color: '#cdeeff', width: 0.3, life: 0.22, branches: 3, jitter: 0.16 }); k.f('crack', { p: b, s: 5, r: [0.1, 1], life: 0.7, c: T > 2 ? '#ffd23f' : '#7ad4ff', h: 2.4 }); k.q('burst', { p: b, s: 3, life: 0.1, c: '#ffffff', h: 1.8, add: 0.6, b: 1.6 }); fx.sparks({ p: b, n: 18, dir: UP, cone: 75, speed: [7, 17], colors: ELEC }); fx.light(b, { color: '#8fdcff', r: 6, k: 2, life: 0.25 }); fx.shake(0.13, 0.2); });
  },
  // ═══ GIÓ
  'kite-soar'(fx, c) { // cánh diều thoi lượn vòng số tám, đuôi giấy uốn theo
    const { k, a, T } = H(fx, c), P1 = V(), fly = (t, out) => out.set(a.x + sin(t * 7) * 1.5, a.y + 1.4 + sin(t * 14) * 0.5, a.z - 0.2 + cos(t * 7) * 0.8);
    const nose = (t, D) => { fly(t + 0.03, D); fly(t, P1); D.sub(P1); }; slabS(k, fly, nose, 1.7, 1.35, (u) => (u < 0.6 ? u / 0.6 : (1 - u) / 0.4), { c: T > 2 ? '#ff7a1a' : '#e8321f', c1: '#ffd23f', life: 0.6, h: 1.6 });
    for (let i = 0; i < 2; i++) k.s({ f: (u, t, x, out) => { fly(max(0, t - 0.03 - (1 - u) * 0.3), out); out.y += sin(u * 14 + i * 2) * 0.12 - i * 0.14; }, w: 0.2, st: 1, fr: 30, wf: (u) => 0.3 + 0.7 * u, c: i ? '#3fe0b0' : '#ffd23f', life: 0.7, h: 1.4 });
  },
  'plane-launch'(fx, c) { // máy bay giấy bay vòng cung sang đối thủ, vệt chấm chấm phía sau
    const { k, a, b, o, go, r, T } = H(fx, c), N = T > 2 ? 2 : 1, P1 = V();
    for (let i = 0; i < N; i++) { const s = r(-0.9, 0.9), f = go(o(a, 0.3, s, 0.7), o(b, -0.3, s * 0.3, 0.3), 1.0); k.q('chev', { p: a, s: [0.75, 1.05], life: 0.3, d: i * 0.08, c: ['#ffffff', '#ffb04a', '#5affc8', '#ff7a9a'][T], h: 1.7, b: 1.2, m: 2, Y: V(1, 0, 0), out: 0.92, u: (q, t, x) => { f(x, q.P); f(x + 0.05, P1); q.Y.subVectors(P1, q.P); } }); k.s({ f: (u, t, x, out) => f(cl(x * 1.2 - (1 - u) * 0.6), out), w: 0.16, st: 2, fr: 14, c: '#e8fff8', life: 0.36, d: i * 0.08, h: 1.6 }); }
  },
  'balloon-pop'(fx, c) { // bóng phồng căng rồi tách thành mảnh cao su, một vòng hơi trắng
    const { k, m, o, r, rd } = H(fx, c), p = o(m, -0.5, 0, 0.5), C = ['#ff2f3f', '#ffd23f', '#3fb0ff', '#3fe0b0'][Math.floor(r(4))];
    slabS(k, (t, A) => A.copy(p), (t, D) => D.set(0, 1, 0), 1.7, 1.6, (u) => Math.sqrt(max(0, 1 - (u * 2 - 1) ** 2)), { c: C, life: 0.1, in: 0, out: 0.95, h: 1.7 });
    k.after(0.07, () => { k.q('ringB', { p, s: 2.6, s0: 0.35, life: 0.2, c: '#ffffff', h: 1.9, add: 0.4, b: 1.2 }); for (let i = 0; i < 10; i++) k.q('shardA', { p, s: r(0.35, 0.7), tum: r(8, 20), v: rd(1.2).multiplyScalar(r(5, 10)), dr: 3, g: 7, life: r(0.4, 0.65), c: C, h: 1.8 }); });
  },
  'hot-air'(fx, c) { // luồng hơi hẹp gợn sóng, cam gần miệng nòng rồi nhạt dần
    const { k, a, d, n, L } = H(fx, c);
    for (let i = 0; i < 3; i++) k.s({ f: (u, t, x, out) => { out.copy(a).addScaledVector(d, 0.8 + u * L).addScaledVector(n, (i - 1) * (0.15 + u * 0.55) + sin(u * 11 - t * 24 + i * 2) * 0.13); out.y += 0.35; }, w: 0.34, wf: (u) => 0.5 + u, st: 3, fr: i * 9, c: '#ff9a4a', c1: '#d8fff2', life: 0.36, hd: (x) => cl(x * 4), tl: (x) => sm(0.4, 1, x), h: 1.4 });
  },
  'cock-crow'(fx, c) { // ba lông đuôi gà xoè quạt chém, một tiếng gáy bung vạch
    const { k, a, m, o, up } = H(fx, c), C = ['#ff7a2a', '#ffd23f', '#3fd0a0'], p = up(a, 1.5);
    for (let i = 0; i < 3; i++) { const an = -0.6 + i * 0.6, Y = o(V(), cos(an), sin(an), 0.3).normalize(); k.q('feather', { p: o(m, -0.7, 0, 0.3), s: [0.85, 2.5], Y, life: 0.32, d: i * 0.035, s0: 0.3, e: 'back', c: C[i], h: 1.6, er: 1, b: 1, u: (q, t, x) => q.P.addScaledVector(Y, 0.9 * E.out(x)) }); }
    for (let i = 0; i < 4; i++) { const an = 0.35 + i * 0.32; k.q('needle', { p: V(p.x + cos(an) * 0.6, p.y + sin(an) * 0.6, p.z), s: [0.14, 0.7], rot: an - HALF, life: 0.25, c: '#ffe08a', h: 2, v: V(cos(an) * 2.4, sin(an) * 2.4, 0), dr: 3 }); }
  },
  'boomerang'(fx, c) { // cánh cong quay tít bay một vòng bầu dục rồi về
    const { k, a, d, n, L, r, T } = H(fx, c), s = r(1) > 0.5 ? 1 : -1, w = (L + 0.9) / 2, f = (x, out) => { const an = x * TAU - PI; out.copy(a).addScaledVector(d, w + cos(an) * w).addScaledVector(n, s * sin(an) * 1.15); out.y += 0.45; return out; };
    k.q('slash', { p: a, s: [1.5, 1.1], life: 0.42, c: T > 2 ? '#cfeaff' : '#ffb060', h: 1.8, m: 1, n: UP, spin: 30 * s, out: 0.9, b: 1, u: (q, t, x) => f(x, q.P) });
    k.s({ f: (u, t, x, out) => f(cl(x - (1 - u) * 0.3), out), w: 0.34, st: 0, c: '#3fe0b0', c1: '#ffffff', wf: (u) => u, life: 0.46, h: 1.8 });
  },
  'fan-gear'(fx, c) { // năm cánh quạt trần quay trên đầu, càng lên số càng nhiều vòng gió phả ra
    const { k, a, d, n, L, side, up } = H(fx, c), g = Math.max(1, Math.min(4, +c.part?.mem || 2)), p = up(a, 1.4);
    for (let i = 0; i < 5; i++) k.q('bar', { p, fol: side, s: [0.3, 1.2], m: 2, Y: V(1, 0, 0), life: 0.4, c: '#d8b070', h: 1.2, b: 0.9, u: (q, t) => { const an = i / 5 * TAU + t * (12 + g * 5); q.P.x += cos(an) * 0.75; q.P.z += sin(an) * 0.75; q.Y.set(cos(an), 0, sin(an)); } });
    for (let i = 0; i < g; i++) k.s({ f: (u, t, x, out) => { const an = (u - 0.5) * 1.1, rr = 0.8 + E.out(x) * (L + 1); out.copy(a).addScaledVector(d, cos(an) * rr).addScaledVector(n, sin(an) * rr); out.y += 0.3 + i * 0.22; }, w: 0.6, wf: (u) => sin(PI * u), st: 3, fr: i * 7, c: '#3fe0b0', c1: '#f0fffa', life: 0.42, d: 0.06 + i * 0.07, h: 1.8 });
  },
  'sail-ram'(fx, c) { // cánh buồm căng sau lưng, mũi nước chữ V rẽ hai bên theo cú lao
    const { k, a, d, n, L, o, r, side } = H(fx, c);
    slabS(k, (t, A) => { A.copy(fx.topPos(side)); A.y += 1.5; }, (t, D) => D.set(-0.15, 1, 0), 2.1, 2.0, (u, x) => (1 - u * 0.62) * (0.4 + 0.6 * E.back(cl(x * 4))), { c: '#d8521a', c1: '#ffc04a', fr: 44, life: 0.5, h: 1.5 });
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) k.s({ f: (u, t, x, out) => { const w = (1 - u) * (1.6 + i * 0.7) * (0.4 + x); out.copy(a).addScaledVector(d, -0.8 + u * (1.4 + L * E.out(x))).addScaledVector(n, s * w); out.y = floorY(out.x, out.z) + 0.18 + 0.3 * sin(PI * u); }, w: 0.42 - i * 0.12, wf: (u) => sin(PI * cl(u * 0.9 + 0.05)), c: '#4ad8f0', c1: '#ffffff', life: 0.5, d: i * 0.05, h: 1.8 });
    for (let i = 0; i < 8; i++) k.q('drop', { p: o(a, 0.5, r(-0.8, 0.8), 0), s: r(0.15, 0.3), v: d.clone().multiplyScalar(r(3, 7)).add(V(0, r(3, 6), 0)), g: 14, life: 0.5, c: '#8ff0ff', h: 1.4 });
  },
  'draft'(fx, c) { // khe gió hẹp thổi xuyên qua thân mình, rèm trắng tung ra
    const { k, a, b, d, n, L, r } = H(fx, c);
    for (let i = 0; i < 6; i++) { const s = (i - 2.5) * 0.24, y = r(0.1, 0.9); k.s({ f: (u, t, x, out) => { out.copy(a).addScaledVector(d, -2.4 + u * (L + 4)).addScaledVector(n, s * (0.6 + abs(u - 0.4) * 3)); out.y += y; }, w: 0.2, c: i % 2 ? '#3fe0b0' : '#eafff6', life: 0.32, d: i * 0.015, hd: (x) => cl(x * 2.6), tl: (x) => sm(0.2, 1, x), h: 2.2 }); }
    for (const s of [-1, 1]) k.s({ f: (u, t, x, out) => { out.copy(a).addScaledVector(d, 0.7 + u * 1.7).addScaledVector(n, s * (0.7 + sin(u * 5 - t * 16) * 0.2)); out.y += 1.0 - u * 0.35; }, w: 0.7, st: 3, fr: 3, wf: () => 1, c: '#ffffff', c1: '#c8f4ec', life: 0.42, h: 1.1 }); fx.wave(b, { k: 0.5, r: 3 });
  },
  'shutter-slam'(fx, c) { // hai cánh cửa chớp khép sập vào đối thủ, bụi bật ra
    const { k, b, o, foe } = H(fx, c), p = o(b, 0, 0, 0.5);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.q('bar', { p, fol: foe, s: [0.27, 1.25], rot: HALF, life: 0.4, c: i % 2 ? '#2f9a7a' : '#5ad8a8', h: 1.4, b: 1.6, u: (q, t) => { q.P.x += s * (0.68 + 1.6 * (1 - E.in(cl(t / 0.09)))); q.P.y += (i - 2) * 0.34; } });
    k.after(0.09, () => { k.q('burst', { p, s: 3, life: 0.1, c: '#eafff6', h: 2, add: 0.6, b: 1.9 }); for (let i = 0; i < 6; i++) k.q('puff', { p, s: 0.8, v: V(cos(i) * 5, 1.5, sin(i) * 5), dr: 4, life: 0.4, c: '#e8e2d2', a: 0.7 }); fx.shake(0.12, 0.18); });
  },
  'hopper-kick'(fx, c) { // vệt nhảy cóc xanh nảy từng nhịp, tới nơi là dấu đá liên hoàn
    const { k, a, b, o, r, T } = H(fx, c), p0 = o(a, 0.6), p1 = o(b, -0.6), N = 5 + T;
    k.s({ f: (u, t, x, out) => { out.lerpVectors(p0, p1, u); out.y += abs(sin(u * PI * 3)) * 1.5; }, w: 0.22, st: 0, c: '#5ac02a', c1: '#d8ff8a', life: 0.36, hd: (x) => cl(x * 2.4), tl: (x) => sm(0.35, 1, x), h: 2 });
    for (let i = 0; i < N; i++) { const an = r(TAU), p = V(b.x + cos(an) * 0.8, b.y + r(0.1, 1), b.z + sin(an) * 0.8); k.q('claw', { p, s: [0.6, 1.3], rot: r(-1, 1), life: 0.17, d: 0.06 + i * 0.05, c: '#d8ff8a', h: 2.2, add: 0.3, b: 1.6, in: 0 }); }
  },
  'spring-punch'(fx, c) { // lò xo bật thẳng, nắm đấm đập vào, sao nổ
    const { k, a, b, d, n, L, o, T } = H(fx, c), len = max(1.2, L - 0.3), ext = (t) => len * (t < 0.09 ? E.out(t / 0.09) : 1 - 0.75 * sm(0.14, 0.36, t));
    k.s({ f: (u, t, x, out) => { const w = u * TAU * 6; out.copy(a).addScaledVector(d, 0.6 + u * max(0.1, ext(t) - 0.6)).addScaledVector(n, cos(w) * 0.24); out.y += 0.5 + sin(w) * 0.24; }, w: 0.17, st: 1, fr: 0, wf: () => 1, c: '#c9d6e6', life: 0.36, h: 1.4 });
    k.q('ball', { p: a, s: T > 2 ? 2.0 : 1.5, life: 0.36, c: T > 2 ? '#ffc53d' : '#ff2a2a', h: 1.35, b: 1.6, in: 0, out: 0.85, u: (q, t) => { q.P.copy(a).addScaledVector(d, ext(t)); q.P.y += 0.5; q.kx = t > 0.08 && t < 0.13 ? 1.25 : 1; } });
    k.after(0.08, () => { k.q('burst', { p: o(b, -0.5, 0, 0.4), s: 2.7, life: 0.11, c: '#fff0a0', h: 2.1, add: 0.5, b: 2 }); fx.wave(b, { k: 0.8, r: 3.5 }); fx.shake(0.08, 0.14); });
  },
  'stork-dive'(fx, c) { // từng con cò lao chéo từ trên trời xuống, mỗi con để một vệt trắng
    const { k, b, d, n, r } = H(fx, c), N = Math.min(8, c.part?.birds || 3), flip = d.x > 0 ? -1 : 1;
    for (let i = 0; i < N; i++) { const s = (i % 2 ? 1 : -1) * r(0.6, 2), p0 = V(b.x - d.x * 3.4 + n.x * s, b.y + r(3.6, 5), b.z - d.z * 3.4 + n.z * s), p1 = V(b.x + r(-0.5, 0.5), b.y + 0.4, b.z + r(-0.5, 0.5)); k.q('birdL', { p: p0, s: [1.5, 1.2], life: 0.24, d: i * 0.09, c: '#ffffff', h: 1.35, b: 1, in: 0.02, out: 0.9, rot: 0.6 * flip, u: (q, t, x) => { q.P.lerpVectors(p0, p1, x ** 1.5); q.kx = flip; q.ky = 0.75 + 0.3 * sin(t * 40); } }); k.s({ f: (u, t, x, out) => out.lerpVectors(p0, p1, cl(x * 1.1 - (1 - u) * 0.4) ** 1.5), w: 0.22, c: '#8fffe0', c1: '#ffffff', wf: (u) => u, life: 0.27, d: i * 0.09, h: 1.6 }); }
    k.after(0.22, () => { for (let i = 0; i < 5; i++) k.q('shardB', { p: b, s: [0.2, 0.6], tum: 7, v: V(r(-3, 3), r(2, 4), r(-3, 3)), g: 4, dr: 2, life: 0.7, c: '#ffffff', h: 1.2 }); });
  },
  'windmill'(fx, c) { // bốn cánh cối xay khổng lồ quét qua điểm chạm một phần tư vòng
    const { k, a, d, T } = H(fx, c), a0 = Math.atan2(d.z, d.x), N = T > 2 ? 3 : 4;
    for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) k.s({ f: (u, t, x, out) => { const an = a0 + i / N * TAU - 0.9 + E.out(x) * 1.7 - j * 0.16; out.set(a.x + cos(an) * (0.7 + u * 2.1), a.y + 0.55, a.z + sin(an) * (0.7 + u * 2.1)); }, w: j ? 0.13 : 0.5, st: j ? 0 : 1, fr: j ? 0 : 34, wf: () => 1, c: j ? '#8fffe0' : '#fff0d0', c1: j ? '#ffffff' : '#e8c890', life: 0.4, h: j ? 2.2 : 1.1, a: j ? 1 : 0.9 });
    k.f('swirl', { p: a, s: 5.6, c: '#3fe0b0', h: 1.1, spin: 9, life: 0.42 });
  },
  'rotor'(fx, c) { // cánh quạt trên đầu quay thành đĩa, gió ép xuống sàn, cả cụm bốc lên
    const { k, a, arc, r, side } = H(fx, c), p = V(a.x, a.y + 1.1, a.z);
    k.q('ringT', { p, fol: side, m: 1, n: UP, s: 3.6, life: 0.8, c: '#e8fff8', h: 1.5, a: 0.6, add: 0.4 }); for (let i = 0; i < 4; i++) k.q('bar', { p, fol: side, X: V(0, 0, 1), Y: V(1, 0, 0), s: [0.26, 3.5], rot: i * PI / 4, spin: 34, life: 0.8, c: i ? '#dfe7f2' : '#ffd23f', a: i ? 0.35 : 0.8, h: 1.2 });
    for (let i = 0; i < 3; i++) arc(a, (x) => 0.8 + 3 * E.out(x), -0.45, { c: '#9ffbe0', w: 0.4, st: 3, life: 0.5, d: i * 0.12, h: 1.4 }); for (let i = 0; i < 8; i++) { const an = r(TAU); k.q('puff', { p: a, s: r(0.6, 1), v: V(cos(an) * 6, 0.4, sin(an) * 6), dr: 3, life: 0.6, c: '#d8d2c2', a: 0.55 }); }
  },
  'arrow-volley'(fx, c) { // cánh cung vàng hiện ra, loạt tên xếp quạt lao tới cắm lia lịa
    const { k, a, b, d, n, r, T } = H(fx, c), N = Math.min(18, c.part?.volley || 8);
    k.s({ f: (u, t, x, out) => { const an = (u - 0.5) * 2.3; out.copy(a).addScaledVector(d, 0.2 + cos(an) * 1.5).addScaledVector(n, sin(an) * 1.7); out.y += 0.6; }, w: 0.3, st: 1, fr: 20, c: '#ffc53d', c1: '#fff2b0', life: 0.45, h: 1.5 });
    for (let i = 0; i < N; i++) { const s = (i / (N - 1) - 0.5) * 3, p0 = V(a.x + n.x * s + d.x * 0.8, a.y + 0.6 + r(0.4), a.z + n.z * s + d.z * 0.8), p1 = V(b.x + r(-0.45, 0.45), b.y + r(0, 0.8), b.z + r(-0.45, 0.45)), Y = p1.clone().sub(p0).normalize(), dl = 0.03 + i * 0.04; k.q('needle', { p: p0, s: [0.7, 2.0], Y, life: 0.2, d: dl, c: T > 2 ? '#8fffe0' : '#fff0b0', h: 3, in: 0, out: 0.95, b: 1.6, u: (q, t, x) => q.P.lerpVectors(p0, p1, x) }); if (i < 12) k.s({ f: (u, t, x, out) => { out.lerpVectors(p0, p1, cl(x * 1.2 - (1 - u) * 0.7)); }, w: 0.13, wf: (u) => u, c: '#3fe0b0', c1: '#ffffff', life: 0.24, d: dl, h: 2.4 }); if (i % 3 === 0) k.q('star4', { p: p1, s: 0.9, life: 0.1, d: dl + 0.16, c: '#ffffff', h: 2, add: 0.7, b: 1.5 }); }
    fx.light(b, { color: '#7affdc', r: 4, k: 1.1, life: 0.5 });
  },
  'twister'(fx, c) { // vòi rồng dựng lên quanh đối thủ, bảy dải xoắn loe miệng, lá và sỏi cuốn theo
    const { k, b, r, T } = H(fx, c), hgt = 3.7;
    for (let i = 0; i < 7; i++) { const a0 = i / 7 * TAU; k.s({ f: (u, t, x, out) => { const g = E.out(cl(x * 3)), an = a0 + u * 5.5 - t * 12, rr = (0.75 + u * u * 1.05) * (0.6 + 0.4 * g); out.set(b.x + cos(an) * rr, floorY(b.x, b.z) + 0.1 + u * hgt * g, b.z + sin(an) * rr); }, w: 0.4, wf: (u) => (0.3 + u) * min(1, (1 - u) * 5), st: i % 2 ? 0 : 3, fr: i * 6, c: '#0fa888', c1: T > 2 && i === 0 ? '#ffd23f' : '#aef8e4', life: 0.8, d: i * 0.02, h: 1.25, a: 0.7, out: 0.6 }); }
    for (let i = 0; i < 12; i++) { const a0 = r(TAU), y = r(0.2, 3.3), w = 0.9 + (y / hgt) ** 2; k.q(i % 3 ? 'leaf' : 'stoneB', { p: b, s: r(0.25, 0.5), tum: r(6, 14), life: 0.8, u: (q, t) => { const an = a0 - t * 11; q.P.set(b.x + cos(an) * w, b.y + y * E.out(cl(t * 3)), b.z + sin(an) * w); } }); }
    k.f('swirl', { p: b, s: 5.5, c: '#3fe0b0', h: 1.7, spin: -15, life: 0.8 }); fx.wave(b, { k: 1, r: 5 }); fx.light(b, { color: '#5affd0', r: 5, k: 1.2, life: 0.5 });
  },
};
export default { build, sig };
