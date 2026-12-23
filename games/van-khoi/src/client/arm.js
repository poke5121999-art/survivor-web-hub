// Procedural first-person right arm: a slim squarish indigo sleeve with a thin ochre hem band, a blocky hand in the avatar's
// style (palm box, 4 fingers x 2 box segments, a 2-segment thumb, no nails), tool meshes, and Nỏ Tre (the bamboo crossbow,
// with a string that is drawn and released). Everything is built from boxes and lofted rings into vertex-coloured
// BufferGeometries: no textures, no model files; flat shading. Node-safe (no DOM / WebGL needed to build or pose).
// Frame: forearm along z, wrist at z = 0, elbow at z = +ARM_LEN, forward = -z, palm faces +y, thumb on +x (right hand).
import * as THREE from '../../vendor/three.module.min.js?v=20261223a';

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
  constructor() { this.p = []; this.c = []; this.i = []; this.sk = []; }
  v(x, y, z, c) { this.p.push(x, y, z); this.c.push(c[0], c[1], c[2]); this.sk.push(c.sk ? 1 : 0); return this.p.length / 3 - 1; }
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
    g.setIndex(this.i); g.computeVertexNormals(); if (this.sk.includes(1)) g.userData.skin = Uint8Array.from(this.sk); return g;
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
// Box helper: axis-aligned box lo..hi, colour per corner fn(ix, iy, iz) (0/1 per axis). 8 vertices, 12 triangles; flat shading
// takes the face normals from screen-space derivatives, so the shared corners are fine.
const BOX_F = [[0, 2, 6, 4], [1, 3, 7, 5], [0, 1, 5, 4], [2, 3, 7, 6], [0, 1, 3, 2], [4, 5, 7, 6]];
function box(b, lo, hi, fn) {
  const v = [], cen = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  for (let k = 0; k < 8; k++) { const ix = k & 1, iy = (k >> 1) & 1, iz = (k >> 2) & 1; v.push(b.v(ix ? hi[0] : lo[0], iy ? hi[1] : lo[1], iz ? hi[2] : lo[2], typeof fn === 'function' ? fn(ix, iy, iz) : fn)); }
  for (const f of BOX_F) { b.triOut(v[f[0]], v[f[1]], v[f[2]], cen); b.triOut(v[f[0]], v[f[2]], v[f[3]], cen); }
}
// a box along z with its four long edges chamfered (an octagonal prism: c = the share of the half width / thickness cut away),
// both end faces kept; `taper` shrinks the front (lo z) end round its centre (a fingertip). M8 polish: the closed fist of plain
// boxes read as blocky; cut edges catch the light as small bevels the way the knuckles and finger pads do.
function cbox(b, lo, hi, fn, c = 0.35, taper = 1) {
  const cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2, w = (hi[0] - lo[0]) / 2, t = (hi[1] - lo[1]) / 2, cen = [cx, cy, (lo[2] + hi[2]) / 2];
  const O = [[1, 1 - c], [1 - c, 1], [-(1 - c), 1], [-1, 1 - c], [-1, -(1 - c)], [-(1 - c), -1], [1 - c, -1], [1, -(1 - c)]], r = [[], []];
  for (let e = 0; e < 2; e++) { const z = e ? hi[2] : lo[2], k = e ? 1 : taper; for (const [ox, oy] of O) r[e].push(b.v(cx + ox * w * k, cy + oy * t * k, z, typeof fn === 'function' ? fn(ox > 0 ? 1 : 0, oy > 0 ? 1 : 0, e) : fn)); }
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; b.triOut(r[0][i], r[0][j], r[1][j], cen); b.triOut(r[0][i], r[1][j], r[1][i], cen); }
  for (let e = 0; e < 2; e++) for (let i = 1; i < 7; i++) b.triOut(r[e][0], r[e][i], r[e][i + 1], cen);
}

// ---------------------------------------------------------------------------------------------------------------------
// Sleeve (static cloth mesh): a slim, squarish indigo sleeve that stops short of the wrist, a thin ochre hem band (the owner
// rejected the old wide gold cuff) and a short skin wrist block between the hem and the hand. Same blocky cut as the
// third-person avatar's arm (tunic box + skin box).
export const SKIN_HEX = 0xc98e6a, SLEEVE_HEX = 0x2b3f73;   // the colours the prototype box arm (fx.js ?arm=mc) reuses
const INDIGO = col(0x2b3f73), OCHRE = col(0xc9a24a);
export const HEM_Z = 0.06;   // sleeve hem, in forearm space (wrist at 0, elbow at ARM_LEN)
function buildCloth() {
  const b = new MeshBuilder(), N = 6, rings = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), z = ARM_LEN + 0.12 - (ARM_LEN + 0.12 - HEM_Z) * t, rb = 0.05 - 0.006 * t;   // slimmer toward the hem; runs on past the elbow, off screen
    const fold = th => 0.5 * Math.sin(4 * th + 2.2 * t) + 0.3 * Math.sin(7 * th - 3 * t + 1.3);
    rings.push({ c: [0, 0, z], rx: rb, ry: rb * 0.9, n: 4, m: th => 1 + 0.04 * Math.sin(Math.PI * t) * fold(th),
      col: (th, sy) => mul(INDIGO, 0.8 + 0.16 * fold(th) + 0.1 * sy - 0.1 * (1 - t)) });
  }
  loftTube(b, rings, 8, { side: [1, 0, 0], up: [0, 1, 0], capStart: 0.0, capEnd: 0.0 });
  // thin hem band: 7 mm of ochre just proud of the sleeve
  loftTube(b, [HEM_Z + 0.007, HEM_Z - 0.001].map(z => ({ c: [0, 0, z], rx: 0.0465, ry: 0.042, n: 4, col: (th, sy) => mul(OCHRE, 0.82 + 0.12 * sy) })), 8, { side: [1, 0, 0], up: [0, 1, 0], capEnd: 0.0 });
  // skin wrist block (hand side of the hem), slightly narrower than the palm
  box(b, [-0.039, -0.02, -0.006], [0.039, 0.02, HEM_Z + 0.004], (ix, iy, iz) => skinAt(ix, iy, iz, iy ? 1 : -1, iz ? 0.86 : 1));
  return b;
}

// ---------------------------------------------------------------------------------------------------------------------
// Hand: blocky, like the avatar's (a palm box, four square fingers of two box segments, a two-segment thumb), skin on the back,
// a lighter palm, no nails. Each segment box reaches a little back past its joint so a bent knuckle shows no notch.
const SKIN = col(0xc98e6a), SKIN_PALM = col(0xdca584);
const skinAt = (px, py, pz, sy, shade = 1) => { const w = sm((sy + 0.15) / 0.9), c = mul(mix(SKIN, SKIN_PALM, w), shade * (1 + 0.04 * hash(px, py, pz))); c.sk = 1; return c; };   // .sk: a skin vertex (setSkinTone recolours it)
export const PALM = { x: 0.055, y: 0.019, z0: -0.09, z1: 0.006 };   // half width, half thickness, front (knuckles) and back (wrist) z
const FW = 0.0125, FT = 0.012, FY = -0.007;   // finger half width, half thickness, joint axis height (flush with the back of the hand)
export const FINGERS = [   // x of the knuckle, segment lengths (proximal, distal)
  { x: 0.0425, len: [0.046, 0.040] },
  { x: 0.0142, len: [0.050, 0.043] },
  { x: -0.0142, len: [0.047, 0.041] },
  { x: -0.0425, len: [0.039, 0.034] },
];
export const THUMB = { base: [0.05, 0.004, -0.03], w: 0.0145, t: 0.0128, len: [0.044, 0.036] };
const MCP_Z = PALM.z0;

function segment(b, w, t, L, seed, tip) {
  const back = t * 0.85;   // reaches into the previous segment
  w *= 1.08;   // the cut edges open small gaps between the fingers: a little wider closes them
  cbox(b, [-w, -t, -L], [w, t, back], (ix, iy, iz) => skinAt(ix + seed, iy, iz, iy ? 1 : -1, (iz ? 0.95 : tip ? 1.04 : 1) * (1 + 0.03 * Math.sin(seed * 2.3))), 0.26, tip ? 0.9 : 1);
}

// param layout ---------------------------------------------------------------------------------------------------
// 0..11: index, middle, ring, pinky x (mcp, pip, dip); the distal box bends by pip + dip
export const P = { TH_OUT: 12, TH_C0: 13, TH_C1: 14, TH_C2: 15, SPREAD: 16, PITCH: 17, YAW: 18, ROLL: 19, PX: 20, PY: 21, PZ: 22, WRIST: 23, HX: 24, HY: 25, HZ: 26, HRX: 27, HRY: 28, HRZ: 29, TH_TW: 30, HS: 31, N: 32 };   // HS: how much the hand (skin only) shrinks about the grip point, 0..1; a tool's fist is smaller than the open hand
const mk = o => { const a = new Float32Array(P.N); for (const k in o) a.set(Array.isArray(o[k]) ? o[k] : [o[k]], P[k] ?? +k); return a; };
const fing = (...v) => v.flat();   // 12 values: index, middle, ring, pinky x (mcp, pip, dip)

// Aim a held pose: the held item's axes are given in view-model camera space (y = `dir`, z ~ `flat`), the grip point (the held
// anchor) at `grip`; solve the elbow pivot's rotation (YXZ) and position through the wrist and held transforms of the pose.
function aim(pose, dir, flat, grip) {
  const V = THREE.Vector3, M = THREE.Matrix4;
  const y = new V(...dir).normalize(), z = new V(...flat); z.addScaledVector(y, -z.dot(y)).normalize(); const x = new V().crossVectors(y, z);
  const Rd = new M().makeBasis(x, y, z), Rw = new M().makeRotationX(pose[P.WRIST]);
  const Rh = new M().makeRotationFromEuler(new THREE.Euler(pose[P.HRX], pose[P.HRY], pose[P.HRZ]));
  const Rp = Rd.clone().multiply(Rw.clone().multiply(Rh).invert());
  const e = new THREE.Euler().setFromRotationMatrix(Rp, 'YXZ'); pose[P.PITCH] = e.x; pose[P.YAW] = e.y; pose[P.ROLL] = e.z;
  const off = new V(pose[P.HX], pose[P.HY], pose[P.HZ] - 0.04).applyMatrix4(Rw).add(new V(0, 0, -ARM_LEN + 0.04)).applyMatrix4(Rp);
  pose[P.PX] = grip[0] - off.x; pose[P.PY] = grip[1] - off.y; pose[P.PZ] = grip[2] - off.z;
  return pose;
}
// a closed fist: fingers wrap the handle lying across the palm, the thumb comes over the index and middle fingers
const FIST = { 0: fing(1.5, 0.85, 0.75, 1.55, 0.85, 0.75, 1.6, 0.85, 0.75, 1.62, 0.85, 0.75), TH_OUT: 0.1, TH_C0: 0.7, TH_C1: 0.7, TH_C2: 0.5, TH_TW: -0.6, SPREAD: 0 };
const FIST_SHRINK = 0.3;   // acceptance M6 #11: the closed fist on a pick or sword was wider than the guard (a boxing glove)
const GRIP = { HX: 0.0, HY: 0.03, HZ: -0.074, HRX: 0, HRZ: -Math.PI / 2 };
export const POSES = {
  // relaxed loose fist, the palm turned in toward the body and the back of the hand out (M7 acceptance: the open palm-up hand
  // read as begging); the whole arm enters from the lower right
  empty: mk({ 0: fing(1.05, 1.0, 0.55, 1.12, 1.05, 0.55, 1.2, 1.05, 0.55, 1.28, 1.05, 0.55), TH_OUT: 0.15, TH_C0: 0.55, TH_C1: 0.45, TH_C2: 0.3, TH_TW: -0.3, SPREAD: 0.0, PITCH: 0.35, YAW: 0.49, ROLL: 2.35, PX: 0.31, PY: -0.27, PZ: -0.16, WRIST: -0.05, HX: 0, HY: 0.05, HZ: -0.1 }),
  // block lying flat on the palm (bottom face on the palm), fingers bent up its front face, thumb along its side
  block: mk({ 0: fing(1.15, 0.35, 0.2, 1.2, 0.35, 0.2, 1.25, 0.35, 0.2, 1.3, 0.35, 0.2), TH_OUT: 0.55, TH_C0: 0.3, TH_C1: 0.2, TH_C2: 0.1, TH_TW: 0.4, SPREAD: 0.0, PITCH: 0.5, YAW: 0.49, ROLL: 0.5, PX: 0.3, PY: -0.345, PZ: -0.188, WRIST: 0.1, HX: 0.0, HY: PALM.y, HZ: -0.045 }),
  // tools and swords: handle in the fist, the head / blade forward and up toward the upper middle of the screen
  tool: aim(mk({ ...FIST, ...GRIP, HRY: 0.35, WRIST: -0.15, HS: FIST_SHRINK }), [-0.2, 0.45, -0.85], [0.85, 0.15, -0.2], [0.25, -0.17, -0.47]),
  // a torch held upright in the fist, the flame at the right of the view
  torch: aim(mk({ ...FIST, ...GRIP, HRX: 0.1, HRY: 1.05, WRIST: 0.6 }), [-0.18, 0.95, -0.25], [0.9, 0.2, 0.0], [0.24, -0.11, -0.42]),
  // crossbow: the fist on its pistol grip, the stock pointing straight down the crosshair from the lower right
  crossbow: aim(mk({ ...FIST, ...GRIP, HRX: 0, HRY: 0.4, WRIST: -0.5 }), [0, 1, 0], [0.03, 0, 1], [0.21, -0.165, -0.43]),
  // M8 guns: the arm is placed by gun-view.js (rig.ext), these only set the fingers, the wrist and the held anchor.
  // gun: the fist on a pistol grip with the index finger straighter, on the trigger; gunL: the support hand cupped round a
  // handguard (a wider fist); gunMag: the support hand pinching a magazine or a shell
  gun: mk({ ...FIST, 0: fing(0.95, 0.75, 0.45, 1.55, 0.85, 0.75, 1.6, 0.85, 0.75, 1.62, 0.85, 0.75), ...GRIP, HRX: 0, HRY: 0.4, WRIST: -0.5, HS: FIST_SHRINK }),
  gunL: mk({ ...FIST, 0: fing(1.05, 0.7, 0.45, 1.15, 0.7, 0.45, 1.2, 0.7, 0.45, 1.25, 0.7, 0.45), TH_OUT: 0.25, TH_C0: 0.45, TH_C1: 0.35, ...GRIP, HRX: 0, HRY: 0.2, WRIST: -0.2, HS: FIST_SHRINK }),
  gunMag: mk({ ...FIST, 0: fing(0.75, 0.6, 0.4, 0.85, 0.6, 0.4, 1.0, 0.7, 0.45, 1.1, 0.75, 0.5), TH_OUT: 0.35, TH_C0: 0.4, TH_C1: 0.3, ...GRIP, HRX: 0, HRY: 0.2, WRIST: -0.2, HS: FIST_SHRINK }),
};

function buildHand() {
  const b = new MeshBuilder();
  cbox(b, [-PALM.x, -PALM.y, PALM.z0], [PALM.x, PALM.y, PALM.z1], (ix, iy, iz) => skinAt(ix, iy, iz, iy ? 1 : -1, iz ? 0.94 : 1), 0.3, 0.97);
  box(b, [0.026, -0.006, -0.068], [0.058, PALM.y + 0.008, -0.008], (ix, iy, iz) => skinAt(ix, iy, iz + 3, 1, 1.02));   // thenar pad (base of the thumb, palm side)
  const nStatic = b.count, segs = [];
  FINGERS.forEach((f, fi) => f.len.forEach((L, j) => { const v0 = b.count; segment(b, FW, FT * (1 - 0.06 * j), L, fi * 2 + j, j === 1); segs.push({ f: fi, j, v0, v1: b.count }); }));
  THUMB.len.forEach((L, j) => { const v0 = b.count; segment(b, THUMB.w * (1 - 0.05 * j), THUMB.t, L, 9 + j, j === 1); segs.push({ f: 4, j, v0, v1: b.count }); });
  return { b, nStatic, segs };
}

// ---------------------------------------------------------------------------------------------------------------------
const sm01 = (a, b, x) => sm((x - a) / (b - a));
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
    this._m = new THREE.Matrix4(); this._t = new THREE.Matrix4(); this.t = 0; this.swing = 0; this.dip = 0;
    this._w = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler();
    this._skin(); this._xform(0, 0, 0, 0);
  }
  // Addendum 20: the character's skin tone on the hand and the wrist (vertices built by skinAt), scaled from the rest colours
  setSkinTone(hex) {
    const t = col(hex), k = [t[0] / SKIN[0], t[1] / SKIN[1], t[2] / SKIN[2]];
    for (const g of [this.skinGeo, this.clothGeo]) {
      const sk = g.userData.skin; if (!sk) continue; const a = g.attributes.color; g.userData.rest ||= Float32Array.from(a.array);
      const r = g.userData.rest, d = a.array; for (let i = 0; i < sk.length; i++) if (sk[i]) for (let j = 0; j < 3; j++) d[i * 3 + j] = r[i * 3 + j] * k[j];
      a.needsUpdate = true;
    }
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
        if (s.f < 4) { m.makeTranslation(FINGERS[s.f].x, FY, MCP_Z); t.makeRotationY(-c[P.SPREAD] * (1.5 - s.f) * 0.18); m.multiply(t); }
        else { m.makeTranslation(THUMB.base[0], THUMB.base[1], THUMB.base[2]); t.makeRotationY(-c[P.TH_OUT]); m.multiply(t); t.makeRotationZ(-c[P.TH_TW]); m.multiply(t); }
      }
      const a = s.f < 4 ? (s.j === 0 ? c[s.f * 3] : c[s.f * 3 + 1] + c[s.f * 3 + 2]) : (s.j === 0 ? c[P.TH_C0] : c[P.TH_C1] + c[P.TH_C2]);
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
  // swing: 1 at the start of a strike, 0 at rest. A block or the bare hand punches forward (about the elbow). Tools slash and
  // the crossbow kicks: those turn the whole arm about the wrist in camera space (the elbow sits off screen, a turn about it
  // would throw the hand out of the frame): lift up-right, cut down and across to the lower left, follow through; the crossbow
  // kicks back and muzzle-up, and dips while it is spanned (this.dip, set by the view model).
  _xform(swing, bx, by, bz) {
    const c = this.cur, sw = Math.min(1, Math.max(0, swing)), u = 1 - sw;
    if (this.ext) {   // M8: a gun places the elbow pivot itself (gun-view.js solves it from the grip); only the wrist and the skin here
      this.wristG.rotation.set(c[P.WRIST], 0, 0);
      const k = 1 - c[P.HS]; this.skinMesh.scale.set(k, k, k); this.skinMesh.position.set(c[P.HX] * c[P.HS], c[P.HY] * c[P.HS], c[P.HZ] * c[P.HS]);
      this.held.position.set(c[P.HX], c[P.HY], c[P.HZ]); this.held.rotation.set(c[P.HRX], c[P.HRY], c[P.HRZ]); return;
    }
    let px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, wr = 0, cx = 0, cz = 0, dx = 0, dy = 0, dz = 0;
    if (this.kind === 'tool') {
      if (sw > 0) {
        const lift = sm01(0, 0.2, u) * (1 - sm01(0.2, 0.36, u)), cut = sm01(0.18, 0.42, u) * (1 - sm01(0.48, 0.9, u));
        cx = 0.3 * lift - 1.15 * cut; cz = -0.3 * lift + 0.38 * cut; dx = 0.02 * lift - 0.15 * cut; dy = 0.03 * lift - 0.11 * cut; dz = 0.01 * lift - 0.02 * cut; wr = 0.15 * lift - 0.25 * cut;
      }
    } else if (this.kind === 'crossbow') {
      const k = sw > 0 ? sm01(0, 0.06, u) * (1 - sm01(0.06, 0.7, u)) : 0, d = this.dip;
      cx = 0.16 * k - 0.28 * d; cz = 0.18 * d; dy = 0.008 * k - 0.025 * d; dz = 0.03 * k;
    } else if (sw > 0) {
      const s = Math.sin(sw * Math.PI), s2 = Math.sin(Math.min(1, Math.max(0, sw * 1.3 - 0.12)) * Math.PI);
      py = -s * 0.015; pz = -s * 0.04; rx = -s * 0.2; ry = s * 0.2; wr = -s2 * 0.55;
    }
    const pv = this.pivot;
    pv.position.set(c[P.PX] + bx + px, c[P.PY] + by + py, c[P.PZ] + bz + pz);
    pv.rotation.set(c[P.PITCH] + rx, c[P.YAW] + ry, c[P.ROLL] + rz);
    if (cx !== 0 || cz !== 0) {   // turn about the wrist, in camera space
      const w = this._w.set(0, 0, -ARM_LEN).applyQuaternion(pv.quaternion).add(pv.position);
      this._q.setFromEuler(this._e.set(cx, 0, cz)); pv.quaternion.premultiply(this._q);
      pv.position.sub(w).applyQuaternion(this._q).add(w);
    }
    pv.position.x += dx; pv.position.y += dy; pv.position.z += dz;
    this.wristG.rotation.set(c[P.WRIST] + wr, 0, 0);
    { const k = 1 - c[P.HS]; this.skinMesh.scale.set(k, k, k); this.skinMesh.position.set(c[P.HX] * c[P.HS], c[P.HY] * c[P.HS], c[P.HZ] * c[P.HS]); }   // shrink the skin about the grip: the held item keeps its size
    this.held.position.set(c[P.HX], c[P.HY], c[P.HZ]); this.held.rotation.set(c[P.HRX], c[P.HRY], c[P.HRZ]);
  }
  update(dt, swing = 0, bx = 0, by = 0) {
    const k = 1 - Math.exp(-dt * 30), c = this.cur, g = this.tgt; let moved = false;
    for (let i = 0; i < P.N; i++) { const d = g[i] - c[i]; if (d !== 0) { c[i] = Math.abs(d) < 1e-5 ? g[i] : c[i] + d * k; if (i < P.PITCH || i === P.TH_TW) moved = true; } }
    if (moved) this._skin();
    this.t += dt;
    this._xform(swing, bx, by + Math.sin(this.t * 1.6) * 0.0012, 0);
    if (!this.ext) this.pivot.rotation.x += Math.sin(this.t * 1.6) * 0.004;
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
    handle(b, 0.08);
    blob(b, [0, -0.078, 0], [0.019, 0.019, 0.016], mul(head, 0.8), 6);   // pommel
    loftTube(b, [-0.064, 0.064].map(z => ({ c: [0, 0.09, z], rx: 0.013, ry: 0.0095, n: 3.5, col: dark })), 8, { side: [1, 0, 0], up: [0, 1, 0], capStart: 0.007, capEnd: 0.007 });
    const L = [[0.09, 0.024], [0.32, 0.022], [0.39, 0.015], [0.425, 0.004]];   // ~3 x the palm: M7 acceptance, the 0.49 m blade reached the top of the frame
    loftTube(b, L.map(([y, w], i) => ({ c: [0, y, 0], rx: 0.0055, ry: w, col: (th, sy) => mul(head, i === 3 ? 1.2 : (Math.abs(Math.sin(th)) < 0.2 ? 0.75 : 1.08) * (0.94 + 0.1 * hash(y * 40, sy, 2))) })), 4, { side: [1, 0, 0], up: [0, 0, 1], capEnd: 0.008 });
  } else {
    handle(b, 0.29);
    if (type === 'pick') {
      // M8 polish: the head spans 0.19 m (was 0.236, ~0.55 of the frame's height in hand): about two thirds of the handle
      const W = 0.095, zs = [-1, -0.76, -0.5, -0.25, 0, 0.25, 0.5, 0.76, 1].map(f => f * W);
      loftTube(b, zs.map((z, i) => ({ c: [0, 0.278 - 0.04 * Math.pow(z / W, 2), z], rx: 0.011, ry: 0.0065 + 0.012 * (1 - Math.pow(Math.abs(z) / W, 1.5)), col: (th, sy) => mul(head, (0.96 + 0.08 * sy) * (Math.abs(z) > W * 0.72 ? 1.15 : 1) * (0.95 + 0.07 * hash(z * 50, sy, 3))) })), 6, { side: [1, 0, 0], up: [0, 1, 0], capStart: 0.007, capEnd: 0.007 });
    } else if (type === 'axe') plate(b, [[-0.016, 0.15], [0.03, 0.142], [0.108, 0.105], [0.118, 0.19], [0.108, 0.275], [0.03, 0.238], [-0.016, 0.23]], 0.022, hc);
    else if (type === 'shovel') plate(b, [[-0.032, 0.19], [0.032, 0.19], [0.05, 0.245], [0.046, 0.315], [0.0, 0.352], [-0.046, 0.315], [-0.05, 0.245]], 0.016, hc);
    else plate(b, [[-0.014, 0.29], [0.095, 0.29], [0.13, 0.272], [0.13, 0.19], [0.098, 0.2], [0.02, 0.238], [-0.014, 0.238]], 0.018, hc);
  }
  const g = b.geometry(); toolCache.set(key, g); return g;
}
// ---------------------------------------------------------------------------------------------------------------------
// Nỏ Tre (bamboo crossbow). Frame: the pistol grip along +y with its centre at the origin (the held anchor, like a tool
// handle), the stock above it running forward along -z, the prod (bow) across x at the front, the string from the prod tips
// back to the nock. body / bolt are static geometries; the string is one small dynamic geometry re-posed in place by
// poseCrossbowString (draw and release, no allocation).
const BAMBOO = col(0xc9b264), BAMBOO_D = col(0x8f7a3a), DARKWOOD = col(0x5a3a22), CORD = col(0x3b2a1a), IRON = col(0x5d6168), STRING = col(0xe9dfc6);
export const XB = { tipX: 0.25, tipY: 0.074, tipZ: -0.152, nockY: 0.087, drawnZ: 0.022, restZ: -0.162, stockY: 0.062 };
let xbCache = null;
export function buildCrossbowGeometry() {
  if (xbCache) return xbCache;
  const b = new MeshBuilder(), sy = XB.stockY;
  // stock: a bamboo culm with darker swollen nodes
  const nodes = [0.085, -0.02, -0.12, -0.2], zs = [0.135];
  for (const n of nodes) zs.push(n + 0.012, n, n - 0.012); zs.push(-0.255);
  loftTube(b, zs.map(z => { const node = nodes.some(n => Math.abs(n - z) < 1e-6);
    return { c: [0, sy, z], rx: node ? 0.0195 : 0.017, ry: node ? 0.0225 : 0.02, n: 4, col: (th, s) => mul(node ? BAMBOO_D : BAMBOO, (0.86 + 0.14 * s) * (1 + 0.04 * hash(z * 30, th, 1))) }; }), 8, { side: [1, 0, 0], up: [0, 1, 0], capStart: 0.003, capEnd: 0.003 });
  box(b, [-0.006, sy + 0.0185, -0.255], [0.006, sy + 0.0215, 0.03], mul(BAMBOO_D, 0.7));   // the bolt's rail groove along the top
  box(b, [-0.0195, sy - 0.0225, 0.128], [0.0195, sy + 0.0225, 0.142], BAMBOO_D);   // butt: the culm's closing node
  box(b, [-0.014, -0.058, -0.017], [0.014, sy - 0.012, 0.017], (ix, iy, iz) => mul(DARKWOOD, (iy ? 1 : 0.85) * (iz ? 0.9 : 1)));   // pistol grip
  box(b, [-0.0035, 0.018, -0.037], [0.0035, sy - 0.015, -0.028], IRON);   // trigger
  box(b, [-0.003, 0.012, -0.066], [0.003, 0.017, -0.017], IRON);   // trigger guard
  box(b, [-0.003, 0.012, -0.068], [0.003, sy - 0.014, -0.062], IRON);
  // prod: two bamboo limbs swept back toward the tips, lashed to the stock with cord
  const xs = [-1, -0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8, 1];
  loftTube(b, xs.map(t => ({ c: [t * XB.tipX, XB.tipY, -0.218 + 0.066 * t * t], rx: 0.0085 - 0.002 * t * t, ry: 0.0135 - 0.005 * t * t, n: 3,
    col: (th, s) => mul(Math.abs(t) === 0.6 ? BAMBOO_D : BAMBOO, 0.9 + 0.12 * s) })), 6, { side: [0, 0, 1], up: [0, 1, 0], capStart: 0.004, capEnd: 0.004 });
  box(b, [-0.024, sy - 0.024, -0.236], [0.024, XB.tipY + 0.017, -0.2], (ix, iy, iz) => mul(CORD, iy ? 1 : 0.8));
  for (const sx of [-1, 1]) box(b, [sx * XB.tipX - 0.007, XB.tipY - 0.01, XB.tipZ - 0.008], [sx * XB.tipX + 0.007, XB.tipY + 0.012, XB.tipZ + 0.008], CORD);   // string nocks
  const body = b.geometry();
  // bolt: bamboo shaft, iron head, red and pale fletching
  const t = new MeshBuilder(), by = XB.nockY;
  box(t, [-0.0045, by - 0.0045, -0.272], [0.0045, by + 0.0045, XB.drawnZ - 0.004], col(0xb89a58));
  loftTube(t, [[-0.268, 0.011], [-0.29, 0.0095], [-0.318, 0.001]].map(([z, r]) => ({ c: [0, by, z], rx: r, ry: r, n: 2, col: IRON })), 4, { side: [1, 0, 0], up: [0, 1, 0], capStart: 0.002, capEnd: 0.0005 });
  box(t, [-0.0012, by + 0.004, -0.012], [0.0012, by + 0.017, XB.drawnZ - 0.006], col(0xb8322a));
  box(t, [-0.016, by - 0.0012, -0.012], [0.016, by + 0.0012, XB.drawnZ - 0.006], col(0xe6dcc8));
  const bolt = t.geometry();
  // string: two strands (tip to nock), 16 vertices, posed by poseCrossbowString
  const s = new MeshBuilder();
  for (let k = 0; k < 2; k++) box(s, [-0.0018, -0.0018, -1], [0.0018, 0.0018, 0], STRING);
  const string = s.geometry(); string.attributes.position.setUsage(THREE.DynamicDrawUsage);
  poseCrossbowString(string, XB.drawnZ);
  xbCache = { body, bolt, string, tris: (b.i.length + t.i.length + s.i.length) / 3 };
  return xbCache;
}
// strands from each prod tip to the nock at z = nz (in place). Box corners: bit 0 = side, bit 1 = up, bit 2 = tip end (z 0 vs -1)
export function poseCrossbowString(geo, nz) {
  const a = geo.attributes.position.array, h = 0.0018;
  for (let k = 0; k < 2; k++) {
    const tx = (k ? 1 : -1) * XB.tipX, ty = XB.tipY, tz = XB.tipZ, nx = 0, ny = XB.nockY - 0.002, nzz = nz;
    let dx = nx - tx, dy = ny - ty, dz = nzz - tz; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
    // the box was built along -z: its z axis runs tip (z = -1) -> nock (z = 0); u = up (y), s = up x d keeps the winding
    let ux = -dy * dx, uy = 1 - dy * dy, uz = -dy * dz; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const sx = uy * dz - uz * dy, sy2 = uz * dx - ux * dz, sz = ux * dy - uy * dx;
    for (let c = 0; c < 8; c++) {
      const ix = c & 1 ? 1 : -1, iy = c & 2 ? 1 : -1, end = c & 4;   // end bit set: z = 0 (nock); clear: z = -1 (tip)
      const bx = end ? nx : tx, byy = end ? ny : ty, bz = end ? nzz : tz, i = (k * 8 + c) * 3;
      a[i] = bx + sx * ix * h + ux * iy * h; a[i + 1] = byy + sy2 * ix * h + uy * iy * h; a[i + 2] = bz + sz * ix * h + uz * iy * h;
    }
  }
  geo.attributes.position.needsUpdate = true;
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
export function buildSpriteGeometry(rgba, w, h, px = 0.0085, depth = 0.006, metal = false, sideCol = null) {   // sideCol: linear rgb that replaces the icon colour on the four side faces (bloxd: black extrusion)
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
      const col = sideCol || c(x, y), x0 = X(x), x1 = X(x + 1), y0 = Y(y + 1), y1 = Y(y);
      if (!on(x, y - 1)) quad([x0, y1, z], [x1, y1, z], [x1, y1, -z], [x0, y1, -z], col, 0.95);
      if (!on(x, y + 1)) quad([x0, y0, -z], [x1, y0, -z], [x1, y0, z], [x0, y0, z], col, 0.5);
      if (!on(x - 1, y)) quad([x0, y0, -z], [x0, y0, z], [x0, y1, z], [x0, y1, -z], col, 0.7);
      if (!on(x + 1, y)) quad([x1, y0, z], [x1, y0, -z], [x1, y1, -z], [x1, y1, z], col, 0.8);
    }
  }
  return b.geometry();
}

// ---------------------------------------------------------------------------------------------------------------------
// Nỏ Hơi (M6, C-8.10: the steam ballista). Same frame and string/nock positions as Nỏ Tre (XB), so the draw-and-release pose,
// the bolt slide and poseCrossbowString are shared; the body is a heavier steam-age build: a steel stock with a brass
// boiler slung under it, a steam bottle behind the grip, a copper feed pipe, a pressure gauge and a small cog on the side,
// a thick steel prod with brass tip caps. Appended after the other builders; no existing function is touched.
const STEEL = col(0x9aa3ad), STEEL_D = col(0x565d66), BRASS = col(0xc99a3a), BRASS_D = col(0x8a6a24), COPPER = col(0xb8683a), GLASS = col(0xd8f0f0), RED = col(0xb8322a);
let balCache = null;
export function buildBallistaGeometry() {
  if (balCache) return balCache;
  const b = new MeshBuilder(), sy = XB.stockY, ring = (c, rx, ry, color, n = 3) => ({ c, rx, ry, n, col: color });
  const tone = (base, k = 1) => (th, s) => mul(base, (0.82 + 0.2 * s) * k);
  // stock: a steel bar (squarish section) with darker flats, a brass butt plate
  loftTube(b, [0.14, 0.1, 0, -0.1, -0.2, -0.255].map(z => ring([0, sy, z], z > 0.09 ? 0.024 : 0.021, z > 0.09 ? 0.027 : 0.023, tone(STEEL, 1 + 0.03 * hash(z * 40, 1, 2)), 5)), 8, { side: [1, 0, 0], up: [0, 1, 0], capStart: 0.003, capEnd: 0.003 });
  box(b, [-0.026, sy - 0.029, 0.138], [0.026, sy + 0.03, 0.15], (ix, iy) => mul(BRASS, iy ? 1 : 0.8));   // butt plate
  box(b, [-0.007, sy + 0.021, -0.255], [0.007, sy + 0.027, 0.04], mul(STEEL_D, 0.8));   // bolt rail groove
  box(b, [-0.004, sy + 0.022, 0.09], [0.004, sy + 0.05, 0.098], STEEL_D); box(b, [-0.012, sy + 0.048, 0.088], [0.012, sy + 0.054, 0.1], mul(STEEL_D, 1.2));   // rear sight post
  // grip (dark wood with a brass cap) and trigger
  box(b, [-0.015, -0.062, -0.019], [0.015, sy - 0.012, 0.019], (ix, iy, iz) => mul(col(0x4a2f1c), (iy ? 1 : 0.85) * (iz ? 0.9 : 1)));
  box(b, [-0.016, -0.067, -0.02], [0.016, -0.058, 0.02], BRASS_D);
  box(b, [-0.0035, 0.018, -0.04], [0.0035, sy - 0.015, -0.031], STEEL_D); box(b, [-0.003, 0.012, -0.07], [0.003, 0.017, -0.02], STEEL_D); box(b, [-0.003, 0.012, -0.071], [0.003, sy - 0.014, -0.065], STEEL_D);
  // boiler: a brass cylinder slung under the forward stock, two dark bands, domed ends
  const bz = [-0.04, -0.046, -0.07, -0.1, -0.13, -0.16, -0.19, -0.215, -0.221], by = sy - 0.043;
  loftTube(b, bz.map((z, i) => { const band = i === 3 || i === 5, end = i === 0 || i === bz.length - 1; return ring([0, by, z], end ? 0.012 : band ? 0.03 : 0.027, end ? 0.012 : band ? 0.03 : 0.027, (th, s) => mul(band ? BRASS_D : BRASS, (0.8 + 0.3 * s) * (1 + 0.05 * hash(z * 30, th, 3))), 2); }), 12, { side: [1, 0, 0], up: [0, 1, 0], capStart: 0.004, capEnd: 0.004 });
  box(b, [-0.006, by + 0.026, -0.138], [0.006, by + 0.04, -0.122], BRASS_D);   // filler cap on the boiler
  // steam bottle behind the grip, strapped to the stock
  loftTube(b, [0.04, 0.046, 0.07, 0.1, 0.126, 0.132].map((z, i) => ring([0, sy - 0.036, z], i === 0 || i === 5 ? 0.012 : 0.02, i === 0 || i === 5 ? 0.012 : 0.02, (th, s) => mul(STEEL, 0.75 + 0.3 * s), 2)), 10, { side: [1, 0, 0], up: [0, 1, 0], capStart: 0.003, capEnd: 0.003 });
  box(b, [-0.023, sy - 0.026, 0.074], [0.023, sy - 0.016, 0.082], BRASS_D); box(b, [-0.023, sy - 0.026, 0.104], [0.023, sy - 0.016, 0.112], BRASS_D);
  // copper pipe from the boiler up the right side of the stock to the prod, and a pipe from the bottle to the boiler
  box(b, [0.019, sy - 0.012, -0.22], [0.027, sy - 0.004, -0.04], (ix, iy) => mul(COPPER, iy ? 1.1 : 0.85)); box(b, [0.019, sy - 0.012, -0.228], [0.027, sy + 0.016, -0.22], COPPER);
  box(b, [0.0, sy - 0.046, 0.0], [0.008, sy - 0.039, 0.04], COPPER);   // joins the bottle to the boiler under the grip
  // pressure gauge on the left of the stock: a brass bezel, a pale face and a red needle (rings stacked along -x)
  loftTube(b, [-0.022, -0.03, -0.034].map((x, i) => ({ c: [x, sy + 0.004, -0.075], rx: i === 2 ? 0.011 : 0.014, ry: i === 2 ? 0.011 : 0.014, n: 2, col: i === 2 ? GLASS : BRASS })), 12, { side: [0, 0, 1], up: [0, 1, 0], capStart: 0.001, capEnd: 0.001 });
  box(b, [-0.0355, sy + 0.0035, -0.0775], [-0.0335, sy + 0.0045, -0.0685], RED); box(b, [-0.0355, sy + 0.0035, -0.0775], [-0.0335, sy + 0.0105, -0.0765], RED);
  // a small cog on the right of the boiler (a disc and four teeth), turning nothing but looking busy
  loftTube(b, [0.029, 0.035].map(x => ({ c: [x, by, -0.1], rx: 0.013, ry: 0.013, n: 2, col: BRASS_D })), 10, { side: [0, 0, 1], up: [0, 1, 0], capStart: 0.001, capEnd: 0.001 });
  for (const [dz, dy] of [[0.016, 0], [-0.016, 0], [0, 0.016], [0, -0.016]]) box(b, [0.03, by + dy - 0.004, -0.1 + dz - 0.004], [0.034, by + dy + 0.004, -0.1 + dz + 0.004], BRASS);
  // prod: thick steel limbs swept back, brass block at the centre and brass tip caps with pulleys
  const xs = [-1, -0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8, 1];
  loftTube(b, xs.map(t => ({ c: [t * XB.tipX, XB.tipY, -0.218 + 0.066 * t * t], rx: 0.0125 - 0.003 * t * t, ry: 0.0185 - 0.007 * t * t, n: 3, col: (th, s) => mul(Math.abs(t) === 0.6 || Math.abs(t) === 0.8 ? BRASS_D : STEEL, 0.85 + 0.16 * s) })), 6, { side: [0, 0, 1], up: [0, 1, 0], capStart: 0.004, capEnd: 0.004 });
  box(b, [-0.03, sy - 0.026, -0.244], [0.03, XB.tipY + 0.024, -0.2], (ix, iy) => mul(BRASS, iy ? 1.05 : 0.8));
  for (const sx of [-1, 1]) { box(b, [sx * XB.tipX - 0.012, XB.tipY - 0.014, XB.tipZ - 0.013], [sx * XB.tipX + 0.012, XB.tipY + 0.018, XB.tipZ + 0.013], BRASS); box(b, [sx * XB.tipX - 0.006, XB.tipY + 0.016, XB.tipZ - 0.01], [sx * XB.tipX + 0.006, XB.tipY + 0.024, XB.tipZ + 0.01], BRASS_D); }
  const body = b.geometry();
  // bolt: a heavy bolt, steel shaft, a brass-ringed steel head, red and pale fletching
  const t = new MeshBuilder(), bb = XB.nockY;
  box(t, [-0.0065, bb - 0.0065, -0.27], [0.0065, bb + 0.0065, XB.drawnZ - 0.004], col(0x7a828c));
  loftTube(t, [[-0.262, 0.014], [-0.285, 0.0125], [-0.322, 0.0015]].map(([z, r]) => ({ c: [0, bb, z], rx: r, ry: r, n: 2, col: STEEL })), 6, { side: [1, 0, 0], up: [0, 1, 0], capStart: 0.002, capEnd: 0.0005 });
  box(t, [-0.0085, bb - 0.0085, -0.26], [0.0085, bb + 0.0085, -0.254], BRASS);
  box(t, [-0.0014, bb + 0.005, -0.014], [0.0014, bb + 0.02, XB.drawnZ - 0.006], RED); box(t, [-0.019, bb - 0.0014, -0.014], [0.019, bb + 0.0014, XB.drawnZ - 0.006], col(0xe6dcc8));
  const bolt = t.geometry();
  // string: a thicker cord, posed by poseCrossbowString (same tips and nock as Nỏ Tre)
  const s = new MeshBuilder(); for (let k = 0; k < 2; k++) box(s, [-0.0018, -0.0018, -1], [0.0018, 0.0018, 0], col(0xd8cdb2));
  const string = s.geometry(); string.attributes.position.setUsage(THREE.DynamicDrawUsage); poseCrossbowString(string, XB.drawnZ);
  balCache = { body, bolt, string, tris: (b.i.length + t.i.length + s.i.length) / 3 };
  return balCache;
}
