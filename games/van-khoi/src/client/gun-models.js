// M8 procedural guns and attachments (no model or texture files). Every part is built from chamfered boxes, lathes and lofted
// plates into vertex-coloured BufferGeometries, one geometry per material (blued steel, brass, lacquered wood, dark rubber/leather,
// glass) and per moving part (body, slide/bolt/pump, magazine, round), so a gun is 6-10 draw calls in the view model. Detail is
// faked the way shipped procedural FPS guns do it: per-vertex tone noise, bright wear on the chamfers, many small parts (rails,
// screws, serrations, checkering, brass inlays). Identity: blued steel, brass fittings and red/black lacquer of the Xích Thạch
// gunsmiths; the launcher is a bamboo tube with a carved dragon's head.
// Frame (bore frame): the barrel along -z (forward) at x = 0, y = 0; +y up; metres. `pts` names the anchors the view model uses.
// Node-safe: no DOM or WebGL needed to build (tests count triangles and check anchors).
import * as THREE from '../../vendor/three.module.min.js?v=20261214c';

const hex = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const hsh = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
export const MATS = ['steel', 'brass', 'wood', 'dark', 'glass', 'glow'];

// one geometry under construction
class MB {
  constructor() { this.p = []; this.c = []; this.i = []; }
  v(x, y, z, c) { this.p.push(x, y, z); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  triOut(a, b, c, f) {
    const p = this.p, ax = p[b * 3] - p[a * 3], ay = p[b * 3 + 1] - p[a * 3 + 1], az = p[b * 3 + 2] - p[a * 3 + 2], bx = p[c * 3] - p[a * 3], by = p[c * 3 + 1] - p[a * 3 + 1], bz = p[c * 3 + 2] - p[a * 3 + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, mx = (p[a * 3] + p[b * 3] + p[c * 3]) / 3 - f[0], my = (p[a * 3 + 1] + p[b * 3 + 1] + p[c * 3 + 1]) / 3 - f[1], mz = (p[a * 3 + 2] + p[b * 3 + 2] + p[c * 3 + 2]) / 3 - f[2];
    if (nx * mx + ny * my + nz * mz >= 0) this.tri(a, b, c); else this.tri(a, c, b);
  }
  get empty() { return this.i.length === 0; }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}

// A kit: the builders of one gun, keyed part → material. A transform stack lets a sub-assembly (a raked grip, a tilted panel) be
// built in its own frame: `at(pos, rx, ry, rz, fn)`.
class Kit {
  constructor() { this.parts = {}; this.part = 'body'; this.m = new THREE.Matrix4(); this.stack = []; this._v = new THREE.Vector3(); }
  b(mat) { const P = this.parts[this.part] ||= {}; return P[mat] ||= new MB(); }
  at(pos, rx, ry, rz, fn) {
    this.stack.push(this.m.clone()); const t = new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));
    this.m.multiply(t); fn(); this.m.copy(this.stack.pop());
  }
  in(part, fn) { const o = this.part; this.part = part; fn(); this.part = o; }
  // a vertex through the current transform, with tone noise (wear > 0 lightens chamfer vertices)
  vert(b, x, y, z, col, edge, wear) {
    const v = this._v.set(x, y, z).applyMatrix4(this.m), n = 0.9 + 0.2 * hsh(Math.round(v.x * 160), Math.round(v.y * 160), Math.round(v.z * 160));
    // chamfers catch the light: a bright worn line on every edge (what makes the parts read apart at first-person scale), with
    // bright specks where the hash says the finish is rubbed through (Saltline's edge wear)
    const hh = hsh(v.x * 900, v.y * 900, v.z * 900), w = edge ? 1 + wear * (1.25 + 1.1 * hh + (hh > 0.82 ? 1.6 : 0)) : 1;
    return b.v(v.x, v.y, v.z, mul(col, n * w));
  }
  cen(x, y, z) { const v = new THREE.Vector3(x, y, z).applyMatrix4(this.m); return [v.x, v.y, v.z]; }
  // chamfered box: lo..hi, chamfer e (metres), colour, wear of the chamfers. 6 faces + 12 bevels + 8 corners, own vertices per face.
  box(mat, lo, hi, col, e = 0.0015, wear = 0.35) {
    const b = this.b(mat), c = this.cen((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
    e = Math.min(e, (hi[0] - lo[0]) * 0.45, (hi[1] - lo[1]) * 0.45, (hi[2] - lo[2]) * 0.45);
    const P = (sx, sy, sz, ax) => [sx ? hi[0] - (ax !== 0) * e : lo[0] + (ax !== 0) * e, sy ? hi[1] - (ax !== 1) * e : lo[1] + (ax !== 1) * e, sz ? hi[2] - (ax !== 2) * e : lo[2] + (ax !== 2) * e];
    // point of corner (sx,sy,sz) that lies on the face of axis `ax` (x 0, y 1, z 2): inset on the other two axes
    const C = (sx, sy, sz, ax) => { const q = [sx ? hi[0] : lo[0], sy ? hi[1] : lo[1], sz ? hi[2] : lo[2]]; for (let k = 0; k < 3; k++) if (k !== ax) q[k] += ([sx, sy, sz][k] ? -e : e); return q; };
    // a baked top-light gradient on parts taller than 8 mm (the lower edge of a receiver side in its own shade, the top catching the
    // sky): big flat faces get a value ramp instead of one flat tone
    const hy = hi[1] - lo[1], gk = hy > 0.008 ? Math.min(0.42, hy * 6) : 0, cg = q => gk ? mul(col, 1 - gk * 0.6 + gk * (q[1] - lo[1]) / hy) : col;
    const quad = (pts, edge) => { const ids = pts.map(q => this.vert(b, q[0], q[1], q[2], cg(q), edge, wear)); b.triOut(ids[0], ids[1], ids[2], c); b.triOut(ids[0], ids[2], ids[3], c); };
    for (let ax = 0; ax < 3; ax++) for (const s of [0, 1]) {   // faces
      const o = [(ax + 1) % 3, (ax + 2) % 3], pts = [];
      for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const k = [0, 0, 0]; k[ax] = s; k[o[0]] = u; k[o[1]] = w; pts.push(C(k[0], k[1], k[2], ax)); }
      quad(pts, false);
    }
    for (let ax = 0; ax < 3; ax++) for (const s1 of [0, 1]) for (const s2 of [0, 1]) {   // bevels along axis ax
      const o = [(ax + 1) % 3, (ax + 2) % 3], pts = [];
      for (const [t, f] of [[0, o[0]], [0, o[1]], [1, o[1]], [1, o[0]]]) { const k = [0, 0, 0]; k[ax] = t; k[o[0]] = s1; k[o[1]] = s2; pts.push(C(k[0], k[1], k[2], f)); }
      quad(pts, true);
    }
    for (let k = 0; k < 8; k++) { const s = [k & 1, (k >> 1) & 1, (k >> 2) & 1], ids = [0, 1, 2].map(ax => { const q = C(s[0], s[1], s[2], ax); return this.vert(b, q[0], q[1], q[2], cg(q), true, wear); }); b.triOut(ids[0], ids[1], ids[2], c); }
    void P;
  }
  // lathe along z at (cx, cy): profile [[r, z], ...] (z increasing), `sides` around; caps when the end radius > 0
  lathe(mat, prof, cx, cy, col, sides = 12, wear = 0.3, colFn) {
    const b = this.b(mat), c = this.cen(cx, cy, (prof[0][1] + prof[prof.length - 1][1]) / 2), rings = [];
    prof.forEach(([r, z], i) => { const ring = []; for (let k = 0; k < sides; k++) { const a = (k + 0.5) / sides * Math.PI * 2; ring.push(this.vert(b, cx + Math.cos(a) * r, cy + Math.sin(a) * r, z, colFn ? colFn(i, k, z) : col, i > 0 && i < prof.length - 1 && Math.abs(prof[i - 1][0] - r) > 1e-4, wear)); } rings.push(ring); });
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sides; k++) { const a = rings[i][k], bb = rings[i][(k + 1) % sides], d = rings[i + 1][k], e = rings[i + 1][(k + 1) % sides]; const ci = this.cen(cx, cy, (prof[i][1] + prof[i + 1][1]) / 2); b.triOut(a, bb, d, ci); b.triOut(bb, e, d, ci); }
    for (const end of [0, rings.length - 1]) if (prof[end][0] > 1e-4) { const z = prof[end][1], m = this.vert(b, cx, cy, z, colFn ? colFn(end, 0, z) : col, false, 0), cc = this.cen(cx, cy, z + (end ? -1 : 1) * 0.01); for (let k = 0; k < sides; k++) b.triOut(m, rings[end][k], rings[end][(k + 1) % sides], cc); }
    void c;
  }
  cyl(mat, cx, cy, z0, z1, r, col, sides = 12, wear = 0.3) { this.lathe(mat, [[r, z0], [r, z1]], cx, cy, col, sides, wear); }
  // a plate in the (z, y) side plane from a convex/concave outline, extruded x0..x1 with a chamfer e
  side(mat, pts, x0, x1, col, e = 0.002, wear = 0.3) {
    const b = this.b(mat), N = pts.length; let cz = 0, cy = 0; for (const p of pts) { cz += p[0] / N; cy += p[1] / N; }
    const c = this.cen((x0 + x1) / 2, cy, cz), shrink = (p, k) => [cz + (p[0] - cz) * k, cy + (p[1] - cy) * k];
    // outer rim at full outline (x0+e..x1-e), faces at a slightly shrunk outline: reads as a chamfer
    const span = Math.max(1e-3, Math.max(...pts.map(p => Math.hypot(p[0] - cz, p[1] - cy)))), k = Math.max(0.5, 1 - e / span);
    const y0 = Math.min(...pts.map(p => p[1])), hy = Math.max(...pts.map(p => p[1])) - y0, gk = Math.min(0.36, hy * 3), cg = y => mul(col, 1 - gk * 0.6 + gk * (y - y0) / Math.max(1e-4, hy));
    const ring = (x, kk, edge) => pts.map(p => { const q = shrink(p, kk); return this.vert(b, x, q[1], q[0], cg(q[1]), edge, wear); });
    const A0 = ring(x0, k, false), A1 = ring(x0 + e, 1, true), B1 = ring(x1 - e, 1, true), B0 = ring(x1, k, false);
    const ca = this.vert(b, x0, cy, cz, cg(cy), false, 0), cb = this.vert(b, x1, cy, cz, cg(cy), false, 0);
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      b.triOut(ca, A0[i], A0[j], this.cen(x0 + 0.01, cy, cz)); b.triOut(cb, B0[i], B0[j], this.cen(x1 - 0.01, cy, cz));
      for (const [P, Q] of [[A0, A1], [A1, B1], [B1, B0]]) { const m = this.cen((x0 + x1) / 2, cy, cz); b.triOut(P[i], P[j], Q[i], m); b.triOut(P[j], Q[j], Q[i], m); }
    }
    void c;
  }
  // a tube along a polyline of points (x, y, z) with radius r (trigger guards, sling loops, bands)
  tube(mat, path, r, col, sides = 6, wear = 0.3) {
    const b = this.b(mat), rings = [];
    for (let i = 0; i < path.length; i++) {
      const p = path[i], a = path[Math.max(0, i - 1)], q = path[Math.min(path.length - 1, i + 1)], t = new THREE.Vector3(q[0] - a[0], q[1] - a[1], q[2] - a[2]).normalize();
      const up = Math.abs(t.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), u = new THREE.Vector3().crossVectors(t, up).normalize(), w = new THREE.Vector3().crossVectors(t, u);
      const ring = []; for (let k = 0; k < sides; k++) { const an = k / sides * Math.PI * 2, x = p[0] + (u.x * Math.cos(an) + w.x * Math.sin(an)) * r, y = p[1] + (u.y * Math.cos(an) + w.y * Math.sin(an)) * r, z = p[2] + (u.z * Math.cos(an) + w.z * Math.sin(an)) * r; ring.push(this.vert(b, x, y, z, col, k % 2 === 0, wear)); } rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) { const m = this.cen(...path[i].map((v, k) => (v + path[i + 1][k]) / 2)); for (let k = 0; k < sides; k++) { const a = rings[i][k], bb = rings[i][(k + 1) % sides], d = rings[i + 1][k], e = rings[i + 1][(k + 1) % sides]; b.triOut(a, bb, d, m); b.triOut(bb, e, d, m); } }
  }
  build() {
    const out = {};
    for (const p in this.parts) { out[p] = {}; for (const m in this.parts[p]) if (!this.parts[p][m].empty) out[p][m] = this.parts[p][m].geometry(); }
    return out;
  }
}

// ---- palette (linear-ish sRGB as THREE.Color reads hex) ----------------------------------------------------------------------------
// values: the receivers are a mid parkerized grey, the blued parts a deep blue-black a step darker, bright steel for the small
// hardware, so a gun reads as several materials and parts, not one dark slab (builder review of M8: "flat black slabs")
const STEEL = hex(0x4a5058), STEEL_HI = hex(0x9aa4ae), BLUED = hex(0x2a3240), BRASS = hex(0xd4a84a), BRASS_D = hex(0x9a7430);
const LAC_RED = hex(0x8e2a1a), LAC_RED_HI = hex(0xb4442a), LAC_BLACK = hex(0x2a1c16), WOOD = hex(0x8a5630), WOOD_D = hex(0x5e3a20), DARK = hex(0x221f1c), LEATHER = hex(0x4a3020);
const BAMBOO = hex(0x958236), BAMBOO_D = hex(0x5e4f1e), ROPE = hex(0x4a3020), RED_SHELL = hex(0x9a2a1a), GLASS = hex(0x14304a);

// checkering: a field of small raised diamonds on a grip panel (x = the panel's outer face)
function checker(K, mat, x, z0, z1, y0, y1, col, n = 6, m = 9) {
  const dz = (z1 - z0) / n, dy = (y1 - y0) / m, s = Math.sign(x) || 1;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if ((i + j) % 2 === 0) { const zc = z0 + (i + 0.5) * dz, yc = y0 + (j + 0.5) * dy; K.box(mat, [s > 0 ? x : x - 0.0012, yc - dy * 0.42, zc - dz * 0.42], [s > 0 ? x + 0.0012 : x, yc + dy * 0.42, zc + dz * 0.42], mul(col, 1.15), 0.0004, 0.6); }
}
// picatinny-style rail: base + teeth along z (top at y)
function rail(K, y, z0, z1, w = 0.021) {
  K.box('steel', [-w / 2, y - 0.006, z0], [w / 2, y - 0.0015, z1], BLUED, 0.0012, 0.5);
  for (let z = z0 + 0.003; z < z1 - 0.004; z += 0.01) K.box('steel', [-w / 2 - 0.001, y - 0.0018, z], [w / 2 + 0.001, y, z + 0.005], BLUED, 0.0008, 0.9);
}
function screw(K, x, y, z, r = 0.0032, col = BRASS) { K.at([x, y, z], 0, Math.PI / 2 * Math.sign(x || 1), 0, () => { K.lathe('brass', [[r, -0.0012], [r * 0.9, 0.0008], [r * 0.5, 0.0014]], 0, 0, col, 8, 0.8); }); }
// a trigger guard loop under the receiver (brass), trigger blade (steel)
function triggerGroup(K, z0, z1, y0, depth = 0.032) {
  const p = []; for (let i = 0; i <= 10; i++) { const t = i / 10, a = Math.PI * t; p.push([0, y0 - Math.sin(a) * depth * (0.8 + 0.2 * t), z0 + (z1 - z0) * (0.5 - 0.5 * Math.cos(a))]); }
  K.tube('brass', p, 0.0032, BRASS, 6, 0.6);
  const tz = z0 + (z1 - z0) * 0.42, tp = [[0, y0 + 0.002, tz], [0, y0 - 0.012, tz - 0.003], [0, y0 - 0.02, tz + 0.002]];
  K.tube('steel', tp, 0.0026, STEEL_HI, 5, 0.5);
}

// ---- the five guns ---------------------------------------------------------------------------------------------------------------
function pistol(K) {
  // slide (moves back on each shot), with rear and front serrations, a brass inlay line, ejection port, sights
  K.in('slide', () => {
    K.box('steel', [-0.0135, 0.004, -0.178], [0.0135, 0.034, 0.03], STEEL, 0.0022, 0.5);
    K.box('steel', [-0.0105, 0.033, -0.176], [0.0105, 0.038, 0.028], STEEL, 0.0016, 0.5);   // top flat
    for (let i = 0; i < 9; i++) for (const sx of [-1, 1]) K.box('dark', [sx > 0 ? 0.0128 : -0.0142, 0.009, 0.001 + i * 0.003], [sx > 0 ? 0.0142 : -0.0128, 0.031, 0.0022 + i * 0.003], BLUED, 0.0003, 0);
    for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) K.box('dark', [sx > 0 ? 0.0128 : -0.0142, 0.012, -0.172 + i * 0.003], [sx > 0 ? 0.0142 : -0.0128, 0.03, -0.1708 + i * 0.003], BLUED, 0.0003, 0);
    for (const sx of [-1, 1]) K.box('brass', [sx > 0 ? 0.0133 : -0.0141, 0.022, -0.15], [sx > 0 ? 0.0141 : -0.0133, 0.0236, -0.02], BRASS, 0.0003, 0.4);   // engraved inlay
    K.box('dark', [0.0105, 0.02, -0.06], [0.0145, 0.033, -0.018], DARK, 0.0006, 0);   // ejection port
    K.box('steel', [-0.0016, 0.038, -0.172], [0.0016, 0.0475, -0.16], STEEL_HI, 0.0006, 0.8);   // front sight post
    K.box('brass', [-0.0012, 0.0455, -0.1705], [0.0012, 0.048, -0.168], BRASS, 0.0002, 0.9);   // brass bead
    for (const sx of [-1, 1]) K.box('steel', [sx * 0.0028 - 0.0022, 0.038, 0.012], [sx * 0.0028 + 0.0022 + (sx > 0 ? 0.004 : 0) - (sx > 0 ? 0.004 : 0), 0.048, 0.022], STEEL_HI, 0.0006, 0.8);   // rear notch
  });
  K.cyl('steel', 0, 0.0185, -0.184, -0.17, 0.0072, STEEL_HI, 12, 0.8); K.cyl('dark', 0, 0.0185, -0.1845, -0.181, 0.0042, DARK, 10, 0);   // crown and bore
  // frame, dust cover with a short rail, trigger group
  K.box('steel', [-0.0125, -0.012, -0.165], [0.0125, 0.006, 0.026], BLUED, 0.002, 0.45);
  for (let z = -0.158; z < -0.12; z += 0.009) K.box('steel', [-0.0135, -0.013, z], [0.0135, -0.009, z + 0.0045], BLUED, 0.0006, 0.8);
  triggerGroup(K, -0.075, -0.012, -0.012, 0.03);
  K.box('steel', [-0.004, 0.026, 0.026], [0.004, 0.043, 0.036], STEEL_HI, 0.0012, 0.6);   // hammer
  // raked grip with lacquered panels, checkering and brass medallions; the mag base peeks out at the bottom
  K.at([0, -0.008, 0.012], -0.3, 0, 0, () => {
    K.box('steel', [-0.0125, -0.105, -0.016], [0.0125, 0.0, 0.022], BLUED, 0.003, 0.4);
    for (const sx of [-1, 1]) {
      K.box('wood', [sx > 0 ? 0.0118 : -0.0158, -0.096, -0.014], [sx > 0 ? 0.0158 : -0.0118, -0.008, 0.019], LAC_RED, 0.0025, 0.3);
      checker(K, 'wood', sx * 0.0158, -0.01, 0.015, -0.088, -0.016, LAC_RED_HI, 5, 9);
      screw(K, sx * 0.0162, -0.05, 0.0025, 0.0042);
    }
  });
  K.in('mag', () => K.at([0, -0.008, 0.012], -0.3, 0, 0, () => {
    K.box('steel', [-0.0105, -0.104, -0.013], [0.0105, -0.03, 0.018], BLUED, 0.0015, 0.3);
    K.box('brass', [-0.0128, -0.112, -0.017], [0.0128, -0.103, 0.024], BRASS, 0.002, 0.6);
  }));
  K.box('steel', [-0.012, 0.016, 0.026], [0.012, 0.03, 0.044], BLUED, 0.002, 0.4);   // beavertail
  return { grip: { p: [0, -0.052, 0.03], rake: 0.3 }, support: [0, -0.06, 0.012], muzzle: [0, 0.0185, -0.186], eject: [0.016, 0.028, -0.04], sightY: 0.047, mag: [0, -0.06, 0.03], optic: [0, 0.038, -0.07], muzzleMount: [0, 0.0185, -0.184], stockMount: [0, -0.1, 0.06], len: 0.23 };
}

function rifle(K) {
  // receiver (steel), top rail, ejection port with a brass dust cover, bolt carrier (moves), charging handle on the right
  // upper receiver (parkerized grey) over a darker blued lower with a flared magazine well, a parting groove between them, a selector
  // lever and an engraved brass plate: four reads on what was one slab
  K.box('steel', [-0.019, 0.001, -0.125], [0.019, 0.034, 0.125], STEEL, 0.003, 0.5);
  K.box('steel', [-0.0172, -0.024, -0.105], [0.0172, 0.003, 0.11], BLUED, 0.0025, 0.55);
  K.box('steel', [-0.0196, -0.034, -0.078], [0.0196, -0.012, -0.002], BLUED, 0.003, 0.6);   // magazine well flare
  for (const sx of [-1, 1]) K.box('dark', [sx > 0 ? 0.0186 : -0.0196, -0.0004, -0.122], [sx > 0 ? 0.0196 : -0.0186, 0.0016, 0.122], DARK, 0.0003, 0);   // parting line
  K.box('brass', [-0.0188, -0.02, 0.012], [-0.0172, -0.004, 0.07], BRASS_D, 0.0008, 0.7);   // engraved plate (left)
  for (let i = 0; i < 3; i++) K.box('brass', [-0.0192, -0.017 + i * 0.005, 0.018], [-0.0186, -0.0155 + i * 0.005, 0.064 - i * 0.012], BRASS, 0.0002, 0.8);
  K.at([0.0185, -0.008, 0.08], 0, 0, 0, () => { K.box('steel', [0, -0.003, -0.004], [0.004, 0.003, 0.004], STEEL_HI, 0.001, 0.8); K.box('steel', [0.002, -0.0025, -0.022], [0.0042, 0.0025, 0.0], STEEL_HI, 0.001, 0.8); });   // selector
  rail(K, 0.0425, -0.115, 0.115);
  K.box('dark', [0.0185, 0.004, -0.04], [0.0215, 0.024, 0.03], DARK, 0.0006, 0);
  K.box('brass', [0.0195, -0.004, -0.04], [0.0225, 0.004, 0.03], BRASS, 0.0008, 0.6);
  for (const [x, z] of [[1, -0.1], [1, 0.09], [-1, -0.1], [-1, 0.09], [-1, 0.0]]) screw(K, x * 0.0205, 0.018, z, 0.0034);
  K.in('bolt', () => {
    K.box('steel', [0.004, 0.008, -0.036], [0.0175, 0.022, 0.026], STEEL_HI, 0.0012, 0.8);
    K.box('steel', [0.0175, 0.01, -0.03], [0.034, 0.018, -0.022], STEEL_HI, 0.0015, 0.8);
    K.lathe('brass', [[0, 0.0], [0.0062, 0.0004], [0.0066, 0.007], [0.005, 0.0105]], 0, 0, BRASS, 10, 0.7, null);
  });
  // lacquered handguard (octagonal loft), two brass bands, vent slots; barrel, gas block, front sight, muzzle brake
  const hg = []; for (let i = 0; i <= 6; i++) hg.push([0.028 - (i === 0 || i === 6 ? 0.003 : 0), -0.125 - i * 0.048]);
  K.lathe('wood', hg.map(([r, z]) => [r, z]).reverse(), 0, 0.002, LAC_RED, 8, 0.25, (i, k) => mul(LAC_RED, k % 2 ? 0.88 : 1.06));
  for (const z of [-0.14, -0.4]) K.lathe('brass', [[0.0302, z - 0.008], [0.0316, z - 0.005], [0.0316, z + 0.005], [0.0302, z + 0.008]], 0, 0.002, BRASS, 16, 0.7);
  for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) K.box('dark', [sx > 0 ? 0.0255 : -0.0295, 0.004, -0.19 - i * 0.042], [sx > 0 ? 0.0295 : -0.0255, 0.014, -0.17 - i * 0.042], DARK, 0.002, 0);
  K.lathe('steel', [[0.0118, -0.69], [0.0118, -0.61], [0.0128, -0.605], [0.0128, -0.585], [0.0112, -0.58], [0.0112, -0.42]], 0, 0, STEEL, 12, 0.5);
  K.box('steel', [-0.012, 0.008, -0.6], [0.012, 0.032, -0.57], BLUED, 0.002, 0.6);   // gas block / front sight base
  K.box('steel', [-0.0022, 0.03, -0.592], [0.0022, 0.058, -0.584], STEEL_HI, 0.0008, 0.8);   // front post
  for (const sx of [-1, 1]) K.box('steel', [sx * 0.009 - 0.002, 0.03, -0.595], [sx * 0.009 + 0.002, 0.056, -0.58], BLUED, 0.0007, 0.8);   // post ears
  K.cyl('steel', 0, 0.022, -0.57, -0.42, 0.0045, BLUED, 8, 0.6);   // gas tube
  K.in('brake', () => { K.lathe('steel', [[0.015, -0.715], [0.015, -0.69], [0.0135, -0.688]], 0, 0, BLUED, 12, 0.7); for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) K.box('dark', [sx > 0 ? 0.012 : -0.0162, -0.004, -0.711 + i * 0.008], [sx > 0 ? 0.0162 : -0.012, 0.004, -0.706 + i * 0.008], DARK, 0.0005, 0); });
  // rear aperture sight, folded when an optic sits on the rail (view model hides it)
  K.in('irons', () => {   // a ring aperture on a base: seen from 11 cm at full ADS it frames the front post
    K.box('steel', [-0.008, 0.042, 0.088], [0.008, 0.047, 0.098], BLUED, 0.0012, 0.6);
    const ring = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI * 2; ring.push([Math.cos(a) * 0.0085, 0.058 + Math.sin(a) * 0.0085, 0.093]); } K.tube('steel', ring, 0.0022, BLUED, 6, 0.7);
    K.box('steel', [-0.0016, 0.046, 0.09], [0.0016, 0.0505, 0.096], BLUED, 0.0005, 0.6);
    for (const sx of [-1, 1]) K.box('steel', [sx * 0.013 - 0.0018, 0.042, 0.087], [sx * 0.013 + 0.0018, 0.07, 0.099], BLUED, 0.0008, 0.7);   // protective ears
  });
  // stock: lacquered wood side profile, dark rubber pad, brass butt plate edge, cheek line
  K.side('wood', [[0.125, 0.026], [0.22, 0.022], [0.38, 0.03], [0.41, 0.03], [0.41, -0.085], [0.36, -0.09], [0.2, -0.045], [0.125, -0.03]], -0.019, 0.019, WOOD, 0.005, 0.35);
  K.box('brass', [-0.0195, -0.03, 0.125], [0.0195, 0.027, 0.132], BRASS_D, 0.0015, 0.6);   // stock ferrule
  K.box('dark', [-0.02, -0.088, 0.41], [0.02, 0.032, 0.428], DARK, 0.004, 0.1);
  K.box('brass', [-0.0205, -0.08, 0.406], [0.0205, 0.025, 0.412], BRASS, 0.001, 0.6);
  K.box('wood', [-0.0195, 0.024, 0.2], [0.0195, 0.034, 0.36], LAC_RED, 0.003, 0.35);   // lacquered cheek rest
  // pistol grip (wood, raked) with checkering and a brass cap; trigger group; sling swivels
  K.at([0, -0.02, 0.07], -0.32, 0, 0, () => { K.box('wood', [-0.0145, -0.098, -0.02], [0.0145, 0.0, 0.026], WOOD_D, 0.004, 0.35); for (const sx of [-1, 1]) checker(K, 'wood', sx * 0.0145, -0.015, 0.02, -0.085, -0.02, mul(WOOD_D, 1.25), 5, 8); K.box('brass', [-0.0155, -0.106, -0.022], [0.0155, -0.097, 0.028], BRASS, 0.002, 0.6); });
  triggerGroup(K, 0.0, 0.065, -0.022, 0.032);
  K.tube('brass', [[0, -0.03, -0.31], [0, -0.042, -0.3], [0, -0.042, -0.285], [0, -0.03, -0.275]], 0.0022, BRASS, 6, 0.6);
  // curved magazine (moves): stacked segments that bow forward, ribs, brass base
  K.in('mag', () => { for (let i = 0; i < 6; i++) { const y = -0.022 - i * 0.022, z = -0.025 - Math.pow(i / 5, 2) * 0.05; K.box('steel', [-0.0125, y - 0.023, z - 0.024], [0.0125, y + 0.001, z + 0.024], BLUED, 0.0012, 0.35); K.box('steel', [-0.0135, y - 0.012, z - 0.018], [0.0135, y - 0.009, z + 0.018], STEEL, 0.0006, 0.6); } K.box('brass', [-0.015, -0.162, -0.1], [0.015, -0.152, -0.042], BRASS, 0.002, 0.6); });
  return { grip: { p: [0, -0.062, 0.088], rake: 0.32 }, support: [0, -0.03, -0.3], muzzle: [0, 0, -0.716], eject: [0.024, 0.014, -0.005], sightY: 0.058, mag: [0, -0.07, -0.04], optic: [0, 0.0425, 0.0], muzzleMount: [0, 0, -0.69], stockMount: [0, -0.03, 0.428], len: 1.15 };
}

function sniper(K) {
  // long fluted barrel, black lacquer stock with brass inlay curls, bolt action (bolt moves and turns)
  K.box('steel', [-0.017, -0.018, -0.13], [0.017, 0.026, 0.11], BLUED, 0.006, 0.45);
  rail(K, 0.036, -0.12, 0.1, 0.019);
  K.box('steel', [-0.012, 0.025, -0.125], [0.012, 0.031, 0.1], BLUED, 0.001, 0.5);
  K.lathe('steel', [[0.0125, -0.98], [0.0125, -0.94], [0.0135, -0.935], [0.0135, -0.92], [0.0105, -0.915], [0.0105, -0.4], [0.0145, -0.38], [0.0145, -0.13]], 0, 0.002, STEEL, 14, 0.5);
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; K.box('dark', [Math.cos(a) * 0.01 - 0.0012, 0.002 + Math.sin(a) * 0.01 - 0.0012, -0.88], [Math.cos(a) * 0.01 + 0.0012, 0.002 + Math.sin(a) * 0.01 + 0.0012, -0.45], BLUED, 0.0005, 0); }   // flutes
  K.in('brake', () => { K.lathe('steel', [[0.016, -1.02], [0.017, -1.015], [0.017, -0.985], [0.014, -0.98]], 0, 0.002, BLUED, 12, 0.7); for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) K.box('dark', [sx > 0 ? 0.013 : -0.018, -0.003, -1.012 + i * 0.007], [sx > 0 ? 0.018 : -0.013, 0.007, -1.008 + i * 0.007], DARK, 0.0004, 0); });
  K.side('wood', [[-0.42, 0.004], [-0.13, 0.012], [0.11, 0.012], [0.2, 0.024], [0.46, 0.028], [0.48, 0.028], [0.48, -0.1], [0.44, -0.105], [0.25, -0.05], [0.12, -0.04], [0.02, -0.05], [-0.13, -0.038], [-0.42, -0.03]], -0.022, 0.022, WOOD_D, 0.006, 0.4);
  for (const sx of [-1, 1]) { const curl = []; for (let i = 0; i <= 14; i++) { const t = i / 14; curl.push([sx * 0.0225, -0.012 + Math.sin(t * 7) * 0.006 - t * 0.01, -0.36 + t * 0.2]); } K.tube('brass', curl, 0.0013, BRASS, 4, 0.5); const c2 = []; for (let i = 0; i <= 12; i++) { const t = i / 12; c2.push([sx * 0.0225, -0.03 + t * 0.04 + Math.sin(t * 6) * 0.005, 0.27 + t * 0.14]); } K.tube('brass', c2, 0.0013, BRASS, 4, 0.5); }
  K.box('dark', [-0.023, -0.104, 0.48], [0.023, 0.03, 0.5], DARK, 0.005, 0.1);
  K.box('wood', [-0.02, 0.026, 0.24], [0.02, 0.044, 0.42], LAC_BLACK, 0.006, 0.5);   // black lacquer cheek riser
  K.at([0, -0.03, 0.07], -0.35, 0, 0, () => { K.box('wood', [-0.0145, -0.092, -0.018], [0.0145, 0.0, 0.028], WOOD_D, 0.005, 0.4); for (const sx of [-1, 1]) checker(K, 'wood', sx * 0.0145, -0.012, 0.022, -0.08, -0.018, mul(WOOD_D, 1.3), 5, 8); K.box('brass', [-0.0155, -0.1, -0.02], [0.0155, -0.091, 0.03], BRASS, 0.002, 0.6); });
  triggerGroup(K, 0.0, 0.06, -0.035, 0.028);
  K.in('bolt', () => {
    K.cyl('steel', 0, 0.006, -0.05, 0.13, 0.0095, STEEL_HI, 12, 0.7);
    K.at([0.0, 0.006, 0.105], 0, 0, -0.35, () => { K.box('steel', [0.006, -0.0035, -0.0035], [0.055, 0.0035, 0.0035], STEEL_HI, 0.0015, 0.8); K.at([0.058, 0, 0], 0, Math.PI / 2, 0, () => K.lathe('brass', [[0.003, -0.012], [0.0095, -0.008], [0.0105, 0.0], [0.0095, 0.008], [0.003, 0.012]], 0, 0, BRASS, 10, 0.8)); });
  });
  K.in('mag', () => { K.box('steel', [-0.013, -0.075, -0.06], [0.013, -0.02, -0.005], BLUED, 0.0025, 0.4); K.box('brass', [-0.0145, -0.083, -0.064], [0.0145, -0.074, 0.0], BRASS, 0.002, 0.6); });
  K.tube('brass', [[0, -0.032, -0.36], [0, -0.045, -0.35], [0, -0.045, -0.33], [0, -0.032, -0.32]], 0.0024, BRASS, 6, 0.6);
  return { grip: { p: [0, -0.07, 0.086], rake: 0.35 }, support: [0, -0.034, -0.25], muzzle: [0, 0.002, -1.022], eject: [0.02, 0.02, 0.02], sightY: 0.05, mag: [0, -0.05, -0.03], optic: [0, 0.036, -0.01], muzzleMount: [0, 0.002, -0.98], stockMount: [0, -0.03, 0.5], len: 1.5, irons: false };
}

function shotgun(K) {
  // receiver: a side profile whose back slopes down into the tang, so the aimed eye sees a lit slope under the ghost ring, not the
  // flat end of a block (builder review: "a big black box fills the screen centre")
  K.side('steel', [[-0.13, 0.03], [0.05, 0.03], [0.09, 0.008], [0.09, -0.026], [-0.13, -0.026]], -0.021, 0.021, STEEL, 0.004, 0.5);
  for (const sx of [-1, 1]) { K.box('brass', [sx > 0 ? 0.0205 : -0.0225, -0.012, -0.11], [sx > 0 ? 0.0225 : -0.0205, 0.016, 0.07], BRASS_D, 0.001, 0.5); for (let i = 0; i < 4; i++) K.tube('brass', [[sx * 0.0228, 0.0, -0.09 + i * 0.045], [sx * 0.0228, 0.006, -0.08 + i * 0.045], [sx * 0.0228, -0.004, -0.07 + i * 0.045]], 0.0009, BRASS, 4, 0.6); }   // engraved receiver
  K.box('dark', [0.019, 0.0, -0.06], [0.0225, 0.022, 0.0], DARK, 0.0008, 0);   // ejection port
  K.box('steel', [-0.008, 0.028, -0.12], [0.008, 0.031, 0.03], BLUED, 0.0012, 0.5);   // rib base (flat: the aimed eye looks over it)
  K.lathe('steel', [[0.0138, -0.79], [0.0138, -0.13]], 0, 0.006, STEEL, 14, 0.4);
  K.box('steel', [-0.0035, 0.019, -0.785], [0.0035, 0.029, -0.13], BLUED, 0.0008, 0.6);   // rib (level with the receiver top)
  // sights: a ghost ring on the receiver (thin aperture, guard ears) and a blade on a ramp at the muzzle with a brass insert; the
  // eye line (sightY) runs through the ring's centre to the blade's top
  K.side('steel', [[-0.79, 0.019], [-0.745, 0.019], [-0.75, 0.044], [-0.775, 0.05], [-0.79, 0.05]], -0.0035, 0.0035, BLUED, 0.001, 0.6);   // ramp
  K.box('steel', [-0.0016, 0.048, -0.783], [0.0016, 0.0605, -0.772], STEEL_HI, 0.0005, 0.7);   // blade
  K.box('brass', [-0.0017, 0.0575, -0.7825], [0.0017, 0.0615, -0.7795], BRASS, 0.0003, 0.9);   // insert
  K.box('steel', [-0.009, 0.03, 0.03], [0.009, 0.046, 0.05], BLUED, 0.0015, 0.6);   // ring base
  { const ring = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI * 2; ring.push([Math.cos(a) * 0.0105, 0.061 + Math.sin(a) * 0.0105, 0.04]); } K.tube('steel', ring, 0.0016, STEEL_HI, 6, 0.6); }
  K.box('steel', [-0.0022, 0.045, 0.036], [0.0022, 0.0515, 0.044], BLUED, 0.0006, 0.6);
  for (const sx of [-1, 1]) K.box('steel', [sx * 0.0158 - 0.0016, 0.03, 0.034], [sx * 0.0158 + 0.0016, 0.07, 0.046], BLUED, 0.0008, 0.7);   // guard ears
  K.lathe('steel', [[0.0122, -0.64], [0.0122, -0.13]], 0, -0.024, BLUED, 12, 0.4);   // tube magazine
  K.lathe('steel', [[0.0132, -0.655], [0.0132, -0.64]], 0, -0.024, STEEL_HI, 12, 0.7);
  K.box('steel', [-0.012, -0.034, -0.66], [0.012, 0.012, -0.645], BLUED, 0.002, 0.6);   // barrel band
  // side saddle: four red shells with brass heads on the left
  for (let i = 0; i < 4; i++) K.at([-0.03, 0.002, -0.06 + i * 0.024], Math.PI / 2, 0, 0, () => { K.lathe('wood', [[0.0098, -0.032], [0.0098, 0.018]], 0, 0, RED_SHELL, 10, 0.2); K.lathe('brass', [[0.0102, 0.018], [0.0102, 0.03], [0.004, 0.031]], 0, 0, BRASS, 10, 0.7); });
  K.box('dark', [-0.026, -0.018, -0.075], [-0.021, 0.02, 0.03], LEATHER, 0.002, 0.2);
  // pump forend (moves): ribbed wood around the tube
  K.in('pump', () => { K.lathe('wood', [[0.024, -0.43], [0.028, -0.42], [0.028, -0.26], [0.024, -0.25]], 0, -0.016, WOOD, 10, 0.25); for (let i = 0; i < 9; i++) K.lathe('wood', [[0.0285, -0.408 + i * 0.016], [0.0292, -0.404 + i * 0.016], [0.0285, -0.4 + i * 0.016]], 0, -0.016, mul(WOOD, 0.7), 10, 0); });
  K.side('wood', [[0.09, 0.02], [0.15, -0.03], [0.36, -0.06], [0.39, -0.06], [0.39, -0.16], [0.34, -0.16], [0.15, -0.08], [0.09, -0.04]], -0.02, 0.02, WOOD, 0.005, 0.25);   // the comb drops 5-6 cm under the sight line (cheek weld; keeps the aimed view clear)
  K.box('dark', [-0.021, -0.102, 0.39], [0.021, 0.015, 0.41], DARK, 0.005, 0.1);
  K.at([0, -0.026, 0.05], -0.3, 0, 0, () => { K.box('wood', [-0.015, -0.09, -0.018], [0.015, 0.0, 0.026], WOOD, 0.004, 0.3); for (const sx of [-1, 1]) checker(K, 'wood', sx * 0.015, -0.012, 0.02, -0.08, -0.02, mul(WOOD, 1.15), 5, 8); K.box('brass', [-0.016, -0.098, -0.02], [0.016, -0.089, 0.03], BRASS, 0.002, 0.6); });
  triggerGroup(K, -0.03, 0.04, -0.026, 0.03);
  K.in('mag', () => {});
  // the shell the left hand carries in the reload (seat at the loading port, along the bore; hidden between loads)
  K.in('shell', () => { K.lathe('wood', [[0.0, -0.077], [0.0094, -0.076], [0.0094, -0.03]], 0, -0.036, RED_SHELL, 10, 0.2); K.lathe('brass', [[0.0098, -0.03], [0.0098, -0.019], [0.0, -0.018]], 0, -0.036, BRASS, 10, 0.7); });
  return { grip: { p: [0, -0.066, 0.068], rake: 0.3 }, support: [0, -0.04, -0.34], muzzle: [0, 0.006, -0.792], eject: [0.024, 0.012, -0.03], sightY: 0.061, mag: [0, -0.03, -0.02], optic: [0, 0.034, -0.03], muzzleMount: [0, 0.006, -0.79], stockMount: [0, -0.04, 0.41], len: 1.2, shellPort: [0, -0.03, -0.04] };
}

function launcher(K) {
  // bamboo tube in segments with nodes, rope bindings, a steel exhaust cone, a carved dragon's head at the muzzle
  const R = 0.046, zs = [-0.62, -0.47, -0.31, -0.14, 0.03, 0.18, 0.32];   // culm sections shorter toward the mouth, like a real cane
  for (let i = 0; i < zs.length - 1; i++) K.lathe('wood', [[R * 0.985, zs[i]], [R, zs[i] + 0.012], [R, zs[i + 1] - 0.012], [R * 0.985, zs[i + 1]]], 0, 0, BAMBOO, 14, 0.3, (r, k) => mul(BAMBOO, (0.85 + 0.2 * hsh(k, i, 3)) * (k % 3 === 0 ? 0.82 : 1)));
  for (const z of zs) K.lathe('wood', [[R * 1.02, z - 0.006], [R * 1.065, z - 0.002], [R * 1.065, z + 0.002], [R * 1.02, z + 0.006]], 0, 0, BAMBOO_D, 14, 0.4);
  for (const z of [-0.555, -0.235, 0.09, 0.24]) for (let j = 0; j < 4; j++) K.lathe('dark', [[R * 1.035, z + j * 0.006], [R * 1.05, z + j * 0.006 + 0.003], [R * 1.035, z + j * 0.006 + 0.006]], 0, 0, ROPE, 12, 0.2);
  K.lathe('steel', [[R * 0.98, 0.32], [R * 1.05, 0.34], [R * 1.25, 0.4], [R * 1.18, 0.405]], 0, 0, BLUED, 14, 0.6);
  K.lathe('dark', [[R * 0.9, 0.3], [R * 0.9, 0.404]], 0, 0, DARK, 14, 0);
  // dragon head: a flared jaw ring with teeth, a snout ridge, eyes (glow), horns sweeping back, whisker barbels
  K.lathe('wood', [[R * 1.02, -0.62], [R * 1.12, -0.66], [R * 1.22, -0.7], [R * 1.18, -0.705]], 0, 0, LAC_RED, 14, 0.5);
  for (let k = 0; k < 10; k++) { const a = (k + 0.5) / 10 * Math.PI * 2; K.at([Math.cos(a) * R * 1.12, Math.sin(a) * R * 1.12, -0.705], 0, 0, a, () => K.box('brass', [-0.004, -0.003, -0.012], [0.004, 0.003, 0.0], BRASS, 0.001, 0.7)); }
  K.side('wood', [[-0.7, 0.05], [-0.64, 0.072], [-0.56, 0.07], [-0.52, 0.052], [-0.6, 0.044]], -0.012, 0.012, LAC_RED_HI, 0.003, 0.4);   // snout ridge
  for (const sx of [-1, 1]) {
    K.box('glow', [sx * 0.03 - 0.006, 0.034, -0.66], [sx * 0.03 + 0.006, 0.046, -0.645], hex(0xffb030), 0.002, 0);
    K.box('brass', [sx * 0.03 - 0.008, 0.044, -0.662], [sx * 0.03 + 0.008, 0.049, -0.642], BRASS, 0.0015, 0.7);   // brow
    K.tube('brass', [[sx * 0.028, 0.05, -0.62], [sx * 0.04, 0.075, -0.57], [sx * 0.05, 0.09, -0.5], [sx * 0.058, 0.095, -0.44]], 0.0045, BRASS, 6, 0.7);   // horn
    K.tube('wood', [[sx * 0.045, -0.02, -0.7], [sx * 0.07, -0.035, -0.66], [sx * 0.085, -0.06, -0.6], [sx * 0.09, -0.085, -0.56]], 0.0022, LAC_RED, 5, 0.3);   // barbel
    for (let i = 0; i < 5; i++) K.box('wood', [sx > 0 ? R * 0.98 : -R * 1.08, 0.01 - i * 0.006, -0.6 + i * 0.012], [sx > 0 ? R * 1.08 : -R * 0.98, 0.018 - i * 0.006, -0.585 + i * 0.012], mul(LAC_RED, 0.8), 0.001, 0.3);   // scales
  }
  // the rocket's warhead in the mouth (hidden after the shot until the reload brings a new one)
  K.in('round', () => { K.lathe('wood', [[0.0, -0.78], [0.012, -0.772], [0.028, -0.75], [0.036, -0.72], [0.038, -0.69], [0.038, -0.64]], 0, 0, RED_SHELL, 14, 0.3); K.lathe('brass', [[0.0385, -0.69], [0.0395, -0.685], [0.0395, -0.675], [0.0385, -0.67]], 0, 0, BRASS, 14, 0.6);
    // the motor body and fins behind the warhead (inside the tube when loaded; seen while the hand carries it in)
    K.lathe('steel', [[0.03, -0.64], [0.03, -0.42], [0.024, -0.4], [0.024, -0.37]], 0, 0, STEEL_HI, 12, 0.5);
    for (let k = 0; k < 4; k++) K.at([0, 0, -0.42], 0, 0, k * Math.PI / 2 + Math.PI / 4, () => K.box('brass', [-0.0015, 0.024, -0.02], [0.0015, 0.04, 0.03], BRASS, 0.0006, 0.6)); });
  // grips, shoulder pad, a flip-up frame sight, trigger
  K.at([0, -R - 0.005, 0.1], -0.18, 0, 0, () => { K.box('wood', [-0.015, -0.1, -0.022], [0.015, 0.0, 0.024], WOOD, 0.004, 0.3); for (const sx of [-1, 1]) checker(K, 'wood', sx * 0.015, -0.012, 0.018, -0.088, -0.02, mul(WOOD, 1.15), 5, 8); });
  K.at([0, -R - 0.005, -0.3], -0.05, 0, 0, () => { K.box('wood', [-0.014, -0.085, -0.02], [0.014, 0.0, 0.02], WOOD, 0.004, 0.3); for (let i = 0; i < 4; i++) K.box('dark', [-0.0155, -0.075 + i * 0.018, -0.02], [0.0155, -0.068 + i * 0.018, 0.02], LEATHER, 0.001, 0.1); });
  K.box('steel', [-0.012, -R - 0.012, 0.02], [0.012, -R + 0.006, 0.16], BLUED, 0.002, 0.5);
  triggerGroup(K, 0.03, 0.09, -R - 0.012, 0.028);
  K.box('dark', [-0.04, -0.03, 0.14], [-0.03, 0.035, 0.3], LEATHER, 0.004, 0.2);   // cheek / shoulder pad
  K.box('steel', [-0.003, R, -0.2], [0.003, R + 0.006, -0.12], BLUED, 0.001, 0.6);
  K.tube('steel', [[-0.016, R + 0.004, -0.17], [-0.016, R + 0.04, -0.17], [0.016, R + 0.04, -0.17], [0.016, R + 0.004, -0.17]], 0.0016, STEEL_HI, 5, 0.8);   // frame sight
  K.box('steel', [-0.0012, R + 0.026, -0.172], [0.0012, R + 0.04, -0.168], STEEL_HI, 0.0005, 0.9);
  K.box('steel', [-0.008, R, 0.05], [0.008, R + 0.04, 0.06], BLUED, 0.0015, 0.6); K.box('dark', [-0.0025, R + 0.028, 0.049], [0.0025, R + 0.036, 0.061], DARK, 0.0004, 0);   // rear peep
  return { grip: { p: [0, -0.098, 0.115], rake: 0.18 }, support: [0, -0.09, -0.3], muzzle: [0, 0, -0.72], eject: null, sightY: R + 0.032, mag: [0, 0, -0.66], optic: [0.0, R + 0.002, -0.05], muzzleMount: null, stockMount: null, len: 1.15, back: [0, 0, 0.41] };
}

// ---- attachments (each in its own frame: the mount point at the origin) ----------------------------------------------------------
function scope(K, len, r, bell) {
  for (const z of [-len * 0.3, len * 0.3]) { K.box('steel', [-0.012, -0.004, z - 0.009], [0.012, 0.006, z + 0.009], BLUED, 0.0015, 0.6); K.cyl('steel', 0, 0.018, z - 0.008, z + 0.008, r + 0.004, BLUED, 12, 0.7); }
  K.lathe('steel', [[r * 0.9, -len / 2 - 0.03], [bell, -len / 2 - 0.028], [bell, -len / 2 + 0.01], [r, -len / 2 + 0.03], [r, len / 2 - 0.03], [r * 1.35, len / 2 - 0.012], [r * 1.35, len / 2 + 0.005], [r * 1.2, len / 2 + 0.01]], 0, 0.018, BLUED, 14, 0.4);
  for (const z of [-len / 2 + 0.035, len / 2 - 0.034]) K.lathe('brass', [[r * 1.02, z - 0.003], [r * 1.07, z - 0.0015], [r * 1.07, z + 0.0015], [r * 1.02, z + 0.003]], 0, 0.018, BRASS, 14, 0.7);
  K.cyl('steel', 0, 0.018 + r + 0.008, -0.012, 0.012, 0.009, STEEL_HI, 10, 0.8); K.at([r + 0.008, 0.018, 0], 0, Math.PI / 2, 0, () => K.cyl('steel', 0, 0, -0.012, 0.012, 0.009, STEEL_HI, 10, 0.8));   // turrets
  K.cyl('glass', 0, 0.018, -len / 2 - 0.029, -len / 2 - 0.027, bell * 0.92, GLASS, 14, 0); K.cyl('glass', 0, 0.018, len / 2 + 0.006, len / 2 + 0.008, r * 1.12, GLASS, 14, 0);
}
export const ATT_BUILD = {
  att_scope2: K => {   // reflex sight: a brass-trimmed frame around a tinted window, the red dot drawn on it
    K.box('steel', [-0.013, -0.004, -0.03], [0.013, 0.006, 0.02], BLUED, 0.002, 0.6);
    K.side('steel', [[-0.03, 0.006], [0.018, 0.006], [0.018, 0.012], [0.004, 0.044], [-0.022, 0.044], [-0.03, 0.03]], -0.013, -0.009, BLUED, 0.0015, 0.6);
    K.side('steel', [[-0.03, 0.006], [0.018, 0.006], [0.018, 0.012], [0.004, 0.044], [-0.022, 0.044], [-0.03, 0.03]], 0.009, 0.013, BLUED, 0.0015, 0.6);
    K.box('steel', [-0.013, 0.04, -0.024], [0.013, 0.046, 0.004], BLUED, 0.0015, 0.6); K.box('brass', [-0.0135, 0.0415, -0.022], [0.0135, 0.0435, 0.002], BRASS, 0.0005, 0.7);
    K.box('glass', [-0.009, 0.008, -0.012], [0.009, 0.04, -0.0108], GLASS, 0.0002, 0);
    return { eye: 0.022 };
  },
  att_scope4: K => { scope(K, 0.2, 0.0155, 0.022); return { eye: 0.018 }; },
  att_scope8: K => { scope(K, 0.3, 0.017, 0.028); return { eye: 0.018 }; },
  att_silencer: K => { K.lathe('steel', [[0.009, 0.004], [0.0175, -0.004], [0.0175, -0.17], [0.012, -0.178]], 0, 0, DARK, 14, 0.35); for (const z of [-0.02, -0.155]) K.lathe('brass', [[0.0178, z - 0.004], [0.0186, z - 0.002], [0.0186, z + 0.002], [0.0178, z + 0.004]], 0, 0, BRASS, 14, 0.7); K.cyl('dark', 0, 0, -0.179, -0.177, 0.006, hex(0x050505), 10, 0); return { len: 0.18 }; },
  att_mag: K => {},   // the view model swaps in a longer magazine (mag part scaled) and adds a brass bumper
  att_stock: K => { K.box('dark', [-0.022, -0.06, 0.0], [0.022, 0.06, 0.03], DARK, 0.006, 0.1); for (let i = 0; i < 3; i++) K.box('brass', [-0.0225, -0.058 + i * 0.045, 0.006], [0.0225, -0.05 + i * 0.045, 0.024], BRASS, 0.001, 0.7); K.cyl('steel', 0, 0.0, -0.03, 0.0, 0.009, STEEL_HI, 10, 0.7); return {}; },
};

const BUILD = { gun_pistol: pistol, gun_rifle: rifle, gun_sniper: sniper, gun_shotgun: shotgun, gun_launcher: launcher };
const cache = new Map();
// { parts: { body: {steel: geo, ...}, slide/bolt/pump/mag/round/irons/brake: {...} }, pts, tris }
export function buildGun(key) {
  if (cache.has(key)) return cache.get(key);
  const K = new Kit(), pts = BUILD[key](K), parts = K.build();
  let tris = 0; for (const p in parts) for (const m in parts[p]) tris += parts[p][m].index.count / 3;
  const out = { parts, pts, tris }; cache.set(key, out); return out;
}
export function buildAttachment(key) {
  const ck = 'a:' + key; if (cache.has(ck)) return cache.get(ck);
  const K = new Kit(), info = (ATT_BUILD[key] || (() => ({})))(K) || {}, parts = K.build();
  const out = { parts, info }; cache.set(ck, out); return out;
}
// a spent case for the world's shell pool (lathe; brass or a red paper shell with a brass head)
export function buildShellGeometry(kind) {
  const K = new Kit();
  if (kind === 'shotgun') { K.lathe('wood', [[0.0, -0.03], [0.0095, -0.029], [0.0095, 0.015]], 0, 0, RED_SHELL, 8, 0); K.lathe('wood', [[0.0098, 0.015], [0.0098, 0.028], [0.0, 0.03]], 0, 0, BRASS, 8, 0); }
  else { const L = kind === 'sniper' ? 0.032 : kind === 'pistol' ? 0.011 : 0.022, r = kind === 'pistol' ? 0.0055 : 0.006; K.lathe('wood', [[0, -L], [r * 0.55, -L + 0.0005], [r * 0.55, -L + 0.006], [r, -L + 0.011], [r, L - 0.002], [r * 1.1, L - 0.0015], [r * 1.1, L], [0, L]], 0, 0, BRASS, 8, 0); }
  return K.build().body.wood;
}
