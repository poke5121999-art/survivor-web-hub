// Luật riêng của giải 3 và 4: một lần đấu gồm nhiều hiệp với cùng một địch, mỗi giải thêm đúng một luật. Chỉ là luật; màn hình tự kể.
//   Giải 3, thắng 2 hiệp: THẮNG THÌ CẤT MÓN HAY NHẤT. Bên vừa thắng một hiệp phải tháo món ăn công đầu của mình tới hết lần đấu. Bàn sống nhờ một món thì khó đi tới cùng, món để dành trong rương có việc.
//   Giải 4: CON DỰ BỊ. Mỗi bên hai con quay: con chính, và con dự bị tự xếp từ món trong rương (địch thì có đàn em). Con nào thua thì con kia ra thay; con thắng ở lại sân, giữ nguyên vết thương. Hết cả hai con mới là thua. Mỗi món mua về phải quyết: cho con chính hay cho con dự bị.
// Hai luật trong LADDER.md (thua được độ sau, tính điểm theo cách thắng) và mấy luật khác (thắng bằng hai kiểu, gọi trước kiểu thắng, hạn giờ, trời mưa nắng, vết thương mang sang trận sau) đã đo bằng tools/forms.mjs: hầu như không đổi món nào đáng chọn, nên thay.
// Tắt sẵn (`on: 0`) cho tới khi có màn hình.
import { PART } from '../data/parts.js'; import { receipt } from '../data/value.js'; import { sucOf } from './suc.js'; import { lockAt } from '../sim/match.js';
export const FORMS = { 3: { on: 0, id: 'cat', need: 2, foe: [38, 47, 57, 55, 80, 100, 110, 122] }, 4: { on: 0, id: 'dubi', need: 2, foe: [46, 64, 88, 108, 136, 178, 202, 256, 250] } }; // foe: mức SỨC từng trận khi bật luật (nhiều hiệp thì bên mạnh hơn thắng chắc hơn)
export const formOf = (lg) => (FORMS[lg]?.on ? FORMS[lg] : null);
/** Luật của lần đấu này: Hành Trình tự nói (run.form), các giải thì theo số giải. */
const formFor = (run) => ('form' in run ? run.form : formOf(run.s.lg));
/** Đàn em của địch: bàn của nó bỏ món mạnh nhất, khoá mỏng hơn một chút. Tính từ bàn nó nên không cần lưu. */
export function subFoe(foe) { const l = [...foe.ring].sort((a, b) => sucOf(a) - sucOf(b)).slice(0, Math.max(1, foe.ring.length - 1)); return { ...foe, rival: undefined, core: 'thep', lock: Math.round((foe.lock || lockAt(foe.level)) * 0.9), ring: l, training: [], sub: 1, hurt: 0 }; }
/** Trải một vòng khác lên run để hỏi canPlace, freeAt rồi trả vòng thật lại. */
const lay = (run, ring, f) => { const s = run.s, keep = s.ring; s.ring = ring; try { return f(ring); } finally { s.ring = keep; } };
/** Vòng của con dự bị (bản sao, giữ uid). Người chơi đã xếp tay thì đúng như s.sub = [{ uid, at }]; chưa (và mọi bản lưu cũ, mọi bot) thì tự lắp món trong rương, mạnh trước, còn chỗ thì lắp tiếp. Món vẫn nằm trong s.bench, nên ghép, bán, đếm chỗ rương như cũ. */
export function subRing(run) {
  const s = run.s, l = s.bench.filter((x) => PART[x.id].slot === 'ring'), pick = s.sub ? s.sub.map((c) => [l.find((x) => x.uid === c.uid), c.at]).filter(([x]) => x) : l.sort((a, b) => sucOf(b) - sucOf(a)).map((x) => [x]);
  return lay(run, [], (r) => { for (const [x, want] of pick) { const at = want == null || !run.canPlace(x, want) ? run.freeAt(x) : want; if (at >= 0) r.push({ ...x, at }); } return r; });
}
/** Cả hai con cùng rương, để vẽ: { main, sub, bench }. Món ở main và sub có `at`; bench là món vòng không ở con nào. */
export const sides = (run) => { const sub = subRing(run); return { main: run.s.ring, sub, bench: run.s.bench.filter((x) => PART[x.id].slot === 'ring' && !sub.some((y) => y.uid === x.uid)) }; };
/** Một món vòng đang ở đâu: { side: 'main' | 'sub' | 'bench', at }; không thấy thì null. */
export function sideOf(run, uid) { for (const [side, l] of Object.entries(sides(run))) { const x = l.find((y) => y.uid === uid); if (x) return { side, at: side === 'bench' ? null : x.at }; } return null; }
/** Dời một món sang con chính, con dự bị hay rương; không ghi `at` thì vào lỗ trống đầu tiên. Lỗ đang có món thì đổi chỗ: món kia về đúng nơi món này vừa rời, không vừa thì sang lỗ trống cùng con, hết lỗ thì xuống rương. Không được thì không đổi gì.
 *  Trả { ok, side, at, out: [{ uid, side, at }] } hoặc { ok: false, why: 'off' (giải này không có con dự bị) | 'gone' | 'busy' (đang giữa một lần đấu) | 'full' | 'bag' }. */
export function place(run, uid, side, at) {
  const s = run.s, it = [...s.ring, ...s.bench].find((x) => x.uid === uid), from = it && sideOf(run, uid); if (formFor(run)?.id !== 'dubi') return { ok: false, why: 'off' }; if (!from) return { ok: false, why: 'gone' }; if (s.phase.set) return { ok: false, why: 'busy' };
  const of = (x) => [...s.ring, ...s.bench].find((y) => y.uid === x.uid), C = (l) => l.filter((x) => x.uid !== uid).map((x) => ({ it: of(x), at: x.at })), S = sides(run), R = { main: C(S.main), sub: C(S.sub) }, on = (k, f) => lay(run, R[k].map((c) => ({ id: c.it.id, at: c.at })), f), cells = (x, a) => Array.from({ length: PART[x.id].size }, (_, i) => (a + i) % 6); let out = [];
  if (R[side]) {
    if (at == null) at = side === from.side ? from.at : on(side, () => run.freeAt(it)); if (at < 0 || !lay(run, [], () => run.canPlace(it, at))) return { ok: false, why: 'full' };
    const mine = cells(it, at); out = R[side].filter((c) => cells(c.it, c.at).some((q) => mine.includes(q))).sort((a, b) => PART[b.it.id].size - PART[a.it.id].size); R[side] = R[side].filter((c) => !out.includes(c)); R[side].push({ it, at });
    for (const c of out) { c.side = 'bench'; c.at = null; for (const [k, a] of [[from.side, from.at], [side, null]]) if (R[k]) { const q = on(k, () => (a != null && run.canPlace(c.it, a) ? a : run.freeAt(c.it))); if (q >= 0) { c.side = k; c.at = q; R[k].push(c); break; } } }
  } else at = null;
  const main = R.main.map((c) => c.it), sub = R.sub.map((c) => c.it), rest = [...s.bench, ...s.ring].filter((x) => !main.includes(x) && !sub.includes(x)), bench = [...sub, ...rest]; if (bench.length > run.bag && bench.length > s.bench.length) return { ok: false, why: 'bag' };
  for (const x of bench) delete x.at; for (const c of R.main) c.it.at = c.at; s.ring = main; s.bench = bench; /* món dự bị đứng đầu rương: món mua trùng nhập vào nó, không ngược lại */ if (s.sub || side !== 'main' || from.side === 'sub' || out.some((c) => c.side === 'bench')) s.sub = R.sub.map((c) => ({ uid: c.it.uid, at: c.at })); return { ok: true, side, at, out: out.map((c) => ({ uid: c.it.uid, side: c.side, at: c.at })) };
}
/** Bàn đang ra sân của mình: con dự bị thì mượn vòng từ rương. build() dựng bàn từ s.ring. */
export function fielded(run, build) { const S = run.s.phase?.set; if (!S?.up) return build(); const s = run.s, keep = s.ring; if (S.up[0]) s.ring = subRing(run); try { return { ...build(), hurt: S.hurt[0], ...(S.up[0] && { sub: 1 }) }; } finally { s.ring = keep; } }
const copy = (x) => JSON.parse(JSON.stringify(x));
/** Món ăn công đầu của một bên: đúng dòng cao nhất trên phiếu sau trận (data/value.js, receipt), nên bàn và phiếu không bao giờ nói khác nhau. Không món nào làm gì thì null. Chỉ còn một món thì không phải cất. */
export function starOf(ring, res, side, lg = 3) { if (ring.length < 2) return null; let b = -1, n = 0; receipt(ring, res, side, lg).forEach((x, i) => { if (x.n > n) { n = x.n; b = i; } }); return ring[b] || null; }
/** Món trong rương lắp vừa một chỗ đang trống. */
export const spares = (run) => run.s.bench.filter((x) => PART[x.id].slot === 'ring' && run.freeAt(x) >= 0);
/** Giải 4: con vừa thua rời sân, con kia của bên đó ra thay. */
function relay(run, res, F) {
  const s = run.s, ph = s.phase, S = (ph.set ||= { me: 0, foe: 0, need: F.need, g: 0, log: [], up: [0, 0], hurt: [0, 0], main: copy(ph.foe) }), won = res.win === 0, i = won ? 0 : 1, o = 1 - i; S.g++; S[won ? 'me' : 'foe']++; S.log.push({ won: won ? 1 : 0, how: res.how, up: [...S.up] });
  const none = !won && !S.up[0] && !subRing(run).length, done = Math.max(S.me, S.foe) >= S.need || none, out = { ok: true, won, how: res.how, set: { me: S.me, foe: S.foe, need: S.need, g: S.g } }; if (done) { ph.foe = S.main; return { win: i, out }; }
  S.up[o] = 1; S.hurt[o] = 0; S.hurt[i] = +(1 - Math.max(0.05, (won ? res.mine : res.left) ?? 1)).toFixed(3); ph.foe = S.up[1] ? { ...(S.main.second ? { ...copy(S.main.second), sub: 1 } : subFoe(S.main)), hurt: S.hurt[1] } : { ...S.main, hurt: S.hurt[1] }; out.next = { side: o, hurt: [...S.hurt] }; out.more = 1; return { more: 1, out };
}
/** Hết một hiệp. Trả null nếu giải này không đấu nhiều hiệp; { more, out } nếu còn đánh tiếp; { win, out } nếu đã phân thắng bại. */
export function round(run, res) {
  const s = run.s, F = formFor(run), ph = s.phase; if (!F?.need) return null; if (F.id === 'dubi') return relay(run, res, F); const S = (ph.set ||= { me: 0, foe: 0, need: F.need, g: 0, log: [], ring: copy(s.ring), bench: copy(s.bench), foeRing: copy(ph.foe.ring) }), won = res.win === 0, i = won ? 0 : 1, L = { won: won ? 1 : 0, how: res.how }; S.g++; S[won ? 'me' : 'foe']++; S.log.push(L); const done = Math.max(S.me, S.foe) >= S.need;
  if (!done) { const x = starOf(won ? s.ring : ph.foe.ring, res, i, s.lg); if (x) { L.cut = { side: i, id: x.id, tier: x.tier, at: x.at }; if (won) s.ring = s.ring.filter((y) => y !== x); else ph.foe.ring = ph.foe.ring.filter((y) => y !== x); } }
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
