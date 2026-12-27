// Bàn thợ của ông từ: chỗ đứng sau bàn lắp (chọn món, sạp) và dưới khay quà. Mặt bàn, khăn, tờ báo cũ, vết keo, bóng đổ đều vẽ vào MỘT tấm ảnh; đồ trên bàn gộp MỘT lưới. Cả chỗ tốn hai lượt vẽ và một quầng đèn.
// Chữ trên báo là nét bịa, không đọc được. Mỗi chương chỉ đổi khăn và màu đèn (LOOK).
import * as THREE from '../../vendor/three.module.min.js';
import { canvasTex } from './formkit.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2, GY = -1, W = 32, H = 21, rng = (z) => () => (z = (z * 16807) % 2147483647) / 2147483647;
/** Khăn và đèn của từng chương. lamp: màu đèn; air: màu bóng tối; cloth: kiểu khăn. */
export const LOOK = { 1: { lamp: [1.0, 0.72, 0.42], air: [0.075, 0.085, 0.12], cloth: 'ran' }, 2: { lamp: [0.95, 0.8, 0.6], air: [0.105, 0.125, 0.155], cloth: 'hoa' }, 3: { lamp: [0.78, 0.92, 0.82], air: [0.085, 0.13, 0.115], cloth: 'soc' }, 4: { lamp: [1.0, 0.58, 0.3], air: [0.13, 0.07, 0.07], cloth: 'dieu' } };

// ───────── mặt bàn vẽ tay
function wood(g, R) {
  const cols = ['#6a4629', '#5d3d25', '#74502f', '#63422a', '#6f4a2b', '#583a24', '#6b482c'], h = 2.35; let i = 0;
  for (let y = -H / 2; y < H / 2; y += h, i++) {
    g.save(); g.beginPath(); g.rect(-W / 2, y, W, h); g.clip(); g.fillStyle = cols[i % 7]; g.fillRect(-W / 2, y, W, h); const kx = (R() - 0.5) * W * 0.8, ky = y + h * (0.3 + R() * 0.4), has = i % 3 === 1;
    for (let k = 0; k < 95; k++) { const y0 = y + R() * h, a = 0.05 + R() * 0.17, w = 0.008 + R() * R() * 0.07; g.strokeStyle = R() < 0.68 ? `rgba(28,15,7,${a})` : `rgba(214,168,112,${a * 0.75})`; g.lineWidth = w; g.beginPath(); for (let x = -W / 2; x <= W / 2; x += 0.8) { const dx = x - kx, q = has ? Math.exp(-dx * dx * 0.55) * Math.sign(y0 - ky || 1) * 0.42 * Math.exp(-Math.abs(y0 - ky) * 0.9) : 0; g[x === -W / 2 ? 'moveTo' : 'lineTo'](x, y0 + q + 0.045 * Math.sin(x * 0.55 + k) + 0.02 * Math.sin(x * 1.9 + k * 3)); } g.stroke(); }
    if (has) for (let k = 6; k > 0; k--) { g.fillStyle = `rgba(24,12,6,${0.16 + (6 - k) * 0.05})`; g.beginPath(); g.ellipse(kx, ky, 0.055 * k, 0.04 * k, 0.1, 0, TAU); g.fill(); }
    const e = g.createLinearGradient(0, y, 0, y + h); e.addColorStop(0, 'rgba(255,214,160,.13)'); e.addColorStop(0.05, 'rgba(0,0,0,0)'); e.addColorStop(0.93, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = e; g.fillRect(-W / 2, y, W, h); g.fillStyle = '#120a05'; g.fillRect(-W / 2, y + h - 0.045, W, 0.045); g.restore();
    for (const x of [-9.2 + R() * 2, 8 + R() * 3]) for (const q of [0.22, 0.78]) { g.fillStyle = 'rgba(14,9,6,.75)'; g.beginPath(); g.arc(x, y + h * q, 0.085, 0, TAU); g.fill(); g.fillStyle = 'rgba(150,140,128,.5)'; g.beginPath(); g.arc(x - 0.015, y + h * q - 0.015, 0.05, 0, TAU); g.fill(); }
  }
  g.lineCap = 'round'; for (let k = 0; k < 90; k++) { const x = (R() - 0.5) * W * 0.8, y = 0.5 + (R() - 0.3) * H * 0.5, a = (R() - 0.5) * 1.4, l = 0.15 + R() * R() * 1.5; g.strokeStyle = R() < 0.6 ? 'rgba(226,184,130,.16)' : 'rgba(15,8,4,.3)'; g.lineWidth = 0.012 + R() * 0.022; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
}
const spot = (g, x, y, rx, ry, a, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(6,3,2,${a})`); q.addColorStop(0.55, `rgba(6,3,2,${a * 0.62})`); q.addColorStop(1, 'rgba(6,3,2,0)'); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
const drop = (g, w, h, f) => { g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 16; g.shadowOffsetX = 5; g.shadowOffsetY = 7; f(); g.restore(); };
/** Khăn trải: nền êm cho con quay. (x, y) tâm, w, h, góc a. */
function cloth(g, R, kind, x, y, w, h, a) {
  g.save(); g.translate(x, y); g.rotate(a); const edge = () => { g.beginPath(); const n = 26, L = [[-w / 2, -h / 2, w / 2, -h / 2], [w / 2, -h / 2, w / 2, h / 2], [w / 2, h / 2, -w / 2, h / 2], [-w / 2, h / 2, -w / 2, -h / 2]]; let s = 1; L.forEach(([x0, y0, x1, y1], q) => { for (let i = 0; i < n; i++) { const k = i / n, o = 0.05 * Math.sin(k * 9 + q * 2) + 0.025 * Math.sin(k * 23 + q); const X = x0 + (x1 - x0) * k + (q % 2 ? o : 0), Y = y0 + (y1 - y0) * k + (q % 2 ? 0 : o); g[s ? 'moveTo' : 'lineTo'](X, Y); s = 0; } }); g.closePath(); };
  const base = { ran: '#2b2c31', hoa: '#4b686d', soc: '#4d6657', dieu: '#7a221b', sap: '#55160f' }[kind]; g.fillStyle = base; drop(g, w, h, () => { edge(); g.fill(); }); g.save(); edge(); g.clip();
  const bar = (p, t, v, c) => { g.fillStyle = c; if (v) g.fillRect(p, -h / 2 - 0.2, t, h + 0.4); else g.fillRect(-w / 2 - 0.2, p, w + 0.4, t); };
  if (kind === 'ran') { for (let p = -w / 2 + 0.2; p < w / 2; p += 0.62) bar(p, 0.3, 1, 'rgba(196,188,172,.23)'); for (let p = -h / 2 + 0.2; p < h / 2; p += 0.62) bar(p, 0.3, 0, 'rgba(196,188,172,.23)'); }
  else if (kind === 'sap') { for (let p = -w / 2, i = 0; p < w / 2; p += 0.9, i++) if (i % 2) bar(p, 0.9, 1, '#6a604a'); }
  else if (kind === 'soc') { for (let p = -w / 2 + 0.3; p < w / 2; p += 1.5) { bar(p, 0.42, 1, 'rgba(190,176,120,.26)'); bar(p + 0.6, 0.1, 1, 'rgba(210,120,80,.28)'); } }
  else if (kind === 'hoa') { for (let i = 0; i < 26; i++) { const X = ((i * 7) % 9 / 9 - 0.44) * w + (i % 2) * 0.4, Y = (Math.floor(i / 4) / 6.5 - 0.42) * h, s = 0.24 + R() * 0.1; for (let k = 0; k < 5; k++) { const q = k / 5 * TAU + i; g.fillStyle = k % 2 ? 'rgba(178,74,70,.42)' : 'rgba(196,96,84,.42)'; g.beginPath(); g.ellipse(X + Math.cos(q) * s * 0.6, Y + Math.sin(q) * s * 0.6, s * 0.62, s * 0.44, q, 0, TAU); g.fill(); } g.fillStyle = 'rgba(96,130,84,.45)'; for (const q of [0.5, 2.7]) { g.beginPath(); g.ellipse(X + Math.cos(q) * s * 1.7, Y + Math.sin(q) * s * 1.5, s * 0.5, s * 0.2, q, 0, TAU); g.fill(); } } }
  else { g.strokeStyle = 'rgba(214,160,64,.6)'; for (const [m, t] of [[0.35, 0.09], [0.55, 0.035]]) { g.lineWidth = t; g.strokeRect(-w / 2 + m, -h / 2 + m, w - 2 * m, h - 2 * m); } }
  for (let i = 0; i < 9; i++) { const X = (R() - 0.5) * w, Y = (R() - 0.5) * h, an = R() * TAU, l = 0.8 + R() * 2.2, dx = Math.cos(an) * l, dy = Math.sin(an) * l; for (const [o, c] of [[0, 'rgba(0,0,0,.05)'], [0.16, 'rgba(255,240,214,.022)']]) { g.strokeStyle = c; g.lineCap = 'round'; for (let t = 1; t < 6; t++) { g.lineWidth = 0.09 * t; g.beginPath(); g.moveTo(X - dx + o, Y - dy + o); g.quadraticCurveTo(X + dy * 0.18, Y - dx * 0.18, X + dx + o, Y + dy + o); g.stroke(); } } }
  g.restore(); if (kind === 'ran' || kind === 'soc') { g.strokeStyle = 'rgba(176,168,152,.5)'; g.lineWidth = 0.022; for (let p = -h / 2 + 0.06; p < h / 2; p += 0.11) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * w / 2, p); g.lineTo(s * (w / 2 + 0.28 + R() * 0.1), p + (R() - 0.5) * 0.12); g.stroke(); } } g.restore();
}
/** Tờ báo cũ gấp đôi. Mọi "chữ" là nét nguệch ngoạc. */
function paper(g, R, x, y, w, h, a, dark = 0) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#7d7259'; drop(g, w, h, () => { g.beginPath(); g.moveTo(-w / 2, -h / 2 + 0.05); g.lineTo(w / 2 - 0.1, -h / 2); g.lineTo(w / 2, h / 2 - 0.5); g.lineTo(w / 2 - 0.45, h / 2); g.lineTo(-w / 2 + 0.06, h / 2 - 0.04); g.closePath(); g.fill(); });
  const ink = (al) => `rgba(38,32,24,${al})`, line = (X, Y, L, t, al) => { g.fillStyle = ink(al); for (let q = X; q < X + L - 0.05;) { const l = Math.min(X + L - q, 0.06 + R() * 0.2); g.fillRect(q, Y + (R() - 0.5) * 0.012, l, t * (0.7 + R() * 0.5)); q += l + 0.045; } }, m = 0.22, cw = (w - m * 2 - 0.36) / 4;
  for (let q = -w / 2 + m + 0.3, i = 0; q < w / 2 - m - 0.75; i++) { const l = 0.12 + R() * 0.13; g.fillStyle = ink(0.5); if (i % 7 !== 6) { g.fillRect(q, -h / 2 + 0.3, 0.06, 0.34); if (R() < 0.75) g.fillRect(q, -h / 2 + (R() < 0.5 ? 0.3 : 0.57), l, 0.065); if (R() < 0.6) g.fillRect(q, -h / 2 + 0.44, l * 0.8, 0.055); if (R() < 0.45) g.fillRect(q + l - 0.05, -h / 2 + 0.3, 0.055, 0.34); } q += l + 0.09; } g.fillStyle = ink(0.5); g.fillRect(-w / 2 + m, -h / 2 + 0.76, w - 2 * m, 0.03);
  for (let c = 0; c < 4; c++) for (let Y = -h / 2 + 0.92; Y < h / 2 - 0.25; Y += 0.125) { if (c > 1 && Y < -h / 2 + 2.05 && c < 4) continue; line(-w / 2 + m + c * (cw + 0.12), Y, cw * (R() < 0.12 ? 0.55 : 1), 0.045, 0.42); }
  { const X = -w / 2 + m + 2 * (cw + 0.12), Y = -h / 2 + 0.92, P = 2 * cw + 0.12, Q = 1.05; g.fillStyle = ink(0.34); g.fillRect(X, Y, P, Q); g.fillStyle = 'rgba(150,138,108,.75)'; g.beginPath(); g.ellipse(X + P / 2, Y + Q * 0.4, 0.5, 0.17, -0.12, 0, TAU); g.fill(); g.beginPath(); g.moveTo(X + P / 2 - 0.44, Y + Q * 0.46); g.lineTo(X + P / 2 + 0.08, Y + Q * 0.93); g.lineTo(X + P / 2 + 0.46, Y + Q * 0.36); g.fill(); g.fillStyle = ink(0.5); for (let i = 0; i < 260; i++) g.fillRect(X + R() * P, Y + R() * Q, 0.022, 0.022); }
  const f = g.createLinearGradient(-0.35, 0, 0.35, 0); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(0.48, 'rgba(0,0,0,.24)'); f.addColorStop(0.53, 'rgba(255,244,214,.22)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(-0.35, -h / 2 + 0.03, 0.7, h - 0.08); g.strokeStyle = 'rgba(82,52,22,.4)'; g.lineWidth = 0.05; g.beginPath(); g.arc(w * 0.26, h * 0.22, 0.42, 0.4, 5.9); g.stroke(); if (dark) { g.fillStyle = `rgba(8,5,3,${dark})`; g.fillRect(-w / 2 - 0.02, -h / 2 - 0.02, w + 0.04, h + 0.04); } g.restore();
}

// ───────── đồ trên bàn, một lưới
class Pile {
  constructor() { this.p = []; this.n = []; this.c = []; this.o = []; this.i = []; }
  /** at: V3 đặt cả nhóm. */
  put(geo, col, at, { r = 1, e = 0, rot = 0, s = 1, tilt = [0, 0, 0], pos = [0, 0, 0] } = {}) {
    const m = new THREE.Matrix4().compose(at.p, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, at.ry || 0, 0)), new V3(1, 1, 1).multiplyScalar(at.k || 1)).multiply(new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt[0], tilt[1] + rot, tilt[2])), new V3(1, 1, 1).multiplyScalar(s)));
    geo.applyMatrix4(m); if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, q) => q)); const b = this.p.length / 3, C = new THREE.Color(col); for (const x of geo.attributes.position.array) this.p.push(x); for (const x of geo.attributes.normal.array) this.n.push(x); for (let q = 0; q < geo.attributes.position.count; q++) { this.c.push(C.r, C.g, C.b); this.o.push(r, e); } for (const q of geo.index.array) this.i.push(b + q); geo.dispose();
  }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aO', new THREE.Float32BufferAttribute(this.o, 2)); g.setIndex(this.i); return g; }
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n), lathe = (l, n = 32) => new THREE.LatheGeometry(l.map(([x, y]) => new THREE.Vector2(x, y)), n), tube = (l, r, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l.map((q) => new V3(...q))), n, r, 8);
/** Hòm gỗ đựng đồ chơi gãy: lò xo, xe mất bánh, nửa quả bóng, con ky gỗ, con quay mất mũi, bánh răng. */
function crate(P, at) {
  const w = 3.1, d = 2.3, h = 1.05, O = '#7a5530', D = '#5f4024'; P.put(box(w, 0.08, d), '#2a1a0e', at, { pos: [0, 0.04, 0] }); for (const s of [-1, 1]) for (const [y, c] of [[0.27, O], [0.8, D]]) { P.put(box(w + 0.1, 0.46, 0.09), c, at, { pos: [0, y, s * d / 2], tilt: [0, 0, 0.01 * s] }); P.put(box(0.09, 0.46, d), c, at, { pos: [s * w / 2, y, 0] }); } for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.put(box(0.2, h, 0.12), '#6b4827', at, { pos: [sx * (w / 2 - 0.12), h / 2, sz * (d / 2 + 0.05)] });
  P.put(new THREE.SphereGeometry(0.52, 24, 12, 0, TAU, 0, Math.PI / 2), '#b5392c', at, { pos: [-0.95, 0.62, -0.42], tilt: [0.5, 0, 0.9] }); P.put(new THREE.TorusGeometry(0.5, 0.045, 6, 24), '#d9c9a4', at, { pos: [-0.95, 0.62, -0.42], tilt: [2.07, 0, 0.9] });
  { const k = { ...at }; const c = { pos: [0.45, 0.78, 0.5], tilt: [0.1, 0.5, -0.25] }; P.put(box(1.25, 0.32, 0.6), '#3f6f8c', k, c); P.put(box(0.55, 0.3, 0.5), '#4d84a4', k, { pos: [0.4, 1.06, 0.53], tilt: c.tilt }); for (const [x, y, z] of [[0.05, 0.75, 0.98], [0.9, 0.55, 0.62]]) P.put(cyl(0.19, 0.19, 0.12, 18), '#241f1c', k, { pos: [x, y, z], tilt: [Math.PI / 2, 0, -0.5] }); }
  { const L = []; for (let i = 0; i <= 90; i++) { const t = i / 90; L.push([Math.cos(t * TAU * 6) * 0.23, t * 1.15, Math.sin(t * TAU * 6) * 0.23]); } P.put(tube(L, 0.032, 150), '#8f959b', at, { pos: [-0.15, 0.5, -0.65], tilt: [0.5, 0, -0.75], r: 0.5 }); }
  P.put(lathe([[0, 0], [0.2, 0.02], [0.27, 0.3], [0.2, 0.62], [0.12, 0.78], [0.17, 0.95], [0.1, 1.1], [0, 1.12]], 20), '#c9a13a', at, { pos: [-0.35, 0.92, 0.55], tilt: [0.3, 0.4, 1.3] }); P.put(new THREE.TorusGeometry(0.135, 0.03, 6, 20), '#8a2f22', at, { pos: [-1.02, 1.14, 0.72], tilt: [0.2, 1.3, 0] });
  P.put(lathe([[0, 0.3], [0.1, 0.3], [0.13, 0.12], [0.55, 0.1], [0.58, -0.05], [0.3, -0.22], [0.12, -0.34], [0, -0.34]]), '#a7762f', at, { pos: [1.0, 0.95, -0.5], tilt: [0.7, 0, -0.6], r: 0.8 }); P.put(new THREE.TorusGeometry(0.57, 0.035, 6, 28), '#7f2a20', at, { pos: [1.0, 0.96, -0.5], tilt: [0.7 + Math.PI / 2, 0.6, 0] });
  { const s = new THREE.Shape(); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, r = i % 4 < 2 ? 0.36 : 0.28; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const q = new THREE.Path(); q.absarc(0, 0, 0.09, 0, TAU); s.holes.push(q); P.put(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false }), '#9a7b3c', at, { pos: [0.35, 0.92, -0.35], tilt: [-1.1, 0.4, 0], r: 0.6 }); }
}
/** Hũ keo thiếc, keo chảy bên mép, chổi cắm trong hũ. */
function glue(P, at) {
  P.put(lathe([[0, 0], [0.5, 0], [0.52, 0.06], [0.5, 0.12], [0.5, 0.86], [0.53, 0.9], [0.53, 0.97], [0.46, 0.97], [0.45, 0.7], [0, 0.7]]), '#77756c', at, { r: 0.6 }); P.put(cyl(0.506, 0.506, 0.44), '#8a3a26', at, { pos: [0, 0.46, 0] }); P.put(cyl(0.452, 0.452, 0.02), '#c9a45a', at, { pos: [0, 0.74, 0], r: 0.35 });
  for (const [a, l] of [[0.4, 0.5], [0.75, 0.28], [2.3, 0.36]]) { P.put(new THREE.CapsuleGeometry(0.055, l, 4, 8), '#d3b068', at, { pos: [Math.cos(a) * 0.52, 0.93 - l / 2, Math.sin(a) * 0.52], r: 0.4 }); }
  P.put(cyl(0.055, 0.075, 1.7, 12), '#a4713a', at, { pos: [0.5, 1.5, -0.32], tilt: [-0.35, 0, -0.6] }); P.put(cyl(0.1, 0.09, 0.26, 12), '#8d8f92', at, { pos: [0.1, 0.93, -0.06], tilt: [-0.35, 0, -0.6], r: 0.5 });
}
/** Đèn bàn: chao men xanh, cần thép vươn từ mép trên. at.p là tâm miệng chao. */
function lamp(P, at, q = 1, k = 1) {
  const tl = -1.3; /* k: độ sáng lòng chao; ở bàn lắp đèn không được sáng hơn con quay */
  P.put(lathe([[1.02, 0], [0.98, 0.1], [0.62, 0.62], [0.34, 0.82], [0.3, 1.12], [0, 1.16]], 40), '#2f6b50', at, { tilt: [tl, 0, 0.12], r: 0.8, e: 0.14 }); P.put(lathe([[0.99, 0.02], [0.6, 0.58], [0, 0.6]], 40), '#f6e3b8', at, { tilt: [tl, 0, 0.12], e: 0.55 * k }); P.put(new THREE.TorusGeometry(1.01, 0.035, 8, 48), '#e9dcc0', at, { tilt: [tl + Math.PI / 2, -0.12, 0], e: 0.2 }); P.put(new THREE.SphereGeometry(0.27, 18, 12), '#fff0c4', at, { pos: [0, 0.03, -0.12], e: 1.9 * k });
  P.put(tube([[-0.13, 0.29, -1.05], [0.1 * q, 0.75, -1.7], [0.6 * q, 0.9, -2.8], [1.2 * q, 0.6, -4.6]], 0.06), '#4b4d50', at, { r: 0.5 });
}
/** Kính lão của ông: gọng đồi mồi, một càng quấn băng keo. */
function glasses(P, at, dark = 0) {
  const G = dark ? '#33200f' : '#5b3417', y = 0.42; for (const s of [-1, 1]) { P.put(new THREE.TorusGeometry(0.4, 0.05, 8, 36), G, at, { pos: [s * 0.5, y, 0], tilt: [-0.35, 0, 0], r: 0.6 }); P.put(tube([[s * 0.9, y + 0.06, 0], [s * 0.95, y + 0.02, -0.12], [s * 0.9, 0.1, -1.0], [s * 0.78, 0.05, -1.25]], 0.035), G, at, { r: 0.6 }); }
  P.put(tube([[-0.13, y + 0.06, 0], [0, y + 0.13, 0.03], [0.13, y + 0.06, 0]], 0.04, 10), G, at, { r: 0.6 }); P.put(cyl(0.07, 0.07, 0.22, 10), '#d8cfae', at, { pos: [0.945, y - 0.03, -0.25], tilt: [1.2, 0, 0] });
}
/** Cốc trà thuỷ tinh thấp, trà còn nửa cốc. */
function tea(P, at) {
  P.put(lathe([[0, 0.03], [0.33, 0.03], [0.4, 0.62], [0, 0.62]]), '#8a4a12', at, { e: 0.1, r: 0.4 }); P.put(cyl(0.4, 0.4, 0.015, 32), '#b8691e', at, { pos: [0, 0.63, 0], r: 0.25, e: 0.08 }); P.put(new THREE.TorusGeometry(0.46, 0.022, 8, 36), '#cfd8d8', at, { pos: [0, 1.02, 0], tilt: [Math.PI / 2, 0, 0], r: 0.3 }); for (const [a, w, y] of [[2.0, 0.05, 0.5], [2.25, 0.02, 0.5], [0.7, 0.03, 0.55]]) P.put(box(w, 0.8, 0.012), '#c4cfcf', at, { pos: [Math.cos(a) * 0.43, y, Math.sin(a) * 0.43], tilt: [Math.sin(a) * 0.1, Math.PI / 2 - a, 0], r: 0.4, e: 0.05 }); P.put(lathe([[0, 0], [0.78, 0.02], [0.92, 0.12], [0.88, 0.13], [0.7, 0.05], [0, 0.05]]), '#c9c2ae', at, { r: 0.7 });
}
/** Mũ nồi dạ cũ. */
function cap(P, at) {
  P.put(lathe([[0, 0.62], [0.35, 0.61], [0.85, 0.52], [1.2, 0.36], [1.28, 0.22], [1.15, 0.1], [0.85, 0.05]], 44), '#8a97a3', at, { tilt: [0.05, 0, 0.1], e: 0.07 }); P.put(new THREE.TorusGeometry(0.86, 0.06, 8, 40), '#3a332f', at, { pos: [0, 0.05, 0], tilt: [Math.PI / 2, 0, 0] }); P.put(cyl(0.035, 0.045, 0.2, 8), '#66727d', at, { pos: [-0.05, 0.7, 0], tilt: [0.2, 0, 0.3] });
}
/** Đồ nhỏ thợ nào cũng vứt trên bàn: tua vít, bút chì, vài con ốc. */
function bits(P, A, B, y) {
  P.put(cyl(0.13, 0.16, 0.8, 10), '#a33a22', { p: A, ry: 0.5 }, { pos: [0, 0.15, 0], tilt: [0, 0, Math.PI / 2], r: 0.7 }); P.put(cyl(0.045, 0.045, 1.2, 8), '#a9adb2', { p: A, ry: 0.5 }, { pos: [0.98, 0.15, 0], tilt: [0, 0, Math.PI / 2], r: 0.45 }); P.put(cyl(0.065, 0.065, 1.7, 6), '#b98a2a', { p: B, ry: -0.35 }, { pos: [0, 0.07, 0], tilt: [0, 0, Math.PI / 2] }); P.put(new THREE.ConeGeometry(0.065, 0.2, 6), '#d9bd8e', { p: B, ry: -0.35 }, { pos: [-0.95, 0.07, 0], tilt: [0, 0, Math.PI / 2] });
  for (const [x, z, r] of [[1.5, 0.7, 0.1], [1.85, 0.45, 0.08], [1.7, 1.0, 0.09]]) { P.put(cyl(r, r, 0.07, 6), '#9b9da0', { p: new V3(A.x + x, y, A.z + z) }, { pos: [0, 0.04, 0], r: 0.5 }); }
}

const LIGHT = `uniform vec3 uLamp, uAir, uPool, uPos; uniform float uDark;
 vec3 shine(vec3 P, vec3 n, float up){ vec2 e=(P.xz-uPool.xy)/uPool.z; float pool=exp(-dot(e,e)); vec3 l=uPos-P; float d=length(l); l/=d; float df=mix(max(dot(n,l)*.8+.2,0.),max(l.y,0.),up); return uAir*(.65+.35*n.y)+uLamp*(pool*df*1.35+.42*df/(1.+d*d*.09)); }`, END = (v) => `c*=uDark; gl_FragColor=vec4(${v.lite ? 'sqrt(c*2.1/(1.+.8*c))' : 'c'},1.);${v.lite ? '' : '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'}`;

export const chapterOf = (v) => ({ chao: 1, mam: 2, dia: 3, bat: 4 })[v.arena?.theme] || 1;
/** Chỗ bàn thợ. o: { ch, stage: cảnh mượn (máy quay của nó quyết định chỗ đặt đồ), kind: 'pick' | 'shop' | 'gift' }. lie: chỗ con quay nằm cạnh khay quà. lay() vẽ lại khi màn đổi cỡ, cùng cỡ thì thôi (30 tới 70 ms). */
export class BenchPlace {
  constructor(v, { ch = 1, stage, kind }) {
    this.v = v; this.kind = kind; this.st = stage; const L = (this.look = LOOK[ch] || LOOK[1]), S = v.lite ? 1024 : 2048; this.S = S / W; const { c, g, t } = canvasTex(S, Math.round(S * H / W), v.lite); this.c = c; this.cx = g; this.tex = t; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    this.u = { uLamp: { value: new V3(...L.lamp) }, uAir: { value: new V3(...L.air) }, uPool: { value: new V3(0, 0, 6) }, uPos: { value: new V3(0, 5, -3) }, uDark: { value: 1 }, uSoft: { value: kind === 'gift' ? 1.1 : 0 }, t: { value: t } }; this.g = new THREE.Group();
    const top = (this.top = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ toneMapped: !v.lite, uniforms: this.u, vertexShader: 'varying vec3 P; varying vec2 q; void main(){ vec4 p=modelMatrix*vec4(position,1.); P=p.xyz; q=uv; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `varying vec3 P; varying vec2 q; uniform sampler2D t; uniform float uSoft; ${LIGHT} void main(){ vec3 c=texture2D(t,q,uSoft).rgb*shine(P,vec3(0.,1.,0.),1.); ${END(v)} }` }))); top.position.y = GY; top.frustumCulled = false; this.g.add(top);
    this.mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: !v.lite, uniforms: this.u, vertexShader: 'attribute vec3 aC; attribute vec2 aO; varying vec3 N, P, C; varying vec2 O; void main(){ vec4 p=modelMatrix*vec4(position,1.); P=p.xyz; N=normal; C=aC; O=aO; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: `varying vec3 N, P, C; varying vec2 O; ${LIGHT} void main(){ vec3 n=normalize(N), V=normalize(cameraPosition-P); if(dot(n,V)<0.) n=-n; vec3 H=normalize(normalize(uPos-P)+V); float g=1.-O.x, s=pow(max(dot(n,H),0.),6.+g*70.)*g*1.1, low=smoothstep(-1.05,.1,P.y)*.55+.45; vec3 c=C*shine(P,n,0.)*low*.95+uLamp*s*low+C*O.y; ${END(v)} }` });
    this.lay();
  }
  /** Cất cả sân và hạt của trận: chỉ còn bàn. */
  wear(set, A) { for (const m of A.group.children) if (!m.isLight) set(m, 'visible', false); set(this.v.fx.root, 'visible', false); }
  /** Điểm ảnh (phần của màn) chiếu xuống mặt bàn. */
  at(u, w, h = GY) { const s = this.st, c = this.v.cam3; s.aim(); c.updateMatrixWorld(); const p = new V3(u * 2 - 1, 1 - w * 2, 0.5).unproject(c).sub(c.position).normalize(); return p.multiplyScalar((h - c.position.y) / p.y).add(c.position); }
  glow(p) { if (!this.hl) { const { g, t } = canvasTex(64, 64), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); this.ht = t; this.hl = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: '#ffb765', blending: THREE.AdditiveBlending, transparent: true, opacity: 0.22, depthWrite: false, depthTest: false, toneMapped: false })); this.hl.scale.setScalar(5); this.g.add(this.hl); } this.hl.position.copy(p); }
  lay() {
    const sz = innerWidth + 'x' + innerHeight; if (this.sz === sz) return; this.sz = sz;
    const { cx: g, S } = this, A = (u, w, h) => this.at(u, w, h), R = rng(41), K = this.kind, P = new Pile(), pt = (u, w) => { const p = A(u, w); return [p.x, p.z]; }; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.c.width, this.c.height); g.setTransform(S, 0, 0, S, this.c.width / 2, this.c.height / 2); wood(g, R);
    const wide = (a, b, w) => pt(b, w)[0] - pt(a, w)[0], tall = (u, a, b) => pt(u, b)[1] - pt(u, a)[1], V = (u, w, y = 0) => { const p = A(u, w).clone(); p.y = GY + y; return p; }, up = (u, w, y) => A(u, w, GY + y).clone();
    if (K === 'gift') {
      const [tx, tz] = [-0.5, -0.35], lie = (this.lie = V(0.845, 0.66)), lm = up(0.115, 0.21, 2.0); cloth(g, R, this.look.cloth, tx - 0.2, tz + 0.5, 11.4, 5.6, 0.05); const n = pt(0.79, 0.3); paper(g, R, n[0], n[1], 5.0, 3.6, 0.2);
      spot(g, tx + 0.35, tz + 0.75, 5.3, 2.7, 0.95); spot(g, lie.x + 0.2, lie.z + 0.25, 2.1, 1.6, 0.85);
      P.put(box(3.4, 0.42, 0.7), '#5a3b22', { p: new V3(tx, GY + 0.21, tz - 1.25), ry: 0.06 }); const cr = V(0.1, 0.6), gs = V(0.76, 0.25), te = V(0.92, 0.38), cp = V(0.27, 0.135); spot(g, cr.x + 0.45, cr.z + 0.35, 2.5, 2.0, 0.8); crate(P, { p: cr, ry: 0.4, k: 0.86 }); spot(g, gs.x + 0.1, gs.z + 0.1, 1.2, 0.5, 0.4); glasses(P, { p: gs, ry: -0.25 }); spot(g, te.x + 0.35, te.z + 0.25, 0.9, 0.7, 0.8); tea(P, { p: te }); spot(g, cp.x + 0.3, cp.z + 0.3, 1.9, 1.3, 0.8); cap(P, { p: cp, ry: 0.5 });
      lamp(P, { p: lm }, -1); this.u.uPool.value.set(tx, tz + 0.4, 5.6); this.u.uPos.value.set(lm.x + 1.2, lm.y + 1.4, lm.z + 2); this.glow(lm); this.u.uDark.value = 1.25;
    }
    else {
      const T = K === 'shop' ? [0.255, 0.53] : [0.335, 0.47], [tx, tz] = pt(...T), cw = wide(T[0] - 0.185, T[0] + 0.185, T[1]) + (K === 'shop' ? -0.6 : 0), chh = tall(T[0], 0.14, 0.86);
      cloth(g, R, this.look.cloth, tx + 0.15, tz + 0.05, cw, chh, -0.045); if (K === 'shop') cloth(g, R, 'sap', ...pt(0.715, 0.36), wide(0.47, 0.96, 0.36), tall(0.7, 0.13, 0.64), 0.02);
      const n = pt(K === 'shop' ? 0.6 : 0.66, 0.8); paper(g, R, n[0], n[1], 5.2, 3.7, K === 'shop' ? -0.1 : -0.17, 0.36); /* đứng sau dòng tả món: tối đi một phần ba */
      const cr = V(0.085, 0.72), gl = V(K === 'shop' ? 0.515 : 0.565, K === 'shop' ? 0.76 : 0.72), lm = up(K === 'shop' ? 0.43 : 0.565, 0.1, 2.1);
      spot(g, cr.x + 0.45, cr.z + 0.35, 2.5, 2.0, 0.85); crate(P, { p: cr, ry: 0.32 }); spot(g, gl.x + 0.3, gl.z + 0.22, 1.05, 0.85, 0.8); glue(P, { p: gl, ry: K === 'shop' ? 2.2 : 0.3 }); lamp(P, { p: lm }, 1, 0.42);
      const a = V(0.225, 0.13), b = V(0.4, 0.1); for (const q of [a, b]) spot(g, q.x + 0.25, q.z + 0.12, 1.3, 0.3, 0.5, q === a ? -0.5 : 0.35); bits(P, a, b, GY); spot(g, tx + 0.35, tz + 0.5, 3.3, 2.7, 0.7);
      this.u.uPool.value.set(tx + (K === 'shop' ? 3.4 : 2.2), tz - 0.2, 6.2); this.u.uPos.value.set(lm.x, lm.y - 0.2, lm.z + 0.6); this.glow(lm); const gs = V(K === 'shop' ? 0.655 : 0.7, K === 'shop' ? 0.8 : 0.78); glasses(P, { p: gs, ry: 0.2 }, 1);
    }
    this.tex.needsUpdate = true; if (this.things) { this.things.geometry.dispose(); this.g.remove(this.things); this.things = null; } if (P.i.length) { this.things = new THREE.Mesh(P.geometry(), this.mat); this.things.frustumCulled = false; this.g.add(this.things); }
  }
  dispose() { this.tex.dispose(); this.ht?.dispose(); this.mat.dispose(); }
}
