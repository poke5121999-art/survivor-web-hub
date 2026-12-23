// Vật lý con quay trong bát sân. Đơn vị: bán kính sân = 1, giây, rad/giây, khối lượng tính theo "con quay chuẩn" 42 g.
// Bước cố định 1/120 giây, chỉ dùng RNG có seed: cùng đầu vào thì trận nào cũng ra y hệt.
// Nguồn công thức và số đo: docs/PHYSICS.md. Tệp này chỉ biết cơ học; luật chơi nằm ở match.js và nối vào qua `hooks`.
export const DT = 1 / 120;
export const TOP_A = 0.16; // bán kính va chạm của một con quay, phần hình phóng mô hình theo đúng số này
export const W100 = 600; // rad/giây ứng với 100 % sức quay
export const C = {
  g: 53.8, s1: 0.22, ridge: 0.575, s2: 0.45,
  vDrag: 0.28, air: 0.02, airQ: 0.000012, muSpin: 0.08,
  home: 5.4, vPop: 1.7, knockT: 1.0, biteV: 0.5, eN: 0.55,
  kSmash: 0.036, tooth0: 0.35, tooth1: 1.3, slipRef: 100, liftK: 0.55,
  wallE: 0.5, wallR: 0.96, wallH: 0.16, vOver: 0.77, vXtreme: 1.3,
  fresh: 5.15, freshT: 24, grit: 0.9, fat0: 0.5, fatK: 0.12, fatMax: 1.5,
  cap0: 1.9, capK: 0.4, capMax: 5.5, hitLoss: 0.0048,
  railR: 0.82, railV: 6.0, railT: 0.34, railCd: 2.0, railMinW: 230, railCost: 0.018,
  wCrit: 95, wStop: 22, leanTouch: 0.42, leanFall: 1.05, rise: 1.6, grow: 1.15, kickLean: 0.13,
  prec: 610, hitMin: 0.4, hitGap: 0.12, tMax: 75,
};
// Ba cửa hố ở vành: [góc giữa, nửa bề rộng, vận tốc cần để lọt]
export const POCKETS = [
  { a: -Math.PI / 2, hw: 0.52, v: C.vXtreme, main: 1 },
  { a: -Math.PI / 2 - 1.15, hw: 0.33, v: C.vOver },
  { a: -Math.PI / 2 + 1.15, hw: 0.33, v: C.vOver },
];
// Mũi quyết định đường chạy: tipR bán kính chạm sàn, flat độ phẳng, drive lực bám đẩy đi, gear khả năng ăn ray, lad độ lì lúc sắp ngã.
export const TIPS = {
  semi: { tipR: 0.0062, flat: 0.2, drive: 0.022, move: 0.8, gear: 0.25, lad: 0.4 },
  flat: { tipR: 0.0115, flat: 1, drive: 0.036, move: 2.5, gear: 1, lad: 0.15 },
  sharp: { tipR: 0.004, flat: 0, drive: 0.012, move: 0.5, gear: 0, lad: 0.65 },
  ball: { tipR: 0.0074, flat: 0.25, drive: 0.022, move: 0.7, gear: 0.2, lad: 0.5 },
  rubber: { tipR: 0.0118, flat: 1, drive: 0.048, move: 3.0, gear: 1, lad: 0.1 },
  gear: { tipR: 0.0088, flat: 0.7, drive: 0.032, move: 2.2, gear: 1.5, lad: 0.25 },
  ice: { tipR: 0.0042, flat: 0.5, drive: 0.006, move: 1.4, gear: 0.4, lad: 0.35 },
};
export function rng(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const slopeAt = (r) => C.s1 * r + (r > C.ridge ? C.s2 * (r - C.ridge) : 0);
/** Độ cao mặt sân tại bán kính r (tích phân của slopeAt), dùng chung cho mô phỏng và hình vẽ. */
export const bowlY = (r) => C.s1 * r * r / 2 + (r > C.ridge ? C.s2 * (r - C.ridge) ** 2 / 2 : 0);
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** b (body): { m, k2, a, def, grip, airK, tip, dir, x,y,vx,vy,z,vz,w,lx,ly, ang, ... } */
export function stepBody(t, o, R, hooks) {
  const tip = t.tip, W = Math.abs(t.w), sg = Math.sign(t.w) || 1, k2 = t.k2;
  const r = Math.hypot(t.x, t.y) || 1e-6, nx = t.x / r, ny = t.y / r, gnd = t.z <= 0;
  const ctl = t.stun > 0 ? 0 : t.slow > 0 ? 1 - t.slowK : 1;
  let lean = Math.hypot(t.lx, t.ly), ax = 0, ay = 0;
  if (gnd) {
    const s = slopeAt(r);
    ax -= C.g * s * nx; ay -= C.g * s * ny;
    const c = (1 - tip.flat) * Math.min(1, s * 2.2 + lean) + tip.flat * Math.tanh((s + lean) / 0.07);
    const ux = t.vx - t.w * tip.tipR * c * ny, uy = t.vy + t.w * tip.tipR * c * nx, u = Math.hypot(ux, uy) + 0.25;
    const drive = tip.drive * C.g * ctl * t.agil;
    ax -= drive * ux / u; ay -= drive * uy / u;
    const drag = C.vDrag + (t.stun > 0 ? 1.6 : 0) + (t.slow > 0 ? t.slowK * 1.5 : 0);
    ax -= drag * t.vx; ay -= drag * t.vy;
    const load = 1 + 0.35 * Math.min(3, Math.hypot(t.vx, t.vy) / 3);
    t.w -= sg * Math.min(W, C.muSpin * C.g * tip.tipR * (0.35 + 0.65 * c) * load / k2 * t.decay * DT);
    const dx = o.x - t.x, dy = o.y - t.y, d = Math.hypot(dx, dy) || 1;
    const h = C.home * hooks.urge * (0.6 + 0.4 * tip.move) * (t.rest > 0 || t.ghost > 0 ? 0 : 1) * Math.min(1, W / 250) * ctl * t.haste * t.agil;
    ax += h * dx / d; ay += h * dy / d;
  } else t.vz -= C.g * 0.45 * DT;
  t.w -= t.w * (C.air * t.airK + C.airQ * t.airK * Math.abs(t.w)) * (0.0108 / k2) * t.decay * DT;

  // Tiến động và tự đứng thẳng khi quay nhanh; dưới tốc độ tới hạn thì độ nghiêng lớn dần rồi ngã.
  const q = C.wCrit / Math.max(W, 1), Om = C.prec * sg / Math.max(W, 12);
  const gr = q < 1 ? -C.rise * (1 - q * q) : C.grow * (1 - 1 / (q * q)) * (1 - 0.45 * tip.lad);
  const cs = Math.cos(Om * DT), sn = Math.sin(Om * DT), f = Math.exp(gr * DT);
  const lx = (t.lx * cs - t.ly * sn) * f, ly = (t.lx * sn + t.ly * cs) * f;
  t.lx = lx; t.ly = ly; lean = Math.hypot(lx, ly);
  const shake = (q > 1 && lean < 0.03 ? 0.02 : 0) + t.wobble * 0.012;
  if (shake) { t.lx += shake * (R() - 0.5); t.ly += shake * (R() - 0.5); }
  if (lean > C.leanTouch) t.w -= sg * Math.min(Math.abs(t.w), (26 - 20 * tip.lad) * (lean / C.leanTouch) * DT);

  t.railCd -= DT; t.knock -= DT; t.rest -= DT; t.scrape -= DT;
  if (t.dash > 0) {
    t.dash -= DT;
    const V = C.railV * t.rail, tx = -ny * t.dashDir, ty = nx * t.dashDir, k = 1 - Math.exp(-22 * DT);
    t.vx += (tx * V - t.vx) * k; t.vy += (ty * V - t.vy) * k;
    ax = -V * V / r * nx; ay = -V * V / r * ny;
    if (t.dash <= 0) {
      const dx = o.x - t.x, dy = o.y - t.y, d = Math.hypot(dx, dy) || 1, v = V * 0.86, m = 0.72 + 0.2 * R();
      const hx = tx * (1 - m) + dx / d * m, hy = ty * (1 - m) + dy / d * m, hh = Math.hypot(hx, hy) || 1;
      t.vx = hx / hh * v; t.vy = hy / hh * v; t.dashHot = 0.6;
      hooks.dashOut(t);
    }
  } else if (gnd && r > C.railR && t.railCd < 0 && W > C.railMinW && tip.gear > 0 && ctl === 1) {
    const vt = -t.vx * ny + t.vy * nx;
    if (Math.abs(vt) > 1.0) {
      if (R() < tip.gear * 0.85) { t.dash = C.railT * (0.6 + 0.8 * R()); t.dashDir = Math.sign(vt); t.w *= 1 - C.railCost; hooks.railOn(t); }
      t.railCd = C.railCd * (0.7 + 0.6 * R());
    }
  }
  if (t.dashHot > 0) t.dashHot -= DT;
  t.vx += ax * DT; t.vy += ay * DT; t.x += t.vx * DT; t.y += t.vy * DT;
  if (!gnd || t.vz > 0) {
    t.z += t.vz * DT;
    if (t.z <= 0) { const v = -t.vz; t.z = 0; t.vz = v > 1.2 ? v * 0.3 : 0; if (v > 0.8) hooks.landed(t, v); }
  }
  t.ang = (t.ang + t.w * DT) % (Math.PI * 2);

  const r2 = Math.hypot(t.x, t.y);
  if (r2 > C.wallR && t.dash <= 0) {
    const mx = t.x / r2, my = t.y / r2, vn = t.vx * mx + t.vy * my;
    if (vn > 0) {
      const a = Math.atan2(my, mx), hold = 0.75 + C.grit * W / W100 + C.fresh * Math.max(0, 1 - t.taken / C.freshT) + hooks.early;
      for (const p of hooks.pockets) {
        let d = Math.abs(a - p.a); if (d > Math.PI) d = 2 * Math.PI - d;
        if (t.knock > 0 && d < p.hw && vn > p.v * hold * t.anchor && !hooks.cling?.(t)) { t.state = 'out'; return; }
      }
      if (t.knock > 0 && t.z > C.wallH && vn > C.vOver * 0.8 * hold * t.anchor) { if (!hooks.cling?.(t)) { t.state = 'out'; return; } t.z = 0; t.vz = 0; }
      const vt = -t.vx * my + t.vy * mx, jt = 0.10 * (1 + C.wallE) * vn * Math.sign(vt + t.w * t.a);
      t.vx -= (1 + C.wallE) * vn * mx - jt * my; t.vy -= (1 + C.wallE) * vn * my + jt * mx;
      t.w -= jt * t.a / k2 * 0.35;
      hooks.wall(t, vn, mx, my);
    }
    t.x = mx * C.wallR; t.y = my * C.wallR; t.scrape = 0.1;
  }
  if (Math.abs(t.w) < C.wStop || Math.hypot(t.lx, t.ly) > C.leanFall) t.state = 'stop';
}

/** Va chạm hai con quay. hooks.contact(ctx) được gọi giữa chừng để luật chơi chỉnh lực đánh theo cung nào trúng. */
export function collide(A, B, R, hooks) {
  const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-6, min = A.a + B.a;
  if (d >= min || Math.abs(A.z - B.z) > 0.10 || A.ghost > 0 || B.ghost > 0) return null;
  const nx = dx / d, ny = dy / d, tx = -ny, ty = nx, ma = A.m, mb = B.m, ia = ma * A.k2, ib = mb * B.k2, pen = min - d;
  A.x -= nx * pen * mb / (ma + mb); A.y -= ny * pen * mb / (ma + mb);
  B.x += nx * pen * ma / (ma + mb); B.y += ny * pen * ma / (ma + mb);
  const vn = (A.vx - B.vx) * nx + (A.vy - B.vy) * ny;
  if (vn <= 0) return null;
  const pre = hooks.preContact(A, B, nx, ny, vn); // { ka, kb }: hệ số lực đánh theo cung trúng
  // Cùng chiều quay thì hai mép lưỡi trượt ngược nhau, cú đánh dữ. Ngược chiều thì như bánh răng ăn khớp: êm, và trao đổi sức quay.
  const ut = (A.vx - B.vx) * tx + (A.vy - B.vy) * ty + A.w * A.a + B.w * B.a, slip = Math.abs(ut), mr = ma * mb / (ma + mb);
  const jn = Math.max((1 + C.eN) * vn, vn + C.vPop * (0.6 + 0.8 * R())) * mr;
  const sl = C.slipRef * Math.tanh(slip / C.slipRef), bite = vn / (vn + C.biteV), opp = A.w * B.w < 0 ? 0.95 : 1;
  const toothA = C.tooth0 + C.tooth1 * (1 + 0.35 * A.wobble) * R(), toothB = C.tooth0 + C.tooth1 * (1 + 0.35 * B.wobble) * R();
  const eA = Math.min(1.1, Math.abs(A.w) / 500), eB = Math.min(1.1, Math.abs(B.w) / 500);
  const SA = C.kSmash * pre.ka * toothA * bite * (sl * 0.3 + 62 * eA) * opp, SB = C.kSmash * pre.kb * toothB * bite * (sl * 0.3 + 62 * eB) * opp;
  const fa = Math.min(C.fatMax, C.fat0 + C.fatK * A.taken), fb = Math.min(C.fatMax, C.fat0 + C.fatK * B.taken);
  const toB = (SA * (1 - B.def) + SB * B.rec) * fb, toA = (SB * (1 - A.def) + SA * A.rec) * fa;
  A.taken += Math.min(1, toA); B.taken += Math.min(1, toB); A.rest = 0.15 + 0.3 * R(); B.rest = 0.15 + 0.3 * R();
  const mu = Math.max(A.grip, B.grip), full = ut / (1 / ma + 1 / mb + A.a ** 2 / ia + B.a ** 2 / ib);
  const jt = clamp(full, -mu * (jn + 0.5 * (SA + SB)), mu * (jn + 0.5 * (SA + SB)));
  const lim = (dv, t) => { const c = Math.min(C.capMax, C.cap0 + C.capK * t.taken); return c * Math.tanh(dv / c); };
  let da = lim((jn + toA) / ma, A), db = lim((jn + toB) / mb, B);
  const left = vn + C.vPop * 0.6 - da - db;
  if (left > 0) { const va = Math.abs(A.vx * nx + A.vy * ny), vb = Math.abs(B.vx * nx + B.vy * ny); da += left * va / (va + vb + 1e-9); db += left * vb / (va + vb + 1e-9); }
  const speedA = Math.hypot(A.vx, A.vy), speedB = Math.hypot(B.vx, B.vy);
  A.vx -= da * nx + jt * tx / ma; A.vy -= da * ny + jt * ty / ma; B.vx += db * nx + jt * tx / mb; B.vy += db * ny + jt * ty / mb;
  for (const t of [A, B]) { // con quay còn vững chân thì không văng nhanh hơn mức chân trụ cho phép
    const v = Math.hypot(t.vx, t.vy), c = Math.min(C.capMax, C.cap0 + C.capK * t.taken) + 1.0;
    if (v > c) { t.vx *= c / v; t.vy *= c / v; }
  }
  const wa = A.w, wb = B.w;
  A.w -= jt * A.a / ia; B.w -= jt * B.a / ib;
  A.w *= 1 - Math.min(0.2, C.hitLoss * (toA + 0.5 * jn + 0.4)); B.w *= 1 - Math.min(0.2, C.hitLoss * (toB + 0.5 * jn + 0.4));
  if (wa * A.w < 0) A.w = Math.sign(wa) * 1; if (wb * B.w < 0) B.w = Math.sign(wb) * 1; // không cho đảo chiều quay
  A.dash = 0; B.dash = 0;
  const kick = (t, J, s) => {
    const a = Math.atan2(ny, nx) + (R() - 0.5) * 1.2, e = C.kickLean * J / t.m * (1 - 0.5 * t.def);
    t.lx += s * Math.cos(a) * e; t.ly += s * Math.sin(a) * e;
    const l = Math.hypot(t.lx, t.ly);
    if (l > 0.55 && Math.abs(t.w) > C.wCrit) { t.lx *= 0.55 / l; t.ly *= 0.55 / l; }
  };
  kick(A, toA, -1); kick(B, toB, 1);
  if (toA > 0.5) A.knock = C.knockT; if (toB > 0.5) B.knock = C.knockT;
  return { nx, ny, x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, J: Math.max(toA, toB) + jn, SA, SB, slip, opp: opp < 1, speedA, speedB };
}
