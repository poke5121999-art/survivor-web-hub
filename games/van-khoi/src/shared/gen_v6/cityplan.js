// FROZEN copy for genVersion 6 (worlds made by builds 20261212k and later until v7). Do not edit: those worlds regenerate
// their untouched terrain with this code (TDD §7). tests/genversion.test.mjs guards it. Copied verbatim from src/shared before v7.
// City planner (M5, generator v6; WORLDS §4, TDD §19): `cityPlan(seed, site)` lays out a walled capital once per seed:
// the ground (following the terrain, its relief softened), the wall with four gates and corner towers, districts
// (palace, square, market, temple, lake garden, noble quarter, workshops by the wall, houses), an avenue cross from
// gate to gate, side streets grown from them on a jittered grid with some segments dropped and some narrowed to
// alleys, lots cut along every street-facing edge of each block, and a building assigned to every lot by district
// and style. The plan is small data (grids of the ground height, the surface block and the cell class, a list of
// elements); `stampCity` writes one 16 x 16 column of it, building each element's blocks (style module) only when a
// column needs them, so the city crosses chunk borders the same way every other structure does.
import { hash2 } from '../hash.js?v=20261214b';
import { ID } from '../blocks.js?v=20261214b';
import { Build, AIR, blit, FACING_K } from './buildings.js?v=20261214b';
import { moduleOf, WALL_H } from './daiphong.js?v=20261214b';

export const CITY = { R: 104, N: 288, FULL: 118 };   // inner wall face (half size), plan square, fully flattened half size
const CW = 16;
// cell classes
export const C = { OUT: 0, OPEN: 1, AVENUE: 2, STREET: 3, ALLEY: 4, PLAZA: 5, WALL: 6, RING: 7, LOT: 8, COURT: 9, WATER: 10, GARDEN: 11, ROAD: 12, STALL: 13, PWALL: 14, BRIDGE: 15 };
const WALKS = new Set([C.AVENUE, C.STREET, C.ALLEY, C.PLAZA, C.RING, C.ROAD, C.STALL, C.COURT]);
export const isWalk = c => WALKS.has(c);
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// where a building's door lands: rotation k, door cell (world) -> origin of the rotated box
function originFor(D, k, dx, dz) {
  const [lx, , lz] = D.door;
  const rx = k === 0 ? lx : k === 1 ? D.d - 1 - lz : k === 2 ? D.w - 1 - lx : lz, rz = k === 0 ? lz : k === 1 ? lx : k === 2 ? D.d - 1 - lz : D.w - 1 - lx;
  return [dx - rx, dz - rz];
}
const rotXZ = (lx, lz, w, d, k) => (k === 0 ? [lx, lz] : k === 1 ? [d - 1 - lz, lx] : k === 2 ? [w - 1 - lx, d - 1 - lz] : [lz, w - 1 - lx]);

function groundGrid(site, X0, Z0, N, H, FULL) {
  const S = 24, n = N / S + 1, raw = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) raw[j * n + i] = site.sample(X0 + i * S, Z0 + j * S);
  const sm = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= n || jj >= n) continue; s += raw[jj * n + ii]; c++; } sm[j * n + i] = s / c; }
  const lo = Math.max(site.sea + 2, site.h0 - 4), hi = site.h0 + 6;
  for (let k = 0; k < n * n; k++) sm[k] = Math.max(lo, Math.min(hi, site.h0 + (sm[k] - site.h0) * 0.45));
  const hg = new Int16Array(N * N), row = new Float32Array(n);
  for (let v = 0; v < N; v++) {
    const fz = v / S, j = Math.min(n - 2, Math.floor(fz)), tz = fz - j;
    for (let i = 0; i < n; i++) row[i] = sm[j * n + i] * (1 - tz) + sm[(j + 1) * n + i] * tz;
    for (let i = 0, u = 0; i < n - 1; i++) { const a = row[i], d = (row[i + 1] - a) / S; for (let t = 0; t < S && u < N; t++, u++) hg[v * N + u] = (a + d * t + 0.5) | 0; }
  }
  return hg;
}
function ringClasses(cls, aux, N, H, R, FULL) {
  // by the ring distance d = max(|x|, |z|) (cells centred, so -1 and 0 are both ring 0): filled in row segments
  const of = d => (d <= R - 5 ? C.OPEN : d <= R - 1 ? C.RING : d <= R + 3 ? C.WALL : d >= R + 7 && d <= R + 10 ? C.ROAD : d <= FULL ? C.GARDEN : C.OUT);
  const cuts = [R - 5, R - 1, R + 3, R + 6, R + 10, FULL, H - 1];
  for (let v = 0; v < N; v++) {
    const dz = v < H ? H - 1 - v : v - H, row = v * N;
    cls.fill(of(dz), row + H - 1 - dz, row + H + dz + 1);   // |x| <= dz: the row's own ring
    if (dz === R || dz === R + 3) aux.fill(dz === R ? 2 : 1, row + H - 1 - dz, row + H + dz + 1);
    let a = dz + 1;
    for (const c of cuts) { if (c < a) continue; const b = Math.min(c, H - 1), k = of(a); cls.fill(k, row + H + a, row + H + b + 1); cls.fill(k, row + H - 1 - b, row + H - a); a = b + 1; if (a > H - 1) break; }
    if (dz < R) { aux[row + H + R] = 2; aux[row + H - 1 - R] = 2; }
    if (dz < R + 3) { aux[row + H + R + 3] = 1; aux[row + H - 1 - R - 3] = 1; }
  }
}
function flood(cls, seen, N, i0) {
  const stack = [i0], cells = []; seen[i0] = 1; let ux0 = i0 % N, ux1 = ux0, vz0 = (i0 / N) | 0, vz1 = vz0;
  while (stack.length) {
    const i = stack.pop(); cells.push(i); const x = i % N, z = (i / N) | 0; if (x < ux0) ux0 = x; if (x > ux1) ux1 = x; if (z < vz0) vz0 = z; if (z > vz1) vz1 = z;
    if (x > 0 && !seen[i - 1] && cls[i - 1] === C.OPEN) { seen[i - 1] = 1; stack.push(i - 1); }
    if (x < N - 1 && !seen[i + 1] && cls[i + 1] === C.OPEN) { seen[i + 1] = 1; stack.push(i + 1); }
    if (z > 0 && !seen[i - N] && cls[i - N] === C.OPEN) { seen[i - N] = 1; stack.push(i - N); }
    if (z < N - 1 && !seen[i + N] && cls[i + N] === C.OPEN) { seen[i + N] = 1; stack.push(i + N); }
  }
  return { cells, ux0, ux1, vz0, vz1 };
}
// ---- per cell, at stamp time: the ground's surface block, the street lamps, the garden trees ---------------------
// (kept out of the plan so the plan stays small and fast; every rule reads only the plan's grids, so it is the same
// for every column and every thread)
function surfOf(P, i, u, v) {
  const c = P.cls[i], H = P.N >> 1, dx = u - H, dz = v - H, hsh = hash2(u, v, P.seed + 6071);
  switch (c) {
    case C.AVENUE: { const off = Math.abs(dz) <= 6 && Math.abs(dx) > 6 ? Math.abs(dz) : Math.abs(dx) <= 6 ? Math.abs(dx) : Math.abs(dz); return off <= 1 ? ID.stone_brick : off === 3 ? ID.cobble : (hsh & 7) === 0 ? ID.cobble : ID.stone_brick; }
    case C.STALL: return (hsh % 5) === 0 ? ID.stone_brick : ID.cobble;
    case C.PLAZA: { const ring = Math.max(Math.abs(dx + 0.5), Math.abs(dz - 2 + 0.5) * 1.3); return (Math.floor(ring) % 6 === 0) ? ID.cobble : ((dx + dz) & 1) ? ID.stone_brick : (hsh % 11 === 0 ? ID.mossy : ID.stone_brick); }
    case C.STREET: return (hsh % 3) === 0 ? ID.cobble : (hsh % 7) === 1 ? ID.gravel : ID.path;
    case C.ALLEY: case C.RING: return (hsh % 4) === 0 ? ID.cobble : ID.path;
    case C.ROAD: return (hsh % 6) === 0 ? ID.gravel : ID.path;
    case C.COURT: return ((dx + dz) & 1) ? ID.stone_brick : (hsh % 9 === 0 ? ID.mossy : ID.cobble);
    case C.LOT: return (hsh % 5) === 0 ? ID.path : ID.grass;
    case C.GARDEN: return ID.grass;
    case C.WATER: case C.BRIDGE: return ID.clay;
    case C.WALL: case C.PWALL: return ID.stone_brick;
  }
  return 0;
}
// a lamp post on this cell? 0 none, 1 a street post, 2 an avenue post: on the edge of a street every 10–12 cells,
// never on or beside a door cell or inside a stall
function lampOf(P, i, u, v) {
  const { cls, aux, N } = P, c = cls[i];
  if (!(c === C.AVENUE || c === C.STREET || c === C.RING || c === C.STALL) || (aux[i] & 12) || (u + v) % (c === C.STREET ? 12 : 10) || u < 1 || v < 1 || u >= N - 1 || v >= N - 1) return 0;
  let edge = false; for (const o of [1, -1, N, -N]) { const q = cls[i + o]; if (q === C.LOT || q === C.GARDEN || q === C.PWALL) edge = true; if (aux[i + o] & 4) return 0; }
  return edge ? (c === C.STREET || c === C.RING ? 1 : 2) : 0;
}
// garden trees: one candidate per 7 x 7 cell of the plan, kept where the ground round it is all garden
const TG = 7;
function treeAt(P, gx, gz) {
  const { N, cls, hg, R } = P, H = N >> 1, hsh = hash2(gx, gz, P.seed + 6073), u = gx * TG + (hsh % TG), v = gz * TG + ((hsh >>> 8) % TG);
  if (u < 3 || v < 3 || u >= N - 3 || v >= N - 3 || (hsh >>> 16) % 100 >= 62) return null;
  const d = Math.max(Math.abs(u - H), Math.abs(v - H)); if (d > R - 5 && (d < R + 12 || d > CITY.FULL - 3 || (hsh >>> 16) % 100 >= 18)) return null;
  for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (cls[(v + b) * N + u + a] !== C.GARDEN) return null;
  return { x: P.X0 + u, z: P.Z0 + v, y: hg[v * N + u] + 1, v: hsh };
}
export function cityTrees(P) { const out = []; for (let gz = 0; gz * TG < P.N; gz++) for (let gx = 0; gx * TG < P.N; gx++) { const t = treeAt(P, gx, gz); if (t) out.push(t); } return out; }

function avenues(cls, N, H, R) {
  for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
    const i = (dz + H) * N + dx + H, c = cls[i]; if (c !== C.OPEN && c !== C.RING) continue;
    const ax = dx < 0 ? -dx : dx, az = dz < 0 ? -dz : dz;
    const ew = az <= 3 || (ax >= 20 && ax <= 80 && az <= 6), s = dz > 12 && (ax <= 3 || (dz >= 16 && dz <= 76 && ax <= 6)), nn = dz < -90 && ax <= 3;
    if (!(ew || s || nn)) continue;
    cls[i] = (ew && az > 3) || (s && ax > 3) ? C.STALL : C.AVENUE;
  }
}
const FRONT = new Uint8Array(32); for (const c of [C.AVENUE, C.STREET, C.ALLEY, C.RING, C.PLAZA, C.STALL]) FRONT[c] = 1;
// cut lots along every street edge: for each facing (the street south, north, east, west of the lot) walk the runs of
// open cells that touch a street and lay lots 12–16 wide side by side, each as deep as the block allows (12–18)
function cutLots(cls, lotOf, lots, rnd, N, H, R) {
  const free = (x0, z0, x1, z1) => { if (x0 < 0 || z0 < 0 || x1 >= N || z1 >= N) return false; for (let z = z0; z <= z1; z++) for (let x = x0, i = z * N + x0; x <= x1; x++, i++) if (cls[i] !== C.OPEN || lotOf[i] >= 0) return false; return true; };
  // one pass for the open cells beside a street, per facing (s, n: row by row; e, w: column by column)
  const cand = [[], [], [], []];
  for (let z = H - R; z <= H + R; z++) for (let x = H - R, i = z * N + x; x <= H + R; x++, i++) {
    if (cls[i] !== C.OPEN) continue;
    if (FRONT[cls[i + N]]) cand[0].push(i); if (FRONT[cls[i - N]]) cand[1].push(i); if (FRONT[cls[i + 1]]) cand[2].push(i); if (FRONT[cls[i - 1]]) cand[3].push(i);
  }
  for (const k of [2, 3]) cand[k].sort((a, b) => (a % N) - (b % N) || a - b);
  for (const [fi, face] of ['s', 'n', 'e', 'w'].entries()) {
    const horiz = face === 's' || face === 'n', st = face === 's' ? N : face === 'n' ? -N : face === 'e' ? 1 : -1;   // offset from a front cell to its street cell
    for (const i of cand[fi]) {
      {
        const x = i % N, z = (i / N) | 0, t = horiz ? x : z;
        if (lotOf[i] >= 0) continue;
        const f = [12, 12, 14, 14, 16][Math.floor(rnd(1000 + lots.length * 7 + t) * 5)], want = 12 + Math.floor(rnd(2000 + lots.length) * 5);
        let placed = false;
        for (let dl = want; dl >= 12 && !placed; dl--) {
          let x0, z0, x1, z1;
          if (face === 's') { x0 = x; x1 = x + f - 1; z1 = z; z0 = z - dl + 1; } else if (face === 'n') { x0 = x; x1 = x + f - 1; z0 = z; z1 = z + dl - 1; }
          else if (face === 'e') { z0 = z; z1 = z + f - 1; x1 = x; x0 = x - dl + 1; } else { z0 = z; z1 = z + f - 1; x0 = x; x1 = x + dl - 1; }
          if (!free(x0, z0, x1, z1)) continue;
          // the whole frontage must touch the street
          let ok = true; for (let k = 0; k < f && ok; k++) { const q = horiz ? i + k : i + k * N; if (!FRONT[cls[q + st]]) ok = false; } if (!ok) break;
          const dx = (horiz ? x + (f >> 1) - 1 : x + (face === 'e' ? 1 : -1)) - H, dz = (horiz ? z + (face === 's' ? 1 : -1) : z + (f >> 1) - 1) - H;
          const id = lots.length; lots.push({ id, x0: x0 - H, z0: z0 - H, x1: x1 - H, z1: z1 - H, f, dl, face, door: [dx, dz], front: cls[(dz + H) * N + dx + H] });
          for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) lotOf[zz * N + xx] = id;
          placed = true;
        }
      }
    }
  }
}
// site: { id, style, x, z, h0, sea, sample(x, z) -> base terrain height }
export function cityPlan(seed, site) {
  const t0 = performance.now();
  const { R, N, FULL } = CITY, H = N >> 1, X0 = site.x - H, Z0 = site.z - H, style = site.style || 'dai_phong';
  const rnd = k => hash2(k, 0x5c17, seed + 6061) / 4294967296;
  const at = (dx, dz) => (dz + H) * N + (dx + H);   // relative (to the centre) -> grid index
  const inG = (dx, dz) => dx >= -H && dx < H && dz >= -H && dz < H;
  // ---- ground: the base terrain every 24 blocks, smoothed, its relief softened to 45 % and clamped round h0 -------
  const hg = groundGrid(site, X0, Z0, N, H, FULL), ramp = new Uint8Array(H + 2), cls = new Uint8Array(N * N), aux = new Uint8Array(N * N);
  for (let d = 0; d <= H + 1; d++) ramp[d] = Math.round(255 * (1 - sstep(FULL, H - 2, d)));
  const fill = (x0, z0, x1, z1, c) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (inG(x, z)) cls[at(x, z)] = c; };
  const fillIf = (x0, z0, x1, z1, c, only) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (inG(x, z) && cls[at(x, z)] === only) cls[at(x, z)] = c; };
  const flat = (x0, z0, x1, z1, h) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (inG(x, z)) hg[at(x, z)] = h; };
  const hAt = (dx, dz) => hg[at(dx, dz)];
  // ---- wall, ring roads, outside ----------------------------------------------------------------------------------
  ringClasses(cls, aux, N, H, R, FULL);
  // ---- reserved districts -----------------------------------------------------------------------------------------
  const ts = rnd(1) < 0.5 ? 1 : -1;   // temple east or west of the south avenue; the lake garden on the other side
  const PAL = [-44, -90, 44, -16], PLAZA = [-18, -15, 18, 12], TEMPLE = ts > 0 ? [44, 38, 99, 99] : [-99, 38, -44, 99], LAKE = ts > 0 ? [-99, 38, -44, 99] : [44, 38, 99, 99];
  fill(...PAL, C.COURT); fill(...PLAZA, C.PLAZA); fill(...TEMPLE, C.COURT); fill(...LAKE, C.GARDEN);
  // ---- avenues: a cross from gate to gate, widened into market streets with a row of stalls each side ---------------
  avenues(cls, N, H, R);
  // a fixed cross street south of the square (temple and lake gardens open onto it)
  for (let dx = -R + 1; dx <= R - 1; dx++) for (let dz = 35; dz <= 37; dz++) if (cls[at(dx, dz)] === C.OPEN) cls[at(dx, dz)] = C.STREET;
  // ---- the avenues follow the terrain along their length but are level across (stall rows included): a profile from
  // the square (or the palace's back gate) out to each gate that climbs or drops at most one block every five
  const prof = {};
  for (const [name, ax, az, t0, h0] of [['e', 1, 0, 19, hg[at(0, 0)]], ['w', -1, 0, 19, hg[at(0, 0)]], ['s', 0, 1, 13, hg[at(0, 0)]], ['n', 0, -1, 91, hg[at(0, -14)]]]) {
    const p = new Int16Array(H); let cur = h0, run = 0;
    for (let t = 0; t < H; t++) {
      const nat = t < t0 ? h0 : hg[at(ax * t, az * t)];
      if (t >= t0 && ++run >= 5 && nat !== cur) { cur += Math.sign(nat - cur); run = 0; }
      p[t] = cur;
      for (let o = -6; o <= 6; o++) { const x = ax ? ax * t : o, z = az ? az * t : o; if (!inG(x, z)) continue; const c = cls[at(x, z)]; if ((c === C.AVENUE || c === C.STALL) && t >= (name === 'n' ? 91 : 0)) hg[at(x, z)] = cur; }
    }
    prof[name] = p;
  }
  // ---- side streets: jittered grid lines, segments between crossings dropped (10 %) or narrowed to alleys (20 %) ----
  const lines = { x: [], z: [] };
  // streets round the palace wall and along the inner edges of the temple and the lake garden
  for (let dz = PAL[1] - 3; dz <= PAL[3]; dz++) for (const x0 of [PAL[0] - 3, PAL[2] + 1]) for (let x = x0; x < x0 + 3; x++) if (cls[at(x, dz)] === C.OPEN) cls[at(x, dz)] = C.STREET;
  for (let dx = PAL[0] - 3; dx <= PAL[2] + 3; dx++) for (let dz = PAL[1] - 3; dz < PAL[1]; dz++) if (cls[at(dx, dz)] === C.OPEN) cls[at(dx, dz)] = C.STREET;
  for (let dz = 35; dz <= R - 1; dz++) for (let x = 41; x <= 43; x++) for (const sx of [1, -1]) if (cls[at(sx * x, dz)] === C.OPEN) cls[at(sx * x, dz)] = C.STREET;
  // side streets: x lines keep 14+ blocks from those fixed streets (|x| 42..47), z lines from the cross street and the palace's north street
  for (const sgn of [1, -1]) {
    let p = 22 + Math.floor(rnd(10 + sgn) * 6);
    for (let q = 0; p < R - 16; q++) { if (p > 28 && p < 61) { p = 61 + Math.floor(rnd(30 + q + sgn) * 4); continue; } lines.x.push(sgn * p); p += 21 + Math.floor(rnd(20 + q * 2 + (sgn > 0 ? 1 : 0)) * 7); }
    p = (sgn > 0 ? 50 : 22) + Math.floor(rnd(40 + sgn) * 6);
    for (let q = 0; p < (sgn > 0 ? R - 16 : 78); q++) { lines.z.push(sgn * p); p += 21 + Math.floor(rnd(60 + q * 2 + (sgn > 0 ? 1 : 0)) * 7); }
  }
  const cutsX = [...lines.x, 0, -46, 46, -42, 42, -R, R].sort((a, b) => a - b), cutsZ = [...lines.z, 0, 36, -15, -92, -R, R].sort((a, b) => a - b);
  let segN = 0;
  const lay = (axis, p, from, to) => {
    const r = rnd(200 + segN++); if (r < 0.1) return; const w = r < 0.3 ? 0 : 1, c = w ? C.STREET : C.ALLEY;
    for (let t = from; t <= to; t++) for (let o = -w; o <= (w ? w : 1); o++) { const [x, z] = axis === 'x' ? [p + o, t] : [t, p + o]; if (inG(x, z) && cls[at(x, z)] === C.OPEN) cls[at(x, z)] = c; }
  };
  for (const p of lines.x) for (let k = 0; k + 1 < cutsZ.length; k++) lay('x', p, cutsZ[k], cutsZ[k + 1]);
  for (const p of lines.z) for (let k = 0; k + 1 < cutsX.length; k++) lay('z', p, cutsX[k], cutsX[k + 1]);
  // ---- gates and corner towers --------------------------------------------------------------------------------------
  const elements = [], buildings = [], places = {};
  const add = (module, p, k, ox, oz, y, extra = {}) => {
    const M = moduleOf(style, module), D = M.dims(p), w = k & 1 ? D.d : D.w, d = k & 1 ? D.w : D.d;
    const e = { i: elements.length, module, p, k, x: X0 + H + ox, y, z: Z0 + H + oz, w, d, h: D.h, ...extra };
    const [dlx, dlz] = rotXZ(D.door[0], D.door[2], D.w, D.d, k); e.door = [e.x + dlx, y + D.door[1], e.z + dlz];
    elements.push(e); return e;
  };
  // placed by its door cell (relative), facing (s, w, n, e)
  const addByDoor = (module, p, face, ddx, ddz, y, extra) => { const M = moduleOf(style, module), D = M.dims(p), k = FACING_K[face], [ox, oz] = originFor(D, k, ddx, ddz); return add(module, p, k, ox, oz, y, extra); };
  // placed by its centre
  const addAt = (module, p, face, cx, cz, y, extra) => { const M = moduleOf(style, module), D = M.dims(p), k = FACING_K[face], w = k & 1 ? D.d : D.w, d = k & 1 ? D.w : D.d; return add(module, p, k, cx - (w >> 1), cz - (d >> 1), y, extra); };
  const gates = [], mir = (sg, t) => (sg >= 0 ? t : -1 - t);
  const unwall = e => { for (let z = e.z; z < e.z + e.d; z++) for (let x = e.x; x < e.x + e.w; x++) { const q = at(x - X0 - H, z - Z0 - H); if (cls[q] === C.WALL || cls[q] === C.RING) cls[q] = C.OUT; } };   // the base stands there: no lot opens onto it
  for (const [ax, az, face, name] of [[0, 1, 's', 'Cổng Nam'], [0, -1, 'n', 'Cổng Bắc'], [1, 0, 'e', 'Cổng Đông'], [-1, 0, 'w', 'Cổng Tây']]) {
    const sg = ax + az, cx = ax ? mir(sg, R + 1) : 0, cz = az ? mir(sg, R + 1) : 0, gh = prof[face][R + 1];
    // flatten the gate, the end of the avenue and the start of the road outside to the gate's height
    const a0 = mir(sg, R - 4), a1 = mir(sg, R + 15), lo = Math.min(a0, a1), hi2 = Math.max(a0, a1);
    if (ax) flat(lo, -12, hi2, 12, gh); else flat(-12, lo, 12, hi2, gh);
    const gc = mir(sg, R + 2), e = addAt('gate', {}, face, ax ? gc : 0, az ? gc : 0, gh, { kind: 'gate', name });
    unwall(e); e.gateAxis = [ax, az];
    gates.push({ x: X0 + H + (ax ? mir(sg, R + 12) : 0), z: Z0 + H + (az ? mir(sg, R + 12) : 0), name, h: gh });
    // the road on to the edge of the plan, and the passage through the wall
    for (let t = R - 4; t < H; t++) for (let o = -2; o <= 2; o++) { const x = ax ? mir(sg, t) : o, z = az ? mir(sg, t) : o; if (inG(x, z)) cls[at(x, z)] = t <= R + 3 ? C.AVENUE : C.ROAD; }
  }
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const cx = mir(sx, R + 2), cz = mir(sz, R + 2), th = hAt(cx, cz); flat(cx - 7, cz - 7, cx + 7, cz + 7, th);
    unwall(addAt('tower', {}, 's', cx, cz, th, { kind: 'tower', name: 'Vọng Lâu' }));
  }
  // ---- the palace: its own red wall, the palace gate on the square, the throne hall on a stone podium, two side
  // halls, lotus ponds in the forecourt, a garden behind ------------------------------------------------------------
  const hp = hAt(0, -14); flat(PAL[0], PAL[1], PAL[2], PAL[3], hp); flat(-10, -16, 10, -12, hp);
  for (let dz = PAL[1]; dz <= PAL[3]; dz++) for (let dx = PAL[0]; dx <= PAL[2]; dx++) {
    const edge = dx === PAL[0] || dx === PAL[2] || dz === PAL[1] || dz === PAL[3];
    if (edge) cls[at(dx, dz)] = Math.abs(dx) <= 2 && dz === PAL[1] ? C.COURT : C.PWALL; else if (dz < -78) cls[at(dx, dz)] = C.GARDEN;
  }
  const pg = addByDoor('palaceGate', {}, 's', 0, PAL[3] + 1, hp, { kind: 'gate', name: 'Ngọ Môn Gió' });
  for (let dx = -16; dx <= 16; dx++) cls[at(dx, PAL[3])] = C.COURT;
  const ph = addAt('hall', { w: 27, d: 15, fh: 11, steps: 3, roofMat: 'jade_tile', trim: 'gold_trim', kind: 'palace', seed: seed + 1 }, 's', 0, -58, hp, { kind: 'hall', name: 'Điện Gió Lộng' });
  for (const s of [-1, 1]) addAt('house', { w: 13, d: 10, floors: 1, fh: 6, kind: 'bighouse', wall: 'planks', roofMat: 'jade_tile', seed: seed + 7 + s }, s > 0 ? 'w' : 'e', s * 34, -58, hp, { kind: 'bighouse', name: s > 0 ? 'Tả Vu' : 'Hữu Vu' });
  for (const s of [-1, 1]) for (let dz = -38; dz <= -30; dz++) for (let dx = 10; dx <= 22; dx++) { const ex = ((dx - 16) / 6.5) ** 2 + ((dz + 34) / 4.5) ** 2; if (ex <= 1) { cls[at(s * dx, dz)] = C.WATER; hg[at(s * dx, dz)] = hp - 2; } }
  // ---- the square: bell tower and drum tower, the city's Đá Dẫn Đường ---------------------------------------------------
  const hq = hAt(0, 0); flat(PLAZA[0], PLAZA[1], PLAZA[2], PLAZA[3], hq);
  addAt('belltower', { what: 'bell' }, 's', -12, -6, hq, { kind: 'tower', name: 'Lầu Chuông' });
  addAt('belltower', { what: 'drum' }, 's', 12, -6, hq, { kind: 'tower', name: 'Lầu Trống' });
  const da_dan_duong = [X0 + H + 7, hq + 1, Z0 + H + 8];
  // ---- temple: compound wall, portal, pagoda, temple hall --------------------------------------------------------
  const tcx = ts * 71, ht = hAt(tcx, 40); flat(TEMPLE[0], TEMPLE[1], TEMPLE[2], TEMPLE[3], ht);
  for (let dz = TEMPLE[1]; dz <= TEMPLE[3]; dz++) for (let dx = TEMPLE[0]; dx <= TEMPLE[2]; dx++) if (dx === TEMPLE[0] || dx === TEMPLE[2] || dz === TEMPLE[1] || dz === TEMPLE[3]) cls[at(dx, dz)] = Math.abs(dx - tcx) <= 5 && dz === TEMPLE[1] ? C.COURT : C.PWALL;
  addByDoor('portal', {}, 'n', tcx, TEMPLE[1] - 2, ht, { kind: 'gate', name: 'Tam Quan' });
  addAt('pagoda', { tiers: 7, base: 6, seed: seed + 3 }, 'n', tcx, 61, ht, { kind: 'tower', name: 'Tháp Gió Bảy Tầng' });
  addAt('hall', { w: 17, d: 9, fh: 8, steps: 2, roofMat: 'roof_tile', trim: 'black_lacquer', kind: 'temple', seed: seed + 4 }, 'n', tcx, 86, ht, { kind: 'hall', name: 'Chùa Gió' });
  // ---- lake garden: an oval lake, a pavilion in the middle reached by a zigzag bridge ---------------------------------
  const lcx = -ts * 70, lcz = 70, hl = hAt(lcx, 40); flat(LAKE[0], LAKE[1], LAKE[2], LAKE[3], hl);
  for (let dz = lcz - 24; dz <= lcz + 24; dz++) for (let dx = lcx - 26; dx <= lcx + 26; dx++) { const e = ((dx - lcx) / 25) ** 2 + ((dz - lcz) / 23) ** 2 + Math.sin((dx + dz) * 0.21) * 0.05; if (e <= 1) { cls[at(dx, dz)] = C.WATER; hg[at(dx, dz)] = hl - 2; } }
  for (let dz = lcz - 5; dz <= lcz + 5; dz++) for (let dx = lcx - 5; dx <= lcx + 5; dx++) cls[at(dx, dz)] = C.WATER;
  addAt('pavilion', {}, 'n', lcx, lcz, hl - 2, { kind: 'pavilion', name: 'Thuỷ Đình' });
  for (let dz = LAKE[1]; dz < lcz - 5; dz++) {
    const zz = dz - LAKE[1], off = (Math.floor(zz / 7) % 2) * 3, turn = zz % 7 === 0 && zz > 0;
    for (let o = turn ? -1 : off - 1; o <= (turn ? 4 : off + 1); o++) {
      const i = at(lcx + o, dz), rail = !turn && o !== off;
      if (cls[i] === C.WATER || cls[i] === C.BRIDGE) { cls[i] = C.BRIDGE; aux[i] = rail || (turn && (o === -1 || o === 4)) ? 1 : 0; } else if (cls[i] === C.GARDEN && o === off) cls[i] = C.ALLEY;
    }
  }
  // ---- blocks and lots -----------------------------------------------------------------------------------------------
  const lotOf = new Int32Array(N * N).fill(-1), lots = [];
  cutLots(cls, lotOf, lots, rnd, N, H, R);
  for (let i = 0; i < N * N; i++) if (cls[i] === C.OPEN) cls[i] = lotOf[i] >= 0 ? C.LOT : C.GARDEN;
  // ---- districts and buildings ----------------------------------------------------------------------------------
  const SHOPS = ['Tiệm Lụa', 'Tiệm Trà', 'Tiệm Tre Đan', 'Tiệm Bùa Ấn', 'Tiệm Gốm', 'Tiệm Tạp Hoá', 'Tiệm Vải', 'Hiệu Thuốc', 'Tiệm Quạt Giấy', 'Tiệm Đèn Lồng', 'Tiệm Sơn Mài', 'Tiệm Gạo'];
  const WORKS = ['Lò Rèn', 'Xưởng Nhuộm', 'Lò Gốm', 'Xưởng Mộc', 'Xưởng Giấy'];
  let nShop = 0, nWork = 0, nInn = 0;
  const districtOf = (x, z) => {
    if (Math.max(Math.abs(x), Math.abs(z)) > R - 26) return 'workshop';
    if ((Math.abs(z) <= 30 && Math.abs(x) >= 18 && Math.abs(x) <= 90) || (z > 12 && z <= 84 && Math.abs(x) <= 30)) return 'market';
    if (z < -8 && Math.abs(x) <= 72) return 'noble';
    return 'residential';
  };
  for (const L of lots) {
    const cx = (L.x0 + L.x1) >> 1, cz = (L.z0 + L.z1) >> 1, dist = districtOf(cx, cz), r = rnd(5000 + L.id), r2 = rnd(6000 + L.id);
    L.district = dist; L.h = hAt(L.door[0], L.door[1]);
    const w = L.f - 5, stilt = 1;
    let kind = 'house', floors = r2 < 0.55 ? 2 : 1, wall = r2 < 0.3 ? 'bamboo_wall' : 'planks', roofMat = 'roof_tile', name = 'Nhà';
    if (dist === 'market') { if (r < 0.62) { kind = 'shop'; name = SHOPS[nShop++ % SHOPS.length]; floors = 2; } else if (r < 0.72) { kind = 'inn'; name = ['Quán Trọ Gió Lộng', 'Quán Trọ Cổng Nam', 'Quán Trà Lầu'][nInn++ % 3]; floors = 2; } }
    else if (dist === 'noble') { kind = r < 0.6 ? 'bighouse' : 'house'; floors = 2; wall = 'planks'; roofMat = r2 < 0.35 ? 'jade_tile' : 'roof_tile'; name = kind === 'bighouse' ? 'Phủ' : 'Nhà'; }
    else if (dist === 'workshop') { if (r < 0.45) { kind = 'workshop'; name = WORKS[nWork++ % WORKS.length]; floors = 1; } if (r2 < 0.35) roofMat = 'thatch'; }
    else { if (r < 0.15) { kind = 'bighouse'; floors = 2; } if (r2 > 0.85) roofMat = 'thatch'; }
    let d = L.dl - (kind === 'workshop' ? 5 : 6);
    if (floors === 2 && (d < 9 || w < 9)) floors = 1;
    if (d < 5) { L.kind = 'garden'; continue; }
    const p = { w, d, floors, kind, wall, roofMat, stilt: kind === 'workshop' ? 0 : stilt, fh: kind === 'workshop' ? 6 : 5, seed: seed + 97 * L.id };
    const face = { s: 's', n: 'n', e: 'e', w: 'w' }[L.face];
    flat(L.x0, L.z0, L.x1, L.z1, L.h);
    const e = addByDoor('house', p, face, L.door[0], L.door[1], L.h, { kind, name, lot: L.id });
    L.kind = kind; L.el = e.i;
    if (inG(L.door[0], L.door[1])) aux[at(L.door[0], L.door[1])] |= 4;   // a door cell: no lamp, no stall here
  }
  for (let i = 0; i < N * N; i++) if (cls[i] === C.LOT && lotOf[i] >= 0 && lots[lotOf[i]].kind === 'garden') cls[i] = C.GARDEN;
  // ---- market stalls along the widened avenues ------------------------------------------------------------------
  const stalls = [];
  const tryStall = (face, x0, z0, x1, z1, ddx, ddz) => {   // footprint rect (relative), door cell
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { if (!inG(x, z)) return; const k = at(x, z); if (cls[k] !== C.STALL || (aux[k] & 8)) return; }
    // keep the doors behind open: no lot door cell along the stall's back or sides
    for (let z = z0 - 1; z <= z1 + 1; z++) for (let x = x0 - 1; x <= x1 + 1; x++) if (inG(x, z) && (aux[at(x, z)] & 4)) return;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) aux[at(x, z)] |= 8;
    const hh = hAt(ddx, ddz); flat(x0, z0, x1, z1, hh);
    stalls.push(addByDoor('stall', { seed: seed + 31 * stalls.length }, face, ddx, ddz, hh, { kind: 'stall', name: 'Sạp hàng' }));
  };
  for (const s of [-1, 1]) for (let t = 20; t + 4 <= 80; t += 6) {
    const r = rnd(7000 + t * 2 + (s > 0 ? 1 : 0)); if (r < 0.2) continue;
    for (const side of [-1, 1]) {
      const x0 = s > 0 ? t : -t - 4, x1 = x0 + 4;
      if (side > 0) tryStall('n', x0, 4, x1, 6, x0 + 2, 3); else tryStall('s', x0, -6, x1, -4, x0 + 2, -3);
    }
  }
  for (let t = 18; t + 4 <= 76; t += 6) for (const side of [-1, 1]) {
    if (rnd(7500 + t * 2 + (side > 0 ? 1 : 0)) < 0.2) continue;
    const z0 = t, z1 = t + 4;
    if (side > 0) tryStall('w', 4, z0, 6, z1, 3, z0 + 2); else tryStall('e', -6, z0, -4, z1, -3, z0 + 2);
  }
  // ---- surfaces, lamps, trees ------------------------------------------------------------------------------------
  // ---- buckets: what each column has to stamp -------------------------------------------------------------------
  const buckets = new Map(), key = (cx, cz) => cx * 65536 + cz;
  const put = (x0, z0, x1, z1, list, item) => { for (let cz = Math.floor(z0 / CW); cz <= Math.floor(z1 / CW); cz++) for (let cx = Math.floor(x0 / CW); cx <= Math.floor(x1 / CW); cx++) { const k = key(cx, cz); let b = buckets.get(k); if (!b) buckets.set(k, b = { e: [] }); b[list].push(item); } };
  for (const e of elements) put(e.x, e.z, e.x + e.w - 1, e.z + e.d - 1, 'e', e);
  // ---- what the rest of the game reads: buildings (NPC homes and workplaces), places, gates -----------------------------
  for (const e of elements) if (['house', 'shop', 'inn', 'workshop', 'bighouse', 'hall'].includes(e.kind)) {
    const M = moduleOf(style, e.module), D = M.dims(e.p), halls = (M.halls ? M.halls(e.p) : []).map(h => { const a = rotXZ(h[0], h[2], D.w, D.d, e.k), b = rotXZ(h[3], h[5], D.w, D.d, e.k); return [e.x + Math.min(a[0], b[0]), e.y + h[1], e.z + Math.min(a[1], b[1]), e.x + Math.max(a[0], b[0]), e.y + h[4], e.z + Math.max(a[1], b[1])]; });
    const bb = M.box ? M.box(e.p) : [0, 0, 0, D.w - 1, D.h - 1, D.d - 1], p0 = rotXZ(bb[0], bb[2], D.w, D.d, e.k), p1 = rotXZ(bb[3], bb[5], D.w, D.d, e.k);
    buildings.push({ kind: e.kind, name: e.name, door: e.door.slice(), box: [e.x + Math.min(p0[0], p1[0]), e.y + bb[1], e.z + Math.min(p0[1], p1[1]), e.x + Math.max(p0[0], p1[0]), e.y + bb[4], e.z + Math.max(p0[1], p1[1])], halls, el: e.i });
  }
  const W = (dx, dz, y) => [X0 + H + dx, y, Z0 + H + dz];
  Object.assign(places, { plaza: W(0, 6, hq + 1), market: W(40, 0, hAt(40, 0) + 1), marketSouth: W(0, 40, hAt(0, 40) + 1), palace: pg.door.slice(), temple: W(tcx, TEMPLE[1] - 2, ht + 1), lake: W(lcx, LAKE[1] + 2, hl + 1), da_dan_duong, gates: gates.map(g => [g.x, g.h + 1, g.z]) });
  const traders = stalls.slice(0, 12).map(s => s.door.slice());
  const P = { id: site.id, style, seed, X0, Z0, N, R, cx: site.x, cz: site.z, h0: site.h0, hg, ramp, cls, aux, elements, lots, buckets, buildings, places, traders, gates, temple: TEMPLE, lake: LAKE, palace: PAL, ts, ms: 0 };
  P.ms = performance.now() - t0;
  return P;
}

// how much of the plan's ground a cell takes (255: all of it, fading to 0 at the edge of the plan)
const kkOf = (P, u, v) => { const H = P.N >> 1; return P.ramp[Math.min(H + 1, Math.round(Math.max(Math.abs(u - H + 0.5), Math.abs(v - H + 0.5))))]; };
// terrain under the city: { h, k } (k = 1 flattened to the plan, fading to 0 at the edge), or null outside
export function cityGround(P, wx, wz) {
  const u = wx - P.X0, v = wz - P.Z0; if (u < 0 || v < 0 || u >= P.N || v >= P.N) return null;
  const i = v * P.N + u, k = kkOf(P, u, v); if (!k) return null;
  return { h: P.hg[i], k: k / 255 };
}

// ---- stamping -------------------------------------------------------------------------------------------------------
const cache = new Map();   // element -> its rotated Build (LRU, per thread)
function builtOf(P, e) {
  const key = P.seed + ':' + P.id + ':' + e.i;
  let B = cache.get(key);
  if (B) { cache.delete(key); cache.set(key, B); return B; }
  const M = moduleOf(P.style, e.module), L = M.build(e.p);
  B = new Build(e.w, L.h, e.d); B.meta.buildings = [];
  blit(B, L, 0, 0, 0, e.k);
  cache.set(key, B); if (cache.size > 160) cache.delete(cache.keys().next().value);
  return B;
}
export const cityCacheSize = () => cache.size;
export function clearCityCache() { cache.clear(); }

function drawTree(out, x0, z0, t, CH, idx) {
  const put = (wx, wy, wz, b, over) => { const lx = wx - x0, lz = wz - z0; if (lx < 0 || lz < 0 || lx >= CW || lz >= CW || wy < 1 || wy >= CH) return; const i = idx(lx, wy, lz); if (over || out[i] === 0) out[i] = b; };
  const v = t.v, kind = v % 5, H = 3 + (v >>> 4) % 3;
  if (kind === 0) {   // a clump of bamboo
    for (let k = 0; k < 4; k++) { const dx = ((v >>> (k * 3)) % 3) - 1, dz = ((v >>> (k * 3 + 7)) % 3) - 1, L = 6 + ((v >>> (k * 2 + 3)) % 5); for (let y = 0; y < L; y++) put(t.x + dx, t.y + y, t.z + dz, ID.bamboo, true); put(t.x + dx, t.y + L, t.z + dz, ID.bamboo_leaves); }
    return;
  }
  const leaf = kind === 1 || kind === 3 ? ID.maple_leaves : ID.leaves;
  for (let y = 0; y < H; y++) put(t.x, t.y + y, t.z, ID.log, true);
  const r = 2 + ((v >>> 9) & 1);
  for (let dy = -1; dy <= 2; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const d = (dx * dx + dz * dz) / (r * r) + (dy * dy) / 4.5; if (d > 1.05 - ((v >>> ((dx + dz + 9) & 15)) & 1) * 0.18) continue;
    put(t.x + dx, t.y + H + dy, t.z + dz, leaf);
  }
}

// write one column of the city into out (CW x CH x CW, idx(x, y, z)); the terrain under it already follows hg
export function stampCity(P, cx, cz, out, CH, idx) {
  const x0 = cx * CW, z0 = cz * CW;
  if (x0 + CW <= P.X0 || z0 + CW <= P.Z0 || x0 >= P.X0 + P.N || z0 >= P.Z0 + P.N) return;
  const { N, hg, cls, aux } = P;
  for (let lz = 0; lz < CW; lz++) for (let lx = 0; lx < CW; lx++) {
    const u = x0 + lx - P.X0, v = z0 + lz - P.Z0; if (u < 0 || v < 0 || u >= N || v >= N) continue;
    const i = v * N + u, c = cls[i]; if (kkOf(P, u, v) < 255) continue; const s = surfOf(P, i, u, v); if (!s) continue;
    const h = hg[i];
    // clear anything the terrain grew above the ground (slabs, grass, tree crowns from outside)
    for (let y = h + 1; y < Math.min(CH, h + 14); y++) { const q = idx(lx, y, lz); if (out[q]) out[q] = 0; }
    out[idx(lx, h, lz)] = s;
    if (h - 1 > 0 && c !== C.WATER && c !== C.GARDEN && c !== C.LOT) out[idx(lx, h - 1, lz)] = ID.dirt;
    // retaining faces where a neighbour cell sits lower
    let lowN = h; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const uu = u + a, vv = v + b; if (uu >= 0 && vv >= 0 && uu < N && vv < N) lowN = Math.min(lowN, hg[vv * N + uu]); }
    if (c !== C.WATER) for (let y = lowN + 1; y < h; y++) out[idx(lx, y, lz)] = c === C.GARDEN ? ID.dirt : ID.stone_brick;
    // a half step where a street climbs one block, so walking up the city needs no jump
    if (WALKS.has(c) && !(aux[i] & 4)) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const uu = u + a, vv = v + b; if (uu < 0 || vv < 0 || uu >= N || vv >= N) continue; const j = vv * N + uu; if (hg[j] === h + 1 && WALKS.has(cls[j])) { out[idx(lx, h + 1, lz)] = s === ID.stone_brick ? ID.stone_brick_slab : ID.cobble_slab; break; } }
    if (c === C.WATER) { out[idx(lx, h + 1, lz)] = ID.water; out[idx(lx, h + 2, lz)] = ID.water; for (let y = h + 3; y < h + 8 && y < CH; y++) out[idx(lx, y, lz)] = 0; }
    else if (c === C.BRIDGE) { out[idx(lx, h + 1, lz)] = ID.water; out[idx(lx, h + 2, lz)] = ID.planks; if (aux[i] & 1) out[idx(lx, h + 3, lz)] = ID.fence_post; }
    else if (c === C.WALL) {
      const top = h + WALL_H, outer = aux[i] & 1, inner = aux[i] & 2, hs = hash2(u, v, 917);
      for (let y = h - 3; y <= top; y++) if (y > 0) out[idx(lx, y, lz)] = y <= h + 1 ? ID.ancient_brick : (hs % 13 === 0 && y === h + 3 + (hs % 4)) ? ID.mossy : ID.stone_brick;
      out[idx(lx, top, lz)] = outer || inner ? ID.stone_brick : ID.stone_brick_slab;
      if (outer) { if (((u + v) & 1) === 0) out[idx(lx, top + 1, lz)] = ID.stone_brick; if ((u + v) % 16 === 0) out[idx(lx, h + WALL_H - 3, lz)] = ID.black_lacquer; }
      if (inner && (u + v) % 14 === 0) { out[idx(lx, top + 1, lz)] = ID.stone_brick; out[idx(lx, top + 2, lz)] = ID.lantern; }
    } else if (c === C.PWALL) {
      for (let y = h + 1; y <= h + 5; y++) out[idx(lx, y, lz)] = y === h + 1 ? ID.ancient_brick : y === h + 5 ? ID.roof_tile : ID.lacquer_red;
      out[idx(lx, h + 6, lz)] = ID.roof_tile_slab;
      if ((u * 3 + v) % 9 === 0) out[idx(lx, h + 3, lz)] = ID.black_lacquer;
    } else if (c === C.GARDEN || c === C.LOT) {
      const hs = hash2(u, v, P.seed + 77) % 1000;
      if (hs < 70 && out[idx(lx, h + 1, lz)] === 0) out[idx(lx, h + 1, lz)] = hs < 14 ? ID.flower_red : hs < 26 ? ID.flower_yellow : hs < 32 ? ID.flower_blue : ID.tallgrass;
    }
  }
  const b = P.buckets.get(cx * 65536 + cz);
  if (b) for (const e of b.e) {
    const B = builtOf(P, e);
    const ax = Math.max(x0, e.x), bx = Math.min(x0 + CW, e.x + e.w), az = Math.max(z0, e.z), bz = Math.min(z0 + CW, e.z + e.d);
    for (let y = 0; y < B.h; y++) {
      const wy = e.y + y; if (wy < 1 || wy >= CH) continue;
      for (let wz = az; wz < bz; wz++) for (let wx = ax; wx < bx; wx++) { const vv = B.a[B.i(wx - e.x, y, wz - e.z)]; if (vv) out[idx(wx - x0, wy, wz - z0)] = vv === AIR ? 0 : vv; }
    }
  }
  // lamp posts (after the buildings: a post only stands where the street is still open)
  for (let lz = 0; lz < CW; lz++) for (let lx = 0; lx < CW; lx++) {
    const u = x0 + lx - P.X0, v = z0 + lz - P.Z0; if (u < 0 || v < 0 || u >= N || v >= N) continue;
    const i = v * N + u, k = kkOf(P, u, v) === 255 ? lampOf(P, i, u, v) : 0; if (!k) continue;
    const y = hg[i] + 1; if (out[idx(lx, y, lz)] !== 0 || out[idx(lx, y + 1, lz)] !== 0) continue;
    const post = k === 2 ? ID.black_lacquer : ID.fence_post;
    out[idx(lx, y, lz)] = k === 2 ? ID.stone_brick : post; out[idx(lx, y + 1, lz)] = post; if (k === 2) out[idx(lx, y + 2, lz)] = post; out[idx(lx, y + (k === 2 ? 3 : 2), lz)] = ID.lantern;
  }
  // garden trees whose crowns reach this column
  for (let gz = Math.floor((z0 - P.Z0 - 3) / TG); gz <= Math.floor((z0 + CW - P.Z0 + 3) / TG); gz++) for (let gx = Math.floor((x0 - P.X0 - 3) / TG); gx <= Math.floor((x0 + CW - P.X0 + 3) / TG); gx++) {
    if (gx < 0 || gz < 0) continue; const t = treeAt(P, gx, gz); if (t) drawTree(out, x0, z0, t, CH, idx);
  }
  // the Đá Dẫn Đường on the square
  const [wx, wy, wz] = P.places.da_dan_duong; if (wx >= x0 && wx < x0 + CW && wz >= z0 && wz < z0 + CW) { out[idx(wx - x0, wy - 1, wz - z0)] = ID.stone_brick; out[idx(wx - x0, wy, wz - z0)] = ID.da_dan_duong; }
}

// ---- far LOD -----------------------------------------------------------------------------------------------------------
// Coarse parts of every element (rotated into the world), the wall in 8-block segments and the trees, grouped into
// four quadrant meshes (≤ 4 draw calls). Returns plain arrays: { groups: [{ pos, nor, col }], tris }.
export function cityLodGeometry(P, colorOf) {
  const groups = [0, 1, 2, 3].map(() => ({ pos: [], nor: [], col: [] }));
  const gOf = (x, z) => (x < P.cx ? 0 : 1) + (z < P.cz ? 0 : 2);
  const tri = (g, a, b, c, col, glow) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (const p of [a, b, c]) { g.pos.push(p[0], p[1], p[2]); g.nor.push(nx, ny, nz); g.col.push(col[0], col[1], col[2], glow); }
  };
  const quad = (g, a, b, c, d, col, glow) => { tri(g, a, b, c, col, glow); tri(g, a, c, d, col, glow); };
  const box = (g, x0, y0, z0, x1, y1, z1, col, glow = 0) => {
    const shade = f => [col[0] * f, col[1] * f, col[2] * f];
    quad(g, [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], col, glow);
    quad(g, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], shade(0.95), glow);
    quad(g, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], shade(0.95), glow);
    quad(g, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], shade(0.95), glow);
    quad(g, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], shade(0.95), glow);
  };
  const hip = (g, x0, z0, x1, z1, y, rise, col) => {   // a hip roof over [x0,x1]x[z0,z1] from eave height y, ridge rise up
    const W = x1 - x0, D = z1 - z0, yt = y + rise, under = [col[0] * 0.35, col[1] * 0.35, col[2] * 0.35];
    if (W >= D) { const zc = (z0 + z1) / 2, a = x0 + D / 2, b = x1 - D / 2;
      quad(g, [x0, y, z1], [x1, y, z1], [b, yt, zc], [a, yt, zc], col, 0); quad(g, [x1, y, z0], [x0, y, z0], [a, yt, zc], [b, yt, zc], col, 0);
      tri(g, [x0, y, z0], [x0, y, z1], [a, yt, zc], col, 0); tri(g, [x1, y, z1], [x1, y, z0], [b, yt, zc], col, 0); }
    else { const xc = (x0 + x1) / 2, a = z0 + W / 2, b = z1 - W / 2;
      quad(g, [x1, y, z1], [x1, y, z0], [xc, yt, a], [xc, yt, b], col, 0); quad(g, [x0, y, z0], [x0, y, z1], [xc, yt, b], [xc, yt, a], col, 0);
      tri(g, [x0, y, z1], [x1, y, z1], [xc, yt, b], col, 0); tri(g, [x1, y, z0], [x0, y, z0], [xc, yt, a], col, 0); }
    quad(g, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], under, 0);
  };
  for (const e of P.elements) {
    const M = moduleOf(P.style, e.module), D = M.dims(e.p), g = groups[gOf(e.x + e.w / 2, e.z + e.d / 2)];
    for (const part of M.lod(e.p)) {
      const a = part.a, col = colorOf(part.id);
      const rect = (lx0, lz0, lx1, lz1) => { const p = rotXZ(lx0, lz0, D.w, D.d, e.k), q = rotXZ(lx1 - 1, lz1 - 1, D.w, D.d, e.k); return [e.x + Math.min(p[0], q[0]), e.z + Math.min(p[1], q[1]), e.x + Math.max(p[0], q[0]) + 1, e.z + Math.max(p[1], q[1]) + 1]; };
      if (part.t === 'box') { const [x0, z0, x1, z1] = rect(a[0], a[2], a[3], a[5]); box(g, x0, e.y + a[1], z0, x1, e.y + a[4], z1, col, part.glow || 0); }
      else { const [x0, z0, x1, z1] = rect(a[0], a[1], a[2], a[3]); hip(g, x0, z0, x1, z1, e.y + a[4], a[5], col); }
    }
  }
  // the city wall: 8-block segments along each side, at the ground height of their middle
  const { R, N } = P, H = N >> 1, wcol = colorOf(ID.stone_brick), pcol = colorOf(ID.lacquer_red), tcol = colorOf(ID.roof_tile);
  for (let t = -R - 4; t < R + 4; t += 8) for (const [sx, sz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const a = t, b = Math.min(t + 8, R + 4);
    const mid = (a + b) >> 1, cx = sx ? sx * (R + 1) : mid, cz = sz ? sz * (R + 1) : mid, h = P.hg[(cz + H) * N + (cx + H)];
    const x0 = sx ? (sx > 0 ? R : -R - 4) : a, x1 = sx ? x0 + 4 : b, z0 = sz ? (sz > 0 ? R : -R - 4) : a, z1 = sz ? z0 + 4 : b;
    box(groups[gOf(P.X0 + H + (x0 + x1) / 2, P.Z0 + H + (z0 + z1) / 2)], P.X0 + H + x0, h - 1, P.Z0 + H + z0, P.X0 + H + x1, h + WALL_H + 1, P.Z0 + H + z1, wcol, 0.02);
  }
  // palace and temple walls: one low box per side
  for (const [r, hh] of [[P.palace, P.hg[(P.palace[1] + 1 + H) * N + H]], [P.temple, P.hg[(P.temple[1] + 1 + H) * N + ((P.temple[0] + P.temple[2]) >> 1) + H]]]) {
    const [x0, z0, x1, z1] = r.map((q, k) => q + H + (k & 1 ? P.Z0 : P.X0));
    const g = groups[gOf((x0 + x1) / 2, (z0 + z1) / 2)];
    for (const [a, b, c, d] of [[x0, z0, x1 + 1, z0 + 1], [x0, z1, x1 + 1, z1 + 1], [x0, z0, x0 + 1, z1 + 1], [x1, z0, x1 + 1, z1 + 1]]) { box(g, a, hh, b, c, hh + 5, d, pcol); }
  }
  // trees: a trunk-less crown box each
  const lcol = colorOf(ID.leaves), mcol = colorOf(ID.maple_leaves);
  for (const t of cityTrees(P)) box(groups[gOf(t.x, t.z)], t.x - 2, t.y + 2, t.z - 2, t.x + 3, t.y + 6, t.z + 3, t.v % 5 === 1 || t.v % 5 === 3 ? mcol : lcol);
  let tris = 0; for (const g of groups) tris += g.pos.length / 9;
  return { groups: groups.filter(g => g.pos.length), tris, tcol };
}
