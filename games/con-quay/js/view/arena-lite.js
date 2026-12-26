// Sân bậc nhẹ: lòng bát, thành, bàn, nền nằm sẵn trong một tấm ảnh nướng (art/lite-<sân>.webp, làm bằng tools/bake-lite.mjs từ chính arena.js)
// nên cả khung cảnh là một lượt vẽ, một lần tra ảnh mỗi điểm. Bóng, ánh hắt, đèn của cú va là các mảng nhỏ ôm lòng bát (một lượt vẽ).
// Cùng các hàm với Arena để battle.js, fx.js, beasts.js gọi như nhau.
import * as THREE from '../../vendor/three.module.min.js';
import { bowlY } from '../sim/physics.js';
import { Arena, THEMES, TABLE_Y, FY, bowlGeometry, crowdParts } from './arena.js';
import { W } from './fx.js';
import { setSurface } from '../surface.js';
import { lightRig, compact, toGeometry, TONE, KEY } from './lite.js';

const TAU = Math.PI * 2, V3 = THREE.Vector3, F = (n) => n.toFixed(4), ID = new THREE.Matrix4();
const RINGS = [0, 0.14, 0.28, 0.42, 0.54, 0.62, 0.7, 0.78, 0.85, 0.9, 0.935, 0.965, 1.0, 1.04, 1.08], FLOOR = 1.1 * W, FAR = 36;
// ───── chỗ của từng mảng trong tấm 1536 x 1024 (gốc ở góc dưới trái, như uv)
const AW = 1536, AH = 1024;
const floorUV = (x, z) => [(x / FLOOR * 0.5 + 0.5) * 768 / AW, (256 + (z / FLOOR * 0.5 + 0.5) * 768) / AH];
const wallUV = (a, z, q) => [(2 + Math.min(1, Math.max(0, (((a / TAU) % 1 + 1) % 1 || (q === 3 ? 1 : 0)) * 4 - q)) * 764) / AW, (q * 64 + 2 + z * 60) / AH];
const tableUV = (x, z) => [(768 + (x / FAR * 0.5 + 0.5) * 640) / AW, (384 + (z / FAR * 0.5 + 0.5) * 640) / AH];
const bgUV = (u, h) => [(769 + Math.abs((((u * 2 + 0.25) % 1 + 1) % 1) * 2 - 1) * 766) / AW, (1 + Math.min(1, h / 27) * 382) / AH];

/** Khung cảnh tĩnh kèm uv vào tấm nướng. fine: lưới dày của arena.js, chỉ dùng lúc nướng. part: aS (0 bát, 1 bàn, 2 nền). */
export function sceneGeometry(fine, bowl = bowlGeometry) { // bowl: sân có lòng riêng (arena-chao.js)
  const g = fine ? bowl() : bowl(RINGS, 72), P = g.attributes.position, N = g.attributes.normal, Z = g.attributes.aZ, I = g.index.array, map = new Map(), pos = [], nor = [], az = [], uv = [], s = [], idx = [];
  const put = (x, y, z, n, k, zz, u, part) => { pos.push(x, y, z); nor.push(...n); az.push(zz, k); uv.push(...u); s.push(part); return s.length - 1; };
  for (let t = 0; t < I.length; t += 3) {
    let zm = 0, cx = 0, cz = 0; for (let j = 0; j < 3; j++) { const i = I[t + j]; zm = Math.max(zm, Z.getX(i)); cx += P.getX(i); cz += P.getZ(i); } const c = zm > 0 ? 1 + Math.min(3, Math.floor(((Math.atan2(cz, cx) / TAU + 1) % 1) * 4)) : 0;
    for (let j = 0; j < 3; j++) { const i = I[t + j], k = i * 8 + c; let v = map.get(k); if (v === undefined) { const x = P.getX(i), z = P.getZ(i); v = put(x, P.getY(i), z, [N.getX(i), N.getY(i), N.getZ(i)], Z.getY(i), Z.getX(i), c ? wallUV(Math.atan2(z, x), Z.getX(i), c - 1) : floorUV(x, z), 0); map.set(k, v); } idx.push(v); }
  }
  const R = bowl === bowlGeometry ? [9.2, 14, 22, FAR] : [1.2, 5.5, 9.2, 14, 22, FAR], S = 48; /* bát của sân cũ che kín mặt bàn, chảo thì hở nên đất phải liền tới dưới đáy */ let b = s.length; for (const r of R) for (let i = 0; i <= S; i++) { const a = i / S * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; put(x, TABLE_Y, z, [0, 1, 0], 0, 0, tableUV(x * 0.999, z * 0.999), 1); }
  for (let r = 0; r < R.length - 1; r++) for (let i = 0; i < S; i++) { const a = b + r * (S + 1) + i, c = a + S + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
  b = s.length; for (let i = 0; i <= S; i++) for (const h of [0, 27]) { const u = i / S, t = u * TAU; put(Math.sin(t) * FAR, h - 1, Math.cos(t) * FAR, [0, 0, 0], 0, 0, bgUV(u, h), 2); }
  for (let i = 0; i < S; i++) { const a = b + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const o = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', pos, 3], ['normal', nor, 3], ['aZ', az, 2], ['uv', uv, 2], ['aS', s, 1]]) o.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); o.setIndex(idx); return o;
}

const SCENE_VS = `attribute vec2 aZ; attribute float aS; varying vec2 vU; varying vec3 vA; uniform vec3 uBr, uLedG, uRunC; uniform vec4 uRun; uniform float uDip, uPulse;
  void main(){ vec3 p=position; float r=length(p.xz)/${F(W)};
    if(aS<.5){ float a=atan(p.z,p.x), d=abs(a-uBr.x); if(d>3.14159) d=6.28319-d; float br=uBr.z*smoothstep(uBr.y+.03,uBr.y-.03,d)*step(.01,aZ.x)*(1.-aZ.y), jag=fract(sin(floor(a*38.)*12.9898)*43758.5)*.45;
      p.y=mix(p.y,${F((FY + 0.012) * W)}+jag*step(.2,aZ.x)*step(aZ.x,.75),br*step(aZ.x,.8)); p.y-=uDip*(1.-min(1.,r));
      float led=smoothstep(.09,0.,abs(aZ.x-.133))*step(.01,aZ.x)*(1.-aZ.y), rail=smoothstep(.03,0.,abs(r-.935))*step(aZ.x,.01), d2=mod(a-uRun.x+3.14159,6.28319)-3.14159; d2*=uRun.y; float run=smoothstep(-1.5,0.,d2)*step(d2,.09)*uRun.z;
      vA=uLedG*led*uPulse*.7+uRunC*(led+rail*.8)*run*run; } else vA=vec3(0.);
    vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const SCENE_FS = 'varying vec2 vU; varying vec3 vA; uniform sampler2D map; uniform vec3 uDimG; void main(){ gl_FragColor=vec4(texture2D(map,vU).rgb*uDimG+vA,1.); }';
const CROWD_VS = `attribute vec4 aC; attribute vec3 aC1, aC2; attribute float aS; varying vec3 vC; uniform float uHop, uTime, uDim, uWin; uniform vec3 uKeyD, uKeyC, uRimC; uniform vec4 uL[2]; uniform vec3 uLc[2]; ${TONE}
  void main(){ vec4 p=instanceMatrix*vec4(position,1.); p.y+=uHop*(.5+aS)*abs(sin(aS*20.+uTime*14.)); vec3 N=normalize(mat3(instanceMatrix)*normal), V=normalize(cameraPosition-p.xyz); float m=floor(aC.a*255.+.5); vec3 k=m<.5?aC1:m<1.5?aC2:vec3(.16,.17,.2);
    float df=max(dot(N,uKeyD),0.), r=length(p.xz), ao=smoothstep(${F(TABLE_Y - 0.1)},${F(TABLE_Y + 0.9)},p.y); vec3 c=k*(.05+.55*df)*(.35+.65*ao)*uKeyC; vec3 R=reflect(-V,N); c+=uKeyC*pow(max(dot(R,uKeyD),0.),14.)*(.12+step(1.5,m)*.5)+uRimC*.05*pow(1.-max(dot(N,V),0.),3.); c+=vec3(.09,.13,.2)*smoothstep(-.1,1.,R.y)*(.1+step(1.5,m)*.4);
    vec2 pq=p.xz-vec2(-3.,-2.); c*=(.22+.8*exp(-dot(pq,pq)*.0040))*.72; for(int i=0;i<2;i++){ float a=max(0.,1.-length(uL[i].xz-p.xz)/max(uL[i].w*2.4,.01)); c+=uLc[i]*a*a*(k+.05)*.45; }
    float wv=uWin<0.?0.:exp(-pow((r-uWin)*.45,2.)); c+=(k*2.2+.1)*wv; float lm=dot(c,vec3(.3,.6,.1)); c=mix(vec3(lm),c,.7)*.85*(1.-uDim*.9); vC=tone(c); gl_Position=projectionMatrix*viewMatrix*p; }`;
// Mảng ôm lòng bát. aA = (x, z, bán kính, 0 bóng | 1 đèn), aB = (màu, độ đậm)
const PATCH_VS = `attribute vec4 aA, aB; varying vec2 vL; varying vec4 vC; varying float vK; uniform float uDip;
  float bowlH(vec2 q){ float r=length(q)/${F(W)}; float e=max(0.,r-.575); return ${F(W)}*(.11*r*r+.225*e*e); }
  void main(){ if(aB.a+aB.r+aB.g+aB.b<.004){ gl_Position=vec4(2.,2.,2.,1.); return; } vL=position.xy; vC=aB; vK=aA.w; vec2 q=aA.xy+position.xy*aA.z; float r=length(q); if(r>${F(1.075 * W)}) q*=${F(1.075 * W)}/r; gl_Position=projectionMatrix*viewMatrix*vec4(q.x,bowlH(q)+.05-uDip*(1.-min(1.,length(q)/${F(W)})),q.y,1.); }`;
const PATCH_FS = 'varying vec2 vL; varying vec4 vC; varying float vK; void main(){ float g=max(0.,1.-dot(vL,vL)); gl_FragColor=mix(vec4(vC.rgb*g*.5,vC.a*smoothstep(0.,.42,g)),vec4(vC.rgb*g*g*g,0.),vK); }';

export class ArenaLite {
  /** Hai phần nặng của constructor làm trước, cách nhịp. */
  static async prep(renderer, theme, beat) { const T = THEMES[theme] || THEMES.toyshop, rig = lightRig(renderer, { key: T.key, rim: T.rim }); await beat(); const geo = sceneGeometry(false); await beat(); return { rig, geo }; }
  constructor(scene, renderer, { theme = 'toyshop', rig, geo } = {}) {
    setSurface(theme);
    this.scene = scene; this.quality = 'low'; this.theme = theme; this.T = THEMES[theme] || THEMES.toyshop; this.group = new THREE.Group(); this.group.name = 'arena'; scene.add(this.group); const T = this.T, G = (c, k = 1) => { const q = new THREE.Color(c); return new THREE.Color(Math.sqrt(q.r * k), Math.sqrt(q.g * k), Math.sqrt(q.b * k)); };
    this.rig = rig || lightRig(renderer, { key: T.key, rim: T.rim }); const v4 = (n, w = 0) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, w));
    this.map = new THREE.Texture(); this.u = { map: { value: this.map }, uTime: { value: 0 }, uBr: { value: new V3() }, uLedG: { value: G(T.led) }, uRunC: { value: new THREE.Color() }, uRun: { value: new THREE.Vector4(0, 1, 0, 0) }, uDip: { value: 0 }, uPulse: { value: 0 }, uDim: { value: 0 }, uDimG: { value: new V3(1, 1, 1) }, uHop: { value: 0 }, uWin: { value: -1 }, uKeyD: { value: KEY }, uKeyC: { value: new THREE.Color(T.key) }, uRimC: { value: new THREE.Color(T.rim) }, uL: { value: v4(2) }, uLc: { value: [new THREE.Color(0, 0, 0), new THREE.Color(0, 0, 0)] }, uEx: { value: 0.92 / 0.6 } };
    const mk = (vs, fs, o) => new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vs, fragmentShader: fs, toneMapped: false, ...o });
    this.bowl = new THREE.Mesh(geo || sceneGeometry(false), mk(SCENE_VS, SCENE_FS, { side: THREE.DoubleSide })); this.bowl.name = 'scene'; this.bowl.frustumCulled = false; this.bowl.renderOrder = 1; this.group.add(this.bowl); // vẽ sau con quay: chỗ bị che khỏi tô
    Arena.prototype._crowd.call(this, 44, { mat: mk(CROWD_VS, 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }'), geo: (b, k) => toGeometry(compact(crowdParts(b, k).map((q) => ({ geo: q.g, m: ID, mat: q.mix })), 0.12)) });
    const n = 10, q = [], ix = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) q.push(i / n * 2 - 1, j / n * 2 - 1, 0); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const pg = new THREE.InstancedBufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); pg.setIndex(ix); this.pa = new THREE.InstancedBufferAttribute(new Float32Array(10 * 4), 4).setUsage(THREE.DynamicDrawUsage); this.pb = new THREE.InstancedBufferAttribute(new Float32Array(10 * 4), 4).setUsage(THREE.DynamicDrawUsage); pg.setAttribute('aA', this.pa); pg.setAttribute('aB', this.pb); pg.instanceCount = 10;
    this.patch = new THREE.Mesh(pg, mk(PATCH_VS, PATCH_FS, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.patch.frustumCulled = false; this.patch.renderOrder = -1; this.patch.name = 'patch'; this.group.add(this.patch);
    this.pulse = 0; this.dipV = 0; this.dipX = 0; this.hopK = 0; this.win = -1; this.moving = 0; this.time = 0; this.li = Array.from({ length: 6 }, () => ({ x: 0, y: 0, z: 0, r: 1, c: new THREE.Color(0, 0, 0), k: 0 })); this._wear();
  }
  /** Sân tự có áo (T.lite): dựng khi gặp lần đầu, giữ lại, mỗi lúc chỉ một áo hiện. */
  _wear() { const L = this.alts ||= {}, k = this.theme, any = Object.values(L)[0]; if (this.T.lite) L[k] ||= this.T.lite(this, { FY }, sceneGeometry); for (const q in L) if (q !== k) L[q].show(false); if (L[k]) L[k].show(true); else any?.back(); }
  /** Đổi sân mà không dựng lại gì: thay ảnh nướng, nướng lại ánh sáng, đổi màu. */
  setTheme(theme) {
    setSurface(theme);
    if (theme === this.theme && this.ready) return this.ready; const T = this.T = THEMES[theme] || THEMES.toyshop, u = this.u, q = new THREE.Color(T.led); this.theme = theme; u.uLedG.value.setRGB(Math.sqrt(q.r), Math.sqrt(q.g), Math.sqrt(q.b)); u.uKeyC.value.set(T.key); u.uRimC.value.set(T.rim); this.rig.retint(T.key, T.rim); this._wear(); this.ready = null; return this.load();
  }
  /** Ảnh sân chưa về thì cả nền là một màu đen: mạng rớt thì xin lại ba lần, và ảnh của sân đã rời thì bỏ. */
  load() { return this.ready ||= new Promise((ok) => { const th = this.theme, end = setTimeout(ok, 15000); let n = 0; const ask = () => { const im = new Image(); im.onerror = () => { if (th === this.theme && ++n < 4) return void setTimeout(ask, 400 * n); clearTimeout(end); console.warn('thiếu ảnh sân', th); ok(); }; im.onload = async () => { clearTimeout(end); try { await im.decode(); } catch { /* cứ dùng */ } if (th !== this.theme) return ok(); const t = this.map; t.image = im; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; ok(); }; im.src = new URL(`../../art/lite-${th}.webp`, import.meta.url).href; }; ask(); }); }
  setLight(i, p, c, r, k) { const l = this.li[i]; l.x = p.x; l.y = p.y; l.z = p.z; l.r = r; l.c.copy(c); l.k = k; }
  setWave() {}
  setDim(k) { this.u.uDim.value = k; const D = this.T.dusk, g = Math.sqrt(Math.max(0, 1 - k * 0.88)) * (D ? 1 - 0.4 * k : 1), m = (i) => g * (D ? 1 + (D[i] - 1) * k : 1); this.u.uDimG.value.set(m(0), m(1), m(2)); } // sân ban ngày thì ngả hoàng hôn
  setTouch(i, x, z, r, k) { const A = this.pa.array, B = this.pb.array, a = (8 + i) * 4; A[a] = x; A[a + 1] = z; A[a + 2] = r * 1.1; A[a + 3] = 0; B[a] = B[a + 1] = B[a + 2] = 0; B[a + 3] = k * 0.85; }
  /** Bóng, bóng tiếp xúc và ánh màu của con quay i (0, 1). */
  setTop(i, p, r, cRing) {
    if (i > 1) return; const A = this.pa.array, B = this.pb.array, a = i * 4, b = (i + 2) * 4; if (!p || !r) { B.fill(0, a, a + 4); B.fill(0, b, b + 4); return; }
    const h = Math.max(0, p.y - bowlY(Math.min(1, Math.hypot(p.x, p.z) / W)) * W - 0.72), o = (h + 0.7) * 0.8 / KEY.y;
    A[a] = p.x - KEY.x * o; A[a + 1] = p.z - KEY.z * o; A[a + 2] = r * (1.12 + h * 0.13); A[a + 3] = 0; B[a] = B[a + 1] = B[a + 2] = 0; B[a + 3] = 0.72 / (1 + h * 0.3);
    A[b] = p.x; A[b + 1] = p.z; A[b + 2] = r * 1.1; A[b + 3] = 0; B[b + 3] = 0.42 / (1 + h * 1.6); if (cRing) { const k = 0.5 / (1 + h * 0.8); B[b] = Math.sqrt(cRing.r) * k; B[b + 1] = Math.sqrt(cRing.g) * k; B[b + 2] = Math.sqrt(cRing.b) * k; }
  }
  update(dt, real) {
    const u = this.u; Arena.prototype.update.call(this, dt, real); const A = this.pa.array, B = this.pb.array, L = this.li.slice().sort((p, q) => q.k - p.k);
    for (let j = 0; j < 4; j++) { const l = L[j], a = (4 + j) * 4; if (l.k < 0.02) { B.fill(0, a, a + 4); continue; } A[a] = l.x; A[a + 1] = l.z; A[a + 2] = l.r * 1.1; A[a + 3] = 1; const k = Math.min(1.1, l.k * 0.6); B[a] = Math.sqrt(l.c.r) * k; B[a + 1] = Math.sqrt(l.c.g) * k; B[a + 2] = Math.sqrt(l.c.b) * k; B[a + 3] = 0; }
    for (let j = 0; j < 2; j++) { const l = L[j]; u.uL.value[j].set(l.x, l.y, l.z, l.r); u.uLc.value[j].copy(l.c).multiplyScalar(l.k); } const r = this.rig.u, l = L[0]; r.uL.value.set(l.x, l.y + 0.9, l.z, l.r * 2.2); r.uLc.value.copy(l.c).multiplyScalar(Math.min(2, l.k) * 1.6);
    this.pa.needsUpdate = this.pb.needsUpdate = true;
  }
  dispose() { for (const q in this.alts) this.alts[q].dispose(); this.group.traverse((m) => { m.geometry?.dispose(); m.material?.dispose?.(); }); this.group.removeFromParent(); this.map.dispose(); this.rig.dispose(); }
}
for (const k of ['run', 'breach', 'hit', 'dip', 'hop', 'winWave', 'knock', 'reset']) ArenaLite.prototype[k] = Arena.prototype[k];
