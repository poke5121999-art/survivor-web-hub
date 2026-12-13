// Worn equipment on the third-person body (Addendum 4, 13): armour pieces by set and tier, the held tool, shield,
// cloak, and a glow for high rarity (Quý and up), a ring of light at the feet for Huyền Thoại / Kỷ Vật or a full set.
// Rebuilt only when the equipment changes; materials shared per colour.
import * as THREE from '../../vendor/three.module.min.js?v=20261213b';
import { entLit } from './entlight.js?v=20261213b';
import { ITEMS } from '../shared/data/items.js?v=20261213b';
import { RARITY } from '../shared/inventory.js?v=20261213b';
import { auraOf } from '../shared/data/bosses.js?v=20261213b';
import { FACE_LAYER, KIND, BOXES } from '../shared/blocks.js?v=20261213b';
import { layerCanvas } from './hud.js?v=20261213b';

const SET = { leather: [0x7a4a2a, 0xc9a24a], copper: [0xb8683a, 0xe8b070], iron: [0x8a929c, 0x2b3f73] };
const TIER_HEAD = ['#9b6a3c', '#8e939c', '#c87437', '#c9cfd6'];
const mats = new Map();
function mat(color, glow = null) {
  const k = color + ':' + glow; let m = mats.get(k);
  if (!m) { m = entLit(new THREE.MeshLambertMaterial({ color })); if (glow) { m.emissive = new THREE.Color(glow); m.emissiveIntensity = 0.6; } mats.set(k, m); }
  return m;
}

// ---- auras (M5-D, CONTENT §18): a few pooled particles orbiting the body for named or Quý+ gear, visible to co-op peers.
// One Points object per aura, recycled through POOL; positions are rewritten in place (no per-frame allocation).
let AURA_ON = true;
export const setAuraEnabled = on => { AURA_ON = !!on; };
const AURA_N = [0, 20, 32, 48], POOL = [], AURA_MATS = new Map(), TAU = Math.PI * 2;
let SPRITE = null;
function sprite() {
  if (SPRITE || typeof document === 'undefined') return SPRITE;
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, '#fff'); r.addColorStop(0.35, '#ffffffaa'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 32, 32);
  SPRITE = new THREE.CanvasTexture(c); return SPRITE;
}
function auraMat(color, kind) {
  const k = color + kind; let m = AURA_MATS.get(k);
  if (!m) { m = new THREE.PointsMaterial({ color, size: kind === 'spark' ? 0.1 : 0.15, map: sprite(), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }); AURA_MATS.set(k, m); }
  return m;
}
function acquireAura() {
  let a = POOL.pop();
  if (!a) { const geo = new THREE.BufferGeometry(), pos = new Float32Array(48 * 3), seed = new Float32Array(48); for (let i = 0; i < 48; i++) seed[i] = (i * 0.6180339) % 1; geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); a = { pts: new THREE.Points(geo, null), pos, seed, geo }; a.pts.frustumCulled = false; a.pts.renderOrder = 6; }
  return a;
}
function stepAura(a, t, calm) {
  const { pos, seed, kind, n } = a;
  for (let i = 0; i < n; i++) {
    const f = seed[i], k = kind === 'spark' ? 1.7 : 1, ph = (t * 0.42 * k + f * 7.3) % 1;
    let r, y, ang;
    if (kind === 'crown') { const ring = i & 1; r = ring ? 0.5 : 0.36; y = ring ? 0.05 + 0.04 * Math.sin(t * 2 + i) : 1.95 + 0.08 * Math.sin(t * 3 + i); ang = t * (ring ? 0.9 : -1.4) + f * TAU * 3; }
    else if (kind === 'spark') { r = 0.28 + 0.3 * ph + 0.05 * Math.sin(t * 9 + i); y = 0.1 + ph * 2.0; ang = f * TAU * 5 + t * 2.4; }
    else { r = 0.42 + 0.1 * Math.sin(t + i); y = 0.15 + ph * 2.1; ang = f * TAU * 5 + t * 1.1; }
    pos[i * 3] = Math.cos(ang) * r; pos[i * 3 + 1] = y; pos[i * 3 + 2] = Math.sin(ang) * r;
  }
  a.geo.attributes.position.needsUpdate = true;
  a.pts.material.opacity = calm ? 0.85 : 0.75 + 0.2 * Math.sin(t * 3);   // no flicker with "reduce flashes"
}
export function toolMesh(id) {
  const it = ITEMS[id], g = new THREE.Group(); if (!it || !it.tool) return g;
  const t = it.tool, head = mat(TIER_HEAD[t.tier]), wood = mat(0x6b4423), B = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  if (t.type === 'sword') { B(0.05, 0.16, 0.05, wood, 0, -0.08, 0); B(0.2, 0.04, 0.06, mat(0xc9a24a), 0, 0.01, 0); B(0.06, 0.62, 0.02, head, 0, 0.34, 0); }
  else {
    B(0.05, 0.7, 0.05, wood, 0, 0.2, 0);
    if (t.type === 'pick') { B(0.5, 0.07, 0.07, head, 0, 0.52, 0); B(0.07, 0.1, 0.07, head, -0.24, 0.47, 0); B(0.07, 0.1, 0.07, head, 0.24, 0.47, 0); }
    else if (t.type === 'axe') { B(0.22, 0.2, 0.05, head, 0.12, 0.48, 0); }
    else if (t.type === 'shovel') { B(0.16, 0.2, 0.04, head, 0, 0.62, 0); }
    else if (t.type === 'hoe') { B(0.24, 0.06, 0.06, head, 0.1, 0.53, 0); }
  }
  return g;
}

// Nỏ Tre in the avatar's hand, in avatar units: grip along +y at the origin, stock forward along -z, prod across x at the front.
export function crossbowMesh() {
  const g = new THREE.Group(), bam = mat(0xc9b264), node = mat(0x8f7a3a), wood = mat(0x5a3a22), cord = mat(0x3b2a1a), str = mat(0xe9dfc6);
  const B = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  B(0.05, 0.16, 0.06, wood, 0, -0.03, 0.02);   // pistol grip
  B(0.06, 0.07, 0.72, bam, 0, 0.08, -0.12); for (const z of [0.12, -0.08, -0.3]) B(0.068, 0.078, 0.025, node, 0, 0.08, z);   // bamboo stock with nodes
  B(0.07, 0.1, 0.1, wood, 0, 0.07, 0.24);   // butt
  for (const sx of [-1, 1]) { const l = B(0.36, 0.04, 0.035, bam, sx * 0.18, 0.1, -0.44); l.rotation.y = sx * -0.28; B(0.03, 0.05, 0.03, cord, sx * 0.35, 0.1, -0.39); }   // prod limbs, swept back
  B(0.08, 0.08, 0.06, cord, 0, 0.09, -0.46);   // lashing
  for (const sx of [-1, 1]) { const s = B(0.012, 0.012, 0.47, str, sx * 0.175, 0.11, -0.2); s.rotation.y = sx * 0.83; }   // string, drawn back to the nut
  B(0.018, 0.018, 0.5, mat(0xb89a58), 0, 0.125, -0.26); B(0.03, 0.03, 0.05, mat(0x5d6168), 0, 0.125, -0.53);   // loaded bolt
  return g;
}
// a held block, torch or tool in the avatar's right fist (`hand` = armR pivot); returns the kind the swing animation uses
const blockMats = new Map();
function blockMat(b) {
  let m = blockMats.get(b);
  if (!m && typeof document !== 'undefined') {
    m = [1, 0, 3, 2, 5, 4].map(f => { const t = new THREE.CanvasTexture(layerCanvas(FACE_LAYER[b * 6 + f])); t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
      return entLit(new THREE.MeshLambertMaterial({ map: t, transparent: KIND[b] === 1, alphaTest: 0.5 })); });
    blockMats.set(b, m);
  }
  return m || mat(0x8a7a6a);
}
export function heldMesh(held) {
  if (!held) return null;
  if (held >= 1000) {
    const it = ITEMS[held]; if (!it || !it.tool) return null;
    if (it.tool.type === 'crossbow') { const c = crossbowMesh(); c.userData.kind = 'crossbow'; return c; }
    const t = toolMesh(held); t.userData.kind = 'tool'; return t;
  }
  const g = new THREE.Group();
  if (KIND[held] === 3) {   // torch: a stick with a glowing tip, held upright
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.06), mat(0x6b4423)); s.position.y = 0.08; g.add(s);
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.08), mat(0xffb84a, 0xff9a2e)); f.position.y = 0.31; g.add(f);
    g.userData.kind = 'torch'; return g;
  }
  const q = BOXES[held] && BOXES[held][0], sz = q ? [(q[3] - q[0]) / 16, (q[4] - q[1]) / 16, (q[5] - q[2]) / 16] : [1, 1, 1], e = 0.26;
  const m = new THREE.Mesh(new THREE.BoxGeometry(e * sz[0], e * sz[1], e * sz[2]), blockMat(held)); m.position.y = 0.02; g.add(m);
  g.userData.kind = 'block'; return g;
}

export class Dresser {
  constructor(avatar) { this.a = avatar; this.sig = ''; this.parts = []; this.aura = null; this.t = 0; this.fx = null; }
  clear() { if (this.fx) { this.a.root.remove(this.fx.pts); POOL.push(this.fx); this.fx = null; } }
  // equip: { slot: stack }, held: item or block id in the main hand
  set(equip, held) {
    const sig = JSON.stringify([Object.entries(equip || {}).map(([k, s]) => s ? [k, s.id, s.d && s.d.r] : 0), held, AURA_ON]);
    if (sig === this.sig) return; this.sig = sig;
    for (const [p, o] of this.parts) { p.remove(o); o.traverse(x => { if (x.geometry) x.geometry.dispose(); }); } this.parts = [];
    if (this.aura) { this.a.root.remove(this.aura); this.aura = null; }
    this.clear();
    const A = this.a, add = (parent, o) => { parent.add(o); this.parts.push([parent, o]); return o; };
    const box = (parent, w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return add(parent, b); };
    const sets = {}; let best = 0;
    for (const [slot, s] of Object.entries(equip || {})) {
      if (!s) continue; const it = ITEMS[s.id], g = it && it.gear; if (!g) continue;
      const r = (s.d && s.d.r) || 0; best = Math.max(best, r); if (g.set) sets[g.set] = (sets[g.set] || 0) + 1;
      const [c0, c1] = (it.named && it.named.colors) || SET[g.set] || [0x5a4a7a, 0xd9b25a], glow = r >= 3 ? RARITY[r].color : null, m = mat(c0), trim = mat(c1, glow);   // rarity glows on the trim only
      if (slot === 'head') { box(A.head, 0.48, 0.22, 0.48, m, 0, 0.36, 0); box(A.head, 0.52, 0.04, 0.52, trim, 0, 0.26, 0); if (g.tier >= 2) box(A.head, 0.06, 0.16, 0.3, trim, 0, 0.52, 0); }
      if (slot === 'chest') { box(A.root, 0.56, 0.5, 0.34, m, 0, 1.1, 0); box(A.root, 0.58, 0.05, 0.36, trim, 0, 0.88, 0); for (const sx of [-1, 1]) box(A.root, 0.2, 0.1, 0.24, trim, sx * 0.33, 1.36, 0); }
      if (slot === 'legs') for (const L of [A.legL, A.legR]) { box(L, 0.23, 0.4, 0.25, m, 0, -0.22, 0); box(L, 0.24, 0.04, 0.26, trim, 0, -0.42, 0); }
      if (slot === 'feet') for (const L of [A.legL, A.legR]) box(L, 0.24, 0.2, 0.3, m, 0, -0.69, 0.03);
      if (slot === 'hands') for (const L of [A.armL, A.armR]) { box(L, 0.18, 0.18, 0.2, m, 0, -0.55, 0); box(L, 0.19, 0.04, 0.21, trim, 0, -0.45, 0); }
      if (slot === 'back') { box(A.root, 0.5, 0.9, 0.03, mat(0x2b5a8a), 0, 0.92, -0.17); box(A.root, 0.52, 0.06, 0.05, trim, 0, 1.36, -0.16); }
      if (slot === 'neck') { box(A.root, 0.05, 0.3, 0.04, mat(0x2a1c14), 0, 1.22, 0.16); box(A.root, 0.15, 0.15, 0.05, trim, 0, 1.08, 0.18); }
      if (slot === 'belt') { box(A.root, 0.56, 0.08, 0.34, m, 0, 0.82, 0); box(A.root, 0.14, 0.12, 0.05, trim, 0, 0.82, 0.18); }
      if (slot === 'off') { const sh = box(A.armL, 0.06, 0.42, 0.36, mat(0x7d5230), -0.1, -0.45, 0.04); box(A.armL, 0.07, 0.14, 0.14, trim, -0.13, -0.45, 0.04); sh.rotation.y = 0.1; }
    }
    // the held item in the right fist (blocks, torches, tools, swords, the crossbow); the avatar's swing reads its kind
    const hm = heldMesh(held); A.heldKind = hm ? hm.userData.kind : 'empty';
    if (hm) {
      hm.position.set(0, -0.62, 0.0);
      if (hm.userData.kind === 'crossbow') { hm.scale.setScalar(0.9); hm.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0))); hm.position.set(0, -0.6, 0); }   // stock along the arm: raised to aim, it points ahead
      else if (hm.userData.kind === 'tool') { hm.rotation.set(1.0, 0, -0.4); hm.position.set(0, -0.63, 0.02); }   // blade / head forward and up out of the fist
      else if (hm.userData.kind === 'torch') { hm.rotation.set(0.45, 0, 0); hm.position.set(0, -0.66, 0.06); }
      else { hm.position.set(0, -0.66, 0.13); }   // a block carried in front of the hand
      add(A.armR, hm);
    }
    const au = AURA_ON && auraOf(equip);
    if (au) { const a = this.fx = acquireAura(); a.kind = au.kind; a.n = AURA_N[au.tier]; a.geo.setDrawRange(0, a.n); a.pts.material = auraMat(au.color, au.kind); A.root.add(a.pts); }
    // aura: legendary and above, or four pieces of one set
    const full = Object.values(sets).some(n => n >= 4);
    if (best >= 4 || full) {
      const col = best >= 4 ? RARITY[best].color : '#d9b25a';
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.62, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; this.aura = ring; A.root.add(ring);
    }
  }
  update(dt, calm) { this.t += dt; if (this.fx) stepAura(this.fx, this.t, calm);
    if (this.aura) { this.aura.material.opacity = 0.4 + 0.25 * Math.sin(this.t * 2.4); this.aura.rotation.z = this.t * 0.4; } }
}
