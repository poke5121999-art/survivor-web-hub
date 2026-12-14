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
  { id: 'da_dan_duong', tex: { top: 'stone_brick', side: 'da_dan_duong', bottom: 'stone_brick' }, kind: 'shape', boxes: [[3, 0, 3, 13, 16, 13]], light: 9 },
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
  // Silhouettes (reviewer: "give each machine a silhouette you can name from 10 m"). Boxes are for the facing 's' (front = +z).
  // gearbox: a housing with a bearing boss on every face; clutch: a short body with a throw lever (up = engaged, bent = off)
  BLOCKS.push({ id: 'gearbox', tex: 'casing', kind: 'shape', boxes: [[1, 1, 1, 15, 15, 15], [5, 5, 0, 11, 11, 1, 'gear_rim'], [5, 5, 15, 11, 11, 16, 'gear_rim'], [0, 5, 5, 1, 11, 11, 'gear_rim'], [15, 5, 5, 16, 11, 11, 'gear_rim'], [5, 0, 5, 11, 1, 11, 'gear_rim'], [5, 15, 5, 11, 16, 11, 'gear_rim'], [0, 0, 0, 3, 3, 3, 'brass'], [13, 13, 13, 16, 16, 16, 'brass']] },
    { id: 'clutch', tex: 'clutch', kind: 'shape', boxes: [[1, 0, 1, 15, 9, 15], [0, 3, 6, 1, 7, 10, 'iron'], [15, 3, 6, 16, 7, 10, 'iron'], [7, 9, 7, 9, 14, 9, 'iron'], [6, 14, 6, 10, 16, 10, 'brass']] },
    { id: 'clutch_off', tex: 'clutch_off', kind: 'shape', boxes: [[1, 0, 1, 15, 9, 15], [0, 3, 6, 1, 7, 10, 'iron'], [15, 3, 6, 16, 7, 10, 'iron'], [5, 9, 7, 8, 12, 9, 'iron'], [2, 11, 6, 6, 15, 10, 'brass']] });
  axial('waterwheel', 'planks', [[6, 6, 6, 10, 10, 10, 'iron']]);
  axial('windmill', 'casing', [[0, 2, 2, 16, 14, 14]]);           // the bearing; sails are blocks around it in its plane
  BLOCKS.push({ id: 'sail', tex: 'sail', kind: 'shape', boxes: [[5, 5, 6, 11, 11, 10]] });   // a canvas-wrapped cleat; the sail itself is the big instanced rotor
  // steam engine: brass cylinder (back) + steam dome with pipe, two cheeks round a flywheel (front); flywheel and piston rod are instanced
  facing('steam_engine', 'casing', [[0, 0, 0, 16, 4, 16], [5, 5, 0, 11, 11, 9, 'brass'], [4, 4, 0, 12, 12, 1, 'iron'], [6, 11, 2, 10, 16, 6, 'brass'], [1, 4, 10, 3, 12, 16], [13, 4, 10, 15, 12, 16]]);
  // boiler: a riveted horizontal tank (octagonal section), two iron hoops, a steam dome and a feed pipe
  BLOCKS.push({ id: 'boiler', tex: 'boiler', kind: 'shape', boxes: [[0, 2, 4, 16, 14, 12], [0, 4, 2, 16, 12, 4], [0, 4, 12, 16, 12, 14], [3, 1, 3, 5, 15, 13, 'iron'], [11, 1, 3, 13, 15, 13, 'iron'], [6, 14, 6, 10, 16, 10, 'brass'], [7, 0, 7, 9, 2, 9, 'iron'], [0, 6, 6, 1, 10, 10, 'brass']] });
  // combustion engine: cast block, three finned heads, two tall exhaust pipes at the back
  facing('combustion_engine', 'engine', [[0, 0, 0, 16, 6, 16], [1, 6, 1, 15, 11, 12, 'casing'], [2, 11, 2, 5, 14, 9, 'brass'], [6, 11, 2, 10, 14, 9, 'brass'], [11, 11, 2, 14, 14, 9, 'brass'], [2, 11, 12, 4, 16, 14, 'iron'], [12, 11, 12, 14, 16, 14, 'iron'], [3, 6, 12, 13, 9, 16, 'iron']]);
  // belts: a low frame with a moving surface (the surface is drawn by the view); arms: a base and a jointed arm
  facing('belt', 'belt', [[0, 0, 0, 16, 5, 16]]);
  // arm: round base + turret + shoulder joint (the two-segment arm with its claw is instanced and swings)
  facing('arm', 'casing', [[2, 0, 2, 14, 3, 14], [5, 3, 5, 11, 8, 11, 'brass'], [6, 8, 6, 10, 10, 10, 'iron'], [11, 3, 6, 14, 6, 10, 'iron'], [2, 3, 6, 5, 5, 10, 'iron']]);
  // crusher: open-front frame with a narrow hopper funnel on top; the two grinding wheels are instanced between the cheeks
  facing('crusher', 'casing', [[0, 0, 0, 16, 3, 16], [0, 3, 0, 2, 12, 16], [14, 3, 0, 16, 12, 16], [2, 3, 0, 14, 12, 3, 'iron'], [5, 10, 4, 11, 12, 12, 'iron'], [3, 12, 3, 13, 14, 13, 'iron'], [1, 14, 1, 15, 16, 3, 'brass'], [1, 14, 13, 15, 16, 15, 'brass'], [1, 14, 3, 3, 16, 13, 'brass'], [13, 14, 3, 15, 16, 13, 'brass']]);
  // press: a gantry (two uprights + cross beam) over an anvil; the hammer head and ram slide between them
  facing('press', 'casing', [[0, 0, 0, 16, 3, 16], [4, 3, 4, 12, 5, 12, 'iron'], [1, 3, 2, 4, 13, 14], [12, 3, 2, 15, 13, 14], [1, 13, 1, 15, 16, 15, 'iron'], [6, 11, 6, 10, 13, 10, 'brass']]);
  // mixer: copper vat (walls + paste), a bridge over it carrying a motor; the whisk is instanced
  facing('mixer', 'casing', [[0, 0, 0, 16, 3, 16], [1, 3, 1, 15, 12, 3, 'copper_block'], [1, 3, 13, 15, 12, 15, 'copper_block'], [1, 3, 3, 3, 12, 13, 'copper_block'], [13, 3, 3, 15, 12, 13, 'copper_block'], [3, 3, 3, 13, 9, 13, 'clay'], [0, 12, 6, 16, 14, 10, 'iron'], [5, 14, 5, 11, 16, 11, 'brass']]);
  // smelter: brick kiln on a cobble plinth, iron door frame with a glowing embers mouth (front), chimney stub
  facing('smelter', 'ancient_brick', [[0, 0, 0, 16, 2, 16, 'cobble'], [1, 2, 1, 15, 12, 14], [3, 2, 14, 13, 10, 15, 'iron'], [5, 3, 14, 11, 8, 16, 'embers'], [2, 12, 2, 14, 13, 14, 'iron'], [5, 13, 5, 11, 16, 11, 'stone_brick'], [4, 15, 4, 12, 16, 12, 'iron']], { emissiveTex: ['embers'] });
  // funnel: belt + a brass cup flaring up on one side (a filter hopper); splitter: belt + a steel fin splitting the flow
  facing('funnel', 'belt', [[0, 0, 0, 16, 5, 16], [1, 5, 3, 5, 8, 13, 'brass'], [0, 8, 2, 6, 10, 14, 'brass'], [0, 10, 1, 7, 12, 15, 'brass'], [14, 5, 0, 16, 7, 16, 'brass']]);
  facing('splitter', 'belt', [[0, 0, 0, 16, 5, 16], [7, 5, 5, 9, 8, 8, 'steel_plate'], [6, 5, 8, 10, 12, 16, 'steel_plate'], [0, 5, 0, 2, 8, 16, 'iron'], [14, 5, 0, 16, 8, 16, 'iron']]);
  BLOCKS.push({ id: 'glass', tex: 'glass', leaves: 1, calm: 1 }, { id: 'steel_block', tex: 'steel_block' }, { id: 'steel_plate_block', tex: 'steel_plate' }, { id: 'concrete', tex: 'concrete' },
    { id: 'lacquer_jade', tex: 'lacquer_jade' }, { id: 'lacquer_gold', tex: 'lacquer_gold' }, { id: 'lacquer_ink', tex: 'lacquer_ink' },
    // oil well: pumpjack: stepped A-frame post carrying the pivot, a wellhead pipe on the right (the walking beam is instanced and rocks)
    { id: 'oil_well', tex: 'casing', kind: 'shape', boxes: [[0, 0, 0, 16, 3, 16], [3, 3, 5, 13, 6, 11, 'iron'], [5, 6, 6, 11, 9, 10, 'iron'], [6, 9, 6, 10, 12, 10, 'iron'], [13, 3, 7, 15, 11, 9, 'iron'], [12, 3, 6, 16, 5, 10, 'brass'], [0, 3, 6, 3, 5, 10, 'brass']] },
    // refinery: a tall distillation column: stacked plate bands with iron hoops, a cap, and a brass riser pipe up the side
    { id: 'refinery', tex: 'refinery', kind: 'shape', boxes: [[0, 0, 0, 16, 2, 16, 'casing'], [4, 2, 4, 12, 6, 12, 'steel_block'], [3, 6, 3, 13, 7, 13, 'iron'], [4, 7, 4, 12, 11, 12, 'steel_block'], [3, 11, 3, 13, 12, 13, 'iron'], [5, 12, 5, 11, 16, 11, 'steel_block'], [13, 2, 6, 15, 16, 8, 'brass'], [11, 13, 6, 13, 15, 8, 'brass'], [1, 2, 1, 4, 8, 4, 'iron']] });
  // washer: open trough with water, bearing posts for the paddle wheel (instanced) on both walls
  facing('washer', 'casing', [[0, 0, 0, 16, 3, 16], [0, 3, 0, 2, 10, 16, 'iron'], [14, 3, 0, 16, 10, 16, 'iron'], [2, 3, 0, 14, 5, 16, 'iron'], [2, 5, 0, 14, 8, 16, 'water'], [0, 10, 6, 2, 14, 10, 'iron'], [14, 10, 6, 16, 14, 10, 'iron']]);
  // depot: a banded crate with a lid hatch and ring handle
  BLOCKS.push({ id: 'depot', tex: 'depot', kind: 'shape', boxes: [[1, 0, 1, 15, 13, 15, 'crate'], [0, 0, 4, 16, 13, 6, 'iron'], [0, 0, 10, 16, 13, 12, 'iron'], [0, 13, 0, 16, 15, 16, 'planks'], [4, 15, 4, 12, 16, 12, 'iron'], [7, 15, 7, 9, 16, 9, 'brass']] }, { id: 'blueprint_table', tex: 'planks', kind: 'shape', boxes: [[0, 12, 0, 16, 16, 16, 'blueprint'], [1, 0, 1, 3, 12, 3], [13, 0, 1, 15, 12, 3], [1, 0, 13, 3, 12, 15], [13, 0, 13, 15, 12, 15]] });
}
// M5-B towns (2026-12-12): Xích Thạch, the second nation. Earth plaster, limewash, red sandstone, terracotta domes,
// turquoise glaze. Only appended: ids stay stable once a version ships.
{
  const XT = ['xt_adobe', 'xt_lime', 'xt_sandstone', 'xt_brick', 'xt_terracotta', 'xt_turquoise', 'xt_carved', 'xt_awning', 'xt_paving'];
  BLOCKS.push(...XT.map(id => ({ id, tex: id })));
  for (const m of ['xt_brick', 'xt_terracotta']) BLOCKS.push({ id: m + '_slab', tex: m, kind: 'shape', boxes: [[0, 0, 0, 16, 8, 16]] });
  for (const m of ['xt_brick', 'xt_terracotta']) ['n', 'e', 's', 'w'].forEach((d, k) => BLOCKS.push({ id: m + '_stairs_' + d, tex: m, kind: 'shape', boxes: STAIR[k] }));
  BLOCKS.push(
    // amphora: a fat jar on a foot with a narrow neck and two handles; fountain: a stepped basin, a column, a water bowl
    { id: 'xt_jar', tex: 'xt_jar', kind: 'shape', boxes: [[5, 0, 5, 11, 2, 11], [3, 2, 3, 13, 9, 13], [5, 9, 5, 11, 12, 11], [4, 12, 4, 12, 14, 12], [2, 8, 7, 3, 12, 9], [13, 8, 7, 14, 12, 9]], prop: 1 },
    { id: 'xt_fountain', tex: 'xt_lime', kind: 'shape', boxes: [[0, 0, 0, 16, 5, 16, 'xt_sandstone'], [2, 5, 2, 14, 7, 14, 'xt_turquoise'], [6, 7, 6, 10, 15, 10, 'xt_lime'], [3, 12, 3, 13, 14, 13, 'xt_turquoise']], prop: 1 },
    { id: 'xt_pillar', tex: 'xt_sandstone', kind: 'shape', boxes: [[3, 0, 3, 13, 2, 13, 'xt_carved'], [5, 2, 5, 11, 14, 11], [3, 14, 3, 13, 16, 13, 'xt_carved']] },
    { id: 'rug_turquoise', tex: 'rug_turquoise', kind: 'shape', boxes: [[0, 0, 0, 16, 1, 16]], prop: 1 },
  );
}
// Terrain v5 (render audit #10): half blocks the generator lays on gentle slopes so hills read as slopes, not
// staircases. Lower half only; the side texture is the block's top half moved down so grass and snow keep their fringe.
// Hidden as items: digging one gives the full block's drop (items.js dropsOf). Only appended: ids stay stable.
for (const [m, tex] of [['grass', { top: 'grass_top', side: 'grass_slab_side', bottom: 'dirt' }], ['dirt', 'dirt'], ['stone', 'stone'], ['sand', 'sand'],
  ['snow', { top: 'snow', side: 'snow_slab_side', bottom: 'dirt' }], ['gravel', 'gravel'], ['redrock', 'redrock']]) BLOCKS.push({ id: m + '_slab', tex, kind: 'shape', boxes: [[0, 0, 0, 16, 8, 16]], terrain: 1 });
// M5 class/gear pass: the mech workbench (Bàn Thợ Cơ, CONTENT §16): a table with a brass gear set into its top. Only appended.
BLOCKS.push({ id: 'mech_workbench', tex: { top: 'mech_top', side: 'mech_side', bottom: 'planks' } });
// M5 (generator v6): rails and an ore cart for Mỏ Bỏ Hoang and the yard of Xưởng Cũ. Only appended: ids stay stable.
BLOCKS.push(
  { id: 'rail_x', tex: 'iron', kind: 'shape', boxes: [[2, 0, 1, 5, 1, 15, 'planks'], [10, 0, 1, 13, 1, 15, 'planks'], [0, 1, 3, 16, 3, 5], [0, 1, 11, 16, 3, 13]] },
  { id: 'rail_z', tex: 'iron', kind: 'shape', boxes: [[1, 0, 2, 15, 1, 5, 'planks'], [1, 0, 10, 15, 1, 13, 'planks'], [3, 1, 0, 5, 3, 16], [11, 1, 0, 13, 3, 16]] },
  { id: 'mine_cart', tex: 'iron', kind: 'shape', boxes: [[2, 3, 1, 14, 12, 15], [1, 0, 3, 3, 4, 6, 'black_lacquer'], [13, 0, 3, 15, 4, 6, 'black_lacquer'], [1, 0, 10, 3, 4, 13, 'black_lacquer'], [13, 0, 10, 15, 4, 13, 'black_lacquer']], prop: 1 },
);
// M6 trains (CONTENT §6): curves, slopes, bogeys, the driver's seat, station, timetable board, loader, signal, coupler.
// Rail names are read by shared/rail.js (railKind): rail_c_<n|s><e|w> joins those two sides, rail_up_<d> climbs toward d.
// Only appended: ids stay stable.
{
  const arc = (r0, r1, y0, y1, t) => { const o = []; for (let k = 0; k < 5; k++) { const a = Math.PI / 2 + (k + 0.5) / 5 * Math.PI / 2, r = (r0 + r1) / 2, cx = 16 + Math.cos(a) * r, cz = Math.sin(a) * r; o.push([Math.max(0, Math.round(cx - 1.2)), y0, Math.max(0, Math.round(cz - 1.2)), Math.min(16, Math.round(cx + 1.2)), y1, Math.min(16, Math.round(cz + 1.2)), t]); } return o; };
  // the curve joining north (-z) and east (+x): ties, then two rails on radii 3 and 13 about the north-east corner
  const CURVE_NE = [[1, 0, 1, 15, 1, 6, 'planks'], [9, 0, 6, 15, 1, 15, 'planks'], ...arc(2, 4, 1, 3), ...arc(12, 14, 1, 3)].map(b => (b[6] ? b : b.slice(0, 6)));
  ['ne', 'se', 'sw', 'nw'].forEach((d, k) => BLOCKS.push({ id: 'rail_c_' + d, tex: 'iron', kind: 'shape', boxes: rotY(CURVE_NE, k), prop: 1 }));
  // the slope climbing toward north: four steps of ballast with the rails on top
  const UP_N = []; for (let j = 0; j < 4; j++) { const z0 = 12 - 4 * j, h = 2 + 4 * j; UP_N.push([0, 0, z0, 16, h, z0 + 4, 'gravel'], [3, h, z0, 5, h + 2, z0 + 4], [11, h, z0, 13, h + 2, z0 + 4]); }
  ['n', 'e', 's', 'w'].forEach((d, k) => BLOCKS.push({ id: 'rail_up_' + d, tex: 'iron', kind: 'shape', boxes: rotY(UP_N, k), prop: 1 }));
  // bogey (Bộ Bánh Toa): a frame on four wheels standing on its rails; _x runs along x, _z along z
  const BOG = [[0, 1, 3, 16, 3, 5], [0, 1, 11, 16, 3, 13], [1, 2, 1, 5, 7, 3, 'black_lacquer'], [11, 2, 1, 15, 7, 3, 'black_lacquer'], [1, 2, 13, 5, 7, 15, 'black_lacquer'], [11, 2, 13, 15, 7, 15, 'black_lacquer'], [0, 6, 2, 16, 9, 14, 'casing'], [6, 9, 6, 10, 12, 10, 'brass']];
  BLOCKS.push({ id: 'bogey_x', tex: 'iron', kind: 'shape', boxes: BOG }, { id: 'bogey_z', tex: 'iron', kind: 'shape', boxes: rotY(BOG, 1) });
  BLOCKS.push(
    { id: 'train_controls', tex: 'planks', kind: 'shape', boxes: [[2, 0, 2, 14, 7, 14], [2, 7, 12, 14, 16, 14, 'lacquer_red'], [1, 7, 2, 3, 11, 12, 'brass'], [13, 7, 2, 15, 11, 12, 'brass'], [6, 7, 1, 10, 13, 3, 'casing'], [7, 13, 1, 9, 16, 3, 'brass']], prop: 1 },
    { id: 'station', tex: { top: 'planks', side: 'station', bottom: 'planks' } },
    { id: 'schedule', tex: 'schedule', kind: 'shape', boxes: [[1, 2, 7, 15, 16, 9], [7, 0, 7, 9, 2, 9, 'log_side']], prop: 1 },
    { id: 'loader', tex: { top: 'casing', side: 'loader', bottom: 'casing' } },
    { id: 'loader_unload', tex: { top: 'casing', side: 'loader_out', bottom: 'casing' } },
    { id: 'signal', tex: 'iron', kind: 'shape', boxes: [[6, 0, 6, 10, 2, 10], [7, 2, 7, 9, 11, 9], [5, 11, 5, 11, 16, 11, 'signal_g']], light: 9, emissiveTex: ['signal_g'] },
    { id: 'signal_red', tex: 'iron', kind: 'shape', boxes: [[6, 0, 6, 10, 2, 10], [7, 2, 7, 9, 11, 9], [5, 11, 5, 11, 16, 11, 'signal_r']], light: 9, emissiveTex: ['signal_r'] },
    { id: 'coupler', tex: 'iron', kind: 'shape', boxes: [[6, 5, 0, 10, 8, 16], [5, 4, 0, 11, 9, 3, 'brass'], [5, 4, 13, 11, 9, 16, 'brass']] },
  );
}
// M6 boss 3 (Đầu Tàu Ma): Ghi Bẫy, the lever that throws a switch of the old loop onto its dead-end spur. Only appended.
BLOCKS.push({ id: 'rail_lever', tex: 'iron', kind: 'shape', boxes: [[2, 0, 3, 14, 3, 13, 'black_lacquer'], [3, 3, 5, 13, 5, 11, 'brass'], [7, 5, 7, 9, 15, 9], [6, 13, 6, 10, 16, 10, 'lacquer_red']], prop: 1 });
// M6 W-5.4: Ghi Ray Giao Cắt (rail switch) and Quầy Gửi Hàng (shipping counter). Only appended: ids stay stable.
// rail_sw_<stem><branch>_<m|b>: the cell joins its stem side to the straight (state m) or to the branch side (state b); the
// canonical one (the item) is rail_sw = stem w, branch n, state m. Placing it takes the shape of the neighbours (trains.js).
{
  const SW_BASE = [[2, 0, 1, 5, 1, 15, 'planks'], [10, 0, 1, 13, 1, 15, 'planks'], [0, 1, 3, 16, 3, 5], [0, 1, 11, 16, 3, 13]];
  const SW_ARC = BLOCKS.find(b => b && b.id === 'rail_c_nw').boxes;   // the diverging rail: the quarter joining w and n
  const mirror = bs => bs.map(b => { const r = [b[0], b[1], 16 - b[5], b[3], b[4], 16 - b[2]]; if (b[6]) r.push(b[6]); return r; });
  const BLADE = { m: [[3, 3, 3, 9, 4, 5, 'brass']], b: [[3, 3, 3, 6, 4, 5, 'brass'], [6, 3, 1, 9, 4, 3, 'brass']] };
  const swBoxes = st => [...SW_BASE, ...SW_ARC, ...BLADE[st], [12, 1, 6, 15, 4, 9, 'black_lacquer'], [13, 4, 7, 14, 6, 8, st === 'm' ? 'signal_g' : 'sw_amber']];
  const SIDES = ['n', 'e', 's', 'w'];
  for (const ccw of [false, true]) for (let k = 0; k < 4; k++) for (const st of ['m', 'b']) {
    const stem = SIDES[(3 + k) % 4], br = SIDES[(ccw ? 3 + k + 3 : 3 + k + 1) % 4], base = swBoxes(st);
    BLOCKS.push({ id: stem === 'w' && br === 'n' && st === 'm' ? 'rail_sw' : `rail_sw_${stem}${br}_${st}`, tex: 'iron', kind: 'shape', boxes: rotY(ccw ? mirror(base) : base, k), prop: 1, light: 6, emissiveTex: ['signal_g', 'sw_amber'] });
  }
  BLOCKS.push({ id: 'ship_counter', tex: { top: 'planks', side: 'ship_side', bottom: 'planks' }, kind: 'shape', boxes: [[0, 0, 0, 16, 12, 16], [0, 12, 0, 16, 14, 16, 'planks'], [2, 14, 3, 9, 16, 10, 'crate'], [10, 14, 9, 14, 15, 13, 'brass']] });
}
// M7 physics vehicles (CONTENT §7): Lõi Neo turns the build around it into a rigid body; seats are mount points; thrusters
// push along their axis (_x/_y/_z, like shafts: the axis is the face they were put on); wings and flaps are thin plates.
// Seats face like chairs (_s looks toward +z, the item). Only appended: ids stay stable.
{
  const SEATS = [['s', 0], ['w', 1], ['n', 2], ['e', 3]];
  // Ghế Phi Công: a steel base, a quilted seat and backrest (back on -z), a brass control column in front (+z)
  const PILOT = [[2, 0, 2, 14, 5, 14, 'iron'], [3, 5, 3, 13, 8, 13, 'seat_pad'], [3, 8, 2, 13, 16, 4, 'seat_pad'], [7, 5, 12, 9, 12, 14, 'brass'], [5, 12, 11, 11, 13, 15, 'black_lacquer']];
  const SEAT = [[2, 0, 2, 14, 5, 14], [3, 5, 3, 13, 8, 13, 'seat_pad'], [3, 8, 2, 13, 14, 4, 'seat_pad']];
  for (const [d, k] of SEATS) BLOCKS.push({ id: 'pilot_seat_' + d, tex: 'iron', kind: 'shape', boxes: rotY(PILOT, k), prop: 1 });
  for (const [d, k] of SEATS) BLOCKS.push({ id: 'seat_' + d, tex: 'planks', kind: 'shape', boxes: rotY(SEAT, k), prop: 1 });
  // axis twins: boxes given for _z (the axis runs along z); _x swaps x and z, _y swaps y and z
  const ax3 = (id, tex, boxesZ, extra = {}) => ['x', 'y', 'z'].forEach(a => BLOCKS.push({ id: `${id}_${a}`, tex, kind: 'shape', boxes: boxesZ.map(([x0, y0, z0, x1, y1, z1, t]) => { const o = a === 'z' ? [x0, y0, z0, x1, y1, z1] : a === 'x' ? [z0, y0, x0, z1, y1, x1] : [x0, z0, y0, x1, z1, y1]; if (t) o.push(t); return o; }), ...extra }));
  // Cánh Quạt: a hub on a short shaft and two crossed wooden blades; Chân Vịt: a brass screw; Động Cơ Phụt: a steel nacelle with a glowing nozzle
  ax3('propeller_air', 'iron', [[6, 6, 2, 10, 10, 14], [0, 7, 10, 16, 9, 12, 'planks'], [7, 0, 10, 9, 16, 12, 'planks'], [5, 5, 12, 11, 11, 15, 'brass']]);
  ax3('propeller_water', 'brass', [[6, 6, 2, 10, 10, 14, 'iron'], [1, 6, 10, 15, 10, 12], [6, 1, 10, 10, 15, 12], [6, 6, 12, 10, 10, 15]]);
  ax3('jet', 'steel_plate', [[3, 3, 3, 13, 13, 16], [2, 2, 12, 14, 14, 16, 'iron'], [4, 4, 0, 12, 12, 3, 'jet_glow'], [5, 13, 5, 11, 15, 11, 'brass']], { light: 8, emissiveTex: ['jet_glow'] });
  // Bánh Lái: an upright plank blade on an iron post (the blade lies along the axis)
  ax3('rudder', 'planks', [[7, 0, 0, 9, 16, 16], [6, 0, 0, 10, 16, 2, 'iron']]);
  BLOCKS.push(
    // Lõi Neo: an iron cage round a glowing jade core
    { id: 'anchor_core', tex: 'casing', kind: 'shape', boxes: [[0, 0, 0, 16, 3, 16], [0, 13, 0, 16, 16, 16], [0, 3, 0, 3, 13, 3, 'brass'], [13, 3, 0, 16, 13, 3, 'brass'], [0, 3, 13, 3, 13, 16, 'brass'], [13, 3, 13, 16, 13, 16, 'brass'], [4, 3, 4, 12, 13, 12, 'anchor_glow']], light: 9, emissiveTex: ['anchor_glow'] },
    { id: 'balloon', tex: 'balloon' },
    // Lò Khí Nóng: an iron basket with a flame, under the envelope
    { id: 'burner', tex: 'iron', kind: 'shape', boxes: [[3, 0, 3, 13, 3, 13], [4, 3, 4, 12, 9, 12, 'burner_flame'], [2, 9, 2, 14, 11, 14], [2, 3, 2, 4, 9, 4, 'brass'], [12, 3, 12, 14, 9, 14, 'brass']], light: 12, emissiveTex: ['burner_flame'] },
    { id: 'float', tex: 'float' },
    // Cánh Nâng: a thin lacquered panel; Cánh Lái: a thinner one with a brass hinge
    { id: 'wing', tex: 'wing', kind: 'shape', boxes: [[0, 6, 0, 16, 10, 16]] },
    { id: 'flap', tex: 'flap', kind: 'shape', boxes: [[0, 6, 0, 16, 9, 16], [0, 9, 0, 16, 10, 2, 'brass']] },
    // Bình Nhiên Liệu: a red tank on a cradle with a brass cap
    { id: 'fuel_tank', tex: 'fuel_tank', kind: 'shape', boxes: [[1, 0, 1, 15, 2, 15, 'iron'], [2, 2, 2, 14, 14, 14], [6, 14, 6, 10, 16, 10, 'brass']] },
  );
}
// M7 sky (generator v8): Đá Dịch Chuyển (the waystone under a sky island and on its shrine: right click carries you up or
// down), Đèn Đáy Biển (the glow lamps of Thành Chìm), Vải Khí Cầu (the torn envelope of Xác Khí Cầu), Dây Leo (vines on
// the ruins). Only appended: ids stay stable.
BLOCKS.push(
  { id: 'sky_waystone', tex: 'waystone', kind: 'shape', boxes: [[3, 0, 3, 13, 3, 13, 'stone_brick'], [4, 3, 4, 12, 13, 12], [5, 13, 5, 11, 16, 11, 'waystone_rune']], light: 12, emissiveTex: ['waystone_rune'], prop: 1 },
  { id: 'sea_lamp', tex: 'sea_lamp', light: 15, emissive: 1 },
  { id: 'balloon_cloth', tex: 'balloon_cloth' },
  { id: 'vine', tex: 'vine', kind: 'cross', leaves: 1 },
  { id: 'rust_plate', tex: 'rust_plate' },   // Thép Gỉ: the rusted boiler plate of Ga Cũ's engine and the airship's frame
);
// M8 (C-2.6): Diêm Tiêu, the white saltpetre crust of the desert floor (Sa Mạc Đồng); gunpowder needs it. Appended: ids stay stable.
BLOCKS.push({ id: 'ore_saltpeter', tex: 'ore_saltpeter' });
export const ID = Object.fromEntries(BLOCKS.map((b, i) => [b ? b.id : '', i]));
// the item a rotated twin comes from (placing and digging): stairs → _n, chairs and facing blocks → _s, axis blocks → _x
export const BASE = new Uint16Array(BLOCKS.length).map((_, i) => {
  const n = BLOCKS[i] && BLOCKS[i].id; if (!n) return i;
  if (/^rail_sw_/.test(n)) return ID.rail_sw;
  if (/^rail_(c_|up_)/.test(n) || n === 'rail_z') return ID.rail_x;   // M6: every rail piece is the one Ray item
  let m = n.match(/^(.*_stairs)_[esw]$/); if (m) return ID[m[1] + '_n'];
  m = n.match(/^(.*)_[new]$/); if (m && ID[m[1] + '_s'] !== undefined) return ID[m[1] + '_s'];
  m = n.match(/^(.*)_[yz]$/); if (m && ID[m[1] + '_x'] !== undefined) return ID[m[1] + '_x'];
  if (n === 'clutch_off') return ID.clutch;
  if (n === 'loader_unload') return ID.loader; if (n === 'signal_red') return ID.signal;
  return i;
});
// what a block id is for the machine layer: { type, dir?, axis? } or null. One list for the server (records), the dig
// rules (a machine always comes back to the bag, whatever the hand: acceptance M4 #11) and the client.
export const MACHINE = BLOCKS.map(b => {
  if (!b) return null;
  const n = b.id;
  let m = n.match(/^(belt|arm|crusher|press|mixer|smelter|washer|funnel|splitter|steam_engine|combustion_engine)_([nesw])$/);
  if (m) return { type: m[1], dir: m[2] };
  m = n.match(/^(shaft|cog_small|cog_large|waterwheel|windmill)_([xyz])$/);
  if (m) return { type: m[1], axis: m[2] };
  if (n === 'gearbox' || n === 'clutch' || n === 'boiler' || n === 'depot' || n === 'oil_well' || n === 'refinery') return { type: n };
  return null;
});
// blocks dug like machines although they hold no machine record (sails, the clutch's off twin, the blueprint table)
export const MACHINE_LIKE = new Uint8Array(BLOCKS.length).map((_, i) => (MACHINE[i] || (BLOCKS[i] && ['sail', 'clutch_off', 'blueprint_table', 'mech_workbench'].includes(BLOCKS[i].id)) ? 1 : 0));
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
export const FLOOR = new Uint8Array(BLOCKS.length);    // shape whose box covers the whole cell floor: hides the top face of the block below
export const HALF = new Uint8Array(BLOCKS.length);     // one-box shape [0,0,0,16,h,16]: h (1/16); side faces against an equal or taller HALF are hidden
export const TERRAIN_SLAB = new Uint8Array(BLOCKS.length);   // generator half blocks (v5)
BLOCKS.forEach((b, i) => {
  if (!b) return;
  const t = typeof b.tex === 'string' ? { top: b.tex, side: b.tex, bottom: b.tex } : b.tex;
  const L = [t.side, t.side, t.bottom, t.top, t.side, t.side].map(layerOf);
  for (let f = 0; f < 6; f++) FACE_LAYER[i * 6 + f] = L[f];
  const k = { cube: 0, cross: 1, liquid: 2, torch: 3, shape: 4 }[b.kind || 'cube'];
  BOXES[i] = b.boxes ? b.boxes.map(x => { const bb = x.slice(0, 6); if (x[6]) bb.L = new Array(6).fill(layerOf(x[6])); return bb; }) : null;
  PROP[i] = b.prop ? 1 : 0;
  if (b.boxes) { FLOOR[i] = b.boxes.some(q => q[0] === 0 && q[1] === 0 && q[2] === 0 && q[3] === 16 && q[5] === 16) ? 1 : 0; const q = b.boxes[0]; if (b.boxes.length === 1 && q[0] === 0 && q[1] === 0 && q[2] === 0 && q[3] === 16 && q[5] === 16 && !q[6]) HALF[i] = q[4]; }
  TERRAIN_SLAB[i] = b.terrain ? 1 : 0;
  if (b.emissiveTex) for (const n of b.emissiveTex) EMISSIVE[layerOf(n)] = 1;
  KIND[i] = k;
  OPAQUE[i] = k === 0 && !b.leaves ? 1 : 0;
  SOLID[i] = k === 0 || k === 4 ? 1 : 0;
  LIGHT[i] = b.light || 0;
  LEAVES[i] = b.leaves ? 1 : 0; CALM[i] = b.calm ? 1 : 0;
  if (b.emissive) for (const l of L) EMISSIVE[l] = 1;
});
