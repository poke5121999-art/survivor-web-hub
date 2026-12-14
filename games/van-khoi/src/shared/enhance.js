// Gear enhancement at the anvil (A4-9, C-14.6): +1 to +5, each level costs more. The stat bonus is +5 % of the base stats
// per level (inventory.js gearStats). Materials: phôi (billet) of the item's era, Bột Tinh Luyện, and from +4 Đá Tẩy Ấn.
import { ITEMS, ITEM } from './data/items.js?v=20261214c';

export const ENH_MAX = 5;
// [phôi, bột, đá] for reaching level 1..5
export const ENH_COST = [[1, 2, 0], [1, 4, 0], [2, 6, 0], [2, 8, 1], [3, 12, 2]];
export const phoiKey = it => (it.gear.tier >= 3 || it.named ? 'phoi_thep' : it.gear.tier === 2 ? 'phoi_sat' : 'phoi_dong');
// the cost of the next level of stack s as [[itemKey, n], ...], or null when it is not gear or already at +5
export function enhCost(s) {
  const it = s && ITEMS[s.id]; if (!it || !it.gear) return null;
  const lv = (s.d && s.d.enh) || 0; if (lv >= ENH_MAX) return null;
  const [p, b, e] = ENH_COST[lv], out = [[phoiKey(it), p], ['bot_tinh_luyen', b]]; if (e) out.push(['da_tay_an', e]);
  return out;
}
export const enhLevel = s => (s && s.d && s.d.enh) || 0;
// the name shown for a stack: "Giáp sắt +3"
export const stackName = (s, name) => name + (enhLevel(s) ? ` +${enhLevel(s)}` : '');
export const ENH_ITEMS = ['phoi_dong', 'phoi_sat', 'phoi_thep', 'bot_tinh_luyen', 'da_tay_an'].map(k => ITEM[k]);
