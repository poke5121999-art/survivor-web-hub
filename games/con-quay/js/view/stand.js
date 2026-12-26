// Cách con quay ĐỨNG: nghiêng, đảo, quệt vành, đổ. Chỉ là hình: luật trận và kết quả không đọc gì ở đây.
// Đối chiếu clip quay thật (r6/ref/short): quay tít thì đứng gần thẳng và rung nhẹ; trúng đòn thì trục vẽ vòng tròn rồi yên, không lắc qua lắc lại như lò xo;
// hụt đà thì đảo vòng rộng theo chiều quay; vành chạm sàn thì lăn trên vành, rồi con cao đổ nằm, con dẹt nằm nghiêng trên vành.
import { THREE } from './kit.js';
const { sin, cos, atan2, hypot, max, min, abs, exp, PI } = Math, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V = new THREE.Vector3(), N = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), TIP = 0.74, NB = 52, Y0 = -0.76, DY = 0.045;

/** Đường bao xoay của mô hình (bán kính lớn nhất ở từng độ cao), góc vành chạm sàn, và góc nằm yên sau khi đổ. sx, sy: tỉ lệ ngang và cao lúc vẽ. */
export function profile(model, sx = 1, sy = 1) {
  const R = new Float32Array(NB), root = model.group; root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), M = new THREE.Matrix4();
  root.traverse((m) => { if (!m.isMesh || !m.visible || m.name === 'blur' || m.name === 'glow' || m.geometry.attributes.aS) return; const P = m.geometry.attributes.position; M.multiplyMatrices(inv, m.matrixWorld); for (let i = 0; i < P.count; i += 2) { V.fromBufferAttribute(P, i).applyMatrix4(M); const j = Math.floor((V.y - Y0) / DY), r = hypot(V.x, V.z); if (j >= 0 && j < NB && r > R[j]) R[j] = r; } });
  const L = []; let w = 0, yc = 0; for (let j = 0; j < NB; j++) if (R[j] > 0) { const y = Y0 + (j + 0.5) * DY; L.push([R[j] * sx, y * sy]); const k = R[j] ** 3; w += k; yc += k * y * sy; } yc /= w || 1; L.push([0, -TIP * sy]);
  let t = 9; for (const [r, y] of L) if (r > 0.3) t = min(t, (y + TIP * sy) / r); t = clamp(t, 0.12, 0.9);
  const sup = (a) => { let h = -9; const s = sin(a), c = cos(a); for (const [r, y] of L) h = max(h, r * s - y * c); return h; }, th = Math.atan(t); // tâm cao bao nhiêu trên sàn khi nghiêng góc a
  let rest = th, hill = 0, low = 9; const e0 = sup(th) + yc * cos(th); for (let a = th; a < 2.1; a += 0.03) { const e = sup(a) + yc * cos(a); if (rest === th) hill = max(hill, e - e0); if (a > 1.15 && e < low) { low = e; rest = a; } } if (hill > 0.3 || low === 9) rest = th; // gò cao quá thì không lật nổi, nằm lại trên vành
  return { tan: t, touch: th, rest, sup, rim: L.reduce((a, q) => max(a, q[0]), 0) };
}

/** Nghiêng lúc đánh. Vào: độ nghiêng của sim, độ dốc sàn (nx, nz, sl), lực ngả vào tâm cua trav, tốc độ quay aw. Ra o.x, o.z (tang), o.rub = vành đang quệt. */
export function sway(s, c, { lx, lz, nx, nz, sl, trav, aw, w, sdt, mass = 1 }, o) {
  const fast = smooth(110, 380, aw), dir = Math.sign(w) || s.dir, p = s.stand, light = clamp(1.05 / mass, 0.55, 1.5);
  // cú va xô trục đi (nặng thì ít), rồi trục vẽ vòng nhỏ dần theo chiều quay
  const k = 1 - exp(-sdt * 24), e = exp(-sdt * (3.2 + 3.4 * fast)), a = dir * sdt * (9 + 11 * fast), cs = cos(a), sn = sin(a); s.spring.addScaledVector(s.sv, k * 0.11 * light * (1 - 0.35 * fast)); s.sv.multiplyScalar(1 - k); { const x = s.spring.x, z = s.spring.z; s.spring.x = (x * cs - z * sn) * e; s.spring.z = (x * sn + z * cs) * e; }
  s.nut *= exp(-sdt * 7); s.np = (s.np || 0) + dir * sdt * 62; s.pz = (s.pz || 0) + dir * sdt * clamp(610 / max(aw, 60), 1.2, 7);
  const slow = 0.17 * smooth(340, 120, aw), sim = 1 - 0.4 * fast, nu = s.nut * 0.6;
  let x = lx * sim - nx * (0.3 * sl + trav) + s.spring.x + cos(s.np) * nu + cos(s.pz) * slow, z = lz * sim - nz * (0.3 * sl + trav) + s.spring.z + sin(s.np) * nu + sin(s.pz) * slow;
  // so với mặt sàn dưới mũi: tới góc vành chạm sàn là hết nghiêng được nữa
  const rx = x + nx * sl, rz = z + nz * sl, l = hypot(rx, rz), lim = p.tan - 0.025, soft = 0.72 * lim; o.rub = l > 1.05 * lim ? min(1, l / lim - 1.05) : 0; if (l > soft) { const q = (soft + (lim - soft) * Math.tanh((l - soft) / (lim - soft))) / l; x = rx * q - nx * sl; z = rz * q - nz * sl; } o.x = x; o.z = z; return o;
}

/** Mặt trên vòng bi quay về đối thủ: bi có ma sát nên tới trễ, trúng đòn thì xoáy một vòng rồi nhìn lại. */
export function gaze(s, want, dt, kick = 0) { if (s.look === undefined) { s.look = want; s.lookV = 0; } s.lookV += kick; let d = (want - s.look) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; const n = Math.ceil(dt / 0.02) || 1, h = dt / n; for (let i = 0; i < n; i++) { s.lookV += (70 * d - 11 * s.lookV) * h; s.look += s.lookV * h; d -= s.lookV * h; } return s.look; }

/** Bắt đầu đổ từ đúng độ nghiêng đang có. */
export const fallen = (s) => { const x = s.axis.x / s.axis.y, z = s.axis.z / s.axis.y, a0 = min(s.stand.touch * 0.9, Math.atan(hypot(x, z))); return { a0, th: a0, fz: atan2(z, x) }; };
/** Hết đà. t: giây từ lúc thua. Ba đoạn: đảo rộng dần tới khi vành chạm sàn, lăn trên vành chậm dần, đổ nằm (hoặc nằm nghiêng trên vành). Trả tốc độ tự xoay. */
export const FALL = { rub: 0.8, tip: 1.5, end: 1.95 };
export function topple(s, t, dt) {
  const f = s.fall, p = s.stand, d = s.dir, touch = p.touch;
  const roll = p.rest > touch + 0.05; let om, W;
  if (t < FALL.rub) { const u = t / FALL.rub; f.th = f.a0 + (touch - f.a0) * u * u * (0.75 + 0.25 * u); W = 3.2 + 5.2 * u; om = 13 - 9 * u; }
  else if (t < FALL.tip) { const u = (t - FALL.rub) / (FALL.tip - FALL.rub); W = 8.4 * (1 - u) ** 1.3 + 2 * (1 - u) + (roll ? 0.9 : 0.4); om = -0.15 * W + 4 * (1 - u) ** 6; f.th = touch - (roll ? 0 : 0.05 * abs(sin(t * 21)) * (1 - u)) + (roll ? 0.12 * u * u : 0); f.th1 = f.th; }
  else { const u = clamp((t - FALL.tip) / (FALL.end - FALL.tip), 0, 1); W = (roll ? 0.9 : 0.4) * (1 - u) ** 2; om = 0; if (roll) { const q = u < 0.62 ? (u / 0.62) ** 2 : 1 - 0.09 * sin((u - 0.62) / 0.38 * PI) * (1.2 - u); f.th = f.th1 + (p.rest - f.th1) * q; } else f.th = touch - 0.018 * abs(sin(t * 30)) * (1 - u); }
  f.fz += d * W * dt; return d * om;
}
/** Trục và tâm của con đang đổ, tựa đúng chỗ thấp nhất của nó lên sàn. */
export function lay(s, tip, nx, nz, sl, S) { const f = s.fall, p = s.stand; N.set(-nx * sl, 1, -nz * sl).normalize(); Q.setFromUnitVectors(UP, N); s.axis.set(cos(f.fz) * sin(f.th), cos(f.th), sin(f.fz) * sin(f.th)).applyQuaternion(Q); const out = TIP * S.y * sin(min(f.th, p.touch)); s.pos.set(cos(f.fz) * out, 0, sin(f.fz) * out).applyQuaternion(Q).add(tip).addScaledVector(N, p.sup(f.th) * S.k); }
/** Đang nằm: đường bao xoay tính hơi dư (cánh, tay ở phía khác), nên dò thưa các đỉnh thật rồi hạ xuống cho chạm đúng sàn. Chỉ chạy lúc đổ, chừng 2 nghìn đỉnh; nằm yên rồi thì dùng lại số cũ. */
export function ground(s, floorY) { const f = s.fall, P0 = s.group.position; if (f.g !== undefined && abs(f.th - f.gt) + abs(f.fz - f.gz) + abs(P0.x - f.gx) + abs(P0.z - f.gy) < 2e-3) { P0.y -= f.g; s.pos.y -= f.g; return; } f.gt = f.th; f.gz = f.fz; f.gx = P0.x; f.gy = P0.z; let g = 9; s.group.updateMatrixWorld(true); s.model.group.traverseVisible((m) => { if (!m.isMesh || m.name === 'blur' || m.name === 'glow' || m.geometry.attributes.aS) return; const P = m.geometry.attributes.position, n = Math.max(3, Math.ceil(P.count / 2000)); for (let i = 0; i < P.count; i += n) { V.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); const d = V.y - floorY(V.x, V.z); if (d < g) g = d; } }); if (g === 9) g = 0; f.g = g; { s.group.position.y -= g; s.pos.y -= g; } }
/** Chỗ chạm sàn: mũi khi đứng, cả khoảng giữa mũi và vành khi nghiêng tới vành, cả thân khi nằm. o: x, z, r, k (đậm). up: cách sàn bao nhiêu. */
export function footprint(s, nx, nz, sl, up, T, o) {
  const p = s.stand, a = s.axis, l = Math.hypot(nx * sl, 1, nz * sl), th = Math.acos(clamp((-a.x * nx * sl + a.y - a.z * nz * sl) / l, -1, 1)), h = Math.hypot(a.x, a.z) || 1, dx = a.x / h, dz = a.z / h, R = p.rim * T;
  const u = smooth(0.55 * p.touch, p.touch, th), v = smooth(p.touch + 0.1, 1.3, th), bx = s.tip.x + dx * R * 0.5 * u, bz = s.tip.z + dz * R * 0.5 * u;
  o.x = bx + (s.pos.x + dx * R * 0.25 - bx) * v; o.z = bz + (s.pos.z + dz * R * 0.25 - bz) * v; o.r = R * (0.42 + 0.3 * u + 0.35 * v) * (1 + up * 0.5); o.k = Math.max(0, 1 - up * 0.8) * (0.92 - 0.1 * u); return o;
}
/** Góc bất kỳ (bị hất lật): nâng tâm lên cho chỗ thấp nhất vừa chạm sàn. */
export function clear(s, floor, k) { V.set(0, 1, 0).applyQuaternion(s.group.quaternion); return max(0, floor + s.stand.sup(Math.acos(clamp(V.y, -1, 1))) * k - s.group.position.y); }

