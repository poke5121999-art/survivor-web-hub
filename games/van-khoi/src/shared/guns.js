// M8 gun rules shared by the server, the client and the tests: the effective numbers of one gun with its attachments and the
// shooter's class passives, spread by state, the shot directions (seeded: the client predicts them and the server repeats them),
// the recoil kick of each shot and the camera's response to it. Pure functions; no DOM, no three.js.
import { GUNS, ATTACH, RECOIL_CAM } from './data/guns.js?v=20261223a';

const n = v => (Number.isFinite(v) ? v : 0);
export const DEG = Math.PI / 180;

// the gun entry of an item key (or null)
export const gunOf = key => GUNS[key] || null;

// attachments a gun may take in a slot; `att` = { optic, muzzle, mag, stock } of attachment keys (or missing)
export function canAttach(gunKey, attKey) {
  const G = GUNS[gunKey], A = ATTACH[attKey]; if (!G || !A) return false;
  const list = G.slots && G.slots[A.slot]; return !!(list && list.includes(attKey));
}

// The effective numbers of a gun: base data × attachments × class passives (M from classmods: spread, recoil, reload, ammoSave,
// keepFire, weak, dmg...). Returned object is plain data; callers may cache it per (gun, attachments, mods) change.
export function gunStats(gunKey, att = {}, M = {}) {
  const G = GUNS[gunKey]; if (!G) return null;
  const A = {}; for (const s in att) if (att[s] && ATTACH[att[s]] && canAttach(gunKey, att[s])) A[s] = ATTACH[att[s]];
  const mul = k => { let v = 1; for (const s in A) if (A[s][k] !== undefined) v *= A[s][k]; return v; };
  // Tay Vững: spread −30 %, recoil −20 % (negative mods). Tay Không Run (−100 %) is "no kick, no spread while aimed": its −1 is
  // taken out of the hip numbers and zeroes the aimed ones instead
  const still = n(M.recoil) <= -1 || n(M.spread) <= -1;
  const cut = k => Math.max(0, 1 + n(M[k]) + (still && n(M[k]) <= -1 ? 1 : 0));
  const fast = 1 / (1 + Math.max(0, n(M.reload)));                  // Nạp Chớp: reload +40 % faster
  const mag = Math.round(G.mag * mul('mag'));
  const reloadK = mul('reload') * fast;
  const optic = A.optic || null;
  return {
    key: gunKey, kind: G.kind, auto: G.auto, pellets: G.pellets, ammo: G.ammo, ammoAlt: G.ammoAlt || null,
    dmg: G.dmg * mul('dmg'), head: G.head || 2, pierce: G.pierce || 1,
    interval: 1 / (G.rps * (G.kind === 'pistol' ? 1 + Math.max(0, n(M.rate)) : 1)), mag, perShell: !!G.perShell,   // Hai Tay: a pistol in each hand, twice the rhythm
    reload: G.reload * reloadK, reloadEmpty: (G.reloadEmpty || G.reload) * reloadK,
    reloadStart: n(G.reloadStart) * reloadK, reloadEnd: n(G.reloadEnd) * reloadK,
    bolt: n(G.bolt), pump: n(G.pump),
    range: G.range * mul('range'), falloff: G.falloff,
    cone: n(G.cone), coneAds: n(G.coneAds),
    spread: { hip: G.spread.hip * cut('spread'), ads: still ? 0 : G.spread.ads * cut('spread'), move: G.spread.move * cut('spread') * mul('move'), air: G.spread.air * cut('spread'), bloom: G.spread.bloom * cut('spread'), bloomMax: G.spread.bloomMax * cut('spread') },
    recoilK: mul('recoil') * cut('recoil'), recoil: still ? { ...G.recoil, ads: 0 } : G.recoil, still,
    adsT: G.ads * mul('adsT'), zoom: optic ? optic.zoom : G.zoom, reticle: optic ? optic.reticle : 'iron', sway: optic ? n(optic.sway) : 0,
    loud: mul('loud'), flash: mul('flash'), hear: mul('hear'),
    rocket: G.rocket || null, att: A,
  };
}

// half-angle of the aim cone (degrees) for a state: ads 0..1, speed m/s on the ground, air (bool), bloom (degrees built by firing)
export function spreadOf(S, st) {
  const p = S.spread, a = Math.min(1, Math.max(0, n(st.ads)));
  let s = p.hip + (p.ads - p.hip) * a;
  s += p.move * Math.min(1, n(st.speed) / 4.3) * (1 - 0.6 * a);
  if (st.air) s += p.air;
  s += Math.min(p.bloomMax, n(st.bloom));
  if (a >= 0.99 && (S.still || (st.still && st.noSway))) s = 0;    // Tay Không Run (always, aimed) / Nín Thở (standing still): no spread
  return Math.max(0, s);
}

// mulberry32 on a 32-bit key: the shooter's seed, the shot number and the pellet. Same numbers on both sides.
export function rng01(seed, seq, k) {
  let t = (Math.imul(seed | 0, 0x9E3779B1) ^ Math.imul(seq | 0, 0x85EBCA77) ^ Math.imul((k | 0) + 1, 0xC2B2AE3D)) >>> 0;
  t = (t + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
// the direction of pellet k of shot `seq`: a uniform point in a cone of `deg` around `d` (unit). out: a 3-array to fill.
export function shotDir(seed, seq, k, d, deg, out = [0, 0, 0]) {
  if (!(deg > 0)) { out[0] = d[0]; out[1] = d[1]; out[2] = d[2]; return out; }
  const a = rng01(seed, seq, k * 2) * 6.283185307, r = Math.tan(deg * DEG) * Math.sqrt(rng01(seed, seq, k * 2 + 1));
  // a frame round d: u = d × up (or × x near the vertical), w = d × u
  let ux, uy, uz; if (Math.abs(d[1]) > 0.99) { ux = 0; uy = d[2]; uz = -d[1]; } else { ux = -d[2]; uy = 0; uz = d[0]; }
  const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
  const wx = d[1] * uz - d[2] * uy, wy = d[2] * ux - d[0] * uz, wz = d[0] * uy - d[1] * ux, c = Math.cos(a) * r, s = Math.sin(a) * r;
  let x = d[0] + ux * c + wx * s, y = d[1] + uy * c + wy * s, z = d[2] + uz * c + wz * s; const l = Math.hypot(x, y, z) || 1;
  out[0] = x / l; out[1] = y / l; out[2] = z / l; return out;
}
// the kick of the i-th shot of a burst in degrees [up, right], with attachment/class factors and the ADS share (ads 0..1)
export function kickOf(S, i, ads = 0, out = [0, 0]) {
  const P = S.recoil.pattern, row = P[Math.min(P.length - 1, Math.max(0, i | 0))], k = S.recoilK * (1 + (S.recoil.ads - 1) * Math.min(1, Math.max(0, ads)));
  out[0] = row[0] * k; out[1] = row[1] * k; return out;
}
export const kickAngle = (S, i, ads = 0) => { const k = kickOf(S, i, ads); return Math.hypot(k[0], k[1]); };

// damage of one bullet at distance d (metres): full to falloff[0], linear to falloff[2] at falloff[1]
export function damageAt(S, d) {
  const [a, b, m] = S.falloff; if (d <= a) return S.dmg; if (d >= b) return S.dmg * m; return S.dmg * (1 + (m - 1) * (d - a) / (b - a));
}

// The camera's recoil response. kick(up, right, keep, recover) in degrees: `keep` of it moves the aim for good (the caller adds
// `perm*` to the player's pitch/yaw and clears them), the rest is a transient offset reached through a fast chase, held, then
// eased back to zero in about `recover` s. pitch / yaw (radians) are the transient offsets to add to the camera this frame.
export class RecoilCam {
  constructor() { this.tp = 0; this.ty = 0; this.rp = 0; this.ry = 0; this.pitch = 0; this.yaw = 0; this.hold = 0; this.rate = 10; this.permP = 0; this.permY = 0; }
  // tp/ty: the transient target (held, then decays); rp/ry: the part of the kicks the camera has not reached yet (closes at
  // `chase`/s). The offset is target − residual: a decaying target is followed exactly, a new kick rises in ~15 ms.
  kick(up, right, keep, recover) {
    const kp = up * DEG, ky = right * DEG, tp = kp * (1 - keep), ty = ky * (1 - keep);
    this.permP += kp * keep; this.permY += ky * keep;
    this.tp += tp; this.ty += ty; this.rp += tp; this.ry += ty; this.hold = RECOIL_CAM.hold; this.rate = 3 / Math.max(0.05, recover);
  }
  update(dt) {
    if (this.hold > 0) this.hold -= dt; else { const f = Math.exp(-this.rate * dt); this.tp *= f; this.ty *= f; }
    const c = Math.exp(-RECOIL_CAM.chase * dt); this.rp *= c; this.ry *= c;
    this.pitch = this.tp - this.rp; this.yaw = this.ty - this.ry;
  }
  reset() { this.tp = this.ty = this.rp = this.ry = this.pitch = this.yaw = this.hold = this.permP = this.permY = 0; }
}

// a gun's reload as a timeline: total seconds for a reload from `have` rounds in the mag (shell by shell for the shotgun)
export function reloadTime(S, have, add) {
  if (S.perShell) return S.reloadStart + Math.max(1, add) * S.reload + S.reloadEnd;
  return have > 0 ? S.reload : S.reloadEmpty;
}
