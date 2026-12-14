// M8 first-person gun: the gun is the primary object, both arms follow it (Saltline-style view model). Poses (hip, ADS, sprint,
// reload) are blended and pushed around by damped springs (kick back, muzzle climb, yaw, roll, mouse sway, jump/land, bumps);
// moving parts (slide, bolt, pump, magazine, rocket) run on the shot and on the reload timeline the server set; the right hand
// stays on the grip (it leaves for the sniper's bolt), the left hand rides the handguard and does the reload choreography in the
// gun's frame. A procedural additive muzzle flash, a point light on the gun, a red dot in the reflex sight. All in the view-model
// scene (its own camera, fov 60) so the gun never clips into walls; muzzle and ejection points are converted to the world with
// the FOV correction. No allocation per frame: every scratch object is made once.
import * as THREE from '../../vendor/three.module.min.js?v=20261214c';
import { ArmRig, ARM_LEN, P as AP, POSES } from './arm.js?v=20261214c';
import { buildGun, buildAttachment } from './gun-models.js?v=20261214c';
import { GUNS } from '../shared/data/guns.js?v=20261214c';

const V3 = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4;
const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const sstep = (a, b, x) => { x = clamp01((x - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); };   // smootherstep
const ease = (x, t, r, dt) => t + (x - t) * Math.exp(-r * dt);
// a damped spring { x, v, k, c } stepped in 8 ms slices (Saltline's integrator)
const spring = (k, c) => ({ x: 0, v: 0, k, c });
function stepSpring(s, target, dt) { let h = dt; while (h > 1e-6) { const d = Math.min(0.008, h); s.v += ((target - s.x) * s.k - s.v * s.c) * d; s.x += s.v * d; h -= d; } }

// per gun: hip pose (bore origin in camera space, rotation), ADS distance, how hard each shot kicks the model, sprint pose
const LOOK = {
  gun_pistol: { hip: [0.14, -0.14, -0.38], rot: [0.02, 0.04, -0.02], ads: 0.36, kick: 1.0, climb: 1.3, sprint: [-0.04, -0.03, 0.05, -0.55, 0.5, 0.3] },
  gun_rifle: { hip: [0.15, -0.15, -0.32], rot: [0.02, 0.03, -0.03], ads: 0.2, kick: 1.0, climb: 1.0, sprint: [-0.03, 0.0, 0.03, -0.05, 0.62, 0.26] },
  gun_sniper: { hip: [0.15, -0.16, -0.35], rot: [0.02, 0.03, -0.03], ads: 0.19, kick: 2.2, climb: 2.0, sprint: [-0.03, 0.0, 0.03, -0.05, 0.62, 0.26] },
  gun_shotgun: { hip: [0.15, -0.15, -0.32], rot: [0.02, 0.03, -0.03], ads: 0.4, kick: 2.4, climb: 2.2, sprint: [-0.03, 0.0, 0.03, -0.05, 0.62, 0.26] },
  gun_launcher: { hip: [0.2, -0.15, -0.16], rot: [0.02, 0.03, -0.02], ads: 0.12, kick: 2.0, climb: 1.4, sprint: [-0.03, -0.02, 0.05, -0.15, 0.4, 0.15], shoulder: true },
};
// right hand on the grip: the held frame = gun · T(grip) · Rx(-rake); left hand on the support point, the handle axis along -z
const R_HELD = new M4(), L_HELD = new M4();
// the left hand's frame on the support point (tuned on the shot sheet); exported so the sheet tool can try values
export const LH = { rx: 1.186, rz: -0.381, ry: 0.192, dx: 0.002, dy: 0.042,   // fitted by tools/m8-hands-fit.mjs (palm to the handguard, handle along the barrel, elbow down-left-back)
  prx: 0.25, pry: -0.55, prz: 0.35, px: -0.026, py: -0.005, pz: 0.004 };

// the muzzle flash: six additive quads (two star bursts, two forward jets, side spikes, a core) drawn by one procedural shader
function flashMesh() {
  const pos = [], uv = [], typ = [];
  const quad = (pts, t) => { const base = pos.length / 3; for (const p of pts) pos.push(...p); uv.push(0, 0, 1, 0, 1, 1, 0, 1); typ.push(t, t, t, t); return base; };
  const idx = [];
  const add = (pts, t) => { const b = quad(pts, t); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  const sq = (s, z) => [[-s, -s, z], [s, -s, z], [s, s, z], [-s, s, z]];
  add(sq(0.09, -0.02), 0); add(sq(0.065, -0.07), 0);
  add([[-0.04, 0, 0.0], [0.04, 0, 0.0], [0.04, 0, -0.32], [-0.04, 0, -0.32]], 1); add([[0, -0.04, 0.0], [0, 0.04, 0.0], [0, 0.04, -0.32], [0, -0.04, -0.32]], 1);
  add([[-0.12, -0.022, -0.03], [0.12, -0.022, -0.03], [0.12, 0.022, -0.03], [-0.12, 0.022, -0.03]], 2);
  add(sq(0.04, -0.005), 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aType', new THREE.Float32BufferAttribute(typ, 1)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uInt: { value: 0 }, uSeed: { value: 0 }, uJet: { value: 1 }, uTint: { value: new V3(1, 0.62, 0.25) } },
    vertexShader: `attribute float aType; varying vec2 vUv; varying float vT; void main(){ vUv = uv; vT = aType; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uInt, uSeed, uJet; uniform vec3 uTint; varying vec2 vUv; varying float vT;
      float h(float n){ return fract(sin(n * 91.7 + uSeed) * 43758.5453); }
      void main(){
        vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = atan(p.y, p.x), I = 0.0;
        if (vT < 0.5) { float n = 5.0 + floor(h(1.0) * 4.0); float petal = pow(abs(cos(a * n * 0.5 + h(2.0) * 6.28)), 10.0 + h(3.0) * 8.0); I = smoothstep(1.0, 0.0, r / (0.16 + 0.84 * petal)) * (0.55 + 0.45 * h(floor(a * n * 0.5 / 3.1416 + 0.5) + 4.0)); }
        else if (vT < 1.5) { float x = abs(p.x), y = vUv.y; float w = mix(0.9, 0.08, y) * (0.7 + 0.3 * sin(y * 23.0 + uSeed)); I = smoothstep(w, 0.0, x) * smoothstep(1.0, 0.25, y) * smoothstep(0.0, 0.05, y) * uJet; }
        else if (vT < 2.5) { float x = abs(p.x); I = smoothstep(1.0, 0.1, x) * smoothstep(1.0, 0.0, abs(p.y) * (1.6 + x * 2.0)) * 0.8; }
        else { I = pow(clamp(1.0 - r, 0.0, 1.0), 2.2) * 1.1; }
        vec3 c = mix(uTint * vec3(1.0, 0.85, 0.75), vec3(1.0, 0.9, 0.7), clamp(I * I * 0.5 - 0.15, 0.0, 1.0)) * I * uInt;   // orange petals, a yellow-white heart only where the petals overlap
        gl_FragColor = vec4(c, 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, forceSinglePass: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 10; m.visible = false; return m;
}
// Surface detail without textures (Saltline's onBeforeCompile micro detail): the fragment shader gets the gun-frame position and
// adds wood grain running along the stock (rings warped by a low noise), a fine stipple on parkerized steel, and a cool rim on
// grazing faces so a dark gun separates from a dark background. One program per material kind; no per-frame work.
const NOISE_GLSL = `float gvH(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float gvN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(gvH(i), gvH(i + vec3(1,0,0)), f.x), mix(gvH(i + vec3(0,1,0)), gvH(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(gvH(i + vec3(0,0,1)), gvH(i + vec3(1,0,1)), f.x), mix(gvH(i + vec3(0,1,1)), gvH(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
export function gunSurface(mat, kind) {
  mat.userData.rim = { value: kind === 'wood' ? 0.1 : kind === 'brass' ? 0.06 : kind === 'dark' ? 0.1 : 0.16 };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uRim = mat.userData.rim;
    sh.vertexShader = 'varying vec3 vGp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGp = position;');
    let detail = '';
    if (kind === 'wood') detail = `{ float w = gvN(vec3(vGp.z * 9.0, vGp.y * 30.0, vGp.x * 30.0)); float ring = sin((vGp.y * 260.0 + vGp.x * 120.0) + w * 9.0);
        float streak = gvN(vec3(vGp.z * 3.0, vGp.y * 420.0, vGp.x * 420.0));
        diffuseColor.rgb *= 0.8 + 0.16 * smoothstep(-0.6, 0.9, ring) + 0.12 * streak; }`;
    else if (kind === 'steel') detail = `{ float n = gvN(vGp * 700.0) * 0.6 + gvN(vGp * 90.0) * 0.4; diffuseColor.rgb *= 0.9 + 0.16 * n; }`;
    else if (kind === 'dark') detail = `{ float n = gvN(vGp * 500.0); diffuseColor.rgb *= 0.88 + 0.2 * n; }`;
    sh.fragmentShader = 'varying vec3 vGp; uniform float uRim;\n' + NOISE_GLSL + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + detail)
      .replace('#include <opaque_fragment>', `{ float rim = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
        outgoingLight += (ambientLightColor + vec3(0.5, 0.58, 0.7)) * rim * uRim * (0.35 + diffuseColor.rgb); }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'gunsurf-' + kind; return mat;
}
// the reflex sight's dot: a soft red disc on the window (drawn over the glass)
function dotMesh() {
  const mat = new THREE.ShaderMaterial({ uniforms: { uOn: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float uOn; varying vec2 vUv; void main(){ float r = length(vUv - 0.5) * 2.0; float d = smoothstep(0.16, 0.05, r) * 2.2 + smoothstep(1.0, 0.0, r) * 0.08; gl_FragColor = vec4(vec3(1.0, 0.12, 0.08) * d * uOn, 1.0); }',
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 0.018), mat); m.renderOrder = 6; return m;
}

// a point between a and b written into R.x/y/z (module level: a closure made per frame in _reloadPath was garbage)
function lerp3(R, ax, ay, az, bx, by, bz, t) { R.x = ax + (bx - ax) * t; R.y = ay + (by - ay) * t; R.z = az + (bz - az) * t; }
export class GunView {
  constructor(vm) {
    this.vm = vm; this.key = null; this.root = new THREE.Group(); this.root.visible = false; vm.root.add(this.root);
    this.gun = new THREE.Group(); this.root.add(this.gun); this.gun.rotation.order = 'YXZ';
    this.mats = {
      // steel at metalness .4: enough diffuse that the vertex colours (parts, worn edges) read, enough reflection to look like metal
      steel: gunSurface(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, metalness: 0.4, roughness: 0.4 }), 'steel'),
      brass: gunSurface(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, metalness: 0.85, roughness: 0.3 }), 'brass'),
      wood: gunSurface(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, metalness: 0.0, roughness: 0.48 }), 'wood'),
      dark: gunSurface(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, metalness: 0.0, roughness: 0.8 }), 'dark'),
      glass: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, metalness: 0.4, roughness: 0.06, transparent: true, opacity: 0.55, depthWrite: false }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    };
    this.parts = {}; this.built = new Map();   // gun key -> { group, parts: { name: Group }, pts }
    this.att = {}; this.attMeshes = new Map();
    // the left arm: a second rig drawn mirrored (scale x −1: three flips the winding for a negative determinant)
    this.leftG = new THREE.Group(); this.leftG.scale.x = -1; this.root.add(this.leftG); this.left = new ArmRig(); this.left.ext = true; this.leftG.add(this.left.pivot);
    this.left.setPose('gunL', true);
    this.flash = flashMesh(); this.light = new THREE.PointLight(0xffb060, 0, 1.6, 1.6); vm.scene.add(this.light);
    this.dot = dotMesh(); this.dot.visible = false;
    // springs (Saltline weapon.md §3)
    this.kZ = spring(520, 30); this.kP = spring(380, 26); this.kY = spring(300, 22); this.kR = spring(300, 20);
    this.swY = spring(110, 15); this.swP = spring(110, 15); this.jY = spring(140, 13); this.jP = spring(140, 13); this.bump = spring(600, 30);
    this.ads = 0; this.adsLin = 0; this.sprint = 0; this.t = 0; this.bobP = 0; this.bobA = 0; this.flashT = 0; this.flashDur = 0.05;
    this.shotT = 9; this.cycleT = 9; this.reloadT = -1; this.reloadDur = 0; this.reloadKind = null; this.drawT = 1; this.empty = false; this.roundIn = true;
    this.look = { dx: 0, dy: 0 }; this.adsTime = 0.2; this.wantAds = false; this.reticle = 'iron'; this.scoped = false;
    // scratch
    this._m = new M4(); this._m2 = new M4(); this._m3 = new M4(); this._v = new V3(); this._v2 = new V3(); this._q = new Q(); this._q2 = new Q(); this._e = new THREE.Euler(0, 0, 0, 'YXZ'); this._s = new V3(1, 1, 1);
    this._mx = new M4().makeScale(-1, 1, 1); this._chain = new M4(); this._chainL = new M4();
    this.muzzleWorld = new V3(); this.ejectWorld = new V3(); this.ejectDir = new V3();
  }
  // ---- building --------------------------------------------------------------------------------------------------------------
  _mesh(geo, mat) { const m = new THREE.Mesh(geo, this.mats[mat]); m.frustumCulled = false; return m; }
  _build(key) {
    let B = this.built.get(key); if (B) return B;
    const src = buildGun(key), group = new THREE.Group(), parts = {};
    for (const p in src.parts) { const g = new THREE.Group(); for (const m in src.parts[p]) g.add(this._mesh(src.parts[p][m], m)); parts[p] = g; group.add(g); }
    for (const k of ['slide', 'bolt', 'mag', 'pump', 'round', 'irons', 'brake', 'shell']) if (!parts[k]) { parts[k] = new THREE.Group(); group.add(parts[k]); }
    parts.magBase = parts.mag.position.clone();
    B = { group, parts, pts: src.pts, tris: src.tris }; this.built.set(key, B); return B;
  }
  _attMesh(key) {
    let g = this.attMeshes.get(key); if (g) return g;
    const src = buildAttachment(key); g = new THREE.Group(); for (const p in src.parts) for (const m in src.parts[p]) g.add(this._mesh(src.parts[p][m], m)); g.userData.info = src.info; this.attMeshes.set(key, g); return g;
  }
  // show a gun (key) with its attachments; null hides
  show(key, att = {}) {
    if (!key) { this.hide(); return; }
    const B = this._build(key);
    if (this.key !== key) {
      if (this.cur) this.gun.remove(this.cur.group);
      this.cur = B; this.key = key; this.gun.add(B.group); this.L = LOOK[key]; this.G = GUNS[key];
      this.drawT = 0; this.reloadT = -1; this.shotT = 9; this.cycleT = 9; this.adsLin = 0; this.ads = 0;
      for (const s of [this.kZ, this.kP, this.kY, this.kR, this.swY, this.swP, this.jY, this.jP, this.bump]) { s.x = 0; s.v = 0; }
      B.group.add(this.flash); this.flash.position.set(...B.pts.muzzle);
      this.att = null;
    }
    this.setAtt(att || {}); this.root.visible = true; this.vm.rig.ext = true; this.vm.rig.setPose('gun', true); this.left.setPose('gunL', true);
  }
  hide() { if (!this.key) return; this.root.visible = false; this.key = null; this.light.intensity = 0; this.vm.rig.ext = false; if (this.cur) { this.gun.remove(this.cur.group); this.cur = null; } this.setScope(false); }
  get active() { return !!this.key; }
  setAtt(att) {
    const sig = JSON.stringify(att || {}); if (this.att && this.attSig === sig) return; this.attSig = sig; this.att = { ...att };
    const B = this.cur, P = B.pts; for (const g of this.attMeshes.values()) if (g.parent) g.parent.remove(g);
    if (this.dot.parent) this.dot.parent.remove(this.dot);
    let sightY = P.sightY; this.reticle = 'iron';
    if (att.optic) { const g = this._attMesh(att.optic); g.position.set(...P.optic); B.group.add(g); const top = att.optic === 'att_scope2' ? 0.024 : 0.018; sightY = P.optic[1] + top; this.reticle = att.optic === 'att_scope2' ? 'dot' : 'scope'; if (att.optic === 'att_scope2') { this.dot.position.set(0, 0.024, -0.0115); g.add(this.dot); this.dot.visible = true; } }
    B.parts.irons.visible = !att.optic;
    if (att.muzzle && P.muzzleMount) { const g = this._attMesh(att.muzzle); g.position.set(...P.muzzleMount); B.group.add(g); B.parts.brake.visible = false; this.flash.position.set(P.muzzleMount[0], P.muzzleMount[1], P.muzzleMount[2] - g.userData.info.len); }
    else { B.parts.brake.visible = true; this.flash.position.set(...P.muzzle); }
    if (att.stock && P.stockMount) { const g = this._attMesh(att.stock); g.position.set(...P.stockMount); B.group.add(g); }
    B.parts.mag.scale.set(1, att.mag ? 1.45 : 1, 1); B.parts.mag.position.set(0, att.mag ? (P.mag[1] * 0.45) : 0, 0);   // a longer magazine hangs lower
    this.sightY = sightY; this.muzzleLocal = this.flash.position.clone();
  }
  // the scope overlay takes over at full ADS with a ×4/×8 scope: the model hides (the caller draws the reticle)
  setScope(on) { this.scoped = on; this.gun.visible = !on; this.vm.arm.visible = !on; this.leftG.visible = !on; }

  // ---- events ------------------------------------------------------------------------------------------------------------------
  // a shot: kick the springs, cycle the action, flash. silenced: a small flash. returns nothing; the caller asks muzzleWorld after update
  fire(silenced, empty) {
    const L = this.L, a = 1 - 0.4 * this.ads, bt = 1 - 0.45 * this.ads;
    this.kZ.v += 1.5 * a * L.kick * 10; this.kP.v += 1.5 * bt * L.climb * 10; this.kY.v += (Math.random() - 0.5) * bt * 10; this.kR.v += (Math.random() - 0.5) * 1.8 * bt * 10;
    this.shotT = 0; this.empty = !!empty;
    if (this.G.bolt || this.G.pump) this.cycleT = 0;   // the sniper's bolt and the shotgun's pump run after the shot
    if (this.key === 'gun_launcher') this.roundIn = false;
    const k = silenced ? 0.18 : 1; this.flashDur = 0.036 + Math.random() * 0.02; this.flashT = this.flashDur * (silenced ? 0.6 : 1); this.flashK = k;
    const u = this.flash.material.uniforms; u.uSeed.value = Math.random() * 100; u.uJet.value = (0.6 + Math.random() * 0.6) * k; this.flash.rotation.z = (Math.random() - 0.5) * 0.6;
    const s = (0.8 + Math.random() * 0.5) * (1 - 0.38 * this.ads) * (this.key === 'gun_pistol' ? 0.7 : this.key === 'gun_shotgun' ? 1.35 : this.key === 'gun_sniper' ? 1.3 : this.key === 'gun_launcher' ? 1.8 : 1) * (silenced ? 0.45 : 1);
    this.flash.scale.set(s, s, s * (0.8 + Math.random() * 0.5));
  }
  dry() { this.bump.v -= 0.8; }
  // a reload of T seconds from the server: kind 'mag' | 'shell' | 'rocket'; empty = from an empty mag (adds the rack)
  reload(T, empty, perShell, n) { this.reloadT = 0; this.reloadDur = T; this.reloadEmpty = !!empty; this.reloadShells = perShell ? n : 0; this.reloadKind = perShell ? 'shell' : this.key === 'gun_launcher' ? 'rocket' : 'mag'; }
  reloadDone() { if (this.reloadFreeze != null) return; this.reloadT = -1; if (this.key === 'gun_launcher') this.roundIn = true; }
  cancelReload() { this.reloadT = -1; }
  mouse(dx, dy) { this.look.dx += dx; this.look.dy += dy; }
  land(v) { this.jY.v -= Math.min(0.6, v * 0.06) * 10; this.jP.v -= Math.min(0.3, v * 0.03) * 10; }

  // ---- per frame ---------------------------------------------------------------------------------------------------------------
  // st: { ads (bool wanted), sprint (bool), speed (m/s), air (bool), vy, firing (bool) }; worldCam: the world camera (FOV correction)
  update(dt, st, worldCam) {
    if (!this.key) return; if (this.freezeAt != null && this.shotT >= this.freezeAt) dt = 0;   // shot tools: stop the view model mid-shot
    this.t += dt; const L = this.L, B = this.cur, P = B.pts, G = this.G;
    const reloading = this.reloadT >= 0, cycling = this.cycleT < (G.bolt || G.pump || 0);
    // ADS: linear over the gun's ADS time, eased with smootherstep; no ADS while reloading or sprinting
    const want = st.ads && !reloading && this.sprint < 0.35 && this.drawT >= 0.6;
    this.adsLin = clamp01(this.adsLin + (want ? 1 : -1) * dt / Math.max(0.05, this.adsTime)); this.ads = sstep(0, 1, this.adsLin);
    this.sprint = ease(this.sprint, st.sprint && !st.firing && !want && !reloading ? 1 : 0, 9, dt);
    this.drawT = Math.min(1, this.drawT + dt / 0.42); this.shotT += dt; this.cycleT += dt;
    if (reloading) this.reloadT = this.reloadFreeze != null ? this.reloadFreeze * this.reloadDur : this.reloadT + dt;   // shot tools pin a reload fraction
    // springs: sway from the mouse, jump/land, idle targets 0
    const pe = 1 - 0.6 * this.ads, lx = Math.max(-0.2, Math.min(0.2, this.look.dx * 0.0022)), ly = Math.max(-0.2, Math.min(0.2, this.look.dy * 0.0022)); this.look.dx = this.look.dy = 0;
    this.swY.v += lx * 3.2 * pe * 60 * dt * 10; this.swP.v += ly * 2.6 * pe * 60 * dt * 10;
    stepSpring(this.kZ, 0, dt); stepSpring(this.kP, 0, dt); stepSpring(this.kY, 0, dt); stepSpring(this.kR, 0, dt); stepSpring(this.swY, 0, dt); stepSpring(this.swP, 0, dt); stepSpring(this.bump, 0, dt);
    stepSpring(this.jY, st.air ? Math.max(-0.02, Math.min(0.024, -st.vy * 0.0045)) : 0, dt); stepSpring(this.jP, st.air ? Math.max(-0.06, Math.min(0.06, st.vy * 0.012)) : 0, dt);
    // walk bob and idle breathing
    const moving = st.speed > 0.3 && !st.air; this.bobA = ease(this.bobA, moving ? clamp01(st.speed / 4.3) : 0, 8, dt); if (moving) this.bobP += dt * (5.2 + st.speed * 1.55);
    const yr = this.bobA * (1 - 0.88 * this.ads) * (1 + this.sprint * 1.4), Pp = this.bobP, te = 1 - 0.7 * this.ads, tt = this.t;
    const bobX = Math.sin(Pp) * 0.006 * yr + Math.sin(tt * 0.85 + 1) * 0.0012 * te, bobY = (Math.sin(2 * Pp) * 0.0042 - Math.pow(0.5 + 0.5 * Math.cos(2 * Pp + 0.6), 4) * 0.0048) * yr + Math.sin(tt * 1.7) * 0.0016 * te;
    const bobRX = Math.sin(2 * Pp + 0.5) * 0.008 * yr + Math.sin(tt * 1.7 + 0.8) * 0.0035 * te, bobRY = Math.sin(Pp) * 0.01 * yr + Math.sin(tt * 0.6) * 0.002 * te, bobRZ = Math.sin(Pp) * 0.014 * yr + Math.sin(tt * 0.5) * 0.004 * te;
    // reload weight and the gun's own reload tilt
    let rw = 0; if (reloading) { const T = this.reloadDur, t = this.reloadT; rw = Math.min(sstep(0, 0.3, t), 1 - sstep(T - 0.4, T, t)); }
    const draw = 1 - sstep(0, 1, this.drawT);
    // pose: hip → ADS, plus sprint, reload, draw
    const a = this.ads, S = L.sprint, sy = this.sightY;
    // aimed: the near plane steps out to 9 cm so the stock under the cheek does not fill the view (what shipped shooters do)
    const near = 0.01 + 0.08 * a; if (Math.abs(this.vm.cam.near - near) > 0.002) { this.vm.cam.near = near; this.vm.cam.updateProjectionMatrix(); }
    const mr = this.reloadKind === 'mag' || this.reloadKind === 'shell' ? rw : 0;   // a magazine/shell reload lifts the gun and rolls the well toward the screen centre (Saltline nu: p[-.03,.1], r[.46,.22,-.8])
    let px = L.hip[0] * (1 - a) + S[0] * this.sprint - 0.03 * rw - 0.05 * mr, py = L.hip[1] * (1 - a) + (-sy) * a + S[1] * this.sprint + 0.07 * rw + 0.03 * mr - 0.25 * draw, pz = L.hip[2] * (1 - a) + (-L.ads) * a + S[2] * this.sprint - 0.02 * rw - 0.05 * mr;
    let rx = L.rot[0] * (1 - a) + S[3] * this.sprint + (this.reloadKind === 'rocket' ? 0.0 : this.reloadKind === 'shell' ? 0.22 : 0.42) * rw - 0.6 * draw, ry = L.rot[1] * (1 - a) + S[4] * this.sprint + 0.2 * rw, rz = L.rot[2] * (1 - a) + S[5] * this.sprint - (this.reloadKind === 'rocket' ? 0.15 : this.reloadKind === 'shell' ? 1.15 : 0.8) * rw + 0.3 * draw;
    // springs and bob on top
    px += -this.swY.x * 0.06 + bobX; py += this.swP.x * 0.05 + bobY + this.jY.x + this.bump.x * 0.6 * 0.1; pz += this.kZ.x * 0.055;
    rx += this.kP.x * 0.1 + this.swP.x + bobRX + this.jP.x + this.bump.x * 1.5 * 0.1; ry += this.kY.x * 0.1 + this.swY.x + bobRY; rz += this.kR.x * 0.1 + this.swY.x * 0.7 + bobRZ;
    // the launcher's reload: the tube comes off the shoulder and swings across the body so it lies across the screen with its mouth
    // left of centre; the left hand brings a rocket in from the left and pushes it home sideways to the view, where the motion reads
    // (builder review: the hand was loading a muzzle off the bottom of the screen; loading along the view axis hid the rocket)
    if (this.reloadKind === 'rocket' && rw > 0) { px += 0.15 * rw; py -= 0.005 * rw; pz += 0.12 * rw; ry += 0.62 * rw; }
    if (st.strafe) { px -= st.strafe * 0.004 * (1 - a); rz -= st.strafe * 0.035 * (1 - a); }
    this.gun.position.set(px, py, pz); this.gun.rotation.set(rx, ry, rz); this.gun.updateMatrix();
    // moving parts
    this._parts(dt, B, P, G);
    // arms: solve both pivots from the hand frames in the gun's frame (both arms live in the view model root's space)
    this.left.update(dt, 0, 0, 0); this.gun.updateMatrixWorld(true);
    this._hands(B, P, G);
    // flash and its light
    if (this.flashT > 0) this.flashT -= dt;
    const fi = this.flashT > 0 ? 3.6 * Math.sqrt(this.flashT / this.flashDur) * (this.flashK || 1) : 0;
    this.flash.visible = fi > 0; this.flash.material.uniforms.uInt.value = fi;
    this._v.copy(this.flash.position).applyMatrix4(this.cur.group.matrixWorld); this.light.position.copy(this._v); this.light.intensity = fi > 0 ? 3.2 * (fi / 3.6) * Math.PI : 0;
    // world points (FOV correction: the view model camera has its own fov)
    if (worldCam) { this._toWorld(this.flash.position, worldCam, this.muzzleWorld); if (P.eject) { this._v2.set(P.eject[0], P.eject[1], P.eject[2]); this._toWorld(this._v2, worldCam, this.ejectWorld); } }
    this.root.visible = true;
  }
  // the moving parts on the shot and the reload timeline
  _parts(dt, B, P, G) {
    const p = B.parts, st = this.shotT, rt = this.reloadT, T = this.reloadDur;
    // slide / bolt carrier: back 0.045 (pistol slide 0.03) for ~70 ms after a shot; locked back on an empty mag
    const kick = Math.sin(Math.PI * clamp01(st / 0.07)) * (st < 0.07 ? 1 : 0);
    const lockBack = this.empty && rt < 0 ? 1 : 0;
    if (this.key === 'gun_pistol') { let z = Math.max(kick, lockBack * 0.9) * 0.03; if (rt >= 0 && this.reloadEmpty) z = 0.027 * (1 - sstep(T * 0.82, T * 0.86, rt)); p.slide.position.z = z; }
    if (this.key === 'gun_rifle') { let z = Math.max(kick, lockBack * 0.85) * 0.05; if (rt >= 0 && this.reloadEmpty) { const u = rt / T; z = 0.043 * Math.max(1 - sstep(0, 0.1, u) * 0, sstep(0.76, 0.82, u)) * (1 - sstep(0.84, 0.88, u)); } p.bolt.position.z = z; }
    if (this.key === 'gun_sniper') {   // bolt action: up (turn), back, forward, down; after each shot and in an empty reload
      const c = this.cycleT, b = G.bolt; let lift = 0, back = 0;
      if (c < b) { const u = c / b; lift = sstep(0.12, 0.3, u) * (1 - sstep(0.75, 0.9, u)); back = sstep(0.3, 0.48, u) * (1 - sstep(0.55, 0.75, u)); }
      if (rt >= 0 && this.reloadEmpty) { const u = rt / T; lift = Math.max(lift, sstep(0.05, 0.12, u) * (1 - sstep(0.85, 0.92, u))); back = Math.max(back, sstep(0.12, 0.2, u) * (1 - sstep(0.78, 0.85, u))); }
      p.bolt.position.z = back * 0.085; p.bolt.rotation.z = -lift * 1.1; p.bolt.position.y = 0;
    }
    if (this.key === 'gun_shotgun') {   // pump: back and forward after the shot (and at the end of an empty reload)
      const c = this.cycleT, pm = G.pump; let back = 0;
      if (c < pm) { const u = c / pm; back = sstep(0.15, 0.45, u) * (1 - sstep(0.55, 0.9, u)); }
      if (rt >= 0 && this.reloadEmpty) { const u = (rt - (T - 0.42)) / 0.4; back = Math.max(back, sstep(0, 0.4, u) * (1 - sstep(0.5, 0.95, u))); }
      p.pump.position.z = back * 0.09;
    }
    // the reload path of the left hand (gun frame); the magazine / the rocket it carries ride rigidly with it
    const R = this._reloadPath(P), magY = this.att && this.att.mag ? P.mag[1] * 0.45 : 0;
    if (p.mag) { p.mag.position.set(R.carry === 'mag' ? R.cx : 0, magY + (R.carry === 'mag' ? R.cy : 0), R.carry === 'mag' ? R.cz : 0); p.mag.visible = !R.hide; }
    if (p.shell) { p.shell.visible = R.carry === 'shell'; p.shell.position.set(R.cx, R.cy, R.cz); }
    if (this.key === 'gun_launcher') { p.round.position.set(R.carry === 'round' ? R.cx : 0, R.carry === 'round' ? R.cy : 0, R.carry === 'round' ? R.cz : 0); p.round.visible = this.roundIn || (rt >= 0 && !R.hide && R.carry === 'round') || (rt >= 0 && R.seated); }
  }
  // The left hand's reload path in the gun frame and what it carries. A magazine: reach the mag, pull it down its axis, carry it
  // off the bottom of the screen (to the pouch), come back with a fresh one, seat it, tap it, back to the handguard. A rocket: off
  // screen, back with a rocket held behind its warhead, line it up ahead of the mouth, push it home. Off-screen points are fixed in
  // camera space and taken into the gun frame each frame (the gun moves under the hand). Writes this._rp; no allocation.
  _reloadPath(P) {
    const R = this._rp ||= { w: 0, x: 0, y: 0, z: 0, carry: null, cx: 0, cy: 0, cz: 0, hide: false, seated: false }, rt = this.reloadT, kind = this.reloadKind;
    R.w = 0; R.carry = null; R.cx = R.cy = R.cz = 0; R.hide = false; R.seated = false;
    if (rt < 0 || !kind) return R;
    const u = rt / this.reloadDur, inv = this._m3.copy(this.gun.matrix).invert(), off = this._v2.set(-0.16, -0.52, -0.34).applyMatrix4(inv);
    if (kind === 'shell') {   // shell by shell: from the belt to under the loading port, thumbed up and forward into the tube
      const t = rt, T = this.reloadDur, n = this.reloadShells || 1, st = GUNS.gun_shotgun.reloadStart, per = GUNS.gun_shotgun.reload, end = st + n * per;
      const pouch = this._v2.set(-0.1, -0.27, -0.4).applyMatrix4(inv), px = pouch.x, py = pouch.y, pz = pouch.z;
      const sx = 0, sy = -0.036, sz = -0.05, hx = -0.016, hy = -0.034, hz = 0.034;   // the shell's seat at the port; the hand behind and under it
      R.w = sstep(0, st * 0.8, t) * (1 - sstep(end + 0.02, Math.min(T, end + 0.3), t));
      let cx = sx, cy = sy - 0.045, cz = sz + 0.035, on = false;   // the shell under and behind the port
      if (t < st) { const k = sstep(0.05, st, t); lerp3(R, P.support[0] + LH.dx, P.support[1] + LH.dy, P.support[2], px, py, pz, k); }
      else if (t < end) {
        const f = ((t - st) % per) / per;
        if (f < 0.4) { const k = sstep(0, 0.4, f); lerp3(R, px - hx, py - hy, pz - hz, cx, cy, cz, k); on = true; }
        else if (f < 0.65) { const k = sstep(0.4, 0.62, f); lerp3(R, cx, cy, cz, sx, sy, sz - 0.03, k); on = f < 0.62; }
        else { const k = sstep(0.65, 1, f); lerp3(R, sx, sy, sz - 0.03, px - hx, py - hy, pz - hz, k); }
        if (on) { R.carry = 'shell'; R.cx = R.x - sx; R.cy = R.y - sy; R.cz = R.z - sz; }
        R.x += hx; R.y += hy; R.z += hz;
      } else { R.x = px; R.y = py; R.z = pz; }
      R.hide = !on;
    } else if (kind === 'mag') {
      const mg = P.mag, pistol = this.key === 'gun_pistol', dy = pistol ? -Math.cos(0.3) : -1, dz = pistol ? Math.sin(0.3) : 0.12, L = 0.13;
      const hx = mg[0] - 0.022, hy = mg[1] - 0.045, hz = mg[2] + 0.02;   // the hand on the magazine
      const ox = hx + 0, oy = hy + dy * L, oz = hz + dz * L;              // the magazine pulled clear
      R.w = sstep(0.02, 0.12, u) * (1 - sstep(0.78, 0.92, u));
      if (u < 0.12) { R.x = hx; R.y = hy; R.z = hz; }
      else if (u < 0.22) { const t = sstep(0.12, 0.22, u); lerp3(R, hx, hy, hz, ox, oy, oz, t); }
      else if (u < 0.4) { const t = sstep(0.22, 0.4, u); lerp3(R, ox, oy, oz, off.x, off.y, off.z, t); }
      else if (u < 0.55) { const t = sstep(0.4, 0.55, u); lerp3(R, off.x, off.y, off.z, ox, oy, oz, t); }
      else if (u < 0.66) { const t = sstep(0.55, 0.66, u); lerp3(R, ox, oy, oz, hx, hy, hz, t); }
      else { const tap = Math.sin(Math.PI * clamp01((u - 0.66) / 0.06)); R.x = hx; R.y = hy - 0.012 * tap; R.z = hz; }
      if (u > 0.12 && u < 0.66) { R.carry = 'mag'; R.cx = R.x - hx; R.cy = R.y - hy; R.cz = R.z - hz; }
      R.hide = u > 0.35 && u < 0.43;   // in the pouch
    } else {
      const wx = 0, wy = 0, wz = -0.7, rx = -0.05, ry = -0.035, rz = 0.13, ahead = -0.28;   // warhead centre; the hand behind it on the body
      R.w = sstep(0.06, 0.18, u) * (1 - sstep(0.76, 0.9, u));
      const sx = P.support[0] + LH.dx, sy = P.support[1] + LH.dy, sz = P.support[2];
      if (u < 0.3) { const t = sstep(0.1, 0.3, u); lerp3(R, sx, sy, sz, off.x, off.y, off.z, t); }
      else if (u < 0.52) { const t = sstep(0.32, 0.52, u); lerp3(R, off.x, off.y, off.z, wx + rx, wy + ry, wz + ahead + rz, t); }
      else if (u < 0.72) { const t = sstep(0.52, 0.72, u); lerp3(R, wx + rx, wy + ry, wz + ahead + rz, wx + rx, wy + ry, wz + rz, t); }
      else { R.x = wx + rx; R.y = wy + ry; R.z = wz + rz; }
      if (u > 0.3 && u < 0.72) { R.carry = 'round'; R.cx = R.x - (wx + rx); R.cy = R.y - (wy + ry); R.cz = R.z - (wz + rz); }
      R.hide = u < 0.33; R.seated = u >= 0.72;
    }
    return R;
  }
  // place both arms: the right fist on the grip (on the bolt knob while the sniper cycles), the left hand on the support point,
  // or on its reload path
  _hands(B, P, G) {
    const gm = this.gun.matrix, rig = this.vm.rig, m = this._m, m2 = this._m2;
    // right hand: grip frame in the gun = T(grip) · Rx(-rake)
    R_HELD.makeRotationX(-P.grip.rake).setPosition(P.grip.p[0], P.grip.p[1], P.grip.p[2]);
    let boltW = 0;
    if (this.key === 'gun_sniper') { const b = G.bolt, c = this.cycleT; if (c < b) { const u = c / b; boltW = sstep(0.0, 0.14, u) * (1 - sstep(0.86, 1.0, u)); } if (this.reloadT >= 0 && this.reloadEmpty) { const u = this.reloadT / this.reloadDur; boltW = Math.max(boltW, sstep(0.0, 0.06, u) * (1 - sstep(0.9, 0.97, u))); } }
    m.multiplyMatrices(gm, R_HELD);
    if (boltW > 0.001) {   // the fist moves to the bolt knob (which turns up and slides back)
      const bp = B.parts.bolt; this._v.set(0.058, 0.006, 0.105).applyAxisAngle(this._v2.set(0, 0, 1), bp.rotation.z); this._v.z += bp.position.z;
      m2.makeRotationX(-0.6).setPosition(this._v.x + 0.012, this._v.y - 0.035, this._v.z + 0.01); m2.premultiply(gm);
      this._blendMat(m, m2, boltW, m);
    }
    this._solve(rig, m, false);
    // left hand: support frame = T(support) · Rx(-π/2) · Rz(π/2) (the handle axis along the barrel, palm up under it)
    this._leftFrame(B, P, L_HELD); m.multiplyMatrices(gm, L_HELD);
    this._solve(this.left, m, true);
  }
  _leftFrame(B, P, out) {
    const k = this.key, sp = P.support; let x = sp[0], y = sp[1], z = sp[2];
    if (k === 'gun_shotgun') z += B.parts.pump.position.z;
    // the support hand: its handle axis (held y) along the barrel pointing back, the forearm (held +z) hanging down, rolled so the
    // palm cups the handguard from the left; then yawed so the elbow sits out to the left
    out.makeRotationX(LH.rx); this._m3.makeRotationZ(LH.rz); out.premultiply(this._m3); this._m3.makeRotationY(LH.ry); out.premultiply(this._m3);
    x += LH.dx; y += LH.dy;
    if (k === 'gun_pistol') { out.makeRotationX(-P.grip.rake + LH.prx); this._m3.makeRotationY(LH.pry); out.premultiply(this._m3); this._m3.makeRotationZ(LH.prz); out.premultiply(this._m3); x = LH.px; y = P.grip.p[1] + LH.py; z = P.grip.p[2] + LH.pz; }
    // reload: the hand leaves for the magazine / a shell / a rocket and comes back (u = 0..1 of the reload)
    if (this.reloadT >= 0) {
      const u = this.reloadT / this.reloadDur, kind = this.reloadKind; let w = 0, tx = 0, ty = 0, tz = 0;
      if (kind === 'mag') {
        const R = this._rp; w = R.w; tx = R.x; ty = R.y; tz = R.z;
        if (this.reloadEmpty && k === 'gun_rifle') { const r = sstep(0.74, 0.78, u) * (1 - sstep(0.86, 0.92, u)); if (r > w) { w = r; tx = 0.04; ty = 0.012; tz = 0.0 + B.parts.bolt.position.z; } }
        if (this.reloadEmpty && k === 'gun_pistol') { const r = sstep(0.74, 0.79, u) * (1 - sstep(0.86, 0.92, u)); if (r > w) { w = r; tx = -0.01; ty = 0.03; tz = -0.0; } }
      } else if (kind === 'shell' || kind === 'rocket') { const R = this._rp; w = R.w; tx = R.x; ty = R.y; tz = R.z; }
      else if (kind === 'rocket') { const R = this._rp; w = R.w; tx = R.x; ty = R.y; tz = R.z; }
      if (w > 0.001) { if (kind === 'rocket' || kind === 'shell') this._m3.copy(out); else this._m3.makeRotationX(-0.4); this._m3.setPosition(tx, ty, tz);   // the rocket hand keeps the support grip's hang (forearm down, not toward the eye)
        out.setPosition(x, y, z); this._blendMat(out, this._m3, w, out); return; }
    }
    out.setPosition(x, y, z);
  }
  // pivot = held · inverse(chain from the pivot to the held anchor); mirrored for the left rig
  _solve(rig, held, mirror) {
    const c = rig.cur, ch = mirror ? this._chainL : this._chain, t = this._m3;
    ch.makeTranslation(0, 0, -ARM_LEN + 0.04); t.makeRotationX(c[AP.WRIST]); ch.multiply(t); t.makeTranslation(0, 0, -0.04); ch.multiply(t);
    t.makeTranslation(c[AP.HX], c[AP.HY], c[AP.HZ]); ch.multiply(t); this._e.set(c[AP.HRX], c[AP.HRY], c[AP.HRZ], 'XYZ'); t.makeRotationFromEuler(this._e); ch.multiply(t);
    const m = this._m2;
    if (mirror) { m.multiplyMatrices(this._mx, held); m.multiply(this._mx); } else m.copy(held);
    // the root's own frame: held is in the view-model root's space (the gun's parent chain is root → gun)
    ch.invert(); m.multiply(ch);
    m.decompose(rig.pivot.position, rig.pivot.quaternion, this._s);
  }
  _blendMat(a, b, w, out) {
    a.decompose(this._v, this._q, this._s); b.decompose(this._v2, this._q2, this._s);
    this._v.lerp(this._v2, w); this._q.slerp(this._q2, w); out.compose(this._v, this._q, this._s.set(1, 1, 1));
  }
  _toWorld(local, cam, out) {
    out.copy(local).applyMatrix4(this.cur.group.matrixWorld);   // view-model camera space (the vm camera sits at the origin)
    const k = Math.tan(cam.fov * Math.PI / 360) / Math.tan(this.vm.cam.fov * Math.PI / 360); out.x *= k; out.y *= k;
    out.applyQuaternion(cam.quaternion).add(cam.position); return out;
  }
  // a small generated environment for the metals (sky dome, warm ground, a sun and two soft panels), so blued steel and brass
  // read as metal; its strength follows the light at the eye (k: 0 deep in a cave .. 1 in the open)
  makeEnvMap(renderer) {
    if (this._envTex || !renderer) return; const sc = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 12), c = [], p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10, sky = [0.45 + 0.2 * (1 - y), 0.62 + 0.15 * (1 - y), 0.95], gr = [0.32, 0.26, 0.2], h = [0.95, 0.88, 0.78]; const t = y > 0 ? Math.min(1, y * 3) : Math.min(1, -y * 4), a = y > 0 ? sky : gr; c.push(h[0] + (a[0] - h[0]) * t, h[1] + (a[1] - h[1]) * t, h[2] + (a[2] - h[2]) * t); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); sc.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const panel = (x, y, z, w, h, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * 0.95), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m); };
    panel(4, 7, 3, 2.5, 2.5, 3.2); panel(-6, 3, -4, 5, 2, 1.6); panel(5, 1, -6, 3, 4, 1.2);
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(sc, 0.03); pm.dispose(); this._envTex = rt.texture;
    for (const k of ['steel', 'brass', 'glass', 'wood']) { this.mats[k]['envMap'] = this._envTex; this.mats[k].needsUpdate = true; }
  }
  tone(k) { this.mats.steel.envMapIntensity = 0.12 + 0.9 * k; this.mats.brass.envMapIntensity = 0.15 + 1.0 * k; this.mats.glass.envMapIntensity = 0.2 + k; this.mats.wood.envMapIntensity = 0.06 + 0.3 * k; }
}
