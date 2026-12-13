// FROZEN copy for genVersion 7 (worlds made by M6 builds up to rev 20261213c). Do not edit: those worlds regenerate their
// untouched terrain with this code (TDD §7). tests/m7-world.test.mjs guards it. Copied verbatim from src/shared before v8.
// Ruins of generator v7 (M6, CONTENT §13): Ga Cũ (old_station), Thành Đá Vỡ (fortress_ruin), Cầu Dẫn Nước Khổng Lồ
// (aqueduct). Builds placed by structures.js like the v6 ruins: `meta.anchor` is the local cell on the zone centre.
import { hash2 } from '../hash.js?v=20261214b';
import { ID } from '../blocks.js?v=20261214b';
import { Build, AIR } from './buildings.js?v=20261214b';
import { ghostCells } from './ghosttrack.js?v=20261214b';

const rh = (seed, a, b, c = 0) => hash2(a * 73 + c * 977, b, seed) / 4294967296;

// ---- Ga Cũ: an abandoned halt on the plains: a cracked platform, a run of rusted rails with gaps, a derailed little
// locomotive leaning off the track (the kỷ 3 lesson: a train to mend), a tipped ore cart, the station house with its
// roof fallen in, a chest under the counter. 40 × 20 × 20.
export function oldStation(seed) {
  const W = 40, D = 20, G = 4, H = G + 14, b = new Build(W, H, D); b.ground = G;
  const r = (a, c, k = 0) => rh(seed + 5113, a, c, k);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) for (let y = 0; y <= G; y++) b.set(x, y, z, y === G ? (r(x, z) < 0.5 ? ID.gravel : ID.path) : ID.dirt);
  // the track (z 6), rails missing here and there, a slope piece kicked loose
  for (let x = 0; x < W; x++) { b.set(x, G, 6, ID.gravel); if (r(x, 6, 1) > 0.18) b.set(x, G + 1, 6, ID.rail_x); }
  b.set(31, G + 1, 7, ID.rail_up_e); b.set(32, G + 1, 8, ID.rail_c_ne);
  // the platform (z 9..12), cracked, weeds through it
  for (let x = 3; x < W - 3; x++) for (let z = 9; z <= 12; z++) { const k = r(x, z, 2); b.set(x, G + 1, z, k < 0.12 ? ID.gravel : k < 0.3 ? ID.mossy : z === 9 ? ID.gold_trim : ID.stone_brick); if (k < 0.08) b.set(x, G + 2, z, ID.tallgrass); }
  // canopy posts, half the canopy fallen
  for (let x = 6; x < W - 6; x += 6) { const h = r(x, 1, 3) < 0.35 ? 2 : 4; for (let y = G + 2; y < G + 2 + h; y++) b.set(x, y, 12, ID.lacquer_post); if (h === 4) for (let xx = x - 3; xx <= x + 3; xx++) for (let z = 9; z <= 12; z++) if (r(xx, z, 4) > 0.45 && xx > 2 && xx < W - 3) b.set(xx, G + 6, z, ID.roof_tile_slab); }
  // the station house (x 12..24, z 14..19): walls standing to different heights, roof fallen in, a counter and a chest
  for (let x = 12; x <= 24; x++) for (let z = 14; z <= 19; z++) {
    b.set(x, G + 1, z, ID.planks);
    const wall = x === 12 || x === 24 || z === 14 || z === 19; if (!wall) continue;
    const top = G + 2 + Math.floor(1 + r(x, z, 5) * 4 + (x < 18 ? 2 : 0));
    for (let y = G + 2; y <= top; y++) b.set(x, y, z, (x === 12 || x === 24) && (z === 14 || z === 19) ? ID.lacquer_post : r(x + y, z, 6) < 0.3 ? ID.mossy : ID.lacquer_red);
  }
  for (let y = G + 2; y <= G + 3; y++) b.set(18, y, 14, AIR);
  for (let x = 13; x <= 23; x++) for (let z = 15; z <= 18; z++) if (r(x, z, 7) < 0.3) b.set(x, G + 2, z, r(x, z, 8) < 0.5 ? ID.roof_tile_slab : ID.roof_tile_stairs_n);
  b.set(15, G + 2, 18, ID.counter); b.set(16, G + 2, 18, ID.counter); b.set(15, G + 2, 17, ID.chest); b.set(22, G + 2, 18, ID.station); b.set(20, G + 2, 15, ID.schedule);
  // the derailed locomotive: boiler, cab and chimney leaning off the rails toward the platform-less side
  const lx = 8;
  for (let x = lx; x < lx + 9; x++) { b.set(x, G + 1, 5, ID.bogey_x); }
  for (let x = lx; x < lx + 9; x++) for (let z = 4; z <= 6; z++) for (let y = G + 2; y <= G + 4; y++) { if (x > lx + 5 && y <= G + 4) b.set(x, y, z, z === 5 && y === G + 3 ? ID.glass : ID.black_lacquer); else if (x <= lx + 5 && !(y === G + 4 && z !== 5) && !(y === G + 2 && z !== 5 && x === lx)) b.set(x, y, z, y === G + 3 && z === 5 ? ID.iron_block : ID.black_lacquer); }
  for (let x = lx + 6; x < lx + 9; x++) for (let z = 4; z <= 6; z++) b.set(x, G + 5, z, ID.black_lacquer);
  b.set(lx + 1, G + 5, 5, ID.iron_block); b.set(lx + 1, G + 6, 5, ID.iron_block); b.set(lx + 3, G + 5, 5, ID.brass); b.set(lx, G + 2, 5, ID.gear_face); b.set(lx + 7, G + 3, 5, ID.train_controls);
  b.set(lx + 10, G + 1, 4, ID.mine_cart); b.set(lx + 11, G + 1, 3, ID.gravel); b.set(lx + 12, G + 1, 3, ID.ore_iron);
  b.meta = { buildings: [], anchor: [W >> 1, D >> 1], loot: 'old_station', name: 'Ga Cũ', chests: 1 };
  return b;
}

// ---- Thành Đá Vỡ: a red sandstone fort on the hills: a square curtain wall with corner towers, a gatehouse, a keep in
// the middle, all broken down to stumps on one side; rubble in the bailey, three chests (kỷ 2–3), strong guards (meta.mobs).
// 60 × 40 × 60.
export function fortressRuin(seed) {
  const W = 60, G = 6, H = G + 30, b = new Build(W, H, W); b.ground = G;
  const r = (a, c, k = 0) => rh(seed + 6229, a, c, k), fall = hash2(1, 2, seed + 6230) & 3, C = W >> 1;
  const broken = (x, z) => { const d = [x, W - 1 - z, W - 1 - x, z][fall]; return d / W; };   // 0 on the collapsed side
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) for (let y = 0; y <= G; y++) b.set(x, y, z, y === G ? (r(x, z) < 0.6 ? ID.xt_paving : ID.redsand) : ID.redrock);
  const mat = (x, y, z) => { const k = r(x * 7 + y, z, 1); return k < 0.18 ? ID.mossy : k < 0.5 ? ID.xt_brick : k < 0.8 ? ID.xt_sandstone : ID.redrock; };
  const wallCell = (x, z, top) => { const lim = G + 2 + Math.floor((top - G - 2) * (0.35 + 0.65 * broken(x, z)) + r(x, z, 2) * 3); for (let y = G + 1; y <= Math.min(top, lim); y++) b.set(x, y, z, mat(x, y, z)); if (lim >= top && (x + z) % 2 === 0) b.set(x, top + 1, z, ID.xt_carved); };
  // curtain wall, two thick, 11 high
  for (let i = 4; i <= W - 5; i++) for (let t = 0; t < 2; t++) { wallCell(i, 4 + t, G + 11); wallCell(i, W - 5 - t, G + 11); wallCell(4 + t, i, G + 11); wallCell(W - 5 - t, i, G + 11); }
  // corner towers 7 × 7, hollow, 17 high
  for (const [tx, tz] of [[1, 1], [W - 8, 1], [1, W - 8], [W - 8, W - 8]]) for (let z = tz; z < tz + 7; z++) for (let x = tx; x < tx + 7; x++) { const edge = x === tx || x === tx + 6 || z === tz || z === tz + 6; if (edge) wallCell(x, z, G + 17); else for (let y = G + 1; y <= G + 17; y++) b.set(x, y, z, AIR); }
  // the gate (south): a 4-wide passage through the wall and a broken arch
  for (let x = C - 2; x <= C + 1; x++) for (let z = W - 6; z <= W - 4; z++) for (let y = G + 1; y <= G + 6; y++) b.set(x, y, z, AIR);
  for (let x = C - 3; x <= C + 2; x++) b.set(x, G + 7, W - 6, ID.xt_carved);
  // the keep: 16 × 16, 20 high, a floor at +8, broken on the falling side
  const k0 = C - 8, k1 = C + 7;
  for (let z = k0; z <= k1; z++) for (let x = k0; x <= k1; x++) { const edge = x === k0 || x === k1 || z === k0 || z === k1; if (edge) wallCell(x, z, G + 20); else { b.set(x, G + 1, z, ID.xt_paving); if (r(x, z, 3) > 0.35) b.set(x, G + 9, z, ID.planks); } }
  for (let y = G + 1; y <= G + 4; y++) { b.set(C, y, k1, AIR); b.set(C - 1, y, k1, AIR); }
  for (let y = G + 1; y <= G + 8; y++) { b.set(k0 + 1 + (y - G - 1), y, k0 + 1, ID.xt_brick); }
  // rubble in the bailey, fallen blocks outside the broken side
  for (let k = 0; k < 220; k++) {
    const x = 6 + Math.floor(r(k, 9, 4) * (W - 12)), z = 6 + Math.floor(r(k, 10, 4) * (W - 12)); if (x >= k0 && x <= k1 && z >= k0 && z <= k1) continue;
    if (b.get(x, G + 1, z) && b.get(x, G + 1, z) !== AIR) continue;
    b.set(x, G + 1, z, [ID.xt_brick, ID.cobble, ID.gravel, ID.mossy, ID.xt_sandstone, ID.redsand][k % 6]); if (k % 5 === 0) b.set(x, G + 2, z, ID.xt_brick_slab);
  }
  b.set(C + 4, G + 10, C - 4, ID.chest); b.set(k0 + 2, G + 1, k1 - 2, ID.chest); b.set(W - 7, G + 1, 7, ID.chest);
  b.set(C - 4, G + 10, C + 3, ID.torch); b.set(C + 3, G + 2, C + 3, ID.xt_jar); b.set(C - 5, G + 2, C - 5, ID.barrel);
  b.meta = { buildings: [], anchor: [C, C], loot: 'fortress_ruin', name: 'Thành Đá Vỡ', chests: 3, mobs: [{ mob: 'mob_rustbot', at: [C, G + 1, C + 12], r: 20, max: 3 }] };
  return b;
}

// ---- Cầu Dẫn Nước Khổng Lồ: an aqueduct on three tiers of arches carrying a water channel across a river valley, piers
// sunk deep so they reach the valley floor; an old water wheel at the downstream end turned by its spill (kỷ 2 lesson).
// L long (200–260), 7 deep, ~40 high above its zone ground.
export function aqueduct(seed, L) {
  const W = L, D = 7, G = 30, H = G + 40, b = new Build(W, H, D); b.ground = G;
  const r = (a, c, k = 0) => rh(seed + 7333, a, c, k), SP = 16, deck = G + 34;
  const stone = (x, y, z) => (r(x + y * 3, z, 1) < 0.16 ? ID.mossy : (y % 9 === 0 ? ID.stone_brick : ID.limestone));
  for (let x = 0; x < W; x++) {
    const u = x % SP, pier = u < 4, tier1 = G + 16, tier2 = G + 27;
    for (let z = 0; z < D; z++) {
      const outer = z === 0 || z === D - 1;
      for (let y = 0; y <= deck; y++) {
        let solid;
        if (pier) solid = !(y > G + 6 && y < tier1 - 2 && (z === 2 || z === 4) && u === 1);   // the pier, with a pair of slits
        else {
          // arches: a big round arch under tier 1, half-size arches between tier 1 and tier 2, small ones above
          const a = (u - 9.5) / 6, big = tier1 - 2 - Math.sqrt(Math.max(0, 1 - a * a)) * 6, a2 = ((u - 4) % 6 - 2.5) / 3, mid = tier2 - 2 - Math.sqrt(Math.max(0, 1 - a2 * a2)) * 3;
          solid = (y >= big && y <= tier1) || (y >= mid && y <= tier2) || (y > tier2 && !(y > tier2 && y < deck - 1 && u % 3 === 1 && (z > 0 && z < D - 1)));
          if (y < big && y < tier1) solid = false;
        }
        if (!solid) continue;
        b.set(x, y, z, y === tier1 || y === tier2 ? ID.stone_brick : stone(x, y, z));
      }
      // the channel on top: walls on the outside, water inside, a few broken lips
      if (outer) { if (r(x, z, 3) > 0.08) b.set(x, deck + 1, z, ID.stone_brick); if (r(x, z, 4) > 0.5) b.set(x, deck + 2, z, ID.stone_brick_slab); }
      else if (z === 1 || z === D - 2) b.set(x, deck + 1, z, ID.limestone);
      else b.set(x, deck + 1, z, ID.water);
    }
  }
  // the old water wheel at the end, in its spill
  const ex = W - 3; b.set(ex, deck + 1, 3, ID.water);
  for (let y = G + 1; y <= G + 5; y++) b.set(ex - 1, y, 6, ID.stone_brick);
  b.set(ex - 1, G + 3, 7 - 1, ID.waterwheel_z);
  b.meta = { buildings: [], anchor: [W >> 1, D >> 1], name: 'Cầu Dẫn Nước Khổng Lồ', loot: null, chests: 0 };
  return b;
}

// ---- Vòng Ray Cổ, Hẻm Đá Son (boss 3, kỷ 3): a red-rock hollow with the old loop of rails where Đầu Tàu Ma runs, two
// Ghi Bẫy switch levers and their dead-end spurs (ghosttrack.js), an altar in the middle (the Còi Tàu Ma calls the
// train there), the broken engine shed, a water tower, wrecked wagons and the canyon walls round it. 72 × 64 × 18;
// `meta.anchor` / `meta.lair` is the altar cell.
export function ghostDepot(seed) {
  const W = 72, D = 64, G = 4, H = G + 14, CX = 36, CZ = 32, b = new Build(W, H, D); b.ground = G;
  const r = (a, c, k = 0) => rh(seed + 7349, a, c, k), at = (x, z) => [x + CX, z + CZ];
  const sm = t => t * t * (3 - 2 * t), ridge = (x, z) => { const fx = x / 5, fz = z / 5, x0 = Math.floor(fx), z0 = Math.floor(fz), u = sm(fx - x0), v = sm(fz - z0), h = (a, c) => r(a, c, 9); const a = h(x0, z0) + (h(x0 + 1, z0) - h(x0, z0)) * u, c = h(x0, z0 + 1) + (h(x0 + 1, z0 + 1) - h(x0, z0 + 1)) * u; return a + (c - a) * v; };   // smooth 0..1 noise over 5 m cells
  const { loop, spurs } = ghostCells();
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const lx = x - CX, lz = z - CZ, k = r(x, z);
    for (let y = 0; y < G; y++) b.set(x, y, z, ID.redrock);
    b.set(x, G, z, k < 0.45 ? ID.redsand : k < 0.7 ? ID.gravel : k < 0.85 ? ID.path : ID.redrock);
    // the canyon: ridges of red rock beyond |x| 27 and |z| 28, open to the east and west for the way in
    const ex = Math.abs(lx) - 27, ez = Math.abs(lz) - 28, out = Math.max(ex, ez);
    if (out >= 0 && !(Math.abs(lz) < 6 && ex >= 0 && ez < 0)) {
      const top = G + 1 + Math.floor(Math.min(out + 1, 5) * 0.9 + ridge(x, z) * 7 + r(x, z, 1) * 1.5 + (out > 3 ? 1 : 0));   // a broken ridge, not a wall
      for (let y = G + 1; y <= Math.min(H - 2, top); y++) b.set(x, y, z, y === top && r(x * 3 + y, z, 2) < 0.3 ? ID.redrock_slab : (y + Math.floor(ridge(z, x) * 3)) % 4 === 0 ? ID.xt_sandstone : ID.redrock);   // strata
    } else if (r(x, z, 4) < 0.012 && Math.abs(lx) > 21) b.set(x, G + 1, z, ID.drybush);
  }
  // the rails on a gravel bed (the loop and both spurs), sleepers of planks peeking out of the ballast
  for (const c of [...loop, ...spurs[0].cells, ...spurs[1].cells]) { const [x, z] = at(c.x, c.z); b.set(x, G, z, ID.gravel); b.set(x, G + 1, z, ID[c.id]); }
  // buffer stops at the spur ends, a pile of rock behind (where the derailed train ends up)
  for (const sp of spurs) {
    const e = sp.cells[sp.cells.length - 1], [x, z] = at(e.x, e.z), dz = Math.sign(e.z);
    b.set(x, G + 1, z + dz, ID.black_lacquer); b.set(x, G + 2, z + dz, ID.iron_block);
    for (let k = -2; k <= 2; k++) for (let y = G + 1; y <= G + 3 - Math.abs(k); y++) b.set(x + k, y, z + 2 * dz, ID.redrock);
    const [lx, lz] = at(sp.lever[0], sp.lever[1]); b.set(lx, G, lz, ID.stone_brick); b.set(lx, G + 1, lz, ID.rail_lever);
    for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.set(lx + ox, G, lz + oz, ID.cobble);
  }
  // the altar on a dais of old brick in the middle of the loop
  for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) { const [bx, bz] = at(x, z), d = Math.max(Math.abs(x), Math.abs(z)); b.set(bx, G, bz, d === 3 ? ID.ancient_brick : (x + z) & 1 ? ID.stone_brick : ID.cobble); }
  { const [x, z] = at(0, 0); b.set(x, G + 1, z, ID.altar); }
  for (const [ox, oz] of [[3, 3], [-3, 3], [3, -3], [-3, -3]]) { const [x, z] = at(ox, oz); b.set(x, G + 1, z, ID.lacquer_post); b.set(x, G + 2, z, ID.lantern); }
  // lamp posts at the four bends, outside the track
  for (const [ox, oz] of [[22, -19], [22, 18], [-23, 18], [-23, -19]]) { const [x, z] = at(ox, oz); for (let y = G + 1; y <= G + 4; y++) b.set(x, y, z, ID.black_lacquer); b.set(x, G + 5, z, ID.lantern); }
  // the engine shed (west, outside the loop): three walls of brick half fallen, a sooty pit, a roof beam left
  for (let z = -8; z <= 8; z++) for (let x = -26; x <= -21; x++) {
    const [bx, bz] = at(x, z), wall = z === -8 || z === 8 || (x === -26 && Math.abs(z) > 1); b.set(bx, G, bz, ID.cobble);
    if (!wall) continue; const top = G + 1 + Math.floor(2 + r(bx, bz, 5) * 4 + (z < 0 ? 1 : 0));
    for (let y = G + 1; y <= top; y++) b.set(bx, y, bz, r(bx + y, bz, 6) < 0.25 ? ID.mossy : ID.ancient_brick);
  }
  for (let z = -8; z <= 8; z += 4) { const [bx, bz] = at(-21, z); for (let y = G + 1; y <= G + 6; y++) b.set(bx, y, bz, ID.lacquer_post); }
  for (let z = -8; z <= 2; z++) { const [bx, bz] = at(-21, z); b.set(bx, G + 7, bz, ID.black_lacquer); }
  // the water tower (east, outside the loop): four legs, a tank of planks with brass hoops
  { const [x0, z0] = at(22, -3); for (const [ox, oz] of [[0, 0], [3, 0], [0, 3], [3, 3]]) for (let y = G + 1; y <= G + 6; y++) b.set(x0 + ox, y, z0 + oz, ID.black_lacquer);
    for (let y = G + 7; y <= G + 10; y++) for (let z = z0; z <= z0 + 3; z++) for (let x = x0; x <= x0 + 3; x++) b.set(x, y, z, y === G + 8 ? ID.brass : ID.planks);
    for (let y = G + 11; y <= G + 11; y++) for (let z = z0 + 1; z <= z0 + 2; z++) for (let x = x0 + 1; x <= x0 + 2; x++) b.set(x, y, z, ID.roof_tile_slab); }
  // wrecks: a toppled wagon by each spur, crates and a barrel thrown about
  for (const [ox, oz, s] of [[9, -22, 1], [-10, 21, -1]]) { for (let k = 0; k < 6; k++) { const [x, z] = at(ox + k * s, oz); b.set(x, G + 1, z, k === 0 || k === 5 ? ID.bogey_x : ID.black_lacquer); if (k > 0 && k < 5) b.set(x, G + 2, z, r(x, z, 7) < 0.5 ? ID.planks : ID.lacquer_red); } }
  for (const [ox, oz, id] of [[12, -20, ID.crate], [13, -19, ID.barrel], [-13, 19, ID.crate], [-12, 23, ID.crate], [24, 8, ID.barrel], [-25, 12, ID.crate]]) { const [x, z] = at(ox, oz); b.set(x, G + 1, z, id); }
  b.meta = { buildings: [], anchor: [CX, CZ], lair: [CX, G + 1, CZ], name: 'Vòng Ray Cổ', loot: null, chests: 0 };
  return b;
}
