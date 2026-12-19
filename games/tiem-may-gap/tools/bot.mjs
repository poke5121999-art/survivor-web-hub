import { UPGRADES, WAREHOUSE, ECON } from '../js/data.js';
// Bot chơi dùng chung cho tools/balance.mjs và test/tiem-may-gap-sim.js (chạy được cả trong trình duyệt).
// Chế độ:
//   optimal : người hoàn hảo, bấm gắp lệch ±3,5 cm, mua nâng cấp tối ưu (trần trên của nhịp chơi)
//   human   : "người thật" — đi theo mũi tên dẫn đường (sim.objective), bấm gắp với sai số thời gian Gauss σ=250 ms (hiệu chỉnh cho khớp 3,4% cực hiếm của thẩm định T3 dưới luật gắp cũ), mở tờ Nâng cấp mỗi ~80 giây mua tối đa 2 món rẻ nhất
//   idle    : người để yên, chỉ vào lại mỗi 5 phút
export const HUMAN_TIMING_SD = 0.25;    // giây. Hiệu chỉnh bằng tools/calibrate-human.mjs: với luật gắp cũ (món gần nhất) ra ~55% trúng và 3,4% cực hiếm mỗi lượt thả như thẩm định T3 (σ=55 ms của người nhắm kỹ chỉ lệch ~17 cm)
export function makeBot(sim, mode, opt = {}) {
  const S = sim.S, C = sim.claw;
  let wait = 0, upT = 0;
  const sdPerfect = 0.035;            // sai số bấm của bot hoàn hảo (m)
  const sdTime = opt.timingSd ?? HUMAN_TIMING_SD;
  let tapPlan = null;
  let rr = opt.seed ?? 12345;
  const rn = () => { rr = (rr * 1664525 + 1013904223) >>> 0; return rr / 4294967296; };
  const gauss = () => { let u = 0; while (u < 1e-9) u = rn(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rn()); };
  const go = (x, z) => sim.moveTo(x, z);
  // tốc độ móc (m/s) tại vị trí v trên đường quét biên độ A chu kỳ T
  const speedAt = (v, A, T) => A * 2 * Math.PI / T * Math.sqrt(Math.max(0, 1 - Math.min(1, (v / A) ** 2)));
  const human = mode === 'human';
  const pickTarget = () => {
    const cand = C.pit.slice();
    if (mode === 'optimal') return cand.sort((a, b) => (b.tier - a.tier) || (Math.abs(a.x) - Math.abs(b.x)))[0];
    if (human) { const top = Math.max(...cand.map(o => o.tier)); const l = cand.filter(o => o.tier === top); return l[Math.floor(rn() * l.length)]; }
    return cand[Math.floor(rn() * Math.min(5, cand.length))];
  };
  const buyAll = (lim) => {
    // mua nâng cấp rẻ khi chi phí < lim × giá ô tiếp theo
    const pads = sim.visiblePads().sort((a, b) => a.cost - b.cost); const np = pads[0];
    for (const k of Object.keys(UPGRADES)) { const c = sim.upgradeCost(k); if (c != null && S.cash >= c && (!np || c < np.cost * 0.5)) sim.buyUpgrade(k); }
    for (const w of S.workers) { const c = sim.workerCost(w); if (c != null && S.cash >= c && (!np || c < np.cost * 0.4)) sim.upgradeWorker(w); }
  };
  const humanShop = () => {
    // người thật mở tờ Nâng cấp mỗi ~80 giây, mua tối đa 2 món rẻ nhất mua nổi nhưng chừa tiền cho ô đang chờ nếu ô gần đủ
    const opts = [];
    for (const k of Object.keys(UPGRADES)) { const c = sim.upgradeCost(k); if (c != null) opts.push({ c, f: () => sim.buyUpgrade(k) }); }
    for (const w of S.workers) { const c = sim.workerCost(w); if (c != null) opts.push({ c, f: () => sim.upgradeWorker(w) }); }
    opts.sort((a, b) => a.c - b.c);
    const np = sim.visiblePads().sort((a, b) => a.cost - b.cost)[0];
    let n = 0;
    for (const o of opts) { if (n >= 2) break; if (S.cash >= o.c && (!np || o.c < np.cost * 0.6)) { if (o.f()) n++; } }
  };
  return {
    act(dt) {
      S.p.dx = 0; S.p.dz = 0;
      wait -= dt; upT -= dt;
      const pads = sim.visiblePads().sort((a, b) => a.cost - b.cost);
      const np = pads[0];
      if (mode === 'optimal') buyAll();
      else if (human && upT <= 0) { upT = 80; humanShop(); }
      const o = sim.objective();
      if (C.phase !== 'off') {
        // đang gắp: nhắm quà bậc cao nhất
        if (!tapPlan) {
          const pick = pickTarget();
          if (human) {
            const cl = (v, A) => Math.max(-A * 0.98, Math.min(A * 0.98, v));
            tapPlan = { x: cl(pick.x + gauss() * sdTime * speedAt(pick.x, sim.PIT.w, ECON.clawPeriodX), sim.PIT.w), z: cl(pick.z + gauss() * sdTime * speedAt(pick.z, sim.PIT.d, ECON.clawPeriodZ), sim.PIT.d) };
          } else {
            const sd = mode === 'optimal' ? sdPerfect : 0.09;
            tapPlan = { x: pick.x + (rn() * 2 - 1) * sd, z: pick.z + (rn() * 2 - 1) * sd };
          }
        }
        if (C.phase === 'sweepX' && Math.abs(C.x - tapPlan.x) < 0.07) { sim.clawTap(); }
        else if (C.phase === 'sweepZ' && Math.abs(C.z - tapPlan.z) < 0.05) { sim.clawTap(); tapPlan = null; }
        const full = S.p.carry.length >= sim.bagCap();
        let leave;
        if (human) {
          const hasCash = S.workers.some(w => w.role === 'cashier');
          const piles = S.counterPile + S.machines.reduce((a, m) => a + m.pile, 0);
          const emptyM = S.machines.some(m => m.stock.length === 0);
          leave = full || o.k === 'pad' || (o.k === 'deliver' && (S.p.carry.length >= 2 || emptyM)) || (o.k === 'cash' && !hasCash && np && piles >= np.cost * 0.25) || (o.k === 'tray' && (emptyM || S.tray.length >= 4));
        } else leave = full || (mode !== 'idle' && S.p.carry.length >= 3 && S.machines.some(m => m.stock.length === 0));
        if (leave && C.phase !== 'result') { sim.clawHold = true; C.phase = 'off'; tapPlan = null; }
        else if (!leave) return;
        else return;
      }
      if (mode === 'idle') {   // người để yên: chỉ làm khi mở app mỗi vài phút
        if (wait > 0) return; wait = 0.5;
      }
      if (o.k === 'pad') { const q = np && sim.padPos(np); if (np) go(q.x, q.z); return; }
      if (human) { go(o.x, o.z); return; }
      // nhặt tiền và tiêu tiền ưu tiên
      if (np && S.cash >= np.cost * 0.999 - (S.padPaid[np.id] || 0)) { const q = sim.padPos(np); go(q.x, q.z); return; }
      if (o.k === 'catch') { go(WAREHOUSE.ux, WAREHOUSE.uz); return; }
      go(o.x, o.z);
    },
  };
}
