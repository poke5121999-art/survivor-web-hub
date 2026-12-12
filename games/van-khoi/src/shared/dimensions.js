// Registry of dimensions and planets (Addendum 6). A world is a set of these from day one: every chunk key, position,
// save record, teleport stone, map page, waypoint and respawn point carries a dimension id. Only the overworld is
// built in M1; the others are declared so ids and save formats never change when they arrive.
import { genFor } from './gen.js?v=20261212c';

const DIMS = new Map();
export function registerDimension(d) { DIMS.set(d.id, d); }
export function dimension(id) { const d = DIMS.get(id); if (!d) throw new Error(`dimension not registered: ${id}`); return d; }
export function hasDimension(id) { return DIMS.has(id); }
export function dimensions() { return [...DIMS.values()]; }
export const OVERWORLD = 'overworld';

// gravity: multiple of the overworld's; oxygen: breathable without gear; temp: °C at the surface; coordScale: blocks in
// the overworld per block here (portal dimensions); seedSalt keeps each dimension's terrain independent of the others.
registerDimension({ id: OVERWORLD, kind: 'home', gravity: 1, oxygen: true, temp: 18, coordScale: 1, seedSalt: 0, sky: 'earth', built: true,
  generate: (seed, cx, cz, ver) => genFor(ver).generateColumn(seed, cx, cz), sample: (seed, x, z, ver) => genFor(ver).sampleColumn(seed, x, z) });
// declared, not built yet (see docs/design/GDD.md §3.18–3.19 and ROADMAP)
for (const d of [
  { id: 'rung_mong', kind: 'portal', gravity: 1, oxygen: true, temp: 14, coordScale: 1, seedSalt: 0x51, sky: 'dream' },
  { id: 'vuc_tro', kind: 'portal', gravity: 1, oxygen: true, temp: 46, coordScale: 8, seedSalt: 0x52, sky: 'ash' },
  { id: 'tang_may', kind: 'portal', gravity: 0.8, oxygen: true, temp: 6, coordScale: 1, seedSalt: 0x53, sky: 'cloud' },
  { id: 'hang_nguyet', kind: 'planet', gravity: 0.17, oxygen: false, temp: -20, coordScale: 1, seedSalt: 0x61, sky: 'space', distance: 1 },
  { id: 'hoa_tinh_do', kind: 'planet', gravity: 0.38, oxygen: false, temp: -60, coordScale: 1, seedSalt: 0x62, sky: 'thin', distance: 2 },
  { id: 'kim_tinh_hoa', kind: 'planet', gravity: 0.9, oxygen: false, temp: 420, coordScale: 1, seedSalt: 0x63, sky: 'acid', distance: 3 },
  { id: 'bang_tinh', kind: 'planet', gravity: 0.13, oxygen: false, temp: -180, coordScale: 1, seedSalt: 0x64, sky: 'space', distance: 5 },
]) registerDimension({ ...d, built: false });

export const chunkKey = (dim, cx, cz) => `${dim}/${cx},${cz}`;
