// Third-person avatar (F5) and co-op players (R-12, ART §1): a chunky voxel person built from boxes on a 1/16 m grid, merged
// into ONE vertex-coloured geometry per moving part (hips, torso, head, face, hair, upper/lower arms, thighs, shins), so a
// player costs ~13 draws and ~1.5 k triangles. Geometry is cached per outfit and shared by every avatar wearing it; the face
// swaps between a few prebuilt expressions (open, blink, aim, hurt, dead) by reassigning the geometry. Five class outfits plus
// the classless "Thợ Thức". Animation is pure scalar maths on the pivots: idle, walk, run, jump/fall, swing, punch, crossbow aim,
// cast, hurt, death, sit (chair or saddle). No allocation per frame.
import * as THREE from '../../vendor/three.module.min.js?v=20261213d';
import { entLit } from './entlight.js?v=20261213d';

const PI = Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const ease = (cur, to, dt, k) => cur + (to - cur) * Math.min(1, dt * k);
const lerp = (a, b, t) => a + (b - a) * t;

// ---- builder: boxes with baked face shading into per-part buffers ------------------------------------------------------
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color();
const BOX = (() => { const g = new THREE.BoxGeometry(1, 1, 1); return { p: g.attributes.position.array, n: g.attributes.normal.array, i: g.index.array }; })();
const hash = x => { const h = Math.sin(x * 12.9898) * 43758.5453; return h - Math.floor(h); };
export class Boxes {
  constructor() { this.b = new Map(); }
  buf(part) { let b = this.b.get(part); if (!b) { b = { pos: [], nor: [], col: [], idx: [] }; this.b.set(part, b); } return b; }
  // a box centred at (x,y,z) in the part's frame; o: { rx, ry, rz, flat } (flat: no baked shading, for glow trims)
  box(part, x, y, z, w, h, d, hex, o) {
    const B = this.buf(part), base = B.pos.length / 3;
    _e.set(o && o.rx || 0, o && o.ry || 0, o && o.rz || 0); _q.setFromEuler(_e); _v.set(x, y, z); _s.set(w, h, d); _m.compose(_v, _q, _s); _c.setHex(hex);
    const jit = o && o.flat ? 1 : 1 + (hash(base * 0.37 + x * 13.1 + y * 7.7 + z * 3.3) - 0.5) * 0.06;
    for (let i = 0; i < 24; i++) {
      _v.set(BOX.p[i * 3], BOX.p[i * 3 + 1], BOX.p[i * 3 + 2]).applyMatrix4(_m); B.pos.push(_v.x, _v.y, _v.z);
      _n.set(BOX.n[i * 3], BOX.n[i * 3 + 1], BOX.n[i * 3 + 2]).applyQuaternion(_q); B.nor.push(_n.x, _n.y, _n.z);
      const sh = o && o.flat ? 1 : (_n.y > 0.5 ? 1.06 : _n.y < -0.5 ? 0.78 : 1) * jit;
      B.col.push(_c.r * sh, _c.g * sh, _c.b * sh);
    }
    for (let i = 0; i < BOX.i.length; i++) B.idx.push(base + BOX.i[i]);
    return this;
  }
  // the same box on both sides (x and -x); for parts named ...L/...R use pair()
  sym(part, x, y, z, w, h, d, hex, o) { this.box(part, x, y, z, w, h, d, hex, o); return this.box(part, -x, y, z, w, h, d, hex, o && (o.ry || o.rz) ? { ...o, ry: -(o.ry || 0), rz: -(o.rz || 0) } : o); }
  // a box on the left part and its mirror on the right part (parts are mirrored about their own pivot)
  pair(base, x, y, z, w, h, d, hex, o) { this.box(base + 'L', -x, y, z, w, h, d, hex, o && (o.ry || o.rz) ? { ...o, ry: -(o.ry || 0), rz: -(o.rz || 0) } : o); return this.box(base + 'R', x, y, z, w, h, d, hex, o); }
  geo(part) {
    const B = this.b.get(part); if (!B || !B.pos.length) return null;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(B.col, 3)); g.setIndex(B.idx); g.computeBoundingSphere(); return g;
  }
  tris() { let n = 0; for (const B of this.b.values()) n += B.idx.length / 3; return n; }
}
export const LIT = entLit(new THREE.MeshLambertMaterial({ vertexColors: true }));
export const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });

// ---- skeleton (metres, feet at 0, forward +z) ---------------------------------------------------------------------------
// hips pivot 0.88 | waist → shoulder pivot +0.48 | head pivot (neck base) +0.56 | elbow -0.28 | fist centre 0.265 below the elbow
// thigh 0.42 to the knee | shin + boot 0.46 to the sole
export const SK = { hipY: 0.88, shY: 0.48, shX: 0.31, neckY: 0.55, elbow: -0.28, fist: -0.265, legX: 0.105, knee: -0.42 };
const SKIN = 0xc98e6a, SKIN_D = 0xb47a58, PALM = 0xdca584, LIP = 0x8a4636, EYE_W = 0xf2ece0, IRIS = 0x2a1c16, BLUSH = 0xd88a72;

// ---- outfits: palette from lacquer and Vietnamese ceramics (son, vàng kim, đen sơn, ngọc, chàm, đất nung, ngà) ----------
export const OUTFITS = {
  // classless: indigo tunic, lacquer-red sash, earth trousers
  none: { hair: 0x1b1410, style: 'short', tunic: 0x2b3f73, tunic2: 0x22325c, trim: 0xc9a24a, sash: 0xb8322a, pants: 0x4a3626, boot: 0x2a1c14, sleeve: 'long' },
  // Thợ Máy: rolled sleeves, leather apron, tool belt with a hammer, red bandana, brass-capped boots
  tho_may: { hair: 0x221812, style: 'bandana', tunic: 0xcdb98e, tunic2: 0xb09a70, trim: 0xd9a441, sash: 0x5b3b22, pants: 0x3e3a40, boot: 0x3a2618, sleeve: 'rolled', apron: 0x7a4a2a, band: 0xb8322a },
  // Hoa Tiêu: short padded flight jacket with a fleece collar, long red scarf, goggles, gloves, riding breeches and tall boots
  hoa_tieu: { hair: 0x3a2516, style: 'tousled', tunic: 0x2f6f99, tunic2: 0x245a7e, trim: 0xe8dcc0, sash: 0x5b3b22, pants: 0xb59a6a, boot: 0x3a2214, sleeve: 'long', scarf: 0xb8322a, gloves: 0x4a2e1c, tallBoots: 1, breeches: 1 },
  // Xạ Thủ: hooded capelet, quiver of bolts on the back, a bracer, wrapped shins
  xa_thu: { hair: 0x2a1a12, style: 'tail', tunic: 0x5e4a36, tunic2: 0x4c3a2a, trim: 0xc9573f, sash: 0x3a2a1e, pants: 0x4b4636, boot: 0x3a2a1c, sleeve: 'long', cape: 0x9a3a2a, quiver: 0x6b4423, wraps: 0xcdbb94, bracer: 0x5b3b22 },
  // Kiếm Khách: long robe with knee panels, wide dark sash with tails, topknot, one lacquer shoulder guard, scabbard
  kiem_khach: { hair: 0x141010, style: 'topknot', tunic: 0x8fb0d8, tunic2: 0x6f90bb, trim: 0xe8dcc0, sash: 0x1d1a18, pants: 0xe2dccd, boot: 0x1d1a18, sleeve: 'wide', robe: 1, guard: 0x7a1d16, scabbard: 0x2a1c14 },
  // Cơ Sư: long jade coat with brass buttons, backpack with a coil and an aerial, a lens over one eye, gloves
  co_su: { hair: 0x2e2a2a, style: 'long', tunic: 0x3f9a7a, tunic2: 0x2f7a60, trim: 0xc9a24a, sash: 0x2a2420, pants: 0x34302c, boot: 0x2a2420, sleeve: 'long', coat: 1, pack: 0x6a6f76, gloves: 0x3a3430, lens: 1 },
};

function buildBody(id) {
  const O = OUTFITS[id] || OUTFITS.none, b = new Boxes(), T = O.tunic, T2 = O.tunic2;
  // ---- legs: thighs (trousers), shins (trousers + boot). Parts are in their pivot frames.
  const thW = O.breeches ? 0.2 : 0.18;
  b.pair('thigh', 0, -0.2, 0, thW, 0.44, 0.19, O.pants);
  b.pair('thigh', 0, -0.39, 0.0, thW + 0.005, 0.05, 0.195, O.pants);   // knee seam
  b.pair('shin', 0, -0.16, 0, 0.165, 0.3, 0.175, O.pants);
  if (O.wraps) for (let k = 0; k < 4; k++) b.pair('shin', 0, -0.06 - k * 0.055, 0, 0.172, 0.03, 0.182, O.wraps);
  const bootH = O.tallBoots ? 0.3 : 0.17;
  b.pair('shin', 0, -0.46 + bootH / 2, 0.0, 0.18, bootH, 0.2, O.boot);        // boot shaft
  b.pair('shin', 0, -0.43, 0.045, 0.19, 0.06, 0.29, O.boot);                   // foot, toe forward
  b.pair('shin', 0, -0.455, 0.045, 0.195, 0.02, 0.3, 0x1a120c);                // sole
  b.pair('shin', 0, -0.46 + bootH, 0, 0.19, 0.03, 0.21, O.tallBoots ? 0x5b3b22 : O.boot);   // boot cuff
  if (id === 'tho_may') b.pair('shin', 0, -0.42, 0.17, 0.17, 0.06, 0.04, 0xc9a24a);          // brass toe caps
  // ---- hips: pelvis, belt or sash
  b.box('hips', 0, 0.02, 0, 0.42, 0.16, 0.23, O.pants);
  b.box('hips', 0, 0.09, 0, 0.44, 0.07, 0.25, O.sash);
  if (id === 'none') { b.box('hips', 0.1, 0.09, 0.128, 0.06, 0.06, 0.01, O.trim); b.box('hips', -0.17, 0.02, 0.1, 0.05, 0.12, 0.03, O.sash, { rz: 0.15 }); }   // knot and tail
  // ---- torso: waist to shoulders; tunic layers
  const sl = O.sleeve;
  b.box('torso', 0, 0.12, 0, 0.42, 0.2, 0.24, T2);                // waist
  b.box('torso', 0, 0.34, 0, 0.48, 0.26, 0.27, T);                // chest
  b.box('torso', 0, 0.48, 0, 0.5, 0.06, 0.26, T);                 // shoulders
  b.box('torso', 0, 0.535, 0, 0.14, 0.06, 0.14, SKIN);            // neck
  // collar / placket: the tunic's front closes on the right (áo cánh)
  b.box('torso', 0.07, 0.3, 0.137, 0.035, 0.34, 0.01, O.trim);
  b.box('torso', 0, 0.505, 0.0, 0.22, 0.03, 0.2, O.trim);
  for (const y of [0.2, 0.3, 0.4]) b.box('torso', 0.07, y, 0.145, 0.025, 0.025, 0.01, id === 'co_su' ? 0xc9a24a : 0x2a1c14);
  if (O.coat || O.robe) { b.box('torso', 0, 0.02, 0, 0.44, 0.06, 0.27, O.sash); }
  // ---- class layers
  if (O.apron) {   // bib apron with a pocket, straps over the shoulders, tool belt with pouches and a hammer
    b.box('torso', 0, 0.28, 0.142, 0.32, 0.34, 0.02, O.apron).box('torso', 0, 0.22, 0.155, 0.14, 0.08, 0.012, 0x5b3b22);
    b.sym('torso', 0.13, 0.46, 0.02, 0.04, 0.03, 0.27, O.apron);
    b.box('hips', 0, 0.09, 0, 0.46, 0.06, 0.27, 0x5b3b22).box('hips', 0, 0.09, 0.14, 0.06, 0.05, 0.01, 0xc9a24a);
    b.box('hips', -0.2, 0.0, 0.08, 0.08, 0.1, 0.07, 0x6b4a30).box('hips', 0.2, 0.0, 0.05, 0.07, 0.09, 0.08, 0x6b4a30);
    b.box('hips', 0.245, -0.1, -0.02, 0.03, 0.22, 0.03, 0x6b4423).box('hips', 0.245, -0.22, -0.02, 0.05, 0.05, 0.09, 0x8e939c);   // hammer
    b.pair('thigh', 0.01, -0.12, 0.105, 0.17, 0.3, 0.02, O.apron);     // the apron's skirt, split over the thighs
  }
  if (O.scarf) {   // fleece collar, scarf wrapped at the neck and trailing over the right shoulder behind
    b.box('torso', 0, 0.5, 0, 0.34, 0.07, 0.3, O.trim);
    b.box('torso', 0, 0.54, 0.0, 0.2, 0.06, 0.2, O.scarf).box('torso', 0.09, 0.36, -0.155, 0.08, 0.3, 0.02, O.scarf, { rz: -0.12, rx: 0.12 }).box('torso', 0.11, 0.19, -0.18, 0.08, 0.08, 0.02, 0x8a2620, { rx: 0.2 });
    b.box('torso', 0, 0.12, 0, 0.44, 0.08, 0.26, 0x22506e);   // the jacket's waistband
    b.box('torso', -0.09, 0.32, 0.14, 0.012, 0.3, 0.012, 0x8e939c);   // zip
  }
  if (O.cape) {   // hooded capelet over the shoulders, the hood folded behind the neck; quiver across the back
    b.box('torso', 0, 0.43, 0, 0.56, 0.14, 0.31, O.cape).box('torso', 0, 0.36, 0, 0.54, 0.06, 0.3, 0x7a2a1e);
    b.box('torso', 0, 0.55, -0.12, 0.26, 0.12, 0.1, O.cape);
    b.box('torso', 0.05, 0.3, -0.17, 0.11, 0.36, 0.08, O.quiver, { rz: -0.35 }).box('torso', 0.12, 0.49, -0.17, 0.12, 0.04, 0.09, 0x3a2a1e, { rz: -0.35 });
    for (const [dx, c] of [[-0.03, 0xe8dcc0], [0.0, 0xc9573f], [0.03, 0xe8dcc0]]) b.box('torso', 0.15 + dx, 0.56, -0.17, 0.02, 0.07, 0.04, c, { rz: -0.35 });
    b.box('torso', 0, 0.3, 0.13, 0.5, 0.025, 0.02, 0x3a2a1e, { rz: 0.6 });   // quiver strap across the chest
  }
  if (O.robe) {   // long robe: collar crossing to the right, panels to the knee on each thigh, sash tails; guard on the left shoulder
    b.box('torso', 0.04, 0.36, 0.138, 0.04, 0.3, 0.01, O.trim, { rz: -0.5 });
    b.pair('thigh', 0, -0.17, 0.0, 0.215, 0.36, 0.205, T);
    b.pair('thigh', 0, -0.355, 0.0, 0.22, 0.03, 0.21, T2);
    b.box('hips', 0, 0.09, 0, 0.47, 0.1, 0.27, O.sash).box('hips', 0.16, -0.06, 0.14, 0.06, 0.22, 0.02, O.sash, { rz: 0.1 }).box('hips', 0.21, -0.04, 0.142, 0.05, 0.18, 0.02, O.sash, { rz: -0.08 });
    b.box('hips', -0.25, -0.08, 0.0, 0.05, 0.08, 0.06, 0x2a1c14).box('hips', -0.27, -0.12, -0.08, 0.045, 0.46, 0.06, O.scabbard, { rx: 0.6 }).box('hips', -0.27, 0.1, 0.07, 0.05, 0.12, 0.05, 0xc9a24a, { rx: 0.6 }).box('hips', -0.27, 0.05, 0.035, 0.12, 0.025, 0.06, 0xc9a24a, { rx: 0.6 });
  }
  if (O.coat) {   // long coat: tails on the thighs, lapels, pockets; backpack with coil and aerial
    b.sym('torso', 0.08, 0.38, 0.138, 0.08, 0.2, 0.012, T2, { rz: 0.15 });
    b.pair('thigh', 0, -0.17, -0.02, 0.21, 0.36, 0.2, T);
    b.pair('thigh', 0.0, -0.1, 0.105, 0.1, 0.08, 0.012, T2);
    b.box('torso', 0, 0.3, -0.18, 0.34, 0.34, 0.12, O.pack).box('torso', 0, 0.3, -0.245, 0.24, 0.24, 0.02, 0x4a4f56);
    for (let k = 0; k < 4; k++) b.box('torso', 0, 0.2 + k * 0.065, -0.255, 0.16, 0.03, 0.02, 0xc87437);
    b.box('torso', 0.12, 0.58, -0.2, 0.02, 0.22, 0.02, 0x2a2420).box('torso', 0.12, 0.7, -0.2, 0.04, 0.04, 0.04, 0x7fc9a6);
    b.sym('torso', 0.12, 0.38, 0.13, 0.03, 0.26, 0.02, 0x2a2420);   // pack straps
  }
  if (O.guard) b.box('upperL', -0.02, -0.02, 0, 0.19, 0.09, 0.2, O.guard).box('upperL', -0.025, -0.075, 0, 0.18, 0.04, 0.19, 0xc9a24a);
  // ---- arms: upper (sleeve) and lower (forearm + blocky fist like the first-person hand: palm, four square fingers, thumb)
  const sw = sl === 'wide' ? 0.17 : 0.145;
  b.pair('upper', 0, -0.13, 0, sw, 0.3, sw + 0.01, T);
  b.pair('upper', 0, 0.0, 0, sw + 0.015, 0.06, sw + 0.025, T);   // shoulder cap
  if (sl === 'rolled') { b.pair('lower', 0, -0.06, 0, 0.13, 0.12, 0.135, SKIN).pair('lower', 0, -0.015, 0, 0.15, 0.05, 0.155, T2); }
  else if (sl === 'wide') { b.pair('lower', 0, -0.07, 0, 0.17, 0.16, 0.18, T).pair('lower', 0, -0.155, 0, 0.175, 0.025, 0.185, O.trim); b.pair('lower', 0, -0.17, 0, 0.115, 0.04, 0.12, SKIN); }
  else { b.pair('lower', 0, -0.07, 0, 0.14, 0.15, 0.145, T).pair('lower', 0, -0.15, 0, 0.145, 0.025, 0.15, O.trim); b.pair('lower', 0, -0.17, 0, 0.115, 0.04, 0.12, SKIN); }
  if (O.bracer) b.box('lowerL', 0, -0.1, 0, 0.15, 0.12, 0.155, O.bracer).box('lowerL', 0, -0.1, 0.08, 0.04, 0.08, 0.01, 0xc9573f);
  const hand = O.gloves || SKIN, knuck = O.gloves ? O.gloves : SKIN_D, f = SK.fist;   // fist centre in the lower arm's frame
  b.pair('lower', 0, f + 0.0, -0.005, 0.12, 0.1, 0.12, hand);                                  // back of the hand
  for (let k = 0; k < 4; k++) b.pair('lower', -0.0375 + k * 0.025, f - 0.06, 0.012, 0.024, 0.045, 0.1, k & 1 ? hand : knuck);   // curled fingers
  b.pair('lower', 0, f - 0.055, 0.06, 0.11, 0.035, 0.03, O.gloves || PALM);                   // finger tips folded in
  b.pair('lower', -0.068, f - 0.01, 0.035, 0.03, 0.07, 0.04, hand, { rz: 0.25 });              // thumb on the inner side
  if (O.gloves) b.pair('lower', 0, f + 0.06, 0, 0.14, 0.035, 0.14, 0x2a1c14);                  // glove cuff
  // ---- head: skull, ears, nose; neck under it
  b.box('head', 0, 0.2, 0, 0.4, 0.4, 0.38, SKIN);
  b.box('head', 0, 0.035, 0.01, 0.34, 0.06, 0.32, SKIN_D);   // jaw shadow
  b.sym('head', 0.205, 0.19, -0.01, 0.03, 0.08, 0.07, SKIN_D);
  b.box('head', 0, 0.14, 0.2, 0.05, 0.065, 0.04, SKIN_D);
  // ---- hair
  const H = O.hair, hs = O.style;
  b.box('hair', 0, 0.39, -0.01, 0.42, 0.07, 0.41, H);
  b.box('hair', 0, 0.27, -0.185, 0.42, hs === 'long' ? 0.36 : 0.26, 0.05, H);
  b.sym('hair', 0.207, 0.31, -0.04, 0.03, 0.14, 0.3, H);
  const fr = hs === 'tousled' ? [[-0.15, 0.06], [-0.07, 0.09], [0.02, 0.05], [0.1, 0.08], [0.16, 0.05]] : hs === 'topknot' ? [[-0.13, 0.05], [0.13, 0.05]] : [[-0.15, 0.07], [-0.08, 0.05], [0.0, 0.04], [0.09, 0.06], [0.16, 0.09]];
  for (const [x, h] of fr) b.box('hair', x, 0.375 - h / 2, 0.195, 0.08, h, 0.035, H);
  if (hs === 'short') { b.box('hair', -0.08, 0.44, 0.04, 0.14, 0.05, 0.16, H).box('hair', 0.07, 0.435, -0.06, 0.16, 0.04, 0.18, H); b.sym('hair', 0.205, 0.21, 0.08, 0.025, 0.08, 0.05, H); }
  if (hs === 'topknot') { b.box('hair', 0, 0.46, -0.03, 0.12, 0.08, 0.12, H).box('hair', 0, 0.515, -0.03, 0.09, 0.05, 0.09, H).box('hair', 0, 0.46, -0.03, 0.13, 0.025, 0.13, O.trim); b.sym('hair', 0.17, 0.2, 0.16, 0.035, 0.18, 0.03, H); }
  if (hs === 'tail') { b.box('hair', 0, 0.3, -0.225, 0.08, 0.06, 0.04, 0xc9573f).box('hair', 0, 0.16, -0.24, 0.08, 0.24, 0.06, H, { rx: 0.15 }); }
  if (hs === 'long') { b.box('hair', 0, 0.02, -0.2, 0.36, 0.12, 0.05, H); b.sym('hair', 0.2, 0.14, -0.1, 0.03, 0.2, 0.14, H); }
  if (hs === 'bandana') { b.box('hair', 0, 0.33, 0, 0.43, 0.06, 0.41, O.band); b.box('hair', 0.05, 0.3, -0.225, 0.06, 0.05, 0.04, O.band).box('hair', 0.08, 0.22, -0.23, 0.04, 0.12, 0.02, O.band, { rz: -0.3 }).box('hair', 0.02, 0.21, -0.23, 0.04, 0.12, 0.02, O.band, { rz: 0.25 }); }
  if (hs === 'tousled') { b.box('hair', 0, 0.335, 0.01, 0.44, 0.04, 0.42, 0x3a2a1e); b.sym('hair', 0.09, 0.335, 0.215, 0.1, 0.075, 0.03, 0xc9a24a); b.sym('hair', 0.09, 0.335, 0.232, 0.07, 0.05, 0.01, 0x6fa8c8); }   // goggles up on the forehead
  // parts → geometries
  const out = {}; for (const p of PARTS) out[p] = b.geo(p); out.tris = b.tris(); return out;
}
const PARTS = ['hips', 'torso', 'head', 'hair', 'upperL', 'upperR', 'lowerL', 'lowerR', 'thighL', 'thighR', 'shinL', 'shinR'];

// faces: eyes with whites, irises and a glint, brows, nose bridge, mouth, cheeks. k: open | blink | aim | hurt | dead
function buildFace(id, k) {
  const O = OUTFITS[id] || OUTFITS.none, b = new Boxes(), z = 0.193, br = O.hair;
  for (const s of [-1, 1]) {
    const x = s * 0.085, closed = k === 'blink' || k === 'dead' || (k === 'aim' && s < 0) || k === 'hurt';
    if (!closed) {
      b.box('f', x, 0.185, z, 0.08, 0.075, 0.012, EYE_W);
      b.box('f', x - s * 0.012, 0.18, z + 0.004, 0.042, 0.065, 0.012, IRIS);
      b.box('f', x - s * 0.002, 0.2, z + 0.008, 0.014, 0.014, 0.008, 0xffffff, { flat: true });
    } else if (k === 'dead') { b.box('f', x, 0.185, z, 0.075, 0.016, 0.012, IRIS, { rz: 0.6 }); b.box('f', x, 0.185, z, 0.075, 0.016, 0.012, IRIS, { rz: -0.6 }); }
    else b.box('f', x, k === 'hurt' ? 0.18 : 0.175, z, 0.08, 0.018, 0.012, IRIS, { rz: k === 'hurt' ? s * 0.25 : 0 });
    // brows: level, frowning when aiming, raised in the middle when hurt
    const rz = k === 'aim' ? s * 0.28 : k === 'hurt' ? -s * 0.35 : -s * 0.06;
    b.box('f', x, k === 'hurt' ? 0.255 : 0.25, z + 0.003, 0.095, 0.026, 0.014, br, { rz });
    b.box('f', s * 0.13, 0.115, z - 0.002, 0.05, 0.03, 0.012, BLUSH);
  }
  if (k === 'hurt' || k === 'dead') b.box('f', 0, 0.075, z, 0.07, k === 'hurt' ? 0.05 : 0.03, 0.012, 0x4a1c16);
  else { b.box('f', 0, 0.075, z, 0.085, 0.02, 0.012, LIP); if (k === 'open') b.sym('f', 0.048, 0.085, z, 0.02, 0.018, 0.012, LIP); }
  if (O.lens) { b.box('f', -0.085, 0.185, z + 0.016, 0.11, 0.11, 0.01, 0xc9a24a); b.box('f', -0.085, 0.185, z + 0.022, 0.08, 0.08, 0.01, 0x7fc9a6, { flat: true }); }
  return b.geo('f');
}
const FACES = ['open', 'blink', 'aim', 'hurt', 'dead'];
const CACHE = new Map();
export function outfitGeo(id) {
  if (!OUTFITS[id]) id = 'none';
  let g = CACHE.get(id); if (g) return g;
  g = buildBody(id); g.face = {}; for (const k of FACES) g.face[k] = buildFace(id, k); CACHE.set(id, g); return g;
}

// ---- the avatar ------------------------------------------------------------------------------------------------------
export class Avatar {
  constructor(outfit = 'none') {
    this.root = new THREE.Group();
    const G = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
    this.body = G(this.root, 0, 0, 0);
    this.hips = G(this.body, 0, SK.hipY, 0);
    this.torso = G(this.hips, 0, 0, 0);
    this.head = G(this.torso, 0, SK.neckY, 0);
    this.armL = G(this.torso, -SK.shX, SK.shY, 0); this.armR = G(this.torso, SK.shX, SK.shY, 0);
    this.foreL = G(this.armL, 0, SK.elbow, 0); this.foreR = G(this.armR, 0, SK.elbow, 0);
    this.handL = G(this.foreL, 0, SK.fist, 0); this.handR = G(this.foreR, 0, SK.fist, 0);   // the Dresser hangs held items and the shield here
    this.cape = G(this.torso, 0, SK.shY + 0.02, -0.15);
    this.legL = G(this.hips, -SK.legX, -0.02, 0); this.legR = G(this.hips, SK.legX, -0.02, 0);
    this.shinL = G(this.legL, 0, SK.knee, 0); this.shinR = G(this.legR, 0, SK.knee, 0);
    this.bone = { hips: this.hips, torso: this.torso, head: this.head, hair: this.head, upperL: this.armL, upperR: this.armR, lowerL: this.foreL, lowerR: this.foreR, thighL: this.legL, thighR: this.legR, shinL: this.shinL, shinR: this.shinR, cape: this.cape, handL: this.handL, handR: this.handR };
    this.meshes = {};
    for (const p of PARTS) { const m = new THREE.Mesh(undefined, LIT); this.bone[p].add(m); this.meshes[p] = m; }
    this.hair = this.meshes.hair; this.faceMesh = new THREE.Mesh(undefined, LIT); this.head.add(this.faceMesh);
    this.outfit = null; this.setOutfit(outfit);
    // state set by the owner each frame (no allocation): air, vy, dead, sit (0 no, 1 chair, 2 saddle)
    this.air = false; this.vy = 0; this.dead = false; this.sit = 0;
    this.t = 0; this.heldKind = 'empty'; this.ph = 1; this._last = 0; this.cast = 1; this.hurtT = 0; this.deadT = 0; this.blinkT = 2; this.face = 'open';
    this.wAir = 0; this.wSit = 0; this.wAim = 0; this.spd = 0; this.lean = 0;
  }
  setOutfit(id) {
    if (!OUTFITS[id]) id = 'none'; if (id === this.outfit) return; this.outfit = id;
    const g = this.geo = outfitGeo(id);
    for (const p of PARTS) { this.meshes[p].geometry = g[p] || EMPTY; this.meshes[p].visible = !!g[p]; }
    this.faceMesh.geometry = g.face[this.face || 'open'];
  }
  get tris() { let n = this.geo.tris + this.geo.face.open.index.count / 3; return n; }
  act(k) { if (k === 2) this.cast = 0; else this.ph = 0; }   // a remote swing / shot (0, 1) or cast (2)
  hurt() { this.hurtT = 0.4; }
  setFace(k) { if (k !== this.face) { this.face = k; this.faceMesh.geometry = this.geo.face[k]; } }
  // swing: the local player's vm.swing (1 on a click, pinned at 0.6 while digging); remote players pass 0 and call act()
  update(dt, pos, yaw, pitch, speed, swing) {
    this.root.position.set(pos[0], pos[1], pos[2]); this.root.rotation.y = -yaw + PI / 2;
    const k = this.heldKind;
    if (swing > this._last + 1e-6 && (swing >= 0.99 || this.ph >= 1)) this.ph = 0;
    this._last = Math.max(0, swing - dt * 4.5);
    this.ph = Math.min(1, this.ph + dt / (k === 'tool' ? 0.36 : k === 'crossbow' ? 0.4 : 0.26));
    this.cast = Math.min(1, this.cast + dt / 0.55);
    this.hurtT = Math.max(0, this.hurtT - dt); this.deadT = this.dead ? this.deadT + dt : 0;
    // weights, eased so nothing pops
    this.spd = ease(this.spd, this.sit || this.dead ? 0 : Math.min(speed, 8), dt, 10);
    this.wAir = ease(this.wAir, this.air && !this.sit ? 1 : 0, dt, 12); this.wSit = ease(this.wSit, this.sit ? 1 : 0, dt, 8); this.wAim = ease(this.wAim, k === 'crossbow' ? 1 : 0, dt, 10);
    const s = this.spd, w = sm(0.2, 2.2, s), r = sm(4.6, 5.8, s), A = 0.5 + 0.28 * r;
    this.t += dt * (1.6 + s * 2.3); const p = this.t, sn = Math.sin(p), cs = Math.cos(p), idle = Math.sin(this.t0 = (this.t0 || 0) + dt * 1.7);
    // ---- legs: swing, knee bend while the leg passes forward; hips bob twice a stride
    let tL = -sn * A * w, tR = sn * A * w, kL = w * (0.08 + (0.55 + 0.75 * r) * Math.max(0, cs)), kR = w * (0.08 + (0.55 + 0.75 * r) * Math.max(0, -cs));
    let hipY = SK.hipY - w * (0.012 + 0.035 * r) * Math.abs(cs) + 0.004 * idle * (1 - w), spread = 0;
    // ---- arms: counter-swing, elbows bent more when running
    let aLx = sn * A * 0.75 * w, aRx = -sn * A * 0.75 * w, aLz = -0.07 - 0.02 * idle * (1 - w), aRz = 0.07 + 0.02 * idle * (1 - w), aLy = 0, aRy = 0;
    let eL = -(0.12 + 0.2 * w + 1.0 * r) - Math.max(0, -sn) * 0.3 * w, eR = -(0.12 + 0.2 * w + 1.0 * r) - Math.max(0, sn) * 0.3 * w;
    let lean = 0.04 * w + 0.2 * r, twist = -sn * 0.1 * w, hipTw = sn * 0.07 * w, headX = -pitch * 0.75, headY = 0, bodyX = 0, bodyY = 0;
    // ---- air: one knee up, arms out; falling fast lifts the arms
    const a = this.wAir;
    if (a > 0.001) {
      const fall = sm(-2, -9, this.vy);
      tL = lerp(tL, -0.7, a); kL = lerp(kL, 1.1, a); tR = lerp(tR, 0.15 - 0.3 * fall, a); kR = lerp(kR, 0.35, a);
      aLx = lerp(aLx, -0.4 - 1.2 * fall, a); aRx = lerp(aRx, -0.2 - 1.2 * fall, a); aLz = lerp(aLz, -0.45, a); aRz = lerp(aRz, 0.45, a); eL = lerp(eL, -0.5, a); eR = lerp(eR, -0.5, a);
    }
    // ---- sit: chair (hips at 0.46, shins down) or saddle (hips just above the root, thighs apart)
    const st = this.wSit;
    if (st > 0.001) {
      const saddle = this.sit === 2;
      tL = lerp(tL, saddle ? -1.1 : -1.5, st); tR = lerp(tR, saddle ? -1.1 : -1.5, st); kL = lerp(kL, saddle ? 1.3 : 1.5, st); kR = lerp(kR, saddle ? 1.3 : 1.5, st);
      hipY = lerp(hipY, saddle ? 0.14 : 0.46, st); spread = saddle ? 0.35 * st : 0.06 * st;
      aLx = lerp(aLx, -0.45, st); aRx = lerp(aRx, -0.45, st); eL = lerp(eL, -0.6, st); eR = lerp(eR, -0.6, st); lean = lerp(lean, 0.05, st);
    }
    // ---- actions on the right arm (aim and cast use both)
    const u = this.ph, k1 = k === 'tool';
    if (this.wAim > 0.001) {   // crossbow: shouldered, both arms along the look, a kick on each shot
      const m = this.wAim, kick = u < 1 ? sm(0, 0.08, u) * (1 - sm(0.08, 1, u)) : 0, ax = -PI / 2 - pitch * 0.9;
      aRx = lerp(aRx, ax - kick * 0.35, m); aRz = lerp(aRz, -0.1, m); aRy = lerp(aRy, 0, m); eR = lerp(eR, -0.05, m);
      aLx = lerp(aLx, ax + 0.22, m); aLz = lerp(aLz, 0.75, m); eL = lerp(eL, -0.55, m);
      twist = lerp(twist, -0.18, m); headY = lerp(headY, 0.12, m); lean = lerp(lean, lean - kick * 0.08, m);
    } else if (k1 && u < 1) {   // a slash: lift high with the elbow cocked, cut down and across, follow through, the torso turns with it
      const lift = sm(0, 0.2, u) * (1 - sm(0.2, 0.36, u)), cut = sm(0.18, 0.42, u) * (1 - sm(0.5, 1, u));
      aRx = aRx * (1 - lift - cut) - 0.35 - 2.4 * lift - 0.9 * cut; aRy = 0.15 * lift - 0.4 * cut; aRz = 0.35 * lift - 0.55 * cut + 0.07;
      eR = -0.2 - 1.1 * lift - 0.1 * cut; twist += 0.3 * lift - 0.45 * cut; lean += 0.12 * cut; aLx -= 0.3 * cut;
    } else if (u < 1) {   // a punch / place: wind the elbow, drive the fist out
      const pu = Math.sin(u * PI); aRx -= pu * 1.4; eR = lerp(eR, -0.1, pu) - (1 - pu) * 0.0; twist -= 0.2 * pu;
    }
    if (this.cast < 1) {   // cast: both palms thrust forward, a lean into it
      const c = Math.sin(this.cast * PI) * (this.cast < 0.25 ? 1 : 1);
      aLx = lerp(aLx, -1.45, c); aRx = lerp(aRx, -1.45, c); aLz = lerp(aLz, 0.2, c); aRz = lerp(aRz, -0.2, c); eL = lerp(eL, -0.1, c); eR = lerp(eR, -0.1, c); lean = lerp(lean, -0.08, c);
    }
    // ---- hurt: flinch back
    const h = this.hurtT > 0 ? Math.sin((1 - this.hurtT / 0.4) * PI) : 0;
    if (h > 0) { lean -= 0.28 * h; headX -= 0.3 * h; aLz -= 0.4 * h; aRz += 0.4 * h; aLx += 0.3 * h; kL += 0.15 * h; kR += 0.15 * h; }
    // ---- death: knees buckle, the body falls back and lies on the ground, arms out
    if (this.dead) {
      const d = sm(0.15, 0.75, this.deadT), buck = sm(0, 0.3, this.deadT) * (1 - d);
      kL += 0.7 * buck; kR += 0.7 * buck; hipY -= 0.12 * buck; tL = lerp(tL, -0.15, d); tR = lerp(tR, 0.05, d); kL = lerp(kL, 0.1, d); kR = lerp(kR, 0.3, d);
      bodyX = -1.48 * d; bodyY = 0.13 * d; aLx = lerp(aLx, -0.3, d); aRx = lerp(aRx, -0.2, d); aLz = lerp(aLz, -1.2, d); aRz = lerp(aRz, 1.2, d); eL = lerp(eL, -0.2, d); eR = lerp(eR, -0.2, d);
      lean = lerp(lean, 0, d); twist = lerp(twist, 0, d); headX = lerp(headX, 0.15, d); headY = lerp(headY, 0.4, d);
    }
    // ---- face: blink every few seconds, squint when aiming, wince when hurt, closed when dead
    this.blinkT -= dt; if (this.blinkT < -0.12) this.blinkT = 2.2 + hash(this.t) * 3;
    this.setFace(this.dead ? 'dead' : h > 0.05 ? 'hurt' : this.blinkT < 0 ? 'blink' : this.wAim > 0.5 ? 'aim' : 'open');
    // ---- write the pose
    this.body.rotation.x = bodyX; this.body.position.y = bodyY;
    this.hips.position.y = hipY; this.hips.rotation.y = hipTw;
    this.torso.rotation.set(lean, twist, 0); this.head.rotation.set(clamp(headX - lean * 0.6, -0.9, 0.8), headY - twist * 0.5, 0);
    this.legL.rotation.set(tL, 0, -spread); this.legR.rotation.set(tR, 0, spread); this.shinL.rotation.x = kL; this.shinR.rotation.x = kR;
    this.armL.rotation.set(aLx, aLy, aLz); this.armR.rotation.set(aRx, aRy, aRz); this.foreL.rotation.x = eL; this.foreR.rotation.x = eR;
    this.cape.rotation.x = Math.max(0.04, 0.06 + 0.15 * w + 0.3 * r + 0.25 * a + lean + 0.03 * idle);   // a cloak hangs plumb when the body leans and trails with speed
  }
}
const EMPTY = new THREE.BufferGeometry();
