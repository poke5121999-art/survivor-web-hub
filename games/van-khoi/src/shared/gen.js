// Pick the terrain generator a world was made with (TDD §7, D-10). New code changes only the latest version;
// older versions are frozen copies so old worlds keep generating exactly what they generated before.
// v2: gen_v2 (M1). v3: gen_v3 (M2–M4). v4 (M5): src/shared/worldgen.js + structures.js (Xích Thạch towns, seeded clock tower).
import * as w4 from './worldgen.js?v=20261212h';
import * as s4 from './structures.js?v=20261212h';
import * as w3 from './gen_v3/worldgen.js?v=20261212h';
import * as s3 from './gen_v3/structures.js?v=20261212h';
import * as w2 from './gen_v2/worldgen.js?v=20261212h';
import * as s2 from './gen_v2/structures.js?v=20261212h';

const V2 = { ver: 2, generateColumn: (seed, cx, cz, out) => w2.generateColumn(seed, cx, cz, out, 2), sampleColumn: w2.sampleColumn, sites: s2.sites, zones: s2.zones };
const V3 = { ver: 3, generateColumn: (seed, cx, cz, out) => w3.generateColumn(seed, cx, cz, out, 3), sampleColumn: w3.sampleColumn, sites: s3.sites, zones: s3.zones };
const V4 = { ver: 4, generateColumn: (seed, cx, cz, out) => w4.generateColumn(seed, cx, cz, out, 4), sampleColumn: w4.sampleColumn, sites: s4.sites, zones: s4.zones };
export function genFor(ver) { const v = ver || 2; return v <= 2 ? V2 : v === 3 ? V3 : V4; }
export const GEN_LATEST = 4;
