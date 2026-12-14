// Far LOD for grand structures: the build downsampled 2x into coloured boxes, one draw call per structure, drawn only
// beyond the loaded chunk radius (fragments nearer than uLodNear are discarded) so the real voxels take over without
// a pop. Lit by the same key light and tinted by the same sky fog as the world.
import * as THREE from '../../../vendor/three.module.min.js?v=20261214c';
import { ATMOS, TONE } from './shaders.js?v=20261214c';
import { AIR } from '../../shared/structures.js?v=20261214c';
import { EMISSIVE } from '../../shared/blocks.js?v=20261214c';
import { cityLodGeometry } from '../../shared/cityplan.js?v=20261214c';

const VS = /* glsl */`
precision highp float; precision highp sampler2D;
in vec3 position; in vec4 color; in float face;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vW; out vec4 vC; flat out int vF;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vC = color; vF = int(face + 0.5); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = /* glsl */`
precision highp float; precision highp sampler2D;
` + ATMOS + TONE + /* glsl */`
uniform vec3 cameraPosition; uniform float uLodNear, uLodFog, uBaseY;
in vec3 vW; in vec4 vC; flat in int vF; layout(location = 0) out vec4 o;
const vec3 N[6] = vec3[6](vec3(-1,0,0), vec3(1,0,0), vec3(0,-1,0), vec3(0,1,0), vec3(0,0,-1), vec3(0,0,1));
void main(){
  if (length(vW.xz - cameraPosition.xz) < uLodNear) discard;
  vec3 n = N[vF];
  vec3 col = vC.rgb * (uKeyCol * max(dot(n, uKeyDir), 0.0) * 0.9 + ambientAt(n));
  col += vec3(1.0, 0.55, 0.25) * vC.a * (0.05 + uNight * 0.35);   // lantern windows glow, mostly at night
  // the foot is fogged at its true distance, like the horizon terrain it stands on; only the upper part keeps more contrast
  // (render audit #26: the whole structure was fogged as if at 35 % of its distance and floated on the hazy land)
  // ... and only where it stands against the sky: seen from above (looking down on it, against the hazy land) it is
  // fogged at its true distance too (m6-train review, shot 6: from 95 m up the city stood out of the haze like a disc)
  float skyK = smoothstep(-0.13, -0.03, normalize(vW - cameraPosition).y);
  o = vec4(finish(applyFog(col, cameraPosition + (vW - cameraPosition) * mix(1.0, uLodFog, smoothstep(3.0, 40.0, vW.y - uBaseY) * skyK), cameraPosition)), 1.0);
}`;

export function buildLod(site, colorOf, uniforms, S = 2) {   // S: cell size in blocks (low preset: 3, fewer faces)
  const b = site.b, W = Math.ceil(b.w / S), H = Math.ceil(b.h / S), D = Math.ceil(b.d / S);
  const cell = new Int32Array(W * H * D).fill(-1), col = [];
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    let n = 0, r = 0, g = 0, bl = 0, e = 0;
    for (let k = 0; k < 8; k++) { const v = b.get(x * S + (k & 1), y * S + ((k >> 1) & 1), z * S + (k >> 2)); if (v && v !== AIR) { n++; if (EMISSIVE[v]) e++; const c = colorOf(v); r += c[0]; g += c[1]; bl += c[2]; } }
    if (n >= 3) { cell[(y * D + z) * W + x] = col.length; col.push([r / n, g / n, bl / n, e / 8]); }
  }
  const pos = [], colr = [], face = [];
  const at = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < W && y < H && z < D ? cell[(y * D + z) * W + x] : -1;
  const F = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]];
  const Q = [[[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 0, 0], [0, 1, 1], [0, 1, 0]], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 0, 1], [1, 1, 0], [1, 1, 1]],
    [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 1], [1, 1, 0], [0, 1, 0]],
    [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0]], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 0, 1], [1, 1, 1], [0, 1, 1]]];
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const c = at(x, y, z); if (c < 0) continue;
    for (let f = 0; f < 6; f++) {
      if (at(x + F[f][0], y + F[f][1], z + F[f][2]) >= 0) continue;
      for (const p of Q[f]) { pos.push((x + p[0]) * S, (y + p[1]) * S, (z + p[2]) * S); colr.push(...col[c]); face.push(f); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 4)); g.setAttribute('face', new THREE.Float32BufferAttribute(face, 1));
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { ...uniforms, uBaseY: { value: site.y } }, glslVersion: THREE.GLSL3 }));
  m.position.set(site.x, site.y, site.z); m.matrixAutoUpdate = false; m.updateMatrix(); m.frustumCulled = true;
  m.userData.tris = pos.length / 9;
  return m;
}

// Far LOD of a planned city (cityplan.js): every building's coarse boxes and real hip roofs, the wall in segments and the
// garden trees, merged into at most four quadrant meshes (≤ 4 draw calls, each culled on its own). Same lighting and
// fog as the block LOD; window glow at night; discarded inside the loaded radius like it.
const CVS = /* glsl */`
precision highp float; precision highp sampler2D;
in vec3 position; in vec4 color; in vec3 normal;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vW; out vec4 vC; out vec3 vN;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vC = color; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
const CFS = /* glsl */`
precision highp float; precision highp sampler2D;
` + ATMOS + TONE + /* glsl */`
uniform vec3 cameraPosition; uniform float uLodNear, uLodFog, uBaseY;
in vec3 vW; in vec4 vC; in vec3 vN; layout(location = 0) out vec4 o;
void main(){
  if (length(vW.xz - cameraPosition.xz) < uLodNear) discard;
  vec3 n = normalize(vN);
  vec3 col = vC.rgb * (uKeyCol * max(dot(n, uKeyDir), 0.0) * 0.9 + ambientAt(n));
  col += vec3(1.0, 0.55, 0.25) * vC.a * (0.05 + uNight * 0.45);
  // the foot is fogged at its true distance, like the horizon terrain it stands on; only the upper part keeps more contrast
  // (render audit #26: the whole structure was fogged as if at 35 % of its distance and floated on the hazy land)
  // ... and only where it stands against the sky: seen from above (looking down on it, against the hazy land) it is
  // fogged at its true distance too (m6-train review, shot 6: from 95 m up the city stood out of the haze like a disc)
  float skyK = smoothstep(-0.13, -0.03, normalize(vW - cameraPosition).y);
  o = vec4(finish(applyFog(col, cameraPosition + (vW - cameraPosition) * mix(1.0, uLodFog, smoothstep(3.0, 40.0, vW.y - uBaseY) * skyK), cameraPosition)), 1.0);
}`;
export function buildCityLod(site, colorOf, uniforms) {
  const G = cityLodGeometry(site.plan, colorOf), mat = new THREE.RawShaderMaterial({ vertexShader: CVS, fragmentShader: CFS, uniforms: { ...uniforms, uBaseY: { value: site.plan.hg ? site.plan.hg[(site.plan.N >> 1) * site.plan.N + (site.plan.N >> 1)] : site.y } }, glslVersion: THREE.GLSL3 });
  return G.groups.map(g => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(g.col, 4));
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; m.updateMatrix(); m.frustumCulled = true; m.userData.tris = g.pos.length / 9;
    return m;
  });
}

// Horizon terrain: one coarse heightmap mesh around the player (built by horizon.worker.js), drawn where the voxel
// columns end. Same light and the same fog as the blocks, so the seam at the loaded radius does not show.
const HVS = /* glsl */`
precision highp float; precision highp sampler2D;
in vec3 position; in vec3 color; in vec3 normal;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
out vec3 vW; out vec3 vC; out vec3 vN;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vC = color; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
const HFS = /* glsl */`
precision highp float; precision highp sampler2D;
` + ATMOS + TONE + /* glsl */`
uniform vec3 cameraPosition; uniform float uLodNear; uniform sampler2D uNoise;
in vec3 vW; in vec3 vC; in vec3 vN; layout(location = 0) out vec4 o;
void main(){
  if (length(vW.xz - cameraPosition.xz) < uLodNear - 8.0) discard;
  vec3 n = normalize(vN);
  float g = texture(uNoise, vW.xz / 300.0).r * 0.35 + texture(uNoise, vW.xz / 37.0).g * 0.2 + 0.72;   // break up flat colour
  // steep faces are bare rock with strata (like the voxel cliffs); flat tops keep their surface colour
  float steep = smoothstep(0.82, 0.6, n.y);
  float band = texture(uNoise, vec2(vW.y / 23.0 + texture(uNoise, vW.xz / 900.0).r * 0.12, 0.37)).b;
  vec3 rock = mix(vec3(0.16, 0.17, 0.19), vec3(0.42, 0.38, 0.31), smoothstep(0.35, 0.65, band));
  vec3 base = mix(vC, rock, steep);
  g = mix(g, texture(uNoise, vec2(vW.x + vW.z, vW.y * 2.0) / 41.0).g * 0.35 + 0.8, steep);   // no vertical streaks on cliffs
  vec3 col = base * g * (uKeyCol * max(dot(n, uKeyDir), 0.0) * 0.9 + ambientAt(n));
  o = vec4(finish(applyFog(col, vW, cameraPosition)), 1.0);
}`;
// the horizon's index arrays depend only on n and the tiling: made once, shared by every rebuild (a rebuild every 96 m,
// every 3 s at 30 m/s); so is the material (main.js passes the last one back), so its program is never released and
// compiled again
const HIDX = new Map();
export function buildHorizon(d, palette, uniforms, split = false, mat = null) {   // split: 6x6 tile meshes the camera can cull (low preset)
  const { ox, oz, n, step, h, c } = d, N = n + 1;
  const pos = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3), nor = new Float32Array(N * N * 3);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, hx = h[j * N + Math.min(N - 1, i + 1)] - h[j * N + Math.max(0, i - 1)], hz = h[Math.min(N - 1, j + 1) * N + i] - h[Math.max(0, j - 1) * N + i];
    pos[k * 3] = i * step; pos[k * 3 + 1] = h[k] - 1.2; pos[k * 3 + 2] = j * step;
    const nl = Math.hypot(hx, 2 * step, hz); nor[k * 3] = -hx / nl; nor[k * 3 + 1] = 2 * step / nl; nor[k * 3 + 2] = -hz / nl;
    const p = palette[c[k]]; col[k * 3] = p[0]; col[k * 3 + 1] = p[1]; col[k * 3 + 2] = p[2];
  }
  mat = mat || new THREE.RawShaderMaterial({ vertexShader: HVS, fragmentShader: HFS, uniforms, glslVersion: THREE.GLSL3 });
  const T = split ? 6 : 1, tn = Math.ceil(n / T), grp = new THREE.Group(), pa = new THREE.BufferAttribute(pos, 3), ca = new THREE.BufferAttribute(col, 3), na = new THREE.BufferAttribute(nor, 3);
  grp.userData.tris = 0;
  for (let tj = 0; tj < T; tj++) for (let ti = 0; ti < T; ti++) {
    const i0 = ti * tn, i1 = Math.min(n, i0 + tn), j0 = tj * tn, j1 = Math.min(n, j0 + tn), ik = n + ',' + T + ',' + ti + ',' + tj; let idx = HIDX.get(ik); const o = (i1 - i0) * (j1 - j0) * 6;
    if (!idx) { idx = new Uint32Array(o); let q = 0; for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const a = j * N + i, b = a + 1, e = a + N, f = e + 1; idx[q++] = a; idx[q++] = e; idx[q++] = b; idx[q++] = b; idx[q++] = e; idx[q++] = f; } HIDX.set(ik, idx); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', pa); g.setAttribute('color', ca); g.setAttribute('normal', na); g.setIndex(new THREE.BufferAttribute(idx, 1));
    let lo = 1e9, hi = -1e9; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const y = pos[(j * N + i) * 3 + 1]; if (y < lo) lo = y; if (y > hi) hi = y; }
    const cx = (i0 + i1) / 2 * step, cz = (j0 + j1) / 2 * step, cy = (lo + hi) / 2;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, cy, cz), Math.hypot((i1 - i0) * step / 2, (hi - lo) / 2, (j1 - j0) * step / 2) + 1);
    const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.frustumCulled = split; grp.add(m); grp.userData.tris += o / 3;
  }
  grp.position.set(ox, 0, oz); grp.matrixAutoUpdate = false; grp.updateMatrix(); grp.updateMatrixWorld(true);
  grp.userData.material = mat;
  return grp;
}
