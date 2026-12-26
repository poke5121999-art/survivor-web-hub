// Kèo thật: đánh thử đúng cặp này nhiều trận trong đầu rồi nói tỉ lệ thắng. Trang gọi qua Odds (có luồng phụ), bot và công cụ gọi thẳng fight().
// Hạt giống lấy ở khoảng riêng (SALT), không bao giờ trùng hạt của trận sắp đánh.
import { Match } from '../sim/match.js';
import { sucTop, sucFoe } from './suc.js';
/** Người chơi trung bình bấm THẢ! sau 0,4 tới 1,6 giây, không canh. Trả true nếu thắng. */
export function fight(me, foe, seed) { const m = new Match({ ...me, hand: 1 }, foe, seed); let z = seed * 9301 + 49297, at = 0; const r = () => (z = (z * 9301 + 49297) % 233280) / 233280; while (!m.over) { const t = m.t[0]; if (t.rdy != null && t.rel == null) { at ||= t.rdy + 0.4 + r() * 1.2; if (m.time >= at) { m.release(m.n); at = 0; } } m.step(); m.events.length = 0; } return m.result.win === 0; }
export const SALT = 0x5a170000;
export const seedOf = (base, i) => (SALT + ((Math.imul(base ^ 0x9e37, 2654435761) >>> 8) + i * 7) % 0xffff00) >>> 0;
/** Ba mức kèo: thơm từ 80 phần trăm, khó dưới 45. */
export const HIGH = 0.6, LOW = 0.4; // chữ phải khớp với thanh mắt thấy: quá sáu phần xanh đã là kèo thơm
export const wordOf = (p) => (p >= HIGH ? 'good' : p >= LOW ? 'even' : 'hard');
