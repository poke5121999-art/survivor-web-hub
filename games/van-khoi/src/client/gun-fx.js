// M8 world effects of guns and explosives, all pooled (fixed instance buffers, ring cursors; nothing is allocated per frame or per
// shot): tracers (additive streaks, 260 m/s), spent cases that bounce on the blocks and rest 4 s, bullet holes and scorch marks on
// block faces, dust/smoke billboards (alpha), sparks and fireballs through the skills pool, rockets and bombs in flight, the
// world flash (uFlashP/uFlashC: the blocks around a muzzle or a blast light up for a few frames).
import * as THREE from '../../vendor/three.module.min.js?v=20261214c';
import { buildShellGeometry } from './gun-models.js?v=20261214c';
import { SOLID, FACE_LAYER } from '../shared/blocks.js?v=20261214c';

const NT = 64, NS = 48, ND = 160, NP = 192, NR = 8;
const rnd = (a, b) => a + Math.random() * (b - a);

// a camera-facing billboard batch driven by per-instance attribute arrays (position+size, colour+alpha, seed/kind)
function billboards(n, fs, blending) {
  const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('uv', q.getAttribute('uv'));
  const P = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), K = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  P.setUsage(THREE.DynamicDrawUsage); C.setUsage(THREE.DynamicDrawUsage); K.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aP', P); g.setAttribute('aC', C); g.setAttribute('aK', K); g.instanceCount = 0;
  const m = new THREE.ShaderMaterial({
    uniforms: { uLight: { value: new THREE.Vector3(1, 1, 1) } },
    vertexShader: `attribute vec4 aP, aC; attribute vec3 aK; varying vec2 vUv; varying vec4 vC; varying vec3 vK; varying float vS;
      void main(){ vUv = uv; vC = aC; vK = aK; vS = position.y + 0.5; vec4 mv = viewMatrix * vec4(aP.xyz, 1.0); float a = aK.x * 6.2831; vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy;
        mv.xy += p * aP.w; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: fs, transparent: true, depthWrite: false, blending, toneMapped: false,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; return { mesh, P, C, K, n };
}
// dust and smoke: a noisy round puff lit from above (vS: the unrotated height in the quad); vK.z = crispness: 0 a soft smoke, 1 a
// hard-edged cartoon dust puff (bullet hits, the blast's dust skirt)
const SMOKE_FS = `uniform vec3 uLight; varying vec2 vUv; varying vec4 vC; varying vec3 vK; varying float vS;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p); float n = n2(p * 2.6 + vK.y * 17.0) * 0.6 + n2(p * 5.3 + vK.y * 7.0) * 0.4;
    float a = smoothstep(1.0, mix(0.25, 0.84, vK.z), r + (n - 0.5) * 0.7) * vC.a; if (a < 0.01) discard;
    float lit = 0.62 + 0.55 * vS - 0.18 * r;
    gl_FragColor = vec4(vC.rgb * uLight * lit * (0.8 + 0.3 * n), a); }`;
const NF = 96;   // fire billboards (blasts, burning)
// fireball lobes, alpha blended (additive lobes summed to a white-yellow blob): a noisy lobe whose colour runs with its heat (vC.r,
// 1 at birth): a small white-yellow core inside an orange body with a deep red rim, cooling to sooty brown-black smoke; emissive
// above 1 while hot so the bloom catches it
const FIRE_FS = `varying vec2 vUv; varying vec4 vC; varying vec3 vK; varying float vS;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
  void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p); float n = n2(p * 2.6 + vK.y * 13.0) * 0.6 + n2(p * 6.5 - vK.y * 5.0) * 0.4;
    float rr = r + (n - 0.5) * 0.75, heat = vC.r, body = smoothstep(1.0, 0.7, rr); if (body < 0.01) discard;
    float core = smoothstep(0.62, 0.05, rr + (1.0 - heat) * 0.5);
    vec3 soot = vec3(0.075, 0.062, 0.055) * (0.7 + 0.5 * vS);
    vec3 flame = mix(vec3(0.6, 0.09, 0.02), vec3(1.0, 0.42, 0.06), smoothstep(0.35, 0.75, heat) * smoothstep(1.0, 0.45, rr));
    flame = mix(flame, vec3(1.0, 0.86, 0.5), core * smoothstep(0.55, 0.95, heat));
    float hot = smoothstep(0.08, 0.4, heat);
    vec3 c = mix(soot, flame * (1.0 + 2.2 * heat * heat), hot);
    gl_FragColor = vec4(c, body * vC.a * mix(0.85, 1.0, hot)); }`;

export class GunFx {
  constructor(game) {
    this.g = game; const sc = this.sc = game.W.scene; this.t = 0;
    // tracers: crossed quads along -z, additive, a bright head fading to the tail
    {
      const p = [-0.5, 0, 0, 0.5, 0, 0, 0.5, 0, -1, -0.5, 0, -1, 0, -0.5, 0, 0, 0.5, 0, 0, 0.5, -1, 0, -0.5, -1], uv = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
      const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 vUv; void main(){ float x = abs(vUv.x - 0.5) * 2.0; float core = smoothstep(0.35, 0.0, x), halo = smoothstep(1.0, 0.0, x) * 0.25; float a = smoothstep(1.0, 0.75, vUv.y) * smoothstep(0.0, 0.85, vUv.y); gl_FragColor = vec4(vec3(1.0, 0.78, 0.45) * (core * 4.0 + halo) * a, 1.0); }',
        blending: THREE.AdditiveBlending, transparent: true, forceSinglePass: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
      this.tr = new THREE.InstancedMesh(g, m, NT); this.tr.frustumCulled = false; this.tr.count = 0; this.tr.instanceMatrix.setUsage(THREE.DynamicDrawUsage); sc.add(this.tr);
      this.ta = new Float32Array(NT * 8); this.tl = new Float32Array(NT).fill(-1); this.tc = 0;   // o xyz, d xyz, len, speed ; age
    }
    // spent cases: brass and red shotgun shells, instanced, lit by a tint the view model's light gives
    {
      const mk = (geo, n) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }), n); m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); sc.add(m); return m; };
      this.shB = mk(buildShellGeometry('rifle'), NS); this.shR = mk(buildShellGeometry('shotgun'), 16);
      this.sh = []; for (let i = 0; i < NS + 16; i++) this.sh.push({ on: false, red: i >= NS, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), age: 0, rest: false, s: 1 });
      this.shC = [0, 0];
    }
    // decals on block faces: bullet holes and scorch, a procedural shader, polygon offset
    {
      const g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('uv', q.getAttribute('uv'));
      this.dA = new THREE.InstancedBufferAttribute(new Float32Array(ND * 4), 4); this.dA.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aD', this.dA);
      const m = new THREE.ShaderMaterial({
        vertexShader: 'attribute vec4 aD; varying vec2 vUv; varying vec4 vD; void main(){ vUv = uv; vD = aD; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec2 vUv; varying vec4 vD; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = atan(p.y, p.x), s = vD.y;
            float alpha; vec3 c;
            if (vD.x < 0.5) { float crack = pow(abs(sin(a * (5.0 + floor(h(vec2(s, 1.0)) * 3.0)) + s * 6.0)), 18.0) * smoothstep(1.0, 0.35, r);
              float hole = smoothstep(0.34, 0.24, r), rim = smoothstep(0.7, 0.3, r) * (1.0 - hole);
              alpha = max(hole, max(rim * 0.55, crack * 0.6)); c = mix(vec3(0.16, 0.14, 0.12), vec3(0.02), hole); }
            else { float n = h(floor(p * 9.0) + s); alpha = smoothstep(1.0, 0.2, r + (n - 0.5) * 0.35) * 0.85; c = vec3(0.04, 0.035, 0.03); }
            alpha *= vD.z; if (alpha < 0.01) discard; gl_FragColor = vec4(c, alpha); }`,
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      });
      this.dec = new THREE.InstancedMesh(g, m, ND); this.dec.frustumCulled = false; this.dec.count = 0; this.dec.instanceMatrix.setUsage(THREE.DynamicDrawUsage); sc.add(this.dec);
      this.dcell = new Int32Array(ND * 3); this.dage = new Float32Array(ND).fill(-1); this.dc = 0; this.dTop = 0; this.dScan = 0;
    }
    // dust and smoke (alpha), fire (additive)
    this.sm = billboards(NP, SMOKE_FS, THREE.NormalBlending); sc.add(this.sm.mesh);
    this.fi = billboards(NF, FIRE_FS, THREE.NormalBlending); this.fi.mesh.renderOrder = 4; sc.add(this.fi.mesh);
    const part = n => { const a = []; for (let i = 0; i < n; i++) a.push({ age: -1, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: 0, s1: 0, r: 0, g: 0, b: 0, a: 0, seed: 0, rot: 0, drag: 0, rise: 0, crisp: 0, cool: 1, fin: 0.125 }); return a; };
    this.smP = part(NP); this.fiP = part(NF); this.smC = 0; this.fiC = 0;
    // rockets and bombs in flight
    {
      const rg = new THREE.Group(), body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.42, 10).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8e2a1a })),
        nose = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.14, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xc9a046 })), fl = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.5, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb050, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
      nose.position.z = -0.28; fl.position.z = 0.45; rg.add(body, nose, fl);
      for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.06, 0.1), new THREE.MeshBasicMaterial({ color: 0x2c3138 })); f.position.set(Math.cos(k * Math.PI / 2) * 0.05, Math.sin(k * Math.PI / 2) * 0.05, 0.16); f.rotation.z = k * Math.PI / 2; rg.add(f); }
      const bg = new THREE.Group(), ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), new THREE.MeshBasicMaterial({ color: 0x1c1c1e })), cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.05, 8), new THREE.MeshBasicMaterial({ color: 0xc9a046 }));
      cap.position.y = 0.11; bg.add(ball, cap);
      this.rk = []; for (let i = 0; i < NR; i++) { const m = (i < NR / 2 ? rg : bg).clone(); m.visible = false; sc.add(m); this.rk.push({ id: -1, m, kind: i < NR / 2 ? 'rocket' : 'bomb', p: new THREE.Vector3(), v: new THREE.Vector3(), tp: new THREE.Vector3(), at: 0, puff: 0 }); }
    }
    this.flashI = 0; this.flashP = new THREE.Vector4(0, -999, 0, 1); this.flashC = new THREE.Vector3();
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._q2 = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._v2 = new THREE.Vector3(); this._s = new THREE.Vector3(); this._z = new THREE.Vector3(0, 0, -1); this._e = new THREE.Euler();
    this.light = new THREE.Vector3(1, 1, 1);
  }
  get q() { return this.g.fx ? this.g.fx.quality || 1 : 1; }
  // ---- spawners -------------------------------------------------------------------------------------------------------------
  tracer(o, e, speed = 260) {
    const i = this.tc; this.tc = (i + 1) % NT; const k = i * 8, dx = e[0] - o[0], dy = e[1] - o[1], dz = e[2] - o[2], L = Math.hypot(dx, dy, dz) || 1;
    this.ta[k] = o[0]; this.ta[k + 1] = o[1]; this.ta[k + 2] = o[2]; this.ta[k + 3] = dx / L; this.ta[k + 4] = dy / L; this.ta[k + 5] = dz / L; this.ta[k + 6] = L; this.ta[k + 7] = speed; this.tl[i] = 0;
  }
  // a case out of the ejection port (world point p), thrown right-up-back relative to the look (right r, up u, fwd f)
  shell(p, r, f, red, scale = 1) {
    const c = red ? 1 : 0, base = red ? NS : 0, n = red ? 16 : NS, i = base + this.shC[c]; this.shC[c] = (this.shC[c] + 1) % n;
    const S = this.sh[i]; S.on = true; S.rest = false; S.age = 0; S.s = scale; S.p.set(p[0], p[1], p[2]);
    const sp = rnd(2.2, 3.4); S.v.set(r[0] * sp - f[0] * 0.6, rnd(1.6, 2.6), r[2] * sp - f[2] * 0.6); S.w.set(rnd(-25, 25), rnd(-12, 12), rnd(-30, 30)); S.q.random();
  }
  decal(x, y, z, nx, ny, nz, kind, size) {
    const i = this.dc; this.dc = (i + 1) % ND; this.dTop = Math.max(this.dTop, i + 1);
    this._v.set(nx, ny, nz); this._q.setFromUnitVectors(this._s.set(0, 0, 1), this._v); this._q2.setFromAxisAngle(this._s, Math.random() * 6.28); this._q.multiply(this._q2);
    this._m.compose(this._v2.set(x + nx * 0.003, y + ny * 0.003, z + nz * 0.003), this._q, this._s.set(size, size, 1)); this.dec.setMatrixAt(i, this._m); this.dec.instanceMatrix.needsUpdate = true;
    const a = this.dA.array; a[i * 4] = kind; a[i * 4 + 1] = Math.random() * 10; a[i * 4 + 2] = 1; this.dA.needsUpdate = true; this.dage[i] = 0;
    this.dcell[i * 3] = Math.floor(x - nx * 0.5); this.dcell[i * 3 + 1] = Math.floor(y - ny * 0.5); this.dcell[i * 3 + 2] = Math.floor(z - nz * 0.5);
    this.dec.count = this.dTop;
  }
  puff(x, y, z, vx, vy, vz, s0, s1, life, r, g, b, a, drag = 2, rise = 0, crisp = 0, fin = 0.125) {
    const P = this.smP[this.smC]; this.smC = (this.smC + 1) % NP; P.age = 0; P.life = life; P.x = x; P.y = y; P.z = z; P.vx = vx; P.vy = vy; P.vz = vz; P.s0 = s0; P.s1 = s1; P.r = r; P.g = g; P.b = b; P.a = a; P.seed = Math.random(); P.rot = Math.random(); P.drag = drag; P.rise = rise; P.crisp = crisp; P.fin = fin;
  }
  // a fireball lobe: cool = the share of its life spent burning (then it is smoke)
  fire(x, y, z, vx, vy, vz, s0, s1, life, cool = 0.55, rise = 1.5) {
    const P = this.fiP[this.fiC]; this.fiC = (this.fiC + 1) % NF; P.age = 0; P.life = life; P.x = x; P.y = y; P.z = z; P.vx = vx; P.vy = vy; P.vz = vz; P.s0 = s0; P.s1 = s1; P.a = 1; P.seed = Math.random(); P.rot = Math.random(); P.drag = 3; P.rise = rise; P.cool = cool;
  }
  // the world flash: radius, colour x intensity, decays fast
  flash(p, radius, r, g, b) { const cur = this.flashC.x + this.flashC.y + this.flashC.z; if (r + g + b < cur * 0.7) return; this.flashP.set(p[0], p[1], p[2], radius); this.flashC.set(r, g, b); }
  // a bullet strikes a block face: a hole, a crisp puff of the block's own dust blown out along the normal with a softer cloud
  // behind it, chips of the block (lit cubes in its face colours) and sparks off stone and metal
  impactBlock(p, n, col, hard, big = 1, block = 0) {
    const q = this.q, P = this.g.skills && this.g.skills.pool, k = q > 0.6 ? 1 : 0.6;
    this.decal(p[0], p[1], p[2], n[0], n[1], n[2], 0, 0.12 * big);
    const x = p[0] + n[0] * 0.04, y = p[1] + n[1] * 0.04, z = p[2] + n[2] * 0.04;
    for (let i = 0; i < Math.round(3 * k * big); i++) { const s = rnd(1.4, 3.2); this.puff(x, y, z, n[0] * s + rnd(-0.6, 0.6), n[1] * s + rnd(0.1, 0.9), n[2] * s + rnd(-0.6, 0.6), 0.09 * big, rnd(0.42, 0.62) * big, rnd(0.5, 0.8), col[0], col[1], col[2], 1.0, 5.0, 0.15, 0.8); }   // the crisp jet
    this.puff(x, y, z, n[0] * 0.6, n[1] * 0.6 + 0.25, n[2] * 0.6, 0.12 * big, 0.75 * big, rnd(1.1, 1.5), col[0] * 0.95, col[1] * 0.95, col[2] * 0.95, 0.55, 2.5, 0.3, 0.2);   // the lingering cloud
    if (this.g.fx && this.g.fx.chips) this.g.fx.chips(p[0], p[1], p[2], n[0], n[1], n[2], block, Math.round(6 * big), 3.4, 0.065 * Math.sqrt(big), 0.8);
    if (P) { const sc = this.sparkC ||= [1, 0.75, 0.4]; const m = hard ? 6 : 1; for (let i = 0; i < Math.round(m * k * big); i++) P.spark(p[0], p[1], p[2], n[0] * rnd(2, 6) + rnd(-2, 2), n[1] * rnd(2, 6) + rnd(-1, 3), n[2] * rnd(2, 6) + rnd(-2, 2), rnd(0.1, 0.24), 0.022, sc, 0, 14, 0.05); }
  }
  // a bullet strikes a creature: dark red mist and droplets (no gore), a puff of the creature's own colour
  impactMob(p, d, crit) {
    const P = this.g.skills && this.g.skills.pool, k = crit ? 1.6 : 1;
    for (let i = 0; i < Math.round(3 * k); i++) this.puff(p[0], p[1], p[2], -d[0] * rnd(0.5, 1.5) + rnd(-0.6, 0.6), rnd(0, 0.8), -d[2] * rnd(0.5, 1.5) + rnd(-0.6, 0.6), 0.05, rnd(0.25, 0.4) * k, rnd(0.35, 0.6), 0.42, 0.05, 0.04, 0.75, 4, 0);
    if (P) { const c = this.bloodC ||= [0.55, 0.04, 0.03]; for (let i = 0; i < Math.round(7 * k); i++) P.spark(p[0], p[1], p[2], d[0] * rnd(1, 3) + rnd(-1.6, 1.6), rnd(0.5, 3), d[2] * rnd(1, 3) + rnd(-1.6, 1.6), rnd(0.3, 0.55), 0.03, c, 0, 14, 0); }
  }
  // an explosion at p, radius R, timed in layers (Saltline's K(): flash, core, fire lobes, soot, sparks, ground ring, dust, debris,
  // scorch): a white-hot flash (~70 ms) and the world lit; a fireball of alpha-blended lobes that is white-yellow at the core, orange,
  // red-rimmed, and cools into sooty smoke over ~0.5 s; a dark smoke column that keeps rising for 4-6 s; a shock ring and a dust
  // skirt in the ground's own colour racing out along the floor; sparks; chunks of the blocks around thrown out; scorch on the faces
  explode(p, R, world, near) {
    const P = this.g.skills && this.g.skills.pool, q = this.q, FX = this.g.fx;
    this.flash(p, R * 4.5, 3.0, 1.7, 0.7); this.flashHold = 0.12;
    // the ground under the blast: its block and its dust colour
    let gb = 0, gy = p[1]; if (world) for (let d = 0; d <= 3; d++) { const b = world.get(Math.floor(p[0]), Math.floor(p[1]) - d, Math.floor(p[2])); if (b > 0 && SOLID[b]) { gb = b; gy = Math.floor(p[1]) - d + 1; break; } }
    const LC = FX && FX.layerColor, top = gb && LC ? LC[FACE_LAYER[gb * 6 + 3]] : null, dc = this.dustC ||= [0.5, 0.45, 0.38];
    if (top) { dc[0] = top[0] * 0.9 + 0.05; dc[1] = top[1] * 0.9 + 0.05; dc[2] = top[2] * 0.9 + 0.05; } else { dc[0] = 0.5; dc[1] = 0.45; dc[2] = 0.38; }
    const near0 = p[1] - gy < R * 0.6;
    if (P) { const wc = this.whiteC ||= [1.6, 1.4, 1.1]; P.glow(p[0], p[1] + 0.4, p[2], R * 0.4, R * 1.5, 0.08, wc); P.glow(p[0], p[1] + 0.5, p[2], R * 0.8, R * 2.0, 0.22, this.warmC ||= [0.55, 0.26, 0.08]); }
    // fireball: a few big slow lobes at the core, faster tongues round them
    const nf = Math.round(14 * q) + 8;
    for (let i = 0; i < nf; i++) { const a = Math.random() * 6.28, e = rnd(-0.1, 1), s = i < 6 ? rnd(0.4, 1.2) : rnd(2.5, 6.5), ch = Math.sqrt(1 - e * e);
      this.fire(p[0] + rnd(-0.25, 0.25) * R * 0.3, p[1] + 0.3 + rnd(0, 0.3) * R * 0.3, p[2] + rnd(-0.25, 0.25) * R * 0.3, Math.cos(a) * s * ch, e * s + 0.6, Math.sin(a) * s * ch, R * 0.25, R * (i < 6 ? rnd(0.75, 1.0) : rnd(0.4, 0.65)), i < 6 ? rnd(1.1, 1.5) : rnd(0.7, 1.1), i < 6 ? rnd(0.6, 0.75) : rnd(0.45, 0.6), 2.2); }
    // smoke column: soot puffs born inside the fireball that rise and spread (they fade in as the fire cools)
    for (let i = 0; i < Math.round(12 * q) + 6; i++) { const a = Math.random() * 6.28, s = rnd(0.3, 1.4), g = rnd(0.14, 0.24);
      this.puff(p[0] + Math.cos(a) * R * 0.2, p[1] + rnd(0.3, 1.2) * R * 0.4, p[2] + Math.sin(a) * R * 0.2, Math.cos(a) * s, rnd(1.5, 3.5), Math.sin(a) * s, R * 0.35, R * rnd(1.0, 1.6), rnd(4.0, 6.0), g, g * 0.93, g * 0.86, 0.88, 1.6, rnd(0.3, 0.7), 0.15, 0.28); }   // fades in as the fire cools (~1.3 s)
    if (near0) {
      // dust skirt: crisp puffs of the ground's colour racing out along the floor
      for (let i = 0; i < Math.round(12 * q) + 4; i++) { const a = i / 16 * 6.28 + rnd(-0.2, 0.2), s = rnd(6, 11); this.puff(p[0] + Math.cos(a) * 0.4, gy + 0.25, p[2] + Math.sin(a) * 0.4, Math.cos(a) * s, rnd(0.3, 1.2), Math.sin(a) * s, 0.35, R * rnd(0.55, 0.8), rnd(1.0, 1.7), dc[0], dc[1], dc[2], 0.85, 3.2, 0.1, 0.6); }
      if (P) P.ring(2, p[0], gy + 0.08, p[2], 0, 0.5, R * 2.3, 0.26, 0.32, this.ringC ||= [1.0, 0.7, 0.4]);
    }
    if (P) { const hot = this.hotC ||= [1, 0.62, 0.25]; for (let i = 0; i < Math.round(34 * q) + 10; i++) { const a = Math.random() * 6.28, e = rnd(-0.1, 1), s = rnd(7, 18); P.spark(p[0], p[1] + 0.3, p[2], Math.cos(a) * s * Math.sqrt(1 - e * e), e * s, Math.sin(a) * s * Math.sqrt(1 - e * e), rnd(0.35, 0.9), 0.035, hot, 0, 12, 0.06); } }
    // debris: chunks of the ground block and of the blocks round the blast
    if (FX && FX.chips) {
      if (gb) FX.chips(p[0], gy, p[2], 0, 1, 0, gb, Math.round(14 * q) + 6, 7, 0.13, 2.2);
      if (world) for (let i = 0, got = 0; i < 10 && got < 2; i++) { const b = world.get(Math.floor(p[0] + rnd(-2, 2)), Math.floor(p[1] + rnd(-1, 2)), Math.floor(p[2] + rnd(-2, 2))); if (b > 0 && b !== gb && SOLID[b]) { FX.chips(p[0], p[1] + 0.3, p[2], 0, 0.7, 0, b, Math.round(6 * q) + 2, 8, 0.11, 2.0); got++; } }
    }
    if (world) {   // scorch on the solid faces within reach of the centre (top faces and walls), up to 6
      let n = 0; const cx = Math.floor(p[0]), cy = Math.floor(p[1]), cz = Math.floor(p[2]);
      for (let dy = -2; dy <= 1 && n < 6; dy++) for (let dz = -2; dz <= 2 && n < 6; dz++) for (let dx = -2; dx <= 2 && n < 6; dx++) {
        const x = cx + dx, y = cy + dy, z = cz + dz, b = world.get(x, y, z); if (!(b > 0 && SOLID[b])) continue;
        if (world.get(x, y + 1, z) === 0 && (dx * dx + dz * dz + dy * dy) <= 5 && Math.random() < 0.6) { this.decal(x + 0.5 + rnd(-0.2, 0.2), y + 1, z + 0.5 + rnd(-0.2, 0.2), 0, 1, 0, 1, rnd(1.2, 1.9)); n++; }
      }
    }
    void near;
  }
  // ---- projectiles from the server -----------------------------------------------------------------------------------------
  proj(m) {
    let R = this.rk.find(r => r.id === m.id); if (!R) R = this.rk.find(r => r.id < 0 && r.kind === (m.k === 'bomb' ? 'bomb' : 'rocket')) || this.rk.find(r => r.kind === (m.k === 'bomb' ? 'bomb' : 'rocket'));
    R.id = m.id; R.p.set(m.o[0], m.o[1], m.o[2]); R.v.set(m.v[0], m.v[1], m.v[2]); R.tp.copy(R.p); R.at = 0; R.m.visible = true; R.guided = m.k === 'guided_missile'; R.mine = m.who === this.g.myId;
    return R;
  }
  projp(m) { const R = this.rk.find(r => r.id === m.id); if (!R) return; R.tp.set(m.p[0], m.p[1], m.p[2]); R.v.set(m.v[0], m.v[1], m.v[2]); R.at = 0; }
  projEnd(m) { const R = this.rk.find(r => r.id === m.id); if (R) { R.id = -1; R.m.visible = false; } }
  // ---- per frame ----------------------------------------------------------------------------------------------------------------
  update(dt, cam) {
    this.t += dt; const world = this.g.world, U = this.g.W.u;
    // tint for the unlit pieces: the view model's light at the eye (sky x key, plus torch)
    const vm = this.g.vm, L = vm && vm.lit ? vm.lit : null, lum = L ? Math.min(1.1, 0.25 + 0.75 * L.sky * (0.5 + 0.5 * L.key) + 0.5 * L.blk) : 1; this.light.set(lum, lum * 0.98, lum * 0.95);
    // tracers
    let top = 0;
    for (let i = 0; i < NT; i++) {
      if (this.tl[i] < 0) continue; const k = i * 8, L0 = this.ta[k + 6], sp = this.ta[k + 7]; this.tl[i] += dt; const head = this.tl[i] * sp;
      const len = Math.min(L0, Math.max(2.5, sp * 0.05)), tail = Math.max(0, head - len);
      if (tail >= L0) { this.tl[i] = -1; this._m.makeScale(0, 0, 0); this.tr.setMatrixAt(i, this._m); continue; }
      const h = Math.min(head, L0); this._v.set(this.ta[k + 3], this.ta[k + 4], this.ta[k + 5]); this._q.setFromUnitVectors(this._z, this._v);
      const w = 0.03 + 0.0012 * h; this._m.compose(this._v2.set(this.ta[k] + this._v.x * h, this.ta[k + 1] + this._v.y * h, this.ta[k + 2] + this._v.z * h), this._q, this._s.set(w, w, Math.max(0.01, h - tail)));
      this.tr.setMatrixAt(i, this._m); top = i + 1;
    }
    this.tr.count = top; if (top) this.tr.instanceMatrix.needsUpdate = true;
    // shells
    let nb = 0, nr = 0; const shc = this.shB.material.color; shc.setRGB(this.light.x, this.light.y, this.light.z); this.shR.material.color.copy(shc);
    for (const S of this.sh) {
      if (!S.on) continue; S.age += dt; if (S.age > 4.7) { S.on = false; continue; }
      if (!S.rest) {
        S.v.y -= 11 * dt; const nx = S.p.x + S.v.x * dt, ny = S.p.y + S.v.y * dt, nz = S.p.z + S.v.z * dt;
        const b = world.get(Math.floor(nx), Math.floor(ny - 0.01), Math.floor(nz));
        if (b > 0 && SOLID[b]) {
          const by = Math.floor(ny - 0.01) + 1;
          if (S.p.y >= by - 0.02) { S.p.y = by + 0.006; S.v.y = -S.v.y * rnd(0.32, 0.48); S.v.x *= 0.6; S.v.z *= 0.6; S.w.multiplyScalar(0.55); if (Math.abs(S.v.y) > 0.6 && this.g.gunAudio) this.g.gunAudio.shellBounce(S.p, S.red); if (Math.abs(S.v.y) < 0.5) { S.rest = true; this._e.set(Math.PI / 2, Math.random() * 6.28, 0); S.q.setFromEuler(this._e); } }
          else { S.v.x *= -0.4; S.v.z *= -0.4; }
        } else S.p.set(nx, ny, nz);
        this._q.setFromEuler(this._e.set(S.w.x * dt, S.w.y * dt, S.w.z * dt)); S.q.multiply(this._q);
      }
      const k = S.age > 4 ? Math.max(0, 1 - (S.age - 4) / 0.7) : 1, s = S.s * k; this._m.compose(S.p, S.q, this._s.set(s, s, s));
      if (S.red) this.shR.setMatrixAt(nr++, this._m); else this.shB.setMatrixAt(nb++, this._m);
    }
    this.shB.count = nb; this.shR.count = nr; if (nb) this.shB.instanceMatrix.needsUpdate = true; if (nr) this.shR.instanceMatrix.needsUpdate = true;
    // decals: fade after 25 s; 8 per frame are checked against their block (dug out: gone)
    if (this.dTop) {
      const a = this.dA.array; let ch = false;
      for (let i = 0; i < this.dTop; i++) { if (this.dage[i] < 0) continue; this.dage[i] += dt; const f = this.dage[i] > 25 ? Math.max(0, 1 - (this.dage[i] - 25) / 5) : 1; if (f !== a[i * 4 + 2]) { a[i * 4 + 2] = f; ch = true; } if (f <= 0) this.dage[i] = -1; }
      for (let j = 0; j < 8; j++) { const i = this.dScan = (this.dScan + 1) % this.dTop; if (this.dage[i] < 0) continue; const b = world.get(this.dcell[i * 3], this.dcell[i * 3 + 1], this.dcell[i * 3 + 2]); if (b === 0) { this.dage[i] = -1; a[i * 4 + 2] = 0; ch = true; } }
      if (ch) this.dA.needsUpdate = true;
    }
    // smoke and fire
    this.sm.mesh.material.uniforms.uLight.value.copy(this.light);
    this._bb(this.sm, this.smP, dt); this._bb(this.fi, this.fiP, dt);
    // rockets / bombs: lerp toward the server's position, smoke puffs behind
    for (const R of this.rk) {
      if (R.id < 0) continue; R.at += dt;
      R.tp.x += R.v.x * dt; R.tp.y += R.v.y * dt; R.tp.z += R.v.z * dt; if (R.kind === 'bomb') R.v.y -= 22 * dt;
      R.p.lerp(R.tp, Math.min(1, dt * 14)); R.m.position.copy(R.p);
      if (R.kind === 'rocket') { const l = R.v.length(); if (l > 0.1) { this._v.copy(R.v).divideScalar(l); R.m.quaternion.setFromUnitVectors(this._z, this._v); }
        R.puff -= dt; if (R.puff <= 0) { R.puff = 0.018; this.puff(R.p.x - R.v.x * 0.012, R.p.y - R.v.y * 0.012, R.p.z - R.v.z * 0.012, rnd(-0.3, 0.3), rnd(0.1, 0.5), rnd(-0.3, 0.3), 0.12, rnd(0.6, 0.9), rnd(1.2, 2.0), 0.78, 0.76, 0.72, 0.65, 1.5, 0.3); this.flash([R.p.x, R.p.y, R.p.z], 5, 1.2, 0.7, 0.3); }
      } else { R.m.rotation.x += dt * 9; R.m.rotation.z += dt * 5; R.puff -= dt; const P = this.g.skills && this.g.skills.pool; if (R.puff <= 0 && P) { R.puff = 0.05; P.spark(R.p.x, R.p.y + 0.14, R.p.z, rnd(-0.8, 0.8), rnd(0.8, 1.8), rnd(-0.8, 0.8), 0.3, 0.025, this.hotC ||= [1, 0.62, 0.25], 0, 6, 0); } }
      if (R.at > 3) { R.id = -1; R.m.visible = false; }
    }
    // world flash: decays in ~60 ms (blasts hold 120 ms first)
    if (this.flashHold > 0) this.flashHold -= dt; else this.flashC.multiplyScalar(Math.exp(-dt * 38));
    if (this.flashC.x + this.flashC.y + this.flashC.z < 0.01) this.flashC.set(0, 0, 0);
    if (U.uFlashP) { U.uFlashP.value.copy(this.flashP); U.uFlashC.value.copy(this.flashC); }
    void cam;
  }
  _bb(B, L, dt) {
    const P = B.P.array, C = B.C.array, K = B.K.array; let n = 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; if (p.age < 0) continue; p.age += dt; if (p.age >= p.life) { p.age = -1; continue; }
      const u = p.age / p.life, e = Math.exp(-p.drag * dt); p.vx *= e; p.vz *= e; p.vy = p.vy * e + p.rise * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const s = p.s0 + (p.s1 - p.s0) * (1 - (1 - u) * (1 - u)), a = p.a * Math.min(1, B === this.fi ? u * 30 : u / p.fin) * (B === this.fi ? 1 - u * u : (1 - u) * (1 - 0.5 * u));   // a lobe pops in at once and thins as smoke; dust keeps its body
      P[n * 4] = p.x; P[n * 4 + 1] = p.y; P[n * 4 + 2] = p.z; P[n * 4 + 3] = s; C[n * 4] = B === this.fi ? Math.max(0, 1 - u / p.cool) : p.r; C[n * 4 + 1] = p.g; C[n * 4 + 2] = p.b; C[n * 4 + 3] = a; K[n * 3] = p.rot + u * 0.3; K[n * 3 + 1] = p.seed; K[n * 3 + 2] = p.crisp; n++;
    }
    B.mesh.geometry.instanceCount = n; if (n) { B.P.needsUpdate = true; B.C.needsUpdate = true; B.K.needsUpdate = true; }
  }
}
