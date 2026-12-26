// Giải 3 (thắng 2 hiệp): bảng đen treo món hay nhất, và bàn học đặt trước bảng. Luật ở run/forms.js, lời và nút ở ui/form3.js.
// Bảng nằm đúng trên tấm bảng của sân "dia" nên trong hiệp sau người chơi vẫn thấy tỉ số ở xa. Mọi nét phấn, vết mực, chữ khắc đều vẽ bằng mã.
import * as THREE from '../../vendor/three.module.min.js';
import { maker, rng } from './arena-chao.js';
import { Shot, canvasTex, flatMat, revealMat, flat, dropFlat, out3, inOut } from './formkit.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, EU = (x, y = 0, z = 0) => new Q4().setFromEuler(new THREE.Euler(x, y, z)), LOW = -1;
/** Chỗ của tấm bảng trong sân: khớp với propsGeometry của arena-dia.js. */
export const BOARD = { x: -9.2, z: -16.6, ry: 0.3, y: 4.7, dz: 0.35, tilt: -0.13 };
/** Cạnh dài nhất của món treo trên bảng. */
export const HANG = 2.75;
const BW = 9.44, BH = 5.94, PX = 200, DESK = { y: 1.55, z: 4.5, w: 14.4, d: 4.3 }, MX = -3.1, FX = 2.3, TZ = -0.75; // TZ: hai con quay đứng lùi vào, hàng món để dành nằm phía trước
const INK = { chalk: '#fff6d8', soft: '#e9eadf', slate: '#1d3a33', side: ['#8fd0ff', '#ff9d8f'] };
const cxOf = (i) => (BW * PX) * (i ? 0.75 : 0.25), NAIL = 392, midOf = (m) => NAIL + 34 + (m ? Math.max(...m.hull.map((q) => q[1])) : HANG / 2) * PX, /* mép trên của món nằm ngay dưới đinh */ F = (s) => `800 ${s}px 'Be Vietnam Pro',sans-serif`;
/** Nét phấn: ba lượt lệch nhau, hơi run. */
function chalk(g, R, path, w, col) { g.strokeStyle = col; g.lineCap = g.lineJoin = 'round'; for (let k = 0; k < 3; k++) { g.globalAlpha = 0.5; g.lineWidth = w * (0.55 + R() * 0.5); g.save(); g.translate((R() - 0.5) * w * 0.5, (R() - 0.5) * w * 0.5); g.beginPath(); path(g); g.stroke(); g.restore(); } g.globalAlpha = 1; }
/** Phấn bám không đều: xoá lấm tấm. */
function grit(g, R, w, h, n, col) { g.globalAlpha = 0.5; if (col) g.fillStyle = col; else g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) g.fillRect(R() * w, R() * h, 2 + R() * 4, 1 + R() * 3); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
const stroke = (g, x, y) => { g.moveTo(x + 12, y); g.lineTo(x - 10, y + 176); };

export class Board {
  /** v: máy trận đang dùng sân "dia". names: [mình, địch]. */
  constructor(v, names) {
    this.v = v; this.names = names; this.hung = [null, null]; this.over = []; const k = (this.k = v.lite ? 0.5 : 1); this.tx = canvasTex(BW * PX * k, BH * PX * k, v.lite);
    this.root = new THREE.Group(); this.root.position.set(BOARD.x, LOW, BOARD.z); this.root.rotation.y = BOARD.ry; this.face = new THREE.Group(); this.face.position.set(0, BOARD.y, BOARD.dz); this.face.rotation.x = BOARD.tilt; this.root.add(this.face); v.arena.group.add(this.root);
    this.plane = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), flatMat(v, this.tx.t)); this.plane.position.z = 0.125; this.face.add(this.plane); this.root.updateMatrixWorld(true);
  }
  at(px, py, z = 0) { return new V3((px / PX) - BW / 2, BH / 2 - py / PX, 0.125 + z); }
  /** Đinh treo của bên i, tâm món treo ở đó, trong khung mặt bảng. */
  pin(i, m) { return this.at(cxOf(i), midOf(m), 0.34); }
  /** Vẽ lại cả bảng: win = số hiệp mỗi bên đã thắng trước lúc này, rule = câu luật (hai lần đầu) hoặc ''. */
  paint({ win, rule = '', need = 2 }) {
    for (const m of this.over) { m.removeFromParent(); m.material.uniforms.t.value.dispose(); m.material.dispose(); m.geometry.dispose(); } this.over = []; const R = rng(5), { g, t } = this.tx, w = BW * PX, h = BH * PX; g.setTransform(this.k, 0, 0, this.k, 0, 0); g.globalAlpha = 1; g.fillStyle = INK.slate; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { g.globalAlpha = 0.035; g.strokeStyle = '#dfe8dc'; g.lineWidth = 30 + R() * 60; g.beginPath(); const x = R() * w, y = R() * h; g.moveTo(x, y); g.quadraticCurveTo(x + (R() - 0.5) * 500, y + (R() - 0.5) * 200, x + (R() - 0.5) * 800, y + (R() - 0.5) * 260); g.stroke(); } g.globalAlpha = 1; g.textBaseline = 'middle';
    chalk(g, R, (q) => { q.moveTo(w / 2, 175); q.lineTo(w / 2 + 5, h - 70); }, 11, INK.soft);
    if (rule) { g.textAlign = 'center'; let s = 104; g.font = F(s); while (g.measureText(rule).width > w - 130) g.font = F(--s); g.fillStyle = '#ffe9a8'; g.fillText(rule, w / 2, 92); }
    for (const i of [0, 1]) {
      const cx = cxOf(i), y = 178, slots = Math.max(need, win[i]), sx = cx + 372 - (slots - 1) * 104; g.textAlign = 'left'; let s = 124; g.font = F(s); const room = sx - 60 - (cx - 400); while (s > 60 && g.measureText(this.names[i]).width > room) g.font = F(--s); g.fillStyle = INK.side[i]; g.fillText(this.names[i], cx - 400, y + 90);
      for (let k = 0; k < slots; k++) { const x = sx + k * 104; if (win[i] > k) chalk(g, R, (q) => stroke(q, x, y), 46, INK.chalk); else { g.setLineDash([12, 24]); g.globalAlpha = 0.5; g.strokeStyle = INK.soft; g.lineWidth = 9; g.beginPath(); stroke(g, x, y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; } } (this.slot ||= [])[i] = { x: sx, y };
      g.fillStyle = '#c9ced2'; g.beginPath(); g.arc(cx, NAIL, 16, 0, 7); g.fill(); g.fillStyle = '#59616a'; g.beginPath(); g.arc(cx + 4, NAIL + 5, 8, 0, 7); g.fill();
      if (this.hung[i]) this.ring(g, R, this.hung[i].hull, cx, midOf(this.hung[i]));
    }
    grit(g, R, w, h, 5200, INK.slate); t.needsUpdate = true;
  }
  ring(g, R, hull, cx, cy) { chalk(g, R, (q) => { const P = hull.map(([x, y]) => { const l = Math.hypot(x, y) || 1; return [cx + (x + x / l * 0.17) * PX, cy - (y + y / l * 0.17) * PX]; }), n = P.length, M = (k) => [(P[k % n][0] + P[(k + 1) % n][0]) / 2, (P[k % n][1] + P[(k + 1) % n][1]) / 2]; q.moveTo(...M(0)); for (let k = 1; k <= n; k++) q.quadraticCurveTo(...P[k % n], ...M(k)); q.closePath(); /* bo tròn góc như tay người vẽ */ }, 14, INK.chalk); }
  /** Miếng phấn mới, hiện dần: trả mesh có material.uniforms.k. */
  _over(px, py, w, h, mode, draw) { const R = rng(9 + this.over.length), k = this.k, c = canvasTex(w * k, h * k, this.v.lite); c.g.scale(k, k); draw(c.g, R); grit(c.g, R, w, h, w * h / 420, null); const m = new THREE.Mesh(new THREE.PlaneGeometry(w / PX, h / PX), revealMat(this.v, c.t, mode)); m.position.copy(this.at(px, py, 0.012)); m.renderOrder = 2; this.face.add(m); this.over.push(m); return m; }
  /** Gạch thứ n của bên i vừa được thêm. */
  tally(i, n) { const { x, y } = this.slot[i]; return this._over(x + (n - 1) * 104, y + 88, 130, 240, 0, (g, R) => chalk(g, R, (q) => stroke(q, 65, 32), 46, INK.chalk)); }
  outline(i) { const s = (HANG + 0.9) * PX; return this._over(cxOf(i), midOf(this.hung[i]), s, s, 1, (g, R) => this.ring(g, R, this.hung[i].hull, s / 2, s / 2)); }
  /** Treo món đã tới nơi. */
  hang(i, m) { this.hung[i] = m; m.o.position.copy(this.pin(i, m)); m.o.quaternion.identity(); this.face.add(m.o); }
  dispose() { for (const m of this.hung) dropFlat(m); for (const m of this.over) { m.material.uniforms.t.value.dispose(); m.material.dispose(); m.geometry.dispose(); } this.plane.geometry.dispose(); this.plane.material.dispose(); this.tx.t.dispose(); this.root.removeFromParent(); }
}

/** Mặt bàn học: gỗ ép cũ, vết dao khắc tên, mực đổ, đường kẻ chia đôi hai bạn ngồi. spots: [[x, z, r]] bóng sát chân đồ đặt trên bàn. */
function deskTop(v, spots) {
  const S = v.lite ? 56 : 112, w = DESK.w, d = DESK.d, { c, g, t } = canvasTex(w * S, d * S, v.lite), R = rng(77), W = c.width, H = c.height, u = S / 100; g.fillStyle = '#a9875c'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) { g.globalAlpha = 0.05 + R() * 0.09; g.strokeStyle = R() < 0.55 ? '#5e4226' : '#d9bd8c'; g.lineWidth = (1 + R() * 5) * u; const y = R() * H; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y + (R() - 0.5) * 34 * u, W * 0.7, y + (R() - 0.5) * 34 * u, W, y + (R() - 0.5) * 20 * u); g.stroke(); } g.globalAlpha = 1;
  { const q = g.createRadialGradient(W * 0.5, H * 0.45, H * 0.2, W * 0.5, H * 0.5, W * 0.56); q.addColorStop(0, 'rgba(255,236,190,.16)'); q.addColorStop(1, 'rgba(58,36,16,.46)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
  g.lineCap = 'round'; for (let i = 0; i < 90; i++) { const x = R() * W, y = R() * H, a = (R() - 0.5) * 0.9 + (i % 5 ? 0 : 1.4), l = (14 + R() * R() * 170) * u; g.globalAlpha = 0.25 + R() * 0.35; g.strokeStyle = i % 3 ? '#5a3f22' : '#e6cf9f'; g.lineWidth = (0.8 + R() * 1.6) * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } g.globalAlpha = 1;
  // vạch chia đôi bằng bút bi, và vết mực
  g.strokeStyle = '#2f4f9a'; g.globalAlpha = 0.6; g.lineWidth = 3.5 * u; for (let k = 0; k < 2; k++) { g.beginPath(); g.moveTo(W * 0.485 + k * 3 * u, 0); g.lineTo(W * 0.478 + k * 5 * u, H); g.stroke(); } for (const [x, y, r, col] of [[0.58, 0.8, 30, '#27408f'], [0.125, 0.16, 20, '#27408f'], [0.93, 0.76, 24, '#6b2a6e']]) { g.fillStyle = col; g.globalAlpha = 0.62; g.beginPath(); for (let i = 0; i <= 26; i++) { const a = i / 26 * Math.PI * 2, q = r * u * (0.8 + 0.35 * R()); g[i ? 'lineTo' : 'moveTo'](x * W + Math.cos(a) * q * 1.3, y * H + Math.sin(a) * q); } g.fill(); for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(x * W + (R() - 0.5) * r * 5 * u, y * H + (R() - 0.5) * r * 3 * u, (1.5 + R() * 4) * u, 0, 7); g.fill(); } } g.globalAlpha = 1;
  // chữ khắc bằng mũi compa: rãnh tối, gờ sáng lệch một chút
  const carve = (s, x, y, a, z) => { g.save(); g.translate(x * W, y * H); g.rotate(a); g.font = F(z * u); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; for (const [o, col, l] of [[2.2, 'rgba(240,218,170,.75)', 4], [0, 'rgba(62,38,16,.88)', 4.5]]) { g.strokeStyle = col; g.lineWidth = l * u; g.strokeText(s, o * u, o * u); } g.restore(); };
  carve('T + L', 0.525, 0.24, -0.08, 62); carve('12A3', 0.9, 0.2, 0.1, 50); carve('HẠNH', 0.06, 0.8, -0.16, 46); carve('8 x 7 = 56', 0.565, 0.55, 0.05, 32);
  { g.save(); g.translate(W * 0.455, H * 0.7); g.rotate(0.15); g.strokeStyle = 'rgba(62,38,16,.85)'; g.lineWidth = 5 * u; g.beginPath(); g.moveTo(0, 26 * u); g.bezierCurveTo(-46 * u, -6 * u, -26 * u, -38 * u, 0, -14 * u); g.bezierCurveTo(26 * u, -38 * u, 46 * u, -6 * u, 0, 26 * u); g.stroke(); g.restore(); }
  for (let i = 0; i < 46; i++) { g.fillStyle = 'rgba(48,28,12,.75)'; g.beginPath(); g.arc(R() * W, R() * H, (1 + R() * 1.8) * u, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(70,44,20,.55)'; g.fillRect(0, H - 9 * u, W, 9 * u); g.fillStyle = 'rgba(250,228,180,.4)'; g.fillRect(0, H - 13 * u, W, 4 * u);
  for (const [x, z, r] of spots) { const X = (x / w + 0.5) * W, Y = (z / d + 0.5) * H, q = g.createRadialGradient(X, Y, 0, X, Y, r * S); q.addColorStop(0, 'rgba(18,9,4,.72)'); q.addColorStop(0.45, 'rgba(18,9,4,.42)'); q.addColorStop(1, 'rgba(18,9,4,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); } t.needsUpdate = true; return t;
}
/** Cảnh bàn học trước bảng: hai con quay đứng, món để dành bên trái, món của con thú bên phải. */
export class DeskShot extends Shot {
  constructor(v, board) { super(v); this.b = board; this.laid = []; this.spare = []; this.root = new THREE.Group(); this.root.position.copy(board.root.position); this.root.rotation.copy(board.root.rotation); this.root.updateMatrixWorld(true); }
  w(x, y, z) { return this.root.localToWorld(new V3(x, y, z)); }
  /** me, foe: spec của hiệp vừa xong (còn đủ món). lay: món của con thú bày ra bàn, null nếu món gắn trên mình nó. */
  async build(me, foe, spares) {
    const v = this.v, lay = foe.rival ? foe.ring : null, { add, at, box, done } = maker(v.lite), M = this.root.matrixWorld, P = (w, h, d, x, y, z, c) => add(box(w, h, d), c, 0, M.clone().multiply(at(x, y, z))); // khối gỗ dùng chung vật liệu với đồ vật của sân: không dịch thêm shader
    P(DESK.w, 0.2, DESK.d, 0, DESK.y - 0.11, DESK.z, '#8a6a42'); P(DESK.w - 0.5, 0.62, 0.14, 0, DESK.y - 0.5, DESK.z + DESK.d / 2 - 0.18, '#7a5a36'); for (const x of [-6.2, 0, 6.2]) for (const z of [-1.5, 1.5]) P(0.26, DESK.y, 0.26, x, DESK.y / 2, DESK.z + z, '#6b4d2e'); P(DESK.w - 0.8, 0.12, 2.4, 0, 0.62, DESK.z, '#7a5a36'); P(DESK.w - 1, 0.1, 0.1, 0, 0.34, DESK.z + 1.5, '#6b4d2e');
    const pm = v.arena.group.children.find((m) => m.name === 'props' && m.visible); this.desk = new THREE.Mesh(done(), pm.material); this.desk.frustumCulled = false; this.wood = new THREE.Group(); this.wood.visible = false; this.wood.add(this.desk); v.scene.add(this.wood);
    this.spots = [...spares.map((_, i) => this.spareAt(i, spares.length)), ...(lay || []).map((_, i) => this.layAt(i, lay.length))]; const tm = new THREE.Mesh(new THREE.PlaneGeometry(DESK.w, DESK.d).rotateX(-Math.PI / 2), flatMat(v, deskTop(v, [[MX, TZ, 1.75], [FX, TZ, 1.75], ...this.spots.map(([x, z]) => [x, z, 0.8])]))); tm.position.copy(this.root.localToWorld(new V3(0, DESK.y + 0.002, DESK.z))); tm.rotation.y = BOARD.ry; this.top0 = tm; this.wood.add(tm);
    this.S = [await this.top(me, 0, true), await this.top(foe, 1, !lay)]; this.laid = lay ? lay.map((x) => ({ x, m: this.lay(x, lay.length > 4 ? 1.12 : 1.3) })) : []; this.spare = spares.map((x) => ({ x, m: this.lay(x, 1.5) }));
    this.laid.forEach((q, i) => this.rest(q.m, this.layAt(i, lay.length))); this.spare.forEach((q, i) => { q.home = this.rest(q.m, this.spareAt(i, spares.length)); q.m.o.visible = false; }); this.foeK = lay ? 1.15 : 1.45;
  }
  /** Món để dành nằm một hàng ngay trước con quay của mình; món của con thú xếp hai hàng bên phải nó, phía trên nút. */
  spareAt(i, n) { return [MX + (i - (n - 1) / 2) * 1.62, 1.1]; }
  layAt(i, n) { const c = n > 4 ? 3 : 2; return [n < 3 ? 5.0 : 4.65 + (i % c) * 1.12 - (c > 2 ? 0.2 : 0), n < 3 ? -1.3 + i * 1.25 : -1.45 + Math.floor(i / c) * 1.2]; }
  lay(x, s) { const m = flat(this.v, x.id, x.tier || 0, s); m.o.visible = false; this.v.scene.add(m.o); m.k0 = m.o.scale.x; return m; }
  /** Nằm nghiêng trên bàn, mặt ngửa về phía máy quay. */
  rest(m, [x, z]) { const p = this.w(x, DESK.y + 0.3, DESK.z + z); m.o.position.copy(p); m.o.quaternion.copy(this.root.quaternion).multiply(EU(-0.98)); m.o.visible = true; return { p, q: m.o.quaternion.clone() }; }
  /** Bắt đầu quay cảnh. */
  open() {
    this.take(); this.wood.visible = true; for (const q of [...this.laid, ...this.spare]) q.m.o.visible = true; this.cam.near = 11; /* mép chảo nằm giữa máy quay và bàn: cắt bỏ */ this.put(this.S[0], this.w(MX, DESK.y, DESK.z + TZ), BOARD.ry + 5.35, 1.55); this.put(this.S[1], this.w(FX, DESK.y, DESK.z + TZ), BOARD.ry + 0.4, this.foeK);
    this.A = { p: this.w(0, 7.9, 18.3), at: this.w(0, 3.18, 0.6) }; this.B = { p: this.w(0, 7.6, 17.6), at: this.w(0, 3.2, 0.6) }; this.cam.fov = 34; this.cam.p.copy(this.A.p); this.cam.at.copy(this.A.at); this.aim(); this.reel.run(7, (k) => { this.cam.p.lerpVectors(this.A.p, this.B.p, k); this.cam.at.lerpVectors(this.A.at, this.B.at, k); }, out3);
  }
  /** Món đang đeo của bên i: nhóm khối của nó, hoặc món bày trên bàn nếu là con thú. */
  piece(i, cut) { if (i && this.laid.length) { const l = this.laid, q = l.find((q) => q.x.at === cut.at && q.x.id === cut.id) || l.find((q) => q.x.id === cut.id); return q && { laid: q, c: q.m.o.position.clone() }; } const r = [...this.S[i].model.parts.values()].find((q) => q.slot === 'ring' && q.at === cut.at && q.id === cut.id); if (!r) return null; r.group.updateWorldMatrix(true, true); return { rec: r, c: new THREE.Box3().setFromObject(r.group).getCenter(new V3()) }; }
  /** Món rời con quay, bay vòng cung lên đinh. */
  async fly(i, cut, src) {
    const v = this.v, m = flat(v, cut.id, cut.tier || 0, HANG), b = this.b, to = b.face.localToWorld(b.pin(i, m)), q1 = b.face.getWorldQuaternion(new Q4()), from = src.c, q0 = this.root.quaternion.clone().multiply(EU(-1.05, i ? -0.3 : 0.3)), mid = from.clone().lerp(to, 0.4).add(this.w(i ? 1.7 : -1.7, 2.6, 2.4).sub(this.w(0, 0, 0))), K = m.k, k0 = src.laid ? src.laid.m.k0 / K : 0.5;
    if (src.rec) src.rec.group.visible = false; else src.laid.m.o.visible = false; v.scene.add(m.o); const col = i ? '#ff9d8f' : '#ffd98a', rb = v.fx.ribbon?.({ color: col, width: 0.34, life: 0.35 }); v.fx.star?.(from, { size: 1.6, color: '#fff3c8', life: 0.12, rays: 10 });
    await this.reel.run(0.72, (t) => { m.o.position.copy(from).multiplyScalar((1 - t) ** 2).addScaledVector(mid, 2 * t * (1 - t)).addScaledVector(to, t * t); m.o.quaternion.slerpQuaternions(q0, q1, Math.min(1, t * 1.15)).multiply(EU(0, Math.sin(t * Math.PI) * 0.9, (1 - t) * 0.7)); m.o.scale.setScalar(K * (k0 + (1 - k0) * Math.min(1, t * 1.25))); rb?.push?.(m.o.position); }, inOut);
    rb?.end?.(); b.hang(i, m); v.fx.chips?.({ p: to, n: 7, kind: 'chip', color: ['#fff6d8', '#e9eadf'], speed: [1, 3.5], size: 0.07, life: 0.7 }); this.reel.run(0.3, (t) => { m.o.rotation.z = Math.sin(t * 9) * 0.09 * (1 - t); m.o.scale.setScalar(K * (1 + 0.1 * (1 - t))); }); return m;
  }
  /** Tới lượt chọn: món để dành nhún lên lần lượt. */
  offer() { return Promise.all(this.spare.map(async (q, i) => { await this.reel.wait(0.09 * i + 0.01); const y = q.home.p.y; await this.reel.run(0.34, (t) => { q.m.o.position.y = y + Math.sin(t * Math.PI) * 0.55; }); })); }
  /** Dời một món để dành theo con trỏ: p là điểm trong mặt đứng qua chỗ nằm của nó. */
  under(x, y, home) { const v = this.v, c = v.cam3, r = (this.ray ||= new THREE.Raycaster()); r.setFromCamera(new THREE.Vector2(x / v.w * 2 - 1, 1 - y / v.h * 2), c); const n = c.getWorldDirection(new V3()), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, home.clone().addScaledVector(n, -1.6)); return r.ray.intersectPlane(pl, new V3()) || home; }
  move(q, p, quat, s, d = 0.22) { const a = q.m.o.position.clone(), b = q.m.o.quaternion.clone(), z = q.m.o.scale.x, w = q.m.k0 * s; q.mv = (q.mv || 0) + 1; const id = q.mv; return this.reel.run(d, (t) => { if (q.mv !== id) return; q.m.o.position.lerpVectors(a, p, t); q.m.o.position.y += Math.sin(t * Math.PI) * 0.5; q.m.o.quaternion.slerpQuaternions(b, quat, t); q.m.o.scale.setScalar(z + (w - z) * t); }, out3); }
  /** Con quay của mình sau khi lắp hay gỡ: dựng con mới bên dưới rồi đổi chỗ trong một khung. */
  async swap(me) { const id = (this.sw = (this.sw || 0) + 1), s = await this.top(me, 0, true); if (id !== this.sw || !this.on) { this.free(s); return false; } this.free(this.S[0]); this.S[0] = s; this.put(s, this.w(MX, DESK.y, DESK.z + TZ), BOARD.ry + 5.35, 1.55); return true; }
  close() { this.sw = -1; for (const s of this.S || []) this.free(s); this.S = []; for (const q of [...this.laid, ...this.spare]) dropFlat(q.m); this.laid = []; this.spare = []; if (this.wood) { this.wood.removeFromParent(); this.desk.geometry.dispose(); this.top0.geometry.dispose(); this.top0.material.map.dispose(); this.top0.material.dispose(); this.wood = null; } this.leave(); }
}
