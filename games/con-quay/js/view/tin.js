// Xưởng đồ chơi thiếc: dụng cụ chung cho quay dị kiểu thiếc sơn cũ và kim loại đúc, cùng một thế giới với con quay thép.
// Một vật liệu lo hết sơn men, thép trần, đồng, kính, vải, đèn: mỗi đỉnh mang aW = [trần kim loại?, nhám, độ mòn, độ sáng]. Vì thế cả thân chỉ tốn một lượt vẽ,
// số lượt còn lại để dành cho phần cử động thật. Sơn tróc ở gờ và chỗ thấp lòi thép, có xước, có vết móp, muội bám phía dưới; tất cả tính trong shader theo toạ độ vật thể.
// Máy yếu: cùng hình nhưng thưa cạnh, không đinh tán, đổ về ba vật liệu cũ để toplite.js gộp như trước.
import { THREE, MATS, Builder, rec } from './kit.js';
import { weak } from './lite.js';
import { LOD } from './lod.js';

const { sin, cos, abs, max, min, PI, sqrt } = Math, V3 = THREE.Vector3; export const TAU = PI * 2, H = PI / 2;
export const mix = (a, b, t) => a + (b - a) * t, sup = (c, e) => Math.sign(c) * abs(c) ** e;
// Vòng, ống, tiện, trụ đúng số cạnh yêu cầu (bản của kit.js tự nâng số cạnh, ở đây món nhỏ rất nhiều nên phải tự quản)
export const torus = (R, r, seg = 8, tub = 36) => new THREE.TorusGeometry(R, r, seg, tub).rotateX(H);
export const tube = (pts, r, seg = 16, rad = 7, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), closed), seg, r, rad, closed);
export const lathe = (prof, seg = 36) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg);
export const cyl = (r0, r1, h, seg = 18) => new THREE.CylinderGeometry(r1, r0, h, seg);
export const isLite = () => { const f = LOD.fine, w = weak(); LOD.fine = f; return w; }; // weak() tự chỉnh LOD, trả lại như cũ

const TIN = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, envMapIntensity: 1.25 });
TIN.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aW; varying vec4 vW; varying vec3 tP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = aW; tP = position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vW; varying vec3 tP; float tM, tR, tHt;
float tH(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float tN(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(tH(i),tH(i+vec3(1,0,0)),f.x),mix(tH(i+vec3(0,1,0)),tH(i+vec3(1,1,0)),f.x),f.y),mix(mix(tH(i+vec3(0,0,1)),tH(i+vec3(1,0,1)),f.x),mix(tH(i+vec3(0,1,1)),tH(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
{ diffuseColor.rgb=max(diffuseColor.rgb,0.); float bare=clamp(vW.x,0.,1.), wear=clamp(vW.z,0.,1.); vec3 p=tP; float px=length(fwidth(p)), fine=1.-smoothstep(.012,.04,px);
  float a=tN(p*5.3), b=tN(p*17.+3.), c=mix(.5,tN(p*47.),fine); float cv=length(fwidth(vNormal/max(length(vNormal),1e-4)))/max(1e-5,length(fwidth(vViewPosition))); float edge=smoothstep(7.,34.,cv);
  float low=smoothstep(.05,-.62,p.y), m=a*.5+b*.34+c*.16 + edge*.2*wear + low*.1, th=mix(1.15,.49,wear), aa=.012+px*.6;
  float chip=wear>.01?smoothstep(th-aa,th+aa,m)*(1.-bare):0., rim=wear>.01?smoothstep(th-.035-aa,th-.012,m)*(1.-bare)*(1.-chip):0.;
  vec3 q=vec3(p.x*2.1+p.z*1.3,p.y*31.+p.x*9.,p.z*2.4-p.x); float sc=smoothstep(.93,1.,1.-abs(tN(q)*2.-1.))*smoothstep(.5,.68,b)*fine*step(.01,wear);
  vec3 steel=vec3(.36,.375,.4)*(.75+.5*c), col=diffuseColor.rgb*(.9+.18*a); col=mix(col,col*.32+vec3(.012,.006,.004),rim*.85); col=mix(col,steel,chip); col=mix(col,mix(col*.55,vec3(.5),bare*.6),sc*.55*(1.-chip));
  float soot=smoothstep(.0,-.7,p.y+ (a-.5)*.5)*wear; col*=1.-.55*soot; col=mix(col,col*vec3(.72,.6,.5),bare*wear*smoothstep(.55,.8,a)*.6);
  float mill=step(.5,bare)*(1.-step(.01,wear)); if(mill>.5){ float r=length(p.xz), an=atan(p.z,p.x), g=tN(vec3(r*130.,an*2.2,p.y*80.)), nick=smoothstep(.86,.95,tN(vec3(an*46.+p.y*9.,p.y*7.,r*9.)))*smoothstep(.88,.98,r)*fine; col=diffuseColor.rgb*(.5+.14*mix(.5,g,fine))+vec3(.2)*nick; b=mix(.5,g,fine); c=b; } /* thép tiện: vân chạy vòng theo chiều quay, mép đánh nhau thì xước sáng */
  diffuseColor.rgb=col; tM=clamp(mix(.42*step(.01,wear+.2-vW.y),1.,max(bare,chip)),0.,1.); if(vW.y>.8) tM=0.;
  tR=clamp(mix(vW.y,.38,chip)+(b-.5)*.18*step(.01,wear)+(c-.5)*.22*bare+soot*.3+sc*.12+rim*.2,.03,1.); tHt=((a-.5)*.022+(b-.5)*.006)*min(1.,wear*1.6)-chip*.0035; }`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = tR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = tM;')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 X=dFdx(-vViewPosition), Y=dFdy(-vViewPosition), R1=cross(Y,normal), R2=cross(normal,X); float d=dot(X,R1); vec2 g=vec2(dFdx(tHt),dFdy(tHt)); vec3 gr=sign(d)*(g.x*R1+g.y*R2); float gl=length(gr), dl=abs(d); if(gl>dl*.9) gr*=dl*.9/max(gl,1e-12); vec3 nn=dl*normal-gr; float l2=dot(nn,nn); if(l2>1e-20&&l2<1e20) normal=nn/sqrt(l2); } /* mặt gần cạnh thì d về 0: chặn để không ra điểm ảnh hỏng */`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += max(vColor,0.) * max(vW.w,0.) * 5.;');
};
TIN.customProgramCacheKey = () => 'tin-3'; MATS.tin ||= TIN;

/** Chất liệu: [trần, nhám, mòn, sáng]. */
export const K = { paint: [0, 0.31, 0.7, 0], enamel: [0, 0.18, 0.68, 0], clean: [0, 0.2, 0.2, 0], steel: [1, 0.33, 0.5, 0], chrome: [1, 0.16, 0.25, 0], brass: [1, 0.28, 0.5, 0], mill: [1, 0.34, 0, 0] /* thép, đồng tiện sạch */, cast: [1, 0.55, 0.7, 0], glass: [0, 0.04, 0, 0], cloth: [0, 0.95, 0, 0], lamp: [0, 0.3, 0, 0.4] };
const BIN = { cloth: 'matte', cast: 'matte', steel: 'metal', chrome: 'metal', brass: 'metal', mill: 'metal', lamp: 'glow' }, C = new THREE.Color();
export const STEEL = '#8b929c', BRASS = '#c08a34', DARK = '#3a3d44', SOOT = '#17130f';

/** Khung đặt cụm: y theo n, -x chỉ lên trời (mí mắt, vít nằm đúng chiều), xoay quanh n góc r. */
const frame = (p, n, r = 0, s = 1) => { const Y = new V3(...n).normalize(), X = abs(Y.y) > 0.985 ? new V3(1, 0, 0) : new V3(0, -1, 0); X.addScaledVector(Y, -X.dot(Y)).normalize(); return new THREE.Matrix4().makeBasis(X, Y, new V3().crossVectors(X, Y)).setPosition(...p).multiply(new THREE.Matrix4().makeRotationY(r)).scale(new V3(s, s, s)); };
let RIV = null, DET = 1;
/** Bớt cạnh của khối lớn cho con nhiều chi tiết. */
export const detail = (k) => { DET = k; };

/** Bọc một Builder: T.add(chất, hình, màu, đặt chỗ) ghi thêm aW cho từng đỉnh. */
export function on(b, L = isLite()) {
  const T = {
    b, L, n: (k) => max(3, Math.round(k * (L ? 0.32 : k > 24 ? DET : 1))),
    add(kind, g, color, o) { if (L) return b.add(BIN[kind] || 'gloss', g, color, { ...o, k: kind === 'lamp' ? 1.3 : 1 }), T; b.add('tin', g, color, o); const q = b.bins.tin[b.bins.tin.length - 1]; T.w(q, o?.wear === undefined ? K[kind] : [K[kind][0], o.rough ?? K[kind][1], o.wear, o.glow ?? K[kind][3]]); return T; },
    w(g, w) { const n = g.attributes.position.count, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) a[i * 4 + j] = Math.round(w[j] * 255); g.setAttribute('aW', new THREE.BufferAttribute(a, 4, true)); },
    /** Hình thô có màu và chất riêng từng đỉnh. */
    raw(pos, nor, col, w) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); if (!L) g.setAttribute('aW', new THREE.BufferAttribute(new Uint8Array(w.map((v) => Math.round(v * 255))), 4, true)); (b.bins[L ? 'gloss' : 'tin'] ||= []).push(g); return T; },
    /** Dựng một cụm ở hệ riêng (y là trục ra ngoài) rồi đặt tại p, hướng n, xoay quanh n góc r. */
    at(p, n, fn, r = 0, s = 1) { const t = new Builder(0), M = frame(p, n, r, s); fn(on(t, L)); for (const [k, l] of Object.entries(t.bins)) for (const g of l) (b.bins[k] ||= []).push(g.applyMatrix4(M)); return T; },
    /** Đinh tán đầu tròn. */
    riv(p, n, r = 0.024, c = STEEL, kind = 'steel') { if (!L) T.at(p, n, (t) => t.add(kind, RIV, c, { scale: r })); return T; },
    /** Gờ gấp mép chạy theo đường. */
    bead(pts, r, c, kind = 'steel', seg) { return T.add(kind, tube(pts, r, T.n(seg || pts.length * 3), L ? 4 : 7), c); },
  };
  return T;
}

/** Mặt tham số f(a, v) có pháp tuyến giải tích; seam mượt giữa các mảnh. */
export const surf = rec(function surf(f, u0, u1, nu, v0, v1, nv, flip) {
  const pos = [], nor = [], e = 1e-3, rows = [], a = new V3(), b = new V3(), q = new V3();
  for (let i = 0; i <= nu; i++) { const row = []; rows.push(row); for (let j = 0; j <= nv; j++) {
    const u = mix(u0, u1, i / nu), v = mix(v0, v1, j / nv), p = f(u, v), pu = f(u + e, v), pm = f(u - e, v), qu = f(u, v + e), qm = f(u, v - e);
    a.set(pu[0] - pm[0], pu[1] - pm[1], pu[2] - pm[2]); b.set(qu[0] - qm[0], qu[1] - qm[1], qu[2] - qm[2]); q.crossVectors(a, b); if (q.lengthSq() < 1e-28) q.set(0, j < nv / 2 ? 1 : -1, 0); q.normalize(); if (flip) q.negate(); row.push([p, [q.x, q.y, q.z]]);
  } }
  const put = (r) => { pos.push(...r[0]); nor.push(...r[1]); }; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const A = rows[i][j], B = rows[i + 1][j], D = rows[i + 1][j + 1], E = rows[i][j + 1]; (flip ? [A, D, B, A, E, D] : [A, B, D, A, D, E]).forEach(put); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
});
RIV = surf((a, v) => [min(1, v * 1.06) * cos(a), v > 0.94 ? -0.3 : 0.78 * sqrt(max(0, 1 - (v / 0.96) ** 2)), min(1, v * 1.06) * sin(a)], 0, TAU, 9, 0.02, 0.94, 2);
/** Sừng, nanh, băng: khung chuyển dần dọc đường nên chúc thẳng xuống không thắt nút. */
export function tusk(pts, w, h, seg = 14, rad = 14) {
  const cv = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), pos = [], idx = [], D = new V3(), N = new V3(), B = new V3(), Q = new V3(), U0 = new V3(0, 1, 0);
  for (let i = 0; i <= seg; i++) { const t = i / seg; cv.getPoint(t, Q); cv.getTangent(t, D); if (!i) { if (abs(D.y) > 0.97) U0.set(1, 0, 0); N.crossVectors(U0, D).normalize(); } else N.addScaledVector(D, -N.dot(D)).normalize(); B.crossVectors(D, N); for (let j = 0; j < rad; j++) { const a = j / rad * TAU, x = cos(a) * w(t), y = sin(a) * h(t); pos.push(Q.x + N.x * x + B.x * y, Q.y + N.y * x + B.y * y, Q.z + N.z * x + B.z * y); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * rad + j, b = i * rad + (j + 1) % rad, c = a + rad, d = b + rad; idx.push(a, b, c, b, d, c); } for (const [e, k] of [[0, 1], [seg * rad, 0]]) for (let j = 1; j < rad - 1; j++) idx.push(...(k ? [e, e + j + 1, e + j] : [e, e + j, e + j + 1]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Pháp tuyến của f tại (a, v). s = -1 thì lật. */
export function nrm(f, a, v, s = 1) { const e = 2e-3, p = f(a + e, v), q = f(a - e, v), r = f(a, v + e), t = f(a, v - e), n = new V3(p[0] - q[0], p[1] - q[1], p[2] - q[2]).cross(new V3(r[0] - t[0], r[1] - t[1], r[2] - t[2])).normalize().multiplyScalar(s); return [n.x, n.y, n.z]; }
/** Vỏ tròn xoay từ biên dạng [[r, y]...] đi từ đỉnh xuống đáy; mod nắn thêm. */
export function skin(prof, mod) { const c = new THREE.CatmullRomCurve3(prof.map(([r, y]) => new V3(r, y, 0)), false, 'centripetal'), q = new V3(); return (a, v) => { c.getPoint(max(0, min(1, v)), q); let r = max(q.x, 0), y = q.y; if (mod) [r, y] = mod(a, v, r, y); return [r * cos(a), y, r * sin(a)]; }; }
/** Toạ độ dán lên vỏ: (u sang phải, w lên trên, h ra ngoài) quanh góc a0 và v0. */
export const onSkin = (f, v0, r0, Lp, a0 = 0) => (u, w, h) => { const a = a0 - u / r0, v = v0 - w / Lp, p = f(a, v), n = nrm(f, a, v); return [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h]; };
/** Tấm vá ôm mặt M: viền siêu elip, mép vát, giữa hơi phồng. */
export const patch = (T, kind, M, rx, ry, c, { u = 0, v = 0, h = 0.03, dome: d = 0.015, e = 1, rot = 0, n = 40, to } = {}) => { const g = (a, s) => { const k = min(1, s), x = sup(cos(a), e) * rx * k, y = sup(sin(a), e) * ry * k, cr = cos(rot), sr = sin(rot), hh = k < 0.9 ? h + d * (1 - (k / 0.9) ** 2) : mix(h, -0.012, ((k - 0.9) / 0.1) ** 2); return M(u + x * cr - y * sr, v + x * sr + y * cr, hh); }; return T.add(kind, surf(g, 0, TAU, T.n(n), 0.001, 0.999, T.L ? 5 : 12, true), c, { to }); };
/** Bầu dục mịn. */
export const ell = (T, kind, p, r, c, o = {}) => T.add(kind, surf((a, v) => { const f = v * PI, s = sin(f); return [r[0] * s * cos(a), r[1] * cos(f), r[2] * s * sin(a)]; }, 0, TAU, T.n(o.w || 40), 0.0005, 0.9995, T.n(o.h || 24)), c, { at: p, to: o.to, rot: o.rot, wear: o.wear, rough: o.rough });
/** Lá thép: sống giữa nổi, mép mài sáng thành thép trần. w(t) nửa bề rộng. up: hướng mặt trên. */
export function blade(T, pts, w, c0, c1, { th = 0.025, up = [0, 1, 0], n = 12, edge = '#aeb6c0', kind = 'paint', keen = 1 } = {}) {
  const cv = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), P = new V3(), D = new V3(), S = new V3(), N = new V3(...up), a = new THREE.Color(c0), b = new THREE.Color(c1), E = new THREE.Color(edge), rows = [], W = K[kind], pos = [], nor = [], col = [], ww = []; n = T.n(n);
  for (let i = 0; i <= n; i++) { const t = i / n; cv.getPoint(t, P); cv.getTangent(t, D); S.crossVectors(D, N).normalize(); N.crossVectors(S, D).normalize(); const h = max(0.0015, w(t)), k = th * (1 - 0.7 * t), q = (s, y) => [P.x + S.x * s * h + N.x * y, P.y + S.y * s * h + N.y * y, P.z + S.z * s * h + N.z * y]; C.copy(a).lerp(b, t); rows.push({ p: [q(-1, 0), q(-0.72, k * 0.55), q(0, k), q(0.72, k * 0.55), q(1, 0), q(0, -k * 0.35)], n: [N.x, N.y, N.z], s: [S.x, S.y, S.z], k: k / h, c: [C.r, C.g, C.b] }); }
  const put = (r, j, nx) => { const s = nx, l = Math.hypot(1, s); pos.push(...r.p[j]); nor.push(...[0, 1, 2].map((q) => (r.n[q] + r.s[q] * s) / l)); const e = (j === 0 || j === 4) && keen; col.push(...(e ? [E.r, E.g, E.b] : r.c)); ww.push(...(e ? [1, 0.24, 0.3, 0] : W)); };
  const strip = (j0, j1, s0, s1) => { for (let i = 0; i < n; i++) { const A = rows[i], B = rows[i + 1]; put(A, j0, s0); put(A, j1, s1); put(B, j1, s1); put(A, j0, s0); put(B, j1, s1); put(B, j0, s0); } };
  strip(0, 1, -1.4, -0.9); strip(1, 2, -0.35, -0.22); strip(2, 3, 0.22, 0.35); strip(3, 4, 0.9, 1.4); // mặt trên bốn dải, mặt dưới hai
  for (let i = 0; i < n; i++) { const A = rows[i], B = rows[i + 1]; for (const [j0, j1] of [[4, 5], [5, 0]]) for (const [r, j] of [[A, j0], [A, j1], [B, j1], [A, j0], [B, j1], [B, j0]]) { pos.push(...r.p[j]); nor.push(-r.n[0], -r.n[1], -r.n[2]); col.push(r.c[0] * 0.5, r.c[1] * 0.5, r.c[2] * 0.5); ww.push(...W); } }
  return T.raw(pos, nor, col, ww);
}
/** Mắt đèn: vành thép bắt vít, chao kính, con ngươi, mí tôn. look: [ngang, dọc] lệch con ngươi; lid 0..1 mí che, tilt nghiêng mí (cau có khi dương về phía mũi). */
export function eye(T, p, n, r, { c = '#efe6cf', iris = '#1a0f0a', lamp = 0, pup = 0.5, look = [0, 0], lid = 0, tilt = 0, lidC = '#c78a00', rim = STEEL, roll = 0, rivs = 6 } = {}) {
  return T.at(p, n, (t) => {
    t.add('steel', lathe([[r * 0.98, -r * 0.5], [r * 1.3, -r * 0.4], [r * 1.3, r * 0.05], [r * 1.18, r * 0.22], [r * 1.0, r * 0.2], [r * 0.96, r * 0.02]], t.n(26)), rim); for (let i = 0; i < rivs; i++) { const a = i / rivs * TAU + 0.3; t.riv([cos(a) * r * 1.16, r * 0.17, sin(a) * r * 1.16], [cos(a) * 0.4, 1, sin(a) * 0.4], r * 0.1); }
    const B = (a, v) => { const f = v * H, s = sin(f); return [r * s * cos(a), r * 0.62 * cos(f), r * s * sin(a)]; }, G = (cx, cz, R, k) => (a, v) => { const x = cx + R * v * cos(a), z = cz + R * v * sin(a), q = min(0.98, Math.hypot(x, z) / r); return [x, r * 0.62 * sqrt(1 - q * q) + k, z]; };
    t.add(lamp ? 'lamp' : 'glass', surf(B, 0, TAU, t.n(28), 0.001, 1, t.n(10)), c, lamp ? { wear: 0, glow: lamp } : undefined);
    if (pup) t.add('glass', surf(G(-look[1] * r, -look[0] * r, r * pup, r * 0.025), 0, TAU, t.n(20), 0.001, 1, t.L ? 2 : 4), iris); t.add('lamp', surf(G(-(look[1] + 0.3) * r, -(look[0] - 0.22) * r, r * 0.13, r * 0.05), 0, TAU, 9, 0.001, 1, 2), '#ffffff', { wear: 0, glow: 0.35 });
    if (lid) { const R = 1.09, L2 = (a, v) => { const f = mix(-0.1, PI * lid, v), x = cos(f), y = sin(f); return [-r * R * x * abs(sin(a)) ** 0.9, r * 0.68 * R * y * abs(sin(a)) ** 0.9 + r * 0.05, r * R * cos(a)]; }; t.at([0, 0, 0], [0, 1, 0], (q) => { q.add('paint', surf(L2, 0.02, PI - 0.02, t.n(22), 0, 1, t.n(9), true), lidC); q.add('paint', surf(L2, 0.02, PI - 0.02, t.n(22), 0, 1, t.n(5)), SOOT); if (!q.L) q.bead(Array.from({ length: 9 }, (_, i) => L2(0.1 + (PI - 0.2) * i / 8, 1)), r * 0.045, lidC, 'paint', 18); }, tilt); }
  }, roll);
}
/** Khoá dây cót: cánh bướm quay đều. Một lượt vẽ. p gốc, n hướng ra, s cỡ. */
export function key(D, b, p, n, s = 0.3, { c = BRASS, sp = 1.6 } = {}) {
  const T0 = on(b); T0.at(p, n, (t) => { t.add('steel', lathe([[s * 0.36, -s * 0.12], [s * 0.36, s * 0.05], [s * 0.26, s * 0.12], [s * 0.16, s * 0.12]], t.n(22)), DARK); for (let i = 0; i < 5; i++) t.riv([cos(i * 1.257) * s * 0.29, s * 0.09, sin(i * 1.257) * s * 0.29], [0, 1, 0], s * 0.05); });
  const q = b.sub(), t = on(q); q.group.position.set(...p); t.add('brass', cyl(s * 0.085, s * 0.1, s * 0.75, t.n(14)), c, { at: [0, s * 0.35, 0] }); t.add('brass', torus(s * 0.12, s * 0.035, 6, t.n(18)), c, { at: [0, s * 0.62, 0] });
  for (const e of [-1, 1]) { t.add('brass', torus(s * 0.27, s * 0.085, t.n(9), t.n(28)), c, { rot: [H, 0, 0], at: [e * s * 0.33, s * 0.92, 0], scale: undefined }); }
  ell(t, 'brass', [0, s * 0.86, 0], [s * 0.13, s * 0.13, s * 0.13], c, { w: 14, h: 9 });
  const Q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(...n).normalize()), R = new THREE.Quaternion(), Y = new V3(0, 1, 0); D.anim((time, st) => q.group.quaternion.copy(Q).multiply(R.setFromAxisAngle(Y, -time * sp - (st.flash || 0) * 2)));
}
/** Bông (len thép trắng) xì ra từ đường nứt. */
export function fluff(T, p, r, n, seed = 1, c = '#d9d0bf') { let s = seed * 97.13; const R = () => { s = (s * 16807 + 11) % 2147483647; return (s % 1000) / 1000; }; for (let i = 0; i < (T.L ? n / 4 : n); i++) { const a = R() * TAU, f = R() * PI, k = r * (0.3 + 0.75 * R()), q = r * (0.34 + 0.3 * R()); ell(T, 'cloth', [p[0] + k * sin(f) * cos(a), p[1] + k * cos(f) * 0.8, p[2] + k * sin(f) * sin(a)], [q, q * 0.9, q], c, { w: 9, h: 4 }); } return T; }
/** Mũi quay thép, chạm sàn đúng -0.74. */
export function foot(D, y0, r0, { ring = BRASS, kind = 'brass' } = {}, fn) {
  D.chunk('tip', 0, [0, -0.45, 0], (b) => { const T = on(b), h = y0 + 0.74, Y = (k) => -0.74 + h * k; T.add('steel', lathe([[0.0001, -0.74], [0.03, -0.735], [r0 * 0.42, Y(0.4)], [r0 * 0.62, Y(0.62)], [r0 * 0.66, Y(0.66)], [r0 * 0.82, Y(0.69)], [r0 * 0.86, Y(0.8)], [r0, Y(0.83)], [r0, y0 - 0.01], [r0 * 0.9, y0 + 0.02], [0.0001, y0 + 0.02]], T.n(40)), '#a7adb6'); T.add(kind, torus(r0 * 0.99, 0.022, T.L ? 4 : 8, T.n(40)), ring, { at: [0, y0 - 0.02, 0] }); fn?.(T, b); });
}

// ───── hơi nước: ít tấm ảnh nhỏ luôn quay về máy, bay lên rồi tan. Một lượt vẽ, máy yếu bỏ.
const uT = { value: 0 };
const STEAM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT }, vertexShader: `attribute vec4 aS; uniform float uT; varying vec3 vS; void main(){ float l=fract(uT*.55+aS.z); vec3 p=position+vec3(sin(aS.z*40.+l*3.)*.16*l,l*.62,cos(aS.z*31.+l*2.)*.16*l); vec4 m=modelViewMatrix*vec4(p,1.); float s=length(vec3(modelMatrix[0]))*(.05+.2*l)*aS.w; float r=aS.z*6.+uT*.4; m.xy+=mat2(cos(r),-sin(r),sin(r),cos(r))*aS.xy*s; vS=vec3(aS.xy,l); gl_Position=projectionMatrix*m; }`,
  fragmentShader: `varying vec3 vS; void main(){ float d=length(vS.xy); float a=smoothstep(1.,.1,d)*smoothstep(0.,.12,vS.z)*(1.-vS.z)*.42*(.8+.2*sin(vS.x*5.+vS.y*4.)); if(a<.004) discard; gl_FragColor=vec4(vec3(.95,.96,1.),a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
export function steam(D, b, at, n = 12, spread = 0.1) {
  if (isLite()) return; const s = b.sub(), pos = [], nor = [], col = [], aS = []; s.mat = STEAM;
  for (let i = 0; i < n; i++) { const a = i * 2.4, r = spread * sqrt((i + 0.5) / n), p = [at[0] + r * cos(a), at[1], at[2] + r * sin(a)], z = i / n; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(...p); nor.push(0, 1, 0); col.push(0.6, 0.6, 0.6); aS.push(x, y, z, 0.8 + 0.4 * ((i * 7) % 5) / 5); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 4)); (s.bins.glass ||= []).push(g); D.anim((t) => { uT.value = t; });
}
