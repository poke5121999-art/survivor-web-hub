// Khoảnh khắc lắp ráp: mượn con quay 3D và máy vẽ của xưởng (workshop.js), tự cầm máy quay, diễn từng cú lắp món lên con quay của bạn.
// Dùng chung cho món rớt, món mua, ghép bậc, và "ráp giáp" trước mỗi trận. Bậc nhẹ (máy yếu) cũng đúng nhịp đó, một lượt vẽ mỗi con quay.
//   enter(host, spec) mượn canvas vào host | leave() trả về xưởng | frame(dt) gọi mỗi khung | skip() nhảy tới cuối cú đang diễn
//   hang(it, u, v, from) treo một món giữa trời ở chỗ (u, v) của màn | attach(p, spec, at) lắp | fuse(p, spec, at, old) ghép hai món trùng
//   parade(spec) ráp giáp | rise(from) / drop(to) nối liền với con quay trong sân | grab/turn/fling để ngón tay quay chơi
import { THREE } from './kit.js';
import { buildPart, partSteps } from './parts3d.js';
import { liteGeo, liteModel, hasLite, liteSoon } from './toplite.js';
import { spread, frame, compileSlow } from './gently.js';
import { toGeometry } from './lite.js';
import { atlasTexture, KINDS } from './fx.js';
import { BEASTS } from '../data/beasts.js';
import { PART, ELEMENTS } from '../data/parts.js';
import { play, duck, loopSet, loopStop } from '../audio.js';

const TAU = Math.PI * 2, V3 = THREE.Vector3, UP = new V3(0, 1, 0), HT = Math.tan(13 * Math.PI / 180), cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t;
const io = (t) => { t = cl(t); return t * t * (3 - 2 * t); }, out = (t) => 1 - (1 - cl(t)) ** 3, back = (t) => { t = cl(t) - 1; return 1 + 2.2 * t * t * t + 1.2 * t * t; }, wrap = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const P = new V3(), Q = new THREE.Quaternion(), A = new V3(), B = new V3();
/** Cung đang được lắp quay về phía này của màn: chếch phải, gần máy quay. */
const FACE = 0.55, REST = { d: 5.4, pitch: 0.5, u: 0.5, v: 0.5 };

export class Bolt {
  constructor(shop, { reduce = () => false, onHit = () => {}, onFlash = () => {} } = {}) { Object.assign(this, { shop, reduce, onHit, onFlash, on: false, rev: 0, items: [], act: null, phi: 0, om: 0, face: null, k: 0, shake: 0, glow: 0, c: { ...REST }, g: { ...REST }, t: 0, n: 0 }); }
  // ───── tia lửa: vạch sáng kéo dài theo hướng bay, một lượt vẽ mỗi chùm
  spark(p, color, k = 1, dir = null) {
    const n = Math.round(34 * k), g = new THREE.BufferGeometry(), v = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); const c = new Float32Array(n * 6), hot = new THREE.Color('#fff3cf'), C = new THREE.Color(color); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = (1.6 + Math.random() * 5.2) * (0.7 + 0.3 * k); v.push({ p: p.clone(), v: new V3(Math.cos(a) * s, 0.6 + Math.random() * 3.4, Math.sin(a) * s).addScaledVector(dir || UP, dir ? 2.6 : 0.4), l: 0.3 + Math.random() * 0.4 }); hot.toArray(c, i * 6); C.toArray(c, i * 6 + 3); }
    const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.frustumCulled = false; this.shop.scene.add(m); (this.sp ||= []).push({ m, v, t: 0 });
  }
  _sparks(dt) {
    if (!this.sp?.length) return; for (const s of this.sp) { s.t += dt; const a = s.m.geometry.attributes.position; s.v.forEach((q, i) => { const on = s.t < q.l; q.v.y -= 9 * dt; q.v.multiplyScalar(Math.exp(-1.6 * dt)); q.p.addScaledVector(q.v, dt); const L = on ? 0.055 : 0; a.setXYZ(i * 2, q.p.x, q.p.y, q.p.z); a.setXYZ(i * 2 + 1, q.p.x - q.v.x * L, q.p.y - q.v.y * L, q.p.z - q.v.z * L); }); a.needsUpdate = true; s.m.material.opacity = cl(1.3 - s.t / 0.55); if (s.t > 0.75) { s.m.removeFromParent(); s.m.geometry.dispose(); s.m.material.dispose(); s.done = 1; } } this.sp = this.sp.filter((s) => !s.done);
  }
  /** Tia lửa toé ra từ một cung đang nằm trên con quay. */
  _spray(at, size, color, k) { const a = (at + size / 2) * Math.PI / 3, G = this.shop.top.spinGroup; G.updateWorldMatrix(true, false); const p = G.localToWorld(new V3(Math.cos(a) * 0.86, 0.06, Math.sin(a) * 0.86)); this.spark(p, color, k, p.clone().setY(0.25).normalize()); }
  // ───── mượn và trả xưởng
  enter(host, spec) {
    const s = this.shop; this.host = host; if (!this.on) { this.on = true; this.home = s.canvas.parentNode; this.fov0 = s.cam.fov; host.prepend(s.canvas); s.visible = true; s.floorV = s.floor.visible; s.floor.visible = false; s.pre = (dt) => this._pre(dt); if (s.lite) this.ex0 = s.rig.u.uEx.value; else this.ex0 = s.r.toneMappingExposure; }
    this.size(); s.spin = s.spinV = 0; s.fo = null; this.k = 0; this.act = null; this.set(spec);
  }
  set(spec) { const s = this.shop; s.core = spec.core; s.k = s.kGoal = 0; s.setTop(spec); s.sc = s.scGoal; s.hy = s.hyGoal; s.scV = 0; this.dir = BEASTS[spec.core]?.dir || 1; }
  size() { const s = this.shop, w = this.host.clientWidth || innerWidth, h = this.host.clientHeight || innerHeight; this.ht = HT / Math.min(1, w / h / 2.22); /* màn vuông hơn 20:9 thì lùi máy ra cho đủ bề ngang */ s.cam.fov = Math.atan(this.ht) * 360 / Math.PI; s.w = 0; s.resize(w, h, Math.min(s.lite ? 1.25 : 2, devicePixelRatio || 1)); this.W = w; this.H = h; }
  leave() { if (!this.on) return; this._sparks(9); for (const x of this.fxl || []) x.t = 1e9; this._fxs(0); const s = this.shop; this.on = false; this.setLinks(); this._links(); this.gNo = (this.gNo || 0) + 1; this._bye(); this.clear(); this.act = null; s.pre = null; loopStop('flick'); this.home.prepend(s.canvas); s.floor.visible = s.floorV; this._ex(0); s.cam.fov = this.fov0; s.cam.clearViewOffset(); s.w = 0; s.dirty = true; }
  clear() { for (const p of this.items) this._free(p); this.items.length = 0; }
  _free(p) { p.g.removeFromParent(); p.g.traverse((m) => m.isMesh && m.geometry.dispose()); p.gone = 1; }
  _ex(k) { const s = this.shop; if (s.lite) s.rig.u.uEx.value = this.ex0 * (1 + k); else s.r.toneMappingExposure = this.ex0 * (1 + k); }

  // ───── mối nối: vạch sáng ôm vành, bắc qua chỗ giáp nhau của hai món hợp nhau
  /** l: [{ a, b, k }] của linksOf(); màu theo hệ của món đứng trước. */
  setLinks(l = []) { this.links = l; this.lkSig = ''; }
  _links() {
    const s = this.shop, G = s.top?.spinGroup; if (!G) return; const sig = JSON.stringify(this.links || []); if (sig !== this.lkSig || (this.lk && this.lk.parent !== G)) { this.lk?.removeFromParent(); this.lk?.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); this.lkSig = sig; this.lk = null; if (this.links?.length) { this.lk = new THREE.Group(); for (const q of this.links) { const rec = s.top.parts.get('ring' + q.a), c = ELEMENTS[PART[rec?.id]?.el]?.color || '#ffd98a', a0 = q.b * Math.PI / 3; for (const [w, o, k] of [[0.075, 0.5, c], [0.03, 1, '#fff6d8']]) { const g = new THREE.TorusGeometry(0.93, w, 8, 24, 0.95), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: k, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); m.rotation.set(-Math.PI / 2, 0, -a0 - 0.475, 'XYZ'); m.position.y = 0.17; m.userData.o = o; m.frustumCulled = false; this.lk.add(m); } } G.add(this.lk); } }
    if (this.lk) { const k = this.k > 0.05 ? 0 : 0.7 + 0.3 * Math.sin(this.t * 6); this.lk.visible = !this.fly && k > 0; for (const m of this.lk.children) m.material.opacity = m.userData.o * k; }
  }

  // ───── món tự diễn việc của nó: mỗi động từ một trò nhỏ, không chữ nào cũng hiểu
  /** Hình hạt lấy từ đúng tấm của hiệu ứng trong sân (view/fx.js): lưỡi lửa, giọt, quầng, tia. */
  _tex(kind = 'glow') { const T = (Bolt.T ||= {}); if (!T[kind]) { const im = atlasTexture().image, N = im.width, C = N / 4, k = KINDS.indexOf(kind), ox = (k % 4) * C, oy = Math.floor(k / 4) * C, c = document.createElement('canvas'); c.width = c.height = C; const g = c.getContext('2d'), d = g.createImageData(C, C); for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const a = ((oy + y) * N + ox + x) * 4, b = (y * C + x) * 4; d.data[b] = d.data[b + 1] = d.data[b + 2] = 90 + im.data[a + 2] * 0.647; d.data[b + 3] = im.data[a]; } g.putImageData(d, 0, 0); T[kind] = new THREE.CanvasTexture(c); T[kind].colorSpace = THREE.SRGBColorSpace; } return T[kind]; }
  _fx(o, life, f, delay = 0) { o.visible = false; o.frustumCulled = false; o.renderOrder = 20; this.shop.scene.add(o); (this.fxl ||= []).push({ o, life, f, t: -delay }); return o; }
  _dot(color, p, v, size, life, delay = 0, add = true, kind = 'glow', rot = 0) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._tex(kind), rotation: rot, color, transparent: true, depthWrite: false, depthTest: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false })), q = p.clone(); this._fx(m, life, (k, dt) => { q.addScaledVector(v, dt); m.position.copy(q); m.scale.setScalar(size * (1 - 0.5 * k)); m.material.opacity = Math.min(1, (1 - k) * 2); }, delay); }
  _bar(color, p, len, wide, rot, life, delay = 0) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._tex(), color, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false, rotation: rot })); m.position.copy(p); this._fx(m, life, (k) => { const e = out(k * 2.5); m.scale.set(len * e, wide * (1 - k), 1); m.material.opacity = 1 - k * k; }, delay); }
  /** verb: động từ của món (data/verbs.js); p: chỗ diễn; s: cỡ; item: món đang treo, để nó tự nhích theo. */
  perform(verb, p, s = 1, item = null) {
    const R = () => Math.random() - 0.5, cam = this.shop.cam, X = new V3().setFromMatrixColumn(cam.matrixWorld, 0), Z = new V3().setFromMatrixColumn(cam.matrixWorld, 2), at = (x, y, z = 0.35) => p.clone().addScaledVector(X, x * s).addScaledVector(UP, y * s).addScaledVector(Z, z * s);
    if (verb === 'burn') { this._dot('#ff7a2a', at(0, 0), new V3(0, 0.2, 0), 1.1 * s, 0.6); for (let i = 0; i < 12; i++) this._dot(['#ff5a18', '#ff8a2a', '#ffc64a'][i % 3], at(R() * 0.6, R() * 0.15), new V3(R() * 0.35, 0.55 + Math.random() * 0.7, 0).multiplyScalar(s), (0.5 + Math.random() * 0.35) * s, 0.55, i * 0.045, true, ['flame', 'flame2', 'flame3'][i % 3], R() * 0.5); for (let i = 0; i < 6; i++) this._dot('#ffe08a', at(R() * 0.5, 0.1), new V3(R() * 1.6, 1.4 + Math.random(), 0).multiplyScalar(s), 0.07 * s, 0.6, 0.1 + i * 0.06); }
    else if (verb === 'poison') { for (let i = 0; i < 8; i++) this._dot(i % 2 ? '#8fe03a' : '#c8ff6a', at(R() * 0.7, 0.05), new V3(R() * 0.25, -0.75 - Math.random() * 0.5, 0).multiplyScalar(s), (0.2 + Math.random() * 0.12) * s, 0.75, i * 0.08, false, 'droplet'); for (let i = 0; i < 3; i++) this._dot('#7ed030', at(R() * 0.5, 0), new V3(R() * 0.3, 0.35, 0), 0.8 * s, 0.8, i * 0.12, true, 'mist'); }
    else if (verb === 'shield') { // khiên sáng: vành sáu cạnh đậm, lòng trong gần như rỗng, có vệt loé quét qua
      const r = 0.38 * s, M = (color, o) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false }), g = new THREE.Group(), fill = new THREE.Mesh(new THREE.CircleGeometry(r, 6, Math.PI / 6), M('#ffb53a', 0.16)), rim = new THREE.Mesh(new THREE.RingGeometry(r * 0.9, r, 6, 1, Math.PI / 6), M('#ffe9a8', 1)), rim2 = new THREE.Mesh(new THREE.RingGeometry(r * 0.52, r * 0.56, 6, 1, Math.PI / 6), M('#ffcf5c', 0.7)); g.add(fill, rim, rim2); g.position.copy(at(0, 0, 0.3));
      this._fx(g, 0.95, (k) => { g.quaternion.copy(cam.quaternion); g.scale.setScalar(back(k * 4)); const a = 1 - k * k; fill.material.opacity = 0.22 * a; rim.material.opacity = a; rim2.material.opacity = 0.7 * a; }); this._dot('#fff3c4', at(-0.3, 0.2, 0.4), new V3().addScaledVector(X, 0.9 * s), 0.5 * s, 0.4, 0.1, true, 'flare'); }
    else if (verb === 'cut') for (let i = 0; i < 3; i++) this._bar(i % 2 ? '#ffd0c9' : '#ffffff', at((i - 1) * 0.22, (1 - i) * 0.12), 1.5 * s, 0.16 * s, -0.9, 0.34, i * 0.1);
    else if (verb === 'ram') { if (item) item.punch = 0.45; this._bar('#ffd98a', at(-0.55, 0), 0.5 * s, 0.9 * s, 0, 0.3, 0.12); for (let i = 0; i < 6; i++) this._dot('#ffe7b0', at(-0.5, 0), new V3().addScaledVector(X, -1.4 * s).addScaledVector(UP, R() * 2.4 * s), 0.16 * s, 0.35, 0.12); }
    else if (verb === 'zap') for (let n = 0; n < 3; n++) { const g = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 8 }, (_, i) => at(-0.6 + i * 0.17, R() * 0.55))), l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: n ? '#8fdcff' : '#ffffff', transparent: true, depthTest: false, toneMapped: false })); this._fx(l, 0.16, (k) => { l.material.opacity = 1 - k; }, n * 0.1); this._dot('#6fcaff', at(R() * 0.9, R() * 0.5), new V3(), 0.6 * s, 0.18, n * 0.1); }
    else if (verb === 'freeze') { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; this._dot(i % 2 ? '#a9e6ff' : '#ffffff', at(0, 0), new V3().addScaledVector(X, Math.cos(a) * 0.9 * s).addScaledVector(UP, Math.sin(a) * 0.9 * s), 0.24 * s, 0.7); } for (let i = 0; i < 3; i++) this._bar('#c4f0ff', at(0, 0), 1.3 * s, 0.09 * s, i * Math.PI / 3, 0.55); }
  }
  _fxs(dt) { if (!this.fxl?.length) return; for (const x of this.fxl) { x.t += dt; if (x.t < 0) continue; const k = x.t / x.life; if (k >= 1 || !this.on) { x.o.removeFromParent(); x.o.traverse((m) => { if (!m.isSprite) m.geometry?.dispose(); m.material?.dispose(); }); x.done = 1; } else { x.o.visible = true; x.f(k, dt); } } this.fxl = this.fxl.filter((x) => !x.done); }
  /** Món trên vòng (hay lỗ) ở cung `at` diễn động từ. */
  performAt(verb, at, s = 0.8) { const G = this.shop.top?.spinGroup; if (!G) return; const a = (at + 0.5) * Math.PI / 3; G.updateWorldMatrix(true, false); this.perform(verb, G.localToWorld(new V3(Math.cos(a) * 0.95, 0.12, Math.sin(a) * 0.95)), s); }

  // ───── món treo giữa trời
  /** Dựng sẵn từng miếng nhỏ vào kho của xưởng (Workshop.put, take lấy ra dùng): mỗi món `l` có `n` bản (treo, lắp), thêm món còn thiếu của con quay `spec`. Lúc hiện ra chỉ còn việc gắn vào. */
  async ready(l, spec, n = 1) {
    await this.shop.lightSoon(); const s = this.shop, all = [], old = [...(s.pool?.values() || [])].flat(); for (const g of old) g.userData.held = 0; // món dựng sẵn cho màn trước mà không dùng tới
    for (const x of l) for (let i = 0; i < n; i++) all.push([x.id, x.tier || 0]); if (spec) for (const [id, t] of [['core-' + spec.core, 0], ...spec.ring.filter((r) => !r.mod).map((r) => [r.id, r.tier || 0]), ...['disk', 'joint', 'tip'].filter((z) => spec[z]).map((z) => [spec[z].id, spec[z].tier || 0])]) if (s.lite || !s.has(id, t)) all.push([id, t]);
    for (const [id, t] of all) try { if (!s.lite) { const g = await spread(partSteps(id, t)); g.userData.held = 1; s.put(g, id + '|' + t); } else if (!hasLite(id, t)) await liteSoon(id, t, frame, 12); await frame(); } catch (e) { console.warn('dựng sẵn món', id, e); }
  }
  /** Lần đầu, trong lúc người chơi còn đứng ở nút QUAY!: ánh sáng, con quay và shader của xưởng. */
  async first(spec) { const s = this.shop; if (s.lite || this.on || s.top) return; await this.ready([], spec); if (this.on || s.top) return; s.setTop(spec); await frame(); await compileSlow(s.r, s.scene, s.cam); }
  mesh(it) {
    const s = this.shop, g = new THREE.Group(), m = s.lite ? new THREE.Mesh(toGeometry(liteGeo(it.id, it.tier || 0)), s.mat) : s.take(it.id, it.tier || 0); g.add(m); m.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(m), c = bb.getCenter(new V3()); m.position.sub(c); g.traverse((x) => { x.frustumCulled = false; }); return { g, c, it, r: bb.getSize(P).length() / 2 };
  }
  /** Địch của trận tới đứng quay ở góc màn. rival: tên quay dị; size: bề ngang, phần chiều cao màn. */
  async guest(rival, u, v, size = 0.2, paw = null) {
    const no = (this.gNo = (this.gNo || 0) + 1); const key = rival + (paw ? ':' + paw.id : ''); if (this.gst?.id === key) { Object.assign(this.gst, { u, v, size }); return; } this._bye(); if (!rival) return; const q = await this.kin(rival, paw); if (!q || no !== this.gNo || !this.on) return;
    this.shop.scene.add(q.g); this.gst = { ...q, u, v, size, t: 0, t0: 0, paw: !!paw };
  }
  /** Dựng sẵn một địch (tốn 0,1 tới 0,2 giây, nên gọi vào lúc hình đang đứng, như khung khựng của cú kết liễu). Giữ ba con gần nhất. */
  kin(rival, paw = null) { const id = rival + (paw ? ':' + paw.id : ''), M = (this.kinP ||= new Map()); if (!M.has(id)) M.set(id, this._kin(rival, paw).finally(() => M.delete(id))); return M.get(id); }
  async _kin(rival, paw) {
    const { rivalSteps } = await import('./rivals3d.js'), K = (this.kins ||= new Map()), s = this.shop, id = rival + (paw ? ':' + paw.id : ''); let q = K.get(id); if (q) { K.delete(id); K.set(id, q); return q; }
    let m = await spread(rivalSteps(rival, {}, 6)); if (!m) return null; await frame(); if (s.lite) { m = liteModel(m, s.rig); m.setMerged?.(false); } const g = new THREE.Group(), bb = new THREE.Box3().setFromObject(m.group), c = bb.getCenter(new V3()), w = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z, (bb.max.y - bb.min.y) * 1.1); m.group.position.sub(c); g.add(m.group); if (paw) { const p = this.mesh(paw).g; p.position.set(1.08, 0.5, 0.12); p.rotation.set(0, 0.2, -0.85, 'ZYX'); p.scale.setScalar(0.95); /* mặt trước của quái là +x */ (m.spinGroup || m.group).add(p); } // món nó vừa giật, ôm trên tay
    if (!s.lite) { await frame(); await s.lightSoon(); await compileSlow(s.r, g, s.cam, undefined, s.scene); } // dịch shader trước khi nó hiện ra
    K.set(id, q = { id, m, g, w }); for (const [k, x] of K) { if (K.size <= 3) break; if (x.m !== this.gst?.m && k !== id) { K.delete(k); x.m.dispose?.(); } } return q;
  }
  _bye() { const q = this.gst; this.gst = null; q?.g.removeFromParent(); }
  _guest(dt) { const q = this.gst; if (!q) return; q.t += dt; q.g.visible = !this.act || q.t < 0.1 ? !this.act : false; this.at(q.u, q.v, B, 0.92); q.g.position.copy(B); q.g.scale.setScalar(q.size * 2 * this.ht * this.c.d * 0.92 / q.w * back(q.t / 0.4)); q.g.rotation.set(-0.42, q.paw ? 4.71 + 0.5 * Math.sin((q.t - q.t0) * 0.9) : q.t * 0.7 + 2.6, 0); /* đang ôm đồ thì cứ quay mặt ra khoe */ q.m.update?.(dt); }
  /** (u, v): chỗ treo tính theo phần của màn; from: điểm ảnh nơi nó văng ra (từ con vừa thua). */
  hang(it, u, v, from, delay = 0) { const p = { ...this.mesh(it), u, v, t: -delay, ph: this.items.length * 1.9, from: from && { x: from.x / this.W, y: from.y / this.H }, pull: 0, z: 1 }; p.g.visible = false; this.shop.scene.add(p.g); this.items.push(p); return p; }
  /** Điểm của màn (phần 0..1) ra toạ độ trong cảnh, trên mặt phẳng ngang tầm con quay. */
  at(u, v, out1 = new V3(), near = 1) { const cam = this.shop.cam; out1.set(u * 2 - 1, 1 - v * 2, 0.5).unproject(cam).sub(cam.position).normalize(); cam.getWorldDirection(A); return out1.multiplyScalar(this.c.d * near / Math.max(0.2, out1.dot(A))).add(cam.position); }
  px(v3, o = {}) { P.copy(v3).project(this.shop.cam); o.x = (P.x * 0.5 + 0.5) * this.W; o.y = (0.5 - P.y * 0.5) * this.H; return o; }
  itemPx(p, o) { return this.px(p.g.position, o); }
  /** Lỗ trên vòng nằm ở điểm ảnh nào. */
  holePx(at, o) { const a = (at + 0.5) * Math.PI / 3, G = this.shop.top?.spinGroup; if (!G) return { x: -99, y: -99 }; B.set(Math.cos(a) * 0.74, 0.02, Math.sin(a) * 0.74); return this.px(G.localToWorld(B), o); }
  /** Quay cho cung `at` về phía người xem, đứng đợi ở đó. */
  look(at) { this.face = at == null ? null : (at + 0.5) * Math.PI / 3 - FACE; }
  /** Chỗ và hướng của món khi đã nằm trong cung. */
  _dock(p, at, size, o, q, off = 0, up = 0) { const a = (at + size / 2) * Math.PI / 3, G = this.shop.top.spinGroup, r = 0.12 * this.k + off; o.copy(p.c).applyAxisAngle(UP, -a); o.x += Math.cos(a) * r; o.z += Math.sin(a) * r; o.y += up; G.updateWorldMatrix(true, false); G.localToWorld(o); G.getWorldQuaternion(q).multiply(Q.setFromAxisAngle(UP, -a)); return o; }

  // ───── diễn
  _run(dur, v, f, hits = []) { this.skip(); return new Promise((ok) => { this.act = { t: 0, dur, v, f, hits: hits.map(([t, h]) => ({ t, h })), ok }; }); }
  skip() { const a = this.act; if (!a) return; this.act = null; this._step(a, a.dur); a.ok(); }
  _step(a, t) { while (a.hits.length && a.hits[0].t <= t) a.hits.shift().h(); a.f(t); }
  get busy() { return !!this.act; }
  /** Cú CLACK: loé viền, tia lửa, rung, con quay phình ra đúng cỡ mới. Tiếng cao dần theo số món đang có. */
  _hit(at, size, el, k = 1, zone = 'ring') {
    const s = this.shop; if (this.reduce()) k *= 0.35; this.glow = 0.9 * k; this.shake = 0.5 * k; const col = ELEMENTS[el]?.color || '#ffd98a'; if (zone === 'ring') this._spray(at, size, col, k * 1.2); else for (let i = 0; i < 3; i++) this._spray(i * 2, 1, col, 0.6 * k); const r = 0.86 + 0.07 * this.n;
    play('clash_crit', { vol: 0.75 * k, rate: r, vary: 0 }); play('metal_ring', { vol: 0.8 * k, rate: r * 1.05, vary: 0 }); play('ui_snap', { vol: 1, rate: r, vary: 0 }); this.onFlash(k, this.px(s.pivot.position), ELEMENTS[el]?.color);
  }
  /** Lắp một món vào cung `at`. spec: con quay sau khi lắp. fast: bản 0,35 giây cho mua liên tiếp. */
  attach(p, spec, at, { fast = false } = {}) {
    at ??= 0;
    const s = this.shop, size = PART[p.it.id].size, sc0 = s.sc, hy0 = s.hy; s.setTop(spec); const sc1 = s.scGoal, hy1 = s.hyGoal, rec = s.top.parts.get('ring' + at); s.scGoal = sc0; s.hyGoal = hy0; if (rec) rec.group.visible = false; this.n = spec.ring.length; this.om = 0;
    const from = p.g.position.clone(), q0 = p.g.quaternion.clone(), z0 = p.g.scale.x, phi0 = this.phi, to = (at + size / 2) * Math.PI / 3 - FACE, dphi = wrap(to - phi0), c0 = { ...this.c }, q1 = new THREE.Quaternion(), pre = new V3(), mid = new V3(), HIT = 0.5; let done = 0; p.held = 1;
    duck(-10, -10, 0.45); play('ui_reroll', { vol: 0.5, rate: 1.3 });
    return this._run(0.95, fast ? 2.6 : 1, (t) => {
      this.k = t < 0.28 ? 0.62 * io(t / 0.28) : t < 0.42 ? 0.62 : 0.62 * (1 - cl((t - 0.42) / (HIT - 0.42)) ** 2); this.phi = phi0 + dphi * io(t / 0.3) + (t > HIT ? TAU * out((t - HIT) / 0.45) * -this.dir : 0);
      const z = t < 0.3 ? io(t / 0.3) : 1 - io((t - 0.62) / 0.33); this.c.d = lerp(t < HIT ? c0.d : this.g.d, 3.5, z); this.c.u = lerp(t < HIT ? c0.u : this.g.u, 0.5, z); this.c.v = lerp(t < HIT ? c0.v : this.g.v, 0.46, z); this.c.pitch = lerp(c0.pitch, 0.42, z); this._cam();
      if (done) return; this._dock(p, at, size, pre, q1, 0.62, 0.16); if (t < 0.32) { const e = io(t / 0.32); mid.lerpVectors(from, pre, 0.5).add(A.set(0.5, 0.75, 0.5)); p.g.position.copy(from).multiplyScalar((1 - e) * (1 - e)).addScaledVector(mid, 2 * e * (1 - e)).addScaledVector(pre, e * e); p.g.quaternion.slerpQuaternions(q0, q1, e); p.g.scale.setScalar(lerp(z0, s.sc, e)); }
      else { this._dock(p, at, size, mid, q1); p.g.position.lerpVectors(pre, mid, cl((t - 0.42) / (HIT - 0.42)) ** 2); p.g.quaternion.copy(q1); p.g.scale.setScalar(s.sc); }
    }, [[HIT, () => { done = 1; this._drop(p); if (rec) rec.group.visible = true; s.scGoal = sc1; s.hyGoal = hy1; s.scV += 2.2; this._hit(at, size, PART[p.it.id].el); this.onHit(p.it); }]]).then(() => { this.phi = wrap(this.phi); });
  }
  _drop(p) { this._free(p); const i = this.items.indexOf(p); if (i >= 0) this.items.splice(i, 1); }
  /** Hai món trùng: món cũ rời vòng, hai bên lao vào nhau thành khối sáng, món mới xoay một vòng cận cảnh rồi cắm lại chỗ cũ. */
  fuse(p, spec, at, old, neu, { fast = false } = {}) {
    at ??= 0; /* món nằm trong túi không có lỗ: undefined làm góc quay thành NaN, con quay biến khỏi màn lắp */
    const s = this.shop, size = PART[neu.id].size, sc0 = s.sc, hy0 = s.hy, a = this.mesh(old), b = this.mesh(neu); s.scene.add(a.g, b.g); this.items.push(a, b); a.held = b.held = p.held = 1; b.g.visible = false; s.setTop(spec); const sc1 = s.scGoal, hy1 = s.hyGoal, rec = s.top.parts.get('ring' + at); s.scGoal = sc0; s.hyGoal = hy0; if (rec) rec.group.visible = false; this.n = spec.ring.length + (neu.tier || 0); this.om = 0;
    const pa = new V3(), qa = new THREE.Quaternion(), F = new V3(), pre = new V3(), mid = new V3(), fb = p.g.position.clone(), z0 = p.g.scale.x, phi0 = this.phi, dphi = wrap((at + size / 2) * Math.PI / 3 - FACE - phi0), c0 = { ...this.c }; this._dock(a, at, size, pa, qa); a.g.quaternion.copy(qa); const T1 = 0.42, T2 = 0.95, T3 = 1.12; let st = 0; duck(-8, -8, 0.9); play('ui_reroll', { vol: 0.5, rate: 1.1 });
    return this._run(1.55, fast ? 2.4 : 1, (t) => {
      const z = t < T1 ? io(t / T1) : 1 - io((t - 1.18) / 0.37), hit = t >= T3; this.k = t < T3 ? 0.3 * io(t / 0.3) * (1 - cl((t - 1.04) / 0.08)) : 0; this.phi = phi0 + dphi * io(t / T1) + (hit ? TAU * out((t - T3) / 0.43) * -this.dir : 0); this.c.d = lerp(hit ? this.g.d : c0.d, 4.3, z); this.c.u = lerp(hit ? this.g.u : c0.u, 0.5, z); this.c.v = lerp(hit ? this.g.v : c0.v, 0.56, z); this.c.pitch = lerp(c0.pitch, 0.42, z); this._cam();
      this.at(0.5, 0.36, F, 0.62); if (st === 0) { const e = io(t / T1), w = Math.sin(e * Math.PI) * 1.1; for (const [q, f, sg] of [[a, pa, -1], [p, fb, 1]]) { q.g.position.lerpVectors(f, F, e * e); A.setFromMatrixColumn(s.cam.matrixWorld, 0); q.g.position.addScaledVector(A, sg * w); q.g.scale.setScalar(lerp(q === p ? z0 : s.sc, 0.7, e)); q.g.rotation.y += sg * 0.12; } }
      else if (st === 1) { const e = cl((t - T1) / (T2 - T1)), f = cl((t - T2) / (T3 - T2)); if (f <= 0) { b.g.position.copy(F); b.g.rotation.set(0.35, e * TAU * 1.1, 0); b.g.scale.setScalar(lerp(0.35, 0.95, back(e * 1.6))); } else { this._dock(b, at, size, pre, qa); mid.lerpVectors(F, pre, f * f); b.g.position.copy(mid); b.g.quaternion.slerp(qa, f * f); b.g.scale.setScalar(lerp(0.95, s.sc, f)); } }
    }, [[T1, () => { st = 1; this._drop(a); this._drop(p); b.g.visible = true; this.glow = 1.2; this.onFlash(1.3, this.px(F), ['#e8a868', '#e4ecf6', '#ffd564', '#9ff5ff'][neu.tier]); play('ui_merge', { vary: 0, rate: 1 + 0.06 * neu.tier }); }], [T3, () => { st = 2; this._drop(b); if (rec) rec.group.visible = true; s.scGoal = sc1; s.hyGoal = hy1; s.scV += 2.6; this._hit(at, size, PART[neu.id].el, 1.15); this.onHit(neu); }]]).then(() => { this.phi = wrap(this.phi); });
  }
  /** Chốt bàn lắp, một mạch và đúng một lần: con quay về giữa màn, món mới (ở cung `at`) nhấc lên rồi cắm phập, `on.hit` gọi đúng lúc đó, sau cùng cả con quay tít lên. long: có mối nối để kịp đọc tên. */
  seal(at, it, { v = 1, long = false, on = {} } = {}) {
    const s = this.shop, rec = s.top.parts.get('ring' + at), size = PART[it.id].size, a = (at + size / 2) * Math.PI / 3, phi0 = this.phi, dphi = wrap(a - FACE - phi0), c0 = { ...this.c }, G = { u: 0.5, v: 0.47, d: 4.1, pitch: 0.62 }, HIT = 0.46, S0 = long ? 1.1 : 0.75, dur = S0 + 0.95; this.om = 0; this.n = s.top.parts.size - 4; duck(-8, -8, 0.4); play('ui_reroll', { vol: 0.45, rate: 1.3 });
    return this._run(dur, v, (t) => {
      const z = io(t / 0.34), e = cl((t - S0) / (dur - S0)); for (const k in G) this.c[k] = lerp(c0[k], G[k], z); this.phi = phi0 + dphi * z + e * e * 9 * -this.dir; if (e > 0) this.om = 26 * e * -this.dir; this._cam(); const m = t < 0.26 ? io(t / 0.26) : 1 - cl((t - 0.3) / (HIT - 0.3)) ** 2; this.fly = rec && t < HIT ? [[rec, Math.cos(a) * 0.75 * m, 0.55 * m, Math.sin(a) * 0.75 * m, 0.35 * m]] : null;
    }, [[HIT, () => { this.fly = null; if (rec) rec.group.scale.setScalar(1); s.scV += 2; this._hit(at, size, PART[it.id].el, 1); on.hit?.(); }], [S0, () => { on.spin?.(); play('ui_build', { vol: 0.5, vary: 0, rate: 1.25 }); }]]).then(() => { this.fly = null; this.phi = wrap(this.phi); });
  }
  /** Ráp giáp: thân, rồi từng món vòng, cuối cùng là mặt linh thú, mỗi món rơi vào một phách; xong thì khép tầng và quay tít. */
  parade(spec, { v = 1 } = {}) {
    const s = this.shop; this.set(spec); const recs = [...s.top.parts.values()], key = { disk: 0, joint: 1, tip: 2, ring: 3, core: 9 }, l = recs.sort((x, y) => (key[x.slot] - key[y.slot]) || x.at - y.at), N = l.length, step = Math.min(0.2, 1.35 / N), T0 = 0.12, T1 = T0 + N * step, dur = T1 + 0.5, phi0 = this.phi; for (const r of l) r.group.visible = false; this.om = 0; this.fly = [];
    const hits = l.map((r, i) => [T0 + (i + 1) * step, () => { this.n = i; const ring = r.slot === 'ring', el = PART[r.id]?.el || BEASTS[spec.core]?.el; if (r.slot === 'core') return; this.glow = 0.4; this.shake = Math.max(this.shake, 0.14); this._spray(ring ? r.at : i * 2, r.size || 1, ELEMENTS[el]?.color || '#ffd98a', 0.45); play('ui_snap', { vary: 0, rate: 0.8 + 0.09 * i }); play('f_drum', { vary: 0, vol: 0.55, rate: 0.9 + 0.05 * i }); }]);
    hits.push([T1 + 0.09, () => { this.n = N; this._hit(0, 6, BEASTS[spec.core]?.el, 1.2, 'disk'); s.scV += 1.6; }]);
    return this._run(dur, v, (t) => {
      this.k = 0.75 * (1 - cl((t - T1) / 0.09) ** 2); const e = cl((t - T1 - 0.09) / 0.4); this.phi = phi0 + t * 0.9 + e * e * 5; if (t > T1 + 0.09) this.om = 26 * e; this.c.d = lerp(5, 3.9, io(t / T1)) + 0.4 * e; this.c.u = 0.5; this.c.v = 0.5; this.c.pitch = lerp(0.62, 0.34, io(t / T1)); this._cam();
      this.fly = l.map((r, i) => { const q = cl((t - T0 - i * step) / step); r.group.visible = q > 0; if (q >= 1) return null; const m = (1 - q) ** 2, a = r.angle || i * 2.1; return r.slot === 'ring' ? [r, Math.cos(a) * 3.2 * m, 0.9 * m, Math.sin(a) * 3.2 * m, m] : [r, 0, (r.slot === 'core' ? 3 : -2.6) * m, 0, m]; }).filter(Boolean);
    }, hits).then(() => { this.fly = null; });
  }
  /** Từ chỗ con quay đang đứng trong sân (điểm ảnh, bán kính) bay lên giữa màn. */
  rise(from, dur = 0.5) { const a = { ...this._spot(from) }, b = this.g; this.om = 14; return this._run(dur, 1, (t) => { const e = io(t / dur); for (const k in b) this.c[k] = lerp(a[k], b[k], e); this._cam(); }); }
  /** Lao xuống đúng chỗ con quay trong sân. */
  drop(to, dur = 0.42) { const a = { ...this.c }, b = this._spot(to); return this._run(dur, 1, (t) => { const e = cl(t / dur) ** 2; this.om = 30; for (const k in b) this.c[k] = lerp(a[k], b[k], e); this._cam(); }); }
  _spot({ x, y, r, pitch = 0.3 }) { return { d: 0.95 * this.shop.scGoal * this.H / (2 * this.ht * Math.max(8, r)), pitch, u: x / this.W, v: y / this.H }; }

  // ───── ngón tay quay chơi
  grab() { if (this.act) return; this.finger = { l: [] }; this.om = 0; }
  /** dx: điểm ảnh vừa rê, at: giờ của ngón tay (ms). Tốc độ tính trên 120 ms cuối nên khung chậm vẫn quẹt ăn. */
  turn(dx, at) { const f = this.finger; if (!f) return; dx *= 360 / this.H; this.phi += dx * 0.011; f.l.push([at, dx]); f.n = performance.now(); }
  fling() { const f = this.finger; this.finger = null; if (!f) return; const e = f.l.at(-1)?.[0], l = performance.now() - f.n < 140 ? f.l.filter((x) => e - x[0] < 120) : [], v = l.length ? l.reduce((a, x) => a + x[1], 0) * 0.011 / Math.max(0.03, (e - l[0][0]) / 1000 + 0.012) : 0; /* dừng tay rồi mới nhả thì không quẹt */ this.om = cl(v * 1.5, -46, 46); if (Math.abs(this.om) > 7) { play('launch_rip', { vol: 0.6, rate: 1.2 }); this.free = 1; this.spk = 0; } }

  // ───── mỗi khung
  frame(dt) { if (!this.on) return; const s = this.shop; this.t += dt; s.dirty = true; s.k = s.kGoal = this.k; s.frame(dt); }
  _cam() {
    const s = this.shop, { d, pitch, u, v } = this.c, cam = s.cam, sh = this.shake * 0.07, x = Math.sin(this.t * 91) * sh, y = Math.cos(this.t * 77) * sh; cam.position.set(x, Math.sin(pitch) * d - 0.12 + y, Math.cos(pitch) * d); cam.lookAt(x, -0.12 + y, 0); cam.setViewOffset(this.W, this.H, (0.5 - u) * this.W, (0.5 - v) * this.H, this.W, this.H); cam.updateMatrixWorld(true);
  }
  _pre(dt) {
    const s = this.shop, top = s.top; if (!top) return; const h = Math.min(dt, 0.05); this.shake *= Math.exp(-9 * dt); this.glow *= Math.exp(-8 * dt); this._ex(this.glow);
    const a = this.act; if (a) { a.t += Math.min(dt, 0.07) * a.v; const t = Math.min(a.t, a.dur); this._step(a, t); if (a.t >= a.dur && this.act === a) { this.act = null; a.ok(); } }
    else {
      const e = 1 - Math.exp(-7 * dt); for (const k in this.g) this.c[k] += (this.g[k] - this.c[k]) * e; this._cam(); if (this.finger) { /* ngón tay đang giữ */ } else if (Math.abs(this.om) > 0.9) { this.phi += this.om * h; this.om *= Math.exp((this.free ? -0.95 : -6) * dt); const w = Math.abs(this.om); if (this.free) { loopSet('flick', 'spin', { vol: Math.min(0.8, w / 34), rate: 0.5 + w / 50 }); if (w > 11 && (this.spk = (this.spk || 0) - dt) < 0) { this.spk = 0.22; this._spray(this.phi / (Math.PI / 3) - 1.5, 1, '#ffcf7a', 0.4); } } }
      else { if (this.free) { this.free = 0; loopStop('flick'); } this.om = 0; if (this.face == null) { this.idle = (this.idle || 0.55) + ((this.rev ? 5 : 0.55) - (this.idle || 0.55)) * (1 - Math.exp(-4 * dt)); this.phi += this.idle * dt * -this.dir; } else this.phi += wrap(this.face + (this.still ? 0 : Math.sin(this.t * 1.1) * 0.13) - this.phi) * (1 - Math.exp(-4 * dt)); }
    }
    top.explode(this.k); for (const [r, x, y, z, m] of this.fly || []) { r.group.position.x += x; r.group.position.y += y; r.group.position.z += z; r.group.scale.setScalar(1 + m * 0.5); } if (this.fly) for (const r of top.parts.values()) if (!this.fly.some((f) => f[0] === r)) r.group.scale.setScalar(1);
    top.spinGroup.rotation.y = this.phi; if (this.jolt > 0) { this.jolt = this.jolt < 0.02 ? 0 : this.jolt * Math.exp(-1.9 * dt); top.group.rotation.set(Math.cos(this.t * 13) * 0.3 * this.jolt, 0, Math.sin(this.t * 13) * 0.3 * this.jolt); } this._sparks(dt); this._links(); this._fxs(dt); this._guest(dt);
    for (const p of this.items) {
      if (p.held) continue; p.t += dt * (p.slow || 1); p.g.visible = p.t > 0 && !p.off; if (p.t <= 0) continue; const e = out(p.t / 0.55), b = Math.sin(this.t * 2.1 + p.ph) * 0.05; if (p.drag) this.at(p.drag.x / this.W, p.drag.y / this.H, B, 0.86); else { this.at(p.u, p.v, B, 0.92); B.y += b; if (p.pull) { this.at(this.c.u, this.c.v, A, 0.92); B.lerp(A, 0.22 * p.pull); } if (p.punch > 0) { p.punch -= dt; this.at(this.c.u, this.c.v, A, 0.92); B.lerp(A, 0.09 * Math.sin(Math.max(0, p.punch) / 0.45 * Math.PI)); } }
      if (p.from && e < 1) { this.at(p.from.x, p.from.y, A, 1); B.lerpVectors(A, B, e); B.y += Math.sin(e * Math.PI) * 0.7; } p.g.position.copy(B); p.g.scale.setScalar((0.3 + 0.7 * back(e)) * p.z * cl(0.52 / p.r, 0.8, 1.5)); p.g.rotation.set(0.25, 2.4 + this.t * 0.9 + p.ph + (1 - e) * 7, 0);
    }
  }
}
