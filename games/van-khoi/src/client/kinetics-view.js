// M4 machines on the client: the moving parts. Shafts, cogs, water wheels and windmill hubs turn at the speed the
// server sends ('kin'); belt surfaces scroll; items ride the belts ('beltItems', interpolated between the 4 Hz
// updates). Everything is instanced: one draw call per part kind however many machines are in view (ROADMAP M4:
// 2 000 machines ≤ +150 draw calls). Matrices are rewritten in place each frame; nothing is allocated per frame.
import * as THREE from '../../vendor/three.module.min.js?v=20261223a';
import { entLit } from './entlight.js?v=20261223a';
import { BLOCKS, ID } from '../shared/blocks.js?v=20261223a';
import { itemIcon } from './survival.js?v=20261223a';

const brass = entLit(new THREE.MeshLambertMaterial({ color: 0xc9962e })), iron = entLit(new THREE.MeshLambertMaterial({ color: 0x5a6068 })), wood = entLit(new THREE.MeshLambertMaterial({ color: 0x8a5a30 }));

function toothed(r, teeth, depth, hubR) {
  const sh = new THREE.Shape(), ri = r - Math.max(0.06, r * 0.16), n = teeth * 4;
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, q = i % 4, rad = q === 1 || q === 2 ? r : ri; if (i === 0) sh.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else sh.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
  if (r > 0.7) for (let s = 0; s < 4; s++) { const a0 = (s + 0.2) / 4 * Math.PI * 2, a1 = (s + 0.8) / 4 * Math.PI * 2, h = new THREE.Path(), rim = ri - 0.14; h.moveTo(Math.cos(a0) * (hubR + 0.08), Math.sin(a0) * (hubR + 0.08)); for (let i = 0; i <= 6; i++) { const a = a0 + (a1 - a0) * i / 6; h.lineTo(Math.cos(a) * rim, Math.sin(a) * rim); } sh.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 3 }); g.translate(0, 0, -depth / 2); return g;
}
function merge(list) {   // [geometry, ...] → one non-indexed geometry (positions + normals)
  const parts = list.map(g => g.index ? g.toNonIndexed() : g); let n = 0; for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g of parts) { g.computeVertexNormals(); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return out;
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
// every part is modelled turning about its local z axis
const GEO = {
  shaft: merge([box(0.24, 0.24, 1), box(0.3, 0.3, 0.08, 0, 0, 0.3), box(0.3, 0.3, 0.08, 0, 0, -0.3)]),
  cog_small: merge([toothed(0.48, 10, 0.2, 0.12), box(0.24, 0.24, 1)]),
  cog_large: merge([toothed(0.98, 20, 0.2, 0.16), box(0.24, 0.24, 1)]),
  waterwheel: (() => { const l = [box(0.24, 0.24, 1)]; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; l.push(box(0.1, 1.5, 0.12).translate(0, 0.75, 0).rotateZ(a)); l.push(box(0.5, 0.08, 0.7).translate(0, 1.45, 0).rotateZ(a)); } for (const z of [-0.3, 0.3]) for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; l.push(box(0.62, 0.08, 0.06).translate(0, 1.25, z).rotateZ(a)); } return merge(l); })(),
  windmill: null,   // built below (needs vertex colours)
};
// ---- machine working parts: modelled in the machine's local frame (origin = block centre, facing 's' = +z), each with
// vertex colours so one material and one draw call serves the kind. Their pivot/animation lives in MPARTS below.
function mergeC(list) {   // [[geometry, 0xrrggbb], ...] → merged geometry with a colour attribute
  const g = merge(list.map(l => l[0])), col = new Float32Array(g.attributes.position.count * 3), c = new THREE.Color(); let o = 0;
  list.forEach(([geo, hex]) => { const n = geo.index ? geo.index.count : geo.attributes.position.count; c.setHex(hex); for (let i = 0; i < n; i++, o++) { col[o * 3] = c.r; col[o * 3 + 1] = c.g; col[o * 3 + 2] = c.b; } });
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
const IRON = 0x5f666e, DARK = 0x33373d, BRASS = 0xc9962e, COPPER = 0xb8683a, STEEL = 0x9aa3ad, RED = 0xa83a2a;
const cyl = (r, h, seg = 12) => new THREE.CylinderGeometry(r, r, h, seg).rotateX(Math.PI / 2);   // axis along z
const GEO2 = {
  // arm: upper segment rising from the shoulder (origin), elbow, forearm angled down, two-finger claw. Points +z.
  arm: mergeC([[box(0.14, 0.14, 0.36).rotateX(-0.45).translate(0, 0.1, 0.17), IRON], [box(0.18, 0.18, 0.18, 0, 0.2, 0.32), BRASS], [box(0.11, 0.11, 0.34).rotateX(0.5).translate(0, 0.14, 0.5), STEEL],
    [box(0.04, 0.13, 0.12, -0.065, 0.02, 0.68), DARK], [box(0.04, 0.13, 0.12, 0.065, 0.02, 0.68), DARK], [box(0.18, 0.04, 0.05, 0, 0.1, 0.63), DARK]]),
  // crusher wheel: toothed roller with iron shaft, turns about z
  crush_wheel: mergeC([[toothed(0.2, 10, 0.6, 0.06), 0x70777f], [box(0.08, 0.08, 0.7), DARK]]),
  // press: hammer head with a bright face plate and the ram above it (origin: head centre)
  press_ram: mergeC([[box(0.46, 0.22, 0.46), BRASS], [box(0.5, 0.05, 0.5, 0, -0.1, 0), DARK], [box(0.1, 0.24, 0.1, 0, 0.23, 0), STEEL], [box(0.2, 0.05, 0.2, 0, 0.1, 0), BRASS]]),
  // mixer whisk: shaft with two cross-blade tiers (origin: shaft centre; turns about y)
  whisk: mergeC([[box(0.07, 0.8, 0.07), STEEL], [box(0.44, 0.04, 0.07, 0, -0.28, 0), STEEL], [box(0.07, 0.04, 0.44, 0, -0.28, 0), STEEL], [box(0.36, 0.04, 0.07, 0, -0.1, 0).rotateY(0.785), STEEL], [box(0.36, 0.04, 0.07, 0, -0.1, 0).rotateY(-0.785), STEEL], [box(0.1, 0.1, 0.1, 0, 0.36, 0), BRASS]]),
  // steam engine flywheel: heavy rim, 6 spokes, hub, counterweight; turns about z
  flywheel: (() => { const l = [[box(0.1, 0.1, 0.18), BRASS], [box(0.14, 0.14, 0.04, 0, 0, 0.07), STEEL]]; for (let k = 0; k < 6; k++) l.push([box(0.06, 0.3, 0.06).translate(0, 0.15, 0).rotateZ(k / 6 * Math.PI * 2), STEEL]); const ring = new THREE.TorusGeometry(0.29, 0.05, 6, 20); l.push([ring, BRASS]); l.push([box(0.14, 0.1, 0.14, 0, 0.26, 0), BRASS]); l.push([cyl(0.025, 0.3).translate(0, 0.2, 0), STEEL]); return mergeC(l); })(),
  piston: mergeC([[box(0.07, 0.07, 0.42), STEEL], [box(0.15, 0.15, 0.09, 0, 0, 0.2), IRON]]),
  // pumpjack walking beam: pivot at origin, horsehead (+x) and counterweight (-x); rocks about z
  beam: mergeC([[box(0.98, 0.09, 0.12), IRON], [box(0.1, 0.32, 0.1, 0.4, -0.12, 0), BRASS], [box(0.16, 0.08, 0.12, 0.35, 0.07, 0).rotateZ(-0.3), BRASS], [box(0.2, 0.28, 0.2, -0.38, -0.12, 0), DARK], [box(0.04, 0.34, 0.04, 0.42, -0.3, 0), STEEL]]),
  // washer paddle wheel: axle across the trough (axis z, mounted rotated), six blades; turns about z
  paddle: (() => { const l = [[box(0.07, 0.07, 0.92), STEEL]]; for (let k = 0; k < 6; k++) l.push([box(0.62, 0.05, 0.03).translate(0, 0.15, 0).rotateZ(k / 6 * Math.PI * 2 + 0.01).translate(0, 0, 0), IRON]); for (let k = 0; k < 6; k++) l.push([box(0.06, 0.2, 0.62).translate(0, 0.29, 0).rotateZ(k / 6 * Math.PI * 2), 0x8a5a30]); return mergeC(l); })(),
};
const VC = entLit(new THREE.MeshLambertMaterial({ vertexColors: true }));
// windmill rotor: a hub with four lattice sail arms (long spar, ladder frame, canvas panel pitched like a vane), reaching
// 3.8 m from the axle. Turns about local z; origin = block centre, rotor plane pushed 0.7 in front (+z) of the bearing.
GEO.windmill = (() => {
  const SP = 0x6b4423, FR = 0x4a2f18, CL = 0xfaf3dc, CL2 = 0xe8dcb8, IR = 0x5f666e, l = [[box(0.34, 0.34, 1.5, 0, 0, 0.25), SP], [box(0.7, 0.7, 0.22, 0, 0, 0.95), FR], [box(0.3, 0.3, 0.3, 0, 0, 1.12), IR]];
  const Z = 0.95, R = 4.0;
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, arm = [];
    arm.push([box(0.16, R - 0.3, 0.16).translate(0, 0.5 + (R - 0.3) / 2, 0), SP]);                        // main spar
    arm.push([box(0.1, R - 1.3, 0.1).translate(0.82, 1.4 + (R - 1.3) / 2, 0), FR]);                       // far stile of the frame
    arm.push([box(0.1, R - 1.3, 0.1).translate(-0.04, 1.4 + (R - 1.3) / 2, 0), FR]);                     // near stile
    for (let r = 1.4; r <= R + 0.01; r += 0.55) arm.push([box(0.92, 0.09, 0.09).translate(0.39, r, 0), FR]); // rungs
    for (let r = 1.68; r < R; r += 0.55) arm.push([box(0.76, 0.5, 0.05).translate(0.39, r, -0.02), (Math.round(r / 0.55) & 1) ? CL : CL2]);   // cloth between the rungs
    arm.push([box(0.2, 0.2, 0.2).translate(0.4, R + 0.05, 0), IR]);
    for (const [g, c] of arm) { g.rotateZ(a); g.translate(0, 0, Z); l.push([g, c]); }
  }
  return mergeC(l);
})();

const MPART_TYPES = /^(arm|crusher|press|mixer|steam_engine|washer)_([nesw])$|^(oil_well)$/;
// local-frame smoke/steam sources per type: [x, y, z, kind 0 steam / 1 smoke]
const EMIT = { steam_engine: [[0, 0.52, -0.31, 0]], boiler: [[0, 0.52, 0, 0]], smelter: [[0, 0.52, 0, 1]], refinery: [[0, 0.52, 0, 1]], combustion_engine: [[-0.38, 0.52, 0.38, 1], [0.38, 0.52, 0.38, 1]] };
const ROT = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 };
// far versions (beyond LOD_M metres) of the heavy parts: same silhouette at a distance, a fifth of the triangles
// (acceptance M4 #9: a field of 550 water wheels at 588 triangles each was 0.3 M triangles on its own)
GEO.waterwheel_lo = (() => { const l = [box(0.24, 0.24, 1)]; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; l.push(box(0.5, 1.5, 0.7).scale(1, 1, 1).translate(0, 0.75, 0).rotateZ(a).scale(1, 1, 1)); } return merge(l); })();
GEO.cog_small_lo = merge([cyl(0.5, 0.2, 8), box(0.24, 0.24, 1)]);
GEO.cog_large_lo = merge([cyl(1.0, 0.2, 10), box(0.24, 0.24, 1)]);
GEO2.crush_wheel_lo = mergeC([[cyl(0.24, 0.6, 6), 0x70777f]]);
GEO2.flywheel_lo = mergeC([[cyl(0.42, 0.06, 8).translate(0, 0, 0.07), STEEL]]);
const LOD_M = 20;
const MAT = { shaft: iron, cog_small: brass, cog_large: brass, waterwheel: wood, windmill: VC, waterwheel_lo: wood, cog_small_lo: brass, cog_large_lo: brass };
const PART = BLOCKS.map(b => { if (!b) return null; const m = b.id.match(/^(shaft|cog_small|cog_large|waterwheel|windmill)_([xyz])$/); return m ? { kind: m[1], axis: m[2] } : null; });
// belt surface: a scrolling stripe texture, offset per instance by its speed (one draw call)
function beltTexture() {
  const c = document.createElement('canvas'); c.width = 16; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#26262a'; g.fillRect(0, 0, 16, 64); g.fillStyle = '#3c3c42'; for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 16, 6);
  g.fillStyle = '#b08a3a'; g.fillRect(0, 0, 1, 64); g.fillRect(15, 0, 1, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Shared steam/smoke puffs: one THREE.Points, MAXP particles in a ring buffer (the oldest is recycled), positions/alpha
// rewritten in place each frame (no allocation). Emitters only spawn near the camera.
const MAXP = 300;
class Puffs {
  constructor(scene) {
    this.pos = new Float32Array(MAXP * 3); this.col = new Float32Array(MAXP * 4); this.siz = new Float32Array(MAXP);
    this.vel = new Float32Array(MAXP * 3); this.age = new Float32Array(MAXP).fill(99); this.life = new Float32Array(MAXP).fill(1); this.kind = new Uint8Array(MAXP); this.head = 0; this.live = 0;
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('col', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('siz', new THREE.BufferAttribute(this.siz, 1).setUsage(THREE.DynamicDrawUsage));
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 1, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: new THREE.CanvasTexture(c) }, scale: { value: 600 } },
      vertexShader: 'attribute vec4 col; attribute float siz; varying vec4 vC; uniform float scale; void main(){ vC = col; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = siz * scale / -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D map; varying vec4 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a * t.a); }' });
    this.mat = mat; this.points = new THREE.Points(g, mat); this.points.frustumCulled = false; this.points.visible = false; this.points.renderOrder = 5; scene.add(this.points);
  }
  spawn(x, y, z, kind) {
    const i = this.head; this.head = (i + 1) % MAXP; const v = this.vel;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.age[i] = 0; this.kind[i] = kind;
    this.life[i] = kind ? 4.6 + Math.random() * 1.6 : 2.2 + Math.random() * 0.9;   // smoke climbs out of a chimney, steam out of a boiler yard
    v[i * 3] = (Math.random() - 0.5) * 0.12 + 0.08; v[i * 3 + 1] = (kind ? 1.5 : 1.15) + Math.random() * 0.3; v[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
  }
  update(dt) {
    let live = 0;
    for (let i = 0; i < MAXP; i++) {
      const a = this.age[i]; if (a >= this.life[i]) { if (this.col[i * 4 + 3]) this.col[i * 4 + 3] = 0; continue; }
      const t = (this.age[i] = a + dt) / this.life[i]; live++;
      const k = this.kind[i]; this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt; this.vel[i * 3] += 0.05 * dt;
      const g = k ? 0.34 - t * 0.12 : 0.96; this.col[i * 4] = g; this.col[i * 4 + 1] = g; this.col[i * 4 + 2] = k ? g + 0.02 : 1;
      this.col[i * 4 + 3] = Math.min(1, t * 6) * (1 - t) * (k ? 0.8 : 0.7); this.siz[i] = (k ? 0.45 : 0.3) + t * (k ? 1.3 : 0.9);
    }
    this.live = live; this.points.visible = live > 0;
    if (live || this.dirty) { this.geo.attributes.position.needsUpdate = true; this.geo.attributes.col.needsUpdate = true; this.geo.attributes.siz.needsUpdate = true; } this.dirty = live > 0;
  }
}

export { GEO2 };
// one number per cell (|x|, |z| < 2^20, 0 <= y < 1024): a Map key that allocates nothing
const cellKey = (x, y, z) => ((x + 1048576) * 2097152 + (z + 1048576)) * 1024 + y;

export class KineticsView {
  constructor(scene, world) {
    this.scene = scene; this.world = world; this.parts = new Map(); this.inst = {}; this.time = 0;
    for (const k of Object.keys(GEO)) this.inst[k] = this.makeInst(GEO[k], MAT[k], 64);
    for (const k of Object.keys(GEO2)) this.inst[k] = this.makeInst(GEO2[k], VC, 64);
    this.mparts = new Map(); this.mlist = []; this.emitters = []; this.puffs = new Puffs(scene); this.emitAcc = 0; this.cam = null;
    this._l = new THREE.Matrix4(); this._qa = new THREE.Quaternion(); this._qb = new THREE.Quaternion(); this._ax = new THREE.Vector3(1, 0, 0); this._ay = new THREE.Vector3(0, 1, 0); this._az = new THREE.Vector3(0, 0, 1);
    // belts
    this.beltMat = new THREE.MeshLambertMaterial({ map: beltTexture() });
    this.beltMat.onBeforeCompile = sh => {
      sh.uniforms.uTime = this.beltTime = { value: 0 };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSpeed;\nuniform float uTime;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.y -= uTime * aSpeed;');
    };
    const bg = new THREE.PlaneGeometry(0.92, 1).rotateX(-Math.PI / 2);
    this.belts = this.makeInst(bg, this.beltMat, 256); this.beltSpeed = new THREE.InstancedBufferAttribute(new Float32Array(256), 1); this.belts.geometry.setAttribute('aSpeed', this.beltSpeed);
    this.beltList = []; this.items = this.makeInst(new THREE.BoxGeometry(0.26, 0.26, 0.26), entLit(new THREE.MeshLambertMaterial({ color: 0xffffff })), 256);
    this.itemList = new Float32Array(0); this.itemAt = 0; this.colors = new Map(); this.drawR = 96;
    this._m = new THREE.Matrix4(); this._t = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(1, 1, 1); this._c = new THREE.Color();
  }
  makeInst(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.visible = false; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(m); return m; }
  grow(name, need) {
    const m = name === 'belts' ? this.belts : name === 'items' ? this.items : this.inst[name]; if (need <= m.instanceMatrix.count) return m;
    let n = m.instanceMatrix.count; while (n < need) n *= 2;
    const nm = new THREE.InstancedMesh(m.geometry, m.material, n); nm.count = 0; nm.frustumCulled = false; nm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (name === 'belts') { this.beltSpeed = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); nm.geometry.setAttribute('aSpeed', this.beltSpeed); }
    this.scene.remove(m); this.scene.add(nm);
    if (name === 'belts') this.belts = nm; else if (name === 'items') this.items = nm; else this.inst[name] = nm;
    return nm;
  }
  // 'kin': [x, y, z, rpm]* for every kinetic block near the player
  setKinetics(list) {
    this.raw = list; this.unresolved = 0;   // entries whose column is not loaded yet: kept as they were, retried every second
    const keep = new Map(), belts = [], mkeep = new Map(), emit = [];
    for (let i = 0; i < list.length; i += 4) {
      const x = list[i], y = list[i + 1], z = list[i + 2], rpm = list[i + 3], k = x + ',' + y + ',' + z, b = this.world.get(x, y, z);
      if (b < 0) {   // acceptance M4 blocker 1: after a reload the list arrives before the columns
        this.unresolved++; const o = this.parts.get(k); if (o) keep.set(k, o); const om = this.mparts.get(k); if (om) mkeep.set(k, om);
        const ob = this.beltList.find(q => q.x === x && q.y === y && q.z === z); if (ob) belts.push(ob); continue;
      }
      const p = PART[b];
      if (p) { const o = this.parts.get(k); keep.set(k, { x, y, z, rpm, kind: p.kind, lo: GEO[p.kind + '_lo'] ? p.kind + '_lo' : null, axis: p.axis, a: o ? o.a : 0 }); continue; }
      const n = BLOCKS[b] && BLOCKS[b].id, m = n && n.match(/^(belt|funnel|splitter)_([nesw])$/);
      if (m) belts.push({ x, y, z, dir: m[2], rpm });
      const mp = n && n.match(MPART_TYPES);
      if (mp) { const type = mp[1] || mp[3], o = this.mparts.get(k), rot = ROT[mp[2]] || 0, rec = o && o.rot === rot && o.type === type ? o : { x, y, z, type, rot, a: 0, rpm: 0, bm: new THREE.Matrix4() }; rec.rpm = rpm; if (rec !== o) { this._q.setFromAxisAngle(this._ay, rot); rec.bm.compose(this._p.set(x + 0.5, y + 0.5, z + 0.5), this._q, this._s); } mkeep.set(k, rec); }
      const et = n && n.match(/^(steam_engine|combustion_engine|smelter)_[nesw]$|^(boiler|smelter|refinery)$/);
      if (et && rpm) { const type = et[1] || et[2], dir = n.slice(-2, -1) === '_' ? n.slice(-1) : 's', cs = Math.cos(ROT[dir] || 0), sn = Math.sin(ROT[dir] || 0); for (const e of EMIT[type]) emit.push({ x: x + 0.5 + e[0] * cs + e[2] * sn, y: y + 0.5 + e[1], z: z + 0.5 - e[0] * sn + e[2] * cs, kind: e[3], acc: Math.random() }); }
    }
    this.mparts = mkeep; this.mlist = Array.from(mkeep.values()); this.emitters = emit;
    this.parts = keep; this.beltList = belts; this.beltRpm = new Map(belts.map(b => [cellKey(b.x, b.y, b.z), b.rpm]));
    // belts don't move per frame: write their matrices once
    const bm = this.grow('belts', belts.length); let i = 0;
    for (const b of belts) { const rot = { n: Math.PI, s: 0, e: Math.PI / 2, w: -Math.PI / 2 }[b.dir]; this._e.set(0, rot, 0); this._q.setFromEuler(this._e); this._p.set(b.x + 0.5, b.y + 5 / 16 + 0.005, b.z + 0.5); this._m.compose(this._p, this._q, this._s); bm.setMatrixAt(i, this._m); this.beltSpeed.array[i] = Math.abs(b.rpm) / 16; i++; }
    bm.count = i; bm.visible = i > 0; bm.instanceMatrix.needsUpdate = true; this.beltSpeed.needsUpdate = true;
  }
  // 'beltItems': [x, y, z, dir, t, id]* (4 Hz)
  setItems(list) { this.itemList = list; this.itemAt = this.time; this.recolor = true; }
  colorOf(id) {
    let c = this.colors.get(id); if (c !== undefined) return c;
    try { const cv = itemIcon(id, 16), g = cv.getContext('2d'), d = g.getImageData(0, 0, 16, 16).data; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; } c = n ? (Math.round(r / n) << 16) | (Math.round(gg / n) << 8) | Math.round(b / n) : 0x999999; }
    catch { c = 0x999999; }
    this.colors.set(id, c); return c;
  }
  // one instance of `kind` at local (px,py,pz) in machine rec's frame, rotation qa (already composed)
  put(kind, rec, counts, px, py, pz, q) {
    if (this._far && this.inst[kind + '_lo']) kind = kind + '_lo';
    const m = this.grow(kind, counts[kind] + 1); this._l.compose(this._p.set(px, py, pz), q, this._s); this._t.multiplyMatrices(rec.bm, this._l); m.setMatrixAt(counts[kind]++, this._t);
  }
  animateMachines(dt, counts) {
    const qa = this._qa, qb = this._qb, TAU = Math.PI * 2;
    const cx = this.cam ? this.cam.x : 0, cz = this.cam ? this.cam.z : 0, R2 = this.drawR * this.drawR;
    for (const r of this.mlist) {
      this._far = false; if (this.cam) { const dx = r.x - cx, dz = r.z - cz, d2 = dx * dx + dz * dz; if (d2 > R2) continue; this._far = d2 > LOD_M * LOD_M; }
      const w = Math.abs(r.rpm); r.a += w * TAU / 60 * dt * (r.type === 'mixer' ? 4 : 2); const a = r.a;
      switch (r.type) {
        case 'arm': qa.setFromAxisAngle(this._ay, Math.sin(r.a * 0.35) * 0.95 * (w ? 1 : 0)); this.put('arm', r, counts, 0, 0.0625, 0, qa); break;
        case 'crusher': qa.setFromAxisAngle(this._az, a); this.put('crush_wheel', r, counts, -0.19, -0.1, 0.08, qa); qa.setFromAxisAngle(this._az, -a + 0.3); this.put('crush_wheel', r, counts, 0.19, -0.1, 0.08, qa); break;
        case 'press': { const f = (a * 0.4) % TAU, h = Math.pow(0.5 + 0.5 * Math.cos(f), 0.7); qa.identity(); this.put('press_ram', r, counts, 0, -0.0775 + (w ? 0.26 * h : 0.26), 0, qa); break; }
        case 'mixer': qa.setFromAxisAngle(this._ay, a); this.put('whisk', r, counts, 0, 0.14, 0, qa); break;
        case 'steam_engine': { qa.setFromAxisAngle(this._az, -a); this.put('flywheel', r, counts, 0, 0, 0.36, qa); qa.identity(); this.put('piston', r, counts, 0, 0, 0.3125 + 0.17 * Math.cos(a) - 0.21, qa); break; }
        case 'oil_well': qa.setFromAxisAngle(this._az, Math.sin(r.a * 0.3) * 0.2 * (w ? 1 : 0)); this.put('beam', r, counts, 0, 0.25, 0, qa); break;
        case 'washer': qa.setFromAxisAngle(this._ay, Math.PI / 2); qb.setFromAxisAngle(this._az, -a * 0.8); qa.multiply(qb); this.put('paddle', r, counts, 0, 0.125, 0, qa); break;
      }
    }
  }
  // puffs from running steam engines / boilers (steam, white) and smelters / refineries / combustion engines (smoke, grey)
  emitPuffs(dt) {
    const c = this.cam, L = this.emitters;
    for (let i = 0; i < L.length; i++) {
      const e = L[i]; if (c) { const dx = e.x - c.x, dz = e.z - c.z; if (dx * dx + dz * dz > 48 * 48) continue; }
      e.acc += dt * (e.kind ? 3.6 : 3.6); while (e.acc >= 1) { e.acc -= 1; this.puffs.spawn(e.x, e.y, e.z, e.kind); }
    }
    this.puffs.update(dt);
  }
  update(dt, cam) {
    this.time += dt; if (cam) this.cam = cam;
    if (this.unresolved && (this.retry = (this.retry || 0) - dt) <= 0) { this.retry = 1; this.setKinetics(this.raw); } if (this.beltTime) this.beltTime.value = this.time;
    const counts = this._counts || (this._counts = {}), keys = this._keys ||= Object.keys(this.inst); for (let i = 0; i < keys.length; i++) counts[keys[i]] = 0;   // (the part kinds are fixed at construction: no for-in per frame)
    // draw moving parts only within drawR of the camera (preset: low 40 m, med 64 m, high 96 m; acceptance M4 #9 —
    // the static block of a part is in the chunk mesh, so far away the machine is still there, just not turning)
    const cx = this.cam ? this.cam.x : 0, cz = this.cam ? this.cam.z : 0, R2 = this.drawR * this.drawR;
    if (this.parts.size) for (const p of this.parts.values()) {   // (size first: an empty Map still made an iterator every frame)
      p.a += p.rpm * Math.PI * 2 / 60 * dt;
      let kind = p.kind;
      if (this.cam) { const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 > R2) continue; if (d2 > LOD_M * LOD_M && p.lo) kind = p.lo; }
      const m = this.grow(kind, counts[kind] + 1);
      if (p.axis === 'x') this._e.set(0, Math.PI / 2, 0); else if (p.axis === 'y') this._e.set(-Math.PI / 2, 0, 0); else this._e.set(0, 0, 0);
      this._q.setFromEuler(this._e); const r = this._m.makeRotationZ(p.a); this._p.set(p.x + 0.5, p.y + 0.5, p.z + 0.5);
      this._t.compose(this._p, this._q, this._s).multiply(r); m.setMatrixAt(counts[kind]++, this._t);
    }
    this.animateMachines(dt, counts); this.emitPuffs(dt);
    for (let i = 0; i < keys.length; i++) { const k = keys[i], m = this.inst[k]; m.count = counts[k]; m.visible = counts[k] > 0; if (counts[k]) m.instanceMatrix.needsUpdate = true; }
    // items: advance from the last server position at the belt's speed, never past the tile end
    const L = this.itemList, n = L.length / 6, im = this.grow('items', n), age = this.time - this.itemAt;
    for (let i = 0; i < n; i++) {
      const x = L[i * 6], y = L[i * 6 + 1], z = L[i * 6 + 2], d = L[i * 6 + 3], id = L[i * 6 + 5];
      const rpm = (this.beltRpm && this.beltRpm.get(cellKey(x, y, z))) || 0,   /* a number key: no string per item per frame (acceptance M4 #9) */ t = Math.min(1, L[i * 6 + 4] + age * Math.abs(rpm) / 16);
      const dx = d === 1 ? 1 : d === 3 ? -1 : 0, dz = d === 0 ? -1 : d === 2 ? 1 : 0;
      this._p.set(x + 0.5 + dx * (t - 0.5), y + 5 / 16 + 0.13, z + 0.5 + dz * (t - 0.5)); this._q.identity(); this._m.compose(this._p, this._q, this._s);
      im.setMatrixAt(i, this._m); if (this.recolor) im.setColorAt(i, this._c.setHex(this.colorOf(id)));
    }
    im.count = n; im.visible = n > 0; if (n) im.instanceMatrix.needsUpdate = true; if (im.instanceColor && this.recolor) im.instanceColor.needsUpdate = true; this.recolor = false;
  }
  // nearest moving parts for the hum: level falls off over 24 m, pitch from the fastest near part
  loudness(pos) {
    let lv = 0, rpm = 0;
    for (const p of this.parts.values()) { if (!p.rpm) continue; const d = Math.hypot(p.x + 0.5 - pos.x, p.y + 0.5 - pos.y, p.z + 0.5 - pos.z); if (d < 24) { lv += (1 - d / 24) * 0.25; rpm = Math.max(rpm, Math.abs(p.rpm)); } }
    // M8 (AA-5.4): the steam vents of running steam engines and boilers (emitters of kind 0) within 20 m hiss
    let st = 0; for (let i = 0; i < this.emitters.length; i++) { const e = this.emitters[i]; if (e.kind) continue; const d = Math.hypot(e.x - pos.x, e.y - pos.y, e.z - pos.z); if (d < 20) st += (1 - d / 20) * 0.5; }
    return [lv, rpm, Math.min(1, st)];
  }
  drawCalls() { let n = 0; for (const k in this.inst) if (this.inst[k].count) n++; if (this.belts.count) n++; if (this.items.count) n++; return n; }
}
