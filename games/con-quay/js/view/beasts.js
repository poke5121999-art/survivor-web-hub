// Linh thú: màn giới thiệu, năm chiêu cuối, phân thân, núi rơi, thành vỡ, hào quang lớn dần theo Nộ.
//   const b = new BeastFx(fx, { sides:[{core, el}, {core, el}], view }); await b.load();
//   b.on(e) → true nếu đã lo hình;  b.update(dtFx);  b.reset();  b.dispose();  b.introTime(e) = số giây sim phải đứng yên sau sự kiện `ult`
//   b.energy = [0..100, 0..100] (không gán thì đọc view.cur / view.match);  fx.onCue?.('ult-name' | 'ult-roar' | 'ult-end', { side, id })
// Giữ sim: BeastFx tự bọc fx.clock, trong lúc giới thiệu trả sim = 0 và fx chạy đủ tốc độ, nên battle.js không phải làm gì thêm.
// Tranh linh thú nền đen được dán lên lưới 40×40 rồi biến dạng trong shader theo từng con; thiếu tranh thì vẽ nét bằng canvas.
import * as THREE from '../../vendor/three.module.min.js';
import { mergeGeometries, mergeVertices } from '../../vendor/BufferGeometryUtils.js';
import { horn } from './kit.js';
import { noiseTexture, maskMat } from './fx.js';
import { ELEMENTS } from '../data/parts.js';
import { BEASTS } from '../data/beasts.js';
import { has3d, makeBeast, warmForge, warmMesh } from './beast3d.js';
export { warmForge };
import { kit, V, W, R, TAU, E, sm, mix, cl, floorY, NOISE, PM, OUT, BOWL, rgb } from './sigkit.js';

const UP = V(0, 1, 0), A = V(), B = V(), C0 = V(), M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), ONE = V(1, 1, 1);
const color = (c) => new THREE.Color(c);
// Thông số từng con: neo xoáy năng lượng (chân tranh) và mắt, đo trên tranh, toạ độ uv gốc dưới trái.
const ART = {
  'chu-tuoc': { kind: 0, col: '#ff6a1f', hot: '#ffe08a', deep: '#7a1408', anchor: [0.51, 0.09], eyes: [0.62, 0.83, 0.64, 0.83], sEyes: [0.4, 0.43, 0.46, 0.42], size: [9.2, 7.7], face: 1 },
  'thanh-long': { kind: 1, col: '#35b8ff', hot: '#dff6ff', deep: '#0a2a8c', anchor: [0.51, 0.125], eyes: [0.71, 0.845, 0.735, 0.845], sEyes: [0.44, 0.59, 0.53, 0.59], size: [8.6, 8.6], face: 1 },
  'bach-ho': { kind: 2, col: '#3fe0b0', hot: '#f0fffa', deep: '#0c4a4a', anchor: [0.365, 0.175], eyes: [0.59, 0.865, 0.63, 0.865], sEyes: [0.35, 0.575, 0.42, 0.575], size: [8.8, 8.8], face: 1 },
  'huyen-vu': { kind: 3, col: '#e0a63a', hot: '#fff0b8', deep: '#2a4a1c', anchor: [0.51, 0.14], eyes: [0.35, 0.83, 0.7, 0.88], sEyes: [0.34, 0.455, 0.41, 0.455], size: [8.6, 8.6], face: -1 },
  'cuu-vi-ho': { kind: 4, col: '#b04bff', hot: '#ffc4ff', deep: '#3a0f6b', anchor: [0.54, 0.175], eyes: [0.375, 0.55, 0.42, 0.55], sEyes: [0.31, 0.4, 0.37, 0.4], size: [8.8, 8.8], face: 1 },
};
const url = (n) => new URL(`../../art/${n}.webp`, import.meta.url).href;

// ───── Hình nét tạm khi chưa có tranh: nét sáng trên nền đen, cùng quy ước với tranh thật.
function lineArt(id, eyes) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), a = ART[id]; g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); g.lineCap = g.lineJoin = 'round'; g.shadowColor = a.col; g.shadowBlur = 18;
  const P = { 'chu-tuoc': 'M256,440 C230,360 230,300 256,250 C290,220 320,150 318,96 M318,96 L350,100 M256,250 C180,210 90,150 30,60 C60,190 140,270 250,290 M262,250 C340,200 430,140 480,60 C470,190 380,270 266,290 M250,320 C200,380 140,360 130,420 M262,320 C310,380 370,360 380,420', 'thanh-long': 'M260,450 C160,420 360,360 330,300 C290,230 120,300 120,180 C120,90 230,90 250,170 C270,260 380,250 350,130 L400,90 L350,60 C330,20 300,30 310,10 M350,130 C390,140 420,120 400,90', 'bach-ho': 'M190,430 C200,330 260,300 250,220 C240,140 270,90 320,70 C360,80 350,130 310,140 M280,210 C330,190 380,150 420,80 M250,240 C300,260 330,250 340,230 M200,380 C130,330 130,250 180,200', 'huyen-vu': 'M260,440 C120,430 110,260 200,190 C290,110 420,160 420,290 C420,400 340,440 260,440 M200,190 C160,170 140,110 180,84 C220,80 220,130 210,170 M400,230 C470,160 440,60 370,70 M240,230 L330,220 L370,290 L320,360 L230,350 L200,290Z', 'cuu-vi-ho': 'M276,430 C230,360 190,330 180,250 L160,200 L200,220 L240,196 L236,250 C230,290 200,300 190,280 M260,330 C330,300 330,300 340,250' }[id];
  const path = new Path2D(P); for (const [w, s] of [[26, a.deep], [10, a.col], [4, '#ffffff']]) { g.lineWidth = w; g.strokeStyle = s; g.stroke(path); if (id === 'cuu-vi-ho') for (let i = 0; i < 9; i++) { const an = -Math.PI * (0.06 + i * 0.11), x = 270 + Math.cos(an) * 220, y = 300 + Math.sin(an) * 220; g.beginPath(); g.moveTo(280, 310); g.quadraticCurveTo(270 + Math.cos(an + 0.4) * 150, 300 + Math.sin(an + 0.4) * 150, x, y); g.stroke(); } }
  g.fillStyle = '#fff'; for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(eyes[i * 2] * 512, (1 - eyes[i * 2 + 1]) * 512, 7, 0, TAU); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let LITE = false;
/** Bậc nhẹ: giải mã tranh ngoài luồng chính và thu về 512 điểm (hình trên máy yếu cao chừng 270 điểm). */
const loadBitmap = async (n) => {
  const b = await (await fetch(url(n), { priority: 'high' })).blob(), im = await createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', resizeWidth: 512, resizeQuality: 'medium' });
  const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; t.addEventListener('dispose', () => im.close()); return t;
};
/** Mỗi loại hình linh thú một cái, để dịch shader từ lúc còn ở màn chính; giữ lại thì trận sau dùng chung chương trình. */
export async function warmSet(root, beat = async () => {}) {
  LITE = true; const g = new THREE.Group(); root.add(g); for (const f of [() => { new Spirit(g, 'thanh-long', null, false); new Aura(g, 'lua'); }, () => new Dragon(g), () => new Mountain(g), () => new Tails(g), () => new Clones(g).build(null), () => warmMesh(g)]) { f(); await beat(); }
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), screenMat()); s.frustumCulled = false; g.add(s); g.traverse((m) => { if (m.isMesh) { m.visible = true; if (m.material !== s.material) maskMat(m.material); } }); return g;
}
/** Chỉ có năm linh thú, mười lăm tranh: bậc nhẹ tải một lần rồi giữ suốt phiên (chừng 15 MB), không bỏ sau từng trận. */
const KEEP = new Map(), want = (n) => { let p = KEEP.get(n); if (!p) { p = loadBitmap(n).then((t) => { t.keep = true; return t; }); p.catch(() => KEEP.delete(n)); KEEP.set(n, p); } return p; };
/** Con nào đã có thân thép (beast3d) thì chỉ cần tranh cắt cảnh. */
const PICS = (id) => !id ? [] : has3d(id) ? [`cutin-${id}`] : [`beast-${id}-rise`, `beast-${id}-strike`, `cutin-${id}`];
export const prefetch = (id) => { if (LITE && ART[id]) warmForge(id, true); if (LITE && ART[id] && globalThis.createImageBitmap) for (const n of PICS(id)) want(n); };
/** Lấy dần tranh của mọi linh thú lúc rảnh ở màn chính, mỗi lúc một tấm. up(t): đưa lên GPU. */
export async function prefetchAll(up, beat) { if (LITE && globalThis.createImageBitmap) for (const id of Object.keys(ART)) for (const n of PICS(id)) { try { up(await want(n)); } catch { /* lúc vào trận sẽ tải lại */ } await (beat ? beat() : new Promise((ok) => setTimeout(ok, 30))); } }
const loadTex = (n, fallback) => LITE && globalThis.createImageBitmap ? want(n).catch(() => fallback?.()) : new Promise((ok) => {
  const im = new Image(), end = setTimeout(() => ok(fallback?.()), 6000); im.onerror = () => { clearTimeout(end); ok(fallback?.()); };
  im.onload = () => { clearTimeout(end); const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; ok(t); }; im.src = url(n);
});

// ───── Linh thú vẽ tay trên lưới cong
const SP_GEO = new THREE.PlaneGeometry(1, 1, 40, 40);
function spiritMat(id, tex, strike) {
  const a = ART[id];
  return new THREE.ShaderMaterial({ ...PM, side: THREE.DoubleSide,
    uniforms: { map: { value: tex }, uN: { value: noiseTexture() }, uB: { value: V() }, uS: { value: new THREE.Vector2(...a.size) }, uAn: { value: new THREE.Vector2(...(strike ? [0.5, 0.42] : a.anchor)) }, uT: { value: 0 }, uGrow: { value: 1 }, uRev: { value: 0 }, uDis: { value: 0 }, uKind: { value: a.kind }, uStr: { value: strike ? 1 : 0 }, uCol: { value: color(a.col) }, uHot: { value: color(a.hot) }, uEye: { value: new THREE.Vector4(...(strike ? a.sEyes : a.eyes)) }, uGain: { value: 1.25 }, uUp: { value: 0.5 }, uMir: { value: 1 }, uRoll: { value: 0 }, uA: { value: 1 }, uFlash: { value: 0 }, uWarp: { value: 1 } },
    vertexShader: `uniform vec3 uB; uniform vec2 uS, uAn; uniform float uT, uGrow, uKind, uStr, uUp, uMir, uRoll, uWarp; varying vec2 vU; varying float vZ;
      void main(){ vU=uv; vec2 q=uv-uAn; float y=uv.y, x=uv.x-.5, z=0., t=uT, k=uWarp;
        if(uKind<.5){ float w=abs(x-(uStr>.5?-.02:.09)); float f=sin(t*(uStr>.5?8.:4.6)); float r=pow(w*2.,1.6)*smoothstep(.25,.55,y); q.y+=f*r*.2*k; q.x*=1.-abs(f)*.1*r*k; z=-r*f*.5*k+w*.35; q.x+=sin(y*9.-t*3.)*.025*(1.-smoothstep(.1,.5,y))*k; }
        else if(uKind<1.5){ q.x+=sin(y*8.-t*4.2)*.028*k; q.y+=sin(x*9.+t*3.4)*.022*k; z=sin(y*7.+x*5.-t*3.6)*.16*k; float hd=smoothstep(.55,.9,y)*smoothstep(.0,.25,x); q+=vec2(sin(t*2.6),cos(t*2.1))*.022*hd*k; z+=hd*.25; }
        else if(uKind<2.5){ float hd=smoothstep(.45,.85,y); z=hd*(.22+.1*sin(t*2.6))*k; q.y+=sin(t*2.6)*.012*hd*k; float pw=smoothstep(.12,.32,x)*smoothstep(.55,.85,y); q+=vec2(-.03,.05)*sin(t*3.7)*pw*k; q.x+=sin(y*10.-t*7.)*.02*(1.-smoothstep(.0,.45,y))*k; }
        else if(uKind<3.5){ float b=sin(t*1.9); q.y*=1.+b*.022*k; q.x*=1.+b*.016*k; float sn=smoothstep(.12,.3,x)*smoothstep(.45,.75,y); q+=vec2(sin(t*3.1+y*7.),cos(t*2.3+x*6.)*.5)*.035*sn*k; z=(.25-dot(vec2(x,y-.5),vec2(x,y-.5)))*.9*k; float hd=smoothstep(-.02,-.2,x)*smoothstep(.6,.85,y); q.y+=.02*sin(t*2.7)*hd*k; }
        else { vec2 c=vec2(x-.04,y-.42); float r=length(c), an=atan(c.y,c.x), w=smoothstep(.2,.52,r)*smoothstep(-.25,.15,c.y+.1); float s=sin(t*2.7+an*3.1)*.13*w*k; q+=vec2(-c.y,c.x)*s; q+=normalize(c+1e-4)*sin(t*3.9+an*5.)*.018*w*k; z=-w*.3+sin(t*2.+an*4.)*.1*w*k; }
        float tw=1.-smoothstep(0.,.3,y); if(uStr<.5) q.x+=sin(y*22.-t*6.)*.012*tw;
        q.y*=mix(.12,1.,uGrow); q.x*=mix(.3,1.,smoothstep(0.,1.,uGrow*1.6-y*.6)); q.x*=uMir;
        float cr=cos(uRoll), sr=sin(uRoll); q=vec2(q.x*cr-q.y*sr,q.x*sr+q.y*cr); vZ=z;
        vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), cu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]), fw=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);
        vec3 up=normalize(mix(vec3(0.,1.,0.),cu,uUp)); vec3 p=uB+rt*q.x*uS.x+up*q.y*uS.y+fw*(z*uS.x*.35-x*x*uS.x*.35); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform sampler2D map, uN; uniform float uT, uRev, uDis, uGain, uStr, uA, uFlash, uKind; uniform vec3 uCol, uHot; uniform vec4 uEye; varying vec2 vU; varying float vZ;
      void main(){ vec2 u=vU; float low=uStr>.5?0.:1.-smoothstep(.05,.4,u.y);
        vec4 n=texture2D(uN,vec2(u.x*1.3,u.y*1.1-uT*.32)); vec4 n2=texture2D(uN,u*.8+vec2(uT*.03,-uT*.11));
        u+=(n.rg-.5)*(.012+.05*low+uDis*.12)*vec2(1.,1.4); u.y-=uDis*.05*n.g;
        vec3 c0=texture2D(map,u).rgb; float l0=max(c0.r,max(c0.g,c0.b)); vec2 par=vec2(sin(uT*.9),cos(uT*.7))*.004+vec2(vZ*.012,0.); vec3 c=texture2D(map,u+par*(l0-.35)*2.).rgb; vec3 h=texture2D(map,u+par*4.).rgb;
        float l=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b)); vec2 wm=(vU-vec2(.832,.168))/.047; if(dot(wm,wm)<1.&&l-mn<.09*l+.02&&uKind!=0.*(1.-uStr)) c*=0.; l=max(c.r,max(c.g,c.b));
        float edgeBox=smoothstep(0.,.09,vU.x)*smoothstep(1.,.91,vU.x)*smoothstep(0.,.06,vU.y)*smoothstep(1.,.92,vU.y); /* mép tranh tan dần, không thấy khung giấy */
        float a=smoothstep(.012,uKind>2.5&&uKind<3.5?.1:.2,l)*edgeBox;
        float e1=length((vU-uEye.xy)*vec2(1.,.9)), e2=length((vU-uEye.zw)*vec2(1.,.9)), d=min(e1,e2);
        float q=uRev*1.75-d*1.15-n2.r*.55; float vis=smoothstep(0.,.05,q), ed=smoothstep(0.,.03,q)*(1.-smoothstep(.03,.17,q))*step(uRev,.995);
        float dq=n.r*.55+n2.g*.45+(uStr>.5?d*.5:(vU.y)*.45)-uDis*1.55; vis*=smoothstep(0.,.05,dq+.0001+(1.-step(.001,uDis))); ed+=(1.-smoothstep(.0,.14,dq))*step(.001,uDis);
        float st=pow(texture2D(uN,vec2(vU.x*2.2+n.r*.1,vU.y*.5-uT*.7)).r,3.)*low*smoothstep(.45,.1,abs(vU.x-.5));
        vec3 o=c*uGain*(1.+.5*smoothstep(.55,1.,l))+h*.12*uCol; 
        // Cùng một thế giới với con quay thép: độ sáng của nét vẽ coi như độ nổi, tính mặt nghiêng rồi rọi đèn, gờ nào quay về đèn thì loé như kim loại.
        { float e=.0065; float hx=dot(texture2D(map,u+vec2(e,0.)).rgb,vec3(.4)), hy=dot(texture2D(map,u+vec2(0.,e)).rgb,vec3(.4)), h1=dot(texture2D(map,u).rgb,vec3(.4)); vec3 N=normalize(vec3((h1-hx)*5.+vZ*.6,(h1-hy)*5.,.8)), Ld=normalize(vec3(.55*sin(uT*.9)-.25,.8,.55)); float df=max(0.,dot(N,Ld)), sp=pow(max(0.,dot(normalize(Ld+vec3(0.,0.,1.)),N)),26.); o*=.55+.75*df; o+=mix(uHot,vec3(1.),.35)*sp*1.15*smoothstep(.1,.5,l); o*=mix(1.,.62,smoothstep(.55,1.,vU.y)*.5); }
        o+=mix(uCol,uHot,.35)*ed*2.6*(a+.12)*step(.02,a+l0); o=mix(o,uHot*1.8*(.25+l),uFlash*.75);
        o+=uCol*st*1.4*a; float al=a*vis; vec3 r=o*al;
        float eg=exp(-pow(min(e1,e2)*95.,2.))*1.9+exp(-pow(min(e1,e2)*32.,2.))*.14; float ek=smoothstep(.0,.12,uRev)*pow(1.-min(1.,uDis*1.4),2.)*(1.3-uRev*.75); r+=mix(uHot,vec3(1.),.4)*eg*ek;
        gl_FragColor=vec4(r*uA,al*.8*uA); if(gl_FragColor.a+max(r.r,max(r.g,r.b))*uA<.003) discard; ${OUT} }` });
}
class Spirit {
  constructor(root, id, tex, strike) { this.id = id; this.m = new THREE.Mesh(SP_GEO, spiritMat(id, tex, strike)); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = strike ? 18 : 16; this.u = this.m.material.uniforms; root.add(this.m); this.size = ART[id].size; }
  show(o) { this.m.visible = true; const u = this.u; u.uDis.value = 0; u.uFlash.value = 0; u.uA.value = 1; u.uGrow.value = 1; u.uRev.value = 1; u.uRoll.value = 0; u.uMir.value = 1; u.uUp.value = 0.5; u.uWarp.value = 1; this.set(o); }
  set(o) { const u = this.u; for (const k in o) { if (k === 'p') u.uB.value.copy(o.p); else if (k === 'k') u.uS.value.set(this.size[0] * o.k, this.size[1] * o.k); else if (k === 'kx') u.uS.value.x *= o.kx; else if (k === 'ky') u.uS.value.y *= o.ky; else u['u' + k].value = o[k]; } }
  hide() { this.m.visible = false; }
}

// ───── Tấm phủ màn hình: dải mắt cắt chéo và ba vết vuốt xé màn hình
function screenMat() {
  return new THREE.ShaderMaterial({ ...PM, depthTest: false, uniforms: { map: { value: null }, uN: { value: noiseTexture() }, uMode: { value: 0 }, uK: { value: 0 }, uO: { value: 0 }, uT: { value: 0 }, uMir: { value: 1 }, uCol: { value: color('#fff') }, uHot: { value: color('#fff') } },
    vertexShader: 'varying vec2 vP; varying float vA; void main(){ vP=position.xy*2.; vA=projectionMatrix[1][1]/projectionMatrix[0][0]; gl_Position=vec4(position.xy*2.,0.,1.); }',
    fragmentShader: `uniform sampler2D map, uN; uniform float uMode, uK, uO, uT, uMir; uniform vec3 uCol, uHot; varying vec2 vP; varying float vA;
      void main(){ vec2 p=vec2(vP.x*vA*uMir,vP.y); vec3 c=vec3(0.); float a=0.;
        if(uMode<1.5){ float an=.2, cs=cos(an), sn=sin(an); vec2 q=vec2(p.x*cs+p.y*sn,-p.x*sn+p.y*cs); q.y-=.14; float hh=min(.40,.33+vA*.05)*uO, y=abs(q.y);
          float jag=(texture2D(uN,vec2(q.x*.35,.2+floor(uT*18.)*.13)).a-.5)*.012; float in_=step(y,hh+jag);
          float sc=max(2.*vA*1.02/1.7778,.80); float z=1.-uK*.1; vec2 uvv=vec2(.5+(q.x+(.10-uK*.14))/(sc*1.7778)*z*uMir,.52+q.y/sc*z); vec3 t=texture2D(map,clamp(uvv,0.,1.)).rgb;
          float sl=texture2D(uN,vec2(q.x*.10-uT*2.6,q.y*3.7)).a; float sl2=texture2D(uN,vec2(q.x*.05-uT*3.4,q.y*1.9+.4)).r;
          vec3 band=t*1.35+uHot*smoothstep(.80,.97,sl)*.5*smoothstep(.25,1.,y/max(hh,.01)); band+=uHot*exp(-pow((q.x-mix(-1.6,1.6,uK*1.2))*5.,2.))*.7; band=mix(band,uHot*2.5,1.-smoothstep(0.,.18,uK));
          float ln=smoothstep(.016,.004,abs(y-hh-.008))+.6*smoothstep(.008,.002,abs(y-hh-.034)); vec3 outc=uCol*(smoothstep(.72,.95,sl2)*.75+smoothstep(.84,.96,sl)*.6)*smoothstep(1.4,.35,y);
          c=mix(outc,band,in_)+uHot*ln*2.2*step(.02,uO); a=mix(.78*min(1.,uO*1.2),1.,in_)*step(.001,uO); c*=step(.001,uO); }
        else { for(int i=0;i<3;i++){ float f=float(i), k=clamp((uK-f*.075)/.085,0.,1.); if(k<=0.) continue; float an=1.02, cs=cos(an), sn=sin(an); vec2 q=vec2(p.x*cs+p.y*sn,-p.x*sn+p.y*cs); float S=min(1.,vA*1.35); q.x/=S; q.y=q.y/S-(1.-f)*.43; q.y+=q.x*q.x*.12;
            float s=q.x/1.25, w=.066*pow(max(0.,1.-s*s),.9)*(.65+.35*uO); float n=texture2D(uN,vec2(q.x*.55+f*.3,f*.37)).r-.5; float n5=texture2D(uN,vec2(q.x*1.6+f*.1,q.y*.8)).g-.5; float d=abs(q.y+n*.05)+n5*.022; float rv=step(1.-k*2.05,s)*step(abs(s),.995);
            float ins=smoothstep(w,w*.72,d)*rv, rim=smoothstep(w*1.8+.02,w,d)*rv*(1.-ins); vec3 cc=mix(uCol*1.5,vec3(2.4),smoothstep(w*.8,w*.1,d)); float fade=uO; c+=cc*ins*fade+uCol*rim*.9*fade; a=max(a,max(ins,rim*.75)*fade); } }
        if(a+c.r+c.g+c.b<.004) discard; gl_FragColor=vec4(c,a); ${OUT} }` });
}

// ───── Thân rồng 3D chạy theo đường cong
const NP = 40;
function dragonGeo() {
  const S = 150, Q = 9, pos = [], idx = []; for (let i = 0; i <= S; i++) for (let j = 0; j <= Q; j++) pos.push(i / S, j / Q * TAU, 0); for (let i = 0; i < S; i++) for (let j = 0; j < Q; j++) { const a = i * (Q + 1) + j, b = a + Q + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  for (const f of [1, 2]) { const o = pos.length / 3; for (let i = 0; i <= S; i++) pos.push(i / S, 0, f, i / S, 1, f); for (let i = 0; i < S; i++) { const a = o + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const GLOW_FS = `uniform vec3 uCol, uHot, uDeep; uniform float uT, uA, uDis; uniform sampler2D uN;`;
class Dragon {
  constructor(root) {
    this.pts = Array.from({ length: NP }, () => V()); const u = this.u = { uP: { value: this.pts }, uN: { value: noiseTexture() }, uT: { value: 0 }, uA: { value: 1 }, uDis: { value: 0 }, uCol: { value: color('#35b8ff') }, uHot: { value: color('#e6fbff') }, uDeep: { value: color('#0a2a9c') }, uR: { value: 0.54 } };
    this.body = new THREE.Mesh(dragonGeo(), new THREE.ShaderMaterial({ ...PM, depthWrite: true, side: THREE.DoubleSide, uniforms: u, vertexShader: `uniform vec3 uP[${NP}]; uniform float uT, uR; varying vec2 vU; varying float vF; varying vec3 vN, vV;
      vec3 at(float u){ float x=clamp(u,0.,1.)*${(NP - 1).toFixed(1)}; int i=int(floor(x)); float f=x-float(i); int a=max(i-1,0), b=i, c=min(i+1,${NP - 1}), d=min(i+2,${NP - 1}); vec3 A=uP[a],B=uP[b],C=uP[c],D=uP[d]; return .5*((2.*B)+(-A+C)*f+(2.*A-5.*B+4.*C-D)*f*f+(-A+3.*B-3.*C+D)*f*f*f); }
      void main(){ float u=position.x; vec3 p=at(u), T=normalize(at(u-.006)-at(u+.006)+vec3(1e-5)); vec3 s=normalize(cross(T,vec3(0.,1.,0.))+vec3(1e-4,0.,0.)), n=cross(s,T);
        float r=uR*(.72+.28*smoothstep(0.,.12,u))*pow(max(0.,1.-u),.55)*(1.+.05*sin(u*60.-uT*9.)); vF=position.z; vec3 N;
        if(vF<.5){ float a=position.y; N=n*cos(a)+s*sin(a); p+=N*r; vU=vec2(u,a/6.28319); }
        else { float h=position.y, sp=.55+.45*abs(sin(u*110.)); vec3 dir=vF<1.5?n:(-n*.3+s*.0); float l=(vF<1.5?1.05:.0)*r*sp+.1*step(vF,1.5); p+=dir*(r*.86+h*l)-T*h*r*1.5*step(vF,1.5)+s*sin(u*40.-uT*8.)*h*.12; N=s; vU=vec2(u,h); if(vF>1.5) p=vec3(0.,-50.,0.); }
        vN=normalize(N); vV=cameraPosition-p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `${GLOW_FS} varying vec2 vU; varying float vF; varying vec3 vN, vV; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))); vec3 c; float a=1.;
        float n=texture2D(uN,vec2(vU.x*3.-uT*.5,vU.y)).r; if(vF<.5){ vec2 g=vec2(vU.x*74.,vU.y*9.); g.x+=.5*mod(floor(g.y),2.); vec2 q=fract(g)-vec2(.15,.5); float d=length(q*vec2(1.,1.15)); float sc=smoothstep(.09,.0,abs(d-.52)); float bl=smoothstep(.62,.9,abs(vU.y-.5)*2.); bl=0.;
          c=uDeep*.55+uCol*(.28+.5*n)*smoothstep(.55,.1,d)*.9+uCol*sc*1.5+uHot*pow(f,4.)*.75+uCol*f*.5; float bt=smoothstep(.86,.95,texture2D(uN,vec2(vU.x*5.-uT*1.7,vU.y*1.3+floor(uT*16.)*.17)).a); c+=uHot*bt*2.2; c*=.55+.6*smoothstep(-.7,.6,vN.y); }
        else { c=mix(uCol*.9,uHot*1.1,vU.y*vU.y); a=(1.-vU.y)*(.35+.9*n); }
        float er=smoothstep(uDis*1.3-.1,uDis*1.3+.02,n*.6+(1.-vU.x)*.5+.02+(1.-step(.001,uDis))); a*=er*uA; c+=uHot*(1.-smoothstep(uDis*1.3,uDis*1.3+.14,n*.6+(1.-vU.x)*.5))*step(.001,uDis)*2.; if(a<.02) discard; gl_FragColor=vec4(c*a,a*.92); ${OUT} }` }));
    // đầu rồng: khối thuôn ghép lại, hướng mặt về +X
    const S = [], add = (g, k) => { g = g.index ? g.toNonIndexed() : g; for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n); g.setAttribute('aK', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1)); S.push(g); }, sph = (x, y, z, a, b, c) => new THREE.SphereGeometry(1, 14, 10).scale(a, b, c).translate(x, y, z);
    add(sph(0.1, 0.08, 0, 0.85, 0.58, 0.62), 0); add(sph(0.95, 0.12, 0, 0.8, 0.3, 0.36), 0); add(sph(1.6, 0.2, 0, 0.24, 0.2, 0.34), 0); for (let i = 0; i < 6; i++) add(horn([[0.75 - i * 0.26, 0.42 + Math.min(i, 3) * 0.07, 0], [0.55 - i * 0.3, 0.72 + i * 0.05, 0], [0.1 - i * 0.36, 0.9 + (i % 2) * 0.12 + i * 0.03, 0]], (t) => 0.1 * (1 - t) + 0.01, (t) => 0.13 * (1 - t) + 0.01, 6, 5), 1); add(horn([[0.1, -0.35, 0], [0.8, -0.62, 0], [1.55, -0.62, 0]], (t) => 0.4 * (1 - t * 0.55), (t) => 0.15 * (1 - t * 0.4)), 0);
    for (const s of [-1, 1]) {
      add(horn([[0.0, 0.5, 0.28 * s], [-0.6, 1.05, 0.5 * s], [-1.5, 1.35, 0.72 * s], [-2.2, 1.9, 0.8 * s]], (t) => 0.13 * (1 - t) + 0.01, (t) => 0.13 * (1 - t) + 0.01), 1); add(horn([[-0.75, 1.1, 0.52 * s], [-0.9, 1.6, 0.62 * s], [-0.8, 2.0, 0.66 * s]], (t) => 0.08 * (1 - t) + 0.01, (t) => 0.08 * (1 - t) + 0.01, 8, 6), 1);
      add(sph(0.62, 0.36, 0.38 * s, 0.17, 0.09, 0.08), 3); add(horn([[0.35, 0.48, 0.36 * s], [0.8, 0.56, 0.42 * s]], (t) => 0.1 * (1 - t) + 0.02, (t) => 0.09 * (1 - t) + 0.02, 6, 6), 1);
      add(horn([[1.6, 0.12, 0.3 * s], [1.9, 0.5, 1.0 * s], [0.9, 0.9, 1.7 * s], [-0.6, 0.6, 2.0 * s], [-1.8, 0.9, 1.7 * s]], () => 0.035, () => 0.035, 20, 5), 2); for (let i = 0; i < 6; i++) { const y = 0.5 - i * 0.22; add(horn([[-0.3, y, 0.5 * s], [-1.0, y + 0.25, (0.95 + 0.1 * (i % 2)) * s], [-1.9 - 0.25 * (i % 3), y + 0.3, 0.8 * s]], (t) => 0.13 * (1 - t) + 0.005, (t) => 0.05 * (1 - t) + 0.005, 8, 5), 2); }
      for (let i = 0; i < 4; i++) add(new THREE.ConeGeometry(0.055, 0.24, 5).rotateX(Math.PI).translate(0.9 + i * 0.22, -0.16, 0.24 * s), 3);
    }
    this.head = new THREE.Mesh(mergeGeometries(S, false), new THREE.ShaderMaterial({ ...PM, depthWrite: true, uniforms: u, side: THREE.DoubleSide, vertexShader: 'attribute float aK; varying float vK; varying vec3 vN, vV, vL; void main(){ vK=aK; vL=position; vec4 p=modelMatrix*vec4(position,1.); vN=mat3(modelMatrix)*normal; vV=cameraPosition-p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `${GLOW_FS} varying float vK; varying vec3 vN, vV, vL; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))); float n=texture2D(uN,vL.xy*.35+uT*.1).r; float sl=1.-smoothstep(.02,.1,texture2D(uN,vL.xz*vec2(.42,.55)+.17).b); vec3 c=uDeep*.7+uCol*(.12+.3*n)+uHot*sl*.55*step(vK,.5)+uCol*f*1.0+uHot*pow(f,2.6)*1.5; if(vK>.5) c=mix(uCol*.8,uHot,.45+.4*f)*1.3; if(vK>1.5) c=uCol*1.2+uHot*f*.9; if(vK>2.5) c=vec3(1.)*3.; float a=uA*(1.-smoothstep(.3,.75,uDis)); if(a<.02) discard; gl_FragColor=vec4(c*a,a*.95); ${OUT} }` }));
    for (const m of [this.body, this.head]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 14; root.add(m); } this.path = []; this.len = 0.5;
  }
  show() { this.body.visible = this.head.visible = true; this.u.uA.value = 1; this.u.uDis.value = 0; } hide() { this.body.visible = this.head.visible = false; }
  /** Vị trí tại thời điểm x trên chuỗi mốc [{t, p}], nội suy Catmull-Rom. */
  at(x, out) { const K = this.path; let i = 0; while (i < K.length - 2 && x > K[i + 1].t) i++; const b = K[i], c = K[i + 1], a = K[Math.max(0, i - 1)], d = K[Math.min(K.length - 1, i + 2)], f = cl((x - b.t) / (c.t - b.t || 1)), f2 = f * f, f3 = f2 * f; for (const q of ['x', 'y', 'z']) out[q] = 0.5 * (2 * b.p[q] + (c.p[q] - a.p[q]) * f + (2 * a.p[q] - 5 * b.p[q] + 4 * c.p[q] - d.p[q]) * f2 + (3 * b.p[q] - a.p[q] - 3 * c.p[q] + d.p[q]) * f3); return out; }
  pose(x, time) {
    this.u.uT.value = time; for (let i = 0; i < NP; i++) { this.at(x - i / (NP - 1) * this.len, this.pts[i]); const w = i / NP * 0.35; this.pts[i].y = Math.max(floorY(this.pts[i].x, this.pts[i].z) + 0.55, this.pts[i].y + Math.sin(i * 0.8 - time * 12) * w); }
    A.subVectors(this.pts[0], this.pts[2]); if (A.lengthSq() < 1e-6) A.set(1, 0, 0); A.normalize(); B.crossVectors(A, UP).normalize(); C0.crossVectors(B, A); M4.makeBasis(A, C0, B); this.head.quaternion.setFromRotationMatrix(M4); this.head.position.copy(this.pts[0]).addScaledVector(A, 0.35); this.head.scale.setScalar(0.95);
  }
}

// ───── Núi đá mang vân mai rùa + phiến đá dựng quanh hố va chạm
function rockMat() {
  return new THREE.ShaderMaterial({ ...PM, depthWrite: true, uniforms: { uN: { value: noiseTexture() }, uHeat: { value: 1 }, uDis: { value: 0 }, uT: { value: 0 } }, vertexShader: 'varying vec3 vL, vN, vV; void main(){ vL=position; vec4 p=vec4(position,1.); vec3 n=normal;\n#ifdef USE_INSTANCING\n p=instanceMatrix*p; n=mat3(instanceMatrix)*n; vL+=instanceMatrix[3].xyz*.7;\n#endif\n p=modelMatrix*p; vN=normalize(mat3(modelMatrix)*n); vV=cameraPosition-p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
    fragmentShader: `varying vec3 vL, vN, vV; uniform sampler2D uN; uniform float uHeat, uDis, uT; void main(){ vec2 u=vec2(atan(vL.z,vL.x)*.32,vL.y*.16); float n=texture2D(uN,u*2.3).r, n2=texture2D(uN,u*5.).a; float v=min(texture2D(uN,u*.55).b,texture2D(uN,vL.xz*.09+.3).b+.05);
        float df=max(0.,dot(vN,normalize(vec3(-.5,.75,.4)))), rim=pow(1.-abs(dot(vN,normalize(vV))),3.); vec3 c=mix(vec3(.035,.042,.035),vec3(.20,.18,.13),n)*(.20+1.25*df*df)*(.6+.7*n2); c+=vec3(.2,.8,.45)*rim*.45;
        float cr=1.-smoothstep(.0,.07,v); vec3 lava=mix(vec3(1.,.34,.05),vec3(1.,.85,.45),smoothstep(.05,.0,v)); c+=lava*cr*(1.1+2.2*uHeat)*(.7+.3*sin(uT*7.+vL.y)); c+=vec3(1.,.5,.12)*uHeat*smoothstep(.6,-2.6,vL.y)*(.35+.9*n)*.9;
        float a=smoothstep(uDis*1.15-.1,uDis*1.15,n*.7+n2*.3+(1.-step(.001,uDis))); c+=vec3(1.,.7,.25)*(1.-smoothstep(uDis*1.15,uDis*1.15+.12,n*.7+n2*.3))*step(.001,uDis)*2.; if(a<.05) discard; gl_FragColor=vec4(c*a,a); ${OUT} }` });
}
class Mountain {
  constructor(root) {
    const g = mergeVertices(new THREE.IcosahedronGeometry(1, 11)), p = g.attributes.position; for (let i = 0; i < p.count; i++) { A.fromBufferAttribute(p, i); const an = Math.atan2(A.z, A.x), ri = 1 + 0.17 * Math.sin(an * 5 + A.y * 3) + 0.12 * Math.sin(an * 9 - A.y * 7) + 0.07 * Math.sin(A.y * 17 + an * 3) + 0.05 * Math.sin(an * 23 + A.y * 11) - 0.05 * Math.abs(Math.sin(an * 3.5 + A.y * 2)), y = A.y; const w = y > 0 ? (1 - y) ** 0.85 * 1.0 + 0.05 : Math.sqrt(1 - y * y) * 0.98; const r = Math.hypot(A.x, A.z) || 1; p.setXYZ(i, A.x / r * w * ri * 2.7, y > 0 ? y * 4.6 * (0.94 + 0.12 * Math.sin(an * 4)) : y * 1.8 * ri, A.z / r * w * ri * 2.7); }
    g.deleteAttribute('uv'); g.computeVertexNormals(); this.mat = rockMat(); this.m = new THREE.Mesh(g, this.mat); this.N = 22;
    const s = new THREE.BoxGeometry(1, 1, 1, 2, 3, 1).toNonIndexed(), q = s.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), h = Math.sin(x * 12.7 + y * 7.1 + z * 5.3) * 0.13; q.setXYZ(i, (x + h) * (1 - (y + 0.5) * 0.45), y + 0.5, z * 0.42 + h * 0.3); } s.deleteAttribute('uv'); s.computeVertexNormals();
    this.slabMat = rockMat(); this.slabs = new THREE.InstancedMesh(s, this.slabMat, this.N); this.S = Array.from({ length: this.N }, (_, i) => ({ a: i / this.N * TAU * 2 + (i % 3) * 0.13, r: i < 9 ? 2.5 + (i % 3) * 0.3 : 3.7 + (i % 4) * 0.42, w: 0.9 + (i * 7 % 5) * 0.16, h: (i < 9 ? 1.7 : 1.1) + (i * 3 % 4) * 0.32, d: i < 9 ? 0 : 0.07, tl: 0.5 + (i * 5 % 4) * 0.08 }));
    for (const m of [this.m, this.slabs]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 6; root.add(m); }
  }
  hide() { this.m.visible = this.slabs.visible = false; }
  pose(c, t) { // phiến đá bật dựng, nghiêng ra ngoài, rồi lún lại
    this.slabs.visible = t >= 0 && t < 1.7; if (!this.slabs.visible) return; this.slabMat.uniforms.uHeat.value = Math.max(0, 1 - t * 1.1);
    this.S.forEach((s, i) => { const k = E.back(cl((t - s.d) / 0.16)) * (1 - sm(1.15, 1.65, t)), x = c.x + Math.cos(s.a) * s.r, z = c.z + Math.sin(s.a) * s.r, rr = Math.hypot(x, z), q = rr > 6.7 ? 6.7 / rr : 1; A.set(x * q, 0, z * q); A.y = floorY(A.x, A.z) - 0.15; QT.setFromAxisAngle(UP, -s.a + Math.PI / 2); B.set(1, 0, 0); QT.multiply(new THREE.Quaternion().setFromAxisAngle(B, s.tl)); M4.compose(A, QT, C0.set(s.w, Math.max(0.001, s.h * k), s.w)); this.slabs.setMatrixAt(i, M4); }); this.slabs.instanceMatrix.needsUpdate = true;
  }
}

// ───── Chín đuôi hồ ly
class Tails {
  constructor(root) {
    const S = 22, pos = [], idx = []; for (let n = 0; n < 9; n++) { const o = pos.length / 3; for (let i = 0; i <= S; i++) pos.push(n, i / S, -1, n, i / S, 1); for (let i = 0; i < S; i++) { const a = o + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.u = { uN: { value: noiseTexture() }, uB: { value: V() }, uF: { value: V() }, uT: { value: 0 }, uL: { value: 0 }, uA: { value: 1 }, uLash: { value: new THREE.Vector4(-1, 0, 0, 0) }, uCol: { value: color('#a03cff') }, uHot: { value: color('#ffb0ff') } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PM, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `uniform vec3 uB, uF; uniform float uT, uL; uniform vec4 uLash; varying vec3 vU;
      vec3 crv(float n,float u,vec3 rt,vec3 up){ float a=(n-4.)*.37, s=sin(uT*2.3+n*1.7); float an=1.5708-a+s*.1*u+sin(uT*3.1+n-u*3.)*.16*u; float l=uL*(1.-.05*abs(n-4.))*u; vec3 p=uB+rt*cos(an)*l+up*(sin(an)*l+.1)+rt*sin(u*3.1416)*a*.55*uL*.3; p.y+=.25*sin(u*5.-uT*3.+n)*u;
        float k=abs(n-uLash.x)<1.6?uLash.y*(1.-.3*abs(n-uLash.x)):0.; vec3 q=mix(uB+vec3(0.,.6,0.),uF+vec3(0.,.3,0.),u*1.06); q.y+=sin(u*3.1416)*(1.6+.5*(n-uLash.x)); q+=rt*(n-uLash.x)*.7*sin(u*3.1416); return mix(p,q,k); }
      void main(){ float n=position.x,u=position.y; vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), cu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]), up=normalize(mix(vec3(0.,1.,0.),cu,.55)); vec3 p=crv(n,u,rt,up), T=normalize(crv(n,u+.03,rt,up)-crv(n,u-.03,rt,up)); vec3 s=normalize(cross(T,cameraPosition-p)); float w=uL*.118*pow(sin(3.1416*pow(u,.62)*.97+.03),.75)*(1.-.15*step(.96,u)); vU=vec3(u,position.z,n); gl_Position=projectionMatrix*viewMatrix*vec4(p+s*position.z*w-normalize(cameraPosition-p)*0.*u,1.); }`,
      fragmentShader: `varying vec3 vU; uniform sampler2D uN; uniform float uT, uA; uniform vec3 uCol, uHot; void main(){ float u=vU.x, v=abs(vU.y); float n=texture2D(uN,vec2(u*.9-uT*.45+vU.z*.13,vU.y*.32+vU.z*.21)).r; float ed=1.-v-n*.55*smoothstep(.1,.7,u); if(ed<0.) discard; float a=smoothstep(0.,.1,ed); float hair=texture2D(uN,vec2(u*.35-uT*.12,vU.y*1.9+vU.z*.37)).a;
        float sh=smoothstep(.0,.55,ed)*.75+.25*hair; vec3 c=mix(vec3(.05,.0,.14),uCol*.62,smoothstep(.15,.8,u+hair*.35-.15)*(.35+.65*sh)); c=mix(c,uHot*1.3,smoothstep(.68,1.,u+n*.22)); c+=mix(uCol,uHot,u)*(1.-smoothstep(0.,.14,ed))*1.5+uHot*smoothstep(.66,.9,hair)*.5*u; c*=1.-.6*smoothstep(.5,.0,vU.y+.6)*(1.-u); a*=uA*smoothstep(0.,.07,u); gl_FragColor=vec4(c*a,a*.9); ${OUT} }` }));
    this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 9; root.add(this.m);
  }
}

// ───── Ba phân thân: chép hình con quay thật, tô một chất ma mị, một lượt vẽ
class Clones {
  constructor(root, lite) { this.root = root; this.lite = lite; this.m = null; this.S = [0, 1, 2].map(() => ({ p: V(), dash: -9 })); }
  build(top) {
    if (this.m) return; const L = [], src = top?.model?.spinGroup || top?.group; let n = 0;
    if (src) { src.updateWorldMatrix(true, true); const inv = M4.copy(src.matrixWorld).invert().clone(); src.traverse((o) => { if (!o.isMesh || !o.visible || o.name === 'blur' || !o.geometry.attributes.normal) return; let q = o.parent, ok = true; while (q && q !== src) { if (!q.visible) ok = false; q = q.parent; } if (!ok) return; const s = o.geometry, ix = s.index, c = ix ? ix.count : s.attributes.position.count, g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) { const a = s.attributes[k], d = new Float32Array(c * 3); for (let i = 0; i < c; i++) { const j = ix ? ix.getX(i) : i; d[i * 3] = a.getX(j); d[i * 3 + 1] = a.getY(j); d[i * 3 + 2] = a.getZ(j); } g.setAttribute(k, new THREE.BufferAttribute(d, 3)); } g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); L.push(g); }); }
    void n; // gộp đỉnh theo ô lưới: giữ trọn dáng con quay mà bỏ hết tam giác nhỏ hơn ô
    { const c = this.lite ? 0.11 : 0.06, has = new Set(), P = [], N = []; for (const g of L) { const a = g.attributes.position.array, b = g.attributes.normal.array; for (let i = 0; i < a.length; i += 9) { const q = []; for (let j = 0; j < 9; j++) q.push(Math.round(a[i + j] / c)); const k = [q.slice(0, 3).join(), q.slice(3, 6).join(), q.slice(6).join()]; if (k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue; const h = [...k].sort().join('|'); if (has.has(h)) continue; has.add(h); for (let j = 0; j < 9; j++) { P.push(q[j] * c); N.push(b[i + j]); } } } L.length = 0; if (P.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); L.push(g); } this.tris = P.length / 9; }
    let geo = L[0] || null; if (!geo) { geo = new THREE.CylinderGeometry(1, 0.7, 0.24, 6).toNonIndexed(); geo.deleteAttribute('uv'); }
    this.u = { uT: { value: 0 }, uA: { value: 1 }, uN: { value: noiseTexture() } };
    this.m = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ ...PM, depthWrite: true, uniforms: this.u, vertexShader: 'varying vec3 vN, vV, vL; void main(){ vL=position; vec4 p=instanceMatrix*vec4(position,1.); vN=normalize(mat3(instanceMatrix)*normal); vV=cameraPosition-p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 vN, vV, vL; uniform float uT, uA; uniform sampler2D uN; void main(){ float ig=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))); if(ig>uA*1.12) discard; float f=1.-abs(dot(normalize(vN),normalize(vV))); float n=texture2D(uN,vL.xz*.4+uT*.3).r; float df=max(0.,dot(normalize(vN),normalize(vec3(-.4,.8,.4)))); float rr=length(vL.xz); vec3 c=vec3(.10,.02,.26)*(.25+df*df*3.2)+vec3(.55,.18,1.)*(pow(f,3.)*.8+.3*smoothstep(.55,.8,n))+vec3(1.,.75,1.)*pow(df,18.)*1.6+vec3(1.,.45,1.)*smoothstep(.42,.1,rr)*.9; c*=.55+.6*smoothstep(-.35,.15,vL.y); gl_FragColor=vec4(c,1.); ${OUT} }` }), 3);
    this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 2; this.root.add(this.m);
  }
}

// ───── Hào quang theo Nộ: viền thân (50 %), hai nét gió xoắn mảnh (80 %), cột mờ (100 %), một lượt vẽ mỗi bên
function auraGeo() {
  const pos = [], uv = [], idx = [], grid = (nx, ny, f) => { const o = pos.length / 3; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { pos.push(...f(i / nx, j / ny)); uv.push(i / nx, j / ny); } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = o + j * (nx + 1) + i, b = a + nx + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } };
  // x: góc hoặc u, y: v, z: lớp
  for (const l of [0, 1, 2, 3, 4]) grid(l === 1 || l === 2 ? 48 : 40, l === 1 || l === 2 ? 1 : 5, (x, y) => [x, y, l]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const EL = { lua: 0, set: 1, gio: 2, dat: 3, am: 4, thep: 5 };
class Aura {
  constructor(root, el) {
    const e = ELEMENTS[el] || ELEMENTS.thep; this.u = { uN: { value: noiseTexture() }, uP: { value: V() }, uT: { value: 0 }, uE: { value: 0 }, uK: { value: EL[el] ?? 5 }, uCol: { value: color(e.color) }, uHot: { value: color(e.hot) }, uBoost: { value: 0 } };
    this.m = new THREE.Mesh(auraGeo(), new THREE.ShaderMaterial({ ...PM, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `uniform vec3 uP; uniform float uT, uE, uK, uBoost; varying vec3 vU; varying float vA; ${BOWL}
      void main(){ float l=position.z, a=position.x*6.28319, y=position.y; vec3 p; float g=1.; float dir=uK>3.5&&uK<4.5?-1.:1.;
        if(l<.5){ float r=mix(1.02,1.32+.3*uBoost,y); p=uP+vec3(cos(a)*r,-.72+y*(1.1+uBoost*1.2),sin(a)*r); vA=smoothstep(.3,.55,uE)*.6; }
        else if(l<2.5){ float u=position.x, s=l>1.5?3.1416:0.; float an=dir*(u*9.4-uT*5.)+s, r=mix(1.75,1.15,u)+.12*sin(u*9.+uT*3.); p=uP+vec3(cos(an)*r,-.7+u*(2.6+uBoost*2.5)+(y-.5)*(.08+.05*uBoost)*sin(3.1416*u),sin(an)*r); vA=smoothstep(.76,.84,uE)*sin(3.1416*u); }
        else if(l<3.5){ float r=mix(1.05,1.7,y); p=uP+vec3(cos(a)*r,-.7+y*(4.6+uBoost*4.),sin(a)*r); vA=smoothstep(.985,1.,uE)*(1.-y)*(1.-y)*.45; }
        else { float r=.9+y*2.1; p=uP+vec3(cos(a)*r,0.,sin(a)*r); p.y=bowlY(min(length(p.xz)/${W.toFixed(1)},1.04))*${W.toFixed(1)}+.07; vA=0.; }
        vU=vec3(position.x,y,l); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec3 vU; varying float vA; uniform sampler2D uN; uniform float uT, uK, uBoost; uniform vec3 uCol, uHot;
        float pat(vec2 q){ float t=uT, res=0.; if(uK<.5){ float n=texture2D(uN,vec2(q.x*2.,q.y*.42-t*.75)).r; res=smoothstep(q.y*.5+.38,q.y*.5+.62,n)*1.15; } else
          if(uK<1.5){ float s=floor(t*15.); float o=texture2D(uN,vec2(q.y*.6+s*.13,s*.37)).a*.1+texture2D(uN,vec2(q.y*.2,s*.21)).r*.16; float d=abs(fract(q.x*5.+o*5.)-.5); res=smoothstep(.075,.0,d)*1.8*step(.35,texture2D(uN,vec2(floor(q.x*5.+o*5.)*.21,s*.17)).a); } else
          if(uK<2.5){ res=smoothstep(.72,1.,sin((q.x*4.+q.y*1.1-t*.9)*6.28319))*1.1; } else
          if(uK<3.5){ float v=texture2D(uN,vec2(q.x*2.,q.y*.5-t*.05)).b, n=texture2D(uN,vec2(q.x*2.,q.y*.6-t*.16)).r; res=(smoothstep(.09,.01,v)*.9+smoothstep(.5,.85,n)*.4)*(1.-q.y*.7); } else
          if(uK<4.5){ float n=texture2D(uN,vec2(q.x*2.+q.y*.5,q.y*.35+t*.55)).r; res=smoothstep(.52,.82,n)*1.2; } else
          res=smoothstep(.8,1.,sin(q.y*20.-t*8.)); return res; }
        void main(){ if(vA<.004) discard; float l=vU.z, p; vec2 q=vU.xy; if(l<.5) p=pat(q)*(1.-q.y)*1.1; else if(l<2.5){ float v=abs(q.y-.5)*2.; float n=texture2D(uN,vec2(q.x*1.6-uT*.9,q.y*.3+l*.3)).r; p=(1.-v*v)*(uK<1.5&&uK>.5?1.:smoothstep(.3,.7,n+.25*(1.-v)))*1.1; } else if(l<3.5) p=pat(q*vec2(1.,.8))*.9+.10; else p=(uK>.5&&uK<1.5?smoothstep(.14,.0,texture2D(uN,vec2(q.x*2.+floor(uT*12.)*.31,q.y*.28)).b)*1.2:pat(vec2(q.x,q.y)))*1.3+.12*(1.-q.y);
          float a=clamp(p*vA,0.,1.); vec3 c=mix(uCol,uHot,smoothstep(.55,1.15,p)*.75)*(1.1-uBoost*.35); gl_FragColor=vec4(c*a*(1.-uBoost*.25),a*.28); if(a<.004) discard; ${OUT} }` }));
    this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 7; root.add(this.m); this.e = 0; this.boost = 0;
  }
}

const LOST = { 'chu-tuoc': 1.7, 'thanh-long': 2.3, 'bach-ho': 1.1, 'huyen-vu': 1.9 }; // quá chừng này giây kể từ lúc ra đòn mà chưa có cú trúng
export class BeastFx {
  constructor(fx, specs) {
    this.fx = fx; const L = specs?.sides || specs || []; this.view = specs?.view || null; this.sides = [0, 1].map((i) => { const c = L[i]?.core || 'thep', id = ART[c] ? c : null; return { id, core: c, el: L[i]?.el?.el || L[i]?.el || BEASTS[c]?.el || 'thep', uses: 0 }; });
    this.root = new THREE.Group(); this.root.name = 'beasts'; fx.root.add(this.root); this.ults = [null, null]; this.hold = 0; this.energy = null; this.pend = []; this.emitT = 0;
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), screenMat()); this.screen.frustumCulled = false; this.screen.visible = false; this.screen.renderOrder = 60; this.root.add(this.screen);
    // Giữ sim trong lúc giới thiệu mà không đụng battle.js.
    const clk = fx.clock?.bind(fx); this._unclock = () => { delete fx.clock; }; if (clk) fx.clock = (dt, out) => { clk(dt, out); if (this.hold > 0) { this.hold -= dt; out.sim = 0; out.fx = dt; } return out; };
  }
  async load() {
    await Promise.all(this.sides.map(async (s) => {
      s.aura = new Aura(this.root, s.el); if (!s.id) return; const a = ART[s.id];
      if (has3d(s.id)) try { const lite = !!this.view?.lite; s.b3 = await makeBeast(s.id, { lite, rig: this.view?.arena?.rig }); this.root.add(s.b3.group); s.cut = await loadTex(`cutin-${s.id}`); if (s.id === 'huyen-vu' && !s.b3.def.soul) s.mount = new Mountain(this.root); if (s.id === 'cuu-vi-ho') s.clones = new Clones(this.root, lite); return; } catch (e) { console.warn('thân thép lỗi, dùng tranh', s.id, e); s.b3?.dispose(); s.b3 = null; }
      const [r, k, c] = await Promise.all([loadTex(`beast-${s.id}-rise`, () => lineArt(s.id, a.eyes)), loadTex(`beast-${s.id}-strike`, () => lineArt(s.id, a.sEyes)), loadTex(`cutin-${s.id}`)]); s.cut = c; s.rise = new Spirit(this.root, s.id, r, false); s.strike = new Spirit(this.root, s.id, k, true);
      if (s.id === 'thanh-long') s.dragon = new Dragon(this.root); if (s.id === 'huyen-vu') s.mount = new Mountain(this.root); if (s.id === 'cuu-vi-ho') { s.tails = new Tails(this.root); s.clones = new Clones(this.root, !!this.view?.lite); }
    }));
    kit(this.fx);
  }
  /** Vẽ một lần mọi thứ sau màn hình chờ để không khựng ở chiêu đầu tiên. */
  prewarm(render) {
    this.sides.forEach((s, i) => s.b3?.blink?.warm?.(this.fx.top(1 - i))); const r = this.view?.r, up = (t) => t && r?.initTexture?.(t); for (const s of this.sides) { up(s.cut); up(s.rise?.u.map.value); up(s.strike?.u.map.value); }
    const on = []; this.root.traverse((m) => { if (m.isMesh && !m.visible) { m.visible = true; on.push(m); } }); for (const s of this.sides) if (s.clones) { s.clones.build(this.fx.top(this.sides.indexOf(s))); s.clones.m.visible = true; on.push(s.clones.m); } if (this.screen.material.uniforms.map.value === null) this.screen.material.uniforms.map.value = this.sides.find((s) => s.cut)?.cut || null; render?.(); for (const m of on) m.visible = false; for (const s of this.sides) s.b3?.blink?.warm?.(null);
  }
  introTime(e, again) { const s = this.sides[e.side]; const base = !s?.id ? 0.45 : again || s.uses > 0 ? 0.9 : 2.2, sp = this.fx.speed || 1; return (this.fx.reduce && base > 1 ? 1.4 : sp >= 4 ? Math.min(base, 0.5) : base) ; }
  _cue(n, side, id) { this.fx.onCue?.(n, { side, id }); }
  _cam(o) { this.fx.cam({ shot: 'low', ease: 0.25, ...o }); }
  /** Khoảng cách máy để thấy trọn nửa bề ngang w và nửa bề cao h quanh điểm nhìn. */
  get cam() { return this.view?.cam3 || this.fx.post?.camera || this.fx.camera; }
  /** s: bên đang tung chiêu; thân thép đo theo khung hình thật, tranh giữ cỡ cũ. */
  _d(w, h, s) { const b = s?.b3, c = b ? this.cam : this.fx.camera, t = Math.tan((b && c ? c.fov / 2 : 20) * Math.PI / 180); return Math.max(w / (t * (c?.aspect || 0.5)), h / t); }
  on(e) {
    const f = this['on_' + e.k]; if (!f) return false; if (this.hold > 0.02 && (e.k === 'meteor' || e.k === 'clones' || e.k === 'wallbreak')) { this.pend.push(e); return true; } /* cùng nhịp sim với `ult`: đợi hết màn giới thiệu */ const s = this.sides[e.side]; return !!f.call(this, e, s);
  }
  on_ult(e, s) {
    // Hai bên cùng tung chiêu: con thứ hai trồi lên bản ngắn ngay sau con thứ nhất, rồi cả hai cùng lao.
    const busy = this.hold > 0.05 ? this.hold : 0, T = busy ? 0.9 : this.introTime(e), first = T > 1.2; s.uses++; const U = this.ults[e.side] = { side: e.side, s, t0: this.fx.time + busy, T, first, phase: 0, th: 0 }; this.hold = busy + T;
    const go = () => { if (this.ults[e.side] !== U) return; U.t0 = this.fx.time; if (s.id) this._intro(U); else this._steel(U); }; if (busy) this.fx.after(busy, go); else go(); return true;
  }
  // ───────────── MÀN GIỚI THIỆU
  _intro(U) {
    const { fx } = this, { s, side, T, first } = U, a = ART[s.id], p = fx.topPos(side).clone(), tip = V(p.x, floorY(p.x, p.z) + 0.25, p.z), k = kit(fx); U.rise = first ? 0.98 : 0.12; U.roar = first ? (s.b3?.def.roar ?? 1.62) : 0.5;
    fx.dim(first ? 0.86 : 0.7, T + 0.25); if (first) fx.flash('black', a.col, { p: tip, sec: 0.07 });
    const soul = s.b3?.def.soul && !s.b3.bad, c0 = { yaw: null }; this._cam({ side, dur: T + 0.05, ease: first ? 0.3 : 0.2, free: (g) => { if (s.b3?.def.shot && !s.b3.bad) return s.b3.def.shot(s.b3, this, U, g); if (c0.yaw === null) c0.yaw = g.yaw; const u = cl((fx.time - U.t0) / T), z = first ? s.b3?.def.low ? sm(0.3, 0.5, u) : sm(0.4, 0.62, u) : 1; g.lx = p.x * 0.9; g.lz = p.z * 0.9; g.ly = mix(p.y + 0.3, p.y + (s.b3 ? s.b3.def.rise?.[1] ?? 3.5 : 3.1), z); g.yaw = c0.yaw + 0.22 * (1 - u) * (p.x > 0 ? -1 : 1); g.pitch = mix(0.3, s.b3?.def.low ?? 0.27, z); g.dist = s.b3 ? mix(this._d(2.4, 2.6, s), this._d(4.6, s.b3.def.rise?.[0] ?? 5.3, s), z) : mix(this._d(1.9, 2.2), this._d(3.7, 5.6), z); if (s.b3?.def.low) { const f = fx.foePos(side), n = z * Math.max(0, (f.x - p.x) * Math.sin(g.yaw) + (f.z - p.z) * Math.cos(g.yaw)); g.ly -= 0.24 * n; g.dist += 0.45 * n; g.pitch += 0.012 * n; const m = z * cl((Math.max(p.x * Math.sin(g.yaw) + p.z * Math.cos(g.yaw), f.x * Math.sin(g.yaw) + f.z * Math.cos(g.yaw)) + 0.5) / 4); g.pitch += 0.13 * m; g.ly -= 0.7 * m; } /* địch đứng gần máy hơn: lùi và hạ cho nó còn trong khung */ } });
    const at = (t, fn) => fx.after(t, fn); this.ults[side] === U;
    at(first ? 0.1 : 0.01, () => { if (!soul) fx.cross?.(tip, { size: first ? 11 : 7, color: a.hot, life: 0.32, rot: 0.24, width: 0.16 }); fx.ring(tip, { r0: 0.5, r1: 3.4, color: a.col, life: 0.4, broken: 0.6, width: 0.4 }); k.f('ringB', { p: tip, s: 5, s0: 0.3, c: a.col, h: 2, life: 0.55 }); fx.light(tip, { color: a.col, r: 6, k: 2, life: 0.5 }); });
    if (first) { at(0.34, () => { this._cutin(s, 0.66, side); }); }
    at(U.rise + (first ? 0.22 : 0.04), () => this._cue('ult-name', side, s.id));
    at(U.rise, () => { if (s.b3) { U.phase = 1; return; } s.rise.show({ p: tip, k: 0.8, Rev: 0, Grow: 0.35, Mir: this._mir(s, side), Up: 0.35 }); U.phase = 1; });
    at(U.roar, () => {
      if (this.ults[side] !== U) return; this._cue('ult-roar', side, s.id); const h = V(p.x, p.y + 4.6, p.z); fx.shake(first ? 0.24 : 0.14, 0.45); fx.wave(tip, { k: 1.7, r: 9 }); fx.radial(first ? 0.5 : 0.3, 0.4, h); U.pulse = fx.time;
      if (!soul) for (let i = 0; i < (first ? 3 : 2); i++) k.q('ringT', { p: h, s: 15, s0: 0.12, d: i * 0.09, life: 0.5, c: i ? a.col : a.hot, h: 1.5, add: 0.9, b: 1, in: 0.02, out: 0.3 }); if (!soul) fx.ring(tip, { r0: 0.8, r1: 7.4, width: 0.7, color: a.col, life: 0.5 }); fx.light(tip, { color: a.col, r: 11, k: 2.2, life: 0.6 }); if (!soul) this._burst(s, h, 1);
    });
  }
  _mir(s, side) { const p = this.fx.topPos(side), f = this.fx.topPos(1 - side); const want = f.x >= p.x ? 1 : -1; return want * ART[s.id].face; }
  _cutin(s, dur, side) { if (!s.cut) return; const u = this.screen.material.uniforms, a = ART[s.id]; this.scr = { t0: this.fx.time, dur, mode: 1 }; u.map.value = s.cut; u.uMode.value = 1; u.uCol.value.set(a.col); u.uHot.value.set(a.hot); u.uMir.value = side ? -1 : 1; u.uK.value = u.uO.value = 0; this.screen.visible = true; this.fx.shake(0.08, 0.15); }
  /** Mảnh nguyên tố văng quanh thân linh thú. */
  _burst(s, p, k0) {
    const fx = this.fx, k = kit(fx), n = Math.round(12 * k0), R3 = () => V(k.r(-1, 1), k.r(-0.4, 1), k.r(-1, 1)).normalize();
    if (s.id === 'chu-tuoc') { if (!s.b3) for (let i = 0; i < n; i++) k.q('feather', { p, s: [0.6, 1.5], tum: k.r(3, 8), v: R3().multiplyScalar(k.r(6, 12)), dr: 1.8, g: 3, life: k.r(0.8, 1.3), er: 0.9, out: 0.4, h: 1.3 }); fx.sparks({ p, n: 30, dir: UP, cone: 170, speed: [8, 22], life: [0.4, 0.9], gravity: 4 }); }
    else if (s.id === 'thanh-long') { for (let i = 0; i < 6; i++) fx.bolt(p, R3().multiplyScalar(k.r(3, 6)).add(p), { color: '#6fd0ff', width: 0.12, life: 0.3, branches: 2, delay: i * 0.03 }); for (let i = 0; i < n * 0.5; i++) k.q('star4', { p: R3().multiplyScalar(k.r(1, 5)).add(p), s: k.r(0.6, 1.3), d: k.r(0.3), life: 0.16, c: '#bfeaff', h: 2, add: 0.8 }); }
    else if (s.id === 'bach-ho') { if (!s.b3) for (let i = 0; i < 7; i++) { const a0 = k.r(TAU), r0 = k.r(1.5, 3), y = k.r(-3, 1.5); k.s({ f: (u, t, x, o) => { const an = a0 + u * 2.4 + t * 6, r = r0 + x * 3.5; o.set(p.x + Math.cos(an) * r, p.y + y, p.z + Math.sin(an) * r); }, w: k.r(0.3, 0.7), st: 3, c: '#3fe0b0', c1: '#ffffff', life: 0.6, h: 1.6 }); } }
    else if (s.b3) fx.sparks({ p, n: 30, dir: UP, cone: 170, speed: [8, 22], life: [0.4, 0.9], gravity: 4, colors: ['#ffffff', ART[s.id].hot, ART[s.id].col] }); // thân thép: tia lửa thay mảnh vẽ
    else if (s.id === 'huyen-vu') { for (let i = 0; i < n; i++) k.q(i % 2 ? 'stoneA' : 'stoneB', { p, s: k.r(0.35, 0.9), c: '#a8b088', spin: k.r(-7, 7), v: R3().multiplyScalar(k.r(5, 10)), g: 14, life: k.r(0.7, 1.1), out: 0.8, bo: 1 }); }
    else for (let i = 0; i < n; i++) fx.sprite('flame', p, { size: k.r(0.7, 1.4), color: i % 2 ? '#a03cff' : '#ff4ad0', vel: R3().multiplyScalar(k.r(4, 10)), drag: 2.2, life: k.r(0.5, 0.95), spin: k.r(-2, 2) });
  }
  // ───────────── ĐÒN ĐÁNH
  _strike(U) {
    const { s, side } = U, fx = this.fx, p = fx.topPos(side), q = fx.topPos(1 - side); U.phase = 2; U.ts = fx.time; U.from = p.clone(); U.to = q.clone(); U.dir = q.x >= p.x ? 1 : -1; const k = kit(fx), g = V(p.x, floorY(p.x, p.z) + 0.3, p.z), F = (x) => fx.foePos(side);
    if (s.b3?.def.soul) { this._cam({ side: 1 - side, dur: 8, ease: 0.3, free: (c) => s.b3.frame(this, U, c, F()) }); U.sh = this.view?.shot; return; }
    if (s.id === 'chu-tuoc') { this._cam({ side: 1 - side, dur: s.b3 ? 1.9 : 1.25, ease: 0.3, free: (c) => { const f = F(); if (s.b3) return s.b3.frame(this, U, c, f); c.lx = f.x * 0.7; c.lz = f.z * 0.7; c.ly = 3.4; c.pitch = 0.5; c.dist = this._d(4.6, 6); } }); fx.ring(g, { r0: 0.6, r1: 5, color: '#ffb03a', life: 0.4, width: 0.5 }); if (!s.b3) U.trail = fx.ribbon({ color: '#ff7a1f', width: 1.5, life: 0.45 }); k.f('ringB', { p: q, fol: 1 - side, s: 5.5, s1: 0.4, e: 'lin', c: '#ff7a1f', h: 1.4, spin: 3, life: 1.0, in: 0.1, out: 0.92 }); }
    if (s.id === 'thanh-long') {
      const D = s.dragon, f = q.clone(), K = [], y0 = floorY(p.x, p.z); const a0 = Math.atan2(p.z, p.x), add = (t, x, y, z) => K.push({ t, p: V(x, y, z) });
      add(-0.9, p.x, y0 - 1, p.z); add(-0.55, p.x + 0.3, y0 + 1, p.z); add(-0.38, Math.cos(a0 + 0.9) * 5.6, 3.6, Math.sin(a0 + 0.9) * 5.6); add(-0.2, Math.cos(a0 + 2.5) * 5.9, 4.4, Math.sin(a0 + 2.5) * 5.9); add(-0.04, Math.cos(a0 + 4.1) * 5.2, 3.2, Math.sin(a0 + 4.1) * 5.2);
      for (let i = 0; i < 5; i++) { const an = a0 + 4.6 + i * 2.5, r = 4.4 - (i % 2) * 0.5; add(0.15 + i * 0.24, f.x, f.y + 0.45, f.z); if (i < 4) for (const w of [0, 1]) { const b = an + w * 1.15 - 0.3, x = f.x + Math.cos(b) * r, z = f.z + Math.sin(b) * r, m = Math.hypot(x, z), l = m > 6.4 ? 6.4 / m : 1; add(0.23 + (i + w / 3) * 0.24, x * l, 2.1 + (i % 2) * 1.3 + w * 0.5, z * l); } }
      add(1.32, f.x + 1.5, 6.5, f.z - 1.2); add(1.65, f.x - 1, 13, f.z - 2.5); add(2.2, f.x, 22, f.z - 4); D.path = K; D.len = 0.5; D.u.uDis.value = 0; D.show(); U.clock = -0.5; U.need = 0.15; this._cam({ side: 1 - side, dur: 1.5, ease: 0.3, free: (c) => { c.lx = f.x * 0.55; c.lz = f.z * 0.55; c.ly = 1.8; c.pitch = 0.6; c.dist = this._d(5, 5.6); } });
    }
    if (s.id === 'bach-ho' && s.b3) { fx.radial(0.22, 0.2, q); this._cam({ side: 1 - side, dur: 1.15, ease: 0.2, free: (c) => s.b3.frame(this, U, c, F()) }); }
    if (s.id === 'bach-ho' && !s.b3) { fx.radial(0.22, 0.2, q); s.strike.show({ p, k: 0.7, Mir: this._sm(U.dir), Up: 0.75 }); U.roll = 0; }
    if (s.id === 'huyen-vu' && s.b3) this._cam({ side: 1 - side, dur: 2.3, ease: 0.25, free: (c) => s.b3.frame(this, U, c, F()) });
    else if (s.id === 'huyen-vu') { U.pulse = fx.time; fx.shake(0.12, 0.3); this._cam({ side: 1 - side, dur: 1.5, ease: 0.25, free: (c) => { const f = F(); c.lx = f.x * 0.75; c.lz = f.z * 0.75; c.ly = 2.6; c.pitch = 0.5; c.dist = this._d(4.6, 6); } }); }
    if (s.id === 'cuu-vi-ho' && s.b3) this._cam({ side: 1 - side, dur: 1.0, ease: 0.25, free: (c) => s.b3.frame(this, U, c, F()) });
    else if (s.id === 'cuu-vi-ho') { s.tails.u.uL.value = 0.1; s.tails.m.visible = true; }
  }
  _sm(dir) { return dir > 0 ? -1 : 1; } // tranh đánh nào cũng nhìn xuống bên trái
  /** Cú trúng của linh thú hồn, chung cho cả năm con: khung va đập, nứt, vệt văng do beast3d-film.js lo; ở đây là đứng hình, rung, tia màu của chính con quay địch, mảnh văng. */
  _soulHit(e, s, U, q, g) {
    const fx = this.fx, d = s.b3.def; if (!e.last && s.id === 'thanh-long') { U.clock = 0.15 + (e.n || 0) * 0.24; U.need = U.clock + 0.24; fx.sparks({ p: q, n: 12, dir: UP, cone: 80, speed: [5, 14], colors: d.dust }); fx.light(q, { color: d.lampHex, r: 5, k: 1.2, life: 0.2 }); fx.shake(0.06, 0.1); return true; } // bốn nhịp đầu: địch bị tiếng gầm ghim tại chỗ, chỉ vài tia nhỏ, không che mặt rồng
    U.need = 9e9; const D = s.b3.st.dir, c = fx.color(1 - e.side); A.set(D.x, 0.3, D.z).normalize(); fx.stop(0.13); fx.slow(0.4, 0.2); fx.shake(d.heavy ? 0.6 : 0.4, d.heavy ? 0.6 : 0.4); fx.arena?.dip?.(d.heavy ? 0.2 : 0.1); fx.arena?.hop?.(d.heavy ? 0.4 : 0.3); fx.arena?.hit?.(1); fx.wave(g, { k: 2.4, r: 9 }); fx.light(q, { color: d.lampHex, r: 7, k: 1.6, life: 0.22 });
    fx.sparks({ p: q, n: 170, dir: A.clone(), cone: 50, speed: [6, 34], life: [0.35, 1.0], size: s.b3?.def.line ? 0.026 : 0.05, gravity: 13, drag: 1.6, colors: [c.core, c.mid, c.dark] }); fx.sparks({ p: g, n: 40, dir: UP, cone: 78, speed: [4, 14], life: [0.7, 1.4], size: s.b3?.def.line ? 0.018 : 0.055, gravity: 7, drag: 1.4, spread: 1.4, colors: d.dust }); fx.chips({ p: q, n: 12, kind: 'chip', color: [c.mid, c.dark, '#5a6472'], speed: [6, 15], dir: A.clone(), cone: 55, size: 0.13, life: 1.1, up: 0.5 });
    if (this.view) this.view.quiet = this.view.stage = this.view.stageBig = Math.max(this.view.stageBig || 0, this.view.time + 0.8); return true;
  }
  on_ulthit(e, s) {
    const fx = this.fx, U = this.ults[e.side], k = kit(fx), q = fx.foePos(e.side).clone(), g = V(q.x, floorY(q.x, q.z) + 0.1, q.z); if (!s.id) { this._steelHit(q, g); return true; } if (!U) return false; const a = ART[s.id];
    if (e.last) { U.phase = 3; U.th = fx.time; U.hit = q; }
    if (s.b3?.def.soul && !s.b3.bad) return this._soulHit(e, s, U, q, g);
    if (s.id === 'chu-tuoc') {
      fx.impact(a.col, q); fx.stop(0.14); fx.slow(0.25, 0.35); fx.shake(0.45, 0.45); fx.aberr(0.012, 0.25); fx.radial(0.8, 0.3, q); fx.arena?.dip?.(0.09); fx.arena?.hop?.(0.2); U.trail?.end(); U.trail = null; if (!s.b3) { s.strike.set({ Flash: 1 }); s.rise.show({ p: g, k: 0.95, Grow: 0.6, Mir: this._mir(s, e.side), Up: 0.6 }); s.rise.set({ Flash: 0.7 }); }
      fx.floor('fire', g, { r: 3.4, color: '#ff6a1f', life: 0.8 }); fx.floor('scorch', g, { r: 2.6, color: '#ff8a2a', life: 1.1 }); fx.wave(g, { k: 2, r: 9 }); fx.light(q, { color: '#ff8a2a', r: 12, k: 3, life: 0.6 }); for (let i = 0; i < 2; i++) fx.ring(g, { boom: 1, r0: 0.6, r1: 3.6 + i * 1.6, width: 0.5 - i * 0.15, color: i ? '#ff7a1f' : '#fff0b0', life: 0.32 + i * 0.1, delay: i * 0.05 });
      for (let i = 0; i < 8; i++) { const an = i / 8 * TAU, D = V(Math.cos(an), 0.35, Math.sin(an)); if (i % 2) fx.sprite('flame', V(g.x + D.x * 1.6, g.y + 0.6, g.z + D.z * 1.6), { size: k.r(0.9, 1.4), life: k.r(0.35, 0.55), color: '#ff3a08', alpha: 0.8, vel: V(D.x * 11, 3, D.z * 11), drag: 2.6 }); k.s({ f: (u, t, x, o) => { const b = an + u * 0.9 + t * 2, r = 1.5 + 2.4 * E.out(x) + u * 0.9; o.set(g.x + Math.cos(b) * r, g.y + 0.2 + Math.sin(u * 2.6) * 1.3 * (1 - x * 0.6), g.z + Math.sin(b) * r); }, w: 0.6, st: 3, fr: i * 3, c: '#ff3a08', c1: '#ffd25a', life: 0.45, h: 1.4 }); } this._burst(s, V(q.x, q.y + 1.6, q.z), 1.1); fx.sparks({ p: q, n: 50, dir: UP, cone: 85, speed: [10, 30], life: [0.3, 0.8] });
    }
    if (s.id === 'thanh-long') {
      const n = e.n || 0; U.clock = 0.15 + n * 0.24; U.need = U.clock + (n < 4 ? 0.24 : 9); const from = s.dragon.pts[6]; A.subVectors(q, from).setY(0).normalize(); fx.star(q, { size: e.last ? 3.4 : 1.9, color: a.hot, life: 0.14, rays: 8 }); fx.sparks({ p: q, n: e.last ? 60 : 20, dir: A.clone(), cone: e.last ? 90 : 24, speed: [10, 26], colors: ['#ffffff', '#7ad4ff', '#1b4fd0'] }); fx.light(q, { color: '#5ac0ff', r: 7, k: 2, life: 0.22 }); fx.wave(g, { k: 0.9, r: 4 }); fx.shake(e.last ? 0.4 : 0.13, e.last ? 0.4 : 0.14); fx.stop(e.last ? 0.13 : 0.035);
      const an = Math.atan2(A.z, A.x); k.s({ f: (u, t, x, o) => { o.set(q.x + Math.cos(an) * (u - 0.5) * 6, q.y + 0.4 + (u - 0.5) * 1.2, q.z + Math.sin(an) * (u - 0.5) * 6); }, w: 0.42, wf: (u) => Math.sin(Math.PI * u) ** 1.6, c: '#2a9cff', c1: '#8fdcff', life: 0.18, h: 1.8 }); for (let i = 0; i < 2; i++) { const b = k.r(TAU); fx.bolt(q, V(g.x + Math.cos(b) * 3.2, g.y + 0.1, g.z + Math.sin(b) * 3.2), { color: '#8fdcff', width: 0.09, life: 0.22, branches: 1 }); }
      if (e.last) { fx.impact(a.col, q); fx.slow(0.25, 0.35); fx.aberr(0.012, 0.25); fx.radial(0.7, 0.3, q); fx.arena?.dip?.(0.07); const top = V(q.x + 0.4, 15, q.z - 1); for (let i = 0; i < 3; i++) fx.bolt(top, q, { color: i ? '#7ad4ff' : '#ffffff', width: 0.42 - i * 0.1, life: 0.4, branches: 5, jitter: 0.13, delay: i * 0.04 }); fx.floor('scorch', g, { r: 4, color: '#4ab8ff', life: 2 }); for (let i = 0; i < 8; i++) { const b = i / 8 * TAU; fx.bolt(q, V(g.x + Math.cos(b) * 5.5, g.y + 0.2, g.z + Math.sin(b) * 5.5), { color: '#5ac0ff', width: 0.12, life: 0.45, branches: 2, delay: 0.05 }); } fx.ring(g, { boom: 1, r0: 0.6, r1: 7, width: 0.6, color: '#7ad4ff', life: 0.45, broken: 0.4 }); s.strike?.show({ p: V(q.x, q.y + 2.6, q.z - 0.6), k: 0.85, Mir: this._sm(U.dir), Up: 0.7 }); }
    }
    if (s.id === 'bach-ho') {
      const u = this.screen.material.uniforms; this.scr = { t0: fx.time, dur: 0.5, mode: 2 }; u.uMode.value = 2; u.uK.value = 0; u.uO.value = 1; u.uMir.value = U.dir > 0 ? 1 : -1; u.uCol.value.set('#2fd8a8'); u.uHot.value.set('#fff'); this.screen.visible = true; U.out = V(Math.cos(e.a ?? 0), 0, Math.sin(e.a ?? 0));
      fx.stop(0.13); fx.slow(0.25, 0.32); fx.shake(0.45, 0.45); fx.aberr(0.013, 0.25); fx.arena?.dip?.(0.06); fx.wave(g, { k: 1.6, r: 8 }); fx.light(q, { color: '#8fffe0', r: 9, k: 2.4, life: 0.4 }); fx.sparks({ p: q, n: 70, dir: U.out, cone: 35, speed: [14, 34], colors: ['#ffffff', '#9ffbe0', '#0c6a63'], life: [0.25, 0.6] }); s.strike?.set({ Flash: 0.6 });
      for (let i = 0; i < 9; i++) { const w = k.r(-1.8, 1.8), y = k.r(0, 2.4); k.s({ f: (v, t, x, o) => { o.copy(q).addScaledVector(U.out, v * 8 - 1); o.x += -U.out.z * w * (1 + v); o.z += U.out.x * w * (1 + v); o.y += y; }, w: k.r(0.3, 0.8), st: 3, fr: i * 5, c: '#3fe0b0', c1: '#ffffff', life: 0.5, d: k.r(0.06), hd: (x) => cl(x * 3), tl: (x) => sm(0.25, 1, x), h: 1.7 }); } this._cue('claw', e.side, s.id);
    }
    if (s.id === 'huyen-vu') {
      U.phase = 3; fx.impact(a.col, q); fx.stop(0.15); fx.slow(0.25, 0.35); fx.shake(0.6, 0.6); fx.radial(0.6, 0.3, q); fx.arena?.dip?.(0.2); fx.arena?.hop?.(0.4); fx.arena?.hit?.(1); fx.wave(g, { k: 2.4, r: 10 }); fx.after(0.1, () => fx.wave(g, { k: 1.6, r: 9 })); fx.light(q, { color: '#ffb84a', r: 12, k: 2.8, life: 0.6 });
      k.f('crack', { p: g, s: 12.5, r: [0.05, 1], c: '#ff9a2e', h: 1.6, life: 2.2, out: 0.35 }); for (let i = 0; i < 3; i++) fx.ring(g, { boom: 1, r0: 1, r1: 7.4, width: 0.8 - i * 0.2, color: i ? '#e0a63a' : '#fff0c0', life: 0.5, delay: i * 0.07 }); for (let i = 0; i < 16; i++) { const an = i / 16 * TAU; fx.sprite('puff', g, { size: 1.9, life: 1.0, color: '#a89870', alpha: 0.7, vel: V(Math.cos(an) * 12, 0.9, Math.sin(an) * 12), drag: 2.4, add: 0 }); } fx.chips({ p: V(g.x, g.y + 0.6, g.z), n: 18, kind: 'chip', color: ['#7a7258', '#4a4636', '#a8a080'], speed: [7, 15], size: 0.34, life: 1.6 }); fx.sparks({ p: g, n: 60, dir: UP, cone: 80, speed: [8, 24], colors: ['#fff6d0', '#ffb42e', '#7a3608'] });
    }
    return true;
  }
  on_hop() { return false; }
  on_wallbreak(e) {
    const fx = this.fx, k = kit(fx), D = V(Math.cos(e.a), 0, Math.sin(e.a)), p = V(D.x * 1.1 * W, 2.2, D.z * 1.1 * W); fx.chips({ p, n: 20, kind: 'plate', color: ['#1f6a9c', '#0d3f66', '#7cc0e6'], dir: V(D.x, 0.6, D.z), cone: 45, speed: [6, 14], size: 0.4, life: 1.8 }); fx.shake(0.32, 0.35); fx.light(p, { color: '#bffff0', r: 9, k: 2.2, life: 0.35 });
    for (let i = 0; i < 12; i++) k.q('prism', { p: V(p.x - D.z * k.r(-3, 3), k.r(0.8, 3), p.z + D.x * k.r(-3, 3)), s: k.r(0.5, 1.2), c: '#4a9fd8', tum: k.r(4, 11), v: V(D.x * k.r(3, 9), k.r(3, 8), D.z * k.r(3, 9)), g: 15, life: k.r(0.8, 1.2), out: 0.8, gl: 1 });
    for (let i = 0; i < 3; i++) k.q('ringT', { p: V(D.x * 5.4, 1.6, D.z * 5.4), n: D, s: 7, s0: 0.2, d: i * 0.06, life: 0.4, c: '#9fffe6', h: 1.6, add: 0.9 }); return true;
  }
  on_wallfix() { return false; }
  on_meteor(e, s) {
    const fx = this.fx, U = this.ults[e.side], M = s.mount, soul = s.b3?.def.soul && !s.b3.bad; if (!M && !soul) return false; const q = fx.foePos(e.side), k = kit(fx); if (U) { U.phase = 2; U.tm = fx.time; U.dur = e.t; } else this.ults[e.side] = { side: e.side, s, t0: fx.time, T: 0, phase: 2, tm: fx.time, dur: e.t, to: q.clone(), dir: 1 };
    if (soul) return true; M.mat.uniforms.uDis.value = 0; M.mat.uniforms.uHeat.value = 1; M.m.visible = !s.b3; k.f('hex', { p: q, fol: 1 - e.side, s: 9, s1: 0.5, e: 'lin', c: '#ffd070', h: 1.7, spin: 1.6, life: e.t + 0.02, out: 0.95, in: 0.1 }); k.f('ringB', { p: q, fol: 1 - e.side, s: 11, s1: 0.45, e: 'lin', c: '#7affb0', h: 1.3, spin: -2.2, life: e.t + 0.02, out: 0.95, in: 0.1 }); fx.dim(0.55, e.t);
    for (let i = 0; i < 26; i++) { const an = k.r(TAU), r = k.r(1.2, 3.4), d = k.r(e.t * 0.35, e.t * 0.9); k.s({ f: (u, t, x, o) => { const c = fx.foePos(e.side); o.set(c.x + Math.cos(an) * r, mix(15, 0, x) + u * 4, c.z + Math.sin(an) * r); }, w: 0.12, c: '#ffb42e', c1: '#fff0c0', d, life: 0.22, h: 1.5 }); } return true;
  }
  on_clones(e, s) {
    const fx = this.fx, C = s.clones; if (!C) return false; C.build(fx.top(e.side)); const q = fx.topPos(e.side); C.on = { t0: fx.time, dur: e.t, side: e.side }; for (let i = 0; i < 3; i++) { C.S[i].tr?.end(); C.S[i].tr = fx.ribbon({ color: '#b04bff', width: 0.7, life: 0.4 }); } C.m.visible = true; C.u.uA.value = 1; C.S.forEach((o) => { o.p.copy(q); o.dash = -9; }); fx.stop(0.06); if (!s.b3?.def.soul) fx.ring(q, { r0: 0.6, r1: 4, color: '#d08aff', life: 0.4, width: 0.4 }); if (!s.b3?.def.soul) { this._burst(s, q, 1); fx.flash('soft', '#b04bff'); } return true;
  }
  on_clonehit(e, s) {
    const fx = this.fx, C = s.clones, k = kit(fx), q = fx.foePos(e.side), i = e.i || 0; if (!C?.on) return false; C.S[i].dash = fx.time; const an = C.S[i].an || 0; { const U = this.ults[e.side]; if (s.b3?.def.soul && !s.b3.bad && U?.phase === 2 && !U.bit) { U.bit = 1; U.phase = 3; U.th = fx.time; U.hit = q.clone(); return this._soulHit({ side: e.side, last: 1 }, s, U, U.hit, V(q.x, floorY(q.x, q.z) + 0.1, q.z)); } } if (s.tails) s.tails.u.uLash.value.set(1 + i * 3, 0.001, fx.time, 0);
    k.after(0.07, () => { const p = fx.foePos(e.side), D = V(-Math.sin(an), 0.25, Math.cos(an)); k.q('claw', { p: V(p.x, p.y + 0.4, p.z), s: [1.7, 4], rot: an + 0.6, life: 0.24, er: 1, out: 0.25, c: '#f0b8ff', h: 2, add: 0.4, b: 1.8 }); fx.star(p, { size: 1.5, color: '#ffc4ff', life: 0.1, rays: 7 }); fx.sparks({ p, n: 16, dir: D, cone: 40, speed: [7, 18], colors: ['#ffffff', '#d08aff', '#5a18b0'] }); fx.light(p, { color: '#b04bff', r: 4.5, k: 1.4, life: 0.2 }); fx.shake(0.08, 0.12);
      const w = fx.topPos(e.side); for (let j = 0; j < 6; j++) { const o = V(k.r(-1, 1), k.r(0.5, 1.6), k.r(-1, 1)), p0 = p.clone(); k.q('soft', { p, s: 0.5, d: j * 0.03, life: 0.4, c: '#e07aff', h: 2.4, add: 0.8, u: (z, t, x) => z.P.lerpVectors(p0, w, E.in(x)).addScaledVector(o, Math.sin(x * Math.PI)) }); } }); return true;
  }
  _steel(U) {
    const fx = this.fx, k = kit(fx), p = fx.topPos(U.side); this._cue('ult-name', U.side, 'thep'); fx.dim(0.6, U.T + 0.4); fx.cross?.(p, { size: 7, color: '#ffffff', life: 0.25 }); for (let i = 0; i < 6; i++) k.s({ f: (u, t, x, o) => { const q = fx.topPos(U.side), an = i / 6 * TAU - u * 2.2 - t * 15, r = 1.2 + Math.sin(u * Math.PI) * 0.8; o.set(q.x + Math.cos(an) * r, q.y - 0.5 + (i % 3) * 0.6, q.z + Math.sin(an) * r); }, w: 0.55, c: '#8fa8c8', c1: '#ffffff', life: U.T + 0.5, h: 1.5, wf: (u) => Math.sin(Math.PI * u) }); for (let i = 0; i < 5; i++) fx.sparks({ p: V(p.x, p.y - 0.6, p.z), n: 10, dir: V(Math.cos(i * 1.26), 0.3, Math.sin(i * 1.26)), cone: 20, speed: [8, 18], delay: i * 0.07 }); fx.after(U.T + 1, () => { if (this.ults[U.side] === U) this.ults[U.side] = null; });
  }
  _steelHit(q, g) { const fx = this.fx; fx.impact('#c9d6ea', q); fx.stop(0.12); fx.slow(0.3, 0.3); fx.shake(0.35, 0.35); fx.star(q, { size: 3.2, color: '#ffffff', life: 0.18, rays: 10 }); fx.sparks({ p: q, n: 70, dir: UP, cone: 88, speed: [10, 28] }); fx.ring(g, { boom: 1, r0: 0.6, r1: 6, width: 0.6, color: '#dfe9f5', life: 0.4 }); fx.wave(g, { k: 1.8, r: 8 }); for (let i = 0; i < 3; i++) fx.crescent(q, { r: 1.6 + i * 0.4, a0: i * 2.1, sweep: 2.2, color: '#ffffff', life: 0.35, width: 0.4 }); }

  // ───────────── MỖI KHUNG
  update(dt) {
    const fx = this.fx, now = fx.time, k = kit(fx); this.emitT -= dt; if (this.hold <= 0.02) { for (const U of this.ults) if (U && U.s.id && U.phase === 1) this._strike(U); if (this.pend.length) { const L = this.pend; this.pend = []; for (const e of L) this.on(e); } } const emit = this.emitT <= 0; if (emit) this.emitT = 0.05;
    if (this.scr) { const q = this.scr, u = this.screen.material.uniforms, x = (now - q.t0) / q.dur; u.uT.value = now; if (x >= 1) { this.scr = null; this.screen.visible = false; } else if (q.mode === 1) { u.uK.value = x; u.uO.value = E.back(cl(x / 0.16)) * (1 - E.in(cl((x - 0.86) / 0.14))); } else { u.uK.value = now - q.t0; u.uO.value = 1 - sm(0.45, 1, x); } }
    for (let i = 0; i < 2; i++) { const s = this.sides[i]; if (!s.aura) continue; this._aura(i, s, now, dt); const U = this.ults[i]; if (U && s.id) this._play(U, s, now, dt, emit, k); if (s.clones?.on) this._clones(s, now); }
  }
  _aura(i, s, now, dt) {
    const v = this.view, e = this.energy ? this.energy[i] : v?.cur?.[i]?.[13] ?? v?.match?.t?.[i]?.energy ?? 0, U = this.ults[i], a = s.aura, up = U && U.phase < 3; const want = up ? 1 : e > 88 ? 0.34 : e / 100 * 0.2, top = this.fx.top(i); a.e += (want - a.e) * Math.min(1, dt * 6); a.boost += ((up ? 1 : 0) - a.boost) * Math.min(1, dt * 7);
    const vis = a.e > 0.3 && !(s.b3?.visible && U?.phase > 0 && !s.b3.bad) /* thân thép đã tự cháy: đừng quấn thêm dây lửa ngang ngực nó */ && top && top.visible !== false && top.group?.visible !== false; a.m.visible = vis; if (!vis) return; const u = a.u; u.uP.value.copy(top.pos); u.uT.value = now; u.uE.value = a.e > 0.985 ? 1 : a.e; u.uBoost.value = a.boost;
  }
  _play(U, s, now, dt, emit, k) {
    const fx = this.fx, a = ART[s.id], t = now - U.t0, p = fx.topPos(U.side), g = floorY(p.x, p.z) + 0.25;
    if (s.b3) return this._play3(U, s, now, dt, emit, k);
    if (U.phase === 1 || U.phase === 2 && s.rise.m.visible) { // trồi lên, thở, gầm
      const x = t - U.rise, q = U.first ? 0.62 : 0.26, pu = U.pulse ? Math.exp(-(now - U.pulse) * 6) : 0, r = s.rise; r.set({ T: now, Rev: cl(x / q), Grow: mix(0.35, 1, E.out(cl(x / (q * 1.15)))), k: 0.8 * (1 + pu * 0.13), Flash: pu * 0.35 }); if (U.phase === 1) { const o = this.ults[1 - U.side], both = o && o.phase === 1 && o.s.id && now > o.t0 + o.rise; U.sep = mix(U.sep || 0, both ? 1 : 0, Math.min(1, dt * 7)); const q = fx.topPos(1 - U.side), sg = p.x === q.x ? (U.side ? 1 : -1) : Math.sign(p.x - q.x); r.set({ p: A.set(p.x + sg * U.sep * 1.7, g, p.z), Mir: this._mir(s, U.side) }); r.set({ k: 0.8 * (1 + pu * 0.13) * (1 - 0.16 * U.sep) }); }
      if (emit && U.phase === 1) { fx.light(A, { color: a.col, r: 11, k: 1.15 + 0.35 * Math.sin(now * 13), life: 0.22 }); /* đèn thật hắt lên sàn và hai con quay */ { const n = k.r(0, TAU), w = k.r(0.5, 2.6); fx.sprite('glow', V(p.x + Math.cos(n) * w, g + k.r(0.2, 2.6), p.z + Math.sin(n) * w), { vel: V(k.r(-0.8, 0.8), k.r(2.2, 5), k.r(-0.8, 0.8)), size: k.r(0.08, 0.2), life: k.r(0.7, 1.4), color: a.hot, drag: 0.6, grow: -0.5 }); if (!U.fl) { U.fl = 1; fx.floor('rune', V(p.x, g, p.z), { r: 4.2, color: a.col, life: 1.6 }); } } this._orbit(s, A.set(p.x, g, p.z), k, now); }
    }
    if (U.phase >= 2) this['_' + s.id.replace(/-/g, '_')](U, s, now, now - (U.ts || now), emit, k);
  }
  /** Thân thép: mọi dáng và đường bay nằm ở beast3d-<id>.js. Lỗi giữa trận thì cất nó đi, trận vẫn chạy tiếp. */
  _play3(U, s, now, dt, emit, k) { if (s.b3.bad) { if (U.phase === 3 && now - U.th > 1.4 || U.phase === 2 && now - U.ts > 3 && !s.clones?.on) this._end(U, s); return; } if (U.phase === 2 && now - (U.tm ?? U.ts) > (LOST[s.id] || 1e9)) { U.phase = 3; U.th = now; U.hit = this.fx.foePos(U.side).clone(); U.out ||= V(U.dir, 0, 0); } /* luật bỏ rơi cú đáp (hàng đợi đầy): tự đánh nốt rồi tan, không treo giữa sân */ try { s.b3.play(this, U, now, dt, emit, k); if (s.mount && U.phase === 3) { s.mount.pose(U.hit, now - U.th); s.mount.slabMat.uniforms.uT.value = now; if (U.b3done && now - U.th > 1.72) this._end(U, s); } } catch (e) { console.warn('thân thép', e); s.b3.bad = true; s.b3.hide(); } }
  /** Hạt nguyên tố bay xoắn quanh thân linh thú. */
  _orbit(s, c, k, now) {
    const fx = this.fx, a0 = k.r(TAU), r0 = k.r(1.4, 3), h = k.r(4.5, 7.5), c0 = c.clone(), u = (q, t, x) => { const an = a0 + t * 4.2; q.P.set(c0.x + Math.cos(an) * r0 * (0.5 + x), c0.y + x * h, c0.z + Math.sin(an) * r0 * (0.5 + x)); };
    if (s.id === 'chu-tuoc') { k.q('feather', { p: c, s: [0.36, 0.95], tum: 5, life: 0.9, h: 1.4, u, er: 0.8, out: 0.6 }); fx.sprite('flame', V(c.x + Math.cos(a0) * 1.1, c.y + 0.3, c.z + Math.sin(a0) * 1.1), { size: 0.6, life: 0.55, color: '#ff5a14', vel: V(0, 4, 0), alpha: 0.6 }); }
    else if (s.id === 'thanh-long') { const y = k.r(1, 6.5), r = k.r(1, 2.4), P = V(c.x + Math.cos(a0) * r, c.y + y, c.z + Math.sin(a0) * r); fx.bolt(P, V(P.x + k.r(-1.6, 1.6), P.y + k.r(-1.4, 1.4), P.z + k.r(-1, 1)), { color: '#8fe0ff', width: 0.06, life: 0.13, branches: 1, jitter: 0.5 }); }
    else if (s.id === 'bach-ho') { k.s({ f: (v, t, x, o) => { const an = a0 + v * 1.8 + t * 7, r = (0.7 + x * 1.8) * (1 + v * 0.2); o.set(c0.x + Math.cos(an) * r, c0.y + x * 5 + v * 0.7, c0.z + Math.sin(an) * r); }, w: 0.3, st: 3, c: '#3fe0b0', c1: '#ffffff', life: 0.6, h: 1.5 }); }
    else if (s.id === 'huyen-vu') { k.q(k.r() < 0.5 ? 'stoneA' : 'stoneB', { p: c, s: k.r(0.25, 0.6), c: '#a8b088', spin: 3, life: 1.0, h: 1.1, u }); if (k.r() < 0.5) k.q('hex', { p: c, s: 0.8, tum: 2, life: 0.9, h: 1.5, u, add: 0.4 }); }
    else { k.q('soft', { p: c, s: 0.9, c: k.r() < 0.5 ? '#a050ff' : '#ff5ae0', h: 2, add: 0.8, life: 0.95, u }); fx.sprite('flame', V(c.x + Math.cos(a0) * r0, c.y + k.r(0.3, 4), c.z + Math.sin(a0) * r0), { size: 0.7, color: k.r() < 0.5 ? '#a03cff' : '#ff4ad0', vel: V(0, 2.4, 0), life: 0.6 }); }
  }
  _end(U, s) { if (U.sh && this.view && this.view.shot === U.sh) this.view.shot = null; s.rise?.hide(); s.strike?.hide(); s.b3?.hide(); s.dragon?.hide(); s.mount?.hide(); U.trail?.end(); this.fx.arena?.setTop?.(4); if (this.ults[U.side] === U) this.ults[U.side] = null; this._cue('ult-end', U.side, s.id); }
  _chu_tuoc(U, s, now, t, emit, k) {
    const fx = this.fx, f = fx.foePos(U.side);
    if (U.phase === 2) {
      const u = t / 0.3; if (u < 1) { const e = u * u; s.rise.set({ T: now * 1.6, p: A.set(U.from.x, floorY(U.from.x, U.from.z) + 0.25 + e * 17, U.from.z), Up: 0.35, k: 0.9 * (1 - e * 0.25), ky: 1 + e * 0.6, Grow: 1 }); if (emit) for (let i = 0; i < 3; i++) fx.sprite('flame', V(U.from.x + k.r(-0.7, 0.7), A.y * k.r(0.4, 1), U.from.z), { size: 1.3, life: 0.5, color: '#ff7a1f' }); }
      else if (s.rise.m.visible) s.rise.hide();
      const w = cl((t - 0.24) / 0.76); if (w > 0) { if (!s.strike.m.visible) s.strike.show({ Mir: this._sm(U.dir), Up: 0.8 }); const e = w * w * (1.4 - 0.4 * w), d = U.dir; A.set(f.x - d * 4.6 * (1 - e), f.y + 0.8 + 8.4 * (1 - e) ** 1.2, f.z - 2 * (1 - e)); s.strike.set({ p: A, T: now * 1.5, k: mix(0.5, 1.02, e), Roll: -d * 0.35 * (1 - e), Rev: 1 }); U.trail?.push(A); if (emit) { fx.light(A.set(f.x, f.y, f.z), { color: '#ff8a2a', r: 3 + 7 * e, k: 0.6 + e, life: 0.14 }); const b = s.strike.u.uB.value; fx.sprite('flame', V(b.x - U.dir * k.r(1.6, 3.2), b.y + k.r(2, 3.6), b.z - 0.6), { size: 1.1, life: 0.5, color: '#ff5a14', alpha: 0.7 }); } }
    } else {
      const h = now - U.th, q = U.hit; s.strike.set({ T: now, Flash: Math.exp(-h * 12), Dis: cl(h / 0.22), k: 1.02 + h, A: 1 - cl(h / 0.24) }); if (h > 0.24) s.strike.hide(); const e = E.out(cl(h / 0.9)); s.rise.set({ T: now * 1.7, p: A.set(q.x, floorY(q.x, q.z) + 0.2 + e * 4.6, q.z - 0.4), Grow: mix(0.6, 1, cl(h / 0.2)), k: mix(0.8, 1.12, e), Flash: 0.7 * Math.exp(-h * 5), Dis: sm(0.55, 1.35, h) }); if (emit && h < 0.8) this._orbit(s, V(q.x, floorY(q.x, q.z) + 0.3, q.z), k, now); if (h > 1.4) this._end(U, s);
    }
  }
  _thanh_long(U, s, now, t, emit, k) {
    const D = s.dragon, fx = this.fx, r = s.rise; if (r.m.visible) { const d = cl(t / 0.32); r.set({ T: now, Dis: d }); if (d >= 1) r.hide(); }
    if (U.phase === 2) { U.clock += (now - (U.last ?? now)) * (U.clock < 0 ? 3.0 : 1); U.clock = Math.min(U.clock, U.need - 0.004); } else U.clock += now - U.last; U.last = now;
    const h = U.phase === 3 ? now - U.th : 0; D.len = 0.5; D.pose(U.clock, now); D.u.uDis.value = sm(0.02, 0.42, h); if (emit && h < 0.6) { fx.light(D.pts[0], { color: '#4ab8ff', r: 6, k: 1.3, life: 0.14 }); const j = Math.floor(k.r(30)), P = D.pts[j]; fx.bolt(P, V(P.x + k.r(-2, 2), floorY(P.x, P.z) + 0.1, P.z + k.r(-2, 2)), { color: '#7ad4ff', width: 0.05, life: 0.12, branches: 1 }); }
    if (U.phase === 3) { if (s.strike.m.visible) { s.strike.set({ T: now, k: 0.85 * (1 + h * 0.35), Flash: Math.exp(-h * 9), Dis: sm(0.35, 0.85, h) }); if (h > 0.86) s.strike.hide(); } if (h > 1.12) this._end(U, s); }
  }
  _bach_ho(U, s, now, t, emit, k) {
    const fx = this.fx, r = s.rise, d = U.dir; if (r.m.visible) { const q = cl(t / 0.2); r.set({ T: now, Dis: q }); if (q >= 1) r.hide(); }
    if (U.phase === 2) { const f = fx.foePos(U.side), u = cl(t / 0.36), e = u < 0.3 ? -0.12 * Math.sin(u / 0.3 * Math.PI) : ((u - 0.3) / 0.7) ** 2.2; A.set(mix(U.from.x, f.x, e), 1.6 + Math.sin(cl(e) * Math.PI) * 2.6, mix(U.from.z, f.z, e) + 0.3); s.strike.set({ p: A, T: now * 1.4, k: mix(0.55, 1.05, cl(e)), Roll: -d * 0.3 * (1 - u), A: sm(0.05, 0.16, t) }); if (emit) { fx.light(A, { color: '#8fffe0', r: 7, k: 1.4, life: 0.12 }); this._orbit(s, V(A.x, 0.4, A.z), k, now); } }
    else { const h = now - U.th, q = U.hit; A.copy(q).addScaledVector(U.out, h * 7); A.y = 1.9 + h * 2; s.strike.set({ p: A, T: now, k: 1.05 + h * 0.7, Flash: 0.6 * Math.exp(-h * 9), Dis: sm(0.12, 0.75, h) }); if (h > 0.8) this._end(U, s); }
  }
  _huyen_vu(U, s, now, t, emit, k) {
    const fx = this.fx, M = s.mount, r = s.rise, f = fx.foePos(U.side); M.mat.uniforms.uT.value = now;
    if (U.phase === 2) {
      if (emit && r.m.visible) this._orbit(s, V(U.from?.x ?? 0, 0.5, U.from?.z ?? 0), k, now);
      if (U.tm !== undefined) { const x = cl((now - U.tm) / U.dur), e = x < 0.25 ? 0 : ((x - 0.25) / 0.75) ** 2, y = mix(17, 1.5, e); M.m.visible = true; M.m.position.set(f.x, floorY(f.x, f.z) + y, f.z); M.m.rotation.set(0.12 * (1 - e), now * 0.7, 0.1 * (1 - e)); M.m.scale.set(1, 1 + 0.35 * e, 1); fx.arena?.setTop?.(4, M.m.position, 1.4 + 1.5 * e); if (x < 0.06) M.m.visible = false; if (emit && x > 0.25) { fx.light(V(f.x, f.y, f.z), { color: '#ffb42e', r: 4 + 6 * e, k: 0.7 + 1.3 * e, life: 0.14 }); for (let i = 0; i < 3; i++) fx.sprite('smoke', V(M.m.position.x + k.r(-2, 2), M.m.position.y + 3, M.m.position.z + k.r(-1, 1)), { size: 1.7, life: 0.5, color: '#8a7a58', alpha: 0.6, add: 0 }); } }
    } else {
      const h = now - U.th, q = U.hit, y = floorY(q.x, q.z), sh = Math.exp(-h * 9) * Math.sin(h * 70) * 0.1; if (r.m.visible) { r.set({ T: now, Dis: sm(0.35, 1.05, h) }); if (h > 1.05) r.hide(); }
      M.m.position.set(q.x + sh, y + 1.35 - sm(0.5, 1.1, h) * 1.6, q.z - 0.25); M.m.rotation.set(0, M.m.rotation.y, 0); M.m.scale.set(1 + Math.exp(-h * 14) * 0.16, 1 - Math.exp(-h * 14) * 0.2, 1 + Math.exp(-h * 14) * 0.16); M.mat.uniforms.uHeat.value = Math.max(0, 1 - h * 1.2); M.mat.uniforms.uDis.value = sm(0.5, 1.05, h); M.m.visible = h < 1.05; M.pose(q, h); if (h > 1.72) this._end(U, s);
    }
  }
  _cuu_vi_ho(U, s, now, t, emit, k) {
    const r = s.rise; if (r.m.visible) { const d = sm(0.25, 0.85, t); r.set({ T: now, Dis: d }); if (d >= 1) r.hide(); } const st = s.strike, w = (t - 0.3) / 0.32, fx = this.fx, f = fx.foePos(U.side); if (w > 0 && t < 1.05) { if (!st.m.visible) st.show({ Mir: this._sm(U.dir), Up: 0.75 }); const e = E.in(cl(w)), h = Math.max(0, t - 0.62); st.set({ p: A.set(mix(U.from.x, f.x, e), 1.8 + Math.sin(e * Math.PI) * 2 + h, mix(U.from.z, f.z, e) + 0.3), T: now * 1.4, k: mix(0.45, 0.85, e) + h * 0.5, Flash: h > 0 ? 0.2 * Math.exp(-h * 10) : 0, Dis: sm(0.06, 0.4, h) }); } else st.hide();
    if (!r.m.visible && !s.clones.on && t > 1.1) this._end(U, s);
  }
  _clones(s, now) {
    const fx = this.fx, C = s.clones, o = C.on, t = now - o.t0, me = fx.topPos(o.side), f = fx.foePos(o.side), out = cl((t - o.dur) / 0.25), L = s.tails?.u; if (out >= 1 && t > o.dur) { C.on = null; C.m.visible = false; if (s.tails) s.tails.m.visible = false; for (const q of C.S) { q.tr?.end(); q.tr = null; } return; } C.u.uT.value = now;
    const top = fx.top(o.side)?.group; for (let i = 0; i < 3; i++) {
      const c = C.S[i], an = i / 3 * TAU + t * 1.5, r = 3.0; c.an = an; let x = f.x + Math.cos(an) * r, z = f.z + Math.sin(an) * r; const m = Math.hypot(x, z), q = m > 6.3 ? 6.3 / m : 1; x *= q; z *= q; const dh = (now - c.dash) / 0.3, da = dh > 0 && dh < 1 ? Math.sin(Math.min(1, dh / 0.5) * Math.PI / 2) * (dh < 0.3 ? 1 : 1 - (dh - 0.3) / 0.7) : 0; x = mix(x, f.x + Math.cos(an) * 1.3, da); z = mix(z, f.z + Math.sin(an) * 1.3, da);
      const sl = E.out(cl(t / 0.3)) * (1 - out); x = mix(me.x, x, sl); z = mix(me.z, z, sl); c.tr?.push(c.p); c.p.set(x, floorY(x, z) + 0.74 * R * 0.92 + 0.05, z); QT.setFromAxisAngle(A.set(Math.sin(an) * 0.18, 0, -Math.cos(an) * 0.18).normalize(), 0.16); QT.multiply(new THREE.Quaternion().setFromAxisAngle(UP, now * 21 + i)); M4.compose(c.p, QT, B.setScalar(R * 0.92)); C.m.setMatrixAt(i, M4); fx.arena?.setTop?.(2 + i, sl > 0.05 && !out ? c.p : null, 0.72);
      if (t < o.dur && (this._ct = (this._ct || 0) + 1) % 4 === 0) fx.sprite('wisp', c.p, { size: 1.1, life: 0.4, color: '#a050ff', alpha: 0.7 });
    } C.m.instanceMatrix.needsUpdate = true;
    if (!L) return; s.tails.m.visible = true; L.uB.value.copy(me); L.uF.value.copy(f); L.uT.value = now; L.uL.value = mix(0.2, t < 1 ? 5.4 - 1.5 * sm(0.5, 1, t) : 3.9, E.out(cl(t / 0.4))) * (1 - out); L.uA.value = 1 - out; const l = L.uLash.value; if (l.x >= 0) { const x = (now - l.z) / 0.34; l.y = x < 1 ? Math.sin(cl(x) ** 0.55 * Math.PI) : 0; if (x >= 1) l.x = -9; } void ONE; void top; void rgb;
  }
  reset() { this.hold = 0; this.pend.length = 0; this.scr = null; this.screen.visible = false; for (let i = 0; i < 2; i++) { const s = this.sides[i]; this.ults[i] = null; s.uses = 0; s.b3?.hide(); s.rise?.hide(); s.strike?.hide(); s.dragon?.hide(); s.mount?.hide(); if (s.tails) s.tails.m.visible = false; if (s.clones) { s.clones.on = null; if (s.clones.m) s.clones.m.visible = false; } if (s.aura) { s.aura.e = s.aura.boost = 0; s.aura.m.visible = false; } } }
  dispose() { this._unclock?.(); for (const s of this.sides) s.b3?.dispose(); this.root.traverse((m) => { if (m.isMesh) { if (m.geometry !== SP_GEO) m.geometry.dispose(); if (!m.material.uniforms?.map?.value?.keep) m.material.uniforms?.map?.value?.dispose?.(); m.material.dispose(); } }); this.root.removeFromParent(); }
}
