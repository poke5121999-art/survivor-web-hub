// Luật riêng của giải 3 và 4: một lần đấu gồm nhiều hiệp với cùng một địch, mỗi giải thêm đúng một luật. Chỉ là luật; màn hình tự kể.
//   Giải 3, thắng 2 hiệp: THẮNG THÌ CẤT MÓN HAY NHẤT. Bên vừa thắng một hiệp phải tháo món ăn công đầu của mình tới hết lần đấu. Bàn sống nhờ một món thì khó đi tới cùng, món để dành trong rương có việc.
//   Giải 4: CON DỰ BỊ. Mỗi bên hai con quay: con chính, và con dự bị tự xếp từ món trong rương (địch thì có đàn em). Con nào thua thì con kia ra thay; con thắng ở lại sân, giữ nguyên vết thương. Hết cả hai con mới là thua. Mỗi món mua về phải quyết: cho con chính hay cho con dự bị.
// Hai luật trong LADDER.md (thua được độ sau, tính điểm theo cách thắng) và mấy luật khác (thắng bằng hai kiểu, gọi trước kiểu thắng, hạn giờ, trời mưa nắng, vết thương mang sang trận sau) đã đo bằng tools/forms.mjs: hầu như không đổi món nào đáng chọn, nên thay.
// Tắt sẵn (`on: 0`) cho tới khi có màn hình.
import { PART } from '../data/parts.js'; import { typeOf } from '../data/types.js'; import { sucOf } from './suc.js'; import { lockAt } from '../sim/match.js';
export const FORMS = { 3: { on: 0, id: 'cat', need: 2, foe: [38, 47, 57, 55, 80, 100, 110, 122] }, 4: { on: 0, id: 'dubi', need: 2, foe: [46, 64, 88, 108, 136, 178, 202, 256, 250] } }; // foe: mức SỨC từng trận khi bật luật (nhiều hiệp thì bên mạnh hơn thắng chắc hơn)
export const formOf = (lg) => (FORMS[lg]?.on ? FORMS[lg] : null);
/** Đàn em của địch: bàn của nó bỏ món mạnh nhất, khoá mỏng hơn một chút. Tính từ bàn nó nên không cần lưu. */
export function subFoe(foe) { const l = [...foe.ring].sort((a, b) => sucOf(a) - sucOf(b)).slice(0, Math.max(1, foe.ring.length - 1)); return { ...foe, rival: undefined, core: 'thep', lock: Math.round((foe.lock || lockAt(foe.level)) * 0.9), ring: l, training: [], sub: 1, hurt: 0 }; }
/** Vòng của con dự bị: món trong rương, mạnh lắp trước, còn chỗ thì lắp tiếp. */
export function subRing(run) { const s = run.s, keep = s.ring; s.ring = []; try { for (const x of s.bench.filter((x) => PART[x.id].slot === 'ring').sort((a, b) => sucOf(b) - sucOf(a))) { const at = run.freeAt(x); if (at >= 0) s.ring.push({ ...x, at }); } return s.ring; } finally { s.ring = keep; } }
/** Bàn đang ra sân của mình: con dự bị thì mượn vòng từ rương. build() dựng bàn từ s.ring. */
export function fielded(run, build) { const S = run.s.phase?.set; if (!S?.up) return build(); const s = run.s, keep = s.ring; if (S.up[0]) s.ring = subRing(run); try { return { ...build(), hurt: S.hurt[0], ...(S.up[0] && { sub: 1 }) }; } finally { s.ring = keep; } }
const copy = (x) => JSON.parse(JSON.stringify(x));
/** Món ăn công đầu của một bên: sát thương cộng Giáp và khoá hồi được; Cháy, Độc thì chia đều cho các món Bào. Không món nào làm gì thì null. Chỉ còn một món thì không phải cất. */
export function starOf(ring, res, side) { if (ring.length < 2) return null; const n = {}; for (const p of res.parts?.[side] || []) n[p.id] = (n[p.id] || 0) + p.dmg; for (const p of res.guard?.[side] || []) n[p.id] = (n[p.id] || 0) + p.arm + p.fix; const W = ring.filter((x) => typeOf(x.id) === 'ben'); for (const x of W) n[x.id] = (n[x.id] || 0) + ((n.burn || 0) + (n.poison || 0)) / W.length; let b = null; for (const x of ring) if ((n[x.id] || 0) > (b ? n[b.id] : 0)) b = x; return b; }
/** Món trong rương lắp vừa một chỗ đang trống. */
export const spares = (run) => run.s.bench.filter((x) => PART[x.id].slot === 'ring' && run.freeAt(x) >= 0);
/** Giải 4: con vừa thua rời sân, con kia của bên đó ra thay. */
function relay(run, res, F) {
  const s = run.s, ph = s.phase, S = (ph.set ||= { me: 0, foe: 0, need: F.need, g: 0, log: [], up: [0, 0], hurt: [0, 0], main: copy(ph.foe) }), won = res.win === 0, i = won ? 0 : 1, o = 1 - i; S.g++; S[won ? 'me' : 'foe']++; S.log.push({ won: won ? 1 : 0, how: res.how, up: [...S.up] });
  const none = !won && !S.up[0] && !subRing(run).length, done = Math.max(S.me, S.foe) >= S.need || none, out = { ok: true, won, how: res.how, set: { me: S.me, foe: S.foe, need: S.need, g: S.g } }; if (done) { ph.foe = S.main; return { win: i, out }; }
  S.up[o] = 1; S.hurt[o] = 0; S.hurt[i] = +(1 - Math.max(0.05, (won ? res.mine : res.left) ?? 1)).toFixed(3); ph.foe = S.up[1] ? { ...subFoe(S.main), hurt: S.hurt[1] } : { ...S.main, hurt: S.hurt[1] }; out.next = { side: o, hurt: [...S.hurt] }; out.more = 1; return { more: 1, out };
}
/** Hết một hiệp. Trả null nếu giải này không đấu nhiều hiệp; { more, out } nếu còn đánh tiếp; { win, out } nếu đã phân thắng bại. */
export function round(run, res) {
  const s = run.s, F = formOf(s.lg), ph = s.phase; if (!F?.need) return null; if (F.id === 'dubi') return relay(run, res, F); const S = (ph.set ||= { me: 0, foe: 0, need: F.need, g: 0, log: [], ring: copy(s.ring), bench: copy(s.bench), foeRing: copy(ph.foe.ring) }), won = res.win === 0, i = won ? 0 : 1, L = { won: won ? 1 : 0, how: res.how }; S.g++; S[won ? 'me' : 'foe']++; S.log.push(L); const done = Math.max(S.me, S.foe) >= S.need;
  if (!done) { const x = starOf(won ? s.ring : ph.foe.ring, res, i); if (x) { L.cut = { side: i, id: x.id, tier: x.tier, at: x.at }; if (won) s.ring = s.ring.filter((y) => y !== x); else ph.foe.ring = ph.foe.ring.filter((y) => y !== x); } }
  const out = { ok: true, won, how: res.how, ...(L.cut && { cut: L.cut }), set: { me: S.me, foe: S.foe, need: S.need, g: S.g } };
  if (done) { s.ring = S.ring; s.bench = S.bench; ph.foe.ring = S.foeRing; return { win: S.me > S.foe ? 0 : 1, out }; }
  if (L.cut && won) { const opts = spares(run); if (opts.length) s.phase = { kind: 'mod', foe: ph.foe, fight: ph, cut: L.cut, opts }; }
  out.more = 1; return { more: 1, out };
}
/** Pha 'mod' (giải 3, vừa cất món): lắp món thứ i trong rương vào chỗ trống, ở cung `at` nếu vừa. i = -1: để trống. Rồi vào hiệp sau. */
export function doMod(run, i, at) {
  const s = run.s, ph = s.phase; if (ph.kind !== 'mod') return { ok: false }; if (i < 0) { s.phase = ph.fight; return { ok: true }; } const it = s.bench.find((x) => x.uid === ph.opts[i]?.uid); if (!it) return { ok: false };
  const a = at != null && run.canPlace(it, at) ? at : run.freeAt(it); if (a < 0) return { ok: false }; s.bench = s.bench.filter((x) => x !== it); s.ring.push({ ...it, at: a }); s.phase = ph.fight; return { ok: true, it, at: a };
}
