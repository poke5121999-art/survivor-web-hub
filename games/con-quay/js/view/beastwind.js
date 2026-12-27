// Nét xé gió và vết nứt sàn của chiêu cuối, cùng ô thoáng giữ hai con quay luôn đọc được.
//   new Wind(u, lite)  cut(a, b, c, { w, hot, life, delay }): một nhát từ a qua b tới c     new Crack(bốn nấc sáng, lite, u)  fire(fx, x, z, bán kính, floorY, W)
//   winU(), winFs(fs)  ô thoáng: tranh, nét gió mờ đi quanh từng con quay (uW0, uW1: x, y phần khung, bán kính phần bề cao, mờ bao nhiêu)
import * as THREE from '../../vendor/three.module.min.js';
import { noiseTexture } from './fx.js';
import { PM, OUT, TAU, cl } from './sigkit.js';
const { sin, cos, max, min, sqrt } = Math, V3 = (a) => new THREE.Vector3(...a);
const PX = `uniform vec2 uRes; uniform float uFoc; varying float vD, vHalf, vFade, vNear; vec4 px(vec3 P, vec3 Q, float e, float w){ vec4 a=projectionMatrix*viewMatrix*vec4(P,1.), b=projectionMatrix*viewMatrix*vec4(Q,1.); vec2 d=(b.xy/max(b.w,.01)-a.xy/max(a.w,.01))*uRes; float l=length(d); d=l>1e-4?d/l:vec2(1.,0.); float dz=(uFoc-a.w)/uFoc; vNear=clamp(dz*3.6-.1,0.,1.); float fa=clamp(-dz*3.,0.,1.); w*=min(uRes.x,uRes.y)/1080.*(1.+2.2*vNear)*(1.-.35*fa); vNear=max(vNear,step(12.,w)); vFade=min(1.,w)*(1.-.45*fa); w=max(w,1.); vHalf=w*.5; vD=e*(vHalf+1.); a.xy+=vec2(-d.y,d.x)*vD*2./uRes*a.w; return a; }`;
const HEAT = `vec3 heat(float h){ return h<.5?mix(uL0,uL1,smoothstep(0.,.5,h)):mix(uL1,uL2,smoothstep(.5,1.,h))+uL2*uLw*smoothstep(.92,1.25,h); }`;
export const winU = () => ({ uW0: { value: new THREE.Vector4() }, uW1: { value: new THREE.Vector4() }, uRes: { value: new THREE.Vector2(1920, 1080) } });
const WIN = 'uniform vec4 uW0, uW1; uniform vec2 uRes; float wn(vec4 w){ if(w.w<.01) return 1.; vec2 d=(gl_FragCoord.xy/uRes-w.xy)*vec2(uRes.x/uRes.y,1.2)/w.z; return 1.-w.w*smoothstep(1.25,.8,length(d)); } float win(){ return wn(uW0)*wn(uW1); }\n';
export const winFs = (fs) => { const v = /uniform vec2 uRes;/.test(fs) ? WIN.replace('uniform vec2 uRes; ', '') : WIN; return fs.replace('void main()', v + 'void main()').split(OUT).join('\n gl_FragColor*=win();' + OUT); };
/** Nét xé gió: vài vệt mảnh, nhọn hai đầu, chạy vút theo đường đòn rồi tắt trong 0,25 giây. Một lưới, một lượt vẽ; giờ là giây thật (đứng hình thì gió vẫn bay). */
const NW = 48;
export class Wind {
  constructor(u, lite) {
    const n = lite ? 12 : 26, p = [], ix = []; for (let s = 0; s <= n; s++) for (const e of [-1, 1]) p.push(s / n, e, 0); for (let s = 0; s < n; s++) { const q = s * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); this.A = [0, 1, 2, 3].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(NW * 4).fill(k ? 0 : -9), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('w' + k, a); return a; }); g.instanceCount = NW; this.i = 0; this.last = -9; this.t = 0; this.u = { uWT: { value: 0 } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PM, side: THREE.DoubleSide, uniforms: { ...u, ...this.u, uClrK: { value: 1 } }, vertexShader: `${PX} uniform float uWT; attribute vec4 w0, w1, w2, w3; varying float vS, vE, vHt; vec3 bz(float s){ float r=1.-s; return w0.xyz*r*r+w1.xyz*2.*r*s+w2.xyz*s*s; }
      void main(){ float e=(uWT-w0.w)/w1.w; if(e<=0.||e>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; } float h=min(1.,e/.42), hd=1.-(1.-h)*(1.-h), tl=smoothstep(.12,1.,e)*w3.y, s=mix(tl,hd,position.x); vS=position.x; vE=e; vHt=w3.x; vec3 P=bz(s), Q=bz(min(1.,s+.015)), O=bz(max(0.,s-.015)); gl_Position=px(P,P+(Q-O),position.y,w2.w*pow(max(0.,sin(3.1416*pow(position.x,1.7))),.85)*(1.-.75*e)); if(w3.z>.5) gl_Position.z=-gl_Position.w*.98; }`,
    fragmentShader: winFs(`varying float vNear, vD, vHalf, vFade, vS, vE, vHt; uniform vec3 uL0, uL1, uL2, uLw; ${HEAT} void main(){ float a=clamp(vHalf+.5-abs(vD),0.,1.)*vFade, k=clamp(1.-abs(vD)/(vHalf+.5),0.,1.); vec3 c=mix(heat(.55),heat(1.)+vec3(.35),smoothstep(.15,.7,k*vHt))*(1.5-vE)*1.25*smoothstep(0.,.12,vS); if(a<.004) discard; gl_FragColor=vec4(c*a,a*.35); ${OUT} }`) })); this.m.renderOrder = 16; this.m.frustumCulled = false; this.m.visible = false; this.m.matrixAutoUpdate = false;
  }
  /** Một nhát từ a qua b (điểm kéo cong) tới c. w: px ở 1080p; hot 0..1; delay, life giây; run 1: đuôi chạy theo đầu, 0: đuôi đứng yên; top 1: vẽ đè lên con quay và linh thú (chỉ cho nhát trúng). */
  cut(a, b, c, { w = 5, hot = 1, life = 0.22, delay = 0, run = 1, top = 0 } = {}) { const i = (this.i = (this.i + 1) % NW) * 4, [A, B, C, D] = this.A.map((x) => x.array); A[i] = a.x; A[i + 1] = a.y; A[i + 2] = a.z; A[i + 3] = this.t + delay; B[i] = b.x; B[i + 1] = b.y; B[i + 2] = b.z; B[i + 3] = life; C[i] = c.x; C[i + 1] = c.y; C[i + 2] = c.z; C[i + 3] = w; D[i] = hot; D[i + 1] = run; D[i + 2] = top; for (const x of this.A) x.needsUpdate = true; this.last = Math.max(this.last, this.t + delay + life); }
  set(t) { this.t = t; this.u.uWT.value = t; this.m.visible = t < this.last; }
  clear() { this.last = -9; this.A[0].array.fill(-9); this.A[0].needsUpdate = true; this.m.visible = false; }
  dispose() { this.m.geometry.dispose(); this.m.material.dispose(); }
}
// ───── vết nứt cháy và sóng va chạy SÁT mặt bát: lưới tròn được ép theo đúng độ cong của lòng bát lúc nổ, ra tới thành thì tự tắt
export class Crack {
  constructor(c, lite, win = winU()) {
    if (lite) c = c.map((q) => q.map((v) => v * 0.6)); // bậc nhẹ không nén sáng: hạ bớt cho khỏi trắng bệch
    const R = (this.R = 26), A = (this.A = 72), n = (R + 1) * (A + 1), idx = []; this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 2); for (let i = 0; i < R; i++) for (let j = 0; j < A; j++) { const a = i * (A + 1) + j, b = a + A + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aQ', new THREE.BufferAttribute(this.q, 2)); g.setIndex(idx); this.u = { uW0: win.uW0, uW1: win.uW1, uRes: win.uRes, uN: { value: noiseTexture() }, uA: { value: 0 }, uC1: { value: V3(c[1]) }, uC2: { value: V3(c[2]) }, uC3: { value: V3(c[3]) } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PM, side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'attribute vec2 aQ; varying vec2 vQ, vW; void main(){ vQ=aQ; vW=position.xz; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: winFs(`varying vec2 vQ, vW; uniform sampler2D uN; uniform float uA; uniform vec3 uC1, uC2, uC3; void main(){ float r=vQ.x, n=texture2D(uN,vW*.11).r, b=texture2D(uN,vW*.085+n*.05).b, b2=texture2D(uN,vW*.21+.3+n*.08).b;
        float w=1.-pow(max(0.,1.-min(1.,uA/.55)),2.6), d=(r-w*.98+(n-.5)*.05), ring=(smoothstep(.012,.0,abs(d))*1.1+smoothstep(-.1,.0,d)*step(d,0.)*.1)*(.2+1.1*n)*smoothstep(.12,.3,w)*(1.-smoothstep(.22,.5,uA));
        float gr=smoothstep(w*.9,w*.5,r+(n-.5)*.5)*smoothstep(1.,.35,r), cr=smoothstep(.075,.01,b)+.4*smoothstep(.05,.01,b2)*smoothstep(.45,.15,r), he=exp(-uA*1.9)*(1.-smoothstep(1.2,1.75,uA)); float k=cr*gr, co=0., un=smoothstep(.34,.0,b)*gr;
        vec3 c=(uC2+uC3*.8)*ring*1.3+k*mix(uC1*1.2,uC2*1.5+uC3*.7,he)*he*1.25+un*mix(uC1*.8,uC2*.45,he)*he*.8+(uC2+uC3)*co*1.4; float a=clamp(gr*.3*(1.-smoothstep(1.1,1.75,uA))*(.2+.8*n),0.,.5); c*=vQ.y; a*=vQ.y; if(max(max(c.r,c.b),a)<.004) discard; gl_FragColor=vec4(c,a); ${OUT} }`) })); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 4; this.o = { life: 1.8, update: (t) => { this.u.uA.value = t; } };
  }
  /** Bảng cao độ theo bán kính và bảng góc dựng sẵn lúc nạp, chạy nóng vài lượt: lúc trúng chỉ còn tra bảng, không khựng khung va đập. */
  warm(fY, W) { const T = (this.T = new Float32Array(514)), { R, A } = this; this.tk = 512 / (W * 1.6); for (let i = 0; i < 514; i++) T[i] = fY(i / this.tk, 0) + 0.07; this.ca = Float32Array.from({ length: A + 1 }, (_, j) => cos(j / A * TAU)); this.sa = Float32Array.from({ length: A + 1 }, (_, j) => sin(j / A * TAU)); this.ri = Float32Array.from({ length: R + 1 }, (_, i) => (i / R) ** 1.25); for (let i = 0; i < 12; i++) this.lay(0, 0, 7, W); }
  lay(x, z, rad, W) { const { p, q, R, A, T, tk, ca, sa, ri } = this; let k = 0; for (let i = 0; i <= R; i++) { const r = ri[i], d = r * rad; for (let j = 0; j <= A; j++, k++) { const X = x + ca[j] * d, Z = z + sa[j] * d, h = sqrt(X * X + Z * Z), f = min(512, h * tk), n = f | 0; p[k * 3] = X; p[k * 3 + 1] = T[n] + (T[n + 1] - T[n]) * (f - n); p[k * 3 + 2] = Z; q[k * 2] = r; q[k * 2 + 1] = cl((W - h) / 0.5); } } }
  fire(fx, x, z, rad, fY, W) { if (!this.T) this.warm(fY, W); this.lay(x, z, rad, W); const g = this.m.geometry; g.attributes.position.needsUpdate = g.attributes.aQ.needsUpdate = true; this.u.uA.value = 0; this.m.visible = true; fx.add(this.m, this.o); }
  dispose() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.dispose(); }
}
