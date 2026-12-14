// R-18: the look of every skill of tiers 1-3, painted into the pooled effect system of skills.js (Pool: sparks and streaks,
// soft glows, flat rings, vertical arcs, pillars, emitters). One painter per `fx` name of the skill data; each class has its own
// colour language (PAL): Thợ Máy amber brass and white-hot sparks, Hoa Tiêu sky blue wind and cloud white, Xạ Thủ red-orange
// tracers and yellow flashes, Kiếm Khách steel blue crescents and silver, Cơ Sư mint circuitry and yellow-green.
// Nothing here allocates per frame: events are rare and write numbers into the pool; the painters reuse one context object.
// reduceFlash: no bright core flashes, every glow at a third of its strength; reduceMotion: no camera shake (skills.js) and
// slower, fewer sweeping arcs.
import { SKILLS } from '../shared/data/classes.js?v=20261214c';

const TAU = Math.PI * 2, rgbOf = new Map();
const hex = h => { let c = rgbOf.get(h); if (!c) { c = [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; rgbOf.set(h, c); } return c; };
// [primary, bright core, secondary]
export const PAL = {
  tho_may: [hex('#ffa020'), hex('#fff0c0'), hex('#b87a30')], hoa_tieu: [hex('#35a0ff'), hex('#e8f6ff'), hex('#9ad8ff')], xa_thu: [hex('#ff5030'), hex('#ffe890'), hex('#ffa040')],
  kiem_khach: [hex('#4aa0ff'), hex('#f0f8ff'), hex('#a8c8ff')], co_su: [hex('#30e8a8'), hex('#e8ffd0'), hex('#c8f050')],
};
const NEUTRAL = [hex('#ffffff'), hex('#ffffff'), hex('#cccccc')], FIRE = [hex('#ff7a30'), hex('#fff0b0'), hex('#ffb040')], STEAM = hex('#d8ecf8'), SMOKE = hex('#8c949c'), GREEN = hex('#6fe05a');

// the context: filled once per event
const F = { P: null, c: NEUTRAL[0], k: NEUTRAL[1], c2: NEUTRAL[2], q: 1, calm: false, still: false, mine: false, ox: 0, oy: 0, oz: 0, dx: 1, dy: 0, dz: 0, yaw: 0, gy: 0, m: null };
const n = x => Math.max(1, Math.round(x * F.q)), rnd = () => Math.random();
// glow with the reduce-flash cut
const G = (x, y, z, s0, s1, life, c, k = 1, vx = 0, vy = 0, vz = 0, delay = 0) => { const a = F.calm ? k * 0.33 : k; F.P.glow(x, y, z, s0, s1, life, [c[0] * a, c[1] * a, c[2] * a], vx, vy, vz, delay); };
// a bright flash core: skipped under reduceFlash
const flash = (x, y, z, s, life, c) => { if (!F.calm) F.P.glow(x, y, z, s * 0.4, s, life, c, 0, 0, 0); };
const spark = (x, y, z, vx, vy, vz, life, size, c, delay = 0, grav = 0, stretch = 0) => F.P.spark(x, y, z, vx, vy, vz, life, size, c, delay, grav, stretch);
const burst = (x, y, z, cnt, v, life, size, c, grav = 7, stretch = 0) => { for (let i = 0; i < n(cnt); i++) { const a = rnd() * TAU, e = rnd() * 2 - 1, r = Math.sqrt(1 - e * e), s = v * (0.5 + rnd() * 0.7); spark(x, y, z, Math.cos(a) * r * s, e * s + 0.8, Math.sin(a) * r * s, life * (0.6 + rnd() * 0.6), size, c, 0, grav, stretch); } };
// a streak of sparks from a to b (tracer, ribbon), each stretched along its own drift
const line = (ax, ay, az, bx, by, bz, cnt, size, life, c, jit = 0.1, stretch = 0, delaySpan = 0) => {
  const N = n(cnt); for (let i = 0; i < N; i++) { const u = (i + rnd()) / N; spark(ax + (bx - ax) * u + (rnd() - 0.5) * jit, ay + (by - ay) * u + (rnd() - 0.5) * jit, az + (bz - az) * u + (rnd() - 0.5) * jit, (bx - ax) * 0.4, (by - ay) * 0.4, (bz - az) * 0.4, life, size, c, u * delaySpan, 0, stretch); }
};
// a hit on a creature: flash, a star of streaks, a few embers
const impact = (h, c, k, big = 1) => {
  flash(h[0], h[1], h[2], 1.3 * big, 0.16, k); G(h[0], h[1], h[2], 0.2, 0.9 * big, 0.3, c, 0.9);
  for (let i = 0; i < n(7); i++) { const a = rnd() * TAU, e = (rnd() - 0.3) * 1.2, s = 4 + rnd() * 5; spark(h[0], h[1], h[2], Math.cos(a) * s, e * s * 0.5, Math.sin(a) * s, 0.22, 0.07, rnd() < 0.5 ? c : k, 0, 4, 5); }
};
const hits = (m, c, k, big = 1) => { if (m.hits) for (let i = 0; i < m.hits.length && i < 6; i++) impact(m.hits[i], c, k, big); };
// low dust or steam puffs spreading from a ring
const puffs = (x, y, z, cnt, r, c, size, life, rise = 0.4) => { for (let i = 0; i < n(cnt); i++) { const a = rnd() * TAU, d = r * (0.4 + rnd() * 0.6); G(x + Math.cos(a) * d * 0.3, y + 0.1, z + Math.sin(a) * d * 0.3, size * 0.5, size, life * (0.7 + rnd() * 0.5), c, 0.5, Math.cos(a) * d / life * 0.8, rise, Math.sin(a) * d / life * 0.8); } };
// a ring of sparks on the ground that expands (cheaper than a ring mesh when the 10 are busy)
const sparkRing = (x, y, z, r, cnt, c, life = 0.4, size = 0.1, up = 0.5) => { for (let i = 0; i < n(cnt); i++) { const a = i / cnt * TAU; spark(x + Math.cos(a) * 0.3, y + 0.15, z + Math.sin(a) * 0.3, Math.cos(a) * r / life * 0.8, up, Math.sin(a) * r / life * 0.8, life, size, c, 0, 0, 3); } };
// sparks circling an axis (auras, whirls): tangent velocity so they read as motion, not dots
const orbit = (x, y, z, r, cnt, c, life = 0.6, size = 0.1, h = 1.6, spin = 7, rise = 0.5) => { for (let i = 0; i < n(cnt); i++) { const a = i / cnt * TAU + rnd() * 0.2, yy = y + (rnd() - 0.1) * h; spark(x + Math.cos(a) * r, yy, z + Math.sin(a) * r, -Math.sin(a) * spin, rise, Math.cos(a) * spin, life, size, c, rnd() * 0.15, 0, 4); } };

const S = {};   // painters by fx name; each gets the event m

// ---- Kiếm Khách -----------------------------------------------------------------------------------------------------------------
S.slash = m => {   // Chém Ba Nhát: a diagonal crescent that sweeps, a white core arc inside it, streaks along the cut; the 3rd cut is wide and flat
  const P = F.P, st = m.step | 0, roll = st === 0 ? -0.9 : st === 1 ? 0.9 : 3.14, sweep = (st === 2 ? 2.4 : st === 0 ? 1.6 : -1.6) * (F.still ? 0.4 : 1), r = (m.r || 3.4) * 0.5;
  const x = F.ox + F.dx * 1.5, y = F.oy - 0.5, z = F.oz + F.dz * 1.5;
  P.arc(0, x, y, z, Math.atan2(F.dx, F.dz), roll, sweep, r * 0.5, r * 1.15, 0.26, 0.95, F.c); P.arc(1, x, y, z, Math.atan2(F.dx, F.dz), roll, sweep, r * 0.4, r * 1.0, 0.2, 0.9, F.k);
  const px = -F.dz, pz = F.dx;   // perpendicular
  for (let i = 0; i < n(18); i++) { const u = i / 18 * 2 - 1, a = u * 1.15, ch = st === 2 ? 0 : (st === 0 ? 1 : -1); spark(x + px * u * r * 1.1, y + (st === 2 ? 0 : -u * ch * r * 0.9), z + pz * u * r * 1.1, F.dx * 5 + px * u * 6 * (st === 2 ? 1 : 0), 0.3, F.dz * 5 + pz * u * 6 * (st === 2 ? 1 : 0), 0.22, 0.09, i % 3 ? F.c : F.k, 0, 0, 7); }
  G(x, y, z, 0.5, 2.2, 0.2, F.c, 0.6); hits(m, F.c, F.k);
};
S.thrust = m => {   // Vạn Kiếm: eight needle streaks leaving the blade in a narrow fan, silver heads, a flash at the tip
  const px = -F.dz, pz = F.dx;
  for (let i = 0; i < 8; i++) { const u = (i - 3.5) / 3.5, y = F.oy - 0.55 + Math.sin(i * 2.1) * 0.25, ex = F.ox + F.dx * 4.2 + px * u * 0.9, ez = F.oz + F.dz * 4.2 + pz * u * 0.9; line(F.ox + F.dx * 0.8 + px * u * 0.2, y, F.oz + F.dz * 0.8 + pz * u * 0.2, ex, y + u * 0.1, ez, 5, 0.07, 0.3, i & 1 ? F.k : F.c, 0.03, 9, 0.07 + i * 0.012); G(ex, y, ez, 0.2, 0.6, 0.12, F.k, 0.8, 0, 0, 0, 0.05 + i * 0.012); }
  F.P.arc(3, F.ox + F.dx * 1.0, F.oy - 0.5, F.oz + F.dz * 1.0, Math.atan2(F.dx, F.dz), 0, 0, 0.2, 1.1, 0.18, 0.6, F.c); hits(m, F.c, F.k, 0.8);
};
S.bash = m => {   // Đập Khiên: a shield disc driven forward, a low shockwave and a dust ring, the shield's glint
  const P = F.P, x = F.ox + F.dx * 1.7, z = F.oz + F.dz * 1.7, y = F.oy - 0.55;
  P.arc(3, x, y, z, Math.atan2(F.dx, F.dz), 0, 0, 0.4, 1.9, 0.3, 0.9, F.c); P.arc(3, x + F.dx * 0.4, y, z + F.dz * 0.4, Math.atan2(F.dx, F.dz), 0, 0, 0.2, 1.3, 0.22, 0.8, F.k);
  P.ring(0, x, F.gy + 0.1, z, 0, 0.4, 3.4, 0.35, 0.85, F.c); flash(x, y, z, 2.6, 0.14, F.k); G(x, y, z, 0.6, 2.8, 0.28, F.c, 0.7);
  puffs(x, F.gy, z, 12, 3.2, SMOKE, 1.0, 0.6, 0.6); sparkRing(x, F.gy, z, 3, 20, F.c2, 0.4, 0.1, 1.2); hits(m, F.c, F.k, 1.3);
};
S.whirl = m => {   // Xoáy Kiếm: two counter-turning sparks rings around the sword, a low silver ring
  const x = F.ox, z = F.oz, r = m.r || 3; F.P.ring(1, x, F.gy + 0.3, z, 0, r * 0.4, r * 1.05, 0.4, 0.8, F.c); F.P.ring(2, x, F.gy + 1.1, z, 0, r * 0.3, r * 0.9, 0.34, 0.6, F.k);
  orbit(x, F.gy + 0.4, z, r * 0.8, 24, F.k, 0.35, 0.1, 1.0, 12, 0); orbit(x, F.gy + 0.7, z, r * 0.55, 16, F.c, 0.35, 0.1, 0.8, -10, 0); hits(m, F.c, F.k);
};
// ---- dashes ---------------------------------------------------------------------------------------------------------------------------
S.surge = m => {   // Lướt Chém / Lao Tới / Đâm Mũi: a long ribbon of streaks and an afterimage glow trail, flashes at both ends
  const a = m.from, b = m.to; line(a[0], a[1] + 0.9, a[2], b[0], b[1] + 0.9, b[2], 26, 0.1, 0.32, F.c, 0.5, 8, 0.1); line(a[0], a[1] + 0.9, a[2], b[0], b[1] + 0.9, b[2], 14, 0.08, 0.3, F.k, 0.15, 10, 0.08);
  for (let i = 0; i < 8; i++) { const u = i / 7; G(a[0] + (b[0] - a[0]) * u, a[1] + 0.9 + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, 1.0, 0.2, 0.28 - u * 0.1, F.c, 0.55); }
  flash(b[0], b[1] + 0.9, b[2], 1.6, 0.14, F.k); puffs(a[0], a[1], a[2], 5, 1.6, F.c2, 0.7, 0.4); hits(m, F.c, F.k);
};
S.roll = m => { const a = m.from, b = m.to; line(a[0], a[1] + 0.3, a[2], b[0], b[1] + 0.3, b[2], 10, 0.1, 0.22, F.c2, 0.3, 6); puffs(a[0], a[1], a[2], 6, 1.6, SMOKE, 0.8, 0.5); puffs(b[0], b[1], b[2], 8, 2, SMOKE, 0.9, 0.5); };
S.wind = m => {   // Bước Gió / Nhảy Dù / Vòng Lượn: a helix of wind streaks round the path (or round the caster), pale blue and white
  const a = m.from, b = m.to || null;
  if (a && b) { for (let k = 0; k < 2; k++) for (let i = 0; i < n(18); i++) { const u = i / 18, ang = u * 9 + k * 3.14, r = 0.7 * (1 - u * 0.4); spark(a[0] + (b[0] - a[0]) * u + Math.cos(ang) * r, a[1] + 0.9 + (b[1] - a[1]) * u + Math.sin(ang) * r, a[2] + (b[2] - a[2]) * u + Math.sin(ang * 1.0) * r * 0.3, -Math.sin(ang) * 2, Math.cos(ang) * 2, 0, 0.35, 0.09, k ? F.k : F.c, u * 0.1, 0, 5); }
    puffs(a[0], a[1], a[2], 8, 2, F.c2, 0.9, 0.5, 0.2); flash(b[0], b[1] + 0.5, b[2], 1.4, 0.14, F.k); return; }
  const x = F.mine ? F.P.ppos[0] : F.ox, y = (F.mine ? F.P.ppos[1] : F.gy), z = F.mine ? F.P.ppos[2] : F.oz;
  F.P.ring(3, x, y + 0.3, z, 0, 0.5, 2.0, 0.5, 0.8, F.c); F.P.ring(4, x, y + 1.0, z, 0, 0.4, 1.6, 0.45, 0.6, F.k);
  orbit(x, y, z, 1.0, 22, F.c2, 0.6, 0.09, 1.8, 9, 1.2); orbit(x, y + 0.3, z, 0.7, 12, F.k, 0.5, 0.08, 1.4, -8, 1.0);
};
S.steam = m => {   // Bật Hơi: a column of white steam under the feet and a ring of vents, the body shot upward
  const a = m.from, b = m.to; for (let i = 0; i < n(12); i++) G(a[0] + (rnd() - 0.5) * 0.8, a[1] + 0.2, a[2] + (rnd() - 0.5) * 0.8, 0.5, 1.7, 0.7, STEAM, 0.55, (rnd() - 0.5) * 1.5, 3 + rnd() * 3, (rnd() - 0.5) * 1.5);
  F.P.ring(2, a[0], a[1] + 0.1, a[2], 0, 0.3, 2.6, 0.4, 0.8, F.c); line(a[0], a[1], a[2], b[0], b[1], b[2], 10, 0.12, 0.4, STEAM, 0.5, 5);
  sparkRing(a[0], a[1], a[2], 2.4, 16, F.c, 0.35, 0.09, 0.5);
};
// ---- buffs and guards ----------------------------------------------------------------------------------------------------------
S.guard = m => {   // Giơ Khiên / Lưới Bảo Vệ: a shell of two tilted hoops and sparks orbiting (hex hoops for Cơ Sư), lasting as an aura
  const p = F.P.ppos, x = F.mine ? p[0] : F.ox, y = F.mine ? p[1] : F.gy, z = F.mine ? p[2] : F.oz; F.P.ring(3, x, y + 0.1, z, 0, 0.4, 1.9, 0.5, 0.9, F.c); F.P.ring(4, x, y + 1.1, z, 0, 0.4, 1.5, 0.45, 0.7, F.k);
  F.P.arc(3, x, y + 1.0, z, F.yaw + 1.57, 0, 1.0, 0.5, 1.4, 0.5, 0.8, F.c); F.P.arc(3, x, y + 1.0, z, F.yaw, 0, -1.0, 0.5, 1.4, 0.5, 0.7, F.c2);
  orbit(x, y, z, 1.2, 20, F.c, 0.6, 0.1, 1.8, 7, 0.4); if (m.dur) F.P.emit(F.mine ? 1 : 0, x, y, z, Math.min(m.dur, 8), 1, 1.1, F.c);
  G(x, y + 1.0, z, 1.0, 3.4, 0.5, F.c, 0.35);
};
S.rune = m => {   // Hai Tay / Nạp Liên Hoàn: a ground sigil (two counter rings, glyph ticks) and glyph sparks rising in the class colour
  const p = F.P.ppos, x = F.mine ? p[0] : F.ox, y = F.mine ? p[1] : F.gy, z = F.mine ? p[2] : F.oz; F.P.ring(3, x, y + 0.05, z, 0, 0.6, 2.0, 0.7, 0.9, F.c); F.P.ring(4, x, y + 0.08, z, 0, 0.3, 1.2, 0.6, 0.7, F.k);
  for (let i = 0; i < n(12); i++) { const a = i / 12 * TAU; spark(x + Math.cos(a) * 1.6, y + 0.1, z + Math.sin(a) * 1.6, 0, 2.4 + rnd() * 1.5, 0, 0.7, 0.1, i & 1 ? F.k : F.c, i * 0.02, 0, 6); }
  G(x, y + 0.2, z, 0.6, 2.6, 0.5, F.c, 0.5); if (m.dur) F.P.emit(F.mine ? 1 : 0, x, y, z, Math.min(m.dur, 6), 1, 0.9, F.c);
};
S.focus = m => {   // Nín Thở: a hoop collapsing onto the eye, sparks drawn inward, a single glint
  const x = F.ox + F.dx * 0.8, y = F.oy, z = F.oz + F.dz * 0.8; F.P.arc(3, x, y, z, Math.atan2(F.dx, F.dz), 0, 0, 1.6, 0.1, 0.5, 0.7, F.c);
  for (let i = 0; i < n(14); i++) { const a = i / 14 * TAU, px = -F.dz; spark(x + px * Math.cos(a) * 1.3, y + Math.sin(a) * 1.3, z + F.dx * Math.cos(a) * 1.3, -px * Math.cos(a) * 2.6, -Math.sin(a) * 2.6, -F.dx * Math.cos(a) * 2.6, 0.5, 0.08, F.k, 0, 0, 5); }
  G(x, y, z, 0.1, 0.9, 0.5, F.k, 0.6, 0, 0, 0, 0.35);
};
S.flare = m => {   // Pháo Sáng: three flares thrown up and out, hot white heads with glow trails that drift down
  const p = F.mine ? F.P.ppos : [F.ox, F.gy, F.oz];
  for (let i = 0; i < 3; i++) { const a = F.yaw + (i - 1) * 1.1 + 3.14; const vx = Math.cos(a) * 3, vz = Math.sin(a) * 3;
    for (let k = 0; k < n(14); k++) { const u = k / 14; spark(p[0] + vx * u * 0.7, p[1] + 1.6 + 5 * u - 2 * u * u * 1.5, p[2] + vz * u * 0.7, vx * 0.3, 1.5 - u * 3, vz * 0.3, 0.5 + u * 0.4, 0.09, k % 3 ? F.c2 : F.k, u * 0.35, 1.5, 3); }
    G(p[0] + vx * 0.7, p[1] + 4.2, p[2] + vz * 0.7, 0.4, 1.6, 0.9, F.k, 0.8, vx * 0.1, -0.6, vz * 0.1, 0.3); G(p[0] + vx * 0.7, p[1] + 4.2, p[2] + vz * 0.7, 0.6, 2.8, 1.1, F.c, 0.5, vx * 0.1, -0.6, vz * 0.1, 0.3); }
  F.P.ring(3, p[0], p[1] + 0.1, p[2], 0, 0.4, 1.6, 0.4, 0.7, F.c);
};
// ---- Thợ Máy ------------------------------------------------------------------------------------------------------------------------
S.heat = m => {   // Lò Cháy Đỏ: a wide red-hot pulse across 12 m with embers rising from the ground and a heat glow
  const p = F.P.ppos, x = F.mine ? p[0] : F.ox, y = F.mine ? p[1] : F.gy, z = F.mine ? p[2] : F.oz; F.P.ring(1, x, y + 0.1, z, 0, 0.8, 12, 0.7, 0.8, F.c); F.P.ring(2, x, y + 0.12, z, 0, 0.4, 7, 0.5, 0.7, F.k);
  for (let i = 0; i < n(40); i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * 11; spark(x + Math.cos(a) * d, y + 0.2, z + Math.sin(a) * d, 0, 1.5 + rnd() * 3, 0, 0.9 + rnd() * 0.6, 0.1, rnd() < 0.3 ? F.k : F.c, d / 24, 0, 2); }
  G(x, y + 0.8, z, 1.5, 6, 0.6, F.c, 0.45); if (m.dur) F.P.emit(F.mine ? 1 : 0, x, y, z, Math.min(m.dur, 6), 1, 2.5, F.c);
};
S.repair = m => {   // Sửa Nóng / Cờ Lê / Sửa Tay: green plus signs rising, a soft ring, a wrench flash
  const p = F.P.ppos, x = F.mine ? p[0] : F.ox, y = F.mine ? p[1] : F.gy, z = F.mine ? p[2] : F.oz; F.P.ring(3, x, y + 0.05, z, 0, 0.4, 2.0, 0.6, 0.8, GREEN);
  for (let i = 0; i < n(6); i++) { const a = rnd() * TAU, d = 0.5 + rnd() * 0.8, cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d, cy = y + 0.3, vy = 1.4 + rnd(), dl = rnd() * 0.3;   // a plus: five sparks
    spark(cx, cy, cz, 0, vy, 0, 0.8, 0.12, GREEN, dl); spark(cx - 0.12, cy, cz, 0, vy, 0, 0.8, 0.1, GREEN, dl); spark(cx + 0.12, cy, cz, 0, vy, 0, 0.8, 0.1, GREEN, dl); spark(cx, cy + 0.12, cz, 0, vy, 0, 0.8, 0.1, GREEN, dl); spark(cx, cy - 0.12, cz, 0, vy, 0, 0.8, 0.1, GREEN, dl); }
  G(x, y + 1, z, 0.6, 2.4, 0.5, GREEN, 0.4); orbit(x, y, z, 0.9, 10, F.c, 0.6, 0.08, 1.6, 5, 0.8); hits(m, GREEN, F.k, 0.7);
};
S.turret = m => {   // Ụ Nỏ: a brass pad flashes, a spark column assembles it, rotating ticks
  const at = m.at; F.P.ring(5, at[0], at[1] - 0.6, at[2], 0, 0.3, 1.4, 0.5, 0.85, F.c); sparkRing(at[0], at[1] - 0.6, at[2], 1.4, 14, F.k, 0.4, 0.09, 1.5);
  for (let i = 0; i < n(18); i++) spark(at[0] + (rnd() - 0.5) * 0.6, at[1] - 0.5, at[2] + (rnd() - 0.5) * 0.6, 0, 2 + rnd() * 3, 0, 0.5, 0.1, rnd() < 0.4 ? F.k : F.c, i * 0.015, 3, 5);
  G(at[0], at[1] - 0.3, at[2], 0.4, 1.8, 0.35, F.c, 0.6); F.P.pillar(0, at[0], at[1] - 0.6, at[2], 1.8, 0.4, F.c);
};
S.flame = m => { const at = m.at; S.turret(m); for (let i = 0; i < n(20); i++) G(at[0] + (rnd() - 0.5) * 0.6, at[1] - 0.4, at[2] + (rnd() - 0.5) * 0.6, 0.4, 1.3, 0.5, i & 1 ? FIRE[0] : FIRE[2], 0.6, 0, 2 + rnd() * 2, 0); };
S.mine = m => { const at = m.at; F.P.ring(5, at[0], at[1] - 0.6, at[2], 0, 0.2, 1.0, 0.4, 0.85, F.c); G(at[0], at[1] - 0.5, at[2], 0.2, 0.9, 0.3, F.k, 0.7); sparkRing(at[0], at[1] - 0.6, at[2], 0.9, 8, F.c, 0.3, 0.08, 0.3); };
S.hammer = m => { S.quake(m, true); };
S.quake = (m, small) => {   // Cú Nện / Búa Trời: a ground ring, radial cracks of sparks and a debris fountain
  const at = m.at || [F.ox + F.dx * 2, F.gy + 0.9, F.oz + F.dz * 2], r = m.r || 3, y = at[1] - 0.8;
  F.P.ring(1, at[0], y + 0.1, at[2], 0, r * 0.2, r, 0.45, 0.9, F.c); F.P.ring(2, at[0], y + 0.12, at[2], 0, r * 0.1, r * 0.65, 0.35, 0.6, F.k); flash(at[0], y + 0.4, at[2], r * 0.7, 0.14, F.k);
  for (let i = 0; i < n(16); i++) { const a = i / 16 * TAU; spark(at[0], y + 0.15, at[2], Math.cos(a) * r * 2.2, 0.2, Math.sin(a) * r * 2.2, 0.25, 0.1, F.c2, 0, 0, 9); }
  burst(at[0], y + 0.3, at[2], 18, 4, 0.7, 0.12, F.c, 9); puffs(at[0], y, at[2], 10, r, SMOKE, 1.0, 0.7, 0.8); hits(m, F.c, F.k, 1.2);
};
S.wall = m => { const at = m.at, px = m.px; for (let i = 0; i < n(30); i++) { const w = (rnd() - 0.5) * (m.w || 5); spark(at[0] + px[0] * w, at[1] + rnd() * (m.h || 3), at[2] + px[1] * w, 0, 2.5 + rnd() * 2, 0, 0.5, 0.13, rnd() < 0.4 ? F.k : F.c, 0, 2, 4); } puffs(at[0], at[1], at[2], 8, (m.w || 5), SMOKE, 1.0, 0.6, 0.3); };
// ---- Xạ Thủ and Cơ Sư projectiles -------------------------------------------------------------------------------------------
S.bolt = m => {   // Đạn Đánh Dấu / Nỏ Vai: a muzzle flash, hot tracers with a comet head, a reticle ring where a marked one is hit
  const n8 = m.n || 1, len = Math.min(m.len || 20, 60), yaw = Math.atan2(F.dz, F.dx), cp = Math.sqrt(Math.max(0, 1 - F.dy * F.dy));
  flash(F.ox + F.dx * 0.9, F.oy - 0.25, F.oz + F.dz * 0.9, 1.2, 0.1, F.k); G(F.ox + F.dx * 0.9, F.oy - 0.25, F.oz + F.dz * 0.9, 0.2, 0.9, 0.18, F.c, 0.8);
  for (let s = 0; s < n8; s++) {
    const a = n8 > 1 && m.spread ? (s - (n8 - 1) / 2) * m.spread * Math.PI / 180 : 0, dx = Math.cos(yaw + a) * cp, dz = Math.sin(yaw + a) * cp, ex = F.ox + dx * len, ey = F.oy - 0.25 + F.dy * len, ez = F.oz + dz * len;
    line(F.ox + dx, F.oy - 0.25 + F.dy, F.oz + dz, ex, ey, ez, n8 > 3 ? 12 : 22, n8 > 3 ? 0.07 : 0.1, 0.25, s & 1 ? F.k : F.c, 0.04, 12, 0.07);
    for (let i = 0; i < 3; i++) G(F.ox + dx * (len * 0.4 + i * 1.5), F.oy - 0.25 + F.dy * (len * 0.4), F.oz + dz * (len * 0.4 + i * 1.5), n8 > 3 ? 0.3 : 0.5, 0.1, 0.18, F.c, 0.7, 0, 0, 0, i * 0.01);
  }
  hits(m, F.c, F.k, 1.1); if (m.sk === 'dan_danh_dau' && m.hits && m.hits[0]) { const h = m.hits[0]; F.P.arc(3, h[0], h[1], h[2], F.yaw, 0, 0.8, 1.8, 0.5, 0.9, 0.9, F.k); }
};
S.beam = m => S.bolt(m);
S.blast = m => {   // Bình Hơi Nổ: a white-hot core, an orange fireball of sparks, a shockwave, shards flying to what they hit
  const at = m.at, r = m.r || 4; flash(at[0], at[1] - 0.5, at[2], r * 1.3, 0.16, F.k); G(at[0], at[1] - 0.4, at[2], r * 0.3, r * 1.2, 0.4, FIRE[0], 0.9); G(at[0], at[1] - 0.2, at[2], r * 0.2, r * 0.8, 0.5, FIRE[2], 0.8, 0, 1.2, 0);
  F.P.ring(1, at[0], at[1] - 0.7, at[2], 0, r * 0.2, r * 1.1, 0.4, 0.95, F.c); F.P.ring(2, at[0], at[1] - 0.65, at[2], 0, r * 0.1, r * 0.7, 0.3, 0.7, FIRE[2]);
  burst(at[0], at[1] - 0.3, at[2], 30, r * 1.6, 0.6, 0.14, FIRE[0], 6, 3); burst(at[0], at[1] - 0.3, at[2], 14, r * 1.1, 0.5, 0.1, F.k, 6, 5); puffs(at[0], at[1] - 0.8, at[2], 8, r, STEAM, 1.3, 0.9, 1.2);
  if (m.hits) for (let i = 1; i < m.hits.length && i < 8; i++) { const h = m.hits[i]; line(at[0], at[1] - 0.2, at[2], h[0], h[1], h[2], 6, 0.07, 0.2, F.k, 0.05, 10); }
  hits(m, FIRE[0], F.k, 1.0);
};
S.smoke = m => {   // Khói Mù / Ngụy Trang: a bank of grey-white puffs rolling out to r, slow and heavy, thin ring on the ground
  const p = F.P.ppos, x = F.mine ? p[0] : F.ox, y = F.mine ? p[1] : F.gy, z = F.mine ? p[2] : F.oz, r = m.r || 8; F.P.ring(1, x, y + 0.08, z, 0, 1, r, 0.8, 0.45, SMOKE);
  for (let i = 0; i < n(26); i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.8; G(x + Math.cos(a) * d * 0.2, y + 0.8 + rnd(), z + Math.sin(a) * d * 0.2, 1.5, 3.8 + rnd() * 2, 1.4 + rnd() * 0.6, rnd() < 0.5 ? SMOKE : STEAM, 0.5, Math.cos(a) * d / 1.4, 0.4, Math.sin(a) * d / 1.4); }
};
S.snare = m => {   // Bẫy Dây: a rope ring on the ground that cinches in, cross lines of sparks, yellow-red thread
  const at = m.at, r = m.r || 3, y = at[1] - 0.7; F.P.ring(1, at[0], y + 0.1, at[2], 0, r * 1.15, r * 0.35, 0.55, 0.95, F.c); F.P.ring(2, at[0], y + 0.12, at[2], 0, r * 0.9, r * 0.2, 0.5, 0.8, F.c2);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI; line(at[0] + Math.cos(a) * r, y + 0.2, at[2] + Math.sin(a) * r, at[0] - Math.cos(a) * r, y + 0.2, at[2] - Math.sin(a) * r, 8, 0.06, 0.4, F.c2, 0.02, 0, 0.12); }
  for (let i = 0; i < n(16); i++) { const a = i / 16 * TAU; spark(at[0] + Math.cos(a) * r, y + 0.2, at[2] + Math.sin(a) * r, -Math.cos(a) * r * 1.2, 0.6, -Math.sin(a) * r * 1.2, 0.5, 0.09, F.k, 0, 0, 3); }
  hits(m, F.c, F.k, 0.8);
};
S.taunt = m => { const x = F.ox, y = F.gy, z = F.oz, r = m.r || 12; F.P.ring(1, x, y + 0.1, z, 0, 1, r, 0.6, 0.8, F.c); F.P.ring(2, x, y + 0.12, z, 0, 0.6, r * 0.6, 0.5, 0.7, F.k); orbit(x, y, z, 1, 12, F.c, 0.5, 0.1, 2, 6, 1.5); G(x, y + 1.7, z, 0.5, 2.4, 0.4, F.c, 0.6); };
// ---- Cơ Sư drones ---------------------------------------------------------------------------------------------------------------
S.bees = m => {   // Đàn Ong: a hex ring on the ground, yellow-green motes lifting off and buzzing out, then the orbit emitter
  const at = m.at; F.P.ring(5, at[0], at[1] - 0.9, at[2], 0, 0.3, 1.6, 0.5, 0.85, F.c); G(at[0], at[1] - 0.3, at[2], 0.4, 2.4, 0.4, F.c, 0.5);
  for (let i = 0; i < n(24); i++) { const a = rnd() * TAU; spark(at[0] + Math.cos(a) * 0.4, at[1] - 0.6, at[2] + Math.sin(a) * 0.4, Math.cos(a) * 3, 1 + rnd() * 3, Math.sin(a) * 3, 0.7, 0.1, i % 3 ? F.c2 : F.k, i * 0.012, 0, 3); }
  F.P.emit(F.mine ? 1 : 0, at[0], at[1], at[2], Math.min(m.dur, 10), 2, 1.5, F.c2);
};
S.minion = m => { const at = m.at; F.P.ring(5, at[0], at[1] - 0.9, at[2], 0, 0.3, 1.2, 0.5, 0.85, F.c); G(at[0], at[1] - 0.4, at[2], 0.3, 1.8, 0.35, F.k, 0.5); orbit(at[0], at[1] - 0.8, at[2], 0.8, 14, F.c, 0.6, 0.09, 1.2, 4, 1.5); F.P.emit(F.mine ? 1 : 0, at[0], at[1], at[2], Math.min(m.dur, 12), 2, 1.3, F.c); };
S.swarm = m => {   // Lệnh Tập Kích: drones as glow dots streaking from the caster to the aim point, converging
  const at = m.at; for (let i = 0; i < 7; i++) { const a = rnd() * TAU, sx = F.ox + Math.cos(a) * 1.2, sz = F.oz + Math.sin(a) * 1.2; line(sx, F.oy + rnd(), sz, at[0], at[1], at[2], 8, 0.08, 0.3, i & 1 ? F.c : F.c2, 0.2, 8, 0.2); }
  F.P.ring(1, at[0], at[1] - 0.7, at[2], 0, 0.4, m.r || 4, 0.5, 0.85, F.c); flash(at[0], at[1], at[2], 2, 0.14, F.k); hits(m, F.c, F.k);
};
S.punch = m => { const x = F.ox + F.dx * 1.7, y = F.oy - 0.55, z = F.oz + F.dz * 1.7; F.P.arc(3, x, y, z, Math.atan2(F.dx, F.dz), 0, 0, 0.3, 1.4, 0.25, 0.9, F.c); flash(x, y, z, 1.8, 0.12, F.k); puffs(x, y - 0.4, z, 6, 2, STEAM, 0.9, 0.5, 0.4); sparkRing(x, F.gy, z, 2.2, 14, F.c2, 0.35, 0.09, 0.8); hits(m, F.c, F.k, 1.2); };
// events from the 10 Hz field tick (no cast of their own): a turret / drone shot, a mine blast, a rain strike, tinted by the skill that made them
S.shot = m => {
  const a = m.o, b = m.to, st = m.sk && SKILLS[m.sk] && SKILLS[m.sk].spec.fx;
  if (st === 'flame') { for (let i = 0; i < n(10); i++) { const u = rnd(); G(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, 0.3, 1.0, 0.3, i & 1 ? FIRE[0] : FIRE[2], 0.7, 0, 1.2, 0); } line(a[0], a[1], a[2], b[0], b[1], b[2], 8, 0.1, 0.25, FIRE[2], 0.4, 4, 0.08); }
  else if (st === 'bees') { line(a[0], a[1], a[2], b[0], b[1], b[2], 6, 0.06, 0.16, F.c2, 0.05, 8, 0.06); G(b[0], b[1], b[2], 0.1, 0.5, 0.15, F.c, 0.7); }
  else { line(a[0], a[1], a[2], b[0], b[1], b[2], 7, 0.08, 0.16, F.k, 0.03, 10, 0.06); G(a[0], a[1], a[2], 0.15, 0.6, 0.1, F.c, 0.7); G(b[0], b[1], b[2], 0.1, 0.5, 0.14, F.c, 0.6); }
};
S.boom = m => { const o = m.o; flash(o[0], o[1], o[2], 4, 0.15, F.k); G(o[0], o[1], o[2], 0.5, 4, 0.4, F.c, 0.8); F.P.ring(7, o[0], o[1] - 0.2, o[2], 0, 0.5, 4.2, 0.4, 0.9, F.c); burst(o[0], o[1], o[2], 26, 6, 0.6, 0.13, F.c, 8, 3); burst(o[0], o[1], o[2], 10, 4, 0.5, 0.18, F.c2, 8); puffs(o[0], o[1] - 0.3, o[2], 6, 3, SMOKE, 1.2, 0.8, 1); };
S.strike = m => { const o = m.o; F.P.ring(8, o[0], o[1] + 0.1, o[2], 0, 0.3, 2.2, 0.3, 0.8, F.c); line(o[0], o[1] + 12, o[2], o[0], o[1], o[2], 10, 0.12, 0.25, F.k, 0.2, 14); flash(o[0], o[1] + 0.3, o[2], 2.2, 0.12, F.k); burst(o[0], o[1] + 0.2, o[2], 12, 4, 0.45, 0.1, F.c); };
S.reflect = m => { const o = m.o; F.P.arc(3, o[0], o[1], o[2], F.yaw, 0, 0, 0.3, 1.5, 0.3, 0.9, FIRE[2]); burst(o[0], o[1], o[2], 14, 5, 0.3, 0.08, F.k, 3, 6); flash(o[0], o[1], o[2], 1.4, 0.12, F.k); };
S.mark = m => { const o = m.o; F.P.arc(3, o[0], o[1], o[2], F.yaw, 0, 1.2, 1.6, 0.5, 0.8, 0.9, F.c); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; line(o[0] + Math.cos(a) * 1.4, o[1], o[2] + Math.sin(a) * 1.4, o[0] + Math.cos(a) * 0.5, o[1], o[2] + Math.sin(a) * 0.5, 4, 0.07, 0.4, F.k, 0.02, 0, 0.25); } };
S.gale = S.wave = m => S.bolt(m);

export const STYLED = new Set(Object.keys(S));
// paint one `fx` event; false when the skill has no painter (the generic primitive look of skills.js is drawn instead)
export function paintSkill(pool, m, o) {
  const st = S[m.k]; if (!st) return false;
  const K = m.sk && SKILLS[m.sk], pal = (K && PAL[K.cls]) || (m.k === 'flame' || m.k === 'boom' ? FIRE : NEUTRAL);
  F.P = pool; F.c = pal[0]; F.k = pal[1]; F.c2 = pal[2]; F.q = o.q; F.calm = !!o.calm; F.still = !!o.still; F.mine = !!o.mine; F.m = m;
  const e = m.o || m.from || m.at || pool.ppos, d = m.d || [1, 0, 0]; F.ox = e[0]; F.oy = e[1]; F.oz = e[2]; F.dx = d[0]; F.dy = d[1]; F.dz = d[2]; F.yaw = Math.atan2(d[0], d[2]); F.gy = (m.o ? e[1] - 1.6 : e[1]);
  if (F.mine && (m.k === 'guard' || m.k === 'rune' || m.k === 'wind' || m.k === 'heat' || m.k === 'repair' || m.k === 'smoke' || m.k === 'flare')) { F.ox = pool.ppos[0]; F.oz = pool.ppos[2]; F.gy = pool.ppos[1]; }
  st(m); return true;
}

// sound of each look (ids of SOUNDS in shared/data/feedback.js) and the pitch of each class (heavier for the workshop, airy for the pilots)
export const SKILL_SOUND = { slash: 'skill.slash', thrust: 'skill.thrust', bash: 'skill.bash', whirl: 'skill.slash', surge: 'skill.dash', roll: 'skill.dash', wind: 'skill.wind', steam: 'skill.steam', guard: 'skill.guard', rune: 'skill.rune', focus: 'skill.focus', flare: 'skill.flare', heat: 'skill.heat', repair: 'skill.repair',
  turret: 'skill.build', mine: 'skill.build', wall: 'skill.build', minion: 'skill.build', bees: 'skill.swarm', swarm: 'skill.swarm', hammer: 'skill.quake', quake: 'skill.quake', punch: 'skill.quake', bolt: 'skill.shot', beam: 'skill.shot', gale: 'skill.shot', wave: 'skill.shot', shot: 'skill.shot', blast: 'skill.blast', boom: 'skill.blast', strike: 'skill.blast',
  smoke: 'skill.smoke', snare: 'skill.snare', taunt: 'skill.taunt', flame: 'skill.flame', reflect: 'skill.slash', mark: 'skill.focus' };
export const CLASS_PITCH = { tho_may: 0.88, hoa_tieu: 1.12, xa_thu: 1.0, kiem_khach: 1.05, co_su: 1.2 };
