// Các căn phòng của Hành Trình sau trận (ui/road-loot.js, road-rooms.js, road-end.js): chỗ bày ba món, quán nước, sạp, chuyện lạ, rương, lúc thua và lúc hết chuyến.
// Mỗi phòng là một Stage (view/roadshot.js): mượn sân của chương làm nền, đồ đạc nặn bằng clay(). Phòng nào có bàn lắp (bolt.js) đè lên thì vẽ xong đứng yên, khỏi tốn hai lượt vẽ mỗi khung.
import * as THREE from '../../vendor/three.module.min.js';
import { Stage, Chalk } from './roadshot.js';
import { clay } from './roadsets.js';
import { flat, dropFlat, canvasTex, out3, back, inOut } from './formkit.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2, GY = -1, GOLD = '#f0ac38', GD = { r: 0.28, m: 1 }, rng = (z) => () => (z = (z * 16807) % 2147483647) / 2147483647, breath = () => new Promise((ok) => setTimeout(ok, 0));
const tube = (pts, r, n = 40, cl = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), cl), n, r, 10, cl), lathe = (pts, n = 48) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
/** Lá bùa: giấy vàng nét son. Chữ là nét bịa, không phải chữ thật. */
export function talisman(w = 256, h = 512) {
  const { c, g, t } = canvasTex(w, h), R = rng(17); g.fillStyle = '#f4c64e'; g.fillRect(0, 0, w, h); g.translate(w / 2, h / 2); g.scale(w / 100, h / 200); g.strokeStyle = '#b3241a'; g.lineCap = g.lineJoin = 'round'; const pen = (f, s) => { for (let k = 0; k < 3; k++) { g.globalAlpha = 0.8; g.lineWidth = s * (0.6 + R() * 0.5); g.beginPath(); f(); g.stroke(); } g.globalAlpha = 1; };
  pen(() => g.rect(-41, -91, 82, 182), 4); pen(() => { g.moveTo(0, -78); g.lineTo(0, -48); g.moveTo(-26, -60); g.quadraticCurveTo(0, -74, 26, -60); g.moveTo(-24, -40); g.lineTo(24, -40); g.lineTo(-20, -8); g.lineTo(24, -8); g.moveTo(0, -40); g.lineTo(0, 74); g.moveTo(-26, 18); g.quadraticCurveTo(0, 2, 26, 18); g.moveTo(-26, 72); g.quadraticCurveTo(-30, 30, 0, 38); g.quadraticCurveTo(30, 30, 26, 72); }, 8); return { c, t };
}
let TAL = null; export const talismanUrl = () => (TAL ||= talisman(96, 192).c.toDataURL());

export class RoomShot extends Stage {
  constructor(v, kind) { super(v); this.kind = kind; this.dim = 0.5; this.lift = v.lite ? 0.36 : 0.16; this.cam.fov = 40; this.cam.p.set(0, 5.9, 11.6); this.cam.at.set(0, 1.35, 0); this.chalk = new Chalk(v); this.g.add(this.chalk.mesh); this.halos = []; this.puffs = []; this.bits = []; this.rings = []; this.shades = []; this.still = kind === 'pick' || kind === 'shop'; this.age = 0; }
  wear(set, A) { if (this.kind === 'show') return; if (!/^(end|won)$/.test(this.kind)) this.bareGround(set, A); for (const m of A.group.children) if (m.name === 'leaves' || m.name === 'far') set(m, 'visible', false); }
  mesh(geo, col, o, p, par = this.g) { const m = new THREE.Mesh(geo, clay(this.v, col, { ...o, e: (o?.e || 0) + this.lift })); m.frustumCulled = false; if (p) m.position.set(...p); par.add(m); return m; }
  group(p, k = 1, ry = 0) { const g = new THREE.Group(); g.position.copy(p); g.scale.setScalar(k); g.rotation.y = ry; this.g.add(g); return g; }
  /** Điểm ảnh (phần của màn) chiếu xuống mặt phẳng cao h. */
  gnd(u, w, h = GY) { this.aim(); const c = this.v.cam3, p = new V3(u * 2 - 1, 1 - w * 2, 0.5).unproject(c).sub(c.position).normalize(), t = (h - c.position.y) / p.y; return p.multiplyScalar(t).add(c.position); }
  halo(p, r, col, a = 0.5) { this.glowT ||= (() => { const { g, t } = canvasTex(128, 128), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); this.own.push(t); return t; })(); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowT, color: col, blending: THREE.AdditiveBlending, transparent: true, opacity: a, depthWrite: false, toneMapped: false })); s.scale.setScalar(r * 2); s.position.copy(p); s.userData.a = a; this.g.add(s); this.halos.push(s); return s; }
  steam(p, h = 1.9, n = 8) { for (let i = 0; i < n; i++) { const s = this.halo(p, 0.3, '#dfe8f2', 0); this.halos.pop(); this.puffs.push({ s, p: p.clone(), h, o: i / n }); } }
  /** Món rời quay mặt về máy. */
  piece(id, tier, size, p, rx = -0.15) { const f = flat(this.v, id, tier, size), g = this.group(p); if (this.v.lite) f.o.traverse((m) => { if (m.isMesh) m.userData.shared = 1; }); g.add(f.o); g.rotation.x = rx; this.bits.push(f); return { g, f, id, tier }; }
  drop(q) { if (!q) return; const i = this.bits.indexOf(q.f); if (i >= 0) this.bits.splice(i, 1); dropFlat(q.f); q.g.removeFromParent(); }
  /** Vẽ lại phấn và bóng: rings [x, z, bán kính, đang ngắm], shades [x, z, bán kính]. */
  paint() { const c = this.chalk; c.start(); for (const [x, z, r] of this.shades) c.mark('blob', x + 0.12, z, r, r * 0.9, '#000000', 0.8); for (const [x, z, r, on] of this.rings) { c.mark(on && r < 1.5 ? 'ring' : 'ring2', x, z, r, r, on ? '#ffcf45' : '#f3eee0', on ? 1 : 0.8, on ? 0.01 : 0); if (on) c.mark('ring2', x, z, r * 1.12, r * 1.12, '#ffe08a', 0.9); } c.done(); this.age = 0; }
  hot(i) { let ch = 0; this.rings.forEach((r, j) => { const on = j === i ? 1 : 0; if (r[3] !== on) { r[3] = on; ch = 1; } }); if (ch) this.paint(); }
  async my(spec, p, k, ry = 0.3, rx = 0.08, rz = 0) { const s = await this.top1(spec, 0); if (!s) return null; this.me = s; this.at0 = { p: p.clone(), k, ry, rx, rz }; this.put(s, p, ry, k, rx, rz); this.sink = this.gap(s, p.y); s.group.position.y -= this.sink; return s; }
  /** Con quay còn hở mặt đất bao nhiêu, tính theo phần đang thấy: put() tính cả đĩa nhoè ẩn nên lúc nghiêng thì nó lơ lửng. */
  gap(s, y) { const b = this.box(s); return b.isEmpty() ? 0 : Math.max(0, Math.min(3, b.min.y - y)); }
  /** Khung bao của phần đang thấy, bỏ đĩa nhoè. */
  box(s) { const b = new THREE.Box3(), q = new THREE.Box3(); s.group.updateMatrixWorld(true); s.model.group.traverseVisible((m) => { if (m.isMesh && m.geometry?.attributes.position && !(m.material?.transparent && m.material.opacity < 0.05)) { q.makeEmpty().expandByObject(m, true); if (Number.isFinite(q.min.y)) b.union(q); } }); return b; }
  /** Tâm món ở lỗ `at` trên con quay của mình, theo điểm ảnh. */
  hole(at) { const G = this.me?.model.spinGroup || this.me?.model.group; if (!G) return [0, 0]; const a = (at + 0.5) * Math.PI / 3; G.updateWorldMatrix(true, false); return this.px(G.localToWorld(new V3(Math.cos(a) * 0.74, 0.02, Math.sin(a) * 0.74))); }

  // ───── dựng từng phòng
  async build(o = {}) { await this['_' + this.kind](o); this.paint(); return this; }
  /** Chỗ bày ba món: chỉ đất, vòng phấn và ánh đèn. spots: [[u, v]] tâm món trên màn. */
  async _pick({ spots = [] }) { this.dim = 0.62; this.lay = () => { this.shades = []; this.rings = spots.map(([u, w], i) => { const p = this.gnd(u, w); this.shades.push([p.x, p.z, 1.1]); return [p.x, p.z, 1.0, this.rings[i]?.[3] || 0]; }); const m = this.gnd(0.275, 0.7); this.shades.push([m.x, m.z, 3.2]); }; this.lay(); }
  async _shop() {
    this.dim = 0.5; this.cam.at.y = 1.2; const cx = 2.05, W = 7.4, wood = '#6b3f1c', dark = '#46280f'; this.cx = cx; this.mesh(box(W, 0.22, 2.5), wood, { r: 0.8 }, [cx, 0.62, -0.4]); this.mesh(box(W - 0.1, 1.5, 0.1), '#7a1710', { r: 0.9 }, [cx, -0.22, 0.84]); for (const y of [0.38, -0.82]) this.mesh(box(W - 0.08, 0.05, 0.13), GOLD, GD, [cx, y, 0.86]);
    for (const s of [-1, 1]) { this.mesh(new THREE.CylinderGeometry(0.1, 0.12, 6.4, 12), dark, { r: 0.8 }, [cx + s * (W / 2 + 0.15), 2.1, -1.4]); const p = new V3(cx + s * (W / 2 - 0.1), 3.35, 0.7); this.mesh(new THREE.SphereGeometry(0.3, 18, 12), '#ff7a30', { e: 1.1 }, p.toArray()); this.halo(p, 1.1, '#ff9a4a', 0.4); }
    // mái bạt sọc, mép lượn
    const N = 16, aw = W + 1; for (const [col, o] of [['#b0281d', 0], ['#e6d5ac', 1]]) { const P = [], I = [], K = [0, 0.4, 0.82, 0.9, 1], S = 8; for (let i = o; i < N; i += 2) for (let a = 0; a <= S; a++) for (const k of K) { const u = a / S, x = cx - aw / 2 + (i + u) * aw / N, q = Math.min(k, 0.82) / 0.82; P.push(x, 4.75 - q * 0.55 - Math.max(0, k - 0.82) / 0.18 * (0.25 + Math.sin(u * Math.PI) * 0.22), -1.4 + q * 2); } const M = S + 1, J = K.length; for (let s = 0; s < N / 2; s++) for (let a = 0; a < S; a++) for (let k = 0; k < J - 1; k++) { const b = (s * M + a) * J + k; I.push(b, b + 1, b + J, b + 1, b + J + 1, b + J); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); this.mesh(g, col, { r: 0.9 }); }
    this.lay = () => { const m = this.gnd(0.2, 0.72); this.shades = [[cx, 0.7, 4.6], [m.x, m.z, 2.6]]; }; this.lay(); this.items = [cx - 2.35, cx, cx + 2.35];
  }
  /** Tâm món i trên bàn, phần của màn. */
  shelf(i) { this.aim(); const [x, y] = this.px(new V3(this.items[i], 1.85, -0.1)); return [x / innerWidth, y / innerHeight]; }
  front(i) { this.aim(); return this.px(new V3(this.items[i], 0.05, 0.92)); }
  async _quan({ spec, up }) {
    const A = this.gnd(0.26, 0.6), B = this.gnd(0.74, 0.6), C = this.gnd(0.5, 0.54), clayR = { r: 0.75 }; this.A = A; this.B = B; this.rings = [[A.x, A.z, 2.3, 0], [B.x, B.z, 2.3, 0]]; this.shades = [[A.x, A.z, 3], [B.x, B.z, 3], [C.x, C.z, 2]];
    // bếp than và ấm
    const g = this.group(A.clone().add(new V3(-0.35, 0, -0.2)), 1, -0.25), add = (geo, col, o, p) => this.mesh(geo, col, o, p, g), R = rng(5); add(lathe([[0, 0], [0.95, 0], [1.05, 0.1], [0.92, 0.5], [1.12, 0.95], [1.12, 1.05], [0.95, 1.0], [0.8, 0.8], [0, 0.75]]), '#7a3a20', clayR); for (let i = 0; i < 14; i++) { const a = R() * TAU, r = R() * 0.75; add(new THREE.IcosahedronGeometry(0.15 + R() * 0.07), '#ff5a1a', { e: R() < 0.7 ? 1.3 : 0.1 }, [Math.cos(a) * r, 0.93 + R() * 0.06, Math.sin(a) * r]); } this.halo(new V3(A.x - 0.35, 0.05, A.z), 1.5, '#ff6a24', 0.4);
    add(lathe([[0, 1.15], [0.62, 1.15], [0.95, 1.45], [1.0, 1.75], [0.82, 2.1], [0.45, 2.28], [0.42, 2.34], [0, 2.34]]), '#6b3320', { r: 0.4 }); add(lathe([[0, 2.52], [0.1, 2.5], [0.12, 2.42], [0.44, 2.36], [0.46, 2.3]], 32), '#7c3f28', { r: 0.4 }); add(new THREE.SphereGeometry(0.11, 14, 10), GOLD, GD, [0, 2.6, 0]); add(tube([[0.85, 1.55, 0], [1.25, 1.75, 0], [1.42, 2.15, 0], [1.6, 2.3, 0]], 0.13), '#6b3320', { r: 0.4 }); add(tube([[-0.75, 2.05, 0], [-0.7, 2.75, 0], [0, 3.15, 0], [0.7, 2.75, 0], [0.75, 2.05, 0]], 0.07), '#c98a35', { r: 0.5 }); this.steam(new V3(A.x + 1.2, 1.55, A.z));
    for (const [x, z] of [[1.15, 1.15], [0.35, 1.45]]) { const q = this.group(new V3(A.x + x, GY, A.z + z), 1.15); this.mesh(lathe([[0, 0], [0.2, 0], [0.24, 0.06], [0.36, 0.32], [0.33, 0.32], [0.24, 0.12], [0, 0.1]], 28), '#e9e2cf', { r: 0.4 }, null, q); this.mesh(new THREE.CircleGeometry(0.31, 24).rotateX(-Math.PI / 2), '#b07a2c', { r: 0.2 }, [0, 0.25, 0], q); } await breath();
    // đe và búa
    const d = this.group(B.clone().add(new V3(0.05, 0, -0.2)), 1.05, 0.25), st = { r: 0.35, m: 0.85 }, s1 = new THREE.Shape(); this.mesh(lathe([[0, 0], [0.95, 0], [0.9, 0.9], [0.98, 0.95], [0, 0.95]], 24), '#5a3317', { r: 0.95 }, null, d); [[-0.7, 0], [0.7, 0], [0.62, 0.14], [0.36, 0.26], [0.36, 0.5], [0.85, 0.62], [0.85, 0.92], [-0.8, 0.92], [-1.55, 0.86], [-0.85, 0.62], [-0.36, 0.5], [-0.36, 0.26], [-0.62, 0.14]].forEach(([x, y], i) => s1[i ? 'lineTo' : 'moveTo'](x, y)); this.mesh(new THREE.ExtrudeGeometry(s1, { depth: 0.7, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }).translate(0, 0.98, -0.35), '#c9d3e0', { ...st, e: 0.1 }, null, d);
    const h = (this.ham = this.group(new V3(B.x + 1.75, GY + 2.7, B.z - 0.1))); this.mesh(box(0.95, 0.5, 0.5), '#d2dbe6', { ...st, e: 0.12 }, [-1.75, 0.9, 0], h).rotation.z = Math.PI / 2; const hs = this.mesh(new THREE.CylinderGeometry(0.085, 0.1, 2.3, 12), '#a5662f', { r: 0.8 }, [-0.65, 0.9, 0], h); hs.rotation.z = Math.PI / 2; h.rotation.z = -0.45;
    if (up) this.show1 = this.piece(up.id, up.tier, 1.5, new V3(B.x + 0.05, GY + 2.42, B.z + 0.25), -0.95); await this.my(spec, C, 1.6, 0.2, 0.1, 0.05);
  }
  /** Món lên đe: trước và sau đứng cạnh nhau, to. null: cất. */
  weigh2(it) { this.drop(this.b0); this.drop(this.b1); this.b0 = this.b1 = null; if (this.show1) this.show1.g.visible = !it; if (!it) return; const B = this.B; this.b0 = this.piece(it.id, it.tier, 1.9, new V3(B.x - 1.35, GY + 3.1, B.z + 0.4), -0.3); this.b1 = this.piece(it.id, Math.min(3, it.tier + 1), 2.3, new V3(B.x + 1.5, GY + 3.15, B.z + 0.4), -0.3); this.bh ||= this.halo(new V3(B.x + 1.5, GY + 3.1, B.z - 0.3), 1.9, '#ffb52e', 0.45); }
  close2() { const c0 = this.cam.p.clone(), a0 = this.cam.at.clone(), B = this.B; if (this.ham) this.ham.visible = false; return this.reel.run(this.v.reduce ? 0.1 : 0.4, (k) => { this.cam.p.lerpVectors(c0, new V3(B.x + 0.1, 5.2, B.z + 10.2), k); this.cam.at.lerpVectors(a0, new V3(B.x + 0.1, 1.0, B.z), k); this.place?.(); }, inOut); }
  far2() { this.cam.p.set(0, 5.9, 11.6); this.cam.at.set(0, 1.35, 0); if (this.ham) this.ham.visible = true; }
  /** Ba nhát búa lên món. */
  async strike(hit) { const h = this.ham, B = this.B; if (!h) return; h.visible = true; h.position.set(B.x + 1.85, GY + 2.9, B.z + 0.6); const b = this.b1; if (this.b0) this.b0.g.visible = false; if (b) { b.g.position.set(B.x + 0.05, GY + 2.5, B.z + 0.4); b.g.rotation.x = -0.9; } const n = this.v.reduce ? 1 : 3; for (let i = 0; i < n; i++) { await this.reel.run(0.16, (k) => { h.rotation.z = -0.2 - 0.75 * k; }); await this.reel.run(0.09, (k) => { h.rotation.z = -0.95 + 1.0 * k * k; }); hit?.(i); const g = b?.g; await this.reel.run(0.1, (k) => { if (g) g.scale.setScalar(1 + 0.18 * Math.sin(k * Math.PI)); }); } h.visible = false; if (b) { const p0 = b.g.position.clone(); await this.reel.run(0.35, (k) => { b.g.position.y = p0.y + 0.9 * k; b.g.rotation.x = -0.9 + 0.6 * k; }, out3); } }
  /** Con quay của mình nghiêng vào chén chè. */
  async sip(done) { const s = this.me, a = this.at0, q = new V3(this.A.x + 2.3, GY, this.A.z + 1.0); if (!s) return; await this.reel.run(this.v.reduce ? 0.15 : 0.5, (k) => { this.put(s, a.p.clone().lerp(q, k), a.ry, a.k, a.rx, a.rz + 0.1 * k); s.group.position.y -= this.sink; s.group.position.y += Math.sin(k * Math.PI) * 0.9; }, inOut); await this.reel.run(this.v.reduce ? 0.1 : 0.45, (k) => { s.group.rotation.z = a.rz + 0.1 + 0.32 * Math.sin(k * Math.PI); }); done?.(); await this.reel.run(this.v.reduce ? 0.1 : 0.35, (k) => { s.group.scale.copy(s.base).multiplyScalar(a.k * (1 + 0.1 * Math.sin(k * Math.PI))); }); }

  async _tale({ spec, box: isBox, art }) {
    this.dim = 0.6; this.cam.p.set(0, 5, 11.6); const P = this.gnd(0.265, 0.72), Q = this.gnd(0.47, 0.84); this.shades = [[P.x, P.z, 3.8], [Q.x, Q.z, 1.5]];
    if (isBox) {
      const g = this.group(P, 1.06, 0.5), add = (geo, col, o, p, par = g) => this.mesh(geo, col, o, p, par), red = { r: 0.5 }; add(box(2.9, 2.2, 2.9), '#5a3a94', { r: 0.7 }, [0, 1.1, 0]); add(box(0.5, 2.22, 2.94), '#e0281e', red, [0, 1.1, 0]); add(box(2.94, 2.22, 0.5), '#e0281e', red, [0, 1.1, 0]); add(box(2.7, 0.3, 2.7), '#ffd98a', { e: 1.1 }, [0, 2.22, 0]); const dot = new THREE.CircleGeometry(0.13, 16); for (let i = 0; i < 8; i++) { const x = (i % 2 ? 0.85 : -0.85) + ((i >> 1) % 2 ? 0.3 : -0.2), y = 0.35 + (i >> 1) * 0.48; add(dot, GOLD, { r: 0.6 }, [x, y, 1.462]); add(dot, GOLD, { r: 0.6 }, [1.462, y, -x]).rotation.y = Math.PI / 2; }
      const l = (this.lid = new THREE.Group()); g.add(l); add(box(3.15, 0.5, 3.15), '#6a48a8', { r: 0.7 }, null, l); add(box(0.52, 0.52, 3.19), '#e0281e', red, null, l); add(box(3.19, 0.52, 0.52), '#e0281e', red, null, l); for (const s of [-1, 1]) add(tube([[0, 0.25, 0], [0.55 * s, 0.95, 0.1], [1.15 * s, 0.85, 0.05], [0.95 * s, 0.35, -0.02], [0, 0.25, 0]], 0.13), '#ef3a2a', red, null, l); add(new THREE.SphereGeometry(0.24, 16, 12), '#ef3a2a', red, [0, 0.32, 0], l); l.position.set(-0.12, 2.86, -0.35); l.rotation.set(-0.24, 0, 0.13); this.halo(new V3(P.x + 0.2, P.y + 2.55, P.z + 0.4), 2.7, '#ffcf55', 0.3);
    } else {
      // tranh kể chuyện: tấm gỗ dựng giữa đường, có mái, hai cọc
      const t = await new THREE.TextureLoader().loadAsync(art).catch(() => null), g = this.group(P.clone().add(new V3(0.1, 0, -0.5)), 1, 0.16); if (t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.own.push(t); const im = t.image, k = im.width / im.height, H = Math.min(3.5, 4.6 / k), m = new THREE.Mesh(new THREE.PlaneGeometry(H * k, H), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(0, 2.6, 0.1); g.add(m); const w = H * k; for (const y of [-1, 1]) this.mesh(box(w + 0.5, 0.26, 0.26), '#8a5226', { r: 0.8 }, [0, 2.6 + y * (H / 2 + 0.08), 0.08], g); for (const x of [-1, 1]) this.mesh(box(0.26, H + 2.6, 0.26), '#75421d', { r: 0.85 }, [x * (w / 2 + 0.12), (H + 2.6) / 2, 0.02], g); for (const s of [-1, 1]) this.mesh(box(w + 1.3, 0.12, 0.95), '#5a2c14', { r: 0.9 }, [0, 2.6 + H / 2 + 0.55, 0.05 + s * 0.38], g).rotation.x = s * 0.5; } this.halo(new V3(P.x, 1.7, P.z - 1.4), 4, '#ffb35a', 0.22);
    }
    await breath(); await this.my(spec, Q, 0.95, 0.4, 0.05, 0.14);
  }
  /** Hộp bật nắp. */
  pop() { const l = this.lid; if (!l) return Promise.resolve(); const y = l.position.y; return this.reel.run(this.v.reduce ? 0.12 : 0.4, (k) => { l.position.y = y + 2.4 * k; l.rotation.z = 0.13 + 1.3 * k; l.rotation.x = -0.24 - 0.8 * k; }, out3); }

  async _charm({ spec, chest, n = 1 }) {
    this.dim = 0.56; this.cam.p.set(0, 5.6, 11.6); this.cam.at.y = 1.45; const P = this.gnd(0.26, 0.67), Q = this.gnd(0.725, 0.7); this.shades = [[P.x, P.z, 3.6], [Q.x, Q.z, 3.6]]; this.Q = Q;
    if (chest) { const g = this.group(P, 1, 0.38), wd = { r: 0.8 }, W = '#6e4119', add = (geo, col, o, p, par = g) => this.mesh(geo, col, o, p, par); add(box(3.6, 1.55, 2.2), W, wd, [0, 0.78, 0]); for (const x of [-1.72, 0, 1.72]) add(box(0.24, 1.6, 2.28), GOLD, GD, [x, 0.79, 0]); for (const y of [0.08, 1.5]) add(box(3.68, 0.15, 2.28), GOLD, GD, [0, y, 0]); add(box(3.2, 0.1, 1.8), '#ffd98a', { e: 1 }, [0, 1.56, 0]); add(box(0.6, 0.62, 0.14), GOLD, GD, [0, 1.22, 1.16]); const h = new THREE.Group(), l = new THREE.Group(), half = (r, w, col, o, x) => { const m = add(new THREE.CylinderGeometry(r, r, w, 28, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), col, o, [x, 0, 0], l); return m; }; half(1.1, 3.6, W, wd, 0); for (const x of [-1.72, 0, 1.72]) half(1.15, 0.24, GOLD, GD, x); l.position.z = 1.1; h.add(l); h.position.set(0, 1.58, -1.1); g.add(h); this.cap = h; h.rotation.x = -1.25; }
    this.tal = talisman(); this.own.push(this.tal.t); this.cards = []; for (let i = 0; i < n; i++) { const H = n > 1 ? 2.1 : 2.3, geo = new THREE.PlaneGeometry(H / 2, H, 8, 16), a = geo.attributes.position; for (let j = 0; j < a.count; j++) a.setZ(j, Math.sin(a.getY(j) / H * 3.2 + 0.4) * H * 0.07); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.tal.t, side: THREE.DoubleSide, toneMapped: false })), x = P.x + (n > 1 ? (i - (n - 1) / 2) * 1.75 : 0.5), y = P.y + (chest ? 3.5 : 2.6), z = P.z + 0.5; m.position.set(x, y, z); m.rotation.set(-0.12, 0.12, 0.06); this.g.add(m); this.cards.push(m); this.halo(new V3(x, y, z - 0.5), 1.9, '#ffb54a', 0.32); m.userData.y = y; }
    await breath(); await this.my(spec, Q, 2.6, 0.15, 0.12, 0);
  }
  card(i) { const m = this.cards[i], [x, y] = this.px(m.position), u = this.unit(m.position); return { x, y, w: u * 1.25, h: u * 2.3 }; }
  /** Lá bùa i bay dán vào món ở lỗ at. */
  async stick(i, at) { const m = this.cards[i], G = this.me?.model.spinGroup || this.me?.model.group, a = (at + 0.5) * Math.PI / 3, q = G ? G.localToWorld(new V3(Math.cos(a) * 0.74, 0.2, Math.sin(a) * 0.74)) : this.Q, p = m.position.clone(); m.userData.gone = 1; await this.reel.run(this.v.reduce ? 0.15 : 0.5, (k) => { m.position.lerpVectors(p, q, k); m.position.y += Math.sin(k * Math.PI) * 1.2; m.scale.setScalar(1 - 0.72 * k); m.rotation.y = 0.12 + k * TAU; }, inOut); m.visible = false; }

/** Vừa thua một trận: con quay ta chao, địch cũng sứt mẻ đứng thở khói bên kia. */
  async _lost({ spec, foe }) {
    this.dim = 0.6; const P = this.gnd(0.28, 0.66), F = this.gnd(0.71, 0.56); this.shades = [[P.x, P.z, 3.4], [F.x, F.z, 2.8]]; await this.my(spec, P, 2.45, 0.45, 0.16, -0.16); const s = foe && await this.top1({ ...foe, far: 1 }, 1); if (!s) return; this.beat(s, 0.8, 0.45);
    const big = foe.rival ? -2.3 : -0.35; let k = 2.1; this.put(s, F, big, k, 0.1, 0.16); { const z = this.box(s).getSize(new V3()), m = Math.max(z.y, z.x * 0.8); if (m > 4) this.put(s, F, big, (k *= 4 / m), 0.1, 0.16); } s.group.position.y -= this.gap(s, F.y); this.foe = s; this.steam(new V3(F.x + 0.5, 2, F.z), 2.4, 7); this.F = F;
  }
  /** Địch vừa đánh xong: sạm đi, đèn mắt tối lại. */
  beat(s, dark, eye) { for (const m of s.see?.mats || []) { if (m.color) m.color.multiplyScalar(dark); if ('envMapIntensity' in m) m.envMapIntensity *= dark; if ('emissiveIntensity' in m) m.emissiveIntensity *= eye; } if (!eye) s.group.traverse((m) => { if (m.material?.blending === THREE.AdditiveBlending) m.visible = false; }); }
  /** Chỗ thanh máu của địch, ngay trên đầu nó. */
  brow() { const b = this.foe ? this.box(this.foe) : new THREE.Box3().setFromObject(this.g); return this.px(new V3((b.min.x + b.max.x) / 2, b.max.y + 0.1, (b.min.z + b.max.z) / 2)); }
  /** Dựng lại con quay mình sau khi dời món. */
  async redo(spec) { const old = this.me, a = this.at0; await this.my(spec, a.p, a.k, a.ry, a.rx, a.rz); if (old) this.untop(old); }
  /** Con quay đứng dậy. */
  up() { const a = this.at0, s = this.me; return !s ? Promise.resolve() : this.reel.run(this.v.reduce ? 0.1 : 0.45, (k) => { this.put(s, a.p, a.ry + k * 5, a.k, a.rx * (1 - k), a.rz * (1 - k)); s.group.position.y -= this.sink * (1 - k); }, (k) => back(k)); }

  /** Hết chuyến: trong lòng sân. Thua: mình đổ nghiêng, kẻ thắng nhỏ phía sau. Thắng: mình đứng giữa ánh đèn ấm, còn quay. */
  async _end({ spec, foe, won }) { this.won = won; this.dim = won ? 0.45 : 0.8; this.cam.p.set(0.6, 7.4, 14.6); this.cam.at.set(1.9, 1, 0); const P = new V3(-2.5, 0.05, 2.9), F = new V3(-1.35, 0.25, -3.6); if (won) { this.halo(new V3(P.x, 2.2, P.z - 1.5), 4.2, '#ffb24a', 0.42); this.halo(new V3(P.x, 1, P.z - 0.8), 2.4, '#ffd98a', 0.3); } await this.my(spec, P, won ? 2.2 : 1.85, 0.5, won ? 0.05 : 0.2, won ? 0 : -1.0); if (!won && foe) { const s = await this.top1({ ...foe, far: 1 }, 1); if (s) { this.put(s, F, -1.0, 1.25); this.foe = s; } } }

  /** Bộ sưu tập: một món to xoay chậm trong sân đình; chưa có thì chỉ là bóng. */
  /** Vừa thắng: con quay ta đứng trước, địch nằm nghiêng phía sau: tắt mắt, bốc khói, một mảnh văng ra bên cạnh. */
  async _won({ spec, foe, bit }) {
    this.won = 1; this.dim = 0.45; this.cam.p.set(0.6, 7.4, 14.6); this.cam.at.set(1.9, 1, 0); const P = new V3(-0.9, 0.05, 3.4), F = new V3(-3.7, 0.15, -1.4); await this.my(spec, P, 2.2, 0.5, 0.05, 0); const s = foe && await this.top1({ ...foe, far: 1 }, 1); if (!s) return;
    this.beat(s, 0.62, 0);
    { const f = (k) => { this.put(s, F, 0.5, k, 0.25, 1.15); s.group.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(s.group); return [b.getSize(new V3()), b.getCenter(new V3())]; }; let k = 2.1, [z, c] = f(k); const big = Math.max(z.x, z.y); if (big > 8.4) [z, c] = f((k *= 8.4 / big)); s.group.position.x += F.x - c.x; s.group.position.z += F.z - c.z; }  /* con to như gấu bông thì thu lại cho nằm gọn trong khung */ s.group.position.y -= this.gap(s, F.y); this.foe = s; this.smoke = 1; this.steam(new V3(F.x + 0.3, 1.8, F.z), 3.2, 10); if (bit) this.piece(bit.id, bit.tier || 0, 1.5, new V3(1.5, 0.5, -1.7), -1.1);
  }
  async _show() { this.dim = 0.92; this.cam.fov = 38; this.cam.near = 0.1; this.cam.p.set(-0.6, 4.4, 9.4); this.cam.at.set(0, 1.9, 0); this.chalk.mesh.visible = false; }
  hold(id, own) { if (this.heldId === id && this.heldOwn === own) return; this.heldId = id; this.heldOwn = own; this.drop(this.held); this.held = null; if (!id) return; this.aim(); const c = this.v.cam3, p = new V3(0.225 * 2 - 1, 1 - 0.37 * 2, 0.5).unproject(c).sub(c.position).normalize().multiplyScalar(8).add(c.position); this.held = this.piece(id, 0, 2.7, p, -0.35); if (!own) this.held.g.traverse((m) => { if (m.isMesh) { m.userData.shared = 1; m.material = this.black ||= new THREE.MeshBasicMaterial({ color: '#15110f' }); } }); this.gl ||= this.halo(p.clone().add(new V3(0, 0, -1)), 2.5, '#ff9a3a', 0.35); this.gl.userData.a = own ? 0.38 : 0.2; }

  tick(dt) {
    this.chalk.u.uT.value = this.t; const calm = this.v.reduce; for (const q of this.puffs) { const k = (this.t * 0.22 + q.o) % 1; q.s.position.set(q.p.x + Math.sin(k * 5 + q.o * 9) * 0.22, q.p.y + k * q.h, q.p.z); q.s.scale.setScalar(0.5 + k * 1.2); q.s.material.opacity = calm ? 0.05 : 0.2 * Math.sin(Math.PI * Math.min(1, k * 1.2 + 0.05)) * (1 - k * 0.5); }
    if (!calm) for (const h of this.halos) h.material.opacity = h.userData.a * (1 + 0.1 * Math.sin(this.t * 2.6 + h.position.x)); for (const m of this.cards || []) if (!m.userData.gone && !calm) { m.position.y = m.userData.y + 0.07 * Math.sin(this.t * 2 + m.position.x); m.rotation.y = 0.12 + 0.12 * Math.sin(this.t * 1.3 + m.position.x); }
    if (this.held && !calm) this.held.g.rotation.y = 0.45 * Math.sin(this.t * 0.8);
    if (/^(end|won)$/.test(this.kind) && this.won && this.me) this.me.model.update?.(this.t, dt, { omega: calm ? 0.4 : 7, parts: {} });
  }
  /** Phòng đứng yên dưới bàn lắp: vẽ vài khung cho chắc rồi thôi. */
  frame(dt) { if (this.still && this.age > 8 && this.sig === innerWidth + 'x' + innerHeight) return; const s = innerWidth + 'x' + innerHeight; if (this.sig !== s) { this.sig = s; this.lay?.(); this.age = 0; if (this.lay) this.paint(); } this.age++; super.frame(dt); }
  close() { this.dead = true; for (const f of this.bits) dropFlat(f); this.bits.length = 0; super.close(); }
}
