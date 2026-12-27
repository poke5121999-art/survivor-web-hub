// Linh thú TRANH VẼ: tranh chính là linh thú. Tranh trồi (ulti-<id>-rise) dâng lên từ chính con quay, sống bằng lưới cong (cánh vỗ, thân uốn, đuôi lửa chảy); tranh đánh (ulti-<id>-strike) lao tới, mũi vuốt chạm con quay địch.
// Lần tung đầu của mỗi bên là màn LỚN (paintBig, camBig): dải mắt (js/ui/fight.js) cắt thẳng sang máy hạ thấp, tranh cao chừng 70 % khung, trời đất riêng của từng con, rồi đánh từ trên xuống. Các lần sau nhỏ và nhanh (paint).
// Nhịp, đường bay của con quay, nứt sàn: beastfilm.js (near). Nét gió, ô thoáng: beastwind.js. Tranh nền trong suốt nướng bằng tools/bake-ulti.py, mực trong hình đặc và đen, không đụng tới dấu ✦.
//   const b = await makeBeast(id, { lite }); root.add(b.group); b.play(beastFx, U, now, dt); b.hide(); b.dispose()
import * as THREE from '../../vendor/three.module.min.js';
import { noiseTexture } from './fx.js';
import { DASH } from '../data/banner.js';
import { kit, V, W, PM, TAU, cl, sm, mix, floorY } from './sigkit.js';
import { Wind, Crack, winU, winFs } from './beastwind.js';
import { filmState, near, once, wake, slash, swoop } from './beastfilm.js';
const { sin, cos, max, min, abs, PI, hypot } = Math, FA = V(), FB = V(), FC = V(), RX = V(), UY = V(), FW = V(), VP = V();

// an: gốc của tranh trồi (chỗ xoáy, uv) · hit: mũi vuốt của tranh đánh (uv) · ar: rộng / cao · rise, strike, small: tranh trồi, tranh đánh lần đầu, tranh đánh lần sau cao bao nhiêu phần khung · rf, face: tranh trồi, tranh đánh vẽ nhìn sang phải (1) hay trái (-1) · low: mặt bắt đầu từ đâu tính từ dưới lên
// way: cách đánh. dive bổ nhào · bolt nhấc lên rồi giáng · pounce rạp xuống rồi vồ thấp · drop nhảy lên, treo một nhịp, rơi bẹp xuống · split tan vào lửa tím, ba bóng khép lại thành một
const ART = {
  'chu-tuoc': { kind: 0, way: 'dive', col: [1, 0.3, 0.04], hot: [1, 0.8, 0.35], an: [0.51, 0.1], hit: [0.56, 0.12], rf: 1, face: -1, low: 0.24, ar: [1.198, 1], rise: 0.69, strike: 0.57, small: 0.4 },
  'thanh-long': { kind: 1, way: 'bolt', col: [0.1, 0.5, 1], hot: [0.75, 0.96, 1], an: [0.51, 0.12], hit: [0.84, 0.1], rf: 1, face: 1, low: 0.34, ar: [1, 1], rise: 0.72, strike: 0.56, small: 0.37 },
  'bach-ho': { kind: 2, way: 'pounce', col: [0.2, 0.85, 0.66], hot: [0.9, 1, 0.97], an: [0.37, 0.16], hit: [0.33, 0.12], rf: 1, face: -1, low: 0.39, ar: [1, 1], rise: 0.74, strike: 0.56, small: 0.35 },
  'huyen-vu': { kind: 3, way: 'drop', col: [0.75, 0.5, 0.12], hot: [1, 0.9, 0.55], an: [0.5, 0.13], hit: [0.42, 0.14], rf: 1, face: -1, low: 0.3, ar: [1, 1], rise: 0.7, strike: 0.56, small: 0.37 },
  'cuu-vi-ho': { kind: 4, way: 'split', col: [0.6, 0.2, 1], hot: [1, 0.72, 1], an: [0.52, 0.2], hit: [0.3, 0.1], rf: -1, face: -1, low: 0.3, ar: [1, 1], rise: 0.72, strike: 0.56, small: 0.38 },
};
export const hasArt = (id) => id in ART;

// ───── tranh: giữ màu đã nhân độ trong (viền không ám đen), không để three đổi hệ màu; bậc nhẹ thu về 512 điểm và giữ suốt phiên
const TEX = new Map(), url = (n) => new URL(`../../art/${n}.webp`, import.meta.url).href;
async function load(n, lite) {
  const im = await createImageBitmap(await (await fetch(url(n), { priority: 'high' })).blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none', ...(lite ? { resizeWidth: 512, resizeQuality: 'medium' } : {}) });
  const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = !lite; t.minFilter = lite ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.anisotropy = lite ? 1 : 4; t.needsUpdate = true; return t;
}
const pic = (n, lite) => { const k = n + (lite ? '|n' : ''); let p = TEX.get(k); if (!p) { p = load(n, lite); p.catch(() => TEX.delete(k)); TEX.set(k, p); } return p; };
export const warmArt = (id, lite) => Promise.all([pic(`ulti-${id}-rise`, lite), pic(`ulti-${id}-strike`, lite)]);

const VS = `uniform vec3 uB, uX, uY; uniform vec2 uAn, uV; uniform float uT, uGrow, uKind, uStr, uMir, uK, uRoll; varying vec2 vU;
  void main(){ vU=uv; vec2 q=uv-uAn; float y=uv.y, x=uv.x-.5, t=uT, k=uK;
    if(uKind<.5){ float w=abs(x-(uStr>.5?-.02:.09)), f=sin(t*(uStr>.5?17.:10.)), r=pow(w*2.,1.6)*smoothstep(.25,.55,y); q.y+=f*r*(uStr>.5?.09:.17)*k; q.x*=1.-abs(f)*.1*r*k; q.x+=sin(y*9.-t*8.)*.03*(1.-smoothstep(.1,.5,y))*k*(1.-uStr*.6); }
    else if(uKind<1.5){ float fr=uStr>.5?.45:1.; q.x+=sin(y*8.-t*9.)*.03*k*fr; q.y+=sin(x*9.+t*7.)*.022*k*fr; float hd=smoothstep(.55,.9,y)*smoothstep(.0,.25,x)*(1.-uStr); q+=vec2(sin(t*6.),cos(t*5.))*.024*hd*k; }
    else if(uKind<2.5){ float fr=uStr>.5?.5:1., hd=smoothstep(.45,.85,y); q.y+=sin(t*6.)*.014*hd*k*fr; q+=vec2(-.03,.05)*sin(t*7.)*smoothstep(.12,.32,x)*smoothstep(.55,.85,y)*k*(1.-uStr); q.x+=sin(y*10.-t*11.)*.02*(1.-smoothstep(0.,.45,y))*k*fr; }
    else if(uKind<3.5){ float b=sin(t*4.); q.y*=1.+b*.022*k; q.x*=1.+b*.016*k; q+=vec2(sin(t*6.+y*7.),cos(t*5.+x*6.)*.5)*.03*smoothstep(.12,.3,x)*smoothstep(.45,.75,y)*k*(1.-uStr*.6); }
    else { vec2 c=vec2(x-.04,y-.42); float r=length(c), an=atan(c.y,c.x), w=smoothstep(.2,.52,r)*smoothstep(-.25,.15,c.y+.1)*(1.-uStr*.4); q+=vec2(-c.y,c.x)*sin(t*5.5+an*3.1)*.11*w*k; q+=normalize(c+1e-4)*sin(t*7.5+an*5.)*.016*w*k; }
    if(uStr<.5){ q.x+=sin(y*20.-t*11.)*.013*(1.-smoothstep(0.,.3,y)); q.y*=mix(.2,1.,uGrow); q.x*=mix(.16,1.,smoothstep(0.,1.,uGrow*1.7-y*.7)); } /* dâng lên: chân hẹp như cột lửa, trên bung ra */
    q.x*=uMir; float d=length(uv-uAn); q-=uV*d*d; /* lao: chỗ càng xa mũi vuốt càng bị kéo dài về sau */
    float c=cos(uRoll), s=sin(uRoll); q=vec2(q.x*c-q.y*s,q.x*s+q.y*c); gl_Position=projectionMatrix*viewMatrix*vec4(uB+uX*q.x+uY*q.y,1.); }`;
/** Ô thoáng của tranh: uWy là độ dẹt (máy thấp thì con quay dẹt), uFr 1: phần dưới con quay để lửa, nước vòng ra trước mặt nó. */
const winFs2 = (fs) => winFs(fs).replace('uniform vec4 uW0, uW1;', 'uniform vec4 uW0, uW1; uniform float uWy, uFr; uniform vec4 uFw, uRim;').replace('1.2)/w.z;', 'uWy)/w.z; if(d.y<0.) d.y*=1.+uFr;');
// Màu ra đúng như tranh: bậc thường đi ngược phép nén sáng của post.js trước khi ghi, bậc nhẹ ghi thẳng.
const UN = 'vec3 un(vec3 y){ y=min(y,vec3(.86)); vec3 a=2.51-2.43*y, b=.59*y-.03; return (b+sqrt(b*b+.56*y*a))/(2.*a)/.72; }';
const FS = (lite) => winFs2(`uniform sampler2D map, uN; uniform vec2 uAn; uniform vec3 uCol, uHot; uniform float uT, uRev, uDis, uA, uStr, uFlash; varying vec2 vU;
  ${UN}
  void main(){ vec2 u=vU; float low=uStr>.5?.25:1.-smoothstep(.05,.42,u.y); vec4 n=texture2D(uN,vec2(u.x*1.3,u.y*1.1-uT*.8)), n2=texture2D(uN,u*.8+vec2(uT*.05,-uT*.2));
    u+=(n.rg-.5)*(.004+.03*low+uDis*.1)*vec2(1.,1.4); u.y-=uDis*.06*n.g; vec4 p=texture2D(map,u); float bx=step(.002,u.x)*step(u.x,.998)*step(.002,u.y)*step(u.y,.998), a=p.a*bx; vec3 c=p.rgb/max(p.a,.004); float l=max(c.r,max(c.g,c.b));
    float d=length((vU-uAn)*vec2(.55,1.)), q=uRev*1.5-d-n2.r*.4, vis=smoothstep(0.,.05,q), ed=smoothstep(0.,.03,q)*(1.-smoothstep(.03,.15,q))*step(uRev,.995);
    if(uDis>.001){ float e=n.r*.55+n2.g*.45+.12-uDis*1.2; vis*=smoothstep(0.,.05,e); ed+=1.-smoothstep(0.,.12,e); }
    c*=1.+.12*sin(uT*9.-vU.y*7.)*smoothstep(.55,.95,l); c=mix(c,mix(uHot,vec3(1.),.35),max(uFlash*.6*smoothstep(.1,.6,l),clamp(ed,0.,1.)*.85)); a*=vis*uA; if(a<.004) discard;
    c=pow(clamp(c,0.,1.),vec3(${lite ? '1.' : '2.2'})); gl_FragColor=vec4(${lite ? 'c' : 'un(c)'}*a,a); gl_FragColor*=win(); if(uRim.a>.01){ vec2 d2=(gl_FragCoord.xy/uRes-uFw.xy)*vec2(uRes.x/uRes.y,uWy)/uFw.z; float g=smoothstep(.17,.05,abs(length(d2)-.9))*uRim.a*a; gl_FragColor=mix(gl_FragColor,vec4(uRim.rgb,1.),g); } }`);
const GEO = new THREE.PlaneGeometry(1, 1, 32, 32), v3 = (a) => new THREE.Vector3(...a);
/** Chín đốm lửa tím của cáo: vẽ bằng shader theo nét tranh (viền mực, ba mảng màu), một lượt vẽ. */
class Wisps {
  constructor(lite) {
    const p = [], ix = []; for (let n = 0; n < 9; n++) { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push(x, y, n); const a = n * 4; ix.push(a, a + 1, a + 2, a, a + 2, a + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    this.P = Array.from({ length: 9 }, () => new THREE.Vector4(0, 0, 0, 0)); this.u = { uP: { value: this.P }, uT: { value: 0 } }; this.on = [];
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PM, toneMapped: false, uniforms: this.u, vertexShader: 'uniform vec4 uP[9]; varying vec3 vQ; void main(){ vec4 a=uP[int(position.z+.5)]; vQ=position; vec4 m=viewMatrix*vec4(a.xyz,1.); m.xy+=position.xy*vec2(.44,.66)*a.w; gl_Position=projectionMatrix*m; }',
      fragmentShader: `varying vec3 vQ; uniform float uT; ${UN} void main(){ vec2 q=vQ.xy; float h=q.y*.5+.5; q.x+=(sin(q.y*4.-uT*10.+vQ.z*2.)*.2+sin(q.y*9.-uT*17.+vQ.z)*.06)*h; float w=.72*sqrt(max(0.,h*1.15-.02))*(1.-smoothstep(.15,.97,h)), d=w-abs(q.x); if(d<=0.) discard; vec3 c=vec3(.09,.02,.2); c=mix(c,vec3(.44,.1,.88),smoothstep(.05,.075,d)); c=mix(c,vec3(.85,.3,1.),smoothstep(.17,.2,d)); c=mix(c,vec3(1.,.84,1.),smoothstep(.31,.34,d)*step(h,.5)); c=pow(c,vec3(${lite ? '1.' : '2.2'})); float a=smoothstep(0.,.03,d); gl_FragColor=vec4(${lite ? 'c' : 'un(c)'}*a,a); }` }));
    this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 12;
  }
  light(n, p) { this.P[n].set(p.x, p.y, p.z, 0); this.on[n] = this.t; }
  /** k: còn cháy bao nhiêu (tắt dần khi cáo lao đi). */
  set(t, k) { this.t = this.u.uT.value = t; let any = 0; for (let n = 0; n < 9; n++) { const a = this.on[n] === undefined ? 0 : sm(0, 0.16, t - this.on[n]) * k; this.P[n].w = a * (1 + 0.08 * sin(t * 13 + n * 2)); any += a; } this.m.visible = any > 0.01; }
  clear() { this.on = []; this.m.visible = false; }
}
class Painted {
  constructor(id, def, tex, lite) {
    this.id = id; this.def = def; this.lite = lite; const a = (this.a = ART[id]); this.group = new THREE.Group(); this.st = { ...filmState(), C0: null, H: [] }; this.on = false;
    const u = (this.u = { ...winU(), uT: { value: 0 }, uFoc: { value: 16 }, uMid: { value: new THREE.Vector4() }, uFw: { value: new THREE.Vector4() }, uRim: { value: new THREE.Vector4() }, uWy: { value: 1.2 }, uFr: { value: 0 }, uL0: { value: v3(def.line[0]) }, uL1: { value: v3(def.line[1]) }, uL2: { value: v3(def.line[2]) }, uLw: { value: new THREE.Vector3(0.25, 0.6, 3) } });
    const size = (r, sc, cam) => { u.uFoc.value = cam.position.distanceTo(this.st.me); const t = r.getRenderTarget(); if (t) u.uRes.value.set(t.width, t.height); else r.getDrawingBufferSize(u.uRes.value); };
    const mk = (map, str, order) => { const m = new THREE.Mesh(GEO, new THREE.ShaderMaterial({ ...PM, depthTest: false, toneMapped: false, side: THREE.DoubleSide, vertexShader: VS, fragmentShader: FS(lite), uniforms: { uW0: u.uW0, uW1: u.uW1, uRes: u.uRes, map: { value: map }, uN: { value: noiseTexture() }, uB: { value: V() }, uX: { value: V(1, 0, 0) }, uY: { value: V(0, 1, 0) }, uAn: { value: new THREE.Vector2(...(str ? this.a.hit : this.a.an)) }, uV: { value: new THREE.Vector2() }, uT: u.uT, uGrow: { value: 1 }, uKind: { value: this.a.kind }, uStr: { value: str }, uMir: { value: 1 }, uK: { value: 1 }, uRoll: { value: 0 }, uCol: { value: v3(this.a.col) }, uHot: { value: v3(this.a.hot) }, uRev: { value: 1 }, uDis: { value: 0 }, uA: { value: 1 }, uFlash: { value: 0 }, uWy: u.uWy, uFr: u.uFr, uFw: u.uFw, uRim: u.uRim } })); m.frustumCulled = false; m.visible = false; m.matrixAutoUpdate = false; m.renderOrder = order; m.onBeforeRender = size; this.group.add(m); return m; };
    this.rise = mk(tex[0], 0, 13); this.gh = lite ? [] : a.way === 'split' ? [mk(tex[1], 1, 13), mk(tex[1], 1, 13)] : [mk(tex[1], 1, 13)]; this.hitM = mk(tex[1], 1, 14); this.ms = [this.rise, ...this.gh, this.hitM];
    if (a.way === 'split') { this.lua = new Wisps(lite); this.group.add(this.lua.m); }
    this.wind = new Wind(u, lite); this.wind.m.onBeforeRender = size; this.group.add(this.wind.m); this.crack = new Crack(def.soul, lite, u); this.crack.warm(floorY, W * 0.99); this.group.add(this.crack.m);
  }
  get visible() { return this.on; }
  show() { this.on = true; this.st.C0 = null; this.st.m2 = 0; this.st.cut = 0; this.st.H.length = 0; }
  hide() { this.on = false; for (const m of this.ms) m.visible = false; this.wind.clear(); this.lua?.clear(); }
  play(bf, U, now, dt) { this.def.play(this, bf, U, now, dt); }
  dispose() { for (const m of this.ms) m.material.dispose(); this.crack.dispose(); this.wind.dispose(); if (this.lua) { this.lua.m.geometry.dispose(); this.lua.m.material.dispose(); } this.group.removeFromParent(); }
  /** Đặt tranh theo KHUNG HÌNH: chỗ neo (uAn) ở (x, y) phần khung, tranh cao h phần khung. Tranh luôn quay mặt về máy nên không méo dù máy ở đâu. */
  put(m, cam, x, y, h, o) {
    const e = cam.matrixWorld.elements, d = 9, tn = Math.tan((cam.fov * PI) / 360), H = 2 * tn * d, u = m.material.uniforms; RX.set(e[0], e[1], e[2]); UY.set(e[4], e[5], e[6]); FW.set(-e[8], -e[9], -e[10]);
    u.uB.value.copy(cam.position).addScaledVector(FW, d).addScaledVector(RX, (x - 0.5) * H * cam.aspect).addScaledVector(UY, (y - 0.5) * H); u.uX.value.copy(RX).multiplyScalar(H * h * this.a.ar[m === this.rise ? 0 : 1]); u.uY.value.copy(UY).multiplyScalar(H * h); m.visible = true;
    if (o.kx) u.uX.value.multiplyScalar(o.kx); if (o.ky) u.uY.value.multiplyScalar(o.ky);
    for (const k in o) if (k === 'kx' || k === 'ky') continue; else if (k === 'V') u.uV.value.set(o.V[0], o.V[1]); else u['u' + k].value = o[k];
  }
}
/** Chỗ của một điểm trên khung, 0..1. */
const scr = (cam, p) => { VP.copy(p).project(cam); return [VP.x / 2 + 0.5, VP.y / 2 + 0.5]; }, back = (x) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
/** Các lần sau: nhỏ, không hiện hình, lao luôn từ con quay mình; trúng thì đứng khựng rồi tan thành tàn. */
function paint(b, bf, U, st, c) {
  if (U.big) return paintBig(b, bf, U, st, c); b.u.uRim.value.w = 0; b.u.uWy.value = 1.2; b.u.uFr.value = 0; b.rise.visible = false; if (U.phase < 2) return;
  const { cam } = bf, a = b.a, asp = cam.aspect, p = scr(cam, c.me), f = scr(cam, U.hit && c.hr >= 0 ? U.hit : c.foe), rr = b.u[U.side ? 'uW0' : 'uW1'].value.z || 0.07, lead = a.face > 0 ? a.hit[0] : 1 - a.hit[0]; if (!st.C0) st.C0 = [p[0], p[1] + 0.12];
  const h = min(a.small, 0.7 * asp), hw = h / asp, M = (st.m2 = st.m2 && (a.kind || c.z > 0.55 || c.hr >= 0) ? st.m2 : (() => /* phượng: địch còn bị kéo đi nên được đổi bên tới giữa đường */ { let m = f[0] - 0.5 + (f[0] - st.C0[0]) * 0.6 * (1 - c.z) + 0.04 * (st.m2 || 0) >= 0 ? 1 : -1; /* thân ở phía còn rộng sân */ const room = m > 0 ? f[0] : 1 - f[0]; if (room < hw * lead) m = -m; return m; })());
  const top = 0.97 - h * (1 - a.hit[1]), ty0 = f[1] + rr * 0.45, g = scr(cam, st.P1), over = 1 - sm(0.55, 0.8, abs(g[0] - f[0]) / (hw + 1e-3)), /* con quay mình đứng cạnh địch: nhấc tranh lên cho cái mặt không bị ô thoáng của nó khoét */ ty = min(max(ty0, mix(0, g[1] + rr * 0.95 - (a.low - a.hit[1]) * h, over)), top), nep = sm(0, 0.16, ty0 - ty), /* địch sát mép trên: hết chỗ phía trên thì đánh vào từ bên hông */ tx = f[0] - (M * (rr * mix(0.6, 1.05, nep) + h * (lead < 0.6 ? 0.22 : 0.05) * nep)) / asp;
  const z = c.hr < 0 ? c.z : 1, s = h * (0.8 + 0.2 * sm(0, 0.8, z)); strikeAt(b, st, c, z, s, mix(st.C0[0], tx, z ** 1.9), min(mix(st.C0[1], ty, z ** 1.9) + 0.04 * sin(PI * z), 0.97 - s * (1 - a.hit[1])), M, { Roll: a.kind ? 0 : M * 0.55 * nep * z ** 1.9, A: sm(0, 0.15, z), Dis: sm(0.05, 0.95, c.out) });
}
/** Đặt tranh đánh và bóng sau lưng nó. Đuôi kéo ngắn: cả bóng lẫn nét kéo không làm thân cao thêm quá một phần mười khung. */
function strikeAt(b, st, c, z, s, X, Y, M, o) {
  const cam = st.cam, a = b.a, H = st.H, run = c.hr < 0; if (c.dt > 0) { H.unshift([X, Y, s]); if (H.length > 4) H.length = 4; } const q = H[min(2, H.length - 1)] || [X, Y, s], vx = cl((X - q[0]) * 5, -1, 1), vy = cl((Y - q[1]) * 5, -1, 1);
  b.put(b.hitM, cam, X + (run ? 0 : 0.007 * sin(c.hr * 90) * Math.exp(-c.hr * 14)), Y + 0.03 * o.Dis, s * (run ? 1 : 1 + 0.06 * Math.exp(-c.hr * 16)), { Mir: M * a.face, Rev: 1, Flash: run ? 0.35 * (1 - sm(0, 0.13, z)) : 0.45 * (1 - sm(0, 0.06, c.hr)), V: run ? [vx * 0.2, vy * 0.1] : [0, 0], K: 1, Roll: 0, ...o });
  if (a.way === 'split' && st.sp3) return; b.gh.forEach((m, i) => { const g = H[1]; if (i || !run || !g || H.length < 3) { m.visible = false; return; } b.put(m, cam, g[0], g[1], g[2], { Mir: M * a.face, A: 0.24, V: [vx * 0.3, vy * 0.12], Flash: 0.2, Roll: o.Roll || 0, Dis: 0 }); });
}

// ───── MÀN LỚN, chỉ lần tung đầu của mỗi bên: máy hạ thấp, tranh mọc lên từ con quay mình, rồi đánh từ trên xuống. Hai con quay luôn trong khung.
/** Một điểm sân hiện ở đâu trên khung với máy (g); có tính luật nâng góc để thành sân không che (battle.js _camera). */
const PR = [0, 0, 0]; const look = (g, asp, tn, p) => {
  const dx = sin(g.yaw), dz = cos(g.yaw), b0 = g.lx * dx + g.lz * dz, q = b0 * b0 - (g.lx * g.lx + g.lz * g.lz - 8.75 * 8.75); let pt = g.pitch; if (q > 0) { const tt = -b0 + Math.sqrt(q); if (tt > 0.5 && tt < g.dist) pt = max(pt, Math.atan2(3.55 - g.ly, tt)); }
  const cp = cos(pt), sp = sin(pt), x = p.x - g.lx, y = p.y - g.ly, z = p.z - g.lz, f = x * dx + z * dz, d = g.dist - (f * cp + y * sp); PR[0] = 0.5 + (x * dz - z * dx) / (2 * tn * asp * d); PR[1] = 0.5 + (y * cp - f * sp) / (2 * tn * d); PR[2] = d; return PR; };
/** Đặt máy cho `a` nằm ở độ cao ya của khung và cả hai con quay lọt trong khung. Trả về khoảng cách phải lùi. */
function frame2(g, asp, tn, a, b, ya, w, d0, e = null) {
  g.dist = d0; for (let i = 0; i < 14; i++) { for (let j = 0; j < 4; j++) { look(g, asp, tn, a); g.ly += (PR[1] - ya) * 2 * tn * PR[2] * 0.9; } let bad = 0; for (const p of e ? [b, e] : [a, b]) { look(g, asp, tn, p); const mx = 0.1 + 1.05 / (2 * tn * asp * PR[2]), my = 0.05 + 0.85 / (2 * tn * PR[2]); if (PR[0] < mx || PR[0] > 1 - mx || PR[1] < my) bad = 1; } if (!bad) break; g.dist *= 1.06; } return g.dist; }
const G2 = {}, GP = V(), GO2 = V();
function camBig(b, bf, U, g) {
  const v = bf.view, st = b.st, asp = v.cam3.aspect, tn = Math.tan((v.c.fov * PI) / 360), me = U.b3 === b ? st.me : bf.fx.topPos(U.side), foe = bf.fx.foePos(U.side), bk = v.backK || 1, k0 = v.c, C = (U.cam0 ||= { lx: k0.lx, ly: k0.ly, lz: k0.lz, yaw: k0.yaw, pitch: k0.pitch, dist: k0.dist * bk }); if (st.stage >= 9 && (bf.fx.real || 0) - st.rh > 0.09) return false; /* trúng rồi: trả máy về khung đánh thường cho thấy địch văng đi đâu */ g.pitch = 0.3; if (U.phase >= 2 && v.shot) v.shot.ease = 0.09; /* địch bay nhanh: máy bám sát, không để con nào ra khỏi khung */ if (U.phase < 2 && !st.cut) { const b0 = U.tb ?? -1; if (b0 < -0.03) { for (const q of ['lx', 'ly', 'lz', 'yaw', 'pitch']) g[q] = C[q]; g.dist = C.dist / bk; return true; } } /* dải mắt đang phủ màn: máy đứng yên */
  if (U.phase < 2 && C.y1 === undefined) { let best = 1e9; for (let i = -7; i <= 7; i++) { G2.yaw = C.yaw + i * 0.14; G2.pitch = 0.3; G2.lx = mix(me.x, foe.x, 0.24); G2.lz = mix(me.z, foe.z, 0.24); G2.ly = 3; const d = frame2(G2, asp, tn, me, foe, 0.3, 0.35, 10.5), x0 = look(G2, asp, tn, me)[0], d0 = PR[2], x1 = look(G2, asp, tn, foe)[0], gapX = abs(x1 - x0) * asp, q = d + abs(i) * 0.12 + 9 * max(0, 0.42 - gapX) + (PR[2] < d0 ? 1.2 : 0); if (q < best) { best = q; C.y1 = G2.yaw; } } } // góc nào thấy cả hai con đứng cạnh nhau mà máy ở gần nhất
  g.yaw = C.y1 ?? C.yaw; const rev = U.phase < 2, k = rev ? 0 : sm(0, 0.55, U.phase === 2 ? cl((U.sim || 0) / (U.hs || 1)) : 1), a = GP.lerpVectors(me, foe, k), o = GO2.lerpVectors(foe, me, k); /* từ con quay mình chuyển dần sang địch */ { let up = 0.3; const dx = sin(g.yaw), dz = cos(g.yaw); for (const q of [me, foe]) { const b0 = q.x * dx + q.z * dz, tt = -b0 + Math.sqrt(max(0, b0 * b0 - (q.x * q.x + q.z * q.z - 76.6))); up = max(up, Math.atan2(3.1 - q.y, max(0.6, tt))); } g.pitch = min(0.95, up); } /* con nào đứng sát thành phía máy thì máy ngóc lên, không để thành che nó */ g.lx = mix(a.x, o.x, 0.24); g.lz = mix(a.z, o.z, 0.24); g.ly = 3; frame2(g, asp, tn, a, me, 0.3 + 0.02 * k, 0.35, 10.5 + k, foe); g.dist = min(g.dist, 17) / bk; if (rev && !st.cut) { st.cut = 1; for (const q of ['lx', 'ly', 'lz', 'yaw', 'pitch', 'dist']) k0[q] = g[q]; } /* hết dải là cắt thẳng sang khung thấp */ return true;
}
/** Trời đất quanh lúc hiện hình, bốn nhịp i = 0..3. q: con quay mình; rx, rz: hướng ngang màn. */
const SKY = {
  'chu-tuoc'(b, k, fx, q, i, rx, rz) { for (let j = 0; j < 5; j++) k.q('feather', { p: V(q.x + rx * k.r(-3, 3), k.r(4.6, 6.6), q.z + rz * k.r(-3, 3)), s: [0.28, 0.75], tum: k.r(2, 5), v: V(k.r(-1, 1), -k.r(1.5, 3.5), k.r(-1, 1)), dr: 0.6, g: 1.5, life: 0.9, er: 0.9, out: 0.4, h: 1.3 }); },
  'thanh-long'(b, k, fx, q, i, rx, rz) { const s = i % 2 ? 1 : -1, o = s * k.r(0.3, 1.5), y = k.r(2.6, 3.8); fx.bolt(V(q.x + rx * (o + s * 2.2) + rz * 2, 11, q.z + rz * (o + s * 2.2) - rx * 2), V(q.x + rx * o + rz * 1.2, y, q.z + rz * o - rx * 1.2), { color: i % 2 ? '#8fdcff' : '#e6f8ff', width: 0.13, life: 0.24, branches: 4, jitter: 0.2 }); },
  'bach-ho'(b, k, fx, q, i, rx, rz) { // gió quấn quanh hổ, cuốn lá bay ngang
    const s = i % 2 ? 1 : -1; for (let j = 0; j < 3; j++) { const y = q.y - 0.1 + j * 0.62 + k.r(0.3), R = 1.7 + 0.45 * j; FA.set(q.x - rx * s * R, y, q.z - rz * s * R); FC.set(q.x + rx * s * R, y + 0.9, q.z + rz * s * R); FB.set(q.x - rz * R * 1.7, y + 0.2, q.z + rx * R * 1.7); b.wind.cut(FA, FB, FC, { w: j % 2 ? 3 : 5, life: 0.38, hot: 0.6, delay: 0.03 * j }); }
    for (let j = 0; j < 7; j++) k.q('leaf', { p: V(q.x - rx * s * k.r(2, 4.5) - rz * k.r(-1.5, 1.5), k.r(1.2, 5.4), q.z - rz * s * k.r(2, 4.5) + rx * k.r(-1.5, 1.5)), s: [0.5, 0.66], c: j % 3 ? '#58c896' : '#dffbe9', tum: k.r(4, 9), v: V(rx * s * k.r(5, 9), k.r(0.4, 2.2), rz * s * k.r(5, 9)), dr: 0.7, g: 1.2, life: 0.9, out: 0.6 }); },
  'huyen-vu'(b, k, fx, q, i) { // đất nứt: đá bật lên quanh chân rùa, bụi toả sát sàn
    fx.shake(0.1, 0.2); for (let j = 0; j < 7; j++) { const an = k.r(TAU), R = k.r(1.2, 2.6), x = q.x + cos(an) * R, z = q.z + sin(an) * R; k.q(j % 2 ? 'stoneA' : 'stoneB', { p: V(x, floorY(x, z) + 0.2, z), s: k.r(0.22, 0.55), c: j % 3 ? '#a08a62' : '#6d7a58', tum: k.r(3, 8), v: V(cos(an) * k.r(0.3, 1.4), k.r(6, 10), sin(an) * k.r(0.3, 1.4)), g: 13, life: k.r(0.9, 1.3), out: 0.85 }); if (j < 4) k.q('puff', { p: V(x, floorY(x, z) + 0.35, z), s: 1.1, s0: 0.5, s1: 1.7, c: '#a8946c', a: 0.5, v: V(cos(an) * 2.2, 0.5, sin(an) * 2.2), dr: 2, life: 0.7, out: 0.3 }); } },
  'cuu-vi-ho'(b, k, fx, q, i, rx, rz) { // chín đốm lửa tím thắp lần lượt quanh cáo
    for (let n = i; n < 9; n += 4) { const an = PI * (0.06 + 0.11 * n), R = 2.55, x = -cos(an) * R, y = q.y + 0.1 + sin(an) * 3.35, P = V(q.x + rx * x, y, q.z + rz * x); b.lua.light(n, P); fx.light(P, { color: '#b85aff', r: 2.4, k: 0.7, life: 0.3 }); fx.sparks({ p: P, n: 6, dir: V(0, 1, 0), cone: 70, speed: [1, 4], life: [0.25, 0.5], size: 0.026, gravity: -1, drag: 1.4, colors: b.def.dust }); } },
};
function paintBig(b, bf, U, st, c) {
  const { cam, fx } = bf, a = b.a, tb = U.tb, T = U.T, t = c.now - U.t0, asp = cam.aspect, p = scr(cam, c.me), f = scr(cam, c.hr < 0.13 ? (st.fh ||= V()).copy(c.foe) : st.fh), /* vuốt giữ lấy địch một nhịp rồi mới buông */ k = kit(fx), m = f[0] >= p[0] ? 1 : -1; b.lua?.set(c.now, U.phase < 2 ? 1 : 1 - sm(0, 0.35, c.hr < 0 ? c.z : 1));
  b.u.uWy.value = 1 / min(1, max(0.2, cam.matrixWorld.elements[9]) + 0.42); b.u.uFr.value = U.phase < 2 ? 0.9 : 0; const grip = (U.grip = U.phase < 2 ? 0 : c.hr < 0 ? sm(0.72, 0.9, c.z) : 1 - sm(0.12, 0.17, c.hr)), rc = fx.color(1 - U.side).core; b.u.uRim.value.set(rc.r * 1.6, rc.g * 1.6, rc.b * 1.6, grip * 0.9); /* vuốt đè lên thân địch chừng 0,25 giây: vành màu của nó vẫn hiện xuyên qua */
  if (c.hr < 0 && U.phase < 2) { // ── TRỒI
    const h = min(a.rise, (0.8 * asp) / a.ar[0], (0.965 - p[1]) / (1 - a.an[1]) + 0.04), w = (h * a.ar[0]) / asp, ax = m * a.rf > 0 ? a.an[0] : 1 - a.an[0], x = max(ax * w * 0.9, min(1 - (1 - ax) * w * 0.9, p[0])), g = sm(-0.04, 0.26, tb), out = sm(T - 0.05, T + 0.02, t), q = c.me; if (g <= 0) return;
    b.put(b.rise, cam, x, p[1] - 0.015, h * (0.9 + 0.1 * back(cl(tb / 0.36))), { Grow: g, Rev: g, Dis: out * 0.9, Mir: m * a.rf, K: 0.5 + 0.5 * g, Flash: 0.35 * (1 - sm(0.05, 0.25, tb)), V: [0, 0], A: 1 }); st.C0 = [x, p[1] + h * 0.22];
    if (tb > 0 && c.now - (st.fl || -9) > 0.045) { st.fl = c.now; const an = k.r(TAU), R = 1.05; FA.set(q.x + cos(an) * R, floorY(q.x, q.z) + 0.25, q.z + sin(an) * R); if (a.way === 'bolt') fx.bolt(FA, V(q.x + cos(an + 1.4) * 1.3, FA.y + 0.7, q.z + sin(an + 1.4) * 1.3), { color: '#8fe0ff', width: 0.05, life: 0.14, branches: 1, jitter: 0.45 }); else fx.sparks({ p: FA, n: 5, dir: V(0, 1, 0), cone: 22, speed: [3, 8], life: [0.25, 0.55], size: 0.03, gravity: -2, drag: 1.2, spread: 0.3, colors: b.def.dust }); } // chân tranh dính vào con quay
    for (let i = 0; i < 4; i++) if (once(st, 'sky' + i, tb > 0.12 + i * 0.19)) SKY[b.id](b, k, fx, q, i, cos(st.yaw), -sin(st.yaw)); return;
  }
  b.rise.visible = false; if (U.phase < 2) return; // ── ĐÁNH
  const h = min(a.strike, 0.74 * asp) * (asp > 2 ? 0.82 : 1), /* màn điện thoại nằm ngang thấp hơn: tranh nhỏ lại một chút */ w = (h * a.ar[1]) / asp, M = (st.m2 ||= f[0] >= 0.5 ? 1 : -1), z = c.hr < 0 ? c.z : 1, lo = a.hit[1], ux = M * a.face > 0 ? a.hit[0] : 1 - a.hit[0], tx = max(0.02 + ux * w, min(0.98 - (1 - ux) * w, f[0])), rr = b.u[U.side ? 'uW1' : 'uW0'].value.z || 0.1, g0 = scr(cam, st.P1), over = 1 - sm(0.5, 0.8, abs(g0[0] - f[0]) / w), ty = min(max(f[1] + 0.35 * (b.u.uFw.value.z || 0.1), over * (g0[1] + rr * 0.8 - (a.low - lo) * h)), 0.985 - h * (1 - lo)), /* mặt không bị con quay mình đứng che */ C0 = (st.C0 ||= [f[0], 0.55]), o = { A: 1, Dis: sm(0.02, 1, cl((c.hr - 0.1) / 0.33)) }; let X, Y, s = h * (0.72 + 0.28 * sm(0, 0.85, z)); // to dần: nó lao về phía ta
  if (a.way === 'pounce') { const e = sm(0.2, 1, z); X = mix(C0[0], tx, e ** 1.3) - M * 0.05 * sin(PI * cl(z / 0.4)); Y = mix(C0[1] - 0.1, ty, z ** 1.5) - 0.05 * sin(PI * cl(z / 0.35)) + 0.05 * sin(PI * cl((z - 0.3) / 0.7)); o.Roll = M * mix(-0.16, 0.05, e); } // rạp xuống, rồi vồ thấp ngang sân
  else if (a.way === 'drop') { const up = sm(0, 0.42, z), dn = cl((z - 0.62) / 0.38) ** 2.4; X = mix(C0[0], tx, up); Y = mix(mix(C0[1], 0.985 - s * (1 - lo), up), ty, dn); const q = c.hr < 0 ? 0 : Math.exp(-c.hr * 13) * cos(c.hr * 26); o.ky = 1 + 0.07 * dn * (c.hr < 0 ? 1 : 0) - 0.16 * q; o.kx = 1 + 0.1 * q; if (once(st, 'nen', c.hr >= 0)) for (let j = 0; j < 9; j++) { const an = (j / 9) * TAU, x = c.foe.x + cos(an) * 1.3, y = c.foe.z + sin(an) * 1.3; k.q('puff', { p: V(x, floorY(x, y) + 0.35, y), s: 1.2, s0: 0.5, s1: 1.8, c: '#a8946c', a: 0.55, v: V(cos(an) * 4, 0.6, sin(an) * 4), dr: 3, life: 0.6, out: 0.3 }); } } // nhảy lên, treo, rơi bẹp xuống
  else if (a.way === 'split') { const e = sm(0.35, 1, z), gone = z < 0.45; X = gone ? C0[0] : tx; Y = gone ? C0[1] : ty + 0.05 * (1 - sm(0.45, 0.95, z)); o.Dis = c.hr < 0 ? (gone ? sm(0, 0.4, z) : 1 - sm(0.45, 0.8, z)) : o.Dis; st.sp3 = c.hr < 0; b.gh.forEach((g, i) => { const sd = i ? 1 : -1, d = 0.24 * (1 - e), gx = max(0.03 + 0.5 * w, min(0.97 - 0.5 * w, tx + sd * d)); /* bóng nhỏ hơn thân một chút */ if (c.hr >= 0 || z < 0.18) { g.visible = false; return; } b.put(g, cam, gx, ty + 0.06 * (1 - e), s * 0.88, { Mir: (sd < 0 ? 1 : -1) * a.face, A: 0.75 * sm(0.18, 0.4, z) * (1 - 0.6 * sm(0.8, 1, z)), V: [0, 0], Flash: 0.25 * (1 - e), Dis: 0.35 * (1 - sm(0.18, 0.5, z)), Roll: 0 }); }); if (once(st, 'tan', z > 0)) fx.sparks({ p: c.me, n: 26, dir: V(0, 1, 0), cone: 80, speed: [3, 9], life: [0.25, 0.6], size: 0.03, gravity: -1, drag: 1.5, colors: b.def.dust }); } // tan vào lửa, hai bóng từ hai bên khép lại
  else { X = mix(C0[0], tx, sm(0, 0.8, z)); Y = min(mix(C0[1], ty, z * z) + 0.07 * sin(PI * z), 0.99 - s * (1 - lo)); } // nhấc lên rồi bổ xuống
  strikeAt(b, st, c, z, s, X, Y, M, o);
}
const def = (o, film) => { const N = near({ ...film, lead: paint, camBig }); return { ...o, play: N.play, cam: N.cam }; };
const lap = (z) => (z * 1.11 - 0.15) / 0.24, ang = (st, s) => st.aa + 0.4 * PI * s; // năm lượt xuyên của rồng ở 0,15 + 0,24 i giây sim, mỗi lượt lệch 72 độ
const DEF = {
  'chu-tuoc': def({ dust: ['#ffd27a', '#ff7a1e', '#c8240a'], lamp: { r: 1, g: 0.32, b: 0.06 }, lampHex: '#ff7a2a', lampK: 0.4, soul: [[0.06, 0.004, 0], [0.72, 0.045, 0.004], [1.35, 0.36, 0.03], [1.6, 1.15, 0.5]], line: [[0.42, 0.02, 0], [1.3, 0.165, 0.003], [1.75, 0.74, 0.07]] }, {
    hs: 1.0, dur: DASH['chu-tuoc'], lean: 0.55, gap: 1.35, turn: -0.1, tall: 3.3,
    path(st, z, me) { swoop(st, z, me, 3.9, 0.45, 2); me.y = mix(st.P0.y, st.P1.y + 0.2, z) + 0.75 * sin(PI * cl(z / 0.97) ** 0.8); },
    fire(b, st, c) {
      const { me, z, hr } = c, d = st.dir, f = st.fv; if (z > 0.06 && z < 0.7) wake(b, st, me, [[0, 0.85, 7], [1.15, 0.7, 5], [-1.15, 0.7, 5], [1.6, 0.8, 3], [-1.6, 0.8, 3]], { life: 0.15 });
      if (once(st, 'x', hr >= 0)) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const o = 0.34 * (i - 1), l = i === 1 ? 1.9 : 1.4; FA.copy(f).addScaledVector(st.cv, -s * l + o).addScaledVector(d, -1); FA.y += 0.7; FC.copy(f).addScaledVector(st.cv, s * l + o).addScaledVector(d, 1); FC.y = floorY(FC.x, FC.z) + 0.25; FB.lerpVectors(FA, FC, 0.5).addScaledVector(d, -0.55); slash(b, st, FA, FB, FC, { w: i === 1 ? 14 : 4, life: 0.25, delay: s > 0 ? 0.07 : 0, top: 1 }); } // hai nhát vuốt chéo nhau qua địch
    } }),
  'thanh-long': def({ dust: ['#a8e2ff', '#4fb4ff', '#1b6fe0'], lamp: { r: 0.1, g: 0.42, b: 1 }, lampHex: '#3f9cff', lampK: 0.45, soul: [[0.002, 0.014, 0.09], [0.004, 0.13, 0.74], [0.05, 0.6, 1.3], [0.78, 1.25, 1.5]], line: [[0, 0.06, 0.26], [0.004, 0.5, 0.95], [0.36, 1.35, 1.42]] }, {
    hs: 1.11, dur: DASH['thanh-long'], lean: 0.3, gap: 1.5, turn: 0, calm: 3.4, back: 0.08, tall: 2.6,
    path(st, z, me) { // ngôi sao năm cánh quanh địch, ép dẹt theo chiều sâu cho nằm ngang trên màn
      const f = st.fv, s = lap(z), a = ang(st, s), r = 2.4 * sin(PI * s), e = sm(0, 0.12, z), cx = sin(st.yaw), cz = cos(st.yaw); let x = cos(a) * r - sin(a) * 1.75, w = sin(a) * r + cos(a) * 1.75; const k = 0.75 * (x * cx + w * cz) + mix(1.05, 0.35, sm(0.78, 1, z)); x += f.x - k * cx; w += f.z - k * cz;
      me.x = mix(st.P0.x, x, e); me.z = mix(st.P0.z, w, e); const R = hypot(me.x, me.z); if (R > 6.2) { me.x *= 6.2 / R; me.z *= 6.2 / R; } me.y = mix(st.P0.y, max(f.y, floorY(me.x, me.z) + 0.75) + 0.4, e); },
    fire(b, st, c) { // mỗi lượt sượt qua là một nhát sét mảnh cắt thẳng qua địch
      const { me, z, hr } = c, f = st.fv, cx = sin(st.yaw), cz = cos(st.yaw); if (z > 0.04 && z < 0.72) wake(b, st, me, [[0.1, 0.7, 7], [-0.3, 0.85, 4]], { step: 1, life: 0.13 });
      for (let i = 0; i < 5; i++) if (once(st, 'c' + i, z > 0 && (hr >= 0 || lap(z) >= i - 0.12))) { const a = ang(st, i), s = i % 2 ? -1 : 1, last = i === 4, l = last ? 1.3 : 1.8; for (let k = 0; k < (last ? 3 : 1); k++) { const o = last ? (k - 0.2) * 0.55 : 0.6, ux = cos(a) * s, uz = sin(a) * s, dp = 0.75 * (ux * cx + uz * cz), vx = (ux - dp * cx) * l, vz = (uz - dp * cz) * l, ox = f.x - cx * o, oz = f.z - cz * o, b0 = last ? -1 : 0.6, b1 = last ? 1 : 1.5; FA.set(ox + vx * b0, f.y + (last ? 1.25 : 1.15), oz + vz * b0); FC.set(ox + vx * b1, f.y + (last ? 0.45 : 0.9), oz + vz * b1); FB.lerpVectors(FA, FC, 0.5); FB.x -= cx * 0.4; FB.z -= cz * 0.4; slash(b, st, FA, FB, FC, { w: last ? (k === 1 ? 15 : 5) : 7, life: last ? 0.18 : 0.13, top: 1 }); } }
    } }),
  'bach-ho': def({ dust: ['#ffffff', '#8ff2d8', '#2aa088'], lamp: { r: 0.4, g: 1, b: 0.82 }, lampHex: '#8ff0da', lampK: 0.45, soul: [[0.004, 0.03, 0.036], [0.17, 0.44, 0.46], [0.72, 1.02, 1], [1.25, 1.42, 1.42]], line: [[0, 0.2, 0.15], [0.12, 1, 0.72], [1.2, 1.75, 1.5]] }, {
    hs: 0.35, dur: DASH['bach-ho'], lean: 0.4, gap: 1.75, turn: 0, tall: 2.6,
    path(st, z, me) { swoop(st, z, me, 4.4, 0.38, 1.5); me.y = max(mix(st.P0.y, st.P1.y, z), floorY(me.x, me.z) + 0.74) + 0.45 * sin(PI * z); }, // thấp và thẳng: sượt sát sàn
    fire(b, st, c) { // bốn vuốt song song cào từ trên xuống, xuyên qua địch theo chiều lao
      const { me, z, hr } = c, d = st.dir, f = st.fv; if (z > 0.1 && z < 0.8) wake(b, st, me, [[0, 0.75, 8], [0.35, 0.6, 4], [-0.35, 0.95, 4]], { life: 0.17 });
      if (once(st, 'vuot', hr >= 0)) for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 0.52, l = 2 - 0.25 * abs(i - 1.5); FA.copy(f).addScaledVector(d, -l).addScaledVector(st.cv, o); FA.y += 1.2; FC.copy(f).addScaledVector(d, l * 0.85).addScaledVector(st.cv, o); FC.y = floorY(FC.x, FC.z) + 0.25; FB.lerpVectors(FA, FC, 0.5).addScaledVector(d, 0.35); FB.y += 0.6; slash(b, st, FA, FB, FC, { w: 20 - 3 * abs(i - 1.5), life: 0.25, delay: i * 0.012, top: 1 }); }
    } }),
  'huyen-vu': def({ dust: ['#ffe08a', '#7dffb0', '#c88a20'], lamp: { r: 0.62, g: 0.9, b: 0.3 }, lampHex: '#ffc860', lampK: 0.45, heavy: 1, soul: [[0.012, 0.018, 0.008], [0.05, 0.2, 0.085], [0.26, 0.66, 0.26], [1.2, 1.2, 0.55]], line: [[0.2, 0.07, 0.01], [0.9, 0.5, 0.08], [1.5, 1.2, 0.6]] }, {
    hs: 0.95, dur: DASH['huyen-vu'], lean: 0.35, gap: 1.5, tall: 3.1,
    path(st, z, me) { const e = sm(0.08, 0.86, z), up = sm(0.06, 0.5, z), dn = cl((z - 0.66) / 0.34) ** 2.2; me.lerpVectors(st.P0, st.P1, e); me.y = mix(st.P0.y, st.P1.y + 0.55, e) + 0.85 * up * (1 - dn) - 0.16 * sin(PI * cl(z / 0.14)); }, // nhún, nhảy vồng, treo một nhịp rồi rơi thẳng
    fire(b, st, c) {
      const { me, z, hr } = c, f = st.fv; if (z > 0.3 && z < 0.84) wake(b, st, me, [[0, 0.3, 7], [0.7, 0.2, 4], [-0.7, 0.2, 4]], { step: 0.7, life: 0.09 });
      if (once(st, 'hit', hr >= 0)) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2, x = cos(a), y = sin(a), r = 1.9 + 0.4 * (i % 2); FA.set(f.x + x * 1.1, floorY(f.x, f.z) + 0.25, f.z + y * 1.1); FC.set(f.x + x * r, floorY(f.x + x * r, f.z + y * r) + 0.3, f.z + y * r); FB.lerpVectors(FA, FC, 0.5); slash(b, st, FA, FB, FC, { w: i % 2 ? 5 : 10, life: 0.18 }); } // sóng nện toả sát sàn
    } }),
  'cuu-vi-ho': def({ dust: ['#ffd0ff', '#d05aff', '#6a1ac8'], lamp: { r: 0.75, g: 0.2, b: 1 }, lampHex: '#b85aff', lampK: 0.45, soul: [[0.022, 0.004, 0.05], [0.24, 0.02, 0.6], [0.95, 0.17, 1.2], [1.5, 0.85, 1.5]], line: [[0.07, 0.008, 0.25], [0.78, 0.09, 0.86], [1.5, 0.72, 1.36]] }, {
    hs: 0.6, dur: DASH['cuu-vi-ho'], lean: 0.35, gap: 1.6, turn: 0.75, tall: 2.9,
    path(st, z, me) { swoop(st, z, me, 3.5, 0.72, 1.6); me.y = max(mix(st.P0.y, st.P1.y, z), floorY(me.x, me.z) + 0.74) + 0.5 * sin(PI * z); }, // lướt vòng cung bên sườn địch
    fire(b, st, c) { // chín đuôi quất: chín roi mảnh xoè ra rồi chụm lại ở địch
      const { me, z, hr } = c, d = st.dir, f = st.fv; if (z > 0.1 && z < 0.8) wake(b, st, me, [[0, 0.7, 7], [0.6, 0.4, 4], [-0.6, 0.4, 4]], { life: 0.15 });
      if (once(st, 'roi', hr >= 0)) for (let n = 0; n < 9; n++) { const u = (n / 8) * 2 - 1; FA.copy(me).addScaledVector(st.cv, u * 0.7).addScaledVector(d, -0.5); FA.y += 0.8; FB.lerpVectors(me, f, 0.55).addScaledVector(st.cv, u * 2.3); FB.y += 1.35 - 0.9 * abs(u); FC.copy(f).addScaledVector(st.cv, u * 0.35).addScaledVector(d, 0.35 + 0.3 * (n % 2)); FC.y = f.y + 0.2; slash(b, st, FA, FB, FC, { w: n % 2 ? 6 : 10, life: 0.2, delay: 0.014 * abs(n - 4), top: 1 }); }
    } }),
};
export async function makeBeast(id, { lite = false } = {}) { return new Painted(id, DEF[id], await warmArt(id, lite), lite); }
