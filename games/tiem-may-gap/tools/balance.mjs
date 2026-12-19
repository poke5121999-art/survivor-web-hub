// node tools/balance.mjs [phút=60] [ngày=9] — mô phỏng người chơi "tối ưu" (hoàn hảo), "người thật" (sai số bấm kiểu người, đi theo mũi tên) và "để yên".
// In thời điểm mở từng ô và thu nhập mỗi phút. Ngày=9 tắt khoá theo ngày để đo nhịp kinh tế thuần; ngày=1 cho thấy trần của ngày đầu.
import { createSim, DT } from '../js/sim.js';
import { PADS } from '../js/data.js';

import { makeBot } from './bot.mjs';

export function run(mode, minutes = 60, seed = 1, hook, days = 9) {
  const sim = createSim({ seed });
  sim.setDay('d1'); sim.dayOverride = days;
  const bot = makeBot(sim, mode, { seed: 12345 + seed });
  const S = sim.S;
  const done = {}, perMin = [];
  let lastEarn = 0; const steps = Math.round(minutes * 60 / DT);
  let idleHold = false;
  for (let i = 0; i < steps; i++) {
    if (mode === 'idle') { // người "để yên": chơi 1 phút đầu rồi chỉ vào lại mỗi 5 phút trong 1 phút
      const m = S.t / 60; idleHold = !(m < 1 || (m % 5) < 1);
    }
    if (!idleHold) bot.act(DT); else { S.p.dx = S.p.dz = 0; if (sim.claw.phase !== 'off') { sim.claw.phase = 'off'; sim.clawHold = true; } sim.moveTo(S.p.x, S.p.z); }
    sim.step(DT);
    for (const e of sim.events) if (e.t === 'pad_done') done[e.id] = S.t;
    sim.events.length = 0;
    if (i % Math.round(60 / DT) === 0 && i) { perMin.push(S.earned - lastEarn); lastEarn = S.earned; }
    if (hook) hook(sim, i);
  }
  return { sim, done, perMin };
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('balance.mjs')) {
  const minutes = +process.argv[2] || 60, days = +process.argv[3] || 9;
  const fmt = t => t == null ? '   —  ' : (t / 60).toFixed(1).padStart(5) + 'p';
  const modes = ['optimal', 'human', 'idle'];
  // người thật: trung bình 3 hạt giống (mỗi hạt một cách bấm khác) để không lệ thuộc may rủi một lần chạy
  const SEEDS = [1, 2, 3];
  const R = { optimal: [run('optimal', minutes, 1, null, days)], human: SEEDS.map(sd => run('human', minutes, sd, null, days)), idle: [run('idle', minutes, 1, null, days)] };
  const med = (m, id) => { const v = R[m].map(r => r.done[id]).filter(x => x != null).sort((a, b) => a - b); return v.length * 2 > R[m].length ? v[Math.floor(v.length / 2)] : null; };
  console.log(`Ô        giá     tối ưu   người thật (trung vị ${SEEDS.length} hạt)  để yên   [ngày=${days}]`);
  for (const p of PADS) console.log(p.id.padEnd(5), String(p.cost).padStart(8), fmt(med('optimal', p.id)).padStart(10), fmt(med('human', p.id)).padStart(14), fmt(med('idle', p.id)).padStart(14), ' ', p.kind, p.type || p.role || p.deco || '', p.minDay ? `(từ ngày ${p.minDay})` : '');
  for (const m of modes) {
    const r = R[m][0]; console.log(`\n${m}: thu nhập/phút (mỗi 5 phút): ` + r.perMin.filter((_, i) => i % 5 === 4).map(v => Math.round(v)).join(', '));
    const S = r.sim.S; console.log(`  tiền cuối ${Math.round(S.cash)}, tổng kiếm ${Math.round(S.earned)}, lượt chơi ${S.stats.plays}, khách ${S.stats.customers}, mất khách ${S.stats.lost}, quà gắp ${S.stats.caught}, gắp tay theo bậc ${JSON.stringify(S.stats.handTier || [0, 0, 0, 0])}`);
  }
}
