// Structures: seeded, deterministic, generated in the worker beside the terrain. A structure is a dense block grid
// placed at a world origin; a column stamps every structure whose box crosses it, so nothing depends on which column
// was generated first. Sites also flatten or raise the terrain under them through sampleColumn (zones()).
import { hash2 } from './hash.js?v=20261214b';
import { value2, fbm2 } from './noise.js?v=20261214b';
import { ID } from './blocks.js?v=20261214b';
import { sampleBase, riverX, SEA, CW, CH, idx } from './worldgen.js?v=20261214b';   // riverX: the starter river's centre line, to keep clear of it
import { xichThachTown, TOWN } from './xichthach.js?v=20261214b';
import { Build, AIR, roof, blit, makeBuilding, furnish, FACING_K } from './buildings.js?v=20261214b';
import { cityPlan, cityGround, stampCity, CITY } from './cityplan.js?v=20261214b';
import { ruinWatchtower, oldFactory, steppedShrine, oldMine, SHRINE, MINE } from './ruins.js?v=20261214b';
import { oldStation, fortressRuin, aqueduct, ghostDepot } from './ruins7.js?v=20261214b';   // v7 (M6)
import { planLines } from './railgen.js?v=20261214b';   // v7 (M6): the NPC rail lines
import { oldStation8, fortressRuin8 } from './ruins8.js?v=20261214b';   // v8 (M7): Ga Cũ and Thành Đá Vỡ rebuilt grand
import { skyIsland, stormArena, skyGate, airshipWreck, sunkenCity, ARENA, airfield, AIRFIELD } from './sky.js?v=20261214b';   // v8 (M7): kỷ 4 sites
import { planAir, fieldLat } from './airgen.js?v=20261214b';   // v8 (M7): the first NPC air route
export { Build, AIR };

// ---- sites -----------------------------------------------------------------------------------------------------
const VILLAGE = { x: 0, z: 0, r: 64 };
// v4 (M5-B, reviewer note #22): the clock tower stands where the seed puts it, 175–245 m from the village on dry land
// well off the starter river; the Xích Thạch towns are placed by seed too, 380–740 m out, on the flattest dry ground,
// by preference in desert or red hills (their home biomes), never in water, snow or swamp, never on a river.
const sq = (x, z) => Math.sqrt(x * x + z * z);
function probe(seed, x, z, rad, n = 3) {   // n x n samples round a point: { h (median), range, wet (cells that are sea or shore), biome, mount, river }
  const hs = []; let wet = 0, mount = 0, river = 0, biome = 0, h2 = n >> 1;
  for (let k = 0; k < n * n; k++) {
    const s = sampleBase(seed, x + ((k % n) - h2) * rad, z + (((k / n) | 0) - h2) * rad);
    hs.push(s.h); if (s.h <= SEA + 2 || s.biome === 5) wet++; mount = Math.max(mount, s.mount); river = Math.max(river, s.river); if (k === (n * n) >> 1) biome = s.biome;
  }
  hs.sort((a, b) => a - b);
  return { h: hs[hs.length >> 1], range: hs[hs.length - 1] - hs[0], wet: wet > (n === 3 ? 0 : 2), mount, river, biome };
}
function landmarkPos(seed) {
  let best = null;
  for (let k = 0; k < 14; k++) {
    const x = (hash2(k, 1, seed + 900) % 481) - 240, z = (hash2(k, 2, seed + 900) % 481) - 240, d = sq(x, z);
    if (d < 175 || d > 245 || Math.abs(x - riverX(seed, z)) < 60) continue;
    const p = probe(seed, x, z, 14); if (p.wet || p.river > 0) continue;
    const score = -p.range - p.mount * 20; if (!best || score > best.score) best = { x, z, score };
  }
  if (!best) { const dirs = [[0.62, -0.78], [-0.72, -0.69], [0.8, 0.6], [-0.6, 0.8]], d = dirs[hash2(1, 2, seed + 900) & 3]; return { x: Math.round(d[0] * 190), z: Math.round(d[1] * 190) }; }
  return { x: best.x, z: best.z };
}
const townBonus = b => [3, 0, 12, 14, -30, -99, -30][b];   // by BIOME id: plains, bamboo, red hills, desert, snow, ocean, swamp
function townSpots(seed, lm, city) {
  const out = [];
  // pass 1 wants flat dry ground all round; pass 2 and 3 (a rough or watery seed) take what the seed offers, so every world has its towns
  for (const [tries, maxRange, n, rad] of [[48, 20, 5, 26], [200, 34, 5, 26], [400, 46, 3, 22]]) {
    const cands = [];
    for (let k = 0; k < tries; k++) {
      const x = (hash2(k, 5, seed + 910) % 1481) - 740, z = (hash2(k, 6, seed + 910) % 1481) - 740, d = sq(x, z);
      if (d < 380 || d > 740 || sq(x - lm.x, z - lm.z) < 200 || (city && sq(x - city.x, z - city.z) < 300)) continue;
      const p = probe(seed, x, z, rad, n); if (p.wet || p.river > 0 || p.range > maxRange) continue;
      cands.push({ x, z, h: Math.max(SEA + 3, Math.min(p.h, SEA + 22)), score: townBonus(p.biome) - p.range * 2 - p.mount * 25 });
    }
    cands.sort((a, b) => b.score - a.score || a.x - b.x);
    for (const c of cands) { if (out.length >= 2) break; if (out.every(o => sq(o.x - c.x, o.z - c.z) > 300)) out.push(c); }
    if (out.length >= 2) break;
  }
  return out;
}
const cache = new Map();
function memo(key, f) { let v = cache.get(key); if (!v) { v = f(); cache.set(key, v); if (cache.size > 64) cache.delete(cache.keys().next().value); } return v; }

// ---- v6 sites: the capital, the boss arenas, the ruins ------------------------------------------------------------
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// the ground the starter meadow makes of a point (worldgen.js sampleColumn without sites or the river), for heights
function meadowH(seed, x, z) {
  const d = sq(x, z), w = 1 - sstep(220, 450, d), base = sampleBase(seed, x, z).h; if (w <= 0) return base;
  const gentle = SEA + 5 + fbm2(x / 120, z / 120, seed + 201, 3) * 6 + fbm2(x / 30, z / 30, seed + 202, 2) * 1.2;
  return Math.floor(base + (gentle - base) * w);
}
const riverGap = (seed, x, z, along = 0) => { let m = 1e9; for (let dz = -along; dz <= along; dz += 6) m = Math.min(m, Math.abs(x - riverX(seed, z + dz))); return m; };
// Kinh Thành Gió Lộng (city_dai_phong): 560–820 m from the village, on the flattest dry ground, by preference on the
// plains and bamboo hills of Đại Phong, never in water; the plan flattens and softens the ground under it
const cityBonus = b => [14, 10, -10, -20, -30, -99, -25][b];
function citySpot(seed, lm) {
  let best = null, any = null;
  for (const [tries, maxRange] of [[70, 26], [200, 40]]) {
    for (let k = 0; k < tries; k++) {
      const a = (hash2(k, 21, seed + 930) % 6283) / 1000, d = 560 + hash2(k, 22, seed + 930) % 260, x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d);
      if (sq(x - lm.x, z - lm.z) < 400) continue;
      const p = probe(seed, x, z, 45, 5), score = cityBonus(p.biome) - p.range * 2 - p.mount * 30 - (p.wet ? 60 : 0) - p.river * 12;
      if (!any || score > any.score) any = { x, z, h: p.h, score };
      if (p.wet || p.range > maxRange) continue;
      if (!best || score > best.score) best = { x, z, h: p.h, score };
    }
    if (best) break;
  }
  const c = best || any;
  return { x: c.x, z: c.z, h: Math.max(SEA + 3, Math.min(c.h, SEA + 20)) };
}
// the arenas of the two first bosses: Đền Bậc Thang 122–138 m from the village, the mouth of Mỏ Bỏ Hoang 178–206 m
// out with its adit running away from the village; both off the starter river and clear of the clock tower
function lairSpot(seed, salt, dmin, dmax, clear, avoid, test) {
  let first = null;
  for (let k = 0; k < 60; k++) {
    const a = (hash2(k, salt, seed + 940) % 6283) / 1000, d = dmin + hash2(k, salt + 1, seed + 940) % (dmax - dmin + 1), x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d);
    if (avoid.some(o => sq(x - o.x, z - o.z) < o.r)) continue;
    first ||= { x, z };
    if (riverGap(seed, x, z, 18) < clear || (test && !test(x, z))) continue;
    return { x, z };
  }
  return first || { x: dmin, z: 0 };
}
const outward = (x, z) => (Math.abs(x) >= Math.abs(z) ? (x > 0 ? 3 : 1) : (z > 0 ? 0 : 2));   // rotation k whose +z points away from the origin
const DIR = [[0, 1], [-1, 0], [0, -1], [1, 0]];
// Xưởng Cũ (old_factory): beside the starter river, 180–380 m from the village, its millrace on the river side
function factorySpot(seed, avoid) {
  for (let k = 0; k < 40; k++) {
    const z = (hash2(k, 31, seed + 950) % 760) - 380, side = hash2(k, 32, seed + 950) & 1 ? 1 : -1, x = Math.round(riverX(seed, z) + side * 62), d = sq(x, z);
    if (d < 180 || d > 380 || Math.abs(z) < 120 || avoid.some(o => sq(x - o.x, z - o.z) < o.r)) continue;
    const g = riverGap(seed, x, z, 30); if (g < 48 || g > 85) continue;
    return { x, z, mirror: side < 0 };
  }
  const z = 300, x = Math.round(riverX(seed, z) + 64); return { x, z, mirror: false };
}
// Tháp Canh Đổ (ruin_watchtower): four by seed, 260–900 m out, on dry, fairly flat ground, apart from everything
function towerSpots(seed, avoid) {
  const out = [];
  for (let k = 0; k < 160 && out.length < 4; k++) {
    const a = (hash2(k, 41, seed + 960) % 6283) / 1000, d = 260 + hash2(k, 42, seed + 960) % 640, x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d);
    if ([...avoid, ...out.map(o => ({ x: o.x, z: o.z, r: 160 }))].some(o => sq(x - o.x, z - o.z) < o.r)) continue;
    if (d < 460 && riverGap(seed, x, z, 12) < 30) continue;
    const p = probe(seed, x, z, 6); if (p.wet || p.river > 0 || p.range > 10) continue;
    out.push({ x, z, h: Math.max(SEA + 2, meadowH(seed, x, z)) });
  }
  return out;
}

// Zones that reshape the terrain: {x, z, r, h, edge}
export function zones(seed) {
  return memo('z' + seed, () => {
    const lm = landmarkPos(seed);
    let base = 0; for (let k = 0; k < 9; k++) base = Math.max(base, sampleBase(seed, lm.x + ((k % 3) - 1) * 12, lm.z + (((k / 3) | 0) - 1) * 12).h);
    const city = citySpot(seed, lm), towns = townSpots(seed, lm, city);
    const avoid = [{ x: 0, z: 0, r: 150 }, { x: lm.x, z: lm.z, r: 95 }];
    const shrine = lairSpot(seed, 51, 122, 138, 58, [avoid[1]]);
    const mk = (() => { let m = null; const at = lairSpot(seed, 61, 160, 185, 30, [...avoid, { x: shrine.x, z: shrine.z, r: 110 }], (x, z) => { const k = outward(x, z), [ax, az] = DIR[k]; for (const t of [20, 45, 70, 90]) { if (riverGap(seed, x + ax * t, z + az * t) < 34) return false; if (sq(x + ax * t - lm.x, z + az * t - lm.z) < 60) return false; } return true; }); m = { ...at, k: outward(at.x, at.z) }; return m; })();
    const far = [...avoid, { x: shrine.x, z: shrine.z, r: 90 }, { x: mk.x + DIR[mk.k][0] * 45, z: mk.z + DIR[mk.k][1] * 45, r: 80 }, { x: city.x, z: city.z, r: 260 }, ...towns.map(t => ({ x: t.x, z: t.z, r: 120 }))];
    const fac = factorySpot(seed, far);
    const ruins = towerSpots(seed, [...far, { x: fac.x, z: fac.z, r: 110 }]);
    const sH = Math.max(SEA + 3, Math.min(meadowH(seed, shrine.x, shrine.z), SEA + 12)), mH = Math.max(SEA + 3, Math.min(meadowH(seed, mk.x, mk.z), SEA + 12)), fH = Math.max(SEA + 3, Math.min(meadowH(seed, fac.x, fac.z), SEA + 10));
    const C = SHRINE.W >> 1;
    return withRails(seed, [
      { kind: 'village', x: VILLAGE.x, z: VILLAGE.z, r: VILLAGE.r, h: SEA + 5, edge: 20 },
      { kind: 'clocktower', x: lm.x, z: lm.z, r: 27, h: Math.max(SEA + 4, Math.min(base + 2, SEA + 10)), edge: 30 },
      ...towns.map((t, i) => ({ kind: 'town', n: i, x: t.x, z: t.z, r: 60, h: t.h, edge: 24 })),
      { kind: 'city', id: 'city_dai_phong', name: 'Kinh Thành Gió Lộng', nation: 'dai_phong', safe: true, x: city.x, z: city.z, r: CITY.N >> 1, h: city.h, edge: 0, city: true },
      { kind: 'stepped_shrine', name: 'Đền Bậc Thang', lair: 'moc_quy', x: shrine.x, z: shrine.z, r: 33, h: sH, edge: 14, pos: [shrine.x, sH - SHRINE.G + SHRINE.F + 1, shrine.z] },
      { kind: 'old_mine', name: 'Mỏ Bỏ Hoang', lair: 'giun_khoan', x: mk.x, z: mk.z, r: 16, h: mH, edge: 12, k: mk.k, pos: (() => { const L = MINE, [ax, az] = DIR[mk.k], t = L.CZ - 6; return [mk.x + ax * t, mH - L.G + L.FL + 1, mk.z + az * t]; })() },
      { kind: 'old_factory', name: 'Xưởng Cũ', x: fac.x, z: fac.z, r: 31, h: fH, edge: 10, mirror: fac.mirror, mobs: ['mob_rustbot'] },
      ...ruins.map((t, i) => ({ kind: 'ruin_watchtower', name: 'Tháp Canh Đổ', n: i, x: t.x, z: t.z, r: 14, h: Math.min(t.h, SEA + 30), edge: 14 })),
    ]);
  });
}
// ---- v7 (M6): the NPC rail lines and their stations, Ga Cũ, Thành Đá Vỡ, Cầu Dẫn Nước Khổng Lồ ----------------------
// The lines are planned from the v6 site list (railgen.js); stations flatten a little ground round their platform; the
// three new ruins keep clear of the lines and of every site.
const isWet = (seed, x, z) => { if (sq(x, z) < 450 && Math.abs(x - riverX(seed, z)) < 22) return true; const b = sampleBase(seed, x, z); return b.river > 0.2 || meadowH(seed, x, z) <= SEA + 1; };
const lineMemo = new Map();
const planOf = (seed, Z) => planLines(seed, Z, { meadowH: (x, z) => meadowH(seed, x, z), wet: (x, z) => isWet(seed, x, z), SEA });
function withRails(seed, Z) {
  const lines = planOf(seed, Z);
  lineMemo.set(seed, lines); if (lineMemo.size > 4) lineMemo.delete(lineMemo.keys().next().value);
  const out = Z.slice();
  for (const L of lines) for (const S of L.stations) out.push({ kind: 'station', name: S.name, line: L.id, x: S.x, z: S.z, r: 14, h: S.y - 1, edge: 10 });
  const trackPts = []; for (const L of lines) for (let i = 0; i < L.cells.length; i += 4) trackPts.push(L.cells[i]);
  const clear = (x, z, r) => out.every(o => o.r < 0 || sq(x - o.x, z - o.z) > (o.kind === 'city' ? 170 : o.r + (o.edge || 0)) + r) && trackPts.every(c => sq(c.x - x, c.z - z) > r + 18);
  // Ga Cũ: dry, flat plains 260–700 m out
  for (let k = 0; k < 120; k++) {
    const a = (hash2(k, 71, seed + 970) % 6283) / 1000, d = 260 + hash2(k, 72, seed + 970) % 440, x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d);
    if (!clear(x, z, 32)) continue; const p = probe(seed, x, z, 12); if (p.wet || p.river > 0 || p.range > 6 || (k < 80 && p.biome !== 0)) continue;
    out.push({ kind: 'old_station', name: 'Ga Cũ', x, z, r: 29, h: Math.max(SEA + 2, Math.min(meadowH(seed, x, z), SEA + 24)), edge: 10 }); break;
  }
  // Thành Đá Vỡ: on the red hills 350–1100 m out (any dry hill when the seed has none near)
  for (let k = 0; k < 260; k++) {
    const a = (hash2(k, 81, seed + 980) % 6283) / 1000, d = 350 + hash2(k, 82, seed + 980) % 750, x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d);
    if (!clear(x, z, 46)) continue; const p = probe(seed, x, z, 24); if (p.wet || p.river > 0 || p.range > 18 || (k < 200 && p.biome !== 2)) continue;
    out.push({ kind: 'fortress_ruin', name: 'Thành Đá Vỡ', x, z, r: 38, h: Math.max(SEA + 3, Math.min(p.h, SEA + 40)), edge: 14 }); break;
  }
  // Vòng Ray Cổ (boss 3's arena, Hẻm Đá Son): dry, flat ground 150–330 m from Đá Son (the first Xích Thạch town, the end of
  // the line), clear of the line, the stations and every site; failing that, 420–900 m from the village
  { const town = out.find(o => o.kind === 'town' && o.n === 0) || { x: 0, z: 0 };
    for (let k = 0; k < 220; k++) {
      const near = k < 140, a = (hash2(k, 101, seed + 1010) % 6283) / 1000, d = near ? 150 + hash2(k, 102, seed + 1010) % 180 : 420 + hash2(k, 102, seed + 1010) % 480;
      const x = Math.round((near ? town.x : 0) + Math.cos(a) * d), z = Math.round((near ? town.z : 0) + Math.sin(a) * d);
      if (sq(x, z) < 260 || !clear(x, z, 40)) continue; const p = probe(seed, x, z, 14); if (p.wet || p.river > 0 || p.range > (k < 70 ? 6 : 12)) continue;
      const h = Math.max(SEA + 3, Math.min(p.h, SEA + 30));
      out.push({ kind: 'ghost_loop', name: 'Vòng Ray Cổ', lair: 'dau_tau_ma', x, z, r: 36, h, edge: 12, pos: [x, h + 1, z] }); break;
    }
  }
  // Cầu Dẫn Nước Khổng Lồ: across the starter river 300–470 m up or down stream, 224 m long, no flattening (r < 0)
  for (let k = 0; k < 40; k++) {
    const z = (hash2(k, 91, seed + 990) & 1 ? 1 : -1) * (300 + hash2(k, 92, seed + 990) % 170), x = Math.round(riverX(seed, z));
    const ok = out.every(o => o.r < 0 || Math.abs(z - o.z) > (o.kind === 'city' ? 160 : o.r + (o.edge || 0) + 12) || Math.abs(x - o.x) > 112 + (o.kind === 'city' ? 160 : o.r + (o.edge || 0))) && trackPts.every(c => Math.abs(c.z - z) > 24 || Math.abs(c.x - x) > 130);
    if (!ok) continue;
    let h = 0; for (const dx of [-100, -60, 60, 100]) h = Math.max(h, meadowH(seed, x + dx, z));
    out.push({ kind: 'aqueduct', name: 'Cầu Dẫn Nước Khổng Lồ', x, z, r: -1, h: Math.min(h, SEA + 14), edge: 0, len: 224 }); break;
  }
  return withSky(seed, out, clear);
}
// ---- v8 (M7, kỷ 4): Đảo Trời, the storm arena and its gate, Thành Chìm, Xác Khí Cầu ------------------------------------------
// Islands float with their cone tip at least 22 m over the highest ground under them and their top at y 90–160; they do not
// reshape the terrain (r < 0). The arena island stands over dry flat land 380–720 m out with the Đá Dịch Chuyển gate on the
// ground under its shrine; small islands spread 300–1400 m out, 220 m apart, each with a gate when the ground under it is
// dry. Thành Chìm lies in the nearest deep sea, or in a crater lake the zone digs on the plains when the seed has no sea
// near. Xác Khí Cầu lies on grass or hills 250–900 m out.
const groundMax = (seed, x, z, R) => { let m = SEA; for (let k = 0; k < 13; k++) { const d = k < 12 ? R : 0, ox = [1, 0.87, 0.5, 0, -0.5, -0.87, -1, -0.87, -0.5, 0, 0.5, 0.87, 0][k], oz = [0, 0.5, 0.87, 1, 0.87, 0.5, 0, -0.5, -0.87, -1, -0.87, -0.5, 0][k]; m = Math.max(m, meadowH(seed, Math.round(x + ox * d), Math.round(z + oz * d))); } return m; };
function withSky(seed, out, clear) {
  const isl = [], gate = (x, z) => { const p = probe(seed, x, z, 4); return p.wet || p.river > 0 || p.range > 5 ? null : p; };
  // the arena island
  for (let k = 0; k < 160; k++) {
    const a = (hash2(k, 111, seed + 1110) % 6283) / 1000, d = 380 + hash2(k, 112, seed + 1110) % 340, x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d);
    if (!clear(x, z, 60)) continue; const gx = x + ARENA.R + 8, g = gate(gx, z + 2); if (!g || (k < 100 && sampleBase(seed, x, z).mount > 0.1)) continue;
    const top = Math.max(128, groundMax(seed, x, z, 30) + 42 + 26); if (top > 158) continue;
    isl.push({ kind: 'sky_arena', name: 'Đấu Trường Mây', lair: 'phuong_bao', x, z, r: -1, R: ARENA.R + 12, h: top, edge: 0, pos: [x, top + 1, z], gateAt: [gx, z + 2] }); break;
  }
  // a world of sea round the village (no dry ground for the gate 380-720 m out): further out, the gate on any side of it
  for (let k = 0; k < 240 && !isl.length; k++) {
    const a = (hash2(k, 113, seed + 1110) % 6283) / 1000, d = 380 + hash2(k, 114, seed + 1110) % 1100, x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d);
    if (!clear(x, z, 60)) continue; const top = Math.max(128, groundMax(seed, x, z, 30) + 42 + 26); if (top > 158) continue;
    const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([sx, sz]) => [x + sx * (ARENA.R + 8), z + sz * (ARENA.R + 8) + 2]).find(([gx, gz]) => gate(gx, gz));
    if (!side) continue;
    isl.push({ kind: 'sky_arena', name: 'Đấu Trường Mây', lair: 'phuong_bao', x, z, r: -1, R: ARENA.R + 12, h: top, edge: 0, pos: [x, top + 1, z], gateAt: side });
  }
  // small islands
  for (let k = 0; k < 220 && isl.length < 6; k++) {
    const a = (hash2(k, 121, seed + 1120) % 6283) / 1000, d = 300 + hash2(k, 122, seed + 1120) % 1100, x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d);
    const R = 12 + hash2(k, 123, seed + 1120) % 15; if (isl.some(o => sq(x - o.x, z - o.z) < 220) || !clear(x, z, R + 24)) continue;
    const depth = Math.round(R * 1.2) + 6, top = Math.max(95 + hash2(k, 124, seed + 1120) % 50, groundMax(seed, x, z, R) + depth + 26); if (top > 158) continue;
    const n = isl.filter(o => o.kind === 'sky_island').length;
    isl.push({ kind: 'sky_island', name: 'Đảo Trời', n, x, z, r: -1, R, h: top, edge: 0, gateAt: [x, z] });
  }
  for (const o of isl) { out.push(o); const [gx, gz] = o.gateAt, g = gate(gx, gz); if (g && clear(gx, gz, 8)) out.push({ kind: 'sky_gate', name: 'Đá Dịch Chuyển', of: o.kind === 'sky_arena' ? 'arena' : o.n, x: gx, z: gz, r: 7, h: Math.max(SEA + 2, meadowH(seed, gx, gz)), edge: 8 }); }
  // Thành Chìm: deep water 400–2000 m out; else a lake dug on flat plains 450–1000 m out
  let city = null;
  for (let k = 0; k < 260 && !city; k++) {
    const a = (hash2(k, 131, seed + 1130) % 6283) / 1000, d = 400 + hash2(k, 132, seed + 1130) % 1600, x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d);
    if (!clear(x, z, 50)) continue; let deep = true, lo = 999; for (let j = 0; j < 9 && deep; j++) { const h = sampleBase(seed, x + ((j % 3) - 1) * 30, z + (((j / 3) | 0) - 1) * 30).h; lo = Math.min(lo, h); if (h > SEA - 8) deep = false; }
    if (deep) city = { x, z, h: Math.max(SEA - 18, Math.min(lo, SEA - 12)), lake: false };
  }
  for (let k = 0; k < 200 && !city; k++) {
    const a = (hash2(k, 141, seed + 1140) % 6283) / 1000, d = 450 + hash2(k, 142, seed + 1140) % 550, x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d);
    if (!clear(x, z, 60)) continue; const p = probe(seed, x, z, 22); if (p.wet || p.river > 0 || p.range > 10 || p.h > SEA + 12) continue;
    city = { x, z, h: SEA - 13, lake: true };
  }
  if (city) out.push({ kind: 'sunken_city', name: 'Thành Chìm', x: city.x, z: city.z, r: 38, h: city.h, edge: city.lake ? 22 : 16, lake: city.lake });
  // Xác Khí Cầu
  for (let k = 0; k < 200; k++) {
    const a = (hash2(k, 151, seed + 1150) % 6283) / 1000, d = 250 + hash2(k, 152, seed + 1150) % 650, x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d);
    if (!clear(x, z, 24)) continue; const p = probe(seed, x, z, 9); if (p.wet || p.river > 0 || p.range > 7 || (k < 120 && p.biome !== 0 && p.biome !== 2)) continue;
    out.push({ kind: 'wreck_airship', name: 'Xác Khí Cầu', x, z, r: 18, h: Math.max(SEA + 2, Math.min(p.h, SEA + 30)), edge: 8 }); break;
  }
  if (!out.some(o => o.kind === 'wreck_airship')) for (let k = 0; k < 240; k++) {   // a sea world: any dry flat ground further out
    const a = (hash2(k, 153, seed + 1150) % 6283) / 1000, d = 250 + hash2(k, 154, seed + 1150) % 1400, x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d);
    if (!clear(x, z, 24)) continue; const p = probe(seed, x, z, 9); if (p.wet || p.river > 0 || p.range > 7) continue;
    out.push({ kind: 'wreck_airship', name: 'Xác Khí Cầu', x, z, r: 18, h: Math.max(SEA + 2, Math.min(p.h, SEA + 30)), edge: 8 }); break;
  }
  return withAir(seed, out, clear);
}
// ---- v8 (M7): the two Bến Bay of the air route Làng Gió – Kinh Thành ------------------------------------------------------
// Each field stands outside its place, out from under every sky island and 50 m off the aqueduct, on the side facing the other end (turned up to ±80° when that side is taken), on dry
// level ground (range ≤ 5 over 20 m), clear of every site and the rail line by 30 m, with no ground rising faster than 1 in 5 for 170 m
// toward the other end (the climb-out); zone r 17 + edge 16 levels it and keeps trees off. Placed last: no other site moves.
// the starter meadow's ground (meadowH) on a 3 × 3 grid 12 m apart: { h (median), range, wet (sea, shore or a river) }
function fieldProbe(seed, x, z) {
  const hs = []; let wet = false;
  for (let k = 0; k < 9; k++) { const px = x + ((k % 3) - 1) * 12, pz = z + (((k / 3) | 0) - 1) * 12; hs.push(meadowH(seed, px, pz)); if (isWet(seed, px, pz)) wet = true; }
  hs.sort((a, b) => a - b); return { h: hs[4], range: hs[8] - hs[0], wet, river: 0 };
}
const ROT = [[1, 0], [0.94, 0.34], [0.94, -0.34], [0.77, 0.64], [0.77, -0.64], [0.5, 0.87], [0.5, -0.87], [0.17, 0.98], [0.17, -0.98], [-0.17, 0.98], [-0.17, -0.98], [-0.5, 0.87], [-0.5, -0.87]];
function withAir(seed, out, clear) {
  const village = out.find(o => o.kind === 'village'), city = out.find(o => o.kind === 'city'); if (!village || !city) return out;
  const spot = (site, other, r0) => {
    const dx = other.x - site.x, dz = other.z - site.z, L = sq(dx, dz), ux = dx / L, uz = dz / L;
    for (let pass = 0; pass < 2; pass++) for (const [c, s] of ROT) for (const d of [r0 + 44, r0 + 60, r0 + 80, r0 + 104, r0 + 140]) {
      const vx = ux * c - uz * s, vz = uz * c + ux * s, x = Math.round(site.x + vx * d), z = Math.round(site.z + vz * d);
      if (!clear(x, z, 40) || out.some(o => ((o.kind === 'sky_island' || o.kind === 'sky_arena') && sq(x - o.x, z - o.z) < o.R * 1.5 + 40) || (o.kind === 'aqueduct' && Math.abs(z - o.z) < 50 && Math.abs(x - o.x) < o.len / 2 + 50))) { if (DBG) DBG.clear++; continue; } const p = fieldProbe(seed, x, z); if (p.wet || p.river > 0 || p.range > (pass ? 9 : 5)) { if (DBG) DBG[p.wet ? 'wet' : p.river > 0 ? 'river' : 'range']++; continue; }
      const tx = other.x - x, tz = other.z - z, tl = sq(tx, tz);
      let steep = false; for (const t of [20, 35, 50, 70, 90, 115, 140, 170]) { const hh = meadowH(seed, Math.round(x + tx / tl * t), Math.round(z + tz / tl * t)); if (hh - p.h > 2 + 0.2 * t) { steep = true; break; } }   // the climb-out: no rise steeper than the ship's
      if (steep) { if (DBG) DBG.climb++; continue; }
      return { x, z, h: Math.max(SEA + 3, Math.min(p.h, SEA + 30)), lat: fieldLat(tx, tz) };
    }
    return null;
  };
  const DBG = globalThis.__airDbg ? (globalThis.__airDbg[seed] = { clear: 0, wet: 0, river: 0, range: 0, climb: 0, sea: 0 }) : null;
  const A = spot(village, city, village.r + village.edge); if (DBG) DBG.A = !!A; const B = A && spot(city, village, 170);
  if (!A || !B) return out;
  out.push({ kind: 'airfield', name: 'Bến Bay Làng Gió', site: 'village', end: 0, r: 24, edge: 16, ...A });
  out.push({ kind: 'airfield', name: 'Bến Bay Kinh Thành', site: 'city', end: 1, r: 24, edge: 16, ...B });
  return out;
}
// the air lines of a v8 world: [{ id, name, air, stations, pts, len, cruise }] (airgen.js)
const airMemo = new Map();
export function airLines(seed) {
  let L = airMemo.get(seed); if (L) return L;
  const Z = zones(seed), F = Z.filter(z => z.kind === 'airfield').sort((a, b) => a.end - b.end);
  // hard obstacles under the course count as ground 16 m below their top (the hull keeps ≥ 12 m over them on the climbs):
  // the rail line (deck + 6 m for the trains) and the aqueduct
  const hard = new Map(), addHard = (x, z, top) => { const k = Math.floor(x / 16) + ',' + Math.floor(z / 16); let a = hard.get(k); if (!a) hard.set(k, a = []); a.push(x, z, top); };
  for (const R of railLines(seed)) for (let i = 0; i < R.cells.length; i += 2) addHard(R.cells[i].x + 0.5, R.cells[i].z + 0.5, R.cells[i].y + 6);
  for (const q of Z) if (q.kind === 'aqueduct') for (let dx = -q.len / 2; dx <= q.len / 2; dx += 2) addHard(q.x + dx, q.z, q.h + 6);
  const hardTop = (x, z) => { let t = -1; for (let kx = -1; kx <= 1; kx++) for (let kz = -1; kz <= 1; kz++) { const a = hard.get((Math.floor(x / 16) + kx) + ',' + (Math.floor(z / 16) + kz)); if (a) for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - x) < 10 && Math.abs(a[i + 1] - z) < 10) t = Math.max(t, a[i + 2]); } return t; };
  L = F.length === 2 ? [planAir(F[0], F[1], { ground: (x, z) => { const b = sampleBase(seed, Math.floor(x), Math.floor(z)); return Math.max(SEA, b.h + b.mount * 40, hardTop(x, z) - 16); }, islands: Z.filter(z => z.kind === 'sky_island' || z.kind === 'sky_arena').map(z => ({ x: z.x, z: z.z, K: z.R * 1.5 + 22 })).concat(Z.filter(z => z.r > 0 && z.kind !== 'airfield').map(z => ({ x: z.x, z: z.z, K: z.r + (z.edge || 0) * 0.5 + 14 }))) })] : [];
  airMemo.set(seed, L); if (airMemo.size > 4) airMemo.delete(airMemo.keys().next().value);
  return L;
}
// the sky islands of a v8 world for the server: [{ kind, n, x, z, top, R, floor, pad (where the waystone brings you up),
// gate (the ground pad under it, or null), lair (the arena) }]
export function skyIslands(seed) {
  return memo('k' + seed, () => {
    const S = sites(seed), out = [];
    for (const s of S) {
      if (s.kind !== 'sky_island' && s.kind !== 'sky_arena') continue; const m = s.b.meta, top = s.y + s.b.ground;
      const g = S.find(q => q.kind === 'sky_gate' && q.of === (s.kind === 'sky_arena' ? 'arena' : s.n));
      out.push({ kind: s.kind, n: s.n, x: s.x + m.anchor[0], z: s.z + m.anchor[1], top, R: m.R, floor: m.floor || 0, pad: [s.x + m.shrine[0], s.y + m.shrine[1], s.z + m.shrine[2]], gate: g ? [g.x + g.b.meta.pad[0], g.y + g.b.meta.pad[1], g.z + g.b.meta.pad[2]] : null, lair: s.kind === 'sky_arena' });
    }
    return out;
  });
}
// the lines of a world (planned with its zones): [{ id, name, stations, cells, pts, len, writes, guard }]
export function railLines(seed) { zones(seed); let L = lineMemo.get(seed); if (!L) { L = planOf(seed, zones(seed).filter(z => !['station', 'old_station', 'fortress_ruin', 'aqueduct', 'ghost_loop', 'sky_arena', 'sky_island', 'sky_gate', 'sunken_city', 'wreck_airship', 'airfield'].includes(z.kind))); lineMemo.set(seed, L); } return L; }
// A8-4: rails, beds, clearance and stations of the NPC lines cannot be dug or built on
export function railProtected(seed, x, y, z) {
  for (const L of railLines(seed)) { const g = L.guard.get(x + ',' + z); if (g && y >= g[0] && y <= g[1]) return L; }
  for (const f of zones(seed)) if (f.kind === 'airfield' && Math.abs(x - f.x) <= AIRFIELD.R + 2 && Math.abs(z - f.z) <= AIRFIELD.R + 2 && y >= f.h - 1 && y <= f.h + 16 && sq(x - f.x, z - f.z) <= AIRFIELD.R + 2.6) return airLines(seed)[0] || null;   // a Bến Bay field: the airship sets down and turns there
  return null;
}


// the plan of the capital, made once per seed (LRU of 2: a worker serves one world)
const plans = new Map();
export function cityPlanOf(seed) {
  let P = plans.get(seed); if (P) return P;
  const z = zones(seed).find(q => q.kind === 'city'); if (!z) return null;
  P = cityPlan(seed, { id: z.id, style: 'dai_phong', x: z.x, z: z.z, h0: z.h, sea: SEA, sample: (x, zz) => sampleBase(seed, x, zz).h });
  plans.set(seed, P); if (plans.size > 2) plans.delete(plans.keys().next().value);
  return P;
}
// terrain of the city zone at a world column: { h, k } or null (worldgen.js sampleColumn)
export function cityAt(seed, z, wx, wz) {
  const H = CITY.N >> 1; if (wx < z.x - H || wx >= z.x + H || wz < z.z - H || wz >= z.z + H) return null;
  return cityGround(cityPlanOf(seed), wx, wz);
}
// safe zones (no hostile spawns): the capital inside its wall
export function safeAt(seed, x, z) {
  for (const q of zones(seed)) if (q.safe && Math.abs(x - q.x) <= CITY.R + 4 && Math.abs(z - q.z) <= CITY.R + 4) return q;
  return null;
}
// spawn hooks for the mob system: [{ mob, x, y, z, r, max, site }] (Rối Gỉ round Xưởng Cũ)
export function spawnSites(seed) {
  return memo('m' + seed, () => { const out = []; for (const s of sites(seed)) for (const m of (s.b.meta && s.b.meta.mobs) || []) out.push({ mob: m.mob, x: s.x + m.at[0], y: s.y + m.at[1], z: s.z + m.at[2], r: m.r, max: m.max, site: s.kind }); return out; });
}

export function sites(seed) {
  return memo('s' + seed, () => zones(seed).map(z => {
    if (z.kind === 'city') {
      // meta in site-local coordinates like every other site (the plan keeps world coordinates)
      const P = cityPlanOf(seed), L = ([x, y, zz]) => [x - P.X0, y, zz - P.Z0], LB = q => [q[0] - P.X0, q[1], q[2] - P.Z0, q[3] - P.X0, q[4], q[5] - P.Z0];
      const places = {}; for (const [k, v] of Object.entries(P.places)) places[k] = Array.isArray(v[0]) ? v.map(L) : L(v);
      const b = { w: P.N, d: P.N, h: 0, ground: 0, city: true, meta: { buildings: P.buildings.map(m => ({ ...m, door: L(m.door), box: LB(m.box), halls: (m.halls || []).map(LB) })), places, props: [], traders: P.traders.map(L), name: z.name } };
      return { kind: 'city', id: z.id, b, x: P.X0, y: 0, z: P.Z0, grand: true, plan: P, name: z.name };
    }
    if (z.kind === 'station') return null;
    const b = z.kind === 'sky_island' ? skyIsland(seed, z.n, z.R, z.n === 0) : z.kind === 'sky_arena' ? stormArena(seed) : z.kind === 'sky_gate' ? skyGate(seed) : z.kind === 'wreck_airship' ? airshipWreck(seed) : z.kind === 'airfield' ? airfield(seed, z.lat) : z.kind === 'sunken_city' ? sunkenCity(seed, SEA - z.h)
      : z.kind === 'ghost_loop' ? ghostDepot(seed) : z.kind === 'old_station' ? oldStation8(seed) : z.kind === 'fortress_ruin' ? fortressRuin8(seed) : z.kind === 'aqueduct' ? aqueduct(seed, z.len) : z.kind === 'village' ? village(seed) : z.kind === 'town' ? xichThachTown(seed, z.n) : z.kind === 'stepped_shrine' ? steppedShrine(seed) : z.kind === 'old_mine' ? oldMine(seed, z.k)
      : z.kind === 'old_factory' ? oldFactory(seed, z.mirror) : z.kind === 'ruin_watchtower' ? ruinWatchtower(seed, z.n) : clockTower(seed);
    const [ax, az] = b.meta.anchor || [b.w >> 1, b.d >> 1];
    return { kind: z.kind, b, x: z.x - ax, y: z.h - b.ground, z: z.z - az, grand: z.kind === 'clocktower' || z.kind === 'town' || z.kind === 'fortress_ruin' || z.kind === 'aqueduct' || z.kind === 'sky_arena' || z.kind === 'sky_island', n: z.n, of: z.of, name: z.name };
  }).filter(Boolean));
}

export function stamp(seed, cx, cz, out) {
  const x0 = cx * CW, z0 = cz * CW;
  for (const s of sites(seed)) {
    const b = s.b;
    if (s.plan) { stampCity(s.plan, cx, cz, out, CH, idx); continue; }
    if (s.x >= x0 + CW || s.x + b.w <= x0 || s.z >= z0 + CW || s.z + b.d <= z0) continue;
    const lx0 = Math.max(0, s.x - x0), lx1 = Math.min(CW, s.x + b.w - x0), lz0 = Math.max(0, s.z - z0), lz1 = Math.min(CW, s.z + b.d - z0);
    for (let y = 0; y < b.h; y++) {
      const wy = s.y + y; if (wy < 1 || wy >= CH) continue;
      for (let lz = lz0; lz < lz1; lz++) for (let lx = lx0; lx < lx1; lx++) {
        const v = b.a[b.i(x0 + lx - s.x, y, z0 + lz - s.z)];
        if (v) out[idx(lx, wy, lz)] = v === AIR ? 0 : v;
      }
    }
  }  stampRails(seed, cx, cz, out);
}
// v7: the writes of the rail lines that fall in this column (railgen.js): blocks, carved air, and fills down to the ground
const SOFTB = new Uint8Array(4096); for (const n of ['water', 'leaves', 'pine_leaves', 'maple_leaves', 'mangrove_leaves', 'bamboo_leaves', 'snow_leaves', 'tallgrass', 'fern', 'flower_red', 'flower_yellow', 'flower_blue', 'drybush', 'bamboo', 'log', 'pine_log', 'mangrove_log', 'glowshroom', 'grass_slab', 'dirt_slab', 'sand_slab', 'snow_slab', 'gravel_slab', 'stone_slab', 'redrock_slab']) SOFTB[ID[n]] = 1;
function stampRails(seed, cx, cz, out) {
  const lines = railLines(seed), x0 = cx * CW, z0 = cz * CW, k = cx + ',' + cz;
  for (const L of lines) {
    const ops = L.writes.get(k); if (!ops) continue;
    for (const o of ops) {
      if (o[0] === 'bed') {   // [bed, x, railY, z, mine, bay, parapet]
        const [, x, y, z, mine, bay, par] = o, lx = x - x0, lz = z - z0; let gap = 0;
        for (let yy = y - 2; yy > 0 && gap < 5; yy--, gap++) { const v = out[idx(lx, yy, lz)]; if (v && !SOFTB[v]) break; }
        const via = gap > 3;
        out[idx(lx, y - 1, lz)] = via ? ID.stone_brick : mine ? ID.gravel : ID.cobble;
        const u = (bay - 6.5) / 5, n = !via || bay < 2 ? 999 : 1 + Math.round(4 * (1 - Math.sqrt(Math.max(0, 1 - u * u))));   // piers 2 m wide every 12 m, round arches between
        for (let yy = y - 2, k = 0; yy > 0 && k < n; yy--, k++) { const i = idx(lx, yy, lz), v = out[i]; if (v && !SOFTB[v]) break; out[i] = via ? ID.stone_brick : mine ? ID.gravel : ID.cobble; }
        if (via && par && !mine && !out[idx(lx, y, lz)]) out[idx(lx, y, lz)] = ID.stone_brick_slab;
        continue;
      }
      if (o[0] === 'fill') {
        const [, x, yTop, z, id, kind] = o, lx = x - x0, lz = z - z0;
        for (let y = yTop, n = 0; y > 0; y--, n++) {
          const i = idx(lx, y, lz), v = out[i];
          if (kind > 1 && n >= kind) break;
          if (v && !SOFTB[v]) break;
          out[i] = id;
        }
        continue;
      }
      const [x, y, z, id] = o; if (y < 1 || y >= CH) continue;
      out[idx(x - x0, y, z - z0)] = id === AIR ? 0 : id;
    }
  }
}


// ---- generators -----------------------------------------------------------------------------------------------
// Starter village "Làng Gió Đầu Nguồn" (v3, Addendum 15): a 144 × 144 plot with a crossroads and a plaza, the communal
// hall (đình) with a gallery to the north, a market street of shops, an inn, a smithy, houses of three sizes (most with
// two storeys), the wind tower, rice fields with water channels and a fenced edge. Every building is built from a floor
// plan and furnished (buildings.js). y = ground is the terrain surface.
function village(seed) {
  const W = 144, H = 52, b = new Build(W, H, W); b.ground = 4; const G = 4, C = W >> 1;
  const r = k => hash2(k, 7, seed + 950) / 4294967296;
  // roads (3 wide) and the plaza
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) {
    const dx = x - C, dz = z - C, d = Math.sqrt(dx * dx + dz * dz);
    if (d > C - 2) continue;
    if (Math.abs(dx) <= 1 || Math.abs(dz) <= 1 || (d > 10 && d < 12.5)) b.set(x, G, z, ID.path);
    else if (d < 10 && (x + z) % 2 === 0) b.set(x, G, z, ID.cobble);
    else if (d < 10) b.set(x, G, z, ID.stone_brick);
  }
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, x = C + Math.round(Math.cos(a) * 14), z = C + Math.round(Math.sin(a) * 14); b.box(x, G + 1, z, x, G + 2, z, ID.black_lacquer); b.set(x, G + 3, z, ID.lantern); }
  // well with a little tiled roof, benches around it
  b.shell(C - 2, G + 1, C - 2, C + 2, G + 1, C + 2, ID.stone_brick); b.box(C - 1, G - 3, C - 1, C + 1, G, C + 1, ID.water);
  for (const [px, pz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) b.box(C + px, G + 2, C + pz, C + px, G + 3, C + pz, ID.lacquer_post);
  roof(b, C - 1, G + 4, C - 1, C + 1, C + 1, 'roof_tile', 1);
  for (const [x, z, id] of [[C - 6, C, 'bench_z'], [C + 6, C, 'bench_z'], [C, C - 6, 'bench_x'], [C, C + 6, 'bench_x']]) b.set(x, G + 1, z, ID[id]);
  for (const [x, z] of [[C - 6, C - 4], [C + 6, C + 4], [C - 4, C + 6], [C + 4, C - 6]]) { b.set(x, G + 1, z, ID.pot); b.set(x, G + 2, z, ID.bonsai); }
  b.set(C + 7, G, C - 7, ID.stone_brick); b.set(C + 7, G + 1, C - 7, ID.da_dan_duong);   // the village's Đá Dẫn Đường

  const placed = [];
  // place a local building with its door (outside, on the ground) at world (dx, dz) facing `face`
  const place = (L, dx, dz, face) => {
    const k = FACING_K[face], [lx, , lz] = L.meta.door;
    const rx = k === 0 ? lx : k === 1 ? L.d - 1 - lz : k === 2 ? L.w - 1 - lx : lz, rz = k === 0 ? lz : k === 1 ? lx : k === 2 ? L.d - 1 - lz : L.w - 1 - lx;
    const x = dx - rx, z = dz - rz, w = k & 1 ? L.d : L.w, d = k & 1 ? L.w : L.d;
    const box = [x, z, x + w - 1, z + d - 1];
    for (const p of placed) if (box[0] <= p[2] && box[2] >= p[0] && box[1] <= p[3] && box[3] >= p[1]) throw new Error(`village: ${L.meta.kind} at ${dx},${dz} overlaps ${p[4]}`);
    if (box[0] < 1 || box[1] < 1 || box[2] > W - 2 || box[3] > W - 2) throw new Error(`village: ${L.meta.kind} at ${dx},${dz} leaves the plot`);
    placed.push([...box, L.meta.kind + '@' + dx + ',' + dz]);
    blit(b, L, x, G, z, k);   // local y 0 = the ground layer
    // a short path from the door to the road
    const [ox, , oz] = b.meta.buildings[b.meta.buildings.length - 1].door;
    for (let s = 0; s < 4; s++) { const px = ox + [0, 1, 0, -1][k === 0 ? 2 : k === 1 ? 3 : k === 2 ? 0 : 1] * 0, pz = oz; if (b.get(px, G, pz) === 0) b.set(px, G, pz, ID.path); }
    return L;
  };
  let n = 0;
  const B = (o, dx, dz, face, name) => { const L = makeBuilding({ seed: seed + 31 * ++n, ...o }); L.meta.name = name; return place(L, dx, dz, face); };
  const wallOf = k => (r(k) < 0.35 ? 'bamboo_wall' : 'planks'), tileOf = k => (r(k + 50) < 0.25 ? 'thatch' : 'roof_tile');
  // north side of the east–west road (doors face south)
  B({ w: 11, d: 10, floors: 2, kind: 'shop', wall: 'planks' }, C + 20, C - 3, 's', 'Tiệm Tạp Hoá');
  B({ w: 11, d: 10, floors: 2, kind: 'shop', wall: 'bamboo_wall', roofMat: 'thatch' }, C + 41, C - 3, 's', 'Tiệm Vải');
  B({ w: 9, d: 8, floors: 1, kind: 'house', wall: wallOf(1), roofMat: tileOf(1) }, C + 61, C - 3, 's', 'Nhà');
  B({ w: 13, d: 10, floors: 1, fh: 6, kind: 'workshop', wall: 'planks', stilt: 0 }, C - 21, C - 3, 's', 'Lò Rèn');
  B({ w: 11, d: 10, floors: 2, kind: 'house', wall: wallOf(2), roofMat: tileOf(2) }, C - 43, C - 3, 's', 'Nhà');
  B({ w: 9, d: 8, floors: 1, kind: 'house', wall: wallOf(3), roofMat: tileOf(3) }, C - 62, C - 3, 's', 'Nhà');
  // south side (doors face north)
  B({ w: 15, d: 12, floors: 2, kind: 'inn', wall: 'planks' }, C + 21, C + 3, 'n', 'Quán Trọ Gió');
  B({ w: 11, d: 10, floors: 2, kind: 'house', wall: wallOf(4), roofMat: tileOf(4) }, C + 44, C + 3, 'n', 'Nhà');
  B({ w: 13, d: 11, floors: 2, kind: 'bighouse', wall: 'planks' }, C - 21, C + 3, 'n', 'Nhà Trưởng Làng');
  B({ w: 11, d: 10, floors: 2, kind: 'house', wall: wallOf(5), roofMat: tileOf(5) }, C - 44, C + 3, 'n', 'Nhà');
  B({ w: 9, d: 8, floors: 1, kind: 'house', wall: wallOf(6), roofMat: tileOf(6) }, C - 63, C + 3, 'n', 'Nhà');
  // along the north–south road, south half
  B({ w: 11, d: 10, floors: 2, kind: 'house', wall: wallOf(7), roofMat: tileOf(7) }, C - 3, C + 35, 'e', 'Nhà');
  B({ w: 9, d: 8, floors: 1, kind: 'house', wall: wallOf(8), roofMat: tileOf(8) }, C - 3, C + 56, 'e', 'Nhà');
  B({ w: 9, d: 9, floors: 1, kind: 'house', wall: wallOf(9), roofMat: tileOf(9) }, C + 3, C + 33, 'w', 'Nhà');

  hall(b, C, G, C - 31, placed);
  windTower(b, C - 52, G, C - 44);
  fields(b, C + 22, G, C + 22, C + 66, C + 66, seed);
  // fence and gates around the edge
  for (let a = 0; a < 720; a++) {
    const t = a * Math.PI / 360, x = C + Math.round(Math.cos(t) * (C - 3)), z = C + Math.round(Math.sin(t) * (C - 3));
    if (Math.abs(x - C) <= 3 || Math.abs(z - C) <= 3) { if (Math.abs(x - C) === 3 || Math.abs(z - C) === 3) { b.box(x, G + 1, z, x, G + 3, z, ID.lacquer_red); b.set(x, G + 4, z, ID.lantern); } continue; }
    if (b.get(x, G + 1, z) !== 0) continue;
    b.set(x, G + 1, z, ID.fence_post); if (a % 24 === 0) { b.set(x, G + 2, z, ID.fence_post); b.set(x, G + 3, z, ID.lantern); }
  }
  // flower beds and small trees between buildings
  for (let k = 0; k < 90; k++) {
    const x = 4 + Math.floor(r(k * 3) * (W - 8)), z = 4 + Math.floor(r(k * 3 + 1) * (W - 8)), d = Math.hypot(x - C, z - C);
    if (d > C - 6 || d < 16 || Math.abs(x - C) < 4 || Math.abs(z - C) < 4) continue;
    let clear = true; for (let dz = -2; dz <= 2 && clear; dz++) for (let dx = -2; dx <= 2 && clear; dx++) for (let y = G; y < G + 7; y++) if (b.get(x + dx, y, z + dz) !== 0) { clear = false; break; }
    if (!clear) continue;
    if (k % 3) { for (let j = 0; j < 4; j++) b.set(x + (j & 1), G + 1, z + (j >> 1), [ID.flower_red, ID.flower_yellow, ID.flower_blue, ID.tallgrass][(k + j) & 3]); }
    else { b.box(x, G + 1, z, x, G + 4, z, ID.log); b.box(x - 1, G + 4, z - 1, x + 1, G + 6, z + 1, ID.maple_leaves); b.set(x, G + 7, z, ID.maple_leaves); b.set(x, G + 4, z, ID.log); }
  }
  return b;
}

// Đình: the communal hall. A stone platform, a tall hall (an intentional great room) with two rows of red columns,
// the altar on a dais at the back, rows of benches, the drum and the bell by the entrance, banners on the columns,
// and a gallery along the back and both sides, reached by a stair at each front corner. Double roof.
function hall(b, cx, G, zFront, placed) {
  const w = 27, d = 19, x0 = cx - (w >> 1), x1 = x0 + w - 1, z1 = zFront - 3, z0 = z1 - d + 1, Y = G + 2, fh = 11;
  for (const p of placed) if (x0 - 3 <= p[2] && x1 + 3 >= p[0] && z0 - 3 <= p[3] && z1 + 4 >= p[1]) throw new Error('hall overlaps ' + p[4]);
  b.box(x0 - 2, G, z0 - 2, x1 + 2, Y, z1 + 2, ID.stone_brick);                     // platform
  for (let x = cx - 3; x <= cx + 3; x++) { b.set(x, G + 1, z1 + 4, ID.stone_brick_stairs_n); b.set(x, G + 2, z1 + 3, ID.stone_brick_stairs_n); }
  b.box(cx - 3, G + 1, z1 + 3, cx + 3, G + 1, z1 + 3, ID.stone_brick);
  b.shell(x0, Y + 1, z0, x1, Y + fh, z1, ID.planks);
  b.box(x0 + 1, Y + 1, z0 + 1, x1 - 1, Y + fh, z1 - 1, AIR);
  for (let x = x0; x <= x1; x += 3) for (const z of [z0, z1]) b.box(x, Y + 1, z, x, Y + fh, z, ID.lacquer_red);
  for (let z = z0; z <= z1; z += 3) for (const x of [x0, x1]) b.box(x, Y + 1, z, x, Y + fh, z, ID.lacquer_red);
  for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) { b.set(x, Y + 1, z, ID.black_lacquer); b.set(x, Y + fh, z, ID.black_lacquer); }
  for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) { b.set(x, Y + 1, z, ID.black_lacquer); b.set(x, Y + fh, z, ID.black_lacquer); }
  // tall lattice windows
  for (let x = x0 + 2; x < x1; x += 3) for (let y = Y + 3; y <= Y + 8; y++) { if (Math.abs(x - cx) > 3) b.set(x, y, z1, AIR); b.set(x, y, z0, AIR); }
  for (let z = z0 + 2; z < z1; z += 3) for (let y = Y + 3; y <= Y + 4; y++) { b.set(x0, y, z, AIR); b.set(x1, y, z, AIR); }
  for (let x = cx - 2; x <= cx + 2; x++) for (let y = Y + 1; y <= Y + 4; y++) b.set(x, y, z1, AIR);   // great door, 5 wide
  // columns: two rows, full height, with banners
  const colX = [x0 + 5, x1 - 5];
  for (const x of colX) for (let z = z0 + 4; z <= z1 - 3; z += 4) { b.box(x, Y + 1, z, x, Y + fh - 1, z, ID.lacquer_red); b.set(x, Y + 1, z, ID.stone_brick); b.set(x + (x < cx ? 1 : -1), Y + 6, z, ID[x < cx ? 'banner_z' : 'banner_z']); }
  // gallery (mezzanine) at Y+6 along the back and both sides, 3 deep, railing on its inner edge
  const gy = Y + 6;
  for (let x = x0 + 1; x <= x1 - 1; x++) for (let z = z0 + 1; z <= z1 - 1; z++) {
    const side = x <= x0 + 3 || x >= x1 - 3, back = z <= z0 + 3;
    if (!(side || back)) continue;
    if (z >= z1 - 4 && side) continue;   // stairwells at the front corners
    b.set(x, gy, z, ID.planks);
    const inner = (side && (x === x0 + 3 || x === x1 - 3) && z > z0 + 3) || (back && z === z0 + 3 && x > x0 + 3 && x < x1 - 3);
    if (inner) b.set(x, gy + 1, z, ID.fence_post);
  }
  // stairs up to the gallery: from the front, climbing toward the back along each side wall
  for (const sx of [x0 + 1, x1 - 1]) for (let i = 0; i < 6; i++) { b.set(sx, Y + 1 + i, z1 - 2 - i, ID.planks_stairs_n); b.set(sx + (sx < cx ? 1 : -1), Y + 1 + i, z1 - 2 - i, ID.planks_stairs_n); for (let k = 1; k <= 3; k++) { b.set(sx, Y + 1 + i + k, z1 - 2 - i, AIR); b.set(sx + (sx < cx ? 1 : -1), Y + 1 + i + k, z1 - 2 - i, AIR); } }
  // dais and altar at the back
  b.box(cx - 4, Y + 1, z0 + 4, cx + 4, Y + 1, z0 + 6, ID.black_lacquer_slab);
  b.box(cx - 2, Y + 1, z0 + 1, cx + 2, Y + 1, z0 + 3, ID.black_lacquer);
  for (let x = cx - 2; x <= cx + 2; x++) b.set(x, Y + 2, z0 + 1, ID.altar);
  b.set(cx, Y + 3, z0 + 1, ID.bell); b.set(cx - 2, Y + 3, z0 + 1, ID.floor_lamp); b.set(cx + 2, Y + 3, z0 + 1, ID.floor_lamp);
  for (const x of [cx - 4, cx + 4]) { b.set(x, Y + 2, z0 + 4, ID.drum); b.set(x, Y + 2, z0 + 6, ID.floor_lamp); }
  for (let x = cx - 1; x <= cx + 1; x++) b.set(x, Y + 2, z0 + 5, ID.cushion);
  // benches in rows facing the altar, an aisle down the middle, a red carpet
  for (let z = z0 + 8; z <= z1 - 4; z += 2) for (let x = x0 + 6; x <= x1 - 6; x++) if (Math.abs(x - cx) > 1) b.set(x, Y + 1, z, ID.bench_x);
  for (let z = z0 + 7; z <= z1 - 1; z++) for (let x = cx - 1; x <= cx + 1; x++) if (b.empty(x, Y + 1, z)) b.set(x, Y + 1, z, ID.rug_red);
  // drum and bell by the door, lamps along the walls, things on the gallery
  b.set(cx - 4, Y + 1, z1 - 2, ID.drum); b.set(cx + 4, Y + 1, z1 - 2, ID.bell); b.box(cx + 4, Y + 2, z1 - 2, cx + 4, Y + 2, z1 - 2, 0);
  for (let z = z0 + 6; z <= z1 - 6; z += 4) for (const x of [x0 + 3, x1 - 3]) if (b.empty(x, Y + 1, z)) b.set(x, Y + 1, z, ID.floor_lamp);
  for (let x = x0 + 2; x <= x1 - 2; x += 2) { if (b.empty(x, gy + 1, z0 + 1)) b.set(x, gy + 1, z0 + 1, ID[x % 4 ? 'bookshelf' : 'banner_x']); if (x % 6 === 0 && b.empty(x, gy + 1, z0 + 2)) b.set(x, gy + 1, z0 + 2, ID.cushion); }
  for (let z = z0 + 5; z <= z1 - 6; z += 2) for (const x of [x0 + 1, x1 - 1]) if (b.empty(x, gy + 1, z)) b.set(x, gy + 1, z, ID[(z >> 1) % 3 === 0 ? 'chest' : (z >> 1) % 3 === 1 ? 'goods_shelf' : 'floor_lamp']);
  for (let x = cx - 6; x <= cx + 6; x += 3) b.set(x, Y + fh - 1, (z0 + z1) >> 1, ID.lantern);
  // double roof: a lower skirt and the main roof
  b.box(x0 - 1, Y + fh + 1, z0 - 1, x1 + 1, Y + fh + 1, z1 + 1, ID.black_lacquer);
  roof(b, x0, Y + fh + 2, z0, x1, z1, 'roof_tile', 3);
  b.meta.buildings.push({ kind: 'hall', name: 'Đình Làng', door: [cx, G + 1, z1 + 5], box: [x0 - 2, G, z0 - 2, x1 + 2, Y + fh + 16, z1 + 5], halls: [[x0 + 1, Y + 1, z0 + 1, x1 - 1, Y + fh, z1 - 1]] });
}

function windTower(b, x, G, z) {
  b.box(x - 1, G, z - 1, x + 5, G, z + 5, ID.stone_brick);
  b.shell(x, G + 1, z, x + 4, G + 16, z + 4, ID.stone_brick);
  for (let y = G + 4; y < G + 16; y += 4) b.box(x, y, z, x + 4, y, z + 4, ID.planks);
  b.box(x + 2, G + 1, z, x + 2, G + 2, z, 0);
  b.box(x - 1, G + 17, z - 1, x + 5, G + 17, z + 5, ID.planks);
  b.shell(x - 1, G + 18, z - 1, x + 5, G + 18, z + 5, ID.bamboo_wall);
  roof(b, x, G + 20, z, x + 4, z + 4, 'jade_tile', 1);
  const hx = x + 5, hy = G + 13, hz = z + 2; b.set(hx, hy, hz, ID.log);
  for (let k = 1; k <= 9; k++) { b.set(hx + 1, hy + k, hz, ID.planks); b.set(hx + 1, hy - k, hz, k < 12 ? ID.planks : 0); b.set(hx + 1, hy, hz + k, ID.planks); b.set(hx + 1, hy, hz - k, ID.planks); }
  for (let k = 3; k <= 9; k++) { b.set(hx + 1, hy + k, hz + 1, ID.bamboo_wall); b.set(hx + 1, hy - k, hz - 1, ID.bamboo_wall); b.set(hx + 1, hy - 1, hz + k, ID.bamboo_wall); b.set(hx + 1, hy + 1, hz - k, ID.bamboo_wall); }
  b.set(x + 2, G + 19, z + 5, ID.lantern);
}

// rice paddies: farmland rows at every growth stage, water channels every fifth row, bunds of path, a scarecrow
function fields(b, x0, G, z0, x1, z1, seed) {
  const C = b.w >> 1;
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    if (Math.hypot(x - C, z - C) > C - 6) continue;
    const row = z - z0, col = x - x0;
    if (col % 12 === 0 || row % 12 === 0) { b.set(x, G, z, ID.path); continue; }
    if (row % 5 === 0) { b.set(x, G, z, ID.water); continue; }
    b.set(x, G, z, ID.farmland);
    const plot = ((x - x0) / 12 | 0) + ((z - z0) / 12 | 0) * 3, stage = (plot + (hash2(plot, 3, seed + 977) & 1)) % 4;
    b.set(x, G + 1, z, ID['rice_' + stage]);
  }
  const sx = x0 + 18, sz = z0 + 18;
  if (b.get(sx, G, sz) === ID.farmland) { b.box(sx, G + 1, sz, sx, G + 2, sz, ID.fence_post); b.set(sx, G + 3, sz, ID.thatch); b.set(sx - 1, G + 2, sz, ID.thatch); b.set(sx + 1, G + 2, sz, ID.thatch); }
}

// Broken Clock Tower (v3, Addendum 15): the same five-tier silhouette, now a building you can climb. A clock shaft
// (3 × 3 brass core) runs up the middle; a square spiral stair winds around it (three steps per side, a landing at
// each corner) from the ground hall to the clock chamber. A floor every six blocks, each a room with a purpose:
// guard hall, armoury, barracks, storerooms, library, archive, shrine, clockmaker's workshop. The clock chamber holds
// the giant gears; a gallery above it opens onto the shattered east face, with a Đá Dẫn Đường and a chest at the top.
function clockTower(seed) {
  const W = 56, H = 124, b = new Build(W, H, W); b.ground = 3; const G = 3, C = W >> 1;
  const rh = (x, y, z) => hash2(x * 131 + z, y, seed + 970) % 1000, rnd = k => hash2(k, 11, seed + 973) / 4294967296;
  for (let t = 0; t < 3; t++) { const r = 19 - t * 3; for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) if (Math.abs(x) + Math.abs(z) <= r * 1.45) b.box(C + x, G - 2 + t * 2, C + z, C + x, G - 1 + t * 2, C + z, t === 2 ? ID.ancient_brick : ID.stone_brick); }
  for (const [dx, dz, d] of [[0, -1, 's'], [0, 1, 'n'], [-1, 0, 'e'], [1, 0, 'w']]) for (let k = 0; k < 8; k++) for (let w = -2; w <= 2; w++) {
    const x = C + dx * (16 + k) + (dz ? w : 0), z = C + dz * (16 + k) + (dx ? w : 0), y = G + 4 - Math.ceil(k * 0.75);
    if (y >= G - 2) b.set(x, y, z, ID['stone_brick_stairs_' + d]);
  }
  const tiers = [[10, 18], [8, 18], [7, 12], [6, 12]];   // [half width, height]; storeys every 6
  const y0 = G + 5, FS = 6;
  const eave = (y, sh, inner) => {   // flared skirt outside the next tier's wall
    for (let k = 0; k < 3; k++) {
      const r = sh + 4 - k, yy = y + k;
      for (let i = -r + 1; i < r; i++) { b.set(C + i, yy, C - r, ID.jade_tile_stairs_s); b.set(C + i, yy, C + r, ID.jade_tile_stairs_n); b.set(C - r, yy, C + i, ID.jade_tile_stairs_e); b.set(C + r, yy, C + i, ID.jade_tile_stairs_w); }
      for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { b.set(C + sx * r, yy, C + sz * r, ID.jade_tile); if (k === 0) { b.set(C + sx * (r + 1), yy + 1, C + sz * (r + 1), ID.jade_tile_slab); b.set(C + sx * r, yy + 1, C + sz * r, ID.gold_trim); b.set(C + sx * r, yy - 1, C + sz * r, ID.lantern); } }
      for (let z = -r + 1; z <= r - 1; z++) for (let x = -r + 1; x <= r - 1; x++) if (Math.max(Math.abs(x), Math.abs(z)) > inner) b.set(C + x, yy, C + z, ID.black_lacquer);
    }
    b.shell(C - sh - 1, y - 1, C - sh - 1, C + sh + 1, y - 1, C + sh + 1, ID.gold_trim);
  };
  // walls: each y belongs to a tier (eave levels take the next tier's wall)
  let y = y0; const wallAt = [];
  tiers.forEach(([sh, th], ti) => { for (let k = 0; k < th; k++) wallAt[y + k] = [sh, ti, y]; y += th; if (ti < tiers.length - 1) { for (let k = 0; k < 3; k++) wallAt[y + k] = [tiers[ti + 1][0], ti + 1, y]; eave(y, sh, tiers[ti + 1][0]); y += 3; } });
  const cy = y + 3; eave(y, tiers[3][0], 6); for (let k = 0; k < 3; k++) wallAt[y + k] = [6, 4, y];
  for (let yy = y0; yy < cy; yy++) {
    const [sh, ti, base] = wallAt[yy], ly = yy - base;
    for (let z = -sh; z <= sh; z++) for (let x = -sh; x <= sh; x++) {
      const ax = Math.abs(x), az = Math.abs(z);
      if (ax < sh - 1 && az < sh - 1) { b.set(C + x, yy, C + z, AIR); continue; }
      if (ax < sh && az < sh) { b.set(C + x, yy, C + z, ID.ancient_brick); continue; }
      const along = ax === sh ? z : x, corner = ax === sh && az === sh;
      let id = ID.ancient_brick;
      if (corner || Math.abs(Math.abs(along) - sh) <= 1) id = ID.lacquer_red;
      else if (Math.abs(along) % 4 === 0) id = ID.black_lacquer;
      else if (Math.abs(along) % 4 === 2 && (yy - y0) % FS >= 2 && (yy - y0) % FS <= 4) id = (yy - y0) % FS === 3 ? ID.lantern : AIR;   // windows: lit slit between open panes
      if (ly === 0 && base === y0) id = ID.stone_brick;
      if (ti >= 1 && rh(x, yy, z) < 18 && id === ID.ancient_brick) id = ID.mossy;
      if (id === AIR && Math.abs(along) % 4 === 2) { b.set(C + x, yy, C + z, AIR); if (ax === sh) b.set(C + x - Math.sign(x), yy, C + z, AIR); else b.set(C + x, yy, C + z - Math.sign(z), AIR); continue; }
      b.set(C + x, yy, C + z, id);
    }
  }
  // ground door on the south face, 3 wide, 4 high
  for (let x = -1; x <= 1; x++) for (let yy = y0 + 1; yy <= y0 + 4; yy++) { b.set(C + x, yy, C + 10, AIR); b.set(C + x, yy, C + 9, AIR); }
  b.box(C - 2, y0 + 5, C + 10, C + 2, y0 + 5, C + 10, ID.gold_trim);
  for (let x = -1; x <= 1; x++) { b.set(C + x, y0 - 1, C + 12, ID.ancient_brick_stairs_n); b.set(C + x, y0, C + 11, ID.ancient_brick_stairs_n); for (let k = 0; k < 4; k++) { b.set(C + x, y0 + k, C + 12, AIR); b.set(C + x, y0 + 1 + k, C + 11, AIR); } }
  // brass clock shaft up the middle
  b.box(C - 1, y0, C - 1, C + 1, cy + 6, C + 1, ID.iron_block);
  for (let yy = y0 + 3; yy < cy; yy += 6) b.box(C - 1, yy, C - 1, C + 1, yy, C + 1, ID.iron_block);
  // floors every 6 blocks with a square well (5 × 5) around the shaft for the stair
  const floors = []; for (let fy = y0; fy <= cy; fy += FS) floors.push(fy);
  for (const fy of floors) { const sh = (wallAt[fy] || [7])[0] - 2; for (let z = -sh; z <= sh; z++) for (let x = -sh; x <= sh; x++) if (Math.max(Math.abs(x), Math.abs(z)) > 2 || fy === y0) if (Math.max(Math.abs(x), Math.abs(z)) > 1) b.set(C + x, fy, C + z, fy === y0 ? ID.stone_brick : ID.planks); }
  // clock chamber shell (furnished further down)
  const sh = 7, ch = 14;
  b.shell(C - sh, cy, C - sh, C + sh, cy + ch, C + sh, ID.black_lacquer);
  b.box(C - sh + 1, cy + 1, C - sh + 1, C + sh - 1, cy + ch - 1, C + sh - 1, AIR);
  b.box(C - sh, cy, C - sh, C + sh, cy, C + sh, ID.planks); b.box(C - 1, cy, C - 1, C + 1, cy + 6, C + 1, ID.iron_block);
  b.box(C - sh, cy + ch, C - sh, C + sh, cy + ch, C + sh, ID.gold_trim);
  for (let z = -2; z <= 2; z++) for (let x = -2; x <= 2; x++) if (Math.max(Math.abs(x), Math.abs(z)) === 2) { const v = b.get(C + x, cy, C + z); if (v === ID.planks) b.set(C + x, cy, C + z, AIR); }
  const gy = cy + 6;   // the gallery floor: a landing of the spiral meets it
  // spiral: ring cells at Chebyshev radius 2 around the shaft, walked counter-clockwise starting at the south-west
  // corner; three stairs per side then a corner landing, so a landing sits level with every floor (6 = 2 sides)
  const ring = []; for (let i = -1; i <= 1; i++) ring.push([i, 2, 'e']); ring.push([2, 2, 'c']); for (let i = 1; i >= -1; i--) ring.push([2, i, 'n']); ring.push([2, -2, 'c']);
  for (let i = 1; i >= -1; i--) ring.push([i, -2, 'w']); ring.push([-2, -2, 'c']); for (let i = -1; i <= 1; i++) ring.push([-2, i, 's']); ring.push([-2, 2, 'c']);
  let top = y0 + 1;   // the feet level reached so far (top surface of the last step)
  for (let step = 0; top < gy + 1; step++) {
    const [rx, rz, d] = ring[step % ring.length];
    if (d === 'c') { b.set(C + rx, top - 1, C + rz, ID.planks); }   // landing level with the last stair's top
    else { b.set(C + rx, top, C + rz, ID['planks_stairs_' + d]); top++; }
    for (let k = 0; k < 4; k++) { const yy = (d === 'c' ? top : top) + k; if (yy <= gy + 3 && b.get(C + rx, yy, C + rz) !== ID.iron_block) b.set(C + rx, yy, C + rz, AIR); }
  }
  // the first ring cell starts at floor level: make sure a stair stands right beside the ground landing
  // rooms
  const roles = ['guard', 'store', 'guard', 'library', 'archive', 'shrine', 'store', 'library', 'shrine', 'archive', 'guard', 'workshop'];
  floors.slice(0, -1).forEach((fy, i) => {
    const sh = (wallAt[fy + 1] || [7])[0] - 2, keep = new Set();
    for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) keep.add((C + x) + ',' + (C + z));   // around the stairwell
    for (let x = -1; x <= 1; x++) for (let z = sh - 1; z <= sh; z++) keep.add((C + x) + ',' + (C + z));   // in front of the ground door
    furnish(b, { x0: C - sh, z0: C - sh, x1: C + sh, z1: C + sh }, roles[i % roles.length], fy + 1, FS - 1, keep, k => rnd(k + i * 101));
    // big floors: a ring of furniture islands halfway out, with gaps to walk through
    if (sh >= 7) {
      const isle = { guard: ['table', 'bench_x', 'tool_wall'], store: ['crate', 'barrel', 'pot'], library: ['bookshelf', 'bookshelf', 'floor_lamp'], archive: ['bookshelf', 'chest', 'crate'], shrine: ['cushion', 'floor_lamp', 'drum'], workshop: ['anvil', 'crafting_table', 'barrel'] }[roles[i % roles.length]] || ['crate'];
      for (let z = -5; z <= 5; z++) for (let x = -5; x <= 5; x++) if (Math.max(Math.abs(x), Math.abs(z)) === 5 && ((x + z + 30) % 3) === 0 && b.empty(C + x, fy + 1, C + z)) b.set(C + x, fy + 1, C + z, ID[isle[(x * 7 + z * 3 + 99) % isle.length]]);
    }
  });
  // clock chamber: gear room, a gallery floor, the clock rings outside, the shattered east face open to the sky
  // giant gears on the north and west inner walls, shafts across the room
  // giant gears (review M2): thin brass plates with teeth, iron spokes and hub, on iron shafts that run into the walls
  const gearDisc = (px, py, pz, rr, axis) => {
    const A = axis === 'z' ? 'z' : 'x';
    for (let v = -rr - 1; v <= rr + 1; v++) for (let u = -rr - 1; u <= rr + 1; u++) {
      const dd = Math.hypot(u, v), ang = Math.atan2(v, u), tooth = dd > rr - 0.2 && dd < rr + 1.1 && (Math.round(ang * (rr * 1.5) / Math.PI) & 1) === 0;
      let id = 0;
      if (dd < 0.8) id = ID.iron_block;
      else if (dd <= rr - 0.2 && dd > rr - 1.4) id = ID['gear_plate_' + A];
      else if (tooth) id = ID['gear_tooth_' + A];
      else if (dd < rr - 1.4 && (Math.abs(u) < 0.6 || Math.abs(v) < 0.6 || Math.abs(Math.abs(u) - Math.abs(v)) < 0.6)) id = ID['spoke_' + A];
      if (!id) continue;
      if (axis === 'z') b.set(px + u, py + v, pz, id); else b.set(px, py + v, pz + u, id);
    }
  };
  for (let z = -sh + 1; z <= sh - 1; z++) for (let x = -sh + 1; x <= sh - 1; x++) for (let yy = cy + 1; yy <= cy + 6; yy++) if (Math.max(Math.abs(x), Math.abs(z)) === sh - 1 && (yy < cy + 6 || !(x > -3 && z > -3))) b.set(C + x, yy, C + z, ID.ancient_brick);   // plain brick lining behind the gears
  // the gears themselves are 3D models drawn by the client (client/props.js) from these entries: they turn
  b.meta.props = [
    { kind: 'gear', pos: [C - 1.5, cy + 6.5, C - sh + 2.5], r: 4.2, teeth: 28, axis: 'z', speed: 0.12, depth: 0.5 },
    { kind: 'gear', pos: [C + 4.5, cy + 3.5, C - sh + 2.5], r: 2.1, teeth: 14, axis: 'z', speed: -0.24, depth: 0.5 },
    { kind: 'gear', pos: [C - sh + 2.5, cy + 6.5, C + 2.5], r: 4.2, teeth: 28, axis: 'x', speed: -0.12, depth: 0.5 },
    { kind: 'gear', pos: [C - sh + 2.5, cy + 2.4, C - 2.0], r: 1.6, teeth: 12, axis: 'x', speed: 0.31, depth: 0.4 },
    { kind: 'gear', pos: [C + 0.5, cy + 9.6, C + 0.5], r: 2.6, teeth: 18, axis: 'y', speed: 0.08, depth: 0.4 },
  ];
  for (let z = C - sh + 1; z < C - sh + 2; z++) { b.set(C - 2, cy + 6, z, ID.shaft_z); b.set(C + 4, cy + 3, z, ID.shaft_z); }
  for (let x = C - sh + 1; x < C - sh + 2; x++) b.set(x, cy + 6, C + 2, ID.shaft_x);
  for (let x = C - sh + 3; x <= C - 3; x++) b.set(x, cy + 2, C - sh + 3, ID.shaft_x);   // a drive shaft along the floor to the core
  // the gallery floor around the shaft top, reached by the spiral (which ends there)
  for (let z = -sh + 1; z <= sh - 1; z++) for (let x = -sh + 1; x <= sh - 1; x++) if (Math.max(Math.abs(x), Math.abs(z)) > 2 && b.empty(C + x, gy, C + z) && !(x < -2 && z < 3) && !(z < -3)) b.set(C + x, gy, C + z, ID.planks);   // open over the gears
  b.box(C - 1, gy, C - 1, C + 1, gy, C + 1, ID.iron_block);
  furnish(b, { x0: C - sh + 1, z0: C - sh + 1, x1: C + sh - 1, z1: C + sh - 1 }, 'workshop', cy + 1, 6, new Set([...Array(49).keys()].map(i => (C - 3 + i % 7) + ',' + (C - 3 + ((i / 7) | 0)))), k => rnd(k + 9999));
  // top: Đá Dẫn Đường, a chest, lamps, cushions by the broken east face
  b.set(C + 4, gy + 1, C, ID.da_dan_duong); b.set(C + 4, gy + 1, C + 3, ID.chest); b.set(C + 4, gy + 1, C - 3, ID.floor_lamp); b.set(C + 2, gy + 1, C + 4, ID.cushion); b.set(C + 2, gy + 1, C - 4, ID.bookshelf);
  for (let z = -sh + 1; z <= sh - 1; z++) for (let yy = gy + 1; yy <= gy + 5; yy++) if (Math.abs(z) < 5 && yy < gy + 3 + (5 - Math.abs(z))) b.set(C + sh, yy, C + z, AIR);   // the shattered wall
  for (let z = -4; z <= 4; z++) b.set(C + sh - 1, gy + 1, C + z, b.get(C + sh - 1, gy + 1, C + z) === ID.da_dan_duong ? ID.da_dan_duong : ID.fence_post);
  for (let z = -1; z <= 1; z++) b.set(C + sh - 1, gy + 1, C + z, AIR);
  b.set(C + sh, gy, C, ID.planks); b.box(C + sh, gy, C - 2, C + sh + 2, gy, C + 2, ID.planks);   // a small deck out over the broken face
  for (let z = -2; z <= 2; z++) b.set(C + sh + 2, gy + 1, C + z, ID.fence_post);
  b.set(C, gy + 4, C, ID.lantern);
  // the gallery: an observer's nook along the walls (shelves, lamps, cushions) where the floor is
  { const cyc = ['bookshelf', 'floor_lamp', 'cushion', 'crate', 'goods_shelf', 'cushion']; let k = 0;
    for (let z = -sh + 1; z <= sh - 1; z++) for (let x = -sh + 1; x <= sh - 1; x++) {
      const r = Math.max(Math.abs(x), Math.abs(z)); if (r !== sh - 1 && !(r === 4 && (x + z) % 3 === 0)) continue;
      if (x === sh - 1 && Math.abs(z) < 5) continue;
      if (b.get(C + x, gy, C + z) !== ID.planks || !b.empty(C + x, gy + 1, C + z) || ((x + z) & 1)) continue;
      b.set(C + x, gy + 1, C + z, ID[cyc[k++ % cyc.length]]);
    } }
  b.meta.buildings.push({ kind: 'tower', name: 'Tháp Đồng Hồ Gãy', door: [C, y0 - 1, C + 13], box: [C - 12, y0, C - 12, C + 12, cy + ch, C + 12], halls: [[C - sh + 1, cy + 1, C - sh + 1, C + sh - 1, cy + 6, C + sh - 1]] });
  // clock rings on three faces (the east one shattered)
  for (const face of [0, 1, 2, 3]) for (let a = 0; a < 720; a++) {
    const t = a * Math.PI / 360, rr = 6, u = Math.round(Math.cos(t) * rr), v = Math.round(Math.sin(t) * rr);
    if (face === 1 && Math.cos(t) > 0.1 && Math.sin(t) > -0.3) continue;
    const yy = cy + 7 + v;
    if (face === 0) b.set(C + u, yy, C - sh - 1, ID.gold_trim); else if (face === 1) { if (Math.abs(u) >= 5 || v < -2) b.set(C + sh + 1, yy, C + u, ID.gold_trim); }
    else if (face === 2) b.set(C + u, yy, C + sh + 1, ID.gold_trim); else b.set(C - sh - 1, yy, C + u, ID.gold_trim);
  }
  for (const [fx, fz] of [[0, -1], [0, 1], [-1, 0]]) { const px = C + fx * (sh + 1), pz = C + fz * (sh + 1); b.set(px, cy + 7, pz, ID.lantern); for (let k = 1; k <= 4; k++) if (fx === 0) b.set(C + k, cy + 7 + Math.round(k * 0.6), pz, ID.gold_trim); else b.set(px, cy + 7 - k, C, ID.gold_trim); }
  // spire: stepped jade cone, snapped at the top
  let r = 6; y = cy + ch + 1; eave(y, sh, -1); y += 3;
  for (; y < H - 6 && r >= 0; y++) {
    if ((y - cy - ch) % 4 === 0) r--;
    for (let z = -r; z <= r; z++) for (let x = -r; x <= r; x++) {
      if (Math.abs(x) !== r && Math.abs(z) !== r && r > 1) continue;
      if (y > H - 20 && rh(x, y, z) < 300 + (y - H + 20) * 70) continue;
      b.set(C + x, y, C + z, y % 6 === 0 ? ID.gold_trim : ID.jade_tile);
    }
  }
  const shard = (ox, oy, oz, s, mat) => { for (let k = 0; k < s * 3; k++) { const yy = oy + k; const rr = Math.max(0, s - Math.floor(k / 3)); b.box(C + ox - rr + Math.floor(k / 4), yy, C + oz - rr, C + ox + rr + Math.floor(k / 4), yy, C + oz + rr, mat); } };
  shard(11, H - 26, -6, 2, ID.jade_tile); shard(-13, H - 18, 8, 1, ID.jade_tile); shard(7, H - 12, 10, 1, ID.ancient_brick);
  b.set(C + 12, H - 27, C - 6, ID.lantern); b.box(C - 14, H - 19, C + 7, C - 13, H - 19, C + 8, ID.gold_trim);
  for (let k = 0; k < 260; k++) { const a = (hash2(k, 1, seed + 971) % 628) / 100, d = 14 + hash2(k, 2, seed + 971) % 12; const x = C + Math.round(Math.cos(a) * d), z = C + Math.round(Math.sin(a) * d); let yy = G + 5; while (yy > 0 && b.get(x, yy - 1, z) === 0) yy--; if (b.get(x, yy - 1, z) || yy <= G) b.set(x, Math.max(yy, G + 1), z, k % 3 ? ID.mossy : ID.ancient_brick); }
  return b;
}
