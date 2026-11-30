// Flying money: bundles arc from the pile to the hand/bag when taken, from the player into the shredder mouth
// while pouring, and from drones into the hopper. One InstancedMesh of the bill-bundle mesh; pure eye candy,
// the sim has already moved the notes.
import * as THREE from 'three';

const MAX = 160, SPARKS = 256, FLASHES = 12;
// drop 11 (owner: "mấy đồng xu bay lên khi nhặt chưa phê + đẹp"): juicy pick-up. Pooled, no allocation per frame:
// - coins tumble about a random axis, fly an eased arc that overshoots a little into the hand (outBack), pop in on spawn
//   (x1.35) and squash as they land; spawn staggered over 70 ms so a big grab reads as a stream
// - each coin wears its tier material (instanceColor tint; gem tiers on the gem mesh, gilded ones on the gilt mesh)
// - a sparkle trail (one pooled THREE.Points, additive) and a soft gold flash at the take point (a second Points)
// - onLand(kind) fires when the first coin of a fly() reaches the hand, so the pick-up chime plays on arrival
const easeOutBack = (u, k = 1.35) => { const t = u - 1; return 1 + t * t * ((k + 1) * t + k); };
function starTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,240,190,0.85)'); g.addColorStop(1, 'rgba(255,200,80,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillRect(30, 4, 4, 56); c.fillRect(4, 30, 56, 4);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export class Fx {
  // mats: metal / gilt / gem materials (MeshBasic with the coin atlas; the gem one gemified). Older callers pass one
  // material (and an optional gilt one): the gem coins then use the metal one.
  constructor(scene, geo, mat, giltMat = null, gemMat = null) {
    const mk = (m) => { const im = new THREE.InstancedMesh(geo, m, MAX); im.frustumCulled = false; im.count = 0; im.visible = false;
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3).fill(1), 3); scene.add(im); return im; };
    this.mesh = mk(mat); this.gmesh = giltMat ? mk(giltMat) : null; this.jmesh = gemMat ? mk(gemMat) : null;
    this.meshes = [this.mesh, this.gmesh || this.mesh, this.jmesh || this.mesh];
    // coin pool
    this.p = Array.from({ length: MAX }, () => ({ on: false, a: [0, 0, 0], b: [0, 0, 0], follow: false, t: 0, T: 1, arc: 0, k: 1.35, ax: new THREE.Vector3(), w: 0, s: 1, kind: 0, c: [1, 1, 1], spark: 0, land: false, cb: null }));
    this.live = 0;
    // sparks + flashes: positions / colours in typed arrays, life in a parallel array
    const pts = (n, size) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setDrawRange(0, 0); const m = new THREE.PointsMaterial({ size, map: this.star || (this.star = starTexture()), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: false });
      const o = new THREE.Points(g, m); o.frustumCulled = false; o.visible = false; scene.add(o); return o; };
    this.sp = pts(SPARKS, 0.11); this.spV = new Float32Array(SPARKS * 3); this.spL = new Float32Array(SPARKS); this.spC = new Float32Array(SPARKS * 3); this.spI = 0;
    this.fl = pts(FLASHES, 1.1); this.flL = new Float32Array(FLASHES); this.flI = 0;
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(1, 1, 1); this.v = new THREE.Vector3();
    this.onLand = null; this.defTier = 0; this.tint = null; this.gem = null;
  }
  // a, b: [x,y,z] (b may be 'follow' = the hand point passed to update); t: seconds; arc: metres of lift at mid-flight;
  // n coins at `scale`; o: a gilt count (old callers) or { gilt, tiers: per-coin tier fn (k) -> tier, gem: (tier) -> bool,
  // tint: (tier, gilt) -> [r,g,b], flash: bool, land: bool, back: outBack overshoot (default 1.35; drop 12 C3 takes use a
  // small one so coins settle DOWN into the tool instead of shooting past it) }
  fly(a, b, t = 0.35, arc = 0.6, n = 1, scale = 1, o = 0) {
    const opt = typeof o === 'number' ? { gilt: o } : (o || {}), gilt = opt.gilt | 0;
    let first = true;
    for (let i = 0; i < n; i++) {
      let P = null; for (let k = 0; k < MAX; k++) if (!this.p[k].on) { P = this.p[k]; break; }
      if (!P) break;
      const j = () => (Math.random() - 0.5) * 0.25, tier = opt.tiers ? opt.tiers(i) : (opt.tier ?? this.defTier), g = i < gilt;
      P.on = true; P.a[0] = a[0] + j(); P.a[1] = a[1] + j() * 0.5; P.a[2] = a[2] + j();
      P.follow = b === 'follow'; if (!P.follow) { P.b[0] = b[0]; P.b[1] = b[1]; P.b[2] = b[2]; }
      P.t = -i * 0.07 / Math.max(1, n / 3); P.T = t * (0.85 + Math.random() * 0.35); P.arc = arc * (0.8 + Math.random() * 0.5); P.k = opt.back ?? 1.35;
      P.ax.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); P.w = 9 + Math.random() * 9; P.s = scale;
      const gemF = opt.gem || this.gem, tintF = opt.tint || this.tint;   // defaults set by main: every fly wears a tier material
      P.kind = g ? 1 : (gemF && gemF(tier)) ? 2 : 0;
      const c = tintF ? tintF(tier, g) : null; P.c[0] = c ? c[0] : 1; P.c[1] = c ? c[1] : 1; P.c[2] = c ? c[2] : 1;
      P.spark = 0; P.land = !!opt.land && first; P.cb = null; first = false;
    }
    if (opt.flash) { const k = this.flI; this.flI = (k + 1) % FLASHES; this.fl.geometry.attributes.position.array.set(a, k * 3); this.flL[k] = 0.24; }
  }
  commit(M, n) { if (!M) return; M.count = n; M.visible = n > 0; if (n > 0) { M.instanceMatrix.needsUpdate = true; M.instanceColor.needsUpdate = true; } }
  spark(x, y, z, c, k) {
    const i = this.spI; this.spI = (i + 1) % SPARKS; const P = this.sp.geometry.attributes.position.array;
    P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
    this.spV[i * 3] = (Math.random() - 0.5) * 0.9; this.spV[i * 3 + 1] = 0.3 + Math.random() * 0.8; this.spV[i * 3 + 2] = (Math.random() - 0.5) * 0.9;
    this.spL[i] = 0.32 + Math.random() * 0.18; this.spC[i * 3] = 0.6 + 0.4 * c[0] * k; this.spC[i * 3 + 1] = 0.5 + 0.4 * c[1] * k; this.spC[i * 3 + 2] = 0.25 + 0.4 * c[2] * k;
  }
  update(dt, follow) {
    let k0 = 0, k1 = 0, k2 = 0, live = 0;
    const meshes = this.meshes;
    for (let i = 0; i < MAX; i++) {
      const p = this.p[i]; if (!p.on) continue;
      p.t += dt; if (p.t < 0) continue;   // staggered spawn
      if (p.t >= p.T) { p.on = false; if (p.land && this.onLand) this.onLand(p.kind); continue; }
      live++;
      const u = p.t / p.T, e = easeOutBack(Math.min(1, u), p.k), b = p.follow && follow ? follow : p.b;
      const x = p.a[0] + (b[0] - p.a[0]) * e, y = p.a[1] + (b[1] - p.a[1]) * e + Math.sin(Math.min(1, u) * Math.PI) * p.arc, z = p.a[2] + (b[2] - p.a[2]) * e;
      this.v.set(x, y, z); this.q.setFromAxisAngle(p.ax, p.w * p.t);
      // pop in (x1.35 over the first 18 %), shrink toward the hand, squash flat in the last 12 %
      const pop = u < 0.18 ? 1 + 0.35 * Math.sin(u / 0.18 * Math.PI) : 1, sc = p.s * pop * (1 - 0.45 * u), sq = u > 0.88 ? (u - 0.88) / 0.12 : 0;
      this.s.set(sc * (1 + 0.3 * sq), sc * (1 - 0.45 * sq), sc * (1 + 0.3 * sq));
      this.m.compose(this.v, this.q, this.s);
      const M = meshes[p.kind], idx = M === this.mesh ? k0++ : M === this.gmesh ? k1++ : k2++;
      M.setMatrixAt(idx, this.m); M.instanceColor.setXYZ(idx, p.c[0], p.c[1], p.c[2]);
      p.spark += dt; if (p.spark > 0.028) { p.spark = 0; this.spark(x, y, z, p.c, p.kind === 2 ? 1.2 : 1); }
    }
    this.live = live;
    this.commit(this.mesh, k0); this.commit(this.gmesh, k1); this.commit(this.jmesh, k2);
    // sparks: fall and fade (colour scales to black: additive)
    const P = this.sp.geometry.attributes.position.array, C = this.sp.geometry.attributes.color.array; let any = false;
    for (let i = 0; i < SPARKS; i++) { if (this.spL[i] <= 0) { C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = 0; continue; } any = true;
      this.spL[i] -= dt; const f = Math.max(0, this.spL[i] / 0.5); this.spV[i * 3 + 1] -= 2.2 * dt;
      P[i * 3] += this.spV[i * 3] * dt; P[i * 3 + 1] += this.spV[i * 3 + 1] * dt; P[i * 3 + 2] += this.spV[i * 3 + 2] * dt;
      C[i * 3] = this.spC[i * 3] * f; C[i * 3 + 1] = this.spC[i * 3 + 1] * f; C[i * 3 + 2] = this.spC[i * 3 + 2] * f; }
    this.sp.visible = any; if (any) { this.sp.geometry.setDrawRange(0, SPARKS); this.sp.geometry.attributes.position.needsUpdate = true; this.sp.geometry.attributes.color.needsUpdate = true; }
    const FC = this.fl.geometry.attributes.color.array; let fa = false;
    for (let i = 0; i < FLASHES; i++) { const l = this.flL[i] = Math.max(0, this.flL[i] - dt), f = l / 0.24; if (l > 0) fa = true; FC[i * 3] = 1.0 * f * f; FC[i * 3 + 1] = 0.8 * f * f; FC[i * 3 + 2] = 0.35 * f * f; }
    this.fl.visible = fa; if (fa) { this.fl.geometry.setDrawRange(0, FLASHES); this.fl.geometry.attributes.position.needsUpdate = true; this.fl.geometry.attributes.color.needsUpdate = true; }
  }
}

// Vacuum suction vortex (clip f17): translucent white swirl arcs around the aim point, facing the nozzle,
// spinning with the motor. Radius follows the sim's suction radius.
export class Vortex {
  constructor(scene) {
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    this.mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.rings = [];
    for (let i = 0; i < 4; i++) {
      const g = new THREE.RingGeometry(0.7 + i * 0.12, 0.76 + i * 0.12, 48, 1, i * 1.3, Math.PI * (0.9 + 0.25 * i));
      const m = new THREE.Mesh(g, this.mat); m.position.z = i * 0.18; this.group.add(m); this.rings.push(m);
    }
    this.t = 0;
  }
  update(dt, on, point, from, radius, spin) {
    this.t += dt;
    this.group.visible = on;
    if (!on) return;
    this.group.position.set(point[0], point[1] + 0.55, point[2]);
    this.group.lookAt(from[0], from[1], from[2]);
    this.group.scale.setScalar(Math.max(0.4, radius));
    this.rings.forEach((r, i) => { r.rotation.z = this.t * (5 + i * 1.7) * (i % 2 ? -1 : 1); });
    this.mat.opacity = 0.32 * spin;
  }
}
