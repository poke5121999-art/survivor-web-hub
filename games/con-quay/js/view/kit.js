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
import { LOD } from './lod.js';
import { linked, frame } from './gently.js';
import { settle } from './lite.js';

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
        roughnessFactor = clamp(roughnessFactor + (kg-.5)*.28, .06, 1.);
        diffuseColor.rgb *= .92 + .12*kg;`
    : `float kw = kNoise(kPos*13.);
        roughnessFactor = clamp(roughnessFactor + (kw-.5)*.16, .16, 1.);
        diffuseColor.rgb *= .92 + .16*kw;`}`);
  };
  mat.customProgramCacheKey = () => 'k-' + kind;
  return mat;
}

export const MATS = {
  metal: grain(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.96, roughness: 0.27, envMapIntensity: 1.25 }), 'metal'),
  // Cả con quay là đồ đúc kim loại: gloss = kim loại phủ sơn bóng màu (như vỏ xe), matte = kim loại đúc nhám. Không có món nào bằng nhựa.
  gloss: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.92, roughness: 0.16, envMapIntensity: 1.45 }),
  matte: grain(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.86, roughness: 0.4, envMapIntensity: 1.35 }), 'matte'),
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
/** Dựng một món theo miếng: các khối đắt (đùn, sừng, ống) làm xong thì ghi vào cuộn `T`, quá giờ thì bỏ dở giữa chừng, lần sau dựng lại từ đầu nhưng lấy khối cũ trong cuộn nên đi tiếp chỗ dừng. Trả null nếu chưa xong. */
let tape = null; const PAUSE = Symbol('pause'), copy = (g) => new THREE.BufferGeometry().copy(g);
export function rec(fn) { return (...a) => { const T = tape; if (!T) return fn(...a); if (T.i < T.l.length) return copy(T.l[T.i++]); const t = performance.now(); if (t > (T.end ||= t + T.ms)) throw PAUSE; tape = null; let g; try { g = fn(...a); } finally { tape = T; } T.l.push(copy(g)); T.i++; return g; }; }
export function pieces(fn, T) { T.i = 0; T.end = 0; tape = T; try { return fn(); } catch (e) { if (e !== PAUSE) throw e; return null; } finally { tape = null; } }

export const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)];

/** Số cạnh của một vòng tròn. 3, 4, 6 cạnh là cố ý (gai, đầu ốc lục giác); còn lại là hình tròn nên phải tròn thật. */
const round1 = (n, k, lo, hi) => (!LOD.fine || n <= 4 || n === 6 ? n : Math.max(n, Math.min(Math.round(hi * LOD.hi), Math.max(Math.round(lo * LOD.hi), Math.round(n * k)))));
/** Bo đường viền: chỗ gãy nhẹ (dưới 47 độ) là nét cong bị chia thưa nên uốn lại, góc gắt giữ nguyên. */
function round(pts) {
  const n = pts.length; if (!LOD.fine || n < 5 || n > 160) return pts;
  const E = [], ang = []; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); if (l < 1e-6) return pts; E.push([x / l, z / l, l]); }
  for (let i = 0; i < n; i++) { const a = E[(i + n - 1) % n], b = E[i]; ang.push(Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]))); }
  const soft = ang.map((a) => a > 0.03 && a < 0.82), T = E.map((e, i) => { if (!soft[i]) return null; const a = E[(i + n - 1) % n]; if (e[2] > 2.2 * a[2]) return e; if (a[2] > 2.2 * e[2]) return a; const x = a[0] * e[2] + e[0] * a[2], z = a[1] * e[2] + e[1] * a[2], l = Math.hypot(x, z) || 1; return [x / l, z / l]; }), out = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = pts[i], b = pts[j], e = E[i], big = Math.max(soft[i] ? ang[i] : 0, soft[j] ? ang[j] : 0), m = Math.min(5, Math.ceil(big / 0.15)); out.push(a); if (m < 2) continue;
    const u = T[i] || e, v = T[j] || e, l = e[2];
    for (let k = 1; k < m; k++) { const t = k / m, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = (t3 - 2 * t2 + t) * l, h2 = 3 * t2 - 2 * t3, h3 = (t3 - t2) * l; out.push([a[0] * h0 + u[0] * h1 + b[0] * h2 + v[0] * h3, a[1] * h0 + u[1] * h1 + b[1] * h2 + v[1] * h3]); }
  }
  return out;
}
/** Đùn một đường viền trên mặt phẳng ngang. pts: [[x, z]...] ; y0 đáy, h chiều cao, bevel vát cạnh. holes: mảng đường viền. */
export const plate = rec(function plate(pts, { y = 0, h = 0.1, bevel = 0.018, seg = 2, holes = [], crease = 50 } = {}) {
  pts = round(pts); holes = holes.map(round);
  const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const hole of holes) sh.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))));
  const b = Math.min(bevel, h * 0.45);
  const g = new THREE.ExtrudeGeometry(sh, { depth: h - b * 2, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b * 0.9, bevelOffset: -b * 0.9, bevelSegments: seg, curveSegments: 6 });
  g.translate(0, 0, b); g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  return toCreasedNormals(g, crease * DEG);
});
/** Đường viền cung tròn: bán kính trong/ngoài có thể là hàm theo t (0..1) để tạo răng, sóng, lông vũ. */
export function arcPts(r0, r1, a0, a1, n = 24) {
  const f = (r, t) => (typeof r === 'function' ? r(t) : r), out = [];
  for (let i = 0; i <= n; i++) { const t = i / n; out.push(polar(f(r1, t), a0 + (a1 - a0) * t)); }
  for (let i = n; i >= 0; i--) { const t = i / n; out.push(polar(f(r0, t), a0 + (a1 - a0) * t)); }
  return out;
}
export const sector = (r0, r1, a0, a1, opt = {}) => plate(arcPts(r0, r1, a0, a1, opt.n || Math.max(8, Math.ceil((a1 - a0) / (4 * DEG)))), opt);
export const lathe = rec((prof, seg = 48) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), round1(seg, 1.6, 36, 72)));
export const cyl = rec((r0, r1, h, seg = 20) => new THREE.CylinderGeometry(r1, r0, h, round1(seg, 2.2, 22, 48)));
/** Cùng chữ ký với ConeGeometry và CylinderGeometry của three, chỉ khác là đủ cạnh để tròn. */
export const kCone = rec((r, h, seg = 12, ...o) => new THREE.ConeGeometry(r, h, round1(seg, 2.2, 20, 40), ...o));
export const kTrunk = rec((r1, r0, h, seg = 20, ...o) => new THREE.CylinderGeometry(r1, r0, h, round1(seg, 2.2, 20, 48), ...o));
export const box = (x, y, z, bev = 0) => {
  if (!bev) return new THREE.BoxGeometry(x, y, z);
  return plate([[-x / 2, -z / 2], [x / 2, -z / 2], [x / 2, z / 2], [-x / 2, z / 2]], { y: -y / 2, h: y, bevel: bev, seg: 1 });
};
export const ball = rec((r, w = 16, h = 12) => (LOD.fine ? new THREE.SphereGeometry(r, Math.min(28, Math.max(r < 0.03 ? 9 : r < 0.07 ? 14 : 20, Math.round(w * 1.4))), Math.min(20, Math.max(r < 0.03 ? 6 : r < 0.07 ? 10 : 14, Math.round(h * 1.4)))) : new THREE.SphereGeometry(r, w, h)));
export const gem = rec((r, d = 0) => new THREE.OctahedronGeometry(r, d));
export const torus = rec((R, r, seg = 10, tub = 40, arc = TAU) => new THREE.TorusGeometry(R, r, r < 0.012 ? Math.min(seg, 7) : round1(seg, 1.5, 9, 12), LOD.fine ? Math.max(tub, Math.min(60, Math.ceil(Math.max(tub * 1.4, 30 * LOD.hi * arc / TAU)))) : tub, arc).rotateX(Math.PI / 2));
export const tube = rec((pts, r, seg = 32, rad = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), LOD.fine && seg > 2 ? Math.max(seg, Math.min(110, Math.round(seg * 1.5 * LOD.hi))) : seg, r, r < 0.012 ? Math.min(rad, 7) : round1(rad, 1.5, 9, 12), closed));
/** Khối gồ ghề (đá, than, ụ đất) đúc bằng kim loại: mảng lớn giữ nếp, chỗ gãy dưới `deg` độ thì chuyển mượt. */
export const soft = (g, deg = 58) => toCreasedNormals(g, deg * DEG);
/** Khối thuôn theo đường cong: sừng, nanh, vuốt. w(t), h(t) là nửa bề ngang và nửa bề dày. */
export const horn = rec(function horn(pts, w, h, seg = 18, rad = 10) {
  if (LOD.fine) { seg = Math.max(seg, Math.min(40, Math.round(seg * 1.5 * LOD.hi))); rad = round1(rad, 1.5, 12, 18); }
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
});

/** Chép sạch, đặt vào chỗ, tô màu. */
const placed = rec((geo, color, { at, rot, spin, scale, k = 1, to, axis }) => {
  const g = clean(geo);
  if (scale) Array.isArray(scale) ? g.scale(...scale) : g.scale(scale, scale, scale);
  if (rot) { g.rotateX(rot[0]); g.rotateY(rot[1]); g.rotateZ(rot[2]); }
  if (at) g.translate(...at);
  if (spin) g.rotateY(-spin);
  return paint(g, color, k, to, axis);
});
/** Gom hình học theo vật liệu. Phần chuyển động riêng thì đặt vào nhóm con bằng `sub()`. */
export class Builder {
  constructor(tier = 0) { this.tier = tier; this.trim = TIER_TRIM[tier]; this.bins = {}; this.group = new THREE.Group(); this.subs = []; }
  /** add('metal', geo, '#c0c8d4', { at:[x,y,z], rot:[x,y,z], spin: góc quanh trục con quay, scale, k: độ sáng, to: màu thứ hai, axis:'x|y|z|r' }) */
  add(mat, geo, color, o) {
    (this.bins[mat] ||= []).push(placed(geo, color, o || {}));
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

/** Studio chụp sản phẩm: nền tối, một dải sáng ngay chân trời, vài hộp đèn hẹp. Tương phản gắt thì kim loại mới ra kim loại. */
export function makeEnv(renderer, o) { return bakeEnv(renderer, envScene(o)); }
/** Cũng ánh sáng đó, dịch shader trước rồi mới nướng, để không đứng chờ GPU giữa khung. */
export async function makeEnvSoon(renderer, o) {
  const sc = envScene(o), rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }), cam = new THREE.PerspectiveCamera(90, 1, 0.1, 100), at = (fn) => { const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); try { return fn(); } finally { renderer.setRenderTarget(old); } };
  await settle(renderer.getContext()); at(() => renderer.clear()); await settle(renderer.getContext()); await frame(); // lần chạm đầu của một máy vẽ mới: GPU dựng đồ nghề riêng cho nó
  for (const m of [sc.children[0], sc.children[1]]) { await linked(renderer, at(() => renderer.compile({ traverse: (f) => f(m), traverseVisible() {} }, cam, sc))); await frame(); } // hai loại vật liệu, mỗi khung một loại
  at(() => renderer.render(sc, cam)); await settle(renderer.getContext()); rt.dispose(); await frame(); return bakeEnv(renderer, sc);
}
function envScene({ warm = '#ffb27a', cool = '#7ab8ff' } = {}) {
  const sc = new THREE.Scene();
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; void main(){ float h=p.y*.5+.5; vec3 c=mix(vec3(.05,.055,.075),vec3(.34,.40,.54),smoothstep(.45,1.,h)); c+=vec3(1.1,1.2,1.4)*smoothstep(.10,.0,abs(p.y-.10)); c+=vec3(.16,.13,.11)*smoothstep(.0,-.6,p.y); gl_FragColor=vec4(c,1.); }' })));
  const lamp = (color, k, w, h, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); sc.add(m); };
  lamp('#ffffff', 18, 9, 3.2, [0, 11, 3]); lamp(warm, 9, 2.2, 9, [-11, 4, 4]); lamp(cool, 10, 2.2, 9, [11, 4, -3]);
  lamp('#ffffff', 5, 12, 0.8, [0, 3, -12]); lamp('#ffffff', 3, 3, 3, [4, 6, 11]); lamp('#ffffff', 12, 0.7, 10, [-6, 7, 8]); lamp('#ffffff', 10, 0.6, 10, [7, 8, 7]); lamp('#ffffff', 9, 0.6, 9, [-8, 7, -7]);
  return sc;
}
function bakeEnv(renderer, sc) {
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(sc, 0.02);
  pm.dispose(); sc.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); rt.texture.addEventListener('dispose', () => rt.dispose());
  return rt.texture;
}
export { THREE, mergeGeometries, mergeVertices };
