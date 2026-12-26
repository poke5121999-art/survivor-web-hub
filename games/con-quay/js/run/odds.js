// Kèo thật: đánh thử đúng cặp này nhiều trận trong đầu rồi nói tỉ lệ thắng. Trang gọi qua Odds (có luồng phụ), bot và công cụ gọi thẳng fight().
// Hạt giống lấy ở khoảng riêng (SALT), không bao giờ trùng hạt của trận sắp đánh.
import { Match } from '../sim/match.js';
import { sucTop, sucFoe } from './suc.js';
/** Chiêu cuối tự tung (mặc định của trò chơi). Trả true nếu thắng. */
export function fight(me, foe, seed) { const m = new Match({ ...me, auto: 1 }, foe, seed); while (!m.over) { m.step(); m.events.length = 0; } return m.result.win === 0; }
export const SALT = 0x5a170000;
export const seedOf = (base, i) => (SALT + ((Math.imul(base ^ 0x9e37, 2654435761) >>> 8) + i * 7) % 0xffff00) >>> 0;
/** Năm mức kèo. Đo bằng tools/words.mjs: "Kèo thơm" thắng 89 tới 97 phần trăm ở mọi giải. */
export const CUTS = [[0.78, 'good'], [0.6, 'edge'], [0.4, 'even'], [0.25, 'weak'], [0, 'hard']];
export const wordOf = (p) => CUTS.find((c) => p >= c[0])[1];
