// Linh thú: màn hiện hình, năm chiêu cuối, phân thân, thành vỡ, hào quang lớn dần theo Nộ.
//   const b = new BeastFx(fx, { sides:[{core, el}, {core, el}], view }); await b.load();
//   b.on(e) → true nếu đã lo hình;  b.update(dtFx);  b.reset();  b.dispose();  b.introTime(e) = số giây sim phải đứng yên sau sự kiện `ult`
//   b.energy = [0..100, 0..100] (không gán thì đọc view.cur / view.match);  fx.onCue?.('ult-name' | 'ult-roar' | 'ult-end', { side, id })
// Giữ sim: BeastFx tự bọc fx.clock, trong lúc giới thiệu trả sim = 0 và fx chạy đủ tốc độ, nên battle.js không phải làm gì thêm.
import * as THREE from '../../vendor/three.module.min.js';
import { noiseTexture, maskMat } from './fx.js';
import { ELEMENTS } from '../data/parts.js';
import { BEASTS } from '../data/beasts.js';
import { ultTime, banTime, isBig } from '../data/banner.js';
import { hasArt, makeBeast, warmArt } from './beast2d.js';
/** Tải sẵn tranh của con sắp ra sân. */
export const warmForge = (id, lite) => (hasArt(id) ? warmArt(id, lite).catch(() => {}) : null);
import { kit, V, W, R, TAU, E, mix, cl, floorY, PM, OUT, BOWL } from './sigkit.js';

const UP = V(0, 1, 0), A = V(), B = V(), M4 = new THREE.Matrix4(), QT = new THREE.Quaternion();
const color = (c) => new THREE.Color(c);
/** Màu nóng của tia lửa và vòng sáng lúc hiện hình. */
const TINT = { 'chu-tuoc': '#ff6a1f', 'thanh-long': '#35b8ff', 'bach-ho': '#3fe0b0', 'huyen-vu': '#e0a63a', 'cuu-vi-ho': '#b04bff' };
/** Bậc nhẹ: mỗi loại hình một cái để dịch shader từ lúc còn ở màn chính; giữ lại thì trận sau dùng chung chương trình. */
export async function warmSet(root, beat = async () => {}) { const g = new THREE.Group(); root.add(g); for (const f of [() => new Aura(g, 'lua'), () => new Clones(g, true).build(null)]) { f(); await beat(); } g.traverse((m) => { if (m.isMesh) { m.visible = true; maskMat(m.material); } }); return g; }
/** Bậc nhẹ: tải sẵn tranh của con sắp ra sân. */
export const prefetch = (id) => { if (hasArt(id)) warmForge(id, true); };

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

const LOST = 2; // quá chừng này giây kể từ lúc lao mà chưa có cú trúng
export class BeastFx {
  constructor(fx, specs) {
    this.fx = fx; const L = specs?.sides || specs || []; this.view = specs?.view || null; this.sides = [0, 1].map((i) => { const c = L[i]?.core || 'thep', id = hasArt(c) ? c : null; return { id, core: c, el: L[i]?.el?.el || L[i]?.el || BEASTS[c]?.el || 'thep', uses: 0 }; });
    this.root = new THREE.Group(); this.root.name = 'beasts'; fx.root.add(this.root); this.ults = [null, null]; this.hold = 0; this.energy = null; this.pend = [];
    // Giữ sim trong lúc giới thiệu mà không đụng battle.js.
    const clk = fx.clock?.bind(fx); this._unclock = () => { delete fx.clock; }; if (clk) fx.clock = (dt, out) => {
      clk(dt, out); if (this.hold > 0) { this.hold -= dt; out.sim = 0; out.fx = dt; return out; }
      for (const U of this.ults) if (U?.hs && U.phase === 2 && U.sim < U.hs + 0.3) { out.sim = dt * U.hs / U.dur * (fx.speed || 1); out.fx = dt; U.sim += out.sim; break; } // đang lao: sim chạy nhanh lên cho cú trúng tới đúng lúc hình cần, luật không đổi
      return out; };
  }
  async load() {
    await Promise.all(this.sides.map(async (s) => {
      s.aura = new Aura(this.root, s.el); if (!s.id) return; const lite = !!this.view?.lite;
      try { s.b3 = await makeBeast(s.id, { lite }); this.root.add(s.b3.group); if (s.id === 'cuu-vi-ho') s.clones = new Clones(this.root, lite); } catch (e) { console.warn('thân linh thú lỗi, chiêu chỉ còn gió và tia lửa', s.id, e); s.b3 = null; }
    }));
    kit(this.fx);
  }
  /** Vẽ một lần mọi thứ sau màn hình chờ để không khựng ở chiêu đầu tiên. */
  prewarm(render) {
    const on = []; this.root.traverse((m) => { if (m.isMesh && !m.visible) { m.visible = true; on.push(m); } }); for (const s of this.sides) if (s.clones) { s.clones.build(this.fx.top(this.sides.indexOf(s))); s.clones.m.visible = true; on.push(s.clones.m); } render?.(); for (const m of on) m.visible = false;
  }
  introTime(e, again) { const s = this.sides[e.side]; return ultTime(!!s?.id && !again && !s.uses, s?.id, this.fx.speed || 1); } // đúng bằng giờ dải tên chiêu đứng trên màn
  _cue(n, side, id) { this.fx.onCue?.(n, { side, id }); }
  get cam() { return this.view?.cam3 || this.fx.post?.camera || this.fx.camera; }
  on(e) {
    const f = this['on_' + e.k]; if (!f) return false; if (this.hold > 0.02 && (e.k === 'clones' || e.k === 'wallbreak')) { this.pend.push(e); return true; } /* cùng nhịp sim với `ult`: đợi hết màn giới thiệu */ const s = this.sides[e.side]; return !!f.call(this, e, s);
  }
  on_ult(e, s) {
    // Hai bên cùng tung chiêu: con thứ hai trồi lên bản ngắn ngay sau con thứ nhất, rồi cả hai cùng lao.
    const busy = this.hold > 0.05 ? this.hold : 0, first = !busy && !!s.id && !s.uses, body = s.b3 && !s.b3.bad, T = busy ? ultTime(false, s.id, this.fx.speed) : this.introTime(e); s.uses++; const U = this.ults[e.side] = { side: e.side, s, t0: this.fx.time + busy, T, first, phase: 0, th: 0, sim: 0 }; this.hold = busy + T;
    const go = () => { if (this.ults[e.side] !== U) return; U.t0 = this.fx.time; if (body) this._intro(U); else this._steel(U); }; if (busy) this.fx.after(busy, go); else go(); return true;
  }
  // ───────────── MÀN GIỚI THIỆU
  /** Dải tên chiêu đang chạy trên HUD (js/ui/fight.js); ở đây khí dâng lên từ con quay, sim đứng yên. */
  _intro(U) {
    const { fx } = this, { s, side, T, first } = U, p = fx.topPos(side).clone(), tip = V(p.x, floorY(p.x, p.z) + 0.25, p.z), col = TINT[s.id];
    U.big = isBig(s.id, first); fx.dim(U.big ? 0.45 : 0.26, T + (U.big ? 0.75 : 1)); U.phase = 1; fx.cam({ shot: 'low', side, dur: 6, ease: 0.22, free: (g) => s.b3.def.cam(s.b3, this, U, g) }); U.sh = this.view?.shot;
    fx.ring(tip, { r0: 0.5, r1: 1.9, color: col, life: 0.35, broken: 0.6, width: 0.22 }); fx.light(tip, { color: col, r: 3, k: 1, life: 0.35 }); this._cue('ult-name', side, s.id);
    fx.after(U.big ? banTime(true, this.fx.speed || 1) + 0.04 : T * 0.7, () => { if (this.ults[side] !== U) return; this._cue('ult-roar', side, s.id); fx.shake(first ? 0.07 : 0.04, 0.2); fx.wave(tip, { k: 0.6, r: 3 }); fx.sparks({ p, n: first ? 22 : 12, size: 0.02, dir: UP, cone: 75, speed: [3, 9], life: [0.25, 0.6], gravity: 3, drag: 1.6, spread: 0.9, colors: s.b3.def.dust }); });
  }
  // ───────────── ĐÒN ĐÁNH (đường bay, dáng và máy quay: beastfilm.js)
  /** Cú trúng của linh thú hồn, chung cho cả năm con: khựng rất ngắn, rung nhẹ, tia màu của chính con quay địch; mọi thứ nằm gọn quanh chỗ chạm, không phủ màn. */
  _soulHit(e, s, U, q, g) {
    const fx = this.fx, d = s.b3.def, c = fx.color(1 - e.side), D = s.b3.st.dir; A.set(D.x, 0.35, D.z).normalize();
    if (!e.last && s.id === 'thanh-long') { fx.sparks({ p: q, n: 10, dir: UP, cone: 70, speed: [4, 11], life: [0.15, 0.35], size: 0.024, colors: d.dust }); fx.shake(0.05, 0.08); return true; } // bốn lượt xuyên đầu: vài tia nhỏ
    const k = U.first ? 1 : 0.75; fx.stop(0.07 * k); fx.slow(0.5, 0.1); fx.shake((d.heavy ? 0.3 : 0.2) * k, 0.28); fx.arena?.dip?.(d.heavy ? 0.1 : 0.05); fx.arena?.hop?.(d.heavy ? 0.22 : 0.14); fx.arena?.hit?.(0.6); fx.wave(g, { k: 1.2, r: 4 }); fx.light(q, { color: d.lampHex, r: 3.6, k: 1.1, life: 0.16 });
    fx.sparks({ p: q, n: 46, dir: A.clone(), cone: 48, speed: [6, 20], life: [0.2, 0.5], size: 0.028, gravity: 13, drag: 2, colors: [c.core, c.mid, c.dark] }); fx.sparks({ p: g, n: 18, dir: UP, cone: 78, speed: [3, 8], life: [0.35, 0.7], size: 0.02, gravity: 7, drag: 1.6, spread: 1, colors: d.dust }); fx.chips({ p: q, n: 6, kind: 'chip', color: [c.mid, c.dark, '#5a6472'], speed: [4, 9], dir: A.clone(), cone: 50, size: 0.1, life: 0.7, up: 0.5 });
    if (this.view) this.view.quiet = this.view.stage = this.view.stageBig = Math.max(this.view.stageBig || 0, this.view.time + 0.5); return true;
  }
  on_ulthit(e, s) {
    const fx = this.fx, U = this.ults[e.side], q = fx.foePos(e.side).clone(), g = V(q.x, floorY(q.x, q.z) + 0.1, q.z), body = s.b3 && !s.b3.bad; if (!body) { if (e.last) this._steelHit(q, g); return true; } if (!U) return false;
    if (e.last) { U.phase = 3; U.th = fx.time; U.hit = q; } return this._soulHit(e, s, U, q, g);
  }
  on_hop() { return false; }
  on_wallbreak(e) {
    const fx = this.fx, k = kit(fx), D = V(Math.cos(e.a), 0, Math.sin(e.a)), p = V(D.x * 1.1 * W, 2.2, D.z * 1.1 * W); fx.chips({ p, n: 20, kind: 'plate', color: ['#1f6a9c', '#0d3f66', '#7cc0e6'], dir: V(D.x, 0.6, D.z), cone: 45, speed: [6, 14], size: 0.4, life: 1.8 }); fx.shake(0.32, 0.35); fx.light(p, { color: '#bffff0', r: 9, k: 2.2, life: 0.35 });
    for (let i = 0; i < 12; i++) k.q('prism', { p: V(p.x - D.z * k.r(-3, 3), k.r(0.8, 3), p.z + D.x * k.r(-3, 3)), s: k.r(0.5, 1.2), c: '#4a9fd8', tum: k.r(4, 11), v: V(D.x * k.r(3, 9), k.r(3, 8), D.z * k.r(3, 9)), g: 15, life: k.r(0.8, 1.2), out: 0.8, gl: 1 });
    for (let i = 0; i < 3; i++) k.q('ringT', { p: V(D.x * 5.4, 1.6, D.z * 5.4), n: D, s: 7, s0: 0.2, d: i * 0.06, life: 0.4, c: '#9fffe6', h: 1.6, add: 0.9 }); return true;
  }
  on_wallfix() { return false; }
  on_meteor(e, s) { return !!(s.b3 && !s.b3.bad); } // rùa tự nhảy lên rồi nện xuống, không có núi đá nào
  on_clones(e, s) {
    const fx = this.fx, C = s.clones; if (!C) return false; C.build(fx.top(e.side)); const q = fx.topPos(e.side); C.on = { t0: fx.time, dur: e.t, side: e.side }; for (let i = 0; i < 3; i++) { C.S[i].tr?.end(); C.S[i].tr = fx.ribbon({ color: '#b04bff', width: 0.16, life: 0.25 }); } C.m.visible = false; C.u.uA.value = 1; C.S.forEach((o) => { o.p.copy(q); o.dash = -9; }); fx.stop(0.06); return true;
  }
  on_clonehit(e, s) {
    const fx = this.fx, C = s.clones, k = kit(fx), q = fx.foePos(e.side), i = e.i || 0; if (!C?.on) return false; C.S[i].dash = fx.time; const an = C.S[i].an || 0; { const U = this.ults[e.side]; if (s.b3 && !s.b3.bad && U?.phase === 2 && !U.bit) { U.bit = 1; U.phase = 3; U.th = fx.time; U.hit = q.clone(); return this._soulHit({ side: e.side, last: 1 }, s, U, U.hit, V(q.x, floorY(q.x, q.z) + 0.1, q.z)); } }
    k.after(0.07, () => { const p = fx.foePos(e.side), D = V(-Math.sin(an), 0.25, Math.cos(an)); k.q('claw', { p: V(p.x, p.y + 0.4, p.z), s: [1.7, 4], rot: an + 0.6, life: 0.24, er: 1, out: 0.25, c: '#f0b8ff', h: 2, add: 0.4, b: 1.8 }); fx.star(p, { size: 1.5, color: '#ffc4ff', life: 0.1, rays: 7 }); fx.sparks({ p, n: 16, dir: D, cone: 40, speed: [7, 18], colors: ['#ffffff', '#d08aff', '#5a18b0'] }); fx.light(p, { color: '#b04bff', r: 4.5, k: 1.4, life: 0.2 }); fx.shake(0.08, 0.12);
      const w = fx.topPos(e.side); for (let j = 0; j < 6; j++) { const o = V(k.r(-1, 1), k.r(0.5, 1.6), k.r(-1, 1)), p0 = p.clone(); k.q('soft', { p, s: 0.5, d: j * 0.03, life: 0.4, c: '#e07aff', h: 2.4, add: 0.8, u: (z, t, x) => z.P.lerpVectors(p0, w, E.in(x)).addScaledVector(o, Math.sin(x * Math.PI)) }); } }); return true;
  }
  _steel(U) {
    const fx = this.fx, k = kit(fx), p = fx.topPos(U.side); this._cue('ult-name', U.side, 'thep'); fx.dim(0.26, U.T + 0.4); fx.cross?.(p, { size: 3.2, color: '#ffffff', life: 0.25 }); for (let i = 0; i < 6; i++) k.s({ f: (u, t, x, o) => { const q = fx.topPos(U.side), an = i / 6 * TAU - u * 2.2 - t * 15, r = 1.2 + Math.sin(u * Math.PI) * 0.8; o.set(q.x + Math.cos(an) * r, q.y - 0.5 + (i % 3) * 0.6, q.z + Math.sin(an) * r); }, w: 0.55, c: '#8fa8c8', c1: '#ffffff', life: U.T + 0.5, h: 1.5, wf: (u) => Math.sin(Math.PI * u) }); for (let i = 0; i < 5; i++) fx.sparks({ p: V(p.x, p.y - 0.6, p.z), n: 10, dir: V(Math.cos(i * 1.26), 0.3, Math.sin(i * 1.26)), cone: 20, speed: [8, 18], delay: i * 0.07 }); fx.after(U.T + 1, () => { if (this.ults[U.side] === U) this.ults[U.side] = null; });
  }
  _steelHit(q, g) { const fx = this.fx; fx.stop(0.08); fx.slow(0.5, 0.12); fx.shake(0.2, 0.3); fx.star(q, { size: 2, color: '#ffffff', life: 0.18, rays: 10 }); fx.sparks({ p: q, n: 70, dir: UP, cone: 88, speed: [10, 28] }); fx.ring(g, { boom: 1, r0: 0.6, r1: 2.4, width: 0.3, color: '#dfe9f5', life: 0.3 }); fx.wave(g, { k: 1.2, r: 4 }); for (let i = 0; i < 3; i++) fx.crescent(q, { r: 1.6 + i * 0.4, a0: i * 2.1, sweep: 2.2, color: '#ffffff', life: 0.35, width: 0.4 }); }

  // ───────────── MỖI KHUNG
  update(dt) {
    const now = this.fx.time, fx = this.fx; if (this.hold <= 0.02) { for (const U of this.ults) if (U?.phase === 1) { U.phase = 2; U.ts = fx.time; } if (this.pend.length) { const L = this.pend; this.pend = []; for (const e of L) this.on(e); } }
    for (let i = 0; i < 2; i++) { const s = this.sides[i]; if (!s.aura) continue; this._aura(i, s, now, dt); const U = this.ults[i]; if (U && s.b3) this._play(U, s, now, dt); if (s.clones?.on) this._clones(s, now); }
  }
  _aura(i, s, now, dt) {
    const v = this.view, e = this.energy ? this.energy[i] : v?.cur?.[i]?.[13] ?? v?.match?.t?.[i]?.energy ?? 0, U = this.ults[i], a = s.aura, up = U && U.phase < 3; const want = up ? 0.95 : e > 88 ? 0.34 : e / 100 * 0.2, top = this.fx.top(i); a.e += (want - a.e) * Math.min(1, dt * 6); a.boost += ((up ? 0.15 : 0) - a.boost) * Math.min(1, dt * 7);
    const vis = a.e > 0.3 && !(s.b3?.visible && U?.phase > 0) /* linh thú đã hiện: đừng quấn thêm dây lửa quanh con quay */ && top && top.visible !== false && top.group?.visible !== false; a.m.visible = vis; if (!vis) return; const u = a.u; u.uP.value.copy(top.pos); u.uT.value = now; u.uE.value = a.e > 0.985 ? 1 : a.e; u.uBoost.value = a.boost;
  }
  /** Mọi dáng và đường bay nằm ở beast2d.js. Lỗi giữa trận thì cất nó đi, trận vẫn chạy tiếp; luật bỏ rơi cú đáp (hàng đợi đầy) thì tự đánh nốt rồi tan, không treo giữa sân. */
  _play(U, s, now, dt) {
    if (s.b3.bad) { if (U.phase < 3 || now - U.th > 0.6) this._end(U, s); return; }
    if (U.phase === 2 && now - U.ts > LOST) { U.phase = 3; U.th = now; U.hit = this.fx.foePos(U.side).clone(); }
    try { s.b3.play(this, U, now, dt); } catch (e) { console.warn('linh thú', e); s.b3.bad = true; s.b3.hide(); }
  }
  _end(U, s) { if (U.sh && this.view && this.view.shot === U.sh) this.view.shot = null; s.b3?.hide(); this.fx.arena?.setTop?.(4); if (this.ults[U.side] === U) this.ults[U.side] = null; this._cue('ult-end', U.side, s.id); }
  _clones(s, now) {
    const fx = this.fx, C = s.clones, o = C.on; if (this.ults[o.side]?.s === s && s.b3 && !s.b3.bad) { C.m.visible = false; o.show = now; return; } /* cáo còn đang ra đòn: phân thân chờ, đòn xong mới tách ra */ C.m.visible = true; const t = now - o.t0, me = fx.topPos(o.side), f = fx.foePos(o.side), out = cl((t - o.dur) / 0.25); if (out >= 1 && t > o.dur) { C.on = null; C.m.visible = false; for (const q of C.S) { q.tr?.end(); q.tr = null; } return; } C.u.uT.value = now;
    for (let i = 0; i < 3; i++) {
      const c = C.S[i], an = i / 3 * TAU + t * 1.5, r = 3.0; c.an = an; let x = f.x + Math.cos(an) * r, z = f.z + Math.sin(an) * r; const m = Math.hypot(x, z), q = m > 6.3 ? 6.3 / m : 1; x *= q; z *= q; const dh = (now - c.dash) / 0.3, da = dh > 0 && dh < 1 ? Math.sin(Math.min(1, dh / 0.5) * Math.PI / 2) * (dh < 0.3 ? 1 : 1 - (dh - 0.3) / 0.7) : 0; x = mix(x, f.x + Math.cos(an) * 1.3, da); z = mix(z, f.z + Math.sin(an) * 1.3, da);
      const sl = E.out(cl((now - (o.show ?? o.t0)) / 0.3)) * (1 - out); x = mix(me.x, x, sl); z = mix(me.z, z, sl); c.tr?.push(c.p); c.p.set(x, floorY(x, z) + 0.74 * R * 0.92 + 0.05, z); QT.setFromAxisAngle(A.set(Math.sin(an) * 0.18, 0, -Math.cos(an) * 0.18).normalize(), 0.16); QT.multiply(new THREE.Quaternion().setFromAxisAngle(UP, now * 21 + i)); M4.compose(c.p, QT, B.setScalar(R * 0.92)); C.m.setMatrixAt(i, M4); fx.arena?.setTop?.(2 + i, sl > 0.05 && !out ? c.p : null, 0.72);
      if (t < o.dur && (this._ct = (this._ct || 0) + 1) % 4 === 0) fx.sprite('wisp', c.p, { size: 0.5, life: 0.3, color: '#a050ff', alpha: 0.4 });
    } C.m.instanceMatrix.needsUpdate = true;
  }
  reset() { this.hold = 0; this.pend.length = 0; for (let i = 0; i < 2; i++) { const s = this.sides[i]; this.ults[i] = null; s.uses = 0; s.b3?.hide(); if (s.clones) { s.clones.on = null; if (s.clones.m) s.clones.m.visible = false; } if (s.aura) { s.aura.e = s.aura.boost = 0; s.aura.m.visible = false; } } }
  dispose() { this._unclock?.(); for (const s of this.sides) s.b3?.dispose(); this.root.traverse((m) => { if (m.isMesh) { m.geometry.dispose(); m.material.dispose(); } }); this.root.removeFromParent(); }
}
