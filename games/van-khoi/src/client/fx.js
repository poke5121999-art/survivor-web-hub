// Visual feedback: block selection outline, dig cracks, block-break particles (one instanced mesh, fixed pool),
// the first-person arm with the held block, and the third-person avatar (F5).
import * as THREE from '../../vendor/three.module.min.js?v=20261212e';
import { FACE_LAYER, KIND, BLOCKS, BOXES } from '../shared/blocks.js?v=20261212e';
import { layerCanvas } from './hud.js?v=20261212e';
import { ArmRig, buildToolGeometry, buildItemGeometry } from './arm.js?v=20261212e';
import { ITEMS } from '../shared/data/items.js?v=20261212e';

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
    this.pmesh = new THREE.InstancedMesh(pg, new THREE.MeshLambertMaterial({ vertexColors: false }), this.N);
    this.pmesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.pmesh.count = 0; this.pmesh.frustumCulled = false;
    this.pmesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 3), 3);
    scene.add(this.pmesh);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.2); scene.add(this.hemi);
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.c = new THREE.Color();
    this.quality = 1;
  }
  select(hit) {
    if (!hit) { this.outline.visible = false; return; }
    this.outline.visible = true; this.outline.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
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
export class ViewModel {
  constructor(atlasTex, layerColor) {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
    this.scene.add(new THREE.HemisphereLight(0xfff2dd, 0x3a2a20, 2.2)); const d = new THREE.DirectionalLight(0xffffff, 1.4); d.position.set(1, 2, 1); this.scene.add(d);
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.rig = new ArmRig(); this.arm = this.rig.pivot; this.root.add(this.arm); this.held = this.rig.held;
    this.layerColor = layerColor; this.atlas = atlasTex; this.swing = 0; this.bob = 0; this.cur = -1;
    this.toolMeshes = new Map(); this._res = [];   // cached tool/item meshes (shared material); per-block resources freed on switch
  }
  setPose(kind) { this.rig.setPose(kind); }
  setGlove(hex, glow) { this.rig.setGlove(hex, glow); }
  _free() { for (const r of this._res) r.dispose(); this._res.length = 0; }
  setHeld(b) {
    if (b === this.cur) return; this.cur = b;
    this.held.clear(); this._free();
    if (!b) { this.rig.setPose('empty', true); return; }
    if (b >= 1000) {
      let m = this.toolMeshes.get(b); const it = ITEMS[b];
      if (!m) {
        if (it && it.tool) { m = new THREE.Mesh(buildToolGeometry(it.tool.type, it.tool.tier), this.rig.mat); m.scale.setScalar(0.82); }
        else { m = new THREE.Mesh(buildItemGeometry(it ? it.key : String(b)), this.rig.mat); m.position.set(0, 0.06, 0.0); m.rotation.x = -Math.PI / 2 + 0.5; m.userData.item = true; }
        m.frustumCulled = false; this.toolMeshes.set(b, m);
      }
      this.held.add(m); this.rig.setPose(it && it.tool ? 'tool' : 'block', true); return;
    }
    const tex = L => { const t = new THREE.CanvasTexture(layerCanvas(L)); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; this._res.push(t); return t; };
    const mats = [0, 1, 2, 3, 4, 5].map(f => { const m = new THREE.MeshLambertMaterial({ map: tex(FACE_LAYER[b * 6 + f]), transparent: KIND[b] === 1, alphaTest: 0.5, side: KIND[b] === 1 ? THREE.DoubleSide : THREE.FrontSide }); this._res.push(m); return m; });
    const order = [mats[1], mats[0], mats[3], mats[2], mats[5], mats[4]];   // three's box face order: +x -x +y -y +z -z
    let geo, sz = [0.2, 0.2, 0.2];
    if (KIND[b] === 1) { geo = new THREE.PlaneGeometry(0.26, 0.26); sz = [0.26, 0.26, 0.01]; }
    else if (BOXES[b]) { const q = BOXES[b][0]; sz = [0.2 * (q[3] - q[0]) / 16, 0.2 * (q[4] - q[1]) / 16, 0.2 * (q[5] - q[2]) / 16]; geo = new THREE.BoxGeometry(sz[0], sz[1], sz[2]); }
    else geo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
    this._res.push(geo);
    const m = new THREE.Mesh(geo, KIND[b] === 1 ? mats[0] : order); m.frustumCulled = false;
    m.scale.setScalar(0.6); m.position.set(0, sz[1] * 0.3, sz[2] * 0.3);   // bottom-front edge sits at the held anchor, in the curled fingers
    this.held.add(m); this.rig.setPose('block', true);
  }
  update(dt, moving, sprint) {
    this.bob += dt * (moving ? (sprint ? 11 : 8) : 1.5);
    const by = Math.sin(this.bob * 2) * (moving ? 0.012 : 0.003), bx = Math.cos(this.bob) * (moving ? 0.014 : 0.002);
    this.swing = Math.max(0, this.swing - dt * 4.5);
    this.rig.update(dt, this.swing, bx, by);
  }
  draw(r, aspect) { this.cam.aspect = aspect; this.cam.updateProjectionMatrix(); r.clearDepth(); r.render(this.scene, this.cam); }
}

// --- third-person avatar: voxel humanoid "Thợ Thức" with a lacquer-red sash and indigo tunic -------------------
export class Avatar {
  constructor() {
    this.root = new THREE.Group();
    const M = c => new THREE.MeshLambertMaterial({ color: c });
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
    this.t = 0;
  }
  update(dt, pos, yaw, pitch, speed, swing) {
    this.t += dt * (2 + speed * 1.6);
    this.root.position.set(pos[0], pos[1], pos[2]); this.root.rotation.y = -yaw + Math.PI / 2;
    const a = Math.sin(this.t * 2) * Math.min(1, speed / 4) * 0.8;
    this.legL.rotation.x = a; this.legR.rotation.x = -a; this.armL.rotation.x = -a * 0.8; this.armR.rotation.x = a * 0.8 - Math.sin(Math.min(1, swing) * Math.PI) * 1.4;
    this.head.rotation.x = -pitch * 0.8;
  }
}
