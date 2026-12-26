// node tools/ready.mjs [số trận=200] : đấu các bàn bóng cuối lượt (dàn dày nhất) có người chơi, qua đúng bộ lọc của màn trận, rồi đếm
//  - thanh Nộ đầy mấy lần, màn trận nhận được mấy tín hiệu `ready` (nút THẢ! hiện) và mấy tín hiệu căng dây
//  - chiêu cuối ra mấy lần, mấy lần không có cú đáp (ulthit cuối), lâu nhất con quay lơ lửng bao lâu
import { GHOSTS } from '../js/data/ghosts.js'; import { PRO } from '../js/data/pro.js'; import { Match, KEEP, CROWD, HAND } from '../js/sim/match.js'; import { BEAST_IDS } from '../js/data/beasts.js';
const N = +process.argv[2] || 200, pool = [...PRO.map((p) => p.spec), ...GHOSTS.slice(-4).flat()], R = { fill: 0, ready: 0, cord: 0, lost: 0, ult: 0, noland: 0, sky: 0, full: 0 };
for (let i = 0; i < N; i++) {
  const a = { ...structuredClone(pool[(i * 7) % pool.length]), name: 'a', hand: 1, core: BEAST_IDS[i % 5] }, b = { ...structuredClone(pool[(i * 13 + 5) % pool.length]), name: 'b' }, m = new Match(a, b, i * 101 + 3); m.cord(); let frN = -1, frC = 0, up = [0, 0], open = [], was = null, qmax = 0;
  while (!m.over && m.time < 120) {
    m.step(); qmax = Math.max(qmax, m.q.length); const evs = m.events.splice(0), T = m.t[0]; if (T.rdy != null && was == null) R.fill++; was = T.rdy;
    for (const e of evs) { const fr = m.n >> 1; if (frN !== fr) { frN = fr; frC = 0; } const seen = !(++frC > CROWD && !KEEP.test(e.k)); if (e.k === 'ready' && e.side === 0) { if (seen) R.ready++; else R.lost++; } if (e.k === 'cord' && seen) R.cord++; if (e.k === 'ult') { R.ult++; open.push([e.side, m.time, m.t[e.side].spec.core]); } if ((e.k === 'ulthit' || e.k === 'clonehit') && e.last) { const k = open.findIndex((x) => x[0] === e.side); if (k >= 0) open.splice(k, 1); } }
    if (T.rdy != null && i % 2 && m.ringAt(m.n) > 0.95) m.release(m.n); for (const t of m.t) { up[t.side] = t.sky ? up[t.side] + 1 / 120 : 0; R.sky = Math.max(R.sky, up[t.side]); }
  }
  for (const x of open) if (m.time - x[1] > 7) { R.noland++; console.log("không đáp:", x[2], x[1].toFixed(1), "s, trận dài", m.time.toFixed(1)); } R.full += qmax > 300;
}
console.log(`${N} trận, ${R.full} trận hàng chờ từng quá 300: Nộ đầy ${R.fill} lần, nút hiện ${R.ready}, bị bỏ ${R.lost}, căng dây ${R.cord}/${N}; chiêu cuối ${R.ult}, không có cú đáp ${R.noland}, lơ lửng lâu nhất ${R.sky.toFixed(2)} s`); process.exit(R.lost || R.fill !== R.ready || R.noland || R.cord !== N ? 1 : 0);
