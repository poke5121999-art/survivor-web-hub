// Place / break feel (Addendum 19 point 4, docs/design/FEEDBACK.md §3.1): a placement ghost, a placement thunk with a
// small squash of the new block and a dust puff, chips flying from the struck face in the block's colours while
// mining, pitch rising towards the break, a crisp break with chunks that bounce and fade, a micro hit-stop on hard
// blocks. Everything is looked up in shared/data/feedback.js by family; sounds come from client/feel-audio.js.
// One instanced mesh holds every chip, chunk, dust puff and spark (fixed pool, typed arrays: nothing per frame).
import * as THREE from '../../vendor/three.module.min.js?v=20261212h';
import { FACE_LAYER, KIND, SOLID } from '../shared/blocks.js?v=20261212h';
import { FAMILIES, familyOf, ACTIONS, HARD_W, SOUNDS } from '../shared/data/feedback.js?v=20261212h';
import { playRecipe } from './feel-audio.js?v=20261212h';
import { layerCanvas } from './hud.js?v=20261212h';

const N = 420;   // particles alive at most (FEEDBACK §1.6 budget: 600 for every effect together)
export class Feel {
  constructor(scene, layerColor, audio, settings) {
    this.layerColor = layerColor; this.audio = audio; this.settings = settings; this.voices = [];
    const g = new THREE.BoxGeometry(1, 1, 1);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ color: 0xffffff }), N);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); scene.add(this.mesh);
    // particle state: position, velocity, life, max life, size, gravity, bounce, colour, spin
    this.p = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.life = new Float32Array(N); this.max = new Float32Array(N);
    this.size = new Float32Array(N); this.grav = new Float32Array(N); this.bounce = new Float32Array(N); this.col = new Float32Array(N * 3); this.spin = new Float32Array(N);
    this.next = 0;
    // placement ghost: translucent cube + edges
    const gm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, depthWrite: false });
    this.ghost = new THREE.Mesh(new THREE.BoxGeometry(1.002, 1.002, 1.002), gm);
    this.ghostEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }));
    this.ghost.add(this.ghostEdge); this.ghost.visible = false; scene.add(this.ghost); this.ghostT = 0;
    // squash: a coloured cube over the new block for 120 ms (soft families squash more)
    this.sq = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff })); this.sq.visible = false; scene.add(this.sq); this.sqT = 0;
    this.sqMats = new Map();   // block id → the 6 textured face materials (built once per block kind, on its first placement)
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.vp = new THREE.Vector3(); this.vs = new THREE.Vector3();
    this.hitStop = 0; this.crackStage = -1; this.stats = { spawned: 0, alive: 0 };
  }
  get quality() { return this.settings.preset === 'low' ? 0.6 : 1; }
  colorOf(b, face = 2) { return this.layerColor[FACE_LAYER[b * 6 + face]] || this.layerColor[FACE_LAYER[b * 6]] || [0.5, 0.5, 0.5]; }
  sound(b, slot, opt = {}) {
    const ctx = this.audio.ctx; if (!ctx) return;
    const F = FAMILIES[familyOf(b)]; playRecipe(ctx, this.audio.master, F[slot], { ...opt, gain: (opt.gain ?? 1) * Math.pow(10, (F.trim || 0) / 20) }, this.voices);
  }
  // one particle
  spawn(x, y, z, vx, vy, vz, life, size, grav, bounce, c, k = 1) {
    const i = this.next; this.next = (this.next + 1) % N;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.life[i] = this.max[i] = life; this.size[i] = size; this.grav[i] = grav; this.bounce[i] = bounce; this.spin[i] = Math.random() * 6;
    this.col[i * 3] = Math.min(1, c[0] * k); this.col[i * 3 + 1] = Math.min(1, c[1] * k); this.col[i * 3 + 2] = Math.min(1, c[2] * k); this.stats.spawned++;
  }
  // any registered non-block action: its sound (at pos, attenuated by distance from the camera), a burst at pos
  event(id, pos = null, opt = {}) {
    const ctx = this.audio.ctx, A = ACTIONS[id]; if (!A) return null;
    let dist = 0; if (pos && this.cam) dist = Math.hypot(pos[0] - this.cam.x, pos[1] - this.cam.y, pos[2] - this.cam.z);
    if (ctx && SOUNDS[id]) playRecipe(ctx, this.audio.master, SOUNDS[id], { dist, prio: opt.prio || 2, pitch: opt.pitch }, this.voices);
    if (pos && (id === 'mob.hit' || id === 'mob.hit.crit')) for (let i = 0; i < (id === 'mob.hit.crit' ? 9 : 5); i++) this.spawn(pos[0], pos[1] + 0.6, pos[2], (Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4, 0.3, 0.05, 8, 0.2, id === 'mob.hit.crit' ? [1, 0.85, 0.3] : [1, 0.95, 0.85], 1.5);
    if (pos && id === 'mob.kill') for (let i = 0; i < 12; i++) this.spawn(pos[0] + (Math.random() - 0.5) * 0.8, pos[1] + Math.random() * 0.9, pos[2] + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.2, 0.8 + Math.random(), (Math.random() - 0.5) * 1.2, 0.7, 0.16, 0.4, 0, [0.85, 0.85, 0.85], 1);
    if (A.camera && A.camera.hitStop && !this.settings.reduceMotion) this.hitStop = A.camera.hitStop;
    return A;
  }
  // ---- actions ---------------------------------------------------------------------------------------------------
  // 'block.place'
  place(x, y, z, b) {
    const F = FAMILIES[familyOf(b)], n = Math.round(F.placeDust * this.quality), c = this.colorOf(b, 3);
    this.sound(b, 'place', { prio: 2 }); this.ghostHold = 0.35;   // the ghost steps aside while the new block lands
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; this.spawn(x + 0.5 + Math.cos(a) * 0.55, y + 0.05, z + 0.5 + Math.sin(a) * 0.55, Math.cos(a) * 1.1, 0.5 + Math.random() * 0.4, Math.sin(a) * 1.1, 0.4, 0.09 + Math.random() * 0.05, 0.2, 0, c, 1.15); }
    if (F.squash > 0 && KIND[b] === 0 && SOLID[b]) {   // the new block, textured like the world's, squashes and springs back over it
      let mats = this.sqMats.get(b);
      if (!mats) { const tex = L => { const t = new THREE.CanvasTexture(layerCanvas(L)); t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; return t; };
        const m6 = [0, 1, 2, 3, 4, 5].map(f => new THREE.MeshLambertMaterial({ map: tex(FACE_LAYER[b * 6 + f]) })); mats = [m6[1], m6[0], m6[3], m6[2], m6[5], m6[4]]; this.sqMats.set(b, mats); }
      this.sq.material = mats; this.sq.position.set(x + 0.5, y + 0.5, z + 0.5); this.sqAmt = F.squash * 1.5; this.sqT = 0.12; this.sq.visible = true;
    }
    return ACTIONS['block.place'];
  }
  // 'block.mine.hit': one dig tick at progress frac (0..1), on the struck face (nx, ny, nz)
  hit(h, frac) {
    const F = FAMILIES[familyOf(h.b)], P = F.hitParts, c = this.colorOf(h.b, h.ny > 0 ? 3 : 2), spark = P.shape === 'spark';
    this.sound(h.b, 'hit', { pitch: 0.92 + 0.33 * Math.min(1, frac), prio: 1 });   // rises towards the break (GF: you hear it is about to go)
    const n = Math.max(1, Math.round(P.n * this.quality)), cx = h.x + 0.5 + h.nx * 0.52, cy = h.y + 0.5 + h.ny * 0.52, cz = h.z + 0.5 + h.nz * 0.52;
    for (let i = 0; i < n; i++) {
      const ox = h.nx ? 0 : (Math.random() - 0.5) * 0.7, oy = h.ny ? 0 : (Math.random() - 0.5) * 0.7, oz = h.nz ? 0 : (Math.random() - 0.5) * 0.7, s = P.v * (0.6 + Math.random() * 0.6);
      this.spawn(cx + ox, cy + oy, cz + oz, h.nx * s + (Math.random() - 0.5) * s * 0.6, h.ny * s + Math.random() * s * 0.5 + 0.8, h.nz * s + (Math.random() - 0.5) * s * 0.6,
        P.life * (0.7 + Math.random() * 0.5), spark ? 0.04 : 0.07 + Math.random() * 0.06, 18 * P.grav, 0.3, spark ? [1, 0.62, 0.22] : c, spark ? 1.6 : 0.85 + Math.random() * 0.3);
    }
    const stage = Math.min(4, Math.floor(frac * 5)); if (stage !== this.crackStage) { this.crackStage = stage; }
    return ACTIONS['block.mine.hit'];
  }
  // 'block.break' / 'block.break.hard'
  breakBlock(x, y, z, b, toward = null) {
    const fam = familyOf(b), F = FAMILIES[fam], P = F.breakParts, hard = F.w >= HARD_W;
    this.sound(b, 'break', { prio: 3 }); this.crackStage = -1;
    const n = Math.round(P.n * this.quality), side = this.colorOf(b, 2), top = this.colorOf(b, 3);
    for (let i = 0; i < n; i++) {   // chunks: bounce once or twice, then fade
      const c = Math.random() < 0.5 ? side : top, a = Math.random() * 6.28, s = P.v * (0.5 + Math.random() * 0.6), tx = toward ? -toward[0] * 0.8 : 0, tz = toward ? -toward[2] * 0.8 : 0;
      this.spawn(x + 0.2 + Math.random() * 0.6, y + 0.2 + Math.random() * 0.6, z + 0.2 + Math.random() * 0.6, Math.cos(a) * s + tx, 1.5 + Math.random() * s, Math.sin(a) * s + tz,
        P.life * (0.7 + Math.random() * 0.6), 0.08 + Math.random() * 0.1, 18, P.bounce, c, 0.8 + Math.random() * 0.35);
    }
    for (let i = 0; i < Math.round((P.dust || 0) * this.quality); i++) this.spawn(x + 0.5 + (Math.random() - 0.5) * 0.6, y + 0.3, z + 0.5 + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.8, 0.6 + Math.random() * 0.5, (Math.random() - 0.5) * 0.8, 0.8, 0.22 + Math.random() * 0.1, 0.3, 0, side, 1.25);
    for (let i = 0; i < (P.sparks || 0); i++) this.spawn(x + 0.5, y + 0.5, z + 0.5, (Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 6, 0.35, 0.035, 10, 0.2, [1, 0.6, 0.2], 1.6);
    for (let i = 0; i < (P.sparkle || 0); i++) this.spawn(x + 0.5, y + 0.6, z + 0.5, (Math.random() - 0.5) * 1.2, 1 + Math.random(), (Math.random() - 0.5) * 1.2, 1, 0.05, 2, 0, [1, 0.95, 0.6], 1.8);
    const act = ACTIONS[hard ? 'block.break.hard' : 'block.break'];
    if (act.camera.hitStop && !this.settings.reduceMotion) this.hitStop = act.camera.hitStop;
    return act;
  }
  // 'block.place.preview': ghost at the cell a right click would fill (null hides it); ok=false paints it red
  preview(cell, ok) {
    if (!cell || this.ghostHold > 0) { this.ghost.visible = false; return; }
    this.ghost.visible = true; this.ghost.position.set(cell[0] + 0.5, cell[1] + 0.5, cell[2] + 0.5);
    const c = ok ? 0xffffff : 0xff5a4a; this.ghost.material.color.setHex(c); this.ghostEdge.material.color.setHex(ok ? 0xfff2c0 : 0xff5a4a);
  }
  // ---- per frame -------------------------------------------------------------------------------------------------
  update(dt, world, cam) {
    if (cam) this.cam = cam;
    if (this.hitStop > 0) { this.hitStop -= dt; dt *= 0.05; }   // micro hit-stop: the debris hangs for ~45 ms
    this.ghostT += dt; if (this.ghostHold > 0) this.ghostHold -= dt; if (this.ghost.visible) { const a = 0.05 + 0.03 * Math.sin(this.ghostT * 6.28); this.ghost.material.opacity = a; this.ghostEdge.material.opacity = 0.32 + a * 2; }
    if (this.sq.visible) {   // squash: down then a small overshoot back (soft families squash more)
      this.sqT -= dt; const t = 1 - Math.max(0, this.sqT) / 0.12, k = this.sqAmt * Math.sin(t * Math.PI) * (t < 0.6 ? 1 : -0.4);
      this.sq.scale.set(1.006 + k * 0.5, 1.006 - k, 1.006 + k * 0.5); this.sq.position.y = Math.floor(this.sq.position.y) + 0.5 - k * 0.5; if (this.sqT <= 0) this.sq.visible = false;
    }
    let n = 0; const P = this.p, V = this.v;
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt; if (this.life[i] <= 0) continue;
      V[i * 3 + 1] -= this.grav[i] * dt;
      const x = P[i * 3] + V[i * 3] * dt, y = P[i * 3 + 1] + V[i * 3 + 1] * dt, z = P[i * 3 + 2] + V[i * 3 + 2] * dt;
      if (V[i * 3 + 1] < 0 && world) { const b = world.get(Math.floor(x), Math.floor(y), Math.floor(z)); if (b > 0 && SOLID[b]) { P[i * 3 + 1] = Math.floor(y) + 1.001; V[i * 3 + 1] *= -this.bounce[i]; V[i * 3] *= 0.55; V[i * 3 + 2] *= 0.55; P[i * 3] = x; P[i * 3 + 2] = z; } else { P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; } }
      else { P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; }
      const f = this.life[i] / this.max[i], sc = this.size[i] * Math.min(1, f * 3);
      this.spin[i] += dt * 5; this.e.set(this.spin[i], this.spin[i] * 0.7, 0); this.q.setFromEuler(this.e);
      this.m.compose(this.vp.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), this.q, this.vs.set(sc, sc, sc));
      this.mesh.setMatrixAt(n, this.m); this.mesh.instanceColor.setXYZ(n, Math.pow(this.col[i * 3], 1 / 2.2), Math.pow(this.col[i * 3 + 1], 1 / 2.2), Math.pow(this.col[i * 3 + 2], 1 / 2.2)); n++;
    }
    this.mesh.count = n; this.stats.alive = n; if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
  }
}
