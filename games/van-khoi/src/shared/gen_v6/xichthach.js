// FROZEN copy for genVersion 6 (worlds made by builds 20261212k and later until v7). Do not edit: those worlds regenerate
// their untouched terrain with this code (TDD §7). tests/genversion.test.mjs guards it. Copied verbatim from src/shared before v7.
// Xích Thạch town (M5-B, generator v4): the second nation's style. Cubic houses in earth plaster and limewash that
// step back from storey to storey into flat roof terraces with parapets, red sandstone and carved friezes, turquoise
// glaze on lintels and domes, courtyard houses (sân trong), a walled ring with gatehouses, a paved square with a
// fountain and market stalls, a council hall under a terracotta dome, a windmill, a minaret-like watch tower, an
// oasis pond, terraced fields and a copper mine head. Built once per (seed, town) as one block grid; columns stamp it.
import { hash2 } from '../hash.js?v=20261214a';
import { ID } from '../blocks.js?v=20261214a';
import { Build, AIR, blit, furnish, FACING_K } from './buildings.js?v=20261214a';

export const TOWN = { W: 128, H: 46, G: 4, R: 55 };   // plot, height, ground layer, wall radius
const FH = 5;                                          // storey height including its floor slab

// hemisphere shell of radius r whose flat base sits at y0 (solid for cheapness, hollow is invisible from outside)
function dome(b, cx, y0, cz, r, mat, trim) {
  for (let dy = 0; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d > r + 0.35) continue;
    b.set(cx + dx, y0 + dy, cz + dz, dy === 0 || (dy === Math.floor(r * 0.5) && trim) ? trim || mat : mat);
  }
  b.set(cx, y0 + r + 1, cz, ID.gold_trim); b.set(cx, y0 + r + 2, cz, ID.gold_trim);
}
// a parapet around a rectangle at height y: a low wall with a merlon every second cell
function parapet(b, x0, z0, x1, z1, y, mat = ID.xt_lime) {
  for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) { b.set(x, y, z, mat); if ((x & 1) === 0) b.set(x, y + 1, z, mat); }
  for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) { b.set(x, y, z, mat); if ((z & 1) === 0) b.set(x, y + 1, z, mat); }
}
function palm(b, x, y, z, h) {
  for (let k = 0; k < h; k++) b.set(x, y + k, z, ID.log);
  for (let a = 0; a < 8; a++) {
    const dx = [1, 1, 0, -1, -1, -1, 0, 1][a], dz = [0, 1, 1, 1, 0, -1, -1, -1][a];
    for (let s = 1; s <= 3; s++) b.set(x + dx * s, y + h - (s === 3 ? 1 : 0), z + dz * s, ID.leaves);
    if ((a & 1) === 0) b.set(x + dx, y + h + 1, z + dz, ID.leaves);
  }
  b.set(x, y + h, z, ID.leaves); b.set(x, y + h + 1, z, ID.leaves);
}

// ---- cubic houses ---------------------------------------------------------------------------------------------------
// o: { w, d, floors 1..2, kind: house|shop|workshop, wall, upper, seed, roof: 'flat'|'dome', awning, name }. Local frame: the front
// (door) faces +z; the cell row z = d is the street cell in front of the door (meta.door). y = 0 is the ground layer.
export function xtHouse(o) {
  const { w, d, floors = 1, kind = 'house', seed = 1 } = o, rnd = k => hash2(k, seed, 4141) / 4294967296;
  const wallA = ID[o.wall || 'xt_adobe'], wallB = ID[o.upper || 'xt_lime'];
  const H = floors * FH + 12, L = new Build(w, H, d + 1);
  const x0 = 0, z0 = 0, x1 = w - 1, z1 = d - 1, xd = (x0 + x1 - 1) >> 1, halls = [];
  const ext = f => ({ ax0: x0 + f, ax1: x1 - f, az0: z0 + f, az1: z1 - f });
  for (let f = 0; f < floors; f++) {
    const { ax0, ax1, az0, az1 } = ext(f), Y = f * FH, wall = f ? wallB : wallA;
    if (f) { const p = ext(f - 1); L.box(p.ax0, Y, p.az0, p.ax1, Y, p.az1, ID.xt_paving); parapet(L, p.ax0, p.az0, p.ax1, p.az1, Y + 1); for (let x = p.ax0; x <= p.ax1; x += 3) if (rnd(x) < 0.5) L.set(x, Y + 1, p.az1, ID.pot); }
    L.box(ax0, Y, az0, ax1, Y, az1, ID.planks);
    L.shell(ax0, Y + 1, az0, ax1, Y + FH - 1, az1, wall);
    L.box(ax0 + 1, Y + 1, az0 + 1, ax1 - 1, Y + FH - 1, az1 - 1, AIR);
    L.shell(ax0, Y + 1, az0, ax1, Y + 1, az1, ID.xt_sandstone);                 // base course
    L.shell(ax0, Y + FH - 1, az0, ax1, Y + FH - 1, az1, ID.xt_sandstone);       // cornice
    for (const [cx, cz] of [[ax0, az0], [ax1, az0], [ax0, az1], [ax1, az1]]) L.box(cx, Y + 1, cz, cx, Y + FH - 1, cz, ID.xt_brick);   // quoins
    const win = (x, z) => { L.set(x, Y + 2, z, AIR); L.set(x, Y + 3, z, AIR); L.set(x, Y + 1, z, ID.xt_turquoise); };
    for (let x = ax0 + 2; x < ax1 - 1; x += 3) { if (f || Math.abs(x - xd - 0.5) > 2.6) win(x, az1); win(x, az0); }
    for (let z = az0 + 2; z < az1 - 1; z += 3) { win(ax0, z); win(ax1, z); }
  }
  // front door: 2 wide, 3 high, framed in carved sandstone with a turquoise lintel
  for (let y = 1; y <= 3; y++) { L.set(xd, y, z1, AIR); L.set(xd + 1, y, z1, AIR); L.set(xd - 1, y, z1, ID.xt_carved); L.set(xd + 2, y, z1, ID.xt_carved); }
  L.box(xd - 1, 4, z1, xd + 2, 4, z1, ID.xt_turquoise);
  if (o.awning || kind === 'shop') { L.box(xd - 2, 4, z1 + 1, xd + 3, 4, z1 + 1, ID.xt_awning); L.set(xd - 2, 3, z1 + 1, ID.fence_post); L.set(xd + 3, 3, z1 + 1, ID.fence_post); }
  // roof: a flat terrace with a parapet, a dome on some houses
  const T = floors * FH, e = ext(floors - 1);
  L.box(e.ax0, T, e.az0, e.ax1, T, e.az1, ID.xt_paving);
  parapet(L, e.ax0, e.az0, e.ax1, e.az1, T + 1);
  if (o.roof === 'dome') dome(L, (e.ax0 + e.ax1) >> 1, T + 1, (e.az0 + e.az1) >> 1, Math.min(3, (e.ax1 - e.ax0 - 2) >> 1), ID.xt_terracotta, ID.xt_turquoise);
  else { const px = (e.ax0 + e.ax1) >> 1, pz = (e.az0 + e.az1) >> 1; L.box(px - 1, T + 1, pz - 1, px + 1, T + 1, pz + 1, ID.xt_brick); L.set(px, T + 2, pz, ID.lantern); }
  // inside: floor plan and furniture
  const stairs = floors > 1 && d >= FH + 5 && w >= 9, sx = x0 + 2, zs = z1 - 2;
  for (let f = 0; f < floors; f++) {
    const { ax0, ax1, az0, az1 } = ext(f), Y = f * FH, y = Y + 1, h = FH - 1, keep = new Set();
    const wall = f ? wallB : wallA, pw = (x, z) => L.box(x, y, z, x, y + h - 1, z, wall), opening = (x, z) => { for (let k = 0; k < 3; k++) L.set(x, y + k, z, AIR); };
    if (stairs) {
      if (f < floors - 1) {
        for (let i = 0; i < FH; i++) { L.set(sx, y + i, zs - i, ID.xt_brick_stairs_n); for (let k = 1; k <= 3; k++) if (y + i + k < Y + 2 * FH) L.set(sx, y + i + k, zs - i, AIR); }
        for (let i = 0; i < FH; i++) { keep.add(sx + ',' + (zs - i)); keep.add((sx - 1) + ',' + (zs - i)); }
        keep.add(sx + ',' + (zs + 1)); keep.add((sx + 1) + ',' + (zs + 1));
        for (let i = 1; i < FH; i++) if (L.empty(sx, y, zs - i)) L.set(sx, y, zs - i, ID[i & 1 ? 'crate' : 'barrel']);   // storage under the stairs
      } else for (let i = -1; i <= FH; i++) { keep.add(sx + ',' + (zs - i)); keep.add((sx + 1) + ',' + (zs - i)); keep.add((sx - 1) + ',' + (zs - i)); }
    }
    if (f === 0) { keep.add(xd + ',' + (z1 - 1)); keep.add((xd + 1) + ',' + (z1 - 1)); keep.add(xd + ',' + (z1 - 2)); keep.add((xd + 1) + ',' + (z1 - 2)); }
    const rooms = [];
    if (kind === 'workshop' || (f === 0 && d - 2 < 8)) rooms.push([{ x0: ax0 + 1, z0: az0 + 1, x1: ax1 - 1, z1: az1 - 1 }, f === 0 ? (kind === 'workshop' ? 'workshop' : kind === 'shop' ? 'shop' : 'living') : 'bed']);
    else if (f === 0) {
      const zb = z0 + 1 + Math.floor((d - 2) * 0.45), xa = stairs ? x0 + 3 : x0 + 1;
      for (let x = xa; x <= x1 - 1; x++) pw(x, zb);
      const split = x1 - 1 - xa >= 8, xm = (xa + x1 - 1) >> 1;
      if (split) for (let z = z0 + 1; z < zb; z++) pw(xm, z);
      const backs = split ? [[xa, xm - 1], [xm + 1, x1 - 1]] : [[xa, x1 - 1]];
      for (const [a, c] of backs) { const dx = (a + c) >> 1; opening(dx, zb); keep.add(dx + ',' + (zb - 1)); keep.add(dx + ',' + (zb + 1)); }
      rooms.push([{ x0: x0 + 1, z0: zb + 1, x1: x1 - 1, z1: z1 - 1 }, kind === 'shop' ? 'shop' : 'living']);
      backs.forEach(([a, c], k) => rooms.push([{ x0: a, z0: z0 + 1, x1: c, z1: zb - 1 }, ['kitchen', 'store'][k]]));
    } else rooms.push([{ x0: ax0 + 1, z0: az0 + 1, x1: ax1 - 1, z1: az1 - 1 }, 'bed']);
    for (const [room, role] of rooms) furnish(L, room, role, y, h, keep, k => rnd(k + f * 977 + room.x0 * 31 + room.z0));
  }
  L.meta = { kind, door: [xd, 1, d], halls, buildings: [], name: o.name };
  return L;
}

// ---- courtyard house (sân trong): four bars of rooms round an open court, one entrance corridor -------------------
export function xtCourt(o) {
  const S = o.S || 17, { kind = 'bighouse', seed = 1 } = o, rnd = k => hash2(k, seed, 4242) / 4294967296, c = S >> 1, h = FH - 1;
  const L = new Build(S, FH + 12, S + 1), last = S - 1, wall = ID[o.wall || 'xt_lime'];
  L.box(0, 0, 0, last, 0, last, ID.planks);
  L.shell(0, 1, 0, last, FH - 1, last, wall);
  L.box(1, 1, 1, last - 1, FH - 1, last - 1, AIR);
  L.shell(0, 1, 0, last, 1, last, ID.xt_sandstone); L.shell(0, FH - 1, 0, last, FH - 1, last, ID.xt_sandstone);
  for (const [cx, cz] of [[0, 0], [last, 0], [0, last], [last, last]]) L.box(cx, 1, cz, cx, FH - 1, cz, ID.xt_brick);
  // the court: open to the sky, paved, with a fountain, pots and a small palm
  const ci0 = 5, ci1 = S - 6;                                  // inner ring wall lines (x or z)
  L.box(ci0, 0, ci0, ci1, 0, ci1, ID.xt_paving); L.box(ci0, 1, ci0, ci1, FH + 2, ci1, AIR);
  // inner ring walls with an arched door each; the ring roof
  L.shell(ci0, 1, ci0, ci1, FH - 1, ci1, wall);
  L.box(ci0 + 1, 1, ci0 + 1, ci1 - 1, FH + 2, ci1 - 1, AIR); L.box(ci0 + 1, 0, ci0 + 1, ci1 - 1, 0, ci1 - 1, ID.xt_paving);
  L.shell(ci0, FH - 1, ci0, ci1, FH - 1, ci1, ID.xt_sandstone); L.shell(ci0, 1, ci0, ci1, 1, ci1, ID.xt_sandstone);
  L.set(c, 1, c, ID.xt_fountain); for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) L.set(c + dx, 1, c + dz, ID.xt_jar);
  // exterior windows
  const win = (x, z) => { L.set(x, 2, z, AIR); L.set(x, 3, z, AIR); L.set(x, 1, z, ID.xt_turquoise); };
  for (let x = 2; x < last - 1; x += 3) { if (Math.abs(x - c) > 3) win(x, last); win(x, 0); }
  for (let z = 2; z < last - 1; z += 3) { win(0, z); win(last, z); }
  // entrance corridor, 3 wide, front to court; partition walls beside it
  for (let z = ci1; z <= last; z++) { for (const x of [c - 2, c + 2]) L.box(x, 1, z, x, FH - 1, z, wall); }
  for (let z = ci1; z <= last; z++) for (let x = c - 1; x <= c + 1; x++) for (let y = 1; y <= 3; y++) L.set(x, y, z, AIR);
  for (const x of [c - 1, c, c + 1]) L.set(x, 4, last, ID.xt_turquoise);
  L.set(c - 2, 4, last, ID.xt_carved); L.set(c + 2, 4, last, ID.xt_carved);
  // N bar split in two, doors into the court
  for (let z = 1; z <= ci0 - 1; z++) L.box(c, 1, z, c, FH - 1, z, wall);
  const door = (x, z) => { for (let y = 1; y <= 3; y++) L.set(x, y, z, AIR); L.set(x, 4, z, ID.xt_turquoise); };
  door(7, ci0); door(S - 8, ci0); door(c - 2, ci1 + 2); door(c + 2, ci1 + 2); door(ci0, c); door(ci1, c);
  // the bars W and E sit between the N and S bars: walls closing them at z = ci0, ci1 already stand (inner ring)
  for (const z of [ci0, ci1]) for (const x of [1, 2, 3, 4, S - 5, S - 4, S - 3, S - 2]) L.box(x, 1, z, x, FH - 1, z, wall);
  // rooms
  const rs = [   // [room, role, door cell, the cell just inside the room]
    [{ x0: 1, z0: 1, x1: c - 1, z1: ci0 - 1 }, kind === 'inn' ? 'guest' : 'bed', [7, ci0], [7, ci0 - 1]],
    [{ x0: c + 1, z0: 1, x1: last - 1, z1: ci0 - 1 }, kind === 'inn' ? 'guest' : 'bed', [S - 8, ci0], [S - 8, ci0 - 1]],
    [{ x0: 1, z0: ci1 + 1, x1: c - 3, z1: last - 1 }, kind === 'inn' ? 'common' : 'kitchen', [c - 2, ci1 + 2], [c - 3, ci1 + 2]],
    [{ x0: c + 3, z0: ci1 + 1, x1: last - 1, z1: last - 1 }, kind === 'inn' ? 'kitchen' : 'store', [c + 2, ci1 + 2], [c + 3, ci1 + 2]],
    [{ x0: 1, z0: ci0 + 1, x1: ci0 - 1, z1: ci1 - 1 }, kind === 'inn' ? 'guest' : 'living', [ci0, c], [ci0 - 1, c]],
    [{ x0: ci1 + 1, z0: ci0 + 1, x1: last - 1, z1: ci1 - 1 }, kind === 'inn' ? 'store' : 'study', [ci1, c], [ci1 + 1, c]],
  ];
  for (const [room, role, dr, inn] of rs) furnish(L, room, role, 1, h, new Set([dr.join(','), inn.join(','), (inn[0] + (inn[0] - dr[0])) + ',' + (inn[1] + (inn[1] - dr[1]))]), k => rnd(k + room.x0 * 31 + room.z0));
  // roof ring: terrace over the bars with parapets on both edges
  L.box(0, FH, 0, last, FH, last, ID.xt_paving); L.box(ci0 + 1, FH, ci0 + 1, ci1 - 1, FH, ci1 - 1, 0);
  parapet(L, 0, 0, last, last, FH + 1); parapet(L, ci0, ci0, ci1, ci1, FH + 1, ID.xt_sandstone);
  for (const [x, z] of [[2, 2], [last - 2, 2], [2, last - 2], [last - 2, last - 2]]) dome(L, x, FH + 1, z, 2, ID.xt_terracotta, ID.xt_turquoise);
  // a palm in the court corner
  palm(L, ci0 + 2, 1, ci0 + 2, 4);
  L.box(c - 1, FH + 1, last + 0, c + 1, FH + 1, last, ID.xt_turquoise);
  L.meta = { kind, door: [c, 1, S], halls: [], buildings: [], name: o.name };
  return L;
}

// ---- council hall under a dome (also the library of the scholars) -----------------------------------------------------
export function xtHall(o) {
  const w = 21, d = 13, fh = 9, c = w >> 1, last = d - 1, rnd = k => hash2(k, o.seed || 1, 4343) / 4294967296;
  const L = new Build(w, fh + 18, d + 1);
  L.box(0, 0, 0, w - 1, 0, last, ID.xt_paving);
  L.shell(0, 1, 0, w - 1, fh, last, ID.xt_lime); L.box(1, 1, 1, w - 2, fh, last - 1, AIR);
  L.shell(0, 1, 0, w - 1, 2, last, ID.xt_sandstone); L.shell(0, fh, 0, w - 1, fh, last, ID.xt_carved);
  for (let x = 0; x < w; x += 4) for (const z of [0, last]) L.box(x, 1, z, x, fh, z, ID.xt_pillar);
  for (let z = 0; z < d; z += 4) for (const x of [0, w - 1]) L.box(x, 1, z, x, fh, z, ID.xt_pillar);
  // tall windows with turquoise heads on every wall
  for (let x = 2; x < w - 2; x += 4) for (let y = 4; y <= 7; y++) { if (Math.abs(x - c) > 2) L.set(x, y, last, AIR); L.set(x, y, 0, AIR); }
  for (let x = 2; x < w - 2; x += 4) { if (Math.abs(x - c) > 2) L.set(x, 8, last, ID.xt_turquoise); L.set(x, 8, 0, ID.xt_turquoise); }
  for (let z = 2; z < d - 2; z += 4) for (let y = 4; y <= 7; y++) { L.set(0, y, z, AIR); L.set(w - 1, y, z, AIR); }
  for (let y = 1; y <= 6; y++) for (let x = c - 1; x <= c + 1; x++) L.set(x, y, last, AIR);                       // great door, 3 wide
  for (let x = c - 2; x <= c + 2; x++) L.set(x, 7, last, ID.xt_turquoise);
  // roof: terrace, a drum and a great dome, four small domes
  L.box(0, fh + 1, 0, w - 1, fh + 1, last, ID.xt_paving); parapet(L, 0, 0, w - 1, last, fh + 2);
  dome(L, c, fh + 2, last >> 1, 5, ID.xt_terracotta, ID.xt_turquoise);
  for (const [x, z] of [[2, 2], [w - 3, 2], [2, last - 2], [w - 3, last - 2]]) dome(L, x, fh + 2, z, 2, ID.xt_turquoise, ID.xt_lime);
  // inside: the council dais at the back, shelves of the scholars' library, reading tables, a turquoise carpet
  L.box(c - 4, 1, 1, c + 4, 1, 3, ID.xt_brick_slab);
  L.box(c - 2, 2, 1, c + 2, 2, 1, ID.altar); L.set(c, 3, 1, ID.bell); L.set(c - 2, 3, 1, ID.floor_lamp); L.set(c + 2, 3, 1, ID.floor_lamp);
  for (let x = 2; x <= w - 3; x++) if (Math.abs(x - c) > 5 || x % 2) { L.set(x, 1, 1, L.empty(x, 1, 1) ? ID.bookshelf : L.get(x, 1, 1)); }
  for (let z = 4; z <= last - 2; z++) for (const x of [1, w - 2]) { if (z % 3 === 1) L.set(x, 1, z, ID.floor_lamp); else if (z % 3 === 0) L.set(x, 1, z, ID.bookshelf); }
  for (let z = 4; z <= last - 1; z++) for (let x = c - 1; x <= c + 1; x++) L.set(x, 1, z, ID.rug_turquoise);
  for (const x of [c - 6, c + 6]) for (let z = 5; z <= last - 3; z += 3) { L.set(x, 1, z, ID.table); L.set(x - 1, 1, z, ID.chair_e); L.set(x + 1, 1, z, ID.chair_w); L.set(x, 2, z, ID.teaset); }
  for (let x = c - 7; x <= c + 7; x += 2) L.set(x, fh - 1, last >> 1, ID.hanging_lamp);
  L.meta = { kind: 'hall', door: [c, 1, d], halls: [[1, 1, 1, w - 2, fh - 1, last - 1]], buildings: [], name: o.name };
  return L;
}

// ---- the town -------------------------------------------------------------------------------------------------------
export function xichThachTown(seed, n) {
  const { W, H, G, R } = TOWN, C = W >> 1, b = new Build(W, H, W); b.ground = G;
  const r = k => hash2(k, n * 13 + 5, seed + 4400) / 4294967296;
  const d2 = (x, z) => Math.hypot(x - C, z - C);
  // ground: sand disk, paved axis streets and ring road, a paved square with a carved ring
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
    const dx = x - C, dz = z - C, d = Math.hypot(dx, dz);
    if (d > R - 1) continue;
    let id = (x * 7 + z * 3 + (x >> 2)) % 11 === 0 ? ID.redsand : ID.sand;
    if (Math.abs(dx) <= 2 || Math.abs(dz) <= 2) id = ID.xt_paving;
    if (d > 41.5 && d < 44.5) id = ID.xt_paving;
    if (d < 14.5) id = d > 12.5 && d < 13.6 ? ID.xt_carved : ((x + z) & 1) ? ID.xt_paving : ID.xt_brick;
    b.set(x, G, z, id);
    b.box(x, 1, z, x, G - 1, z, ID.sand);          // a solid floor under the town even where the terrain was cut low
  }
  // wall: a ring, 2 thick, 7 high with merlons, foundations 4 deep, gates on the four axes
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
    const dx = x - C, dz = z - C, d = Math.hypot(dx, dz);
    if (d < R - 2.2 || d > R) continue;
    if (Math.abs(dx) <= 3 || Math.abs(dz) <= 3) continue;
    b.box(x, 0, z, x, G + 6, z, ID.xt_brick);
    b.set(x, G + 6, z, ID.xt_sandstone); if ((x + z) % 2 === 0) b.set(x, G + 7, z, ID.xt_brick);
    if ((x * 3 + z * 5) % 9 === 0) b.set(x, G + 3, z, ID.xt_carved);
  }
  // gatehouses: a solid tower each side of the road, an arch across the passage, a lantern hung in it
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const at = (rad, tan) => [C + ax * rad + az * tan, C + az * rad + ax * tan];   // radial and tangential offsets -> x, z
    for (const s of [-1, 1]) for (let y = 0; y <= G + 13; y++) for (let k = -3; k <= 3; k++) for (let j = -3; j <= 3; j++) {
      const [x, z] = at(R - 1 + k, s * 7 + j);
      b.set(x, y, z, y === G + 13 ? ID.xt_sandstone : (y > G + 1 && (y + k + j) % 6 === 0 ? ID.xt_carved : (Math.abs(k) === 3 && Math.abs(j) === 3) ? ID.xt_sandstone : ID.xt_brick));
    }
    for (const s of [-1, 1]) for (let k = -3; k <= 3; k++) for (let j = -3; j <= 3; j++) if ((Math.abs(k) === 3 || Math.abs(j) === 3) && (k + j) % 2 === 0) { const [x, z] = at(R - 1 + k, s * 7 + j); b.set(x, G + 14, z, ID.xt_brick); }
    for (let t = -3; t <= 3; t++) for (let k = -2; k <= 2; k++) {
      const [x, z] = at(R - 1 + k, t);
      for (let y = 1; y <= G; y++) b.set(x, y, z, ID.sand);
      for (let y = G + 1; y <= G + 5; y++) b.set(x, y, z, Math.abs(t) === 3 ? ID.xt_carved : AIR);
      b.set(x, G + 6, z, Math.abs(t) <= 1 && k === 0 ? ID.xt_turquoise : ID.xt_brick); b.set(x, G + 7, z, ID.xt_brick);
      if ((t + k) % 2 === 0) b.set(x, G + 8, z, ID.xt_brick);
      b.set(x, G, z, ID.xt_paving);
    }
    { const [x, z] = at(R - 1, 0); b.set(x, G + 5, z, ID.lantern); const [px, pz] = at(R + 4, 0); b.set(px, G + 15, pz, 0); const [lx, lz] = at(R - 1, 7); b.set(lx, G + 15, lz, ID.lantern); const [mx, mz] = at(R - 1, -7); b.set(mx, G + 15, mz, ID.lantern); }
  }
  // buildings
  const placed = [];
  const place = (L, dx, dz, face, name) => {
    const k = FACING_K[face], [lx, , lz] = L.meta.door;
    const rx = k === 0 ? lx : k === 1 ? L.d - 1 - lz : k === 2 ? L.w - 1 - lx : lz, rz = k === 0 ? lz : k === 1 ? lx : k === 2 ? L.d - 1 - lz : L.w - 1 - lx;
    const x = C + dx - rx, z = C + dz - rz, w = k & 1 ? L.d : L.w, d = k & 1 ? L.w : L.d, box = [x, z, x + w - 1, z + d - 1];
    for (const p of placed) if (box[0] <= p[2] + 1 && box[2] >= p[0] - 1 && box[1] <= p[3] + 1 && box[3] >= p[1] - 1) throw new Error(`town: ${name} at ${dx},${dz} overlaps ${p[4]}`);
    for (const [px, pz] of [[box[0], box[1]], [box[2], box[1]], [box[0], box[3]], [box[2], box[3]]]) if (d2(px, pz) > R - 3) throw new Error(`town: ${name} at ${dx},${dz} leaves the wall`);
    placed.push([...box, name]); L.meta.name = name;
    blit(b, L, x, G, z, k);
  };
  const house = (dx, dz, face, k, floors = 2, o = {}) => place(xtHouse({ w: 9 + (k & 1), d: floors > 1 ? 10 + (k % 3 === 0 ? 1 : 0) : 8, kind: 'house', wall: k % 2 ? 'xt_adobe' : 'xt_lime', upper: k % 2 ? 'xt_lime' : 'xt_adobe', roof: k % 3 === 0 ? 'dome' : 'flat', seed: seed + k * 17, ...o }), dx, dz, face, 'Nhà');
  // east lane (the street z = 0): north side faces south, south side faces north
  place(xtHouse({ w: 11, d: 10, floors: 2, kind: 'shop', wall: 'xt_lime', upper: 'xt_adobe', seed: seed + 1, awning: true }), 22, -3, 's', 'Tiệm Tạp Hoá');
  house(34, -3, 's', 2); house(45, -3, 's', 3);
  place(xtCourt({ S: 17, kind: 'inn', seed: seed + 2, wall: 'xt_adobe' }), 26, 3, 'n', 'Quán Trọ Ốc Đảo');
  house(44, 3, 'n', 4);
  // west lane
  place(xtHouse({ w: 11, d: 9, floors: 1, kind: 'workshop', wall: 'xt_adobe', seed: seed + 3 }), -22, -3, 's', 'Lò Rèn Đồng');
  house(-34, -3, 's', 5); house(-45, -3, 's', 6);
  place(xtHouse({ w: 11, d: 9, floors: 1, kind: 'workshop', wall: 'xt_lime', seed: seed + 4, roof: 'dome' }), -22, 3, 'n', 'Lò Gốm Xích Thạch');
  house(-34, 3, 'n', 7); house(-45, 3, 'n', 8);
  // north and south lanes
  place(xtHall({ seed: seed + 5 }), 0, -15, 's', 'Sảnh Hội Đồng');
  house(3, -36, 'w', 9); house(-3, -36, 'e', 10);
  place(xtHouse({ w: 11, d: 10, floors: 2, kind: 'shop', wall: 'xt_adobe', upper: 'xt_lime', seed: seed + 6, awning: true }), -3, 24 + 5, 'e', 'Tiệm Thảm Dệt');   // a weaver's shop, west side of the south lane
  house(3, 24, 'w', 11); house(3, 36, 'w', 12); house(-3, 40, 'e', 13);
  // square: fountain, palms, four market stalls, lanterns
  b.box(C - 1, G, C - 1, C + 1, G, C + 1, ID.xt_turquoise); b.set(C, G, C, ID.water); b.set(C, G + 1, C, ID.xt_fountain);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = C + sx * 7, z = C + sz * 7;
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(x + px * 2, G + 1, z + pz * 2, x + px * 2, G + 3, z + pz * 2, ID.fence_post);
    b.box(x - 2, G + 4, z - 2, x + 2, G + 4, z + 2, ID.xt_awning);
    b.set(x, G + 1, z, ID.counter); b.set(x + 1, G + 1, z, ID.counter); b.set(x - 1, G + 1, z, ID.goods_shelf); b.set(x, G + 2, z, ID.xt_jar); b.set(x - 2 * sx, G + 1, z, ID.crate);
    palm(b, C + sx * 10, G + 1, C + sz * 10 + sz * 2, 5 + ((sx + sz) & 1));
  }
  for (const [lx, lz] of [[-5, -5], [5, -5], [-5, 5], [5, 5], [0, -9], [0, 9], [-9, 0], [9, 0]]) { b.box(C + lx, G + 1, C + lz, C + lx, G + 2, C + lz, ID.fence_post); b.set(C + lx, G + 3, C + lz, ID.lantern); }
  // lanterns along the streets
  for (const s of [-1, 1]) for (let t = 18; t < R - 6; t += 8) { for (const [x, z] of [[C + s * t, C + 3], [C + s * t, C - 3], [C + 3, C + s * t], [C - 3, C + s * t]]) if (b.get(x, G + 1, z) === 0 && b.get(x, G, z) === ID.sand) { b.box(x, G + 1, z, x, G + 2, z, ID.fence_post); b.set(x, G + 3, z, ID.lantern); } }
  // terraced fields, north-east: rows of farmland with irrigation channels
  const f0 = [C + 14, C - 36, C + 38, C - 17];
  for (let z = f0[1]; z <= f0[3]; z++) for (let x = f0[0]; x <= f0[2]; x++) {
    if (d2(x, z) > R - 6) continue;
    const row = z - f0[1], col = x - f0[0];
    if (b.get(x, G, z) !== ID.sand && b.get(x, G, z) !== ID.redsand) continue;
    if (col % 10 === 0 || row % 9 === 0) { b.set(x, G, z, ID.path); continue; }
    if (row % 9 === 4) { b.set(x, G, z, ID.water); continue; }
    b.set(x, G, z, ID.farmland); b.set(x, G + 1, z, ID['rice_' + ((((col / 10) | 0) + ((row / 9) | 0) + (hash2(col >> 2, row >> 2, seed) & 1)) % 4)]);
  }
  // oasis pond, south-east, with palms and a jetty
  const pc = [C + 31, C + 34], pw = 7, ph = 5;
  for (let z = -ph - 2; z <= ph + 2; z++) for (let x = -pw - 2; x <= pw + 2; x++) {
    const e = (x / (pw + 0.5)) ** 2 + (z / (ph + 0.5)) ** 2, px = pc[0] + x, pz = pc[1] + z;
    if (d2(px, pz) > R - 5) continue;
    if (e <= 1) { b.set(px, G, pz, ID.water); b.set(px, G - 1, pz, ID.water); b.set(px, G - 2, pz, ID.clay); }
    else if (e <= 1.5) { b.set(px, G, pz, ID.grass); if (r(px * 7 + pz) < 0.3) b.set(px, G + 1, pz, ID.tallgrass); }
  }
  for (let x = -pw - 1; x <= -pw + 5; x++) { b.set(pc[0] + x, G, pc[1], ID.planks); if (x % 2 === 0) b.set(pc[0] + x, G + 1, pc[1] + 1, ID.fence_post); }
  for (const [dx, dz] of [[-pw - 2, -ph - 1], [pw + 1, -ph], [pw, ph + 1], [-pw - 2, ph]]) palm(b, pc[0] + dx, G + 1, pc[1] + dz, 5 + (hash2(dx, dz, seed) & 1));
  // copper mine head, north-west: a timber frame over a shaft, an ore heap and crates
  const mc = [C - 38, C - 24];
  b.box(mc[0] - 5, G, mc[1] - 4, mc[0] + 5, G, mc[1] + 4, ID.gravel); b.box(mc[0] - 1, G - 4, mc[1] - 1, mc[0] + 1, G - 1, mc[1] + 1, AIR);
  for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) b.box(mc[0] + dx, G + 1, mc[1] + dz, mc[0] + dx, G + 5, mc[1] + dz, ID.log);
  b.box(mc[0] - 2, G + 6, mc[1] - 2, mc[0] + 2, G + 6, mc[1] + 2, ID.planks); b.box(mc[0] - 1, G + 7, mc[1] - 1, mc[0] + 1, G + 7, mc[1] + 1, ID.xt_terracotta_slab);
  b.set(mc[0], G + 5, mc[1], ID.lantern);
  for (let k = 0; k < 14; k++) b.set(mc[0] + 4 + (k % 3), G + 1 + (k > 8 ? 1 : 0), mc[1] - 3 + (k % 5), k % 2 ? ID.ore_copper : ID.cobble);
  for (const [dx, dz] of [[-4, 3], [-3, 3], [4, 3]]) { b.set(mc[0] + dx, G + 1, mc[1] + dz, ID.crate); }
  // watch tower (minaret): a slim sandstone shaft with a balcony ring and a turquoise dome
  const tc = [C - 28, C - 32];
  placed.push([tc[0] - 4, tc[1] - 4, tc[0] + 4, tc[1] + 4, 'tower']);
  b.box(tc[0] - 3, G, tc[1] - 3, tc[0] + 3, G + 2, tc[1] + 3, ID.xt_sandstone);
  for (let y = G + 3; y <= G + 24; y++) for (let k = -2; k <= 2; k++) for (let j = -2; j <= 2; j++) b.set(tc[0] + k, y, tc[1] + j, (y - G) % 6 === 0 ? ID.xt_carved : (Math.abs(k) === 2 && Math.abs(j) === 2 ? ID.xt_brick : ((y - G) % 6 === 3 && (Math.abs(k) < 1 || Math.abs(j) < 1) && (k === 0 || j === 0) && (Math.abs(k) === 2 || Math.abs(j) === 2) ? ID.xt_turquoise : ID.xt_lime)));
  for (let k = -3; k <= 3; k++) for (let j = -3; j <= 3; j++) if (Math.abs(k) === 3 || Math.abs(j) === 3) { b.set(tc[0] + k, G + 19, tc[1] + j, ID.xt_brick_slab); if ((k + j) % 2 === 0) b.set(tc[0] + k, G + 20, tc[1] + j, ID.xt_brick); }
  dome(b, tc[0], G + 25, tc[1], 3, ID.xt_turquoise, ID.xt_lime);
  // windmill (cối gió), far north-east: a tapering limewashed tower, a terracotta cap and four sails
  const wc = [C + 30, C - 43];
  placed.push([wc[0] - 5, wc[1] - 5, wc[0] + 5, wc[1] + 5, 'windmill']);
  for (let y = G; y <= G + 13; y++) { const hw = y > G + 8 ? 2 : 3; for (let k = -hw; k <= hw; k++) for (let j = -hw; j <= hw; j++) b.set(wc[0] + k, y, wc[1] + j, y === G ? ID.xt_sandstone : (Math.abs(k) === hw && Math.abs(j) === hw ? ID.xt_brick : ID.xt_lime)); }
  dome(b, wc[0], G + 14, wc[1], 3, ID.xt_terracotta, ID.xt_terracotta);
  { const hy = G + 10, hz = wc[1] + 3; b.set(wc[0], hy, hz, ID.log);
    for (let k = 1; k <= 6; k++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(wc[0] + dx * k, hy + dy * k, hz + 1, k < 2 ? ID.log : ID.planks);
    for (let k = 2; k <= 6; k++) for (const [dx, dy, ox, oy] of [[1, 0, 0, 1], [-1, 0, 0, -1], [0, 1, -1, 0], [0, -1, 1, 0]]) b.set(wc[0] + dx * k + ox, hy + dy * k + oy, hz + 1, ID.sail); }
  // builders' yard, south-west: stacked bricks, a scaffold, crates and a mixing trough
  const yc = [C - 30, C + 30];
  placed.push([yc[0] - 6, yc[1] - 6, yc[0] + 6, yc[1] + 6, 'yard']);
  b.box(yc[0] - 5, G, yc[1] - 5, yc[0] + 5, G, yc[1] + 5, ID.gravel);
  for (let i = 0; i < 12; i++) b.set(yc[0] - 4 + (i % 4), G + 1 + (i >> 2), yc[1] - 4, ID.xt_brick);
  for (const x of [yc[0] + 1, yc[0] + 4]) for (let y = 1; y <= 7; y++) { b.set(x, G + y, yc[1] + 3, ID.fence_post); b.set(x, G + y, yc[1] + 1, ID.fence_post); } for (const y of [3, 6]) b.box(yc[0] + 1, G + y, yc[1] + 1, yc[0] + 4, G + y, yc[1] + 3, ID.planks);
  for (const [dx, dz] of [[-4, 0], [-3, 0], [-4, 1], [-2, 3]]) b.set(yc[0] + dx, G + 1, yc[1] + dz, ID.crate);
  b.box(yc[0] - 1, G, yc[1] - 1, yc[0] + 0, G, yc[1] - 1, ID.xt_terracotta); b.set(yc[0] - 1, G + 1, yc[1] - 1, ID.clay);
  // flower pots and a few palms along the ring road and by the gates
  for (let a = 0; a < 40; a++) {
    const t = a * Math.PI / 20 + r(a) * 0.1, d = 46.5 + r(a + 99) * 2, x = C + Math.round(Math.cos(t) * d), z = C + Math.round(Math.sin(t) * d);
    if (Math.abs(x - C) <= 4 || Math.abs(z - C) <= 4 || b.get(x, G, z) !== ID.sand && b.get(x, G, z) !== ID.redsand) continue;
    if (b.get(x, G + 1, z) === 0 && a % 4 === 0) palm(b, x, G + 1, z, 5); else if (b.get(x, G + 1, z) === 0 && a % 4 === 1) { b.set(x, G + 1, z, ID.xt_jar); }
  }
  // flat and dry: scatter of dry bushes between buildings
  for (let k = 0; k < 160; k++) {
    const x = 3 + Math.floor(r(k * 3) * (W - 6)), z = 3 + Math.floor(r(k * 3 + 1) * (W - 6));
    if (d2(x, z) > R - 6 || Math.abs(x - C) < 4 || Math.abs(z - C) < 4 || d2(x, z) < 16 || (b.get(x, G, z) !== ID.sand && b.get(x, G, z) !== ID.redsand) || b.get(x, G + 1, z) !== 0) continue;
    let clear = true; for (let dz = -1; dz <= 1 && clear; dz++) for (let dx = -1; dx <= 1 && clear; dx++) for (let y = G + 1; y < G + 4; y++) if (b.get(x + dx, y, z + dz) !== 0) clear = false;
    if (clear) b.set(x, G + 1, z, k % 5 === 0 ? ID.xt_jar : ID.drybush);
  }
  // places NPCs use (town-local coordinates, standing level = G + 1)
  b.meta.places = {
    plaza: [C, G + 1, C + 5], fields: [(f0[0] + f0[2]) >> 1, G + 1, (f0[1] + f0[3]) >> 1], pond: [pc[0] - pw - 2, G + 1, pc[1]], quarry: [mc[0] + 3, G + 1, mc[1] + 5], yard: [yc[0] - 2, G + 1, yc[1] + 6],
    gate: [C, G + 1, C + R - 6], gates: [[C, G + 1, C - R + 6], [C, G + 1, C + R - 6], [C + R - 6, G + 1, C], [C - R + 6, G + 1, C]],
  };
  return b;
}
