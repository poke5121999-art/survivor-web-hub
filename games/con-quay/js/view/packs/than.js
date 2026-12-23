// Mô hình và hiệu ứng gói than: 9 đĩa, 7 khớp, 8 mũi, 8 bệ phóng. Mỗi dòng một đồ vật, mỗi bậc đổi hẳn viền hình. Khuôn: docs/PACKS.md, docs/VIEW.md
import { THREE, plate, sector, arcPts, cyl, box, ball, gem, torus, tube, horn, polar, lathe, seeded, DEG, TAU } from '../kit.js';
import { toCreasedNormals } from '../../../vendor/BufferGeometryUtils.js';
import { kit, V, R, E, sm, mix, cl, floorY } from '../sigkit.js';

// ── Hình học thuần
const rev = (prof, seg = 36, crease = 32) => toCreasedNormals(lathe(prof, seg), crease * DEG);
const smooth = (pts, n = 40, closed = true) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'centripetal').getPoints(n).slice(0, closed ? n : n + 1).map((p) => [p.x, p.z]);
const bi = (half) => [...half, ...half.filter(([x]) => Math.abs(x) > 1e-4).reverse().map(([x, z]) => [-x, z])];
const circ = (r, n = 40, cx = 0, cz = 0) => Array.from({ length: n }, (_, i) => { const [x, z] = polar(r, i / n * TAU); return [x + cx, z + cz]; });
const wavy = (r, amp, k, n = 72, pow = 1) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return polar(r + amp * Math.abs(Math.cos(a * k / 2)) ** pow, a); });
const gear = (n, r0, r1, { duty = 0.4, slope = 0.12, skew = 0 } = {}) => {
  const o = [], p = TAU / n;
  for (let i = 0; i < n; i++) { const a = i * p; o.push(polar(r0, a), polar(r0, a + p * (1 - duty - slope * 2)), polar(r1, a + p * (1 - duty - slope + skew)), polar(r1, a + p * (1 - slope + skew))); }
  return o;
};
const taper = (w, p = 1) => (t) => Math.max(0.0015, w * (1 - t) ** p);
const leaf = (w, tip = 0.002) => (t) => Math.max(tip, w * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.18)) ** 0.9);
const K = (w) => () => w;
/** Khối phồng từ một viền kín. */
function puff(pts, { y = 0, h = 0.1, c = [0, 0], rings = 5, skirt = 0.02, pow = 0.8 } = {}) {
  const n = pts.length, pos = [], idx = []; let ar = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; ar += a[0] * b[1] - b[0] * a[1]; }
  const loop = (s, yy) => pts.forEach(([x, z]) => pos.push(c[0] + (x - c[0]) * s, yy, c[1] + (z - c[1]) * s)), F = (a, b, d) => (ar > 0 ? idx.push(a, d, b) : idx.push(a, b, d));
  loop(1, y - skirt); for (let k = 0; k < rings; k++) { const t = k / rings * Math.PI / 2; loop(Math.cos(t), y + h * Math.sin(t) ** pow); }
  pos.push(c[0], y + h, c[1]);
  for (let k = 0; k < rings; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; F(a, b, a + n); F(b, b + n, a + n); }
  for (let i = 0; i < n; i++) F(rings * n + i, rings * n + (i + 1) % n, (rings + 1) * n);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const at3 = (r, a, y) => { const [x, z] = polar(r, a); return [x, y, z]; };
const each = (n, f) => { for (let i = 0; i < n; i++) f(i / n * TAU, i); };
const coil = (r, y0, y1, turns, n = 12) => Array.from({ length: Math.round(turns * n) + 1 }, (_, i) => at3(typeof r === 'function' ? r(i / (turns * n)) : r, i / n * TAU, y0 + (y1 - y0) * i / (turns * n)));
/** Thanh tròn nối hai điểm bất kỳ. */
const rod = (a, b, r0, r1 = r0, seg = 8) => {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); const m = A.addScaledVector(d, 0.5); return g.translate(m.x, m.y, m.z);
};
/** Con quay tí hon trên bệ phóng. */
function miniTop(b, at, s, main) {
  const A = (m, g, c) => b.add(m, g, c, { scale: s, at });
  A('gloss', plate(gear(6, 0.68, 1, { duty: 0.3, slope: 0.1, skew: 0.18 }), { y: -0.12, h: 0.3, bevel: 0.05, seg: 1 }), main);
  A('metal', rev([[0, -0.75], [0.1, -0.68], [0.16, -0.45], [0.6, -0.28], [0.6, -0.14], [0, -0.14]], 12), '#aeb9c8'); A('metal', rev([[0.46, 0.16], [0.42, 0.3], [0, 0.36]], 10), '#ffd070');
}
/** Ngọn lửa đặc: lõi vàng bọc trong lưỡi cam. */
const flame = (b, a, m, z, w, o = {}) => { b.add('glow', horn([a, m, z], leaf(w), leaf(w * 0.7), 4, 4), o.c || '#ff5a12', { k: o.k || 1.25, spin: o.spin }); };

// ───────────────────────────────── ĐĨA (y -0.32 .. -0.13, r <= 0.78)
const DISKS = {
  'mam-ngu-qua'(b, t) {
    // Mâm bồng: mâm đồng, mâm đỏ có chuối, mâm cánh hoa đầy quả, rồi đài sen vàng hai tầng
    const G = t > 2, rim = t === 0 ? circ(0.62, 40) : t === 1 ? circ(0.74, 44) : wavy(0.68, 0.1, 9, 90, 0.6);
    if (G) { each(12, (a) => b.add('gloss', horn([at3(0.5, a, -0.29), at3(0.68, a, -0.28), at3(0.78, a, -0.2)], leaf(0.13), leaf(0.02), 4, 5), '#e0206a', { to: '#ffb0c8', axis: 'r' })); b.add('metal', plate(circ(0.62, 40), { y: -0.3, h: 0.06, bevel: 0.02, seg: 1 }), '#ffc53d'); b.add('metal', plate(circ(0.3, 28), { y: -0.25, h: 0.075, bevel: 0.02, seg: 1 }), '#ffd96a'); } else b.add(t ? 'gloss' : 'metal', plate(rim, { y: -0.31, h: 0.06, bevel: 0.02, seg: 1 }), ['#c98a3c', '#c81420', '#7a0c1c'][t]);
    b.add('metal', torus(G ? 0.6 : t ? 0.66 : 0.58, 0.02, 5, 44), t ? '#ffc53d' : '#ffe0a0', { at: [0, -0.243, 0] }); b.add('metal', rev([[0.2, -0.32], [0.2, -0.25], [0, -0.25]], 20), '#7a4a1c');
    const r = [0.38, 0.5, 0.47, 0.455][t], z = [0.14, 0.125, 0.125, 0.115][t];
    each(5, (a, i) => { b.add('gloss', ball(z, t > 2 ? 9 : 10, t > 2 ? 6 : 7), ['#2fae3a', '#ff8a14', '#e0213a', '#7a35c8', '#ffcf24'][i], { scale: [1, 0.68, 1], at: at3(r, a, -0.2) }); for (const d of [-1, 1]) b.add('gloss', horn([at3(r, a, -0.115), at3(r + 0.05 * d, a + 0.12, -0.108), at3(r + 0.1 * d, a + 0.2, -0.125)], leaf(0.034), leaf(0.006), 4, 4), '#3fc43a'); });
    if (t === 1 || t === 2) for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.3; b.add('gloss', horn([[-0.2, -0.2, Math.sin(a) * 0.1], [0, -0.14, Math.sin(a) * 0.24], [0.2, -0.19, Math.sin(a) * 0.3]], (u) => 0.038 * Math.sin(Math.PI * (0.12 + u * 0.8)) ** 0.5, K(0.034), 6, 6), '#ffd21e', { to: '#a8c820', axis: 'x' }); }
    if (t === 2) each(10, (a, i) => b.add('gloss', ball(0.06, 7, 5), i % 2 ? '#ff5a2a' : '#c8e03a', { scale: [1, 0.8, 1], at: at3(0.62, a + 0.3, -0.215) }));
    if (G) { b.add('gloss', ball(0.15, 12, 8), '#ff2a7a', { scale: [1, 0.5, 1], at: [0, -0.165, 0] }); each(8, (a, i) => b.add('gloss', horn([at3(0.1, a, -0.13), at3(0.17, a, -0.125), at3(0.25, a, -0.15)], leaf(0.04), leaf(0.01), 3, 4), '#a8f05a')); each(5, (a) => { b.add('gloss', cyl(0.026, 0.02, 0.08, 6), '#e0141e', { at: at3(0.55, a + 0.63, -0.2) }); b.add('glow', horn([at3(0.55, a + 0.63, -0.165), at3(0.555, a + 0.63, -0.13), at3(0.56, a + 0.65, -0.1)], leaf(0.03), leaf(0.03), 4, 5), '#ffd050', { k: 1.7 }); }); }
  },
  'vong-quay'(b, t) {
    // Vòng quay trúng thưởng: số múi, đèn viền và vành bậc hai tăng dần; kim đỏ đứng yên
    const N = [6, 8, 12, 16][t], P = [['#e3283a', '#f6f0e0'], ['#e3283a', '#ffc21e', '#1f8ce6', '#22b45a'], ['#e3283a', '#ffc21e', '#1f8ce6', '#22b45a', '#8a3ae0', '#ff7a1a'], ['#d01040', '#ffd23a', '#0f5fe0', '#ffd23a']][t], s = b.sub(), w = TAU / N, r1 = [0.7, 0.66, 0.58, 0.56][t];
    b.add('metal', rev([[0.2, -0.32], [r1 + 0.02, -0.32], [r1 + 0.05, -0.29], [r1 + 0.05, -0.2], [r1 + 0.01, -0.18], [r1, -0.24]], 40), ['#8b97a8', '#2f64c8', '#c8871e', '#ffc53d'][t]);
    each(N, (a, i) => { s.add('gloss', sector(0.16, r1 - 0.01, 0.01, w - 0.01, { y: -0.24, h: 0.05, bevel: t > 1 ? 0 : 0.008, seg: 1, n: t > 1 ? 3 : 5 }), P[i % P.length], { spin: a }); s.add('metal', cyl(0.016, 0.014, 0.05, 5), '#f2f6fb', { at: at3(r1 - 0.05, a, -0.17) }); });
    s.add('metal', rev([[0.17, -0.2], [0.16, -0.16], [0.08, -0.14], [0, -0.14]], 24), t > 1 ? '#ffc53d' : '#dfe6ee');
    if (t >= 2) { s.add('gloss', plate(gear(t === 2 ? 5 : 8, 0.13, 0.31, { duty: 0.02, slope: 0.48 }), { y: -0.19, h: 0.03, bevel: 0.01, seg: 1 }), '#fff4d0'); s.add('metal', plate(gear(t === 2 ? 5 : 8, 0.09, 0.24, { duty: 0.02, slope: 0.48 }), { y: -0.16, h: 0.02, bevel: 0.006, seg: 1 }), '#ffb51e'); }
    if (t === 1) each(8, (a) => b.add('gloss', plate(circ(0.07, 12, 0.7), { y: -0.3, h: 0.08, bevel: 0.02, seg: 1 }), '#ffc21e', { spin: a + 0.39 })); if (t === 2) b.add('gloss', plate(wavy(0.62, 0.14, 12, 72, 0.7), { y: -0.31, h: 0.07, bevel: 0.02, seg: 1 }), '#c8141e');
    if (t >= 1) each([0, 8, 12, 8][t], (a, i) => b.add('glow', ball(0.032, 6, 5), i % 2 ? '#ffe28a' : '#fff6d0', { k: 1.5, at: at3([0, 0.72, 0.7, 0.62][t], a + (t === 1 ? 0.39 : t > 2 ? 0.59 : 0), t > 2 ? -0.18 : -0.205) }));
    if (t >= 3) { b.add('metal', plate(gear(8, 0.6, 0.785, { duty: 0.02, slope: 0.42 }), { y: -0.31, h: 0.09, bevel: 0.02, seg: 1 }), '#ffc53d'); b.add('metal', plate(gear(8, 0.6, 0.72, { duty: 0.02, slope: 0.42 }), { y: -0.29, h: 0.09, bevel: 0.02, seg: 1 }), '#d01040', { spin: 0.39 }); s.add('metal', gem(0.08), '#7ff0ff', { at: [0, -0.14, 0], scale: [1, 0.6, 1] }); }
    for (let i = 0; i < (t > 2 ? 3 : 1); i++) b.add('gloss', plate([[r1 + 0.07, -0.085], [r1 + 0.07, 0.085], [r1 - 0.2, 0]], { y: -0.165, h: 0.035, bevel: 0.01, seg: 1 }), t > 2 ? '#7ff0ff' : '#ff1a2a', { spin: 0.6 + i * TAU / 3 });
    b.anim((q) => { s.group.rotation.y = -q * 1.3; });
  },
  'vanh-xe-dap'(b, t) {
    // Vành rỗng: nan thưa, nan chéo dày, ba đùi carbon, rồi tuabin năm cánh có vây
    const ty = '#15181d', rim = ['#c9d2dc', '#23c79a', '#1c2630', '#10d0a4'][t];
    b.add('matte', torus(0.735, [0.03, 0.026, 0.03, 0.034][t], 7, 60), ty, { at: [0, -0.23, 0] });
    b.add('metal', rev([[0.66 - t * 0.02, -0.255], [0.71, -0.26], [0.71, -0.2], [0.66 - t * 0.02, -0.205], [0.66 - t * 0.02, -0.255]], 60), rim);
    b.add('metal', rev([[0.1, -0.31], [0.11, -0.28], [0.06, -0.24], [0.06, -0.21], [0.11, -0.17], [0.1, -0.14], [0, -0.14]], 20), t > 1 ? '#ffc53d' : '#e6edf4');
    if (t < 2) { const n = t ? 24 : 10; each(n, (a, i) => b.add('metal', rod(at3(0.09, a + (t ? (i % 2 ? 0.9 : -0.9) : 0), i % 2 ? -0.29 : -0.16), at3(0.67, a, -0.23), t ? 0.0085 : 0.011, undefined, 5), t ? '#ffffff' : '#dfe7ef')); }
    if (t === 0) for (const a of [0.4, 3.5]) b.add('gloss', box(0.05, 0.03, 0.14, 0.01), '#ff8a14', { at: [0.53, -0.21, 0], spin: a });
    if (t === 1) each(3, (a) => b.add('glow', sector(0.655, 0.685, 0, 0.7, { y: -0.2, h: 0.012, bevel: 0, n: 8 }), '#7dffda', { k: 1.2, spin: a }));
    if (t === 2) { each(3, (a) => { b.add('gloss', plate(smooth([[0.06, -0.075], [0.3, -0.05], [0.52, -0.075], [0.67, -0.17], [0.67, 0.17], [0.52, 0.075], [0.3, 0.05], [0.06, 0.075]], 26), { y: -0.27, h: 0.09, bevel: 0.025, seg: 1 }), '#10161e', { spin: a }); b.add('glow', plate([[0.16, -0.013], [0.62, -0.03], [0.62, 0.03], [0.16, 0.013]], { y: -0.182, h: 0.008, bevel: 0 }), '#29f0b8', { k: 1.3, spin: a }); }); }
    if (t === 3) { each(5, (a) => { const o = []; for (let i = 0; i <= 8; i++) o.push(polar(0.08 + 0.6 * i / 8, i * 0.1)); for (let i = 8; i >= 0; i--) o.push(polar(0.08 + 0.6 * i / 8, i * 0.1 + 0.6 - i * 0.022)); b.add('metal', plate(o, { y: -0.26, h: 0.055, bevel: 0.016, seg: 1 }), '#e8fff8', { spin: a, to: '#12c79c', axis: 'r' }); b.add('metal', horn([at3(0.72, a, -0.23), at3(0.77, a + 0.16, -0.2), at3(0.775, a + 0.36, -0.15)], taper(0.045, 0.7), taper(0.03, 0.7), 6, 6), '#ffc53d'); }); b.add('glow', torus(0.655, 0.013, 5, 56), '#7dffe0', { k: 1.6, at: [0, -0.2, 0] }); }
  },
  'chao-gang'(b, t) {
    // Chảo gang: bậc sau lửa liếm ra khỏi mép, nhiều topping, bậc cuối là vương miện lửa
    const r = [0.7, 0.62, 0.6, 0.5][t], fc = t > 2 ? ['#1f7aff', '#bff4ff'] : ['#ff5a12', '#ffd23a'];
    b.add('matte', rev([[0, -0.32], [r * 0.6, -0.32], [r * 0.92, -0.24], [r, -0.155], [r - 0.035, -0.145], [r * 0.86, -0.22]], 36), ['#2b2d33', '#2b2d33', '#8a2a14', '#ffb52e'][t]);
    b.add('metal', torus(r - 0.012, 0.014, 4, 36), ['#6a6f7a', '#c86a2a', '#ffb04a', '#ffc53d'][t], { at: [0, -0.148, 0] });
    b.add('gloss', rev([[r * 0.88, -0.205], [0, -0.2]], 36), t > 2 ? '#ff7a10' : '#e8a01e'); if (t >= 2) b.add('glow', rev([[r * 0.86, -0.196], [r * 0.7, -0.193]], 36), '#ff6a14', { k: 1.1 });
    const Q = seeded(5); for (let i = 0; i < 10; i++) b.add('gloss', ball(0.02 + Q() * 0.025, 6, 4), '#ffe48a', { scale: [1, 0.6, 1], at: at3(Q() * r * 0.75, Q() * TAU, -0.196) });
    if (t === 0) for (const a of [0, Math.PI]) b.add('matte', torus(0.075, 0.022, 6, 14), '#2b2d33', { at: [0.705, -0.17, 0], spin: a, scale: [0.9, 1, 1.4] });
    if (t >= 1) { const n = [0, 7, 10, 11][t]; each(n, (a, i) => { const L = t > 2 ? 0.28 : i % 2 ? 0.17 : 0.11, w = t > 2 ? 0.085 : 0.062; flame(b, at3(r - 0.05, a, -0.29), at3(r + L * 0.55, a + 0.05, -0.27), at3(r + L, a + 0.2, -0.17), w, { c: fc[0] }); flame(b, at3(r - 0.03, a, -0.25), at3(r + L * 0.35, a + 0.04, -0.215), at3(r + L * 0.7, a + 0.14, -0.15), w * 0.5, { c: fc[1], k: 1.4 }); }); }
    if (t >= 1) for (let i = 0; i < 2 + t; i++) { const a = i * 2.3; b.add('gloss', horn([at3(0.16, a, -0.185), at3(0.27, a + 0.35, -0.165), at3(0.3, a + 0.95, -0.185)], leaf(0.033), leaf(0.028), 6, 5), '#e8141c'); b.add('gloss', ball(0.02, 6, 5), '#3fc43a', { at: at3(0.16, a, -0.18) }); }
    if (t >= 2) for (let i = 0; i < 3; i++) b.add('gloss', torus(0.075, 0.034, 6, 10, 4.4), '#ff9a5a', { at: at3(0.36, i * 2.1 + 1.1, -0.175) });
    if (t >= 3) { b.add('glow', horn([[0.02, -0.19, 0], [0.12, -0.13, 0.05], [0.05, -0.11, 0.16], [-0.1, -0.12, 0.1], [-0.12, -0.12, -0.08]], taper(0.06, 0.6), taper(0.04, 0.6), 12, 6), '#fff0a0', { k: 1.5 }); }
  },
  'bap-benh'(b, t) {
    // Bập bênh: hai đầu, hai đầu có nệm lò xo, bốn đầu chữ thập, sáu đầu xoè sao
    const arms = [2, 2, 4, 6][t], wood = ['#b9773a', '#e8332a', '#1f7fe0', '#ffc53d'][t], mat = t > 2 ? 'metal' : t ? 'gloss' : 'matte', r = 0.76;
    b.add('metal', rev([[0.1, -0.32], [t ? 0.42 : 0.3, -0.32], [t ? 0.44 : 0.32, -0.3], [t ? 0.36 : 0.24, -0.27], [0.12, -0.25], [0.1, -0.16], [0, -0.16]], 28), ['#5a6472', '#3a4352', '#2b3340', '#3b2a6a'][t]);
    if (t) b.add('metal', torus(0.4, 0.016, 5, 36), b.trim, { at: [0, -0.292, 0] });
    each(arms, (a, i) => {
      const o = { spin: a }, w = arms > 4 ? 0.075 : 0.1;
      b.add(mat, plate([[0, -w], [0.5, -w], [r - 0.02, -w * 0.82], [r - 0.02, w * 0.82], [0.5, w], [0, w]], { y: -0.225, h: 0.045, bevel: 0.012, seg: 1 }), i % 2 && t === 2 ? '#ffb51e' : wood, o);
      if (t < 3) b.add('gloss', plate(circ(arms > 4 ? 0.09 : t ? 0.145 : 0.11, 16, r - (t ? 0.145 : 0.12)), { y: -0.185, h: 0.035, bevel: 0.012, seg: 1 }), t ? '#ffd21e' : '#7a4a22', o);
      b.add('metal', tube([[0.5, -0.185, -0.075], [0.485, -0.125, -0.07], [0.485, -0.125, 0.07], [0.5, -0.185, 0.075]], 0.014, 12, 6), t ? '#f4f8fc' : '#8a95a5', o);
      if (t === 1) b.add('matte', torus(0.085, 0.032, 6, 18), '#1b1e25', { at: [r - 0.145, -0.27, 0], ...o });
      if (t === 2) b.add('metal', tube(coil(0.075, -0.318, -0.225, 2.5, 10), 0.015, 26, 4), '#dfe7ef', { at: [r - 0.13, 0, 0], ...o });
      if (t === 3) { b.add('gloss', plate([[0.56, -0.1], [0.775, 0], [0.56, 0.1]], { y: -0.19, h: 0.05, bevel: 0.015, seg: 1 }), i % 2 ? '#b03aff' : '#e3182a', o); b.add('glow', horn([[0.6, -0.27, 0], [0.69, -0.285, 0], [0.775, -0.3, 0]], leaf(0.055), leaf(0.03), 5, 6), '#7ff0ff', { k: 1.5, ...o }); }
    });
    b.add('metal', cyl(0.09, 0.075, 0.05, 6), b.trim, { at: [0, -0.155, 0] }); if (!t) b.add('matte', box(0.8, 0.012, 0.02), '#7a4a22', { at: [0, -0.176, 0] });
  },
  'ngua-go-quay'(b, t) {
    // Đu quay ngựa: ba, bốn, năm, sáu con; gỗ mộc, sơn son, sắt, rồi sắt phun lửa
    const n = [3, 4, 5, 6][t], hc = ['#d9a05a', '#fff2e0', '#8a96a8', '#4a4f5e'][t], mc = ['#7a4a22', '#e0202e', '#2b3340', '#ff6a14'][t], m = t > 1 ? 'metal' : 'gloss', s = b.sub(), S = [1.95, 1.75, 1.6, 1.42][t];
    b.add(t > 1 ? 'metal' : 'gloss', plate(t === 0 ? circ(0.66, 32) : t === 1 ? wavy(0.66, 0.08, 12, 72, 1) : t === 2 ? gear(14, 0.66, 0.74, { duty: 0.4 }) : gear(12, 0.62, 0.78, { duty: 0.05, slope: 0.3, skew: 0.25 }), { y: -0.32, h: 0.045, bevel: 0.012, seg: 1 }), ['#8a5a2c', '#b8141e', '#4a5464', '#c23a10'][t]);
    b.add('metal', torus(0.6, 0.012, 4, 32), b.trim, { at: [0, -0.275, 0] });
    b.add('gloss', cyl(0.1, 0.1, 0.12, 12), t > 1 ? '#3a4352' : '#ffe0a0', { at: [0, -0.22, 0] });
    for (let i = 0; i < 12; i++) b.add('gloss', sector(0.02, 0.2, 0, TAU / 12, { y: -0.16, h: 0.022, bevel: 0, n: 2 }), i % 2 ? '#fff4dc' : ['#c8863c', '#e0202e', '#5a6678', '#e8480c'][t], { spin: i * TAU / 12 });
    b.add('metal', ball(0.05, 10, 7), b.trim, { at: [0, -0.135, 0], scale: [1, 0.7, 1] });
    each(n, (a) => {
      const A = (mt, g, c, k) => { g.scale(S, Math.min(1.12, S * 0.72), S); g.translate(0.5, -0.21, 0); s.add(mt, g, c, { spin: a, k }); };
      A(m, ball(0.062, 7, 5).scale(0.85, 0.75, 1.75), hc); // thân dọc theo tiếp tuyến, đầu về phía -z
      A(m, horn([[0, 0.01, -0.07], [0, 0.055, -0.125], [0, 0.07, -0.155]], (u) => 0.036 - u * 0.012, (u) => 0.042 - u * 0.012, 3, 5), hc); A(m, horn([[0, 0.075, -0.135], [0, 0.066, -0.18], [0, 0.04, -0.22]], taper(0.034, 0.35), taper(0.034, 0.35), 3, 5), hc);
      for (const [z, d] of [[-0.075, -1], [0.075, 1]]) for (const x of [-0.03, 0.03]) A(m, horn([[x, -0.02, z], [x, -0.055, z + d * 0.045], [x, -0.068, z + d * 0.1]], K(0.015), K(0.015), 2, 4), hc);
      A(t > 2 ? 'glow' : 'gloss', horn([[0, 0.085, -0.13], [0, 0.07, -0.07], [0, 0.05, t > 2 ? 0.02 : -0.04]], leaf(0.018), leaf(0.034), 4, 4), mc, t > 2 ? 1.4 : 1); A(t > 2 ? 'glow' : 'gloss', horn([[0, 0.02, 0.1], [0, 0.035, 0.16], [0, -0.01, t > 2 ? 0.25 : 0.2]], leaf(0.026), leaf(0.026), 4, 4), mc, t > 2 ? 1.4 : 1);
      if (t) A('gloss', ball(0.05, 6, 4).scale(1.15, 0.5, 0.9).translate(0, 0.036, 0), t > 1 ? '#c8161c' : '#ffc53d'); if (t < 2) A('metal', cyl(0.009, 0.009, 0.12, 5).translate(0, 0.02, 0), '#ffd45c');
      if (t > 2) A('glow', horn([[0, 0.035, -0.22], [0.02, 0.02, -0.27], [0.05, -0.0, -0.33]], (u) => 0.012 + u * 0.02, (u) => 0.012 + u * 0.02, 3, 4), '#ffd23a', 1.6);
    });
    b.anim((q) => { s.group.rotation.y = q * 0.9; s.group.position.y = 0.006 * Math.sin(q * 6); });
  },
  'ca-duoi'(b, t) {
    // Cá đuối: vây tròn nhỏ, vây nhọn, hai đuôi, rồi cá chúa có sừng và ba đuôi
    const c0 = ['#8a6236', '#1f7a2a', '#0a4a50', '#220c4a'][t], c1 = ['#c8a066', '#5ac02a', '#12a08a', '#5a1ab0'][t], gl = ['#ffe8a8', '#e0ff3a', '#6affe0', '#b6ff3a'][t], w = [0.58, 0.68, 0.72, 0.75][t];
    const half = [[[0, 0.42], [0.22, 0.36], [w, 0.02], [0.36, -0.26], [0, -0.34]], [[0, 0.44], [0.2, 0.38], [w, 0.12], [0.46, -0.16], [0.18, -0.32], [0, -0.36]], [[0, 0.44], [0.2, 0.4], [w, 0.2], [0.55, -0.04], [0.42, -0.14], [0.34, -0.3], [0.16, -0.3], [0, -0.4]], [[0, 0.36], [0.12, 0.4], [0.3, 0.34], [w, 0.26], [0.6, 0.02], [0.48, -0.06], [0.42, -0.24], [0.24, -0.24], [0.14, -0.38], [0, -0.42]]][t];
    const o = smooth(bi(half), 54); b.add('gloss', puff(o, { y: -0.275, h: 0.12, c: [0, 0.04], pow: 1.25, skirt: 0.03 }), c0, { to: c1, axis: 'y' });
    b.add('glow', tube(o.map(([x, z]) => [x * 1.005, -0.283, z * 1.005]), 0.009, 54, 4, true), gl, { k: t ? 1.2 : 0.5 });
    for (const s of [-1, 1]) { b.add('gloss', ball(0.036, 9, 7), '#fff6d8', { at: [0.085 * s, -0.172, 0.23] }); b.add('gloss', ball(0.02, 7, 5), '#12161a', { at: [0.09 * s, -0.146, 0.245] }); for (let i = 0; i < 2 + t; i++) b.add(t ? 'glow' : 'gloss', ball([0.03, 0.046, 0.04, 0.042][t] - i * 0.004, 8, 5), gl, { k: t ? 1.15 : 0.9, scale: [1, 0.4, 1], at: [(0.17 + i * 0.1) * s, -0.198 - i * 0.015, 0.1 - i * 0.035] }); }
    b.add('gloss', horn([[0, -0.15, 0.12], [0, -0.145, -0.1], [0, -0.2, -0.36]], leaf(0.05), leaf(0.022), 8, 6), c1);
    const T = [1, 1, 2, 3][t]; for (let i = 0; i < T; i++) { const m = (i - (T - 1) / 2) * 0.55, e = t ? 0.75 : 0.62, sg = T === 2 ? (i ? 1 : -1) : i === 2 ? -1 : 1, L = i === 1 && T === 3 ? 0.5 : 1.7; const P = Array.from({ length: 7 }, (_, j) => { const u = j / 6, a = -Math.PI / 2 + m * 0.5 + sg * (T === 3 && i === 1 ? 0 : 1) * u * L * -1; return at3(mix(0.3, e, Math.min(1, u * 1.7)), a, -0.24 + 0.03 * Math.sin(u * 6)); }); b.add('gloss', horn(P, (u) => 0.045 * (1 - u) + 0.012, (u) => 0.04 * (1 - u) + 0.012, 20, 6), c0); if (t) for (let j = 3; j < 7; j++) b.add('metal', new THREE.ConeGeometry(0.022, 0.075, 5), '#f4ffd8', { at: [P[j][0], P[j][1] + 0.04, P[j][2]] }); b.add('glow', gem(0.035 + t * 0.005), gl, { k: 1.4, at: P[6] }); }
    if (t === 3) { for (const s of [-1, 1]) b.add('gloss', horn([[0.11 * s, -0.23, 0.36], [0.17 * s, -0.22, 0.52], [0.08 * s, -0.2, 0.64]], taper(0.045, 0.5), taper(0.03, 0.5), 7, 6), '#ffc53d'); for (let i = 0; i < 4; i++) b.add('metal', new THREE.ConeGeometry(0.026, 0.08, 5), '#ffc53d', { at: [0, -0.125 - i * 0.012, 0.1 - i * 0.11] }); }
  },
  'ho-den'(b, t) {
    // Hố đen: cầu đen tuyệt đối, vành vật chất xoắn ngày càng nhiều cánh và rộng
    const rr = [0.13, 0.17, 0.22, 0.26][t], arms = [0, 2, 3, 5][t], s = b.sub();
    b.add('metal', rev([[0.68, -0.29], [0.75, -0.3], [0.77, -0.27], [0.75, -0.24], [0.68, -0.25], [0.68, -0.29]], 44), ['#3a3450', '#6a6a8a', '#8a3ae0', '#ffc53d'][t]);
    for (let i = 0; i < 4; i++) b.add('metal', rod(at3(0.2, i * TAU / 4, -0.3), at3(0.7, i * TAU / 4, -0.27), 0.014, undefined, 5), '#3a3450');
    b.add('matte', ball(rr, 20, 10), '#000000', { scale: [1, 0.42 * 0.2 / rr + 0.12, 1], at: [0, -0.222, 0] });
    b.add('glow', torus(rr + 0.02, 0.016, 6, 40), '#fff0d0', { k: 1.9, at: [0, -0.215, 0] });
    s.add('glow', rev([[rr + 0.05, -0.232], [rr + 0.12 + t * 0.02, -0.228]], 44), '#ff9a3a', { k: 1.4 }); if (t) s.add('glow', rev([[rr + 0.13 + t * 0.02, -0.236], [rr + 0.2 + t * 0.03, -0.24]], 48), '#a02aff', { k: 0.8 });
    for (let i = 0; i < arms; i++) for (const [d, c, w, k] of [[0, t === 1 ? '#c04aff' : '#ff6a1e', t === 2 ? 0.075 : 0.05, 1.3], [0.24, t === 1 ? '#5a1ac0' : '#9a2aff', t === 2 ? 0.1 : 0.065, 1.1]]) { const P = Array.from({ length: 6 }, (_, j) => { const u = j / 5; return at3(rr + 0.05 + (0.68 - rr) * u, i * TAU / arms + d - u * 2.1, -0.225 - 0.02 * u); }); s.add('glow', horn(P, taper(w, 0.5), taper(0.014, 0.4), t > 2 ? 11 : 14, 4), c, { k }); }
    const Q = seeded(8), N = [5, 8, 12, 18][t]; for (let i = 0; i < N; i++) { const r = 0.4 + Q() * 0.3, a = Q() * TAU; s.add(i % 3 ? 'glow' : 'metal', gem(0.016 + Q() * 0.02), i % 3 ? '#ffffff' : '#c8b0ff', { k: i % 3 ? 1.5 : 1, at: at3(r, a, -0.2 + Q() * 0.05) }); }
    if (t === 3) for (let i = 0; i < 5; i++) b.add('gloss', plate(gear(4, 0.02, 0.07, { duty: 0.02, slope: 0.48 }), { y: 0, h: 0.02, bevel: 0.006, seg: 1 }), '#fff2a0', { k: 1.4, at: at3(0.72, i * TAU / 5 + 0.3, -0.24) });
    b.anim((q) => { s.group.rotation.y = q * 1.9; });
  },
  'vo-dai'(b, t) {
    // Võ đài: chiếu vuông, sàn lục giác, lôi đài bát giác âm dương, đài hai tầng cắm đao
    const n = [4, 6, 8, 8][t], r = [0.74, 0.76, 0.75, 0.66][t], ph = Math.PI / n, y1 = -0.2, O = (q) => circ(q, n).map(([x, z]) => { const c = Math.cos(ph), s = Math.sin(ph); return [x * c - z * s, x * s + z * c]; });
    if (t === 3) b.add('metal', plate(gear(8, 0.6, 0.78, { duty: 0.02, slope: 0.4 }), { y: -0.32, h: 0.06, bevel: 0.015, seg: 1 }), '#ffc53d', { spin: ph });
    b.add('gloss', plate(O(r), { y: -0.31, h: 0.08, bevel: 0.015, seg: 1 }), ['#7a4a22', '#9a141c', '#3a2a22', '#8a0f18'][t]); b.add('matte', plate(O(r * 0.86), { y: -0.24, h: 0.03, bevel: 0.006, seg: 1 }), ['#e0c078', '#e8d8b0', '#f0e2c0', '#2a1a1e'][t]);
    b.add('gloss', plate(circ(r * 0.5, 32), { y: -0.215, h: 0.014, bevel: 0.004, seg: 1 }), t > 1 ? '#f8f4ea' : '#c8202a');
    if (t < 2) b.add('gloss', plate(circ(r * 0.38, 28), { y: -0.206, h: 0.01, bevel: 0 }), ['#e0c078', '#ffd45c'][t]); else { // âm dương
      const q = r * 0.5, p = []; for (let i = 0; i <= 14; i++) p.push(polar(q * 0.98, Math.PI * i / 14)); for (let i = 1; i <= 10; i++) { const u = Math.PI * i / 10; p.push([-q / 2 - Math.cos(u) * q / 2, -Math.sin(u) * q / 2]); } for (let i = 1; i < 10; i++) { const u = Math.PI * i / 10; p.push([q / 2 - Math.cos(u) * q / 2, Math.sin(u) * q / 2]); }
      b.add('gloss', plate(p, { y: -0.206, h: 0.012, bevel: 0 }), '#15161c'); b.add(t > 2 ? 'glow' : 'gloss', cyl(q * 0.14, q * 0.14, 0.02, 16), '#f8f4ea', { at: [-q / 2, -0.194, 0] }); b.add(t > 2 ? 'glow' : 'gloss', cyl(q * 0.14, q * 0.14, 0.02, 16), t > 2 ? '#ff3a2a' : '#15161c', { at: [q / 2, -0.194, 0] });
    }
    each(n, (a0, i) => {
      const a = a0 + ph, p = at3(r * 0.95, a, -0.2), q = at3(r * 0.95, a + TAU / n, -0.2);
      b.add('metal', cyl(0.024, 0.022, 0.13, 7), ['#5a3416', '#d8dfe8', '#ffc53d', '#ffc53d'][t], { at: p }); b.add('gloss', ball(0.032, 8, 6), '#e3182a', { at: [p[0], -0.135, p[2]] });
      for (const y of t ? [-0.185, -0.15] : [-0.165]) b.add('gloss', rod([p[0], y, p[2]], [q[0], y, q[2]], 0.011, undefined, 5), t ? (y < -0.17 ? '#ffffff' : '#e3182a') : '#d8b878');
      if (t >= 2 && i % 2 === 0) b.add('gloss', plate([[0, 0], [0.16, 0.045], [0, 0.09]], { y: -0.004, h: 0.012, bevel: 0 }).rotateX(-0.5), ['#e3182a', '#1f8ce6', '#22b45a', '#ffb51e'][i / 2], { spin: a, at: [r * 0.95 - 0.16, -0.135, -0.04] });
      if (t === 3) b.add('metal', horn([at3(0.6, a, -0.27), at3(0.7, a, -0.26), at3(0.79, a, -0.25)], leaf(0.055), leaf(0.014), 6, 6), '#eaf4ff');
    });
    if (t === 3) b.add('glow', torus(r * 0.52, 0.012, 5, 40), '#ff5a2a', { k: 1.5, at: [0, -0.2, 0] });
  },
};

// ───────────────────────────────── KHỚP (y -0.50 .. -0.32, r <= 0.44)
const JOINTS = {
  'khop-ro-tre'(b, t) {
    // Rổ tre úp: nan thưa, đan hai màu có quai, cạp đồng tám múi, rồi thúng vàng xoè cánh
    const rows = [4, 4, 4, 4][t], ns = [10, 12, 14, 14][t], r1 = [0.36, 0.36, 0.37, 0.34][t], A = ['#d9b05a', '#d8452a', '#8a4a20', '#ffc53d'][t], Z = ['#f2dca4', '#f6e2ac', '#e0a458', '#1fa070'][t], q = (u) => mix(0.13, r1, Math.sin(u * Math.PI / 2) ** 0.85), y = (u) => -0.335 - 0.15 * u ** 1.5;
    b.add('matte', rev([[r1 - 0.02, -0.495], [q(0.6) - 0.02, y(0.6) - 0.015], [q(0.2) - 0.02, y(0.2) - 0.015], [0, -0.355]], 28, 60), '#4a3014');
    for (let j = 0; j < rows; j++) { const u = (j + 0.5) / rows, n = ns * 4, p = Array.from({ length: n }, (_, i) => at3(q(u), i / n * TAU, y(u) + 0.013 * Math.cos(i * Math.PI / 2 + j * Math.PI))); b.add('matte', tube(p, 0.021, n, t > 1 ? 3 : 4, true), j % 2 ? A : Z); }
    each(ns, (a, i) => b.add('matte', horn([at3(0.12, a, -0.33), at3(q(0.5), a, y(0.5)), at3(r1, a, -0.485)], K(0.02), K(0.008), 4, 4), i % 2 ? A : Z));
    b.add(t > 1 ? 'metal' : 'matte', rev([[0.14, -0.35], [0.13, -0.322], [0, -0.318]], 18), ['#8a5a22', '#8a1c14', '#d8803a', '#7ff0ff'][t]); if (t !== 2) b.add(t > 2 ? 'metal' : 'matte', torus(r1 + 0.01, 0.022, 5, 36), A, { at: [0, -0.485, 0] });
    if (t === 1) for (const a of [0, Math.PI]) b.add('matte', torus(0.09, 0.024, 6, 12), '#8a1c14', { at: [0.4, -0.455, 0], spin: a, scale: [0.75, 1, 1.4] });
    if (t === 2) { b.add('metal', plate(wavy(0.35, 0.09, 8, 72, 0.7), { y: -0.5, h: 0.045, bevel: 0.012, seg: 1 }), '#d8803a'); each(8, (a) => b.add('metal', ball(0.02, 6, 5), '#ffe0b0', { at: at3(0.4, a, -0.452) })); }
    if (t === 3) each(9, (a) => { b.add('metal', horn([at3(0.31, a, -0.48), at3(0.39, a, -0.46), at3(0.44, a, -0.39)], leaf(0.085), leaf(0.016), 5, 6), '#ffc53d'); b.add('glow', gem(0.022), '#7ff0ff', { k: 1.4, at: at3(0.36, a + 0.35, -0.455) }); });
  },
  'khop-lat-dat'(b, t) {
    // Lật đật: mặt cười ngửa lên, bậc sau có cổ hoa, râu và vương miện, rồi hào quang vàng
    const red = ['#e02a22', '#b01020', '#c8141c', '#ffb51e'][t], r = [0.33, 0.33, 0.35, 0.33][t];
    if (t === 1) each(8, (a) => b.add('gloss', plate(circ(0.095, 14, 0.33), { y: -0.44, h: 0.05, bevel: 0.015, seg: 1 }), '#ffb51e', { spin: a }));
    if (t === 2) each(3, (a, i) => { b.add('gloss', horn([[0.24, -0.42, 0], [0.36, -0.4, 0.02], [0.43, -0.34, 0.03]], taper(0.07, 0.4), taper(0.06, 0.4), 6, 7), red, { spin: Math.PI / 2 + (i - 1) * 2.2 }); });
    if (t === 3) each(14, (a, i) => b.add('metal', plate([[0.28, -0.05], [i % 2 ? 0.44 : 0.39, 0], [0.28, 0.05]], { y: -0.43, h: 0.04, bevel: 0.01, seg: 1 }), i % 2 ? '#ffd45c' : '#e3182a', { spin: a }));
    b.add('gloss', rev([[0, -0.5], [r * 0.55, -0.495], [r * 0.9, -0.46], [r, -0.415], [r * 0.93, -0.37], [r * 0.8, -0.35], [0, -0.345]], 34, 60), red);
    b.add('gloss', plate(circ(r * 0.74, 28), { y: -0.35, h: 0.02, bevel: 0.006, seg: 1 }), '#fff0dc');
    for (const s of [-1, 1]) { b.add('gloss', cyl(0.036, 0.036, 0.012, 12), '#14161c', { at: [0.095 * s, -0.326, -0.045] }); b.add('gloss', cyl(0.012, 0.012, 0.006, 8), '#ffffff', { at: [0.105 * s, -0.318, -0.058] }); b.add('gloss', cyl(0.04, 0.04, 0.008, 12), '#ff7a7a', { at: [0.155 * s, -0.328, 0.045] }); b.add('gloss', horn([[0.05 * s, -0.325, -0.11], [0.1 * s, -0.322, -0.13], [0.15 * s, -0.325, -0.1]], leaf(0.014), leaf(0.006), 4, 4), '#14161c'); if (t === 2) b.add('gloss', horn([[0.01 * s, -0.322, 0.035], [0.1 * s, -0.318, 0.05], [0.19 * s, -0.322, 0.0]], leaf(0.03), leaf(0.01), 6, 5), '#14161c'); }
    b.add('gloss', horn([[-0.09, -0.325, 0.06], [0, -0.322, 0.125], [0.09, -0.325, 0.06]], leaf(0.02), leaf(0.007), 8, 5), '#c8141c');
    if (t === 0) b.add('gloss', horn([[0, -0.35, -0.24], [0.02, -0.34, -0.31], [0.07, -0.36, -0.36]], leaf(0.03), leaf(0.02), 5, 5), '#ffc53d');
    if (t >= 2) for (let i = -2; i <= 2; i++) b.add('metal', horn([[0.075 * i, -0.36, -0.2], [0.09 * i, -0.345, -0.32], [0.1 * i, -0.335, -0.42 + Math.abs(i) * 0.035]], taper(0.045, 0.6), taper(0.022, 0.6), 4, 5), '#ffc53d'); if (t >= 2) b.add('gloss', gem(0.035), t > 2 ? '#35b8ff' : '#e3182a', { at: [0, -0.325, -0.225] });
    if (t === 1) for (let i = 0; i < 6; i++) b.add('metal', ball(0.015, 6, 5), '#ffc53d', { at: at3(0.28, i * TAU / 6, -0.345) });
  },
  'khop-o-cam'(b, t) {
    // Ổ cắm: một phích, ba phích trên ổ tam giác, năm phích trên ổ chống giật, trạm biến áp có sứ và cuộn dây
    const C = ['#e3182a', '#1f8ce6', '#ffc21e', '#22b45a', '#b04bff', '#ff7a1a'], n = [2, 3, 5, 6][t];
    const body = [circ(0.27, 30), smooth([[0.34, 0], [0.02, 0.32], [-0.3, 0.18], [-0.3, -0.18], [0.02, -0.32]], 30), gear(10, 0.31, 0.35, { duty: 0.5 }), circ(0.33, 6)][t];
    b.add(t > 2 ? 'metal' : 'gloss', plate(body, { y: -0.5, h: 0.12, bevel: 0.025, seg: 1 }), ['#f2f0ea', '#f2f0ea', '#23272f', '#5a7a90'][t]); b.add(t > 2 ? 'metal' : 'gloss', plate(body.map(([x, z]) => [x * 0.78, z * 0.78]), { y: -0.39, h: 0.03, bevel: 0.008, seg: 1 }), ['#d5dae0', '#ffffff', '#3a404c', '#2b3a48'][t]);
    each(n, (a, i) => {
      const o = { spin: a }; b.add('gloss', box(0.1, 0.075, 0.1, 0.02), C[i], { at: [0.25, -0.352, 0], ...o });
      b.add('gloss', tube([[0.3, -0.35, 0], [0.38, -0.36, 0.01], [0.42, -0.42, 0.06], [0.4, -0.47, 0.15]], 0.018, 12, 6), C[i], o); if (t > 1) b.add('glow', cyl(0.018, 0.018, 0.012, 8), '#8affc0', { k: 1.6, at: [0.25, -0.31, 0], ...o });
    });
    if (t === 0) for (const z of [-0.05, 0.05]) b.add('matte', cyl(0.022, 0.022, 0.01, 10), '#14161c', { at: [0, -0.358, z] }); if (t === 1) for (const x of [-0.07, 0.07]) b.add('matte', box(0.025, 0.012, 0.09), '#14161c', { at: [x, -0.357, 0] });
    if (t === 2) { b.add('glow', box(0.1, 0.03, 0.07, 0.008), '#ff2a2a', { k: 1.3, at: [0, -0.35, 0] }); b.add('metal', torus(0.31, 0.012, 5, 32), '#ffc53d', { at: [0, -0.39, 0] }); }
    if (t === 3) { each(3, (a) => { for (let j = 0; j < 3; j++) b.add('gloss', cyl(0.058 - j * 0.012, 0.045 - j * 0.012, 0.016, 12), '#c8622a', { at: at3(0.12, a + 0.5, -0.352 + j * 0.02) }); b.add('glow', ball(0.02, 8, 6), '#bfeaff', { k: 1.8, at: at3(0.12, a + 0.5, -0.29) }); b.add('glow', rod(at3(0.12, a + 0.5, -0.29), at3(0.12, a + 0.5 + TAU / 3, -0.29), 0.007, undefined, 4), '#54cbff', { k: 1.7 }); }); b.add('metal', tube(coil(0.355, -0.49, -0.41, 3, 18), 0.012, 60, 5), '#d8803a'); }
  },
  'khop-sua'(b, t) {
    // Sứa: dù trong, tua ngắn thưa rồi dài và nhiều; bậc ba đỏ rực viền xoăn, bậc tư đội vương miện
    const c = ['#a8f0d8', '#a0ff5a', '#ff5a3a', '#8a3aff'][t], g = ['#d8fff0', '#d0ff4a', '#ffd23a', '#a8ff3a'][t], r = [0.24, 0.25, 0.27, 0.26][t], n = [6, 8, 10, 12][t], L = [0.36, 0.41, 0.43, 0.44][t];
    b.add('glass', rev([[r, -0.42], [r * 0.95, -0.38], [r * 0.72, -0.34], [r * 0.4, -0.322], [0, -0.318]], 28, 60), c); b.add('gloss', rev([[r * 0.78, -0.425], [r * 0.6, -0.375], [r * 0.3, -0.35], [0, -0.345]], 24, 60), c, { to: g, axis: 'y' });
    b.add(t ? 'glow' : 'gloss', tube(Array.from({ length: 48 }, (_, i) => at3(r + (t > 1 ? 0.03 : 0.012) * Math.sin(i / 48 * TAU * 12), i / 48 * TAU, -0.425)), t > 1 ? 0.02 : 0.013, 48, 5, true), g, { k: t ? 1.1 : 1 });
    each(n, (a, i) => { const q = i % 2 && t > 1 ? 0.88 : 1, w = [0.022, 0.026, 0.028, 0.032][t]; b.add('gloss', horn([at3(r * 0.8, a, -0.43), at3(L * 0.8 * q, a + 0.12, -0.405), at3(L * q, a + 0.32, -0.45), at3(L * 0.93 * q, a + 0.5, -0.495)], taper(w, 0.45), taper(w, 0.45), t > 2 ? 8 : 10, 5), c); b.add('glow', ball(0.013 + t * 0.003, 6, 5), g, { k: 1.5, at: at3(L * q, a + 0.32, -0.435) }); });
    each(4, (a) => b.add('glow', torus(0.045, 0.011, 4, 12), g, { k: 1.2, at: at3(0.095, a + 0.4, -0.332) }));
    b.add('gloss', rev([[0.1, -0.5], [0.13, -0.47], [0.1, -0.42]], 16), c);
    if (t === 3) each(7, (a) => b.add('metal', horn([at3(0.13, a, -0.335), at3(0.17, a, -0.31), at3(0.2, a, -0.265)], taper(0.034, 0.6), taper(0.02, 0.6), 4, 5), '#ffc53d'));
    if (t === 2) each(5, (a) => b.add('glow', horn([at3(0.06, a, -0.325), at3(0.14, a, -0.33), at3(0.23, a, -0.375)], leaf(0.02), leaf(0.008), 5, 4), '#ffd23a', { k: 1.2 }));
  },
  'khop-bom'(b, t) {
    // Bom hẹn giờ: một bó ba thỏi, hai bó bắt chéo, ba bó có dây, rồi quả bom thép sáu vây cảnh báo
    const bun = [1, 2, 3, 0][t], stick = (z, y, a) => { b.add('gloss', cyl(0.05, 0.05, 0.74, 10).rotateZ(Math.PI / 2), '#e01a1a', { at: [0, y, z], spin: a }); for (const s of [-1, 1]) b.add('matte', cyl(0.051, 0.051, 0.02, 10).rotateZ(Math.PI / 2), '#ffdca0', { at: [0.37 * s, y, z], spin: a }); };
    for (let k = 0; k < bun; k++) { const a = k * Math.PI / bun; if (t < 2) for (const z of [-0.1, 0, 0.1]) stick(z, -0.445, a); else for (const z of [-0.055, 0.055]) stick(z, -0.445, a); for (const x of [-0.24, 0.24]) b.add('matte', box(0.06, 0.112, t < 2 ? 0.32 : 0.23, 0.02), '#22252c', { at: [x, -0.445, 0], spin: a }); }
    if (t === 3) { b.add('metal', rev([[0, -0.5], [0.24, -0.49], [0.33, -0.44], [0.33, -0.4], [0.27, -0.365], [0, -0.36]], 34), '#3a4048'); each(6, (a, i) => { b.add('gloss', plate([[0.29, -0.045], [0.44, -0.08], [0.44, 0.08], [0.29, 0.045]], { y: -0.48, h: 0.12, bevel: 0.015, seg: 1 }), i % 2 ? '#1a1c22' : '#ffc21e', { spin: a }); b.add('glow', box(0.012, 0.05, 0.08), '#ff3a1a', { k: 1.6, at: [0.335, -0.42, 0], spin: a + 0.52 }); }); b.add('metal', torus(0.29, 0.018, 6, 36), '#ffc53d', { at: [0, -0.375, 0] }); }
    const R0 = [0.12, 0.14, 0.17, 0.2][t]; b.add('metal', rev([[R0, -0.4], [R0, -0.355], [R0 - 0.02, -0.342], [0, -0.342]], 28), t > 1 ? '#ffc53d' : '#b9c3d0'); b.add('gloss', cyl(R0 - 0.03, R0 - 0.03, 0.01, 24), t > 2 ? '#1a0a0a' : '#fff8e8', { at: [0, -0.339, 0] });
    if (t < 3) { each(12, (a) => b.add('matte', box(0.02, 0.006, 0.008), '#14161c', { at: [R0 - 0.045, -0.332, 0], spin: a })); b.add('gloss', rod([0, -0.328, 0], at3(R0 - 0.05, -1.2, -0.328), 0.008, 0.004, 5), '#e3182a'); b.add('gloss', rod([0, -0.328, 0], at3(R0 - 0.07, 0.3, -0.328), 0.01, 0.005, 5), '#14161c'); } else each(3, (a) => b.add('glow', sector(0.045, 0.155, -0.5, 0.5, { y: -0.335, h: 0.012, bevel: 0, n: 6 }), '#ffb51e', { k: 1.3, spin: a }));
    if (t >= 1) for (const [c, d] of [['#1f8ce6', 1], ['#e3182a', -1], ...(t > 1 ? [['#22b45a', 2.2], ['#ffd21e', -2.2]] : [])]) b.add('gloss', tube([at3(R0 - 0.01, d, -0.355), at3(R0 + 0.08, d + 0.2, -0.325), at3(0.3, d + 0.5, -0.36), at3(0.34, d + 0.75, -0.41)], 0.011, 14, 5), c);
    if (t < 3) b.add('glow', gem(0.03), '#ff5a2a', { k: 1.7, at: [0.39, -0.445, t < 2 ? 0 : 0.055] });
  },
  'khop-rong-cuon'(b, t) {
    // Trứng trong ổ, rồng con ló khỏi vỏ, rồng cuộn hai vòng, hai rồng chầu mặt trời
    const J = '#0a8a5a', G = '#ffc53d';
    if (t < 2) b.add('metal', rev([[0.1, -0.5], [0.24, -0.5], [0.22, -0.47], [0, -0.465]], 20), '#6a4a2a'); else b.add('metal', rev([[0.1, -0.5], [0.2, -0.5], [0.21, -0.48], [0.13, -0.46], [0.13, -0.36], [0.2, -0.34], [0.19, -0.322], [0, -0.322]], 24), t > 1 ? '#c8871e' : '#6a4a2a');
    if (t < 2) { for (let j = 0; j < 3; j++) b.add('matte', tube(Array.from({ length: 30 }, (_, i) => at3(0.33 + 0.04 * Math.sin(i * 2.3 + j * 2), i / 30 * TAU, -0.47 + j * 0.03 + 0.012 * Math.cos(i * 1.7 + j))), 0.022, 44, 4, true), ['#8a5a2a', '#b98a4a', '#6a4220'][j]); }
    if (t === 0) { b.add('gloss', ball(0.21, 20, 12), J, { scale: [1.25, 0.46, 1], at: [0, -0.4, 0], to: '#8affc8', axis: 'x' }); for (let i = 0; i < 9; i++) b.add('metal', ball(0.026, 7, 5), G, { scale: [1, 0.4, 1], at: [0.17 * Math.cos(i * 2.4) * (0.3 + i * 0.07), -0.302 - 0.0035 * i, 0.14 * Math.sin(i * 2.4) * (0.3 + i * 0.07)] }); return; }
    const dragon = (a0, r0, r1, turns, s) => {
      const N = 26, P = Array.from({ length: N + 1 }, (_, i) => { const u = i / N; return at3(mix(r0, r1, u) + 0.012 * Math.sin(u * 20), a0 + u * turns * TAU, mix(-0.475, -0.37, u)); });
      b.add('gloss', horn(P, (u) => s * 0.062 * Math.min(1, 0.12 + u * 2.4), (u) => s * 0.055 * Math.min(1, 0.12 + u * 2.4), t > 2 ? 32 : 44, t > 2 ? 6 : 7), J, { to: '#3ad890', axis: 'y' });
      for (let i = 4; i < N; i += t > 2 ? 2 : 1) b.add('metal', new THREE.ConeGeometry(0.02 * s, 0.055 * s, 4), G, { at: [P[i][0], P[i][1] + 0.058 * s, P[i][2]] });
      const a = a0 + turns * TAU, H = (m, g, c, k) => b.add(m, g, c, { scale: s, rot: [0, -a, 0], at: at3(r1, a, -0.365), k }); // đầu nhìn theo chiều cuộn (+z cục bộ)
      H('gloss', ball(0.075, 10, 8).scale(1, 0.7, 1.15).translate(0, 0.01, 0.04), J); H('gloss', ball(0.05, 9, 7).scale(1, 0.6, 1.5).translate(0, -0.005, 0.12), '#3ad890');
      for (const e of [-1, 1]) { H('metal', horn([[0.035 * e, 0.04, 0.02], [0.07 * e, 0.075, -0.05], [0.06 * e, 0.095, -0.13]], taper(0.022, 0.6), taper(0.022, 0.6), 5, 5), G); H('glow', ball(0.016, 6, 5).translate(0.045 * e, 0.035, 0.085), '#fff06a', 1.7); H('metal', horn([[0.03 * e, 0, 0.17], [0.1 * e, 0.02, 0.2], [0.15 * e, 0.0, 0.14]], taper(0.01, 0.4), taper(0.01, 0.4), 6, 4), G); }
      return a;
    };
    if (t === 1) { dragon(0.3, 0.16, 0.27, 0.95, 1.05); for (const [a, s] of [[3.4, 1], [4.5, 0.8]]) b.add('gloss', puff(gear(5, 0.09, 0.13, { duty: 0.02, slope: 0.4 }), { y: 0, h: 0.05, skirt: 0.01 }), '#c8ffe8', { scale: s, at: at3(0.33, a, -0.43) }); b.add('gloss', puff(gear(7, 0.12, 0.17, { duty: 0.02, slope: 0.4 }), { y: -0.46, h: 0.1, skirt: 0.01 }), '#d8fff0'); b.add('glow', ball(0.05, 8, 6), '#ffe08a', { k: 1.4, at: [0, -0.35, 0] }); return; }
    if (t === 2) { dragon(0, 0.2, 0.36, 1.7, 1); b.add('glow', ball(0.055, 12, 9), '#ffe08a', { k: 1.5, at: [0, -0.31, 0] }); each(6, (a) => b.add('gloss', horn([at3(0.05, a, -0.32), at3(0.1, a + 0.3, -0.31), at3(0.16, a + 0.5, -0.33)], leaf(0.03), leaf(0.01), 5, 5), '#f4fff8')); }
    if (t === 3) { b.add('metal', plate(gear(12, 0.16, 0.44, { duty: 0.02, slope: 0.42 }), { y: -0.495, h: 0.035, bevel: 0.01, seg: 1 }), G); dragon(0, 0.18, 0.35, 0.95, 0.95); dragon(Math.PI, 0.18, 0.35, 0.95, 0.95); b.add('glow', ball(0.085, 14, 10), '#ff9a2a', { k: 1.5, scale: [1, 0.6, 1], at: [0, -0.31, 0] }); }
  },
  'khop-bup-be'(b, t) {
    // Búp bê lồng nằm xoè, đầu quay ra ngoài: một con to, tách đôi lộ con nhỏ, bốn con, rồi sáu con quanh lõi sáng
    const doll = (B0, L, w, c, o, open = 0) => { // nằm dọc +X, đầu ở phía xa, mặt ngửa lên; open > 0 thì nửa trên tách ra
      const X = (p) => rev(p, [14, 14, 10, 7][t], 60).rotateZ(-Math.PI / 2), hy = Math.min(1, 0.088 / w), D = (m, g, col, dx = 0) => B0.add(m, g.scale(1, hy, 1).translate(dx, 0, 0), col, o), hx = L * 0.77, hr = w * 0.74;
      D('gloss', X([[0, 0], [w * 0.75, 0], [w, L * 0.14], [w, L * 0.32], [w * 0.88, L * 0.44], [0, L * 0.44]]), c); D('metal', X([[w * 0.9, L * 0.42], [w * 0.97, L * 0.45], [w * 0.86, L * 0.48]]), '#ffc53d');
      D('gloss', X([[0, L * 0.45], [w * 0.86, L * 0.45], [w * 0.62, L * 0.56], [hr * 0.96, L * 0.68], [hr, hx], [hr * 0.72, L * 0.93], [0, L]]), c, open);
      D('gloss', ball(hr * 0.74, t > 2 ? 7 : t > 1 ? 8 : 12, t > 2 ? 4 : t > 1 ? 5 : 8).scale(1, 0.5, 1).translate(hx, hr * 0.78, 0), '#ffe2c8', open); D('gloss', ball(hr * 0.5, 6, t > 1 ? 4 : 6).scale(0.7, 0.4, 1.35).translate(hx + hr * 0.52, hr * 0.92, 0), '#5a2a14', open);
      for (const e of [-1, 1]) { D('gloss', ball(hr * 0.13, 5, t > 1 ? 3 : 5).translate(hx + hr * 0.02, hr * 1.13, hr * 0.27 * e), '#14161c', open); if (t < 3) D('gloss', ball(hr * 0.13, 5, 3).scale(1, 0.4, 1).translate(hx - hr * 0.24, hr * 1.09, hr * 0.4 * e), '#ff6a7a', open); } D('gloss', ball(hr * 0.11, 5, 3).scale(0.6, 0.5, 1.4).translate(hx - hr * 0.34, hr * 1.12, 0), '#e0142a', open);
      for (let i = 0; i < (t > 1 ? 4 : 5); i++) D('gloss', ball(w * 0.17, 5, 3).scale(1, 0.4, 1).translate(L * 0.22 + w * 0.27 * Math.cos(i * TAU / (t > 1 ? 4 : 5)), w * 0.97, w * 0.27 * Math.sin(i * TAU / (t > 1 ? 4 : 5))), '#ff8ab0'); D('gloss', ball(w * 0.15, 5, 3).scale(1, 0.5, 1).translate(L * 0.22, w * 1.01, 0), '#ffd23a');
    };
    b.add('metal', rev([[0.1, -0.5], [0.24, -0.5], [0.25, -0.485], [0.14, -0.47], [0, -0.47]], 26), t > 2 ? '#ffc53d' : '#3a2450');
    if (t === 0) doll(b, 0.82, 0.25, '#8a2ad0', { at: [-0.41, -0.415, 0] });
    if (t === 1) { doll(b, 0.62, 0.21, '#8a2ad0', { at: [-0.43, -0.41, 0] }, 0.25); doll(b, 0.36, 0.13, '#e0204a', { at: [-0.18, -0.405, 0] }); }
    if (t === 2) { each(4, (a, i) => doll(b, 0.38, 0.135, ['#8a2ad0', '#e0204a', '#1f6ae0', '#e8901a'][i], { at: [0.06, -0.41, 0], spin: a })); b.add('metal', gem(0.05), '#ffc53d', { at: [0, -0.35, 0] }); }
    if (t === 3) { each(6, (a, i) => { doll(b, 0.35, 0.11, i % 2 ? '#e8b01a' : '#6a1ab0', { at: [0.1, -0.41, 0], spin: a }); b.add('glow', horn([at3(0.12, a + 0.52, -0.4), at3(0.28, a + 0.52, -0.39), at3(0.4, a + 0.52, -0.42)], leaf(0.022), leaf(0.012), 4, 4), '#d06bff', { k: 1.4 }); }); b.add('glow', ball(0.075, 10, 7), '#f0c8ff', { k: 1.5, at: [0, -0.36, 0] }); b.add('metal', torus(0.1, 0.018, 6, 24), '#ffc53d', { at: [0, -0.37, 0] }); }
  },
};

// ───────────────────────────────── MŨI (y -0.74 .. -0.50, r <= 0.24, chạm sàn -0.74)
const cap = (b, c, r = 0.19) => { b.add('metal', rev([[r * 0.8, -0.55], [r, -0.54], [r, -0.51], [r * 0.9, -0.5], [0, -0.5]], 26), c); b.add('metal', torus(r * 0.98, 0.01, 5, 26), b.trim, { at: [0, -0.525, 0] }); };
const TIPS = {
  'mui-com-pa'(b, t) {
    // Com-pa: một kim một chì, thêm vít giữa, thêm thước đo góc, rồi bốn càng vàng vẽ vòng sáng
    const m = ['#c9a23a', '#dfe7f0', '#2f64c8', '#ffc53d'][t], n = [1, 1, 2, 4][t];
    cap(b, ['#8a6a2a', '#5a6678', '#1b2f58', '#5a3a10'][t], 0.13); b.add('metal', ball(0.06, 12, 9), m, { at: [0, -0.55, 0] });
    b.add('metal', rod([0, -0.55, 0], [0, -0.69, 0], 0.03, 0.02), m); b.add('metal', rev([[0, -0.74], [0.018, -0.69], [0, -0.69]], 10), '#f4f8fc');
    each(n, (a) => { const o = { spin: a }; b.add('metal', rod([0.02, -0.55, 0], [0.165, -0.645, 0], 0.03, 0.024), m, o); b.add('gloss', rod([0.16, -0.62, 0], [0.195, -0.7, 0], 0.03, 0.03, 6), t === 3 ? '#7a1ad0' : '#ffc21e', o); b.add('matte', rod([0.195, -0.7, 0], [0.206, -0.728, 0], 0.03, 0.006, 6), t === 3 ? '#ffe08a' : '#e8c08a', o); });
    if (t === 1) b.add('gloss', plate(arcPts(0.13, 0.175, 0.02, 1.15, 12), { y: -0.01, h: 0.02, bevel: 0.004, seg: 1 }).rotateX(Math.PI / 2).translate(0, -0.545, 0), '#e3182a'), b.add('metal', rod([-0.02, -0.55, 0], [-0.17, -0.66, 0], 0.02), '#ffc53d'), b.add('gloss', ball(0.035, 8, 6), '#e3182a', { at: [-0.18, -0.665, 0] });
    if (t === 1 || t === 2) { b.add('metal', rod([-0.05, -0.62, 0], [0.17, -0.62, 0], 0.01), '#8a95a5'); b.add('metal', cyl(0.045, 0.045, 0.02, 14).rotateZ(Math.PI / 2), '#ffc53d', { at: [0.07, -0.62, 0] }); }
    if (t === 2) { b.add('glass', plate(arcPts(0.1, 0.22, 0.2, Math.PI - 0.2, 20), { y: -0.6, h: 0.014, bevel: 0 }), '#8fe0ff'); for (let i = 0; i < 9; i++) b.add('gloss', box(0.045, 0.02, 0.008), '#1b2f58', { at: [0.195, -0.592, 0], spin: 0.35 + i * 0.305 }); b.add('gloss', plate(arcPts(0.205, 0.235, 0.2, Math.PI - 0.2, 20), { y: -0.605, h: 0.024, bevel: 0.004, seg: 1 }), '#ffffff'); }
    if (t === 3) { b.add('glow', torus(0.215, 0.012, 5, 40), '#7ff0ff', { k: 1.6, at: [0, -0.725, 0] }); b.add('metal', torus(0.17, 0.014, 6, 32), '#ffc53d', { at: [0, -0.64, 0] }); }
  },
  'mui-patin'(b, t) {
    // Patin: ba bánh một hàng, bốn bánh hai hàng, bánh phát sáng, rồi sáu bánh có cánh và lửa
    const c = ['#ff5a8a', '#ffc21e', '#29e0ff', '#3affc0'][t], W = (x, z, r) => { b.add(t > 1 ? 'glow' : 'gloss', torus(r * 0.72, r * 0.3, 7, 16).rotateX(Math.PI / 2), c, { k: t > 1 ? 1 : 1, at: [x, -0.74 + r, z] }); b.add('metal', cyl(r * 0.5, r * 0.5, 0.05, 10).rotateX(Math.PI / 2), '#f2f6fa', { at: [x, -0.74 + r, z] }); };
    const boot = smooth(bi([[0, -0.2], [0.075, -0.19], [0.09, 0], [0.085, 0.16], [0, 0.21]]), 26).map(([x, z]) => [z * (t ? 1.05 : 1), x * (t ? 1.35 : 1)]);
    b.add('gloss', plate(boot, { y: -0.565, h: 0.065, bevel: 0.018, seg: 1 }), ['#ffffff', '#1f7fe0', '#20242e', '#f4fff8'][t]); b.add('metal', plate(boot.map(([x, z]) => [x * 0.82, z * 0.6]), { y: -0.62, h: 0.06, bevel: 0.01, seg: 1 }), ['#ff5a8a', '#dfe7f0', '#8a3aff', '#ffc53d'][t]);
    if (t === 0) for (const x of [-0.14, 0, 0.14]) W(x, 0, 0.066); if (t === 1 || t === 2) for (const x of [-0.115, 0.115]) for (const z of [-0.09, 0.09]) W(x, z, t === 1 ? 0.068 : 0.078); if (t === 3) for (const x of [-0.145, 0, 0.145]) for (const z of [-0.095, 0.095]) W(x, z, 0.066);
    if (t) b.add('matte', cyl(0.035, 0.028, 0.07, 10), '#e3182a', { at: [0.215, -0.62, 0], rot: [0, 0, 0] });
    if (t === 2) for (const z of [-0.13, 0.13]) b.add('glow', box(0.26, 0.014, 0.012), '#c86aff', { k: 1.4, at: [0, -0.532, z * 0.95] });
    if (t === 3) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.add('metal', horn([[0.02 - i * 0.03, -0.55 + i * 0.012, 0.12 * s], [-0.06 - i * 0.03, -0.535 + i * 0.016, 0.18 * s], [-0.15 - i * 0.02, -0.5 + i * 0.006, (0.2 - i * 0.025) * s]], leaf(0.018), leaf(0.028), 6, 5), '#ffc53d');
  },
  'mui-but-long'(b, t) {
    // Bút lông: ngòi mảnh cán tre, ngòi mập tua đỏ, đai ngọc, rồi mực tím bốc xoáy
    const w = [0.075, 0.1, 0.115, 0.12][t], ink = ['#2a2430', '#2a1a4a', '#3a1470', '#5a18c0'][t];
    b.add('gloss', rev([[0, -0.74], [0.012, -0.72], [w * 0.55, -0.68], [w, -0.625], [w * 0.92, -0.585], [w * 0.6, -0.56], [0, -0.555]], 22, 60), ink, { to: ['#f6e8c8', '#6a3ab0', '#b060ff', '#e8c0ff'][t], axis: 'y' });
    each(9, (a) => b.add('matte', horn([at3(w * 0.9, a, -0.59), at3(w * 0.95, a + 0.1, -0.64), at3(w * 0.45, a + 0.2, -0.695)], leaf(0.012), leaf(0.006), 6, 4), ['#8a7a60', '#2a1050', '#2a0a5a', '#e8c8ff'][t]));
    b.add(t > 1 ? 'metal' : 'gloss', rev([[w * 0.62, -0.565], [w * 0.95, -0.55], [w * 0.95, -0.515], [w * 1.25, -0.5], [0, -0.5]], 22), ['#b8a046', '#a8301c', '#18a878', '#ffc53d'][t]); b.add('metal', torus(w * 0.95, 0.012, 5, 22), b.trim, { at: [0, -0.548, 0] });
    if (t === 1) each(3, (a) => { b.add('gloss', tube([at3(0.09, a, -0.53), at3(0.16, a, -0.515), at3(0.185, a + 0.1, -0.56)], 0.01, 8, 5), '#e3182a'); b.add('gloss', new THREE.ConeGeometry(0.03, 0.09, 8), '#e3182a', { at: at3(0.19, a + 0.12, -0.6) }); });
    if (t === 2) { each(6, (a) => b.add('metal', horn([at3(0.1, a, -0.52), at3(0.18, a, -0.53), at3(0.2, a, -0.59)], leaf(0.042), leaf(0.012), 6, 6), a % 2 < 1 ? '#ffc53d' : '#35d8a0')); each(5, (a, i) => b.add('gloss', ball(0.02, 8, 6), ink, { scale: [1, 1.4, 1], at: at3(0.17, a + 0.4, -0.63 - (i % 2) * 0.035) })); }
    if (t === 3) each(3, (a) => { const P = Array.from({ length: 9 }, (_, i) => { const u = i / 8; return at3(0.07 + 0.155 * Math.sin(u * Math.PI * 0.62), a + u * 3.4, -0.715 + u * 0.18); }); b.add('glow', horn(P, leaf(0.03), leaf(0.012), 20, 5), '#b04bff', { k: 1.3 }); b.add('glow', gem(0.022), '#ffe0ff', { k: 1.6, at: P[8] }); });
  },
  'mui-ten-lua'(b, t) {
    // Pháo giấy đỏ, tên lửa đồ chơi ba cánh, cụm ba động cơ, rồi tàu vũ trụ năm động cơ lửa xanh
    const noz = (x, z, s, f) => { b.add('metal', rev([[0.03 * s, -0.615], [0.045 * s, -0.63], [0.085 * s, -0.7], [0.08 * s, -0.7], [0.03 * s, -0.63]], 16), t > 2 ? '#3a4352' : '#8a95a5', { at: [x, 0, z] }); b.add('glow', new THREE.ConeGeometry(0.07 * s, 0.095, 10).rotateX(Math.PI), f, { k: 1.3, at: [x, -0.6925, z] }); b.add('glow', new THREE.ConeGeometry(0.035 * s, 0.07, 8).rotateX(Math.PI), '#ffffff', { k: 1.4, at: [x, -0.7, z] }); };
    if (t === 0) { b.add('gloss', cyl(0.085, 0.085, 0.15, 16), '#d8141e', { at: [0, -0.6, 0] }); for (const y of [-0.65, -0.56]) b.add('gloss', cyl(0.088, 0.088, 0.018, 16), '#ffd23a', { at: [0, y, 0] }); b.add('matte', cyl(0.012, 0.012, 0.22, 6), '#c8a060', { at: [0.1, -0.62, 0] }); }
    if (t > 0 && t < 3) b.add('gloss', rev([[0.06, -0.645], [0.1 + t * 0.02, -0.62], [0.12 + t * 0.02, -0.54], [0.11, -0.5], [0, -0.5]], 24), t === 1 ? '#f6f2ea' : '#ff7a1a'); if (t === 3) { b.add('gloss', rev([[0.1, -0.65], [0.19, -0.63], [0.2, -0.56], [0.15, -0.5], [0, -0.5]], 28), '#f4f8fc'); b.add('gloss', rev([[0.194, -0.615], [0.204, -0.6], [0.203, -0.575], [0.195, -0.565]], 28), '#1b2433'); }
    if (t === 0) noz(0, 0, 0.8, '#ff8a1a'); if (t === 1) noz(0, 0, 1.15, '#ff6a14'); if (t === 2) each(3, (a) => noz(0.075 * Math.cos(a), 0.075 * Math.sin(a), 0.85, '#ff5a12')); if (t === 3) { noz(0, 0, 0.85, '#35b8ff'); each(5, (a) => noz(0.125 * Math.cos(a), 0.125 * Math.sin(a), 0.7, '#35b8ff')); }
    if (t) each(t === 1 ? 3 : t === 2 ? 3 : 4, (a) => b.add('gloss', plate([[0.09, 0.53], [0.15, 0.545], [0.236, 0.63], [0.236, 0.715], [0.17, 0.665], [0.09, 0.64]], { y: -0.012, h: 0.024, bevel: 0.006, seg: 1 }).rotateX(Math.PI / 2), ['', '#e3182a', '#2b3340', '#ff6a14'][t], { spin: a + (t === 2 ? TAU / 6 : 0.4), at: [0, 0, 0] }));
    if (t === 2) b.add('metal', torus(0.14, 0.014, 6, 26), '#ffc53d', { at: [0, -0.545, 0] });
  },
  'mui-khoan'(b, t) {
    // Khoan xoắn mảnh, mũi khoan bậc thang, đầu ba chóp răng, rồi côn khoan hầm rãnh vàng
    const st = ['#9aa5b4', '#d8b040', '#5a6472', '#6a4a3a'][t];
    cap(b, ['#c8641e', '#3a4352', '#d8801e', '#ffc53d'][t], [0.13, 0.17, 0.2, 0.225][t]);
    // mặt trên cũng đổi theo bậc: đầu kẹp tròn, đĩa lục giác, bánh răng, sao vàng có lõi nóng
    if (t) b.add('metal', plate([0, circ(0.215, 6), gear(10, 0.18, 0.235, { duty: 0.4 }), gear(8, 0.16, 0.24, { duty: 0.02, slope: 0.45 })][t], { y: -0.525, h: 0.04, bevel: 0.01, seg: 1 }), [0, '#ffc53d', '#8a95a5', '#ffc53d'][t]); for (let i = 0; i < 3; i++) b.add('metal', box(0.09, 0.02, 0.035, 0.005), '#2b3340', { at: [0.08, -0.487, 0], spin: i * TAU / 3 }); if (t > 1) b.add('glow', cyl(0.045, 0.045, 0.02, 10), '#ff7a1a', { k: 1.4, at: [0, -0.482, 0] });
    const flute = (r0, y0, y1, turns, w, c, k, n = 2) => { for (let i = 0; i < n; i++) { const P = Array.from({ length: 15 }, (_, j) => { const u = j / 14; return at3(mix(r0, 0.012, u), i / n * TAU + u * turns * TAU, mix(y0, y1, u)); }); b.add(k ? 'glow' : 'metal', horn(P, (u) => w * (1 - u * 0.75), (u) => w * (1 - u * 0.75), 34, 5), c, { k: k || 1 }); } };
    if (t === 0) { b.add('metal', rev([[0, -0.74], [0.038, -0.7], [0.038, -0.54], [0, -0.54]], 12), st); for (let i = 0; i < 2; i++) b.add('metal', tube(coil(0.045, -0.7, -0.55, 1.5, 10).map(([x, y, z]) => (i ? [-x, y, -z] : [x, y, z])), 0.019, 26, 5), '#dfe7ef'); }
    if (t === 1) { for (let i = 0; i < 4; i++) b.add('metal', rev([[0, -0.715 + i * 0.04], [0.045 + i * 0.034, -0.705 + i * 0.04], [0.045 + i * 0.034, -0.675 + i * 0.04], [0, -0.675 + i * 0.04]], 20), i % 2 ? st : '#ffe08a'); b.add('metal', rev([[0, -0.74], [0.03, -0.705], [0, -0.705]], 8), '#ffffff'); for (const a of [0, Math.PI]) b.add('matte', horn([at3(0.05, a, -0.715), at3(0.1, a + 0.35, -0.64), at3(0.165, a + 0.7, -0.555)], K(0.022), K(0.022), 8, 5), '#1c2028'); }
    if (t === 2) b.add('metal', rev([[0, -0.74], [0.03, -0.7], [0, -0.68]], 8), '#ffd06a'); if (t === 2) each(3, (a) => { const g = (x) => x.rotateZ(0.95).translate(0.1, -0.645, 0), o = { spin: a }; b.add('metal', g(new THREE.ConeGeometry(0.095, 0.15, 12).rotateX(Math.PI)), st, o); for (let r = 0; r < 3; r++) each(9 - r * 2, (q) => { const rr = 0.088 - r * 0.028; b.add('metal', g(new THREE.ConeGeometry(0.018, 0.042, 4).rotateZ(-Math.PI / 2).translate(rr, 0.05 - r * 0.042, 0).rotateY(-q)), '#ffd06a', o); }); b.add('metal', horn([[0.14, -0.51, 0], [0.215, -0.56, 0], [0.2, -0.63, 0]], K(0.045), K(0.02), 5, 6), '#3a4352', o); });
    if (t === 3) { b.add('metal', rev([[0, -0.74], [0.03, -0.72], [0.12, -0.64], [0.205, -0.545], [0, -0.545]], 26), st); flute(0.205, -0.56, -0.725, 1.1, 0.034, '#ffc53d', 0, 3); flute(0.19, -0.575, -0.72, 1.1, 0.015, '#ff7a1a', 1.5, 3); each(8, (a) => b.add('metal', new THREE.ConeGeometry(0.024, 0.07, 5).rotateZ(-1.9), '#f4f8fc', { at: [0.212, -0.55, 0], spin: a })); }
  },
  'mui-hu-mam'(b, t) {
    // Hũ nhỏ bịt vải, hũ mắm tím chảy tràn, chum bụng to buộc dây, rồi cụm chum bật nắp xì mùi
    const jar = (x, z, s, c) => { const S = (g) => g.scale(s, 1, s).translate(x, 0, z), h = t > 2 && s < 0.9 ? 0.03 : 0; b.add('gloss', S(rev([[0, -0.74 + h], [0.06, -0.735 + h], [0.13, -0.695 + h], [0.155, -0.64], [0.13, -0.585], [0.09, -0.56], [0.095, -0.54], [0, -0.54]], t > 2 ? 14 : 24, 60)), c); b.add('matte', S(torus(0.146, 0.008, 4, 26).translate(0, -0.61, 0)), '#f0d8a0'); };
    if (t < 3) jar(0, 0, [0.85, 1.1, 1.45][t], ['#e08a4a', '#5a9ae8', '#e8a02a'][t]); else { jar(0, 0, 0.95, '#ffc53d'); each(3, (a) => jar(0.13 * Math.cos(a), 0.13 * Math.sin(a), 0.68, '#a83ad8')); }
    const lid = [0.1, 0.13, 0.17, 0.11][t]; if (t !== 1) { b.add('matte', plate(wavy(lid, 0.022, 9, 54), { y: -0.545, h: 0.028, bevel: 0.008, seg: 1 }), ['#e02a3a', '', '#3f9a3a', '#3f9a3a'][t]); b.add('matte', torus(lid * 0.88, 0.012, 5, 22), '#e8c878', { at: [0, -0.55, 0] }); }
    if (t === 1) { b.add('gloss', rev([[0.13, -0.56], [0.12, -0.525], [0.06, -0.51], [0, -0.508]], 22, 60), '#b05ac0'); each(5, (a, i) => b.add('gloss', horn([at3(0.11, a, -0.545), at3(0.165, a, -0.6), at3(0.168, a, -0.64 - (i % 2) * 0.03)], (u) => 0.022 + 0.012 * u, K(0.016), 6, 6), '#b05ac0')); }
    if (t === 2) { each(4, (a) => b.add('matte', horn([at3(0.14, a, -0.55), at3(0.232, a, -0.63), at3(0.15, a, -0.715)], K(0.012), K(0.01), 8, 5), '#e8c878')); b.add('gloss', plate([[-0.055, -0.055], [0.055, -0.055], [0.055, 0.055], [-0.055, 0.055]], { y: 0, h: 0.012, bevel: 0 }).rotateX(Math.PI / 4).rotateZ(-Math.PI / 2), '#e3182a', { at: [0.225, -0.64, 0], spin: 0.8 }); }
    if (t > 0) each([0, 3, 4, 6][t], (a, i) => { const q = a + 0.5, e = t === 1 ? 0.02 : 0; b.add('glow', tube([at3(0.12, q, -0.525), at3(0.18 - e, q + 0.25, -0.53), at3(0.205 - e, q - 0.15, -0.57), at3(0.222 - e, q + 0.2, -0.615), at3(0.222 - e, q - 0.05, -0.66)], 0.015, 14, 5), '#8ae01a', { k: 1.1 }); b.add('glow', ball(0.026, 6, 5), '#c8ff5a', { k: 1.2, at: at3(0.21 - e, q - 0.05, -0.67) }); });
  },
  'mui-chau-chau'(b, t) {
    // Châu chấu: nhỏ xanh, to thêm cánh, giáp gai chân nâu, rồi bốn chân đá có cánh điện
    const g = ['#7ac83a', '#3fae2a', '#2a7a34', '#1a5ae0'][t], l = ['#a8e05a', '#d8e04a', '#e07a1e', '#ffc53d'][t], s = [0.82, 0.95, 1, 1][t];
    cap(b, ['#4a6a2a', '#4a6a2a', '#5a3a1c', '#1b2f58'][t], 0.12);
    b.add('gloss', horn([[-0.21 * s, -0.6, 0], [-0.1 * s, -0.62, 0], [0.06 * s, -0.62, 0], [0.13 * s, -0.61, 0]], (u) => s * 0.07 * Math.sin(Math.PI * (0.14 + u * 0.66)), (u) => s * 0.075 * Math.sin(Math.PI * (0.14 + u * 0.66)), 14, 9), g); b.add('gloss', ball(0.068 * s, 12, 9), g, { scale: [0.9, 1.25, 0.85], at: [0.155 * s, -0.615, 0] });
    for (const q of [-1, 1]) { b.add('gloss', ball(0.026 * s, 8, 6), '#1a1410', { at: [0.175 * s, -0.59, 0.05 * s * q] }); b.add('gloss', horn([[0.18 * s, -0.56, 0.02 * q], [0.21 * s, -0.525, 0.06 * q], [0.15 * s, -0.505, 0.13 * q]], K(0.006), K(0.006), 7, 4), l); }
    b.add('gloss', rev([[0, -0.74], [0.02, -0.735], [0.035, -0.69], [0.03, -0.64], [0, -0.64]], 12), l);
    const legs = t === 3 ? [[-0.02, 0.17], [-0.07, 0.11]] : [[-0.04, 0.15]];
    for (const [x, z] of legs) for (const q of [-1, 1]) { const kx = x - 0.12 * s, k = [kx, -0.525, z * 1.15 * q], w = [0.032, 0.04, 0.046, 0.042][t]; b.add('gloss', horn([[x + 0.07, -0.63, 0.05 * q], [(x + kx) / 2, -0.57, z * 0.85 * q], k], (u) => w * (1.1 - u * 0.6), (u) => w * (1.1 - u * 0.6), 8, 7), l); b.add('gloss', horn([k, [kx + 0.06, -0.63, z * 1.3 * q], [kx + 0.13, -0.735, z * 1.25 * q]], K(0.014), K(0.014), 7, 5), g); b.add('gloss', horn([[kx + 0.1, -0.732, z * 1.25 * q], [kx + 0.17, -0.734, z * 1.28 * q], [kx + 0.21, -0.734, z * 1.2 * q]], taper(0.018, 0.5), K(0.006), 4, 4), g); if (t > 1) for (let i = 1; i < 4; i++) b.add('metal', new THREE.ConeGeometry(0.011, 0.045, 4).rotateX(0.9 * q), '#ffe8b0', { at: [kx + 0.045 * i, -0.55 - i * 0.045, z * 1.35 * q] }); }
    if (t === 2) for (let i = 0; i < 4; i++) b.add('metal', new THREE.ConeGeometry(0.026, 0.09, 5).rotateZ(Math.PI + (i - 1.5) * 0.35), '#ffc53d', { at: [-0.1 + i * 0.07, -0.69, 0] }); if (t === 2) { b.add('gloss', torus(0.052, 0.02, 6, 16).rotateX(Math.PI / 2), '#e3182a', { at: [0.165, -0.668, 0.0] }); b.add('metal', cyl(0.03, 0.03, 0.07, 8).rotateX(Math.PI / 2), '#ffc53d', { at: [0.165, -0.668, 0] }); for (const q of [-1, 1]) b.add('gloss', horn([[-0.02, -0.57, 0.12 * q], [-0.13, -0.53, 0.2 * q], [-0.2, -0.52, 0.12 * q]], leaf(0.05), leaf(0.03), 6, 5), '#e3182a'); }
    if (t === 2) b.add('metal', horn([[0.2, -0.6, 0], [0.245, -0.63, 0], [0.24, -0.69, 0]], taper(0.035, 0.5), taper(0.035, 0.5), 5, 6), '#ffc53d');
    if (t === 1 || t === 3) for (const q of [-1, 1]) b.add(t === 3 ? 'glow' : 'gloss', horn([[0.06, -0.57, 0.04 * q], [0.0, -0.545, 0.14 * q], [t > 2 ? 0.03 : -0.05, -0.52, 0.24 * q]], leaf(t > 2 ? 0.085 : 0.065), leaf(0.008), 8, 6), t === 3 ? '#5ad8ff' : '#ffd84a', { k: 1.2 });
    if (t === 3) for (const q of [-1, 1]) { const P = [[0.02, -0.7, 0.08], [-0.06, -0.67, 0.13], [-0.04, -0.7, 0.16], [-0.14, -0.66, 0.2]].map(([x, y, z]) => [x, y, z * q]); b.add('glow', horn(P, taper(0.016, 0.4), taper(0.016, 0.4), 9, 4), '#fff6a0', { k: 1.6 }); }
  },
  'mui-dem-tu'(b, t) {
    // Nam châm lơ lửng: một phiến, hai vành, ray chữ U, rồi đĩa bay sáu bầu sáng
    const c = '#35b8ff', r = [0.15, 0.19, 0.19, 0.235][t];
    cap(b, ['#39424f', '#2f3d5c', '#2f64c8', '#e6eef7'][t], [0.14, 0.15, 0.2, 0.15][t]);
    const mag = (y, q, h) => { b.add('gloss', sector(0.05, q, 0.02, Math.PI - 0.02, { y, h, bevel: 0.01, seg: 1, n: 16 }), '#e3182a'); b.add('gloss', sector(0.05, q, Math.PI + 0.02, TAU - 0.02, { y, h, bevel: 0.01, seg: 1, n: 16 }), '#1f5fd0'); };
    b.add('glow', cyl(r * 0.5, r * 0.5, 0.02, 20), '#c8f4ff', { k: 1.4, at: [0, -0.59, 0] });
    if (t === 0) { mag(-0.68, r, 0.06); b.add('glow', torus(r * 0.8, 0.01, 5, 28), c, { k: 1.5, at: [0, -0.6, 0] }); }
    if (t === 1) { mag(-0.645, r, 0.04); mag(-0.72, r * 0.72, 0.04); for (const [y, q] of [[-0.585, 0.17], [-0.665, 0.14]]) b.add('glow', torus(q, 0.011, 5, 28), c, { k: 1.5, at: [0, y, 0] }); }
    if (t === 2) { b.add('gloss', box(0.44, 0.05, 0.18, 0.018), '#f4f8fc', { at: [0, -0.625, 0] }); b.add('gloss', box(0.445, 0.016, 0.184), '#e3182a', { at: [0, -0.625, 0] }); for (const q of [-1, 1]) { b.add('metal', box(0.42, 0.075, 0.035, 0.01), '#4a5464', { at: [0, -0.68, 0.115 * q] }); b.add('glow', box(0.38, 0.014, 0.05), c, { k: 1.6, at: [0, -0.715, 0.09 * q] }); } b.add('metal', box(0.12, 0.03, 0.16, 0.008), '#8a95a5', { at: [0, -0.7, 0] }); }
    if (t === 3) { b.add('metal', rev([[0.06, -0.7], [0.16, -0.68], [r, -0.625], [0.17, -0.585], [0.09, -0.57], [0, -0.57]], 34), '#c8d4e4'); b.add('glass', ball(0.1, 16, 8), '#7dffea', { scale: [1, 0.45, 1], at: [0, -0.695, 0] }); each(6, (a) => { b.add('glow', ball(0.026, 8, 6), '#ffe06a', { k: 1.6, at: at3(0.178, a, -0.665) }); b.add('metal', horn([at3(0.19, a + 0.5, -0.6), at3(0.232, a + 0.5, -0.585), at3(0.24, a + 0.5, -0.545)], taper(0.03, 0.6), taper(0.014, 0.6), 4, 5), '#ffc53d'); }); b.add('glow', torus(0.222, 0.01, 5, 36), c, { k: 1.7, at: [0, -0.628, 0] }); }
    b.add('metal', rev([[0, -0.74], [0.03, -0.73], [0.045, -0.7], [0, -0.7]], 14), '#eaf4ff');
  },
};

// ───────────────────────────────── BỆ PHÓNG (dài khoảng 2, tâm ở gốc)
const LAUNCHERS = {
  'than-cong'(b, t) {
    // Thần công: một nòng gang, nòng đồng đai dày, ba nòng xoè, rồi năm nòng miệng rồng khạc lửa
    const mc = ['#4a4f58', '#b8722a', '#c8822a', '#ffb52e'][t], n = [1, 1, 3, 5][t], sc = [0.85, 1.05, 0.78, 0.66][t];
    for (let i = 0; i < n; i++) {
      const e = i - (n - 1) / 2, o = {}, up = 0.2 + (n > 1 ? 0.12 * (n / 2 - Math.abs(e)) : 0), T = (g) => g.scale(sc, sc, sc).rotateZ(-Math.PI / 2 + up).rotateY(-e * (n > 3 ? 0.2 : 0.3)).translate(-0.4, 0.12, e * (n > 3 ? 0.2 : 0.28)), A = (m, g, c, k) => b.add(m, T(g), c, { ...o, k });
      A('metal', rev([[0, -0.22], [0.12, -0.2], [0.24, -0.08], [0.25, 0.15], [0.21, 0.5], [0.165, 1.05], [0.21, 1.25], [0.26, 1.38], [0.24, 1.42], [0.13, 1.4], [0.12, 1.1], [0, 1.1]], [22, 22, 12, 8][t]), mc); A('metal', ball(0.075, 6, 4).translate(0, -0.27, 0), b.trim);
      for (const y of t > 2 ? [0.12, 0.8] : t ? [0.12, 0.48, 0.92] : [0.2]) A('metal', torus(0.262 - y * 0.075, 0.026, 4, [22, 22, 10, 8][t]).translate(0, y, 0), t ? b.trim : '#2b2f36');
      if (t === 0) A('matte', cyl(0.12, 0.12, 0.02, 14).translate(0, 1.36, 0), '#0b0c10'); else A('glow', cyl(0.125, 0.125, 0.02, 8).translate(0, 1.33, 0), '#ff7a1a', 1.3);
      if (t === 3) { for (const s of [-1, 1]) { A('metal', horn([[0.16, 1.15, 0.16 * s], [0.28, 1.0, 0.24 * s], [0.36, 0.78, 0.22 * s]], taper(0.055, 0.6), taper(0.055, 0.6), 2, 4), '#fff0b0'); } A('glow', horn([[0, 1.42, 0], [0.03, 1.6, 0.02], [0, 1.82, 0]], leaf(0.12), leaf(0.12), 4, 5), '#ff8a1a', 1.3); }
    }
    b.add('matte', plate([[-0.85, -0.22], [0.3, -0.26], [0.42, 0], [0.3, 0.26], [-0.85, 0.22]].map(([x, z]) => [x, z * [1, 1, 1.6, 2][t]]), { y: -0.3, h: 0.16, bevel: 0.03, seg: 1 }), ['#7a4a22', '#8a2a1c', '#7a1a1c', '#4a1030'][t]);
    for (const s of [-1, 1]) for (const x of t > 1 ? [-0.6, 0.12] : [-0.15]) { const w = t > 1 ? 0.25 : 0.34, z = [0.36, 0.36, 0.5, 0.6][t] * s; b.add('matte', torus(w, 0.055, t > 1 ? 4 : 5, t > 1 ? 12 : 24).rotateX(Math.PI / 2), '#5a3416', { at: [x, -0.35, z] }); for (let i = 0; i < (t > 1 ? 3 : 4); i++) b.add('matte', box(w * 2, 0.04, 0.04), '#8a5a2c', { rot: [0, 0, i * Math.PI / (t > 1 ? 3 : 4)], at: [x, -0.35, z] }); b.add('metal', cyl(0.07, 0.07, 0.1, 6).rotateX(Math.PI / 2), b.trim, { at: [x, -0.35, z] }); }
    miniTop(b, [0.72, -0.45, 0.1], 0.17, '#ff5a2a'); for (let i = 0; i < 4; i++) b.add('matte', ball(0.085, 6, 4), '#23262d', { at: i < 3 ? [-0.95 + i * 0.17, -0.6, 0.78] : [-0.78, -0.46, 0.78] });
  },
  'be-ten-lua'(b, t) {
    // Tên lửa đỏ trắng: một quả giấy trên que, hai quả trên giá vác, giàn sáu nòng, rồi tàu đẩy khổng lồ trên bệ
    const rk = (m, L, w, c, nose = '#e3182a', fins = 3) => { const A = (mt, g, col, k) => b.add(mt, g.applyMatrix4(m), col, { k }); A('gloss', rev([[0, -L / 2], [w * 0.8, -L / 2], [w, -L * 0.3], [w, L * 0.22], [0, L * 0.22]], 14), c); A('gloss', rev([[w, L * 0.22], [w * 0.8, L * 0.34], [w * 0.35, L * 0.46], [0, L * 0.5]], 14, 60), nose); A('gloss', cyl(w * 1.02, w * 1.02, L * 0.06, 14).translate(0, L * 0.08, 0), nose); each(fins, (a) => A('gloss', plate([[w * 0.8, L * 0.18], [w * 1.25, L * 0.25], [w * 2.1, L * 0.5], [w * 2.0, L * 0.58], [w * 0.8, L * 0.46]], { y: -0.012, h: 0.024, bevel: 0 }).rotateX(Math.PI / 2).rotateY(-a), nose)); A('glow', horn([[0, -L * 0.5, 0], [0.01, -L * 0.6, 0.01], [0, -L * 0.74, 0]], leaf(w * 0.75), leaf(w * 0.75), 4, 7), '#ff8a1a', 1.3); };
    const M = (x, y, z, rz = 0) => new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, z);
    if (t === 0) { rk(M(0.05, 0.2, 0, -0.5), 1.25, 0.13, '#f6f0e0'); b.add('matte', rod([-0.45, -0.8, 0], [0.25, 0.45, 0.16], 0.03), '#c8a060'); b.add('matte', rod([0.4, -0.8, 0.3], [0.02, 0.05, 0.12], 0.03), '#a87a40'); b.add('matte', rod([0.4, -0.8, -0.3], [0.02, 0.05, 0.12], 0.03), '#a87a40'); }
    if (t === 1) { for (const z of [-0.2, 0.2]) { rk(M(0.32, 0.3, z, -1.05), 1.15, 0.12, '#ffffff'); b.add('gloss', cyl(0.17, 0.17, 1.05, 18, true).rotateZ(-1.05), '#3a6a3a', { at: [-0.18, 0.02, z] }); for (const q of [-0.45, 0.4]) b.add('metal', torus(0.175, 0.025, 5, 18).rotateZ(-1.05), b.trim, { at: [-0.18 + q * 0.87, 0.02 + q * 0.5, z] }); } b.add('matte', box(0.3, 0.16, 0.5, 0.03), '#20242c', { at: [-0.2, -0.25, 0] }); b.add('matte', rod([-0.2, -0.3, 0], [-0.3, -0.8, 0], 0.07), '#20242c'); b.add('matte', rod([0.1, -0.12, 0], [0.12, -0.55, 0], 0.055), '#20242c'); }
    if (t === 2) { for (const z of [-0.36, 0, 0.36]) for (const q of [0, 1]) { const x = q * -0.22, y = q * 0.34; b.add('gloss', cyl(0.165, 0.165, 1.0, 12, true).rotateZ(-0.95), '#b8141e', { at: [x - 0.1, y - 0.05, z] }); rk(M(x + 0.24, y + 0.2, z, -0.95), 0.95, 0.115, '#ffffff', '#ffc21e', 0); } b.add('metal', box(1.1, 0.12, 1.15, 0.03), '#3a4352', { at: [-0.1, -0.75, 0] }); for (const z of [-0.5, 0.5]) b.add('metal', rod([-0.1, -0.7, z], [-0.15, 0.25, z], 0.06), '#ffc53d'); for (const x of [-0.5, 0.3]) for (const z of [-0.55, 0.55]) b.add('matte', cyl(0.16, 0.16, 0.12, 14).rotateX(Math.PI / 2), '#15181d', { at: [x, -0.82, z] }); }
    if (t === 3) { rk(M(0, 0.22, 0), 1.75, 0.24, '#ffffff', '#e3182a', 4); each(4, (a) => rk(M(0.36 * Math.cos(a + 0.785), -0.05, 0.36 * Math.sin(a + 0.785)), 0.95, 0.11, '#ffc53d', '#ff6a14', 0)); b.add('gloss', cyl(0.09, 0.09, 0.03, 14).rotateZ(Math.PI / 2), '#35b8ff', { at: [0.24, 0.42, 0] }); b.add('metal', plate(gear(8, 0.6, 0.78, { duty: 0.45 }), { y: -0.95, h: 0.12, bevel: 0.03, seg: 1 }), '#3a4352'); each(8, (a, i) => b.add('glow', horn([at3(0.15, a, -0.8), at3(0.5, a, -0.78), at3(0.85, a, -0.62)], leaf(0.13), leaf(0.1), 6, 6), i % 2 ? '#ffd23a' : '#ff5a12', { k: 1.2 })); for (const z of [-0.09, 0.09]) b.add('metal', rod([-0.7, -0.9, z], [-0.7, 0.75, z], 0.03), '#e3182a'); for (let i = 0; i < 6; i++) b.add('metal', rod([-0.7, -0.8 + i * 0.28, i % 2 ? 0.09 : -0.09], [-0.7, -0.52 + i * 0.28, i % 2 ? -0.09 : 0.09], 0.02, undefined, 5), '#ffffff'); b.add('metal', rod([-0.7, 0.35, 0], [-0.25, 0.35, 0], 0.03), '#e3182a'); }
    if (t < 3) miniTop(b, [[-0.55, -0.6, -0.35], [0.55, -0.62, 0.3], [0.72, -0.5, 0]][t], 0.17, '#35b8ff');
  },
  micro(b, t) {
    // Micro có dây, micro chân đế, micro vàng có cánh nhạc, rồi micro vương miện giữa hai loa kèn
    const X = (g) => (t === 0 ? g.rotateZ(-0.75) : g.rotateZ(t === 1 ? -0.35 : 0)), oy = t === 0 ? -0.05 : 0.25, A = (m, g, c, o = {}) => b.add(m, X(g).translate(0, oy, 0), c, o), gold = t > 1;
    A(gold ? 'metal' : 'matte', rev([[0, -0.75], [0.1, -0.75], [0.12, -0.7], [0.19, 0.12], [0.24, 0.2], [0.24, 0.26], [0, 0.26]], 24), gold ? '#ffb82e' : t ? '#e6ebf2' : '#23262e'); A('metal', torus(0.27, 0.04, 5, 16).translate(0, 0.27, 0), gold ? '#e3182a' : '#8a95a5');
    A('metal', ball(0.3, t > 2 ? 12 : 16, t > 2 ? 8 : 11).translate(0, 0.5, 0), gold ? '#fff0b8' : '#aeb8c6'); for (let i = 0; i < 5; i++) A('metal', torus(Math.max(0.05, 0.305 * Math.cos((i - 2) * 0.55)), 0.014, 3, 18).translate(0, 0.5 + 0.305 * Math.sin((i - 2) * 0.55), 0), gold ? '#c8801e' : '#5a6472'); for (let i = 0; i < 4; i++) A('metal', torus(0.305, 0.014, 3, 18).rotateX(Math.PI / 2).rotateY(i * Math.PI / 4).translate(0, 0.5, 0), gold ? '#c8801e' : '#5a6472');
    A(t ? 'glow' : 'gloss', box(0.05, 0.12, 0.05, 0.01).translate(0.16, -0.02, 0), t ? '#3affa0' : '#e3182a', { k: 1.4 });
    if (t === 0) b.add('matte', tube([[-0.5, -0.6, 0], [-0.7, -0.75, 0.1], [-0.4, -0.85, 0.4], [0.2, -0.8, 0.3], [0.5, -0.78, -0.1], [0.85, -0.7, 0.1]], 0.035, 40, 6), '#14161c');
    if (t === 1) { b.add('metal', rod([-0.15, -0.35, 0], [-0.1, -0.85, 0], 0.035), '#8a95a5'); b.add('gloss', rev([[0, -0.95], [0.5, -0.94], [0.48, -0.86], [0.1, -0.82], [0, -0.82]], 30), '#2a2f3a'); b.add('glow', torus(0.42, 0.025, 6, 36), '#ff4ac0', { k: 1.4, at: [-0.0, -0.87, 0] }); }
    const note = (x, y, z, s, c) => { b.add('glow', ball(0.09 * s, 8, 6), c, { k: 1.1, scale: [1.2, 0.8, 0.6], at: [x, y, z] }); b.add('glow', box(0.025 * s, 0.34 * s, 0.025 * s), c, { k: 1.1, at: [x + 0.09 * s, y + 0.17 * s, z] }); b.add('glow', box(0.15 * s, 0.05 * s, 0.025 * s), c, { k: 1.1, at: [x + 0.15 * s, y + 0.32 * s, z] }); };
    if (t >= 2) { b.add('metal', plate(gear(5, 0.18, 0.46, { duty: 0.02, slope: 0.48 }), { y: -0.86, h: 0.12, bevel: 0.03, seg: 1 }), '#e3182a'); for (const s of [-1, 1]) for (let i = 0; i < (t > 2 ? 4 : 3); i++) b.add('metal', horn([[0.16 * s, 0.1 - i * 0.12, 0], [0.5 * s, 0.28 - i * 0.14, 0], [(0.92 - i * 0.12) * s, 0.55 - i * 0.24, 0]], leaf(0.05), leaf(0.085), t > 2 ? 4 : 5, t > 2 ? 4 : 5), i % 2 ? '#fff0b8' : '#ffb82e'); note(0.55, 0.62, 0.15, 0.9, '#ff4ac0'); note(-0.85, 0.65, 0.1, 0.75, '#35d8ff'); }
    if (t === 3) { for (let i = 0; i < 7; i++) b.add('metal', horn([at3(0.2, i * TAU / 7, 0.98), at3(0.27, i * TAU / 7, 1.12), at3(0.33, i * TAU / 7, 1.28)], taper(0.075, 0.6), taper(0.03, 0.6), 3, 4), '#ffc53d'); b.add('metal', torus(0.2, 0.045, 5, 14), '#e3182a', { at: [0, 1.0, 0] }); b.add('metal', gem(0.09), '#7ff0ff', { at: [0, 1.12, 0] }); for (const s of [-1, 1]) { b.add('metal', rev([[0.06, 0], [0.1, 0.2], [0.24, 0.42], [0.36, 0.5], [0.33, 0.51], [0.08, 0.25], [0, 0.2]], 11).rotateZ(-1.35 * s).translate(0.35 * s, -0.55, 0.15), '#ff7a2a'); b.add('glow', torus(0.34, 0.022, 3, 14).translate(0, 0.51, 0).rotateZ(-1.35 * s).translate(0.35 * s, -0.55, 0.15), '#ffe06a', { k: 1.4 }); } }
    miniTop(b, t === 0 ? [0.5, -0.62, 0.5] : [0.62, -0.72, 0.42], 0.17, '#35b8ff');
  },
  'khinh-khi-cau'(b, t) {
    // Khinh khí cầu: trơn, sọc, cánh hoa có cờ, rồi chùm ba quả trên mây
    const bal = (x, y, z, s, cs, k) => { for (let i = 0; i < k; i++) { const g = new THREE.LatheGeometry([[0.1, -0.62], [0.26, -0.42], [0.47, -0.1], [0.52, 0.12], [0.42, 0.38], [0.2, 0.53], [0, 0.56]].map(([r, q]) => new THREE.Vector2(r, q)), 4, i / k * TAU, TAU / k), P = g.attributes.position; if (t >= 1) for (let j = 0; j < P.count; j++) { const u = Math.floor(j / 7) / 4, f = 1 + 0.09 * Math.sin(u * Math.PI); P.setX(j, P.getX(j) * f); P.setZ(j, P.getZ(j) * f); } g.computeVertexNormals(); g.scale(s, s, s); b.add('gloss', g, cs[i % cs.length], { at: [x, y, z] }); } b.add('metal', torus(0.105 * s, 0.018, 4, 12), b.trim, { at: [x, y - 0.62 * s, z] }); };
    const y0 = 0.38, by = -0.55; if (t < 3) bal(0, y0, 0, [0.85, 1.05, 1.12][t], [['#25c8a0'], ['#12b088', '#f6fff8'], ['#12b088', '#ffc21e', '#0f8ad8', '#ff5a6a']][t], [8, 10, 12][t]); else { bal(0, 0.55, 0, 0.9, ['#12d0a0', '#fff6d8'], 10); bal(-0.55, 0.2, 0.2, 0.62, ['#0f8ad8', '#c8f4ff'], 8); bal(0.55, 0.2, 0.2, 0.62, ['#ffb51e', '#fff0c8'], 8); }
    const ty = t === 3 ? 0.0 : y0 - 0.62 * [0.85, 1.05, 1.12][t]; b.add('matte', rev([[0, by - 0.24], [0.16, by - 0.24], [0.2, by], [0.17, by], [0.14, by - 0.1], [0, by - 0.1]], 14), '#a8692c'); b.add('matte', torus(0.19, 0.03, 5, 20), t > 1 ? '#ffc53d' : '#6a3a14', { at: [0, by, 0] }); each(4, (a) => b.add('matte', rod(at3(0.18, a, by), at3(0.1, a, ty), 0.012, undefined, 4), '#e8d8b0')); flame(b, [0, by + 0.12, 0], [0.01, by + 0.24, 0.01], [0, by + 0.42, 0], 0.07);
    miniTop(b, [0, by + 0.02, 0], 0.14, '#ffc21e'); if (t >= 1) for (const a of [0.8, 2.4, 4, 5.5]) b.add('matte', ball(0.06, 8, 6), '#d8b878', { scale: [1, 1.4, 1], at: at3(0.22, a, by - 0.12) });
    if (t === 2) { each(12, (a, i) => b.add('gloss', plate([[0, -0.06], [0.0, 0.06], [0.16, 0]], { y: 0, h: 0.014, bevel: 0 }).rotateZ(-Math.PI / 2 + 0.3), ['#ff5a6a', '#ffffff'][i % 2], { at: [0.5, 0.18, 0], spin: a })); b.add('gloss', horn([[0, 1.0, 0], [0.18, 1.08, 0], [0.36, 1.02, 0]], leaf(0.01), leaf(0.07), 6, 4), '#e3182a'); b.add('metal', rod([0, 0.95, 0], [0, 1.14, 0], 0.015), '#ffc53d'); }
    if (t === 3) { for (const [x, z, s] of [[-0.75, 0.1, 0.24], [-0.45, 0.35, 0.28], [0, 0.45, 0.24], [0.45, 0.35, 0.28], [0.78, 0.1, 0.22], [-0.3, -0.3, 0.26], [0.35, -0.3, 0.26]]) b.add('gloss', ball(s, 8, 5), '#ffffff', { scale: [1.2, 0.7, 1], at: [x, -0.86, z] }); b.add('metal', plate(gear(8, 0.09, 0.2, { duty: 0.02, slope: 0.48 }), { y: 0, h: 0.03, bevel: 0.008, seg: 1 }).rotateX(Math.PI / 2), '#ffc53d', { at: [0, 0.6, 0.5] }); each(2, (a) => b.add('matte', rod([0.12 * Math.cos(a), by, 0], [0.55 * Math.cos(a), -0.18, 0.2], 0.012, undefined, 4), '#e8d8b0')); }
  },
  'ong-xi-dong'(b, t) {
    // Ống trúc: một ống, thêm lông chim và bầu thuốc, ba ống ghép, rồi ống miệng rắn khạc chùm tiêu
    const c = ['#c8b04a', '#a8c04a', '#4a9a3a', '#1f6a3a'][t], up = 0.45, T = (g, z = 0) => g.rotateZ(up).translate(0, 0, z), pipe = (z, y, L) => { b.add('gloss', T(cyl(0.105, 0.115, L, 12).rotateZ(Math.PI / 2).translate(0, y, 0), z), c); for (let i = 0; i < 5; i++) b.add('matte', T(torus(0.112, 0.022, t > 1 ? 3 : 4, 10).rotateZ(Math.PI / 2).translate(-L / 2 + (i + 0.02) * L / 4.05, y, 0), z), t > 1 ? '#ffc53d' : '#7a6a1e'); b.add('matte', T(cyl(0.08, 0.08, 0.012, 12).rotateZ(Math.PI / 2).translate(L / 2 + 0.002, y, 0), z), '#0b0c10'); };
    if (t < 2) pipe(0, 0, 1.85); else { pipe(0, 0.13, 1.9); pipe(-0.12, -0.07, 1.65); pipe(0.12, -0.07, 1.65); }
    const dart = (x, y, z, a, s = 1) => { const D = (m, g, col, k) => b.add(m, g.scale(s, s, s).rotateZ(a).translate(x, y, z), col, { k }); D('metal', rod([0, 0, 0], [0.34, 0, 0], 0.012, 0.002, 5), '#f4f8fc'); D('gloss', new THREE.ConeGeometry(0.07, 0.16, 8).rotateZ(-Math.PI / 2).translate(-0.05, 0, 0), '#e3182a'); D('glow', ball(0.028, 7, 5).scale(2, 1, 1).translate(0.25, 0, 0), '#a8f03a', 1.5); };
    if (t < 3) dart(0.95, 0.52, 0, up + 0.05, 1.5); if (t === 2) { dart(0.95, 0.24, 0.3, 0.2, 1.3); dart(0.95, 0.24, -0.3, 0.2, 1.3); }
    if (t >= 1) for (let i = 0; i < 3; i++) for (const q of [-1, 1]) b.add('gloss', horn([[0.42 - i * 0.14, 0.1 - i * 0.06, 0.08 * q], [0.36 - i * 0.18, -0.2 - i * 0.05, (0.2 + i * 0.03) * q], [0.2 - i * 0.24, -0.5 - i * 0.05, (0.24 + i * 0.03) * q]], leaf(0.08), leaf(0.016), 5, 4), ['#e3182a', '#ffc21e', '#1f8ce6'][i % 3]);
    b.add('gloss', rev([[0, -0.2], [0.13, -0.17], [0.17, -0.05], [0.12, 0.05], [0.07, 0.1], [0.1, 0.18], [0.06, 0.25], [0, 0.26]], 18, 60), t ? '#6a3aa0' : '#d89a4a', { at: [-0.5, -0.5, 0.05], scale: t ? 1.15 : 0.9 }); b.add('matte', rod([-0.5, -0.25, 0.05], [-0.42, -0.12, 0.02], 0.014, undefined, 5), '#e8d8b0'); if (t) b.add('glow', torus(0.165, 0.016, 5, 20), '#a8f03a', { k: 1.4, at: [-0.5, -0.56, 0.05] });
    if (t === 3) { const H = (m, g, col, k) => b.add(m, g.rotateZ(up).translate(0.82, 0.42, 0), col, { k }); H('gloss', ball(0.2, 11, 7).scale(1.35, 0.8, 1.1), '#2fae4a'); for (const s of [-1, 1]) { H('gloss', horn([[0.1, 0.06 * s, 0], [0.3, 0.17 * s, 0], [0.46, 0.2 * s, 0]], taper(0.15, 0.35), taper(0.07, 0.4), 7, 7), '#2fae4a'); H('metal', horn([[0.38, 0.13 * s, 0.05], [0.41, 0.05 * s, 0.05], [0.4, -0.0, 0.05]], taper(0.022, 0.6), taper(0.022, 0.6), 4, 5), '#ffffff'); H('glow', ball(0.045, 8, 6).translate(0.12, 0.13, 0.13 * s), '#ffd21e', 1.5); H('gloss', horn([[0, 0.02, 0.15 * s], [-0.1, 0.03, 0.4 * s], [-0.32, 0.02, 0.46 * s]], leaf(0.17), leaf(0.035), 8, 6), '#a8e04a'); } for (let i = -2; i <= 2; i++) { b.add('glow', rod([1.05, 0.55 + i * 0.05, i * 0.05], [1.36, 0.68 + i * 0.13, i * 0.12], 0.03, 0.004, 5), '#c8ff4a', { k: 1.4 }); }
      const P = Array.from({ length: 10 }, (_, i) => [-0.82 + i * 0.16, -0.38 + i * 0.083 + 0.24 * Math.sin(i * 1.5), 0.25 * Math.cos(i * 1.5)]); b.add('gloss', horn(P, (u) => 0.025 + 0.05 * u, (u) => 0.025 + 0.05 * u, 22, 5), '#2fae4a'); }
    miniTop(b, [0.15, -0.55, 0], 0.17, '#8fe03a');
  },
  'mu-ao-thuat'(b, t) {
    // Mũ chóp: mũ trơn và đũa, thỏ chui ra, xoè bài và bồ câu, rồi mũ quái há miệng nuốt sao
    const c = ['#20222a', '#20222a', '#3a1470', '#5a10a0'][t], h = [0.62, 0.62, 0.8, 0.85][t], r = [0.42, 0.44, 0.44, 0.5][t], y = -0.55; // mũ lật ngửa, vành ở trên
    b.add('gloss', rev([[0, y - 0.1], [r * 0.95, y - 0.1], [r * 0.88, y + h * 0.4], [r, y + h], [r - 0.05, y + h], [r * 0.82, y + h * 0.45], [0, y + h * 0.45]], 36), c); b.add('gloss', rev([[r - 0.04, y + h - 0.02], [r + 0.26, y + h + 0.03], [r + 0.3, y + h + 0.1], [r + 0.25, y + h + 0.08], [r - 0.04, y + h + 0.03]], 40, 60), c); b.add('gloss', rev([[r * 0.905, y + h * 0.5], [r * 1.02, y + h * 0.88], [r * 1.0, y + h * 0.9]], 36), ['#e3182a', '#e3182a', '#ffc53d', '#ffc53d'][t]);
    b.add(t > 1 ? 'glow' : 'matte', cyl(r * 0.85, r * 0.85, 0.02, 28), t > 1 ? '#b04bff' : '#0a0a10', { k: 1.1, at: [0, y + h - 0.08, 0] });
    b.add('gloss', rod([-0.85, -0.5, 0.45], [0.35, -0.35, 0.75], 0.035), '#14161c'); b.add('gloss', rod([0.35, -0.35, 0.75], [0.52, -0.33, 0.79], 0.037), '#ffffff'); if (t) b.add('glow', plate(gear(4, 0.035, 0.15, { duty: 0.02, slope: 0.48 }), { y: 0, h: 0.02, bevel: 0 }).rotateX(Math.PI / 2), '#ffe06a', { k: 1.5, at: [0.6, -0.32, 0.8] });
    const top = y + h; if (t === 1 || t === 2) { const x = t === 2 ? 0.05 : 0; b.add('gloss', ball(0.21, 14, 10), '#ffffff', { at: [x, top + 0.13, 0.05] }); for (const s of [-1, 1]) { b.add('gloss', horn([[x + 0.08 * s, top + 0.26, 0], [x + 0.13 * s, top + 0.48, -0.02], [x + (s > 0 ? 0.3 : -0.14), top + 0.68, 0]], leaf(0.07), leaf(0.035), 7, 7), '#ffffff'); b.add('gloss', horn([[x + 0.08 * s, top + 0.3, 0.035], [x + 0.13 * s, top + 0.48, 0.02], [x + (s > 0 ? 0.26 : -0.14), top + 0.62, 0.035]], leaf(0.035), leaf(0.012), 6, 5), '#ff9ab8'); b.add('gloss', ball(0.032, 8, 6), '#e3182a', { at: [x + 0.08 * s, top + 0.17, 0.235] }); } b.add('gloss', ball(0.028, 7, 5), '#ff7a9a', { at: [x, top + 0.1, 0.265] }); }
    if (t === 2) { for (let i = 0; i < 5; i++) { const a = 0.5 + i * 0.22; b.add('gloss', plate([[-0.11, 0], [0.11, 0], [0.11, 0.36], [-0.11, 0.36]], { y: 0, h: 0.014, bevel: 0 }).rotateX(-Math.PI / 2).rotateZ(a - 0.2).translate(-0.22 - i * 0.05, top + 0.02, -0.1 - i * 0.025), i % 2 ? '#e3182a' : '#ffffff'); } for (const s of [-1, 1]) b.add('gloss', horn([[0.55, top + 0.35, 0], [0.66, top + 0.48, 0.12 * s], [0.6, top + 0.62, 0.32 * s]], leaf(0.09), leaf(0.025), 6, 6), '#f4f8ff'); b.add('gloss', horn([[0.4, top + 0.28, 0], [0.55, top + 0.34, 0], [0.74, top + 0.38, 0]], leaf(0.07), leaf(0.07), 7, 7), '#f4f8ff'); }
    if (t === 3) { each(12, (a) => { b.add('gloss', new THREE.ConeGeometry(0.075, 0.24, 6), '#fff6e0', { at: at3(r + 0.02, a, top + 0.13), rot: [0, 0, 0] }); }); for (const s of [-1, 1]) { b.add('glow', ball(0.095, 12, 8), '#ffd21e', { k: 1.5, at: [0.18 * s, y + h * 0.35, r * 0.88] }); b.add('gloss', ball(0.045, 8, 6), '#14161c', { scale: [0.6, 1.3, 1], at: [0.18 * s, y + h * 0.35, r * 0.88 + 0.075] }); b.add('metal', horn([[0.42 * s, y + 0.25, 0], [0.75 * s, y + 0.2, 0.05], [0.92 * s, y + 0.55, 0.05]], taper(0.1, 0.6), taper(0.1, 0.6), 8, 7), '#ffc53d'); } b.add('gloss', horn([[0, top - 0.02, 0.2], [0.05, top + 0.15, 0.55], [0.1, top - 0.1, 0.82], [0.08, top - 0.4, 0.86]], (u) => 0.13 * (1.1 - u * 0.5), K(0.035), 12, 7), '#ff4a7a'); for (let i = 0; i < 6; i++) b.add('glow', plate(gear(4, 0.03, 0.12, { duty: 0.02, slope: 0.48 }), { y: 0, h: 0.02, bevel: 0 }).rotateX(Math.PI / 2 - 0.4), i % 2 ? '#7ff0ff' : '#ffe06a', { k: 1.4, at: [0.3 * Math.cos(i * 2.1), top + 0.32 + i * 0.09, 0.25 * Math.sin(i * 2.1)] }); }
    miniTop(b, t === 0 ? [0, y + h + 0.12, 0] : [-0.72, -0.62, -0.1], 0.18, '#b04bff');
  },
  'may-ban-da'(b, t) {
    // Máy bắn đá: khung cọc thô, có bánh xe, bản công thành bọc sắt, rồi hai cần nung đá đỏ
    const w = ['#a8743a', '#8a5a2c', '#6a3a1c', '#5a2a20'][t], W = [0.3, 0.34, 0.4, 0.46][t], bm = (a, q, r = 0.05, c = w) => b.add('matte', rod(a, q, r, r, 7), c);
    for (const s of [-1, 1]) { bm([-0.85, -0.6, W * s], [0.75, -0.6, W * s], 0.07); bm([-0.35, -0.6, W * s], [0.05, 0.3, W * s], 0.06); bm([0.5, -0.6, W * s], [0.05, 0.3, W * s], 0.06); } for (const x of [-0.8, 0, 0.7]) bm([x, -0.6, -W], [x, -0.6, W], 0.055); bm([0.05, 0.28, -W - 0.08], [0.05, 0.28, W + 0.08], 0.06, t > 1 ? '#3a4352' : '#7a4a22');
    if (t) for (const x of [-0.6, 0.5]) for (const s of [-1, 1]) { b.add('matte', cyl(0.24, 0.24, 0.08, 14).rotateX(Math.PI / 2), '#b9824a', { at: [x, -0.68, (W + 0.13) * s] }); b.add(t > 1 ? 'metal' : 'matte', torus(0.23, 0.035, 4, 14).rotateX(Math.PI / 2), t > 1 ? '#5a6472' : '#5a3416', { at: [x, -0.68, (W + 0.13) * s] }); b.add('metal', cyl(0.06, 0.06, 0.12, 8).rotateX(Math.PI / 2), b.trim, { at: [x, -0.68, (W + 0.13) * s] }); }
    const s = b.sub(), arms = t > 2 ? [-0.2, 0.2] : [0], rs = [0.17, 0.2, 0.26, 0.23][t], Q = seeded(4 + t);
    for (const z of arms) {
      s.add('matte', rod([0.5, 0.55 - 0.28, z], [-0.75, 0.42, z], 0.075, 0.05, 7), '#c8925a'); for (let i = 0; i < 3; i++) s.add(t > 1 ? 'metal' : 'matte', torus(0.075, 0.02, 5, 12).rotateZ(Math.PI / 2 + 0.1), t > 1 ? b.trim : '#e8d8b0', { at: [-0.05 - i * 0.2, 0.33 + i * 0.03, z] });
      s.add('matte', rev([[0, 0], [rs * 0.8, 0.02], [rs * 1.15, 0.13], [rs * 1.05, 0.13], [0, 0.05]], 14), t > 1 ? '#3a4352' : '#7a4a22', { at: [-0.8, 0.4, z] });
      const g = new THREE.IcosahedronGeometry(rs, 1), P = g.attributes.position, mp = new Map(); for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => v.toFixed(3)).join(); if (!mp.has(k)) mp.set(k, 0.86 + Q() * 0.24); const f = mp.get(k); P.setXYZ(i, P.getX(i) * f, P.getY(i) * f, P.getZ(i) * f); } g.computeVertexNormals(); s.add('matte', g, t > 2 ? '#3a2420' : '#8f8d84', { at: [-0.8, 0.5 + rs * 0.6, z] });
      if (t > 2) for (let i = 0; i < 4; i++) s.add('glow', horn([[0, rs * 1.0, 0], [rs * 0.7, rs * 0.72, 0.03], [rs * 1.03, 0.05, 0]].map(([x, y, q]) => [x, y, q]), taper(0.03, 0.3), taper(0.02, 0.3), 3, 4).rotateY(i * 1.6 + 0.4), '#ff6a1a', { k: 1.5, at: [-0.8, 0.5 + rs * 0.6, z] });
      s.add(t > 1 ? 'metal' : 'matte', box(0.26, 0.3, arms.length > 1 ? 0.3 : 0.36, 0.03), t > 1 ? '#5a6472' : '#8f8d84', { at: [0.52, 0.12, z] });
    }
    if (t === 2) { b.add('metal', plate([[-0.5, 0], [0.5, 0], [0.5, 0.42], [0, 0.6], [-0.5, 0.42]], { y: 0, h: 0.06, bevel: 0.02, seg: 1 }).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), '#8a1a1c', { at: [0.9, -0.62, 0] }); b.add('metal', gem(0.13), '#ffc53d', { at: [0.96, -0.3, 0], scale: [0.4, 1, 1] }); } if (t === 3) for (let i = -2; i <= 2; i++) b.add('metal', horn([[0.75, -0.6, i * 0.18], [0.95, -0.52, i * 0.2], [1.12, -0.3, i * 0.22]], taper(0.07, 0.6), taper(0.07, 0.6), 5, 6), '#ffc53d');
    for (let i = 0; i < 2 + t; i++) b.add('matte', ball(0.11, 6, 4), '#7d7a70', { at: [-0.3 + i * 0.2, -0.5, 0.1 * (i % 2 ? 1 : -1)] }); miniTop(s, [-0.45, 0.56, arms[0] ? 0 : 0.0], 0.15, '#e0a63a'); b.anim((q) => { s.group.rotation.z = 0.05 * Math.sin(q * 2); });
  },
  'can-cau'(b, t) {
    // Cần cẩu: cột tời gỗ sắt, xe bánh xích, cẩu tháp chữ T, rồi tháp đôi nhấc cả ngôi nhà
    const Y = '#ffb51e', lat = (a, q, w, n, c = Y) => { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...q).sub(A), U = Math.abs(D.y) > Math.abs(D.x) ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), p = (u, i, j) => { const v = A.clone().addScaledVector(D, u).addScaledVector(U, i * w).addScaledVector(Z, j * w); return [v.x, v.y, v.z]; }; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.add('metal', rod(p(0, i, j), p(1, i, j), 0.022, undefined, 4), c); for (let k = 0; k < n; k++) { const s = k % 2 ? 1 : -1; for (const j of [-1, 1]) b.add('metal', rod(p(k / n, s, j), p((k + 1) / n, -s, j), 0.014, undefined, 4), c); for (const i of [-1, 1]) b.add('metal', rod(p(k / n, i, s), p((k + 1) / n, i, -s), 0.014, undefined, 4), c); } };
    const hook = (x, y0, y1, load) => { b.add('matte', rod([x, y0, 0.02], [x, y1 + 0.16, 0], 0.012, undefined, 4), '#14161c'); b.add('metal', box(0.1, 0.1, 0.07, 0.02), '#e3182a', { at: [x, y1 + 0.13, 0] }); b.add('metal', torus(0.065, 0.02, 6, 14, 4.6).rotateX(Math.PI / 2), '#dfe7ef', { at: [x, y1 + 0.03, 0] }); load(); };
    if (t === 0) { b.add('matte', plate(circ(0.42, 20, -0.35), { y: -0.9, h: 0.14, bevel: 0.03, seg: 1 }), '#5a6472'); b.add('metal', rod([-0.35, -0.8, 0], [-0.32, 0.55, 0], 0.09), Y); b.add('metal', rod([-0.33, 0.3, 0], [0.7, 0.85, 0], 0.06), Y); b.add('metal', rod([-0.34, -0.2, 0], [0.2, 0.55, 0], 0.035), '#8a95a5'); b.add('metal', cyl(0.12, 0.12, 0.3, 14).rotateX(Math.PI / 2), '#8a95a5', { at: [-0.35, -0.45, 0] }); hook(0.68, 0.82, -0.1, () => miniTop(b, [0.68, -0.3, 0], 0.27, '#35b8ff')); }
    if (t === 1) { for (const z of [-0.34, 0.34]) { b.add('matte', plate(smooth([[-0.85, 0], [-0.7, -0.15], [0.35, -0.15], [0.5, 0], [0.35, 0.15], [-0.7, 0.15]], 30), { y: -0.1, h: 0.2, bevel: 0.03, seg: 1 }).rotateX(Math.PI / 2), '#20242c', { at: [0, -0.75, z] }); for (let i = 0; i < 5; i++) b.add('metal', cyl(0.085, 0.085, 0.22, 10).rotateX(Math.PI / 2), '#8a95a5', { at: [-0.68 + i * 0.25, -0.75, z] }); } b.add('gloss', box(0.95, 0.35, 0.55, 0.05), Y, { at: [-0.25, -0.4, 0] }); b.add('glass', box(0.34, 0.32, 0.3, 0.03), '#8fe0ff', { at: [0.0, -0.08, 0.12] }); b.add('gloss', box(0.38, 0.05, 0.34, 0.01), '#e3182a', { at: [0.0, 0.1, 0.12] }); lat([-0.2, -0.25, -0.08], [0.78, 0.95, -0.08], 0.065, 7); hook(0.78, 0.95, 0.05, () => miniTop(b, [0.78, -0.15, 0], 0.27, '#35b8ff')); b.add('gloss', box(0.25, 0.3, 0.5, 0.04), '#e3182a', { at: [-0.75, -0.3, 0] }); }
    if (t >= 2) { const xs = t === 2 ? [-0.3] : [-0.55, 0.55]; for (const x of xs) { lat([x, -0.85, 0], [x, 0.62, 0], 0.09, 6, t === 2 ? '#ff7a1a' : '#ffc53d'); b.add('matte', plate([[-0.25, -0.25], [0.25, -0.25], [0.25, 0.25], [-0.25, 0.25]], { y: -0.98, h: 0.14, bevel: 0.03, seg: 1 }), '#5a6472', { at: [x, 0, 0] }); b.add('metal', new THREE.ConeGeometry(0.11, 0.32, 4), '#e3182a', { at: [x, 0.95, 0] }); }
      if (t === 2) { lat([-0.95, 0.68, 0], [0.95, 0.68, 0], 0.065, 12, '#ff7a1a'); b.add('matte', box(0.26, 0.34, 0.3, 0.03), '#5a6472', { at: [-0.85, 0.5, 0] }); for (const x of [0.85, -0.85]) b.add('metal', rod([-0.3, 1.08, 0], [x, 0.74, 0], 0.012, undefined, 4), '#dfe7ef'); b.add('gloss', box(0.22, 0.24, 0.24, 0.03), '#ffffff', { at: [-0.1, 0.5, 0] }); hook(0.65, 0.62, -0.2, () => miniTop(b, [0.65, -0.42, 0], 0.32, '#35b8ff')); }
      else { lat([-0.95, 0.7, 0], [0.95, 0.7, 0], 0.075, 9, '#ffc53d'); for (const x of xs) b.add('glow', ball(0.055, 8, 6), '#ff3a2a', { k: 1.7, at: [x, 1.15, 0] }); for (const x of [-0.2, 0.2]) hook(x, 0.62, 0.12, () => {}); b.add('gloss', box(0.62, 0.36, 0.42, 0.02), '#fff0d0', { at: [0, -0.36, 0] }); b.add('gloss', plate([[-0.42, 0], [0.42, 0], [0, 0.3]], { y: -0.27, h: 0.54, bevel: 0.02, seg: 1 }).rotateX(-Math.PI / 2), '#d8301c', { at: [0, -0.18, 0] }); b.add('gloss', box(0.12, 0.22, 0.02), '#7a3a1c', { at: [0, -0.42, 0.215] }); for (const x of [-0.2, 0.2]) b.add('glow', box(0.11, 0.11, 0.02), '#ffe06a', { k: 1.4, at: [x, -0.34, 0.215] }); miniTop(b, [0, -0.8, 0], 0.24, '#35b8ff'); } }
  },
};

// Sơn bóng và vật liệu mờ hay bạc màu dưới đèn studio: luỹ thừa hoá màu tuyến tính cho đậm.
const DEPTH = { gloss: 1.6, matte: 1.35, metal: 1.1 }, tint = new THREE.Color();
const deep = (m, c) => { const p = DEPTH[m]; if (!p || !c) return c; tint.set(c); return new THREE.Color(tint.r ** p, tint.g ** p, tint.b ** p); };
function rich(b) {
  const add = b.add, sub = b.sub;
  b.add = function (m, g, c, o) { return add.call(this, m, g, deep(m, c), o?.to ? { ...o, to: deep(m, o.to) } : o); };
  b.sub = function () { return rich(sub.call(this)); };
  return b;
}
const build = Object.fromEntries(Object.entries({ ...DISKS, ...JOINTS, ...TIPS, ...LAUNCHERS }).map(([id, f]) => [id, (b, tier) => f(rich(b), tier)]));

// ───────────────────────────────── HIỆU ỨNG. Mỗi cái một HÌNH và một CÁCH ĐỘNG, đọc được trong 0,2 giây
const UP = V(0, 1, 0);
function H(fx, c) {
  const k = kit(fx), a = c.p.clone(), b = (c.q || c.foeP || fx.topPos(1 - c.side)).clone(), d = b.clone().sub(a); d.y = 0; const L = d.length(); L > 0.01 ? d.divideScalar(L) : d.set(1, 0, 0);
  const n = V(-d.z, 0, d.x), o = (p, x = 0, s = 0, y = 0) => V(p.x + d.x * x + n.x * s, p.y + y, p.z + d.z * x + n.z * s);
  /** Vật bay cầu vồng từ mình sang đối thủ. */
  const arc = (h, from, T, sd = 0) => { const foe = 1 - c.side; return (x, out) => { out.lerpVectors(from, fx.topPos(foe), x); out.y += Math.sin(x * Math.PI) * h; return out.addScaledVector(n, Math.sin(x * Math.PI) * sd); }; };
  const spokes = (m, f) => { for (let i = 0; i < m; i++) f(i / m * TAU, i, V(Math.cos(i / m * TAU), 0, Math.sin(i / m * TAU))); };
  return { k, a, b, d, n, o, m: o(b, -R * 0.95), arc, spokes, side: c.side, foe: 1 - c.side, r: (x, y) => k.r(x, y), over: (y = 2) => V(a.x, a.y + y, a.z), rd: (y = 0.8) => { const an = k.r(TAU); return V(Math.cos(an), k.r(y * 0.3, y), Math.sin(an)); } };
}
const ringFx = (h, p, s, c, o = {}) => h.k.f('ringT', { p, s, c, h: 1.8, r: [0.15, 1], life: 0.5, ...o });
const FRUIT = ['#3fd04a', '#ff8a14', '#ff2a4a', '#9a4aff', '#ffd23a'];

const sig = {
  'le-vat'(fx, c) { // năm quả năm màu nảy lên quanh mình rồi chụm vào giữa
    const h = H(fx, c), { k, a, side } = h; h.spokes(5, (an, i, D) => k.q('ball', { p: a, fol: side, s: 0.95, c: FRUIT[i], life: 0.8, h: 1.4, b: 1.2, out: 0.8, d: i * 0.03, u: (q, t, x) => { const e = Math.sin(Math.min(1, x * 1.15) * Math.PI); q.P.addScaledVector(D, 1.9 * e); q.P.y += 0.4 + 1.7 * e; } }));
    k.q('star4', { p: h.over(1), fol: side, s: 2.4, d: 0.62, life: 0.16, c: '#ffe9a0', h: 2.4, add: 0.8, b: 1.6 }); ringFx(h, a, 4.4, '#ffd06a');
  },
  'quay-so'(fx, c) { // bánh xe số dựng trên đầu quay chậm dần, kim đỏ chỉ xuống
    const h = H(fx, c), { k, side } = h, p = h.over(2.1); k.q('sawd', { p, fol: side, s: 2.5, life: 0.8, c: '#ffd23a', h: 1.3, b: 1.3, u: (q, t) => { q.rr = 9 * E.out(cl(t / 0.7)); } }); h.spokes(6, (an, i) => k.q('ball', { p, fol: side, s: 0.5, c: FRUIT[i % 5], life: 0.8, h: 1.5, b: 1.5, u: (q, t) => { const w = an + 9 * E.out(cl(t / 0.7)); q.P.x += Math.cos(w) * 0.8; q.P.y += Math.sin(w) * 0.8; } }));
    k.q('chev', { p: V(p.x, p.y + 1.45, p.z), fol: side, s: 0.8, rot: Math.PI, c: '#ff2a3a', h: 2, life: 0.8, b: 1.7 });
  },
  'doc-dac'(fx, c) { // độc đắc: mưa tiền vàng, giấy màu, vòng sáng lớn
    const h = H(fx, c), { k, a, r } = h; sig['quay-so'](fx, c); k.q('burst', { p: h.over(2), s: 5.2, life: 0.2, c: '#ffe06a', h: 2.4, add: 0.6, s0: 0.4, b: 1 });
    for (let i = 0; i < 14; i++) { const f = r(12, 22); k.q('coin', { p: h.over(1.4), s: r(0.6, 1.1), v: h.rd(1.8).multiplyScalar(r(4, 8)), g: 16, life: 1, d: r(0.12), h: 1.5, b: 1.2, bo: 1, out: 0.85, u: (q, t) => { q.kx = Math.cos(t * f); } }); } for (let i = 0; i < 10; i++) k.q('paper', { p: h.over(2), s: r(0.25, 0.45), c: FRUIT[i % 5], tum: r(8, 16), v: h.rd(1.6).multiplyScalar(r(4, 9)), g: 6, dr: 2, life: 0.95, h: 1.3 });
    fx.light(a, { color: '#ffd060', r: 6, k: 1.8, life: 0.4 }); fx.ring(a, { r0: 0.6, r1: 5, width: 0.4, color: '#ffd23a', life: 0.45 }); fx.shake(0.08, 0.2);
  },
  'vanh-gio'(fx, c) { // hai vành bánh xe xanh ngọc lồng nhau xoay ngược, nan sáng toé ra
    const h = H(fx, c), { k, a, side } = h; for (const s of [-1, 1]) k.q('ringB', { p: a, fol: side, s: 4.2, n: V(0.45 * s, 1, 0.2), spin: 12 * s, life: 0.5, s0: 0.55, c: s > 0 ? '#3fe0b0' : '#eafff6', h: 1.6, add: 0.6 });
    h.spokes(8, (an, i, D) => k.q('needle', { p: a, fol: side, s: [0.3, 1.5], Y: D, life: 0.4, c: '#bfffe8', h: 2, add: 0.7, u: (q, t, x) => q.P.addScaledVector(D, 1 + 1.7 * E.out(x)) }));
  },
  'xoc-chao'(fx, c) { // chảo hất một cái: dầu lửa bay cong úp lên đối thủ
    const h = H(fx, c), { k, a, r } = h; for (let i = 0; i < 9; i++) { const f = h.arc(r(1.4, 2.6), h.o(a, 0.6, 0, 0.3), 0, r(-0.9, 0.9)); k.q('drop', { p: a, s: r(0.45, 0.9), life: 0.34, d: i * 0.012, c: i % 3 ? '#ffb02a' : '#ff5a12', h: 2, add: 0.4, b: 1, out: 0.95, u: (q, t, x) => f(x, q.P) }); }
    k.after(0.33, () => { const m = fx.topPos(h.foe).clone(); k.f('splat', { p: m, s: 3.4, c: '#ff8a1a', h: 1.7, add: 0.4, life: 0.55, s0: 0.4 }); for (let i = 0; i < 4; i++) fx.sprite('flame', m, { size: r(0.7, 1.2), life: 0.45, color: '#ff7a1f', vel: V(r(-1, 1), 2.5, r(-1, 1)) }); });
  },
  'chao-bung'(fx, c) { // chảo bùng cột lửa đầu bếp cao ngất trên đầu đối thủ
    const h = H(fx, c), { k, b, r } = h; for (let i = 0; i < 9; i++) k.q('flame', { p: V(b.x + r(-0.8, 0.8), b.y + 0.4, b.z + r(-0.6, 0.6)), s: [r(1.3, 2.3), r(2.6, 4.6)], v: V(0, r(2, 5), 0), d: i * 0.02, life: r(0.4, 0.65), c: i % 3 ? '#ff6a14' : '#ffe08a', h: 1.8, add: 0.5, er: 0.9, b: 1 });
    k.f('splat', { p: b, s: 6, s0: 0.3, c: '#ff5a12', h: 1.7, life: 0.7, add: 0.5 }); fx.light(b, { color: '#ff8a2a', r: 7, k: 2, life: 0.4 }); fx.shake(0.14, 0.25); fx.wave(b, { k: 1.1, r: 5 });
  },
  'bap-benh-nay'(fx, c) { // tấm ván bập bênh bên dưới mình: đầu này xuống thì đầu kia bật lên một ngôi sao
    const h = H(fx, c), { k, a, side, n } = h, dir = (t) => 0.55 * Math.cos(t * 15) * Math.exp(-t * 4); k.s({ f: (u, t, x, out) => { const p = fx.topPos(side), q = (u - 0.5) * 5; out.set(p.x + n.x * q, p.y + 0.2 + q * dir(t), p.z + n.z * q); }, w: 0.42, wf: () => 1, st: 1, fr: 0, c: '#ffc53d', c1: '#e3182a', life: 0.5, h: 1.5 });
    for (const s of [-1, 1]) k.q('star4', { p: a, fol: side, s: 1.5, d: s > 0 ? 0 : 0.17, life: 0.18, c: '#fff2b0', h: 2.4, add: 0.8, b: 1.5, u: (q) => { q.P.addScaledVector(n, s * 2.5); q.P.y += 1.2; } });
  },
  'ngua-phi'(fx, c) { // bốn vó lửa in lần lượt thành vòng quanh mình, vệt roi lửa chạy theo
    const h = H(fx, c), { k, a, side, r } = h, a0 = r(TAU); k.s({ f: (u, t, x, out) => { const an = a0 + u * 4.2, p = fx.topPos(side); out.set(p.x + Math.cos(an) * 1.9, p.y + 0.1 + 0.5 * Math.abs(Math.sin(u * 12)), p.z + Math.sin(an) * 1.9); }, w: 0.5, c: '#ff4a12', c1: '#ffe08a', life: 0.42, hd: (x) => cl(x * 2.2), tl: (x) => sm(0.35, 1, x), h: 2 });
    for (let i = 0; i < 4; i++) { const an = a0 + i * 1.2; k.q('jawU', { p: V(a.x + Math.cos(an) * 1.9, a.y - 0.35, a.z + Math.sin(an) * 1.9), n: UP, s: 0.9, rot: an, d: i * 0.05, life: 0.35, c: '#ffb03a', h: 2, add: 0.6 }); }
  },
  'duoi-quat'(fx, c) { // đuôi gai uốn chữ S quất từ sau lưng qua đầu, chóp gai cắm xuống
    const h = H(fx, c), { k, a, b, m } = h; k.s({ f: (u, t, x, out) => { const w = E.out(cl(x * 2.4)); out.lerpVectors(h.o(a, -0.6, 0, 0.2), h.o(m, 0.1, 0, 0.2), u * w); out.y += Math.sin(u * Math.PI) * 2.3 * (1.3 - w * 0.4); out.addScaledVector(h.n, Math.sin(u * 7 - t * 16) * 0.45 * (1 - u)); }, w: 0.5, wf: (u) => 1.1 - u * 0.75, st: 1, fr: 46, c: '#2a7a3a', c1: '#c8ff4a', life: 0.42, h: 1.5 });
    k.q('claw', { p: h.o(m, 0, 0, 0.4), s: 1.5, d: 0.13, life: 0.22, c: '#d0ff5a', h: 2.2, add: 0.5, b: 1.6 }); for (let i = 0; i < 6; i++) k.q('drop', { p: m, s: 0.35, d: 0.14, v: h.rd(1.2).multiplyScalar(5), g: 14, life: 0.45, c: '#a8f03a', h: 1.8 });
  },
  'nuot-don'(fx, c) { // vòng xoáy tím co lại vào mình, chấm đen nuốt sao
    const h = H(fx, c), { k, side, a } = h; for (let i = 0; i < 2; i++) k.q('swirl', { p: a, fol: side, n: UP, s: 5.4 - i * 1.6, s1: 0.2, e: 'in', spin: -11, life: 0.42, c: i ? '#ffa04a' : '#a04bff', h: 2, add: 0.6, in: 0.02, out: 0.85 });
    h.spokes(7, (an, i, D) => k.q('star4', { p: a, fol: side, s: 0.6, c: '#ffffff', life: 0.36, d: i * 0.012, h: 2, add: 0.8, u: (q, t, x) => { const w = 2.8 * (1 - E.in(x)), z = an + x * 2.4; q.P.x += Math.cos(z) * w; q.P.z += Math.sin(z) * w; q.P.y += 0.3; } }));
  },
  'ho-den-sup'(fx, c) { // hố đen mở trên đối thủ: vành lửa nghiêng, mọi thứ hút vào rồi nổ trắng
    const h = H(fx, c), { k, a, b } = h, p = V((a.x + b.x) / 2, Math.max(a.y, b.y) + 1.1, (a.z + b.z) / 2); fx.dim(0.55, 0.5);
    k.q('soft', { p, s: 3.4, s0: 0.2, life: 0.5, c: '#000000', add: 0, b: 2, out: 0.8, e: 'back' }); for (let i = 0; i < 3; i++) k.q('swirl', { p, n: V(0.25, 1, 0.3), s: 7.5 - i * 1.7, s1: 0.5, e: 'in', spin: 9 + i * 4, life: 0.46, c: ['#8a2aff', '#ff7a2a', '#ffe8c0'][i], h: 2.2, add: 0.6, b: 1 });
    k.after(0.36, () => { k.q('burst', { p, s: 6.5, s0: 0.3, life: 0.2, c: '#f0d8ff', h: 2.6, add: 0.6, b: 2 }); fx.ring(p, { r0: 0.4, r1: 7, width: 0.5, color: '#b04bff', life: 0.45 }); fx.shake(0.22, 0.35); fx.stop(0.05); fx.wave(p, { k: 1.7, r: 7 }); fx.light(p, { color: '#c86aff', r: 8, k: 2.2, life: 0.35 }); });
  },
  'ra-chieu'(fx, c) { // tám cột cờ dựng quanh sàn, vòng quyền sáng giậm xuống
    const h = H(fx, c), { k, a, side } = h; for (const z of [5.4, 4.3]) k.f('ringT', { p: a, fol: side, s: z, s0: 0.5, e: 'back', c: z > 5 ? '#ffc53d' : '#ff4a3a', h: 1.9, life: 0.6, add: 0.6 }); h.spokes(8, (an, i, D) => k.q('bar', { p: a, fol: side, s: [0.24, 2.2], Y: UP, d: i * 0.02, life: 0.5, c: i % 2 ? '#e3182a' : '#ffc53d', h: 1.9, add: 0.4, u: (q, t) => { q.ky = E.back(cl(t / 0.12)); q.P.addScaledVector(D, 2.3); q.P.y += -0.5 + q.ky; } }));
    fx.wave(a, { k: 0.9, r: 4 }); fx.shake(0.06, 0.14);
  },
  'nan-tre'(fx, c) { // nan tre đan chéo khép thành lồng quanh mình
    const h = H(fx, c), { k, side } = h; for (let i = 0; i < 8; i++) { const a0 = i / 8 * TAU, s = i % 2 ? 1 : -1; k.s({ f: (u, t, x, out) => { const p = fx.topPos(side), an = a0 + s * u * 1.7, w = 1.55 + 0.5 * Math.sin(u * Math.PI); out.set(p.x + Math.cos(an) * w, p.y - 0.7 + u * 1.7, p.z + Math.sin(an) * w); }, w: 0.17, wf: () => 1, st: 1, fr: 0, c: '#e8c878', c1: '#a8743a', life: 0.42, hd: (x) => cl(x * 4), h: 1.4 }); }
  },
  'bat-day'(fx, c) { // mặt tròn đỏ lắc ba nhịp rồi vươn thẳng, sóng sàn hất ra
    const h = H(fx, c), { k, a, side } = h; k.q('doll', { p: V(a.x, a.y - 0.3, a.z), fol: side, s: [2.6, 3.1], life: 0.85, c: '#ffd890', b: 1.7, h: 1.3, out: 0.85, u: (q, t) => { q.rr = -1.3 * Math.exp(-t * 4.5) * Math.cos(t * 17); q.P.x += -Math.sin(q.rr) * 1.4; q.P.y += Math.cos(q.rr) * 1.5; } });
    ringFx(h, a, 6, '#ff5a3a'); fx.wave(a, { k: 1.2, r: 5 }); h.spokes(8, (an, i, D) => k.q('chev', { p: a, s: 0.7, X: V(-D.z, 0, D.x), Y: D, d: 0.1, life: 0.35, c: '#ffc53d', h: 1.9, u: (q, t, x) => q.P.addScaledVector(D, 1.2 + 1.8 * E.out(x)) }));
  },
  'cam-dien'(fx, c) { // ba dây màu cắm phập vào thân, chỗ cắm nháy sao xanh
    const h = H(fx, c), { k, side } = h; h.spokes(3, (an, i, D) => { k.s({ f: (u, t, x, out) => { const p = fx.topPos(side), e = E.out(cl(t / 0.12)), w = mix(3.4, 0.9, (1 - u) * e); out.set(p.x + D.x * w, p.y + 0.4 + Math.sin(u * 5) * 0.5, p.z + D.z * w); }, w: 0.2, wf: () => 1, st: 1, fr: 0, c: ['#ff3a3a', '#35b8ff', '#ffd23a'][i], life: 0.45, h: 1.6 }); k.q('star4', { p: V(h.a.x + D.x * 0.95, h.a.y + 0.4, h.a.z + D.z * 0.95), s: 1.4, d: 0.1 + i * 0.03, life: 0.14, c: '#bfeaff', h: 3, add: 0.8, b: 1.4 }); });
    fx.light(h.a, { color: '#7ad4ff', r: 3, k: 1, life: 0.2 });
  },
  'tua-sua'(fx, c) { // dù sứa phồng lên trên đầu, tua uốn lượn rủ quanh mình
    const h = H(fx, c), { k, side } = h; k.q('bubble', { p: h.over(1.5), fol: side, s: [2.7, 1.7], life: 0.6, c: '#8affb0', h: 1.4, add: 0.4, b: 1.2, u: (q, t) => { q.ky = 1 + 0.22 * Math.sin(t * 16); q.kx = 1 - 0.12 * Math.sin(t * 16); } });
    for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; k.s({ f: (u, t, x, out) => { const p = fx.topPos(side), w = 0.9 + u * 1.3 * E.out(cl(x * 3)); out.set(p.x + Math.cos(an + u * 0.8) * w, p.y + 1.4 - u * 1.9 + 0.12 * Math.sin(u * 12 - t * 18), p.z + Math.sin(an + u * 0.8) * w); }, w: 0.2, wf: (u) => 1.1 - u, c: '#b8ff4a', c1: '#3affb0', life: 0.55, h: 1.7 }); }
  },
  'bom-tich'(fx, c) { // mặt đồng hồ đỏ đập một nhịp trên đầu
    const h = H(fx, c), { k, side } = h; k.q('ringT', { p: h.over(1.7), fol: side, s: 1.9, s0: 1.5, life: 0.4, c: '#ff3a2a', h: 2, add: 0.6, b: 1.4 }); k.q('needle', { p: h.over(1.7), fol: side, s: [0.24, 1.3], life: 0.4, c: '#ffffff', h: 2, b: 1.5, u: (q, t) => { q.rr = -6.28 * E.io(cl(t / 0.3)); } }); k.q('soft', { p: h.over(1.7), fol: side, s: 2.4, life: 0.25, c: '#ff2a1a', h: 1.4, add: 0.8, b: 1.2 });
  },
  'bom-no'(fx, c) { // quả nổ lớn từ giữa hai con quay: quầng lửa, khói nấm, giấy đỏ
    const h = H(fx, c), { k, b, m, r } = h; k.q('burst', { p: m, s: 7, s0: 0.4, life: 0.16, in: 0, c: '#fff2c0', h: 2.6, add: 0.4, b: 2 }); k.q('burst', { p: m, s: 8.5, s0: 0.3, life: 0.28, rot: 0.6, c: '#ff5a14', h: 1.9, add: 0.4, b: 1.4 }); k.f('crack', { p: m, s: 7, r: [0.05, 1], c: '#ff7a1a', h: 2, life: 0.9 });
    for (let i = 0; i < 7; i++) fx.sprite('smoke', m, { size: r(1.2, 2), life: 0.9, color: '#5a4a44', vel: V(r(-2.4, 2.4), r(2.5, 5), r(-2.4, 2.4)), add: 0, delay: 0.05 }); for (let i = 0; i < 12; i++) k.q('paper', { p: m, s: r(0.25, 0.5), c: '#ff4a3a', tum: r(9, 18), v: h.rd(1.6).multiplyScalar(r(5, 11)), g: 9, dr: 2, life: 0.85, bo: 1 });
    fx.light(b, { color: '#ff9a3a', r: 8, k: 2.4, life: 0.4 }); fx.shake(0.26, 0.4); fx.wave(m, { k: 1.8, r: 7 }); fx.stop(0.05);
  },
  'rong-thuc'(fx, c) { // thân rồng ngọc trồi xoắn ốc quanh mình lên trời rồi chúi đầu vào đối thủ
    const h = H(fx, c), { k, side, b, r } = h, path = (u, x, out) => { const p = fx.topPos(side), q = fx.topPos(h.foe); if (u < 0.7) { const v = u / 0.7, an = v * 10 + 1; out.set(p.x + Math.cos(an) * (1.9 - v * 0.7), p.y - 0.5 + v * 3.6, p.z + Math.sin(an) * (1.9 - v * 0.7)); } else { const v = (u - 0.7) / 0.3, an = 11; out.set(mix(p.x + Math.cos(an) * 1.2, q.x, v), mix(p.y + 3.1, q.y + 0.2, v * v) + Math.sin(v * Math.PI) * 0.7, mix(p.z + Math.sin(an) * 1.2, q.z, v)); } return out; };
    const hd = (x) => cl(x * 1.55), tl = (x) => cl(x * 1.55 - 0.62); k.s({ f: (u, t, x, out) => path(u, x, out), w: 1.05, wf: (u, x) => 0.35 + 0.65 * sm(tl(x), hd(x) + 0.001, u), st: 1, fr: 120, c: '#0fa878', c1: '#6affc0', life: 0.95, hd, tl, h: 1.6, out: 0.85 }); k.s({ f: (u, t, x, out) => { path(u, x, out); out.y += 0.35; }, w: 0.24, wf: () => 1, st: 2, fr: 60, c: '#ffc53d', life: 0.95, hd, tl, h: 2, out: 0.85 });
    k.q('soft', { p: h.a, s: 1.5, life: 0.95, c: '#fff0a0', h: 2.4, add: 0.8, b: 1.4, u: (q, t, x) => path(hd(x), x, q.P) }); k.after(0.58, () => { const q = fx.topPos(h.foe).clone(); k.q('burst', { p: q, s: 5, life: 0.16, c: '#a0ffd8', h: 2.4, add: 0.6, b: 1.8 }); k.f('swirl', { p: q, s: 6, spin: 5, c: '#3fe0b0', h: 1.8, life: 0.6 }); for (let i = 0; i < 8; i++) k.q('hex', { p: q, s: r(0.3, 0.6), tum: 10, v: h.rd(1.4).multiplyScalar(r(4, 8)), g: 10, c: '#3fe0b0', life: 0.6, h: 1.6 }); fx.shake(0.16, 0.25); fx.light(q, { color: '#6affc8', r: 6, k: 1.8, life: 0.3 }); });
  },
  'tach-vo'(fx, c) { // vỏ gỗ tách hai nửa trên dưới, bóng tím bên trong loé ra
    const h = H(fx, c), { k, side, r } = h; for (const s of [1, -1]) k.q(s > 0 ? 'lid' : 'jawD', { p: h.over(0.6), fol: side, s: [2.5, 1.9], life: 0.55, c: '#c06aff', h: 1.4, b: 1.4, er: 0.9, out: 0.5, u: (q, t, x) => { q.P.y += s * (0.3 + 1.7 * E.out(x)); q.rr = s * 0.5 * x; } }); k.q('soft', { p: h.over(0.6), fol: side, s: 3.2, s0: 0.2, life: 0.35, c: '#e0a0ff', h: 2, add: 0.8, b: 1.2 });
    for (let i = 0; i < 8; i++) k.q('shardA', { p: h.over(0.6), s: r(0.3, 0.6), tum: r(6, 14), v: h.rd(1).multiplyScalar(r(4, 8)), g: 10, life: 0.6, c: i % 2 ? '#8a2ad0' : '#ffc53d', h: 1.5 });
  },
  've-vong'(fx, c) { // nét chì xanh sáng vẽ trọn một vòng tròn trên sàn quanh mình, chấm tâm
    const h = H(fx, c), { k, side, a } = h; k.s({ f: (u, t, x, out) => { const p = fx.topPos(side), an = u * TAU - 1.2; out.set(p.x + Math.cos(an) * 2.5, 0, p.z + Math.sin(an) * 2.5); out.y = floorY(out.x, out.z) + 0.12; }, w: 0.2, wf: () => 1, c: '#7ff0ff', c1: '#ffffff', life: 0.75, hd: (x) => E.io(cl(x * 1.9)), h: 2.4 });
    k.q('needle', { p: a, fol: side, s: [0.4, 2.4], life: 0.5, c: '#ffe08a', h: 2, b: 0.6, u: (q, t) => { const an = E.io(cl(t / 0.39)) * TAU - 1.2; q.P.x += Math.cos(an) * 2.5; q.P.z += Math.sin(an) * 2.5; q.P.y += 0.7; } });
  },
  'patin'(fx, c) { // hai vệt bánh song song sáng dài sau lưng, tia gió
    const h = H(fx, c), { k, a, d, n } = h; for (const s of [-1, 1]) k.s({ f: (u, t, x, out) => { out.copy(a).addScaledVector(d, -4 * (1 - u)).addScaledVector(n, s * 0.35 + Math.sin(u * 5) * 0.4); out.y = floorY(out.x, out.z) + 0.1; }, w: 0.24, st: 2, fr: 34, fl: 6, wf: () => 1, c: s > 0 ? '#29e0ff' : '#ff5ac8', life: 0.55, h: 2.2 });
    for (let i = 0; i < 3; i++) k.q('chev', { p: h.o(a, -1.2 - i * 0.7, 0, 0.2), X: n, Y: d, s: 1.1 - i * 0.2, d: i * 0.04, life: 0.3, c: '#3affc0', h: 2, add: 0.5 });
  },
  'viet-chu'(fx, c) { // ba nét bút đen tím quét liên tiếp trên trời, dấu son đỏ đóng xuống
    const h = H(fx, c), { k, side } = h, p = h.over(2), S = [[[-1.2, 0.7], [0, 0.95], [1.2, 0.6]], [[0.1, 1.2], [0, 0.2], [-1.1, -1]], [[0, 0.3], [0.6, -0.4], [1.4, -1]]];
    S.forEach((q, i) => k.s({ f: (u, t, x, out) => { const w = 1 - u, X = w * w * q[0][0] + 2 * w * u * q[1][0] + u * u * q[2][0], Y = w * w * q[0][1] + 2 * w * u * q[1][1] + u * u * q[2][1]; out.set(p.x + X, p.y + Y, p.z); }, w: 0.62, wf: (u) => 0.25 + Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.15)), st: 1, fr: 0, c: '#1a0a34', c1: '#8a3ae0', d: i * 0.09, life: 0.8 - i * 0.09, hd: (x) => cl(x * 6), h: 1.3 }));
    k.q('tile', { p: V(p.x + 1.4, p.y - 0.9, p.z), s: 0.75, s0: 2, d: 0.3, life: 0.45, c: '#ff2a2a', h: 1.7, b: 1.6 }); for (let i = 0; i < 5; i++) k.q('drop', { p, s: 0.35, d: 0.1 + i * 0.03, v: h.rd(1).multiplyScalar(4), g: 12, life: 0.5, c: '#6a2ac8', h: 1.5 });
  },
  'phut-lua'(fx, c) { // luồng lửa tên lửa phụt ngược hướng lao, vòng xung kích hai lớp
    const h = H(fx, c), { k, a, d, r } = h, B = V(-d.x, 0.12, -d.z); k.s({ f: (u, t, x, out) => out.copy(a).addScaledVector(B, 0.6 + u * 3.8), w: 1.5, wf: (u) => (1 - u) ** 0.7, c: '#fff2b0', c1: '#ff4a12', life: 0.32, h: 2.4 }); for (let i = 0; i < 2; i++) k.q('ringT', { p: h.o(a, -0.9 - i * 0.9, 0, 0.1), n: B, s: 2.3 - i * 0.6, s0: 0.3, d: i * 0.04, life: 0.28, c: '#ffb03a', h: 2, add: 0.7 });
    for (let i = 0; i < 6; i++) fx.sprite(i % 2 ? 'smoke' : 'flame', a, { size: r(0.6, 1.1), life: 0.5, color: i % 2 ? '#8a8078' : '#ff7a1f', vel: B.clone().multiplyScalar(r(4, 9)), add: i % 2 ? 0 : 1 }); fx.light(a, { color: '#ff8a2a', r: 4, k: 1.4, life: 0.2 });
  },
  'khoan'(fx, c) { // mũi khoan xoắn ốc xoáy vào điểm chạm, đá vụn bắn vành khăn
    const h = H(fx, c), { k, m, d, n, r } = h; for (const s of [0, Math.PI]) k.s({ f: (u, t, x, out) => { const an = u * 14 - t * 34 + s, w = 1.15 * u; out.copy(m).addScaledVector(d, -u * 2.4 + 0.4).addScaledVector(n, Math.cos(an) * w); out.y += 0.35 + Math.sin(an) * w; }, w: 0.42, c: '#fff0c0', c1: '#e08a1a', life: 0.4, h: 2.3, wf: () => 1 });
    for (let i = 0; i < 8; i++) k.q(i % 2 ? 'stoneA' : 'stoneB', { p: m, s: r(0.22, 0.42), tum: 12, v: V(-d.x * 2 + r(-4, 4), r(3, 7), -d.z * 2 + r(-4, 4)), g: 18, life: 0.55, c: '#c8a060', bo: 1 }); fx.sparks({ p: m, n: 8, dir: V(-d.x, 0.5, -d.z), cone: 40, colors: ['#ffffff', '#ffd9a0', '#a0400c'] });
  },
  'xi-mui'(fx, c) { // luồng mùi xanh ngoằn ngoèo bò sang mũi đối thủ, đám mây độc phủ
    const h = H(fx, c), { k, a, n, r } = h; for (let i = 0; i < 3; i++) k.s({ f: (u, t, x, out) => { out.lerpVectors(a, fx.topPos(h.foe), u); out.addScaledVector(n, Math.sin(u * 9 - t * 9 + i) * 0.45 + (i - 1) * 0.5); out.y += 0.6 + Math.sin(u * Math.PI) * 0.9 + i * 0.25; }, w: 0.8, st: 3, fr: i * 3, c: '#a8f03a', c1: '#6a9a1a', life: 0.75, hd: (x) => cl(x * 2.4), tl: (x) => sm(0.5, 1, x), h: 1.5 });
    k.after(0.28, () => { const q = fx.topPos(h.foe); for (let i = 0; i < 5; i++) k.q('cloud', { p: q, fol: h.foe, s: r(1.2, 2), s0: 0.4, s1: 1.3, life: 0.65, a: 0.7, c: i % 2 ? '#8fc03a' : '#5a7a1a', h: 1.1, u: (z, t, x) => { z.P.x += Math.cos(i * 1.3) * 0.9; z.P.z += Math.sin(i * 1.3) * 0.9; z.P.y += 0.3 + x; } }); });
  },
  'chau-chau-da'(fx, c) { // hai vết cẳng chân xanh giáng chữ V xuống sàn, tia sét rẽ hai bên
    const h = H(fx, c), { k, a, n } = h; for (const s of [-1, 1]) { k.s({ f: (u, t, x, out) => { out.set(a.x + n.x * s * 2.4 * Math.sin(u * Math.PI) , a.y + 3.6 * (1 - u) - 0.5 * u, a.z + n.z * s * 2.4 * Math.sin(u * Math.PI)); }, w: 0.55, c: '#4ad03a', c1: '#eaffb0', life: 0.4, hd: (x) => cl(x * 4), tl: (x) => sm(0.4, 1, x), h: 2 }); fx.bolt(V(a.x, a.y, a.z), V(a.x + n.x * s * 3.6, a.y - 0.2, a.z + n.z * s * 3.6), { color: '#6ac8ff', width: 0.2, life: 0.28 }); }
    k.f('crack', { p: a, s: 5.6, r: [0.05, 1], c: '#9adfff', h: 1.9, life: 0.8 }); fx.shake(0.16, 0.24); fx.wave(a, { k: 1.4, r: 5.5 }); fx.light(a, { color: '#8fe0ff', r: 5, k: 1.5, life: 0.25 });
  },
  'dem-tu'(fx, c) { // ba vành từ trường xanh nâng dần lên quanh mình
    const h = H(fx, c), { k, side, a } = h; for (let i = 0; i < 3; i++) k.q('ringT', { p: a, fol: side, n: UP, s: 3.1 - i * 0.4, d: i * 0.08, life: 0.5, c: i % 2 ? '#ff5a6a' : '#4ad0ff', h: 2, add: 0.6, u: (q, t, x) => { q.P.y += -0.7 + 1.9 * E.out(x); } }); k.f('ringT', { p: a, fol: side, s: 3.8, c: '#8fe6ff', h: 1.6, life: 0.5 });
  },
  'phong-dien'(fx, c) { // cột điện từ mình phóng thẳng tới đối thủ như đoàn tàu, năm vành nối đuôi
    const h = H(fx, c), { k, a, b, d } = h; k.s({ f: (u, t, x, out) => out.lerpVectors(a, b, u), w: 1.4, c: '#35a8ff', c1: '#ffffff', life: 0.34, hd: (x) => cl(x * 4), h: 2.6, wf: () => 1 }); for (let i = 0; i < 5; i++) k.q('ringT', { p: a.clone().lerp(b, (i + 0.5) / 5), n: d, s: 2.6, s0: 0.4, d: i * 0.035, life: 0.3, c: '#bfeaff', h: 2.2, add: 0.7 });
    fx.bolt(a, b, { color: '#bfeaff', width: 0.3, life: 0.3, branches: 3 }); fx.light(b, { color: '#7ad4ff', r: 7, k: 2, life: 0.3 }); fx.shake(0.18, 0.28);
  },
  'khai-hoa'(fx, c) { // hoả mai loé, khói trắng phụt vòng quanh như dàn pháo đồng loạt
    const h = H(fx, c), { k, a, r } = h; h.spokes(9, (an, i, D) => { k.q('burst', { p: V(a.x + D.x * 1.5, a.y + 0.7, a.z + D.z * 1.5), s: 1.6, s0: 0.4, d: i * 0.03, life: 0.12, c: '#ffd06a', h: 2.4, add: 0.6, b: 1.2, rot: an }); k.q('puff', { p: V(a.x + D.x * 1.6, a.y + 0.6, a.z + D.z * 1.6), s: r(1, 1.6), s0: 0.3, s1: 1.5, d: i * 0.03 + 0.03, v: V(D.x * 4, 0.8, D.z * 4), dr: 3, life: 0.6, a: 0.75, c: '#efe8dc' }); });
    fx.light(a, { color: '#ffb04a', r: 6, k: 1.8, life: 0.35 }); fx.shake(0.16, 0.35); fx.ring(a, { r0: 0.6, r1: 4.6, width: 0.3, color: '#ffd890', life: 0.35 });
  },
  'phong-ten-lua'(fx, c) { // cột khói lửa dựng đứng, đầu đạn vọt lên trời
    const h = H(fx, c), { k, a, r } = h; k.s({ f: (u, t, x, out) => out.set(a.x + Math.sin(u * 9) * 0.1, a.y + u * 7 * E.out(cl(x * 1.6)), a.z), w: 0.9, c: '#ffe8b0', c1: '#ff5a12', life: 0.6, wf: (u) => 0.5 + u * 0.5, h: 2, out: 0.5 }); k.q('fang', { p: a, s: [0.9, 1.7], rot: Math.PI, life: 0.45, c: '#ff5a4a', h: 1.7, b: 1.4, u: (q, t, x) => { q.P.y += 0.6 + 7 * E.out(cl(x * 1.4)); } });
    h.spokes(8, (an, i, D) => fx.sprite('smoke', a, { size: r(0.6, 1), life: 0.55, color: '#cfc8c0', vel: V(D.x * 5, 0.5, D.z * 5), add: 0 })); fx.light(a, { color: '#ff9a3a', r: 5, k: 1.5, life: 0.35 }); fx.shake(0.1, 0.3);
  },
  'cat-giong'(fx, c) { // sóng âm hình cung liên tiếp hét vào đối thủ, nốt nhạc bay
    const h = H(fx, c), { k, a, d, n } = h; for (let i = 0; i < 4; i++) k.s({ f: (u, t, x, out) => { const w = 0.8 + 3.4 * E.out(x), an = (u - 0.5) * 1.5; out.copy(a).addScaledVector(d, Math.cos(an) * w).addScaledVector(n, Math.sin(an) * w); out.y += 0.35; }, w: 0.3, c: ['#ff4ac0', '#ffd23a', '#35d8ff', '#ff4ac0'][i], d: i * 0.07, life: 0.4, h: 2.2 });
    for (let i = 0; i < 4; i++) { const v = V(k.r(-2, 2), 4, k.r(-2, 2)), o = { d: i * 0.06, v, life: 0.6, c: '#ffd23a', h: 1.8, b: 1.2 }; k.q('ball', { p: h.over(0.8), s: [0.5, 0.36], ...o }); k.q('bar', { p: V(h.a.x + 0.2, h.a.y + 1.25, h.a.z), s: [0.18, 0.95], ...o }); }
  },
  'cau-bay'(fx, c) { // bóng khí cầu xanh nâng mình lên, luồng gió xoáy đỡ dưới
    const h = H(fx, c), { k, side, a } = h; k.q('drop', { p: h.over(2.3), fol: side, s: [2.7, 3.3], rot: Math.PI, life: 0.8, s0: 0.5, e: 'back', c: '#3fe0b0', h: 1.4, b: 1.1, a: 0.85, u: (q, t) => { q.P.x += Math.sin(t * 5) * 0.2; q.P.y += t * 0.7; } }); for (const s of [-1, 1]) k.s({ f: (u, t, x, out) => { const p = fx.topPos(side); out.set(p.x + s * mix(0.5, 0.9, u), p.y + 0.4 + u * 1.3 + t * 0.7, p.z); }, w: 0.06, wf: () => 1, st: 1, fr: 0, c: '#ffe8b0', life: 0.8 });
    k.f('swirl', { p: a, fol: side, s: 4.6, spin: 7, c: '#bfffe8', h: 1.4, life: 0.75 }); for (let i = 0; i < 2; i++) k.q('cloud', { p: h.o(a, 0, i ? 1.7 : -1.7, 0.6), s: 1.7, v: V(0, 0.8, 0), life: 0.75, a: 0.8 });
  },
  'thoi-tieu'(fx, c) { // luồng hơi thổi mảnh, vòng khói nhỏ bật khỏi miệng ống
    const h = H(fx, c), { k, a, d } = h; for (let i = 0; i < 3; i++) k.q('ringB', { p: h.o(a, 0.9, 0, 0.6), n: d, s: 0.7 + i * 0.35, s0: 0.4, s1: 1.5, d: i * 0.05, v: d.clone().multiplyScalar(5 - i), dr: 2, life: 0.36, c: '#d8ffb0', h: 1.7, add: 0.5 }); k.s({ f: (u, t, x, out) => { out.copy(a).addScaledVector(d, 0.8 + u * 2.4); out.y += 0.6; }, w: 0.4, st: 3, c: '#eaffd0', life: 0.3, h: 1.4 });
  },
  'uc-ba-la'(fx, c) { // úm ba la: khói tím bụp, bốn lá bài văng, sao lấp lánh
    const h = H(fx, c), { k, a, r } = h; h.spokes(7, (an, i, D) => k.q('puff', { p: a, s: r(1.2, 1.9), s0: 0.3, s1: 1.4, v: V(D.x * 4.5, r(0.5, 2.5), D.z * 4.5), dr: 3.2, life: 0.6, c: i % 2 ? '#b06aff' : '#6a2ac0', h: 1.2, a: 0.9, b: 1 })); for (let i = 0; i < 4; i++) k.q('tile', { p: h.over(0.5), s: [0.55, 0.8], tum: r(7, 12), v: h.rd(1.5).multiplyScalar(6), g: 9, dr: 1, life: 0.75, c: i % 2 ? '#ff3a4a' : '#ffffff', h: 1.4, b: 1.2 });
    for (let i = 0; i < 5; i++) k.q('star4', { p: V(a.x + r(-1.8, 1.8), a.y + r(0.4, 2.6), a.z + r(-1, 1)), s: r(0.7, 1.4), d: r(0.25), life: 0.2, c: '#ffe08a', h: 2.6, add: 0.8, b: 1.6 });
  },
  'nem-da'(fx, c) { // tảng đá bay cầu vồng rơi xuống đầu đối thủ, bụi và mảnh vỡ
    const h = H(fx, c), { k, a, r } = h, f = h.arc(3.2, h.over(0.8), 0); k.q('stoneA', { p: a, s: 2.1, life: 0.4, out: 0.98, in: 0.02, c: '#c8b48a', h: 1.3, b: 1.2, spin: 7, u: (q, t, x) => f(x, q.P) });
    k.after(0.39, () => { const m = fx.topPos(h.foe).clone(); k.f('crack', { p: m, s: 5.2, r: [0.05, 1], c: '#e0a63a', h: 1.9, life: 0.8 }); for (let i = 0; i < 9; i++) k.q('stoneB', { p: m, s: r(0.3, 0.65), tum: 11, v: h.rd(1.3).multiplyScalar(r(4, 8)), g: 18, life: 0.7, c: '#a8946a', bo: 1 }); for (let i = 0; i < 5; i++) fx.sprite('puff', m, { size: 1.2, life: 0.6, color: '#b39468', vel: h.rd(0.4).multiplyScalar(4), add: 0 }); fx.shake(0.18, 0.28); fx.wave(m, { k: 1.4, r: 5 }); });
  },
  'cau-hang'(fx, c) { // móc cẩu thả dây cáp từ trên trời móc lấy đối thủ, kéo thẳng lên
    const h = H(fx, c), { k, foe } = h; k.s({ f: (u, t, x, out) => { const p = fx.topPos(foe); out.set(p.x, p.y + 1.1 + (1 - E.out(cl(t / 0.12))) * 5 + u * 9, p.z); }, w: 0.14, wf: () => 1, st: 1, fr: 90, c: '#c8d2de', life: 0.8, h: 1.4 });
    k.q('magnet', { p: h.b, fol: foe, s: 1.9, rot: Math.PI, life: 0.8, c: '#ffc53d', h: 1.4, b: 1.4, u: (q, t) => { q.P.y += 1.1 + (1 - E.out(cl(t / 0.12))) * 5; } }); h.spokes(4, (an, i, D) => k.q('chev', { p: h.b, fol: foe, s: 0.9, Y: UP, d: 0.12 + i * 0.05, life: 0.35, c: '#ffd23a', h: 2, u: (q, t, x) => { q.P.addScaledVector(D, 1.4); q.P.y += -0.4 + 2.4 * x; } }));
  },
  // ───── vật bay
  'shot-tua'(fx, c) { const h = H(fx, c), T = c.e?.t || 0.34, s = h.r(-1.3, 1.3); h.k.s({ f: (u, t, x, out) => { const e = Math.sin(Math.min(1, x * 1.25) * Math.PI * 0.62); out.lerpVectors(h.a, fx.topPos(h.foe), u * e); out.addScaledVector(h.n, Math.sin(u * 8 - t * 22) * 0.35 + Math.sin(u * Math.PI) * s); out.y += 0.4 + Math.sin(u * Math.PI) * 0.6; }, w: 0.34, wf: (u) => 1 - u * 0.8, c: '#3affb0', c1: '#d8ff5a', life: T * 1.3, h: 2 }); },
  'hit-tua'(fx, c) { const h = H(fx, c); h.k.q('star4', { p: h.b, s: 1.1, life: 0.13, c: '#d8ff6a', h: 2.4, add: 0.7, b: 1.6 }); for (let i = 0; i < 4; i++) h.k.q('drop', { p: h.b, s: 0.3, v: h.rd(1.2).multiplyScalar(4), g: 12, life: 0.4, c: '#a8f03a', h: 1.8 }); },
  'shot-cannon'(fx, c) { const h = H(fx, c), T = c.e?.t || 0.34, f = h.arc(1.5, h.o(h.a, 0.3, h.r(-0.8, 0.8), 0.7), 0, h.r(-0.8, 0.8)); h.k.q('ball', { p: h.a, s: 1.05, life: T, in: 0.02, out: 0.98, c: '#4a505c', h: 1.2, b: 1.1, u: (q, t, x) => f(x, q.P) }); h.k.s({ f: (u, t, x, out) => f(cl(x * 1.2 - (1 - u) * 0.35), out), w: 0.6, wf: (u) => u, c: '#ff5a12', c1: '#ffe0a0', life: T * 1.2, h: 2 }); },
  'hit-cannon'(fx, c) { const h = H(fx, c); h.k.q('burst', { p: h.b, s: 2.7, s0: 0.4, life: 0.13, c: '#ffd890', h: 2.3, add: 0.5, b: 1.7, rot: h.r(6) }); fx.sprite('smoke', h.b, { size: 1.2, life: 0.55, color: '#8a8078', vel: V(0, 2, 0), add: 0 }); fx.sparks({ p: h.b, n: 10, dir: UP, cone: 75, speed: [5, 13], colors: ['#fff6d8', '#ffb03a', '#b8320a'] }); fx.shake(0.07, 0.12); },
  'shot-missile'(fx, c) { // rơi từ trên trời xuống
    const h = H(fx, c), T = c.e?.t || 0.34, sx = h.r(-2, 2), pos = (x, out) => { const q = fx.topPos(h.foe); return out.set(q.x + sx * (1 - x), q.y + 5.5 * (1 - x), q.z - 1.5 * (1 - x)); }, P = V(); h.k.q('fang', { p: h.b, s: [0.9, 1.9], Y: V(0, 1, 0), life: T, in: 0.02, out: 0.98, c: '#ff5a4a', h: 1.7, b: 1.2, u: (q, t, x) => { pos(x, q.P); pos(Math.max(0, x - 0.06), P); q.Y.subVectors(P, q.P); if (q.Y.lengthSq() < 1e-4) q.Y.set(0, 1, 0); q.Y.normalize(); } }); h.k.s({ f: (u, t, x, out) => pos(cl(x * 1.15 - (1 - u) * 0.45), out), w: 0.6, wf: (u) => u, c: '#ff7a1a', c1: '#fff2c0', life: T * 1.25, h: 2.2 }); h.k.f('ringT', { p: h.b, fol: h.foe, s: 2.8, s0: 1.6, s1: 0.8, c: '#ff3a2a', h: 1.8, life: T });
  },
  'hit-missile'(fx, c) { const h = H(fx, c); h.k.q('burst', { p: h.b, s: 3.6, s0: 0.4, life: 0.15, c: '#ffc04a', h: 2.4, add: 0.5, b: 1.8, rot: h.r(6) }); for (let i = 0; i < 3; i++) fx.sprite(i ? 'flame' : 'smoke', h.b, { size: 1.2, life: 0.5, color: i ? '#ff7a1f' : '#6a605a', vel: h.rd(1).multiplyScalar(2.5), add: i ? 1 : 0 }); fx.light(h.b, { color: '#ff9a3a', r: 5, k: 1.4, life: 0.25 }); fx.shake(0.1, 0.16); fx.wave(h.b, { k: 0.9, r: 4 }); },
  'shot-dart'(fx, c) { const h = H(fx, c), T = c.e?.t || 0.34, f = h.arc(0.35, h.o(h.a, 0.6, 0, 0.6), 0); h.k.q('needle', { p: h.a, s: [0.5, 1.9], Y: h.d.clone(), life: T, in: 0.02, out: 0.98, c: '#eaffb0', h: 2.4, b: 1, u: (q, t, x) => f(x, q.P) }); h.k.s({ f: (u, t, x, out) => f(cl(x * 1.1 - (1 - u) * 0.4), out), w: 0.16, wf: (u) => u, c: '#6ac01a', c1: '#d8ff6a', life: T * 1.2, h: 2 }); },
  'hit-dart'(fx, c) { const h = H(fx, c); h.k.q('splat', { p: h.b, s: 1.9, s0: 0.3, life: 0.25, c: '#a8f03a', h: 1.7, b: 1.6 }); h.k.q('swirl', { p: V(h.b.x, h.b.y + 1.3, h.b.z), fol: h.foe, s: 1.4, spin: 8, life: 0.7, c: '#c8ff6a', h: 1.5, b: 1.4 }); },
};

export default { build, sig };
