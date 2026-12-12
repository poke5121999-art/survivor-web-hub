// M4 showcase (debug op 'factory', kind 'showcase'): the M4 factory in the real world, on the starter meadow east of the
// village: a water-wheel mill on the river, a windmill on a hill across the river and a timber workshop with a working
// line (steam engine -> shafts and cogs -> crusher -> belt -> washer -> belt -> smelter -> belt -> depot). Everything is
// written with the same bulk `put` the other factory kinds use, then the inputs are filled so items really flow.
import { ID } from '../shared/blocks.js?v=20261213a';
import { ITEM } from '../shared/data/items.js?v=20261213a';
import { loadFuel } from './machines.js?v=20261213a';
import { CW, idx, SEA } from '../shared/worldgen.js?v=20261213a';

const PLANT = new Set([ID.log, ID.pine_log, ID.mangrove_log, ID.leaves, ID.pine_leaves, ID.maple_leaves, ID.mangrove_leaves, ID.bamboo_leaves, ID.snow_leaves,
  ID.tallgrass, ID.fern, ID.drybush, ID.flower_red, ID.flower_yellow, ID.flower_blue, ID.sapling, ID.bamboo, ID.rice_0, ID.rice_1, ID.rice_2, ID.rice_3]);

export async function buildShowcase(S, dim, put, flush) {
  const colCache = new Map();
  const colOf = async (x, z) => { const cx = Math.floor(x / CW), cz = Math.floor(z / CW), k = cx + ',' + cz; let c = colCache.get(k); if (!c) colCache.set(k, c = { cx, cz, col: await S.column(dim, cx, cz) }); return c; };
  const get = async (x, y, z) => { const c = await colOf(x, z); return c.col.data[idx(x - c.cx * CW, y, z - c.cz * CW)]; };
  // top of the terrain, ignoring trees and plants (-1 under water)
  const groundAt = async (x, z) => {
    for (let y = 120; y > 1; y--) { const v = await get(x, y, z); if (v === ID.water) return -1; if (v && !PLANT.has(v)) return y; }
    return 1;
  };
  const set = (x, y, z, v) => put(x, y, z, typeof v === 'string' ? ID[v] : v);
  const box = async (x0, y0, z0, x1, y1, z1, v) => { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) await set(x, y, z, v); };
  const hash = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const lerp = (a, b, t) => a + (b - a) * t, sstep = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

  // level the ground: the rectangle goes to height H (top block `top`), a margin blends back to the old ground;
  // trees and plants above are cleared; river columns stay untouched.
  const sculpt = async (x0, z0, x1, z1, H, margin, clearH = 18, top = H > SEA ? ID.grass : ID.sand) => {
    for (let z = z0 - margin; z <= z1 + margin; z++) for (let x = x0 - margin; x <= x1 + margin; x++) {
      const g = await groundAt(x, z); if (g < 0) continue;
      const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
      const target = Math.round(lerp(H, g, d <= 0 ? 0 : sstep(d / margin)));
      for (let y = Math.min(g, target) + 1; y <= Math.max(g, target); y++) await set(x, y, z, y > target ? 0 : ID.dirt);
      if (target !== g || d <= 0) await set(x, target, z, top);
      for (let y = Math.max(g, target) + 1; y <= target + clearH; y++) { const v = await get(x, y, z); if (v && v !== ID.water) await set(x, y, z, 0); }
    }
  };
  // clear trees and tall plants (not the terrain) from a rectangle, so the cameras see the buildings
  const clearPlants = async (x0, z0, x1, z1) => {
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const g = await groundAt(x, z); if (g < 0) continue; for (let y = g + 1; y <= g + 24; y++) { const v = await get(x, y, z); if (v && PLANT.has(v) && v !== ID.flower_red && v !== ID.flower_yellow && v !== ID.flower_blue && v !== ID.tallgrass) await set(x, y, z, 0); } }
  };
  // gable roof of stairs over the wall rectangle, ridge along x, first layer at height y, eaves overhang; returns the ridge top
  const gable = async (x0, z0, x1, z1, y, mat, eave, gableMat = 'planks', eaveE = eave) => {
    const st = d => ID[mat + '_stairs_' + d];
    let k = 0, last = y;
    for (;; k++) {
      const bl = z0 - eave + k, bh = z1 + eave - k, yy = y + k; last = yy;
      for (let x = x0 - eave; x <= x1 + eaveE; x++) {
        if (bl === bh) await set(x, yy, bl, ID[mat]);
        else { await set(x, yy, bl, st('s')); await set(x, yy, bh, st('n')); }
      }
      for (let z = bl + 1; z < bh; z++) { await set(x0, yy, z, ID[gableMat]); await set(x1, yy, z, ID[gableMat]); }
      if (bh - bl <= 1) { const zc = bl; for (let x = x0 - eave; x <= x1 + eaveE; x++) await set(x, yy + 1, zc, ID.black_lacquer_slab); if (bh !== bl) for (let x = x0 - eave; x <= x1 + eaveE; x++) await set(x, yy + 1, bh, ID.black_lacquer_slab); break; }
    }
    return last + 1;
  };
  const lamp = (x, y, z) => set(x, y, z, 'lantern');

  const info = {};
  // ---------------------------------------------------------------------------------------------------- the river
  const Z_MILL = -14;
  let xa = -1; for (let x = 96; x < 200; x++) if ((await get(x, SEA, Z_MILL)) === ID.water) { xa = x; break; }
  if (xa < 0) throw new Error('showcase: river not found east of the village');
  let xb = xa; while ((await get(xb + 1, SEA, Z_MILL)) === ID.water) xb++;
  info.river = { xa, xb, z: Z_MILL };

  // ------------------------------------------------------------------------------------------ 1. the water-wheel mill
  {
    const zc = Z_MILL, xe = xa - 2, x0 = xe - 11, H = SEA;            // east wall, west wall, floor level (beach level)
    await clearPlants(x0 - 12, zc - 16, xe + 8, zc + 22);
    await sculpt(x0 - 4, zc - 7, xe + 1, zc + 7, H + 1, 7, 16, ID.grass);
    await box(x0, H - 3, zc - 3, xe, H - 1, zc + 3, ID.cobble);
    await box(x0, H, zc - 3, xe, H, zc + 3, ID.planks);
    await box(x0, H + 1, zc - 3, xe, H + 4, zc + 3, 0);
    // walls: log posts at the corners and every 4, planks, glass windows
    for (let x = x0; x <= xe; x++) for (let y = H + 1; y <= H + 4; y++) for (const z of [zc - 3, zc + 3]) await set(x, y, z, ((x - x0) % 4 === 0 || x === xe) ? ID.log : (y === H + 2 || y === H + 3) && (x - x0) % 4 === 2 ? ID.glass : ID.planks);
    for (let z = zc - 2; z <= zc + 2; z++) for (let y = H + 1; y <= H + 4; y++) { await set(x0, y, z, ID.planks); await set(xe, y, z, ID.planks); }
    await set(x0, H + 1, zc + 1, 0); await set(x0, H + 2, zc + 1, 0);    // doorway on the west end, towards the village
    await set(x0 - 1, H, zc + 1, ID.path); await set(x0 - 2, H, zc + 1, ID.path); await set(x0 - 3, H + 1, zc + 1, ID.path);
    const yr = await gable(x0, zc - 3, xe, zc + 3, H + 5, 'roof_tile', 1);
    for (let x = x0 + 2; x < xe; x += 4) for (let z = zc - 2; z <= zc + 2; z++) await set(x, H + 5, z, ID.log);    // tie beams
    await lamp(x0 - 1, H + 3, zc + 2); await lamp(x0 - 1, H + 3, zc);
    await set(x0 + 3, H + 4, zc, 'hanging_lamp'); await set(x0 + 7, H + 4, zc, 'hanging_lamp');
    // the machines: wheel in the river, shaft through the east wall, cog pair, crusher, belts, depot; an arm feeds it from a chest
    const Y = H + 1, wx = xa + 1;
    await set(wx, Y, zc, 'waterwheel_x');
    for (let x = xa; x >= xe - 4; x--) await set(x, Y, zc, 'shaft_x');
    await set(xe - 2, Y, zc, 'cog_small_x'); await set(xe - 2, Y + 1, zc, 'cog_large_x');
    await set(xe - 5, Y, zc, 'crusher_w');
    await set(xe - 5, Y, zc + 1, 'arm_n'); await set(xe - 5, Y, zc + 2, 'chest');
    await set(xe - 6, Y, zc, 'belt_w'); await set(xe - 7, Y, zc, 'belt_w'); await set(xe - 8, Y, zc, 'belt_w'); await set(xe - 9, Y, zc, 'depot');
    await set(xe - 8, Y, zc - 2, 'barrel'); await set(xe - 9, Y, zc - 2, 'crate'); await set(xe - 3, Y, zc - 2, 'goods_shelf'); await set(xe - 3, Y, zc + 2, 'bench_z');
    // a plank deck along the water with posts and lanterns
    for (let z = zc - 3; z <= zc + 3; z++) { await set(xa, H, z, ID.planks); if (Math.abs(z) % 6 === 5 || z === zc + 3) await set(xa, Y, z, 'fence_post'); }
    await set(xe + 1, Y + 2, zc + 3, 'lacquer_post'); await lamp(xe + 1, Y + 3, zc + 3);
    info.mill = { wheel: [wx, Y, zc], crusher: [xe - 5, Y, zc], depot: [xe - 9, Y, zc], chest: [xe - 5, Y, zc + 2], door: [x0 - 2, Y, zc + 1], x0, xe, zc, H, roofTop: yr };
  }

  // -------------------------------------------------------------------------------------------- 2. the hill windmill
  {
    const cx = xb + 31, cz = -14, R = 19, HH = 14;       // across the river, on the east plateau
    const g0 = await groundAt(cx, cz), Ht = g0 + HH;
    for (let z = cz - R; z <= cz + R; z++) for (let x = cx - R; x <= cx + R; x++) {
      const d = Math.hypot(x - cx, z - cz); if (d > R) continue;
      const g = await groundAt(x, z); if (g < 0) continue;
      const bump = HH * (d < 6 ? 1 : (0.5 + 0.5 * Math.cos(Math.PI * (d - 6) / (R - 6))) ** 1.15);
      const target = g + Math.round(bump + (d < 6 ? 0 : (hash(x, z) - 0.5) * 1.2));
      for (let y = g + 1; y < target; y++) await set(x, y, z, ID.dirt);
      if (target > g) await set(x, target, z, ID.grass);
      for (let y = Math.max(g, target) + 1; y <= target + 22; y++) { const v = await get(x, y, z); if (v && v !== ID.water) await set(x, y, z, 0); }
      if (target > g + 1 && d > 8 && hash(x, z) < 0.09) await set(x, target + 1, z, [ID.tallgrass, ID.flower_red, ID.flower_yellow, ID.flower_blue][Math.floor(hash(z, x) * 4)]);
    }
    // tower: 7x7 limestone with timber bands, thatched pyramid roof
    await box(cx - 3, Ht + 1, cz - 3, cx + 3, Ht + 9, cz + 3, 0);
    for (let y = Ht + 1; y <= Ht + 8; y++) for (let z = cz - 3; z <= cz + 3; z++) for (let x = cx - 3; x <= cx + 3; x++) {
      if (Math.abs(x - cx) !== 3 && Math.abs(z - cz) !== 3) continue;
      const corner = Math.abs(x - cx) === 3 && Math.abs(z - cz) === 3;
      await set(x, y, z, y === Ht + 1 ? ID.cobble : corner ? ID.log : (y === Ht + 4 || y === Ht + 8) ? ID.log : ID.limestone);
    }
    for (const [dx, dz] of [[-3, 0], [3, 0], [0, -3], [-3, 2], [3, -2], [3, 2], [-3, -2]]) { await set(cx + dx, Ht + 5, cz + dz, ID.glass); await set(cx + dx, Ht + 6, cz + dz, ID.glass); }
    await set(cx + 3, Ht + 2, cz, 0); await set(cx + 3, Ht + 3, cz, 0);        // door on the east side
    await set(cx + 4, Ht, cz, ID.path); await set(cx + 5, Ht, cz, ID.path); await set(cx + 6, Ht, cz, ID.path);
    await box(cx - 2, Ht, cz - 2, cx + 2, Ht, cz + 2, ID.planks);
    for (let k = 0; cx - 4 + k <= cx + 4 - k; k++) {
      const a = cx - 4 + k, b = cx + 4 - k, c0 = cz - 4 + k, c1 = cz + 4 - k, yy = Ht + 9 + k;
      if (a === b) { await set(a, yy, c0, ID.thatch); break; }
      for (let x = a + 1; x < b; x++) { await set(x, yy, c0, ID.thatch_stairs_s); await set(x, yy, c1, ID.thatch_stairs_n); }
      for (let z = c0 + 1; z < c1; z++) { await set(a, yy, z, ID.thatch_stairs_e); await set(b, yy, z, ID.thatch_stairs_w); }
      for (const [px, pz] of [[a, c0], [b, c0], [a, c1], [b, c1]]) await set(px, yy, pz, ID.thatch);
      await box(a + 1, yy, c0 + 1, b - 1, yy, c1 - 1, ID.thatch);
    }
    // the working parts: sails face south (+z); shaft through the south wall, gearbox over the crusher, shaft down
    const yt = Ht + 6, zs = cz + 5;
    await set(cx, yt, zs, 'windmill_z');
    for (const [u, v] of [[-1, 0], [1, 0], [0, 1], [0, -1], [-2, 0], [2, 0], [0, 2], [0, -2]])  /* cleats on the four arms; the visible rotor is the instanced model */ await set(cx + u, yt + v, zs, 'sail');
    for (let z = zs - 1; z >= cz + 1; z--) await set(cx, yt, z, 'shaft_z');
    await set(cx, yt, cz, 'gearbox');
    for (let y = yt - 1; y >= Ht + 3; y--) await set(cx, y, cz, 'shaft_y');
    await set(cx, Ht + 2, cz, 'crusher_s');
    await set(cx - 1, Ht + 2, cz, 'arm_e'); await set(cx - 2, Ht + 2, cz, 'chest'); await set(cx, Ht + 2, cz + 1, 'depot');
    await set(cx + 2, Ht + 2, cz - 2, 'barrel'); await set(cx - 2, Ht + 2, cz + 2, 'crate');
    await set(cx + 2, Ht + 5, cz + 2, 'hanging_lamp'); await set(cx - 2, Ht + 5, cz - 2, 'hanging_lamp');
    for (const dz of [-2, 2]) { await set(cx + 4, Ht + 1, cz + dz, 'lacquer_post'); await set(cx + 4, Ht + 2, cz + dz, 'lacquer_post'); await lamp(cx + 4, Ht + 3, cz + dz); }
    info.wind = { x: cx, z: cz, top: Ht, windmill: [cx, yt, zs], crusher: [cx, Ht + 2, cz], depot: [cx, Ht + 2, cz + 1], chest: [cx - 2, Ht + 2, cz], g0 };
  }

  // ------------------------------------------------------------------------------------------------ 3. the workshop
  {
    // x: engine bay 0..4 (open sky), partition 5, main hall 6..21, wall 22, kiln annex 23..27, wall 28; z: walls 0 and 7
    const wx = 72, wz = -48, H = 67, XE = 28;
    const X = lx => wx + lx, Z = lz => wz + lz;
    await clearPlants(wx - 14, wz - 12, wx + XE + 14, wz + 7 + 34);
    await sculpt(wx, wz, wx + XE, wz + 7, H, 8, 18);
    await box(wx, H, wz, wx + XE, H, wz + 7, ID.planks);
    await box(wx, H - 2, wz, wx + XE, H - 1, wz + 7, ID.cobble);
    await box(wx, H + 1, wz, wx + XE, H + 4, wz + 7, 0);
    // walls (height 4): posts every 4 blocks, glass band on the south side, small windows on the north side
    for (let lx = 5; lx <= XE; lx++) for (let ly = 1; ly <= 4; ly++) for (const lz of [0, 7]) {
      const post = lx % 4 === 1 || lx === XE || lx === 22 || lx === 5;
      await set(X(lx), H + ly, Z(lz), post ? ID.log : (ly === 2 || ly === 3) && lz === 7 && lx % 4 !== 1 ? ID.glass : (ly === 3 && lz === 0 && lx % 4 === 3) ? ID.glass : ID.planks);
    }
    for (let lz = 1; lz <= 6; lz++) for (let ly = 1; ly <= 4; ly++) {
      await set(X(XE), H + ly, Z(lz), (ly === 2 || ly === 3) && (lz === 3 || lz === 4) ? ID.glass : ID.planks); await set(X(5), H + ly, Z(lz), ID.planks); await set(X(22), H + ly, Z(lz), ID.planks);
    }
    // engine bay: open to the sky, a low rail round it
    for (let lx = 0; lx <= 4; lx++) for (const lz of [0, 7]) { await set(X(lx), H + 1, Z(lz), ID.log); await set(X(lx), H + 2, Z(lz), lx % 2 ? ID.fence_post : ID.log); }
    for (let lz = 1; lz <= 6; lz++) { await set(X(0), H + 1, Z(lz), ID.planks); await set(X(0), H + 2, Z(lz), lz % 2 ? ID.fence_post : ID.planks); }
    // doorway (south, x 10-11) with a path to the village
    for (const lx of [10, 11]) for (let ly = 1; ly <= 3; ly++) await set(X(lx), H + ly, Z(7), 0);
    for (let lz = 8; lz <= 16; lz++) for (const lx of [10, 11]) await set(X(lx), H, Z(lz), ID.path);
    // roofs: gable over the main hall (no east eave, the annex abuts), a flat tiled lean-to over the kiln annex
    const yr = await gable(X(5), Z(0), X(22), Z(7), H + 5, 'roof_tile', 1, 'planks', 0);
    for (let lz = -1; lz <= 8; lz++) for (let lx = 23; lx <= XE + 1; lx++) await set(X(lx), H + 5, Z(lz), (lz === -1 || lz === 8 || lx === XE + 1) ? ID.roof_tile_slab : ID.roof_tile);
    for (let lx = 9; lx <= 21; lx += 4) for (let lz = 1; lz <= 6; lz++) await set(X(lx), H + 5, Z(lz), ID.log);       // tie beams
    for (const lx of [9, 13, 17, 21]) await set(X(lx), H + 4, Z(5), 'hanging_lamp');
    for (const lx of [7, 15, 19]) await set(X(lx), H + 4, Z(1), 'hanging_lamp');
    for (const lx of [25, 27]) await set(X(lx), H + 4, Z(5), 'hanging_lamp');
    // lanterns outside: either side of the door, under the eaves, on the bay and the annex
    for (const lx of [9, 12]) { await set(X(lx), H + 1, Z(9), 'lacquer_post'); await set(X(lx), H + 2, Z(9), 'lacquer_post'); await lamp(X(lx), H + 3, Z(9)); }
    for (const lx of [7, 15, 19]) await lamp(X(lx), H + 4, Z(8));
    for (const lx of [25, 28]) await lamp(X(lx), H + 4, Z(8));
    for (const lx of [8, 20]) await lamp(X(lx), H + 3, Z(-1));
    for (const lz of [0, 7]) { await set(X(0), H + 3, Z(lz), 'lacquer_post'); await lamp(X(0), H + 4, Z(lz)); }
    // the engine bay: engine (outputs east) with two boilers behind it and a cistern
    const Y = H + 1;
    await set(X(3), Y, Z(1), 'steam_engine_e'); await set(X(2), Y, Z(1), 'boiler'); await set(X(1), Y, Z(1), 'boiler');
    await set(X(2), Y, Z(2), 'water'); for (const [a, b] of [[1, 2], [3, 2], [1, 3], [2, 3], [3, 3]]) await set(X(a), Y, Z(b), 'stone_brick');
    await set(X(4), Y, Z(1), 'shaft_x'); await set(X(2), Y, Z(5), 'barrel'); await set(X(3), Y, Z(5), 'crate'); await set(X(1), Y, Z(5), 'crate');
    // the line: shaft row z=1 (to the kiln arm), machine row z=2
    await set(X(5), Y, Z(1), 'cog_small_x'); await set(X(5), Y + 1, Z(1), 'cog_large_x');
    for (let lx = 6; lx <= 22; lx++) await set(X(lx), Y, Z(1), lx === 9 || lx === 13 ? 'gearbox' : 'shaft_x');
    await set(X(9), Y, Z(2), 'crusher_e'); await set(X(9), Y, Z(3), 'arm_n'); await set(X(9), Y, Z(4), 'chest');
    for (const lx of [10, 11, 12]) await set(X(lx), Y, Z(2), 'belt_e');
    await set(X(13), Y, Z(2), 'washer_e'); await set(X(13), Y, Z(3), 'water');
    await set(X(12), Y, Z(3), 'stone_brick'); await set(X(14), Y, Z(3), 'stone_brick'); await set(X(13), Y, Z(4), 'stone_brick');
    for (let lx = 14; lx <= 22; lx++) await set(X(lx), Y, Z(2), 'belt_e');
    await set(X(23), Y, Z(2), 'smelter_e'); await set(X(23), Y, Z(1), 'arm_s'); await set(X(23), Y, Z(0), 'chest');
    for (const lx of [24, 25, 26]) await set(X(lx), Y, Z(2), 'belt_e');
    await set(X(27), Y, Z(2), 'depot');
    await set(X(18), Y, Z(5), 'table'); await set(X(19), Y, Z(5), 'chair_n'); await set(X(7), Y, Z(5), 'anvil'); await set(X(21), Y, Z(6), 'barrel'); await set(X(20), Y, Z(6), 'crate');
    await set(X(25), Y, Z(5), 'goods_shelf'); await set(X(26), Y, Z(6), 'barrel');
    await set(X(14), Y, Z(5), 'rug_red'); await set(X(15), Y, Z(5), 'rug_red'); await set(X(10), Y, Z(5), 'rug_jade'); await set(X(11), Y, Z(5), 'rug_jade');
    // chimney over the smelter: a 3x3 brick stack with a 1x1 flue, through the annex roof
    const ct = H + 7;
    for (let y = Y + 1; y <= ct; y++) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) { await set(X(23), y, Z(2), 0); continue; }
      await set(X(23) + dx, y, Z(2) + dz, y === ct ? ID.slate : ID.stone_brick);
    }
    info.shop = { x0: wx, x1: wx + XE, z0: wz, z1: wz + 7, H, Y, door: [X(10), Y, Z(8)], engine: [X(3), Y, Z(1)], crusher: [X(9), Y, Z(2)], washer: [X(13), Y, Z(2)], smelter: [X(23), Y, Z(2)], depot: [X(27), Y, Z(2)], chest: [X(9), Y, Z(4)], coal: [X(23), Y, Z(0)], boilers: [[X(2), Y, Z(1)], [X(1), Y, Z(1)]], chimneyTop: ct, roofTop: yr };
  }
  flush();
  return info;
}

// fill the inputs once the layout is linked
export async function stockShowcase(S, dim, info) {
  const k = ([x, y, z]) => `${dim}/${x},${y},${z}`;
  const fill = async (pos, list) => { const box = await S.container(k(pos), 'chest'); list.forEach(([id, n], i) => { box.slots[i] = { id, n }; }); S.boxDirty.add(k(pos)); };
  await fill(info.shop.chest, [[ITEM.raw_iron, 64], [ITEM.raw_iron, 64], [ITEM.raw_iron, 64]]);
  await fill(info.shop.coal, [[ITEM.coal, 64], [ITEM.coal, 64]]);
  await fill(info.mill.chest, [[ITEM.flower_red, 64], [ITEM.flower_yellow, 64], [ITEM.flower_blue, 64]]);
  await fill(info.wind.chest, [[ITEM.raw_copper, 64], [ITEM.raw_copper, 64], [ITEM.raw_copper, 64]]);
  await S.relink();
  const m = p => S.mach.get(k(p));
  const sm = m(info.shop.smelter); if (sm) loadFuel(sm, ITEM.coal, 60);
  for (const b of info.shop.boilers) { const r = m(b); if (r) loadFuel(r, ITEM.coal, 60); }
}
