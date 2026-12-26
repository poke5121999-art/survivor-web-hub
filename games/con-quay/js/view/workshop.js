// Xưởng lắp ráp: con quay 3D tách tầng để người chơi thả part thẳng lên cung, và ảnh nhỏ của từng part chụp từ chính mô hình 3D.
import { fitBuffer } from './buffer.js';
import { THREE, makeEnv, makeEnvSoon } from './kit.js';
import { buildPart, partSteps } from './parts3d.js';
import { buildTop } from './top3d.js';
import { BEASTS } from '../data/beasts.js';
import { shapeOf } from '../sim/shape.js';
import { PART } from '../data/parts.js';
import { weak, lightRig, liteMat, toGeometry, settle } from './lite.js';
import { beat, frame, solo, compileSlow, spread } from './gently.js';
const SOI = !!globalThis.location?.search.includes('soi'); // hỏi nhật ký dịch shader là đứng chờ GPU; soát shader thì mở trang với ?soi
/** Dựng khối của một món ở một nhịp riêng, tách khỏi việc chụp ảnh nó. */

import { buildTopLite, liteModel, liteGeo, hasLite, liteSoon } from './toplite.js';

export class Workshop {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })); r.debug.checkShaderErrors = SOI;
    this.lite = weak(r.getContext()); r.resetState(); if (this.lite) return this._lite(canvas);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); // ánh sáng môi trường dựng ở light(), 0,1 giây: người mới vào thẳng sân, chưa nhìn tới xưởng
    // Android hay thu hồi WebGL lúc trình duyệt nằm nền: three tự nạp lại hình khối, riêng ánh sáng môi trường phải dựng lại kẻo kim loại đen thui.
    canvas.addEventListener('webglcontextrestored', () => { this.scene.environment = this.env = makeEnv(r); });
    this.cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
    const key = new THREE.DirectionalLight('#ffe2c0', 2.6); key.position.set(-3, 6, 3.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 1, far: 14 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
    const rim = new THREE.DirectionalLight('#8fc7ff', 1.5); rim.position.set(3, 3, -4); this.scene.add(key, rim);
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.38 })); this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = -1.82; this.floor.receiveShadow = true; this.scene.add(this.floor);
    this.pivot = new THREE.Group(); this.scene.add(this.pivot); this.sc = 1; this.scV = 0; this.scGoal = 1; this.hy = 1; this.hyGoal = 1; this.off = [];
    // Vạch cỡ chuẩn trên mặt bàn: nhìn là biết con quay đang phình hay thu.
    const mat = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.28, depthWrite: false }), rg = new THREE.Mesh(new THREE.RingGeometry(1.07, 1.085, 72), mat); rg.rotation.x = -Math.PI / 2; rg.position.y = -1.815; this.scene.add(rg);
    for (let i = 0; i < 12; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(0.014, i % 3 ? 0.06 : 0.13), mat); q.rotation.set(-Math.PI / 2, 0, i * Math.PI / 6); q.position.set(-Math.sin(i * Math.PI / 6) * 1.14, -1.815, -Math.cos(i * Math.PI / 6) * 1.14); this.scene.add(q); }
    this.k = 1; this.kGoal = 1; this.t = 0; this.sig = ''; this.pops = []; this.thumbs = new Map(); this.visible = true; this.spin = 0; this.spinV = 0; this.w = this.h = 1; this.v3 = new THREE.Vector3();
    this.yaw = 0; this.pose = { pitch: 0.72, y: -0.12, dist: 7.4 };
  }
  /** Như light() nhưng không chặn khung nào. */
  async lightSoon() { if (this.env || this.lite) return; const e = await makeEnvSoon(this.r); if (this.env) return e.dispose(); this.scene.environment = this.env = e; }
  light() { if (!this.env && !this.lite) this.scene.environment = this.env = makeEnv(this.r); }
  /** Bậc nhẹ cho máy yếu: không bóng đổ thật, không ánh sáng môi trường, chỉ vẽ khi có gì đổi. */
  _lite(canvas) {
    this.r.debug.checkShaderErrors = false; this.rig = lightRig(this.r, { key: '#ffe2c0', rim: '#8fc7ff', keyK: 2.6, rimK: 1.5, exposure: 1.0 }); this.mat = liteMat(this.rig); this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60); canvas.addEventListener('webglcontextrestored', () => { this.rig.bake(); this.dirty = true; });
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v=position.xy/2.3; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; void main(){ float g=max(0.,1.-dot(v,v)); gl_FragColor=vec4(0.,0.,0.,.5*g*g); }' })); this.floor.rotation.x = -Math.PI / 2; this.floor.position.y = -1.82; this.scene.add(this.floor);
    this.pivot = new THREE.Group(); this.scene.add(this.pivot); this.sc = 1; this.scV = 0; this.scGoal = 1; this.hy = 1; this.hyGoal = 1; this.off = []; this.k = 1; this.kGoal = 1; this.t = 0; this.sig = ''; this.pops = []; this.thumbs = new Map(); this.visible = true; this.spin = 0; this.spinV = 0; this.w = this.h = 1; this.v3 = new THREE.Vector3(); this.yaw = 0; this.pose = { pitch: 0.72, y: -0.12, dist: 7.4 };
  }
  /** Còn thứ gì đang chuyển động trong khung xưởng không. */
  get moving() { return this.dirty || this.pops.length || this.off.length || this.sparks?.length || this.fo || this.spinV > 0 || Math.abs(this.k - this.kGoal) > 0.001 || Math.abs(this.scGoal - this.sc) > 0.0004 || Math.abs(this.scV) > 0.002 || Math.abs(this.spin - Math.round(this.spin / (Math.PI * 2)) * Math.PI * 2) > 0.002; }
  resize(w, h, dpr = Math.min(this.lite ? 1.25 : 2, devicePixelRatio || 1)) {
    if (w === this.w && h === this.h) return; this.w = w; this.h = h;
    fitBuffer(this.r, dpr, (d) => this.r.setDrawingBufferSize(w, h, d)); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.fit(); this.dirty = true;
  }
  fit() {
    const p = this.pose, need = 1.47, asp = this.cam.aspect, half = Math.tan(this.cam.fov * Math.PI / 360);
    const d = Math.max(need / (half * asp), (1.62) / half) * 1.04; p.dist = d;
    this.cam.position.set(0, Math.sin(p.pitch) * d + p.y, Math.cos(p.pitch) * d); this.cam.lookAt(0, p.y, 0); this.cam.setViewOffset(this.w, this.h, this.w < 600 ? 14 : 0, 0, this.w, this.h);
  }
  /** spec: { core, ring, disk, joint, tip }. Chỉ dựng lại khi cấu hình đổi. */
  setTop(spec) {
    const sig = JSON.stringify([spec.core, spec.ring, spec.disk, spec.joint, spec.tip, spec.rival, spec.holes]); if (sig === this.sig) return; this.sig = sig;
    if (spec.rival) { // quay dị: đúng con sẽ gặp trong sân
      const sh = shapeOf(spec, spec.mass || 0); this.last = null;
      import('./rivals3d.js').then(({ buildRival }) => { if (this.sig !== sig) return; let t = buildRival(spec.rival, spec); if (!t) return; if (this.lite) { t = liteModel(t, this.rig); t.setMerged(false); this.dirty = true; } if (this.top) { this.pivot.remove(this.top.group); this.top.dispose(); } this.top = t; t.explode(this.k * 0.35); this.pivot.add(t.group); this.sc = this.scGoal = 1 + (sh.scale - 1) * 0.95; this.hy = this.hyGoal = sh.thick * sh.tall; }).catch((e) => console.warn('chưa dựng được quay dị', e.message));
      return;
    }
    const same = this.last && this.last.core === spec.core, had = same ? this.last.ring : [], now = new Set(spec.ring.map((r) => r.id + '@' + r.at)), ids = new Set(spec.ring.map((r) => r.id)); this.last = { core: spec.core, ring: spec.ring.map((r) => ({ ...r })) };
    for (const r of had) if (!now.has(r.id + '@' + r.at) && !ids.has(r.id) && this.off.length < 3) this.toss(r);
    const sh = shapeOf(spec); this.scGoal = 1 + (sh.scale - 1) * 0.95; this.hyGoal = sh.thick * sh.tall; if (!same) { this.sc = this.scGoal; this.hy = this.hyGoal; }
    this.mir = BEASTS[spec.core]?.dir === -1; this.salvage(); if (this.top) { this.pivot.remove(this.top.group); this.top.dispose(); }
    const full = { ...spec, spinDir: BEASTS[spec.core]?.dir || 1 }; this.top = this.lite ? buildTopLite(full, { rig: this.rig }) : buildTop(full, { plain: true, kit: (this.kit ||= new Map()), make: (id, t, r) => this.take(id, t, r) }); this.free(1); this.top.explode(this.k); this.pivot.add(this.top.group); this.dirty = true;
  }
  /** Kho part đã dựng: món nào còn dùng thì tháo từ con quay cũ sang con mới, món mới thì dựng sẵn từng món lúc rảnh (main.js topSoon), nên thay con quay không còn đứng máy. */
  take(id, t = 0, r) { const k = id + '|' + t, l = this.pool?.get(k), i = l ? l.findIndex((g) => !r || !g.userData.mir || this.mir) : -1; /* đã lật gương thì chỉ dùng lại cho con quay cùng chiều */ if (r?.mod || i < 0) return buildPart(id, t); const g = l.splice(i, 1)[0]; g.userData.held = 0; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(1); g.visible = true; return g; }
  /** Kho hoặc con quay đang đứng có sẵn món này chưa. */
  has(id, t = 0) { return !!this.pool?.get(id + '|' + t)?.length || !!(this.top?.parts && !this.top.spec?.rival && [...this.top.parts.values()].some((p) => p.id === id && (p.tier || 0) === t)); }
  put(g, k) { this.pool ||= new Map(); if (!this.pool.has(k)) this.pool.set(k, []); this.pool.get(k).push(g); }
  salvage() { const t = this.top; if (!t?.parts || t.lite || t.spec?.rival) return; for (const [k, p] of [...t.parts]) if ((PART[p.id] || p.id?.startsWith('core-')) && !(p.slot === 'ring' && t.spec.ring.find((r) => r.at === p.at)?.mod)) { p.group.removeFromParent(); t.parts.delete(k); this.put(p.group, p.id + '|' + (p.tier || 0)); } }
  /** Bỏ các món thừa. `some`: chừa những món Bolt.ready dựng sẵn cho màn chọn đồ đang tới (chúng được bỏ ở lần ready sau). */
  free(some) { for (const [k, l] of this.pool || []) { const keep = some ? l.filter((g) => g.userData.held) : []; for (const g of l) if (!keep.includes(g)) g.traverse((m) => m.isMesh && m.geometry.dispose()); if (keep.length) this.pool.set(k, keep); else this.pool.delete(k); } }
  /** Dựng trước một món còn thiếu cho cấu hình sắp thay. Trả true nếu vừa dựng (gọi lại để dựng món kế). */
  warm(spec) {
    if (this.lite) { for (const [id, t] of [['core-' + spec.core, 0], ...spec.ring.map((r) => [r.id, r.tier || 0]), ...['disk', 'joint', 'tip'].filter((z) => spec[z]).map((z) => [spec[z].id, spec[z].tier || 0])]) if (!hasLite(id, t)) { this.heat ||= liteSoon(id, t, frame).catch(() => { liteGeo(id, t); }).finally(() => { this.heat = null; }); return true; } return false; }
    if (spec.rival || JSON.stringify([spec.core, spec.ring, spec.disk, spec.joint, spec.tip, spec.rival]) === this.sig) return false; const have = new Map(), add = (k) => have.set(k, (have.get(k) || 0) + 1); if (this.top?.parts && !this.top.lite && this.last) for (const p of this.top.parts.values()) add(p.id + '|' + (p.tier || 0)); for (const [k, l] of this.pool || []) for (let i = 0; i < l.length; i++) add(k);
    for (const [id, t] of [['core-' + spec.core, 0], ...spec.ring.filter((r) => !r.mod).map((r) => [r.id, r.tier || 0]), ...['disk', 'joint', 'tip'].filter((z) => spec[z]).map((z) => [spec[z].id, spec[z].tier || 0])]) { const k = id + '|' + t; if (have.get(k) > 0) { have.set(k, have.get(k) - 1); continue; } this.put(buildPart(id, t), k); return true; }
    return false;
  }
  /** Đang xoay lệch khỏi vị trí nghỉ: nhãn cung phải ẩn đi kẻo chỉ nhầm món. */
  get whirling() { return !!this.fo || this.spinV > 0 || Math.abs(this.spin - Math.round(this.spin / (Math.PI * 2)) * Math.PI * 2) > 0.05; }
  /** Món vừa tháo: bật ra khỏi vòng, xoay rồi tan. */
  toss(r) { const g = this.lite ? new THREE.Mesh(toGeometry(liteGeo(r.id, r.tier || 0)), this.mat) : buildPart(r.id, r.tier || 0), n = PART[r.id].size, a = (r.at + n / 2) * Math.PI / 3; g.rotation.y = -a; this.pivot.add(g); this.off.push({ g, a, t: 0 }); }
  explode(on) { this.kGoal = on ? 1 : 0; }
  /** Ghé máy quay sát một cung chừng một giây để thấy rõ vết khoan hay cục chì. */
  focus(at, size = 1) { const a = (at + size / 2) * Math.PI / 3; this.spin = 0; this.spinV = 0; this.fo = { t: 0, a }; }
  /** Tia lửa bắn ra từ một chỗ lắp. */
  burst(zone, at, size, color) {
    const n = 46, pos = new Float32Array(n * 3), vel = [], a = (at + size / 2) * Math.PI / 3, r = zone === 'ring' ? 0.85 * this.sc : 0.2, y = zone === 'ring' ? 0.1 : -0.7;
    for (let i = 0; i < n; i++) { pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); const b = Math.random() * 6.283, s = 1 + Math.random() * 3.2; vel.push(Math.cos(b) * s + Math.cos(a) * 1.4, 1.2 + Math.random() * 3.2, Math.sin(b) * s + Math.sin(a) * 1.4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ color, size: 0.075, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; this.pivot.add(m); (this.sparks ||= []).push({ m, vel, t: 0 });
  }
  whirl(v = 26) { this.spinV = v; }
  /** Part vừa lắp: rơi từ trên xuống rồi nảy nhẹ. */
  pop(key) { const p = this.top?.parts.get(key); if (p) this.pops.push({ g: p.group, y: p.group.position.y, t: 0 }); }
  key(loc) { return loc.zone === 'ring' ? 'ring' + loc.at : loc.zone; }
  /** Toạ độ màn hình (px trong canvas) của một cung hoặc một khe thân. */
  anchor(zone, at = 0, size = 1) {
    const v = this.v3;
    if (zone === 'ring') { const a = (at + size / 2) * Math.PI / 3 + this.yaw, r = (0.8 + 0.12 * this.k) * this.scGoal; v.set(Math.cos(a) * r, 0.05, Math.sin(a) * r); }
    else { const y = { core: 0.22 + 0.55 * this.k, disk: -0.22 - 0.35 * this.k, joint: -0.41 - 0.65 * this.k, tip: -0.62 - 0.95 * this.k }[zone]; v.set(0, y * this.scGoal * this.hyGoal, 0); }
    v.project(this.cam); return { x: (v.x * 0.5 + 0.5) * this.w, y: (-v.y * 0.5 + 0.5) * this.h };
  }
  frame(dt) {
    if (!this.visible || !this.top) return; if (this.lite) { const n = performance.now(); if (n - (this.last0 || 0) > 300) this.dirty = true; this.last0 = n; if (!this.moving) return; } // vừa quay lại màn này thì vẽ lại một khung this.t += dt;
    if (Math.abs(this.k - this.kGoal) > 0.001) { this.k += (this.kGoal - this.k) * (1 - Math.exp(-9 * dt)); this.top.explode(this.k); }
    for (const p of this.pops) { p.t += dt; const k = Math.min(1, p.t / 0.42), b = k < 0.55 ? 1 - (k / 0.55) ** 2 : Math.sin((k - 0.55) / 0.45 * Math.PI) * 0.12; p.g.position.y = p.y + b * 0.9; if (k >= 1) { p.g.position.y = p.y; p.done = 1; } }
    if (this.pops.length) this.pops = this.pops.filter((p) => !p.done);
    // Co giãn theo dáng, có nảy như lò xo.
    if (Math.abs(this.scGoal - this.sc) > 0.0004 || Math.abs(this.scV) > 0.002) { const h = Math.min(dt, 0.033); this.scV += ((this.scGoal - this.sc) * 190 - this.scV * 15) * h; this.sc += this.scV * h; this.hy += (this.hyGoal - this.hy) * (1 - Math.exp(-10 * h)); } else { this.sc = this.scGoal; this.hy = this.hyGoal; }
    this.top.group.scale.set(this.sc, this.sc * this.hy, this.sc);
    for (const o of this.off) { o.t += dt; const u = Math.min(1, o.t / 0.5), d = 1.6 * (1 - (1 - u) ** 2); o.g.position.set(Math.cos(o.a) * d, 0.5 * Math.sin(u * 2.6), Math.sin(o.a) * d); o.g.rotation.z = u * 2.4; o.g.scale.setScalar(this.sc * (1 - u * u)); if (u >= 1) { o.g.removeFromParent(); o.g.traverse((m) => m.isMesh && m.geometry.dispose()); o.done = 1; } } if (this.off.length) this.off = this.off.filter((o) => !o.done);
    if (this.sparks?.length) { for (const q of this.sparks) { q.t += dt; const P = q.m.geometry.attributes.position; for (let i = 0; i < P.count; i++) { q.vel[i * 3 + 1] -= 7 * dt; P.setXYZ(i, P.getX(i) + q.vel[i * 3] * dt, P.getY(i) + q.vel[i * 3 + 1] * dt, P.getZ(i) + q.vel[i * 3 + 2] * dt); } P.needsUpdate = true; q.m.material.opacity = Math.max(0, 1 - q.t / 0.75); if (q.t > 0.75) { q.m.removeFromParent(); q.m.geometry.dispose(); q.m.material.dispose(); q.done = 1; } } this.sparks = this.sparks.filter((q) => !q.done); }
    if (this.fo) { const o = this.fo, p = this.pose; o.t += dt; const u = Math.min(1, o.t / 1.5), k = Math.sin(Math.min(1, u * 2.6) * Math.PI / 2) * (u > 0.72 ? Math.cos((u - 0.72) / 0.28 * Math.PI / 2) : 1), d = p.dist * (1 - 0.5 * k), x = Math.cos(o.a) * this.sc * 0.8 * k, z = Math.sin(o.a) * this.sc * 0.8 * k; this.cam.position.set(x, Math.sin(p.pitch) * d + p.y, Math.cos(p.pitch) * d + z); this.cam.lookAt(x, p.y + 0.05 * k, z); if (u >= 1) { this.fo = null; this.fit(); } }
    this.spinV *= Math.exp(-1.6 * dt); this.spin += this.spinV * dt; if (this.spinV < 0.6) { this.spinV = 0; this.spin += (Math.round(this.spin / (Math.PI * 2)) * Math.PI * 2 - this.spin) * (1 - Math.exp(-5 * dt)); }
    this.top.spinGroup.rotation.y = -this.spin * (BEASTS[this.core]?.dir || 1);
    if (!this.lite) { this.pivot.position.y = Math.sin(this.t * 1.3) * 0.018; this.pivot.rotation.z = Math.sin(this.t * 0.9) * 0.012; }
    this.top.update(this.t, dt, { omega: 0, parts: {} });
    this.pre?.(dt); this.light(); this.r.render(this.scene, this.cam); this.dirty = false; // pre: bộ diễn lắp món (view/bolt.js) giữ máy quay
  }
  /** Ảnh PNG nền trong của một part, chụp một lần rồi nhớ. */
  thumb(id, tier = 0, size = 224) {
    const k = id + tier; if (this.thumbs.has(k)) return this.thumbs.get(k); const R = this.snapR(size); const gl = R.r.getContext(), n = R.r.domElement.width, px = new Uint8Array(n * n * 4); for (let t = 0; t < 4; t++) { this.pose1(R, id, tier); gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, px); let k = 0; for (let i = 3; i < px.length; i += 28) if (px[i] > 40) k++; if (k > px.length / 28 * 0.004) break; } const url = R.r.domElement.toDataURL('image/png'); this.thumbs.set(k, url); return url;
  }
  /** Cũng tấm ảnh đó nhưng không chặn ai: mỗi nhịp một bước (máy vẽ, khối, chụp), đọc điểm ảnh qua bộ đệm khi GPU báo xong, nén ở luồng khác. `toDataURL` phải đứng chờ GPU làm hết mọi việc đang xếp hàng, lúc nền đang dịch shader là cả ba giây. Trả Blob. */
  async thumbSoon(id, tier = 0, size = 224) {
    if (!this.tr) { this.snapGL(this.lite ? Math.min(size, 176) : size); await beat(); if (!this.lite) this.room = await makeEnvSoon(this.tr0); this.snapR(size); await beat(); } if (this.lite && !hasLite(id, tier)) { await liteSoon(id, tier, beat); await beat(); }
    const R = this.snapR(size), gl = R.r.getContext(), c = R.r.domElement, n = c.width; if (gl.isContextLost()) throw new Error('mất máy vẽ'); if (!R.warm) { R.warm = 1; if (R.mat) { const q = new THREE.Mesh(toGeometry(liteGeo(id, tier)), R.mat); await compileSlow(R.r, q, R.cam); q.geometry.dispose(); } }
    let made = null; if (!this.lite) { made = await spread(partSteps(id, tier)); await frame(); await compileSlow(R.r, made, R.cam, undefined, R.s); await frame(); } // dựng từng miếng, dịch shader xong mới chụp
    const a = new Uint8Array(n * n * 4), empty = () => { let k = 0; for (let i = 3; i < a.length; i += 28) if (a[i] > 40) k++; return k < a.length / 28 * 0.004; };
    for (let turn = 0; turn < 4 && (!turn || empty()); turn++) await solo(async () => { // GPU đang ngộp có lúc bỏ sót cả món: ảnh trống thì chụp lại, đừng nhớ cái trống
      this.pose1(R, id, tier, made); const pb = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pb); gl.bufferData(gl.PIXEL_PACK_BUFFER, n * n * 4, gl.STREAM_READ); gl.readPixels(0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); await settle(gl);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pb); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, a); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(pb); }); if (gl.isContextLost()) throw new Error('mất máy vẽ'); if (empty()) throw new Error('ảnh món trống ' + id);
    await frame(); const im = new ImageData(n, n), o = im.data;
    for (let y = 0; y < n; y++) for (let x = 0, i = (n - 1 - y) * n * 4, j = y * n * 4; x < n; x++, i += 4, j += 4) { const A = a[i + 3]; if (!A) continue; const f = 255 / A; o[j] = a[i] * f; o[j + 1] = a[i + 1] * f; o[j + 2] = a[i + 2] * f; o[j + 3] = A; } // lật dọc, bỏ nhân sẵn độ trong
    const v = document.createElement('canvas'); v.width = v.height = n; v.getContext('2d').putImageData(im, 0, 0); return new Promise((ok, no) => v.toBlob((b) => (b ? ok(b) : no(new Error('không nén được ảnh'))), 'image/png'));
  }
  /** Dựng khối của một món nếu chưa có; trả true nếu vừa dựng, để chỗ gọi chụp ảnh ở khung sau. */
  ready1(id, tier) { if (!this.lite || hasLite(id, tier)) return false; liteGeo(id, tier); return true; }
  /** Lần đầu một máy vẽ mới dịch shader, xin phần mở rộng và vẽ vào khung số thực chiếm GPU 100 tới 220 ms, chia nhỏ không được: làm cho cả hai máy vẽ (xưởng, chụp ảnh) lúc màn che còn đó. Không chờ. */
  touch() {
    if (this.lite) { this.snapR(320); return; } const m = new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial()), s = new THREE.Scene().add(m);
    for (const r of [this.r, this.snapGL(320)]) { const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }); r.compile(s, this.cam); r.setRenderTarget(rt); r.clear(); r.setRenderTarget(null); rt.dispose(); r.getContext().flush(); }
    m.geometry.dispose();
  }
  /** Riêng việc xin một khung vẽ mới đã mất chừng 150 ms trên máy yếu, nên là một nhịp của nó. */
  snapGL(size) { if (this.tr0) return this.tr0; const c = document.createElement('canvas'), r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.debug.checkShaderErrors = SOI; r.setPixelRatio(1); r.setSize(size, size, false); return (this.tr0 = r); }
  /** Máy vẽ riêng cho ảnh nhỏ, dựng một lần. */
  snapR(size) {
    if (this.lite) size = Math.min(size, 176);
    return this.tr ||= (() => { const r = this.snapGL(size), c = r.domElement; if (this.lite) { r.debug.checkShaderErrors = false; const rig = lightRig(r, { key: '#fff0dc', rim: '#8fc7ff', keyK: 2.4, rimK: 1.6, exposure: 1.08 }); c.addEventListener('webglcontextrestored', () => rig.bake()); return { r, s: new THREE.Scene(), mat: liteMat(rig), cam: new THREE.PerspectiveCamera(24, 1, 0.05, 50) }; } r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.2; const s = new THREE.Scene(); s.environment = this.room || makeEnv(r); c.addEventListener('webglcontextrestored', () => { s.environment = makeEnv(r); }); const l =new THREE.DirectionalLight('#fff0dc', 2.4); l.position.set(-2, 4, 3); const b = new THREE.DirectionalLight('#8fc7ff', 1.6); b.position.set(3, 2, -3); s.add(l, b); return { r, s, cam: new THREE.PerspectiveCamera(24, 1, 0.05, 50) }; })();
  }
  /** Đặt một món trước máy ảnh rồi vẽ. */
  pose1(R, id, tier, made) {
    const g = made || (this.lite ? new THREE.Group().add(new THREE.Mesh(toGeometry(liteGeo(id, tier)), R.mat)) : buildPart(id, tier)); g.userData.anim?.(0.6, { mem: 0, flash: 0 }); R.s.add(g); g.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(g), c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3()), dir = new THREE.Vector3(...(s.y > Math.max(s.x, s.z) * 0.8 ? [0.8, 0.35, 0.9] : [0.9, 0.95, 0.42])).normalize();
    // Khít khung theo hình chiếu thật của hộp bao, để món nào cũng to bằng nhau trong ô
    const cam = R.cam, right = new THREE.Vector3(), up = new THREE.Vector3(); let d = s.length() * 2.6; const fitTo = () => { cam.position.copy(c).addScaledVector(dir, d); cam.lookAt(c); cam.updateMatrixWorld(true); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; const v = this.v3; g.traverse((o) => { if (!o.isMesh || !o.visible) return; const P = o.geometry.attributes.position, st = Math.max(1, Math.floor(P.count / 400)); for (let i = 0; i < P.count; i += st) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } }); const m = Math.max(x1 - x0, y1 - y0) / 2; right.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1); const t = d * Math.tan(12 * Math.PI / 180); c.addScaledVector(right, (x0 + x1) / 2 * t).addScaledVector(up, (y0 + y1) / 2 * t); return m; };
    for (let i = 0; i < 4; i++) d *= fitTo() / 0.97; fitTo();
    R.r.render(R.s, cam); R.s.remove(g); g.traverse((m) => m.isMesh && m.geometry.dispose());
  }
}
