// Mười tám cung vòng của Lửa, Sét, Gió. Mỗi món một hình bóng riêng; nền, mép và cách bắt vít cũng khác nhau.
// Quy ước trong tệp này: góc tính bằng ĐỘ, a dương = phía đón đòn (+z). Dựng tại chỗ với x = hướng tâm ra ngoài, z = tiếp tuyến rồi `spin`.
import { THREE, Builder, DEG, TAU, plate, sector, lathe as lathe0, cyl, box, ball, gem, torus, tube, horn, seeded, kTrunk, soft, rec } from './kit.js';
import { toCreasedNormals } from './crease.js';

const { sin, cos, PI, abs, min, max, floor, hypot } = Math;
const V3 = THREE.Vector3, HALF = PI / 2;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const P = (r, a, y = 0) => [r * cos(a * DEG), y, r * sin(a * DEG)];
const halfOf = (size) => size * 30 - 1.6;
const ANG = (a) => a * DEG;
const EL = { lua: ['#ff5a14', '#ffd27a', '#a3170a'], set: ['#1fa8ff', '#dff6ff', '#123a9c'], gio: ['#22e6ae', '#eafff6', '#0c6a63'] };

// ── Khối dựng riêng của tệp này
const flat = (g) => soft(g.index ? g.toNonIndexed() : g);
function solid(tri, crease = 38) {
  let vol = 0;
  for (let i = 0; i < tri.length; i += 9) {
    const [a, b, c, d, e, f, g, h, k] = [tri[i], tri[i + 1], tri[i + 2], tri[i + 3], tri[i + 4], tri[i + 5], tri[i + 6], tri[i + 7], tri[i + 8]];
    vol += a * (e * k - f * h) - b * (d * k - f * g) + c * (d * h - e * g);
  }
  if (vol < 0) for (let i = 0; i < tri.length; i += 9) for (let j = 0; j < 3; j++) { const s = tri[i + 3 + j]; tri[i + 3 + j] = tri[i + 6 + j]; tri[i + 6 + j] = s; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); g.computeVertexNormals();
  return crease ? toCreasedNormals(g, crease * DEG) : g;
}
/** Tấm cong kín: hai mặt cho bằng hàm (u,v) -> [x,y,z]. */
const slab = rec(function slab(top, bot, nu, nv, crease = 38) {
  const tri = [], q = (a, b, c, d) => tri.push(...a, ...b, ...c, ...b, ...d, ...c);
  const A = [], B = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { A.push(top(i / nu, j / nv)); B.push(bot(i / nu, j / nv)); }
  const k = (i, j) => i * (nv + 1) + j;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    q(A[k(i, j)], A[k(i + 1, j)], A[k(i, j + 1)], A[k(i + 1, j + 1)]); q(B[k(i, j)], B[k(i, j + 1)], B[k(i + 1, j)], B[k(i + 1, j + 1)]);
  }
  for (let i = 0; i < nu; i++) { q(A[k(i, 0)], B[k(i, 0)], A[k(i + 1, 0)], B[k(i + 1, 0)]); q(A[k(i, nv)], A[k(i + 1, nv)], B[k(i, nv)], B[k(i + 1, nv)]); }
  for (let j = 0; j < nv; j++) { q(A[k(0, j)], A[k(0, j + 1)], B[k(0, j)], B[k(0, j + 1)]); q(A[k(nu, j)], B[k(nu, j)], A[k(nu, j + 1)], B[k(nu, j + 1)]); }
  return solid(tri, crease);
});
/** Quét một mặt cắt [r,y] kín quanh trục con quay từ góc a0 tới a1 (độ), hai đầu vát `bv`. */
const sweep = rec(function sweep(prof, a0, a1, n, { bv = 0.012, crease = 32 } = {}) {
  const f = typeof prof === 'function' ? prof : () => prof, rm = f(0.5).reduce((s, p) => s + p[0], 0) / f(0.5).length, da = bv / rm / DEG;
  const rings = [], ring = (a, t, shrink) => {
    const p = f(t), cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length;
    rings.push(p.map(([r, y]) => { const d = hypot(r - cx, y - cy) || 1, s = shrink ? max(0.3, 1 - shrink / d) : 1; return P(cx + (r - cx) * s, a, cy + (y - cy) * s); }));
  };
  if (bv) ring(a0, 0, bv);
  for (let i = 0; i <= n; i++) ring(lerp(a0 + da, a1 - da, i / n), i / n, 0);
  if (bv) ring(a1, 1, bv);
  const tri = [], m = f(0).length;
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m, a = rings[i], b = rings[i + 1]; tri.push(...a[j], ...a[k], ...b[j], ...a[k], ...b[k], ...b[j]); }
  const p0 = f(0).map((p) => new THREE.Vector2(...p)), cw = THREE.ShapeUtils.isClockWise(p0), faces = THREE.ShapeUtils.triangulateShape(cw ? p0.slice().reverse() : p0, []);
  const ix = (i) => (cw ? m - 1 - i : i), R0 = rings[0], R1 = rings[rings.length - 1];
  // Nắp phải ngược chiều nhau và khớp chiều của thành: thử cả hai bằng thể tích.
  const area = p0.reduce((s, p, i) => { const q = p0[(i + 1) % m]; return s + p.x * q.y - q.x * p.y; }, 0);
  for (const [a, b, c] of faces) {
    const t0 = [R0[ix(a)], R0[ix(b)], R0[ix(c)]], t1 = [R1[ix(a)], R1[ix(b)], R1[ix(c)]];
    if (area > 0) { tri.push(...t0[0], ...t0[2], ...t0[1], ...t1[0], ...t1[1], ...t1[2]); } else { tri.push(...t0[0], ...t0[1], ...t0[2], ...t1[0], ...t1[2], ...t1[1]); }
  }
  return solid(tri, crease);
});
function rock(seed, r, sc = [1, 1, 1], d = 1, amp = 0.32) {
  const g = new THREE.IcosahedronGeometry(r, d), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = sin(Math.round(x / r * 90) * 12.9 + Math.round(y / r * 90) * 78.2 + Math.round(z / r * 90) * 37.7 + seed * 3.1) * 43758.5, k = 1 - amp * (h - floor(h));
    p.setXYZ(i, x * k * sc[0], y * k * sc[1], z * k * sc[2]);
  }
  return flat(g);
}
/** Tiện tròn, tự lật thứ tự mặt cắt để mặt luôn quay ra ngoài. */
const lathe = (prof, seg) => { let s = 0; for (let i = 0; i < prof.length - 1; i++) s += (prof[i][0] + prof[i + 1][0]) * (prof[i + 1][1] - prof[i][1]); return lathe0(s < 0 ? prof.slice().reverse() : prof, seg); };
/** Tô theo ô lưới của slab: fn(i, j) -> màu. */
function tintCells(b, mat, nv, fn) { const g = b.bins[mat][b.bins[mat].length - 1], c = g.attributes.color, nc = g.attributes.position.count; for (let i = 0; i < nc; i++) { const q = floor(i / 12); TC.set(fn(floor(q / nv), q % nv)); c.setXYZ(i, TC.r, TC.g, TC.b); } }
const curveOf = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)));
function frame(c, t) {
  const p = c.getPoint(t), T = c.getTangent(t), N = new V3(0, 1, 0).cross(T).normalize(), B = T.clone().cross(N).normalize();
  return { p, T, N, B, on: (x, y, s = 0) => p.clone().addScaledVector(N, x).addScaledVector(B, y).addScaledVector(T, s).toArray() };
}
/** Đai ôm quanh một thân cong tại vị trí t. */
function collar(pts, t, w, h, r, seg = 20, rad = 6) {
  const f = frame(curveOf(pts), t), q = [];
  for (let i = 0; i < 14; i++) q.push(f.on(cos(i / 14 * TAU) * w, sin(i / 14 * TAU) * h));
  return tube(q, r, seg, rad, true);
}
/** Vỏ nứt: nhiều mảnh vỏ bọc quanh thân cong, khe hở để lộ lõi sáng. */
function shards(pts, w, h, { t0 = 0, t1 = 0.86, n = 7, m = 7, gap = 0.13, seed = 1, th = 0.2 }) {
  const c = curveOf(pts), R = seeded(seed), out = [], J = [];
  for (let i = 0; i <= n; i++) { J.push([]); for (let j = 0; j < m; j++) J[i].push([(R() - 0.5) * 0.5, (R() - 0.5) * 0.55]); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const lift = 1 + R() * 0.1, k = (j + 1) % m;
    const cor = (a, b, da, db) => { const q = J[a][b % m], off = i % 2 ? 0.5 : 0; return [lerp(t0, t1, clamp((a + (a > 0 && a < n ? q[0] : 0) + da) / n)), (b + off + q[1] + db) / m * TAU]; };
    const c00 = cor(i, j, gap, gap), c10 = cor(i + 1, j, -gap, gap), c01 = cor(i, j + 1, gap, -gap), c11 = cor(i + 1, j + 1, -gap, -gap);
    const at = (s) => (u, v) => { const t = lerp(lerp(c00[0], c10[0], u), lerp(c01[0], c11[0], u), v), a = lerp(lerp(c00[1], c10[1], u), lerp(c01[1], c11[1], u), v); return frame(c, t).on(cos(a) * w(t) * s, sin(a) * h(t) * s); };
    out.push(slab(at(lift), at(1 - th), 1, 2, 24));
  }
  return out;
}
/** Lưỡi mỏng giữa hai mép cong; sống dao ở v = ridge. e0, e1: u -> [r, a, y]. */
function blade(e0, e1, th, { nu = 16, ridge = 0.35, bot = 0.5, crease = 20 } = {}) {
  const R = [0, ridge, 1], pos = (u, v) => { const a = e0(u), b = e1(u), A = P(a[0], a[1], a[2]), B = P(b[0], b[1], b[2]); return [0, 1, 2].map((i) => lerp(A[i], B[i], v)); };
  const s = (sg) => (u, v) => { const j = Math.round(v * 2), p = pos(u, R[j]), t = typeof th === 'function' ? th(u) : th; p[1] += sg * (j === 1 ? t : 0.002); return p; };
  return slab(s(1), s(-bot), nu, 2, crease);
}
/** Lông vũ: c = ba điểm điều khiển [r, a, y], bề ngang w, mép xẻ `notch` lần. */
const bez = (c) => { const [a, b, d] = c.map((q) => P(...q)); return (u) => [0, 1, 2].map((i) => (1 - u) * (1 - u) * a[i] + 2 * u * (1 - u) * b[i] + u * u * d[i]); };
function feather(c, w, { nu = 12, nv = 4, notch = 5, th = 0.012, camber = 0.03, cut = 0.22, rib = 0.004, point = 0.75 } = {}) {
  const C = bez(c), W = (u) => w * (0.32 + 0.68 * sin(PI * clamp(u * 0.62 + 0.02) ** 0.9)) * (u > point ? Math.sqrt(max(0.0025, 1 - ((u - point) / (1 - point)) ** 2)) : 1);
  const at = (dy) => (u, v) => {
    const p = C(u), q = C(min(1, u + 0.02)), o = C(max(0, u - 0.02)), dx = q[0] - o[0], dz = q[2] - o[2], l = hypot(dx, dz) || 1, s = v * 2 - 1, e = abs(s);
    const saw = notch && e > 0.99 ? 1 - cut * ((u * notch) % 1) : 1, uu = W(u) * s * saw, sl = -0.35 * e * W(u) * (u < 0.96 ? 1 : 0);
    return [p[0] - dz / l * uu + dx / l * sl, p[1] + camber * (1 - e * e) - camber + rib * sin((u * 9 + e * 1.4) * TAU) * (e > 0.05 ? 1 : 0) + dy, p[2] + dx / l * uu + dz / l * sl];
  };
  return slab(at(th), at(0), nu, nv, 30);
}
const quill = (c, w, up = 0.014, seg = 8, u1 = 0.93) => { const C = bez(c), q = []; for (let i = 0; i <= 4; i++) { const p = C(i / 4 * u1); q.push([p[0], p[1] + up, p[2]]); } return horn(q, (t) => w * (1.1 - t * 0.9), (t) => w * (1.1 - t * 0.9), seg, 5); };
/** Đọc trạng thái trận: nhận cả st.ammo lẫn st.mem.ammo; giá trị lạ coi như 0. Không cấp phát mỗi khung. */
const num = (v) => (typeof v === 'number' && v === v ? v : v === true ? 1 : undefined);
const get = (st, k, def = 0) => num(st[k]) ?? num(st.mem?.[k]) ?? def;
const hex = (r, h) => flat(cyl(r, r * 0.86, h, 6));
/** Tô lại khối vừa thêm: fn(x,y,z, tâm mặt) -> [màu, độ sáng]. perFace: mỗi tam giác một màu, ranh sắc. */
const TC = new THREE.Color();
function tint(b, mat, fn, perFace = false) { const l = b.bins[mat]; l[l.length - 1] = tinted(l[l.length - 1], fn, perFace); }
const tinted = rec((g, fn, perFace) => {
  const p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i += 3) {
    const m = [0, 1, 2].map((k) => (p.array[i * 3 + k] + p.array[i * 3 + 3 + k] + p.array[i * 3 + 6 + k]) / 3);
    for (let j = 0; j < 3; j++) { const q = perFace ? m : [p.getX(i + j), p.getY(i + j), p.getZ(i + j)], [col, k = 1] = fn(...q); TC.set(col); c.setXYZ(i + j, TC.r * k, TC.g * k, TC.b * k); }
  }
  return g;
});
const MIX = new THREE.Color(), MIX2 = new THREE.Color();
const mix = (stops, t) => { t = clamp(t) * (stops.length - 1); const i = min(stops.length - 2, floor(t)); return '#' + MIX.set(stops[i]).lerp(MIX2.set(stops[i + 1]), t - i).getHexString(); };
/** Đổi độ sáng khối glow của một nhóm mà không động vật liệu dùng chung. */
function shine(b, k, mat = 'glow') {
  const m = b.group.children.find((c) => c.name === mat && c.isMesh); if (!m) return;
  if (!m.userData.own) { m.material = m.material.clone(); m.userData.own = 1; }
  m.material.color.setScalar(k);
}
/** Máng dưới của mọi cung: mép ngoài `outer(t)` riêng từng món, gờ trong màu bậc để cả vòng liền mạch. */
function tray(b, size, { outer = 0.86, color = '#39414e', mat = 'metal', n, y = -0.12, h = 0.1, rail = true, bevel = 0.016 } = {}) {
  const H = halfOf(size);
  b.add(mat, sector(0.52, outer, ANG(-H), ANG(H), { y, h, bevel, n: n || size * 14 }), color);
  if (rail) b.add('metal', sweep([[0.522, y + h - 0.02], [0.522, y + h + 0.03], [0.535, y + h + 0.042], [0.56, y + h + 0.042], [0.572, y + h + 0.03], [0.572, y + h - 0.02]], -H, H, size * 9), b.trim);
  return H;
}
const bolt = (b, r, a, y, s = 0.02, color = '#c9d2de') => b.add('metal', hex(s, s * 1.1), color, { at: [r, y, 0], spin: ANG(a) });
/** Đá quý nạm trong ổ kim loại màu bậc. */
function jewel(b, r, a, y, s, color, k = 2.2) {
  b.add('metal', torus(s * 1.05, s * 0.34, 6, 16), b.trim, { at: [r, y, 0], spin: ANG(a) });
  b.add('glow', flat(kTrunk(s * 0.45, s, s * 0.7, 6)), color, { at: [r, y + s * 0.3, 0], spin: ANG(a), k });
}

export const RING_A = {
  // ═════════════ LỬA
  'nanh-than'(b, tier) {
    const R = seeded(7), J = Array.from({ length: 16 }, () => R()), H = tray(b, 1, { outer: (t) => 0.8 + 0.07 * J[floor(t * 15)], color: '#544c4a', n: 15 });
    const pts = [P(0.58, -12, 0.03), P(0.82, -14, 0.09), P(1.03, -3, 0.115), P(1.12, 26, 0.06)], w = (t) => 0.168 * (1 - t) ** 0.62 + 0.004, h = (t) => 0.125 * (1 - t) ** 0.6 + 0.004;
    b.add('glow', horn(pts, (t) => w(t) * (t < 0.12 ? 0.6 : t < 0.8 ? 0.88 : 1), (t) => h(t) * (t < 0.12 ? 0.6 : t < 0.8 ? 0.88 : 1), 24, 10), EL.lua[0]);
    tint(b, 'glow', (x, y, z) => { const a = Math.atan2(z, x) / DEG, t = clamp((a + 6) / 30); return [mix(['#ff2a06', '#ff5a10', '#ffc060', '#fff6e0'], t), lerp(1.6, 3.2, t)]; });
    shards(pts, w, h, { t0: 0.16, t1: 0.86, n: 6, m: 7, seed: 5 }).forEach((g, i) => b.add('matte', g, ['#2b2523', '#1d1918', '#38302c'][i % 3]));
    // Ổ sắt rèn ôm chân nanh: ống loe, hai đai, vấu bắt đinh.
    b.add('metal', horn([P(0.555, -12, 0.028), P(0.6, -12.4, 0.036), P(0.68, -13.2, 0.058), P(0.735, -13.6, 0.074)], (t) => 0.15 + 0.024 * sin(t * PI), (t) => 0.115 + 0.025 * sin(t * PI), 8, 12), '#4d525d');
    for (const [t, c, k] of [[0.0, '#7b8391', 0.92], [0.21, b.trim, 1.13], [0.29, '#4d525d', 1.1]]) b.add('metal', collar(pts, t, w(t) * k, h(t) * k, 0.021), c);
    for (const s of [-1, 1]) bolt(b, 0.64, -12.6 + s * 9, 0.122, 0.022, '#d8b070');
    // Đống than hồng quanh chân nanh.
    for (let i = 0; i < 9; i++) { const a = 5 + i * 2.5 + R() * 2, r = 0.62 + R() * 0.2; b.add('matte', rock(i, 0.05 + R() * 0.028, [1, 0.8, 1]), i % 2 ? '#26201e' : '#3a312d', { at: P(r, a, 0) }); if (i % 2) b.add('glow', rock(i + 40, 0.034), '#ff4a10', { at: P(r + 0.03, a + 3, 0.0), k: 1.8 }); }
    b.add('metal', sector(0.6, 0.79, ANG(-H + 1), ANG(-25), { y: -0.03, h: 0.05 }), '#565b66'); bolt(b, 0.65, -26.2, 0.028); bolt(b, 0.75, -26.4, 0.028);
    if (tier >= 2) {
      const q = [P(0.7, 14, 0.0), P(0.86, 14, 0.03), P(0.97, 20, 0.03), P(1.0, 28, 0.0)], s = 0.5;
      b.add('glow', horn(q, (t) => w(t) * s * 0.88, (t) => h(t) * s * 0.88, 10, 8), '#ff7a20', { k: 2 }); shards(q, (t) => w(t) * s, (t) => h(t) * s, { t0: 0.05, t1: 0.75, n: 4, m: 5, seed: 9 }).forEach((g) => b.add('matte', g, '#2b2523'));
      b.add('metal', collar(q, 0.12, w(0.12) * s * 1.1, h(0.12) * s * 1.1, 0.014, 14, 5), b.trim);
    }
    if (tier >= 3) for (const t of [0.33, 0.5, 0.65]) b.add('metal', collar(pts, t, w(t) * 1.1, h(t) * 1.1, 0.009, 20, 5), b.trim);
    b.anim((t, st) => shine(b, 0.85 + 0.15 * sin(t * 3.1) + (st.flash || 0) * 1.5));
  },

  'long-vu-ruc'(b, tier) {
    const H = tray(b, 1, { outer: (t) => 0.74 + 0.045 * abs(sin(t * PI * 5)), color: '#4a2a22', n: 30 });
    b.add('gloss', sector(0.58, 0.71, ANG(-H + 2), ANG(H - 2), { y: -0.03, h: 0.04, seg: 1 }), '#4a0a05');
    const F = [[[0.6, -21, 0.02], [0.86, -24, 0.12], [1.1, -9, 0.05]], [[0.6, -8, 0.05], [0.88, -8, 0.17], [1.13, 9, 0.1]], [[0.6, 5, 0.08], [0.87, 9, 0.22], [1.08, 25, 0.15]]];
    const pal = [['#5e0a04', '#c02006', '#ff5a0a'], ['#8e1404', '#e84404', '#ff9a10'], ['#b52a04', '#ff7206', '#ffc21e']];
    F.forEach((c, i) => {
      b.add('metal', feather(c, 0.1, { nu: 18, nv: 6, notch: 8, cut: 0.42, camber: 0.04, rib: 0.007, point: 0.6 }), '#fff');
      tint(b, 'metal', (x, y, z) => [mix(pal[i], (hypot(x, z) - 0.62) / 0.46)]);
      b.add('glow', quill(c, 0.0095, 0.016, 9), '#ffb030', { k: 1.9 });
      const C = bez(c);
      for (let j = 0; j < 5; j++) for (const s of [-1, 1]) { // tơ lông cháy sáng toả từ gân
        const u = 0.3 + j * 0.125, p = C(u), q = C(u + 0.04), l = hypot(q[0] - p[0], q[2] - p[2]), dx = (q[0] - p[0]) / l, dz = (q[2] - p[2]) / l, w = 0.078 - abs(j - 1.5) * 0.008, k = (r, f) => [p[0] - dz * s * r + dx * f, p[1] + 0.017 - r * r * 6.5, p[2] + dx * s * r + dz * f];
        b.add('glow', horn([k(0, 0), k(w * 0.55, 0.03), k(w, 0.075)], (t) => 0.0065 * (1 - t) + 0.0008, (t) => 0.005 * (1 - t) + 0.0008, 4, 4), j > 2 ? '#ffd860' : '#ff8a1a', { k: 1.7 });
      }
      b.add('metal', collar(c.map((q) => P(...q)), 0.1, 0.05, 0.022, 0.012, 16, 5), b.trim);
    });
    // Chốt quạt giữ ba cuống.
    b.add('metal', sweep([[0.575, 0], [0.575, 0.09], [0.6, 0.12], [0.63, 0.12], [0.65, 0.08], [0.65, 0]], -24, 10, 9), '#c98a2e');
    for (const a of [-21, -7, 7]) bolt(b, 0.612, a, 0.125, 0.02, '#ffe2a0');
    b.add('metal', sector(0.72, 0.79, ANG(18), ANG(H - 1), { y: -0.09, h: 0.06 }), '#c98a2e');
    if (tier >= 2) { const c = [[0.6, -25, -0.03], [0.82, -29, 0.0], [0.98, -25, -0.04]]; b.add('gloss', feather(c, 0.07, { nu: 12 }), '#8c1206', { to: '#ff6a14', axis: 'r' }); b.add('glow', quill(c, 0.008), '#ffb040', { k: 2 }); jewel(b, 0.66, 20, 0.04, 0.035, '#ff5a14'); }
    if (tier >= 3) F.forEach((c) => { for (const s of [-1, 1]) { const C = bez(c), q = [0.16, 0.35, 0.55, 0.72].map((u) => { const p = C(u), o = C(u + 0.03), l = hypot(o[0] - p[0], o[2] - p[2]); return [p[0] - (o[2] - p[2]) / l * s * 0.045, p[1] + 0.014, p[2] + (o[0] - p[0]) / l * s * 0.045]; }); b.add('metal', tube(q, 0.005, 6, 4), b.trim); } });
    b.anim((t, st) => shine(b, 0.8 + 0.2 * sin(t * 4) + (st.flash || 0) * 1.6));
  },

  'lo-ren'(b, tier) {
    const H = tray(b, 2, { outer: (t) => (floor(t * 11) % 2 ? 0.9 : 0.85), color: '#565a66', n: 44 });
    // Thân lò gạch chịu lửa, mặt nghiêng ra ngoài.
    const a0 = -17, a1 = 25, brick = '#6d3a2a';
    b.add('matte', sweep([[0.6, -0.02], [0.6, 0.17], [0.66, 0.2], [0.72, 0.2], [0.76, -0.02]], a0, a1, 8), brick);
    // Hai trụ gạch xây so le từng viên quanh cửa lò.
    const edge = (y) => (y > 0.14 ? lerp(0.93, 0.84, (y - 0.14) / 0.07) : lerp(1.045, 0.93, clamp(y / 0.14)));
    for (const [s, e] of [[a0, a0 + 8], [a1 - 8, a1]]) { b.add('matte', sweep([[0.72, -0.06], [0.72, 0.19], [0.83, 0.19], [0.91, 0.14], [1.025, 0.0], [1.025, -0.06]], s + 0.4, e - 0.4, 2), '#2c1a15');
      for (let k = 0; k < 4; k++) { const y0 = -0.045 + k * 0.062, y1 = y0 + 0.054, m = k % 2 ? 0.36 : 0.64, pf = [[0.74, y0], [0.74, y1], [edge(y1), y1], [edge(y0), y0]]; b.add('matte', sweep(pf, s, lerp(s, e, m) - 0.35, 1, { bv: 0.007 }), k % 2 ? '#9c4a30' : '#7e3a26'); b.add('matte', sweep(pf, lerp(s, e, m) + 0.35, e, 1, { bv: 0.007 }), k % 2 ? '#863f29' : '#a85436'); } }
    b.add('metal', sweep([[0.99, -0.09], [0.99, -0.01], [1.05, 0.02], [1.09, -0.01], [1.09, -0.09]], a0 - 1, a1 + 1, 10), '#565c68');
    b.add('metal', sweep([[0.63, 0.19], [0.63, 0.235], [0.8, 0.235], [0.89, 0.2], [0.87, 0.165], [0.78, 0.19]], a0 - 1, a1 + 1, 10), '#4b505b');
    b.add('metal', sweep([[0.65, 0.23], [0.65, 0.242], [0.69, 0.242], [0.69, 0.23]], a0, a1, 10, { bv: 0 }), b.trim);
    for (const a of [a0 + 5, 4, a1 - 5]) { b.add('metal', sweep([[0.7, 0.23], [0.7, 0.246], [0.8, 0.246], [0.895, 0.21], [0.89, 0.195], [0.8, 0.23]], a - 1.6, a + 1.6, 1, { bv: 0.004 }), '#7c8494'); bolt(b, 0.74, a, 0.248, 0.014, '#d8b070'); }
    // Than hồng thật nằm sau song sắt.
    b.add('glow', sweep([[0.74, 0], [0.74, 0.12], [0.84, 0.08], [0.95, -0.02], [0.95, -0.05], [0.74, -0.05]], a0 + 7, a1 - 7, 6, { bv: 0 }), '#c81e04', { k: 0.9 });
    const R = seeded(4);
    for (let i = 0; i < 15; i++) { const u = (i % 5) / 4, v = floor(i / 5) / 2, h = R(); b.add('glow', rock(i, 0.042 + 0.016 * R()), h > 0.6 ? '#ffc45a' : h > 0.25 ? '#ff6a14' : '#e02a06', { at: P(lerp(0.84, 0.96, v), lerp(a0 + 10, a1 - 10, u) + R() * 2, lerp(0.12, 0.0, v)), k: 1.2 + h * 1.4 }); }
    for (let i = 0; i < 6; i++) { const a = lerp(a0 + 9, a1 - 9, i / 5); b.add('metal', tube([P(0.87, a, 0.19), P(0.96, a, 0.135), P(1.045, a, 0.01)], 0.011, 6, 6), '#23252b'); }
    b.add('metal', tube([a0 + 7, -5, 4, 13, a1 - 7].map((a) => P(0.975, a, 0.12)), 0.012, 14, 6), '#23252b');
    for (const a of [a0 + 4, a1 - 4]) { bolt(b, 0.84, a, 0.22, 0.018, '#d8b070'); bolt(b, 1.05, a, 0.03, 0.018, '#d8b070'); }
    // Ống khói.
    b.add('metal', lathe([[0.001, 0.0], [0.06, 0], [0.06, 0.05], [0.075, 0.055], [0.075, 0.08], [0.055, 0.08], [0.05, 0.03], [0.001, 0.03]], 18), '#8a4a26', { at: P(0.6, 16, 0.155) });
    b.add('glow', cyl(0.05, 0.05, 0.01, 14), '#ff7a1a', { at: P(0.6, 16, 0.2), k: 2 });
    // Bễ đồng xếp nếp, phập phồng.
    const s = b.sub(), pr = [[0.001, -0.13]]; for (let i = 0; i <= 12; i++) pr.push([i % 2 ? 0.088 : 0.135, -0.13 + i * 0.26 / 12]); pr.push([0.001, 0.13]);
    s.add('metal', toCreasedNormals(lathe(pr, 22), 0.5), '#c56a30', { rot: [HALF, 0, 0] });
    for (const z of [-0.14, 0.14]) s.add('metal', cyl(0.142, 0.142, 0.026, 22), z < 0 ? '#c98a3c' : '#e0a050', { rot: [HALF, 0, 0], at: [0, 0, z] });
    s.add('metal', tube([[0.06, 0, -0.15], [0.05, 0.02, -0.21], [-0.05, 0.02, -0.21], [-0.06, 0, -0.15]], 0.014, 12, 6), b.trim);
    s.group.position.set(...P(0.8, -39, 0.06)); s.group.rotation.y = 39 * DEG;
    b.add('metal', tube([P(0.8, -29, 0.06), P(0.8, -23, 0.06), P(0.76, -16, 0.06)], 0.045, 8, 10), '#a2592a');
    // Đe thép phía đón đòn, thỏi sắt nung nằm trên.
    const q = { spin: ANG(43) };
    b.add('metal', box(0.2, 0.06, 0.2, 0.014), '#6a7280', { at: [0.8, 0.0, 0], ...q }); b.add('metal', flat(cyl(0.085, 0.06, 0.08, 4)), '#7c8595', { at: [0.8, 0.06, 0], rot: [0, PI / 4, 0], ...q });
    b.add('metal', box(0.16, 0.06, 0.24, 0.014), '#aab3c0', { at: [0.8, 0.125, -0.02], ...q });
    b.add('metal', horn([[0.8, 0.125, 0.07], [0.82, 0.128, 0.16], [0.87, 0.13, 0.25]], (t) => 0.078 * (1 - t) ** 0.7 + 0.003, (t) => 0.034 * (1 - t) ** 0.8 + 0.003, 10, 10), '#8f99a8', q);
    b.add('glow', box(0.045, 0.035, 0.2, 0.008), '#ff8a24', { at: [0.8, 0.172, -0.03], rot: [0, 0.4, 0], spin: ANG(43), k: 2.2 });
    if (tier >= 2) { b.add('matte', cyl(0.013, 0.012, 0.3, 8), '#6b4526', { rot: [0, 0, HALF], at: [0.78, 0.03, 0.16], ...q }); b.add('metal', box(0.07, 0.06, 0.1, 0.012), b.trim, { at: [0.94, 0.035, 0.16], ...q }); jewel(b, 0.72, 4, 0.24, 0.026, '#ff5a14'); }
    if (tier >= 3) b.add('metal', sweep([[0.97, 0.16], [0.95, 0.18], [0.92, 0.18], [0.94, 0.15]], a0 - 1.5, a1 + 1.5, 10), b.trim);
    b.anim((t, st) => { const m = min(1, get(st, 'mem') / 10); shine(b, 0.62 + 0.14 * sin(t * 2.6) + m * 1.1 + (st.flash || 0)); s.group.scale.z = 0.92 + 0.13 * sin(t * (2.2 + m * 3)); });
  },

  'banh-phao'(b, tier) {
    const H = tray(b, 2, { outer: (t) => 0.8 + 0.06 * abs(sin(t * PI * 9)) ** 0.6, color: '#5c0806', mat: 'gloss', n: 36 });
    b.add('metal', sector((t) => 0.775 + 0.06 * abs(sin(t * PI * 9)) ** 0.6, (t) => 0.8 + 0.06 * abs(sin(t * PI * 9)) ** 0.6, ANG(-H), ANG(H), { y: -0.05, h: 0.045, n: 36, bevel: 0.006, seg: 1 }), '#e8b23c');
    const angs = [-47, -31.5, -18.5, -6, 6.5, 19, 31.5, 44], ends = { gloss: [], metal: [] }, s = b.sub(), spark = b.sub();
    const paper = lathe([[0.001, -0.18], [0.045, -0.18], [0.052, -0.165], [0.066, -0.15], [0.078, -0.125], [0.078, 0.13], [0.066, 0.155], [0.05, 0.16], [0.046, 0.15], [0.001, 0.145]], 12);
    angs.forEach((a, i) => {
      const big = i === 0 ? 1.42 : 1, L = { rot: [0, 0, -HALF - (i % 2 ? 0.1 : -0.06)], at: [i % 2 ? 0.9 : 0.86, i === 0 ? 0.1 : i % 2 ? 0.105 : 0.045, 0], spin: ANG(a), scale: big };
      s.add('gloss', paper, i === 0 ? '#8e0608' : i % 2 ? '#c00c0e' : '#a8080c', L);
      s.add('gloss', cyl(0.03, 0.02, 0.02, 8), '#f6e6c0', { ...L, at: [L.at[0] + 0.15 * big, L.at[1] - (i % 2 ? 0.015 : -0.01), 0], scale: 1 });
      for (const y of [-0.095, 0.1]) { const band = lathe([[0.07, y - 0.02], [0.083, y - 0.018], [0.083, y + 0.018], [0.07, y + 0.02]], 12); s.add('metal', band, '#ffc744', L); }
      s.add('metal', lathe([[0.074, -0.012], [0.081, 0], [0.074, 0.012]], 12), i === 0 ? '#ffe9a0' : '#ffc744', L);
      s.add('metal', gem(0.03), '#ffd76a', { scale: [1.6 * big, 0.5, big], at: [L.at[0], L.at[1] + 0.074 * big, 0], spin: ANG(a) });
      for (const m of ['gloss', 'metal']) ends[m].push(s.bins[m].reduce((n, g) => n + g.attributes.position.count, 0));
      // Hố cháy lộ ra khi viên đã nổ + ngòi riêng nối vào dây chính.
      b.add('matte', cyl(0.05, 0.062, 0.02, 12), '#17100e', { at: [0.72, -0.02, 0], spin: ANG(a) }); b.add('glow', torus(0.05, 0.006, 4, 12), '#ff4a10', { at: [0.72, -0.008, 0], spin: ANG(a), k: 0.9 });
      b.add('matte', tube([P(0.605, a - 3, 0.04), P(0.64, a, 0.075), P(0.69, a, 0.05)], 0.011, 6, 5), '#e9d3a0');
    });
    // Dây ngòi bện hai sợi.
    for (const ph of [0, PI]) { const q = []; for (let i = 0; i <= 40; i++) { const a = lerp(-H + 1, H - 3, i / 40), k = i * 1.25 + ph; q.push(P(0.606 + 0.016 * cos(k), a, 0.035 + 0.016 * sin(k))); } b.add('matte', tube(q, 0.017, 72, 4), ph ? '#c9342a' : '#f0dcae'); }
    b.add('matte', tube([P(0.606, H - 4, 0.035), P(0.66, H - 3, 0.09), P(0.74, H - 5, 0.13)], 0.015, 8, 5), '#f0dcae');
    spark.add('glow', gem(0.05), '#ffd060', { k: 3 }); spark.add('glow', gem(0.075), '#ff6a14', { scale: [0.35, 1, 0.35], k: 2 }); spark.add('glow', gem(0.075), '#ff6a14', { scale: [1, 0.35, 0.35], k: 2 }); spark.add('glow', gem(0.075), '#ff6a14', { scale: [0.35, 0.35, 1], k: 2 });
    spark.group.position.set(...P(0.75, H - 5, 0.14));
    if (tier >= 2) for (const a of [-H + 3, H - 8]) b.add('metal', lathe([[0.001, 0.03], [0.02, 0.03], [0.045, 0.012], [0.05, 0], [0.045, -0.01], [0.001, -0.01]], 14), b.trim, { at: P(0.75, a, -0.01) });
    if (tier >= 3) b.add('metal', tube([-50, -30, -10, 10, 30, 50].map((a, i) => P(0.655, a, 0.0)), 0.012, 40, 5), b.trim);
    b.anim((t, st) => {
      const n = get(st, 'ammo', 8);
      for (const m of s.group.children) if (ends[m.name]) m.geometry.setDrawRange(0, n > 0 ? ends[m.name][min(8, n) - 1] : 0);
      const k = n > 0 ? 0.8 + 0.35 * abs(sin(t * 17)) + (st.flash || 0) * 1.5 : 0.001; spark.group.scale.setScalar(k); spark.group.rotation.y = floor(t * 12) * 1.3;
      shine(b, n >= 8 ? 0.25 : 0.7 + 0.3 * sin(t * 2));
    });
  },

  'canh-phuong'(b, tier) {
    const H = tray(b, 3, { outer: (t) => 0.76 + 0.03 * sin(t * PI * 13) ** 2, color: '#5a1a14', n: 78 });
    // Hai trạng thái cùng số đỉnh: xếp và xoè, nối bằng morph để từng chiếc lông tự mở.
    const wing = (B, o) => {
      const n1 = tier >= 3 ? 11 : 10;
      for (let i = 0; i < n1; i++) { // lông sơ cấp: dài dần về phía đón đòn
        const u = i / (n1 - 1), a = lerp(-74, 50, u), L = lerp(0.86, 1.02, u) + o * 0.12, lean = lerp(16, 30, u) * (1 - o * 0.3);
        const c = [[0.62, a, 0.0], [0.82, a + 1, 0.035 + o * 0.03], [min(1.14, L), a + lean, -0.03 + o * 0.12 * (0.4 + u)]];
        B.add('metal', feather(c, 0.085 + 0.02 * u, { nu: 9, nv: 4, notch: 3, cut: 0.25, rib: 0, camber: 0.028, th: 0.014 }), '#7c0d08', { to: '#ff3a14', axis: 'r' });
        B.add('glow', quill(c, 0.0085, 0.012, 5), '#ffb040', { k: 1.7 });
      }
      for (let i = 0; i < 9; i++) { // lông thứ cấp cam
        const a = lerp(-68, 56, i / 8), c = [[0.6, a, 0.045], [0.74, a + 1, 0.1 + o * 0.03], [0.875 + o * 0.07, a + 16 - o * 5, 0.05 + o * 0.07]];
        B.add('metal', feather(c, 0.082, { nu: 6, nv: 4, notch: 2, cut: 0.2, rib: 0, camber: 0.026, th: 0.013 }), '#e0480c', { to: '#ffa22a', axis: 'r' });
      }
      for (let i = 0; i < 9; i++) { // lông phủ vàng
        const a = lerp(-64, 62, i / 8), c = [[0.565, a, 0.085], [0.66, a + 1, 0.14 + o * 0.02], [0.755 + o * 0.03, a + 9, 0.105 + o * 0.04]];
        B.add('metal', feather(c, 0.068, { nu: 5, nv: 4, notch: 0, rib: 0, camber: 0.024, th: 0.012 }), '#ffb52e', { to: '#ffe08a', axis: 'r' });
      }
    };
    const s = b.sub(), op = new Builder(tier); wing(s, 0); wing(op, 1);
    // Xương cánh vàng và khớp bản lề vai, đầu phượng có mào ở phía đón đòn.
    b.add('metal', horn([P(0.575, -78, 0.06), P(0.575, -40, 0.125), P(0.575, 0, 0.145), P(0.575, 40, 0.15), P(0.6, 70, 0.13)], (t) => 0.02 + 0.026 * t, (t) => 0.02 + 0.022 * t, 30, 8), b.trim);
    for (const a of [-52, -22, 8, 38]) { b.add('metal', cyl(0.034, 0.034, 0.05, 12), '#8f5a20', { at: P(0.575, a, 0.155) }); b.add('glow', cyl(0.018, 0.018, 0.01, 10), EL.lua[0], { at: P(0.575, a, 0.184), k: 2.2 }); }
    b.add('metal', cyl(0.115, 0.105, 0.06, 26), '#b06a22', { at: P(0.68, 72, 0.06) }); b.add('metal', torus(0.105, 0.016, 6, 26), b.trim, { at: P(0.68, 72, 0.095) });
    const nk = [P(0.68, 72, 0.12), P(0.8, 72, 0.17), P(0.93, 76, 0.15), P(1.06, 86, 0.08)];
    b.add('metal', horn(nk, (t) => (t < 0.35 ? 0.07 : t < 0.6 ? 0.07 + 0.1 * (t - 0.35) : 0.095 * ((1 - t) / 0.4) ** 0.9 + 0.003), (t) => (t < 0.6 ? 0.06 : 0.06 * ((1 - t) / 0.4) ** 0.8 + 0.003), 18, 10), '#c81f0c'); tint(b, 'metal', (x, y, z) => [mix(['#a3140a', '#e8340e', '#ffb52e', '#fff0b0'], (hypot(x, z) - 0.7) / 0.34)]);
    { const f = frame(curveOf(nk), 0.64), up = f.B.y > 0 ? 1 : -1; for (const s of [-1, 1]) { b.add('metal', ball(0.022, 10, 7), '#4a0a05', { at: f.on(s * 0.058, up * 0.034) }); b.add('glow', ball(0.0145, 8, 6), '#ffe9a0', { at: f.on(s * 0.064, up * 0.044, 0.004), k: 2.4 }); } }
    for (let i = 0; i < 3; i++) b.add('metal', horn([P(0.84 - i * 0.05, 75, 0.19), P(0.8 - i * 0.05, 70 - i * 2, 0.225), P(0.76 - i * 0.04, 61 - i * 3, 0.235)], (t) => 0.02 * (1 - t) + 0.003, (t) => 0.012 * (1 - t) + 0.003, 6, 6), i % 2 ? '#ff8a1e' : '#ffd05a');
    if (tier >= 3) jewel(b, 0.68, 72, 0.2, 0.03, '#ffd27a');
    let o = null;
    b.anim((t, st) => {
      if (o === null) for (const m of s.group.children) {
        const src = op.build && (op._g ||= op.build()).children.find((c) => c.name === m.name); if (!src) continue;
        m.geometry.morphAttributes.position = [src.geometry.attributes.position]; m.geometry.morphAttributes.normal = [src.geometry.attributes.normal]; m.geometry.boundingSphere = m.geometry.boundingBox = null; m.updateMorphTargets();
      }
      const to = get(st, 'open') ? 1 : 0; o = o === null ? to : o + (to - o) * 0.14;
      for (const m of s.group.children) if (m.morphTargetInfluences) m.morphTargetInfluences[0] = o + (o > 0.5 ? 0.06 * sin(t * 3) : 0.03 * sin(t * 2) + 0.03);
      shine(b, 0.8 + 0.2 * sin(t * 3) + (st.flash || 0)); shine(s, 0.5 + 0.7 * o + 0.1 * sin(t * 3) + (st.flash || 0));
    });
  },

  'da-lua'(b, tier) {
    const H = tray(b, 1, { outer: 0.8, color: '#5a5e68' });
    // Hòn đá lửa ghè tay: mặt là giao của nhiều vết ghè lõm hình vỏ sò nên có sống cong sắc và mặt bóng như thuỷ tinh đen.
    const C = [0.845, 0.06, 0], scar = [[-0.15, -0.07, 0.11], [-0.03, -0.17, 0.085], [0.04, -0.03, 0.15], [0.15, -0.12, 0.075], [0.2, 0.02, 0.06], [0.13, 0.14, 0.085], [-0.02, 0.12, 0.145], [-0.13, 0.05, 0.155], [-0.12, 0.19, 0.07], [0.03, 0.22, 0.05], [-0.2, 0.13, 0.08], [0.06, -0.22, 0.04], [-0.2, -0.16, 0.05]];
    const edge = (a) => { const c = cos(a), z = sin(a), k = 2.7, w = 0.272 - 0.07 * max(0, -c); return (1 - 0.055 * abs(sin(a * 4.5 + 1)) - 0.045 * abs(sin(a * 7 + 0.4))) / ((abs(c) / (c > 0 ? 0.272 : 0.26)) ** k + (abs(z) / w) ** k) ** (1 / k); };
    const hit = (x, z) => { let m = 9, n = 0; scar.forEach(([sx, sz, h], i) => { const q = h + 3.4 * ((x - sx) ** 2 + (z - sz) ** 2); if (q < m) { m = q; n = i; } }); return [m, n]; };
    const top = (u, v) => { const a = u * TAU, r = edge(a) * v, x = r * cos(a), z = r * sin(a); return [C[0] + x, C[1] + min(hit(x, z)[0], 0.2 * (1 - v) ** 0.55), C[2] + z]; }, under = (u, v) => { const a = u * TAU, r = edge(a) * v; return [C[0] + r * cos(a), C[1] - 0.12 * (1 - v * v) ** 0.7 - 0.004, C[2] + r * sin(a)]; };
    b.add('gloss', slab(top, under, 42, 10, 22), '#101218');
    tint(b, 'gloss', (x, y, z) => { const dx = x - C[0], dz = z - C[2], v = hypot(dx, dz) / edge(Math.atan2(dz, dx)), n = hit(dx, dz)[1]; return [y < C[1] - 0.01 ? '#1c1f27' : n === 7 || n === 10 ? (sin(dx * 90 + dz * 60) > 0.55 ? '#6b5a3b' : '#8a7751') : ['#0b0d12', '#191d26', '#232833', '#12151c'][n % 4]]; }, true);
    const ed = []; for (let i = 0; i <= 36; i++) { const a = lerp(-0.95, 0.95, i / 36), r = edge(a) + 0.004; ed.push([C[0] + r * cos(a), C[1], C[2] + r * sin(a)]); }
    b.add('glow', flat(tube(ed, 0.0145, 48, 4)), '#ff4a08', { k: 2.4 });
    // Than bén theo các sống đá, chạy từ mép quẹt ngược lên.
    for (const [a, a2, v2] of [[-0.62, -0.42, 0.45], [-0.2, -0.32, 0.55], [0.22, 0.05, 0.4], [0.6, 0.75, 0.5]]) { const q = [0, 0.33, 0.66, 1].map((t) => { const p = top((lerp(a, a2, t) / TAU + 1) % 1, lerp(0.985, v2, t)); p[1] += 0.004; return p; }); b.add('glow', horn(q, (t) => 0.0105 * (1 - t) + 0.001, (t) => 0.008 * (1 - t) + 0.001, 9, 4), '#ff7a1a', { k: 1.9 }); }
    // Ê tô rèn: hai má cong, mỗi má hai vấu nhọn ghì lên đá.
    for (const s of [-1, 1]) {
      const M = { scale: [1, 1, s] };
      b.add('metal', plate([[0.6, 0.22], [0.62, 0.32], [0.73, 0.38], [0.88, 0.4], [0.99, 0.37], [1.05, 0.3], [0.98, 0.29], [0.86, 0.3], [0.72, 0.25]], { y: -0.09, h: 0.14, bevel: 0.022 }), '#59606d', M);
      b.add('metal', plate([[0.66, 0.31], [0.75, 0.355], [0.88, 0.375], [0.96, 0.355], [0.96, 0.325], [0.86, 0.332], [0.75, 0.31], [0.68, 0.275]], { y: 0.04, h: 0.03, bevel: 0.01 }), b.trim, M);
      for (const x of [0.75, 0.905]) { b.add('metal', horn([[x, 0.04, 0.342], [x + 0.005, 0.16, 0.325], [x + 0.005, 0.225, 0.24], [x + 0.01, 0.2, 0.12]], (t) => 0.042 * (1 - t) ** 0.65 + 0.003, (t) => 0.034 * (1 - t) ** 0.65 + 0.003, 12, 7), '#9aa3b2', M); b.add('metal', hex(0.02, 0.05), '#d8b070', { rot: [HALF, 0, 0], at: [x, 0.09, s * 0.365] }); }
    }
    b.add('metal', cyl(0.036, 0.036, 0.14, 12), '#aab3c0', { rot: [0, 0, HALF], at: [0.64, 0.1, 0] }); for (let i = 0; i < 4; i++) b.add('metal', torus(0.037, 0.008, 4, 12), '#565e6b', { rot: [0, 0, HALF], at: [0.6 + i * 0.026, 0.1, 0] });
    b.add('metal', cyl(0.013, 0.013, 0.24, 8), b.trim, { rot: [HALF, 0, 0], at: [0.56, 0.1, 0] }); for (const z of [-0.12, 0.12]) b.add('metal', ball(0.026, 10, 7), b.trim, { at: [0.56, 0.1, z] });
    b.add('metal', sector(0.6, 0.78, ANG(-17), ANG(17), { y: -0.04, h: 0.05 }), '#5c6370');
    if (tier >= 2) for (const s of [-1, 1]) b.add('metal', horn([[0.985, 0.0, s * 0.35], [1.06, 0.01, s * 0.37], [1.1, 0.0, s * 0.3]], (t) => 0.04 * (1 - t) ** 0.7 + 0.003, (t) => 0.045 * (1 - t) ** 0.7 + 0.003, 8, 7), b.trim);
    if (tier >= 3) for (const x of [0.75, 0.905]) for (const s of [-1, 1]) b.add('metal', torus(0.04, 0.01, 4, 11), b.trim, { rot: [s * 0.9, 0, 0], at: [x + 0.005, 0.19, s * 0.29] });
    const sp = b.sub(), R = seeded(2); for (let i = 0; i < 9; i++) sp.add('glow', gem(0.014 + R() * 0.016), i % 2 ? '#ffd27a' : '#ff6a14', { at: P(1.08 + R() * 0.06, -13 + i * 3.3, 0.06 + R() * 0.15), scale: [0.6, 1.5, 0.6], k: 3 });
    b.anim((t, st) => { const m = get(st, 'mem') ? 1 : 0; shine(b, 0.62 + m * 0.9 + (st.flash || 0) * 1.5 + 0.1 * sin(t * 5)); sp.group.visible = !!m || (st.flash || 0) > 0.05; sp.group.position.y = 0.015 * sin(t * 11); });
  },

  // ═════════════ SÉT
  'kim-thu-loi'(b, tier) {
    const H = tray(b, 1, { outer: (t) => 0.7 + 0.12 * (1 - abs(t * 2 - 1)) ** 0.5, color: '#28344a' });
    // Sứ cách điện ba tán nằm theo hướng tâm, men trắng viền lam.
    const pr = [[0.001, 0.56], [0.075, 0.56]]; [[0.6, 0.165], [0.7, 0.145], [0.8, 0.125]].forEach(([x, R]) => pr.push([0.07, x], [R * 0.75, x + 0.012], [R, x + 0.03], [R + 0.004, x + 0.042], [R - 0.012, x + 0.052], [R * 0.6, x + 0.055], [0.062, x + 0.075])); pr.push([0.055, 0.885], [0.001, 0.885]);
    const up = { rot: [0, 0, -HALF], at: [0, 0.07, 0] };
    b.add('gloss', toCreasedNormals(lathe(pr, 26), 0.7), '#e6e0d0', up);
    [[0.637, 0.166], [0.737, 0.146], [0.837, 0.126]].forEach(([x, R]) => b.add('gloss', torus(R, 0.01, 4, 26), '#0c3aa8', { rot: [0, 0, -HALF], at: [x, 0.07, 0] }));
    // Kim đồng ba bậc, đầu nhọn phóng ra ngoài.
    b.add('metal', lathe([[0.001, 0.86], [0.062, 0.86], [0.068, 0.875], [0.068, 0.9], [0.05, 0.915], [0.036, 0.92], [0.032, 0.965], [0.045, 0.97], [0.045, 0.985], [0.024, 0.995], [0.001, 1.14]], 18), '#d8803c', up);
    b.add('glow', cyl(0.009, 0.001, 0.07, 6), '#bfe9ff', { rot: [0, 0, -HALF], at: [1.115, 0.07, 0], k: 3 });
    for (const s of [-1, 1]) { b.add('metal', horn([[0.95, 0.07, s * 0.03], [1.0, 0.08, s * 0.12], [1.09, 0.1, s * 0.17]], (t) => 0.016 * (1 - t) + 0.002, (t) => 0.016 * (1 - t) + 0.002, 8, 6), '#e6a05c'); b.add('metal', ball(0.022, 10, 8), '#d8803c', { at: [0.97, 0.075, s * 0.07] }); }
    // Giá chữ A và dây tiếp địa quấn hai bên.
    for (const s of [-1, 1]) {
      b.add('metal', tube([[0.6, -0.04, s * 0.27], [0.66, 0.02, s * 0.24], [0.69, 0.06, s * 0.13]], 0.02, 8, 7), '#7d8ba0'); bolt(b, 0.66, s * 25, -0.01, 0.026);
      for (let i = 0; i < 3; i++) b.add('metal', torus(0.075 - i * 0.004, 0.016, 5, 14), i === 1 ? '#f0a060' : '#c06a2c', { at: P(0.755, s * 20, -0.005 + i * 0.026) });
      b.add('glow', cyl(0.04, 0.04, 0.05, 12), EL.set[0], { at: P(0.755, s * 20, 0.02), k: 1.8 });
    }
    b.add('metal', torus(0.082, 0.02, 7, 24), b.trim, { rot: [0, 0, HALF], at: [0.58, 0.07, 0] });
    if (tier >= 2) for (const s of [-1, 1]) b.add('metal', horn([P(0.76, s * 20, 0.07), P(0.9, s * 20, 0.09), P(1.05, s * 17, 0.07)], (t) => 0.02 * (1 - t) + 0.002, (t) => 0.02 * (1 - t) + 0.002, 8, 7), b.trim);
    if (tier >= 3) [0.68, 0.78].forEach((x) => b.add('metal', torus(0.078, 0.012, 6, 22), b.trim, { rot: [0, 0, HALF], at: [x, 0.07, 0] }));
    const arc = b.sub(); for (const s of [-1, 1]) arc.add('glow', flat(tube([[1.13, 0.07, 0], [1.09, 0.13, s * 0.03], [1.11, 0.08, s * 0.08], [1.06, 0.14, s * 0.1], [1.09, 0.1, s * 0.17]], 0.007, 14, 4)), '#9fe0ff', { k: 3 });
    b.anim((t, st) => { shine(b, 0.75 + 0.25 * sin(t * 6) + (st.flash || 0) * 1.5); arc.group.visible = (st.flash || 0) > 0.03 || (t * 1.7) % 1 < 0.35; arc.group.scale.y = floor(t * 20) % 2 ? 1 : 0.75; });
  },

  'cuon-tesla'(b, tier) {
    const H = tray(b, 2, { outer: (t) => 0.9 - 0.05 * (abs(t - 0.5) > 0.34 ? 1 : 0), color: '#39455a', n: 26 });
    b.add('gloss', sweep([[0.6, -0.03], [0.6, 0.0], [0.92, 0.0], [0.95, -0.03], [0.95, -0.08], [0.9, -0.1]], -H, H, 18), '#11151d');
    // Hai cánh cuộn dây đồng quấn dày trên lõi đen cong theo cung.
    const core = []; for (let i = 0; i <= 8; i++) core.push(P(0.765, lerp(-H + 2, H - 2, i / 8), 0.065)); b.add('gloss', tube(core, 0.088, 14, 8), '#0c0f15');
    for (const s of [-1, 1]) {
      for (let i = 0; i < 12; i++) { const a = s * (19 + i * 2.75); b.add('metal', torus(0.1, 0.0185, 4, 13), i % 4 === 3 ? '#ffb070' : '#cf6f34', { rot: [HALF, 0, 0], at: [0.765, 0.065, 0], spin: ANG(a) }); }
      for (const a of [16.6, 52.4]) b.add('metal', cyl(0.128, 0.128, 0.026, 22), a > 20 ? b.trim : '#8794a8', { rot: [HALF, 0, 0], at: [0.765, 0.065, 0], spin: ANG(s * a) });
      b.add('metal', ball(0.04, 12, 9), '#dfe7f2', { at: P(0.95, s * 34, 0.05) }); b.add('metal', cyl(0.018, 0.018, 0.08, 8), '#8794a8', { at: P(0.95, s * 34, 0.0) });
      b.add('gloss', cyl(0.05, 0.05, 0.05, 14), '#e9e4d6', { at: P(0.95, s * 34, -0.015) });
      bolt(b, 0.93, s * 50, 0.005); bolt(b, 0.62, s * 30, 0.005);
    }
    // Tháp giữa: đế sứ, cuộn sơ cấp phẳng, vòng xuyến bạc.
    const c = [0.79, 0, 0];
    for (let i = 0; i < 3; i++) b.add('metal', torus(0.175 + i * 0.036, 0.014, 4, 28), i % 2 ? '#ffb070' : '#cf6f34', { at: [c[0], 0.012, 0] });
    b.add('gloss', lathe([[0.001, 0], [0.13, 0], [0.135, 0.02], [0.095, 0.035], [0.12, 0.055], [0.085, 0.07], [0.105, 0.09], [0.07, 0.105], [0.001, 0.105]], 24), '#1b2740', { at: [c[0], 0.0, 0] });
    b.add('glow', cyl(0.1, 0.1, 0.03, 24), EL.set[0], { at: [c[0], 0.115, 0], k: 1.8 });
    b.add('metal', torus(0.165, 0.057, 10, 32), '#e3eaf4', { at: [c[0], 0.175, 0] }); b.add('metal', lathe([[0.001, 0.03], [0.05, 0.026], [0.1, 0.0], [0.13, -0.02], [0.001, -0.02]], 28), '#9fadc2', { at: [c[0], 0.19, 0] });
    b.add('glow', ball(0.034, 12, 8), '#dff6ff', { at: [c[0], 0.21, 0], k: 2.5 });
    if (tier >= 2) for (const s of [-1, 1]) { b.add('metal', torus(0.075, 0.022, 8, 20), b.trim, { at: P(0.765, s * 47, 0.19) }); b.add('glow', ball(0.03, 10, 8), EL.set[0], { at: P(0.765, s * 47, 0.2), k: 2.4 }); }
    if (tier >= 3) for (let i = 0; i < 8; i++) b.add('metal', ball(0.017, 6, 5), b.trim, { at: [c[0] + 0.225 * cos(i * PI / 4), 0.175, 0.225 * sin(i * PI / 4)] });
    const arc = b.sub(), R = seeded(9);
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + R(), q = []; for (let i = 0; i <= 5; i++) { const r = lerp(0.2, 0.4, i / 5); q.push([r * cos(a + (R() - 0.5) * 0.35), 0.0 + (i ? (R() - 0.5) * 0.07 : 0) - i * 0.016, r * sin(a + (R() - 0.5) * 0.35)]); } arc.add('glow', flat(tube(q, 0.0085, 12, 4)), k % 2 ? '#9fe0ff' : '#4db8ff', { k: 3 }); }
    arc.group.position.set(c[0], 0.18, 0);
    b.anim((t, st) => { shine(b, 0.75 + 0.2 * sin(t * 9) + (st.flash || 0)); const f = floor(t * 13); arc.group.rotation.y = f * 2.4; arc.group.visible = f % 3 !== 2 || (st.flash || 0) > 0; arc.group.scale.setScalar(0.72 + (st.flash || 0) * 0.2); });
  },

  'dao-xung'(b, tier) {
    const H = tray(b, 1, { outer: (t) => lerp(0.9, 0.74, t), color: '#2f3b50' });
    b.add('metal', sector(0.59, (t) => lerp(0.84, 0.69, t), ANG(-H + 2), ANG(H - 2), { y: -0.03, h: 0.03 }), '#46566f');
    // Bo mạch dưới lưỡi, nhìn xuyên qua kính.
    for (let i = 0; i < 6; i++) { const a = 25 - i * 6, r1 = lerp(0.68, 0.8, i / 5); b.add('glow', tube([P(0.6, a, 0.002), P(r1 - 0.04, a, 0.002), P(r1, a - 3, 0.002)], 0.0055, 4, 3), '#1f9dff', { k: 1.4 }); b.add('metal', cyl(0.013, 0.013, 0.012, 8), '#e6a05c', { at: P(r1, a - 3, 0.004) }); }
    // Lưỡi kính bản rộng; mép sắc là đường điện.
    const mk = (k, dy, s, main) => {
      const back = (u) => [lerp(0.635, 1.11, u ** 1.25) * s, lerp(-6, 31, u) + k, 0.115 + dy - 0.035 * u], edge = (u) => [(lerp(1.0, 1.13, sin(u * HALF))) * s, lerp(-11, 31.5, u) + k, 0.115 + dy - 0.035 * u], md = (u, v, up = 0) => { const p = back(u), q = edge(u); return P(lerp(p[0], q[0], v), lerp(p[1], q[1], v), lerp(p[2], q[2], v) + up); };
      b.add('glass', blade(back, edge, 0.024, { nu: 18, ridge: 0.45, bot: 1 }), '#2f9dff', { k: 1.5 }); if (main) b.add('glass', blade((u) => { const p = back(u); return [p[0] + 0.03, p[1], p[2] + 0.001]; }, (u) => { const p = back(u), q = edge(u); return [lerp(p[0], q[0], 0.6), lerp(p[1], q[1], 0.6), p[2] + 0.001]; }, 0.012, { nu: 12, bot: 1 }), '#9fdcff', { k: 1.4 });
      const E = [], B = [], M = []; for (let i = 0; i <= 14; i++) { const u = i / 14; E.push(md(u, 1)); B.push(md(u, 0)); if (i < 13) M.push(md(u * 0.95, 0.45, 0.024)); }
      b.add('glow', tube(E, main ? 0.015 : 0.01, 26, 5), '#22a8ff', { k: 2.6 }); b.add('metal', horn(B, (t) => 0.021 * (1 - t) + 0.007, (t) => 0.026 * (1 - t) + 0.007, 20, 6), main ? '#dfe7f2' : b.trim);
      if (main) { b.add('glow', tube(M, 0.005, 20, 4), '#bfeaff', { k: 1.6 }); for (const u of [0.1, 0.24, 0.38, 0.52, 0.66]) b.add('glow', tube([md(u, 0.45, 0.024), md(u + 0.03, 0.66, 0.016), md(u + 0.03, 0.97, 0.004)], 0.0042, 4, 3), '#5fc8ff', { k: 1.6 }); }
    };
    mk(0, 0, 1, true); if (tier >= 2) mk(-4, -0.1, 0.985, false);
    // Chắn tay hai tầng cong như cánh dơi.
    const g = { spin: ANG(-10) };
    b.add('metal', plate([[0.57, -0.06], [0.6, 0.05], [0.68, 0.015], [0.82, 0.04], [0.97, 0.02], [1.08, 0.085], [1.06, -0.02], [0.95, -0.055], [0.7, -0.055]], { y: 0.05, h: 0.12, bevel: 0.018 }), '#3b4a63', g);
    b.add('metal', plate([[0.62, 0.0], [0.7, -0.012], [0.82, 0.014], [0.95, -0.01], [1.045, 0.035], [1.03, -0.012], [0.94, -0.04], [0.7, -0.04]], { y: 0.165, h: 0.02, bevel: 0.007 }), b.trim, g);
    b.add('glow', gem(0.036), EL.set[0], { scale: [1.5, 0.8, 0.8], at: [0.82, 0.185, -0.013], ...g, k: 2.4 });
    // Hai tụ điện xanh làm chuôi, chân đồng cắm xuống mạch.
    for (const [x, r] of [[0.71, 0.066], [0.875, 0.082]]) {
      const cap = { rot: [HALF, 0, 0], at: [x, 0.085, -0.14], ...g }, k = r / 0.09;
      b.add('gloss', lathe([[0.001, -0.1], [0.08 * k, -0.1], [0.09 * k, -0.09], [0.09 * k, 0.055], [0.082 * k, 0.062], [0.082 * k, 0.075], [0.09 * k, 0.082], [0.088 * k, 0.1], [0.001, 0.1]], 20), '#0d35b0', cap);
      b.add('metal', cyl(0.074 * k, 0.074 * k, 0.008, 18), '#dfe7f2', { rot: [HALF, 0, 0], at: [x, 0.085, -0.242], ...g }); b.add('gloss', box(r * 0.55, 0.01, 0.13, 0.003), '#dff0ff', { at: [x + r * 0.35, 0.085 + r * 0.9, -0.16], rot: [0, 0, 0], ...g });
    }
    bolt(b, 0.63, 24, 0.01); bolt(b, 0.63, -26, 0.01);
    if (tier >= 3) { b.add('metal', horn([P(1.02, -18, 0.11), P(1.09, -20, 0.13), P(1.13, -26, 0.12)], (t) => 0.026 * (1 - t) + 0.003, (t) => 0.03 * (1 - t) + 0.003, 8, 6), b.trim); jewel(b, 0.64, 13, 0.02, 0.028, '#dff6ff'); }
    b.anim((t, st) => shine(b, 0.8 + (floor(t * 9) % 4 === 0 ? 0.35 : 0) + (st.flash || 0) * 1.8));
  },

  'nam-cham'(b, tier) {
    const H = tray(b, 2, { outer: (t) => 0.78 + 0.03 * (floor(t * 15) % 2), color: '#566277', n: 45 });
    // Chữ U lớn nằm ngang, hai cực thò ra ngoài. Mặt cắt bo góc.
    const U = (z0, z1, x0, x1, xe) => { const q = [], n = 16, cx = 0.79; return { half: (s) => { const o = [], i2 = []; for (let i = 0; i <= n; i++) { const a = HALF * (i / n); o.push([cx - (cx - x0) * cos(a), s * z1 * sin(a)]); i2.push([cx - (cx - x1) * cos(a), s * z0 * sin(a)]); } return [...o, [xe, s * z1], [xe, s * z0], ...i2.reverse()]; } }; };
    const u = U(0.215, 0.475, 0.545, 0.72, 0.93);
    b.add('gloss', plate(u.half(1), { y: -0.01, h: 0.19, bevel: 0.034, seg: 3 }), '#d81f1f'); b.add('gloss', plate(u.half(-1), { y: -0.01, h: 0.19, bevel: 0.034, seg: 3 }), '#1b56d8');
    b.add('metal', box(0.2, 0.2, 0.05, 0.016), b.trim, { at: [0.632, 0.085, 0] }); b.add('glow', box(0.1, 0.03, 0.06, 0.006), EL.set[0], { at: [0.632, 0.18, 0], k: 2 });
    for (const s of [-1, 1]) {
      const pole = [[0.915, s * 0.205], [0.915, s * 0.485], [0.965, s * 0.485], [1.02, s * 0.45], [1.075, s * 0.2]]; // cực vát ôm theo vành
      b.add('metal', plate(pole, { y: -0.02, h: 0.21, bevel: 0.022, seg: 2 }), '#e4eaf2');
      b.add('metal', box(0.03, 0.222, 0.29, 0.01), '#7f8ca0', { at: [0.905, 0.085, s * 0.345] });
      // Vạch sơn trắng đậm + dấu cộng trừ nổi: nhận ra ngay hai cực.
      b.add('gloss', box(0.13, 0.014, 0.032, 0.005), '#fff6ea', { at: [0.81, 0.183, s * 0.345] }); if (s > 0) b.add('gloss', box(0.032, 0.014, 0.13, 0.005), '#fff6ea', { at: [0.81, 0.183, 0.345] });
      // Đai giữ vào khung.
      b.add('metal', tube([[0.6, -0.03, s * 0.34], [0.585, 0.1, s * 0.36], [0.66, 0.19, s * 0.29], [0.74, 0.19, s * 0.2], [0.76, 0.1, s * 0.14], [0.76, -0.02, s * 0.13]], 0.017, 22, 6), '#59667b');
      bolt(b, 0.72, s * 48, 0.0, 0.03); b.add('metal', sector(0.6, 0.8, ANG(s > 0 ? 40 : -H + 1), ANG(s > 0 ? H - 1 : -40), { y: -0.03, h: 0.04 }), '#59667b');
    }
    // Mạt sắt dựng theo đường sức giữa hai cực.
    const R = seeded(12), nail = flat(cyl(0.007, 0.002, 0.06, 4));
    for (let i = 0; i < 84; i++) {
      const s = R() < 0.5 ? -1 : 1, near = i < 60, z = near ? s * lerp(0.19, 0.44, R()) : lerp(-0.18, 0.18, R()), x = near ? (abs(z) < 0.22 ? lerp(0.95, 1.05, R()) : 1.085 - abs(z) * 0.16 + R() * 0.02) : 0.98 + R() * 0.08 - z * z * 1.2, y = near ? lerp(0.0, 0.19, R()) : -0.02 + R() * 0.03;
      b.add('metal', nail, i % 3 ? '#2a2f38' : '#626c7c', { rot: [near ? 0.6 * (R() - 0.5) : HALF, 0, near ? -HALF + (R() - 0.5) * 1.1 : (R() - 0.5) * 0.8], at: [x, y, z], scale: 0.9 + R() * 0.9 });
    }
    const f = b.sub(); for (const [k, h] of [[0.95, 0.03], [1.03, 0.09], [1.1, 0.14]]) f.add('glow', tube([[1.0, h, -0.22], [k, h + 0.015, -0.12], [k + 0.02, h + 0.02, 0], [k, h + 0.015, 0.12], [1.0, h, 0.22]], 0.007, 18, 4), '#7fd2ff', { k: 2.2 });
    if (tier >= 2) for (const s of [-1, 1]) { b.add('metal', box(0.028, 0.226, 0.3, 0.01), b.trim, { at: [0.957, 0.085, s * 0.345] }); b.add('metal', box(0.02, 0.21, 0.285, 0.008), b.trim, { at: [0.735, 0.085, s * 0.36], scale: [1, 0.96, 0.9] }); }
    if (tier >= 3) for (const s of [-1, 1]) jewel(b, 0.62, s * 22, 0.185, 0.026, s > 0 ? '#ff6a6a' : '#7fd2ff');
    b.anim((t, st) => { const m = get(st, 'mem') ? 1 : 0; shine(b, 0.7 + m + (st.flash || 0)); shine(f, 0.35 + m * 0.9 + (st.flash || 0) + 0.15 * sin(t * 8)); f.group.scale.x = 1 - 0.03 * (((t * 1.4) % 1)); });
  },

  'ray-dien'(b, tier) {
    const H = tray(b, 3, { outer: 0.94, color: '#3d4a60' });
    b.add('matte', sweep([[0.59, -0.03], [0.6, 0.0], [0.97, 0.0], [0.99, -0.03], [0.97, -0.09]], -H, H, 28), '#3a3f48'); // nền đá dăm
    const N = 13;
    for (let i = 0; i < N; i++) { const a = lerp(-H + 5, H - 9, i / (N - 1)); b.add('gloss', box(0.5, 0.045, 0.066, 0.01), i % 2 ? '#59402e' : '#6b4c35', { at: [0.79, 0.018, 0], spin: ANG(a) }); for (const r of [0.6, 0.735, 0.86, 1.0]) if (i % 2) b.add('metal', hex(0.013, 0.016), '#c9d2de', { at: [r, 0.045, 0], spin: ANG(a) }); }
    // Hai thanh ray mặt cắt chữ I, đầu đón đòn vuốt nhọn vểnh lên.
    const I = (r, k = 1, y = 0.035) => [[r - 0.055 * k, y], [r - 0.055 * k, y + 0.014], [r - 0.012 * k, y + 0.022], [r - 0.012 * k, y + 0.045], [r - 0.032 * k, y + 0.055], [r - 0.032 * k, y + 0.078], [r - 0.024 * k, y + 0.085], [r + 0.024 * k, y + 0.085], [r + 0.032 * k, y + 0.078], [r + 0.032 * k, y + 0.055], [r + 0.012 * k, y + 0.045], [r + 0.012 * k, y + 0.022], [r + 0.055 * k, y + 0.014], [r + 0.055 * k, y]];
    for (const [r, out] of [[0.67, 0], [0.93, 1]]) {
      b.add('metal', sweep(I(r), -H + 1, H - 8, 26, { crease: 28 }), '#b9c4d4');
      b.add('metal', horn([P(r, H - 12, 0.08), P(r + 0.02 + out * 0.03, H - 4, 0.095), P(r + 0.05 + out * 0.07, H + 1 - out, 0.17)], (t) => 0.05 * (1 - t) ** 0.6 + 0.003, (t) => 0.05 * (1 - t) ** 0.7 + 0.003, 10, 8), b.trim);
    }
    // Tụ xanh nằm giữa các tà vẹt.
    for (let i = 0; i < N - 1; i++) { const a = lerp(-H + 5, H - 9, (i + 0.5) / (N - 1)), L = { rot: [0, 0, HALF], at: [0.8, 0.075, 0], spin: ANG(a) }; b.add('glow', cyl(0.036, 0.036, 0.115, 10), '#1f9dff', { ...L, k: 1.4 + 0.9 * i / N }); for (const dx of [-0.062, 0.062]) b.add('metal', cyl(0.043, 0.043, 0.022, 12), '#8794a8', { ...L, at: [0.8 + dx, 0.075, 0] }); b.add('metal', torus(0.037, 0.006, 4, 10), '#dfe7f2', { ...L }); }
    // Trạm nạp ở đuôi: khối cuộn cảm chặn đầu ray.
    const g = { spin: ANG(-H + 9) };
    b.add('metal', box(0.44, 0.17, 0.14, 0.02), '#2f3949', { at: [0.8, 0.1, 0], ...g }); b.add('metal', box(0.46, 0.03, 0.04, 0.008), b.trim, { at: [0.8, 0.19, 0], ...g });
    for (const x of [0.67, 0.8, 0.93]) { b.add('metal', torus(0.045, 0.014, 6, 18), '#dfe7f2', { rot: [HALF, 0, 0], at: [x, 0.11, 0.075], ...g }); b.add('glow', cyl(0.036, 0.036, 0.016, 14), '#4db8ff', { rot: [HALF, 0, 0], at: [x, 0.11, 0.076], ...g, k: 2 }); }
    if (tier >= 2) for (const a of [-35, 0, 35]) { b.add('metal', tube([P(1.0, a, 0.02), P(1.06, a, 0.08), P(1.0, a, 0.17), P(0.94, a, 0.175)], 0.017, 12, 6), b.trim); b.add('glow', ball(0.02, 8, 6), '#9fe0ff', { at: P(1.055, a, 0.1), k: 2.4 }); }
    if (tier >= 3) b.add('metal', sweep([[1.03, -0.08], [1.03, -0.03], [1.06, -0.03], [1.06, -0.08]], -H, H, 28), b.trim);
    // Viên đạn ray chạy dọc đường.
    const s = b.sub(); s.add('glow', gem(0.075), '#dff6ff', { scale: [0.75, 0.45, 1.7], at: [0.8, 0.15, 0], k: 2.6 }); s.add('glow', flat(tube([[0.67, 0.135, -0.02], [0.72, 0.15, 0.03], [0.76, 0.17, -0.02], [0.84, 0.14, 0.03], [0.88, 0.17, -0.02], [0.93, 0.135, 0.02]], 0.007, 14, 4)), '#7fd2ff', { k: 3 });
    b.anim((t, st) => { const m = get(st, 'mem') ? 1 : 0, u = (t * (m ? 1.6 : 0.45)) % 1; s.group.rotation.y = -ANG(lerp(-H + 20, H - 8, u)); shine(b, 0.62 + m * 0.9 + (st.flash || 0) + 0.1 * sin(t * 7)); shine(s, 0.7 + m); });
  },

  'cau-chi'(b, tier) {
    const H = tray(b, 1, { outer: (t) => (abs(t - 0.5) > 0.27 ? 0.97 : 0.76), color: '#465268', n: 30 });
    b.add('gloss', sector(0.585, 0.7, ANG(-H + 2), ANG(H - 2), { y: -0.03, h: 0.035 }), '#e9e4d6');
    const X = 0.86, Y = 0.075, L = (o) => ({ rot: [HALF, 0, 0], at: [X, Y, 0], ...o });
    // Ống kính, hai đầu bịt đồng tiện gân.
    b.add('glass', lathe([[0.118, -0.3], [0.125, -0.27], [0.125, 0.27], [0.118, 0.3]], 30), '#bfe6ff', L());
    for (const s of [-1, 1]) {
      const pr = [[0.001, 0.215], [0.128, 0.215], [0.14, 0.228], [0.14, 0.255], [0.128, 0.262], [0.128, 0.278], [0.14, 0.285], [0.14, 0.302], [0.128, 0.31], [0.128, 0.326], [0.14, 0.333], [0.14, 0.385], [0.125, 0.4], [0.06, 0.402], [0.052, 0.418], [0.001, 0.418]].map(([r, y]) => [r, y * s]);
      b.add('metal', toCreasedNormals(lathe(pr, 22), 0.6), '#e0a048', L());
      // Kẹp lò xo chữ U và trụ sứ.
      b.add('metal', tube([[X - 0.15, -0.02, s * 0.355], [X - 0.158, 0.09, s * 0.355], [X - 0.11, 0.19, s * 0.355], [X - 0.03, 0.225, s * 0.355]], 0.02, 14, 6), b.trim); b.add('metal', tube([[X + 0.12, -0.04, s * 0.355], [X + 0.158, 0.09, s * 0.355], [X + 0.11, 0.19, s * 0.355], [X + 0.06, 0.215, s * 0.355]], 0.02, 14, 6), b.trim);
      bolt(b, 0.645, s * 21, 0.012, 0.026, '#e0a048'); b.add('metal', box(0.12, 0.02, 0.05, 0.006), '#e0a048', { at: P(0.7, s * 24, 0.005), rot: [0, -s * 24 * DEG, 0] });
    }
    // Sợi chì lò xo sáng, hai hạt sứ.
    const f = b.sub(), soot = b.sub(), q = [[X, Y, -0.225], [X, Y, -0.13]]; for (let i = 0; i <= 30; i++) { const a = i / 30 * TAU * 5; q.push([X + 0.045 * cos(a), Y + 0.045 * sin(a), lerp(-0.115, 0.115, i / 30)]); } q.push([X, Y, 0.13], [X, Y, 0.225]);
    f.add('glow', tube(q, 0.0115, 78, 4), '#1590ff', { k: 1.9 }); f.add('glow', ball(0.022, 10, 8), '#ffffff', { at: [X, Y, 0], k: 3 });
    for (const s of [-1, 1]) b.add('gloss', ball(0.03, 12, 8), '#f4f1e8', { at: [X, Y, s * 0.14], scale: 1 });
    // Lúc cháy: muội đen ám trong ống, sợi đứt.
    for (const [a0, a1, z0, z1] of [[-1.9, 0.9, -0.17, 0.16], [1.0, 2.6, -0.215, 0.02], [0.75, 2.2, 0.06, 0.2]]) { const g = (r) => (u, v) => { const a = lerp(a0, a1, u), e = 0.028 * sin(u * 17) + 0.02 * sin(u * 31), z = lerp(z0 + e, z1 - e, v); return [X + r * cos(a), Y + r * sin(a), z]; }; soot.add('matte', slab(g(0.1285), g(0.122), 16, 1, 60), '#050404'); }
    for (const [a, z] of [[0.95, -0.05], [0.7, 0.12], [2.0, 0.03]]) soot.add('matte', horn([[X + 0.128 * cos(a), Y + 0.128 * sin(a), z], [X + 0.14 * cos(a), Y + 0.14 * sin(a), z + 0.02], [X + 0.15 * cos(a), Y + 0.15 * sin(a), z + 0.05]], (t) => 0.016 * (1 - t) + 0.001, (t) => 0.01 * (1 - t) + 0.001, 4, 5), '#2a2422');
    b.add('gloss', box(0.018, 0.012, 0.2, 0.003), '#d81f1f', { at: [0.735, 0.0, 0] });
    if (tier >= 2) for (const z of [-0.085, 0.085]) b.add('metal', torus(0.13, 0.009, 6, 28), b.trim, { rot: [HALF, 0, 0], at: [X, Y, z] });
    if (tier >= 3) for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + PI / 4; b.add('metal', cyl(0.009, 0.009, 0.44, 6), b.trim, { rot: [HALF, 0, 0], at: [X + 0.134 * cos(a), Y + 0.134 * sin(a), 0] }); }
    b.anim((t, st) => { const d = !!get(st, 'dead'); f.group.visible = !d || (st.flash || 0) > 0.05; soot.group.visible = d; shine(f, 0.75 + 0.2 * sin(t * 12) * sin(t * 3.7) + (st.flash || 0) * 2); });
  },

  // ═════════════ GIÓ
  'chong-chong'(b, tier) {
    const H = tray(b, 1, { outer: (t) => 0.7 + 0.075 * abs(sin(t * PI * 3)) ** 0.7, color: '#0a6a58', mat: 'gloss', n: 24 });
    b.add('gloss', sector(0.585, (t) => 0.665 + 0.07 * abs(sin(t * PI * 3)) ** 0.7, ANG(-H + 2.5), ANG(H - 2.5), { y: -0.03, h: 0.025, n: 24, seg: 1 }), '#cfe6d8');
    // Cán tre và chạc đỡ.
    for (const s of [-1, 1]) b.add('gloss', tube([P(0.6, s * 21, 0.0), [0.7, 0.03, s * 0.12], [0.8, 0.07, 0]], 0.022, 10, 7), '#c9a04e'); b.add('gloss', tube([[0.56, 0.0, 0], [0.68, 0.04, 0], [0.8, 0.055, 0]], 0.026, 10, 8), '#dcb765'); for (const x of [0.62, 0.72]) b.add('gloss', torus(0.027, 0.007, 5, 12), '#8f6a28', { rot: [0, 0, HALF], at: [x, 0.02 + (x - 0.62) * 0.4, 0] });
    b.add('glow', torus(0.055, 0.01, 5, 18), EL.gio[0], { at: [0.8, 0.08, 0], k: 1.8 });
    const s = b.sub(), n = tier >= 3 ? 6 : 4, R = 0.318, pal = [['#c40f16', '#f2dfc4'], ['#e27d00', '#f2dfc4'], ['#04805e', '#f2dfc4'], ['#1048b8', '#f2dfc4'], ['#c40f16', '#f2dfc4'], ['#04805e', '#f2dfc4']];
    for (let i = 0; i < n; i++) { // Cánh giấy cuộn hình phễu: mép phẳng rồi cuộn ngược về trục.
      const k = n === 4 ? 1 : 0.76, sf = (dy) => (u, v) => { const fl = 0.42, rad = R * (0.05 + 0.95 * u), rho = 0.082 * u * k + 0.004, w0 = 0.2 * u * k, ph = max(0, (v - fl) / (1 - fl)) * PI * 0.98, x = rad * (1 - 0.16 * v * u), z = v < fl ? v / fl * w0 : w0 + (rho + dy) * sin(ph), y = v < fl ? dy * -1 : rho - (rho + dy) * cos(ph); return [x, y * 0.86, z]; };
      s.add('gloss', slab(sf(0.0), sf(0.008), 9, 12, 50), '#fff', { spin: i / n * TAU });
      tintCells(s, 'gloss', 12, (u) => pal[i][u > 8 ? 0 : floor(u / 2) % 2]);
    }
    s.add('metal', lathe([[0.001, 0.052], [0.018, 0.05], [0.036, 0.036], [0.042, 0.02], [0.03, 0.012], [0.03, -0.01], [0.001, -0.01]], 16), '#e8b23c', { at: [0, 0.02, 0] }); s.add('metal', torus(0.043, 0.009, 5, 16), b.trim, { at: [0, 0.03, 0] });
    s.group.position.set(0.8, 0.09, 0);
    // Bậc Vàng: hai chong chóng con bằng đồng ở hai góc.
    if (tier >= 2) for (const q of [-1, 1]) { const c = P(0.68, q * 21, 0.012); for (let i = 0; i < 4; i++) { const a = i * HALF + 0.4, w = (r, d) => [c[0] + r * cos(a + d), c[2] + r * sin(a + d)]; b.add('metal', plate([w(0.012, 0), w(0.075, 0), w(0.07, 0.75), w(0.03, 0.9)], { y: c[1], h: 0.022, bevel: 0.006, seg: 1 }), b.trim); } b.add('glow', ball(0.017, 8, 6), EL.gio[0], { at: [c[0], 0.036, c[2]], k: 2.2 }); }
    b.anim((t, st) => { s.group.rotation.y = -t * (4 + min(10, get(st, 'mem') / 10)); shine(b, 0.8 + 0.2 * sin(t * 4) + (st.flash || 0)); });
  },

  'quat-ba-tieu'(b, tier) {
    const H = tray(b, 2, { outer: (t) => 0.7 + 0.05 * sin(t * PI), color: '#7a531f' });
    // Quạt lá xoè từ một khớp ở mép trong: chín thuỳ gấp nếp, mép rách chữ V, gân và viền vàng.
    const X0 = 0.46, n = 9, F = 81, rim = (f) => 1.0 + 0.135 * cos(f * DEG * 1.05) ** 3 * (abs(f) < 24 ? 1 : 0.55 + 0.45 * cos((abs(f) - 24) * 3 * DEG));
    const reach = (f) => { const c = cos(f * DEG), R = min(1.135, rim(f)); return -X0 * c + Math.sqrt(max(0, R * R - X0 * X0 * (1 - c * c))); };
    const at = (f, u, lift) => { const L = reach(f), d = lerp(0.09, L, u); return [X0 + d * cos(f * DEG), 0.075 + 0.12 * sin(u * PI * 0.72) - 0.16 * u ** 3.2 + lift, d * sin(f * DEG)]; };
    for (let i = 0; i < n; i++) {
      const f0 = lerp(-F, F, i / n), f1 = lerp(-F, F, (i + 1) / n), fm = (f0 + f1) / 2, tip = i === 4 ? 1 : 0.965;
      const sf = (dy) => (u, v) => { const e = abs(v * 2 - 1), f = lerp(f0, f1, 0.5 + (v - 0.5) * (1 - 0.13 * max(0, u - 0.55) / 0.45)), uu = lerp(0, tip - 0.13 * e ** 1.7, u), p = at(f, uu, 0.05 * u * (1 - e) - 0.012 + dy); return p; };
      b.add('gloss', slab(sf(0.012), sf(0), 9, 6, 26), '#fff');
      const dk = i % 2; tint(b, 'gloss', (x, y, z) => { const d = hypot(x - X0, z) / reach(Math.atan2(z, x - X0) / DEG); return [mix(dk ? ['#02251b', '#044a33', '#067a4e', '#2fb070'] : ['#033526', '#06603f', '#0a9560', '#5fd08a'], (d - 0.15) / 0.82)]; });
      b.add('metal', horn([0.02, 0.35, 0.7, tip - 0.01].map((u) => at(fm, u, 0.05 * u + 0.006)), (t) => 0.013 * (1 - t) + 0.004, (t) => 0.012 * (1 - t) + 0.004, 10, 5), '#f2b632');
      for (const u of [0.42, 0.6, 0.78]) for (const s of [-1, 1]) b.add('metal', tube([at(fm, u, 0.05 * u + 0.004), at(fm + s * 4, u + 0.045, 0.028 * u + 0.004), at(fm + s * 7, u + 0.07, 0.004)], 0.0042, 3, 3), '#c98f22');
    }
    // Nan cái hai bên + khớp quạt chạm hoa.
    for (const s of [-1, 1]) b.add('metal', horn([0, 0.4, 0.75, 1.0].map((u) => at(s * F, u * 0.98, 0.012)), (t) => 0.024 - 0.008 * t, (t) => 0.026 - 0.008 * t, 14, 7), b.trim);
    b.add('metal', lathe([[0.001, 0.07], [0.03, 0.068], [0.05, 0.05], [0.085, 0.04], [0.105, 0.015], [0.105, -0.06], [0.001, -0.06]], 24), '#e0a02c', { at: [0.565, 0.1, 0] });
    for (let i = 0; i < 8; i++) b.add('metal', ball(0.015, 8, 6), b.trim, { at: [0.565 + 0.08 * cos(i * PI / 4), 0.145, 0.08 * sin(i * PI / 4)] });
    b.add('glow', new THREE.SphereGeometry(0.032, 12, 8), EL.gio[0], { at: [0.565, 0.17, 0], scale: [1, 0.6, 1], k: 2.2 });
    // Luồng gió ngọc lộ dưới các khe rách.
    b.add('glow', sweep([[0.72, -0.045], [0.72, -0.03], [0.755, -0.04], [0.755, -0.055]], -H + 4, H - 4, 14, { bv: 0 }), '#14c79a', { k: 1.4 });
    // Tua lụa đỏ ở đuôi.
    b.add('gloss', tube([[0.56, 0.12, -0.08], P(0.62, -22, 0.16), P(0.68, -44, 0.17), P(0.75, -53, 0.1)], 0.01, 16, 5), '#b30f1a'); b.add('gloss', ball(0.034, 12, 9), '#c4121d', { at: P(0.76, -53, 0.1) }); b.add('metal', torus(0.032, 0.008, 5, 14), '#f2b632', { at: P(0.785, -53.5, 0.08), rot: [0, 0, 0.9] });
    for (let i = 0; i < 7; i++) b.add('gloss', tube([P(0.79, -53, 0.08), P(0.9, -57 + i * 1.2, 0.07), P(1.02 + 0.02 * (i % 3), -59 + i * 2, -0.03)], 0.0095, 6, 4), i % 2 ? '#d8141f' : '#8e0a12');
    if (tier >= 2) for (let i = 0; i < n; i += 2) b.add('metal', gem(0.026), b.trim, { at: at(lerp(-F, F, (i + 0.5) / n), 0.55, 0.045), scale: [1.3, 0.6, 1] });
    if (tier >= 3) for (let i = 0; i < n; i++) { const f0 = lerp(-F, F, i / n), w = 2 * F / n, q = [0.1, 0.3, 0.5, 0.7, 0.9].map((v) => at(f0 + w * lerp(0.5, v, 0.87), (i === 4 ? 1 : 0.965) - 0.13 * abs(v * 2 - 1) ** 1.7 - 0.035, 0.05 * (1 - abs(v * 2 - 1)) + 0.004)); b.add('metal', tube(q, 0.007, 10, 4), b.trim); }
    b.anim((t, s) => shine(b, 0.75 + 0.25 * sin(t * 3) + (s.flash || 0) * 1.5));
  },

  'mong-ho'(b, tier) {
    const H = tray(b, 1, { outer: 0.76, color: '#1f2a2c' });
    // Bàn chân bạch hổ: ba ngón u, lông vằn đen, mép lông tua.
    const toe = (a) => max(0, 1 - ((a + 17) / 10) ** 2, 1 - (a / 10) ** 2, 1 - ((a - 17) / 10) ** 2) ** 0.5, R = seeded(3);
    const fur = (dy) => (u, v) => { const a = lerp(-H + 1, H - 1, u), T = toe(a), out = 0.83 + 0.095 * T, r = lerp(0.58, out, v), e = sin(PI * clamp(v * 0.94 + 0.05)) ** 0.6, sd = min(1, (1 - abs(u * 2 - 1)) * 5) ** 0.5; return P(r, a, dy ? -0.05 : -0.045 + (0.13 + 0.075 * T * v) * e * (0.35 + 0.65 * sd)); };
    b.add('matte', slab(fur(0), fur(1), 34, 12, 60), '#fff');
    tint(b, 'matte', (x, y, z) => { const a = Math.atan2(z, x) / DEG, r = hypot(x, z), k = sin((r - 0.55) * 46 + sin(a * 0.34) * 1.7 + a * 0.02), m = abs(((a + 60) % 17) - 8.5 + 0.0); return [mix(['#efece0', '#efece0', '#101014', '#101014'], r > 0.9 ? 0 : clamp((k - 0.2 + (m < 5 ? 0.3 : -0.25)) * 2.2 + 0.5))]; });
    for (let i = 0; i < 22; i++) { const a = lerp(-H + 2, H - 2, i / 21), T = toe(a); b.add('matte', horn([P(0.8 + 0.09 * T, a, 0.0), P(0.87 + 0.09 * T, a + 1.5, -0.03), P(0.9 + 0.1 * T, a + 3.5, -0.08)], (t) => 0.022 * (1 - t) + 0.001, (t) => 0.017 * (1 - t) + 0.001, 3, 4), i % 4 === 1 ? '#1c1c22' : '#e8efe8'); }
    // Vuốt ngà: gốc to, móc về phía đón đòn, rãnh dọc sáng ngọc.
    [-19, -1, 17].forEach((a, i) => {
      const k = i === 1 ? 1.08 : 0.98, p = [P(0.8, a - 2, 0.09), P(0.94, a - 1, 0.165), P(1.07 * min(1.03, k), a + 5, 0.13), P(1.135, a + 14, 0.015)], w = (t) => 0.062 * k * (1 - t) ** 0.72 + 0.002, h = (t) => 0.052 * k * (1 - t) ** 0.7 + 0.002;
      b.add('gloss', horn(p, w, h, 14, 10), '#e8d9b4'); tint(b, 'gloss', (x, y, z) => [mix(['#6e5227', '#c9ab72', '#f3e6c8'], (hypot(x, z) - 0.84) / 0.24)]);
      b.add('metal', collar(p, 0.1, w(0.1) * 1.12, h(0.1) * 1.12, 0.017, 14, 5), b.trim); b.add('matte', collar(p, 0.02, 0.066, 0.055, 0.026, 12, 4), '#15151a');
      const c = curveOf(p), g = [0.25, 0.4, 0.55, 0.7].map((t) => frame(c, t).on(0, -h(t) * 0.0 + h(t) * 1.02 * (frame(c, t).B.y > 0 ? 1 : -1))); b.add('glow', tube(g, 0.005, 8, 4), EL.gio[0], { k: 1.8 });
    });
    // Đai cổ chân da + khuy đồng.
    b.add('gloss', sweep([[0.575, -0.03], [0.575, 0.06], [0.6, 0.085], [0.64, 0.085], [0.655, 0.06], [0.655, -0.03]], -H + 0.5, H - 0.5, 12), '#0e6b5c'); for (const a of [-20, -10, 0, 10, 20]) b.add('metal', ball(0.019, 8, 5), '#e8b23c', { at: P(0.617, a, 0.088), scale: 1 });
    if (tier >= 2) for (const a of [-10, 8]) b.add('gloss', horn([P(0.83, a - 1, 0.03), P(0.94, a, 0.045), P(1.02, a + 6, -0.03)], (t) => 0.026 * (1 - t) + 0.002, (t) => 0.024 * (1 - t) + 0.002, 8, 8), b.trim);
    if (tier >= 3) jewel(b, 0.7, 0, 0.115, 0.034, EL.gio[0]);
    b.anim((t, st) => shine(b, 0.7 + 0.2 * sin(t * 3) + (st.flash || 0) * 2));
  },

  'canh-nang'(b, tier) {
    const H = tray(b, 2, { outer: 0.7, color: '#26333a' }), G = '#dfe9ec', T = '#04705e';
    // Ba tầng cánh hướng gió chồng lên nhau thành dốc xúc, khe giữa phát sáng.
    const el = (r0, y0, r1, y1, th, sag) => { const o = [], n = 7; for (let i = 0; i <= n; i++) { const u = i / n; o.push([lerp(r0, r1, u), lerp(y0, y1, u) - sag * sin(u * PI)]); } const lo = []; for (let i = n; i >= 0; i--) { const u = i / n; lo.push([lerp(r0, r1, u) - 0.004, lerp(y0, y1, u) - sag * sin(u * PI) - th * sin(PI * (0.12 + 0.8 * (1 - u))) - 0.006]); } return [...o, ...lo]; };
    const wave = (t) => 1 - 0.055 * (2 * abs(t - 0.5)) ** 2;
    b.add('metal', sweep((t) => el(0.9, -0.022, 1.14 * wave(t) + 0.0, -0.102, 0.016, 0.022), -H, H, 22), G); // lưỡi xúc
    b.add('metal', sweep((t) => { const r = 1.14 * wave(t); return [[r - 0.045, -0.099], [r + 0.0, -0.106], [r + 0.0, -0.118], [r - 0.05, -0.118]]; }, -H, H, 22, { bv: 0 }), b.trim);
    b.add('gloss', sweep(el(0.75, 0.115, 0.87, 0.032, 0.032, 0.012), -H + 1.5, H - 1.5, 18), T);
    b.add('metal', sweep(el(0.585, 0.235, 0.715, 0.165, 0.03, 0.008), -H + 3, H - 3, 18), G);
    b.add('glow', sweep([[0.84, -0.03], [0.855, 0.018], [0.915, -0.03], [0.9, -0.05]], -H + 3, H - 3, 18, { bv: 0 }), '#14c79a', { k: 1.4 }); for (const [r0, y0, r1, y1] of [[0.845, 0.022, 0.915, -0.024], [0.69, 0.15, 0.768, 0.1]]) for (let i = 0; i < 15; i++) { const a = lerp(-H + 5, H - 5, i / 14), l = hypot(r1 - r0, y1 - y0); b.add('metal', new THREE.BoxGeometry(l, 0.02, 0.012), '#1a2328', { rot: [0, 0, Math.atan2(y1 - y0, r1 - r0)], at: [(r0 + r1) / 2, (y0 + y1) / 2, 0], spin: ANG(a) }); } b.add('glow', sweep([[0.68, 0.07], [0.7, 0.145], [0.765, 0.098], [0.75, 0.05]], -H + 4, H - 4, 18, { bv: 0 }), '#14c79a', { k: 1.4 });
    b.add('metal', sweep([[0.6, -0.03], [0.6, 0.19], [0.65, 0.17], [0.82, 0.03], [0.84, -0.06]], -H + 2, H - 2, 14), '#1a2328');
    // Má bên và vách dẫn dòng.
    const fin = (z) => [[0.57, 0.24], [0.68, 0.238], [0.83, 0.16], [0.98, 0.05], [1.09, -0.06], [1.08, -0.115], [0.57, -0.1]].map(([x, y]) => [x, -y]);
    for (const [a, c, th] of [[-H + 1, T, 0.03], [H - 1, T, 0.03], [-19, '#8fa3a8', 0.018], [19, '#8fa3a8', 0.018]]) { const e = abs(a) > 30; b.add(e ? 'gloss' : 'metal', plate(e ? fin(0) : fin(0).map(([x, y]) => [x * 0.985, y + 0.012]), { y: -th / 2, h: th, bevel: 0.007 }), c, { rot: [HALF, 0, 0], spin: ANG(a) }); if (e) for (const [x, y] of [[0.64, 0.16], [0.8, 0.07]]) b.add('metal', hex(0.02, 0.012), '#e8b23c', { rot: [HALF, 0, 0], at: [x, y, a > 0 ? -0.022 : 0.022], spin: ANG(a) }); }
    // Mũi tên hướng gió sơn trên lưỡi.
    for (const a of [-37, 0, 37]) for (let k = 0; k < 3; k++) { const f = (dy) => (u, v) => { const s = abs(u * 2 - 1), r = 0.945 + k * 0.05 + 0.028 * v + 0.045 * (1 - s), q = (r - 0.9) / 0.235; return P(r, a + (u - 0.5) * (13 - k * 2.5), lerp(-0.022, -0.105, q) - 0.022 * sin(clamp(q) * PI) + dy); }; b.add('gloss', slab(f(0.006), f(-0.006), 6, 1, 30), k === 2 ? '#e0a020' : T); }
    if (tier >= 2) for (const s of [-1, 1]) b.add('metal', horn([P(1.02, s * (H - 1), -0.03), P(1.09, s * (H - 0.5), 0.01), P(1.13, s * (H - 1), 0.1)], (t) => 0.018 * (1 - t) + 0.003, (t) => 0.035 * (1 - t) + 0.003, 8, 6), b.trim);
    if (tier >= 3) for (const a of [-37, 0, 37]) jewel(b, 0.66, a, 0.19, 0.026, '#eafff6');
    b.anim((t, st) => shine(b, 0.72 + 0.28 * sin(t * 5) + (st.flash || 0) * 1.6));
  },

  'vuot-cuong-phong'(b, tier) {
    const H = tray(b, 3, { outer: (t) => 0.76 + 0.1 * ((t * 5 + 0.15) % 1), color: '#2c4048', n: 90 });
    // Lõi ngọc lam là một dòng gió bện chạy suốt cung, lộ qua khe giữa các lưỡi.
    for (const ph of [0, TAU / 3, TAU * 2 / 3]) { const q = []; for (let i = 0; i <= 44; i++) { const k = i * 0.62 + ph; q.push(P(0.7 + 0.034 * cos(k), lerp(-H + 1, H - 1, i / 44), 0.015 + 0.03 * sin(k))); } b.add('glow', tube(q, 0.017, 88, 4), ph ? (ph > 3 ? '#0fae8c' : '#3ff0c4') : '#0a8f78', { k: 1.7 }); }
    b.add('metal', sweep([[0.8, -0.04], [0.8, 0.015], [0.835, 0.025], [0.86, -0.02], [0.86, -0.05]], -H, H - 6, 24), '#3a525b');
    for (let i = 0; i < 5; i++) {
      const a = -74 + i * 29, big = 1;
      const e0 = (u) => [lerp(0.6, 1.128, sin(u * HALF) ** 1.35) * big, a + 52 * u ** 1.1 * 0.9 + 3, 0.135 - 0.1 * u], e1 = (u) => [lerp(0.6, 1.132, sin(u * HALF) ** 0.5), a - 11 + 61 * u ** 1.5, 0.125 - 0.105 * u + 0.02 * sin(u * PI)];
      b.add('metal', blade(e0, e1, (u) => 0.042 * (1 - u) ** 0.8 + 0.004, { nu: 20, ridge: 0.4, bot: 0.6 }), '#fff'); tint(b, 'metal', (x, y, z) => [mix(['#1c3b40', '#3f7a7c', '#c4dcde', '#ffffff'], (hypot(x, z) - 0.62) / 0.46)]);
      const E = [], M = []; for (let j = 0; j <= 12; j++) { const u = j / 12, p = e1(u), m = e0(u); E.push(P(...p)); if (j > 0 && j < 9) M.push(P(lerp(m[0], p[0], 0.4), lerp(m[1], p[1], 0.4), lerp(m[2], p[2], 0.4) + 0.042 * (1 - u) ** 0.8 + 0.004)); }
      b.add('metal', tube(E, 0.0135, 22, 5), '#0f8f78'); b.add('glow', tube(M, 0.0065, 14, 4), '#4fffd0', { k: 1.7 });
      // Gốc lưỡi kẹp trong yên thép bắt hai ốc lục giác.
      b.add('metal', plate([P(0.57, a - 13), P(0.68, a - 14), P(0.72, a - 5), P(0.68, a + 6), P(0.57, a + 8)].map((p) => [p[0], p[2]]), { y: 0.11, h: 0.075, bevel: 0.016 }), '#4b626c');
      b.add('metal', plate([P(0.585, a - 9), P(0.655, a - 10), P(0.68, a - 4), P(0.655, a + 3), P(0.585, a + 4)].map((p) => [p[0], p[2]]), { y: 0.18, h: 0.022, bevel: 0.007 }), b.trim); b.add('metal', hex(0.026, 0.026), '#e6eef0', { at: P(0.625, a - 3, 0.21) }); b.add('glow', cyl(0.011, 0.011, 0.01, 6), '#4fffd0', { at: P(0.625, a - 3, 0.224), k: 1.8 });
    }
    if (tier >= 2) for (let i = 0; i < 5; i++) { const a = -74 + i * 29; b.add('metal', horn([P(0.8, a - 14, -0.02), P(0.92, a - 9, -0.015), P(0.99, a + 4, -0.045)], (t) => 0.045 * (1 - t) ** 0.8 + 0.002, (t) => 0.022 * (1 - t) + 0.002, 8, 6), b.trim); }
    if (tier >= 3) b.add('metal', sweep([[0.555, 0.0], [0.555, 0.075], [0.565, 0.085], [0.58, 0.075], [0.58, 0.0]], -H + 1, H - 1, 26), b.trim);
    b.anim((t, st) => { const c = min(5, get(st, 'combo')); shine(b, 0.6 + 0.2 * sin(t * 4) + c * 0.22 + (st.flash || 0)); });
  },

  'sao-dieu'(b, tier) {
    const H = tray(b, 1, { outer: 0.8, color: '#7a4a22', mat: 'gloss' });
    // Ba ống tre xếp bậc: to ở ngoài, nhỏ ở trong; miệng gỗ khoét khe.
    const T = [[0.92, 0.045, 0.098, 0.355], [0.755, 0.1, 0.078, 0.275], [0.62, 0.145, 0.06, 0.2]];
    T.forEach(([x, y, r, L], i) => {
      const pr = [[r * 0.98, -L]]; for (const z of [-0.55, 0.05, 0.6]) pr.push([r * 0.98, L * z - 0.012], [r * 1.1, L * z - 0.004], [r * 1.1, L * z + 0.004], [r * 0.98, L * z + 0.012]); pr.push([r * 0.98, L]);
      b.add('gloss', lathe(pr, 16), ['#d9b45c', '#e3c375', '#cfa24a'][i], { rot: [HALF, 0, 0], at: [x, y, 0] }); tint(b, 'gloss', (px, py, pz) => [mix(['#5e3a0c', ['#c08a1e', '#d09c30', '#b07a18'][i]], abs(pz) / L < 0.02 ? 0.2 : 0.55 + 0.45 * sin(pz * 26 + i))]);
      for (const s of [-1, 1]) { // đầu sáo tiện gỗ, khe miệng cong đen
        b.add('gloss', lathe([[r * 1.0, L - 0.03], [r * 1.12, L - 0.012], [r * 1.3, L + 0.004], [r * 1.3, L + 0.022], [r * 1.12, L + 0.036], [r * 0.98, L + 0.026], [0.001, L + 0.034]].map(([a, c]) => [a, s * c]), 15), '#7a2c10', { rot: [HALF, 0, 0], at: [x, y, 0] });
        b.add('matte', slabMouth(r), '#0c0705', { rot: [s > 0 ? 0 : PI, 0, 0], at: [x, y + r * 0.2, s * (L + 0.026)] });
        b.add('metal', torus(r * 1.14, 0.009, 4, 18), i === 1 ? '#e8b23c' : b.trim, { rot: [HALF, 0, 0], at: [x, y, s * (L + 0.034)] });
      }
      // Khe thổi trên lưng ống, sáng ngọc.
      b.add('gloss', box(r * 0.8, 0.02, 0.1, 0.006), '#6b2c14', { at: [x, y + r * 0.97, 0.0] }); b.add('glow', box(r * 0.42, 0.012, 0.065, 0.003), EL.gio[0], { at: [x, y + r * 0.97 + 0.009, 0], k: 1.9 });
    });
    // Cốt tre xuyên ngang + dây buộc đỏ chéo.
    b.add('gloss', box(0.5, 0.035, 0.05, 0.01), '#8a5a28', { at: [0.77, -0.01, 0.13], rot: [0, 0, 0] }); b.add('gloss', box(0.5, 0.035, 0.05, 0.01), '#8a5a28', { at: [0.77, -0.01, -0.13] });
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) b.add('matte', tube([[1.025, 0.0, s * 0.13 + k * 0.022], [1.0, 0.125, s * 0.13 + k * 0.022], [0.9, 0.152, s * 0.13 + k * 0.022], [0.835, 0.135, s * 0.13 + k * 0.022], [0.74, 0.188, s * 0.13 + k * 0.022], [0.68, 0.175, s * 0.13 + k * 0.022], [0.62, 0.212, s * 0.13 + k * 0.022], [0.555, 0.14, s * 0.13 + k * 0.022], [0.55, 0, s * 0.13 + k * 0.022]], 0.0125, 24, 4), '#a80c16');
    // Dải lụa đỏ bay ngược chiều quay.
    const rb = b.sub(), silk = (a, L, col, yy) => { const f = (dy) => (u, v) => { const w = 0.062 * (1 - u * 0.2), an = a - 19 * u * L - 2.4 * sin(u * 6); return P(1.0 + 0.13 * sin(u * 2.6), an + (v - 0.5) * 2, yy + (v - 0.5) * w * 2 + 0.035 * sin(u * 7 + v) + dy); }; rb.add('gloss', slab((u, v) => { const p = f(0)(u, v); return p; }, (u, v) => { const p = f(0)(u, v), s = hypot(p[0], p[2]); return [p[0] * (1 - 0.008 / s), p[1], p[2] * (1 - 0.008 / s)]; }, 16, 2, 60), col, { to: '#ff6a5a', axis: 'y' }); };
    silk(-10, 0.92, '#d8101c', 0.12); if (tier >= 2) silk(-9, 0.8, '#ffb52e', 0.07);
    b.add('gloss', ball(0.036, 12, 9), '#d8101c', { at: P(0.99, -9.5, 0.13) });
    if (tier >= 3) jewel(b, 0.92, 9, 0.15, 0.026, EL.gio[0]);
    b.anim((t, st) => { rb.group.position.y = 0.012 * sin(t * 5); rb.group.rotation.y = 0.04 * sin(t * 4); shine(b, 0.65 + 0.2 * sin(t * 3) + (st.flash || 0) * 2); });
  },
};
/** Vành đai mỏng quanh ống tụ. */
function sweepRing(R, r) { return torus(R, r, 6, 24); }
/** Khe miệng sáo hình lưỡi liềm nằm trong mặt XY, dày theo Z. */
function slabMouth(r) { const f = (z) => (u, v) => { const a = lerp(0.15, PI - 0.15, u), k = lerp(0.12, 0.62, v); return [cos(a) * r * 0.68, sin(a) * r * k - r * 0.3, z]; }; return slab(f(0.012), f(-0.03), 10, 1, 40); }
