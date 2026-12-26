// Sân "chảo": chảo nhôm tiện vòng có hai quai đặt trên đường nhựa cạnh ao làng, nắng chiều lọt qua tán lá (giải 1).
// Chỉ là lớp áo của Arena: cùng mặt sàn bowlY, cùng ba cửa, cùng bộ uniform, nên mô phỏng và mọi hiệu ứng không biết gì về nó.
// arena.js gọi wearChao(arena, renderer, K); arena-lite.js gọi liteChao(arena, K, sceneGeometry). Tệp này không nhập arena.js để khỏi vòng nhập.
import * as THREE from '../../vendor/three.module.min.js';
import { mergeGeometries } from '../../vendor/BufferGeometryUtils.js';
import { bowlY, POCKETS } from '../sim/physics.js';
import { makeEnv } from './kit.js';
import { W, noiseTexture } from './fx.js';

const TAU = Math.PI * 2, F = (n) => n.toFixed(4), V3 = THREE.Vector3, OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const MAPR = 1.28, GROUND = 24, FAR = 36, LOW = -1.0; // bán kính bản đồ lòng chảo (sim), nửa cạnh bản đồ mặt đường, chân trời, mặt đường (= TABLE_Y)
const EARS = [0.93, 0.93 - Math.PI]; // hai quai nằm chéo, lọt giữa các cửa
export const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const mixN = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
export const mip = (t, repeat, aniso) => { if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; };
export const tex = (c, { srgb = true, repeat = false, aniso = 4 } = {}) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return mip(t, repeat, aniso); };

/** Ảnh sinh một lần rồi giữ: dispose chỉ trả bộ nhớ card, dựng lại sân thì nạp lại chứ không sinh lại. */
const KEEP = new Map(); export const keep = (f, n) => { const k = f.name + (n || ''); if (!KEEP.has(k)) KEEP.set(k, n ? f(n) : f()); const t = KEEP.get(k); t.needsUpdate = true; return t; };

/** Máy quay mở màn 1,6 giây: từ toàn cảnh (ao, vịt, dép) liệng xuống khung đứng chờ. at(t, wait, out): t giây; wait là tư thế máy đích { lx, ly, lz, yaw, pitch, dist, fov } (this.g của BattleView cộng fov);
 *  trả out cùng dạng. Hết dur thì out trùng khít wait nên nối vào máy quay thường không giật. Lấy qua view.arena.T.intro. */
export function swoop(from, dur, side = 1) {
  return { dur, from, at(t, wait, out = {}) { const k = Math.min(1, Math.max(0, t / dur)), e = k * k * k * (k * (k * 6 - 15) + 10), f = 1 - (1 - e) ** 1.7; for (const c of ['lx', 'ly', 'lz', 'fov']) out[c] = mixN(from[c], wait[c], c === 'fov' ? e : f); out.dist = Math.exp(mixN(Math.log(from.dist), Math.log(wait.dist), e)); out.pitch = mixN(from.pitch, wait.pitch, e) - 0.10 * Math.sin(Math.PI * e); out.yaw = mixN(from.yaw, wait.yaw, f) + side * 0.22 * Math.sin(Math.PI * e) * (1 - e); out.roll = side * 0.05 * Math.sin(Math.PI * k) * (1 - k); return out; } };
}
/** rest: gợi ý cho máy quay thường của sân này, nhân vào dist và cộng vào pitch, để mép và một quai còn trong khung. */
export const CHAO = { intro: swoop({ lx: 0, ly: 0, lz: -2, yaw: 0.1, pitch: 0.785, dist: 33.9, fov: 46 }, 1.6), rest: { wait: { dist: 1.16, pitch: 0.03 }, fight: { dist: 1.2, pitch: 0.05 } },  shade: '#4b5054', body: '#6d7478', lit: '#aeb6ba', edge: '#e8eef0', key: '#ffe0ae', rim: '#cfe2d8', table: '#4a4844', line: '#e9e6dc', rail: '#c9cdd0', led: '#ffe9c0', bg: ['#6f8a4c', '#2e3d22', '#ffe9b0', '#9cc46a'], dusk: [1.32, 1, 1.1], wear: wearChao, lite: liteChao };

// ───────── ảnh sinh bằng mã
/** Mặt nhôm đã dùng lâu. R,G pháp tuyến (móp, vết búa, hoa dập, xước), B 0,5 là trơn, thấp hơn là vết xám, cao hơn là nốt trầy sáng, A mật độ xước. big: chỗ móp [x, y, r, sâu]; hammer: gõ búa; relief(g): vẽ trắng lên nền đen trong hệ sim, chỗ trắng nổi lên. */
export function metalMap(n, { seed = 41, hammer, big = [], relief, rise = 3 }) {
  const R = rng(seed), S = n / 2, u = S / MAPR, H = new Float32Array(n * n), N = noiseTexture().image, nw = N.width, at = (x, y) => N.data[((y | 0) % nw * nw + (x | 0) % nw) * 4] / 255;
  // vết búa gõ: chấm lõm nông xếp vòng, và vài chỗ móp lớn nơi con quay hay đánh
  const dent = (cx, cy, r, d) => { const x0 = Math.max(0, cx - r | 0), x1 = Math.min(n - 1, cx + r | 0), y0 = Math.max(0, cy - r | 0), y1 = Math.min(n - 1, cy + r | 0); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const q = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r); if (q < 1) H[y * n + x] -= d * (1 - q) * (1 - q); } };
  if (hammer) for (let r = 0.1; r < 1.24; r += 0.066) { const m = Math.round(r * TAU / 0.074), o = R() * TAU; for (let i = 0; i < m; i++) { const a = o + (i + (R() - 0.5) * 0.5) / m * TAU, q = r + (R() - 0.5) * 0.03; dent(S + Math.cos(a) * q * u, S + Math.sin(a) * q * u, (0.036 + R() * 0.022) * u, (0.5 + R() * 0.8) * n / 1024); } }
  for (const [x, y, r, d] of big) dent(S + x * u, S + y * u, r * u, d * n / 1024);
  // xước: cung theo vòng tiện, vệt mũi con quay chạy
  const layer = () => { const [c, q] = canvas(n); q.fillStyle = '#000'; q.fillRect(0, 0, n, n); q.translate(S, S); q.scale(u, u); q.lineCap = 'round'; return [c, q]; };
  if (relief) { const [ec, e] = layer(); e.fillStyle = e.strokeStyle = '#fff'; relief(e); const [, f] = canvas(n); f.filter = `blur(${n / 700}px)`; f.drawImage(ec, 0, 0); const E = f.getImageData(0, 0, n, n).data; for (let i = 0; i < H.length; i++) H[i] += E[i * 4] / 255 * rise * n / 1024; }
  const [, z] = layer(); for (let i = 0; i < 620; i++) { const r = 0.03 + Math.sqrt(R()) * 1.2, a = R() * TAU, l = 0.05 + R() * R() * 1.5; z.strokeStyle = `rgba(255,255,255,${0.08 + R() * 0.34})`; z.lineWidth = 0.0011 + R() * 0.0018; z.beginPath(); z.arc((R() - 0.5) * 0.03, (R() - 0.5) * 0.03, r, a, a + l); z.stroke(); }
  for (let i = 0; i < 150; i++) { const a = R() * TAU, r = Math.sqrt(R()), x = Math.cos(a) * r, y = Math.sin(a) * r, b = a + 1.57 + (R() - 0.5) * 2.4, l = 0.03 + R() * 0.24, k = (R() - 0.5) * 0.12; z.strokeStyle = `rgba(255,255,255,${0.2 + R() * 0.45})`; z.lineWidth = 0.0014 + R() * 0.002; z.beginPath(); z.moveTo(x, y); z.quadraticCurveTo(x + Math.cos(b) * l * 0.5 + k, y + Math.sin(b) * l * 0.5 - k, x + Math.cos(b) * l, y + Math.sin(b) * l); z.stroke(); }
  const Z = z.getImageData(0, 0, n, n).data;
  // vết xám: chỗ con quay cọ nhiều nhất là đáy chảo, đường chạy sát thành và ba cửa
  const [gc, g] = layer(); g.lineCap = 'butt'; for (let i = 0; i < 420; i++) { const ring = i % 5 === 0, r = ring ? 0.925 + (R() - 0.5) * 0.035 : 0.03 + R() * R() * 0.42, a = R() * TAU, l = 0.15 + R() * 1.4; g.strokeStyle = `rgba(255,255,255,${0.03 + R() * 0.1})`; g.lineWidth = 0.004 + R() * 0.016; g.beginPath(); g.arc((R() - 0.5) * 0.1, (R() - 0.5) * 0.1, r, a, a + l); g.stroke(); }
  for (const p of POCKETS) for (let i = 0; i < 46; i++) { const a = p.a + (R() - 0.5) * p.hw * 1.7, r = 0.99 + R() * 0.1, l = 0.05 + R() * 0.16; g.strokeStyle = `rgba(255,255,255,${0.04 + R() * 0.09})`; g.lineWidth = 0.003 + R() * 0.008; g.beginPath(); g.moveTo(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(Math.cos(a + (R() - 0.5) * 0.08) * (r + l), Math.sin(a + (R() - 0.5) * 0.08) * (r + l)); g.stroke(); }
  for (let i = 0; i < 260; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 1.22; g.fillStyle = `rgba(255,255,255,${0.2 + R() * 0.5})`; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 0.0014 + R() * R() * 0.005, 0, TAU); g.fill(); }
  const [, b] = canvas(n); b.filter = `blur(${n / 900}px)`; b.drawImage(gc, 0, 0); const G = b.getImageData(0, 0, n, n).data;
  const [, k] = layer(); for (let i = 0; i < 84; i++) { const a = R() * TAU, r = Math.sqrt(R()) * 1.15, x = Math.cos(a) * r, y = Math.sin(a) * r, q = R() * TAU, l = 0.003 + R() * R() * 0.03; k.strokeStyle = `rgba(255,255,255,${0.2 + R() * 0.6})`; k.lineWidth = 0.001 + R() * 0.0014; k.beginPath(); k.moveTo(x, y); k.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); k.stroke(); } const X = k.getImageData(0, 0, n, n).data;
  const d = new Uint8Array(n * n * 4), h = (i) => H[i] - Z[i * 4] / 255 * 0.5, by = (v) => Math.max(0, Math.min(255, 127.5 + v * 127)), sc = 1.15 * n / 1024;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, x0 = Math.max(0, x - 1), x1 = Math.min(n - 1, x + 1), y0 = Math.max(0, y - 1), y1 = Math.min(n - 1, y + 1), o = i * 4, cloud = at(x * nw / n * 0.7, y * nw / n * 0.7); d[o] = by((h(y * n + x0) - h(y * n + x1)) / sc); d[o + 1] = by((h(y0 * n + x) - h(y1 * n + x)) / sc); d[o + 2] = Math.max(0, Math.min(255, 127 - G[o] * 0.42 * (0.6 + 0.8 * cloud) + X[o] * 0.5)); d[o + 3] = Z[o]; }
  return mip(new THREE.DataTexture(d, n, n, THREE.RGBAFormat), false, 8);
}
function wokMap(n) { return metalMap(n, { hammer: 1, big: [[0.06, -0.05, 0.15, 7], [-0.33, 0.24, 0.11, 6], [0.42, 0.16, 0.09, 5], [-0.12, -0.52, 0.1, 5], [0.62, -0.42, 0.12, 6], [-0.71, -0.2, 0.1, 5]] }); }
/** Vân tiện đồng tâm, chỉ phụ thuộc bán kính. R nét mảnh, G dải rộng. */
export function spinMap(n = 2048) {
  const R = rng(77), band = (list) => { const o = new Float32Array(n); for (const [m, k] of list) { const g = Array.from({ length: m }, R); for (let i = 0; i < n; i++) { const u = i / n * m, j = u | 0; o[i] += (mixN(g[j], g[(j + 1) % m], smooth(0, 1, u - j)) - 0.5) * k; } } return o; };
  const a = band([[n, 0.5], [n / 2, 0.8], [n / 4, 0.8], [170, 0.7]]), b = band([[14, 1], [37, 0.7], [90, 0.5]]), d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { d[i * 4] = Math.max(0, Math.min(255, 127 + a[i] * 105)); d[i * 4 + 1] = Math.max(0, Math.min(255, 127 + b[i] * 120)); d[i * 4 + 3] = 255; }
  return mip(new THREE.DataTexture(d, n, 1, THREE.RGBAFormat), true, 4);
}
/** Nửa vòm trời in lên nhôm (chiếu parabol): mây trắng, mảng tán lá, nắng chiều vàng, đã nhoè sẵn. */
function skyMap(n = 256) {
  const R = rng(5), [c0, g] = canvas(n), S = n / 2, gr = g.createRadialGradient(S, S, 0, S, S, S); gr.addColorStop(0, '#c3cdd6'); gr.addColorStop(0.55, '#b3bec7'); gr.addColorStop(0.8, '#a9b4b1'); gr.addColorStop(1, '#7e8b84'); g.fillStyle = gr; g.fillRect(0, 0, n, n);
  const blob = (x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c + '00'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  for (let i = 0; i < 46; i++) { const a = R() * TAU, r = Math.sqrt(R()) * S * 0.8; blob(S + Math.cos(a) * r, S + Math.sin(a) * r, S * (0.08 + R() * 0.22), '#ffffff', 0.3 + R() * 0.55); }
  for (let i = 0; i < 40; i++) { const a = R() * TAU, r = (0.2 + 0.8 * Math.sqrt(R())) * S; blob(S + Math.cos(a) * r, S + Math.sin(a) * r, S * (0.07 + R() * 0.2), R() < 0.5 ? '#4f5852' : '#606966', 0.18 + R() * 0.4); }
  for (let i = 0; i < 7; i++) blob(S * (0.42 + R() * 0.5), S * (0.95 + R() * 0.6), S * (0.08 + R() * 0.15), '#ffe8c4', 0.55); for (let i = 0; i < 5; i++) blob(S * (0.6 + R() * 0.9), S * (0.25 + R() * 0.45), S * (0.06 + R() * 0.12), '#fff3de', 0.65);
  const [c, q] = canvas(n), band = (x, y, l, w, a, col, o) => { q.save(); q.translate(x * n, y * n); q.rotate(a); q.scale(l / w, 1); const k = q.createRadialGradient(0, 0, 0, 0, 0, w * n); k.addColorStop(0, col); k.addColorStop(0.45, col + 'b0'); k.addColorStop(1, col + '00'); q.globalAlpha = o; q.fillStyle = k; q.fillRect(-w * n, -w * n, w * n * 2, w * n * 2); q.restore(); };
  q.filter = `blur(${n / 44}px) saturate(.7)`; q.drawImage(c0, 0, 0); q.filter = 'none'; band(0.5, 0.7, 0.5, 0.05, -0.08, '#7f8a88', 0.45); band(0.52, 0.61, 0.46, 0.045, -0.06, '#ffffff', 0.7); band(0.46, 0.78, 0.5, 0.034, 0.05, '#fffaf0', 0.85); band(0.54, 0.85, 0.44, 0.03, -0.05, '#808c88', 0.45); band(0.5, 0.92, 0.5, 0.04, 0.03, '#f2f6f6', 0.8); return tex(c);
}
const leafPath = (g, l, w) => { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.35, -w, l, 0); g.quadraticCurveTo(l * 0.35, w, 0, 0); g.fill(); };
/** Nắng lọt tán lá, lặp được: 1 là nắng, 0 là bóng. */
function dappleMap(n = 512) {
  const R = rng(23), [c, g] = canvas(n); g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.fillStyle = '#000';
  for (let i = 0; i < 30; i++) { const cx = R() * n, cy = R() * n, m = 7 + R() * 12, sp = 14 + R() * 34; for (let j = 0; j < m; j++) { const x = cx + (R() - 0.5) * sp * 2.6, y = cy + (R() - 0.5) * sp * 2, a = R() * TAU, l = 26 + R() * 40, w = l * (0.2 + R() * 0.13); g.globalAlpha = 0.55 + R() * 0.4; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { if (x + ox < -80 || x + ox > n + 80 || y + oy < -80 || y + oy > n + 80) continue; g.save(); g.translate(x + ox, y + oy); g.rotate(a); leafPath(g, l, w); g.restore(); } } }
  const [o, q] = canvas(n); q.filter = 'blur(5px)'; for (const x of [-n, 0, n]) for (const y of [-n, 0, n]) q.drawImage(c, x, y); return tex(o, { srgb: false, repeat: true });
}
/** Nhựa đường lặp được: RGB màu đá dăm và nhựa (căn bậc hai, đã đánh sáng xiên), A độ cao. */
function asphaltMap(n = 1024) {
  const R = rng(64), H = new Float32Array(n * n), C = new Float32Array(n * n * 3), N = noiseTexture().image, nw = N.width; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, k = N.data[((y * nw / n | 0) * nw + (x * nw / n | 0)) * 4] / 255, f = R(); H[i] = 0.12 + 0.2 * k + f * 0.09; const v = 0.105 + 0.07 * k + f * 0.05; C[i * 3] = v * 1.04; C[i * 3 + 1] = v; C[i * 3 + 2] = v * 0.94; }
  for (let i = 0; i < 9500 * (n / 1024) ** 2; i++) { const r = 1.6 + R() * R() * 8, cx = R() * n, cy = R() * n, e = 0.65 + R() * 0.7, an = R() * TAU, ca = Math.cos(an), sa = Math.sin(an), v = 0.13 + R() * 0.22 + (R() < 0.05 ? 0.24 : 0), w = 0.93 + R() * 0.16, hh = 0.3 + R() * 0.55, B = Math.ceil(r * 1.4); for (let y = -B; y <= B; y++) for (let x = -B; x <= B; x++) { const p = (x * ca + y * sa) * e, q = (y * ca - x * sa) / e, l = Math.max(Math.abs(p) * 0.9 + Math.abs(q) * 0.45, Math.abs(q)) / r; if (l < 1) { const j = (((cy + y | 0) + n) % n) * n + ((cx + x | 0) + n) % n, h = hh * Math.min(1, (1 - l) * 2.6); if (h > H[j]) { H[j] = h; const s = v * (0.72 + 0.4 * Math.min(1, (1 - l) * 2)); C[j * 3] = s * (2 - w); C[j * 3 + 1] = s; C[j * 3 + 2] = s * w * 0.97; } } } }
  const d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, l = H[y * n + (x + n - 1) % n] - H[y * n + (x + 1) % n], t = H[((y + n - 1) % n) * n + x] - H[((y + 1) % n) * n + x], k = Math.max(0.25, Math.min(2.1, 1 + (l * 1.3 - t * 0.85) * 1.5)) * (0.62 + 0.75 * H[i]); for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.min(255, 255 * Math.sqrt(C[i * 3 + c] * k)); d[i * 4 + 3] = H[i] * 255; }
  return mip(new THREE.DataTexture(d, n, n, THREE.RGBAFormat), true, 8);
}
/** Chỗ tối dưới từng món trên mặt đường. */
const SPOTS = [[13.9, -10.8, 3.4, 0.85], [12.9, -8.3, 1.9, 0.6], [-13.2, -5.7, 1.9, 0.6], [-12.8, -7.4, 1.9, 0.6], [13.1, 8.2, 1.9, 0.6], [10.9, -12.1, 1.4, 0.6], [-17.4, -3.2, 1.2, 0.6], [17.6, 1.2, 1.3, 0.6]];
/** Lớp phủ của mặt đường quanh chảo, vẽ thẳng vào các kênh màu: R tối (nứt, vết dầu, bóng tiếp xúc của đồ vật), G phấn. Hạt phấn và bụi do shader rắc. */
function laneMap(n) {
  const R = rng(9), [c, g] = canvas(n); g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.translate(n / 2, n / 2); g.scale(n / (2 * GROUND), n / (2 * GROUND)); g.lineCap = g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter';
  const soft = (x, y, r, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,0,0,${a})`); q.addColorStop(0.45, `rgba(255,0,0,${a * 0.7})`); q.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  for (const s of SPOTS) soft(...s); for (let i = 0; i < 16; i++) soft((R() - 0.5) * 44, (R() - 0.35) * 34, 0.7 + R() * 2.4, 0.1 + R() * 0.16);
  const walk = (x, y, a, l, w, dep) => { const go = () => { g.lineWidth = w; g.strokeStyle = `rgba(255,0,0,${0.7 - dep * 0.14})`; g.beginPath(); g.moveTo(x, y); }; go(); while (l > 0) { a += (R() - 0.5) * 0.9; const s = 0.14 + R() * 0.3; x += Math.cos(a) * s; y += Math.sin(a) * s; g.lineTo(x, y); l -= s; if (dep < 2 && R() < 0.1) { g.stroke(); walk(x, y, a + (R() < 0.5 ? 1 : -1) * (0.6 + R() * 0.7), l * 0.5, w * 0.65, dep + 1); go(); } } g.stroke(); };
  walk(-22, 7.5, -0.25, 17, 0.075, 0); walk(9.5, 9.5, 0.5, 13, 0.07, 0); walk(-15, -11, 0.15, 11, 0.06, 0); walk(16, -7, 0.4, 9, 0.06, 0); walk(-3, 13, 0.3, 12, 0.06, 0);
  // vòng phấn quanh chảo, bảng tỉ số gạch que, hình con quay trẻ con vẽ
  const line = (pts, w = 0.13) => { for (let k = 0; k < 3; k++) { g.lineWidth = w * (0.5 + R() * 0.6); g.strokeStyle = `rgba(0,255,0,${0.3 + R() * 0.25})`; g.beginPath(); pts.forEach(([x, y], i) => { const a = x + (R() - 0.5) * 0.05, b = y + (R() - 0.5) * 0.05; if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.stroke(); } };
  line(Array.from({ length: 90 }, (_, i) => { const a = i / 86 * TAU + 0.6, r = 10.75 + Math.sin(a * 3 + 1) * 0.14 + Math.sin(a * 7) * 0.05; return [Math.cos(a) * r, Math.sin(a) * r]; }), 0.17);
  const tally = (x, y, m) => { for (let i = 0; i < m; i++) { const q = x + Math.floor(i / 5) * 1.5, j = i % 5; if (j < 4) line([[q + j * 0.27, y], [q + j * 0.27 + 0.06, y + 1.05]], 0.1); else line([[q - 0.18, y + 0.85], [q + 1.02, y + 0.18]], 0.1); } };
  tally(-13.7, 2.6, 5); tally(-13.7, 4.4, 3); line([[-14.4, 4.02], [-11.6, 3.95]], 0.09);
  line([[12.5, 4.6], [14.9, 4.5], [15.3, 5.1], [13.9, 6.1], [13.72, 6.9], [13.5, 6.1], [12.1, 5.2], [12.5, 4.6]], 0.1); line([[12.3, 5.15], [15.2, 5.05]], 0.08); line([[13.6, 4.5], [13.62, 3.8]], 0.1); for (const q of [11.5, 15.9]) line([[q, 4.6], [q + (q < 13 ? -0.35 : 0.35), 5.2], [q, 5.8]], 0.08);
  const t = tex(c, { srgb: false, aniso: 8 }); t.flipY = false; t.needsUpdate = true; return t;
}
// ───── phông xa: bờ ao bên kia, hàng rào tôn, bụi chuối, tán lá. Vẽ rồi nhoè hẳn như ống kính để ngoài nét.
/** Tàu lá chuối: sống lá cong rủ, phiến rộng hai nửa sáng tối, vài chỗ rách. */
const bananaLeaf = (g, x, y, a, l, w, c0, c1, R) => {
  const N = 14, P = [], sag = 0.9 + R() * 1.1, s = Math.cos(a) < 0 ? -1 : 1; let px = x, py = y, d = a; for (let i = 0; i <= N; i++) { const t = i / N; P.push([px, py, d, w * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)), 0.6) * (1.1 - 0.4 * t)]); px += Math.cos(d) * l / N; py += Math.sin(d) * l / N; d += s * sag / N * (0.5 + t * 1.4); }
  for (const k of [-1, 1]) { g.fillStyle = k * s > 0 ? c0 : c1; g.beginPath(); g.moveTo(x, y); for (const [X, Y, D, w1] of P) { const rip = R() < 0.16 ? 0.35 : 0.92 + R() * 0.1; g.lineTo(X - Math.sin(D) * w1 * k * rip, Y + Math.cos(D) * w1 * k * rip); } for (let i = N; i >= 0; i--) g.lineTo(P[i][0], P[i][1]); g.fill(); }
  g.strokeStyle = 'rgba(232,244,160,.75)'; g.lineWidth = w * 0.13; g.beginPath(); P.forEach(([X, Y], i) => (i ? g.lineTo(X, Y) : g.moveTo(X, Y))); g.stroke();
};
/** Khung vẽ phông xa. Một lượt ảnh trải 90 độ của tường phông, tức 56,5 x 27 đơn vị hình (nhìn thẳng ra sau là x = 0, mép phải là 45 độ), nên vẽ trên khung đúng tỉ lệ 1536 x 734 rồi mới nén vào ảnh.
 *  Vẽ thẳng lên ảnh 2048 x 512 thì mọi vật bị bóp ngang còn một nửa và hoá thành vệt sọc đứng. X(u), Y(v): đổi đơn vị hình ra điểm, U: điểm trên một đơn vị; soft: độ nhoè ống kính, tính bằng đơn vị hình. */
export function panorama(draw, { soft = 0.2, filter = '', w = 1536 } = {}) {
  const U = w / 56.5, h = Math.round(27 * U), [c, g] = canvas(w, h); draw(g, { w, h, U, X: (u) => w / 2 + u * U, Y: (v) => h - v * U }); const [o, q] = canvas(1024, 512), k = 1024 / w, m = soft * U; void k;
  const [b, z] = canvas(w, h); z.filter = `blur(${m}px) ${filter}`; z.drawImage(c, -m * 2, -m * 2, w + m * 4, h + m * 4); q.imageSmoothingQuality = 'high'; q.drawImage(b, 0, 0, 1024, 512); return tex(o);
}
/** Tán cây nhìn xa: chùm tối phía dưới, chùm bắt nắng phía trên bên trái (hướng nắng). s: bán kính ngang, đơn vị hình. */
export function crownAt(g, P, R, u, v, s, dark, light, n = 150) {
  for (let i = 0; i < n; i++) { const k = i / n, a = R() * TAU, d = Math.sqrt(R()), x = Math.cos(a) * d, y = Math.sin(a) * d * 0.72, lit = y * 0.8 - x * 0.35 + (R() - 0.5) * 0.5 > 0.12 && k > 0.3, l = lit ? light : dark, r = (0.16 + R() * 0.16) * s * (lit ? 0.62 : 1); g.fillStyle = l[R() * l.length | 0]; g.beginPath(); g.ellipse(P.X(u + x * s), P.Y(v + y * s), r * P.U, r * 0.66 * P.U, (R() - 0.5) * 1.2, 0, TAU); g.fill(); }
}
export const HOR = 90, HK = HOR / 36; // tường phông đứng ở bán kính 90, ảnh phóng theo cùng góc nhìn
export const wallGeo = (k = HK) => new THREE.CylinderGeometry(36 * k, 36 * k, 60 * k, 64, 1, true).translate(0, 30 * k - 30, 0);
export const discGeo = () => new THREE.CircleGeometry(HOR + 1, 64).rotateX(-Math.PI / 2);
/** Bờ ao bên kia lúc xế chiều: luỹ tre mờ, nhà ngói ba gian, hàng cau, bụi chuối, cột điện với ba đường dây, vạt cỏ sát nước. */
function backMap() {
  return panorama((g, P) => { const { w, h, X, Y, U } = P, R = rng(31), pick = (l) => l[R() * l.length | 0], sk = g.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#9fc4d8'); sk.addColorStop(0.4, '#cfdccf'); sk.addColorStop(0.68, '#f4e3b4'); sk.addColorStop(1, '#e6cf96'); g.fillStyle = sk; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 9; k++) { const u = -27 + R() * 54, v = 16 + R() * 8; for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(255,246,222,${0.10 + R() * 0.14})`; g.beginPath(); g.ellipse(X(u + (R() - 0.5) * 8), Y(v + (R() - 0.5) * 0.9), (0.9 + R() * 1.6) * U, (0.3 + R() * 0.4) * U, 0, 0, TAU); g.fill(); } }
    // luỹ tre và cây xa, càng xa càng nhạt vào nắng
    for (const [base, amp, col, step] of [[8.2, 1.6, ['#a9b98a', '#b7c494', '#9db07f'], 0.9], [6.0, 1.4, ['#7f9a58', '#8daa62', '#6f8a4c'], 0.8]]) for (let u = -29; u < 29; u += step) { const v = base + Math.sin(u * 0.55 + base) * amp + R() * 0.8; for (let i = 0; i < 10; i++) { g.fillStyle = pick(col); g.beginPath(); g.ellipse(X(u + (R() - 0.5) * 1.8), Y(v - R() * 5), (0.5 + R() * 0.6) * U, (0.35 + R() * 0.4) * U, R() * 3, 0, TAU); g.fill(); } g.fillStyle = col[2]; g.fillRect(X(u - 0.7), Y(v - 3), 1.5 * U, h); }
    // nhà ngói: mái dốc nắng một bên, tường vôi vàng, hiên tối, cửa xanh
    const house = (u, k, wall) => { const p = (a, b) => [X(u + a * k), Y(1.6 + b * k)], poly = (l, col) => { g.fillStyle = col; g.beginPath(); l.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...p(...q))); g.fill(); }; poly([[-5.4, 0], [5.4, 0], [5.4, 3.6], [-5.4, 3.6]], wall); poly([[-5.4, 2.7], [5.4, 2.7], [5.4, 3.6], [-5.4, 3.6]], '#6a4a34'); for (const x of [-3.5, 0, 3.5]) { poly([[x - 0.8, 0], [x + 0.8, 0], [x + 0.8, 2.5], [x - 0.8, 2.5]], '#4b6a5e'); poly([[x - 0.35, 0], [x + 0.35, 0], [x + 0.35, 2.4], [x - 0.35, 2.4]], '#33342c'); }
      poly([[-6.5, 3.3], [6.5, 3.3], [5.2, 6.3], [-5.2, 6.3]], '#a5583a'); poly([[-6.5, 3.3], [1.2, 3.3], [0.6, 6.3], [-5.2, 6.3]], '#c07048'); g.strokeStyle = 'rgba(90,40,24,.35)'; g.lineWidth = 0.09 * U * k; for (let j = 1; j < 7; j++) { const t = j / 7; g.beginPath(); g.moveTo(...p(-6.5 + 1.3 * t, 3.3 + 3 * t)); g.lineTo(...p(6.5 - 1.3 * t, 3.3 + 3 * t)); g.stroke(); } poly([[-5.4, 6.2], [5.4, 6.2], [5.5, 6.6], [-5.5, 6.6]], '#8a4a34'); };
    crownAt(g, P, R, -14.5, 7.6, 4.2, ['#4d6b2c', '#5a7a34', '#42602a'], ['#8fae4a', '#a9c25a', '#b9cc6c']); crownAt(g, P, R, 1.6, 7.4, 3.4, ['#4d6b2c', '#5a7a34', '#42602a'], ['#8fae4a', '#a9c25a', '#b9cc6c']); house(-6.6, 1.02, '#e2c78c'); house(17.5, 0.82, '#d9cbaa');
    // hàng cau: thân mảnh hơi cong, chùm lá xoè như pháo hoa
    const cau = (u, v, bend) => { g.strokeStyle = '#8f8468'; g.lineCap = 'round'; g.lineWidth = 0.24 * U; g.beginPath(); g.moveTo(X(u), Y(1.4)); g.quadraticCurveTo(X(u + bend * 0.2), Y(v * 0.6), X(u + bend), Y(v)); g.stroke(); for (let i = 0; i < 13; i++) { const a = -0.35 + i / 12 * (Math.PI + 0.7), l = 2.3 + R() * 0.7, x1 = u + bend + Math.cos(a) * l, y1 = v + Math.sin(a) * l * 0.75 - 0.9 * Math.abs(Math.cos(a)); g.strokeStyle = pick(['#5f8436', '#7da046', '#4c6e2c', '#a4bf5a']); g.lineWidth = 0.34 * U; g.beginPath(); g.moveTo(X(u + bend), Y(v)); g.quadraticCurveTo(X(u + bend + Math.cos(a) * l * 0.55), Y(v + Math.sin(a) * l * 0.75 + 0.35), X(x1), Y(y1)); g.stroke(); } };
    cau(-16.2, 13.4, 0.4); cau(-13.4, 14.8, -0.3); cau(7.4, 14.2, 0.5); cau(9.8, 12.6, -0.2); cau(25.6, 13.6, 0.3);
    // cột điện bê tông, xà ngang, sứ, ba đường dây võng ra hai phía
    { const u = 12.6, v = 15.6; g.fillStyle = '#a7a090'; g.beginPath(); g.moveTo(X(u - 0.3), Y(1.3)); g.lineTo(X(u - 0.17), Y(v)); g.lineTo(X(u + 0.17), Y(v)); g.lineTo(X(u + 0.3), Y(1.3)); g.fill(); g.fillStyle = '#6e685c'; g.fillRect(X(u - 1.5), Y(v - 0.7), 3 * U, 0.24 * U); g.strokeStyle = 'rgba(66,62,54,.8)'; g.lineWidth = 0.085 * U; for (const o of [-1.3, 0, 1.3]) { g.fillStyle = '#6b4a38'; g.fillRect(X(u + o - 0.12), Y(v - 0.2), 0.24 * U, 0.5 * U); for (const [e, y] of [[-29, 14.4], [29, 15]]) { g.beginPath(); g.moveTo(X(u + o), Y(v - 0.1)); g.quadraticCurveTo(X((u + e) / 2), Y(v - 3.2), X(e), Y(y)); g.stroke(); } } }
    const clump = (u, s) => { for (let i = 0; i < 3; i++) { g.strokeStyle = pick(['#6f7a42', '#838c50']); g.lineWidth = 0.5 * s * U; g.beginPath(); g.moveTo(X(u + (i - 1) * 0.8 * s), Y(1)); g.lineTo(X(u + (i - 1) * 0.6 * s), Y(4 * s)); g.stroke(); } for (let i = 0; i < 12; i++) { const k = (i * 7 % 12) / 11, a = -Math.PI / 2 + (k - 0.5) * 2.5, l = (3.6 + R() * 1.8) * s * U; bananaLeaf(g, X(u + (k - 0.5) * 1.4 * s), Y(3.9 * s), a, l, l * 0.15, pick(['#4a7624', '#587f2a', '#40681f']), pick(['#a3c94c', '#b9d862', '#8fbb40']), R); } };
    for (const [u, s] of [[-24.5, 1.25], [-20.4, 0.95], [-0.4, 0.9], [4.6, 1.2], [22.6, 1.15], [27.6, 0.95]]) clump(u, s);
    // bờ cỏ, bụi thấp, rồi mép nước tối
    for (let u = -29; u < 29; u += 0.55) { const v = 1.5 + Math.sin(u * 0.8) * 0.25 + R() * 0.5; g.fillStyle = pick(['#7d9a40', '#8fab4a', '#6b8636', '#9db458']); g.beginPath(); g.ellipse(X(u), Y(v), (0.6 + R() * 0.5) * U, (0.4 + R() * 0.5) * U, 0, 0, TAU); g.fill(); } g.fillStyle = '#7b9642'; g.fillRect(0, Y(1.5), w, h); const b = g.createLinearGradient(0, Y(1.5), 0, h); b.addColorStop(0, 'rgba(60,76,34,0)'); b.addColorStop(1, 'rgba(56,72,32,.95)'); g.fillStyle = b; g.fillRect(0, Y(1.5), w, h);
  }, { soft: 0.27, filter: 'saturate(.80) brightness(.97)' });
}
/** Vật ở xa nền trong: hai loại vịt, cầu tre. Ô: [x0,y0,x1,y1] theo điểm ảnh của tấm 1024 x 512. */
const CELL = { duck: [0, 0, 256, 192], duck2: [256, 0, 512, 192], bridge: [0, 192, 1024, 512] };
function farMap() {
  const [c, g] = canvas(1024, 512);
  const duck = (ox, body, wing) => { g.save(); g.translate(ox + 128, 104); g.fillStyle = 'rgba(20,34,18,.55)'; g.beginPath(); g.ellipse(0, 38, 78, 12, 0, 0, TAU); g.fill(); g.fillStyle = body; g.beginPath(); g.moveTo(-86, -8); g.bezierCurveTo(-60, -4, -46, -22, -8, -20); g.bezierCurveTo(30, -20, 60, -10, 60, 12); g.bezierCurveTo(56, 40, -44, 48, -66, 22); g.closePath(); g.fill(); g.strokeStyle = body; g.lineWidth = 22; g.lineCap = 'round'; g.beginPath(); g.moveTo(44, 4); g.quadraticCurveTo(62, -20, 54, -46); g.stroke(); g.beginPath(); g.arc(57, -54, 18, 0, TAU); g.fill(); g.fillStyle = '#e8962c'; g.beginPath(); g.ellipse(82, -50, 15, 6, 0.12, 0, TAU); g.fill(); g.fillStyle = '#1b1712'; g.beginPath(); g.arc(62, -59, 3.4, 0, TAU); g.fill(); g.fillStyle = wing; g.beginPath(); g.moveTo(-58, 0); g.bezierCurveTo(-30, -16, 24, -12, 30, 6); g.bezierCurveTo(16, 26, -30, 26, -58, 0); g.fill(); g.restore(); };
  duck(0, '#f4efe0', '#d9d1bb'); duck(256, '#8a6a44', '#5e4527');
  g.translate(0, 192); g.lineCap = 'round'; const pole = (x0, y0, x1, y1, w, col = '#a08a4c') => { g.strokeStyle = '#4c4020'; g.lineWidth = w + 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); g.strokeStyle = 'rgba(250,236,170,.6)'; g.lineWidth = w * 0.3; g.beginPath(); g.moveTo(x0, y0 - w * 0.22); g.lineTo(x1, y1 - w * 0.22); g.stroke(); g.fillStyle = '#5a4a22'; const m = Math.hypot(x1 - x0, y1 - y0) / 46 | 0; for (let i = 1; i < m; i++) g.fillRect(x0 + (x1 - x0) * i / m - 1.5, y0 + (y1 - y0) * i / m - w * 0.5, 3, w); };
  for (const x of [90, 330, 570, 800, 960]) { pole(x - 34, 300, x + 16, 70, 12); pole(x + 34, 300, x - 16, 70, 12); } for (let i = 0; i < 4; i++) pole(20, 170 + i * 7, 1004, 150 + i * 7, 11, i % 2 ? '#b89e58' : '#8f7a40'); pole(20, 84, 1004, 62, 9);
  const [o, q] = canvas(1024, 512); for (const k in CELL) { const [x0, y0, x1, y1] = CELL[k]; q.save(); q.beginPath(); q.rect(x0, y0, x1 - x0, y1 - y0); q.clip(); q.filter = `blur(${k === 'bridge' ? 4 : 4.5}px)`; q.drawImage(c, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); q.restore(); }
  const t = tex(o); t.premultiplyAlpha = true; return t;
}

// ───────── hình khối
/** prof(turns, foot) trả [thành, cửa], mỗi cái 15 điểm [r, y - FY] từ trong ra, qua mép (điểm 6..9), xuống lưng.
 *  Chảo: lòng đúng bowlY tới 1.08 rồi vểnh lên thành, mép cuộn mỏng, lưng chảo. Ba cửa là chỗ mép bị đập bẹp xuống. Cùng thuộc tính với bowlGeometry của arena.js. */
function wokGeometry(K, rings, turns, prof) {
  const FY = K.FY, foot = LOW / W - FY + 0.004, low = [[1.178, 0.072], [1.0, -0.085], [0.7, foot]];
  let wall = [[1.10, 0.012], [1.125, 0.046], [1.15, 0.088], [1.178, 0.132], [1.206, 0.17], [1.232, 0.198], [1.243, 0.212], [1.255, 0.216], [1.265, 0.209], [1.266, 0.197], [1.255, 0.189], [1.225, 0.166], ...low];
  let hole = [[1.10, 0.002], [1.128, -0.004], [1.156, -0.006], [1.186, -0.004], [1.216, 0.002], [1.245, 0.012], [1.258, 0.022], [1.27, 0.026], [1.28, 0.02], [1.281, 0.008], [1.27, 0.0], [1.235, -0.02], ...low.map(([r, y]) => [r, Math.min(y, -0.045)])];
  if (prof) [wall, hole] = prof(turns, foot);
  const fl = rings ? [...rings] : []; if (!rings) for (let i = 0; i <= 30; i++) fl.push(1.08 * Math.pow(i / 30, 0.8));
  const A = [], nt = turns || 420; for (let i = 0; i < nt; i++) A.push(i / nt * TAU);
  if (turns) for (const p of POCKETS) for (const s of [-1, 1]) for (let k = 0; k <= 8; k += 2) A.push(((p.a + s * (p.hw + 0.09 - k * 0.032) + 1e-4) % TAU + TAU) % TAU);
  A.sort((x, y) => x - y); A.push(A[0] + TAU); const NP = fl.length + wall.length, pos = [], z = [], idx = [];
  for (const a of A) { const b = a > Math.PI ? a - TAU : a, k = dipAt(b), ca = Math.cos(a), sa = Math.sin(a), wob = Math.sin(a * 3 + 0.7) * 0.004 + Math.sin(a * 7) * 0.0022; for (const r of fl) { pos.push(ca * r * W, bowlY(r) * W, sa * r * W); z.push(0, k); } wall.forEach((p, i) => { const h = hole[i], lip = i > 3 && i < 12, r = mixN(p[0], h[0], k) + (lip ? wob : 0), y = FY + mixN(p[1], h[1], k) + (lip ? k * (Math.sin(b * 11 + 1) * 0.004 + Math.sin(b * 23) * 0.002) : 0); pos.push(ca * r * W, y * W, sa * r * W); z.push((i + 1) / wall.length, k); }); }
  for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < NP - 1; j++) { const a = i * NP + j, b = a + NP; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aZ', new THREE.Float32BufferAttribute(z, 2)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal, last = (A.length - 1) * NP; for (let j = 0; j < NP; j++) { const x = n.getX(j) + n.getX(last + j), y = n.getY(j) + n.getY(last + j), q = n.getZ(j) + n.getZ(last + j), l = Math.hypot(x, y, q) || 1; n.setXYZ(j, x / l, y / l, q / l); n.setXYZ(last + j, x / l, y / l, q / l); }
  if (n.getY(NP * 5 + 3) < 0) { for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } }
  for (let i = 0; i < A.length; i++) n.setXYZ(i * NP, 0, 1, 0); return g;
}
/** 0 = thành cao, 1 = cửa đã bẹp hẳn. */
const dipAt = (a) => { let k = 0; for (const p of POCKETS) { let d = Math.abs(Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a))); k = Math.max(k, smooth(p.hw + 0.09, p.hw - 0.17, d)); } return k; };
const M4 = new THREE.Matrix4();
/** Đồ vật quanh chảo gộp một lưới. aC: màu; aK: 0 đồ thường, 1 bóng (men, cao su), 2 nhôm của chảo (rung theo chảo), 3 thép. */
function propsGeometry(K, lite) {
  const L = [], C = new THREE.Color(), T = LOW;
  const add = (geo, color, k, m) => { const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); if (m) g.applyMatrix4(m); const n = g.attributes.position.count, c = new Float32Array(n * 3); C.set(color); for (let i = 0; i < n; i++) c.set([C.r, C.g, C.b], i * 3); g.setAttribute('aC', new THREE.BufferAttribute(c, 3)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(n).fill(k), 1)); L.push(g); };
  const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(s, s, s));
  // Hai quai: dải nhôm dẹt uốn thành vòng, hai chân loe ra ôm mép chảo, mỗi chân hai đinh tán. Chân võng theo mép, kể cả chỗ mép bắt đầu trũng xuống cửa.
  for (const a of EARS) {
    const base = new THREE.Matrix4().makeRotationY(-a), y0 = (K.FY + 0.206) * W, x0 = 9.06, sag = (x, z) => x * 0.15 - dipAt(a + z / 9.05) * 1.33 * smooth(1.7, 0.1, x), nu = lite ? 18 : 64, nv = lite ? 6 : 14, q = [], ix = [];
    const path = (t) => { const f = (t - 0.5) * Math.PI, c = Math.max(0, Math.cos(f)), e = Math.pow(Math.abs(t - 0.5) * 2, 5); return [2.1 * Math.pow(c, 0.72) - 0.16 * e, 1.42 * Math.sign(t - 0.5) * Math.pow(Math.abs(Math.sin(f)), 0.9) * (1 + 0.1 * e)]; };
    for (let i = 0; i <= nu; i++) { const t = i / nu, [x, z] = path(t), p = path(Math.max(0, t - 0.01)), n = path(Math.min(1, t + 0.01)), dx = n[0] - p[0], dz = n[1] - p[1], l = Math.hypot(dx, dz), e = Math.abs(t - 0.5) * 2, w = 0.27 + 0.36 * smooth(0.72, 1, e); for (let j = 0; j < nv; j++) { const h = j / nv * TAU, cu = Math.cos(h), su = Math.sin(h), o = w * Math.sign(cu) * Math.pow(Math.abs(cu), 0.55), X = x + dz / l * o, Z = z - dx / l * o; q.push(X, sag(X, Z) + 0.085 * Math.sign(su) * Math.pow(Math.abs(su), 0.6), Z); } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const m = (j + 1) % nv, A = i * nv + j, B = i * nv + m; ix.push(A, B, A + nv, B, B + nv, A + nv); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); g.computeVertexNormals(); add(g, '#ffffff', 2, base.clone().multiply(at(x0, y0, 0)));
    for (const s of [-1.78, -1.32, 1.32, 1.78]) { const d = new THREE.SphereGeometry(0.115, lite ? 7 : 14, 6, 0, TAU, 0, Math.PI / 2); d.scale(1, 0.6, 1); add(d, '#eef2f4', 2, base.clone().multiply(at(x0 + 0.27, y0 + 0.075 + sag(0.27, s), s))); }
  }
  // Lu nước sành và bánh xe đạp dựa vào nó, bên phải phía sau.
  const jx = 13.6, jz = -10.6, jar = [[0.02, 0], [1.25, 0], [1.75, 0.9], [2.02, 1.9], [1.95, 2.8], [1.55, 3.5], [1.28, 3.75], [1.42, 3.95], [1.46, 4.08], [1.3, 4.1], [1.18, 3.9], [1.1, 3.3], [0.02, 3.2]].map(([r, y]) => new THREE.Vector2(r, y));
  add(new THREE.LatheGeometry(jar, lite ? 16 : 40), '#5c3a26', 1, at(jx, T, jz)); add(new THREE.CircleGeometry(1.14, 24).rotateX(-Math.PI / 2), '#26301c', 1, at(jx, T + 3.45, jz));
  { const m = at(jx - 0.75, T + 2.02, jz + 2.55, -0.34, 0.2, 0), W0 = 2.05, ns = lite ? 12 : 28; add(new THREE.TorusGeometry(W0, 0.13, lite ? 5 : 10, lite ? 26 : 56), '#1d1c1b', 1, m); add(new THREE.TorusGeometry(W0 - 0.17, 0.07, 6, lite ? 26 : 56), '#c3c8ca', 3, m); add(new THREE.CylinderGeometry(0.14, 0.14, 0.5, 10).rotateX(Math.PI / 2), '#a9aeb0', 3, m); for (let i = 0; i < ns; i++) { const o = (i % 2 ? 1 : -1) * 0.18, s = new THREE.CylinderGeometry(0.013, 0.013, W0 - 0.28, 4, 1); s.translate(0, (W0 - 0.28) / 2 + 0.1, 0); s.rotateX(-o * 0.5); s.translate(0, 0, o); s.rotateZ(i / ns * TAU); add(s, '#b9bec0', 3, m); } }
  // Dép tổ ong: đế dày vàng ngà, quai rộng đục lỗ.
  const sole = new THREE.Shape(); sole.moveTo(-1.45, 0); sole.bezierCurveTo(-1.5, -0.52, -0.9, -0.55, -0.4, -0.44); sole.bezierCurveTo(0.1, -0.38, 0.5, -0.66, 1.0, -0.62); sole.bezierCurveTo(1.62, -0.55, 1.66, 0.3, 1.2, 0.5); sole.bezierCurveTo(0.7, 0.68, 0.1, 0.42, -0.4, 0.45); sole.bezierCurveTo(-0.95, 0.55, -1.42, 0.5, -1.45, 0);
  const sandal = (x, z, a, flip) => {
    const m = at(x, T + 0.02, z, 0, a, 0); if (flip) m.multiply(new THREE.Matrix4().makeScale(1, 1, -1)); const s = new THREE.ExtrudeGeometry(sole, { depth: 0.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 9 }); s.rotateX(-Math.PI / 2); s.translate(0, 0.05, 0); add(s, '#e0c07c', 0, m); const pad = new THREE.ShapeGeometry(sole, 9); pad.rotateX(-Math.PI / 2); pad.scale(0.93, 1, 0.9); pad.translate(0, 0.305, 0); add(pad, '#c39c58', 0, m);
    const nu = lite ? 7 : 22, nv = lite ? 3 : 9, q = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const v = j / nv, t = i / nu * Math.PI; q.push(0.22 + 0.62 * v + 0.08 * Math.sin(t) * (1 - v), 0.2 + Math.sin(t) * (0.52 - 0.05 * v), Math.cos(t) * (0.62 - 0.03 * v) - 0.05); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (!lite && i > 2 && i < nu - 3 && j % 2 && (i + (j % 4 < 2 ? 0 : 2)) % 4 < 2) continue; const b = j * (nu + 1) + i; ix.push(b, b + 1, b + nu + 1, b + 1, b + nu + 2, b + nu + 1); } const st = new THREE.BufferGeometry(); st.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); st.setIndex(ix); st.computeVertexNormals(); add(st, '#ecd090', 0, m); };
  sandal(-13.4, -5.6, 0.55, 0); sandal(-13.0, -7.3, 0.9, 1); sandal(12.9, 8.3, 2.5, 0);
  // Cọc tre mép ao và vài viên gạch.
  for (const [x, z, h, r] of [[-15.6, -13.6, 5.2, 0.06], [-9.2, -14.6, 3.0, -0.09], [8.8, -15.6, 3.2, 0.05]]) add(new THREE.CylinderGeometry(0.15, 0.17, h, lite ? 6 : 10), '#8f7f48', 0, at(x, T + h / 2 - 0.2, z, 0.04, 0, r));
  for (const [x, z, a, s] of [[10.9, -12.1, 0.5, 1], [-17.4, -3.2, 1.2, 0.8], [17.6, 1.2, 0.2, 0.9]]) add(new THREE.BoxGeometry(1.5, 0.55, 0.75), '#7c4f3e', 0, at(x, T + 0.27 * s, z, 0, a, 0, s));
  return mergeGeometries(L, false);
}
/** Lá khô: phiến cong, gập nhẹ theo sống lá. */
export function leafGeometry() {
  const nu = 7, q = [], ix = []; for (let i = 0; i <= nu; i++) { const u = i / nu, w = Math.pow(Math.max(0, Math.sin(Math.min(1, u * 1.04) * Math.PI)), 0.72) * 0.27 * (1.15 - 0.45 * u), y = 0.06 + 0.2 * (u - 0.45) ** 2 + 0.05 * Math.sin(u * 5); for (const s of [-1, 0, 1]) q.push(u - 0.5, y + (s ? w * 0.34 : 0), s * w); } for (let i = 0; i < nu; i++) for (let s = 0; s < 2; s++) { const a = i * 3 + s; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  q.push(-0.5, 0.11, 0, -0.78, 0.17, 0.05, -0.78, 0.17, 0.09); const n = q.length / 3; ix.push(n - 3, n - 1, n - 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
/** Lá rụng: con quay văng qua thì bay lên. userData.list cùng dạng với đám con quay của arena.js. */
export function leaves(N, mat, P = ['#c08a35', '#a86a26', '#d3a94a', '#8a5a2c', '#7f8f3a', '#b9702a', '#94a344'], ok = (x, z) => z > -12.4, size = 1) {
  const R = rng(88), g = leafGeometry(), m = new THREE.InstancedMesh(g, mat, N), c = new Float32Array(N * 3), list = [], C = new THREE.Color(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  for (let t = 0; list.length < N && t < 4000; t++) { const a = R() * TAU, r = 10.2 + Math.pow(R(), 0.8) * 13, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.9, i = list.length; if (!ok(x, z) || Math.hypot(x, z) < 10 || list.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < 0.8)) continue; const sc = (0.95 + R() * 0.75) * size; Q.setFromEuler(E.set((R() - 0.5) * 0.3, R() * TAU, (R() - 0.5) * 0.3)); M4.compose(new V3(x, LOW + 0.02, z), Q, new V3(sc, sc, sc)); m.setMatrixAt(i, M4); C.set(P[R() * P.length | 0]).multiplyScalar(0.75 + R() * 0.45); c.set([C.r, C.g, C.b], i * 3); list.push({ m, i, x, y: LOW + 0.02, z, sc, v: new V3(), av: 0, ax: new V3(1, 0, 0), q: Q.clone(), live: false, ph: R() * TAU }); }
  m.count = list.length; g.setAttribute('aC1', new THREE.InstancedBufferAttribute(c, 3)); m.frustumCulled = false; m.name = 'leaves'; m.userData.list = list; return m;
}
const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), UP = new V3(0, 1, 0), P1 = new V3(), S1 = new V3(), A1 = new V3();
/** Lá bay: cản gió lớn, chao qua chao lại, chạm đất thì nằm phẳng. */
export function stir(dt) {
  if (this.moving > 0 && dt > 0) for (const o of this.crowd) if (o.live) {
    o.v.y -= 9 * dt; o.v.multiplyScalar(Math.exp(-dt * 2.2)); o.ph += dt * 5; o.x += (o.v.x + Math.sin(o.ph) * 0.9) * dt; o.z += (o.v.z + Math.cos(o.ph * 0.8) * 0.7) * dt; o.y += o.v.y * dt; Q1.setFromAxisAngle(o.ax, o.av * dt); o.av *= Math.exp(-dt * 1.1); o.q.premultiply(Q1);
    if (o.y < LOW + 0.6) { A1.copy(UP).applyQuaternion(o.q); Q2.setFromUnitVectors(A1, UP); Q1.identity().slerp(Q2, 1 - Math.exp(-dt * 10)); o.q.premultiply(Q1); } if (o.y <= LOW + 0.02) { o.y = LOW + 0.02; o.v.set(o.v.x * 0.8, 0, o.v.z * 0.8); A1.copy(UP).applyQuaternion(o.q); if (A1.y > 0.985) { o.live = false; this.moving--; } }
    M4.compose(P1.set(o.x, o.y, o.z), o.q, S1.setScalar(o.sc)); o.m.setMatrixAt(o.i, M4); o.m.instanceMatrix.needsUpdate = true;
  }
}
/** Tấm phẳng ở xa quay mặt về máy: vịt bơi, cầu tre. aM: (biên độ trôi, pha). */
function farGeometry() {
  const q = [], uv = [], m = [], ix = [], put = (cell, x, y, z, w, flip, mv) => { const [x0, y0, x1, y1] = CELL[cell], h = w * (y1 - y0) / (x1 - x0), b = q.length / 3; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { q.push(x + (i - 0.5) * w, y + j * h, z); uv.push((flip ? x1 - i * (x1 - x0) : x0 + i * (x1 - x0)) / 1024, 1 - (y1 - j * (y1 - y0)) / 512); m.push(...mv); } ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); };
  put('bridge', 7.6, LOW - 1.5, -22.5, 17, 0, [0, 0]); put('duck', -7.5, LOW - 0.75, -19.6, 3.7, 0, [0.9, 0.4]); put('duck2', -11.4, LOW - 0.7, -21.4, 3.4, 0, [0.9, 1.1]); put('duck', 1.6, LOW - 0.65, -20.4, 3.1, 1, [-0.7, 2.6]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aM', new THREE.Float32BufferAttribute(m, 2)); g.setIndex(ix); return g;
}

// ───────── shader
// Trời, nắng lọt lá, hoàng hôn khi ra chiêu cuối: dùng chung cho mọi vật.
const SUN = (bias) => (/* glsl */`uniform sampler2D uLeaf; uniform float uTime;
float dapple(vec2 q,float k){ vec2 s=vec2(sin(uTime*.55)+.5*sin(uTime*1.27+1.),cos(uTime*.47)+.5*sin(uTime*.9))*.006; float a=texture2D(uLeaf,q*.058+s BIAS).r, b=texture2D(uLeaf,q.yx*.034-s*1.6+.37 BIAS).r; return smoothstep(.12,.66,a*b); }`).replaceAll('BIAS', bias ? ',k' : '');
const DAY = /* glsl */`${SUN(true)}
uniform sampler2D uSky; uniform float uDim;
vec3 sky(vec3 R,float b){ vec2 p=R.xz/(1.+max(R.y,-.2)); return texture2D(uSky,p*.5+.5,b).rgb; }
vec3 dusk(vec3 c){ float l=dot(c,vec3(.25,.6,.15)); return mix(c,l*vec3(.088,.064,.112)+c*vec3(.070,.046,.066),uDim); }`;
export const LIGHTS = 'uniform vec4 uL[6]; uniform vec3 uLc[6];';
export const WOK_VS = (K) => /* glsl */`
attribute vec2 aZ; varying vec3 vP, vN; varying vec2 vZ; uniform vec3 uBr, uRock; uniform float uDip;
void main(){ vec3 p=position; float a=atan(p.z,p.x), d=abs(a-uBr.x); if(d>3.14159) d=6.28319-d; float r=length(p.xz)/${F(W)};
  float br=uBr.z*smoothstep(uBr.y+.05,uBr.y-.03,d)*step(.01,aZ.x)*(1.-aZ.y), jag=fract(sin(floor(a*38.)*12.9898)*43758.5)*.4;
  p.y=mix(p.y,${F((K.FY + 0.012) * W)}+jag*step(.2,aZ.x)*step(aZ.x,.75),br*step(aZ.x,.8));
  p.y-=uDip*(1.-min(1.,r)); p.y+=dot(uRock.xy,p.xz)*smoothstep(.5,1.15,r);
  vP=p; vN=normal; vZ=aZ; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
/** Shader mặt nhôm tiện. day: khối GLSL định nghĩa uTime, uDim, uSky, sky(R, b), dusk(c); sun: biểu thức 0..1 chỗ nắng hay chỗ đèn rọi; lit: độ sáng; tint: màu theo sun; bump, spin: độ dập nổi và độ hằn vân tiện; paint: GLSL sửa c (hoa in); glow: phần còn sáng khi trời tối; pre: GLSL sửa N trước khi soi; rings: 0..1 bớt vân tiện; wallsh: biểu thức 0..1 bóng thành thay cho bóng mềm; dull: 1 là mặt xỉn, chỉ tra trời một lần, hoặc biểu thức GLSL riêng của R và Rt; soft: độ nhoè mép bóng con quay; bronze: màu kim loại. */
export const metalFS = ({ day, sun, lit, tint, bump = '.075', spin = '1.', head = '', paint = '', glow = '', fan = 'vec3(1.,.97,.90)', fan2 = 'vec3(.86,.94,1.)', pre = '', rings = '', wallsh = '', dull = 0, soft = '.16+h*.13', bronze = 'vec3(.875,.94,.945)' }) => /* glsl */`
precision highp float; varying vec3 vP, vN; varying vec2 vZ;
uniform sampler2D uMap, uNoise, uSpin; uniform float uPulse, uRing; uniform vec3 uKeyC, uKeyD, uRunC; uniform vec4 uRun, uW[4], uT[6]; uniform vec3 uTc[6]; ${LIGHTS} ${day} ${head}
void main(){
  vec3 N=normalize(vN), Vw=normalize(cameraPosition-vP); if(dot(N,Vw)<0.) N=-N;
  float R0=length(vP.xz), r=R0/${F(W)}, an=atan(vP.z,vP.x), wallk=smoothstep(0.,.06,vZ.x), back=smoothstep(.62,.7,vZ.x), pk=vZ.y; vec2 rd=vP.xz/max(R0,.001);
  vec4 m=texture2D(uMap,vP.xz/${F(W * MAPR * 2)}+.5); float rs=mix(r,1.08+vZ.x*.42,wallk); vec2 sp=texture2D(uSpin,vec2(rs*.83,.5)).rg; float sf=texture2D(uSpin,vec2(rs*2.9,.5)).r, broad=texture2D(uNoise,vP.xz*.034).r;
  // chảo rung khi trúng đòn nặng: mặt nhôm gợn vòng, ảnh phản chiếu run theo
  float ringw=sin(R0*8.-uTime*70.)*uRing;
  N.xz+=(m.rg-.502)*(1.-back)*${bump}+rd*${spin}*((sp.r-.5)*.06+(sf-.5)*.07+(sp.g-.5)*.018+ringw*.028);
  for(int i=0;i<4;i++){ vec4 q=uW[i]; if(q.w<=0.) continue; vec2 d=vP.xz-q.xy; float l=length(d), b=(l-q.z)/(.16+q.z*.07), g=exp(-b*b); N.xz+=d/max(l,.01)*b*g*q.w*.22; }
  ${pre} N=normalize(N); vec3 R=reflect(-Vw,N); float nv=max(dot(N,Vw),0.), sch=pow(1.-nv,4.), df=max(dot(N,uKeyD),0.);
  float sun=${sun};
  // bóng thành chảo và bóng con quay (nắng xiên), bóng tiếp xúc
  float sh=1.-${wallsh || `.5*smoothstep(.93,1.10,length(vP.xz/${F(W)}+uKeyD.xz*.10))*max(0.,dot(rd,normalize(uKeyD.xz)))*(1.-wallk)`}, amb=1., halo=0.; vec3 refl=vec3(0.); float rm=0.;
  for(int i=0;i<NT;i++){ vec4 t=uT[i]; if(t.w<=0.) continue; float h=max(0.,t.y-vP.y-.72); vec2 c=t.xz-uKeyD.xz/uKeyD.y*(h+.7)*.8; float d=length(vP.xz-c)/t.w, sf2=${soft}; sh*=1.-(.8/(1.+h*.22))*smoothstep(1.02+sf2,.92-sf2,d);
    float dc=length(vP.xz-t.xz)/t.w; amb*=1.-.62*smoothstep(1.4,.1,dc)/(1.+h*1.6); halo=max(halo,smoothstep(3.1,.9,dc)/(1.+h*.6));
    if(R.y>.02&&back<.5){ float q=(t.y-.1-vP.y)/R.y; vec2 hp=vP.xz+R.xz*q-t.xz; float e=length(hp)/t.w, k=smoothstep(1.22,.72,e)*exp(-q*.16); refl+=uTc[i]*k; rm=max(rm,k); } }
  // ảnh trời nhoè dọc theo tia bán kính vì vân tiện chạy vòng
  vec3 Rt=vec3(rd.x,0.,rd.y)*.17, s=${dull ? (dull === 1 ? 'sky(R,3.4)' : dull) : '(sky(normalize(R+Rt),2.2)+sky(R,1.6)*1.2+sky(normalize(R-Rt),2.2))*.3125'}; s=mix(vec3(dot(s,vec3(.3,.59,.11))),s,.34); s*=s*1.75-.03;
  float lit=${lit}; vec3 alu=${bronze}; float grime=clamp((.498-m.b)*2.,0.,1.)*(1.-back), nick=clamp((m.b-.502)*2.4,0.,1.)*(1.-back);
  vec3 c=alu*s*(.50+.42*sch)*(.975+.05*sp.g)*(1.+${rings && rings + '*'}(.21*(sf-.5)+.18*(sp.r-.5)))*${tint}*lit;
  c+=alu*uKeyC*df*sun*.07*sh; c*=.90+.2*broad; ${paint}
  // nan quạt sáng của nhôm tiện dưới nắng: rộng và đục, không loé như crôm
  vec3 H=normalize(uKeyD+Vw), H2=normalize(vec3(.45,.42,-.79)+Vw), Tg=vec3(-rd.y,0.,rd.x); float th=dot(Tg,H), t2=dot(Tg,H2), ln=.32+.40*sf+.30*(sp.r-.5)+.3*m.a; vec2 hq=H.xz-Tg.xz*th; float q1=max(0.,1.-dot(hq,hq)*2.2);
  c+=(${fan}*(exp(-th*th*90.)*.21+exp(-th*th*14.)*.08)*q1*q1*(.7+.3*sun)+${fan2}*exp(-t2*t2*34.)*.14)*ln*mix(1.,sh,.8)*smoothstep(.02,.16,r)*(1.-back);
  c*=mix(1.,sh,.62)*mix(1.,amb,.95)*(1.-.30*halo*(1.-back));
  c*=1.-.62*grime; c+=vec3(.62,.64,.62)*nick*(.25+.75*sun)*.8+alu*m.a*.05*(.3+sun);
  c*=mix(1.,.80,smoothstep(.985,1.03,r)*smoothstep(1.14,1.06,r)*(1.-pk)); // nếp gấp chân thành
  float bead=smoothstep(.38,.44,vZ.x)*(1.-smoothstep(.62,.68,vZ.x)); c*=1.+bead*(.35+.6*sun)*max(0.,dot(N,normalize(uKeyD+vec3(0.,.4,0.)))); c*=1.-.6*smoothstep(.012,0.,abs(vZ.x-.392))*(1.-pk);
  c*=mix(1.,.74+.36*broad,pk*wallk*(1.-back)*.8)*.87; c*=1.-.80*back;
  c=c*(1.-rm*.42)+refl*(.30+.4*sch)*(.6+.4*sf);
  // đèn hắt của cú va, vệt chạy sát thành
  vec3 lt=vec3(0.); for(int i=0;i<6;i++){ vec3 lc=uLc[i]; if(lc.r+lc.g+lc.b<.004) continue; vec4 l=uL[i]; vec3 d=l.xyz+vec3(0.,.35,0.)-vP; float q=length(d), a=max(0.,1.-q/l.w); a*=a; vec3 Ld=d/max(q,.01); lt+=lc*(a*(.05+.22*(.35+.65*max(dot(N,Ld),0.)))*mix(.35,1.,amb)+pow(max(dot(R,Ld),0.),9.)*a*.45*(.5+sf)); }
  float d2=mod(an-uRun.x+3.14159,6.28319)-3.14159; d2*=uRun.y; float run=smoothstep(-1.5,0.,d2)*step(d2,.06)*uRun.z;
  c=dusk(c)+lt+uRunC*(smoothstep(.028,0.,abs(r-.935))*(1.-wallk)*1.6+bead*2.4)*run*run;
  c+=uDim*vec3(.26,.105,.06)*(pow(1.-nv,3.)*.22+bead*.35)*(1.-back); c+=vec3(1.,.93,.8)*bead*uPulse*.35; ${glow}
  gl_FragColor=vec4(c,1.); ${OUT} }`;
const WOK_FS = metalFS({ day: DAY, sun: 'dapple((vP.xz-uKeyD.xz/uKeyD.y*vP.y)*.52+3.,4.3)', lit: '.87+.10*sun', tint: 'mix(vec3(.965,.995,1.03),vec3(1.02,1.005,.97),sun)' });
export const LANE_VS = `varying vec3 vP; void main(){ vP=position; vP.y+=${F(LOW)}; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
// Mặt đường: nhựa thô, nứt, phấn; phía sau là bờ cỏ rồi mặt ao xanh có bèo tấm.
const LANE_FS = /* glsl */`
varying vec3 vP; uniform sampler2D uAsph, uLane, uNoise; uniform vec3 uKeyC, uKeyD; uniform float uWin; uniform sampler2D uBack; ${LIGHTS} ${DAY}
void main(){ vec2 q=vP.xz; float r=length(q), far=length(cameraPosition-vP), b=smoothstep(22.,44.,far)*3.2, n2=texture2D(uNoise,q*.021).r, n3=texture2D(uNoise,q*.11).g, sun=dapple(q,1.3);
  float shore=q.y+13.4+(n2-.5)*2.6+(n3-.5)*1.1, road=smoothstep(-.35,.35,shore); vec3 c=vec3(0.);
  if(shore>-.4){ vec4 a=texture2D(uAsph,q*.118,b), a2=texture2D(uAsph,q.yx*.043+.3,b); vec3 l=max(abs(q.x),abs(q.y))>${F(GROUND - 0.2)}?vec3(0.):texture2D(uLane,q/${F(GROUND * 2)}+.5,b*.6).rgb;
    c=a.rgb*a.rgb*1.25*(.62+.75*a2.a)*(.78+.5*n2); c=mix(c,vec3(.30,.235,.155)*(.4+.8*a.a),clamp(smoothstep(.55,.90,n3)*smoothstep(8.,13.,r)*.22+smoothstep(2.6,.0,shore)*.9*n3,0.,.8)); c=mix(c,vec3(.80,.79,.74)*(.45+.6*a.a),min(l.g*1.6,1.)*.86*smoothstep(.16,.52,a.a)*(.6+.8*n3)); c*=1.-.86*l.r; }
  float ver=road*smoothstep(27.,34.,r+(n2-.5)*14.); c=mix(c,mix(vec3(.10,.135,.035),vec3(.24,.28,.08),n3)*(.6+.8*n2),ver);
  if(road<1.){ // mép cỏ, rồi nước
    float w=smoothstep(-1.1,-2.0,shore); vec3 gr=mix(vec3(.05,.075,.016),vec3(.19,.25,.05),n3*n3*1.6)*(.5+.9*texture2D(uNoise,q*.5).a);
    vec2 rp=vec2(texture2D(uNoise,q*vec2(.05,.16)+vec2(0.,uTime*.012),1.6).r,texture2D(uNoise,q*vec2(.06,.2)-vec2(uTime*.009,0.),1.6).g)-.5; vec3 Vw=normalize(cameraPosition-vP), R=reflect(-Vw,normalize(vec3(rp.x*.22,1.,rp.y*.34))); float f=.10+.75*pow(1.-max(Vw.y,0.),3.);
    // mặt ao soi bờ bên kia (tra chính phông xa, gợn ngang), bèo tấm là đám hạt mịn dồn vào hai bên
    vec2 hp=q+R.xz*(${F(HOR)}-r)/max(length(R.xz),.2); float hh=R.y*(${F(HOR)}-r)/max(length(R.xz),.2)*${F(0.85 / HK)}+rp.y*5., bx=abs(fract(atan(hp.x,hp.y)*.31831+.25)*2.-1.); vec3 wa=mix(vec3(.040,.066,.026),texture2D(uBack,vec2(bx+rp.x*.03,clamp(hh/27.,.03,.97)),5.).rgb*vec3(.52,.62,.50),clamp(.30+f*.8,0.,.80)); wa+=vec3(.50,.52,.42)*smoothstep(.10,.38,rp.y+rp.x*.6)*.30;
    float dn=texture2D(uNoise,q*vec2(.021,.043)+vec2(uTime*.0008,.2),1.2).r+.10*smoothstep(5.,16.,abs(q.x+2.))+.10*smoothstep(-5.,-2.,shore), dw=smoothstep(.65,.74,dn+.10*(texture2D(uNoise,q*.8,.8).a-.5)); wa=mix(wa,vec3(.165,.235,.050)*(.55+.8*texture2D(uNoise,q*1.7,.8).a),dw*.92); wa*=mix(.5,1.,smoothstep(-1.9,-3.6,shore)); c=mix(mix(gr,wa,w),c,road); sun=mix(sun,.45+.25*sun,(1.-road)*w); }
  // bóng chảo (kể cả hai quai) trên đường, nắng và bóng lá
  vec2 so=q+uKeyD.xz/uKeyD.y*3.3, e=vec2(.5978,.8016); float ws=smoothstep(8.4,9.9,length(so)), ao=smoothstep(4.9,10.4,r); for(int i=0;i<2;i++){ vec2 h=so-e*(i==0?9.9:-9.9); float l=length(h); ws=min(ws,smoothstep(1.35,1.8,l)+smoothstep(1.05,.6,l)*.8); }
  c*=mix(vec3(.34,.39,.47),vec3(1.30,1.15,.94),min(sun,ws))*mix(.32,1.,ao)*1.12;
  c*=1.-.30*smoothstep(16.,27.,abs(q.x))*(1.-ver*.6)-.25*smoothstep(9.,17.,q.y)*(1.-smoothstep(24.,40.,q.y)); c=mix(c,vec3(.30,.30,.15),.55*smoothstep(48.,90.,r));
  float wv=uWin<0.?0.:exp(-pow((r-uWin)*.45,2.)); c+=vec3(1.,.85,.55)*wv*.16; c=dusk(c)+uDim*(1.-road)*vec3(.040,.016,.012);
  for(int i=0;i<6;i++){ float a=max(0.,1.-length(uL[i].xz-q)/max(uL[i].w*2.2,.01)); c+=uLc[i]*a*a*.07; }
  gl_FragColor=vec4(c,1.); ${OUT} }`;
export const PROP_VS = 'attribute vec3 aC; attribute float aK; varying vec3 vN, vP, vC; varying float vK; uniform vec3 uRock; void main(){ vec3 p=position; if(aK>1.5&&aK<2.5) p.y+=dot(uRock.xy,p.xz); vP=p; vN=normal; vC=aC; vK=aK; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }';
/** Đồ vật quanh sân. sun(p): biểu thức GLSL chỗ sáng tại điểm vP; a0, a1: ánh trời từ dưới và từ trên; key: độ mạnh của đèn chính; cold, warm: màu trên nhôm chỗ khuất và chỗ sáng; glow: GLSL cho phần tự sáng. */
export const propFS = ({ day, sun, a0, a1, key, cold, warm, glow = '' }) => /* glsl */`
varying vec3 vN, vP, vC; varying float vK; uniform sampler2D uNoise; uniform vec3 uKeyC, uKeyD; uniform float uWin; ${LIGHTS} ${day}
void main(){ vec3 N=normalize(vN), Vw=normalize(cameraPosition-vP); if(dot(N,Vw)<0.) N=-N; float gr=texture2D(uNoise,vP.xz*.32+vP.y*.21).a, br=texture2D(uNoise,vP.xz*vec2(.06,.9)+vP.y*.13).r, metal=step(1.5,vK), alu=metal*step(vK,2.5), gl=step(.5,vK)*(1.-metal);
  N=normalize(N+vec3(gr-.5,0.,br-.5)*(alu*.02+.05)); vec3 R=reflect(-Vw,N); float df=max(dot(N,uKeyD),0.), sun=${sun}, fr=pow(1.-max(dot(N,Vw),0.),4.), ao=mix(.45+.55*smoothstep(${F(LOW)},${F(LOW + 1.4)},vP.y),1.,alu);
  vec3 s=vec3(0.); if(vK>.01){ s=sky(R,2.4); s*=s*1.05+.32; } vec3 c=vC*(.80+.35*gr)*(mix(${a0},${a1},N.y*.5+.5)+uKeyC*df*sun*${key})*ao;
  if(vK>.01){ vec3 me=vC*s*(.55+.4*fr)*mix(1.15+.3*br,1.5+.12*br,alu)*mix(${cold},${warm},sun)*(.62+.38*sun)*ao*1.05+uKeyC*vC*pow(max(dot(R,uKeyD),0.),18.)*sun*.35; c=mix(c,me,metal); c+=gl*(s*(.05+.5*fr)+uKeyC*pow(max(dot(R,uKeyD),0.),60.)*sun*.8)*ao; }
  float wv=uWin<0.?0.:exp(-pow((length(vP.xz)-uWin)*.45,2.)); c+=vC*wv*.4; c=dusk(c); ${glow}
  for(int i=0;i<6;i++){ float a=max(0.,1.-length(uL[i].xyz-vP)/max(uL[i].w*1.6,.01)); c+=uLc[i]*a*a*(vC+.05)*.4; } gl_FragColor=vec4(c,1.); ${OUT} }`;
export const LEAF_VS = 'attribute vec3 aC1; varying vec3 vN, vP, vC; varying float vS; uniform float uHop, uTime; void main(){ vec4 p=instanceMatrix*vec4(position,1.); p.y+=uHop*.5*abs(sin(aC1.r*90.+uTime*13.)); vP=p.xyz; vN=mat3(instanceMatrix)*normal; vC=aC1; vS=position.z; gl_Position=projectionMatrix*viewMatrix*p; }';
const PROP_FS = propFS({ day: DAY, sun: `dapple(vP.xz-uKeyD.xz/uKeyD.y*(vP.y+${F(-LOW)}),0.)`, a0: 'vec3(.15,.19,.21)', a1: 'vec3(.30,.34,.36)', key: '1.35', cold: 'vec3(.90,.97,1.08)', warm: 'vec3(1.04,1.01,.95)' });
export const leafFS = ({ day, sun, amb }) => /* glsl */`varying vec3 vN, vP, vC; varying float vS; uniform vec3 uKeyC, uKeyD; uniform float uWin; ${LIGHTS} ${day}
void main(){ vec3 N=normalize(vN), Vw=normalize(cameraPosition-vP); if(dot(N,Vw)<0.) N=-N; float sun=${sun}, d=dot(N,uKeyD); vec3 c=vC*(${amb}*(.5+.5*N.y)+uKeyC*(max(d,0.)+max(-d,0.)*.6)*sun*1.25+uKeyC*pow(max(dot(reflect(-Vw,N),uKeyD),0.),12.)*.25*sun); c*=1.-.35*smoothstep(.018,.0,abs(vS));
  float wv=uWin<0.?0.:exp(-pow((length(vP.xz)-uWin)*.45,2.)); c+=vC*wv*.6; c=dusk(c); for(int i=0;i<6;i++){ float a=max(0.,1.-length(uL[i].xz-vP.xz)/max(uL[i].w*2.2,.01)); c+=uLc[i]*a*a*(vC+.05)*.4; } gl_FragColor=vec4(c,1.); ${OUT} }`;
const LEAF_FS = leafFS({ day: DAY, sun: 'min(dapple(vP.xz,0.),smoothstep(8.4,9.9,length(vP.xz+uKeyD.xz/uKeyD.y*3.3)))', amb: 'vec3(.16,.19,.20)' });
export const FAR_VS = 'attribute vec2 aM; varying vec2 vUv; uniform float uTime; void main(){ vUv=uv; vec3 p=position; p.x+=sin(uTime*.07+aM.y)*2.2*aM.x; p.y+=sin(uTime*1.3+aM.y*3.)*.05*step(.01,abs(aM.x)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }';
const FAR_FS = `varying vec2 vUv; uniform sampler2D uFar; ${DAY} void main(){ vec4 t=texture2D(uFar,vUv); if(t.a<.01) discard; vec3 c=t.rgb/t.a; c=dusk(c*.62); gl_FragColor=vec4(c,1.); ${OUT} gl_FragColor=vec4(gl_FragColor.rgb*t.a,t.a); }`;
const DUST_VS = `attribute vec3 aM; varying float vA; uniform float uDim, uPx; ${SUN(false)} void main(){ vec3 p=position; p.x+=sin(uTime*.21*aM.y+aM.x*7.)*1.6; p.z+=cos(uTime*.17*aM.y+aM.x*5.)*1.4; p.y=mod(p.y+uTime*.16*(aM.y-.55),7.); float s=dapple(p.xz-vec2(-.667,.436)*p.y,0.), w=sin(uTime*aM.y+aM.x*9.); vA=s*(.35+.65*w*w)*smoothstep(0.,.6,p.y)*(1.-uDim*.8); vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=clamp(uPx*aM.z/-q.z,1.,14.); }`;
const DUST_FS = `varying float vA; uniform vec3 uKeyC; void main(){ vec2 d=gl_PointCoord-.5; float a=smoothstep(.25,.02,dot(d,d))*vA; gl_FragColor=vec4(uKeyC*a*.42,1.); ${OUT} }`;

// ───────── gắn vào Arena
/** Dựng toàn bộ cảnh chảo lên một Arena vừa tạo (thay phần dựng bát trong constructor). K: { FY, KEY, RIM } của arena.js. */
export function wearChao(A, renderer, K) {
  const { quality, group, T, scene } = A, hi = quality !== 'low', v4 = (n, x = 0, y = 0, z = 0, w = 0) => ({ value: Array.from({ length: n }, () => new THREE.Vector4(x, y, z, w)) }), cs = (n, k) => ({ value: Array.from({ length: n }, () => new THREE.Color(k, k, k)) });
  const u = A.u = { uTime: { value: 0 }, uMap: { value: keep(wokMap, hi ? 1024 : 512) }, uWet: { value: keep(dappleMap) }, uNoise: { value: noiseTexture() }, uSpin: { value: keep(spinMap) }, uSky: { value: keep(skyMap) }, uAsph: { value: keep(asphaltMap, hi ? 768 : 512) }, uLane: { value: keep(laneMap, quality === 'high' ? 2048 : 1024) }, uFar: { value: keep(farMap) },
    uKeyC: { value: new THREE.Color(T.key) }, uL: v4(6), uLc: cs(6, 0), uW: v4(4), uT: v4(6, 0, -99), uTc: cs(6, 0.3), uTk: cs(6, 0.3), uDim: { value: 0 }, uBr: { value: new V3() }, uRun: { value: new THREE.Vector4(0, 1, 0, 0) }, uRunC: { value: new THREE.Color(1, 1, 1) }, uPulse: { value: 0 }, uDip: { value: 0 }, uHop: { value: 0 }, uWin: { value: -1 }, uKeyD: { value: K.KEY }, uRock: { value: new V3() }, uRing: { value: 0 }, uPx: { value: 90 } };
  u.uLeaf = u.uWet; const mesh = (name, geo, vs, fs, o) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, ...o })); m.name = name; group.add(m); return m; };
  A.bowl = mesh('bowl', wokGeometry(K), WOK_VS(K), WOK_FS, { defines: { NT: hi ? 5 : 2 } });
  A.table = mesh('table', discGeo(), LANE_VS, LANE_FS); A.props = mesh('props', propsGeometry(K), PROP_VS, PROP_FS, { side: THREE.DoubleSide });
  const lf = leaves({ low: 30, mid: 54, high: 70 }[quality] || 54, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: LEAF_VS, fragmentShader: LEAF_FS })); group.add(lf); A.crowd = lf.userData.list; A.stir = stir;
  // phông: trụ kín, ảnh lặp gương hai lần quanh vòng (biểu thức của x giữ y như arena.js vì tools/bake.html thay đúng chuỗi đó)
  A.bgU = { t: { value: keep(backMap) }, uDim: u.uDim, k: { value: 1 } }; A.bg = new THREE.Mesh(wallGeo(), new THREE.ShaderMaterial({ uniforms: A.bgU, side: THREE.BackSide, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position+vec3(0.,29.,0.),1.); }', fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform float uDim, k; void main(){ float x=abs(fract(vUv.x*2.+.25)*2.-1.), h=vUv.y*60.; vec3 c=texture2D(t,vec2(x,clamp(h/27.,.01,.985))).rgb*k; c*=.80; float l=dot(c,vec3(.25,.6,.15)); c=mix(c,l*vec3(.30,.115,.085)*(.55+2.6*smoothstep(1.,11.,h)*smoothstep(27.,12.,h))+c*vec3(.05,.03,.05)+vec3(.19,.062,.030)*(.35+3.*l)*smoothstep(.5,8.,h)*smoothstep(27.,14.,h),uDim); gl_FragColor=vec4(c,1.); ${OUT} }` })); A.bg.renderOrder = -5; A.bg.name = 'bg'; group.add(A.bg);
  u.uBack = A.bgU.t; A.far = mesh('far', farGeometry(), FAR_VS, FAR_FS, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); A.far.renderOrder = -4; A.far.frustumCulled = false;
  const n = { low: 0, mid: 60, high: 110 }[quality] ?? 60, R = rng(3), p = [], m = []; for (let i = 0; i < n; i++) { p.push((R() - 0.5) * 24, R() * 7, (R() - 0.5) * 20); m.push(R(), 0.4 + R() * 0.8, 0.5 + R() * R() * 1.4); }
  if (n) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(m, 3)); A.dust = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: DUST_VS, fragmentShader: DUST_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); A.dust.frustumCulled = false; A.dust.name = 'dust'; A.dust.renderOrder = 3; group.add(A.dust); }
  A.env = makeEnv(renderer, { warm: '#ffd9a0', cool: '#cfe6ff' }); scene.environment = A.env; A.sun = new THREE.DirectionalLight(T.key, 2.5); A.sun.position.copy(K.KEY).multiplyScalar(20); A.back = new THREE.DirectionalLight(T.rim, 1.6); A.back.position.copy(K.RIM).multiplyScalar(20); scene.add(A.sun, A.back);
  A.load = async () => {}; rocking(A); const end = A.dispose; A.dispose = function () { end.call(this); for (const k of ['uSpin', 'uSky', 'uAsph', 'uLane', 'uFar']) u[k].value.dispose(); };
}
/** Phần dựng chung của các sân tự dựng cảnh (dia, bat). o: { maps: { tên uniform: texture }, bowl, bowlFS, floorFS, props, propsVS, propsFS, leaf: [số lá, fs, bảng màu, vùng rải], back, grade (GLSL sửa c lúc uDim; có h, l), room (màu phòng cho makeEnv), wall (hệ số xa của tường phông, mặc định HK), sun, rim, extra(u, mesh) }. maps phải có uMap và uWet: Arena.dispose trả hai cái đó. */
export function dress(A, renderer, K, o) {
  const { quality, group, T, scene } = A, hi = quality !== 'low', v4 = (n, x = 0, y = 0, z = 0, w = 0) => ({ value: Array.from({ length: n }, () => new THREE.Vector4(x, y, z, w)) }), cs = (n, k) => ({ value: Array.from({ length: n }, () => new THREE.Color(k, k, k)) });
  const u = A.u = { uTime: { value: 0 }, uNoise: { value: noiseTexture() }, uSpin: { value: keep(spinMap) }, uKeyC: { value: new THREE.Color(T.key) }, uL: v4(6), uLc: cs(6, 0), uW: v4(4), uT: v4(6, 0, -99), uTc: cs(6, 0.3), uTk: cs(6, 0.3), uDim: { value: 0 }, uBr: { value: new V3() }, uRun: { value: new THREE.Vector4(0, 1, 0, 0) }, uRunC: { value: new THREE.Color(1, 1, 1) }, uPulse: { value: 0 }, uDip: { value: 0 }, uHop: { value: 0 }, uWin: { value: -1 }, uKeyD: { value: K.KEY }, uRock: { value: new V3() }, uRing: { value: 0 }, uPx: { value: 90 } };
  for (const k in o.maps) u[k] = { value: o.maps[k] }; A.bgU = { t: { value: o.back }, uDim: u.uDim, k: { value: 1 } }; u.uBack = A.bgU.t;
  const mesh = (name, geo, vs, fs, q) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, ...q })); m.name = name; group.add(m); return m; };
  A.bowl = mesh('bowl', o.bowl(), WOK_VS(K), o.bowlFS, { defines: { NT: hi ? 5 : 2 } }); A.table = mesh('table', discGeo(), LANE_VS, o.floorFS); A.props = mesh('props', o.props, o.propsVS || PROP_VS, o.propsFS, { side: THREE.DoubleSide });
  const [N, fs, ...opt] = o.leaf, lf = leaves(N, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: LEAF_VS, fragmentShader: fs }), ...opt); group.add(lf); A.crowd = lf.userData.list; A.stir = stir;
  // phông: biểu thức của x giữ y như arena.js vì tools/bake.html thay đúng chuỗi đó
  A.bg = new THREE.Mesh(wallGeo(o.wall), new THREE.ShaderMaterial({ uniforms: A.bgU, side: THREE.BackSide, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position+vec3(0.,29.,0.),1.); }', fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform float uDim, k; void main(){ float x=abs(fract(vUv.x*2.+.25)*2.-1.), h=vUv.y*60.; vec3 c=texture2D(t,vec2(x,clamp(h/27.,.01,.985))).rgb*k; float l=dot(c,vec3(.25,.6,.15)); ${o.grade} gl_FragColor=vec4(c,1.); ${OUT} }` })); A.bg.renderOrder = -5; A.bg.name = 'bg'; group.add(A.bg);
  o.extra?.(u, mesh); A.env = makeEnv(renderer, o.room); scene.environment = A.env; A.sun = new THREE.DirectionalLight(T.key, o.sun); A.sun.position.copy(K.KEY).multiplyScalar(20); A.back = new THREE.DirectionalLight(T.rim, o.rim); A.back.position.copy(K.RIM).multiplyScalar(20); scene.add(A.sun, A.back);
  A.load = async () => {}; rocking(A); const end = A.dispose; A.dispose = function () { end.call(this); for (const k of ['uSpin', ...Object.keys(o.maps)]) if (k !== 'uMap' && k !== 'uWet') u[k].value.dispose(); };
}
/** Đồ nghề gộp đồ vật thành một lưới có aC (màu) và aK (chất liệu, xem propFS). */
export function maker(lite) {
  const L = [], C = new THREE.Color(), at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1, sy = s, sz = s) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(s, sy, sz));
  const add = (geo, color, k, m, k1 = 1) => { const g = geo.index ? geo.toNonIndexed() : geo; for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a); if (m) g.applyMatrix4(m); const n = g.attributes.position.count, c = new Float32Array(n * 3); C.set(color).multiplyScalar(k1); for (let i = 0; i < n; i++) c.set([C.r, C.g, C.b], i * 3); g.setAttribute('aC', new THREE.BufferAttribute(c, 3)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(n).fill(k), 1)); L.push(g); };
  const tube = (a, b, r, color, k = 1, m, k1 = 1, r2 = r, seg = lite ? 4 : 8) => { const p = new V3(...a), q = new V3(...b), d = q.clone().sub(p), l = d.length(), t = new THREE.Matrix4().compose(p.add(q).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.divideScalar(l)), new V3(1, 1, 1)); add(new THREE.CylinderGeometry(r2, r, l, seg), color, k, m ? m.clone().multiply(t) : t, k1); };
  return { add, at, tube, box: (w, h, d) => new THREE.BoxGeometry(w, h, d), lathe: (p, s) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), lite ? Math.ceil(s / 2.4) : s), done: () => mergeGeometries(L, false) };
}
/** Chảo đặt trên mặt đường nên cú nặng làm nó chao rồi tắt dần, và ngân lên (gợn vòng trong ảnh phản chiếu). */
export function rocking(A) {
  const k = { x: 0, z: 0, vx: 0, vz: 0, ring: 0, n: 0 }, { update, hit, dip, reset } = A;
  A.hit = function (p) { hit.call(this, p); if (p > 0.3) k.ring = Math.min(1, k.ring + p * 0.8); }; A.dip = function (p) { dip.call(this, p); const a = ++k.n * 2.4, v = Math.min(0.2, p) * 0.9; k.vx += Math.cos(a) * v; k.vz += Math.sin(a) * v; k.ring = 1; };
  A.reset = function () { reset.call(this); k.x = k.z = k.vx = k.vz = k.ring = 0; };
  A.update = function (dt, real) { update.call(this, dt, real); const h = Math.min(dt, 0.03), lim = (v) => Math.max(-0.012, Math.min(0.012, v)); k.vx += (-k.x * 420 - k.vx * 5) * h; k.vz += (-k.z * 420 - k.vz * 5) * h; k.x = lim(k.x + k.vx * h); k.z = lim(k.z + k.vz * h); k.ring *= Math.exp(-dt * 5); this.u.uRock.value.set(k.x, k.z, 0); this.u.uRing.value = k.ring < 0.01 ? 0 : k.ring; };
}

const LITE_PROP = 'attribute vec3 aC; attribute float aK; varying vec3 vC; uniform vec3 uKeyD, uKeyC, uDimG; void main(){ vec3 N=normal, V=normalize(cameraPosition-position); if(dot(N,V)<0.) N=-N; vec3 R=reflect(-V,N); float df=max(dot(N,uKeyD),0.), me=step(1.5,aK); vec3 c=mix(aC*(vec3(.16,.19,.2)+uKeyC*df*.8),aC*(.20+.35*smoothstep(-.2,1.,R.y)),me)+uKeyC*pow(max(dot(R,uKeyD),0.),20.)*step(.5,aK)*.3; c*=mix(.42,1.,smoothstep(-1.1,.9,position.y)); vC=aK>3.5?min(sqrt(aC)*vec3(1.12,1.10,1.05),vec3(1.)):sqrt(clamp(c,0.,1.))*uDimG; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }';
const LITE_LEAF = 'attribute vec3 aC1; varying vec3 vC; uniform float uHop, uTime; uniform vec3 uKeyD, uKeyC, uDimG; void main(){ vec4 p=instanceMatrix*vec4(position,1.); p.y+=uHop*.5*abs(sin(aC1.r*90.+uTime*13.)); vec3 N=normalize(mat3(instanceMatrix)*normal); vC=sqrt(clamp(aC1*(vec3(.17,.2,.2)+uKeyC*abs(dot(N,uKeyD))*.75),0.,1.))*uDimG; gl_Position=projectionMatrix*viewMatrix*p; }';
/** Bậc nhẹ: lòng và mặt đất nằm trong tấm nướng; đồ vật và lá là hai lượt vẽ thay cho ba đám con quay. Trả { show(bật), dispose() }. */
export function liteSwap(A, sceneGeometry, bowl, propsGeo, leafOpt = []) {
  const old = A.crowd0 ||= A.crowd, geo0 = A.geo0 ||= A.bowl.geometry, others = A.group.children.filter((m) => /^crowd/.test(m.name)), mk = (vs) => new THREE.ShaderMaterial({ uniforms: A.u, vertexShader: vs, fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,1.); }', side: THREE.DoubleSide, toneMapped: false });
  const geo = sceneGeometry(false, bowl), props = new THREE.Mesh(propsGeo, mk(LITE_PROP)), lf = leaves(26, mk(LITE_LEAF), ...leafOpt); props.name = 'props'; A.group.add(props, lf);
  return { show(on) { props.visible = lf.visible = on; if (!on) return; A.bowl.geometry = geo; for (const m of others) m.visible = false; A.crowd = lf.userData.list; A.stir = stir; A.moving = 0; }, back() { A.bowl.geometry = geo0; for (const m of others) m.visible = true; A.crowd = old; A.stir = null; A.moving = 0; }, dispose() { if (A.bowl.geometry !== geo) geo.dispose(); } };
}
function liteChao(A, K, sceneGeometry) { return liteSwap(A, sceneGeometry, chaoBowl, propsGeometry(K, true)); }
/** Lòng chảo cùng chữ ký với bowlGeometry của arena.js, cho bậc nhẹ và tools/bake.html. */
export const chaoBowl = (rings, turns) => wokGeometry({ FY: bowlY(1.08) }, rings, turns);
export const metalBowl = (prof) => (rings, turns) => wokGeometry({ FY: bowlY(1.08) }, rings, turns, prof);
CHAO.bowl = chaoBowl;
