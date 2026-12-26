// Linh thú bằng thép: mỗi con là vài trăm mảnh (lông, vảy, vuốt) gộp thành MỘT lưới, một lượt vẽ. Vị trí từng mảnh do JS tính mỗi khung rồi ghi vào một tấm ảnh số thực nhỏ, shader chỉ việc đọc.
//   const F = new Forge(lite); F.piece({...}); F.blade({...}); ...   rèn hình khối (js/view/beast3d-<id>.js)
//   const b = await makeBeast(id, { lite, rig }); root.add(b.group); b.play(beastFx, U, now, dt, emit, k); b.hide(); b.dispose()
// Mảnh: hệ trục riêng x dọc theo thân mảnh, y là mặt trên, z ngang. Khung nghỉ do `def.pose` ghi vào b.P (vị trí), b.X (trục dọc), b.N (mặt trên), b.S (cỡ), b.B (độ cong), b.H (nhiệt).
// Lắp ráp: mảnh bay từ các tầng của con quay ra, xoắn quanh thân rồi khớp vào chỗ (loé trắng nóng rồi nguội). Lúc về thì ngược lại.
import { frame, gate, piece } from './gently.js';
import * as THREE from '../../vendor/three.module.min.js';
import { noiseTexture } from './fx.js';
import { TONE, LIGHT } from './lite.js';
import { PM, OUT, TAU, cl, sm, mix, floorY } from './sigkit.js';

const C = new THREE.Color();
const enc = (x) => Math.min(255, Math.round(Math.sqrt(Math.max(0, x) / 4) * 255));
export const MAT = { metal: 0, gloss: 1, matte: 2, glow: 3 };

/** Như horn của kit.js nhưng khung được chuyển dần dọc đường cong, nên vuốt và nanh chúc thẳng xuống không bị thắt nút. w: nửa ngang, h: nửa dày. */
export function horn(pts, w, h, seg = 18, rad = 10) {
  const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), pos = [], idx = [], T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3(), U0 = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= seg; i++) { const t = i / seg; cv.getPoint(t, P); cv.getTangent(t, T); if (!i) { if (Math.abs(T.y) > 0.97) U0.set(1, 0, 0); N.crossVectors(U0, T).normalize(); } else N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N); for (let j = 0; j < rad; j++) { const a = j / rad * TAU, x = Math.cos(a) * w(t), y = Math.sin(a) * h(t); pos.push(P.x + N.x * x + B.x * y, P.y + N.y * x + B.y * y, P.z + N.z * x + B.z * y); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * rad + j, b = i * rad + (j + 1) % rad, c = a + rad, d = b + rad; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// ───── lò rèn: gom hình khối của mọi mảnh vào một lưới
export class Forge {
  constructor(lite) { this.lite = lite; this.p = []; this.n = []; this.c = []; this.h = []; this.q = []; this.i = []; this.meta = []; this.f = { p: [], a: [], q: [], i: [] }; this.cur = -1; }
  /** Mở một mảnh mới; các lệnh sau vẽ vào nó. o: { g nhóm, i số thứ tự, s bên (±1), ord 0..1 thứ tự lắp } */
  piece(o) { this.meta.push(o); return (this.cur = this.meta.length - 1); }
  get count() { return this.meta.length; }
  _v(p, n, r, g, b, m, hot, u, v, barb) { this.p.push(p[0], p[1], p[2]); this.n.push(Math.round(n[0] * 127), Math.round(n[1] * 127), Math.round(n[2] * 127), 0); this.c.push(r, g, b, m); this.h.push(Math.round(cl(hot) * 255), Math.round(cl(u) * 255), Math.round(cl(v * 0.5 + 0.5) * 255), Math.round(barb * 255)); this.q.push(this.cur); }
  /** Dải lưới: rows[i][j] = [x, y, z, hot, v]. Pháp tuyến mượt trong dải, gãy giữa các dải. */
  strip(rows, { a = '#888', b = a, mat = 'gloss', tf = null, flip = false, barb = 0, k = 1, us = null } = {}) {
    const R = rows.length, W = rows[0].length, o = this.p.length / 3, pt = [], nr = []; if (tf && tf.det < 0) flip = !flip;
    for (const r of rows) for (const q of r) { pt.push(tf ? tf(q) : q); nr.push([0, 0, 0]); }
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < W - 1; j++) {
      const A = i * W + j, B = A + 1, D = A + W, E = D + 1; for (const t of [[A, B, D], [B, E, D]]) { const [x, y, z] = flip ? [t[0], t[2], t[1]] : t, P = pt[x], Q = pt[y], S = pt[z], e = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]], f = [S[0] - P[0], S[1] - P[1], S[2] - P[2]], c = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (Math.hypot(...c) < 1e-9) continue; this.i.push(o + x, o + y, o + z); for (const w of [x, y, z]) for (let g = 0; g < 3; g++) nr[w][g] += c[g]; }
    }
    // chỗ chụm lại ở mũi, ở gốc: đỉnh trùng không có pháp tuyến riêng, mượn của hàng bên cạnh (để 0 thì shader ra NaN, thành đốm trắng loé)
    for (let w = 0; w < nr.length; w++) if (Math.hypot(...nr[w]) < 1e-9) { const i = (w / W) | 0, j = w % W, o = [w - W, w + W, j ? w - 1 : w + 1, i > 1 ? w - 2 * W : w + 2 * W].find((q) => q >= 0 && q < nr.length && Math.hypot(...nr[q]) > 1e-9); nr[w] = o === undefined ? [0, 1, 0] : [...nr[o]]; }
    C.set(a); const c0 = [C.r * k, C.g * k, C.b * k]; C.set(b); const c1 = [C.r * k, C.g * k, C.b * k], m = MAT[mat];
    for (let i = 0; i < R; i++) for (let j = 0; j < W; j++) { const w = i * W + j, q = rows[i][j], N = nr[w], l = Math.hypot(...N) || 1, u = us ? us[i] : i / (R - 1), t = u * u * (3 - 2 * u); this._v(pt[w], [N[0] / l, N[1] / l, N[2] / l], enc(mix(c0[0], c1[0], t)), enc(mix(c0[1], c1[1], t)), enc(mix(c0[2], c1[2], t)), m, q[3] || 0, u, q[4] || 0, barb); }
  }
  /** Lưỡi lông thép: sống nổi giữa, hai mặt phẳng, mép mài vát (mép là chỗ cháy sáng), khấc ở mép sau. */
  blade({ L = 1, w0 = 0.1, w1 = 0.16, t = 0.03, seg = 10, cur = 0, arch = 0, notch = 0, a, b, rib = b || '#ffd9a0', mat = 'gloss', tf, hot = 1, p = 2.6, root = 0.3, mid = 0.8, x0 = 0, tip = 0 }) {
    const L2 = this.lite, us = []; if (L2) seg = Math.max(3, Math.round(seg * 0.42)); for (let i = 0; i <= seg; i++) us.push(i / seg); const cut = []; if (notch && !L2) for (let i = 0; i < notch; i++) { const u = 0.36 + 0.5 * (i + 0.5) / notch; cut.push(u); us.push(u - 0.001, u + 0.02); } us.sort((x, y) => x - y);
    const wd = (u) => (root + (1 - root) * sm(0, 0.3, u)) * Math.max(0, 1 - u ** p) ** 0.8, sh = (u) => { let k = 1; for (const c of cut) { const d = u - c; if (d >= 0 && d < 0.5 / notch) k = Math.min(k, 0.66 + 0.34 * d * notch * 2); } return k; };
    const F0 = [], F1 = [], RB = [], BK = []; for (const u of us) {
      const x = x0 + L * u, z = cur * L * u * u + tip * L * u ** 6, y = arch * L * u * u, l = w0 * wd(u), r = w1 * wd(u) * sh(u), th = t * (1 - u * 0.75), rb = Math.min(t * 0.7, Math.max(l, r) * 0.5) * (1 - u * 0.9), h = hot, g = u ** 5 * 0.7 * hot;
      if (L2) { F0.push([x, y, z - l, h, -1], [x, y + th * 1.3, z, g, 0], [x, y, z + r, h, 1]); BK.push([x, y, z + r, h, 1], [x, y - th * 0.4, z, g, 0], [x, y, z - l, h, -1]); }
      else { F0.push([x, y, z - l, h, -1], [x, y + th * 0.7, z - l * mid, 0.3 * h + g * 0.6, -mid], [x, y + th * 0.95, z - rb, g, 0]); RB.push([x, y + th * 0.95, z - rb, g, 0], [x, y + th * 1.7, z, g, 0], [x, y + th * 0.95, z + rb, g, 0]); F1.push([x, y + th * 0.95, z + rb, g, 0], [x, y + th * 0.7, z + r * mid, 0.3 * h + g * 0.6, mid], [x, y, z + r, h, 1]); BK.push([x, y, z + r, h, 1], [x, y - th * 0.35, z, g, 0], [x, y, z - l, h, -1]); }
    }
    const cut3 = (l) => { const o = []; for (let i = 0; i < l.length; i += 3) o.push([l[i], l[i + 1], l[i + 2]]); return o; }, o = { a, b, mat, tf, us };
    this.strip(cut3(F0), { ...o, barb: 1 }); if (!L2) { this.strip(cut3(F1), { ...o, barb: 1 }); this.strip(cut3(RB), { ...o, a: rib, b: rib, mat: 'metal' }); } this.strip(cut3(BK), { ...o, barb: L2 ? 0 : 0.6 });
  }
  /** Khối thuôn dọc x: S = [[x, yc, nửa ngang, cao trên, cao dưới, hot?], ...] */
  loft(S, { n = 14, e = 2.3, ...o } = {}) {
    if (this.lite) n = Math.max(6, Math.round(n * 0.55)); const rows = S.map(([x, yc, w, hu, hd, h = 0]) => Array.from({ length: n + 1 }, (_, j) => { const a = j / n * TAU, c = Math.cos(a), s = Math.sin(a), q = (v) => Math.sign(v) * Math.abs(v) ** (2 / e); return [x, yc + q(s) * (s > 0 ? hu : hd), q(c) * w, h, 0]; }));
    this.strip(rows, { ...o, flip: !o.flip });
  }
  /** Vằn dán sát mặt một khối loft: chạy theo góc quanh thân từ a0 tới a1 (π/2 là lưng, 0 là bên +z), x0 chỗ bắt đầu dọc thân, lean độ xiên, w nửa bề rộng. */
  stripe(S, { a0, a1, x0, lean = 0, w = 0.06, e = 2.3, lift = 0.012, n = 6, tf = null, a = '#04080a', b = a, mat = 'metal' }) {
    const pt = (x, g) => { let i = 0; while (i < S.length - 2 && x > S[i + 1][0]) i++; const A = S[i], B = S[i + 1], f = cl((x - A[0]) / (B[0] - A[0] || 1)), m = (k) => A[k] + (B[k] - A[k]) * f, c = Math.cos(g), s = Math.sin(g), q = (v) => Math.sign(v) * Math.abs(v) ** (2 / e); return [x, m(1) + q(s) * ((s > 0 ? m(3) : m(4)) + lift), q(c) * (m(2) + lift), 0, 0]; }, rows = [];
    if (this.lite) n = Math.max(3, Math.round(n * 0.6)); for (let i = 0; i <= n; i++) { const u = i / n, g = a0 + (a1 - a0) * u, h = w * Math.sin(Math.PI * Math.min(1, 0.22 + u * 0.78)) ** 0.8 + 0.002, x = x0 + lean * u * u; rows.push([pt(x - h, g), pt(x, g), pt(x + h, g)]); } this.strip(rows, { a, b, mat, tf, flip: a1 < a0 });
  }
  /** Tấm giáp cong ôm một khối loft, cách mặt khối một khe: chạy theo góc a0 tới a1, w(u) nửa bề rộng (thắt về 0 là mũi nhọn). Chừa khe giữa hai tấm là thành vằn. */
  plate(S, { a0, a1, x0, lean = 0, w, lift = 0.03, bulge = 0.03, e = 2.3, n = 10, tf = null, hot = 0.7, ...o }) {
    const vs = this.lite ? [-1, -0.72, 0.72, 1] : [-1, -0.9, -0.84, -0.4, 0, 0.4, 0.84, 0.9, 1], rows = []; if (this.lite) n = Math.max(3, Math.round(n * 0.5));
    for (let i = 0; i <= n; i++) { const u = i / n, g = a0 + (a1 - a0) * u, h = Math.max(0.002, w(u)), x = x0 + lean * u; rows.push(vs.map((v) => { const k = Math.abs(v), l = k > 0.95 ? -0.03 : lift + bulge * (1 - v * v) - (k > 0.86 ? 0.35 * lift : 0), X = Math.max(S[0][0], Math.min(S[S.length - 1][0], x + v * h)); let q = 0; while (q < S.length - 2 && X > S[q + 1][0]) q++; const A = S[q], B = S[q + 1], f = cl((X - A[0]) / (B[0] - A[0] || 1)), m = (k2) => A[k2] + (B[k2] - A[k2]) * f, c = Math.cos(g), s = Math.sin(g), z = (t) => Math.sign(t) * Math.abs(t) ** (2 / e); return [x + v * h, m(1) + z(s) * ((s > 0 ? m(3) : m(4)) + l), z(c) * (m(2) + l), k > 0.95 ? hot : k > 0.86 ? hot * 0.5 : 0, v]; })); }
    this.strip(rows, { ...o, tf, flip: a1 < a0 });
  }
  /** Tấm giáp đa giác cạnh vát: pts là đường viền 3 chiều, N hướng ra ngoài, h độ dày, inset bề rộng mép vát. */
  facet(pts, { N, h = 0.03, inset = 0.16, dome = 0.3, skirt = 0.05, hot = 0.8, a, b = a, mat = 'gloss', tf = null }) {
    const n = pts.length, c = [0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k] / n, 0)), l = Math.hypot(...N); N = N.map((v) => v / l); let ar = 0; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], u = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], v = [q[0] - c[0], q[1] - c[1], q[2] - c[2]]; ar += (u[1] * v[2] - u[2] * v[1]) * N[0] + (u[2] * v[0] - u[0] * v[2]) * N[1] + (u[0] * v[1] - u[1] * v[0]) * N[2]; }
    const P = [...pts, pts[0]], ring = (t, y, H) => P.map((p) => [0, 1, 2].map((k) => p[k] + (c[k] - p[k]) * t + N[k] * y).concat(H, 0)), o = { mat, tf, flip: ar < 0 }; if (!this.lite) this.strip([ring(0, -skirt, hot), ring(0, 0, hot * 0.8)], { ...o, a }); this.strip([ring(0, 0, hot * 0.8), ring(inset, h, 0)], { ...o, a: b }); this.strip(this.lite ? [ring(inset, h, 0), ring(1, h * (1 + dome), 0)] : [ring(inset, h, 0), ring(0.55, h * (1 + dome * 0.7), 0), ring(1, h * (1 + dome), 0)], { ...o, a, b });
  }
  /** Nhận một khối có sẵn của kit.js (sừng, vuốt...). */
  geo(g, { a = '#888', b = a, mat = 'metal', tf = null, hot = 0, axis = 0, k = 1 } = {}) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, o = this.p.length / 3, I = g.index ? g.index.array : null; let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { lo = Math.min(lo, P[i * 3 + axis]); hi = Math.max(hi, P[i * 3 + axis]); }
    C.set(a); const c0 = [C.r * k, C.g * k, C.b * k]; C.set(b); const c1 = [C.r * k, C.g * k, C.b * k], z = tf ? tf([0, 0, 0]) : null;
    for (let i = 0; i < n; i++) { let p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], q = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]; const u = (p[axis] - lo) / (hi - lo || 1); if (tf) { p = tf(p); const w = tf(q); q = [w[0] - z[0], w[1] - z[1], w[2] - z[2]]; } const l = Math.hypot(...q) || 1; this._v(p, [q[0] / l, q[1] / l, q[2] / l], enc(mix(c0[0], c1[0], u)), enc(mix(c0[1], c1[1], u)), enc(mix(c0[2], c1[2], u)), MAT[mat], hot * u ** 3, u, 0, 0); }
    for (let i = 0; i < (I ? I.length : n); i += 3) { const x = I ? I[i] : i, y = I ? I[i + 1] : i + 1, w = I ? I[i + 2] : i + 2; tf && tf.det < 0 ? this.i.push(o + x, o + w, o + y) : this.i.push(o + x, o + y, o + w); }
  }
  /** Lưỡi lửa mọc từ mảnh đang mở: x chỗ gốc dọc theo mảnh, len dài, w rộng. mode 0 bám mảnh | 1 xoáy lửa quanh con quay | 2 quầng sáng sau lưng */
  flame(x, len, w, { mode = 0, seg = 6, ph = this.f.p.length * 0.137 % 1 } = {}) { const f = this.f, o = f.p.length / 3; if (this.lite) seg = Math.max(2, Math.round(seg * 0.6)); for (let i = 0; i <= seg; i++) for (const s of [-1, 1]) { f.p.push(i / seg, s, x); f.a.push(len, w, ph, mode); f.q.push(Math.max(0, this.cur)); } for (let i = 0; i < seg; i++) { const a = o + i * 2; f.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  done() {
    const g = new THREE.BufferGeometry(), A = (n, T, l, s, z) => g.setAttribute(n, new THREE.BufferAttribute(new T(l), s, z)); A('position', Float32Array, this.p, 3); A('normal', Int8Array, this.n, 4, true); A('aC', Uint8Array, this.c, 4, true); A('aH', Uint8Array, this.h, 4, true); A('aI', Uint16Array, this.q, 1, false); g.setIndex(new THREE.BufferAttribute(new (this.p.length / 3 < 65536 ? Uint16Array : Uint32Array)(this.i), 1));
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(this.f.p, 3)); f.setAttribute('aF', new THREE.Float32BufferAttribute(this.f.a, 4)); f.setAttribute('aI', new THREE.BufferAttribute(new Uint16Array(this.f.q), 1)); f.setIndex(this.f.i); return { body: g, flame: f, meta: this.meta, tris: this.i.length / 3, ftris: this.f.i.length / 3 };
  }
}
/** Phép đặt khối con vào mảnh: gốc o, trục x dọc theo d, mặt trên n (tự làm vuông), cỡ s, mz = -1 lật ngang. */
export function place(o, d, n, s = 1, mz = 1) {
  const l = Math.hypot(...d), X = d.map((v) => v / l), k = n[0] * X[0] + n[1] * X[1] + n[2] * X[2]; let Y = n.map((v, i) => v - X[i] * k); const m = Math.hypot(...Y) || 1; Y = Y.map((v) => v / m); const Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]];
  const f = (q) => { const r = [0, 1, 2].map((i) => o[i] + s * (X[i] * q[0] + Y[i] * q[1] + mz * Z[i] * q[2])); r[3] = q[3]; r[4] = q[4]; return r; }; f.det = mz; return f;
}

// ───── vật liệu
const FRAME = `uniform highp sampler2D uPz; attribute float aI; attribute vec4 aC, aH;
  vec3 bX, bN, bZ, bP; vec4 bE; float bS;
  void frame3(vec3 q, vec3 n, out vec3 P, out vec3 Nn){ int i=int(aI+.5); vec4 a=texelFetch(uPz,ivec2(0,i),0), b=texelFetch(uPz,ivec2(1,i),0), c=texelFetch(uPz,ivec2(2,i),0); bE=texelFetch(uPz,ivec2(3,i),0); bX=b.xyz; bN=c.xyz; bZ=cross(bX,bN); bS=a.w; bE.x=c.w;
    q.yz*=1.+bE.z*max(0.,.3-q.x); float sl=b.w*q.x; q.y+=.5*sl*q.x; n=vec3(n.x-sl*n.y,n.y+sl*n.x,n.z); P=a.xyz+(bX*q.x+bN*q.y+bZ*q.z)*a.w; Nn=bX*n.x+bN*n.y+bZ*n.z; }`;
const FIRE = `uniform vec3 uC0, uC1, uC2; uniform sampler2D uN; uniform float uT;
  vec3 fire(float t){ t=max(t,0.); return uC0*t*1.1+uC1*t*t*1.5+uC2*max(0.,t-.85)*2.2; }`;
const V3 = (h, k = 1) => { const c = new THREE.Color(h); return new THREE.Vector3(c.r * k, c.g * k, c.b * k); };
/** e: { c0, c1, c2 } ba nấc lửa của hệ. */
function solidMat(tex, e, lite, rig) {
  const U = { uPz: { value: tex }, uN: { value: noiseTexture() }, uT: { value: 0 }, uC0: { value: V3(e.c0) }, uC1: { value: V3(e.c1, 1.6) }, uC2: { value: V3(e.c2, 1.6) } };
  if (lite) {
    const m = new THREE.ShaderMaterial({ uniforms: { ...rig.u, ...U }, toneMapped: false, vertexShader: `attribute vec3 dummy; ${FRAME} varying vec3 vD, vS; varying vec2 vE; varying vec4 vH; varying vec3 vB; ${LIGHT}
      void main(){ vec3 P,N; frame3(position,normal,P,N); N=normalize(N); vec3 V=normalize(cameraPosition-P), c=aC.rgb*aC.rgb*4.; float m=floor(aC.a*255.+.5), f=1.-max(dot(N,V),0.); f*=f; f*=f; vec3 L=lit(P,N);
        if(m<.5){ vD=c*L*.22; vS=c*1.05+f*.22; } else if(m<1.5){ vD=c*L*.5; vS=c*.72+.05+f*.3; } else if(m<2.5){ vD=c*L*.6; vS=c*.38+.02; } else { vD=c*1.6; vS=vec3(0.); }
        vH=aH; vB=vec3(bE.x,bE.y,f*bE.y*.35); vE=euv(reflect(-V,N),m>.5&&m<1.5?1.:0.); gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); }`,
      fragmentShader: `varying vec3 vD, vS; varying vec2 vE; varying vec4 vH; varying vec3 vB; uniform sampler2D uEnv; ${TONE} ${FIRE} void main(){ vec3 e=texture2D(uEnv,vE).rgb; float n=texture2D(uN,vec2(vH.y*.8-uT*.5,vH.z*.4+vH.y*.3)).r; float h=vH.x*vH.x; h*=h*vH.x; h*=1.9; float bv=abs(vH.z*2.-1.), rb=smoothstep(.16,.03,bv)*vH.w; gl_FragColor=vec4(tone((vD+e*e*16.*vS)*(.72+.9*rb)+fire(h*(vB.y+vB.x*.8)*(.55+.8*n)+vB.x*(.16+.42*n)+vB.z*.35)),1.); }` });
    m.vertexShader = m.vertexShader.replace('attribute vec3 dummy; ', ''); m.name = 'beast-lite'; m.userData.U = U; return m;
  }
  const m = new THREE.MeshStandardMaterial({ metalness: 0.94, roughness: 0.24, envMapIntensity: 1.5 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${FRAME}\nvarying vec4 vCm, vH; varying vec3 vB;`).replace('#include <beginnormal_vertex>', 'vec3 b3P, objectNormal; frame3(position,normal,b3P,objectNormal); vCm=vec4(aC.rgb*aC.rgb*4.,floor(aC.a*255.+.5)); vH=aH; vB=bE.xyz;').replace('#include <begin_vertex>', 'vec3 transformed=b3P;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vCm, vH; varying vec3 vB; ${FIRE}`)
      .replace('#include <color_fragment>', `float bv=vH.z*2.-1., bl=abs(fract(vH.y*30.-abs(bv)*3.4)*2.-1.), bw=fwidth(vH.y*30.)*1.2, bb=vH.w*smoothstep(.5,.95,bl)*(1.-smoothstep(.25,.7,bw)); diffuseColor.rgb=vCm.rgb*(1.-.36*bb*(1.-vH.x));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness+(vCm.a<.5?.05:0.)+(vCm.a>1.5?.25:0.)+bb*.22;')
      .replace('#include <emissivemap_fragment>', `{ float n=texture2D(uN,vec2(vH.y*.8-uT*.5,bv*.2+vH.y*.3)).r, h=vH.x*vH.x, rf=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.); totalEmissiveRadiance+=fire(h*h*(vB.y+vB.x*.8)*(.5+.9*n)+vB.x*(.16+.42*n)+rf*vB.y*.1); if(vCm.a>2.5){ totalEmissiveRadiance+=vCm.rgb*2.; diffuseColor.rgb*=0.; } }`);
  };
  m.customProgramCacheKey = () => 'beast3d'; m.name = 'beast'; m.userData.U = U; return m;
}
function flameMat(tex, e) {
  return new THREE.ShaderMaterial({ ...PM, side: THREE.DoubleSide, uniforms: { uPz: { value: tex }, uN: { value: noiseTexture() }, uT: { value: 0 }, uW: { value: new THREE.Vector3(0, 1, 0) }, uTip: { value: new THREE.Vector4() }, uMid: { value: new THREE.Vector4() }, uSw: { value: 0 }, uHk: { value: 0 }, uHa: { value: new THREE.Vector2(0.11, 0.03) }, uC0: { value: V3(e.c0) }, uC1: { value: V3(e.c1, 1.6) }, uC2: { value: V3(e.c2, 1.6) } },
    vertexShader: `uniform highp sampler2D uPz; uniform float uT, uSw, uHk; uniform vec3 uW; uniform vec4 uTip, uMid; attribute float aI; attribute vec4 aF; varying vec4 vU;
      void main(){ float s=position.x, e=position.y, ph=aF.z*6.2832; vec3 P; vU=vec4(s,e,aF.z,1.);
        if(aF.w<.5){ int i=int(aI+.5); vec4 a=texelFetch(uPz,ivec2(0,i),0), b=texelFetch(uPz,ivec2(1,i),0), d=texelFetch(uPz,ivec2(3,i),0), c=texelFetch(uPz,ivec2(2,i),0); float k=a.w*d.w; vU.w=min(1.,k*1.4); vec3 o=a.xyz+(b.xyz*position.z+c.xyz*.5*b.w*position.z*position.z)*a.w; vec3 dir=normalize(b.xyz*(1.-s*.5)+uW*(.35+s*.9)); float L=aF.x*k; P=o+dir*L*s; vec3 sd=normalize(cross(dir,cameraPosition-P)+1e-4); P+=sd*(e*aF.y*k*(1.-.35*s)+sin(s*5.-uT*9.+ph)*.13*s*L); }
        else if(aF.w<1.5){ float an=ph+s*4.4-uT*7., r=mix(1.35,.35,s)*uTip.w*(1.+.2*sin(uT*5.+ph)); vec3 q=vec3(cos(an)*r,position.z+s*aF.x*uTip.w,sin(an)*r); P=uTip.xyz+q; P.y+=e*aF.y*uTip.w*(.5+s*.5); vU.w=uSw*sin(3.1416*min(1.,s*1.05))*smoothstep(.05,.6,abs(dot(vec3(cos(an),0.,sin(an)),normalize(cameraPosition-P)))); }
        else { vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); P=uMid.xyz+(rt*e+up*(s*2.-1.))*aF.x*uMid.w-normalize(cameraPosition-uMid.xyz)*.5; vU=vec4(s*2.-1.,e,-1.,uHk); }
        gl_Position=vU.w<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(P,1.); }`,
    fragmentShader: `varying vec4 vU; uniform vec2 uHa; ${FIRE} void main(){ vec3 c; float a;
      if(vU.z<-.5){ float r=length(vU.xy); a=max(0.,1.-r*r); a=pow(a,mix(3.,7.,step(.3,uHa.y)))*vU.w*uHa.x; c=mix(uC0*.8,uC1*.7,uHa.y)+uC1*uHa.y*a; gl_FragColor=vec4(c*a,a*.1); }
      else { float s=vU.x, e=abs(vU.y); float n=texture2D(uN,vec2(vU.y*.22+vU.z*3.7,s*.55-uT*1.25+vU.z)).r, n2=texture2D(uN,vec2(vU.y*.4+vU.z*1.7,s*1.1-uT*2.1)).g; float q=1.-e*e; float d=q*(1.-s*.55)-s*s*.45+((n-.5)*.95+(n2-.5)*.35)*sqrt(q)-.22-.7*(1.-smoothstep(0.,.16,s)); a=smoothstep(.0,.16,d)*vU.w; float t=d*1.5+.12; c=fire(t)*.8; gl_FragColor=vec4(c*a,a*.45); }
      if(max(gl_FragColor.r,gl_FragColor.a)<.002) discard; ${OUT} }` });
}

// ───── một con: ghép, bay về, ghi ảnh số
const DEFS = { 'chu-tuoc': () => import('./beast3d-chu-tuoc.js'), 'thanh-long': () => import('./beast3d-thanh-long.js'), 'bach-ho': () => import('./beast3d-bach-ho.js'), 'huyen-vu': () => import('./beast3d-huyen-vu.js'), 'cuu-vi-ho': () => import('./beast3d-cuu-vi-ho.js') };
export const has3d = (id) => id in DEFS;
const FORGED = new Map();
/** Nhịp nghỉ giữa các bước rèn: hết 6 mili giây thì đợi khung sau (nhiều bước ngắn liền nhau vẫn dồn được vào một khung nếu chỉ nhường bằng setTimeout). */
const pace = () => { let t = performance.now(); return async () => { if (gate.rush || performance.now() - t < piece(6)) return; await frame(); t = performance.now(); }; };
/** Rèn hình khối một lần rồi giữ dùng chung (hai bên cùng một linh thú, trận sau); bậc nhẹ giữ suốt phiên. */
async function forge(id, lite) {
  const key = id + (lite ? '|n' : ''); let o = FORGED.get(key); if (!o) { const def = (await DEFS[id]()).default; if ((o = FORGED.get(key))) return o; if (def.forge) { const g = await def.forge(lite, pace()); if ((o = FORGED.get(key))) return o; o = { def, ...g, refs: 0 }; } /* nặn hồn tốn cả giây: chia nhịp cho khỏi khựng, giữ khối suốt phiên, chỉ trả bộ nhớ card */ else { const F = new Forge(lite); def.build(F); o = { def, ...F.done(), refs: 0 }; } FORGED.set(key, o); } return o;
}
export const warmForge = (id, lite) => (has3d(id) ? forge(id, lite).catch(() => {}) : null);
export async function makeBeast(id, o) { const g = await forge(id, o.lite); return g.def.make ? g.def.make(id, g, o) : new Beast3D(id, g, o); }
/** Mẫu một tam giác để dịch shader từ màn chính (bậc nhẹ). */
export function warmMesh(g) { const F = new Forge(true), t = new THREE.DataTexture(new Float32Array(16), 4, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; F.piece({}); F.blade({ L: 1, a: '#888', b: '#888', seg: 2 }); F.flame(0, 1, 1); const o = F.done(), e = { c0: '#f00', c1: '#f00', c2: '#f00' }; for (const m of [new THREE.Mesh(o.body, solidMat(t, e, true, { u: {} })), new THREE.Mesh(o.flame, flameMat(t, e))]) { m.frustumCulled = false; g.add(m); } }

export class Beast3D {
  constructor(id, o, { lite = false, rig = null } = {}) {
    this.id = id; this.o = o; o.refs++; this.def = o.def; this.lite = lite; const n = this.n = o.meta.length; this.meta = o.meta;
    this.D = new Float32Array(n * 16); this.tex = new THREE.DataTexture(this.D, 4, n, THREE.RGBAFormat, THREE.FloatType); this.tex.minFilter = this.tex.magFilter = THREE.NearestFilter; this.tex.generateMipmaps = false; this.tex.needsUpdate = true;
    const F = (k) => new Float32Array(n * k); this.P = F(3); this.X = F(3); this.N = F(3); this.S = F(1); this.B = F(1); this.H = F(1); this.F = F(1); this.L = F(1); this.lk = F(1).fill(-9); this.on = new Uint8Array(n);
    this.group = new THREE.Group(); this.mat = solidMat(this.tex, o.def.fire, lite, rig); this.fmat = flameMat(this.tex, o.def.fire); this.body = new THREE.Mesh(o.body, this.mat); this.flame = new THREE.Mesh(o.flame, this.fmat); this.body.renderOrder = 1; this.flame.renderOrder = 15;
    if (lite) this.fmat.uniforms.uHa.value.set(0.36, 0.6); /* bậc nhẹ không có bloom: một quầng sau lưng giả làm ánh hắt */ for (const m of [this.body, this.flame]) { m.frustumCulled = false; m.visible = false; m.matrixAutoUpdate = false; this.group.add(m); }
    // số riêng của từng mảnh: góc rời con quay, bán kính, tầng, độ xoắn đường bay
    let s = 7; const r = () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0) >>> 8 & 0xffff) / 65536; this.rn = Float32Array.from({ length: n * 4 }, r);
    this.root = Float32Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1); this.at = new THREE.Vector3(); this.k = 1; this.st = o.def.state(); this.burn = 1; this.flash = 0; this.fl = 1; this.last = new THREE.Vector3(); this.opened = null;
  }
  show() { this.body.visible = this.flame.visible = true; this.lk.fill(-9); this.on.fill(0); }
  hide() { this.body.visible = this.flame.visible = false; this.open(null, 0); }
  /** Tách tầng con quay của mình để mảnh bay ra từ khe; nâng lên cho tầng dưới khỏi chìm vào sân. Bậc nhẹ bỏ qua (bản rời của nó chưa dựng). */
  open(top, k) { const m = top?.model; if (this.opened && (this.opened !== m || k < 0.002)) { this.opened.explode(0); this.opened = null; } if (!m?.explode || m.lite || k < 0.002) return; if (!this.opened) this.y0 = top.group.position.y; this.opened = m; m.explode(k); top.group.position.y = this.y0 + 0.9 * k; }
  get visible() { return this.body.visible; }
  /** Hướng gốc: psi quay quanh trục đứng, phi ngẩng (+) hay chúi (-), rho nghiêng cánh. Cột: x trái, y lên, z tới. */
  turn(psi, phi, rho) { const cy = Math.cos(psi), sy = Math.sin(psi), cp = Math.cos(phi), sp = Math.sin(phi), cr = Math.cos(rho), sr = Math.sin(rho), R = this.root; const fx = sy * cp, fy = sp, fz = cy * cp, lx = cy, lz = -sy, ux = -sy * sp, uy = cp, uz = -cy * sp; R[0] = lx * cr + ux * sr; R[1] = uy * sr; R[2] = lz * cr + uz * sr; R[3] = ux * cr - lx * sr; R[4] = uy * cr; R[5] = uz * cr - lz * sr; R[6] = fx; R[7] = fy; R[8] = fz; }
  /** Ghi khung nghỉ một mảnh, tính theo hệ gốc của con thú. */
  set(i, px, py, pz, xx, xy, xz, nx, ny, nz, s = 1, bend = 0) { const l = 1 / (Math.sqrt(xx * xx + xy * xy + xz * xz) || 1); xx *= l; xy *= l; xz *= l; const d = nx * xx + ny * xy + nz * xz; nx -= d * xx; ny -= d * xy; nz -= d * xz; const m = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1), a = i * 3, P = this.P, X = this.X, N = this.N; P[a] = px; P[a + 1] = py; P[a + 2] = pz; X[a] = xx; X[a + 1] = xy; X[a + 2] = xz; N[a] = nx * m; N[a + 1] = ny * m; N[a + 2] = nz * m; this.S[i] = s; this.B[i] = bend; }
  /** Điểm trong hệ con thú ra thế giới. */
  world(x, y, z, out) { const R = this.root, k = this.k, o = this.at; return out.set(o.x + (R[0] * x + R[3] * y + R[6] * z) * k, o.y + (R[1] * x + R[4] * y + R[7] * z) * k, o.z + (R[2] * x + R[5] * y + R[8] * z) * k); }
  /** Trộn khung nghỉ với đường bay rồi ghi ảnh số. now giờ fx; T0, span, dur: lắp ráp; back: giờ bắt đầu tan về (hoặc 0); top: vị trí con quay của mình; om: góc quay của nó. */
  write(now, { T0, Tp = T0, mid = this.at, span, dur, back = 0, bspan = 0.4, bdur = 0.34, top, spin, hold = false }) {
    const { n, meta, P, X, N, S, B, H, F, D, rn, lk, on, root: R, k: K, at: o } = this; let lit = 0;
    for (let i = 0; i < n; i++) {
      const a = i * 3, d = i * 16, m = meta[i], ord = m.ord, x = P[a], y = P[a + 1], z = P[a + 2]; let e, h = 0, sc = S[i], out = 0;
      if (m.own && sc <= 0) { D[d + 3] = 0; D[d + 15] = 0; continue; } // mảnh tự lo đường ra (thân rồng, rắn): cỡ 0 là chưa lộ
      if (back && now > back && !(hold && m.stay)) { const q = (now - back - (1 - ord) * bspan) / bdur; out = q <= 0 ? 0 : q >= 1 ? 1 : q; e = 1 - out * out * (1.6 - 0.6 * out); if (out >= 1) sc = 0; if (out > 0) h = 0.5 * Math.sin(Math.PI * out); }
      else if (m.own) e = 1; else { const q = m.pre ? (now - Tp - ord * 0.12) / 0.2 : (now - T0 - ord * span) / dur; if (q <= 0) { D[d + 3] = 0; D[d + 15] = 0; continue; } if (q >= 1) { e = 1; if (!on[i]) { on[i] = 1; lk[i] = now; lit++; this.last.set(P[a], P[a + 1], P[a + 2]); } } else { const w = 1 - q; e = 1 - w * w; h = 0.16 * w; } }
      let px = o.x + (R[0] * x + R[3] * y + R[6] * z) * K, py = o.y + (R[1] * x + R[4] * y + R[7] * z) * K, pz = o.z + (R[2] * x + R[5] * y + R[8] * z) * K, xx = R[0] * X[a] + R[3] * X[a + 1] + R[6] * X[a + 2], xy = R[1] * X[a] + R[4] * X[a + 1] + R[7] * X[a + 2], xz = R[2] * X[a] + R[5] * X[a + 1] + R[8] * X[a + 2], nx = R[0] * N[a] + R[3] * N[a + 1] + R[6] * N[a + 2], ny = R[1] * N[a] + R[4] * N[a + 1] + R[7] * N[a + 2], nz = R[2] * N[a] + R[5] * N[a + 1] + R[8] * N[a + 2];
      if (e < 0.9999) { // đường bay: rời tầng của con quay theo tiếp tuyến, xoắn lên quanh thân rồi khớp vào
        const f = 1 - e, a0 = rn[i * 4] * TAU + spin * 0.6 + e * (m.ring ? 0.5 : 3.6), r0 = m.ring ? 0.02 : 0.95 + rn[i * 4 + 1] * 0.45, bul = Math.sin(Math.PI * e) * (m.ring ? 0.12 : 1.1 + rn[i * 4 + 2]) * K, ca = Math.cos(a0), sa = Math.sin(a0), q0 = top.x + ca * r0, q1 = top.y - 0.35 + rn[i * 4 + 3] * 0.5, q2 = top.z + sa * r0, E = e * e * (3 - 2 * e);
        px = q0 + (px - q0) * E + ca * bul; py = q1 + (py - q1) * (m.ring ? e : E) + bul * 0.25; pz = q2 + (pz - q2) * E + sa * bul;
        const g = Math.min(1, e * e * 1.25), tx = m.ring ? 0 : -sa * 0.9 + ca * 0.35, ty = m.ring ? 1 : 0.55, tz = m.ring ? 0 : ca * 0.9 + sa * 0.35, w = f * f * (m.ring ? 9 : 5 + rn[i * 4 + 1] * 9), cw = Math.cos(w), sw = Math.sin(w); xx = tx + (xx - tx) * g; xy = ty + (xy - ty) * g; xz = tz + (xz - tz) * g; const l = 1 / (Math.sqrt(xx * xx + xy * xy + xz * xz) || 1); xx *= l; xy *= l; xz *= l;
        const dt = nx * xx + ny * xy + nz * xz; nx -= dt * xx; ny -= dt * xy; nz -= dt * xz; const l2 = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l2; ny *= l2; nz *= l2; const bx = xy * nz - xz * ny, by = xz * nx - xx * nz, bz = xx * ny - xy * nx; nx = nx * cw + bx * sw; ny = ny * cw + by * sw; nz = nz * cw + bz * sw; sc *= 0.24 + 0.76 * E;
      } else { const g = now - lk[i]; if (g < 0.5) { const kq = Math.exp(-g * 13); h = 0.62 * kq; const jolt = Math.exp(-g * 16) * Math.sin(g * 60) * 0.05 * K; px += nx * jolt; py += ny * jolt; pz += nz * jolt; sc *= 1 + 0.2 * Math.exp(-g * 14); } }
      D[d] = px; D[d + 1] = py; D[d + 2] = pz; D[d + 3] = sc * K; D[d + 4] = xx; D[d + 5] = xy; D[d + 6] = xz; D[d + 7] = B[i]; D[d + 8] = nx; D[d + 9] = ny; D[d + 10] = nz; D[d + 11] = h + H[i] + this.flash; D[d + 13] = this.burn; D[d + 14] = this.L[i]; D[d + 15] = this.fl * (e < 1 ? e * e : 1) * (0.6 + 0.4 * F[i]);
    }
    this.tex.needsUpdate = true; const u = this.mat.userData.U, v = this.fmat.uniforms; u.uT.value = v.uT.value = now; v.uMid.value.set(mid.x, mid.y + 0.6 * K, mid.z, K); this.lit = lit; return lit;
  }
  /** Máy quay lúc đánh: def.cam đặt đích nhìn vào g. */
  frame(bf, U, g, foe) { this.def.cam(this, bf, U, g, foe); }
  play(bf, U, now, dt, emit, k) { return this.def.play(this, bf, U, now, dt, emit, k); }
  dispose() { this.tex.dispose(); this.mat.dispose(); this.fmat.dispose(); this.group.removeFromParent(); if (--this.o.refs <= 0 && !this.lite) { this.o.body.dispose(); this.o.flame.dispose(); for (const [k, v] of FORGED) if (v === this.o) FORGED.delete(k); } }
}
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const GP = { x: 0, y: 0, z: 0 };
/** Lửa của thân hắt lên lòng bát, ghi thẳng vào một ô đèn của sân (ngoài sáu đèn chớp của fx) nên cháy liền chứ không nhấp nháy, và không chói ngược lên chính nó. c: { r, g, b } */
export const glow = (A, c, i, x, z, r, k) => { GP.x = x; GP.y = floorY(x, z) + 1.4; GP.z = z; A?.setLight?.(i, GP, c, r, k); };
export { cl, sm, mix, floorY, TAU };
