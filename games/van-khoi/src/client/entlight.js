// One light rig for everything that is not terrain: creatures, villagers, bosses, avatars, drops, machine parts, particles.
// The world's own shader lights a block from the sun/moon (uKeyDir/uKeyCol), the sky ambient, the torch light of the cell and the
// sky exposure of the cell. Here the same model is written into a patched MeshLambertMaterial: the five shared uniforms below are
// updated ONCE per frame from the renderer's atmosphere; the per-entity part (sky, block light, sun/moon visibility) is read from the
// blocks around the entity at most 4 times a second, eased, and handed to the material per draw call by reference (no allocation).
// Every entity also gets a soft round blob shadow: one InstancedMesh, multiplicative blending, fading with height above the ground.
import * as THREE from '../../vendor/three.module.min.js?v=20261223a';
import { KIND, OPAQUE, SOLID, LEAVES, LIGHT, HALF } from '../shared/blocks.js?v=20261223a';
import { CH } from '../shared/worldgen.js?v=20261223a';

const V3 = THREE.Vector3;
export const ENT = { uEntKeyDir: { value: new V3(0, 1, 0) }, uEntKeyCol: { value: new V3(1, 1, 1) }, uEntAmbS: { value: new V3(0.3, 0.3, 0.3) }, uEntAmbG: { value: new V3(0.2, 0.2, 0.2) }, uEntUp: { value: new V3(0, 1, 0) } };
const smooth01 = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

class Ent {
  constructor(root, r, shadow) {
    this.root = root; this.r = r; this.shadow = shadow; this.idx = -1;
    this.v = new V3(1, 0, 1);               // eased: x sky exposure 0..1, y block light 0..1, z sun/moon visibility 0..1
    this.ts = 1; this.tb = 0; this.tk = 1;  // targets
    this.t = 0; this.init = false; this.gy = NaN; this.gyOk = false;
    this.col = null; this.cx = 1e9; this.cz = 1e9; this.ep = -1;
  }
}
const DEF = new Ent(null, 0, false);   // used by materials that are not bound to one entity (machines, particles): sampled at the camera

// --- material patch ---------------------------------------------------------------------------------------------------
const BODY = /* glsl */`
{
  vec3 entN = normalize(normal);
#ifdef ENT_FLAT
  entN = uEntUp;
#endif
  float entSky = uEntL.x * uEntL.x;
  float entNdl = max(dot(entN, uEntKeyDir), 0.0) * 0.82 + 0.18 * uEntL.z;
#ifdef ENT_CLOTH
  entNdl += max(-dot(entN, uEntKeyDir), 0.0) * 0.62;   // thin cloth: the sun through it lights the far side (a sail against the sun)
#endif
  vec3 entHemi = mix(uEntAmbG, uEntAmbS, dot(entN, uEntUp) * 0.5 + 0.5);
  float entBl = max(uEntL.y, 0.0), entTb = entBl * 1.4 * smoothstep(0.0, 0.2, entBl);   // same block-light curve as the world (shaders.js)
  vec3 entLight = uEntKeyCol * entNdl * uEntL.z + entHemi * entSky + vec3(1.0, 0.56, 0.24) * entTb + vec3(0.012, 0.014, 0.02);
  outgoingLight = diffuseColor.rgb * entLight + totalEmissiveRadiance;
}
`;
const HEAD = 'uniform vec3 uEntKeyDir, uEntKeyCol, uEntAmbS, uEntAmbG, uEntUp, uEntL;\n';
// o.perMesh: the material is shared by many entities, so every mesh must be bound (bind / Rig.add) to feed it its own light.
// o.flat: light with the up vector (flat sprites such as dropped items).  o.cloth: thin cloth, lit through from behind.
// Call again on a clone: clone() drops onBeforeCompile.
export function entLit(mat, o = {}) {
  const flat = !!o.flat, cloth = !!o.cloth;
  mat.entL = { value: DEF.v };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, ENT); sh.uniforms.uEntL = mat.entL;
    sh.fragmentShader = (flat ? '#define ENT_FLAT\n' : '') + (cloth ? '#define ENT_CLOTH\n' : '') + HEAD + sh.fragmentShader.replace('#include <opaque_fragment>', BODY + '#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'entlit' + (flat ? 'F' : '') + (cloth ? 'C' : '');
  mat.needsUpdate = true; return mat;
}
function entBR(r, s, c, g, mat) { const e = this.userData.ent; if (e && mat.entL) { mat.entL.value = e.v; mat.uniformsNeedUpdate = true; } }
export function bind(o, ent) {
  if (o.isMesh) { if (o.onBeforeRender !== entBR) o.onBeforeRender = entBR; o.userData.ent = ent; }
  const ch = o.children; for (let i = 0; i < ch.length; i++) bind(ch[i], ent);
}

// --- the rig ----------------------------------------------------------------------------------------------------------
const PROBES = [0, 0, 2, 0, -2, 0, 0, 2, 0, -2];
const MAXB = 160, BUDGET = 8, FAR2 = 120 * 120;
const colKey = (cx, cz) => ((cx & 4095) << 12) | (cz & 4095);   // a small integer (Smi): x65536 went past 2^30 for negative cx, a heap number per lookup. The cache holds nearby columns for 3 s, so the 65 km wrap never aliases
export class EntityLight {
  constructor() {
    this.list = []; this.world = null; this.colMap = new Map(); this.ep = 0; this.clr = 3; this.f = 0; this.n = 0;
    this.qi = new THREE.Quaternion(); this.kd = new V3(0, 1, 0);
    this.blob = null;
  }
  attach(scene) {
    if (!this.blob) this.build();
    if (this.blob.parent !== scene) { if (this.blob.parent) this.blob.parent.remove(this.blob); scene.add(this.blob); this.list.length = 0; }   // a new game: the old entities are gone
  }
  build() {
    // blob shadow: a flat quad with a radial gradient; the blend is dst * (1 - src.rgb), instanceColor carries the strength
    const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcColorFactor, blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'varying vec2 vUv; varying float vA; void main(){ vUv = uv; vA = instanceColor.x; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vUv; varying float vA; void main(){ float d = clamp(length(vUv - 0.5) * 2.0, 0.0, 1.0); float f = 1.0 - d * d; gl_FragColor = vec4(vec3(f * vA), 1.0); }' });
    this.blob = new THREE.InstancedMesh(geo, mat, MAXB); this.blob.frustumCulled = false; this.blob.count = 0; this.blob.renderOrder = 1;
    this.blob.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.blob.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXB * 3), 3); this.blob.instanceColor.setUsage(THREE.DynamicDrawUsage);
    const a = this.blob.instanceMatrix.array; for (let i = 0; i < MAXB; i++) { a[i * 16] = a[i * 16 + 5] = a[i * 16 + 10] = a[i * 16 + 15] = 1; }
  }
  add(root, r = 0.4, shadow = true) { const e = new Ent(root, r, shadow); e.idx = this.list.length; this.list.push(e); bind(root, e); return e; }
  remove(e) { if (!e || e.idx < 0) return; const l = this.list, last = l.pop(); if (last !== e) { l[e.idx] = last; last.idx = e.idx; } e.idx = -1; }
  colAt(cx, cz) {
    const k = colKey(cx, cz); let c = this.colMap.get(k);
    if (c === undefined) { c = this.world.cols.get(cx + ',' + cz) || null; this.colMap.set(k, c); }
    return c;
  }
  cell(x, y, z) { if (y < 0 || y >= CH) return 0; const c = this.colAt(x >> 4, z >> 4); return c ? c[(((y << 4) + (z & 15)) << 4) + (x & 15)] : 0; }
  // sky exposure, sun/moon visibility and block light around a point -> targets on e
  sample(e, px, py, pz) {
    const x = Math.floor(px), y = Math.floor(py + 0.6), z = Math.floor(pz);
    let sky = 0;
    for (let p = 0; p < 10; p += 2) {
      const wx = x + PROBES[p], wz = z + PROBES[p + 1], c = this.colAt(wx >> 4, wz >> 4); let l = 15;
      if (c) for (let yy = y + 1, top = Math.min(CH, y + 40), o = (wz & 15) * 16 + (wx & 15); yy < top && l > 0; yy++) { const b = c[yy * 256 + o]; if (b > 0) { if (OPAQUE[b]) l = 0; else if (LEAVES[b] || KIND[b] === 2) l -= 2; } }
      sky += l / 15;
    }
    sky /= 5; e.ts = sky;
    let shade = 0; const kd = this.kd;
    for (let s = 1; s <= 14 && !shade; s++) { const b = this.cell(Math.floor(px + kd.x * s), Math.floor(py + 0.6 + kd.y * s), Math.floor(pz + kd.z * s)); if (b > 0 && OPAQUE[b]) shade = 1; }
    e.tk = (shade ? 0 : 1) * smooth01(0.25, 0.75, sky);
    let best = 0; const y0 = Math.max(0, y - 3), y1 = Math.min(CH - 1, y + 4);
    for (let cz = (z - 6) >> 4; cz <= (z + 6) >> 4; cz++) for (let cx = (x - 6) >> 4; cx <= (x + 6) >> 4; cx++) {
      const c = this.colAt(cx, cz); if (!c) continue;
      const xa = Math.max(x - 6, cx << 4), xb = Math.min(x + 6, (cx << 4) + 15), za = Math.max(z - 6, cz << 4), zb = Math.min(z + 6, (cz << 4) + 15);
      for (let yy = y0; yy <= y1; yy++) for (let zz = za; zz <= zb; zz++) for (let xx = xa, o = (yy * 16 + (zz & 15)) * 16; xx <= xb; xx++) {
        const L = LIGHT[c[o + (xx & 15)]]; if (L > best) { const d = Math.abs(xx - x) + Math.abs(yy - y) + Math.abs(zz - z); if (L - d > best) best = L - d; }
      }
    }
    e.tb = best / 15;
  }
  // top of the ground under the point p (a Vector3) into e.gy; NaN when there is none within 10 m. Per entity per frame:
  // the point goes in as the object and the height out on e (doubles passed or returned through a call are boxed)
  ground(e, p) {
    const x = Math.floor(p.x), z = Math.floor(p.z), cx = x >> 4, cz = z >> 4;
    if (e.cx !== cx || e.cz !== cz || e.ep !== this.ep) { e.cx = cx; e.cz = cz; e.ep = this.ep; e.col = this.colAt(cx, cz); }
    const c = e.col; e.gy = NaN; if (!c) return;
    const top = Math.min(CH - 1, Math.floor(p.y + 0.5)), o = (z & 15) * 16 + (x & 15);
    for (let yy = top, lo = Math.max(0, top - 10); yy >= lo; yy--) { const b = c[yy * 256 + o]; if (b > 0 && (SOLID[b] || KIND[b] === 2)) { e.gy = yy + (KIND[b] === 2 ? 0.88 : HALF[b] ? HALF[b] / 16 : 1); return; } }
  }
  // once per frame, after every entity has been moved and before the world renders
  frame(dt, W, world, cam) {
    this.world = world; this.f++;
    if ((this.clr -= dt) <= 0) { this.clr = 3; this.colMap.clear(); this.ep++; }   // columns are replaced when reloaded: drop the cache every 3 s
    const U = W.u; this.qi.copy(cam.quaternion).invert(); this.kd.copy(U.uKeyDir.value);
    ENT.uEntKeyDir.value.copy(this.kd).applyQuaternion(this.qi); ENT.uEntUp.value.set(0, 1, 0).applyQuaternion(this.qi);
    ENT.uEntKeyCol.value.copy(U.uKeyCol.value); ENT.uEntAmbS.value.copy(U.uAmbSky.value); ENT.uEntAmbG.value.copy(U.uAmbGround.value).add(U.uBounce.value);
    const k = 1 - Math.exp(-dt * 5), cp = cam.position;
    let budget = BUDGET, nb = 0;
    // default record: the camera's own surroundings (materials that are not bound to one entity)
    { const e = DEF; e.t -= dt; if (e.t <= 0) { e.t = 0.25; this.sample(e, cp.x, cp.y, cp.z); if (!e.init) { e.init = true; e.v.set(e.ts, e.tb, e.tk); } } e.v.x += (e.ts - e.v.x) * k; e.v.y += (e.tb - e.v.y) * k; e.v.z += (e.tk - e.v.z) * k; }
    if (!this.blob) this.build();
    const L = this.list, ia = this.blob.instanceMatrix.array, ic = this.blob.instanceColor.array;
    for (let i = 0; i < L.length; i++) {
      const e = L[i], r = e.root; if (!r.visible) continue;
      const p = r.position, dx = p.x - cp.x, dy = p.y - cp.y, dz = p.z - cp.z; if (dx * dx + dy * dy + dz * dz > FAR2) continue;
      e.t -= dt;
      if (e.t <= 0 && (!e.init || budget > 0)) { if (e.init) budget--; e.t = 0.25 + (e.idx % 7) * 0.01; this.sample(e, p.x, p.y, p.z); bind(r, e); if (!e.init) { e.init = true; e.v.set(e.ts, e.tb, e.tk); } }
      const v = e.v; v.x += (e.ts - v.x) * k; v.y += (e.tb - v.y) * k; v.z += (e.tk - v.z) * k;
      if (!e.shadow || nb >= MAXB) continue;
      this.ground(e, p); const gy = e.gy; if (gy !== gy) continue;
      const h = Math.max(0, p.y - gy), fade = 1 - Math.min(1, h / 3.5); if (fade <= 0.02) continue;
      const a = 0.8 * fade * (0.4 + 0.6 * v.x) * (0.55 + 0.45 * v.z), rad = e.r * 1.7 * (1 + h * 0.12), m = nb * 16;
      ia[m] = rad; ia[m + 10] = rad; ia[m + 12] = p.x; ia[m + 13] = gy + 0.03; ia[m + 14] = p.z;
      ic[nb * 3] = ic[nb * 3 + 1] = ic[nb * 3 + 2] = a; nb++;
    }
    this.blob.count = nb; this.n = nb; this.blob.instanceMatrix.needsUpdate = true; this.blob.instanceColor.needsUpdate = true;
  }
  get defaultEnt() { return DEF; }
}
export const entLight = new EntityLight();
