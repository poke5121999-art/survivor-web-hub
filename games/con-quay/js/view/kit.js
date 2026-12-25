// Đồ nghề dựng part bằng code: khối vát cạnh, 5 vật liệu dùng chung, gộp theo vật liệu để mỗi part tốn tối đa 5 lượt vẽ.
// Hệ toạ độ một con quay: y hướng lên, bán kính lưỡi ngoài = 1.
//   Lõi     y  0.10 .. 0.34   r <= 0.50
//   Vòng    y -0.12 .. 0.12   r 0.52 .. 1.00 (chi tiết nhô tối đa 1.14, cao tối đa 0.24)
//   Đĩa     y -0.32 .. -0.13  r <= 0.78
//   Khớp    y -0.50 .. -0.32  r <= 0.44
//   Mũi     y -0.74 .. -0.50  r <= 0.24 (điểm chạm sàn đúng y = -0.74)
// Part vòng được dựng đối xứng quanh trục +X (góc 0), rộng size*60 độ trừ khe hở. Con quay quay thuận kim đồng hồ khi nhìn từ trên,
// nên mép đón đòn là phía góc ÂM của atan2(-z, x), tức phía +z.
import * as THREE from '../../vendor/three.module.min.js';
import { mergeGeometries, mergeVertices } from '../../vendor/BufferGeometryUtils.js';
import { toCreasedNormals } from './crease.js';

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const RING = { r0: 0.52, r1: 1.0, y0: -0.12, y1: 0.12, gap: 3.2 * DEG };
export const TIER_TRIM = ['#b9733a', '#cfd8e4', '#ffc53d', '#7ff0ff'];

const NOISE = /* glsl */`
float kHash(vec3 p){ p=fract(p*0.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float kNoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(kHash(i),kHash(i+vec3(1,0,0)),f.x),mix(kHash(i+vec3(0,1,0)),kHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(kHash(i+vec3(0,0,1)),kHash(i+vec3(1,0,1)),f.x),mix(kHash(i+vec3(0,1,1)),kHash(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

// Vân bề mặt theo toạ độ vật thể: xước tròn cho kim loại, hạt cho đá/gỗ/cao su. Không cần UV hay ảnh.
function grain(mat, kind) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 kPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nkPos = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 kPos;\n${NOISE}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${kind === 'metal' ? `float kr = length(kPos.xz);
        float kg = kNoise(vec3(kr*150., atan(kPos.z,kPos.x)*3., kPos.y*60.));
        float kw = kNoise(kPos*9.);
        roughnessFactor = clamp(roughnessFactor + (kg-.5)*.22 + (kw-.5)*.16, .06, 1.);
        diffuseColor.rgb *= .9 + .16*kw;`
    : `float kg = kNoise(kPos*70.); float kw = kNoise(kPos*13.);
        roughnessFactor = clamp(roughnessFactor + (kg-.5)*.18, .2, 1.);
        diffuseColor.rgb *= .78 + .3*kw + .14*(kg-.5);`}`);
  };
  mat.customProgramCacheKey = () => 'k-' + kind;
  return mat;
}

export const MATS = {
  metal: grain(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.96, roughness: 0.27, envMapIntensity: 1.25 }), 'metal'),
  gloss: new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.0, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.0 }),
  matte: grain(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.0, roughness: 0.86, envMapIntensity: 0.7 }), 'matte'),
  // Màu đỉnh nhân lên trên 1 để hậu kỳ bloom bắt được; `glow` nhận hệ số độ sáng khi add().
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  glass: new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0, roughness: 0.06, transparent: true, opacity: 0.42, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6, depthWrite: false }),
};

const C = new THREE.Color();
function paint(geo, color, k = 1, color2, axis = 'y') {
  const p = geo.attributes.position.array, n = p.length / 3, arr = new Float32Array(n * 3);
  C.set(color); const a0 = C.r * k, a1 = C.g * k, a2 = C.b * k;
  if (color2) {
    C.set(color2); const d0 = C.r * k - a0, d1 = C.g * k - a1, d2 = C.b * k - a2, o = axis === 'x' ? 0 : axis === 'y' ? 1 : 2, F = new Float64Array(n);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) { const v = F[i] = axis === 'r' ? Math.hypot(p[i * 3], p[i * 3 + 2]) : p[i * 3 + o]; if (v < lo) lo = v; if (v > hi) hi = v; }
    const w = hi - lo || 1; for (let i = 0; i < n; i++) { const t = (F[i] - lo) / w; arr[i * 3] = a0 + d0 * t; arr[i * 3 + 1] = a1 + d1 * t; arr[i * 3 + 2] = a2 + d2 * t; }
  } else for (let i = 0; i < arr.length; i += 3) { arr[i] = a0; arr[i + 1] = a1; arr[i + 2] = a2; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
/** Bản chép không chỉ mục, chỉ giữ vị trí và pháp tuyến (màu do paint đặt). */
const clean = (geo) => {
  const g = new THREE.BufferGeometry(), ix = geo.index?.array;
  for (const k of ['position', 'normal']) { const at = geo.attributes[k]; if (!at) continue; const s = at.array; let d; if (ix) { d = new Float32Array(ix.length * 3); for (let i = 0; i < ix.length; i++) { const j = ix[i] * 3; d[i * 3] = s[j]; d[i * 3 + 1] = s[j + 1]; d[i * 3 + 2] = s[j + 2]; } } else d = new Float32Array(s); g.setAttribute(k, new THREE.BufferAttribute(d, 3)); }
  return g;
};

// ── Khối cơ bản. Mọi hàm trả BufferGeometry đã nằm đúng chỗ trong hệ toạ độ con quay.
export const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)];

/** Đùn một đường viền trên mặt phẳng ngang. pts: [[x, z]...] ; y0 đáy, h chiều cao, bevel vát cạnh. holes: mảng đường viền. */
export function plate(pts, { y = 0, h = 0.1, bevel = 0.018, seg = 2, holes = [], crease = 38 } = {}) {
  const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const hole of holes) sh.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))));
  const b = Math.min(bevel, h * 0.45);
  const g = new THREE.ExtrudeGeometry(sh, { depth: h - b * 2, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b * 0.9, bevelOffset: -b * 0.9, bevelSegments: seg, curveSegments: 6 });
  g.translate(0, 0, b); g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  return toCreasedNormals(g, crease * DEG);
}
/** Đường viền cung tròn: bán kính trong/ngoài có thể là hàm theo t (0..1) để tạo răng, sóng, lông vũ. */
export function arcPts(r0, r1, a0, a1, n = 24) {
  const f = (r, t) => (typeof r === 'function' ? r(t) : r), out = [];
  for (let i = 0; i <= n; i++) { const t = i / n; out.push(polar(f(r1, t), a0 + (a1 - a0) * t)); }
  for (let i = n; i >= 0; i--) { const t = i / n; out.push(polar(f(r0, t), a0 + (a1 - a0) * t)); }
  return out;
}
export const sector = (r0, r1, a0, a1, opt = {}) => plate(arcPts(r0, r1, a0, a1, opt.n || Math.max(8, Math.ceil((a1 - a0) / (4 * DEG)))), opt);
export const lathe = (prof, seg = 48) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg);
export const cyl = (r0, r1, h, seg = 20) => new THREE.CylinderGeometry(r1, r0, h, seg);
export const box = (x, y, z, bev = 0) => {
  if (!bev) return new THREE.BoxGeometry(x, y, z);
  return plate([[-x / 2, -z / 2], [x / 2, -z / 2], [x / 2, z / 2], [-x / 2, z / 2]], { y: -y / 2, h: y, bevel: bev, seg: 1 });
};
export const ball = (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
export const gem = (r, d = 0) => new THREE.OctahedronGeometry(r, d);
export const torus = (R, r, seg = 10, tub = 40, arc = TAU) => new THREE.TorusGeometry(R, r, seg, tub, arc).rotateX(Math.PI / 2);
export const tube = (pts, r, seg = 32, rad = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), seg, r, rad, closed);
/** Khối thuôn theo đường cong: sừng, nanh, vuốt. w(t), h(t) là nửa bề ngang và nửa bề dày. */
export function horn(pts, w, h, seg = 18, rad = 10) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const pos = [], idx = [], up = new THREE.Vector3(0, 1, 0), T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg; curve.getPoint(t, P); curve.getTangent(t, T);
    N.crossVectors(up, T).normalize(); B.crossVectors(T, N).normalize();
    for (let j = 0; j < rad; j++) {
      const a = j / rad * TAU, x = Math.cos(a) * w(t), y = Math.sin(a) * h(t);
      pos.push(P.x + N.x * x + B.x * y, P.y + N.y * x + B.y * y, P.z + N.z * x + B.z * y);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) {
    const a = i * rad + j, b = i * rad + (j + 1) % rad, c = a + rad, d = b + rad;
    idx.push(a, b, c, b, d, c);
  }
  const s = pos.length / 3, e = s + 1; const p0 = curve.getPoint(0), p1 = curve.getPoint(1);
  pos.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
  for (let j = 0; j < rad; j++) { idx.push(s, (j + 1) % rad, j); idx.push(e, seg * rad + j, seg * rad + (j + 1) % rad); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** Gom hình học theo vật liệu. Phần chuyển động riêng thì đặt vào nhóm con bằng `sub()`. */
export class Builder {
  constructor(tier = 0) { this.tier = tier; this.trim = TIER_TRIM[tier]; this.bins = {}; this.group = new THREE.Group(); this.subs = []; }
  /** add('metal', geo, '#c0c8d4', { at:[x,y,z], rot:[x,y,z], spin: góc quanh trục con quay, scale, k: độ sáng, to: màu thứ hai, axis:'x|y|z|r' }) */
  add(mat, geo, color, { at, rot, spin, scale, k = 1, to, axis } = {}) {
    let g = clean(geo);
    if (scale) Array.isArray(scale) ? g.scale(...scale) : g.scale(scale, scale, scale);
    if (rot) { g.rotateX(rot[0]); g.rotateY(rot[1]); g.rotateZ(rot[2]); }
    if (at) g.translate(...at);
    if (spin) g.rotateY(-spin);
    paint(g, color, k, to, axis);
    (this.bins[mat] ||= []).push(g);
    return this;
  }
  /** Nhóm con có chuyển động riêng: const s = b.sub(); s.add(...); s.group.position... ; b.anim((t, st) => { s.group.rotation.y = t }) */
  sub() { const s = new Builder(this.tier); this.subs.push(s); return s; }
  anim(fn) { this._anim = fn; return this; }
  build() {
    for (const [m, list] of Object.entries(this.bins)) {
      const mesh = new THREE.Mesh(mergeGeometries(list, false), MATS[m]);
      mesh.castShadow = m !== 'glow' && m !== 'glass'; mesh.receiveShadow = mesh.castShadow; mesh.name = m;
      if (m === 'glass') mesh.renderOrder = 2;
      this.group.add(mesh);
    }
    for (const s of this.subs) this.group.add(s.build());
    if (this._anim) this.group.userData.anim = this._anim;
    return this.group;
  }
}
/** Đế chung của mọi part vòng: máng thép tối + viền theo bậc, giúp cả vòng đọc ra một khối. Part tự quyết có dùng hay không. */
export function ringBase(b, size, { r0 = RING.r0, r1 = 0.86, y = -0.1, h = 0.1, color = '#5b6678' } = {}) {
  const half = size * 30 * DEG - RING.gap / 2;
  b.add('metal', sector(r0, r1, -half, half, { y, h, bevel: 0.02 }), color);
  b.add('metal', sector(r0 + 0.005, r0 + 0.045, -half, half, { y: y + h - 0.01, h: 0.035, bevel: 0.01 }), b.trim);
  return half;
}
export const seeded = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** Studio chụp sản phẩm: vài hộp đèn mềm trên nền tối, cho kim loại có vệt sáng dài. */
export function makeEnv(renderer, { warm = '#ffb27a', cool = '#7ab8ff' } = {}) {
  const sc = new THREE.Scene();
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; void main(){ float h=p.y*.5+.5; vec3 c=mix(vec3(.10,.11,.15),vec3(.62,.70,.86),smoothstep(.25,1.,h)); gl_FragColor=vec4(c,1.); }' })));
  const lamp = (color, k, w, h, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); sc.add(m); };
  lamp('#ffffff', 18, 9, 3.2, [0, 11, 3]); lamp(warm, 9, 2.2, 9, [-11, 4, 4]); lamp(cool, 10, 2.2, 9, [11, 4, -3]);
  lamp('#ffffff', 5, 12, 0.8, [0, 3, -12]); lamp('#ffffff', 3, 3, 3, [4, 6, 11]);
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(sc, 0.02);
  pm.dispose(); sc.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); rt.texture.addEventListener('dispose', () => rt.dispose());
  return rt.texture;
}
export { THREE, mergeGeometries, mergeVertices };
