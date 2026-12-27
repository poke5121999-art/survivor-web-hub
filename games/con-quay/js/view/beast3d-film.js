// Đạo diễn chung cho hào quang linh thú: linh thú là KHÍ CỦA CON QUAY, không phải một toà nhà. Con quay và linh thú là một thân: khí dâng lên từ con quay, cuộn quanh nó, rồi cả hai cùng lao vào địch.
// Luật cỡ, máy quay, giờ giấc: xem docs/VIEW.md mục "Hào quang nhỏ"; đo bằng tools/aura.mjs.
//   const N = near({ hs, dur, path, body, fire })      hs: giây SIM từ `ult` tới cú trúng (nhịp của luật)   dur: giây THẬT muốn nó diễn ra (sim chạy nhanh hơn trong khoảng đó)
//     path(st, z, me)      đường của con quay mình lúc lao, z 0..1: từ st.P0 tới st.P1 (sát địch)
//     body(b, st, c)       dáng linh thú khung này. c: { now, dt, g (0..1 trồi lên), z (0..1 lao), hr (giây thật từ lúc trúng, âm là chưa), out (0..1 rã về lõi), me, foe }
//     fire(b, st, c)       nét gió: wake(...) bám đường lao; once(st, 'tên', điều kiện) rồi slash(b, st, a, giữa, c, {...})
//     grow                 lúc lao và trúng thân to thêm chừng này (c.big), rồi thu về
//     turn                 có số thì lao theo swoop(): vòng ra khoảng sân trống rồi ập vào, lệch thêm chừng ấy góc
//     calm                 con quay mình chạy vòng quanh địch quá nhanh: máy chỉ nhìn địch, chừa bán kính này
//     tall                 hào quang cao hơn tâm con quay mình chừng nào (để máy chừa chỗ)
//   def: play: N.play, shot: N.cam, cam: N.cam
import { cl, sm, mix, floorY } from './beast3d.js';
import { NS, Spirit3D, Crack } from './beast3d-spirit.js';
import { V, W, R as TOP } from './sigkit.js';
import { THREE } from './kit.js';
const { sin, cos, max, min, exp, abs, PI, hypot, atan2 } = Math, UPV = V(0, 1, 0), T1 = V(), T2 = V(), AX = V(), Q = new THREE.Quaternion(), LP = { x: 0, y: 0, z: 0 }, PX = new Float32Array(NS * 3);
export const filmState = () => ({ k: 1, stage: 0, right: 1, side: 1, yaw: 0, dir: V(1, 0, 0), cv: V(0, 0, 1), hd: V(1, 0, 0), hu: V(0, 1, 0), hx: V(), chest: V(), tail: V(), me: V(), vm: V(), P0: V(), P1: V(), fv: V(), jaw: 0, gl: 1, g: 0, dis: 0, rope: 0, sp: 0, str: 0, lt: 0, rh: 0, a0: 0, inn: 1, l0: 1, aa: 0, ab: 0, sx: 1, lim: 1, sw: 0, sx0: 9, y0: 0, y1: 1, cam: null, done: {} });
export const once = (st, k, on) => (on && !st.done[k] ? (st.done[k] = 1) : 0);
/** Catmull-Rom qua các mốc [x, y, z]: p 0..1, i trục. */
export const cr = (P, p, i) => { const N = P.length - 1, x = cl(p) * N, k = min(N - 1, Math.floor(x)), t = x - k, a = P[k > 0 ? k - 1 : 0][i], b = P[k][i], c = P[k + 1][i], d = P[k + 2 > N ? N : k + 2][i]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
/** Nửa thân sau thành bện cuộn quanh con quay: từ mốc j0 (hông) hạ xuống theo vòng rộng rồi chui vào lõi. o: { R bán kính vòng, turns, cw chiều, r0, r1 bán kính bện, y1 cao cuối so với lõi, heat } */
export function coilTail(b, me, j0, { R = 2, turns = 1.35, cw = 1, r0 = 0.6, r1 = 0.4, y1 = -0.1, w = 1 }) {
  const D = b.D, a = j0 * 4, x0 = D[a], y0 = D[a + 1], z0 = D[a + 2], a0 = atan2(z0 - me.z, x0 - me.x), N1 = NS - 1 - j0;
  for (let j = j0; j < NS; j++) { const t = (j - j0) / N1, an = a0 + cw * 2 * PI * turns * t, rr = R * (0.6 + 0.4 * sm(0, 0.3, t)) * (1 - 0.92 * sm(0.72, 1, t)), k = sm(0, 0.26, t) * w, q = j * 3, yy = mix(mix(D[j * 4 + 1], y0, w), me.y + y1, sm(0, 0.85, t) * w); PX[q] = mix(mix(D[j * 4], x0, w), me.x + cos(an) * rr, k); PX[q + 1] = yy; PX[q + 2] = mix(mix(D[j * 4 + 2], z0, w), me.z + sin(an) * rr, k); D[j * 4 + 3] = mix(D[a + 3], mix(r0, r1, t), sm(0, 0.2, t)) * (1 - 0.8 * sm(0.8, 1, t)); }
  for (let j = max(0, j0 - 6); j < j0; j++) { PX[j * 3] = D[j * 4]; PX[j * 3 + 1] = D[j * 4 + 1]; PX[j * 3 + 2] = D[j * 4 + 2]; }
  for (let k = 0; k < 6; k++) for (let i = 0; i < 3; i++) { let v0 = PX[(j0 - 5) * 3 + i]; for (let j = j0 - 4; j < NS - 1; j++) { const q = j * 3 + i, v = PX[q]; PX[q] = 0.25 * v0 + 0.5 * v + 0.25 * PX[q + 3]; v0 = v; } }
  for (let j = j0 - 4; j < NS; j++) { const p = (j - 1) * 3, c = min(NS - 1, j + 1) * 3, o = (NS + j) * 4, n = (NS * 2 + j) * 4; let tx = PX[p] - PX[c], ty = PX[p + 1] - PX[c + 1], tz = PX[p + 2] - PX[c + 2]; const l = hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; D[j * 4] = PX[j * 3]; D[j * 4 + 1] = PX[j * 3 + 1]; D[j * 4 + 2] = PX[j * 3 + 2]; D[o] = tx; D[o + 1] = ty; D[o + 2] = tz; let nx = D[n - 4], ny = D[n - 3], nz = D[n - 2]; const d = nx * tx + ny * ty + nz * tz; nx -= tx * d; ny -= ty * d; nz -= tz * d; const m = 1 / (hypot(nx, ny, nz) || 1); D[n] = nx * m; D[n + 1] = ny * m; D[n + 2] = nz * m; } // pháp tuyến chạy song song nên sợi không bị vặn
}
/** Cả thân tuột thành một dây xoáy quanh con quay rồi chui vào lõi. w: đã thành dây bao nhiêu, p: đã chui bao nhiêu. */
export function wrapHome(b, me, w, p, { R = 1.2, H = 1.05, r = 0.1, cw = 1 } = {}) {
  const D = b.D, st = b.st;
  for (let j = 0; j < NS; j++) { const u = j / (NS - 1), q = j * 3, a = st.a0 + cw * (u * PI * 3.4 + p * 6), h = (1 - u) * (1 - p), rr = R * (0.35 + 0.65 * h) * (1 - 0.8 * p); PX[q] = mix(D[j * 4], me.x + cos(a) * rr, w); PX[q + 1] = mix(D[j * 4 + 1], me.y + 0.1 + H * h, w); PX[q + 2] = mix(D[j * 4 + 2], me.z + sin(a) * rr, w); D[j * 4 + 3] = mix(D[j * 4 + 3], r * (1 - 0.6 * u) * (1 - p * p), w); }
  for (let j = 0; j < NS; j++) { const a = max(0, j - 1) * 3, c = min(NS - 1, j + 1) * 3, o = (NS + j) * 4, n = (NS * 2 + j) * 4; let tx = PX[a] - PX[c], ty = PX[a + 1] - PX[c + 1], tz = PX[a + 2] - PX[c + 2]; const l = hypot(tx, ty, tz); D[j * 4] = PX[j * 3]; D[j * 4 + 1] = PX[j * 3 + 1]; D[j * 4 + 2] = PX[j * 3 + 2]; if (l < 1e-4) continue; D[o] = tx / l; D[o + 1] = ty / l; D[o + 2] = tz / l; D[n] = mix(D[n], 0, w); D[n + 1] = mix(D[n + 1], 1, w); D[n + 2] = mix(D[n + 2], 0, w); }
}
/** Thân là dây đuổi theo đầu: H là chỗ đầu phải tới, len dài thân. Gọi nhiều lần mỗi khung khi đầu bay nhanh. K: Float32Array(NS*3) giữ dây. */
export function follow(K, H, len, jump) {
  const s = len / (NS - 1); if (jump) { for (let j = 0; j < NS; j++) { K[j * 3] = H.x; K[j * 3 + 1] = H.y - j * 1e-3; K[j * 3 + 2] = H.z; } return; } K[0] = H.x; K[1] = H.y; K[2] = H.z;
  for (let j = 1; j < NS; j++) { const a = j * 3, p = a - 3, x = K[a] - K[p], y = K[a + 1] - K[p + 1], z = K[a + 2] - K[p + 2], l = hypot(x, y, z); if (l > s) { const k = s / l; K[a] = K[p] + x * k; K[a + 1] = K[p + 1] + y * k; K[a + 2] = K[p + 2] + z * k; } }
}
export const make = (id, o, opt) => { const b = new Spirit3D(id, o, opt); b.crack = new Crack(o.def.soul, opt.lite, b.u); b.crack.warm(floorY, W * 0.99); b.group.add(b.crack.m); return b; }; // vết nứt có sẵn từ lúc nạp để không dịch shader giữa trận
/** Bù xa gần: con quay bật lên sát ống kính hay lùi tận góc xa thì linh thú vẫn chiếm chừng ấy khung hình. 4,6 là nửa bề cao khung (đơn vị sân) lúc đánh thường. */
const fit = (b, bf) => { const cam = bf.cam, h = Math.tan((cam.fov * PI) / 360) * cam.position.distanceTo(b.st.me); return min(1.12, max(0.7, min(h, h * cam.aspect * 0.9) / 4.6)); };
/** Linh thú đang chiếm từ đâu tới đâu theo bề cao khung (0 đáy, 1 đỉnh). Quá TALL thì thân tự thu lại, nét gió và nhát trúng cũng bị xén cho lọt trong khoảng ấy. */
let TALL = 0.29; const S0 = V(), sy = (st, p) => S0.copy(p).project(st.cam).y / 2 + 0.5;
function span(b, cam, dt, small) { TALL = small ? 0.255 : 0.29; // màn điện thoại: nét dày hơn nên thân phải thấp hơn
 
  const st = b.st, D = b.D, h = 2 * Math.tan((cam.fov * PI) / 360) * cam.position.distanceTo(st.me); st.cam = cam; let y0 = 9, y1 = -9; const add = (x, y, z, q) => { const v = sy(st, T2.set(x, y, z)); y0 = min(y0, v - q / h); y1 = max(y1, v + q / h); };
  for (let j = 0; j < NS; j += 5) if (D[j * 4 + 3] > 0.02 && D[(NS + j) * 4 + 3] > 0.15) add(D[j * 4], D[j * 4 + 1], D[j * 4 + 2], D[j * 4 + 3] * 1.2); add(st.hx.x, st.hx.y, st.hx.z, 0.35); add(st.me.x, st.me.y, st.me.z, 0.25);
  st.y0 = y0; st.y1 = y1; const e = y1 - y0; if (st.rope < 0.1 && dt > 0) { const w = max(0.55, min(1, (st.lim * TALL * 0.92) / max(e, 0.01))); st.lim += (w - st.lim) * min(1, dt * (w < st.lim ? 45 : 10)); } // thu nhanh, nở chậm
}
/** Nhát gió đã xén: hai đầu không vươn ra ngoài khoảng cao cho phép. */
const K0 = V(), K1 = V(), K2 = V(), K3 = V();
export function slash(b, st, a, m, c, o) {
  const mid = (st.y0 + st.y1) / 2, lo = min(st.y0, mid - TALL / 2), hi = max(st.y1, mid + TALL / 2), ym = min(hi, max(lo, sy(st, m))), clip = (p, out) => { const y = sy(st, p), t = y > hi ? (y - hi) / max(1e-3, y - ym) : y < lo ? (lo - y) / max(1e-3, ym - y) : 0; return out.lerpVectors(p, m, min(0.95, t)); };
  clip(a, K0); clip(c, K2); K1.copy(m).addScaledVector(K3.copy(a).add(c).sub(K0).sub(K2), -0.25); b.wind.cut(K0, K1, K2, o);
}
const END = { full: 0.62, slim: 0.42 }; // giây thật từ lúc trúng tới lúc khí chìm hết vào lõi
function begin(b, bf, U) {
  const st = b.st, fx = bf.fx, me = fx.topPos(U.side), foe = fx.foePos(U.side); Object.assign(st, { stage: 0, jaw: 0.08, gl: 1, g: 0, dis: 0, rope: 0, sp: 0, str: 0, lt: 0, lim: 1, done: {} }); st.yaw = bf.view?.c?.yaw || 0; st.sx0 = 9; st.sw = 0; st.me.copy(me); st.P0.copy(me); st.fv.copy(foe); st.hx.copy(me);
  const u = b.u; u.uOp.value = 0; u.uDis.value = 0; u.uAll.value = 1; u.uEy.value = 1; u.uBurst.value = u.uRun.value = u.uWind.value = u.uTK.value = u.uIn.value = 0; u.uBody.value = 1; u.uStar.value.w = 0; b.wind.clear(); face(b, bf, U); b.show(); U.b3 = b;
}
/** Hướng tới địch, địch ở bên nào của khung, và hướng ngang về phía máy. */
function face(b, bf, U) { const st = b.st, f = st.fv, x = f.x - st.P0.x, z = f.z - st.P0.z, l = hypot(x, z) || 1, y = st.yaw; st.dir.set(x / l, 0, z / l); st.right = x * cos(y) - z * sin(y) >= 0 ? 1 : -1; st.cv.set(-st.dir.z, 0, st.dir.x); st.side = 1; if (st.cv.x * sin(y) + st.cv.z * cos(y) < 0) { st.cv.multiplyScalar(-1); st.side = -1; } }
/** Màn hiện hình: chép nguyên dáng đang đứng trên con quay, phóng to và nhấc ra khoảng trống phía trên, phía sau hai con quay (nhìn từ máy). show: { h: cao bao nhiêu phần khung, w: rộng tối đa, ku, kr: cánh, đuôi, râu loè ra ngoài xương sống bao nhiêu lần }. Ô thoáng (uW) giữ hai con quay sạch. */
const GA = V(), GB = V(), GC = V(), GO = V(), RX = V(), UY = V(), FW = V(), CN = V(), TG = V(), NP = V();
function lift(b, bf, st, U, c, { h = 0.5, w = 0.44, ku = 1.25, kr = 1.25, thin = 0.85, fine = 1, bold = 1, ks = 1, fs = 0.22, dy = 0 }) {
  if ((bf.view?.h || 1080) < 560) ku *= ks; const cam = bf.cam, e = cam.matrixWorld.elements, D = b.D, me = c.me, k = st.sw, tn = Math.tan((cam.fov * PI) / 360), asp = cam.aspect, wide = asp > 1; RX.set(e[0], e[1], e[2]); UY.set(e[4], e[5], e[6]); FW.set(-e[8], -e[9], -e[10]); let a0 = 9, a1 = -9, b0 = 9, b1 = -9;
  const add = (x, y, z, q) => { x -= me.x; y -= me.y; z -= me.z; const r = x * RX.x + y * RX.y + z * RX.z, u = x * UY.x + y * UY.y + z * UY.z; a0 = min(a0, r - q); a1 = max(a1, r + q); b0 = min(b0, u - q); b1 = max(b1, u + q); };
  for (let j = 0; j < NS; j += 3) if (D[j * 4 + 3] > 0.02) add(D[j * 4], D[j * 4 + 1], D[j * 4 + 2], D[j * 4 + 3]); add(st.hx.x, st.hx.y, st.hx.z, 0.3);
  const far = 0.6 * cam.position.distanceTo(me), H = 2 * tn * far, s = min((h * H) / (ku * (b1 - b0)), ((wide ? w : 0.84) * H * asp) / (kr * (a1 - a0))), ny = (asp > 2 ? 0.8 : wide ? 0.865 : 0.84) - dy - 0.5 * ((s * ku * (b1 - b0)) / H), hw = (0.5 * s * kr * (a1 - a0)) / (H * asp);
  if (st.sx0 > 8) { let best = 1e9; for (let i = 0; i <= 12; i++) { const ed = wide ? 0.115 : 0.03, x = hw + ed + (i / 12) * max(0, 1 - 2 * ed - 2 * hw); /* chừa hai cột món ở mép */ let q = 0; for (let n = 0; n < 2; n++) { const p = NP.copy(bf.fx.topPos(n)).project(cam), px = p.x / 2 + 0.5, py = p.y / 2 + 0.5, dx = max(0, 1 - abs(px - x) / (hw + 0.07)), dy = max(0, 1 - abs(py - ny) / 0.4); q += 0.55 * dx * dy; if (n === U.side) q += 1.1 * abs(px - x); } if (wide && (U.side ? x > 0.6 : x < 0.4)) q += 0.25; if (q < best) { best = q; st.sx0 = x; } } } // chỗ ít đè con quay nhất, gần chủ nó, tránh dải tên
  const small = (bf.view?.h || 1080) < 560; b.u.uWk.value = (b.def.thin ?? 0.8) * mix(1, small ? 1 : thin, k); b.u.uFine.value = mix(1, small ? fs : fine, k); b.u.uBold.value = mix(1, small ? 2.1 : bold, k); // màn điện thoại: nét trong lùi, nét viền dày
  if (k > 0.98 && c.now - (st.tie || -9) > 0.04) { st.tie = c.now; GA.copy(me); GA.y += 0.35; GC.copy(st.shC); GB.lerpVectors(GA, GC, 0.5).addScaledVector(UY, -0.09 * GA.distanceTo(GC)); b.wind.cut(GA, GB, GC, { w: 5, life: 0.12, run: 0, top: 1 }); } // sợi sáng mảnh nối linh thú với con quay của nó
  CN.copy(me).addScaledVector(RX, (a0 + a1) / 2).addScaledVector(UY, (b0 + b1) / 2); TG.copy(cam.position).addScaledVector(FW, far).addScaledVector(RX, (2 * st.sx0 - 1) * tn * asp * far).addScaledVector(UY, (2 * ny - 1) * tn * far); NP.lerpVectors(CN, TG, k); const z = mix(1, s, k), mv = (o, i) => { o[i] = NP.x + (o[i] - CN.x) * z; o[i + 1] = NP.y + (o[i + 1] - CN.y) * z; o[i + 2] = NP.z + (o[i + 2] - CN.z) * z; };
  for (let j = 0; j < NS; j++) { mv(D, j * 4); D[j * 4 + 3] *= z; } for (let i = NS * 12; i < D.length; i += 12) if (D[i + 3] > 0) { mv(D, i); D[i + 3] *= z; } for (const p of [st.hx, st.chest]) p.sub(CN).multiplyScalar(z).add(NP); { const o = (st.shC ||= V()); let q = 1e9; for (let j = 12; j < NS - 4; j += 4) { if (D[j * 4 + 3] < 0.02) continue; T1.set(D[j * 4], D[j * 4 + 1], D[j * 4 + 2]); const l = T1.distanceToSquared(me); if (l < q) { q = l; o.copy(T1); } } } /* sợi nối bám chỗ thân gần con quay nhất, không vắt ngang mặt */
}
/** Ô thoáng của từng con quay trên màn. */
function clear(b, bf, k) { const cam = bf.cam, tn = Math.tan((cam.fov * PI) / 360); for (let n = 0; n < 2; n++) { const w = b.u[n ? 'uW1' : 'uW0'].value, t = bf.fx.top(n), p = bf.fx.topPos(n); NP.copy(p).project(cam); w.set(NP.x / 2 + 0.5, NP.y / 2 + 0.5, (0.5 * TOP * 1.12 * (t?.sc || 1)) / (tn * cam.position.distanceTo(p)), t && t.visible !== false ? k : 0); } }
export const near = ({ hs, dur, path, body, fire, lean = 0.5, gap: gap0 = 1.72, size = 0.45, back = 0.12, grow = 0.25, turn = null, calm = 0, tall = 1.8, show = {} }) => {
  const c = { big: 1, now: 0, dt: 0, g: 0, z: 0, hr: -1, out: 0, me: null, foe: null, first: true };
  function play(b, bf, U, now, dt) {
    const st = b.st, fx = bf.fx, gap = gap0 * (0.4 + 0.3 * ((fx.top(U.side)?.sc || 1) + (fx.top(1 - U.side)?.sc || 1))), own = fx.top(U.side), real = fx.topPos(U.side), foe = fx.foePos(U.side), t = now - U.t0; if (t < 0) return; const first = (U.first ??= false), T = (U.T ??= 0.1); if (U.b3 !== b) begin(b, bf, U); U.hs = hs; U.dur = first ? dur : dur * 1.1;
    const me = st.me; c.now = now; c.dt = dt; c.first = first; c.g = first ? sm(0.2, 0.42, t) : sm(0, 1, cl(t / (T + 0.1))); st.sw = first && U.phase < 2 ? sm(0.26, 0.45, t) * (1 - sm(T - 0.13, T, t)) : 0; c.foe = foe; c.me = me; c.hr = -1; c.out = 0; st.g = c.g; T1.copy(me);
    if (U.phase < 2) { st.fv.copy(foe); st.P0.copy(real); face(b, bf, U); me.copy(real); me.y += 0.12 * sin(PI * c.g); c.z = 0; }
    else if (U.phase === 2) { if (st.stage < 2) { st.stage = 2; if (turn !== null) approach(st, foe, turn, true, 0); bf._cue('ult-hush', U.side, b.id); } c.z = cl((U.sim || 0) / hs); st.fv.copy(foe); if (turn !== null && c.z < 0.6) approach(st, foe, turn, false, dt); touch(st, foe, gap); path(st, c.z, me); me.y = max(me.y, floorY(me.x, me.z) + 0.6); { const l = hypot(me.x - foe.x, me.z - foe.z); if (l < gap * 0.92) me.y = max(me.y, foe.y + 1.5 * (1 - l / gap)); } } // sát thành hết chỗ lùi thì nhảy qua đầu địch, không lồng vào nó
    else { if (st.stage < 9) { st.stage = 9; st.fv.copy(U.hit); touch(st, U.hit, gap); path(st, 1, me); st.P1.copy(me); st.rh = fx.real || 0; st.a0 = atan2(st.hx.z - me.z, st.hx.x - me.x); hit(b, bf, U, first); }
      const hr = (c.hr = (fx.real || 0) - st.rh), E = first ? END.full : END.slim, w = sm(back, back + 0.26, hr); c.z = 1; c.out = cl((hr - (first ? 0.14 : 0.06)) / (E - (first ? 0.14 : 0.06))); me.lerpVectors(st.P1, real, w); me.y += 0.7 * sin(PI * w); if (hr > E) { b.hide(); bf._end(U, U.s); return; } }
    if (dt > 0) st.vm.copy(me).sub(T1).divideScalar(max(dt, 1e-3));
    if (own?.model?.group) own.model.group.visible = true; if (own?.group && U.phase >= 1) { own.group.position.copy(me); const k = c.hr < 0 ? lean * sm(0.05, 0.4, c.z) : lean * (1 - sm(0, 0.2, c.hr)); if (k > 0.01) own.group.quaternion.premultiply(Q.setFromAxisAngle(AX.set(st.dir.z, 0, -st.dir.x), k)); fx.arena?.setTop?.(U.side, me, TOP * 1.02 * (own.sc || 1), own.ring, own.coreC); { const h = max(0, me.y - floorY(me.x, me.z) - 0.74), sc = own.sc || 1; fx.arena?.setTouch?.(U.side, me.x, me.z, TOP * 0.62 * sc * (1 + 0.25 * h), 0.8 * (1 - sm(0, 1.8, h))); } /* bóng sát sàn theo con quay đang được dời, không thì nó nằm lại chỗ cũ như một cái lỗ */ }
    c.big = (1 + grow * sm(0.1, 0.55, c.z) * (1 - sm(0, 0.5, c.out))) * fit(b, bf) * st.lim; st.sp = c.hr < 0 ? sm(0.3, 0.7, c.z) : 1 - sm(0, 0.2, c.hr); b.u.uWk.value = b.def.thin ?? 0.8; b.u.uFine.value = b.u.uBold.value = 1; st.dis = sm(0, 0.7, c.out); st.rope = sm(0, 0.4, c.out);
    body(b, st, c); if (st.sw > 0) lift(b, bf, st, U, c, show); if (st.rope > 0) wrapHome(b, me, st.rope, sm(0.25, 1, c.out), { cw: st.side }); if (!st.sw) span(b, bf.cam, dt, (bf.view?.h || 1080) < 560); fire?.(b, st, c); finish(b, bf, U, st, c, size);
  }
  /** Máy trận đứng yên: giữ hướng, không tiến lại; chỉ lùi vừa đủ cho vành sân không lọt khỏi mép trái, phải, trên và cả con quay lẫn hào quang nằm trọn trong khung. */
  function cam(b, bf, U, g) {
    const v = bf.view, k0 = v.c, m = bf.fx.foePos(U.side), wild = calm && U.phase >= 2 && b.st.rope < 0.5, me = wild ? m : U.b3 === b ? b.st.me : bf.fx.topPos(U.side), bk = v.backK || 1, C = (U.cam0 ||= { lx: k0.lx, ly: k0.ly, lz: k0.lz, yaw: k0.yaw, pitch: k0.pitch, dist: k0.dist * bk }), k = sm(0, 0.35, bf.fx.time - U.t0), a = v.cam3.aspect, tn = Math.tan((v.c.fov * PI) / 360), wide = a > 1;
    g.lx = mix(C.lx, wide ? (me.x + m.x) * 0.2 : (me.x + m.x) * 0.5, 0.5 * k); g.lz = mix(C.lz, (me.z + m.z) * 0.2, 0.5 * k); g.ly = C.ly; g.yaw = C.yaw; g.pitch = C.pitch - 0.03 * k; const cy = cos(g.yaw), sy = sin(g.yaw), cp = cos(g.pitch), sp = sin(g.pitch);
    const see = (x, y, z, r, up) => { const X = abs((x - g.lx) * cy - (z - g.lz) * sy) + r, Z = (x - g.lx) * sy + (z - g.lz) * cy, Y = y - g.ly, d = Z * cp + Y * sp; return max(X / (tn * a) + d, (Y * cp - Z * sp + up) / tn + d); };
    let need = 0; for (let i = 0; i < 24; i++) { const q = (i / 24) * 2 * PI; need = max(need, see(cos(q) * 7.9, 2.6, sin(q) * 7.9, wide && a > 2 ? 0.9 : 0.55, 0.3)); } need = min(need, C.dist * (wide ? 1.3 : 1.05)); for (const p of [me, m]) need = max(need, see(p.x, p.y, p.z, wild ? calm : 1.6, p === me ? tall : 1.1), min(C.dist * 1.35, 0.9 * C.dist + ((p.x - g.lx) * sy + (p.z - g.lz) * cy) * cp + (p.y - g.ly) * sp)); /* vế sau: con nào bật lên gần ống kính cũng không phình quá một phần mười */ g.dist = max(need, C.dist * 0.97);
    if (U.first && U.phase < 2) { const lim = 0.3 * tn * g.dist; let up = 0; for (const p of [me, m]) up = max(up, (p.y - g.ly + 1.2) * cp - ((p.x - g.lx) * sy + (p.z - g.lz) * cy) * sp); if (up > lim) g.ly += min((up - lim) / cp, 2.4); } // dải tên chiêu ở trên: đưa hai con quay xuống dưới nó
    // mép dưới của vành: lúc trước chiêu còn trong khung thì giữ nó trong khung, kể cả khi vừa nhường chỗ cho dải tên
    const low = () => { let w = 0; for (let i = 0; i < 24; i++) { const q = (i / 24) * 2 * PI, Z = (cos(q) * 7.9 - g.lx) * sy + (sin(q) * 7.9 - g.lz) * cy, Y = 2.6 - g.ly; w = max(w, (Z * sp - Y * cp + (a > 2 ? 0.7 : 0.35)) / tn + Z * cp + Y * sp); } return w; };
    if (C.low === undefined) { const o = [g.lx, g.ly, g.lz]; g.lx = C.lx; g.ly = C.ly; g.lz = C.lz; C.low = low() <= C.dist * 1.2; [g.lx, g.ly, g.lz] = o; } if (C.low) g.dist = max(g.dist, min(low(), C.dist * 1.3)); g.dist /= bk;
  }
  return { play, cam };
};
/** Gió xé: con quay lao tới đâu, nét bám đúng quãng nó vừa bay tới đó. o: các chỗ lệch khỏi trục bay [ngang, cao, bề rộng px]; step: quãng bay giữa hai lượt nét. */
export function wake(b, st, me, o, { step = 1.1, life = 0.22 } = {}) {
  const W0 = (st.w0 ||= V()), W1 = (st.w1 ||= V()); if (once(st, 'wake', 1)) { W0.copy(me); W1.copy(me); return; } if (W1.distanceTo(me) < step) return;
  GB.copy(W1).multiplyScalar(2).addScaledVector(W0, -0.5).addScaledVector(me, -0.5); T1.copy(me).sub(W1).normalize(); T2.set(-T1.z, 0, T1.x); if (T2.lengthSq() < 0.05) T2.copy(st.cv); T2.normalize(); if (T2.dot(st.cv) < 0) T2.multiplyScalar(-1);
  for (let i = 0; i < o.length; i++) { const [sd, hi, w] = o[i]; GO.copy(T2).multiplyScalar(sd); GO.y += hi; slash(b, st, GA.copy(W0).add(GO), GC.copy(GB).add(GO), AX.copy(me).addScaledVector(GO, 0.75).addScaledVector(T1, 0.5), { w, life: life * (1 - 0.12 * (i % 3)), delay: 0.012 * (i % 3) }); }
  W0.copy(W1); W1.copy(me);
}
/** Chọn hướng ập vào: lao ngang màn hình từ bên còn nhiều sân, để quãng lao và nét gió nằm trên nền sân chứ không khuất sau thành. Địch còn chạy nên chỉnh dần tới khi vòng xong. first: khung đầu của cú lao. */
function approach(st, f, turn, first, dt) {
  if (first) { const c = cos(st.yaw), s = sin(st.yaw), fx = f.x * c - f.z * s, px = st.P0.x * c - st.P0.z * s; st.sx = abs(fx) > 1.6 ? (fx > 0 ? -1 : 1) : px > fx ? 1 : -1; const a = atan2(st.dir.z, st.dir.x), q = near0(st, f) - a; st.inn = atan2(sin(q), cos(q)) >= 0 ? 1 : -1; st.l0 = hypot(st.P0.x - f.x, st.P0.z - f.z); st.aa = a + PI; st.ab = st.aa; }
  let q = near0(st, f) - st.aa + PI; q = atan2(sin(q), cos(q)); if (q * st.inn < -0.6) q += 2 * PI * st.inn; const b = st.aa + st.inn * min(abs(q), 2.4) + turn * st.inn; st.ab = first ? b : st.ab + max(-5 * dt, min(5 * dt, b - st.ab));
  const h = st.ab - PI; st.dir.set(cos(h), 0, sin(h)); st.cv.set(-st.dir.z, 0, st.dir.x); st.side = 1; if (st.cv.x * sin(st.yaw) + st.cv.z * cos(st.yaw) < 0) { st.cv.multiplyScalar(-1); st.side = -1; }
}
/** Góc muốn lao tới: ngang màn hình (thấy linh thú nghiêng mình), từ bên còn nhiều sân (st.sx), chếch về phía máy một chút. */
const near0 = (st, f) => { const s = sin(st.yaw), c = cos(st.yaw); return atan2(f.z * 0.3 + s * st.sx * 1.7 - c * 0.75, f.x * 0.3 - c * st.sx * 1.7 - s * 0.75); };
/** Đường lượn quanh địch: từ chỗ đang đứng vòng ra khoảng trống ở cự ly far, xong ở mốc z1 thì ập vào, càng gần càng nhanh. Chỉ đặt x, z. */
export function swoop(st, z, me, far, z1 = 0.5, pw = 2.2) { const f = st.fv, a = mix(st.aa, st.ab, sm(0, z1 + 0.15, z)), gap = hypot(st.P1.x - f.x, st.P1.z - f.z), r = mix(mix(st.l0, far, sm(0, z1, z)), gap, cl((z - z1) / (1 - z1)) ** pw); me.x = f.x + cos(a) * r; me.z = f.z + sin(a) * r; const R = hypot(me.x, me.z); if (R > 6.4) { me.x *= 6.4 / R; me.z *= 6.4 / R; } }
/** Chỗ con quay mình chạm địch: sát mép nó, phía mình lao tới. */
const touch = (st, f, gap) => { st.P1.set(f.x - st.dir.x * gap, 0, f.z - st.dir.z * gap); st.P1.y = floorY(st.P1.x, st.P1.z) + 0.74; };
/** Cú trúng: nứt sàn không rộng quá hai con quay, sao nóng ngay chỗ chạm. */
function hit(b, bf, U, first) { const h = U.hit; b.crack.fire(bf.fx, h.x, h.z, first ? 2.5 : 2, floorY, W * 0.99); b.u.uStar.value.set(h.x - b.st.dir.x * 1.05, h.y + 0.45, h.z - b.st.dir.z * 1.05, 0.5); }
/** Phần chung cuối mỗi khung: uniform, đèn nhỏ, và hai con quay không kéo vệt riêng. */
function finish(b, bf, U, st, c, size) {
  const fx = bf.fx, u = b.u, view = bf.view, { now, hr, me } = c, live = 1 - sm(0.2, 1, c.out), foe = view?.S?.[1 - U.side];
  if (view && U.phase >= 2) { view.quiet = view.time + 0.12; for (const s of view.S || []) if (s?.wd) s.wd.hush = view.time + 0.1; if (c.z > 0.3 && foe?.model?.setBlur) { foe.blur = 0; foe.model.setBlur(0); } }
  u.uSz.value = size; u.uDraw.value = sm(0, 1, c.g); u.uDis.value = st.dis; u.uGl.value = st.gl; u.uSq.value = 0; u.uBone.value = 0.5; u.uRope.value = st.rope; u.uMaw.value = cl(st.jaw * 1.9 - 0.15) * live * (b.def.maw || 1); u.uCore.value.copy(me); u.uFun.value.set(me.x, me.z, me.y - 0.4, 0); u.uMid.value.set(st.chest.x, st.chest.y, st.chest.z, 0);
  u.uTip.value.set(me.x, me.y - 0.25, me.z, 0.5); u.uTip4.value = 0.45 * c.g * live; u.uHx.value.x = st.stage < 2 ? sm(0, 0.3, c.g) * (1 - sm(0.6, 1, c.g)) : 0; u.uGain.value = (b.def.gain || 1) * (1 + 0.55 * st.sp); if (u.uStar.value.w > 0) u.uStar.value.w = hr < 0 ? 0 : min(2, 0.5 + hr / 0.1); b.wind.set(fx.real || 0); b.flush(now, bf.cam);
  clear(b, bf, U.phase < 2 && c.first ? 0.94 : mix(0.94, b.def.win || 0.62, c.first ? sm(0, 0.2, c.z) : 1)); const pw = c.g * live * (1 - 0.85 * st.sw), l = b.def.lamp; LP.x = st.chest.x; LP.y = max(1.2, st.chest.y); LP.z = st.chest.z; fx.arena?.setLight?.(5, LP, l, 4.2, (b.lite ? 0.35 : 4.5) * (b.def.lampK || 1) * pw); if (now > st.lt && pw > 0.1) { st.lt = now + 0.07; fx.light(st.chest, { color: b.def.lampHex, r: 3.6, k: 0.35 * (b.def.lampK || 1) * pw, life: 0.16 }); }
}
