// Block table. kind: cube | cross (plants, X quads) | liquid | torch | shape (boxes). tex names -> layers in textures.js.
export const BLOCKS = [
  null,
  { id: 'stone', tex: 'stone' },
  { id: 'dirt', tex: 'dirt' },
  { id: 'grass', tex: { top: 'grass_top', side: 'grass_side', bottom: 'dirt' } },
  { id: 'sand', tex: 'sand' },
  { id: 'water', tex: 'water', kind: 'liquid' },
  { id: 'log', tex: { top: 'log_top', side: 'log_side', bottom: 'log_top' } },
  { id: 'leaves', tex: 'leaves', leaves: 1 },
  { id: 'snow', tex: { top: 'snow', side: 'snow_side', bottom: 'dirt' } },
  { id: 'redrock', tex: 'redrock' },
  { id: 'ore_coal', tex: 'ore_coal' },
  { id: 'ore_copper', tex: 'ore_copper' },
  { id: 'ore_iron', tex: 'ore_iron' },
  { id: 'gravel', tex: 'gravel' },
  { id: 'bedrock', tex: 'bedrock' },
  { id: 'planks', tex: 'planks' },
  { id: 'bamboo', tex: 'bamboo_stalk', kind: 'cross', tall: 1 },
  { id: 'cloudstone', tex: 'cloudstone' },
  { id: 'redsand', tex: 'redsand' },
  { id: 'lava', tex: 'lava', kind: 'liquid', light: 15, emissive: 1 },
  { id: 'torch', tex: 'torch', kind: 'torch', light: 14 },
  { id: 'tallgrass', tex: 'tallgrass', kind: 'cross' },
  { id: 'flower_red', tex: 'flower_red', kind: 'cross' },
  { id: 'flower_yellow', tex: 'flower_yellow', kind: 'cross' },
  { id: 'flower_blue', tex: 'flower_blue', kind: 'cross' },
  { id: 'fern', tex: 'fern', kind: 'cross' },
  { id: 'drybush', tex: 'drybush', kind: 'cross' },
  { id: 'pine_log', tex: { top: 'log_top', side: 'pine_bark', bottom: 'log_top' } },
  { id: 'pine_leaves', tex: 'pine_leaves', leaves: 1 },
  { id: 'maple_leaves', tex: 'maple_leaves', leaves: 1 },
  { id: 'mangrove_log', tex: { top: 'log_top', side: 'mangrove_bark', bottom: 'log_top' } },
  { id: 'mangrove_leaves', tex: 'mangrove_leaves', leaves: 1 },
  { id: 'cobble', tex: 'cobble' },
  { id: 'clay', tex: 'clay' },
  { id: 'snow_leaves', tex: 'snow_leaves', leaves: 1 },
  { id: 'bamboo_leaves', tex: 'bamboo_leaves', kind: 'cross' },
  { id: 'lacquer_red', tex: 'lacquer_red' },
  { id: 'roof_tile', tex: 'roof_tile' },
  { id: 'glowshroom', tex: 'glowshroom', kind: 'cross', light: 9, emissive: 1 },
  { id: 'mossy', tex: 'mossy' },
  { id: 'stone_brick', tex: 'stone_brick' },
  { id: 'ancient_brick', tex: 'ancient_brick' },
  { id: 'gold_trim', tex: 'gold_trim' },
  { id: 'path', tex: { top: 'path', side: 'dirt', bottom: 'dirt' } },
  { id: 'thatch', tex: 'thatch' },
  { id: 'lantern', tex: 'lantern', light: 15, emissive: 1 },
  { id: 'jade_tile', tex: 'jade_tile' },
  { id: 'black_lacquer', tex: 'black_lacquer' },
  { id: 'bamboo_wall', tex: 'bamboo_wall' },
  { id: 'slate', tex: 'slate' },
  { id: 'limestone', tex: 'limestone' },
  { id: 'granite', tex: 'granite' },
  { id: 'basalt', tex: 'basalt' },
];
// Shaped blocks, generated per material: slab (lower half) and stairs facing -z, +x, +z, -x (the high side), plus
// fence posts. Boxes are in 1/16 block units: [x0, y0, z0, x1, y1, z1].
const STAIR = [
  [[0, 0, 0, 16, 8, 16], [0, 8, 0, 16, 16, 8]], [[0, 0, 0, 16, 8, 16], [8, 8, 0, 16, 16, 16]],
  [[0, 0, 0, 16, 8, 16], [0, 8, 8, 16, 16, 16]], [[0, 0, 0, 16, 8, 16], [0, 8, 0, 8, 16, 16]],
];
for (const m of ['roof_tile', 'planks', 'stone_brick', 'jade_tile', 'thatch', 'cobble', 'black_lacquer', 'ancient_brick']) {
  const base = BLOCKS.find(b => b && b.id === m);
  BLOCKS.push({ id: m + '_slab', tex: base.tex, kind: 'shape', boxes: [[0, 0, 0, 16, 8, 16]] });
  ['n', 'e', 's', 'w'].forEach((d, k) => BLOCKS.push({ id: m + '_stairs_' + d, tex: base.tex, kind: 'shape', boxes: STAIR[k] }));
}
BLOCKS.push({ id: 'fence_post', tex: 'log_side', kind: 'shape', boxes: [[6, 0, 6, 10, 16, 10]] });
BLOCKS.push({ id: 'lacquer_post', tex: 'lacquer_red', kind: 'shape', boxes: [[5, 0, 5, 11, 16, 11]] });
// M2 (ids must stay stable once a version ships: only append)
BLOCKS.push(
  { id: 'crafting_table', tex: { top: 'table_top', side: 'table_side', bottom: 'planks' } },
  { id: 'furnace', tex: { top: 'furnace_top', side: 'furnace_side', bottom: 'cobble' } },
  { id: 'chest', tex: { top: 'chest_top', side: 'chest_side', bottom: 'planks' }, kind: 'shape', boxes: [[1, 0, 1, 15, 14, 15]] },
  { id: 'waystone', tex: { top: 'stone_brick', side: 'waystone', bottom: 'stone_brick' }, kind: 'shape', boxes: [[3, 0, 3, 13, 16, 13]], light: 9 },
  { id: 'farmland', tex: { top: 'farmland', side: 'dirt', bottom: 'dirt' }, kind: 'shape', boxes: [[0, 0, 0, 16, 15, 16]] },
  { id: 'rice_0', tex: 'rice_0', kind: 'cross' }, { id: 'rice_1', tex: 'rice_1', kind: 'cross' }, { id: 'rice_2', tex: 'rice_2', kind: 'cross' }, { id: 'rice_3', tex: 'rice_3', kind: 'cross' },
  { id: 'sapling', tex: 'sapling', kind: 'cross' },
  { id: 'bed', tex: { top: 'bed_top', side: 'bed_side', bottom: 'planks' }, kind: 'shape', boxes: [[0, 0, 0, 16, 9, 16]] },
  { id: 'barometer', tex: { top: 'planks', side: 'barometer', bottom: 'planks' }, kind: 'shape', boxes: [[3, 0, 3, 13, 14, 13]] },
  { id: 'ore_tin', tex: 'ore_tin' }, { id: 'ore_silver', tex: 'ore_silver' }, { id: 'ore_sulfur', tex: 'ore_sulfur' }, { id: 'ore_jade', tex: 'ore_jade' },
);
// Furniture and props (Addendum 15): shapes made of boxes; a box may carry its own texture as a 7th element.
const rotY = (boxes, k) => boxes.map(b => { let [x0, y0, z0, x1, y1, z1, t] = b; for (let i = 0; i < k; i++) [x0, z0, x1, z1] = [16 - z1, x0, 16 - z0, x1]; const r = [x0, y0, z0, x1, y1, z1]; if (t) r.push(t); return r; });
const LEGS = (h, i = 1, w = 2) => [[i, 0, i, i + w, h, i + w], [16 - i - w, 0, i, 16 - i, h, i + w], [i, 0, 16 - i - w, i + w, h, 16 - i], [16 - i - w, 0, 16 - i - w, 16 - i, h, 16 - i]];
const CHAIR = [...LEGS(7, 3, 2), [3, 7, 3, 13, 9, 13], [3, 9, 3, 13, 16, 5]];   // faces +z (back on -z side)
BLOCKS.push(
  { id: 'table', tex: 'planks', kind: 'shape', boxes: [[0, 13, 0, 16, 16, 16], ...LEGS(13)], prop: 1 },
  ...['s', 'w', 'n', 'e'].map((d, k) => ({ id: 'chair_' + d, tex: 'planks', kind: 'shape', boxes: rotY(CHAIR, k), prop: 1 })),
  { id: 'bench_x', tex: 'planks', kind: 'shape', boxes: [[0, 6, 3, 16, 8, 13], [1, 0, 5, 3, 6, 11], [13, 0, 5, 15, 6, 11]], prop: 1 },
  { id: 'bench_z', tex: 'planks', kind: 'shape', boxes: [[3, 6, 0, 13, 8, 16], [5, 0, 1, 11, 6, 3], [5, 0, 13, 11, 6, 15]], prop: 1 },
  { id: 'bookshelf', tex: { top: 'planks', side: 'books', bottom: 'planks' }, prop: 1 },
  { id: 'goods_shelf', tex: { top: 'planks', side: 'shelf_goods', bottom: 'planks' }, prop: 1 },
  { id: 'wardrobe', tex: { top: 'planks', side: 'wardrobe', bottom: 'planks' }, prop: 1 },
  { id: 'barrel', tex: { top: 'barrel_top', side: 'barrel_side', bottom: 'barrel_top' }, kind: 'shape', boxes: [[2, 0, 2, 14, 16, 14]], prop: 1 },
  { id: 'crate', tex: 'crate', kind: 'shape', boxes: [[1, 0, 1, 15, 14, 15]], prop: 1 },
  { id: 'pot', tex: 'pot', kind: 'shape', boxes: [[4, 0, 4, 12, 9, 12], [5, 9, 5, 11, 11, 11]], prop: 1 },
  { id: 'rug_red', tex: 'rug_red', kind: 'shape', boxes: [[0, 0, 0, 16, 1, 16]], prop: 1 },
  { id: 'rug_jade', tex: 'rug_jade', kind: 'shape', boxes: [[0, 0, 0, 16, 1, 16]], prop: 1 },
  { id: 'cushion', tex: 'cushion', kind: 'shape', boxes: [[2, 0, 2, 14, 3, 14]], prop: 1 },
  { id: 'curtain_x', tex: 'curtain', kind: 'shape', boxes: [[0, 0, 7, 16, 16, 9]], prop: 1 },
  { id: 'curtain_z', tex: 'curtain', kind: 'shape', boxes: [[7, 0, 0, 9, 16, 16]], prop: 1 },
  { id: 'floor_lamp', tex: 'planks', kind: 'shape', boxes: [[6, 0, 6, 10, 1, 10], [7, 1, 7, 9, 8, 9], [4, 8, 4, 12, 15, 12, 'paper_lamp'], [5, 15, 5, 11, 16, 11]], light: 10, prop: 1, emissiveTex: ['paper_lamp'] },
  { id: 'hearth', tex: { top: 'embers', side: 'cobble', bottom: 'cobble' }, kind: 'shape', boxes: [[0, 0, 0, 16, 5, 16]], light: 13, prop: 1, emissiveTex: ['embers'] },
  { id: 'anvil', tex: 'iron', kind: 'shape', boxes: [[2, 0, 4, 14, 4, 12], [5, 4, 6, 11, 9, 10], [1, 9, 4, 15, 14, 12]], prop: 1 },
  { id: 'counter', tex: { top: 'planks', side: 'counter', bottom: 'planks' }, kind: 'shape', boxes: [[0, 0, 0, 16, 15, 16]], prop: 1 },
  { id: 'altar', tex: { top: 'altar_top', side: 'altar', bottom: 'black_lacquer' }, kind: 'shape', boxes: [[1, 0, 1, 15, 12, 15]], prop: 1 },
  { id: 'drum', tex: { top: 'drum_top', side: 'drum_side', bottom: 'drum_top' }, kind: 'shape', boxes: [[2, 3, 2, 14, 15, 14], [3, 0, 3, 5, 3, 5, 'lacquer_red'], [11, 0, 11, 13, 3, 13, 'lacquer_red']], prop: 1 },
  { id: 'bell', tex: 'bronze', kind: 'shape', boxes: [[4, 1, 4, 12, 12, 12], [5, 12, 5, 11, 14, 11], [7, 14, 7, 9, 16, 9, 'iron']], prop: 1 },
  { id: 'banner_x', tex: 'banner', kind: 'shape', boxes: [[1, 0, 7, 15, 16, 9]], prop: 1 },
  { id: 'banner_z', tex: 'banner', kind: 'shape', boxes: [[7, 0, 1, 9, 16, 15]], prop: 1 },
  { id: 'brass', tex: 'brass' },
  { id: 'gear_face', tex: { top: 'brass', side: 'gear', bottom: 'brass' }, prop: 1 },
  { id: 'iron_block', tex: 'iron' },
  { id: 'tool_wall', tex: { top: 'planks', side: 'tool_wall', bottom: 'planks' }, prop: 1 },
  { id: 'hanging_lamp', tex: 'black_lacquer', kind: 'shape', boxes: [[7, 13, 7, 9, 16, 9], [5, 5, 5, 11, 13, 11, 'paper_lamp'], [6, 4, 6, 10, 5, 10]], light: 11, emissiveTex: ['paper_lamp'] },
  { id: 'bonsai', tex: 'pot', kind: 'shape', boxes: [[5, 0, 5, 11, 4, 11], [7, 4, 7, 9, 9, 9, 'log_side'], [3, 8, 4, 11, 11, 12, 'bonsai_leaf'], [6, 11, 5, 13, 13, 11, 'bonsai_leaf'], [8, 9, 9, 10, 13, 10, 'log_side']], prop: 1 },
);
// review M2 (2026-12-12): a tea set for tables, 3D gear plates and shafts for the clock tower
BLOCKS.push(
  { id: 'teaset', tex: 'porcelain', kind: 'shape', boxes: [[3, 0, 3, 13, 1, 13, 'planks'], [6, 1, 6, 10, 5, 10], [7, 5, 7, 9, 6, 9], [10, 2, 7, 12, 4, 9], [3, 1, 4, 5, 3, 6], [11, 1, 10, 13, 3, 12]], prop: 1 },
  { id: 'gear_plate_z', tex: 'gear_rim', kind: 'shape', boxes: [[0, 0, 5, 16, 16, 11]] }, { id: 'gear_plate_x', tex: 'gear_rim', kind: 'shape', boxes: [[5, 0, 0, 11, 16, 16]] },
  { id: 'gear_tooth_z', tex: 'gear_rim', kind: 'shape', boxes: [[3, 3, 5, 13, 13, 11]] }, { id: 'gear_tooth_x', tex: 'gear_rim', kind: 'shape', boxes: [[5, 3, 3, 11, 13, 13]] },
  { id: 'shaft_x', tex: 'iron', kind: 'shape', boxes: [[0, 6, 6, 16, 10, 10]] }, { id: 'shaft_z', tex: 'iron', kind: 'shape', boxes: [[6, 6, 0, 10, 10, 16]] }, { id: 'shaft_y', tex: 'iron', kind: 'shape', boxes: [[6, 0, 6, 10, 16, 10]] },
  { id: 'spoke_z', tex: 'iron', kind: 'shape', boxes: [[2, 2, 6, 14, 14, 10]] }, { id: 'spoke_x', tex: 'iron', kind: 'shape', boxes: [[6, 2, 2, 10, 14, 14]] },
);
// M4 (2026-12-12): kinetics and machines (CONTENT §5). Directional blocks come in _n/_e/_s/_w twins (the facing is
// where the block outputs / moves items to); kinetic parts in _x/_y/_z twins (the axis). The item is always the _s
// or _x twin (BASE below). Rotating parts (shaft cores, cogs, wheels, sails) are drawn as instanced models by
// client/kinetics-view.js on top of these static housings.
{
  const D4 = ['n', 'e', 's', 'w'], AX = ['x', 'y', 'z'];
  const rotBox = (b, k) => { let [x0, y0, z0, x1, y1, z1, t] = b; for (let r = 0; r < k; r++) [x0, z0, x1, z1] = [16 - z1, x0, 16 - z0, x1]; const o = [x0, y0, z0, x1, y1, z1]; if (t) o.push(t); return o; };
  const facing = (id, tex, boxesS, extra = {}) => D4.forEach(d => BLOCKS.push({ id: `${id}_${d}`, tex, kind: 'shape', boxes: boxesS.map(b => rotBox(b, { s: 0, w: 1, n: 2, e: 3 }[d])), ...extra }));
  const axial = (id, tex, boxesX, extra = {}) => AX.forEach(a => BLOCKS.push({ id: `${id}_${a}`, tex, kind: 'shape', boxes: boxesX.map(([x0, y0, z0, x1, y1, z1, t]) => { const o = a === 'x' ? [x0, y0, z0, x1, y1, z1] : a === 'y' ? [y0, x0, z0, y1, x1, z1] : [z0, y0, x0, z1, y1, x1]; if (t) o.push(t); return o; }), ...extra }));
  // cogs: a thin hub on the axis (the toothed wheel itself is the instanced model)
  axial('cog_small', 'brass', [[6, 6, 6, 10, 10, 10, 'iron']]);
  axial('cog_large', 'brass', [[6, 6, 6, 10, 10, 10, 'iron']]);
  BLOCKS.push({ id: 'gearbox', tex: 'casing' }, { id: 'clutch', tex: 'clutch' }, { id: 'clutch_off', tex: 'clutch_off' });
  axial('waterwheel', 'planks', [[6, 6, 6, 10, 10, 10, 'iron']]);
  axial('windmill', 'casing', [[0, 2, 2, 16, 14, 14]]);           // the bearing; sails are blocks around it in its plane
  BLOCKS.push({ id: 'sail', tex: 'sail', kind: 'shape', boxes: [[0, 0, 7, 16, 16, 9]] });
  facing('steam_engine', 'casing', [[0, 0, 0, 16, 10, 16], [3, 10, 3, 13, 16, 13, 'brass']]);
  BLOCKS.push({ id: 'boiler', tex: 'boiler' });
  facing('combustion_engine', 'engine', [[0, 0, 0, 16, 12, 16], [2, 12, 4, 6, 16, 12, 'iron'], [10, 12, 4, 14, 16, 12, 'iron']]);
  // belts: a low frame with a moving surface (the surface is drawn by the view); arms: a base and a jointed arm
  facing('belt', 'belt', [[0, 0, 0, 16, 5, 16]]);
  facing('arm', 'casing', [[3, 0, 3, 13, 4, 13], [6, 4, 6, 10, 14, 10, 'brass']]);
  facing('crusher', 'casing', [[0, 0, 0, 16, 16, 16]]);
  facing('press', 'casing', [[0, 0, 0, 16, 6, 16], [1, 6, 1, 3, 16, 3, 'iron'], [13, 6, 1, 15, 16, 3, 'iron'], [1, 6, 13, 3, 16, 15, 'iron'], [13, 6, 13, 15, 16, 15, 'iron'], [0, 13, 0, 16, 16, 16]]);
  facing('mixer', 'casing', [[0, 0, 0, 16, 4, 16], [1, 4, 1, 15, 14, 15, 'copper_block'], [6, 14, 6, 10, 16, 10, 'iron']]);
  facing('smelter', 'smelter', [[0, 0, 0, 16, 16, 16]]);
  facing('funnel', 'belt', [[0, 0, 0, 16, 5, 16], [0, 5, 0, 2, 12, 16, 'brass'], [14, 5, 0, 16, 12, 16, 'brass']]);
  facing('splitter', 'belt', [[0, 0, 0, 16, 5, 16], [7, 5, 0, 9, 12, 8, 'iron']]);
  BLOCKS.push({ id: 'glass', tex: 'glass', leaves: 1, calm: 1 }, { id: 'steel_block', tex: 'steel_block' }, { id: 'steel_plate_block', tex: 'steel_plate' }, { id: 'concrete', tex: 'concrete' },
    { id: 'lacquer_jade', tex: 'lacquer_jade' }, { id: 'lacquer_gold', tex: 'lacquer_gold' }, { id: 'lacquer_ink', tex: 'lacquer_ink' },
    { id: 'oil_well', tex: 'casing', kind: 'shape', boxes: [[0, 0, 0, 16, 4, 16], [6, 4, 6, 10, 16, 10, 'iron'], [2, 12, 2, 14, 16, 4, 'iron']] }, { id: 'refinery', tex: 'refinery' });
  facing('washer', 'casing', [[0, 0, 0, 16, 10, 16, 'iron'], [1, 10, 1, 15, 14, 15, 'water']]);
  BLOCKS.push({ id: 'depot', tex: 'depot' }, { id: 'blueprint_table', tex: 'planks', kind: 'shape', boxes: [[0, 12, 0, 16, 16, 16, 'blueprint'], [1, 0, 1, 3, 12, 3], [13, 0, 1, 15, 12, 3], [1, 0, 13, 3, 12, 15], [13, 0, 13, 15, 12, 15]] });
}
export const ID = Object.fromEntries(BLOCKS.map((b, i) => [b ? b.id : '', i]));
// the item a rotated twin comes from (placing and digging): stairs → _n, chairs and facing blocks → _s, axis blocks → _x
export const BASE = new Uint16Array(BLOCKS.length).map((_, i) => {
  const n = BLOCKS[i] && BLOCKS[i].id; if (!n) return i;
  let m = n.match(/^(.*_stairs)_[esw]$/); if (m) return ID[m[1] + '_n'];
  m = n.match(/^(.*)_[new]$/); if (m && ID[m[1] + '_s'] !== undefined) return ID[m[1] + '_s'];
  m = n.match(/^(.*)_[yz]$/); if (m && ID[m[1] + '_x'] !== undefined) return ID[m[1] + '_x'];
  if (n === 'clutch_off') return ID.clutch;
  return i;
});
export const LAYERS = [];
const layerOf = name => { let i = LAYERS.indexOf(name); if (i < 0) { i = LAYERS.length; LAYERS.push(name); } return i; };
// FACE_LAYER[id*6 + face], face order: -x +x -y +y -z +z
export const FACE_LAYER = new Uint8Array(BLOCKS.length * 6);
export const OPAQUE = new Uint8Array(BLOCKS.length);   // hides neighbour faces, blocks light
export const SOLID = new Uint8Array(BLOCKS.length);    // collides
export const KIND = new Uint8Array(BLOCKS.length);     // 0 cube, 1 cross, 2 liquid, 3 torch
export const LIGHT = new Uint8Array(BLOCKS.length);
export const LEAVES = new Uint8Array(BLOCKS.length);
export const CALM = new Uint8Array(BLOCKS.length);    // cutout but still (glass): no wind sway
export const BOXES = [];                               // per id: shape boxes or null; a box with its own texture has .L (6 layers)
export const PROP = new Uint8Array(BLOCKS.length + 64); // furniture / props (structure audit, decor items)
export const EMISSIVE = new Uint8Array(256);           // per texture layer
BLOCKS.forEach((b, i) => {
  if (!b) return;
  const t = typeof b.tex === 'string' ? { top: b.tex, side: b.tex, bottom: b.tex } : b.tex;
  const L = [t.side, t.side, t.bottom, t.top, t.side, t.side].map(layerOf);
  for (let f = 0; f < 6; f++) FACE_LAYER[i * 6 + f] = L[f];
  const k = { cube: 0, cross: 1, liquid: 2, torch: 3, shape: 4 }[b.kind || 'cube'];
  BOXES[i] = b.boxes ? b.boxes.map(x => { const bb = x.slice(0, 6); if (x[6]) bb.L = new Array(6).fill(layerOf(x[6])); return bb; }) : null;
  PROP[i] = b.prop ? 1 : 0;
  if (b.emissiveTex) for (const n of b.emissiveTex) EMISSIVE[layerOf(n)] = 1;
  KIND[i] = k;
  OPAQUE[i] = k === 0 && !b.leaves ? 1 : 0;
  SOLID[i] = k === 0 || k === 4 ? 1 : 0;
  LIGHT[i] = b.light || 0;
  LEAVES[i] = b.leaves ? 1 : 0; CALM[i] = b.calm ? 1 : 0;
  if (b.emissive) for (const l of L) EMISSIVE[l] = 1;
});
