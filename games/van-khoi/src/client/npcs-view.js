// Villagers on screen (M5-B): voxel humans built in code like the creatures (boxes merged per moving part, baked vertex
// colours, shared materials), dressed by culture and job, with a name plate, a walk cycle, a work motion per job, sleep and
// talk. Geometry is cached per look (culture, job, sex, age stage, hair, hat) and meshes are pooled, so 40 villagers cost a
// handful of geometries and no per-frame allocation. The server owns everything (npcs.js); this only draws snapshots.
import * as THREE from '../../vendor/three.module.min.js?v=20261223a';
import { entLit, entLight } from './entlight.js?v=20261223a';
import { LOOK, JOBS, CULTURE, ADULT_AGE } from '../shared/data/npcs.js?v=20261223a';
import { STORY_JOBS, isStoryId } from '../shared/data/story.js?v=20261223a';

const PI = Math.PI, TAU = PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fract = x => x - Math.floor(x), hash = x => fract(Math.sin(x * 12.9898) * 43758.5453);
const STATE = ['idle', 'walk', 'work', 'sleep', 'sit', 'talk', 'run'];

// ---- geometry builder ------------------------------------------------------------------------------------------------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color();
const BOX = (() => { const g = new THREE.BoxGeometry(1, 1, 1); return { p: g.attributes.position.array, n: g.attributes.normal.array, i: g.index.array }; })();
class B {
  constructor() { this.parts = {}; this.order = []; }
  part(name, x, y, z) { this.parts[name] = { name, pos: [x, y, z], lit: { pos: [], nor: [], col: [], idx: [] }, glow: { pos: [], nor: [], col: [], idx: [] } }; this.order.push(name); return this; }
  // a box centred at (x,y,z) of the part; o: { rx, ry, rz, glow, shade }
  box(part, x, y, z, w, h, d, hex, o) {
    const P = this.parts[part], buf = o && o.glow ? P.glow : P.lit, glow = !!(o && o.glow);
    _e.set(o && o.rx || 0, o && o.ry || 0, o && o.rz || 0); _q.setFromEuler(_e); _v.set(x, y, z); _s.set(w, h, d); _m.compose(_v, _q, _s); _c.setHex(hex);
    const jit = glow ? 1 : 1 + (hash(buf.pos.length * 0.37 + x * 13.1 + y * 7.7 + z * 3.3) - 0.5) * 0.08 * (o && o.shade !== undefined ? o.shade : 1), base = buf.pos.length / 3;
    for (let i = 0; i < 24; i++) {
      _v.set(BOX.p[i * 3], BOX.p[i * 3 + 1], BOX.p[i * 3 + 2]).applyMatrix4(_m); buf.pos.push(_v.x, _v.y, _v.z);
      _n.set(BOX.n[i * 3], BOX.n[i * 3 + 1], BOX.n[i * 3 + 2]).applyQuaternion(_q); buf.nor.push(_n.x, _n.y, _n.z);
      const sh = glow ? 1 : (_n.y > 0.5 ? 1.1 : _n.y < -0.5 ? 0.68 : Math.abs(_n.x) > 0.5 ? 0.9 : 1) * jit;
      buf.col.push(_c.r * sh, _c.g * sh, _c.b * sh);
    }
    for (let i = 0; i < BOX.i.length; i++) buf.idx.push(base + BOX.i[i]);
    return this;
  }
  mirror(part, x, y, z, w, h, d, hex, o) { this.box(part, x, y, z, w, h, d, hex, o); this.box(part, -x, y, z, w, h, d, hex, o && o.ry !== undefined ? { ...o, ry: -o.ry, rz: -(o.rz || 0) } : o && o.rz ? { ...o, rz: -o.rz } : o); return this; }
  finish() {
    const mk = b => { if (!b.pos.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3)); g.setIndex(b.idx); g.computeBoundingSphere(); return g; };
    return this.order.map(n => ({ name: n, pos: this.parts[n].pos, lit: mk(this.parts[n].lit), glow: mk(this.parts[n].glow) }));
  }
}
const LIT = entLit(new THREE.MeshLambertMaterial({ vertexColors: true })), GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
const lerpHex = (a, b, t) => { const f = s => [a >> s & 255, b >> s & 255]; const [r0, r1] = f(16), [g0, g1] = f(8), [b0, b1] = f(0); return (Math.round(r0 + (r1 - r0) * t) << 16) | (Math.round(g0 + (g1 - g0) * t) << 8) | Math.round(b0 + (b1 - b0) * t); };
const dark = (h, k) => lerpHex(h, 0x000000, k), light = (h, k) => lerpHex(h, 0xffffff, k);

// ---- one human: parts head, torso (with skirt), armL, armR, legL, legR, prop ------------------------------------------
// units are metres for an adult of 1.72 m; children use the same parts with a scale and a bigger head
function buildHuman(k) {
  const L = LOOK[k.culture], skin = L.skin[k.skin % L.skin.length], hairC = k.elder ? 0xd9d6d0 : L.hair[k.hairC % L.hair.length], cl = L.cloth[k.job] || L.cloth.default;
  const main = cl[0], trim = cl[1], dp = k.culture === 'dai_phong', xt = !dp, f = k.sex === 'f';
  const pants = dp ? dark(trim, 0.35) : lerpHex(trim, 0x8a6a40, 0.4), boot = 0x2c2018, leather = 0x5b3b22, steel = 0x9aa2ab, wood = 0x6b4423;
  const b = new B();
  b.part('legL', -0.115, 0.80, 0).part('legR', 0.115, 0.80, 0).part('torso', 0, 0.80, 0).part('armL', -0.30, 1.34, 0).part('armR', 0.30, 1.34, 0).part('head', 0, 1.42, 0).part('prop', 0.30, 1.34, 0);
  // legs: trousers (Đại Phong: loose, quần ống rộng; Xích Thạch: sarwal narrowing to the ankle), boots or sandals
  for (const s of [-1, 1]) {
    const P = s < 0 ? 'legL' : 'legR';
    b.box(P, 0, -0.30, 0, dp ? 0.19 : 0.2, 0.58, 0.2, pants).box(P, 0, -0.62, 0, 0.15, 0.2, 0.17, xt ? skin : pants);
    b.box(P, 0, -0.74, 0.03, 0.17, 0.1, 0.25, xt ? 0xb8864e : boot).box(P, 0, -0.69, 0.0, 0.18, 0.03, 0.18, xt ? 0xb8864e : dark(pants, 0.3));
  }
  // torso: hips, waist, chest; tunic over it; belt, collar; skirts
  b.box('torso', 0, 0.06, 0, 0.40, 0.14, 0.24, pants).box('torso', 0, 0.3, 0, f ? 0.38 : 0.44, 0.36, 0.25, main).box('torso', 0, 0.5, 0, f ? 0.40 : 0.50, 0.16, 0.27, main).box('torso', 0, 0.04, 0, 0.42, 0.16, 0.265, main);
  b.box('torso', 0, 0.1, 0, 0.45, 0.06, 0.28, trim, { shade: 0.3 });                                  // sash / belt
  b.box('torso', 0, 0.62, 0, 0.13, 0.12, 0.13, skin).box('torso', 0, 0.56, 0.0, 0.3, 0.05, 0.285, trim).box('torso', 0, 0.595, -0.06, 0.28, 0.06, 0.12, dark(main, 0.15));   // neckline and collar
  if (dp) { b.box('torso', 0, -0.1, 0.0, 0.42, 0.3, 0.26, main, { rx: 0 }).box('torso', 0, -0.2, 0, 0.44, 0.12, 0.28, trim); }   // áo dài hem to the knee
  if (xt) { b.part('skirt', 0, 0.8, 0); b.box('skirt', 0, -0.35, 0, 0.5, 0.66, 0.3, main).box('skirt', 0, -0.66, 0, 0.52, 0.06, 0.32, trim).box('skirt', 0, -0.2, 0.152, 0.16, 0.5, 0.01, trim); }
  // arms: sleeve, forearm, cuff, hand
  for (const s of [-1, 1]) {
    const P = s < 0 ? 'armL' : 'armR', w = xt ? 0.16 : 0.14;
    b.box(P, 0, -0.2, 0, w, 0.42, 0.16, main).box(P, 0, -0.44, 0.015, 0.12, 0.2, 0.13, xt ? main : skin).box(P, 0, -0.43, 0.015, 0.14, 0.05, 0.15, trim).box(P, 0, -0.55, 0.02, 0.1, 0.1, 0.11, skin).box(P, 0, -0.07, 0, w + 0.02, 0.1, 0.18, main);
  }
  // head: skull, jaw, ears, face (eyes with a white and a pupil, brows, nose, mouth), hair
  b.box('head', 0, 0.14, 0, 0.29, 0.28, 0.29, skin).box('head', 0, 0.01, 0.01, 0.25, 0.08, 0.26, light(skin, 0.0)).box('head', 0, 0.1, 0.0, 0.31, 0.04, 0.3, dark(skin, 0.05));
  b.box('head', 0.155, 0.13, 0, 0.03, 0.07, 0.05, dark(skin, 0.08)).box('head', -0.155, 0.13, 0, 0.03, 0.07, 0.05, dark(skin, 0.08));   // ears
  for (const s of [-1, 1]) {
    b.box('head', 0.075 * s, 0.17, 0.148, 0.065, 0.04, 0.012, 0xf3efe6).box('head', 0.08 * s, 0.17, 0.155, 0.028, 0.035, 0.012, k.eye).box('head', 0.075 * s, 0.215, 0.15, 0.08, 0.018, 0.014, dark(hairC, 0.0), { rz: s * 0.1 });
  }
  b.box('head', 0, 0.115, 0.16, 0.04, 0.07, 0.04, dark(skin, 0.1)).box('head', 0, 0.045, 0.148, 0.09, 0.016, 0.012, f ? 0x9a3a3a : dark(skin, 0.4));
  if (k.elder || k.age > 0.6) b.box('head', 0.08, 0.1, 0.149, 0.04, 0.012, 0.01, dark(skin, 0.2)).box('head', -0.08, 0.1, 0.149, 0.04, 0.012, 0.01, dark(skin, 0.2));   // cheek lines
  const hat = k.hat;
  if (hat !== 'helm' && hat !== 'cookhat') {   // hair
    b.box('head', 0, 0.28, -0.01, 0.31, 0.07, 0.31, hairC).box('head', 0, 0.2, -0.13, 0.31, 0.2, 0.06, hairC).box('head', 0.155, 0.22, -0.01, 0.025, 0.12, 0.29, hairC).box('head', -0.155, 0.22, -0.01, 0.025, 0.12, 0.29, hairC);
    b.box('head', 0, 0.3, 0.12, 0.28, 0.04, 0.07, hairC);                                              // fringe
    if (f && !k.child) { b.box('head', 0, 0.07, -0.16, 0.3, 0.36, 0.06, hairC).box('head', 0.15, 0.1, -0.1, 0.04, 0.3, 0.1, hairC).box('head', -0.15, 0.1, -0.1, 0.04, 0.3, 0.1, hairC); }
    if (k.bun && !hat) b.box('head', 0, 0.38, -0.1, 0.12, 0.1, 0.12, hairC);
    if (k.beard && !f) b.box('head', 0, 0.0, 0.1, 0.22, 0.11, 0.1, hairC).box('head', 0, 0.06, 0.148, 0.12, 0.03, 0.02, hairC);
  }
  // hats by culture
  const H = { non: () => { for (let i = 0; i < 4; i++) b.box('head', 0, 0.32 + i * 0.045, 0, 0.62 - i * 0.15, 0.04, 0.62 - i * 0.15, i % 2 ? 0xd9b96a : 0xe6c97a); b.box('head', 0, 0.3, 0, 0.64, 0.025, 0.64, 0xc9a45a).box('head', 0, 0.2, 0.15, 0.3, 0.012, 0.012, trim); b.box('head', 0, 0.5, 0, 0.06, 0.05, 0.06, 0xc9a24a); },
    khan: () => { b.box('head', 0, 0.34, 0, 0.35, 0.12, 0.35, dark(trim, 0.3)).box('head', 0, 0.41, -0.02, 0.3, 0.07, 0.3, dark(trim, 0.4)).box('head', 0, 0.3, 0, 0.36, 0.025, 0.36, 0xc9a24a); },
    turban: () => { for (let i = 0; i < 3; i++) b.box('head', 0, 0.31 + i * 0.07, 0, 0.35 - i * 0.03, 0.08, 0.35 - i * 0.03, i === 1 ? trim : 0xf1ead6, { ry: i * 0.3 }); b.box('head', 0.05, 0.4, 0.16, 0.14, 0.14, 0.03, trim, { rz: 0.5 }).box('head', 0, 0.52, 0, 0.1, 0.06, 0.1, 0xf1ead6); },
    wrap: () => { b.box('head', 0, 0.31, 0, 0.33, 0.1, 0.33, trim).box('head', 0, 0.28, 0, 0.34, 0.05, 0.34, light(trim, 0.35)).box('head', 0, 0.12, -0.2, 0.28, 0.4, 0.07, trim, { rx: 0.1 }).box('head', 0.17, 0.1, -0.06, 0.04, 0.3, 0.2, trim); },
    helm: () => { b.box('head', 0, 0.3, 0, 0.34, 0.14, 0.34, steel).box('head', 0, 0.2, 0, 0.34, 0.12, 0.34, steel).box('head', 0, 0.4, 0, 0.06, 0.1, 0.3, k.culture === 'dai_phong' ? 0xa8322a : 0x1b8f95).box('head', 0, 0.21, 0.17, 0.06, 0.14, 0.02, steel).box('head', 0, 0.29, 0.178, 0.35, 0.022, 0.02, dark(steel, 0.3)); if (k.job === 'miner') b.box('head', 0, 0.37, 0.17, 0.08, 0.07, 0.05, 0xffd070, { glow: true }); },
    cookhat: () => { b.box('head', 0, 0.3, 0, 0.32, 0.06, 0.32, 0xf4f0e4).box('head', 0, 0.4, 0, 0.28, 0.14, 0.28, 0xf4f0e4).box('head', 0, 0.5, 0, 0.34, 0.1, 0.34, 0xfbf7ec); },
    goggles: () => { b.box('head', 0, 0.3, 0, 0.34, 0.07, 0.34, 0x5b3b22).box('head', 0, 0.26, 0.17, 0.34, 0.05, 0.03, 0x8a6a2c); for (const s of [-1, 1]) b.box('head', 0.08 * s, 0.3, 0.19, 0.1, 0.1, 0.04, 0xd9a441).box('head', 0.08 * s, 0.3, 0.215, 0.07, 0.07, 0.02, 0x9fe6ff, { glow: true }); },
    flightcap: () => { b.box('head', 0, 0.32, 0, 0.34, 0.14, 0.34, 0x6a4a2a).box('head', 0, 0.25, 0, 0.35, 0.04, 0.35, 0x4a3320).box('head', 0.19, 0.2, 0, 0.04, 0.16, 0.16, 0x6a4a2a).box('head', -0.19, 0.2, 0, 0.04, 0.16, 0.16, 0x6a4a2a); for (const s of [-1, 1]) b.box('head', 0.08 * s, 0.34, 0.178, 0.09, 0.08, 0.03, 0xc9d4de).box('head', 0.08 * s, 0.34, 0.195, 0.06, 0.05, 0.02, 0x7fcfff, { glow: true }); },
    ranger: () => { b.box('head', 0, 0.3, 0, 0.66, 0.03, 0.66, 0x3a2a1a).box('head', 0, 0.37, 0, 0.32, 0.14, 0.32, 0x4a3a28).box('head', 0, 0.33, 0, 0.34, 0.04, 0.34, 0xc9402a).box('head', 0, 0.36, 0.17, 0.05, 0.05, 0.02, 0xf0d890, { glow: true }); },
    headband: () => { b.box('head', 0, 0.28, 0, 0.32, 0.05, 0.32, trim).box('head', 0.1, 0.27, -0.17, 0.05, 0.2, 0.02, trim, { rz: 0.2 }); } };
  if (hat && H[hat]) H[hat]();
  // job gear
  const J = k.job;
  if (J === 'smith') { b.box('torso', 0, 0.2, 0.15, 0.34, 0.6, 0.03, leather).box('torso', 0, 0.42, 0.15, 0.3, 0.06, 0.05, dark(leather, 0.3)); b.box('prop', 0, -0.4, 0.0, 0.05, 0.3, 0.05, wood).box('prop', 0, -0.2, 0.0, 0.2, 0.12, 0.12, steel).box('prop', 0, -0.15, 0.0, 0.22, 0.04, 0.14, dark(steel, 0.25)); }
  if (J === 'cook') { b.box('torso', 0, 0.2, 0.15, 0.36, 0.64, 0.03, 0xf4f0e4).box('torso', 0, 0.12, 0.17, 0.36, 0.05, 0.02, trim); b.box('prop', 0, -0.3, 0, 0.04, 0.34, 0.04, wood).box('prop', 0, -0.1, 0, 0.1, 0.04, 0.1, 0xb8b2a2); }
  if (J === 'builder') { b.box('torso', 0, 0.2, 0.15, 0.34, 0.54, 0.03, 0x7a5a34).box('torso', 0.17, 0.12, 0.1, 0.1, 0.12, 0.1, leather); b.box('prop', 0, -0.35, 0, 0.05, 0.3, 0.05, wood).box('prop', 0, -0.17, 0, 0.18, 0.09, 0.09, 0x6a6e74); }
  if (J === 'farmer') { b.box('prop', 0, -0.45, 0, 0.04, 0.8, 0.04, wood).box('prop', 0, 0.0, 0.1, 0.05, 0.05, 0.3, steel, { rx: 0.2 }); b.box('torso', 0, 0.2, 0.0, 0.52, 0.06, 0.3, 0xcfc2a0); }
  if (J === 'trader') { b.box('torso', 0.27, 0.06, 0.0, 0.1, 0.22, 0.2, leather).box('torso', 0.27, 0.19, 0.0, 0.11, 0.04, 0.21, dark(leather, 0.3)).box('torso', 0, 0.42, -0.2, 0.36, 0.42, 0.14, 0xb9945a).box('torso', 0, 0.2, 0.0, 0.5, 0.05, 0.27, 0xd9b25a); b.box('prop', 0, -0.15, 0.0, 0.14, 0.1, 0.1, 0xd9b25a); }
  if (J === 'guard') { b.box('torso', 0, 0.38, 0.0, 0.52, 0.3, 0.29, dark(steel, 0.3)).box('torso', 0, 0.38, 0.15, 0.06, 0.28, 0.02, 0xb8322a).box('armL', 0, -0.07, 0, 0.2, 0.12, 0.2, steel).box('armR', 0, -0.07, 0, 0.2, 0.12, 0.2, steel); b.box('prop', 0, 0.0, 0, 0.04, 1.9, 0.04, wood).box('prop', 0, 0.98, 0, 0.07, 0.3, 0.025, steel).box('prop', 0, 0.86, 0, 0.12, 0.03, 0.05, 0xb8322a); }
  if (J === 'fisher') { b.box('prop', 0, 0.0, 0.0, 0.025, 1.6, 0.025, wood, { rx: -0.6 }).box('prop', 0, 0.62, -0.58, 0.01, 0.9, 0.01, 0xdfe6df); b.box('torso', 0, 0.1, 0.0, 0.5, 0.08, 0.3, 0x3a5a5a); }
  if (J === 'scholar') { b.box('prop', 0, -0.08, 0.0, 0.22, 0.03, 0.3, 0xefe6c8).box('prop', 0, -0.09, 0.0, 0.24, 0.02, 0.32, 0x6a3a2a); b.box('torso', 0, 0.28, 0.14, 0.12, 0.32, 0.03, trim); }
  if (J === 'potter') { b.box('torso', 0, 0.2, 0.15, 0.36, 0.5, 0.03, 0xa8704a); b.box('prop', 0, -0.1, 0.0, 0.18, 0.2, 0.18, 0xc2623a).box('prop', 0, 0.02, 0.0, 0.1, 0.08, 0.1, 0xc2623a).box('prop', 0, -0.1, 0.0, 0.19, 0.03, 0.19, 0x1b8f95); }
  if (J === 'weaver') { b.box('torso', 0, 0.4, 0.0, 0.53, 0.07, 0.3, trim).box('torso', 0, 0.2, 0.15, 0.1, 0.4, 0.03, trim); b.box('prop', 0, -0.2, 0.0, 0.03, 0.4, 0.03, wood).box('prop', 0, -0.05, 0.0, 0.1, 0.1, 0.1, 0xe8dfc6); }
  if (J === 'miner') { b.box('torso', 0, 0.2, 0.15, 0.4, 0.5, 0.03, dark(0x6a5a4a, 0.2)); b.box('prop', 0, -0.4, 0.0, 0.05, 0.4, 0.05, wood).box('prop', 0, -0.22, 0.0, 0.34, 0.05, 0.05, steel).box('prop', 0.17, -0.2, 0.0, 0.05, 0.1, 0.05, steel, { rz: -0.6 }).box('prop', -0.17, -0.2, 0.0, 0.05, 0.1, 0.05, steel, { rz: 0.6 }); }
  // story NPCs (M5-B2): each master carries the tool of the class; Bà Lão Gió a shawl and a wind-chime staff
  if (J === 'windgran') { b.box('torso', 0, 0.5, 0, 0.62, 0.1, 0.36, trim).box('torso', 0, 0.36, -0.15, 0.56, 0.4, 0.06, trim).box('torso', 0, 0.5, 0.16, 0.5, 0.06, 0.05, 0x3f7f86); b.box('prop', 0, -0.3, 0, 0.04, 1.3, 0.04, wood).box('prop', 0, 0.38, 0, 0.1, 0.08, 0.1, 0xc9a24a).box('prop', 0.05, 0.3, 0, 0.025, 0.14, 0.025, 0xe8f2f4, { glow: true }).box('prop', -0.05, 0.28, 0, 0.025, 0.1, 0.025, 0xe8f2f4, { glow: true }); }
  if (J === 'master_tho_may') { b.box('torso', 0, 0.2, 0.15, 0.4, 0.62, 0.03, leather).box('torso', 0, 0.42, 0.15, 0.34, 0.06, 0.05, dark(leather, 0.3)); b.box('torso', 0, 0.3, -0.16, 0.3, 0.3, 0.06, 0xd9a441, { glow: true }).box('torso', 0, 0.3, -0.19, 0.12, 0.12, 0.03, 0x2a2018); b.box('prop', 0, -0.35, 0, 0.05, 0.5, 0.05, steel).box('prop', 0, -0.08, 0, 0.18, 0.1, 0.07, steel).box('prop', 0.06, -0.12, 0, 0.06, 0.1, 0.07, dark(steel, 0.3)); }
  if (J === 'master_hoa_tieu') { b.box('torso', 0, 0.5, 0, 0.5, 0.1, 0.3, 0xe8e0c8).box('torso', 0.1, 0.2, -0.16, 0.12, 0.7, 0.03, 0xe8e0c8, { rx: -0.1 }).box('torso', 0.1, -0.2, -0.22, 0.1, 0.4, 0.02, 0xc9402a, { rx: -0.2 }); b.box('prop', 0, -0.12, 0, 0.16, 0.05, 0.16, 0xc9a24a).box('prop', 0, -0.1, 0, 0.12, 0.03, 0.12, 0x7fcfff, { glow: true }); }
  if (J === 'master_xa_thu') { b.box('torso', 0, 0.12, 0.0, 0.5, 0.5, 0.28, dark(main, 0.15)).box('torso', 0, 0.4, 0.15, 0.34, 0.06, 0.03, 0xc9a24a); b.box('torso', 0, 0.3, -0.18, 0.08, 0.08, 0.9, 0x4a3a28, { rx: 0.0 }); b.box('prop', 0, -0.22, 0.2, 0.06, 0.1, 0.8, 0x4a3a28).box('prop', 0, -0.17, 0.5, 0.04, 0.04, 0.4, steel); }
  if (J === 'master_kiem_khach') { b.box('torso', 0, 0.08, 0, 0.46, 0.08, 0.28, 0xc9b27a).box('torso', 0.26, 0.04, 0.0, 0.05, 0.05, 0.9, 0x8a6a3a, { rx: 0.0, rz: 0.0 }).box('torso', 0.26, 0.04, 0.5, 0.04, 0.04, 0.2, 0x6aa85a); b.box('prop', 0, -0.3, 0.0, 0.04, 0.04, 0.9, 0x6aa85a).box('prop', 0, -0.3, -0.2, 0.05, 0.05, 0.18, 0x3a2a1a); }
  if (J === 'master_co_su') { b.box('torso', 0, 0.36, 0.14, 0.2, 0.2, 0.05, 0xff4a2a, { glow: true }).box('torso', 0, 0.36, 0.12, 0.26, 0.26, 0.03, 0x2a2e34); b.box('torso', 0, 0.3, -0.2, 0.4, 0.5, 0.12, 0x3a424c).box('torso', 0.24, 0.5, -0.2, 0.12, 0.12, 0.12, 0xc9402a, { glow: true }); b.box('prop', 0, -0.2, 0.0, 0.1, 0.1, 0.1, 0xc9402a, { glow: true }).box('prop', 0, -0.3, 0.0, 0.05, 0.2, 0.05, steel); }
  return { parts: b.finish(), tall: 1.72 };
}

// ---- cache and instances --------------------------------------------------------------------------------------------
const CACHE = new Map();
function geometry(key) { let g = CACHE.get(key.id); if (!g) { g = buildHuman(key); let tris = 0; for (const p of g.parts) for (const q of [p.lit, p.glow]) if (q) tris += q.index.count / 3; g.tris = tris; CACHE.set(key.id, g); } return g; }
export function npcTriangles() { let t = 0; for (const g of CACHE.values()) t += g.tris; return t; }

function lookKey(info) {
  const [id, name, job, age, sex, look, nation] = info, child = age < ADULT_AGE, elder = age >= 62, L = LOOK[nation] || LOOK.dai_phong, hats = L.hat;
  const k = { culture: nation, job: child ? null : job, sex, skin: look & 3, hairC: (look >> 2) & 3, eye: [0x2a1a12, 0x3a2418, 0x1a1a1a, 0x2a3a2a][(look >> 4) & 3], hat: child ? null : (hats[job] || null), bun: ((look >> 6) & 3) === 0, beard: ((look >> 8) & 3) === 0 && age > 24, child, elder, age: age / 70 };
  if (elder && !k.hat && nation === 'dai_phong') k.hat = job === 'scholar' ? 'khan' : null;
  k.id = [nation, k.job, sex, k.skin, k.hairC, k.hat, k.bun, k.beard, child ? 1 : elder ? 2 : 0, (look >> 4) & 3].join(':');
  return k;
}
const SCALE_CHILD = (age) => 0.52 + clamp(age / ADULT_AGE, 0, 1) * 0.43;

const POOL = [];
function acquire(info) {
  const key = lookKey(info), g = geometry(key); let inst = POOL.pop();
  if (!inst) {
    const root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
    inst = { root, rig, P: {}, meshes: [] };
  }
  // (re)attach this look's parts
  for (const m of inst.meshes) { m.parent.remove(m); }
  inst.meshes.length = 0; for (const n of Object.keys(inst.P)) { inst.P[n].parent && inst.P[n].parent.remove(inst.P[n]); } inst.P = {};
  for (const pt of g.parts) {
    const grp = new THREE.Group(); grp.position.set(pt.pos[0], pt.pos[1], pt.pos[2]); inst.rig.add(grp); inst.P[pt.name] = grp;
    for (let kk = 0; kk < 2; kk++) { const geo = kk ? pt.glow : pt.lit; if (!geo) continue; const m = new THREE.Mesh(geo, kk ? GLOW : LIT); grp.add(m); inst.meshes.push(m); }
  }
  inst.key = key; return inst;
}

// ---- the view -----------------------------------------------------------------------------------------------------
export class NpcView {
  constructor(game, scene) {
    this.game = game.g; this.scene = scene; this.map = new Map(); this.info = new Map(); this.aimed = null; this.max = game.g.W && game.g.W.presetName === 'low' ? 16 : 60; this.visR = game.g.W && game.g.W.presetName === 'low' ? 36 : 56; this.near = []; this.nearT = 0;   // low: fewer, nearer villagers (≤ 400 k triangles)
    this.say_ = null; this.panel = null; this.marks = new Map();
  }
  // 10 times a second: index loops, the target written into v.to, a stamp instead of a Set (idle allocation, M6 #1)
  onList(m) {
    if (m.info) for (let k = 0; k < m.info.length; k++) this.info.set(m.info[k][0], m.info[k]);
    const stamp = this.stamp = (this.stamp || 0) + 1, list = m.list;
    for (let k = 0; k < list.length; k++) {
      const row = list[k], id = row[0], x = row[1], y = row[2], z = row[3], yaw = row[4];
      let v = this.map.get(id); if (!v) { const info = this.info.get(id); if (!info) continue; v = this.make(id, info, x, y, z, yaw); this.map.set(id, v); this.valsDirty = true; }
      v.seen = stamp; const to = v.to; to[0] = x; to[1] = y; to[2] = z; v.toYaw = yaw; v.st = STATE[row[5]] || 'idle'; v.spd = row[6];
    }
    if (this.map.size) { const L = this.vals(); for (let k = L.length - 1; k >= 0; k--) if (L[k].seen !== stamp) this.drop(L[k].id, L[k]); }
  }
  // the villagers as an array, rebuilt when the map changed: the per-frame loops (aim, update) index it instead of
  // iterating the Map (an iterator result per villager per frame: idle allocation, acceptance M6 #1)
  vals() { const a = this.valsA ||= []; if (this.valsN !== this.map.size || this.valsDirty) { a.length = 0; for (const v of this.map.values()) a.push(v); this.valsN = this.map.size; this.valsDirty = false; } return a; }
  make(id, info, x, y, z, yaw) {
    const inst = acquire(info), age = info[3], v = { id, inst, info, pos: [x, y, z], to: [x, y, z], seen: 0, yaw, toYaw: yaw, st: 'idle', spd: 0, t: Math.random() * 20, ph: 0, amp: 0, w: { sleep: 0, work: 0, sit: 0, talk: 0 }, label: null, story: isStoryId(id), mark: null, scale: age < ADULT_AGE ? SCALE_CHILD(age) : 1 };
    inst.root.scale.setScalar(v.scale); inst.root.position.set(x, y, z); inst.root.visible = true; this.scene.add(inst.root); v.ent = entLight.add(inst.root, 0.4 * v.scale);
    inst.P.head && (inst.P.head.scale.setScalar(age < ADULT_AGE ? 1 + 0.35 * (1 - clamp(age / ADULT_AGE, 0, 1)) : 1));
    return v;
  }
  // quest marks: '!' something to take, '?' something to hand in; sprites only for the marked villagers in view
  setMarks(list) { this.marks = new Map(list.map(m => [m[0], m[1]])); }
  markSprite(kind) {
    const mats = (NpcView.markMats ||= {});
    if (!mats[kind]) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#1a1208'; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); g.lineWidth = 4; g.strokeStyle = kind === '!' ? '#f0d890' : '#8fd4ff'; g.stroke(); g.font = '700 44px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = kind === '!' ? '#f0d890' : '#8fd4ff'; g.fillText(kind, 32, 35); mats[kind] = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false, transparent: true }); }
    const sp = new THREE.Sprite(mats[kind]); sp.scale.set(0.42, 0.42, 1); sp.renderOrder = 11; sp.userData.kind = kind; return sp;
  }
  drop(id, v) { this.valsDirty = true; if (v.mark) { v.inst.root.remove(v.mark); v.mark = null; } entLight.remove(v.ent); this.scene.remove(v.inst.root); if (v.label) { v.label.material.map.dispose(); v.label.material.dispose(); v.inst.root.remove(v.label); } POOL.push(v.inst); this.map.delete(id); }
  label(v) {
    const [, name, job, , , , nation] = v.info, c = document.createElement('canvas'); c.width = 256; c.height = 72; const g = c.getContext('2d');
    g.font = '600 24px system-ui'; const w = Math.min(244, g.measureText(name).width + 28);
    g.fillStyle = '#0b0b10bb'; g.beginPath(); g.roundRect((256 - w) / 2, 2, w, 68, 12); g.fill(); g.strokeStyle = nation === 'xich_thach' ? '#1b8f95' : '#c9a24a'; g.lineWidth = 2; g.stroke();
    g.textAlign = 'center'; g.fillStyle = '#f4efe2'; g.fillText(name, 128, 31); g.font = '500 19px system-ui'; g.fillStyle = nation === 'xich_thach' ? '#58d0c8' : '#e8c25a';
    g.fillText(job === 'stationmaster' && name.startsWith('Trưởng Bến') ? 'Trưởng Bến' : job && STORY_JOBS[job] ? STORY_JOBS[job].vi : job ? JOBS[job].vi : v.info[3] < ADULT_AGE ? 'Trẻ nhỏ' : 'Dân làng', 128, 58);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: true, depthWrite: false, transparent: true })); sp.scale.set(1.2, 0.34, 1); sp.renderOrder = 10; sp.position.y = 2.1 / v.scale; v.inst.root.add(sp); return sp;
  }
  // two villagers standing close in line of sight would draw their plates on top of each other (a ghost second name): keep the nearer
  // (in place: the list keeps the villagers whose plates do not overlap a nearer one's; screen boxes in a scratch array)
  declutter(list) {
    const cam = this.game.W.camera, th = Math.tan(cam.fov * PI / 360), asp = cam.aspect || 1.78, B = this.dcB ||= new Float64Array(16); let n = 0;
    for (let i = 0; i < list.length; i++) {
      const v = list[i]; _v.set(v.pos[0], v.pos[1] + 2.1, v.pos[2]).project(cam); const ex = v.pos[0] - cam.position.x, ez = v.pos[2] - cam.position.z, dist = Math.sqrt(ex * ex + ez * ez) || 1, hw = 0.6 / (dist * th * asp), hh = 0.17 / (dist * th);
      let hid = false; for (let k = 0; k < n; k++) { const o = k * 4; if (Math.abs(B[o] - _v.x) < B[o + 2] + hw && Math.abs(B[o + 1] - _v.y) < B[o + 3] + hh) { hid = true; break; } }
      if (hid) continue; const o = n * 4; B[o] = _v.x; B[o + 1] = _v.y; B[o + 2] = hw; B[o + 3] = hh; list[n++] = v;
    }
    list.length = n; return list;
  }
  // the 4 nearest villagers within 8 m (horizontal), nearest first, into this.near (kept between calls: no arrays at 4 Hz)
  nearest(cam) {
    const out = this.near, D = this.nearD ||= new Float64Array(4), L = this.vals(); let n = 0;
    for (let i = 0; i < L.length; i++) {
      const v = L[i], ex = v.pos[0] - cam.x, ez = v.pos[2] - cam.z, d = Math.sqrt(ex * ex + ez * ez); if (!(d < 8)) continue;
      let j = n < 4 ? n++ : 4; if (j === 4 && d >= D[3]) continue; if (j === 4) j = 3;
      while (j > 0 && D[j - 1] > d) { D[j] = D[j - 1]; out[j] = out[j - 1]; j--; }
      D[j] = d; out[j] = v;
    }
    out.length = n; return out;
  }
  // the NPC the crosshair is on, within reach
  aim(eye, dir, maxD) {
    let best = null, bd = maxD;
    const L = this.vals(); for (let i = 0; i < L.length; i++) { const v = L[i];
      const r = 0.34 * v.scale, h = 1.8 * v.scale;   // box [pos - r, pos + (r, h, r)], no arrays: this runs every frame
      let t0 = 0, t1 = bd;
      for (let a = 0; a < 3; a++) { const o = eye[a], d = dir[a], lo = a === 1 ? v.pos[1] : v.pos[a] - r, hi = a === 1 ? v.pos[1] + h : v.pos[a] + r; if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { t0 = 1e9; break; } continue; } let ta = (lo - o) / d, tb = (hi - o) / d; if (ta > tb) { const q = ta; ta = tb; tb = q; } t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) break; }
      if (t0 <= t1 && t0 < bd) { bd = t0; best = v; }
    }
    if (!best) return null; const r = this.aimR ||= { npc: null, d: 0 }; r.npc = best; r.d = bd; return r;   // read at once by the caller
  }
  talk(eye, dir, blockD) {
    const hit = this.aim(eye, dir, Math.min(4.5, blockD ?? 4.5)); if (!hit) return false;
    this.game.send({ t: 'talk', id: hit.npc.id }); this.game.vm.swing = 0.6; return true;
  }
  say(m) {
    if (!this.panel) {
      if (!document.getElementById('npcss')) { const st = document.createElement('style'); st.id = 'npcss'; st.textContent = `#npcsay{position:fixed;zoom:var(--ui,1);left:50%;bottom:128px;transform:translateX(-50%);width:min(620px,calc(86vw / var(--ui,1)));background:linear-gradient(#1b1712f2,#120f0cf2);border:1px solid #c9a24a88;border-radius:12px;padding:12px 18px 14px;color:#f4efe2;font:16px/1.45 system-ui;box-shadow:0 8px 30px #000a;z-index:30;display:none;pointer-events:none}#npcsay .nm{font-weight:700;font-size:15px;letter-spacing:.02em;color:#e8c25a}#npcsay .nm i{font-style:normal;color:#9fd8d2;font-weight:500;margin-left:8px}#npcsay .tx{margin-top:5px}#npcsay .sh{margin-top:6px;font-size:13px;color:#d9b25a}#npcsay.xt{border-color:#1b8f9599}#npcsay.xt .nm{color:#58d0c8}`; document.head.appendChild(st); }
      this.panel = document.createElement('div'); this.panel.id = 'npcsay'; document.body.appendChild(this.panel);
    }
    const v = this.map.get(m.id), xt = v && v.info[6] === 'xich_thach';
    this.panel.className = xt ? 'xt' : ''; this.panel.innerHTML = `<div class="nm">${esc(m.name)}<i>${esc(m.jobVi)} · ${esc(m.town)}</i></div><div class="tx">${esc(m.text)}</div>${m.shop ? '<div class="sh">Thương nhân: bấm chuột phải lần nữa để xem hàng</div>' : ''}`;
    this.panel.style.display = 'block'; this.sayT = 7; if (this.game.audio && this.game.audio.ui) this.game.audio.ui();
  }
  update(dt, P) {
    if (this.panel && this.sayT > 0 && (this.sayT -= dt) <= 0) this.panel.style.display = 'none';
    const cam = this.game.W.camera.position, sc = this.aimS ||= [[0, 0, 0], [0, 0, 0]], eye = this.game.player.eyeTo(sc[0]), dir = this.game.player.dirTo(sc[1]), aimed = this.aim(eye, dir, 5);
    let drawn = 0;
    if ((this.nearT -= dt) <= 0) { this.nearT = 0.25; this.nearest(cam); this.declutter(this.near); }   // 4 Hz, not every frame
    const near = this.near;
    const pz = this.puppet;   // UX-1.5: the wake-up scene walks Bà Lão Gió over the server's fixed position
    const L = this.vals(); for (let i = 0; i < L.length; i++) { const v = L[i];
      if (pz && v.id === pz.id) { v.to[0] = pz.to[0]; v.to[1] = pz.to[1]; v.to[2] = pz.to[2]; v.st = pz.st; v.spd = pz.spd; v.toYaw = pz.yaw; if (pz.snap) { v.pos[0] = pz.to[0]; v.pos[1] = pz.to[1]; v.pos[2] = pz.to[2]; v.yaw = pz.yaw; pz.snap = false; } }
      const k = Math.min(1, dt * 9), dx = v.to[0] - v.pos[0], dz = v.to[2] - v.pos[2];
      v.pos[0] += dx * k; v.pos[1] += (v.to[1] - v.pos[1]) * k; v.pos[2] += dz * k;
      let dy = v.toYaw - v.yaw; while (dy > PI) dy -= TAU; while (dy < -PI) dy += TAU; v.yaw += dy * k;
      const fx = v.pos[0] - cam.x, fz = v.pos[2] - cam.z, far = Math.sqrt(fx * fx + fz * fz), vis = far < this.visR && Math.abs(v.pos[1] - cam.y) < this.visR && drawn < this.max;   // (height too: seen from 120 m up a town's villagers cost 250 draw calls)
      v.inst.root.visible = vis; if (!vis) continue; drawn++;
      v.t += dt; const root = v.inst.root;
      const rp = root.position, rr = root.rotation; rp.x = v.pos[0]; rp.y = v.pos[1]; rp.z = v.pos[2]; rr._y = -v.yaw + PI / 2; rr._onChangeCallback();   // fields: see pose()
      this.pose(v, dt);   // (pose never read the distance; a fresh double passed to a call is boxed, per villager per frame)
      const mk = this.marks.get(v.id) || null;
      if (mk !== (v.mark ? v.mark.userData.kind : null)) { if (v.mark) { v.inst.root.remove(v.mark); v.mark = null; } if (mk) { v.mark = this.markSprite(mk); v.inst.root.add(v.mark); } }
      if (v.mark) v.mark.position.y = (2.62 + Math.sin(v.t * 3) * 0.05) / v.scale;
      const wantLabel = (near.includes(v) && far > 1.4) || (v.story && far < 14 && far > 1.4) || (aimed && aimed.npc === v); if (wantLabel && !v.label) { v.label = this.label(v); } if (v.label) { v.label.visible = wantLabel; if (wantLabel) { const k = far < 4.5 ? Math.max(0.42, far / 4.5) : 1; v.label.scale.set(1.2 * k, 0.34 * k, 1); } }   // close up the plate keeps the size it has at 4.5 m on screen (it grew over the quest tracker: m6acc night shot)
    }
  }
  // The pose is worked out in plain numbers and written once per joint by setPose: with every job's motion in it this
  // function is too big for V8 to inline three's Euler getters and setters, and each rotation.x read or write through
  // them boxed a double (~400 B a frame per working, sitting or sleeping villager: idle allocation, acceptance M6 #1).
  pose(v, dt) {
    const I = v.inst, P = I.P, w = v.w, st = v.st, ek = 1 - Math.exp(-8 * dt);   // ease(): module-level, no closure per NPC per frame
    w.sleep = ease(w.sleep, st === 'sleep' ? 1 : 0, ek); w.work = ease(w.work, st === 'work' ? 1 : 0, ek); w.sit = ease(w.sit, st === 'sit' ? 1 : 0, ek); w.talk = ease(w.talk, st === 'talk' ? 1 : 0, ek);
    const spd = v.spd || 0; v.amp = ease(v.amp, st === 'walk' || st === 'run' ? clamp(spd / 1.45, 0.4, 1.6) : 0, ek); v.ph += spd * dt * TAU / 1.1;
    const s = Math.sin(v.ph), t = v.t, job = I.key.job, elder = I.key.elder, amp = v.amp, A = POSE;
    const sw = s * 0.62 * amp;
    let legL = sw, legR = -sw, armLx = -sw * 0.75, armRx = sw * 0.75, armLz = 0.04, armRz = -0.04;
    let torsoX = P.torso.rotation._x, headX = 0, headY = -s * 0.05 * amp, rigX = 0, rigPy = 0, rigPz = 0;
    const bob = 0.8 + Math.abs(Math.cos(v.ph)) * 0.025 * amp; P.torso.position.y = bob; if (P.skirt) P.skirt.position.y = bob;
    const breathe = Math.sin(t * 1.7 + I.key.skin) * 0.012; P.torso.scale.y = 1 + breathe;
    if (elder) { rigX = 0.1 * (1 - w.sleep); }
    // idle and gather: look about, shift weight, small gestures
    const idle = 1 - clamp(amp, 0, 1);
    headY += Math.sin(t * 0.55 + v.id.length * 1.3) * 0.35 * idle * (1 - w.work * 0.6); headX += Math.sin(t * 0.43) * 0.06 * idle;
    armLx += Math.sin(t * 0.8) * 0.05 * idle; armRx += Math.sin(t * 0.7 + 1) * 0.05 * idle;
    if (w.sit > 0.01) { const g = Math.sin(t * 1.1 + v.info[5]) * 0.5 + 0.5; armRx += -0.9 * w.sit * g * (v.id.charCodeAt(1) & 1); headY += Math.sin(t * 0.9) * 0.3 * w.sit; rigPy = -0.04 * w.sit; }
    // working: each job has its motion
    const wk = w.work;
    if (wk > 0.01) {
      const q = t * 3.2;
      if (job === 'smith' || job === 'builder' || job === 'miner') { const sw2 = Math.max(0, Math.sin(q * (job === 'smith' ? 1.4 : 0.9))); armRx = (-0.4 - sw2 * 1.6) * wk + armRx * (1 - wk); armLx = -0.5 * wk; rigX += 0.12 * wk; torsoX = 0.1 * sw2 * wk; }
      else if (job === 'farmer') { const hoe = Math.sin(q * 0.8); rigX += 0.55 * wk; armRx = (-0.9 + hoe * 0.6) * wk; armLx = (-0.8 + hoe * 0.5) * wk; headX = -0.4 * wk; }
      else if (job === 'cook') { armRx = -1.0 * wk; armRz = -0.3 * wk + Math.sin(q * 1.2) * 0.25 * wk; armLx = -0.6 * wk; rigX += 0.1 * wk; }
      else if (job === 'scholar') { armRx = -1.1 * wk; armLx = -1.1 * wk; armLz = 0.2 * wk; headX = 0.35 * wk; headY *= 0.4; }
      else if (job === 'trader') { armRx = -0.4 * wk + Math.sin(q * 0.4) * 0.35 * wk; armRz = -0.5 * wk; armLx = -0.3 * wk; }
      else if (job === 'guard') { armRx = -0.2 * wk; headY += Math.sin(t * 0.35) * 0.5 * wk; }
      else if (job === 'fisher') { armRx = -1.0 * wk + Math.sin(t * 0.5) * 0.06; armLx = -0.9 * wk; rigX += 0.06 * wk; }
      else { armRx = -0.9 * wk + Math.sin(q) * 0.2 * wk; armLx = -0.9 * wk + Math.sin(q + 1.5) * 0.2 * wk; headX = 0.3 * wk; rigX += 0.12 * wk; }
    }
    if (w.talk > 0.01) { const g = Math.sin(t * 5) * 0.5 + 0.5; armRx = -0.7 * w.talk - g * 0.3 * w.talk; armRz = -0.35 * w.talk; headX = Math.sin(t * 4) * 0.06 * w.talk; headY *= 0.2; }
    A[10] = armRx; A[11] = armRz;   // the prop is parented to the right shoulder pivot: it follows the arm (before sleep lays it down)
    if (w.sleep > 0.01) {   // lie on the back along the bed: feet to the side the NPC faces
      rigX = -PI / 2 * w.sleep; rigPy = 0.15 * w.sleep; rigPz = 0.82 * w.sleep; legL = legR = 0; armLx = armRx = 0.1; armLz = 0.15; armRz = -0.15;
      P.prop.visible = false; if (v.label) v.label.position.y = 1.0 / v.scale; this.hidden = 0;
    } else { P.prop.visible = true; if (v.label) v.label.position.y = 2.1 / v.scale; }
    A[0] = legL; A[1] = legR; A[2] = armLx; A[3] = armLz; A[4] = armRx; A[5] = armRz; A[6] = torsoX; A[7] = s * 0.09 * amp; A[8] = headX; A[9] = headY;
    A[12] = rigX; A[13] = rigPy; A[14] = rigPz; A[15] = Math.abs(sw) * 0.18;
    setPose(I.rig, P);
  }
  dispose() { for (const [id, v] of this.map) this.drop(id, v); }
}
const ease = (c, t, k) => c + (t - c) * k;
// pose() hands its joint angles over in a Float64Array (a double read from one is not boxed) and setPose writes them into
// three's Euler fields, then calls the Euler's change callback (the Object3D quaternion update) itself, as its setters do.
const POSE = new Float64Array(16);
const eul = (r, x, y, z) => { r._x = POSE[x]; r._y = y < 0 ? 0 : POSE[y]; r._z = z < 0 ? 0 : POSE[z]; r._onChangeCallback(); };
function setPose(rig, P) {
  const A = POSE;
  rig.position.x = 0; rig.position.y = A[13]; rig.position.z = A[14]; eul(rig.rotation, 12, -1, -1);
  { const r = P.legL.rotation; r._x = A[0]; r._onChangeCallback(); } { const r = P.legR.rotation; r._x = A[1]; r._onChangeCallback(); }
  { const r = P.armL.rotation; r._x = A[2]; r._z = A[3]; r._onChangeCallback(); } { const r = P.armR.rotation; r._x = A[4]; r._z = A[5]; r._onChangeCallback(); }
  { const r = P.torso.rotation; r._x = A[6]; r._y = A[7]; r._onChangeCallback(); }
  eul(P.head.rotation, 8, 9, -1); eul(P.prop.rotation, 10, -1, 11);
  if (P.skirt) { const r = P.skirt.rotation; r._x = A[15]; r._onChangeCallback(); }
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
