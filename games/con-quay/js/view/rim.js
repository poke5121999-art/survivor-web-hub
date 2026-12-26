// Giải 4 (con dự bị): hai bệ sơn son ngoài mép bát đồng, con dự bị quay chậm trên đó; trống nổi thì nó nhảy vào sân. Luật ở run/forms.js, màn ở ui/form4.js.
// Rim sống suốt lần đấu: gắn vào `view.beside`, battle.js gọi tick() mỗi khung và đọc `rest` để lùi máy quay cho thấy đủ hai bệ.
import * as THREE from '../../vendor/three.module.min.js';
import { maker } from './arena-chao.js';
import { Shot, flat, dropFlat, canvasTex, out3 } from './formkit.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, TAU = Math.PI * 2, LOW = -1, RAY = new THREE.Raycaster(), DOWN = new V3(0, -1, 0);
/** Mặt bệ của bên mình (0) và bên địch (1). */
export const STAND = [new V3(-3.0, 2.75, -10.0), new V3(3.0, 2.75, -10.0)];
/** Tâm mặt trống cái trong sân "bat" (arena-bat.js). */
export const DRUM = new V3(-9.3, 4.5, -11.75);
const SIZE = 1.4; // con dự bị to hơn con trong sân một chút, vì đứng xa
const LAC = ['#2468c8', '#c4261c'], DARK = ['#132a52', '#4a120e'], GOLD = '#ffcf72';
/** Đôn gỗ tiện sơn mài: chân quỳ, bụng phình màu phe có hoa văn thếp vàng, đài sen đỡ mặt bệ. Vẽ chung vật liệu với đồ vật của sân. */
export function stand(P, i, p, k = 1, h = p.y - LOW) {
  const { add, at, lathe, tube, lite } = P, b = at(p.x, p.y, p.z, 0, i ? -0.35 : 0.35, 0, k), M = (m) => b.clone().multiply(m), S = 40, y0 = -h / k, ring = (r, t, y, col = GOLD) => add(new THREE.TorusGeometry(r, t, lite ? 4 : 8, lite ? 16 : S).rotateX(Math.PI / 2), col, 3, M(at(0, y, 0)));
  add(lathe([[0.02, y0], [1.25, y0], [1.3, y0 + 0.14], [1.16, y0 + 0.34], [0.72, y0 + 0.55], [0.5, y0 + 1.0], [0.46, -2.0], [0.6, -1.75]], S), DARK[i], 1, b); ring(1.2, 0.06, y0 + 0.24); ring(0.6, 0.07, -1.74);
  add(lathe([[0.6, -1.74], [0.96, -1.42], [1.12, -1.02], [1.04, -0.66], [0.84, -0.46]], S), LAC[i], 1, b, 1.15); ring(0.86, 0.06, -0.46); // bụng sơn màu phe
  add(lathe([[0.84, -0.46], [1.0, -0.34], [1.36, -0.24], [1.42, -0.12], [1.36, -0.02], [1.2, 0], [0.02, 0]], S), DARK[i], 1, b, 1.4); ring(1.41, 0.065, -0.12); ring(1.02, 0.035, 0.005, '#f0cf86');
  const n = lite ? 10 : 18; for (let q = 0; q < n; q++) { const a = q / n * TAU; add(new THREE.SphereGeometry(0.2, lite ? 5 : 8, lite ? 3 : 6), q % 2 ? LAC[i] : GOLD, q % 2 ? 1 : 3, M(at(Math.cos(a) * 1.13, -0.31, Math.sin(a) * 1.13, 0, -a, 0.5, 0.5, 0.8, 0.95))); } // đài sen
  for (let q = 0; q < 6; q++) { const a = q / 6 * TAU + 0.26, m = M(at(Math.cos(a) * 1.115, -1.04, Math.sin(a) * 1.115, 0, Math.PI / 2 - a, 0)); add(new THREE.TorusGeometry(0.21, 0.035, 4, lite ? 8 : 20), GOLD, 3, m); if (!lite) for (let j = 0; j < 6; j++) { const c = j / 5 * TAU + Math.PI / 2; add(new THREE.SphereGeometry(j < 5 ? 0.062 : 0.045, 7, 5), GOLD, 3, m.clone().multiply(at(j < 5 ? Math.cos(c) * 0.095 : 0, j < 5 ? Math.sin(c) * 0.095 : 0, 0.01, 0, 0, 0, 1, 1, 0.45))); } } // sáu ô tròn thếp vàng, trong ô là bông mai năm cánh
  for (let q = 0; q < 4; q++) { const a = q / 4 * TAU + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); tube([c * 0.62, -1.66, s * 0.62], [c * 0.98, y0 + 0.9, s * 0.98], 0.1, LAC[i], 1, b, 1, 0.07); tube([c * 0.98, y0 + 0.9, s * 0.98], [c * 1.22, y0 + 0.12, s * 1.22], 0.12, LAC[i], 1, b, 1, 0.1); add(new THREE.SphereGeometry(0.15, 6, 5), GOLD, 3, M(at(c * 1.24, y0 + 0.14, s * 1.24))); } // bốn chân quỳ
}
export const propMat = (v) => v.arena.group.children.find((m) => m.name === 'props' && m.visible)?.material;
export class Rim {
  constructor(v) {
    this.v = v; this.ar = v.arena; this.g = new THREE.Group(); this.g.name = 'rim'; this.S = [null, null]; this.t = 0; this.rest = { wait: { dist: 1.2, pitch: 0.05 }, fight: { dist: 1.4, pitch: -0.24, lz: -4, fov: 8 } }; const P = { ...maker(v.lite), lite: v.lite }; for (const i of [0, 1]) stand(P, i, STAND[i]);
    this.box = new THREE.Mesh(P.done(), propMat(v)); this.box.frustumCulled = false; this.g.add(this.box); const { c, g, t } = canvasTex(64, 64, true), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); void c; q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.3, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); this.glowT = t;
    this.glow = STAND.map((p, i) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: ['#3f9dff', '#ff5a3a'][i], blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55, toneMapped: !v.lite })); m.position.set(p.x, p.y + 0.8, p.z - 0.9); m.scale.setScalar(5.2); m.visible = false; this.g.add(m); return m; });
    v.arena.group.add(this.g); v.beside = this; this.smoke = [0, 0]; this.hurt = [0, 0]; this.gash = [null, null];
  }
  /** Con dự bị của bên i; spec null: bệ trống. */
  async set(i, spec) {
    const v = this.v, id = ((this.n ||= [0, 0])[i] += 1); this.drop(i); if (!spec) return; const s = await new Shot(v).top({ ...spec, far: 1 }, i, false); if (this.dead || this.n[i] !== id) return this.junk(s); this.S[i] = s; this.g.add(s.group); s.group.traverse((m) => { if (m.isMesh) m.frustumCulled = true; }); const p = STAND[i], sh = Shot.prototype; s.group.visible = true; sh.put(s, p, i ? 0.4 : 0.2, SIZE); s.y = s.group.position.y; this.glow[i].visible = !v.lite;
  }
  junk(s) { s.group.removeFromParent(); s.launcher.removeFromParent(); this.v._drop([s]); }
  drop(i) { const s = this.S[i]; if (s) this.junk(s); this.S[i] = null; this.glow[i].visible = false; }
  tick(dt) {
    this.t += dt; const v = this.v; for (const i of [0, 1]) { const s = this.S[i]; if (s && !s.out) { s.model.update?.(this.t, dt, { omega: 1.5, parts: {} }); s.group.position.y = s.y + Math.sin(this.t * 2.1 + i) * 0.035; this.glow[i].material.opacity = 0.42 + 0.16 * Math.sin(this.t * 2.6 + i * 2); }
      // con mang vết thương: khói đen bốc lên suốt trận, thỉnh thoảng toé lửa
      if (this.gash[i]) { const b = v.S?.[i]?.model.blur || 0; this.gash[i].visible = b < 0.8; this.gm.opacity = Math.max(0, 1 - b * 1.2); } // quay tít thì vết nhoè mất, khói lo phần kể
      if (this.hurt[i] > 0.05 && v.phase === 'fight') { const q = v.S?.[i]; if (q && q.visible && !q.gone && (this.smoke[i] -= dt) < 0) { this.smoke[i] = 0.2 - 0.09 * this.hurt[i]; const a = v.fx.R() * TAU, p = (this.p ||= new V3()).set(q.pos.x + Math.cos(a) * 0.3, q.pos.y + 0.95, q.pos.z + Math.sin(a) * 0.3); v.fx.sprite('puff', p, { vel: (this.vel ||= new V3()).set(0.35, 2.7, -0.5), size: 0.75 + 0.5 * this.hurt[i], life: 1.25, color: '#26242b', alpha: 0.72, grow: 0.9 }); if (v.fx.R() < 0.16) v.fx.sparks({ p, dir: this.vel, cone: 80, n: 4, speed: [2, 5], colors: ['#ffd98a', '#ff7a2a'], life: [0.2, 0.4] }); } } }
  }
  /** Vết thương trên mình con còn đứng: rãnh cháy đen viền đỏ, dò đúng mặt trên của nó nên không lơ lửng. */
  wound(i, k) {
    this.gash[i]?.removeFromParent(); this.gash[i]?.geometry.dispose(); this.gash[i] = null; this.hurt[i] = k; const s = this.v.S?.[i]; if (!(k > 0.05) || !s) return; const n = 2 + Math.round(k * 4), sp = s.model.spinGroup || s.model.group, L = []; s.group.updateMatrixWorld(true); sp.traverseVisible((m) => { if (m.isMesh && !m.material.transparent) L.push(m); }); const at = (r, a) => { const o = sp.localToWorld(new V3(Math.cos(a) * r, 3, Math.sin(a) * r)); RAY.set(o, DOWN); const h = RAY.intersectObjects(L, false)[0]; return h ? sp.worldToLocal(h.point.clone()) : null; }, pos = [], col = [];
    // mỗi vết: một đường nứt gãy khúc và hai nhánh; dưới là vệt ám khói tan dần, trên là than hồng trong khe
    const seed = (z) => () => ((z = (z * 16807) % 2147483647) / 2147483647), R = seed(97 + i * 7), strip = (P, w, y, c, e) => { for (let j = 0; j + 1 < P.length; j++) { const A = P[j], B = P[j + 1]; if (Math.abs(A.y - B.y) > 0.24) continue; const dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz) || 1, X = -dz / l, Z = dx / l, m = P.length - 1, f = (u) => w * Math.sin(Math.PI * (0.06 + 0.88 * u)), wa = f(j / m), wb = f((j + 1) / m), v = [[A.x - X * wa, A.y + y, A.z - Z * wa, e], [A.x, A.y + y, A.z, 1], [A.x + X * wa, A.y + y, A.z + Z * wa, e], [B.x - X * wb, B.y + y, B.z - Z * wb, e], [B.x, B.y + y, B.z, 1], [B.x + X * wb, B.y + y, B.z + Z * wb, e]]; for (const q of [0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4]) { pos.push(v[q][0], v[q][1], v[q][2]); col.push(c[0], c[1], c[2], c[3] * v[q][3]); } } };
    const crack = (r0, a0, dr, da, m) => { const P = []; for (let j = 0; j <= m; j++) { const u = j / m, p = at(r0 + dr * u + (R() - 0.5) * 0.035, a0 + da * u + (R() - 0.5) * 0.085); if (p) { p.y += 0.02; P.push(p); } } return P; };
    for (let q = 0; q < n; q++) { const a0 = q * TAU / n + R() * 0.7, d = q % 2 ? 1 : -1, r0 = 0.5 + R() * 0.12, M = crack(r0, a0, 0.4, d * 0.42, 9), N = [crack(r0 + 0.14, a0 + d * 0.15, 0.13, -d * 0.24, 4), crack(r0 + 0.26, a0 + d * 0.28, 0.1, d * 0.26, 4)]; strip(M, 0.2, 0, [0.012, 0.009, 0.01, 0.75], 0); for (const [P, w] of [[M, 1], [N[0], 0.6], [N[1], 0.6]]) { strip(P, 0.036 * w, 0.006, [0.01, 0.006, 0.006, 0.96], 1); strip(P, 0.015 * w, 0.011, [1.5, 0.33, 0.05, 1], 0.6); } }
    if (!pos.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); const m = (this.gash[i] = new THREE.Mesh(g, this.gm ||= new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: !this.v.lite }))); m.name = 'wound'; sp.add(m);
  }
  dispose() { this.dead = 1; for (const i of [0, 1]) { this.drop(i); this.gash[i]?.removeFromParent(); this.gash[i]?.geometry.dispose(); this.glow[i].material.dispose(); } this.box.geometry.dispose(); this.glowT.dispose(); this.gm?.dispose(); this.g.removeFromParent(); if (this.v.beside === this) this.v.beside = null; }
}
/** Trống nổi, con dự bị của bên i nhún trên bệ rồi nhảy qua mép bát xuống giữa sân. Con còn đứng thì quay ở phía đối diện. */
export class LeapShot extends Shot {
  constructor(v, rim) { super(v); this.rim = rim; }
  open(i) {
    const v = this.v, w = v.S[1 - i], r = this.rim; this.i = i; this.take(); if (w && !w.gone) { w.group.visible = w.visible = w.model.group.visible = true; w.model.setBlur?.(0.9); w.group.quaternion.identity(); w.group.position.set(i ? -3.1 : 3.3, w.group.position.y, -0.8); w.pos.copy(w.group.position); this.w0 = w; }
    this.cam.fov = 47; this.cam.p.set(4.6, 5.2, 11.4); this.cam.at.set(-2.0, 2.45, -5.2); this.aim(); this.s = r.S[i]; const p = STAND[i]; this.a = p.clone().setY(p.y + 0.1); this.z = new V3(i ? -0.6 : 2.6, 0.75, 4.2); this.m = new V3(i ? 3.4 : 0.6, 8.2, -2.6);
  }
  tick(dt) { const w = this.w0; if (w) w.model.update?.(this.t, dt, { omega: 26, parts: {} }); this.rim.tick(dt); }
  async leap() {
    const v = this.v, s = this.s, i = this.i; if (!s) return; s.out = 1; const g = s.group, k = SIZE, col = i ? '#ff6a4a' : '#6fc0ff', y0 = s.y, sq = s.base.clone().multiplyScalar(k), P = new V3(); this.rim.glow[i].visible = false; await this.reel.run(0.2, (t) => { const d = Math.sin(t * Math.PI); g.scale.set(sq.x * (1 + 0.1 * d), sq.y * (1 - 0.22 * d), sq.z * (1 + 0.1 * d)); g.position.y = y0 - 0.1 * d; });
    const rb = v.fx.ribbon?.({ color: col, width: 0.9, life: 0.42 }), rc = v.fx.ribbon?.({ color: '#ffffff', width: 0.22, life: 0.3 }), y = y0 - this.a.y;
    await this.reel.run(0.52, (t) => { P.copy(this.a).multiplyScalar((1 - t) ** 2).addScaledVector(this.m, 2 * t * (1 - t)).addScaledVector(this.z, t * t); g.position.set(P.x, P.y + y, P.z); g.rotation.set(Math.sin(t * Math.PI) * 0.6, t * 9, -Math.sin(t * Math.PI) * (i ? -0.4 : 0.4)); s.model.setBlur?.(Math.min(0.5, t)); P.y += y; rb?.push?.(P); rc?.push?.(P); this.cam.at.lerp(P, 0.05 * t); }, (t) => t * (0.72 + 0.28 * t));
    rb?.end?.(); rc?.end?.(); const q = P.copy(this.z).setY(this.z.y - 0.4); v.fx.ring(q, { boom: 1, r0: 0.6, r1: 6.2, width: 0.3, color: col, life: 0.45 }); v.fx.star(q, { size: 3, color: '#fff3d0', life: 0.1, rays: 10 }); v.fx.sparks({ p: q, dir: new V3(0, 1, 0), cone: 85, n: 46, speed: [5, 17], colors: ['#ffffff', col, '#ffd98a'], life: [0.25, 0.7] }); v.arena.hit?.(1); v.arena.dip?.(0.14); const c = this.cam.p.clone(); this.reel.run(0.22, (t) => { this.cam.p.set(c.x + Math.sin(t * 30) * 0.13 * (1 - t), c.y + Math.cos(t * 37) * 0.16 * (1 - t), c.z); });
  }
  close() { if (this.w0) this.w0.group.visible = false; this.leave(); }
}

const PAIR = [new V3(-2.95, 1.25, -13.7), new V3(2.75, 1.1, -13.5)], BIG = [1.62, 1.44], TRAY = { y: 0.15, z: -10.75 };
/** Bàn lắp của giải 4: hai con quay của mình đứng trên hai đôn trước đình, món để dành trên sập thấp phía trước. */
export class PairShot extends Shot {
  constructor(v) { super(v); this.S = [null, null]; this.it = new Map(); this.g = new THREE.Group(); v.scene.add(this.g); }
  build() {
    const v = this.v, P = { ...maker(v.lite), lite: v.lite }, { add, at, box } = P; stand(P, 0, PAIR[0], 1.14); stand(P, 0, PAIR[1], 1.0);
    add(box(5.4, 0.16, 1.4), '#4f1810', 1, at(0, TRAY.y - 0.09, TRAY.z)); add(box(5.54, 0.07, 1.54), GOLD, 3, at(0, TRAY.y - 0.22, TRAY.z)); add(box(5.1, 0.8, 1.2), '#34100b', 1, at(0, TRAY.y - 0.62, TRAY.z)); for (const [w, d, x, z] of [[5.0, 0.04, 0, 0.55], [5.0, 0.04, 0, -0.55], [0.04, 1.14, -2.5, 0], [0.04, 1.14, 2.5, 0]]) add(box(w, 0.02, d), GOLD, 3, at(x, TRAY.y + 0.004, TRAY.z + z)); /* chỉ vàng nạm quanh mặt sập */ for (let i = -2; i <= 2; i++) add(new THREE.TorusGeometry(0.15, 0.025, 4, P.lite ? 6 : 14), GOLD, 3, at(i * 1.0, TRAY.y - 0.55, TRAY.z + 0.62));
    this.box = new THREE.Mesh(P.done(), propMat(v)); this.box.frustumCulled = false; this.g.add(this.box); this.g.visible = false;
  }
  open() { this.take(); this.v.S?.forEach((s) => { s.group.visible = false; }); this.g.visible = true; this.cam.fov = 36; this.cam.near = 9.1; /* vành bát nằm giữa máy quay và bàn: cắt bỏ */ this.cam.p.set(0, 8.2, -4); this.cam.at.set(0, 0.9, -12.9); this.aim(); }
  tick() { if (this.v.beside) for (const m of this.v.beside.g.children) m.visible = false; }
  /** Đổi con quay của bên k (0 ra trước, 1 dự bị). Trả false nếu đã có lượt đổi mới hơn. */
  async load(k, spec) { const id = ((this.n ||= [0, 0])[k] = this.n[k] + 1), s = spec ? await this.top(spec, 0, true) : null; if (this.n[k] !== id || this.gone) { this.free(s); return false; } this.free(this.S[k]); this.S[k] = s; if (s) this.put(s, PAIR[k], 2.6, BIG[k]); return true; }
  /** Tâm của lỗ `at` (món rộng `n` lỗ) trên con quay k. */
  hole(k, at, n = 1) { const s = this.S[k], a = (at + n / 2) * Math.PI / 3, p = new V3(Math.cos(a) * 0.8, 0.06, Math.sin(a) * 0.8); return s ? s.group.localToWorld(p) : p; }
  part(k, at) { const r = [...(this.S[k]?.model.parts.values() || [])].find((q) => q.slot === 'ring' && q.at === at); if (!r) return null; r.group.updateWorldMatrix(true, true); return { rec: r, c: new THREE.Box3().setFromObject(r.group).getCenter(new V3()) }; }
  /** Món trên sập: [{ uid, id, tier }]. */
  bench(l) { for (const [u, m] of this.it) if (!l.some((x) => x.uid === u && x.id + x.tier === m.id + m.tier)) { dropFlat(m); this.it.delete(u); } l.forEach((x, i) => { let m = this.it.get(x.uid); if (!m) { m = flat(this.v, x.id, x.tier || 0, 1.2); this.g.add(m.o); this.it.set(x.uid, m); } const p = new V3((i - (l.length - 1) / 2) * 1.3, TRAY.y + 0.36, TRAY.z); m.home = p; m.o.position.copy(p); m.o.quaternion.setFromEuler(new THREE.Euler(-0.95, 0, 0)); m.o.scale.setScalar(m.k); m.o.visible = true; }); }
  /** Món bay từ điểm a tới điểm b. */
  async fly(x, a, b, big) { const m = flat(this.v, x.id, x.tier || 0, 1.5), q = new Q4().setFromEuler(new THREE.Euler(-0.95, 0, 0)); this.g.add(m.o); m.o.quaternion.copy(q); const k0 = m.k, z = big ? 1 : 0.62; await this.reel.run(0.26, (t) => { m.o.position.lerpVectors(a, b, t); m.o.position.y += Math.sin(t * Math.PI) * 0.9; m.o.position.z += Math.sin(t * Math.PI) * 0.6; m.o.scale.setScalar(k0 * (1 + (z - 1) * t)); }, out3); return () => dropFlat(m); }
  /** Nhấc món q khỏi chỗ để kéo; thả ra thì dropLift(back: về chỗ cũ). */
  lift(q) { if (q.side === 'bench') return this.it.get(q.x.uid); const m = flat(this.v, q.x.id, q.x.tier || 0, 1.5); m.o.quaternion.setFromEuler(new THREE.Euler(-0.95, 0, 0)); m.o.position.copy(q.p); this.g.add(m.o); this.hide(q); return m; }
  dropLift(m, q, back) { if (q.side === 'bench') { if (back) m.o.position.copy(m.home); return; } dropFlat(m); if (back) this.settle(); }
  hide(q) { if (q.side === 'bench') this.it.get(q.x.uid).o.visible = false; else { const r = this.part(q.k, q.at); if (r) r.rec.group.visible = false; } }
  settle() { for (const s of this.S) for (const r of s?.model.parts.values() || []) r.group.visible = true; for (const m of this.it.values()) { m.o.visible = true; m.o.position.copy(m.home); } }
  /** Chỗ của nhãn dưới con quay k, và khung của sập trên màn. */
  standAt(k) { return PAIR[k].clone().add(new V3(0, -0.5, 1.6)); }
  tray() { const b = this.px(new V3(2.7, TRAY.y - 0.2, TRAY.z + 0.7)), y = this.px(new V3(0, TRAY.y + 0.5, TRAY.z - 0.7))[1], x0 = this.px(new V3(-2.7, TRAY.y, TRAY.z + 0.7))[0]; return [x0, y, b[0] - x0, b[1] - y]; }
  under(x, y, home) { const v = this.v, c = v.cam3, r = (this.ray ||= new THREE.Raycaster()); r.setFromCamera(new THREE.Vector2(x / v.w * 2 - 1, 1 - y / v.h * 2), c); const n = c.getWorldDirection(new V3()), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, home.clone().addScaledVector(n, -1.4)); return r.ray.intersectPlane(pl, new V3()) || home; }
  close() { this.gone = 1; for (const k of [0, 1]) { this.free(this.S[k]); this.S[k] = null; } for (const m of this.it.values()) dropFlat(m); this.it.clear(); this.box?.geometry.dispose(); this.g.removeFromParent(); if (this.v.beside) for (const m of this.v.beside.g.children) m.visible = true; this.leave(); }
}
