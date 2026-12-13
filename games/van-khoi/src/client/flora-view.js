// Undergrowth renderer (M7, R-8 Thực vật): ferns, bushes, fallen leaves and grass tufts as instanced sprites.
// Records come from shared/flora.js (computed in the column worker from the blocks, never stored). One draw call per
// 2x2 column group, geometry shared in shape (16 vertices, 8 triangles) and instanced per record (two Uint8 attributes,
// 8 bytes a sprite). Culled per group by frustum and by distance (PRESETS.flora), faded out by shrinking over the last
// 30 % of the range, so nothing pops. Not in the shadow pass. No per-frame allocation: the group boxes are made when a
// group is built.
import * as THREE from '../../vendor/three.module.min.js?v=20261214a';
import { ATMOS, TONE } from './render/shaders.js?v=20261214a';

export const L_FLORA = 5;
const N = 64;   // one sprite cell is 64 x 64 texels; the sheet is 2 x 2 cells: fern, bush / fallen leaves, grass tuft

// ---- sprites painted by code (no image files) -------------------------------------------------------------------------
function rngOf(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function cellBuf() { return new Uint8ClampedArray(N * N * 4); }
function px(c, x, y, col, sh = 1) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= N || y >= N) return; const o = (y * N + x) * 4; c[o] = col[0] * sh; c[o + 1] = col[1] * sh; c[o + 2] = col[2] * sh; c[o + 3] = 255; }
function disc(c, cx, cy, r, col, sh = 1) { const r2 = r * r; for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r2) px(c, x, y, col, sh); }
function stroke(c, x0, y0, x1, y1, w0, w1, colAt, rng) {   // tapered line from (x0, y0) to (x1, y1)
  const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
  for (let i = 0; i <= n; i++) { const t = i / n; disc(c, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, (w0 + (w1 - w0) * t) / 2, colAt(t), 0.9 + 0.2 * rng()); }
}
function finish(c) {   // darker rim against the empty texels (depth), then spread colour into the empty ones so mip levels do not bleed black
  const a = c.slice();
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = (y * N + x) * 4; if (!a[o + 3]) continue;
    let edge = false; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= N || yy >= N || !a[(yy * N + xx) * 4 + 3]) edge = true; }
    if (edge) { c[o] *= 0.72; c[o + 1] *= 0.74; c[o + 2] *= 0.72; }
  }
  for (let pass = 0; pass < 3; pass++) {
    const b = c.slice();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const o = (y * N + x) * 4; if (b[o + 3]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const q = (yy * N + xx) * 4; if (b[q + 3] || b[q + 3] === 0 && (b[q] | b[q + 1] | b[q + 2])) { c[o] = b[q]; c[o + 1] = b[q + 1]; c[o + 2] = b[q + 2]; break; } }
    }
  }
}
function paintFern() {
  const c = cellBuf(), rng = rngOf(91), base = [32, 62], dark = hex('#1b3d1e'), mid = hex('#2f6e2a'), tip = hex('#68a43f');
  const fronds = 9;
  for (let i = 0; i < fronds; i++) {
    const a = (-1 + 2 * i / (fronds - 1)) * 1.2 + (rng() - 0.5) * 0.18, L = 52 - Math.abs(a) * 13 + rng() * 6, droop = 0.35 + rng() * 0.5, side = Math.sign(a) || 1;
    const P = t => [base[0] + Math.sin(a) * L * t + side * droop * t * t * L * 0.28, base[1] - Math.cos(a) * L * t + droop * t * t * L * 0.3];
    const col = t => lerp3(dark, mid, Math.min(1, t * 1.6));
    let prev = P(0);
    for (let t = 0.04; t <= 1.001; t += 0.04) { const q = P(t); stroke(c, prev[0], prev[1], q[0], q[1], 2.2 - t * 1.2, 2.2 - (t + 0.04) * 1.2, col, rng); prev = q; }
    for (let t = 0.16; t <= 0.98; t += 0.052) {   // leaflets: both sides, swept toward the tip, shorter near it
      const p = P(t), q = P(Math.min(1, t + 0.03)), tx = q[0] - p[0], ty = q[1] - p[1], tl = Math.hypot(tx, ty) || 1, nx = -ty / tl, ny = tx / tl, len = 3.5 + 10 * Math.pow(1 - t, 0.75) * (0.85 + 0.3 * rng());
      for (const s of [-1, 1]) { const ex = p[0] + (nx * s * 0.75 + tx / tl * 0.65) * len, ey = p[1] + (ny * s * 0.75 + ty / tl * 0.65) * len; stroke(c, p[0], p[1], ex, ey, 2.0, 0.6, u => lerp3(mid, tip, Math.min(1, t * 0.8 + u * 0.4)), rng); }
    }
  }
  finish(c); return c;
}
function paintBush() {
  const c = cellBuf(), rng = rngOf(92), cx = 32, cy = 40, rx = 29, ry = 22;
  const stops = [hex('#173b1b'), hex('#296330'), hex('#3f8636'), hex('#69aa4a')];
  for (let k = 0; k < 4; k++) stroke(c, 32 + (rng() - 0.5) * 6, 63, 32 + (rng() - 0.5) * 24, 46, 2.2, 1.2, () => hex('#4a3320'), rng);   // twigs under the leaves
  const inside = (x, y) => { const a = Math.atan2(y - cy, x - cx), e = 1 - 0.2 * (Math.sin(a * 6 + 1) * 0.5 + 0.5) - 0.1 * Math.sin(a * 11 + 2); return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < e * e; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (inside(x, y)) { const t = 1 - (y - (cy - ry)) / (2 * ry); px(c, x, y, lerp3(stops[0], stops[1], 0.4 + 0.4 * t), 0.8 + 0.2 * rng()); }
  for (let i = 0; i < 150; i++) {   // leaf clusters, lighter toward the top
    const a = rng() * 6.283, r = Math.sqrt(rng()), x = cx + Math.cos(a) * rx * r * 0.95, y = cy + Math.sin(a) * ry * r * 0.95;
    if (!inside(x, y)) continue; const t = Math.max(0, Math.min(1, 1 - (y - (cy - ry)) / (2 * ry) + (rng() - 0.5) * 0.5));
    disc(c, x, y, 2 + rng() * 2.4, lerp3(stops[1], stops[3], t), 0.85 + 0.3 * rng());
  }
  for (let i = 0; i < 40; i++) { const a = rng() * 6.283, x = cx + Math.cos(a) * rx * 0.97, y = cy + Math.sin(a) * ry * 0.97; if (y < 58) disc(c, x, y, 1.6 + rng() * 1.6, lerp3(stops[1], stops[2], rng()), 0.9); }   // leaves breaking the edge
  finish(c); return c;
}
function paintLeaves() {
  const c = cellBuf(), rng = rngOf(93), pal = ['#8a4b1c', '#b5651d', '#d99a2b', '#6e3a1a', '#a33d1c', '#7c7a2c', '#c27a2c'].map(hex);
  const spots = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (rng() < 0.85) spots.push([8 + i * 16 + (rng() - 0.5) * 10, 8 + j * 16 + (rng() - 0.5) * 10]);
  for (const [x0, y0] of spots) {
    const a = rng() * 3.1416, col = pal[Math.floor(rng() * pal.length)], rx = 7.5 + rng() * 3.5, ry = rx * (0.42 + rng() * 0.15), ca = Math.cos(a), sa = Math.sin(a);
    for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) {
      const u = x * ca + y * sa, v = -x * sa + y * ca, e = (u / rx) ** 2 + (v / (ry * (1 - 0.25 * Math.abs(u) / rx))) ** 2;
      if (e < 1) px(c, x0 + x, y0 + y, Math.abs(v) < 0.7 && Math.abs(u) < rx * 0.9 ? [col[0] * 0.6, col[1] * 0.6, col[2] * 0.6] : col, 0.82 + 0.3 * rng());
    }
  }
  finish(c); return c;
}
function paintTuft() {
  const c = cellBuf(), rng = rngOf(94), dark = hex('#28581f'), tip = hex('#76ad42');
  for (let i = 0; i < 15; i++) {
    const x0 = 32 + (rng() - 0.5) * 22, a = (x0 - 32) / 22 * 0.55 + (rng() - 0.5) * 0.5, L = 22 + rng() * 32, bend = (rng() - 0.5) * 0.9, shade = 0.75 + 0.35 * rng();
    let prev = [x0, 63];
    for (let t = 0.07; t <= 1.001; t += 0.07) {
      const ang = a + bend * t * t, q = [x0 + Math.sin(ang) * L * t, 63 - Math.cos(ang) * L * t];
      stroke(c, prev[0], prev[1], q[0], q[1], 3.2 * (1 - t) + 0.5, 3.2 * (1 - t - 0.07) + 0.5, u => lerp3(dark, tip, Math.min(1, t * 0.7 + u * 0.3)), rng); prev = q;
    }
    void shade;
  }
  finish(c); return c;
}
export function paintSprites() {   // 2 x 2 cells of 64: fern | bush, fallen leaves | tuft (row 0 is the top of the image)
  const sheet = new Uint8Array(N * 2 * N * 2 * 4);
  [[paintFern(), 0, 0], [paintBush(), 1, 0], [paintLeaves(), 0, 1], [paintTuft(), 1, 1]].forEach(([c, cx, cy]) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const s = (y * N + x) * 4, d = ((cy * N + y) * N * 2 + cx * N + x) * 4; sheet[d] = c[s]; sheet[d + 1] = c[s + 1]; sheet[d + 2] = c[s + 2]; sheet[d + 3] = c[s + 3]; }
  });
  return sheet;
}

// ---- shaders ----------------------------------------------------------------------------------------------------------
const VS = /* glsl */`
precision highp float;
#define NO_UNDER_FOG
` + ATMOS + /* glsl */`
in vec3 position; in vec2 uv; in vec4 iA; in vec4 iB;
uniform mat4 modelMatrix, viewMatrix, projectionMatrix;
uniform vec3 cameraPosition; uniform float uWind, uFloraR;
out vec2 vUv; out vec3 vTint; out float vSky; out float vTop; out vec3 vWorld; out vec4 vFog;
const vec3 TINT[6] = vec3[6](vec3(1.0, 1.04, 0.9), vec3(0.74, 0.94, 1.02), vec3(1.3, 1.02, 0.6), vec3(0.8, 0.96, 0.74), vec3(0.95, 1.06, 0.8), vec3(1.08, 1.06, 0.86));
void main(){
  float kind = floor(iA.w + 0.5), cls = floor(iB.w + 0.5);
  vec2 h = iB.xy / 255.0;
  bool isLeaf = kind > 1.5 && kind < 2.5;
  bool flatPart = position.y < -0.5;                   // the flat quad is stored with y = -1 as its marker; the shader lays it at y = 0.02
  bool thirdQuad = gl_VertexID >= 8 && gl_VertexID < 12;
  float use = isLeaf ? (flatPart ? 1.0 : 0.0) : (flatPart ? 0.0 : (kind > 2.5 && thirdQuad ? 0.0 : 1.0));   // fallen leaves: the flat quad; a tuft: two upright quads; the rest: three
  vec3 base = vec3(iA.x + 0.14 + 0.72 * fract(h.x * 7.13 + h.y * 3.1), iA.y, iA.z + 0.14 + 0.72 * fract(h.y * 5.7 + h.x * 2.3));
  float sw = kind < 0.5 ? 0.7 + 0.5 * h.x : kind < 1.5 ? 0.95 + 0.5 * h.x : kind < 2.5 ? 0.75 + 0.45 * h.x : 0.6 + 0.6 * h.x;
  float sh = kind < 0.5 ? 0.6 + 0.45 * h.y : kind < 1.5 ? 0.75 + 0.45 * h.y : 1.0;
  if (kind > 2.5) sh = 0.55 + 0.75 * h.y;
  vec4 bw = modelMatrix * vec4(base, 1.0);
  float d = length(bw.xyz - cameraPosition), fade = 1.0 - smoothstep(uFloraR * 0.7, uFloraR, d);
  sw *= fade; sh *= fade;
  float yaw = (h.y * 3.1 + h.x * 2.3) * 6.2831853, cy = cos(yaw), sy = sin(yaw);
  vec3 q = position; q.y = flatPart ? 0.02 : q.y;
  vec3 pl = vec3(q.x * cy - q.z * sy, q.y, q.x * sy + q.z * cy) * vec3(sw, sh, sw) * use;
  vec4 w = bw + vec4(pl, 0.0);
  float top = flatPart ? 0.0 : position.y;
  float ph = bw.x * 0.9 + bw.z * 0.7 + uTime * 1.9 + h.x * 6.28;
  float gust = 0.65 + 0.35 * sin(uTime * 0.6 + bw.x * 0.06 + bw.z * 0.05);
  w.x += sin(ph) * 0.1 * top * top * uWind * gust; w.z += cos(ph * 1.2) * 0.07 * top * top * uWind * gust;
  vWorld = w.xyz;
  float v = 0.8 + 0.4 * fract(h.x * 13.7 + h.y * 5.3);
  vTint = TINT[int(clamp(cls, 0.0, 5.0))] * v;
  vSky = iB.z / 240.0; vTop = top;
  float cx = mod(kind, 2.0), cyy = floor(kind / 2.0);
  vUv = (uv + vec2(cx, cyy)) * 0.5;
  vec3 fc = applyFog(vec3(0.0), w.xyz, cameraPosition), one = applyFog(vec3(1.0), w.xyz, cameraPosition);
  vFog = vec4(fc, one.r - fc.r);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FS = /* glsl */`
precision highp float; precision highp sampler2D; precision highp sampler2DShadow;
#define NO_UNDER_FOG
` + ATMOS + TONE + /* glsl */`
uniform sampler2D uSprites; uniform vec3 cameraPosition;
uniform sampler2DShadow uShadow; uniform mat4 uShadowMat; uniform float uUseShadow, uShadowTexel;
float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float shadowAt(vec3 wp){   // the world's sun shadow map (same lookup as the blocks'): sprites under a tree's shade go dark too
  if (uUseShadow < 0.5) return 1.0;
  vec4 sc = uShadowMat * vec4(wp + vec3(0.0, 0.06, 0.0), 1.0);
  vec3 s = sc.xyz * 0.5 + 0.5;
  if (s.x < 0.0 || s.y < 0.0 || s.x > 1.0 || s.y > 1.0 || s.z > 1.0) return 1.0;
  float a = hash21(gl_FragCoord.xy) * 6.2831853;
  vec2 r = vec2(cos(a), sin(a)) * uShadowTexel * 1.5, r2 = vec2(-r.y, r.x);
  float z = s.z - 0.0012;
  float sh = texture(uShadow, vec3(s.xy + r, z)) + texture(uShadow, vec3(s.xy - r, z)) + texture(uShadow, vec3(s.xy + r2, z)) + texture(uShadow, vec3(s.xy - r2, z));
  float edge = smoothstep(0.0, 0.08, min(min(s.x, 1.0 - s.x), min(s.y, 1.0 - s.y)));
  return mix(1.0, sh * 0.25, edge);
}
in vec2 vUv; in vec3 vTint; in float vSky; in float vTop; in vec3 vWorld; in vec4 vFog;
layout(location = 0) out vec4 outColor;
void main(){
  vec4 t = texture(uSprites, vUv);
  if (t.a < 0.5) discard;
  vec3 albedo = t.rgb * t.rgb * vTint * 1.2;
  // the same light terms as the block shader (BLOCK_FS), so a sprite is as bright as the grass it stands on in every preset:
  // sky light squared for the ambient, sun gated by smoothstep(0.25, 0.75, sky) and by the shadow map where there is one
  // (low has none: a block under a tree there is sunlit by the same rule). Before, the sun needed sky >= 0.86, so on low,
  // where the ground under a canopy is still lit, the undergrowth got only ambient and read black.
  float sky = vSky * vSky, sun = smoothstep(0.25, 0.75, vSky) * shadowAt(vWorld);
  float ndl = mix(max(uKeyDir.y, 0.0), 0.85, 0.3);
  vec3 amb = ambientAt(vec3(0.0, 1.0, 0.0)) * sky * mix(0.6, 1.0, vTop);
  vec3 col = albedo * (uKeyCol * ndl * sun * mix(0.7, 1.0, vTop) + amb + vec3(0.03, 0.034, 0.046));
  col += albedo * uKeyCol * sun * 0.3 * pow(max(dot(normalize(vWorld - cameraPosition), uKeyDir), 0.0), 4.0);   // backlit leaves glow
  col = col * vFog.a + vFog.rgb;
  outColor = vec4(finish(col), 1.0);
}`;

// ---- geometry: 3 upright quads 60 degrees apart (ids 0-11), then the flat one (12-15) -------------------------------------
function baseGeometry() {
  const pos = [], uvs = [], idx = [];
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI / 3, dx = Math.cos(a) * 0.5, dz = Math.sin(a) * 0.5, v = k * 4;
    pos.push(-dx, 0, -dz, dx, 0, dz, dx, 1, dz, -dx, 1, -dz); uvs.push(0, 1, 1, 1, 1, 0, 0, 0); idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  pos.push(-0.5, -1, -0.5, 0.5, -1, -0.5, 0.5, -1, 0.5, -0.5, -1, 0.5); uvs.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(12, 13, 14, 12, 14, 15);   // flat: y = -1 marks it, the shader lays it at y = 0.02
  return { pos: new Float32Array(pos), uv: new Float32Array(uvs), idx: new Uint16Array(idx) };
}

export class Flora {
  constructor(U) {
    const sheet = paintSprites();
    this.tex = new THREE.DataTexture(sheet, N * 2, N * 2); this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.tex.magFilter = THREE.LinearFilter;
    this.tex.wrapS = this.tex.wrapT = THREE.ClampToEdgeWrapping; this.tex.anisotropy = 4; this.tex.needsUpdate = true;
    this.uR = { value: 0 };
    this.mat = new THREE.RawShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { ...U, uSprites: { value: this.tex }, uFloraR: this.uR }, glslVersion: THREE.GLSL3, side: THREE.DoubleSide });
    this.base = baseGeometry(); this.tris = 0;
  }
  setRange(r) { this.uR.value = r; }
  // parts: the Map of column meshes; returns a Mesh for the 2x2 group (gx, gz) or null when it has no undergrowth
  build(parts, gx, gz) {
    let n = 0; const list = [];
    for (let k = 0; k < 4; k++) { const m = parts.get((gx * 2 + (k & 1)) + ',' + (gz * 2 + (k >> 1))); if (m && m.fl) { list.push([m.fl, (k & 1) * 16, (k >> 1) * 16]); n += m.fl.length / 8; } }
    if (!n) return null;
    const A = new Uint8Array(n * 4), B = new Uint8Array(n * 4); let o = 0, x0 = 255, x1 = 0, y0 = 255, y1 = 0, z0 = 255, z1 = 0;
    for (const [fl, ox, oz] of list) for (let i = 0; i < fl.length; i += 8) {
      const x = fl[i] + ox, y = fl[i + 1], z = fl[i + 2] + oz;
      A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = fl[i + 3]; B[o] = fl[i + 4]; B[o + 1] = fl[i + 5]; B[o + 2] = fl[i + 6]; B[o + 3] = fl[i + 7]; o += 4;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.base.pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(this.base.uv, 2));
    geo.setIndex(new THREE.BufferAttribute(this.base.idx, 1));
    geo.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4));
    geo.instanceCount = n;
    const wx = gx * 32, wz = gz * 32;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(wx + (x0 + x1) / 2, (y0 + y1) / 2, wz + (z0 + z1) / 2), Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 3);
    const mesh = new THREE.Mesh(geo, this.mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    mesh.position.set(wx, 0, wz); mesh.updateMatrix(); mesh.layers.set(L_FLORA);
    mesh.userData.box = new THREE.Box3(new THREE.Vector3(wx + x0 - 1.5, y0 - 0.5, wz + z0 - 1.5), new THREE.Vector3(wx + x1 + 2.5, y1 + 2.5, wz + z1 + 2.5));
    mesh.userData.on = true; mesh.userData.flora = true; mesh.userData.count = n;
    return mesh;
  }
}
