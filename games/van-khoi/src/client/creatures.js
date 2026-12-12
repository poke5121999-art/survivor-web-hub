// Procedural voxel creatures for Van Khoi: 12 species, everything built from boxes in code.
// Geometry is built once per id+variant (static boxes merged per moving part, baked vertex colours), and
// materials are global singletons, so instances only own a few Groups/Meshes. Hurt flash and old-age grey swap
// in shared "twin" materials (no allocation); only die-fade clones materials, once per death.
// Convention: model faces local +z, root.rotation.y = -yaw + PI/2 so the body faces (cos yaw, 0, sin yaw).
// Origin is at the ground centre of the creature (fish: bottom of their bounding box).
import * as THREE from '../../vendor/three.module.min.js?v=20261212c';

export const SPECIES = {
  buffalo_wind: { name: 'Trâu Gió', size: [1.0, 1.5, 2.2], kind: 'quadruped' },
  duck_reed: { name: 'Vịt Lau', size: [0.3, 0.35, 0.45], kind: 'bird' },
  fox_ember: { name: 'Cáo Đuôi Lửa', size: [0.35, 0.55, 0.9], kind: 'quadruped' },
  boar_moss: { name: 'Lợn Rêu', size: [0.6, 0.8, 1.2], kind: 'quadruped' },
  crane_mist: { name: 'Hạc Sương', size: [0.5, 1.4, 0.9], kind: 'bird' },
  carp_gold: { name: 'Cá Chép Vàng', size: [0.15, 0.25, 0.6], kind: 'fish' },
  wolf_ash: { name: 'Sói Tro', size: [0.4, 0.8, 1.3], kind: 'quadruped' },
  skull_crawler: { name: 'Bò Sọ', size: [0.5, 0.4, 0.8], kind: 'crawler' },
  spore_wraith: { name: 'Hồn Bào Tử', size: [0.7, 1.6, 0.7], kind: 'floater' },
  mudling: { name: 'Bùn Lăn', size: [0.8, 0.8, 0.8], kind: 'roller' },
  lantern_ghost: { name: 'Ma Đèn', size: [0.6, 1.7, 0.6], kind: 'floater' },
  rock_crab: { name: 'Cua Đá', size: [1.0, 0.6, 0.9], kind: 'crawler' },
};

const PI = Math.PI, TAU = PI * 2, HALF = PI / 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const appr = (c, t, dt, r) => c + (t - c) * (1 - Math.exp(-r * dt));
const fract = x => x - Math.floor(x);
const hash = x => fract(Math.sin(x * 12.9898) * 43758.5453);

// ---------------------------------------------------------------- geometry builder (build time only)
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _v = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color();
const BOX = (() => { const g = new THREE.BoxGeometry(1, 1, 1); const r = { p: g.attributes.position.array, n: g.attributes.normal.array, i: g.index.array }; return r; })();
const newBuf = () => ({ pos: [], nor: [], col: [], idx: [] });

class Builder {
  constructor() { this.parts = []; this.by = {}; }
  part(name, parent, x = 0, y = 0, z = 0) {
    const p = { name, parent, pos: [x, y, z], lit: newBuf(), glow: newBuf() };
    this.parts.push(p); this.by[name] = p; return this;
  }
  // box centred at (x,y,z) in the part's local frame; o: { rx, ry, rz, glow }
  box(part, x, y, z, w, h, d, hex, o) {
    const P = this.by[part]; if (!P) throw new Error(`part "${part}" not defined`);
    const buf = o && o.glow ? P.glow : P.lit, glow = !!(o && o.glow);
    _e.set(o ? o.rx || 0 : 0, o ? o.ry || 0 : 0, o ? o.rz || 0 : 0); _q.setFromEuler(_e);
    _v.set(x, y, z); _s.set(w, h, d); _m.compose(_v, _q, _s);
    _c.setHex(hex);
    const jit = glow ? 1 : 1 + (hash(buf.pos.length * 0.37 + x * 13.1 + y * 7.7 + z * 3.3) - 0.5) * 0.09;
    const base = buf.pos.length / 3;
    for (let i = 0; i < 24; i++) {
      _v.set(BOX.p[i * 3], BOX.p[i * 3 + 1], BOX.p[i * 3 + 2]).applyMatrix4(_m);
      buf.pos.push(_v.x, _v.y, _v.z);
      _n.set(BOX.n[i * 3], BOX.n[i * 3 + 1], BOX.n[i * 3 + 2]).applyQuaternion(_q);
      buf.nor.push(_n.x, _n.y, _n.z);
      const sh = glow ? 1 : (_n.y > 0.5 ? 1.12 : _n.y < -0.5 ? 0.7 : 1) * jit;
      buf.col.push(_c.r * sh, _c.g * sh, _c.b * sh);
    }
    for (let i = 0; i < BOX.i.length; i++) buf.idx.push(base + BOX.i[i]);
    return this;
  }
  mirror(part, x, y, z, w, h, d, hex, fn) { // fn(side) -> options, drawn for side +1 (x>0) and -1
    for (const s of [1, -1]) this.box(part, x * s, y, z, w, h, d, hex, fn ? fn(s) : undefined);
    return this;
  }
  finish() {
    const mk = b => {
      if (!b.pos.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      g.setIndex(b.idx); g.computeBoundingSphere(); return g;
    };
    return this.parts.map(p => ({ name: p.name, parent: p.parent, pos: p.pos, lit: mk(p.lit), glow: mk(p.glow) }));
  }
}

// ---------------------------------------------------------------- shared materials
const LIT = new THREE.MeshLambertMaterial({ vertexColors: true });
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
const LIT_OLD = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xcfd0d8, emissive: 0x2a2a30 });
const LIT_HURT = new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xffc8c0, emissive: 0xb01810 });
const GLOW_HURT = new THREE.MeshBasicMaterial({ color: 0xff4a38 });
const MATS = [[LIT, GLOW], [LIT_OLD, GLOW], [LIT_HURT, GLOW_HURT]];

// ---------------------------------------------------------------- species builders
// Each returns { parts, cfg }. Parts with parent null hang off the rig; 'body' is the static main mesh.
function quadLegs(b, hex, hoofHex, front, back, len, w, d, hipY, o = {}) {
  const mk = (name, x, z, thick) => {
    b.part(name, null, x, hipY, z);
    b.box(name, 0, -(len - o.hoof) / 2, 0, w * thick, len - o.hoof, d * thick, hex);
    b.box(name, 0, -len + o.hoof / 2, o.hoofZ || 0.01, w * thick + 0.01, o.hoof, d * thick + (o.hoofD || 0.04), hoofHex);
  };
  mk('legFL', front[0], front[1], 1); mk('legFR', -front[0], front[1], 1);
  mk('legBL', back[0], back[1], o.backThick || 1); mk('legBR', -back[0], back[1], o.backThick || 1);
}

function buildBuffalo(v) {
  const C = v
    ? { coat: 0x6a5648, dark: 0x4c3c32, belly: 0x3a2e27, muz: 0x8d7b6b, horn: 0xeee3c4, tip: 0x5c5043, hump: 0x7a6352, hoof: 0x211a16, tuft: 0x2a211b }
    : { coat: 0x4c5560, dark: 0x373e48, belly: 0x2b3037, muz: 0x727880, horn: 0xeee3c4, tip: 0x5b5a54, hump: 0x58616d, hoof: 0x1b1d21, tuft: 0x1f2227 };
  const b = new Builder();
  b.part('body', null);
  b.box('body', 0, 0.95, -0.08, 0.92, 0.72, 1.36, C.coat);
  b.box('body', 0, 0.92, -0.6, 0.86, 0.68, 0.44, C.dark);
  b.box('body', 0, 1.36, 0.2, 0.7, 0.26, 0.6, C.hump);
  b.box('body', 0, 0.63, -0.1, 0.78, 0.1, 1.2, C.belly);
  b.part('head', null, 0, 1.1, 0.5);
  b.box('head', 0, -0.02, 0.2, 0.5, 0.5, 0.46, C.coat);
  b.box('head', 0, -0.14, 0.46, 0.42, 0.4, 0.44, C.dark);
  b.box('head', 0, -0.25, 0.72, 0.34, 0.26, 0.2, C.muz);
  for (const s of [1, -1]) {
    b.box('head', s * 0.4, 0.04, 0.38, 0.3, 0.11, 0.11, C.horn, { rz: s * 0.2 });
    b.box('head', s * 0.6, 0.12, 0.31, 0.22, 0.1, 0.1, C.horn, { ry: s * 0.5, rz: s * 0.6 });
    b.box('head', s * 0.74, 0.27, 0.2, 0.08, 0.22, 0.08, C.tip, { rx: -0.5, rz: -s * 0.2 });
    b.box('head', s * 0.33, 0.03, 0.2, 0.2, 0.07, 0.14, C.dark, { rz: -s * 0.3 });
  }
  b.part('eyes', 'head', 0, -0.08, 0.58); b.box('eyes', 0.215, 0, 0, 0.03, 0.06, 0.06, 0x14110f); b.box('eyes', -0.215, 0, 0, 0.03, 0.06, 0.06, 0x14110f);
  quadLegs(b, C.coat, C.hoof, [0.3, 0.38], [0.3, -0.6], 0.62, 0.22, 0.24, 0.62, { hoof: 0.12, hoofD: 0.04, backThick: 1.05 });
  b.part('tail', null, 0, 1.2, -0.82);
  b.box('tail', 0, -0.28, -0.03, 0.07, 0.56, 0.07, C.dark); b.box('tail', 0, -0.6, -0.03, 0.13, 0.16, 0.13, C.tuft);
  return { parts: b.finish(), cfg: { stride: 2.0, legAmp: 0.5, bob: 0.03, headRest: 0.22, headBob: 0.06, eatDown: 0.75, sleepHead: 0.35, tailRest: 0.2, tailAmp: 0.3, drop: 0.42, atk: 1.0, lunge: 0.3, disp: 'toss' } };
}

function buildDuck(v) {
  const C = v
    ? { b: 0x9a8a6c, dk: 0x5c5036, l: 0xd2c29a, head: 0x3f6a4a, teal: 0x2f7fb0, bill: 0xd9b23a, leg: 0xe29a3a }
    : { b: 0x8a6a3c, dk: 0x5d4526, l: 0xc8a96c, head: 0x6a5230, teal: 0x24b3a2, bill: 0xe3a53a, leg: 0xe0842c };
  const b = new Builder();
  b.part('body', null);
  b.box('body', 0, 0.14, -0.03, 0.24, 0.16, 0.32, C.b);
  b.box('body', 0, 0.145, 0.1, 0.22, 0.17, 0.12, C.l);
  b.box('body', 0, 0.225, -0.04, 0.2, 0.03, 0.26, C.dk);
  b.box('body', 0, 0.185, -0.21, 0.1, 0.05, 0.1, C.dk, { rx: 0.3 });
  b.part('neck', null, 0, 0.2, 0.13); b.box('neck', 0, 0.04, 0.01, 0.09, 0.09, 0.09, C.l);
  b.part('head', 'neck', 0, 0.085, 0.02);
  b.box('head', 0, 0.03, 0.03, 0.115, 0.1, 0.12, C.head); b.box('head', 0, 0.015, 0.12, 0.07, 0.025, 0.09, C.bill); b.box('head', 0, 0.075, 0.03, 0.08, 0.02, 0.08, C.dk);
  b.part('eyes', 'head', 0, 0.045, 0.07); b.box('eyes', 0.058, 0, 0, 0.015, 0.028, 0.028, 0x111111); b.box('eyes', -0.058, 0, 0, 0.015, 0.028, 0.028, 0x111111);
  for (const s of [1, -1]) {
    b.part(s > 0 ? 'wingL' : 'wingR', null, s * 0.125, 0.21, 0.1);
    b.box(s > 0 ? 'wingL' : 'wingR', 0, 0, -0.1, 0.04, 0.09, 0.22, C.b);
    b.box(s > 0 ? 'wingL' : 'wingR', s * 0.022, 0, -0.12, 0.012, 0.05, 0.08, C.teal);
    b.part(s > 0 ? 'legL' : 'legR', null, s * 0.05, 0.075, 0);
    b.box(s > 0 ? 'legL' : 'legR', 0, -0.035, 0, 0.03, 0.07, 0.03, C.leg); b.box(s > 0 ? 'legL' : 'legR', 0, -0.07, 0.025, 0.06, 0.012, 0.07, C.leg);
  }
  return { parts: b.finish(), cfg: { stride: 0.35, legAmp: 0.7, bob: 0.008, neckRest: -0.1, neckBob: 0.2, headRest: 0.1, flapHz: 17, flyNeck: 0.5, tuck: 1.0, eatNeck: 1.1, eatHead: 0.4, sleepNeck: 0.9, atkNeck: 0.9, swimDrop: 0.05, dispSpread: 0.9, foldOne: 0, sleepLeg: 0.8, dispHop: 0.04 } };
}

function buildFox(v) {
  const C = v
    ? { fur: 0x9a5a38, dark: 0x3a2a24, cream: 0xe8d9bf, ember: 0xffa21f, ember2: 0xfff0a0 }
    : { fur: 0xcf6a2a, dark: 0x2a1c18, cream: 0xf3e6cf, ember: 0xff5a14, ember2: 0xffd35a };
  const b = new Builder();
  b.part('body', null);
  b.box('body', 0, 0.28, -0.02, 0.2, 0.2, 0.4, C.fur);
  b.box('body', 0, 0.285, -0.2, 0.22, 0.22, 0.18, C.fur);
  b.box('body', 0, 0.25, 0.13, 0.17, 0.16, 0.14, C.cream);
  b.part('head', null, 0, 0.34, 0.2);
  b.box('head', 0, 0.0, 0.04, 0.18, 0.2, 0.15, C.cream);
  b.box('head', 0, 0.05, 0.13, 0.17, 0.14, 0.14, C.fur);
  b.box('head', 0, 0.02, 0.26, 0.09, 0.08, 0.14, C.cream);
  b.box('head', 0, 0.035, 0.34, 0.05, 0.05, 0.03, C.dark);
  for (const s of [1, -1]) { b.box('head', s * 0.06, 0.15, 0.09, 0.05, 0.1, 0.035, C.fur, { rz: -s * 0.12 }); b.box('head', s * 0.065, 0.2, 0.09, 0.04, 0.07, 0.03, C.dark, { rz: -s * 0.12 }); }
  b.part('eyes', 'head', 0, 0.075, 0.205); b.box('eyes', 0.062, 0, 0, 0.025, 0.03, 0.02, 0x16100c); b.box('eyes', -0.062, 0, 0, 0.025, 0.03, 0.02, 0x16100c);
  quadLegs(b, C.fur, C.dark, [0.075, 0.14], [0.08, -0.2], 0.2, 0.065, 0.07, 0.2, { hoof: 0.06, hoofD: 0.02 });
  b.part('tail', null, 0, 0.3, -0.3);
  b.box('tail', 0, 0, -0.1, 0.13, 0.13, 0.22, C.fur); b.box('tail', 0, 0, -0.26, 0.15, 0.15, 0.13, C.fur);
  b.part('tailTip', 'tail', 0, 0, -0.32);
  b.box('tailTip', 0, 0, -0.07, 0.13, 0.13, 0.13, C.ember, { glow: true }); b.box('tailTip', 0, 0, -0.14, 0.08, 0.08, 0.08, C.ember2, { glow: true });
  return { parts: b.finish(), cfg: { stride: 0.9, legAmp: 0.65, bob: 0.025, headRest: 0.08, headBob: 0.08, eatDown: 0.75, sleepHead: 0.7, tailRest: 0.45, tailAmp: 0.22, drop: 0.14, atk: 0.9, lunge: 0.2, disp: 'hop' } };
}

function buildBoar(v) {
  const C = v
    ? { fur: 0x6c675b, dark: 0x453f37, snout: 0x8a6a5c, ridge: 0x6f9a4a, ridge2: 0x9bc462, tusk: 0xf0e6c8, hoof: 0x1f1a16 }
    : { fur: 0x5b4636, dark: 0x3b2c22, snout: 0x7a5646, ridge: 0x4f8a3a, ridge2: 0x86b550, tusk: 0xf0e6c8, hoof: 0x1f1a16 };
  const b = new Builder();
  b.part('body', null);
  b.box('body', 0, 0.46, -0.05, 0.5, 0.44, 0.72, C.fur);
  b.box('body', 0, 0.5, 0.15, 0.56, 0.5, 0.4, C.dark);
  b.box('body', 0, 0.46, -0.32, 0.5, 0.42, 0.26, C.fur);
  b.box('body', 0, 0.74, 0.18, 0.14, 0.1, 0.24, C.ridge); b.box('body', 0, 0.71, -0.06, 0.13, 0.1, 0.22, C.ridge); b.box('body', 0, 0.68, -0.3, 0.12, 0.09, 0.2, C.ridge);
  b.box('body', 0.15, 0.68, 0.06, 0.12, 0.03, 0.12, C.ridge2); b.box('body', -0.14, 0.66, -0.2, 0.1, 0.03, 0.1, C.ridge2);
  b.part('head', null, 0, 0.5, 0.26);
  b.box('head', 0, -0.02, 0.16, 0.38, 0.36, 0.34, C.dark);
  b.box('head', 0, -0.09, 0.38, 0.22, 0.2, 0.14, C.snout); b.box('head', 0, -0.09, 0.46, 0.2, 0.18, 0.03, C.dark);
  for (const s of [1, -1]) { b.box('head', s * 0.1, -0.12, 0.47, 0.04, 0.11, 0.04, C.tusk, { rz: -s * 0.2 }); b.box('head', s * 0.15, 0.2, 0.1, 0.12, 0.05, 0.1, C.fur, { rz: -s * 0.5 }); }
  b.box('head', 0, 0.18, 0.18, 0.12, 0.05, 0.14, C.ridge);
  b.part('eyes', 'head', 0, 0.05, 0.3); b.box('eyes', 0.195, 0, 0, 0.03, 0.045, 0.045, 0x120e0a); b.box('eyes', -0.195, 0, 0, 0.03, 0.045, 0.045, 0x120e0a);
  quadLegs(b, C.fur, C.hoof, [0.2, 0.22], [0.2, -0.27], 0.3, 0.14, 0.15, 0.3, { hoof: 0.07, hoofD: 0.02 });
  b.part('tail', null, 0, 0.6, -0.45); b.box('tail', 0, -0.03, -0.06, 0.05, 0.05, 0.13, C.dark);
  return { parts: b.finish(), cfg: { stride: 0.8, legAmp: 0.6, bob: 0.02, headRest: 0.1, headBob: 0.05, eatDown: 0.6, sleepHead: 0.3, tailRest: -0.3, tailAmp: 0.4, drop: 0.2, atk: 0.8, lunge: 0.3, disp: 'shake' } };
}

function buildWolf(v) {
  const C = v
    ? { fur: 0x585c63, saddle: 0x2d2f36, light: 0x8d9097, dark: 0x1e1f23, eye: 0xb9ffd8 }
    : { fur: 0x8a8d92, saddle: 0x4b4e55, light: 0xc3c5c6, dark: 0x25262a, eye: 0xdff6ff };
  const b = new Builder();
  b.part('body', null);
  b.box('body', 0, 0.54, 0.0, 0.3, 0.3, 0.5, C.fur);
  b.box('body', 0, 0.71, -0.02, 0.28, 0.06, 0.42, C.saddle);
  b.box('body', 0, 0.52, 0.2, 0.32, 0.34, 0.22, C.light);
  b.box('body', 0, 0.52, -0.24, 0.3, 0.3, 0.22, C.fur);
  b.part('head', null, 0, 0.6, 0.32);
  b.box('head', 0, 0.0, 0.05, 0.26, 0.28, 0.2, C.light);
  b.box('head', 0, 0.01, 0.18, 0.2, 0.2, 0.18, C.fur);
  b.box('head', 0, -0.03, 0.31, 0.11, 0.1, 0.2, C.fur); b.box('head', 0, -0.015, 0.415, 0.06, 0.05, 0.04, C.dark);
  for (const s of [1, -1]) b.box('head', s * 0.07, 0.15, 0.15, 0.06, 0.12, 0.04, C.fur, { rz: -s * 0.15 });
  b.part('eyes', 'head', 0, 0.05, 0.285);
  b.box('eyes', 0.075, 0, 0, 0.04, 0.025, 0.02, C.eye, { glow: true }); b.box('eyes', -0.075, 0, 0, 0.04, 0.025, 0.02, C.eye, { glow: true });
  quadLegs(b, C.fur, C.dark, [0.1, 0.2], [0.1, -0.26], 0.38, 0.09, 0.1, 0.4, { hoof: 0.06, hoofD: 0.05 });
  b.part('tail', null, 0, 0.62, -0.36);
  b.box('tail', 0, -0.05, -0.08, 0.1, 0.1, 0.2, C.fur); b.box('tail', 0, -0.13, -0.2, 0.09, 0.1, 0.18, C.saddle);
  return { parts: b.finish(), cfg: { stride: 1.2, legAmp: 0.7, bob: 0.025, headRest: 0.12, headBob: 0.07, eatDown: 0.8, sleepHead: 0.6, tailRest: 0.35, tailAmp: 0.18, drop: 0.28, atk: 0.9, lunge: 0.3, disp: 'howl' } };
}

function buildCrane(v) {
  const C = v
    ? { w: 0xd6dfe6, k: 0x252a32, r: 0xe0502f, leg: 0x3a3f46, beak: 0xcfc08e }
    : { w: 0xf6f7f4, k: 0x1b1e24, r: 0xd62e2e, leg: 0x2f343b, beak: 0xc9b98a };
  const b = new Builder();
  b.part('body', null);
  b.box('body', 0, 0.78, 0.0, 0.22, 0.24, 0.5, C.w);
  b.box('body', 0, 0.76, -0.34, 0.16, 0.07, 0.24, C.w, { rx: -0.15 });
  b.box('body', 0, 0.73, -0.5, 0.12, 0.05, 0.14, C.k, { rx: -0.2 });
  b.part('neck', null, 0, 0.86, 0.18);
  b.box('neck', 0, 0.12, 0, 0.09, 0.26, 0.09, C.w); b.box('neck', 0, 0.34, 0.01, 0.085, 0.2, 0.085, C.k);
  b.part('head', 'neck', 0, 0.44, 0.01);
  b.box('head', 0, 0.04, 0.04, 0.11, 0.1, 0.13, C.w); b.box('head', 0, 0.097, 0.02, 0.09, 0.03, 0.09, C.r); b.box('head', 0, 0.03, 0.18, 0.04, 0.04, 0.22, C.beak);
  b.part('eyes', 'head', 0, 0.05, 0.07); b.box('eyes', 0.047, 0, 0, 0.02, 0.025, 0.025, 0x0c0c0c); b.box('eyes', -0.047, 0, 0, 0.02, 0.025, 0.025, 0x0c0c0c);
  for (const s of [1, -1]) {
    const L = s > 0 ? 'L' : 'R';
    b.part('leg' + L, null, s * 0.06, 0.67, 0); b.box('leg' + L, 0, -0.33, 0, 0.045, 0.66, 0.045, C.leg); b.box('leg' + L, 0, -0.655, 0.035, 0.06, 0.03, 0.12, C.leg);
    b.part('wing' + L, null, s * 0.115, 0.86, 0.14); b.box('wing' + L, 0, 0, -0.12, 0.045, 0.12, 0.26, C.w);
    b.part('wing' + L + 'o', 'wing' + L, 0, 0, -0.24); b.box('wing' + L + 'o', 0, 0, -0.11, 0.04, 0.09, 0.22, C.w); b.box('wing' + L + 'o', 0, 0, -0.26, 0.04, 0.08, 0.1, C.k);
  }
  return { parts: b.finish(), cfg: { stride: 0.8, legAmp: 0.45, bob: 0.01, neckRest: -0.12, neckBob: 0.22, headRest: 0.28, flapHz: 8, flyNeck: 1.35, tuck: 1.45, eatNeck: 1.25, eatHead: 0.5, sleepNeck: 0.5, atkNeck: 0.8, swimDrop: 0.1, dispSpread: 1.3, foldOne: 1.5, sleepLeg: 0, dispHop: 0.12 } };
}

function buildCarp(v) {
  const C = v
    ? { body: 0xf1e8d2, belly: 0xfff6e4, fin: 0xee5a20, patch: 0xe8541c }
    : { body: 0xe0a52a, belly: 0xf6d78a, fin: 0xf2661c, patch: 0xc98a1c };
  const b = new Builder();
  b.part('front', null);
  b.box('front', 0, 0.12, 0.06, 0.12, 0.2, 0.26, C.body);
  b.box('front', 0, 0.045, 0.07, 0.1, 0.06, 0.24, C.belly);
  b.box('front', 0, 0.115, 0.22, 0.1, 0.16, 0.1, C.body);
  b.box('front', 0, 0.095, 0.29, 0.06, 0.05, 0.03, C.fin);
  b.box('front', 0, 0.245, 0.04, 0.02, 0.05, 0.18, C.fin);
  b.box('front', 0, 0.21, 0.0, 0.1, 0.03, 0.16, C.patch);
  if (v) b.box('front', 0, 0.2, 0.15, 0.125, 0.05, 0.1, C.patch);
  b.part('eyes', null, 0, 0.14, 0.255); b.box('eyes', 0.052, 0, 0, 0.015, 0.028, 0.028, 0x101010); b.box('eyes', -0.052, 0, 0, 0.015, 0.028, 0.028, 0x101010);
  b.part('tailA', null, 0, 0.12, -0.07); b.box('tailA', 0, 0, -0.07, 0.08, 0.14, 0.15, C.body);
  b.part('tailB', 'tailA', 0, 0, -0.14);
  b.box('tailB', 0, 0.06, -0.06, 0.015, 0.1, 0.13, C.fin, { rx: 0.2 }); b.box('tailB', 0, -0.06, -0.06, 0.015, 0.1, 0.13, C.fin, { rx: -0.2 });
  for (const s of [1, -1]) {
    const nm = s > 0 ? 'finL' : 'finR';
    b.part(nm, null, s * 0.06, 0.075, 0.2); b.box(nm, s * 0.035, 0, -0.04, 0.07, 0.015, 0.09, C.fin);
  }
  return { parts: b.finish(), cfg: { stride: 0.5, idle: 2.2, undul: 0.4 } };
}

function buildSkull(v) {
  const C = v
    ? { bone: 0xc4cfa8, bone2: 0xdfe6c8, dark: 0x16190f, eye: 0x7dff5a, leg: 0x8d9a74 }
    : { bone: 0xe2dcc6, bone2: 0xf2eedd, dark: 0x1a1612, eye: 0xff7a2a, leg: 0xb7ae94 };
  const b = new Builder();
  b.part('body', null);
  b.box('body', 0, 0.25, -0.04, 0.32, 0.22, 0.44, C.bone);
  b.box('body', 0, 0.355, -0.07, 0.26, 0.09, 0.34, C.bone2);
  b.box('body', 0, 0.2, 0.23, 0.28, 0.16, 0.12, C.bone);
  b.box('body', 0, 0.29, 0.275, 0.32, 0.045, 0.07, C.bone2);
  b.box('body', 0.08, 0.235, 0.292, 0.1, 0.09, 0.02, C.dark); b.box('body', -0.08, 0.235, 0.292, 0.1, 0.09, 0.02, C.dark);
  for (const x of [-0.09, 0, 0.09]) b.box('body', x, 0.12, 0.28, 0.045, 0.05, 0.04, C.bone2);
  b.box('body', 0, 0.17, 0.295, 0.04, 0.06, 0.02, C.dark);
  b.box('body', 0.15, 0.21, 0.2, 0.04, 0.1, 0.12, C.bone2); b.box('body', -0.15, 0.21, 0.2, 0.04, 0.1, 0.12, C.bone2);
  b.box('body', 0, 0.405, -0.2, 0.06, 0.05, 0.06, C.bone2); b.box('body', 0, 0.39, -0.3, 0.05, 0.05, 0.05, C.bone2);
  b.part('jaw', null, 0, 0.13, 0.2);
  b.box('jaw', 0, -0.01, 0.06, 0.24, 0.04, 0.1, C.bone);
  for (const x of [-0.08, 0, 0.08]) b.box('jaw', x, 0.03, 0.1, 0.04, 0.05, 0.04, C.bone2);
  b.part('eyes', null, 0, 0.235, 0.3); b.box('eyes', 0.08, 0, 0, 0.04, 0.04, 0.02, C.eye, { glow: true }); b.box('eyes', -0.08, 0, 0, 0.04, 0.04, 0.02, C.eye, { glow: true });
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? -1 : 1, z = [0.16, -0.04, -0.24][i >> 1];
    b.part('l' + i, null, s * 0.13, 0.22, z);
    b.box('l' + i, s * 0.05, 0, 0, 0.12, 0.035, 0.035, C.leg); b.box('l' + i, s * 0.105, -0.11, 0, 0.035, 0.22, 0.035, C.leg);
  }
  return { parts: b.finish(), cfg: { stride: 0.5, legAmp: 0.55, lift: 0.5, bob: 0.015, drop: 0.12 } };
}

function buildWraith(v) {
  const C = v
    ? { core: 0x38306a, a: 0xb48cff, b: 0x8fa8ff, c: 0xe0b8ff, eye: 0xeaf0ff }
    : { core: 0x17564d, a: 0x5dffc0, b: 0x39e8d0, c: 0x9cff8a, eye: 0xd8fff0 };
  const b = new Builder();
  b.part('core', null, 0, 0.85, 0);
  b.box('core', 0, 0, 0, 0.3, 0.46, 0.3, C.core, { glow: true }); b.box('core', 0, 0.3, 0, 0.2, 0.2, 0.2, C.core, { glow: true }); b.box('core', 0, -0.3, 0, 0.14, 0.22, 0.14, C.core, { glow: true });
  b.part('eyes', null, 0, 1.14, 0.105); b.box('eyes', 0.06, 0, 0, 0.06, 0.035, 0.02, C.eye, { glow: true }); b.box('eyes', -0.06, 0, 0, 0.06, 0.035, 0.02, C.eye, { glow: true });
  const cols = [C.a, C.b, C.c, C.a, C.b, C.c, C.a];
  for (let i = 0; i < 7; i++) {
    b.part('c' + i, null, 0, 0, 0);
    const r = 0.09 + 0.04 * hash(i + 1.3);
    b.box('c' + i, 0, 0, 0, r * 1.6, r * 1.6, r * 1.6, cols[i], { glow: true, rx: 0.4, ry: 0.6 });
    b.box('c' + i, r * 1.4, r * 0.8, r * 0.5, r, r, r, cols[(i + 1) % 3 === 0 ? 0 : i % 3 === 0 ? 1 : 2], { glow: true });
    b.box('c' + i, -r * 0.9, -r * 1.1, r * 0.7, r * 0.7, r * 0.7, r * 0.7, cols[(i + 2) % 3 === 0 ? 0 : 1], { glow: true });
  }
  const R = [], Y = [];
  for (let i = 0; i < 7; i++) { R.push(0.2 + 0.12 * hash(i * 3.1 + 2)); Y.push(0.15 + i * 0.2); }
  return { parts: b.finish(), cfg: { stride: 1, R, Y } };
}

function buildMudling(v) {
  const C = v
    ? { m1: 0x4f5a3a, m2: 0x424c30, m3: 0x65724a, dry: 0x7e8a5e, dark: 0x1c2014, tooth: 0xe8e2c8 }
    : { m1: 0x6b4a2e, m2: 0x5a3d26, m3: 0x7a5535, dry: 0x93704a, dark: 0x1d130b, tooth: 0xeadfc4 };
  const b = new Builder();
  b.part('ball', null, 0, 0.4, 0);
  b.box('ball', 0, 0, 0, 0.46, 0.46, 0.46, C.m1);
  b.box('ball', 0, 0, 0, 0.44, 0.44, 0.44, C.m2, { ry: 0.785, rx: 0.6 });
  b.box('ball', 0, 0, 0, 0.42, 0.42, 0.42, C.m3, { rz: 0.785, ry: 0.3 });
  b.box('ball', 0.3, 0.2, -0.1, 0.12, 0.12, 0.12, C.dry, { ry: 0.5, rx: 0.4 }); b.box('ball', -0.28, -0.22, 0.14, 0.12, 0.12, 0.12, C.dry, { ry: 0.3 });
  b.box('ball', -0.1, 0.3, -0.25, 0.14, 0.12, 0.12, C.m3, { rz: 0.5 }); b.box('ball', 0.12, -0.3, -0.22, 0.12, 0.12, 0.12, C.m2, { rx: 0.5 });
  b.part('face', null, 0, 0.42, 0.34);
  b.box('face', 0, -0.02, 0, 0.34, 0.3, 0.1, C.m2);
  b.part('eyes', 'face', 0, 0.08, 0.06);
  b.box('eyes', 0.1, 0, 0, 0.1, 0.1, 0.03, 0xf1ecd8); b.box('eyes', -0.1, 0, 0, 0.1, 0.1, 0.03, 0xf1ecd8);
  b.box('eyes', 0.1, 0, 0.02, 0.05, 0.05, 0.02, C.dark); b.box('eyes', -0.1, 0, 0.02, 0.05, 0.05, 0.02, C.dark);
  b.box('face', 0.1, 0.17, 0.06, 0.13, 0.03, 0.03, C.dark, { rz: -0.35 }); b.box('face', -0.1, 0.17, 0.06, 0.13, 0.03, 0.03, C.dark, { rz: 0.35 });
  b.box('face', 0, -0.1, 0.06, 0.24, 0.045, 0.03, C.dark);
  b.part('jaw', 'face', 0, -0.1, 0.05);
  b.box('jaw', 0, -0.035, 0.01, 0.24, 0.06, 0.04, C.dark); b.box('jaw', 0.06, 0.0, 0.035, 0.04, 0.04, 0.02, C.tooth); b.box('jaw', -0.06, 0.0, 0.035, 0.04, 0.04, 0.02, C.tooth);
  for (const s of [1, -1]) {
    const nm = s > 0 ? 'armL' : 'armR';
    b.part(nm, null, s * 0.38, 0.45, 0.06);
    b.box(nm, s * 0.05, -0.1, 0, 0.13, 0.24, 0.13, C.m1); b.box(nm, s * 0.06, -0.25, 0.03, 0.17, 0.13, 0.17, C.m2);
  }
  return { parts: b.finish(), cfg: { stride: 0.9, R: 0.4 } };
}

function buildGhost(v) {
  const C = v
    ? { robe: 0xb4dccd, robe2: 0x8dbfae, hood: 0xdcf5ec, trim: 0x30443f, lant: 0xff7a4a, cap: 0x4a1c14, eye: 0xffd0a0 }
    : { robe: 0xcfe0f2, robe2: 0xa4bcd8, hood: 0xeaf3fb, trim: 0x2b3342, lant: 0xffb347, cap: 0x5a2418, eye: 0xfff0b0 };
  const b = new Builder(), G = { glow: true };
  b.part('body', null);
  b.box('body', 0, 0.5, 0, 0.58, 0.28, 0.46, C.robe, G);
  b.box('body', 0, 0.76, 0, 0.5, 0.3, 0.38, C.robe2, G);
  b.box('body', 0, 1.06, 0, 0.46, 0.28, 0.32, C.robe, G);
  b.box('body', 0, 0.9, 0, 0.44, 0.05, 0.35, C.trim);
  b.box('body', -0.26, 1.04, 0.04, 0.1, 0.26, 0.2, C.robe2, G);
  b.part('head', null, 0, 1.24, 0);
  b.box('head', 0, 0.14, 0, 0.3, 0.32, 0.3, C.hood, G); b.box('head', 0, 0.34, -0.03, 0.2, 0.08, 0.2, C.hood, G);
  b.box('head', 0, 0.12, 0.15, 0.2, 0.2, 0.03, 0x0a0c12);
  b.part('eyes', 'head', 0, 0.15, 0.17); b.box('eyes', 0.05, 0, 0, 0.045, 0.045, 0.02, C.eye, { glow: true }); b.box('eyes', -0.05, 0, 0, 0.045, 0.045, 0.02, C.eye, { glow: true });
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + 0.4, h = 0.2 + 0.1 * hash(i + 4);
    b.part('hem' + i, null, Math.cos(a) * 0.25, 0.37, Math.sin(a) * 0.2);
    b.box('hem' + i, 0, -h / 2, 0, 0.17, h + 0.06, 0.04, i % 2 ? C.robe2 : C.robe, { ry: -a + HALF, rz: (i % 2 ? 0.06 : -0.06), glow: true });
  }
  b.part('arm', null, 0.25, 1.12, 0.06);
  b.box('arm', 0, -0.02, 0.16, 0.12, 0.14, 0.34, C.robe2, G); b.box('arm', 0, -0.03, 0.36, 0.07, 0.07, 0.07, C.hood, G);
  b.part('lantern', 'arm', 0, -0.04, 0.37);
  b.box('lantern', 0, -0.07, 0, 0.012, 0.14, 0.012, C.trim);
  b.box('lantern', 0, -0.26, 0, 0.15, 0.2, 0.15, C.lant, { glow: true });
  b.box('lantern', 0, -0.15, 0, 0.18, 0.03, 0.18, C.cap); b.box('lantern', 0, -0.38, 0, 0.18, 0.03, 0.18, C.cap);
  b.box('lantern', 0.078, -0.26, 0.078, 0.02, 0.2, 0.02, C.cap); b.box('lantern', -0.078, -0.26, -0.078, 0.02, 0.2, 0.02, C.cap);
  return { parts: b.finish(), cfg: { stride: 1.2, hover: 0.18 } };
}

function buildCrab(v) {
  const C = v
    ? { body: 0x3f6f8f, leg: 0x2f566e, claw: 0x4f86a8, shell: 0xa9987c, shell2: 0x948467, shell3: 0xbcab8e, moss: 0x5f8f3c, moss2: 0x86b550, tip: 0xeee6d2 }
    : { body: 0xb04a30, leg: 0x93402b, claw: 0xc2552f, shell: 0x8c9097, shell2: 0x757a82, shell3: 0x9aa0a6, moss: 0x5f8f3c, moss2: 0x86b550, tip: 0xe8d9bd };
  const b = new Builder();
  b.part('body', null);
  b.box('body', 0, 0.22, 0, 0.7, 0.18, 0.55, C.body);
  b.box('body', 0, 0.38, 0, 0.74, 0.12, 0.6, C.shell);
  b.box('body', 0.05, 0.47, -0.03, 0.5, 0.1, 0.4, C.shell2);
  b.box('body', -0.15, 0.54, 0.05, 0.2, 0.06, 0.2, C.shell3);
  b.box('body', 0.2, 0.525, -0.06, 0.16, 0.03, 0.15, C.moss); b.box('body', -0.3, 0.45, 0.17, 0.16, 0.03, 0.14, C.moss2);
  b.box('body', 0.0, 0.34, 0.3, 0.06, 0.1, 0.03, C.body);
  b.part('eyes', null, 0, 0.42, 0.31); b.box('eyes', 0.1, 0, 0, 0.06, 0.06, 0.06, 0x0e0b0a); b.box('eyes', -0.1, 0, 0, 0.06, 0.06, 0.06, 0x0e0b0a);
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? -1 : 1, z = [0.12, -0.08, -0.26][i >> 1];
    b.part('l' + i, null, s * 0.33, 0.22, z);
    b.box('l' + i, s * 0.1, 0.03, 0, 0.22, 0.05, 0.05, C.leg, { rz: s * 0.25 }); b.box('l' + i, s * 0.22, -0.08, 0, 0.05, 0.2, 0.05, C.leg);
  }
  for (const s of [1, -1]) {
    const L = s > 0 ? 'L' : 'R';
    b.part('arm' + L, null, s * 0.24, 0.26, 0.28);
    b.box('arm' + L, s * 0.04, 0, 0.1, 0.14, 0.09, 0.2, C.body);
    b.part('claw' + L, 'arm' + L, s * 0.08, 0, 0.2);
    b.box('claw' + L, 0, 0, 0.11, 0.26, 0.17, 0.24, C.claw);
    b.box('claw' + L, s * 0.055, 0, 0.29, 0.09, 0.1, 0.18, C.tip);
    b.part('finger' + L, 'claw' + L, 0, 0, 0.23);
    b.box('finger' + L, -s * 0.055, 0, 0.09, 0.09, 0.1, 0.18, C.tip);
  }
  return { parts: b.finish(), cfg: { stride: 0.6, legAmp: 0.4, lift: 0.4, bob: 0.01, drop: 0.1 } };
}

const DEFS = {
  buffalo_wind: { build: buildBuffalo, anim: animQuad, die: 'side', head: true },
  duck_reed: { build: buildDuck, anim: animBird, die: 'side', head: true },
  fox_ember: { build: buildFox, anim: animQuad, die: 'side', head: true },
  boar_moss: { build: buildBoar, anim: animQuad, die: 'side', head: true },
  crane_mist: { build: buildCrane, anim: animBird, die: 'side', head: true },
  carp_gold: { build: buildCarp, anim: animFish, die: 'belly', head: false },
  wolf_ash: { build: buildWolf, anim: animQuad, die: 'side', head: true },
  skull_crawler: { build: buildSkull, anim: animSkull, die: 'belly', head: false },
  spore_wraith: { build: buildWraith, anim: animWraith, die: 'dissolve', head: false },
  mudling: { build: buildMudling, anim: animMudling, die: 'splat', head: false },
  lantern_ghost: { build: buildGhost, anim: animGhost, die: 'dissolve', head: true },
  rock_crab: { build: buildCrab, anim: animCrab, die: 'belly', head: false },
};

// ---------------------------------------------------------------- cache
const CACHE = new Map();
function entry(id, variant) {
  const key = id + ':' + (variant ? 1 : 0);
  let e = CACHE.get(key);
  if (!e) {
    const r = DEFS[id].build(variant ? 1 : 0);
    let tris = 0; for (const p of r.parts) for (const g of [p.lit, p.glow]) if (g) tris += g.index.count / 3;
    e = { parts: r.parts, cfg: r.cfg, tris };
    CACHE.set(key, e);
  }
  return e;
}

export function creatureTriangles(id, variant = 0) { return entry(id, variant).tris; }
export function disposeCreatureCache() {
  for (const e of CACHE.values()) for (const p of e.parts) { if (p.lit) p.lit.dispose(); if (p.glow) p.glow.dispose(); }
  CACHE.clear();
}

// ---------------------------------------------------------------- instances
let NEXT = 0;
const DUMMY_NAMES = ['head', 'eyes', 'tail', 'jaw', 'neck', 'wingLo', 'wingRo', 'tailTip'];

export function createCreature(id, variant = 0) {
  const def = DEFS[id];
  if (!def) throw new Error(`unknown creature "${id}"`);
  const ent = entry(id, variant);
  const root = new THREE.Group(); root.name = id;
  const rig = new THREE.Group(); root.add(rig);
  const P = {}, meshes = [];
  for (const pt of ent.parts) {
    const g = new THREE.Group(); g.name = pt.name; g.position.set(pt.pos[0], pt.pos[1], pt.pos[2]);
    if (pt.name.startsWith('wing')) g.rotation.order = 'ZYX';
    (pt.parent ? P[pt.parent] : rig).add(g); P[pt.name] = g;
    for (let k = 0; k < 2; k++) {
      const geo = k ? pt.glow : pt.lit; if (!geo) continue;
      const m = new THREE.Mesh(geo, MATS[0][k]); m.userData.g = k; g.add(m); meshes.push(m);
    }
  }
  for (const n of DUMMY_NAMES) if (!P[n]) P[n] = new THREE.Group();
  const I = {
    id, def, root, rig, P, meshes, c: ent.cfg, size: SPECIES[id].size,
    off: (NEXT++ * 2.399963) % TAU, clock: 0, ph: 0, roll: 0, amp: 0, mode: 0, flash: 0, hurtT: 9, prev: 'idle', dieT: 0, dieK: 0, fade: null, scale: -1, headS: -1, t: 0,
    w: { eat: 0, sleep: 0, atk: 0, disp: 0, run: 0, fly: 0, swim: 0 },
  };
  let disposed = false;

  function setMode(mode) { I.mode = mode; for (let i = 0; i < meshes.length; i++) meshes[i].material = MATS[mode][meshes[i].userData.g]; }
  function freeFade() { if (I.fade) { for (let i = 0; i < I.fade.length; i++) I.fade[i].dispose(); I.fade = null; setMode(I.mode); root.visible = true; } }

  function update(dt, s) {
    if (disposed) return;
    const act = s.action || 'idle', age = s.age === undefined ? 1 : s.age;
    I.t = (s.t === undefined ? (I.clock += dt) : s.t) + I.off;
    I.pitch = s.headPitch || 0;
    root.rotation.y = -(s.yaw || 0) + HALF;

    // size by age, bigger head ratio for babies
    const sc = 0.45 + 0.55 * clamp(age, 0, 1);
    if (sc !== I.scale) { I.scale = sc; root.scale.set(sc, sc, sc); }
    if (def.head) { const hs = 1 + 0.5 * (1 - clamp(age / 0.6, 0, 1)); if (hs !== I.headS) { I.headS = hs; P.head.scale.set(hs, hs, hs); } }

    // hurt flash (swap shared twin materials) and old grey
    if (act === 'hurt' && I.prev !== 'hurt') { I.hurtT = 0; I.flash = 0.2; }
    if (act === 'hurt') I.hurtT += dt;
    I.prev = act;
    if (I.flash > 0) I.flash -= dt;
    const mode = I.flash > 0 && act !== 'die' ? 2 : age > 1.3 ? 1 : 0;
    if (mode !== I.mode && !I.fade) setMode(mode);

    // die / revive
    if (act === 'die') {
      I.dieT += dt;
      if (!I.fade) { I.fade = []; for (let i = 0; i < meshes.length; i++) { const c = meshes[i].material.clone(); c.transparent = true; meshes[i].material = c; I.fade.push(c); } }
    } else if (I.dieT > 0) { I.dieT = 0; I.dieK = 0; freeFade(); }

    // state weights
    const w = I.w, r = 7;
    w.eat = appr(w.eat, act === 'eat' ? 1 : 0, dt, r);
    w.sleep = appr(w.sleep, act === 'sleep' ? 1 : act === 'die' ? 0.7 : 0, dt, r);
    w.atk = appr(w.atk, act === 'attack' ? 1 : 0, dt, r);
    w.disp = appr(w.disp, act === 'display' ? 1 : 0, dt, r);
    w.run = appr(w.run, act === 'run' ? 1 : 0, dt, r);
    w.fly = appr(w.fly, act === 'fly' ? 1 : 0, dt, 9);
    w.swim = appr(w.swim, act === 'swim' ? 1 : 0, dt, 5);

    // gait: phase integrates distance
    const stride = I.c.stride;
    let spd = s.speed || 0;
    if (spd < 0.05) spd = act === 'walk' || act === 'swim' ? stride * 0.8 : act === 'run' ? stride * 2 : 0;
    const still = act === 'sleep' || act === 'die' || act === 'eat' || act === 'display' || act === 'fly' && def.anim === animBird;
    I.spd = spd;
    I.amp = appr(I.amp, still ? 0 : clamp(spd / (stride * 1.0), 0, 1.15), dt, 9);
    I.ph += Math.min(spd, stride * 3.4) * dt * TAU / stride;
    if (I.ph > TAU * 1000) I.ph -= TAU * 1000; // keep float precision
    I.roll += spd * dt;

    // reset rig, then flinch, then species pose
    rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); rig.scale.set(1, 1, 1);
    if (act === 'hurt' && I.hurtT < 0.35) {
      const f = 1 - I.hurtT / 0.35;
      rig.rotation.x = -0.2 * f; rig.rotation.z = Math.sin(I.hurtT * 70) * 0.08 * f; rig.position.z = -0.1 * f;
    }
    I.flinch = act === 'hurt' && I.hurtT < 0.35 ? 1 - I.hurtT / 0.35 : 0;
    def.anim(I, dt);

    if (I.dieT > 0) {
      const k = clamp(I.dieT / 0.7, 0, 1), e = 1 - (1 - k) * (1 - k); I.dieK = e;
      const sz = I.size, mode2 = def.die;
      if (mode2 === 'side' || mode2 === 'belly') {
        const th = e * (mode2 === 'side' ? HALF : PI);
        rig.rotation.x = 0; rig.rotation.y = 0; rig.rotation.z = th;
        rig.position.x = sz[1] * 0.5 * Math.sin(th);
        rig.position.y = mode2 === 'side' ? sz[0] * 0.5 * Math.sin(th) : sz[1] * 0.5 * (1 - Math.cos(th));
        rig.position.z = 0;
      } else if (mode2 === 'splat') { rig.scale.set(1 + 0.5 * e, 1 - 0.7 * e, 1 + 0.5 * e); rig.rotation.x = 0; }
      else { rig.position.y *= 1 - e; rig.scale.set(1 + 0.25 * e, 1 - 0.6 * e, 1 + 0.25 * e); }
      const o = clamp(1 - (I.dieT - 0.9) / 1.2, 0, 1);
      for (let i = 0; i < I.fade.length; i++) I.fade[i].opacity = o;
      root.visible = o > 0.01;
    }
  }

  function dispose() {
    if (disposed) return; disposed = true;
    if (I.fade) for (let i = 0; i < I.fade.length; i++) I.fade[i].dispose();
    I.fade = null; if (root.parent) root.parent.remove(root);
  }
  update(0, { yaw: 0, action: 'idle', t: 0 });
  return { root, update, dispose, species: id, variant: variant ? 1 : 0 };
}

// ---------------------------------------------------------------- shared pose helpers
function blink(t, off) { const c = (t * 0.27 + off) % 1; return c < 0.03 ? 1 : 0; }
function eyes(I, extraClose) {
  const k = Math.max(extraClose, blink(I.t, I.off * 0.1), I.dieT > 0 ? 1 : 0);
  I.P.eyes.scale.y = 1 - 0.9 * k;
}

// ---------------------------------------------------------------- quadruped
function animQuad(I, dt) {
  const P = I.P, w = I.w, c = I.c, t = I.t, amp = I.amp, ph = I.ph, rig = I.rig;
  const run = 1 + 0.4 * w.run, live = 1 - w.sleep;
  const sw = Math.sin(ph) * c.legAmp * amp * run * live;
  const pulse = 0.5 + 0.5 * Math.sin(t * 9);
  const fold = 1.3 * w.sleep;
  const dispPaw = w.disp * (c.disp === 'toss' ? Math.max(0, Math.sin(t * 4.5)) * -0.7 : 0);
  P.legFL.rotation.x = sw - fold + dispPaw; P.legBR.rotation.x = sw + fold;
  P.legFR.rotation.x = -sw - fold; P.legBL.rotation.x = -sw + fold;
  P.legFL.rotation.z = 0;
  rig.position.y += Math.abs(Math.sin(ph)) * c.bob * amp * run - c.drop * w.sleep;
  rig.rotation.x += Math.sin(ph * 2 + 1) * 0.025 * amp;
  rig.position.z += w.atk * c.lunge * pulse;
  rig.scale.y += Math.sin(t * 1.8) * 0.008 * (1 + w.sleep * 2);
  const look = Math.sin(t * 0.45) * 0.35 * (1 - amp) * (1 - w.sleep) * (1 - w.eat) * (1 - w.atk);
  let hx = c.headRest - I.pitch * 0.8 * live + Math.cos(ph * 2) * c.headBob * amp
    + w.eat * (c.eatDown + Math.sin(t * 7) * 0.1) + w.sleep * c.sleepHead + w.atk * c.atk * (0.6 - 1.4 * pulse) - 0.4 * I.flinch;
  let hy = look + w.sleep * 0.6;
  let tailX = c.tailRest + Math.sin(t * 1.7) * 0.05, tailY = Math.sin(t * (1.4 + amp * 3)) * c.tailAmp * (0.5 + amp);
  if (c.disp === 'toss') { hx += w.disp * (-0.25 + 0.65 * Math.sin(t * 4.5)); rig.rotation.z += Math.sin(t * 4.5) * 0.04 * w.disp; }
  else if (c.disp === 'hop') { rig.position.y += Math.abs(Math.sin(t * 5)) * 0.14 * w.disp; hx += w.disp * -0.35; tailX -= w.disp * 1.0; tailY += Math.sin(t * 9) * 0.5 * w.disp; rig.rotation.x -= 0.15 * w.disp * Math.sin(t * 5); }
  else if (c.disp === 'howl') { hx += w.disp * -1.0 + Math.sin(t * 20) * 0.03 * w.disp; rig.rotation.x -= 0.12 * w.disp; tailX -= 0.3 * w.disp; }
  else if (c.disp === 'shake') { hy += Math.sin(t * 9) * 0.5 * w.disp; hx += 0.3 * w.disp; rig.position.y += Math.abs(Math.sin(t * 4.5)) * 0.05 * w.disp; }
  tailX -= w.atk * 0.4 - w.sleep * 0.3;
  P.head.rotation.x = hx; P.head.rotation.y = hy;
  P.tail.rotation.x = tailX; P.tail.rotation.y = tailY;
  if (P.tailTip) P.tailTip.rotation.y = Math.sin(t * 2.3 - 1) * 0.3 * (0.5 + amp);
  eyes(I, w.sleep);
}

// ---------------------------------------------------------------- birds
function animBird(I, dt) {
  const P = I.P, w = I.w, c = I.c, t = I.t, amp = I.amp, ph = I.ph, rig = I.rig;
  const fly = w.fly, sw = w.swim, walk = (1 - fly) * (1 - sw) * (1 - w.sleep);
  const pulse = 0.5 + 0.5 * Math.sin(t * 9);
  const stepL = Math.sin(ph) * c.legAmp * amp * walk;
  const paddle = Math.sin(t * 5) * 0.6 * sw;
  P.legL.rotation.x = stepL + c.tuck * fly + paddle;
  P.legR.rotation.x = -stepL + c.tuck * fly - paddle + c.foldOne * w.sleep;
  const ls = 1 - c.sleepLeg * w.sleep; P.legL.scale.y = ls; P.legR.scale.y = ls;
  const hop = Math.abs(Math.sin(t * 4)) * c.dispHop * w.disp;
  rig.position.y += Math.abs(Math.sin(ph)) * c.bob * amp * walk - c.swimDrop * sw - (c.sleepLeg ? 0.06 * w.sleep : 0) + hop + Math.sin(t * c.flapHz + 1) * 0.03 * fly;
  rig.rotation.x += -0.18 * fly + Math.sin(ph * 2) * 0.02 * amp;
  rig.position.z += w.atk * 0.1 * pulse;
  rig.rotation.y += Math.sin(t * 2.2) * 0.35 * w.disp;
  rig.scale.y += Math.sin(t * 1.8) * 0.01;
  const spread = 1.45 * fly + c.dispSpread * w.disp + 0.6 * w.atk;
  const flap = Math.sin(t * c.flapHz) * 0.85 * fly + Math.sin(t * 6) * 0.3 * w.disp + Math.sin(t * 15) * 0.2 * w.atk;
  const fold = -0.06 + 0.05 * Math.sin(t * 1.3);
  P.wingL.rotation.y = -spread; P.wingL.rotation.z = flap + (fold) * (1 - fly);
  P.wingR.rotation.y = spread; P.wingR.rotation.z = -flap - (fold) * (1 - fly);
  const lag = Math.sin(t * c.flapHz - 0.9) * 0.5 * fly + Math.sin(t * 6 - 0.9) * 0.3 * w.disp;
  P.wingLo.rotation.z = lag; P.wingRo.rotation.z = -lag;
  const look = Math.sin(t * 0.7) * 0.5 * (1 - amp) * (1 - w.sleep) * (1 - fly) * (1 - w.eat) * (1 - w.disp);
  let nx = c.neckRest + Math.sin(ph - 1) * c.neckBob * amp * walk + fly * c.flyNeck + w.eat * (c.eatNeck + Math.sin(t * 6) * 0.08) + w.sleep * c.sleepNeck
    + w.atk * c.atkNeck * (pulse - 0.3) + w.disp * (Math.sin(t * 4) * 0.5 - (c.dispSpread > 1 ? 0.1 : 0));
  let hx = c.headRest - I.pitch * 0.7 * walk + w.eat * c.eatHead + w.disp * Math.sin(t * 4 + 1) * 0.4 - w.sleep * 0.4 - I.flinch * 0.4;
  P.neck.rotation.x = nx; P.head.rotation.x = hx; P.head.rotation.y = look + w.sleep * 2.4;
  eyes(I, w.sleep);
}

// ---------------------------------------------------------------- fish
function animFish(I, dt) {
  const P = I.P, w = I.w, c = I.c, t = I.t, amp = I.amp, rig = I.rig;
  const q = 1 - w.sleep * 0.8;
  const f = I.ph + t * c.idle * q;
  const a = (0.45 + 0.9 * amp) * q;
  P.tailA.rotation.y = Math.sin(f) * c.undul * a;
  P.tailB.rotation.y = Math.sin(f - 1.1) * c.undul * 1.4 * a;
  P.front.rotation.y = -Math.sin(f) * 0.06 * a;
  const fin = 0.25 + Math.sin(t * 3) * 0.2 + 0.2 * w.eat;
  P.finL.rotation.y = -fin; P.finR.rotation.y = fin;
  rig.position.y += Math.sin(t * 1.5) * 0.01;
  rig.rotation.x += w.eat * 0.5 + Math.sin(t * 10) * 0.08 * w.eat + w.sleep * 0.15 + I.pitch * -0.3 - 0.2 * I.flinch;
  rig.rotation.z += Math.sin(t * 7) * 0.6 * w.disp;
  rig.position.z += w.atk * 0.08 * Math.max(0, Math.sin(t * 9));
}

// ---------------------------------------------------------------- six-legged crawlers
function legs6(I, amp, ph, liftAmp, legAmp) {
  const P = I.P, sl = I.w.sleep, t = I.t;
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? -1 : 1, grp = (i === 0 || i === 3 || i === 4) ? 0 : PI;
    const a = ph + grp, sn = Math.sin(a);
    const l = P['l' + i];
    l.rotation.x = sn * legAmp * amp * (1 - sl);
    l.rotation.z = s * (Math.max(0, Math.cos(a)) * liftAmp * amp + 0.9 * sl + I.w.disp * (0.5 + 0.3 * Math.sin(t * 8 + i)));
  }
}

function animSkull(I, dt) {
  const P = I.P, w = I.w, c = I.c, t = I.t, amp = I.amp, rig = I.rig;
  legs6(I, amp, I.ph, c.lift, c.legAmp * (1 + 0.3 * w.run));
  const pulse = 0.5 + 0.5 * Math.sin(t * 10);
  rig.position.y += Math.abs(Math.sin(I.ph)) * c.bob * amp - c.drop * w.sleep + w.disp * (0.04 + 0.02 * Math.sin(t * 8));
  rig.rotation.x += -0.5 * w.atk - 0.2 * w.disp;
  rig.rotation.z += Math.sin(I.ph) * 0.04 * amp;
  rig.position.z += 0.1 * w.atk * pulse;
  P.jaw.rotation.x = 0.1 * Math.sin(t * 3) * (1 - w.sleep) + 0.9 * w.atk * pulse + w.disp * (0.2 + 0.2 * Math.sin(t * 16)) + w.eat * (0.3 + 0.3 * Math.sin(t * 8)) + 0.2 * w.sleep;
  eyes(I, w.sleep);
}

function animCrab(I, dt) {
  const P = I.P, w = I.w, c = I.c, t = I.t, amp = I.amp, rig = I.rig;
  legs6(I, amp, I.ph, c.lift, c.legAmp);
  const pulse = 0.5 + 0.5 * Math.sin(t * 8);
  rig.position.y += Math.abs(Math.sin(I.ph)) * c.bob * amp - c.drop * w.sleep;
  rig.position.x += Math.sin(I.ph) * 0.015 * amp;
  rig.position.z += 0.1 * w.atk * pulse;
  rig.rotation.y += Math.sin(I.ph * 0.5) * 0.06 * amp;
  const snip = 0.12 + 0.1 * Math.sin(t * 1.3) + 0.5 * Math.max(0, Math.sin(t * 0.37 + 2)) ** 6;
  const open = (snip * (1 - w.sleep) + 0.8 * w.atk * pulse + 0.6 * w.disp + 0.3 * w.eat * (0.5 + 0.5 * Math.sin(t * 7))) * (1 - 0.0);
  P.fingerL.rotation.y = -open; P.fingerR.rotation.y = open;
  const raise = -0.5 * w.atk * (1 - pulse * 0.6) - 0.9 * w.disp - 0.3 * w.eat;
  const wave = Math.sin(t * 3) * 0.3 * w.disp;
  const base = -0.25 + 0.25 * w.sleep;
  P.armL.rotation.x = base + raise + Math.sin(I.ph) * 0.15 * amp - 0.2 * I.flinch; P.armR.rotation.x = base + raise - Math.sin(I.ph) * 0.15 * amp - 0.2 * I.flinch;
  P.armL.rotation.y = 0.45 - 0.4 * w.sleep + wave - 0.35 * w.eat + 0.4 * w.disp - 0.1 * w.atk;
  P.armR.rotation.y = -0.45 + 0.4 * w.sleep - wave + 0.35 * w.eat - 0.4 * w.disp + 0.1 * w.atk;
  P.clawL.rotation.y = 0; P.clawR.rotation.y = 0;
  eyes(I, w.sleep);
}

// ---------------------------------------------------------------- floaters and the roller
function animWraith(I, dt) {
  const P = I.P, w = I.w, c = I.c, t = I.t, amp = I.amp, rig = I.rig;
  const sl = 1 - w.sleep * 0.6, pulse = 0.5 + 0.5 * Math.sin(t * 9);
  rig.position.y += 0.2 + Math.sin(t * 1.2) * 0.06 - 0.15 * w.sleep;
  rig.rotation.x += 0.25 * amp * 0 + (I.spd > 0.05 ? 0.2 * Math.min(1, I.spd / 2) : 0);
  rig.position.z += 0.25 * w.atk * pulse;
  const spin = (1 + 2 * w.atk + 1.5 * w.disp) * sl;
  const die = I.dieK;
  for (let i = 0; i < 7; i++) {
    const cl = P['c' + i];
    const a = t * (0.9 + i * 0.17) * spin + i * 2.1;
    let r = c.R[i] * (1 + 0.25 * Math.sin(t * 1.7 + i)) * (1 + 0.8 * w.disp - 0.3 * w.atk + 0.9 * I.flinch + 2.2 * die);
    const y = c.Y[i] + Math.sin(t * (1.1 + 0.2 * i) + i) * 0.08 - die * c.Y[i] * 0.6;
    cl.position.set(Math.cos(a) * r, y, Math.sin(a) * r - Math.min(1, I.spd / 2) * 0.06 * i);
    cl.rotation.set(t * (0.6 + 0.1 * i), t * 0.8, 0);
    const sc = (0.9 + 0.2 * Math.sin(t * 3 + i)) * (1 - 0.4 * w.sleep) * (1 - 0.5 * die);
    cl.scale.set(sc, sc, sc);
  }
  const cs = (1 + 0.08 * Math.sin(t * 2.5)) * (1 - 0.3 * w.sleep);
  P.core.scale.set(cs, cs, cs); P.core.rotation.y = t * 0.4;
  eyes(I, w.sleep);
}

function animMudling(I, dt) {
  const P = I.P, w = I.w, c = I.c, t = I.t, amp = I.amp, rig = I.rig;
  const pulse = 0.5 + 0.5 * Math.sin(t * 9);
  P.ball.rotation.x = I.roll / c.R * (1 - w.sleep) * (I.dieT > 0 ? 0 : 1);
  P.ball.rotation.z = Math.sin(t * 1.5) * 0.05;
  rig.position.y += Math.abs(Math.sin(I.ph)) * 0.05 * amp + w.disp * Math.abs(Math.sin(t * 5)) * 0.2;
  rig.scale.y += Math.sin(I.ph * 2) * 0.05 * amp + Math.sin(t * 1.6) * 0.015 - 0.25 * w.sleep;
  rig.position.z += 0.2 * w.atk * pulse;
  rig.rotation.x += 0.1 * amp;
  const idle = Math.sin(t * 1.9) * 0.12;
  const swing = Math.sin(I.ph) * 0.9 * amp;
  const up = -1.6 * w.atk * (1 - pulse) + 0.7 * w.atk * pulse - 2.2 * w.disp * (0.6 + 0.4 * Math.sin(t * 6)) - 0.9 * w.eat;
  P.armL.rotation.x = idle + swing + up + 0.7 * w.sleep - 0.3 * I.flinch; P.armR.rotation.x = -idle - swing + up + 0.7 * w.sleep - 0.3 * I.flinch;
  P.armL.rotation.z = 0.3 + 0.3 * w.atk; P.armR.rotation.z = -0.3 - 0.3 * w.atk;
  P.face.rotation.x = -I.pitch * 0.3;
  P.jaw.rotation.x = 0.1 * Math.sin(t * 2) + 0.9 * w.atk * (1 - pulse) + w.eat * (0.4 + 0.4 * Math.sin(t * 9)) + 0.5 * w.disp * Math.abs(Math.sin(t * 5)) + 0.2 * I.flinch;
  eyes(I, w.sleep);
}

function animGhost(I, dt) {
  const P = I.P, w = I.w, c = I.c, t = I.t, amp = I.amp, rig = I.rig;
  const pulse = 0.5 + 0.5 * Math.sin(t * 8), a1 = Math.min(1, I.spd / 2);
  rig.position.y += c.hover + Math.sin(t * 1.3) * 0.06 - (c.hover - 0.02) * w.sleep;
  rig.rotation.x += 0.18 * a1 + 0.05 * Math.sin(t * 1.1) - 0.1 * I.flinch;
  rig.position.z += 0.3 * w.atk * pulse;
  rig.rotation.y += Math.sin(t * 0.8) * 0.08 + Math.sin(t * 2) * 0.35 * w.disp;
  for (let i = 0; i < 6; i++) {
    const h = P['hem' + i];
    h.rotation.x = Math.sin(t * 2.2 + i * 1.3) * 0.18 + a1 * 0.35 + 0.2 * w.disp;
    h.rotation.z = Math.sin(t * 1.7 + i * 2) * 0.15;
  }
  P.head.rotation.x = -I.pitch * 0.8 + 0.5 * w.sleep + 0.6 * w.eat + 0.06 * Math.sin(t * 1.5);
  P.head.rotation.y = Math.sin(t * 0.6) * 0.3 * (1 - w.sleep);
  P.arm.rotation.x = -0.25 + Math.sin(t * 1.5) * 0.05 + Math.sin(I.ph) * 0.12 * a1 - 1.1 * w.atk * pulse - 1.2 * w.disp + 0.3 * w.sleep;
  P.lantern.rotation.z = Math.sin(t * 2.0) * (0.12 + 0.3 * w.disp);
  P.lantern.rotation.x = Math.sin(t * 1.7 + 1) * 0.1 - a1 * 0.3 + 0.6 * w.atk * pulse;
  eyes(I, w.sleep);
}
