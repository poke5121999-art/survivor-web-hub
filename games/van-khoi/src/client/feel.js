// Place / break feel (Addendum 19 point 4, docs/design/FEEDBACK.md §3.1): a placement ghost, a placement thunk with a
// small squash of the new block and a dust puff, chips flying from the struck face in the block's colours while
// mining, pitch rising towards the break, a crisp break with chunks that bounce and fade, a micro hit-stop on hard
// blocks. Everything is looked up in shared/data/feedback.js by family; sounds come from client/feel-audio.js.
// One instanced mesh holds every chip, chunk, dust puff and spark (fixed pool, typed arrays: nothing per frame).
import * as THREE from '../../vendor/three.module.min.js?v=20261214c';
import { FACE_LAYER, KIND, SOLID, ID } from '../shared/blocks.js?v=20261214c';
import { CH } from '../shared/worldgen.js?v=20261214c';
import { FAMILIES, familyOf, ACTIONS, HARD_W, SOUNDS, soundGainDb } from '../shared/data/feedback.js?v=20261214c';
import { playRecipe } from './feel-audio.js?v=20261214c';
import { busOfSound } from './audio-mix.js?v=20261214c';
import { layerCanvas } from './hud.js?v=20261214c';
import { entLit } from './entlight.js?v=20261214c';

const NEAR0 = 1.2, NEAR1 = 3.2;   // metres from the camera: nothing under NEAR0, full size from NEAR1
const RAIN_C = [0.72, 0.84, 1];
const N = 420;   // particles alive at most (FEEDBACK §1.6 budget: 600 for every effect together)
export class Feel {
  constructor(scene, layerColor, audio, settings) {
    this.layerColor = layerColor; this.audio = audio; this.settings = settings; this.voices = [];
    const g = new THREE.BoxGeometry(1, 1, 1);
    this.mesh = new THREE.InstancedMesh(g, entLit(new THREE.MeshLambertMaterial({ color: 0xffffff })), N);   // lit by the world's own model (sun/moon, sky, block light), sampled where the effects are
    this.lightRoot = new THREE.Object3D();   // main.js registers it with entLight (feel.lightEnt): its light is read at the last effect position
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
    this.pals = new Map(); this.shape = new Float32Array(N);   // 1 = flat shard (glass)
    this.hitStop = 0; this.crackStage = -1; this.stats = { spawned: 0, alive: 0 };
  }
  get quality() { return this.settings.preset === 'low' ? 0.6 : 1; }
  // a palette of 24 opaque texels of the block's face texture, linear RGB (chips and chunks take the block's real colours
  // and grain; before, an average colour pushed through the wrong gamma came out white/grey: coordinator review)
  palette(b, face = 2) {
    const key = b * 8 + face; let pal = this.pals.get(key); if (pal) return pal;
    pal = []; try { const cv = layerCanvas(FACE_LAYER[b * 6 + face]), d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, n = cv.width * cv.height;
      for (let k = 0, tries = 0; pal.length < 24 && tries < 400; tries++, k = (k + 997) % n) { const i = k * 4; if (d[i + 3] < 128) continue; pal.push([Math.pow(d[i] / 255, 2.2), Math.pow(d[i + 1] / 255, 2.2), Math.pow(d[i + 2] / 255, 2.2)]); } } catch { /* no canvas (tests) */ }
    if (!pal.length) { const c = this.layerColor[FACE_LAYER[b * 6 + face]] || [0.5, 0.5, 0.5]; pal.push(c); }
    this.pals.set(key, pal); return pal;
  }
  colorOf(b, face = 2) { const p = this.palette(b, face); return p[(Math.random() * p.length) | 0]; }
  sound(b, slot, opt = {}) {
    const ctx = this.audio.ctx; if (!ctx) return;
    const F = FAMILIES[familyOf(b)]; playRecipe(ctx, this.audio.bus('sfx'), F[slot], { ...opt, gain: (opt.gain ?? 1) * Math.pow(10, (F.trim || 0) / 20) }, this.voices);
  }
  // one particle
  spawn(x, y, z, vx, vy, vz, life, size, grav, bounce, c, k = 1) {
    const cm = this.cam; if (cm) { const dx = x - cm.x, dy = y - cm.y, dz = z - cm.z; if (dx * dx + dy * dy + dz * dz < NEAR0 * NEAR0) return; }   // not inside the lens (third person: the dug block can lie right at the camera)
    this.lightRoot.position.set(x, y, z);
    const i = this.next; this.next = (this.next + 1) % N;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.life[i] = this.max[i] = life; this.size[i] = size; this.shape[i] = this._shard ? 1 : 0; this.grav[i] = grav; this.bounce[i] = bounce; this.spin[i] = Math.random() * 6;
    this.col[i * 3] = Math.min(1, c[0] * k); this.col[i * 3 + 1] = Math.min(1, c[1] * k); this.col[i * 3 + 2] = Math.min(1, c[2] * k); this.stats.spawned++;
  }
  // any registered non-block action: its sound (at pos, attenuated by distance from the camera), a burst at pos
  event(id, pos = null, opt = {}) {
    const ctx = this.audio.ctx, A = ACTIONS[id]; if (!A) return null;
    let dist = 0; if (pos && this.cam) dist = Math.hypot(pos[0] - this.cam.x, pos[1] - this.cam.y, pos[2] - this.cam.z);
    if (ctx && SOUNDS[id]) { playRecipe(ctx, this.audio.bus(busOfSound(id)), SOUNDS[id], { dist, prio: opt.prio || 2, pitch: opt.pitch, gain: Math.pow(10, soundGainDb(id) / 20) }, this.voices); if (this.audio.onEvent) this.audio.onEvent(id); }   // M8: the sound's bus; ducking and combat heat
    if (pos && (id === 'mob.hit' || id === 'mob.hit.crit' || id === 'boss.hit')) for (let i = 0; i < (id === 'mob.hit' ? 5 : 9); i++) this.spawn(pos[0], pos[1] + 0.6, pos[2], (Math.random() - 0.5) * 4, Math.random() * 3, (Math.random() - 0.5) * 4, 0.3, 0.05, 8, 0.2, id !== 'mob.hit' ? [1, 0.85, 0.3] : [1, 0.95, 0.85], 1.5);
    if (pos && id === 'mob.kill') for (let i = 0; i < 12; i++) this.spawn(pos[0] + (Math.random() - 0.5) * 0.8, pos[1] + Math.random() * 0.9, pos[2] + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.2, 0.8 + Math.random(), (Math.random() - 0.5) * 1.2, 0.7, 0.16, 0.4, 0, [0.85, 0.85, 0.85], 1);
    if (pos && id === 'water.splash') {   // a ring of droplets at the surface (opt.speed: fall speed, m/s), a few tall ones from the middle
      const sp = Math.min(1, (opt.speed || 6) / 14), n = Math.round((16 + sp * 16) * this.quality), c = [0.72, 0.86, 1];
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + Math.random() * 0.2, s = 1.8 + sp * 1.8 + Math.random() * 0.8; this.spawn(pos[0] + Math.cos(a) * 0.4, pos[1] + 0.05, pos[2] + Math.sin(a) * 0.4, Math.cos(a) * s, 2.2 + sp * 2.2 + Math.random() * 1.6, Math.sin(a) * s, 0.55, 0.05 + Math.random() * 0.04, 14, 0, c, 1.4); }
      for (let i = 0; i < 6; i++) this.spawn(pos[0] + (Math.random() - 0.5) * 0.3, pos[1] + 0.05, pos[2] + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 1.2, 3.5 + sp * 3 + Math.random() * 2, (Math.random() - 0.5) * 1.2, 0.6, 0.07, 14, 0, c, 1.5);
    }
    if (A.camera && A.camera.hitStop && !this.settings.reduceMotion) this.hitStop = A.camera.hitStop;
    return A;
  }
  // rain on the ground: splashes on the top surface heights around the camera. rate 85/s at full rain, two droplets of
  // ~0.3 s each: at most ~50 alive (budget 150). The surface is found by scanning down from above, so a roof takes the
  // splash and the dry ground under it gets none. Allocation-free.
  rainSplash(dt, world, cam, amount = this.rainAmt || 0) {   // main.js sets rainAmt (not an argument: a boxed double per frame)
    if (!world || amount < 0.05) { this.rainAcc = 0; return; }
    this.rainAcc = Math.min(8, (this.rainAcc || 0) + dt * 85 * amount * this.quality);
    const n = this.rainAcc | 0; this.rainAcc -= n;
    for (let k = 0; k < n; k++) {
      const r = 1.5 + Math.sqrt(Math.random()) * 11.5, a = Math.random() * 6.2832, x = cam.x + Math.cos(a) * r, z = cam.z + Math.sin(a) * r, xi = Math.floor(x), zi = Math.floor(z);
      let y = -1, water = false;
      for (let yy = Math.min(CH - 1, Math.floor(cam.y) + 16), lo = Math.max(1, Math.floor(cam.y) - 16); yy >= lo; yy--) { const b = world.get(xi, yy, zi); if (b > 0 && (SOLID[b] || b === ID.water)) { water = b === ID.water; y = yy + (water ? 0.875 : 1); break; } }
      if (y < 0) continue;
      const m = water ? 0.5 : 1;
      this.spawn(x, y + 0.02, z, (Math.random() - 0.5) * 1.4, (1.2 + Math.random() * 1.6) * m, (Math.random() - 0.5) * 1.4, 0.2 + Math.random() * 0.12, 0.035 + Math.random() * 0.02, 16, 0, RAIN_C, 1.35);
      if (!water) this.spawn(x, y + 0.02, z, (Math.random() - 0.5) * 1.4, 0.8 + Math.random() * 1.2, (Math.random() - 0.5) * 1.4, 0.18 + Math.random() * 0.1, 0.03, 16, 0, RAIN_C, 1.35);
    }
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
    const F = FAMILIES[familyOf(h.b)], P = F.hitParts, face = h.ny > 0 ? 3 : 2, sparky = P.shape === 'spark'; this._shard = !!P.clear;
    this.sound(h.b, 'hit', { pitch: 0.92 + 0.33 * Math.min(1, frac), prio: 1 });   // rises towards the break (GF: you hear it is about to go)
    const n = Math.max(1, Math.round(P.n * this.quality)), cx = h.x + 0.5 + h.nx * 0.52, cy = h.y + 0.5 + h.ny * 0.52, cz = h.z + 0.5 + h.nz * 0.52;
    for (let i = 0; i < n; i++) {
      const spark = sparky && (i & 1) === 0, c = this.colorOf(h.b, face);   // metal: every other chip is a spark, the rest are metal flakes
      const ox = h.nx ? 0 : (Math.random() - 0.5) * 0.7, oy = h.ny ? 0 : (Math.random() - 0.5) * 0.7, oz = h.nz ? 0 : (Math.random() - 0.5) * 0.7, s = P.v * (0.6 + Math.random() * 0.6);
      this.spawn(cx + ox, cy + oy, cz + oz, h.nx * s + (Math.random() - 0.5) * s * 0.6, h.ny * s + Math.random() * s * 0.5 + 0.8, h.nz * s + (Math.random() - 0.5) * s * 0.6,
        P.life * (0.7 + Math.random() * 0.5), spark ? 0.04 : 0.07 + Math.random() * 0.06, 18 * P.grav, 0.3, spark ? [1, 0.62, 0.22] : c, spark ? 1.6 : 0.85 + Math.random() * 0.3);
    }
    this._shard = false;
    const stage = Math.min(4, Math.floor(frac * 5)); if (stage !== this.crackStage) { this.crackStage = stage; }
    return ACTIONS['block.mine.hit'];
  }
  // 'block.break' / 'block.break.hard'
  breakBlock(x, y, z, b, toward = null) {
    const fam = familyOf(b), F = FAMILIES[fam], P = F.breakParts, hard = F.w >= HARD_W;
    this.sound(b, 'break', { prio: 3 }); this.crackStage = -1; this.ghostHold = 0.5;   // no ghost over the debris
    const n = Math.round(P.n * this.quality), side = this.colorOf(b, 2); this._shard = !!P.clear;   // glass shatters into flat shards
    for (let i = 0; i < n; i++) {   // chunks: bounce once or twice, then fade
      const c = this.colorOf(b, Math.random() < 0.5 ? 2 : 3), a = Math.random() * 6.28, s = P.v * (0.5 + Math.random() * 0.6), tx = toward ? -toward[0] * 0.8 : 0, tz = toward ? -toward[2] * 0.8 : 0;
      this.spawn(x + 0.2 + Math.random() * 0.6, y + 0.2 + Math.random() * 0.6, z + 0.2 + Math.random() * 0.6, Math.cos(a) * s + tx, 1.5 + Math.random() * s, Math.sin(a) * s + tz,
        P.life * (0.7 + Math.random() * 0.6), 0.08 + Math.random() * 0.1, 18, P.bounce, c, 0.8 + Math.random() * 0.35);
    }
    this._shard = false;
    for (let i = 0; i < Math.round((P.dust || 0) * this.quality); i++) this.spawn(x + 0.5 + (Math.random() - 0.5) * 0.6, y + 0.3, z + 0.5 + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.8, 0.6 + Math.random() * 0.5, (Math.random() - 0.5) * 0.8, 0.8, 0.22 + Math.random() * 0.1, 0.3, 0, side, 1.25);
    for (let i = 0; i < (P.sparks || 0); i++) this.spawn(x + 0.5, y + 0.5, z + 0.5, (Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 6, 0.35, 0.035, 10, 0.2, [1, 0.6, 0.2], 1.6);
    for (let i = 0; i < (P.sparkle || 0); i++) this.spawn(x + 0.5, y + 0.6, z + 0.5, (Math.random() - 0.5) * 1.2, 1 + Math.random(), (Math.random() - 0.5) * 1.2, 1, 0.05, 2, 0, [1, 0.95, 0.6], 1.8);
    const act = ACTIONS[hard ? 'block.break.hard' : 'block.break']; if (hard && this.audio.onEvent) this.audio.onEvent('block.break.hard');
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
    let n = 0; const P = this.p, V = this.v, cp = this.cam;
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt; if (this.life[i] <= 0) continue;
      V[i * 3 + 1] -= this.grav[i] * dt;
      const x = P[i * 3] + V[i * 3] * dt, y = P[i * 3 + 1] + V[i * 3 + 1] * dt, z = P[i * 3 + 2] + V[i * 3 + 2] * dt;
      if (V[i * 3 + 1] < 0 && world) { const b = world.get(Math.floor(x), Math.floor(y), Math.floor(z)); if (b > 0 && SOLID[b]) { P[i * 3 + 1] = Math.floor(y) + 1.001; V[i * 3 + 1] *= -this.bounce[i]; V[i * 3] *= 0.55; V[i * 3 + 2] *= 0.55; P[i * 3] = x; P[i * 3 + 2] = z; } else { P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; } }
      else { P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; }
      const f = this.life[i] / this.max[i]; let sc = this.size[i] * Math.min(1, f * 3);
      if (cp) { const dx = P[i * 3] - cp.x, dy = P[i * 3 + 1] - cp.y, dz = P[i * 3 + 2] - cp.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < NEAR1 * NEAR1) { const d = Math.sqrt(d2); sc *= d <= NEAR0 ? 0 : (d - NEAR0) / (NEAR1 - NEAR0); } }   // shrink away near the lens
      this.spin[i] += dt * 5; this.e.set(this.spin[i], this.spin[i] * 0.7, 0); this.q.setFromEuler(this.e);
      this.m.compose(this.vp.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), this.q, this.shape[i] ? this.vs.set(sc * 1.8, sc * 1.3, sc * 0.18) : this.vs.set(sc, sc, sc));
      this.mesh.setMatrixAt(n, this.m); this.mesh.instanceColor.setXYZ(n, this.col[i * 3], this.col[i * 3 + 1], this.col[i * 3 + 2]); n++;
    }
    this.mesh.count = n; this.stats.alive = n; if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true; }
  }
}
