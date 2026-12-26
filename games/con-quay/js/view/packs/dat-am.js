// Mô hình và hiệu ứng gói dat-am: 16 dòng Đất, 16 dòng Ám. Khuôn: docs/PACKS.md, docs/VIEW.md
// Mỗi món dựng ở góc 0: +x ra ngoài, +y lên, +z là mép đón đòn. Bậc sau luôn THÊM khối (thêm tháp, thêm vòi, thêm mái), không chỉ đổi màu.
import { THREE, DEG, TAU, plate, sector, lathe as lathe0, cyl as cyl0, box, ball as ball0, gem, torus as torus0, tube as tube0, horn as horn0, seeded, kCone } from '../kit.js';
import { geoOf, quad, stroke, loft as loft0, oval, ngon, starPts, dome, ell as ell0, chase, mix, P } from '../parts-b.js';
import { kit, V, R, E, sm, cl, floorY } from '../sigkit.js';

const { sin, cos, abs, max, min, PI } = Math;
// Bậc cao nhiều chi tiết hơn nên giảm số múi của khối tròn cho vừa trần tam giác; LOD đo bằng máy, xem BUILD ở cuối phần mô hình.
let Q = 1; const q0 = (n, lo) => (n <= lo ? n : max(lo, Math.round(n * Q)));
const horn = (p, w, h, s = 18, r = 10) => horn0(p, w, h, q0(s, 1), q0(r, 4)), ell = (x, y, z, a, b, c, w = 14, h = 10) => ell0(x, y, z, a, b, c, q0(w, 5), q0(h, 4)), ball = (r, w = 14, h = 10) => ball0(r, q0(w, 5), q0(h, 4));
const torus = (R1, r, s = 8, t = 24) => torus0(R1, r, q0(s, 3), q0(t, 8)), tube = (p, r, s = 24, d = 6) => tube0(p, r, q0(s, 2), q0(d, 3)), cyl = (a, b, h, s = 16) => cyl0(a, b, h, q0(s, 4)), lathe = (p, s = 16) => lathe0(p, q0(s, 7)), loft = (a, b, n, f, c) => loft0(a, b, q0(n, 1), f, c);
/** Ghi khối vào nhóm s sau khi đặt bằng ma trận M: nhiều món cử động chung một nhóm, đỡ tốn lượt vẽ. */
const into = (s, pos, rot, k = 1) => { const M = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(k, k, k)); return { add(m, g, c, o = {}) { g = g.clone(); if (o.scale) Array.isArray(o.scale) ? g.scale(...o.scale) : g.scale(o.scale, o.scale, o.scale); if (o.rot) { g.rotateX(o.rot[0]); g.rotateY(o.rot[1]); g.rotateZ(o.rot[2]); } if (o.at) g.translate(...o.at); s.add(m, g.applyMatrix4(M), c, { k: o.k, to: o.to, axis: o.axis }); return this; } }; };
const H = (size) => (size * 30 - 1.6) * DEG;
const AM = '#a43cff', AMH = '#e0a0ff', GOLD = '#ffc53d', STONE = '#8d8a80', STEEL = '#c4ceda', GUN = '#39424f', WOOD = '#6b3d1c', CLAY = '#a5481f', INK = '#1b1426';
const T4 = (t, a, b, c, d) => [a, b, c, d][t];
/** Đặt một khối tại bán kính r, góc a, cao y; khối tự hướng +x ra ngoài. */
const A = (b, mat, geo, col, r, a, y, o) => b.add(mat, geo, col, { at: [r, y, 0], spin: a, ...o });
/** Đai trong theo màu bậc, và nền tuỳ chất liệu. */
const foot = (b, size, mat, col, { r1 = 0.95, y = -0.12, h = 0.06, to, n } = {}) => {
  const k = H(size); b.add('metal', sector(0.52, 0.57, -k, k, { y: -0.12, h: 0.11, bevel: 0.012, seg: 1, n: size * 6 }), b.trim);
  if (mat) b.add(mat, sector(0.565, r1, -k, k, { y, h, bevel: 0.016, seg: 1, n: n || size * 6 }), col, to ? { to, axis: 'r' } : undefined);
  return k;
};
/** Mái ngói cong hai dốc, sóng mái dọc trục z, bốn góc vểnh. Tâm đáy ở gốc toạ độ. */
function roofGeo(hz, hx, h, lift = 0.045, nz = 8) {
  const o = [], ns = 4, at = (s, i, side) => { const u = i / nz * 2 - 1, w = mix(hz, hz * 0.62, s); return [side * hx * (1 - s) * (1 + 0.1 * abs(u) ** 4), h * (0.25 * s + 0.75 * s * s) + lift * abs(u) ** 3 * (1 - s) ** 2, u * w]; };
  const up = (a, b, c, d) => { const n = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); n > 0 ? quad(o, a, b, c, d) : quad(o, d, c, b, a); };
  for (const side of [1, -1]) for (let k = 0; k < ns; k++) for (let i = 0; i < nz; i++) up(at(k / ns, i, side), at(k / ns, i + 1, side), at((k + 1) / ns, i + 1, side), at((k + 1) / ns, i, side));
  for (let i = 0; i < nz; i++) { const a = at(0, i, 1), b = at(0, i + 1, 1), c = at(0, i + 1, -1), d = at(0, i, -1), l = (p) => [p[0], p[1] - 0.012, p[2]]; quad(o, l(a), l(d), l(c), l(b)); quad(o, l(a), l(b), b, a); quad(o, l(c), l(d), d, c); }
  for (const i of [0, nz]) { const e = i ? 1 : -1; for (let k = 0; k < ns; k++) { const a = at(k / ns, i, 1), b = at((k + 1) / ns, i, 1), c = at((k + 1) / ns, i, -1), d = at(k / ns, i, -1); e > 0 ? quad(o, a, b, c, d) : quad(o, d, c, b, a); } }
  return geoOf(o, 30);
}
/** Gân ngói chạy dọc hai dốc mái, chìm nổi theo đúng mặt mái. */
function ribGeo(hz, hx, h, lift = 0.045, n = 7) {
  const o = [], w = 0.008, at = (s, u, side, dz, dy) => [side * hx * (1 - s) * (1 + 0.1 * abs(u) ** 4), h * (0.25 * s + 0.75 * s * s) + lift * abs(u) ** 3 * (1 - s) ** 2 + dy, u * mix(hz, hz * 0.62, s) + dz];
  for (const side of [1, -1]) for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1; for (let k = 0; k < 3; k++) { const a = at(k / 3, u, side, -w, 0.011), b = at(k / 3, u, side, w, 0.011), c = at((k + 1) / 3, u, side, w, 0.011), d = at((k + 1) / 3, u, side, -w, 0.011); side > 0 ? quad(o, d, c, b, a) : quad(o, a, b, c, d); } }
  return geoOf(o, 0);
}
/** Mái đủ bộ: mái, sống mái, bốn đầu đao. */
function roof(b, r, a, y, hz, hx, h, col, ridge) {
  A(b, 'gloss', roofGeo(hz, hx, h), col, r, a, y); A(b, 'matte', ribGeo(hz, hx, h, 0.045, hz > 0.3 ? 9 : 7), '#' + new THREE.Color(col).multiplyScalar(0.35).getHexString(), r, a, y); A(b, 'metal', box(0.022, 0.022, hz * 1.3), ridge, r, a, y + h + 0.004);
  for (const s of [-1, 1]) { A(b, 'metal', horn([[0, 0, s * hz * 0.6], [0, 0.012, s * hz * 0.7], [0, 0.045, s * hz * 0.74]], (t) => 0.014 * (1 - t) + 0.002, (t) => 0.014 * (1 - t) + 0.002, 4, 5), ridge, r, a, y + h); for (const x of [-1, 1]) A(b, 'metal', horn([[x * hx * 0.9, 0.03, s * hz * 0.9], [x * hx * 1.1, 0.05, s * hz * 1.02], [x * hx * 1.16, 0.095, s * hz * 1.06]], (t) => 0.014 * (1 - t) + 0.002, (t) => 0.014 * (1 - t) + 0.002, 4, 5), ridge, r, a, y); }
}
const cone = (r, h, seg = 12) => kCone(r, h, seg);
const taper = (w, e = 0.003) => (t) => w * (1 - t) + e;
/** Đồng xu lỗ vuông nằm ngang, tâm ở gốc. */
const xu = (r, h = 0.016) => plate(ngon(14, r), { y: -h / 2, h, bevel: h * 0.3, seg: 1, holes: [[[-r * 0.3, -r * 0.3], [r * 0.3, -r * 0.3], [r * 0.3, r * 0.3], [-r * 0.3, r * 0.3]]] });
const flameGeo = (r, h, seg = 7) => lathe([[0.001, 0], [r * 0.8, h * 0.12], [r, h * 0.3], [r * 0.6, h * 0.62], [0.001, h]], seg);
const candle = (b, r, a, y, h, w = 0.022) => { A(b, 'matte', cyl(w * 1.15, w, h, 8), '#efe4d0', r, a, y + h / 2); A(b, 'glow', flameGeo(w * 0.75, w * 3.4, 6), '#ff9a3a', r, a, y + h, { to: '#ffe08a', axis: 'y', k: 1.5 }); };
const eyes = (b, r, a, y, dz, s, col, k = 2) => { for (const e of [-1, 1]) A(b, 'glow', ball(s, 7, 5), col, r, a, y, { at: [r, y, e * dz], k }); };

// ═════════════ ĐẤT
function coc(b, t) {
  const skin = T4(t, '#a5522a', '#3f8a4a', '#e8a823', '#ffcf4a'), belly = T4(t, '#d08a58', '#bfe0a0', '#ffe39a', '#fff0c0'), m = t > 1 ? 'metal' : t ? 'gloss' : 'matte', k = T4(t, 0.84, 0.96, 1.02, 1.08), y0 = t > 1 ? 0.0 : -0.06, M = (g, c, mt = m) => b.add(mt, g.clone().scale(k, k * 0.92, k), c, { at: [0.8 - 0.8 * k * 0.0, y0, 0] });
  foot(b, 1, 'matte', T4(t, '#5b4632', '#4a5a34', '#6b4a14', '#7a1f1a'), { r1: 0.93 });
  M(ell(-0.03, 0.05, 0, 0.17, 0.115, 0.185, 14, 9), skin); M(ell(0.11, 0.09, 0, 0.13, 0.085, 0.165, 14, 9), skin); M(ell(0.13, 0.05, 0, 0.115, 0.06, 0.145, 12, 7), belly);
  M(tube([[0.12, 0.065, -0.165], [0.225, 0.07, -0.09], [0.25, 0.072, 0], [0.225, 0.07, 0.09], [0.12, 0.065, 0.165]], 0.011, 10, 5), '#3a140a', 'matte');
  for (const s of [-1, 1]) {
    M(ell(0.1, 0.165, s * 0.09, 0.05, 0.048, 0.045, 10, 7), skin); M(ball(0.03, 9, 6).translate(0.135, 0.175, s * 0.098), t > 2 ? '#ff3a24' : '#ffe27a', t > 2 ? 'glow' : 'gloss'); M(ell(0.158, 0.177, s * 0.1, 0.01, 0.007, 0.018, 6, 4), '#140806', 'gloss');
    M(ell(-0.08, 0.0, s * 0.19, 0.11, 0.075, 0.07, 10, 7), skin); M(horn([[-0.02, -0.03, s * 0.22], [0.09, -0.05, s * 0.25], [0.17, -0.055, s * 0.21]], () => 0.026, () => 0.018, 5, 6), skin); M(horn([[0.08, 0.03, s * 0.13], [0.16, -0.02, s * 0.17], [0.22, -0.05, s * 0.15]], taper(0.034, 0.014), taper(0.03, 0.012), 5, 6), skin);
  }
  const rnd = seeded(4); for (let i = 0; i < 9; i++) { const a = rnd() * TAU, q = 0.05 + rnd() * 0.09; M(dome(0.018 + rnd() * 0.012, 0.018, 6).translate(-0.05 + cos(a) * q, 0.155 - q * q * 3.6, sin(a) * q * 1.1), t > 2 ? '#2fe0a0' : t > 1 ? '#fff0b0' : belly, t > 2 ? 'glow' : m); }
  // Đồng xu ngậm miệng, rồi tới núi tiền dưới chân, rồi vầng tiền sau lưng
  if (t) M(xu(0.075 + 0.012 * t, 0.02).rotateZ(-1.05).translate(0.275, 0.04, 0), GOLD, 'metal'); else M(xu(0.05, 0.016).rotateZ(-1.05).translate(0.265, 0.045, 0), '#c98a3a', 'metal');
  if (t > 0) for (let i = 0; i < T4(t, 0, 2, 6, 8); i++) { const a = (i / T4(t, 1, 1, 5, 7) - 0.5) * T4(t, 0, 0.82, 0.86, 0.9), n = t === 1 ? 2 : 3 + (i * 5) % 3; for (let j = 0; j < n; j++) A(b, 'metal', cyl(0.05, 0.05, 0.02, 9), j % 2 ? '#ffd96a' : '#d8901c', (t === 1 ? 0.94 : 0.98) + (i % 2) * 0.03, a, -0.1 + j * 0.022); }
  if (t > 2) { for (let i = 0; i < 9; i++) { const f = (i / 8 - 0.5) * 2.9; b.add('metal', xu(0.056, 0.016), GOLD, { rot: [0, 0, PI / 2 - 0.5], at: [0.64 - 0.04 * cos(f), 0.1 + 0.09 * cos(f), 0.26 * sin(f)] }); } b.add('glow', gem(0.036), '#ff5a3a', { at: [0.72, 0.215, 0], k: 1.8 }); }
}

/** Gạch ống sáu lỗ: khối đất nung cao, hai đầu lộ sáu lỗ sâu, hông có rãnh kẻ dọc. */
function brick(b, x, y, z, yaw, col, s = 1, m = 'matte') {
  const hx = 0.12 * s, hy = 0.085 * s, hz = 0.2 * s, cy = y + 0.045 * s, at = (u, v, w) => [x + cos(yaw) * u + sin(yaw) * w, cy + v, z - sin(yaw) * u + cos(yaw) * w], o = (u, v, w) => ({ rot: [0, yaw, 0], at: at(u, v, w) }), dark = m === 'metal' ? '#7a4a08' : '#2a0d05', rim = m === 'metal' ? '#ffe08a' : '#d9643a';
  b.add(m, box(hx * 2, hy * 2, hz * 2, 0.012), col, o(0, 0, 0));
  for (const e of [-1, 1]) { b.add(m, box(hx * 2.06, hy * 2.06, 0.03 * s, 0.006), rim, o(0, 0, e * hz * 0.97)); for (const u of [-0.62, 0, 0.62]) for (const v of [-0.46, 0.46]) b.add('matte', cyl(0.031 * s, 0.031 * s, 0.012, 14), dark, { rot: [PI / 2, 0, -yaw], at: at(u * hx, v * hy, e * (hz + 0.012 * s)) }); }
  for (const u of [-0.62, 0, 0.62]) b.add('matte', cyl(0.036 * s, 0.036 * s, 0.008, 14), dark, { at: at(u * hx * 0.1, hy, u * hz) }); // ba lỗ trên mặt, nhìn từ trên xuống cũng biết là gạch
  for (const k of [-0.5, 0, 0.5]) b.add('matte', box(0.004, 0.008 * s, hz * 1.86), dark, o(hx * 1.005, k * hy, 0));
}
function cucGach(b, t) {
  foot(b, 1, 'matte', '#8f949c', { r1: 0.98, h: 0.045 });
  for (let i = -1; i <= 1; i++) b.add('gloss', sector(0.93, 0.965, i * 0.31 - 0.11, i * 0.31 + 0.11, { y: -0.076, h: 0.006, bevel: 0, n: 3 }), '#ffd23f'); // vạch xếp hàng
  const red = '#b8401c', gold = '#ffbe2e', m = t > 1 ? 'metal' : 'matte', c = t > 1 ? gold : red;
  if (t === 0) brick(b, 0.76, -0.02, 0, 0.16, red, 1.15);
  else if (t === 1) brick(b, 0.7, -0.02, -0.06, 0.1, red, 1.15);
  else if (t === 2) { brick(b, 0.7, -0.015, -0.06, 0.1, c, 1.12, m); brick(b, 0.7, 0.175, -0.07, -0.16, c, 1.0, m); }
  else { for (const z of [-0.13, 0.13]) brick(b, 0.68, -0.02, z, 1.5, c, 0.98, m); for (const [x, y, s] of [[0.68, 0.095, 0.98], [0.68, 0.19, 0.72]]) brick(b, x, y, 0, x === 0.68 && s > 0.9 ? 0.05 : 0.5, s > 0.9 ? c : '#7ff0ff', s, m); }
  // Nón lá, đôi dép, cọc dây chắn: hàng dài dần ra
  if (t) { b.add('matte', cone(0.135, 0.11, 18), '#ecd9a0', { at: [0.94, -0.02, 0.17], to: '#c9a860', axis: 'y' }); for (const k of [0.45, 0.75]) b.add('matte', torus(0.135 * k, 0.004, 4, 16), '#a8843c', { at: [0.94, -0.075 + 0.11 * (1 - k), 0.17] }); }
  if (t > 1) for (const e of [0, 1]) { b.add('gloss', plate(ngon(10, 0.05).map(([x, z]) => [x * 1.6, z * 0.8]), { y: -0.075, h: 0.025, bevel: 0.006, seg: 1 }), '#2f7de0', { at: [0.96, 0, -0.14 - e * 0.1] }); b.add('gloss', tube([[-0.02, -0.05, -0.035], [0.035, -0.015, 0], [-0.02, -0.05, 0.035]], 0.008, 5, 4), '#ffffff', { at: [0.965, 0, -0.14 - e * 0.1] }); }
  if (t > 2) { const pts = []; for (let i = 0; i < 4; i++) { const a = (i / 3 - 0.5) * 0.86; A(b, 'metal', cyl(0.016, 0.014, 0.24, 7), GOLD, 1.07, a, 0); A(b, 'metal', ball(0.028, 8, 6), GOLD, 1.07, a, 0.13); if (i < 3) { const f = (u) => P(1.07, a + u * 0.287, 0.085 - 0.07 * sin(u * PI)); b.add('gloss', tube([f(0), f(0.3), f(0.7), f(1)], 0.014, 7, 5), '#c8162a'); } } }
}

function banhChung(b, t) {
  foot(b, 1, 'matte', '#8a5a2c', { r1: 0.96, h: 0.045 });
  const sq = (r, x = 0, z = 0) => [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]];
  const cake = (x, y, z, r, h, yaw, cut) => {
    const o = { rot: [0, yaw, 0], at: [x, y, z] }, L = cut ? [[-r, -r], [r, -r], [r, 0], [0, 0], [0, r], [-r, r]] : sq(r);
    b.add('gloss', plate(L, { y: 0, h, bevel: 0.02, seg: 2 }), '#2c7a24', { ...o, to: '#4fa838', axis: 'y' });
    for (const d of [-0.5, 0.5]) { b.add('gloss', box(0.016, 0.006, cut ? r : r * 2), '#1d5a18', { rot: [0, yaw, 0], at: [x + cos(yaw) * d * r * 0.55 * (cut ? 1 : 1) + (cut ? -0.0 : 0), y + h, z - sin(yaw) * d * r * 0.55 + (cut ? -r * 0.5 : 0)] }); }
    const s = '#f1dc9a';
    for (const q of [-0.42, 0.42]) { if (!(cut && q > 0)) { b.add('matte', box(r * 2.03, h + 0.014, 0.018), s, { rot: [0, yaw, 0], at: [x + sin(yaw) * q * r, y + h / 2, z + cos(yaw) * q * r] }); b.add('matte', box(0.018, h + 0.014, r * 2.03), s, { rot: [0, yaw, 0], at: [x + cos(yaw) * q * r, y + h / 2, z - sin(yaw) * q * r] }); } }
    if (cut) { b.add('gloss', plate([[0, 0], [r * 0.96, 0], [r * 0.96, r * 0.96], [0, r * 0.96]], { y: 0, h: h * 0.5, bevel: 0.01, seg: 1 }), '#e9f0c4', o); b.add('gloss', cyl(r * 0.3, r * 0.3, 0.012, 12), '#ffce3a', { at: [x + (cos(yaw) + sin(yaw)) * r * 0.5, y + h * 0.5, z + (cos(yaw) - sin(yaw)) * r * 0.5] }); b.add('gloss', cyl(r * 0.14, r * 0.14, 0.014, 8), '#c2543c', { at: [x + (cos(yaw) + sin(yaw)) * r * 0.5, y + h * 0.5 + 0.004, z + (cos(yaw) - sin(yaw)) * r * 0.5] }); }
  };
  const red = (x, y, z, yaw, r) => { b.add('gloss', plate(sq(r), { y: 0, h: 0.008, bevel: 0 }), '#e01c1c', { rot: [0, yaw + PI / 4, 0], at: [x, y, z] }); b.add('metal', plate(starPts(4, r * 0.7, r * 0.3), { y: 0.006, h: 0.006, bevel: 0 }), GOLD, { rot: [0, yaw, 0], at: [x, y, z] }); };
  if (t === 0) cake(0.75, -0.08, 0, 0.165, 0.14, 0.2);
  else if (t === 1) { cake(0.77, -0.08, 0, 0.215, 0.17, 0.12); red(0.77, 0.098, 0, 0.12, 0.095); }
  else if (t === 2) { cake(0.77, -0.08, -0.185, 0.175, 0.17, 0.12); cake(0.8, -0.08, 0.2, 0.175, 0.17, -0.25); cake(0.71, 0.095, 0.01, 0.14, 0.11, 0.6); red(0.71, 0.212, 0.01, 0.6, 0.06); }
  else { cake(0.73, -0.08, -0.2, 0.18, 0.17, 0.12); cake(0.73, -0.08, 0.2, 0.18, 0.17, -0.12); cake(0.76, 0.095, 0, 0.17, 0.12, 0.0, 1); for (let i = 0; i < 9; i++) A(b, 'metal', dome(0.03, 0.035, 8), GOLD, 1.02, (i / 8 - 0.5) * 0.88, -0.09); b.add('metal', sector(0.95, 1.05, -0.47, 0.47, { y: -0.12, h: 0.04, bevel: 0.012, seg: 1, n: 8 }), '#c81e1e'); b.add('glow', gem(0.035), '#ffe27a', { at: [0.7, 0.232, -0.08], k: 1.8 }); }
}

function ngheOne(b, z, s, t, yaw) {
  const st = T4(t, STONE, '#7f9a8c', '#e0a52a', '#f2c04a'), m = t > 1 ? 'metal' : 'matte', o = { rot: [0, yaw, 0], at: [0.78, 0, z] }, M = (g, c, mt = m, k) => b.add(mt, g.clone().scale(s, s, s), c, { ...o, k });
  M(ell(-0.09, 0.0, 0, 0.13, 0.1, 0.12, 11, 8), st); M(horn([[-0.05, 0.04, 0], [0.04, 0.06, 0], [0.1, 0.08, 0]], () => 0.09, () => 0.09, 4, 8), st);
  for (const e of [-1, 1]) { M(horn([[0.06, 0.02, e * 0.075], [0.1, -0.05, e * 0.085], [0.16, -0.085, e * 0.085]], () => 0.034, () => 0.03, 5, 6), st); M(ell(-0.09, -0.05, e * 0.12, 0.09, 0.05, 0.045, 8, 6), st); }
  M(box(0.11, 0.07, 0.13, 0.02).translate(0.16, 0.12, 0), st); M(box(0.09, 0.03, 0.1, 0.01).translate(0.17, 0.045, 0), st); M(ell(0.1, 0.12, 0, 0.09, 0.085, 0.095, 10, 7), st); M(box(0.05, 0.03, 0.09).translate(0.19, 0.075, 0), '#6a1410', 'matte');
  for (const e of [-1, 1]) { M(ball(0.024, 7, 5).translate(0.175, 0.17, e * 0.045), t ? '#ffd24a' : '#e8e0c8', t ? 'glow' : 'gloss', t ? 1.6 : 1); M(cone(0.018, 0.06, 5).rotateZ(-0.4).translate(0.07, 0.205, e * 0.075), st); }
  const n = T4(t, 6, 8, 10, 11), L = T4(t, 0.09, 0.12, 0.15, 0.17); // bờm toả tia: càng lên đời càng dài
  for (let i = 0; i < n; i++) { const f = (i / (n - 1) - 0.5) * 4.6, c = cos(f), q = sin(f); M(horn([[0.06, 0.12 + 0.07 * c, 0.08 * q], [0.02, 0.12 + (0.08 + L * 0.35) * c, (0.09 + L * 0.6) * q], [-0.03, 0.125 + (0.08 + L * 0.32) * c, (0.09 + L) * q]], taper(0.03), taper(0.024), 4, 5), t > 2 ? (i % 2 ? '#ff7a1a' : '#ffd24a') : t > 1 ? '#c85a14' : t ? '#4f7a68' : '#6f6c62', t > 2 && i % 2 ? 'glow' : m, t > 2 ? 1.4 : 1); }
  M(horn([[-0.18, 0.02, 0], [-0.22, 0.1, 0.02], [-0.17, 0.19, 0], [-0.2, 0.25, -0.03]], (u) => 0.04 * sin(PI * min(1, u * 0.85 + 0.12)) + 0.002, () => 0.02, 8, 6), t > 2 ? '#ff7a1a' : st, t > 2 ? 'glow' : m, t > 2 ? 1.3 : 1);
  if (t) M(ball(0.042, 10, 8).translate(0.23, 0.075, 0), t > 2 ? '#ff4a2a' : '#1fd89a', 'glow', 1.2);
}
function ngheDa(b, t) {
  foot(b, 1, 'matte', '#5c5a54', { r1: 0.97, h: 0.05 }); b.add('matte', box(0.36, 0.035, t > 2 ? 0.74 : 0.36, 0.01), T4(t, '#77746a', '#6c8478', '#8a2018', '#8a2018'), { at: [0.76, -0.06, 0] });
  if (t > 2) { ngheOne(b, -0.2, 0.86, t, 0.14); ngheOne(b, 0.2, 0.86, t, -0.14); } else ngheOne(b, 0, T4(t, 0.86, 0.98, 1.06, 1), t, 0);
}

function xuongRong(b, t) {
  foot(b, 1, 'matte', '#c89a5a', { r1: 0.84, h: 0.04 });
  const X = { rot: [0, 0, -PI / 2] }, pot = lathe([[0.001, 0], [0.12, 0], [0.165, 0.13], [0.19, 0.13], [0.19, 0.18], [0.15, 0.18], [0.14, 0.15], [0.001, 0.15]], 16);
  b.add('matte', pot, T4(t, '#b0532a', '#b0532a', '#2f6fd0', '#e8a823'), { ...X, at: [0.57, 0.045, 0] }); b.add('matte', torus(0.172, 0.012, 5, 16), b.trim, { ...X, at: [0.665, 0.045, 0] });
  const g = t > 2 ? '#0f6a5a' : '#2f8a34', gh = t > 2 ? '#3fe0b0' : '#67c04a', s = b.sub();
  /** Thân có khía: lõi cộng 8 sống dọc. */
  const stem = (pts, w, tip = 0.55) => {
    const f = (u) => w * (u < 0.8 ? 1 : Math.sqrt(max(0.02, 1 - ((u - 0.8) / 0.2) ** 2 * (1 - tip * tip)))) * (0.9 + 0.1 * min(1, u * 5)); b.add('gloss', horn(pts, (u) => f(u) * 0.93, (u) => f(u) * 0.93, 9, 10), g, { to: gh, axis: 'x' });
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    for (let i = 1; i < 7; i++) { const u = i / 6.6, p = cv.getPoint(u), q = cv.getTangent(u), n = new THREE.Vector3(-q.z, 0, q.x).normalize(), m = new THREE.Vector3().crossVectors(q, n); for (let j = 0; j < 5; j++) { const a = j / 5 * TAU + i * 0.6, d = n.clone().multiplyScalar(cos(a)).addScaledVector(m, sin(a)), e = p.clone().addScaledVector(d, f(u) * 0.85), z = p.clone().addScaledVector(d, f(u) + 0.055); if (z.y > -0.13) s.add('matte', horn([e.toArray(), e.clone().lerp(z, 0.5).toArray(), z.toArray()], taper(0.007, 0.001), taper(0.007, 0.001), 1, 3), '#fff6d8'); } }
  };
  const flower = (x, y, z, r) => { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; b.add('gloss', ell(0, 0, 0, 0.35 * r, 0.7 * r, 0.42 * r, 7, 5), t > 2 ? (i % 2 ? '#ffb01a' : '#ffe04a') : i % 2 ? '#ff3a8a' : '#ff7ab4', { rot: [cos(a) * 0.9, 0, -PI / 2 + sin(a) * 0.9], at: [x + r * 0.25, y + sin(a) * r * 0.65, z + cos(a) * r * 0.65] }); } b.add('glow', ball(r * 0.36, 7, 5), t > 2 ? '#ff4a2a' : '#ffe27a', { at: [x + r * 0.45, y, z], k: 1.8 }); };
  const L = T4(t, 0.96, 1.0, 1.04, 1.08);
  if (t === 0) stem([[0.7, 0.045, 0], [0.82, 0.05, 0], [L, 0.06, 0]], 0.1);
  if (t === 1) { stem([[0.7, 0.045, 0], [0.8, 0.05, 0], [0.9, 0.055, 0]], 0.105); for (const e of [-1, 1]) stem([[0.86, 0.05, e * 0.04], [0.96, 0.06, e * 0.11], [1.07, 0.07, e * 0.16]], 0.065); }
  if (t >= 2) { stem([[0.7, 0.045, 0], [0.86, 0.055, 0], [L, 0.07, 0]], 0.1); for (const e of [-1, 1]) { stem([[0.8, 0.05, e * 0.06], [0.84, 0.05, e * 0.24], [1.0, 0.06, e * 0.28]], 0.058); if (t > 2) stem([[0.92, 0.09, e * 0.05], [0.95, 0.13, e * 0.14], [1.06, 0.17, e * 0.155]], 0.045); flower(1.0, 0.07, e * 0.285, 0.07); } flower(L - 0.01, 0.075, 0, t > 2 ? 0.1 : 0.08); }
  const c = chase(6); b.anim((q, st) => { const k = st.n == null ? 1 : min(1, st.n / 8); s.group.scale.set(1, 1, 1); s.group.visible = c(q, k) > 0.12; });
}

function vaiDua(b, t) {
  foot(b, 1, 'matte', '#6d5238', { r1: 0.95, h: 0.045 });
  const jar = (x, z, s, col, top) => {
    const o = { at: [x, -0.08, z] };
    b.add('gloss', lathe([[0.001, 0], [0.1, 0], [0.165, 0.06], [0.18, 0.12], [0.15, 0.185], [0.115, 0.205], [0.13, 0.225], [0.13, 0.24], [0.1, 0.24], [0.1, 0.2], [0.001, 0.2]].map(([r, y]) => [r * s, y * s]), 18), col[0], { ...o, to: col[1], axis: 'y' });
    b.add('matte', torus(0.17 * s, 0.009, 4, 18), col[2], { at: [x, -0.08 + 0.088 * s, z] }); b.add('matte', torus(0.166 * s, 0.007, 4, 18), col[2], { at: [x, -0.08 + 0.155 * s, z] });
    const y = -0.08 + 0.222 * s; b.add('glow', cyl(0.1 * s, 0.1 * s, 0.006, 14), top ? '#d8f04a' : '#8fae2a', { at: [x, y, z], k: top ? 1.7 : 0.7 });
    b.add('matte', ell(0, 0, 0, 0.066 * s, 0.045 * s, 0.056 * s, 9, 6), '#a7a8a4', { rot: [0.1, 0.5, 0.12], at: [x, y + 0.028 * s, z] });
    if (t) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; b.add('gloss', horn([[cos(a) * 0.07 * s, 0.0, sin(a) * 0.07 * s], [cos(a) * 0.145 * s, 0.04 * s, sin(a) * 0.145 * s], [cos(a) * 0.215 * s, -0.03 * s, sin(a) * 0.215 * s]], (u) => 0.05 * s * sin(PI * min(1, u * 0.75 + 0.2)) + 0.002, () => 0.006, 5, 6), i % 2 ? '#b8d84a' : '#6fae34', { at: [x, y, z] }); }
  };
  const br = ['#5a2a12', '#94501f', '#3a180a'], ye = ['#a8640c', '#ffbe3a', '#6b3a08'], bl = ['#123c7a', '#3f8ae0', '#ffd23f'];
  if (t === 0) jar(0.76, 0, 1.02, br); else if (t === 1) jar(0.79, 0, 1.24, br);
  else if (t === 2) { jar(0.76, -0.18, 1.05, ye); jar(0.8, 0.2, 0.98, br); }
  else { jar(0.72, 0, 1.22, bl, 1); jar(0.86, -0.27, 0.86, ye, 1); jar(0.86, 0.27, 0.86, ye, 1); for (let i = 0; i < 5; i++) A(b, 'glow', ball(0.017, 6, 5), '#e8ff6a', 1.0, (i / 4 - 0.5) * 0.5, -0.03 + (i % 2) * 0.05, { k: 1.8 }); }
}

function uMoi(b, t) {
  foot(b, 1, 'matte', '#6a2f18', { r1: 0.98, h: 0.05 }); const rnd = seeded(8), dk = '#1c0804';
  const spire = (x, z, r, h, hot) => {
    const n = 8, m = 14, o = [], rows = []; for (let i = 0; i <= n; i++) { const u = i / n, row = []; for (let j = 0; j < m; j++) { const a = j / m * TAU, k = r * (1 - u) ** 0.75 * (0.9 + rnd() * 0.2) + 0.012; row.push([x + cos(a) * k, -0.1 + h * u + (rnd() - 0.5) * 0.012, z + sin(a) * k]); } rows.push(row); }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m; quad(o, rows[i][k], rows[i][j], rows[i + 1][j], rows[i + 1][k]); } b.add('matte', geoOf(o, 75), '#7a3014', { to: T4(t, '#b8622e', '#c8702e', '#e08a3a', '#ffae4a'), axis: 'y' });
    for (let i = 0; i < 4; i++) { const a = -0.9 + rnd() * 1.8, u = 0.2 + rnd() * 0.5, k = r * (1 - u) ** 0.75; b.add(hot ? 'glow' : 'matte', ell(0, 0, 0, 0.012, 0.022, 0.018, 7, 5), hot ? '#ffb03a' : dk, { at: [x + cos(a) * k, -0.1 + h * u, z + sin(a) * k], k: hot ? 1.8 : 1 }); }
  };
  const L = [[[0.76, 0, 0.2, 0.24]], [[0.74, 0.02, 0.15, 0.3], [0.8, -0.23, 0.13, 0.21], [0.82, 0.24, 0.12, 0.19]], [[0.7, 0, 0.14, 0.335], [0.76, -0.2, 0.12, 0.27], [0.76, 0.21, 0.12, 0.28], [0.92, -0.1, 0.1, 0.19], [0.93, 0.13, 0.1, 0.2]], [[0.67, 0, 0.13, 0.345], [0.68, -0.2, 0.1, 0.31], [0.68, 0.2, 0.1, 0.31], [0.8, -0.32, 0.09, 0.24], [0.8, 0.32, 0.09, 0.24], [0.94, -0.25, 0.08, 0.17], [0.94, 0.25, 0.08, 0.17]]][t];
  for (const [x, z, r, h] of L) spire(x, z, r, h, t > 1);
  if (t > 2) { b.add('glow', ell(0.93, 0.0, 0, 0.15, 0.085, 0.1, 14, 9), '#ffe0b0', { k: 0.95 }); for (let i = 0; i < 4; i++) b.add('matte', torus(0.092 - abs(i - 1.5) * 0.014, 0.008, 4, 14), '#8a3a14', { rot: [0, 0, PI / 2], at: [0.84 + i * 0.06, 0, 0], scale: 1 }); b.add('gloss', ell(1.08, 0.0, 0, 0.04, 0.04, 0.045, 8, 6), '#4a160a'); b.add('metal', starRing(5, 0.05, 0.028), GOLD, { rot: [0, 0, -0.5], at: [1.07, 0.045, 0] }); }
  const s = b.sub(); for (let i = 0; i < 5 + t * 3; i++) { const a = (i / (4 + t * 3) - 0.5) * 0.86, r = 0.9 + (i * 7 % 5) * 0.03; A(s, 'glow', ell(0, 0, 0, 0.012, 0.01, 0.022, 6, 4), '#fff0c8', r, a, -0.058, { k: 1.5 }); }
  b.anim((q) => { s.group.rotation.y = 0.05 * sin(q * 1.6); });
}
const starRing = (n, R1, r1, h = 0.03) => plate(starPts(n, R1, r1), { y: 0, h, bevel: 0.004, seg: 1 });

function xeLu(b, t) {
  const h = foot(b, 2, 'matte', '#3a3d42', { r1: 1.0, h: 0.035 }), yel = T4(t, '#e8a21c', '#e8a21c', '#e2401c', '#e2401c'), dk = '#23262c';
  for (let i = 0; i < 6; i++) b.add('gloss', sector(0.93, 0.955, -h + 0.08 + i * 0.33, -h + 0.24 + i * 0.33, { y: -0.086, h: 0.006, bevel: 0, n: 3 }), '#f4f4ee');
  const drum = (a, r, w, col, spikes) => { const s = b.sub(); s.group.position.set(0.79 * cos(a), r - 0.085, 0.79 * sin(a)); s.group.rotation.y = -a; const q = s.sub(); q.add('metal', cyl(r, r, w, 22), col, { rot: [0, 0, PI / 2] }); for (const e of [-1, 1]) { q.add('metal', torus(r * 0.98, 0.014, 5, 22), b.trim, { rot: [0, 0, PI / 2], at: [e * w * 0.48, 0, 0] }); q.add('metal', plate(starPts(6, r * 0.8, r * 0.3), { y: -0.006, h: 0.012, bevel: 0 }), dk, { rot: [0, 0, PI / 2], at: [e * w * 0.5, 0, 0] }); }
    if (spikes) for (let i = 0; i < 9; i++) for (const x of [-0.3, 0, 0.3]) { const f = (i + (x ? 0 : 0.5)) / 9 * TAU; q.add('metal', spikes > 1 ? gem(0.026) : box(0.05, 0.02, 0.03), spikes > 1 ? '#7ff0ff' : '#8a5a10', { rot: [f, 0, 0], at: [x * w, cos(f) * r, sin(f) * r] }); }
    return q; };
  const D = [drum(0.55, T4(t, 0.13, 0.15, 0.165, 0.168), T4(t, 0.34, 0.4, 0.44, 0.46), t > 1 ? '#f0b52c' : '#b8c2ce', max(0, t - 1))];
  if (t > 1) D.push(drum(-0.66, 0.135, 0.4, t > 2 ? '#f0b52c' : '#b8c2ce', max(0, t - 2) * 2)); else for (const x of [0.64, 0.95]) A(b, 'gloss', cyl(0.095, 0.095, 0.07, 14), '#17191d', x, -0.62, 0.01, { rot: [0, 0, PI / 2], at: [x, 0.01, 0] });
  // Thân xe: nắp máy, ghế lái, mui che, ống khói
  A(b, 'gloss', box(0.3, 0.13, 0.36, 0.025), yel, 0.79, -0.14, 0.04); A(b, 'gloss', box(0.24, 0.05, 0.3, 0.012), dk, 0.79, -0.5, 0.02); A(b, 'metal', box(0.34, 0.03, 0.44), dk, 0.79, -0.24, -0.03);
  for (const x of [-0.2, 0.2]) A(b, 'metal', box(0.03, 0.05, 0.42), yel, 0.79 + x * 1.16, 0.28, 0.03, { rot: [0.05, 0, 0] });
  for (let i = 0; i < 4; i++) A(b, 'matte', box(0.006, 0.07, 0.03), dk, 0.944, -0.14 + (i - 1.5) * 0.06, 0.05);
  A(b, 'metal', cyl(0.016, 0.016, 0.12, 8), GUN, 0.7, 0.02, 0.13); if (t > 2) { A(b, 'metal', cyl(0.016, 0.016, 0.12, 8), GUN, 0.88, 0.02, 0.13); for (const x of [0.7, 0.88]) A(b, 'glow', flameGeo(0.034, 0.09, 6), '#ff6a1a', x, 0.02, 0.18, { k: 1.6 }); }
  A(b, 'gloss', torus(0.045, 0.009, 5, 12), '#111', 0.79, -0.32, 0.12, { rot: [0.7, 0, 0] });
  if (t) { for (const x of [-0.12, 0.12]) for (const z of [-0.1, 0.1]) A(b, 'metal', cyl(0.01, 0.01, 0.16, 5), GUN, 0.79 + x, -0.5 + z, 0.12); A(b, 'gloss', box(0.32, 0.025, 0.32, 0.01), t > 1 ? '#ffd23f' : '#f4f4ee', 0.79, -0.5, 0.205); }
  if (t > 1) A(b, 'glow', dome(0.03, 0.03, 9), '#ff8a1a', 0.79, -0.5, 0.215, { k: 2 });
  b.anim((q, st) => { for (const d of D) d.group.rotation.x = q * (2 + (st.flash || 0) * 8); });
}

function nhaOng(b, t) {
  const h = foot(b, 2, 'matte', '#8b8f94', { r1: 0.99, h: 0.035 }), F = 0.082, wall = ['#f2c14e', '#5fb7c9', '#ef8f6a', '#9ccc65', '#e9e2cf'];
  b.add('matte', sector(0.92, 1.0, -h, h, { y: -0.12, h: 0.045, bevel: 0.006, seg: 1, n: 12 }), '#c9c4b8');
  const house = (a, fl, w, c, o = {}) => {
    const H0 = F * fl, y = -0.08; A(b, 'matte', box(0.28, H0, w, 0.006), c, 0.75, a, y + H0 / 2);
    for (let i = 0; i < fl; i++) {
      const Y = y + F * i; if (i) { A(b, 'matte', box(0.07, 0.012, w * 1.04), '#f7f2e4', 0.91, a, Y); A(b, 'metal', box(0.006, 0.03, w), i % 2 ? '#c81e1e' : '#3a4656', 0.942, a, Y + 0.02); }
      for (const e of i ? [-0.24, 0.24] : [0]) { const d = e * w; b.add('glow', box(0.006, i ? 0.04 : 0.055, i ? w * 0.26 : w * 0.72), i ? '#ffd87a' : o.shut || '#6a7683', { at: [0.892, Y + (i ? 0.045 : 0.032), d], spin: a, k: i ? 1.35 : 0.55 }); }
    }
    A(b, 'gloss', box(0.012, 0.024, w * 0.9), ['#d81e2c', '#1c6fd8', '#1c9a4a'][(fl + abs(Math.round(a * 10))) % 3], 0.902, a, y + F * 0.86);
    if (o.tank) { A(b, 'metal', cyl(0.034, 0.034, 0.06, 10), '#dfe8f0', 0.72, a, y + H0 + 0.03, { rot: [PI / 2, 0, 0] }); }
    if (o.plant) A(b, 'gloss', ball(0.03, 7, 5), '#3f9a34', 0.84, a, y + H0 + 0.02);
  };
  if (t === 0) { house(0, 1, 0.52, wall[4], { shut: '#3f7a5a' }); A(b, 'gloss', roofGeo(0.31, 0.2, 0.1, 0), '#b8441c', 0.76, 0, 0.0); A(b, 'gloss', ball(0.07, 9, 7), '#3f9a34', 0.8, 0.62, -0.01); A(b, 'matte', cyl(0.014, 0.012, 0.08, 5), WOOD, 0.8, 0.62, -0.06); A(b, 'matte', cyl(0.05, 0.05, 0.05, 9), '#8a8478', 0.86, -0.66, -0.06); }
  else {
    const L = [0, [[-0.23, 2], [0.23, 2]], [[-0.52, 2], [-0.17, 3], [0.17, 2], [0.52, 3]], [[-0.7, 2], [-0.38, 3], [0, 3.6], [0.38, 3], [0.7, 2]]][t], W = [0, 0.3, 0.235, 0.215][t];
    L.forEach(([a, f], i) => house(a, Math.floor(f), W, wall[(i * 2 + t) % 5], { tank: i % 2 === 0 && f < 3.5, plant: i % 2, shut: i % 2 ? '#c84a2a' : '#4a6a8a' }));
    if (t > 2) { A(b, 'metal', box(0.2, 0.06, 0.17, 0.01), GOLD, 0.75, 0, 0.19); A(b, 'glow', box(0.012, 0.05, 0.15), '#7ff0ff', 0.856, 0, 0.19, { k: 1.6 }); for (const e of [-1, 1]) A(b, 'glow', box(0.012, 0.16, 0.022), '#ff4ab0', 0.905, 0, 0.06, { at: [0.905, 0.06, e * 0.1], k: 1.7 }); }
  }
  for (const a of T4(t, [], [-0.7, 0.7], [], [])) { A(b, 'matte', cyl(0.01, 0.01, 0.24, 5), '#6a6a66', 0.93, a, 0); for (const y of [0.09, 0.06]) A(b, 'matte', box(0.012, 0.01, 0.1), '#4a4a48', 0.93, a, y); }
}

function cuaDa(b, t) {
  foot(b, 2, 'matte', '#6f6a58', { r1: 0.8, h: 0.04 }); const sh = T4(t, '#8a5a34', '#7d766c', '#5f6672', '#3f4a5c'), leg = T4(t, '#b0703c', '#9a8f80', '#7a8492', '#56647a'), claw = T4(t, '#c8743a', '#b3a48e', GOLD, '#ffd45a'), rnd = seeded(6), m = t > 1 ? 'metal' : 'gloss';
  b.add('matte', ell(0.78, 0.02, 0, 0.17, 0.11, 0.3, 16, 10), sh); for (let i = 0; i < 12; i++) { const a = rnd() * TAU, q = 0.3 + rnd() * 0.6; b.add('matte', dome(0.028 + rnd() * 0.02, 0.03, 6), leg, { at: [0.78 + cos(a) * q * 0.14, 0.02 + 0.105 * Math.sqrt(1 - q * q) - 0.006, sin(a) * q * 0.25] }); }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) { const z = s * (0.22 + i * 0.05), k = i * 0.09; b.add('gloss', horn([[0.74 - i * 0.05, 0.0, z], [0.76 - k * 0.7, 0.09, z + s * 0.15], [0.8 - k * 1.3, -0.1, z + s * 0.27]], taper(0.026, 0.004), taper(0.022, 0.004), 7, 6), leg); }
    b.add('gloss', horn([[0.9, 0.07, s * 0.07], [0.95, 0.12, s * 0.08], [0.98, 0.16, s * 0.085]], () => 0.012, () => 0.012, 3, 5), leg); b.add('gloss', ball(0.026, 9, 7), '#0c0a08', { at: [0.985, 0.17, s * 0.086] }); b.add('glow', ball(0.011, 5, 4), '#fff0b0', { at: [1.003, 0.178, s * 0.092], k: 2 });
  }
  const pinch = (s, k) => { // một càng: cánh tay, bầu càng, hai ngón
    const g = b.sub(), a = s * T4(t, 0.4, 0.42, 0.44, 0.46), R0 = 0.93; const q = (g2, c, mt = m) => g.add(mt, g2, c); const X = R0 * cos(a), Z = R0 * sin(a);
    b.add('gloss', horn([[0.84, 0.03, s * 0.2], [0.86, 0.07, s * 0.33], [X - 0.03, 0.05, Z]], () => 0.034, () => 0.03, 6, 7), leg);
    q(ell(X, 0.05, Z, 0.1 * k, 0.072 * k, 0.08 * k, 12, 8), claw);
    const f = s * -0.35, dir = (d, w) => [X + cos(a + f + w) * d * k, 0.05, Z + sin(a + f + w) * d * k];
    q(horn([dir(0.06, 0.5), dir(0.17, 0.52), dir(0.25, 0.16)], taper(0.05 * k, 0.004), taper(0.045 * k, 0.004), 7, 7), claw); q(horn([dir(0.05, -0.6), dir(0.15, -0.62), dir(0.24, -0.1)], taper(0.034 * k, 0.004), taper(0.034 * k, 0.004), 7, 7), t > 1 ? '#fff0c0' : leg);
    for (let i = 0; i < 3; i++) g.add('matte', cone(0.012 * k, 0.03 * k, 4), '#fff6e0', { rot: [0, 0, 0], at: [dir(0.12 + i * 0.045, 0.28)[0], 0.055, dir(0.12 + i * 0.045, 0.28)[2]] });
    return g; };
  const G = [pinch(1, T4(t, 0.78, 0.95, 1.12, 1.2)), pinch(-1, T4(t, 0.55, 0.62, 0.72, 1.12))];
  if (t > 0) for (let i = 0; i < T4(t, 0, 3, 5, 7); i++) { const u = (i / max(1, T4(t, 1, 2, 4, 6)) - 0.5) * 1.5; b.add(t > 2 ? 'gloss' : 'matte', t > 2 ? gem(0.045) : cone(0.028, 0.07, 5), t > 2 ? '#4fd8ff' : t > 1 ? GOLD : '#c8bca8', { scale: t > 2 ? [0.6, 1.4, 0.6] : 1, rot: [u * 0.6, 0, 0.35], at: [0.7, 0.1 + 0.045 * cos(u * 1.4), u * 0.28] }); }
  b.anim((q, st) => { const f = st.flash || 0; G.forEach((g, i) => { g.group.position.x = 0.02 * f; g.group.rotation.y = (i ? -1 : 1) * (0.015 * sin(q * 2 + i) + 0.07 * f); }); });
}

function congLang(b, t) {
  const h = foot(b, 2, 'matte', '#8a6a48', { r1: 0.99, h: 0.035 }), wall = T4(t, '#d8c79a', '#e8c66a', '#e2a02c', '#c8402a'), tile = T4(t, '#8a3a1c', '#b8441c', '#a02818', '#1f7a5a');
  for (let i = 0; i < 9; i++) b.add('matte', box(0.09, 0.012, 0.1, 0.004), i % 2 ? '#b0a890' : '#968c74', { rot: [0, i * 0.4, 0], at: [0.95 - (i % 3) * 0.1, -0.084, ((i % 4) - 1.5) * 0.085] });
  const pillar = (a, H0, w = 0.13) => { A(b, 'matte', box(w, H0, w, 0.01), wall, 0.8, a, -0.085 + H0 / 2); A(b, 'matte', box(w * 1.3, 0.03, w * 1.3, 0.006), '#f2e8c8', 0.8, a, -0.085 + H0); A(b, 'matte', box(w * 1.25, 0.03, w * 1.25), '#7a6a50', 0.8, a, -0.075); A(b, 'gloss', box(0.006, H0 * 0.62, w * 0.5), '#b81c1c', 0.8 + w / 2 + 0.002, a, -0.085 + H0 * 0.48); for (let i = 0; i < 3; i++) A(b, 'metal', box(0.006, 0.016, w * 0.26), GOLD, 0.8 + w / 2 + 0.006, a, -0.085 + H0 * (0.3 + i * 0.17)); };
  /** Vòm cuốn giữa hai trụ, mặt đứng nhìn ra ngoài. */
  const arch = (w, H0, y, thick = 0.1) => { const o = []; for (let i = 0; i <= 10; i++) { const a = PI - i / 10 * PI; o.push([cos(a) * w * 0.72, sin(a) * w * 0.62]); } return plate([[-w, 0], [-w * 0.72, 0], ...o, [w * 0.72, 0], [w, 0], [w, H0], [-w, H0]], { y: 0, h: thick, bevel: 0.006, seg: 1 }).rotateX(-PI / 2).rotateY(PI / 2).translate(thick / 2, y, 0); };
  const sign = (y, w) => { A(b, 'gloss', box(0.014, 0.045, w), '#8a1414', 0.868, 0, y); for (let i = -1; i <= 1; i++) A(b, 'metal', box(0.006, 0.026, 0.03), GOLD, 0.878, 0, y, { at: [0.878, y, i * w * 0.27] }); };
  if (t === 0) { pillar(-0.33, 0.24); pillar(0.33, 0.19); A(b, 'matte', arch(0.25, 0.2, -0.08), wall, 0.8, 0, 0); for (const [a, r] of [[0.62, 0.9], [-0.66, 0.84], [0.7, 0.74]]) A(b, 'matte', box(0.08, 0.05, 0.1, 0.012), wall, r, a, -0.06, { rot: [0.2, 0.5, 0.1] }); A(b, 'gloss', ell(0, 0, 0, 0.05, 0.03, 0.09, 7, 5), '#4f8a34', 0.79, 0.33, 0.12); }
  else if (t === 1) { pillar(-0.36, 0.23); pillar(0.36, 0.23); A(b, 'matte', arch(0.28, 0.23, -0.08), wall, 0.8, 0, 0); roof(b, 0.8, 0, 0.145, 0.42, 0.15, 0.075, tile, b.trim); sign(0.115, 0.22); }
  else {
    for (const a of [-0.8, -0.3, 0.3, 0.8]) pillar(a, abs(a) > 0.5 ? 0.17 : 0.235, 0.115); A(b, 'matte', arch(0.235, 0.21, -0.08), wall, 0.8, 0, 0);
    for (const e of [-1, 1]) { A(b, 'matte', arch(0.16, 0.15, -0.08), wall, 0.8, e * 0.56, 0); roof(b, 0.8, e * 0.58, 0.075, 0.25, 0.13, 0.055, tile, b.trim); }
    if (t === 2) { roof(b, 0.8, 0, 0.14, 0.33, 0.16, 0.085, tile, GOLD); sign(0.115, 0.24); }
    else { roof(b, 0.8, 0, 0.1, 0.36, 0.18, 0.045, tile, GOLD); A(b, 'matte', box(0.13, 0.05, 0.3), '#8a1414', 0.8, 0, 0.155); A(b, 'glow', box(0.006, 0.03, 0.24), '#ffb83a', 0.868, 0, 0.155, { k: 1.4 }); roof(b, 0.8, 0, 0.175, 0.25, 0.13, 0.05, tile, '#7ff0ff'); for (const e of [-1, 1]) { b.add('glow', ell(0, 0, 0, 0.032, 0.04, 0.032, 9, 7), '#ff5a2a', { at: [0.93, 0.03, e * 0.22], k: 1.7 }); b.add('metal', cyl(0.004, 0.004, 0.07, 4), GOLD, { at: [0.93, 0.095, e * 0.22] }); } A(b, 'glow', plate(ngon(12, 0.12).map(([x, z]) => [x, z]), { y: 0, h: 0.004, bevel: 0 }), '#ffcf6a', 0.79, 0, 0.0, { rot: [0, 0, PI / 2], k: 0.9 }); }
  }
}

function xeRua(b, t) {
  foot(b, 2, 'matte', '#9a7a52', { r1: 0.97, h: 0.035 }); const rnd = seeded(12), tray = T4(t, '#4f7a4a', '#2f7a9a', '#e8a21c', '#e2401c'), rim = b.trim;
  // Thùng loe: đáy nhỏ miệng rộng, dọc theo +z
  const T0 = [[-0.1, -0.16], [0.1, -0.16], [0.1, 0.13], [-0.1, 0.13]], T1 = [[-0.18, -0.24], [0.18, -0.24], [0.15, 0.25], [-0.15, 0.25]], o = [], y0 = -0.035, y1 = 0.075;
  for (let i = 0; i < 4; i++) { const k = (i + 1) % 4, L = (p, y) => [p[0], y, p[1]]; quad(o, L(T0[k], y0), L(T0[i], y0), L(T1[i], y1), L(T1[k], y1)); quad(o, L(T1[k].map((x) => x * 0.94), y1), L(T1[i].map((x) => x * 0.94), y1), L(T0[i], y0 + 0.01), L(T0[k], y0 + 0.01)); } quad(o, [-0.1, y0, -0.16], [0.1, y0, -0.16], [0.1, y0, 0.13], [-0.1, y0, 0.13]);
  A(b, 'gloss', geoOf(o, 20), tray, 0.79, 0, 0); for (let i = 0; i < 4; i++) { const p = T1[i], q = T1[(i + 1) % 4]; A(b, 'metal', tube([[p[0], y1, p[1]], [(p[0] + q[0]) / 2, y1, (p[1] + q[1]) / 2], [q[0], y1, q[1]]], 0.012, 2, 5), rim, 0.79, 0, 0); }
  const wheel = (x, z) => { const s = b.sub(); s.group.position.set(x, 0.0, z); const q = s.sub(); q.add('gloss', torus(0.085, 0.028, 7, 18), '#17191d', { rot: [0, 0, PI / 2] }); q.add('metal', cyl(0.06, 0.06, 0.02, 12), '#d8dee6', { rot: [0, 0, PI / 2] }); for (let i = 0; i < 3; i++) q.add('metal', box(0.026, 0.12, 0.016), '#c81e1e', { rot: [i * PI / 3, 0, 0] }); return q; };
  const W = t > 1 ? [wheel(0.62, 0.42), wheel(0.86, 0.42)] : [wheel(0.74, 0.42)];
  for (const e of [-1, 1]) { b.add('matte', horn([[0.79 + e * 0.05, -0.03, 0.4], [0.79 + e * 0.12, -0.02, 0], [0.76 + e * 0.17, 0.03, -0.36], [0.73 + e * 0.18, 0.06, -0.55]], () => 0.018, () => 0.018, 8, 6), '#c08a4a'); b.add('gloss', horn([[0.747 + e * 0.177, 0.05, -0.47], [0.73 + e * 0.18, 0.06, -0.57]], () => 0.026, () => 0.026, 2, 7), '#1c1e24'); b.add('metal', horn([[0.79 + e * 0.13, 0.0, -0.18], [0.78 + e * 0.14, -0.085, -0.22]], () => 0.013, () => 0.013, 2, 5), GUN); }
  // Gạch chất đống: bậc nào cao bậc nấy
  const layers = T4(t, [4], [6, 3], [6, 5, 2], [6, 6, 4, 2]); layers.forEach((n, l) => { for (let i = 0; i < n; i++) { const c = i % 2, rr = Math.floor(i / 2), R0 = Math.ceil(n / 2), z = (rr - (R0 - 1) / 2) * 0.125; b.add(t > 2 && l === 3 ? 'metal' : 'matte', box(0.125, 0.052, 0.1, 0.006), t > 2 && l === 3 ? GOLD : ['#b8401c', '#a03415', '#cc5426'][(i + l) % 3], { rot: [0, (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.08], at: [0.79 + (n > 1 ? (c - 0.5) * 0.14 : 0), 0.03 + l * 0.055, z + (rnd() - 0.5) * 0.015] }); } });
  if (t === 0) { b.add('metal', plate([[0, 0], [0.1, -0.035], [0.1, 0.035]], { y: 0, h: 0.01, bevel: 0 }), STEEL, { rot: [0, 0.7, 0.3], at: [0.78, 0.075, 0.03] }); b.add('matte', cyl(0.012, 0.012, 0.07, 6), WOOD, { rot: [0, 0, PI / 2 + 0.3], at: [0.76, 0.08, 0.03] }); }
  if (t > 2) { // cần cẩu mini treo một viên gạch
    b.add('metal', box(0.05, 0.3, 0.05), '#ffc53d', { at: [0.66, 0.06, -0.5], spin: 0 }); b.add('metal', box(0.44, 0.03, 0.03), '#ffc53d', { rot: [0, 0.35, 0], at: [0.84, 0.215, -0.57] }); for (let i = 0; i < 5; i++) b.add('metal', box(0.012, 0.012, 0.05), '#b8401c', { at: [0.7 + i * 0.075, 0.232, -0.52 - i * 0.027] }); b.add('metal', cyl(0.004, 0.004, 0.1, 4), GUN, { at: [1.0, 0.155, -0.625] }); b.add('glow', box(0.06, 0.05, 0.1), '#7ff0ff', { at: [1.0, 0.085, -0.625], k: 1.2 });
  }
  b.anim((q, st) => { for (const w of W) w.group.rotation.x = q * (1.5 + (st.flash || 0) * 9); });
}

function voi(b, t) {
  const h = foot(b, 3, 'matte', '#4a4238', { r1: 0.82, h: 0.045 }), sk = T4(t, '#7a5a3c', '#7d8088', '#77707c', '#e8e2d8'), dk = T4(t, '#5a3f28', '#5c6068', '#5a5262', '#b8a88c'), iv = '#fff2d0', n = T4(t, 5, 7, 9, 9), k = T4(t, 0.8, 0.9, 1, 1.08);
  // Thân voi chạy ôm cung hai bên, phủ thảm thêu
  b.add('gloss', loft(-h + 0.08, h - 0.08, 26, (u) => oval(0.7, -0.01, 0.12 * (0.62 + 0.38 * sin(PI * u)), 0.12 * (0.62 + 0.38 * sin(PI * u)), 10)), sk);
  for (const s of [-1, 1]) { b.add('gloss', loft(s > 0 ? 0.5 : -1.12, s > 0 ? 1.12 : -0.5, 12, () => [[0.57, -0.02], [0.84, -0.02], [0.835, 0.04], [0.77, 0.125], [0.63, 0.125], [0.575, 0.05]]), T4(t, '#8a5a2c', '#2f5a8a', '#b81c2c', '#7a1ca0')); for (const q of [0.52, 1.1]) b.add('metal', loft(s * q - 0.018, s * q + 0.018, 1, () => [[0.56, -0.03], [0.852, -0.03], [0.845, 0.045], [0.775, 0.135], [0.625, 0.135], [0.565, 0.055]]), b.trim); if (t > 1) for (let i = 0; i < 4; i++) A(b, 'metal', ball(0.022, 7, 5), GOLD, 0.848, s * (0.6 + i * 0.14), -0.02); }
  // Đầu, hai tai quạt, vòi cuộn
  b.add('gloss', ell(0.8, 0.07, 0, 0.17, 0.155, 0.19, 18, 12), sk); for (const s of [-1, 1]) { b.add('gloss', ell(0.76, 0.16, s * 0.075, 0.09, 0.07, 0.08, 10, 7), sk); b.add('gloss', plate([[0, 0], [0.09, 0.05], [0.13, 0.16], [0.07, 0.28], [-0.05, 0.29], [-0.12, 0.17], [-0.07, 0.03]].map(([x, z]) => [x, s * z]), { y: 0, h: 0.022, bevel: 0.008, seg: 1 }), dk, { rot: [s * 0.35, 0, -0.35], at: [0.76, 0.13, s * 0.14], scale: 1 }); b.add('glow', ball(0.02, 7, 5), t > 2 ? '#7ff0ff' : '#ffcf5a', { at: [0.945, 0.115, s * 0.105], k: 1.8 }); }
  b.add('gloss', horn([[0.92, 0.08, 0], [1.03, 0.04, 0], [1.08, -0.05, 0.02], [1.02, -0.1, 0.06], [0.97, -0.07, 0.09]], (u) => 0.062 * (1 - u * 0.62), (u) => 0.058 * (1 - u * 0.62), 12, 9), sk, { to: dk, axis: 'y' });
  // Ngà xoè nan quạt
  const T = [b.sub(), b.sub(), b.sub()]; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, a = u * T4(t, 0.75, 1.0, 1.24, 1.28), s = Math.sign(u) || 1, c = abs(u) < 0.01, L = min(0.37, (c ? 0.19 : 0.36) * k), y = c ? 0.17 : -0.0, r0 = c ? 0.88 : 0.76, g = into(T[abs(u) < 0.3 ? 0 : abs(u) < 0.7 ? 1 : 2], [r0 * cos(a), y, r0 * sin(a)], [0, -a, 0]); g.add('gloss', horn([[0, 0, 0], [L * 0.5, 0.005, s * 0.035], [L * 0.85, 0.05, s * 0.02], [L, 0.11, -s * 0.02]], taper(0.062 * k, 0.004), taper(0.054 * k, 0.004), 8, 8), iv, { to: '#fffdf4', axis: 'x' }); g.add('metal', torus(0.056 * k, 0.011, 5, 12), b.trim, { rot: [0, 0, PI / 2], at: [L * 0.2, 0.002, s * 0.014] }); if (t > 2) g.add('glow', gem(0.022), '#7ff0ff', { at: [L, 0.115, -s * 0.02], k: 2 }); }
  if (t > 1) { b.add('metal', plate([[0, -0.1], [0.12, -0.05], [0.17, 0], [0.12, 0.05], [0, 0.1]], { y: 0, h: 0.014, bevel: 0.004, seg: 1 }), GOLD, { rot: [0, 0, -0.35], at: [0.78, 0.235, 0] }); b.add('glow', gem(0.035), t > 2 ? '#7ff0ff' : '#ff4a2a', { at: [0.86, 0.225, 0], k: 1.8 }); }
  const c = chase(9); b.anim((q, st) => { const m = c(q, st.n == null ? n : min(9, st.n)), f = st.flash || 0; T.forEach((g, i) => { const z = 0.8 + 0.2 * max(0, min(1, m / 3 - i)); g.group.scale.set(z + 0.1 * f, 1, z + 0.1 * f); }); });
}

function ruong(b, t) {
  const TT = T4(t, 0.2, 0.25, 0.27, 0.29);
  const h = foot(b, 3), N = T4(t, 3, 4, 5, 6), soil = '#7a4a22', wave = (r, k, i) => (u) => r + k * sin(u * 9 + i * 1.7) + k * 0.6 * sin(u * 17 + i), rice = T4(t, '#8a9a3a', '#4fae3a', '#f0b52c', '#ffcf3f'), water = T4(t, '#6f8a5a', '#6fd0e8', '#5a9a9a', '#8ff0ff');
  for (let i = 0; i < N; i++) {
    const r1 = mix(1.05, 0.72, N > 1 ? i / (N - 1) : 0), y0 = -0.12 + i * (TT / N), hh = TT / N + 0.004, e = h - 0.03 * i, f = wave(r1, 0.018, i), pts = [], q = [], n = t > 2 ? 20 : 28;
    for (let j = 0; j <= n; j++) { const u = j / n, a = mix(-e, e, u), r = f(u); pts.push([r * cos(a), r * sin(a)]); q.push([(r - 0.018) * cos(a), (r - 0.018) * sin(a)]); }
    for (let j = 6; j >= 0; j--) { const a = mix(-e, e, j / 6); pts.push([0.565 * cos(a), 0.565 * sin(a)]); q.push([0.57 * cos(a), 0.57 * sin(a)]); }
    b.add('matte', plate(pts, { y: y0, h: hh, bevel: 0 }), soil, { to: '#4f7a2a', axis: 'y' }); b.add(t === 0 ? 'matte' : 'gloss', plate(q, { y: y0 + hh, h: 0.006, bevel: 0 }), i % 2 && t > 1 ? rice : water);
    if (t !== 1 || i % 2) { const m = T4(t, 8, 13, 16, 14); for (let j = 0; j < m; j++) { const u = (j + 0.5) / m, a = mix(-e, e, u), r = f(u) - 0.045; A(b, t > 1 ? 'gloss' : 'matte', cone(T4(t, 0.016, 0.026, 0.034, 0.034), T4(t, 0.03, 0.06, 0.085, 0.085), 4), rice, r - 0.01 * t, a, y0 + hh + T4(t, 0.015, 0.03, 0.042, 0.042), { rot: [0, j, 0.12] }); } }
  }
  const top = -0.12 + TT + 0.006;
  if (t) { A(b, 'matte', box(0.1, 0.05, 0.17), WOOD, 0.63, -0.5, top + 0.0); A(b, 'matte', roofGeo(0.13, 0.09, 0.06, 0, 3), '#d8542a', 0.63, -0.5, top + 0.025); }
  if (t > 1) { A(b, 'gloss', ell(0, 0, 0, 0.055, 0.032, 0.04, 8, 6), '#4a4a50', 0.93, 0.4, -0.02); for (const s of [-1, 1]) A(b, 'gloss', horn([[0.05, 0.02, s * 0.015], [0.055, 0.05, s * 0.05], [0.04, 0.075, s * 0.055]], taper(0.01, 0.002), taper(0.01, 0.002), 4, 4), '#d8ccb0', 0.93, 0.4, -0.02); }
  if (t > 2) { const s = b.sub(); for (const [a, r, k] of [[-0.95, 0.98, 1], [0.75, 1.0, 1.15], [0.1, 1.03, 0.9]]) for (const [d, e, q] of [[0, 0, 0.085], [0.11, 0.01, 0.06], [-0.11, 0.006, 0.062]]) A(s, 'gloss', ell(0, 0, 0, q * k, q * 0.6 * k, q * 1.2 * k, 9, 6), '#ffffff', r, a + d, 0.06 + e); A(b, 'glow', ball(0.1, 14, 10), '#ff8a1a', 0.62, 0.42, top - 0.01, { k: 1.4 }); b.anim((q) => { s.group.rotation.y = 0.05 * sin(q * 0.7); }); }
}

function coLoa(b, t) {
  const h = foot(b, 3, 'matte', '#6a5334', { r1: 0.99, h: 0.04 }), W = T4(t, ['#8a5a30'], ['#a8713a', '#8a5a30'], ['#c08a4a', '#a8713a', '#8a5a30'], ['#d8a45a', '#c08a4a', '#a8713a'])
  const wall = (r, y1, a0, a1, c, n) => { b.add('matte', sector(r - 0.032, r + 0.032, a0, a1, { y: -0.085, h: y1 + 0.085, bevel: 0.006, seg: 1, n: 16 }), c, { to: '#e0b878', axis: 'y' }); for (let i = 0; i < n; i++) A(b, 'matte', box(0.066, 0.035, 0.05), '#d8ac68', r, mix(a0, a1, (i + 0.5) / n), y1 + 0.016); };
  const R3 = [0.94, 0.8, 0.67]; W.forEach((c, i) => { wall(R3[i], -0.01 + i * 0.05, i % 2 ? 0.26 : -h + 0.05 + i * 0.05, h - 0.05 - i * 0.05, c, i % 2 ? 6 : 12 - i * 2); if (i % 2) wall(R3[i], -0.01 + i * 0.05, -h + 0.1, -0.26, c, 6); });
  for (const a of T4(t, [0], [-1.3, 1.3], [-1.3, -0.65, 0.65, 1.3], [-1.3, -0.65, 0.65, 1.3])) { A(b, 'matte', cyl(0.06, 0.05, 0.2, 9), '#b07a40', 0.9, a, 0.0); A(b, 'gloss', cone(0.075, 0.07, 9), t > 2 ? '#1f7a5a' : '#a83a1c', 0.9, a, 0.135); if (t > 1) A(b, 'glow', box(0.01, 0.04, 0.02), '#ffcf6a', 0.957, a, 0.03, { k: 1.8 }); }
  // Nỏ thần trên đài giữa thành, mũi hướng ra ngoài
  const s = b.sub(), k = T4(t, 0.7, 0.85, 1.05, 1.3), Y = T4(t, 0.06, 0.09, 0.13, 0.155), x = 0.78, wd = t > 2 ? '#ffd45a' : '#6b3210', mm = t > 2 ? 'metal' : 'gloss';
  b.add('matte', cyl(0.13, 0.11, Y + 0.06, 10), '#9a6a38', { at: [x, (Y - 0.1) / 2, 0] });
  s.add(mm, box(0.34 * k, 0.035, 0.045 * k, 0.008), wd, { at: [x, Y, 0] }); s.add(mm, horn([[x + 0.02, Y + 0.01, -0.3 * k], [x + 0.12 * k, Y + 0.02, -0.17 * k], [x + 0.16 * k, Y + 0.02, 0], [x + 0.12 * k, Y + 0.02, 0.17 * k], [x + 0.02, Y + 0.01, 0.3 * k]], (u) => 0.012 + 0.018 * sin(PI * u), () => 0.016, 14, 6), t > 2 ? '#1fae8a' : '#8a4a1c');
  for (const e of [-1, 1]) s.add('gloss', tube([[x + 0.02, Y + 0.02, e * 0.3 * k], [x - 0.05 * k, Y + 0.028, e * 0.15 * k], [x - 0.12 * k, Y + 0.03, 0]], 0.005, 4, 4), '#fff6e0');
  const n = T4(t, 1, 2, 3, 5); for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 0.036; s.add('metal', cyl(0.006, 0.006, 0.36 * k, 5), '#e8d8b0', { rot: [0, z * 1.6, PI / 2], at: [x + 0.06 * k, Y + 0.032, z] }); s.add(t > 1 ? 'glow' : 'metal', cone(0.016, 0.055, 4), t > 2 ? '#7ff0ff' : t > 1 ? '#ffd87a' : STEEL, { rot: [0, 0, -PI / 2], at: [x + 0.25 * k, Y + 0.032, z * (1 + 0.6)], k: 1.6 }); }
  if (t > 2) s.add('glow', gem(0.035), '#5affc0', { at: [x - 0.14 * k, Y + 0.045, 0], k: 1.9 });
  b.anim((q, st) => { s.group.position.x = -0.05 * (st.flash || 0); });
}

function hoaThach(b, t) {
  const h = foot(b, 3), rnd = seeded(21), bone = T4(t, '#cbb489', '#dcc79c', '#efe0bd', '#fff4da'), dk = T4(t, '#7a5a34', '#6a5238', '#4a4048', '#3a2f4a'), rows = 34;
  // Tảng đá lởm chởm chôn xương, bậc cao thì vỡ thấp dần để lộ xương
  b.add('matte', loft(-h, h, rows, (u) => { const j = () => (rnd() - 0.5) * 0.035, y = T4(t, 0.045, 0.0, -0.03, -0.04); return [[0.57, -0.12], [0.93 + j(), -0.12], [0.96 + j(), -0.06], [0.88 + j(), y + j()], [0.72 + j(), y + 0.02 + j()], [0.575, y + j() * 0.5]]; }, 15), dk, { to: T4(t, '#a88452', '#94785a', '#6a5c6a', '#5a4a70'), axis: 'y' });
  // Xương sống và lồng sườn
  const nr = T4(t, 4, 6, 8, 9), yS = T4(t, 0.06, 0.08, 0.1, 0.11); for (let i = 0; i < nr; i++) { const a = mix(-h + 0.1, 0.42, i / (nr - 1)), k = 0.65 + 0.4 * sin(PI * (i + 1) / (nr + 1)); A(b, 'gloss', ell(0, 0, 0, 0.034, 0.036, 0.045, 7, 5), bone, 0.655, a, yS); A(b, 'gloss', horn([[0, 0.02, 0], [-0.015, 0.07, -0.01], [-0.03, 0.11 * k + 0.02, -0.03]], taper(0.016, 0.004), taper(0.016, 0.004), 3, 5), bone, 0.655, a, yS); A(b, 'gloss', horn([[0.02, 0.0, 0], [0.16 * k, 0.05 * k, 0], [0.31 * k, 0.0, 0.01], [0.35 * k, -0.1, 0.02]], taper(0.022, 0.006), taper(0.02, 0.006), 8, 6), bone, 0.655, a, yS); }
  if (t > 0) A(b, 'gloss', horn([[0, 0, 0], [0.12, 0.05, -0.06], [0.2, -0.02, -0.02]], taper(0.026, 0.006), taper(0.026, 0.006), 5, 6), bone, 0.76, 0.42, 0.06);
  // Sọ bạo chúa quay ra ngoài, chếch về phía đón đòn
  const s = b.sub(), jaw = s.sub(), a = 0.86, S = T4(t, 0.8, 0.95, 1.1, 1.18); s.group.position.set(0.72 * cos(a), T4(t, 0.02, 0.05, 0.06, 0.065), 0.72 * sin(a)); s.group.rotation.y = -a + 0.18; const g = (q) => q.clone().scale(S, S, S);
  s.add('gloss', g(plate([[-0.12, -0.11], [0.0, -0.125], [0.14, -0.085], [0.3, -0.06], [0.33, 0], [0.3, 0.06], [0.14, 0.085], [0.0, 0.125], [-0.12, 0.11]], { y: 0.03, h: 0.07, bevel: 0.025, seg: 2 })), bone); s.add('gloss', g(plate([[-0.1, -0.08], [0.02, -0.09], [0.1, 0], [0.02, 0.09], [-0.1, 0.08]], { y: 0.09, h: 0.045, bevel: 0.018, seg: 1 })), bone);
  for (const e of [-1, 1]) { s.add('matte', g(ell(0.04, 0.085, e * 0.1, 0.045, 0.03, 0.03, 9, 6)), '#160a08'); if (t > 1) s.add('glow', g(ball(0.022, 7, 5).translate(0.055, 0.09, e * 0.118)), t > 2 ? '#7ff0ff' : '#ff6a1a', { k: 2.2 }); s.add('matte', g(ell(0.2, 0.09, e * 0.055, 0.03, 0.018, 0.02, 7, 5)), '#160a08'); for (let i = 0; i < 6; i++) { const x = 0.05 + i * 0.047; s.add('gloss', g(cone(0.016, 0.055 + (i % 2) * 0.02, 5).rotateX(PI).translate(x, 0.01, e * (0.098 - i * 0.011))), '#fffbe8'); } }
  jaw.add('gloss', g(plate([[-0.1, -0.09], [0.1, -0.075], [0.29, -0.045], [0.29, 0.045], [0.1, 0.075], [-0.1, 0.09]], { y: -0.075, h: 0.035, bevel: 0.012, seg: 1 })), bone); for (const e of [-1, 1]) for (let i = 0; i < 5; i++) jaw.add('gloss', g(cone(0.013, 0.05, 5).translate(0.09 + i * 0.045, -0.025, e * (0.064 - i * 0.006))), '#fffbe8');
  if (t > 2) for (const [x, z, r] of [[-0.1, 0, 0.05], [-0.06, 0.075, 0.04], [-0.06, -0.075, 0.04]]) s.add('gloss', gem(r), '#4fd8ff', { scale: [0.6, 1.5, 0.6], rot: [z * 5, 0, 0.5], at: [x, 0.15, z] });
  const c = chase(5); b.anim((q, st) => { const o = c(q, st.out || st.open ? 1 : t > 1 ? 0.45 : 0.1), f = st.flash || 0; jaw.group.rotation.z = -0.28 * o - 0.2 * f + 0.02 * sin(q * 2); });
}

// ═════════════ ÁM
function hinhNhan(b, t) {
  foot(b, 1, 'matte', T4(t, '#4a3a5c', '#4a3a5c', '#5a1c3a', '#3a1450'), { r1: 0.97, h: 0.04 });
  const s = b.sub(); s.group.position.set(0.8, 0.045, 0); s.group.rotation.z = -0.38; // tấm hình nhân ngả ra ngoài, đầu ở phía trong
  const pl = (pts, y, h, c, m = 'gloss') => s.add(m, plate(pts, { y, h, bevel: min(0.005, h * 0.3), seg: 1 }), c), mir = (l) => [...l, ...[...l].reverse().map(([x, z]) => [x, -z])];
  const robe = T4(t, '#f7f1e2', '#f2e6cc', '#c81e2c', '#7a1ca0'), W = T4(t, 0.24, 0.29, 0.38, 0.4);
  pl(mir([[0.26, 0.05], [0.25, T4(t, 0.09, 0.12, 0.19, 0.21)], [0.02, T4(t, 0.075, 0.09, 0.12, 0.13)], [0.06, W], [-0.05, W + 0.01], [-0.09, 0.08], [-0.1, 0.03]]), 0, 0.022, robe);
  if (t < 2) for (const e of [-1, 1]) { pl([[0.24, e * 0.03], [0.24, e * 0.1], [0.34, e * 0.1], [0.34, e * 0.04]], 0, 0.02, robe); }
  for (const e of [-1, 1]) { pl(ngon(8, 0.034, 0, 0.0, e * (W + 0.02)), 0, 0.02, '#fbe3cf'); if (t > 1) { pl([[0.055, e * (W - 0.03)], [0.06, e * W], [-0.05, e * (W + 0.01)], [-0.055, e * (W - 0.02)]], 0.02, 0.008, GOLD, 'metal'); } }
  // Đầu tròn, tóc đen, má hồng, miệng chấm đỏ
  pl(ngon(18, 0.115, 0, -0.18, 0), 0.004, 0.03, '#fff6ea'); pl([...Array.from({ length: 11 }, (_, i) => { const a = PI / 2 + i / 10 * PI; return [-0.18 + 0.122 * cos(a), 0.122 * sin(a)]; }), [-0.2, -0.05], [-0.215, 0.05]], 0.02, 0.022, INK);
  for (const e of [-1, 1]) { s.add('gloss', cyl(0.024, 0.024, 0.008, 10), '#ff5a6a', { at: [-0.125, 0.036, e * 0.066] }); s.add('gloss', box(0.012, 0.008, 0.036), INK, { at: [-0.165, 0.037, e * 0.045] }); } s.add('gloss', cyl(0.014, 0.014, 0.008, 8), '#d81e2c', { at: [-0.095, 0.036, 0] });
  // Bùa vàng nét đỏ
  if (t) { pl([[-0.04, -0.035], [0.17, -0.035], [0.17, 0.035], [-0.04, 0.035]], 0.022, 0.008, '#ffd23f'); for (let i = 0; i < 4; i++) s.add('glow', box(0.012, 0.004, 0.045 - (i % 2) * 0.02), '#ff2a2a', { at: [-0.01 + i * 0.045, 0.032, 0], k: 1.3 }); s.add('glow', box(0.14, 0.004, 0.008), '#ff2a2a', { at: [0.06, 0.032, 0], k: 1.3 }); }
  if (t === 1) pl(mir([[0.18, 0.105], [0.22, 0.11]]), 0.02, 0.01, '#d81e2c');
  if (t > 1) { pl(mir([[0.225, 0.19], [0.25, T4(t, 0, 0, 0.19, 0.21)]]), 0.02, 0.008, GOLD, 'metal'); }
  if (t > 2) { // mũ cánh chuồn và lọng
    s.add('gloss', box(0.07, 0.06, 0.17, 0.01), INK, { at: [-0.285, 0.035, 0] }); s.add('gloss', box(0.05, 0.05, 0.1, 0.01), INK, { at: [-0.33, 0.05, 0] }); for (const e of [-1, 1]) pl(ngon(12, 1).map(([x, z]) => [-0.285 + x * 0.035, e * 0.185 + z * 0.1]), 0.03, 0.012, GOLD, 'metal'); s.add('glow', gem(0.022), '#ff4a4a', { at: [-0.255, 0.07, 0], k: 1.8 });
    b.add('gloss', cone(0.17, 0.075, 12), '#ffcf3f', { at: [0.72, 0.19, -0.3] }); b.add('metal', cyl(0.009, 0.009, 0.28, 5), GOLD, { at: [0.72, 0.05, -0.3] }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.add('gloss', box(0.012, 0.05, 0.03), '#c81e2c', { rot: [0, -a, 0], at: [0.72 + cos(a) * 0.165, 0.135, -0.3 + sin(a) * 0.165] }); }
  }
  if (t > 1) for (const a of [-0.4, 0.4]) candle(b, 1.0, a, -0.08, 0.06);
  b.anim((q, st) => { const u = st.n || 0; s.group.scale.set(1, 1, 1 + 0.03 * sin(q * 3)); s.group.rotation.x = u ? 0.5 : 0.04 * sin(q * 2.2); s.group.position.y = u ? -0.03 : 0.045; });
}

function bupBe(b, t) {
  foot(b, 1, 'matte', '#2e2440', { r1: 0.96, h: 0.045 }); const c = T4(t, '#b98a5a', '#c99a68', '#8a5aa8', '#5a2a86'), d = T4(t, '#8f6538', '#9c7040', '#5e3a7a', '#3a1660'), k = T4(t, 0.86, 1, 1.04, 1.08), s = b.sub(); s.group.position.set(0.8, -0.03, 0); s.group.scale.setScalar(k);
  s.add('matte', ell(0.02, 0.045, 0, 0.13, 0.085, 0.115, 12, 8), c); s.add('matte', ell(-0.13, 0.1, 0, 0.125, 0.11, 0.135, 14, 10), c, { to: d, axis: 'y' });
  for (const e of [-1, 1]) { s.add('matte', horn([[-0.02, 0.05, e * 0.08], [0.02, 0.06, e * 0.2], [0.0, 0.05, e * 0.3]], (u) => 0.042 + 0.012 * u, (u) => 0.036 + 0.01 * u, 5, 7), c); s.add('matte', horn([[0.1, 0.02, e * 0.05], [0.2, 0.01, e * 0.09], [0.27, 0.02, e * 0.12]], (u) => 0.045 + 0.012 * u, (u) => 0.038 + 0.01 * u, 5, 7), c); s.add('gloss', torus(0.046, 0.007, 4, 9), '#d81e2c', { rot: [PI / 2, 0, 0], at: [0.015, 0.058, e * 0.2] }); }
  // Mắt nút áo và mắt chữ X
  s.add('gloss', cyl(0.036, 0.036, 0.014, 12), t > 2 ? '#ff3a5a' : '#1c1622', { rot: [0, 0, -0.75], at: [-0.045, 0.18, 0.058] }); for (const q of [-1, 1]) s.add('matte', ball(0.007, 5, 4), '#f6ead0', { at: [-0.038 + q * 0.008, 0.19 - q * 0.007, 0.058] });
  if (t) { s.add('gloss', cyl(0.03, 0.03, 0.014, 12), '#e8c04a', { rot: [0, 0, -0.75], at: [-0.045, 0.18, -0.058] }); } else for (const q of [-1, 1]) s.add('matte', box(0.055, 0.01, 0.012), '#1c1622', { rot: [0, q * 0.8, -0.75], at: [-0.042, 0.183, -0.058] });
  for (let i = 0; i < 5; i++) s.add('matte', box(0.024, 0.01, 0.007), '#1c1622', { rot: [0, 0, -1.2], at: [-0.008, 0.118, (i - 2) * 0.024] });
  for (let i = 0; i < 4; i++) s.add('gloss', box(0.01, 0.008, 0.045), '#d81e2c', { at: [-0.03 + i * 0.035, 0.132 - i * i * 0.003, 0], rot: [0, 0.3, 0] });
  if (t > 1) { s.add('gloss', box(0.13, 0.008, 0.075), '#ffd23f', { rot: [0, 0.15, -0.12], at: [0.06, 0.136, 0] }); s.add('glow', box(0.1, 0.006, 0.014), '#ff2a2a', { rot: [0, 0.15, -0.12], at: [0.06, 0.142, 0], k: 1.4 }); for (const q of [-0.025, 0.02]) s.add('glow', box(0.012, 0.006, 0.05), '#ff2a2a', { rot: [0, 0.15, -0.12], at: [0.06 + q, 0.143, 0], k: 1.4 }); }
  // Kim đầu tròn cắm tua tủa: số kim theo bậc
  const pins = [[0.03, 0.12, 0.05, 0.3, 0.5], [-0.17, 0.2, 0.05, -0.4, 0.4], [0.05, 0.11, -0.06, 0.4, -0.7], [-0.15, 0.19, -0.08, -0.4, -0.8], [0.1, 0.1, 0.06, 0.9, 0.6], [-0.22, 0.15, 0, -0.9, 0], [0.0, 0.08, 0.24, 0.2, 1.1], [0.0, 0.08, -0.24, 0.2, -1.1], [0.22, 0.04, 0.1, 1.2, 0.5], [0.22, 0.04, -0.1, 1.2, -0.5], [-0.1, 0.2, 0.0, 0.1, 0.1], [0.0, 0.13, 0.0, 0.2, 0]], n = T4(t, 3, 5, 8, 12);
  for (let i = 0; i < n; i++) { const [x, y, z, a, e] = pins[i], L = T4(t, 0.09, 0.095, 0.1, 0.1), v = new THREE.Vector3(a, 0.8, e).normalize(), q = [x + v.x * L, y + v.y * L, z + v.z * L]; s.add('metal', horn([[x, y, z], [x + v.x * L / 2, y + v.y * L / 2, z + v.z * L / 2], q], () => 0.0055, () => 0.0055, 1, 4), '#e8eef6'); s.add(t > 2 ? 'glow' : 'gloss', ball(0.024, 8, 6), t > 2 ? (i % 2 ? '#ff4ad0' : AM) : ['#ff3a3a', '#3aa0ff', '#ffd23f'][i % 3], { at: q, k: 1.7 }); }
  b.anim((q, st) => { s.group.rotation.x = 0.05 * sin(q * 2.4) + 0.25 * (st.flash || 0); });
}

function qua(b, t) {
  foot(b, 1, 'matte', '#3a2c4c', { r1: 0.76, h: 0.04 }); const bk = '#231c34', bh = T4(t, '#4a4468', '#4a4468', '#5a4a8a', '#7a4ad0'), beak = T4(t, '#8a8f9a', '#8a8f9a', '#ffc53d', '#ffd45a');
  for (const x of [0, 1]) b.add('matte', horn([[0.6 + x * 0.05, -0.06, -0.3], [0.66, -0.05, 0], [0.62 + x * 0.05, -0.06, 0.3]], () => 0.022, () => 0.02, 6, 6), WOOD); // cành khô
  b.add('gloss', horn([[0.6, 0.0, 0], [0.74, 0.03, 0], [0.88, 0.08, 0], [0.95, 0.12, 0]], (u) => 0.05 + 0.05 * sin(PI * u * 0.9), (u) => 0.045 + 0.045 * sin(PI * u * 0.9), 8, 9), bk);
  b.add('gloss', ell(0.94, 0.13, 0, 0.082, 0.075, 0.074, 12, 9), bk); b.add('metal', horn([[0.99, 0.13, 0], [1.07, 0.115, 0], [1.14, 0.06, 0]], taper(0.034), taper(0.034), 6, 7), beak); b.add('metal', horn([[0.98, 0.1, 0], [1.05, 0.08, 0], [1.1, 0.045, 0]], taper(0.022), taper(0.016), 4, 6), beak);
  for (const e of [-1, 1]) b.add('glow', ball(0.017, 7, 5), t > 2 ? '#e07aff' : '#ff3a2a', { at: [0.975, 0.16, e * 0.05], k: 2.2 }); if (t > 2) b.add('glow', ell(0.985, 0.198, 0, 0.02, 0.012, 0.012, 7, 5), '#ffe27a', { k: 2.2 });
  if (t) b.add('gloss', torus(0.077, 0.02, 6, 14), t > 1 ? '#ffc53d' : '#e8e4f0', { rot: [0, 0, PI / 2 - 0.5], at: [0.875, 0.09, 0] });
  for (let i = 0; i < 3 + t; i++) { const f = (i / (2 + t) - 0.5) * 0.9; b.add('gloss', plate([[0, -0.02], [-0.0, 0.02], [-0.12, 0.028], [-0.15, 0], [-0.12, -0.028]], { y: 0, h: 0.01, bevel: 0.003, seg: 1 }), i % 2 ? bh : bk, { rot: [0, f, 0], at: [0.62, 0.02 + i * 0.003, 0] }); }
  // Cánh: mỗi bậc thêm lông ống và thêm một lớp phủ
  const w = []; for (const e of [-1, 1]) {
    const g = b.sub(); w.push([g, e]); g.group.position.set(0.77, 0.075, e * 0.06); const n = T4(t, 4, 5, 6, 7), L = T4(t, 0.27, 0.32, 0.37, 0.4);
    for (let l = 0; l < T4(t, 1, 1, 2, 2) + 1; l++) for (let i = 0; i < n - l; i++) { const u = i / (n - 1), a = mix(1.35, -0.55, u), q = L * (l ? 0.62 - l * 0.12 : 1) * (0.72 + 0.4 * sin(PI * (0.25 + u * 0.6))); g.add('gloss', plate([[-0.028, 0], [-0.036, q * 0.7], [-0.012, q], [0.012, q * 0.95], [0.03, q * 0.65], [0.026, 0]].map(([x, z]) => [x, e * z]), { y: 0, h: 0.011, bevel: 0.003, seg: 1 }), l ? (l === T4(t, 1, 1, 2, 2) ? T4(t, bh, '#8a9ad0', '#ffb82a', AM) : bh) : bk, { rot: [0, e * (a - 0.35), 0], at: [0.05 - u * 0.12, l * 0.014 - i * 0.002, e * u * 0.05] }); }
  }
  b.anim((q, st) => { const f = 0.12 * sin(q * 3) + 0.6 * (st.flash || 0); for (const [g, e] of w) g.group.rotation.x = -e * (0.18 + f); });
}

/** Viên xí ngầu vát cạnh với đủ sáu mặt chấm. */
function die(s, r, col, pip, k, m = 'gloss') {
  s.add(m, box(r * 2, r * 2, r * 2, r * 0.28), col); const q = r * 0.5, F = [[1, [0, 1, 0], [[0, 0]]], [6, [0, -1, 0], []], [2, [1, 0, 0], [[-q, -q], [q, q]]], [5, [-1, 0, 0], [[0, 0]]], [3, [0, 0, 1], [[-q, -q], [0, 0], [q, q]]], [4, [0, 0, -1], [[-q, -q], [q, q], [-q, q], [q, -q]]]];
  F[0][2] = [[-q, -q], [-q, 0], [-q, q], [q, -q], [q, 0], [q, q]];
  for (const [, n, l] of F) for (const [u, v] of l) { const p = n[1] ? [u, n[1] * r, v] : n[0] ? [n[0] * r, u, v] : [u, v, n[2] * r]; s.add('glow', ell(0, 0, 0, n[0] ? 0.006 : r * 0.17, n[1] ? 0.006 : r * 0.17, n[2] ? 0.006 : r * 0.17, 7, 5), pip, { at: p, k }); }
}
function xiNgau(b, t) {
  foot(b, 1, 'matte', '#1f5a3a', { r1: 0.97, h: 0.04 }); b.add('metal', sector(0.94, 0.975, -0.47, 0.47, { y: -0.12, h: 0.055, bevel: 0.008, seg: 1, n: 7 }), b.trim);
  const L = [[[0.77, 0.045, 0, 0.115, 0.5]], [[0.74, 0.03, -0.17, 0.112, 0.45], [0.84, 0.02, 0.17, 0.1, -0.35]], [[0.68, 0.025, -0.19, 0.103, 0.45], [0.88, 0.02, -0.02, 0.1, -0.3], [0.7, 0.025, 0.2, 0.1, 0.8]], [[0.93, 0.02, -0.25, 0.098, 0.45], [0.98, 0.015, 0.02, 0.096, -0.3], [0.9, 0.02, 0.28, 0.098, 0.8]]][t], S = [];
  const C = T4(t, [['#f4f0e6', '#d81e2c']], [['#f4f0e6', '#d81e2c'], ['#2a1440', AM]], [['#f4f0e6', '#d81e2c'], ['#2a1440', AM], ['#ffc53d', '#7a1010']], [['#2a1440', AMH], ['#ffc53d', '#d81e2c'], ['#2a1440', AMH]]);
  L.forEach(([x, y, z, r, yaw], i) => { const s = S[i ? 1 : 0] ||= b.sub(); die(into(s, [x, y, z], [t === 0 ? 0.3 : 0, yaw, t === 0 ? 0.25 : 0]), r, C[i][0], C[i][1], C[i][1] === AM || C[i][1] === AMH ? 2 : 1, C[i][0] === '#ffc53d' ? 'metal' : 'gloss'); });
  if (t > 2) { // bát sứ nghiêng, vừa mở ra
    const bowl = lathe([[0.07, 0], [0.08, 0], [0.1, 0.02], [0.17, 0.07], [0.2, 0.14], [0.188, 0.14], [0.155, 0.075], [0.09, 0.035], [0.001, 0.03]].reverse(), 22), o = { rot: [0, 0, -2.55], at: [0.7, 0.155, 0] }; b.add('gloss', bowl, '#f6f8fb', { ...o }); for (const [R0, y] of [[0.176, 0.075], [0.204, 0.13]]) b.add('gloss', torus(R0, 0.008, 4, 22).translate(0, y, 0), '#1c4ad0', o); b.add('glow', torus(0.2, 0.01, 4, 22).translate(0, 0.142, 0), AMH, { ...o, k: 1.7 });
  }
  b.anim((q, st) => { const f = st.flash || 0; S.forEach((s, i) => { s.group.position.y = 0.1 * f * abs(sin(q * 11 + i)); s.group.rotation.y = 0.12 * f * sin(q * 23 + i); }); });
}

function meo(b, t) {
  foot(b, 1, 'matte', '#3a2c4c', { r1: 0.93, h: 0.04 }); const bk = '#1d1728', hi = '#4a3a6a', ey = T4(t, '#ffe04a', '#4affb0', '#4affb0', '#ff9aff'), S = T4(t, 0.86, 1, 1.02, 1.04), s = b.sub(); s.group.position.set(0.77, -0.03, 0); s.group.scale.setScalar(S);
  if (t) { b.add('matte', plate(ngon(20, 1).map(([x, z]) => [0.77 + x * 0.2, z * 0.34]), { y: -0.085, h: 0.05, bevel: 0.022, seg: 2 }), T4(t, 0, '#a02a5a', '#c81e2c', '#7a1ca0')); if (t > 1) for (const [x, z] of [[0.63, -0.24], [0.63, 0.24], [0.91, -0.24], [0.91, 0.24]]) b.add('metal', ball(0.026, 7, 5), GOLD, { at: [x, -0.05, z] }); }
  // Lưng cong vồng, đầu quay về phía đón đòn
  s.add('gloss', horn([[0.0, 0.0, -0.25], [-0.02, 0.12, -0.13], [0, 0.135, 0.02], [0.03, 0.06, 0.16]], (u) => 0.055 + 0.045 * sin(PI * u), (u) => 0.055 + 0.03 * sin(PI * u), 12, 10), bk, { to: hi, axis: 'y' });
  for (const [z, x] of [[-0.19, 0.06], [-0.2, -0.07], [0.13, 0.08], [0.12, -0.05]]) s.add('gloss', horn([[x * 0.6, 0.05, z], [x, -0.02, z + 0.01], [x * 1.2, -0.055, z + 0.035]], () => 0.03, () => 0.028, 5, 6), bk);
  s.add('gloss', ell(0.06, 0.11, 0.23, 0.092, 0.08, 0.088, 14, 10), bk, { to: hi, axis: 'y' });
  for (const e of [-1, 1]) { s.add('gloss', cone(0.036, 0.085, 4), bk, { rot: [0.1, 0.8, -0.1 + e * 0.12], at: [0.045 + e * 0.052, 0.2, 0.22 - e * 0.015] }); s.add('gloss', cone(0.02, 0.05, 4), '#c84a8a', { rot: [0.1, 0.8, 0], at: [0.06 + e * 0.05, 0.193, 0.235 - e * 0.015] }); s.add('glow', ell(0, 0, 0, 0.02, 0.017, 0.014, 8, 6), ey, { at: [0.115 + e * 0.01 - 0.012 + e * 0.024, 0.128, 0.29 - e * 0.028], k: 2 }); s.add('matte', box(0.05, 0.004, 0.004), '#ffffff', { rot: [0, e * 0.6 - 0.5, 0], at: [0.14 + e * 0.03, 0.09, 0.3 - e * 0.05] }); }
  s.add('gloss', ball(0.012, 6, 4), '#ff7ab0', { at: [0.125, 0.105, 0.302] });
  if (t > 1) { s.add('metal', torus(0.066, 0.013, 6, 14), GOLD, { rot: [PI / 2 - 0.5, 0, 0.2], at: [0.045, 0.07, 0.16] }); s.add('metal', ball(0.03, 9, 7), GOLD, { at: [0.12, 0.045, 0.19] }); }
  const T = []; for (let i = 0; i < T4(t, 1, 1, 3, 5); i++) { const f = t > 1 ? (i - (t > 2 ? 2 : 1)) * 0.42 : 0, g = T[0] || s.sub(); g.group.position.set(-0.01, 0.02, -0.24); const X = (r, y) => [sin(f) * r + (t > 1 ? 0 : 0.02), y, -cos(f) * r]; g.add('gloss', horn([[0, 0, 0], X(0.1, 0.05), X(0.14, 0.14), X(0.09, 0.21), X(0.13, 0.235)], (u) => 0.024 + (t > 2 ? 0.014 * sin(PI * u) : 0), (u) => 0.024 + (t > 2 ? 0.014 * sin(PI * u) : 0), 10, 6), bk, { to: t > 2 ? '#7a3ad0' : t > 1 ? '#e0a52a' : hi, axis: 'y' }); if (t > 2) g.add('glow', flameGeo(0.026, 0.06, 6), AMH, { at: X(0.13, 0.205), k: 1.8 }); T[0] = g; }
  b.anim((q, st) => { T.forEach((g, i) => { g.group.rotation.y = 0.16 * sin(q * 2.4 + i * 0.9); }); s.group.position.y = -0.03 + 0.05 * (st.flash || 0); });
}

function phaoThi(b, t) {
  foot(b, 1, 'matte', '#7a5232', { r1: 0.96, h: 0.045 }); const rnd = seeded(9);
  const strip = (r, dep, n, hh, y, a0, a1, cover, jit = 0) => { // giấy gấp zíc zắc chạy dọc cung, mỗi mặt có chữ
    const pt = (i, x) => { const a = mix(a0, a1, i / n); return P(r + x, a, y + (i % 2 ? hh : 0) + (jit ? (rnd() - 0.5) * jit : 0)); }, rows = []; for (let i = 0; i <= n; i++) rows.push([pt(i, -dep), pt(i, dep)]);
    const o = [], u = []; for (let i = 0; i < n; i++) { const [a, c] = rows[i], [d, e] = rows[i + 1]; quad(o, a, d, e, c); quad(u, c, e, d, a); } b.add('gloss', geoOf(o, 0), '#fdf8ea'); b.add('gloss', geoOf(u, 0), '#d8cdb0');
    for (let i = 0; i < n; i++) for (let l = 0; l < 4; l++) { const [a, c] = rows[i], [d, e] = rows[i + 1], f = 0.24 + l * 0.17, L = 0.14 + rnd() * 0.3, q = (u1, v) => [0, 1, 2].map((k) => mix(mix(a[k], c[k], v), mix(d[k], e[k], v), u1)), nn = (p) => [p[0], p[1] + 0.005, p[2]]; const z = []; quad(z, nn(q(f, L * 0.6)), nn(q(f + 0.07, L * 0.6)), nn(q(f + 0.07, 1 - L * 0.4)), nn(q(f, 1 - L * 0.4))); b.add(t > 2 ? 'glow' : 'matte', geoOf(z, 0), t > 2 ? '#8a2aff' : l === 0 ? '#d81e2c' : '#1c2a7a', { k: 1.1 }); }
    if (cover) for (const [i, s] of [[0, -1], [n, 1]]) { const a = mix(a0, a1, i / n) + s * 0.012; b.add('metal', box(dep * 2.1, hh * 1.1, 0.014, 0.004), GOLD, { at: [r, y + hh * 0.5, 0], spin: a }); }
  };
  if (t === 0) { strip(0.76, 0.13, 5, 0.07, -0.055, -0.36, 0.36, 0, 0.012); b.add('gloss', ball(0.05, 6, 4), '#fdf8ea', { at: [0.95, -0.04, 0.26] }); }
  if (t === 1) strip(0.77, 0.165, 7, 0.17, -0.06, -0.42, 0.42);
  if (t === 2) strip(0.76, 0.17, 9, 0.21, -0.065, -0.4, 0.4, 1);
  if (t === 3) { strip(0.68, 0.11, 9, 0.24, -0.05, -0.42, 0.42, 1); strip(0.93, 0.09, 9, 0.12, -0.07, -0.42, 0.42, 1); }
  if (t > 1) { const z = t > 2 ? -0.2 : 0.0; b.add('gloss', cyl(0.017, 0.017, 0.36, 8), '#1c4ad0', { rot: [PI / 2, 0, 0], at: [1.02, -0.045, z] }); b.add('metal', cone(0.017, 0.05, 8), STEEL, { rot: [PI / 2, 0, 0], at: [1.02, -0.045, z + 0.2] }); b.add('gloss', cyl(0.021, 0.021, 0.1, 8), '#d81e2c', { rot: [PI / 2, 0, 0], at: [1.02, -0.045, z - 0.17] }); }
  if (t > 2) { const s = b.sub(); s.add('metal', torus(0.11, 0.017, 7, 24), GOLD); s.add('glass', cyl(0.1, 0.1, 0.014, 20), '#c8a0ff'); s.add('metal', cyl(0.018, 0.022, 0.16, 8), '#8a2be0', { rot: [0, 0, PI / 2], at: [0.19, 0, 0] }); s.group.position.set(0.86, 0.185, 0.15); s.group.rotation.set(0.1, -0.6, -0.25); b.anim((q) => { s.group.position.z = 0.16 * sin(q * 1.4); }); }
}

function tienAmPhu(b, t) {
  foot(b, 1, 'matte', '#2c1f3c', { r1: 0.93, h: 0.045 }); const notes = ['#3fae8a', '#e06a9a', '#5a8ae0', '#e8a23a'];
  const note = (x, y, z, yaw, c, tilt = 0, L = 0.36, W = 0.17) => { const o = { rot: [0, yaw, tilt], at: [x, y, z] }, f = (g) => g; b.add('gloss', f(box(L, 0.008, W)), c, o); b.add('gloss', f(box(L * 0.88, 0.01, W * 0.76)), '#fff3d0', o); b.add('gloss', f(cyl(W * 0.27, W * 0.27, 0.013, 12)), c, o); b.add('gloss', f(box(W * 0.2, 0.012, W * 0.2)).translate(L * 0.32, 0, 0), '#d81e2c', o); b.add('glow', f(ell(0, 0.006, 0, W * 0.12, 0.004, W * 0.12, 8, 4)), AM, { ...o, k: 1.8 }); };
  const fan = (n, spread, r, y, k = 1) => { for (let i = 0; i < n; i++) { const f = n > 1 ? (i / (n - 1) - 0.5) * spread : 0; note(0.6 + cos(f) * r, y + i * 0.011, sin(f) * r * 1.35, -f * 1.15, notes[i % 4], -0.06, 0.38 * k, 0.17 * k); } };
  const ingot = (x, y, z, yaw, k) => { const o = { rot: [0, yaw, 0], at: [x, y, z], scale: 1 }; b.add('metal', loft(-0.9, 0.9, 10, (u) => { const w = 0.045 * k, e = abs(u * 2 - 1) ** 3 * 0.05 * k; return [[0.1 * k - w * 0.7, 0], [0.1 * k + w * 0.7, 0], [0.1 * k + w, 0.045 * k + e], [0.1 * k - w, 0.045 * k + e]]; }).translate(-0.1 * k, 0, 0), GOLD, o); b.add('metal', ell(0, 0.045 * k, 0, 0.034 * k, 0.034 * k, 0.045 * k, 9, 6), '#ffe08a', o); };
  if (t === 0) fan(2, 0.5, 0.18, -0.065);
  if (t === 1) { fan(5, 1.5, 0.22, -0.065); b.add('gloss', box(0.05, 0.075, 0.2, 0.008), '#d81e2c', { at: [0.62, -0.03, 0] }); }
  if (t === 2) { for (const [z, n] of [[-0.21, 5], [0.0, 7], [0.21, 5]]) { for (let i = 0; i < n; i++) note(0.72, -0.062 + i * 0.017, z, (i % 2) * 0.06, notes[(i + (z > 0 ? 1 : 0)) % 2 * 2 + (z ? 1 : 0)], 0, 0.3, 0.17); b.add('gloss', box(0.05, n * 0.017 + 0.01, 0.176), '#d81e2c', { at: [0.72, -0.07 + n * 0.0085, z] }); } for (const [x, y, z, w] of [[0.97, -0.07, -0.2, 0.2], [0.99, -0.07, 0, 0], [0.97, -0.07, 0.2, -0.2]]) ingot(x, y, z, w, 1); }
  if (t === 3) { // két địa phủ: cửa mở có đầu lâu, vàng và tiền tràn ra
    b.add('metal', box(0.24, 0.27, 0.36, 0.02), '#5a3a8a', { at: [0.68, 0.05, 0] }); b.add('metal', box(0.012, 0.22, 0.3), GOLD, { at: [0.803, 0.05, 0] }); b.add('metal', box(0.02, 0.19, 0.27, 0.006), '#2c1450', { at: [0.806, 0.05, 0] });
    b.add('gloss', ell(0.822, 0.075, 0, 0.03, 0.062, 0.062, 12, 9), '#f4efe0'); b.add('gloss', box(0.03, 0.035, 0.066, 0.006), '#f4efe0', { at: [0.822, 0.012, 0] }); for (const e of [-1, 1]) b.add('glow', ball(0.017, 7, 5), AMH, { at: [0.846, 0.07, e * 0.025], k: 2.4 }); for (let i = 0; i < 3; i++) b.add('matte', box(0.006, 0.026, 0.006), '#2c1450', { at: [0.839, 0.008, (i - 1) * 0.018] });
    for (const [x, y, z, w, k] of [[0.95, -0.075, -0.24, 0.3, 1.1], [1.0, -0.075, 0.0, 0, 1.1], [0.95, -0.075, 0.24, -0.3, 1.1], [0.95, -0.005, -0.12, 0.2, 1], [0.95, -0.005, 0.12, -0.2, 1]]) ingot(x, y, z, w, k); for (const e of [-1, 1]) for (let i = 0; i < 3; i++) note(0.7, -0.065 + i * 0.05, e * 0.31, e * (0.1 + i * 0.12), notes[i], 0, 0.28, 0.14); ingot(0.68, 0.185, 0, 0, 1.15);
  }
}

function loHoaVang(b, t) {
  foot(b, 2, 'matte', '#4a3444', { r1: 0.98, h: 0.035 }); const br = T4(t, '#8a3a24', '#a02c1c', '#8a1f2c', '#3a1a5a'), tile = T4(t, 0, '#3a4a5a', '#c88a1c', '#7a2ad0');
  A(b, 'matte', box(0.36, 0.05, T4(t, 0.4, 0.46, 0.54, 0.54), 0.01), '#9a9484', 0.77, 0, -0.06); const w = T4(t, 0.3, 0.34, 0.4, 0.4), H0 = T4(t, 0.2, 0.19, 0.16, 0.15);
  if (t === 0) { b.add('matte', cyl(0.16, 0.14, H0, 14), br, { at: [0.76, -0.035 + H0 / 2, 0] }); for (const y of [0.02, 0.1]) b.add('metal', torus(0.156, 0.01, 4, 18), GUN, { at: [0.76, y, 0] }); b.add('glow', cyl(0.115, 0.115, 0.008, 14), '#b83aff', { at: [0.76, 0.168, 0], k: 1.6 }); b.add('matte', torus(0.13, 0.02, 5, 18), '#6a2c1c', { at: [0.76, 0.165, 0] }); }
  else A(b, 'matte', box(0.26, H0, w, 0.008), br, 0.76, 0, -0.035 + H0 / 2);
  // Cửa vòm rực lửa
  const fx0 = t === 0 ? 0.915 : 0.895, door = (z, k) => { const pts = []; for (let i = 0; i <= 8; i++) { const a = PI - i / 8 * PI; pts.push([cos(a) * 0.055 * k, 0.05 * k + sin(a) * 0.05 * k]); } const g = plate([[-0.055 * k, 0], ...pts, [0.055 * k, 0]], { y: 0, h: 0.012, bevel: 0 }).rotateX(-PI / 2).rotateY(PI / 2); b.add('glow', g, '#ff7a3a', { at: [fx0 + 0.006, -0.025, z], to: '#c03aff', axis: 'y', k: 2 }); b.add('metal', tube([[0, 0, -0.066 * k], [0, 0.06 * k, -0.062 * k], [0, 0.115 * k, 0], [0, 0.06 * k, 0.062 * k], [0, 0, 0.066 * k]], 0.011, 10, 5), b.trim, { at: [fx0 + 0.006, -0.025, z] }); };
  if (t < 2) door(0, 1.3); else for (const z of [-0.12, 0, 0.12]) door(z, z ? 0.85 : 1.15);
  const top = -0.035 + H0; let peak = 0.17;
  if (t === 1) { roof(b, 0.76, 0, top, 0.24, 0.2, 0.08, tile, b.trim); peak = top + 0.08; }
  if (t >= 2) { roof(b, 0.76, 0, top, 0.28, 0.2, 0.05, tile, GOLD); A(b, 'matte', box(0.16, 0.05, 0.24), br, 0.74, 0, top + 0.055); A(b, 'glow', box(0.006, 0.026, 0.2), '#ff9a4a', 0.823, 0, top + 0.058, { k: 1.7 }); roof(b, 0.74, 0, top + 0.07, 0.18, 0.14, 0.045, tile, t > 2 ? '#7ff0ff' : GOLD); peak = top + 0.12; }
  // Giấy vàng mã rải quanh, hai bình hương, rồi hai cột rồng lửa
  for (let i = 0; i < 4 + t * 2; i++) b.add('gloss', box(0.07, 0.006, 0.05), i % 2 ? '#ffd23f' : '#e8453a', { rot: [0, i * 1.3, 0], at: [1.0 - (i % 3) * 0.05, -0.08, (i / (3 + t * 2) - 0.5) * 0.7] });
  for (const e of [-1, 1]) { const a = e * 0.62; if (t < 3) { A(b, 'gloss', lathe([[0.001, 0], [0.05, 0], [0.075, 0.04], [0.055, 0.08], [0.065, 0.09], [0.001, 0.088]], 12), T4(t, '#8a5a2c', '#3f6ab0', GOLD, GOLD), 0.78, a, -0.085); for (let i = 0; i < 3; i++) { A(b, 'matte', cyl(0.004, 0.004, 0.1, 4), '#c81e2c', 0.78 + (i - 1) * 0.02, a, 0.05); A(b, 'glow', ball(0.008, 5, 4), '#ff7a3a', 0.78 + (i - 1) * 0.02, a, 0.102, { k: 2.2 }); } } else { A(b, 'metal', cyl(0.045, 0.04, 0.2, 9), GOLD, 0.78, a, 0.01); A(b, 'glow', flameGeo(0.07, 0.13, 8), '#c04aff', 0.78, a, 0.105, { k: 1.8, to: '#ffb0ff', axis: 'y' }); } }
  const s = b.sub(); s.group.position.set(t === 0 ? 0.76 : 0.74, peak, 0); for (let i = 0; i < 3 + t; i++) { const a = i / (3 + t) * TAU, q = t === 0 ? 0.05 : 0.03; s.add('glow', flameGeo(0.032 + 0.004 * t, 0.045 + (i % 2) * 0.02, 6), i % 2 ? '#ff8a4a' : '#c04aff', { at: [cos(a) * q, 0, sin(a) * q * 2], k: 1.8 }); }
  b.anim((q, st) => { s.group.scale.set(1, 0.8 + 0.25 * sin(q * 11) + 0.9 * (st.flash || 0), 1); });
}

function soNamTao(b, t) {
  const h = foot(b, 2, 'gloss', T4(t, '#4a3020', '#3a2a5a', '#5a1c2c', '#2a1060'), { r1: 0.99, h: 0.04 }), cover = T4(t, '#6a4424', '#4a2a7a', '#a01c2c', '#4a14a0'), open = T4(t, 0.3, 0.5, 0.76, 0.8);
  // Hai khối trang giấy cong úp ra từ gáy
  const glyph = [], Y = (u) => 0.035 + 0.06 * sin(PI * min(1, u * 1.25 + 0.08)) * (1 - u * 0.35) + 0.012 * t;
  for (const e of [-1, 1]) {
    const n = 10, o = [], p = (i, r, y) => { const u = i / n; return P(r, e * (0.018 + u * open), y ?? Y(u)); }, q4 = (a, c, d, f) => (e > 0 ? quad(o, a, c, d, f) : quad(o, f, d, c, a)), r0 = 0.6, r1 = 1.0;
    for (let i = 0; i < n; i++) { q4(p(i, r0), p(i + 1, r0), p(i + 1, r1), p(i, r1)); q4(p(i, r1), p(i + 1, r1), p(i + 1, r1, -0.07), p(i, r1, -0.07)); q4(p(i + 1, r0), p(i, r0), p(i, r0, -0.07), p(i + 1, r0, -0.07)); } q4(p(n, r1), p(n, r0), p(n, r0, -0.07), p(n, r1, -0.07));
    b.add('gloss', geoOf(o, 40), '#fbf0d2', { to: '#fffaf0', axis: 'y' }); b.add('gloss', sector(0.575, 1.03, e > 0 ? 0.0 : -open - 0.05, e > 0 ? open + 0.05 : 0.0, { y: -0.085, h: 0.024, bevel: 0.008, seg: 1, n: 10 }), cover);
    const cols = T4(t, 2, 3, 5, 5), rnd = seeded(e + 5); for (let c = 0; c < cols; c++) { const u = (c + 0.8) / (cols + 0.4); for (let l = 0; l < 6; l++) { if (rnd() < 0.12) continue; const r = 0.64 + l * 0.058, a = e * (0.018 + u * open), y = Y(u) + 0.006; for (const [dr, w, L] of [[0, 0.036 + rnd() * 0.02, 0.009], [0.016, 0.009, 0.034]]) { const g = [], k = w / 2 / 0.8, m = (r2, f) => P(r2, a + f, y); quad(g, m(r + dr - L / 2, k), m(r + dr + L / 2, k), m(r + dr + L / 2, -k), m(r + dr - L / 2, -k)); glyph.push([g, l === 0 ? '#d81e2c' : t > 1 ? '#8a1cff' : '#2a1c3a']); } } }
  }
  for (const c of ['#d81e2c', '#8a1cff', '#2a1c3a']) { const all = glyph.filter((g) => g[1] === c).flatMap((g) => g[0]); if (all.length) { const fix = []; for (let i = 0; i < all.length; i += 9) { const v = all.slice(i, i + 9), up = (v[5] - v[2]) * (v[6] - v[0]) - (v[3] - v[0]) * (v[8] - v[2]) > 0; fix.push(...(up ? v : [...v.slice(0, 3), ...v.slice(6, 9), ...v.slice(3, 6)])); } b.add(c === '#8a1cff' ? 'glow' : 'matte', geoOf(fix, 0), c, { k: 1.15 }); } }
  b.add('metal', sector(0.565, 1.04, -0.03, 0.03, { y: -0.09, h: 0.1, bevel: 0.012, seg: 1, n: 2 }), b.trim); for (const e of [-1, 1]) for (const r of [0.61, 1.0]) A(b, 'metal', box(0.09, 0.03, 0.09, 0.01), GOLD, r, e * (open + 0.01), -0.068);
  if (t) { const s = b.sub(); s.group.position.set(0.78, 0.13 + 0.01 * t, T4(t, 0, 0.1, 0.3, 0.3)); s.group.rotation.set(0.15, -0.55, 0.2); const k = T4(t, 0, 0.75, 1, 1.05); s.add('gloss', cyl(0.017 * k, 0.02 * k, 0.4 * k, 9), t > 2 ? GOLD : '#7a1414', { rot: [0, 0, PI / 2] }); s.add('metal', cyl(0.024 * k, 0.024 * k, 0.05 * k, 9), GOLD, { rot: [0, 0, PI / 2], at: [0.19 * k, 0, 0] }); s.add('matte', flameGeo(0.03 * k, 0.13 * k, 9), '#15101c', { rot: [0, 0, -PI / 2], at: [0.21 * k, 0, 0] }); s.add('glow', ball(0.013, 6, 5), AMH, { at: [0.345 * k, 0, 0], k: 2.4 }); b.anim((q, st) => { s.group.position.x = 0.78 + 0.05 * sin(q * 1.7) + 0.1 * (st.flash || 0); s.group.position.y = 0.15 + 0.01 * t + 0.015 * sin(q * 3.1); }); }
  if (t > 1) for (const e of [-1, 1]) A(b, 'gloss', plate([[0, -0.018], [0.14, -0.018], [0.11, 0], [0.14, 0.018], [0, 0.018]], { y: 0, h: 0.006, bevel: 0 }), '#d81e2c', 1.0, e * 0.24, 0.0, { rot: [0, 0, -0.35] });
  if (t > 2) { // Bắc Đẩu thất tinh treo phía trong
    const L = [[0.6, -0.78], [0.58, -0.56], [0.62, -0.36], [0.6, -0.16], [0.6, 0.06], [0.68, 0.24], [0.6, 0.38]]; L.forEach(([r, a], i) => { A(b, 'glow', plate(starPts(4, 0.07, 0.022), { y: 0, h: 0.014, bevel: 0.003, seg: 1 }), i % 2 ? '#fff0a0' : '#a0f0ff', r, a, 0.2, { k: 2 }); if (i) b.add('glow', tube([P(L[i - 1][0], L[i - 1][1], 0.205), P((r + L[i - 1][0]) / 2, (a + L[i - 1][1]) / 2, 0.21), P(r, a, 0.205)], 0.0045, 2, 4), '#a0f0ff', { k: 1.4 }); });
  }
}

function cauCo(b, t) {
  const h = foot(b, 2), wd = T4(t, '#b48a5a', '#3a2418', '#2a1838', '#1c0f34'), ink = T4(t, '#3a2414', '#e8c890', '#ffd45a', '#c06aff'), top = -0.04;
  b.add(t ? 'gloss' : 'matte', sector(0.56, 1.03, -h, h, { y: -0.11, h: 0.07, bevel: 0.014, seg: 1, n: 14 }), wd); if (t) for (const [r0, r1] of [[0.565, 0.59], [1.0, 1.028]]) b.add('metal', sector(r0, r1, -h, h, { y: -0.06, h: 0.028, bevel: 0.005, seg: 1, n: 14 }), b.trim);
  // Hai vòng chữ, mặt trời mặt trăng hai đầu, hàng số
  const M = (r) => (u, v, y) => P(r + v, u / r, top + y), G = [[[-0.5, 1], [0, -1], [0.5, 1]], [[-0.5, -1], [-0.5, 1], [0.5, 0.3], [-0.5, 0], [0.5, -1]], [[0.5, 1], [-0.4, 0.6], [-0.4, -0.6], [0.5, -1]], [[-0.5, -1], [-0.5, 1], [0.5, -1], [0.5, 1]], [[-0.5, 1], [0.5, 1], [-0.5, -1], [0.5, -1]], [[0, -1], [0, 0], [-0.5, 1], [0, 0], [0.5, 1]]];
  const gm = t ? 'glow' : 'matte', k = T4(t, 1, 0.9, 1.25, 1.7), L = (r, n, s, off, sp) => { for (let i = 0; i < n; i++) b.add(gm, stroke(M(r), G[(i * 5 + off) % 6].map(([x, y]) => [(i / (n - 1) - 0.5) * sp + x * s, -y * s]), () => 0.0048 + 0.001 * t, 0.004, 0, { straight: true, base: 0 }), ink, { k }); };
  L(0.93, 9, 0.028, 0, 1.25); L(0.85, 9, 0.026, 3, 1.1); L(0.63, 6, 0.02, 1, 0.5);
  for (const e of [-1, 1]) A(b, gm, e > 0 ? plate(starPts(9, 0.05, 0.03), { y: 0, h: 0.006, bevel: 0 }) : plate([...Array.from({ length: 9 }, (_, i) => { const a = 0.6 + i / 8 * 5.1; return [cos(a) * 0.045, sin(a) * 0.045]; }), ...Array.from({ length: 7 }, (_, i) => { const a = 5.2 - i / 6 * 4.1; return [0.018 + cos(a) * 0.034, sin(a) * 0.034]; })], { y: 0, h: 0.006, bevel: 0 }), ink, 0.68, e * 0.72, top, { k });
  // Miếng cơ hình tim có mắt kính, trượt theo từng lượt
  const s = b.sub(), w = T4(t, 0.75, 0.95, 1.1, 1.15), hp = Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return [0.115 * w * (cos(a) - 0.55 * cos(2 * a) * 0.55) * -1, 0.105 * w * sin(a) * (1 - 0.32 * cos(a))]; }).map(([x, z]) => [-x, z]);
  if (t === 0) { s.add('metal', cyl(0.075, 0.075, 0.025, 18), '#c98a3a', { at: [0, 0.02, 0] }); s.add('metal', starRing(5, 0.05, 0.022, 0.008), '#7a4a14', { at: [0, 0.033, 0] }); }
  else { s.add(t > 1 ? 'metal' : 'gloss', plate(hp, { y: 0.02, h: 0.034, bevel: 0.01, seg: 1 }), T4(t, 0, '#c84a2a', GOLD, '#e8d0ff')); s.add('metal', torus(0.048 * w, 0.01, 5, 16), t > 1 ? '#7a1ca0' : GOLD, { at: [-0.02, 0.056, 0] }); s.add('glow', dome(0.043 * w, 0.03, 12), t > 1 ? AMH : '#a0f0e0', { at: [-0.02, 0.052, 0], k: 1.3 }); for (const [x, z] of [[-0.09, 0.07], [-0.09, -0.07], [0.09, 0]]) s.add('metal', ball(0.014, 6, 4), GOLD, { at: [x * w, 0.012, z * w] }); }
  if (t) for (const a of T4(t, 0, [-0.84, 0.84], [-0.9, -0.62, 0.62, 0.9], [-0.92, -0.7, 0.7, 0.92])) candle(b, abs(a) > 0.8 ? 0.95 : 1.0, a, -0.04, T4(t, 0, 0.1, abs(a) > 0.8 ? 0.13 : 0.07, abs(a) > 0.8 ? 0.15 : 0.08), 0.026);
  if (t > 2) { // bàn tay ma đè lên miếng cơ
    const g = '#b06aff', gt = { k: 1, to: '#f0d0ff', axis: 'y' }; s.add('glow', ell(-0.1, 0.125, 0, 0.1, 0.03, 0.088, 10, 6), g, gt); for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 0.054; s.add('glow', horn([[-0.04, 0.13, z], [0.07, 0.17, z * 1.35], [0.17 - abs(i - 1.5) * 0.02, 0.07, z * 1.6]], taper(0.022, 0.008), taper(0.019, 0.007), 6, 5), g, gt); } s.add('glow', horn([[-0.1, 0.12, 0.06], [-0.02, 0.135, 0.155], [0.07, 0.07, 0.17]], taper(0.022, 0.008), taper(0.02, 0.007), 5, 5), g, gt); s.add('glow', horn([[-0.17, 0.12, 0], [-0.23, 0.14, 0.05], [-0.22, 0.2, 0.12], [-0.28, 0.21, 0.2]], taper(0.055), taper(0.035), 7, 7), '#7a2ae0', { k: 0.9 });
  }
  let a = 0; const c = chase(6); s.group.position.set(0.79, top, 0); b.anim((q, st) => { a = c(q, st.n ? ((st.n * 0.37) % 1 - 0.5) * 0.85 : 0.12); s.group.position.set(0.79 * cos(a), top + 0.004 * sin(q * 5), 0.79 * sin(a)); s.group.rotation.y = -a + 0.15 * sin(q * 1.3); });
}

function dia(b, t) {
  const h = foot(b, 2, 'matte', '#2f3a2a', { r1: 0.97, h: 0.035 }), sk = T4(t, '#4a2a44', '#5a2450', '#4a1c5a', '#6a1478'), st = T4(t, '#9a7a4a', '#d08a3a', '#ffb03a', '#ff5ad0'), k = T4(t, 0.72, 0.95, 1.05, 1.18), N = 26;
  b.add('glass', sector(0.58, 0.96, -h + 0.02, h - 0.02, { y: -0.085, h: 0.02, bevel: 0, n: 12 }), '#7ac08a');
  const A0 = -h + 0.12, A1 = h - 0.16, fat = (u) => 0.095 * k * (0.45 + 0.75 * sin(PI * min(1, u * 0.92 + 0.06)) ** 0.8) * (1 + 0.07 * sin(u * 46)), path = (u) => { const a = mix(A0, A1, u), lift = 0.13 * max(0, (u - 0.72) / 0.28) ** 1.6 + (t > 2 ? 0.1 * max(0, (0.2 - u) / 0.2) ** 1.5 : 0); return [0.76 + 0.075 * sin(u * 7.5), a, -0.05 + fat(u) * 0.75 + lift]; };
  const pts = Array.from({ length: 9 }, (_, i) => { const [r, a, y] = path(i / 8); return P(r, a, y); }); b.add('gloss', horn(pts, fat, (u) => fat(u) * 0.82, N, 12), sk, { to: T4(t, '#7a4a6a', '#a03a80', '#8a2aa0', '#d02ac0'), axis: 'y' });
  const M = (o) => Array.from({ length: 12 }, (_, i) => { const u = 0.05 + i / 11 * 0.86, [r, a, y] = path(u), f = fat(u); return P(r + o * f, a, y + f * 0.82 * Math.sqrt(1 - o * o) + 0.002); }); for (const o of [-0.42, 0.42]) b.add(t > 2 ? 'glow' : 'gloss', horn(M(o), () => 0.009 * k, () => 0.006, 18, 4), st, { k: 1.3 }); if (t) b.add(t > 1 ? 'glow' : 'gloss', horn(M(0), () => 0.007, () => 0.005, 18, 4), st, { k: 1.2 });
  // Miệng giác tròn, răng ba vòng, ngoạm về phía đón đòn
  const mouth = (u, back) => { const [r, a, y] = path(u), s = b.sub(), q = 1.25 * k * (back ? 0.75 : 1); s.group.position.set(...P(r + (back ? 0 : 0.02), a + (back ? -0.03 : 0.05), y + 0.01)); s.group.rotation.set(0, -a + (back ? PI / 2 + 0.3 : -PI / 2 + 0.55), 0); s.add('gloss', torus(0.075 * q, 0.03 * q, 8, 18), t > 1 ? '#ff4a8a' : '#c86a8a', { rot: [0, 0, PI / 2 - 0.35] }); s.add('matte', cyl(0.07 * q, 0.05 * q, 0.02, 14), '#28040f', { rot: [0, 0, PI / 2 - 0.35], at: [-0.012, 0, 0] }); const n = 9 + t; for (let i = 0; i < n; i++) { const f = i / n * TAU, c = cos(f) * 0.062 * q, d = sin(f) * 0.062 * q; s.add('gloss', cone(0.013 * q, 0.05 * q, 4).rotateZ(PI / 2).translate(0, 0, 0), '#fff6e0', { rot: [0, 0, 0], at: [0.02 + c * 0.36, c * 0.94, d] }); } s.add('glow', ball(0.025 * q, 8, 6), t > 1 ? '#ff2a6a' : '#a01c3a', { at: [0, 0, 0], k: t > 1 ? 1.8 : 0.8 }); return s; };
  const m1 = mouth(1), m2 = t > 2 ? mouth(0, 1) : null;
  if (t > 1) for (const u of [0.2, 0.42, 0.64]) { const [r, a, y] = path(u); A(b, 'metal', torus(fat(u) * 1.04, 0.016, 6, 18), GOLD, r, a, y, { rot: [PI / 2, 0, 0], scale: [1, 0.86, 1] }); if (t > 2) A(b, 'glow', gem(0.026), '#7ff0ff', r, a, y + fat(u) * 0.9, { k: 1.8 }); }
  if (t > 2) for (let i = 0; i < 5; i++) { const u = 0.28 + i * 0.12, [r, a, y] = path(u); A(b, 'glow', ell(0, 0, 0, 0.03, 0.02, 0.03, 7, 5), '#ff3a8a', r + fat(u) * 0.75, a, y + 0.02, { k: 1.4 }); }
  b.anim((q, s2) => { const f = 1 + 0.07 * sin(q * 4) + 0.3 * (s2.flash || 0); m1.group.scale.setScalar(f); m2?.group.scale.setScalar(2 - f + 0.2); });
}

function gieng(b, t) {
  foot(b, 2, 'matte', T4(t, '#6a5a4a', '#4f6a3a', '#4a4a6a', '#2c1c4a'), { r1: 0.98, h: 0.035 }); const x = 0.78, R0 = T4(t, 0.17, 0.185, 0.2, 0.225), top = T4(t, 0.06, 0.08, 0.08, 0.1), rnd = seeded(15), bc = T4(t, ['#8a7a68', '#74675a', '#9c8c78'], ['#8a8a78', '#6f7a5e', '#9a9a84'], ['#6a6aa0', '#5a5a8a', '#8484b8'], ['#4a3a7a', '#5a4a9a', '#3a2a64']);
  for (let l = 0; l < 3; l++) { const n = 11; for (let i = 0; i < n; i++) { if (t === 0 && l === 2 && (i === 3 || i === 4 || i === 8)) continue; const a = (i + (l % 2) * 0.5) / n * TAU, y0 = -0.09 + l * (top + 0.09) / 3, hh = (top + 0.09) / 3 - 0.004; b.add('matte', sector(R0 - 0.05, R0 + rnd() * 0.01, a, a + TAU / n - 0.05, { y: y0, h: hh, bevel: 0, n: 2 }), bc[(i + l) % 3], { at: [x, 0, 0] }); } }
  b.add('matte', cyl(R0 - 0.04, R0 - 0.04, 0.14, 16), '#0c0616', { at: [x, -0.02 + (top - 0.08) * 0.5, 0] }); b.add('glow', cyl(R0 - 0.05, R0 - 0.05, 0.006, 20), T4(t, '#4a1c8a', '#7a2ae0', '#9a3aff', '#c04aff'), { at: [x, top - 0.02, 0], k: T4(t, 0.7, 1, 1.4, 1.2) });
  if (t === 0) for (const [r, a] of [[0.95, 0.4], [0.68, -0.6], [0.92, -0.45]]) A(b, 'matte', box(0.09, 0.05, 0.07, 0.01), bc[0], r, a, -0.06, { rot: [0.2, a * 3, 0.1] });
  if (t) { // hai trụ, trục quay, dây và gàu
    const zz = R0 + 0.035, yy = 0.19; for (const e of [-1, 1]) b.add('matte', box(0.045, 0.3, 0.045, 0.006), '#6b3d1c', { at: [x, 0.05, e * zz] }); b.add('matte', cyl(0.03, 0.03, zz * 2 + 0.08, 9), '#8a5a2c', { rot: [PI / 2, 0, 0], at: [x, yy - 0.02, 0] }); for (let i = 0; i < 4; i++) b.add('matte', torus(0.034, 0.009, 4, 9), '#d8b878', { rot: [PI / 2, 0, 0], at: [x, yy - 0.02, (i - 1.5) * 0.024] }); b.add('metal', tube([[x, yy - 0.02, zz + 0.03], [x, yy - 0.02, zz + 0.07], [x + 0.07, yy - 0.04, zz + 0.075], [x + 0.07, yy - 0.04, zz + 0.13]], 0.011, 8, 5), STEEL);
    A(b, 'matte', lathe([[0.001, 0], [0.05, 0], [0.062, 0.09], [0.052, 0.09], [0.045, 0.02], [0.001, 0.02]], 12), '#a8703a', 0.86, -0.72, -0.085); for (const y of [0.02, 0.065]) A(b, 'metal', torus(0.056, 0.006, 4, 12), GUN, 0.86, -0.72, -0.085 + y); A(b, 'metal', tube([[0, 0.085, -0.055], [0, 0.15, 0], [0, 0.085, 0.055]], 0.005, 6, 4), STEEL, 0.86, -0.72, -0.085);
  }
  if (t === 1) for (let i = 0; i < 7; i++) { const a = i * 0.93; b.add('gloss', ell(0, 0, 0, 0.045, 0.02, 0.05, 7, 5), i % 2 ? '#6fae34' : '#4a8a2a', { at: [x + cos(a) * R0 * 0.93, top - 0.005 - (i % 3) * 0.04, sin(a) * R0 * 0.93] }); }
  if (t > 1) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; b.add('glow', gem(0.02), t > 2 ? '#7ff0ff' : '#5affc0', { at: [x + cos(a) * (R0 + 0.004), 0.0, sin(a) * (R0 + 0.004)], k: 1.8 }); }
  if (t === 2) roof(b, x - 0.05, 0, 0.185, R0 + 0.13, 0.13, 0.05, '#2f5a9a', GOLD);
  const s = b.sub(); if (t > 1) { const u = t > 2 ? 1.25 : 0.85; s.add('glow', ell(0, 0, 0, 0.09 * u, 0.03, 0.062 * u, 14, 6), '#fff6e0', { k: 0.95 }); s.add('glow', ell(0.006, 0.017, 0, 0.036 * u, 0.018, 0.036 * u, 10, 6), t > 2 ? '#ff2ad0' : '#7a1cff', { k: 1.5 }); s.add('matte', ell(0.008, 0.028, 0, 0.012 * u, 0.012, 0.03 * u, 8, 5), '#08030f'); } s.group.position.set(x + (t === 2 ? 0.05 : 0), top + 0.004, 0);
  if (t > 2) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.4, p = (r, y, q) => [x + cos(a + q) * r, y, sin(a + q) * r]; b.add('gloss', horn([p(R0 * 0.75, top - 0.04, 0), p(R0 * 0.95, top + 0.07, 0.1), p(R0 * 1.35, top + 0.03, 0.3), p(R0 * 1.5, top - 0.1, 0.55), p(R0 * 1.7, top - 0.13, 0.8)], taper(0.034, 0.005), taper(0.03, 0.005), 10, 6), '#7a2ad0', { to: '#d06aff', axis: 'y' }); }
  b.anim((q, st) => { s.group.scale.y = sin(q * 0.9) > 0.985 ? 0.15 : 1; s.group.rotation.y = 0.4 * sin(q * 0.8); s.group.position.y = top + 0.004 + 0.03 * (st.flash || 0); });
}

function keo(b, t) {
  foot(b, 2, 'matte', '#3a2a48', { r1: 0.88, h: 0.035 }); const L = T4(t, 0.46, 0.55, 0.6, 0.62), w = T4(t, 0.05, 0.066, 0.092, 0.115), ca = T4(t, '#9aa4b0', '#c4ceda', '#ffc53d', '#f4f0ff'), cb = T4(t, '#9aa4b0', '#c4ceda', '#ffc53d', '#2a1a40'), pv = [T4(t, 0.8, 0.79, 0.77, 0.76), 0.035, -0.06], S = [];
  for (const e of [-1, 1]) { // lưỡi chạy về +z, tay cầm về -z
    const s = b.sub(); s.group.position.set(pv[0], pv[1] + e * 0.017, pv[2]); const c = e > 0 ? ca : cb, saw = t > 1 ? 7 : 0, pts = [[-0.03 * e, -0.1], [-w * e, 0.05]]; pts.push([-w * 0.9 * e, L * 0.55], [0.004 * e, L]); if (saw) for (let i = saw; i >= 0; i--) { const z = 0.1 + (L - 0.14) * i / saw; pts.push([0.016 * e, z + 0.02], [(0.016 - 0.022) * e, z]); } else pts.push([0.014 * e, 0.1]); pts.push([0.03 * e, -0.1]);
    s.add('metal', plate(e > 0 ? pts : pts, { y: -0.015, h: 0.03, bevel: 0.008, seg: 1 }), c, { to: t > 2 ? (e > 0 ? '#c8a0ff' : '#7a2ad0') : '#ffffff', axis: 'x' });
    s.add('metal', horn([[0, 0, -0.06], [0.05 * e, 0, -0.16], [0.065 * e, 0, -0.24]], () => 0.026, () => 0.016, 6, 7), t > 1 ? ca : '#6a7683'); const ro = T4(t, 0.07, 0.085, 0.095, 0.1); s.add('metal', torus(ro, 0.023, 7, 20), t > 1 ? ca : '#6a7683', { at: [(0.065 + 0.03) * e, 0, -0.24 - ro * 0.86], scale: [0.86, 1, 1.12] });
    if (t) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; s.add('gloss', torus(0.027, 0.012, 5, 9), '#e0142c', { rot: [PI / 2, -a, 0], at: [0.095 * e + cos(a) * ro * 0.86, 0, -0.24 - ro * 0.96 + sin(a) * ro * 1.06] }); }
    s.add('glow', plate([[-0.004, 0.1], [0.004, 0.1], [0.002, L * 0.97], [-0.002, L * 0.97]].map(([x, z]) => [x - w * 0.42 * e, z]), { y: 0.016, h: 0.003, bevel: 0 }), AM, { k: T4(t, 0, 0.9, 1.8, 2.2) || 0.4 }); S.push([s, e]);
  }
  b.add('metal', cyl(0.045, 0.045, 0.085, 14), b.trim, { at: pv }); b.add(t > 1 ? 'glow' : 'metal', gem(0.03), t > 2 ? '#7ff0ff' : '#ff5ad0', { at: [pv[0], pv[1] + 0.055, pv[2]], k: 1.8 });
  if (t) b.add('gloss', tube([[0.7, 0.06, -0.42], [0.66, 0.1, -0.2], [0.78, 0.09, -0.03], [0.95, 0.03, 0.12], [1.04, -0.05, 0.2]], 0.011, 18, 5), '#e0142c'); // tơ hồng đứt đoạn
  if (t > 1) for (const e of [-1, 1]) b.add('gloss', plate([[0, 0], [0.03, 0.05], [0.0, 0.09], [-0.035, 0.05]].map(([x, z]) => [x + 0.02, z * e]), { y: 0, h: 0.016, bevel: 0.005, seg: 1 }), '#ff3a7a', { rot: [e * 0.5, 0, -0.2], at: [1.03, -0.03, 0.21 + e * 0.004] });
  if (t > 2) for (const e of [-1, 1]) for (let i = 0; i < 3; i++) b.add('gloss', plate([[0, 0], [0.13, 0.08], [0.2, 0.22 - i * 0.05], [0.08, 0.2], [0.0, 0.08]].map(([x, z]) => [x, z * e]), { y: 0, h: 0.012, bevel: 0.003, seg: 1 }), i % 2 ? '#c04aff' : '#3a1a5a', { rot: [e * -0.4, e * (0.2 - i * 0.5), 0.3], at: [pv[0] + 0.03 + i * 0.01, 0.07, pv[2] + e * 0.03 - 0.02] });
  const c = chase(16); b.anim((q, st) => { const o = T4(t, 0.2, 0.27, 0.33, 0.36) + 0.04 * sin(q * 2) - 0.25 * c(q, st.flash || 0); for (const [s, e] of S) s.group.rotation.y = -e * o; });
}

function doNgang(b, t) {
  const h = foot(b, 3), wd = T4(t, '#8a5a30', '#5a3a24', '#3a2048', '#b81c2c'), rim = T4(t, '#b8854a', '#8a5a34', '#ffc53d', '#ffd45a'), E0 = h - 0.05, N = 30;
  b.add('gloss', sector(0.57, 1.0, -h, h, { y: -0.12, h: 0.03, bevel: 0.006, seg: 1, n: 24 }), '#241046'); for (let i = 0; i < 9; i++) { const a = mix(-h + 0.1, h - 0.1, i / 8); b.add('glow', horn([P(0.93 + (i % 2) * 0.05, a - 0.08, -0.088), P(0.95 + (i % 2) * 0.05, a, -0.084), P(0.93 + (i % 2) * 0.05, a + 0.08, -0.088)], (u) => 0.01 * sin(PI * u) + 0.001, () => 0.004, 5, 4), AMH, { k: 1.3 }); }
  // Vỏ đò cong hai mũi
  const W = (u) => 0.165 * sin(PI * mix(0.05, 0.95, u)) ** 0.55 + 0.004, Y = (u) => 0.0 + 0.17 * abs(u * 2 - 1) ** 3.2; b.add('gloss', loft(-E0, E0, N, (u) => { const w = W(u), y = Y(u), r = 0.78; return [[r - w * 0.5, y - 0.085], [r + w * 0.5, y - 0.085], [r + w, y + 0.035], [r + w * 0.86, y + 0.04], [r + w * 0.42, y - 0.055], [r - w * 0.42, y - 0.055], [r - w * 0.86, y + 0.04], [r - w, y + 0.035]]; }, 30), wd, { to: rim, axis: 'y' });
  for (const e of [-1, 1]) b.add('metal', tube(Array.from({ length: 13 }, (_, i) => { const u = i / 12; return P(0.78 + e * W(u) * 0.93, mix(-E0, E0, u), Y(u) + 0.043); }), 0.013, 26, 5), t > 1 ? rim : '#c09050');
  for (let i = 0; i < 7; i++) { const u = 0.14 + i * 0.12, a = mix(-E0, E0, u); A(b, 'matte', box(W(u) * 1.5, 0.014, 0.05), '#b08a5a', 0.78, a, Y(u) - 0.012); }
  // Ông lái đò: nón lá, áo tơi, tay sào
  const s = b.sub(); s.group.position.set(...P(0.78, -0.62, 0.02)); s.group.rotation.y = 0.62; s.add('matte', cone(0.085, 0.16, 10), T4(t, '#5a6a4a', '#3a4a5a', '#2a1c44', '#4a1470'), { at: [0, 0.05, 0] }); s.add('matte', cone(0.12, 0.075, 16), '#e8d49a', { at: [0, 0.165, 0], to: '#b8924a', axis: 'y' }); s.add('glow', ball(0.012, 5, 4), t > 1 ? AMH : '#ffe27a', { at: [0.05, 0.125, 0.03], k: 2.2 }); s.add('glow', ball(0.012, 5, 4), t > 1 ? AMH : '#ffe27a', { at: [0.05, 0.125, -0.03], k: 2.2 }); s.add('matte', horn([[-0.05, 0.225, -0.12], [0.08, 0.09, -0.06], [0.3, -0.13, 0.02]], () => 0.011, () => 0.011, 3, 5), '#c8a05a');
  // Đèn lồng hồn: mỗi bậc thêm đèn
  for (const [a, r] of T4(t, [[1.2, 0.78]], [[1.18, 0.78], [-1.2, 0.78]], [[1.12, 0.78], [-1.12, 0.78], [0.55, 0.9]], [[0.85, 0.66], [0.85, 0.9], [-1.12, 0.78], [0.4, 0.9]])) { const y = 0.02 + 0.13 * (abs(a) / E0) ** 3; A(b, 'matte', cyl(0.007, 0.007, 0.13, 4), '#2a1a14', r, a, y + 0.05); A(b, 'glow', ell(0, 0, 0, 0.042, 0.05, 0.042, 10, 7), T4(t, '#ffb84a', '#c06aff', '#c04aff', '#ff6ae0'), r, a, y + 0.125, { k: 1.6 }); for (const e of [-1, 1]) A(b, 'metal', cyl(0.024, 0.024, 0.01, 8), rim, r, a, y + 0.125 + e * 0.05); }
  if (t > 1) { b.add('matte', loft(-0.22, 0.34, 9, () => Array.from({ length: 12 }, (_, i) => { const f = i / 11 * PI; return [0.78 + 0.135 * cos(f), 0.02 + 0.155 * sin(f)]; })), t > 2 ? '#ffc53d' : '#8a6a3a', {}); for (const a of [-0.22, -0.03, 0.15, 0.34]) A(b, 'matte', new THREE.TorusGeometry(0.14, 0.01, 4, 12, PI), t > 2 ? '#c81e2c' : '#c89a5a', 0.78, a, 0.02); A(b, 'glow', cyl(0.115, 0.115, 0.004, 14), '#ff8ae0', 0.78, 0.343, 0.045, { rot: [PI / 2, 0, 0], scale: [1, 0.8, 1], k: 0.8 }); }
  if (t > 2) { // đầu rồng ở mũi, đuôi rồng ở lái
    const g = (geo, c, m = 'metal', o = {}) => A(b, m, geo, c, 0.78, E0 - 0.02, 0.14, o); g(horn([[0, 0, -0.06], [0, 0.06, 0.0], [0, 0.075, 0.07]], () => 0.055, () => 0.055, 5, 8), '#ffc53d'); g(ell(0, 0.075, 0.1, 0.066, 0.052, 0.085, 11, 8), '#ffc53d'); g(box(0.08, 0.03, 0.09, 0.01), '#ffd87a', 'metal', { at: [0.78, 0.225, 0.17] }); g(box(0.06, 0.02, 0.09), '#c81e2c', 'gloss', { at: [0.78, 0.19, 0.16] });
    for (const e of [-1, 1]) { g(horn([[e * 0.03, 0.11, 0.07], [e * 0.06, 0.13, 0.01], [e * 0.09, 0.115, -0.06]], taper(0.014), taper(0.014), 5, 5), '#fff0c0'); g(ball(0.017, 7, 5), '#ff3a2a', 'glow', { at: [0.78 + e * 0.05, 0.235, 0.125], k: 2.2 }); for (let i = 0; i < 3; i++) g(horn([[e * 0.05, 0.06, 0.05], [e * 0.1, 0.05 + i * 0.03, 0.0], [e * 0.14, 0.03 + i * 0.045, -0.05]], taper(0.018), taper(0.012), 4, 5), '#ff5a3a', 'gloss'); } for (let i = 0; i < 3; i++) A(b, 'gloss', horn([[0, 0, 0], [(i - 1) * 0.06, 0.05, -0.05], [(i - 1) * 0.12, 0.07, -0.11 + abs(i - 1) * 0.03]], taper(0.025), taper(0.014), 5, 5), '#ff5a3a', 0.78, -E0 + 0.04, 0.14);
  }
  b.anim((q, st) => { s.group.rotation.z = 0.12 * sin(q * 1.8) - 0.3 * (st.flash || 0); });
}

function roiNuoc(b, t) {
  const h = foot(b, 3), tile = T4(t, '#a83a1c', '#b83a1c', '#e8a21c', '#e8a21c'); b.add('gloss', sector(0.57, 1.0, -h, h, { y: -0.12, h: 0.045, bevel: 0.008, seg: 1, n: 26 }), T4(t, '#2f7a6a', '#1f8a7a', '#1f8a8a', '#1c5a9a')); b.add('matte', sector(0.985, 1.03, -h, h, { y: -0.12, h: 0.07, bevel: 0.008, seg: 1, n: 26 }), '#9a5a34');
  for (let i = 0; i < 8; i++) { const a = mix(-h + 0.15, h - 0.15, i / 7); if (abs(a) > 0.36 && (t < 2 || i % 3)) A(b, 'glow', torus(0.05 + (i % 3) * 0.012, 0.0035, 3, 16), '#a0ffe8', 0.84, a, -0.072, { k: 0.9 }); }
  // Thuỷ đình ở giữa
  const w = T4(t, 0.24, 0.29, 0.31, 0.31), cy = T4(t, 0.09, 0.1, 0.08, 0.07); A(b, 'matte', box(0.22, 0.04, w * 2, 0.008), '#7a4a2a', 0.69, 0, -0.06); for (const z of [-1, -0.33, 0.33, 1]) A(b, 'gloss', cyl(0.014, 0.014, cy + 0.05, 7), '#c81e2c', 0.77, 0, 0.01, { at: [0.77, (cy - 0.05) / 2, z * (w - 0.03)] });
  A(b, 'gloss', box(0.012, cy + 0.02, w * 1.9), '#3a8a4a', 0.735, 0, (cy - 0.05) / 2); for (let i = 0; i < 9; i++) A(b, 'gloss', box(0.008, cy + 0.02, 0.012), '#7ac85a', 0.744, 0, 0, { at: [0.744, (cy - 0.05) / 2, (i - 4) * w * 0.21] });
  roof(b, 0.7, 0, cy, w + 0.07, 0.17, T4(t, 0.07, 0.075, 0.05, 0.05), tile, b.trim); if (t > 1) { A(b, 'gloss', box(0.1, 0.04, w * 1.1), '#a01c1c', 0.7, 0, cy + 0.062); roof(b, 0.7, 0, cy + 0.078, w * 0.72, 0.115, 0.05, tile, t > 2 ? '#7ff0ff' : GOLD); }
  // Chú Tễu: bụng phệ, hai chỏm tóc, khố đỏ; rồi cá, vịt
  const D = [], teu = (a, k, c) => { const s = b.sub(); s.group.position.set(...P(0.92, a, -0.07)); s.group.rotation.y = -a; s.add('gloss', ell(0, 0.06 * k, 0, 0.05 * k, 0.062 * k, 0.05 * k, 10, 7), '#f0b88a'); s.add('gloss', cyl(0.055 * k, 0.052 * k, 0.05 * k, 10), c, { at: [0, 0.02 * k, 0] }); s.add('gloss', ball(0.05 * k, 11, 8), '#f8c89a', { at: [0, 0.155 * k, 0] }); for (const e of [-1, 1]) { s.add('gloss', ball(0.02 * k, 7, 5), INK, { at: [-0.005, 0.2 * k, e * 0.032 * k] }); s.add('gloss', ball(0.008 * k, 5, 4), INK, { at: [0.046 * k, 0.165 * k, e * 0.018 * k] }); s.add('gloss', horn([[0, 0.1 * k, e * 0.045 * k], [0.03 * k, 0.12 * k, e * 0.1 * k], [0.04 * k, 0.17 * k, e * 0.12 * k]], () => 0.015 * k, () => 0.015 * k, 4, 5), '#f0b88a'); } s.add('gloss', box(0.01, 0.01, 0.03 * k), '#d81e2c', { at: [0.047 * k, 0.138 * k, 0] }); D.push([s, a]); };
  teu(T4(t, 0.68, 0.66, 0.0, 0.0), T4(t, 1, 1.05, 0.95, 0.95), '#d81e2c');
  if (t) { if (t < 3) teu(-0.62, 0.9, '#2f6fd0'); const s = b.sub(); s.group.position.set(...P(0.9, 1.12, -0.05)); s.group.rotation.y = -1.12; s.add('gloss', ell(0, 0.02, 0, 0.045, 0.05, 0.1, 11, 8), '#ff7a2a', { to: '#ffd23f', axis: 'y' }); s.add('gloss', plate([[0, 0], [0.05, -0.08], [0, -0.05], [-0.05, -0.08]], { y: 0, h: 0.012, bevel: 0 }), '#ff5a1a', { rot: [0, 0, 0.6], at: [0, 0.03, -0.09] }); D.push([s, 1.12]); }
  // Rồng nước uốn khúc nổi lên khỏi mặt hồ
  const dragon = (e, k) => { const f = (u) => P(0.86 + 0.045 * sin(u * 9), e * mix(0.52, 1.36, 1 - u), -0.085 + 0.155 * k * abs(sin(u * PI * 1.55 + 0.25)) + 0.09 * u ** 4), pts = Array.from({ length: 10 }, (_, i) => f(i / 9)), p = f(1), s = b; s.add('metal', horn(pts, (u) => 0.02 + 0.03 * u, (u) => 0.02 + 0.03 * u, 22, 8), '#ffc53d', { to: '#2fae6a', axis: 'y' }); for (let i = 1; i < 8; i++) { const q = f(i / 8); s.add('gloss', cone(0.016, 0.04, 4), '#e0142c', { at: [q[0], q[1] + 0.045, q[2]] }); }
    const a = e * 0.46, H1 = (g, c, m = 'metal', o = {}) => s.add(m, g, c, { at: [0.88, p[1] + 0.02, 0], spin: a, ...o }); H1(ell(0.03, 0.01, 0, 0.07, 0.042, 0.05, 10, 7), '#ffd45a'); H1(box(0.07, 0.02, 0.06, 0.006).translate(0.09, 0.012, 0), '#ffe08a'); H1(box(0.07, 0.014, 0.05).translate(0.08, -0.022, 0), '#e0142c', 'gloss'); for (const z of [-1, 1]) { H1(ball(0.013, 6, 4).translate(0.05, 0.045, z * 0.034), '#ff3a2a', 'glow', { k: 2 }); H1(horn([[0, 0.03, z * 0.025], [-0.04, 0.055, z * 0.04], [-0.09, 0.05, z * 0.045]], taper(0.011), taper(0.011), 4, 4), '#fff0c0'); }
    if (t > 2) H1(horn([[0.12, 0.0, 0], [0.17, 0.02, 0], [0.2, -0.04, 0], [0.21, -0.11, 0]], (u) => 0.013 + 0.03 * u, (u) => 0.013 + 0.03 * u, 7, 7), '#7ff0ff', 'glow', { k: 1.3 }); };
  if (t > 1) dragon(1, 1); if (t > 2) dragon(-1, 1);
  b.anim((q, st) => { const f = st.flash || 0; D.forEach(([s, a], i) => { s.group.position.y = -0.07 + 0.012 * sin(q * 2.6 + i * 2) + 0.05 * f * abs(sin(q * 14 + i)); s.group.rotation.y = -a + 0.25 * sin(q * 1.9 + i); }); });
}

function bachTuoc(b, t) {
  const h = foot(b, 3, 'matte', '#1f2a4a', { r1: 0.93, h: 0.035 }), sk = T4(t, '#d0608a', '#9a4ad0', '#6a1ac0', '#2a14a0'), hi = T4(t, '#ffa0c0', '#d88aff', '#b050f0', '#2fb0ff'), S = T4(t, 0.8, 0.95, 1.05, 1.2), n = T4(t, 4, 6, 8, 8), x = 0.76;
  b.add('gloss', ell(x - 0.02, 0.055 + 0.01 * t, 0, 0.17 * S, 0.135 * min(S, 1.1), 0.185 * S, 20, 13), sk, { to: hi, axis: 'y' }); b.add('gloss', ell(x + 0.05 * S, 0.0, 0, 0.16 * S, 0.08, 0.2 * S, 14, 8), sk);
  for (const e of [-1, 1]) { const p = [x + 0.12 * S, 0.075, e * 0.088 * S]; b.add('gloss', ell(...p, 0.05 * S, 0.052 * S, 0.046 * S, 11, 8), hi); b.add('glow', ell(p[0] + 0.022 * S, p[1] + 0.01, p[2] * 1.05, 0.036 * S, 0.036 * S, 0.034 * S, 10, 7), t > 2 ? '#ff5a3a' : '#ffe04a', { k: 1.4 }); b.add('matte', ell(p[0] + 0.054 * S, p[1] + 0.016, p[2] * 1.08, 0.008, 0.011 * S, 0.022 * S, 7, 5), '#0c0418'); }
  // Vòi: cặp ngoài chạy dài theo cung, cặp trong vươn thẳng ra
  const T = [b.sub(), b.sub()]; for (let i = 0; i < n; i++) {
    const e = i % 2 ? -1 : 1, j = i >> 1, m = n / 2, u = m > 1 ? j / (m - 1) : 0, aEnd = e * mix(0.32, h - 0.1, u), aS = e * mix(0.12, 0.36, u), rE = mix(1.08, 0.92, u) - (j % 2) * 0.04, up = 0.08 + 0.05 * (j % 2), g = T[i % 2];
    const pts = [P(x + 0.03, aS * 0.8, 0.0), P(mix(0.92, 0.8, u), mix(aS, aEnd, 0.35), up * 0.4), P(mix(1.0, 0.9, u), mix(aS, aEnd, 0.68), -0.055), P(rE, aEnd, 0.02), P(rE - 0.03, aEnd + e * 0.05, up + 0.05), P(rE - 0.1, aEnd - e * 0.0, up + 0.045), P(rE - 0.09, aEnd - e * 0.05, up)], w = T4(t, 0.042, 0.045, 0.05, 0.056);
    g.add('gloss', horn(pts, taper(w, 0.007), taper(w * 0.9, 0.007), 18, 7), sk, { to: hi, axis: 'y' }); const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); for (let k = 2; k < 8; k++) { const p = cv.getPoint(k / 8.6), d = Math.hypot(p.x, p.z), q = w * (1 - k / 8.6) + 0.004; g.add(t > 2 ? 'glow' : 'gloss', ell(0, 0, 0, 0.007, q * 0.5, q * 0.5, 6, 4), t > 2 ? '#7ff0ff' : '#ffe0f0', { at: [p.x + p.x / d * q * 0.9, p.y + 0.003, p.z + p.z / d * q * 0.9], k: 1.3 }); }
    if (t > 1 && j % 2) { const p = cv.getPoint(0.42), q = cv.getTangent(0.42); g.add('metal', torus(w * 0.72, 0.012, 5, 12), GOLD, { rot: [PI / 2, Math.atan2(q.x, q.z), 0], at: p.toArray() }); }
  }
  if (t > 1) { b.add('metal', torus(0.095 * S, 0.016, 6, 20), GOLD, { at: [x - 0.03, 0.16, 0] }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.add('metal', cone(0.02, 0.06, 4), GOLD, { at: [x - 0.03 + cos(a) * 0.095 * S, 0.19, sin(a) * 0.095 * S] }); } }
  if (t > 2) for (const [dx, dz] of [[-0.1, 0.12], [-0.1, -0.12], [-0.17, 0], [0.02, 0.16], [0.02, -0.16]]) b.add('glow', ell(0, 0, 0, 0.022, 0.016, 0.022, 7, 5), '#7ff0ff', { at: [x + dx, 0.135 - (dx * dx + dz * dz) * 1.4, dz], k: 1.6 });
  b.anim((q, st) => { const f = st.flash || 0; T.forEach((g, i) => { g.group.rotation.y = (i % 2 ? -1 : 1) * (0.035 * sin(q * 2.1 + i) - 0.08 * f); g.group.position.y = 0.012 * sin(q * 2.7 + i * 1.3); }); });
}

// ═════════════ HIỆU ỨNG. Khung làm việc như sigfx.js: a mình, b đối thủ, d hướng tới đối thủ, n vuông góc, m điểm chạm.
const UP = V(0, 1, 0);
function F(fx, c) {
  const k = kit(fx), a = c.p.clone(), b = (c.q || c.foeP || fx.topPos(1 - c.side)).clone(), d = b.clone().sub(a); d.y = 0; const L = d.length(); L > 0.01 ? d.divideScalar(L) : d.set(1, 0, 0);
  const n = V(-d.z, 0, d.x), o = (p, x = 0, s = 0, y = 0) => V(p.x + d.x * x + n.x * s, p.y + y, p.z + d.z * x + n.z * s), m = o(b, -R * 0.95), r = (x, y) => k.r(x, y);
  return { k, r, a, b, d, n, L, o, m, side: c.side, foe: 1 - c.side, sgn: d.x >= 0 ? 1 : -1, ground: (p, y = 0.05) => V(p.x, floorY(p.x, p.z) + y, p.z), up: (p, y) => V(p.x, p.y + y, p.z), rd: (y = 0.6) => { const an = r(TAU); return V(cos(an), r(y * 0.3, y), sin(an)); }, ln: (p0, p1, w, col, x = {}) => k.s({ f: (u, t, q, out) => out.lerpVectors(p0, p1, u), w, c: col, ...x }) };
}
const DUST = '#c8a878', HX = '#c050ff', HXH = '#f0c8ff';
/** Khói bụi toả vòng dưới chân. */
const dust = (fx, h, p, n, col, sp = 4, size = 0.9) => { const g = h.ground(p); for (let i = 0; i < n; i++) { const an = i / n * TAU; fx.sprite('puff', g, { size, life: 0.6, color: col, vel: V(cos(an) * sp, 0.6, sin(an) * sp), alpha: 0.65, add: 0 }); } };
/** Dấu Nguyền: vòng bùa tím quay ngược dưới chân đối thủ, chung cho mọi part yểm. */
const curse = (fx, h, p = h.b, s = 3.6) => { h.k.f('mill', { p, s, c: HX, h: 1.5, add: 0.6, life: 0.55, spin: -5, r: [0.2, 1.05] }); };
/** Khối chữ nhật đặc nhìn thẳng (gạch, tầng nhà, tờ tiền): dài L, dày w; at(t, k) trả [x, y, z, góc] cộng vào p. */
const slab = (h, p, L, w, col, at, x = {}) => h.k.s({ f: (u, t, k, out) => { const [dx, dy, dz, r = 0] = at(t, k), v = (u - 0.5) * L; out.set(p.x + dx + cos(r) * v, p.y + dy + sin(r) * v, p.z + dz); }, w, wf: () => 1, st: 1, fr: 0, c: col, in: 0.01, out: 0.75, h: 1.2, ...x });
/** Hai hàm răng ngà ngoạm vào nhau, không viền. gap(t): nửa khoảng hở. */
const teeth = (h, p, W, n, len, gap, x = {}) => { for (const s of [1, -1]) for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, l = len * (0.65 + 0.35 * (i % 2 ? 0.5 : 1)) * (1 - 0.25 * u * u); h.k.s({ f: (q, t, k, out) => { const g = gap(t); out.set(p.x + u * W, p.y + s * (g + 0.45 * W * (1 - u * u) + l * 0.35) - s * q * l, p.z + 0.5); }, w: W * 1.9 / n, wf: (q) => 1.02 - q, st: 1, fr: 0, c: '#d8b88a', c1: '#fffdf0', in: 0.02, out: 0.7, h: 1.45, ...x }); } };
const rain = (h, cell, p, n, o) => { for (let i = 0; i < n; i++) h.k.q(cell, { p, tum: h.r(6, 16), g: 13, dr: 0.9, life: h.r(0.55, 0.9), out: 0.8, bo: 1, ...o, s: Array.isArray(o.s) ? h.r(o.s[0], o.s[1]) : o.s, v: h.rd(1.4).multiplyScalar(h.r(o.v?.[0] ?? 3, o.v?.[1] ?? 7)) }); };

const SIG = {
  'toad-coin'(fx, c) { // cóc phồng má nhả một đồng xu to nảy lên rồi rơi vào lòng
    const h = F(fx, c), { k, a, side } = h; k.f('splat', { p: a, s: 3.2, c: '#5fae3a', h: 1.1, add: 0.3, life: 0.5, r: [0.2, 1] });
    k.q('coin', { p: h.up(a, 0.6), fol: side, s: 2.1, life: 0.7, b: 1.6, h: 1.45, out: 0.85, u: (q, t) => { q.P.y += 7.6 * t - 11 * t * t; q.kx = cos(t * 17); } }); rain(h, 'coin', h.up(a, 0.5), 4, { s: 0.6, v: [2, 4] }); fx.light(a, { color: '#ffd060', r: 3, k: 0.8, life: 0.3 });
  },
  'brick-queue'(fx, c) { // ba viên gạch rơi cộp cộp xếp thành hàng trước mặt
    const h = F(fx, c), { a } = h; for (let i = 0; i < 3; i++) { const p = V(a.x + (i - 1) * 1.05, a.y + 0.15, a.z + 1.35); slab(h, p, 0.92, 0.5, ['#e0562a', '#c8431c', '#e0562a'][i], (t) => { const e = cl(t / 0.1); return [0, 1.9 * (1 - e * e) + (t > 0.1 ? 0.14 * abs(sin((t - 0.1) * 26)) * Math.exp(-(t - 0.1) * 12) : 0), 0]; }, { d: i * 0.07, life: 0.62 - i * 0.05 }); fx.sprite('puff', h.ground(p), { size: 0.7, life: 0.45, color: DUST, delay: 0.1 + i * 0.07, vel: V(0, 0.6, 0), alpha: 0.6, add: 0 }); }
  },
  'sticky-rice'(fx, c) { // lá dong xoè bốn cánh, bánh vuông xanh nảy ra
    const h = F(fx, c), { k, a, side } = h, p = h.up(a, 1.5); for (let i = 0; i < 4; i++) { const f = i * PI / 2 + 0.78; k.q('leaf', { p, fol: side, s: [1.0, 2.0], rot: f - PI / 2, life: 0.6, s0: 0.15, e: 'back', b: 1.2, h: 1.3, c: '#7ad04a', out: 0.7, u: (q) => { q.P.x += cos(f) * 0.9 * q.k; q.P.y += sin(f) * 0.9 * q.k; } }); }
    k.q('tile', { p, fol: side, s: 1.25, rot: PI / 4, life: 0.6, s0: 0.3, e: 'back', b: 1.5, c: '#a8f070', h: 1.2, out: 0.7 }); for (let i = 0; i < 7; i++) k.q('soft', { p, s: 0.28, v: h.rd(1).multiplyScalar(3.4), g: 7, life: 0.5, c: '#fff8e0', h: 1.6 });
  },
  'nghe-bark'(fx, c) { // hai hàm răng đá đớp một nhát, ba vòng tiếng gầm bay thẳng về trước
    const h = F(fx, c), { k, o, a, d } = h, p = o(a, 1.5, 0, 0.9); teeth(h, p, 0.75, 4, 0.8, (t) => 0.75 * (1 - cl(t / 0.09) ** 2) + 0.05, { life: 0.34 });
    for (let i = 0; i < 3; i++) k.q('ringT', { p, n: d, s: 1.5 + i * 0.7, s0: 0.4, s1: 1.5, d: 0.07 + i * 0.05, life: 0.34, v: d.clone().multiplyScalar(6), c: '#ffc860', h: 2.1, add: 0.6 });
  },
  'cactus-burst'(fx, c) { // gai trắng bắn thẳng ra đủ mọi hướng như nhím xù
    const h = F(fx, c), { k, a, r } = h; for (let i = 0; i < 22; i++) { const f = i / 22 * TAU, D = V(cos(f), r(0.05, 0.6), sin(f)).normalize(); k.q('needle', { p: h.up(a, 0.2).addScaledVector(D, 0.8), s: [0.24, 1.7], Y: D, v: D.clone().multiplyScalar(r(10, 15)), dr: 2.6, life: 0.36, c: i % 3 ? '#e8ffd0' : '#8fe03a', h: 1.9, add: 0.4, in: 0.01, b: 0.9 }); } k.q('burst', { p: h.up(a, 0.3), s: 2.9, life: 0.12, in: 0, c: '#b8f070', h: 1.7, add: 0.5, b: 1 });
  },
  'pickle'(fx, c) { // nắp vại bật, nước dưa vàng xanh bắn vòng cung, bọt sủi
    const h = F(fx, c), { k, m, r } = h; k.q('lid', { p: h.up(m, 0.8), s: 1.5, v: V(h.sgn * 1.5, 6.5, 0), g: 20, spin: 7, life: 0.55, b: 1.4, c: '#c8803a', h: 1.2 }); k.f('splat', { p: m, s: 3.4, c: '#d8e83a', h: 1.5, add: 0.35, life: 0.7, s0: 0.3, e: 'back' });
    for (let i = 0; i < 9; i++) k.q(i % 3 ? 'drop' : 'bubble', { p: h.up(m, 0.4), s: r(0.25, 0.5), v: h.rd(1.5).multiplyScalar(r(3, 5.5)), g: 13, life: 0.6, c: i % 2 ? '#e8f04a' : '#a8d83a', h: 1.5, bo: 1 });
  },
  'termite'(fx, c) { // vết gặm chạy ngoằn ngoèo từ mình tới đối thủ, vụn gỗ rơi
    const h = F(fx, c), { k, a, b, n } = h; for (let i = 0; i < 3; i++) k.s({ f: (u, t, x, out) => { out.lerpVectors(a, b, u).addScaledVector(n, sin(u * 11 + i * 2.1) * 0.35 + (i - 1) * 0.45); out.y = floorY(out.x, out.z) + 0.14; }, w: 0.42, st: 2, fr: 15, fl: 9, wf: () => 1, c: '#ffb04a', c1: '#fff0c8', life: 0.6, d: i * 0.04, hd: (x) => cl(x * 2.4), h: 1.9 });
    k.after(0.2, () => { k.f('crack', { p: b, s: 3.2, r: [0.05, 1], c: '#ffb04a', h: 1.6, life: 0.55 }); rain(h, 'shardA', b, 7, { s: [0.2, 0.42], c: '#a0683a', v: [2, 4.5] }); });
  },
  'road-roll'(fx, c) { // trống lu lăn qua người đối thủ, để lại dải nhựa phẳng lì
    const h = F(fx, c), { k, b, d, n, o } = h, ang = Math.atan2(d.z, d.x) + PI / 2; k.f('tread', { p: b, s: 4.4, rot: ang, c: '#ffb84a', h: 1.3, add: 0.35, life: 0.75, r: [0.2, 1.3] });
    k.q('nut', { p: o(b, -2.2, 0, 0.6), X: d, Y: UP.clone(), s: 2.4, life: 0.42, spin: -15, v: d.clone().multiplyScalar(9.5), c: '#e8d8b0', h: 1.3, b: 1.6, out: 0.8 }); for (const s of [-1, 1]) h.ln(o(b, -2.4, s * 0.85, -0.5), o(b, 2.4, s * 0.85, -0.5), 0.24, '#ffd890', { life: 0.45, hd: (x) => cl(x * 3), h: 2 }); fx.shake(0.09, 0.2); dust(fx, h, b, 6, '#8a8478', 3.5);
  },
  'house-floor'(fx, c) { // từng tầng nhà chồng lên nhau, cửa sổ sáng đèn
    const h = F(fx, c), { k, a, side } = h, C = ['#e8a838', '#3f9ab8', '#d8644a']; for (let i = 0; i < 3; i++) { const p = h.up(a, 1.0 + i * 0.72), d = i * 0.08; slab(h, p, 1.7 - i * 0.22, 0.68, C[i], (t) => [0, 0.9 * (1 - E.out(cl(t / 0.12))), 0], { d, life: 0.75 - d }); for (const x of [-0.42, 0, 0.42]) k.q('ball', { p: V(p.x + x, p.y, p.z + 0.2), s: 0.26, d: 0.1 + d, life: 0.6 - d, c: '#ffe88a', h: 2.6, add: 0.5, b: 1.5 }); }
    k.f('ringB', { p: a, fol: side, s: 3.8, c: '#ffd060', h: 1.1, life: 0.5 });
  },
  'crab-pinch'(fx, c) { // một chiếc càng cua khổng lồ khép vào từ hai phía
    const h = F(fx, c), { k, b, m } = h, p = h.up(b, 0.5); for (const s of [-1, 1]) k.q('claw', { p, s: [1.7 * s, 3.3], rot: s * 0.2, life: 0.48, in: 0.03, out: 0.75, b: 1.9, c: '#ff9a4a', h: 1.4, u: (q, t) => { const e = E.in(cl(t / 0.11)); q.P.x += s * mix(2.5, 0.62, e); q.rr = s * mix(-0.9, 0.35, e); } });
    k.after(0.11, () => { k.q('star4', { p, s: 2.6, life: 0.12, c: '#ffe0a0', h: 2.6, add: 0.8, b: 2.2 }); fx.sparks({ p: m, n: 10, dir: UP, cone: 80, speed: [4, 10], colors: ['#ffffff', '#ffc060', '#a0400c'] }); fx.shake(0.06, 0.12); });
  },
  'gate-open'(fx, c) { // hai cánh cổng đỏ bật mở sang hai bên, ánh vàng tràn ra
    const h = F(fx, c), { k, a, side } = h, p = h.up(a, 1.0); k.q('soft', { p: h.up(p, 0.6), fol: side, s: [2.4, 2.8], life: 0.5, c: '#ffc860', h: 2.2, add: 0.7, b: 0.4, s0: 0.3 });
    for (const s of [-1, 1]) { slab(h, h.up(p, 0.55), 1.8, 0.4, '#d8c08a', () => [s * 1.45, 0, 0, PI / 2], { life: 0.55 }); slab(h, h.up(p, 0.45), 1.5, 0.85, '#c8281c', (t) => [s * mix(0.45, 1.05, E.out(cl(t / 0.18))), 0, 0.15, PI / 2], { life: 0.5, wf: (u, x) => mix(1, 0.4, E.out(cl(x * 2.8))) }); }
    slab(h, h.up(p, 1.6), 3.9, 0.5, '#d8502a', (t) => [0, 0.5 * (1 - E.out(cl(t / 0.1))), 0.1], { life: 0.55, wf: (u) => 0.55 + 0.45 * sin(u * PI) });
  },
  'brick-dump'(fx, c) { // cả mớ gạch đổ ụp từ trên xuống
    const h = F(fx, c), { b, r } = h; for (let i = 0; i < 9; i++) { const x = r(-1.2, 1.2), z = r(-0.3, 0.7), a0 = r(-0.8, 0.8), sp = r(-7, 7), y1 = r(-0.4, 0.9); slab(h, V(b.x + x, b.y, b.z + z), 0.8, 0.42, i % 3 ? '#c8431c' : '#f0783a', (t) => { const e = cl(t / 0.17); return [x * 0.5 * max(0, t - 0.17) * 3, mix(3.6, y1, e * e) + (t > 0.17 ? 1.1 * sin(cl((t - 0.17) / 0.32) * PI) * 0.5 - 1.2 * cl((t - 0.17) / 0.4) : 0), 0, a0 + sp * t]; }, { d: i * 0.022, life: 0.55 }); } h.k.after(0.19, () => { dust(fx, h, b, 6, '#c87a50', 3.6); fx.shake(0.09, 0.16); });
  },
  'nine-tusks'(fx, c) { // chín ngà trắng xoè nan quạt đâm xuyên, sàn nứt, rung cả sân
    const h = F(fx, c), { k, a, b, d, n, o } = h, g = o(b, -2.0, 0, 0.1); for (let i = 0; i < 9; i++) { const f = (i - 4) * 0.24, Y = V().copy(d).multiplyScalar(cos(f)).addScaledVector(n, sin(f)); Y.y = 0.42 - abs(i - 4) * 0.05; Y.normalize(); const L = 4.9 - abs(i - 4) * 0.25; k.s({ f: (u, t, x, out) => { const e = E.out5(cl(t / 0.14)); out.copy(g).addScaledVector(Y, (u * L + 0.2) * e); out.y += 0.9 * u * u * e; }, w: 0.62, wf: (u) => 1.03 - u ** 1.4, st: 1, fr: 0, c: '#d8b070', c1: '#fffdf2', d: abs(i - 4) * 0.014, life: 0.62, in: 0.01, out: 0.72, h: 1.5 }); }
    k.after(0.08, () => { k.f('crack', { p: b, s: 8, r: [0.03, 1], c: '#ffd890', h: 2, life: 0.9 }); fx.ring(b, { r0: 1, r1: 6.5, color: '#ffe0a0', life: 0.4, width: 0.5 }); fx.shake(0.26, 0.4); fx.wave(b, { k: 1.8, r: 8 }); fx.stop(0.06); fx.light(b, { color: '#ffe0a0', r: 7, k: 2, life: 0.35 }); dust(fx, h, b, 9, DUST, 7, 1.3); });
  },
  'rice-terrace'(fx, c) { // lúa vàng mọc rì rào thành ba vòng bậc thang dưới chân
    const h = F(fx, c), { k, a, side } = h; for (let l = 0; l < 3; l++) { k.f('ringT', { p: a, fol: side, s: 2.6 + l * 1.15, c: '#6fe0c0', h: 1.0, add: 0.6, life: 0.7, d: l * 0.07 }); const n = 6 + l * 3; for (let i = 0; i < n; i++) { const f = i / n * TAU + l * 0.4, rr = 1.25 + l * 0.56; k.q('leaf', { p: V(a.x + cos(f) * rr, a.y - 0.45 - l * 0.08, a.z + sin(f) * rr), s: [0.24, 0.85], d: l * 0.07 + (i % 3) * 0.02, life: 0.6, s0: 0.05, e: 'back', c: i % 2 ? '#ffd23f' : '#b8e04a', h: 1.45, u: (q, t) => { q.rr = 0.3 * sin(t * 9 + i); } }); } }
  },
  'loa-arrows'(fx, c) { // chùm tên đồng bay song song cắm vào đối thủ
    const h = F(fx, c), { k, a, b, o, d, n } = h; k.q('ringB', { p: h.up(a, 0.6), n: d, s: 2.6, life: 0.3, c: '#5affc0', h: 1.8, add: 0.7 }); for (let i = 0; i < 6; i++) { const s = (i - 2.5) * 0.4, y = 0.35 + (i % 2) * 0.5, p0 = o(a, 0.8, s, y), p1 = o(b, 0.1, s * 0.7, y), Y = p1.clone().sub(p0).normalize(); k.q('needle', { p: p0, s: [0.42, 2.5], Y, d: 0.08 + i * 0.045, life: 0.42, in: 0, out: 0.75, c: '#ffd87a', h: 2, add: 0.35, b: 1.2, u: (q, t) => { q.P.lerpVectors(p0, p1, cl(t / 0.16)); } }); h.ln(p0, p1, 0.16, '#8affd0', { d: 0.08 + i * 0.045, life: 0.26, hd: (x) => cl(x * 1.8), tl: (x) => cl(x * 1.8 - 0.6), h: 1.7 }); } k.after(0.3, () => { fx.sparks({ p: b, n: 14, dir: d.clone().multiplyScalar(-1), cone: 60, speed: [5, 12], colors: ['#ffffff', '#ffd87a', '#8a5a10'] }); });
  },
  'fossil-wake'(fx, c) { // lồng xương sườn trồi khỏi đất ôm quanh mình, hàm bạo chúa ngoác ra gầm rồi sập lại
    const h = F(fx, c), { k, a, side } = h; for (let i = 0; i < 10; i++) { const f = i / 10 * TAU + 0.2; k.s({ f: (u, t, x, out) => { const e = E.back(cl(t / 0.24)), rr = 1.55 + 0.7 * sin(u * PI * 0.8) - 0.5 * u; out.set(a.x + cos(f + u * 0.25) * rr, a.y - 0.8 + 2.5 * u * e, a.z + sin(f + u * 0.25) * rr); }, w: 0.42, wf: (u) => 1.05 - u * 0.95, st: 1, fr: 0, c: '#b8946a', c1: '#fff8e4', d: i * 0.014, life: 0.95, in: 0.02, out: 0.75, h: 1.35 }); }
    k.after(0.16, () => teeth(h, h.up(a, 2.7), 1.35, 6, 1.25, (t) => (t < 0.42 ? 0.75 * E.back(cl(t / 0.16)) + 0.05 * sin(t * 110) : 0.8 * (1 - cl((t - 0.42) / 0.07))), { life: 0.72 }));
    k.after(0.3, () => { fx.ring(h.up(a, 1.6), { r0: 0.8, r1: 6, color: '#ffb060', life: 0.45, width: 0.4 }); fx.shake(0.2, 0.35); fx.wave(a, { k: 1.5, r: 7 }); }); dust(fx, h, a, 8, '#b8946a', 5, 1.2); fx.light(a, { color: '#ff9a3a', r: 6, k: 1.5, life: 0.8 });
  },
  'fossil-bite'(fx, c) { // hai hàm răng bạo chúa ngoạm sập
    const h = F(fx, c), { k, b } = h; teeth(h, h.up(b, 0.5), 1.2, 6, 1.15, (t) => 1.7 * (1 - E.in(cl(t / 0.1))), { life: 0.44 }); k.after(0.1, () => { k.q('star4', { p: h.up(b, 0.4), s: 3, life: 0.12, c: '#ffb060', h: 2.4, add: 0.8, b: 2.2 }); fx.shake(0.12, 0.18); });
  },
  'effigy-burn'(fx, c) { // hình nhân giấy dang tay bay lên, cháy từ dưới chân lên, tro giấy rơi
    const h = F(fx, c), { k, a, side, r } = h, p = h.up(a, 1.5), Y = (t) => t * 1.3, W = (t) => 0.1 * sin(t * 14); k.q('maskW', { p: h.up(p, 1.15), fol: side, s: [1.25, 1.45], life: 0.9, er: 1, out: 0.5, b: 1.5, h: 1.15, u: (q, t) => { q.P.y += Y(t); q.P.x += W(t); } });
    k.s({ f: (u, t, x, out) => out.set(p.x + W(t) * u, p.y - 0.75 + Y(t) + u * 1.5, p.z), w: 1.7, wf: (u, x) => (1 - u * 0.72) * (1 - sm(0.35, 0.8, x) * (1 - u)), st: 1, fr: 0, c: '#d81e2c', c1: '#ff7a5a', life: 0.8, h: 1.2, out: 0.7 }); k.s({ f: (u, t, x, out) => out.set(p.x + W(t) + (u - 0.5) * 2.7, p.y + 0.4 + Y(t) + 0.2 * sin(t * 18) * (u - 0.5), p.z + 0.05), w: 0.55, wf: (u) => 0.5 + abs(u - 0.5) * 1.2, st: 1, fr: 0, c: '#ff5a4a', life: 0.72, h: 1.2, out: 0.6 });
    for (let i = 0; i < 7; i++) fx.sprite('flame', h.up(a, 0.6 + (i % 3) * 0.4), { size: r(0.7, 1.2), life: r(0.4, 0.7), color: i % 2 ? '#c04aff' : '#ff8a3a', vel: V(r(-0.7, 0.7), 2.8, 0), delay: 0.15 + r(0.3) }); k.after(0.4, () => rain(h, 'paper', h.up(a, 2.2), 9, { s: [0.2, 0.42], c: '#ffd23f', v: [1.5, 4] })); fx.light(a, { color: '#d06aff', r: 5, k: 1.4, life: 0.7 }); k.f('ringT', { p: a, fol: side, s: 4, c: HX, h: 1.4, life: 0.6, r: [0.2, 1] });
  },
  'pin-doll'(fx, c) { // năm cây kim đầu tròn cắm phập vào đối thủ, vòng bùa tím dưới chân
    const h = F(fx, c), { k, b } = h; for (let i = 0; i < 5; i++) { const f = -PI / 2 + (i - 2) * 0.62, D = V(cos(f + PI), 0.9, 0.35 + sin(f) * 0.2).normalize(), X = V((i - 2) * 0.62, 1.4 - abs(i - 2) * 0.22, 0.3).normalize(); k.q('needle', { p: h.up(b, 0.25), s: [0.2, 1.9], Y: X, d: i * 0.03, life: 0.5, c: '#ffe8ff', h: 1.9, add: 0.3, b: 1.6, out: 0.75, u: (q, t) => { q.P.addScaledVector(X, mix(3.2, 1.05, E.in(cl(t / 0.1)))); } }); k.q('ball', { p: h.up(b, 0.25), s: 0.46, d: i * 0.03, life: 0.5, c: ['#ff3a5a', '#4ab0ff', '#ffd23f'][i % 3], h: 1.6, b: 1.7, out: 0.75, u: (q, t) => { q.P.addScaledVector(X, mix(3.2, 1.05, E.in(cl(t / 0.1))) + 0.95); } }); } curse(fx, h);
  },
  'crow-peck'(fx, c) { // ba cái mỏ đen bổ xuống, lông quạ rơi
    const h = F(fx, c), { k, b, r } = h; for (let i = 0; i < 3; i++) { const Y = V((i - 1) * 0.5 - 0.3, 1, 0.2).normalize(); k.s({ f: (u, t, x, out) => { out.copy(b).addScaledVector(Y, 0.3 + (1 - u) * 1.9 + 2 * (1 - E.in(cl(t / 0.08)))); out.y += 0.2; out.x += 0.35 * (1 - u) ** 2; }, w: 0.62, wf: (u) => 1.03 - u, st: 1, fr: 0, c: '#1a1030', c1: '#8a6ae0', d: i * 0.08, life: 0.26, in: 0.02, h: 1.5 }); k.q('star4', { p: V(b.x + (i - 1) * 0.35, b.y + 0.4, b.z), s: 1.3, d: 0.08 + i * 0.08, life: 0.1, c: HXH, h: 2.4, add: 0.8, b: 2 }); }
    for (let i = 0; i < 8; i++) k.q('feather', { p: h.up(b, 0.6), s: [0.42, 1.15], tum: r(3, 7), v: h.rd(1.2).multiplyScalar(r(2, 4)), g: 3.4, dr: 1.8, life: 0.8, c: i % 3 ? '#4a3a7a' : '#a07aff', h: 1.1, out: 0.6 });
  },
  'dice'(fx, c) { // viên xí ngầu to lăn lộn rồi dừng, chấm loé
    const h = F(fx, c), { k, b, o } = h, p0 = o(b, -2.3, 0, 1.9), p1 = h.up(b, 1.0), n = max(1, min(6, c.part?.mem || 6)), bad = n === 1; slab(h, V(), 1.5, 1.5, bad ? '#ff4a3a' : '#f4f0ff', (t) => { const e = cl(t / 0.24); return [mix(p0.x, p1.x, e), mix(p0.y, p1.y, e) + sin(e * PI) * 0.9, mix(p0.z, p1.z, e), (1 - e) * 9.4]; }, { life: 0.75, out: 0.8, h: 1 });
    const D = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, 1], [-1, 1], [1, -1]], [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]][n]; for (const [x, y] of D) k.q('ball', { p: V(p1.x + x * 0.42, p1.y + y * 0.42, p1.z), s: 0.36, d: 0.23, life: 0.5, c: bad ? '#ffffff' : '#8a1cff', h: 1.6, b: 2, s0: 1.8, out: 0.8 }); k.q('ringT', { p: p1, s: 3.4, s0: 0.5, d: 0.23, life: 0.28, c: bad ? '#ff4a3a' : HX, h: 2, add: 0.8, b: 1.4 });
  },
  'cat-scratch'(fx, c) { // ba vệt cào cong tím và đôi mắt mèo loé trong bóng tối
    const h = F(fx, c), { k, b, a, side } = h; for (let i = 0; i < 3; i++) k.s({ f: (u, t, x, out) => { const w = (u - 0.5) * 3.2; out.set(b.x - h.sgn * w * 0.7 + (i - 1) * 0.5, b.y + 0.55 - w * 0.75 + 0.3 * sin(u * PI), b.z + 0.6 + (i - 1) * 0.15); }, w: 0.42, wf: (u) => sin(u * PI), c: '#a85aff', c1: '#ffd8ff', life: 0.34, d: i * 0.035, hd: (x) => cl(x * 4), tl: (x) => sm(0.5, 1, x), h: 2.6 });
    for (const s of [-1, 1]) k.q('needle', { p: h.up(a, 1.9), fol: side, s: [0.42, 0.95], rot: PI / 2 + s * 0.4, life: 0.42, c: '#b8ff4a', h: 2.4, add: 0.5, b: 1.6, u: (q, t) => { q.P.x += s * 0.55; q.kx = t > 0.18 && t < 0.24 ? 0.1 : 1; } });
  },
  'cheat-sheet'(fx, c) { // tờ phao gấp zíc zắc xoè dài từ mình sang đối thủ, chữ chạy
    const h = F(fx, c), { k, a, b, r } = h, A0 = h.up(a, 1.2), B0 = h.up(b, 0.9); k.s({ f: (u, t, x, out, j) => { out.lerpVectors(A0, B0, u); out.y += sin(u * PI) * 0.9 + (j % 4 < 2 ? 0.22 : -0.22); }, w: 1.0, wf: () => 1, st: 1, fr: 0, c: '#fff6e0', c1: '#ffffff', life: 0.58, hd: (x) => cl(x * 3.4), out: 0.72, h: 1.1 }); for (let i = 0; i < 2; i++) k.s({ f: (u, t, x, out) => { out.lerpVectors(A0, B0, u); out.y += sin(u * PI) * 0.9 + (i ? 0.25 : -0.2) + ((u * 14) % 1 > 0.5 ? 0.22 : 0); }, w: 0.12, wf: () => 1, c: HX, c1: '#ffffff', d: 0.1, life: 0.42, hd: (x) => cl(x * 2.4), h: 2.2 });
  },
  'hell-money'(fx, c) { // tiền âm phủ tung lên trời bay lả tả, bùa tím dưới chân
    const h = F(fx, c), { k, b, r } = h; for (let i = 0; i < 11; i++) { const vx = r(-3, 3), vy = r(5, 9.5), a0 = r(6), sp = r(-8, 8), f = r(9, 16); slab(h, h.up(b, 0.4), 0.78, 0.42, ['#6ae0b0', '#ff9ac8', '#ffd86a'][i % 3], (t) => [vx * t + 0.25 * sin(t * f), (vy * (1 - Math.exp(-2.4 * t))) / 2.4 - 1.2 * t * t, 0.4, a0 + sp * t], { wf: (u, x) => 0.25 + 0.75 * abs(cos(x * f)), d: r(0.06), life: r(0.7, 0.95), h: 1.3 }); } curse(fx, h);
  },
  'votive-fire'(fx, c) { // cột lửa cam tím phụt lên, giấy vàng cháy xoáy theo
    const h = F(fx, c), { k, a, b, r } = h; for (let i = 0; i < 5; i++) k.q('flame', { p: V(b.x + (i - 2) * 0.42, b.y + 0.5, b.z + 0.1), s: [1.15, 2.7 - abs(i - 2) * 0.5], d: abs(i - 2) * 0.03, life: 0.5, s0: 0.1, e: 'back', er: 0.95, out: 0.5, c: i % 2 ? '#c04aff' : '#ff9a4a', h: 1.7, b: 1, u: (q, t) => { q.ky = 1 + 0.15 * sin(t * 34 + i); q.P.y += t * 1.2; } }); for (let i = 0; i < 7; i++) { const f = i / 7 * TAU; k.q('paper', { p: b, s: 0.42, tum: 9, life: 0.7, d: 0.04, c: '#ffd23f', h: 1.6, u: (q, t, x) => { const e = f + t * 7; q.P.x += cos(e) * (0.7 + x); q.P.z += sin(e) * (0.7 + x); q.P.y += x * 3.2; } }); } fx.light(b, { color: '#e07aff', r: 4.5, k: 1.4, life: 0.4 });
  },
  'doom-stroke'(fx, c) { // bút lông quệt một nét gạch tên to đùng qua đối thủ, sân tối sầm
    const h = F(fx, c), { k, b, r } = h, y = b.y + 1.2; fx.dim?.(0.6, 0.6); k.s({ f: (u, t, x, out) => { out.set(b.x + (u - 0.5) * 8.4, y + (u - 0.5) * -2.6 + 0.25 * sin(u * 8), b.z + 0.8); }, w: 1.1, wf: (u) => 0.45 + 0.75 * sin(PI * min(1, u * 0.85 + 0.12)), st: 1, fr: 30, c: '#180820', c1: '#4a1478', life: 0.8, hd: (x) => cl(x * 5), out: 0.75, in: 0.01, h: 1.4 }); k.s({ f: (u, t, x, out) => { out.set(b.x + (u - 0.5) * 8.6, y - 0.48 + (u - 0.5) * -2.6 + 0.25 * sin(u * 8), b.z + 0.9); }, w: 0.22, wf: () => 1, c: HX, c1: HXH, life: 0.78, hd: (x) => cl(x * 5), h: 3 });
    k.after(0.2, () => { k.f('mill', { p: b, s: 8.5, c: HX, h: 1.8, add: 0.6, spin: -3, life: 0.8, r: [0.05, 1.05] }); k.q('burst', { p: h.up(b, 0.4), s: 5.2, life: 0.16, in: 0, c: HXH, h: 2.2, add: 0.5, b: 1.8 }); fx.ring(b, { r0: 0.8, r1: 6, color: HX, life: 0.45, width: 0.5 }); for (let i = 0; i < 14; i++) k.q('drop', { p: h.up(b, 0.8), s: r(0.3, 0.65), v: h.rd(1.3).multiplyScalar(r(4, 9)), g: 14, life: 0.75, c: '#2a0c40', h: 1.2, bo: 1 }); fx.shake(0.24, 0.35); fx.stop(0.07); fx.light(b, { color: HX, r: 7, k: 2.2, life: 0.4 }); });
  },
  'doom-tick'(fx, c) { // một nấc kim đồng hồ tím giật trên đầu đối thủ
    const h = F(fx, c), { k, foe, b } = h, p = h.up(b, 2.0); k.q('ringT', { p, fol: foe, s: 1.9, life: 0.5, c: HX, h: 1.8, b: 1.3, add: 0.5 }); k.q('needle', { p, fol: foe, s: [0.26, 0.95], life: 0.5, c: '#ffffff', h: 1.9, b: 1.6, u: (q, t) => { const f = -0.9 * E.back(cl(t / 0.14)); q.rr = f; q.P.x -= sin(f) * 0.4; q.P.y += cos(f) * 0.4; } });
  },
  'ouija'(fx, c) { // miếng cơ tím trượt một nấc quanh mình, chữ trên sàn sáng theo
    const h = F(fx, c), { k, a, side } = h, f0 = (c.part?.mem || 0) * 1.05, pos = (t) => f0 + 1.05 * E.io(cl(t / 0.25)); k.f('dongson', { p: a, fol: side, s: 4.8, c: HX, h: 1.3, add: 0.6, r: [0.55, 1], life: 0.6 }); k.q('drop', { p: a, fol: side, s: [1.0, 1.35], n: UP, life: 0.6, c: '#ffd87a', h: 1.7, b: 0.7, out: 0.75, u: (q, t) => { const f = pos(t); q.P.x += cos(f) * 1.75; q.P.z += sin(f) * 1.75; q.P.y -= 0.1; q.rr = -f - PI / 2; } }); k.s({ f: (u, t, x, out) => { const f = pos(t) - (1 - u) * 1.05 * cl(t / 0.25), p = fx.topPos(side); out.set(p.x + cos(f) * 1.75, p.y - 0.12, p.z + sin(f) * 1.75); }, w: 0.5, wf: (u) => u, st: 3, c: HX, c1: '#ffffff', life: 0.5, h: 2 });
  },
  'leech'(fx, c) { // vòi đỏ tím nối hai con quay, từng cục máu phồng chạy về mình
    const h = F(fx, c), { k, side, foe } = h; for (let i = 0; i < 2; i++) k.s({ f: (u, t, x, out) => { out.lerpVectors(fx.topPos(foe), fx.topPos(side), u); out.y += 0.3 + sin(u * PI) * (0.7 + i * 0.35) + 0.12 * sin(u * 14 - t * 20); }, w: i ? 0.3 : 0.62, wf: (u) => 0.7 + 0.45 * max(0, sin(u * 16 - 4)), st: 1, fr: 0, c: '#c01c5a', c1: '#7a1c9a', life: 0.75, out: 0.75, h: 1.5 }); for (let i = 0; i < 5; i++) k.q('ball', { p: h.b, s: 0.5, d: 0.05 + i * 0.09, life: 0.36, c: '#ff4a8a', h: 1.9, b: 1, u: (q, t, x) => { q.P.lerpVectors(fx.topPos(foe), fx.topPos(side), x); q.P.y += 0.3 + sin(x * PI) * 0.7; } }); k.q('ringB', { p: h.m, n: h.d, s: 1.7, s0: 1.5, s1: 0.7, life: 0.4, c: '#ff6aa0', h: 1.7, b: 1 });
  },
  'well-drip'(fx, c) { // vài giọt tím rút từ đối thủ rơi tõm xuống miệng giếng sáng
    const h = F(fx, c), { k, a, b, side, r } = h; for (let i = 0; i < 6; i++) k.q('drop', { p: b, s: [0.32, 0.5], d: i * 0.03, life: 0.42, c: '#a86aff', h: 1.9, b: 1, u: (q, t, x) => { q.P.lerpVectors(b, fx.topPos(side), E.in(x)); q.P.y += sin(x * PI) * 1.7; } }); k.f('ringT', { p: a, fol: side, s: 3, c: '#8a5aff', h: 1.6, d: 0.3, life: 0.4, r: [0.1, 1] });
  },
  'well-rise'(fx, c) { // cột nước tím phun thẳng từ dưới chân, xoáy hai vòng quanh mình
    const h = F(fx, c), { k, a, side, r } = h; for (let j = 0; j < 3; j++) k.s({ f: (u, t, x, out) => { const f = u * 8 + t * 9 + j * TAU / 3, rr = 1.55 - u * 0.5, p = fx.topPos(side); out.set(p.x + cos(f) * rr, p.y - 0.8 + u * 3.6 * E.out(cl(x * 2)), p.z + sin(f) * rr); }, w: 0.55, st: 3, c: '#7a4aff', c1: '#e0d0ff', life: 0.85, h: 2, d: j * 0.03, wf: (u) => 1.1 - u * 0.7 }); k.f('ringB', { p: a, fol: side, s: 5, c: '#9a6aff', h: 1.8, life: 0.7, r: [0.1, 1] }); for (let i = 0; i < 10; i++) k.q('drop', { p: h.up(a, 0.4), s: r(0.25, 0.45), v: V(r(-2, 2), r(6, 9), r(-2, 2)), g: 16, life: 0.85, c: '#c8a8ff', h: 1.6, bo: 1 }); fx.light(a, { color: '#9a5aff', r: 5.5, k: 1.6, life: 0.6 }); fx.wave(a, { k: 1.2, r: 5 });
  },
  'scissors'(fx, c) { // hai lưỡi kéo khép cái xoẹt, sợi tơ hồng đứt đôi
    const h = F(fx, c), { k, b } = h, p = V(b.x, b.y + 0.5, b.z + 0.4); for (const s of [-1, 1]) k.q('sword', { p, s: [0.95, 4.6], life: 0.42, in: 0.03, out: 0.72, c: '#f0e8ff', h: 1.6, b: 2, u: (q, t) => { const f = s * mix(0.85, 0.07, E.in(cl(t / 0.1))); q.rr = f; q.P.x -= sin(f) * 0.9; q.P.y += cos(f) * 0.9 - 0.7; } });
    for (const s of [-1, 1]) k.s({ f: (u, t, x, out) => { const e = E.out(cl((t - 0.1) / 0.3)); out.set(b.x + s * (0.1 + e * 0.7 + u * 2.3), b.y + 0.7 + sin(u * 5) * 0.2 - e * u * 0.2 + (1 - u) * e * 0.8, b.z + 0.5); }, w: 0.17, wf: () => 1, st: 1, fr: 40, c: '#ff2a4a', life: 0.55, h: 1.6 }); k.after(0.1, () => { k.q('star4', { p, s: 3, life: 0.12, c: '#ffffff', h: 3, add: 0.8, b: 2.4 }); });
  },
  'ferry'(fx, c) { // sân tối, sông tím dâng quanh mình, đèn hồn nổi lên, mái chèo quạt sương
    const h = F(fx, c), { k, a, side, r } = h; fx.dim?.(0.5, 0.9); k.f('ringB', { p: a, fol: side, s: 8, c: '#6a2ae0', h: 1.8, life: 1.3, r: [0.05, 1.05] }); for (let j = 0; j < 4; j++) k.s({ f: (u, t, x, out) => { const f = (u - 0.5) * 2.6 + j * TAU / 4 + t * 0.9, rr = 2.0 + j * 0.28; const p = fx.topPos(side); out.set(p.x + cos(f) * rr, 0, p.z + sin(f) * rr); out.y = floorY(out.x, out.z) + 0.25 + 0.14 * sin(u * 16 - t * 9); }, w: 0.85, st: 3, c: '#8a4aff', c1: '#e8c8ff', life: 1.2, h: 1.7, wf: (u) => sin(u * PI) });
    for (let i = 0; i < 7; i++) { const f = i / 7 * TAU; k.q('flame', { p: V(a.x + cos(f) * 1.7, a.y + 0.2, a.z + sin(f) * 1.7), s: [0.6, 0.95], d: i * 0.05, life: 1, c: i % 2 ? '#e08aff' : '#8ad0ff', h: 2, v: V(0, 1.5, 0), b: 0.8, s0: 0.2, e: 'back' }); } for (let i = 0; i < 5; i++) fx.sprite('smoke', V(a.x + r(-1.6, 1.6), a.y, a.z + r(-1.6, 1.6)), { size: 1.8, life: 1.1, color: '#5a3a9a', vel: V(0, 1, 0), alpha: 0.6, add: 0 }); fx.light(a, { color: '#a05aff', r: 7, k: 2, life: 1 }); fx.stop(0.08); fx.wave(a, { k: 1.6, r: 7 });
  },
  'ferry-oar'(fx, c) { // một nhát chèo quạt ngang, bọt nước tím tạt theo
    const h = F(fx, c), { k, m, d, n, r } = h; k.s({ f: (u, t, x, out) => { const f = (u - 0.5) * 2.5; out.copy(m).addScaledVector(d, cos(f) * 1.5 - 1.3).addScaledVector(n, sin(f) * 2.1); out.y += 0.35; }, w: 1.05, wf: (u) => sin(u * PI) ** 0.7, st: 3, c: '#7a4aff', c1: '#f0e0ff', life: 0.42, hd: (x) => cl(x * 3.4), h: 2.1 }); for (let i = 0; i < 7; i++) k.q('drop', { p: h.up(m, 0.3), s: r(0.2, 0.4), v: h.rd(1.2).multiplyScalar(r(3, 5)), g: 13, life: 0.55, c: '#c8a0ff', h: 1.7, bo: 1 });
  },
  'puppets'(fx, c) { // bốn sợi dây giật từ trên cao, mấy con rối nhún nhảy quanh mình
    const h = F(fx, c), { k, a, side } = h, C = ['#d81e2c', '#ff9a2a', '#2f8fd0', '#3aa04a']; for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 1.15, hop = (t) => 0.55 * abs(sin(t * 12 + i * 1.2)) * (1 - cl(t / 0.75)); k.q(['maskR', 'fish', 'maskW', 'maskK'][i], { p: V(a.x + x, a.y + 1.35, a.z + 0.4), fol: side, s: [1.0, 1.15], life: 0.75, s0: 0.3, e: 'back', h: 1.2, b: 1.4, out: 0.8, u: (q, t) => { q.P.y += hop(t); q.rr = 0.25 * sin(t * 15 + i); } }); k.s({ f: (u, t, q, out) => { const p = fx.topPos(side); out.set(p.x + x * (1 + u * 0.25), p.y + 1.9 + hop(t) + u * 4.5, p.z + 0.4); }, w: 0.09, wf: () => 1, c: '#fff0d0', life: 0.7, h: 1.5 }); if (i !== 1) k.s({ f: (u, t, q, out) => { const p = fx.topPos(side); out.set(p.x + x, p.y + 0.35 + hop(t) + u * 0.75, p.z + 0.3); }, w: 0.95, wf: (u) => 1 - u * 0.6, st: 1, fr: 0, c: C[i], life: 0.75, out: 0.8, h: 1.2 }); } k.f('ringT', { p: a, fol: side, s: 4.4, c: '#5affd8', h: 1.4, life: 0.6, r: [0.2, 1] });
  },
  'tentacles'(fx, c) { // vòi bạch tuộc trồi lên quấn vòng quanh đối thủ
    const h = F(fx, c), { k, foe, b } = h, n = min(8, c.part?.arms || 4); for (let i = 0; i < n; i++) { const f0 = i / n * TAU; k.s({ f: (u, t, x, out) => { const f = f0 + u * 2.4 + t * 0.8, rr = mix(2.2, 0.75, u), p = fx.topPos(foe); out.set(p.x + cos(f) * rr, p.y - 0.75 + 2.0 * sin(u * 2.3) * E.out(cl(x * 3)), p.z + sin(f) * rr); }, w: 0.62, wf: (u) => 1.05 - u * 0.95, st: 1, fr: 34, c: '#7a2ad0', c1: '#ff9af0', life: 0.62, d: i * 0.018, hd: (x) => E.out(cl(x * 3)), out: 0.75, h: 1.6 }); } k.f('splat', { p: b, s: 3.6, c: '#5a1ca0', h: 1.3, add: 0.2, life: 0.6, s0: 0.4 });
  },
  'ink-cloud'(fx, c) { // mực đen tím phụt tung toé che lấy mình
    const h = F(fx, c), { k, a, side, r } = h; k.f('splat', { p: a, s: 7, c: '#1a0a30', h: 1, add: 0, life: 1.2, s0: 0.3, e: 'back', hot: 0 }); for (let i = 0; i < 9; i++) { const f = i / 9 * TAU; k.q('puff', { p: a, fol: side, s: r(1.6, 2.4), s0: 0.3, life: 0.95, c: i % 2 ? '#2a1450' : '#4a1c80', h: 1.1, a: 0.9, out: 0.5, b: 0.6, u: (q, t, x) => { const e = E.out(x); q.P.x += cos(f + t) * 1.7 * e; q.P.z += sin(f + t) * 1.7 * e; q.P.y += 0.2 + 0.9 * e; } }); } rain(h, 'drop', h.up(a, 0.4), 10, { s: [0.3, 0.6], c: '#3a1470', v: [4, 8] }); curse(fx, h);
  },
};

const BUILD = {
  'coc-ngam-tien': coc, 'cuc-gach-xep-hang': cucGach, 'banh-chung': banhChung, 'nghe-da': ngheDa, 'chau-xuong-rong': xuongRong, 'vai-dua': vaiDua, 'u-moi': uMoi,
  'xe-lu': xeLu, 'nha-ong': nhaOng, 'cua-da': cuaDa, 'cong-lang': congLang, 'xe-rua': xeRua, 'voi-chin-nga': voi, 'ruong-bac-thang': ruong, 'thanh-co-loa': coLoa, 'hoa-thach': hoaThach,
  'hinh-nhan': hinhNhan, 'bup-be-ghim': bupBe, 'qua-mo': qua, 'xi-ngau': xiNgau, 'meo-mun': meo, 'phao-thi': phaoThi, 'tien-am-phu': tienAmPhu,
  'lo-hoa-vang': loHoaVang, 'so-nam-tao': soNamTao, 'ban-cau-co': cauCo, 'dia-doi': dia, 'gieng-can': gieng, 'keo-cat-duyen': keo, 'do-vong-xuyen': doNgang, 'roi-nuoc': roiNuoc, 'bach-tuoc': bachTuoc,
};


const LOD = {'coc-ngam-tien': [1,1,1,0.58], 'nghe-da': [1,1,1,0.88], 'chau-xuong-rong': [1,1,0.88,0.7], 'vai-dua': [1,1,1,0.88], 'u-moi': [1,1,1,0.88], 'cong-lang': [1,1,1,0.58], 'voi-chin-nga': [0.88,0.76,0.66,0.58], 'ruong-bac-thang': [1,1,1,0.7], 'hoa-thach': [1,1,1,0.88], 'xi-ngau': [1,1,1,0.88], 'dia-doi': [1,1,1,0.88], 'do-vong-xuyen': [1,1,0.88,0.64], 'roi-nuoc': [1,0.82,0.52,0.34], 'bach-tuoc': [0.88,0.76,0.52,0.46]};
export const RAW = BUILD, setQ = (x) => { Q = x; };
export default { build: Object.fromEntries(Object.entries(BUILD).map(([id, f]) => [id, (b, t) => { Q = LOD[id]?.[t] || 1; f(b, t); Q = 1; }])), sig: SIG };
