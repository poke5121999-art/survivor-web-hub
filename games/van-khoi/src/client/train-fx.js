// M6 trains, moving parts and motion cues on the client (review of the m6-train sheet). All pools are made once; per
// frame only numbers are written into typed arrays and instance matrices (no allocation).
//   · TrainParts: every wheel of every train is one instance of one InstancedMesh (one draw), every rod of every engine
//     one instance of another (one draw). Wheels turn by the distance the car ran; the engine's coupling rods follow the
//     crank pins (the two sides quartered), the main rods swing between the crank pin and the crosshead on its slide bars.
//   · TrainSmoke: steam from the chimney, a puff per quarter turn of the drivers (a chuff), so the rate follows the speed;
//     a wisp now and then at a stand. Sparks at the wheel treads while a train brakes into a station. Two THREE.Points
//     pools, ring buffers, fading with distance (they are not fogged like the world).
//   · StationClocks: a client-side decoration of the NPC stations (worldgen is not touched): a clock on the station house
//     above its door, facing the platform, and a double-faced clock hanging from the canopy; the hands show world time.
import * as THREE from '../../vendor/three.module.min.js?v=20261223a';
import { entLit, ENT } from './entlight.js?v=20261223a';
import { Kit, wheelGeometry } from './train-models.js?v=20261223a';

export const L_SHADOW = 6;   // meshes on this layer are drawn into the sun's shadow map by renderer.js (entity casters)
// the instanced casters (wheels) on their own layer and depth material: one override material drawn for both plain and
// instanced meshes switched its program variant at every change, and three re-derived the program (getParameters, the
// cache key string) twice a frame (idle allocation at night, acceptance M6 #1)
export const L_SHADOW_INST = 7;
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const PI = Math.PI;

const ROD = new Float64Array(7);
export class TrainParts {
  constructor(scene, maxW = 640, maxR = 128) {
    this.wheels = new THREE.InstancedMesh(wheelGeometry(), entLit(new THREE.MeshLambertMaterial({ vertexColors: true })), maxW);
    this.rods = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), entLit(new THREE.MeshLambertMaterial()), maxR);
    for (const im of [this.wheels, this.rods]) { im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.frustumCulled = false; scene.add(im); }
    this.wheels.layers.enable(L_SHADOW_INST);
    const cols = [0xb4bac2, 0xa83a30, 0xd8b060, 0xc8ccd2];   // coupling rod, main rod, crosshead, piston rod
    for (let i = 0; i < maxR; i++) this.rods.setColorAt(i, _c.setHex(cols[i % 4]));
    this.wTris = this.wheels.geometry.index.count / 3; this.nw = 0; this.nr = 0;
  }
  begin() { this.nw = 0; this.nr = 0; }
  // the wheels of a car whose matrix is M; spec [x, y, zc, r, driving, half gauge], T.dist: metres run. Per wheel per frame:
  // the scratch Euler and vectors are written through their fields (set() calls boxed every double argument)
  carWheels(M, spec, T) {
    const W = this.wheels, dist = T.dist;
    for (let i = 0; i < spec.length; i++) {
      const w = spec[i], roll = dist / w[3];
      for (let s = 1; s >= -1; s -= 2) {
        if (this.nw >= W.instanceMatrix.count) return;
        if (s > 0) { _e._x = 0; _e._y = 0; _e._z = -roll; } else { _e._x = 0; _e._y = PI; _e._z = roll + PI / 2; }   // the left side turned to face out, its crank a quarter turn on
        _v.x = w[0]; _v.y = w[1]; _v.z = w[2] + s * w[5]; _s.x = w[3]; _s.y = w[3]; _s.z = 1;
        _m.compose(_v, _q.setFromEuler(_e), _s);
        W.setMatrixAt(this.nw++, _m2.multiplyMatrices(M, _m));
      }
    }
  }
  // the rods of an engine (R: LOCO_ROD)
  engineRods(M, R, T) {
    const roll = T.dist / R.r, A = ROD;
    for (let s = 1; s >= -1; s -= 2) {
      if (this.nr + 4 > this.rods.instanceMatrix.count) return;
      const ph = s > 0 ? -roll : PI / 2 - roll, px = Math.cos(ph) * R.crank, py = R.y + Math.sin(ph) * R.crank;
      const span = R.drivers[R.drivers.length - 1] - R.drivers[0];
      A[0] = (R.drivers[0] + R.drivers[R.drivers.length - 1]) / 2 + px; A[1] = py; A[2] = s * R.zCouple; A[3] = span + 0.26; A[4] = 0.11; A[5] = 0.05; A[6] = 0; this.rod(M);
      const dy = R.cylY - py, xc = px + Math.sqrt(Math.max(0.01, R.mainLen * R.mainLen - dy * dy));
      A[0] = (px + xc) / 2; A[1] = (py + R.cylY) / 2; A[2] = s * R.zMain; A[3] = R.mainLen + 0.16; A[4] = 0.13; A[5] = 0.05; A[6] = Math.atan2(dy, xc - px); this.rod(M);
      A[0] = xc; A[1] = R.cylY; A[2] = s * R.zMain; A[3] = 0.28; A[4] = 0.2; A[5] = 0.12; A[6] = 0; this.rod(M);
      A[0] = (xc + R.cylX) / 2; A[1] = R.cylY; A[2] = s * R.zMain; A[3] = Math.max(0.05, R.cylX - xc); A[4] = 0.05; A[5] = 0.05; A[6] = 0; this.rod(M);
    }
  }
  // one rod from ROD: [x, y, z, length, height, depth, angle] (a Float64Array, not seven double arguments: those are boxed per call)
  rod(M) { const A = ROD; _e._x = 0; _e._y = 0; _e._z = A[6]; _v.x = A[0]; _v.y = A[1]; _v.z = A[2]; _s.x = A[3]; _s.y = A[4]; _s.z = A[5]; _m.compose(_v, _q.setFromEuler(_e), _s); this.rods.setMatrixAt(this.nr++, _m2.multiplyMatrices(M, _m)); }
  end() {
    this.wheels.count = this.nw; this.rods.count = this.nr;
    if (this.nw) this.wheels.instanceMatrix.needsUpdate = true; if (this.nr) this.rods.instanceMatrix.needsUpdate = true;
    this.wheels.visible = this.nw > 0; this.rods.visible = this.nr > 0;
    return { tris: this.nw * this.wTris + this.nr * 12, calls: (this.nw ? 1 : 0) + (this.nr ? 1 : 0) };
  }
}

// ---- steam and sparks --------------------------------------------------------------------------------------------
function dotTexture(hard) {
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), g = x.createRadialGradient(16, 16, 1, 16, 16, 15);
  if (hard) { g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); }
  else { g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.45, 'rgba(255,255,255,0.6)'); g.addColorStop(0.8, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); }
  x.fillStyle = g; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
}
class Pool {
  constructor(scene, max, additive) {
    this.max = max; this.pos = new Float32Array(max * 3); this.vel = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.siz = new Float32Array(max);
    this.age = new Float32Array(max).fill(99); this.life = new Float32Array(max).fill(1); this.s0 = new Float32Array(max); this.s1 = new Float32Array(max); this.head = 0; this.live = 0;
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('col', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('siz', new THREE.BufferAttribute(this.siz, 1).setUsage(THREE.DynamicDrawUsage));
    this.tint = new THREE.Vector3(1, 1, 1);
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: dotTexture(additive) }, scale: { value: 600 }, tint: { value: this.tint }, far: { value: 230 } },
      vertexShader: 'attribute vec4 col; attribute float siz; varying vec4 vC; uniform float scale, far; uniform vec3 tint; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vC = vec4(col.rgb * tint, col.a * (1.0 - smoothstep(far * 0.55, far, -mv.z))); gl_PointSize = siz * scale / -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D map; varying vec4 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a * t.a); }' });
    this.points = new THREE.Points(g, mat); this.points.frustumCulled = false; this.points.visible = false; this.points.renderOrder = 5; scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, life, s0, s1) {
    const i = this.head; this.head = (i + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.age[i] = 0; this.life[i] = life; this.s0[i] = s0; this.s1[i] = s1;
  }
}
export class TrainSmoke {
  constructor(scene) { this.steam = new Pool(scene, 320, false); this.sparks = new Pool(scene, 256, true); this.sparks.tint.set(1, 1, 1); this.pools = [this.steam, this.sparks]; this.spawned = { steam: 0, sparks: 0 }; }
  puff(x, y, z, vx, vz, k = 1) { this.spawned.steam++; this.steam.spawn(x + (Math.random() - 0.5) * 0.2, y, z + (Math.random() - 0.5) * 0.2, vx * 0.35 + (Math.random() - 0.5) * 0.5, 2.6 + Math.random() * 1.4 * k, vz * 0.35 + (Math.random() - 0.5) * 0.5, 2.4 + Math.random() * 1.3, 0.7 + Math.random() * 0.3, 3.2 + Math.random() * 1.3 * k); }
  spark(x, y, z, vx, vy, vz) { this.spawned.sparks++; this.sparks.spawn(x, y, z, vx, vy, vz, 0.25 + Math.random() * 0.35, 0.13 + Math.random() * 0.08, 0.04); }
  update(dt) {
    // the steam takes the light of the sky and the sun (entlight.js uniforms), so it is not white at night
    const k = ENT.uEntKeyCol.value, a = ENT.uEntAmbS.value; this.steam.tint.set(Math.min(1.1, k.x * 0.5 + a.x * 1.1 + 0.06), Math.min(1.1, k.y * 0.5 + a.y * 1.1 + 0.06), Math.min(1.1, k.z * 0.5 + a.z * 1.1 + 0.07));
    for (let pi = 0; pi < 2; pi++) {
      const P = this.pools[pi], hot = pi === 1; let live = 0;
      for (let i = 0; i < P.max; i++) {
        const ag = P.age[i]; if (ag >= P.life[i]) { if (P.col[i * 4 + 3]) P.col[i * 4 + 3] = 0; continue; }
        const t = Math.min(1, (P.age[i] = ag + dt) / P.life[i]); live++; const j = i * 3, v = P.vel;
        if (hot) { v[j + 1] -= 9.8 * dt; } else { const d = 1 - Math.min(0.9, 1.3 * dt); v[j] *= d; v[j + 2] *= d; v[j + 1] = v[j + 1] * (1 - Math.min(0.9, 0.7 * dt)) + 0.25 * dt; v[j] += 0.35 * dt; }
        P.pos[j] += v[j] * dt; P.pos[j + 1] += v[j + 1] * dt; P.pos[j + 2] += v[j + 2] * dt;
        if (hot) { P.col[i * 4] = 3.2; P.col[i * 4 + 1] = 2.2 - t * 1.2; P.col[i * 4 + 2] = 0.7 - t * 0.6; P.col[i * 4 + 3] = 1 - t; }   // HDR: the bloom pass makes them glow
        else { const g = 0.96 - t * 0.12; P.col[i * 4] = g; P.col[i * 4 + 1] = g; P.col[i * 4 + 2] = g + 0.02; P.col[i * 4 + 3] = Math.min(1, t * 7) * Math.pow(1 - t, 1.3) * 0.72; }
        P.siz[i] = P.s0[i] + (P.s1[i] - P.s0[i]) * Math.sqrt(t);
      }
      P.live = live; P.points.visible = live > 0;
      if (live || P.dirty) { P.geo.attributes.position.needsUpdate = true; P.geo.attributes.col.needsUpdate = true; P.geo.attributes.siz.needsUpdate = true; } P.dirty = live > 0;
    }
  }
}

// ---- station clocks ------------------------------------------------------------------------------------------------
export class StationClocks {
  // lines: railLines(seed) of the world (stations with x, y, z, ax, side)
  constructor(scene, lines) {
    this.faces = []; this.sites = []; const k = new Kit();
    for (const L of lines || []) for (const S of L.stations || []) {
      const P = (u, v) => (S.ax === 'x' ? [S.x + 0.5 + u, S.z + 0.5 + v * S.side] : [S.x + 0.5 + v * S.side, S.z + 0.5 + u]);
      const fv = S.ax === 'x' ? [0, -S.side] : [-S.side, 0], fu = S.ax === 'x' ? [1, 0] : [0, 1], y = S.y;
      this.sites.push([P(0, 4)[0], y, P(0, 4)[1]]);
      // on the house above the door, facing the platform, on a bracket
      const w = P(0, 5.5); this.face(k, w[0] + fv[0] * 0.07, y + 5.0, w[1] + fv[1] * 0.07, fv, 0.42, true);
      // hanging from the canopy over the platform, a face each way along it
      const h = P(0, 3.5); k.box(h[0], y + 6.86, h[1], 0.06, 0.28, 0.06, 0x2a2c30); k.box(h[0], y + 6.72, h[1], 0.5, 0.05, 0.05, 0x2a2c30, { ry: Math.atan2(fu[0], fu[1]) });
      this.face(k, h[0] + fu[0] * 0.07, y + 6.3, h[1] + fu[1] * 0.07, fu, 0.36, false); this.face(k, h[0] - fu[0] * 0.07, y + 6.3, h[1] - fu[1] * 0.07, [-fu[0], -fu[1]], 0.36, false);
      k.cyl(h[0], y + 6.3, h[1], 0.42, 0.12, 'z', 0x23382e, { ry: Math.atan2(fu[0], fu[1]), order: 'YXZ' });
    }
    const g = k.finish().lit; this.body = g ? new THREE.Mesh(g, entLit(new THREE.MeshLambertMaterial({ vertexColors: true }))) : null;
    if (this.body) { this.body.frustumCulled = false; scene.add(this.body); }
    this.boards = nameBoards(lines); if (this.boards) scene.add(this.boards);
    this.hands = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), entLit(new THREE.MeshLambertMaterial({ color: 0x141414 })), Math.max(1, this.faces.length * 2));
    this.hands.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.hands.frustumCulled = false; this.hands.count = this.faces.length * 2; scene.add(this.hands);
    this.t = 0; this.tris = (g ? g.index.count / 3 : 0) + this.faces.length * 24;
  }
  face(k, x, y, z, f, R, wall) {
    const ry = Math.atan2(f[0], f[1]), o = { ry, order: 'YXZ' };
    if (wall) { k.cyl(x - f[0] * 0.04, y, z - f[1] * 0.04, R + 0.08, 0.1, 'z', 0x23382e, o); }
    k.cyl(x, y, z, R + 0.04, 0.06, 'z', 0xc9a050, o); k.cyl(x + f[0] * 0.02, y, z + f[1] * 0.02, R, 0.04, 'z', 0xf2ead2, o);
    const rx = f[1], rz = -f[0];   // the face's right, seen from in front
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2, r = R * 0.8, big = i % 3 === 0; k.box(x + f[0] * 0.045 + rx * Math.sin(a) * r, y + Math.cos(a) * r, z + f[1] * 0.045 + rz * Math.sin(a) * r, big ? 0.05 : 0.03, big ? 0.12 : 0.07, 0.01, 0x1c1c1c, { ry, rz: -a, order: 'YXZ' }); }
    k.cyl(x + f[0] * 0.07, y, z + f[1] * 0.07, 0.04, 0.03, 'z', 0xc9a050, o);
    this.faces.push({ x: x + f[0] * 0.055, y, z: z + f[1] * 0.055, ry, R });
  }
  // time: world time (fraction of a day, 0 = midnight); cam: camera position
  update(dt, time, cam) {
    let near = false; for (const s of this.sites) if (Math.abs(s[0] - cam.x) + Math.abs(s[2] - cam.z) < 220) near = true;
    if (this.body) this.body.visible = near; if (this.boards) this.boards.visible = near; this.hands.visible = near; if (!near) return 0;
    if ((this.t -= dt) > 0) return this.tris; this.t = 0.25;
    const day = ((time % 1) + 1) % 1, h = day * 24, hourA = ((h % 12) / 12) * PI * 2, minA = ((h * 60) % 60) / 60 * PI * 2; let n = 0;
    for (const F of this.faces) for (let hk = 0; hk < 2; hk++) {
      const a = hk ? minA : hourA, len = F.R * (hk ? 0.78 : 0.5), w = hk ? 0.04 : 0.055;
      _e.set(0, F.ry, -a); _q.setFromEuler(_e); _m.compose(_v.set(F.x, F.y, F.z), _q, _s.set(1, 1, 1));
      _m2.compose(_v.set(0, len / 2 - 0.04, n % 2 ? 0.012 : 0), _q.identity(), _s.set(w, len, 0.015)); this.hands.setMatrixAt(n++, _m.multiply(_m2));
    }
    this.hands.instanceMatrix.needsUpdate = true; return this.tris;
  }
}

// ---- station name boards (ACCEPT-M6 §3.5): the station's own name, the same string as the map, the timetable and the
// Trưởng Ga use, on lacquered boards under the canopy at both ends of the platform, facing the track, and over the house
// door. One canvas atlas, one mesh: one draw for every board of the world, lit like the entities.
function nameBoards(lines) {
  const list = []; for (const L of lines || []) for (const S of L.stations || []) list.push(S);
  if (!list.length || typeof document === 'undefined') return null;
  const W = 512, H = 96, cv = document.createElement('canvas'); cv.width = W; cv.height = H * list.length; const cx = cv.getContext('2d');
  list.forEach((S, i) => {
    const y0 = i * H; cx.fillStyle = '#2a1a14'; cx.fillRect(0, y0, W, H); cx.strokeStyle = '#c9a050'; cx.lineWidth = 6; cx.strokeRect(5, y0 + 5, W - 10, H - 10);
    let px = 58; cx.font = `700 ${px}px serif`; while (cx.measureText(S.name).width > W - 40 && px > 24) cx.font = `700 ${(px -= 2)}px serif`;
    cx.fillStyle = '#f2dc9a'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(S.name, W / 2, y0 + H / 2 + 3);
  });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const pos = [], uv = [], nrm = [], idx = [];
  // a board w × h centred at (x, y, z), its face toward (fx, fz); row i of the atlas
  const quad = (x, y, z, fx, fz, w, h, i) => {
    const rx = fz, rz = -fx, b = pos.length / 3, v0 = 1 - (i + 1) / list.length, v1 = 1 - i / list.length;   // right, seen from in front
    for (const [a, c, u, v] of [[-1, -1, 0, v0], [1, -1, 1, v0], [1, 1, 1, v1], [-1, 1, 0, v1]]) { pos.push(x + rx * a * w / 2, y + c * h / 2, z + rz * a * w / 2); uv.push(u, v); nrm.push(fx, 0, fz); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  list.forEach((S, i) => {
    const P = (u, v) => (S.ax === 'x' ? [S.x + 0.5 + u, S.z + 0.5 + v * S.side] : [S.x + 0.5 + v * S.side, S.z + 0.5 + u]);
    const fv = S.ax === 'x' ? [0, -S.side] : [-S.side, 0];   // from the platform toward the track
    for (const u of [-8, 8]) { const p = P(u, 2.3); quad(p[0] + fv[0] * 0.02, S.y + 5.4, p[1] + fv[1] * 0.02, fv[0], fv[1], 3.2, 0.6, i); quad(p[0] - fv[0] * 0.02, S.y + 5.4, p[1] - fv[1] * 0.02, -fv[0], -fv[1], 3.2, 0.6, i); }
    const d = P(0, 5.45); quad(d[0] + fv[0] * 0.02, S.y + 4.2, d[1] + fv[1] * 0.02, fv[0], fv[1], 3.6, 0.68, i);
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, entLit(new THREE.MeshLambertMaterial({ map: tex }))); mesh.frustumCulled = false; mesh.name = 'stationNames'; mesh.userData.names = list.map(S => S.name);
  return mesh;
}
