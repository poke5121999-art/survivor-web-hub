// Kèo thật: đánh thử đúng cặp này nhiều trận trong đầu rồi nói tỉ lệ thắng. Trang gọi qua Odds (có luồng phụ), bot và công cụ gọi thẳng fight().
// Hạt giống lấy ở khoảng riêng (SALT), không bao giờ trùng hạt của trận sắp đánh.
import { Match } from '../sim/match.js';
import { sucTop, sucFoe } from './suc.js';
/** Chiêu cuối tự tung (mặc định của trò chơi). */
function bout(me, foe, seed) { const m = new Match({ ...me, auto: 1 }, foe, seed); while (!m.over) { m.step(); m.events.length = 0; } return m.result; }
/** Đánh thử một lần đấu. me.two, foe.two: con dự bị (giải 4, run/duo.js), con nào ngã thì con kia vào, con thắng giữ nguyên vết thương; hết cả hai mới thua. */
export function fight(me, foe, seed) {
  let a = me, b = foe, na = me.two, nb = foe.two; for (let g = 1; ; g++) { const r = bout(a, b, (seed + g * 104729 - 104729) >>> 0), won = r.win === 0, w = +(1 - Math.max(0.05, (won ? r.mine : r.left) ?? 1)).toFixed(3); if (won) { if (!nb) return true; b = nb; nb = null; a = { ...a, hurt: w }; } else { if (!na) return false; a = na; na = null; b = { ...b, hurt: w }; } }
}
export const SALT = 0x5a170000;
export const seedOf = (base, i) => (SALT + ((Math.imul(base ^ 0x9e37, 2654435761) >>> 8) + i * 7) % 0xffff00) >>> 0;
/** Năm mức kèo. Đo bằng tools/words.mjs: "Kèo thơm" thắng 89 tới 97 phần trăm ở mọi giải. */
export const CUTS = [[0.78, 'good'], [0.6, 'edge'], [0.4, 'even'], [0.25, 'weak'], [0, 'hard']];
export const wordOf = (p) => (CUTS.find((c) => p >= c[0]) || CUTS[CUTS.length - 1])[1]; // thanh kèo hỏi cả p - 0,03: kèo dưới 3 phần trăm thì số đó âm
