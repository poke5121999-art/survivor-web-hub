// R-2: the texture test wall. Every full-cube block whose faces differ from all the others, laid out as 3x3 patches with a one
// block gap, so seams and noise show the way they do on a real wall. Pure layout, used by the debug op (server.js buildFactory,
// kind 'texwall') and by tools/texture-wall.mjs. The wall stands in the XY plane facing +z; the floor copy lies flat (tops).
import { BLOCKS, FACE_LAYER, KIND, BOXES, LAYERS } from './blocks.js?v=20261214a';
export const PATCH = 3, PITCH = 4, COLS = 12;
export function wallBlocks() {
  const seen = new Set(), out = [];
  for (let i = 1; i < BLOCKS.length; i++) {
    if (!BLOCKS[i] || KIND[i] !== 0 || BOXES[i]) continue;
    const sig = [...FACE_LAYER.slice(i * 6, i * 6 + 6)].join(','); if (seen.has(sig)) continue; seen.add(sig);
    out.push({ id: i, name: BLOCKS[i].id, side: LAYERS[FACE_LAYER[i * 6 + 5]], top: LAYERS[FACE_LAYER[i * 6 + 3]] });
  }
  return out;
}
// cells of patch k: { x, y } offsets of the lower-left corner in the grid (columns left to right, rows top to bottom)
export function patchAt(k, rows) { const c = k % COLS, r = Math.floor(k / COLS); return { x: c * PITCH, y: (rows - 1 - r) * PITCH }; }
export const wallRows = n => Math.ceil(n / COLS);
export const wallSize = n => ({ w: COLS * PITCH - 1, h: wallRows(n) * PITCH - 1 });
