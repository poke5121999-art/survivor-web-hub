// SỨC: một con số nói con quay mạnh cỡ nào. Cộng dồn từ thân và từng món, nên lắp món nào thì số nhảy đúng bằng món đó.
// Con số của từng món đo từ hàng nghìn trận mô phỏng (tools/suc.mjs), không phải đoán: hai con cùng SỨC thì ngang ngửa.
import { PART } from '../data/parts.js';
import { SUC } from '../data/suc.js';
import { LINK_K } from '../data/verbs.js';
import { lockAt } from '../sim/match.js';
/** Sức của một món. */
export function sucOf(it) { const p = PART[it.id], t = it.tier || 0; if (!p) return 0; const w = p.starter ? 0 : SUC.w[it.id] ?? 6 * p.size ** 0.8; return Math.max(p.starter ? 0 : 1, Math.round(w * SUC.g[t] * (1 + 0.12 * (it.plus || 0)))) + (p.starter ? 2 * t : 0); }
/** Mối nối giữa hai món kề nhau (giải nhỏ): mỗi đầu mạnh thêm LINK_K. */
const linkSuc = (s) => Math.round((s.links || []).reduce((a, l) => a + (s.ring || []).reduce((b, r) => b + (r.at === l.a || r.at === l.b ? sucOf(r) : 0), 0) * (s.bonds ? 0 : LINK_K), 0));
/** Sức của cả con quay. Địch của giải nhỏ có số riêng đã đo (`spec.suc`), vì chiêu riêng của nó không nằm trong món nào. */
export function sucTop(s) { return s.suc ?? linkSuc(s) + Math.max(5, Math.round((s.rival ? 1.35 : 1) * (Math.round(SUC.c + SUC.lk * (s.lock || lockAt(s.level || 1)) + (SUC.core[s.core] || 0)) + [...(s.ring || []), s.disk, s.joint, s.tip].reduce((a, r) => a + (r ? sucOf(r) + (r.in || []).reduce((b, x) => b + Math.round(sucOf(x) / 2), 0) : 0), 0)))); }
/** Con số in trên đầu địch: SỨC mà một người không đụng tay (không THẢ!, không căng dây) thắng nó ba trong bốn trận. Địch của giải 1, 2 đã đo sẵn (`suc`); địch khác thì suy từ mức ngang ngửa. */
export const PROMISE = 1.33;
export const sucFoe = (s) => (s.suc != null ? s.suc : Math.round(sucTop(s) * PROMISE));
/** Ở giải nhỏ con số phải giữ lời, nên SỨC cũng đi thẳng vào đòn đánh: hơn bao nhiêu phần thì mỗi đòn đau hơn và chịu đòn nhẹ đi chừng đó. */
export const LEAD = 0.55; // giải 3, 4 bàn đã phức tạp, may rủi nhiều hơn nên cần đậm hơn (LEAD_BIG)
export const LEAD_BIG = 0.8;
export function promise(me, foe, k = LEAD) { const r = Math.min(2, Math.max(0.5, sucTop(me) / Math.max(5, sucFoe(foe)))) ** k; return { mul: r, take: 1 / r }; }
