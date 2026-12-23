// node tools/diag.mjs — thời gian quay một mình theo mũi, thời điểm và lý do văng sân.
import { Match } from '../js/sim/match.js'; import { deck } from './balance.mjs'; import { BEAST_IDS } from '../js/data/beasts.js';
for (const tip of ['mui-goc','mui-phang','mui-kim','mui-bi','mui-cao-su','mui-banh-rang','mui-bang']) {
  const a = { ...deck('early','chu-tuoc'), ring: [], tip: { id: tip, tier: 0 } }, m = new Match(a, a, 3), t = m.t[0], o = m.t[1];
  let n = 0, v = 0; while (t.state === 'spin' && m.n < 120*90) { o.ghost = 1; o.energy = t.energy = 0; o.state = 'spin'; o.spin = 90; m.step(); if (m.time < 8) { n++; v += Math.hypot(t.vx, t.vy); } m.over = false; }
  console.log(tip.padEnd(14), 'một mình', m.time.toFixed(1), 'giây; tốc độ tb', (v/n).toFixed(2));
}
const why = {}, last = {}; let early = 0, tot = 0;
for (const s of ['early','mid','late']) for (const a of BEAST_IDS) for (const b of BEAST_IDS) for (let i = 0; i < 6; i++) {
  const m = new Match(deck(s,a), deck(s,b), i*77+5); let ev = [];
  while (!m.over) { m.step(); for (const e of m.events) if (['push','clash','lift','ult','wall','dash'].includes(e.k)) ev.push([e.k, e.time, e.v?.toFixed?.(1)]); m.events.length = 0; }
  tot++; if (m.result.time < 8) { early++; const l = m.t[1-m.result.win]; const k = s+' '+m.result.how+' z='+(l.z>0.16?'bay':'sàn')+' trước đó: '+ev.slice(-2).map(e=>e[0]).join('>'); why[k]=(why[k]||0)+1; }
}
console.log('kết thúc trước 8 giây:', early, '/', tot); console.log(Object.entries(why).sort((x,y)=>y[1]-x[1]).slice(0,14).map(e=>e[1]+'  '+e[0]).join('\n'));
