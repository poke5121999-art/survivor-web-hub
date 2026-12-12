// FROZEN generator for genVersion 2 (worlds created by the M1 build, hub rev 20261212b). Do not edit: those
// worlds regenerate their untouched terrain with this code (TDD §7). tests/genversion.test.mjs guards it.
// Structures: seeded, deterministic, generated in the worker beside the terrain. A structure is a dense block grid
// placed at a world origin; a column stamps every structure whose box crosses it, so nothing depends on which column
// was generated first. Sites also flatten or raise the terrain under them through sampleColumn (zones()).
import { hash2 } from '../hash.js?v=20261212e';
import { value2 } from '../noise.js?v=20261212e';
import { ID } from '../blocks.js?v=20261212e';
import { sampleBase, SEA, CW, CH, idx } from './worldgen.js?v=20261212e';

export const AIR = 0xffff;   // a structure cell that forces air (carves terrain)
export class Build {
  constructor(w, h, d) { this.w = w; this.h = h; this.d = d; this.a = new Uint16Array(w * h * d); }
  i(x, y, z) { return (y * this.d + z) * this.w + x; }
  in(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.w && y < this.h && z < this.d; }
  set(x, y, z, id) { if (this.in(x, y, z)) this.a[this.i(x, y, z)] = id; }
  get(x, y, z) { return this.in(x, y, z) ? this.a[this.i(x, y, z)] : 0; }
  box(x0, y0, z0, x1, y1, z1, id) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, id); }
  shell(x0, y0, z0, x1, y1, z1, id) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (x === x0 || x === x1 || z === z0 || z === z1) this.set(x, y, z, id); }
}

// ---- sites -----------------------------------------------------------------------------------------------------
const VILLAGE = { x: 0, z: 0, r: 36 };
const LANDMARK_DIST = 190;
function landmarkPos(seed) {
  const dirs = [[0.62, -0.78], [-0.72, -0.69], [0.8, 0.6], [-0.6, 0.8]], d = dirs[hash2(1, 2, seed + 900) & 3];
  return { x: Math.round(d[0] * LANDMARK_DIST), z: Math.round(d[1] * LANDMARK_DIST) };
}
const cache = new Map();
function memo(key, f) { let v = cache.get(key); if (!v) { v = f(); cache.set(key, v); if (cache.size > 64) cache.delete(cache.keys().next().value); } return v; }

// Zones that reshape the terrain: {x, z, r, h, edge}
export function zones(seed) {
  return memo('z' + seed, () => {
    const lm = landmarkPos(seed);
    let base = 0; for (let k = 0; k < 9; k++) base = Math.max(base, sampleBase(seed, lm.x + ((k % 3) - 1) * 12, lm.z + (((k / 3) | 0) - 1) * 12).h);
    return [
      { kind: 'village', x: VILLAGE.x, z: VILLAGE.z, r: VILLAGE.r, h: SEA + 5, edge: 22 },
      { kind: 'clocktower', x: lm.x, z: lm.z, r: 27, h: Math.max(SEA + 4, Math.min(base + 2, SEA + 10)), edge: 30 },
    ];
  });
}

export function sites(seed) {
  return memo('s' + seed, () => zones(seed).map(z => {
    const b = z.kind === 'village' ? village(seed) : clockTower(seed);
    return { kind: z.kind, b, x: z.x - (b.w >> 1), y: z.h - b.ground, z: z.z - (b.d >> 1), grand: z.kind === 'clocktower' };
  }));
}

export function stamp(seed, cx, cz, out) {
  const x0 = cx * CW, z0 = cz * CW;
  for (const s of sites(seed)) {
    const b = s.b;
    if (s.x >= x0 + CW || s.x + b.w <= x0 || s.z >= z0 + CW || s.z + b.d <= z0) continue;
    const lx0 = Math.max(0, s.x - x0), lx1 = Math.min(CW, s.x + b.w - x0), lz0 = Math.max(0, s.z - z0), lz1 = Math.min(CW, s.z + b.d - z0);
    for (let y = 0; y < b.h; y++) {
      const wy = s.y + y; if (wy < 1 || wy >= CH) continue;
      for (let lz = lz0; lz < lz1; lz++) for (let lx = lx0; lx < lx1; lx++) {
        const v = b.a[b.i(x0 + lx - s.x, y, z0 + lz - s.z)];
        if (v) out[idx(lx, wy, lz)] = v === AIR ? 0 : v;
      }
    }
  }
}

// ---- generators -----------------------------------------------------------------------------------------------
// Starter village "Làng Gió Đầu Nguồn": a communal hall on a stone platform, stilt houses with tiled roofs, the wind
// station tower, a well, gravel paths, lanterns, bamboo fences. y = ground is the terrain surface.
function village(seed) {
  const W = 72, H = 34, b = new Build(W, H, W); b.ground = 4; const G = 4, C = W >> 1;
  const r = k => hash2(k, 7, seed + 950);
  // clear the air above the plateau and lay paths
  b.box(0, G + 1, 0, W - 1, H - 1, W - 1, 0);
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
    const dx = x - C, dz = z - C, d = Math.sqrt(dx * dx + dz * dz);
    if (d > C - 1) continue;
    if (Math.abs(dx) <= 1 || Math.abs(dz) <= 1 || (d > 9 && d < 11.5)) b.set(x, G, z, ID.path);
  }
  // plaza ring of lanterns on posts
  for (let k = 0; k < 8; k++) { const a = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]][k]; const x = C + Math.round(a[0] * 13), z = C + Math.round(a[1] * 13); b.box(x, G + 1, z, x, G + 2, z, ID.black_lacquer); b.set(x, G + 3, z, ID.lantern); }
  // well in the middle
  b.shell(C - 2, G + 1, C - 2, C + 2, G + 1, C + 2, ID.stone_brick); b.box(C - 1, G - 3, C - 1, C + 1, G, C + 1, ID.water);
  b.box(C - 2, G + 2, C - 2, C - 2, G + 3, C - 2, ID.log); b.box(C + 2, G + 2, C + 2, C + 2, G + 3, C + 2, ID.log); roof(b, C - 1, G + 4, C - 1, C + 1, C + 1, 'roof_tile', 1);
  // communal hall (đình) north of the plaza
  hall(b, C - 9, G, C - 30);
  // wind station tower west
  windTower(b, C - 30, G, C - 4);
  // houses
  const spots = [[C + 15, C - 20], [C + 18, C + 8], [C - 4, C + 17], [C - 22, C + 16], [C + 6, C + 25], [C - 26, C - 22]];
  spots.forEach(([x, z], k) => house(b, x, G, z, r(k)));
  // bamboo fence along part of the edge, with gaps for the paths
  for (let a = 0; a < 360; a += 2) {
    const t = a * Math.PI / 180, x = C + Math.round(Math.cos(t) * (C - 2)), z = C + Math.round(Math.sin(t) * (C - 2));
    if (Math.abs(x - C) <= 2 || Math.abs(z - C) <= 2) continue;
    if (b.get(x, G + 1, z) !== 0) continue;
    if ((a / 2) % 12 === 0) { b.box(x, G + 1, z, x, G + 2, z, ID.black_lacquer); b.set(x, G + 3, z, ID.lantern); } else b.set(x, G + 1, z, (a / 2) % 3 === 0 ? ID.flower_red : (a / 2) % 3 === 1 ? ID.tallgrass : ID.flower_yellow);
  }
  return b;
}
// Hip roof of stairs: each ring steps in by one, stairs face outward (low side out), corners lifted one block for the
// upturned eaves, slabs on the ridge with gold finials at both ends. mat: 'roof_tile' | 'thatch' | 'jade_tile'.
function roof(b, x0, y, z0, x1, z1, mat, eave) {
  const st = d => ID[mat + '_stairs_' + d], full = ID[mat], slab = ID[mat + '_slab'];
  let k = 0;
  for (; x0 - eave + k <= x1 + eave - k && z0 - eave + k <= z1 + eave - k; k++) {
    const ax = x0 - eave + k, bx = x1 + eave - k, az = z0 - eave + k, bz = z1 + eave - k, yy = y + k;
    if (bx - ax <= 1 || bz - az <= 1) { b.box(ax, yy, az, bx, yy, bz, slab); break; }
    for (let x = ax + 1; x < bx; x++) { b.set(x, yy, az, st('s')); b.set(x, yy, bz, st('n')); }
    for (let z = az + 1; z < bz; z++) { b.set(ax, yy, z, st('e')); b.set(bx, yy, z, st('w')); }
    for (const [cx, cz] of [[ax, az], [bx, az], [ax, bz], [bx, bz]]) b.set(cx, yy, cz, full);
    if (k === 0) for (const [cx, cz] of [[ax, az], [bx, az], [ax, bz], [bx, bz]]) b.set(cx, yy + 1, cz, slab);
    b.box(ax + 1, yy, az + 1, bx - 1, yy, bz - 1, full);
  }
  const top = y + k;
  for (const [cx, cz] of [[Math.floor((x0 + x1) / 2) - 1, Math.floor((z0 + z1) / 2)], [Math.ceil((x0 + x1) / 2) + 1, Math.floor((z0 + z1) / 2)]]) if (b.get(cx, top - 1, cz)) b.set(cx, top, cz, ID.black_lacquer_slab);
}
function hall(b, x, G, z) {
  const w = 18, d = 12;
  b.box(x - 2, G, z - 2, x + w + 1, G + 1, z + d + 1, ID.stone_brick);           // platform
  for (let i = x; i < x + w; i++) b.set(i, G + 1, z + d + 2, ID.stone_brick_stairs_n);
  for (let i = 0; i <= w - 1; i += 3) for (const zz of [z - 1, z + d]) b.box(x + i, G + 2, zz, x + i, G + 8, zz, ID.lacquer_post);
  for (let j = 0; j < d; j += 3) for (const xx of [x, x + w - 1]) b.box(xx, G + 2, z + j, xx, G + 7, z + j, ID.lacquer_red);
  b.box(x + 1, G + 2, z + 2, x + w - 2, G + 6, z + d - 3, ID.planks); b.box(x + 2, G + 2, z + 3, x + w - 3, G + 6, z + d - 4, 0);
  b.box(x + 7, G + 2, z + d - 3, x + 10, G + 5, z + d - 3, 0);            // door toward the plaza
  b.box(x - 1, G + 8, z - 1, x + w, G + 8, z + d, ID.black_lacquer);
  roof(b, x - 1, G + 9, z - 1, x + w, z + d, 'roof_tile', 2);
  for (const xx of [x + 1, x + w - 2]) b.set(xx, G + 7, z + d, ID.lantern);
}
// Village house on short stilts: stone footings, a front veranda with a railing and steps, lacquer corner pillars,
// dark skirting and lintels, lattice panels, wide eaves with lanterns hung at the front corners.
function house(b, x, G, z, r) {
  const w = 7 + (r % 2) * 2, d = 6, stilt = 1 + (r >> 3) % 2, tile = (r >> 5) % 3 === 0 ? 'thatch' : 'roof_tile';
  const F = G + stilt + 1, wall = (r >> 7) & 1 ? ID.bamboo_wall : ID.planks;
  for (let px = 0; px < w; px += w - 1 > 6 ? 4 : 3) for (const pz of [0, d - 1, d + 1]) { b.set(x + Math.min(px, w - 1), G, z + pz, ID.stone_brick); if (stilt > 1) b.set(x + Math.min(px, w - 1), G + 1, z + pz, ID.fence_post); }
  for (const pz of [0, d - 1, d + 1]) { b.set(x + w - 1, G, z + pz, ID.stone_brick); if (stilt > 1) b.set(x + w - 1, G + 1, z + pz, ID.fence_post); }
  b.box(x, F, z, x + w - 1, F, z + d + 1, ID.planks);                                   // floor + veranda (2 deep)
  for (let i = 0; i < w; i++) if (i !== (w >> 1)) b.set(x + i, F + 1, z + d + 1, ID.fence_post);   // railing
  b.shell(x, F + 1, z, x + w - 1, F + 3, z + d - 1, wall);
  b.box(x, F + 1, z, x + w - 1, F + 1, z + d - 1, ID.black_lacquer); b.box(x + 1, F + 1, z + 1, x + w - 2, F + 1, z + d - 2, 0);   // skirting
  for (const [px, pz] of [[0, 0], [w - 1, 0], [0, d - 1], [w - 1, d - 1], [0, d + 1], [w - 1, d + 1]]) b.box(x + px, F + 1, z + pz, x + px, F + 3, z + pz, ID.lacquer_post);
  b.box(x + (w >> 1), F + 1, z + d - 1, x + (w >> 1), F + 2, z + d - 1, 0);               // door
  b.set(x + (w >> 1), F + 3, z + d - 1, ID.black_lacquer_slab);
  for (const wx of [x + 1, x + w - 2]) { b.set(wx, F + 2, z + d - 1, 0); b.set(wx, F + 3, z + d - 1, ID.black_lacquer); b.set(wx, F + 2, z, 0); b.set(wx, F + 3, z, ID.black_lacquer); }   // windows + lintels
  for (let k = 1; k <= stilt; k++) b.set(x + (w >> 1), F - k, z + d + 1 + k, ID.planks_stairs_n);   // front steps
  roof(b, x, F + 4, z, x + w - 1, z + d + 1, tile, 2);
  b.set(x, F + 3, z + d + 2, ID.lantern); b.set(x + w - 1, F + 3, z + d + 2, ID.lantern);
}
function windTower(b, x, G, z) {
  b.box(x - 1, G, z - 1, x + 5, G, z + 5, ID.stone_brick);
  b.shell(x, G + 1, z, x + 4, G + 16, z + 4, ID.stone_brick);
  for (let y = G + 4; y < G + 16; y += 4) b.box(x, y, z, x + 4, y, z + 4, ID.planks);
  b.box(x + 2, G + 1, z, x + 2, G + 2, z, 0);
  b.box(x - 1, G + 17, z - 1, x + 5, G + 17, z + 5, ID.planks);
  b.shell(x - 1, G + 18, z - 1, x + 5, G + 18, z + 5, ID.bamboo_wall);
  roof(b, x, G + 20, z, x + 4, z + 4, 'jade_tile', 1);
  // sails on the east face: a 4-armed cross, 9 long
  const hx = x + 5, hy = G + 13, hz = z + 2; b.set(hx, hy, hz, ID.log);
  for (let k = 1; k <= 9; k++) { b.set(hx + 1, hy + k, hz, ID.planks); b.set(hx + 1, hy - k, hz, k < G + 12 ? ID.planks : 0); b.set(hx + 1, hy, hz + k, ID.planks); b.set(hx + 1, hy, hz - k, ID.planks); }
  for (let k = 3; k <= 9; k++) { b.set(hx + 1, hy + k, hz + 1, ID.bamboo_wall); b.set(hx + 1, hy - k, hz - 1, ID.bamboo_wall); b.set(hx + 1, hy - 1, hz + k, ID.bamboo_wall); b.set(hx + 1, hy + 1, hz - k, ID.bamboo_wall); }
  b.set(x + 2, G + 19, z + 5, ID.lantern);
}

// Landmark "Tháp Đồng Hồ Gãy": the broken clock tower, ~100 m. Stepped plinth, buttressed shaft with gold bands,
// an overhanging clock chamber with two giant rings (one cracked), a broken spire, rubble around the foot.
// Broken Clock Tower: a five-tier lacquer-and-stone pagoda clock, ~112 m, flared jade eaves with lanterns at every
// lifted corner, glowing window slits, a gold clock ring on each face of the clock chamber (one shattered), and a
// broken spire whose pieces still hang in the air beside it. Built to read as a silhouette from the village.
function clockTower(seed) {
  const W = 52, H = 120, b = new Build(W, H, W); b.ground = 3; const G = 3, C = W >> 1;
  const rh = (x, y, z) => hash2(x * 131 + z, y, seed + 970) % 1000;
  for (let t = 0; t < 3; t++) { const r = 19 - t * 3; for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) if (Math.abs(x) + Math.abs(z) <= r * 1.45) b.box(C + x, G - 2 + t * 2, C + z, C + x, G - 1 + t * 2, C + z, t === 2 ? ID.ancient_brick : ID.stone_brick); }
  for (const [dx, dz, d] of [[0, -1, 's'], [0, 1, 'n'], [-1, 0, 'e'], [1, 0, 'w']]) for (let k = 0; k < 8; k++) for (let w = -2; w <= 2; w++) {   // grand stairs on 4 sides
    const x = C + dx * (16 + k) + (dz ? w : 0), z = C + dz * (16 + k) + (dx ? w : 0), y = G + 4 - Math.ceil(k * 0.75);
    if (y >= G - 2) b.set(x, y, z, ID['stone_brick_stairs_' + d]);
  }
  const tiers = [[10, 16], [8, 14], [7, 13], [6, 12]];   // [half width, height]
  let y0 = G + 5;
  const eave = (y, sh) => {   // flared skirt: 3 rings stepping in, corners lifted, lantern under each corner
    for (let k = 0; k < 3; k++) {
      const r = sh + 4 - k, yy = y + k;
      for (let i = -r + 1; i < r; i++) { b.set(C + i, yy, C - r, ID.jade_tile_stairs_s); b.set(C + i, yy, C + r, ID.jade_tile_stairs_n); b.set(C - r, yy, C + i, ID.jade_tile_stairs_e); b.set(C + r, yy, C + i, ID.jade_tile_stairs_w); }
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { b.set(C + sx * r, yy, C + sz * r, ID.jade_tile); if (k === 0) { b.set(C + sx * (r + 1), yy + 1, C + sz * (r + 1), ID.jade_tile_slab); b.set(C + sx * r, yy + 1, C + sz * r, ID.gold_trim); b.set(C + sx * r, yy - 1, C + sz * r, ID.lantern); } }
      b.box(C - r + 1, yy, C - r + 1, C + r - 1, yy, C + r - 1, ID.black_lacquer);
    }
    b.box(C - sh - 1, y - 1, C - sh - 1, C + sh + 1, y - 1, C + sh + 1, ID.gold_trim);
  };
  tiers.forEach(([sh, th], ti) => {
    for (let y = y0; y < y0 + th; y++) for (let z = -sh; z <= sh; z++) for (let x = -sh; x <= sh; x++) {
      const ax = Math.abs(x), az = Math.abs(z);
      if (ax < sh && az < sh) { if (ax < sh - 1 && az < sh - 1) continue; b.set(C + x, y, C + z, ID.ancient_brick); continue; }
      const along = ax === sh ? z : x, corner = ax === sh && az === sh, ly = y - y0;
      let id = ID.ancient_brick;
      if (corner || Math.abs(Math.abs(along) - sh) <= 1) id = ID.lacquer_red;                     // corner pillars
      else if (Math.abs(along) % 4 === 0) id = ID.black_lacquer;                                    // pilasters
      else if (Math.abs(along) % 4 === 2 && ly % 6 >= 2 && ly % 6 <= 4 && ly < th - 2) id = ID.lantern;   // lit window slits
      if (ly === 0) id = ID.stone_brick;
      if (ti >= 1 && rh(x, y, z) < 18 && id === ID.ancient_brick) id = ID.mossy;
      b.set(C + x, y, C + z, id);
    }
    y0 += th; eave(y0, sh); y0 += 3;
  });
  // clock chamber with a gold ring on every face; the east ring is shattered
  const sh = 7, cy = y0, ch = 14;
  b.shell(C - sh, cy, C - sh, C + sh, cy + ch, C + sh, ID.black_lacquer);
  b.box(C - sh + 1, cy + 1, C - sh + 1, C + sh - 1, cy + ch - 1, C + sh - 1, 0);
  b.box(C - sh, cy + ch, C - sh, C + sh, cy + ch, C + sh, ID.gold_trim);
  for (const face of [0, 1, 2, 3]) for (let a = 0; a < 720; a++) {
    const t = a * Math.PI / 360, rr = 6, u = Math.round(Math.cos(t) * rr), v = Math.round(Math.sin(t) * rr);
    if (face === 1 && Math.cos(t) > 0.1 && Math.sin(t) > -0.3) continue;
    const yy = cy + 7 + v;
    if (face === 0) b.set(C + u, yy, C - sh - 1, ID.gold_trim); else if (face === 1) b.set(C + sh + 1, yy, C + u, ID.gold_trim);
    else if (face === 2) b.set(C + u, yy, C + sh + 1, ID.gold_trim); else b.set(C - sh - 1, yy, C + u, ID.gold_trim);
  }
  for (const [fx, fz, ax] of [[0, -1, 'x'], [0, 1, 'x'], [-1, 0, 'z']]) {
    const px = C + fx * (sh + 1), pz = C + fz * (sh + 1);
    for (let y = cy + 2; y <= cy + 12; y++) if ((y - cy) % 2) { if (ax === 'x') b.set(px === C ? C : px, y, pz, ID.jade_tile); else b.set(px, y, C, ID.jade_tile); }
    b.set(px, cy + 7, pz, ID.lantern);
    for (let k = 1; k <= 4; k++) if (ax === 'x') b.set(C + k, cy + 7 + Math.round(k * 0.6), pz, ID.gold_trim); else b.set(px, cy + 7 - k, C, ID.gold_trim);
  }
  // spire: stepped jade cone, snapped at the top
  let r = 6, y = cy + ch + 1; eave(y, sh); y += 3;
  for (; y < H - 6 && r >= 0; y++) {
    if ((y - cy - ch) % 4 === 0) r--;
    for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) {
      if (Math.abs(x) !== r && Math.abs(z) !== r && r > 1) continue;
      if (y > H - 20 && rh(x, y, z) < 300 + (y - H + 20) * 70) continue;
      b.set(C + x, y, C + z, y % 6 === 0 ? ID.gold_trim : ID.jade_tile);
    }
  }
  // the broken-off tip and shards hang in the air, tilted away from the tower
  const shard = (ox, oy, oz, s, mat) => { for (let k = 0; k < s * 3; k++) { const yy = oy + k; const rr = Math.max(0, s - Math.floor(k / 3)); b.box(C + ox - rr + Math.floor(k / 4), yy, C + oz - rr, C + ox + rr + Math.floor(k / 4), yy, C + oz + rr, mat); } };
  shard(10, H - 26, -6, 2, ID.jade_tile); shard(-12, H - 18, 8, 1, ID.jade_tile); shard(6, H - 12, 9, 1, ID.ancient_brick);
  b.set(C + 11, H - 27, C - 6, ID.lantern); b.box(C - 13, H - 19, C + 7, C - 12, H - 19, C + 8, ID.gold_trim);
  // fallen blocks and moss around the foot
  for (let k = 0; k < 260; k++) { const a = (hash2(k, 1, seed + 971) % 628) / 100, d = 13 + hash2(k, 2, seed + 971) % 12; const x = C + Math.round(Math.cos(a) * d), z = C + Math.round(Math.sin(a) * d); let yy = G + 5; while (yy > 0 && b.get(x, yy - 1, z) === 0) yy--; if (b.get(x, yy - 1, z) || yy <= G) b.set(x, Math.max(yy, G + 1), z, k % 3 ? ID.mossy : ID.ancient_brick); }
  return b;
}
