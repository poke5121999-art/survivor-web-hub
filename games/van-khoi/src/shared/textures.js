// Block textures painted by code, 64x64 RGBA per layer. Tileable noise so greedy quads repeat without seams.
// Style "gốm men sơn mài": colour ramps of 3-4 stops per material, several detail octaves, cracks and grains drawn as
// features, and alpha as coverage for leaves and plants.
import { hash2 } from './hash.js?v=20261212b';

export const TS = 64;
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
  if (rnd(x, y, 8) < 0.03) c = mix(c, hex('#c9b79a'), 0.6);
  if (rnd(x, y, 9) < 0.04) c = mul(c, 0.6);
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
P.sand = (x, y) => {
  const n = fbm(x, y, 16, 8, 3), ripple = tnoise(x / 2 + fbm(x, y, 17, 2, 2) * 8, y / 7, 32, 18);
  let c = ramp(['#c9ad76', '#dcc48f', '#ecd9a9', '#f6ead0'], n * 0.55 + ripple * 0.45);
  if (rnd(x, y, 19) < 0.08) c = mul(c, 0.9); if (rnd(x, y, 20) < 0.02) c = hex('#8f7f6a');
  return A(c);
};
P.redsand = (x, y) => { const n = fbm(x, y, 21, 8, 3); let c = ramp(['#9c4f30', '#b8643f', '#d6875a', '#e8a679'], n); if (rnd(x, y, 22) < 0.06) c = mul(c, 0.86); return A(c); };
P.clay = (x, y) => A(ramp(['#7c8a96', '#93a1ac', '#aab6be'], fbm(x, y, 23, 4, 3) * 0.8 + tnoise(0.5, y / 5, 13, 24) * 0.3));
P.gravel = (x, y) => { const w = worley(x, y, 25, 9); let c = ramp(['#55504c', '#7a736d', '#a39b92', '#c2bab0'], w.id); c = mul(c, 0.7 + 0.5 * (1 - w.d1)); if (w.d2 - w.d1 < 0.08) c = mul(c, 0.55); return A(c); };
P.bedrock = (x, y) => { const n = fbm(x, y, 26, 6, 4), w = worley(x, y, 27, 5); return A(mul(ramp(['#18181c', '#2e2e35', '#4e4e57'], n), w.d2 - w.d1 < 0.1 ? 0.5 : 1)); };
P.log_side = (x, y) => {
  const g = tnoise(x / 1.6 + fbm(x, y, 28, 2, 2) * 3, y / 14, 40, 29), n = fbm(x, y, 30, 4, 3);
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
P.snow_leaves = (x, y) => { const b = P.pine_leaves(x, y); return y < 22 + tnoise(x / 4, 0.5, 16, 48) * 10 && b[3] ? A(mix(b, hex('#eef3fa'), 0.85)) : b; };
P.maple_leaves = leaf(['#7a1f12', '#b8322a', '#de6a2a', '#f2a742'], 52);
P.mangrove_leaves = leaf(['#22421f', '#335e2a', '#4f7d35', '#8aa84a'], 56);
P.snow = (x, y) => { const n = fbm(x, y, 60, 4, 4); let c = ramp(['#c9d6e8', '#e2eaf4', '#f8fbff'], n); if (rnd(x, y, 61) < 0.02) c = [255, 255, 255]; return A(c); };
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
P.granite = (x, y) => { const n = fbm(x, y, 146, 6, 3); let c = ramp(['#7d6560', '#987c72', '#b49a8c'], n); const r = rnd(x, y, 147); if (r < 0.12) c = [52, 44, 46]; else if (r > 0.94) c = [214, 206, 198]; return A(c); };
P.basalt = (x, y) => { const w = worley(x, y * 0.25, 148, 5); let c = ramp(['#26272b', '#34363b', '#45474d'], fbm(x, y, 149, 4, 3) * 0.7 + w.id * 0.4); if (w.d2 - w.d1 < 0.08) c = mul(c, 0.6); return A(c); };
P.cloudstone = (x, y) => A(ramp(['#b7c9de', '#d8e4f0', '#f6f9fc'], fbm(x, y, 102, 3, 5)));
P.lacquer_red = (x, y) => { const n = fbm(x, y, 103, 8, 3); let c = ramp(['#5e1410', '#7f1d16', '#9c2a20'], n); if (x % 64 < 2 || y % 64 < 2) c = hex('#c9a24a'); return A(c); };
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
P.gold_trim = (x, y) => { let c = ramp(['#7a5a1a', '#b8892e', '#e0b84e', '#fff0a8'], 0.35 + 0.5 * tnoise(x / 8 + y / 16, y / 4, 16, 116) + fbm(x, y, 117, 16, 2) * 0.2); if (y % 32 < 3) c = mul(c, 0.7); if (y % 32 === 4) c = mul(c, 1.3); return A(c); };
P.path = (x, y) => { const w = worley(x, y, 118, 7); let c = ramp(['#7d6146', '#9c7d5a', '#b89a74'], fbm(x, y, 119, 8, 3) * 0.6 + w.id * 0.3); if (w.d2 - w.d1 < 0.07) c = mul(c, 0.75); return A(c); };
P.thatch = (x, y) => { const row = Math.floor(y / 10); let c = ramp(['#7a6430', '#a88d4a', '#cdb26a'], tnoise(x / 1.2, y / 9 + row, 53, 120) * 0.7 + rnd(row, 1, 121) * 0.3); if (y % 10 > 7) c = mul(c, 0.7); return A(c); };
P.lantern = (x, y) => { const dx = Math.abs(x - 31.5), body = dx < 22 && y > 10 && y < 56; if (!body) return A(hex('#3a1a14')); return A(mix(hex('#ff6a2a'), hex('#ffd890'), 1 - dx / 22 * 0.7 - Math.abs(y - 33) / 40)); };
P.jade_tile = (x, y) => { const row = Math.floor(y / 8), xx = (x + (row & 1) * 8) % 16; let c = ramp(['#1d4a3c', '#2c6a55', '#3f8f72', '#7cc3a0'], fbm(x, y, 122, 8, 2) * 0.5 + (1 - xx / 16) * 0.5); if (y % 8 === 7) c = mul(c, 0.5); return A(c); };
P.black_lacquer = (x, y) => { let c = ramp(['#0e0b0a', '#1b1410', '#2e2218'], fbm(x, y, 123, 4, 3)); if (x % 64 < 3 || y % 64 < 3) c = hex('#b8892e'); return A(c); };
P.bamboo_wall = (x, y) => { const k = x % 8; let c = ramp(['#8a7a3a', '#b8a55a', '#d8c878'], 1 - Math.abs(k - 3.5) / 4 * 0.8 + tnoise(x / 8, y / 12, 32, 124) * 0.2); if (k === 0) c = mul(c, 0.55); if (y % 22 < 2) c = mul(c, 0.8); return A(c); };

export function paintLayers(names) {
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
