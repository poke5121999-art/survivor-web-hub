// Structures of generator v8 (M7, kỷ 4; CONTENT §13, PROGRESSION §6): Đảo Trời (sky_island) and the big one with the storm
// arena of Phượng Bão (sky_arena), the Đá Dịch Chuyển gate on the ground under an island (sky_gate), Thành Chìm
// (sunken_city) and Xác Khí Cầu (wreck_airship). Builds are placed by structures.js like every ruin: `meta.anchor` is the
// local cell on the zone centre, `b.ground` the local y that lands on the zone height.
// Generator rule: only integer hashes, value noise, + - * / floor and sqrt, so every engine builds the same bytes.
import { hash2 } from './hash.js?v=20261223a';
import { value2 } from './noise.js?v=20261223a';
import { ID } from './blocks.js?v=20261223a';
import { Build, AIR } from './buildings.js?v=20261223a';

const rh = (seed, a, b, c = 0) => hash2(a * 73 + c * 977, b, seed) / 4294967296;
const sqrt = Math.sqrt;

// ---- Đảo Trời -------------------------------------------------------------------------------------------------------------
// An island is a union of discs (lobes). Its top is grass on dirt with a gentle swell; its underside is a deliberate rock
// cone: strata of stone, limestone and Đá Mây that taper to a point, ringed by a mossy lip and hung with stalactite spikes
// and vines, so it reads as a floating mountain turned upside down, never as a sheet of loose dirt.
//   lobes: [{ x, z, r }] in local cells; depth: cone depth below the top; deco: 14 cells of air above the top for trees.
function islandCore(seed, W, Dd, lobes, depth) {
  const TOP = 14, G = depth + 6, H = G + TOP, b = new Build(W, H, Dd); b.ground = G;
  const r = (a, c, k = 0) => rh(seed, a, c, k), S = seed & 0xffff;
  const top = new Int16Array(W * Dd).fill(-1), qOf = new Float32Array(W * Dd).fill(9);
  for (let z = 0; z < Dd; z++) for (let x = 0; x < W; x++) {
    let q = 9; for (const L of lobes) { const dx = x - L.x, dz = z - L.z, re = L.r * (0.9 + 0.22 * value2(x / 7, z / 7, S + 11)); q = Math.min(q, sqrt(dx * dx + dz * dz) / re); }
    qOf[z * W + x] = q; if (q >= 1) continue;
    const t = G + Math.floor((1 - q * q) * 2.2 + value2(x / 9, z / 9, S + 12) * 1.4) - (q > 0.9 ? 1 : 0);
    const u = 1 - q, cone = 3 + Math.floor(depth * u * sqrt(u) + value2(x / 4, z / 4, S + 13) * 2.5);
    let bottom = t - cone; if (q < 0.88 && r(x, z, 1) < 0.07) bottom -= 3 + Math.floor(r(x, z, 2) * 8);   // stalactite spikes
    bottom = Math.max(1, bottom); top[z * W + x] = t;
    for (let y = bottom; y <= t; y++) {
      let v;
      if (y === t) v = ID.grass; else if (y >= t - 2) v = ID.dirt;
      else if (y === t - 3 && q > 0.7) v = ID.mossy;                                           // the mossy lip under the rim
      else if (y <= bottom + 1) v = r(x + y, z, 3) < 0.5 ? ID.cloudstone : ID.mossy;           // drips at the underside
      else { const band = ((y + Math.floor(value2(x / 11, z / 11, S + 14) * 3)) % 9 + 9) % 9; v = band < 2 ? ID.cloudstone : band < 4 ? ID.limestone : band < 5 ? ID.granite : band < 7 ? ID.stone : ID.slate; }
      b.set(x, y, z, v);
    }
  }
  // vines hang off the rim, down the face of the cone
  for (let z = 1; z < Dd - 1; z++) for (let x = 1; x < W - 1; x++) {
    const q = qOf[z * W + x]; if (q < 1 || q > 1.15 || r(x, z, 4) > 0.42) continue;
    let ty = -1; for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ty = Math.max(ty, top[(z + oz) * W + x + ox]); if (ty < 0) continue;
    const n = 2 + Math.floor(r(x, z, 5) * 6); for (let k = 1; k <= n; k++) b.set(x, ty - k, z, ID.vine);
  }
  // grass, flowers, a few low trees on the top
  for (let z = 0; z < Dd; z++) for (let x = 0; x < W; x++) {
    const t = top[z * W + x]; if (t < 0 || b.get(x, t + 1, z)) continue; const k = r(x, z, 6);
    if (k < 0.22) b.set(x, t + 1, z, k < 0.03 ? ID.flower_blue : k < 0.05 ? ID.flower_yellow : ID.tallgrass);
  }
  return { b, top, qOf, G, H };
}
// a small wind-bent tree (log and a flat crown of leaves) at local (x, z) on top of the island
function skyTree(b, top, W, x, z, seed) {
  const t = top[z * W + x]; if (t < 0) return; const h = 4 + (hash2(x, z, seed) % 3);
  for (let y = 1; y <= h; y++) b.set(x + (y > h - 2 ? 1 : 0), t + y, z, ID.log);
  for (let dz = -2; dz <= 2; dz++) for (let dx = -3; dx <= 3; dx++) { if (dx * dx + dz * dz * 2 > 10) continue; b.set(x + 1 + dx, t + h + 1, z + dz, ID.leaves); if (dx * dx + dz * dz < 4) b.set(x + 1 + dx, t + h + 2, z + dz, ID.leaves); }
}
// the sky shrine: a stone dais, four lacquer posts, a jade roof, the Đá Dịch Chuyển in the middle, a chest and lanterns.
// Returns the local cell a traveller stands on when the waystone brings them up.
function skyShrine(b, x, y, z) {
  for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { b.set(x + dx, y, z + dz, Math.abs(dx) === 3 || Math.abs(dz) === 3 ? ID.ancient_brick : ID.stone_brick); for (let k = 1; k <= 7; k++) b.set(x + dx, y + k, z + dz, AIR); }
  for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { for (let k = 1; k <= 4; k++) b.set(x + dx, y + k, z + dz, ID.lacquer_post); b.set(x + dx, y + 5, z + dz, ID.lantern); }
  for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) b.set(x + dx, y + 6, z + dz, Math.abs(dx) === 3 || Math.abs(dz) === 3 ? ID.jade_tile_slab : ID.jade_tile);
  b.set(x, y + 7, z, ID.jade_tile_slab);
  b.set(x, y + 1, z, ID.sky_waystone); b.set(x + 2, y + 1, z, ID.chest); b.set(x - 2, y + 1, z + 1, ID.pot);
  return [x, y + 1, z - 2];
}

// small islands (24–60 m): one to three lobes, a sky shrine with its waystone and a chest; `wreck` sets a broken piece of an
// airship on its back (the first island of a world)
export function skyIsland(seed, n, R, wreck = false) {
  const s = seed + 7001 + n * 131, lobes = [{ x: 0, z: 0, r: R }];
  const nl = 1 + (hash2(n, 3, s) % 3);
  for (let k = 0; k < nl; k++) { const a = rh(s, k, 4), d = R * (0.55 + 0.25 * rh(s, k, 5)), cx = Math.round(d * (a < 0.25 ? 1 : a < 0.5 ? -1 : 0.3)), cz = Math.round(d * (a >= 0.5 && a < 0.75 ? 1 : a >= 0.75 ? -1 : -0.4)); lobes.push({ x: cx, z: cz, r: Math.round(R * (0.45 + 0.2 * rh(s, k, 6))) }); }
  let x0 = 0, x1 = 0, z0 = 0, z1 = 0; for (const L of lobes) { x0 = Math.min(x0, L.x - L.r); x1 = Math.max(x1, L.x + L.r); z0 = Math.min(z0, L.z - L.r); z1 = Math.max(z1, L.z + L.r); }
  const pad = 5, W = x1 - x0 + 2 * pad, Dd = z1 - z0 + 2 * pad, ox = pad - x0, oz = pad - z0;
  for (const L of lobes) { L.x += ox; L.z += oz; }
  const depth = Math.round(R * 1.2) + 6, { b, top, G } = islandCore(s, W, Dd, lobes, depth);
  const C = [ox, oz], st = skyShrine(b, ox, top[oz * W + ox] >= 0 ? Math.max(G, top[oz * W + ox]) : G, oz);
  for (let k = 0; k < 3; k++) { const L = lobes[k % lobes.length], tx = L.x + Math.round((rh(s, k, 7) - 0.5) * L.r), tz = L.z + Math.round((rh(s, k, 8) - 0.5) * L.r); if (Math.abs(tx - ox) > 5 || Math.abs(tz - oz) > 5) skyTree(b, top, W, tx, tz, s + k); }
  if (wreck) { const L = lobes[lobes.length - 1], t = top[L.z * W + L.x]; if (t >= 0 && (Math.abs(L.x - ox) > 9 || Math.abs(L.z - oz) > 9)) wreckPiece(b, L.x - 6, t + 1, L.z - 3, s); }
  b.meta = { buildings: [], anchor: C, loot: 'sky_island', name: 'Đảo Trời', chests: 1, shrine: st, depth, R };
  return b;
}

// the storm arena: one big island (radius 27) with a level floor of radius 19 in the middle (stone and Đá Mây in rings, a
// gold ring round a Đá Mây seal under the altar (black lacquer there read as a hole in the floor: m7-sky sheet), a broken kerb, six broken pillars with lanterns, the altar), the roc's nest of logs on the north rim, and a lobe to the east
// that carries the sky shrine with the waystone; nothing walls the edge, so a gust of wind can throw a player off.
export const ARENA = { R: 27, FLOOR: 19, LOBE: 11 };
export function stormArena(seed) {
  const s = seed + 7301, R = ARENA.R, FR = ARENA.FLOOR, pad = 6, W = 2 * R + 2 * pad + 2 * ARENA.LOBE + 6, Dd = 2 * R + 2 * pad + 1, C = R + pad;
  const lobes = [{ x: C, z: C, r: R }, { x: C + R + 8, z: C + 2, r: ARENA.LOBE }];
  const depth = 42, { b, top, G } = islandCore(s, W, Dd, lobes, depth), r = (a, c, k = 0) => rh(s, a, c, k);
  // the floor (M8: it was plain white Đá Mây with grey rings, and the red, blue and yellow telegraphs washed out on it):
  // carved grey stone, worn to cobble and moss toward the rim, cracked in a few long lines from the edge; two dark slate
  // bands with jade wind-runes; six pale Đá Mây inlays that spiral out from the gold centre like wind; level throughout
  const soft = (x, z, k, sc) => { const gx = Math.floor(x / sc), gz = Math.floor(z / sc), fx = x / sc - gx, fz = z / sc - gz, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz), a = r(gx, gz, k), q = r(gx + 1, gz, k), c = r(gx, gz + 1, k), e = r(gx + 1, gz + 1, k); return a + (q - a) * sx + (c - a) * sz + (a - q - c + e) * sx * sz; };
  // angles as a 'diamond angle' 0..4 round the centre (only + - * /: every engine draws the same floor; no Math.atan2/sin)
  const dia = (x, z) => (z >= 0 ? (x >= 0 ? z / (x + z || 1) : 1 - x / (z - x)) : (x < 0 ? 2 - z / (-x - z) : 3 + x / (x - z)));
  const cracks = []; for (let k = 0; k < 7; k++) cracks.push([r(k, 3, 20) * 4, 5 + r(k, 4, 20) * 7]);   // [diamond angle, length in from the rim]
  const floorAt = (x, z, d, a) => {   // a: the diamond angle of the spot
    if (d < 1.9) return ID.cloudstone;
    if (d < 2.9) return ID.gold_trim;
    const band = (d >= 6.2 && d < 8.0) || (d >= 13.4 && d < 15.2), sec = a * 4, nr = Math.round(sec);
    if (band) return (nr & 1) === 0 && Math.abs(sec - nr) * d < (d < 9 ? 1.4 : 1.9) ? ID.jade_tile : ID.slate;   // jade wind-runes in the dark bands
    const u = a * 1.5 - d * 0.062, arm = u - Math.floor(u), w = 0.5 / Math.max(d, 1) + 0.02;   // six spiral arms, about one block wide
    if (d > 3.4 && d < 18 && (arm < w || arm > 1 - w)) return ID.cloudstone;
    for (const [ca, cl] of cracks) { let da = a - ca; if (da > 2) da -= 4; if (da < -2) da += 4; if (d > FR - cl && Math.abs(da) * d < 0.32 + 0.3 * r(Math.floor(d), 7, 22)) return ID.gravel; }
    const wear = soft(x, z, 21, 4) + (d / FR) * 0.45;
    return wear > 1.15 ? ID.mossy : wear > 0.98 ? ID.cobble : ID.stone_brick;
  };
  for (let z = 0; z < Dd; z++) for (let x = 0; x < W; x++) {
    const dx = x - C, dz = z - C, d = sqrt(dx * dx + dz * dz); if (d > FR + 2.5) continue;
    for (let y = G - 3; y <= G + 6; y++) if (y > G) { const v = b.get(x, y, z); if (v && v !== ID.vine) b.set(x, y, z, AIR); } else if (!b.get(x, y, z)) b.set(x, y, z, y === G ? ID.stone_brick : ID.stone);
    if (d <= FR) { b.set(x, G, z, floorAt(x, z, d, dia(dx, dz))); b.set(x, G + 1, z, AIR); }
    else if (d <= FR + 1) { b.set(x, G, z, r(x, z, 3) < 0.3 ? ID.mossy : ID.ancient_brick); if (r(x, z, 2) < 0.45) b.set(x, G + 1, z, r(x, z, 4) < 0.3 ? ID.cobble_slab : ID.stone_brick_slab); }
    else b.set(x, G, z, ID.grass);
  }
  for (let z = 0; z < Dd; z++) for (let x = 0; x < W; x++) { const t = top[z * W + x], dx = x - C, dz = z - C; if (t >= 0 && dx * dx + dz * dz <= (FR + 2.5) * (FR + 2.5)) top[z * W + x] = G; }
  b.set(C, G + 1, C, ID.altar);
  for (const [ox, oz] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) b.set(C + ox, G, C + oz, ID.gold_trim);
  // six broken pillars just outside the kerb
  const PIL = [[21, 0], [10, 18], [-11, 18], [-21, 0], [-10, -18], [11, -18]];
  PIL.forEach(([px, pz], i) => { const h = 3 + (hash2(i, 9, s) % 6), ox = Math.sign(px) || 1, oz = Math.sign(pz) || 1;
    // a short (broken) pillar's fallen drums lie beside it, outside the kerb
    if (h < 6) for (let k = 2; k <= 4; k++) { const fx = C + px + ox * k, fz = C + pz + oz * (k >> 1), t = top[fz * W + fx]; if (t >= 0 && (fx - C) * (fx - C) + (fz - C) * (fz - C) > (FR + 1.5) * (FR + 1.5)) b.set(fx, t + 1, fz, k === 4 ? ID.stone_brick_slab : ID.stone_brick); }
    for (let y = 1; y <= h; y++) for (const [ax, az] of [[0, 0], [1, 0], [0, 1], [1, 1]]) b.set(C + px + ax, G + y, C + pz + az, y === h && (ax + az) % 2 ? AIR : ID.stone_brick); if (h > 5) b.set(C + px, G + h + 1, C + pz, ID.lantern); else b.set(C + px + 1, G + 1, C + pz - 1, ID.stone_brick_slab); });
  // the nest on the north rim: a ring of logs and straw with feathers of snow-white wool (snow) and one big egg of cloudstone
  for (let z = -4; z <= 4; z++) for (let x = -5; x <= 5; x++) { const d = sqrt(x * x + z * z * 1.4); if (d > 5.2) continue; const nx = C + x, nz = C - 23 + z, t = top[nz * W + nx]; if (t < 0) continue; if (d > 3.4) { b.set(nx, t + 1, nz, (x + z) & 1 ? ID.log : ID.thatch); if (d > 4.4 && r(nx, nz, 3) < 0.6) b.set(nx, t + 2, nz, ID.log); } else b.set(nx, t + 1, nz, ID.thatch); }
  { const t = top[(C - 23) * W + C]; if (t >= 0) { b.set(C, t + 2, C - 23, ID.cloudstone); b.set(C + 1, t + 2, C - 23, ID.snow); b.set(C, t + 3, C - 23, ID.cloudstone); } }
  // the shrine on the east lobe, joined by a stone path
  const L = lobes[1], sy = Math.max(G, top[L.z * W + L.x]), st = skyShrine(b, L.x, sy, L.z);
  for (let x = C + FR + 1; x < L.x - 3; x++) for (let dz = -1; dz <= 1; dz++) { if (top[(C + dz) * W + x] >= 0 || x > C + R - 4) { for (let y = sy - 3; y < sy; y++) if (!b.get(x, y, C + dz)) b.set(x, y, C + dz, ID.stone); b.set(x, sy, C + dz, dz ? ID.ancient_brick : ID.stone_brick); for (let y = sy + 1; y <= sy + 4; y++) b.set(x, y, C + dz, AIR); } }
  for (let k = 0; k < 4; k++) { const a = [[-15, 22], [16, 21], [-22, -12], [14, -22]][k]; skyTree(b, top, W, C + a[0], C + a[1], s + k); }
  b.meta = { buildings: [], anchor: [C, C], lair: [C, G + 1, C], loot: 'sky_arena', name: 'Đấu Trường Mây', chests: 1, shrine: st, depth, R: R + 8 + ARENA.LOBE, floor: FR };
  return b;
}

// the gate on the ground: a round plinth with the Đá Dịch Chuyển, four lantern posts and two broken arches; `pad` is where
// a traveller lands when coming down
export function skyGate(seed) {
  const W = 15, G = 3, H = G + 9, b = new Build(W, H, W), C = W >> 1; b.ground = G;
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
    const dx = x - C, dz = z - C, d = sqrt(dx * dx + dz * dz); if (d > 6.6) continue;
    for (let y = 0; y < G; y++) b.set(x, y, z, ID.stone); b.set(x, G, z, d > 5.6 ? ID.ancient_brick : d < 2 ? ID.cloudstone : ID.stone_brick);
    for (let y = G + 1; y < H; y++) b.set(x, y, z, AIR);
  }
  b.set(C, G + 1, C, ID.sky_waystone);
  for (const [dx, dz] of [[-5, -2], [5, -2], [-5, 2], [5, 2]]) { for (let y = 1; y <= 3; y++) b.set(C + dx, G + y, C + dz, ID.lacquer_post); b.set(C + dx, G + 4, C + dz, ID.lantern); }
  for (const sx of [-1, 1]) for (let y = 1; y <= 6; y++) { b.set(C + sx * 3, G + y, C - 5, y < 6 - (sx > 0 ? 2 : 0) ? ID.stone_brick : AIR); }
  for (let x = C - 3; x <= C + 1; x++) b.set(x, G + 6, C - 5, ID.stone_brick_slab);
  b.meta = { buildings: [], anchor: [C, C], name: 'Đá Dịch Chuyển', pad: [C, G + 1, C + 2] };
  return b;
}

// ---- Xác Khí Cầu ----------------------------------------------------------------------------------------------------------
// A crashed airship on the grass, nose down: the long envelope of patched canvas split open on its ribs and slumped to one
// side, the gondola of planks and brass cracked off under it, the propeller snapped, the broken Lõi Neo in its cradle in
// the cabin with the chest beside it, a trail of debris and burnt ground behind. About 36 × 16 × 18.
function envelope(b, x0, y0, z0, L, R, seed, tear) {   // a long cigar of canvas on rusted ribs, nose down, torn open on top
  for (let i = 0; i < L; i++) {
    const u = (i - L * 0.45) / (L * 0.55), rr = R * sqrt(Math.max(0, 1 - u * u * (u > 0 ? 1 : 0.7))), tilt = Math.floor((i - L * 0.3) * 0.12);   // blunt nose, tapered tail; the stern higher
    if (rr < 0.8) continue;
    for (let dy = -Math.ceil(rr); dy <= Math.ceil(rr); dy++) for (let dz = -Math.ceil(rr); dz <= Math.ceil(rr); dz++) {
      const e = (dy * dy + dz * dz) / (rr * rr); if (e > 1) continue;
      const y = y0 + dy + tilt, z = z0 + dz; if (y < y0 - R + 1) continue;   // flattened where it lies on the ground
      if (e < 0.55 && !(dy < -rr + 2)) continue;                            // hollow inside, the belly kept
      const rib = i % 4 === 0;
      if (dy > 0 && tear(i, dz) && !rib) continue;                          // torn open along the top: the ribs show
      b.set(x0 + i, y, z, rib ? ID.rust_plate : ID.balloon_cloth);
    }
  }
  // tail fins: one up, two to the sides, canvas on a rust frame
  const tx = x0 + L - 4, ty = y0 + Math.floor((L * 0.7) * 0.12);
  for (let k = 0; k < 5; k++) for (let j = 0; j <= 4 - (k >> 1); j++) { b.set(tx + k - 1, ty + R + j, z0, j === 0 || k === 4 ? ID.rust_plate : ID.balloon_cloth); b.set(tx + k - 1, ty, z0 + R + j, ID.balloon_cloth); b.set(tx + k - 1, ty, z0 - R - j, ID.balloon_cloth); }
}
function wreckPiece(b, x, y, z, seed) {   // a broken stern section for a sky island: a strip of envelope, a rib and a propeller
  envelope(b, x, y + 3, z + 3, 12, 3, seed, (i, dz) => i > 3 && Math.abs(dz) < 2);
  for (let i = 0; i < 4; i++) b.set(x + 12 + i, y + 2, z + 3, ID.planks);
  for (let k = -2; k <= 2; k++) { b.set(x + 15, y + 2 + k, z + 3, ID.brass); b.set(x + 15, y + 2, z + 3 + k, ID.brass); }
}
export function airshipWreck(seed) {
  const W = 38, D = 20, G = 3, H = G + 14, b = new Build(W, H, D); b.ground = G;
  const r = (a, c, k = 0) => rh(seed + 7501, a, c, k);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { for (let y = 0; y < G; y++) b.set(x, y, z, ID.dirt); const k = r(x, z); b.set(x, G, z, k < 0.25 && x > 22 ? ID.gravel : k < 0.4 && x > 26 ? ID.dirt : ID.grass); }
  // the envelope, 28 long, radius 5, nose buried at x 3, torn open over its back half
  envelope(b, 2, G + 5, 9, 30, 5, seed, (i, dz) => i > 11 && i < 21 && Math.abs(dz) < 2 + (i % 3));
  for (let i = 12; i < 22; i += 4) for (let k = 0; k < 3; k++) b.set(2 + i, G + 1 + k, 3 - (k >> 1), ID.rust_plate);   // ribs sprung out on the low side
  // the gondola: a boat-shaped cabin of planks and black lacquer under the envelope, cracked in two
  const gx0 = 9, gx1 = 25, gz = 13;
  for (let x = gx0; x <= gx1; x++) {
    if (x === 17) continue;                                                   // the crack
    const w = x < gx0 + 2 || x > gx1 - 2 ? 1 : 2, tilt = x > 17 ? 1 : 0;
    for (let dz = -w; dz <= w; dz++) { b.set(x, G + 1 + tilt, gz + dz, ID.planks); if (Math.abs(dz) === w) { b.set(x, G + 2 + tilt, gz + dz, ID.black_lacquer); if (x % 3 === 0) b.set(x, G + 3 + tilt, gz + dz, ID.lacquer_post); } }
    b.set(x, G + 1, gz + w + 1, x % 4 === 0 ? ID.brass : 0);
  }
  for (let x = gx0 + 2; x < 17; x++) for (let dz = -1; dz <= 1; dz++) b.set(x, G + 4, gz + dz, ID.black_lacquer_slab);   // a scrap of the cabin roof
  // the broken Lõi Neo in its brass cradle, the chest, a lantern on its side
  b.set(13, G + 2, gz, ID.brass); b.set(13, G + 3, gz, ID.glass); b.set(12, G + 2, gz, ID.gear_face); b.set(14, G + 2, gz - 1, ID.chest); b.set(20, G + 3, gz + 1, ID.lantern);
  // the snapped propeller at the stern: a hub and three blades, one buried
  const px = 29, py = G + 4, pz = 13; b.set(px, py, pz, ID.brass); b.set(px - 1, py, pz, ID.rust_plate); b.set(px - 2, py, pz, ID.rust_plate);
  for (let k = 1; k <= 3; k++) { b.set(px, py + k, pz, ID.planks); b.set(px, py - k, pz + k, ID.planks); }
  for (let k = 1; k <= 2; k++) b.set(px, py, pz - k, ID.planks);
  // debris trail and scorched ground behind (toward +x)
  for (let k = 0; k < 40; k++) { const x = 26 + Math.floor(r(k, 1, 2) * 11), z = 3 + Math.floor(r(k, 2, 2) * 14); b.set(x, G, z, r(k, 3, 2) < 0.5 ? ID.gravel : ID.basalt); if (r(k, 4, 2) < 0.35) b.set(x, G + 1, z, [ID.planks, ID.rust_plate, ID.balloon_cloth, ID.brass, ID.planks_slab][k % 5]); }
  b.meta = { buildings: [], anchor: [W >> 1, D >> 1], loot: 'wreck_airship', name: 'Xác Khí Cầu', chests: 1 };
  return b;
}

// ---- Thành Chìm -------------------------------------------------------------------------------------------------------------
// A drowned city on the bed of a lake or the sea, 72 × 72: streets of old paving on a grid, houses of ancient brick and
// sandstone broken to different heights (a tower or two breaks the surface), a domed temple in the middle with the chest
// that keeps Bản Đồ Gió, colonnades, a sunk boat, Đèn Đáy Biển on posts along the streets and in doorways so it glows in
// the green dark. Every cell between the floor and the water line that is not stone is water, so nothing carves air.
export function sunkenCity(seed, depth) {
  const W = 72, G = 2, top = G + depth, H = top + 8, b = new Build(W, H, W), C = W >> 1; b.ground = G;
  const r = (a, c, k = 0) => rh(seed + 7701, a, c, k);
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
    for (let y = 0; y < G; y++) b.set(x, y, z, ID.sand);
    const street = x % 12 < 3 || z % 12 < 3, k = r(x, z);
    b.set(x, G, z, street ? (k < 0.2 ? ID.sand : k < 0.55 ? ID.ancient_brick : ID.stone_brick) : (k < 0.5 ? ID.sand : ID.gravel));
    for (let y = G + 1; y <= top; y++) b.set(x, y, z, ID.water);
  }
  const put = (x, y, z, v) => { if (y <= top + 6) b.set(x, y, z, v); };
  // houses in the blocks between the streets
  for (let bz = 0; bz < 6; bz++) for (let bx = 0; bx < 6; bx++) {
    const x0 = bx * 12 + 3, z0 = bz * 12 + 3, cx = x0 + 4, cz = z0 + 4; if (Math.abs(cx - C) < 10 && Math.abs(cz - C) < 10) continue;   // the temple square
    const k = r(bx, bz, 1); if (k < 0.12) continue;
    const tall = k > 0.9, h = tall ? depth + 3 + Math.floor(r(bx, bz, 2) * 4) : 3 + Math.floor(r(bx, bz, 3) * 6), mat = k < 0.5 ? ID.ancient_brick : k < 0.8 ? ID.xt_sandstone : ID.stone_brick;
    const w = tall ? 5 : 7 + Math.floor(r(bx, bz, 4) * 2), x1 = x0 + (tall ? 2 : 0), z1 = z0 + (tall ? 2 : 0);
    for (let x = x1; x < x1 + w; x++) for (let z = z1; z < z1 + w; z++) {
      const edge = x === x1 || x === x1 + w - 1 || z === z1 || z === z1 + w - 1; if (!edge) { b.set(x, G, z, ID.stone_brick); continue; }
      const lim = h - Math.floor(r(x, z, 5) * (tall ? 2 : 4));
      for (let y = 1; y <= lim; y++) { const door = (x === x1 + (w >> 1) && z === z1 && y <= 2), win = y % 4 === 2 && (x + z) % 3 === 0; put(x, G + y, z, door || win ? ID.water : r(x + y, z, 6) < 0.15 ? ID.mossy : mat); }
    }
    put(x1 + (w >> 1), G + 3, z1 - 1, ID.sea_lamp);   // a lamp over the door
    if (tall) for (let x = x1; x < x1 + w; x++) for (let z = z1; z < z1 + w; z++) if ((x + z) % 2 === 0 && (x === x1 || x === x1 + w - 1 || z === z1 || z === z1 + w - 1)) put(x, G + h + 1, z, mat);
    if (r(bx, bz, 7) < 0.35) put(x1 + 1, G + 1, z1 + 1, ID.xt_jar);
  }
  // lamps along the streets every 6 m, on low stubs, and on posts at the crossings
  for (let z = 1; z < W; z += 12) for (let x = 4; x < W; x += 6) if (r(x, z, 9) < 0.8) { put(x, G + 1, z, ID.sea_lamp); put(z, G + 1, x, ID.sea_lamp); }
  for (let z = 1; z < W; z += 12) for (let x = 1; x < W; x += 12) { if (r(x, z, 8) < 0.2) continue; put(x, G + 1, z, ID.ancient_brick); put(x, G + 2, z, ID.ancient_brick); put(x, G + 3, z, ID.sea_lamp); }
  // the temple: a stepped base, a ring of columns, a broken dome of jade tile, the chest at the altar
  for (let z = C - 9; z <= C + 9; z++) for (let x = C - 9; x <= C + 9; x++) { const d = Math.max(Math.abs(x - C), Math.abs(z - C)); for (let y = 1; y <= Math.max(0, 3 - Math.floor(d / 3)); y++) b.set(x, G + y, z, ID.stone_brick); }
  const T = G + 3;
  for (let i = 0; i < 12; i++) { const a = [[6, 0], [5, 3], [3, 5], [0, 6], [-3, 5], [-5, 3], [-6, 0], [-5, -3], [-3, -5], [0, -6], [3, -5], [5, -3]][i], h = i % 4 === 1 ? 3 : 7; for (let y = 1; y <= h; y++) put(C + a[0], T + y, C + a[1], ID.xt_pillar); if (h === 7) put(C + a[0], T + 8, C + a[1], ID.xt_carved); }
  for (let y = 0; y <= 6; y++) { const rr = 7 - y * 1.1; for (let z = -7; z <= 7; z++) for (let x = -7; x <= 7; x++) { const d = sqrt(x * x + z * z); if (d > rr + 0.5 || d < rr - 0.7 || (x > 0 && z < 2 && y > 1)) continue; put(C + x, T + 9 + y, C + z, y % 3 === 2 ? ID.gold_trim : ID.jade_tile); } }
  put(C, T + 1, C, ID.altar); put(C + 1, T + 1, C, ID.chest); put(C - 2, T + 1, C, ID.sea_lamp); put(C + 2, T + 1, C - 2, ID.sea_lamp); put(C - 1, T + 1, C + 2, ID.sea_lamp);
  for (const [dx, dz] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) { put(C + dx, G + 1, C + dz, ID.sea_lamp); }
  // a sunk boat on its side in the south-west street
  for (let i = 0; i < 10; i++) for (let k = -1; k <= 1; k++) { put(4 + i, G + 1 + (k + 1 >> 1), 49 + k, i === 0 || i === 9 ? ID.black_lacquer : ID.planks); }
  for (let y = 1; y <= 5; y++) put(9, G + 2 + y, 51 - (y >> 1), ID.log);
  put(6, G + 2, 49, ID.chest);
  // one more chest in a tall house, and lamps along the main avenue
  put(13, G + 1, 13, ID.chest);
  for (let x = 4; x < W - 4; x += 6) { put(x, G + 1, C + 1, ID.sea_lamp); }
  b.meta = { buildings: [], anchor: [C, C], loot: 'sunken_city', name: 'Thành Chìm', chests: 3, top };
  return b;
}

// ---- Bến Bay (M7, the first NPC air route; CONTENT §17 airfield_*) ----------------------------------------------------------
// A round landing field 27 m across where the line's airship sets its gondola down and swings round for the way back: paving
// in rings with a gold landing circle and a centre mark, a kerb, eight lamps round the rim; on one side (lat, the unit axis
// toward the house) the Bến Bay house with its counter, the Trưởng Bến's spot at the rim before its door, a windsock; on the
// other side a lattice mooring mast 17 m tall with a beacon. Everything stands outside the 13.5 m the airship sweeps while it
// turns. Local frame: C the centre (meta.anchor), ground G (the pad's top lands on the zone height).
export const AIRFIELD = { R: 13, HOUSE: 16, MAST: 18, BOARD: 5, MASTER: 14 };
export function airfield(seed, lat) {
  const W = 45, C = W >> 1, G = 2, H = G + 24, b = new Build(W, H, W), lx = lat[0], lz = lat[1]; b.ground = G;
  const at = (u, v) => [C + u * lx - v * lz, C + u * lz + v * lx];
  const put = (u, y, v, id) => { const [x, z] = at(u, v); b.set(x, y, z, id); };
  const R = AIRFIELD.R;
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
    const dx = x - C, dz = z - C, d = sqrt(dx * dx + dz * dz); if (d > R + 2.6) continue;
    for (let y = 0; y < G; y++) b.set(x, y, z, ID.stone);
    const spoke = (Math.abs(dx) < 1 || Math.abs(dz) < 1) && d > 3 && d < R - 1;
    b.set(x, G, z, d > R + 0.5 ? ID.ancient_brick : d < 1.6 || (d > 6.4 && d < 7.5) ? ID.gold_trim : spoke ? ID.cobble : (Math.floor(d) & 1) ? ID.stone_brick : ID.path);
    for (let y = G + 1; y < H; y++) b.set(x, y, z, AIR);
  }
  // lamps round the rim (not before the house nor the mast)
  for (const [u, v] of [[10, 10], [-10, 10], [10, -10], [-10, -10], [0, 14], [0, -14]]) { put(u, G + 1, v, ID.floor_lamp); }
  // the house: 9 along the rim × 6 deep, door onto the field, lacquer and glass under a tiled roof
  const H0 = AIRFIELD.HOUSE;
  for (let u = H0; u <= H0 + 5; u++) for (let v = -4; v <= 4; v++) {
    const wall = u === H0 || u === H0 + 5 || v === -4 || v === 4, corner = (u === H0 || u === H0 + 5) && (v === -4 || v === 4);
    for (let y = 0; y < G; y++) put(u, y, v, ID.stone); put(u, G, v, ID.planks);
    for (let y = G + 1; y <= G + 4; y++) put(u, y, v, !wall ? AIR : corner ? ID.lacquer_post : y === G + 2 && (v & 1) === 0 && u !== H0 + 5 ? ID.glass : ID.lacquer_red);
    put(u, G + 5, v, ID.roof_tile); if (!wall) put(u, G + 6, v, u === H0 + 2 || u === H0 + 3 ? ID.roof_tile : ID.roof_tile_slab);
    for (let y = G + 7; y < H; y++) put(u, y, v, AIR);
  }
  for (let v = -5; v <= 5; v++) for (const u of [H0 - 1, H0 + 6]) put(u, G + 5, v, ID.roof_tile_slab);   // eaves
  put(H0, G + 1, 0, AIR); put(H0, G + 2, 0, AIR); put(H0 - 1, G + 3, 0, ID.hanging_lamp);
  put(H0 + 4, G + 1, -2, ID.counter); put(H0 + 4, G + 1, 2, ID.counter); put(H0 + 1, G + 1, 3, ID.floor_lamp); put(H0 + 4, G + 1, 0, ID.ship_counter);
  const bench = lx ? ID.bench_z : ID.bench_x;   // benches run along the rim
  for (const v of [-6, 6]) { put(H0 - 1, G + 1, v, bench); put(H0 - 1, G + 1, v + Math.sign(v), bench); }
  // the windsock: a pole with a banner
  for (let y = G + 1; y <= G + 7; y++) put(H0 - 2, y, 9, ID.fence_post); put(H0 - 2, G + 8, 9, lx ? ID.banner_z : ID.banner_x);
  // the mooring mast: a 3 × 3 lattice of lacquered posts on a stone foot, rungs every 3 m, a brass head with the beacon
  const M0 = -AIRFIELD.MAST, MH = 17;
  for (let u = M0 - 2; u <= M0 + 2; u++) for (let v = -2; v <= 2; v++) { for (let y = 0; y < G; y++) put(u, y, v, ID.stone); put(u, G, v, ID.stone_brick); put(u, G + 1, v, Math.abs(u - M0) === 2 || Math.abs(v) === 2 ? ID.stone_brick_slab : ID.stone_brick); for (let y = G + 2; y < H; y++) put(u, y, v, AIR); }
  for (let y = G + 2; y <= G + MH; y++) for (const [du, dv] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(M0 + du, y, dv, (y - G) % 3 === 0 ? ID.black_lacquer : ID.lacquer_post);
  for (let y = G + 5; y <= G + MH; y += 3) { put(M0, y, -1, ID.fence_post); put(M0, y, 1, ID.fence_post); put(M0 - 1, y, 0, ID.fence_post); put(M0 + 1, y, 0, ID.fence_post); }
  for (let du = -1; du <= 1; du++) for (let dv = -1; dv <= 1; dv++) put(M0 + du, G + MH + 1, dv, ID.black_lacquer_slab);
  put(M0, G + MH + 1, 0, ID.brass); put(M0, G + MH + 2, 0, ID.lantern); put(M0 - 2, G + MH - 1, 0, ID.hanging_lamp);
  b.meta = { buildings: [], anchor: [C, C], name: 'Bến Bay', lat: [lx, lz] };
  void seed;
  return b;
}
