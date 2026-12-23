// Visual feedback: block selection outline, dig cracks, block-break particles (one instanced mesh, fixed pool),
// the first-person arm with the held block, and the third-person avatar (F5).
import * as THREE from '../../vendor/three.module.min.js?v=20261223a';
import { FACE_LAYER, KIND, BLOCKS, BOXES, OPAQUE, LEAVES, LIGHT } from '../shared/blocks.js?v=20261223a';
import { CW, CH, idx } from '../shared/worldgen.js?v=20261223a';
import { layerCanvas } from './hud.js?v=20261223a';
import { ArmRig, SKIN_HEX, SLEEVE_HEX, BLOCK_EDGE, XB, buildToolGeometry, buildItemGeometry, buildSpriteGeometry, buildCrossbowGeometry, buildBallistaGeometry, poseCrossbowString } from './arm.js?v=20261223a';
import { itemIconPixels, itemIcon } from './survival.js?v=20261223a';
import { entLit } from './entlight.js?v=20261223a';
import { ITEMS } from '../shared/data/items.js?v=20261223a';

// crack masks: 5 stages drawn into a small canvas texture
function crackTexture() {
  const N = 64, cv = document.createElement('canvas'); cv.width = N * 5; cv.height = N;
  const g = cv.getContext('2d'); g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineCap = 'round';
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const paths = []; for (let k = 0; k < 14; k++) { const p = [[32 + (r() - 0.5) * 10, 32 + (r() - 0.5) * 10]]; for (let s = 0; s < 6; s++) { const l = p[p.length - 1]; p.push([l[0] + (r() - 0.5) * 22, l[1] + (r() - 0.5) * 22]); } paths.push(p); }
  for (let st = 0; st < 5; st++) {
    g.save(); g.beginPath(); g.rect(st * N, 0, N, N); g.clip(); g.translate(st * N, 0);
    const n = 3 + st * 3; g.lineWidth = 1.2 + st * 0.35;
    for (let k = 0; k < n && k < paths.length; k++) { g.beginPath(); const p = paths[k]; g.moveTo(...p[0]); for (let s = 1; s < Math.min(p.length, 2 + st); s++) g.lineTo(...p[s]); g.stroke(); }
    g.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.NoColorSpace; return t;
}

const AL = Math.hypot(0.3, 1, 0.2), AX = 0.3 / AL, AY = 1 / AL, AZ = 0.2 / AL;   // block particles' spin axis
export class Fx {
  constructor(renderer, layerColor) {
    this.R = renderer; this.layerColor = layerColor;
    const scene = renderer.scene;
    // selection outline
    const eg = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004));
    this.outline = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: 0x1b1410, transparent: true, opacity: 0.55 }));
    this.outline.visible = false; scene.add(this.outline);
    // crack overlay
    this.crackTex = crackTexture();
    this.crackMat = new THREE.MeshBasicMaterial({ map: this.crackTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.crack = new THREE.Mesh(new THREE.BoxGeometry(1.006, 1.006, 1.006), this.crackMat);
    this.crack.visible = false; scene.add(this.crack);
    this.crackTex.repeat.set(0.2, 1);
    // particles: block-coloured cubes (block breaks, bullet chips, blast debris). A fixed pool in typed arrays with a ring cursor:
    // nothing is allocated per spawn or per frame (the old list pushed an object and three arrays per cube and spliced on death)
    this.N = 600; const N = this.N;
    const pg = new THREE.BoxGeometry(1, 1, 1);
    this.pmesh = new THREE.InstancedMesh(pg, entLit(new THREE.MeshLambertMaterial({ vertexColors: false })), N);
    this.pmesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.pmesh.count = 0; this.pmesh.frustumCulled = false;
    this.pmesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); this.pmesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.pmesh);
    this.pp = new Float32Array(N * 3); this.pv = new Float32Array(N * 3); this.pc = new Float32Array(N * 3); this.pl = new Float32Array(N); this.ps = new Float32Array(N); this.pr = new Float32Array(N); this.pg = new Float32Array(N); this.pcur = 0; this.plive = 0;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.2); scene.add(this.hemi);
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.c = new THREE.Color();
    this.quality = 1;
  }
  select(hit, plant = false) {
    if (!hit) { this.outline.visible = false; return; }
    this.outline.visible = true; this.outline.position.set(hit.x + 0.5, hit.y + (plant ? 0.42 : 0.5), hit.z + 0.5);
    if (plant) this.outline.scale.set(0.72, 0.84, 0.72); else this.outline.scale.set(1, 1, 1);   // a cross plant's own box
  }
  setCrack(hit, frac) {
    if (!hit || frac <= 0) { this.crack.visible = false; return; }
    this.crack.visible = true; this.crack.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    this.crackTex.offset.x = Math.min(4, Math.floor(frac * 5)) * 0.2;
  }
  _spawn(x, y, z, vx, vy, vz, life, size, r, g, b, grav) {
    const i = this.pcur; this.pcur = (i + 1) % this.N; if (this.pl[i] <= 0) this.plive++;
    const k = i * 3; this.pp[k] = x; this.pp[k + 1] = y; this.pp[k + 2] = z; this.pv[k] = vx; this.pv[k + 1] = vy; this.pv[k + 2] = vz;
    this.pc[k] = Math.pow(r, 1 / 2.2); this.pc[k + 1] = Math.pow(g, 1 / 2.2); this.pc[k + 2] = Math.pow(b, 1 / 2.2); this.pl[i] = life; this.ps[i] = size; this.pr[i] = Math.random() * 6; this.pg[i] = grav;
  }
  burst(x, y, z, b, n = 26) {
    n = Math.round(n * this.quality);
    const base = this.layerColor[FACE_LAYER[b * 6 + 2]] || [0.5, 0.5, 0.5], top = this.layerColor[FACE_LAYER[b * 6 + 3]] || base;
    for (let i = 0; i < n; i++) {
      const c = Math.random() < 0.5 ? base : top, k = 0.75 + Math.random() * 0.4;
      this._spawn(x + 0.2 + Math.random() * 0.6, y + 0.2 + Math.random() * 0.6, z + 0.2 + Math.random() * 0.6, (Math.random() - 0.5) * 4, Math.random() * 4 + 1, (Math.random() - 0.5) * 4, 0.6 + Math.random() * 0.5, 0.07 + Math.random() * 0.08, c[0] * k, c[1] * k, c[2] * k, 18);
    }
  }
  // chips of block b thrown from a point along a face normal (bullet hits: small and fast; blasts: big chunks, far, long-lived)
  chips(x, y, z, nx, ny, nz, b, n, speed = 3, size = 0.045, life = 0.7) {
    n = Math.max(1, Math.round(n * this.quality)); if (!(b > 0)) return;
    const base = this.layerColor[FACE_LAYER[b * 6 + 2]] || [0.5, 0.5, 0.5], top = this.layerColor[FACE_LAYER[b * 6 + 3]] || base;
    for (let i = 0; i < n; i++) {
      const c = i & 1 ? base : top, k = 0.7 + Math.random() * 0.45, s = speed * (0.5 + Math.random());
      this._spawn(x + nx * 0.04, y + ny * 0.04, z + nz * 0.04, nx * s + (Math.random() - 0.5) * speed, ny * s + Math.random() * speed * 0.8, nz * s + (Math.random() - 0.5) * speed, life * (0.7 + Math.random() * 0.6), size * (0.6 + Math.random() * 0.8), c[0] * k, c[1] * k, c[2] * k, 16);
    }
  }
  update(dt, world) {
    if (!this.plive) { if (this.pmesh.count) this.pmesh.count = 0; return; }
    let n = 0, live = 0; const P = this.pp, V = this.pv, C = this.pc, M = this.pmesh.instanceMatrix.array, IC = this.pmesh.instanceColor.array;
    for (let i = 0; i < this.N; i++) {
      if (this.pl[i] <= 0) continue; this.pl[i] -= dt; if (this.pl[i] <= 0) continue; live++;
      const k = i * 3; V[k + 1] -= this.pg[i] * dt; P[k] += V[k] * dt; P[k + 1] += V[k + 1] * dt; P[k + 2] += V[k + 2] * dt;
      const b = world.get(Math.floor(P[k]), Math.floor(P[k + 1]), Math.floor(P[k + 2]));
      if (b > 0 && KIND[b] !== 1 && KIND[b] !== 2) { P[k + 1] = Math.floor(P[k + 1]) + 1; V[k + 1] *= -0.25; V[k] *= 0.6; V[k + 2] *= 0.6; }
      const sc = this.ps[i] * Math.min(1, this.pl[i] * 3);
      // spin about the fixed axis (0.3, 1, 0.2)/|.| by pr, scaled by sc, written straight into the instance matrix (Rodrigues;
      // compose()/setFromAxisAngle() calls with doubles boxed them: ~110 kB/s of garbage in a rifle firefight)
      const a = (this.pr[i] += dt * 4), co = Math.cos(a), si = Math.sin(a), t1 = 1 - co, o = n * 16;
      M[o] = (t1 * AX * AX + co) * sc; M[o + 1] = (t1 * AX * AY + si * AZ) * sc; M[o + 2] = (t1 * AX * AZ - si * AY) * sc; M[o + 3] = 0;
      M[o + 4] = (t1 * AX * AY - si * AZ) * sc; M[o + 5] = (t1 * AY * AY + co) * sc; M[o + 6] = (t1 * AY * AZ + si * AX) * sc; M[o + 7] = 0;
      M[o + 8] = (t1 * AX * AZ + si * AY) * sc; M[o + 9] = (t1 * AY * AZ - si * AX) * sc; M[o + 10] = (t1 * AZ * AZ + co) * sc; M[o + 11] = 0;
      M[o + 12] = P[k]; M[o + 13] = P[k + 1]; M[o + 14] = P[k + 2]; M[o + 15] = 1;
      IC[n * 3] = C[k]; IC[n * 3 + 1] = C[k + 1]; IC[n * 3 + 2] = C[k + 2]; n++;
    }
    this.plive = live; this.pmesh.count = n; this.pmesh.instanceMatrix.needsUpdate = true; this.pmesh.instanceColor.needsUpdate = true;
  }
}

// --- first-person arm + held block/tool, drawn in its own scene over the world ------------------------------------
// Lit from the world: sun/moon direction and colour, sky ambient, torch light and sky exposure at the player cell (read from the
// blocks around the eye, since the lighting lives in the column workers), the same ACES tonemap as the world's composite pass and
// a fog tint in rain/mist. Every object below is allocated once; per frame it only writes numbers.
const TORCH = [1.0, 0.62, 0.3], SKY_PROBES = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]];
const smooth01 = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const tone = v => { v = Math.max(0, v); const a = v * (v + 0.0245786) - 0.000090537, b = v * (0.983729 * v + 0.432951) + 0.238081; return Math.pow(Math.min(1, a / b), 1 / 2.2); };   // per-channel stand-in for the world's aces()+gamma, for the fog colour
// two vertical quads crossing at 90 degrees, standing on y = 0 (a held cross plant)
function crossGeometry(s) {
  const h = s / 2, p = [-h, 0, 0, h, 0, 0, h, s, 0, -h, s, 0, 0, 0, -h, 0, 0, h, 0, s, h, 0, s, -h], uv = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); return g;
}

// held-item placement per style and class: [target height as a share of the screen, anchor NDC x, y, pitch, yaw, roll, mirrored sprite]
// (item sprites are drawn with the blade up-right at 45 deg: mirrored they point up-left, like the bloxd and Minecraft crops)
const ALT = {
  bloxd: { block: [0.42, 0.63, -0.76, 0.22, 0.5, 0, 0], stick: [0.2005, 0.454, -0.684, 0, 0, 0.35, 0, 0.6567], sword: [0.4151, 0.576, -0.415, 0, 0, -0.31, 1, 1.9554], tool: [0.3689, 0.425, -0.532, 0, 0, -0.44, 1, 0.4706], item: [0.3689, 0.425, -0.532, 0, 0, -0.44, 1, 0.4706], mesh: [0.3689, 0.425, -0.532, 0, 0, -0.44, 1, 0.4706] },
};
// bloxd item sprites (tools, swords, torch, other flat items): our own 16x16 icon plus a 1-texel dark outline, drawn as one big flat-facing pixel sprite,
// texels T% of the screen height, placed by the screen position of its centre: [T, x %, y %, roll (degrees, + = counter-clockwise)]. Measured on bloxd.io (L36.png):
// the sprite is far bigger than the screen corner it comes out of, the visible part of the sword spans x 71-97.6%, y 52.8-94.4% (values fitted by tools/hand-fit.mjs).
const SPR = { sword: [4.0, 85, 90, 15], tool: [5.0, 100, 90, 15], stick: [4.5, 100, 90, 30], item: [4.5, 100, 90, 15] };
const SPR_GAIN = 1.8, SPR_SAT = 1.25, SPR_DEPTH = 1.5, SIDE_COL = [0.004, 0.003, 0.003];   // bloxd fills are saturated and bright: boost the icon colours (sRGB) before lighting
const OUTLINE = [12, 9, 9], SPR_PX = 0.0075;
function iconPx16(b) {
  if (b >= 1000) return itemIconPixels(b);
  return /torch/.test(BLOCKS[b].id) ? torchPx() : null;   // other flat blocks keep the 3D mesh
}
// our own 16x16 torch icon (the block's side texture has no usable alpha): a brown stick under a two-tone flame
let torchCache = null;
function torchPx() {
  if (torchCache) return torchCache;
  const d = new Uint8ClampedArray(16 * 16 * 4), put = (x, y, r, g, b) => { const i = (y * 16 + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; };
  for (let y = 6; y < 15; y++) { put(7, y, 150, 100, 52); put(8, y, 112, 74, 36); }
  for (let y = 3; y < 6; y++) for (let x = 6; x < 10; x++) put(x, y, 255, 140, 36);
  for (let y = 2; y < 5; y++) { put(7, y, 255, 214, 84); put(8, y, 255, 214, 84); }
  put(7, 1, 255, 236, 140); put(8, 1, 255, 236, 140); put(6, 5, 230, 96, 26); put(9, 5, 230, 96, 26);
  return torchCache = { w: 16, h: 16, data: d };
}
function outlinedIcon(px) {
  const { w, h, data } = px, W = w + 2, H = h + 2, a = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 100;
  const o = new Uint8ClampedArray(W * H * 4); let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ix = x - 1, iy = y - 1, i = (y * W + x) * 4; let on = a(ix, iy);
    if (on) { const j = (iy * w + ix) * 4, l = 0.3 * data[j] + 0.59 * data[j + 1] + 0.11 * data[j + 2]; for (let k = 0; k < 3; k++) o[i + k] = Math.min(255, (l + (data[j + k] - l) * SPR_SAT) * SPR_GAIN); o[i + 3] = 255; }
    else if (a(ix - 1, iy - 1) || a(ix, iy - 1) || a(ix + 1, iy - 1) || a(ix - 1, iy) || a(ix + 1, iy) || a(ix - 1, iy + 1) || a(ix, iy + 1) || a(ix + 1, iy + 1)) { on = true; o[i] = OUTLINE[0]; o[i + 1] = OUTLINE[1]; o[i + 2] = OUTLINE[2]; o[i + 3] = 255; }
    if (on) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, c = new Uint8ClampedArray(bw * bh * 4);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const i = ((y + y0) * W + x + x0) * 4, j = (y * bw + x) * 4; c[j] = o[i]; c[j + 1] = o[i + 1]; c[j + 2] = o[i + 2]; c[j + 3] = o[i + 3]; }
  return { data: c, w: bw, h: bh };
}
export class ViewModel {
  constructor(atlasTex, layerColor) {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
    // default = a clear midday; light() overwrites all of these every frame
    this.hemi = new THREE.HemisphereLight(0xcfe0ff, 0x6b5a48, Math.PI); this.key = new THREE.DirectionalLight(0xfff0d8, Math.PI * 0.9); this.key.position.set(0.5, 1, 0.6);
    this.warm = new THREE.AmbientLight(0xffa060, 0); this.torchDir = new THREE.DirectionalLight(0xffa060, 0); this.torchDir.position.set(-0.3, 0.25, 0.9);
    this.scene.add(this.hemi, this.key, this.key.target, this.warm, this.torchDir, this.torchDir.target);
    this.fogObj = new THREE.FogExp2(0x8899aa, 0);   // only attached to the scene while there is mist (see light())
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.rig = new ArmRig(); this.arm = this.rig.pivot; this.root.add(this.arm); this.held = this.rig.held; this._altInit();
    this.layerColor = layerColor; this.atlas = atlasTex; this.swing = 0; this.bob = 0; this.cur = -1;
    // strike animation: ph runs 0 -> 1 over one strike (1 = rest); a click sets swing = 1, digging pins it at 0.6 (a chop loop)
    this.ph = 1; this._last = 0; this.xb = null; this.fireT = 9; this.reload = 1;
    this.toolMeshes = new Map(); this._res = [];   // cached tool/item meshes (shared material); per-block resources freed on switch
    // light probe state
    this.exposure = 1; this.lit = { sky: 1, key: 1, blk: 0 }; this.tgt = { sky: 1, key: 1, blk: 0 }; this.heldLight = 0;
    this._cols = new Array(9).fill(null); this._cc = [1e9, 1e9]; this._colT = 0; this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._f = 0; this._acc = 0; this._held = 0; this._skyCol = new Float32Array(5).fill(1);
  }

  // outlined big sprite for an item or block icon, cached per id (geometry only, shared material); null when there is no icon
  _bxSprite(b) {
    let m = this.bxSprites.get(b); if (m !== undefined) return m;
    const px = iconPx16(b); m = null;
    if (px) { const o = outlinedIcon(px); m = new THREE.Mesh(buildSpriteGeometry(o.data, o.w, o.h, SPR_PX, SPR_PX * SPR_DEPTH, false, SIDE_COL), this.rig.mat); m.frustumCulled = false; m.userData.o = o; }
    this.bxSprites.set(b, m); return m;
  }
  _altInit() {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('arm') : null;
    this.style = q === 'old' ? 'old' : 'bloxd';   // bloxd arm is the default; ?arm=old keeps the realistic hand
    this.alt = new THREE.Group(); this.altItem = new THREE.Group(); this.altItem.rotation.order = 'YXZ'; this.altMount = new THREE.Group();
    this.altItem.add(this.altMount); this.alt.add(this.altItem); this.scene.add(this.alt); this.alt.visible = false;
    this.ghosts = [new THREE.Group(), new THREE.Group()]; this._gMats = []; for (const g of this.ghosts) { g.visible = false; this.scene.add(g); }   // blur trail: 2 fading copies of the held mesh (shared geometry), rebuilt per held item
    this.altSprites = new Map(); this.bxSprites = new Map(); this.sp = null; this._altOn = false; this.swT = 9; this.ax = 0; this.ay = 0; this.aD = 0.5; this.noIcon = null; this.cls = 'empty';
    this._bb = new THREE.Box3(); this._bc = new THREE.Vector3(); this._tone = SKIN_HEX;
  }
  _altAttach(b) {
    const it = b >= 1000 ? ITEMS[b] : null, gun = it && (it.gun || (it.tool && it.tool.type === 'crossbow')), S = this.style;
    this._altOn = S !== 'old' && !gun; this._ghostOn = S === 'bloxd' && !!b; for (const g of this.ghosts) g.visible = false; this.alt.visible = this._altOn; this.arm.visible = !this._altOn; this.swT = 0; this.noIcon = null; this.sp = null;
    if (!this._altOn) return;
    this.altItem.visible = !!b; this.aD = 0.5;
    this.alt.rotation.set(0, 0, 0); this.alt.scale.set(1, 1, 1); for (const g of this.ghosts) g.visible = false; this.altItem.position.set(0, 0, 0); this.altItem.rotation.set(0, 0, 0); this.altItem.scale.set(1, 1, 1); this.altMount.position.set(0, 0, 0);
    if (!b) { this.cls = 'empty'; this.ax = 0; this.ay = 0; return; }
    let cls, spr = null;
    if (b < 1000) {
      cls = KIND[b] === 3 ? 'stick' : 'block';
      if (cls === 'stick') spr = this._bxSprite(b);
      if (!spr) while (this.held.children.length) this.altMount.add(this.held.children[0]);
    } else {
      const px = itemIconPixels(b), key = it ? it.key : String(b);
      if (px) { spr = this._bxSprite(b); cls = /sword|blade|kiem/.test(key + ' ' + (it && it.tool ? it.tool.type : '')) ? 'sword' : it && it.tool ? 'tool' : 'item'; }
      else { this.noIcon = key; while (this.held.children.length) this.altMount.add(this.held.children[0]); cls = 'mesh'; }   // no 16 px icon: fall back to the 3D mesh
    }
    this.cls = cls;
    if (spr) {   // bloxd sprite: texel size T % of H, the sprite centre at (cx, cy) % of the screen, rolled rd degrees (SPR); the rest is clipped by the screen edge
      const [T, cx, cy, rd] = SPR[cls], H = 2 * this.aD * 0.57735;
      this.altMount.add(spr); this.altMount.position.set(0, 0, 0); this.altItem.rotation.set(0, 0, rd * Math.PI / 180);
      const s = T / 100 * H / SPR_PX; this.altItem.scale.set(s, s, s); this.alt.scale.set(1, 1, 1);
      this.sp = { rd }; this.ax = cx / 50 - 1; this.ay = 1 - cy / 50;
      this._ghostBuild(); return;
    }
    const [th, cx, cy, rx, ry, rz, fl, sx = 1] = ALT[S][cls], hh = this.aD * 0.57735, bb = this._bb, c = this._bc;
    this.ax = cx; this.ay = cy;
    this.alt.position.set(0, 0, 0); this.alt.updateMatrixWorld(true);   // box3 reads the world matrices: start from a clean frame
    const fl0 = cls === "stick" ? this.flame : null; if (fl0) this.altMount.remove(fl0);   // the flame halo would inflate the box
    bb.setFromObject(this.altMount); bb.getCenter(c); this.altMount.position.copy(c).negate();   // the item's centre on the group origin
    this.altItem.rotation.set(rx, ry, rz); this.altItem.updateMatrixWorld(true); bb.setFromObject(this.altItem);
    const H = th * 2 * hh, s = H / (bb.max.y - bb.min.y); if (fl0) this.altMount.add(fl0); this.altItem.scale.set(fl ? -s : s, s, s); this.alt.scale.set(sx, 1, 1);
    this._ghostBuild();
  }
  // bloxd strike curve: 0 at rest, 1 (edge-on, slid left) at a third of the strike, held a moment, then back
  _swA(p) { return p <= 0 || p >= 1 ? 0 : smooth01(0, 0.33, p) * (1 - smooth01(0.45, 1, p)); }
  // blur trail for bloxd: two fading copies of the held mesh (geometry and textures shared), built when the held item changes
  _ghostBuild() {
    for (const m of this._gMats) m.dispose(); this._gMats.length = 0;
    const mk = (m, op) => { const c = m.clone(); c.transparent = true; c.opacity = op; c.depthWrite = false; this._gMats.push(c); return c; };
    for (let k = 0; k < 2; k++) {
      const G = this.ghosts[k], op = k ? 0.2 : 0.38; G.clear(); G.scale.copy(this.alt.scale);
      const gi = new THREE.Group(), gm = new THREE.Group(); gi.rotation.order = 'YXZ'; gi.add(gm); G.add(gi);
      gi.position.copy(this.altItem.position); gi.rotation.copy(this.altItem.rotation); gi.scale.copy(this.altItem.scale); gm.position.copy(this.altMount.position);
      for (const o of this.altMount.children) if (o.isMesh) {
        const c = new THREE.Mesh(o.geometry, Array.isArray(o.material) ? o.material.map(m => mk(m, op)) : mk(o.material, op));
        c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale); c.frustumCulled = false; gm.add(c);
      }
    }
  }
  // alt styles: place the group from the rest spot (NDC) plus swing, switch shift and walk bob. Writes numbers only.
  _altUpdate(moving) {
    const p = this.ph, D = this.aD, hh = D * 0.57735, hw = hh * this.cam.aspect;
    const amp = moving ? 0.006 : 0;
       // sprite: left edge fixed on screen, width in NDC follows the aspect
    // bloxd: the sprite turns edge-on within 0.1 s and slides left to x ~ 36% of the width, slightly down, then returns (0.3 s in all);
    // an item switch is one blurred frame 3% of the width to the left, then the rest pose
    const a = this._swA(p), sw = this.swT < 0.05 ? 1 : 0, bx = Math.sin(this.bob * 2) * amp, HP = Math.PI / 2;
    this.alt.position.set((this.ax + (-0.30 - this.ax) * a - 0.1 * sw) * hw, (this.ay + bx - 0.06 * a) * hh, -D); this.alt.rotation.y = HP * a;
    for (let k = 1; k <= 2; k++) {
      const G = this.ghosts[k - 1], ak = this._swA(p - 0.033 * k), d = a - ak, on = this._ghostOn && (sw || Math.abs(d) > 0.01);
      G.visible = on; if (!on) continue;
      G.position.set((this.ax + (-0.30 - this.ax) * ak - 0.1 * sw + 0.05 * k * sw) * hw, (this.ay + bx - 0.06 * ak) * hh, -D); G.rotation.y = HP * ak;
    }
    return;
  }
  setPose(kind) { this.rig.setPose(kind); }
  setGlove(hex, glow) { this.rig.setGlove(hex, glow); }
  _free() { for (const r of this._res) r.dispose(); this._res.length = 0; }
  // ?arm=old|bloxd (default bloxd): old = the realistic hand, bloxd = no arm, only the item at the bottom right. Guns and the crossbow always keep the old arm.
  setHeld(b) {
    if (b === this.cur) return;
    this.altMount.clear(); this._setHeldOld(b); this._altAttach(b);
  }
  setStyle(s) { this.style = s === 'old' ? 'old' : 'bloxd'; const b = this.cur; if (b < 0) return; this.cur = -2; this.setHeld(b); }
  _setHeldOld(b) {
    if (b === this.cur) return; this.cur = b; this.heldLight = b > 0 && b < 1000 ? LIGHT[b] : 0;
    this.held.clear(); this._free(); this.flame = null;
    if (!b) { this.rig.setPose('empty', true); return; }
    if (b >= 1000 && ITEMS[b] && ITEMS[b].gun) { this.xb = null; this.rig.setPose('gun', true); return; }   // M8: the gun and both hands are drawn by gun-view.js
    if (b >= 1000) {
      let m = this.toolMeshes.get(b); const it = ITEMS[b];
      if (it && it.tool && it.tool.type === 'crossbow') {   // Nỏ Tre: body, bolt and a string that is drawn and released
        const bal = it.key === 'steam_ballista', slot = bal ? 'xbSteam' : 'xbBamboo';   // Nỏ Hơi shares the draw/release pose and has its own meshes (arm.js buildBallistaGeometry)
        this.xb = this[slot] || null;
        if (!this.xb) {
          const X = bal ? buildBallistaGeometry() : buildCrossbowGeometry(), g = new THREE.Group(), body = new THREE.Mesh(X.body, this.rig.mat), bolt = new THREE.Mesh(X.bolt, this.rig.mat);
          const sg = X.string.clone(); sg.attributes.position.setUsage(THREE.DynamicDrawUsage); const str = new THREE.Mesh(sg, this.rig.mat);
          for (const o of [body, bolt, str]) { o.frustumCulled = false; g.add(o); }
          this.xb = this[slot] = { g, bolt, str, nz: XB.drawnZ };
        }
        this.reload = (it.ranged && it.ranged.reload) || 1; this.fireT = 9; this._xbPose(9);
        this.held.add(this.xb.g); this.rig.setPose('crossbow', true); return;
      }
      if (!m) {
        if (it && it.tool && !it.ranged) { m = new THREE.Mesh(buildToolGeometry(it.tool.type, it.tool.tier), this.rig.mat); }
        else {   // an item: its icon extruded ~2.5 px thick, held standing in the fingers at about the hand's width (coordinator: the ingot read as a flat white slab)
          const px = itemIconPixels(b), key = it ? it.key : String(b), metal = /ingot|nugget|gold|iron|copper|bronze|steel|thoi|xu|coin/.test(key);
          m = new THREE.Mesh(px ? buildSpriteGeometry(px.data, px.w, px.h, 0.0072, 0.02, metal) : buildItemGeometry(key), this.rig.mat);
          m.position.set(0, px ? 0.05 : 0.012, 0.0); m.rotation.x = px ? -0.5 : -Math.PI / 2 + 0.12; m.rotation.y = px ? 0.35 : 0; m.userData.item = true; }
        m.frustumCulled = false; this.toolMeshes.set(b, m);
      }
      this.held.add(m); this.rig.setPose(it && it.tool ? 'tool' : 'block', true); return;
    }
    const tex = L => { const t = new THREE.CanvasTexture(layerCanvas(L)); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; this._res.push(t); return t; };
    const mats = [0, 1, 2, 3, 4, 5].map(f => { const m = new THREE.MeshLambertMaterial({ map: tex(FACE_LAYER[b * 6 + f]), transparent: KIND[b] === 1, forceSinglePass: true, alphaTest: 0.5, side: KIND[b] === 1 ? THREE.DoubleSide : THREE.FrontSide }); this._res.push(m); return m; });
    const order = [mats[1], mats[0], mats[3], mats[2], mats[5], mats[4]];   // three's box face order: +x -x +y -y +z -z
    let geo, sz = [0.2, 0.2, 0.2], sc = BLOCK_EDGE / 0.2;
    if (KIND[b] === 1) { geo = crossGeometry(0.2); sz = [0.2, 0.2, 0.2]; sc = 1; }   // a crossed pair of quads, big enough to read in the hand
    else if (KIND[b] === 3) { sz = [0.07, 0.2, 0.07]; geo = new THREE.BoxGeometry(sz[0], sz[1], sz[2]); sc = BLOCK_EDGE / 0.2 * 1.3; }   // torch: a slim stick standing in the palm, not a cube
    else if (BOXES[b]) { const q = BOXES[b][0]; sz = [0.2 * (q[3] - q[0]) / 16, 0.2 * (q[4] - q[1]) / 16, 0.2 * (q[5] - q[2]) / 16]; geo = new THREE.BoxGeometry(sz[0], sz[1], sz[2]); }
    else geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    this._res.push(geo);
    const m = new THREE.Mesh(geo, KIND[b] === 1 ? mats[0] : order); m.frustumCulled = false;
    m.scale.setScalar(sc); m.position.set(0, KIND[b] === 1 ? 0.005 : sz[1] * sc * 0.5, 0);   // flat side up: the bottom face rests on the palm (the held anchor is the palm surface)
    if (KIND[b] === 3) m.position.y = sz[1] * sc * 0.22;   // torch: the fist holds the stick a third of the way up (held frame: +y = up the stick)
    this.held.add(m); this.rig.setPose(KIND[b] === 3 ? 'torch' : 'block', true);
    if (KIND[b] === 3) { const fl = this._flameGroup(); fl.position.set(0, m.position.y + sz[1] * sc * 0.5 + 0.012, 0); this.held.add(fl); this.flame = fl; } else this.flame = null;
  }
  // crossbow after a shot (t seconds, reload r): the string snaps forward and the bolt is gone, then the muzzle dips while the
  // string is drawn back to the nut, and a fresh bolt slides onto the rail. In place: no allocation.
  _xbPose(t) {
    const X = this.xb, a = t / this.reload, nz = XB.drawnZ + (XB.restZ - XB.drawnZ) * smooth01(0, 0.04, t) * (1 - smooth01(0.35, 0.75, a));
    if (Math.abs(nz - X.nz) > 1e-5) { X.nz = nz; poseCrossbowString(X.str.geometry, nz); }
    X.bolt.visible = a >= 0.8; X.bolt.position.z = (1 - smooth01(0.8, 0.95, a)) * 0.05;
    this.rig.dip = a < 1 ? Math.sin(Math.PI * smooth01(0.25, 0.95, a)) : 0;
  }
  // torch tip: an emissive ember core and a soft additive halo (no light source); flickers in update()
  _flameGroup() {
    if (this._flame) return this._flame;
    const g = new THREE.Group(), core = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.044, 0.034), new THREE.MeshBasicMaterial({ color: 0xff9a2e, fog: false })), tip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.02), new THREE.MeshBasicMaterial({ color: 0xffe9a0, fog: false }));
    tip.position.y = 0.03; core.frustumCulled = tip.frustumCulled = false;
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const c2 = cv.getContext('2d'), gr = c2.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, '#ffd890'); gr.addColorStop(0.4, '#ff9a40aa'); gr.addColorStop(1, '#ff600000'); c2.fillStyle = gr; c2.fillRect(0, 0, 32, 32);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true })); halo.position.y = 0.02; halo.scale.setScalar(0.16);
    this.flameLight = new THREE.PointLight(0xff9a4a, 0, 1.6, 1.4); this.flameLight.position.y = 0.05; g.add(this.flameLight);
    g.add(core, tip, halo); g.userData = { core, tip, halo }; this._flame = g; return g;
  }
  update(dt, moving, sprint) {
    this.bob += dt * (moving ? (sprint ? 11 : 8) : 1.5);
    const by = Math.sin(this.bob * 2) * (moving ? 0.012 : 0.003), bx = Math.cos(this.bob) * (moving ? 0.014 : 0.002);
    // a new strike when swing was raised since the last frame: a click (1) always restarts, a pinned dig (0.6) once the last one ended
    const kind = this.rig.kind, raw = this.swing;
    if (raw > this._last + 1e-6 && (raw >= 0.99 || this.ph >= 1)) { this.ph = 0; if (this.xb && kind === 'crossbow' && raw >= 0.99) this.fireT = 0; }
    this.ph = Math.min(1, this.ph + dt / (this._altOn ? 0.3 : kind === 'tool' ? 0.36 : kind === 'crossbow' ? 0.5 : 0.22));
    this.swing = Math.max(0, this.swing - dt * 4.5); this._last = this.swing;
    if (this.xb && kind === 'crossbow') { this.fireT += dt; this._xbPose(this.fireT); } else this.rig.dip = 0;
    this.swT += dt; if (this._altOn) this._altUpdate(moving); else this.rig.update(dt, 1 - this.ph, bx, by);
    if (this.flame) { const u = this.flame.userData, f = 1 + 0.14 * Math.sin(this.bob * 9.1) + 0.09 * Math.sin(this.bob * 15.7 + 1), w = 0.9 + 0.1 * f; u.core.scale.set(w, f, w); u.tip.scale.set(w, f * 1.1, w); u.halo.scale.setScalar(0.16 * f); u.halo.material.opacity = 0.75 + 0.25 * Math.sin(this.bob * 11.3); }
  }
  // block at a world cell from the cached 3x3 columns around the eye (no Map lookups or string keys in the hot loops); air when unknown
  _cell(x, y, z) {
    if (y < 0 || y >= CH) return 0;
    const cx = (x >> 4) - this._cc[0] + 1, cz = (z >> 4) - this._cc[1] + 1;
    if (cx < 0 || cx > 2 || cz < 0 || cz > 2) return 0;
    const c = this._cols[cz * 3 + cx]; return c ? c[idx(x & 15, y, z & 15)] : 0;
  }
  // Called once per frame before draw(): W = the world renderer (uniforms W.u, weather W.wx), world = ClientWorld, eye = [x,y,z],
  // camQ = the world camera's quaternion (the sun direction is rotated into the view model's camera space)
  light(dt, W, world, eye, camQ) {
    const U = W.u, ex = Math.floor(eye[0]), ey = Math.floor(eye[1]), ez = Math.floor(eye[2]);
    // 1. columns around the eye, refreshed when the player crosses a column border or every 2 s (columns are replaced when reloaded)
    this._colT -= dt;
    if ((ex >> 4) !== this._cc[0] || (ez >> 4) !== this._cc[1] || this._colT <= 0) {
      this._cc[0] = ex >> 4; this._cc[1] = ez >> 4; this._colT = 2;
      for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) this._cols[dz * 3 + dx] = world.cols.get((this._cc[0] + dx - 1) + ',' + (this._cc[1] + dz - 1)) || null;
    }
    const f = this._f = (this._f + 1) & 0xffff, t = this.tgt;
    // 2. sky exposure: one probe column per frame looks up for open sky (leaves and water dim it, solid blocks stop it)
    {
      const pr = SKY_PROBES[f % 5]; let l = 15;
      for (let y = ey + 1, top = Math.min(CH, ey + 40); y < top && l > 0; y++) { const b = this._cell(ex + pr[0], y, ez + pr[1]); if (b > 0) { if (OPAQUE[b]) l = 0; else if (LEAVES[b]) l -= 2; else if (KIND[b] === 2) l -= 2; } }
      this._skyCol[f % 5] = l / 15;
      let m = 0; for (let i = 0; i < 5; i++) m += this._skyCol[i]; t.sky = m / 5;
    }
    // 3. sun/moon blocked by a roof or a wall: a short ray toward the light (every 4th frame)
    if ((f & 3) === 0) {
      const kd = U.uKeyDir.value; let hit = 0;
      for (let s = 1; s <= 14 && !hit; s++) { const b = this._cell(Math.floor(eye[0] + kd.x * s), Math.floor(eye[1] + kd.y * s), Math.floor(eye[2] + kd.z * s)); if (b > 0 && OPAQUE[b]) hit = 1; }
      this._shade = hit;
    }
    t.key = (this._shade ? 0 : 1) * smooth01(0.25, 0.75, t.sky);
    // 4. block light: one horizontal slice of a 15^3 cube per frame, Manhattan falloff like the flood fill; the best value is committed per cycle
    {
      const dy = (f % 15) - 7;
      for (let dz = -7; dz <= 7; dz++) for (let dx = -7; dx <= 7; dx++) {
        const d = Math.abs(dx) + Math.abs(dy) + Math.abs(dz); if (d > 14) continue;
        const e = LIGHT[this._cell(ex + dx, ey + dy, ez + dz)]; if (e && e - d > this._acc) this._acc = e - d;
      }
      if (f % 15 === 14) { t.blk = Math.max(this._acc, this.heldLight) / 15; this._acc = 0; }
    }
    // 5. ease, then write the lights. three's lights have no 1/pi, the world shader does: intensity = pi x colour.
    const k = 1 - Math.exp(-dt * 6), L = this.lit; L.sky += (t.sky - L.sky) * k; L.key += (t.key - L.key) * k; L.blk += (t.blk - L.blk) * k;
    const sky = L.sky * L.sky, as = U.uAmbSky.value, ag = U.uAmbGround.value, kc = U.uKeyCol.value, kd = U.uKeyDir.value, PI = Math.PI;
    const wx = W.wx, mist = wx ? Math.min(1, 0.5 * wx.rain + 0.8 * wx.fog + 0.2 * wx.storm) : 0;
    const fl = 1 + 1.6 * (U.uCave ? U.uCave.value : 0); this.hemi.color.setRGB(as.x * sky + 0.05 * fl, as.y * sky + 0.055 * fl, as.z * sky + 0.07 * fl); this.hemi.groundColor.setRGB(ag.x * sky + 0.04 * fl, ag.y * sky + 0.045 * fl, ag.z * sky + 0.06 * fl);   // + a floor: a cave never goes pure black on the hand this.hemi.intensity = PI * 1.15;   // a little fill: the world has bounce and AO, the arm has neither
    this.key.color.setRGB(kc.x * L.key, kc.y * L.key, kc.z * L.key); this.key.intensity = PI;
    this._q.copy(camQ).invert(); this._v.copy(kd).applyQuaternion(this._q); if (this._altOn) this._v.set(0.3, 0.55, 0.8);   // alt styles: a fixed key light from the upper right front, so the top and the front read brighter than the left side
    this.key.position.copy(this._v);
    const tb = Math.pow(L.blk, 2.2) * 1.5;   // softer than the world's 2.4: the arm is 40 cm from the eye, a full-strength wash would clip
    this.warm.color.setRGB(TORCH[0] * tb, TORCH[1] * tb, TORCH[2] * tb); this.warm.intensity = PI * 0.55;
    this.torchDir.color.setRGB(TORCH[0] * tb, TORCH[1] * tb, TORCH[2] * tb); this.torchDir.intensity = PI * 0.45;
    // a held torch: the world shader lights the blocks around the player (uHeld) and a point light warms the hand
    this._held += ((this.heldLight > 0 ? 1 : 0) - this._held) * k; U.uHeld.value = this._held;
    if (this.flameLight) { this.flameLight.intensity = this.flame ? PI * 0.3 * (0.85 + 0.15 * Math.sin(this.bob * 11.3)) : 0; }
    // 6. same exposure as the composite pass: aces(c * uExposure * 1.35); three's ACES divides the exposure by 0.6
    this.exposure = 0.81 * U.uExposure.value;
    // The viewmodel scene has 20 fog-lit materials (main: 8). For each one of them three's refreshFogUniforms converts the fog colour
    // (Color.getRGB, sRGB transfer) and stores the density into a uniform on every material switch of a frame, and each of those stores
    // boxes a double: ~1.3 kB a frame (acc-idle gate 2 kB). On a clear day the density is exactly 0, so take the fog off the scene then.
    const hz = U.uHorizon.value, fg = this.fogObj; fg.density = 0.65 * Math.sqrt(mist);
    const fogOn = fg.density > 1e-4; if (fogOn !== !!this.scene.fog) this.scene.fog = fogOn ? fg : null;
    fg.color.setRGB(tone(hz.x * U.uExposure.value * 1.35), tone(hz.y * U.uExposure.value * 1.35), tone(hz.z * U.uExposure.value * 1.35));
  }
  draw(r, cam) {
    const aspect = cam.aspect;   // (the camera, not its aspect: a double passed to a call is boxed)
    if (this.cam.aspect !== aspect) { this.cam.aspect = aspect; this.cam.updateProjectionMatrix(); }   // only on a resize
    const tm = r.toneMapping, ex = r.toneMappingExposure; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = this.exposure;
    r.clearDepth(); r.render(this.scene, this.cam);
    r.toneMapping = tm; r.toneMappingExposure = ex;
  }
}

ViewModel.ALT = ALT; ViewModel.SPR = SPR;   // tuning handle for tools/hand-ref-gate.mjs

// --- third-person avatar (F5) and co-op players: see avatar.js (R-12) ---------------------------------------------------
export { Avatar } from './avatar.js?v=20261223a';
