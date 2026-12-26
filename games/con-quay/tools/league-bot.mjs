// Người bấm bừa chơi giải 2: mua thứ mua nổi, hết lỗ thì bán món yếu, rồi đánh. node tools/league-bot.mjs [số lượt=60]
import { Run } from '../js/run/run.js'; import '../js/run/lrun.js'; import { Match } from '../js/sim/match.js'; import { duel } from './hand.mjs'; import { sucTop } from '../js/run/suc.js'; import { BEASTS } from '../js/data/beasts.js';
const N = +process.argv[2] || 60, T = Array.from({ length: 7 }, () => ({ n: 0, w: 0, t: 0, lk: 0, me: 0, foe: 0, big: 0, X: [] })), wins = {}; let champ = 0;
for (let i = 0; i < N; i++) {
  const r = Run.create('thanh-long', i * 7919 + 5, 2); let g = 0; while (r.s.phase.kind !== 'over' && g++ < 80) {
    const ph = r.s.phase; if (ph.kind === 'shop') { for (let k = 0; k < 6; k++) { const j = Math.floor(Math.random() * 3), q = r.buy(j); if (q.full && Math.random() < 0.3) { r.sell(r.s.ring[Math.floor(Math.random() * r.s.ring.length)].uid); } } r.leave(); continue; }
    const me = r.spec(), m = duel(me, ph.foe, r.fightSeed(), 'tay'); const a = T[ph.n], A = sucTop(me), B = sucTop(ph.foe); a.n++; a.X.push([A, m.result.win === 0]); a.t += m.time; a.me += A; a.foe += B; if ((A >= B) === (m.result.win === 0)) a.big++; if (m.result.win === 0) { a.w++; a.lk += m.t[0].lock / m.t[0].lockMax; } r.finish(m.result);
  } wins[r.s.wins] = (wins[r.s.wins] || 0) + 1; if (r.s.phase.won) champ++;
}
T.forEach((a, i) => a.n && console.log(`trận ${i + 1}: ${a.n} lần, thắng ${(a.w / a.n * 100).toFixed(0)}%, ${(a.t / a.n).toFixed(1)}s, khoá còn ${(a.lk / (a.w || 1) * 100).toFixed(0)}%, SỨC ${(a.me / a.n).toFixed(0)} với ${(a.foe / a.n).toFixed(0)}, số lớn hơn thì thắng ${(a.big / a.n * 100).toFixed(0)}%`)); console.log('số trận thắng', JSON.stringify(wins), 'vô địch', (champ / N * 100).toFixed(0) + '%');
// SỨC thật của từng địch, suy từ chính những bàn người chơi hay có: mức mà hai bên ngang nhau, độ dốc 3,8 như bảng SỨC.
console.log('SỨC ngang ngửa', JSON.stringify(T.map(({ X }) => { let b = [1e9, 0]; for (let s = 5; s < 260; s++) { let L = 0; for (const [a, w] of X) { const p = 1 / (1 + (s / a) ** 3.8); L -= Math.log(w ? p : 1 - p); } if (L < b[0]) b = [L, s]; } return b[1]; })));
