// Kho hiệu ứng của trận đấu. Mọi hạt được ghi MỘT lần lúc sinh vào bộ đệm vòng, vị trí do shader giải theo uTime,
// nên lúc chạy không cấp phát và khi hit-stop chỉ cần cho đồng hồ fx chạy chậm. API đầy đủ: docs/VIEW.md mục Fx.
//
// ── Cho người viết beasts.js / sigfx.js ─────────────────────────────────────────────────────────────
// battle.js gọi:  new BeastFx(fx, { sides:[{core, el, spec}, {…}] });  await beast.load();            (load có thể vắng)
//                 beast.on(e, ctx) → trả true nếu đã tự lo hình cho sự kiện (ult ulthit meteor clones clonehit wallbreak wallfix)
//                 beast.update(dt)  mỗi khung, dt theo đồng hồ fx;  beast.reset();  beast.dispose()           (đều có thể vắng)
//                 SIG[name]?.(fx, ctx)  cho sự kiện fx; SIG['shot-'+kind] hoặc SIG.shot, SIG['hit-'+kind] hoặc SIG.shothit, SIG.bolt
// ctx (dùng lại giữa các lần gọi, đừng giữ tham chiếu): { e, side, me, foe, p, q, color, foeColor, part, tier, power, match, view }
//   me/foe = fx.top(side)  p/q = Vector3 vị trí mình / đối thủ (tâm con quay)  color = fx.color(side)  part = part của sim (có .def .tier .at) hoặc null
//   ctx.partPos(out) → Vector3 vị trí part đó ngoài thế giới lúc này
// Thêm ngoài hợp đồng: fx.after(giây, fn)  fx.floorY(x, z)  fx.W  fx.toWorld(x, y, z, out)  fx.foePos(side)  mọi lệnh hạt nhận `delay`.
// fx.color(side) = { core, mid, dark, el } đều là THREE.Color (tuyến tính). Màu truyền vào có thể là '#hex' hoặc THREE.Color.
import * as THREE from '../../vendor/three.module.min.js';
import { bowlY, TOP_A } from '../sim/physics.js';
import { ELEMENTS } from '../data/parts.js';

export const W = 7.2, TOP = TOP_A * W; // TOP: bán kính một con quay ngoài thế giới
const TAU = Math.PI * 2, V = THREE.Vector3;
const UP = new V(0, 1, 0), T0 = new V(), T1 = new V(), T2 = new V(), T3 = new V(), T4 = new V(), Q0 = new THREE.Quaternion(), S0 = new V(), M0 = new THREE.Matrix4();
const CC = new Map();
export const col = (c) => { if (c && c.isColor) return c; let k = CC.get(c); if (!k) { k = new THREE.Color(c || '#ffffff'); CC.set(c, k); } return k; };
const num = (v, d) => (v === undefined ? d : v);

export const PALETTE = Object.fromEntries(Object.entries(ELEMENTS).map(([k, e]) => [k, { el: k, core: new THREE.Color(e.hot), mid: new THREE.Color(e.color), dark: new THREE.Color(e.deep), hex: e.color }]));
const HOT = ['#fff6d8', '#ffb03a', '#b8320a'];

const LIMITS = {
  low: { sparks: 512, soft: 48, arcs: 16, segs: 96, ribbons: 16, samples: 18, decals: 4, chips: 10, k: 0.45 },
  mid: { sparks: 2048, soft: 128, arcs: 28, segs: 256, ribbons: 28, samples: 28, decals: 6, chips: 20, k: 1 },
  high: { sparks: 4096, soft: 220, arcs: 40, segs: 384, ribbons: 32, samples: 40, decals: 8, chips: 34, k: 1.6 },
};
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
/** Vùng sạch: hiệu ứng nào đè lên thân con quay thì tự mờ, để lúc nào cũng thấy hai con quay. xy tâm, z bán kính (điểm ảnh của khung vẽ). */
export const CLEAR = { uClr: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uClrK: { value: 0.25 } };
/** Linh thú có mức mờ riêng: lúc trồi lên thì hiện trọn, đánh xong thì trong dần để lộ con quay. */
export const CLEAR_B = { uClr: CLEAR.uClr, uClrK: { value: 1 } };
/** Gắn vùng sạch vào một vật liệu đã dựng sẵn (trước khi biên dịch). */
export const maskMat = (m) => { if (!m.isShaderMaterial || m.uniforms.uClrK || !m.fragmentShader.includes('#include <tonemapping_fragment>')) return; Object.assign(m.uniforms, CLEAR_B); m.fragmentShader = CLEAR_FS + m.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor*=clr();\n#include <tonemapping_fragment>'); m.needsUpdate = true; };
export const CLEAR_FS = 'uniform vec4 uClr[2]; uniform float uClrK; float clr(){ float k=1.; for(int i=0;i<2;i++){ vec4 c=uClr[i]; if(c.z>0.) k*=mix(uClrK,1.,smoothstep(.62,1.2,length((gl_FragCoord.xy-c.xy)/vec2(c.z,c.z*.74)))); } return k; }\n';
const HIDE = 'gl_Position=vec4(2.,2.,2.,1.);';

// ───── ảnh nhiễu dùng chung (R fbm mịn, G fbm thô, B cạnh voronoi, A hạt) và tập hình hạt mềm
let NOISE_TEX = null, ATLAS = null;
function rnd(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Các hàm sinh ảnh nhiễu nhả nhịp giữa chừng: gọi thẳng thì chạy một mạch (`whole`), nền thì chạy theo miếng (`warmTextures`). */
const whole = (it) => { let v; do v = it.next(); while (!v.done); return v.value; };
function* fbmGrid(n, base, oct, seed) {
  const out = new Float32Array(n * n), R = rnd(seed); let amp = 1, tot = 0;
  for (let o = 0, f = base; o < oct; o++, f *= 2) {
    const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = R();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const u = x / n * f, v = y / n * f, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), i1 = (i + 1) % f, j1 = ((j + 1) % f) * f, j0 = j * f;
      out[y * n + x] += amp * ((g[j0 + i] * (1 - p) + g[j0 + i1] * p) * (1 - q) + (g[j1 + i] * (1 - p) + g[j1 + i1] * p) * q);
    }
    tot += amp; amp *= 0.5; yield;
  }
  let lo = 9, hi = -9; for (const x of out) { if (x < lo) lo = x; if (x > hi) hi = x; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}
export const noiseTexture = () => NOISE_TEX || whole(noiseSteps()), atlasTexture = () => ATLAS || whole(atlasSteps());
export async function warmTextures(drip) { if (!NOISE_TEX) await drip(noiseSteps()); if (!ATLAS) await drip(atlasSteps()); }
function* noiseSteps() {
  const n = 256, d = new Uint8Array(n * n * 4), a = yield* fbmGrid(n, 8, 5, 11), b = yield* fbmGrid(n, 4, 4, 23), R = rnd(5), cells = 7, P = [];
  for (let i = 0; i < cells * cells; i++) P.push([R(), R()]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n * cells, v = y / n * cells, ci = Math.floor(u), cj = Math.floor(v); let d1 = 9, d2 = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const p = P[((cj + j + cells) % cells) * cells + (ci + i + cells) % cells], q = Math.hypot(ci + i + p[0] - u, cj + j + p[1] - v);
      if (q < d1) { d2 = d1; d1 = q; } else if (q < d2) d2 = q;
    }
    const k = (y * n + x) * 4; d[k] = a[y * n + x] * 255; d[k + 1] = b[y * n + x] * 255; d[k + 2] = Math.min(1, (d2 - d1) * 1.6) * 255; d[k + 3] = R() * 255; if (x === n - 1 && y % 24 === 23) yield;
  }
  if (NOISE_TEX) return NOISE_TEX; // lúc nhả nhịp đã có người cần gấp và tự làm rồi
  NOISE_TEX = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); NOISE_TEX.wrapS = NOISE_TEX.wrapT = THREE.RepeatWrapping;
  NOISE_TEX.minFilter = THREE.LinearMipmapLinearFilter; NOISE_TEX.magFilter = THREE.LinearFilter; NOISE_TEX.generateMipmaps = true; NOISE_TEX.needsUpdate = true;
  return NOISE_TEX;
}
export const KINDS = ['flame', 'smoke', 'puff', 'feather', 'leaf', 'petal', 'ink', 'glyph', 'mist', 'glow', 'flare', 'droplet', 'flame2', 'flame3', 'wisp', 'smoke2'];
function* atlasSteps() {
  // R mật độ, G nhiễu để ăn mòn, B sáng/tối trong hình
  const C = 192, N = C * 4, d = new Uint8Array(N * N * 4), n1 = yield* fbmGrid(C, 4, 5, 3), n2 = yield* fbmGrid(C, 6, 4, 9), n3 = yield* fbmGrid(C, 3, 5, 17);
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const cvs = document.createElement('canvas'); cvs.width = cvs.height = C; const g = cvs.getContext('2d', { willReadFrequently: true });
  const shapes = {
    feather() { // lông vũ: trục cong, tơ xoè hai bên, có khe hở
      g.translate(C / 2, C / 2); g.strokeStyle = '#fff'; g.lineCap = 'round';
      for (const s of [-1, 1]) for (let i = 0; i < 46; i++) { const t = i / 45, y = 74 - t * 146, w = Math.sin(Math.pow(t, 0.75) * Math.PI) * 30 + 2; if (i % 13 === 7 + s) continue; g.globalAlpha = 0.72 + 0.28 * ((i * 7) % 5) / 5; g.lineWidth = 4.4; g.beginPath(); g.moveTo(0, y); g.quadraticCurveTo(s * w * 0.6, y - 5, s * w, y - 20 - t * 6); g.stroke(); }
      g.globalAlpha = 1; g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, 88); g.lineTo(0, -74); g.stroke();
    },
    leaf() { g.translate(C / 2, C / 2); g.fillStyle = '#ddd'; g.beginPath(); g.moveTo(0, 82); g.bezierCurveTo(-46, 34, -34, -40, 0, -84); g.bezierCurveTo(34, -40, 46, 34, 0, 82); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 82); g.lineTo(0, -70); g.stroke(); g.lineWidth = 2.5; for (let i = -3; i < 4; i++) { g.beginPath(); g.moveTo(0, i * 18 + 8); g.lineTo(24, i * 18 - 10); g.moveTo(0, i * 18 + 8); g.lineTo(-24, i * 18 - 10); g.stroke(); } },
    petal() { const q = g.createRadialGradient(C / 2, C * 0.72, 4, C / 2, C / 2, 84); q.addColorStop(0, '#fff'); q.addColorStop(1, '#999'); g.fillStyle = q; g.translate(C / 2, C / 2); g.beginPath(); g.moveTo(0, 74); g.bezierCurveTo(-74, 30, -56, -66, -12, -70); g.lineTo(0, -52); g.lineTo(12, -70); g.bezierCurveTo(56, -66, 74, 30, 0, 74); g.fill(); },
    glyph() { g.translate(C / 2, C / 2); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 74, 0, TAU); g.stroke(); g.lineWidth = 11; for (let i = 0; i < 3; i++) { const y = -32 + i * 32; g.beginPath(); if (i === 1) { g.moveTo(-40, y); g.lineTo(-9, y); g.moveTo(9, y); g.lineTo(40, y); } else { g.moveTo(-40, y); g.lineTo(40, y); } g.stroke(); } },
  };
  for (const [ix, name] of KINDS.entries()) {
    yield; const ox = (ix % 4) * C, oy = Math.floor(ix / 4) * C; let img = null;
    if (shapes[name]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, C, C); shapes[name](); img = g.getImageData(0, 0, C, C).data; }
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
      const i = y * C + x, u = (x + 0.5) / C * 2 - 1, v = (y + 0.5) / C * 2 - 1, r = Math.hypot(u, v), k = ((oy + y) * N + ox + x) * 4;
      let a = 0, b = 1; const A = n1[i], B = n2[i], D = n3[i];
      if (img) { a = img[i * 4 + 3] / 255; b = img[i * 4] / 255; }
      else if (name.startsWith('flame')) { // lưỡi lửa: chân rộng, ngọn xé, v = -1 là ngọn
        const h = (1 - v) / 2, off = name === 'flame' ? 0 : name === 'flame2' ? 0.21 : 0.43, j = ((y + Math.floor(off * C * 2)) % C) * C + (x + Math.floor(off * C)) % C, sw = (n3[j] - 0.5) * 0.75 * h, w = 0.62 * Math.pow(1 - h, 0.62) * (0.55 + 0.9 * h ** 0.25) + 0.02;
        const tongue = Math.abs(u + sw) + (n1[j] - 0.45) * 0.62 * (0.25 + h); a = sm(w, w * 0.25, tongue) * sm(1, 0.78, Math.abs(v)) * sm(0.02, 0.12, h); b = sm(w * 0.9, 0, tongue) * (1 - h * 0.6);
      } else if (name.startsWith('smoke') || name === 'puff') { const q = name === 'smoke2' ? B : name === 'puff' ? D : A; a = sm(0.98, 0.25, r + (q - 0.5) * 0.85); b = 0.45 + 0.55 * sm(0.9, -0.6, u * 0.5 + v * 0.8 + (B - 0.5)); a *= 0.55 + 0.45 * q; }
      else if (name === 'ink') { const an = Math.atan2(v, u), s = 0.42 + 0.3 * Math.abs(Math.sin(an * 7 + A * 9)) * D + 0.18 * (B - 0.5); a = sm(s + 0.03, s - 0.03, r); }
      else if (name === 'mist') { a = sm(1, 0, r) * (0.35 + 0.65 * A); }
      else if (name === 'glow') { a = Math.exp(-r * r * 5.5) * sm(1, 0.7, r); }
      else if (name === 'flare') { a = (Math.exp(-r * r * 26) + 0.35 * Math.exp(-r * r * 6) + 0.6 * Math.exp(-Math.abs(v) * 60) * sm(1, 0, Math.abs(u))) * sm(1, 0.6, r); }
      else if (name === 'droplet') { a = sm(0.5, 0.42, r); b = 0.35 + 0.65 * sm(0.3, 0, Math.hypot(u + 0.16, v + 0.18)) + 0.4 * sm(0.3, 0.46, r); }
      else if (name === 'wisp') { const c = Math.sin(v * 3 + 1) * 0.28; a = sm(0.2, 0, Math.abs(u - c + (A - 0.5) * 0.3)) * sm(1, 0.3, Math.abs(v)); }
      if (r > 0.99 && !img) a = Math.min(a, sm(1.15, 0.98, Math.max(Math.abs(u), Math.abs(v)) + 0.15));
      d[k] = Math.min(1, a) * 255; d[k + 1] = (A * 0.6 + B * 0.4) * 255; d[k + 2] = Math.min(1, b) * 255; d[k + 3] = 255;
    }
  }
  if (ATLAS) return ATLAS;
  ATLAS = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); ATLAS.minFilter = THREE.LinearMipmapLinearFilter; ATLAS.magFilter = THREE.LinearFilter; ATLAS.generateMipmaps = true; ATLAS.needsUpdate = true;
  return ATLAS;
}

// ───── bộ đệm vòng cho hạt giải trong shader
class Pool {
  constructor(max, base, attrs, material, order) {
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.index = base.index;
    for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    this.max = max; this.i = 0; this.lo = 1e9; this.hi = -1; this.wrap = false; this.until = -1; this.a = []; this.list = [];
    for (const [name, n] of attrs) { const at = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, at); this[name] = at.array; this.list.push(at); if (name === 'aP') for (let i = 0; i < max; i++) at.array[i * n + 3] = -99; }
    g.instanceCount = max; g.boundingSphere = new THREE.Sphere(new V(), 1e6);
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; this.used = 0;
  }
  next(end) { const i = this.i; this.i = (i + 1) % this.max; if (i + 1 > this.used) this.used = i + 1; if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; if (end > this.until) this.until = end; return i; }
  flush(time) {
    this.mesh.visible = time < this.until;
    if (time >= this.until && this.hi < 0) { this.i = 0; this.used = 0; }
    this.geo.instanceCount = this.used;
    if (this.hi < 0) return;
    for (const at of this.list) { at.clearUpdateRanges(); at.addUpdateRange(this.lo * at.itemSize, (this.hi - this.lo + 1) * at.itemSize); at.needsUpdate = true; }
    this.lo = 1e9; this.hi = -1;
  }
  clear() { this.until = -1; this.used = 0; this.i = 0; for (const at of this.list) if (at === this.geo.attributes.aP) for (let i = 0; i < this.max; i++) at.array[i * 4 + 3] = -99; this.lo = 0; this.hi = this.max - 1; }
}
const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const BOWL = /* glsl */`float bowlH(vec2 q){ float r=length(q)/${W.toFixed(2)}; float e=max(0.,r-.575); return ${W.toFixed(2)}*(.11*r*r+.225*e*e); }`;

export class Fx {
  /** opt: { scene, camera, arena, post, director, quality, reduce, tops } – battle.js dựng; `director` nhận cam(o). */
  constructor(opt) {
    Object.assign(this, { scene: opt.scene, camera: opt.camera, arena: opt.arena, post: opt.post, director: opt.director, reduce: !!opt.reduce, tops: opt.tops || [null, null], colors: opt.colors || [PALETTE.lua, PALETTE.set] });
    this.setQuality(opt.quality || 'mid', true);
    this.time = 0; this.W = W; this.R = rnd(77); this.speed = 1;
    this.stopT = 0; this.slowT = 0; this.slowK = 1; this.flashAt = [-9, -9, -9]; this.lastImpact = -9; this.lastVar = -1;
    this.root = new THREE.Group(); this.root.name = 'fx'; this.scene.add(this.root);
    const L = this.L;
    this.g = 1; this.sig = ''; this.u = { ...CLEAR, uTime: { value: 0 }, uPx: { value: 800 }, uNoise: { value: noiseTexture() }, uAtlas: { value: atlasTexture() }, uTops: { value: [new THREE.Vector4(0, 0, 0, -9), new THREE.Vector4(0, 0, 0, -9)] } };
    const mk = (vs, fs, extra) => new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vs, fragmentShader: CLEAR_FS + fs, ...ADD, ...extra });

    // Tia lửa: vệt kéo từ vị trí 35 ms trước tới bây giờ, nảy trên lòng bát.
    this.pSparks = new Pool(L.sparks, quad(), [['aP', 4], ['aV', 4], ['aM', 4], ['aC0', 3], ['aC1', 3], ['aC2', 3]], mk(`
      attribute vec4 aP, aV, aM; attribute vec3 aC0, aC1, aC2; uniform float uTime, uPx; varying vec2 vQ; varying vec4 vC; ${BOWL}
      vec3 at(float t){ float d=aM.y; vec3 p=aP.xyz+aV.xyz*(d>.01?(1.-exp(-d*t))/d:t); p.y-=.5*aM.z*t*t; float f=bowlH(p.xz)+.04; if(p.y<f) p.y=f+min((f-p.y)*.32,.5); return p; }
      void main(){ float t=uTime-aP.w, k=t/aV.w; if(t<0.||k>=1.){${HIDE} return;}
        vec3 a=(viewMatrix*vec4(at(max(t-.036*aM.w,0.)),1.)).xyz, b=(viewMatrix*vec4(at(t),1.)).xyz;
        if(b.z>-.3||a.z>-.3){${HIDE} return;}
        vec2 d=b.xy/-b.z-a.xy/-a.z; float l=length(d); d=l>1e-5?d/l:vec2(1.,0.);
        float w=aM.x*(1.-.65*k), mn=1.15*-b.z/uPx, al=min(1.,w/mn); w=max(w,mn);
        vec3 c=mix(a,b,position.x*.5+.5); c.xy+=(d*position.x+vec2(-d.y,d.x)*position.y)*w*(position.x>0.?1.:.55);
        vQ=position.xy; vec3 q=k<.35?mix(aC0,aC1,k/.35):mix(aC1,aC2,(k-.35)/.65);
        vC=vec4(q*mix(3.6,1.3,k),al*(1.-k*k)); gl_Position=projectionMatrix*vec4(c,1.); }`,
    `varying vec2 vQ; varying vec4 vC; void main(){ float g=max(0.,1.-vQ.y*vQ.y); g*=g*smoothstep(-1.,.7,vQ.x)*smoothstep(1.,.75,vQ.x); gl_FragColor=vec4(vC.rgb*vC.a*g*clr(),0.); ${OUT} }`), 12);

    // Quad mềm: lửa, khói, lông vũ, lá…
    this.pSoft = new Pool(L.soft, quad(), [['aP', 4], ['aV', 4], ['aM', 4], ['aN', 4], ['aC0', 4]], mk(`
      attribute vec4 aP, aV, aM, aN, aC0; uniform float uTime; varying vec2 vU, vL; varying vec4 vC; varying vec3 vK;
      void main(){ float t=uTime-aP.w, k=t/aV.w; if(t<0.||k>=1.){${HIDE} return;}
        float dr=aN.z; vec3 p=aP.xyz+aV.xyz*(dr>.01?(1.-exp(-dr*t))/dr:t); p.y+=aN.w*t*t*.5;
        vec4 v=viewMatrix*vec4(p,1.); float s=aM.x*(1.+aN.x*k), r=aM.y+aM.z*t; float cs=cos(r), sn=sin(r);
        float flip=aM.w>=2.5&&aM.w<5.5?cos(t*6.+aP.x*9.)*.7+.3:1.;
        vec2 q=position.xy; q.x*=flip; v.xy+=vec2(q.x*cs-q.y*sn,q.x*sn+q.y*cs)*s;
        float c=aM.w; vec2 cell=vec2(mod(c,4.),floor(c/4.+.001)); vU=(cell+vec2(position.x,-position.y)*.49+.5)/4.; vL=position.xy;
        vC=aC0; vK=vec3(k,aN.y,c); gl_Position=projectionMatrix*v; }`,
    `uniform sampler2D uAtlas; varying vec2 vU, vL; varying vec4 vC; varying vec3 vK;
      void main(){ vec4 s=texture2D(uAtlas,vU); float k=vK.x, add=vK.y, c=vK.z; float fl=(c<.5||(c>11.5&&c<13.5))?1.:0.; float sm=((c>.5&&c<2.5)||c>14.5||(c>7.5&&c<8.5))?1.:0.;
        float in_=smoothstep(0.,mix(.06,.14,sm),k), a=s.r;
        float er=smoothstep(0.,.22,s.g*.55+s.r*.6-(fl+sm>.5?k*k*1.05:k*k*.4)+.02); a*=in_*er*(1.-smoothstep(.7,1.,k));
        vec3 q=vC.rgb; if(fl>.5){ float h=s.b*(1.15-k); q=mix(vC.rgb*.35,vC.rgb*1.6,smoothstep(.05,.45,h)); q=mix(q,mix(vC.rgb,vec3(1.,.93,.7),.75)*3.2,smoothstep(.42,.9,h)); }
        else q*=mix(.35+.85*s.b,1.,step(8.5,c)*(1.-step(10.5,c)));
        a*=vC.a; if(a<.003) discard; gl_FragColor=vec4(q*a*mix(1.,2.2,add),a*(1.-add))*clr(); ${OUT} }`), 10);

    // Dải cung: vòng xung kích và lưỡi liềm. Hình học là dải nên không tốn điểm ảnh rỗng.
    { const S = 72, pos = [], idx = []; for (let i = 0; i <= S; i++) pos.push(i / S, -1, 0, i / S, 1, 0); for (let i = 0; i < S; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      this.pArcs = new Pool(L.arcs, g, [['aP', 4], ['aN', 4], ['aR', 4], ['aA', 4], ['aC0', 3]], mk(`
        attribute vec4 aP, aN, aR, aA; attribute vec3 aC0; uniform float uTime; varying vec4 vS; varying vec3 vC; varying float vK; ${BOWL}
        void main(){ float t=uTime-aP.w, k=t/aN.w; if(t<0.||k>=1.){${HIDE} return;}
          vec3 n=aN.xyz, u=normalize(cross(n,abs(n.z)<.95?vec3(0.,0.,1.):vec3(1.,0.,0.))), v=cross(u,n);
          float e=1.-pow(1.-k,3.), r=mix(aR.x,aR.y,e), s=position.x, a, w;
          if(aA.w<.5){ a=aA.x+s*6.28319; w=aR.z*(1.-k)*(.35+.65*(1.-k)); }
          else { float hd=1.-pow(1.-min(1.,k*1.9),2.5), tl=smoothstep(.12,1.,k); a=aA.x+aA.y*mix(tl,hd,s); w=aR.z*pow(sin(3.1416*pow(s,.7)),.8)*(1.-k*k); }
          vec3 p=aP.xyz+(u*cos(a)+v*sin(a))*(r+position.y*w); if(aA.w<.5&&n.y>.95&&aA.z>.5) p.y=max(p.y,bowlH(p.xz)+.05);
          vS=vec4(s,position.y,a,aR.w); vC=aC0; vK=k+(aA.w<.5?0.:10.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      `uniform sampler2D uNoise; varying vec4 vS; varying vec3 vC; varying float vK;
        void main(){ float cr=step(5.,vK), k=vK-cr*10., y=vS.y; float g;
          if(cr<.5){ g=smoothstep(1.,.55,y)*smoothstep(-1.,.8,y); g=g*g*.7+smoothstep(.35,.0,abs(y-.62))*.9; }
          else { g=smoothstep(1.,.82,y)*smoothstep(-1.,.5,y); g+=smoothstep(.3,0.,abs(y-.7))*.8; float n=texture2D(uNoise,vec2(vS.x*.5,y*.12)).r; g*=smoothstep(k*.9-.1,k*.9+.25,n+.35*(1.-abs(y))); }
          if(vS.w>.01){ float n=texture2D(uNoise,vec2(vS.z*.31,.37)).r; g*=smoothstep(vS.w*.62-.04,vS.w*.62+.04,n+(1.-k)*.12); }
          vec3 c=mix(vC,vec3(1.),g*g*.16)*g*mix(1.7,.7,k); gl_FragColor=vec4(c*(1.-k*k)*clr(),g*.0); ${OUT} }`, { side: THREE.DoubleSide }), 11); }

    // Đoạn thẳng phát sáng: sét, tia, cánh sao lệch (mode 1 = theo màn hình).
    this.pSegs = new Pool(L.segs, quad(), [['aP', 4], ['aB', 4], ['aC0', 4], ['aM', 4]], mk(`
      attribute vec4 aP, aB, aC0, aM; uniform float uTime, uPx; varying vec2 vQ; varying vec4 vC; varying float vT;
      void main(){ float t=uTime-aP.w, k=t/aB.w; if(t<0.||k>=1.){${HIDE} return;}
        vec3 a=(viewMatrix*vec4(aP.xyz,1.)).xyz, b; float w=aC0.w;
        if(aM.x>.5){ float l=aB.y*(aM.w>.5?1.-pow(1.-min(1.,k*2.5),3.):1.-.55*k*k); vec2 d=vec2(cos(aB.x),sin(aB.x)); b=a; b.xy+=d*l; a.xy+=d*aB.z*(aM.w>.5?(1.+k*l):1.); w*=1.-k*.75; }
        else { b=(viewMatrix*vec4(aB.xyz,1.)).xyz; w*=1.-k*k; }
        if(b.z>-.3||a.z>-.3){${HIDE} return;}
        vec2 d=b.xy/-b.z-a.xy/-a.z; float l=length(d); d=l>1e-5?d/l:vec2(1.,0.); vec3 c=mix(a,b,position.x*.5+.5);
        float mn=1.6*-c.z/uPx; w=max(w,mn); float tp=aM.y>.5?(position.x>0.?.02:1.):1.;
        c.xy+=vec2(-d.y,d.x)*position.y*w*tp; if(aM.y<.5) c.xy+=d*position.x*w*.5;
        vQ=vec2(position.x,position.y); vT=aM.y; float fl=aM.z>0.?.6+.4*sin(uTime*190.+aM.z*40.):1.;
        vC=vec4(aC0.rgb,(1.-k*k)*fl); gl_Position=projectionMatrix*vec4(c,1.); }`,
    `varying vec2 vQ; varying vec4 vC; varying float vT; void main(){ float y=abs(vQ.y), g=pow(max(0.,1.-y),2.2), h=smoothstep(.42,.0,y);
        float e=vT>.5?smoothstep(1.,.1,vQ.x):1.; vec3 c=(vC.rgb*g*1.7+mix(vC.rgb,vec3(1.),.85)*h*3.6)*vC.a*(.25+.75*e); gl_FragColor=vec4(c*clr(),0.); ${OUT} }`), 13);

    // Vết trên lòng bát: đĩa ôm theo mặt bát.
    { const RR = 9, SS = 40, pos = [], idx = []; for (let i = 0; i <= RR; i++) for (let j = 0; j <= SS; j++) { const a = j / SS * TAU; pos.push(Math.cos(a) * i / RR, 0, Math.sin(a) * i / RR); }
      for (let i = 0; i < RR; i++) for (let j = 0; j < SS; j++) { const a = i * (SS + 1) + j, b = a + SS + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      this.pDecals = new Pool(L.decals, g, [['aP', 4], ['aM', 4], ['aC0', 3]], mk(`
        attribute vec4 aP, aM; attribute vec3 aC0; uniform float uTime; varying vec2 vP, vW; varying vec4 vM; varying vec3 vC; ${BOWL}
        void main(){ float t=uTime-aP.w, k=t/aM.x; if(t<0.||k>=1.){${HIDE} return;}
          vec3 p=aP.xyz; p.xz+=position.xz*aM.y; float rr=length(p.xz); if(rr>7.75) p.xz*=7.75/rr; p.y=bowlH(p.xz)+.035;
          vP=position.xz; vW=p.xz; vM=vec4(k,t,aM.z,aM.w); vC=aC0; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      `uniform sampler2D uNoise; uniform vec4 uTops[2]; varying vec2 vP, vW; varying vec4 vM; varying vec3 vC;
        void main(){ float r=length(vP), k=vM.x, t=vM.y, kind=vM.z, sd=vM.w, an=atan(vP.y,vP.x); float in_=smoothstep(0.,.1,k), out_=1.-smoothstep(.6,1.,k), ed=smoothstep(1.,.72,r); vec3 c=vec3(0.); float a=0.;
          float hole=1.; for(int i=0;i<2;i++){ float d=length(vW-uTops[i].xy); hole*=smoothstep(.95,2.05,d+uTops[i].w*-.3); }
          if(kind<.5){ vec2 q=vW*.055+sd; vec2 wp=texture2D(uNoise,q*.8-vec2(0.,t*.05)).rg-.5; float n=texture2D(uNoise,q*1.3+wp*.35+vec2(t*.02,t*.16)).r*.62+texture2D(uNoise,q*3.1+wp*.5+vec2(-t*.05,t*.31)).g*.48;
            float th=.34+r*r*.42+(1.-in_)*.6+smoothstep(.45,1.,k)*.6+(1.-hole)*.45; float f=smoothstep(th,th+.24,n); float e=smoothstep(th,th+.06,n)*(1.-smoothstep(th+.06,th+.2,n));
            c=mix(vC*.55,vC*1.5,f)+mix(vC,vec3(1.,.92,.62),.65)*smoothstep(th+.16,th+.42,n)*2.4+vC*e*.9; a=smoothstep(th-.01,th+.05,n); c*=a; a*=.75; }
          else if(kind<1.5){ float v=texture2D(uNoise,vP*.55+sd).b, n=texture2D(uNoise,vP*1.4+sd).r; float g=smoothstep(k<.2?k*5.:1.,.0,r+(n-.5)*.35); float ln=1.-smoothstep(.0,.12,v); float sp=pow(abs(sin(an*6.+n*2.5)),14.);
            a=g*(.32+.55*ln+.4*sp*(1.-r))*out_; c=mix(vC,vec3(1.),.35+.5*ln)*a*(1.+ln); a*=.8; }
          else if(kind<2.5){ float n=texture2D(uNoise,vP*.9+sd).r, v=texture2D(uNoise,vP*.42+sd+(n-.5)*.05).b; float rad=abs(fract((an+(n-.5)*.9)/6.28319*9.+sd)-.5); float gr=smoothstep(0.,.06,k); float ln=max(1.-smoothstep(.0,.05+.05*(1.-r),v), (1.-smoothstep(.0,.05,rad*r*2.))*.9); ln*=smoothstep(gr,gr-.25,r+(n-.5)*.5);
            float heat=exp(-t*1.6); a=ln*out_; c=mix(vC*.5,mix(vC,vec3(1.,.95,.8),.6)*4.,heat)*ln*(.25+heat)*out_; a=max(a*.85,ln*.6*out_); }
          else if(kind<3.5){ float n=texture2D(uNoise,vP*.8+sd).r; float g=smoothstep(1.,.3,r+(n-.5)*.7); a=g*.72*in_*out_; float e=smoothstep(.12,.3,g)*(1.-smoothstep(.3,.62,g)); float em=e*n*n*exp(-t*5.); c=mix(vC,vec3(1.,.75,.35),.4)*em*3.; a=max(a*.8,min(1.,em*1.6)); }
          else if(kind<4.5){ float sp=t*.7, s=0.; s+=smoothstep(.025,.0,abs(r-.93)); s+=smoothstep(.018,0.,abs(r-.78)); s+=smoothstep(.018,0.,abs(r-.42)); float seg=fract((an+sp)/6.28319*8.), q=(r-.78)/.15; if(q>0.&&q<1.){ float y=fract(q*3.); s+=step(.15,seg)*step(seg,.85)*smoothstep(.5,.35,abs(y-.5)*1.6)*(1.-step(.42,seg)*step(seg,.58)*step(.5,fract(floor(q*3.)*.5+floor((an+sp)/6.28319*8.)*.5)))*.8; }
            float a3=mod(an-sp*.6,1.0472)-.5236; s+=smoothstep(.02,.0,abs(r*cos(a3)-.62*cos(.5236)))*step(r,.78); s+=.12*smoothstep(1.,.0,r); c=vC*s*2.2*in_*out_*(.8+.2*sin(t*9.)); a=0.; }
          else { float n=texture2D(uNoise,vec2(an*.4775-r*1.1+t*.9,r*.55-t*.35)).r; float s=smoothstep(.5,.86,n)*smoothstep(.12,.4,r)*ed; c=mix(vC,vec3(1.),.35)*s*1.6*in_*out_; a=0.; }
          gl_FragColor=vec4(c*mix(1.,ed,step(.5,abs(kind-4.))),a*ed*mix(1.,1.,kind)); ${OUT} }`, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 4); }

    this._ribbons(L); this._chips(L, opt.solid);
    this.key = new THREE.PointLight('#ffffff', 0, 14, 1.6); if (!opt.solid) this.scene.add(this.key); this.key.position.set(0, 2, 0);
    this.lights = Array.from({ length: 6 }, () => ({ p: new V(), c: new THREE.Color(), r: 1, k: 0, t0: -9, life: 1 }));
    this.waves = Array.from({ length: 4 }, () => ({ x: 0, z: 0, r: 1, k: 0, t0: -9, life: 1 })); this.iL = 0; this.iW = 0;
    this.objs = []; this.sched = []; this.dimK = 0; this.dimGoal = 0; this.dimT = 0;
    this.shakeA = 0; this.shakeT = 0; this.shakeD = 1; this.abK = 0; this.abT = 0; this.abD = 1; this.raK = 0; this.raT = 0; this.raD = 1;
    this._tp = [new V(), new V()]; this.mount();
  }
  setQuality(q, first) { this.quality = q; if (first) this.L = LIMITS[q] || LIMITS.mid; this.countK = (LIMITS[q] || LIMITS.mid).k; }

  // ───── chuỗi dải (vệt, sợi)
  _ribbons(L) {
    const NR = L.ribbons, NS = L.samples, n = NR * NS * 2, g = new THREE.BufferGeometry(), idx = [];
    const A = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    this.rb = { pos: A('position', 3), tan: A('aT', 3), s: A('aS', 4), c: A('aC0', 3), NR, NS };
    for (let r = 0; r < NR; r++) for (let i = 0; i < NS - 1; i++) { const a = (r * NS + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new V(), 1e6);
    // aS = (mép -1..1, tuổi 0..1, nửa bề rộng, kiểu). Kiểu: 0 dải sáng quay mặt về máy, 1 vệt chạy nằm theo sân, 2 nét gió trắng đục như cọ khô, 3 nét gió nằm theo sân.
    const m = new THREE.ShaderMaterial({ uniforms: this.u, ...ADD, side: THREE.DoubleSide, vertexShader: `attribute vec3 aT; attribute vec4 aS; attribute vec3 aC0; varying vec3 vC; varying vec4 vS;
      void main(){ vec3 v=(viewMatrix*vec4(position,1.)).xyz, t=mat3(viewMatrix)*aT; vec3 up=mat3(viewMatrix)*vec3(0.,1.,0.); vec3 sd=mod(aS.w,2.)>.5?cross(up,t):cross(normalize(v),t); float l=length(sd); sd=l>1e-4?sd/l:vec3(0.); v+=sd*aS.x*aS.z; vS=vec4(aS.x,aS.y,aS.z>0.?1.:0.,aS.w); vC=aC0; gl_Position=projectionMatrix*vec4(v,1.); }`,
      fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec3 vC; varying vec4 vS; void main(){ float y=abs(vS.x), u=vS.y, a=0.; vec3 c;
        float fib=texture2D(uNoise,vec2(u*.16-uTime*.22,vS.x*.8+vC.g*3.)).r*.6+texture2D(uNoise,vec2(u*.42-uTime*.6,vS.x*2.3)).r*.4; // sợi chạy dọc vệt
        if(vS.w>1.5){ float br=smoothstep(u*.62+.1,u*.62+.26,fib+.16*(1.-y)); a=(1.-smoothstep(.55,1.,y))*br*(1.-u*u)*.62; c=vC*a; }
        else if(vS.w>.5){ float br=smoothstep(u*.55+.3,u*.55+.42,fib+.16*(1.-y)*(1.-u)); float core=smoothstep(.2,.02,y)*(1.-smoothstep(0.,.75,u)); a=(1.-smoothstep(.75,1.,y))*br*(1.-u*u); c=vC*a*1.05+vec3(1.)*core*br*.8; a*=.75; }
        else { float g=1.-smoothstep(.1,1.,y), h=smoothstep(.34,.0,y); g*=mix(1.,smoothstep(u*.85-.15,u*.85+.2,fib+.12),.85); c=(vC*g+mix(vC,vec3(1.),.6)*h*1.5*(1.-u)*(1.-u))*(1.-u); }
        gl_FragColor=vec4(c,a)*vS.z; ${OUT} }` });
    this.rbMesh = new THREE.Mesh(g, m); this.rbMesh.frustumCulled = false; this.rbMesh.renderOrder = 9; this.rbMesh.visible = false; this.root.add(this.rbMesh);
    this.ribs = Array.from({ length: NR }, (_, id) => {
      const o = { id, on: false, live: false, n: 0, head: 0, P: new Float32Array(NS * 3), T: new Float32Array(NS), life: 0.5, width: 0.3, flat: 0, c: new THREE.Color(), age: 0, gap: 0, last: -9, gen: 0 };
      o.api = { push: (p) => this._push(o, p), end: () => { o.on = false; }, cut: () => { o.on = o.live = false; o.dirty = true; }, get alive() { return o.on; }, set width(w) { o.width = w; }, get width() { return o.width; }, set life(v) { o.life = v; o.gap = v / (NS * 0.7); }, color: o.c };
      return o;
    });
  }
  /** Dải theo đường đi. flat: nằm theo mặt sân. Gọi push(p) mỗi khung, end() khi thôi. */
  ribbon({ color, width = 0.4, life = 0.5, flat = 0 } = {}) {
    let o = this.ribs.find((r) => !r.live); if (!o) { o = this.ribs[0]; for (const r of this.ribs) if (!r.keep && r.age > o.age) o = r; }
    o.live = o.on = true; o.n = 0; o.head = 0; o.life = life; o.width = width; o.flat = flat; o.c.copy(col(color)); o.age = 0; o.last = -9; o.gap = life / (this.rb.NS - 2);
    return o.api;
  }
  _push(o, p) {
    if (!o.on) return; const NS = this.rb.NS;
    const h = o.head; // mẫu đầu luôn dính theo vật; chỉ tách mẫu mới khi đủ khoảng thời gian
    if (o.n && this.time - o.last < o.gap) { o.P[h * 3] = p.x; o.P[h * 3 + 1] = p.y; o.P[h * 3 + 2] = p.z; o.T[h] = this.time; return; }
    const i = o.n ? (h + 1) % NS : 0; o.head = i; o.n = Math.min(NS, o.n + 1); o.P[i * 3] = p.x; o.P[i * 3 + 1] = p.y; o.P[i * 3 + 2] = p.z; o.T[i] = this.time; o.last = this.time;
  }
  /** Vẽ qua đường cong Hermite theo thời gian nên vệt cong mượt dù khung hình thưa. Không cấp phát mỗi khung. */
  _drawRibbons(dt) {
    const { pos, tan, s, c, NR, NS } = this.rb, P = pos.array, T = tan.array, S = s.array, K = c.array, now = this.time; let any = false;
    for (let r = 0; r < NR; r++) {
      const o = this.ribs[r]; if (!o.live && !o.dirty) continue;
      any = any || o.live; o.age += dt; let alive = false; const base = r * NS * 2, n = o.n, Q = o.P, W = o.T, ix = (i) => (o.head - i + NS) % NS;
      const t0 = n ? W[o.head] : 0, t1 = n ? Math.max(W[ix(n - 1)], now - o.life) : 0, tail = n ? Math.min(1, (now - t1) / o.life) : 1; let g = 0;
      for (let i = 0; i < NS; i++) {
        const v = base + i * 2, t = t0 + (t1 - t0) * i / (NS - 1); let px = 0, py = 0, pz = 0, tx = 0, ty = 0, tz = 0, w = 0, u = 1;
        if (n > 1 && o.live && t0 > t1) {
          while (g < n - 2 && W[ix(g + 1)] > t) g++;
          const a = ix(g + 1) * 3, b = ix(g) * 3, ta = W[ix(g + 1)], tb = W[ix(g)], h = Math.max(1e-4, tb - ta), q = Math.max(0, Math.min(1, (t - ta) / h)), z = g + 2 < n ? ix(g + 2) : -1, y = g > 0 ? ix(g - 1) : -1;
          const q2 = q * q, q3 = q2 * q, h0 = 2 * q3 - 3 * q2 + 1, h1 = q3 - 2 * q2 + q, h2 = 1 - h0, h3 = q3 - q2, d0 = 6 * q2 - 6 * q, d1 = 3 * q2 - 4 * q + 1, d3 = 3 * q2 - 2 * q;
          for (let k = 0; k < 3; k++) {
            const A = Q[a + k], B = Q[b + k], ma = z < 0 ? B - A : (B - Q[z * 3 + k]) / Math.max(1e-4, tb - W[z]) * h, mb = y < 0 ? B - A : (Q[y * 3 + k] - A) / Math.max(1e-4, W[y] - ta) * h;
            const x = h0 * A + h1 * ma + h2 * B + h3 * mb, dx = d0 * A + d1 * ma - d0 * B + d3 * mb; if (k === 0) { px = x; tx = dx; } else if (k === 1) { py = x; ty = dx; } else { pz = x; tz = dx; }
          }
          u = Math.min(1, (now - t) / o.life); const e = i / (NS - 1); // nhọn hai đầu: đầu vót nhanh, đuôi vót dài
          w = u >= 1 ? 0 : o.width * Math.min(1, e * 7 + 0.12) * Math.pow(Math.max(0, 1 - Math.max(u, e * tail)), 0.7); if (w > 0) alive = true;
        }
        const l = Math.hypot(tx, ty, tz) || 1;
        for (let q = 0; q < 2; q++) { const a = (v + q) * 3, b = (v + q) * 4; P[a] = px; P[a + 1] = py; P[a + 2] = pz; T[a] = tx / l; T[a + 1] = ty / l; T[a + 2] = tz / l; S[b] = q ? 1 : -1; S[b + 1] = u; S[b + 2] = w; S[b + 3] = o.flat; K[a] = o.c.r; K[a + 1] = o.c.g; K[a + 2] = o.c.b; }
      }
      o.dirty = o.live; if (!alive && !o.on) o.live = false; if (!o.live && !o.dirty) o.dirty = false;
    }
    if (any || this.rbMesh.visible) { pos.needsUpdate = tan.needsUpdate = s.needsUpdate = c.needsUpdate = true; }
    this.rbMesh.visible = any;
  }
  /** Nhát gió: một nét trắng mảnh quét cong từ p ra ngoài rồi tan. Đục, không phát sáng, nên nhanh mà không che. */
  gust(p, { side, a0 = 0, sweep = 1.6, r0 = 0.7, r1 = 2.4, h0 = 0.1, h1 = 0.7, width = 0.07, sec = 0.11, life = 0.24, color = '#eef6ff', delay = 0 } = {}) {
    if (this.g < 0.4) return; if (side === undefined) side = this.topPos(0).distanceToSquared(p) <= this.topPos(1).distanceToSquared(p) ? 0 : 1; // mỗi con quay nhiều nhất hai nét gió cùng lúc
    const E = (this.arcs ||= [[-9, -9], [-9, -9]])[side], q = E[0] <= E[1] ? 0 : 1; if (E[q] > this.time) return; E[q] = this.time + delay + sec + life;
    const o = { x: p.x, y: p.y, z: p.z, t: -delay, a0, sweep, r0, r1, h0, h1, sec, rb: null, width: width * (0.6 + 0.4 * this.g), life, color }; (this.gustL ||= []).push(o);
  }
  /** Con quay này còn nét gió nào đang sống không (battle.js bỏ hai nét kéo bên hông lúc đó). */
  gusting(side) { const E = this.arcs?.[side]; return !!E && Math.max(E[0], E[1]) > this.time; }
  _gusts(dt) {
    const l = this.gustL; if (!l?.length) return;
    for (let i = 0; i < l.length; i++) {
      const o = l[i]; o.t += dt; if (o.t < 0) continue; o.rb ||= this.ribbon({ color: o.color, width: o.width, life: o.life, flat: 2 });
      const k = Math.min(1, o.t / o.sec), e = 1 - (1 - k) * (1 - k), a = o.a0 + o.sweep * e, r = o.r0 + (o.r1 - o.r0) * e; T0.set(o.x + Math.cos(a) * r, o.y + o.h0 + (o.h1 - o.h0) * e, o.z + Math.sin(a) * r); o.rb.push(T0);
      if (k >= 1) { o.rb.end(); l.splice(i--, 1); }
    }
  }
  /** Nhát chém thẳng từ a tới b, cho lúc con quay lao xuyên qua sân. */
  slash(a, b, { color = '#ffffff', width = 0.16, life = 0.26, flat = 1 } = {}) { const r = this.ribbon({ color, width, life, flat }), o = this.ribs.find((x) => x.api === r), t = this.time; r.push(a); o.last = -9; this.time = t + 1e-3; o.T[0] = t - life * 0.35; r.push(b); this.time = t; o.T[o.head] = t; r.end(); }

  // ───── mảnh vụn có nảy trên sân
  _chips(L, own) { // own: vật liệu của bậc nhẹ
    const N = L.chips, tri = (pts, y) => { const sh = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ExtrudeGeometry(sh, { depth: y, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }); g.center(); return g.toNonIndexed(); };
    const hex = (r, h) => tri(Array.from({ length: 6 }, (_, i) => [Math.cos(i / 6 * TAU) * r, Math.sin(i / 6 * TAU) * r]), h);
    const chip = new THREE.IcosahedronGeometry(0.8, 0); { const p = chip.attributes.position, R = rnd(4), m = new Map(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`; if (!m.has(k)) m.set(k, 0.6 + R() * 0.7); const s = m.get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.7, p.getZ(i) * s); } }
    const G = { shard: tri([[-0.55, -0.8], [0.7, -0.35], [0.1, 1]], 0.05), plate: tri([[-0.9, -0.6], [0.5, -0.9], [1, 0.2], [0.2, 0.9], [-0.8, 0.5]], 0.28), chip, coin: new THREE.CylinderGeometry(0.8, 0.8, 0.18, 18).toNonIndexed(), splinter: tri([[-0.14, -1], [0.16, -0.8], [0.1, 1.2], [-0.05, 0.7]], 0.12), shell: hex(0.85, 0.22), droplet: new THREE.SphereGeometry(0.5, 8, 6).toNonIndexed() };
    const solid = own || new THREE.MeshStandardMaterial({ metalness: 0.35, roughness: 0.38, envMapIntensity: 1.1 }), glass = own || new THREE.MeshStandardMaterial({ metalness: 0.1, roughness: 0.08, transparent: true, opacity: 0.72, emissive: '#ffffff', emissiveIntensity: 0.0, envMapIntensity: 1.8, side: THREE.DoubleSide, depthWrite: false });
    if (!own) glass.onBeforeCompile = solid.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n#endif\ntotalEmissiveRadiance += diffuseColor.rgb * .22;'); };
    if (own) for (const k in G) G[k].setAttribute('aC', new THREE.Uint8BufferAttribute(new Uint8Array(G[k].attributes.position.count * 4).map((_, i) => (i % 4 < 3 ? 128 : 1)), 4, true)); else solid.customProgramCacheKey = () => 'chip-s', glass.customProgramCacheKey = () => 'chip-g';
    this.chipSets = {};
    for (const k in G) {
      G[k].computeVertexNormals(); const m = new THREE.InstancedMesh(G[k], k === 'shard' || k === 'droplet' ? glass : solid, N); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, col('#ffffff')); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.visible = false; m.count = 0; m.renderOrder = k === 'shard' || k === 'droplet' ? 8 : 0; m.name = 'chips-' + k; this.root.add(m);
      this.chipSets[k] = { m, i: 0, live: 0, N, P: new Float32Array(N * 3), V: new Float32Array(N * 3), Q: Array.from({ length: N }, () => new THREE.Quaternion()), X: new Float32Array(N * 4), S: new Float32Array(N), L: new Float32Array(N), A: new Float32Array(N).fill(9), G: new Float32Array(N) };
    }
  }
  chips({ p, n = 8, kind = 'chip', color = '#cfd6e0', speed = [3, 8], dir, cone = 60, size = 0.14, life = 1.2, up = 0.4, gravity = 16 }) {
    if (this.g < 0.4) return; n *= this.g;
    const s = this.chipSets[kind] || this.chipSets.chip, R = this.R; n = Math.min(s.N, Math.max(1, Math.round(n * Math.min(1, this.countK)))); const sp = Array.isArray(speed) ? speed : [speed * 0.5, speed], list = Array.isArray(color) ? color : null;
    for (let q = 0; q < n; q++) {
      const i = s.i; s.i = (i + 1) % s.N; this._dir(T0, dir, cone, up); const v = sp[0] + (sp[1] - sp[0]) * R(), sz = (Array.isArray(size) ? size[0] + (size[1] - size[0]) * R() : size * (0.55 + R() * 0.9));
      s.P[i * 3] = p.x; s.P[i * 3 + 1] = p.y; s.P[i * 3 + 2] = p.z; s.V[i * 3] = T0.x * v; s.V[i * 3 + 1] = T0.y * v; s.V[i * 3 + 2] = T0.z * v;
      s.Q[i].set(R() - 0.5, R() - 0.5, R() - 0.5, R() - 0.5).normalize(); T1.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize(); s.X[i * 4] = T1.x; s.X[i * 4 + 1] = T1.y; s.X[i * 4 + 2] = T1.z; s.X[i * 4 + 3] = 6 + R() * 16;
      s.S[i] = sz; s.L[i] = (Array.isArray(life) ? life[0] + (life[1] - life[0]) * R() : life * (0.7 + R() * 0.6)); s.A[i] = 0; s.G[i] = gravity; s.m.setColorAt(i, col(list ? list[Math.floor(R() * list.length)] : color));
    }
    s.m.instanceColor.needsUpdate = true; s.live = 1;
  }
  _drawChips(dt) {
    for (const k in this.chipSets) {
      const s = this.chipSets[k]; if (!s.live) continue; let live = 0;
      for (let i = 0; i < s.N; i++) {
        const j = i * 3; s.A[i] += dt; const a = s.A[i] / s.L[i]; let sz = 0;
        if (a < 1) {
          live++; s.V[j + 1] -= s.G[i] * dt; const P = s.P, U = s.V; P[j] += U[j] * dt; P[j + 1] += U[j + 1] * dt; P[j + 2] += U[j + 2] * dt;
          const f = this.floorY(P[j], P[j + 2]) + s.S[i] * 0.3;
          if (P[j + 1] < f) { P[j + 1] = f; if (U[j + 1] < 0) { U[j + 1] *= -0.42; U[j] *= 0.7; U[j + 2] *= 0.7; s.X[i * 4 + 3] *= 0.6; } if (Math.abs(U[j + 1]) < 0.6) s.X[i * 4 + 3] *= 0.8; }
          T0.set(s.X[i * 4], s.X[i * 4 + 1], s.X[i * 4 + 2]); Q0.setFromAxisAngle(T0, s.X[i * 4 + 3] * dt); s.Q[i].premultiply(Q0);
          sz = s.S[i] * (a > 0.75 ? (1 - a) * 4 : 1); T1.set(P[j], P[j + 1], P[j + 2]);
        } else T1.set(0, -50, 0);
        S0.setScalar(sz || 1e-4); M0.compose(T1, s.Q[i], S0); s.m.setMatrixAt(i, M0);
      }
      s.live = live; s.m.visible = live > 0; s.m.count = s.N; s.m.instanceMatrix.needsUpdate = true;
    }
  }

  // ───── lệnh hạt
  _dir(out, dir, cone = 180, up = 0) {
    const R = this.R;
    if (!dir) { const a = R() * TAU, y = R() * 2 - 1, h = Math.sqrt(1 - y * y); out.set(Math.cos(a) * h, Math.abs(y), Math.sin(a) * h); }
    else {
      T2.copy(dir).normalize(); const th = cone * Math.PI / 180 * Math.pow(R(), 0.6), ph = R() * TAU;
      T3.crossVectors(T2, Math.abs(T2.y) < 0.9 ? UP : T4.set(1, 0, 0)).normalize(); T4.crossVectors(T2, T3);
      out.copy(T2).multiplyScalar(Math.cos(th)).addScaledVector(T3, Math.sin(th) * Math.cos(ph)).addScaledVector(T4, Math.sin(th) * Math.sin(ph));
    }
    out.y += up; return out.normalize();
  }
  /** Quạt tia lửa quanh hướng `dir`, nửa góc `cone` độ. Không truyền dir thì toả nửa cầu trên. */
  sparks({ p, dir, n = 16, speed = [8, 22], cone = 35, up = 0.35, life = [0.14, 0.32], size = 0.045, drag = 4, gravity = 16, colors = HOT, delay = 0, spread = 0.1, stretch = 1 }) {
    const o = this.pSparks, R = this.R, c0 = col(colors[0]), c1 = col(colors[1]), c2 = col(colors[2] || colors[1]); n = Math.max(1, Math.round(n * this.countK * this.g));
    for (let q = 0; q < n; q++) {
      this._dir(T0, dir, cone, up); const h = R(), v = speed[0] + (speed[1] - speed[0]) * h * h, l = life[0] + (life[1] - life[0]) * R(), t = this.time + delay * (Array.isArray(delay) ? 0 : 1) + R() * 0.018, i = o.next(t + l), a = i * 4, b = i * 3;
      o.aP[a] = p.x + (R() - 0.5) * spread; o.aP[a + 1] = p.y + (R() - 0.5) * spread; o.aP[a + 2] = p.z + (R() - 0.5) * spread; o.aP[a + 3] = t;
      o.aV[a] = T0.x * v; o.aV[a + 1] = T0.y * v; o.aV[a + 2] = T0.z * v; o.aV[a + 3] = l;
      o.aM[a] = size * (0.5 + R() * 0.9); o.aM[a + 1] = drag; o.aM[a + 2] = gravity; o.aM[a + 3] = stretch;
      o.aC0[b] = c0.r; o.aC0[b + 1] = c0.g; o.aC0[b + 2] = c0.b; o.aC1[b] = c1.r; o.aC1[b + 1] = c1.g; o.aC1[b + 2] = c1.b; o.aC2[b] = c2.r; o.aC2[b + 1] = c2.g; o.aC2[b + 2] = c2.b;
    }
  }
  _seg(ax, ay, az, bx, by, bz, c, width, life, mode, taper, fl, grow, delay) {
    const g = this.g; if (g < 1) width *= 0.55 + 0.45 * g;
    const o = this.pSegs, t = this.time + delay, i = o.next(t + life) * 4;
    o.aP[i] = ax; o.aP[i + 1] = ay; o.aP[i + 2] = az; o.aP[i + 3] = t; o.aB[i] = bx; o.aB[i + 1] = by; o.aB[i + 2] = bz; o.aB[i + 3] = life;
    o.aC0[i] = c.r * g; o.aC0[i + 1] = c.g * g; o.aC0[i + 2] = c.b * g; o.aC0[i + 3] = width; o.aM[i] = mode; o.aM[i + 1] = taper; o.aM[i + 2] = fl; o.aM[i + 3] = grow;
  }
  /** Ngôi sao tia lệch: vài tia rất dài, nhiều tia ngắn, không đều góc, không bao giờ tròn đều. */
  star(p, { size = 1, color = '#fff3d0', life = 0.09, rays = 9, rot, delay = 0, axis, grow = 0 } = {}) {
    const R = this.R, c = col(color), base = rot ?? R() * TAU; let a = base;
    for (let i = 0; i < rays; i++) {
      a += TAU / rays * (0.55 + R() * 0.9); const big = i < 2 || R() < 0.18; let l = size * (big ? 1.5 + R() * 1.4 : 0.45 + R() * 0.65);
      const an = axis !== undefined && i < 2 ? axis + i * Math.PI + (R() - 0.5) * 0.12 : a; if (axis !== undefined && i < 2) l = size * (2.1 + R() * 0.9);
      this._seg(p.x, p.y, p.z, an, l, size * 0.02, c, size * (big ? 0.13 : 0.09) * (0.7 + R() * 0.6), life * (0.75 + R() * 0.5), 1, 1, 0, grow, delay);
    }
    this.sprite('glow', p, { size: size * 0.55, life: life * 1.1, color, add: 1, grow: 0.3, delay, alpha: 0.42 });
  }
  /** Hai tia chéo mảnh, dài: dấu chữ thập kiểu phim hoạt hình. */
  cross(p, { size = 6, color = '#ffffff', life = 0.16, rot = 0.24, width = 0.09, delay = 0 } = {}) { const c = col(color); for (let i = 0; i < 4; i++) this._seg(p.x, p.y, p.z, rot + i * Math.PI / 2, size * (i % 2 ? 0.6 : 1) * (0.85 + this.R() * 0.3), 0, c, width, life, 1, 1, 0, 0, delay); }
  _arc(p, n, r0, r1, width, broken, a0, sweep, hug, kind, c, life, delay) {
    const g = this.g; if (g < 0.3) return; if (g < 1) { r1 = r0 + (r1 - r0) * (0.5 + 0.5 * g); width *= 0.6 + 0.4 * g; }
    const o = this.pArcs, t = this.time + delay, i = o.next(t + life), a = i * 4, b = i * 3;
    o.aP[a] = p.x; o.aP[a + 1] = p.y; o.aP[a + 2] = p.z; o.aP[a + 3] = t; T0.copy(n).normalize(); o.aN[a] = T0.x; o.aN[a + 1] = T0.y; o.aN[a + 2] = T0.z; o.aN[a + 3] = life;
    o.aR[a] = r0; o.aR[a + 1] = r1; o.aR[a + 2] = width; o.aR[a + 3] = broken; o.aA[a] = a0; o.aA[a + 1] = sweep; o.aA[a + 2] = hug; o.aA[a + 3] = kind; o.aC0[b] = c.r * g; o.aC0[b + 1] = c.g * g; o.aC0[b + 2] = c.b * g;
  }
  /** Vòng xung kích. Chỉ hiện khi boom: 1, tức là có vụ nổ thật (cú va nặng, chiêu cuối trúng, kết liễu); vòng trang trí thì không vẽ. broken 0..1: phần vòng bị đứt. Pháp tuyến mặc định hướng lên thì vòng ôm theo lòng bát. */
  ring(p, { r0 = 0.4, r1 = 3.5, width = 0.26, color = '#ffffff', life = 0.3, normal, broken = 0, delay = 0, boom = 0 } = {}) { if (!boom) return; this._arc(p, normal || UP, r0, r1, width, broken === true ? 0.6 : +broken, this.R() * TAU, 0, normal ? 0 : 1, 0, col(color), life, delay); }
  /** Lưỡi liềm quét. a0: góc đầu, sweep: góc quét (rad), tilt: Vector3 pháp tuyến mặt phẳng hoặc số rad nghiêng. */
  crescent(p, { r = 1.5, a0 = 0, sweep = 2.1, color = '#ffffff', life = 0.3, tilt = 0, width = 0.35, r1, delay = 0 } = {}) {
    if (tilt && tilt.isVector3) T1.copy(tilt); else { const t = +tilt || 0; T1.set(Math.sin(t) * Math.cos(a0), Math.cos(t), Math.sin(t) * Math.sin(a0)); }
    this._arc(p, T1, r, r1 ?? r * 1.35, width, 0, a0, sweep, 0, 1, col(color), life, delay);
  }
  sprite(kind, p, { vel, size = 0.5, life = 0.6, rot, spin = 0, color = '#ffffff', add, grow = 0.6, drag = 1.5, rise = 0, alpha = 1, delay = 0 } = {}) {
    const o = this.pSoft, R = this.R, g = this.g; if (g < 1) { alpha *= g; size *= 0.65 + 0.35 * g; } let c = KINDS.indexOf(kind); if (c < 0) c = 9; if (c === 0) { const q = R(); c = q < 0.34 ? 0 : q < 0.67 ? 12 : 13; } if (c === 1 && R() < 0.5) c = 15;
    const ad = add === undefined ? (c === 0 || c > 8 && c !== 11 && c !== 15 ? 0.85 : 0) : +add, q = col(color), t = this.time + delay, i = o.next(t + life), a = i * 4;
    o.aP[a] = p.x; o.aP[a + 1] = p.y; o.aP[a + 2] = p.z; o.aP[a + 3] = t; o.aV[a] = vel ? vel.x : 0; o.aV[a + 1] = vel ? vel.y : 0; o.aV[a + 2] = vel ? vel.z : 0; o.aV[a + 3] = life;
    o.aM[a] = size; o.aM[a + 1] = rot ?? (c === 0 || c === 12 || c === 13 ? (R() - 0.5) * 0.7 : c === 10 ? 0 : R() * TAU); o.aM[a + 2] = spin; o.aM[a + 3] = c; o.aN[a] = grow; o.aN[a + 1] = ad; o.aN[a + 2] = drag; o.aN[a + 3] = rise;
    o.aC0[a] = q.r; o.aC0[a + 1] = q.g; o.aC0[a + 2] = q.b; o.aC0[a + 3] = alpha;
  }
  /** Sét gãy khúc: vẽ lại hình khác mỗi ~45 ms trong suốt `life`. */
  bolt(p0, p1, { color = '#9fdcff', width = 0.09, life = 0.22, branches = 3, jitter = 0.22, delay = 0 } = {}) {
    const R = this.R, c = col(color), D = p0.distanceTo(p1), n = this.quality === 'low' ? 5 : Math.max(5, Math.min(11, Math.round(D * 1.6))), re = Math.max(1, Math.min(5, Math.round(life / 0.05)));
    for (let k = 0; k < re; k++) {
      const t = delay + k * life / re, l = life / re * 1.25, br = Math.floor(R() * n); let ax = p0.x, ay = p0.y, az = p0.z;
      for (let i = 1; i <= n; i++) {
        const u = i / n, j = i === n ? 0 : jitter * D * 0.5 * Math.sin(u * Math.PI) ** 0.5, bx = p0.x + (p1.x - p0.x) * u + (R() - 0.5) * j, by = p0.y + (p1.y - p0.y) * u + (R() - 0.5) * j, bz = p0.z + (p1.z - p0.z) * u + (R() - 0.5) * j;
        this._seg(ax, ay, az, bx, by, bz, c, width * (1.15 - 0.3 * u), l, 0, 0, 0, 0, t);
        if (branches && (i + br) % Math.max(2, Math.floor(n / branches)) === 0) { const s = D * (0.1 + R() * 0.16); this._seg(bx, by, bz, bx + (R() - 0.5) * s * 2, by + (R() - 0.3) * s, bz + (R() - 0.5) * s * 2, c, width * 0.55, l, 0, 1, 0, 0, t); }
        ax = bx; ay = by; az = bz;
      }
    }
  }
  beam(p0, p1, { color = '#ffffff', width = 0.3, life = 0.25, delay = 0, flicker = 0 } = {}) { this._seg(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, col(color), width, life, 0, 0, flicker, 0, delay); }
  /** Đèn hắt trên lòng bát (và lên con quay): r bán kính, k độ sáng. */
  light(p, { color = '#ffd9a0', r = 4, k = 1, life = 0.22 } = {}) { if (this.g < 0.4) return; k *= this.g; const l = this.lights[this.iL]; this.iL = (this.iL + 1) % this.lights.length; l.p.copy(p); l.c.copy(col(color)); l.r = r; l.k = k; l.t0 = this.time; l.life = life; }
  /** Sóng chạy trên mặt bát ướt. */
  wave(p, { k = 1, r = 5, life } = {}) { if (this.g < 0.4) return; k *= this.g; const w = this.waves[this.iW]; this.iW = (this.iW + 1) % this.waves.length; w.x = p.x; w.z = p.z; w.r = r; w.k = k; w.t0 = this.time; w.life = life || 0.25 + r * 0.07; }
  floor(kind, p, { r = 3, color = '#ff7a1f', life = 1.5, delay = 0 } = {}) {
    if (this.g < 0.6) return; if (kind !== 'rune') { r *= 0.8; life = Math.min(life, 1.1); }
    const o = this.pDecals, k = Math.max(0, ['fire', 'frost', 'crack', 'scorch', 'rune', 'gust'].indexOf(kind)), t = this.time + delay, i = o.next(t + life), a = i * 4, b = i * 3, c = col(color);
    o.aP[a] = p.x; o.aP[a + 1] = p.y; o.aP[a + 2] = p.z; o.aP[a + 3] = t; o.aM[a] = life; o.aM[a + 1] = r; o.aM[a + 2] = k; o.aM[a + 3] = this.R(); o.aC0[b] = c.r; o.aC0[b + 1] = c.g; o.aC0[b + 2] = c.b;
  }
  // ───── đạo diễn: thời gian, máy quay, kính
  shake(amp = 0.1, sec = 0.2) { amp *= this.g * 0.7; if (this.g < 0.5) return; if (this.reduce) amp *= 0.25; if (amp >= this.shakeA * (this.shakeT / this.shakeD || 0)) { this.shakeA = amp; this.shakeT = this.shakeD = sec; } }
  /** Khung va đập: 'black' chữ thập trên nền đen, 'pale' bóng đen nền nhạt, 'ink' mực cào; 'soft' chỉ hắt sáng nhẹ. Tự hạn chế: cách nhau ≥ 0,4 giây, tối đa 3 lần mỗi giây. */
  flash(variant = 'soft', color = '#ffffff', { p, sec } = {}) {
    if (this.g < 0.9) return false; const now = this.real || 0; if (now - this.flashAt[0] < 1 && this.flashAt[0] > 0) return false; if (now - this.flashAt[2] < 0.4) return false;
    if (this.reduce && variant !== 'soft') variant = 'soft';
    if (variant !== 'soft' && now - this.lastImpact < 1.1) variant = 'soft';
    this.flashAt[0] = this.flashAt[1]; this.flashAt[1] = this.flashAt[2]; this.flashAt[2] = now; if (variant !== 'soft') this.lastImpact = now;
    this.post?.impact(variant === 'white' ? 'soft' : variant, col(color), p || null, Math.min(0.1, sec || (variant === 'soft' ? 0.09 : 0.05))); return true;
  }
  impact(color, p) { let v = Math.floor(this.R() * 3); if (v === this.lastVar) v = (v + 1) % 3; this.lastVar = v; return this.flash(['black', 'pale', 'ink'][v], color, { p }); }
  stop(sec) { if (this.speed >= 4 || this.g < 0.6) return; this.stopT = Math.max(this.stopT, sec / this.speed); }
  slow(k = 0.35, sec = 0.18) { if (this.speed >= 4 || this.g < 0.9) return; if (this.slowT > 0 && k > this.slowK) return; this.slowK = k; this.slowT = sec / this.speed; }
  aberr(k = 0.006, sec = 0.12) { if (this.g < 0.9) return; k *= 0.6; if (this.reduce) k *= 0.3; if (k >= this.abK * (this.abT / this.abD || 0)) { this.abK = k; this.abT = this.abD = sec; } }
  radial(k = 0.3, sec = 0.2, p) { if (this.g < 0.9) return; k *= 0.6; if (this.reduce) k *= 0.4; this.raK = k; this.raT = this.raD = sec; if (p) this.post?.center(p); }
  cam(o) { this.director?.cam(o); }
  dim(k = 0.5, sec = 0.5) { if (this.g < 0.9) return; this.dimGoal = k; this.dimT = sec; }
  add(object3d, { life = 1, update, done } = {}) { this.root.add(object3d); const o = { o: object3d, life, update, done, t: 0 }; this.objs.push(o); return o; }
  after(sec, fn) { const g = this.g, sig = this.sig; this.sched.push({ at: this.time + sec, fn: () => { this.sig = sig; this.at(g, fn); this.sig = ''; } }); }
  /** Chạy fn với van mở ở mức g (0..1): số hạt, độ sáng, bề rộng, rung, khựng đều nhân theo. */
  at(g, fn) { const o = this.g; this.g = g; try { return fn(); } finally { this.g = o; } }
  topPos(side) { return this.tops[side] ? this.tops[side].pos : this._tp[side]; }
  foePos(side) { return this.topPos(1 - side); }
  top(side) { return this.tops[side]; }
  color(side) { return this.colors[side]; }
  floorY(x, z) { const r = Math.hypot(x, z) / W; return r > 1.16 ? -0.95 : bowlY(r) * W; }
  toWorld(x, y, z = 0, out = new V()) { return out.set(x * W, (bowlY(Math.hypot(x, y)) + z) * W, y * W); }

  /** Tách thời gian thật thành thời gian sim và thời gian fx: khựng hình thì tia lửa vẫn trôi chậm. */
  clock(dt, out) {
    this.real = (this.real || 0) + dt; let k = 1, f = 1;
    if (this.stopT > 0) { this.stopT -= dt; k = 0; f = 0.4; } else if (this.slowT > 0) { this.slowT -= dt; const e = Math.min(1, this.slowT / 0.08); k = 1 + (this.slowK - 1) * e; f = 0.35 + 0.65 * k; }
    out.sim = dt * k * this.speed; out.fx = dt * f * (1 + (this.speed - 1) * 0.6); return out;
  }
  /** dt theo đồng hồ fx; real theo đồng hồ thật (rung, kính). */
  update(dt, real = dt) {
    this.time += dt; this.u.uTime.value = this.time; const t = this.time;
    if (this.sched.length) for (let i = 0; i < this.sched.length; i++) { const s = this.sched[i]; if (s.at <= t) { this.sched.splice(i--, 1); s.fn(); } }
    for (let i = 0; i < this.objs.length; i++) { const o = this.objs[i]; o.t += dt; const k = Math.min(1, o.t / o.life); o.update?.(o.t, k); if (o.t >= o.life) { this.objs.splice(i--, 1); o.o.removeFromParent(); o.done?.(); } }
    for (let s = 0; s < 2; s++) { const p = this.tops[s]; const v = this.u.uTops.value[s]; if (p) v.set(p.pos.x, p.pos.z, 0, p.pos.y - this.floorY(p.pos.x, p.pos.z) - 0.74 * TOP); }
    this._gusts(dt); this._drawRibbons(dt); this._drawChips(dt);
    this.pSparks.flush(t); this.pSoft.flush(t); this.pArcs.flush(t); this.pSegs.flush(t); this.pDecals.flush(t);
    // đèn và sóng sang shader bát; đèn mạnh nhất hắt lên thân con quay
    let best = null, bk = 0; const A = this.arena;
    for (let i = 0; i < this.lights.length; i++) { const l = this.lights[i], u = (t - l.t0) / l.life, k = u < 0 || u >= 1 ? 0 : l.k * (1 - u) * (1 - u); if (k > bk) { bk = k; best = l; } A?.setLight(i, l.p, l.c, l.r, k); }
    this.key.intensity = Math.min(2, bk) * 13; if (best) { this.key.position.copy(best.p); this.key.position.y += 0.9; this.key.color.copy(best.c); this.key.distance = best.r * 2.4; }
    for (let i = 0; i < this.waves.length; i++) { const w = this.waves[i], u = (t - w.t0) / w.life; A?.setWave(i, w.x, w.z, u < 0 || u >= 1 ? 0 : w.r * (1 - (1 - u) * (1 - u)), u < 0 || u >= 1 ? 0 : w.k * (1 - u)); }
    this.dimT -= real; if (this.dimT <= 0) this.dimGoal = 0; this.dimK += (this.dimGoal - this.dimK) * (1 - Math.exp(-real * 14)); A?.setDim(this.dimK);
    const P = this.post; if (P) { this.abT = Math.max(0, this.abT - real); this.raT = Math.max(0, this.raT - real); P.aberr = this.abK * this.abT / this.abD; P.radial = this.raK * Math.min(1, this.raT / this.raD * 1.5); }
    this.shakeT = Math.max(0, this.shakeT - real);
  }
  shakeNow() { const k = this.shakeT / this.shakeD; return this.shakeA * k * k; }
  setViewport(hPx, cam) { this.u.uPx.value = cam.projectionMatrix.elements[5] * hPx / 2; }
  mount() { for (const p of [this.pSparks, this.pSoft, this.pArcs, this.pSegs, this.pDecals]) this.root.add(p.mesh); }
  clear() {
    if (this.gustL) this.gustL.length = 0; this.arcs = null;
    for (const p of [this.pSparks, this.pSoft, this.pArcs, this.pSegs, this.pDecals]) p.clear();
    for (const r of this.ribs) { r.on = false; r.live = false; r.dirty = true; r.keep = false; } for (const k in this.chipSets) { this.chipSets[k].A.fill(9); this.chipSets[k].live = 1; this.chipSets[k].L.fill(1); }
    for (const o of this.objs) o.o.removeFromParent(); this.objs.length = 0; this.sched.length = 0; for (const l of this.lights) l.t0 = -9; for (const w of this.waves) w.t0 = -9;
    this.stopT = this.slowT = this.shakeT = this.abT = this.raT = 0; this.dimT = 0; this.dimGoal = this.dimK = 0;
  }
  dispose() { this.root.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); }); this.root.removeFromParent(); this.key.removeFromParent(); }
}
