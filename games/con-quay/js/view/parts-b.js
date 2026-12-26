// 21 part vòng của ba hệ Đất, Ám, Thép. Mỗi part tự có dáng riêng; các hàm ở đầu tệp chỉ là dụng cụ nặn khối, không phải hoạ tiết dùng chung.
// Hệ cục bộ khi dựng ở góc 0: +x hướng ra ngoài, +y hướng lên, +z là chiều lao tới (mép đón đòn).
import { THREE, DEG, TAU, plate, sector, arcPts, lathe, cyl, ball, gem, torus, tube, horn, polar, seeded, MATS, rec } from './kit.js';
import { toCreasedNormals } from './crease.js';

// Gương thật: kim loại nhẵn không vân, riêng cho mảnh gương, bi thép và thuỷ ngân.
MATS.mirror ||= new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.05, envMapIntensity: 1.35 });

const { sin, cos, abs, max, min, sqrt, PI } = Math;
const H = (size) => (size * 30 - 1.6) * DEG;
const mix = (a, b, t) => a + (b - a) * t;
const P = (r, a, y) => [r * cos(a), y, r * sin(a)];
const DAT = '#e0a63a', DATH = '#ffd36b', AM = '#7414ff', AMH = '#8a2eff', STEEL = '#c4ceda', GUN = '#39424f', ICE = '#9fd8ff';

function geoOf(tris, crease = 40) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
  g.computeVertexNormals();
  return crease ? toCreasedNormals(g, crease * DEG) : g;
}
const quad = (o, a, b, c, d) => { o.push(...a, ...b, ...c, ...a, ...c, ...d); };
const tri = (o, a, b, c) => { o.push(...a, ...b, ...c); };

// Mặt để vẽ hoạ tiết: (u, v, h) thuận tay phải, h là pháp tuyến. onRing: u dài theo cung tại r = 0.77, v theo bán kính.
const onRing = (y) => (u, v, h) => P(0.77 + v, u / 0.77, y + h);
const flat = (u, v, h) => [v, h, u];

/** Nét nổi vát cạnh chạy theo đường cong trên một mặt: dùng cho nét cọ, khắc, gân, vết nứt. */
function stroke(M, pts, w, h = 0.01, n = 8, { base = -0.012, straight = false } = {}) {
  const v3 = pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), W = typeof w === 'function' ? w : () => w, o = [], rows = [];
  let at, tg;
  if (straight) {
    n = pts.length - 1; at = (i) => v3[i];
    tg = (i) => new THREE.Vector3().subVectors(v3[min(n, i + 1)], v3[max(0, i - 1)]).normalize();
  } else { const c = new THREE.CatmullRomCurve3(v3); at = (i) => c.getPoint(i / n); tg = (i) => c.getTangent(i / n); }
  for (let i = 0; i <= n; i++) {
    const p = at(i), t = tg(i), k = W(i / n), q = k * 0.68;
    rows.push([M(p.x - t.y * k, p.y + t.x * k, base), M(p.x - t.y * q, p.y + t.x * q, h), M(p.x + t.y * q, p.y - t.x * q, h), M(p.x + t.y * k, p.y - t.x * k, base)]);
  }
  for (let i = 0; i < n; i++) { const a = rows[i], b = rows[i + 1]; for (let j = 0; j < 3; j++) quad(o, a[j], a[j + 1], b[j + 1], b[j]); }
  const s = rows[0], e = rows[n];
  if (W(0) > 1e-4) quad(o, s[1], s[0], s[3], s[2]);
  if (W(1) > 1e-4) quad(o, e[2], e[3], e[0], e[1]);
  return geoOf(o, 35);
}
const leafW = (k) => (t) => k * sin(PI * min(1, t * 0.96 + 0.02)) ** 0.8;
const tapW = (k, e = 0.0) => (t) => mix(k, e, t);

/** Tấm đa giác có vai vát, bám theo mặt cong M. */
const facet = rec(function facet(M, pts, h0, h1, inset = 0.75, base = -0.02, lift = 0) {
  let A = 0; const n = pts.length;
  for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; A += p[0] * q[1] - q[0] * p[1]; }
  if (A < 0) pts = [...pts].reverse();
  const cx = pts.reduce((s, p) => s + p[0], 0) / n, cy = pts.reduce((s, p) => s + p[1], 0) / n, o = [];
  const at = (p, k, h) => M(cx + (p[0] - cx) * k, cy + (p[1] - cy) * k, h), c = M(cx, cy, h1 + lift);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    quad(o, at(p, 1, base), at(q, 1, base), at(q, 1, h0), at(p, 1, h0));
    quad(o, at(p, 1, h0), at(q, 1, h0), at(q, inset, h1), at(p, inset, h1));
    tri(o, at(p, inset, h1), at(q, inset, h1), c);
  }
  return geoOf(o, 24);
});
/** Quét tiết diện kín [[r,y]...] (ngược chiều kim) dọc cung. */
const loft = rec(function loft(a0, a1, n, prof, crease = 40) {
  const o = [], rows = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = mix(a0, a1, t); rows.push(prof(t, a).map(([r, y]) => P(r, a, y))); }
  const m = rows[0].length;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = (j + 1) % m; quad(o, rows[i][j], rows[i][k], rows[i + 1][k], rows[i + 1][j]); }
  for (const [row, s] of [[rows[0], 0], [rows[n], 1]]) {
    const c = [0, 1, 2].map((d) => row.reduce((q, p) => q + p[d], 0) / m);
    for (let j = 0; j < m; j++) { const k = (j + 1) % m; s ? tri(o, row[j], row[k], c) : tri(o, row[k], row[j], c); }
  }
  return geoOf(o, crease);
});
const oval = (r, y, rr, ry, m = 14, e = 1) => { const f = (v) => Math.sign(v) * abs(v) ** e; return Array.from({ length: m }, (_, j) => { const a = j / m * TAU; return [r + rr * f(cos(a)), y + ry * f(sin(a))]; }); };
/** Khối tám cạnh theo trục x: stations [x, nửa rộng z, nửa cao y, vát]. */
function barX(st, cy = 0, crease = 25) {
  const o = [], rows = st.map(([x, w, h, c]) => [[w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c], [-w + c, -h], [w - c, -h]].map(([z, y]) => [x, cy + y, z]));
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < 8; j++) { const k = (j + 1) % 8; quad(o, rows[i][k], rows[i][j], rows[i + 1][j], rows[i + 1][k]); }
  for (let j = 1; j < 7; j++) { const a = rows[0], b = rows[rows.length - 1]; tri(o, a[0], a[j], a[j + 1]); tri(o, b[0], b[j + 1], b[j]); }
  return geoOf(o, crease);
}
const ngon = (n, r, rot = 0, x = 0, z = 0) => Array.from({ length: n }, (_, i) => [x + r * cos(i / n * TAU + rot), z + r * sin(i / n * TAU + rot)]);
const starPts = (n, R, r, rot = 0) => Array.from({ length: n * 2 }, (_, i) => polar(i % 2 ? r : R, i / (n * 2) * TAU + rot));
/** Sao chạm khối: đỉnh giữa cao, mỗi cánh có sống. */
function starGeo(n, R, r, h) {
  const p = starPts(n, R, r), o = [];
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; tri(o, [a[0], 0, a[1]], [0, h, 0], [b[0], 0, b[1]]); }
  return geoOf(o, 0);
}
const dome = (s, h = s * 0.85, seg = 12) => lathe([[s, 0], [s * 0.96, h * 0.35], [s * 0.76, h * 0.7], [s * 0.42, h * 0.93], [0.0001, h]], seg);
const hexBolt = (b, r, a, y, s, color) => {
  b.add('metal', cyl(s * 1.45, s * 1.35, 0.014, 14), GUN, { at: [r, y + 0.007, 0], spin: a });
  b.add('metal', plate(ngon(6, s, 0.4), { y: y + 0.012, h: s * 0.75, bevel: s * 0.2, seg: 1 }), color, { at: [r, 0, 0], spin: a });
};
/** Ma trận đặt vật dựng ở hệ (phải, lên, trước) vào hệ con quay. */
const basis = (o, X, Y, Z) => new THREE.Matrix4().makeBasis(new THREE.Vector3(...X), new THREE.Vector3(...Y), new THREE.Vector3(...Z)).setPosition(...o);
const xf = (g, m) => g.clone().applyMatrix4(m);
const ell = (x, y, z, rx, ry, rz, w = 14, h = 10) => ball(1, w, h).scale(rx, ry, rz).translate(x, y, z);
/** Dời đỉnh của một nhóm con: prep(x, z) tính sẵn 3 số cho mỗi đỉnh một lần, move() chỉ chạy lại khi tham số đổi. */
function warper(sub, prep, move) {
  let last = null, list = null;
  return (k) => {
    if (last !== null && abs(k - last) < 0.004) return;
    last = k;
    list ||= sub.group.children.map((m) => { const at = m.geometry.attributes.position, p = at.array, d = new Float32Array(p.length); for (let j = 0; j < p.length; j += 3) d.set(prep(p[j], p[j + 2]), j); return [at, d]; });
    for (const [at, d] of list) { move(d, at.array, k); at.needsUpdate = true; }
  };
}
/** Giá trị đuổi theo đích theo thời gian thật; lần gọi đầu nhảy thẳng tới đích để ảnh tĩnh đúng trạng thái. */
const chase = (rate) => { let cur = null, last = 0; return (t, goal) => { const dt = max(0, min(0.1, t - last)); last = t; cur = cur === null ? goal : cur + (goal - cur) * (1 - Math.exp(-rate * dt)); return cur; }; };

// ═════════════ ĐẤT
/** Chim Lạc bay về +u: mỏ dài, mào ngược, cánh tam giác, đuôi xoè. */
function lacBird(b, M, u, v, s, color, h = 0.016) {
  const p = (l) => l.map(([x, y]) => [u + x * s, v + y * s]), a = (l, w, n) => b.add('metal', stroke(M, p(l), (t) => w(t) * s, h, n), color);
  a([[-0.42, -0.02], [-0.1, 0], [0.18, 0.04]], (t) => 0.025 + 0.105 * sin(PI * t), 6);
  a([[0.12, 0.02], [0.3, 0.12], [0.62, 0.05]], (t) => 0.055 * (1 - t) + 0.012, 5);
  a([[0.32, 0.12], [0.16, 0.26], [-0.06, 0.28]], tapW(0.034, 0.008), 4);
  a([[0.06, 0.0], [-0.06, 0.24], [-0.26, 0.42]], tapW(0.135, 0.02), 4);
  a([[-0.34, 0], [-0.66, 0.1]], tapW(0.03, 0.05), 2); a([[-0.34, -0.03], [-0.68, -0.06]], tapW(0.03, 0.05), 2);
  a([[-0.05, -0.06], [-0.34, -0.2]], tapW(0.026, 0.012), 2);
}
function trongDong(b, tier) {
  const h = H(3), pat = '#143c33', br = '#a86a26', hi = '#e9b45a', M = onRing(0.062);
  b.add('metal', loft(-h, h, 44, () => [[0.53, -0.12], [0.86, -0.12], [0.88, -0.1], [0.84, -0.05], [0.87, 0], [0.985, 0.03], [1.0, 0.05], [0.985, 0.072], [0.93, 0.076], [0.92, 0.058], [0.58, 0.058], [0.575, 0.085], [0.53, 0.085]]), '#8c5620');
  b.add('metal', sector(0.695, 0.875, -h + 0.02, h - 0.02, { y: 0.05, h: 0.013, bevel: 0, n: 40 }), pat);
  for (const r of [0.602, 0.688, 0.88]) b.add('metal', sector(r, r + 0.011, -h + 0.01, h - 0.01, { y: 0.05, h: 0.024, bevel: 0.004, seg: 1, n: 40 }), b.trim);
  // Vành răng cưa và vành chấm dải ngoài, hai bên mặt trống
  for (const s of [-1, 1]) {
    for (let i = 0; i < 17; i++) {
      const u = s * (0.29 + i * 0.053), hu = 0.021;
      b.add('metal', facet(M, [[u - hu, -0.158], [u + hu, -0.158], [u, -0.092]], 0.004, 0.012, 0.6), hi);
      if (i % 2 === 0) b.add('metal', dome(0.014, 0.013, 7), hi, { at: [0.953, 0.074, 0], spin: s * (0.36 + i * 0.0715) });
    }
    for (let i = 0; i < 3; i++) lacBird(b, M, s * (0.43 + i * 0.275), -0.022, 0.215, '#ffd884', 0.02);
    // Quai thừng bện ở thân trống
    for (const d of [0.5, 1.1]) for (const e of [-0.028, 0.028]) b.add('metal', tube([[0.85, -0.075, e], [1.0, -0.06, e], [1.05, 0, e], [0.985, 0.045, e]], 0.017, 8, 6), e > 0 ? b.trim : br, { spin: s * d });
  }
  const s = b.sub(); s.group.position.set(0.795, 0, 0);
  s.add('metal', lathe([[0.2, -0.06], [0.185, 0.02], [0.2, 0.07], [0.262, 0.11], [0.285, 0.14], [0.285, 0.165], [0.272, 0.178]], 40), br, { to: '#7a4a1a' });
  s.add('metal', cyl(0.272, 0.272, 0.01, 40), pat, { at: [0, 0.172, 0] });
  for (const [r, w, c] of [[0.268, 0.012, b.trim], [0.2, 0.006, hi], [0.148, 0.007, hi]]) s.add('metal', torus(r, w, 6, 40), c, { at: [0, 0.178, 0] });
  s.add('metal', starGeo(12, 0.142, 0.05, 0.034), '#ffcf70', { at: [0, 0.177, 0] });
  for (let i = 0; i < 12; i++) s.add('metal', facet(flat, [[-0.012, 0.11], [0.012, 0.11], [0, 0.138]], 0.004, 0.008, 0.6), br, { at: [0, 0.178, 0], spin: (i + 0.5) / 12 * TAU });
  for (let i = 0; i < 22; i++) s.add('metal', facet(flat, [[-0.017, 0.156], [0.017, 0.156], [0, 0.192]], 0.005, 0.011, 0.6), hi, { at: [0, 0.178, 0], spin: i / 22 * TAU });
  const D = (u, v, y) => P(0.232 + v, u / 0.232, y);
  for (let i = 0; i < 6; i++) lacBird(s, (u, v, y) => { const p = D(u, v, y); return [p[0], p[1] + 0.178, p[2]]; }, i / 6 * TAU * 0.232, -0.006, 0.085, hi, 0.011);
  s.add('glow', dome(0.027, 0.02, 10), DATH, { at: [0, 0.2, 0], k: 2 });
  s.add('glow', torus(0.209, 0.004, 5, 40), DAT, { at: [0, 0.179, 0], k: 1.8 });
  // Cóc trên vành trống: chỉ có từ bậc Vàng, đúng kiểu trống Hữu Lũng
  if (tier >= 2) for (const a of [-1.26, -0.72, 0.72, 1.26]) {
    const c = tier > 2 ? '#fff0c0' : hi, F = { at: [0.952, 0.076, 0], spin: a };
    b.add('metal', ell(0, 0.024, 0, 0.03, 0.026, 0.042, 10, 7), c, F); b.add('metal', ell(0, 0.034, 0.036, 0.023, 0.02, 0.024, 8, 6), c, F);
    for (const x of [-1, 1]) { b.add('metal', ball(0.009, 6, 5), c, { at: [0.952 + x * 0.015, 0.128, 0.04], spin: a }); b.add('metal', ell(x * 0.03, 0.012, -0.02, 0.013, 0.013, 0.028, 7, 5), c, F); }
  }
  if (tier > 2) for (let i = 0; i < 12; i++) s.add('glow', gem(0.014), DATH, { at: [0.285, 0.15, 0], spin: i / 12 * TAU, k: 2.2 });
  b.anim((t, st) => { const f = st.flash || 0; s.group.position.y = -0.035 * f * abs(cos(t * 40)); s.group.scale.setScalar(1 + 0.05 * f); });
}

function gachBatTrang(b, tier) {
  const h = H(1), rnd = seeded(5), clay = ['#8f3517', '#7a2a12', '#a5451f', '#6c2410'], blue = '#0d2390', sky = '#3f74dc';
  b.add('metal', sector(0.52, 0.58, -h, h, { y: -0.12, h: 0.2, bevel: 0.014 }), b.trim);
  b.add('matte', sector(0.57, 0.93, -h, h, { y: -0.115, h: 0.13, bevel: 0.01 }), '#8f7c62');
  // Tường gạch nung hai hàng so le, mép ngoài gồ ghề
  for (const [y, n, off] of [[-0.12, 4, 0], [-0.045, 5, -0.5]]) for (let i = 0; i < n; i++) {
    const w = 2 * h / 4, a0 = max(-h, -h + (i + off) * w), a1 = min(h, -h + (i + 1 + off) * w), g = 0.012;
    b.add('matte', sector(0.6, 0.955 + rnd() * 0.05, a0 + g, a1 - g, { y, h: 0.066, bevel: 0.012, seg: 1, n: 5 }), clay[(i + (off ? 2 : 0)) % 4]);
  }
  for (const s of [-1, 1]) { b.add('matte', sector(0.61, 0.74, s * 0.41 - 0.075, s * 0.41 + 0.075, { y: 0.03, h: 0.06, bevel: 0.012, seg: 1, n: 4 }), clay[2]); b.add('matte', sector(0.79, 0.93, s * 0.42 - 0.07, s * 0.42 + 0.07, { y: 0.03, h: 0.045, bevel: 0.012, seg: 1, n: 4 }), clay[0]); }
  // Mảnh men còn lại sau khi viên gạch vỡ
  for (const [x, z, r, a] of [[0.7, -0.13, 0.075, 0.3], [0.86, -0.08, 0.06, 1.2], [0.74, 0.1, 0.085, 2], [0.88, 0.13, 0.05, 0.5]]) {
    b.add('gloss', plate(ngon(4, r, a, x, z).map(([p, q], i) => [p + (i % 2) * 0.02, q]), { y: 0.026, h: 0.03, bevel: 0.006, seg: 1 }), '#eef0ea');
    b.add('gloss', plate(ngon(3, r * 0.5, a, x, z), { y: 0.054, h: 0.008, bevel: 0 }), blue);
  }
  const place = (s) => { s.group.position.set(0.785, 0.084, 0); s.group.rotation.z = -0.34; };
  const s = b.sub(), c = b.sub(), sq = (r) => [[-r, -r], [r, -r], [r, r], [-r, r]], M = (u, v, y) => [v, 0.052 + y, u];
  place(s); place(c);
  s.add('gloss', plate(sq(0.238), { y: -0.035, h: 0.05, bevel: 0.01, seg: 1 }), '#7d2f12');
  s.add('gloss', plate(sq(0.232), { y: 0.006, h: 0.046, bevel: 0.018, seg: 3 }), '#f3f3ea');
  const bl = (pts, w, n = 6, col = blue, hh = 0.007) => s.add('gloss', stroke(M, pts, w, hh, n), col);
  s.add('gloss', plate(sq(0.205), { y: 0.046, h: 0.013, bevel: 0.003, seg: 1, holes: [sq(0.19)] }), blue);
  s.add('gloss', plate(sq(0.18), { y: 0.046, h: 0.012, bevel: 0.003, seg: 1, holes: [sq(0.174)] }), sky);
  // Bông sen giữa: cánh nhạt phía sau, cánh đậm phía trước, nhuỵ vàng men
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, q = [cos(a), sin(a)]; bl([[q[0] * 0.035, q[1] * 0.035], [q[0] * 0.128, q[1] * 0.128]], leafW(0.031), 5, sky, 0.005); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = [cos(a), sin(a)]; bl([[q[0] * 0.026, q[1] * 0.026], [q[0] * 0.105, q[1] * 0.105]], leafW(0.024), 5, blue, 0.011); }
  s.add('gloss', dome(0.026, 0.016, 10), '#f0b93a', { at: [0, 0.056, 0] });
  // Bốn góc: dây lá cuốn
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const q = (l) => l.map(([u, v]) => [u * x, v * z]);
    bl(q([[0.165, 0.07], [0.163, 0.13], [0.135, 0.157], [0.112, 0.138], [0.13, 0.12]]), tapW(0.008, 0.005), 7);
    bl(q([[0.07, 0.165], [0.1, 0.168], [0.13, 0.16]]), tapW(0.003, 0.008), 3); bl(q([[0.162, 0.1], [0.137, 0.092]]), leafW(0.011), 4);
  }
  if (tier >= 2) for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) s.add('metal', plate([[0.243, 0.243], [0.243, 0.15], [0.15, 0.243]].map(([p, q]) => [p * x, q * z]), { y: 0.0, h: 0.062, bevel: 0.008, seg: 1 }), b.trim);
  if (tier > 2) for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) s.add('metal', gem(0.018), '#7ff0ff', { at: [x * 0.212, 0.066, z * 0.212] });
  b.add('glow', sector(0.955, 0.965, -h + 0.03, h - 0.03, { y: -0.05, h: 0.007, bevel: 0, n: 10 }), DAT, { k: 2 });
  for (const l of [[[-0.228, 0.055], [-0.15, 0.085], [-0.1, 0.02], [0.0, 0.03], [0.05, -0.04], [0.15, -0.03], [0.228, -0.09]], [[0.0, 0.03], [0.03, 0.12], [-0.01, 0.17], [0.025, 0.228]], [[0.05, -0.04], [0.02, -0.13], [0.055, -0.228]]]) {
    c.add('matte', stroke(M, l, (t) => 0.011, 0.014, 0, { straight: true }), '#2b1a14'); c.add('glow', stroke(M, l, () => 0.0045, 0.018, 0, { straight: true }), DATH, { k: 1.8 });
  }
  const full = [2, 2, 3, 4][tier];
  b.anim((t, st) => {
    const hp = st.hp ?? full, k = 1 - hp / full, f = st.flash || 0;
    s.group.visible = hp > 0; c.group.visible = hp > 0 && hp < full;
    for (const g of [s.group, c.group]) { g.rotation.set(0.05 * k * 3, 0.14 * k, -0.34 - 0.05 * k); g.position.y = 0.084 - 0.03 * f; }
  });
}

function maiRua(b, tier) {
  const h = H(2), jade = '#12e878', L = h * 0.765;
  const Y = (u, v) => 0.0 + 0.158 * max(0, 1 - (abs(v) / 0.25) ** 2.3) ** 0.75 * max(0, 1 - (abs(u) / (L + 0.03)) ** 5) ** 0.6;
  const M = (u, v, y) => { const s = Math.sign(v) * (abs(v) / 0.25) ** 3 * 0.8; return P(0.755 + v + y * s, u / 0.765, Y(u, v) + y); };
  // Yếm và diềm mai: mép ngoài lượn theo từng tấm bìa
  b.add('gloss', sector(0.53, 0.94, -h, h, { y: -0.12, h: 0.09, bevel: 0.03 }), '#8a5a1e', { to: '#4a300e', axis: 'r' });
  const N = 11;
  for (let i = 0; i < N; i++) {
    const a0 = -h + i * 2 * h / N, a1 = a0 + 2 * h / N, am = (a0 + a1) / 2;
    b.add('gloss', plate([P(0.9, a0 + 0.008, 0), P(0.985, a0 + 0.008, 0), P(1.03, am + 0.02, 0), P(0.985, a1 - 0.008, 0), P(0.9, a1 - 0.008, 0)].map((p) => [p[0], p[2]]), { y: -0.05, h: 0.062, bevel: 0.016, seg: 1 }), i % 2 ? '#1c2a0c' : '#2a3a10');
  }
  b.add('metal', sector(0.525, 0.56, -h, h, { y: -0.05, h: 0.07, bevel: 0.012 }), b.trim);
  // Lớp ngọc phát sáng nằm dưới, lộ ra ở rãnh giữa các vảy
  const o = [], nu = 30, nv = 10, G = (i, j) => M(mix(-L, L, i / nu), mix(-0.215, 0.215, j / nv), 0);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) quad(o, G(i, j), G(i + 1, j), G(i + 1, j + 1), G(i, j + 1));
  b.add('glow', geoOf(o, 0), jade, { k: 1.15 });
  const R = 0.122, W = R * sqrt(3) + 0.002, hex = (u, v, k) => ngon(6, R * k, PI / 2, u, v).map(([x, y]) => [max(-L, min(L, x)), max(-0.222, min(0.222, y))]);
  const scute = (u, v, big) => {
    b.add('gloss', facet(M, hex(u, v, 0.92), 0.018, 0.032, 0.82), '#141c08', { to: '#2a3a0e' });
    b.add('gloss', facet(M, hex(u, v, 0.68), 0.034, 0.042, 0.8), '#3d3a0c', { to: '#5c4a10' });
    b.add('gloss', facet(M, hex(u, v, 0.4), 0.044, big ? 0.054 : 0.05, 0.72), '#6a3206', { to: '#a85e0e' });
  };
  for (let i = -3; i <= 3; i++) scute(i * W, 0, true);
  for (const v of [-1.5 * R, 1.5 * R]) for (let i = -3; i <= 4; i++) if (abs((i - 0.5) * W) < L - 0.03) scute((i - 0.5) * W, v, false);
  // Đầu rùa ló ra ngoài và bốn chân chèo
  const skin = '#4f7a1c', dk = '#2c4a10';
  const s = b.sub();
  s.add('gloss', horn([[0.86, -0.05, 0], [0.96, -0.035, 0], [1.04, -0.01, 0]], () => 0.085, () => 0.065, 6, 10), dk);
  s.add('gloss', ell(1.035, 0.025, 0, 0.105, 0.088, 0.115, 18, 12), skin, { to: '#86ad2e' });
  s.add('gloss', horn([[1.07, 0.02, 0], [1.11, 0.014, 0], [1.13, -0.04, 0]], (t) => 0.075 * (1 - t) ** 0.6 + 0.004, (t) => 0.045 * (1 - t) ** 0.6 + 0.004, 6, 9), '#c8a03a');
  for (const z of [-1, 0, 1]) s.add('gloss', stroke((u, v, y) => { const q = v / 0.1, w = u / 0.115; return [1.035 + 0.107 * sin(q), 0.025 + 0.09 * cos(q) * sqrt(max(0, 1 - w * w)) + y, u]; }, [[z * 0.035, 0.06], [z * 0.045, -0.03], [z * 0.06, -0.09]], leafW(0.013), 0.005, 6), '#c8d84a');
  for (const z of [-1, 1]) { s.add('gloss', ball(0.03, 10, 7), '#070a04', { at: [1.085, 0.06, z * 0.076] }); s.add('glow', ball(0.019, 9, 7), jade, { at: [1.099, 0.067, z * 0.086], k: 1.8 }); }
  for (const [a, d] of [[0.72, 1], [-0.72, -1]]) {
    b.add('gloss', horn([[0.86, -0.06, 0], [1.02, -0.065, 0.03 * d], [1.1, -0.085, 0.13 * d]], (t) => 0.085 - 0.04 * t, (t) => 0.04 - 0.02 * t, 8, 10), skin, { spin: a, to: dk });
    for (let i = 0; i < 3; i++) b.add('gloss', horn([[1.065 + i * 0.012, -0.075, (0.07 + i * 0.035) * d], [1.11, -0.09, (0.085 + i * 0.042) * d]], (t) => 0.011 * (1 - t) + 0.001, (t) => 0.01 * (1 - t) + 0.001, 3, 5), '#f2e2b0', { spin: a });
  }
  if (tier >= 2) for (let i = -3; i <= 3; i++) { const p = M(i * W, 0, 0.055); b.add('metal', torus(0.026, 0.007, 5, 6), b.trim, { at: p }); b.add('glow', gem(0.02), tier > 2 ? '#a8ffe0' : jade, { at: p, k: 1.8 }); }
  b.anim((t, st) => { const f = st.flash || 0; s.group.position.x = -0.1 * f + 0.008 * sin(t * 2.2); s.group.position.y = 0.006 * sin(t * 2.2); });
}

function daOng(b, tier) {
  const h = H(1), rnd = seeded(11), dk = '#120402';
  b.add('metal', sector(0.52, 0.6, -h, h, { y: -0.12, h: 0.15, bevel: 0.016 }), b.trim);
  b.add('matte', sector(0.58, 0.93, -h, h, { y: -0.12, h: 0.06, bevel: 0.02, n: 7, seg: 1 }), '#2c1008');
  // Một tảng đẽo thô: đáy bè, đỉnh nghiêng, mặt trên là tổ ong lục giác khoét sâu, vài lỗ còn mật sáng
  const rock = (q, cx, cz, rx, rz, y, hh, col, top, tilt, yaw) => {
    const n = 7, c = 0.029, U = [], cy = cos(yaw), sy = sin(yaw), W = (x, z) => [cx + x * cy - z * sy, cz + x * sy + z * cy], ty = (x, z) => y + hh + tilt[0] * x + tilt[1] * z;
    for (let i = 0; i < n; i++) { const a = (i + rnd() * 0.45) / n * TAU, k = 0.9 + rnd() * 0.2; U.push([rx * k * Math.sign(cos(a)) * abs(cos(a)) ** 0.7, rz * k * Math.sign(sin(a)) * abs(sin(a)) ** 0.7]); }
    const ring = (k, f) => U.map(([x, z]) => { const p = W(x * k, z * k); return [p[0], f(x * k, z * k), p[1]]; });
    const j = U.map(() => 0.94 + rnd() * 0.14), mid = U.map(([x, z], i) => { const p = W(x * 1.06 * j[i], z * 1.06 * j[i]); return [p[0], y + hh * (0.35 + 0.2 * rnd()), p[1]]; });
    const rs = [ring(1.02, () => y), mid, ring(0.98, (x, z) => ty(x, z) - 0.03), ring(0.86, ty), ring(0.8, (x, z) => ty(x, z) - 0.004)], o = [];
    for (let l = 0; l < 4; l++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; quad(o, rs[l][k], rs[l][i], rs[l + 1][i], rs[l + 1][k]); }
    const m = W(0, 0), C = [m[0], ty(0, 0) - 0.004, m[1]]; for (let i = 0; i < n; i++) tri(o, rs[4][(i + 1) % n], rs[4][i], C);
    q.add('matte', geoOf(o, 20), col, { to: top });
    // Tổ ong: vành lục giác nổi quanh từng lỗ
    const inside = (x, z) => { let s = 0; for (let i = 0; i < n; i++) { const p = U[i], g = U[(i + 1) % n], e = 0.86; if (((g[0] - p[0]) * (z - p[1] * e) - (g[1] - p[1]) * (x - p[0] * e)) / Math.hypot(g[0] - p[0], g[1] - p[1]) > 0.024) s++; } return s === n; };
    const st = c * 1.86; let id = 0;
    for (let a = -5; a <= 5; a++) for (let e = -5; e <= 5; e++) {
      const x = (a + (e % 2 ? 0.5 : 0)) * st, z = e * st * 0.866; if (!inside(x, z) || rnd() < 0.12) continue;
      const M = (u, v, k) => { const p = W(x + v, z + u); return [p[0], ty(x + v, z + u) + k, p[1]]; }, H6 = (r) => ngon(6, r, PI / 2), A = H6(c), B = H6(c * 0.74), w = []; id++;
      for (let i = 0; i < 6; i++) { const k = (i + 1) % 6, f = (p, r) => M(p[0], p[1], r); quad(w, f(A[i], -0.006), f(A[k], -0.006), f(A[k], 0.012), f(A[i], 0.012)); quad(w, f(A[i], 0.012), f(A[k], 0.012), f(B[k], 0.014), f(B[i], 0.014)); quad(w, f(B[i], 0.014), f(B[k], 0.014), f(B[k], -0.006), f(B[i], -0.006)); }
      q.add('matte', geoOf(w, 0), top); const fl = []; for (let i = 1; i < 5; i++) tri(fl, M(...B[0], -0.001), M(...B[i], -0.001), M(...B[i + 1], -0.001));
      if (id % 4 === 2) q.add('glow', geoOf(fl, 0), '#ff9a14', { k: 1.5 }); else q.add('matte', geoOf(fl, 0), dk);
    }
    // Hốc trên thành bên
    if (hh > 0.12) { const fan = []; for (let i = 0; i < n; i++) for (const f of [0.2, 0.5, 0.78]) {
      const k = (i + 1) % n, p = mix(mid[i][0], mid[k][0], f), z = mix(mid[i][2], mid[k][2], f), yy = mix(mid[i][1], mid[k][1], f) + (rnd() - 0.6) * 0.05, a = Math.atan2(mid[i][0] - mid[k][0], mid[k][2] - mid[i][2]), r = 0.011 + rnd() * 0.016, E = (g) => [p + cos(a) * 0.01 - sin(a) * r * cos(g), yy - 0.02 + r * 1.15 * sin(g), z + sin(a) * 0.01 + cos(a) * r * cos(g)];
      for (let g = 1; g < 5; g++) tri(fan, E(0), E((g + 1) / 6 * TAU), E(g / 6 * TAU));
    } q.add('matte', geoOf(fan, 0), dk); }
  };
  rock(b, 0.74, -0.225, 0.15, 0.125, -0.1, 0.2, '#4a160a', '#8f3416', [-0.25, 0.3], 0.35);
  rock(b, 0.76, 0.205, 0.175, 0.13, -0.1, 0.245, '#521a0c', '#a03c18', [-0.2, -0.25], -0.2);
  rock(b, 0.69, -0.01, 0.115, 0.115, -0.1, 0.3, '#5a1e0e', '#ad4a20', [-0.3, 0.1], 0.1);
  rock(b, 0.935, -0.02, 0.15, 0.125, -0.12, 0.215, '#431408', '#8f3416', [-0.35, 0.15], 0.5);
  const s = b.sub(); s.group.position.set(0.8, 0.05, 0);
  rock(s, 0.16, 0.24, 0.07, 0.075, -0.13, 0.15, '#5a1e0e', '#ad4a20', [-0.3, 0], 0.2); rock(s, 0.1, -0.29, 0.075, 0.07, -0.13, 0.17, '#5a1e0e', '#ad4a20', [-0.3, 0.2], 0.6); rock(s, 0.02, 0.09, 0.06, 0.06, 0.0, 0.14, '#6a2410', '#b85426', [-0.2, 0.2], 0.9);
  if (tier >= 2) for (const [x, y, z, r] of [[0.835, 0.13, 0.075, 0.036], [0.83, 0.1, -0.12, 0.03], [0.93, 0.07, 0.19, 0.03]].slice(0, tier + 1)) for (const [e, k, q] of [[0, 1, 0.1], [1, 0.65, 0.6], [-1, 0.6, -0.5]]) b.add('gloss', gem(r * k), tier > 2 ? '#2fd0f0' : '#f0980c', { scale: [0.6, 1.5, 0.6], rot: [q, 0.4, -q * 0.6], at: [x + abs(e) * 0.01, y, z + e * r * 0.75] });
  b.anim((t, st) => { const m = min(20, st.mem || 0) / 20, k = 0.45 + 0.55 * m + 0.12 * (st.flash || 0); s.group.visible = m > 0; s.group.scale.setScalar(k); });
}

function cocBachDang(b, tier) {
  const h = H(2), wood = '#5a2f14', iron = '#59636f', rope = '#b0813c';
  b.add('matte', sector(0.55, 0.88, -h, h, { y: -0.12, h: 0.05, bevel: 0.015 }), '#3a2a1c');
  b.add('metal', sector(0.52, 0.565, -h, h, { y: -0.12, h: 0.14, bevel: 0.014 }), b.trim);
  // Hai thân gỗ ngang làm giằng
  for (const [r, w] of [[0.64, 0.045], [0.86, 0.04]]) b.add('matte', loft(-h, h, 22, (t) => oval(r, -0.055, w * (1 + 0.06 * sin(t * 40)), w, 8)), '#4c2c18');
  const S = b.sub(), n = 6;
  for (let i = 0; i < n; i++) {
    const a = mix(-h + 0.13, h - 0.2, i / (n - 1)), up = i % 2 ? 0.055 : 0, F = { spin: a }, big = i % 2 ? 1 : 0.88;
    const p0 = [0.585, -0.035 + up * 0.4, -0.05], p1 = [0.76, 0.03 + up * 0.8, -0.005], p2 = [0.93, 0.085 + up, 0.045], p3 = [1.11, 0.1 + up * 0.9, 0.115], w = 0.062 * big;
    S.add('matte', horn([p0, p1, p2], (t) => w * (1 - 0.12 * t) * (1 + 0.05 * sin(t * 17 + i)), (t) => w * (1 - 0.12 * t), 8, 8), i % 2 ? wood : '#6b3a18', { ...F, to: '#30180a', axis: 'x' });
    S.add('matte', cyl(w * 0.82, w * 0.82, 0.008, 9), '#d9aa6c', { rot: [0, 0, PI / 2 - 0.32], at: [0.576, -0.035 + up * 0.4, -0.052], spin: a });
    // Mũi sắt bốn cạnh bịt đầu, có tai và đai
    S.add('metal', horn([p2, [1.0, 0.1 + up, 0.066], p3], (t) => w * (t < 0.2 ? 0.95 + 2 * t : 1.35 * (1 - (t - 0.2) / 0.8)) + 0.001, (t) => w * (t < 0.2 ? 0.95 : 0.95 * (1 - (t - 0.2) / 0.8)) + 0.001, 10, 4), '#6a7683', { ...F, to: '#e6eef6', axis: 'x' });
    S.add('metal', horn([[0.885, 0.069 + up, 0.03], [0.955, 0.088 + up, 0.048]], () => w * 1.13, () => w * 1.13, 1, 8), iron, F);
    S.add('metal', horn([[0.872, 0.066 + up, 0.027], [0.892, 0.071 + up, 0.032]], () => w * 1.3, () => w * 1.3, 1, 8), i % 2 ? b.trim : '#8d99a6', F);
    S.add('glow', gem(0.014), DATH, { at: [0.922, 0.083 + up + w * 1.12, 0.036], k: 2, spin: a });
    // Thừng quấn ba vòng
    for (let k = 0; k < 3; k++) S.add('matte', torus(w * 1.08, 0.0135, 5, 11), k === 1 ? '#8a5f28' : rope, { rot: [0, 0, PI / 2 - 0.3], at: [0.69 + k * 0.025, 0.004 + up * 0.62 + k * 0.009, -0.024 + k * 0.007], spin: a });
  }
  // Thừng lớn vắt qua cả hàng cọc
  for (const o of [0, PI]) {
    const pts = []; for (let i = 0; i <= 26; i++) { const t = i / 26; pts.push(P(0.645 + 0.012 * cos(t * 60 + o), mix(-h, h, t), 0.02 + 0.06 * abs(sin(t * PI * n)) + 0.012 * sin(t * 60 + o))); }
    b.add('matte', tube(pts, 0.017, 52, 5), o ? rope : '#80561f');
  }
  if (tier >= 2) { b.add('matte', cyl(0.009, 0.009, 0.22, 6), '#d9aa6c', { at: [0.68, 0.12, 0], spin: -0.1 }); b.add('gloss', plate([[0, 0], [0.0, -0.17], [0.03, -0.12], [0.07, -0.18], [0.09, 0]], { y: 0, h: 0.008, bevel: 0.002, seg: 1 }), '#d8261c', { rot: [0, 0, PI / 2], at: [0.685, 0.13, -0.005], spin: -0.1 }); }
  if (tier > 2) for (let i = 0; i < 5; i++) b.add('metal', gem(0.026), '#7ff0ff', { at: [0.89, -0.015, 0], spin: mix(-h + 0.22, h - 0.3, i / 4) });
  b.anim((t, st) => { const f = st.flash || 0; S.group.scale.set(1 + 0.05 * f, 1, 1 + 0.05 * f); });
}

function reDa(b, tier) {
  const h = H(1), rnd = seeded(3), bark = ['#5a351a', '#734a24', '#43260f', '#85592c', '#4f2e14'];
  b.add('matte', sector(0.52, 0.93, -h, h, { y: -0.12, h: 0.07, bevel: 0.025, n: 10 }), '#2f3f16');
  b.add('metal', sector(0.52, 0.56, -h, h, { y: -0.07, h: 0.085, bevel: 0.014 }), b.trim);
  // Năm dây rễ bện nhau
  for (let k = 0; k < 5; k++) {
    const pts = []; for (let i = 0; i <= 9; i++) { const t = i / 9, f = t * TAU * 1.05 + k / 5 * TAU; pts.push(P(0.755 + 0.125 * cos(f), mix(-h + 0.03, h - 0.03, t), 0.045 + 0.085 * sin(f))); }
    b.add('matte', horn(pts, (t) => 0.052 + 0.008 * sin(t * 19 + k), (t) => 0.047 + 0.008 * cos(t * 15 + k * 2), 20, 7), bark[k], { to: k % 2 ? '#7d5628' : '#553214' });
  }
  // Rễ bám toả ra ngoài, bấu xuống như móng
  const S = b.sub();
  for (let i = 0; i < 6; i++) {
    const a = mix(-h + 0.05, h - 0.09, i / 5) + [0, 0.05, -0.03, 0.04, -0.05, 0][i], l = [0.55, 1.1, 0.1, 0.8, 1.15, 0.3][i], z = 0.07 * (rnd() - 0.35), top = 0.07 + 0.05 * rnd();
    S.add('matte', horn([[0.84, top - 0.05, 0], [0.94, top - 0.02, z * 0.4], [1.0 + 0.06 * l, 0.01, z - 0.02], [1.04 + 0.03 * l, -0.06, z * 1.6 + 0.02], [1.01 + 0.08 * l, -0.12, z * 2 + 0.05]], (t) => (0.036 + 0.012 * (i % 3 === 1)) * (1 - t) ** 0.7 * (1 + 0.16 * sin(t * 25 + i * 2)) + 0.006, (t) => (0.034 + 0.01 * (i % 3 === 1)) * (1 - t) ** 0.7 * (1 + 0.16 * cos(t * 21 + i)) + 0.007, 12, 7), bark[[0, 1, 4, 3, 0, 1][i]], { spin: a, to: '#7a5226', axis: 'y' });
    S.add('matte', horn([[0.95, top - 0.03, z * 0.5], ...[[1.03, -0.01, 0.06], [1.06, -0.02, 0.1], [1.05, -0.11, 0.13]].map(([x, y, d]) => [x, y, z + (i ? -d : d)])], (t) => 0.024 * (1 - t) + 0.004, (t) => 0.024 * (1 - t) + 0.004, 5, 5), bark[(i + 2) % 5], { spin: a });
  }
  // Hốc cây ứa nhựa vàng
  b.add('matte', torus(0.066, 0.027, 7, 14), '#a67b4c', { rot: [0.12, 0, -0.5], at: [0.85, 0.15, 0.03], scale: [1, 1, 1.25] });
  b.add('glow', ell(0, 0, 0, 0.052, 0.022, 0.066, 10, 6), '#ff9414', { rot: [0.12, 0, -0.5], at: [0.852, 0.152, 0.03], k: 1.4 });
  for (const [r, a, y, s] of [[0.955, 0.035, 0.045, 0.026], [1.0, 0.045, -0.015, 0.019], [0.79, -0.3, 0.15, 0.02], [0.9, 0.36, 0.1, 0.02]]) b.add('gloss', ell(0, 0, 0, s * 0.8, s * 1.2, s * 0.8, 9, 7), '#ffa51e', { at: P(r, a, y) });
  // Lá đa non: phiến bầu, mũi nhọn, gân sáng
  const leaf = (at, yaw, tilt, s) => {
    const L = (u, v, y) => [v * s, (y - 0.5 * u * u * 2 - 0.9 * v * v + 0.35 * v) * s, u * s], pts = [[0, 0], [0.12, 0.06], [0.2, 0.2], [0.19, 0.36], [0.1, 0.52], [0, 0.68], [-0.1, 0.52], [-0.19, 0.36], [-0.2, 0.2], [-0.12, 0.06]];
    const O = { rot: [0, yaw, tilt], at };
    b.add('gloss', facet(L, pts, 0.02, 0.035, 0.85, -0.01, 0.01), '#0e4a0a', { ...O, to: '#2f8a10' }); b.add('gloss', stroke(L, [[0, 0], [0, 0.6]], tapW(0.018, 0.004), 0.06, 4), '#8ac42c', O);
  };
  leaf(P(0.7, -0.2, 0.15), 1.3, 0.25, 0.4); leaf(P(0.7, -0.17, 0.16), 0.15, 0.2, 0.36); leaf(P(0.68, -0.14, 0.17), -1.1, 0.35, 0.3);
  leaf(P(0.72, 0.33, 0.14), -0.75, 0.2, 0.36); leaf(P(0.7, 0.3, 0.15), 0.55, 0.3, 0.3);
  b.add('gloss', horn([P(0.7, -0.17, 0.13), P(0.69, -0.17, 0.2), P(0.67, -0.16, 0.24)], (t) => 0.02 * (1 - t) + 0.002, (t) => 0.02 * (1 - t) + 0.002, 4, 6), '#c22a1a');
  if (tier >= 2) { b.add('gloss', ball(0.024, 9, 7), '#e23a2a', { at: P(0.74, -0.24, 0.17) }); b.add('gloss', ball(0.019, 9, 7), '#e23a2a', { at: P(0.7, 0.36, 0.17) }); for (const a of [-0.36, 0.17]) b.add('metal', torus(0.062, 0.012, 6, 14), b.trim, { rot: [PI / 2, 0, 0], at: [0.83, 0.075, 0], spin: a }); }
  if (tier > 2) for (const a of [-0.36, 0.17]) b.add('glow', gem(0.022), '#8ff5ff', { at: P(0.85, a, 0.15), k: 1.7 });
  b.anim((t, st) => { const f = st.flash || 0; S.group.position.y = -0.03 * f; S.group.scale.set(1 + 0.04 * f, 1 + 0.15 * f, 1 + 0.04 * f); });
}

// ═════════════ ÁM
function rangDoi(b, tier) {
  const h = H(1), ink = '#15101f', bone = '#f4ead2', plum = '#5b1f6e';
  // Đế là đôi cánh dơi: mép ngoài lõm từng khoang, xương cánh nổi
  const n = 6, web = (t) => { const f = t * n, k = f - Math.floor(f); return 1.0 - 0.2 * sin(PI * k) ** 0.75 * (t > 0.34 && t < 0.66 ? 0.4 : 1) - (t > 0.34 && t < 0.66 ? 0.08 : 0); };
  b.add('gloss', sector(0.54, web, -h, h, { y: -0.09, h: 0.055, bevel: 0.014, n: 54 }), '#2a1440', { to: '#0d0914', axis: 'r' });
  b.add('metal', sector(0.52, 0.565, -h, h, { y: -0.12, h: 0.16, bevel: 0.014 }), b.trim);
  b.add('metal', sector(0.54, 0.8, -h, h, { y: -0.12, h: 0.04, bevel: 0.01 }), '#3a3346');
  for (let i = 0; i <= n; i++) { const a = mix(-h + 0.02, h - 0.02, i / n); if (abs(i - n / 2) < 0.5) continue; b.add('metal', horn([P(0.58, a * 0.55, -0.02), P(0.8, a * 0.9, 0.0), P(1.03, a, -0.05)], (t) => 0.021 - 0.013 * t, (t) => 0.021 - 0.013 * t, 7, 6), '#8f6bb8', { to: '#4b2f6e', axis: 'r' }); }
  // Đầu dơi: sọ, tai, mũi lá, mắt xếch
  b.add('gloss', ell(0.72, 0.045, 0, 0.17, 0.115, 0.185, 16, 10), ink, { to: '#3a2352' });
  b.add('gloss', ell(0.86, 0.06, 0, 0.075, 0.06, 0.1, 14, 9), '#241733', { to: '#4a2c66' });
  for (const s of [-1, 1]) {
    b.add('gloss', horn([[0.66, 0.09, s * 0.11], [0.62, 0.17, s * 0.19], [0.6, 0.235, s * 0.29]], (t) => 0.085 * (1 - t) ** 0.65 + 0.002, (t) => 0.034 * (1 - t) + 0.002, 7, 7), ink, { to: '#3a2352' });
    b.add('gloss', horn([[0.7, 0.11, s * 0.125], [0.657, 0.175, s * 0.19], [0.62, 0.225, s * 0.265]], (t) => 0.045 * (1 - t) ** 0.65 + 0.001, (t) => 0.026 * (1 - t) + 0.001, 6, 6), '#7a1fa8');
    b.add('gloss', ell(0.925, 0.085, s * 0.025, 0.016, 0.014, 0.016, 8, 6), '#8a2fb0');
    b.add('glow', ell(0, 0, 0, 0.022, 0.026, 0.05, 10, 6), '#c21cff', { rot: [s * 0.4, s * 0.25, 0.4], at: [0.868, 0.118, s * 0.083], k: 2.4 });
    b.add('gloss', horn([[0.835, 0.175, s * 0.155], [0.85, 0.16, s * 0.09], [0.885, 0.128, s * 0.03]], (t) => 0.02, (t) => 0.014, 5, 6), ink);
  }
  b.add('gloss', horn([[0.9, 0.11, 0], [0.905, 0.15, 0], [0.87, 0.2, 0]], (t) => 0.04 * (1 - t) + 0.002, () => 0.012, 5, 6), '#7a1fa8');
  // Hàm: lợi mận, răng cửa nhỏ, hai nanh dài chĩa ra
  b.add('gloss', horn([[0.8, 0.0, -0.19], [0.905, 0.01, -0.1], [0.93, 0.015, 0], [0.905, 0.01, 0.1], [0.8, 0.0, 0.19]], () => 0.036, () => 0.036, 12, 8), plum, { to: '#7a1f96' });
  b.add('matte', ell(0.86, -0.035, 0, 0.075, 0.035, 0.15, 12, 7), '#0a060f');
  for (const s of [-1, 1]) b.add('gloss', horn([[0.885, 0.02, s * 0.115], [1.0, 0.03, s * 0.13], [1.09, -0.02, s * 0.115 + 0.015], [1.13, -0.1, s * 0.09 + 0.02]], (t) => 0.041 * (1 - t) ** 0.6 + 0.001, (t) => 0.041 * (1 - t) ** 0.6 + 0.001, 12, 9), bone, { to: '#fffdf2' });
  for (const z of [-0.055, -0.02, 0.02, 0.055]) b.add('gloss', horn([[0.93, 0.0, z], [0.965, -0.02, z], [0.975, -0.065, z]], (t) => 0.016 * (1 - t) + 0.001, (t) => 0.016 * (1 - t) + 0.001, 3, 6), bone);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) b.add('gloss', horn([[0.87 - i * 0.045, -0.005, s * (0.16 + i * 0.022)], [0.9 - i * 0.045, -0.075, s * (0.175 + i * 0.022)]], (t) => 0.017 * (1 - t) + 0.001, (t) => 0.017 * (1 - t) + 0.001, 3, 6), bone);
  if (tier >= 2) for (const s of [-1, 1]) b.add('metal', torus(0.043, 0.011, 6, 14), b.trim, { rot: [0, 0, PI / 2], at: [0.95, 0.028, s * 0.124] });
  if (tier > 2) b.add('glow', gem(0.026), '#8ff5ff', { at: [0.81, 0.175, 0], k: 1.7 });
  const s = b.sub();
  for (const z of [-0.07, 0.11]) { s.add('glow', ell(1.13, -0.102, z, 0.011, 0.018, 0.011, 8, 6), AM, { k: 2.6 }); s.add('glow', ball(0.007, 6, 5), AMH, { at: [1.13, -0.13, z], k: 2.6 }); }
  b.anim((t, st) => { const k = (t * 0.8) % 1; s.group.position.y = 0.01 - 0.05 * k * k; s.group.scale.setScalar(1 + 0.02 * (st.flash || 0)); });
}

function caoSuDen(b, tier) {
  const h = H(2), rub = '#0e0e12', pw = (v, e) => Math.sign(v) * abs(v) ** e;
  const sec = (th, k = 0) => [0.79 + (0.185 + k) * pw(cos(th), 0.62), 0.02 + (0.128 + k) * pw(sin(th), 0.62)];
  b.add('matte', loft(-h, h, 36, () => Array.from({ length: 22 }, (_, j) => sec(j / 22 * TAU))), rub, { to: '#17171d' });
  // Mâm trong: thép tím than, tai mâm và bulông
  b.add('metal', sector(0.52, 0.66, -h, h, { y: -0.06, h: 0.19, bevel: 0.022 }), '#4a3a66');
  b.add('metal', sector(0.52, 0.55, -h, h, { y: 0.1, h: 0.055, bevel: 0.012 }), b.trim);
  for (let i = 0; i < 5; i++) hexBolt(b, 0.605, mix(-h + 0.13, h - 0.13, i / 4), 0.126, 0.026, STEEL);
  // Gai lốp hình chữ V ôm từ vai xuống mặt lăn, lao về phía +z
  const M = (u, v, y) => { const th = -v / 0.17, [r, yy] = sec(th, y); return P(r, u / 0.95, yy); }, U = h * 0.95, n = 12, pit = 2 * U / n;
  for (let i = 0; i < n; i++) {
    const u = -U + (i + 0.5) * pit, cl = (l) => l.map(([x, v]) => [max(-U + 0.03, min(U - 0.03, x)), v]);
    b.add('matte', stroke(M, cl([[u - 0.05, 0.27], [u - 0.02, 0.17], [u + 0.045, 0.014]]), 0.052, 0.036, 5), '#1d1d24');
    b.add('matte', stroke(M, cl([[u + 0.045, -0.012], [u - 0.02, -0.17], [u - 0.05, -0.285]]), 0.052, 0.036, 5), '#24242c');
    b.add('matte', stroke(M, cl([[u + 0.03, -0.262], [u + 0.045, -0.2]]), 0.016, 0.024, 2), '#3b3b45');
  }
  // Hông lốp: sọc tím kiểu lốp đua và vết nứt phát sáng
  b.add('gloss', loft(-h, h, 36, () => [[0.7, 0.139], [0.728, 0.139], [0.728, 0.1535], [0.7, 0.1535]]), '#5f12b8');
  b.add('matte', loft(-h, h, 36, () => [[0.742, 0.139], [0.752, 0.139], [0.75, 0.155], [0.744, 0.155]]), '#3b3b45');
  const T = (u, v, y) => P(0.8 + v, u / 0.8, 0.148 + y);
  for (const u of [-0.62, -0.2, 0.18, 0.56]) { const l = [[u - 0.09, 0.0], [u - 0.045, -0.035], [u - 0.01, 0.005], [u + 0.035, -0.03], [u + 0.06, 0.01], [u + 0.1, -0.015]]; b.add('glow', stroke(T, l, () => 0.006, 0.008, 0, { straight: true }), AM, { k: 2.6 }); b.add('glow', stroke(T, [l[2], [u + 0.0, 0.04], [u + 0.03, 0.075]], () => 0.0045, 0.008, 0, { straight: true }), AMH, { k: 2.4 }); }
  // Bậc cao: đinh tán chống trượt giữa các gai
  if (tier >= 2) for (let i = 1; i < n; i++) b.add('metal', dome(0.018, 0.03, 8), b.trim, { rot: [0, 0, -PI / 2], at: [0.97, 0.018, 0], spin: (-U + i * pit) / 0.95 });
  if (tier > 2) b.add('glow', loft(-h, h, 30, () => [[0.71, 0.15], [0.718, 0.15], [0.718, 0.157], [0.71, 0.157]]), '#8ff5ff', { k: 1.5 });
}

function guongVo(b, tier) {
  const h = H(1), sil = '#aeb4c0', old = '#6b6a78', M = onRing(0.055);
  b.add('metal', sector(0.53, 0.93, -h, h, { y: -0.12, h: 0.12, bevel: 0.03 }), '#4a4658');
  b.add('glow', sector(0.6, 0.9, -h + 0.06, h - 0.06, { y: 0.0, h: 0.03, bevel: 0 }), AM, { k: 1.2 });
  for (let i = 0; i < 11; i++) b.add('metal', dome(i % 2 ? 0.015 : 0.024, 0.018, 8), i % 2 ? b.trim : sil, { rot: [0, 0, -PI / 2], at: [0.926, -0.06, 0], spin: mix(-h + 0.07, h - 0.07, i / 10) });
  b.add('metal', sector(0.9, 0.945, -h, h, { y: -0.12, h: 0.03, bevel: 0.008, seg: 1 }), sil); b.add('metal', sector(0.9, 0.94, -h, h, { y: -0.025, h: 0.025, bevel: 0.007, seg: 1 }), sil);
  // Khung bạc cổ: ba cạnh còn nguyên, cạnh ngoài bung
  const U = 0.77 * h - 0.02, fr = (l, w) => b.add('metal', stroke(onRing(0), l, w, 0.115, 12, { base: -0.05 }), sil);
  fr([[-U + 0.02, 0.14], [-U + 0.035, 0], [-U + 0.025, -0.2]], 0.034); fr([[U - 0.02, 0.14], [U - 0.035, 0], [U - 0.025, -0.2]], 0.034);
  fr([[-U + 0.02, -0.2], [-0.15, -0.205], [0.15, -0.205], [U - 0.02, -0.2]], 0.038);
  b.add('metal', stroke(onRing(0.115), [[-U + 0.03, -0.2], [0, -0.205], [U - 0.03, -0.2]], 0.012, 0.012, 10), b.trim);
  // Cuộn hoa văn bốn góc và mề đay đỉnh khung
  for (const s of [-1, 1]) {
    for (const [r, k] of [[0.925, 1], [0.6, -1]]) {
      const pts = []; for (let i = 0; i <= 11; i++) { const a = i / 11 * TAU * 1.25, q = 0.062 * (1 - i / 14); pts.push([0.0 + q * cos(a) * k, 0.1 + i * 0.002, s * q * sin(a)]); }
      b.add('metal', horn(pts, (t) => 0.021 - 0.01 * t, (t) => 0.021 - 0.01 * t, 18, 6), sil, { at: [r, 0, 0], spin: s * (h - 0.09) }); b.add('metal', ball(0.022, 8, 6), b.trim, { at: [r, 0.125, 0], spin: s * (h - 0.09) });
    }
    b.add('metal', horn([[0.92, 0.09, s * 0.36], [0.99, 0.1, s * 0.34], [1.05, 0.085, s * 0.385], [1.09, 0.06, s * 0.36]], (t) => 0.026 * (1 - t) + 0.003, (t) => 0.02 * (1 - t) + 0.003, 8, 6), sil);
  }
  b.add('metal', dome(0.05, 0.05, 12), old, { at: [0.572, 0.1, 0] }); b.add('gloss', gem(0.034), '#c23bff', { at: [0.572, 0.155, 0], scale: [1, 0.8, 1.4] });
  // Mảnh gương: nứt toả từ điểm va, mỗi mảnh nghiêng một hướng nên bắt sáng khác nhau
  const tint = ['#e8ecff', '#4fb8ff', '#ff7ad8', '#8a5cff', '#58f0b8', '#ffd65a', '#6f86ff', '#ff8a8a'], rnd = seeded(21);
  const shard = (q, pts, lift, tx, tz, c, thick = 0.02) => {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const m = (u, v, y) => { const du = u - cx, dv = v - cy, k = y + lift + du * tx + dv * tz; return M(u, v, k); };
    q.add('mirror', facet(m, pts.map(([u, v]) => [cx + (u - cx) * 0.93, cy + (v - cy) * 0.93]), thick * 0.6, thick, 0.9, 0), tint[c % 8], { to: tint[(c + 3) % 8], axis: 'z' });
  };
  const c0 = [0.03, 0.03], lim = (a, R) => [max(-U + 0.07, min(U - 0.07, c0[0] + cos(a) * R)), max(-0.165, c0[1] + sin(a) * R)], K = 9, an = Array.from({ length: K + 1 }, (_, i) => (i === K ? TAU : i / K * TAU + (rnd() - 0.5) * 0.3) + 0.2);
  for (let i = 0; i < K; i++) {
    const a = an[i], e = i === K - 1 ? an[0] + TAU : an[i + 1], r1 = 0.09 + rnd() * 0.05, r2 = 0.09 + rnd() * 0.05, out = sin((a + e) / 2);
    const B = out > 0.3 ? 0.2 + rnd() * 0.08 : 0.4;
    shard(b, [c0, lim(a, r1), lim(e, r2)], 0.012 + rnd() * 0.02, (rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.4, i);
    shard(b, [lim(a, r1), lim(a, B), lim((a + e) / 2, B * 1.04), lim(e, B), lim(e, r2)], 0.01 + rnd() * 0.03, (rnd() - 0.5) * 0.42, (rnd() - 0.5) * 0.42 + (out > 0.3 ? 0.18 : 0), i + 4);
  }
  // Ba mảnh lớn bật ra ngoài như gai, thêm mảnh lơ lửng
  shard(b, [[-0.2, 0.13], [-0.09, 0.12], [-0.1, 0.24], [-0.155, 0.36]], 0.05, 0.3, 0.35, 1, 0.024); shard(b, [[0.12, 0.13], [0.22, 0.1], [0.27, 0.23], [0.24, 0.35]], 0.045, -0.4, 0.3, 2, 0.024); shard(b, [[-0.04, 0.17], [0.07, 0.16], [0.08, 0.31], [0.055, 0.37]], 0.07, 0.15, 0.15, 5, 0.024);
  const s = b.sub();
  const extra = [[-0.26, 0.05, 0.12], [0.0, -0.04, 0.13], [0.2, 0.0, 0.135], [-0.12, -0.1, 0.125], [0.1, 0.12, 0.14]].slice(0, 3 + (tier >= 2 ? 1 : 0) + (tier > 2 ? 1 : 0));
  extra.forEach(([u, v, l], i) => shard(s, [[u - 0.045, v - 0.03], [u + 0.04, v - 0.02], [u + (i % 2) * 0.03 - 0.01, v + 0.07]], l - 0.02, 0.5 - i * 0.35, 0.4 - i * 0.2, i * 3 + 2, 0.012));
  if (tier >= 2) for (const a of [-0.25, 0.25]) b.add('metal', gem(0.022), b.trim, { at: P(0.565, a, 0.135) });
  b.anim((t, st) => { const f = st.flash || 0; s.group.position.y = 0.012 + 0.012 * sin(t * 1.9) + 0.03 * f; s.group.rotation.y = 0.02 * sin(t * 1.3); });
}

const cloudPts = (cs, n = 10) => { // viền mây: các cung tròn nối nhau từ trái qua phải, đáy phẳng
  const o = []; for (const [u, v, r, a0, a1] of cs) for (let i = 0; i <= n; i++) { const a = mix(a0, a1, i / n); o.push([u + r * cos(a), v + r * sin(a)]); }
  return o;
};
function manSuong(b, tier) {
  const h = H(2), br = '#2f2a33', hi = '#7d6a8c', U = h * 0.77;
  b.add('metal', sector(0.53, 0.86, -h, h, { y: -0.12, h: 0.08, bevel: 0.025 }), '#26222c');
  b.add('metal', sector(0.52, 0.555, -h, h, { y: -0.07, h: 0.075, bevel: 0.012 }), b.trim);
  // Mây chạm hai bên, ba tầng chồng, xoáy như ý
  const cloud = (s, u, v, k, y, th, col) => {
    const l = [[-0.13, 0.0, 0.075, PI * 1.5, PI * 0.62], [-0.045, 0.085, 0.085, PI * 0.98, PI * 0.3], [0.075, 0.07, 0.08, PI * 0.7, PI * 0.0], [0.15, -0.01, 0.065, PI * 0.45, -PI * 0.5]];
    const p = cloudPts(l, 6).map(([a, c]) => [(u + a * k) * s, v + c * k]), Q = p.map(([x, r]) => { const w = P(0.77 + r, x / 0.77, 0); return [w[0], w[2]]; });
    b.add('metal', plate(s > 0 ? Q : Q.reverse(), { y, h: th, bevel: 0.016, seg: 2, crease: 50 }), col, { to: hi, axis: 'r' });
    const M = onRing(y + th), sp = (cx, cy, r, d) => { const q = []; for (let i = 0; i <= 9; i++) { const a = d * i / 9 * TAU * 1.15 + 1.2, e = r * (1 - i / 11); q.push([(u + (cx + e * cos(a)) * k) * s, v + (cy + e * sin(a)) * k]); } b.add('metal', stroke(M, q, tapW(0.013, 0.007), 0.014, 11), '#a878d8'); };
    sp(-0.055, 0.075, 0.055, 1); sp(0.09, 0.05, 0.05, -1);
  };
  for (const s of [-1, 1]) { cloud(s, 0.6, 0.1, 0.95, -0.09, 0.075, '#3d3547'); cloud(s, 0.38, 0.12, 0.92, -0.05, 0.085, '#4a4056'); cloud(s, 0.63, -0.1, 0.9, -0.05, 0.1, '#443b50'); }
  // Lư hương: bụng tròn ba chân, nắp trổ thủng, khói sáng bên trong
  const c = [0.79, 0, 0];
  b.add('metal', lathe([[0.1, -0.09], [0.165, -0.07], [0.212, -0.02], [0.222, 0.03], [0.2, 0.068], [0.182, 0.078], [0.19, 0.088], [0.205, 0.093], [0.205, 0.108], [0.186, 0.114]], 26), br, { at: c, to: '#5d5068' });
  b.add('metal', torus(0.203, 0.011, 5, 26), b.trim, { at: [0.79, 0.1, 0] });
  b.add('glow', lathe([[0.178, 0.108], [0.158, 0.142], [0.118, 0.176], [0.06, 0.196], [0.001, 0.2]], 24), '#4a08c8', { at: c, k: 1.6, to: '#a42cff' });
  const D = (u, v, y) => { const a = -u / 0.15, q = v / 0.2, r = 0.19 + y, R = r * cos(q); return [0.79 + R * cos(a), 0.108 + 0.6 * r * sin(q), R * sin(a)]; };
  for (let i = 0; i < 8; i++) {
    const u = i / 8 * TAU * 0.15, w = TAU * 0.15 / 8;
    b.add('metal', stroke(D, [[u, 0.0], [u + w * 0.55, 0.06], [u + w * 0.45, 0.13], [u - w * 0.1, 0.17], [u - w * 0.35, 0.13], [u, 0.105]], tapW(0.02, 0.011), 0.014, 8), '#54465f');
    b.add('metal', stroke(D, [[u, 0.0], [u - w * 0.5, 0.05], [u - w * 0.45, 0.095]], tapW(0.02, 0.008), 0.014, 5), '#54465f');
  }
  b.add('metal', torus(0.183, 0.012, 5, 26), '#7d6a8c', { at: [0.79, 0.113, 0] });
  b.add('metal', lathe([[0.075, 0.19], [0.07, 0.202], [0.032, 0.205], [0.022, 0.211], [0.032, 0.22], [0.028, 0.232], [0.001, 0.24]], 12), b.trim, { at: c });
  for (const s of [-1, 1]) b.add('metal', tube([[0.79, 0.02, s * 0.205], [0.79, 0.035, s * 0.28], [0.79, 0.11, s * 0.295], [0.79, 0.145, s * 0.25], [0.79, 0.12, s * 0.225]], 0.018, 14, 7), '#7d6a8c');
  for (const a of [-0.8, 0, 0.8]) b.add('metal', horn([[0.18, -0.05, 0], [0.235, -0.08, 0], [0.215, -0.12, 0]], (t) => 0.036 - 0.012 * t, (t) => 0.034 - 0.012 * t, 5, 7).rotateY(-a), hi, { at: c });
  for (let i = 0; i < 7; i++) { const a = mix(-1.1, 1.1, i / 6); b.add('metal', dome(0.017, 0.014, 8), i % 2 ? hi : b.trim, { rot: [0, 0, -PI / 2 + 0.1], at: [0.79 + 0.221 * cos(a), 0.015, 0.221 * sin(a)] }); }
  if (tier >= 2) for (const a of [-0.55, 0.55]) b.add('glow', gem(0.022), tier > 2 ? '#8ff5ff' : AMH, { at: [0.79 + 0.228 * cos(a), 0.035, 0.228 * sin(a)], k: 1.8 });
  // Khói tím bay lùi về phía -z
  const s = b.sub();
  const wisp = (pts, w, k) => { s.add('glass', horn(pts, (t) => w * sin(PI * (0.12 + 0.86 * t)) ** 0.8 + 0.002, (t) => w * 0.8 * sin(PI * (0.12 + 0.86 * t)) ** 0.8 + 0.002, 16, 7), '#7a1cff', { to: '#b060ff', axis: 'z', k }); };
  for (const [q, w] of [[[[0.88, 0.17, 0.06], [0.95, 0.21, -0.07], [0.88, 0.2, -0.2], [0.94, 0.15, -0.35], [0.89, 0.13, -0.5], [0.8, 0.14, -0.52], [0.8, 0.15, -0.44], [0.85, 0.15, -0.44]], 0.013], [[[0.72, 0.19, 0.06], [0.65, 0.22, -0.05], [0.69, 0.2, -0.18], [0.62, 0.15, -0.3], [0.67, 0.13, -0.4], [0.73, 0.14, -0.35], [0.69, 0.15, -0.31]], 0.011], [[[0.87, 0.18, 0.1], [0.96, 0.17, 0.2], [0.98, 0.11, 0.31], [0.9, 0.1, 0.37], [0.88, 0.11, 0.31]], 0.011]]) s.add('glow', horn(q, (t) => w * (0.35 + sin(PI * t)) + 0.001, (t) => w * (0.35 + sin(PI * t)) + 0.001, 26, 5), '#6a10ff', { k: 1.5, to: '#b04bff', axis: 'z' });
  wisp([[0.86, 0.15, 0.04], [0.93, 0.19, -0.1], [0.9, 0.17, -0.27], [0.95, 0.12, -0.44], [0.88, 0.11, -0.6], [0.76, 0.12, -0.68]], 0.062, 1.9); wisp([[0.73, 0.17, 0.05], [0.67, 0.2, -0.09], [0.71, 0.16, -0.25], [0.65, 0.11, -0.4], [0.56, 0.1, -0.5]], 0.052, 1.9); wisp([[0.84, 0.17, 0.08], [0.95, 0.17, 0.17], [1.0, 0.09, 0.28], [0.93, 0.07, 0.37]], 0.046, 1.9);
  b.anim((t, st) => { const f = st.flash || 0, g = s.group; g.rotation.y = 0.05 * sin(t * 0.9) + 0.03; g.position.y = 0.008 * sin(t * 1.7); g.scale.setScalar(1 + 0.03 * sin(t * 1.1) + 0.12 * f + (st.mem ? 0.05 : 0)); });
}

function dongHoCat(b, tier) {
  const h = H(3), br = '#2d2833', hi = '#8f7a55', R0 = 0.775, Y0 = 0.055, end = 1.4;
  const S = (x) => { x = max(0, min(1, x)); return x * x * (3 - 2 * x); }, rr = (a) => { const x = abs(a) / end; return 0.026 + 0.138 * S((x - 0.03) / 0.6) - 0.02 * S((x - 0.84) / 0.16); }, wst = (a) => 1 - S(abs(a) / 0.62);
  const wt = (t) => wst(mix(-h, h, t));
  b.add('metal', sector(0.53, (t) => 0.955 - 0.1 * wt(t), -h, h, { y: -0.12, h: 0.035, bevel: 0.012, n: 44, seg: 1 }), br);
  b.add('metal', sector(0.52, 0.55, -h, h, { y: -0.12, h: 0.1, bevel: 0.012, n: 44 }), b.trim);
  // Vạch giờ trên mép đế
  for (let i = 0; i <= 12; i++) { const a = mix(-h + 0.09, h - 0.09, i / 12), W = -0.1 * wst(a); b.add(i % 3 ? 'metal' : 'glow', plate([[0.945, -0.008], [i % 3 ? 0.985 : 1.01, -0.008], [i % 3 ? 0.985 : 1.01, 0.008], [0.945, 0.008]], { y: -0.115, h: 0.03, bevel: 0.003, seg: 1 }), i % 3 ? hi : AMH, { at: [W, 0, 0], spin: a, k: i % 3 ? 1 : 2 }); }
  b.add('metal', loft(-h, h, 44, (t, a) => { const r = 0.95 - 0.1 * wst(a); return [[r - 0.018, -0.12], [r + 0.018, -0.12], [r + 0.018, -0.082], [r - 0.018, -0.082]]; }), hi);
  b.add('glass', loft(-end, end, 56, (t, a) => oval(R0, Y0, rr(a), rr(a), 16), 60), '#4a2c86');
  // Vệt sáng dài trên hai bầu thuỷ tinh
  const Q = (u, v, y) => { const a = u / R0, q = rr(a) + 0.004 + y; return P(R0 + q * cos(-v), a, Y0 + q * sin(-v)); };
  for (const e of [-1, 1]) for (const [th, u0, u1, w] of [[0.95, 0.38, 0.98, 0.12], [0.6, 0.62, 0.92, 0.06], [2.1, 0.45, 0.85, 0.07]]) b.add('gloss', stroke(Q, [[e * u0, -th], [e * (u0 + u1) / 2, -th + 0.05], [e * u1, -th]], leafW(w), 0.003, 9, { base: 0 }), '#e8deff');
  // Khung: hai mặt bích, bốn thanh tiện, đai cổ thắt
  for (const s of [-1, 1]) {
    for (const [d, w, k, c] of [[0.1, 0.045, 0.172, '#5b4a72'], [0.085, 0.02, 0.182, b.trim], [0.045, 0.045, 0.16, hi], [0.0, 0.022, 0.12, '#5b4a72']]) { const a = s * (end + 0.02 + (0.1 - d)); b.add('metal', loft(a - w / 2, a + w / 2, 1, () => oval(R0, Y0, k, k, 18), 35), c); }
    b.add('metal', loft(s * 0.045 - 0.012, s * 0.045 + 0.012, 1, () => oval(R0, Y0, 0.075, 0.075, 14), 35), b.trim);
  }
  b.add('metal', loft(-0.035, 0.035, 2, (t) => oval(R0, Y0, 0.055 + 0.01 * sin(PI * t), 0.055 + 0.01 * sin(PI * t), 14), 60), br);
  for (const an of [0.12, PI - 0.12]) b.add('metal', loft(-end, end, 52, (t, a) => { const q = 0.014 + 0.007 * max(0, sin(t * PI * 13)) ** 3, k = 0.18 - 0.1 * wst(a); return oval(R0 + k * cos(an), Y0 + 0.02 * wst(a) - 0.03, q, q, 6); }, 60), hi);
  // Đĩa nhật nguyệt ở cổ: nơi mắt nhìn vào đầu tiên
  b.add('metal', cyl(0.072, 0.066, 0.024, 20), hi, { at: [R0, 0.145, 0] }); b.add('metal', torus(0.066, 0.009, 6, 20), b.trim, { at: [R0, 0.158, 0] });
  b.add('glow', plate([...Array.from({ length: 11 }, (_, i) => polar(0.05, mix(-2.1, 2.1, i / 10))), ...Array.from({ length: 9 }, (_, i) => { const p = polar(0.04, mix(2.0, -2.0, i / 8)); return [p[0] - 0.018 - 0.0, p[1]]; })].map(([x, z]) => [x * 0.95, z * 0.95]), { y: 0.155, h: 0.012, bevel: 0.002, seg: 1 }), AMH, { at: [R0, 0, 0], k: 1.8 });
  b.add('metal', cyl(0.026, 0.026, 0.12, 8), br, { at: [R0, 0.09, 0] });
  const s = b.sub(), sand = (a0, a1, lv) => s.add('glow', loft(a0, a1, 26, (t, a) => { const q = rr(a) * 0.9, L = lv(a); return oval(R0, Y0, q, q, 14).map(([r, y]) => [r, min(y, max(Y0 - q * 0.97, L))]); }, 40), '#1c0258', { to: '#7a22f0', k: 0.8 });
  const la = (a) => Y0 + 0.07 - 0.075 * max(0, 1 - abs(a) / 0.75), lb = (a) => Y0 - 0.115 + 0.11 * max(0, 1 - abs(a - 0.72) / 0.5);
  sand(-1.36, -0.02, la); sand(0.12, 1.36, lb);
  const top = (a0, a1, lv) => { const o = []; for (let i = 0; i < 24; i++) { const f = (k) => { const a = mix(a0, a1, k / 24), y = lv(a), q = rr(a) * 0.88, w = sqrt(max(0, q * q - (y - Y0) ** 2)) * 0.97; return [P(R0 - w, a, y + 0.003), P(R0 + w, a, y + 0.003)]; }, A = f(i), B = f(i + 1); quad(o, A[0], B[0], B[1], A[1]); } s.add('glow', geoOf(o, 0), '#8a2eff', { k: 1.25 }); };
  top(-1.33, -0.1, la); top(0.17, 1.33, lb);
  s.add('glow', tube([P(R0, -0.12, Y0 - 0.0), P(R0, 0.1, Y0), P(R0, 0.4, Y0 + 0.02), P(R0, 0.6, Y0 + 0.005)], 0.0085, 12, 6), AMH, { k: 2.2 });
  // Vân cát lắng thành lớp
  const Q2 = (u, v, y) => { const a = u / R0, q = rr(a) * 0.9 + y; return P(R0 + q * cos(-v), a, Y0 + q * sin(-v)); };
  for (const [v, u0, u1] of [[-0.1, -0.98, -0.42], [0.28, -1.0, -0.36], [0.62, -1.0, -0.34], [0.35, 0.44, 0.68], [0.7, 0.36, 0.86]]) s.add('glow', stroke(Q2, [[u0, v], [(u0 + u1) / 2, v + 0.07], [u1, v]], leafW(0.055), 0.003, 9, { base: -0.004 }), '#c06cff', { k: 1.1 });
  const g = b.sub(), rnd = seeded(8);
  for (let i = 0; i < 12; i++) g.add('glow', gem(0.006 + rnd() * 0.006), AMH, { at: P(R0 + (rnd() - 0.5) * 0.12, 0.25 + i * 0.075, Y0 + 0.03 + rnd() * 0.07), k: 2.2 });
  if (tier >= 2) for (const e of [-1, 1]) for (const an of [0.6, 1.57, 2.54]) b.add('metal', gem(0.024), tier > 2 ? '#7ff0ff' : '#ffc53d', { at: P(R0 + 0.165 * cos(an), e * (end + 0.05), Y0 + 0.165 * sin(an)) });
  const flip = chase(5);
  b.anim((t, st) => { const z = flip(t, st.flip ? -1 : 1), k = abs(z) < 0.05 ? (z < 0 ? -0.05 : 0.05) : z; s.group.scale.z = k; g.group.scale.z = k; g.group.rotation.y = -((t * 0.25) % 0.12); g.group.position.y = 0.01 * sin(t * 5); });
}

function matNaTuong(b, tier) {
  const h = H(1), gold = '#d99a24';
  // Đế sơn son thếp vàng, mép ngoài lượn mây
  b.add('gloss', sector(0.55, (t) => 0.93 + 0.06 * abs(sin(t * PI * 5)) ** 0.7, -h, h, { y: -0.12, h: 0.055, bevel: 0.016, n: 30, seg: 1 }), '#6c0808');
  b.add('metal', sector(0.56, (t) => 0.9 + 0.055 * abs(sin(t * PI * 5)) ** 0.7, -h + 0.03, h - 0.03, { y: -0.07, h: 0.024, bevel: 0.005, seg: 1, n: 20 }), gold);
  b.add('gloss', sector(0.57, 0.88, -h + 0.05, h - 0.05, { y: -0.055, h: 0.025, bevel: 0.008, seg: 1, n: 12 }), '#1b1420');
  b.add('metal', sector(0.52, 0.565, -h, h, { y: -0.12, h: 0.15, bevel: 0.014 }), b.trim);
  // Bông gù mũ tướng hai bên
  for (const s of [-1, 1]) for (const [r, a, y, k, c] of [[0.93, 0.41, 0.0, 0.058, '#e8262a'], [0.63, 0.42, 0.02, 0.05, '#ffb21f'], [0.79, 0.45, 0.0, 0.042, '#22a06b']]) {
    b.add('metal', cyl(k * 0.55, k * 0.4, 0.05, 7), gold, { at: P(r, s * a, y - 0.045) });
    const g = new THREE.IcosahedronGeometry(k, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = 0.9 + 0.2 * abs(sin(p.getX(i) * 190) * cos(p.getY(i) * 170 + p.getZ(i) * 150)); p.setXYZ(i, p.getX(i) * q, p.getY(i) * q, p.getZ(i) * q); } g.computeVertexNormals();
    b.add('matte', g, c, { at: P(r, s * a, y) });
  }
  b.add('metal', cyl(0.27, 0.25, 0.022, 20), '#5a4322', { at: [0.77, -0.028, 0] });
  // Ba mặt quanh trục đứng: đỏ, trắng, đen; mỗi mặt ngửa 45 độ
  const s = b.sub(); s.group.position.set(0.77, -0.03, 0);
  const V = [-0.74, 0.67], Nn = [0.67, 0.74], HW = (v) => 0.178 * sqrt(max(0.02, 1 - (max(0, v - 0.04) / 0.2) ** 2.6 * 0.75 - (max(0, 0.04 - v) / 0.27) ** 2.2 * 0.72));
  const bump = (u, v) => {
    const g = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
    return 0.085 * sqrt(max(0, 1 - (u / 0.235) ** 2 - (v / 0.33) ** 2)) + 0.04 * g(u, 0, 0.026) * g(v, -0.02, 0.05) + 0.018 * g(u, 0, 0.045) * g(v, -0.045, 0.02) + 0.02 * g(v, 0.075, 0.025) * g(abs(u), 0.075, 0.05) - 0.016 * g(v, 0.03, 0.022) * g(abs(u), 0.08, 0.035) + 0.013 * g(v, -0.03, 0.04) * g(abs(u), 0.105, 0.04) + 0.014 * g(v, -0.115, 0.018) * g(u, 0, 0.05) + 0.014 * g(v, -0.19, 0.03) * g(u, 0, 0.05);
  };
  const face = (idx, skin, paint) => {
    const q = idx * TAU / 3, F = (u, v, y) => { const d = bump(u, v) + y, x = 0.135 + v * V[0] + d * Nn[0], yy = 0.052 + v * V[1] + d * Nn[1], z = -u; return [x * cos(q) - z * sin(q), yy, x * sin(q) + z * cos(q)]; };
    const o = [], nu = 12, nv = 12, G = (i, j) => { const v = mix(-0.225, 0.215, j / nv), u = mix(-1, 1, i / nu) * HW(v); return F(u, v, 0); }, B = (i, j) => { const v = mix(-0.225, 0.215, j / nv), u = mix(-1, 1, i / nu) * HW(v); return F(u, v, -0.045); };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) quad(o, G(i, j), G(i + 1, j), G(i + 1, j + 1), G(i, j + 1));
    const wl = []; for (let j = 0; j < nv; j++) { quad(wl, B(nu, j), B(nu, j + 1), G(nu, j + 1), G(nu, j)); quad(wl, G(0, j), G(0, j + 1), B(0, j + 1), B(0, j)); }
    for (let i = 0; i < nu; i++) { quad(wl, B(i, 0), B(i + 1, 0), G(i + 1, 0), G(i, 0)); quad(wl, G(i, nv), G(i + 1, nv), B(i + 1, nv), B(i, nv)); }
    s.add('gloss', geoOf(o, 50), skin); s.add('metal', geoOf(wl, 40), '#8a5a14');
    const S2 = (pts, w, c, y = 0.005, n = 7, mat = 'gloss', k = 1) => { for (const e of [-1, 1]) s.add(mat, stroke(F, pts.map(([u, v]) => [u * e, v]), w, y, max(4, n - 2), { base: -0.006 }), c, { k }); };
    const S1 = (pts, w, c, y = 0.005, n = 8, mat = 'gloss') => s.add(mat, stroke(F, pts, w, y, max(4, n - 3), { base: -0.006 }), c);
    const eye = (ink) => { S2([[0.022, 0.018], [0.075, 0.032], [0.145, 0.062]], leafW(0.034), ink, 0.004, 8); S2([[0.032, 0.022], [0.075, 0.033], [0.128, 0.051]], leafW(0.02), '#f4f0e4', 0.013, 7); S2([[0.063, 0.031], [0.093, 0.037]], leafW(0.017), '#08080a', 0.018, 6); };
    paint(S1, S2, eye);
    // Vương miện vàng ôm trán
    s.add('metal', stroke(F, [[-0.135, 0.158], [-0.07, 0.19], [0, 0.2], [0.07, 0.19], [0.135, 0.158]], (t) => 0.014 + 0.012 * sin(PI * t), 0.02, 10), gold);
    s.add('metal', facet(F, [[-0.024, 0.165], [0, 0.125], [0.024, 0.165], [0, 0.205]], 0.022, 0.034, 0.5), b.trim);
  };
  const ink = '#0d0b10', wh = '#e8dfc8', red = '#b80c0c';
  face(0, '#b00a0c', (S1, S2, eye) => { // mặt đỏ: tướng trung, mày lửa đen viền trắng
    S2([[0.018, 0.045], [0.06, 0.09], [0.12, 0.105], [0.155, 0.15]], leafW(0.036), wh, 0.003, 8); S2([[0.024, 0.055], [0.065, 0.092], [0.115, 0.106], [0.148, 0.142]], leafW(0.021), ink, 0.007, 8); eye(ink);
    S2([[0.03, -0.03], [0.07, -0.055], [0.12, -0.03], [0.13, 0.0], [0.105, 0.002]], tapW(0.011, 0.005), wh, 0.005, 9); S2([[0.022, -0.07], [0.075, -0.095], [0.12, -0.075]], tapW(0.012, 0.004), ink, 0.005, 6);
    S1([[-0.055, -0.118], [0, -0.108], [0.055, -0.118]], leafW(0.024), ink); S1([[-0.038, -0.116], [0, -0.11], [0.038, -0.116]], leafW(0.01), wh, 0.009); S1([[0, 0.03], [0, -0.04]], leafW(0.011), wh); S1([[0, -0.145], [0, -0.215]], tapW(0.03, 0.012), ink);
  });
  face(1, '#ddd2ba', (S1, S2, eye) => { // mặt trắng: gian thần, má hồng, mày xếch mảnh, nét nhăn xanh
    S2([[0.075, -0.03], [0.125, -0.035]], leafW(0.036), '#c84038', 0.003, 6); S2([[0.02, 0.055], [0.07, 0.085], [0.13, 0.135]], leafW(0.015), ink, 0.007, 7); eye(ink);
    S2([[0.02, 0.1], [0.045, 0.13], [0.09, 0.135], [0.095, 0.16]], tapW(0.01, 0.004), '#123a9c', 0.005, 8); S2([[0.03, -0.075], [0.07, -0.1], [0.085, -0.15], [0.055, -0.17]], tapW(0.01, 0.004), '#123a9c', 0.005, 8);
    S1([[-0.04, -0.118], [0, -0.108], [0.04, -0.118]], leafW(0.018), red); S1([[0, 0.05], [0, 0.0]], leafW(0.012), red); S1([[0, -0.165], [0, -0.21]], tapW(0.012, 0.004), ink);
  });
  face(2, '#17141c', (S1, S2, eye) => { // mặt đen: vằn trắng toả như hổ, mắt viền đỏ
    S2([[0.02, 0.05], [0.06, 0.095], [0.125, 0.11], [0.16, 0.15]], leafW(0.028), wh, 0.005, 8); S2([[0.022, 0.018], [0.075, 0.034], [0.15, 0.068]], leafW(0.042), red, 0.003, 8); eye(wh);
    S2([[0.03, -0.02], [0.085, -0.03], [0.15, 0.005]], tapW(0.014, 0.003), wh, 0.005, 7); S2([[0.028, -0.055], [0.085, -0.075], [0.14, -0.045]], tapW(0.014, 0.003), wh, 0.005, 7); S2([[0.05, -0.12], [0.085, -0.125], [0.115, -0.095]], tapW(0.012, 0.003), '#b04bff', 0.005, 6);
    S1([[-0.055, -0.118], [0, -0.106], [0.055, -0.118]], leafW(0.024), red); S1([[-0.04, -0.115], [0, -0.108], [0.04, -0.115]], leafW(0.009), wh, 0.009); S1([[0, 0.045], [0, -0.045]], leafW(0.014), wh); S1([[0, -0.15], [0, -0.215]], tapW(0.022, 0.006), wh);
  });
  s.add('metal', lathe([[0.075, 0.185], [0.08, 0.2], [0.045, 0.212], [0.03, 0.222], [0.03, 0.232], [0.001, 0.24]], 14), gold);
  s.add('glow', ball(0.024, 10, 8), tier > 2 ? '#8ff5ff' : AMH, { at: [0, 0.245, 0], k: 2 });
  if (tier >= 2) for (let i = 0; i < 3; i++) for (const e of [-1, 1]) s.add('metal', horn([[0.05, 0.185, e * 0.05], [0.06, 0.225, e * 0.1], [0.03, 0.245, e * 0.15]], (t) => 0.02 * (1 - t) + 0.002, (t) => 0.012 * (1 - t) + 0.002, 3, 5).rotateY(-i * TAU / 3), b.trim);
  const turn = chase(12);
  b.anim((t, st) => { s.group.rotation.y = turn(t, (st.mem || 0) * TAU / 3); s.group.position.y = -0.03 + 0.02 * (st.flash || 0); });
}

// ═════════════ THÉP
function luoiCua(b, tier) {
  const h = H(2), N = 9, pit = 2 * h / N;
  b.add('metal', sector(0.54, 0.78, -h, h, { y: -0.12, h: 0.085, bevel: 0.018 }), '#2c333e');
  b.add('metal', sector(0.52, 0.565, -h, h, { y: -0.12, h: 0.215, bevel: 0.014 }), b.trim);
  const blade = (q, r, tip, y, th, off, col, to, holes) => {
    const p = []; for (let i = 0; i < N; i++) { const a = -h + i * pit + off, cl = (x) => max(-h, min(h, x)); for (const [R, k] of [[r - 0.02, 0.0], [r, 0.12], [r + (tip - r) * 0.42, 0.5], [tip, 0.99], [r + (tip - r) * 0.45, 0.86], [r - 0.005, 0.8], [r - 0.045, 0.88]]) p.push(polar(R, cl(a + k * pit))); }
    q.add('metal', plate([...p, ...Array.from({ length: 31 }, (_, i) => polar(0.56, mix(h, -h, i / 30)))], { y, h: th, bevel: 0.011, seg: 1, holes, crease: 30 }), col, { to, axis: 'r' });
  };
  const s = b.sub(), slots = [];
  for (let i = 1; i < N; i += 1) { const a = -h + i * pit, o = [], w = 0.012; for (let j = 0; j <= 5; j++) o.push(polar(mix(0.79, 0.87, j / 5), a - 0.09 + 0.1 * (j / 5) ** 1.6 + w / 0.85)); for (let j = 5; j >= 0; j--) o.push(polar(mix(0.79, 0.87, j / 5), a - 0.09 + 0.1 * (j / 5) ** 1.6 - w / 0.85)); slots.push(o.reverse()); }
  blade(s, 0.95, 1.135, 0.02, 0.042, 0, '#dde1e6', '#86a4cc', slots);
  blade(b, 0.9, 1.06, -0.035, 0.036, pit * 0.45, '#3c4654', '#1c3354', []);
  // Mũi hợp kim gắn đầu răng, khía sáng dọc lưỡi
  for (let i = 0; i < N; i++) {
    const a = -h + i * pit, q = (R, k) => polar(R, min(h, a + k * pit));
    s.add('metal', plate([q(1.14, 0.995), q(1.09, 0.94), q(1.055, 0.885), q(1.075, 0.72)], { y: 0.012, h: 0.058, bevel: 0.009, seg: 1 }), tier > 1 ? b.trim : '#ffe9b0');
  }
  s.add('metal', sector(0.905, 0.914, -h + 0.02, h - 0.02, { y: 0.055, h: 0.012, bevel: 0.002, seg: 1, n: 30 }), '#2f6fd0');
  s.add('glow', sector(0.768, 0.779, -h + 0.02, h - 0.02, { y: 0.055, h: 0.012, bevel: 0, n: 30 }), '#4fb4ff', { k: 2 });
  // Mặt bích kẹp lưỡi, ba bậc, bulông và khe tản nhiệt
  b.add('metal', sector(0.57, 0.755, -h, h, { y: 0.055, h: 0.045, bevel: 0.014 }), '#454f5e');
  b.add('metal', sector(0.585, 0.7, -h + 0.03, h - 0.03, { y: 0.095, h: 0.03, bevel: 0.01 }), '#6b7787');
  for (let i = 0; i < 4; i++) hexBolt(b, 0.645, mix(-0.8, 0.8, i / 3), 0.124, 0.034, '#dfe6ee');
  for (let i = 0; i < 3; i++) for (let k = -1; k <= 1; k++) b.add('matte', plate([[0.605, -0.008], [0.685, 0.012], [0.685, 0.028], [0.605, 0.008]], { y: 0.12, h: 0.008, bevel: 0 }), '#12161c', { spin: mix(-0.53, 0.53, i / 2) + k * 0.055 });
  if (tier > 2) for (const a of [-0.53, 0, 0.53]) b.add('glow', gem(0.02), '#8ff5ff', { at: P(0.73, a, 0.108), k: 1.8 });
  b.anim((t, st) => { const f = st.flash || 0; s.group.rotation.y = f * 0.05 * sin(t * 90); s.group.position.y = f * 0.006 * sin(t * 130); });
}

function buaTa(b, tier) {
  const h = H(3), iron = '#4b525c', A = 1.13;
  b.add('metal', sector(0.53, 0.9, -h, h, { y: -0.12, h: 0.045, bevel: 0.016, n: 40 }), '#2b3038');
  b.add('metal', sector(0.52, 0.56, -h, h, { y: -0.12, h: 0.13, bevel: 0.013, n: 40 }), b.trim);
  b.add('metal', sector(0.87, 0.905, -h, 0.85, { y: -0.12, h: 0.075, bevel: 0.012, n: 34 }), '#59626e');
  // Cán gỗ uốn theo cung, chuôi quấn da
  const arc = (a0, a1, n, y = 0.03) => Array.from({ length: n }, (_, i) => P(0.735, mix(a0, a1, i / (n - 1)), y));
  b.add('matte', horn(arc(A - 0.05, -1.4, 12), (t) => 0.07 - 0.008 * sin(PI * t) + 0.004 * sin(t * 40), (t) => 0.062 - 0.006 * sin(PI * t), 34, 12), '#a8692f', { to: '#d79a55' });
  for (const [r, y, w] of [[0.715, 0.092, 0.006], [0.755, 0.09, 0.005], [0.79, 0.07, 0.005]]) b.add('matte', loft(-0.42, 0.72, 22, (t) => oval(r + 0.006 * sin(t * 22), y - 0.001, w, 0.005, 5), 60), '#6d3c16');
  for (let i = 0; i < 9; i++) b.add('matte', horn(arc(-0.56 - i * 0.082, -0.56 - i * 0.082 - 0.09, 3), (t) => 0.074 + 0.009 * sin(PI * t), (t) => 0.066 + 0.009 * sin(PI * t), 4, 12), i % 2 ? '#7a2a1c' : '#93382a');
  for (const [a, w, c] of [[-0.5, 0.05, b.trim], [-1.36, 0.06, '#8b95a1'], [0.72, 0.07, '#8b95a1']]) { b.add('metal', loft(a - w / 2, a + w / 2, 2, () => oval(0.735, 0.03, 0.092, 0.083, 14, 0.85), 35), c); }
  b.add('metal', horn([P(0.735, -1.38, 0.03), P(0.735, -1.49, 0.03)], (t) => 0.085 - 0.025 * t, (t) => 0.078 - 0.025 * t, 4, 12), iron);
  // Gông giữ cán
  for (const a of [-0.28, 0.42]) { b.add('metal', loft(a - 0.045, a + 0.045, 2, () => [[0.625, -0.09], [0.845, -0.09], [0.845, 0.05], [0.8, 0.11], [0.67, 0.11], [0.625, 0.05]], 30), '#59626e'); b.add('metal', loft(a - 0.03, a + 0.03, 1, () => [[0.68, 0.1], [0.79, 0.1], [0.785, 0.122], [0.685, 0.122]], 30), '#79838f'); hexBolt(b, 0.735, a, 0.12, 0.024, b.trim); }
  // Đầu búa: khối gang tám cạnh, hai mặt nện loe, eo thắt
  const s = b.sub(), F = { spin: A }, cy = 0.055;
  s.add('metal', barX([[0.545, 0.115, 0.125, 0.045], [0.565, 0.145, 0.155, 0.05], [0.655, 0.15, 0.16, 0.05], [0.69, 0.125, 0.135, 0.042]], cy), iron, F);
  s.add('metal', barX([[0.69, 0.125, 0.135, 0.042], [0.72, 0.14, 0.15, 0.035], [0.86, 0.14, 0.15, 0.035], [0.89, 0.125, 0.135, 0.042]], cy), '#3a4049', F);
  s.add('metal', barX([[0.89, 0.125, 0.135, 0.042], [0.925, 0.165, 0.17, 0.052], [1.075, 0.17, 0.175, 0.055], [1.105, 0.15, 0.155, 0.055]], cy), iron, F);
  s.add('metal', barX([[1.105, 0.15, 0.155, 0.055], [1.125, 0.143, 0.148, 0.055], [1.135, 0.125, 0.13, 0.05]], cy), '#dfe7ef', F); s.add('metal', barX([[0.525, 0.1, 0.11, 0.045], [0.545, 0.115, 0.125, 0.045]], cy), '#dfe7ef', F);
  // Phù điêu đúc nổi, nêm sắt, vết mẻ sáng, khe nứt nung
  s.add('metal', starGeo(6, 0.07, 0.034, 0.02), b.trim, { at: [0.79, cy + 0.15, 0], spin: A }); s.add('metal', torus(0.082, 0.009, 6, 24), '#9aa5b1', { at: [0.79, cy + 0.151, 0], spin: A });
  for (const x of [0.61, 1.0]) for (const e of [-1, 1]) s.add('metal', plate([[x - 0.035, e * 0.03], [x + 0.045, e * 0.03], [x + 0.045, e * 0.05], [x - 0.035, e * 0.05]], { y: cy + (x > 0.8 ? 0.17 : 0.156), h: 0.013, bevel: 0.004, seg: 1 }), '#7b8591', F);
  for (const [x, y, z, r, q] of [[1.09, cy + 0.15, 0.1, 0.03, 0.3], [1.095, cy + 0.06, 0.158, 0.026, 1.1], [0.57, cy + 0.14, -0.07, 0.022, 0.4], [1.08, cy + 0.12, -0.135, 0.03, 0.8]]) s.add('metal', gem(r), '#f4f8fc', { scale: [1.2, 0.5, 1], rot: [q, q, 0.5], at: [x, y, z], spin: A });
  const T = (u, v, y) => { const p = [v, cy + 0.173 + y, u]; return [p[0] * cos(A) - p[2] * sin(A), p[1], p[0] * sin(A) + p[2] * cos(A)]; };
  s.add('glow', stroke(T, [[0.115, 1.06], [0.07, 1.035], [0.075, 1.0], [0.02, 0.985], [0.01, 0.945]], () => 0.006, 0.006, 0, { straight: true }), ICE, { k: 2.4 }); s.add('glow', stroke(T, [[0.075, 1.0], [0.1, 0.965]], () => 0.004, 0.006, 0, { straight: true }), ICE, { k: 2.4 });
  if (tier >= 2) for (const x of [0.703, 0.877]) s.add('metal', barX([[x - 0.012, 0.147, 0.157, 0.04], [x + 0.012, 0.147, 0.157, 0.04]], cy), b.trim, F);
  if (tier > 2) for (const e of [-1, 1]) { s.add('glow', gem(0.03), '#8ff5ff', { at: [0.79, cy + 0.02, e * 0.145], spin: A, k: 1.7 }); }
  b.anim((t, st) => { const f = st.flash || 0; s.group.position.set(cos(A) * 0.05 * f, 0, sin(A) * 0.05 * f); });
}

function dinhTan(b, tier) {
  const h = H(1), pa = '#14474e', pa2 = '#0d3038';
  b.add('metal', sector(0.53, 0.94, -h, h, { y: -0.12, h: 0.07, bevel: 0.015 }), '#333b46');
  b.add('metal', sector(0.52, 0.56, -h, h, { y: -0.12, h: 0.17, bevel: 0.014 }), b.trim);
  // Bản mã dưới có tai vuông, bản mã trên bo góc, nẹp giữa
  const step = (t) => { const k = abs(t - 0.5) * 2; return k > 0.9 ? 0.93 : k > 0.52 ? 1.02 : k > 0.42 ? 0.95 : 1.05; };
  b.add('gloss', sector(0.565, step, -h, h, { y: -0.055, h: 0.06, bevel: 0.014, seg: 1, n: 60 }), pa2);
  const cut = (x0, x1, z, c) => [[x0 + c, -z], [x1 - c, -z], [x1, -z + c], [x1, z - c], [x1 - c, z], [x0 + c, z], [x0, z - c], [x0, -z + c]];
  b.add('gloss', plate(cut(0.585, 0.985, 0.265, 0.055), { y: 0.0, h: 0.055, bevel: 0.014, seg: 2 }), pa, { to: '#1f6a70' });
  b.add('metal', plate(cut(0.6, 0.965, 0.052, 0.02), { y: 0.05, h: 0.035, bevel: 0.01, seg: 1 }), '#8b97a5');
  // Sáu đinh đầu tròn to, vành dập và vệt sơn tróc
  for (const x of [0.67, 0.785, 0.9]) for (const e of [-1, 1]) {
    b.add('metal', cyl(0.069, 0.064, 0.014, 16), '#232a33', { at: [x, 0.06, e * 0.155] }); b.add('metal', lathe([[0.056, 0], [0.056, 0.012], [0.05, 0.032], [0.036, 0.046], [0.03, 0.048], [0.027, 0.043], [0.0001, 0.043]], 16), '#a4b0bd', { at: [x, 0.064, e * 0.155] });
    if (tier >= 2) b.add('metal', torus(0.061, 0.0075, 5, 16), b.trim, { at: [x, 0.07, e * 0.155] });
  }
  for (const x of [0.7, 0.87]) hexBolt(b, x, 0, 0.084, 0.038, x > 0.8 ? b.trim : '#c9d3de');
  // Đinh ngang mép ngoài
  for (const a of [-0.17, 0, 0.17]) b.add('metal', lathe([[0.04, 0], [0.04, 0.014], [0.033, 0.034], [0.022, 0.042], [0.0001, 0.042]], 14), '#a4b0bd', { rot: [0, 0, -PI / 2], at: [1.045, -0.025, 0], spin: a });
  // Hai ngàm kẹp ôm sang hàng xóm, mũi tên phát sáng
  for (const e of [-1, 1]) {
    b.add('metal', loft(e * (h - 0.09) - 0.055, e * (h - 0.09) + 0.055, 2, () => [[0.6, -0.06], [1.0, -0.06], [1.0, 0.06], [0.955, 0.11], [0.66, 0.11], [0.6, 0.06]], 30), '#4a5563');
    b.add('metal', loft(e * (h - 0.09) - 0.03, e * (h - 0.09) + 0.03, 1, () => [[0.985, -0.045], [1.05, -0.045], [1.05, 0.03], [0.985, 0.05]], 30), '#8b97a5');
    for (const r of [0.73, 0.88]) { const u = e * (h - 0.09); b.add('glow', stroke((x, v, y) => P(r + v, u + x * e / 0.8, 0.11 + y), e > 0 ? [[-0.018, 0.045], [0.02, 0], [-0.018, -0.045]] : [[-0.018, -0.045], [0.02, 0], [-0.018, 0.045]].map(([x, v]) => [x, v]), () => 0.0085, 0.008, 0, { straight: true }), ICE, { k: 2 }); }
  }
  if (tier > 2) b.add('glow', gem(0.026), '#8ff5ff', { at: [0.785, 0.108, 0], k: 1.8 });
}

function biSat(b, tier) {
  const h = H(2), n = 6, brass = '#c9923a';
  b.add('metal', sector(0.53, 0.99, -h, h, { y: -0.12, h: 0.05, bevel: 0.014 }), '#2e3641');
  // Vành trong máng lõm, viền bậc
  b.add('metal', loft(-h, h, 34, () => [[0.52, -0.1], [0.6, -0.1], [0.6, -0.035], [0.577, 0.0], [0.577, 0.05], [0.6, 0.085], [0.6, 0.125], [0.585, 0.14], [0.535, 0.14], [0.52, 0.125]], 30), '#aab6c4');
  b.add('metal', sector(0.527, 0.556, -h, h, { y: 0.13, h: 0.025, bevel: 0.008 }), b.trim);
  // Ray toả, bi chạy trong rãnh; lược đồng ngăn bi
  const aa = (i) => mix(-h + 0.165, h - 0.165, i / (n - 1)), st = (aa(1) - aa(0)) / 2;
  for (let i = 0; i < n; i++) { b.add('matte', plate([[0.62, -0.05], [0.985, -0.05], [0.985, 0.05], [0.62, 0.05]], { y: -0.078, h: 0.012, bevel: 0 }), '#12161c', { spin: aa(i) }); b.add('glow', plate([[0.63, -0.006], [0.98, -0.006], [0.98, 0.006], [0.63, 0.006]], { y: -0.068, h: 0.006, bevel: 0 }), '#4fb4ff', { spin: aa(i), k: 1.8 }); }
  for (let i = 0; i <= n; i++) {
    const a = i === 0 ? -h + 0.03 : i === n ? h - 0.03 : aa(0) + st * (2 * i - 1), w0 = i % n ? 0.017 : 0.014, w1 = i % n ? 0.052 : 0.018;
    const sg = i === 0 ? -1 : 1, pts = i % n ? [[0.6, -w0], [0.93, -w1], [0.985, -w1 * 0.5], [0.985, w1 * 0.5], [0.93, w1], [0.6, w0]] : [[0.6, -w0], [0.97, -w1], [0.97, w1], [0.6, w0]];
    b.add('metal', plate(pts, { y: -0.075, h: 0.115, bevel: 0.012, seg: 1 }), brass, { spin: a, to: '#ffd98a', axis: 'r' });
    b.add('metal', dome(0.019, 0.016, 8), tier >= 2 ? b.trim : '#7d5a20', { at: [0.93, 0.04, 0], spin: a, k: 1 }); if (tier > 2 && i % n) b.add('glow', gem(0.018), '#8ff5ff', { at: [0.8, 0.045, 0], spin: a, k: 1.6 });
  }
  b.add('metal', loft(-h, h, 34, () => [[0.965, -0.115], [1.005, -0.115], [1.015, -0.09], [1.0, -0.05], [0.97, -0.045]], 30), '#8794a4');
  // Bi gang lớn
  const s = b.sub(), R = 0.1, r0 = 0.69;
  for (let i = 0; i < n; i++) { s.add('mirror', ball(R, 20, 14), '#d4dde8', { at: [r0, 0.035, 0], spin: aa(i) }); s.add('metal', torus(R * 0.985, 0.006, 5, 22), '#4d5866', { rot: [0.5, 0.3 * i, 0.35], at: [r0, 0.035, 0], spin: aa(i) }); }
  const cs = Array.from({ length: n }, (_, i) => [cos(aa(i)), sin(aa(i)), aa(i)]);
  const near = (a) => cs.reduce((m, c) => (abs(a - c[2]) < abs(a - m[2]) ? c : m));
  // Ba số: góc của viên bi gần nhất và toạ độ gốc theo hướng toả, hướng ngang của viên đó
  const warp = warper(s, (x, z) => { const c = near(Math.atan2(z, x)); return [c[2], x * c[0] + z * c[1], z * c[0] - x * c[1]]; }, (d, p, k) => { let a = 9, c = 1, q = 0; for (let j = 0; j < p.length; j += 3) { if (d[j] !== a) { a = d[j]; c = cos(a); q = sin(a); } const u = d[j + 1] + k, v = d[j + 2]; p[j] = u * c - v * q; p[j + 2] = u * q + v * c; } });
  const slide = chase(9);
  b.anim((t, o) => warp(slide(t, o.out === false ? 0 : 0.265) + 0.03 * (o.flash || 0)));
}

function loXo(b, tier) {
  const h = H(1), red = '#d42a22', R0 = 0.785, Y0 = 0.055;
  b.add('metal', sector(0.53, 0.92, -h, h, { y: -0.12, h: 0.04, bevel: 0.014 }), '#2c333e');
  b.add('metal', sector(0.52, 0.56, -h, h, { y: -0.12, h: 0.13, bevel: 0.014 }), b.trim);
  // Máng vàng đen cảnh báo dưới lò xo
  for (let i = 0; i < 9; i++) { const a = mix(-0.26, 0.26, i / 8); b.add('gloss', plate([P(0.905, a - 0.03, 0), P(0.965, a - 0.005, 0), P(0.965, a + 0.05, 0), P(0.905, a + 0.025, 0)].map((p) => [p[0], p[2]]), { y: -0.118, h: 0.045, bevel: 0.004, seg: 1 }), i % 2 ? '#17191d' : '#ffc21f'); }
  const seat = (q, s, a) => {
    const d = (o, w, k, c, m = 'gloss', e = 0.8) => q.add(m, loft(a + s * o - w / 2, a + s * o + w / 2, 2, () => oval(R0, Y0, k, k * 0.98, 18, e), 35), c);
    d(0.0, 0.055, 0.178, red); d(-0.045, 0.035, 0.15, '#ff5a45'); d(-0.075, 0.03, 0.085, '#aeb9c6', 'metal', 1); d(0.022, 0.018, 0.182, b.trim, 'metal');
  };
  seat(b, -1, -h + 0.045);
  b.add('metal', loft(-h + 0.04, h - 0.09, 12, () => oval(R0, Y0, 0.034, 0.034, 10), 60), '#59626e');
  b.add('glow', loft(-h + 0.04, h - 0.1, 12, () => [[R0 - 0.007, Y0 + 0.03], [R0 + 0.007, Y0 + 0.03], [R0 + 0.007, Y0 + 0.038], [R0 - 0.007, Y0 + 0.038]]), ICE, { k: 1.8 });
  for (const r of [0.63, 0.93]) hexBolt(b, r, -h + 0.05, 0.13, 0.02, STEEL);
  // Cuộn lò xo uốn theo cung, hai đầu mài phẳng; đế đón đòn chạy theo khi nén
  const s = b.sub(), a0 = -h + 0.1, a1 = h - 0.1, turns = 6.2, N = 110, pts = [];
  for (let i = 0; i <= N; i++) { const t = i / N, e = min(1, min(t, 1 - t) * 9), f = t * turns * TAU, k = 0.137; pts.push(P(R0 + k * cos(f), mix(a0, a1, t < 0.06 ? t * 0.4 : t > 0.94 ? 1 - (1 - t) * 0.4 : t) , Y0 + k * sin(f))); }
  s.add('metal', tube(pts, 0.027, 124, 8), '#e6edf5', { to: '#a9b7c8', axis: 'y' });
  seat(s, 1, h - 0.045);
  s.add('metal', loft(h - 0.065, h - 0.03, 1, () => oval(R0, Y0, 0.05, 0.05, 6, 1), 20), '#dfe6ee');
  if (tier >= 2) { const q = []; for (let i = 0; i <= 70; i++) { const t = i / 70, f = t * 5 * TAU + 1; q.push(P(R0 + 0.075 * cos(f), mix(a0, a1, t), Y0 + 0.075 * sin(f))); } s.add('metal', tube(q, 0.013, 76, 5), b.trim); }
  if (tier > 2) for (const e of [-1, 0, 1]) s.add('glow', gem(0.022), '#8ff5ff', { at: P(R0 + e * 0.11, h - 0.045, Y0 + 0.175 - abs(e) * 0.06), k: 1.6 });
  const warp = warper(s, (x, z) => { const a = Math.atan2(z, x); return [x, z, 0.5 * max(0, min(1, (a + h) / (2 * h)))]; }, (d, p, k) => { for (let j = 0; j < p.length; j += 3) { const a = d[j + 2] * k, q = a - a * a * a / 6, c = 1 - a * a / 2 + a * a * a * a / 24; p[j] = d[j] * c + d[j + 1] * q; p[j + 2] = d[j + 1] * c - d[j] * q; } });
  b.anim((t, st) => warp((st.flash || 0) * (0.65 + 0.35 * cos(t * 38))));
}

function keoDeo(b, tier) {
  const h = H(1);
  // Khay thiếc đựng kẹo, mép gợn như giấy gói
  b.add('metal', sector(0.53, (t) => 0.95 + 0.022 * sin(t * 62), -h, h, { y: -0.12, h: 0.04, bevel: 0.012, n: 64, seg: 1 }), '#8d9cb0');
  b.add('gloss', sector(0.57, 0.925, -h + 0.04, h - 0.04, { y: -0.085, h: 0.02, bevel: 0.008, seg: 1 }), '#e88aa6');
  b.add('metal', sector(0.52, 0.56, -h, h, { y: -0.12, h: 0.12, bevel: 0.014 }), b.trim);
  // Kẹo vòng và kẹo viên hai bên, rắc đường
  const rnd = seeded(4), cand = [[-0.4, 0.88, '#ffb300'], [0.41, 0.9, '#19c37d'], [-0.41, 0.65, '#3aa8ff'], [0.4, 0.66, '#ff7a1a']];
  cand.forEach(([a, r, c], i) => {
    if (i < 2) b.add('gloss', torus(0.048, 0.026, 7, 15), c, { at: P(r, a, -0.035), rot: [0.12, 0, i ? 0.2 : -0.2] }); else b.add('gloss', lathe([[0.052, -0.065], [0.056, -0.05], [0.04, -0.005], [0.028, 0.02], [0.012, 0.032], [0.001, 0.034]], 14), c, { at: P(r, a, 0) });
  });
  for (let i = 0; i < 26; i++) { const a = mix(-h + 0.05, h - 0.05, rnd()), r = mix(0.6, 0.91, rnd()); b.add('gloss', new THREE.BoxGeometry(0.014, 0.014, 0.014), '#ffffff', { rot: [rnd() * 3, rnd() * 3, 0], at: P(r, a, -0.06) }); }
  // Gấu: dựng ở hệ (phải, lên, trước) rồi ngả lưng 42 độ, mặt nhìn ra ngoài
  const s = b.sub(), t0 = 0.72, up = [-cos(t0) * 1, sin(t0), 0], fr = [sin(t0), cos(t0), 0], m = basis([0.015, 0.105, 0], [0, 0, -1], up, fr);
  s.group.position.set(0.765, -0.082, 0);
  const B = (x, y, z, rx, ry, rz, w = 16, q = 10) => {
    const g = xf(ell(x, y, z, rx, ry, rz, w, q), m);
    s.add('gloss', g, '#8a0018', { to: '#e8102e' }); 
    if (w > 15) s.add('glass', xf(ell(x, y, z, rx * 1.09, ry * 1.09, rz * 1.09, 14, 9), m), '#ff1838', { k: 1.1 });
  };
  B(0, -0.05, 0, 0.125, 0.135, 0.1); B(0, 0.12, 0.015, 0.118, 0.1, 0.095);
  for (const e of [-1, 1]) {
    B(e * 0.092, 0.2, 0.0, 0.045, 0.045, 0.03, 10, 8); B(e * 0.118, -0.005, 0.07, 0.042, 0.062, 0.045, 10, 8); B(e * 0.085, -0.155, 0.06, 0.055, 0.058, 0.066, 10, 8);
    s.add('gloss', xf(ell(e * 0.092, 0.2, 0.03, 0.025, 0.025, 0.012, 8, 6), m), '#ff5a74'); s.add('gloss', xf(ell(e * 0.087, -0.158, 0.128, 0.03, 0.032, 0.01, 8, 6), m), '#ff5a74');
    s.add('gloss', xf(ell(e * 0.043, 0.145, 0.113, 0.015, 0.02, 0.01, 9, 7), m), '#3a0410'); s.add('glow', xf(ell(e * 0.043 - 0.005, 0.152, 0.123, 0.005, 0.006, 0.004, 6, 4), m), '#ffffff', { k: 1.5 });
  }
  B(0, 0.1, 0.095, 0.052, 0.04, 0.035, 12, 8); s.add('gloss', xf(ell(0, 0.118, 0.133, 0.019, 0.013, 0.01, 8, 6), m), '#3a0410');
  const F = (u, v, y) => new THREE.Vector3(u, v, 0.125 + y - 6 * u * u).applyMatrix4(m).toArray();
  s.add('gloss', stroke(F, [[-0.022, 0.092], [0, 0.082], [0.022, 0.092]], () => 0.0035, 0.012, 5), '#3a0410');
  // Nơ kim loại theo bậc
  if (tier >= 1) for (const e of [-1, 1]) s.add('metal', xf(horn([[0, 0.03, 0.115], [e * 0.035, 0.045, 0.125], [e * 0.065, 0.03, 0.115]], (t) => 0.01 + 0.022 * t, (t) => 0.012, 5, 7), m), b.trim);
  if (tier >= 1) s.add('metal', xf(ball(0.018, 7, 5).translate(0, 0.03, 0.125), m), b.trim);
  if (tier >= 2) { s.add('metal', xf(lathe([[0.045, 0], [0.052, 0.012], [0.05, 0.022]], 16).translate(0, 0.212, 0.012), m), '#ffc53d'); for (let i = 0; i < 5; i++) s.add('metal', xf(horn([[0.048, 0.01, 0], [0.058, 0.05, 0]], (t) => 0.018 * (1 - t) + 0.002, () => 0.006, 2, 5).rotateY(i / 5 * TAU).translate(0, 0.212, 0.012), m), '#ffc53d'); }
  if (tier > 2) s.add('glow', xf(gem(0.02).translate(0, -0.03, 0.125), m), '#8ff5ff', { k: 1.8 });
  b.anim((t, st) => { const f = st.flash || 0, w = 0.018 * sin(t * 4.3) + f * 0.28 * cos(t * 26); s.group.scale.set(1 + w * 0.45, 1 - w, 1 + w * 0.6); s.group.rotation.x = 0.03 * sin(t * 3.1) + 0.08 * f * sin(t * 30); });
}

function dongXuCo(b, tier) {
  const h = H(1), cu = ['#7a4a18', '#5f4a22', '#8a5620', '#6e4a1c'], cord = '#8f0a10', edge = '#c48a34';
  b.add('matte', sector(0.55, 0.9, -h, h, { y: -0.12, h: 0.05, bevel: 0.014 }), '#3a0a0e');
  b.add('metal', sector(0.52, 0.56, -h, h, { y: -0.12, h: 0.14, bevel: 0.014 }), b.trim);
  b.add('metal', sector(0.885, 0.93, -h, h, { y: -0.12, h: 0.075, bevel: 0.012 }), '#5c3a14');
  // Một đồng: gờ ngoài, gờ lỗ vuông, bốn vầng mây và bốn chấm (hoạ tiết, không phải chữ)
  const coin = (r, col, O, seg, rich) => {
    const q = r * 0.25, sq = (k) => [[-k, -k], [-k, k], [k, k], [k, -k]], A = (g, c) => b.add('metal', g, c, O);
    A(plate(ngon(seg, r * 0.94), { y: -0.012, h: 0.024, bevel: 0, seg: 1, holes: [sq(q)] }), col);
    A(plate(ngon(seg, r), { y: -0.022, h: 0.044, bevel: 0.009, seg: 1, holes: [ngon(seg, r * 0.84).reverse()] }), edge);
    A(plate(sq(q * 1.42).reverse(), { y: -0.02, h: 0.04, bevel: 0.006, seg: 1, holes: [sq(q)] }), edge);
    for (let i = 0; i < 4; i++) {
      const T = (u, v, y) => { const a = u + i * PI / 2; return [v * cos(a), 0.012 + y, v * sin(a)]; }, d = r * 0.62;
      A(lathe([[r * 0.08, 0], [r * 0.055, 0.01], [0.0001, 0.013]], 6).translate(d * cos((i + 0.5) * PI / 2) * 1.02, 0.012, d * sin((i + 0.5) * PI / 2) * 1.02), '#e0aa50');
      if (rich) for (const e of [-1, 1]) A(stroke(T, [[0, r * 0.5], [e * 0.22, r * 0.56], [e * 0.34, r * 0.68], [e * 0.2, r * 0.75], [e * 0.13, r * 0.66]], tapW(r * 0.045, r * 0.022), 0.011, 6), '#e0aa50');
      else A(stroke(T, [[-0.3, r * 0.6], [0, r * 0.7], [0.3, r * 0.6]], leafW(r * 0.05), 0.009, 3), '#e0aa50');
    }
  };
  for (const [a, y, t, r, c] of [[-0.4, -0.01, -0.35, 0.145, 0], [0.4, -0.01, 0.35, 0.145, 1], [-0.235, 0.035, -0.35, 0.155, 2], [0.235, 0.035, 0.35, 0.155, 3]]) coin(r, cu[c], { rot: [t, 0, -0.1], at: [0.765, y, 0], spin: a }, 14);
  coin(0.215, '#8a5218', { rot: [0, 0, -0.3], at: [0.82, 0.12, 0] }, 28, true);
  // Dây đỏ luồn lỗ vuông, nút thắt và tua bay ra ngoài
  b.add('gloss', tube([P(0.72, -h + 0.02, -0.02), P(0.76, -0.4, 0.03), P(0.765, -0.3, 0.075), P(0.77, -0.22, 0.03)], 0.019, 9, 6), cord, { to: '#c81a14' });
  b.add('gloss', tube([P(0.72, h - 0.02, -0.02), P(0.76, 0.4, 0.03), P(0.765, 0.3, 0.075), P(0.77, 0.22, 0.03)], 0.019, 9, 6), cord, { to: '#c81a14' });
  for (const e of [-1, 1]) b.add('gloss', tube([[0.8, 0.06, e * 0.02], [0.825, 0.15, e * 0.02], [0.9, 0.15, e * 0.022], [1.0, 0.1, e * 0.012]], 0.016, 12, 6), '#b01016');
  for (const e of [-1, 1]) b.add('gloss', tube([[0.985, 0.095, 0], [0.955, 0.12, e * 0.055], [0.99, 0.11, e * 0.09], [1.035, 0.085, e * 0.06], [1.01, 0.09, 0]], 0.015, 14, 6), '#c81a14');
  b.add('gloss', ell(1.0, 0.095, 0, 0.028, 0.028, 0.032, 10, 7), '#d8261c'); b.add('metal', cyl(0.026, 0.026, 0.026, 10), b.trim, { rot: [0, 0, PI / 2 - 0.5], at: [1.034, 0.075, 0] });
  const s = b.sub(); s.group.position.set(1.04, 0.07, 0);
  for (let i = 0; i < 5; i++) { const e = (i - 2) / 2; s.add('gloss', horn([[0, 0, e * 0.012], [0.03, -0.035, e * 0.03], [0.05, -0.09, e * 0.05], [0.045, -0.16, e * 0.058]], () => 0.013, () => 0.012, 4, 4), i % 2 ? '#c81a14' : cord); }
  b.add('glow', torus(0.217, 0.004, 3, 28), '#ffb52e', { rot: [0, 0, -0.3], at: [0.819, 0.118, 0], k: 1.7 });
  if (tier >= 2) for (const e of [-1, 1]) b.add('gloss', ball(0.028, 9, 7), '#0f8a5a', { at: P(0.765, e * 0.31, 0.085) });
  if (tier > 2) for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; b.add('metal', gem(0.02), '#7ff0ff', { at: [0.82 + 0.19 * cos(a), 0.145 - 0.058 * cos(a), 0.199 * sin(a)] }); }
  b.anim((t, st) => { const f = st.flash || 0; s.group.rotation.x = 0.16 * sin(t * 3.4) + 0.4 * f * sin(t * 22); s.group.rotation.z = 0.12 + 0.1 * sin(t * 2.1); });
}

function ocLong(b, tier) {
  const h = H(1), rust = '#a8440e', dkr = '#7a3312', steel = '#9aa3ad';
  b.add('metal', sector(0.53, 0.9, -h, h, { y: -0.12, h: 0.06, bevel: 0.018 }), '#4a4e55');
  b.add('metal', sector(0.52, 0.56, -h, h, { y: -0.12, h: 0.16, bevel: 0.014 }), b.trim);
  // Gối đỡ nứt, vệt gỉ loang, lỗ ốc trống
  for (const e of [-1, 1]) {
    b.add('metal', sector(0.6, 0.86, e > 0 ? 0.24 : -h + 0.02, e > 0 ? h - 0.02 : -0.24, { y: -0.07, h: 0.1, bevel: 0.022, seg: 2 }), '#6d747d'); b.add('matte', sector(0.63, 0.83, e > 0 ? 0.27 : -h + 0.05, e > 0 ? h - 0.05 : -0.27, { y: 0.02, h: 0.016, bevel: 0.006, seg: 1 }), e > 0 ? rust : '#a3481a');
    b.add('metal', torus(0.043, 0.012, 6, 16), steel, { at: P(0.73, e * 0.37, 0.036) }); b.add('matte', cyl(0.038, 0.038, 0.006, 14), '#0d0f12', { at: P(0.73, e * 0.37, 0.036) });
  }
  hexBolt(b, 0.73, -0.37, 0.02, 0.034, '#8d6a50');
  // Đai ốc sáu cạnh giữ đuôi vít
  const nut = plate(ngon(6, 0.158, PI / 6), { y: -0.045, h: 0.09, bevel: 0.018, seg: 1, holes: [ngon(16, 0.1).reverse()] });
  b.add('metal', nut, '#7d8791', { rot: [0, 0, PI / 2], at: [0.645, 0.052, 0] });
  b.add('glow', torus(0.108, 0.007, 5, 22), '#ff8a2a', { rot: [0, 0, PI / 2], at: [0.695, 0.052, 0], k: 2 });
  // Con vít khổng lồ nằm hướng ra, đầu thò quá vành
  const s = b.sub(); s.group.position.set(0.66, 0.056, 0);
  const X = (g) => g.rotateZ(-PI / 2); // trục y của khối xoay thành +x
  s.add('metal', X(cyl(0.074, 0.074, 0.36, 18).translate(0, 0.12, 0)), '#8b6a52', { to: '#c7ced6', axis: 'x' });
  const pts = [], T = 5.4; for (let i = 0; i <= 88; i++) { const t = i / 88, f = t * T * TAU; pts.push([-0.05 + 0.31 * t, 0.085 * cos(f), 0.085 * sin(f)]); }
  const th = tube(pts, 0.0215, 100, 6); s.add('metal', th, '#d9dfe6', { to: '#d0713a', axis: 'x' });
  // Vòng đệm vênh bị lỏng
  s.add('metal', X(plate(ngon(20, 0.142), { y: 0, h: 0.018, bevel: 0.005, seg: 1, holes: [ngon(14, 0.088).reverse()] })), '#c3ccd6', { rot: [0, 0.2, 0.12], at: [0.275, 0, 0] });
  // Đầu lục giác, mặt nón, rãnh chữ thập, mảng gỉ
  s.add('metal', X(cyl(0.14, 0.148, 0.022, 20)), '#a34a18', { at: [0.325, 0, 0] });
  s.add('metal', X(plate(ngon(6, 0.156, PI / 6), { y: 0.33, h: 0.1, bevel: 0.024, seg: 2, crease: 30 })), rust, { to: '#d0702a', axis: 'y' });
  s.add('metal', X(cyl(0.12, 0.1, 0.014, 20).translate(0, 0.434, 0)), '#b9c2cc');
  for (const q of [0, PI / 2]) s.add('matte', X(plate([[-0.085, -0.019], [0.085, -0.019], [0.085, 0.019], [-0.085, 0.019]], { y: 0.436, h: 0.009, bevel: 0 }).rotateY(q)), '#1c0d06');
  const rn = seeded(6); for (let i = 0; i < 9; i++) { const a = rn() * TAU; s.add('matte', ell(0, 0, 0, 0.022 + rn() * 0.02, 0.005, 0.016 + rn() * 0.012, 7, 5), i % 2 ? dkr : '#e8792e', { rot: [0, rn() * 3, 0], at: [0.345 + rn() * 0.07, 0.136, (rn() - 0.5) * 0.13] }); }
  if (tier >= 2) s.add('metal', X(torus(0.11, 0.01, 6, 20)), b.trim, { at: [0.44, 0, 0] });
  if (tier > 2) s.add('glow', gem(0.026), '#8ff5ff', { at: [0.452, 0, 0], k: 1.8 });
  b.anim((t, st) => { const f = st.flash || 0, w = 1 + 3 * f; s.group.rotation.set(0.35 * sin(t * 1.4) + f * 1.2, 0.045 * w * sin(t * 5.1), 0.03 + 0.035 * w * sin(t * 6.3)); s.group.position.x = 0.655 + 0.012 * sin(t * 1.4); });
}

function thuyNgan(b, tier) {
  const h = H(2), hg = '#b4c0cd', blk = '#07090d';
  // Máng đen men bóng, thành cao, mép ngoài hạ thấp ba quãng cho thuỷ ngân tràn
  b.add('gloss', loft(-h, h, 40, (t) => { const e = 0.045 - 0.075 * max(0, sin(t * PI * 3)) ** 2; return [[0.54, -0.12], [0.9, -0.12], [0.985, -0.075], [1.0, e], [0.985, e + 0.014], [0.955, e], [0.925, -0.06], [0.62, -0.06], [0.595, 0.05], [0.575, 0.065], [0.54, 0.065]]; }, 40), blk, { to: '#1a1f28' });
  b.add('metal', sector(0.52, 0.55, -h, h, { y: -0.12, h: 0.2, bevel: 0.012 }), b.trim);
  b.add('glow', loft(-h + 0.02, h - 0.02, 30, () => [[0.578, 0.062], [0.588, 0.062], [0.588, 0.072], [0.578, 0.072]]), '#3fa8ff', { k: 2 });
  for (const e of [-1, 1]) b.add('gloss', loft(e * (h - 0.02) - 0.02, e * (h - 0.02) + 0.02, 1, () => [[0.56, -0.11], [0.93, -0.11], [0.985, -0.06], [0.985, 0.06], [0.95, 0.085], [0.6, 0.085], [0.56, 0.07]], 30), '#11151c');
  for (const e of [-1, 1]) for (const r of [0.66, 0.77, 0.88]) b.add('metal', dome(0.017, 0.014, 8), b.trim, { at: P(r, e * (h - 0.02), 0.083) });
  // Mặt kim loại lỏng căng tròn: ba lưỡi sóng tràn mép, gợn vòng chạy chéo
  const s = b.sub(), q = h - 0.06, K = 18;
  const S = (t, j) => {
    const a = mix(-q, q, t), ph = j / K * TAU, w = (0.5 + 0.5 * sin((t * 3 - 0.25) * TAU)) ** 1.4, ed = sqrt(max(0, 1 - abs(2 * t - 1) ** 14));
    const ri = 0.61, ro = mix(0.93, 1.095, w), c = (ri + ro) / 2, k = (ro - ri) / 2, up = sin(ph) > 0;
    const x = cos(ph), r = c + k * Math.sign(x) * abs(x) ** 0.85, top = 0.085 + 0.055 * w, sag = -0.055 * w * max(0, x) ** 2;
    let y = up ? -0.015 + sag + (top + 0.015) * sin(ph) ** 0.75 + 0.013 * sin(r * 44 - a * 9) * sin(ph) : -0.015 + sag + 0.055 * sin(ph);
    return P(mix(0.78, r, ed), a, mix(-0.02, y, ed));
  };
  const pos = [], idx = [], N = 72;
  for (let i = 0; i <= N; i++) for (let j = 0; j < K; j++) pos.push(...S(i / N, j));
  for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const k = (j + 1) % K, A = i * K; idx.push(A + j, A + k, A + K + k, A + j, A + K + k, A + K + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  s.add('mirror', g, '#313b48', { to: '#dfe8f1' });
  // Cột bắn vương miện và giọt tròn lơ lửng
  const d = b.sub(), dr = [[0.84, 0, 0.175, 0.048], [0.72, -0.36, 0.155, 0.04], [0.95, 0.42, 0.15, 0.042], [1.1, 0.33, 0.02, 0.03], [1.1, -0.34, 0.03, 0.026], [0.7, 0.33, 0.17, 0.03], [0.82, 0.86, 0.15, 0.032], [0.9, -0.82, 0.15, 0.038], [0.75, -0.14, 0.185, 0.024]];
  for (const [r, a, y, k] of dr) d.add('mirror', ball(k, 16, 11), hg, { at: P(r, a, y) });
  for (const [r, a, y, k] of dr.slice(0, 3)) s.add('mirror', lathe([[k * 2.2, 0], [k * 1.2, 0.014], [k * 0.55, 0.04], [k * 0.3, 0.075], [0.0001, 0.085]], 14), hg, { at: P(r, a, y - k - 0.075) });
  if (tier >= 2) for (const a of [-0.5, 0, 0.5]) b.add('metal', gem(0.026), b.trim, { at: P(0.556, a, 0.092) });
  if (tier > 2) for (const [r, a, y] of [[0.8, 0.12, 0.17], [0.9, -0.3, 0.17], [0.77, 0.58, 0.16]]) d.add('glow', ball(0.016, 8, 6), '#8ff5ff', { at: P(r, a, y), k: 2 });
  b.anim((t, st) => { const f = st.flash || 0; s.group.rotation.y = 0.03 * sin(t * 1.6) + 0.02 * f * sin(t * 24); s.group.scale.y = 1 + 0.06 * sin(t * 2.3) + 0.25 * f; d.group.rotation.y = -0.025 * sin(t * 1.6 + 0.7); d.group.position.y = 0.012 * sin(t * 2.6) + 0.03 * f; });
}

export const RING_B = {
  'trong-dong': trongDong, 'gach-bat-trang': gachBatTrang, 'mai-rua': maiRua, 'da-ong': daOng, 'coc-bach-dang': cocBachDang, 're-da': reDa,
  'rang-doi': rangDoi, 'cao-su-den': caoSuDen, 'guong-vo': guongVo, 'man-suong': manSuong, 'dong-ho-cat': dongHoCat, 'mat-na-tuong': matNaTuong,
  'luoi-cua': luoiCua, 'bua-ta': buaTa, 'dinh-tan': dinhTan, 'bi-sat': biSat, 'lo-xo': loXo, 'keo-deo': keoDeo, 'dong-xu-co': dongXuCo, 'oc-long': ocLong, 'thuy-ngan': thuyNgan,
};
// Dụng cụ nặn khối cho rivals3d.js (con quay dị).
export { geoOf, quad, tri, stroke, facet, loft, oval, ngon, starPts, starGeo, dome, basis, xf, ell, leafW, tapW, barX, hexBolt, warper, chase, mix, P };
