// Visual feedback: block selection outline, dig cracks, block-break particles (one instanced mesh, fixed pool),
// the first-person arm with the held block, and the third-person avatar (F5).
import * as THREE from '../../vendor/three.module.min.js?v=20261214c';
import { FACE_LAYER, KIND, BLOCKS, BOXES, OPAQUE, LEAVES, LIGHT } from '../shared/blocks.js?v=20261214c';
import { CW, CH, idx } from '../shared/worldgen.js?v=20261214c';
import { layerCanvas } from './hud.js?v=20261214c';
import { ArmRig, BLOCK_EDGE, XB, buildToolGeometry, buildItemGeometry, buildSpriteGeometry, buildCrossbowGeometry, buildBallistaGeometry, poseCrossbowString } from './arm.js?v=20261214c';
import { itemIconPixels } from './survival.js?v=20261214c';
import { entLit } from './entlight.js?v=20261214c';
import { ITEMS } from '../shared/data/items.js?v=20261214c';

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
export class ViewModel {
  constructor(atlasTex, layerColor) {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
    // default = a clear midday; light() overwrites all of these every frame
    this.hemi = new THREE.HemisphereLight(0xcfe0ff, 0x6b5a48, Math.PI); this.key = new THREE.DirectionalLight(0xfff0d8, Math.PI * 0.9); this.key.position.set(0.5, 1, 0.6);
    this.warm = new THREE.AmbientLight(0xffa060, 0); this.torchDir = new THREE.DirectionalLight(0xffa060, 0); this.torchDir.position.set(-0.3, 0.25, 0.9);
    this.scene.add(this.hemi, this.key, this.key.target, this.warm, this.torchDir, this.torchDir.target);
    this.scene.fog = new THREE.FogExp2(0x8899aa, 0);
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.rig = new ArmRig(); this.arm = this.rig.pivot; this.root.add(this.arm); this.held = this.rig.held;
    this.layerColor = layerColor; this.atlas = atlasTex; this.swing = 0; this.bob = 0; this.cur = -1;
    // strike animation: ph runs 0 -> 1 over one strike (1 = rest); a click sets swing = 1, digging pins it at 0.6 (a chop loop)
    this.ph = 1; this._last = 0; this.xb = null; this.fireT = 9; this.reload = 1;
    this.toolMeshes = new Map(); this._res = [];   // cached tool/item meshes (shared material); per-block resources freed on switch
    // light probe state
    this.exposure = 1; this.lit = { sky: 1, key: 1, blk: 0 }; this.tgt = { sky: 1, key: 1, blk: 0 }; this.heldLight = 0;
    this._cols = new Array(9).fill(null); this._cc = [1e9, 1e9]; this._colT = 0; this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._f = 0; this._acc = 0; this._held = 0; this._skyCol = new Float32Array(5).fill(1);
  }
  setPose(kind) { this.rig.setPose(kind); }
  setGlove(hex, glow) { this.rig.setGlove(hex, glow); }
  _free() { for (const r of this._res) r.dispose(); this._res.length = 0; }
  setHeld(b) {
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
    this.ph = Math.min(1, this.ph + dt / (kind === 'tool' ? 0.36 : kind === 'crossbow' ? 0.5 : 0.22));
    this.swing = Math.max(0, this.swing - dt * 4.5); this._last = this.swing;
    if (this.xb && kind === 'crossbow') { this.fireT += dt; this._xbPose(this.fireT); } else this.rig.dip = 0;
    this.rig.update(dt, 1 - this.ph, bx, by);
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
    this._q.copy(camQ).invert(); this._v.copy(kd).applyQuaternion(this._q); this.key.position.copy(this._v);
    const tb = Math.pow(L.blk, 2.2) * 1.5;   // softer than the world's 2.4: the arm is 40 cm from the eye, a full-strength wash would clip
    this.warm.color.setRGB(TORCH[0] * tb, TORCH[1] * tb, TORCH[2] * tb); this.warm.intensity = PI * 0.55;
    this.torchDir.color.setRGB(TORCH[0] * tb, TORCH[1] * tb, TORCH[2] * tb); this.torchDir.intensity = PI * 0.45;
    // a held torch: the world shader lights the blocks around the player (uHeld) and a point light warms the hand
    this._held += ((this.heldLight > 0 ? 1 : 0) - this._held) * k; U.uHeld.value = this._held;
    if (this.flameLight) { this.flameLight.intensity = this.flame ? PI * 0.3 * (0.85 + 0.15 * Math.sin(this.bob * 11.3)) : 0; }
    // 6. same exposure as the composite pass: aces(c * uExposure * 1.35); three's ACES divides the exposure by 0.6
    this.exposure = 0.81 * U.uExposure.value;
    const hz = U.uHorizon.value, fg = this.scene.fog; fg.density = 0.65 * Math.sqrt(mist);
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

// --- third-person avatar (F5) and co-op players: see avatar.js (R-12) ---------------------------------------------------
export { Avatar } from './avatar.js?v=20261214c';
