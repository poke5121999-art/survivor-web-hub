// Pixel texture mode (?tex=pixel): 16x16 texels per face, a few flat colours per material, hand-placed texel features.
// Everything is painted by code (nothing copied from any game). Layers without a hand-painted function fall back to the
// 64 px painter: 4x4 box average, then a 4-colour palette snap (k-means on the layer's texels).
import { hash2 } from './hash.js?v=20261223a';

export const TP = 16;
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const pal = a => a.map(hex);
const R = (x, y, s) => hash2(((x % 16) + 16) % 16, ((y % 16) + 16) % 16, s) / 4294967296;   // tiles on the 16 grid
const A = (c, a = 255) => [c[0], c[1], c[2], a];
const mulc = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const pick = (p, w, v) => { let a = 0; for (let i = 0; i < p.length; i++) { a += w[i]; if (v < a) return p[i]; } return p[p.length - 1]; };
const blob = (x, y, s) => R(x >> 1, y >> 1, s) * 0.62 + R(x, y, s + 7) * 0.38;   // 2x2 clusters with single-texel jitter
const speck = (p, w, x, y, s) => A(pick(p, w, blob(x, y, s)));

const stoneLike = (cols, s, crack = 0) => (x, y) => {
  const p = pal(cols); let c = pick(p, [0.24, 0.56, 0.2], blob(x, y, s));
  if (crack && R(x >> 1, y, s + 3) < crack && R(x, y >> 1, s + 4) < 0.5) c = mulc(c, 0.8);
  return A(c);
};
const P = {};
P.stone = stoneLike(['#777a80', '#8d9096', '#a5a8ad'], 1, 0.1);
P.slate = stoneLike(['#3f454d', '#4e555e', '#626a75'], 140, 0.06);
P.limestone = stoneLike(['#b6a98f', '#c9bda2', '#dcd1b8'], 143);
P.granite = stoneLike(['#85706a', '#9a8279', '#ad968d'], 146);
P.basalt = stoneLike(['#26272b', '#35373c', '#46484f'], 148);
P.concrete = stoneLike(['#a8a6a1', '#b8b6b0', '#c8c6c0'], 232);
P.bedrock = stoneLike(['#1b1b1f', '#2f2f35', '#4b4b53'], 26);
P.cloudstone = stoneLike(['#bccbe0', '#d8e4f0', '#f4f8fc'], 102);
P.clay = stoneLike(['#8896a4', '#9aa8b5', '#adb9c4'], 23);
P.dirt = (x, y) => {
  const p = pal(['#6b4326', '#855634', '#9b6b42', '#b89a78']); const v = blob(x, y, 6);
  return A(R(x, y, 9) < 0.03 ? p[3] : v < 0.2 ? p[0] : v > 0.8 ? p[2] : p[1]);
};
P.farmland = (x, y) => { const c = P.dirt(x, y); return A(mulc(c, y % 4 === 0 ? 0.55 : 0.78)); };
P.grass_top = (x, y) => {
  const p = pal(['#4a7436', '#568340', '#5e8e47', '#6c9d52']), v = R(x >> 1, y >> 1, 10);
  return A(R(x, y, 12) < 0.05 ? p[3] : v < 0.2 ? p[0] : v < 0.85 ? p[1] : p[2]);
};
const grassEdge = x => 3 + (R(x, 3, 15) < 0.45 ? 1 : 0) + (R(x, 4, 16) < 0.15 ? 1 : 0);
P.grass_side = (x, y) => {
  const e = grassEdge(x);
  if (y < e) return P.grass_top(x, y);
  if (y === e && R(x, 5, 17) < 0.6) return A(mulc(P.grass_top(x, y), 0.8));
  return P.dirt(x, y);
};
P.grass_slab_side = (x, y) => (y < 8 ? P.dirt(x, y) : P.grass_side(x, y - 8));
P.sand = (x, y) => speck(pal(['#cdb77a', '#dcc88e', '#ebdca6']), [0.2, 0.6, 0.2], x, y, 16);
P.redsand = (x, y) => speck(pal(['#a85a38', '#bd6c44', '#d28558']), [0.2, 0.6, 0.2], x, y, 21);
P.snow = (x, y) => speck(pal(["#e4ecf5", "#eef3f9", "#f8fbff"]), [0.12, 0.6, 0.28], x, y, 60);
P.snow_side = (x, y) => { const e = 4 + (R(x, 3, 62) < 0.5 ? 1 : 0) + (R(x, 4, 63) < 0.2 ? 1 : 0); return y < e ? P.snow(x, y) : P.dirt(x, y); };
P.snow_slab_side = (x, y) => (y < 8 ? P.dirt(x, y) : P.snow_side(x, y - 8));
P.gravel = (x, y) => { const p = pal(['#6a6560', '#7e7872', '#968f88', '#aaa39b']); return A(pick(p, [0.2, 0.3, 0.3, 0.2], R((x + (y >> 2) * 3) >> 1, y >> 1, 25))); };
P.cobble = (x, y) => {
  const row = y >> 2, ox = x + (row & 1) * 2, cx = ox >> 2, u = ox & 3, v = y & 3, id = R(cx, row, 4);
  const edge = u === 0 || v === 0 || (u === 3 && v === 3);
  if (edge) return A(hex('#6a6d73'));
  const p = pal(['#7a7e84', '#868a90', '#92969c']); let c = p[Math.floor(id * 3) % 3];
  if (u === 1 && v === 1) c = mulc(c, 1.12);
  return A(c);
};
P.mossy = (x, y) => { const s = P.stone(x, y), m = blob(x, y, 68); return m > 0.62 ? A(pick(pal(['#3a6a28', '#4f8a34', '#6aa844']), [0.3, 0.45, 0.25], R(x, y, 69))) : s; };
P.planks = (x, y) => {
  const row = y >> 2, v = y & 3, seamX = (row * 7 + 3) & 15, base = pal(['#b58649', '#bb8d50', '#b08046', '#c0925a'])[row & 3];
  if (v === 3) return A(hex('#94693a'));
  if (x === seamX) return A(hex('#a07645'));
  let c = base; const gr = R(x >> 2, row, 30);
  if (gr < 0.35 && v === 1) c = mulc(c, 0.94);
  if (R(x, y, 31) < 0.04) c = mulc(c, 0.95);
  return A(c);
};
P.log_side = (x, y) => {
  const p = pal(['#7a5f42', '#836648', '#8d6f4e']), kx = x >> 1, ky = Math.floor(y / 3), knot = R(kx, ky, 32) < 0.3;
  return A(knot ? p[2] : R(x, 0, 33) < 0.3 ? p[0] : p[1]);
};
P.pine_bark = (x, y) => { const p = pal(['#3d2517', '#46291a', '#512f1f']); const t = R(x, 0, 34) + (R(x, y >> 3, 35) < 0.3 ? 0.35 : 0); return A(t < 0.3 ? p[0] : t < 0.8 ? p[1] : p[2]); };
P.mangrove_bark = (x, y) => { const p = pal(['#4c3c2a', '#5a4833', '#675439']); const t = R(x, 0, 36) + (R(x, y >> 2, 37) < 0.3 ? 0.4 : 0); return A(t < 0.3 ? p[0] : t < 0.8 ? p[1] : p[2]); };
P.log_top = (x, y) => {
  const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)), r = Math.round(d - 0.5);
  if (r >= 7) return A(hex('#5b3d22'));
  if (r === 6) return A(hex('#6b4a2a'));
  if (r === 0 || r === 1) return A(hex(r === 0 ? '#8c6a3a' : '#b78f55'));
  return A(hex(r % 2 === 0 ? '#c9a266' : '#b78f55'));
};
// leaves: opaque, 8x8 chunky texels (2x2 cells), a mid green with darker diamond-ish cells and a few lighter ones
const leaf = (cols, s) => (x, y) => {
  const p = pal(cols), cx = x >> 1, cy = y >> 1, v = R(cx, cy, s) * (((cx + cy) & 1) ? 0.85 : 1.1);
  return A(v < 0.3 ? p[0] : v < 0.92 ? p[1] : p[2]);
};
P.leaves = leaf(['#17400e', '#2c5f1b', '#3a7424'], 40);
P.pine_leaves = leaf(['#10301f', '#184530', '#235c40'], 44);
P.snow_leaves = (x, y) => { const b = P.pine_leaves(x, y); return R(x >> 1, y >> 1, 48) > 0.55 ? A(pick(pal(['#e3ecf6', '#f5f9fd']), [0.5, 0.5], R(x, y, 49))) : b; };
P.maple_leaves = leaf(['#8a2216', '#b8362a', '#de6a2a'], 52);
P.mangrove_leaves = leaf(['#1c3a18', '#2a5522', '#3e6f2c'], 56);
P.bonsai_leaf = leaf(['#1f4a14', '#2c5f1b', '#3a7424'], 216);
P.stone_brick = (x, y) => {
  const row = y >> 2, v = y & 3, ox = x + (row & 1) * 4, u = ox & 7;
  if (v === 3 || u === 7) return A(hex('#767a80'));
  const p = pal(['#868a90', '#8e9298', '#979ba1']); let c = p[Math.floor(R(ox >> 3, row, 205) * 3) % 3];
  if (v === 0) c = mulc(c, 1.1); return A(c);
};
P.ancient_brick = (x, y) => { const c = P.stone_brick(x, y); const m = R(x, y, 210) < 0.12 || (y > 9 && R(x, y, 211) < 0.2); return A(m ? pick(pal(['#3f5a30', '#566f3a']), [0.5, 0.5], R(x, y, 212)) : mulc(c, 0.85)); };
P.xt_brick = (x, y) => {
  const row = y >> 2, v = y & 3, ox = x + (row & 1) * 4, u = ox & 7;
  if (v === 3 || u === 7) return A(hex('#cba98a'));
  const p = pal(['#a04a30', '#aa4e32', '#b45638']); return A(p[Math.floor(R(ox >> 3, row, 251) * 3) % 3]);
};
const ore = (seed, cols) => (x, y) => {
  const o = pal(cols); let hit = 0;
  for (let k = 0; k < 4; k++) {
    const cx = 2 + Math.floor(R(k, 1, seed) * 11), cy = 2 + Math.floor(R(k, 2, seed) * 11), dx = x - cx, dy = y - cy;
    if ((dx === 0 && dy === 0) || (dx === 1 && dy === 0) || (dx === 0 && dy === 1) || (k < 2 && dx === 1 && dy === 1) || (k === 3 && dx === -1 && dy === 0)) hit = 1;
  }
  if (!hit) return P.stone(x, y);
  const t = R(x, y, seed + 9); return A(t < 0.3 ? o[0] : t < 0.75 ? o[1] : o[2]);
};
P.ore_coal = ore(70, ['#101012', '#202024', '#38383e']);
P.ore_copper = ore(74, ['#a8582a', '#d98446', '#4fb08f']);
P.ore_iron = ore(78, ['#a8806a', '#d6b08f', '#f0d8bc']);
P.ore_tin = ore(170, ['#9aa4ae', '#c8d0d8', '#eaf0f5']);
P.ore_silver = ore(174, ['#4c70a8', '#7aa8e0', '#cfe6ff']);
P.ore_sulfur = ore(178, ['#b89c18', '#e8d034', '#fff58a']);
P.ore_jade = ore(182, ['#1d7a52', '#3fc486', '#a6f5cc']);
P.glass = (x, y) => {
  const e = Math.min(x, y, 15 - x, 15 - y);
  if (e === 0) return A(hex('#9cc6d6')); if (e === 1 && (x + y) % 3 === 0) return A(hex('#d6eef6'));
  if ((x === 3 && y === 3) || (x === 4 && y === 4) || (x === 3 && y === 4) || (x === 11 && y === 12) || (x === 12 && y === 11)) return A(hex('#f4fbff'));
  return [0, 0, 0, 0];
};
P.torch = (x, y) => {
  if (y < 5) { const d = Math.abs(x - 7.5); return A(hex(y < 2 ? '#fff0a8' : d < 2.5 ? '#ffc84a' : '#ff8a1e')); }
  const p = pal(['#5a3a1f', '#7d5230', '#94663a']); return A(p[(x >> 1) % 3]);
};
P.water = (x, y) => { const v = blob(x, y, 99); return A(v < 0.2 ? hex('#2a6fb0') : v > 0.86 ? hex('#5aa6dc') : hex('#3585c6')); };
P.lava = (x, y) => { const v = blob(x, y, 97); return A(pick(pal(['#b53a08', '#e8560c', '#ff8a1a', '#ffd25a']), [0.22, 0.4, 0.28, 0.1], v)); };
const grass3 = pal(['#3f8a2e', '#58a63a', '#7ac850']);
P.tallgrass = (x, y) => {
  const cols = [2, 4, 5, 7, 9, 10, 12, 13]; const i = cols.indexOf(x); if (i < 0) return [0, 0, 0, 0];
  const h = 6 + Math.floor(R(x, 0, 90) * 8); if (y < 16 - h) return [0, 0, 0, 0];
  return A(grass3[y < 16 - h + 2 ? 2 : (i & 1) ? 1 : 0]);
};
P.fern = (x, y) => { const d = Math.abs(x - 7.5), t = 15 - y; if (d > 7) return [0, 0, 0, 0]; const reach = Math.max(0, 7 - t * 0.5); if (d <= reach && (((x + y) & 1) === 0 || d < 1)) return A(grass3[(y + x) % 3]); return [0, 0, 0, 0]; };
const flower = (col, seed) => (x, y) => {
  const head = pal([col, '#fff2a0']);
  if (x >= 6 && x <= 8 && y >= 3 && y <= 5) return A(x === 7 && y === 4 ? head[1] : head[0]);
  if (x === 7 && y > 5) return A(grass3[1]);
  if ((x === 6 && y === 11) || (x === 5 && y === 10) || (x === 8 && y === 12) || (x === 9 && y === 11)) return A(grass3[2]);
  return [0, 0, 0, 0];
};
P.flower_red = flower('#d6362c'); P.flower_yellow = flower('#f2c230'); P.flower_blue = flower('#4f7fd8');
P.drybush = (x, y) => { const d = Math.abs(x - 7.5); if (y < 4 || d > (y - 3) * 0.55 + 1 || ((x * 3 + y * 5) % 4 === 0)) return [0, 0, 0, 0]; return A(hex(R(x, y, 95) < 0.5 ? '#8a6a3a' : '#a8884e')); };
P.thatch = (x, y) => { const row = y >> 2, p = pal(['#8c7436', '#a88d4a', '#c8ae66']); return A(((y & 3) === 3) ? mulc(p[0], 0.8) : p[Math.floor(R(x >> 1, row, 120) * 3) % 3]); };
P.path = (x, y) => speck(pal(['#7d6146', '#9c7d5a', '#b89a74']), [0.25, 0.5, 0.25], x, y, 118);
P.chest_top = (x, y) => (x < 1 || y < 1 || x > 14 || y > 14) ? A(hex('#a8832e')) : P.planks(x, y);

const tiles = (cols, s, rowH = 4, bw = 8, dark = 0.85) => (x, y) => { const p = pal(cols), row = Math.floor(y / rowH), v = y % rowH, ox = x + (row & 1) * (bw >> 1), c = p[Math.floor(R(ox >> 2, row, s) * p.length) % p.length]; return A(v === rowH - 1 || ox % bw === 0 ? mulc(c, dark) : c); };
P.xt_lime = (x, y) => speck(pal(['#d6cebb', '#e3dccb', '#ece6d6']), [0.15, 0.6, 0.25], x, y, 243);
P.xt_adobe = (x, y) => speck(pal(['#bd6a40', '#c8774a', '#d2845a']), [0.2, 0.55, 0.25], x, y, 240);
P.xt_sandstone = (x, y) => { const p = pal(['#b85a34', '#c46a40', '#d07a4c']); return A(p[((y >> 2) + (R(x >> 2, y >> 2, 248) < 0.2 ? 1 : 0)) % 3]); };
P.xt_terracotta = tiles(['#a8472a', '#b4502f', '#c05a36'], 254, 4, 8, 0.82);
P.xt_paving = (x, y) => P.cobble(x, y);
P.roof_tile = tiles(['#5a3a30', '#654236', '#704a3c'], 262, 4, 8, 0.84);
P.jade_tile = tiles(['#2c6a55', '#347a60', '#3f8a6e'], 263, 4, 8, 0.85);
P.lacquer_red = (x, y) => speck(pal(['#6e1812', '#7f1d16', '#8f261c']), [0.2, 0.6, 0.2], x, y, 103);
P.black_lacquer = (x, y) => speck(pal(['#14100d', '#1b1410', '#251b15']), [0.2, 0.6, 0.2], x, y, 123);
P.lacquer_jade = (x, y) => speck(pal(['#245c46', '#2c6a53', '#347a60']), [0.2, 0.6, 0.2], x, y, 234);
P.lacquer_gold = (x, y) => speck(pal(['#a8832e', '#b8923a', '#c9a24a']), [0.2, 0.6, 0.2], x, y, 235);
P.lacquer_ink = (x, y) => speck(pal(['#141a20', '#1c242c', '#232d36']), [0.2, 0.6, 0.2], x, y, 236);
P.bamboo_wall = (x, y) => { const p = pal(['#8f8848', '#a8a05a', '#bdb36a']); let c = p[x % 4 === 0 ? 0 : x % 4 === 3 ? 2 : 1]; if (y % 8 === 0) c = mulc(c, 0.85); return A(c); };
P.lantern = (x, y) => {
  const fr = pal(['#3a1a14']), inB = x >= 3 && x <= 12 && y >= 2 && y <= 13;
  if (!inB || y <= 2 || y >= 13 || x === 3 || x === 12) return A(fr[0]);
  const d = Math.hypot(x - 7.5, y - 7.5); return A(hex(d < 2.5 ? '#ffd27a' : d < 4.2 ? '#ee8a3a' : '#c8482a'));
};
const plate = (cols, s, panel = 8, edge = 0.82) => (x, y) => { const p = pal(cols); let c = pick(p, [0.25, 0.5, 0.25], blob(x, y, s)); if (x % panel === 0 || y % panel === 0) c = mulc(c, edge); return A(c); };
P.casing = (x, y) => { let c = plate(['#383d44', '#43484f', '#4e545c'], 220, 16, 0.8)(x, y); if ((x === 2 || x === 13) && (y === 2 || y === 13)) c = A(hex('#7d848c')); return c; };
P.steel_block = plate(['#69727c', '#7a838e', '#8a949f'], 230, 8, 0.86);
P.steel_plate = plate(['#727b85', '#7f8892', '#8b949e'], 231, 16, 0.88);
P.iron = plate(['#454a50', '#50565d', '#5c626a'], 206, 16, 0.9);
P.boiler = (x, y) => { let c = speck(pal(['#6a3a24', '#7a4228', '#8a4e30']), [0.2, 0.6, 0.2], x, y, 222); if (y % 8 === 7) c = A(hex('#4a4f56')); return c; };
P.copper_block = plate(['#9a5530', '#b0643a', '#c37448'], 224, 8, 0.88);
P.rust_plate = plate(['#7a3a1c', '#8c4624', '#a05530'], 278, 8, 0.82);
P.brass = (x, y) => { const p = pal(['#a8832e', '#b8923a', '#c9a24a']); return A(p[(y >> 2) % 3]); };
P.bronze = (x, y) => speck(pal(['#7a5a24', '#8a6a2a', '#9c7a34']), [0.2, 0.6, 0.2], x, y, 213);
P.gear = (x, y) => {
  const d = Math.hypot(x - 7.5, y - 7.5), ang = Math.atan2(y - 7.5, x - 7.5), tooth = Math.cos(ang * 8) > 0.2;
  if (d < 2) return A(hex('#3a3e44')); if (d < 5.2 || (d < 6.8 && tooth)) return A(hex(d < 3.2 ? '#b8923a' : '#c9a24a')); return P.casing(x, y);
};
P.gear_rim = (x, y) => { const e = Math.min(x, y, 15 - x, 15 - y), c = P.brass(x, y); return e < 1 ? A(mulc(c, 0.75)) : c; };
export const HAND_PAINTED = Object.keys(P);

// ---- fallback: 64 px painter -> 16 px, 4 flat colours ----
function fallback(f, S) {
  const k = S / TP, n = TP * TP, rgb = new Float64Array(n * 3), al = new Float64Array(n);
  for (let y = 0; y < TP; y++) for (let x = 0; x < TP; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const c = f(x * k + i, y * k + j), ca = c[3] === undefined ? 255 : c[3]; r += c[0] * ca; g += c[1] * ca; b += c[2] * ca; a += ca; }
    const o = y * TP + x; al[o] = a / (k * k); if (a > 0) { rgb[o * 3] = r / a; rgb[o * 3 + 1] = g / a; rgb[o * 3 + 2] = b / a; }
  }
  const idx = []; for (let i = 0; i < n; i++) if (al[i] >= 128) idx.push(i);
  const luma = i => rgb[i * 3] * 0.3 + rgb[i * 3 + 1] * 0.59 + rgb[i * 3 + 2] * 0.11;
  idx.sort((a, b) => luma(a) - luma(b));
  const K = 4, cen = []; for (let q = 0; q < K; q++) { const i = idx[Math.min(idx.length - 1, Math.floor((q + 0.5) / K * idx.length))]; if (i !== undefined) cen.push([rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]]); }
  const asg = new Int32Array(n);
  for (let it = 0; it < 6 && cen.length; it++) {
    const sum = cen.map(() => [0, 0, 0, 0]);
    for (const i of idx) { let best = 0, bd = 1e9; for (let q = 0; q < cen.length; q++) { const d = (rgb[i * 3] - cen[q][0]) ** 2 + (rgb[i * 3 + 1] - cen[q][1]) ** 2 + (rgb[i * 3 + 2] - cen[q][2]) ** 2; if (d < bd) { bd = d; best = q; } } asg[i] = best; const s = sum[best]; s[0] += rgb[i * 3]; s[1] += rgb[i * 3 + 1]; s[2] += rgb[i * 3 + 2]; s[3]++; }
    for (let q = 0; q < cen.length; q++) if (sum[q][3]) cen[q] = [sum[q][0] / sum[q][3], sum[q][1] / sum[q][3], sum[q][2] / sum[q][3]];
  }
  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const o = i * 4; if (al[i] < 128) continue; const c = cen[asg[i]] || [rgb[i * 3], rgb[i * 3 + 1], rgb[i * 3 + 2]]; out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255; }
  return out;
}
// in-face contrast guard: a layer whose luma stddev/mean exceeds its cap has its deviation from the mean colour scaled down
const EXEMPT = /ore_|torch|lava|glass|flower|fern|tallgrass|drybush|signal|lamp|glow|rune|clutch|jet|burner|flame|embers|sapling|rice|vine|bed_|books|shelf|rug|curtain|banner|schedule|station|waystone/;
function limit(data, base, cap) {
  let s = 0, s2 = 0, n = 0, m = [0, 0, 0];
  for (let i = 0; i < TP * TP; i++) { const o = base + i * 4; if (data[o + 3] < 128) continue; const l = 0.2126 * data[o] + 0.7152 * data[o + 1] + 0.0722 * data[o + 2]; s += l; s2 += l * l; n++; m[0] += data[o]; m[1] += data[o + 1]; m[2] += data[o + 2]; }
  if (!n) return; const mean = s / n, cv = Math.sqrt(Math.max(0, s2 / n - mean * mean)) / mean; if (cv <= cap) return;
  const k = cap / cv; for (let i = 0; i < TP * TP; i++) { const o = base + i * 4; if (data[o + 3] < 128) continue; for (let c = 0; c < 3; c++) data[o + c] = Math.max(0, Math.min(255, Math.round(m[c] / n + (data[o + c] - m[c] / n) * k))); }
}
export function paintPixel(names, getF, S) {
  const data = new Uint8Array(TP * TP * 4 * names.length);
  names.forEach((name, L) => {
    const base = L * TP * TP * 4;
    if (P[name]) {
      for (let y = 0; y < TP; y++) for (let x = 0; x < TP; x++) { const c = P[name](x, y), o = base + (y * TP + x) * 4; for (let k = 0; k < 3; k++) data[o + k] = Math.max(0, Math.min(255, Math.round(c[k]))); data[o + 3] = c[3] === undefined ? 255 : c[3]; }
    } else data.set(fallback(getF(name), S), base);
    if (!EXEMPT.test(name)) limit(data, base, P[name] ? 0.26 : 0.18);
  });
  return data;
}
