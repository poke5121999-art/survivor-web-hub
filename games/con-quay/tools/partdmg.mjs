// node tools/partdmg.mjs — sát thương trung bình mỗi part mỗi trận trong bộ mẫu, so với khoá đối thủ.
import { Match } from '../js/sim/match.js'; import { deck } from './balance.mjs'; import { BEAST_IDS } from '../js/data/beasts.js';
for (const s of ['early','mid','late']) for (const a of BEAST_IDS) {
  const sum = {}; let n = 0, lock = 0, T = 0;
  for (const b of BEAST_IDS) if (b !== a) for (let i = 0; i < 12; i++) { const m = new Match(deck(s,a), deck(s,b), i*13+3); while(!m.over){m.step();m.events.length=0;} n++; T += m.time; lock += m.t[1].lockMax; let k = 0; for (const p of m.t[0].parts) { sum[p.id] = (sum[p.id]||0) + p.dmg; k += p.dmg; } sum.khac = (sum.khac||0) + m.t[0].dealt - k; }
  console.log(s.padEnd(6), a.padEnd(11), 'khoá địch', Math.round(lock/n), (T/n).toFixed(0)+'s |', Object.entries(sum).filter(e=>e[1]>0).sort((x,y)=>y[1]-x[1]).map(([k,v])=>k+' '+Math.round(v/n)).join(', '));
}
