// Đồ nghề của hiệu ứng nhận diện: 3 lượt vẽ cho TẤT CẢ hiệu ứng part (hình bay, hình dán sàn, dải uốn), chung một tấm hình (sigatlas.js).
//   const k = kit(fx)      một bộ duy nhất cho mỗi fx, tự gắn vào fx.add
//   k.q(cell, {...})       hình bay    m: 0 quay mặt về máy ảnh | 1 nằm yên trong không gian (n: pháp tuyến) | 2 đứng dọc theo trục Y
//   k.f(cell, {...})       hình dán sàn, tự ôm theo lòng bát; r: [từ, tới] mở dần theo vòng tròn
//   k.s({ f(u,t,k,out) })  dải uốn theo hàm; st: 0 sáng lõi trắng | 1 dây đặc | 2 hạt | 3 lụa gió
//   k.after(giây, fn)
import * as THREE from '../../vendor/three.module.min.js';
import { C as PH, bowlY } from '../sim/physics.js';
import { atlas, CELL, seed } from './sigatlas.js';
import { CLEAR, CLEAR_FS } from './fx.js';
export { seed };
export const W = 7.2, R = 0.13 * W, TAU = Math.PI * 2;
export const floorY = (x, z) => bowlY(Math.min(1.05, Math.hypot(x, z) / W)) * W;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const E = {
  lin: (t) => t, out: (t) => 1 - (1 - t) ** 3, out5: (t) => 1 - (1 - t) ** 5, in: (t) => t * t * t, io: (t) => t * t * (3 - 2 * t), back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  hump: (t) => Math.sin(Math.PI * t), el: (t) => (t >= 1 ? 1 : 1 - Math.exp(-6 * t) * Math.cos(t * 17)),
};
export const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vn(p)*.55+vn(p*2.1+3.7)*.3+vn(p*4.3+9.1)*.15; }`;
export const BOWL = `float bowlY(float r){ float d=max(0.,r-${PH.ridge.toFixed(4)}); return ${(PH.s1 / 2).toFixed(4)}*r*r+${(PH.s2 / 2).toFixed(4)}*d*d; }`;
export const PM = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
export const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const col = new THREE.Color(), CC = new Map();
export const rgb = (c) => { let v = CC.get(c); if (!v) { col.set(c); v = [col.r, col.g, col.b]; CC.set(c, v); } return v; };
const T1 = V(), T2 = V(), T3 = V(), T4 = V(), QQ = new THREE.Quaternion();

function inst(geo, n, attrs) {
  const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.attributes.position); g.setAttribute('uv', geo.attributes.uv);
  const a = {}; for (const [k, s] of Object.entries(attrs)) { a[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a[k]); }
  g.instanceCount = 0; return { g, a };
}
const send = (attrs, n) => { for (const k in attrs) { const a = attrs[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } };

/** Hiệu ứng được phép vẽ vòng tròn: sóng âm (trống, chiêng, kèn, chuông, mõ) hoặc món vốn hình vòng (bánh xe, đồng hồ, vành từ). Chỗ khác vòng tròn chỉ là hình thừa nên không vẽ. */
/** Mọi hình riêng của món thu nhỏ và tắt sớm hơn một chút, để sân trống trở lại nhanh sau mỗi đòn. */
const SLIM = 0.86, BRIEF = 0.82;
const ROUND = new Set(['drum', 'rice-drum', 'gong', 'chime', 'horn-call', 'alarm', 'tok-tok', 'kb-dap-muoi', 'kb-dai-nhac-hoi']);
const round = (cell, fx) => !cell.startsWith('ring') || ROUND.has(fx.sig);

export class SigKit {
  constructor(fx, { nq = 420, nf = 28, ns = 44, np = 26 } = {}) {
    Object.assign(this, { fx, R: seed(91), Q: [], Fl: [], S: [], J: [], nq, nf, ns, np });
    const map = { value: atlas() }; this.group = new THREE.Group(); this.group.name = 'sigkit';
    const mk = (g, vs, fs, order, o = {}) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...CLEAR, map, uT: { value: 0 } }, vertexShader: vs, fragmentShader: CLEAR_FS + fs, side: THREE.DoubleSide, ...PM, ...o })); m.frustumCulled = false; m.renderOrder = order; this.group.add(m); return m; };
    // ── hình bay
    const q = inst(new THREE.PlaneGeometry(1, 1), nq, { aP: 4, aX: 4, aY: 3, aU: 4, aC: 4, aK: 4 }); this.qa = q.a;
    this.mq = mk(q.g, `attribute vec4 aP,aX,aU,aC,aK; attribute vec3 aY; varying vec2 vU,vL; varying vec4 vC,vK; varying float vG;
      void main(){ vL=uv; vU=aU.xy+uv*aU.zw; vC=aC; vK=aK; vG=0.; vec2 l=position.xy; vec4 mv;
        if(aX.w<.5){ mv=viewMatrix*vec4(aP.xyz,1.); mv.xy+=aX.xy*l.x+aY.xy*l.y; }
        else if(aX.w<1.5){ mv=viewMatrix*vec4(aP.xyz+aX.xyz*l.x+aY*l.y,1.); vec3 n=normalize(cross(aX.xyz,aY)); vG=pow(abs(dot(n,normalize(vec3(.35,.8,.45)))),14.); }
        else { vec3 r=normalize(cross(aY,cameraPosition-aP.xyz)); mv=viewMatrix*vec4(aP.xyz+r*aX.x*l.x+aY*l.y,1.); }
        mv.xyz*=1.-aP.w/max(1.,length(mv.xyz)); gl_Position=projectionMatrix*mv; }`,
    `uniform sampler2D map; varying vec2 vU,vL; varying vec4 vC,vK; varying float vG; ${NOISE}
      void main(){ vec4 t=texture2D(map,vU); float a=vC.a; vec3 e=vec3(0.);
        if(vK.y>.001){ float n=fbm(vL*5.+vK.w*17.); float d=vK.y*1.1; float m=smoothstep(d-.12,d,n); e=t.rgb*vC.rgb*(1.-smoothstep(d,d+.14,n))*m*2.4; a*=m; }
        vec3 c=t.rgb*vC.rgb*(1.+vK.z*vG*3.)+e; gl_FragColor=vec4(c*a,t.a*a*(1.-vK.x))*clr(); if(max(gl_FragColor.a,max(c.r,max(c.g,c.b))*a)<.003) discard; ${OUT} }`, 22);
    // ── hình dán sàn
    const f = inst(new THREE.PlaneGeometry(1, 1, 20, 20), nf, { aP: 4, aU: 4, aC: 4, aK: 4, aR: 2 }); this.fa = f.a;
    this.mf = mk(f.g, `attribute vec4 aP,aU,aC,aK; attribute vec2 aR; varying vec2 vU,vL,vR; varying vec4 vC,vK; ${BOWL}
      void main(){ vL=uv; vU=aU.xy+uv*aU.zw; vC=aC; vK=aK; vR=aR; float c=cos(aP.w),s=sin(aP.w); vec2 l=vec2(position.x,-position.y)*aP.z; vec2 w=aP.xy+vec2(l.x*c-l.y*s,l.x*s+l.y*c);
        float r=min(length(w)/${W.toFixed(1)},1.06); gl_Position=projectionMatrix*viewMatrix*vec4(w.x,bowlY(r)*${W.toFixed(1)}+.05,w.y,1.); }`,
    `uniform sampler2D map; varying vec2 vU,vL,vR; varying vec4 vC,vK; ${NOISE}
      void main(){ vec4 t=texture2D(map,vU); float r=length(vL-.5)*2.; float a=vC.a*smoothstep(vR.x-.1,vR.x,r)*(1.-smoothstep(vR.y,vR.y+.07,r)); float hot=exp(-pow(abs(r-vR.y)*9.,2.));
        if(vK.y>.001){ float n=fbm(vL*8.+vK.w*17.); a*=smoothstep(vK.y*1.1-.14,vK.y*1.1,n); }
        gl_FragColor=vec4(t.rgb*vC.rgb*(1.+hot*vK.z)*a,t.a*a*(1.-vK.x)); if(a<.003) discard; ${OUT} }`, 12, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    // ── dải uốn
    const N = ns * np * 2, sg = this.sg = new THREE.BufferGeometry(), A = this.sa = {};
    for (const [k, s] of Object.entries({ position: 3, aT: 4, aC: 4, aK: 4 })) { A[k] = new THREE.BufferAttribute(new Float32Array(N * s), s).setUsage(THREE.DynamicDrawUsage); sg.setAttribute(k, A[k]); }
    const ix = new Uint16Array(ns * (np - 1) * 6); let o = 0; for (let i = 0; i < ns; i++) for (let j = 0; j < np - 1; j++) { const b = (i * np + j) * 2; ix.set([b, b + 1, b + 2, b + 1, b + 3, b + 2], o); o += 6; }
    sg.setIndex(new THREE.BufferAttribute(ix, 1)); sg.setDrawRange(0, 0);
    this.ms = mk(sg, `attribute vec4 aT,aC,aK; varying vec4 vC,vK; varying float vS;
      void main(){ vC=aC; vK=aK; vS=sign(aT.w); vec3 r=cross(aT.xyz,cameraPosition-position); r/=max(1e-5,length(r)); vec4 mv=viewMatrix*vec4(position+r*aT.w,1.); mv.xyz*=1.-.3/max(1.,length(mv.xyz)); gl_Position=projectionMatrix*mv; }`,
    `varying vec4 vC,vK; varying float vS; uniform float uT; ${NOISE}
      void main(){ float v=min(abs(vS),1.),u=vK.x,st=vK.y,a=vC.a; vec3 c=vC.rgb;
        if(st<.5){ float core=smoothstep(.45,.05,v); c=mix(c,vec3(1.),core*.7)*(.7+core*.75); a*=pow(max(0.,1.-v),1.4); }
        else if(st<1.5){ float n=sqrt(max(0.,1.-v*v)),tw=.5+.5*sin(u*vK.w+vS*2.4); c*=(.25+.85*n)*(.62+.5*tw); c+=pow(n,12.)*.35*vC.rgb+pow(n,30.)*.25; a*=smoothstep(1.,.9,v); }
        else if(st<2.5){ float x=u*vK.w-uT*vK.z,id=floor(x); vec2 q=vec2((fract(x)-.5)*2.,vS+(h21(vec2(id,1.))-.5)*1.3); float d=length(q); a*=smoothstep(.8,.35,d); c*=1.+smoothstep(.5,0.,d)*1.5; }
        else { float n=vn(vec2(u*5.-uT*3.,vS*3.+vK.w)); a*=(1.-v*v)*(.3+.7*smoothstep(.25,.75,n)); c*=.8+.7*smoothstep(.6,.9,n); }
        gl_FragColor=vec4(c*a,a*(st<.5?.15:st<1.5?1.:st<2.5?.4:.3))*clr(); if(a<.004) discard; ${OUT} }`, 21);
    this.pt = V(); this.buf = new Float32Array(np * 3);
    this.attach();
  }
  attach() { this.fx.add(this.group, { life: 1e9, update: () => this.update() }); }
  r(a = 1, b) { return b === undefined ? this.R() * a : a + this.R() * (b - a); }
  after(d, fn) { const fx = this.fx, sig = fx.sig; this.J.push({ at: fx.time + d, fn: () => { fx.sig = sig; fn(); fx.sig = ''; } }); }
  /** o: p, s (số hoặc [rộng, cao]), s0/s1 (hệ số cỡ đầu/cuối), e (nhịp cỡ), life, d (trễ), v, g, dr, rot, spin, m, n | X,Y, tum (tốc độ lộn), c, h (nhân sáng), add, a, in, out, er (ăn mòn), gl (loé khi lộn), b (kéo về máy ảnh), bo (nảy sàn), fol (bám con quay bên nào), u(q,t,k) */
  q(cell, o) {
    if (this.Q.length >= this.nq) this.Q.shift();
    const s = (Array.isArray(o.s) ? o.s : [o.s ?? 1, o.s ?? 1]).map((x) => x * SLIM);
    const q = { ...o, U: CELL[cell], t0: this.fx.time + (o.d || 0), life: (o.life ?? 0.4) * BRIEF, w: s[0], hh: s[1], sc0: o.s0 ?? 1, sc1: o.s1 ?? 1, P: V(), p0: o.p.clone(), al: 1, rr: o.rot || 0, k: 1, sd: this.R(), m: o.m ?? (o.n || o.X || o.tum ? 1 : o.Y ? 2 : 0), C: rgb(o.c || '#ffffff') };
    if (o.fol !== undefined) q.p0.sub(this.fx.topPos(o.fol));
    if (q.m === 1 && !o.X) { const n = (o.n ? T1.copy(o.n) : T1.set(this.R() - 0.5, this.R() - 0.5, this.R() - 0.5)).normalize(), up = T2.set(0, 1, 0); if (Math.abs(n.y) > 0.95) up.set(0, 0, -1); q.X = V().crossVectors(up, n).normalize(); q.Y = V().crossVectors(n, q.X).normalize(); }
    if (o.tum) q.ax = V(this.R() - 0.5, this.R() - 0.5, this.R() - 0.5).normalize();
    if (round(cell, this.fx)) this.Q.push(q); return q;
  }
  /** o: p (tâm), s (đường kính), r [từ, tới], rb (bề dày vành), rot, spin, c, h, add, hot (mép nóng), life, d, fol, er */
  f(cell, o) { if (this.Fl.length >= this.nf) this.Fl.shift(); const q = { ...o, U: CELL[cell], t0: this.fx.time + (o.d || 0), s: (o.s ?? 1) * SLIM, life: (o.life ?? 0.6) * BRIEF, C: rgb(o.c || '#ffffff'), al: 1, sd: this.R(), r0: 0, r1: 1.5, k: 1, rr: o.rot || 0, x: o.p.x, z: o.p.z }; if (round(cell, this.fx)) this.Fl.push(q); return q; }
  /** f(u, t, k, out, j): điểm tại u. w: bề rộng, wf(u,k): hệ số rộng, hd(k)/tl(k): đầu và đuôi đoạn đang hiện (0..1), c → c1 dọc theo u */
  s(o) { if (this.S.length >= this.ns) this.S.shift(); const q = { ...o, t0: this.fx.time + (o.d || 0), life: o.life ?? 0.4, C: rgb(o.c || '#ffffff'), C1: rgb(o.c1 || o.c || '#ffffff') }; this.S.push(q); return q; }
  clear() { this.Q.length = this.Fl.length = this.S.length = this.J.length = 0; }
  update() {
    const now = this.fx.time;
    for (let i = this.J.length - 1; i >= 0; i--) if (this.J[i].at <= now) this.J.splice(i, 1)[0].fn();
    this.ms.material.uniforms.uT.value = now;
    const env = (q, k) => (q.in === 0 ? 1 : sm(0, q.in ?? 0.08, k)) * (1 - sm(q.out ?? 0.6, 1, k));
    let n = 0; const { aP, aX, aY, aU, aC, aK } = this.qa, Pa = aP.array, Xa = aX.array, Ya = aY.array, Ca = aC.array, Ka = aK.array;
    for (let i = 0; i < this.Q.length;) {
      const q = this.Q[i], t = now - q.t0; if (t > q.life) { this.Q.splice(i, 1); continue; } i++; if (t < 0) continue;
      const k = t / q.life, P = q.P; P.copy(q.p0); q.al = (q.a ?? 1) * (q.er ? sm(0, q.in ?? 0.08, k) * (1 - sm(0.93, 1, k)) : env(q, k)); q.er_ = q.er ? q.er * sm(q.out ?? 0.35, 1, k) : 0;
      if (q.v) P.addScaledVector(q.v, q.dr ? (1 - Math.exp(-q.dr * t)) / q.dr : t); if (q.g) P.y -= 0.5 * q.g * t * t;
      if (q.fol !== undefined) P.add(this.fx.topPos(q.fol)); if (q.bo) { const f = floorY(P.x, P.z) + 0.08; if (P.y < f) P.y = f + (f - P.y) * 0.25 * Math.max(0, 1 - k); }
      q.k = mix(q.sc0, q.sc1, (E[q.e] || E.out)(k)); q.rr = (q.rot || 0) + (q.spin || 0) * t; if (q.u) q.u(q, t, k);
      const w = q.w * q.k * (q.kx ?? 1), h = q.hh * q.k * (q.ky ?? 1), c = Math.cos(q.rr), s = Math.sin(q.rr), i4 = n * 4, i3 = n * 3, H = q.h ?? 1;
      Pa[i4] = P.x; Pa[i4 + 1] = P.y; Pa[i4 + 2] = P.z; Pa[i4 + 3] = q.b ?? 0.6; Xa[i4 + 3] = q.m;
      if (q.m === 0) { Xa[i4] = w * c; Xa[i4 + 1] = w * s; Ya[i3] = -h * s; Ya[i3 + 1] = h * c; }
      else if (q.m === 1) {
        T3.copy(q.X).multiplyScalar(c).addScaledVector(q.Y, s); T4.copy(q.Y).multiplyScalar(c).addScaledVector(q.X, -s); if (q.tum) { QQ.setFromAxisAngle(q.ax, q.tum * t); T3.applyQuaternion(QQ); T4.applyQuaternion(QQ); }
        Xa[i4] = T3.x * w; Xa[i4 + 1] = T3.y * w; Xa[i4 + 2] = T3.z * w; Ya[i3] = T4.x * h; Ya[i3 + 1] = T4.y * h; Ya[i3 + 2] = T4.z * h;
      } else { const y = q.Y, l = h / (y.length() || 1); Xa[i4] = w; Ya[i3] = y.x * l; Ya[i3 + 1] = y.y * l; Ya[i3 + 2] = y.z * l; }
      aU.array.set(q.U, i4); Ca[i4] = q.C[0] * H; Ca[i4 + 1] = q.C[1] * H; Ca[i4 + 2] = q.C[2] * H; Ca[i4 + 3] = q.al; Ka[i4] = q.add ?? 0; Ka[i4 + 1] = q.er_; Ka[i4 + 2] = q.gl || 0; Ka[i4 + 3] = q.sd; n++;
    }
    this.mq.geometry.instanceCount = n; this.mq.visible = n > 0; if (n) send(this.qa, n);
    let m = 0; const f = this.fa;
    for (let i = 0; i < this.Fl.length;) {
      const q = this.Fl[i], t = now - q.t0; if (t > q.life) { this.Fl.splice(i, 1); continue; } i++; if (t < 0) continue;
      const k = t / q.life, m4 = m * 4, H = q.h ?? 1; q.al = (q.a ?? 1) * env(q, k); if (q.r) { q.r1 = mix(q.r[0], q.r[1], E.out(k)); q.r0 = q.rb ? q.r1 - q.rb : 0; }
      q.k = mix(q.s0 ?? 1, q.s1 ?? 1, (E[q.e] || E.out)(k)); q.rr = (q.rot || 0) + (q.spin || 0) * t; q.er_ = q.er ? q.er * sm(q.out ?? 0.4, 1, k) : 0;
      if (q.fol !== undefined) { const p = this.fx.topPos(q.fol); q.x = p.x; q.z = p.z; } if (q.u) q.u(q, t, k);
      const a = f.aP.array; a[m4] = q.x; a[m4 + 1] = q.z; a[m4 + 2] = q.s * q.k; a[m4 + 3] = q.rr; f.aU.array.set(q.U, m4); for (let j = 0; j < 3; j++) f.aC.array[m4 + j] = q.C[j] * H; f.aC.array[m4 + 3] = q.al;
      f.aK.array[m4] = q.add ?? 0.7; f.aK.array[m4 + 1] = q.er_; f.aK.array[m4 + 2] = q.hot ?? 1; f.aK.array[m4 + 3] = q.sd; f.aR.array[m * 2] = q.r0 || -1; f.aR.array[m * 2 + 1] = q.r1; m++;
    }
    this.mf.geometry.instanceCount = m; this.mf.visible = m > 0; if (m) send(f, m);
    let z = 0; const A = this.sa, np = this.np, b = this.buf, p = this.pt, PA = A.position.array, TA = A.aT.array, CA = A.aC.array, KA = A.aK.array;
    for (let i = 0; i < this.S.length;) {
      const q = this.S[i], t = now - q.t0; if (t > q.life) { this.S.splice(i, 1); continue; } i++; if (t < 0) continue;
      const k = t / q.life, al = (q.a ?? 1) * env(q, k), hd = q.hd ? q.hd(k) : 1, tl = q.tl ? q.tl(k) : 0, H = q.h ?? 1;
      for (let j = 0; j < np; j++) { q.f(mix(tl, hd, j / (np - 1)), t, k, p, j); b[j * 3] = p.x; b[j * 3 + 1] = p.y; b[j * 3 + 2] = p.z; }
      for (let j = 0; j < np; j++) {
        const u = mix(tl, hd, j / (np - 1)), j0 = Math.max(0, j - 1) * 3, j1 = Math.min(np - 1, j + 1) * 3, w = Math.max(1e-4, q.w * (q.wf ? q.wf(u, k) : Math.min(1, j / 3, (np - 1 - j) / 3 + 0.02)) * 0.5);
        for (let s = 0; s < 2; s++) {
          const v = (z * np + j) * 2 + s, v3 = v * 3, v4 = v * 4;
          for (let c = 0; c < 3; c++) { PA[v3 + c] = b[j * 3 + c]; TA[v4 + c] = b[j1 + c] - b[j0 + c]; CA[v4 + c] = mix(q.C[c], q.C1[c], u) * H; }
          TA[v4 + 3] = s ? w : -w; CA[v4 + 3] = al; KA[v4] = u; KA[v4 + 1] = q.st ?? 0; KA[v4 + 2] = q.fl ?? 0; KA[v4 + 3] = q.fr ?? 20;
        }
      }
      if (++z >= this.ns) break;
    }
    this.sg.setDrawRange(0, z * (np - 1) * 6); this.ms.visible = z > 0; if (z) send(A, z * np * 2);
  }
}
/** fx.clear() gỡ mọi vật thể đã gắn, nên lần gọi kế tiếp tự gắn lại. */
export const kit = (fx) => { let k = fx._sigkit; if (!k) k = fx._sigkit = new SigKit(fx); else if (!k.group.parent) { k.clear(); k.attach(); } return k; };
