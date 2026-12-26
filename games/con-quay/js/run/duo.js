// Giải 4: kèo của cả lần đấu hai con quay mỗi bên. duo() gắn con dự bị vào spec (`two`), run/odds.js thấy `two` thì đánh thử đủ các hiệp.
import { formOf, subRing, subFoe } from './forms.js';
/** Con dự bị của mình như lúc nó ra sân; không có món nào thì null. */
export function mySub(run, extra) { const s = run.s, l = subRing(run), keep = s.ring; if (!l.length) return null; s.ring = l; try { return { ...run.spec(extra), sub: 1 }; } finally { s.ring = keep; } }
export const isDuo = (run) => formOf(run.s.lg)?.id === 'dubi';
/** Cặp để hỏi kèo: [mình, địch], ngoài giải 4 thì trả y nguyên. */
export function duo(run, me, foe, extra) { if (!isDuo(run)) return [me, foe]; const S = run.s.phase.set; return [{ ...me, two: S?.up[0] ? null : mySub(run, extra) }, { ...foe, two: S?.up[1] ? null : subFoe(S?.main || foe) }]; }
