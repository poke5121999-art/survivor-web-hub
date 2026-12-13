// Visual feedback: block selection outline, dig cracks, block-break particles (one instanced mesh, fixed pool),
// the first-person arm with the held block, and the third-person avatar (F5).
import * as THREE from '../../vendor/three.module.min.js?v=20261213b';
import { FACE_LAYER, KIND, BLOCKS, BOXES, OPAQUE, LEAVES, LIGHT } from '../shared/blocks.js?v=20261213b';
import { CW, CH, idx } from '../shared/worldgen.js?v=20261213b';
import { layerCanvas } from './hud.js?v=20261213b';
import { ArmRig, BLOCK_EDGE, XB, buildToolGeometry, buildItemGeometry, buildSpriteGeometry, buildCrossbowGeometry, poseCrossbowString } from './arm.js?v=20261213b';
import { itemIconPixels } from './survival.js?v=20261213b';
import { entLit } from './entlight.js?v=20261213b';
import { ITEMS } from '../shared/data/items.js?v=20261213b';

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
    // particles
    this.N = 600; this.parts = [];
    const pg = new THREE.BoxGeometry(1, 1, 1);
    this.pmesh = new THREE.InstancedMesh(pg, entLit(new THREE.MeshLambertMaterial({ vertexColors: false })), this.N);
    this.pmesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.pmesh.count = 0; this.pmesh.frustumCulled = false;
    this.pmesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 3), 3);
    scene.add(this.pmesh);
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
  burst(x, y, z, b, n = 26) {
    n = Math.round(n * this.quality);
    const base = this.layerColor[FACE_LAYER[b * 6 + 2]] || [0.5, 0.5, 0.5], top = this.layerColor[FACE_LAYER[b * 6 + 3]] || base;
    for (let i = 0; i < n; i++) {
      if (this.parts.length >= this.N) this.parts.shift();
      const c = Math.random() < 0.5 ? base : top, k = 0.75 + Math.random() * 0.4;
      this.parts.push({ p: [x + 0.2 + Math.random() * 0.6, y + 0.2 + Math.random() * 0.6, z + 0.2 + Math.random() * 0.6], v: [(Math.random() - 0.5) * 4, Math.random() * 4 + 1, (Math.random() - 0.5) * 4], life: 0.6 + Math.random() * 0.5, s: 0.07 + Math.random() * 0.08, c: [c[0] * k, c[1] * k, c[2] * k], r: Math.random() * 6 });
    }
  }
  update(dt, world) {
    let n = 0;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; p.life -= dt; if (p.life <= 0) { this.parts.splice(i, 1); continue; }
      p.v[1] -= 18 * dt;
      for (let k = 0; k < 3; k++) p.p[k] += p.v[k] * dt;
      const b = world.get(Math.floor(p.p[0]), Math.floor(p.p[1]), Math.floor(p.p[2]));
      if (b > 0 && KIND[b] !== 1 && KIND[b] !== 2) { p.p[1] = Math.floor(p.p[1]) + 1; p.v[1] *= -0.25; p.v[0] *= 0.6; p.v[2] *= 0.6; }
    }
    for (const p of this.parts) {
      const sc = p.s * Math.min(1, p.life * 3);
      this.q.setFromAxisAngle(this.v.set(0.3, 1, 0.2).normalize(), p.r += dt * 4);
      this.m4.compose(this.v.set(p.p[0], p.p[1], p.p[2]), this.q, this.s.set(sc, sc, sc));
      this.pmesh.setMatrixAt(n, this.m4); this.pmesh.instanceColor.setXYZ(n, Math.pow(p.c[0], 1 / 2.2), Math.pow(p.c[1], 1 / 2.2), Math.pow(p.c[2], 1 / 2.2)); n++;
    }
    this.pmesh.count = n; this.pmesh.instanceMatrix.needsUpdate = true; this.pmesh.instanceColor.needsUpdate = true;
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
    if (b >= 1000) {
      let m = this.toolMeshes.get(b); const it = ITEMS[b];
      if (it && it.tool && it.tool.type === 'crossbow') {   // Nỏ Tre: body, bolt and a string that is drawn and released
        if (!this.xb) {
          const X = buildCrossbowGeometry(), g = new THREE.Group(), body = new THREE.Mesh(X.body, this.rig.mat), bolt = new THREE.Mesh(X.bolt, this.rig.mat);
          const sg = X.string.clone(); sg.attributes.position.setUsage(THREE.DynamicDrawUsage); const str = new THREE.Mesh(sg, this.rig.mat);
          for (const o of [body, bolt, str]) { o.frustumCulled = false; g.add(o); }
          this.xb = { g, bolt, str, nz: XB.drawnZ };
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
    const mats = [0, 1, 2, 3, 4, 5].map(f => { const m = new THREE.MeshLambertMaterial({ map: tex(FACE_LAYER[b * 6 + f]), transparent: KIND[b] === 1, alphaTest: 0.5, side: KIND[b] === 1 ? THREE.DoubleSide : THREE.FrontSide }); this._res.push(m); return m; });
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
  draw(r, aspect) {
    this.cam.aspect = aspect; this.cam.updateProjectionMatrix();
    const tm = r.toneMapping, ex = r.toneMappingExposure; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = this.exposure;
    r.clearDepth(); r.render(this.scene, this.cam);
    r.toneMapping = tm; r.toneMappingExposure = ex;
  }
}

// --- third-person avatar: voxel humanoid "Thợ Thức" with a lacquer-red sash and indigo tunic -------------------
export class Avatar {
  constructor() {
    this.root = new THREE.Group();
    const M = c => entLit(new THREE.MeshLambertMaterial({ color: c }));
    const skin = M(0xc98e6a), tunic = M(0x2b3f73), sash = M(0xb8322a), pants = M(0x3a2a1e), hair = M(0x1b1410), gold = M(0xc9a24a), boot = M(0x2a1c14);
    const box = (w, h, d, m, x, y, z, parent = this.root) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); parent.add(b); return b; };
    const pivot = (x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); this.root.add(g); return g; };
    box(0.5, 0.62, 0.28, tunic, 0, 1.05, 0); box(0.52, 0.09, 0.3, sash, 0, 0.86, 0); box(0.1, 0.1, 0.31, gold, 0.12, 0.86, 0);
    const head = pivot(0, 1.36, 0); box(0.42, 0.42, 0.42, skin, 0, 0.21, 0, head); box(0.44, 0.14, 0.44, hair, 0, 0.38, 0, head); box(0.08, 0.06, 0.02, hair, -0.1, 0.24, 0.21, head); box(0.08, 0.06, 0.02, hair, 0.1, 0.24, 0.21, head);
    box(0.06, 0.05, 0.02, M(0xffffff), -0.1, 0.18, 0.215, head); box(0.06, 0.05, 0.02, M(0xffffff), 0.1, 0.18, 0.215, head);
    this.head = head;
    this.armL = pivot(-0.33, 1.32, 0); box(0.16, 0.6, 0.18, tunic, 0, -0.26, 0, this.armL); box(0.15, 0.12, 0.16, skin, 0, -0.6, 0, this.armL);
    this.armR = pivot(0.33, 1.32, 0); box(0.16, 0.6, 0.18, tunic, 0, -0.26, 0, this.armR); box(0.15, 0.12, 0.16, skin, 0, -0.6, 0, this.armR);
    this.legL = pivot(-0.12, 0.78, 0); box(0.2, 0.62, 0.22, pants, 0, -0.32, 0, this.legL); box(0.21, 0.16, 0.26, boot, 0, -0.7, 0.02, this.legL);
    this.legR = pivot(0.12, 0.78, 0); box(0.2, 0.62, 0.22, pants, 0, -0.32, 0, this.legR); box(0.21, 0.16, 0.26, boot, 0, -0.7, 0.02, this.legR);
    this.t = 0; this.heldKind = 'empty'; this.ph = 1; this._last = 0;   // heldKind is set by the Dresser (gear-visual.js)
  }
  // swing: the local player's vm.swing (1 on a click, pinned at 0.6 while digging); 0 for remote players (not sent)
  update(dt, pos, yaw, pitch, speed, swing) {
    this.t += dt * (2 + speed * 1.6);
    this.root.position.set(pos[0], pos[1], pos[2]); this.root.rotation.y = -yaw + Math.PI / 2;
    const a = Math.sin(this.t * 2) * Math.min(1, speed / 4) * 0.8, k = this.heldKind;
    if (swing > this._last + 1e-6 && (swing >= 0.99 || this.ph >= 1)) this.ph = 0;
    this._last = Math.max(0, swing - dt * 4.5);
    this.ph = Math.min(1, this.ph + dt / (k === 'tool' ? 0.36 : k === 'crossbow' ? 0.4 : 0.24));
    const u = this.ph, sm = smooth01;
    this.legL.rotation.x = a; this.legR.rotation.x = -a; this.armL.rotation.set(-a * 0.8, 0, 0); this.armR.rotation.set(a * 0.8, 0, 0);
    if (k === 'crossbow') {   // aimed: both arms up along the look direction, the left hand under the stock, a kick on each shot
      const kick = u < 1 ? sm(0, 0.08, u) * (1 - sm(0.08, 1, u)) : 0, aimX = -Math.PI / 2 - pitch * 0.9;
      this.armR.rotation.set(aimX + a * 0.1 - kick * 0.35, 0, -0.12); this.armL.rotation.set(aimX + 0.3, 0, 0.62);
    } else if (k === 'tool') {   // a slash: lift high, cut down and across the body, follow through
      const lift = sm(0, 0.2, u) * (1 - sm(0.2, 0.36, u)), cut = sm(0.18, 0.42, u) * (1 - sm(0.5, 1, u));
      this.armR.rotation.set(a * 0.8 - 0.35 - 2.3 * lift - 0.9 * cut, 0.15 * lift - 0.4 * cut, 0.35 * lift - 0.55 * cut);
    } else if (u < 1) this.armR.rotation.x -= Math.sin(u * Math.PI) * 1.4;   // a punch / place
    this.head.rotation.x = -pitch * 0.8;
  }
}
