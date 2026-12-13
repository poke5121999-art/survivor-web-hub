// FROZEN copy for genVersion 6 (worlds made by builds 20261212k and later until v7). Do not edit: those worlds regenerate
// their untouched terrain with this code (TDD §7). tests/genversion.test.mjs guards it. Copied verbatim from src/shared before v7.
// Ruins and boss arenas of generator v6 (CONTENT §13): Tháp Canh Đổ (ruin_watchtower), Xưởng Cũ (old_factory), the
// arena of Mộc Quỷ in Đền Bậc Thang (stepped_shrine) and the arena of Giun Khoan in Mỏ Bỏ Hoang (old_mine). Each is a
// Build placed by structures.js like the clock tower; `meta.anchor` is the local cell that sits on the zone centre,
// `meta.lair` the local stand cell of the boss altar, `meta.loot` the chest table, `meta.mobs` spawn tags.
import { hash2 } from '../hash.js?v=20261213c';
import { ID } from '../blocks.js?v=20261213c';
import { Build, AIR, blit } from './buildings.js?v=20261213c';

const rh = (seed, a, b, c = 0) => hash2(a * 73 + c * 977, b, seed) / 4294967296;
const MIRROR_X = new Map(); for (const k in ID) { const m = k.match(/^(.*_stairs_)([ew])$/); if (m) MIRROR_X.set(ID[k], ID[m[1] + (m[2] === 'e' ? 'w' : 'e')]); }

// ---- Tháp Canh Đổ: a square stone watch tower, its top half broken away on one side, a stair winding up the inside
// walls to a top floor (a chest and a view), a second chest on the ground floor, rubble and fallen blocks round it
export function ruinWatchtower(seed, n) {
  const W = 17, G = 4, H = G + 30, b = new Build(W, H, W); b.ground = G;
  const s = seed + 811 * (n + 1), r = (a, c, k = 0) => rh(s, a, c, k), C = 8, x0 = 4, x1 = 12, top = G + 26, fall = (n & 1) ? 1 : -1;
  // rubble foundation, slightly wider than the tower, sunk into the ground
  for (let z = x0 - 1; z <= x1 + 1; z++) for (let x = x0 - 1; x <= x1 + 1; x++) for (let y = 0; y <= G; y++) b.set(x, y, z, y === G ? ID.cobble : ID.stone);
  for (let y = G + 1; y <= top; y++) for (let z = x0; z <= x1; z++) for (let x = x0; x <= x1; x++) {
    const edge = x === x0 || x === x1 || z === x0 || z === x1; if (!edge) { b.set(x, y, z, AIR); continue; }
    const corner = (x === x0 || x === x1) && (z === x0 || z === x1);
    // the break: above G+11 the wall crumbles, most on the falling side, the jagged edge rising across the tower
    const side = fall * (x - C) + (z - C) * 0.6, lim = G + 13 + (side + 6) * 1.6 + r(x, z) * 4;
    if (y > lim && !(corner && y < lim + 4)) continue;
    let id = corner ? ID.stone_brick : r(x * 3 + y, z) < 0.28 ? ID.mossy : ID.ancient_brick;
    if ((y - G) % 7 === 0) id = ID.stone_brick;
    if (!corner && (y - G) % 7 === 4 && (x === C || z === C)) id = AIR;   // arrow slits
    b.set(x, y, z, id);
  }
  for (let y = G + 1; y <= G + 3; y++) for (const x of [C, C - 1]) b.set(x, y, x1, AIR);   // the door, south side
  b.set(C, G + 4, x1, ID.stone_brick_slab); b.set(C - 1, G + 4, x1, ID.stone_brick_slab);
  // stair round the inside of the walls, one step per cell, 18 steps to the top floor
  const ring = []; for (let z = x1 - 1; z >= x0 + 1; z--) ring.push([x0 + 1, z, 'n']); for (let x = x0 + 2; x <= x1 - 1; x++) ring.push([x, x0 + 1, 'e']); for (let z = x0 + 2; z <= x1 - 1; z++) ring.push([x1 - 1, z, 's']); for (let x = x1 - 2; x >= x0 + 2; x--) ring.push([x, x1 - 1, 'w']);
  const floors = [G + 9, G + 18];
  for (const fy of floors) for (let z = x0 + 2; z <= x1 - 2; z++) for (let x = x0 + 2; x <= x1 - 2; x++) if (fy === G + 9 ? r(x, z, 5) > 0.3 : r(x, z, 6) > 0.18) b.set(x, fy, z, ID.planks);
  for (let i = 0; i < 18; i++) { const [x, z, d] = ring[i % ring.length], y = G + 1 + i; b.set(x, y, z, ID['stone_brick_stairs_' + d]); for (let k = 1; k <= 3; k++) b.set(x, y + k, z, AIR); for (let yy = G + 1; yy < y; yy++) if (i < 12) b.set(x, yy, z, ID.stone_brick); }
  b.set(x0 + 2, G + 18, x0 + 3, ID.planks); b.set(x0 + 2, G + 19, x0 + 3, ID.chest); b.set(x1 - 2, G + 1, x0 + 2, ID.chest); b.set(x0 + 3, G + 18, x1 - 2, ID.planks); b.set(x0 + 2, G + 9, x0 + 2, ID.planks);
  b.set(x0 + 3, G + 19, x1 - 2, ID.barrel); b.set(x0 + 2, G + 10, x0 + 2, ID.crate); b.set(x1 - 2, G + 2, x0 + 2, ID.torch);
  b.set(x1 - 3, G + 1, x1 - 2, ID.barrel); b.set(x1 - 2, G + 1, x1 - 3, ID.crate);
  // fallen blocks on the falling side and rubble round the foot
  for (let k = 0; k < 70; k++) {
    const a = r(k, 1, 9) * 6.283, d = 5 + r(k, 2, 9) * 3.5 + (Math.cos(a) * fall > 0.3 ? r(k, 3, 9) * 3 : 0), x = Math.round(C + Math.cos(a) * d), z = Math.round(C + Math.sin(a) * d);
    if (x < 0 || z < 0 || x >= W || z >= W) continue;
    let y = G + 1; while (y < G + 4 && b.get(x, y, z) && b.get(x, y, z) !== AIR) y++;
    b.set(x, G, z, ID.cobble); b.set(x, y, z, [ID.ancient_brick, ID.mossy, ID.cobble, ID.stone_brick_slab, ID.gravel][k % 5]);
    if (k % 7 === 0 && y + 1 < H) b.set(x, y + 1, z, ID.mossy);
  }
  b.meta = { buildings: [], anchor: [C, C], loot: 'ruin_watchtower', name: 'Tháp Canh Đổ', chests: 2, top: [C, G + 19, C] };
  return b;
}

// ---- Xưởng Cũ: a brick mill by the river, its roof fallen in at one end, an undershot water wheel turning in a
// millrace, the line shaft running into the hall over old machines, a chimney, a yard of crates and ore. Local x = 0
// is the river side; `mirror` puts the river on the other side.
export function oldFactory(seed, mirror) {
  const W = 46, G = 4, H = G + 26, D = 52, b = new Build(W, H, D); b.ground = G;
  const r = (a, c, k = 0) => rh(seed + 4407, a, c, k);
  const set = (x, y, z, id) => { if (mirror) { x = W - 1 - x; id = MIRROR_X.get(id) || id; } b.set(x, y, z, id); };
  const box = (x0, y0, z0, x1, y1, z1, id) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, y, z, id); };
  // yard and foundation
  box(6, 0, 2, W - 2, G - 1, D - 3, ID.stone); box(6, G, 2, W - 2, G, D - 3, ID.gravel);
  for (let k = 0; k < 160; k++) { const x = 7 + Math.floor(r(k, 1) * (W - 9)), z = 3 + Math.floor(r(k, 2) * (D - 6)); set(x, G, z, [ID.cobble, ID.path, ID.dirt, ID.gravel][k & 3]); }
  // the millrace: a stone channel along the river side with water two deep
  box(1, G - 3, 2, 7, G, D - 3, ID.stone_brick); box(2, G - 2, 2, 6, G, D - 3, ID.water); box(2, G - 3, 2, 6, G - 3, D - 3, ID.clay);
  box(1, G + 1, 2, 1, G + 1, D - 3, ID.stone_brick_slab); box(7, G + 1, 2, 7, G + 1, D - 3, ID.stone_brick_slab);
  // the hall: brick to the sill, timber above, big windows; the east end of the roof has fallen in
  const hx0 = 10, hx1 = 37, hz0 = 8, hz1 = 41, top = G + 11;
  for (let y = G + 1; y <= top; y++) for (let z = hz0; z <= hz1; z++) for (let x = hx0; x <= hx1; x++) {
    const edge = x === hx0 || x === hx1 || z === hz0 || z === hz1; if (!edge) { set(x, y, z, AIR); continue; }
    const corner = (x === hx0 || x === hx1) && (z === hz0 || z === hz1), pier = corner || (x - hx0) % 6 === 0 && (z === hz0 || z === hz1) || (z - hz0) % 6 === 0 && (x === hx0 || x === hx1);
    const broken = x > hx1 - 9 && z < hz0 + 12 && y > G + 3 + (hx1 - x) * 0.4 + r(x, z, y) * 3;
    if (broken && !corner) continue;
    let id = pier ? ID.stone_brick : y <= G + 3 ? ID.ancient_brick : y === top ? ID.black_lacquer : ID.planks;
    if (!pier && y >= G + 5 && y <= G + 8 && ((x - hx0) % 3 === 1 || (z - hz0) % 3 === 1)) id = r(x, y, z) < 0.25 ? ID.glass : AIR;
    if (!pier && r(x * 5, y, z) < 0.12 && id === ID.ancient_brick) id = ID.mossy;
    set(x, y, z, id);
  }
  box(hx0 + 1, G, hz0 + 1, hx1 - 1, G, hz1 - 1, ID.planks);
  for (let z = hz0 + 1; z <= hz1 - 1; z++) for (let x = hx0 + 1; x <= hx1 - 1; x++) if (r(x, z, 11) < 0.1) set(x, G, z, ID.cobble);
  for (let y = G + 1; y <= G + 4; y++) for (let z = 22; z <= 25; z++) set(hx1, y, z, AIR);   // the cart door, yard side
  for (let y = G + 1; y <= G + 3; y++) set(hx0, y, 30, AIR);
  // roof: a hipped tile roof with holes, gone at the fallen end
  for (let k = 0; k < 9; k++) {
    const ax = hx0 - 1 + k, bx = hx1 + 1 - k, az = hz0 - 1 + k, bz = hz1 + 1 - k, y = top + 1 + k; if (ax >= bx || az >= bz) break;
    for (let z = az; z <= bz; z++) for (let x = ax; x <= bx; x++) {
      const ring = x === ax || x === bx || z === az || z === bz; if (!ring && k < 8) continue;
      if (x > hx1 - 10 && z < hz0 + 13) continue; if (r(x, z, 20 + k) < 0.1) continue;
      const d = x === ax ? 'e' : x === bx ? 'w' : z === az ? 's' : 'n';
      set(x, y, z, (x === ax || x === bx) && (z === az || z === bz) ? ID.roof_tile : ID['roof_tile_stairs_' + d]);
    }
  }
  for (let x = hx0; x <= hx1; x += 3) if (!(x > hx1 - 10)) set(x, top + 1, (hz0 + hz1) >> 1, ID.log);   // roof beams showing through
  // fallen roof and wall rubble at the broken end
  for (let k = 0; k < 90; k++) { const x = hx1 - 10 + Math.floor(r(k, 31) * 14), z = hz0 - 3 + Math.floor(r(k, 32) * 16), y = G + 1 + (r(k, 33) < 0.3 ? 1 : 0); if (x >= W - 1 || z < 1) continue; set(x, y, z, [ID.roof_tile, ID.planks, ID.ancient_brick, ID.roof_tile_slab, ID.cobble][k % 5]); }
  // the water wheel: a planks rim, log spokes, an axle through the wall to the line shaft
  const wz = 24, wy = G + 2, R0 = 5;
  for (let v = -R0; v <= R0; v++) for (let u = -R0; u <= R0; u++) {
    const d = Math.hypot(u, v); let id = 0;
    if (d > R0 - 0.8 && d <= R0 + 0.3) id = ID.planks; else if (d < R0 - 0.8 && (u === 0 || v === 0 || Math.abs(Math.abs(u) - Math.abs(v)) < 0.5)) id = ID.log;
    if (id && wy + v >= 1) { set(3, wy + v, wz + u, id); set(5, wy + v, wz + u, id); }
    if (d > R0 - 0.8 && d <= R0 + 0.3 && (u + v) % 2 === 0 && wy + v >= 1) set(4, wy + v, wz + u, ID.planks);   // paddles
  }
  for (let x = 2; x <= hx0; x++) set(x, wy, wz, ID.log);
  box(8, G + 1, wz - 1, 9, wy + 1, wz - 1, ID.stone_brick); box(8, G + 1, wz + 1, 9, wy + 1, wz + 1, ID.stone_brick);   // axle bearing piers
  // inside: the line shaft on posts, belt wheels, the machines it drove, work benches, crates
  const sy = G + 7;
  for (let x = hx0 + 1; x <= hx1 - 4; x++) set(x, sy, wz, ID.shaft_x);
  for (let x = hx0 + 3; x <= hx1 - 4; x += 6) { box(x, G + 1, wz + 1, x, sy, wz + 1, ID.log); set(x, sy + 1, wz, ID.planks); set(x, sy - 1, wz - 1, ID.hanging_lamp); }
  for (const [x, id] of [[hx0 + 5, 'crusher_s'], [hx0 + 11, 'press_s'], [hx0 + 17, 'mixer_s'], [hx0 + 23, 'crusher_s']]) {
    set(x, G + 1, wz + 3, ID[id]); set(x, G + 2, wz + 2, ID.cog_large_x); for (let y = G + 3; y < sy; y++) set(x, y, wz + 2, ID.shaft_y);
    set(x + 1, G + 1, wz + 3, ID.crate); set(x - 1, G + 1, wz + 4, ID.barrel);
  }
  for (let x = hx0 + 3; x <= hx1 - 6; x += 2) set(x, G + 1, hz0 + 2, ID[['crafting_table', 'anvil', 'tool_wall', 'furnace'][x % 4]]);
  for (let z = hz0 + 5; z <= hz1 - 3; z += 2) set(hx0 + 1, G + 1, z, ID[['goods_shelf', 'barrel', 'crate', 'tool_wall'][z % 4]]);
  for (let x = hx0 + 4; x <= hx1 - 8; x += 3) { set(x, G + 1, hz1 - 2, ID.crate); if (r(x, 1, 40) < 0.5) set(x, G + 2, hz1 - 2, ID.crate); set(x + 1, G + 1, hz1 - 2, ID.barrel); }
  set(hx0 + 2, G + 1, hz1 - 2, ID.chest); set(hx0 + 3, G + 1, hz1 - 3, ID.floor_lamp);
  // chimney by the furnace end, the boiler house beside it
  box(hx1 - 3, G + 1, hz1 + 1, hx1 + 1, G + 4, hz1 + 5, ID.ancient_brick); box(hx1 - 2, G + 1, hz1 + 2, hx1, G + 3, hz1 + 4, AIR); set(hx1 - 1, G + 1, hz1 + 3, ID.boiler); set(hx1 - 2, G + 1, hz1 + 2, ID.chest);
  for (let y = G + 1; y <= G + 24; y++) for (let z = hz1 + 6; z <= hz1 + 8; z++) for (let x = hx1 - 2; x <= hx1; x++) { if (x === hx1 - 1 && z === hz1 + 7 && y > G + 2) { set(x, y, z, AIR); continue; } if (y > G + 20 && r(x, z, y) < 0.25) continue; set(x, y, z, (y - G) % 6 === 0 ? ID.stone_brick : ID.ancient_brick); }
  // yard: a rail spur with a cart, an ore heap, stacked crates
  for (let z = 4; z <= D - 6; z++) set(hx1 + 3, G + 1, z, ID.rail_z);
  set(hx1 + 3, G + 1, 12, ID.mine_cart); set(hx1 + 3, G + 2, 12, ID.ore_copper);
  for (let k = 0; k < 18; k++) set(hx1 + 5 + (k % 3), G + 1 + (k > 11 ? 1 : 0), 30 + ((k / 3) | 0) % 4, [ID.ore_copper, ID.cobble, ID.ore_iron, ID.gravel][k % 4]);
  for (let k = 0; k < 10; k++) set(hx1 + 5 + (k % 2), G + 1 + ((k / 4) | 0), 40 + ((k >> 1) % 2), ID.crate);
  b.meta = { buildings: [], anchor: [W >> 1, D >> 1], loot: 'old_factory', name: 'Xưởng Cũ', chests: 3, mobs: [{ mob: 'mob_rustbot', at: [(hx0 + hx1) >> 1, G + 1, (hz0 + hz1) >> 1], r: 22, max: 4 }] };
  if (mirror) b.meta.mobs[0].at[0] = W - 1 - b.meta.mobs[0].at[0];
  return b;
}

// ---- Đền Bậc Thang: a sunken shrine; square terraces step down 11 blocks to a round stone floor where Mộc Quỷ is
// called (the altar), four stairways from gates on the rim, stone lanterns on every terrace, roots of the old tree
// spilling over the steps, a small shrine hall on the rim, bamboo round it.
export const SHRINE = { W: 65, G: 12, F: 1, RA: 14 };
export function steppedShrine(seed) {
  const { W, G, F, RA } = SHRINE, H = G + 16, b = new Build(W, H, W), C = W >> 1, r = (a, c, k = 0) => rh(seed + 5309, a, c, k); b.ground = G;
  const terr = [[16, 18, F + 2], [19, 21, F + 5], [22, 24, F + 8], [25, 31, G]];   // [from, to (Chebyshev radius), top y]
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
    const dx = x - C, dz = z - C, rr = Math.max(Math.abs(dx), Math.abs(dz)), d = Math.hypot(dx, dz);
    if (rr > 31) continue;
    if (rr <= 15) {   // the arena floor and the ring round it
      const top = F; b.set(x, top - 1, z, ID.stone); b.set(x, top, z, d < 3.2 ? ID.black_lacquer : d > RA + 0.4 ? ID.ancient_brick : ((dx + dz) & 1) || r(x, z) < 0.15 ? ID.mossy : ID.stone_brick);
      for (let y = top + 1; y <= G + 3; y++) b.set(x, y, z, AIR);
      continue;
    }
    const t = terr.find(q => rr >= q[0] && rr <= q[1]), top = t[2];
    for (let y = 0; y <= top; y++) b.set(x, y, z, y === top ? (r(x, z, 1) < 0.2 ? ID.mossy : ID.stone_brick) : rr === t[0] && y > top - 3 ? (r(x, y, z) < 0.3 ? ID.mossy : ID.ancient_brick) : ID.stone);
    for (let y = top + 1; y <= G + 3; y++) b.set(x, y, z, AIR);
    if (rr === 31 && t === terr[3]) { b.set(x, G + 1, z, (x + z) % 2 ? ID.stone_brick_slab : ID.stone_brick); }   // balustrade
  }
  // stairways on the four axes: from the rim down to the floor, 11 steps
  for (const [ax, az, d] of [[0, 1, 's'], [0, -1, 'n'], [1, 0, 'e'], [-1, 0, 'w']]) for (let o = -2; o <= 2; o++) for (let rr = 15; rr <= 31; rr++) {
    const x = C + ax * rr + az * o, z = C + az * rr + ax * o, y = F + (rr - 15);
    if (rr >= 16 && rr <= 26) { for (let yy = F; yy < y; yy++) b.set(x, yy, z, ID.stone_brick); b.set(x, y, z, Math.abs(o) === 2 ? ID.stone_brick : ID['stone_brick_stairs_' + d]); for (let yy = y + 1; yy <= G + 3; yy++) b.set(x, yy, z, AIR); if (Math.abs(o) === 2) b.set(x, y + 1, z, rr % 3 === 0 ? ID.stone_brick_slab : AIR); }
    else if (rr > 26) { b.set(x, G, z, ID.stone_brick); for (let yy = G + 1; yy <= G + 3; yy++) b.set(x, yy, z, AIR); }
  }
  // gates (tam quan) at the head of each stair
  for (const [ax, az] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const at = (rad, tan) => [C + ax * rad + az * tan, C + az * rad + ax * tan];
    for (const s of [-3, 3]) { const [x, z] = at(29, s); for (let y = G + 1; y <= G + 6; y++) b.set(x, y, z, ID.lacquer_red); b.set(x, G + 7, z, ID.roof_tile); const [lx, lz] = at(30, s); b.set(lx, G + 5, lz, ID.lantern); }
    for (let tn = -4; tn <= 4; tn++) for (let k = -1; k <= 1; k++) { const [x, z] = at(29 + k, tn); b.set(x, G + 7, z, k ? ID.roof_tile_slab : ID.roof_tile); if (!k && Math.abs(tn) <= 2) b.set(x, G + 6, z, ID.black_lacquer); }
    { const [x, z] = at(29, 0); b.set(x, G + 6, z, ID.gold_trim); b.set(x, G + 8, z, ID.roof_tile_slab); }
  }
  // stone lanterns on the terraces (between the stairs) and pillars with lanterns round the floor
  for (const [, , top] of terr.slice(0, 3)) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const k of [0, 1]) {
    const rr = terr.find(q => q[2] === top)[0] + 1, x = C + sx * (k ? rr : 9), z = C + sz * (k ? 9 : rr);
    b.set(x, top + 1, z, ID.stone_brick); b.set(x, top + 2, z, ID.stone_brick_slab); b.set(x, top + 3, z, ID.lantern);
  }
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const x = C + Math.round(sx * (RA - 3.2)), z = C + Math.round(sz * (RA - 3.2)); for (let y = F + 1; y <= F + 4; y++) b.set(x, y, z, ID.lacquer_post); b.set(x, F + 5, z, ID.lantern); }
  for (const [ox, oz] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) b.set(C + ox, F + 1, C + oz, ID.stone_brick);
  b.set(C, F + 1, C, ID.altar);
  // roots of the old tree: thick log runs from the rim down the terraces on the diagonals
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    let x = C + sx * 30, z = C + sz * 27, y = G + 1;
    for (let k = 0; k < 26; k++) {
      const rr = Math.max(Math.abs(x - C), Math.abs(z - C)); if (rr < 16) break;
      const t = terr.find(q => rr >= q[0] && rr <= q[1]); y = t ? t[2] + 1 : y;
      b.set(x, y, z, ID.log); if (k % 3 === 0) b.set(x, y, z + sz, ID.log);
      if (r(k, sx, sz) < 0.5) x -= sx; else z -= sz;
    }
  }
  // shrine hall on the rim (north-east corner): a stone base, red posts, an altar, a tile roof
  { const x0 = C + 21, z0 = C - 31, x1 = x0 + 8, z1 = z0 + 6;
    b.box(x0, G, z0, x1, G + 1, z1, ID.stone_brick);
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [x0 + 4, z0], [x0 + 4, z1]]) for (let y = G + 2; y <= G + 6; y++) b.set(x, y, z, ID.lacquer_red);
    b.box(x0 + 1, G + 2, z0 + 1, x1 - 1, G + 6, z1 - 1, AIR);
    b.set(x0 + 4, G + 2, z0 + 1, ID.altar); b.set(x0 + 3, G + 2, z0 + 1, ID.floor_lamp); b.set(x0 + 5, G + 2, z0 + 1, ID.floor_lamp); b.set(x0 + 4, G + 2, z0 + 3, ID.cushion); b.set(x0 + 4, G + 6, z0 + 3, ID.hanging_lamp);
    for (let k = 0; k < 4; k++) { const ax = x0 - 1 + k, bx = x1 + 1 - k, az = z0 - 1 + k, bz = z1 + 1 - k, y = G + 7 + k; if (ax > bx || az > bz) break;
      for (let x = ax; x <= bx; x++) { b.set(x, y, az, ID.roof_tile_stairs_s); b.set(x, y, bz, ID.roof_tile_stairs_n); } for (let z = az + 1; z < bz; z++) { b.set(ax, y, z, ID.roof_tile_stairs_e); b.set(bx, y, z, ID.roof_tile_stairs_w); }
      if (k === 0) for (const [cx, cz] of [[ax, az], [bx, az], [ax, bz], [bx, bz]]) { b.set(cx, y, cz, ID.roof_tile); b.set(cx, y + 1, cz, ID.roof_tile_slab); }
      if (bx - ax <= 2 || bz - az <= 2) { b.box(ax, y, az, bx, y, bz, ID.roof_tile); break; } }
    b.set(x0 + 4, G + 1, z1 + 1, ID.stone_brick_stairs_n); }
  // bamboo round the rim
  for (let k = 0; k < 90; k++) {
    const t = Math.floor(r(k, 7) * 4), o = Math.floor(r(k, 8) * W), x = t === 0 ? 0 : t === 1 ? W - 1 : o, z = t === 2 ? 0 : t === 3 ? W - 1 : o;
    if (Math.min(Math.abs(x - C), Math.abs(z - C)) < 5) continue;
    const L = 7 + Math.floor(r(k, 9) * 6); for (let y = G + 1; y <= G + L && y < H; y++) b.set(x, y, z, ID.bamboo); if (G + L + 1 < H) b.set(x, G + L + 1, z, ID.bamboo_leaves);
  }
  b.meta = { buildings: [], anchor: [C, C], lair: [C, F + 1, C], loot: 'stepped_shrine', name: 'Đền Bậc Thang' };
  return b;
}

// ---- Mỏ Bỏ Hoang: a timber headframe and a portal on the surface, an adit going down in flights of steps with rails
// on the landings and a timber set every four blocks, lamps, then a cavern 30 blocks across held up by posts and beams,
// rails and carts round its floor, ore in the walls, and in the middle the drill hole where Giun Khoan is called.
// Built with the adit running +z (outward), then turned by k (0..3) like a building.
export const MINE = { W: 41, D: 96, G: 30, FL: 4, CZ: 76, RC: 15 };
export function oldMine(seed, k) {
  const { W, D, G, FL, CZ, RC } = MINE, H = G + 14, L = new Build(W, H, D), C = W >> 1, r = (a, c, q = 0) => rh(seed + 6007, a, c, q);
  // the adit: from the portal at z = 8 down in five flights of five steps with level landings between
  let y = G, z = 8;
  const lineTunnel = (zz, yy) => {
    for (let x = C - 2; x <= C + 2; x++) for (let h = 0; h <= 5; h++) {
      const wall = x === C - 2 || x === C + 2 || h === 0 || h === 5;
      if (yy + h > G) { L.set(x, yy + h, zz, h === 5 || !wall ? AIR : ID.cobble); continue; }
      L.set(x, yy + h, zz, wall ? (h === 0 ? (r(x, zz) < 0.3 ? ID.gravel : ID.cobble) : (r(x * 3, yy + h, zz) < 0.06 ? ID.ore_coal : ID.stone)) : AIR);
    }
    if (zz % 4 === 0 && yy + 5 <= G) { for (const x of [C - 2, C + 2]) for (let h = 1; h <= 4; h++) L.set(x, yy + h, zz, ID.log); for (let x = C - 2; x <= C + 2; x++) L.set(x, yy + 5, zz, ID.planks); }
    if (zz % 8 === 0) L.set(C, yy + 4, zz, ID.hanging_lamp);
  };
  // the cut into the hill and the portal
  for (let zz = 0; zz < 8; zz++) for (let x = C - 3; x <= C + 3; x++) { L.set(x, G, zz, ID.gravel); for (let h = 1; h <= 6; h++) L.set(x, G + h, zz, AIR); }
  for (let zz = 0; zz < 8; zz++) L.set(C, G + 1, zz, ID.rail_z);
  for (let f = 0; f < 6; f++) {
    if (f > 0) for (let k = 0; k < 6; k++, z++) { lineTunnel(z, y - 1 + 0); L.set(C, y + 0, z, ID.rail_z); }    // landing (floor at y-1, stand at y)
    if (f === 5) break;
    for (let k = 0; k < 5; k++, z++) { y--; lineTunnel(z, y - 1); L.set(C - 1, y, z, ID.cobble_stairs_s); L.set(C, y, z, ID.cobble_stairs_s); L.set(C + 1, y, z, ID.cobble_stairs_s); for (let h = 1; h <= 4; h++) for (let x = C - 1; x <= C + 1; x++) L.set(x, y + h, z, AIR); }
  }
  // the portal where the adit goes under the ground: timber posts and lintel, lamps
  { const pz = 8 + 5; for (let h = -5; h <= 1; h++) { L.set(C - 2, G + h, pz, ID.log); L.set(C + 2, G + h, pz, ID.log); } for (let x = C - 3; x <= C + 3; x++) { L.set(x, G + 1, pz, ID.log); L.set(x, G + 2, pz, ID.planks_slab); } L.set(C - 3, G, pz - 1, ID.lantern); L.set(C + 3, G, pz - 1, ID.lantern);
    for (let zz = 8; zz < pz; zz++) for (const x of [C - 3, C + 3]) L.set(x, G, zz, ID.cobble); }
  // drop the last levels straight into the cavern with a ramp
  while (y > FL + 1) { lineTunnel(z, y - 1); y--; L.set(C - 1, y, z, ID.cobble_stairs_s); L.set(C, y, z, ID.cobble_stairs_s); L.set(C + 1, y, z, ID.cobble_stairs_s); for (let h = 1; h <= 4; h++) for (let x = C - 1; x <= C + 1; x++) L.set(x, y + h, z, AIR); z++; }
  for (; z < CZ - RC + 1; z++) { lineTunnel(z, FL); L.set(C, FL + 1, z, ID.rail_z); }
  // the cavern: a flattened dome; a stone shell with ore, carved air inside
  for (let zz = CZ - RC - 2; zz <= CZ + RC + 2; zz++) for (let x = C - RC - 2; x <= C + RC + 2; x++) for (let h = -1; h <= 14; h++) {
    const dx = x - C, dz = zz - CZ, dd = Math.hypot(dx, dz), roof = h <= 0 ? 0 : (dd / (RC + 0.5)) ** 2 + (h / 13) ** 2;
    if (x < 0 || x >= W || zz < 0 || zz >= D) continue;
    const inside = dd <= RC + 0.5 && (h <= 0 || roof <= 1), shell = dd <= RC + 2.5 && (h <= 0 || (dd / (RC + 2.5)) ** 2 + (h / 15) ** 2 <= 1);
    if (inside) { if (h <= 0) L.set(x, FL + h, zz, h === 0 ? (dd < 3.2 ? ID.iron_block : dd > RC - 0.6 ? ID.cobble : ((x + zz) & 1) ? ID.stone : r(x, zz) < 0.2 ? ID.gravel : ID.cobble) : ID.stone); else L.set(x, FL + h, zz, AIR); }
    else if (shell && L.get(x, FL + h, zz) !== AIR && !(h > 0 && h < 5 && Math.abs(x - C) <= 1 && zz < CZ)) { const q = r(x * 7 + h, zz, 3); L.set(x, FL + h, zz, q < 0.05 ? ID.ore_iron : q < 0.09 ? ID.ore_copper : q < 0.13 ? ID.ore_coal : q < 0.2 ? ID.cobble : ID.stone); }
  }
  // timber sets round the cavern wall, ring beams, lamps
  for (let a = 0; a < 16; a++) {
    const t = a / 16 * 6.283, x = Math.round(C + Math.cos(t) * (RC - 1)), zz = Math.round(CZ + Math.sin(t) * (RC - 1));
    if (Math.abs(x - C) <= 2 && zz < CZ) continue;   // the adit comes in here
    for (let h = 1; h <= 7; h++) L.set(x, FL + h, zz, ID.log);
    const ix = Math.round(C + Math.cos(t) * (RC - 3)), iz = Math.round(CZ + Math.sin(t) * (RC - 3));
    L.set(x, FL + 8, zz, ID.planks); L.set(Math.round((x + ix) / 2), FL + 8, Math.round((zz + iz) / 2), ID.planks);
    if (a % 2 === 0) L.set(x, FL + 6, zz + (zz > CZ ? -1 : 1), ID.lantern); else L.set(Math.round((x + ix) / 2), FL + 7, Math.round((zz + iz) / 2), ID.hanging_lamp);
  }
  // rails round the floor and a spur from the adit, carts, ore heaps, crates, a broken drill frame by the hole
  for (let a = 0; a < 160; a++) { const t = a / 160 * 6.283, x = Math.round(C + Math.cos(t) * (RC - 4)), zz = Math.round(CZ + Math.sin(t) * (RC - 4)); if (L.get(x, FL + 1, zz) === AIR) L.set(x, FL + 1, zz, Math.abs(Math.cos(t)) > 0.7 ? ID.rail_z : ID.rail_x); }
  for (let zz = CZ - RC; zz <= CZ - RC + 4; zz++) L.set(C, FL + 1, zz, ID.rail_z);
  for (const [t, ore] of [[0.4, ID.ore_iron], [2.1, ID.ore_copper], [3.9, ID.ore_coal], [5.2, ID.cobble]]) { const x = Math.round(C + Math.cos(t) * (RC - 4)), zz = Math.round(CZ + Math.sin(t) * (RC - 4)); L.set(x, FL + 1, zz, ID.mine_cart); L.set(x, FL + 2, zz, ore); }
  for (const [t, n] of [[1.2, 6], [3.0, 5], [4.6, 7]]) { const x = Math.round(C + Math.cos(t) * (RC - 2)), zz = Math.round(CZ + Math.sin(t) * (RC - 2)); for (let q = 0; q < n; q++) L.set(x + (q % 2), FL + 1 + (q > 3 ? 1 : 0), zz + ((q >> 1) % 2), [ID.ore_iron, ID.gravel, ID.ore_copper, ID.cobble][q % 4]); }
  for (const [t] of [[0.9], [2.6], [5.7]]) { const x = Math.round(C + Math.cos(t) * (RC - 2)), zz = Math.round(CZ + Math.sin(t) * (RC - 2)); L.set(x, FL + 1, zz, ID.crate); L.set(x, FL + 2, zz, ID.crate); L.set(x + 1, FL + 1, zz, ID.barrel); }
  { const t = 4.2, x = Math.round(C + Math.cos(t) * (RC - 2)), zz = Math.round(CZ + Math.sin(t) * (RC - 2)); L.set(x, FL + 1, zz, ID.chest); }
  for (const [ox, oz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const x = C + Math.round(ox * (RC - 4.2)), zz = CZ + Math.round(oz * (RC - 4.2)); for (let h = 1; h <= 4; h++) L.set(x, FL + h, zz, ID.iron_block); L.set(x, FL + 5, zz, ID.lantern); }
  for (const [ox, oz] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) L.set(C + ox, FL + 1, CZ + oz, ID.gold_trim);
  L.set(C, FL + 1, CZ, ID.altar);
  // the surface: a timber headframe beside the portal, an ore heap and a cart on a short track, a shed
  { const hx = C + 7, hz = 4; for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) for (let h = 1; h <= 9; h++) L.set(hx + dx + (h > 6 ? -Math.sign(dx) : 0), G + h, hz + dz + (h > 6 ? -Math.sign(dz) : 0), ID.log);
    L.box(hx - 1, G + 10, hz - 1, hx + 1, G + 10, hz + 1, ID.planks); L.set(hx, G + 11, hz, ID.cog_large_x); L.set(hx, G + 9, hz, ID.lantern);
    for (let h = 1; h <= 4; h++) for (const [dx, dz] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) L.set(hx + dx, G + h * 2 - 1, hz + dz, ID.planks); }
  for (let q = 0; q < 16; q++) L.set(C - 6 - (q % 4), G + 1 + (q > 11 ? 1 : 0), 3 + ((q / 4) | 0) % 3, [ID.cobble, ID.gravel, ID.ore_coal, ID.cobble][q % 4]);
  L.set(C, G + 1, 2, ID.mine_cart); L.set(C, G + 2, 2, ID.ore_coal);
  { const sx = C - 10, sz = 8; L.box(sx - 2, G, sz - 2, sx + 2, G, sz + 2, ID.planks); for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) for (let h = 1; h <= 3; h++) L.set(sx + dx, G + h, sz + dz, ID.log); L.box(sx - 3, G + 4, sz - 3, sx + 3, G + 4, sz + 3, ID.thatch_slab); L.set(sx, G + 1, sz, ID.chest); L.set(sx + 1, G + 1, sz - 1, ID.tool_wall); L.set(sx - 1, G + 1, sz + 1, ID.barrel); }
  // turn it so the adit runs away from the village
  L.meta.door = [C, G + 1, 0]; const b = new Build(k & 1 ? D : W, H, k & 1 ? W : D); blit(b, L, 0, 0, 0, k); b.ground = G;
  const rot = (lx, lz) => (k === 0 ? [lx, lz] : k === 1 ? [D - 1 - lz, lx] : k === 2 ? [W - 1 - lx, D - 1 - lz] : [lz, W - 1 - lx]);
  const a = rot(C, 6), l = rot(C, CZ);
  b.meta = { buildings: [], anchor: a, lair: [l[0], FL + 1, l[1]], loot: 'old_mine', name: 'Mỏ Bỏ Hoang' };
  return b;
}
