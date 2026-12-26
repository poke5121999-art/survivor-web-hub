// Sân đấu: bát thép tiện phủ màu, còn ướt (shader riêng, ánh sáng giải tích), thanh ray, mặt bàn, đám con quay quanh bàn, nền ảnh mờ, đèn cho con quay.
// Bát không dùng shadow map: bóng con quay là elip giải tích dời theo độ cao, vì khoảng hở bóng là thứ duy nhất cho thấy độ cao.
import * as THREE from '../../vendor/three.module.min.js';
import { mergeGeometries } from '../../vendor/BufferGeometryUtils.js';
import { bowlY, POCKETS } from '../sim/physics.js';
import { makeEnv } from './kit.js';
import { W, noiseTexture } from './fx.js';
import { CHAO } from './arena-chao.js'; // sân của bốn giải tự dựng cảnh qua T.wear, bậc nhẹ qua T.lite
import { setSurface } from '../surface.js';

const TAU = Math.PI * 2, F = (n) => n.toFixed(4), V3 = THREE.Vector3;
export const TABLE_Y = -1.0;
export const THEMES = {
  toyshop: { shade: '#0d3a63', body: '#125088', lit: '#2f8fc4', edge: '#6fb7dc', key: '#ffe0bd', rim: '#8fc7ff', table: '#1c2430', line: '#2f8fd0', rail: '#ff9a2a', led: '#3fc3ff', bg: ['#1a2234', '#0a0d16', '#ff9d52', '#4d8dff'] },
  market: { shade: '#0a3f49', body: '#0f5560', lit: '#2a9a92', edge: '#8fe6d4', key: '#ffc98a', rim: '#ff8ec0', table: '#231d1d', line: '#d0653a', rail: '#ffd23c', led: '#ff7a3c', bg: ['#2c1c24', '#100a12', '#ff7a3c', '#ff4fa0'] },
  temple: { shade: '#262463', body: '#322f80', lit: '#6257bd', edge: '#ffc98a', key: '#ffbe78', rim: '#9ab0ff', table: '#1f1814', line: '#c2843a', rail: '#e8b04a', led: '#ffb347', bg: ['#2a1a12', '#0c0807', '#ffb058', '#c23a2a'] },
  chao: CHAO,
};
/** Sân của giải 2 trở lên chỉ tải khi sắp dùng tới. Gọi trước khi dựng Arena hay ArenaLite.setTheme. */
const LATE = { mam: () => import('./arena-mam.js').then((m) => m.MAM), dia: () => import('./arena-dia.js').then((m) => m.DIA), bat: () => import('./arena-bat.js').then((m) => m.BAT) };
export async function needTheme(t) { if (!THEMES[t] && LATE[t]) THEMES[t] = await LATE[t](); }
const lin = (c) => new THREE.Color(c);
const seeded = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const KEY = new V3(-0.52, 0.78, 0.34).normalize(), RIM = new V3(0.45, 0.42, -0.79).normalize();
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// Bản đồ lòng bát: R,G pháp tuyến (biểu tượng dập nổi, rãnh, xước vòng), B mặt nạ nét dập, A mật độ xước.
function bowlMap(size) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true }), R = seeded(41), S = size / 2, u = S / 1.12;
  g.fillStyle = '#000'; g.fillRect(0, 0, size, size); g.translate(S, S); g.scale(u, u); g.strokeStyle = g.fillStyle = '#fff'; g.lineJoin = 'round';
  for (let i = 0; i < 8; i++) { // tám quẻ quanh vành, mỗi quẻ ba vạch
    g.save(); g.rotate(i * TAU / 8 + TAU / 16);
    for (let k = 0; k < 3; k++) { const y = -0.283 - k * 0.026, w = 0.052 + k * 0.004; if ((i >> k) & 1) { g.fillRect(-w, y - 0.008, w * 0.8, 0.016); g.fillRect(w * 0.2, y - 0.008, w * 0.8, 0.016); } else g.fillRect(-w, y - 0.008, w * 2, 0.016); }
    g.restore();
  }
  for (let i = 0; i < 4; i++) { // bốn thần thú cách điệu thành bốn lưỡi xoáy
    g.save(); g.rotate(i * TAU / 4); g.beginPath(); g.moveTo(0.035, -0.03); g.bezierCurveTo(0.03, -0.13, 0.09, -0.21, 0.205, -0.115); g.bezierCurveTo(0.15, -0.15, 0.115, -0.12, 0.122, -0.075); g.lineTo(0.165, -0.06); g.bezierCurveTo(0.12, -0.035, 0.08, -0.035, 0.035, -0.03); g.fill();
    g.beginPath(); g.arc(0.005, -0.175, 0.014, 0, TAU); g.fill(); g.restore();
  }
  g.beginPath(); g.arc(0, 0, 0.03, 0, TAU); g.fill();
  const M = g.getImageData(0, 0, size, size).data;
  const c2 = document.createElement('canvas'); c2.width = c2.height = size; const q = c2.getContext('2d', { willReadFrequently: true });
  q.fillStyle = '#000'; q.fillRect(0, 0, size, size); q.translate(S, S); q.scale(u, u); q.lineCap = 'round';
  for (let i = 0; i < 900; i++) { const r = 0.04 + Math.sqrt(R()) * 1.04, a = R() * TAU, l = 0.1 + R() * 1.6; q.strokeStyle = `rgba(255,255,255,${0.06 + R() * 0.3})`; q.lineWidth = 0.0012 + R() * 0.002; q.beginPath(); q.ellipse((R() - 0.5) * 0.05, (R() - 0.5) * 0.05, r, r * (0.97 + R() * 0.05), R(), a, a + l); q.stroke(); }
  for (let i = 0; i < 90; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 0.95, x = Math.cos(a) * r, y = Math.sin(a) * r, b = a + 1.57 + (R() - 0.5) * 1.6, l = 0.02 + R() * 0.12; q.strokeStyle = `rgba(255,255,255,${0.25 + R() * 0.4})`; q.lineWidth = 0.002 + R() * 0.002; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + Math.cos(b) * l * 0.5 + 0.01, y + Math.sin(b) * l * 0.5, x + Math.cos(b) * l, y + Math.sin(b) * l); q.stroke(); }
  const Z = q.getImageData(0, 0, size, size).data, H = new Float32Array(size * size), d = new Uint8Array(size * size * 4);
  for (let i = 0; i < H.length; i++) H[i] = M[i * 4] / 255;
  for (let p = 0; p < 2; p++) {
    const T = H.slice();
    for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) { const i = y * size + x; H[i] = (T[i] * 4 + (T[i - 1] + T[i + 1] + T[i - size] + T[i + size]) * 2 + T[i - size - 1] + T[i - size + 1] + T[i + size - 1] + T[i + size + 1]) / 16; }
  }
  const f = (a) => H[a] * 1.5 - Z[a * 4] / 255 * 0.35, by = (v) => Math.max(0, Math.min(255, 127.5 + v * 127));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, x0 = Math.max(0, x - 1), x1 = Math.min(size - 1, x + 1), y0 = Math.max(0, y - 1), y1 = Math.min(size - 1, y + 1), k = i * 4;
    d[k] = by(f(y * size + x0) - f(y * size + x1)); d[k + 1] = by(f(y0 * size + x) - f(y1 * size + x)); d[k + 2] = H[i] * 255; d[k + 3] = Z[k];
  }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// Mặt ướt lặp: R,G pháp tuyến (gợn nhẹ và giọt nước), B mặt nạ giọt.
function wetMap(n = 256) {
  const R = seeded(8), h = new Float32Array(n * n), m = new Float32Array(n * n), d = new Uint8Array(n * n * 4), mod = (a) => (Math.floor(a) % n + n) % n;
  for (let i = 0; i < 120; i++) {
    const cx = R() * n, cy = R() * n, r = 1.6 + R() * R() * 8, e = 0.75 + R() * 0.5;
    for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) { const q = Math.hypot(x * e, y / e) / r; if (q < 1) { const j = mod(cy + y) * n + mod(cx + x), v = Math.sqrt(1 - q * q) * r * 0.32; if (v > h[j]) { h[j] = v; m[j] = Math.min(1, (1 - q) * 3); } } }
  }
  for (let k = 1; k < 5; k++) { const a = Math.floor(R() * 5) - 2 || 1, b = Math.floor(R() * 5) - 2 || 1, p = R() * TAU; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] += Math.sin((a * x + b * y) / n * TAU * k + p) * 0.55 / k; }
  const by = (v) => Math.max(0, Math.min(255, 127.5 + v * 60));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; d[i * 4] = by(h[y * n + (x + n - 1) % n] - h[y * n + (x + 1) % n]); d[i * 4 + 1] = by(h[((y + n - 1) % n) * n + x] - h[((y + 1) % n) * n + x]); d[i * 4 + 2] = m[i] * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export const FY = bowlY(1.08);
/** 0 = thành sân, 1 = cửa hố. */
export function pocketAt(a) { let k = 0; for (const p of POCKETS) { let d = Math.abs(a - p.a); if (d > Math.PI) d = TAU - d; k = Math.max(k, 1 - Math.min(1, Math.max(0, (d - p.hw + 0.035) / 0.07))); } return k * k * (3 - 2 * k); }
export const lipY = (a) => (FY + (pocketAt(a) > 0.5 ? 0.05 : 0.207)) * W;

export function bowlGeometry(rings, turns) { // rings, turns: bậc nhẹ dùng lưới thưa hơn
  const foot = TABLE_Y / W - FY;
  const wall = [[1.10, 0.012], [1.118, 0.045], [1.13, 0.10], [1.137, 0.155], [1.148, 0.185], [1.166, 0.203], [1.19, 0.21], [1.216, 0.208], [1.24, 0.195], [1.254, 0.17], [1.256, 0.14], [1.238, 0.118], [1.246, 0.02], [1.275, -0.14], [1.32, foot]];
  const hole = [[1.095, -0.004], [1.108, -0.03], [1.115, -0.075], [1.13, -0.11], [1.17, -0.128], [1.22, -0.132], [1.28, -0.13], [1.335, -0.115], [1.365, -0.07], [1.375, -0.01], [1.383, 0.03], [1.405, 0.048], [1.428, 0.036], [1.436, -0.06], [1.45, foot]];
  const fl = rings ? [...rings] : []; if (!rings) for (let i = 0; i <= 30; i++) fl.push(1.08 * Math.pow(i / 30, 0.8));
  const A = [], nt = turns || 300; for (let i = 0; i < nt; i++) A.push(i / nt * TAU);
  for (const p of POCKETS) for (const s of [-1, 1]) for (let k = -4; k <= 4; k += turns ? 2 : 1) A.push(((p.a + s * p.hw + k * 0.01) % TAU + TAU) % TAU);
  A.sort((x, y) => x - y); A.push(A[0] + TAU);
  const NP = fl.length + wall.length, pos = [], z = [], idx = [];
  for (const a of A) {
    const k = pocketAt(a > Math.PI ? a - TAU : a), ca = Math.cos(a), sa = Math.sin(a);
    for (const r of fl) { pos.push(ca * r * W, bowlY(r) * W, sa * r * W); z.push(0, k); }
    wall.forEach((p, i) => { const h = hole[i], r = p[0] + (h[0] - p[0]) * k, y = FY + p[1] + (h[1] - p[1]) * k; pos.push(ca * r * W, y * W, sa * r * W); z.push((i + 1) / wall.length, k); });
  }
  for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < NP - 1; j++) { const a = i * NP + j, b = a + NP; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aZ', new THREE.Float32BufferAttribute(z, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal, last = (A.length - 1) * NP;
  for (let j = 0; j < NP; j++) { const x = n.getX(j) + n.getX(last + j), y = n.getY(j) + n.getY(last + j), q = n.getZ(j) + n.getZ(last + j), l = Math.hypot(x, y, q) || 1; n.setXYZ(j, x / l, y / l, q / l); n.setXYZ(last + j, x / l, y / l, q / l); }
  if (n.getY(NP * 5 + 3) < 0) { for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } }
  for (let i = 0; i < A.length; i++) n.setXYZ(i * NP, 0, 1, 0);
  return g;
}
// Ánh sáng studio giải tích dùng chung: hai hộp đèn dài, chân trời, đèn phụ.
const ENV = /* glsl */`
uniform mediump vec3 uKeyC, uRimC;
mediump float sbox(mediump vec3 R, mediump vec3 d, mediump vec3 u, mediump vec3 v, mediump float a, mediump float b, mediump float s){ mediump float k=dot(R,d); if(k<=.02) return 0.; mediump vec2 p=vec2(dot(R,u),dot(R,v))/k; return smoothstep(a+s,a-s,abs(p.x))*smoothstep(b+s,b-s,abs(p.y)); }
mediump vec3 envc(mediump vec3 R, mediump float s){
  mediump vec3 c=mix(vec3(.012,.018,.032),vec3(.09,.13,.2),smoothstep(-.1,1.,R.y));
  c+=uKeyC*3.4*sbox(R,vec3(-.531,.797,-.289),vec3(.832,.555,.0),vec3(.16,-.24,-.957),.2,.52,.03+s);
  c+=uRimC*2.2*sbox(R,vec3(.62,.62,-.48),vec3(.612,.0,.79),vec3(.49,-.785,-.38),.46,.09,.025+s);
  { mediump vec3 d=vec3(-.26,.80,-.54), u=vec3(.951,.309,0.), v=vec3(.167,-.514,-.841); mediump float k=dot(R,d); if(k>.02){ mediump vec2 p=vec2(dot(R,u),dot(R,v))/k; p-=vec2(-.10,.03); mediump float w=smoothstep(.13+s,.13-s,abs(p.x))*smoothstep(.055+s*.7,.055-s*.7,abs(p.y)); w*=smoothstep(.0,.012+s*.5,abs(p.x)-.004); c+=mix(vec3(.8,.92,1.),uKeyC,.3)*5.*w; } }
  c+=mix(uKeyC,uRimC,.5)*.55*sbox(R,vec3(.1,.55,.83),vec3(1.,0.,0.),vec3(0.,.83,-.55),.8,.07,.05+s);
  return c; }`;

const BOWL_VS = /* glsl */`
attribute vec2 aZ; varying vec3 vP, vN; varying vec2 vZ; uniform vec3 uBr; uniform float uDip;
void main(){
  vec3 p=position; float a=atan(p.z,p.x), d=abs(a-uBr.x); if(d>3.14159) d=6.28319-d;
  float br=uBr.z*smoothstep(uBr.y+.03,uBr.y-.03,d)*step(.01,aZ.x)*(1.-aZ.y), jag=fract(sin(floor(a*38.)*12.9898)*43758.5)*.45;
  p.y=mix(p.y,${F((FY + 0.012) * W)}+jag*step(.2,aZ.x)*step(aZ.x,.75),br*step(aZ.x,.8));
  p.y-=uDip*(1.-min(1.,length(p.xz)/${F(W)}));
  vP=p; vN=normal; vZ=aZ; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const BOWL_FS = /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vZ;
uniform sampler2D uMap, uWet, uNoise, uLathe; uniform float uTime, uDim, uPulse; uniform vec3 uShade, uBody, uLit, uEdge, uLed, uRailC, uRunC, uKeyD; uniform vec4 uRun;
uniform vec4 uL[6]; uniform vec3 uLc[6]; uniform vec4 uW[4]; uniform vec4 uT[6]; uniform vec3 uTc[6], uTk[6];
${ENV}
void main(){
  vec3 N=normalize(vN), Vw=normalize(cameraPosition-vP);
  float r=length(vP.xz)/${F(W)}, an=atan(vP.z,vP.x), fl=step(vZ.x,.02), wallk=smoothstep(0.,.06,vZ.x); vec2 rd=vP.xz/max(length(vP.xz),.001);
  vec4 m=texture2D(uMap,vP.xz/${F(W * 2.24)}+.5); vec2 bn=(m.rg-.502)*.7*(1.-wallk);
  vec4 w=texture2D(uWet,vP.xz*.085+vec2(0.,an*.2*wallk)); vec2 wn=(w.rg-.502)*2.; float drop=w.b*smoothstep(.45,1.05,r)*(1.-smoothstep(.7,.8,vZ.x));
  N.xz+=bn*.55+wn*mix(.035,.42,drop);
  // sóng va đập bẻ pháp tuyến nên vệt phản chiếu cong theo
  for(int i=0;i<4;i++){ vec4 q=uW[i]; if(q.w<=0.) continue; vec2 d=vP.xz-q.xy; float l=length(d), b=(l-q.z)/(.16+q.z*.07), g=exp(-b*b); N.xz+=d/max(l,.01)*b*g*q.w*.3; }
  N=normalize(N); vec3 R=reflect(-Vw,N); float nv=max(dot(N,Vw),0.), sch=pow(1.-nv,4.5), fr=.42+.55*sch;
  float df=max(dot(N,uKeyD),0.), dep=smoothstep(.05,1.02,r);
  vec3 base=mix(uShade,uBody,dep*dep);
  base=mix(base,uLit,clamp(pow(df,3.)*.30*(.4+.6*dep)+.35*wallk*smoothstep(0.,.35,vZ.x)*(1.-smoothstep(.75,1.,vZ.x)),0.,1.));
  base+=uEdge*pow(1.-nv,3.)*.16; base*=.86+.28*texture2D(uNoise,vP.xz*.045).g;
  base*=mix(1.,.62,smoothstep(.96,1.075,r)*(1.-wallk)); base*=1.-.75*smoothstep(.75,1.,vZ.x);
  float outk=smoothstep(.72,.8,vZ.x); if(outk>0.){ float rb=abs(fract(an*7.6394)-.5)*2., gv=smoothstep(.10,.0,abs(rb-.12)), pn=smoothstep(.1,.16,rb); base*=mix(1.,.45+.75*pn-.35*gv,outk*smoothstep(.8,.86,vZ.x)); base+=uEdge*.05*outk*smoothstep(.05,.0,abs(rb-.17)); base+=uLed*.5*smoothstep(.010,.0,abs(vZ.x-.835))*pn; }
  float eb=m.b*(1.-wallk); base=mix(base,uLit*.8,eb*.2);
  // kim loại: phần khuếch tán lùi xuống, màu nằm ở ánh phản chiếu; vân tiện đồng tâm
  mediump float lathe=texture2D(uLathe,vec2(r*.78125,.5)).r; base=mix(base,vec3(dot(base,vec3(.3,.55,.15)))*vec3(1.05,1.1,1.25),.34)*(.55+.3*lathe)*mix(1.,.95,wallk);
  // bóng thành sân đổ xuống lòng (đèn chính chiếu từ trái trước)
  float lipS=smoothstep(.86,1.08,length(vP.xz/${F(W)}+uKeyD.xz*.12))*max(0.,dot(rd,normalize(uKeyD.xz)))*(1.-wallk); base*=1.-.55*lipS;
  // bóng đổ, bóng tiếp xúc và ảnh phản chiếu của từng con quay
  float sh=1., amb=1.; vec3 refl=vec3(0.); float rm=0.;
  for(int i=0;i<NT;i++){
    vec4 t=uT[i]; if(t.w<=0.) continue; float h=max(0.,t.y-vP.y-.72); vec2 c=t.xz-uKeyD.xz/uKeyD.y*(h+.7)*.8;
    float d=length(vP.xz-c)/t.w, sf=.16+h*.13; sh*=1.-(.78/(1.+h*.22))*smoothstep(1.02+sf,.92-sf,d);
    float dc=length(vP.xz-t.xz)/t.w; amb*=1.-.55*smoothstep(1.35,.1,dc)/(1.+h*1.6);
    if(R.y>.02&&fl>.5){ float q=(t.y-vP.y)*.08/R.y; vec2 hp=vP.xz+R.xz*q-t.xz; float e=length(hp)/t.w, k=smoothstep(.96,.34,e)*1.15*exp(-q*.13); refl+=uTc[i]*k; rm=max(rm,k); }
  }
  base*=mix(1.,sh,.9)*amb;
  vec3 tint=mix(clamp(uLit*1.25+.06,0.,1.),vec3(1.),sch); vec3 spec=envc(R,.10+.12*m.a+.05*lathe)*fr*tint*mix(.55,1.,sh); vec3 H=normalize(uKeyD+Vw);
  // vệt sáng hình nan quạt của thép tiện vòng
  vec3 Tg=vec3(-rd.y,0.,rd.x); float th=dot(Tg,H), ndh=max(dot(N,H),0.), e1=exp(-22.*th*th), q1=length(H.xz-Tg.xz*th), an2=e1*e1; an2*=an2*pow(max(0.,1.-q1*q1),7.);
  spec+=uKeyC*an2*(.10+.5*m.a+.5*lathe)*.8*mix(tint,vec3(1.),.35)*sh*(1.-wallk)*smoothstep(.03,.2,r); { vec3 H2=normalize(vec3(.45,.42,-.79)+Vw); float t2=dot(Tg,H2); spec+=(uKeyC*e1*.20+vec3(.5,.62,.9)*exp(-t2*t2*26.)*.15)*(.25+.75*lathe)*sh*(1.-wallk)*smoothstep(.02,.3,r); } spec+=uKeyC*pow(ndh,420.)*1.5*sh;
  vec3 c=base+spec*(1.-rm*.8)*.55+refl*(.05+fr*.7); { float touch=0.; for(int i=2;i<4;i++){ vec4 t=uT[i]; if(t.w<0.){ float q=length(vP.xz-t.xz)/-t.w; touch=max(touch,t.y*smoothstep(1.,.12,q)); } } c*=1.-.86*touch; } // bóng ngay chỗ mũi hay vành chạm sàn: uT[2], uT[3] = (x, đậm, z, -bán kính)
  // đèn hắt của cú va
  vec3 lt=vec3(0.);
  for(int i=0;i<6;i++){ vec3 lc=uLc[i]; if(lc.r+lc.g+lc.b<.004) continue; vec4 l=uL[i]; vec3 d=l.xyz+vec3(0.,.35,0.)-vP; float q=length(d), a=max(0.,1.-q/l.w); a*=a; vec3 Ld=d/max(q,.01); lt+=lc*(a*(.035+base*1.9)*(.35+.65*max(dot(N,Ld),0.))*mix(.35,1.,amb)+pow(max(dot(R,Ld),0.),22.)*a*.9*(.6+drop)); }
  c+=lt; 
  // vạch LED chân thành sân, vệt chạy ray, cửa hố
  float pk=vZ.y, led=smoothstep(.012,0.,abs(vZ.x-.115))*(1.-pk), d2=mod(an-uRun.x+3.14159,6.28319)-3.14159; d2*=uRun.y; float run=smoothstep(-1.5,0.,d2)*step(d2,.06)*uRun.z;
  c+=uLed*led*(.55+uPulse*2.2)+uRunC*(led*4.+smoothstep(.024,0.,abs(r-.935))*(1.-wallk)*1.3)*run*run;
  float sill=smoothstep(.985,1.,r)*smoothstep(1.092,1.08,r)*smoothstep(.55,.95,pk), chev=step(.5,fract(r*26.+abs(fract(an*7.64)-.5)*1.4));
  c=mix(c,uRailC*(.035+.34*chev*(.55+.45*sin(uTime*3.-r*60.))+uPulse*.5),sill*.85*sh);
  c=mix(c,vec3(.004,.006,.012)+spec*.35+uRailC*.035*smoothstep(.55,.1,abs(vZ.x-.36)),smoothstep(.02,.12,vZ.x)*smoothstep(.62,.5,vZ.x)*smoothstep(.55,.9,pk));
  c*=1.-uDim*.88; gl_FragColor=vec4(c,1.); ${OUT}
}`;

/** Các khối của một con quay trên bàn; mix: 0 màu một, 1 màu hai, 2 thép. */
export function crowdParts(blades, kk) {
      const parts = [], add = (g, mix) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); parts.push({ g: q, mix }); };
      const lathe = (p, s = 18) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), s), sh = new THREE.Shape();
      for (let i = 0; i <= 54; i++) { const a = i / 54 * TAU, f = (a * blades / TAU) % 1, r = kk === 0 ? 0.76 + 0.24 * Math.pow(1 - f, 0.6) : kk === 1 ? 0.84 + 0.16 * (f < 0.55 ? 1 : f < 0.62 ? 0.4 : 0) : 0.82 + 0.18 * (1 - f); if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      const ring = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 1, curveSegments: 1 }); ring.rotateX(-Math.PI / 2); ring.translate(0, -0.08, 0); add(ring, 0);
      add(lathe([[0.74, 0.11], [0.72, 0.155], [0.66, 0.155], [0.64, 0.11]], 24), 2); add(lathe([[0.6, 0.12], [0.55, 0.17], [0.4, 0.19], [0.38, 0.14]]), 1); add(lathe([[0.36, 0.14], [0.33, 0.27], [0.2, 0.33], [0.001, 0.35]], 12), kk === 2 ? 2 : 1); add(lathe([[0.13, 0.33], [0.1, 0.36], [0.001, 0.37]], 6), 0);
      add(lathe([[0.72, -0.12], [0.7, -0.28], [0.35, -0.32], [0.3, -0.5], [0.12, -0.6], [0.03, -0.74]], 14), 2);
      return parts;
}

/** Vân tiện chỉ phụ thuộc bán kính nên tính sẵn thành một dải 1024 điểm: một lần tra thay cho hai. */
let LATHE = null;
function latheMap(n = 1024) {
  if (LATHE) return LATHE; const N = noiseTexture().image, w = N.width, d = new Uint8Array(n), K = 8, at = (u, row, c) => { u = ((u % 1) + 1) % 1 * w - 0.5; const i = Math.floor(u), f = u - i, y = Math.floor(row * w) * w; return (N.data[(y + (i + w) % w) * 4 + c] * (1 - f) + N.data[(y + (i + 1) % w) * 4 + c] * f) / 255; };
  for (let i = 0; i < n; i++) { let v = 0; for (let k = 0; k < K; k++) { const r = (i + (k + 0.5) / K) / n * 1.28; v += at(r * 3.1, 0.37, 1) * 0.6 + at(r * 11, 0.71, 0) * 0.4; } v = Math.max(0, Math.min(1, (v / K - 0.28) / 0.44)); d[i] = Math.round(v * v * (3 - 2 * v) * 255); }
  LATHE = new THREE.DataTexture(d, n, 1, THREE.RedFormat); LATHE.minFilter = THREE.LinearMipmapLinearFilter; LATHE.magFilter = THREE.LinearFilter; LATHE.generateMipmaps = true; LATHE.needsUpdate = true; return LATHE;
}

export class Arena {
  constructor(scene, renderer, { theme = 'toyshop', quality = 'mid' } = {}) {
    setSurface(theme); // tiếng của mặt sân đi theo sân
    this.scene = scene; this.quality = quality; this.T = THEMES[theme] || THEMES.toyshop; this.theme = theme; this.group = new THREE.Group(); this.group.name = 'arena'; scene.add(this.group);
    this.pulse = 0; this.dipV = 0; this.dipX = 0; this.hopK = 0; this.win = -1; this.moving = 0; this.time = 0; if (this.T.wear) { this.T.wear(this, renderer, { FY, KEY, RIM }); return; }
    const T = this.T, v4 = (n, x = 0, y = 0, z = 0, w = 0) => ({ value: Array.from({ length: n }, () => new THREE.Vector4(x, y, z, w)) }), cs = (n, k) => ({ value: Array.from({ length: n }, () => new THREE.Color(k, k, k)) });
    this.u = {
      uTime: { value: 0 }, uMap: { value: bowlMap(quality !== 'low' ? 1024 : 512) }, uWet: { value: wetMap() }, uNoise: { value: noiseTexture() }, uLathe: { value: latheMap() },
      uShade: { value: lin(T.shade) }, uBody: { value: lin(T.body) }, uLit: { value: lin(T.lit) }, uEdge: { value: lin(T.edge) }, uKeyC: { value: lin(T.key) }, uRimC: { value: lin(T.rim) }, uLed: { value: lin(T.led) }, uRailC: { value: lin(T.rail) }, uTable: { value: lin(T.table) }, uLine: { value: lin(T.line) },
      uL: v4(6), uLc: cs(6, 0), uW: v4(4), uT: v4(6, 0, -99), uTc: cs(6, 0.3), uTk: cs(6, 0.3),
      uDim: { value: 0 }, uBr: { value: new V3() }, uRun: { value: new THREE.Vector4(0, 1, 0, 0) }, uRunC: { value: new THREE.Color(1, 1, 1) }, uPulse: { value: 0 }, uDip: { value: 0 }, uHop: { value: 0 }, uWin: { value: -1 }, uKeyD: { value: KEY },
    };
    this.bowl = new THREE.Mesh(bowlGeometry(), new THREE.ShaderMaterial({ uniforms: this.u, defines: { NT: quality === 'low' ? 2 : 5 }, vertexShader: BOWL_VS, fragmentShader: BOWL_FS }));
    this.bowl.name = 'bowl'; this.group.add(this.bowl);
    this._rail(); this._table(); this._crowd({ low: 44, mid: 96, high: 130 }[quality] || 96); this._background();
    // Đèn cho con quay (vật liệu chuẩn của three)
    this.env = makeEnv(renderer, { warm: T.key, cool: T.rim }); scene.environment = this.env;
    this.sun = new THREE.DirectionalLight(T.key, 2.0); this.sun.position.copy(KEY).multiplyScalar(20); this.back = new THREE.DirectionalLight(T.rim, 2.0); this.back.position.copy(RIM).multiplyScalar(20);
    scene.add(this.sun, this.back);
  }
  _rail() {
    const g = [], N = 150, w = 0.05 * W, base = new THREE.LatheGeometry([[0.912, 0.0005], [0.915, 0.0062], [0.955, 0.0095], [0.958, 0.002]].map(([r, y]) => new THREE.Vector2(r * W, (bowlY(r) + y) * W)), 180);
    base.deleteAttribute('uv'); g.push(base.toNonIndexed());
    for (let i = 0; i < N; i++) { const b = new THREE.BoxGeometry(w * 0.72, 0.075, 0.12); b.deleteAttribute('uv'); b.rotateZ(Math.atan(0.36)); b.translate(0.934 * W, (bowlY(0.934) + 0.0125) * W, 0); b.rotateY(-i / N * TAU); g.push(b.toNonIndexed()); }
    this.rail = new THREE.Mesh(mergeGeometries(g, false), new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, vertexShader: 'varying vec3 vP, vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vP, vN; uniform vec3 uRailC, uRunC, uKeyD; uniform vec4 uRun; uniform float uDim; uniform vec4 uL[6]; uniform vec3 uLc[6]; uniform vec4 uT[6]; ${ENV}
        void main(){ vec3 N=normalize(vN); if(N.y<0.) N=-N; vec3 Vw=normalize(cameraPosition-vP), R=reflect(-Vw,N); float df=max(dot(N,uKeyD),0.); float th=smoothstep(.0,.05,vP.y-(${F(bowlY(0.934) * W)}+.055)); vec3 c=mix(vec3(.018,.022,.03),uRailC*(.03+.26*df),th)+envc(R,.1)*(.06+.5*pow(1.-max(dot(N,Vw),0.),4.));
          float s=1.; for(int i=0;i<2;i++){ vec4 t=uT[i]; if(t.w>0.) s*=1.-.6*smoothstep(1.2,.7,length(vP.xz-t.xz+uKeyD.xz*.8)/t.w); } c*=s;
          for(int i=0;i<6;i++){ float a=max(0.,1.-length(uL[i].xyz-vP)/max(uL[i].w,.01)); c+=uLc[i]*a*a*.5*(uRailC+.2); }
          float d=mod(atan(vP.z,vP.x)-uRun.x+3.14159,6.28319)-3.14159; d*=uRun.y; float run=smoothstep(-1.7,0.,d)*step(d,.05)*uRun.z; c+=(uRunC*1.6+uRailC*.4)*run*run; c*=1.-uDim*.85; gl_FragColor=vec4(c,1.); ${OUT} }` }));
    this.rail.name = 'rail'; this.group.add(this.rail);
  }
  _table() {
    const g = new THREE.CircleGeometry(75, 48); g.rotateX(-Math.PI / 2);
    this.table = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: `varying vec3 vP; void main(){ vP=position; vP.y+=${F(TABLE_Y)}; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fragmentShader: `varying vec3 vP; uniform sampler2D uNoise; uniform vec3 uTable, uLine, uKeyC, uRimC; uniform float uDim, uWin; uniform vec4 uL[6]; uniform vec3 uLc[6];
        void main(){ float r=length(vP.xz); vec2 q=vP.xz; float n=texture2D(uNoise,q*.9).a, n2=texture2D(uNoise,q*.05).r; vec3 c=uTable*(.42+.35*n+.5*n2);
          float d=abs(fract((q.x+q.y)*.085)-.5); c+=uLine*.045*smoothstep(.2,.17,d)*smoothstep(11.,16.,r)*(1.-smoothstep(22.,30.,r)); c+=uLine*(.22*smoothstep(.09,.05,abs(r-11.15))+.10*smoothstep(.05,.02,abs(r-11.55)));
          vec2 pq=q-vec2(-3.,-2.); float pool=exp(-dot(pq,pq)*.0042); c*=(.2+1.35*pool)*(uKeyC*.35+.65);
          c*=mix(.12,1.,smoothstep(8.6,12.6,length(q-vec2(1.5,-1.)))); c+=uRimC*.012*smoothstep(26.,50.,r);
          for(int i=0;i<6;i++){ float a=max(0.,1.-length(uL[i].xz-q)/max(uL[i].w*2.2,.01)); c+=uLc[i]*a*a*.045*(.4+n); }
          float wv=uWin<0.?0.:exp(-pow((r-uWin)*.45,2.)); c+=uLine*wv*.35; c*=1.-uDim*.9; gl_FragColor=vec4(c,1.); ${OUT} }` }));
    this.table.name = 'table'; this.group.add(this.table);
  }
  _crowd(N, own) { // own: { mat, geo(blades, kk) } của bậc nhẹ
    const R = seeded(19), P = ['#e23b3b', '#ff8a1f', '#ffc93c', '#5ecb4a', '#21b7c9', '#2f6fe0', '#8a45d8', '#f05fa6', '#e9edf2', '#c9a24a', '#22c79a', '#4a55c9'];
    const kinds = own ? [3, 5, 9].map(own.geo) : [3, 5, 9].map((blades, kk) => { const parts = crowdParts(blades, kk); for (const q of parts) q.g.setAttribute('aX', new THREE.Float32BufferAttribute(new Float32Array(q.g.attributes.position.count).fill(q.mix), 1)); return mergeGeometries(parts.map((q) => q.g), false); });
    const mat = own?.mat || new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, vertexShader: `attribute float aX; attribute vec3 aC1, aC2; attribute float aS; varying vec3 vN, vP, vC; varying float vM; uniform float uHop, uTime;
        void main(){ vec4 p=instanceMatrix*vec4(position,1.); p.y+=uHop*(.5+aS)*abs(sin(aS*20.+uTime*14.)); vP=p.xyz; vN=mat3(instanceMatrix)*normal; vC=aX<.5?aC1:aX<1.5?aC2:vec3(.16,.17,.2); vM=aX; gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: `varying vec3 vN, vP, vC; varying float vM; uniform float uDim, uWin; uniform vec3 uKeyD; uniform vec4 uL[6]; uniform vec3 uLc[6]; ${ENV}
        void main(){ vec3 N=normalize(vN), Vw=normalize(cameraPosition-vP); if(dot(N,Vw)<0.) N=-N; vec3 R=reflect(-Vw,N); float df=max(dot(N,uKeyD),0.), r=length(vP.xz), ao=smoothstep(${F(TABLE_Y - 0.1)},${F(TABLE_Y + 0.9)},vP.y);
          vec3 c=vC*(.05+.55*df)*(.35+.65*ao)*uKeyC; c+=envc(R,.12)*(.05+.35*pow(1.-max(dot(N,Vw),0.),4.)+step(1.5,vM)*.25); vec2 pq=vP.xz-vec2(-3.,-2.); c*=(.22+.8*exp(-dot(pq,pq)*.0040))*.72;
          for(int i=0;i<6;i++){ float a=max(0.,1.-length(uL[i].xz-vP.xz)/max(uL[i].w*2.4,.01)); c+=uLc[i]*a*a*(vC+.05)*.45; }
          float wv=uWin<0.?0.:exp(-pow((r-uWin)*.45,2.)); c+=(vC*2.2+.1)*wv; float lm=dot(c,vec3(.3,.6,.1)); c=mix(vec3(lm),c,.55)*.5; c*=1.-uDim*.9; gl_FragColor=vec4(c,1.); ${OUT} }` });
    // Xếp hàng lỏng quanh bát, dày ở sau và trước, đa số nằm nghiêng tựa mép như con quay thật.
    const spots = [];
    for (let j = 0, z = -27; z <= 20; z += 1.95, j++) for (let x = -25; x <= 25; x += 2.12) {
      const X = x + (j % 2 ? 1.06 : 0) + (R() - 0.5) * 0.62, Z = z + (R() - 0.5) * 0.62, r = Math.hypot(X, Z), min = Z < 0 && Math.abs(Math.atan2(X, -Z)) < 1.6 ? 11.9 : 10.9;
      if (r >= min && r <= 27) spots.push([X, Z, (Math.abs(X) > 11 ? Math.abs(X) * 0.55 : 0) + (Z < 0 ? -Z * 0.55 : Z * 0.7) + R() * 5.5]);
    }
    spots.sort((a, b) => a[2] - b[2]); spots.length = Math.min(N, spots.length); this.crowd = [];
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), UP = new V3(0, 1, 0), ax = new V3(), p = new V3(), s = new V3(), C = new THREE.Color();
    const put = (arr, i, hex) => { C.set(hex); const g = C.r * 0.3 + C.g * 0.6 + C.b * 0.1; arr[i * 3] = g + (C.r - g) * 0.92; arr[i * 3 + 1] = g + (C.g - g) * 0.92; arr[i * 3 + 2] = g + (C.b - g) * 0.92; };
    kinds.forEach((g, k) => {
      const mine = spots.filter((_, i) => i % 3 === k), m = new THREE.InstancedMesh(g, mat, mine.length), c1 = new Float32Array(mine.length * 3), c2 = c1.slice(), sd = new Float32Array(mine.length);
      mine.forEach(([x, z], i) => {
        const sc = 0.8 + R() * 0.22; Q.setFromAxisAngle(UP, R() * TAU); let y = TABLE_Y + 0.74 * sc;
        if (R() < 0.72) { const a = R() * TAU, t = 0.62; Q.premultiply(Q2.setFromAxisAngle(ax.set(Math.cos(a), 0, Math.sin(a)), t)); y = TABLE_Y + sc * (Math.sin(t) * 0.98 - 0.02); }
        M.compose(p.set(x, y, z), Q, s.setScalar(sc)); m.setMatrixAt(i, M); const a = Math.floor(R() * P.length), b = (a + 1 + Math.floor(R() * (P.length - 1))) % P.length; put(c1, i, P[a]); put(c2, i, P[b]); sd[i] = R();
        this.crowd.push({ m, i, x, y, z, sc, v: new V3(), av: 0, ax: new V3(1, 0, 0), q: Q.clone(), live: false });
      });
      g.setAttribute('aC1', new THREE.InstancedBufferAttribute(c1, 3)); g.setAttribute('aC2', new THREE.InstancedBufferAttribute(c2, 3)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(sd, 1)); m.frustumCulled = false; m.name = 'crowd' + k; this.group.add(m);
    });
    if (own) return; // bóng dưới từng con đã nằm trong tấm nướng
    // Bóng tiếp xúc dưới từng con: một lượt vẽ.
    const sg = new THREE.PlaneGeometry(2, 2); sg.rotateX(-Math.PI / 2);
    const sm = new THREE.InstancedMesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; void main(){ float r=length(v); gl_FragColor=vec4(0.,0.,0.,.72*smoothstep(1.,.35,r)); }' }), this.crowd.length);
    this.crowd.forEach((o, i) => { M.makeScale(o.sc * 1.35, 1, o.sc * 1.2); M.setPosition(o.x + 0.3, TABLE_Y + 0.02, o.z - 0.2); sm.setMatrixAt(i, M); }); sm.frustumCulled = false; sm.renderOrder = -1; sm.name = 'crowdShadow'; this.group.add(sm);
  }
  _background() {
    const T = this.T, c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), R = seeded(this.theme.length * 7);
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, T.bg[1]); gr.addColorStop(0.55, T.bg[0]); gr.addColorStop(1, T.bg[1]); g.fillStyle = gr; g.fillRect(0, 0, 512, 256); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 70; i++) { const x = R() * 512, y = 40 + R() * 130, r = 5 + R() * 22, q = g.createRadialGradient(x, y, 0, x, y, r); g.globalAlpha = 0.1 + R() * 0.3; q.addColorStop(0, T.bg[2 + (i % 2)]); q.addColorStop(0.8, T.bg[2 + (i % 2)]); q.addColorStop(1, 'transparent'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.bgU = { t: { value: t }, uDim: this.u.uDim, k: { value: 1 } };
    // nền luôn đứng sau trục nhìn: trụ kín, ảnh lặp gương hai lần quanh vòng
    this.bg = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 60, 48, 1, true), new THREE.ShaderMaterial({ uniforms: this.bgU, side: THREE.BackSide, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position+vec3(0.,29.,0.),1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform float uDim, k; void main(){ float x=abs(fract(vUv.x*2.+.25)*2.-1.), h=vUv.y*60., y=.36+h/33.; vec3 c=texture2D(t,vec2(x,clamp(y,.01,.985))).rgb*k; c*=smoothstep(-.5,2.6,h)*smoothstep(27.,17.,h); gl_FragColor=vec4(c*(1.-uDim*.9),1.); ${OUT} }` }));
    this.bg.renderOrder = -5; this.bg.name = 'bg'; this.group.add(this.bg);
  }
  async load() {
    const url = new URL(`../../art/arena-${this.theme}.webp`, import.meta.url).href;
    await new Promise((ok) => {
      const im = new Image(); im.onerror = ok; setTimeout(ok, 4000);
      im.onload = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 576; const g = c.getContext('2d'); g.filter = 'blur(2.5px)'; g.drawImage(im, -8, -8, 1040, 592); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.bgU.t.value.dispose(); this.bgU.t.value = t; ok(); };
      im.src = url;
    });
  }
  setLight(i, p, c, r, k) { this.u.uL.value[i].set(p.x, p.y, p.z, r); this.u.uLc.value[i].setRGB(c.r * k, c.g * k, c.b * k); }
  setWave(i, x, z, r, k) { this.u.uW.value[i].set(x, z, r, k); }
  setDim(k) { this.u.uDim.value = k; }
  /** Bóng và ảnh phản chiếu: 0,1 là hai con quay; 2..4 dành cho phân thân, thiên thạch (V2 dùng được). r = 0 để tắt. */
  /** Bóng tiếp xúc của con quay i: tâm chỗ chạm, bán kính, độ đậm 0..1. */
  setTouch(i, x, z, r, k) { this.u.uT.value[2 + i].set(x, k, z, k > 0.01 ? -r : 0); }
  setTop(i, p, r, cRing, cCore) { const v = this.u.uT.value[i]; if (!p || !r) { v.w = 0; return; } v.set(p.x, p.y, p.z, r); if (cRing) this.u.uTc.value[i].copy(cRing); if (cCore) this.u.uTk.value[i].copy(cCore); }
  /** Vệt sáng chạy theo ray: góc hiện tại, chiều chạy ±1, độ sáng, màu. */
  run(a, dir, k, c) { this.u.uRun.value.set(a, dir, k, 0); if (c) this.u.uRunC.value.copy(c); }
  /** Lỗ thủng trên thành: k 0..1. */
  breach(a, hw, k) { this.u.uBr.value.set(a, hw, k); }
  hit(k) { this.pulse = Math.min(1, this.pulse + k); }
  dip(k) { this.dipV -= k * 12; } // lòng bát lún rồi rung tắt dần
  hop(k) { this.hopK = k; }
  winWave() { this.win = 9; }
  /** Đồ trên bàn bị con quay văng trúng thì ngã. */
  knock(x, z, r, power = 1) {
    let n = 0;
    for (const o of this.crowd) { const dx = o.x - x, dz = o.z - z, d = Math.hypot(dx, dz); if (d < r && !o.live) { o.live = true; o.v.set(dx / (d + 0.1) * (2 + 4 * power), 3.2 + 2 * power * (1 - d / r), dz / (d + 0.1) * (2 + 4 * power)); o.ax.set(dz, 0, -dx).normalize(); o.av = 6 + 5 * power; n++; } }
    this.moving += n; return n;
  }
  update(dt, real) {
    this.time += dt; this.u.uTime.value = this.time; this.pulse *= Math.exp(-dt * 5); this.u.uPulse.value = this.pulse;
    const h = Math.min(dt, 0.02); this.dipV += (-this.dipX * 3200 - this.dipV * 9) * h; this.dipX += this.dipV * h; if (Math.abs(this.dipX) > 0.25) { this.dipX *= 0.7; this.dipV *= 0.7; } this.u.uDip.value = -this.dipX;
    this.hopK *= Math.exp(-dt * 6); this.u.uHop.value = this.hopK < 0.003 ? 0 : this.hopK;
    if (this.win >= 0) { this.win += real * 16; if (this.win > 45) this.win = -1; this.u.uWin.value = this.win; }
    if (this.stir) this.stir(dt); else if (this.moving > 0) for (const o of this.crowd) if (o.live) {
      o.v.y -= 22 * dt; o.x += o.v.x * dt; o.y += o.v.y * dt; o.z += o.v.z * dt; QQ.setFromAxisAngle(o.ax, o.av * dt); o.q.premultiply(QQ); const f = TABLE_Y + 0.55 * o.sc;
      if (o.y < f) { o.y = f; o.v.y *= -0.35; o.v.x *= 0.7; o.v.z *= 0.7; o.av *= 0.6; if (Math.abs(o.v.y) < 0.4) { o.live = false; this.moving--; } }
      MM.compose(PP.set(o.x, o.y, o.z), o.q, SS.setScalar(o.sc)); o.m.setMatrixAt(o.i, MM); o.m.instanceMatrix.needsUpdate = true;
    }
  }
  reset() { this.breach(0, 0, 0); this.run(0, 1, 0); this.win = -1; this.u.uWin.value = -1; for (let i = 0; i < 6; i++) this.setTop(i); }
  dispose() {
    this.group.traverse((m) => { m.geometry?.dispose(); m.material?.dispose?.(); }); this.group.removeFromParent(); this.env.dispose();
    this.u.uMap.value.dispose(); this.u.uWet.value.dispose(); this.bgU.t.value.dispose(); this.sun.removeFromParent(); this.back.removeFromParent(); this.scene.environment = null;
  }
}
const QQ = new THREE.Quaternion(), MM = new THREE.Matrix4(), PP = new V3(), SS = new V3();
