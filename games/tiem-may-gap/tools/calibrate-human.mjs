// node tools/calibrate-human.mjs — so tay bấm của bot "người thật" (σ thời gian 55 ms) với số đo ở thẩm định T3:
// luật gắp CŨ (lấy món gần nhất) cho 3,4% món cực hiếm trong số quà gắp được (3/87), 58% lượt thả trúng (75/130).
// In cùng số đó cho luật cũ và luật mới (gắp đúng món đã nhắm) trên cùng hố gắp khu 1 (không Thợ Gắp).
import { createSim } from '../js/sim.js';
import { ECON } from '../js/data.js';
function drops(rule, seed, secs = 1800, tsd) {
  const sim = createSim({ seed }); sim.setDay('d'); sim.grabRule = rule; sim.dayOverride = 9;
  const S = sim.S, C = sim.claw; let n = 0; const by = [0, 0, 0, 0];
  let rr = 999 + seed; const rn = () => { rr = (rr * 1664525 + 1013904223) >>> 0; return rr / 4294967296; };
  const gauss = () => { let u = 0; while (u < 1e-9) u = rn(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rn()); };
  const speedAt = (v, A, T) => A * 2 * Math.PI / T * Math.sqrt(Math.max(0, 1 - Math.min(1, (v / A) ** 2)));
  sim.listeners.push(e => { if (e.t === 'caught') by[e.tier]++; if (e.t === 'claw_miss') n++; });
  S.p.x = 2.2; S.p.z = 4.65; sim.clawHold = false; let plan = null;
  for (let i = 0; i < secs * 30; i++) {
    S.p.carry.length = 0; S.tray.length = 0;
    if (C.phase !== 'off') {
      if (!plan) { const top = Math.max(...C.pit.map(o => o.tier)); const l = C.pit.filter(o => o.tier === top); const k = l[Math.floor(rn() * l.length)];
        plan = { x: Math.max(-sim.PIT.w * 0.98, Math.min(sim.PIT.w * 0.98, k.x + gauss() * tsd * speedAt(k.x, sim.PIT.w, ECON.clawPeriodX))), z: Math.max(-sim.PIT.d * 0.98, Math.min(sim.PIT.d * 0.98, k.z + gauss() * tsd * speedAt(k.z, sim.PIT.d, ECON.clawPeriodZ))) }; }
      if (C.phase === 'sweepX' && Math.abs(C.x - plan.x) < 0.07) sim.clawTap();
      else if (C.phase === 'sweepZ' && Math.abs(C.z - plan.z) < 0.05) { sim.clawTap(); plan = null; }
    } else { sim.clawHold = false; }
    sim.step(1 / 30); sim.events.length = 0;
  }
  const catches = by.reduce((a, v) => a + v, 0);
  return { catches, misses: n, by };
}
for (const tsd of (process.env.TSD || "0.055,0.25").split(",").map(Number)) for (const rule of ['nearest', 'aimed']) {
  let c = 0, m = 0, r = 0; const by = [0, 0, 0, 0];
  for (let sd = 1; sd <= 4; sd++) { const x = drops(rule, sd, 1800, tsd); c += x.catches; m += x.misses; x.by.forEach((v, i) => by[i] += v); }
  console.log(`σ=${tsd * 1000}ms luật ${rule.padEnd(8)}: ${c + m} lượt thả, trúng ${(c / (c + m) * 100).toFixed(0)}%, theo bậc [${by}], cực hiếm+ ${((by[2] + by[3]) / c * 100).toFixed(1)}% số quà gắp, cực hiếm+ ${((by[2] + by[3]) / (c + m) * 100).toFixed(1)}% số lượt thả`);
}
