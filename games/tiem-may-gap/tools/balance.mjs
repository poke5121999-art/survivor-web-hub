// node tools/balance.mjs [phút=60] — mô phỏng 60 phút người chơi "tối ưu" và "để yên", in thời điểm mở từng ô và thu nhập mỗi phút.
import { createSim, DT } from '../js/sim.js';
import { PADS } from '../js/data.js';

import { makeBot } from './bot.mjs';

export function run(mode, minutes = 60, seed = 1, hook) {
  const sim = createSim({ seed });
  sim.setDay('d1');
  const bot = makeBot(sim, mode);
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
  const minutes = +process.argv[2] || 60;
  const fmt = t => t == null ? '   —  ' : (t / 60).toFixed(1).padStart(5) + 'p';
  const R = { optimal: run('optimal', minutes), idle: run('idle', minutes) };
  console.log('Ô        giá       tối ưu   để yên');
  for (const p of PADS) console.log(p.id.padEnd(5), String(p.cost).padStart(8), fmt(R.optimal.done[p.id]).padStart(10), fmt(R.idle.done[p.id]).padStart(8), ' ', p.kind, p.type || p.role || p.deco || '');
  for (const m of ['optimal', 'idle']) {
    const r = R[m]; console.log(`\n${m}: thu nhập/phút (mỗi 5 phút): ` + r.perMin.filter((_, i) => i % 5 === 4).map(v => Math.round(v)).join(', '));
    const S = r.sim.S; console.log(`  tiền cuối ${Math.round(S.cash)}, tổng kiếm ${Math.round(S.earned)}, lượt chơi ${S.stats.plays}, khách ${S.stats.customers}, mất khách ${S.stats.lost}, quà gắp ${S.stats.caught}`);
  }
}
