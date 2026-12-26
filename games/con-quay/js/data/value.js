// Một đơn vị cho con số dưới mọi món và trên phiếu sau trận: máu. Đo bằng tools/worth.mjs, giải thích ở đầu tệp đó.
import { WORTH, PER, STEP, SHARE, LINK } from './worth.js'; import { PART } from './parts.js'; import { verbOf } from './verbs.js'; import { typeOf } from './types.js';
const T = (lg) => (lg < 3 ? lg : 3);
/** Món đáng bao nhiêu trong một trận 10 giây ở giải này. Số nguyên, cùng thước cho mọi động từ, chưa kể mối nối. Nhận id hoặc { id, tier }. Món chưa đo (đồ thân mặc định) thì 0. */
export function valueOf(piece, tier = piece?.tier || 0, league = 1) { const id = piece?.id || piece, l = WORTH[T(league)]?.[id] || (league < 3 && WORTH[2]?.[id]) || WORTH[3]?.[id]; if (!l || !PART[id]) return 0; return l[tier] ?? l.find((x) => x != null) ?? 0; }
/** Mối nối (linkOf) đáng thêm bao nhiêu, cho cả hai món cộng lại. Chỉ có ở giải 1 và 2. */
export const linkValue = (kind, league = 1) => LINK[T(league)]?.[kind] || 0;
/** Việc thô của từng món trên vòng trong một trận: sát thương, Giáp, khoá hồi. Cháy chia đều cho các món Đốt đang đeo, Độc cho các món Độc (món giải lớn không có động từ thì chia theo hệ Bào). */
export function rawOf(ring, res, side = 0) { const P = res.parts[side], G = res.guard[side], got = (l, id, f) => l.reduce((a, p) => a + (p.id === id ? f(p) : 0), 0), eats = (x, k) => (verbOf(x.id) ? verbOf(x.id) === k : typeOf(x.id) === 'ben'), dots = ['burn', 'poison'].map((k) => [k, got(P, k, (p) => p.dmg), ring.filter((x) => eats(x, k)).length]); return ring.map((x) => { const n = ring.filter((y) => y.id === x.id).length; return { id: x.id, tier: x.tier || 0, n: (got(P, x.id, (p) => p.dmg) + got(G, x.id, (p) => p.arm + p.fix)) / n + dots.reduce((a, [k, d, c]) => a + (c && eats(x, k) ? d / c : 0), 0), hold: got(G, x.id, (p) => p.hold || 0) / n }; }); }
/** Mỗi giây khoá địch (Choáng, đóng băng) tính bằng bấy nhiêu việc thô. */
export const HOLD = 10;
/** Việc thô của một món đổi ra đơn vị trên thẻ. n: sát thương + Giáp + khoá hồi, hold: giây khoá địch, count: số món đang đeo.
    Món đeo một mình đánh được nhiều hơn vì cú va nào cũng rơi vào nó: phần đó không tính công cho món (SHARE). */
export function doneOf(id, n = 0, hold = 0, league = 1, tier = 0, count = 3) { const g = T(league); return Math.round((n + hold * HOLD) * (PER[g]?.[id] ?? PER[3]?.[id] ?? 1) * (STEP[g]?.[tier] ?? 1) * (SHARE[g]?.[Math.min(6, count)] ?? 1)); }
/** Phiếu sau trận: [{ id, tier, n, hold }], n là món đã giúp bao nhiêu, cùng đơn vị với số trên thẻ. Trung bình mỗi động từ làm đúng bằng đã hứa (cân ở tools/receipt.mjs); từng trận thì hơn hay kém tuỳ trận. */
export const receipt = (ring, res, side = 0, league = 1) => rawOf(ring, res, side).map((x) => ({ ...x, n: doneOf(x.id, x.n, x.hold, league, x.tier, ring.length) }));
