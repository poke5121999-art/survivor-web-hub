// Ga Cũ and Thành Đá Vỡ rebuilt for generator v8 (owner's review of the M6 sheet: the v7 station read as a heap of red and
// white blocks, the fort as a low square wall). v7 worlds keep the old ones (gen_v7/ruins7.js).
import { hash2 } from './hash.js?v=20261214b';
import { ID } from './blocks.js?v=20261214b';
import { Build, AIR, roof } from './buildings.js?v=20261214b';

const rh = (seed, a, b, c = 0) => hash2(a * 73 + c * 977, b, seed) / 4294967296;
const sqrt = Math.sqrt;

// ---- Ga Cũ ---------------------------------------------------------------------------------------------------------------
// An abandoned halt on the plains, 58 × 24 × 30, read from any side:
//   - the track along x on a gravel bed, rails rusted through in places;
//   - the platform: a raised stone deck 5 wide with a warning edge of alternating yellow and black stripes, cracked, weeds;
//   - the canopy: lacquer posts every 6 m carrying a tiled roof; half of it has come down onto the deck, two posts snapped;
//   - the derailed engine: a rusted steam locomotive lying on its side between the track and the field, boiler, smokebox
//     and chimney horizontal, the cab crushed, its driving wheels (black with rust-red rims) turned to the sky, the tender
//     spilt behind it with its coal;
//   - the station house behind the platform: walls of lacquer and brick with empty windows, the station clock on its gable,
//     its tiled roof collapsed into the room on one side; a counter and a chest inside.
export function oldStation8(seed) {
  const W = 58, D = 30, G = 4, H = G + 20, b = new Build(W, H, D); b.ground = G;
  const r = (a, c, k = 0) => rh(seed + 8113, a, c, k);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { for (let y = 0; y < G; y++) b.set(x, y, z, ID.dirt); b.set(x, G, z, r(x, z) < 0.6 ? ID.grass : ID.path); for (let y = G + 1; y < H; y++) b.set(x, y, z, AIR); }
  // the track at z 12, a gravel bed 3 wide
  const TZ = 12;
  for (let x = 0; x < W; x++) { for (let dz = -1; dz <= 1; dz++) b.set(x, G, TZ + dz, ID.gravel); if (r(x, 7, 1) > 0.12 && !(x > 30 && x < 34)) b.set(x, G + 1, TZ, ID.rail_x); }
  // the platform z 15..19, one block up: stone deck, a stripe edge on the track side, cracked and weedy
  for (let x = 4; x < W - 4; x++) for (let z = 15; z <= 19; z++) {
    b.set(x, G + 1, z, ID.stone_brick); const k = r(x, z, 2);
    if (z === 15) b.set(x, G + 1, z, (x >> 1) & 1 ? ID.gold_trim : ID.black_lacquer);       // the edge stripes, 2 m each
    else if (k < 0.1) b.set(x, G + 1, z, ID.mossy); else if (k < 0.14) b.set(x, G + 1, z, ID.gravel);
    if (k > 0.94 && z > 15) b.set(x, G + 2, z, ID.tallgrass);
  }
  for (let x = 4; x < W - 4; x++) b.set(x, G + 1, 20, ID.stone_brick_slab);
  for (const x of [4, W - 5]) for (let z = 15; z <= 19; z++) b.set(x, G + 1, z, ID.stone_brick_slab);   // ramps at both ends
  // the canopy: posts at z 18, every 6 m, roof at G+7 over z 14..20; east half fallen
  const posts = []; for (let x = 7; x < W - 6; x += 6) posts.push(x);
  posts.forEach((x, i) => {
    const snapped = i === 4 || i === 6, h = snapped ? 2 + (i & 1) : 5;
    for (let y = G + 2; y < G + 2 + h; y++) b.set(x, y, 18, ID.lacquer_post);
    if (!snapped) { b.set(x, G + 6, 17, ID.lacquer_red); b.set(x, G + 6, 19, ID.lacquer_red); }
  });
  for (let x = 5; x < W - 5; x++) for (let z = 14; z <= 21; z++) {
    const fallen = x > 30 && (r(x, z, 3) < 0.75 || x > 42), edge = z === 14 || z === 21;
    if (fallen) { if (r(x, z, 4) < 0.35 && z > 15) b.set(x, G + 2, z, r(x, z, 5) < 0.5 ? ID.roof_tile_slab : ID.roof_tile_stairs_n); continue; }
    b.set(x, G + 7, z, edge ? ID.roof_tile_slab : ID.roof_tile); if (z === 17 || z === 18) b.set(x, G + 8, z, ID.roof_tile_slab);
  }
  for (let x = 5; x <= 30; x += 2) b.set(x, G + 6, 14, ID.lantern);   // a lamp row under the eave
  // the station house x 12..27, z 22..29: brick plinth, lacquer walls with empty windows, clock on the gable
  const hx0 = 12, hx1 = 27, hz0 = 22, hz1 = 29, top = G + 6;
  for (let x = hx0; x <= hx1; x++) for (let z = hz0; z <= hz1; z++) {
    b.set(x, G + 1, z, ID.planks); const wall = x === hx0 || x === hx1 || z === hz0 || z === hz1; if (!wall) continue;
    const corner = (x === hx0 || x === hx1) && (z === hz0 || z === hz1), broken = x > 22 && z === hz1 ? 2 : 0;
    for (let y = G + 2; y <= top - broken; y++) {
      const win = !corner && (y === G + 3 || y === G + 4) && ((x - hx0) % 4 === 2 || (z - hz0) % 4 === 2) && !(z === hz0 && x >= 18 && x <= 20);
      b.set(x, y, z, corner ? ID.lacquer_post : win ? AIR : y === G + 2 ? ID.stone_brick : r(x + y, z, 6) < 0.15 ? ID.mossy : ID.lacquer_red);
    }
  }
  for (let y = G + 2; y <= G + 4; y++) for (let x = 18; x <= 20; x++) b.set(x, y, hz0, y === G + 4 && x !== 19 ? ID.lacquer_red : AIR);   // the door to the platform
  b.set(19, G + 5, hz0 - 1, ID.station); b.set(19, G + 6, hz0 - 1, ID.gold_trim);   // the clock and name board
  // the hip roof, then the east half caved in: its tiles lie in the room
  const rb = new Build(W, H, D); const rtop = roof(rb, hx0, top + 1, hz0, hx1, hz1, 'roof_tile', 1);
  for (let y = top + 1; y <= rtop; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const v = rb.get(x, y, z); if (!v) continue; if (x > 19 + (y - top) && r(x, z + y, 7) < 0.85) { if (x > hx0 && x < hx1 && z > hz0 && z < hz1 && r(x, z, 8) < 0.5) b.set(x, G + 2, z, ID.roof_tile_slab); continue; } b.set(x, y, z, v); }
  for (let z = hz0 + 1; z < hz1; z++) b.set(20, G + 3, z, ID.planks); b.set(21, G + 4, hz0 + 2, ID.planks);   // a roof beam hanging down
  b.set(14, G + 2, hz1 - 1, ID.counter); b.set(15, G + 2, hz1 - 1, ID.counter); b.set(14, G + 2, hz1 - 2, ID.chest); b.set(16, G + 2, hz0 + 1, ID.schedule); b.set(25, G + 2, hz0 + 2, ID.barrel);
  // the derailed locomotive, lying on its side north of the track (z 2..8). Built upright in its own frame (length along x,
  // up = +y, left = +z), then rolled 90° so its top faces -z and its left side faces the sky.
  const L = new Build(16, 7, 5), M = (x, y, z, v) => L.set(x, y, z, v);
  for (let x = 1; x < 11; x++) for (let y = 2; y <= 6; y++) for (let z = 0; z < 5; z++) { const dy = y - 4, dz = z - 2; if (dy * dy + dz * dz <= 5) M(x, y, z, x === 1 ? ID.black_lacquer : x % 3 === 0 ? ID.iron_block : ID.rust_plate); }   // the boiler
  for (let y = 2; y <= 6; y++) for (let z = 0; z < 5; z++) for (let x = 11; x < 15; x++) M(x, y, z, x === 11 || y === 6 ? ID.black_lacquer : z === 0 || z === 4 ? ID.rust_plate : y === 4 ? ID.glass : 0);   // the cab
  M(3, 7 - 1, 2, ID.iron_block); M(6, 7 - 1, 2, ID.brass);   // chimney stub and dome (on the boiler's top)
  for (let x = 0; x < 15; x++) M(x, 1, 2, ID.black_lacquer);   // the frame
  for (const wx of [3, 6, 9]) for (const z of [0, 4]) { M(wx, 1, z, ID.rust_plate); M(wx - 1, 1, z, ID.black_lacquer); M(wx + 1, 1, z, ID.black_lacquer); M(wx, 0, z, ID.black_lacquer); M(wx, 2, z, ID.black_lacquer); }
  M(0, 3, 2, ID.gear_face);   // the smokebox door
  const lx = 8, lz = 9, ly = G + 1;   // rolled: (x, y, z) → (lx + x, ly + (4 - z), lz - y)
  for (let y = 0; y < L.h; y++) for (let z = 0; z < L.d; z++) for (let x = 0; x < L.w; x++) { const v = L.get(x, y, z); if (v) b.set(lx + x, ly + (4 - z), lz - y, v); }
  for (let k = 1; k <= 3; k++) b.set(lx + 3, ly + 2, lz - 6 - k, ID.iron_block);   // the chimney, now lying flat toward the field
  // the wheels turned to the sky: discs over the upturned side (the z = 4 side of the upright engine is now on top at ly+0? no:
  // left side z=4 lands at y = ly + 0; the right side z=0 at ly + 4 faces up) with spokes
  for (const wx of [3, 6, 9]) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const v = dx === 0 && dz === 0 ? ID.brass : (dx === 0 || dz === 0) ? ID.rust_plate : ID.black_lacquer; b.set(lx + wx + dx, ly + 5, lz - 1 + dz, v); }
  // the tender tipped behind it, its coal spilt
  for (let x = 25; x < 30; x++) for (let y = 0; y < 3; y++) for (let z = 4; z <= 7; z++) { const edge = x === 25 || x === 29 || z === 4 || y === 0; if (edge) b.set(x, G + 1 + y, z, y === 0 ? ID.black_lacquer : ID.rust_plate); }
  for (let k = 0; k < 18; k++) { const x = 22 + Math.floor(r(k, 9, 9) * 12), z = 1 + Math.floor(r(k, 10, 9) * 6); b.set(x, G + 1, z, k % 3 ? ID.ore_coal : ID.gravel); }
  b.set(36, G + 1, 10, ID.mine_cart); b.set(37, G + 1, 9, ID.gravel); b.set(31, G + 1, 13, ID.rail_up_e);   // a cart off the rails, a rail kicked up
  // vines and weeds on the walls of the house
  for (let x = hx0 - 1; x <= hx1 + 1; x += 3) if (r(x, 11, 10) < 0.6) for (let y = G + 2; y <= G + 2 + Math.floor(r(x, 12, 10) * 3); y++) if (!b.get(x, y, hz1 + 1) || b.get(x, y, hz1 + 1) === AIR) b.set(x, y, hz1 + 1, ID.vine);
  b.meta = { buildings: [], anchor: [W >> 1, D >> 1], loot: 'old_station', name: 'Ga Cũ', chests: 1 };
  return b;
}

// ---- Thành Đá Vỡ ---------------------------------------------------------------------------------------------------------
// A red sandstone fort on the hills, 74 × 40 × 74: a curtain wall three thick and 12 high with a wall walk and crenellations,
// breached on its fallen side; four corner towers (octagons 11 wide) 20–25 high with arrow slits and battlements, one
// broken down; a gatehouse on the south with two flanking towers and a round arch over the passage, a portcullis half down;
// a central keep 20 × 20 and 28 high with floors, windows and a banner, one corner fallen; rubble mounds, moss and vines.
export function fortressRuin8(seed) {
  const W = 74, G = 6, H = G + 32, b = new Build(W, H, W), C = W >> 1; b.ground = G;
  const r = (a, c, k = 0) => rh(seed + 8229, a, c, k), fall = hash2(1, 2, seed + 8230) & 3;
  const side = (x, z) => [x, W - 1 - z, W - 1 - x, z][fall] / W;   // 0 on the fallen side
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) { for (let y = 0; y < G; y++) b.set(x, y, z, ID.redrock); b.set(x, G, z, r(x, z) < 0.55 ? ID.xt_paving : r(x, z, 1) < 0.5 ? ID.redsand : ID.grass); for (let y = G + 1; y < H; y++) b.set(x, y, z, AIR); }
  const mat = (x, y, z) => { const k = r(x * 7 + y, z, 1); return k < 0.14 ? ID.mossy : k < 0.55 ? ID.xt_brick : k < 0.85 ? ID.xt_sandstone : ID.redrock; };
  // a wall cell to height top, broken lower on the fallen side, with a merlon on every other cell along its crest
  const col = (x, z, top, crest = true, whole = false) => {
    const s = side(x, z), cut = whole ? 0 : s < 0.22 ? Math.floor((0.22 - s) / 0.22 * (top - G - 2) * (0.6 + r(x, z, 2) * 0.6)) : r(x, z, 3) < 0.06 ? 2 : 0, lim = top - cut;
    for (let y = G + 1; y <= lim; y++) b.set(x, y, z, mat(x, y, z));
    if (!cut && crest && (x + z) % 2 === 0) b.set(x, top + 1, z, ID.xt_carved);
    return lim;
  };
  const WALL = G + 12, T0 = 6, T1 = W - 7;   // the curtain runs between the tower centres
  for (let i = T0; i <= T1; i++) for (let t = 0; t < 3; t++) {
    const outer = t === 0;
    for (const [x, z] of [[i, T0 - 1 + t], [i, T1 + 1 - t], [T0 - 1 + t, i], [T1 + 1 - t, i]]) { const lim = col(x, z, WALL, outer); if (!outer && lim >= WALL) b.set(x, WALL + 1, z, AIR); }
  }
  // arrow slits in the curtain
  for (let i = T0 + 4; i < T1 - 3; i += 5) for (const [x, z] of [[i, T0 - 1], [i, T1 + 1], [T0 - 1, i], [T1 + 1, i]]) for (let y = G + 6; y <= G + 8; y++) if (b.get(x, y, z) && b.get(x, y, z) !== AIR) b.set(x, y, z, AIR);
  // corner towers: octagons of radius 5.5, hollow, floors every 7, slits, battlements; one corner tower broken down
  const towers = [[T0, T0], [T1, T0], [T0, T1], [T1, T1]];
  const brokenAt = towers.findIndex(([tx, tz]) => side(tx, tz) < 0.2);   // one corner tower on the fallen side is down to a stump
  towers.forEach(([tx, tz], i) => {
    const h = G + 20 + (hash2(i, 4, seed) % 6), broke = i === brokenAt;
    for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) {
      const oct = Math.max(Math.abs(dx), Math.abs(dz), (Math.abs(dx) + Math.abs(dz)) * 0.72); if (oct > 5.6) continue;
      const x = tx + dx, z = tz + dz, wall = oct > 4.4;
      if (wall) { const lim = col(x, z, broke ? G + 12 + Math.floor(r(x, z, 5) * 5) : h, true, !broke); if (!broke && (dx === 0 || dz === 0) && lim >= h) for (const yy of [G + 9, G + 16]) { b.set(x, yy, z, AIR); b.set(x, yy + 1, z, AIR); } }
      else { for (let y = G + 1; y <= h; y++) b.set(x, y, z, AIR); for (const fy of [G + 7, G + 14]) if (!broke || fy < G + 10) b.set(x, fy, z, ID.planks); }
    }
    if (!broke) { b.set(tx, h + 1, tz, ID.lacquer_post); b.set(tx, h + 2, tz, ID.lacquer_post); b.set(tx, h + 3, tz, ID.banner_x); }
  });
  // the gatehouse on the south (z = T1): two towers 7 wide and 18 high either side of a passage 5 wide under a round arch
  const gz = T1, ga = G + 18;
  for (const sx of [-1, 1]) for (let dz = -4; dz <= 3; dz++) for (let dx = 0; dx < 7; dx++) {
    const x = C + sx * (4 + dx), z = gz + dz, edge = dx === 0 || dx === 6 || dz === -4 || dz === 3;
    if (edge) col(x, z, ga, true); else for (let y = G + 1; y <= ga; y++) b.set(x, y, z, AIR);
  }
  for (let dz = -4; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
    const x = C + dx, z = gz + dz, archTop = G + 7 + Math.floor(sqrt(Math.max(0, 9 - dx * dx)) * 0.9);
    for (let y = G + 1; y <= G + 13; y++) b.set(x, y, z, y <= archTop && Math.abs(dx) <= 2 ? AIR : mat(x, y, z));
    if (Math.abs(dx) <= 2) b.set(x, archTop + 1, z, dz === 3 || dz === -4 ? ID.xt_carved : mat(x, archTop + 1, z));
    if ((dx + dz) % 2 === 0 && (dz === 3 || dz === -4)) b.set(x, G + 14, z, ID.xt_carved);
  }
  for (let dx = -2; dx <= 2; dx++) for (let y = G + 5; y <= G + 8; y++) if ((dx & 1) === 0 || y === G + 6) b.set(C + dx, y, gz - 1, ID.fence_post);   // the portcullis, half down
  for (let dz = -4; dz <= 3; dz++) for (let dx = -2; dx <= 2; dx++) b.set(C + dx, G, gz + dz, ID.xt_paving);
  // the keep: 20 × 20, 28 high, floors at +8 and +16, windows, a stair, the corner on the fallen side broken away
  const k0 = C - 10, k1 = C + 9, KH = G + 28;
  for (let z = k0; z <= k1; z++) for (let x = k0; x <= k1; x++) {
    const edge = x === k0 || x === k1 || z === k0 || z === k1, cornerFall = side(x, z) < 0.42 && (x - k0) + (k1 - z) < 12 + Math.floor(r(x, z, 6) * 4);
    if (edge) {
      const lim = cornerFall ? G + 6 + Math.floor(r(x, z, 7) * 8) : KH;
      for (let y = G + 1; y <= lim; y++) { const win = (y % 8 === 4 || y % 8 === 5) && (x + z) % 5 === 0 && y > G + 2; b.set(x, y, z, win ? AIR : mat(x, y, z)); }
      if (!cornerFall && (x + z) % 2 === 0) b.set(x, KH + 1, z, ID.xt_carved);
    } else { b.set(x, G + 1, z, ID.xt_paving); for (const fy of [G + 8, G + 16]) if (!cornerFall && r(x, z, fy) > 0.08) b.set(x, fy, z, ID.planks); }
  }
  for (let y = G + 1; y <= G + 5; y++) for (let x = C - 2; x <= C + 1; x++) b.set(x, y, k1, y === G + 5 && (x === C - 2 || x === C + 1) ? ID.xt_carved : AIR);   // the keep door
  for (let i = 0; i < 15; i++) { const y = G + 1 + i, x = k1 - 2, z = k0 + 2 + i; if (z < k1) { b.set(x, y, z, ID.xt_brick); b.set(x - 1, y, z, ID.xt_brick); for (let yy = y + 1; yy <= y + 3; yy++) { if (yy === G + 8 || yy === G + 16) { b.set(x, yy, z, AIR); b.set(x - 1, yy, z, AIR); } } } }
  for (const [x, z] of [[C, k0 - 1], [k1 + 1, C]]) for (let y = G + 18; y <= G + 23; y++) b.set(x, y, z, y === G + 18 ? ID.gold_trim : ID.banner_x);   // banners down the keep
  // rubble mounds inside and outside the breach, moss, vines down the walls
  for (let k = 0; k < 360; k++) {
    const x = 2 + Math.floor(r(k, 9, 4) * (W - 4)), z = 2 + Math.floor(r(k, 10, 4) * (W - 4)); if (x > k0 && x < k1 && z > k0 && z < k1) continue;
    let y = G + 1; while (y < H - 1 && b.get(x, y, z) && b.get(x, y, z) !== AIR) y++; if (y > G + 3 && side(x, z) > 0.3) continue;
    b.set(x, y, z, [ID.xt_brick, ID.cobble, ID.gravel, ID.mossy, ID.xt_sandstone, ID.redsand][k % 6]); if (side(x, z) < 0.25 && r(k, 11, 4) < 0.6) b.set(x, y + 1, z, ID.xt_brick_slab);
  }
  for (let k = 0; k < 160; k++) {   // vines: down the outer face of a wall from near its top
    const x = Math.floor(r(k, 12, 5) * W), z = Math.floor(r(k, 13, 5) * W); if (b.get(x, G + 2, z) && b.get(x, G + 2, z) !== AIR) continue;
    let hit = -1; for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let t = -1; for (let y = H - 1; y > G; y--) { const v = b.get(x + ox, y, z + oz); if (v && v !== AIR && v !== ID.vine) { t = y; break; } } hit = Math.max(hit, t); }
    if (hit < G + 5) continue; const n = 3 + Math.floor(r(k, 14, 5) * (hit - G - 3)); for (let y = hit; y > hit - n && y > G; y--) b.set(x, y, z, ID.vine);
  }
  b.set(C + 5, G + 9, C - 5, ID.chest); b.set(k0 + 2, G + 1, k1 - 2, ID.chest); b.set(T1 - 1, G + 8, T0 + 1, ID.chest);
  b.set(C - 5, G + 9, C + 4, ID.torch); b.set(C + 4, G + 2, C + 4, ID.xt_jar); b.set(C - 6, G + 2, C - 6, ID.barrel);
  b.meta = { buildings: [], anchor: [C, C], loot: 'fortress_ruin', name: 'Thành Đá Vỡ', chests: 3, mobs: [{ mob: 'mob_rustbot', at: [C, G + 1, C + 14], r: 22, max: 3 }] };
  return b;
}
