// Procedural first-person right arm: loose indigo sleeve with folds, gold-ochre cuff, a jointed hand (palm, 4 fingers
// x 3 segments, thumb, knuckles, nails) and small tool meshes. Everything is built from lofted rings into vertex-coloured
// BufferGeometries: no textures, no model files. Low ring/side counts and flat shading give a chunky, faceted look that sits
// with the voxel world (each loft is a few flat planes, not a smooth skin); the fingers stay articulated. Node-safe (no DOM / WebGL needed to build or pose).
// Frame: forearm along z, wrist at z = 0, elbow at z = +ARM_LEN, forward = -z, palm faces +y, thumb on +x (right hand).
import * as THREE from '../../vendor/three.module.min.js?v=20261213a';

const TAU = Math.PI * 2;
export const ARM_LEN = 0.36;
export const BLOCK_EDGE = 0.086;   // a held cube: its on-screen width is ~1.2 x the palm's (tests/arm.test.mjs measures it), the hand stays readable around it
export const TIER_COLORS = [0x9b6a3c, 0x8e939c, 0xc87437, 0xc9cfd6, 0xdfe6ee];   // wood, stone, copper, iron, steel
const col = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const hash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return (h - Math.floor(h)) * 2 - 1; };

class MeshBuilder {
  constructor() { this.p = []; this.c = []; this.i = []; }
  v(x, y, z, c) { this.p.push(x, y, z); this.c.push(c[0], c[1], c[2]); return this.p.length / 3 - 1; }
  get count() { return this.p.length / 3; }
  tri(a, b, c) { this.i.push(a, b, c); }
  // triangle wound so its normal points away from `from` (convex solids)
  triOut(a, b, c, from) {
    const p = this.p, ax = p[b * 3] - p[a * 3], ay = p[b * 3 + 1] - p[a * 3 + 1], az = p[b * 3 + 2] - p[a * 3 + 2];
    const bx = p[c * 3] - p[a * 3], by = p[c * 3 + 1] - p[a * 3 + 1], bz = p[c * 3 + 2] - p[a * 3 + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const mx = (p[a * 3] + p[b * 3] + p[c * 3]) / 3 - from[0], my = (p[a * 3 + 1] + p[b * 3 + 1] + p[c * 3 + 1]) / 3 - from[1], mz = (p[a * 3 + 2] + p[b * 3 + 2] + p[c * 3 + 2]) / 3 - from[2];
    if (nx * mx + ny * my + nz * mz >= 0) this.tri(a, b, c); else this.tri(a, c, b);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeVertexNormals(); return g;
  }
}

// Loft a superellipse ring along a polyline of centres. ring: {c, rx, ry, n, col, m(th)}; o: {side, up, capStart, capEnd}
function loftTube(b, rings, sides, o = {}) {
  const side = o.side || [1, 0, 0], up = o.up || [0, 1, 0];
  const a0 = rings[0].c, a1 = rings[rings.length - 1].c;
  const ax = [a1[0] - a0[0], a1[1] - a0[1], a1[2] - a0[2]], al = Math.hypot(ax[0], ax[1], ax[2]) || 1, u = [ax[0] / al, ax[1] / al, ax[2] / al];
  const cr = [side[1] * up[2] - side[2] * up[1], side[2] * up[0] - side[0] * up[2], side[0] * up[1] - side[1] * up[0]];
  const flip = cr[0] * ax[0] + cr[1] * ax[1] + cr[2] * ax[2] < 0;
  const base = [];
  rings.forEach((r, ri) => {
    base.push(b.count); const e = 2 / (r.n || 2);
    for (let k = 0; k < sides; k++) {
      const th = TAU * k / sides, cs = Math.cos(th), sn = Math.sin(th);
      const m = r.m ? r.m(th) : 1, x = r.rx * Math.sign(cs) * Math.pow(Math.abs(cs), e) * m, y = r.ry * Math.sign(sn) * Math.pow(Math.abs(sn), e) * m;
      const sy = Math.sign(sn) * Math.pow(Math.abs(sn), e);
      b.v(r.c[0] + side[0] * x + up[0] * y, r.c[1] + side[1] * x + up[1] * y, r.c[2] + side[2] * x + up[2] * y, typeof r.col === 'function' ? r.col(th, sy, ri) : r.col);
    }
  });
  for (let ri = 0; ri < rings.length - 1; ri++) for (let k = 0; k < sides; k++) {
    const a = base[ri] + k, bb = base[ri] + (k + 1) % sides, c = base[ri + 1] + k, d = base[ri + 1] + (k + 1) % sides;
    if (flip) { b.tri(a, c, bb); b.tri(bb, c, d); } else { b.tri(a, bb, c); b.tri(bb, d, c); }
  }
  const cap = (ri, ext, start) => {
    const r = rings[ri], s = start ? -1 : 1, cc = typeof r.col === 'function' ? r.col(0, 0, ri) : r.col;
    const cen = b.v(r.c[0] + u[0] * ext * s, r.c[1] + u[1] * ext * s, r.c[2] + u[2] * ext * s, cc);
    for (let k = 0; k < sides; k++) {
      const p0 = base[ri] + k, p1 = base[ri] + (k + 1) % sides;
      if (flip === start) b.tri(cen, p0, p1); else b.tri(cen, p1, p0);
    }
  };
  if (o.capStart !== undefined) cap(0, o.capStart, true);
  if (o.capEnd !== undefined) cap(rings.length - 1, o.capEnd, false);
  return base;
}

// ellipsoid blob (axis z), `sides` around, 3 rings + 2 pole fans
function blob(b, c, r, color, sides = 6) {
  const ph = [0.62, Math.PI / 2, Math.PI - 0.62];
  const rings = ph.map(p => ({ c: [c[0], c[1], c[2] - r[2] * Math.cos(p)], rx: r[0] * Math.sin(p), ry: r[1] * Math.sin(p), col: color }));
  const ext = r[2] * (1 - Math.cos(0.62));
  loftTube(b, rings, sides, { side: [1, 0, 0], up: [0, 1, 0], capStart: ext, capEnd: ext });
}

// convex plate in the (z,y) plane, bevelled, thickness tx along x
function plate(b, pts, tx, colFn) {
  const N = pts.length; let cz = 0, cy = 0; for (const p of pts) { cz += p[0] / N; cy += p[1] / N; }
  const cen = [0, cy, cz], e = tx * 0.32, h = tx * 0.5, L0 = [[], []], L1 = [[], []], C = [];
  for (const sx of [1, -1]) {
    const k = sx > 0 ? 0 : 1;
    for (const p of pts) {
      L0[k].push(b.v(sx * e, p[1], p[0], colFn(p[0], p[1], 0)));
      L1[k].push(b.v(sx * h, cy + (p[1] - cy) * 0.7, cz + (p[0] - cz) * 0.7, colFn(cz + (p[0] - cz) * 0.7, cy + (p[1] - cy) * 0.7, 1)));
    }
    C.push(b.v(sx * h, cy, cz, colFn(cz, cy, 1)));
  }
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    for (let k = 0; k < 2; k++) {
      b.triOut(C[k], L1[k][i], L1[k][j], cen);
      b.triOut(L0[k][i], L0[k][j], L1[k][i], cen); b.triOut(L0[k][j], L1[k][j], L1[k][i], cen);
    }
    b.triOut(L0[0][i], L0[0][j], L0[1][i], cen); b.triOut(L0[0][j], L0[1][j], L0[1][i], cen);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Sleeve + cuff (static cloth mesh)
const INDIGO = col(0x2b3f73), OCHRE = col(0xc9a24a), OCHRE_D = col(0x8a6a22), STITCH = col(0xa88a3c);   // (stitch colour kept for the cuff seam)
function buildCloth() {
  const b = new MeshBuilder(), N = 8, SIDES = 8, rings = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), z = ARM_LEN - (ARM_LEN - 0.07) * t;
    const rb = t < 0.5 ? 0.062 + 0.02 * sm(t / 0.5) : 0.082 - 0.022 * sm((t - 0.5) / 0.5);   // loose sleeve, slimmer toward the wrist
    const A = (0.08 + 0.07 * Math.sin(Math.PI * t)) * (1 - 0.9 * sm((t - 0.82) / 0.18)), gat = sm((t - 0.68) / 0.3);
    const fold = th => 0.55 * Math.sin(4 * th + 2.2 * t) + 0.32 * Math.sin(7 * th - 3 * t + 1.3) + 0.5 * gat * Math.sin(10 * th + 1);
    rings.push({
      c: [0, -0.01 * Math.sin(Math.PI * t), z], rx: rb, ry: rb * 0.93, n: 3,
      m: th => 1 + A * fold(th) * 0.7,
      col: (th, sy) => mul(INDIGO, 0.72 + 0.3 * fold(th) + 0.1 * sy - 0.12 * gat * Math.max(0, -fold(th)) - 0.12 * (1 - t)),
    });
  }
  loftTube(b, rings, SIDES, { side: [1, 0, 0], up: [0, 1, 0] });
  // cuff: ridged band, tucked under the sleeve hem; pattern of darker/lighter ochre around it
  const prof = [[0.078, 0.052, 0.6], [0.07, 0.057, 0.95], [0.04, 0.057, 1.1], [0.012, 0.057, 0.95], [0.004, 0.052, 0.55]];
  loftTube(b, prof.map(([z, r, k], i) => ({
    c: [0, 0, z], rx: r, ry: r * 0.93, n: 3,
    col: th => { const w = Math.floor(th / TAU * 8) & 1; return mul(mix(OCHRE, OCHRE_D, i === 0 || i === 4 ? 0.8 : 0.2), k * (i === 2 ? 0.94 + 0.1 * w : 1)); },
  })), 8, { side: [1, 0, 0], up: [0, 1, 0], capEnd: 0.002 });
  return b;
}

// ---------------------------------------------------------------------------------------------------------------------
// Hand
const SKIN = col(0xc98e6a), SKIN_PALM = col(0xdca584), NAIL = col(0xeccbb6);
const skinAt = (px, py, pz, sy, shade = 1) => { const w = sm((sy + 0.15) / 0.9); return mul(mix(SKIN, SKIN_PALM, w), shade * (1 + 0.045 * hash(px, py, pz))); };
export const FINGERS = [   // x of the knuckle, radius, segment lengths
  { x: 0.043, r: 0.0146, len: [0.044, 0.027, 0.022] },
  { x: 0.0145, r: 0.0152, len: [0.048, 0.030, 0.024] },
  { x: -0.0145, r: 0.0146, len: [0.045, 0.028, 0.022] },
  { x: -0.043, r: 0.0128, len: [0.036, 0.022, 0.019] },
];
export const THUMB = { base: [0.05, 0.002, -0.042], r: 0.0172, len: [0.038, 0.032, 0.027] };
const MCP_Z = -0.097;

function segment(b, r0, r1, L, tip, seed) {
  const rf = [0.8, 1.0, 1.0, 0.8];
  const ring = (z, k, ri) => ({ c: [0, 0, z], rx: (r0 + (r1 - r0) * (z / -L)) * k, ry: (r0 + (r1 - r0) * (z / -L)) * k * 0.92, col: (th, sy) => skinAt(Math.cos(th), ri + seed, sy, sy, ri === 0 || ri === 3 ? 0.9 : 1) });
  const rings = [ring(0, rf[0], 0), ring(-0.11 * L, rf[1], 1), ring(-0.89 * L, rf[2], 2), ring(-L, rf[3], 3)];
  loftTube(b, rings, 5, { side: [1, 0, 0], up: [0, 1, 0], capStart: r0 * 0.42, capEnd: r1 * 0.42 });
  if (tip) {   // nail on the dorsal (-y) side of the last segment
    const rr = r1 * 0.95, w = rr * 0.78, z1 = -L * 0.34, z2 = -L * 0.93, ids = [];
    for (const z of [z1, z2]) for (const x of [-w, 0, w]) {
      const y = -Math.sqrt(Math.max(0, rr * rr - x * x)) * 0.92 - 0.0007; ids.push(b.v(x, y, z, mul(NAIL, z === z2 ? 1.08 : 0.96)));
    }
    for (let k = 0; k < 2; k++) { b.tri(ids[k], ids[k + 3], ids[k + 1]); b.tri(ids[k + 1], ids[k + 3], ids[k + 4]); }
  }
}

// param layout ---------------------------------------------------------------------------------------------------
export const P = { TH_OUT: 12, TH_C0: 13, TH_C1: 14, TH_C2: 15, SPREAD: 16, PITCH: 17, YAW: 18, ROLL: 19, PX: 20, PY: 21, PZ: 22, WRIST: 23, HX: 24, HY: 25, HZ: 26, HRX: 27, HRY: 28, HRZ: 29, TH_TW: 30, N: 31 };
const mk = o => { const a = new Float32Array(P.N); for (const k in o) a.set(Array.isArray(o[k]) ? o[k] : [o[k]], P[k] ?? +k); return a; };
const fing = (...v) => v.flat();   // 12 values: index, middle, ring, pinky x (mcp, pip, dip)
export const POSES = {
  // relaxed, slightly curled, palm turned inward/up; the whole arm enters from the lower right, hand at ~65 % x, 70 % y of the screen
  empty: mk({ 0: fing(0.95, 1.25, 0.8, 1.05, 1.3, 0.8, 1.15, 1.35, 0.8, 1.25, 1.4, 0.8), TH_OUT: 0.15, TH_C0: 0.4, TH_C1: 0.5, TH_C2: 0.35, TH_TW: 0.4, SPREAD: 0.0, PITCH: 0.35, YAW: 0.49, ROLL: 0.7, PX: 0.334, PY: -0.262, PZ: -0.157, WRIST: -0.05, HX: 0, HY: 0.05, HZ: -0.1 }),
  // block lying flat on the palm (bottom face on the palm), fingers under its front edge curling up the front face, thumb along its side
  block: mk({ 0: fing(1.0, 1.25, 0.8, 1.05, 1.3, 0.8, 1.1, 1.3, 0.75, 1.15, 1.3, 0.7), TH_OUT: 0.45, TH_C0: 0.35, TH_C1: 0.5, TH_C2: 0.4, TH_TW: 0.5, SPREAD: 0.05, PITCH: 0.5, YAW: 0.49, ROLL: 0.5, PX: 0.322, PY: -0.345, PZ: -0.188, WRIST: 0.1, HX: 0.0, HY: 0.0, HZ: -0.04 }),
  // handle held in a fist: fingers curl around a cylinder lying across the palm (along x), head forward and up
  tool: mk({ 0: fing(1.15, 1.45, 0.95, 1.2, 1.5, 0.95, 1.25, 1.5, 0.95, 1.3, 1.5, 0.95), TH_OUT: 0.1, TH_C0: 0.5, TH_C1: 0.8, TH_C2: 0.6, TH_TW: 0.3, SPREAD: 0.0, PITCH: 0.35, YAW: 0.49, ROLL: 0.8, PX: 0.34, PY: -0.262, PZ: -0.166, WRIST: 0.1, HX: 0.0, HY: 0.03, HZ: -0.092, HRY: 0.5, HRZ: -Math.PI / 2 }),
};

function buildHand() {
  const b = new MeshBuilder();
  // palm / wrist loft (static, in hand frame)
  const palm = [[0.095, 0.034, 0.03, 2.6], [0.02, 0.04, 0.029, 3], [-0.03, 0.057, 0.028, 3.6], [-0.075, 0.062, 0.026, 4], [-0.099, 0.0625, 0.024, 4]];
  loftTube(b, palm.map(([z, rx, ry, n], i) => ({ c: [0, 0, z], rx, ry, n, col: (th, sy) => skinAt(th, i, z, sy, i === 0 ? 0.92 : 1) })), 8, { side: [1, 0, 0], up: [0, 1, 0], capEnd: 0.004 });
  for (const f of FINGERS) blob(b, [f.x, -0.0135, MCP_Z + 0.002], [0.0155, 0.0125, 0.018], skinAt(f.x, 1, 1, -1, 1.05), 5);   // knuckle bumps (dorsal)
  blob(b, [0.04, 0.014, -0.040], [0.022, 0.012, 0.03], skinAt(0, 1, 2, 1, 1.02), 6);   // thenar pad
  blob(b, [-0.042, 0.01, -0.05], [0.016, 0.009, 0.026], skinAt(0, 3, 2, 1, 1.0), 5);   // hypothenar
  const nStatic = b.count, segs = [];
  FINGERS.forEach((f, fi) => f.len.forEach((L, j) => {
    const v0 = b.count, r0 = f.r * (1 - 0.07 * j), r1 = f.r * (1 - 0.07 * (j + 1)); segment(b, r0, r1, L, j === 2, fi * 3 + j); segs.push({ f: fi, j, v0, v1: b.count });
  }));
  THUMB.len.forEach((L, j) => { const v0 = b.count; segment(b, THUMB.r * (1 - 0.06 * j), THUMB.r * (1 - 0.06 * (j + 1)), L, j === 2, 40 + j); segs.push({ f: 4, j, v0, v1: b.count }); });
  return { b, nStatic, segs };
}

// ---------------------------------------------------------------------------------------------------------------------
export class ArmRig {
  constructor() {
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const cloth = buildCloth(), hand = buildHand();
    this.clothGeo = cloth.geometry(); this.skinGeo = hand.b.geometry();
    this.triCount = (cloth.i.length + hand.b.i.length) / 3; this.drawCalls = 2;
    this.segs = hand.segs;
    const pos = this.skinGeo.attributes.position;
    pos.setUsage(THREE.DynamicDrawUsage);   // flat shading takes the normals from screen-space derivatives: only positions are re-posed
    this.restP = Float32Array.from(pos.array);
    this.pivot = new THREE.Group(); this.pivot.rotation.order = 'YXZ';   // elbow; local z = forearm axis
    this.armG = new THREE.Group(); this.armG.position.z = -ARM_LEN; this.pivot.add(this.armG);
    this.clothMesh = new THREE.Mesh(this.clothGeo, this.mat); this.armG.add(this.clothMesh);
    this.wristG = new THREE.Group(); this.wristG.position.z = 0.04; this.armG.add(this.wristG);
    this.handG = new THREE.Group(); this.handG.position.z = -0.04; this.wristG.add(this.handG);
    // gloves (M2 debt): the hand keeps its shape; a worn glove swaps in a plain material in the set's colour (lit, so
    // knuckles and folds still read), with a faint glow of the rarity colour from Quý up
    this.gloveMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    this.skinMesh = new THREE.Mesh(this.skinGeo, this.mat); this.skinMesh.frustumCulled = false; this.clothMesh.frustumCulled = false; this.handG.add(this.skinMesh);
    this.held = new THREE.Group(); this.handG.add(this.held);
    this.cur = new Float32Array(P.N); this.tgt = new Float32Array(P.N); this.kind = 'empty';
    this.cur.set(POSES.empty); this.tgt.set(POSES.empty);
    this._m = new THREE.Matrix4(); this._t = new THREE.Matrix4(); this.t = 0; this.swing = 0;
    this._skin(); this._xform(0, 0, 0, 0);
  }
  setGlove(hex, glow = 0) {
    if (!hex) { this.skinMesh.material = this.mat; return; }
    this.gloveMat.color.set(hex);
    this.gloveMat.emissive.set(glow || 0).multiplyScalar(0.12); this.skinMesh.material = this.gloveMat;
  }
  setPose(kind, snapHeld = false) {
    const p = POSES[kind] || POSES.empty; this.kind = POSES[kind] ? kind : 'empty'; this.tgt.set(p);
    if (snapHeld) for (let i = P.HX; i <= P.HRZ; i++) this.cur[i] = p[i];
  }
  // re-pose the fingers into the skin geometry (in place, no allocation)
  _skin() {
    const c = this.cur, m = this._m, t = this._t, pos = this.skinGeo.attributes.position.array, rp = this.restP;
    for (const s of this.segs) {
      if (s.j === 0) {
        if (s.f < 4) { m.makeTranslation(FINGERS[s.f].x, 0, MCP_Z); t.makeRotationY(-c[P.SPREAD] * (1.5 - s.f) * 0.18); m.multiply(t); }
        else { m.makeTranslation(THUMB.base[0], THUMB.base[1], THUMB.base[2]); t.makeRotationY(-c[P.TH_OUT]); m.multiply(t); t.makeRotationZ(-c[P.TH_TW]); m.multiply(t); }
      }
      const a = s.f < 4 ? c[s.f * 3 + s.j] : c[P.TH_C0 + s.j];
      t.makeRotationX(a); m.multiply(t);
      const e = m.elements;
      for (let v = s.v0; v < s.v1; v++) {
        const i = v * 3, x = rp[i], y = rp[i + 1], z = rp[i + 2];
        pos[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      }
      t.makeTranslation(0, 0, -(s.f < 4 ? FINGERS[s.f].len[s.j] : THUMB.len[s.j])); m.multiply(t);
    }
    this.skinGeo.attributes.position.needsUpdate = true;
  }
  _xform(swing, bx, by, bz) {
    const c = this.cur, s = Math.sin(Math.min(1, swing) * Math.PI), s2 = Math.sin(Math.min(1, Math.max(0, swing * 1.3 - 0.12)) * Math.PI);
    this.pivot.position.set(c[P.PX] + bx, c[P.PY] + by - s * 0.015, c[P.PZ] + bz - s * 0.04);
    this.pivot.rotation.set(c[P.PITCH] - s * 0.2, c[P.YAW] + s * 0.2, c[P.ROLL]);
    this.wristG.rotation.set(c[P.WRIST] - s2 * 0.55, 0, 0);
    this.held.position.set(c[P.HX], c[P.HY], c[P.HZ]); this.held.rotation.set(c[P.HRX], c[P.HRY], c[P.HRZ]);
  }
  update(dt, swing = 0, bx = 0, by = 0) {
    const k = 1 - Math.exp(-dt * 30), c = this.cur, g = this.tgt; let moved = false;
    for (let i = 0; i < P.N; i++) { const d = g[i] - c[i]; if (d !== 0) { c[i] = Math.abs(d) < 1e-5 ? g[i] : c[i] + d * k; if (i < P.PITCH) moved = true; } }
    if (moved) this._skin();
    this.t += dt;
    this._xform(swing, bx, by + Math.sin(this.t * 1.6) * 0.0012, 0);
    this.pivot.rotation.x += Math.sin(this.t * 1.6) * 0.004;
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Tools. Local frame: handle along +y, grip centre at origin, head near y = 0.25, blade width along z, thickness along x.
const HANDLE = col(0x6e4b2b), WRAP = col(0x4a3320);
function handle(b, top) {
  const ys = [-0.07, -0.062, -0.05, -0.03, -0.01, 0.01, 0.03, 0.05, 0.07, 0.09, top * 0.6, top];
  loftTube(b, ys.map((y, i) => ({ c: [0, y, 0], rx: i < 2 ? 0.0135 : 0.0125, ry: i < 2 ? 0.0135 : 0.0125, col: th => mul(y > -0.052 && y < 0.075 ? mix(WRAP, HANDLE, 0.15 + 0.2 * (i & 1)) : HANDLE, 0.9 + 0.12 * Math.sin(th * 3 + i)) })), 8, { side: [1, 0, 0], up: [0, 0, 1], capStart: 0.004, capEnd: 0.004 });
}
const toolCache = new Map();
export function buildToolGeometry(type, tier) {
  const key = type + tier; if (toolCache.has(key)) return toolCache.get(key);
  const b = new MeshBuilder(), head = col(TIER_COLORS[Math.min(3, Math.max(0, tier))]), edge = mul(head, 1.28);
  const hc = (u, v, lvl) => mul(lvl ? head : edge, 0.94 + 0.08 * hash(u * 40, v * 40, 1));
  const dark = mul(head, 0.62);
  if (type === 'sword') {
    handle(b, 0.075);
    loftTube(b, [-0.052, 0.052].map(z => ({ c: [0, 0.088, z], rx: 0.0115, ry: 0.0085, n: 3.5, col: dark })), 8, { side: [1, 0, 0], up: [0, 1, 0], capStart: 0.006, capEnd: 0.006 });
    const L = [[0.088, 0.021], [0.30, 0.021], [0.37, 0.0145], [0.405, 0.005]];
    loftTube(b, L.map(([y, w], i) => ({ c: [0, y, 0], rx: 0.0055, ry: w, col: (th, sy) => mul(head, i === 3 ? 1.2 : (Math.abs(Math.sin(th)) < 0.2 ? 0.75 : 1.08) * (0.94 + 0.1 * hash(y * 40, sy, 2))) })), 4, { side: [1, 0, 0], up: [0, 0, 1], capEnd: 0.008 });
  } else {
    handle(b, 0.29);
    if (type === 'pick') {
      const zs = [-0.118, -0.09, -0.06, -0.03, 0, 0.03, 0.06, 0.09, 0.118];
      loftTube(b, zs.map((z, i) => ({ c: [0, 0.282 - 0.05 * Math.pow(z / 0.118, 2), z], rx: 0.0125, ry: 0.0075 + 0.0145 * (1 - Math.pow(Math.abs(z) / 0.118, 1.5)), col: (th, sy) => mul(head, (0.96 + 0.08 * sy) * (Math.abs(z) > 0.085 ? 1.15 : 1) * (0.95 + 0.07 * hash(z * 50, sy, 3))) })), 6, { side: [1, 0, 0], up: [0, 1, 0], capStart: 0.008, capEnd: 0.008 });
    } else if (type === 'axe') plate(b, [[-0.016, 0.15], [0.03, 0.142], [0.108, 0.105], [0.118, 0.19], [0.108, 0.275], [0.03, 0.238], [-0.016, 0.23]], 0.022, hc);
    else if (type === 'shovel') plate(b, [[-0.032, 0.19], [0.032, 0.19], [0.05, 0.245], [0.046, 0.315], [0.0, 0.352], [-0.046, 0.315], [-0.05, 0.245]], 0.016, hc);
    else plate(b, [[-0.014, 0.29], [0.095, 0.29], [0.13, 0.272], [0.13, 0.19], [0.098, 0.2], [0.02, 0.238], [-0.014, 0.238]], 0.018, hc);
  }
  const g = b.geometry(); toolCache.set(key, g); return g;
}
// generic small item: a lozenge/disc tinted from a hash of its key (not a tool, not a block)
export function buildItemGeometry(key) {
  const b = new MeshBuilder(); let h = 0; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
  const c = new THREE.Color().setHSL(((h >>> 0) % 360) / 360, 0.45, 0.52), base = [c.r, c.g, c.b];
  loftTube(b, [-0.006, -0.003, 0.003, 0.006].map((z, i) => ({ c: [0, 0, z], rx: i % 3 ? 0.055 : 0.04, ry: i % 3 ? 0.055 : 0.04, n: 2, col: (th, sy) => mul(base, (i % 3 ? 1.1 : 0.8) * (0.92 + 0.1 * sy)) })), 10, { capStart: 0.001, capEnd: 0.001 });
  return b.geometry();
}

// A held item as its own icon pushed out into a thick pixel sprite. rgba = icon pixels (w*h*4, row 0 on top), px = metres per
// icon pixel, depth = total thickness (a few mm). Lies in the XY plane, facing +z, centred on the origin; front and back faces
// merge runs of equal colour per row, side faces only where the neighbour is transparent. One geometry per item id, cached by the caller.
export function buildSpriteGeometry(rgba, w, h, px = 0.0085, depth = 0.006, metal = false) {
  const b = new MeshBuilder(), lin = v => Math.pow(v / 255, 2.2), z = depth / 2;
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && rgba[(y * w + x) * 4 + 3] > 100;
  const mk = metal ? 0.5 : 1, c = (x, y) => { const i = (y * w + x) * 4; return [lin(rgba[i]) * mk, lin(rgba[i + 1]) * mk, lin(rgba[i + 2]) * mk]; };   // metal: darker body on every face, the glint brings the light back
  const same = (x, y, x2) => { const i = (y * w + x) * 4, j = (y * w + x2) * 4; return Math.abs(rgba[i] - rgba[j]) + Math.abs(rgba[i + 1] - rgba[j + 1]) + Math.abs(rgba[i + 2] - rgba[j + 2]) < 6; };
  const X = x => (x - w / 2) * px, Y = y => (h / 2 - y) * px;   // pixel corner -> metres (y flips: row 0 is the top)
  const quad = (p, q, r, s, col, k = 1) => { const cc = mul(col, k), a = b.v(p[0], p[1], p[2], cc), bb = b.v(q[0], q[1], q[2], cc), d = b.v(r[0], r[1], r[2], cc), e = b.v(s[0], s[1], s[2], cc); b.tri(a, bb, d); b.tri(a, d, e); };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w;) {
      if (!on(x, y)) { x++; continue; }
      let x2 = x + 1; while (!metal && x2 < w && on(x2, y) && same(x, y, x2)) x2++;
      const col = c(x, y), x0 = X(x), x1 = X(x2), y0 = Y(y + 1), y1 = Y(y);
      const shine = metal ? (0.7 + 0.7 * (1 - y / h)) * (Math.abs(x + 0.5 - (w * 0.25 + y * 0.55)) < 1.6 ? 2.0 : 1) : 1;   // pale metals (iron #d4dae0) need a dark base or the sun bleaches them to white   // metal: lit from above + one diagonal glint
      quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], col, shine);
      quad([x1, y0, -z], [x0, y0, -z], [x0, y1, -z], [x1, y1, -z], col, 0.62);
      x = x2;
    }
    for (let x = 0; x < w; x++) {
      if (!on(x, y)) continue;
      const col = c(x, y), x0 = X(x), x1 = X(x + 1), y0 = Y(y + 1), y1 = Y(y);
      if (!on(x, y - 1)) quad([x0, y1, z], [x1, y1, z], [x1, y1, -z], [x0, y1, -z], col, 0.95);
      if (!on(x, y + 1)) quad([x0, y0, -z], [x1, y0, -z], [x1, y0, z], [x0, y0, z], col, 0.5);
      if (!on(x - 1, y)) quad([x0, y0, -z], [x0, y0, z], [x0, y1, z], [x0, y1, -z], col, 0.7);
      if (!on(x + 1, y)) quad([x1, y0, z], [x1, y0, -z], [x1, y1, -z], [x1, y1, z], col, 0.8);
    }
  }
  return b.geometry();
}
