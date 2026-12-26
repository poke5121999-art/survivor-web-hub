// Hậu kỳ: HDR nửa độ chính xác → bloom từ 1/4 cỡ (chỉ phần vượt ngưỡng) → một lượt cuối gộp ép màu, viền tối, lệch màu, mờ tia, khung va đập.
// quality 'low': không có lượt hậu kỳ nào, vẽ thẳng ra màn hình; khung va đập vẫn chạy vì nó thay cả khung hình.
import * as THREE from '../../vendor/three.module.min.js';
import { noiseTexture } from './fx.js';
import { linked } from './gently.js';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const V = new THREE.Vector3();
const pass = (uniforms, fragmentShader, extra) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const VAR = { soft: 0, black: 1, pale: 2, ink: 3 };

export class Post {
  constructor(renderer, { quality = 'mid', reduce = false } = {}) {
    this.r = renderer; this.quality = quality; this.reduce = reduce; this.on = quality !== 'low'; this.level = 0;
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.aberr = 0; this.radial = 0; this.exposure = 1; this.sat = 1; this.tint = new THREE.Color(1, 1, 1); this.c = new THREE.Vector2(0.5, 0.5); this.warm = 0;
    this.imp = { kind: 0, t: 0, dur: 1, color: new THREE.Color(), seed: 0, c: new THREE.Vector2(0.5, 0.5) }; this.soft = 0; this.softC = new THREE.Color(); this.time = 0;
    const T = { value: null };
    this.mBright = pass({ t: T, px: { value: new THREE.Vector2() } }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(24.)); float l=max(c.r,max(c.g,c.b)); return c*smoothstep(1.05,2.6,l)/(1.+l*.06); }
      void main(){ gl_FragColor=vec4((s(vec2(-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.)))*.25,1.); }`);
    this.mDown = pass({ t: { value: null }, px: { value: new THREE.Vector2() } }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=texture2D(t,vUv).rgb*.25; c+=(texture2D(t,vUv+px*vec2(-1.2,-1.2)).rgb+texture2D(t,vUv+px*vec2(1.2,-1.2)).rgb+texture2D(t,vUv+px*vec2(-1.2,1.2)).rgb+texture2D(t,vUv+px*1.2).rgb)*.1875; gl_FragColor=vec4(c,1.); }`);
    this.mUp = pass({ t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=(texture2D(t,vUv+px*vec2(-1.,0.)).rgb+texture2D(t,vUv+px*vec2(1.,0.)).rgb+texture2D(t,vUv+px*vec2(0.,1.)).rgb+texture2D(t,vUv+px*vec2(0.,-1.)).rgb)*.17+texture2D(t,vUv).rgb*.32; gl_FragColor=vec4(c*k,1.); }`, { blending: THREE.AdditiveBlending, transparent: true });
    this.u = { t: { value: null }, b: { value: null }, uK: { value: new THREE.Vector4() }, uC: { value: this.c }, uS: { value: new THREE.Vector4() }, uSoft: { value: new THREE.Vector4() }, uT: { value: 0 }, uA: { value: 1 } };
    this.mFinal = pass(this.u, `varying vec2 vUv; uniform sampler2D t, b; uniform vec4 uK, uS, uSoft; uniform vec2 uC; uniform float uT, uA;
      vec3 aces(vec3 x){ x*=.72; vec3 a=x*(2.51*x+.03), d=x*(2.43*x+.59)+.14; return clamp(a/d,0.,1.); }
      void main(){ vec2 d=vUv-uC, q=vec2(d.x*uA,d.y); float r=length(q); vec3 c;
        if(uK.y>.002){ float m=smoothstep(.25,.85,r)*uK.y, j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); c=vec3(0.); for(int i=0;i<6;i++){ float f=1.-m*.10*(float(i)+j)/6.; c+=texture2D(t,uC+d*f).rgb; } c/=6.; }
        else c=texture2D(t,vUv).rgb;
        if(uK.x>.0002){ vec2 o=d*uK.x*.75*smoothstep(.66,1.2,length((vUv-.5)*2.)); c.r=mix(c.r,texture2D(t,vUv+o).r,.9); c.b=mix(c.b,texture2D(t,vUv-o).b,.9); }
        c+=texture2D(b,vUv).rgb*uK.z; c*=uK.w;
        c=mix(c,uSoft.rgb*(.4+dot(c,vec3(.4))),uSoft.a*(1.-smoothstep(.0,1.1,r)*.6));
        vec2 v=vUv-.5; float vg=1.-dot(v,v)*uS.y; c*=clamp(vg,0.,1.);
        float l=dot(c,vec3(.2126,.7152,.0722)); c=max(vec3(0.),mix(vec3(l),c,uS.x));
        vec3 m1=aces(c); float L=max(c.r,max(c.g,c.b)); vec3 m2=c*(aces(vec3(L)).r/max(L,1e-4)); c=mix(m1,m2,.45); c=pow(c,vec3(1./2.2)); // giữ sắc độ ở vùng cháy: lửa ra cam, sét ra lam, không trắng bệch
        c=mix(c,c*c*(3.-2.*c),.22);
        float n=fract(sin(dot(gl_FragCoord.xy+uT*61.,vec2(12.9898,78.233)))*43758.5453); c+=(n-.5)*.014;
        gl_FragColor=vec4(c,1.); }`);
    // Khung va đập: nền phẳng + tia cào; bóng con quay vẽ đè bằng vật liệu phẳng.
    this.iu = { uKind: { value: 1 }, uC: { value: this.imp.c }, uA: { value: 1 }, uSeed: { value: 0 }, uCol: { value: this.imp.color }, uNoise: { value: noiseTexture() }, uK: { value: 0 } };
    this.mImpact = pass(this.iu, `varying vec2 vUv; uniform float uKind, uA, uSeed, uK; uniform vec2 uC; uniform vec3 uCol; uniform sampler2D uNoise;
      float ray(vec2 q,float a,float l,float w){ vec2 d=vec2(cos(a),sin(a)); float x=dot(q,d), y=abs(q.x*d.y-q.y*d.x); return x>0.?smoothstep(w*(1.-x/l),0.,y)*step(x,l):0.; }
      void main(){ vec2 q=(vUv-uC)*vec2(uA,1.); float r=length(q), an=atan(q.y,q.x); vec3 c;
        float n=texture2D(uNoise,vec2(an*1.2732+uSeed,uSeed*.7)).a, n2=texture2D(uNoise,vec2(an*.95493+uSeed,.3)).r, n3=texture2D(uNoise,q*1.3+uSeed).r;
        float cr=0., a0=.24+uSeed*.3; for(int i=0;i<4;i++) cr+=ray(q,a0+float(i)*1.5708,i==0||i==2?1.7:.95,.022);
        for(int i=0;i<5;i++){ float f=float(i); cr+=ray(q,a0+.9+f*.23+sin(f*9.+uSeed*20.)*.09,.2+.16*fract(sin(f*7.3+uSeed)*43.),.012); }
        if(uKind<1.5){ float halo=exp(-r*5.)*.5; c=vec3(.004,.005,.012)+mix(uCol,vec3(1.),.35)*halo*.6+vec3(1.)*clamp(cr,0.,1.)+uCol*smoothstep(.75,.9,n2)*smoothstep(.12,.5,r)*.25; }
        else if(uKind<2.5){ float s=smoothstep(.62,.7,n2)*smoothstep(.16+.2*n,.75,r); c=mix(vec3(.80,.86,.9),uCol*.8,s*.85); c=mix(c,vec3(.015,.018,.03),smoothstep(.8,.86,n)*smoothstep(.3,.95,r)*.9); c=mix(c,uCol*1.1,clamp(cr*1.2,0.,1.)); }
        else { float s=smoothstep(.5,.72,n2*.75+(r-.5)*1.05+(n3-.5)*.3); c=mix(vec3(.96),vec3(.012,.014,.03),s); c=mix(c,vec3(.02),smoothstep(.72,.8,n)*smoothstep(.07,.2,r)*(1.-smoothstep(.3,.55,r))); c=mix(c,uCol,clamp(cr*1.4,0.,1.)); }
        gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.); }`);
    this.silU = { uRim: { value: new THREE.Color('#ffffff') }, uFill: { value: new THREE.Color('#05060c') } };
    this.sil = new THREE.ShaderMaterial({ uniforms: this.silU, toneMapped: false, vertexShader: 'varying vec3 n, v; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec3 n, v; uniform vec3 uRim, uFill; void main(){ float f=1.-abs(dot(normalize(n),normalize(v))); vec3 c=mix(uFill,uRim,smoothstep(.62,.8,f)); gl_FragColor=vec4(pow(c,vec3(1./2.2)),1.); }' });
    this.rts = []; this.sink = null; // khác null: một cảnh riêng (view/roadshot.js) đang giữ màn, các khung làm nóng vẽ vào đây cho khỏi lộ
  }
  resize(w, h, dpr) {
    this.w = Math.max(2, Math.round(w * dpr)); this.h = Math.max(2, Math.round(h * dpr)); this.asp = w / h; this.u.uA.value = this.iu.uA.value = this.asp;
    if (!this.on) return;
    for (const r of this.rts) r.dispose(); this.rts = [];
    const hf = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    this.rt = new THREE.WebGLRenderTarget(this.w, this.h, { ...hf, samples: this.level > 2 ? 0 : this.quality === 'high' ? 4 : 2, depthBuffer: true });
    this.mips = []; let a = Math.ceil(this.w / 4), b = Math.ceil(this.h / 4); const n = this.quality === 'high' ? 5 : 4;
    for (let i = 0; i < n; i++) { this.mips.push(new THREE.WebGLRenderTarget(Math.max(2, a), Math.max(2, b), { ...hf, depthBuffer: false })); a = Math.ceil(a / 2); b = Math.ceil(b / 2); }
    this.rts = [this.rt, ...this.mips];
  }
  /** Giao dịch trước bốn lượt có mặt ở mọi khung hình thường; trả các vật liệu để đợi. */
  first() { if (!this.on) return []; const g = new THREE.Group(), geo = this.quad.geometry, r = this.r, old = r.getRenderTarget(), out = [], go = (l, t) => { g.clear(); for (const m of l) g.add(new THREE.Mesh(geo, m)); r.setRenderTarget(t); out.push(...r.compile(g, this.cam)); }; go([this.mBright, this.mDown, this.mUp], this.mips[0]); go([this.mFinal], null); r.setRenderTarget(old); return out; }
  /** Biên dịch trước các lượt hậu kỳ và vật liệu bóng, song song nếu máy cho phép. */
  async compile(slow) {
    const r = this.r, geo = this.quad.geometry, set = (l) => { const s = new THREE.Scene(); for (const m of l) s.add(new THREE.Mesh(geo, m)); return s; }, a = set([this.mBright, this.mDown, this.mUp]), b = set([this.mFinal, this.mImpact, this.sil]); // cảnh riêng: trong lúc đợi, khung hình thật vẫn đang vẽ bằng this.scene
    if (slow) { r.setRenderTarget(this.mips?.[0] || null); if (this.on) await slow(a, this.cam); r.setRenderTarget(null); return slow(b, this.cam); }
    const old = r.getRenderTarget(), l = []; if (this.on) { r.setRenderTarget(this.mips[0]); l.push(...r.compile(a, this.cam)); } r.setRenderTarget(null); l.push(...r.compile(b, this.cam)); r.setRenderTarget(old); await linked(r, l, 8000);
  }
  /** Tâm mờ tia / lệch màu theo điểm thế giới. */
  center(p, out = this.c) { if (!this.camera) return; V.copy(p).project(this.camera); out.set(V.x * 0.5 + 0.5, V.y * 0.5 + 0.5); }
  impact(kind, color, p, sec) {
    if (kind === 'soft') { this.soft = 1; this.softC.copy(color); return; }
    const m = this.imp; m.kind = VAR[kind] || 1; m.t = m.dur = sec; m.color.copy(color); m.seed = (m.seed + 0.377) % 1; m.has = !!p; if (p) { (m.p ||= new THREE.Vector3()).copy(p); } else m.c.set(0.5, 0.5);
  }
  _go(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  /** sil: danh sách nhóm giữ lại làm bóng đen trong khung va đập; hide: hàm ẩn/hiện phần còn lại. */
  render(scene, camera, dt, setSil) {
    const r = this.r, m = this.imp; this.camera = camera; this.time += dt; this.soft = Math.max(0, this.soft - dt * 11); this.calls = 0;
    if (m.t > 0) { // khung va đập thay cả khung hình, rẻ hơn khung thường
      m.t -= dt; if (m.has) this.center(m.p, m.c); this.iu.uKind.value = m.kind; this.iu.uSeed.value = m.seed; this.silU.uFill.value.set(m.kind === 3 ? '#0a0c14' : '#04050a'); this.silU.uRim.value.copy(m.kind === 1 ? this.wh || (this.wh = new THREE.Color('#ffffff')) : m.color);
      r.setRenderTarget(this.sink); r.autoClear = true; this._go(this.mImpact, this.sink); const c0 = r.info.render.calls; r.autoClear = false; r.clearDepth(); setSil(true); scene.overrideMaterial = this.sil; const bg = scene.background; scene.background = null; const D = this.duo;
      if (D && D[0].group.visible && D[1].group.visible) for (let i = 0; i < 2; i++) { D[1 - i].group.visible = false; this.silU.uFill.value.set(this.team[i]).multiplyScalar(0.2); this.silU.uRim.value.set(this.team[i]).lerp(this.w1 ||= new THREE.Color('#ffffff'), 0.35); r.render(scene, camera); D[1 - i].group.visible = true; } else r.render(scene, camera); scene.background = bg; scene.overrideMaterial = null; setSil(false); r.autoClear = true; this.calls = c0 + r.info.render.calls; return;
    }
    if (!this.on) { r.setRenderTarget(this.sink); r.render(scene, camera); this.calls = r.info.render.calls; return; }
    r.setRenderTarget(this.rt); r.render(scene, camera); this.calls = r.info.render.calls; this.tris = r.info.render.triangles;
    const bloom = this.level < 4;
    if (bloom) {
      const M = this.mips; this.mBright.uniforms.t.value = this.rt.texture; this.mBright.uniforms.px.value.set(1 / this.w, 1 / this.h); this._go(this.mBright, M[0]);
      for (let i = 1; i < M.length; i++) { this.mDown.uniforms.t.value = M[i - 1].texture; this.mDown.uniforms.px.value.set(1 / M[i - 1].width, 1 / M[i - 1].height); this._go(this.mDown, M[i]); }
      r.autoClear = false; for (let i = M.length - 1; i > 0; i--) { this.mUp.uniforms.t.value = M[i].texture; this.mUp.uniforms.px.value.set(1 / M[i].width, 1 / M[i].height); this.mUp.uniforms.k.value = 0.85; this._go(this.mUp, M[i - 1]); } r.autoClear = true;
      this.calls += M.length * 2 - 1;
    }
    const u = this.u; u.t.value = this.rt.texture; u.b.value = this.mips[0].texture; u.uK.value.set(this.level > 0 ? 0 : this.aberr, this.level > 0 ? 0 : this.radial, bloom ? 0.33 : 0, this.exposure * (1 + this.soft * 0.35)); u.uS.value.set(this.sat, 0.95, 0, 0);
    u.uSoft.value.set(this.softC.r, this.softC.g, this.softC.b, this.soft * 0.22); u.uT.value = this.time % 7; this._go(this.mFinal, this.sink); this.calls++;
  }
  dispose() { for (const r of this.rts) r.dispose(); for (const m of [this.mBright, this.mDown, this.mUp, this.mFinal, this.mImpact, this.sil]) m.dispose(); this.quad.geometry.dispose(); }
}
