// Cửa chung để dựng một part: mỗi tệp parts-*.js giữ một nhóm, không dùng chung hàm trang trí để không món nào giống món nào.
import { RING_A } from './parts-a.js';
import { RING_B } from './parts-b.js';
import { BODY } from './parts-c.js';
import { Builder, ringBase } from './kit.js';
import { PART } from '../data/parts.js';
import { EVOLVE } from './evolve.js';
import { VIEW_PACKS } from './packs/index.js';
const BUILD = { ...RING_A, ...RING_B, ...BODY, ...Object.assign({}, ...VIEW_PACKS.map((k) => k.build || {})) };
export function buildPart(id, tier = 0) {
  const p = PART[id], b = new Builder(tier);
  if (BUILD[id]) BUILD[id](b, tier);
  else if (p?.slot === 'ring') ringBase(b, p.size);
  EVOLVE[id]?.(b, tier);
  const g = b.build();
  g.name = id;
  return g;
}
export const has = (id) => !!BUILD[id];
