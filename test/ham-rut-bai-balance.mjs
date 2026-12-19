// node test/ham-rut-bai-balance.mjs [cấp anh hùng] — bot chơi 12 ván headless để xem độ khó (không cần trình duyệt).
import { Sim } from '../games/ham-rut-bai/js/sim.js';
import { Meta } from '../games/ham-rut-bai/js/meta.js';
import { playRun } from '../games/ham-rut-bai/js/bot.js';
const mem = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; } };
const lvl = +process.argv[2] || 1;
const res = [];
for (let s = 1; s <= 12; s++) {
  const meta = new Meta(mem); meta.d.xp = lvl > 1 ? [...Array(lvl - 1).keys()].reduce((a, i) => a + Math.round(30 * Math.pow(i + 1, 1.45)), 0) : 0;
  const sim = new Sim({ seed: s * 1013, base: meta.stats() });
  const r = playRun(sim, {}); res.push(r);
  console.log(s, r.phase, 'depth', r.depth, 'kills', r.kills, 'gold', r.gold, 'sec', r.seconds, 'hits', r.hits, JSON.stringify(r.skills));
}
console.log('win', res.filter(r => r.phase === 'victory').length, 'avg depth', (res.reduce((a, r) => a + r.depth, 0) / res.length).toFixed(1));
