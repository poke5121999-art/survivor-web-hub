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
export const ID = Object.fromEntries(BLOCKS.map((b, i) => [b ? b.id : '', i]));
export const LAYERS = [];
const layerOf = name => { let i = LAYERS.indexOf(name); if (i < 0) { i = LAYERS.length; LAYERS.push(name); } return i; };
// FACE_LAYER[id*6 + face], face order: -x +x -y +y -z +z
export const FACE_LAYER = new Uint8Array(BLOCKS.length * 6);
export const OPAQUE = new Uint8Array(BLOCKS.length);   // hides neighbour faces, blocks light
export const SOLID = new Uint8Array(BLOCKS.length);    // collides
export const KIND = new Uint8Array(BLOCKS.length);     // 0 cube, 1 cross, 2 liquid, 3 torch
export const LIGHT = new Uint8Array(BLOCKS.length);
export const LEAVES = new Uint8Array(BLOCKS.length);
export const BOXES = [];                               // per id: shape boxes or null
export const EMISSIVE = new Uint8Array(256);           // per texture layer
BLOCKS.forEach((b, i) => {
  if (!b) return;
  const t = typeof b.tex === 'string' ? { top: b.tex, side: b.tex, bottom: b.tex } : b.tex;
  const L = [t.side, t.side, t.bottom, t.top, t.side, t.side].map(layerOf);
  for (let f = 0; f < 6; f++) FACE_LAYER[i * 6 + f] = L[f];
  const k = { cube: 0, cross: 1, liquid: 2, torch: 3, shape: 4 }[b.kind || 'cube'];
  BOXES[i] = b.boxes || null;
  KIND[i] = k;
  OPAQUE[i] = k === 0 && !b.leaves ? 1 : 0;
  SOLID[i] = k === 0 || k === 4 ? 1 : 0;
  LIGHT[i] = b.light || 0;
  LEAVES[i] = b.leaves ? 1 : 0;
  if (b.emissive) for (const l of L) EMISSIVE[l] = 1;
});
