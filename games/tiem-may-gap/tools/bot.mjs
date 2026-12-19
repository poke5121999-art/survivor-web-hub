import { UPGRADES, WAREHOUSE } from '../js/data.js';
// Bot chơi dùng chung cho tools/balance.mjs và test/tiem-may-gap-sim.js (chạy được cả trong trình duyệt).
export function makeBot(sim, mode) {
  const S = sim.S, C = sim.claw;
  let tgt = null, wait = 0, nextTap = 0;
  const sd = mode === 'optimal' ? 0.035 : 0.09;     // sai số bấm (m)
  let tapPlan = null;
  let rr = 12345;
  const rn = () => { rr = (rr * 1664525 + 1013904223) >>> 0; return rr / 4294967296; };
  const go = (x, z) => sim.moveTo(x, z);
  return {
    act(dt) {
      S.p.dx = 0; S.p.dz = 0;
      wait -= dt;
      // mua nâng cấp rẻ khi chi phí < 40% ô tiếp theo
      const pads = sim.visiblePads().sort((a, b) => a.cost - b.cost);
      const np = pads[0];
      if (mode === 'optimal') {
        for (const k of Object.keys(UPGRADES)) { const c = sim.upgradeCost(k); if (c != null && S.cash >= c && (!np || c < np.cost * 0.5)) sim.buyUpgrade(k); }
        for (const w of S.workers) { const c = sim.workerCost(w); if (c != null && S.cash >= c && (!np || c < np.cost * 0.4)) sim.upgradeWorker(w); }
      }
      // quyết định mục tiêu
      const o = sim.objective();
      if (C.phase !== 'off') {
        // đang gắp: nhắm quà bậc cao nhất gần
        if (!tapPlan) {
          const cand = C.pit.slice().sort((a, b) => (b.tier - a.tier) || (Math.abs(a.x) - Math.abs(b.x)));
          const pick = mode === 'optimal' ? cand[0] : cand[Math.floor(rn() * Math.min(5, cand.length))];
          tapPlan = { x: pick.x + (rn() * 2 - 1) * sd, z: pick.z + (rn() * 2 - 1) * sd };
        }
        if (C.phase === 'sweepX' && Math.abs(C.x - tapPlan.x) < 0.07) { sim.clawTap(); }
        else if (C.phase === 'sweepZ' && Math.abs(C.z - tapPlan.z) < 0.05) { sim.clawTap(); tapPlan = null; }
        // túi đầy hoặc cần đi
        if (S.p.carry.length >= sim.bagCap() || (mode !== 'idle' && S.p.carry.length >= 3 && S.machines.some(m => m.stock.length === 0))) { sim.clawHold = true; C.phase = 'off'; tapPlan = null; }
        else return;
      }
      if (mode === 'idle') {   // người để yên: chỉ làm khi mở app mỗi vài phút
        if (wait > 0) return; wait = 0.5;
      }
      if (o.k === 'pad') { const q = np && sim.padPos(np); if (np) go(q.x, q.z); return; }
      // nhặt tiền và tiêu tiền ưu tiên
      if (np && S.cash >= np.cost * 0.999 - (S.padPaid[np.id] || 0)) { const q = sim.padPos(np); go(q.x, q.z); return; }
      if (o.k === 'catch') { go(WAREHOUSE.ux, WAREHOUSE.uz); return; }
      go(o.x, o.z);
    },
  };
}

