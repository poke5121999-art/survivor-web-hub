// Đồ nghề chung cho hai dạng đấu nhiều hiệp (giải 3: board.js, giải 4: rim.js): cảnh riêng vẽ bằng máy trận, dây diễn, món bày rời, con quay đứng yên.
// Cảnh riêng giữ khung hình bằng `view.form`: battle.js frame() thấy có nó thì để nó tự lo máy quay và vẽ, trận coi như nghỉ.
import * as THREE from '../../vendor/three.module.min.js';
import { buildPart } from './parts3d.js';
import { liteGeo } from './toplite.js';
import { toGeometry } from './lite.js';
import { spread, linked } from './gently.js';

const V3 = THREE.Vector3, BB = new THREE.Box3(), EU = new THREE.Euler();
export const smooth = (t) => t * t * (3 - 2 * t), out3 = (t) => 1 - (1 - t) ** 3, inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2), back = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
/** Dây diễn: run(giây, fn(k)) trả lời hứa. fast: người chơi bấm bỏ qua thì chạy nhanh gấp chừng ấy. */
export class Reel {
  constructor() { this.l = new Set(); this.fast = 1; }
  run(dur, fn = () => {}, ease = smooth) { return new Promise((ok) => { const a = { t: 0, dur, fn, ease, ok }; this.l.add(a); fn(0); }); }
  wait(s) { return this.run(s); }
  tick(dt) { for (const a of [...this.l]) { a.t += dt * this.fast; const k = Math.min(1, a.t / a.dur); a.fn(a.ease(k)); if (k >= 1) { this.l.delete(a); a.ok(); } } }
  /** Bỏ hết, không trả lời hứa nào: màn đã đóng giữa chừng. */
  drop() { this.l.clear(); }
}
/** Vải vẽ: một canvas thành ảnh dán. */
export function canvasTex(w, h, lite) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = lite ? 2 : 8; return { c, g: c.getContext('2d'), t }; }
/** Vật liệu ảnh phẳng cho cả ba bậc: bậc nhẹ vẽ thẳng ra màn nên không qua phép nén sáng. */
export const flatMat = (v, map, o = {}) => new THREE.MeshBasicMaterial({ map, toneMapped: !v.lite, ...o });
/** Ảnh hiện dần: mode 0 từ trên xuống (một nét gạch), 1 theo vòng tròn (viền phấn quanh món). */
export function revealMat(v, map, mode) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: !v.lite, uniforms: { t: { value: map }, k: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 q; uniform sampler2D t; uniform float k; void main(){ float a=${mode ? 'fract(atan(q.y-.5,q.x-.5)/6.28319+.75)' : '1.-q.y'}; if(a>k) discard; gl_FragColor=texture2D(t,q); if(gl_FragColor.a<.02) discard;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
}
/** Một món bày rời, mặt trên quay về +z, tâm ở gốc, cạnh dài nhất bằng `size`. hull: viền ngoài trong mặt xy, để vẽ phấn quanh nó. */
export function flat(v, id, tier = 0, size = 1) {
  const g = v.lite ? new THREE.Mesh(toGeometry(liteGeo(id, tier)), v.solid) : buildPart(id, tier), q = new THREE.Group(), o = new THREE.Group(); g.userData.anim?.(0.6, { mem: 0, flash: 0 }); q.add(g); q.rotation.x = Math.PI / 2 - 0.35; if (v.lite) q.children[0].rotation.y = -Math.PI / 2; else g.rotation.y = -Math.PI / 2; o.add(q); o.updateMatrixWorld(true);
  BB.setFromObject(o); const c = BB.getCenter(new V3()), z = BB.getSize(new V3()), k = size / Math.max(z.x, z.y); q.position.sub(c); o.scale.setScalar(k); o.updateMatrixWorld(true);
  const pts = [], P = new V3(); o.traverse((m) => { if (!m.isMesh || !m.visible) return; const a = m.geometry.attributes.position, st = Math.max(1, Math.floor(a.count / 900)); for (let i = 0; i < a.count; i += st) { P.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld); pts.push([P.x, P.y]); } });
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const H = [], cr = (a, b, d) => (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); for (const l of [pts, [...pts].reverse()]) { const n = H.length; for (const p of l) { while (H.length >= n + 2 && cr(H[H.length - 2], H[H.length - 1], p) <= 0) H.pop(); H.push(p); } H.pop(); }
  return { o, hull: H, k, id, tier };
}
export function dropFlat(m) { if (!m) return; m.o.removeFromParent(); m.o.traverse((x) => { if (x.isMesh) x.geometry.dispose(); }); }

/** Sân và kho hạt phải có trước khi quay cảnh riêng ở ngoài trận (bàn lắp giải 4 mở trước trận đầu tiên). */
export async function sceneReady(v, arena) { if (v.lite) { await v.base; if (v.arena.theme !== arena) { v._unload(arena); await v.arena.setTheme(arena); } } else { await v.warm(arena); if (!v.fx) { v._early(); await linked(v.r, v.wait.splice(0), 6000); } } v.resize(innerWidth, innerHeight, { top: Math.min(44, innerHeight * 0.1), right: 0, bottom: 0, left: 0 }); }
/** Cảnh riêng trên máy trận. */
export class Shot {
  constructor(v) { this.v = v; this.reel = new Reel(); this.cam = { p: new V3(), at: new V3(), fov: 34 }; this.t = 0; this.tops = [null, null]; this.on = false; }
  /** Dựng một con quay đứng yên, từng miếng nhỏ mỗi khung, giấu sẵn. split: tách rời từng món để gỡ được. */
  async top(spec, i, split) {
    const v = this.v, s = await spread(v._side(spec, i, v._pal([spec, spec])[i])); s.group.visible = false; s.launcher.removeFromParent(); s.shield.visible = false; s.model.setBlur?.(0); s.model.setMerged?.(!split); s.base = s.group.scale.clone();
    if (v._kick && !v.lite) { v.kicked ||= new Set(); await linked(v.r, v._kick(s.group, false), 4000); } return s;
  }
  /** Đặt con quay đứng lên điểm p (toạ độ sân), mũi chạm mặt. */
  put(s, p, ry = 0, k = 1, rx = 0, rz = 0) {
    const g = s.group; g.scale.copy(s.base).multiplyScalar(k); g.quaternion.setFromEuler(EU.set(rx, ry, rz)); g.position.set(0, 0, 0); g.updateMatrixWorld(true); if (s.low === undefined || s.lowK !== k) { s.low = BB.setFromObject(s.model.group).min.y; s.lowK = k; } g.position.set(p.x, p.y - s.low + 0.02, p.z); g.updateMatrixWorld(true); g.visible = s.model.group.visible = true;
  }
  free(s) { if (!s) return; s.group.removeFromParent(); s.launcher.removeFromParent(); this.v._drop([s]); }
  /** Lấy khung hình từ trận: con quay, hạt, mảnh vỡ của trận cũ cất đi. */
  take() {
    const v = this.v; if (v.S) v._freeBodies(); v.fx.clear(); v.beast?.reset?.(); v.shot = null; v.koE = null; v.phase = 'idle'; for (const s of v.S || []) s.group.visible = s.visible = s.launcher.visible = s.shield.visible = false; for (let i = 0; i < 6; i++) v.arena.setTop(i); v.arena.u.uDim.value = 0; v.post.imp && (v.post.imp.t = 0); v.form = this; v.canvas.style.visibility = 'visible'; this.on = true;
  }
  /** Trả máy trận: load() của trận sau tự dựng lại mọi thứ. */
  leave() { this.reel.drop(); this.v.cam3.near = 0.5; if (this.v.form === this) this.v.form = null; this.on = false; }
  tick() {}
  frame(dt) {
    const v = this.v; dt = Math.min(dt, 0.05); this.t += dt; this.reel.tick(dt); this.tick(dt); v.fx.clock(dt, this.ck ||= {}); v.fx.update(dt, dt); v.arena.update(dt, dt); this.aim(); this.draw(dt);
  }
  /** Màn hẹp hơn 16:9 thì mở góc nhìn cho đủ bề ngang. */
  aim() { const v = this.v, c = v.cam3, q = this.cam, as = v.w / v.h, th = Math.tan(q.fov * Math.PI / 360) * Math.max(1, 1.72 / as); c.clearViewOffset(); c.fov = Math.atan(th) * 360 / Math.PI; c.aspect = as; c.near = q.near || 0.5; c.position.copy(q.p); c.lookAt(q.at); c.updateProjectionMatrix(); c.updateMatrixWorld(true); }
  draw(dt = 0.016) { const v = this.v; v.fx.setViewport(v.h * v.dpr, v.cam3); if (v.S) v._clear(); v.post.render(v.scene, v.cam3, dt, v._silf ||= (x) => v._sil(x)); }
  /** Điểm ảnh của một điểm trong sân. */
  px(p) { const q = (this.q ||= new V3()).copy(p).project(this.v.cam3); return [(q.x * 0.5 + 0.5) * this.v.w, (-q.y * 0.5 + 0.5) * this.v.h]; }
  /** Một đơn vị ở điểm p dài bao nhiêu điểm ảnh. */
  unit(p) { return this.v.h / 2 / (Math.tan(this.v.cam3.fov * Math.PI / 360) * this.v.cam3.position.distanceTo(p)); }
}
