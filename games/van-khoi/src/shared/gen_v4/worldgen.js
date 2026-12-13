// FROZEN copy for genVersion 4 (worlds made by M5 builds up to rev 20261212i). Do not edit: those worlds regenerate
// their untouched terrain with this code (TDD §7). tests/genversion.test.mjs guards it. Copied verbatim from src/shared before v5.
// Deterministic terrain for one 16x192x16 column. Same (seed, cx, cz) -> same bytes on every engine: only integer
// hashes and + - * / floor, no Math.sin/exp/pow.
import { hash2, hash3 } from '../hash.js?v=20261213d';
import { value2, value3, fbm2 } from '../noise.js?v=20261213d';
import { ID } from '../blocks.js?v=20261213d';
import { zones, stamp } from './structures.js?v=20261213d';

export const CW = 16, CH = 192, SEA = 62;
export const idx = (x, y, z) => (y * CW + z) * CW + x;
export const BIOME = { PLAINS: 0, BAMBOO: 1, REDHILLS: 2, DESERT: 3, SNOW: 4, OCEAN: 5, SWAMP: 6 };
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// Terrain shaped by sites (starter plateau, structure foundations) and the starter meadow around the origin.
export function sampleColumn(seed, wx, wz) {
  const s = sampleBase(seed, wx, wz);
  // starter meadow: gentle plains within ~250 m of the origin, fading out by 450 m, with its own meandering river
  const d = Math.sqrt(wx * wx + wz * wz), w = 1 - sstep(220, 450, d);
  if (w > 0) {
    const gentle = SEA + 5 + fbm2(wx / 120, wz / 120, seed + 201, 3) * 6 + fbm2(wx / 30, wz / 30, seed + 202, 2) * 1.2;
    s.h = Math.floor(lerp(s.h, gentle, w));
    if (w > 0.5) { s.biome = BIOME.PLAINS; s.mount = 0; }
    // meandering: two noise octaves bend the course, width breathes between ~5 and ~11 blocks; banks grade down over
    // ~12 blocks to a sandy shelf at sea level so the river reads as a river, not a canal
    let rx = 80 + fbm2(wz / 130, 0.5, seed + 203, 2) * 70 + value2(wz / 41, 3.5, seed + 204) * 20 + value2(wz / 19, 9.5, seed + 206) * 3;
    if (wz > -130 && wz < 130) rx = Math.max(rx, 112);   // keep clear of the village (r 64 + edge 20)
    const rv = Math.abs(wx - rx);
    const half = 4 + value2(wz / 60, 7.5, seed + 205) * 3, inv = sstep(0.2, 0.5, w);
    // fixed cross-section by distance from the centre line only (never mixed with the meadow height, so the bed has
    // no terraces): flat bed SEA-3, shelving up to a sand beach level with the water, then a grass bank that blends
    // into the meadow over ~14 blocks
    const prof = rv < half - 1 ? SEA - 3 : rv < half + 1 ? SEA - 2 : rv < half + 2.5 ? SEA - 1 : rv < half + 5 ? SEA : SEA + 1;
    const k = (1 - sstep(half + 5, half + 19, rv)) * inv;
    if (k > 0) { s.h = Math.round(lerp(s.h, prof, rv < half + 5 ? inv : k)); s.river = Math.max(s.river, rv < half + 2.5 ? inv : k * 0.25); }
  }
  for (const z of zones(seed)) {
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
  const ridgeN = fbm2(wx / 340, wz / 340, seed + 43, 5);
  const ridge = 1 - Math.abs(ridgeN) * 2.2;                       // sharp crests where the noise crosses zero
  const detail = fbm2(wx / 40, wz / 40, seed + 53, 3);
  const riverN = Math.abs(fbm2(wx / 520, wz / 520, seed + 61, 4));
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
  const mount = sstep(0.05, 0.45, cont + hills * 0.35) * Math.max(0, ridge);
  if (biome === BIOME.SNOW) h += mount * 92 + Math.max(0, hills) * 18;
  else if (biome === BIOME.REDHILLS) h += mount * 44 + Math.max(0, hills) * 18;
  else if (biome === BIOME.PLAINS || biome === BIOME.BAMBOO) h += mount * 26;
  else if (biome === BIOME.SWAMP) h = lerp(h, SEA + 0.6 + detail * 1.2, 0.85);
  else if (biome === BIOME.DESERT) h += Math.max(0, hills) * 6 + Math.abs(detail) * 3;
  h = lerp(SEA - 14 + cont * 25, h, land);
  // rivers: a band where the river noise is near zero, carved below sea level with soft banks
  let river = 0;
  if (biome !== BIOME.OCEAN) {
    river = 1 - sstep(0.012, 0.05, riverN);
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
  const kinds = { 0: 'broad', 1: p % 3 === 0 ? 'broad' : 'bamboo', 2: 'maple', 3: 'dry', 4: 'pine', 6: 'mangrove' };
  return { x: tx, z: tz, y: s.h + 1, kind: kinds[s.biome], v: hash2(tx, tz, seed + 7) };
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

// Rock strata: bands 2..7 blocks thick, gently warped, in a sequence that changes with depth (granite and basalt
// deep, slate and limestone near the surface), so cliffs show layers instead of one flat grey wall.
const STRATA_HI = [ID.stone, ID.slate, ID.stone, ID.limestone, ID.stone, ID.limestone, ID.slate, ID.granite];
const STRATA_LO = [ID.stone, ID.granite, ID.slate, ID.stone, ID.basalt, ID.granite, ID.stone, ID.basalt];
function stratum(seed, wx, y, wz) {
  const warp = Math.floor(value2(wx / 70, wz / 70, seed + 301) * 7 + value2(wx / 17, wz / 17, seed + 302) * 1.5);
  const yy = y + warp, band = Math.floor(yy / 5), r = hash2(band, 0, seed + 303);
  if (((yy % 5) + 5) % 5 >= 2 + (r & 3)) return ID.stone;     // varied thickness: part of each band is plain stone
  return (y < 34 ? STRATA_LO : STRATA_HI)[(r >>> 3) & 7];
}

// ver = the world's genVersion: 2 = M1 worlds, 3 = from M2 (ores), 4 = from M5 (towns, seeded clock tower; terrain below is unchanged from 3). Old worlds keep generating
// exactly what they generated before, so edits and terrain never disagree (TDD §7, D-10).
export const GEN_LATEST = 4;
export function generateColumn(seed, cx, cz, out = new Uint16Array(CW * CH * CW), ver = GEN_LATEST) {
  out.fill(0);
  const x0 = cx * CW, z0 = cz * CW;
  for (let z = 0; z < CW; z++) for (let x = 0; x < CW; x++) {
    const wx = x0 + x, wz = z0 + z;
    const s = sampleColumn(seed, wx, wz), h = s.h, biome = s.biome;
    const slope = Math.max(Math.abs(sampleColumn(seed, wx + 1, wz).h - h), Math.abs(sampleColumn(seed, wx, wz + 1).h - h));
    const steep = slope >= 3;
    const beach = h <= SEA + 1 && h >= SEA - 3;
    let top, filler;
    if (biome === BIOME.DESERT) { top = ID.sand; filler = ID.sand; }
    else if (biome === BIOME.REDHILLS) { top = steep || h > SEA + 26 ? ID.redrock : ID.grass; filler = ID.redrock; }
    else if (biome === BIOME.SNOW) { top = h > SEA + 8 ? ID.snow : ID.grass; filler = ID.dirt; }
    else if (biome === BIOME.SWAMP) { top = h < SEA ? ID.clay : ID.grass; filler = ID.dirt; }
    else { top = ID.grass; filler = ID.dirt; }
    if (beach && biome !== BIOME.SWAMP && biome !== BIOME.REDHILLS) top = filler = ID.sand;
    if (h < SEA - 3) top = s.river > 0.3 ? ID.gravel : (hash2(wx, wz, seed + 5) & 3) ? ID.sand : ID.gravel;
    if (steep && h > SEA + 6 && biome !== BIOME.DESERT) { top = biome === BIOME.REDHILLS ? ID.redrock : (slope >= 6 ? ID.stone : (h > SEA + 60 ? ID.snow : ID.mossy)); filler = biome === BIOME.REDHILLS ? ID.redrock : ID.stone; }
    if (h > SEA + 70 && !(steep && slope >= 6)) top = ID.snow;
    out[idx(x, 0, z)] = ID.bedrock;
    // overhangs: on hills and mountains, carve 3D noise out of the upper band so cliffs lean and arches form
    const band = s.mount > 0.15 || biome === BIOME.REDHILLS ? 14 : 0;
    for (let y = 1; y <= h; y++) {
      let b = y === h ? top : y > h - 4 ? filler : ID.stone;
      if (b === ID.stone) b = biome === BIOME.REDHILLS ? (((y >> 2) & 1) ? ID.redrock : ID.stone) : stratum(seed, wx, y, wz);
      if (band && y > h - band && y < h - 1) {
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
          else if (ver >= 3 && r < 21 && y > 20 && y < 70 && (biome === BIOME.SNOW || r < 20)) b = ID.ore_tin;
          else if (ver >= 3 && r < 22 && y < 30) b = ID.ore_silver;
          else if (ver >= 3 && r < 24 && y > 4 && y < 25 && (hash3(wx >> 3, y >> 3, wz >> 3, seed + 107) & 3) === 0) b = ID.ore_sulfur;
          else if (ver >= 3 && r < 25 && y < 40 && biome === BIOME.BAMBOO) b = ID.ore_jade;
          else if (r < (ver >= 3 ? 30 : 24) && y < 40) b = ID.gravel;
        }
      }
      out[idx(x, y, z)] = b;
    }
    for (let y = h + 1; y <= SEA; y++) if (!out[idx(x, y, z)]) out[idx(x, y, z)] = ID.water;
    // ground cover
    if (h > SEA && out[idx(x, h, z)] === ID.grass && out[idx(x, h + 1, z)] === 0 && !s.site) {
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
  for (let gz = g0z; gz <= g1z; gz++) for (let gx = g0x; gx <= g1x; gx++) { const t = treeAt(seed, gx, gz); if (t) drawTree(t, out, x0, z0); }
  stamp(seed, cx, cz, out);
  return out;
}
