// Deterministic terrain for one 16x192x16 column. Same (seed, cx, cz) -> same bytes on every engine: only integer
// hashes and + - * / floor, no Math.sin/exp/pow.
import { hash2, hash3 } from './hash.js?v=20261214c';
import { value2, value3, fbm2 } from './noise.js?v=20261214c';
import { ID } from './blocks.js?v=20261214c';
import { zones, stamp, cityAt, railLines } from './structures.js?v=20261214c';
import { broadleaf, conifer, willow, gnarled, bush, umbrella, makeRng, blockFor } from './trees.js?v=20261214c';

export const CW = 16, CH = 192, SEA = 62;
export const idx = (x, y, z) => (y * CW + z) * CW + x;
export const BIOME = { PLAINS: 0, BAMBOO: 1, REDHILLS: 2, DESERT: 3, SNOW: 4, OCEAN: 5, SWAMP: 6 };
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// A smooth periodic swing in [-1, 1] with period 1 (two parabolas; only + - * floor, so every engine agrees).
const wave = p => { const u = p - Math.floor(p); return u < 0.5 ? 8 * u * (1 - 2 * u) : -8 * (u - 0.5) * (2 - 2 * u); };
// The starter river's centre line x = riverX(z) (v6): big meanders, a swing of 15-28 blocks every 70-110 blocks
// along the course (the course coordinate is warped so bends tighten and loosen), round a centre line that wanders
// slowly far out and keeps off the village (r 64 + edge 20) near it. structures.js keeps sites clear of the same line.
export function riverX(seed, wz) {
  const q = wz + value2(wz / 150, 2.5, seed + 207) * 30 + value2(wz / 47, 4.5, seed + 214) * 14;
  const amp = 15 + 13 * sstep(-0.6, 0.6, value2(wz / 190, 3.5, seed + 204));
  const near = 1 - sstep(140, 240, Math.abs(wz));
  const base = lerp(85 + fbm2(wz / 300, 0.5, seed + 203, 2) * 60, 140, near);
  return base + amp * wave(q / 90 + (hash2(seed, 0, 208) & 255) / 256) + value2(q / 19, 9.5, seed + 206) * 2;
}
const RZ = 520, riverCache = new Map();
function riverTable(seed) {   // riverX at every integer z in [-RZ, RZ] (the starter meadow), computed once per seed
  let t = riverCache.get(seed); if (t) return t;
  t = new Float64Array(2 * RZ + 1); for (let i = 0; i <= 2 * RZ; i++) t[i] = riverX(seed, i - RZ);
  riverCache.set(seed, t); if (riverCache.size > 8) riverCache.delete(riverCache.keys().next().value);
  return t;
}
const rxAt = (t, z) => { const f = Math.max(0, Math.min(2 * RZ - 1, z + RZ)), i = Math.floor(f); return t[i] + (t[i + 1] - t[i]) * (f - i); };

// Terrain shaped by sites (starter plateau, structure foundations) and the starter meadow around the origin.
export function sampleColumn(seed, wx, wz) {
  const s = sampleBase(seed, wx, wz);
  // starter meadow: gentle plains within ~250 m of the origin, fading out by 450 m, with its own meandering river
  const d = Math.sqrt(wx * wx + wz * wz), w = 1 - sstep(220, 450, d);
  if (w > 0) {
    const gentle = SEA + 5 + fbm2(wx / 120, wz / 120, seed + 201, 3) * 6 + fbm2(wx / 30, wz / 30, seed + 202, 2) * 1.2;
    s.h = Math.floor(lerp(s.h, gentle, w));
    if (w > 0.5) { s.biome = BIOME.PLAINS; s.mount = 0; }
    // the river (v6): a 2D domain warp curls the bed off the centre line and back; narrow reaches (~5 blocks) and wide
    // pools (~16) alternate; the bank depends on the bend: on the inside a long low point bar of sand and gravel, on
    // the outside and on straight reaches the meadow comes down steeply and the grass meets the water with a 1-block or
    // half-block step. The water level is the sea level all along.
    const wxq = wx + fbm2(wx / 60, wz / 60, seed + 209, 2) * 7, wzq = wz + fbm2(wx / 60 + 7.3, wz / 60, seed + 210, 2) * 7;
    const T = riverTable(seed), rx = rxAt(T, wzq);
    if (Math.abs(wxq - rx) < 120) {
      // true distance to the course: the nearest point of the centre line, searched along z (bends are tight, so the
      // horizontal distance or the tangent line would cut notches into the banks)
      let best = 1e9, z0 = wzq;
      for (let dz = -36; dz <= 36; dz += 2) { const ex = wxq - rxAt(T, wzq + dz), d2 = ex * ex + dz * dz; if (d2 < best) { best = d2; z0 = wzq + dz; } }
      for (let dz = -1.5; dz <= 1.5; dz += 0.5) { const zz = z0 + dz, ex = wxq - rxAt(T, zz), ez = wzq - zz, d2 = ex * ex + ez * ez; if (d2 < best) { best = d2; z0 = zz; } }
      const rv = Math.sqrt(best), r0 = rxAt(T, z0), curve = rxAt(T, z0 + 6) - 2 * r0 + rxAt(T, z0 - 6);
      const tw = sstep(-0.45, 0.45, value2(z0 / 75, 7.5, seed + 205) + value2(z0 / 23, 1.5, seed + 212) * 0.35), half = 2.5 + 5.5 * tw * tw;   // mostly narrow, now and then a wide pool
      const bar = sstep(0.4, 2.2, (wxq > r0 ? 1 : -1) * curve);   // 1 on the inside of a bend
      const bankW = 1 + 11 * bar, reach = half + bankW + 14;
      const inv = sstep(0.2, 0.5, w), k = (1 - sstep(half + bankW, reach, rv)) * inv;
      if (k > 0) {
        const deep = 2 + sstep(4, 6.5, half);   // narrow reaches are 2 deep, pools 3 (fewer drowned steps to draw)
        const prof = SEA - deep + lerp((deep + 1.3) * sstep(half - 3.5, half + 2, rv), (deep + 0.8) * sstep(half - 2, half + bankW + 1, rv), bar);
        s.h = Math.round(lerp(s.h, prof, k));
        s.river = Math.max(s.river, rv < half + bankW ? inv : k * 0.25);
        s.bar = rv < half + bankW + 2 ? bar : 0;
      }
    }
  }
  for (const z of zones(seed)) {
    if (z.city) {   // the capital: the planner's ground (its streets and lots follow the softened terrain)
      const c = cityAt(seed, z, wx, wz); if (!c) continue;
      s.h = Math.floor(lerp(s.h, c.h, c.k)); if (c.k > 0.5) { s.river = 0; s.mount = 0; s.site = z.kind; }
      continue;
    }
    const dz = Math.sqrt((wx - z.x) ** 2 + (wz - z.z) ** 2);
    if (dz > z.r + z.edge) continue;
    const k = 1 - sstep(z.r, z.r + z.edge, dz);
    s.h = Math.floor(lerp(s.h, z.h, k));
    if (k > 0.5) { s.river = 0; s.mount = 0; s.site = z.kind; }
  }
  return s;
}

// Height, biome and river factor of one world column before sites reshape it.
export function sampleBase(seed, wx, wz) {
  const cont = fbm2(wx / 1100, wz / 1100, seed + 11, 4);
  const temp = fbm2(wx / 800, wz / 800, seed + 23, 3);
  const wet = fbm2(wx / 700, wz / 700, seed + 37, 3);
  const hills = fbm2(wx / 260, wz / 260, seed + 41, 4);
  const detail = fbm2(wx / 40, wz / 40, seed + 53, 3);
  // rivers (v5): the river noise's domain is warped so courses wander instead of tracing smooth noise contours
  const wq = fbm2(wx / 170, wz / 170, seed + 63, 2) * 55, wr = fbm2(wx / 170 + 4.7, wz / 170 + 2.9, seed + 64, 2) * 55;
  const riverN = Math.abs(fbm2((wx + wq) / 520, (wz + wr) / 520, seed + 61, 4));
  let biome;
  if (cont < -0.16) biome = BIOME.OCEAN;
  else if (temp < -0.28) biome = BIOME.SNOW;
  else if (temp > 0.3 && wet < -0.05) biome = BIOME.DESERT;
  else if (temp > 0.12 && wet < 0.12) biome = BIOME.REDHILLS;
  else if (wet > 0.28 && cont < 0.06) biome = BIOME.SWAMP;
  else if (wet > 0.08) biome = BIOME.BAMBOO;
  else biome = BIOME.PLAINS;
  const land = sstep(-0.2, 0.05, cont);
  let h = SEA + 3 + cont * 22 + hills * 9 + detail * 2.5;
  let mount = sstep(0.05, 0.45, cont + hills * 0.35);
  if (mount > 0) {
    // v5: the ridge noise is read through a short domain warp, so a mountain side is not one tilted plane but a row of
    // buttresses and gullies a few blocks deep; seen across the face, the 1-block steps no longer line up into stripes
    const ux = fbm2(wx / 26, wz / 26, seed + 45, 2) * 9, uz = fbm2(wx / 26 + 3.7, wz / 26 + 8.1, seed + 47, 2) * 9;
    mount *= Math.max(0, 1 - Math.abs(fbm2((wx + ux) / 340, (wz + uz) / 340, seed + 43, 5)) * 2.2);
  }
  // crags (v5): mountains get their own rough relief so faces break into buttresses and gullies, not one tilted plane
  const crag = mount > 0.06 ? mount * (fbm2(wx / 19, wz / 19, seed + 57, 2) * 10 + value2(wx / 7, wz / 7, seed + 59) * 2.5) : 0;
  // v5: the relief of snow peaks, red hills, deserts and swamps fades in across a band of the climate noise instead of
  // switching at the biome line (v4 put a straight 60-block wall wherever the snow line crossed a mountain)
  const wSnow = sstep(-0.22, -0.34, temp), wRed = sstep(0.08, 0.16, temp) * sstep(0.16, 0.08, wet);
  const wDes = sstep(0.26, 0.34, temp) * sstep(-0.01, -0.09, wet), wSw = sstep(0.24, 0.32, wet) * sstep(0.1, 0.02, cont);
  const relief = mount * (26 + 66 * wSnow + 18 * wRed * (1 - wSnow)) + Math.max(0, hills) * 18 * Math.max(wSnow, wRed) + crag * (0.7 + 0.7 * wSnow + 0.3 * wRed);
  h += lerp(relief, Math.max(0, hills) * 6 + Math.abs(detail) * 3, wDes);
  h = lerp(h, SEA + 0.6 + detail * 1.2, 0.85 * wSw);
  h = lerp(SEA - 14 + cont * 25, h, land);
  // rivers: a band where the river noise is near zero, its width breathing along the course, carved below sea level
  // with soft banks (the bank slope is spread over the whole band, so it is gentle where the land is low)
  let river = 0;
  if (biome !== BIOME.OCEAN) {
    const rw = 0.8 + value2(wx / 310, wz / 310, seed + 65) * 0.45;
    river = 1 - sstep(0.012 * rw, 0.05 * rw, riverN);
    if (river > 0) h = lerp(h, SEA - 3, river * (h > SEA + 30 ? 0.6 : 1));
  }
  return { h: Math.max(4, Math.min(CH - 6, Math.floor(h))), biome, river, mount, site: null };
}

// Trees are placed on a 6x6 grid of cells, one candidate per cell; a column draws every tree whose crown reaches it,
// so canopies cross column borders without the column reading its neighbours' blocks.
const CELL = 6, REACH = 7;
function treeAt(seed, gx, gz) {
  const r = hash2(gx, gz, seed + 131);
  const tx = gx * CELL + (r % CELL), tz = gz * CELL + ((r >>> 8) % CELL);
  const s = sampleColumn(seed, tx, tz);
  if (s.h <= SEA || s.river > 0.2 || s.site) return null;
  const p = (r >>> 16) % 1000;
  const grove = fbm2(tx / 140, tz / 140, seed + 133, 2);
  const dens = [40 + Math.max(0, grove) * 700, 260, 55, 8, 230, 0, 300][s.biome] * (s.biome === 0 && Math.hypot(tx, tz) < 120 ? 0.5 : 1);
  if (p >= dens) return null;
  // reject steep spots
  const sx = sampleColumn(seed, tx + 2, tz).h, sz = sampleColumn(seed, tx, tz + 2).h;
  if (Math.abs(sx - s.h) > 2 || Math.abs(sz - s.h) > 2) return null;
  if (s.biome !== BIOME.BAMBOO && s.biome !== BIOME.SWAMP) return null;   // v8: the other biomes grow the library's trees (bigTreeAt)
  if (cleared(seed, tx, tz)) return null;
  const kinds = { 0: 'broad', 1: p % 3 === 0 ? 'broad' : 'bamboo', 2: 'maple', 3: 'dry', 4: 'pine', 6: 'mangrove' };
  return { x: tx, z: tz, y: s.h + 1, kind: kinds[s.biome], v: hash2(tx, tz, seed + 7) };
}

// v8 forests (M7 R-8): the tree library (trees.js) on a coarser grid, one big tree per 11x11 cell: broadleaf oaks with a few
// gnarled old ones in the temperate groves, conifers in the cold and up the hills, willows on riverbanks and lake shores,
// umbrella trees on the dry red hills and in the desert, bushes under the canopy (on the 6x6 grid). Bamboo keeps its old
// clumps (the library's bamboo waits for a solid culm block). Each tree is built once per thread and cached: the columns
// its crown reaches only copy its blocks.
const BIG = 11, BIG_REACH = 13, treeCache = new Map(), feet = new Map();
// M8 (fixing M7 item b): a planned clearing. No tree, bamboo clump or bush stands with its trunk inside the yard of a
// station (60 m along the track round the 35 m platform, from 12 m on the far side of the track to 11 m behind the house),
// within 38 m of a Bến Bay's centre (its 45 m square build), or within 6 m of a track cell anywhere on the line: crowns
// (up to 6 m wide) then stay off the platform, the canopy, the field and the trains. v7 and older are untouched (frozen).
const clearMemo = new Map();
function clearOf(seed) {
  let C = clearMemo.get(seed); if (C) return C;
  const rects = [], fields = [], near = new Set();
  for (const L of railLines(seed)) {
    for (const S of L.stations) { const a0 = S.side > 0 ? -12 : -22, a1 = S.side > 0 ? 22 : 12; rects.push(S.ax === 'x' ? [S.x - 30, S.x + 30, S.z + a0, S.z + a1] : [S.x + a0, S.x + a1, S.z - 30, S.z + 30]); }
    for (const c of L.cells) for (let dz = -6; dz <= 6; dz += 2) for (let dx = -6; dx <= 6; dx += 2) if (dx * dx + dz * dz <= 40) near.add((((c.x + dx) >> 1) + 32768) * 65536 + (((c.z + dz) >> 1) + 32768));
  }
  for (const z of zones(seed)) if (z.kind === 'airfield') fields.push(z.x, z.z);
  C = { rects, fields, near }; clearMemo.set(seed, C); if (clearMemo.size > 4) clearMemo.delete(clearMemo.keys().next().value);
  return C;
}
function cleared(seed, x, z) {
  const C = clearOf(seed), R = C.rects, F = C.fields;   // numbers only: this runs for every tree and bush candidate
  if (C.near.has(((x >> 1) + 32768) * 65536 + ((z >> 1) + 32768))) return true;
  for (let i = 0; i < R.length; i++) { const r = R[i]; if (x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3]) return true; }
  for (let i = 0; i < F.length; i += 2) { const dx = x - F[i], dz = z - F[i + 1]; if (dx * dx + dz * dz < 1444) return true; }
  return false;
}
const skyFeet = seed => { let F = feet.get(seed); if (!F) { F = zones(seed).filter(z => z.kind === 'sky_island' || z.kind === 'sky_arena').map(z => [z.x, z.z, (z.R + 10) * (z.R + 10)]); feet.set(seed, F); } return F; };
function bigTreeAt(seed, gx, gz) {
  const r = hash2(gx, gz, seed + 171);
  const tx = gx * BIG + 2 + (r % (BIG - 4)), tz = gz * BIG + 2 + ((r >>> 8) % (BIG - 4));
  const s = sampleColumn(seed, tx, tz);
  if (s.h <= SEA || s.river > 0.35 || s.site || s.biome === BIOME.OCEAN || s.biome === BIOME.BAMBOO || s.biome === BIOME.SWAMP || cleared(seed, tx, tz)) return null;
  for (const o of skyFeet(seed)) if ((tx - o[0]) * (tx - o[0]) + (tz - o[1]) * (tz - o[1]) < o[2]) return null;   // a tall tree would reach the rock cone of a sky island
  const p = ((r >>> 16) % 1000) / 1000, grove = fbm2(tx / 140, tz / 140, seed + 133, 2), village = Math.hypot(tx, tz) < 120 ? 0.35 : 1;
  const shore = s.river > 0.03 || s.h <= SEA + 2, cold = s.biome === BIOME.SNOW || s.mount > 0.35 || s.h > SEA + 34;
  let fn, sp = 'broad', dens;
  if (shore) { fn = willow; dens = 0.55; }
  else if (cold) { fn = conifer; sp = 'pine'; dens = s.biome === BIOME.SNOW ? 0.8 : 0.45 + Math.max(0, grove) * 0.8; }
  else if (s.biome === BIOME.DESERT) { fn = umbrella; dens = 0.06; }
  else if (s.biome === BIOME.REDHILLS) { fn = (r >>> 26) % 3 ? umbrella : broadleaf; sp = 'maple'; dens = 0.3; }
  else { fn = (r >>> 26) % 11 === 0 ? gnarled : broadleaf; dens = 0.08 + Math.max(0, grove) * 2.4; }   // plains: lush groves, open fields between
  if (p >= Math.min(0.92, dens) * village) return null;
  const sx = sampleColumn(seed, tx + 3, tz).h, sz = sampleColumn(seed, tx, tz + 3).h, sw = sampleColumn(seed, tx - 2, tz).h, sn = sampleColumn(seed, tx, tz - 2).h;
  if (Math.max(sx, sz, sw, sn) - Math.min(sx, sz, sw, sn, s.h) > 3) return null;   // steep: no big tree
  return { x: tx, z: tz, y: s.h + 1, fn, sp, v: hash2(tx, tz, seed + 177) };
}
function bigTreeBlocks(seed, gx, gz) {
  const k = seed + ':' + gx + ',' + gz; let L = treeCache.get(k);
  if (L !== undefined) return L;
  const t = bigTreeAt(seed, gx, gz); L = null;
  if (t) {
    const m = new Map(), ids = {};
    t.fn(makeRng(t.v), t.x, t.y, t.z, (a, b, c, kind) => { if (b >= 1 && b < CH) m.set(((a - t.x + 64) * 512 + b) * 128 + (c - t.z + 64), (ids[kind] ??= blockFor(ID, t.sp, kind)) * 2 + (kind === 'log' ? 1 : 0)); });
    // packed: x, y, z, block*2+log per entry; x0..z1: the footprint, to skip the trees a column does not touch
    const a = new Int32Array(m.size * 4); let i = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [k, v] of m) { const x = t.x + Math.floor(k / 65536) - 64, y = Math.floor(k / 128) % 512, z = t.z + (k % 128) - 64; a[i++] = x; a[i++] = y; a[i++] = z; a[i++] = v; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    L = { a, x0, x1, z0, z1 };
  }
  if (treeCache.size > 600) treeCache.delete(treeCache.keys().next().value);
  treeCache.set(k, L); return L;
}
function drawBigTrees(seed, out, x0, z0) {
  const g0x = Math.floor((x0 - BIG_REACH) / BIG), g1x = Math.floor((x0 + CW + BIG_REACH) / BIG), g0z = Math.floor((z0 - BIG_REACH) / BIG), g1z = Math.floor((z0 + CW + BIG_REACH) / BIG);
  for (let gz = g0z; gz <= g1z; gz++) for (let gx = g0x; gx <= g1x; gx++) {
    const L = bigTreeBlocks(seed, gx, gz); if (!L || L.x1 < x0 || L.x0 >= x0 + CW || L.z1 < z0 || L.z0 >= z0 + CW) continue;
    const A = L.a;
    for (let j = 0; j < A.length; j += 4) {
      const lx = A[j] - x0, lz = A[j + 2] - z0; if (lx < 0 || lx >= CW || lz < 0 || lz >= CW) continue;
      const wy = A[j + 1], b = A[j + 3] >> 1, log = A[j + 3] & 1;
      const i = idx(lx, wy, lz), o = out[i];
      if (log ? (o === 0 || o === ID.tallgrass || o === ID.fern || o === ID.flower_red || o === ID.flower_yellow || o === ID.flower_blue || o === ID.leaves || o === ID.pine_leaves || o === ID.maple_leaves) : (o === 0 || o === ID.tallgrass || o === ID.fern || o === ID.flower_red || o === ID.flower_yellow || o === ID.flower_blue)) out[i] = b;
    }
  }
}
// the understory: a bush on the 6x6 grid under the groves (and a few in the open)
function bushAt(seed, gx, gz) {
  const r = hash2(gx, gz, seed + 181);
  const tx = gx * CELL + (r % CELL), tz = gz * CELL + ((r >>> 8) % CELL);
  const s = sampleColumn(seed, tx, tz);
  if (s.h <= SEA || s.river > 0.2 || s.site || (s.biome !== BIOME.PLAINS && s.biome !== BIOME.REDHILLS && s.biome !== BIOME.SNOW)) return null;
  const grove = fbm2(tx / 140, tz / 140, seed + 133, 2), dens = 40 + Math.max(0, grove) * 900;
  if ((r >>> 16) % 1000 >= dens || Math.hypot(tx, tz) < 90 || cleared(seed, tx, tz)) return null;
  return { x: tx, z: tz, y: s.h + 1, sp: s.biome === BIOME.REDHILLS ? 'maple' : s.biome === BIOME.SNOW ? 'pine' : 'broad', v: hash2(tx, tz, seed + 183) };
}
function drawBush(t, out, x0, z0) {
  bush(makeRng(t.v), t.x, t.y, t.z, (a, b, c, kind) => {
    const lx = a - x0, lz = c - z0; if (lx < 0 || lx >= CW || lz < 0 || lz >= CW || b < 1 || b >= CH) return;
    const i = idx(lx, b, lz), o = out[i]; if (o === 0 || o === ID.tallgrass || o === ID.fern || o === ID.flower_red || o === ID.flower_yellow || o === ID.flower_blue) out[i] = blockFor(ID, t.sp, kind);
  });
}

function drawTree(t, out, x0, z0) {
  const put = (wx, wy, wz, b, over = false) => {
    const lx = wx - x0, lz = wz - z0;
    if (lx < 0 || lx >= CW || lz < 0 || lz >= CW || wy < 1 || wy >= CH) return;
    const i = idx(lx, wy, lz);
    if (over || out[i] === 0 || out[i] === ID.tallgrass || out[i] === ID.flower_red || out[i] === ID.flower_yellow || out[i] === ID.fern) out[i] = b;
  };
  const v = t.v, rnd = k => ((v >>> k) & 255) / 255;
  if (t.kind === 'broad' || t.kind === 'maple') {
    // a trunk, two or three branches, and a crown made of overlapping blobs
    const H = 5 + (v % 4), leaf = t.kind === 'maple' ? ID.maple_leaves : ID.leaves;
    for (let y = 0; y < H; y++) put(t.x, t.y + y, t.z, ID.log, true);
    const blobs = [[0, H + 0.5, 0, 2.6 + rnd(4) * 1.1]];
    const nb = 2 + (v % 2);
    for (let k = 0; k < nb; k++) {
      const a = rnd(8 + k * 3) * 6.283, len = 2 + (k & 1), bx = Math.round(Math.cos(a) * len), bz = Math.round(Math.sin(a) * len), by = H - 2 + k;
      for (let s2 = 1; s2 <= len; s2++) put(t.x + Math.round(bx * s2 / len), t.y + by - 1 + Math.round(s2 / 2), t.z + Math.round(bz * s2 / len), ID.log, true);
      blobs.push([bx, by + 1.2, bz, 1.8 + rnd(12 + k) * 0.9]);
    }
    for (const [ox, oy, oz, R] of blobs) {
      const r = Math.ceil(R);
      for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        const d = ((dx) ** 2 + (dz) ** 2) / (R * R) + (dy * dy) / (R * R * 0.6);
        const jag = (hash3(t.x + ox + dx, t.y + dy, t.z + oz + dz, 17) & 255) / 255 * 0.3;
        if (d < 1.05 - jag) put(t.x + ox + dx, Math.floor(t.y + oy + dy), t.z + oz + dz, leaf);
      }
    }
  } else if (t.kind === 'pine') {
    const H = 7 + (v % 5);
    for (let y = 0; y < H; y++) put(t.x, t.y + y, t.z, ID.pine_log, true);
    for (let y = 2; y <= H; y++) {
      const fromTop = H - y, r = fromTop % 3 === 2 ? 1 : Math.min(3, 1 + Math.floor(fromTop / 2.2));
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dz * dz <= r * r + 0.5 && (dx || dz)) put(t.x + dx, t.y + y, t.z + dz, (y > H - 3 || (dx * dx + dz * dz) >= r * r - 1) && t.y > SEA + 14 ? ID.snow_leaves : ID.pine_leaves);
    }
    put(t.x, t.y + H, t.z, ID.pine_leaves); put(t.x, t.y + H + 1, t.z, ID.pine_leaves);
  } else if (t.kind === 'mangrove') {
    const H = 5 + (v % 3);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { put(t.x + dx * 2, t.y - 1, t.z + dz * 2, ID.mangrove_log, true); put(t.x + dx * 2, t.y, t.z + dz * 2, ID.mangrove_log, true); put(t.x + dx, t.y + 1, t.z + dz, ID.mangrove_log, true); }
    for (let y = 1; y < H; y++) put(t.x, t.y + y, t.z, ID.mangrove_log, true);
    for (let dy = 0; dy <= 1; dy++) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      if (dx * dx + dz * dz > (dy ? 5 : 11)) continue;
      put(t.x + dx, t.y + H + dy, t.z + dz, ID.mangrove_leaves);
    }
  } else if (t.kind === 'bamboo') {
    // a clump of thin culms with leaf tufts
    for (let k = 0; k < 5; k++) {
      const dx = ((v >>> (k * 3)) % 3) - 1, dz = ((v >>> (k * 3 + 9)) % 3) - 1, L = 6 + ((v >>> (k * 2)) % 7);
      for (let y = 0; y < L; y++) put(t.x + dx, t.y + y, t.z + dz, ID.bamboo);
      put(t.x + dx, t.y + L, t.z + dz, ID.bamboo_leaves);
      for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (((v >>> (k + ax + 2 * az + 3)) & 3) === 0) put(t.x + dx + ax, t.y + L - 2, t.z + dz + az, ID.bamboo_leaves);
    }
  } else if (t.kind === 'dry') {
    put(t.x, t.y, t.z, ID.drybush);
  }
}

// Rock strata (v5): bands 1..7 blocks thick laid out once per seed, so no two neighbouring bands repeat a spacing;
// the stack is tilted and folded over ~150 m and wrinkled over ~45 m and ~13 m, so cliffs show dipping, pinching
// layers instead of level stripes. Soft bands (slate, limestone, sand) weather back a block on open faces, which gives
// the cliffs ledges. Deep rock: granite and basalt; near the surface: slate and limestone; red hills: red rock and sand.
const STRATA_HI = [ID.slate, ID.limestone, ID.granite, ID.limestone, ID.slate, ID.mossy, ID.limestone, ID.granite];
const STRATA_LO = [ID.granite, ID.slate, ID.basalt, ID.granite, ID.basalt, ID.slate, ID.granite, ID.basalt];
const STRATA_RED = [ID.stone, ID.redsand, ID.limestone, ID.redsand, ID.granite, ID.stone, ID.redsand, ID.limestone];
const SOFT = new Uint8Array(ID.basalt + 64); SOFT[ID.slate] = SOFT[ID.limestone] = SOFT[ID.redsand] = 1;
const OFF = 64, strataCache = new Map();
function strataOf(seed) {   // per warped height yy (+OFF): [hi, lo, red] material, 0 = plain rock
  let t = strataCache.get(seed); if (t) return t;
  t = [new Uint16Array(CH + 2 * OFF), new Uint16Array(CH + 2 * OFF), new Uint16Array(CH + 2 * OFF)];
  for (let y = 0, k = 0; y < CH + 2 * OFF; k++) {
    const r = hash2(k, 11, seed + 303), plain = 1 + (r & 3) + ((r >>> 2) & 1) * 2, band = 1 + ((r >>> 4) % 5);   // 1..6 plain, then 1..5 of a layer
    y += plain;
    for (let j = 0; j < band && y < CH + 2 * OFF; j++, y++) { t[0][y] = STRATA_HI[(r >>> 8) & 7]; t[1][y] = STRATA_LO[(r >>> 11) & 7]; t[2][y] = STRATA_RED[(r >>> 14) & 7]; }
  }
  strataCache.set(seed, t); if (strataCache.size > 8) strataCache.delete(strataCache.keys().next().value);
  return t;
}
const SLAB_OF = new Uint16Array(ID.basalt + 64);
SLAB_OF[ID.grass] = ID.grass_slab; SLAB_OF[ID.dirt] = ID.dirt_slab; SLAB_OF[ID.sand] = ID.sand_slab; SLAB_OF[ID.snow] = ID.snow_slab;
SLAB_OF[ID.gravel] = ID.gravel_slab; SLAB_OF[ID.redrock] = ID.redrock_slab; SLAB_OF[ID.stone] = ID.stone_slab; SLAB_OF[ID.mossy] = ID.stone_slab;
const HW = CW + 2, HM = new Int16Array(HW * HW), SM = new Array(CW * CW);

// This file is genVersion 8 (v8, M7: sky islands, Thành Chìm, Xác Khí Cầu, grand Ga Cũ and Thành Đá Vỡ; v7, M6: the NPC rail line, stations, viaduct, Ga Cũ, Thành Đá Vỡ, Cầu Dẫn Nước; v6: rivers with big meanders, narrow and wide reaches, sand only on inner bends; from v5,
// render audit #10: meandering river with sloped banks, slabs on gentle slopes, broken
// mountain faces, irregular strata). Older versions are frozen copies (gen_v2/ .. gen_v5/, picked by gen.js), so
// old worlds keep generating exactly what they generated before and edits never disagree with the terrain (TDD §7, D-10).
export const GEN_LATEST = 8;
export function generateColumn(seed, cx, cz, out = new Uint16Array(CW * CH * CW)) {
  out.fill(0);
  const x0 = cx * CW, z0 = cz * CW, ST = strataOf(seed);
  // heights of the column and a 1-block ring round it, sampled once: slopes, open cliff faces and slabs read them
  for (let z = -1; z <= CW; z++) for (let x = -1; x <= CW; x++) {
    const s = sampleColumn(seed, x0 + x, z0 + z); HM[(z + 1) * HW + x + 1] = s.h;
    if (x >= 0 && x < CW && z >= 0 && z < CW) SM[z * CW + x] = s;
  }
  for (let z = 0; z < CW; z++) for (let x = 0; x < CW; x++) {
    const wx = x0 + x, wz = z0 + z;
    const s = SM[z * CW + x], h = s.h, biome = s.biome, hi = (z + 1) * HW + x + 1;
    const hxm = HM[hi - 1], hxp = HM[hi + 1], hzm = HM[hi - HW], hzp = HM[hi + HW];
    const slope = Math.max(Math.abs(hxp - h), Math.abs(hzp - h)), slope4 = Math.max(slope, Math.abs(hxm - h), Math.abs(hzm - h));
    const lowN = Math.min(hxm, hxp, hzm, hzp);   // cells above the lowest neighbour stand on an open face
    const steep = slope >= 3;
    const beach = h <= SEA + 1 && h >= SEA - 3;
    let top, filler;
    if (biome === BIOME.DESERT) { top = ID.sand; filler = ID.sand; }
    else if (biome === BIOME.REDHILLS) { top = steep || h > SEA + 26 ? ID.redrock : ID.grass; filler = ID.redrock; }
    else if (biome === BIOME.SNOW) { top = h > SEA + 8 ? ID.snow : ID.grass; filler = ID.dirt; }
    else if (biome === BIOME.SWAMP) { top = h < SEA ? ID.clay : ID.grass; filler = ID.dirt; }
    else { top = ID.grass; filler = ID.dirt; }
    if (beach && s.river <= 0.05 && biome !== BIOME.SWAMP && biome !== BIOME.REDHILLS) top = filler = ID.sand;   // sea shores
    // river banks (v6): sand and gravel only on point bars (inner bends; patches along the other rivers); elsewhere the
    // grass meets the water and the drowned bank is dirt, with a rare gravel patch
    if (beach && s.river > 0.05 && biome !== BIOME.SWAMP) {
      const bar = s.bar !== undefined ? s.bar : value2(wx / 40, wz / 40, seed + 217) > 0.3 ? 1 : 0, g = value2(wx / 7, wz / 7, seed + 215);
      if (bar > 0.35) { top = filler = g > 0.62 ? ID.gravel : ID.sand; }
      else if (h < SEA) { top = g > 0.62 ? ID.gravel : ID.dirt; filler = ID.dirt; }
    }
    if (h < SEA - 3) top = s.river > 0.3 ? ID.gravel : (hash2(wx, wz, seed + 5) & 3) ? ID.sand : ID.gravel;
    if (steep && h > SEA + 6 && biome !== BIOME.DESERT) { top = biome === BIOME.REDHILLS ? ID.redrock : (slope >= 6 ? ID.stone : (h > SEA + 60 ? ID.snow : ID.mossy)); filler = biome === BIOME.REDHILLS ? ID.redrock : ID.stone; }
    if (h > SEA + 70 && !(steep && slope >= 6)) top = ID.snow;
    // M8 (C-2.6): Diêm Tiêu crusts in patches on the flat desert floor (Sa Mạc Đồng), never on the shore
    if (biome === BIOME.DESERT && !steep && !beach && h > SEA + 2 && top === ID.sand && value2(wx / 11, wz / 11, seed + 331) > 0.4 && (hash2(wx, wz, seed + 332) & 7) < 5) top = ID.ore_saltpeter;
    out[idx(x, 0, z)] = ID.bedrock;
    // strata: one warp per column (tilt and folds), looked up per cell
    const warp = Math.floor(value2(wx / 150, wz / 150, seed + 304) * 16 + value2(wx / 45, wz / 45, seed + 301) * 5 + value2(wx / 13, wz / 13, seed + 302) * 1.6) + OFF;
    const red = biome === BIOME.REDHILLS;
    // cliff faces (steep mountain or hill sides above the water): 3D noise pushes ledges out over the face and bites
    // hollows into it; soft strata weather back a block where the face is open
    const cliff = steep && h > SEA + 6 && biome !== BIOME.DESERT && biome !== BIOME.SWAMP;
    const A = cliff ? Math.min(7, slope4 * 0.9) : 0;
    let ytop = h;
    if (A) for (let y = h + 1; y <= h + A && y < CH - 2; y++) { if (A * value3(wx / 9, y / 5, wz / 9, seed + 79) > y - h + 0.5) ytop = y; else break; }
    // overhangs: on hills and mountains, carve 3D noise out of the open face so cliffs lean. v6 fix: only cells above the
    // lowest neighbour (on the face) and at most 6 below the surface, so a hollow always opens sideways under a short
    // overhang; v4/v5 carved 14-deep hollows under a 2-block crust, which read as sheets of ground floating in the sky
    const band = s.mount > 0.15 || red ? 14 : 0, bandLo = Math.max(h - 6, lowN);
    for (let y = 1; y <= ytop; y++) {
      let b = y === ytop ? top : y > h - 4 && y <= h ? filler : ID.stone;
      if (b === ID.stone) { const m = ST[red ? 2 : y < 34 ? 1 : 0][y + warp]; b = m || (red ? ID.redrock : ID.stone); }
      if (A && y < h - 1 && y > lowN && y > SEA) {
        if (SOFT[b] || A * value3(wx / 9, y / 5, wz / 9, seed + 79) < y - h - 2.5) b = 0;   // weathered soft band, or a hollow under a ledge
      }
      if (band && b && y > bandLo && y < h - 1) {
        const n = value3(wx / 14, y / 9, wz / 14, seed + 77);
        if (n > 0.42 + (h - y) / band * 0.4) b = 0;
      }
      if (b && y < h - 3) {
        const c1 = value3(wx / 26, y / 14, wz / 26, seed + 71), c2 = value3(wx / 26, y / 14, wz / 26, seed + 89);
        const cav = value3(wx / 40, y / 18, wz / 40, seed + 97);
        if (y > 4 && ((Math.abs(c1) < 0.075 && Math.abs(c2) < 0.075) || (y < 40 && cav > 0.62))) b = y < 11 ? ID.lava : 0;
        else {
          const r = hash3(wx, y, wz, seed + 101) % 1000;
          if (r < 9 && y < 110) b = ID.ore_coal;
          else if (r < 14 && y > 20 && y < 80) b = ID.ore_copper;
          else if (r < 18 && y < 64) b = ID.ore_iron;
          else if (r < 21 && y > 20 && y < 70 && (biome === BIOME.SNOW || r < 20)) b = ID.ore_tin;
          else if (r < 22 && y < 30) b = ID.ore_silver;
          else if (r < 24 && y > 4 && y < 25 && (hash3(wx >> 3, y >> 3, wz >> 3, seed + 107) & 3) === 0) b = ID.ore_sulfur;
          else if (r < 25 && y < 40 && biome === BIOME.BAMBOO) b = ID.ore_jade;
          else if (r < 30 && y < 40) b = ID.gravel;
        }
      }
      out[idx(x, y, z)] = b;
    }
    for (let y = h + 1; y <= SEA; y++) if (!out[idx(x, y, z)]) out[idx(x, y, z)] = ID.water;
    const ground = out[idx(x, h, z)];
    // half blocks: on a smooth slope (no neighbour more than 1 away) a column one lower than a neighbour gets a slab of
    // its own top, so each 1-block step reads as two half steps and hills read as slopes instead of staircases
    if (!A && h >= SEA && !s.site && !(s.river > 0.5) && slope4 <= 1 && (hxm > h || hxp > h || hzm > h || hzp > h) && SLAB_OF[ground] && out[idx(x, h + 1, z)] === 0) out[idx(x, h + 1, z)] = SLAB_OF[ground];
    // ground cover
    else if (h > SEA && ground === ID.grass && out[idx(x, h + 1, z)] === 0 && !s.site && !(s.river > 0.04)) {   // v6: bare grass along the river banks
      const r = hash2(wx, wz, seed + 151) % 1000;
      const g = [260, 330, 120, 0, 90, 0, 380][biome];
      if (r < g) out[idx(x, h + 1, z)] = r < 18 ? ID.flower_red : r < 32 ? ID.flower_yellow : r < 40 ? ID.flower_blue : biome === BIOME.BAMBOO && r < 120 ? ID.fern : ID.tallgrass;
    } else if (h > SEA && biome === BIOME.DESERT && out[idx(x, h + 1, z)] === 0 && hash2(wx, wz, seed + 152) % 1000 < 6) out[idx(x, h + 1, z)] = ID.drybush;
  }
  // glowing mushrooms on cave floors
  for (let z = 0; z < CW; z++) for (let x = 0; x < CW; x++) for (let y = 12; y < 60; y++) {
    const i = idx(x, y, z);
    if (out[i] === 0 && out[idx(x, y - 1, z)] === ID.stone && y < 50 && hash3(x0 + x, y, z0 + z, seed + 160) % 1000 < 12) out[i] = ID.glowshroom;
  }
  const g0x = Math.floor((x0 - REACH) / CELL), g1x = Math.floor((x0 + CW + REACH) / CELL), g0z = Math.floor((z0 - REACH) / CELL), g1z = Math.floor((z0 + CW + REACH) / CELL);
  for (let gz = g0z; gz <= g1z; gz++) for (let gx = g0x; gx <= g1x; gx++) { const t = treeAt(seed, gx, gz); if (t) drawTree(t, out, x0, z0); }   // v8: bamboo and mangrove only (treeAt)
  drawBigTrees(seed, out, x0, z0);
  for (let gz = g0z; gz <= g1z; gz++) for (let gx = g0x; gx <= g1x; gx++) { const t = bushAt(seed, gx, gz); if (t) drawBush(t, out, x0, z0); }
  stamp(seed, cx, cz, out);
  return out;
}
