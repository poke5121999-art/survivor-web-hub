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
    this.p = Array.from({ length: MAX }, () => ({ on: false, orig: false, a: [0, 0, 0], b: [0, 0, 0], follow: false, t: 0, T: 1, arc: 0, k: 1.35, ax: new THREE.Vector3(), w: 0, s: 1, kind: 0, c: [1, 1, 1], spark: 0, land: false, cb: null }));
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
      P.orig = !!opt.pickup;
      if (P.orig) {
        // fly20: ORIGINAL ToolService.SpawnCollectVisuals + FlyingItemPool.LaunchArc/Step (kind 0, Arc), step0/fly20.md. One item per bundle, all launched
        // at once from distinct pile spots (the taken items' own positions: here a random point on the take disc), duration x U(0.85,1.15),
        // arc x U(0.8,1.2), spinning about a random axis at U(360,900) deg/s. No stagger, no overshoot, no pop: absorbed at the muzzle.
        const rr = (opt.spread || 0.3) * Math.sqrt(Math.random()), th = Math.random() * 6.2832;
        P.a[0] = a[0] + Math.cos(th) * rr; P.a[2] = a[2] + Math.sin(th) * rr; P.a[1] = a[1];
        P.t = 0; P.T = t * (0.85 + Math.random() * 0.3); P.arc = arc * (0.8 + Math.random() * 0.4);
        const u1 = Math.random() * 2 - 1, u2 = Math.random() * 6.2832, s1 = Math.sqrt(1 - u1 * u1); P.ax.set(s1 * Math.cos(u2), u1, s1 * Math.sin(u2));
        P.w = (360 + Math.random() * 540) * Math.PI / 180;
      }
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
      const u = p.t / p.T, b = p.follow && follow ? follow : p.b;
      let x, y, z;
      if (p.orig) {   // Ease.Arc as FlyingItemPool.Step: quadratic Bezier, control = from + up*2*arc + (to-from)*0.15, linear in time
        const m = 1 - u, c0 = m * m, c1 = 2 * m * u, c2 = u * u, dx = b[0] - p.a[0], dy = b[1] - p.a[1], dz = b[2] - p.a[2];
        x = (p.a[0] + dx * 0.15) * c1 + p.a[0] * c0 + b[0] * c2; y = (p.a[1] + 2 * p.arc + dy * 0.15) * c1 + p.a[1] * c0 + b[1] * c2; z = (p.a[2] + dz * 0.15) * c1 + p.a[2] * c0 + b[2] * c2;
      } else {
        const e = easeOutBack(Math.min(1, u), p.k);
        x = p.a[0] + (b[0] - p.a[0]) * e; y = p.a[1] + (b[1] - p.a[1]) * e + Math.sin(Math.min(1, u) * Math.PI) * p.arc; z = p.a[2] + (b[2] - p.a[2]) * e;
      }
      this.v.set(x, y, z); this.q.setFromAxisAngle(p.ax, p.w * p.t);
      // pop in (x1.35 over the first 18 %), shrink toward the hand, squash flat in the last 12 %
      let pop = u < 0.18 ? 1 + 0.35 * Math.sin(u / 0.18 * Math.PI) : 1, sc = p.s * pop * (1 - 0.45 * u), sq = u > 0.88 ? (u - 0.88) / 0.12 : 0;
      if (p.orig) { const w = (u - 0.8) / 0.2; sc = p.s * (u <= 0.8 ? 1 : 1 - 0.55 * (w * w * w)); sq = 0; }   // original: full size, then x(1 - 0.55 InCubic) over the last 20 %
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
  // drop 16: the original's VacuumFx funnel (VacuumFx pid 104701, shader Vfx_VacuumVortex sa pid 533): a cone from the nozzle
  // (R0 0.05) flaring (Flare 1.7) to the suction mouth on the money (R1 0.8 x the suction radius), scrolling streaks that twist
  // (Twist 0.6, swirlSpeed 0.45) and flow toward the nozzle (flowSpeed 2.4), pulsing (pulseSpeed 0.55, Pulse 0.6), colour
  // (0.86, 1, 0.95), core (0.55, 1, 0.78), intensity 0.75, faded near the camera (CamFade 0.35); plus the Flecks system
  // (max 64, life 0.42 s, ~110 / s) swirling down the funnel into the nozzle. One draw for the funnel, one for the flecks.
  constructor(scene) {
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    const g = new THREE.CylinderGeometry(1, 1, 1, 40, 24, true); g.translate(0, 0.5, 0);
    this.u = { uT: { value: 0 }, uR0: { value: 0.05 }, uR1: { value: 0.8 }, uLen: { value: 3 }, uFlare: { value: 1.7 }, uI: { value: 0 } };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide,   // alpha blend: whitish streaks must read over gold (additive washed out)
      vertexShader: `uniform float uR0, uR1, uLen, uFlare; varying vec2 vUv; varying float vCam;
        void main(){ vUv = uv; float t = position.y; float r = mix(uR0, uR1, pow(t, uFlare));
          vec3 p = vec3(position.x * r, t * uLen, position.z * r); vec4 mv = modelViewMatrix * vec4(p, 1.0); vCam = smoothstep(0.0, 0.35, -mv.z * 0.35); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uT, uI; varying vec2 vUv; varying float vCam;
        void main(){ float v = vUv.y, u = vUv.x;
          float s = fract(u * 7.0 + v * 0.6 * 6.0 - uT * 0.45 * 6.283 * 0.25 + v * 2.0);
          float streak = 0.25 + 0.75 * smoothstep(0.0, 0.18, s) * smoothstep(0.7, 0.18, s);
          float flow = 0.55 + 0.45 * sin((v * 5.0 + uT * 2.4) * 6.283);
          float pulse = 1.0 - 0.6 * (0.5 + 0.5 * sin(uT * 0.55 * 6.283));
          float ends = smoothstep(0.0, 0.12, v) * smoothstep(1.0, 0.75, v);
          vec3 col = mix(vec3(0.55, 1.0, 0.78), vec3(0.86, 1.0, 0.95), v);
          gl_FragColor = vec4(col * 1.1, clamp(streak * flow * pulse * ends * vCam * 0.75 * 1.2 * uI, 0.0, 0.85)); }` });
    this.cone = new THREE.Mesh(g, this.mat); this.cone.frustumCulled = false; this.group.add(this.cone);
    const N = this.N = 64, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.07, map: this.star || (this.star = starTexture()), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); this.pts.frustumCulled = false; this.group.add(this.pts);
    this.fa = new Float32Array(N); this.ft = new Float32Array(N); this.fl = new Float32Array(N); this.acc = 0; this.i = 0;
    this.t = 0; this._d = new THREE.Vector3(); this._y = new THREE.Vector3(0, 1, 0);
  }
  // point: the suction mouth on the money; from: the nozzle; radius: the suction radius there (m); spin 0..1 (motor)
  update(dt, on, point, from, radius, spin) {
    this.t += dt; this.u.uT.value = this.t;
    let live = on; if (!live) for (let i = 0; i < this.N; i++) if (this.fl[i] > 0) { live = true; break; }
    this.group.visible = live;
    if (!this.group.visible) return;
    const d = this._d.set(point[0] - from[0], point[1] - from[1], point[2] - from[2]), len = Math.max(0.35, Math.min(9, d.length()));
    this.group.position.set(from[0], from[1], from[2]); this.group.quaternion.setFromUnitVectors(this._y, d.normalize());
    const R1 = Math.max(0.4, radius); this.u.uLen.value = len; this.u.uR1.value = R1; this.u.uI.value = on ? spin : Math.max(0, this.u.uI.value - dt * 4);   // the mouth spans the suction radius on the money
    this.cone.visible = this.u.uI.value > 0.01;
    // flecks: spawned at the mouth, spiral down the funnel to the nozzle in 0.42 s
    const P = this.pts.geometry.attributes.position.array, C = this.pts.geometry.attributes.color.array, N = this.N;
    if (on) { this.acc += dt * 110 * spin; while (this.acc >= 1) { this.acc--; const i = this.i; this.i = (i + 1) % N; this.fa[i] = Math.random() * 6.283; this.ft[i] = 0.85 + Math.random() * 0.15; this.fl[i] = 0.42; } }
    for (let i = 0; i < N; i++) { if (this.fl[i] <= 0) { C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = 0; continue; } this.fl[i] -= dt; const k = Math.max(0, this.fl[i] / 0.42);
      const t = this.ft[i] * k, r = 0.05 + (R1 - 0.05) * Math.pow(t, 1.7) * 0.9, a = this.fa[i] + (1 - k) * 5;   // fleckOrbit 5
      P[i * 3] = Math.cos(a) * r; P[i * 3 + 1] = t * len; P[i * 3 + 2] = Math.sin(a) * r;
      const al = k > 0.85 ? (1 - k) / 0.15 : k < 0.2 ? k / 0.2 : 1; C[i * 3] = 0.9 * al; C[i * 3 + 1] = 1.0 * al; C[i * 3 + 2] = 0.95 * al; }
    this.pts.geometry.attributes.position.needsUpdate = true; this.pts.geometry.attributes.color.needsUpdate = true;
  }
}
