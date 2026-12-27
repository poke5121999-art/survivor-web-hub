// Đạo diễn chung của chiêu cuối: con quay mình và linh thú là một; lần tung đầu của mỗi bên là một màn lớn (dải mắt, tranh mọc lên, đánh từ trên xuống), các lần sau nhỏ và nhanh. Tranh và máy của màn lớn: beast2d.js. Giờ giấc: js/data/banner.js. Đo bằng tools/aura.mjs, luật ở docs/VIEW.md.
//   const N = near({ hs, dur, path, fire, lead, camBig })      hs: giây SIM từ `ult` tới cú trúng (nhịp của luật)   dur: giây THẬT muốn nó diễn ra (sim chạy nhanh hay chậm lại đúng trong khoảng đó)
//     path(st, z, me)      đường của con quay mình lúc lao, z 0..1: từ st.P0 tới st.P1 (sát địch)
//     lead(b, bf, U, st, c)  đặt tranh khung này. c: { now, dt, g (0..1 trồi lên), z (0..1 lao), hr (giây thật từ lúc trúng, âm là chưa), out (0..1 tan), me, foe, first }
//     fire(b, st, c)       nét gió: wake(...) bám đường lao; once(st, 'tên', điều kiện) rồi slash(b, st, a, giữa, c, {...})
//     turn                 có số thì lao theo swoop(): vòng ra khoảng sân trống rồi ập vào, lệch thêm chừng ấy góc
//     calm                 con quay mình chạy vòng quanh địch quá nhanh: máy chỉ nhìn địch, chừa bán kính này
//     camBig               máy của màn lớn; trả false là hết phần của nó, về máy trận
import { BAN, BIGT } from '../data/banner.js';
import { V, W, R as TOP, cl, sm, mix, floorY } from './sigkit.js';
import { THREE } from './kit.js';
const { sin, cos, max, min, abs, PI, hypot, atan2 } = Math, T1 = V(), T2 = V(), AX = V(), GA = V(), GB = V(), GC = V(), GO = V(), NP = V(), Q = new THREE.Quaternion(), LP = { x: 0, y: 0, z: 0 };
export const filmState = () => ({ stage: 0, right: 1, side: 1, yaw: 0, dir: V(1, 0, 0), cv: V(0, 0, 1), chest: V(), me: V(), P0: V(), P1: V(), fv: V(), sp: 0, lt: 0, rh: 0, inn: 1, l0: 1, aa: 0, ab: 0, sx: 1, sw: 0, y0: 0, y1: 1, cam: null, done: {} });
export const once = (st, k, on) => (on && !st.done[k] ? (st.done[k] = 1) : 0);
/** Nhát gió: hai đầu không vươn quá một khoảng cao quanh hai con quay. */
const TALL = 0.29, S0 = V(), sy = (st, p) => S0.copy(p).project(st.cam).y / 2 + 0.5, K0 = V(), K1 = V(), K2 = V(), K3 = V();
export function slash(b, st, a, m, c, o) {
  const mid = (st.y0 + st.y1) / 2, lo = min(st.y0, mid - TALL / 2), hi = max(st.y1, mid + TALL / 2), ym = min(hi, max(lo, sy(st, m))), clip = (p, out) => { const y = sy(st, p), t = y > hi ? (y - hi) / max(1e-3, y - ym) : y < lo ? (lo - y) / max(1e-3, ym - y) : 0; return out.lerpVectors(p, m, min(0.95, t)); };
  clip(a, K0); clip(c, K2); K1.copy(m).addScaledVector(K3.copy(a).add(c).sub(K0).sub(K2), -0.25); b.wind.cut(K0, K1, K2, o);
}
const END = 0.42; // giây thật từ lúc trúng tới lúc tan hết (các lần sau)
function begin(b, bf, U) {
  const st = b.st, fx = bf.fx, me = fx.topPos(U.side); Object.assign(st, { stage: 0, sp: 0, lt: 0, sw: 0, done: {} }); st.yaw = bf.view?.c?.yaw || 0; st.me.copy(me); st.P0.copy(me); st.fv.copy(fx.foePos(U.side)); b.wind.clear(); face(U, st); b.show(); U.b3 = b;
}
/** Hướng tới địch, địch ở bên nào của khung, và hướng ngang về phía máy. */
function face(U, st) { const f = st.fv, x = f.x - st.P0.x, z = f.z - st.P0.z, l = hypot(x, z) || 1, y = st.yaw; st.dir.set(x / l, 0, z / l); st.right = x * cos(y) - z * sin(y) >= 0 ? 1 : -1; st.cv.set(-st.dir.z, 0, st.dir.x); st.side = 1; if (st.cv.x * sin(y) + st.cv.z * cos(y) < 0) { st.cv.multiplyScalar(-1); st.side = -1; } }
/** Ô thoáng của từng con quay trên màn. */
function clear(b, bf, U, k, mine) { const cam = bf.cam, tn = Math.tan((cam.fov * PI) / 360); for (let n = 0; n < 2; n++) { const w = b.u[n ? 'uW1' : 'uW0'].value, t = bf.fx.top(n), p = n === mine ? b.st.me : bf.fx.topPos(n); /* con quay mình được vẽ ở st.me, có lúc xa chỗ thật của luật */ NP.copy(p).project(cam); w.set(NP.x / 2 + 0.5, NP.y / 2 + 0.5, (0.5 * TOP * (U.big ? 1 : 1.3) * (t?.sc || 1)) / (tn * cam.position.distanceTo(p)), t && t.visible !== false ? k * (n === mine || !U.big ? 1 : 1 - 0.9 * (U.grip || 0)) : 0); if (n !== mine) b.u.uFw.value.copy(w); } }
export const near = ({ hs, dur, path, fire, lead, camBig, lean = 0.5, gap: gap0 = 1.72, back = 0.08, turn = null, calm = 0, tall = 1.8 }) => {
  const c = { now: 0, dt: 0, g: 0, z: 0, hr: -1, out: 0, me: null, foe: null, first: true };
  function play(b, bf, U, now, dt) {
    const st = b.st, fx = bf.fx, gap = gap0 * (0.4 + 0.3 * ((fx.top(U.side)?.sc || 1) + (fx.top(1 - U.side)?.sc || 1))), own = fx.top(U.side), real = fx.topPos(U.side), foe = fx.foePos(U.side), t = now - U.t0; if (t < 0) return; const T = (U.T ??= 0.1); if (U.b3 !== b) begin(b, bf, U); U.hs = hs; U.dur = U.big ? BIGT.dash : dur * 1.1;
    const me = st.me; { const sh = U.big ? T * BIGT.show / (BIGT.show + BAN.full) : 0; U.tb = U.big ? (t - T + sh) * (BIGT.show / sh) : t; } // tb: giờ của màn hiện hình, 0 lúc dải mắt vừa hết
    c.now = now; c.dt = dt; c.first = U.big; c.g = U.big ? sm(0, 0.28, U.tb) : sm(0, 1, cl(t / (T + 0.1))); st.sw = U.big && U.phase < 2 ? sm(0, 0.12, U.tb) : 0; c.foe = foe; c.me = me; c.hr = -1; c.out = 0; T1.copy(me);
    if (U.phase < 2) { st.fv.copy(foe); st.P0.copy(real); face(U, st); me.copy(real); me.y += 0.12 * sin(PI * c.g); c.z = 0; }
    else if (U.phase === 2) { if (st.stage < 2) { st.stage = 2; if (turn !== null) approach(st, foe, turn, true, 0); bf._cue('ult-hush', U.side, b.id); } c.z = cl((U.sim || 0) / hs); st.fv.copy(foe); if (turn !== null && c.z < 0.6) approach(st, foe, turn, false, dt); touch(st, foe, gap); path(st, c.z, me); me.y = max(me.y, floorY(me.x, me.z) + 0.6); { const l = hypot(me.x - foe.x, me.z - foe.z); if (l < gap * 0.92) me.y = max(me.y, foe.y + 1.5 * (1 - l / gap)); } } // sát thành hết chỗ lùi thì nhảy qua đầu địch, không lồng vào nó
    else { if (st.stage < 9) { st.stage = 9; st.fv.copy(U.hit); touch(st, U.hit, gap); path(st, 1, me); st.P1.copy(me); st.rh = fx.real || 0; b.crack.fire(fx, U.hit.x, U.hit.z, U.big ? 2.5 : 2, floorY, W * 0.99); }
      const hr = (c.hr = (fx.real || 0) - st.rh), E = U.big ? BIGT.out : END, w = sm(back, back + 0.26, hr); c.z = 1; c.out = cl((hr - 0.08) / (E - 0.08)); me.lerpVectors(st.P1, real, w); me.y += 0.7 * sin(PI * w); if (hr > E) { b.hide(); bf._end(U, U.s); return; } }
    if (own?.model?.group) own.model.group.visible = true; if (own?.group && U.phase >= 1) { own.group.position.copy(me); const k = c.hr < 0 ? lean * sm(0.05, 0.4, c.z) : lean * (1 - sm(0, 0.2, c.hr)); if (k > 0.01) own.group.quaternion.premultiply(Q.setFromAxisAngle(AX.set(st.dir.z, 0, -st.dir.x), k)); fx.arena?.setTop?.(U.side, me, TOP * 1.02 * (own.sc || 1), own.ring, own.coreC); { const h = max(0, me.y - floorY(me.x, me.z) - 0.74), sc = own.sc || 1; fx.arena?.setTouch?.(U.side, me.x, me.z, TOP * 0.62 * sc * (1 + 0.25 * h), 0.8 * (1 - sm(0, 1.8, h))); } /* bóng sát sàn theo con quay đang được dời, không thì nó nằm lại chỗ cũ như một cái lỗ */ }
    st.sp = c.hr < 0 ? sm(0.3, 0.7, c.z) : 1 - sm(0, 0.2, c.hr); st.chest.copy(me); st.chest.y += 1.1; st.cam = bf.cam; st.y0 = sy(st, me) - 0.04; st.y1 = sy(st, st.chest) + 0.04; lead(b, bf, U, st, c); fire?.(b, st, c); finish(b, bf, U, st, c);
  }
  /** Máy trận đứng yên: giữ hướng, không tiến lại; chỉ lùi vừa đủ cho vành sân không lọt khỏi mép trái, phải, trên và cả con quay lẫn hào quang nằm trọn trong khung. */
  function cam(b, bf, U, g) { if (U.big && camBig(b, bf, U, g)) return;
    const v = bf.view, k0 = v.c, m = bf.fx.foePos(U.side), wild = calm && U.phase >= 2, me = wild ? m : U.b3 === b ? b.st.me : bf.fx.topPos(U.side), bk = v.backK || 1, C = (U.cam0 ||= { lx: k0.lx, ly: k0.ly, lz: k0.lz, yaw: k0.yaw, pitch: k0.pitch, dist: k0.dist * bk }), k = sm(0, 0.35, bf.fx.time - U.t0), a = v.cam3.aspect, tn = Math.tan((v.c.fov * PI) / 360), wide = a > 1;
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
/** Phần chung cuối mỗi khung: ô thoáng, đèn nhỏ, và hai con quay không kéo vệt riêng. */
function finish(b, bf, U, st, c) {
  const fx = bf.fx, view = bf.view, { now, me } = c, live = 1 - sm(0.2, 1, c.out), foe = view?.S?.[1 - U.side];
  if (view && U.phase >= 2) { view.quiet = view.time + 0.12; for (const s of view.S || []) if (s?.wd) s.wd.hush = view.time + 0.1; if (c.z > 0.3 && foe?.model?.setBlur) { foe.blur = 0; foe.model.setBlur(0); } }
  b.u.uMid.value.set(me.x, me.y + 1, me.z, 0); b.u.uT.value = now % 60; b.wind.set(fx.real || 0); clear(b, bf, U, 0.95, U.side);
  const pw = c.g * live * (1 - 0.85 * st.sw), d = b.def; LP.x = st.chest.x; LP.y = max(1.2, st.chest.y); LP.z = st.chest.z; fx.arena?.setLight?.(5, LP, d.lamp, 4.2, (b.lite ? 0.35 : 4.5) * (d.lampK || 1) * pw); if (now > st.lt && pw > 0.1) { st.lt = now + 0.07; fx.light(st.chest, { color: d.lampHex, r: 3.6, k: 0.35 * (d.lampK || 1) * pw, life: 0.16 }); }
}
