// Hành Trình: khung chung cho bốn cảnh riêng (mở đầu, chọn linh thú, chọn quà, bản đồ) trên máy vẽ của trận, và bản đồ phấn trên mặt đường.
// Cảnh riêng chỉ vẽ sân, đèn và đồ của mình: trận sắp tới được nạp sẵn (view.ahead) ngay phía sau mà không lộ ra, vì mỗi khung chỉ mặc áo của cảnh trong đúng lúc vẽ rồi trả lại.
import * as THREE from '../../vendor/three.module.min.js';
import { Shot, canvasTex, smooth, inOut } from './formkit.js';
import { noiseTexture } from './fx.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2, GY = -1, NOP = () => {};
/** Bản sao vật liệu với mã sửa, dùng chung uniform với bản gốc nên vẫn chạy theo sân. Mỗi vật liệu một bản, giữ theo sân. */
const COPY = new WeakMap();
export function patched(m, key, vs, fs, add) { let o = COPY.get(m); if (!o) COPY.set(m, (o = {})); if (!o[key]) { const c = (o[key] = m.clone()); c.uniforms = add ? { ...m.uniforms, ...add } : m.uniforms; c.vertexShader = vs(m.vertexShader); c.fragmentShader = fs(m.fragmentShader); m.addEventListener('dispose', () => c.dispose()); } return o[key]; }
const same = (s) => s;

export class Stage extends Shot {
  constructor(v) { super(v); this.g = new THREE.Group(); this.g.name = 'road'; this.g.visible = false; this.dim = 0.5; this.own = []; this.spin = []; }
  /** Lấy khung hình. Không đụng trận đang nạp dở: chỉ dọn trận đã xong. */
  enter() { const v = this.v; v.scene.add(this.g); if (v.phase !== 'idle') this.take(); v.shot = v.koE = null; v.post.imp.t = 0; v.form = this; v.post.sink ||= new THREE.WebGLRenderTarget(8, 8); v.canvas.style.visibility = 'visible'; this.on = true; v.resize(innerWidth, innerHeight, { top: 0, right: 0, bottom: 0, left: 0 }); }
  leave() { const v = this.v; this.reel.drop(); v.cam3.near = 0.5; if (v.form === this) { v.form = null; v.post.sink?.dispose(); v.post.sink = null; } this.on = false; this.g.removeFromParent(); }
  close() { this.leave(); for (const s of this.spin) this.free(s); this.spin.length = 0; for (const o of this.own) o.dispose(); this.own.length = 0; this.g.traverse((m) => { m.geometry?.dispose(); if (m.material && !m.userData.shared) for (const x of [m.material].flat()) x.dispose(); }); this.g.clear(); }
  /** Con quay thật, dựng từng miếng nhỏ, thuộc về cảnh này. */
  async top1(spec, i = 0) { this.v.rivals ||= await import('./rivals3d.js').catch(() => null); const s = await this.top(spec, i, false); if (this.dead) { this.free(s); return null; } this.g.add(s.group); this.spin.push(s); return s; }
  untop(s) { const i = this.spin.indexOf(s); if (i >= 0) this.spin.splice(i, 1); this.free(s); }
  /** Mặc áo của cảnh: set(đối tượng, khoá, giá trị) ghi nhớ để trả lại. Lớp con thêm vào. */
  wear() {}
  draw(dt = 0.016) {
    const v = this.v, L = [], A = v.arena, set = (o, k, x) => { L.push(o, k, o[k]); o[k] = x; }; this.g.visible = true; for (const o of v.scene.children) if (o !== this.g && o !== A.group && o !== v.fx.root && !o.isLight && o.visible) set(o, 'visible', false);
    const d0 = A.u.uDim.value; A.setDim(this.dim); this.wear(set, A); const s = v.post.sink; v.post.sink = null; v.fx.setViewport(v.h * v.dpr, v.cam3); const t = v.post.imp.t; v.post.imp.t = 0; v.post.render(v.scene, v.cam3, dt, NOP); v.post.imp.t = t; v.post.sink = s;
    for (let i = L.length - 3; i >= 0; i -= 3) L[i][L[i + 1]] = L[i + 2]; A.setDim(d0); this.g.visible = false;
  }
  /** Cất lòng chảo hay bát, để trống mặt đất. */
  bareGround(set, A) {
    if (this.v.lite) { if (!A.bowl) return; set(A.bowl, 'material', patched(A.bowl.material, 'flat', (s) => s.replace('vU=uv;', 'vU=uv; if(aS<.5){ gl_Position=vec4(2.); return; }'), same)); for (const m of A.group.children) if (m.name === 'patch' || /^crowd/.test(m.name)) set(m, 'visible', false);
      const gone = A.theme === 'chao' ? 'aK>1.5&&aK<2.5' : STAND[A.theme]?.replaceAll('vP', 'position'); if (gone) for (const m of A.group.children) if (m.name === 'props' && m.visible) set(m, 'material', patched(m.material, 'nostand', (s) => s.replace(/\}\s*$/, `if(${gone}) gl_Position=vec4(2.); }`), same));
      /* bóng của chảo nướng sẵn trong ảnh sân: trải mặt đường lên trên */ const R = (this.roads ||= {}), k = A.theme; if (R[k] === undefined) { if (k === 'chao') { const r = liteRoad(); this.own.push(r.t); R[k] = r.m; } else R[k] = LAID[k] ? liteFloor(A, LAID[k]) : null; if (R[k]) this.g.add(R[k]); } for (const q in R) if (R[q]) R[q].visible = q === k; return; }
    for (const m of A.group.children) { if (m.name === 'bowl' || m.name === 'rail' || /^crowd/.test(m.name)) set(m, 'visible', false); else if (A.theme === 'chao' && m.name === 'props') set(m, 'material', patched(m.material, 'nowok', same, (s) => s.replace('void main(){', 'void main(){ if(vK>1.5&&vK<2.5) discard;'))); else if (A.theme === 'chao' && m.name === 'table') set(m, 'material', patched(m.material, 'road', same, (s) => s.replace('c*=mix(vec3(.34', 'ws=1.; ao=1.; sun=mix(sun,.55,.72); c*=mix(vec3(.34').replace('gl_FragColor=vec4(c,1.);', 'if(road>.01){ float g=texture2D(uAsph,q*.118).a; vec2 e=(q-uLamp.xy)*vec2(.13,.15); float lg=exp(-dot(e,e))*uLamp.z, ve=exp(-dot(q*vec2(.07,.05),q*vec2(.07,.05))); vec3 w=mix(vec3(dot(c,vec3(.3,.5,.2))),c,.8)*(.55+.45*smoothstep(0.,.5,1.-g))*mix(vec3(.62,.74,1.02),vec3(1.75,1.28,.78),lg*.85+.15*ve)*1.12; c=mix(c,w,road); }\n gl_FragColor=vec4(c,1.);').replace('void main(){', 'uniform vec3 uLamp;\nvoid main(){'), { uLamp: this.lampU ||= LAMP })); else if (m.name === 'props' && STAND[A.theme]) set(m, 'material', patched(m.material, 'nostand', same, (s) => s.replace('void main(){', `void main(){ if(${STAND[A.theme]}) discard;`))); else if (m.name === 'table' && GROUND[A.theme]) set(m, 'material', patched(m.material, 'road', same, (s) => GROUND[A.theme].reduce((q, [a, b]) => q.replace(a, b), s).replace('gl_FragColor=vec4(c,1.);', '{ vec2 e=(q-uLamp.xy)*vec2(.13,.15); float lg=exp(-dot(e,e))*uLamp.z; c*=mix(vec3(.66,.72,.86),vec3(1.5,1.2,.86),lg); }\n gl_FragColor=vec4(c,1.);').replace('void main(){', 'uniform vec3 uLamp;\nvoid main(){'), { uLamp: LAMP })); else if (m.name === 'leaves') set(m, 'material', patched(m.material, 'edge', (s) => s.replace(/\}\s*$/, ' if(abs(instanceMatrix[3].x)<8.6&&instanceMatrix[3].z>-12.5) gl_Position=vec4(2.); }'), same)); }
  }
}
// Đồ kê lòng chảo của từng sân (két gỗ, lốp xe, bệ đá) và bóng của nó in sẵn trên nền: bản đồ cất cả hai.
const STAND = { mam: 'abs(vP.x)<10.4&&abs(vP.z)<7.8', dia: 'length(vP.xz)<7.1||(length(vP.xz)<11.2&&vP.y>.7)', bat: 'length(vP.xz)<8.3' };
const GROUND = {
  mam: [['float ao=smoothstep(5.,12.5,r)*(1.-.85*sp);', 'float ao=1.-.85*sp*smoothstep(11.,14.,r);'], [/\{ vec2 e=max\(abs\(q\)[^}]*\}/, '']],
  dia: [['float ao=mix(.42,1.,smoothstep(4.6,10.6,r))*(1.-.6*l.b);', 'l.rb*=smoothstep(12.5,16.,r); float ao=1.-.6*l.b;'], ['mix(.0,1.,smoothstep(4.8,5.4,r))', '1.']],
  bat: [['float ao=mix(.16,1.,smoothstep(7.6,11.8,r))*(1.-.88*l.r);', 'float ao=1.-.88*l.r*smoothstep(11.,14.,r);']],
};
const LAMP = { value: new V3(0, 3, 1) };

// ───────── phấn
export const ICO = {
  dau: (g) => { for (const s of [-1, 1]) { g.moveTo(-0.85 * s, 0.75); g.lineTo(0.72 * s, -0.86); g.moveTo(-0.78 * s, 0.22); g.lineTo(-0.3 * s, 0.7); } },
  kinh: (g) => { g.moveTo(-0.62, -0.2); g.quadraticCurveTo(-1.15, -0.5, -0.95, -1.05); g.quadraticCurveTo(-0.72, -0.62, -0.36, -0.56); g.quadraticCurveTo(0, -0.7, 0.36, -0.56); g.quadraticCurveTo(0.72, -0.62, 0.95, -1.05); g.quadraticCurveTo(1.15, -0.5, 0.62, -0.2); g.quadraticCurveTo(0.8, 0.5, 0.3, 0.86); g.lineTo(-0.3, 0.86); g.quadraticCurveTo(-0.8, 0.5, -0.62, -0.2); g.moveTo(-0.42, -0.14); g.lineTo(-0.14, 0.08); g.moveTo(0.42, -0.14); g.lineTo(0.14, 0.08); g.moveTo(-0.26, 0.5); g.lineTo(0.26, 0.5); },
  sap: (g) => { g.moveTo(-0.95, -0.3); g.lineTo(-0.7, -0.88); g.lineTo(0.7, -0.88); g.lineTo(0.95, -0.3); for (let i = 0; i < 4; i++) { const x = -0.95 + i * 0.475; g.moveTo(x, -0.3); g.quadraticCurveTo(x + 0.24, 0.12, x + 0.475, -0.3); } g.moveTo(-0.95, -0.3); g.lineTo(0.95, -0.3); g.moveTo(-0.72, 0); g.lineTo(-0.72, 0.88); g.lineTo(0.72, 0.88); g.lineTo(0.72, 0); },
  quan: (g) => { g.moveTo(-0.75, -0.1); g.quadraticCurveTo(-0.7, 0.8, -0.2, 0.86); g.lineTo(0.3, 0.86); g.quadraticCurveTo(0.7, 0.75, 0.72, -0.1); g.lineTo(-0.75, -0.1); g.moveTo(0.7, 0.08); g.quadraticCurveTo(1.15, 0.1, 0.98, 0.42); g.quadraticCurveTo(0.85, 0.6, 0.6, 0.55); for (const x of [-0.24, 0.24]) { g.moveTo(x, -0.36); g.quadraticCurveTo(x - 0.24, -0.6, x, -0.76); g.quadraticCurveTo(x + 0.2, -0.9, x, -1.08); } },
  la: (g) => { g.moveTo(-0.5, -0.42); g.quadraticCurveTo(-0.46, -0.98, 0.06, -0.95); g.quadraticCurveTo(0.62, -0.9, 0.54, -0.4); g.quadraticCurveTo(0.46, -0.08, 0.04, 0.12); g.lineTo(0.02, 0.4); g.moveTo(0.02, 0.82); g.lineTo(0.04, 0.86); },
  ruong: (g) => { g.moveTo(-0.85, -0.1); g.lineTo(-0.85, 0.75); g.lineTo(0.85, 0.75); g.lineTo(0.85, -0.1); g.lineTo(-0.85, -0.1); g.quadraticCurveTo(-0.85, -0.78, -0.3, -0.78); g.lineTo(0.3, -0.78); g.quadraticCurveTo(0.85, -0.78, 0.85, -0.1); g.moveTo(-0.14, -0.1); g.lineTo(-0.14, 0.2); g.lineTo(0.14, 0.2); g.lineTo(0.14, -0.1); },
};
export const ICOL = { dau: '#ffffff', kinh: '#ff7a5e', sap: '#ffd35c', quan: '#8df0a2', la: '#d3baff', ruong: '#ffb044' };
const CELL = { dau: 0, kinh: 1, sap: 2, quan: 3, la: 4, ruong: 5, ring: 6, ring2: 7, blob: 8 }, rng = (z) => () => (z = (z * 16807) % 2147483647) / 2147483647;
let ATLAS = null;
/** Tấm 4 x 4 ô nét phấn trắng, màu do đỉnh cho. */
function atlas() {
  if (ATLAS) return ATLAS; const S = 256, { g, t } = canvasTex(S * 4, S * 4), R = rng(77), pen = (path, w) => { g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#fff'; for (let k = 0; k < 3; k++) { g.globalAlpha = 0.62; g.lineWidth = w * (0.6 + R() * 0.5); g.save(); g.translate((R() - 0.5) * w * 0.4, (R() - 0.5) * w * 0.4); g.beginPath(); path(); g.stroke(); g.restore(); } g.globalAlpha = 1; };
  for (const k in CELL) { const i = CELL[k], x = (i % 4 + 0.5) * S, y = (Math.floor(i / 4) + 0.5) * S; g.save(); g.beginPath(); g.rect(x - S / 2, y - S / 2, S, S); g.clip(); g.translate(x, y); if (ICO[k]) pen(() => { const p = { moveTo: (a, b) => g.moveTo(a * 92, b * 92), lineTo: (a, b) => g.lineTo(a * 92, b * 92), quadraticCurveTo: (a, b, c, d) => g.quadraticCurveTo(a * 92, b * 92, c * 92, d * 92) }; ICO[k](p); }, 21); else if (k === 'blob') { const q = g.createRadialGradient(0, 0, 0, 0, 0, S / 2 - 4); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.45, 'rgba(255,255,255,.62)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-S / 2, -S / 2, S, S); } else { const r0 = k === 'ring' ? 106 : 112, w = k === 'ring' ? 17 : 8; pen(() => { for (let j = 0; j <= 70; j++) { const a = 0.4 + j / 70 * 6.55, r = r0 * (1 + 0.013 * Math.sin(a * 3 + i)); g[j ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } }, w); } g.restore(); }
  return (ATLAS = t);
}
const C1 = new THREE.Color();
/** Mọi nét phấn trên mặt đất: một lưới, một lượt vẽ. Dấu và vòng là tấm phẳng, đường là dải; hạt đường ăn vào nét. */
export class Chalk {
  constructor(v) {
    this.v = v; this.u = { t: { value: atlas() }, n: { value: noiseTexture() }, uT: { value: 0 }, uK: { value: 1 }, uB: { value: v.reduce ? 0 : 1 } }; const g = new THREE.BufferGeometry();
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, toneMapped: false, vertexShader: 'attribute vec4 aC; attribute vec4 aT; attribute vec2 aU; varying vec4 vC, vT; varying vec2 vU, vP; void main(){ vC=aC; vT=aT; vU=aU; vP=position.xz; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec4 vC, vT; varying vec2 vU, vP; uniform sampler2D t, n; uniform float uT, uK, uB; void main(){ float a, q=texture2D(n,vP*.42).a*.62+texture2D(n,vP*.21+.3).b*.38;
        if(vT.x<.5) a=texture2D(t,vU).a; else { a=smoothstep(1.,.45,abs(vU.y)); if(vT.x>2.5&&vU.x>uK) discard; if(vT.x>1.5&&vT.x<2.5){ float f=fract(vU.x); a*=smoothstep(.0,.06,f)*smoothstep(.66,.58,f); } }
        if(vT.z<.5) a*=smoothstep(.10,.44,q+.12*vC.a); a*=vC.a*(vT.y>0.?1.-uB*(.16+.16*sin(uT*4.2+vT.y)):1.); if(a<.004) discard; vec3 c=vC.rgb; ${v.lite ? 'gl_FragColor=vec4(sqrt(c),a);' : 'gl_FragColor=vec4(c*1.05,a);'} }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.start();
  }
  start() { this.p = []; this.c = []; this.uv = []; this.ty = []; this.ix = []; this.y = GY + 0.02; }
  _q(P, U, col, a, type, ph, flat) { const o = this.p.length / 3; C1.set(col); for (let i = 0; i < 4; i++) { this.p.push(P[i][0], this.y, P[i][1]); this.uv.push(...U[i]); this.c.push(C1.r, C1.g, C1.b, a); this.ty.push(type, ph, flat ? 1 : 0, 0); } this.ix.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  /** Dấu ô `k` tại (x, z), nửa bề ngang w, nửa bề sâu d. pulse: pha thở, 0 là đứng yên. */
  mark(k, x, z, w, d, col, a = 1, pulse = 0) { const i = CELL[k], u = i % 4 / 4, v = 1 - Math.floor(i / 4) / 4, e = 0.004; this._q([[x - w, z - d], [x + w, z - d], [x - w, z + d], [x + w, z + d]], [[u + e, v - e], [u + 0.25 - e, v - e], [u + e, v - 0.25 + e], [u + 0.25 - e, v - 0.25 + e]], col, a, 0, pulse, k === 'blob'); }
  /** Đường từ A tới B [x, z] rộng w, cong nhẹ. type 1 liền, 2 đứt, 3 hiện dần theo uK. */
  line(A, B, w, col, a = 1, type = 1, { g0 = 0, g1 = 0, bend = 0, pulse = 0 } = {}) {
    const dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz), len = l - g0 - g1; if (len < 0.2) return; const nx = -dz / l, nz = dx / l, n = 14, at = (k) => { const s = (g0 + len * k) / l, b = bend * Math.sin(Math.PI * k); return [A[0] + dx * s + nx * b, A[1] + dz * s + nz * b]; }, dash = Math.max(2, Math.round(len / 0.62));
    for (let i = 0; i < n; i++) { const p = at(i / n), q = at((i + 1) / n), u = (k) => (type === 2 ? k * dash : k); this._q([[p[0] - nx * w, p[1] - nz * w], [q[0] - nx * w, q[1] - nz * w], [p[0] + nx * w, p[1] + nz * w], [q[0] + nx * w, q[1] + nz * w]], [[u(i / n), -1], [u((i + 1) / n), -1], [u(i / n), 1], [u((i + 1) / n), 1]], col, a, type, pulse, false); }
  }
  done() { const g = this.mesh.geometry, F = (n, l, s) => { const o = g.attributes[n]; if (o && o.array.length >= l.length) { o.array.set(l); o.needsUpdate = true; } else g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(Math.ceil(l.length * 1.3 / s) * s).fill(0).map((_, i) => l[i] ?? 0), s)); }; const big = !g.attributes.position || g.attributes.position.array.length < this.p.length; if (big && g.attributes.position) { g.dispose(); for (const k of ['position', 'aC', 'aU', 'aT']) g.deleteAttribute(k); } F('position', this.p, 3); F('aC', this.c, 4); F('aU', this.uv, 2); F('aT', this.ty, 4); g.setIndex(this.ix); }
}
/** Mặt đường của bậc nhẹ: tấm nướng có sẵn bóng chảo ở giữa nên trải một tấm nhựa đường riêng lên trên. */
/** Bậc nhẹ, sân 2 tới 4: bóng của đồ kê nướng sẵn giữa ảnh sân. Lấy một mảnh nền sạch của chính ảnh đó (tâm x, z, nửa cạnh) lát gương lên chỗ bóng (điều kiện mờ mép theo q). */
const LAID = { mam: { at: [-22.5, 9, 6], a: 'smoothstep(13.,11.,abs(q.x))*smoothstep(11.5,9.5,abs(q.y))' }, dia: { at: [-23.6, -10, 4.5], a: 'smoothstep(11.2,10.2,length(q-vec2(1.2,-.8)))' }, bat: { at: [18, 3.9, 3.28], a: 'smoothstep(11.,9.6,length(q))' } };
function liteFloor(A, { at: [x, z, h], a }) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { map: A.u.map, uDimG: A.u.uDimG }, vertexShader: 'varying vec2 q; void main(){ vec4 p=modelMatrix*vec4(position,1.); q=p.xz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `varying vec2 q; uniform sampler2D map; uniform vec3 uDimG; void main(){ float h=${h.toFixed(2)}; vec2 s=vec2(${x.toFixed(2)},${z.toFixed(2)})-h+abs(mod(q,4.*h)-2.*h), u=(vec2(768.,384.)+(s/72.+.5)*640.)/vec2(1536.,1024.); gl_FragColor=vec4(texture2D(map,u).rgb*uDimG,${a}); }` })); m.position.set(0, GY + 0.01, 0); m.renderOrder = 1.5; m.frustumCulled = false; return m;
}
function liteRoad() {
  const { c, g, t } = canvasTex(256, 256, true), R = rng(5); void c; g.fillStyle = '#3b3835'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const k = 40 + R() * 70 | 0; g.fillStyle = `rgba(${k + 8},${k + 3},${k - 4},.75)`; g.beginPath(); g.ellipse(R() * 256, R() * 256, 0.7 + R() * 1.9, 0.6 + R() * 1.3, R() * 3, 0, 7); g.fill(); } t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 27).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { t: { value: t }, uLamp: LAMP }, vertexShader: 'varying vec2 q; void main(){ vec4 p=modelMatrix*vec4(position,1.); q=p.xz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: 'varying vec2 q; uniform sampler2D t; uniform vec3 uLamp; void main(){ vec2 e=(q-uLamp.xy)*vec2(.13,.15); float lg=exp(-dot(e,e))*uLamp.z; vec3 c=texture2D(t,q*.115).rgb*mix(vec3(.66,.74,.95),vec3(1.5,1.24,.92),lg); gl_FragColor=vec4(sqrt(c*1.7),smoothstep(-12.6,-11.2,q.y+.5*sin(q.x*1.3))); }' })); m.position.set(0, GY + 0.01, 1); m.renderOrder = 1.5; m.frustumCulled = false; return { m, t };
}

// ───────── bản đồ
const X = 6.1, PITCH = 0.78, FOV = 42, CAM_H = 21, CAM_Z = 16.6, CLOSE = 0.43, hash = (s) => { let h = 7; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 7) % 1000) / 1000 - 0.5; };
export class MapShot extends Stage {
  constructor(v) { super(v); this.chalk = new Chalk(v); this.g.add(this.chalk.mesh); this.foes = new Map(); this.cam.fov = FOV; this.cur = 0; this.hold = 0; }
  wear(set, A) { this.bareGround(set, A); LAMP.value.set(this.mp?.x || 0, (this.mp?.z ?? 5) - 1.5, 1); }
  /** Nhận bản đồ của chương. */
  load(map) { this.map = map; this.by = Object.fromEntries(map.rows.flat().map((q) => [q.id, q])); this.top_ = map.rows.length; this.cur = this.level(map.at); this.lay(); }
  /** Bậc: 0 là chỗ đứng đầu chương, hàng r là r + 1, trùm là bậc cuối. */
  level(id) { return id ? this.by[id].row + 1 : 0; }
  /** Máy quay đứng yên; bậc nào nằm đâu là tính theo chỗ mình đang đứng: hàng kế luôn rộng chỗ, các hàng xa dồn lại dưới chân trùm, nên cả chặng luôn thấy hết. */
  lay(c = this.cur) {
    this.cur = c; const low = innerHeight < 560 /* điện thoại: hàng xa sát nhau, nên hàng gần nhường chỗ */, Y1 = low ? 0.675 : 0.64, YM = low ? 0.86 : 0.835, YB = low ? 0.28 : 0.295, m = this.top_ - c, y1 = m < 2 ? CLOSE + (Y1 - CLOSE) * Math.max(0, m - 1) : Y1, yOf = (i) => (i <= 0 ? YM - i * 0.155 : i <= 1 ? YM + (y1 - YM) * i : m <= 1 ? y1 : y1 + (YB - y1) * Math.max(0, (i - 1) / Math.max(1, m - 1)) ** 0.82), t = Math.tan(FOV * Math.PI / 360), zOf = (y) => CAM_Z - (CAM_H - GY) / Math.tan(PITCH + Math.atan((2 * y - 1) * t)); this.P = {}; this.gapZ = zOf(yOf(1)) - zOf(yOf(2));
    for (const r of this.map.rows) for (const q of r) { const boss = q.kind === 'trum'; this.P[q.id] = [boss ? 0 : (q.lane - 1) * X + hash(q.id) * 1.5, zOf(yOf(q.row + 1 - c) + (boss ? 0 : hash(q.id + 'z') * 0.014 + (m > 2 ? 0.026 * Math.max(0, Math.min(1, (q.row - c) / (m - 2))) : 0)))]; } this.home = [0, zOf(yOf(-c))];
    for (const [id, o] of this.foes) if (o.s) { const p = this.P[id], g = o.s.group; g.position.x = p[0]; g.position.z = p[1]; }
  }
  at(id) { return (id && this.P[id]) || this.home; }
  /** Con quay của mình theo vòng hiện có; không đổi món thì giữ con cũ. */
  async dress(spec) { const k = JSON.stringify([spec.core, spec.ring, spec.disk, spec.tip]); if (k === this.meK) return; this.meK = k; const s = await this.top1(spec, 0); if (!s) return; if (this.meK !== k) return this.untop(s); if (this.me) this.untop(this.me); this.me = s; this.seat(); }
  seat(p = this.at(this.map.at)) { this.mp = new V3(p[0], GY, p[1]); if (this.me) this.put(this.me, this.mp, 0.4, 1.5, 0.05, -0.05); }
  /** Địch của một nút, dựng khi cần. Trùm thì tối đi: nó là đích, không phải lựa chọn. */
  foe(id) { const n = this.by[id]; if (!n?.foe || this.foes.has(id)) return this.foes.get(id)?.p; const o = { s: null }; this.foes.set(id, o); o.p = this.top1({ ...n.foe, far: 1 }, 1).then((s) => { if (!s) return; o.s = s; const boss = n.kind === 'trum', p = this.P[id]; if (boss) for (const m of s.see?.mats || []) if (m.color) { m.color.multiplyScalar(0.62); if ('envMapIntensity' in m) m.envMapIntensity *= 0.55; m.emissiveIntensity *= 0.6; } this.put(s, new V3(p[0], GY, p[1]), boss ? -1.25 : 0.3, boss ? 1.5 : 1.1); if (boss) this.under(s, p); s.group.visible = boss || id === this.hov; }).catch((e) => console.warn('địch trên bản đồ', e.message)); return o.p; }
  /** Trùm cao quá thì thu nhỏ cho đầu nằm dưới thanh trên. */
  under(s, p) { this.look(); this.aim(); s.group.updateMatrixWorld(true); const b = new THREE.Box3(), q = new THREE.Box3(); s.group.traverseVisible((m) => { if (m.isMesh && m.geometry?.attributes.position && !m.material.transparent) { m.geometry.boundingBox || m.geometry.computeBoundingBox(); b.union(q.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld)); } }); if (b.isEmpty()) return; const bar = (document.querySelector('.rd__bar')?.offsetHeight || innerHeight * 0.1) + 6, foot = this.px(new V3(p[0], GY, p[1]))[1], top = this.px(new V3(p[0], b.max.y, b.min.z))[1], k = (foot - bar) / Math.max(1, foot - top); if (k < 1) this.put(s, new V3(p[0], GY, p[1]), -1.25, 1.5 * Math.max(0.5, k)); }
  /** next: id chọn được; hov: đang ngắm; taken: đang lăn tới. */
  paint({ next = this.next || [], hov = null, roll = null } = {}) {
    this.next = next; this.hov = hov; const { map, chalk: c } = this, at = map.at, far = Math.min(1.1, Math.max(0.52, this.gapZ * 0.33)),  seen = new Set(), live = new Set(next); for (const id of live) for (const t of this.by[id].to) live.add(t); const row = at ? this.by[at].row : -1, R = (id) => (this.by[id].kind === 'trum' ? 2.9 : next.includes(id) ? 2.05 : id === at ? ps : far * 1.2); c.start(); const ps = this.me ? 2 : 0;
    // đường: đã lăn thì nét liền trắng, đi được thì vàng, còn lại đứt
    const trail = [...map.done.filter((id) => id !== at), at].filter(Boolean); let prev = null; for (const id of trail) { c.line(this.at(prev), this.at(id), 0.085, '#f3eee0', 0.8, 1, { g0: prev ? 1.35 : 0.2, g1: id === at ? ps : 1.35 }); prev = id; }
    for (const r of map.rows) for (const n of r) { if (n.row < row) continue; for (const t of n.to) { const from = n.id === at; if (from && next.includes(t)) continue; const ok = live.has(n.id) && live.has(t); c.line(this.at(n.id), this.at(t), 0.062, '#f6f1e2', ok ? 0.85 : 0.25, 2, { g0: R(n.id), g1: R(t), bend: hash(n.id + t) * 0.8 }); } }
    for (const id of next) c.line(this.at(at), this.at(id), id === hov ? 0.17 : 0.1, '#ffc93d', id === hov ? 1 : 0.8, 1, { g0: ps, g1: R(id), pulse: id === hov ? 0 : 0.01 + next.indexOf(id) });
    if (roll) c.line(this.at(at), this.at(roll), 0.13, '#ffffff', 1, 3, { g0: ps * 0.6, g1: this.by[roll].kind === 'trum' ? 2.6 : 1.2 });
    for (const id in this.by) {
      const n = this.by[id], [x, z] = this.P[id], nx = next.includes(id), done = map.done.includes(id) || id === at; seen.add(id); if (n.kind === 'trum') { c.mark('blob', x + 0.2, z, 3.1, 2.7, '#000000', 0.8); c.mark('ring', x, z, 2.7, 2.35, nx ? '#ffc93d' : '#d8412c', nx ? 1 : 0.8, nx ? 1 : 0); continue; }
      if (nx) { c.mark('ring', x, z, 2, 1.9, '#ffcf45', 1, id === hov ? 0 : 0.01 + next.indexOf(id)); if (id === hov) c.mark('ring2', x, z, 2.28, 2.18, '#ffe08a', 0.9); if (id === hov && n.foe) c.mark('blob', x + 0.15, z, 2, 1.8, '#000000', 0.8); else c.mark(n.kind, x, z, 1.18, 1.62, n.kind === 'dau' ? '#ffffff' : ICOL[n.kind], 1); continue; }
      if (done) { const w = id === at ? 2.05 : 1.45; c.mark('ring', x, z, w, w * 0.95, '#f3eee0', 0.85); if (id !== at) c.mark(n.kind, x, z, 0.78, 1.06, '#cfcabd', 0.6); continue; } const a = n.row <= row ? (this.v.lite ? 0.24 : 0.16) : live.has(id) ? 1 : this.v.lite ? 0.6 : 0.4, w = far * (innerHeight < 560 ? 0.94 : 1); c.mark(n.kind, x, z, w, w * 1.36, ICOL[n.kind], a); }
    const p = this.mp || new V3(this.home[0], GY, this.home[1]); c.mark('blob', p.x + 0.15, p.z, 2.4, 2.1, '#000000', 0.75); c.done(); for (const [id, o] of this.foes) if (o.s) o.s.group.visible = this.by[id].kind === 'trum' || id === hov || id === roll;
  }
  look() { const k = this.pan || 0; this.cam.p.set(0, CAM_H, CAM_Z - k * 8); this.cam.at.set(0, CAM_H - Math.sin(PITCH) * 10, CAM_Z - k * 8 - Math.cos(PITCH) * 10); }
  /** Lần đầu vào chương: thấy trùm trước, rồi lướt về chỗ mình đứng. */
  intro() { if (this.v.reduce) { this.pan = 0; this.look(); return Promise.resolve(); } this.pan = 1; return this.reel.wait(0.45).then(() => this.reel.run(1.15, (k) => { this.pan = 1 - k; }, inOut)); }
  /** Vừa tới nút mới: cả tấm bản đồ trôi xuống cho mình về chỗ cũ, hàng kế giãn ra. */
  settle(slide = true) { const to = this.level(this.map.at), from = this.cur; if (Math.abs(to - from) < 0.01 || !slide || this.v.reduce) { this.lay(to); return null; } this.lay(from); return () => this.reel.run(0.55, (k) => { this.lay(from + (to - from) * k); this.seat(); this.paint({ hov: this.hov }); }, inOut); }
  /** Lăn theo nét tới nút; địch thì dừng ngay trước mặt nó. */
  async roll(id) {
    const n = this.by[id], a = this.at(this.map.at), b = this.at(id), foe = !!n.foe, d = Math.hypot(b[0] - a[0], b[1] - a[1]), stop = foe ? Math.max(0, d - (n.kind === 'trum' ? 3.4 : 2.7)) / d : 1, s = this.me, dur = this.v.reduce ? 0.25 : (foe ? 0.4 : 0.55) + d * 0.02; this.paint({ next: [], roll: id }); s?.model.setBlur?.(0.55); this.omega = 24;
    await this.reel.run(dur, (k) => { const u = k * stop, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u; this.seat([x, z]); if (s) s.group.position.y += Math.abs(Math.sin(k * 9)) * 0.05; this.chalk.u.uK.value = k; }, inOut); s?.model.setBlur?.(0); this.omega = 0;
  }
  tick(dt) {
    this.chalk.u.uT.value = this.t; for (const s of this.spin) if (s.group.visible) s.model.update?.(this.t, dt, { omega: s === this.me ? this.omega || (this.v.reduce ? 0 : 1.6) : 0.0, parts: {} }); if (this.me && !this.omega && !this.v.reduce) { this.me.group.rotation.x = 0.06 + 0.035 * Math.sin(this.t * 1.7); this.me.group.rotation.z = -0.05 + 0.035 * Math.cos(this.t * 1.45); }
    const f = this.hov && this.foes.get(this.hov)?.s; if (f && !this.v.reduce) f.group.rotation.y = (this.by[this.hov].kind === 'trum' ? -1.25 : 0.3) + 0.12 * Math.sin(this.t * 1.3); this.look();
  }
  /** Tâm và bán kính nút trên màn. */
  px1(id) { const p = this.P[id], q = (this.tmp ||= new V3()).set(p[0], GY, p[1]), [x, y] = this.px(q), n = this.by[id]; return { x, y, r: this.unit(q) * (n.kind === 'trum' ? 2.7 : 2) }; }
  /** Bỏ con địch không còn ở hàng kế, giữ trùm. */
  prune(keep) { for (const [id, o] of this.foes) if (!keep.includes(id) && this.by[id]?.kind !== 'trum') { this.foes.delete(id); const f = () => o.s && this.untop(o.s); o.s ? f() : o.p?.then(f); } }
  close() { this.dead = true; super.close(); }
}
void TAU; void smooth;
