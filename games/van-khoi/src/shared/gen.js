// Pick the terrain generator a world was made with (TDD §7, D-10). New code changes only the latest version;
// older versions are frozen copies so old worlds keep generating exactly what they generated before.
import * as w3 from './worldgen.js?v=20261212e';
import * as s3 from './structures.js?v=20261212e';
import * as w2 from './gen_v2/worldgen.js?v=20261212e';
import * as s2 from './gen_v2/structures.js?v=20261212e';

const V2 = { ver: 2, generateColumn: (seed, cx, cz, out) => w2.generateColumn(seed, cx, cz, out, 2), sampleColumn: w2.sampleColumn, sites: s2.sites, zones: s2.zones };
const V3 = { ver: 3, generateColumn: (seed, cx, cz, out) => w3.generateColumn(seed, cx, cz, out, 3), sampleColumn: w3.sampleColumn, sites: s3.sites, zones: s3.zones };
export function genFor(ver) { return (ver || 2) <= 2 ? V2 : V3; }
export const GEN_LATEST = 3;
