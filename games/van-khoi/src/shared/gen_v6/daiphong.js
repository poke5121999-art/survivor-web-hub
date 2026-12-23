// FROZEN copy for genVersion 6 (worlds made by builds 20261212k and later until v7). Do not edit: those worlds regenerate
// their untouched terrain with this code (TDD §7). tests/genversion.test.mjs guards it. Copied verbatim from src/shared before v7.
// Đại Phong style modules for the city planner (M5, generator v6): the starter village's palette and roof language
// (red-lacquer timber frames, brown tile hip roofs with upturned corners, jade tile and gold on the grand buildings,
// stone plinths), at the scale of a capital. Every module is `{ dims(p), build(p), lod(p) }`:
//   dims(p)  -> { w, h, d, door: [x, y, z] }   the local box (front faces +z) and the cell in front of the door, cheap
//   build(p) -> Build                         the blocks, made only when a column needs them
//   lod(p)   -> [part]                         coarse boxes and hip roofs for the far LOD (local frame)
// A part is { t: 'box', a: [x0, y0, z0, x1, y1, z1], id, glow } or { t: 'roof', a: [x0, z0, x1, z1, y, rise], id }.
import { hash2 } from '../hash.js?v=20261223a';
import { ID } from '../blocks.js?v=20261223a';
import { Build, AIR, roof, makeBuilding, furnish } from './buildings.js?v=20261223a';

export const DP_PALETTE = { wall: ['planks', 'planks', 'bamboo_wall'], roof: ['roof_tile', 'roof_tile', 'roof_tile', 'thatch'], grand: 'jade_tile', trim: 'gold_trim', frame: 'lacquer_red', base: 'stone_brick' };
export const WALL_H = 9;   // city wall height above its ground

const R = (seed, k) => hash2(k, seed, 5151) / 4294967296;
// a ring of roof stairs round [x0..x1] x [z0..z1], `out` cells beyond the edge, climbing inward from y; upturned corners
function skirt(b, x0, z0, x1, z1, y, mat, out = 2, fill = true) {
  const st = d => ID[mat + '_stairs_' + d], full = ID[mat], slab = ID[mat + '_slab'];
  for (let k = 0; k < out; k++) {
    const ax = x0 - out + k, bx = x1 + out - k, az = z0 - out + k, bz = z1 + out - k, yy = y + k;
    for (let x = ax + 1; x < bx; x++) { b.set(x, yy, az, st('s')); b.set(x, yy, bz, st('n')); }
    for (let z = az + 1; z < bz; z++) { b.set(ax, yy, z, st('e')); b.set(bx, yy, z, st('w')); }
    for (const [cx, cz] of [[ax, az], [bx, az], [ax, bz], [bx, bz]]) { b.set(cx, yy, cz, full); if (k === 0) { b.set(cx, yy + 1, cz, slab); } }
  }
  if (fill) b.box(x0, y + out - 1, z0, x1, y + out - 1, z1, full);
}
// an upturned roof ridge: gold (or black lacquer) finials at both ends of the ridge, a pearl in the middle
function ridge(b, x0, z0, x1, z1, top, trim) {
  const zc = (z0 + z1) >> 1, xc = (x0 + x1) >> 1;
  if (x1 - x0 >= z1 - z0) { for (const x of [x0 + ((z1 - z0) >> 1) - 1, x1 - ((z1 - z0) >> 1) + 1]) { b.set(x, top, zc, trim); b.set(x, top + 1, zc, ID[trim === ID.gold_trim ? 'gold_trim' : 'black_lacquer_slab']); } }
  else for (const z of [z0 + ((x1 - x0) >> 1) - 1, z1 - ((x1 - x0) >> 1) + 1]) { b.set(xc, top, z, trim); b.set(xc, top + 1, z, ID[trim === ID.gold_trim ? 'gold_trim' : 'black_lacquer_slab']); }
  b.set(xc, top, zc, trim);
}
const hipRise = (w, d, eave) => Math.ceil((Math.min(w, d) + 2 * eave) / 2);

// ---- houses, shops, inns, workshops: the village's floor-plan building (buildings.js makeBuilding) -------------------
// p: { w, d, floors, kind, wall, roofMat, stilt, seed }
const house = {
  dims(p) {
    const stilt = p.stilt ?? 1, porch = 2, eave = 2, e = eave + 2, fh = p.fh || 5, Y0 = 1 + stilt, floors = p.floors || 1;
    const Ytop = Y0 + floors * fh, H = Ytop + Math.ceil(Math.min(p.w, p.d + porch) / 2) + eave + 4;
    const x0 = e, x1 = e + p.w - 1, z1 = e + p.d - 1, zf = z1 + porch;
    return { w: p.w + 2 * e, h: H, d: p.d + porch + 2 * e, door: [(x0 + x1) >> 1, 1, zf + Y0 + 1], Y0, Ytop, e, zf };
  },
  build(p) { const L = makeBuilding({ porch: 2, eave: 2, ...p }); return L; },
  // the walls, porch and steps (local, inclusive): what NPCs and the structure audit treat as the building
  box(p) { const D = house.dims(p); return [D.e, 0, D.e, D.e + p.w - 1, D.h - 1, D.door[2] - 1]; },
  lod(p) {
    const D = house.dims(p), e = D.e, x1 = e + p.w - 1, z1 = e + p.d - 1;
    return [
      { t: 'box', a: [e, 0, e, x1 + 1, D.Y0, D.zf + 1], id: ID.stone_brick },
      { t: 'box', a: [e, D.Y0, e, x1 + 1, D.Ytop, z1 + 1], id: ID[p.wall || 'planks'], glow: 0.12 },
      { t: 'roof', a: [e - 2, e - 2, x1 + 3, D.zf + 3, D.Ytop + 1, hipRise(p.w, p.d + 2, 2)], id: ID[p.roofMat || 'roof_tile'] },
    ];
  },
};

// ---- grand hall (palace hall, temple hall): a stepped stone podium, a veranda of red columns under a lower roof skirt,
// the walled hall with lattice windows, a hip roof above with gold (palace) or black (temple) finials. Inside: two rows
// of columns, a dais at the back with the throne or the altar, a red carpet, drums, lamps, banners.
// p: { w, d, fh, steps, roofMat, trim, kind: 'palace'|'temple', seed }
const hall = {
  dims(p) {
    const steps = p.steps || 2, v = 2, m = v + 2 + 2 * steps, fh = p.fh || 10;
    const W = p.w + 2 * m, D = p.d + 2 * m + 1, top = steps + fh + 1 + hipRise(p.w, p.d, 2) + 3;
    return { w: W, h: top + 2, d: D, door: [W >> 1, 1, D - 1], m, v, steps, fh };
  },
  build(p) {
    const D = hall.dims(p), { m, v, steps, fh } = D, b = new Build(D.w, D.h, D.d), rmat = p.roofMat || 'roof_tile', trim = ID[p.trim || 'black_lacquer'];
    const a0 = m, a1 = m + p.w - 1, b0 = m, b1 = m + p.d - 1, cx = D.w >> 1, F = steps, rnd = k => R(p.seed || 1, k);
    // podium: rings stepping down one block every two cells; a wide stair in front
    for (let s = 0; s <= steps; s++) { const o = v + 2 + 2 * (steps - s); b.box(a0 - o, 0, b0 - o, a1 + o, s, b1 + o, s === steps ? ID.stone_brick : ID.ancient_brick); }
    for (let s = 1; s <= steps; s++) for (let x = cx - 3; x <= cx + 3; x++) b.set(x, s, b1 + v + 2 + 2 * (steps - s) + 1, ID.stone_brick_stairs_n);
    // veranda columns and the lower roof skirt
    const vh = fh - v - 2;
    for (let x = a0 - v; x <= a1 + v; x += 2) for (const z of [b0 - v, b1 + v]) b.box(x, F + 1, z, x, F + vh, z, ID.lacquer_red);
    for (let z = b0 - v; z <= b1 + v; z += 2) for (const x of [a0 - v, a1 + v]) b.box(x, F + 1, z, x, F + vh, z, ID.lacquer_red);
    b.shell(a0 - v, F + vh + 1, b0 - v, a1 + v, F + vh + 1, b1 + v, ID.black_lacquer);
    for (let x = a0 - v; x <= a1 + v; x += 4) for (const z of [b0 - v - 1, b1 + v + 1]) b.set(x, F + vh, z, ID.lantern);
    skirt(b, a0, b0, a1, b1, F + vh + 1 - 1, rmat, v + 2, false);
    // the hall
    b.shell(a0, F + 1, b0, a1, F + fh, b1, ID.planks);
    b.box(a0 + 1, F + 1, b0 + 1, a1 - 1, F + fh, b1 - 1, AIR);
    for (let x = a0; x <= a1; x += 3) for (const z of [b0, b1]) b.box(x, F + 1, z, x, F + fh, z, ID.lacquer_red);
    for (let z = b0; z <= b1; z += 3) for (const x of [a0, a1]) b.box(x, F + 1, z, x, F + fh, z, ID.lacquer_red);
    b.shell(a0, F + 1, b0, a1, F + 1, b1, ID.black_lacquer); b.shell(a0, F + fh, b0, a1, F + fh, b1, ID.black_lacquer);
    for (let x = a0 + 2; x < a1; x += 3) for (let y = F + 3; y <= F + 6; y++) { if (Math.abs(x - cx) > 3) b.set(x, y, b1, AIR); b.set(x, y, b0, AIR); }
    for (let z = b0 + 2; z < b1; z += 3) for (let y = F + 3; y <= F + 5; y++) { b.set(a0, y, z, AIR); b.set(a1, y, z, AIR); }
    for (let x = cx - 2; x <= cx + 2; x++) for (let y = F + 1; y <= F + 5; y++) b.set(x, y, b1, AIR);
    b.box(cx - 3, F + 6, b1 + 1, cx + 3, F + 7, b1 + 1, ID.black_lacquer); b.box(cx - 2, F + 6, b1 + 1, cx + 2, F + 7, b1 + 1, ID.gold_trim);   // name board
    b.box(a0 + 1, F, b0 + 1, a1 - 1, F, b1 - 1, ID.planks);
    // inside: columns, the dais and the seat or altar, carpet, drums, lamps, banners
    for (const x of [a0 + 4, a1 - 4]) for (let z = b0 + 3; z <= b1 - 2; z += 3) { b.box(x, F + 1, z, x, F + fh - 1, z, ID.lacquer_red); b.set(x, F + 1, z, ID.stone_brick); if (fh > 7) b.set(x + (x < cx ? 1 : -1), F + 5, z, ID.banner_z); }
    // the dais: a half-block platform (one can step onto it), the seat or the altar against the back wall
    b.box(cx - 4, F + 1, b0 + 1, cx + 4, F + 1, b0 + 3, ID.black_lacquer_slab);
    if (p.kind === 'palace') { b.box(cx - 1, F + 1, b0 + 1, cx + 1, F + 1, b0 + 1, ID.lacquer_gold); b.set(cx, F + 2, b0 + 1, ID.lacquer_gold); b.set(cx, F + 3, b0 + 1, ID.gold_trim); b.set(cx, F + 2, b0 + 2, ID.cushion); b.set(cx - 2, F + 2, b0 + 1, ID.banner_x); b.set(cx + 2, F + 2, b0 + 1, ID.banner_x); }
    else { for (let x = cx - 2; x <= cx + 2; x++) b.set(x, F + 1, b0 + 1, ID.altar); b.set(cx, F + 2, b0 + 1, ID.bell); b.set(cx - 1, F + 2, b0 + 1, ID.floor_lamp); b.set(cx + 1, F + 2, b0 + 1, ID.floor_lamp); b.set(cx, F + 2, b0 + 3, ID.cushion); }
    for (const x of [cx - 3, cx + 3]) { b.set(x, F + 2, b0 + 2, ID.floor_lamp); b.set(x, F + 1, b0 + 5, ID.drum); }
    for (let z = b0 + 4; z <= b1 - 1; z++) for (let x = cx - 1; x <= cx + 1; x++) if (b.empty(x, F + 1, z)) b.set(x, F + 1, z, ID.rug_red);
    for (let z = b0 + 6; z <= b1 - 3; z += 3) for (const x of [a0 + 2, a1 - 2]) if (b.empty(x, F + 1, z)) b.set(x, F + 1, z, ID.floor_lamp);
    for (let x = a0 + 6; x <= a1 - 6; x += 4) b.set(x, F + fh - 1, (b0 + b1) >> 1, ID.hanging_lamp);
    for (let x = a0 + 2; x <= a1 - 2; x += 3) if (b.empty(x, F + 1, b0 + 1) && Math.abs(x - cx) > 4) b.set(x, F + 1, b0 + 1, ID[rnd(x) < 0.5 ? 'bonsai' : 'pot']);
    // roof
    b.box(a0 - 1, F + fh + 1, b0 - 1, a1 + 1, F + fh + 1, b1 + 1, ID.black_lacquer);
    const top = roof(b, a0, F + fh + 2, b0, a1, b1, rmat, 2);
    ridge(b, a0, b0, a1, b1, top, trim);
    if (p.kind === 'palace') for (const [x, z] of [[a0 - 2, b0 - 2], [a1 + 2, b0 - 2], [a0 - 2, b1 + 2], [a1 + 2, b1 + 2]]) b.set(x, F + fh + 3, z, ID.gold_trim);
    b.meta = { kind: 'hall', door: D.door, halls: [[a0 + 1, F + 1, b0 + 1, a1 - 1, F + fh - 1, b1 - 1]], buildings: [] };
    return b;
  },
  halls(p) { const D = hall.dims(p), { m, v, steps, fh } = D; return [[m - v - 2, steps + 1, m - v - 2, m + p.w + v + 1, steps + fh - 1, m + p.d + v + 1]]; },   // the hall, its veranda and the eaves over it
  box(p) { const D = hall.dims(p); return [0, 0, 0, D.w - 1, D.h - 1, D.d - 2]; },
  lod(p) {
    const D = hall.dims(p), { m, v, steps, fh } = D, a0 = m, a1 = m + p.w - 1, b0 = m, b1 = m + p.d - 1, o = v + 2 + 2 * steps, F = steps;
    return [
      { t: 'box', a: [a0 - o, 0, b0 - o, a1 + o + 1, steps + 1, b1 + o + 1], id: ID.stone_brick },
      { t: 'box', a: [a0, F + 1, b0, a1 + 1, F + fh + 1, b1 + 1], id: ID.lacquer_red, glow: 0.15 },
      { t: 'roof', a: [a0 - v - 2, b0 - v - 2, a1 + v + 3, b1 + v + 3, F + fh - v - 2, v + 2], id: ID[p.roofMat || 'roof_tile'] },
      { t: 'roof', a: [a0 - 2, b0 - 2, a1 + 3, b1 + 3, F + fh + 2, hipRise(p.w, p.d, 2)], id: ID[p.roofMat || 'roof_tile'] },
    ];
  },
};

// ---- pagoda (tháp): a stone base and n storeys stepping in, each with a flared tile skirt, lanterns at the corners and
// a stair run inside up to the top room; a gold spire. p: { tiers, base, seed }
const pagoda = {
  dims(p) { const n = p.tiers || 7, s0 = p.base || 6, W = 2 * (s0 + 5) + 1; return { w: W, h: 3 + n * 6 + 10, d: W + 1, door: [W >> 1, 1, W], n, s0 }; },
  build(p) {
    const D = pagoda.dims(p), { n, s0 } = D, b = new Build(D.w, D.h, D.d), C = D.w >> 1;
    for (let k = 0; k < 2; k++) b.box(C - s0 - 4 + k, 0, C - s0 - 4 + k, C + s0 + 4 - k, k + 1, C + s0 + 4 - k, k ? ID.stone_brick : ID.ancient_brick);
    for (let x = C - 1; x <= C + 1; x++) { b.set(x, 2, C + s0 + 4, ID.stone_brick_stairs_n); b.set(x, 1, C + s0 + 5, ID.stone_brick_stairs_n); }
    let y = 3;
    for (let t = 0; t < n; t++) {
      const s = Math.max(2, s0 - Math.floor(t * 0.62)), th = t === 0 ? 7 : 5;
      b.box(C - s, y - 1, C - s, C + s, y - 1, C + s, ID.planks);
      b.shell(C - s, y, C - s, C + s, y + th - 2, C + s, t % 2 ? ID.lacquer_red : ID.planks);
      b.box(C - s + 1, y, C - s + 1, C + s - 1, y + th - 2, C + s - 1, AIR);
      for (const [x, z] of [[C - s, C - s], [C + s, C - s], [C - s, C + s], [C + s, C + s]]) b.box(x, y, z, x, y + th - 2, z, ID.lacquer_red);
      b.shell(C - s, y + th - 2, C - s, C + s, y + th - 2, C + s, ID.black_lacquer);
      for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (let yy = y + 1; yy <= y + 2; yy++) { b.set(C + dx * s, yy, C + dz * s, AIR); if (s > 3) { b.set(C + dx * s + dz * 2, yy, C + dz * s + dx * 2, AIR); b.set(C + dx * s - dz * 2, yy, C + dz * s - dx * 2, AIR); } }
      if (t === 0) for (let yy = y; yy <= y + 3; yy++) for (let x = C - 1; x <= C + 1; x++) b.set(x, yy, C + s, AIR);
      // stairs to the next floor along the inside of one wall (alternating sides)
      if (t < n - 1 && s >= 3) { const sx = t % 2 ? C + s - 1 : C - s + 1, run = th; for (let i = 0; i < run; i++) { const z = C + s - 1 - i; if (z <= C - s) break; b.set(sx, y + i, z, ID.planks_stairs_n); for (let k = 1; k <= 3; k++) b.set(sx, y + i + k, z, AIR); } }
      skirt(b, C - s, C - s, C + s, C + s, y + th - 1, t === n - 1 ? 'jade_tile' : 'roof_tile', 3, true);
      for (const [x, z] of [[C - s - 3, C - s - 3], [C + s + 3, C - s - 3], [C - s - 3, C + s + 3], [C + s + 3, C + s + 3]]) { b.set(x, y + th - 2, z, ID.lantern); b.set(x, y + th, z, ID.gold_trim); }
      b.set(C, y + th - 3, C, ID.hanging_lamp);
      y += th + 1;
    }
    for (let k = 0; k < 7; k++) b.set(C, y + k, C, k % 2 ? ID.gold_trim : ID.lacquer_gold);
    b.set(C, y + 7, C, ID.lantern);
    b.set(C, 3, C - 2, ID.altar); b.set(C - 1, 3, C - 2, ID.floor_lamp); b.set(C + 1, 3, C - 2, ID.floor_lamp); b.set(C, 4, C - 2, ID.bell);
    b.meta = { kind: 'tower', door: D.door, halls: [], buildings: [] };
    return b;
  },
  lod(p) {
    const D = pagoda.dims(p), { n, s0 } = D, C = D.w >> 1, out = [{ t: 'box', a: [C - s0 - 4, 0, C - s0 - 4, C + s0 + 5, 3, C + s0 + 5], id: ID.stone_brick }];
    let y = 3;
    for (let t = 0; t < n; t++) {
      const s = Math.max(2, s0 - Math.floor(t * 0.62)), th = t === 0 ? 7 : 5;
      out.push({ t: 'box', a: [C - s, y - 1, C - s, C + s + 1, y + th - 1, C + s + 1], id: t % 2 ? ID.lacquer_red : ID.planks, glow: 0.2 });
      out.push({ t: 'roof', a: [C - s - 3, C - s - 3, C + s + 4, C + s + 4, y + th - 1, 3], id: ID[t === n - 1 ? 'jade_tile' : 'roof_tile'] });
      y += th + 1;
    }
    out.push({ t: 'box', a: [C, y, C, C + 1, y + 8, C + 1], id: ID.gold_trim, glow: 0.3 });
    return out;
  },
};

// ---- city gate: a stone gatehouse as tall as the wall with an arched passage, a two-storey pavilion on top, a name
// board over the arch, banners and lanterns. Front (+z) faces out of the city. p: { seed }
const GATE_W = 21, GATE_D = 12;
const gate = {
  dims() { return { w: GATE_W, h: WALL_H + 22, d: GATE_D + 1, door: [GATE_W >> 1, 1, GATE_D] }; },
  build(p) {
    const D = gate.dims(p), b = new Build(D.w, D.h, D.d), C = D.w >> 1, H = WALL_H, Dz = GATE_D - 1;
    b.box(0, 0, 0, D.w - 1, H, Dz, ID.stone_brick);
    for (let x = 0; x < D.w; x++) for (let z = 0; z <= Dz; z++) if ((x === 0 || x === D.w - 1 || z === 0 || z === Dz) && (x * 7 + z * 3) % 5 === 0) b.set(x, 2 + ((x + z) % 4), z, ID.mossy);
    b.shell(0, 0, 0, D.w - 1, 1, Dz, ID.ancient_brick);
    for (let z = 0; z <= Dz; z++) for (let x = C - 2; x <= C + 2; x++) for (let y = 1; y <= 7; y++) {
      const ax = Math.abs(x - C); if (y <= 5 || (y === 6 && ax <= 1) || (y === 7 && ax === 0)) b.set(x, y, z, AIR);
    }
    for (let z = 0; z <= Dz; z++) for (let x = C - 2; x <= C + 2; x++) b.set(x, 0, z, ID.stone_brick);
    for (const z of [0, Dz]) { b.box(C - 3, 8, z, C + 3, 8, z, ID.black_lacquer); b.box(C - 2, 8, z, C + 2, 8, z, ID.gold_trim); }
    for (const z of [1, Dz - 1]) for (const x of [C - 2, C + 2]) b.set(x, 4, z, ID.lantern);
    // walkway, parapet with merlons
    b.box(0, H + 1, 0, D.w - 1, H + 1, Dz, ID.stone_brick_slab);
    for (let x = 0; x < D.w; x++) for (const z of [0, Dz]) { b.set(x, H + 1, z, ID.stone_brick); if (x % 2 === 0) b.set(x, H + 2, z, ID.stone_brick); }
    for (let z = 0; z <= Dz; z++) for (const x of [0, D.w - 1]) { b.set(x, H + 1, z, ID.stone_brick); if (z % 2 === 0) b.set(x, H + 2, z, ID.stone_brick); }
    // the pavilion: storey 1 (13 x 6), storey 2 inset, double roof
    const px0 = 4, px1 = D.w - 5, pz0 = 3, pz1 = Dz - 3, y1 = H + 2;
    b.box(px0, y1 - 1, pz0, px1, y1 - 1, pz1, ID.planks);
    for (let x = px0; x <= px1; x += 2) for (const z of [pz0, pz1]) b.box(x, y1, z, x, y1 + 4, z, ID.lacquer_red);
    for (let z = pz0; z <= pz1; z += 2) for (const x of [px0, px1]) b.box(x, y1, z, x, y1 + 4, z, ID.lacquer_red);
    for (let x = px0 + 1; x < px1; x += 2) for (const z of [pz0, pz1]) { b.set(x, y1, z, ID.fence_post); b.set(x, y1 + 4, z, ID.black_lacquer); }
    b.set(C, y1 + 3, pz0 + 2, ID.hanging_lamp); b.set(C, y1, (pz0 + pz1) >> 1, ID.drum);
    skirt(b, px0, pz0, px1, pz1, y1 + 5, 'roof_tile', 2, true);
    const y2 = y1 + 7;
    b.shell(px0 + 1, y2, pz0 + 1, px1 - 1, y2 + 3, pz1 - 1, ID.planks);
    for (let x = px0 + 1; x <= px1 - 1; x += 3) for (const z of [pz0 + 1, pz1 - 1]) b.box(x, y2, z, x, y2 + 3, z, ID.lacquer_red);
    for (let x = px0 + 3; x < px1 - 1; x += 3) for (const z of [pz0 + 1, pz1 - 1]) { b.set(x - 1, y2 + 1, z, AIR); b.set(x - 1, y2 + 2, z, AIR); }
    b.box(px0 + 2, y2, pz0 + 2, px1 - 2, y2 + 3, pz1 - 2, AIR);
    const top = roof(b, px0 + 1, y2 + 4, pz0 + 1, px1 - 1, pz1 - 1, 'roof_tile', 2);
    ridge(b, px0 + 1, pz0 + 1, px1 - 1, pz1 - 1, top, ID.gold_trim);
    for (const z of [0, Dz]) for (const x of [px0 - 2, px1 + 2]) { b.box(x, H + 2, z, x, H + 7, z, ID.lacquer_post); b.set(x, H + 8, z, ID.lantern); }
    for (const x of [C - 4, C + 4]) for (let y = 5; y <= 8; y++) b.set(x, y, Dz + 1, ID.banner_x);
    b.meta = { kind: 'gate', door: D.door, halls: [], buildings: [] };
    return b;
  },
  lod() {
    const H = WALL_H, Dz = GATE_D - 1, px0 = 4, px1 = GATE_W - 5, pz0 = 3, pz1 = Dz - 3;
    return [
      { t: 'box', a: [0, 0, 0, GATE_W, H + 2, Dz + 1], id: ID.stone_brick },
      { t: 'box', a: [px0, H + 2, pz0, px1 + 1, H + 7, pz1 + 1], id: ID.lacquer_red, glow: 0.2 },
      { t: 'roof', a: [px0 - 2, pz0 - 2, px1 + 3, pz1 + 3, H + 7, 2], id: ID.roof_tile },
      { t: 'box', a: [px0 + 1, H + 9, pz0 + 1, px1, H + 13, pz1], id: ID.planks, glow: 0.15 },
      { t: 'roof', a: [px0 - 1, pz0 - 1, px1 + 2, pz1 + 2, H + 13, hipRise(px1 - px0 - 1, pz1 - pz0 - 1, 2)], id: ID.roof_tile },
    ];
  },
};

// ---- corner tower: a stone bastion a little higher than the wall, a watch pavilion with a double roof ---------------
const TOWER_S = 11;
const tower = {
  dims() { return { w: TOWER_S, h: WALL_H + 18, d: TOWER_S, door: [TOWER_S >> 1, WALL_H + 3, TOWER_S >> 1] }; },
  build() {
    const D = tower.dims(), b = new Build(D.w, D.h, D.d), S = TOWER_S - 1, H = WALL_H + 2, C = S >> 1;
    b.box(0, 0, 0, S, H, S, ID.stone_brick); b.shell(0, 0, 0, S, 1, S, ID.ancient_brick);
    for (let x = 0; x <= S; x++) for (const z of [0, S]) { if (x % 2 === 0) { b.set(x, H + 1, z, ID.stone_brick); b.set(z, H + 1, x, ID.stone_brick); } }
    for (let y = 3; y < H; y += 3) for (const [x, z] of [[C, 0], [C, S], [0, C], [S, C]]) b.set(x, y, z, ID.black_lacquer);
    for (const [x, z] of [[2, 2], [S - 2, 2], [2, S - 2], [S - 2, S - 2]]) b.box(x, H + 1, z, x, H + 5, z, ID.lacquer_red);
    b.set(C, H + 1, C, ID.drum); b.set(C, H + 4, C, ID.hanging_lamp);
    skirt(b, 2, 2, S - 2, S - 2, H + 6, 'roof_tile', 2, true);
    const top = roof(b, 3, H + 8, 3, S - 3, S - 3, 'roof_tile', 2);
    b.set(C, top, C, ID.gold_trim); b.set(C, top + 1, C, ID.gold_trim);
    for (const [x, z] of [[0, 0], [S, 0], [0, S], [S, S]]) b.set(x, H + 1, z, ID.lantern);
    b.meta = { kind: 'tower', door: D.door, halls: [], buildings: [] };
    return b;
  },
  lod() { const S = TOWER_S - 1, H = WALL_H + 2; return [{ t: 'box', a: [0, 0, 0, S + 1, H + 1, S + 1], id: ID.stone_brick }, { t: 'roof', a: [0, 0, S + 1, S + 1, H + 6, 3], id: ID.roof_tile }, { t: 'roof', a: [1, 1, S, S, H + 8, 4], id: ID.roof_tile }]; },
};

// ---- bell / drum tower on the square: a stone base, an open storey with the bell or the drum, a closed upper storey,
// double roof. p: { what: 'bell'|'drum' }
const belltower = {
  dims() { return { w: 13, h: 26, d: 14, door: [6, 1, 13] }; },
  build(p) {
    const b = new Build(13, 26, 14), C = 6;
    b.box(1, 0, 1, 11, 2, 11, ID.stone_brick); b.shell(1, 0, 1, 11, 0, 11, ID.ancient_brick);
    for (let x = C - 1; x <= C + 1; x++) { b.set(x, 2, 12, ID.stone_brick_stairs_n); b.set(x, 1, 13, ID.stone_brick_stairs_n); }
    for (const [x, z] of [[2, 2], [10, 2], [2, 10], [10, 10], [6, 2], [6, 10], [2, 6], [10, 6]]) b.box(x, 3, z, x, 9, z, ID.lacquer_red);
    for (let x = 2; x <= 10; x++) for (const z of [2, 10]) { b.set(x, 9, z, ID.black_lacquer); if (x % 2 && x !== C) b.set(x, 3, z, ID.fence_post); }
    for (let z = 2; z <= 10; z++) for (const x of [2, 10]) { b.set(x, 9, z, ID.black_lacquer); if (z % 2 && z !== C) b.set(x, 3, z, ID.fence_post); }
    b.box(3, 9, 3, 9, 9, 9, ID.planks);
    if (p.what === 'drum') { b.set(C, 3, C, ID.drum); b.set(C, 4, C, ID.drum); } else { b.set(C, 8, C, ID.bell); b.set(C, 7, C, ID.bell); b.set(C, 3, C, ID.stone_brick); }
    skirt(b, 2, 2, 10, 10, 10, 'roof_tile', 2, true);
    b.shell(3, 12, 3, 9, 15, 9, ID.planks);
    for (const [x, z] of [[3, 3], [9, 3], [3, 9], [9, 9]]) b.box(x, 12, z, x, 15, z, ID.lacquer_red);
    for (const [x, z] of [[C, 3], [C, 9], [3, C], [9, C]]) { b.set(x, 13, z, AIR); b.set(x, 14, z, AIR); }
    b.box(4, 12, 4, 8, 15, 8, AIR); b.set(C, 15, C, ID.hanging_lamp);
    const top = roof(b, 3, 16, 3, 9, 9, 'roof_tile', 2);
    b.set(C, top, C, ID.gold_trim); b.set(C, top + 1, C, ID.gold_trim);
    for (const [x, z] of [[0, 0], [12, 0], [0, 12], [12, 12]]) b.set(x, 11, z, ID.lantern);
    b.meta = { kind: 'tower', door: [6, 1, 13], halls: [], buildings: [] };
    return b;
  },
  lod() { return [{ t: 'box', a: [1, 0, 1, 12, 3, 12], id: ID.stone_brick }, { t: 'box', a: [2, 3, 2, 11, 10, 11], id: ID.lacquer_red, glow: 0.15 }, { t: 'roof', a: [0, 0, 13, 13, 10, 2], id: ID.roof_tile }, { t: 'box', a: [3, 12, 3, 10, 16, 10], id: ID.planks }, { t: 'roof', a: [1, 1, 12, 12, 16, 5], id: ID.roof_tile }]; },
};

// ---- palace gate (cổng điện): a broad stone terrace with three arches, a long pavilion on top under a double jade roof
const PG_W = 33, PG_D = 11;
const palaceGate = {
  dims() { return { w: PG_W, h: 30, d: PG_D + 1, door: [PG_W >> 1, 1, PG_D] }; },
  build() {
    const b = new Build(PG_W, 30, PG_D + 1), C = PG_W >> 1, H = 7, Dz = PG_D - 1;
    b.box(0, 0, 0, PG_W - 1, H, Dz, ID.ancient_brick); b.shell(0, H, 0, PG_W - 1, H, Dz, ID.stone_brick);
    for (const ox of [-8, 0, 8]) { const w = ox ? 1 : 2, hh = ox ? 4 : 5; for (let z = 0; z <= Dz; z++) for (let x = C + ox - w; x <= C + ox + w; x++) for (let y = 1; y <= hh + 1; y++) if (y <= hh || Math.abs(x - C - ox) < w) b.set(x, y, z, AIR); for (let z = 0; z <= Dz; z++) for (let x = C + ox - w; x <= C + ox + w; x++) b.set(x, 0, z, ID.stone_brick); }
    for (const z of [0, Dz]) { b.box(C - 4, H - 1, z, C + 4, H, z, ID.black_lacquer); b.box(C - 3, H - 1, z, C + 3, H - 1, z, ID.gold_trim); }
    for (let x = 0; x < PG_W; x++) for (const z of [0, Dz]) if (x % 2 === 0) b.set(x, H + 1, z, ID.lacquer_red); else b.set(x, H + 1, z, ID.fence_post);
    const px0 = 3, px1 = PG_W - 4, pz0 = 2, pz1 = Dz - 2, y1 = H + 1;
    for (let x = px0; x <= px1; x += 2) for (const z of [pz0, pz1]) b.box(x, y1, z, x, y1 + 5, z, ID.lacquer_red);
    b.box(px0 + 1, y1, pz0 + 1, px1 - 1, y1 + 5, pz1 - 1, ID.planks); b.box(px0 + 2, y1, pz0 + 1, px1 - 2, y1 + 4, pz1 - 1, AIR);
    for (let x = px0; x <= px1; x++) for (const z of [pz0, pz1]) b.set(x, y1 + 5, z, ID.black_lacquer);
    for (let x = px0 + 3; x <= px1 - 3; x += 4) b.set(x, y1 + 4, (pz0 + pz1) >> 1, ID.hanging_lamp);
    skirt(b, px0, pz0, px1, pz1, y1 + 6, 'jade_tile', 2, true);
    const y2 = y1 + 8;
    b.shell(px0 + 2, y2, pz0 + 1, px1 - 2, y2 + 3, pz1 - 1, ID.lacquer_red);
    for (let x = px0 + 4; x < px1 - 2; x += 3) for (const z of [pz0 + 1, pz1 - 1]) { b.set(x, y2 + 1, z, AIR); b.set(x, y2 + 2, z, AIR); }
    const top = roof(b, px0 + 2, y2 + 4, pz0 + 1, px1 - 2, pz1 - 1, 'jade_tile', 2);
    ridge(b, px0 + 2, pz0 + 1, px1 - 2, pz1 - 1, top, ID.gold_trim);
    for (const x of [px0 - 2, px1 + 2]) for (const z of [pz0 - 2, pz1 + 2]) b.set(x, y1 + 5, z, ID.lantern);
    b.meta = { kind: 'gate', door: [C, 1, PG_D], halls: [], buildings: [] };
    return b;
  },
  lod() { const H = 7, px0 = 3, px1 = PG_W - 4, pz0 = 2, pz1 = PG_D - 3; return [{ t: 'box', a: [0, 0, 0, PG_W, H + 1, PG_D], id: ID.ancient_brick }, { t: 'box', a: [px0, H + 1, pz0, px1 + 1, H + 7, pz1 + 1], id: ID.lacquer_red, glow: 0.2 }, { t: 'roof', a: [px0 - 2, pz0 - 2, px1 + 3, pz1 + 3, H + 7, 2], id: ID.jade_tile }, { t: 'roof', a: [px0, pz0 - 1, px1 + 1, pz1 + 2, H + 13, 4], id: ID.jade_tile }]; },
};

// ---- market stall: posts, a tiled awning, a counter with goods, a lantern. Front (+z) faces the street. -------------
const GOODS = ['pot', 'teaset', 'crate', 'barrel', 'bonsai', 'goods_shelf', 'pot', 'teaset'];
const stall = {
  dims() { return { w: 5, h: 6, d: 4, door: [2, 1, 3] }; },
  build(p) {
    const b = new Build(5, 6, 4), r = k => R(p.seed || 1, k), aw = ['roof_tile_slab', 'thatch_slab', 'jade_tile_slab', 'roof_tile_slab'][Math.floor(r(1) * 4)];
    for (const [x, z] of [[0, 0], [4, 0], [0, 2], [4, 2]]) b.box(x, 1, z, x, 3, z, ID.fence_post);
    b.box(0, 4, 0, 4, 4, 2, ID[aw]); b.box(0, 4, 3, 4, 4, 3, ID[aw]);
    for (let x = 1; x <= 3; x++) { b.set(x, 1, 2, ID.counter); if (r(10 + x) < 0.8) b.set(x, 2, 2, ID[GOODS[Math.floor(r(20 + x) * GOODS.length)]]); b.set(x, 1, 0, ID[r(30 + x) < 0.5 ? 'crate' : 'barrel']); }
    b.set(2, 3, 1, ID.hanging_lamp); if (r(40) < 0.6) b.set(0, 3, 3, ID.lantern);
    b.meta = { kind: 'stall', door: [2, 1, 3], halls: [], buildings: [] };
    return b;
  },
  lod() { return [{ t: 'box', a: [0, 4, 0, 5, 5, 4], id: ID.roof_tile }]; },
};

// ---- lake pavilion (thuỷ đình): on posts over the water, railings, a jade roof --------------------------------------
const pavilion = {   // local y 0 = the lake bed, the water stands at y 1..2, the deck at 3
  dims() { return { w: 11, h: 19, d: 11, door: [5, 4, 10] }; },
  build() {
    const b = new Build(11, 19, 11), C = 5, Y = 3;
    b.box(1, Y, 1, 9, Y, 9, ID.planks);
    for (const [x, z] of [[1, 1], [9, 1], [1, 9], [9, 9], [5, 1], [1, 5], [9, 5]]) b.box(x, 0, z, x, Y - 1, z, ID.lacquer_post);
    for (let k = 1; k <= 9; k++) for (const [x, z] of [[k, 1], [k, 9], [1, k], [9, k]]) if (!(z === 9 && Math.abs(x - C) <= 1)) b.set(x, Y + 1, z, ID.fence_post);
    for (const [x, z] of [[2, 2], [8, 2], [2, 8], [8, 8]]) b.box(x, Y + 1, z, x, Y + 5, z, ID.lacquer_red);
    b.shell(2, Y + 6, 2, 8, Y + 6, 8, ID.black_lacquer);
    b.set(C, Y + 1, C, ID.table); b.set(C, Y + 2, C, ID.teaset); b.set(C - 1, Y + 1, C, ID.cushion); b.set(C + 1, Y + 1, C, ID.cushion); b.set(C, Y + 5, C, ID.hanging_lamp);
    skirt(b, 2, 2, 8, 8, Y + 7, 'jade_tile', 2, true);
    const top = roof(b, 3, Y + 9, 3, 7, 7, 'jade_tile', 1);
    b.set(C, top, C, ID.gold_trim); b.set(C, top + 1, C, ID.gold_trim);
    b.meta = { kind: 'pavilion', door: [C, Y + 1, 10], halls: [], buildings: [] };
    return b;
  },
  lod() { return [{ t: 'box', a: [1, 3, 1, 10, 4, 10], id: ID.planks }, { t: 'roof', a: [0, 0, 11, 11, 10, 4], id: ID.jade_tile }]; },
};

// ---- temple portal (tam quan): three openings between red posts, a little tile roof over each ------------------------
const portal = {
  dims() { return { w: 11, h: 10, d: 4, door: [5, 1, 3] }; },
  build() {
    const b = new Build(11, 10, 4);
    b.box(0, 0, 0, 10, 0, 2, ID.stone_brick);
    for (const x of [0, 3, 7, 10]) b.box(x, 1, 1, x, x === 3 || x === 7 ? 6 : 4, 1, ID.lacquer_red);
    b.box(0, 5, 1, 3, 5, 1, ID.black_lacquer); b.box(7, 5, 1, 10, 5, 1, ID.black_lacquer); b.box(3, 7, 1, 7, 7, 1, ID.black_lacquer);
    b.box(4, 7, 1, 6, 7, 1, ID.gold_trim);
    for (let x = -1; x <= 4; x++) { b.set(x, 6, 0, ID.roof_tile_stairs_s); b.set(x, 6, 2, ID.roof_tile_stairs_n); b.set(x + 7, 6, 0, ID.roof_tile_stairs_s); b.set(x + 7, 6, 2, ID.roof_tile_stairs_n); }
    b.box(0, 6, 1, 3, 6, 1, ID.roof_tile); b.box(7, 6, 1, 10, 6, 1, ID.roof_tile);
    for (let x = 2; x <= 8; x++) { b.set(x, 8, 0, ID.roof_tile_stairs_s); b.set(x, 8, 2, ID.roof_tile_stairs_n); b.set(x, 8, 1, ID.roof_tile); }
    b.set(2, 9, 1, ID.roof_tile_slab); b.set(8, 9, 1, ID.roof_tile_slab); b.set(5, 9, 1, ID.gold_trim);
    b.set(0, 5, 2, ID.lantern); b.set(10, 5, 2, ID.lantern);
    b.meta = { kind: 'gate', door: [5, 1, 3], halls: [], buildings: [] };
    return b;
  },
  lod() { return [{ t: 'roof', a: [2, 0, 9, 3, 8, 1], id: ID.roof_tile }]; },
};

export const DAI_PHONG = { id: 'dai_phong', palette: DP_PALETTE, modules: { house, hall, pagoda, gate, tower, belltower, palaceGate, stall, pavilion, portal } };
export const STYLES = { dai_phong: DAI_PHONG };

// The building of a plot in a style: a local Build, front door facing +z (TDD §19 `building(style, lot)`).
export function building(style, plot) {
  const m = STYLES[style] && STYLES[style].modules[plot.module];
  if (!m) throw new Error(`no module ${plot.module} in style ${style}`);
  const L = m.build(plot.p);
  if (plot.name) L.meta.name = plot.name;
  if (plot.kind) L.meta.kind = plot.kind;
  return L;
}
export function moduleOf(style, name) { return STYLES[style].modules[name]; }
export { furnish };
