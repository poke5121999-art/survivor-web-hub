// Sổ Vạn Vật data: for every item, where it comes from (src) and what it is used for (use), built from the same tables
// the server runs on. Pure, so a test can read what the book would print.
import { BLOCKS, BASE } from './blocks.js?v=20261213c';
import { ITEM, RECIPES, SMELT, TAGS, FUEL, dropsOf } from './data/items.js?v=20261213c';
import { PROCESS } from './data/machines.js?v=20261213c';
import { FAUNA } from './data/fauna.js?v=20261213c';

// two ways to the same item, told plainly in the book (acceptance M4 #21)
export const BOOK_NOTES = {
  brass_ingot: 'Hai đường ra Thỏi đồng thau: chế tay sớm từ Thỏi đồng + Thỏi thiếc (2 thỏi), hoặc Thùng Trộn từ Bột đồng ×2 + Bột thanh ngân (3 thỏi, nhiều hơn khi đã có máy). Cần đồng thau để làm Băng Chuyền, nên đường chế tay phải có trước máy.',
  bronze_ingot: 'Chỉ có một đường: Thùng Trộn, Bột đồng ×3 + Bột thiếc (ra 4 thỏi).',
};

export function buildBook() {
  const src = new Map(), use = new Map(), seen = new Set();
  const add = (m, id, h, key) => { if (id === undefined) return; const k = m === src ? id + '|' + key : 'u' + id + '|' + key; if (seen.has(k)) return; seen.add(k); if (!m.has(id)) m.set(id, []); m.get(id).push(h); };
  for (const r of RECIPES) {
    add(src, r.out, { kind: 'r', r }, 'r' + JSON.stringify(r.grid) + r.station);
    for (const k of new Set(Object.values(r.keys))) for (const n of k.startsWith('#') ? TAGS[k.slice(1)] : [k]) add(use, ITEM[n], { kind: 'r', out: r.out, st: r.station }, 'r' + r.out);
  }
  for (const sm of SMELT) { add(src, sm.out, { kind: 's', from: sm.in }, 's' + sm.in); add(use, sm.in, { kind: 's', out: sm.out }, 's' + sm.out); }
  for (const p of PROCESS) { const pk = p.machine + JSON.stringify(p.in) + JSON.stringify(p.out); for (const [id] of p.out) add(src, id, { kind: 'p', p }, 'p' + pk); for (const [id] of p.in) add(use, id, { kind: 'p', p }, 'p' + pk); }
  add(src, ITEM.crude_oil, { kind: 'w', t: 'Giếng Dầu đặt trên cát đỏ hoặc đá son, nối trục quay' }, 'w');
  for (const sp in FAUNA) { for (const [k] of FAUNA[sp].drops) add(src, ITEM[k], { kind: 'm', sp }, 'm' + sp); if (FAUNA[sp].breed) add(use, ITEM[FAUNA[sp].breed], { kind: 'b', sp }, 'b' + sp); }
  for (const k of ['travel_charm', 'jade_gem', 'brass_ingot', 'silver_dust', 'paper', 'iron_ingot', 'coal', 'torch', 'bone', 'rice_grain', 'apple', 'stick', 'planks', 'copper_ingot', 'rice_bowl']) add(src, ITEM[k], { kind: 'l' }, 'l');
  for (const id in FUEL) add(use, +id, { kind: 'f', v: FUEL[id] }, 'f');
  // fuel oil feeds the combustion engine, and everything in FUEL feeds a boiler (not only the furnace)
  add(use, ITEM.fuel_oil, { kind: 'e', t: 'Nhiên liệu cho Động Cơ Đốt: cháy 30 giây mỗi đơn vị' }, 'e');
  for (const id in FUEL) add(use, +id, { kind: 'e', t: 'Nhiên liệu cho Nồi Hơi và Lò Luyện Kim: than cháy lâu nhất, ván và que cháy ngắn hơn' }, 'e2');
  // digging: one line per base item, never one per rotated twin (Cối Nghiền ×4 hướng is still one Cối Nghiền)
  for (let b = 1; b < BLOCKS.length; b++) for (let k = 0; k < 8; k++) for (const [id] of dropsOf(b, () => k / 8)) if (id !== b) add(src, id, { kind: 'd', b: BASE[b] }, 'd' + BASE[b]);
  return { src, use };
}
