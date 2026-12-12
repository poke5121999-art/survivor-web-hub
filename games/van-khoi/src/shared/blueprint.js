// Bản Vẽ (blueprint) helpers shared by the server (what a paste costs) and the client (the tooltip).
// A recorded blueprint is d = { blocks: [dx, dy, dz, blockId, ...], size: [w, h, l] }.
import { BASE } from './blocks.js?v=20261212h';

export const BP_MAX = 16;   // a recording box is at most 16 × 16 × 16

// material list of some entries: Map(item id -> count); `todo` is an array of entry offsets into `blocks` (all when omitted)
export function blueprintNeed(blocks, todo) {
  const need = new Map(), add = i => { const b = BASE[blocks[i + 3]]; need.set(b, (need.get(b) || 0) + 1); };
  if (todo) for (const i of todo) add(i); else for (let i = 0; i < blocks.length; i += 4) add(i);
  return need;
}
// what the tooltip shows: recorded size, block count and the material list (sorted, biggest first)
export function blueprintSummary(d) {
  if (!d || !d.blocks || !d.blocks.length) return null;
  const list = [...blueprintNeed(d.blocks)].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  return { size: d.size || null, count: d.blocks.length / 4, list };
}
