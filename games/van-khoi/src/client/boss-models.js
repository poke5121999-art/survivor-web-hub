// Boss and add models for Van Khoi (M5 part D), built from boxes in code with the same Builder and shared materials as
// creatures.js (baked vertex colours, glow parts, one geometry per part, no per-frame allocation).
//   Mộc Quỷ Rễ Sâu  : an ancient tree-demon, 7 m: antlered bark skull with a leaf crown, glowing amber eyes, two root
//                     arms, four root legs, a chest cavity with a sap core behind two bark plates that swing open
//                     when the core is exposed; a green shell shows while the Vỏ Rễ shield is up.
//   Giun Khoan      : a rearing worm of iron and brass rings (6 m), gear bands that turn, orange vents, a spinning
//                     drill head with four jaw plates that open when it is exposed; it sinks into the ground to burrow.
//   adds            : Rễ Cái (a root spike), Mầm Rễ (a sapling imp), Bọ Bánh Răng (a brass beetle with a turning gear).
// update(dt, s): s = { yaw, st, cast: [kind, progress 0..1] | null, ex, sh, en, hurt, slam, t, speed }.
import * as THREE from '../../vendor/three.module.min.js?v=20261223a';
import { Builder, LIT, GLOW, LIT_HURT, GLOW_HURT } from './creatures.js?v=20261223a';
import { entLit } from './entlight.js?v=20261223a';

const PI = Math.PI, HALF = PI / 2, TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fract = x => x - Math.floor(x);
const hash = x => fract(Math.sin(x * 12.9898) * 43758.5453);
const ease = x => x * x * (3 - 2 * x);
const appr = (c, t, dt, r) => c + (t - c) * (1 - Math.exp(-r * dt));
const CACHE = new Map();

// ---------------------------------------------------------------- Mộc Quỷ Rễ Sâu
function buildMocQuy() {
  const C = { bark: 0x7a5a3c, bark2: 0x8e6c48, bark3: 0x54402c, moss: 0x5e9a3c, moss2: 0x82bb50, leaf: 0x4a9a34, leaf2: 0x6cc044, root: 0x93683a, dark: 0x120b07, amber: 0xffb030, sap: 0x6dff5a, sap2: 0xd8ffb0, bone: 0xe6dcb4 };
  const b = new Builder();
  b.part('trunk', null, 0, 0, 0);
  b.box('trunk', 0, 1.0, 0, 3.4, 1.7, 3.0, C.bark3); b.box('trunk', 0, 1.0, 0, 3.0, 1.6, 3.3, C.bark, { ry: 0.4 });
  b.box('trunk', 0, 2.55, 0, 3.0, 1.6, 2.7, C.bark); b.box('trunk', 0, 2.55, 0, 2.7, 1.5, 3.0, C.bark2, { ry: 0.5 });
  b.box('trunk', 0, 3.7, -0.05, 3.2, 1.2, 2.8, C.bark2); b.box('trunk', 0, 3.7, 0, 2.9, 1.1, 3.1, C.bark, { ry: 0.35 });
  b.box('trunk', 0, 4.35, -0.1, 3.8, 0.55, 2.7, C.bark3);                                  // shoulder yoke
  b.box('trunk', 0, 3.0, -1.3, 2.4, 3.6, 0.7, C.bark3); b.box('trunk', 0, 4.5, -1.3, 1.6, 0.6, 0.9, C.bark2, { rx: 0.4 });   // back hump
  for (let i = 0; i < 7; i++) { const x = (hash(i * 3.1) - 0.5) * 2.6, y = 1.2 + hash(i * 5.7) * 3.3, z = 1.1 + hash(i * 1.9) * 0.4; b.box('trunk', x, y, z, 0.5 + hash(i) * 0.5, 0.18, 0.3, i % 2 ? C.moss : C.moss2, { rz: hash(i * 2.2) - 0.5 }); }
  for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, y = 1.0 + i * 0.55; b.box('trunk', s * 1.55, y, 0.5 - (i % 3) * 0.5, 0.35, 0.45, 0.6, C.root, { ry: 0.3 * s }); }   // bark ribs
  b.box('trunk', 0, 2.95, 1.2, 1.55, 1.75, 0.45, C.dark);                                  // the chest cavity
  b.box('trunk', 0, 2.1, 1.35, 1.9, 0.25, 0.4, C.bark3, { rx: -0.3 }); b.box('trunk', 0, 3.85, 1.3, 1.9, 0.25, 0.4, C.bark3, { rx: 0.3 });
  for (let i = 0; i < 9; i++) { const x = (hash(i * 2.3) - 0.5) * 2.7, y = 1.3 + hash(i * 4.1) * 3.1; b.box('trunk', x, y, 1.62, 0.07, 0.5 + hash(i) * 0.7, 0.04, C.sap, { glow: true, rz: (hash(i * 7) - 0.5) * 0.5 }); }
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) b.box('trunk', s * 1.72, 2.3 + i * 0.9, 0.2 - i * 0.2, 0.04, 0.6, 0.07, C.sap, { glow: true });
  b.part('core', null, 0, 2.95, 1.05);
  b.box('core', 0, 0, 0, 1.0, 1.25, 0.5, C.sap, { glow: true }); b.box('core', 0, 0, 0.05, 0.55, 0.8, 0.5, C.sap2, { glow: true });
  for (const s of [1, -1]) { b.part(s > 0 ? 'plateL' : 'plateR', null, s * 0.9, 2.95, 1.45);   // bark plates that close the cavity
    const n = s > 0 ? 'plateL' : 'plateR'; b.box(n, -s * 0.33, 0, 0, 0.66, 1.9, 0.28, C.bark2); b.box(n, -s * 0.3, 0.1, 0.07, 0.2, 1.7, 0.16, C.bark3); b.box(n, -s * 0.4, 0.5, 0.17, 0.4, 0.18, 0.1, C.moss); }
  b.part('head', null, 0, 5.2, 0.4);
  b.box('head', 0, 0, 0, 1.75, 1.45, 1.55, C.bark2); b.box('head', 0, 0.25, -0.1, 1.6, 0.9, 1.6, C.bark, { ry: 0.25 });
  b.box('head', 0, 0.42, 0.62, 1.95, 0.34, 0.5, C.bark3);                                   // brow
  b.box('head', 0, -0.05, 0.82, 0.32, 0.6, 0.28, C.bark3, { rx: 0.2 });                     // nose ridge
  b.box('head', 0, -0.52, 0.55, 1.6, 0.26, 0.6, C.bark3);
  b.box('head', 0, -0.32, 0.78, 1.15, 0.5, 0.18, C.dark);                                    // mouth
  for (let i = 0; i < 5; i++) b.box('head', -0.44 + i * 0.22, -0.2 + (i % 2) * 0.04, 0.86, 0.1, 0.22, 0.08, C.bone);   // upper fangs
  b.part('eyes', 'head', 0, 0.12, 0.83); for (const s of [1, -1]) { b.box('eyes', s * 0.44, 0, 0, 0.42, 0.28, 0.12, C.dark); b.box('eyes', s * 0.44, 0, 0.05, 0.3, 0.18, 0.1, C.amber, { glow: true }); }
  b.part('jaw', 'head', 0, -0.55, 0.3); b.box('jaw', 0, -0.1, 0.35, 1.35, 0.3, 1.0, C.bark3); for (let i = 0; i < 4; i++) b.box('jaw', -0.4 + i * 0.27, 0.1, 0.82, 0.1, 0.3, 0.08, C.bone);
  for (const s of [1, -1]) {   // antlers: two bent branches with leaf tufts
    b.box('head', s * 0.65, 1.0, -0.1, 0.26, 1.3, 0.26, C.root, { rz: -s * 0.32 }); b.box('head', s * 1.05, 1.9, -0.1, 0.22, 1.0, 0.22, C.root, { rz: s * 0.25 });
    b.box('head', s * 1.5, 1.55, -0.1, 0.2, 0.8, 0.2, C.root, { rz: -s * 0.9 }); b.box('head', s * 0.55, 1.4, 0.2, 0.18, 0.7, 0.18, C.root, { rx: -0.6 });
    b.box('head', s * 1.15, 2.45, -0.1, 0.8, 0.5, 0.7, C.leaf2); b.box('head', s * 1.85, 1.95, -0.1, 0.6, 0.4, 0.6, C.leaf);
  }
  b.part('crown', null, 0, 6.35, 0.1);
  for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 0.5 + hash(i) * 0.9; b.box('crown', Math.cos(a) * r, hash(i * 2) * 0.6, Math.sin(a) * r - 0.1, 0.9 + hash(i * 3) * 0.7, 0.55, 0.9 + hash(i * 4) * 0.6, i % 3 ? C.leaf : C.leaf2, { ry: a }); }
  for (let i = 0; i < 4; i++) b.box('crown', -1 + i * 0.7, -0.5 - hash(i) * 0.4, 0.6, 0.12, 0.8 + hash(i + 3) * 0.7, 0.12, C.moss);
  for (const s of [1, -1]) {   // arms: a branch from the shoulder, an elbow knot, a root forearm with three claws
    const A = s > 0 ? 'armL' : 'armR', F = s > 0 ? 'foreL' : 'foreR';
    b.part(A, null, s * 2.05, 4.2, 0.05);
    b.box(A, s * 0.1, -0.2, 0, 1.0, 1.0, 1.0, C.bark2); b.box(A, s * 0.15, -1.2, 0, 0.8, 1.7, 0.8, C.bark); b.box(A, s * 0.15, -1.2, 0.1, 0.5, 1.4, 0.5, C.root, { ry: 0.3 }); b.box(A, s * 0.15, -2.15, 0, 1.1, 0.8, 1.1, C.bark3);
    b.box(A, s * 0.1, -0.7, 0, 0.9, 0.15, 0.9, C.moss);
    b.part(F, A, s * 0.15, -2.3, 0);
    b.box(F, 0, -0.9, 0, 0.75, 1.9, 0.75, C.bark2); b.box(F, 0, -0.9, 0, 0.5, 1.7, 0.9, C.root, { ry: 0.5 });
    for (let k = -1; k <= 1; k++) { b.box(F, k * 0.3, -2.0, 0.2, 0.22, 1.1, 0.22, C.root, { rx: -0.35 }); b.box(F, k * 0.3, -2.5, 0.38, 0.16, 0.4, 0.16, C.bone, { rx: -0.5 }); }
  }
  for (let i = 0; i < 4; i++) {   // four root legs, each reaching out and down to a clawed foot
    const a = HALF * 0.5 + i * HALF, dx = Math.cos(a), dz = Math.sin(a), th = Math.atan2(dx, dz), n = 'leg' + i;
    b.part(n, null, dx * 0.9, 1.1, dz * 0.9);
    b.box(n, dx * 0.7, -0.1, dz * 0.7, 0.95, 0.95, 1.8, C.bark, { ry: th }); b.box(n, dx * 1.9, -0.55, dz * 1.9, 0.7, 0.7, 1.7, C.bark2, { ry: th, rx: 0 });
    b.box(n, dx * 2.6, -0.95, dz * 2.6, 0.95, 0.28, 0.95, C.bark3, { ry: th });
    for (const k of [-1, 1]) b.box(n, dx * 3.1 - dz * k * 0.3, -0.95, dz * 3.1 + dx * k * 0.3, 0.2, 0.2, 0.6, C.bone, { ry: th + k * 0.3 });
  }
  for (let i = 0; i < 4; i++) { const n = 'vine' + i, s = i % 2 ? 1 : -1; b.part(n, null, s * (0.6 + (i >> 1) * 0.8), 4.4, 1.0 - (i >> 1) * 1.6); b.box(n, 0, -0.9, 0, 0.14, 1.8, 0.14, C.moss); b.box(n, 0, -1.9, 0, 0.3, 0.25, 0.3, C.moss2); }
  return { parts: b.finish(), cfg: {} };
}

function animMocQuy(I, dt, s) {
  const P = I.P, t = s.t, c = s.cast, k = c ? c[0] : '', p = c ? c[1] : 0, st = s.st;
  const wUp = appr(I.wUp, st === 'rise' ? 0 : 1, dt, 3); I.wUp = wUp;
  const open = appr(I.open, s.ex ? 1 : 0.14, dt, 5); I.open = open;
  const pulse = 1 + 0.12 * Math.sin(t * 3) + (s.ex ? 0.25 : 0);
  P.core.scale.setScalar(pulse * (0.7 + 0.3 * open)); P.core.visible = true;
  P.plateL.rotation.y = -open * 1.45; P.plateR.rotation.y = open * 1.45;
  const slump = appr(I.slump, s.ex ? 1 : 0, dt, 4); I.slump = slump;
  const breath = Math.sin(t * 1.4) * 0.03;
  I.rig.scale.set(1, 1 + breath, 1);
  // arm poses: raise during a wind-up, slam when the hit lands
  let rL = 0.05, rR = 0.05, zL = 0, zR = 0, lift = 0, headX = 0, crown = 0;
  const raise = k === 'dap_re' || k === 'dap_re_nho' ? ease(p) : 0, sweep = k === 'quet_re' ? ease(p) : 0, ring = k === 'rung_dat' ? ease(p) : 0, spore = k === 'bao_tu' ? ease(p) : 0;
  rL = -2.5 * raise - 2.2 * ring + 0.05; rR = rL; headX = -0.3 * raise - 0.45 * spore; lift = 0.6 * ring; crown = spore;
  zL = 1.4 * sweep; zR = 0; rR += -1.0 * sweep;
  if (s.slam > 0) { const sl = clamp(s.slam / 0.3, 0, 1); rL -= 0.7 * sl; rR -= 0.7 * sl; lift *= 1 - sl; }   // the hit lands: arms overshoot forward, then recover
  rL += 0.06 * Math.sin(t * 1.4); rR += 0.06 * Math.sin(t * 1.4 + 1);
  P.armL.rotation.set(rL, 0, -0.12 + zL); P.armR.rotation.set(rR, 0, 0.12 + zR);
  P.foreL.rotation.set(-0.3 - 0.6 * raise, 0, 0); P.foreR.rotation.set(-0.3 - 0.6 * raise, 0, 0);
  P.head.rotation.set(headX + slump * 0.25 + 0.03 * Math.sin(t * 0.9), 0.05 * Math.sin(t * 0.7), 0);
  P.jaw.rotation.x = 0.1 + 0.35 * (spore + ring) + 0.5 * open + 0.05 * Math.sin(t * 2);
  P.crown.rotation.set(0.04 * Math.sin(t * 1.1), 0, 0.05 * Math.sin(t * 0.8 + 1)); P.crown.scale.setScalar(1 + 0.12 * crown);
  I.rig.position.y = lift + (wUp - 1) * 7.5 - slump * 0.25; I.rig.rotation.x = slump * 0.12;
  for (let i = 0; i < 4; i++) { const sg = i % 2 ? 1 : -1; P['leg' + i].rotation.set(0.02 * Math.sin(t * 1.2 + i), 0, 0.04 * Math.sin(t * 1.3 + i * 1.7)); P['vine' + i].rotation.set(0.2 * Math.sin(t * 1.5 + i * 2), 0, 0.2 * Math.sin(t * 1.1 + i)); void sg; }
  const eyeOn = st === 'rise' ? 0.3 : s.ex ? 0.5 : 1;
  P.eyes.scale.set(1 + (s.en ? 0.3 : 0) * Math.sin(t * 8) * 0.3, eyeOn, 1);
  if (I.shell) { I.shell.visible = s.sh > 0; I.shell.scale.setScalar(1 + 0.04 * Math.sin(t * 4)); I.shell.material.opacity = 0.16 + 0.06 * Math.sin(t * 3); I.shell.rotation.y = t * 0.3; }
  if (s.st === 'dead') { const d = clamp(s.dead, 0, 1); I.rig.rotation.x = 0.12 + d * 1.2; I.rig.position.y = -d * 2.5; P.armL.rotation.x = 0.6 + d; P.armR.rotation.x = 0.6 + d; P.core.scale.setScalar(pulse * (1 - d)); }
}

// ---------------------------------------------------------------- Giun Khoan Mỏ Sâu
const SEG = 9;
function buildGiun() {
  const C = { iron: 0x858d97, iron2: 0x9ba3ad, dark: 0x3a3f47, brass: 0xc08a3e, brass2: 0xe0b060, rust: 0x8a4a2a, vent: 0xff7a2a, vent2: 0xffc060, eye: 0xffd070, black: 0x14100e };
  const b = new Builder();
  b.part('base', null, 0, 0, 0);
  b.box('base', 0, 0.25, 0, 4.2, 0.5, 4.2, C.dark); b.box('base', 0, 0.2, 0, 3.8, 0.45, 3.8, C.rust, { ry: 0.4 });   // churned rubble ring
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.2; b.box('base', Math.cos(a) * 2.1, 0.5, Math.sin(a) * 2.1, 0.8 + hash(i) * 0.5, 0.7, 0.8, C.dark, { ry: a, rz: 0.3 * (hash(i * 3) - 0.5) }); }
  for (let i = 0; i < SEG; i++) {
    const y = 0.7 + i * 0.66, w = 3.1 - i * 0.1, n = 'seg' + i, bn = 'band' + i;
    b.part(n, null, 0, y, 0);
    b.box(n, 0, 0, 0, w, 0.64, w, i % 2 ? C.iron : C.iron2);
    b.box(n, 0, 0, 0, w + 0.14, 0.38, w - 0.5, C.dark); b.box(n, 0, 0, 0, w - 0.5, 0.38, w + 0.14, C.dark);
    for (const s of [1, -1]) { b.box(n, s * (w / 2 + 0.02), 0.05, 0, 0.12, 0.42, w * 0.5, C.rust); b.box(n, 0, 0.05, s * (w / 2 + 0.02), w * 0.5, 0.42, 0.12, C.rust); }
    if (i % 2 === 0) for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) b.box(n, sx * (w / 2 - 0.1), 0.0, sz * (w / 2 - 0.1), 0.2, 0.34, 0.2, C.vent, { glow: true });
    b.part(bn, null, 0, y + 0.37, 0);
    b.box(n, 0, 0.37, 0, w + 0.1, 0.1, w + 0.1, C.brass);
    for (let k = 0; k < 8; k++) { const a = k * 0.785, r = (w + 0.28) / 2 * 1.04; b.box(bn, Math.cos(a) * r, 0.04, Math.sin(a) * r, 0.22, 0.2, 0.22, C.brass2, { ry: a }); }
  }
  for (let i = 0; i < SEG - 1; i += 2) { b.box('seg' + i, 0, 0.05, -1.55 + i * 0.06, 0.5, 0.9, 0.4, C.iron2); }   // dorsal plates
  b.part('head', null, 0, 0.7 + SEG * 0.66, 0);
  b.box('head', 0, 0.3, 0, 2.3, 1.3, 2.3, C.iron2); b.box('head', 0, 0.3, 0, 2.5, 0.35, 2.1, C.dark); b.box('head', 0, 0.9, -0.2, 1.9, 0.3, 1.8, C.brass);
  b.box('head', 0, 0.5, -0.9, 1.4, 0.9, 0.7, C.iron); for (const s of [1, -1]) { b.box('head', s * 0.75, 1.15, -0.3, 0.3, 0.8, 0.3, C.dark); b.box('head', s * 0.75, 1.6, -0.3, 0.38, 0.2, 0.38, C.vent, { glow: true }); }
  b.part('eyes', 'head', 0, 0.55, 1.12); for (const s of [1, -1]) { b.box('eyes', s * 0.6, 0, 0, 0.36, 0.3, 0.12, C.black); b.box('eyes', s * 0.6, 0, 0.05, 0.24, 0.2, 0.1, C.eye, { glow: true }); }
  b.part('mouth', 'head', 0, 0.05, 1.1); b.box('mouth', 0, 0, 0, 1.3, 1.1, 0.2, C.vent2, { glow: true });
  b.part('drill', 'head', 0, 0.05, 1.3);
  for (let i = 0; i < 6; i++) { const w = 1.5 - i * 0.24; b.box('drill', 0, 0, i * 0.5, w, w, 0.52, i % 2 ? C.brass : C.iron2, { rz: i * 0.4 }); for (let k = 0; k < 4; k++) { const a = k * HALF + i * 0.5; b.box('drill', Math.cos(a) * w * 0.5, Math.sin(a) * w * 0.5, i * 0.5, 0.22, 0.22, 0.56, C.brass2, { rz: a }); } }
  b.box('drill', 0, 0, 3.1, 0.18, 0.18, 0.5, C.brass2);
  const JAW = [['jawN', 0, 0.85, 0], ['jawS', 0, -0.85, 0], ['jawE', 0.85, 0, HALF], ['jawW', -0.85, 0, HALF]];
  for (const [n, x, y, r] of JAW) { b.part(n, 'head', x, y + 0.05, 1.15); b.box(n, 0, 0, 0.3, r ? 0.18 : 1.0, r ? 1.0 : 0.18, 0.6, C.dark); b.box(n, 0, 0, 0.62, r ? 0.12 : 0.7, r ? 0.7 : 0.12, 0.2, C.brass2); }
  for (const s of [1, -1]) { b.part(s > 0 ? 'pipeL' : 'pipeR', null, s * 1.5, 4.8, -0.9); b.box(s > 0 ? 'pipeL' : 'pipeR', 0, 0.6, 0, 0.3, 1.8, 0.3, C.dark); b.box(s > 0 ? 'pipeL' : 'pipeR', 0, 1.55, 0, 0.5, 0.2, 0.5, C.rust); }
  return { parts: b.finish(), cfg: {} };
}

function animGiun(I, dt, s) {
  const P = I.P, t = s.t, c = s.cast, k = c ? c[0] : '', p = c ? c[1] : 0, st = s.st;
  const open = appr(I.open, s.ex ? 1 : 0, dt, 6); I.open = open;
  const under = st === 'burrow' ? 1 : 0; I.under = appr(I.under, under, dt, st === 'burrow' ? 6 : 14);
  const rear = k === 'phun_soi' ? ease(p) : 0, whip = k === 'quet_duoi' ? ease(p) : 0, rain = k === 'mua_soi' ? ease(p) : 0;
  const lunge = s.slam > 0 ? clamp(s.slam / 0.3, 0, 1) : 0;
  const hot = s.en || s.hot ? 1 : 0;
  for (let i = 0; i < SEG; i++) {
    const f = i / (SEG - 1), lean = f * f * 1.5, sw = Math.sin(t * 1.1 - i * 0.55) * 0.18 * f + (rear * -0.9 + lunge * 0.4 + rain * -0.5) * f * f * 0.9, sz = (rear * -1.1 + lunge * 0.9) * f * f;
    const seg = P['seg' + i], band = P['band' + i];
    seg.position.x = Math.sin(t * 0.8 - i * 0.6) * 0.22 * f; seg.position.z = lean + sz + sw * 0.4; seg.rotation.x = sw * 0.25; band.position.x = seg.position.x; band.position.z = seg.position.z; band.rotation.x = 0;
    band.rotation.y = t * (0.5 + hot * 0.9 + whip) * (i % 2 ? 1 : -1);
  }
  const hx = P.seg8.position.x, hz = P.seg8.position.z;
  P.head.position.x = hx; P.head.position.z = hz + 0.3; P.head.position.y = 0.7 + SEG * 0.66 - 0.35; P.head.rotation.set(0.6 - rear * 1.0 + lunge * 0.7 - rain * 0.9 + 0.05 * Math.sin(t * 1.5), whip * Math.sin(t * 12) * 0.1, 0);
  P.drill.rotation.z = t * (3 + 14 * (rear + lunge + hot * 0.3) + 8 * s.ex);
  for (const [n, a] of [['jawN', 'x'], ['jawS', 'x'], ['jawE', 'y'], ['jawW', 'y']]) { const sg = n === 'jawN' || n === 'jawE' ? 1 : -1; P[n].rotation[a] = sg * (a === 'x' ? -1 : 1) * open * 0.9; }
  P.mouth.scale.set(1, 0.3 + 0.8 * open + 0.2 * hot, 1); P.eyes.scale.set(1, 1 - 0.4 * (1 - open) * 0 + 0.3 * Math.sin(t * 9) * hot, 1);
  P.pipeL.rotation.z = 0.05 * Math.sin(t * 2); P.pipeR.rotation.z = -0.05 * Math.sin(t * 2 + 1);
  const dig = I.under; I.rig.position.y = -dig * 7.2 - (st === 'rise' ? 3 : 0);
  I.root.visible = dig < 0.96 && !(st === 'dead' && s.dead > 1);
  if (st === 'dead') { const d = clamp(s.dead, 0, 1); I.rig.position.y = -d * 4.5; I.rig.rotation.z = d * 0.5; }
  else I.rig.rotation.z = 0;
}

// ---------------------------------------------------------------- Đầu Tàu Ma (M6, boss 3)
// A spectral locomotive 9 m long on its own rails: a long boiler of blued iron banded in brass, a flared smokestack
// with a cyan ghost-fire in its throat, a steam dome and a bell, a cab of red lacquer gone grey with lit windows, a
// cowcatcher of ribs, six drive wheels (they turn with its speed) joined by a coupling rod, a cyclops headlamp. Glow
// parts (firebox, headlamp, the cracks along the boiler, the windows) read at night; the body is light enough to read by
// day. While it is Hơi Ma a cyan shell wraps it; derailed it lies tipped on its side. +z is forward.
const WHEELS = [-2.4, -0.6, 1.2];
function buildTrain() {
  const C = { iron: 0x56627a, iron2: 0x6c7a94, dark: 0x252a35, brass: 0xc9a050, brass2: 0xe6c070, red: 0x8a3a34, red2: 0xa85048, ghost: 0x7af0ff, ghost2: 0xc8fbff, fire: 0xff8a3a, lamp: 0xfff2b0, wood: 0x6b5038 };
  const b = new Builder();
  b.part('body', null, 0, 0, 0);
  // the frame and the footplate
  b.box('body', 0, 1.05, 0, 2.6, 0.32, 8.6, C.dark); b.mirror('body', 1.25, 1.25, 0, 0.18, 0.12, 8.6, C.brass);
  // the boiler: an octagon of boxes along z, brass bands, glowing seams
  for (let k = 0; k < 4; k++) b.box('body', 0, 2.35, 1.0, 2.15, 2.15, 6.0, k % 2 ? C.iron2 : C.iron, { rz: k * PI / 8 });
  for (const z of [-1.3, 0.2, 1.7, 3.2]) b.box('body', 0, 2.35, z, 2.32, 2.32, 0.22, C.brass, { rz: PI / 8 });
  for (let i = 0; i < 7; i++) b.box('body', (hash(i * 3.3) - 0.5) * 1.6, 1.7 + hash(i * 1.7) * 1.4, -1 + i * 0.75, 0.05, 0.4 + hash(i) * 0.5, 0.06, C.ghost, { glow: true, rz: (hash(i * 5) - 0.5) * 0.8 });
  b.box('body', 0, 2.35, 4.05, 1.9, 1.9, 0.15, C.dark);   // smokebox door
  b.box('body', 0, 2.35, 4.14, 0.9, 0.9, 0.1, C.brass2);
  // stack, dome, bell, whistle
  b.box('body', 0, 3.8, 3.1, 0.75, 1.3, 0.75, C.dark); b.box('body', 0, 4.6, 3.1, 1.25, 0.45, 1.25, C.dark); b.box('body', 0, 4.86, 3.1, 0.9, 0.08, 0.9, C.ghost, { glow: true });
  b.box('body', 0, 3.6, 1.2, 1.0, 0.7, 1.0, C.brass); b.box('body', 0, 4.0, 1.2, 0.7, 0.3, 0.7, C.brass2);
  b.box('body', 0, 3.6, -0.4, 0.45, 0.5, 0.45, C.brass2); b.box('body', 0.5, 3.7, -1.0, 0.12, 0.7, 0.12, C.brass);
  // the cab: red lacquer gone grey, lit windows, a curved roof
  b.box('body', 0, 2.75, -2.95, 2.7, 2.6, 2.6, C.red); b.box('body', 0, 4.15, -2.95, 3.0, 0.3, 3.0, C.dark); b.box('body', 0, 4.35, -2.95, 2.4, 0.2, 2.6, C.red2);
  b.mirror('body', 1.36, 3.1, -2.95, 0.05, 0.85, 1.5, C.ghost2, () => ({ glow: true })); b.box('body', 0, 3.25, -1.64, 2.0, 0.7, 0.05, C.ghost2, { glow: true });
  b.box('body', 0, 2.2, -1.62, 1.2, 0.8, 0.06, C.fire, { glow: true });   // firebox door
  // the tender stub at the back, coal heaped
  b.box('body', 0, 1.8, -4.35, 2.5, 1.3, 0.8, C.iron); b.box('body', 0, 2.55, -4.35, 2.2, 0.3, 0.7, C.dark);
  // the cowcatcher and buffers
  for (let i = -2; i <= 2; i++) b.box('body', i * 0.45, 0.62, 4.55, 0.12, 0.7, 0.9, C.brass, { rx: 0.55, ry: -i * 0.12 });
  b.mirror('body', 0.95, 1.2, 4.45, 0.3, 0.3, 0.4, C.dark);
  // the headlamp: a big cyclops eye
  b.part('lamp', null, 0, 3.15, 4.1); b.box('lamp', 0, 0, 0, 0.8, 0.8, 0.5, C.dark); b.box('lamp', 0, 0, 0.25, 0.6, 0.6, 0.12, C.lamp, { glow: true });
  // wheels on axles (turn), a coupling rod (follows the crank)
  for (let i = 0; i < 3; i++) { const n = 'wh' + i; b.part(n, null, 0, 0.62, WHEELS[i]);
    for (const sx of [1, -1]) { b.box(n, sx * 1.18, 0, 0, 0.16, 1.2, 1.2, C.dark); b.box(n, sx * 1.18, 0, 0, 0.17, 1.2, 1.2, C.dark, { rx: PI / 4 }); b.box(n, sx * 1.28, 0, 0, 0.08, 0.95, 0.18, C.brass2); b.box(n, sx * 1.28, 0, 0, 0.08, 0.18, 0.95, C.brass2); }
    b.box(n, 0, 0, 0, 2.3, 0.16, 0.16, C.iron); }
  b.part('rod', null, 0, 0.62, 0); b.mirror('rod', 1.38, 0, -0.6, 0.08, 0.14, 3.9, C.brass);
  // steam puffs above the stack (rise and grow in the animation)
  for (let i = 0; i < 4; i++) { const n = 'puff' + i; b.part(n, null, 0, 5.2, 3.1); b.box(n, 0, 0, 0, 0.9, 0.7, 0.9, 0xdde8f0, { glow: true }); b.box(n, 0.2, 0.15, 0.1, 0.6, 0.5, 0.6, 0xf4fbff, { glow: true, ry: 0.6 }); }
  return { parts: b.finish(), cfg: {} };
}
function animTrain(I, dt, s) {
  const P = I.P, t = s.t, tk = s.tk || null, v = tk ? tk[1] : 0, mode = tk ? tk[0] : 0, c = s.cast, k = c ? c[0] : '', p = c ? c[1] : 0;
  I.roll = (I.roll || 0) + v * dt / 0.6;   // wheel radius 0.6 m
  for (let i = 0; i < 3; i++) P['wh' + i].rotation.x = I.roll;
  P.rod.position.y = 0.62 + Math.sin(I.roll) * 0.28; P.rod.position.z = Math.cos(I.roll) * 0.28;
  const charge = mode === 1 ? 1 : 0, steam = k === 'phun_hoi' || k === 'xa_hoi' ? ease(p) : 0;
  for (let i = 0; i < 4; i++) { const u = fract(t * (0.6 + charge * 1.4 + Math.min(1, Math.abs(v) / 10)) + i / 4), q = P['puff' + i]; q.position.set(Math.sin(i * 2.1 + t) * 0.3 * u, 5.2 + u * (3 + steam * 2), 3.1 - u * Math.min(4, Math.abs(v) * 0.25)); q.scale.setScalar(0.5 + u * (1.4 + steam * 1.5)); q.visible = u < 0.95 && s.st !== 'dead'; }
  P.lamp.scale.setScalar(1 + 0.12 * Math.sin(t * (charge ? 22 : 3)) + charge * 0.15);
  // revving before a charge: it shudders; the rise: it fades up out of the ground mist
  const shake = charge ? Math.sin(t * 40) * 0.04 : 0;
  I.rig.position.x = shake; I.rig.position.y = s.st === 'rise' ? -2.5 * clamp(1 - (I.alive = (I.alive || 0) + dt) / 3, 0, 1) : 0;
  const tip = appr(I.tip || 0, mode === 5 ? 1 : 0, dt, 3); I.tip = tip;   // derailed: lies tipped over
  I.rig.rotation.z = tip * 1.15; I.rig.position.y += tip * 0.6;
  if (I.shell) { I.shell.visible = mode === 3; I.shell.material.opacity = 0.18 + 0.08 * Math.sin(t * 5); I.shell.scale.set(2.2, 3.0, 5.4); }
  if (s.st === 'dead') { const d = clamp(s.dead, 0, 1); I.rig.rotation.z = tip * 1.15 + d * 0.5; I.rig.position.y -= d * 0.8; }
}
function buildWagon() {
  const C = { wood: 0x7a5a3e, wood2: 0x8e6c4a, dark: 0x2a2e38, ghost: 0x7af0ff, iron: 0x5a6478 };
  const b = new Builder(); b.part('body', null, 0, 0, 0);
  b.box('body', 0, 0.55, 0, 1.4, 0.2, 2.4, C.dark); b.box('body', 0, 1.15, 0, 1.5, 1.0, 2.5, C.wood); b.box('body', 0, 1.15, 0, 1.56, 0.12, 2.56, C.iron);
  b.mirror('body', 0.76, 1.25, 0, 0.04, 0.4, 1.6, C.ghost, () => ({ glow: true })); b.box('body', 0, 1.7, 0, 1.3, 0.12, 2.3, C.wood2);
  for (const z of [-0.8, 0.8]) b.mirror('body', 0.72, 0.42, z, 0.12, 0.6, 0.6, C.dark);
  b.part('eyes', null, 0, 1.25, 1.26); b.mirror('eyes', 0.35, 0, 0, 0.3, 0.22, 0.06, C.ghost, () => ({ glow: true }));
  return { parts: b.finish(), cfg: {} };
}
function animWagon(I, dt, s) { I.rig.position.y = 0.15 + Math.sin(s.t * 2.5 + I.off) * 0.12; I.rig.rotation.z = Math.sin(s.t * 1.7 + I.off) * 0.06 + (s.atk ? 0.2 : 0); I.P.eyes.scale.setScalar(1 + 0.2 * Math.sin(s.t * 6)); }

// ---------------------------------------------------------------- adds
function buildRoot() {
  const C = { bark: 0x4b3625, bark2: 0x624832, dark: 0x2a1d13, moss: 0x4d7a35, sap: 0x6dff5a, bone: 0xd8cfa8 };
  const b = new Builder(); b.part('body', null, 0, 0, 0);
  b.box('body', 0, 0.4, 0, 1.5, 0.8, 1.5, C.dark); b.box('body', 0, 1.2, 0, 1.1, 1.0, 1.1, C.bark); b.box('body', 0.06, 2.0, 0, 0.8, 0.9, 0.8, C.bark2, { rz: 0.12 }); b.box('body', 0.18, 2.7, 0, 0.5, 0.8, 0.5, C.bark, { rz: 0.25 });
  b.box('body', 0.4, 3.2, 0, 0.3, 0.5, 0.3, C.bone, { rz: 0.4 }); b.box('body', 0, 1.7, 0.55, 0.9, 0.2, 0.2, C.moss);
  for (let i = 0; i < 5; i++) { const a = i * 1.26; b.box('body', Math.cos(a) * 0.9, 0.2, Math.sin(a) * 0.9, 0.35, 0.3, 0.9, C.bark, { ry: -a + HALF }); }
  b.part('tip', null, 0.4, 3.35, 0); b.box('tip', 0, 0, 0, 0.3, 0.3, 0.3, C.sap, { glow: true });
  return { parts: b.finish(), cfg: {} };
}
function buildSprout() {
  const C = { bark: 0x5e4630, root: 0x6a4a2c, leaf: 0x58a03a, leaf2: 0x7bc24a, dark: 0x120c08, eye: 0xffb030 };
  const b = new Builder(); b.part('body', null, 0, 0, 0);
  b.box('body', 0, 0.62, 0, 0.5, 0.5, 0.4, C.bark); b.box('body', 0, 0.95, 0, 0.6, 0.45, 0.5, C.bark, { ry: 0.3 }); b.box('body', 0, 1.0, 0.27, 0.34, 0.12, 0.05, C.dark);
  b.box('body', 0, 1.35, 0, 0.5, 0.35, 0.5, C.leaf); b.box('body', 0.15, 1.52, 0.05, 0.4, 0.3, 0.4, C.leaf2, { ry: 0.6 }); b.box('body', -0.17, 1.5, -0.05, 0.34, 0.28, 0.34, C.leaf, { ry: 0.3 });
  b.part('eyes', null, 0, 1.0, 0.26); b.box('eyes', 0.11, 0, 0, 0.09, 0.07, 0.04, C.eye, { glow: true }); b.box('eyes', -0.11, 0, 0, 0.09, 0.07, 0.04, C.eye, { glow: true });
  for (const [n, x] of [['legL', 0.14], ['legR', -0.14]]) { b.part(n, null, x, 0.4, 0); b.box(n, 0, -0.2, 0, 0.16, 0.4, 0.16, C.root); b.box(n, 0, -0.38, 0.05, 0.22, 0.08, 0.3, C.root); }
  for (const [n, x] of [['armL', 0.4], ['armR', -0.4]]) { b.part(n, null, x, 0.95, 0); b.box(n, 0, -0.25, 0, 0.12, 0.5, 0.12, C.root); b.box(n, 0, -0.52, 0.04, 0.2, 0.1, 0.2, C.leaf2); }
  return { parts: b.finish(), cfg: {} };
}
function buildMite() {
  const C = { brass: 0xc08a3e, brass2: 0xe0b060, iron: 0x858d97, dark: 0x2a2e34, vent: 0xff7a2a, eye: 0xffd070 };
  const b = new Builder(); b.part('body', null, 0, 0, 0);
  b.box('body', 0, 0.35, 0, 0.8, 0.32, 1.0, C.brass); b.box('body', 0, 0.5, -0.05, 0.7, 0.14, 0.8, C.brass2); b.box('body', 0, 0.3, 0.6, 0.42, 0.26, 0.3, C.iron);
  for (const s of [1, -1]) b.box('body', s * 0.12, 0.38, 0.76, 0.1, 0.1, 0.06, C.eye, { glow: true });
  b.box('body', 0, 0.28, -0.55, 0.5, 0.25, 0.25, C.vent, { glow: true });
  b.part('gear', null, 0, 0.62, -0.05);
  b.box('gear', 0, 0, 0, 0.5, 0.06, 0.5, C.iron); for (let k = 0; k < 4; k++) b.box('gear', 0, 0, 0, 0.7, 0.06, 0.14, C.dark, { ry: k * 0.785 });
  for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, z = [0.3, 0, -0.3][i >> 1]; b.part('l' + i, null, s * 0.35, 0.3, z); b.box('l' + i, s * 0.18, -0.05, 0, 0.36, 0.07, 0.07, C.dark); b.box('l' + i, s * 0.36, -0.15, 0, 0.07, 0.3, 0.07, C.dark); }
  return { parts: b.finish(), cfg: {} };
}
function animRoot(I, dt, s) { I.rig.rotation.z = 0.04 * Math.sin(s.t * 1.3 + I.off); I.P.tip.scale.setScalar(1 + 0.3 * Math.sin(s.t * 4)); I.rig.scale.y = 1 + 0.02 * Math.sin(s.t * 2) + (s.cast ? 0.1 * s.cast[1] : 0); }
function animSprout(I, dt, s) { const w = Math.sin(s.t * 9 + I.off) * 0.6 * s.speed; I.P.legL.rotation.x = w; I.P.legR.rotation.x = -w; I.P.armL.rotation.x = -w * 0.6 - (s.atk ? 1.2 : 0); I.P.armR.rotation.x = w * 0.6 - (s.atk ? 1.2 : 0); I.rig.position.y = Math.abs(Math.sin(s.t * 9 + I.off)) * 0.06 * s.speed; }
function animMite(I, dt, s) { I.P.gear.rotation.y = s.t * 4; for (let i = 0; i < 6; i++) I.P['l' + i].rotation.z = Math.sin(s.t * 12 + i * 1.7) * 0.25 * (0.3 + s.speed); I.rig.position.y = Math.abs(Math.sin(s.t * 12)) * 0.03 * s.speed; }


// ---------------------------------------------------------------- Phượng Bão (kỷ 4)
// A storm phoenix, never a standing bird: a 4 m body carried level on a 14 m span of three-jointed wings (arm, forearm,
// hand), layered like a real raptor's: a thick leading edge, two rows of coverts, long secondaries trailing off the arm and
// seven splayed primaries at the hand, a pale underwing so it reads from below. Night-indigo back, storm-blue breast of
// overlapping scale feathers, a hooked gold beak with a jaw that opens to scream, eyes that burn storm-cyan with a streak
// trailing back, a crest of six long plumes, a hackle ruff, a fan tail and three long trailing plumes in two joints with
// glowing eye-spots. Lightning veins glow along the leading edges and crackle arcs flicker along the wing edges (brighter
// while it calls lightning, constant when enraged). Talons tuck back in flight and reach forward at the end of a dive.
// Its heart (the eye of the storm) shows on the breast when it is grounded after a dive.
// Rig: the origin is where the talons touch when grounded; the body (the root of every part) hangs 1.8 m above it and is
// the pivot for pitch. +z is forward. s.fl = [mode, height over the floor, exposed s]: 0 glide, 1 climb, 2 high, 3 dive, 4 grounded.
const ROC_ARM = [1.7, 1.8, 1.3];   // arm, forearm, hand
function buildRoc() {
  const C = { deep: 0x141a36, body: 0x1f2b58, mid: 0x2e4888, light: 0x5f9ae0, pale: 0x9fc4f0, under: 0x86a2dc, breast: 0x36599f, breast2: 0x6f9ee6,
    tip: 0x10142a, gold: 0xf0c050, gold2: 0xb8862a, cere: 0x3a2a14, leg: 0x8f7c4c, talon: 0x15161c, vein: 0x6fd8ff, vein2: 0xd4f8ff, eye: 0xc8fbff, eye2: 0x3fc8ff };
  const b = new Builder(), G = { glow: true }, D = (x, z) => Math.atan2(x, z);
  // a feather: a thin box from (x, y, z) along the horizontal direction (dx, dz), len long, w wide
  const feather = (part, x, y, z, dx, dz, len, w, h, hex, o) => { const l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l; b.box(part, x + ux * len / 2, y, z + uz * len / 2, w, h, len, hex, { ry: D(ux, uz), rx: o && o.rx || 0, rz: o && o.rz || 0, glow: o && o.glow }); };
  b.part('body', null, 0, 1.8, 0);
  b.box('body', 0, 0, 0.05, 1.3, 1.1, 2.4, C.body); b.box('body', 0, -0.05, 0.85, 1.25, 1.05, 1.0, C.mid); b.box('body', 0, 0.05, -1.1, 0.9, 0.78, 1.0, C.body);
  b.box('body', 0, -0.52, 0.1, 0.95, 0.14, 1.9, C.under);                                                            // the belly: pale storm-blue, not white
  for (let r = 0; r < 4; r++) for (let c = -2; c <= 2; c++) {                                                            // breast scales, lighter at their edges
    if (Math.abs(c) === 2 && r > 1) continue;
    b.box('body', c * 0.24, -0.12 - r * 0.13, 1.33 - r * 0.32, 0.3, 0.16, 0.42, (r + c) & 1 ? C.breast2 : C.breast, { rx: -0.35 });
  }
  for (let i = 0; i < 5; i++) b.box('body', 0, 0.58 - i * 0.03, 0.75 - i * 0.48, 1.05 - i * 0.1, 0.12, 0.62, i & 1 ? C.mid : C.deep, { rx: -0.12 });   // the mantle, overlapping down the back
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) b.box('body', s * 0.62, -0.18, 0.6 - i * 0.45, 0.14, 0.5, 0.6, i & 1 ? C.mid : C.body, { rz: s * 0.25 });   // flank feathers
  b.part('heart', 'body', 0, -0.12, 1.38); b.box('heart', 0, 0, 0, 0.52, 0.52, 0.12, C.vein, G); b.box('heart', 0, 0, 0.05, 0.26, 0.26, 0.1, C.vein2, G);
  // neck and hackles
  b.part('neck', 'body', 0, 0.3, 1.2);
  b.box('neck', 0, 0.22, 0.28, 0.72, 0.74, 0.9, C.mid, { rx: -0.55 }); b.box('neck', 0, 0.12, 0.4, 0.56, 0.5, 0.7, C.breast, { rx: -0.55 });
  for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.6; b.box('neck', Math.sin(a) * 0.38, 0.32 + Math.cos(a) * 0.3, 0.05, 0.14, 0.07, 0.7, i & 1 ? C.light : C.mid, { rx: 0.25 + 0.2 * Math.cos(a), ry: -Math.sin(a) * 0.4 }); }
  // the head: a hawk's skull with heavy brows, a hooked gold beak, a jaw that opens, burning eyes, a crest of six plumes
  b.part('head', 'neck', 0, 0.62, 0.62);
  b.box('head', 0, 0.04, 0.02, 0.7, 0.58, 0.86, C.body); b.box('head', 0, -0.08, 0.12, 0.62, 0.32, 0.7, C.mid); b.box('head', 0, 0.3, -0.05, 0.56, 0.14, 0.7, C.deep);
  for (const s of [1, -1]) b.box('head', s * 0.27, 0.22, 0.3, 0.2, 0.1, 0.42, C.deep, { rz: -s * 0.35, ry: s * 0.1 });   // the brows
  b.box('head', 0, 0.06, 0.47, 0.34, 0.22, 0.1, C.cere);
  b.box('head', 0, 0.04, 0.68, 0.32, 0.26, 0.42, C.gold); b.box('head', 0, -0.06, 0.92, 0.24, 0.24, 0.24, C.gold, { rx: 0.55 }); b.box('head', 0, -0.25, 1.0, 0.13, 0.26, 0.12, C.gold2, { rx: 0.25 });   // the hook
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 0.1, e = 0.3 + (2.5 - Math.abs(i - 2.5)) * 0.1, len = 1.2 + ((i * 7) % 5) * 0.18 + (i === 2 || i === 3 ? 0.7 : 0);
    b.box('head', x, 0.33 + Math.sin(e) * len / 2, -0.2 - Math.cos(e) * len / 2, 0.13, 0.06, len, i & 1 ? C.light : C.mid, { rx: e, ry: x * 0.6 });
    b.box('head', x * 1.3, 0.33 + Math.sin(e) * (len - 0.1), -0.2 - Math.cos(e) * (len - 0.1), 0.16, 0.08, 0.3, C.vein, { glow: true, rx: e, ry: x * 0.6 }); }
  b.part('jaw', 'head', 0, -0.13, 0.5); b.box('jaw', 0, -0.03, 0.2, 0.26, 0.1, 0.42, C.gold2);
  b.part('eyes', 'head', 0, 0.12, 0.3);
  for (const s of [1, -1]) { b.box('eyes', s * 0.35, 0, 0, 0.06, 0.17, 0.28, C.eye, G); b.box('eyes', s * 0.37, 0, 0.03, 0.04, 0.09, 0.12, C.eye2, G); b.box('eyes', s * 0.34, 0.04, -0.36, 0.04, 0.05, 0.5, C.vein, { glow: true, rx: -0.15 }); }
  // the wings: arm, forearm and hand, each a part (they fold and beat in a wave out to the tip)
  for (const s of [1, -1]) {
    const L = s > 0 ? 'L' : 'R', A = 'wing' + L, M = A + 'm', O = A + 'o';
    b.part(A, 'body', s * 0.6, 0.35, 0.45); b.part(M, A, s * ROC_ARM[0], 0, 0); b.part(O, M, s * ROC_ARM[1], 0, 0);
    [[A, ROC_ARM[0], 0.3, 1.75], [M, ROC_ARM[1], 0.26, 1.6]].forEach(([n, len, th, sec], seg) => {
      b.box(n, s * len / 2, 0, 0.12, len + 0.1, th, 0.5, C.mid);                                                         // the leading edge
      b.box(n, s * len / 2, -0.09, -0.75, len, 0.05, 1.55, C.under);                                                     // the underwing
      b.box(n, s * len / 2, -0.12, -0.3, len, 0.03, 0.38, C.pale); b.box(n, s * len / 2, -0.12, -1.05, len, 0.03, 0.22, C.body);   // its coverts: a pale band, a dark bar
      for (let i = 0; i < 6; i++) { const x = s * (0.12 + i * len / 6); b.box(n, x, 0.08, -0.22, len / 6 + 0.06, 0.1, 0.55, i & 1 ? C.light : C.mid, { ry: s * 0.06 }); }   // lesser coverts
      for (let i = 0; i < 5; i++) { const x = s * (0.15 + i * len / 5); b.box(n, x, 0.03, -0.66, len / 5 + 0.08, 0.08, 0.75, i & 1 ? C.body : C.mid); }                       // greater coverts
      for (let i = 0; i < 6; i++) { const x = s * (0.12 + i * len / 6), l = sec - seg * 0.1 + (i & 1) * 0.12; feather(n, x, -0.02, -0.3, s * 0.04 * (seg + i / 6), -1, l, len / 6 + 0.05, 0.06, i & 1 ? C.deep : C.body); b.box(n, x + s * 0.0, -0.02, -0.3 - l + 0.12, len / 6 + 0.02, 0.065, 0.26, C.tip); }   // secondaries, dark tips
      b.box(n, s * len / 2, 0.16, 0.3, len, 0.04, 0.06, C.vein, G);                                                     // the lightning vein on the leading edge
    });
    b.box(O, s * 0.6, 0, 0.08, 1.3, 0.2, 0.36, C.mid); b.box(O, s * 0.55, -0.08, -0.35, 1.1, 0.05, 0.8, C.under);
    for (let i = 0; i < 4; i++) b.box(O, s * (0.15 + i * 0.3), 0.06, -0.25, 0.34, 0.09, 0.5, i & 1 ? C.light : C.mid);
    for (let i = 0; i < 7; i++) {                                                                                        // the primaries: long, splayed fingers
      const a = 0.2 + i * 0.19, x = s * (0.1 + i * 0.19), z = -0.05 + i * 0.03, len = 1.55 + i * 0.16 - (i === 6 ? 0.25 : 0), dx = s * Math.sin(a), dz = -Math.cos(a);
      feather(O, x, -0.02 - i * 0.004, z, dx, dz, len, 0.26 - i * 0.012, 0.06, i & 1 ? C.body : C.deep);
      b.box(O, x + dx * (len - 0.2), -0.02, z + dz * (len - 0.2), 0.27, 0.065, 0.4, C.tip, { ry: D(dx, dz) });
      if (i > 1) feather(O, x + s * 0.11, 0.025, z, dx, dz, len * 0.8, 0.035, 0.03, C.vein, { glow: true });   // a charged edge on the outer primaries
    }
    b.box(O, s * 1.25, 0.12, 0.18, 0.06, 0.04, 0.7, C.vein, { glow: true, ry: s * 0.6 }); b.box(O, s * 0.6, 0.12, 0.27, 1.2, 0.04, 0.05, C.vein2, G);
    // crackle arcs: zigzags along the leading and the trailing edge of the forearm and the hand (they flicker)
    for (const [n, par, len, zs] of [['arc' + L + 'm', M, ROC_ARM[1], [0.42, -1.85]], ['arc' + L + 'o', O, 2.6, [0.35, -1.2]]]) {
      b.part(n, par, 0, 0, 0);
      zs.forEach((z0, e) => { let px = 0.05, py = 0.12, pz = z0; for (let k = 1; k <= 7; k++) { const nx = (len * k) / 7, ny = 0.12 + (hash(k * 3.7 + e * 11 + len) - 0.5) * 0.36, nz = z0 + (hash(k * 5.1 + e * 7) - 0.5) * 0.3 + (n.endsWith('o') && e ? -nx * 0.45 : 0), dx = nx - px, dy = ny - py, dzz = nz - pz, l = Math.hypot(dx, dy, dzz);
        b.box(n, s * (px + nx) / 2, (py + ny) / 2, (pz + nz) / 2, l + 0.04, 0.05, 0.05, k & 1 ? C.vein2 : C.vein, { glow: true, ry: -s * Math.atan2(dzz, dx), rz: s * Math.atan2(dy, Math.hypot(dx, dzz)) }); px = nx; py = ny; pz = nz; } });
    }
    // the legs: feathered thighs, scaled gold-grey shanks, black talons (tucked back in flight)
    b.part('leg' + L, 'body', s * 0.36, -0.5, -0.05);
    b.box('leg' + L, 0, -0.22, 0, 0.38, 0.5, 0.48, C.body); b.box('leg' + L, 0, -0.72, 0.04, 0.15, 0.6, 0.15, C.leg);
    for (let k = -1; k <= 1; k++) b.box('leg' + L, k * 0.11, -1.02, 0.2, 0.07, 0.08, 0.34, C.talon, { ry: k * 0.35, rx: 0.35 }); b.box('leg' + L, 0, -1.02, -0.14, 0.07, 0.08, 0.26, C.talon, { rx: -0.35 });
  }
  // the tail: a fan, and three long plumes in two joints that stream and wave, eye-spots glowing at their tips
  b.part('tail', 'body', 0, 0.08, -1.5);
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.14; feather('tail', Math.sin(a) * 0.2, 0.02 * Math.abs(i - 3), 0, Math.sin(a), -Math.cos(a), 1.6 - Math.abs(i - 3) * 0.08, 0.3, 0.07, i & 1 ? C.mid : C.body); }
  const PL = [[-0.42, 1.7, 0.5], [-0.2, 2.2, 0.25], [0, 2.9, 0], [0.2, 2.2, -0.25], [0.42, 1.7, -0.5]];   // [x, length of the far joint, splay]
  for (const [x, , sp] of PL) { feather('tail', x * 0.5, 0.06, -0.1, -sp * 0.25, -1, 2.2, 0.26, 0.06, x ? C.light : C.mid); feather('tail', x * 0.5 + 0.0, 0.1, -0.3, -sp * 0.25, -1, 1.7, 0.05, 0.03, C.vein, { glow: true }); }
  b.part('tail2', 'tail', 0, 0.06, -2.2);
  for (const [x, l, sp] of PL) {
    const dx = -sp * 0.35, n = Math.hypot(dx, 1), x0 = x * 0.5 - sp * 0.25 * 2.2 / Math.hypot(sp * 0.25, 1);
    feather('tail2', x0, 0, 0, dx, -1, l, 0.22, 0.05, x ? C.mid : C.light);
    const ex = x0 + dx / n * l, ez = -l / n, ry = D(dx, -1);
    b.box('tail2', ex, 0, ez, 0.5, 0.07, 0.62, C.deep, { ry }); b.box('tail2', ex, 0.04, ez, 0.34, 0.05, 0.44, C.vein, { glow: true, ry }); b.box('tail2', ex, 0.07, ez, 0.14, 0.04, 0.18, C.vein2, { glow: true, ry });   // the eye-spot
  }
  return { parts: b.finish(), cfg: {} };
}
function animRoc(I, dt, s) {
  const P = I.P, t = s.t, c = s.cast, k = c ? c[0] : '', p = c ? c[1] : 0, fl = s.fl || ROC_FL0, mode = fl[0], dead = s.st === 'dead';
  const W = I.w4 ||= { fold: 0, ground: 0, dive: 0, up: 0, ph: 0, sweep: 0 };
  W.fold = appr(W.fold, mode === 3 || (mode === 2 && k === 'bo_nhao' && p > 0.75) ? 1 : 0, dt, 7);
  W.ground = appr(W.ground, mode === 4 ? 1 : 0, dt, 6); W.dive = appr(W.dive, mode === 3 ? 1 : 0, dt, 9); W.up = appr(W.up, mode === 1 ? 1 : 0, dt, 5);
  const gust = k === 'gio_quat' ? ease(p) : 0, bolt = k === 'set_danh' ? ease(p) : 0, volley = k === 'mua_long' ? ease(p) : 0, ring = k === 'loc_xoay' ? ease(p) : 0, aim = k === 'bo_nhao' && mode === 2 ? ease(p) : 0;
  const sweep = s.slam > 0 ? clamp(s.slam / 0.3, 0, 1) : 0;   // the blow lands: the wings clap down and forward
  W.sweep = appr(W.sweep, sweep, dt, 20);
  // wing beat: slow and deep while it hovers, fast on the climb; a wave from the shoulder out to the tip
  const hz = mode === 1 ? 1.9 : mode === 2 ? 1.15 : 0.9 + (s.en ? 0.25 : 0) + 0.4 * volley;
  W.ph += dt * hz * TAU; if (W.ph > 1e4) W.ph -= 1e4 - (1e4 % TAU);
  const ph = W.ph + I.off, amp = (1 - W.fold) * (1 - W.ground) * (1 - 0.75 * bolt) * (1 - 0.6 * gust) * (1 - 0.8 * ring) * (dead ? 0 : 1);
  const b0 = Math.sin(ph), b1 = Math.sin(ph - 0.7), b2 = Math.sin(ph - 1.4), upS = 0.5 - 0.5 * Math.cos(ph - 0.35);
  // shoulder: z raises the wing (L +, R -), y sweeps it back (L +, R -), x twists the leading edge
  let z0 = 0.12 + 0.7 * b0 * amp + 0.85 * bolt + 1.05 * gust - 0.75 * W.sweep - 0.3 * W.ground + 0.15 * W.fold + 0.1 * volley;
  let y0 = 0.05 + 0.25 * upS * amp + 1.25 * W.fold + 0.55 * gust - 0.85 * W.sweep + 0.3 * W.ground - 0.35 * volley + 0.1 * bolt;
  let z1 = 0.35 * b1 * amp - 0.25 * W.ground + 0.25 * bolt - 0.15 * W.fold + 0.2 * gust, y1 = 0.15 * upS * amp + 0.95 * W.fold - 0.15 * gust;
  let z2 = 0.45 * b2 * amp + 0.35 * W.ground + 0.15 * bolt + 0.06 * Math.sin(t * 27) * volley, y2 = 0.45 * upS * amp + 0.75 * W.fold - 0.1 * bolt - 0.2 * W.ground;
  if (dead) { z1 = -0.15; y1 = 0.1; z2 = 0.15; y2 = 0.15; }
  P.wingL.rotation.set(0.12 * b0 * amp, y0, z0); P.wingR.rotation.set(0.12 * b0 * amp, -y0, -z0);
  if (dead) { const d = ease(clamp(s.dead, 0, 1)); P.wingL.rotation.set(0, 0.3, -1.6 * d); P.wingR.rotation.set(0, -0.3, -1.0 * d); }   // it lies on its right side: the upper wing drapes down, the lower one lies flat
  P.wingLm.rotation.set(0, y1, z1); P.wingRm.rotation.set(0, -y1, -z1); P.wingLo.rotation.set(0, y2, z2); P.wingRo.rotation.set(0, -y2, -z2);
  // the body: level in a hover (nose a little up, never upright), rearing to call lightning, nose down in the stoop
  const pitchUp = dead ? 0 : 0.22 + 0.1 * W.up + 0.28 * bolt + 0.15 * gust - 0.22 * aim - 1.0 * W.dive - 0.35 * W.ground + 0.05 * Math.sin(ph + 0.6) * amp;
  P.body.rotation.set(-pitchUp, 0, 0); P.body.position.y = 1.8 - 0.22 * b0 * amp - 0.5 * W.ground;
  P.neck.rotation.set(-0.25 * bolt + 0.55 * W.dive + 0.35 * aim + 0.35 * W.ground - 0.08 * b1 * amp + 0.1 * volley, 0.12 * Math.sin(t * 0.6), 0);
  P.head.rotation.set(-0.35 * bolt + 0.25 * W.dive + 0.3 * aim + 0.15 * W.ground + 0.05 * Math.sin(t * 1.3) + pitchUp * 0.6, 0.18 * Math.sin(t * 0.45 + 1) * (1 - W.dive), 0.05 * Math.sin(t * 0.8));
  P.jaw.rotation.x = 0.08 + 0.55 * bolt + 0.4 * W.ground * (0.5 + 0.5 * Math.sin(t * 3)) + 0.35 * volley + (s.en ? 0.15 : 0);
  // tail: streams level behind (it counters the body's pitch), waves down its length, fans out for the volley
  P.tail.rotation.set(pitchUp * 0.75 + 0.1 * Math.sin(ph - 1.8) * amp + 0.45 * W.ground - 0.1 * W.dive, 0.08 * Math.sin(t * 0.9), 0);
  P.tail2.rotation.set(0.16 * Math.sin(t * 1.7 - 1.2) + 0.15 * Math.sin(ph - 2.6) * amp + 0.25 * W.ground, 0.14 * Math.sin(t * 1.1 - 0.5) * (1 - W.dive), 0);
  P.tail.scale.set(1 + 0.35 * volley, 1, 1);
  // talons: tucked back under the tail in flight, reaching forward at the end of the stoop, under the body when grounded
  const legX = dead ? 1.2 : 1.25 * (1 - W.ground) * (1 - W.dive) - 0.7 * W.dive + 0.15 * W.ground;
  P.legL.rotation.set(legX, 0, 0.05); P.legR.rotation.set(legX, 0, -0.05);
  // the whole rig: a slow roll in the hover, a spin for Lốc Xoáy
  I.spin = (I.spin || 0) + dt * ring * 9; if (I.spin > TAU) I.spin -= TAU;
  I.rig.rotation.set(0, ring > 0.01 ? I.spin : 0, dead ? 0 : 0.07 * Math.sin(t * 0.7) * (1 - W.ground));
  // lightning: veins and arcs flicker; steady and bright while it calls the bolt or rages
  const hot = Math.max(bolt, s.en ? 0.6 : 0, 0.3 * W.dive);
  for (let j = 0; j < 4; j++) { const a = P[ROC_ARCS[j]], h = hash(Math.floor(t * 14 + j * 2.3) * 1.37 + j), on = !dead && h > 0.7 - 0.65 * hot; a.visible = on; if (on) a.scale.set(1, 0.6 + 1.2 * hash(h * 9.1 + j), 1); }
  const pulse = 1 + 0.15 * Math.sin(t * 6), ex = s.ex ? 1 : 0;
  P.heart.scale.setScalar(Math.max(0.01, (0.55 + 0.95 * ex) * pulse * (dead ? Math.max(0, 1 - s.dead) : 1)));
  P.eyes.scale.set(1, 1 + 0.5 * bolt + (s.en ? 0.25 * Math.sin(t * 9) : 0), 1 + 0.3 * bolt);
  if (s.st === 'rise') I.rig.scale.setScalar(appr(I.rig.scale.x, 1, dt, 2)); else if (I.rig.scale.x !== 1) I.rig.scale.setScalar(1);
  // dead: it falls out of the air onto its side, the wings spread limp over the floor
  if (dead) { const d = clamp(s.dead, 0, 1.2); P.body.rotation.set(0.25 * d, 0, 1.15 * ease(clamp(d, 0, 1))); P.body.position.y = 1.8 - 1.0 * ease(clamp(d, 0, 1)); P.neck.rotation.x = 0.6 * d; P.head.rotation.set(0.4 * d, 0.5 * d, 0); }
}
const ROC_ARCS = ['arcLm', 'arcLo', 'arcRm', 'arcRo'], ROC_FL0 = [0, 2, 0];
function buildWisp() {
  const C = { a: 0xbfe6ff, b: 0x7ad8ff, c: 0xeaf8ff, d: 0x3a5a8a };
  const b = new Builder(), G = { glow: true }; b.part('body', null, 0, 0.9, 0);
  b.box('body', 0, 0, 0, 0.6, 0.6, 0.6, C.a, G); b.box('body', 0, 0, 0, 0.8, 0.3, 0.3, C.b, { glow: true, ry: 0.6 }); b.box('body', 0, 0, 0, 0.3, 0.3, 0.8, C.b, { glow: true, ry: 0.6 });
  b.part('eyes', 'body', 0, 0.06, 0.31); b.box('eyes', 0.13, 0, 0, 0.1, 0.08, 0.04, C.d); b.box('eyes', -0.13, 0, 0, 0.1, 0.08, 0.04, C.d);
  for (let i = 0; i < 3; i++) { b.part('s' + i, 'body', 0, -0.2 - i * 0.05, 0); b.box('s' + i, 0.45 + i * 0.12, 0, 0, 0.5, 0.06, 0.12, i % 2 ? C.c : C.b, G); }
  return { parts: b.finish(), cfg: {} };
}
function animWisp(I, dt, s) { I.rig.position.y = Math.sin(s.t * 3 + I.off) * 0.15; I.P.body.rotation.y = s.t * 2.5; for (let i = 0; i < 3; i++) I.P['s' + i].rotation.y = s.t * (3 + i) + i * 2.1; I.P.body.scale.setScalar(1 + (s.atk ? 0.25 : 0) + 0.06 * Math.sin(s.t * 7)); }

const DEFS = {
  moc_quy: { build: buildMocQuy, anim: animMocQuy, shell: 3.6 },
  giun_khoan: { build: buildGiun, anim: animGiun },
  boss_root: { build: buildRoot, anim: animRoot, scale: 1 },
  boss_sprout: { build: buildSprout, anim: animSprout, scale: 1 },
  boss_mite: { build: buildMite, anim: animMite, scale: 1 },
  dau_tau_ma: { build: buildTrain, anim: animTrain, shell: 1, shellY: 2.4 },
  boss_ghost_wagon: { build: buildWagon, anim: animWagon, scale: 1 },
  phuong_bao: { build: buildRoc, anim: animRoc },
  boss_storm_wisp: { build: buildWisp, anim: animWisp, scale: 1 },
};
export const BOSS_MODELS = Object.keys(DEFS);
function entry(id) { let e = CACHE.get(id); if (!e) { const r = DEFS[id].build(); let tris = 0; for (const p of r.parts) for (const g of [p.lit, p.glow]) if (g) tris += g.index.count / 3; e = { parts: r.parts, tris }; CACHE.set(id, e); } return e; }
export const bossTriangles = id => entry(id).tris;
export function disposeBossModels() { for (const e of CACHE.values()) for (const p of e.parts) { if (p.lit) p.lit.dispose(); if (p.glow) p.glow.dispose(); } CACHE.clear(); }

let SHELL_GEO = null, OFF = 0;
export function createBossModel(id) {
  const def = DEFS[id]; if (!def) throw new Error(`unknown boss model "${id}"`);
  const ent = entry(id), root = new THREE.Group(), rig = new THREE.Group(); root.name = id; root.add(rig);
  const P = {}, meshes = [];
  for (const pt of ent.parts) {
    const g = new THREE.Group(); g.name = pt.name; g.position.set(pt.pos[0], pt.pos[1], pt.pos[2]); (pt.parent ? P[pt.parent] : rig).add(g); P[pt.name] = g;
    for (let k = 0; k < 2; k++) { const geo = k ? pt.glow : pt.lit; if (!geo) continue; const m = new THREE.Mesh(geo, k ? GLOW : LIT); m.userData.g = k; g.add(m); meshes.push(m); }
  }
  const I = { id, root, rig, P, meshes, wUp: 1, open: 0, slump: 0, under: 0, off: (OFF++ * 2.399963) % TAU, shell: null };
  if (def.shell) { SHELL_GEO ||= new THREE.IcosahedronGeometry(1, 1); I.shell = new THREE.Mesh(SHELL_GEO, new THREE.MeshBasicMaterial({ color: 0x6dff5a, transparent: true, forceSinglePass: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); I.shell.scale.setScalar(def.shell); I.shell.position.y = def.shellY || 3.3; if (id === 'dau_tau_ma') I.shell.material.color.setHex(0x7af0ff); I.shell.visible = false; root.add(I.shell); }
  let hurtMode = false, fade = null, disposed = false;
  const setHurt = on => { if (on === hurtMode) return; hurtMode = on; for (const m of meshes) m.material = on ? (m.userData.g ? GLOW_HURT : LIT_HURT) : (m.userData.g ? GLOW : LIT); };
  function update(dt, s) {
    if (disposed) return; I.t = s.t;
    setHurt(s.hurt > 0 && s.st !== 'dead');
    def.anim(I, dt, s);
    if (s.st === 'dead') {   // after the collapse the model fades (one material clone per mesh, once per death)
      if (!fade) { fade = []; for (const m of meshes) { const c = m.userData.g ? m.material.clone() : entLit(m.material.clone()); c.transparent = true; m.material = c; fade.push(c); } }   // clone() drops the entity-light patch: re-apply it (the lit parts went black)
      const o = clamp(1 - (s.dead - 1.5) / 1.5, 0, 1); for (const c of fade) c.opacity = o; root.visible = o > 0.01;
    }
  }
  function dispose() { if (disposed) return; disposed = true; if (fade) for (const c of fade) c.dispose(); if (I.shell) I.shell.material.dispose(); if (root.parent) root.parent.remove(root); }
  update(0, { t: 0, st: 'fight', cast: null, ex: 0, sh: 0, en: 0, hurt: 0, slam: 0, dead: 0, speed: 0 });
  return { root, update, dispose, id };
}
