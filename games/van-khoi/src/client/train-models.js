// M6 trains, client models built in code (review of the m6-train sheet: the NPC engine and coaches read as dark boxes,
// freight wagons as black slabs). Everything here is geometry made once and cached; nothing is built per frame.
//   · NPC locomotive: a steam tank engine 9.7 m long, 2.9 m wide, 4.4 m to the chimney rim: deep green boiler banded in
//     brass, smokebox and flared chimney, steam dome, sand dome, cylinders and slide bars, a cab with a roof and windows,
//     a coal bunker, buffer beams, a slatted cowcatcher and a headlamp. Its six driving wheels, the pony and trailing
//     wheels and the rods are not in this geometry: they are instances of TrainParts (one draw for every wheel of every
//     train, one for every rod) so they turn with the distance run.
//   · NPC coach: a two-tone (lacquer red, ivory) saloon 9.5 m long, 3 m wide, 4.56 m to the roof vents, on two bogies,
//     with windows open to the air, doors with steps and handrails, an arched roof with a clerestory, benches inside at
//     the seats the server hands out, ceiling lamps.
//   · Player trains stay the blocks they were built from, but each bogey block becomes a small bogie with four wheels
//     that turn, and a car carrying chests becomes a freight wagon: plank sides on stakes round its floor and a load that
//     shows what is in the chests and how full they are (logs, an ore or coal heap, crates).
// Car frame: x along the track (+x forward), y up from the rail top, z = -l (to the right of forward).
import * as THREE from '../../vendor/three.module.min.js?v=20261214c';
import { RAIL_TOP } from '../shared/rail.js?v=20261214c';

const PI = Math.PI;
const hash = x => { const s = Math.sin(x * 12.9898) * 43758.5453; return s - Math.floor(s); };

// ---- a small mesh kit: templates transformed and baked into one lit and one glow buffer ---------------------------
const TPL = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16, 1),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 8, 1),
  cone: new THREE.CylinderGeometry(1, 0.62, 1, 16, 1, true),
  hemi: new THREE.SphereGeometry(1, 14, 6, 0, PI * 2, 0, PI / 2),
  sph: new THREE.SphereGeometry(1, 28, 14),
};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color(), _nm = new THREE.Matrix3();
const buf = () => ({ pos: [], nor: [], col: [], idx: [] });
export class Kit {
  constructor() { this.lit = buf(); this.glow = buf(); }
  // template tpl scaled (sx, sy, sz), rotated (o.rx, o.ry, o.rz, order o.order), moved to (x, y, z); o.glow: unlit
  add(tpl, x, y, z, sx, sy, sz, hex, o) {
    const B = o && o.glow ? this.glow : this.lit;
    _e.set(o ? o.rx || 0 : 0, o ? o.ry || 0 : 0, o ? o.rz || 0 : 0, (o && o.order) || 'XYZ'); _q.setFromEuler(_e);
    _m.compose(_v.set(x, y, z), _q, _s.set(sx, sy, sz)); _nm.getNormalMatrix(_m);
    _c.setHex(hex); const k = o && o.glow ? 1 : 1 + (hash(B.pos.length * 0.37 + x * 13.1 + y * 7.7 + z * 3.3) - 0.5) * 0.07;
    const P = tpl.attributes.position, N = tpl.attributes.normal, base = B.pos.length / 3;
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); B.pos.push(_v.x, _v.y, _v.z);
      _n.fromBufferAttribute(N, i).applyMatrix3(_nm).normalize(); B.nor.push(_n.x, _n.y, _n.z);
      B.col.push(_c.r * k, _c.g * k, _c.b * k);
    }
    const I = tpl.index.array; for (let i = 0; i < I.length; i++) B.idx.push(base + I[i]);
    return this;
  }
  box(x, y, z, w, h, d, hex, o) { return this.add(TPL.box, x, y, z, w, h, d, hex, o); }
  // a cylinder of radius r and length len along axis 'x', 'y' or 'z'
  cyl(x, y, z, r, len, axis, hex, o = {}) {
    const t = o.seg === 8 ? TPL.cyl8 : TPL.cyl;
    return this.add(t, x, y, z, r, len, r, hex, { ...o, rx: axis === 'z' ? PI / 2 : o.rx || 0, rz: axis === 'x' ? PI / 2 : o.rz || 0 });
  }
  marks() { return this.lit.idx.length; }   // index count so far (the end of a piece, for draw ranges)
  static geo(b) {
    if (!b.pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    g.setIndex(b.idx); g.computeBoundingSphere(); return g;
  }
  finish() { return { lit: Kit.geo(this.lit), glow: Kit.geo(this.glow) }; }
}

// ---- palettes ----------------------------------------------------------------------------------------------------
const C = {
  boiler: 0x2c5040, boiler2: 0x244436, graph: 0x2e3035, graph2: 0x1f2024, under: 0x1b1c1f, soot: 0x0c0c0d,
  brass: 0xc9a050, brass2: 0xe8c878, steel: 0x9aa0a8, red: 0xa0302a, coal: 0x18181b, lamp: 0xfff1c0, fire: 0xff8a3a,
  glass: 0x9cbccc, roof: 0x3a3c42, roof2: 0x46484f,
  lacquer: 0x8e2b22, ivory: 0xeadcbf, door: 0x6c2219, wood: 0x7a5a3e, woodIn: 0x8a6848, bench: 0x8a6440, cushion: 0x7a2a22, ceiling: 0xd9cdb0, cLamp: 0xffdc9a, rug: 0x6a2a1e,
  plank: 0x8f6c45, plank2: 0x7d5c3a, stake: 0x4a3424, strap: 0x3a3a3e,
};

// ---- wheels: one template, unit radius, axis z, the outer face toward +z ------------------------------------------
// A tyre and flange, a dark disc behind twelve red spokes, a counterweight, a brass hub and the crank boss at 0.42 r.
export const CRANK = 0.42;
export function wheelGeometry() {
  const k = new Kit();
  k.cyl(0, 0, -0.06, 1.1, 0.04, 'z', C.graph2);                     // flange
  k.cyl(0, 0, 0, 1.0, 0.14, 'z', 0x707479);                           // tyre
  k.cyl(0, 0, 0.005, 0.86, 0.15, 'z', 0x161618);                      // the dark between the spokes
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; k.box(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.07, 0.72, 0.085, 0.05, C.red, { rz: a }); }
  k.cyl(0, 0, 0.07, 0.86, 0.02, 'z', C.red, { seg: 16 });             // rim ring (face)
  k.cyl(0, 0, 0.08, 0.72, 0.03, 'z', 0x161618);                       // inner gap ring
  k.box(-0.5, 0, 0.09, 0.32, 0.62, 0.06, 0x8a2a22);                   // counterweight, opposite the crank
  k.cyl(0, 0, 0.05, 0.22, 0.22, 'z', C.brass);                        // hub
  k.cyl(CRANK, 0, 0.1, 0.11, 0.2, 'z', C.steel, { seg: 8 });          // crank boss
  return k.finish().lit;
}

// ---- the NPC locomotive --------------------------------------------------------------------------------------------
// wheels: [x, y, z of the axle's middle, r, driving, half gauge (each side's wheel at z ± this, the left one mirrored)];
// rods: the coupling and main rods of the drivers
export const LOCO_WHEELS = [];
for (const x of [-1.6, 0, 1.6]) LOCO_WHEELS.push([x, 0.72, 0, 0.72, 1, 1.02]);
LOCO_WHEELS.push([3.45, 0.42, 0, 0.42, 0, 0.95], [-3.7, 0.45, 0, 0.45, 0, 0.95]);
export const LOCO_ROD = { drivers: [-1.6, 0, 1.6], r: 0.72, y: 0.72, crank: CRANK * 0.72, zCouple: 1.16, zMain: 1.27, mainLen: 2.05, cylY: 1.08, cylX: 2.8 };
export const LOCO_STACK = [3.85, 4.42, 0], LOCO_LAMP = [4.55, 3.5, 0];
export function buildLoco() {
  const k = new Kit();
  // chassis, running boards with brass edges and a red valance
  k.box(-0.15, 1.3, 0, 8.9, 0.32, 1.7, C.under);
  for (const s of [1, -1]) {
    k.box(1.1, 1.62, s * 1.2, 6.0, 0.06, 0.72, C.under); k.box(1.1, 1.62, s * 1.565, 6.0, 0.08, 0.035, C.brass); k.box(1.1, 1.52, s * 1.55, 6.0, 0.13, 0.04, C.red);
    for (const x of [-1.6, 0, 1.6]) k.box(x, 1.12, s * 0.82, 0.3, 0.26, 0.16, C.graph);   // axle boxes
  }
  // boiler, bands, handrails
  k.cyl(1.05, 2.45, 0, 0.82, 5.1, 'x', C.boiler);
  for (const x of [-1.3, 0.2, 1.7, 3.2]) k.cyl(x, 2.45, 0, 0.845, 0.08, 'x', C.brass);
  for (const s of [1, -1]) k.box(1.3, 2.95, s * 0.88, 4.6, 0.035, 0.035, C.brass2);
  // smokebox, its door and dart, the saddle
  k.cyl(3.95, 2.45, 0, 0.87, 0.7, 'x', C.graph); k.cyl(4.32, 2.45, 0, 0.75, 0.06, 'x', C.graph2); k.cyl(4.36, 2.45, 0, 0.1, 0.06, 'x', C.brass); k.box(4.37, 2.45, 0, 0.03, 0.05, 0.62, C.brass);
  k.box(3.95, 1.75, 0, 0.8, 0.5, 1.4, C.graph);
  // cylinders, steam pipes, slide bars
  for (const s of [1, -1]) {
    k.cyl(3.3, 1.08, s * 1.25, 0.3, 1.0, 'x', C.graph); k.cyl(3.82, 1.08, s * 1.25, 0.32, 0.06, 'x', C.brass); k.cyl(2.78, 1.08, s * 1.25, 0.32, 0.06, 'x', C.brass);
    k.box(3.62, 1.72, s * 1.0, 0.24, 0.8, 0.2, C.graph, { rx: s * 0.45 });
    k.box(2.1, 1.2, s * 1.27, 1.4, 0.045, 0.1, C.steel); k.box(2.1, 0.96, s * 1.27, 1.4, 0.045, 0.1, C.steel);
  }
  // chimney: barrel, flare, brass rim, sooty throat
  k.cyl(3.85, 3.55, 0, 0.27, 0.9, 'y', C.graph); k.add(TPL.cone, 3.85, 4.17, 0, 0.44, 0.36, 0.44, C.graph); k.cyl(3.85, 4.38, 0, 0.45, 0.07, 'y', C.brass); k.cyl(3.85, 4.39, 0, 0.32, 0.07, 'y', C.soot);
  // steam dome (brass), sand dome, safety valves and whistle
  k.cyl(1.5, 3.33, 0, 0.42, 0.5, 'y', C.brass); k.add(TPL.hemi, 1.5, 3.58, 0, 0.42, 0.32, 0.42, C.brass2);
  k.cyl(0.0, 3.3, 0, 0.32, 0.4, 'y', C.boiler); k.add(TPL.hemi, 0, 3.5, 0, 0.32, 0.22, 0.32, C.boiler2);
  k.cyl(-1.0, 3.42, 0, 0.1, 0.5, 'y', C.brass); k.cyl(-1.0, 3.74, 0, 0.14, 0.18, 'y', C.brass2); k.cyl(-0.65, 3.4, 0.25, 0.06, 0.4, 'y', C.brass);
  // headlamp on the smokebox top
  k.box(4.32, 3.5, 0, 0.38, 0.44, 0.46, C.graph); k.box(4.32, 3.76, 0, 0.44, 0.06, 0.52, C.graph2); k.cyl(4.52, 3.5, 0, 0.17, 0.06, 'x', C.lamp, { glow: true }); k.cyl(4.5, 3.5, 0, 0.21, 0.04, 'x', C.brass);
  // buffer beams, buffers, couplings
  for (const [x, sx] of [[4.45, 1], [-4.72, -1]]) {
    k.box(x, 1.25, 0, 0.28, 0.42, 2.7, C.red);
    for (const s of [1, -1]) { k.cyl(x + sx * 0.28, 1.25, s * 0.9, 0.12, 0.28, 'x', C.graph); k.cyl(x + sx * 0.44, 1.25, s * 0.9, 0.2, 0.05, 'x', C.steel); }
    k.box(x + sx * 0.3, 1.2, 0, 0.32, 0.18, 0.22, C.graph);
  }
  // cowcatcher: red slats raked forward, in a V
  for (let i = -4; i <= 4; i++) { const z = i * 0.3; k.box(4.86 - Math.abs(z) * 0.32, 0.62, z, 0.07, 1.05, 0.08, C.red, { rz: 0.62 }); }
  k.box(4.62, 1.02, 0, 0.08, 0.08, 2.5, C.red); k.box(5.05, 0.16, 0, 0.1, 0.06, 1.3, C.red);
  // pony and trailing truck frames
  k.box(3.45, 0.5, 0, 0.6, 0.18, 1.5, C.under); k.box(-3.7, 0.52, 0, 0.6, 0.18, 1.5, C.under);
  // the cab: green panels lined in red, two windows a side, round spectacle windows, an arched roof
  const cx = -2.85, cl = 2.7;
  for (const s of [1, -1]) {
    k.box(cx, 2.2, s * 1.36, cl, 1.16, 0.08, C.boiler);
    k.box(-4.1, 3.15, s * 1.36, 0.2, 0.75, 0.08, C.boiler); k.box(-1.6, 3.15, s * 1.36, 0.2, 0.75, 0.08, C.boiler); k.box(cx, 3.15, s * 1.36, 0.16, 0.75, 0.08, C.boiler);
    k.box(cx, 3.66, s * 1.36, cl, 0.28, 0.08, C.boiler);
    k.box(cx, 2.8, s * 1.39, cl, 0.05, 0.03, C.brass); k.box(cx, 2.48, s * 1.405, cl - 0.2, 0.05, 0.01, C.red); k.box(cx, 1.98, s * 1.405, cl - 0.2, 0.05, 0.01, C.red);
    k.box(cx, 2.22, s * 1.41, 0.62, 0.28, 0.02, C.brass);   // number plate
    k.cyl(-1.45, 3.35, s * 0.95, 0.2, 0.04, 'x', C.brass); k.cyl(-1.44, 3.35, s * 0.95, 0.16, 0.04, 'x', C.glass);
    k.box(-1.42, 2.4, s * 1.42, 0.04, 1.0, 0.04, C.brass2); k.box(-4.25, 2.4, s * 1.42, 0.04, 1.0, 0.04, C.brass2);   // grab rails
    k.box(cx, 3.8, s * 1.32, 3.0, 0.08, 0.5, C.roof, { rx: s * 0.28 });
    k.box(-4.25, 1.45, s * 1.3, 0.4, 0.05, 0.3, C.graph);   // step
  }
  k.box(-1.5, 2.71, 0, 0.08, 2.18, 2.8, C.boiler); k.box(-4.2, 2.42, 0, 0.08, 1.6, 2.8, C.boiler);
  k.box(cx, 3.88, 0, 3.0, 0.08, 2.3, C.roof); k.box(cx, 3.93, 0, 2.6, 0.04, 0.12, C.roof2);
  k.box(cx, 1.66, 0, cl, 0.06, 2.7, C.wood);   // footplate
  k.box(-1.57, 2.3, 0, 0.05, 0.42, 0.55, C.fire, { glow: true }); for (const z of [-0.35, 0.35]) k.cyl(-1.58, 3.0, z, 0.09, 0.04, 'x', C.brass2);   // fire door, gauges
  // coal bunker behind the cab, heaped
  k.box(-4.5, 2.25, 0, 0.55, 1.3, 2.6, C.boiler2);
  for (let i = 0; i < 6; i++) k.box(-4.5 + (hash(i) - 0.5) * 0.2, 2.95 + hash(i * 3) * 0.12, -1.05 + i * 0.42, 0.48, 0.24, 0.46, C.coal, { rx: (hash(i * 7) - 0.5) * 0.6, ry: hash(i * 5) });
  return k.finish();
}

// ---- the NPC coach -------------------------------------------------------------------------------------------------
export const COACH_WHEELS = [];
for (const bx of [-4, 4]) for (const dx of [-0.8, 0.8]) COACH_WHEELS.push([bx + dx, 0.45, 0, 0.45, 0, 0.85]);
export function buildCoach(seats) {
  const k = new Kit(), L = 9.5, H = L / 2;
  // underframe, sole bars, truss rods, battery box
  k.box(0, 1.15, 0, 9.4, 0.3, 2.2, C.under);
  for (const s of [1, -1]) {
    k.box(0, 1.2, s * 1.3, 9.4, 0.28, 0.08, C.under);
    k.box(0, 0.78, s * 0.9, 4.6, 0.05, 0.05, C.steel); for (const x of [-1.2, 1.2]) k.box(x, 0.97, s * 0.9, 0.06, 0.4, 0.06, C.steel);
  }
  k.box(0, 0.86, 0, 1.6, 0.4, 0.8, C.graph);
  // bogies
  for (const bx of [-4, 4]) {
    k.box(bx, 0.88, 0, 0.5, 0.3, 2.0, C.graph);
    for (const s of [1, -1]) {
      k.box(bx, 0.52, s * 0.99, 2.4, 0.24, 0.12, C.graph); k.box(bx, 0.76, s * 0.99, 1.0, 0.1, 0.14, C.steel);
      for (const dx of [-0.8, 0.8]) k.box(bx + dx, 0.45, s * 1.04, 0.26, 0.26, 0.18, 0x8a7444);
    }
  }
  // floor, gangways, couplers
  k.box(0, 1.4, 0, 9.5, 0.2, 2.9, C.wood);
  for (const s of [1, -1]) { k.box(s * 4.86, 2.6, 0, 0.18, 2.3, 1.2, 0x2a2a2c); k.box(s * 4.95, 1.2, 0, 0.32, 0.25, 0.3, C.graph); }
  // sides: lacquer panels, brass belt line, ivory window band with posts, doors at both ends
  const posts = [-3.45, -2.3, -1.15, 0, 1.15, 2.3, 3.45];
  for (const s of [1, -1]) {
    k.box(0, 2.0, s * 1.45, L, 1.0, 0.1, C.lacquer);
    k.box(0, 2.53, s * 1.505, L, 0.05, 0.02, C.brass); k.box(0, 1.56, s * 1.505, L, 0.04, 0.02, C.brass);
    for (const x of posts) k.box(x, 3.0, s * 1.45, 0.3, 1.0, 0.1, C.ivory);
    for (const x of [-3.69, 3.69]) k.box(x, 3.0, s * 1.45, 0.18, 1.0, 0.1, C.ivory);
    k.box(0, 3.75, s * 1.45, L, 0.5, 0.1, C.ivory); k.box(0, 3.5, s * 1.505, 7.2, 0.04, 0.02, C.brass);
    for (const dx of [-4.2, 4.2]) {
      k.box(dx, 2.75, s * 1.46, 0.84, 2.5, 0.1, C.door); k.box(dx, 3.2, s * 1.515, 0.46, 0.55, 0.02, C.glass); k.box(dx + 0.3, 2.6, s * 1.52, 0.05, 0.05, 0.03, C.brass);
      k.box(dx, 1.24, s * 1.58, 0.7, 0.06, 0.26, C.graph); k.box(dx - 0.47, 2.5, s * 1.55, 0.03, 1.2, 0.03, C.brass2); k.box(dx + 0.47, 2.5, s * 1.55, 0.03, 1.2, 0.03, C.brass2);
    }
    for (const x of [-4.68, 4.68]) k.box(x, 2.75, s * 1.45, 0.14, 2.5, 0.1, C.lacquer);
    // inner lining and window sills
    k.box(0, 2.0, s * 1.39, 9.3, 1.0, 0.02, C.woodIn); k.box(0, 3.75, s * 1.39, 9.3, 0.5, 0.02, C.woodIn); k.box(0, 2.52, s * 1.37, 7.4, 0.04, 0.08, C.wood);
  }
  // end walls with a door and its window
  for (const s of [1, -1]) { k.box(s * 4.73, 2.75, 0, 0.08, 2.5, 2.9, C.lacquer); k.box(s * 4.78, 2.6, 0, 0.04, 2.1, 0.9, C.door); k.box(s * 4.8, 3.15, 0, 0.02, 0.55, 0.5, C.glass); }
  // roof: arched, eaves, clerestory with lit lights, vents
  k.box(0, 4.1, 0, 9.7, 0.12, 2.2, C.roof);
  for (const s of [1, -1]) { k.box(0, 4.02, s * 1.3, 9.7, 0.1, 0.56, C.roof, { rx: s * 0.3 }); k.box(0, 3.97, s * 1.56, 9.7, 0.05, 0.06, C.graph); }
  k.box(0, 4.3, 0, 8.0, 0.3, 1.2, C.roof2);
  for (const s of [1, -1]) for (let x = -3.5; x <= 3.5; x += 1) k.box(x, 4.3, s * 0.61, 0.5, 0.14, 0.02, 0xd8c890);
  for (const x of [-3, -1, 1, 3]) k.cyl(x, 4.5, 0, 0.1, 0.14, 'y', C.graph, { seg: 8 });
  // inside: ceiling, lamps, rug, benches (one per seat the server hands out, facing forward)
  k.box(0, 3.98, 0, 9.3, 0.02, 2.7, C.ceiling);
  for (const x of [-2.5, 0, 2.5]) k.box(x, 3.93, 0, 0.32, 0.06, 0.32, C.cLamp, { glow: true });
  k.box(0, 1.505, 0, 8.4, 0.01, 0.62, C.rug);
  for (const [a, , l] of seats) {
    const z = -l * 1.02;
    k.box(a, 1.72, z, 0.78, 0.44, 0.52, C.bench); k.box(a, 1.97, z, 0.86, 0.1, 0.62, C.cushion); k.box(a - 0.4, 2.38, z, 0.08, 0.78, 0.62, C.bench); k.box(a - 0.35, 2.42, z, 0.04, 0.6, 0.56, C.cushion);
  }
  return k.finish();
}

// ---- player trains: a bogie where a bogey block was; a freight wagon round a car that carries chests ---------------
// bogie frame (static) into kit k at block (a, l); returns its wheels [x, y, z, r, 0] (z of the right side)
export function addBogie(k, a, l, wheels) {
  const z = -l, y0 = -RAIL_TOP;
  for (const s of [1, -1]) { k.box(a, y0 + 0.5, z + s * 0.44, 0.96, 0.14, 0.06, C.graph); for (const dx of [-0.3, 0.3]) k.box(a + dx, y0 + 0.48, z + s * 0.4, 0.14, 0.14, 0.1, 0x8a7444); }
  k.box(a, y0 + 0.72, z, 0.5, 0.16, 0.94, C.graph); k.cyl(a, y0 + 0.82, z, 0.16, 0.05, 'y', C.brass, { seg: 8 });
  for (const dx of [-0.3, 0.3]) k.box(a + dx, 0.3, z, 0.06, 0.06, 0.62, C.steel);   // axles
  for (const dx of [-0.3, 0.3]) wheels.push([a + dx, 0.3, z, 0.3, 0, 0.27]);   // [x, y, zc, r, driving, half gauge]
}
// what a load looks like, by the item most of it is
export function cargoKind(key) {
  if (!key) return null;
  if (/log|wood|bamboo|plank|stick|timber/.test(key)) return 'log';
  if (/ore|coal|raw_|^stone$|cobble|gravel|sand|dirt|clay|redrock|rubble|scrap/.test(key)) return 'ore';
  return 'crate';
}
const HEAP = { coal: 0x232327, iron: 0x8a6252, copper: 0xb0703a, gold: 0xd6b044, tin: 0xb8bcc0, sand: 0xd8c690, dirt: 0x6a4a30, clay: 0x9a8a80, gravel: 0x7a7672, stone: 0x86868a, redrock: 0xa0523a };
function heapColor(key) { for (const k of Object.keys(HEAP)) if (key.includes(k)) return HEAP[k]; return 0x7c7a78; }
// the wagon's sides and stakes (static) into kit k; the floor box: x a0..a1, z z0..z1 (inner faces), y from y0
export function addWagonBody(k, x0, x1, z0, z1, y0) {
  const H = 0.92, ln = x1 - x0, wd = z1 - z0, xc = (x0 + x1) / 2, zc = (z0 + z1) / 2;
  // a timber sole bar over the top of the floor blocks, iron-strapped, so the floor reads as a wagon frame, not a slab
  for (const s of [-1, 1]) { k.box(xc, y0 - 0.25, zc + s * (wd / 2 + 0.03), ln + 0.1, 0.5, 0.06, C.stake); k.box(xc + s * (ln / 2 + 0.03), y0 - 0.25, zc, 0.06, 0.5, wd + 0.1, C.stake); }
  for (let x = x0 + 0.5; x < x1; x += 1) for (const s of [-1, 1]) k.box(x, y0 - 0.25, zc + s * (wd / 2 + 0.065), 0.05, 0.52, 0.02, C.strap);
  for (let p = 0; p < 3; p++) {
    const y = y0 + 0.15 + p * 0.3, col = p % 2 ? C.plank2 : C.plank;
    for (const s of [-1, 1]) { k.box(xc, y, zc + s * (wd / 2 + 0.05), ln + 0.2, 0.27, 0.1, col); k.box(xc + s * (ln / 2 + 0.05), y, zc, 0.1, 0.27, wd, col); }
  }
  const n = Math.max(2, Math.round(ln / 1.4) + 1);
  for (let i = 0; i < n; i++) { const x = x0 + (ln * i) / (n - 1); for (const s of [-1, 1]) { k.box(x, y0 + H / 2 + 0.08, zc + s * (wd / 2 + 0.13), 0.09, H + 0.3, 0.07, C.stake); k.box(x, y0 + 0.75, zc + s * (wd / 2 + 0.11), 0.12, 0.05, 0.05, C.strap); } }
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(xc + s * (ln / 2 + 0.06), y0 + H / 2, zc + t * (wd / 2 + 0.06), 0.12, H + 0.04, 0.12, C.strap);   // iron corners
  return H;
}
// the load inside a wagon: pieces in order bottom-up so a draw range shows how full it is. Returns { geo, ends }
export function buildCargo(kind, key, x0, x1, z0, z1, y0) {
  const k = new Kit(), ends = [], W = x1 - x0 - 0.12, D = z1 - z0 - 0.12, xc = (x0 + x1) / 2, zc = (z0 + z1) / 2;
  if (kind === 'ore') {
    const col = heapColor(key || ''), st = 0.34, nx = Math.max(1, Math.floor(W / st)), nz = Math.max(1, Math.floor(D / st)), Hc = 1.15;
    for (let ly = 0; ly < 7; ly++) for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const u = (ix + 0.5) / nx * 2 - 1, v = (iz + 0.5) / nz * 2 - 1, h = Hc * (1 - 0.55 * u * u - 0.35 * v * v), y = 0.08 + ly * 0.16;
      if (y > h) continue; const r = hash(ix * 7.1 + iz * 3.3 + ly * 11.7), s = 0.3 + r * 0.14, c = col & 0xffffff;
      const j = 0.85 + r * 0.3, cc = ((Math.min(255, ((c >> 16) & 255) * j) << 16) | (Math.min(255, ((c >> 8) & 255) * j) << 8) | Math.min(255, (c & 255) * j)) >>> 0;
      k.box(x0 + 0.06 + (ix + 0.5) * W / nx + (r - 0.5) * 0.1, y0 + y, z0 + 0.06 + (iz + 0.5) * D / nz + (hash(r * 9) - 0.5) * 0.1, s, s * 0.8, s, cc, { rx: r * 2, ry: r * 5, rz: r * 3 });
      ends.push(k.marks());
    }
  } else if (kind === 'log') {
    const r = 0.19, nz = Math.max(1, Math.floor(D / (2 * r + 0.02))), len = W > 3.2 ? W / 2 - 0.05 : W - 0.05, nxl = W > 3.2 ? 2 : 1;
    for (let ly = 0; ly < 4; ly++) for (let iz = 0; iz < nz - (nz > 1 ? ly % 2 : 0); iz++) for (let ix = 0; ix < nxl; ix++) {
      const off = nz > 1 && ly % 2 ? r : 0, z = z0 + 0.06 + r + iz * (2 * r + 0.02) + off + (D - nz * (2 * r + 0.02)) / 2, x = nxl === 2 ? xc + (ix ? 1 : -1) * (len / 2 + 0.025) : xc, y = y0 + r + ly * (2 * r - 0.04), h = hash(ly * 5 + iz * 3 + ix);
      k.cyl(x, y, z, r * (0.9 + h * 0.15), len, 'x', h > 0.5 ? 0x6b4a2e : 0x5d3f26); k.cyl(x + len / 2, y, z, r * 0.8, 0.03, 'x', 0xc9a070); k.cyl(x - len / 2, y, z, r * 0.8, 0.03, 'x', 0xc9a070);
      ends.push(k.marks());
    }
  } else {
    const s = Math.min(0.78, D * 0.92), nx = Math.max(1, Math.floor(W / (s + 0.06))), nz = Math.max(1, Math.floor(D / (s + 0.06)));
    for (let ly = 0; ly < 2; ly++) for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx - ly; ix++) {
      const x = xc + (ix - (nx - ly - 1) / 2) * (s + 0.06), z = zc + (iz - (nz - 1) / 2) * (s + 0.06), y = y0 + s / 2 + ly * s, h = hash(ix * 3 + iz * 7 + ly * 13), col = h > 0.66 ? 0xa07a4c : h > 0.33 ? 0x8e6a40 : 0xb08a58;
      k.box(x, y, z, s, s, s, col, { ry: (h - 0.5) * 0.12 }); k.box(x, y + s * 0.3, z, s + 0.02, 0.07, s + 0.02, 0x4a3a2a, { ry: (h - 0.5) * 0.12 }); k.box(x, y - s * 0.3, z, s + 0.02, 0.07, s + 0.02, 0x4a3a2a, { ry: (h - 0.5) * 0.12 });
      ends.push(k.marks());
    }
  }
  return { geo: k.finish().lit, ends };
}

// ---- the airship of the NPC air route (M7) ---------------------------------------------------------------------------------
// A 23 m rigid airship: a cream canvas envelope (an ellipsoid 22 × 7.4 m) girt by seven tan frame bands, a red stripe along
// each flank, a brass nose cap, four lacquer-red tail fins with brass edges, a keel; under it on struts and rigging a 9.6 m
// gondola: red lacquer hull with a brass belt, an ivory window band open to the air, a glazed bow with the pilot's wheel, a
// dark roof, two landing skids; benches inside at the seats the server hands out; two engine nacelles on outriggers. Lamps:
// cabin lights, red / green / white navigation lights (glow). The propellers are a separate geometry (airProp) the view
// spins at the hub points AIR_PROPS.
const A = { canvas: 0xe9dfc6, canvas2: 0xd8ccb0, band: 0xa4885e, stripe: 0x9a2d24, fin: 0x8e2b22, brass: 0xc9a050, keel: 0x5a4632, rope: 0x3a3028,
  hull: 0x8e2b22, ivory: 0xeadcbf, roof: 0x34363c, wood: 0x7a5a3e, glass: 0x9cbccc, nacelle: 0x2e3035, skid: 0x4a3a2a };
export const AIR_PROPS = [[-3.9, 2.0, 2.45], [-3.9, 2.0, -2.45]];
export function buildAirship(seats) {
  const k = new Kit(), EY = 8.3, EL = 11, ER = 3.7;
  const r = x => ER * Math.sqrt(Math.max(0, 1 - (x / EL) ** 2));
  // envelope, bands, stripes, nose cap
  k.add(TPL.sph, 0, EY, 0, EL, ER, ER, A.canvas);
  for (const x of [-7.5, -5, -2.5, 0, 2.5, 5, 7.5]) k.cyl(x, EY, 0, r(x) + 0.04, 0.18, 'x', A.band);
  for (const s of [1, -1]) for (let x = -8.8; x <= 8.8; x += 1.1) { const rr = r(x) + 0.02; k.box(x, EY + 0.15, s * rr * 0.995, 1.12, 0.42, 0.06, A.stripe, { ry: 0 }); }
  k.add(TPL.hemi, EL - 0.25, EY, 0, 0.7, 0.55, 0.7, A.brass, { rz: -PI / 2 });
  // keel and tail fins (top, bottom, both sides), brass leading edges, the rudder and elevators a shade darker
  k.box(0, EY - ER + 0.1, 0, 13, 0.35, 0.7, A.keel);
  for (const [ang, h] of [[0, 1], [PI, 1], [PI / 2, 1], [-PI / 2, 1]]) {
    const cy = Math.cos(ang), sz = Math.sin(ang);
    k.box(-9.3, EY + cy * (r(-9.3) + 1.3), sz * (r(-9.3) + 1.3), 3.2, 2.6 * h, 0.16, A.fin, { rx: ang });
    k.box(-7.8, EY + cy * (r(-7.8) + 1.1), sz * (r(-7.8) + 1.1), 0.12, 2.2, 0.2, A.brass, { rx: ang });
    k.box(-11.05, EY + cy * 2.1, sz * 2.1, 0.7, 2.4, 0.14, 0x6e2019, { rx: ang });
  }
  // rigging: struts from the keel down to the gondola roof
  for (const x of [-3.6, -1.2, 1.2, 3.6]) for (const s of [1, -1]) k.box(x, 3.65, s * 1.0, 0.08, 1.9, 0.08, A.rope, { rx: s * 0.28 });
  for (const x of [-4.2, 4.2]) k.box(x, 3.7, 0, 0.12, 1.8, 0.12, A.keel);
  // gondola: floor, lower hull, brass belt, window posts, upper band, roof with a rim, skids
  const GL = 9.6, H2 = GL / 2;
  k.box(0, 0.42, 0, GL, 0.16, 2.8, A.wood);
  for (const s of [1, -1]) {
    k.box(0, 0.95, s * 1.42, GL, 0.9, 0.1, A.hull); k.box(0, 1.42, s * 1.48, GL, 0.06, 0.03, A.brass); k.box(0, 0.5, s * 1.48, GL, 0.05, 0.03, A.brass);
    for (let x = -4.4; x <= 4.4; x += 1.1) k.box(x, 1.95, s * 1.42, 0.16, 1.0, 0.1, A.ivory);
    k.box(0, 2.62, s * 1.42, GL, 0.34, 0.1, A.ivory); k.box(0, 2.8, s * 1.47, GL + 0.1, 0.06, 0.04, A.brass);
    k.box(0, 0.06, s * 1.0, GL - 1.2, 0.12, 0.16, A.skid); for (const x of [-3.2, 0, 3.2]) k.box(x, 0.24, s * 1.0, 0.1, 0.36, 0.1, A.skid);
  }
  k.box(-H2, 1.6, 0, 0.1, 2.3, 2.9, A.hull); k.box(-H2 - 0.02, 1.95, 0, 0.04, 0.8, 1.4, A.glass);   // the stern wall and its window
  // the bow: a glazed cab nose, the pilot's wheel
  k.box(H2 + 0.35, 0.95, 0, 0.7, 0.9, 2.5, A.hull); k.box(H2 + 0.35, 1.95, 0, 0.6, 1.0, 2.4, A.glass); k.box(H2 + 0.35, 2.62, 0, 0.7, 0.34, 2.6, A.ivory);
  k.box(H2 + 0.75, 1.6, 0, 0.1, 2.2, 1.6, A.brass);
  k.cyl(H2 - 0.2, 1.8, 0, 0.32, 0.06, 'x', A.wood, { seg: 8 }); k.box(H2 - 0.35, 1.35, 0, 0.12, 0.9, 0.12, A.wood);
  k.box(0, 2.98, 0, GL + 0.6, 0.12, 3.1, A.roof); k.box(0, 3.08, 0, GL - 0.8, 0.12, 2.4, 0x404249);
  // engine nacelles on outriggers
  for (const [x, y, z] of AIR_PROPS) {
    k.cyl(x + 0.9, y, z, 0.36, 1.7, 'x', A.nacelle); k.add(TPL.hemi, x + 1.75, y, z, 0.36, 0.4, 0.36, A.brass, { rz: -PI / 2 });
    k.box(x + 0.9, y, z / 2 + Math.sign(z) * 0.2, 0.3, 0.12, Math.abs(z) - 1.0, A.keel); k.box(x + 0.9, y + 0.45, z * 0.82, 0.1, 0.8, 0.1, A.rope);
  }
  // inside: benches at the seats (crew seat: the pilot's stool), ceiling lamps, a rug
  k.box(0, 0.51, 0, 8.4, 0.02, 0.6, 0x6a2a1e);
  for (const [a, , l, crew] of seats) {
    const z = -l; if (crew) { k.box(a, 0.75, z, 0.4, 0.5, 0.4, A.wood); continue; }
    k.box(a, 0.72, z, 0.7, 0.44, 0.62, A.wood); k.box(a, 0.98, z, 0.76, 0.08, 0.66, 0x7a2a22); k.box(a - 0.38, 1.35, z, 0.08, 0.7, 0.64, A.wood);
  }
  for (const x of [-2.6, 0, 2.6]) k.box(x, 2.9, 0, 0.3, 0.06, 0.3, 0xffdc9a, { glow: true });
  // navigation lights: red to port (left, +l = -z), green to starboard, white at the tail
  k.box(-9.3, EY, -(r(-9.3) + 2.55), 0.22, 0.22, 0.22, 0xff4a3a, { glow: true });
  k.box(-9.3, EY, r(-9.3) + 2.55, 0.22, 0.22, 0.22, 0x5aff7a, { glow: true });
  k.box(-11.4, EY, 0, 0.22, 0.22, 0.22, 0xfff4d8, { glow: true });
  k.box(H2 + 0.8, 0.95, 0, 0.12, 0.26, 0.4, 0xfff1c0, { glow: true });
  return k.finish();
}
// one propeller (axis x, centred on its hub): a brass spinner and three dark blades
export function airProp() {
  const k = new Kit();
  k.add(TPL.hemi, 0.06, 0, 0, 0.18, 0.22, 0.18, A.brass, { rz: -PI / 2 });
  for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3; k.box(0, Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.05, 1.1, 0.16, 0x2a2622, { rx: a }); }
  return k.finish().lit;
}
