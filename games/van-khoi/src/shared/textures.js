// Block textures painted by code, 64x64 RGBA per layer. Tileable noise so greedy quads repeat without seams.
// Style "gốm men sơn mài": colour ramps of 3-4 stops per material, several detail octaves, cracks and grains drawn as
// features, and alpha as coverage for leaves and plants.
import { hash2 } from './hash.js?v=20261223a';
import { paintPixel, TP } from "./textures-pixel.js";

export const TS = 64;
// pixel textures (16x16 texels per face, see textures-pixel.js) are the default; ?tex=old (TEX=old in node) keeps the old 64 px path
export const PIXEL = !((typeof location !== 'undefined' && /[?&]tex=old/.test(location.search)) || (typeof process !== 'undefined' && !!process.env && process.env.TEX === 'old'));
export const TEXS = PIXEL ? TP : TS;
const fade = t => t * t * (3 - 2 * t);
const wrap = (a, p) => ((a % p) + p) % p;
function tnoise(x, y, p, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y), tx = fade(x - x0), ty = fade(y - y0);
  const h = (a, b) => hash2(wrap(a, p), wrap(b, p), seed) / 4294967296;
  const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1);
  const ab = a + (b - a) * tx, cd = c + (d - c) * tx;
  return ab + (cd - ab) * ty;
}
function fbm(x, y, seed, base = 4, oct = 4, gain = 0.5) {
  let s = 0, a = 1, n = 0, p = base;
  for (let i = 0; i < oct; i++) { s += tnoise(x * p / TS, y * p / TS, p, seed + i * 31) * a; n += a; a *= gain; p *= 2; }
  return s / n;
}
function worley(x, y, seed, n) {   // nearest and second nearest feature distance (cells), id of nearest
  const cs = TS / n, gx = Math.floor(x / cs), gy = Math.floor(y / cs); let d1 = 9, d2 = 9, id = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = gx + i, cy = gy + j, wx = wrap(cx, n), wy = wrap(cy, n);
    const px = (cx + hash2(wx, wy, seed) / 4294967296) * cs, py = (cy + hash2(wx, wy, seed + 1) / 4294967296) * cs;
    const d = Math.hypot(px - x, py - y) / cs;
    if (d < d1) { d2 = d1; d1 = d; id = hash2(wx, wy, seed + 2) / 4294967296; } else if (d < d2) d2 = d;
  }
  return { d1, d2, id };
}
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
function ramp(stops, t) {   // stops: ['#hex', ...] evenly spaced
  t = Math.max(0, Math.min(0.9999, t)) * (stops.length - 1);
  const i = Math.floor(t); return mix(hex(stops[i]), hex(stops[i + 1]), t - i);
}
const rnd = (x, y, s) => hash2(x, y, s) / 4294967296;
const A = (c, a = 255) => [c[0], c[1], c[2], a];

const P = {};
P.stone = (x, y) => {
  const n = fbm(x, y, 1, 4, 5), w = worley(x, y, 2, 4), crack = w.d2 - w.d1 < 0.07;
  let c = ramp(['#5e6166', '#7d8187', '#9a9ea3', '#b6b8b9'], n * 0.85 + w.id * 0.25);
  c = mul(c, 0.88 + 0.24 * fbm(x, y, 3, 16, 2));
  if (crack) c = mul(c, 0.62);
  else if (w.d2 - w.d1 < 0.13) c = mul(c, 1.08);   // light lip next to the crack
  return A(c);
};
P.cobble = (x, y) => {
  const w = worley(x, y, 4, 5), e = w.d2 - w.d1;
  let c = ramp(['#4d5056', '#767a80', '#9c9fa3'], w.id * 0.7 + fbm(x, y, 5, 8, 3) * 0.4);
  c = mul(c, e < 0.1 ? 0.45 + e * 4 : 1.0 + (0.5 - w.d1) * 0.25);
  return A(c);
};
P.dirt = (x, y) => {
  const n = fbm(x, y, 6, 6, 4), w = worley(x, y, 7, 9);
  let c = ramp(['#4a2c1c', '#6e432b', '#8c5a39', '#a8714a'], n * 0.8 + (w.d1 < 0.25 ? 0.25 : 0));
  if (rnd(x, y, 8) < 0.01) c = mix(c, hex('#c9b79a'), 0.35);
  if (rnd(x, y, 9) < 0.015) c = mul(c, 0.8);
  return A(c);
};
P.grass_top = (x, y) => {
  const n = fbm(x, y, 10, 4, 4), blades = tnoise(x / 1.5, y / 3.5, 43, 11), tufts = fbm(x, y, 12, 16, 2);
  let c = ramp(['#2f5f24', '#46803a', '#62983f', '#8cb456'], n * 0.55 + blades * 0.3 + tufts * 0.25);
  if (rnd(x, y, 13) < 0.025) c = mix(c, hex('#e6f0a0'), 0.55);
  return A(c);
};
P.grass_side = (x, y) => {
  const edge = 11 + tnoise(x / 3, 0.5, 22, 14) * 9 + (rnd(x, 0, 15) < 0.2 ? 4 : 0);
  if (y < edge) return P.grass_top(x, y);
  const d = P.dirt(x, y); return y < edge + 2 ? A(mul(d, 0.7)) : d;
};
// terrain slabs (v5): the side shows the lower half of the cell, so draw the full block's top half there
P.grass_slab_side = (x, y) => (y < 32 ? P.dirt(x, y) : P.grass_side(x, y - 32));
P.sand = (x, y) => {
  const n = fbm(x, y, 16, 8, 3), ripple = tnoise(x / 2 + fbm(x, y, 17, 2, 2) * 8, y / 7, 32, 18);
  let c = ramp(['#c9ad76', '#dcc48f', '#ecd9a9', '#f6ead0'], n * 0.55 + ripple * 0.45);
  if (rnd(x, y, 19) < 0.08) c = mul(c, 0.9); if (rnd(x, y, 20) < 0.02) c = hex('#8f7f6a');
  return A(c);
};
P.redsand = (x, y) => { const n = fbm(x, y, 21, 8, 3); let c = ramp(['#9c4f30', '#b8643f', '#d6875a', '#e8a679'], n); if (rnd(x, y, 22) < 0.06) c = mul(c, 0.86); return A(c); };
P.clay = (x, y) => A(ramp(['#7c8a96', '#93a1ac', '#aab6be'], fbm(x, y, 23, 4, 3) * 0.8 + tnoise(0.5, y / 5, 13, 24) * 0.3));
P.gravel = (x, y) => { const w = worley(x, y, 25, 7); let c = ramp(['#6a645f', '#7d7670', '#918a83', '#a29a92'], w.id); c = mul(c, 0.85 + 0.25 * (1 - w.d1)); if (w.d2 - w.d1 < 0.06) c = mul(c, 0.72); return A(c); };
P.bedrock = (x, y) => { const n = fbm(x, y, 26, 6, 4), w = worley(x, y, 27, 5); return A(mul(ramp(['#18181c', '#2e2e35', '#4e4e57'], n), w.d2 - w.d1 < 0.1 ? 0.5 : 1)); };
P.log_side = (x, y) => {
  const gy = yy => tnoise(x / 1.6 + fbm(x, yy, 28, 2, 2) * 3, yy / 14, 40, 29), t = y / 64, g = gy(y) * (1 - t) + gy(y - 64) * t, n = fbm(x, y, 30, 4, 3);   // R-2: cross-faded so the tile has no horizontal seam
  let c = ramp(['#3d2616', '#5a3a22', '#7a5030', '#93653d'], g * 0.7 + n * 0.3);
  if (g < 0.2) c = mul(c, 0.6);
  if (rnd(Math.floor(x / 3), Math.floor(y / 9), 31) < 0.05) c = mul(c, 0.7);
  return A(c);
};
P.pine_bark = (x, y) => { const w = worley(x * 2, y * 0.6, 32, 6); let c = ramp(['#3a2418', '#5c3a28', '#7a4e34'], w.id * 0.6 + fbm(x, y, 33, 4, 3) * 0.4); if (w.d2 - w.d1 < 0.08) c = mul(c, 0.5); return A(c); };
P.mangrove_bark = (x, y) => A(ramp(['#4a3a2a', '#6a5640', '#8a7558'], tnoise(x / 2, y / 10, 32, 34) * 0.7 + fbm(x, y, 35, 6, 3) * 0.3));
P.log_top = (x, y) => {
  const dx = x - 31.5, dy = y - 31.5, r = Math.sqrt(dx * dx + dy * dy) + tnoise(x / 5, y / 5, 13, 36) * 3;
  if (r > 28) return P.log_side(x, y);
  const ring = (r / 4.2) % 1;
  return A(mul(ramp(['#a87c4c', '#c99d68', '#dcb886'], 0.4 + 0.6 * fbm(x, y, 37, 8, 2)), ring < 0.18 ? 0.78 : 1));
};
function leaf(stops, seed, holes = 0.36) {
  return (x, y) => {
    const n = fbm(x, y, seed, 8, 4), w = worley(x, y, seed + 1, 7), l = 1 - w.d1;
    let c = ramp(stops, n * 0.5 + l * 0.6);
    c = mul(c, 0.7 + 0.45 * l);
    if (rnd(x, y, seed + 2) < 0.03) c = mix(c, hex(stops[stops.length - 1]), 0.7);
    const a = n < holes && w.d1 > 0.42 ? 0 : 255;
    return A(c, a);
  };
}
P.leaves = leaf(['#1f4d22', '#2f6b2c', '#4d8f3a', '#79b650'], 40);
P.pine_leaves = leaf(['#12331f', '#1d4a2c', '#2d6340', '#4a7f55'], 44, 0.3);
P.snow_leaves = (x, y) => { const b = P.pine_leaves(x, y); return fbm(x, y, 48, 4, 3) > 0.5 && b[3] ? A(mix(b, hex('#eef3fa'), 0.85)) : b; };   // R-2: patches of snow, not a cap at the top of every tile
P.maple_leaves = leaf(['#7a1f12', '#b8322a', '#de6a2a', '#f2a742'], 52);
P.mangrove_leaves = leaf(['#22421f', '#335e2a', '#4f7d35', '#8aa84a'], 56);
P.snow = (x, y) => { const n = fbm(x, y, 60, 4, 4); let c = ramp(['#c9d6e8', '#e2eaf4', '#f8fbff'], n); if (rnd(x, y, 61) < 0.02) c = [255, 255, 255]; return A(c); };
P.snow_slab_side = (x, y) => (y < 32 ? P.dirt(x, y) : P.snow_side(x, y - 32));
P.snow_side = (x, y) => { const edge = 10 + tnoise(x / 3, 0.5, 22, 62) * 8; return y < edge ? P.snow(x, y) : y < edge + 2 ? A(mul(P.dirt(x, y), 0.75)) : P.dirt(x, y); };
P.redrock = (x, y) => {
  const warp = fbm(x, y, 63, 2, 3) * 6, band = tnoise(0.5, (y + warp) / 5, 13, 64), n = fbm(x, y, 65, 8, 3);
  let c = ramp(['#7d321f', '#a4472c', '#c96a3f', '#e3966a', '#efc09a'], band * 0.75 + n * 0.25);
  const w = worley(x, y, 66, 4); if (w.d2 - w.d1 < 0.05) c = mul(c, 0.7);
  return A(c);
};
P.mossy = (x, y) => { const s = P.stone(x, y), m = fbm(x, y, 67, 4, 4); return m > 0.52 ? A(mix(s, ramp(['#355f25', '#5d8a35'], fbm(x, y, 68, 16, 2)), Math.min(1, (m - 0.52) * 6))) : s; };
function ore(seed, stops) {
  return (x, y) => {
    const base = P.stone(x, y), w = worley(x, y, seed, 5);
    if (w.d1 < 0.3 && w.id > 0.3) { const k = 1 - w.d1 / 0.3; return A(mul(ramp(stops, fbm(x, y, seed + 3, 16, 2) * 0.6 + k * 0.5), 0.75 + 0.4 * k)); }
    if (w.d1 < 0.36 && w.id > 0.3) return A(mul(base, 0.7));
    return base;
  };
}
P.ore_coal = ore(70, ['#141312', '#2b2826', '#4a4542']);
P.ore_copper = ore(74, ['#8a4a22', '#c87437', '#f0a060', '#4fa58a']);
P.ore_iron = ore(78, ['#8a6a52', '#c9a27c', '#ead2b4']);
P.planks = (x, y) => {
  const row = Math.floor(y / 16), g = tnoise(x / 9 + row * 3.3, y / 1.3 + fbm(x, y, 80 + row, 2, 2) * 2, 64, 81 + row);
  let c = ramp(['#7d5230', '#9b6a3c', '#b8854f', '#d2a26a'], g * 0.5 + rnd(row, 0, 82) * 0.4 + fbm(x, y, 83, 8, 2) * 0.2);
  if (y % 16 === 0 || y % 16 === 15) c = mul(c, 0.62);
  if ((x + row * 23) % 32 === 0) c = mul(c, 0.7);
  if (((x + row * 23) % 32 === 3 || (x + row * 23) % 32 === 28) && (y % 16 === 4 || y % 16 === 11)) c = hex('#3a2a1e');
  return A(c);
};
P.bamboo_stalk = (x, y) => {
  const cx = Math.abs(x - 31.5);
  if (cx > 5) return [0, 0, 0, 0];
  let c = ramp(['#5f7f2a', '#87a83e', '#b6cc62'], 1 - cx / 5 * 0.7 + tnoise(x, y / 12, 64, 84) * 0.2);
  if (y % 21 < 2) c = mix(c, hex('#e0d79a'), 0.55);
  return A(c);
};
P.bamboo_leaves = (x, y) => {
  // drooping blades
  let a = 0, c = hex('#5d8a35');
  for (let k = 0; k < 9; k++) {
    const ox = rnd(k, 0, 85) * 64, oy = rnd(k, 1, 85) * 34, ang = (rnd(k, 2, 85) - 0.5) * 2.4;
    const dx = x - ox, dy = y - oy, along = dx * Math.cos(ang) + dy * Math.sin(ang), across = -dx * Math.sin(ang) + dy * Math.cos(ang);
    if (along > 0 && along < 26 && Math.abs(across - along * along * 0.012) < 3.2 * (1 - along / 28)) { a = 255; c = ramp(['#3f6e2a', '#6c9a3c', '#9cc65a'], rnd(k, 3, 85) * 0.6 + along / 60); }
  }
  return A(c, a);
};
function plant(seed, stem, flower) {
  return (x, y) => {
    let a = 0, c = hex(stem);
    for (let k = 0; k < 7; k++) {
      const bx = 10 + rnd(k, 0, seed) * 44, top = 18 + rnd(k, 1, seed) * 30, lean = (rnd(k, 2, seed) - 0.5) * 0.5;
      const t = (64 - y) / (64 - top); if (t < 0 || t > 1) continue;
      const cx = bx + lean * (64 - y) * 0.5 * t;
      if (Math.abs(x - cx) < 1.6 * (1 - t) + 0.6) { a = 255; c = ramp(['#2f5a22', stem, '#a8d060'], t * 0.8 + rnd(k, 3, seed) * 0.2); }
    }
    if (flower) for (let k = 0; k < 3; k++) {
      const fx = 16 + rnd(k, 4, seed) * 32, fy = 12 + rnd(k, 5, seed) * 14, d = Math.hypot(x - fx, y - fy);
      if (d < 5.5) { a = 255; c = d < 1.8 ? hex('#f5e28a') : mul(hex(flower), 0.85 + 0.3 * (1 - d / 5.5)); }
    }
    return A(c, a);
  };
}
P.tallgrass = plant(90, '#5c9a3a');
P.fern = plant(91, '#3f7a30');
P.flower_red = plant(92, '#4e8a34', '#d33a2c');
P.flower_yellow = plant(93, '#4e8a34', '#f2c230');
P.flower_blue = plant(94, '#4e8a34', '#4f7fd8');
P.drybush = plant(95, '#9a7a4a');
P.glowshroom = (x, y) => {
  const dx = x - 32, cap = (y - 26) / 10, inCap = y > 14 && y < 32 && Math.abs(dx) < 14 * Math.sqrt(Math.max(0, 1 - ((y - 30) / 16) ** 2));
  if (inCap) return A(mix(hex('#4fe0d0'), hex('#c8fff4'), fbm(x, y, 96, 8, 2) * (1 - Math.abs(cap))));
  if (Math.abs(dx) < 3 && y >= 30) return A(hex('#d8e6d0'));
  return [0, 0, 0, 0];
};
P.lava = (x, y) => { const n = fbm(x, y, 97, 4, 4), w = worley(x, y, 98, 4); return A(ramp(['#7a1a06', '#d0400c', '#ff8a1a', '#ffd25a'], n * 0.5 + (1 - (w.d2 - w.d1)) * 0.6)); };
P.water = (x, y) => A(ramp(['#1d5a86', '#2f7fae', '#4a9cc6'], fbm(x, y, 99, 4, 3)));
P.torch = (x, y) => A(y < 18 ? ramp(['#ffd27a', '#fff2c0'], fbm(x, y, 100, 8, 2)) : ramp(['#5a3a22', '#8a5d36'], tnoise(x / 2, y / 8, 32, 101)));
// layered rock types (Addendum 9 geology): each has horizontal grain so stacked strata read on cliffs
P.slate = (x, y) => { const n = fbm(x, y, 140, 4, 4), lam = fbm(x * 0.15, y * 2.2, 141, 4, 3); let c = ramp(['#3a4048', '#4c535c', '#5d6570'], n * 0.5 + lam * 0.6); if (((y + Math.floor(fbm(x, y, 142, 4, 2) * 6)) % 11) === 0) c = mul(c, 0.7); return A(c); };
P.limestone = (x, y) => { const n = fbm(x, y, 143, 4, 4), w = worley(x, y, 144, 6); let c = ramp(['#a89a82', '#c4b79c', '#d8ccb2'], n * 0.8 + fbm(x * 0.2, y * 1.6, 145, 4, 2) * 0.3); if (w.d1 < 0.06) c = mul(c, 0.82); if (((y + 3) % 16) === 0) c = mul(c, 0.8); return A(c); };
P.granite = (x, y) => { const n = fbm(x, y, 146, 6, 3), w = worley(x, y, 150, 6); let c = ramp(['#86706a', '#998078', '#a8908a'], n * 0.7 + w.id * 0.3); const r = rnd(x, y, 147); if (r < 0.025) c = mix(c, [70, 60, 62], 0.5); else if (r > 0.985) c = mix(c, [214, 206, 198], 0.4); if (w.d2 - w.d1 < 0.04) c = mul(c, 0.85); return A(c); };   // calmer (review M2): ores must read against it
P.basalt = (x, y) => { const w = worley(x, y * 0.25, 148, 5); let c = ramp(['#26272b', '#34363b', '#45474d'], fbm(x, y, 149, 4, 3) * 0.7 + w.id * 0.4); if (w.d2 - w.d1 < 0.08) c = mul(c, 0.6); return A(c); };
P.cloudstone = (x, y) => A(ramp(['#b7c9de', '#d8e4f0', '#f6f9fc'], fbm(x, y, 102, 3, 5)));
P.lacquer_red = (x, y) => { const n = fbm(x, y, 103, 8, 3) * 0.75 + tnoise(x / 4, y / 4, 16, 1031) * 0.25; const c = ramp(['#5e1410', '#7f1d16', '#9c2a20'], n); return A(c); };   // no gold frame: walls tiled into a grid (render audit #9); gold lives in gold_trim
P.roof_tile = (x, y) => { const row = Math.floor(y / 8), xx = (x + (row & 1) * 8) % 16; let c = ramp(['#3a2a26', '#5a3a30', '#7a5040'], fbm(x, y, 104, 8, 2) * 0.6 + xx / 32); if (y % 8 === 7) c = mul(c, 0.55); return A(c); };

P.stone_brick = (x, y) => {
  const row = Math.floor(y / 16), bx = (x + (row & 1) * 16) % 32, by = y % 16;
  let c = ramp(['#6c6f74', '#8d9095', '#a9abae'], fbm(x, y, 110, 8, 3) * 0.7 + rnd(Math.floor((x + (row & 1) * 16) / 32), row, 111) * 0.4);
  if (by < 2 || bx < 2) c = mul(hex('#4b4c50'), 0.9 + 0.2 * fbm(x, y, 112, 16, 2));
  else if (by < 4 || bx < 4) c = mul(c, 1.1);
  return A(c);
};
P.ancient_brick = (x, y) => {
  const row = Math.floor(y / 21), bx = (x + (row % 3) * 13) % 42, by = y % 21;
  let c = ramp(['#4f5a52', '#6b776b', '#8a9483', '#b3b59a'], fbm(x, y, 113, 6, 4) * 0.6 + rnd(Math.floor((x + (row % 3) * 13) / 42), row, 114) * 0.5);
  if (by < 2 || bx < 2) c = hex('#2e3430');
  const m = fbm(x, y, 115, 4, 3); if (m > 0.55 && by > 1) c = mix(c, hex('#4f7a32'), Math.min(1, (m - 0.55) * 5));
  return A(c);
};
P.gold_trim = (x, y) => { let c = ramp(['#7a5a1a', '#b8892e', '#e0b84e', '#fff0a8'], 0.35 + 0.5 * tnoise((x + y) / 4, y / 4, 16, 116) + fbm(x, y, 117, 16, 2) * 0.2); if (y % 32 < 3) c = mul(c, 0.7); if (y % 32 === 4) c = mul(c, 1.3); return A(c); };
P.path = (x, y) => { const w = worley(x, y, 118, 7); let c = ramp(['#7d6146', '#9c7d5a', '#b89a74'], fbm(x, y, 119, 8, 3) * 0.6 + w.id * 0.3); if (w.d2 - w.d1 < 0.07) c = mul(c, 0.75); return A(c); };
P.thatch = (x, y) => { const row = Math.floor(y / 10); let c = ramp(['#7a6430', '#a88d4a', '#cdb26a'], tnoise(x / 1.2, y / 9 + row, 53, 120) * 0.7 + rnd(row, 1, 121) * 0.3); if (y % 10 > 7) c = mul(c, 0.7); return A(c); };
P.lantern = (x, y) => { const dx = Math.abs(x - 31.5), body = dx < 22 && y > 10 && y < 56; if (!body) return A(hex('#3a1a14')); return A(mix(hex('#ff6a2a'), hex('#ffd890'), 1 - dx / 22 * 0.7 - Math.abs(y - 33) / 40)); };
P.jade_tile = (x, y) => { const row = Math.floor(y / 8), xx = (x + (row & 1) * 8) % 16; let c = ramp(['#1d4a3c', '#2c6a55', '#3f8f72', '#7cc3a0'], fbm(x, y, 122, 8, 2) * 0.5 + (1 - xx / 16) * 0.5); if (y % 8 === 7) c = mul(c, 0.5); return A(c); };
P.black_lacquer = (x, y) => { const c = ramp(['#0e0b0a', '#1b1410', '#2e2218'], fbm(x, y, 123, 4, 3) * 0.8 + tnoise(x / 4, y / 4, 16, 1231) * 0.2); return A(c); };
P.bamboo_wall = (x, y) => { const k = x % 8; let c = ramp(['#8a7a3a', '#b8a55a', '#d8c878'], 1 - Math.abs(k - 3.5) / 4 * 0.8 + tnoise(x / 8, y / 12, 32, 124) * 0.2); if (k === 0) c = mul(c, 0.55); if (y % 22 < 2) c = mul(c, 0.8); return A(c); };

// --- M2 blocks ---------------------------------------------------------------------------------------------------
const frame = (f, w = 3, col = '#4a2e1a') => (x, y) => (x < w || y < w || x > 63 - w || y > 63 - w) ? A(mul(hex(col), 0.9 + 0.2 * rnd(x, y, 7))) : f(x, y);
P.table_top = frame((x, y) => { let c = P.planks(x, y); if (Math.abs(x - y) < 1.5 && x > 10 && x < 54) c = A(hex('#5a5f66')); if (x > 40 && x < 52 && y > 12 && y < 22) c = A(hex('#8a8f96')); if (Math.abs(x - 20) < 2 && y > 30 && y < 54) c = A(hex('#6b4423')); return c; });
P.mech_top = frame((x, y) => {   // M5: a table top with a brass gear set in, eight teeth, an iron hub
  let c = P.planks(x, y); const dx = x - 31.5, dy = y - 31.5, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx), tooth = Math.cos(a * 8) > 0.2 ? 3 : 0;
  if (r < 21 + tooth && r > 9) { c = P.brass(x, y); if (r > 17 + tooth - 1.5) c = mul(c, 0.8); }
  if (r < 9) c = r < 4 ? A(hex('#2b2e33')) : P.iron(x, y);
  if (r < 22 + tooth && r > 20 + tooth - 0.5) c = mul(c, 0.6);
  return c;
});
P.mech_side = (x, y) => { let c = P.planks(x, y); if (y < 6) c = A(hex('#4a2e1a')); if (y > 12 && y < 40) { const k = Math.hypot((x % 32) - 15.5, y - 26); if (k < 9 && k > 3) c = P.brass(x, y); if (k <= 3) c = A(hex('#2b2e33')); } return c; };
P.table_side = (x, y) => { let c = P.planks(x, y); if (y < 6) c = A(hex('#4a2e1a')); if (y > 14 && y < 34 && x > 8 && x < 56) { const k = (x >> 3) & 1; c = A(mix(hex(k ? '#7d8a95' : '#9b6a3c'), [0, 0, 0], ((x * 7 + y) % 9) < 1 ? 0.4 : 0)); } return c; };
P.furnace_side = (x, y) => { const s = P.cobble(x, y); if (x > 16 && x < 48 && y > 26 && y < 52) { const g = 1 - Math.abs(x - 32) / 16; return y > 40 ? A(mix(hex('#6a1d0c'), hex('#ffb040'), g * (1 - (52 - y) / 20))) : A(hex('#1a1210')); } return s; };
P.furnace_top = (x, y) => { const s = P.cobble(x, y); return Math.hypot(x - 32, y - 32) < 9 ? A(hex('#1a1210')) : s; };
P.chest_side = (x, y) => { let c = P.planks(x, y); if (y > 22 && y < 27) c = A(hex('#3a2416')); if (x > 26 && x < 38 && y > 18 && y < 32) c = A(hex(y < 25 ? '#d9b25a' : '#a8832e')); if (x < 4 || x > 59) c = A(hex('#a8832e')); return c; };
P.chest_top = (x, y) => { let c = P.planks(x, y); if (x < 4 || x > 59 || y < 4 || y > 59) c = A(hex('#a8832e')); return c; };
P.da_dan_duong = (x, y) => {
  let c = ramp(['#4a4e56', '#6b707a', '#8e939c'], fbm(x, y, 150, 4, 4)); const w = worley(x, y, 151, 4); if (w.d2 - w.d1 < 0.05) c = mul(c, 0.7);
  const dx = Math.abs(x - 32), dy = Math.abs(y - 30), rune = (dx < 2 && y > 12 && y < 50) || (Math.abs(dx - dy * 0.6) < 1.6 && y > 20 && y < 44) || (Math.hypot(x - 32, y - 30) > 13 && Math.hypot(x - 32, y - 30) < 15.5);
  if (rune) c = mix(hex('#5ad1ff'), hex('#e8fbff'), 0.3 + 0.3 * rnd(x, y, 152));
  if (y < 3 || y > 60) c = hex('#b8892e');
  return A(c);
};
P.farmland = (x, y) => { let c = mul(P.dirt(x, y), 0.72); if (y % 16 < 3) c = mul(c, 0.7); return A(c); };
const crop = (stage) => (x, y) => {
  let a = 0, c = hex('#5c9a3a'); const H = 18 + stage * 14;
  for (let k = 0; k < 6; k++) { const bx = 8 + k * 10 + rnd(k, 0, 160) * 4, t = (64 - y) / H; if (t < 0 || t > 1) continue; if (Math.abs(x - bx - t * (rnd(k, 1, 160) - 0.5) * 8) < 1.3) { a = 255; c = ramp(['#2f5a22', '#6fae3c', stage === 3 ? '#d8b850' : '#a8d060'], t); } }
  if (stage >= 2) for (let k = 0; k < 6; k++) { const bx = 8 + k * 10 + rnd(k, 0, 160) * 4 + (rnd(k, 1, 160) - 0.5) * 8, by = 64 - H; if (Math.abs(x - bx) < 2.4 && y > by - 2 && y < by + 10) { a = 255; c = hex(stage === 3 ? '#e8c860' : '#9cc65a'); } }
  return A(c, a);
};
P.rice_0 = crop(0); P.rice_1 = crop(1); P.rice_2 = crop(2); P.rice_3 = crop(3);
P.sapling = (x, y) => { const stem = Math.abs(x - 32) < 1.5 && y > 36; const blob = Math.hypot(x - 32, y - 28) < 13 && fbm(x, y, 162, 8, 2) > 0.35; return stem ? A(hex('#6b4423')) : blob ? A(ramp(['#2f6b2c', '#79b650'], fbm(x, y, 163, 8, 2))) : [0, 0, 0, 0]; };
P.bed_top = (x, y) => y < 20 ? A(mix(hex('#efe6d2'), hex('#d8ccb2'), fbm(x, y, 164, 8, 2))) : A(mix(hex('#8a2a24'), hex('#b8443a'), fbm(x, y, 165, 8, 2) + ((x + y) % 16 < 2 ? 0.4 : 0)));
P.bed_side = (x, y) => y < 22 ? A(hex(x < 20 ? '#efe6d2' : '#a8302a')) : A(mul(P.planks(x, y), 0.85));
P.barometer = (x, y) => { let c = P.planks(x, y); const d = Math.hypot(x - 32, y - 28); if (d < 16) c = A(hex(d > 14 ? '#b8892e' : '#efe6d2')); if (d < 13 && Math.abs((x - 32) * 0.5 + (y - 28)) < 1.2 && y < 28) c = A(hex('#1b1410')); return c; };
P.ore_tin = ore(170, ['#7d8590', '#b8c2cc', '#e8eef4']);
P.ore_silver = ore(174, ['#3a5a8a', '#6a9ad0', '#c8e2ff']);
P.ore_sulfur = ore(178, ['#a89020', '#e0c832', '#fff27a']);
P.ore_jade = ore(182, ['#1d6a4a', '#3fae7a', '#9cf0c0']);

// --- furniture and props (Addendum 15) ---------------------------------------------------------------------------
const wood = (x, y, s = 1) => mul(P.planks(x, y), s);
P.books = (x, y) => {
  const row = Math.floor(y / 16), ly = y % 16; if (ly < 2) return A(wood(x, y, 0.7)); if (x < 2 || x > 61) return A(wood(x, y, 0.6));
  let bx = 2, k = 0; while (bx < 62) { const bw = 3 + (rnd(k, row, 190) * 4 | 0); if (x < bx + bw) break; bx += bw; k++; }
  const top = 3 + (rnd(k, row, 191) * 4 | 0); if (ly < top) return A(mul(hex('#2a1a10'), 1));
  const c = hex(['#7a2a24', '#2b4a6a', '#3d5a2a', '#8a6a2a', '#5a2a4a', '#2a2a2a', '#9a8a6a'][(rnd(k, row, 192) * 7) | 0]);
  return A(mul(c, (x === bx ? 0.6 : 1) * (ly === top + 3 ? 1.35 : 0.9 + 0.2 * rnd(x, y, 193))));
};
P.shelf_goods = (x, y) => {
  const row = Math.floor(y / 21), ly = y % 21; if (ly < 3 || x < 2 || x > 61) return A(wood(x, y, 0.65));
  const k = Math.floor((x - 2) / 15), cx = 2 + k * 15 + 7.5, dx = (x - cx) / 6, h = 14 - (rnd(k, row, 194) * 5 | 0), yy = 21 - ly;
  if (yy < h && Math.abs(dx) < 1 - (yy / h) * 0.35 * (rnd(k, row, 195) > 0.5 ? 1 : -0.3)) { const c = hex(['#b86a3a', '#3f8f72', '#d8ccb2', '#5a3a2a', '#c9a24a'][(rnd(k, row, 196) * 5) | 0]); return A(mul(c, 0.7 + 0.5 * (1 - Math.abs(dx)))); }
  return A(mul(hex('#2a1a10'), 1));
};
P.wardrobe = (x, y) => { let c = wood(x, y, 0.85); if (x === 31 || x === 32) c = mul(c, 0.5); if ((x === 27 || x === 36) && y > 26 && y < 36) c = hex('#c9a24a'); if (x < 3 || x > 60 || y < 3 || y > 60) c = mul(c, 0.7); return A(c); };
P.barrel_side = (x, y) => { const k = x % 10; let c = ramp(['#5a3a22', '#7d5230', '#9b6a3c'], 1 - Math.abs(k - 4.5) / 5 * 0.6 + fbm(x, y, 197, 8, 2) * 0.3); if (k === 0) c = mul(c, 0.55); const yy = y % 64; if ((yy > 8 && yy < 13) || (yy > 50 && yy < 55)) c = mix(hex('#3a3a3e'), hex('#6a6a70'), fbm(x, y, 198, 8, 2)); return A(c); };
P.barrel_top = (x, y) => { const d = Math.hypot(x - 31.5, y - 31.5); let c = ramp(['#6a4428', '#9b6a3c'], fbm(x, y, 199, 8, 2) + Math.sin(d) * 0.1); if (d > 26) c = hex('#3a3a3e'); if ((x | 0) % 16 === 0) c = mul(c, 0.6); return A(c); };
P.crate = (x, y) => { let c = wood(x, y, 0.95); const e = x < 6 || x > 57 || y < 6 || y > 57, dg = Math.abs(x - y) < 4 || Math.abs(x - (63 - y)) < 0; if (e || dg) c = mul(hex('#9b6a3c'), 0.75 + 0.3 * fbm(x, y, 200, 8, 2)); if (e && (x % 29 === 3) && (y % 29 === 3)) c = hex('#2a2a2a'); return A(c); };
P.pot = (x, y) => { let c = ramp(['#6a2e1a', '#a4472c', '#c96a3f'], fbm(x, y, 201, 4, 3)); if (y % 16 < 2) c = hex('#e3d3a0'); if (y % 32 > 20 && y % 32 < 24 && (x >> 2) & 1) c = hex('#1d4a3c'); return A(c); };
const rug = (base, edge, motif) => (x, y) => {
  const ex = Math.min(x, 63 - x), ey = Math.min(y, 63 - y), e = Math.min(ex, ey);
  let c = e < 3 ? hex(edge) : e < 5 ? hex(motif) : hex(base);
  const mx = (x % 16) - 7.5, my = (y % 16) - 7.5; if (e >= 6 && Math.abs(Math.abs(mx) + Math.abs(my) - 5) < 1.1) c = hex(motif);
  return A(mul(c, 0.85 + 0.25 * fbm(x, y, 202, 16, 2)));
};
P.rug_red = rug('#7a2420', '#2a1610', '#d9b25a'); P.rug_jade = rug('#1d4a3c', '#efe6d2', '#c9a24a');
P.cushion = (x, y) => { const d = Math.max(Math.abs(x - 31.5), Math.abs(y - 31.5)); return A(mul(hex(d > 26 ? '#c9a24a' : '#8a2a24'), 0.8 + 0.3 * (1 - d / 32) + 0.1 * fbm(x, y, 203, 8, 2))); };
P.curtain = (x, y) => { const f = 0.75 + 0.25 * Math.sin(x / 3.2); let c = mul(hex('#b8443a'), f); if (y < 5) c = hex('#c9a24a'); if (y > 56) c = mul(c, 0.8); return A(c); };
P.paper_lamp = (x, y) => { let c = mix(hex('#6a3412'), hex('#9a5a20'), 1 - Math.abs(x - 31.5) / 32); if (y % 16 < 2) c = hex('#2a1610'); if (y < 4 || y > 59) c = hex('#3a1a10'); return A(c); };
P.embers = (x, y) => { const n = fbm(x, y, 204, 8, 3), w = worley(x, y, 205, 5); let c = w.d1 < 0.35 ? mix(hex('#2a0c06'), hex('#9a3a10'), n) : mix(hex('#1a1210'), hex('#3a1a10'), n); if (x < 6 || y < 6 || x > 57 || y > 57) c = mul(hex('#3a3a3a'), 0.3); return A(c); };
P.iron = (x, y) => { let c = ramp(['#3a3e44', '#5a6068', '#7d848c'], fbm(x, y, 206, 4, 3)); if (rnd(x, y, 207) < 0.02) c = mul(c, 1.3); return A(c); };
P.counter = (x, y) => { let c = wood(x, y, 0.8); if (y < 6) c = hex('#3a2416'); if (y > 10 && y < 56 && x > 6 && x < 58) c = mix(hex('#7a2a24'), hex('#a8302a'), fbm(x, y, 208, 8, 2)); if (Math.abs(x - 32) < 8 && Math.abs(y - 33) < 8 && Math.abs(Math.abs(x - 32) + Math.abs(y - 33) - 6) < 1.2) c = hex('#d9b25a'); return A(c); };
P.altar = (x, y) => { let c = mix(hex('#7a1c14'), hex('#a8302a'), fbm(x, y, 209, 8, 2)); if (y < 5 || y > 58) c = hex('#c9a24a'); if (Math.abs(Math.hypot(x - 32, y - 32) - 12) < 1.5) c = hex('#d9b25a'); return A(c); };
P.altar_top = (x, y) => { let c = mul(hex('#1b1410'), 1 + fbm(x, y, 210, 4, 2) * 0.5); if (x < 4 || x > 59 || y < 4 || y > 59) c = hex('#c9a24a'); const d = Math.hypot(x - 32, y - 32); if (d < 8) c = d < 5 ? hex('#efe6d2') : hex('#5a4a3a'); return A(c); };
P.drum_side = (x, y) => { let c = mix(hex('#8a2a24'), hex('#b8443a'), fbm(x, y, 211, 8, 2)); if (y < 6 || y > 57) c = hex('#e3d3a0'); if ((y === 6 || y === 57) || ((y < 10 || y > 53) && x % 6 === 0)) c = hex('#c9a24a'); return A(c); };
P.drum_top = (x, y) => { const d = Math.hypot(x - 31.5, y - 31.5); let c = mix(hex('#d8ccb2'), hex('#efe6d2'), fbm(x, y, 212, 8, 2)); if (d > 28) c = hex('#8a2a24'); if (Math.abs(d - 10) < 3 && Math.abs((x - 31.5) * (y - 31.5)) > 30) c = hex('#7a2420'); return A(c); };
P.bronze = (x, y) => { let c = ramp(['#4a3216', '#8a6a2a', '#c9a24a', '#6a8a6a'], fbm(x, y, 213, 4, 3) * 0.8 + (y % 20 < 2 ? 0.3 : 0)); return A(c); };
P.banner = (x, y) => { let c = mix(hex('#8a1c14'), hex('#b8302a'), 0.5 + 0.5 * Math.sin(x / 5)); if (x < 4 || x > 59) c = hex('#c9a24a'); const d = Math.hypot(x - 32, y - 26); if (Math.abs(d - 10) < 1.6 || (d < 5)) c = hex('#d9b25a'); if (y > 52 && (x % 8 < 4)) c = hex('#c9a24a'); return A(c); };
P.brass = (x, y) => { let c = ramp(['#6a4a16', '#a8832e', '#d9b25a', '#f0d890'], fbm(x, y, 214, 4, 3) * 0.7 + (0.5 + 0.5 * Math.cos(y / 64 * 2 * Math.PI)) * 0.3); return A(c); };   // R-2: the gradient is periodic, it used to jump at the tile edge
P.gear = (x, y) => {
  const dx = x - 31.5, dy = y - 31.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), tooth = Math.cos(a * 12) > 0.3;
  let c = P.brass(x, y);
  if (d > 27 + (tooth ? 3 : 0)) c = mul(hex('#2a2018'), 0.9);
  else if (d < 6) c = hex('#3a3e44'); else if (d > 9 && d < 22 && Math.abs(Math.sin(a * 3)) < 0.35) c = mul(hex('#2a2018'), 0.9);
  if (Math.abs(d - 26) < 0.8 || Math.abs(d - 7) < 0.8) c = mul(c, 0.6);
  return A(c);
};
P.tool_wall = (x, y) => {
  let c = wood(x, y, 0.75);
  if (Math.abs(x - 12) < 1.5 && y > 10 && y < 54) c = hex('#6b4423'); if (Math.abs(x - 12) < 7 && y > 10 && y < 17) c = hex('#7d848c');
  if (Math.abs(x - 32) < 1.5 && y > 8 && y < 56) c = hex('#6b4423'); if (Math.abs(x - 32) < 5 && y > 44 && y < 56) c = hex('#9aa0a8');
  if (Math.abs(x - 50) < 1.2 && y > 6 && y < 46) c = hex('#c9cfd6'); if (Math.abs(x - 50) < 4 && y > 44 && y < 48) c = hex('#c9a24a'); if (Math.abs(x - 50) < 1.5 && y > 47 && y < 56) c = hex('#3a2416');
  return A(c);
};

P.porcelain = (x, y) => { let c = mix(hex('#e8eef2'), hex('#ffffff'), fbm(x, y, 215, 8, 2)); const k = (x + y * 0.3) % 16; if (y % 21 > 8 && y % 21 < 13 && k < 9) c = hex('#2b5a9a'); return A(c); };
P.bonsai_leaf = (x, y) => { const w = worley(x, y, 216, 10); let c = ramp(['#1f4d22', '#2f6b2c', '#4d8f3a', '#6fa84a'], fbm(x, y, 217, 8, 3) * 0.5 + (1 - w.d1) * 0.6); if (w.d2 - w.d1 < 0.05) c = mul(c, 0.7); return A(c); };
P.gear_rim = (x, y) => { let c = P.brass(x, y); const e = Math.min(x, y, 63 - x, 63 - y); if (e < 4) c = mul(c, 0.55 + e * 0.1); if ((x + y) % 16 < 2 && e > 6) c = mul(c, 0.85); return A(c); };
// M4 machines: a riveted dark-iron casing with brass corner plates; each machine keeps its own face texture
const rivets = (x, y, c) => { const e = Math.min(x, y, 63 - x, 63 - y); if (e < 3) return mul(c, 0.6); if (e < 7 && (x % 14 === 7 || y % 14 === 7) && (x < 7 || x > 56) !== (y < 7 || y > 56)) return mix(c, hex('#d9b25a'), 0.7); if ((x === 4 || x === 59) && (y === 4 || y === 59)) return hex('#e8c878'); return c; };
P.casing = (x, y) => { let c = ramp(['#2e3238', '#43484f', '#575d65'], fbm(x, y, 220, 6, 3)); if (y % 32 === 0 || x % 32 === 0) c = mul(c, 0.75); return A(rivets(x, y, c)); };
P.clutch = (x, y) => { let c = P.casing(x, y); const r = Math.hypot(x - 31.5, y - 31.5); if (r < 14) c = r < 5 ? hex('#7d848c') : mix(hex('#3fb06a'), hex('#2a7a48'), (x + y) % 8 < 4 ? 0 : 1); return A(c); };
P.clutch_off = (x, y) => { let c = P.casing(x, y); const r = Math.hypot(x - 31.5, y - 31.5); if (r < 14) c = r < 5 ? hex('#7d848c') : mix(hex('#c0392b'), hex('#7a2018'), (x + y) % 8 < 4 ? 0 : 1); return A(c); };
P.sail = (x, y) => { let c = mix(hex('#d8cdb4'), hex('#efe6d2'), fbm(x, y, 221, 6, 3)); if (y % 16 < 1 || x < 2 || x > 61) c = hex('#6b4423'); return A(c); };
P.boiler = (x, y) => { let c = ramp(['#5a2e1c', '#7a4026', '#9a5634'], fbm(x, y, 222, 5, 3)); if (y % 21 < 3) c = hex('#3a3e44'); if (y % 21 === 1 && x % 8 === 4) c = hex('#c9cfd6'); return A(c); };
P.engine = (x, y) => { let c = P.casing(x, y); if (y > 20 && y < 44 && x % 8 < 5) c = mul(hex('#2a2a2a'), 1 + (x % 8) * 0.06); return A(c); };
P.belt = (x, y) => { let c = mix(hex('#2a2a2c'), hex('#3a3a3e'), fbm(x, y, 223, 8, 2)); if (y % 8 < 2) c = mul(c, 0.7); if (x < 4 || x > 59) c = hex('#a8832e'); return A(c); };
P.copper_block = (x, y) => { let c = ramp(['#7a3e1e', '#b8683a', '#e8a070'], fbm(x, y, 224, 4, 3) * 0.8 + (1 - y / 64) * 0.2); if (y % 16 < 1) c = mul(c, 0.7); return A(c); };
P.smelter = (x, y) => { let c = ramp(['#4a3a34', '#6a564c', '#8a7266'], worley(x, y, 225, 5).id); const w = worley(x, y, 225, 5); if (w.d2 - w.d1 < 0.06) c = hex('#2a201c'); if (y > 36 && y < 56 && x > 16 && x < 48) c = mix(hex('#ff8a2a'), hex('#ffd060'), fbm(x, y, 226, 6, 2)); return A(c); };
P.depot = (x, y) => { let c = P.crate(x, y); if (Math.abs(x - 32) < 10 && Math.abs(y - 32) < 6) c = hex('#c9a24a'); return A(c); };
P.blueprint = (x, y) => { let c = mix(hex('#1f4a8a'), hex('#2a5aa0'), fbm(x, y, 227, 8, 2)); if (x % 8 === 0 || y % 8 === 0) c = mix(c, hex('#ffffff'), 0.25); if (Math.abs(Math.hypot(x - 32, y - 32) - 14) < 1) c = hex('#e8eef2'); return A(c); };
P.glass = (x, y) => { const e = Math.min(x, y, 63 - x, 63 - y); if (e < 3) return A(mix(hex('#cfe2ea'), hex('#8fb2c2'), e / 3)); const st = (x + y) % 40; if ((st > 6 && st < 9) || (st > 12 && st < 14)) if (x > 8 && x < 40 && y > 8 && y < 40) return [235, 245, 250, 255]; return [0, 0, 0, 0]; };
P.steel_block = (x, y) => { let c = ramp(['#5a626c', '#7a838e', '#99a2ac'], fbm(x, y, 230, 6, 3) * 0.6 + (x / 64) * 0.2); if (x % 32 < 2 || y % 32 < 2) c = mul(c, 0.7); if ((x % 32 === 5 || x % 32 === 27) && (y % 32 === 5 || y % 32 === 27)) c = hex('#c9cfd6'); return A(c); };
P.steel_plate = (x, y) => { let c = ramp(['#6a727c', '#848d98'], fbm(x, y, 231, 8, 2)); const d = ((x + y) % 8 < 2) !== ((x - y + 64) % 8 < 2); if (d) c = mul(c, 1.18); if (x % 64 < 2 || y % 64 < 2) c = mul(c, 0.82); return A(c); };
P.concrete = (x, y) => { let c = ramp(['#9a9894', '#b0aea8', '#c4c2bc'], fbm(x, y, 232, 5, 3)); if (rnd(x, y, 233) < 0.01) c = mul(c, 0.8); if (y % 32 === 0) c = mul(c, 0.85); return A(c); };
const lacq = (base, hi) => (x, y) => { let c = ramp([base, hi], fbm(x, y, 234, 6, 3) * 0.6 + (1 - y / 64) * 0.15 + tnoise(x / 4, y / 4, 16, 1331) * 0.15); return A(c); };
P.lacquer_jade = lacq('#1d4d3a', '#2f7a5c'); P.lacquer_gold = lacq('#8a6416', '#d9b25a'); P.lacquer_ink = lacq('#101418', '#2a3038');
P.refinery = (x, y) => { let c = ramp(['#3a3e44', '#5a6068'], fbm(x, y, 235, 4, 3)); if (x % 16 < 3) c = mul(hex('#a8832e'), 0.9); if (y % 21 < 2) c = mul(c, 0.6); return A(c); };
// M5-B towns: Xích Thạch (earth plaster, limewash, red sandstone, terracotta, turquoise glaze)
P.xt_adobe = (x, y) => { let c = ramp(['#b4643c', '#c8774a', '#d98c5c', '#e6a272'], fbm(x, y, 240, 5, 4) * 0.8 + fbm(x, y, 241, 20, 2) * 0.2); if (rnd(x, y, 242) < 0.02) c = mul(c, 0.86); if ((y + ((x >> 5) & 1) * 3) % 21 === 0) c = mul(c, 0.9); return A(c); };
P.xt_lime = (x, y) => { let c = ramp(['#d9d2c0', '#e8e2d2', '#f4efe2'], fbm(x, y, 243, 4, 4)); c = mul(c, 0.96 + 0.08 * fbm(x, y, 244, 18, 2)); if (rnd(x, y, 245) < 0.012) c = mul(c, 0.9); const w = worley(x, y, 246, 3); if (w.d2 - w.d1 < 0.025) c = mul(c, 0.93); return A(c); };
P.xt_sandstone = (x, y) => { const warp = fbm(x, y, 247, 2, 2) * 5, band = tnoise(0.5, (y + warp) / 4.5, 14, 248); let c = ramp(['#a64a2a', '#c2623a', '#d98450', '#e8a874'], band * 0.7 + fbm(x, y, 249, 10, 3) * 0.3); if (rnd(x, y, 250) < 0.02) c = mul(c, 1.1); return A(c); };
P.xt_brick = (x, y) => { const row = Math.floor(y / 16), xx = (x + (row & 1) * 16) % 32, mortar = y % 16 < 2 || xx < 2; let c = ramp(['#9a3f24', '#b5532f', '#cf6e43'], tnoise(Math.floor((x + (row & 1) * 16) / 32) * 3.1, row * 2.3, 16, 251) * 0.7 + fbm(x, y, 252, 12, 2) * 0.3); if (mortar) c = mix(hex('#e3cdb0'), hex('#c8ac8a'), fbm(x, y, 253, 10, 2)); return A(c); };
P.xt_terracotta = (x, y) => { const sc = (x + 8) % 16, row = Math.floor(y / 8), xx = (x + (row & 1) * 8) % 16; let c = ramp(['#9b3f22', '#c0582f', '#e0763f'], fbm(x, y, 254, 8, 2) * 0.55 + (xx / 16) * 0.45); if (y % 8 === 0) c = mul(c, 0.62); else if (y % 8 === 1) c = mul(c, 1.12); if (xx === 0) c = mul(c, 0.8); return A(c); };
P.xt_turquoise = (x, y) => { const g = (x >> 4) + (y >> 4); let c = ramp(['#1b8f95', '#27b0b1', '#58d0c8'], fbm(x, y, 255, 6, 3) * 0.7 + ((x % 16 < 8) === (y % 16 < 8) ? 0.15 : 0)); if (x % 16 === 0 || y % 16 === 0) c = mix(c, hex('#f1e9d2'), 0.8); const dx = Math.abs((x % 16) - 8), dy = Math.abs((y % 16) - 8); if (dx + dy < 3) c = hex('#f1e9d2'); return A(c); };
P.xt_carved = (x, y) => { let c = P.xt_sandstone(x, y); const u = x % 16, v = y % 16, d = Math.abs(u - 8) + Math.abs(v - 8); if (d === 7 || d === 3) c = mul(c, 0.62); else if (d === 5) c = mul(c, 1.18); if (y % 32 < 2 || y % 32 > 29) c = hex('#1b8f95'); return A(c); };
P.xt_awning = (x, y) => { const stripe = (x >> 3) & 1; let c = ramp(stripe ? ['#cfc7b0', '#e9e2cf', '#f4efe2'] : ['#8c2a1c', '#b03a26', '#c94d34'], fbm(x, y, 256, 6, 3)); if (y % 16 < 2) c = mul(c, 0.84); if (y > 58) c = mul(c, 0.72); return A(c); };
P.xt_paving = (x, y) => { const w = worley(x, y, 257, 4), e = w.d2 - w.d1; let c = ramp(['#9a5a3a', '#b87a50', '#d09a68'], w.id * 0.65 + fbm(x, y, 258, 8, 3) * 0.35); c = mul(c, e < 0.1 ? 0.55 + e * 3 : 1); return A(c); };
P.xt_jar = (x, y) => { let c = ramp(['#8a3a1e', '#b5532f', '#d47a48'], fbm(x, y, 259, 4, 3)); if (y % 32 < 3) c = hex('#1b8f95'); else if (y % 32 > 12 && y % 32 < 16 && (x >> 2) & 1) c = hex('#efe6d2'); return A(c); };
P.rug_turquoise = rug('#1b8f95', '#efe6d2', '#c06a3a');
// M6 trains: the station board (a clock over a gable), the timetable board, the loader's hatch (arrow up: load, down:
// unload), the signal lamps
P.station = frame((x, y) => { let c = wood(x, y, 0.9); const d = Math.hypot(x - 32, y - 26); if (d < 13) c = d > 11 ? hex('#c9a24a') : hex('#efe6d2'); if (d < 11 && ((Math.abs(x - 32) < 1.2 && y > 17 && y < 27) || (Math.abs(y - 26) < 1.2 && x > 31 && x < 39))) c = hex('#2a1a12'); if (y > 44 && y < 54 && x > 10 && x < 54) c = (x + y) % 6 < 3 ? hex('#a8302a') : hex('#8a1c14'); return A(c); }, 4, '#3a2416');
P.schedule = frame((x, y) => { let c = mix(hex('#1d2a24'), hex('#26362e'), fbm(x, y, 260, 8, 2)); if (y > 8 && y < 58 && (y - 8) % 10 < 2) c = hex('#e8dcb8'); if (y > 8 && y < 58 && x > 40 && x < 44 && (y - 8) % 10 > 3) c = hex('#d9b25a'); if (y > 8 && y < 58 && x > 10 && x < 34 && (y - 8) % 10 > 3 && (y - 8) % 10 < 7 && (x * 7 + y) % 9 < 6) c = hex('#cfc7b0'); return A(c); }, 3, '#5a3a22');
const hatch = up => (x, y) => { let c = P.casing(x, y); if (x > 8 && x < 56 && y > 8 && y < 56) { c = mix(hex('#2e3238'), hex('#3a3e44'), (y % 8) / 8); const ax = Math.abs(x - 32), yy = up ? y : 63 - y; if ((yy > 14 && yy < 30 && ax < 14 - (yy - 14) * 0.9 + 0.5 && ax < 14) || (yy >= 28 && yy < 50 && ax < 5)) c = hex(up ? '#d9b25a' : '#3fb06a'); } return A(c); };
P.loader = hatch(true); P.loader_out = hatch(false);
const lamp = (a, b) => (x, y) => { const d = Math.hypot(x - 31.5, y - 31.5); let c = d < 20 ? mix(hex(a), hex(b), d / 20) : hex('#20242a'); if (d < 6) c = mix(c, hex('#ffffff'), 0.5); return A(c); };
P.sw_amber = lamp('#ffd27a', '#b8741a');
P.ship_side = frame((x, y) => { let c = wood(x, y, 0.85); if (y > 8 && y < 30 && x > 10 && x < 54) { c = mix(hex('#e8dcb8'), hex('#cdbf94'), fbm(x, y, 261, 8, 2)); if (Math.abs(y - 19) < 1.5 || Math.abs(x - 32) < 1.5) c = hex('#a8742e'); } if (y > 36 && y < 54 && x > 8 && x < 56) { c = mix(hex('#2a1a12'), hex('#3a2a1c'), (x % 8) / 8); const ay = Math.abs(y - 45); if ((x > 16 && x < 46 && ay < 2) || (x >= 40 && x < 50 && ay < (50 - x) * 0.9 + 0.5)) c = hex('#d9b25a'); } return A(c); }, 3, '#5a3a22');
P.signal_g = lamp('#7cff9a', '#1f8a3c'); P.signal_r = lamp('#ff8a7a', '#a8201a');
// M7 vehicles: the anchor core's jade glow, the balloon's striped canvas, the burner and jet flames, the float's bands, the
// quilted seat, the lacquered wing and flap panels, the red fuel tank
P.anchor_glow = (x, y) => { const d = Math.hypot(x - 31.5, y - 31.5); let c = mix(hex('#9cffd8'), hex('#1f8a6a'), Math.min(1, d / 34)); const u = (x + 8) % 16, v = (y + 8) % 16; if ((u === 8 && v > 3 && v < 13) || (v === 8 && u > 3 && u < 13)) c = mix(c, hex('#f0fff8'), 0.6); return A(mul(c, 0.92 + 0.16 * fbm(x, y, 270, 8, 2))); };
P.balloon = (x, y) => { const stripe = (x >> 4) & 1; let c = ramp(stripe ? ['#a8241c', '#c83a2a', '#de5a3c'] : ['#d8c8a0', '#ece0c0', '#f6eed8'], fbm(x, y, 271, 6, 3)); if (x % 16 === 0) c = mul(c, 0.7); if (y % 32 < 2) c = mul(c, 0.82); return A(c); };
P.burner_flame = (x, y) => { const t = 1 - y / 64, w = Math.abs(x - 31.5) / 32; let c = ramp(['#7a1a08', '#e0501a', '#ffb02a', '#fff2b0'], Math.max(0, t - w * 0.8) + fbm(x, y, 272, 8, 3) * 0.35); return A(c); };
P.jet_glow = (x, y) => { const d = Math.hypot(x - 31.5, y - 31.5) / 32; let c = ramp(['#fff6d0', '#ffb04a', '#d0401a', '#2a1a14'], Math.min(1, d + fbm(x, y, 273, 8, 2) * 0.2)); return A(c); };
P.float = (x, y) => { const band = (y >> 4) & 1; let c = ramp(band ? ['#d85a1a', '#ee7a2a'] : ['#e8e0d0', '#f8f2e6'], fbm(x, y, 274, 6, 2)); if (y % 16 < 2) c = mul(c, 0.75); return A(c); };
P.seat_pad = (x, y) => { let c = ramp(['#5a1410', '#7a2018', '#9a3424'], fbm(x, y, 275, 6, 3)); const u = x % 16, v = y % 16; if (u === 0 || v === 0) c = mul(c, 0.6); if ((u === 8 && v === 8)) c = hex('#d9b25a'); return A(c); };
P.wing = (x, y) => { let c = ramp(['#c8b48a', '#dccaa0', '#ece0bc'], fbm(x, y, 276, 5, 3)); if (x % 16 < 2) c = mix(c, hex('#8a5a32'), 0.7); if (y < 3 || y > 60) c = mul(c, 0.8); return A(c); };
P.flap = (x, y) => { let c = mul(P.wing(x, y), 0.86); if (y > 48) c = mix(c, hex('#a8241c'), 0.75); return A(c); };
P.fuel_tank = (x, y) => { let c = ramp(['#7a1810', '#a8241c', '#c8402a'], fbm(x, y, 277, 4, 3) * 0.6 + (0.5 + 0.5 * Math.cos(x / 64 * 2 * Math.PI)) * 0.4); if (y % 21 < 2) c = mul(hex('#3a3e44'), 1.1); if (y > 26 && y < 38 && x > 18 && x < 46) c = (x + y) % 5 < 2 ? hex('#1a1a1a') : hex('#e8c82a'); return A(c); };
// M7 sky: Đá Dịch Chuyển (pale carved stone with a cyan rune crystal), Đèn Đáy Biển (a teal glass lamp in a bronze cage),
// Vải Khí Cầu (patched cream canvas with seams and rope), Dây Leo (hanging vines, cut out)
P.waystone = (x, y) => { let c = ramp(['#8d96a3', '#aab3be', '#c9d0d8'], fbm(x, y, 271, 6, 3)); const u = x % 32, v = y % 32; if ((Math.abs(u - 16) < 2 && v > 6 && v < 26) || (Math.abs(v - 16) < 2 && u > 9 && u < 23)) c = mix(c, hex('#4ad8ff'), 0.75); return A(c); };
P.waystone_rune = (x, y) => { const d = Math.abs(x - 31.5) + Math.abs(y - 31.5); let c = mix(hex('#c8f6ff'), hex('#2aa8e0'), Math.min(1, d / 40)); if (d < 8) c = hex('#ffffff'); return A(c); };
P.sea_lamp = (x, y) => { const g = x % 32 < 3 || y % 32 < 3; if (g) return A(mix(hex('#5a3c1e'), hex('#9a6a32'), fbm(x, y, 272, 8, 2))); const d = Math.hypot((x % 32) - 17, (y % 32) - 17); return A(mix(hex('#e8fff4'), hex('#38c8b0'), Math.min(1, d / 15))); };
P.balloon_cloth = (x, y) => { let c = ramp(['#c9b98e', '#ddd0aa', '#efe6c8'], fbm(x, y, 273, 8, 3)); if (x % 32 < 2) c = mul(c, 0.72); if (y % 21 < 1) c = mul(c, 0.8); if (fbm(x, y, 274, 3, 2) > 0.68) c = mix(c, hex('#a88a5a'), 0.5); if (Math.abs(((x + y) % 64) - 32) < 1) c = hex('#6a4a2a'); return A(c); };
P.vine = (x, y) => { const s = Math.floor(x / 8), on = Math.abs((x % 8) - 4 + Math.sin(y / 5 + s) * 1.5) < 1.4 && y < 56 + (s % 3) * 3; const leafy = !on && Math.abs((x % 8) - 4) < 3.5 && (y + s * 5) % 9 < 4 && rnd(x >> 1, y >> 1, 275) < 0.6; if (!on && !leafy) return A([0, 0, 0], 0); return A(mul(ramp(['#2a5a22', '#3f7a2e', '#62a040'], fbm(x, y, 276, 8, 2)), on ? 0.85 : 1.05)); };
P.rust_plate = (x, y) => { const w = worley(x, y, 277, 5); let c = ramp(['#4a2414', '#7a3a1c', '#a4552a', '#c07a3e'], fbm(x, y, 278, 8, 4) * 0.8 + w.id * 0.3); if (y % 32 < 2 || x % 32 < 2) c = mul(c, 0.6); if ((x % 32 === 5 || x % 32 === 27) && (y % 32 === 5 || y % 32 === 27)) c = hex('#3a2a20'); if (fbm(x, y, 279, 4, 3) > 0.66) c = mix(c, hex('#4d8a76'), 0.35); return A(c); };
// M8 Diêm Tiêu: desert sand under a white, cracked saltpetre crust with needle crystals catching the light
P.ore_saltpeter = (x, y) => {
  const base = P.sand(x, y), w = worley(x, y, 291, 6), crust = fbm(x, y, 292, 8, 3);
  if (w.d2 - w.d1 < 0.06) return A(mul(base, 0.72));   // cracks between the crust plates
  if (crust > 0.38) { let c = ramp(['#d8d2c4', '#ece8de', '#fbfaf4', '#ffffff'], crust * 0.8 + w.id * 0.3); if (rnd(x, y, 293) < 0.05) c = mix(c, hex('#cfe6ff'), 0.5); if (rnd(x, y, 294) < 0.04) c = mul(c, 0.82); return A(c); }
  return A(mix(base, hex('#efe8d6'), 0.35));
};
export function paintLayers(names) {
  if (PIXEL) return paintPixel(names, n => P[n] || P.stone, TS);
  const data = new Uint8Array(TS * TS * 4 * names.length);
  names.forEach((name, L) => {
    const f = P[name] || P.stone;
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const c = f(x, y), o = ((L * TS + y) * TS + x) * 4;
      for (let k = 0; k < 3; k++) data[o + k] = Math.max(0, Math.min(255, c[k]));
      data[o + 3] = c[3] === undefined ? 255 : c[3];
    }
  });
  return data;
}
