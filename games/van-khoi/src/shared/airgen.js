// The first NPC air route (v8, M7; BRIEF A8-1, CONTENT §17 airfield_*): a scheduled airship between Bến Bay Làng Gió and
// Bến Bay Kinh Thành. Pure from the seed and the zone list, like the rail lines (railgen.js): only + - * / floor sqrt.
//
// The ship rests with its gondola on the round field of each Bến Bay (sky.js airfield), lifts off almost straight up (the
// first 20 m at 1.4 in 1), climbs at 0.3 in 1 to its cruising height, flies the course (straight, bent round the sky
// islands and sites it would meet, corners filleted on 90 m) and comes down the same way at the other field. Its cruise keeps 36 m over
// the ground under the course (the tallest trees are ~30 m; mountains count 40 m more per unit of `mount`, for their
// cliffs and ledges). The path is the line of the gondola floor; the server runs it as an NPC line (trains.js:
// timetable, far = a pure function of time, near = a body), the ship turns on the spot during its stop.
import { filletLine } from './railgen.js?v=20261214c';
import { AIRFIELD } from './sky.js?v=20261214c';
import { Path } from './rail.js?v=20261214c';

export const AIR = { vmax: 16, acc: 0.5, dwell: 40, lift: 1.4, liftH: 20, climb: 0.3, clear: 36, step: 2, fillet: 90 };
const sq = (x, z) => Math.sqrt(x * x + z * z);

// the lateral unit axis of a field whose ship leaves toward (dx, dz): the house stands on the axis most across the course
export const fieldLat = (dx, dz) => (Math.abs(dx) >= Math.abs(dz) ? [0, dz >= 0 ? -1 : 1] : [dx >= 0 ? -1 : 1, 0]);
// where the gondola rests (the field's centre) and where riders and the Trưởng Bến stand
export function fieldSpots(f) {
  const cx = f.x + 0.5, cz = f.z + 0.5, y = f.h + 1, [lx, lz] = f.lat;
  return { rest: [cx, y, cz], board: [cx + lx * AIRFIELD.BOARD, y, cz + lz * AIRFIELD.BOARD], master: [cx + lx * AIRFIELD.MASTER, y, cz + lz * AIRFIELD.MASTER], yaw: Math.atan2(-lz, -lx) };
}

// the horizontal course from A to B: straight, with a detour point beside each sky island or site it would pass within K of
function course(A, B, islands) {
  const P = [[A.x + 0.5, A.z + 0.5], [B.x + 0.5, B.z + 0.5]];
  for (let it = 0; it < 4; it++) {
    let hit = null;
    for (let i = 0; i < P.length - 1 && !hit; i++) {
      const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz;
      for (const o of islands) {
        const K = o.K, t = Math.max(0, Math.min(1, ((o.x - a[0]) * dx + (o.z - a[1]) * dz) / L2)), px = a[0] + dx * t, pz = a[1] + dz * t;
        if (sq(px - o.x, pz - o.z) < K && t > 0.05 && t < 0.95) { hit = { i, o, K, dx, dz, L: Math.sqrt(L2), px, pz }; break; }
      }
    }
    if (!hit) break;
    const { i, o, K, dx, dz, L, px, pz } = hit, nx = -dz / L, nz = dx / L, side = (px - o.x) * nx + (pz - o.z) * nz >= 0 ? 1 : -1;
    P.splice(i + 1, 0, [o.x + side * nx * (K + 12), o.z + side * nz * (K + 12)]);
  }
  return P;
}

// A, B: the two airfield zones { x, z, h, lat, name, site }; H: { ground(x, z), islands: [{ x, z, K }] (sky islands and sites to fly round)
export function planAir(A, B, H) {
  const xz = filletLine(course(A, B, H.islands), AIR.fillet, AIR.step), n = xz.length / 2;
  const dA = new Float64Array(n), dB = new Float64Array(n), need = new Float64Array(n);
  for (let i = 1; i < n; i++) dA[i] = dA[i - 1] + sq(xz[2 * i] - xz[2 * i - 2], xz[2 * i + 1] - xz[2 * i - 1]);
  for (let i = 0; i < n; i++) dB[i] = dA[n - 1] - dA[i];
  let cruise = Math.max(A.h, B.h) + 1 + AIR.liftH;
  for (let i = 0; i < n; i++) { need[i] = H.ground(xz[2 * i], xz[2 * i + 1]) + AIR.clear; if (dA[i] > 40 && dB[i] > 40) cruise = Math.max(cruise, need[i]); }
  cruise = Math.ceil(cruise);
  // each end climbs at 0.3 in 1, steeper (up to 0.8) where the ground rises toward the field, so the hull keeps 26 m over
  // the ground beyond the field's tree-free 36 m
  const k0 = 1 + AIR.liftH / AIR.lift, slope = (h, D) => { let k = AIR.climb; for (let i = 0; i < n; i++) if (D[i] > 36 && D[i] < 260) k = Math.max(k, (need[i] - AIR.clear + 28 - (h + 1 + AIR.liftH)) / (D[i] - k0)); return Math.min(0.8, k); };
  const kA = slope(A.h, dA), kB = slope(B.h, dB);
  const ramp = (d, k) => (d <= 1 ? 0 : d <= k0 ? (d - 1) * AIR.lift : AIR.liftH + (d - k0) * k);
  const y = new Float64Array(n);
  for (let i = 0; i < n; i++) y[i] = Math.min(cruise, A.h + 1 + ramp(dA[i], kA), B.h + 1 + ramp(dB[i], kB));
  // round the knees of the profile (±3 points) and keep the resting points on the fields
  const ys = Float64Array.from(y);
  for (let i = 1; i < n - 1; i++) { const r = Math.min(3, i, n - 1 - i); let s = 0; for (let k = -r; k <= r; k++) s += y[i + k]; ys[i] = s / (2 * r + 1); }
  for (let i = 0; i < n; i++) { if (dA[i] <= 1) ys[i] = A.h + 1; if (dB[i] <= 1) ys[i] = B.h + 1; }
  const pts = []; for (let i = 0; i < n; i++) pts.push(xz[2 * i], ys[i], xz[2 * i + 1]);
  const a = fieldSpots(A), b = fieldSpots(B), len = new Path(pts).len;
  return {
    id: 'air_lang_gio', name: `${A.name.replace('Bến Bay ', '')} – ${B.name.replace('Bến Bay ', '')}`, air: true, pts, len, cruise, flat: dA[n - 1], climb: [kA, kB],
    stations: [{ name: A.name, site: A.site, x: A.x, z: A.z, y: A.h + 1, s: 0, board: a.board, master: a.master, yaw: a.yaw, rest: a.rest, end: 0 },
      { name: B.name, site: B.site, x: B.x, z: B.z, y: B.h + 1, s: len, board: b.board, master: b.master, yaw: b.yaw, rest: b.rest, end: 1 }],
    need: Array.from(need),
  };
}
