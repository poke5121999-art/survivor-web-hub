// Dropped items drawn in batches (M8 polish: a rifle firefight on the low preset peaked at 251 draw calls because every dropped
// item was its own mesh with its own icon texture, plus a mesh for its rarity ring). Here every item icon is packed into one
// 512 px atlas (32 px cells, drawn once per item id), and all dropped items are two InstancedMeshes (block items as cubes, other
// items as upright cards) plus one InstancedMesh for every rarity ring: three draw calls however many items lie on the ground.
// The per-entity light (sky, block light, sun visibility) that entLit feeds per draw call comes in per instance instead.
// Labels and light pillars (rare items only, capped) stay per drop. Nothing is allocated per frame.
import * as THREE from '../../vendor/three.module.min.js?v=20261214c';
import { entLit } from './entlight.js?v=20261214c';

const CELL = 32, GRID = 16, MAX = 256;
function instanced(geo, mat, scene, extra) {
  const g = geo.clone();
  g.setAttribute('aUv', new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage));
  if (extra) g.setAttribute('aL', new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.InstancedMesh(g, mat, MAX); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m;
}
// the atlas cell per instance (vMapUv), the entity light per instance (vEntL replaces entLit's per-draw uniform)
function atlasLit(mat) {
  entLit(mat, { flat: true }); const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    base(sh, r);
    sh.vertexShader = 'attribute vec2 aUv; attribute vec3 aL; varying vec3 vEntL;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = vMapUv * (1.0 / 16.0) + aUv; vEntL = aL;');
    sh.fragmentShader = 'varying vec3 vEntL;\n' + sh.fragmentShader.split('uEntL.').join('vEntL.');
  };
  mat.customProgramCacheKey = () => 'dropatlas'; return mat;
}
export class DropBatch {
  constructor(scene, iconUrl, ringGeo, rarityColors) {
    this.iconUrl = iconUrl; this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = CELL * GRID; this.ctx = this.cv.getContext('2d');
    const t = this.tex = new THREE.CanvasTexture(this.cv); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
    this.slots = new Map(); this.next = 0;
    const mat = atlasLit(new THREE.MeshLambertMaterial({ map: t, transparent: true, forceSinglePass: true, alphaTest: 0.3, side: THREE.DoubleSide }));
    this.cube = instanced(new THREE.BoxGeometry(0.26, 0.26, 0.26), mat, scene, true);
    this.card = instanced(new THREE.PlaneGeometry(0.4, 0.4), mat, scene, true);
    this.ring = new THREE.InstancedMesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, forceSinglePass: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), MAX);
    this.ring.count = 0; this.ring.frustumCulled = false; this.ring.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.ring.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage); scene.add(this.ring);
    this.rc = rarityColors.map(h => { const c = new THREE.Color(h); return [c.r * 0.85, c.g * 0.85, c.b * 0.85]; });   // additive: colour x the old opacity
    this.nc = 0; this.nk = 0; this.nr = 0;
  }
  // the atlas cell of an item id: [u, v] offset; drawn on first use (the icon is a data URL: decoded async, the cell fills a frame later)
  slot(id) {
    let s = this.slots.get(id); if (s) return s;
    const i = this.next++ % (GRID * GRID), cx = i % GRID, cy = (i / GRID) | 0; s = [cx / GRID, 1 - (cy + 1) / GRID]; this.slots.set(id, s);
    const img = new Image(); img.onload = () => { this.ctx.clearRect(cx * CELL, cy * CELL, CELL, CELL); this.ctx.drawImage(img, cx * CELL, cy * CELL, CELL, CELL); this.tex.needsUpdate = true; }; img.src = this.iconUrl(id, CELL);
    return s;
  }
  begin() { this.nc = 0; this.nk = 0; this.nr = 0; }
  // one item: position, spin about y, the atlas cell, its light (Vector3 x sky, y block, z sun) and its ring (rarity r, scale; r < 0 none)
  item(cube, x, y, z, yaw, uv, L) {
    const M = cube ? this.cube : this.card, i = cube ? this.nc++ : this.nk++; if (i >= MAX) return;
    const a = M.instanceMatrix.array, o = i * 16, c = Math.cos(yaw), s = Math.sin(yaw);
    a[o] = c; a[o + 1] = 0; a[o + 2] = -s; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = 1; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = s; a[o + 9] = 0; a[o + 10] = c; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
    const U = M.geometry.attributes.aUv.array, Lg = M.geometry.attributes.aL.array; U[i * 2] = uv[0]; U[i * 2 + 1] = uv[1]; Lg[i * 3] = L.x; Lg[i * 3 + 1] = L.y; Lg[i * 3 + 2] = L.z;
  }
  ringAt(r, sc, x, y, z) {
    const i = this.nr++; if (i >= MAX) return; const a = this.ring.instanceMatrix.array, o = i * 16;
    a[o] = sc; a[o + 1] = 0; a[o + 2] = 0; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = sc; a[o + 6] = 0; a[o + 7] = 0; a[o + 8] = 0; a[o + 9] = 0; a[o + 10] = sc; a[o + 11] = 0; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
    const C = this.ring.instanceColor.array, k = this.rc[r] || this.rc[0]; C[i * 3] = k[0]; C[i * 3 + 1] = k[1]; C[i * 3 + 2] = k[2];
  }
  _fin(M, n) { M.count = Math.min(n, MAX); if (n) { M.instanceMatrix.needsUpdate = true; M.geometry.attributes.aUv.needsUpdate = true; M.geometry.attributes.aL.needsUpdate = true; } }
  end() {
    this._fin(this.cube, this.nc); this._fin(this.card, this.nk);
    this.ring.count = Math.min(this.nr, MAX); if (this.nr) { this.ring.instanceMatrix.needsUpdate = true; this.ring.instanceColor.needsUpdate = true; }
  }
}
