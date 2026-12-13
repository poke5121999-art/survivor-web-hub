// A8-6 (TDD §21): which columns the client asks for, in order. Normally nearest first in a disc of radius V + 1 round the
// player's column. Moving fast (a train at up to 30 m/s, later an aircraft at 60) the 12 columns straight ahead along the
// direction of travel go first, then the disc with the half ahead before the half behind, so the columns the rider is
// about to see are generated and meshed before they come into view. Nothing beyond the disc: the client keeps columns
// only to V + 2. Pure (no DOM): the client and tests/m6-train-ride.test.mjs use it.
export const AHEAD = 12, FAST = 8;
export function streamOrder(cx0, cz0, V, vel, known) {
  const sp = vel ? Math.hypot(vel[0], vel[1]) : 0, fast = sp > FAST, ux = fast ? vel[0] / sp : 0, uz = fast ? vel[1] / sp : 0, R = V + 1, out = [], key = new Map();
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
    const d = dx * dx + dz * dz; if (d > R * R) continue;
    const k = (cx0 + dx) + ',' + (cz0 + dz); if (known && known.has(k)) continue;
    const along = dx * ux + dz * uz; key.set(k, out.length); out.push([Math.sqrt(d) - (fast ? along * 0.9 : 0), cx0 + dx, cz0 + dz]);
  }
  if (fast) {   // the route ahead: the cells under the ray, 12 of them, nearest first
    let n = 0; for (let s = 0.5; s <= R && n < AHEAD; s += 0.5) { const k = Math.floor(cx0 + 0.5 + ux * s) + ',' + Math.floor(cz0 + 0.5 + uz * s), i = key.get(k); if (i !== undefined && out[i][0] > -100) { out[i][0] = -100 + s; n++; } }
  }
  out.sort((a, b) => a[0] - b[0]);
  return out.map(o => [o[1], o[2]]);
}
