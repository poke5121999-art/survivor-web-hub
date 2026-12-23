// Mô hình và hiệu ứng của parts2.js. Mỗi part một hình bóng riêng, bốn bậc thêm khối thật chứ không chỉ đổi màu.
// Quy ước: x hướng tâm ra ngoài, y lên, z tiếp tuyến (dương là phía đón đòn); góc tính bằng ĐỘ; put(b, vật liệu, khối, màu, bán kính, góc, cao).
import { THREE, plate, sector as sector0, arcPts, lathe as lathe0, cyl as cyl0, box, ball as ball0, gem, torus as torus0, tube as tube0, horn as horn0, polar, seeded, DEG, TAU } from '../kit.js';
import { kit, V, E, sm, mix, cl, floorY } from '../sigkit.js';

const { sin, cos, PI, abs, min, max } = Math, HALF = PI / 2;
// Mỗi part dưới 3.500 tam giác: `Q` là hệ số thưa lưới của lượt dựng hiện tại (bảng LOD cuối tệp), chỉ giảm số đoạn cong, không bỏ khối.
let Q = 1; const qn = (n, lo) => max(min(n, lo), Math.round(n * Q));
const horn = (p, w, h, seg = 18, rad = 10) => horn0(p, w, h, qn(seg, 3), qn(rad, 4)), ball = (r, w = 16, h = 12) => ball0(r, qn(w, 6), qn(h, 4)), cyl = (a, b, h, seg = 20) => cyl0(a, b, h, qn(seg, 6));
const torus = (R, r, seg = 10, tub = 40, arc = TAU) => torus0(R, r, qn(seg, 3), qn(tub, 9), arc), tube = (p, r, seg = 32, rad = 8, c = false) => tube0(p, r, seg > 24 ? qn(seg, 20) : seg, qn(rad, 3), c), sector = (a, b, c, d, o) => sector0(a, b, c, d, Q < 0.8 ? { ...o, bevel: 0 } : o);
const P = (r, a, y = 0) => [r * cos(a * DEG), y, r * sin(a * DEG)];
const lerp = (a, b, t) => a + (b - a) * t;
const lathe = (prof, seg = 20) => { let s = 0; for (let i = 0; i < prof.length - 1; i++) s += (prof[i][0] + prof[i + 1][0]) * (prof[i + 1][1] - prof[i][1]); return lathe0(s < 0 ? prof.slice().reverse() : prof, qn(seg, 9)); };
const circ = (r, n = 20, x = 0, z = 0) => Array.from({ length: n }, (_, i) => { const p = polar(r, i / n * TAU); return [p[0] + x, p[1] + z]; });
const put = (b, m, g, c, r, a, y, o) => b.add(m, g, c, { at: [r, y, 0], spin: a * DEG, ...o });
const fat = (w) => (t) => max(0.002, w * sin(PI * min(1, t * 0.8 + 0.2)) ** 0.85);
const thin = (w, p = 0.7) => (t) => max(0.0015, w * (1 - t) ** p);
const same = (w) => () => w;
/** Máng dưới riêng của gói này: thân tối, gờ trong màu bậc. */
function tray(b, size, { outer = 0.86, color = '#39414e', mat = 'metal', h = 0.09, n } = {}) {
  const H = (size * 30 - 1.6) * DEG;
  b.add(mat, sector(0.52, outer, -H, H, { y: -0.12, h, bevel: 0.016, seg: 1, n: n || size * 10 }), color);
  b.add('metal', sector(0.524, 0.566, -H, H, { y: -0.05, h: 0.05, bevel: 0.01, seg: 1, n: size * 8 }), b.trim);
  return size * 30 - 1.6;
}
/** Ngọn lửa hai lớp nghiêng ra ngoài: gốc (x,y,z) trong hệ riêng rồi xoay theo góc a. */
function flame(b, x, y, z, s, a = 0, c = ['#ff4a0c', '#ffd25a'], k = 1.6, lean = 0.35, one = 0) {
  const pts = (q) => [[x, y, z], [x + s * 0.12 * lean, y + s * 0.42 * q, z - s * 0.06], [x + s * 0.3 * lean, y + s * 0.74 * q, z + s * 0.05], [x + s * lean, y + s * 1.12 * q, z + s * 0.02]], w = (q) => (t) => max(0.002, s * q * sin(PI * min(1, t * 0.72 + 0.28)) ** 0.8);
  b.add('glow', horn(pts(1), w(0.3), w(0.3), 7, 6), c[0], { spin: a * DEG, k, to: c[1], axis: 'y' });
  if (!one) b.add('glow', horn(pts(0.62).map((p) => [p[0] + s * 0.1, p[1] + s * 0.04, p[2]]), w(0.2), w(0.2), 5, 5), c[1], { spin: a * DEG, k: k * 1.25 });
}
const bolt = (b, r, a, y, s = 0.02, c = '#d3dbe6') => put(b, 'metal', cyl(s, s * 0.85, s, 6), c, r, a, y);
/** Xích: các mắt vuông góc nhau dọc theo một đường cong. */
function chain(b, pts, n, R, r, color, o) {
  const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), X = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = cv.getPoint(t), g = torus(R, r, 5, 10); g.scale(1.45, 1, 1); if (i % 2) g.rotateX(HALF); m.compose(p, q.setFromUnitVectors(X, cv.getTangent(t)), new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m); b.add('metal', g, color, o); }
}
const shine = (b, k) => { const m = b.group.children.find((c) => c.name === 'glow' && c.isMesh); if (!m) return; if (!m.userData.own) { m.material = m.material.clone(); m.userData.own = 1; } m.material.color.setScalar(k); };
const num = (v) => (typeof v === 'number' && v === v ? v : 0);
const spiral = (r0, r1, turns, n, y, x = 0, z = 0) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = t * turns * TAU, r = lerp(r0, r1, t); return [x + r * cos(a), y, z + r * sin(a)]; });

const BUILD = {
  // ═════════════ LỬA
  'than-to-ong'(b, t) { // bánh than tròn đục lỗ, lửa thò lên từ từng lỗ; bậc sau thêm bánh rồi chồng thành lò
    tray(b, 1, { outer: 0.9, color: '#4b3a33' });
    const coal = (r, a, R, y, h, f) => {
      const hs = [[0, 0], ...Array.from({ length: 6 }, (_, i) => polar(R * 0.62, i * 60 * DEG))];
      put(b, 'matte', plate(circ(R, 20), { y: 0, h, bevel: t > 1 ? 0 : 0.022, seg: 1, holes: hs.map(([x, z]) => circ(R * 0.155, t > 1 ? 5 : 7, x, z)) }), t > 2 ? '#2a2025' : '#332a27', r, a, y);
      put(b, 'glow', cyl(R * 0.86, R * 0.86, 0.01, 14), t > 1 ? '#2a7bff' : '#ff5a10', r, a, y + h * 0.55, { k: 1.5 });
      const c0 = polar(r, a * DEG); hs.forEach(([x, z], i) => { const q = polar(1, a * DEG), X = c0[0] + x * q[0] - z * q[1], Z = c0[1] + x * q[1] + z * q[0]; if (f > 0 && (i === 0 || i % 2 || t > 1)) flame(b, Math.hypot(X, Z), y + h - 0.03, 0, f * (i ? 0.75 : 1.1), Math.atan2(Z, X) / DEG, ['#ff3a08', '#ffc04a'], 1.5, 0.15, i || t > 2); });
    };
    [[[0.78, 0, 0.225]], [[0.77, -14, 0.175], [0.79, 14, 0.175]], [[0.69, -17, 0.155], [0.69, 17, 0.155], [0.94, 0, 0.17]], [[0.69, -17, 0.165], [0.69, 17, 0.165], [0.95, 0, 0.18]]][t].forEach(([r, a, R]) => coal(r, a, R, -0.04, 0.17, 0.11 + t * 0.012));
    if (t > 2) { coal(0.79, 0, 0.15, 0.13, 0.12, 0.19); for (let i = 0; i < 7; i++) { const w = (i - 3) * 36 * DEG; b.add('metal', horn([[0.8 + 0.34 * cos(w), -0.08, 0.36 * sin(w)], [0.8 + 0.39 * cos(w), 0.06, 0.41 * sin(w)], [0.8 + 0.35 * cos(w), 0.2, 0.37 * sin(w)]], same(0.02), same(0.02), 5, 5), '#ffb53a'); } }
    // Kẹp gắp than: hai càng sắt ôm bánh ngoài cùng.
    const R = [0.25, 0.36, 0.34, 0.37][t], x = 0.79;
    for (const s of [-1, 1]) b.add('metal', horn([[x + R + 0.02, 0.02, 0.03 * s], [x + R * 0.8, 0.03, R * 0.72 * s], [x, 0.03, R * 1.06 * s], [x - R * 0.55, 0.03, R * 0.9 * s]], same(0.02), same(0.014), 12, 6), t > 1 ? b.trim : '#8d97a6');
    put(b, 'metal', cyl(0.032, 0.032, 0.05, 10), b.trim, x + R + 0.02, 0, 0.02);
    b.anim((q, st) => shine(b, 0.82 + 0.18 * sin(q * 5.3) + (st.flash || 0) * 1.4));
  },
  'phao-hoa'(b, t) { // giàn ống phóng chĩa ra ngoài, đầu rocket nhọn; thêm ống, rồi thêm tầng
    const H = tray(b, 2, { outer: 0.84, color: '#4a1420', mat: 'gloss' }), C = ['#ff3b3b', '#ffc21e', '#2fd0ff', '#ff5ac8', '#6be04a'];
    const tb = (a, y, tilt, L, R, i, rocket) => {
      const G = new THREE.Group(), q = (g) => g.rotateZ(-HALF + tilt);
      put(b, 'gloss', q(lathe([[0.001, -L * 0.42], [R, -L * 0.42], [R, L * 0.5], [R * 0.8, L * 0.5], [R * 0.78, L * 0.3], [0.001, L * 0.3]], 12)), C[i % 5], 0.8, a, y);
      for (const u of [-0.28, 0.34]) put(b, 'metal', q(lathe([[R * 0.98, L * u - 0.02], [R * 1.12, L * u - 0.018], [R * 1.12, L * u + 0.018], [R * 0.98, L * u + 0.02]], 12)), '#ffd04a', 0.8, a, y);
      if (rocket) { put(b, 'gloss', q(lathe([[R * 0.66, L * 0.36], [R * 0.68, L * 0.62], [R * 1.0, L * 0.62], [0.001, L * 1.0]], 10)), '#fff2d8', 0.8, a, y); put(b, 'glow', q(new THREE.ConeGeometry(R * 0.4, L * 0.17, 8).translate(0, L * 0.97, 0)), C[(i + 1) % 5], 0.8, a, y, { k: 1.6 }); }
    };
    const n = [3, 4, 5, 5][t], sp = [32, 26, 22, 22][t];
    for (let i = 0; i < n; i++) tb((i - (n - 1) / 2) * sp, 0.03, 0.12, 0.42, [0.095, 0.092, 0.088, 0.088][t], i, 1);
    if (t > 1) for (let i = 0; i < (t > 2 ? 4 : 2); i++) tb((i - (t > 2 ? 1.5 : 0.5)) * (t > 2 ? 22 : 44), t > 2 ? 0.2 : 0.18, t > 2 ? 0.75 : 0.36, t > 2 ? 0.42 : 0.36, 0.075, i + 2, 1);
    b.add('matte', sector(0.6, 0.66, -H * DEG, H * DEG, { y: -0.03, h: 0.07, bevel: 0.01, seg: 1, n: 16 }), '#6b3a1c');
    const fuse = []; for (let i = 0; i <= 16; i++) fuse.push(P(0.6 + (i % 2) * 0.014, lerp(-H + 3, H - 3, i / 16), 0.05)); b.add('matte', tube(fuse, 0.013, 40, 5), '#f2dfae');
    const s = b.sub(); for (const k of [[1, 0.3, 0.3], [0.3, 1, 0.3], [0.3, 0.3, 1]]) s.add('glow', gem(0.07), '#ffd060', { scale: k, k: 2.6 }); s.group.position.set(...P(0.6, H - 3, 0.07));
    b.anim((q, st) => { s.group.scale.setScalar(0.75 + 0.35 * abs(sin(q * 19)) + (st.flash || 0)); s.group.rotation.y = q * 9; });
  },
  'den-troi'(b, t) { // đèn trời giấy treo trên khung tre: hai, ba, bốn, rồi cả chùm năm chiếc có đèn cái
    const H = tray(b, 1, { outer: 0.78, color: '#6a4420', mat: 'matte' });
    const lamp = (r, a, y, s, i) => {
      put(b, 'glow', lathe([[0.001, -0.085], [0.055, -0.085], [0.092, -0.02], [0.1, 0.05], [0.075, 0.115], [0.03, 0.135], [0.001, 0.137]].map(([x, q]) => [x * s, q * s]), 12), '#d8260a', r, a, y, { to: '#ff9a2a', axis: 'y', k: 1.15 });
      for (let j = 0; j < 6; j++) { const w = j * 60 * DEG, q = (u, v) => [u * s * cos(w), v * s, u * s * sin(w)]; put(b, 'gloss', horn([q(0.058, -0.085), q(0.096, -0.02), q(0.104, 0.05), q(0.078, 0.117), q(0.03, 0.138)], same(0.006 * s), same(0.006 * s), 8, 4), '#5e0f08', r, a, y); }
      put(b, 'metal', torus(0.056 * s, 0.013 * s, 5, 14), b.trim, r, a, y - 0.087 * s); put(b, 'glow', gem(0.03 * s), '#fff0b0', r, a, y - 0.1 * s, { k: 2.4, scale: [1, 1.5, 1] });
      for (let j = 0; j < 2; j++) put(b, 'gloss', box(0.008, 0.1 * s, 0.022 * s), '#ffcf3a', r + (j - 0.5) * 0.04 * s, a, y - 0.13 * s);
    };
    const S = [[[0.84, -15, 0.09, 1.25], [0.84, 15, 0.09, 1.25]], [[0.8, -21, 0.08, 1.1], [0.95, 0, 0.1, 1.3], [0.8, 21, 0.08, 1.1]], [[0.74, -21, 0.06, 1.05], [0.95, -11, 0.1, 1.2], [0.95, 13, 0.1, 1.2], [0.72, 20, 0.06, 1.05]], [[0.7, -23, 0.05, 1], [0.97, -17, 0.05, 1.12], [0.97, 17, 0.05, 1.12], [0.7, 23, 0.05, 1], [0.84, 0, 0.13, 1.75]]][t];
    S.forEach((q, i) => lamp(...q, i));
    // Cần tre cong từ gờ trong, dây treo.
    for (const [r, a, y, s] of S) { b.add('matte', horn([[0.55, -0.02, 0], [0.6, y * 0.5 + 0.12, 0], [r - 0.04, y + 0.155 * s, 0], [r + 0.03, y + 0.15 * s, 0]], thin(0.02, 0.4), thin(0.02, 0.4), 9, 6), '#c9a24a', { spin: a * DEG }); }
    if (t > 1) b.add('matte', tube([P(0.6, -H + 3, 0.03), P(0.62, 0, 0.06), P(0.6, H - 3, 0.03)], 0.02, 14, 6), '#b98f3a');
    b.anim((q, st) => shine(b, 0.85 + 0.13 * sin(q * 2.4) + (st.flash || 0) * 1.2));
  },
  'duoc-te'(b, t) { // đài đồng đen dài, ba bó đuốc lớn chĩa ra; bậc cao thêm đuốc con và vạc lửa ở giữa
    tray(b, 3, { outer: (q) => 0.78 + 0.05 * abs(sin(q * PI * 6)), color: '#2c2a30', n: 60 });
    b.add('metal', sector(0.6, 0.72, -84 * DEG, 84 * DEG, { y: -0.035, h: 0.06, bevel: 0.015, seg: 1, n: 26 }), '#3a3330');
    const torch = (a, s) => {
      const o = { spin: a * DEG }, L = [[0.6, 0.0, 0], [0.74, 0.03, 0], [0.86, 0.07, 0]];
      b.add('metal', horn(L, (q) => (0.045 + 0.035 * q) * s, (q) => (0.045 + 0.03 * q) * s, 7, 9), '#4a3a2c', o);
      for (const u of s > 1 ? [0.66, 0.78] : [0.72]) b.add('metal', torus(0.062 * s, 0.014 * s, 5, 14).rotateZ(HALF - 0.25), b.trim, { at: [u, (u - 0.6) * 0.27, 0], ...o });
      b.add('metal', lathe([[0.001, -0.03], [0.06, -0.02], [0.13, 0.05], [0.115, 0.055], [0.05, 0.0], [0.001, 0.0]].map(([x, y]) => [x * s, y * s]), 14), t > 1 ? '#c98a34' : '#7a5a34', { at: [0.88, 0.07, 0], ...o });
      flame(b, 0.88, 0.07, 0, 0.23 * s, a, ['#ff2a06', '#ffb52a'], 1.7, 0.85); if (s > 1) flame(b, 0.86, 0.07, 0.055 * s, 0.17 * s, a, ['#ff4a0c', '#ffd25a'], 1.6, 0.6, 1); if (s > 1) flame(b, 0.86, 0.07, -0.055 * s, 0.17 * s, a, ['#ff4a0c', '#ffd25a'], 1.6, 0.6, 1);
      if (s > 1) for (const z of [-0.05, 0.04]) b.add('gloss', horn([[0.8, 0.04, z * s], [0.8, -0.03, z * 1.3 * s], [0.81, -0.08, z * 1.3 * s]], fat(0.02), fat(0.018), 5, 5), '#a80f0c', o); // máu nến
    };
    for (const a of [-58, 0, 58]) torch(a, 1.05 + 0.08 * t);
    if (t > 0) for (const a of [-29, 29]) torch(a, 0.62 + 0.1 * t);
    if (t > 1) for (const a of [-80, 80]) torch(a, 0.62 + 0.06 * t);
    if (t > 2) { // vành hào quang lửa chạm mây nối cả đài
      b.add('metal', tube(Array.from({ length: 25 }, (_, i) => P(0.64 + 0.02 * sin(i * 1.9), -80 + i * 6.7, 0.075 + 0.04 * abs(sin(i * 0.8)))), 0.02, 60, 5), b.trim);
      b.add('metal', lathe([[0.001, 0.05], [0.1, 0.06], [0.17, 0.14], [0.15, 0.145], [0.08, 0.09], [0.001, 0.09]], 18), '#ffb53a', { at: [0.72, 0.0, 0] }); flame(b, 0.72, 0.1, 0, 0.36, 0, ['#ff2a06', '#ffd25a'], 1.8, 0.4);
    }
    b.anim((q, st) => shine(b, 0.8 + 0.15 * sin(q * 7) + 0.05 * num(st.mem) + (st.flash || 0)));
  },

  // ═════════════ SÉT
  'ac-quy'(b, t) { // bình ắc quy hộp vuông hai cọc đỏ xanh, vạch mức điện; ghép thêm bình thành giàn
    tray(b, 1, { outer: 0.88, color: '#2a3140' });
    const pods = [[[0.79, 0, 0.32, 0.36]], [[0.79, 0, 0.34, 0.52]], [[0.79, -15, 0.34, 0.33], [0.79, 15, 0.34, 0.33]], [[0.78, -17, 0.34, 0.31], [0.78, 17, 0.34, 0.31], [0.99, 0, 0.2, 0.3]]][t];
    pods.forEach(([r, a, x, z], j) => {
      const o = { spin: a * DEG }, h = 0.22;
      b.add('gloss', box(x, h, z, 0.025), '#141a26', { at: [r, 0.07, 0], ...o }); b.add('gloss', box(x * 1.03, 0.045, z * 1.04, 0.012), t > 2 ? '#1f62d8' : '#27406e', { at: [r, 0.165, 0], ...o });
      for (const s of [-1, 1]) { const c = s > 0 ? '#ff2f24' : '#2a7bff'; b.add('metal', cyl(0.042, 0.036, 0.06, 12), '#e0a050', { at: [r - 0.02, 0.21, z * 0.3 * s], ...o }); b.add('gloss', torus(0.046, 0.016, 6, 14), c, { at: [r - 0.02, 0.2, z * 0.3 * s], ...o }); }
      for (let i = 0; i < 4 + t; i++) b.add('glow', box(0.012, 0.03, z * 0.11), i > 3 ? '#fff27a' : '#35d0ff', { at: [r + x / 2 + 0.004, 0.0 + (i % 2 ? 0.045 : 0), (i - (3 + t) / 2) * z * 0.15], k: 1.8, ...o });
      b.add('gloss', plate([[-0.03, -0.055], [0.022, -0.055], [0.0, -0.012], [0.035, -0.012], [-0.022, 0.065], [-0.002, 0.015], [-0.035, 0.015]], { y: 0, h: 0.012, bevel: 0 }), '#ffd23a', { at: [r + x * 0.27, 0.187, 0], scale: [1.3, 1, 1.3], ...o });
    });
    if (t === 1) b.add('matte', tube([[0.7, 0.18, -0.2], [0.68, 0.3, -0.12], [0.68, 0.3, 0.12], [0.7, 0.18, 0.2]], 0.022, 16, 7), '#d8202a');
    if (t > 1) { const w = (z0, z1, c) => b.add('gloss', tube([P(0.77, z0, 0.23), P(0.74, (z0 + z1) / 2, 0.31), P(0.77, z1, 0.23)], 0.02, 14, 6), c); w(-8, 8, '#ff2f24'); w(-23, 23, '#2a7bff'); }
    if (t > 2) for (let i = 0; i < 3; i++) put(b, 'metal', torus(0.085 - i * 0.015, 0.016, 6, 18), b.trim, 0.99, 0, 0.21 + i * 0.035);
    b.anim((q, st) => shine(b, 0.55 + min(1.2, num(st.mem) * 0.05) + 0.1 * sin(q * 6) + (st.flash || 0)));
  },
  'mat-bao'(b, t) { // con mắt thuỷ tinh to nằm giữa hai mi thép, mi trên có lông mi sét; bậc cao mọc cánh mây và mắt phụ
    tray(b, 2, { outer: 0.82, color: '#1d2c4a' });
    const eye = (r, a, y, s) => {
      const o = { spin: a * DEG };
      b.add('gloss', s > 0.6 ? ball(0.2 * s, 18, 12) : ball(0.2 * s, 10, 7), '#e8f6ff', { at: [r, y, 0], ...o }); // tròng trắng
      const F = (rr, hh, m, c, k, n = 18) => b.add(m, lathe([[0.001, 0], [rr, 0], [rr * 0.92, hh], [0.001, hh * 1.3]].map(([x, q]) => [x * s, q * s]), n).rotateZ(-HALF + 0.55), c, { at: [r + 0.165 * s, y + 0.1 * s, 0], k, ...o });
      F(0.125, 0.012, 'gloss', '#0f4fd0'); F(0.1, 0.028, 'glow', '#27a8ff', 1.3); F(0.045, 0.045, 'matte', '#04102c', 1, 12);
      if (s > 0.6) for (let j = 0; j < 3; j++) { const g = tube(Array.from({ length: 9 }, (_, i) => { const u = i / 8, w = u * 3 + j * TAU / 3, q = (0.045 + 0.065 * u) * s; return [q * cos(w), 0.04 * s, q * sin(w)]; }), 0.007 * s, 12, 4).rotateZ(-HALF + 0.55); b.add('glow', g, '#dff6ff', { at: [r + 0.165 * s, y + 0.1 * s, 0], k: 1.8, ...o }); }
      for (const v of [1, -1]) { // mi thép
        const g = new THREE.SphereGeometry(0.232 * s, s > 0.6 ? qn(18, 12) : 10, s > 0.6 ? 5 : 3, 0, TAU, 0, v > 0 ? 0.78 : 0.7); if (v < 0) g.rotateX(PI); g.rotateZ(v > 0 ? 0.35 : 0.1); g.scale(1, 1, 1.12); b.add('metal', g, '#8fa3bf', { at: [r, y, 0], ...o });
      }
      b.add('metal', torus(0.215 * s, 0.022 * s, 6, 26).scale(1, 1, 1.18).rotateZ(-0.1), b.trim, { at: [r - 0.02 * s, y, 0], ...o });
    };
    const S = [1.0, 1.08, 1.12, 1.16][t]; eye(0.84, 0, 0.05, S);
    // Lông mi là tia sét gãy khúc, toả hai bên.
    const lash = (a, L, y) => { const q = [P(0.72, a, y), P(0.72 + L * 0.4, a + 5 * Math.sign(a), y + 0.03), P(0.72 + L * 0.5, a + 1.5 * Math.sign(a), y + 0.02), P(0.72 + L, a + 8 * Math.sign(a), y - 0.02)]; for (let i = 0; i < 3; i++) b.add('glow', horn([q[i], q[i].map((v, k) => (v + q[i + 1][k]) / 2), q[i + 1]], thin(0.026 - i * 0.006, 0.25), thin(0.02 - i * 0.005, 0.25), 3, 5), '#5cc8ff', { k: 1.7 }); };
    for (const s of [-1, 1]) for (let i = 0; i < 2 + t; i++) lash(s * (21 + i * (t > 1 ? 7.5 : 9)), 0.27 + 0.03 * t - i * 0.02, 0.05 - i * 0.012);
    // Mây xoáy ôm hai đầu cung.
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add('gloss', ball(0.075 - i * 0.012, 10, 7), '#b9d4ef', { at: P(0.64 + i * 0.075, s * (36 + i * 6), -0.01 + (i % 2) * 0.03), scale: [1, 0.7, 1] });
    if (t > 1) for (const s of [-1, 1]) for (let j = 0; j < 2; j++) b.add('metal', horn([P(0.6, s * 26, 0.1), P(0.66, s * (36 + j * 8), 0.2 + j * 0.02), P(0.84 + j * 0.05, s * (46 + j * 5), 0.19 - j * 0.03), P(1.0, s * (42 + j * 9), 0.13 - j * 0.03)], fat(0.034), fat(0.022), 10, 6), j ? '#7d95b8' : b.trim);
    if (t > 2) for (const s of [-1, 1]) eye(0.8, s * 43, 0.03, 0.52);
    b.anim((q, st) => shine(b, 0.85 + 0.15 * sin(q * 8) * sin(q * 3.1) + (st.flash || 0) * 1.6));
  },
  'cau-dao'(b, t) { // bảng sứ trắng, lưỡi dao đồng, tay gạt đỏ to; sập xuống khi kích hoạt
    tray(b, 1, { outer: 0.88, color: '#3a4354' });
    b.add('gloss', sector(0.6, 1.0, -24 * DEG, 24 * DEG, { y: -0.03, h: 0.05, bevel: 0.016, seg: 1, n: 8 }), '#f3efe4');
    const n = [1, 2, 3, 3][t], s = b.sub(), gap = 0.13;
    for (let i = 0; i < n; i++) {
      const z = (i - (n - 1) / 2) * gap; // hai ngàm đồng
      for (const x of [0.67, 0.93]) for (const e of [-1, 1]) b.add('metal', box(0.07, 0.09, 0.014, 0.004), '#d98a3a', { at: [x, 0.06, z + e * 0.021] });
      b.add('metal', box(0.12, 0.02, 0.07, 0.005), '#8f5a24', { at: [0.93, 0.025, z] });
      s.add('metal', box(0.33, 0.055, 0.018, 0.004), '#ffb45a', { at: [0.165, 0.0, z] });
    }
    const W = 0.13 + (n - 1) * gap; // thanh ngang và tay nắm
    s.add('gloss', box(0.07, 0.07, W + 0.04, 0.015), '#c40f14', { at: [0.335, 0.0, 0] });
    s.add('gloss', horn([[0.34, 0, 0], [0.43, 0.005, 0], [0.5, 0.01, 0]], (q) => 0.034 + 0.02 * q, (q) => 0.034 + 0.02 * q, 5, 10), '#ff2a24'); s.add('gloss', ball(0.066 + t * 0.006, 14, 10), '#ff2a24', { at: [0.52, 0.01, 0] }); s.add('metal', torus(0.044, 0.012, 6, 14).rotateZ(HALF), b.trim, { at: [0.4, 0.003, 0] });
    s.group.position.set(0.67, 0.085, 0);
    for (const z of [-0.29, 0.29]) for (const x of [0.66, 0.94]) b.add('metal', cyl(0.024, 0.02, 0.02, 6), '#c9d2de', { at: [x, 0.028, z] });
    if (t > 0) for (const e of [-1, 1]) for (let i = 0; i < 3; i++) put(b, 'gloss', torus(0.05 - i * 0.004, 0.022, 6, 14), '#ffffff', 0.74, e * 23, 0.03 + i * 0.032); // sứ cách điện
    if (t > 1) for (const e of [-1, 1]) put(b, 'metal', cyl(0.018, 0.012, 0.09, 8), '#d98a3a', 0.74, e * 23, 0.16);
    if (t > 2) { b.add('glow', tube([P(0.74, -23, 0.21), P(0.7, -14, 0.3), P(0.76, -6, 0.25), P(0.68, 3, 0.31), P(0.75, 12, 0.25), P(0.74, 23, 0.21)], 0.013, 30, 5), '#6fd6ff', { k: 2 }); for (const e of [-1, 1]) put(b, 'glow', ball(0.04, 10, 8), '#bff0ff', 0.74, e * 23, 0.215, { k: 1.7 }); b.add('gloss', sector(1.0, 1.05, -22 * DEG, 22 * DEG, { y: -0.03, h: 0.07, bevel: 0.01, seg: 1, n: 8 }), '#ffc21e'); }
    let k = 0; b.anim((q, st) => { const on = (st.flash || 0) > 0.05 ? 0 : 1; k += (on - k) * 0.25; s.group.rotation.z = 0.62 * k; });
  },

  // ═════════════ GIÓ
  'du-luon'(b, t) { // vòm dù sọc căng cong vươn ra ngoài, chùm dây về giỏ; thêm múi, thêm tầng, thêm dù con
    tray(b, 1, { outer: 0.74, color: '#1e4a48' });
    const C = ['#12a892', '#f4fff9', '#ff9a2a', '#f4fff9'];
    const canopy = (r, y, W, D, n, H, a0 = 0, s = 1) => {
      for (let i = 0; i < n; i++) { // mỗi múi là một ống dẹt phồng
        const u = (i + 0.5) / n * 2 - 1, z = u * W, x = r - 0.16 * s * u * u, yy = y + H * (1 - u * u), q = [[x - D, yy - 0.05 * s, z * 0.94], [x - D * 0.3, yy + 0.025 * s, z], [x + D * 0.45, yy + 0.015 * s, z], [x + D, yy - 0.045 * s, z * 0.97]];
        b.add('gloss', horn(q, (v) => W / n * (1.16 - 0.3 * v * v), (v) => max(0.004, 0.034 * s * sin(PI * (0.12 + v * 0.8))), 7, 8), C[(i + (n % 4 === 1 ? 0 : 1)) % 4], { spin: a0 * DEG });
        if (i % 2 === 0 || s < 1) b.add('matte', tube([[x - D * 0.2, yy - 0.02, z], [lerp(x, 0.62, 0.55), lerp(yy, 0.03, 0.55), z * 0.42], [0.62, 0.03, z * 0.08]], 0.005, 5, 4), '#e8fff8', { spin: a0 * DEG });
      }
    };
    canopy(0.98, 0.1, [0.3, 0.38, 0.42, 0.44][t], 0.13, [5, 7, 7, 9][t], 0.12);
    if (t > 0) canopy(0.8, 0.2, [0, 0.27, 0.33, 0.35][t], 0.1, [0, 5, 7, 7][t], 0.09);
    if (t > 1) for (const s of [-1, 1]) b.add('gloss', horn([[0.98, 0.12, 0.36 * s], [0.95, 0.12, 0.46 * s], [0.84, 0.16, 0.54 * s]], fat(0.06), fat(0.014), 7, 6), '#ff9a2a');
    if (t > 2) for (const s of [-1, 1]) canopy(0.98, -0.045, 0.13, 0.08, 3, 0.05, s * 21, 0.7);
    b.add('matte', lathe([[0.001, -0.05], [0.05, -0.05], [0.068, 0.03], [0.055, 0.03], [0.04, -0.03], [0.001, -0.03]], 12), '#a8743a', { at: [0.62, 0.0, 0] }); b.add('metal', torus(0.062, 0.012, 5, 14), b.trim, { at: [0.62, 0.03, 0] }); b.add('gloss', ball(0.034, 10, 8), '#ffd9b0', { at: [0.62, 0.05, 0] });
    b.anim((q) => { b.group.rotation.x = 0.02 * sin(q * 2.2); });
  },
  'chuong-gio'(b, t) { // ống đồng dài ngắn toả ra như phím đàn dưới mái gỗ, lá phong đỏ ở đầu dây
    const H = tray(b, 1, { outer: 0.7, color: '#5a3a1e', mat: 'matte' });
    b.add('matte', sector(0.56, 0.68, -(H - 2) * DEG, (H - 2) * DEG, { y: 0.06, h: 0.05, bevel: 0.014, seg: 1, n: 10 }), '#8a5528');
    if (t > 1) { b.add('gloss', sector(0.54, (q) => 0.72 + 0.03 * abs(sin(q * PI * 6)), -H * DEG, H * DEG, { y: 0.12, h: 0.035, bevel: 0.01, seg: 1, n: 30 }), '#a81e14'); for (const s of [-1, 1]) b.add('gloss', horn([P(0.63, s * 24, 0.14), P(0.7, s * 29, 0.17), P(0.77, s * 30, 0.25)], thin(0.03), thin(0.022), 7, 6), '#ffc53d'); }
    const n = [4, 5, 7, 7][t], s = b.sub(), row = (N, y, L0, L1, r0, c) => { for (let i = 0; i < N; i++) { const a = (i - (N - 1) / 2) * (48 / N), L = lerp(L0, L1, (i * 3 % N) / (N - 1)), g = lathe([[r0 * 0.7, 0], [r0, 0], [r0, L], [r0 * 0.7, L], [r0 * 0.7, L * 0.5]], 10).rotateZ(-HALF - 0.1); s.add('metal', g, c[i % 2], { at: [0.7, y, 0], spin: a * DEG }); s.add('metal', torus(r0 * 1.02, r0 * 0.2, 5, 12).rotateZ(HALF), b.trim, { at: [0.735, y - 0.003, 0], spin: a * DEG }); s.add('matte', cyl(0.005, 0.005, 0.05, 4).rotateZ(HALF), '#e9dcc0', { at: [0.685, y, 0], spin: a * DEG }); } };
    row(n, 0.045, 0.2, 0.34, [0.036, 0.034, 0.028, 0.028][t], ['#d98a3a', '#f0b45a']); if (t > 2) row(6, 0.17, 0.14, 0.24, 0.026, ['#9fe8d0', '#e8fff8']);
    // Lá phong: năm thuỳ.
    const leaf = (r, a, y, k) => { const pts = []; for (let i = 0; i < 10; i++) pts.push(polar((i % 2 ? 0.035 : 0.085) * k, (i * 36) * DEG)); s.add('gloss', plate(pts, { y: 0, h: 0.014, bevel: 0.004, seg: 1 }), '#ff4a24', { at: [r, y, 0], rot: [0.25, 0, 0], spin: a * DEG }); };
    leaf(1.07, 0, 0.02, 0.95 + t * 0.05); if (t > 0) { leaf(1.0, 24, 0.0, 0.7); leaf(1.0, -24, 0.0, 0.7); }
    b.anim((q, st) => { const k = 0.6 + (st.flash || 0) * 3; s.group.rotation.y = 0.018 * sin(q * 4) * k; s.group.position.y = 0.006 * sin(q * 5.3) * k; });
  },
  'bao-kim'(b, t) { // nhím thép cuộn tròn: thân vòm, mõm nhọn, kim dựng dần theo số kim đã tích
    tray(b, 2, { outer: 0.82, color: '#3a4350' });
    const s = b.sub(), gold = t > 2;
    const hog = (a, k, y, n, L) => {
      const o = { spin: a * DEG }, c = [0.79, y, 0];
      b.add('metal', ball(0.21 * k, 16, 10).scale(0.95, 0.72, 1.4), '#5a6472', { at: c, ...o });
      const z = 0.27 * k; b.add('metal', horn([[0.79, y, z * 0.75], [0.82, y, z * 1.25], [0.86, y - 0.015, z * 1.72]], thin(0.115 * k, 0.75), thin(0.1 * k, 0.75), 8, 9), '#cdb49a', o); b.add('gloss', ball(0.026 * k, 8, 6), '#15181e', { at: [0.862, y - 0.013, z * 1.7], ...o });
      for (const e of [-1, 1]) { b.add('glow', ball(0.02 * k, 8, 6), '#3fe0b0', { at: [0.815 + e * 0.055 * k, y + 0.05 * k, z * 1.25], k: 2, ...o }); b.add('metal', ball(0.04 * k, 8, 6).scale(1, 0.8, 0.5), '#8d7560', { at: [0.8 + e * 0.085 * k, y + 0.075 * k, z * 0.92], ...o }); }
      const R = seeded(5); for (let i = 0; i < n; i++) { // kim theo xoắn ốc trên nửa cầu trên, chĩa ra ngoài và ra sau
        const u = (i + 0.5) / n, el = Math.asin(1 - u * 0.97), w = i * 2.39996, d = [cos(el) * cos(w), sin(el), cos(el) * sin(w)]; if (d[2] > 0.72) continue;
        const p0 = [0.79 + d[0] * 0.19 * k, y + d[1] * 0.14 * k, d[2] * 0.27 * k], l = L * (0.85 + 0.3 * R()), dv = new THREE.Vector3(d[0], d[1] * 0.6, d[2] - 0.25).normalize(), g = new THREE.ConeGeometry(0.018 * k, l, 4, 1, true).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv));
        s.add('metal', g, i % 3 ? '#e8eef6' : gold ? '#ffc53d' : '#3f9f8c', { at: p0, ...o });
      }
    };
    hog(0, [0.92, 1, 1.1, 1.14][t], 0.02, [22, 40, 58, 66][t], [0.12, 0.17, 0.2, 0.23][t]);
    if (t > 1) hog(t > 2 ? -43 : -41, 0.52, -0.01, 18, 0.1); if (t > 2) hog(47, 0.46, -0.01, 16, 0.1);
    if (t < 2) for (const a of [-46, 46]) for (let i = 0; i < 3; i++) b.add('metal', horn([P(0.62 + i * 0.08, a, -0.03), P(0.64 + i * 0.09, a, 0.05), P(0.7 + i * 0.1, a, 0.1)], thin(0.022), thin(0.022), 4, 5), '#c9d4e0');
    b.anim((q, st) => { const k = min(1, num(st.mem) / 12); s.group.scale.setScalar(0.985 + 0.05 * k + (st.flash || 0) * 0.05); });
  },

  // ═════════════ ĐẤT
  'chay-gia'(b, t) { // cối đá tròn đầy gạo, chày gỗ trên cần đạp dài nằm dọc cung
    tray(b, 2, { outer: 0.84, color: '#6b4a2a', mat: 'matte' });
    const k = [0.88, 1, 1.08, 1.14][t], stone = ['#8a6a44', '#8d8d86', '#8d8d86', '#5f6a78'][t], cx = 0.83, ca = 20;
    put(b, 'matte', lathe([[0.001, -0.12], [0.15, -0.12], [0.17, -0.06], [0.21, 0.08], [0.225, 0.13], [0.2, 0.15], [0.165, 0.1], [0.001, 0.05]].map(([x, y]) => [x * k, y]), 22), stone, cx, ca, 0);
    put(b, 'metal', torus(0.205 * k, 0.018, 6, 26), b.trim, cx, ca, 0.05);
    put(b, 'gloss', lathe([[0.18 * k, 0.09], [0.12 * k, 0.13], [0.001, 0.15]], 18), '#fff8e6', cx, ca, 0);
    const R = seeded(3); for (let i = 0; i < 14 + t * 5; i++) { const w = R() * TAU, q = (0.12 + R() * 0.17) * k; put(b, 'gloss', ball(0.016, 5, 4).scale(1.7, 0.8, 0.9), '#ffffff', cx + q * cos(w) * 0.9, ca + q * sin(w) / cx / DEG, q > 0.2 * k ? -0.01 : 0.15); }
    // Cần đạp: xà gỗ, trụ đỡ, đầu chày. Bậc 2 thêm chày đôi, bậc 3 ba chày bịt vàng.
    const s = b.sub(), N = [1, 1, 2, 3][t]; for (let i = 0; i < N; i++) {
      const o = N === 1 ? 0 : (i - (N - 1) / 2) * 0.13, w = 0.032 + 0.004 * t;
      s.add('matte', horn([[o, 0.0, -0.62], [o, 0.03, -0.25], [o * 0.8, 0.02, 0.1]], same(w), same(w * 0.85), 6, 8), i % 2 ? '#a8692f' : '#8a5226'); s.add('matte', cyl(w * 1.1, w * 1.35, 0.17, 10), '#c98a48', { at: [o * 0.8, -0.05, 0.1] }); s.add('metal', cyl(w * 1.4, w * 1.4, 0.045, 10), t > 1 ? b.trim : '#5d6672', { at: [o * 0.8, -0.12, 0.1] });
      s.add('matte', box(0.09, 0.02, 0.12, 0.006), '#c98a48', { at: [o, 0.03, -0.62] });
    }
    const pv = P(cx, ca, 0.2), th = -(ca - 9) * DEG; s.group.position.set(pv[0] - 0.02, pv[1], pv[2] - 0.1); s.group.rotation.y = th;
    for (const e of [-1, 1]) put(b, 'matte', cyl(0.03, 0.026, 0.27, 8), '#6b4020', 0.8 + e * (0.1 + 0.05 * (N - 1)), -12, 0.03);
    put(b, 'metal', cyl(0.017, 0.017, 0.24 + 0.1 * (N - 1), 8).rotateZ(HALF), b.trim, 0.8, -12, 0.17);
    if (t > 0) for (const a of [-45, -34]) { put(b, 'matte', lathe([[0.001, -0.1], [0.07, -0.1], [0.085, -0.03], [0.05, 0.04], [0.03, 0.06], [0.045, 0.075], [0.001, 0.08]], 12), '#d9b877', 0.86, a, 0.02); put(b, 'matte', torus(0.038, 0.01, 5, 12), '#a8202a', 0.86, a, 0.065); } // bao gạo
    b.anim((q, st) => { const f = st.flash || 0; s.group.rotation.x = f > 0.02 ? 0.12 * f : -0.09 - 0.05 * abs(sin(q * 2.4)); });
  },
  'sung-trau'(b, t) { // đầu trâu gỗ đen nhìn ra ngoài, cặp sừng cong khổng lồ; sừng dài, bịt đồng rồi mọc cặp thứ hai
    tray(b, 1, { outer: 0.8, color: '#5a4426' });
    b.add('matte', horn([[0.6, 0.05, 0], [0.76, 0.07, 0], [0.92, 0.03, 0], [1.02, -0.02, 0]], (q) => 0.155 - 0.075 * q, (q) => 0.105 - 0.035 * q, 10, 12), '#2b231f');
    b.add('matte', ball(0.075, 12, 8).scale(0.8, 0.8, 1.25), '#4a3d36', { at: [1.02, -0.025, 0] }); for (const s of [-1, 1]) { b.add('matte', ball(0.018, 6, 5), '#0c0908', { at: [1.075, -0.01, 0.038 * s] }); b.add('glow', ball(0.024, 8, 6), '#ff5a14', { at: [0.87, 0.085, 0.098 * s], k: 1.8 }); b.add('matte', horn([[0.7, 0.07, 0.12 * s], [0.74, 0.04, 0.22 * s], [0.8, -0.0, 0.29 * s]], fat(0.05), fat(0.02), 6, 6), '#3a2f29'); }
    b.add('metal', torus(0.045, 0.012, 6, 16).rotateZ(HALF), '#e0202a', { at: [1.085, -0.06, 0] });
    const horns = (L, w, y, c, tip) => { for (const s of [-1, 1]) { const q = [[0.68, y, 0.08 * s], [0.68, y + 0.05, 0.24 * s], [0.82, y + 0.08, (0.32 + L * 0.08) * s], [0.82 + L * 0.3, y + 0.07, (0.24 + L * 0.03) * s]], f = (u) => w * (1 - u) ** 0.55 + 0.003; b.add('gloss', horn(q, f, f, 16, 9), c, { to: '#d9c49a', axis: 'x' });
      const cv = new THREE.CatmullRomCurve3(q.map((p) => new THREE.Vector3(...p))); for (const u of tip) { const p = cv.getPoint(u), d = cv.getTangent(u), g = torus(f(u) * 1.02, 0.013, 5, 14); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); b.add('metal', g, b.trim, { at: p.toArray() }); }
      if (t > 1) { const g = horn([0.72, 0.85, 1].map((u) => cv.getPoint(u).toArray()), (u) => f(0.72 + u * 0.28) * 1.14 + 0.002, (u) => f(0.72 + u * 0.28) * 1.14 + 0.002, 6, 8); b.add('metal', g, '#ffb63a'); } } };
    horns([0.62, 0.85, 1.0, 1.05][t], [0.062, 0.072, 0.08, 0.082][t], 0.1, '#1d1a1c', [[0.12], [0.12, 0.35], [0.12, 0.35, 0.55], [0.12, 0.35, 0.55]][t]);
    if (t > 2) horns(0.45, 0.05, 0.17, '#5a1712', [0.2]);
    if (t > 0) b.add('metal', plate([[0.7, 0], [0.78, -0.055], [0.9, -0.03], [0.96, 0], [0.9, 0.03], [0.78, 0.055]], { y: 0, h: 0.02, bevel: 0.006, seg: 1 }), b.trim, { at: [0, 0.128, 0], rot: [0, 0, -0.18] });
    if (t > 1) b.add('glow', gem(0.036), '#ff7a1a', { at: [0.8, 0.165, 0], k: 1.9, scale: [1.3, 0.8, 0.8] });
    b.anim((q, st) => shine(b, 0.8 + 0.2 * sin(q * 3) + (st.flash || 0) * 1.8));
  },
  'ta-xich'(b, t) { // quả cầu sắt gai to tướng, xích mắt lớn quấn cung, cùm hở miệng
    tray(b, 1, { outer: 0.8, color: '#3b3f47' });
    const orb = (r, a, y, R, n, sp) => {
      put(b, 'metal', ball(R, 18, 13), '#4a505b', r, a, y); put(b, 'metal', torus(R * 1.0, 0.014, 5, 26), b.trim, r, a, y);
      for (let i = 0; i < n; i++) { const u = 1 - (i + 0.5) / n * 1.45, w = i * 2.39996, c = Math.sqrt(max(0, 1 - u * u)), d = new THREE.Vector3(c * cos(w), u, c * sin(w)), g = new THREE.ConeGeometry(R * 0.21, sp, 6).translate(0, R * 0.96 + sp * 0.4, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); put(b, 'metal', g, t > 2 ? '#ffc53d' : '#b9c2cf', r, a, y); }
    };
    [() => orb(0.86, 5, 0.05, 0.165, 8, 0.05), () => orb(0.87, 5, 0.06, 0.18, 14, 0.085), () => orb(0.87, 6, 0.06, 0.195, 18, 0.105), () => { orb(0.89, 13, 0.06, 0.185, 18, 0.1); orb(0.8, -17, 0.05, 0.14, 14, 0.08); }][t]();
    const L = 0.036 + 0.006 * t; chain(b, [P(0.62, 27, 0.02), P(0.63, 10, 0.05), P(0.62, -8, 0.05), P(0.66, -22, 0.02), P(0.84, -25, 0.0)], 8, L, L * 0.36, '#aeb7c4'); if (t > 1) chain(b, [P(0.7, 27, -0.01), P(0.98, 27, 0.0), P(1.06, 14, 0.0), P(1.08, 0, 0.0), P(1.02, -14, 0.0)], 10, L * 0.85, L * 0.3, '#8d97a6');
    if (t < 3) { put(b, 'metal', torus(0.09, 0.024, 7, 20, TAU * 0.78), '#7e8896', 0.92, -21, -0.01); put(b, 'metal', box(0.05, 0.05, 0.05, 0.01), b.trim, 0.82, -21, -0.01); }
  },

  // ═════════════ ÁM
  'moi-cau-hon'(b, t) { // lưỡi câu bạc cong vươn ra ngoài, hồn tím treo ở mũi; một lưỡi, hai, ba chĩa rồi thành chùm
    tray(b, 1, { outer: 0.72, color: '#32244a' });
    const hook = (a, k, y, c) => {
      const o = { spin: a * DEG }, q = [[0.56, y, 0], [0.76, y + 0.05, -0.03 * k], [0.95, y + 0.05, -0.02 * k], [1.08, y + 0.02, 0.09 * k], [1.0, y, 0.21 * k], [0.87, y + 0.01, 0.2 * k], [0.83, y + 0.02, 0.12 * k]];
      b.add('metal', horn(q, (u) => 0.036 * k * (1 - u) ** 0.35 + 0.003, (u) => 0.036 * k * (1 - u) ** 0.35 + 0.003, 26, 8), c, o); b.add('metal', horn([[0.875, y + 0.01, 0.2 * k], [0.9, y + 0.01, 0.15 * k], [0.93, y + 0.01, 0.12 * k]], thin(0.022 * k), thin(0.018 * k), 4, 6), c, o);
      for (let i = 0; i < 4 + (t > 0 ? 2 : 0); i++) for (const e of [-1, 1]) { const x = 0.66 + i * 0.055, h = (0.075 - abs(i - 2) * 0.012) * k; b.add('gloss', horn([[x, y + 0.04, -0.02], [x + 0.015, y + 0.05, -0.02 + e * h * 0.6], [x + 0.05, y + 0.02, -0.02 + e * h]], thin(0.011, 0.5), thin(0.009, 0.5), 4, 5), '#efe6f7', o); } // xương cá
      // Hồn: giọt tím có đuôi.
      b.add('glow', horn([[0.84, y + 0.0, 0.13 * k], [0.83, y + 0.06, 0.09 * k], [0.8, y + 0.13, 0.12 * k], [0.83, y + 0.21, 0.08 * k]], (u) => max(0.002, 0.066 * k * (1 - u) ** 0.9), (u) => max(0.002, 0.066 * k * (1 - u) ** 0.9), 9, 8), '#7a1ef0', { k: 1.4, to: '#ff9dff', axis: 'y', ...o }); for (const e of [-1, 1]) b.add('matte', ball(0.013 * k, 6, 5), '#12041f', { at: [0.895, y + 0.02, 0.13 * k + e * 0.024], ...o });
    };
    [() => hook(-4, 1.15, 0.03, '#dfe6f0'), () => { hook(-18, 0.95, 0.03, '#dfe6f0'); hook(10, 0.95, 0.03, '#dfe6f0'); }, () => { hook(-22, 0.85, 0.0, '#dfe6f0'); hook(14, 0.85, 0.0, '#dfe6f0'); hook(-4, 1.1, 0.09, '#c9b2ff'); }, () => { hook(-25, 0.85, 0, '#dfe6f0'); hook(15, 0.85, 0, '#dfe6f0'); hook(-6, 1.3, 0.1, '#ffc53d'); }][t]();
    if (t > 1) for (const a of t > 2 ? [-24, 24] : [24]) { put(b, 'glow', lathe([[0.001, -0.06], [0.03, -0.055], [0.058, 0], [0.03, 0.055], [0.001, 0.06]], 10), '#ff4fb0', 0.66, a, 0.12, { k: 1.1 }); for (const y of [0.065, 0.175]) put(b, 'metal', cyl(0.032, 0.032, 0.016, 10), b.trim, 0.66, a, y); } // phao đèn lồng
    if (t > 2) b.add('metal', tube(Array.from({ length: 13 }, (_, i) => P(0.6 + (i % 2) * 0.04, -26 + i * 4.3, 0.06 + (i % 2) * 0.05)), 0.014, 40, 5), b.trim);
    b.anim((q, st) => shine(b, 0.8 + 0.2 * sin(q * 2.7) + (st.flash || 0) * 1.6));
  },
  'bong-doi'(b, t) { // hai vầng trăng khuyết lồng nhau, một đặc một trong mờ; bậc cao thêm trăng con và nhật thực
    tray(b, 2, { outer: 0.78, color: '#231a38' });
    const moon = (R, e) => { const o = []; for (let i = 0; i <= 22; i++) o.push(polar(R, (55 + i * 250 / 22) * DEG)); const p = polar(R, 305 * DEG), cx = p[0] + e, r = Math.hypot(p[0] - cx, p[1]), A = Math.atan2(-p[1], p[0] - cx); for (let i = 1; i < 16; i++) { const w = -A - (TAU - 2 * A) * i / 16; o.push([cx + r * cos(w), r * sin(w)]); } return o; };
    const pair = (r, a, s, y, up) => { // trắng mở miệng sang phải, đen mở sang trái và nằm cao hơn một nấc, móc vào nhau
      put(b, 'gloss', plate(moon(0.235 * s, 0.09 * s), { y: 0, h: 0.09 * s, bevel: 0.028 * s, seg: s < 1 ? 1 : 2 }), '#fbf7ff', r, a - 9 * s, y, { rot: [0, HALF * 3, 0] });
      put(b, 'gloss', plate(moon(0.235 * s, 0.09 * s), { y: 0, h: 0.09 * s, bevel: 0.028 * s, seg: s < 1 ? 1 : 2 }), '#1c0d3a', r + 0.02, a + 9 * s, y + 0.075 * s, { rot: [0, HALF, 0] });
      put(b, 'glow', tube(arcPts(0.2 * s, 0.201 * s, 75 * DEG, 285 * DEG, 10).slice(0, 11).map(([x, z]) => [x, 0.168 * s, z]), 0.01 * s, 18, 4), '#b04bff', r + 0.02, a + 9 * s, y, { rot: [0, HALF, 0], k: 1.9 });
      if (up) put(b, 'glass', plate(moon(0.3 * s, 0.1 * s), { y: 0, h: 0.03, bevel: 0.008, seg: 1 }), '#a86bff', r, a, y + 0.17 * s, { rot: [0, 0, 0] }); // bóng thứ ba lơ lửng
    };
    pair(0.83, 0, [1.05, 1.15, 1.22, 1.25][t], -0.03, t === 1); if (t < 3) put(b, 'glow', gem(0.045 + 0.012 * t), '#e6b0ff', 0.84, 0, 0.09, { k: 1.7 });
    if (t > 0) for (const s of [-1, 1]) put(b, 'metal', plate(Array.from({ length: 8 }, (_, i) => polar(i % 2 ? 0.032 : 0.1, i * 45 * DEG)), { y: 0, h: 0.04, bevel: 0.012, seg: 1 }), b.trim, 0.72, s * 45, 0.0);
    if (t > 1) for (const s of [-1, 1]) pair(0.86, s * 43, 0.5, 0.0, 0);
    if (t > 2) { put(b, 'gloss', ball(0.15, 16, 10).scale(1, 0.5, 1), '#0b0614', 0.83, 0, 0.16); put(b, 'glow', torus(0.165, 0.018, 6, 30), '#ffd0ff', 0.83, 0, 0.16, { k: 2 }); for (let i = 0; i < 10; i++) put(b, 'glow', new THREE.ConeGeometry(0.024, 0.12, 4).rotateZ(-HALF).translate(0.23, 0, 0).rotateY(i * TAU / 10), '#c77dff', 0.83, 0, 0.16, { k: 1.8 }); }
    b.anim((q, st) => shine(b, 0.85 + 0.15 * sin(q * 2) + (st.flash || 0) * 1.6));
  },
  'nhen-giang'(b, t) { // nhện đen bụng to ôm cung, tám chân gập vươn ra ngoài, tơ tím phát sáng phía sau
    const H = tray(b, 1, { outer: 0.7, color: '#241a30' });
    const spider = (r, a, y, s, legs) => {
      const o = { spin: a * DEG }; b.add('gloss', (s < 0.5 ? ball(0.13 * s, 8, 6) : ball(0.13 * s, 16, 11)).scale(1.15, 0.85, 1), '#1a1422', { at: [r - 0.09 * s, y + 0.05 * s, 0], ...o }); b.add('gloss', ball(0.075 * s, 12, 9), '#2a2036', { at: [r + 0.09 * s, y + 0.03 * s, 0], ...o });
      for (const e of [-1, 1]) for (let i = 0; i < 2; i++) b.add('glow', ball((0.017 - i * 0.005) * s, 7, 5), '#ff3fd0', { at: [r + (0.145 - i * 0.02) * s, y + (0.055 + i * 0.022) * s, e * (0.024 + i * 0.022) * s], k: 2, ...o });
      for (const e of [-1, 1]) b.add('gloss', horn([[r + 0.14 * s, y, e * 0.03 * s], [r + 0.19 * s, y - 0.02 * s, e * 0.04 * s], [r + 0.2 * s, y - 0.06 * s, e * 0.02 * s]], thin(0.017 * s), thin(0.017 * s), 5, 5), '#d9a0ff', o);
      b.add('glow', plate([[-0.05, -0.035], [0, -0.006], [0.05, -0.035], [0.05, 0.035], [0, 0.006], [-0.05, 0.035]], { y: 0, h: 0.02, bevel: 0 }), t > 1 ? '#ff3a6a' : '#b04bff', { at: [r - 0.09 * s, y + 0.15 * s, 0], scale: s, k: 1.6, ...o });
      for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const f = (i - 1.35) * 0.16, x1 = r + (0.04 + f * 0.75) * s, x2 = r + (0.05 + f * 1.0) * s, L = legs * s; b.add('gloss', horn([[r + (0.07 + f * 0.25) * s, y + 0.03 * s, e * 0.05 * s], [x1, y + 0.17 * s, e * L * 0.5], [x2, y + 0.06 * s, e * L * 0.86], [x2 + 0.02 * s, y - 0.07 * s, e * L]], (u) => (0.021 - 0.013 * u) * s, (u) => (0.021 - 0.013 * u) * s, s < 0.5 ? 3 : 9, s < 0.5 ? 3 : 5), t > 2 ? '#4a2a6e' : '#241b30', o); if (s > 0.5) b.add('metal', ball(0.022 * s, 6, 5), b.trim, { at: [x1, y + 0.165 * s, e * L * 0.5], ...o }); }
    };
    spider(0.84, 0, 0.02, [0.88, 1.05, 1.14, 1.16][t], [0.36, 0.38, 0.38, 0.38][t]);
    const strands = [3, 4, 5, 5][t], rings = [2, 3, 3, 4][t]; for (let i = 0; i < strands; i++) { const a = lerp(-H + 2, H - 2, i / (strands - 1)); b.add('glow', cyl(0.005, 0.005, 0.5, 4).rotateZ(HALF), '#a95cff', { at: [0.79, -0.012, 0], spin: a * DEG, k: 1.3 }); }
    for (let j = 0; j < rings; j++) for (let i = 0; i < strands - 1; i++) { const a0 = lerp(-H + 2, H - 2, i / (strands - 1)), a1 = lerp(-H + 2, H - 2, (i + 1) / (strands - 1)), r = 0.66 + j * 0.37 / rings; b.add('glow', tube([P(r, a0, -0.012), P(r - 0.035, (a0 + a1) / 2, -0.012), P(r, a1, -0.012)], 0.005, 6, 4), '#c58aff', { k: 1.3 }); }
    if (t > 1) for (const e of [-1, 1]) spider(0.72, e * 22, -0.01, 0.36, 0.3);
    if (t > 2) { for (let i = 0; i < 5; i++) put(b, 'metal', new THREE.ConeGeometry(0.022, 0.09, 5).rotateZ(0.5 - i * 0.1), b.trim, 0.68 + i * 0.035, 0, 0.2 + sin(i / 4 * PI) * 0.03); }
    b.anim((q, st) => shine(b, 0.8 + 0.15 * sin(q * 3.3) + (st.flash || 0) * 1.5));
  },

  // ═════════════ THÉP
  'so-no'(b, t) { // sổ da đỏ gáy vàng; dày lên, rồi mở ra, kèm bàn tính, xấp tiền
    tray(b, 1, { outer: 0.86, color: '#4a3424', mat: 'matte' });
    const book = (r, a, y, x, h, z, c, rot = 0) => { const o = { rot: [0, rot, 0], spin: a * DEG }; b.add('gloss', box(x, 0.022, z, 0.007), c, { at: [r, y, 0], ...o }); b.add('gloss', box(x, 0.022, z, 0.007), c, { at: [r, y + h, 0], ...o }); b.add('matte', box(x * 0.92, h - 0.02, z * 0.92), '#f4e3b8', { at: [r, y + h / 2, 0], ...o }); b.add('gloss', box(0.026, h + 0.022, z, 0.008), c, { at: [r - x / 2 * cos(rot), y + h / 2, x / 2 * sin(rot)], ...o }); };
    if (t < 2) {
      book(0.79, 0, -0.02, 0.34, 0.09 + t * 0.03, 0.44, '#a3141c'); if (t) book(0.8, 0, 0.125, 0.3, 0.07, 0.36, '#1f4f8a', 0.25);
      const y = t ? 0.21 : 0.085; for (const e of [-1, 1]) for (const x of [-1, 1]) b.add('metal', box(0.05, 0.016, 0.05, 0.005), '#ffc53d', { at: [0.79 + x * (0.13 - 0.02 * t), y, e * (0.18 - 0.05 * t)], rot: [0, t * 0.25, 0] }); b.add('metal', cyl(0.06, 0.055, 0.02, 4), b.trim, { at: [0.8, y + 0.005, 0] }); b.add('metal', box(0.05, 0.08 + t * 0.03, 0.07, 0.01), b.trim, { at: [0.965, 0.03, 0] });
    } else { // sổ mở: hai trang cong, chữ sáng
      for (const e of [-1, 1]) { for (let i = 0; i < 3; i++) b.add('matte', horn([[0.8, 0.05 + i * 0.018, 0.0], [0.8, 0.125 + i * 0.022, 0.12 * e], [0.8, 0.06 + i * 0.03, 0.31 * e]], same(0.18), same(0.012), 8, 6), i > 1 ? '#fff6dc' : '#e2cf9c'); b.add('gloss', box(0.42, 0.03, 0.34, 0.01), '#a3141c', { at: [0.8, 0.02, 0.17 * e], rot: [-0.12 * e, 0, 0] }); for (let i = 0; i < 4; i++) b.add('glow', box(0.014, 0.008, 0.15 - (i % 2) * 0.05), '#ff5a2a', { at: [0.7 + i * 0.065, 0.152, 0.175 * e], rot: [0.26 * e, 0, 0], k: 1.3 }); }
      b.add('metal', box(0.44, 0.02, 0.03, 0.006), '#ffc53d', { at: [0.8, 0.075, 0] });
    }
    // Bút lông.
    const q = t > 1 ? 0.2 : 0.14; b.add('gloss', horn([[0.66, q, 0.3], [0.72, q + 0.07, 0.2], [0.76, q + 0.15, 0.1]], fat(0.035), fat(0.008), 7, 6), '#ffffff'); b.add('metal', horn([[0.66, q, 0.3], [0.645, q - 0.03, 0.33], [0.63, q - 0.07, 0.355]], thin(0.01), thin(0.01), 3, 5), '#2a2f3a');
    // Bàn tính nằm ở mép ngoài.
    if (t > 0) { const F = '#7a4a22'; for (const x of [1.0, 1.1]) b.add('matte', box(0.02, 0.05, 0.42, 0.006), F, { at: [x, -0.02, 0] }); for (const z of [-0.21, 0.21]) b.add('matte', box(0.12, 0.05, 0.02, 0.006), F, { at: [1.05, -0.02, z] }); for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) b.add('gloss', ball(0.024, 7, 5).scale(0.9, 1, 1), i % 2 ? '#e0202a' : '#1c1c22', { at: [1.03 + j * 0.04, -0.01, -0.165 + i * 0.066] }); }
    if (t > 2) for (const e of [-1, 1]) for (let i = 0; i < 5; i++) put(b, 'metal', cyl(0.062, 0.062, 0.028, 14), i % 2 ? '#ffc53d' : '#e0932a', 0.66 + (i % 2) * 0.008, e * 24, -0.02 + i * 0.04);
    if (t > 2) { b.add('gloss', box(0.07, 0.08, 0.07, 0.012), '#d8141c', { at: [0.92, 0.19, -0.1] }); b.add('metal', ball(0.035, 10, 8), b.trim, { at: [0.92, 0.25, -0.1] }); }
    b.anim((u, st) => shine(b, 0.8 + 0.15 * sin(u * 3) + (st.flash || 0) * 1.5));
  },
  'banh-mi'(b, t) { // ổ bánh mì nằm dọc cung, xẻ miệng lòi nhân; nhân đầy dần, rồi thành ổ khổng lồ cắm cờ
    tray(b, 1, { outer: 0.8, color: '#3f6b3a', mat: 'gloss' });
    const L = [0.72, 0.8, 0.86, 0.98][t] / 2, W = [0.13, 0.145, 0.155, 0.18][t], N = 14, arc = (r, y, l) => [-1, -0.5, 0, 0.5, 1].map((u) => [r - 0.1 * u * u, y, u * l]);
    const loaf = (u) => W * max(0.05, 1 - abs(u * 2 - 1) ** 3.2) ** 0.55;
    b.add('gloss', horn(arc(0.84, -0.02, L), loaf, (u) => loaf(u) * 0.48, 22, 10), '#c9822e', { to: '#e9ad58', axis: 'y' }); // nửa dưới
    const top = horn(arc(0.79, 0.12 + 0.012 * t, L), loaf, (u) => loaf(u) * 0.62, 22, 12); b.add('gloss', top, '#e09a3e', { to: '#a85a18', axis: 'y' });
    for (let i = 0; i < 4 + t; i++) { const u = (i - (3 + t) / 2) / (4 + t) * 1.7; b.add('matte', horn([[0.72 - 0.1 * u * u, 0.185 + 0.03 * t - 0.03 * u * u, u * L - 0.03], [0.79 - 0.1 * u * u, 0.205 + 0.034 * t - 0.03 * u * u, u * L], [0.87 - 0.1 * u * u, 0.17 + 0.03 * t - 0.03 * u * u, u * L + 0.035]], fat(0.024), fat(0.014), 6, 6), '#ffe2a8'); } // vết nứt vỏ
    const R = seeded(8), M = [5, 7, 9, 11][t], X = 0.955 + 0.012 * t;
    for (let i = 0; i < M; i++) { const u = (i - (M - 1) / 2) / M * 1.8, x = X - 0.1 * u * u; b.add('gloss', plate(circ(0.075, 12), { y: 0, h: 0.02, bevel: 0.005, seg: 1 }), i % 2 ? '#ff8f98' : '#d9484f', { at: [x, 0.045, u * L], rot: [0.1 * (i % 3 - 1), 0, -0.12] }); }
    for (let i = 0; i < M; i++) { const u = (i + 0.5 - M / 2) / M * 1.8, x = X + 0.02 - 0.1 * u * u; b.add('gloss', cyl(0.05, 0.05, 0.018, 12), '#8fdc4a', { at: [x, 0.072, u * L], rot: [0, 0, -0.35] }); b.add('gloss', cyl(0.038, 0.038, 0.02, 10), '#e6ffc0', { at: [x + 0.001, 0.073, u * L], rot: [0, 0, -0.35] }); }
    for (let i = 0; i < 3 + t * 2; i++) { const u = (R() - 0.5) * 1.6, x = X - 0.1 * u * u; b.add('gloss', horn([[x - 0.02, 0.06, u * L], [x + 0.06, 0.08 + R() * 0.03, u * L + 0.04], [x + 0.1, 0.03 + R() * 0.05, u * L + 0.09]], thin(0.018), thin(0.016), 6, 5), i % 2 ? '#e8161c' : '#2fae3a'); } // ớt, ngò
    if (t > 1) for (const u of [-0.45, 0.1, 0.62]) { const x = X - 0.1 * u * u; b.add('gloss', ball(0.075, 12, 7).scale(1.1, 0.3, 1.2), '#ffffff', { at: [x, 0.09, u * L] }); b.add('gloss', ball(0.036, 10, 7).scale(1, 0.75, 1), '#ffb01e', { at: [x + 0.03, 0.11, u * L] }); } // trứng ốp la
    if (t > 2) for (const e of [-1, 1]) { b.add('matte', cyl(0.008, 0.008, 0.2, 5), '#e9d3a0', { at: [0.76, 0.3, e * 0.24] }); b.add('gloss', plate([[0, 0], [0.12, 0.035], [0, 0.075]], { y: 0, h: 0.01, bevel: 0 }).rotateX(HALF), '#e0202a', { at: [0.765, 0.32, e * 0.24] }); }
    if (t > 0) b.add('gloss', sector(0.56, 0.63, -26 * DEG, 26 * DEG, { y: -0.03, h: 0.12 + 0.02 * t, bevel: 0.012, seg: 1, n: 8 }), '#f6efe0'); // giấy gói
  },
  'noi-pho'(b, t) { // nồi inox lớn bốc hơi, tô phở men lam bên cạnh; thêm tô, thêm đũa, thêm tầng hấp
    tray(b, 2, { outer: 0.84, color: '#5b6470' });
    const pot = (r, a, k) => {
      put(b, 'metal', lathe([[0.001, -0.06], [0.16, -0.06], [0.185, -0.03], [0.185, 0.13], [0.2, 0.14], [0.2, 0.155], [0.17, 0.155], [0.165, 0.09], [0.001, 0.085]].map(([x, y]) => [x * k, y]), 26), '#d5dee8', r, a, 0); put(b, 'gloss', cyl(0.166 * k, 0.166 * k, 0.012, 22), '#c97a22', r, a, 0.1);
      const R = seeded(2); for (let i = 0; i < 9; i++) { const w = R() * TAU, q = R() * 0.13 * k; put(b, 'gloss', cyl(0.018, 0.018, 0.012, 8), i % 3 ? '#ffd87a' : '#4fae3a', r + q * cos(w), a + q * sin(w) / r / DEG, 0.108); }
      for (const e of [-1, 1]) put(b, 'metal', torus(0.05, 0.014, 6, 14).rotateX(HALF), b.trim, r, a, 0.06, { at: [r, 0.06, e * 0.2 * k] });
    };
    const bowl = (r, a, k) => {
      put(b, 'gloss', lathe([[0.001, -0.05], [0.055, -0.05], [0.06, -0.02], [0.115, 0.04], [0.135, 0.09], [0.122, 0.09], [0.1, 0.045], [0.001, 0.04]].map(([x, y]) => [x * k, y * k]), 20), '#ffffff', r, a, 0); put(b, 'gloss', torus(0.128 * k, 0.011, 5, 22), '#1d4fae', r, a, 0.088 * k); put(b, 'gloss', torus(0.103 * k, 0.012, 5, 20), '#1d4fae', r, a, 0.025 * k);
      put(b, 'gloss', cyl(0.115 * k, 0.108 * k, 0.012, 18), '#d9963e', r, a, 0.066 * k); for (let i = 0; i < 4; i++) put(b, 'gloss', torus((0.03 + i * 0.018) * k, 0.008, 4, 14).scale(1, 1, 0.8), '#fff6e0', r, a, 0.075 * k); for (let i = 0; i < 3; i++) put(b, 'gloss', ball(0.032 * k, 8, 5).scale(1.4, 0.3, 0.8), '#b8443a', r + (0.05 * cos(i * 2.1)) * k, a + 0.05 * sin(i * 2.1) * k / r / DEG, 0.085 * k); put(b, 'gloss', ball(0.026 * k, 7, 5).scale(1.7, 0.3, 0.8), '#3fbf3a', r, a + 2, 0.098 * k);
    };
    const chop = (a) => { for (const e of [-1, 1]) b.add('gloss', horn([P(0.68, a - 9, 0.12), P(0.84, a + e * 1.2, 0.115), P(1.06, a + 8 + e * 2, 0.09)], same(0.009), same(0.009), 4, 5), '#6b1c14'); };
    [() => { pot(0.81, -5, 1.0); }, () => { pot(0.79, -16, 1.06); bowl(0.86, 29, 1.05); }, () => { pot(0.79, 0, 1.12); bowl(0.86, -42, 1.0); bowl(0.86, 42, 1.0); chop(42); }, () => { pot(0.79, 0, 1.2); bowl(0.88, -42, 1.12); bowl(0.88, 42, 1.12); chop(42); chop(-42); }][t]();
    // Muôi inox và ba làn hơi.
    const pa = [-5, -16, 0, 0][t]; b.add('metal', horn([P(0.82, pa + 4, 0.12), P(0.86, pa + 9, 0.2), P(0.96, pa + 17, 0.27)], same(0.012), same(0.012), 7, 6), '#eef3f8');
    const s = b.sub(); for (let i = 0; i < 2 + t; i++) { const w = i * 2.4, c = P(0.79, pa, 0), q = 0.05 + 0.03 * (i % 2), x = c[0] + q * cos(w), z = c[2] + q * sin(w), h = 0.2 + 0.03 * t; s.add('glass', horn([[x, 0.12, z], [x + 0.03, 0.12 + h * 0.4, z + 0.02], [x - 0.02, 0.12 + h * 0.75, z], [x + 0.03, 0.12 + h, z + 0.02]], fat(0.032), fat(0.024), 9, 6), '#ffffff'); }
    if (t > 2) for (let j = 0; j < 2; j++) { put(b, 'metal', lathe([[0.2, 0.155 + j * 0.06], [0.218, 0.16 + j * 0.06], [0.218, 0.2 + j * 0.06], [0.2, 0.21 + j * 0.06], [0.185, 0.2 + j * 0.06], [0.185, 0.16 + j * 0.06]], 24), j ? b.trim : '#b9c4d2', 0.79, 0, 0); }
    if (t < 1) for (const [a, c] of [[33, '#59b83a'], [-38, '#e8161c']]) { for (let i = 0; i < 4; i++) put(b, 'gloss', ball(0.055, 9, 6).scale(1.3, 0.35, 0.7), i % 2 ? '#2f8f34' : c, 0.74 + (i % 2) * 0.13, a + i * 3 - 4, -0.01 + i * 0.012, { rot: [0, i * 1.1, 0] }); }
    b.anim((q) => { s.group.position.y = 0.012 * sin(q * 2.2); s.group.rotation.y = 0.02 * sin(q * 1.3); });
  },
  'ken-xung-tran'(b, t) { // kèn đồng miệng loe lớn chĩa ra phía đón đòn, ống uốn vòng, tua đỏ; thêm miệng kèn thứ hai, thứ ba
    tray(b, 2, { outer: 0.78, color: '#6b2018', mat: 'gloss' });
    const bell = (pts, R, c, r0 = 0.03) => { b.add('metal', horn(pts, (u) => (u < 0.62 ? r0 : r0 + (R - r0) * ((u - 0.62) / 0.38) ** 2.4), (u) => (u < 0.62 ? r0 : r0 + (R - r0) * ((u - 0.62) / 0.38) ** 2.4), 26, 14), c); const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), p = cv.getPoint(1), d = cv.getTangent(1), Q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); b.add('metal', torus(R, 0.016, 6, 26).applyQuaternion(Q), b.trim, { at: p.toArray() }); b.add('matte', lathe([[0.001, -R * 0.62], [R * 0.3, -R * 0.4], [R * 0.93, 0.004], [0.001, 0.004]], 18).applyQuaternion(Q), '#4a2208', { at: p.toArray() }); b.add('glow', cyl(R * 0.42, R * 0.42, 0.006, 16).applyQuaternion(Q), '#ff9a2a', { at: p.clone().addScaledVector(d, 0.006).toArray(), k: 1.1 }); };
    const G = ['#e8a63a', '#f0b24a', '#ffc04a', '#ffcf5a'][t];
    bell([P(0.7, -50, 0.06), P(0.76, -25, 0.07), P(0.82, 0, 0.08), P(0.92, 20, 0.09), P(1.02, 34, 0.09)], [0.15, 0.165, 0.175, 0.18][t], G);
    if (t > 1) bell([P(0.66, -42, 0.13), P(0.72, -30, 0.15), P(0.82, -20, 0.16), P(0.95, -14, 0.14), P(1.04, -10, 0.13)], 0.115 + 0.01 * t, '#e8953a', 0.024);
    if (t > 2) bell([P(0.62, 8, 0.12), P(0.66, 24, 0.17), P(0.7, 36, 0.18), P(0.78, 46, 0.17), P(0.86, 53, 0.15)], 0.11, '#ffe08a', 0.024);
    b.add('metal', tube([P(0.72, -48, 0.06), P(0.62, -42, 0.05), P(0.62, -20, 0.04), P(0.64, 4, 0.05), P(0.74, 8, 0.075)], 0.026, 26, 8), G); b.add('metal', lathe([[0.001, 0], [0.045, 0], [0.05, 0.02], [0.025, 0.05], [0.022, 0.09], [0.001, 0.09]], 12).rotateX(HALF), '#eef3f8', { at: P(0.7, -55, 0.06), rot: [0, 40 * DEG, 0] });
    for (let i = 0; i < 3; i++) { const a = -22 + i * 9; b.add('metal', cyl(0.03, 0.03, 0.12, 10), '#c98a2e', { at: P(0.7, a, 0.09) }); b.add('gloss', cyl(0.028, 0.034, 0.026, 10), '#fff2d0', { at: P(0.7, a, 0.165) }); }
    // Tua đỏ và cờ đuôi nheo.
    for (let i = 0; i < 2 + t; i++) { const a = -40 + i * 11; b.add('gloss', horn([P(0.79, a, 0.05), P(0.9, a + 1, 0.0), P(0.97, a + 3, -0.07)], (u) => 0.012 + 0.03 * u, (u) => 0.01 + 0.012 * u, 6, 6), '#d8141c'); b.add('metal', ball(0.022, 8, 6), '#ffd45c', { at: P(0.8, a, 0.05) }); }
    if (t > 0) b.add('gloss', plate([[0, 0], [0.24, 0.02], [0.17, 0.075], [0.24, 0.13], [0, 0.15]], { y: 0, h: 0.014, bevel: 0.004, seg: 1 }), '#d8141c', { at: P(0.86, -44, -0.02), rot: [0.1, -0.2, 0] });
    b.anim((q, st) => shine(b, 0.6 + 0.12 * sin(q * 3) + (st.flash || 0) * 2.2));
  },
  'phach-tre'(b, t) { // các thanh tre dẹt xoè quạt từ một nút dây đỏ, mặt khảm đồng tiền; hai, ba, bốn, năm thanh
    const H = tray(b, 1, { outer: 0.72, color: '#5a4420', mat: 'matte' }), n = [2, 3, 4, 5][t], s = [b.sub(), b.sub()], sp = [22, 17, 13.5, 11.5][t];
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * sp, S = s[i % 2], o = { at: [0.6, i % 2 ? 0.075 : 0.02, 0], spin: a * DEG, rot: [0, 0, 0.03] }, L = 0.47 + (i % 2) * 0.03, w = 0.062;
      S.add('gloss', plate([[-0.02, -w * 0.8], [L * 0.5, -w], [L - 0.03, -w * 1.12], [L, -w * 0.7], [L, w * 0.7], [L - 0.03, w * 1.12], [L * 0.5, w], [-0.02, w * 0.8]], { y: 0, h: 0.045, bevel: 0.014, seg: 1 }), i % 2 ? '#d9bf5a' : '#b9a03c', o);
      for (const x of [0.14, 0.31]) S.add('matte', box(0.012, 0.012, w * 2.05), '#7a6420', { ...o, at: [0.6 + x, o.at[1] + 0.046, 0] });
      for (let j = 0; j < (t > 1 ? 2 : 1); j++) { const x = 0.6 + 0.4 - j * 0.17; S.add('metal', plate(circ(0.048, 14), { y: 0, h: 0.018, bevel: 0.004, seg: 1, holes: [[[-0.013, -0.013], [0.013, -0.013], [0.013, 0.013], [-0.013, 0.013]]] }), b.trim, { ...o, at: [x, o.at[1] + 0.05, 0] }); }
    }
    b.add('gloss', cyl(0.045, 0.045, 0.2, 12), '#7a1a12', { at: [0.6, 0.03, 0] }); for (const y of [0.0, 0.06, 0.12]) b.add('matte', torus(0.052, 0.015, 6, 16), '#ff3326', { at: [0.6, y, 0] }); // nút dây
    for (const e of [-1, 1]) for (let j = 0; j < 1 + (t > 1); j++) { b.add('matte', horn([P(0.6, e * 4, 0.12), P(0.66, e * (15 + j * 5), 0.12), P(0.8, e * (24 + j * 2), 0.03 - j * 0.02)], same(0.012), same(0.012), 9, 5), '#ff3326'); b.add('gloss', new THREE.ConeGeometry(0.035, 0.1, 8).rotateZ(1.2), '#ff3326', { at: P(0.84, e * (25 + j * 1.5), 0.01 - j * 0.02) }); }
    if (t > 2) { for (const e of [-1, 1]) b.add('metal', horn([P(0.62, e * 6, 0.13), P(0.7, e * 16, 0.2), P(0.82, e * 21, 0.2), P(0.92, e * 17, 0.17)], fat(0.026), fat(0.02), 10, 6), '#ffc53d'); b.add('glow', gem(0.045), '#ff7a4a', { at: [0.6, 0.165, 0], k: 1.8 }); }
    b.anim((q, st) => { const f = st.flash || 0, k = f > 0.02 ? 1 - f : 0.5 + 0.5 * sin(q * 3); s[0].group.rotation.y = 0.035 * k; s[1].group.rotation.y = -0.035 * k; s[1].group.position.y = 0.012 * k; });
  },
  'banh-da'(b, t) { // nửa vành bánh đà gang: nan cong, vành dày, răng lớn; bậc cao thêm tầng răng thứ hai, quả văng, vành sáng
    const H = 88.4, K = H * DEG, iron = ['#565d68', '#4a5a70', '#4a4f5a', '#3c4250'][t], teeth = [11, 14, 16, 18][t];
    b.add('metal', sector(0.52, 0.63, -K, K, { y: -0.11, h: 0.17, bevel: 0.02, seg: 1, n: 26 }), iron); b.add('metal', sector(0.524, 0.57, -K, K, { y: 0.05, h: 0.035, bevel: 0.01, seg: 1, n: 26 }), b.trim);
    const saw = (r, d, n) => (q) => { const f = (q * n) % 1; return r + (f > 0.12 && f < 0.6 ? d : f < 0.12 ? d * f / 0.12 : f < 0.72 ? d * (0.72 - f) / 0.12 : 0); };
    b.add('metal', sector(0.87, saw(0.985, 0.075 + 0.012 * t, teeth), -K, K, { y: -0.11, h: 0.17, bevel: 0, n: teeth * 7 }), iron); b.add('metal', sector(0.875, 0.955, -K, K, { y: 0.055, h: 0.03, bevel: 0.01, seg: 1, n: 30 }), t > 1 ? b.trim : '#8d97a6');
    const n = [5, 6, 7, 8][t]; for (let i = 0; i < n; i++) { const a = lerp(-H + 9, H - 9, i / (n - 1)); b.add('metal', horn([P(0.6, a - 6, -0.03), P(0.7, a - 4, -0.03), P(0.8, a + 1, -0.03), P(0.9, a + 8, -0.03)], (u) => 0.055 - 0.05 * u * (1 - u), same(0.045), 10, 8), '#7c8796'); if (t < 2) bolt(b, 0.915, a, 0.09, 0.022, b.trim); }
    if (t > 0) for (const a of t > 1 ? [-60, 0, 60] : [-44, 44]) { b.add('metal', sector(0.69, 0.86, (a - 8) * DEG, (a + 8) * DEG, { y: 0.0, h: 0.09, bevel: 0.02, seg: 1, n: 4 }), '#c33a22'); put(b, 'metal', cyl(0.045, 0.04, 0.03, 6), '#dfe6ee', 0.775, a, 0.1); }
    if (t > 1) b.add('metal', sector(0.86, saw(0.92, 0.055, 12), -K * 0.96, K * 0.96, { y: 0.08, h: 0.08, bevel: 0, n: 72 }), t > 2 ? '#ffc53d' : '#9aa6b6');
    // Vạch báo tốc độ sáng quanh vành.
    const m = 7 + t * 4; for (let i = 0; i < m; i++) { const a = lerp(-H + 5, H - 5, i / (m - 1)); put(b, 'glow', box(0.045, 0.012, 0.024), i / m < 0.5 ? '#ffb02a' : '#ff5a1a', t > 1 ? 0.89 : 0.915, a, t > 1 ? 0.166 : 0.09, { k: 1.5 }); }
    if (t > 2) for (const a of [-30, 30]) { b.add('metal', horn([P(0.6, a, 0.08), P(0.64, a, 0.19), P(0.74, a, 0.22)], same(0.016), same(0.016), 6, 6), '#dfe6ee'); put(b, 'metal', ball(0.066, 14, 10), '#ffc53d', 0.77, a, 0.21); }
    b.anim((q, st) => shine(b, 0.6 + 0.2 * abs(sin(q * 4)) + (st.flash || 0) * 1.6));
  },
  'doc-co-kiem'(b, t) { // đại kiếm gãy vắt ngang nửa vòng; liền lại, toả khí, rồi ba kiếm ảnh dựng quạt
    const K = 88.4 * DEG; b.add('metal', sector(0.52, 0.575, -K, K, { y: -0.12, h: 0.1, bevel: 0.014, seg: 1, n: 26 }), '#2b2f38'); b.add('metal', sector(0.526, 0.556, -K, K, { y: -0.035, h: 0.03, bevel: 0.008, seg: 1, n: 26 }), b.trim);
    const w = [0.115, 0.13, 0.145, 0.15][t], X = 0.7, end = [0.42, 0.72, 0.86, 0.88][t], blade = (pts, y, h, c, m = 'metal', o = {}) => b.add(m, plate(pts, { y, h, bevel: min(0.03, h * 0.42), seg: 1 }), c, o);
    const br = t < 1 ? [[X + w, end - 0.1], [X + w * 0.4, end], [X + w * 0.1, end - 0.12], [X - w * 0.35, end - 0.02], [X - w, end - 0.16]] : t < 2 ? [[X + w, end - 0.16], [X + w * 0.3, end], [X - w * 0.2, end - 0.09], [X - w, end - 0.12]] : [[X + w, end - 0.2], [X, end + 0.06], [X - w, end - 0.2]];
    blade([[X - w, -0.34], [X + w, -0.34], ...br], -0.04, 0.085, '#cfd8e4'); blade([[X - w * 0.3, -0.34], [X + w * 0.3, -0.34], [X + w * 0.25, end - 0.2], [X - w * 0.25, end - 0.2]], 0.03, 0.035, '#3a4150');
    b.add('metal', plate([[X + w - 0.012, -0.32], [X + w + 0.022, -0.32], [X + w + 0.022, end - 0.18], [X + w - 0.012, end - 0.12]], { y: -0.015, h: 0.035, bevel: 0.006, seg: 1 }), '#ffffff');
    // Chắn kiếm, chuôi quấn vải, chuỗi vải bay.
    b.add('metal', horn([[X - 0.2 - 0.02 * t, 0.0, -0.33], [X, 0.0, -0.38], [X + 0.25 + 0.03 * t, 0.0, -0.31]], (u) => 0.035 + 0.02 * abs(u * 2 - 1), same(0.05), 10, 8), t > 1 ? b.trim : '#6d7685'); b.add('gloss', gem(0.05), t > 1 ? '#ffffff' : '#c3202a', { at: [X, 0.05, -0.38], scale: [1, 0.7, 1] });
    b.add('matte', horn([[X, 0, -0.38], [X - 0.02, 0, -0.62], [X - 0.05, 0, -0.84]], same(0.044), same(0.044), 6, 9), '#20232b'); for (let i = 0; i < 6; i++) b.add('matte', torus(0.046, 0.014, 5, 12).rotateX(HALF - 0.3), '#e9e2d0', { at: [X - 0.005 - i * 0.008, 0, -0.45 - i * 0.065] }); b.add('metal', ball(0.06, 10, 8), b.trim, { at: [X - 0.055, 0, -0.87] });
    for (let i = 0; i < 1 + min(2, t); i++) b.add('matte', horn([[X + 0.02, 0.02, -0.72], [X + 0.18, 0.05 - i * 0.05, -0.7 + i * 0.05], [X + 0.27, 0.0 - i * 0.04, -0.58 + i * 0.07], [X + 0.38, 0.05 - i * 0.05, -0.52 + i * 0.1]], (u) => 0.045 - 0.02 * u, same(0.007), 10, 6), i ? '#8a8f9a' : '#f3efe4');
    if (t > 0) { const z = 0.36; b.add('glow', tube([[X - w, 0.05, z], [X - 0.03, 0.05, z + 0.06], [X + 0.02, 0.05, z - 0.02], [X + w, 0.05, z + 0.05]], 0.008, 10, 4), '#cfe6ff', { k: 1.5 }); }
    if (t > 1) for (let i = 0; i < 4; i++) b.add('glow', plate([[X - 0.02, 0], [X, 0.03], [X + 0.02, 0], [X, -0.03]], { y: 0.066, h: 0.008, bevel: 0 }), '#e8f2ff', { at: [0, 0, -0.18 + i * 0.2], k: 1.6 });
    const gh = [0, 0, 2, 5][t]; for (let i = 0; i < gh; i++) { const a = (i - (gh - 1) / 2) * (gh > 2 ? 19 : 34) + 2, L = 0.28 + (i === (gh - 1) / 2 ? 0.05 : 0); const g = plate([[0.86, -0.06], [0.86 + L * 0.72, -0.055], [0.88 + L, 0], [0.86 + L * 0.72, 0.055], [0.86, 0.06]], { y: 0, h: 0.03, bevel: 0.012, seg: 1 }); b.add('metal', g, i % 2 ? '#2a2e38' : '#f4f8fc', { at: [0, 0.075, 0], rot: [0, 0, 0], spin: a * DEG }); b.add('glow', box(L * 0.7, 0.008, 0.012), '#dfeaff', { at: [0.86 + L * 0.42, 0.11, 0], spin: a * DEG, k: 1.6 }); b.add('metal', box(0.03, 0.045, 0.13, 0.008), b.trim, { at: [0.86, 0.09, 0], spin: a * DEG }); }
    b.anim((q, st) => shine(b, 0.75 + 0.2 * sin(q * 2) + (st.flash || 0) * 2));
  },
  'can-can'(b, t) { // cán cân: trụ là thanh gươm, đòn ngang, hai đĩa treo xích; đòn dài ra, đĩa có quả cân, rồi cánh vàng
    tray(b, 1, { outer: 0.74, color: '#4a3a5a' });
    const G = ['#c98a3c', '#dfe6ee', '#ffc53d', '#ffd45c'][t], Z = [0.27, 0.32, 0.35, 0.37][t], R = [0.1, 0.115, 0.13, 0.135][t], x = 0.86;
    b.add('metal', lathe([[0.001, -0.06], [0.1, -0.06], [0.085, -0.02], [0.03, 0.01], [0.001, 0.01]], 16), '#6d6480', { at: [0.72, 0.0, 0] }); b.add('metal', horn([[0.72, -0.02, 0], [0.76, 0.12, 0], [0.84, 0.23, 0]], same(0.024), same(0.024), 7, 8), G);
    b.add('metal', plate([[-0.022, 0], [0.022, 0], [0.018, 0.17], [0, 0.23], [-0.018, 0.17]], { y: 0, h: 0.022, bevel: 0.007, seg: 1 }), '#f4f8fc', { at: [x - 0.02, 0.245, 0], rot: [0, HALF, 0.12] }); // gươm làm kim
    const s = b.sub(); s.add('metal', horn([[0, 0, -Z], [0, 0.035, -Z * 0.4], [0, 0.04, 0], [0, 0.035, Z * 0.4], [0, 0, Z]], (u) => 0.014 + 0.016 * (1 - abs(u * 2 - 1)), (u) => 0.014 + 0.014 * (1 - abs(u * 2 - 1)), 14, 7), G); s.add('metal', ball(0.036, 10, 8), b.trim, { at: [0, 0.045, 0] });
    s.group.position.set(x, 0.22, 0);
    const pans = [b.sub(), b.sub()]; pans.forEach((p, j) => {
      const e = j ? 1 : -1, d = 0.17; p.add('metal', ball(0.02, 8, 6), b.trim); for (let i = 0; i < 3; i++) { const w = i * 120 * DEG + 0.5; p.add('metal', tube([[0, 0, 0], [R * 0.5 * cos(w), -d * 0.5, R * 0.5 * sin(w)], [R * 0.95 * cos(w), -d, R * 0.95 * sin(w)]], 0.006, 4, 4), '#e9dcb0'); }
      p.add('metal', lathe([[0.001, -d - 0.045], [R * 0.6, -d - 0.035], [R, -d], [R * 0.95, -d + 0.008], [R * 0.55, -d - 0.018], [0.001, -d - 0.025]], 18), G);
      if (t > 0) { if (j) p.add('gloss', gem(0.05 + 0.006 * t), '#ff3b4a', { at: [0, -d + 0.03, 0] }); else { p.add('metal', cyl(0.045, 0.036, 0.055, 12), '#2f343f', { at: [0, -d + 0.008, 0] }); p.add('metal', ball(0.018, 8, 6), '#2f343f', { at: [0, -d + 0.045, 0] }); } }
      p.group.position.set(x, 0.22, e * Z);
    });
    if (t > 1) for (const e of [-1, 1]) for (let i = 0; i < t; i++) b.add('metal', horn([[0.8, 0.13 + i * 0.03, 0.02 * e], [0.72, 0.17 + i * 0.04, (0.12 + i * 0.03) * e], [0.64, 0.12 + i * 0.05, (0.24 + i * 0.02) * e]], fat(0.04), fat(0.012), 7, 6), i % 2 ? '#fff0b8' : b.trim);
    if (t > 2) { b.add('glow', torus(0.09, 0.012, 6, 22).rotateZ(HALF - 0.2), '#fff2b0', { at: [x - 0.03, 0.32, 0], k: 1.8 }); }
    b.anim((q, st) => { const k = 0.09 * sin(q * 1.7) + (st.flash || 0) * 0.15; s.group.rotation.x = k; pans.forEach((p, j) => { const e = j ? 1 : -1; p.group.position.y = 0.22 - e * Z * sin(k); }); });
  },

  // ═════════════ THÂN
  'bep-hong-ngoai'(b, t) { // mặt kính đen, dây mayso đỏ rực xoắn ốc; bậc cao thêm vùng nấu và vành than hồng ngoài mép
    const R = [0.7, 0.72, 0.74, 0.76][t]; b.add('metal', lathe([[0.001, -0.32], [R * 0.9, -0.32], [R, -0.29], [R, -0.2], [R - 0.03, -0.185], [0.001, -0.185]], 48), '#5a616d'); b.add('gloss', lathe([[R - 0.02, -0.188], [R - 0.035, -0.17], [0.001, -0.17]], 44), '#0d0c10'); b.add('metal', torus(R - 0.012, 0.014, 6, 52), b.trim, { at: [0, -0.18, 0] });
    const zone = (x, z, r, turns) => { b.add('glow', tube(spiral(r * 0.16, r, turns, turns * 14, -0.162, x, z), 0.013, turns * 20, 5), '#ff2a0a', { k: 1.6 }); b.add('gloss', torus(r + 0.03, 0.006, 4, 32), '#c9d2de', { at: [x, -0.168, z] }); };
    if (t === 0) zone(0, 0, 0.5, 4); else if (t === 1) for (const s of [-1, 1]) zone(0.35 * s, 0, 0.26, 3); else if (t === 2) for (let i = 0; i < 3; i++) zone(...polar(0.385, i * 120 * DEG), 0.25, 3); else { zone(0, 0, 0.24, 3); for (let i = 0; i < 5; i++) zone(...polar(0.5, i * 72 * DEG), 0.165, 2); }
    if (t > 0) for (let i = 0; i < 6 * t; i++) put(b, 'glow', box(0.04, 0.05, 0.1 - t * 0.008), '#ff5a14', R + 0.004, i * 60 / t, -0.245, { k: 1.4 });
    if (t > 1) for (let i = 0; i < 6; i++) put(b, 'metal', box(0.08, 0.06, 0.1, 0.014), b.trim, R + 0.02, i * 60 + 15, -0.29); // chân kiềng nhô mép
    b.add('gloss', box(0.05, 0.012, 0.16, 0.004), '#30343c', { at: [R - 0.075, -0.165, 0] }); for (let i = 0; i < 3; i++) b.add('glow', cyl(0.012, 0.012, 0.008, 8), '#7fffa8', { at: [R - 0.075, -0.157, -0.05 + i * 0.05], k: 1.6 });
    b.anim((q) => shine(b, 0.75 + 0.25 * sin(q * 1.8)));
  },
  'ban-xoay-gom'(b, t) { // bàn gỗ xoay, khối đất ở giữa cao dần thành bình men lam; bát con xếp quanh mép
    b.add('matte', lathe([[0.001, -0.32], [0.62, -0.32], [0.72, -0.29], [0.74, -0.24], [0.71, -0.21], [0.001, -0.2]], 40), '#8a5a2e'); for (const r of [0.66, 0.52]) b.add('matte', torus(r, 0.008, 4, 44), '#54331a', { at: [0, -0.206 + (0.66 - r) * 0.03, 0] }); b.add('metal', torus(0.735, 0.016, 6, 48), b.trim, { at: [0, -0.255, 0] });
    b.add('gloss', lathe([[0.46, -0.207], [0.45, -0.192], [0.3, -0.19], [0.001, -0.188]], 34), '#c98a5a'); // vệt bùn
    for (let i = 0; i < 3; i++) b.add('gloss', tube(spiral(0.2 + i * 0.02, 0.44, 0.45, 12, -0.186).map(([x, y, z]) => { const w = i * 120 * DEG; return [x * cos(w) - z * sin(w), y, x * sin(w) + z * cos(w)]; }), 0.012, 16, 5), '#a8623a');
    const s = b.sub(), clay = t > 1 ? '#f6f8ff' : '#c9744a'; // đất nung rồi tráng men
    const prof = [[[0.17, -0.19], [0.19, -0.15], [0.15, -0.11], [0.001, -0.09]], [[0.17, -0.19], [0.2, -0.13], [0.19, -0.08], [0.16, -0.075], [0.15, -0.12], [0.001, -0.15]], [[0.14, -0.19], [0.24, -0.12], [0.26, -0.06], [0.2, 0.0], [0.17, 0.01], [0.15, -0.03], [0.001, -0.06]], [[0.15, -0.19], [0.26, -0.12], [0.29, -0.05], [0.24, 0.01], [0.13, 0.04], [0.15, 0.075], [0.11, 0.075], [0.1, 0.02], [0.001, 0.0]]][t];
    s.add('gloss', lathe(prof, 30), clay); if (t > 1) { s.add('gloss', torus(0.262 + 0.02 * (t - 2), 0.012, 5, 34), '#1d4fae', { at: [0, -0.06, 0] }); for (let i = 0; i < 8; i++) s.add('gloss', ball(0.034, 8, 5).scale(0.4, 1, 0.7), '#2a62d0', { at: [0.243 + 0.02 * (t - 2), -0.1, 0], spin: i * 45 * DEG }); }
    const n = [0, 3, 6, 9][t]; for (let i = 0; i < n; i++) { const a = i * 360 / n; put(b, 'gloss', lathe([[0.001, -0.2], [0.035, -0.2], [0.04, -0.185], [0.078, -0.14], [0.068, -0.138], [0.03, -0.17], [0.001, -0.172]], 14), i % 2 && t > 1 ? '#dfe9ff' : '#d98a5a', 0.6, a, 0); if (t > 1) put(b, 'gloss', torus(0.066, 0.007, 4, 14), '#1d4fae', 0.6, a, -0.15); }
    for (let i = 0; i < 4 + t * 2; i++) put(b, 'matte', horn([[0.72, -0.25, 0], [0.76 + 0.02 * t, -0.24, 0.02], [0.79 + 0.025 * t, -0.25, 0.05]], thin(0.03, 0.4), thin(0.022, 0.4), 4, 6), '#b0763c', 0, i * 360 / (4 + t * 2), 0); // tay quay
    b.anim((q) => { s.group.rotation.y = -q * 3; });
  },
  'khop-dong-ho'(b, t) { // vỏ đồng hồ mở nắp, bánh răng chạy, hai chuông đồng; thêm chuông, thêm kim, thêm vành thiên văn
    b.add('metal', lathe([[0.001, -0.5], [0.22, -0.5], [0.3, -0.48], [0.32, -0.43], [0.3, -0.38], [0.27, -0.37], [0.001, -0.375]], 36), '#d9a23a'); b.add('gloss', lathe([[0.265, -0.372], [0.26, -0.362], [0.001, -0.362]], 30), '#fbf6e6'); b.add('metal', torus(0.285, 0.015, 6, 36), b.trim, { at: [0, -0.368, 0] });
    for (let i = 0; i < 12; i++) b.add('gloss', box(0.035, 0.006, i % 3 ? 0.008 : 0.018), '#1a2440', { at: [0.23, -0.359, 0], spin: i * 30 * DEG });
    const g = (n, r) => { const o = []; for (let i = 0; i < n; i++) for (const [u, k] of [[0, 0.82], [0.25, 0.82], [0.35, 1], [0.7, 1], [0.8, 0.82]]) o.push(polar(r * k, (i + u) / n * TAU)); return o; };
    const a = b.sub(), c = b.sub(), h = b.sub(); a.add('metal', plate(g(12, 0.1), { y: 0, h: 0.02, bevel: 0.004, seg: 1, holes: [circ(0.03, 8)] }), '#c98a2e'); a.group.position.set(0.09, -0.356, 0.05); c.add('metal', plate(g(9, 0.075), { y: 0, h: 0.02, bevel: 0.004, seg: 1, holes: [circ(0.022, 8)] }), '#8d97a6'); c.group.position.set(-0.07, -0.356, -0.04);
    h.add('gloss', box(0.18, 0.01, 0.022, 0.003), '#1f4fd0', { at: [0.07, 0, 0] }); h.add('gloss', box(0.02, 0.01, 0.13, 0.003), '#d8202a', { at: [0, 0.008, 0.045] }); h.group.position.y = -0.33;
    const bells = [2, 2, 3, 4][t], br = [0.36, 0.38, 0.4, 0.42][t], bs = [0.07, 0.085, 0.09, 0.095][t]; for (let i = 0; i < bells; i++) { const w = bells === 2 ? -35 + i * 70 : i * 360 / bells + (bells > 3 ? 45 : 0); put(b, 'metal', lathe([[bs, -0.42], [bs * 0.98, -0.4], [bs * 0.72, -0.355], [0.02, -0.335], [0.001, -0.333]], 16), '#ffc53d', br, w, 0); put(b, 'metal', ball(0.018, 7, 5), '#dfe6ee', br, w, -0.328); put(b, 'metal', cyl(0.012, 0.012, 0.06, 6), '#8d6a2a', br, w, -0.43); }
    if (bells === 2) b.add('metal', torus(0.05, 0.013, 6, 18), '#d9a23a', { at: [0.385, -0.42, 0] }); // quai
    if (t > 0) for (let i = 0; i < 4; i++) put(b, 'metal', horn([[0.28, -0.47, 0], [0.35, -0.475, 0], [0.4, -0.5, 0]], thin(0.03, 0.4), thin(0.02, 0.4), 4, 6), '#c98a2e', 0, i * 90 + 20, 0, { at: [0, 0, 0] });
    if (t > 1) { b.add('metal', torus(0.45, 0.012, 5, 40), b.trim, { at: [0, -0.4, 0], rot: [0.12, 0, 0] }); for (let i = 0; i < 6; i++) b.add('glow', gem(0.02), '#7fdcff', { at: [0.45, -0.4, 0], spin: i * 60 * DEG, k: 1.6 }); }
    if (t > 2) { b.add('metal', torus(0.5, 0.011, 5, 44), '#ffc53d', { at: [0, -0.41, 0], rot: [-0.1, 0, 0.12] }); put(b, 'gloss', ball(0.04, 12, 8), '#2a8cff', 0.5, 0, -0.37); put(b, 'gloss', ball(0.032, 12, 8), '#ff8a3a', 0.5, 150, -0.44); }
    b.anim((q, st) => { a.group.rotation.y = q * 2; c.group.rotation.y = -q * 2.7; h.group.rotation.y = -Math.floor(q * 2) * TAU / 12; h.group.position.y = -0.33 + (st.flash || 0) * 0.01; });
  },
  'mui-giac-hut'(b, t) { // vòi bạch tuộc: giác hút ba tầng loe, bậc cao mọc thêm vòi con quấn quanh
    b.add('gloss', lathe([[0.001, -0.735], [0.1, -0.738], [0.125, -0.74], [0.13, -0.72], [0.08, -0.69], [0.07, -0.67], [0.15, -0.665], [0.165, -0.645], [0.1, -0.61], [0.09, -0.59], [0.19, -0.585], [0.21, -0.56], [0.17, -0.52], [0.15, -0.5], [0.001, -0.5]], 30), '#6a22b0', { to: '#c05af0', axis: 'r' });
    for (const [r, y] of [[0.127, -0.728], [0.16, -0.653], [0.203, -0.571]]) b.add('gloss', torus(r, 0.011, 6, 28), '#ffb6ea', { at: [0, y, 0] }); b.add('metal', torus(0.16, 0.012, 6, 28), b.trim, { at: [0, -0.505, 0] });
    const n = [0, 3, 5, 6][t], L = [0, 0.24, 0.27, 0.3][t]; for (let i = 0; i < n; i++) { const o = { spin: (i * 360 / n) * DEG }; b.add('gloss', horn([[0.13, -0.53, 0], [L * 0.85, -0.545, 0.02], [L, -0.62, 0.06], [L * 0.78, -0.69, 0.1], [L * 0.86, -0.71, 0.15]], thin(0.045, 0.6), thin(0.038, 0.6), 12, 7), '#7a2cc4', { to: '#d86aff', axis: 'y', ...o }); for (let j = 0; j < 3; j++) b.add('gloss', torus(0.014 - j * 0.002, 0.006, 4, 9).rotateZ(HALF), '#ffc8f0', { at: [L * (1.05 - j * 0.03), -0.6 - j * 0.03, 0.045 + j * 0.02], ...o }); }
    if (t > 1) for (let i = 0; i < n; i++) b.add('glow', ball(0.014, 7, 5), '#ff8aff', { at: [0.17, -0.535, 0], spin: (i + 0.5) * 360 / n * DEG, k: 1.7 });
    if (t > 2) { for (const e of [-1, 1]) { b.add('gloss', ball(0.034, 10, 7), '#ffffff', { at: [0.195, -0.55, 0.07 * e] }); b.add('matte', ball(0.017, 7, 5), '#160820', { at: [0.222, -0.552, 0.074 * e] }); } }
    b.anim((q, st) => { const k = 0.02 * sin(q * 3) + (st.flash || 0) * 0.08; b.group.scale.set(1 + k, 1, 1 + k); });
  },
};
// Đèn studio mạnh làm sơn và vật liệu mờ bạc màu: kéo sâu màu như parts-c.js.
const DEPTH = { gloss: 1.6, matte: 1.35, metal: 1.15 }, tint = new THREE.Color();
const deep = (m, c) => { const p = DEPTH[m]; if (!p || !c) return c; tint.set(c); return new THREE.Color(tint.r ** p, tint.g ** p, tint.b ** p); };
function rich(b) {
  const { add, sub } = b;
  b.add = function (m, g, c, o) { return add.call(this, m, g, deep(m, c), o?.to ? { ...o, to: deep(m, o.to) } : o); };
  b.sub = function () { return rich(sub.call(this)); };
  return b;
}
const LOD = {'than-to-ong':[1,1,0.9,0.7],'phao-hoa':[1,1,0.85,0.75],'den-troi':[1,1,0.85,0.7],'duoc-te':[0.75,0.7,0.6,0.45],'mat-bao':[1,0.9,0.8,0.6],'du-luon':[1,1,1,0.85],'chuong-gio':[1,1,1,0.75],'bao-kim':[1,1,1,0.9],'sung-trau':[1,1,1,0.85],'ta-xich':[1,1,1,0.85],'moi-cau-hon':[1,1,0.85,0.8],'bong-doi':[1,1,1,0.75],'nhen-giang':[1,1,0.8,0.75],'banh-mi':[1,0.95,0.75,0.7],'noi-pho':[1,0.9,0.75,0.65],'ken-xung-tran':[1,1,0.8,0.7],'phach-tre':[1,1,1,0.9],'banh-da':[1,0.9,0.75,0.6],'bep-hong-ngoai':[1,1,0.85,0.7],'ban-xoay-gom':[1,0.95,0.65,0.5],'khop-dong-ho':[1,1,1,0.75],'mui-giac-hut':[1,1,0.85,0.75]};
const build = Object.fromEntries(Object.entries(BUILD).map(([id, f]) => [id, (b, tier) => { Q = LOD[id]?.[tier] ?? 1; f(rich(b), tier); Q = 1; }]));

// ═════════════ HIỆU ỨNG NHẬN DIỆN. Vẽ qua sigkit.js nên không thêm lượt vẽ nào; mỗi hiệu ứng một HÌNH và một CÁCH ĐỘNG riêng.
const UP = V(0, 1, 0), R = 0.936, FIRE = ['#fff6d8', '#ffb03a', '#b8320a'], STEEL = ['#ffffff', '#ffd9a0', '#a0400c'], VIO = ['#ffffff', '#d58aff', '#4a128c'], MINT = ['#ffffff', '#9ffbe0', '#0c6a63'];
/** a mình, b đối thủ, d hướng tới đối thủ, n vuông góc, m điểm chạm; body(): khối tròn xoay vẽ bằng một dải dày. */
function H(fx, c) {
  const k = kit(fx), a = c.p.clone(), b = (c.q || c.foeP || fx.topPos(1 - c.side)).clone(), d = b.clone().sub(a); d.y = 0; const L = d.length(); if (L > 0.01) d.divideScalar(L); else d.set(1, 0, 0);
  const n = V(-d.z, 0, d.x), o = (p, x = 0, s = 0, y = 0) => V(p.x + d.x * x + n.x * s, p.y + y, p.z + d.z * x + n.z * s);
  const ln = (p0, p1, w, col, x = {}) => k.s({ f: (u, t, q, out) => out.lerpVectors(p0, p1, u), w, c: col, ...x });
  const arc = (p, r, y, x = {}) => k.s({ f: (u, t, q, out) => { const w = (x.a0 || 0) + u * (x.sw ?? TAU) + (x.sp || 0) * t, rr = typeof r === 'function' ? r(q, u) : r; out.set(p.x + cos(w) * rr, p.y + (typeof y === 'function' ? y(q, u) : y), p.z + sin(w) * rr); }, w: 0.2, wf: x.sw ? undefined : () => 1, ...x });
  const body = (pos, h, w, prof, col, x = {}) => { const p = V(), ax = x.ax || UP; return k.s({ f: (u, t, q, out) => { pos(t, q, p); out.copy(p).addScaledVector(ax, (u - 0.5) * h); }, w, wf: prof, st: 1, fr: 0, c: col, c1: x.c1 || col, h: 1.25, in: 0.02, ...x }); };
  return { k, a, b, d, n, L, o, m: o(b, -R * 0.95), ln, arc, body, side: c.side, foe: 1 - c.side, r: (x, y) => k.r(x, y), dir: (w, y = 0) => V(cos(w), y, sin(w)), rd: (y = 0.6) => { const w = k.r(TAU); return V(cos(w), k.r(y * 0.3, y), sin(w)); }, ground: (p, y = 0.05) => V(p.x, floorY(p.x, p.z) + y, p.z) };
}
const pill = (u) => max(0.05, 1 - abs(u * 2 - 1) ** 4) ** 0.5;

const SIG = {
  // ═════════════ LỬA
  honeycoal(fx, c) { // tổ ong bảy ô than cháy bừng dưới chân đối thủ, mỗi ô phụt một ngọn lửa
    const h = H(fx, c), { k, b, ground } = h, S = 1.02;
    for (let i = 0; i < 7; i++) {
      const w = i * PI / 3 + PI / 6, x = i < 6 ? cos(w) * S * 0.9 : 0, z = i < 6 ? sin(w) * S * 0.9 : 0, p = ground(V(b.x + x, 0, b.z + z)), d = i < 6 ? 0.01 + i * 0.012 : 0;
      k.f('ringT', { p, s: S * 1.05, d, life: 0.75, c: '#ff4a0c', h: 2.6, add: 0.6 }); k.f('soft', { p, s: S * 1.1, d, life: 0.7, c: '#ff7a1a', h: 1.8, add: 0.8 });
      if (i < 6) k.q('flame', { p: V(p.x, p.y + 0.55, p.z), s: [0.62, 1.25], d, life: 0.5, s0: 0.45, e: 'out5', er: 0.9, out: 0.5, h: 1.4, b: 0.7, u: (q, t) => { q.ky = 1 + 0.18 * sin(t * 34 + i); } });
    }
    fx.light(b, { color: '#ff7a1f', r: 4, k: 1.2, life: 0.4 }); fx.sparks({ p: b, n: 12, dir: UP, cone: 40, speed: [4, 9], life: [0.3, 0.6], gravity: 4, colors: FIRE, size: 0.06 });
  },
  'shot-rocket'(fx, c) { // quả pháo giấy đuôi tre vọt vòng cung, khói trắng xoắn
    const h = H(fx, c), { k, a, o, n } = h, T = c.e?.t || 0.34, p0 = o(a, 0.2, 0, 0.7), Q = V(), pos = (x, out) => { out.lerpVectors(p0, fx.topPos(h.foe), x); out.y += sin(x * PI) * 2.6; return out.addScaledVector(n, sin(x * PI * 3) * 0.12); };
    k.s({ f: (u, t, x, out) => { pos(cl(x * 1.02 - (1 - u) * 0.26), out); }, w: 0.62, wf: (u) => (u > 0.75 ? (1 - u) * 4 : u < 0.15 ? 0.25 : 1), st: 1, fr: 26, c: '#d8141c', c1: '#ffd23f', life: T, out: 0.96, in: 0.02, h: 1.5 });
    k.s({ f: (u, t, x, out) => { pos(cl(x * 1.15 - 0.14 - (1 - u) * 0.5), out); out.y += sin(u * 18) * 0.08; }, w: 0.5, st: 3, c: '#ff9a3a', c1: '#fff2c0', life: T * 1.3, wf: (u) => u, h: 1.6 });
    k.q('star4', { p: p0, s: 1.3, life: T, c: '#ffe08a', h: 3, add: 0.8, out: 0.95, b: 1, u: (q, t, x) => { pos(cl(x - 0.1), Q); q.P.copy(Q); q.rr = t * 20; } });
  },
  'hit-rocket'(fx, c) { const { k, b, r } = H(fx, c); k.q('burst', { p: b, s: 2.4, life: 0.1, in: 0, c: '#fff0b0', h: 2.2, add: 0.4, rot: r(6), b: 1.6 }); fx.sparks({ p: b, n: 10, dir: UP, cone: 80, speed: [5, 12], colors: FIRE }); },
  firework(fx, c) { // bông pháo hoa ba lớp nở trên đầu đối thủ, tia rủ xuống như liễu
    const h = H(fx, c), { k, b, r } = h, C = [['#ff1a3a', '#ff6a80'], ['#ff9a00', '#ffd84a'], ['#0a8cff', '#6ae0ff']], o = V(b.x, b.y + 1.9, b.z);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 12 - j * 3; i++) {
      const w = (i + j * 0.5) / (12 - j * 3) * TAU, el = [0.12, 0.62, 1.05][j], v = V(cos(w) * cos(el), sin(el), sin(w) * cos(el)).multiplyScalar(2.5 - j * 0.35);
      k.s({ f: (u, t, x, out) => { const e = E.out(x) * u; out.copy(o).addScaledVector(v, e * 1.1); out.y -= 1.9 * (x * u) ** 2; }, w: 0.2, wf: (u) => u ** 1.5 + 0.05, c: C[j][0], c1: C[j][1], life: 0.7, d: j * 0.05, h: 1.5, out: 0.5 });
    }
    for (let i = 0; i < 14; i++) k.q('star4', { p: V(o.x + r(-2.4, 2.4), o.y + r(-0.9, 1.6), o.z + r(-1.6, 1.6)), s: r(0.3, 0.6), d: 0.22 + r(0.3), life: 0.16, c: C[i % 3][1], h: 3, add: 0.9, b: 1 });
    k.q('burst', { p: o, s: 3, life: 0.1, in: 0, c: '#ffffff', h: 2.2, add: 0.6, b: 1 }); fx.light(o, { color: '#ffc06a', r: 6, k: 1.5, life: 0.4 }); fx.shake(0.07, 0.15);
  },
  'sky-lantern'(fx, c) { // năm đèn trời giấy bồng bềnh bốc lên từ quanh đối thủ
    const h = H(fx, c), { k, b, r } = h, prof = (u) => (u < 0.06 ? 0.55 : 0.55 + 0.45 * sin(PI * cl((u - 0.06) * 0.95 + 0.14)) - (u > 0.86 ? (u - 0.86) * 5 : 0));
    for (let i = 0; i < 5; i++) {
      const w = i / 5 * TAU + 0.4, s = i % 2 ? 0.8 : 1.05, q = 1.7 + (i % 2) * 0.3, d = i * 0.05, at = (t, x, p) => p.set(b.x + cos(w) * q + sin(t * 3 + i) * 0.16, b.y - 0.2 + 3.4 * E.out(x) * (0.8 + 0.1 * i), b.z + sin(w) * q * 0.8);
      h.body(at, 1.25 * s, 0.95 * s, prof, '#ffcf5a', { c1: '#e0300a', life: 1.0, d, h: 1.9, out: 0.75, fr: 0 });
      k.q('flame', { p: b, s: [0.3 * s, 0.45 * s], d, life: 1.0, h: 1.6, out: 0.75, b: 0.4, u: (z, t, x) => { at(t, x, z.P); z.P.y -= 0.72 * s; } });
    }
    k.f('soft', { p: b, s: 5.5, c: '#ff8a2a', h: 1.4, life: 0.8 }); fx.light(b, { color: '#ff9a3a', r: 5, k: 1.2, life: 0.7 });
  },
  'torch-rite'(fx, c) { // ba cột lửa tế thần dựng quanh mình, nối nhau bằng vòng lửa
    const h = H(fx, c), { k, a, side, arc } = h;
    for (let i = 0; i < 3; i++) { const w = i / 3 * TAU + PI / 2, x = cos(w) * 1.75, z = sin(w) * 1.75; for (let j = 0; j < 2; j++) k.q('flame', { p: V(a.x + x, a.y + 0.9 + j * 0.25, a.z + z), fol: side, s: [1.0 - j * 0.35, 2.7 - j * 0.9], life: 0.7, d: i * 0.05, s0: 0.15, e: 'back', er: 0.95, out: 0.55, h: j ? 2 : 1.4, b: 0.6 + j * 0.2, u: (q, t) => { q.ky = 1 + 0.12 * sin(t * 31 + i * 2); } }); }
    arc(a, 1.75, -0.4, { c: '#ff5a14', c1: '#ffd25a', w: 0.3, life: 0.65, hd: (x) => cl(x * 3), h: 2.4 }); fx.floor('fire', a, { r: 2.2, color: '#ff6a1f', life: 0.8 }); fx.light(a, { color: '#ff7a1f', r: 5, k: 1.4, life: 0.6 });
  },

  // ═════════════ SÉT
  'storm-eye'(fx, c) { // con mắt bão khổng lồ mở ra trên đầu đối thủ, mí mắt là hai cung sáng, đồng tử co rồi phóng sét
    const h = H(fx, c), { k, b } = h, p = V(b.x, b.y + 2.4, b.z), W = 2.3, op = (t) => E.back(cl(t / 0.13)) * (1 - sm(0.48, 0.62, t));
    for (const s of [-1, 1]) for (let j = 0; j < 2; j++) k.s({ f: (u, t, x, out) => { const q = u * 2 - 1; out.set(p.x + q * W, p.y + s * (1 - q * q) * (1.05 + j * 0.3) * op(t), p.z); }, w: j ? 0.14 : 0.36, wf: (u) => sin(PI * cl(u)) ** 0.5 + 0.05, c: j ? '#3a9cff' : '#bfe9ff', c1: j ? '#3a9cff' : '#ffffff', life: 0.62, h: 2.2, out: 0.9 });
    k.q('swirl', { p, s: 2.0, life: 0.6, spin: 16, c: '#2a9cff', h: 2.4, add: 0.7, b: 0.8, out: 0.8, u: (q, t) => { q.ky = op(t); } }); k.q('ball', { p, s: 0.75, life: 0.6, c: '#0a1a4a', b: 1.1, out: 0.85, u: (q, t) => { q.ky = op(t); q.kx = 0.55 + 0.45 * abs(cos(t * 9)); } });
    k.after(0.2, () => { fx.bolt(p, b, { color: '#8fdcff', width: 0.2, life: 0.24, branches: 3, jitter: 0.24 }); k.q('star4', { p: b, s: 3, life: 0.16, c: '#cdeeff', h: 2.6, add: 0.9, b: 1.6 }); fx.light(b, { color: '#5ab8ff', r: 5, k: 1.7, life: 0.25 }); });
  },
  breaker(fx, c) { // cầu dao khổng lồ: tay gạt đỏ quật xuống, hai má đồng toé lửa
    const h = H(fx, c), { k, a, side } = h, p = V(a.x - 1.1, a.y + 1.2, a.z), L = 2.3, an = (t) => mix(1.35, -0.08, E.in(cl(t / 0.12))), P0 = V(), dirv = V(); const base = (out) => { const q = fx.topPos(side); return out.set(q.x - 1.1, q.y + 1.3, q.z); };
    k.s({ f: (u, t, x, out) => { base(P0); const w = an(t); out.set(P0.x + cos(w) * L * u, P0.y + sin(w) * L * u, P0.z); }, w: 0.3, wf: () => 1, st: 1, fr: 0, c: '#ffb45a', c1: '#ffd9a0', life: 0.55, h: 1.4, out: 0.8, in: 0.02 });
    k.s({ f: (u, t, x, out) => { base(P0); const w = an(t), q = L * (0.82 + u * 0.42); out.set(P0.x + cos(w) * q, P0.y + sin(w) * q, P0.z); }, w: 0.62, wf: pill, st: 1, fr: 0, c: '#ff1a1a', c1: '#ff4a3a', life: 0.55, h: 1.6, out: 0.8, in: 0.02 });
    for (const x of [0, L * 0.78]) k.q('nut', { p: V(p.x + x, p.y + 0.02, p.z), s: 0.75, life: 0.55, c: '#ffc07a', out: 0.8, b: 0.9 });
    k.after(0.12, () => { const q = V(p.x + L * 0.78, p.y, p.z); k.q('star4', { p: q, s: 3.4, life: 0.14, in: 0, c: '#dff6ff', h: 3, add: 0.9, b: 1.4 }); fx.sparks({ p: q, n: 22, dir: UP, cone: 75, speed: [6, 16], colors: ['#ffffff', '#7ad4ff', '#1b4fd0'] }); for (const s of [-1, 1]) fx.bolt(q, V(q.x + s * 1.2, q.y + 0.5, q.z + s * 0.6), { width: 0.07, life: 0.2, branches: 1, jitter: 0.4 }); fx.light(a, { color: '#7ad0ff', r: 5, k: 1.6, life: 0.25 }); fx.shake(0.06, 0.12); });
  },

  // ═════════════ GIÓ
  glider(fx, c) { // vòm dù sọc bổ nhào xuống đầu đối thủ rồi bay vọt đi
    const h = H(fx, c), { k, b, d, n } = h, C = ['#12b89c', '#ffffff', '#ff9a2a', '#ffffff', '#12b89c'], at = (x, out) => out.copy(b).addScaledVector(d, mix(-3.4, 3.6, x)).add(V(0, 1.1 + 3.2 * (x * 2 - 1) ** 2, 0)), P = V();
    for (let i = 0; i < 5; i++) k.s({ f: (u, t, x, out) => { at(E.io(x), P); const q = (i - 2) * 0.58 + (u - 0.5) * 0.6, v = q / 1.45; out.copy(P).addScaledVector(n, q); out.y += 0.75 * (1 - v * v); }, w: 0.95, wf: () => 1, st: 1, fr: 0, c: C[i], c1: C[i], life: 0.62, h: 1.35, in: 0.05, out: 0.85 });
    for (const s of [-1, 1]) k.s({ f: (u, t, x, out) => { at(E.io(x), P); out.copy(P).addScaledVector(n, s * 1.3 * (1 - u)); out.y -= u * 1.0; }, w: 0.06, wf: () => 1, c: '#eafff6', life: 0.62, h: 1.4 });
    for (let i = 0; i < 3; i++) k.s({ f: (u, t, x, out) => { at(cl(E.io(x) - (1 - u) * 0.3), out); out.addScaledVector(n, (i - 1) * 1.2); }, w: 0.5, st: 3, c: '#3fe0b0', c1: '#eafff6', life: 0.62, wf: (u) => u, h: 1.5 });
    k.after(0.28, () => { fx.sparks({ p: b, n: 12, dir: d, cone: 40, speed: [6, 14], colors: MINT }); fx.wave(b, { k: 0.6, r: 4 }); });
  },
  chime(fx, c) { // năm ống đồng dài ngắn lủng lẳng trên đầu, lắc vào nhau và toả vòng âm
    const h = H(fx, c), { k, a, side } = h, P = V();
    for (let i = 0; i < 5; i++) { const L = 1.5 - abs(i - 1.6) * 0.26, sw = (t) => 0.28 * sin(t * 15 - i * 0.7) * Math.exp(-t * 2.6); k.s({ f: (u, t, x, out) => { const q = fx.topPos(side), w = sw(t); out.set(q.x + (i - 2) * 0.42 + sin(w) * u * L, q.y + 2.9 - cos(w) * (0.15 + u * L), q.z); }, w: 0.23, wf: (u) => (u < 0.03 ? 0.4 : 1), st: 1, fr: 0, c: '#ffcf7a', c1: '#d98a3a', life: 0.7, h: 1.5, out: 0.75, in: 0.03 }); }
    h.ln(V(a.x - 1.15, a.y + 2.95, a.z), V(a.x + 1.15, a.y + 2.95, a.z), 0.24, '#a8642a', { st: 1, fr: 0, life: 0.7, out: 0.75, h: 1.3, wf: () => 1 });
    for (let i = 0; i < 3; i++) k.q('ringT', { p: V(a.x + (i - 1) * 0.7, a.y + 1.9, a.z), s: 1.7, s0: 0.25, d: i * 0.08, life: 0.34, c: '#9fffe6', h: 1.7, add: 0.8, b: 0.5 });
    for (let i = 0; i < 3; i++) k.q('leaf', { p: V(a.x, a.y + 1.5, a.z), s: [0.3, 0.6], c: '#ff8a5a', tum: 7, v: h.rd(0.8).multiplyScalar(3), g: 3, dr: 1.4, life: 0.7 });
  },
  'needle-storm'(fx, c) { // loạt kim thép bắn thẳng thành màn mưa ngang, ghim quanh đối thủ
    const h = H(fx, c), { k, a, b, d, n, r } = h, L = max(1.5, h.L);
    for (let i = 0; i < 26; i++) { const w = r(-1.3, 1.3), y = r(-0.2, 1.3), dl = (i % 5) * 0.05 + r(0.03), e = V().copy(b).addScaledVector(n, w * 0.55).add(V(0, y * 0.6, 0)), s0 = V().copy(a).addScaledVector(d, 0.6).addScaledVector(n, w).add(V(0, y, 0)); const Y = e.clone().sub(s0).normalize(); k.q('needle', { p: s0, s: [0.42, 2.1], Y: Y.clone().multiplyScalar(-1), d: dl, life: 0.15 + L * 0.02, in: 0, out: 0.92, c: i % 4 ? '#eef6ff' : '#7dffd8', h: 2.8, add: 0.5, b: 1, u: (q, t, x) => q.P.lerpVectors(s0, e, x) }); }
    for (let i = 0; i < 5; i++) fx.sparks({ p: b, n: 5, dir: d, cone: 35, speed: [7, 16], delay: 0.14 + i * 0.05, colors: STEEL }); k.after(0.32, () => { for (let i = 0; i < 9; i++) { const w = i / 9 * TAU; k.q('needle', { p: V(b.x + cos(w) * 1.15, b.y + 0.35, b.z + sin(w) * 1.15), s: [0.34, 1.3], Y: V(cos(w), 0.8, sin(w)), life: 0.4, out: 0.6, c: '#dfe9f5', h: 1.6, add: 0.2, b: 0.6 }); } }); fx.light(b, { color: '#dff4ff', r: 3.5, k: 1, life: 0.35 });
  },

  // ═════════════ ĐẤT
  pestle(fx, c) { // chày gỗ bịt sắt to bằng cây cột giã thẳng xuống, gạo trắng bắn tung thành vòng
    const h = H(fx, c), { k, b, m, r, ground } = h, g = ground(m), Y = (t) => (t < 0.1 ? mix(4.2, 0, E.in(t / 0.1)) : 0.55 * E.out(cl((t - 0.1) / 0.4)));
    h.body((t, x, p) => p.set(m.x, g.y + 1.75 + Y(t), m.z), 3.3, 0.72, (u) => (u < 0.18 ? 1.25 : u < 0.4 ? 1 : 0.62), '#7a4a22', { c1: '#c98a48', life: 0.5, out: 0.75, h: 1.4 }); h.body((t, x, p) => p.set(m.x, g.y + 0.35 + Y(t), m.z), 0.42, 0.98, pill, '#aeb9c8', { life: 0.5, out: 0.75, h: 1.6 });
    k.after(0.1, () => { k.f('crack', { p: m, s: 3.4, r: [0.2, 1], life: 0.6, c: '#ffcf8a', h: 1.6, add: 0.6 }); for (let i = 0; i < 20; i++) { const w = i / 20 * TAU; k.q('drop', { p: V(g.x, g.y + 0.3, g.z), s: [0.14, 0.26], tum: 12, v: V(cos(w) * r(3, 6), r(4, 8), sin(w) * r(3, 6)), g: 20, life: 0.6, out: 0.8, bo: 1, h: 1.3 }); } fx.wave(m, { k: 1, r: 4 }); fx.shake(0.11, 0.18); fx.ring(g, { r0: 0.5, r1: 2.8, color: '#fff2d0', life: 0.28 }); });
  },
  buffalo(fx, c) { // cặp sừng trâu cong khổng lồ húc từ dưới hất lên
    const h = H(fx, c), { k, a, b, d, n } = h, P = V();
    for (const s of [-1, 1]) for (let j = 0; j < 2; j++) k.s({ f: (u, t, x, out) => { const e = E.back(cl(t / 0.16)), w = u * 1.9; out.copy(a).addScaledVector(d, 0.3 + e * (h.L * 0.55) + sin(w) * 1.5 - 0.4).addScaledVector(n, s * (0.35 + 1.15 * sin(w * 0.95) * (1 - u * 0.25))); out.y += 0.25 + (1 - cos(w)) * 1.15 * (0.4 + 0.6 * e); }, w: j ? 0.2 : 0.72, wf: (u) => (1 - u) ** 0.65 + 0.02, st: j ? 0 : 1, fr: 24, c: j ? '#ffcf6a' : '#3a2f2a', c1: j ? '#ffffff' : '#f3dca8', life: 0.55, h: j ? 1.6 : 1.4, out: 0.7, in: 0.02, a: j ? 0.7 : 1 });
    k.after(0.13, () => { fx.sparks({ p: b, n: 14, dir: V(d.x, 1, d.z), cone: 35, speed: [7, 15], colors: ['#fff6d8', '#e0a63a', '#5a4a1c'] }); k.q('slash', { p: V(b.x, b.y + 0.7, b.z), s: [3, 2], rot: 0.2, life: 0.18, c: '#ffe2a0', h: 2, add: 0.5, b: 1.4 }); });
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) fx.sprite('smoke', V(a.x - d.x * 0.5 + n.x * s * 0.6, a.y - 0.3, a.z - d.z * 0.5 + n.z * s * 0.6), { size: 0.9, life: 0.5, color: '#b89a6a', vel: V(-d.x * 3, 0.8, -d.z * 3), delay: i * 0.05, add: 0, alpha: 0.6 });
  },
  'chain-ball'(fx, c) { // quả tạ sắt văng theo dây xích từ mình quất vòng vào đối thủ
    const h = H(fx, c), { k, a, b, d, n, side } = h, P = V(), T = 0.13, pos = (t, out) => { const e = E.in(cl(t / T)), w = (1 - e) * 2.1; out.lerpVectors(fx.topPos(side), b, e < 1 ? 0.55 + 0.45 * e : 1 - 0.35 * E.out(cl((t - T) / 0.35))); return out.addScaledVector(n, sin(w) * 2.4).add(V(0, 0.35 + sin(w) * 0.9, 0)); };
    for (let i = 0; i < 9; i++) k.q(i % 2 ? 'ringT' : 'nut', { p: a, s: i % 2 ? [0.72, 0.44] : [0.5, 0.5], life: 0.5, c: '#e3e9f2', h: 1.7, out: 0.75, in: 0.02, b: 0.8, u: (q, t) => { pos(t, P); q.P.lerpVectors(fx.topPos(side), P, (i + 1) / 10.5); q.P.y += 0.75 * (1 - (i + 1) / 10.5) + 0.2; q.rr = Math.atan2(-(P.z - a.z), P.x - a.x); } });
    k.q('ball', { p: a, s: 1.7, life: 0.5, c: '#8d97a8', h: 1.1, out: 0.78, in: 0.02, b: 1.4, u: (q, t) => { pos(t, q.P); q.rr = t * 10; } }); for (let i = 0; i < 8; i++) k.q('needle', { p: a, s: [0.34, 0.6], Y: V(cos(i * PI / 4), sin(i * PI / 4), 0), life: 0.5, c: '#dfe6f0', h: 1.5, out: 0.78, in: 0.02, b: 1.3, u: (q, t) => { pos(t, q.P); const w = i * PI / 4 + t * 10; q.Y.set(cos(w), sin(w), 0); q.P.addScaledVector(q.Y, 0.95); } });
    k.after(T, () => { k.q('burst', { p: b, s: 3, life: 0.1, in: 0, c: '#ffe2b0', h: 2, add: 0.4, b: 1.2 }); fx.sparks({ p: b, n: 16, dir: d, cone: 45, speed: [7, 18], colors: STEEL }); fx.shake(0.09, 0.16); fx.wave(b, { k: 0.8, r: 3.5 }); });
  },

  // ═════════════ ÁM
  'soul-hook'(fx, c) { // lưỡi câu bạc thả từ trên trời móc vào đối thủ, giật ra một đốm hồn tím bay về mình
    const h = H(fx, c), { k, a, b, side } = h, up = (t) => (t < 0.12 ? mix(3.5, 0, E.out(t / 0.12)) : t > 0.22 ? 2.6 * E.in(cl((t - 0.22) / 0.38)) : 0), x0 = b.x + 0.55;
    k.s({ f: (u, t, x, out) => { const y = b.y + 0.2 + up(t); if (u < 0.45) out.set(x0, y + 2.6 - u / 0.45 * 2.2, b.z); else { const w = (u - 0.45) / 0.55 * 3.6; out.set(x0 - 0.62 + cos(w) * 0.62, y + 0.4 - sin(w) * 0.72, b.z); } }, w: 0.26, wf: (u) => (u > 0.8 ? (1 - u) * 5 + 0.05 : 1), st: 1, fr: 0, c: '#aab6c8', c1: '#ffffff', life: 0.6, h: 1.7, out: 0.8, in: 0.02 });
    k.s({ f: (u, t, x, out) => out.set(x0 + sin(u * 3) * 0.05, b.y + 2.8 + up(t) + u * 6, b.z), w: 0.06, wf: () => 1, c: '#e8d8ff', life: 0.6, h: 1.4 });
    const path = (x, out) => { out.lerpVectors(b, fx.topPos(side), x); out.y += 0.6 + sin(x * PI) * 2.1; return out; };
    k.q('soft', { p: b, s: 1.7, d: 0.16, life: 0.55, c: '#c05aff', h: 3, add: 0.7, out: 0.85, b: 1, u: (q, t, x) => { path(E.io(x), q.P); } }); k.q('drop', { p: b, s: [0.55, 0.85], d: 0.16, life: 0.55, c: '#f0c8ff', h: 1.8, out: 0.85, b: 1.2, u: (q, t, x) => { path(E.io(x), q.P); q.rr = 0.6 * sin(t * 20); } });
    k.s({ f: (u, t, x, out) => path(cl(E.io(x) - (1 - u) * 0.45), out), d: 0.16, w: 0.7, st: 3, c: '#7a1ef0', c1: '#ff9dff', life: 0.62, wf: (u) => u, h: 1.8 });
  },
  'shadow-twin'(fx, c) { // con quay tách thành hai cái bóng tím trượt sang hai bên rồi chém chéo nhau
    const h = H(fx, c), { k, a, b, d, n, side } = h;
    for (const s of [-1, 1]) for (let j = 0; j < 3; j++) k.q('mini', { p: V(a.x, a.y + 0.1, a.z), s: 2.3 - j * 0.15, life: 0.42, d: j * 0.035, a: 0.75 - j * 0.2, c: s > 0 ? '#f0e4ff' : '#5a1ea8', h: s > 0 ? 1.1 : 1.7, out: 0.6, b: 0.4 - j * 0.1, u: (q, t, x) => { const e = E.out(x); q.P.copy(a).addScaledVector(n, s * 2.0 * sin(e * PI * 0.8)).addScaledVector(d, e * h.L * 0.9); q.P.y += 0.2; q.kx = 0.8 + 0.2 * sin(t * 60); } });
    for (const s of [-1, 1]) h.ln(h.o(b, -1.9, 1.5 * s, 0.9), h.o(b, 1.9, -1.5 * s, 0.1), 0.42, s > 0 ? '#ffffff' : '#a040ff', { d: 0.2 + (s > 0 ? 0 : 0.05), life: 0.22, hd: (x) => cl(x * 5), tl: (x) => sm(0.35, 1, x), h: 2.6 });
    fx.light(b, { color: '#a04bff', r: 4, k: 1.1, life: 0.35 });
  },
  web(fx, c) { // mạng nhện tám nan bung ra dưới chân và chụp lên đối thủ
    const h = H(fx, c), { k, b } = h, Rm = 2.5, e = (t) => E.back(cl(t / 0.16)), y = (r) => 0.55 - r * r * 0.12;
    for (let i = 0; i < 8; i++) { const w = i * PI / 4 + 0.2; k.s({ f: (u, t, x, out) => { const q = u * Rm * e(t); out.set(b.x + cos(w) * q, b.y + y(q), b.z + sin(w) * q); }, w: 0.1, wf: () => 1, c: '#f0dcff', c1: '#b060ff', life: 0.85, h: 1.9, out: 0.65, in: 0.02 }); }
    for (let j = 1; j <= 4; j++) k.s({ f: (u, t, x, out) => { const q8 = u * 8, i = Math.floor(q8), f = q8 - i, r0 = Rm * j / 4 * e(cl(t - j * 0.02, 0, 9)), sag = r0 * (1 - 0.32 * sin(f * PI)) * 0.98, w = 0.2 + q8 * PI / 4; out.set(b.x + cos(w) * sag, b.y + y(sag), b.z + sin(w) * sag); }, w: 0.085, wf: () => 1, c: '#d9a0ff', c1: '#d9a0ff', life: 0.85, h: 1.7, out: 0.65, in: 0.02 });
    k.f('soft', { p: b, s: 5, c: '#8a2be0', h: 1.2, life: 0.7 });
  },

  // ═════════════ THÉP
  ledger(fx, c) { // sổ mở bung trên đầu đối thủ, đồng tiền xu rơi rào rào, dấu triện đỏ đóng xuống
    const h = H(fx, c), { k, b, r } = h, p = V(b.x, b.y + 2.5, b.z);
    for (const s of [-1, 1]) k.s({ f: (u, t, x, out) => { const e = E.back(cl(t / 0.12)); out.set(p.x + s * u * 1.5 * e, p.y + sin(u * PI) * 0.28 + u * 0.18, p.z); }, w: 1.7, wf: () => 1, st: 1, fr: 0, c: '#d9c48a', c1: '#fff4d0', life: 0.5, h: 1.15, out: 0.75, in: 0.02 });
    for (let i = 0; i < 12; i++) k.q('coin', { p: V(p.x + r(-1.1, 1.1), p.y - 0.1, p.z + r(-0.4, 0.4)), s: r(0.42, 0.62), tum: r(8, 16), d: 0.06 + i * 0.018, v: V(r(-1.5, 1.5), -3, r(-1, 1)), g: 22, life: 0.55, out: 0.8, bo: 1, h: 1.3, gl: 1, b: 0.8 });
    k.q('tile', { p: V(b.x, b.y + 0.9, b.z), s: 1.15, d: 0.13, life: 0.36, s0: 1.7, s1: 1, e: 'out5', c: '#ff2a1a', h: 2, out: 0.6, b: 1.7, rot: -0.2 }); fx.light(b, { color: '#ffc85a', r: 3.5, k: 1, life: 0.3 });
  },
  'banh-mi'(fx, c) { // ổ bánh mì to bằng cái gậy vụt ngang, vỏ giòn vỡ vụn, rau và ớt văng
    const h = H(fx, c), { k, b, m, d, n, r } = h, an = (t) => mix(-1.5, 0.5, E.out(cl(t / 0.12))), D = V(), piv = h.o(b, -2.0, 0, 0.9), L = 3.0;
    const loaf = (y, w, c0, c1, z) => k.s({ f: (u, t, x, out) => { const q = an(t); D.copy(d).multiplyScalar(cos(q)).addScaledVector(n, sin(q)); out.copy(piv).addScaledVector(D, 0.2 + u * L); out.y += y; }, w, wf: pill, st: 1, fr: z, c: c0, c1, life: 0.42, h: 1.35, out: 0.7, in: 0.02 });
    loaf(-0.18, 0.75, '#e9b060', '#e9b060', 0); loaf(-0.02, 0.62, '#6fd04a', '#e84a3a', 40); loaf(0.24, 0.92, '#d98a34', '#c0741f', 34);
    k.after(0.08, () => { for (let i = 0; i < 12; i++) k.q('shardA', { p: m, s: r(0.14, 0.3), c: '#e9a04a', tum: 12, v: h.rd(1.3).multiplyScalar(r(3, 7)), g: 14, dr: 1.2, life: 0.6, out: 0.7, bo: 1 }); for (let i = 0; i < 6; i++) k.q('leaf', { p: m, s: [0.22, 0.42], c: i % 3 ? '#9fe86a' : '#ff5a3a', tum: 9, v: h.rd(1.4).multiplyScalar(r(3, 6)), g: 10, dr: 1.4, life: 0.65 }); k.q('burst', { p: m, s: 2, life: 0.09, in: 0, c: '#ffe2a0', h: 1.8, add: 0.3, b: 1.2 }); });
  },
  pho(fx, c) { // tô phở men lam xoay trên đầu, ba làn khói thơm cuộn, quế và hành bay
    const h = H(fx, c), { k, a, side, r } = h, at = (t, x, p) => { const q = fx.topPos(side); return p.set(q.x, q.y + 1.9 + 0.12 * sin(t * 6), q.z); };
    h.body(at, 0.95, 2.2, (u) => (u < 0.12 ? 0.42 : 0.42 + 0.58 * sin((u - 0.12) / 0.88 * HALF) ** 0.8), '#ffffff', { life: 0.85, out: 0.8, h: 1.15 }); h.body((t, x, p) => { at(t, x, p); p.y += 0.36; }, 0.14, 2.28, () => 1, '#1d4fd0', { life: 0.85, out: 0.8, h: 1.7 });
    for (let i = 0; i < 3; i++) k.s({ f: (u, t, x, out) => { const q = fx.topPos(side); out.set(q.x + (i - 1) * 0.6 + sin(u * 6 - t * 7 + i) * 0.22 * u, q.y + 2.5 + u * 2.0 * E.out(cl(x * 1.6)), q.z); }, w: 0.55, st: 3, c: '#ffffff', c1: '#ffe9c8', life: 0.85, wf: (u) => 0.4 + u * 0.7, h: 1.2, fr: i * 9 });
    for (let i = 0; i < 8; i++) { const w = i / 8 * TAU; k.q('leaf', { p: V(a.x, a.y + 2.4, a.z), s: [0.24, 0.48], tum: 6, v: V(cos(w) * 2.6, 2.6, sin(w) * 2.6), g: 7, dr: 1.2, life: 0.8, d: 0.05 }); } k.f('ringT', { p: a, fol: side, s: 4, c: '#8dff9a', h: 1.4, r: [0.2, 1], life: 0.6 }); fx.light(a, { color: '#ffd9a0', r: 4, k: 0.9, life: 0.5 });
  },
  'horn-call'(fx, c) { // miệng kèn đồng loe thổi về phía đối thủ, bốn vòng âm to dần lao đi
    const h = H(fx, c), { k, a, d, n, o, side } = h;
    k.s({ f: (u, t, x, out) => { const e = 1 + 0.12 * sin(cl(t / 0.12) * PI); out.copy(a).addScaledVector(d, (0.2 + u * 1.9) * e); out.y += 1.1 + u * 0.15; }, w: 1.7, wf: (u) => 0.13 + 0.87 * cl((u - 0.35) / 0.65) ** 2.6, st: 1, fr: 0, c: '#c9822a', c1: '#ffd98a', life: 0.6, h: 1.5, out: 0.8, in: 0.03 });
    for (let i = 0; i < 5; i++) k.q('ringT', { p: o(a, 2.0, 0, 1.2), n: V(d.x, 0.1, d.z), s: 3.4, s0: 0.35, s1: 1, e: 'lin', d: 0.06 + i * 0.075, life: 0.38, c: i % 2 ? '#ff5a3a' : '#ffe08a', h: 2.2, add: 0.7, b: 0.6, v: d.clone().multiplyScalar(9) });
    for (const s of [-1, 1]) k.s({ f: (u, t, x, out) => { out.copy(a).addScaledVector(d, 0.9 - u * 0.2).addScaledVector(n, s * 0.12 + sin(t * 14 + u * 4) * 0.12 * u); out.y += 1.0 - u * 1.1; }, w: 0.34, st: 1, fr: 12, c: '#e0141c', c1: '#ff4a3a', life: 0.6, wf: (u) => 0.4 + u * 0.6, h: 1.3 });
    fx.wave(a, { k: 0.9, r: 6 }); fx.shake(0.05, 0.2);
  },
  clapper(fx, c) { // hai thanh phách tre khép đánh "cốp" ngay trên đầu đối thủ
    const h = H(fx, c), { k, b, n } = h, p = V(b.x, b.y + 1.5, b.z), an = (t) => 0.95 * (1 - E.in(cl(t / 0.09))) + (t > 0.09 ? 0.25 * E.out(cl((t - 0.09) / 0.25)) : 0);
    for (const s of [-1, 1]) for (let j = 0; j < 2; j++) k.s({ f: (u, t, x, out) => { const w = an(t) * s, q = j ? 0.55 + u * 0.14 : u * 2.3; out.set(p.x + sin(w) * q + s * 0.17, p.y - 0.4 + cos(w) * q, p.z); if (j) out.y += 0.9; }, w: j ? 0.5 : 0.36, wf: j ? () => 1 : (u) => 0.8 + u * 0.35, st: 1, fr: 0, c: j ? '#ff2a1a' : '#c9b04a', c1: j ? '#ff2a1a' : '#f0e08a', life: 0.42, h: 1.4, out: 0.7, in: 0.02 });
    k.after(0.09, () => { const q = V(p.x, p.y + 1.6, p.z); k.q('star4', { p: q, s: 2.4, life: 0.12, in: 0, c: '#fff6c8', h: 2.6, add: 0.8, b: 1 }); for (let i = 0; i < 2; i++) k.q('ringB', { p: q, s: 2.6, s0: 0.3, d: i * 0.05, life: 0.26, c: '#ffe08a', h: 1.8, add: 0.7, rot: i, b: 0.8 }); fx.sparks({ p: b, n: 8, dir: UP, cone: 80, speed: [5, 11], colors: FIRE }); });
  },
  flywheel(fx, c) { // bánh răng khổng lồ nằm ngang quét qua, vệt tròn dày và tia thép văng theo tiếp tuyến
    const h = H(fx, c), { k, a, b, side, arc, dir } = h;
    k.q('gear', { p: V(a.x, a.y - 0.05, a.z), fol: side, s: 4.6, n: UP, spin: -15, life: 0.5, s0: 0.45, h: 1.1, c: '#c9d6e6', out: 0.6, b: 0 });
    for (let i = 0; i < 3; i++) arc(a, (x) => 1.5 + i * 0.36 + x * 0.6, 0.1 + i * 0.12, { sw: 3.4 - i * 0.6, a0: i * 2.1, sp: -15, c: '#ff7a1a', c1: '#fff2d0', w: 0.42 - i * 0.08, wf: (u) => u ** 0.8, life: 0.45, h: 2.2 });
    for (let i = 0; i < 6; i++) { const w = i / 6 * TAU, v = dir(w).multiplyScalar(1.8); fx.sparks({ p: V(a.x + v.x, a.y + 0.1, a.z + v.z), n: 5, dir: dir(w - HALF, 0.15), cone: 12, speed: [9, 19], colors: STEEL, delay: i * 0.03 }); }
  },
  'sword-cut'(fx, c) { // một nhát đại kiếm: vệt trăng trắng viền đen chém chéo gọn
    const h = H(fx, c), { b, o } = h, k = h.k, A = (s, w, col, x) => k.s({ f: (u, t, q, out) => { const v = u * 2 - 1; out.copy(o(b, v * 2.2, v * -1.2, 0.35 + (1 - v * v) * 0.9 + s)); }, w, wf: (u) => sin(PI * cl(u)) ** 0.7, c: col, c1: col, life: 0.26, hd: (q) => cl(q * 4), tl: (q) => sm(0.35, 1, q), ...x });
    A(-0.08, 1.0, '#10131a', { st: 1, fr: 0, h: 1 }); A(0.05, 0.6, '#f4f8ff', { h: 2.6 }); fx.sparks({ p: b, n: 12, dir: h.d, cone: 30, speed: [8, 18], colors: STEEL });
  },
  'lone-sword'(fx, c) { // sân tối đi, một nét mực trắng đen kẻ ngang qua đối thủ, rồi vết chém mới nở
    const h = H(fx, c), { k, b, d, o, r } = h, L = 6.2, seg = (w, y, col, x) => k.s({ f: (u, t, q, out) => { const v = u * 2 - 1; out.copy(b).addScaledVector(d, v * L); out.y += 0.55 + y + (1 - v * v) * 0.25; }, w, wf: (u) => sin(PI * cl(u)) ** 0.55, c: col, c1: col, ...x });
    fx.dim(0.55, 0.35); seg(1.5, -0.1, '#0a0c12', { st: 3, life: 0.5, hd: (x) => cl(x * 9), h: 1, d: 0.02 }); seg(0.16, 0, '#ffffff', { life: 0.16, hd: (x) => cl(x * 6), h: 4 });
    k.after(0.13, () => { seg(1.15, 0, '#ffffff', { life: 0.3, h: 3.2, tl: (x) => sm(0.3, 1, x) * 0.9, in: 0.01 }); seg(0.5, 0.1, '#8fb8ff', { life: 0.36, h: 2 }); for (let i = 0; i < 9; i++) { const x = r(-2.6, 2.6), s = r() < 0.5 ? -1 : 1; k.q('needle', { p: o(b, x, 0, 0.6), s: [0.2, r(1, 1.9)], Y: V(0, s, 0), life: 0.24, d: r(0.05), c: i % 3 ? '#ffffff' : '#14161e', add: i % 3 ? 0.7 : 0, h: 1.8, v: V(0, s * 4, 0), b: 0.9 }); } fx.shake(0.13, 0.2); fx.light(b, { color: '#dfeaff', r: 6, k: 1.7, life: 0.25 }); fx.sparks({ p: b, n: 20, dir: d, cone: 20, speed: [12, 26], colors: ['#ffffff', '#cfe0ff', '#3b4656'] }); });
  },
  scales(fx, c) { // cán cân vàng hiện ra trên đầu, nghiêng hẳn một bên rồi thăng bằng và loé sáng
    const h = H(fx, c), { k, a, side } = h, tilt = (t) => 0.5 * Math.exp(-t * 4.5) * cos(t * 13), Q = (out, x, y) => { const q = fx.topPos(side); return out.set(q.x + x, q.y + 2.7 + y, q.z); }, W = 1.55, LF = { life: 0.9, out: 0.82, in: 0.03 };
    k.s({ f: (u, t, x, out) => { const v = (u * 2 - 1) * W, w = tilt(t); Q(out, cos(w) * v, sin(w) * v + 0.12 * (1 - (u * 2 - 1) ** 2)); }, w: 0.22, wf: (u) => 1.3 - abs(u * 2 - 1) * 0.7, st: 1, fr: 0, c: '#ffcf4a', c1: '#ffe9a0', h: 1.6, ...LF }); k.s({ f: (u, t, x, out) => Q(out, 0, 0.75 - u * 1.9), w: 0.3, wf: (u) => (u < 0.3 ? u * 3 : 0.7), st: 1, fr: 0, c: '#ffffff', c1: '#c98a2e', h: 1.5, ...LF });
    for (const s of [-1, 1]) { const px = (t) => cos(tilt(t)) * W * s, py = (t) => sin(tilt(t)) * W * s; for (const e of [-1, 1]) k.s({ f: (u, t, x, out) => Q(out, px(t) + e * u * 0.5, py(t) - u * 0.95), w: 0.05, wf: () => 1, c: '#ffe9a0', h: 1.6, ...LF }); k.s({ f: (u, t, x, out) => { const v = u * 2 - 1; Q(out, px(t) + v * 0.62, py(t) - 0.95 - (1 - v * v) * 0.2); }, w: 0.26, wf: (u) => sin(PI * cl(u)) ** 0.4, st: 1, fr: 0, c: '#ffb52a', c1: '#ffb52a', h: 1.6, ...LF }); k.q(s > 0 ? 'soft' : 'ball', { p: a, s: s > 0 ? 0.9 : 0.55, c: s > 0 ? '#ff5a5a' : '#8d97a8', h: s > 0 ? 2.6 : 1.2, add: s > 0 ? 0.6 : 0, b: 0.8, ...LF, u: (q, t) => { Q(q.P, px(t), py(t) - 0.82); } }); }
    k.after(0.42, () => { k.q('star4', { p: V(a.x, a.y + 3.4, a.z), fol: side, s: 2.4, life: 0.2, c: '#fff2b0', h: 2.6, add: 0.9, b: 1.2 }); k.f('ringT', { p: a, fol: side, s: 4, c: '#ffd25a', h: 1.8, r: [0.2, 1], life: 0.4 }); });
  },

  // ═════════════ THÂN
  alarm(fx, c) { // mặt đồng hồ hiện quanh con quay, kim quét một vòng, hai chuông rung bần bật
    const h = H(fx, c), { k, a, side, arc } = h, Y = -0.3;
    k.f('ringT', { p: a, fol: side, s: 4.6, c: '#ffcf5a', h: 2, life: 0.75, out: 0.7 }); for (let i = 0; i < 12; i++) { const w = i / 12 * TAU, L = i % 3 ? 0.35 : 0.7; k.s({ f: (u, t, x, out) => { const q = fx.topPos(side), rr = 2.05 - u * L; out.set(q.x + cos(w) * rr, q.y + Y, q.z + sin(w) * rr); }, w: i % 3 ? 0.1 : 0.2, wf: () => 1, c: '#fff0b8', life: 0.7, d: i * 0.02, h: 2.2 }); }
    for (const [L, sp, col] of [[1.9, 15, '#7fdcff'], [1.4, 1.6, '#ff5a4a']]) k.s({ f: (u, t, x, out) => { const q = fx.topPos(side), w = -HALF + sp * min(t, 0.42); out.set(q.x + cos(w) * L * u, q.y + 0.75, q.z + sin(w) * L * u); }, w: 0.26, wf: (u) => 1 - u * 0.7, c: col, c1: '#ffffff', life: 0.7, h: 2.4 });
    const dome = (u) => (u < 0.08 ? 1.08 : cos((u - 0.08) / 0.92 * HALF) ** 0.5 + 0.04); for (const s of [-1, 1]) { h.body((t, x, p) => { const q = fx.topPos(side); p.set(q.x + s * 0.95 + sin(t * 95) * 0.09, q.y + 2.0 + abs(sin(t * 60)) * 0.08, q.z); }, 0.75, 1.15, dome, '#ffc53d', { c1: '#fff0b0', life: 0.65, out: 0.8, h: 1.5 }); for (let i = 0; i < 2; i++) k.q('ringB', { p: V(a.x + s * 0.95, a.y + 2.0, a.z), s: 2.2, s0: 0.5, d: 0.1 + i * 0.16, life: 0.26, c: '#ffe08a', h: 1.6, add: 0.7, rot: i * 2, b: 0.2 }); }
  },
  suction(fx, c) { // giác hút: ba vòng cao su co vào chân mình, hai vòi tím kéo đối thủ lại
    const h = H(fx, c), { k, a, b, d, n, side } = h;
    for (let i = 0; i < 3; i++) k.f('ringT', { p: a, fol: side, s: 5.4, s0: 1, s1: 0.28, e: 'io', d: i * 0.1, life: 0.42, c: i % 2 ? '#ff9ae0' : '#a040f0', h: 2.4, add: 0.7 }); k.f('soft', { p: a, fol: side, s: 3.4, c: '#7a1ec0', h: 1.8, life: 0.55 });
    for (const s of [-1, 1]) { const at = (u, t, out) => { const q = fx.topPos(side), f = fx.topPos(h.foe), e = E.out(cl(t / 0.14)); out.lerpVectors(q, f, u * e * 1.25).addScaledVector(n, s * (0.25 + sin(u * PI) * 0.75 - u * u * 0.5) + sin(u * 9 + t * 16) * 0.14); out.y += 0.55 + sin(u * PI) * 0.5 - u * 0.25; return out; }; k.s({ f: (u, t, x, out) => at(u, t, out), w: 0.46, wf: (u) => 1 - u * 0.62, st: 1, fr: 0, c: '#7a22c4', c1: '#e07aff', life: 0.55, out: 0.7, in: 0.03, h: 1.4 }); for (let i = 0; i < 4; i++) k.q('ringT', { p: a, s: 0.32 - i * 0.03, life: 0.55, out: 0.7, c: '#ffc8f0', h: 1.8, b: 0.9, u: (q, t) => { at(0.25 + i * 0.2, t, q.P); q.P.y += 0.14; } }); }
    fx.sparks({ p: b, n: 6, dir: d.clone().multiplyScalar(-1), cone: 25, speed: [5, 10], colors: VIO });
  },

  // ═════════════ TUYỆT KỸ
  'combo-burst'(fx, c) { // hai ngôi sao lao vào nhau trên đầu, sân tối lại một nhịp, rồi nổ thành hoa sáu cánh vàng với cột sáng và vành trống đồng
    const h = H(fx, c), { k, a, side, dir, r, arc } = h, C = fx.color?.(side), hex = (x, f) => (x?.getStyle ? '#' + x.getHexString() : f), mid = hex(C?.mid, '#ffb03a'), core = hex(C?.core, '#fff2c0'), P = V(), T = 0.16, hub = (out) => { const q = fx.topPos(side); return out.set(q.x, q.y + 1.5, q.z); };
    fx.dim(0.55, 0.45); fx.slow?.(0.4, 0.14);
    for (const s of [-1, 1]) { const at = (x, out) => { const e = E.in(cl(x)), w = (1 - e) * 2.4 + (s > 0 ? 0 : PI), rr = (1 - e) * 3.6; hub(P); return out.set(P.x + cos(w) * rr, P.y + (1 - e) * 0.9, P.z + sin(w) * rr * 0.75); }; k.q('star4', { p: a, s: 1.7, life: T, in: 0.02, out: 0.95, c: s > 0 ? '#ffd23f' : mid, h: 3, add: 0.8, b: 1.4, spin: 18, u: (q, t, x) => at(x, q.P) }); k.s({ f: (u, t, x, out) => at(x - (1 - u) * 0.5, out), w: 0.6, wf: (u) => u, c: s > 0 ? '#ffb01e' : mid, c1: '#ffffff', life: T * 1.15, h: 2.8 }); }
    k.after(T, () => {
      const p = V(a.x, a.y + 1.5, a.z); fx.stop?.(0.05); fx.radial?.(0.45, 0.22, p); fx.shake(0.17, 0.28); fx.light(p, { color: '#ffd27a', r: 9, k: 2.4, life: 0.5 }); fx.wave(a, { k: 1.4, r: 7 });
      k.q('burst', { p, fol: side, s: 4.6, life: 0.12, in: 0, c: '#fff6d0', h: 2.2, add: 0.5, s0: 0.5, b: 1 }); k.f('dongson', { p: a, fol: side, s: 7.4, s0: 0.3, e: 'out5', c: '#ffc53d', h: 1.9, life: 0.95, out: 0.55, spin: -1.6, add: 0.6 });
      for (let i = 0; i < 6; i++) { const w = i / 6 * TAU + 0.26; for (let j = 0; j < 2; j++) k.s({ f: (u, t, x, out) => { const e = E.out(cl(x * 1.5)), q = fx.topPos(side), rr = 0.95 + u * (2.5 - j * 0.7) * e, v = w + (u * u * 0.6 + t * 1.3) * (j ? -1 : 1); out.set(q.x + cos(v) * rr, q.y + 0.2 + sin(u * PI * 0.85) * (1.35 + j * 0.5), q.z + sin(v) * rr); }, w: j ? 0.24 : 0.7, wf: (u) => sin(PI * cl(u * 0.94 + 0.04)) ** 0.8, c: j ? core : mid, c1: j ? '#ffffff' : '#ffd23f', life: 0.55 + j * 0.08, h: 2.6, out: 0.5, in: 0.02 }); }
      for (let i = 0; i < 4; i++) { const w = i / 4 * TAU + 0.4, x = cos(w) * 1.5, z = sin(w) * 1.5; h.ln(V(a.x + x, a.y - 0.5, a.z + z), V(a.x + x, a.y + 6.5, a.z + z), 0.34, '#ffcf5a', { life: 0.42, d: i * 0.02, hd: (q) => cl(q * 3), tl: (q) => sm(0.25, 1, q), h: 2.2 }); }
      for (let i = 0; i < 16; i++) { const w = i / 16 * TAU + r(0.2); k.q(i % 3 ? 'coin' : 'star4', { p, s: i % 3 ? r(0.22, 0.4) : r(0.5, 0.9), tum: i % 3 ? 14 : 0, v: V(cos(w) * r(5, 9), r(3, 9), sin(w) * r(5, 9)), g: 15, dr: 1.4, life: r(0.55, 0.85), out: 0.6, c: i % 3 ? '#ffd98a' : core, h: i % 3 ? 1.2 : 2.6, add: i % 3 ? 0 : 0.8, gl: 1 }); }
      fx.sparks({ p, n: 32, dir: UP, cone: 85, speed: [9, 22], colors: ['#ffffff', '#ffd23f', mid] }); fx.ring(a, { r0: 0.9, r1: 5.6, color: '#ffe08a', life: 0.42, width: 0.34 });
    });
  },
};
/** [tên trong audio/manifest.json, âm lượng, tốc độ] */
const sfx = {
  honeycoal: ['el_fire', 0.45, 1.25], firework: ['burst', 0.75, 1.25], 'sky-lantern': ['heal', 0.5, 0.75], 'torch-rite': ['el_fire', 0.65, 0.7], 'storm-eye': ['el_thunder', 0.6, 1.2], breaker: ['ui_snap', 1, 0.65], glider: ['el_wind', 0.65, 1.15], chime: ['metal_ring', 0.4, 1.75], 'needle-storm': ['rim_scrape', 0.65, 1.7],
  pestle: ['clash_heavy', 0.55, 0.7], buffalo: ['beast_tiger', 0.35, 0.65], 'chain-ball': ['clash_heavy', 0.5, 1.05], 'soul-hook': ['el_shadow', 0.55, 1.4], 'shadow-twin': ['el_shadow', 0.5, 0.95], web: ['el_shadow', 0.4, 1.7], ledger: ['ui_buy', 0.75, 0.85], 'banh-mi': ['ui_snap', 0.65, 0.85], pho: ['heal', 0.6, 0.95],
  'horn-call': ['beast_dragon', 0.6, 1.5], clapper: ['ui_click', 1, 0.62], flywheel: ['grind', 0.6, 0.75], 'sword-cut': ['el_wind', 0.6, 1.45], 'lone-sword': ['clash_crit', 0.75, 0.75], scales: ['metal_ring', 0.5, 1.2], alarm: ['metal_ring', 0.6, 1.5], suction: ['wobble', 0.45, 1.4], 'combo-burst': ['ult_charge', 0.8, 1.35],
};
export default { build, sig: SIG, sfx };
