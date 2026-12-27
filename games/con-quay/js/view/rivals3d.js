// 12 con quay dị (đối thủ hài): buildRival(id) trả cùng khuôn với buildTop trong top3d.js.
// Mỗi con chia thành 5-8 khối c0..cN để cú "bung" ném từng khối ra. slot của khối ('ring' kèm góc, 'core', 'disk', 'tip') báo cho battle.js biết tâm xoay khi văng.
// Hệ cục bộ: y lên, mặt trước là +x, chạm sàn ở y = -0.74. setBlur: thân gần tròn chỉ phủ một lớp nhoè; thân lệch (kẹo, tạ, cưa...) tan theo lưới chấm rồi nhường chỗ cho khối quét.
import RA from './rivals2-a.js';
import RB from './rivals2-b.js';
import RC from './rivals3-a.js';
import RD from './rivals4-a.js';
import RT from './rivals4-b.js';
import { THREE, MATS, Builder, mergeGeometries, DEG, TAU, plate, sector, lathe, cyl, ball, gem, torus, tube, horn, polar, seeded, rec, pieces } from './kit.js';
import { geoOf, quad, tri, stroke, facet, loft, ngon, starGeo, dome, ell, leafW, tapW, barX, mix, P } from './parts-b.js';

const { sin, cos, abs, max, min, sqrt, PI } = Math;
const col = (() => { const c = new THREE.Color(), m = new Map(); return (h) => { if (!m.has(h)) { c.set(h); m.set(h, [c.r, c.g, c.b]); } return m.get(h); }; })();
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const sst = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Mặt tham số f(u, v) với pháp tuyến giải tích, nên các mảnh cạnh nhau khớp nhau không lộ đường nối. v0, v1 có thể là hàm của u. flip: mặt trong. */
const surf = rec(function surf(f, u0, u1, nu, v0, v1, nv, flip = false) {
  const pos = [], nor = [], V = (v, u) => (typeof v === 'function' ? v(u) : v), e = 1e-3, rows = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i <= nu; i++) {
    const u = mix(u0, u1, i / nu), row = []; rows.push(row);
    for (let j = 0; j <= nv; j++) {
      const v = mix(V(v0, u), V(v1, u), j / nv), p = f(u, v), pu = f(u + e, v), pm = f(u - e, v), qu = f(u, v + e), qm = f(u, v - e);
      a.set(pu[0] - pm[0], pu[1] - pm[1], pu[2] - pm[2]); b.set(qu[0] - qm[0], qu[1] - qm[1], qu[2] - qm[2]); q.crossVectors(a, b);
      if (q.lengthSq() < 1e-14) q.set(0, p[1] > 0 ? 1 : -1, 0); q.normalize(); if (flip) q.negate();
      row.push([p, [q.x, q.y, q.z]]);
    }
  }
  const put = (r) => { pos.push(...r[0]); nor.push(...r[1]); };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const A = rows[i][j], B = rows[i + 1][j], C = rows[i + 1][j + 1], D = rows[i][j + 1]; (flip ? [A, C, B, A, D, C] : [A, B, C, A, C, D]).forEach(put); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
});
/** Thêm hình học tự tô màu từng đỉnh: fn(x, y, z) trả [r, g, b] tuyến tính. */
function raw(b, mat, g, fn) {
  if (g.index) g = g.toNonIndexed(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(fn(p.getX(i), p.getY(i), p.getZ(i)), i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); (b.bins[mat] ||= []).push(g);
}
/** Mũi thép bậc: từ cổ (y0, r0) xuống chạm sàn đúng -0.74. */
function tip(b, y0, r0, { c = '#aab6c4', ring = '#dfe7ef', seg = 28, blunt = 0.03 } = {}) {
  const h = y0 + 0.74;
  b.add('metal', lathe([[0.0001, -0.74], [blunt, -0.735], [r0 * 0.42, -0.74 + h * 0.4], [r0 * 0.62, -0.74 + h * 0.62], [r0 * 0.66, -0.74 + h * 0.66], [r0 * 0.82, -0.74 + h * 0.69], [r0 * 0.86, -0.74 + h * 0.8], [r0, -0.74 + h * 0.83], [r0, y0 - 0.01], [r0 * 0.9, y0 + 0.02], [0.0001, y0 + 0.02]], seg), c);
  b.add('metal', torus(r0 * 0.99, 0.018, 6, seg), ring, { at: [0, y0 - 0.02, 0] });
}

// ═════════════ 12 con. Mỗi hàm nhận D.chunk(slot, góc, hướng bung [x, y, z], fn(b)), D.anim(fn), D.blur = mức tan của thân (0 = chỉ phủ lớp nhoè).
const R = {
  'nho-tim'(D) {
    const rnd = seeded(7), G = [], layer = (y, r, n, o, k) => { for (let i = 0; i < n; i++) { const a = (i + o) / n * TAU; G.push([r * cos(a) + (rnd() - 0.5) * 0.04, y + (rnd() - 0.5) * 0.05, r * sin(a) + (rnd() - 0.5) * 0.04, k * (0.95 + rnd() * 0.12), a]); } };
    layer(0.6, 0.3, 4, 0, 0.225); layer(0.44, 0.63, 8, 0.4, 0.235); layer(0.13, 0.79, 10, 0, 0.24); layer(-0.16, 0.62, 8, 0.5, 0.225); layer(-0.38, 0.36, 5, 0.2, 0.205);
    for (let k = 0; k < 5; k++) D.chunk('ring', (k + 0.5) / 5 * TAU, [0.4, 0.1 * (k % 2), 0], (b) => G.forEach(([x, y, z, r, a], i) => {
      if (Math.floor(((a % TAU) + TAU) % TAU / TAU * 5) !== k) return;
      b.add('gloss', ball(r, 12, 8), i % 3 ? '#1c0452' : '#2a0860', { at: [x, y, z], to: i % 2 ? '#5a18b8' : '#6e22cc' });
    }));
    D.chunk('core', 0, [0, 0.55, 0], (b) => {
      b.add('matte', horn([[0, 0.5, 0], [0.03, 0.78, 0.02], [-0.03, 0.9, 0.05], [0.05, 0.99, 0.0]], (t) => 0.085 - 0.03 * t + 0.03 * max(0, t - 0.8) * 5 * 0.4, (t) => 0.085 - 0.03 * t, 10, 8), '#1c4a10', { to: '#5a8a2a' });
      b.add('gloss', dome(0.24, 0.1, 10), '#2f6b1c', { at: [0, 0.68, 0] });
      const q = []; for (let i = 0; i <= 16; i++) { const t = i / 16; q.push([0.04 + 0.42 * t + 0.09 * t * cos(t * 15), 0.84 + 0.1 * t + 0.08 * t * sin(t * 15), 0.3 * t]); } b.add('gloss', horn(q, (t) => 0.024 * (1 - t) + 0.006, (t) => 0.024 * (1 - t) + 0.006, 26, 6), '#3a7a18');
      const s = b.sub(); s.group.position.set(0, 0.76, 0);
      const leaf = (yaw, k) => {
        const M = (u, v, y) => [v * k, (y + 0.3 * v - 0.55 * v * v - 0.5 * u * u) * k, u * k];
        const pts = [[0, 0], [0.16, -0.06], [0.3, 0.06], [0.24, 0.16], [0.42, 0.3], [0.3, 0.36], [0.34, 0.54], [0.2, 0.52], [0.12, 0.66], [0, 0.88]], full = [...pts, ...pts.slice(1, -1).reverse().map(([u, v]) => [-u, v])];
        const O = { rot: [0, yaw, 0] }; s.add('gloss', facet(M, full, 0.025, 0.045, 0.88, -0.01, 0.02), '#0f4a0c', { ...O, to: '#2f8a18' });
        for (const [u, v] of [[0, 0.8], [0.3, 0.32], [-0.3, 0.32], [0.24, 0.52], [-0.24, 0.52]]) s.add('gloss', stroke(M, [[0, 0.08], [u * 0.9, v * 0.95]], tapW(0.018, 0.005), 0.066, 4), '#7ab83a', O);
      };
      leaf(2.5, 0.86); leaf(-1.4, 0.74); leaf(0.6, 0.6); D.anim((t, st) => { s.group.rotation.z = 0.05 * sin(t * 5) + 0.12 * st.flash; s.group.rotation.x = 0.04 * sin(t * 4.1 + 1); });
    });
    D.chunk('tip', 0, [0, -0.45, 0], (b) => { b.add('gloss', ell(0, 0.08, 0, 0.6, 0.5, 0.6, 16, 10), '#22064f'); tip(b, -0.46, 0.2); });
  },

  'keo-mut'(D) {
    D.blur = 1; const stripe = [[col('#d00a2c'), col('#ffeee6')], [col('#0a50c8'), col('#ffb800')]];
    D.paint = (r, t, c) => (r < 0.2 ? c : lerp3(...[1, 0].map((k) => lerp3(stripe[k][0], stripe[k][1], sst(0.35, 0.65, 0.5 + 0.5 * sin(r * 46 + t)))), 0.5 + 0.5 * Math.tanh(sin(t) * 3)));
    const TH = 0.085, RR = 0.58, prof = (s) => { const k = s < 0.5 ? s * 2 : 2 - s * 2, sg = s < 0.5 ? 1 : -1; return [RR * sin(k * PI / 2) ** 0.8, sg * TH * cos(k * PI / 2) ** 0.55]; };
    // Kẹo: các múi xoắn theo đường xoáy, viền bo tròn, hai mặt cùng vân
    const candy = (b, m, cols, h0) => {
      const arms = 12, f = (u, s) => { const [r, y] = prof(s), a = u + 3.4 * (r / RR); return new THREE.Vector3(r * cos(a), y, r * sin(a)).applyMatrix4(m).toArray(); };
      for (let i = 0; i < arms / 2; i++) { const j = i + h0 * arms / 2, w = TAU / arms; b.add('gloss', surf(f, j * w, (j + 1) * w, 2, 0.001, 0.999, 30), cols[j % cols.length]); }
      const cut = [], c = [0, 0, 0]; for (let e = 0; e < 2; e++) { const u = (h0 + e) * PI, row = Array.from({ length: 17 }, (_, i) => f(u, mix(0.001, 0.999, i / 16))); for (let i = 0; i < 8; i++) (e ? quad(cut, row[i], row[16 - i], row[15 - i], row[i + 1]) : quad(cut, row[i], row[i + 1], row[15 - i], row[16 - i])); }
      void c; b.add('gloss', geoOf(cut, 0), '#ffe9f0');
    };
    [[1, ['#b00420', '#f0dcd4'], '#2f6fae', 0.075], [-1, ['#043c9c', '#f0a800'], '#b5491c', -0.075]].forEach(([s, cols, sleeve, off]) => {
      const el = 0.55, d = new THREE.Vector3(0, sin(el), s * cos(el)), n = new THREE.Vector3(0, cos(el), -s * sin(el)), x = new THREE.Vector3().crossVectors(n, d), at = (k, l = 0) => [off, 0.04 + d.y * k + n.y * l, d.z * k + n.z * l];
      const m = new THREE.Matrix4().makeBasis(x, n, d).setPosition(...at(0.66)), ang = s > 0 ? PI / 2 : -PI / 2;
      for (const h of [0, 1]) D.chunk('ring', ang + (h ? 0.35 : -0.35), [0.35, 0.2 + 0.25 * h, 0], (b) => candy(b, m, cols, h));
      D.chunk('ring', ang + PI, [0.25, -0.1, 0], (b) => {
        b.add('matte', tube([at(0.3), at(-0.1), at(-0.62)], 0.052, 4, 10), '#f3e3c8'); b.add('gloss', tube([at(-0.12), at(-0.38)], 0.09, 2, 12), sleeve);
        for (const k of [-0.13, -0.25, -0.37]) b.add('metal', tube([at(k - 0.014), at(k + 0.014)], 0.102, 1, 12), '#d9e2ec'); b.add('metal', tube([at(0.1), at(0.17)], 0.075, 1, 12), '#d9e2ec');
      });
    });
    D.chunk('tip', 0, [0, -0.4, 0], (b) => {
      b.add('gloss', lathe([[0.12, -0.46], [0.3, -0.4], [0.4, -0.27], [0.36, -0.15], [0.2, -0.08], [0.001, -0.07]], 26), '#7a0a34', { to: '#d83a78' });
      for (let i = 0; i < 9; i++) b.add('gloss', horn([P(0.12, i / 9 * TAU, -0.075), P(0.375, i / 9 * TAU + 0.5, -0.19), P(0.33, i / 9 * TAU + 1.0, -0.38)], () => 0.03, () => 0.025, 7, 6), '#fff2ee');
      b.add('metal', torus(0.395, 0.03, 7, 30), '#d9e2ec', { at: [0, -0.27, 0] }); tip(b, -0.44, 0.2);
    });
  },

  'trung-kinh'(D) {
    const Y0 = 0.13, prof = (f) => { const c = cos(f), r = 0.8 * sin(f) * (1 - 0.2 * c); return [r, Y0 + (c > 0 ? 0.92 : 0.66) * c]; }, TI = 0.26, E = (a, f) => { const [r, y] = prof(f), z = r * sin(a), q = y + 0.4; return [r * cos(a), -0.4 + q * cos(TI) - z * sin(TI), z * cos(TI) + q * sin(TI)]; } /* trứng ngả một bên để nhìn từ trên vẫn ra dáng quả trứng */, IN = (a, f) => { const p = E(a, f); return [p[0] * 0.95, Y0 + (p[1] - Y0) * 0.95, 0.13 + (p[2] - 0.13) * 0.95]; };
    const zig = (a) => { const k = a / TAU * 14, f = abs(k - Math.floor(k) - 0.5) * 2; return 1.72 + 0.2 * (f - 0.5) + 0.05 * sin(a * 3); };
    const cream = (x, y) => lerp3(col('#8a5c38'), col('#ecd9bc'), sst(-0.55, 0.35, y));
    const shell = (a0, a1, v0, v1) => (b) => { const n = Math.round((a1 - a0) / TAU * 56); raw(b, 'gloss', surf(E, a0, a1, n, v0, v1, 11), cream); b.add('matte', surf(IN, a0, a1, n, v0, v1, 5, true), '#e8dcc8'); };
    // Kính râm: gọng nhựa đen dày, tròng xanh đêm, vệt sáng chéo; nằm trên nửa trên phía trước
    const M = (u, v, h) => { const f = 0.93 - v * 1.12, p = E(-u / 0.72, f), q = E(-u / 0.72, f + 0.01), t = E(-u / 0.72 + 0.01, f), n = new THREE.Vector3(t[0] - p[0], t[1] - p[1], t[2] - p[2]).cross(new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2])).normalize(); return [p[0] + n.x * h, p[1] + n.y * h, p[2] + n.z * h]; };
    D.chunk('ring', 0, [0.45, 0.35, 0], (b) => {
      for (const s of [-1, 1]) {
        const lens = [[0.07, 0.15], [0.3, 0.19], [0.53, 0.16], [0.52, -0.05], [0.42, -0.18], [0.2, -0.19], [0.1, -0.09]].map(([u, v]) => [u * s, v]);
        b.add('gloss', facet(M, lens, 0.06, 0.085, 0.86, -0.02), '#070b18', { to: '#24386a' });
        b.add('gloss', stroke(M, [...lens, lens[0]], 0.035, 0.115, 24, { base: -0.01 }), '#0a0b0f');
        b.add('gloss', stroke(M, [[0.16 * s - 0.03, 0.1], [0.16 * s + 0.04, -0.1]], leafW(0.03), 0.096, 5, { base: 0.07 }), '#a9c8ff'); b.add('gloss', stroke(M, [[0.25 * s - 0.03, 0.12], [0.25 * s + 0.05, -0.1]], leafW(0.014), 0.096, 5, { base: 0.07 }), '#a9c8ff');
        b.add('gloss', stroke(M, [[0.5 * s, 0.15], [0.8 * s, 0.13], [1.12 * s, 0.08], [1.32 * s, -0.02]], (t) => 0.05 - 0.02 * t, 0.075, 10, { base: -0.01 }), '#0a0b0f');
        b.add('metal', dome(0.022, 0.02, 8), '#e8eef6', { rot: [0, 0, -0.9], at: M(0.49 * s, 0.155, 0.11) });
      }
      b.add('gloss', stroke(M, [[-0.09, 0.09], [0, 0.125], [0.09, 0.09]], 0.036, 0.115, 6), '#0a0b0f');
    });
    D.chunk('ring', -PI / 2, [0.35, 0.3, 0], shell(-PI, 0, 0.001, zig)); D.chunk('ring', PI / 2, [0.35, 0.3, 0], shell(0, PI, 0.001, zig));
    D.chunk('ring', PI, [0.35, -0.1, 0], shell(PI / 2, PI * 1.5, zig, PI - 0.12)); D.chunk('disk', 0, [0.3, -0.15, 0], shell(-PI / 2, PI / 2, zig, PI - 0.12));
    D.chunk('core', 0, [0, 0.05, 0], (b) => b.add('gloss', ell(0, 0.08, 0, 0.44, 0.42, 0.44, 18, 12), '#ff9a00', { to: '#ffd23a' }));
    D.chunk('tip', 0, [0, -0.45, 0], (b) => {
      tip(b, -0.45, 0.24); b.add('metal', torus(0.31, 0.03, 6, 28), '#8a95a3', { at: [0, -0.44, 0] });
      const s = b.sub(); s.add('matte', surfCrack(E, zig), '#5a4028'); s.group.visible = false; D.anim((t, st) => { s.group.visible = st.hp !== undefined && st.hp < 3 && st.hp >= 0; });
    });
  },

  'lat-dat'(D) {
    const Y0 = 0.12, E = (a, f) => { const c = cos(f), r = 0.93 * sin(f) ** 0.92 * (1 + (c < 0 ? 0.03 : -0.04) * abs(c)); return [r * cos(a), Y0 + (c > 0 ? 0.8 : 0.66) * c, r * sin(a)]; }, IN = (a, f) => { const p = E(a, f); return [p[0] * 0.94, Y0 + (p[1] - Y0) * 0.94, p[2] * 0.94]; };
    const red = (x, y) => lerp3(col('#3c0204'), col('#a8060c'), sst(-0.5, 0.5, y));
    const shell = (a0, a1, v0, v1, n = 24) => (b) => { raw(b, 'gloss', surf(E, a0, a1, n, v0, v1, 9), red); b.add('matte', surf(IN, a0, a1, 12, v0, v1, 4, true), '#e8c79a'); };
    const M = (u, v, h) => { const f = 0.82 - v * 1.15, a = -u / 0.66, p = E(a, f), q = E(a, f + 0.01), t = E(a + 0.01, f), n = new THREE.Vector3(t[0] - p[0], t[1] - p[1], t[2] - p[2]).cross(new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2])).normalize(); return [p[0] + n.x * h, p[1] + n.y * h, p[2] + n.z * h]; };
    D.chunk('ring', 0, [0.4, 0.35, 0], (b) => {
      shell(-PI / 2, PI / 2, 0.001, 1.42)(b); const ink = '#1c0508';
      // Mặt: hai mắt xoáy chóng mặt xoay ngược nhau, má hồng, mày lo, miệng méo thè lưỡi
      for (const s of [-1, 1]) {
        b.add('gloss', facet(M, ngon(18, 0.155, 0, 0.24 * s, 0.05), 0.016, 0.03, 0.88), '#f6ead0'); b.add('gloss', stroke(M, Array.from({ length: 19 }, (_, i) => [0.24 * s + 0.158 * cos(i / 18 * TAU), 0.05 + 0.158 * sin(i / 18 * TAU)]), 0.016, 0.034, 22), ink);
        b.add('gloss', stroke(M, [[0.12 * s, 0.27], [0.25 * s, 0.31], [0.38 * s, 0.25]], leafW(0.034), 0.022, 6), ink); b.add('gloss', facet(M, ngon(12, 0.075, 0, 0.36 * s, -0.17), 0.006, 0.012, 0.8), '#ff7a6a');
        const e = b.sub(), c = M(0.24 * s, 0.05, 0.032), n = new THREE.Vector3(...M(0.24 * s, 0.05, 1)).sub(new THREE.Vector3(...c)).normalize(), up = new THREE.Vector3(0, 1, 0), x = new THREE.Vector3().crossVectors(up, n).normalize(), y = new THREE.Vector3().crossVectors(n, x);
        e.group.position.set(...c); const Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n)), q2 = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
        e.add('gloss', stroke((u, v, h) => [u, v, h], Array.from({ length: 24 }, (_, i) => { const a = i / 23 * TAU * 2.1 * s, r = 0.012 + 0.112 * i / 23; return [r * cos(a), r * sin(a)]; }), (t) => 0.0155, 0.014, 34, { base: -0.006 }), ink);
        D.anim((t) => e.group.quaternion.copy(Q).multiply(q2.setFromAxisAngle(Z, -s * t * 3.2)));
      }
      b.add('gloss', facet(M, ngon(10, 0.025, 0, 0, -0.08), 0.02, 0.036, 0.5), '#9c0a10'); b.add('gloss', stroke(M, [[-0.12, -0.2], [-0.05, -0.17], [0.02, -0.215], [0.1, -0.18], [0.14, -0.2]], leafW(0.036), 0.02, 10), ink);
      b.add('gloss', stroke(M, [[0.03, -0.205], [0.05, -0.25], [0.055, -0.3]], (t) => 0.034 * (1 - 0.35 * t), 0.036, 5), '#ff8f8f');
      b.add('gloss', stroke(M, [[-0.14, 0.62], [0, 0.42], [0.14, 0.62]], leafW(0.05), 0.02, 8), '#ffc53d');
    });
    D.chunk('ring', PI, [0.4, 0.35, 0], shell(PI / 2, PI * 1.5, 0.001, 1.42)); D.chunk('ring', PI / 2, [0.35, -0.2, 0], shell(0, PI, 1.42, PI - 0.1)); D.chunk('ring', -PI / 2, [0.35, -0.2, 0], shell(-PI, 0, 1.42, PI - 0.1));
    D.chunk('disk', 0, [0, 0.08, 0], (b) => { // đai vàng chạm hoa đào
      const B = (a, v) => { const r = 0.975 + 0.012 * cos(v * PI); return [r * cos(a), 0.2 - 0.27 * v, r * sin(a)]; }; b.add('metal', lathe([[1.0, 0.195], [0.985, 0.215], [0.88, 0.23]], 48), '#ffd45a'); b.add('metal', surf(B, 0, TAU, 56, 0, 1, 3), '#d98f14', { to: '#ffd45a' });
      for (const [y, r] of [[0.2, 0.985], [-0.07, 0.985]]) b.add('metal', torus(r, 0.026, 6, 52), '#ffdf7a', { at: [0, y, 0] }); b.add('matte', surf((a, v) => [0.94 * cos(a), 0.2 - 0.27 * v, 0.94 * sin(a)], 0, TAU, 28, 0, 1, 1, true), '#6e4208');
      for (let i = 0; i < 8; i++) { const F = (u, v, h) => P(0.982 + h, (i + 0.5) / 8 * TAU - u, 0.065 + v); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + PI / 2; b.add('gloss', stroke(F, [[0.018 * cos(a), 0.018 * sin(a)], [0.09 * cos(a), 0.09 * sin(a)]], (t) => 0.034 * sin(PI * (0.12 + 0.8 * t)), 0.018, 4), '#a80e14'); } b.add('metal', dome(0.02, 0.02, 7), '#fff0b8', { rot: [0, 0, -PI / 2], at: [1.0, 0.065, 0], spin: (i + 0.5) / 8 * TAU }); }
    });
    D.chunk('core', 0, [0, 0.1, 0], (b) => { b.add('metal', ell(0, -0.12, 0, 0.42, 0.34, 0.42, 16, 10), '#59626e'); b.add('metal', torus(0.42, 0.04, 6, 24), '#ffc53d', { at: [0, -0.12, 0] }); });
    D.chunk('tip', 0, [0, -0.45, 0], (b) => { tip(b, -0.46, 0.24); b.add('metal', torus(0.3, 0.035, 7, 28), '#ffc53d', { at: [0, -0.46, 0] }); });
  },

  'da-tang'(D) {
    // Đá là đa diện do các mặt phẳng ngẫu nhiên cắt ra: mảng phẳng lớn, viền cạnh mẻ sáng, chia năm khối có mặt trong
    const rnd = seeded(41), pl = [], C = [0, 0.17, 0], V3 = THREE.Vector3; for (let i = 0; i < 46; i++) { const y = 1 - 2 * (i + 0.5) / 46, a = i * 2.399 + rnd() * 1.6, r = sqrt(1 - y * y), n = new V3(r * cos(a), y + (rnd() - 0.5) * 0.5, r * sin(a)).normalize(); pl.push([n, (0.72 + 0.26 * rnd()) * (1 - 0.13 * abs(n.y)) + 0.06 * sin(a * 2 + 1)]); }
    const seeds = [[0, 1, 0], [1, 0.1, 0.3], [-0.4, 0, 1], [-0.9, 0.1, -0.5], [0.4, -0.2, -1]].map((q) => new V3(...q).normalize()), F = [[], [], [], [], []], tone = ['#38322a', '#564e40', '#484135', '#645b4b', '#2e2922'];
    pl.forEach(([n, d], k) => {
      const x = new V3(abs(n.y) > 0.9 ? 1 : 0, abs(n.y) > 0.9 ? 0 : 1, 0).cross(n).normalize(), y = new V3().crossVectors(n, x); let g = [[-3, -3], [3, -3], [3, 3], [-3, 3]].map(([a, b]) => n.clone().multiplyScalar(d).addScaledVector(x, a).addScaledVector(y, b));
      pl.forEach(([m, e], j) => { if (j === k || !g.length) return; const out = []; g.forEach((p, i) => { const q = g[(i + 1) % g.length], a = e - p.dot(m), b = e - q.dot(m); if (a >= 0) out.push(p); if (a >= 0 !== b >= 0) out.push(p.clone().lerp(q, a / (a - b))); }); g = out; });
      if (g.length < 3) return; const c = g.reduce((a, p) => a.add(p), new V3()).divideScalar(g.length), u = c.clone().normalize(); let best = 0; seeds.forEach((q, j) => { if (q.dot(u) > seeds[best].dot(u)) best = j; }); F[best].push([g, c, n, k]);
    });
    F.forEach((list, q) => D.chunk(q ? 'ring' : 'core', q ? Math.atan2(seeds[q].z, seeds[q].x) : 0, q ? [0.4, 0.05, 0] : [0, 0.5, 0], (b) => {
      const face = [], edge = [], inn = [], fc = [], W = (p) => [p.x + C[0], p.y + C[1], p.z + C[2]], O = W(seeds[q].clone().multiplyScalar(0.15)), low = col('#1c1914');
      for (const [g, c, n, k] of list) {
        const w = g.map((p, i) => { const a = 0.93 + 0.04 * sin(i * 2.7 + k); return p.clone().lerp(c, 1 - a).addScaledVector(n, 0.012); }), cc = c.clone().addScaledVector(n, 0.03 + 0.035 * sin(k * 3)), T = lerp3(low, col(tone[k % 5]), sst(-0.75, 0.15, c.y));
        g.forEach((p, i) => { const j = (i + 1) % g.length, m = w[i].clone().lerp(w[j], 0.5).lerp(c, 0.06 + 0.06 * sin(i * 5 + k)); tri(face, W(w[i]), W(m), W(cc)); tri(face, W(m), W(w[j]), W(cc)); for (let z = 0; z < 6; z++) fc.push(...T.map((e) => e * (0.78 + 0.26 * ((i * 7 + k * 3 + (z > 2)) % 3)))); quad(edge, W(p), W(g[j]), W(w[j]), W(m)); tri(edge, W(p), W(m), W(w[i])); tri(inn, W(g[j]), W(p), O); });
        if (k % 4 === 1) { const x = new V3(0.3, 1, 0.2).cross(n).normalize(), y = new V3().crossVectors(n, x), r = 0.62 * Math.min(...g.map((p, i) => { const e = g[(i + 1) % g.length].clone().sub(p).normalize(), z = c.clone().sub(p); return z.addScaledVector(e, -z.dot(e)).length(); })); b.add('matte', stroke((u, v, h) => W(c.clone().addScaledVector(x, u).addScaledVector(y, v).addScaledVector(n, 0.035 + h)), [[-r, r * 0.7], [-r * 0.3, r * 0.15], [r * 0.1, r * 0.35], [r * 0.4, -r * 0.4], [r, -r * 0.6]], (t) => 0.014 * (1 - abs(2 * t - 1)) + 0.002, 0.006, 0, { straight: true }), '#14110d'); }
        else if (k % 3 === 0) for (let i = 0; i < 3; i++) { const p = c.clone().lerp(w[i % w.length], 0.35 + 0.3 * rnd()).addScaledVector(n, 0.012); b.add('matte', new THREE.DodecahedronGeometry(0.028 + rnd() * 0.035, 0), tone[(k + 1 + i) % 5], { scale: [1, 0.8, 1], rot: [rnd() * 3, rnd() * 3, 0], at: W(p) }); }
      }
      const G = geoOf(face, 0); G.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3)); (b.bins.matte ||= []).push(G); b.add('matte', geoOf(edge, 0), '#3a3429', { to: '#8a7e68' }); b.add('matte', geoOf(inn, 0), '#8a7a5c');
    }));
    // Rêu và vệt nứt trên đỉnh
    D.chunk('disk', 0, [0, -0.25, 0], (b) => {
      b.add('metal', lathe([[0.2, -0.5], [0.34, -0.48], [0.4, -0.4], [0.52, -0.3], [0.56, -0.2], [0.52, -0.18], [0.4, -0.27]], 34), '#59626e'); b.add('metal', torus(0.545, 0.035, 7, 36), '#b4c0cd', { at: [0, -0.2, 0] });
      for (let i = 0; i < 5; i++) { const a = (i + 0.3) / 5 * TAU; b.add('metal', horn([[0.5, -0.24, 0], [0.76, -0.17, 0], [0.96, 0.02, 0], [0.97, 0.17, 0]], (t) => 0.095 * (1 - t) ** 0.6 + 0.012, (t) => 0.045 * (1 - t) ** 0.6 + 0.01, 8, 6), '#4b5562', { spin: a, to: '#a7b4c2' }); b.add('metal', dome(0.034, 0.035, 8), '#dfe7ef', { rot: [0, 0, -1.9], at: [0.66, -0.25, 0], spin: a }); }
    });
    D.chunk('tip', 0, [0, -0.5, 0], (b) => tip(b, -0.46, 0.32, { c: '#8b97a5' }));
  },

  'dia-cua'(D) {
    D.blur = 1; D.keep = 0.43;
    const N = 20, y0 = 0.1, sheen = (x, y, z) => { const a = Math.atan2(z, x), k = 0.5 + 0.5 * cos(a * 2 - 0.9), r = Math.hypot(x, z); return lerp3(col('#2c3644'), col('#d4dde8'), min(1, k ** 5 + 0.22 + 0.1 * sin(r * 95) + 0.05 * sin(a * 40))); };
    const s0 = []; let glow = null;
    for (let q = 0; q < 4; q++) D.chunk('ring', (q + 0.5) * PI / 2, [0.42, 0.06 * q, 0], (b) => {
      const a0 = q * PI / 2, pit = TAU / N, pts = []; for (let i = 0; i < 5; i++) for (const [r, k] of [[0.9, 0], [0.93, 0.1], [1.0, 0.45], [1.1, 0.96], [1.02, 0.86], [0.925, 0.8], [0.885, 0.9]]) pts.push(polar(r, a0 + (i + k) * pit));
      pts.push(polar(0.9, a0 + PI / 2)); for (let i = 9; i >= 0; i--) pts.push(polar(0.3, a0 + i / 9 * PI / 2));
      b.add('metal', plate(pts, { y: y0 - 0.055, h: 0.11, bevel: 0.022, seg: 1, crease: 30 }), '#5a6674', { to: '#b4c0ce', axis: 'r' });
      for (const [f, r0, r1] of [[1, 0.3, 0.6], [1, 0.62, 0.86], [-1, 0.45, 0.86]]) raw(b, 'metal', surf((a, v) => P(mix(r0, r1, v), a, y0 + f * 0.0575), a0, a0 + PI / 2, 14, 0, 1, 2, f < 0), sheen);
      for (const r of [0.61, 0.87]) b.add('metal', loft(a0, a0 + PI / 2, 10, () => [[r - 0.008, y0 + 0.05], [r + 0.008, y0 + 0.05], [r + 0.006, y0 + 0.068], [r - 0.006, y0 + 0.068]]), '#2f3945');
      for (let i = 0; i < 5; i++) { const Q = (r, k) => polar(r, a0 + (i + k) * pit); b.add('metal', plate([Q(1.115, 0.975), Q(1.05, 0.9), Q(1.0, 0.8), Q(1.05, 0.68)], { y: y0 - 0.075, h: 0.15, bevel: 0.016, seg: 1 }), '#e08a28'); }
      // Rãnh giãn nhiệt nung đỏ
      for (const k of [0.5, 2.5, 4.5]) s0.push([a0 + k * pit]);
      for (const k of [1, 3.5]) { const c = polar(0.75, a0 + k * pit + 0.1); b.add('matte', cyl(0.045, 0.045, 0.125, 14), '#10141a', { at: [c[0], y0, c[1]] }); b.add('metal', torus(0.05, 0.01, 5, 16), '#dfe7ef', { at: [c[0], y0 + 0.06, c[1]] }); }
    });
    D.chunk('core', 0, [0, 0.45, 0], (b) => {
      b.add('metal', lathe([[0.42, y0 + 0.055], [0.42, y0 + 0.1], [0.39, y0 + 0.125], [0.31, y0 + 0.13], [0.29, y0 + 0.2], [0.26, y0 + 0.23], [0.17, y0 + 0.23], [0.16, y0 + 0.17], [0.0001, y0 + 0.17]], 30), '#2f3945', { to: '#c3cdd8' });
      b.add('metal', plate(ngon(6, 0.135, 0.2), { y: y0 + 0.17, h: 0.13, bevel: 0.026, seg: 2 }), '#eef3f8'); for (let i = 0; i < 6; i++) b.add('metal', dome(0.03, 0.026, 8), '#e08a28', { at: [0.35, y0 + 0.13, 0], spin: i / 6 * TAU });
      const s = b.sub(); for (const [a] of s0) s.add('glow', stroke((u, v, h) => { const q = u / 0.9 + a; return P(0.9 + v, q, y0 + 0.055 + h); }, [[0.0, 0.0], [-0.02, -0.07], [0.03, -0.14], [0.0, -0.21]], (t) => 0.013 * (1 - 0.5 * t), 0.012, 6), '#ff7a14', { k: 1 }); glow = s;
      D.glow(s, (t, st) => 1.3 + 0.5 * sin(t * 6) + min(2.2, (st.mem || 0) * 0.08) + 1.5 * st.flash);
    }); void glow;
    D.chunk('disk', 0, [0, -0.3, 0], (b) => { b.add('metal', lathe([[0.16, -0.42], [0.36, -0.36], [0.5, -0.2], [0.52, -0.08], [0.46, 0.0], [0.4, 0.05]], 28), '#343d49', { to: '#8a97a6' }); b.add('metal', torus(0.51, 0.026, 6, 40), '#e08a28', { at: [0, -0.12, 0] }); for (let i = 0; i < 8; i++) b.add('metal', barX([[0.36, 0.022, 0.05, 0.01], [0.56, 0.022, 0.02, 0.008]], -0.24), '#c3cdd8', { spin: i / 8 * TAU }); });
    D.chunk('tip', 0, [0, -0.5, 0], (b) => tip(b, -0.38, 0.2));
  },

  'sau-rieng'(D) {
    const YC = 0.34, Y0 = 0.1, E = (a, f) => { const c = cos(f), s = sin(f), k = 1 + 0.03 * cos(a * 5); return [0.86 * s * k * cos(a), Y0 + (c > 0 ? 0.7 : 0.58) * c, 0.86 * s * k * sin(a)]; }, f0 = Math.acos((YC - Y0) / 0.7);
    // Hai nửa vỏ: gai chóp năm cạnh mọc dày, mặt cắt trắng ngà, hai hốc múi
    const N3 = (a, f) => { const p = E(a, f), q = E(a, f + 0.01), t = E(a + 0.01, f); return new THREE.Vector3(t[0] - p[0], t[1] - p[1], t[2] - p[2]).cross(new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2])).normalize(); };
    [PI / 2, -PI / 2].forEach((mid, h) => D.chunk('ring', mid, [0.42, 0.1, 0], (b) => {
      const g = 0.035, a0 = mid - PI / 2 + g, a1 = mid + PI / 2 - g; b.add('matte', surf(E, a0, a1, 22, f0, PI - 0.1, 9), '#3a4a10', { to: '#6d7a1c' });
      const sp = [], rnd = seeded(3 + h), rows = 8; for (let j = 0; j < rows; j++) { const f = mix(f0 + 0.09, PI - 0.42, j / (rows - 1)), n = Math.max(4, Math.round(19 * sin(f))); for (let i = 0; i < n; i++) { const a = mix(a0 + 0.05, a1 - 0.05, (i + (j % 2 ? 0.7 : 0.3)) / n), c = E(a, f), m = N3(a, f), len = (0.17 + rnd() * 0.05) * (j > 5 ? 0.75 : 1), w = 0.085; const up = new THREE.Vector3(0, 1, 0), x = new THREE.Vector3().crossVectors(up, m).normalize(), y = new THREE.Vector3().crossVectors(m, x), tp = [c[0] + m.x * len, c[1] + m.y * len + 0.02, c[2] + m.z * len], B = Array.from({ length: 5 }, (_, k) => { const t = k / 5 * TAU + rnd() * 0.3; return [0, 1, 2].map((d) => c[d] - m.getComponent(d) * 0.02 + (x.getComponent(d) * cos(t) + y.getComponent(d) * sin(t)) * w); }); for (let k = 0; k < 5; k++) tri(sp, B[k], B[(k + 1) % 5], tp); } }
      const G = geoOf(sp, 0); { const n = G.attributes.position.count, c = new Float32Array(n * 3), lo = col('#24300a'), hi = col('#b0b428'); for (let i = 0; i < n; i++) c.set(i % 3 === 2 ? hi : lo, i * 3); G.setAttribute('color', new THREE.BufferAttribute(c, 3)); (b.bins.matte ||= []).push(G); }
      // Mặt cắt
      const R1 = 0.86 * sin(f0), rim = [], n = 26; for (let i = 0; i <= n; i++) rim.push(polar(R1 * (1 + 0.03 * cos(mix(a0, a1, i / n) * 5)) * 0.985, mix(a0, a1, i / n))); const zc = Math.sign(sin(mid));
      const hole = Array.from({ length: 22 }, (_, i) => { const t = i / 22 * TAU; return [0.58 * cos(t), zc * 0.385 + 0.265 * sin(t) * (1 - 0.25 * abs(cos(t)))]; }), H = zc > 0 ? hole : hole;
      b.add('matte', plate(rim, { y: YC - 0.09, h: 0.11, bevel: 0.02, seg: 1, holes: [[...H].reverse()] }), '#8a9440', { to: '#e4d08c' }); b.add('matte', plate(hole, { y: YC - 0.12, h: 0.05, bevel: 0 }), '#8a6a1c');
      b.add('gloss', loft(a0 + 0.03, a1 - 0.03, 24, () => [[R1 * 0.955, YC], [R1 * 0.99, YC], [R1 * 0.985, YC + 0.032], [R1 * 0.96, YC + 0.032]]), '#2f5410');
      b.add('matte', plate([[-0.8, zc * 0.035], [0.8, zc * 0.035], [0.6, zc * 0.06], [-0.6, zc * 0.06]], { y: Y0 - 0.45, h: 0.6, bevel: 0 }), '#e8dc9a');
    }));
    // Múi vàng bóng, căng mọng, có rãnh
    [PI / 2, -PI / 2].forEach((mid, h) => D.chunk('ring', mid + 0.4, [0.22, 0.45, 0], (b) => { const z = h ? -1 : 1; for (const [x0, x1, w] of [[-0.5, -0.06, 0.155], [0.02, 0.5, 0.165]]) { b.add('gloss', horn([[x0, YC - 0.03, z * 0.33], [mix(x0, x1, 0.3), YC + 0.05, z * 0.4], [mix(x0, x1, 0.7), YC + 0.06, z * 0.4], [x1, YC - 0.02, z * 0.32]], (t) => w * sin(PI * (0.1 + 0.8 * t)) ** 0.55, (t) => 0.15 * sin(PI * (0.1 + 0.8 * t)) ** 0.55, 14, 12), '#a85c00', { to: '#f2b40c' }); b.add('gloss', horn([[mix(x0, x1, 0.12), YC + 0.12, z * 0.38], [mix(x0, x1, 0.5), YC + 0.2, z * 0.405], [mix(x0, x1, 0.88), YC + 0.12, z * 0.37]], (t) => 0.02 * sin(PI * t) + 0.002, () => 0.014, 8, 5), '#8a4e00'); } }));
    D.chunk('core', 0, [0, 0.6, 0], (b) => { b.add('metal', lathe([[0.2, YC], [0.2, YC + 0.07], [0.17, YC + 0.1], [0.12, YC + 0.1], [0.11, YC + 0.07], [0.0001, YC + 0.07]], 26), '#4a5236', { to: '#c9cfa0' }); b.add('gloss', dome(0.095, 0.075, 16), '#5a8a1c', { at: [0, YC + 0.07, 0], to: '#b6d84a' }); });
    D.chunk('ring', 0, [0.45, 0.3, 0], (b) => { b.add('matte', horn([[0.66, YC - 0.12, 0], [0.86, YC + 0.06, 0], [0.98, YC + 0.24, 0.03], [1.0, YC + 0.36, 0.06]], (t) => 0.085 - 0.03 * t + 0.03 * max(0, t - 0.75) * 4, (t) => 0.085 - 0.03 * t + 0.03 * max(0, t - 0.75) * 4, 10, 9), '#4a2c10', { to: '#a8763a' }); for (const t of [0.35, 0.6]) b.add('matte', torus(0.075 - 0.02 * t, 0.016, 5, 12), '#c49550', { rot: [0, 0, -0.75 + 0.3 * t], at: [mix(0.8, 1.0, t), mix(YC, YC + 0.32, t), 0.02] }); });
    D.chunk('tip', 0, [0, -0.45, 0], (b) => { b.add('gloss', ell(0, 0.05, 0, 0.3, 0.25, 0.3, 12, 8), '#e0c050'); b.add('metal', torus(0.27, 0.035, 7, 26), '#7d8a4a', { at: [0, -0.46, 0] }); tip(b, -0.46, 0.24, { c: '#8f9a78' }); });
  },

  'dia-cau'(D) {
    const Y0 = 0.17, RG = 0.86, LON = 60, S = (r) => (a, f) => [r * sin(f) * cos(a), Y0 + r * cos(f), r * sin(f) * sin(a)];
    const sea = (x, y, z) => lerp3(col('#021c4c'), col('#0c6cc4'), 0.35 + 0.35 * (y - Y0) + 0.3 * abs(sin(x * 3 + z * 2 + y * 4)));
    const LL = [[[-168, 66], [-156, 71], [-125, 70], [-95, 72], [-82, 74], [-62, 60], [-55, 52], [-66, 44], [-75, 37], [-81, 30], [-80, 25], [-84, 30], [-97, 27], [-97, 20], [-90, 16], [-82, 9], [-79, 8], [-92, 15], [-105, 20], [-112, 28], [-118, 34], [-125, 42], [-125, 49], [-135, 58], [-152, 59], [-165, 61]], [[-78, 9], [-62, 10], [-50, 1], [-35, -7], [-39, -18], [-48, -27], [-58, -38], [-66, -50], [-70, -55], [-75, -48], [-72, -30], [-71, -18], [-81, -5]], [[-16, 15], [-10, 31], [-5, 36], [10, 37], [20, 32], [32, 31], [37, 20], [43, 11], [51, 12], [41, -2], [40, -15], [33, -27], [26, -34], [18, -34], [12, -17], [9, 0], [5, 5], [-8, 4]],
      [[-9, 37], [-9, 43], [-2, 47], [4, 52], [10, 56], [6, 61], [14, 68], [28, 71], [45, 67], [70, 72], [105, 77], [140, 73], [178, 68], [178, 62], [162, 60], [155, 52], [142, 58], [136, 53], [140, 47], [128, 40], [126, 35], [121, 31], [121, 25], [109, 20], [108, 11], [104, 2], [99, 10], [94, 17], [88, 22], [80, 9], [73, 18], [67, 25], [57, 26], [52, 17], [44, 13], [35, 28], [35, 36], [27, 37], [23, 37], [14, 41], [3, 42], [-1, 37]], [[114, -22], [122, -17], [131, -12], [137, -15], [142, -11], [146, -19], [153, -27], [150, -37], [140, -38], [130, -32], [115, -34]], [[-55, 60], [-43, 60], [-22, 70], [-20, 80], [-45, 83], [-68, 77], [-52, 69]], [[129, 32], [141, 35], [146, 44], [141, 46], [137, 38], [130, 36]], [[-6, 50], [2, 51], [-1, 58], [-7, 58]], [[43, -25], [49, -13], [51, -17], [47, -26]], [[108, 1], [117, 8], [119, 0], [114, -5]], [[95, 6], [106, -4], [103, -7], [94, 4]], [[130, -1], [141, -2], [151, -10], [140, -9]]];
    const sd = (x, y) => { let best = -999; if (y < -68) best = -68 - y; for (const poly of LL) { let d = 1e9, inn = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[j], [bx, by] = poly[i], ex = bx - ax, ey = by - ay, t = max(0, min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))); d = min(d, Math.hypot(x - ax - ex * t, y - ay - ey * t)); if (by > y !== ay > y && x < (ax - bx) * (y - by) / (ay - by) + bx) inn = !inn; } best = max(best, inn ? d : -d); } return best; };
    const ST = 5, NX = 72, NYY = 36, W = []; for (let i = 0; i <= NX; i++) { W.push([]); for (let j = 0; j <= NYY; j++) W[i].push(sd(-180 + i * ST, 90 - j * ST)); }
    const at = (lon, lat, r) => S(r)(-(lon - LON) * DEG, (90 - lat) * DEG), land = [{}, {}, {}, {}].map(() => [[], []]);
    const tone = (lon, lat) => (lat > 73 || lat < -66 || (lon < -18 && lon > -70 && lat > 59 && lat < 84 && lon > -58) ? '#dfe6ee' : (lon > -18 && lon < 60 && lat > 13 && lat < 34) || (lon > 45 && lon < 108 && lat > 35 && lat < 47) || (lon > 120 && lon < 142 && lat < -20) || (lon < -102 && lat > 28 && lat < 40) ? '#b87c24' : lat > 56 ? '#1f5a2a' : lat < 22 && lat > -18 ? '#0f6a18' : '#3a8a1c');
    for (let i = 0; i < NX; i++) for (let j = 0; j < NYY; j++) {
      const c = [[i, j + 1], [i + 1, j + 1], [i + 1, j], [i, j]].map(([a, b]) => [-180 + a * ST, 90 - b * ST, W[a][b]]); if (c.every((q) => q[2] <= 0)) continue;
      const pg = [], cut = []; for (let k = 0; k < 4; k++) { const A = c[k], B = c[(k + 1) % 4]; if (A[2] > 0) pg.push([A[0], A[1]]); if (A[2] > 0 !== B[2] > 0) { const t = A[2] / (A[2] - B[2]), q = [mix(A[0], B[0], t), mix(A[1], B[1], t)]; pg.push(q); cut.push([q, A[2] > 0]); } }
      const mx = -180 + (i + 0.5) * ST, my = 90 - (j + 0.5) * ST, a = -(mx - LON) * DEG, side = sin(a) >= 0 ? 0 : 1, [L, K] = land[(my > 0 ? 0 : 2) + side], hh = RG + 0.028;
      for (let k = 1; k + 1 < pg.length; k++) { for (const q of [pg[0], pg[k], pg[k + 1]]) { L.push(...at(...q, hh)); K.push(...col(tone(...q))); } }
      if (cut.length === 2) { const [A, B] = cut[0][1] ? [cut[0][0], cut[1][0]] : [cut[1][0], cut[0][0]], o = []; quad(o, at(...B, hh), at(...A, hh), at(...A, RG - 0.01), at(...B, RG - 0.01)); L.push(...o); for (let k = 0; k < 6; k++) K.push(...col('#d8b868')); }
    }
    [[PI / 2, 0], [-PI / 2, 0], [PI / 2, 1], [-PI / 2, 1]].forEach(([mid, low], q) => D.chunk('ring', mid, [0.4, low ? -0.25 : 0.3, 0], (b) => {
      const f0 = low ? PI / 2 : 0.001, f1 = low ? PI - 0.12 : PI / 2; raw(b, 'gloss', surf(S(RG), mid - PI / 2, mid + PI / 2, 14, f0, f1, 6), sea); b.add('matte', surf(S(RG - 0.06), mid - PI / 2, mid + PI / 2, 10, f0, f1, 4, true), '#c4501a', { to: '#ff9a3a' });
      const [L, K] = land[q], G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(L, 3)); const nr = L.slice(); for (let i = 0; i < nr.length; i += 3) { const x = nr[i], y = nr[i + 1] - Y0, z = nr[i + 2], l = Math.hypot(x, y, z); nr[i] = x / l; nr[i + 1] = y / l; nr[i + 2] = z / l; } G.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); (b.bins.matte ||= []).push(G);
    }));
    D.chunk('disk', 0, [0, 0.04, 0], (b) => { // xích đạo thép tán đinh
      b.add('metal', loft(0, TAU, 36, () => [[0.88, Y0 - 0.1], [1.03, Y0 - 0.1], [1.055, Y0 - 0.075], [1.055, Y0 + 0.045], [1.03, Y0 + 0.07], [0.93, Y0 + 0.07], [0.88, Y0 + 0.07]], 30), '#8794a3'); for (const y of [-0.105, 0.075]) b.add('metal', torus(1.03, 0.022, 5, 36), '#dfe7ef', { at: [0, Y0 + y, 0] });
      for (let i = 0; i < 18; i++) { b.add('metal', dome(0.036, 0.032, 8), '#eef3f8', { rot: [0, 0, -PI / 2], at: [1.053, Y0 - 0.015, 0], spin: i / 18 * TAU }); if (i % 2) b.add('metal', dome(0.022, 0.02, 7), '#4b5562', { at: [0.975, Y0 + 0.07, 0], spin: i / 18 * TAU }); }
    });
    D.chunk('core', 0, [0, 0.1, 0], (b) => b.add('glow', ell(0, Y0, 0, 0.4, 0.4, 0.4, 12, 8), '#ff5a14', { to: '#ffc04a', k: 1.4 }));
    D.chunk('tip', 0, [0, -0.45, 0], (b) => { b.add('metal', lathe([[0.2, -0.58], [0.3, -0.56], [0.33, -0.5], [0.42, -0.46], [0.42, -0.4], [0.3, -0.37]], 30), '#59626e'); for (let i = 0; i < 8; i++) b.add('metal', dome(0.024, 0.02, 7), '#eef3f8', { rot: [0, 0, -PI / 2], at: [0.42, -0.43, 0], spin: i / 8 * TAU }); tip(b, -0.55, 0.22); });
  },

  'ta-vang'(D) {
    D.blur = 0.85;
    const T = new THREE.Matrix4().makeTranslation(0, -0.4, 0).multiply(new THREE.Matrix4().makeRotationX(0.42)).multiply(new THREE.Matrix4().makeRotationZ(0.06)).multiply(new THREE.Matrix4().makeTranslation(0, 0.4, 0)), lo = '#8a4a00', hi = '#f0a010';
    const wt = (b, y0, h, r, deco) => {
      const A = (m, g, c, o) => { const t = new Builder(0); t.add(m, g, c, o); for (const [k, l] of Object.entries(t.bins)) for (const e of l) (b.bins[k] ||= []).push(e.applyMatrix4(T)); };
      A('metal', lathe([[0.0001, y0], [r - 0.06, y0], [r - 0.015, y0 + 0.015], [r, y0 + 0.05], [r, y0 + h * 0.36], [r - 0.022, y0 + h * 0.4], [r - 0.022, y0 + h * 0.6], [r, y0 + h * 0.64], [r, y0 + h - 0.05], [r - 0.015, y0 + h - 0.015], [r - 0.06, y0 + h], [r - 0.12, y0 + h], [r - 0.14, y0 + h - 0.022], [0.0001, y0 + h - 0.022]], 30), lo, { to: hi });
      for (let i = 0; i < 8; i++) A('metal', plate([[r - 0.03, -0.03], [r + 0.014, -0.03], [r + 0.014, 0.03], [r - 0.03, 0.03]], { y: y0 + h * 0.41, h: h * 0.18, bevel: 0.01, seg: 1 }), '#6e4004', { spin: i / 8 * TAU });
      if (deco) { A('metal', starGeo(5, r * 0.5, r * 0.21, 0.05), '#ffd870', { at: [0, y0 + h - 0.022, 0] }); A('metal', torus(r * 0.6, 0.02, 6, 36), '#8a5204', { at: [0, y0 + h - 0.02, 0] }); for (let i = 0; i < 5; i++) A('metal', dome(0.034, 0.03, 9), '#fff0b0', { at: [r * 0.73, y0 + h - 0.022, 0], spin: (i + 0.5) / 5 * TAU }); }
      return A;
    };
    D.chunk('core', 0, [0, 0.6, 0], (b) => wt(b, 0.84, 0.13, 0.4, true)); D.chunk('ring', 0, [0.1, 0.42, 0], (b) => wt(b, 0.65, 0.2, 0.5));
    D.chunk('ring', PI / 2, [0.1, 0.18, 0], (b) => { const A = wt(b, 0.59, 0.065, 0.24); A('metal', lathe([[0.2, 0.05], [0.17, 0.1], [0.14, 0.15], [0.16, 0.22], [0.185, 0.31], [0.16, 0.4], [0.14, 0.52], [0.17, 0.62]], 20), lo, { to: '#ffe48a' }); for (let i = 0; i < 5; i++) A('metal', torus(0.172 + 0.01 * (i === 2), 0.012, 5, 18), '#8a5204', { at: [0, 0.23 + i * 0.04, 0] }); });
    D.chunk('ring', PI, [0.1, -0.06, 0], (b) => { wt(b, 0.02, 0.07, 0.28); wt(b, -0.19, 0.22, 0.66); }); D.chunk('disk', 0, [0, -0.3, 0], (b) => wt(b, -0.33, 0.15, 0.53));
    D.chunk('tip', 0, [0, -0.5, 0], (b) => { tip(b, -0.36, 0.26, { c: '#a3afbc' }); const s = b.sub(); for (const [a, y, r] of [[1.9, 0.8, 1.0], [4.4, 0.12, 0.62], [0.7, 0.92, 0.7], [2.8, 0.0, 0.7]]) { const c = P(r, a, y); for (const q of [0, PI / 2]) s.add('glow', gem(0.1), '#fff2b8', { scale: q ? [0.14, 1, 0.14] : [1, 0.14, 0.14], rot: [0, -a + PI / 2, 0], at: c }); } D.glow(s, (t) => 1.2 + 1.0 * max(0, sin(t * 5)) ** 3); });
  },

  'noi-com'(D) {
    D.blur = 1; D.keep = 0.8;
    const sq = (a, R0, n = 4) => R0 / (abs(cos(a)) ** n + abs(sin(a)) ** n) ** (1 / n), pr = (list) => (a, v) => { const x = v * (list.length - 1), i = max(0, min(list.length - 2, Math.floor(x))), t = x - i, L = list[i], M = list[i + 1], r = mix(L[0], M[0], t), y = mix(L[1], M[1], t), q = sq(a, r, 3.6); return [q * cos(a), y, q * sin(a)]; };
    const body = (b, mat, list, c, to, nu = 56) => { for (let i = 0; i < list.length - 1; i++) b.add(mat, surf(pr([list[i], list[i + 1]]), 0, TAU, nu, 0, 1, 1), c, { to }); };
    const round = (r0, y0, r1, y1, k, n = 5) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * PI / 2; return k ? [r0 + (r1 - r0) * sin(t), y0 + (y1 - y0) * (1 - cos(t))] : [r0 + (r1 - r0) * (1 - cos(t)), y0 + (y1 - y0) * sin(t)]; });
    // Thân: vỏ inox ngọc trai, đai đồng nâu, đáy bo
    D.chunk('disk', 0, [0, -0.12, 0], (b) => {
      const g = (l, c, m = 'gloss') => { const f = pr(l); b.add(m, surf(f, 0, TAU, 60, 0, 1, l.length - 1), c[0], { to: c[1] }); };
      g([[0.83, 0.42], [0.86, 0.38], [0.875, 0.28], [0.88, 0.12]], ['#a8a196', '#f6f1e8']); g([[0.89, 0.13], [0.9, 0.1], [0.9, 0.0], [0.89, -0.03]], ['#5a2c14', '#c98a5a'], 'metal'); g([[0.878, -0.02], [0.87, -0.12], ...round(0.86, -0.14, 0.5, -0.42, false)], ['#6e675e', '#efe8dc']);
      g([[0.8, 0.42], [0.83, 0.42]], ['#59626e', '#59626e'], 'metal');
    });
    D.chunk('core', 0, [0, 0.72, 0], (b) => { // nắp vung lên, có gioăng, van hơi, chốt
      const s = b.sub(), l = [[0.02, 0.8], [0.3, 0.79], [0.5, 0.755], [0.66, 0.69], [0.77, 0.6], [0.83, 0.5], [0.84, 0.44], [0.82, 0.425]].map(([r, y]) => [r, y]);
      s.add('gloss', surf(pr(l), 0, TAU, 60, 0, 1, l.length - 1), '#b8b0a4', { to: '#fffaf0' }); s.add('gloss', surf(pr([[0.86, 0.455], [0.87, 0.44], [0.86, 0.42]]), 0, TAU, 60, 0, 1, 2), '#b9c4d0');
      const M = (u, v, h) => { const x = v, z = u, q = Math.hypot(x, z) / (sq(Math.atan2(z, x), 1, 3.6)), i = l.findIndex((e) => e[0] > q), A = l[max(0, i - 1)], B = l[max(1, i)]; return [x, mix(A[1], B[1], max(0, min(1, (q - A[0]) / (B[0] - A[0])))) + h, z]; };
      const rr = (cx, cz, w, d, c) => [[-w + c, -d], [w - c, -d], [w, -d + c], [w, d - c], [w - c, d], [-w + c, d], [-w, d - c], [-w, -d + c]].map(([u, v]) => [cx + u, cz + v]);
      s.add('gloss', facet(M, rr(0, -0.3, 0.2, 0.15, 0.06), 0.03, 0.055, 0.86), '#2a2320', { to: '#6b5a4c' }); for (const u of [-0.07, 0, 0.07]) s.add('gloss', stroke(M, [[u, -0.37], [u, -0.23]], 0.016, 0.075, 2, { base: 0.03 }), '#0b0908');
      s.add('gloss', facet(M, rr(0, 0.62, 0.17, 0.075, 0.04), 0.05, 0.085, 0.8), '#8d99a6', { to: '#eef3f8' }); s.add('gloss', stroke(M, [[-0.52, 0.15], [-0.4, 0.42], [0, 0.5], [0.4, 0.42], [0.52, 0.15]], 0.014, 0.02, 14), '#a8623a');
      s.add('gloss', stroke(M, [[-0.5, -0.1], [-0.42, -0.42], [-0.22, -0.55]], leafW(0.035), 0.008, 8), '#ffffff');
      const px = -0.8, py = 0.44; // bản lề ở lưng nồi
      D.anim((t, st) => { const c = (t % 3) / 3, k = max(0, c - 0.55) / 0.45, r = k * k * (0.035 * abs(sin(t * 31)) + 0.02 * abs(sin(t * 47))) + 0.32 * st.flash; s.group.rotation.z = r; s.group.position.set(px - px * cos(r) + py * sin(r), py - px * sin(r) - py * cos(r) + 0.012 * k * abs(sin(t * 39)), 0); });
    });
    const Q = (u, v, h) => { const a = -u / 0.9, f = 0.19 + v, r = sq(a, 0.875 + h, 3.6) - 0.35 * max(0, v - 0.12); return [r * cos(a), f, r * sin(a)]; };
    D.chunk('ring', 0, [0.45, 0.15, 0], (b) => { // bảng điều khiển đồng nâu, màn hình xanh, nút
      const N = 14, up = [], o = []; for (let i = 0; i <= N; i++) { const u = mix(-0.5, 0.5, i / N); up.push([[u, -0.1 + 0.06 * (u / 0.5) ** 2], [u, 0.235 - 0.05 * (u / 0.5) ** 2]]); }
      for (let i = 0; i < N; i++) { const [a, c] = up[i], [d, e] = up[i + 1]; quad(o, Q(...a, 0.03), Q(...d, 0.03), Q(...e, 0.03), Q(...c, 0.03)); quad(o, Q(...c, 0.03), Q(...e, 0.03), Q(...e, -0.05), Q(...c, -0.05)); quad(o, Q(...d, 0.03), Q(...a, 0.03), Q(...a, -0.03), Q(...d, -0.03)); }
      b.add('gloss', geoOf(o, 40), '#4a2412', { to: '#9a5a34' }); const F = (u, v, h) => Q(u, v, 0.03 + h), rc = (u, v, w, d) => [[u - w, v - d], [u + w, v - d], [u + w, v + d], [u - w, v + d]];
      b.add('gloss', facet(F, rc(0, 0.09, 0.17, 0.085), 0.012, 0.02, 0.92), '#15110f'); b.add('glow', facet(F, rc(0, 0.09, 0.145, 0.062), 0.022, 0.024, 0.95, 0.01), '#7dffb0', { k: 0.8 });
      for (const u of [-0.09, -0.03, 0.045, 0.1]) for (const [dv, w] of [[0.03, 0.018], [0, 0.018], [-0.03, 0.018]]) if ((u * 100 + dv * 100) % 2 < 1.5) b.add('gloss', stroke(F, [[u - w, 0.09 + dv], [u + w, 0.09 + dv]], 0.006, 0.03, 1, { base: 0.02 }), '#0c2a18');
      for (const [u, v, c] of [[-0.29, 0.12, '#e8e0d2'], [0.29, 0.12, '#ff7a1a'], [-0.29, 0.02, '#e8e0d2'], [0.29, 0.02, '#e8e0d2'], [-0.4, 0.07, '#e8e0d2'], [0.4, 0.07, '#e8e0d2'], [-0.12, -0.045, '#e8e0d2'], [0, -0.05, '#e8e0d2'], [0.12, -0.045, '#e8e0d2']]) b.add('gloss', facet(F, rc(u, v, 0.045, 0.03), 0.014, 0.026, 0.75), c);
      b.add('glow', dome(0.018, 0.016, 8), '#ff5a14', { rot: [0, 0, -PI / 2], at: F(-0.29, 0.175, 0.0), k: 1.8 });
    });
    D.chunk('ring', PI, [0.45, 0.2, 0], (b) => { for (const s of [-1, 1]) b.add('metal', cyl(0.07, 0.07, 0.1, 14), '#8d99a6', { rot: [PI / 2, 0, 0], at: [-0.12, 0.3, s * 0.9] }); b.add('metal', tube([[-0.12, 0.3, -0.94], [-0.62, 0.47, -0.88], [-0.92, 0.56, -0.5], [-0.95, 0.58, 0], [-0.92, 0.56, 0.5], [-0.62, 0.47, 0.88], [-0.12, 0.3, 0.94]], 0.034, 30, 8), '#c9d3de'); b.add('gloss', tube([[-0.94, 0.572, -0.32], [-0.955, 0.58, 0], [-0.94, 0.572, 0.32]], 0.055, 8, 9), '#3a2a22'); });
    D.chunk('ring', PI / 2, [0.0, 0.32, 0], (b) => { b.add('metal', lathe([[0.3, -0.3], [0.62, -0.22], [0.72, 0.0], [0.74, 0.36], [0.79, 0.4]], 28), '#8d99a6'); b.add('matte', lathe([[0.72, 0.2], [0.6, 0.3], [0.35, 0.37], [0.001, 0.4]], 20), '#f4f0e6'); });
    D.chunk('tip', 0, [0, -0.5, 0], (b) => { b.add('metal', lathe([[0.24, -0.6], [0.34, -0.57], [0.36, -0.5], [0.52, -0.47], [0.54, -0.41], [0.4, -0.38]], 32), '#8a5a3c', { to: '#d9a27a' }); tip(b, -0.56, 0.24, { c: '#b08060' }); });
  },

  'pha-le'(D) {
    D.blur = 0.85; D.keep = 0.56;
    const pal = [['#04206e', '#1fa8e0'], ['#24086e', '#8a3ae0'], ['#043c8a', '#38c4e8'], ['#0c1268', '#4a6af0']];
    // Tinh thể: lăng trụ sáu cạnh thon, đầu nhọn lệch, mặt phẳng sắc
    const shard = (b, a, r0, y0, dir, len, w, c, mat = 'gloss', k = 1) => { const d = new THREE.Vector3(...dir).normalize(), x = new THREE.Vector3(0, 1, 0).cross(d).normalize(), y = new THREE.Vector3().crossVectors(d, x), o = [], ring = (t, s) => Array.from({ length: 6 }, (_, i) => { const q = i / 6 * TAU; return [0, 1, 2].map((j) => [r0, y0, 0][j] + d.getComponent(j) * len * t + (x.getComponent(j) * cos(q) + y.getComponent(j) * sin(q) * 0.72) * w * s); }), A = ring(0, 0.62), B = ring(0.55, 1), C0 = ring(0.72, 0.8), T = [0, 1, 2].map((j) => [r0, y0, 0][j] + d.getComponent(j) * len + x.getComponent(j) * w * 0.2); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; quad(o, A[i], A[j], B[j], B[i]); quad(o, B[i], B[j], C0[j], C0[i]); tri(o, C0[i], C0[j], T); } b.add(mat, geoOf(o, 0), pal[c][0], { spin: a, to: pal[c][1], axis: 'r', k }); };
    for (let q = 0; q < 5; q++) D.chunk('ring', (q + 0.5) / 5 * TAU, [0.42, 0.12, 0], (b) => {
      const a = (q + 0.5) / 5 * TAU; shard(b, a, 0.5, 0.0, [1, 0.66, 0.35], 0.68, 0.18, q % 2 ? 1 : 0); shard(b, a + 0.38, 0.5, -0.02, [1, 0.35, 0.4], 0.6, 0.15, 2); shard(b, a - 0.36, 0.5, 0.0, [1, 0.42, 0.3], 0.58, 0.14, 3); shard(b, a + 0.16, 0.42, 0.2, [0.75, 1, 0.25], 0.5, 0.11, (q + 1) % 4); shard(b, a - 0.2, 0.46, -0.16, [1, -0.3, 0.3], 0.5, 0.15, q % 2 ? 0 : 3); shard(b, a + 0.3, 0.42, -0.2, [1, -0.55, 0.2], 0.42, 0.13, 1);
      b.add('glow', stroke((u, v, h) => { const p = P(0.62 + v, a + u, 0.17 + 0.3 * v + h); return p; }, [[-0.42, 0.02], [-0.2, 0.06], [0.05, 0.0], [0.3, 0.07]], leafW(0.02), 0.012, 8), '#b8f6ff', { k: 1.3 });
      b.add('metal', sector(0.44, 0.6, a - PI / 5 + 0.03, a + PI / 5 - 0.03, { y: 0.1, h: 0.1, bevel: 0.025 }), '#4a6ab8');
    });
    D.chunk('core', 0, [0, 0.6, 0], (b) => { // đầu rồng pha lê, mũi hướng +x, viên ngọc lục giác trên trán
      b.add('gloss', facet((u, v, h) => [v, 0.22 + h - 0.25 * max(0, v) , u], ngon(7, 0.46, 0.2), 0.08, 0.24, 0.6), '#06185a', { to: '#1c6ac8' });
      const F = (u, v, h) => [v, 0.42 + h - 0.36 * max(0, v), u];
      b.add('gloss', facet(F, [[-0.13, 0.05], [0.13, 0.05], [0.12, 0.42], [0.06, 0.62], [-0.06, 0.62], [-0.12, 0.42]], 0.05, 0.15, 0.55, -0.1), '#0a3a9c', { to: '#4ac4f0' });
      for (const s of [-1, 1]) {
        b.add('gloss', facet(F, [[0.05 * s, 0.1], [0.27 * s, -0.04], [0.36 * s, 0.12], [0.2 * s, 0.34], [0.1 * s, 0.38]], 0.06, 0.13, 0.6, -0.1), '#2c0a78', { to: '#8a3ae8' }); b.add('gloss', facet(F, [[0.16 * s, 0.32], [0.3 * s, 0.2], [0.34 * s, 0.38], [0.15 * s, 0.56]], 0.0, 0.06, 0.6, -0.12), '#063a80', { to: '#22a0d8' });
        b.add('glow', facet(F, [[0.1 * s, 0.28], [0.24 * s, 0.15], [0.23 * s, 0.24], [0.12 * s, 0.325]], 0.125, 0.14, 0.8, 0.06), '#ffe23a', { k: 1.6 });
        b.add('gloss', horn([[-0.05, 0.55, s * 0.16], [-0.28, 0.78, s * 0.3], [-0.52, 0.94, s * 0.34]], (t) => 0.075 * (1 - t) + 0.003, (t) => 0.06 * (1 - t) + 0.003, 5, 5), '#3a0c90', { to: '#b05cf4' }); b.add('gloss', horn([[0.02, 0.5, s * 0.28], [-0.15, 0.62, s * 0.46], [-0.36, 0.7, s * 0.54]], (t) => 0.055 * (1 - t) + 0.003, (t) => 0.045 * (1 - t) + 0.003, 5, 5), '#063a80', { to: '#3ac0f0' });
        b.add('gloss', horn([[0.54, 0.2, s * 0.1], [0.62, 0.1, s * 0.12], [0.6, 0.0, s * 0.11]], (t) => 0.035 * (1 - t) + 0.002, (t) => 0.035 * (1 - t) + 0.002, 4, 5), '#f4ffff');
      }
      b.add('metal', torus(0.155, 0.026, 6, 6), '#dff2ff', { at: [-0.12, 0.62, 0] }); b.add('gloss', plate(ngon(6, 0.14, 0), { y: 0.54, h: 0.14, bevel: 0.05, seg: 1, crease: 10 }), '#0450a0', { at: [-0.12, 0, 0], to: '#5ae0ff' });
      const s = b.sub(); s.add('glow', dome(0.06, 0.03, 6), '#8ff2ff', { at: [-0.12, 0.68, 0] }); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4; s.add('glow', gem(0.026 + 0.012 * (i % 3)), i % 2 ? '#c8a0ff' : '#a8f4ff', { scale: [0.6, 1.5, 0.6], at: P(0.78 + 0.06 * (i % 3), a, 0.62 + 0.08 * (i % 2)) }); } D.glow(s, (t, st) => 1.3 + 0.6 * sin(t * 4) + st.flash * 2);
    });
    D.chunk('disk', 0, [0, -0.25, 0], (b) => { b.add('gloss', lathe([[0.18, -0.46], [0.34, -0.36], [0.5, -0.16], [0.56, 0.02], [0.5, 0.16], [0.3, 0.2]], 10).toNonIndexed(), '#1a2a90', { to: '#4aa0f0' }); b.add('metal', torus(0.4, 0.03, 6, 10), '#b8d4f4', { at: [0, -0.3, 0] }); });
    D.chunk('tip', 0, [0, -0.45, 0], (b) => { b.add('gloss', lathe([[0.0001, -0.74], [0.03, -0.72], [0.17, -0.5], [0.2, -0.42], [0.0001, -0.4]], 6), '#0a3a9c', { to: '#4ac4f0' }); b.add('metal', torus(0.2, 0.032, 6, 12), '#dff2ff', { at: [0, -0.44, 0] }); });
  },

  'hac-thiet'(D) {
    D.blur = 0.85; D.keep = 0.6;
    const ir = '#15161b', md = '#3b3f49', li = '#8a909c', bump = (u, v) => {
      const g = (x, c, w) => Math.exp(-(((x - c) / w) ** 2)), U = abs(u), e = 0.17 * sqrt(max(0, 1 - (u / 0.5) ** 2 - (v / 0.62) ** 2));
      return e + 0.1 * g(U, 0, 0.05) * g(v, 0.0, 0.13) + 0.06 * g(U, 0.07, 0.05) * g(v, -0.06, 0.05) + 0.1 * g(v - U * 0.55, 0.1, 0.05) * g(U, 0.18, 0.13) - 0.09 * g(U, 0.19, 0.075) * g(v, 0.09 + U * 0.2, 0.05) + 0.07 * g(U, 0.3, 0.07) * g(v, -0.04, 0.09) - 0.18 * g(U, 0, 0.17) * g(v, -0.28, 0.1) + 0.06 * g(U, 0, 0.12) * g(v, -0.43, 0.05) + 0.05 * g(U, 0, 0.035) * sst(0.15, 0.4, v);
    };
    const hw = (v) => 0.43 * sqrt(max(0.02, 1 - (max(0, v - 0.1) / 0.5) ** 2.4 - (max(0, -v - 0.05) / 0.55) ** 2 * 0.72)), F = (u, v, h) => [-v + 0.02, 0.34 + bump(u, v) + h + 0.12 * v, -u];
    const spike = (b, a, r, y, l, w, c) => b.add('metal', horn([[r, y, 0], [r + l * 0.4, y + l * 0.75, 0], [r + l * 0.55, y + l, 0]], (t) => w * (1 - t) + 0.002, (t) => w * (1 - t) + 0.002, 3, 6), c, { spin: a, to: li });
    // Bốn cung lưỡi đen mẻ, mép nung đỏ
    for (let q = 0; q < 4; q++) D.chunk('ring', (q + 0.5) * PI / 2, [0.42, 0.08, 0], (b) => {
      const a0 = q * PI / 2 + 0.05, a1 = a0 + PI / 2 - 0.1, A = (k) => mix(a0, a1, k);
      b.add('metal', plate([...[[0.8, 0], [0.92, 0.04], [0.98, 0.2], [0.93, 0.3], [1.02, 0.42], [0.98, 0.55], [1.06, 0.7], [1.11, 1.02], [0.98, 0.9], [0.86, 0.96]].map(([r, k]) => polar(r, A(k))), ...Array.from({ length: 9 }, (_, i) => polar(0.52, A(1 - i / 8)))], { y: -0.06, h: 0.2, bevel: 0.045, seg: 2, crease: 28 }), ir, { to: '#5a606c', axis: 'r' });
      b.add('metal', plate([...[[0.72, 0.1], [0.84, 0.16], [0.8, 0.4], [0.9, 0.62], [0.82, 0.78], [0.74, 0.9]].map(([r, k]) => polar(r, A(k))), ...Array.from({ length: 7 }, (_, i) => polar(0.58, A(0.92 - i / 6 * 0.84)))], { y: 0.13, h: 0.09, bevel: 0.03, seg: 1, crease: 28 }), md, { to: '#6a707c', axis: 'r' });
      b.add('metal', plate([[0.7, 0.02], [0.9, 0.12], [0.88, 0.3], [0.7, 0.26]].map(([r, k]) => polar(r, A(k + 0.62))), { y: -0.2, h: 0.13, bevel: 0.03, seg: 1 }), ir); spike(b, A(0.3), 0.7, 0.2, 0.18, 0.065, ir); spike(b, A(0.62), 0.74, 0.2, 0.2, 0.07, ir); spike(b, A(0.86), 0.64, 0.2, 0.14, 0.05, md);
      for (const [k, r] of [[0.14, 0.66], [0.47, 0.68]]) b.add('metal', dome(0.036, 0.03, 8), li, { at: [r, 0.215, 0], spin: A(k) });
    });
    D.chunk('core', 0, [0, 0.6, 0], (b) => {
      const nu = 22, nv = 24, f = (s, v) => F(s * hw(v), v, 0); raw(b, 'matte', surf(f, -1, 1, nu, -0.52, 0.56, nv), (x, y, z) => { const v = 0.02 - x, e = 0.17 * sqrt(max(0, 1 - (z / 0.5) ** 2 - (v / 0.62) ** 2)); return lerp3(col('#060608'), col('#6a6f7c'), sst(-0.05, 0.13, y - 0.34 - 0.12 * v - e * 0.85)); });
      b.add('metal', torus(0.51, 0.055, 7, 40), ir, { at: [0, 0.24, 0] }); b.add('metal', torus(0.565, 0.022, 5, 40), li, { at: [0, 0.25, 0] });
      for (const s of [-1, 1]) {
        b.add('metal', horn([F(0.2 * s, 0.34, -0.03), [-0.52, 0.72, -0.34 * s], [-0.62, 0.9, -0.56 * s], [-0.42, 0.98, -0.74 * s]], (t) => 0.105 * (1 - t) ** 0.7 + 0.003, (t) => 0.095 * (1 - t) ** 0.7 + 0.003, 12, 8), ir, { to: li });
        b.add('metal', stroke(F, [[0.04 * s, 0.12], [0.16 * s, 0.2], [0.36 * s, 0.34]], leafW(0.055), 0.05, 7), li); b.add('metal', stroke(F, [[0.1 * s, -0.02], [0.24 * s, -0.1], [0.3 * s, -0.26]], leafW(0.034), 0.03, 7), li); b.add('metal', stroke(F, [[0.08 * s, 0.26], [0.13 * s, 0.4], [0.1 * s, 0.52]], leafW(0.03), 0.035, 6), md);
        b.add('gloss', horn([F(0.14 * s, -0.15, 0.0), F(0.155 * s, -0.24, 0.13), F(0.14 * s, -0.36, 0.15)], (t) => 0.045 * (1 - t) + 0.002, (t) => 0.045 * (1 - t) + 0.002, 5, 7), '#d8ccb0'); b.add('gloss', horn([F(0.07 * s, -0.385, 0.0), F(0.08 * s, -0.32, 0.14), F(0.075 * s, -0.27, 0.17)], (t) => 0.026 * (1 - t) + 0.002, (t) => 0.026 * (1 - t) + 0.002, 4, 6), '#d8ccb0');
        b.add('metal', horn([F(0.38 * s, 0.05, -0.05), [-0.1, 0.5, -0.56 * s], [-0.2, 0.62, -0.68 * s]], (t) => 0.07 * (1 - t) + 0.003, (t) => 0.045 * (1 - t) + 0.003, 5, 6), md);
      }
      for (const u of [-0.045, 0, 0.045]) b.add('gloss', horn([F(u, -0.17, 0.02), F(u, -0.22, 0.12)], (t) => 0.018 * (1 - t) + 0.002, (t) => 0.018 * (1 - t) + 0.002, 2, 5), '#d8ccb0');
      const s = b.sub(); // mắt, họng, vân nung: nhịp theo cơn giận
      for (const e of [-1, 1]) { s.add('glow', stroke(F, [[0.085 * e, 0.06], [0.17 * e, 0.095], [0.275 * e, 0.175]], leafW(0.055), 0.04, 7), '#ff2a0a'); s.add('glow', stroke(F, [[0.14 * e, 0.085], [0.2 * e, 0.115]], leafW(0.024), 0.055, 4), '#ffc04a'); s.add('glow', stroke(F, [[0.32 * e, -0.02], [0.27 * e, -0.14], [0.33 * e, -0.24]], leafW(0.011), 0.016, 6), '#ff2a0a'); s.add('glow', stroke(F, [[0.03 * e, 0.34], [0.05 * e, 0.44], [0.02 * e, 0.53]], leafW(0.012), 0.014, 5), '#ff2a0a'); }
      s.add('glow', stroke(F, [[-0.17, -0.285], [0, -0.275], [0.17, -0.285]], leafW(0.1), 0.025, 8), '#e01804'); for (let i = 0; i < 4; i++) s.add('glow', stroke((u, v, h) => P(0.75 + v, (i + 0.5) * PI / 2 + u, 0.215 + h), [[-0.55, 0.12], [-0.3, 0.06], [-0.1, 0.12], [0.15, 0.08], [0.45, 0.2]], leafW(0.008), 0.014, 9, { base: -0.02 }), '#ff2a0a');
      D.glow(s, (t, st) => { const rage = st.dead || st.half ? 1 : 0; return 0.62 + 0.14 * sin(t * 2.4) + rage * (1.5 + 0.9 * sin(t * 13)) + st.flash * 2; });
    });
    D.chunk('disk', 0, [0, -0.28, 0], (b) => { b.add('metal', lathe([[0.18, -0.46], [0.36, -0.42], [0.42, -0.32], [0.62, -0.24], [0.66, -0.12], [0.56, -0.05], [0.56, 0.2], [0.4, 0.24], [0.0001, 0.24]], 36), ir, { to: md }); b.add('metal', torus(0.65, 0.03, 6, 36), '#6a707c', { at: [0, -0.17, 0] }); for (let i = 0; i < 6; i++) b.add('metal', horn([[0.4, -0.36, 0], [0.62, -0.38, 0.05], [0.74, -0.3, 0.14]], (t) => 0.07 * (1 - t) + 0.003, (t) => 0.05 * (1 - t) + 0.003, 5, 6), md, { spin: i / 6 * TAU }); });
    D.chunk('tip', 0, [0, -0.5, 0], (b) => { tip(b, -0.44, 0.22, { c: '#3b3f49', ring: '#ff3a14' }); });
  },
};
function surfCrack(E, zig) { // vết nứt chạy đúng đường răng cưa giữa hai nửa vỏ
  const M = (u, v, h) => { const p = E(u, zig(u) + v), l = Math.hypot(p[0], p[2]) || 1; return [p[0] * (1 + h / l), p[1], p[2] * (1 + h / l)]; };
  return stroke((u, v, h) => M(-u, v, h), Array.from({ length: 57 }, (_, i) => [-i / 56 * TAU, 0]), 0.012, 0.012, 112);
}

Object.assign(R, RA, RB, RC); // RC: bản thiếc, đè lên bản cũ cùng tên
{ const OLD = { ...R }; Object.assign(R, RD(OLD), globalThis.location?.search.includes('trum=cu') ? {} : RT(OLD)); } /* ?trum=cu: mười một trùm hình cũ, để so ảnh và đo khung hình */ // bản dựng lại cho hợp vật lý, lấy lại hình từ bản cũ
export const RIVAL_IDS = Object.keys(R);

// Vật liệu tan theo lưới chấm, giống phần vòng của con quay thường
function fader(uBlur, made, keep) {
  const out = new Map();
  return (src) => {
    if (!Object.values(MATS).includes(src)) return src; if (out.has(src)) return out.get(src);
    const m = src.clone(), key = src.customProgramCacheKey?.() || '';
    m.onBeforeCompile = (s, r) => { src.onBeforeCompile?.(s, r); s.uniforms.uBlur = uBlur; s.uniforms.uKeep = keep; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vXZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvXZ = position.xz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uBlur, uKeep; varying vec2 vXZ;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uBlur > 0.001 && dot(vXZ, vXZ) >= uKeep * uKeep) { float ig = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); if (ig < uBlur * 1.02) discard; }'); };
    m.customProgramCacheKey = () => `rival-${src.type}-${key}`; out.set(src, m); made.add(m); return m;
  };
}

/** Mesh nằm trên vòng bi thì không nhoè. */
const calm = (m) => { for (let p = m; p; p = p.parent) if (p.userData.still) return true; return false; };
/** Con có khối dùng chung một dãy số ngẫu nhiên: dừng giữa khối là lệch dãy, nên chỉ nghỉ giữa hai khối. */
const LUMP = new Set(['bo-hung', 'da-tang', 'dia-cua', 'rubik', 'banh-sinh-nhat', 'may-gap']);
/** Dựng một mạch. */
export function buildRival(id, spec) { const it = rivalSteps(id, spec); let r; do r = it.next(); while (!r.done); return r.value; }
/** Cũng con đó nhưng nhả nhịp sau từng khối (mỗi con 50 tới 120 ms trên máy bận): chạy bằng spread() của gently.js thì không khung nào dài. Khối được ghi lại rồi dựng theo đúng thứ tự khai báo. */
export function* rivalSteps(id, spec = {}, ms = Infinity) {
  if (typeof id === 'object') { spec = id; id = spec.rival || spec.id; }
  if (!R[id]) return null;
  const dir = spec.spinDir === -1 ? -1 : 1, group = new THREE.Group(), spinGroup = new THREE.Group(), parts = new Map(), all = [], anims = [], made = new Set(), stills = [], uBlur = { value: 0 }, uKeep = { value: 0 }, fade = fader(uBlur, made, uKeep), st = { mem: 0, hp: undefined, dead: false, half: false, flash: 0 };
  group.name = 'rival'; group.add(spinGroup);
  const D = {
    blur: 0, keep: 0, paint: null, anim: (fn) => anims.push(fn),
    /** Nhóm phát sáng riêng có nhịp: hệ số sáng do fn(t, st) trả về. */
    glow(sub, fn) { const m = MATS.glow.clone(); made.add(m); m.userData.own = true; sub.mat = m; anims.push((t, s) => m.color.setScalar(max(0.1, fn(t, s)))); },
    /** Phần ngồi trên vòng bi: không quay theo vành, luôn quay mặt (+x) về hướng st.look mà battle.js đưa. */
    still(b) { const s = b.sub(); s.group.userData.still = 1; stills.push(s.group); return s; },
    chunk(...a) { todo.push(a); },
  }, todo = [], cut = (slot, angle, out, fn) => {
      const b = new Builder(0), g = new THREE.Group(), inner = new THREE.Group(); if (D.scope) D.scope(() => fn(b)); else fn(b); const built = b.build();
      for (const s of b.subs) if (s.mat) s.group.traverse((m) => { if (m.isMesh) m.material = s.mat; });
      g.rotation.y = -angle; inner.rotation.y = angle; inner.add(built); g.add(inner); const key = 'c' + parts.size; g.name = key;
      const rec = { key, id: key, group: g, slot, angle, at: Math.floor((((angle % TAU) + TAU) % TAU) / (PI / 3)), stills: b.subs.filter((s) => s.group.userData.still).flatMap((s) => s.group.children.filter((c) => c.isMesh)), size: 1, tier: 0, out: slot === 'ring' ? [out[0] * cos(angle), out[1], out[0] * sin(angle)] : out, statics: built.children.filter((c) => c.isMesh) };
      spinGroup.add(g); parts.set(key, rec); all.push(rec);
  };
  R[id](D); uKeep.value = D.keep; yield; for (const a of todo) { if (ms === Infinity || LUMP.has(id)) { cut(...a); yield; continue; } const T = { l: [], ms }, n = anims.length, n2 = stills.length; while (!pieces(() => { cut(...a); return 1; }, T)) { anims.length = n; stills.length = n2; yield; } yield; } // khối lớn còn cắt nhỏ nữa: hết giờ thì bỏ dở, lần sau lấy lại các hình đã làm trong cuộn T
  if (D.blur) spinGroup.traverse((m) => { if (m.isMesh && !m.material.userData.own && !calm(m)) m.material = fade(m.material); });

  let merged = null, mergedStill = null, isMerged = false, exK = 0, blur = null, blurK = 0;
  const makeMerged = () => {
    const bins = new Map(), M = new THREE.Matrix4();
    for (const rec of all) for (const m of rec.statics) { M.identity(); for (let p = m; p && p !== spinGroup; p = p.parent) if (p !== rec.group) { p.updateMatrix(); M.premultiply(p.matrix); } else M.premultiply(new THREE.Matrix4().makeRotationY(-rec.angle)); if (!bins.has(m.name)) bins.set(m.name, []); bins.get(m.name).push(m.geometry.clone().applyMatrix4(M)); }
    merged = new THREE.Group(); merged.name = 'merged';
    for (const [name, list] of bins) { const m = new THREE.Mesh(mergeGeometries(list, false), D.blur ? fade(MATS[name]) : MATS[name]); list.forEach((g) => g.dispose()); m.name = name; m.castShadow = m.receiveShadow = name !== 'glow' && name !== 'glass'; if (name === 'glass') m.renderOrder = 2; merged.add(m); }
    spinGroup.add(merged);
    if (stills.length) { // phần trên vòng bi: gộp riêng thành một nhóm quay ngược lại vành
      const bs = new Map(); for (const rec of all) for (const m of rec.stills) { if (!bs.has(m.name)) bs.set(m.name, []); bs.get(m.name).push(m.geometry); }
      mergedStill = new THREE.Group(); mergedStill.name = 'merged'; mergedStill.userData.still = 1; for (const [name, list] of bs) { const m = new THREE.Mesh(mergeGeometries(list, false), MATS[name]); m.name = name; m.castShadow = m.receiveShadow = name !== 'glow' && name !== 'glass'; mergedStill.add(m); } stills.push(mergedStill); spinGroup.add(mergedStill);
    }
  };
  const apply = () => { const on = isMerged && exK < 1e-4; if (on && !merged) makeMerged(); if (merged) merged.visible = on; if (mergedStill) mergedStill.visible = on; for (const rec of all) for (const l of [rec.statics, rec.stills]) for (const m of l) m.visible = !on; };
  const setMerged = (v) => { isMerged = !!v; apply(); };
  const explode = (k) => { exK = k; for (const rec of all) rec.group.position.set(rec.out[0] * k, rec.out[1] * k, rec.out[2] * k); apply(); };
  const iron = () => { if (D.iron) { blur.material.metalness = 0.7; blur.material.roughness = 0.32; blur.material.envMapIntensity = 1; } };
  const setBlur = (k) => {
    blurK = min(1, max(0, k)); uBlur.value = blurK * D.blur;
    if (blurK > 0 && !blur) { blur = whole(hull(all, spinGroup, D.blur, D.keep, D.paint)); iron(); made.add(blur.material); spinGroup.add(blur); }
    if (blur) { blur.visible = blurK > 0.001; blur.material.opacity = blurK * (D.blur ? 1 : 0.72); }
  };
  const update = (t, dt = 0, state) => {
    if (state?.omega) spinGroup.rotation.y -= dir * state.omega * dt;
    const own = state?.parts?.rival || state?.parts?.core, m = own?.mem;
    st.mem = typeof m === 'object' ? m?.n || 0 : m || 0; st.hp = own?.hp ?? (typeof m === 'object' ? m?.hp : undefined); st.dead = !!(own?.dead ?? state?.dead); st.half = !!(state?.low ?? state?.half); st.flash = own?.flash || 0;
    for (const f of anims) f(t, st, dt);
    if (stills.length) { const y = state?.look === undefined ? 0 : -state.look - spinGroup.rotation.y; for (const g of stills) g.rotation.y = y; }
    if (blur?.visible) blur.rotation.y = -spinGroup.rotation.y * 0.86;
  };
  const dispose = () => { group.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); for (const m of made) m.dispose(); group.removeFromParent(); parts.clear(); all.length = 0; anims.length = 0; };
  update(0); yield;
  if (spec.mergeForBattle ?? true) { setMerged(true); yield; }
  /** Dựng sẵn khối quét của bản nhoè, từng khối con một. */
  const blurSteps = function* () { if (blur) return; const h = yield* hull(all, spinGroup, D.blur, D.keep, D.paint); if (blur) return h.geometry.dispose(); blur = h; iron(); made.add(blur.material); blur.visible = false; spinGroup.add(blur); };
  return { group, spinGroup, parts, explode, update, dispose, setBlur, blurSteps, setMerged, get blur() { return blurK; }, spec: { ...spec, rival: id }, spinDir: dir, asym: D.blur, iron: D.iron, slim: D.slim /* vành đen: viền phe thật mảnh */, peek: D.peek /* mặt lệch máy quay nhiều nhất bấy nhiêu rađian */, hold: D.hold /* tay cầm món giật được */ };
}

/** Khối quét: mặt trên theo bán kính nối với thành bên theo chiều cao, màu lấy trung bình quanh vòng, rồi xoay thành một vỏ mờ có vệt. */
const whole = (it) => { let r; do r = it.next(); while (!r.done); return r.value; };
function* hull(recs, root, asym, keep, paint) {
  const NR = 24, RM = 1.14, NY = 42, YB = -0.74, YT = 1.02, NA = 60, top = new Float32Array(NR * NA).fill(-9), tc = new Float32Array(NR * NA * 3), side = new Float32Array(NY * NA), sc = new Float32Array(NY * NA * 3);
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), M = new THREE.Matrix4(), v = [0, 1, 2].map(() => new THREE.Vector3()), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  // vị trí mọi mảnh lấy một lần ngay từ đầu: giữa các nhịp nghỉ con quay vẫn đang xoay trên màn
  const all = []; for (const rec of recs) rec.group.traverse((m) => { if (m.isMesh && !calm(m) && (m.visible || rec.statics.includes(m))) all.push([m, new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)]); });
  for (const [m, Q] of all) { yield; M.copy(Q); const A = m.geometry.attributes.position, K = m.geometry.attributes.color, w = m.name === 'metal' ? 0.8 : 1;
    for (let i = 0; i < A.count; i += 3) {
      if (i % 1800 === 1797) yield; for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(A, i + j).applyMatrix4(M); const s = min(10, max(1, Math.ceil(sqrt(e1.subVectors(v[1], v[0]).cross(e2.subVectors(v[2], v[0])).length() / 2) / 0.035)));
      for (let a = 0; a < s; a++) for (let b = 0; b < s - a; b++) {
        const p = (a + 1 / 3) / s, q = (b + 1 / 3) / s, o = 1 - p - q, x = v[0].x * o + v[1].x * p + v[2].x * q, y = v[0].y * o + v[1].y * p + v[2].y * q, z = v[0].z * o + v[1].z * p + v[2].z * q, r = Math.hypot(x, z), an = min(NA - 1, Math.floor((Math.atan2(z, x) / TAU + 0.5) * NA)), ri = min(NR - 1, Math.floor(r / RM * NR)), yi = max(0, min(NY - 1, Math.floor((y - YB) / (YT - YB) * NY)));
        const c = [K.getX(i) * o + K.getX(i + 1) * p + K.getX(i + 2) * q, K.getY(i) * o + K.getY(i + 1) * p + K.getY(i + 2) * q, K.getZ(i) * o + K.getZ(i + 1) * p + K.getZ(i + 2) * q].map((k) => k * w); const T = ri * NA + an, S = yi * NA + an; if (y > top[T]) { top[T] = y; tc.set(c, T * 3); } if (r > side[S]) { side[S] = r; sc.set(c, S * 3); }
      }
    }
  }
  const avg = (arr, cols, row, ok) => { let n = 0, s = 0, hi = -9; const c = [0, 0, 0]; for (let a = 0; a < NA; a++) { const i = row * NA + a; if (!ok(arr[i])) continue; n++; s += arr[i]; hi = max(hi, arr[i]); for (let j = 0; j < 3; j++) c[j] += cols[i * 3 + j]; } const l = n ? (c[0] + c[1] + c[2]) / 3 / n : 0; return n ? { v: s / n, hi, cov: n / NA, c: c.map((k) => max(0, l + (k / n - l) * 1.35)), arr, cols, row, ok } : null; };
  // Thân lệch: màu và độ phủ lấy trung bình trong cung ±50 độ quanh mỗi hướng, nên vệt nhoè còn giữ hai màu của hai bên và trôi chậm
  const local = (q, t) => { if (!asym || !q.arr) return [q.c, q.cov]; const h = (t / TAU + 0.5) % 1 * NA; let n = 0, w = 0; const c = [0, 0, 0]; for (let a = 0; a < NA; a++) { let d = abs(a + 0.5 - h); d = min(d, NA - d); if (d > 14) continue; const g = Math.exp(-d * d / 60), i = q.row * NA + a; w += g; if (!q.ok(q.arr[i])) continue; n += g; for (let j = 0; j < 3; j++) c[j] += q.cols[i * 3 + j] * g; } if (!n) return [q.c, 0]; const l = (c[0] + c[1] + c[2]) / 3 / n; return [c.map((k) => max(0, l + (k / n - l) * 1.4)), n / w]; };
  const rows = []; for (let r = 0; r < NR; r++) { const q = avg(top, tc, r, (y) => y > -5); if (q) rows.push({ r: (r + 0.5) / NR * RM, y: q.v, cov: q.cov, c: q.c, arr: q.arr, cols: q.cols, row: q.row, ok: q.ok }); }
  while (rows.length > 3 && rows[rows.length - 1].cov < (asym ? 0.12 : 0.6)) rows.pop();
  const rim = rows[rows.length - 1], wall = []; for (let y = NY - 1; y >= 0; y--) { const yy = YB + (y + 0.5) / NY * (YT - YB); if (yy > rim.y - 0.02) continue; const q = avg(side, sc, y, (r) => r > 0.01); if (q) wall.push({ r: mix(q.v, q.hi, 0.5), y: yy, cov: q.cov, c: q.c, wall: 1, arr: q.arr, cols: q.cols, row: q.row, ok: q.ok }); }
  if (rows[0].r > 0) rows.unshift({ ...rows[0], r: 0.001, y: (rows[0].y + (rows[1] || rows[0]).y) / 2 }); for (let k = 0; k < 2; k++) for (const [l, f] of [[rows, 'y'], [wall, 'r']]) for (let i = 1; i < l.length - 1; i++) { l[i][f] = (l[i - 1][f] + l[i][f] * 2 + l[i + 1][f]) / 4; l[i].c = l[i].c.map((c, j) => (l[i - 1].c[j] + c * 2 + l[i + 1].c[j]) / 4); }
  const L = [...rows, ...wall], SEG = 44, pos = [], nor = [], clr = [], idx = [];
  L.forEach((q, i) => { const a = L[max(0, i - 1)], b = L[min(L.length - 1, i + 1)], dr = b.r - a.r, dy = i ? b.y - a.y : 0, l = Math.hypot(dr, dy) || 1, k = asym ? 0.014 : 0.034, dim = q.wall ? 1 : sst(keep * 0.85, keep * 1.1 + 0.001, q.r); for (let s = 0; s <= SEG; s++) { const t = s / SEG * TAU, x = cos(t), z = sin(t), nr = -dy / l, ny = dr / l; pos.push((q.r + nr * k) * x, q.y + ny * k, (q.r + nr * k) * z); nor.push(nr * x, ny, nr * z); const [c, cv] = local(q, t % TAU); clr.push(...(paint && !q.wall ? paint(q.r, t, c) : c), (asym ? min(0.95, 0.04 + cv) : 0.95) * dim); } });
  for (let i = 0; i < L.length - 1; i++) for (let s = 0; s < SEG; s++) { const a = i * (SEG + 1) + s, b = a + SEG + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(clr, 4)); g.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, metalness: 0.2, roughness: 0.35, depthWrite: false, envMapIntensity: 1.1 });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat an = atan(vP.z, vP.x), hh = length(vP.xz) - vP.y; float st = .5 + .25 * sin(an * 4. + hh * 7.) + .25 * sin(an * 9. - hh * 15.); diffuseColor.rgb *= .82 + .36 * st + .07 * sin(hh * 120.); diffuseColor.a *= .84 + .2 * st;');
  };
  mat.customProgramCacheKey = () => 'rival-blur';
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'blur'; mesh.renderOrder = 3; return mesh;
}
