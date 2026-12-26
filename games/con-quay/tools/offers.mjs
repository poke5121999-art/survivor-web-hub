// Một bộ món mời có thật là lựa chọn không: thử từng món trên đúng bàn đang có, đánh trận sắp tới bằng cùng loạt hạt, so tỉ lệ thắng.
//   node tools/offers.mjs <giải> [số lượt=20] [số trận mỗi món=80] [phần 0..3]     SHOW=1 in từng bộ     PART chia hạt cho bốn tiến trình
// Trang cũng gọi được: measure(run, K) trả [{ id, how, p }] theo thứ tự món mời; run không bị đổi.
import { Run } from '../js/run/run.js'; import { LRun } from '../js/run/lrun.js'; import { LEAGUES } from '../js/run/league.js'; import { fight, seedOf } from '../js/run/odds.js'; import { typeOf } from '../js/data/types.js';
const clone = (r) => Run.leagueWrap(JSON.parse(JSON.stringify(r.s))), offers = (r) => (r.s.phase.kind === 'parts' ? r.s.phase.opts : r.s.phase.kind === 'shop' ? r.s.phase.stock.filter((x) => !x.sold).map((x) => x.it) : []);
/** Lắp món thứ i vào bản sao rồi vào thẳng trận kế. Không lắp được (đầy, hết vàng) thì trả null. */
export function take(r, i) { const q = clone(r), ph = q.s.phase, shop = ph.kind === 'shop'; if (shop) q.s.gold = 99; const x = shop ? q.buy(ph.stock.indexOf(ph.stock.filter((y) => !y.sold)[i])) : q.pick(i); if (!x.ok) return null; if (shop) q.leave(); return q.s.phase.kind === 'fight' ? { q, how: x.merged ? 'ghép' : 'mới' } : null; }
export function measure(r, K = 80) {
  const fear = LRun.fear(r.nextFoe), base = (r.s.seed ^ (r.s.n * 977 + r.s.lost * 31)) >>> 0;
  return offers(r).map((it, i) => { const t = take(r, i); if (!t) return null; const me = t.q.spec(), foe = t.q.s.phase.foe; let w = 0; for (let k = 0; k < K; k++) if (fight(me, foe, seedOf(base, 5000 + k))) w++; return { id: it.id, how: t.how, fear: typeOf(it.id) === fear, p: w / K }; }).filter(Boolean);
}
if (process.argv[1]?.endsWith('offers.mjs')) {
  const EYE = +(process.env.EYE ?? 40); if (EYE) LRun.eye = (me, foe, base) => { let w = 0; for (let k = 0; k < EYE; k++) if (fight(me, foe, seedOf(base, 9000 + k))) w++; return (w + 0.5) / (EYE + 1); }; // EYE=0: đo cách bày cũ
  const [, , LG = '1', N = '20', K = '80', P = '0'] = process.argv, lg = +LG, T = {}; let sets = 0; const t0 = Date.now(); let z = +P * 7717 + 5; const R = (n) => Math.floor((z = (z * 9301 + 49297) % 233280) / 233280 * n);
  for (let i = 0; i < +N; i++) { const r = Run.create(LEAGUES[lg].beasts.at(-1), ((i + +P * 1000) * 7919 + 13) >>> 0, lg); let g = 0;
    while (r.s.phase.kind !== 'over' && g++ < 60) { const ph = r.s.phase; if (ph.kind === 'fight') { r.finish({ win: fight(r.spec(), ph.foe, r.fightSeed()) ? 0 : 1, how: 'burst', total: [1, 1], parts: [[], []], guard: [[], []], time: 9 }); continue; }
      const n = r.s.n + (ph.kind === 'parts' && !ph.mercy ? 2 : 1), m = measure(r, +K); if (m.length > 1) { const l = m.map((x) => x.p), b = Math.max(...l), c = (T[n] ||= { n: 0, k: 0, two: 0, ans: 0, low: 0, gap: 0, best: 0 }); sets++; c.n++; c.k += m.length; if (l.filter((p) => p >= b - 0.12).length > 1) c.two++; if (m.find((x) => x.p === b).fear) c.ans++; if (Math.min(...l) >= 0.3) c.low++; c.gap += b - Math.min(...l); c.best += b; if (process.env.SHOW) console.log('trận', n, m.map((x) => `${x.id}${x.fear ? '*' : ''} ${x.how} ${Math.round(x.p * 100)}`).join(' | ')); }
      if (ph.kind === 'parts') { if (!r.pick(R(ph.opts.length)).ok && !ph.opts.some((_, j) => r.pick(j).ok)) break; } else { for (let k = 0; k < 3; k++) r.buy(R(ph.stock.length)); r.leave(); } } }
  const pc = (a, n) => String(Math.round(a / n * 100)).padStart(4) + '%'; console.log('trận   bộ  món  hai món sát nhau  món khắc là nhất  món tệ nhất từ 30%  món nhất  chênh nhất tệ'); for (const n in T) { const c = T[n]; console.log(n.padEnd(5), String(c.n).padStart(3), (c.k / c.n).toFixed(1).padStart(4), pc(c.two, c.n).padStart(12), pc(c.ans, c.n).padStart(17), pc(c.low, c.n).padStart(17), pc(c.best, c.n).padStart(15), pc(c.gap, c.n).padStart(10)); } console.log(`${sets} bộ, ${((Date.now() - t0) / sets).toFixed(0)} ms mỗi bộ`);
}
