// Pick the terrain generator a world was made with (TDD §7, D-10). New code changes only the latest version;
// older versions are frozen copies so old worlds keep generating exactly what they generated before.
// v2: gen_v2 (M1). v3: gen_v3 (M2–M4). v4: gen_v4 (M5: Xích Thạch towns, seeded clock tower).
// v5: gen_v5 (render audit #10: meandering river with sloped banks, half blocks on gentle slopes, broken mountain faces).
// v6: gen_v6 (rivers with large meanders, wide and narrow reaches, sand only on inner bends).
// v7: gen_v7 (M6: the NPC rail line with stations and a viaduct, Ga Cũ, Thành Đá Vỡ, Cầu Dẫn Nước).
// v8: src/shared/worldgen.js + structures.js (M7: Đảo Trời with the storm arena, Thành Chìm, Xác Khí Cầu, Đá Dịch Chuyển;
//     Ga Cũ and Thành Đá Vỡ rebuilt grand).
import * as w8 from './worldgen.js?v=20261214b';
import * as s8 from './structures.js?v=20261214b';
import * as w7 from './gen_v7/worldgen.js?v=20261214b';
import * as s7 from './gen_v7/structures.js?v=20261214b';
import * as w6 from './gen_v6/worldgen.js?v=20261214b';
import * as s6 from './gen_v6/structures.js?v=20261214b';
import * as w5 from './gen_v5/worldgen.js?v=20261214b';
import * as s5 from './gen_v5/structures.js?v=20261214b';
import * as w4 from './gen_v4/worldgen.js?v=20261214b';
import * as s4 from './gen_v4/structures.js?v=20261214b';
import * as w3 from './gen_v3/worldgen.js?v=20261214b';
import * as s3 from './gen_v3/structures.js?v=20261214b';
import * as w2 from './gen_v2/worldgen.js?v=20261214b';
import * as s2 from './gen_v2/structures.js?v=20261214b';

const V2 = { ver: 2, generateColumn: (seed, cx, cz, out) => w2.generateColumn(seed, cx, cz, out, 2), sampleColumn: w2.sampleColumn, sites: s2.sites, zones: s2.zones };
const V3 = { ver: 3, generateColumn: (seed, cx, cz, out) => w3.generateColumn(seed, cx, cz, out, 3), sampleColumn: w3.sampleColumn, sites: s3.sites, zones: s3.zones };
const V4 = { ver: 4, generateColumn: (seed, cx, cz, out) => w4.generateColumn(seed, cx, cz, out, 4), sampleColumn: w4.sampleColumn, sites: s4.sites, zones: s4.zones };
const V6 = { ver: 6, generateColumn: (seed, cx, cz, out) => w6.generateColumn(seed, cx, cz, out), sampleColumn: w6.sampleColumn, sites: s6.sites, zones: s6.zones, spawnSites: s6.spawnSites, safeAt: s6.safeAt, cityPlan: s6.cityPlanOf };
const V7 = { ver: 7, generateColumn: (seed, cx, cz, out) => w7.generateColumn(seed, cx, cz, out), sampleColumn: w7.sampleColumn, sites: s7.sites, zones: s7.zones, spawnSites: s7.spawnSites, safeAt: s7.safeAt, cityPlan: s7.cityPlanOf, railLines: s7.railLines, railProtected: s7.railProtected };
const V8 = { ver: 8, generateColumn: (seed, cx, cz, out) => w8.generateColumn(seed, cx, cz, out), sampleColumn: w8.sampleColumn, sites: s8.sites, zones: s8.zones, spawnSites: s8.spawnSites, safeAt: s8.safeAt, cityPlan: s8.cityPlanOf, railLines: s8.railLines, railProtected: s8.railProtected, skyIslands: s8.skyIslands, airLines: s8.airLines };
const V5 = { ver: 5, generateColumn: (seed, cx, cz, out) => w5.generateColumn(seed, cx, cz, out), sampleColumn: w5.sampleColumn, sites: s5.sites, zones: s5.zones };
export function genFor(ver) { const v = ver || 2; return v <= 2 ? V2 : v === 3 ? V3 : v === 4 ? V4 : v === 5 ? V5 : v === 6 ? V6 : v === 7 ? V7 : V8; }
export const GEN_LATEST = 8;
