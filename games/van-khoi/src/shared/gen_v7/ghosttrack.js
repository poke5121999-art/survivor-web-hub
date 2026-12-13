// FROZEN copy for genVersion 7 (worlds made by M6 builds up to rev 20261213c). Do not edit: those worlds regenerate their
// untouched terrain with this code (TDD §7). tests/m7-world.test.mjs guards it. Copied verbatim from src/shared before v8.
// The old loop of Hẻm Đá Son where Đầu Tàu Ma runs (boss 3, kỷ 3; PROGRESSION §2). Pure geometry in coordinates local to
// the altar cell (0, 0) at the arena floor (y 0 = the cell a player stands in): the loop of rails, the two dead-end
// spurs behind the Ghi Bẫy switches, the levers that throw them. One source for the generator (ruins7.js stamps the
// cells), the server (bosses: the train's path, where it leaves the loop) and the client (warning lamps, levers).
//
// The loop is a rounded rectangle 36 × 28 m (corner radius 9 m), run clockwise seen from above (+x along the north
// straight, +z down the east side). It is symmetric under a half turn about the altar, so the south switch, spur and lever
// are the north ones turned 180°.
import { filletLine, rasterise } from './railgen.js?v=20261214b';
import { cellsToPoints, smoothPoints, railName, Path, OPP, RAIL_TOP } from './rail.js?v=20261214b';

export const GHOST = { HX: 17.5, HZ: 13.5, R: 9, SPUR_R: 4, SW_X: -5.5, SPUR_END: 2.5, SPUR_Z: 25.5, LEVER: [-9, -10], LAMP_EVERY: 7 };
const turn = c => ({ x: -1 - c.x, z: -1 - c.z, a: OPP[c.a], b: OPP[c.b] });   // a cell turned 180° about the altar
let memo = null;
// { loop: cells [{x, z, a, b, id}], spurs: [{ cells, lever: [x, z], sw: [x, z] }], ... } (memoised: constant)
export function ghostCells() {
  if (memo) return memo;
  const { HX, HZ, R, SPUR_R, SW_X, SPUR_END, SPUR_Z, LEVER } = GHOST;
  const S = [0.5, -HZ], xz = filletLine([S, [HX, -HZ], [HX, HZ], [-HX, HZ], [-HX, -HZ], S], R);
  const loop = rasterise(xz); if (loop.length > 1 && loop[0].x === loop[loop.length - 1].x && loop[0].z === loop[loop.length - 1].z) loop.pop();
  // the spur: one row outside the north straight from the switch, then a 4 m bend away from the loop to a buffer stop
  const spur = rasterise(filletLine([[SW_X, -HZ - 1], [SPUR_END, -HZ - 1], [SPUR_END, -SPUR_Z]], SPUR_R));
  const name = c => railName(c.a, c.b);
  for (const c of [...loop, ...spur]) c.id = name(c);
  const north = { cells: spur, lever: LEVER.slice(), sw: [SW_X, -HZ] };
  const south = { cells: spur.map(c => { const t = turn(c); t.id = name(t); return t; }), lever: [-1 - LEVER[0], -1 - LEVER[1]], sw: [-SW_X, HZ] };
  memo = { loop, spurs: [north, south] };
  return memo;
}
// world paths for an arena whose altar cell is at (X, Y, Z): the loop (closed, s grows clockwise), and per spur the path the
// train takes when the switch is thrown: from the loop at the switch onto the spur to its buffer, with sOn (the loop s where
// it leaves)
export function ghostPaths(X, Y, Z) {
  const G = ghostCells(), y = Y + RAIL_TOP;
  const toW = pts => { const o = []; for (let i = 0; i < pts.length; i += 3) o.push(pts[i] + X, y, pts[i + 2] + Z); return o; };
  const lp = cellsToPoints(G.loop.map(c => ({ ...c, y: 0 })));
  lp.push(lp[0], lp[1], lp[2]);
  const loop = new Path(toW(smoothPoints(lp, 3)), true);
  const spurs = G.spurs.map((sp, i) => {
    const sOn = loop.nearest(sp.sw[0] + 0.5 + X, null, sp.sw[1] + 0.5 + Z).s, at = loop.at(sOn);
    const raw = cellsToPoints(sp.cells.map(c => ({ ...c, y: 0 }))), dir = i === 0 ? 1 : -1, pts = [at[0], at[1], at[2]];
    for (let k = 0; k < raw.length; k += 3) { const wx = raw[k] + X, wz = raw[k + 2] + Z; if ((wx - at[0]) * dir > 2) pts.push(wx, y, wz); }
    return { path: new Path(smoothPoints(pts, 2)), sOn, lever: [sp.lever[0] + X + 0.5, Y, sp.lever[1] + Z + 0.5], leverCell: [sp.lever[0] + X, Y, sp.lever[1] + Z], sw: [at[0], at[2]] };
  });
  return { loop, spurs };
}
// the warning lamps beside the loop (both sides, every LAMP_EVERY m): [x, z, s] world, outward side first
export function ghostLamps(paths) {
  const out = [], L = paths.loop, n = Math.floor(L.len / GHOST.LAMP_EVERY);
  for (let k = 0; k < n; k++) { const s = (k + 0.5) * L.len / n, a = L.at(s), yaw = L.yaw(s); for (const side of [1, -1]) out.push([a[0] - Math.sin(yaw) * 2.1 * side, a[2] + Math.cos(yaw) * 2.1 * side, s]); }
  return out;
}
