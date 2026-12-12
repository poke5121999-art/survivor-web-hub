// M4 machines on the client: the moving parts. Shafts, cogs, water wheels and windmill hubs turn at the speed the
// server sends ('kin'); belt surfaces scroll; items ride the belts ('beltItems', interpolated between the 4 Hz
// updates). Everything is instanced: one draw call per part kind however many machines are in view (ROADMAP M4:
// 2 000 machines ≤ +150 draw calls). Matrices are rewritten in place each frame; nothing is allocated per frame.
import * as THREE from '../../vendor/three.module.min.js?v=20261212f';
import { BLOCKS, ID } from '../shared/blocks.js?v=20261212f';
import { itemIcon } from './survival.js?v=20261212f';

const brass = new THREE.MeshLambertMaterial({ color: 0xc9962e }), iron = new THREE.MeshLambertMaterial({ color: 0x5a6068 }), wood = new THREE.MeshLambertMaterial({ color: 0x8a5a30 });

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
  windmill: merge([box(0.3, 0.3, 1.05), box(0.12, 4.6, 0.12, 0, 0, 0.56), box(4.6, 0.12, 0.12, 0, 0, 0.56), box(0.5, 0.5, 0.2, 0, 0, 0.5)]),
};
const MAT = { shaft: iron, cog_small: brass, cog_large: brass, waterwheel: wood, windmill: wood };
const PART = BLOCKS.map(b => { if (!b) return null; const m = b.id.match(/^(shaft|cog_small|cog_large|waterwheel|windmill)_([xyz])$/); return m ? { kind: m[1], axis: m[2] } : null; });
// belt surface: a scrolling stripe texture, offset per instance by its speed (one draw call)
function beltTexture() {
  const c = document.createElement('canvas'); c.width = 16; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#26262a'; g.fillRect(0, 0, 16, 64); g.fillStyle = '#3c3c42'; for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 16, 6);
  g.fillStyle = '#b08a3a'; g.fillRect(0, 0, 1, 64); g.fillRect(15, 0, 1, 64);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class KineticsView {
  constructor(scene, world) {
    this.scene = scene; this.world = world; this.parts = new Map(); this.inst = {}; this.time = 0;
    for (const k of Object.keys(GEO)) this.inst[k] = this.makeInst(GEO[k], MAT[k], 64);
    // belts
    this.beltMat = new THREE.MeshLambertMaterial({ map: beltTexture() });
    this.beltMat.onBeforeCompile = sh => {
      sh.uniforms.uTime = this.beltTime = { value: 0 };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSpeed;\nuniform float uTime;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.y -= uTime * aSpeed;');
    };
    const bg = new THREE.PlaneGeometry(0.92, 1).rotateX(-Math.PI / 2);
    this.belts = this.makeInst(bg, this.beltMat, 256); this.beltSpeed = new THREE.InstancedBufferAttribute(new Float32Array(256), 1); this.belts.geometry.setAttribute('aSpeed', this.beltSpeed);
    this.beltList = []; this.items = this.makeInst(new THREE.BoxGeometry(0.26, 0.26, 0.26), new THREE.MeshLambertMaterial({ color: 0xffffff }), 256);
    this.itemList = new Float32Array(0); this.itemAt = 0; this.colors = new Map();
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
    this.raw = list; this.unresolved = 0;
    const keep = new Map(), belts = [];
    for (let i = 0; i < list.length; i += 4) {
      const x = list[i], y = list[i + 1], z = list[i + 2], rpm = list[i + 3], k = x + ',' + y + ',' + z, b = this.world.get(x, y, z);
      const p = PART[b];
      if (p) { const o = this.parts.get(k); keep.set(k, { x, y, z, rpm, kind: p.kind, axis: p.axis, a: o ? o.a : 0 }); continue; }
      const n = BLOCKS[b] && BLOCKS[b].id, m = n && n.match(/^(belt|funnel|splitter)_([nesw])$/);
      if (m) belts.push({ x, y, z, dir: m[2], rpm });
    }
    this.parts = keep; this.beltList = belts; this.beltRpm = new Map(belts.map(b => [b.x + ',' + b.y + ',' + b.z, b.rpm]));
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
  update(dt) {
    this.time += dt;
    if (this.unresolved && (this.retry = (this.retry || 0) - dt) <= 0) { this.retry = 1; this.setKinetics(this.raw); } if (this.beltTime) this.beltTime.value = this.time;
    const counts = {}; for (const k in this.inst) counts[k] = 0;
    for (const p of this.parts.values()) {
      p.a += p.rpm * Math.PI * 2 / 60 * dt;
      const m = this.grow(p.kind, counts[p.kind] + 1);
      if (p.axis === 'x') this._e.set(0, Math.PI / 2, 0); else if (p.axis === 'y') this._e.set(-Math.PI / 2, 0, 0); else this._e.set(0, 0, 0);
      this._q.setFromEuler(this._e); const r = this._m.makeRotationZ(p.a); this._p.set(p.x + 0.5, p.y + 0.5, p.z + 0.5);
      this._t.compose(this._p, this._q, this._s).multiply(r); m.setMatrixAt(counts[p.kind]++, this._t);
    }
    for (const k in this.inst) { const m = this.inst[k]; m.count = counts[k]; m.visible = counts[k] > 0; if (counts[k]) m.instanceMatrix.needsUpdate = true; }
    // items: advance from the last server position at the belt's speed, never past the tile end
    const L = this.itemList, n = L.length / 6, im = this.grow('items', n), age = this.time - this.itemAt;
    for (let i = 0; i < n; i++) {
      const x = L[i * 6], y = L[i * 6 + 1], z = L[i * 6 + 2], d = L[i * 6 + 3], id = L[i * 6 + 5];
      const rpm = (this.beltRpm && this.beltRpm.get(x + ',' + y + ',' + z)) || 0, t = Math.min(1, L[i * 6 + 4] + age * Math.abs(rpm) / 16);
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
    return [lv, rpm];
  }
  drawCalls() { let n = 0; for (const k in this.inst) if (this.inst[k].count) n++; if (this.belts.count) n++; if (this.items.count) n++; return n; }
}
