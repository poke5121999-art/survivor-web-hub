// Bot chơi Hầm Rút Bài bằng chính input của người chơi {mx,mz,fire,ax,az}. Dùng trong test headless và trong trình duyệt (HRB.bot).
// Chính sách đơn giản có chủ ý: né lui khỏi quái gần, nhắm quái gần nhất, ưu tiên kỹ năng theo bảng, chọn bài theo máu.
const SKILL_PRIORITY = ['multishot', 'power', 'rapid', 'pierce', 'vitality', 'crit', 'ricochet', 'orbit', 'explosive', 'burn', 'chain', 'frost', 'boots', 'vampire', 'backshot'];

export function botInput(sim, opts = {}) {
  const p = sim.p, out = { mx: 0, mz: 0, fire: false, ax: 0, az: 0 };
  let near = null, nd = 1e9;
  for (const e of sim.enemies) { if (e.spawnT > 0) continue; const d = Math.hypot(e.x - p.x, e.z - p.z) - e.r; if (d < nd) { nd = d; near = e; } }
  if (sim.phase === 'clear' || !near) {
    // gom đồ: tiến về đồng xu gần nhất, không thì về giữa phòng
    let tx = 0, tz = 5;
    if (sim.pickups.length) { const k = sim.pickups[0]; tx = k.x; tz = k.z; }
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d > 0.5) { out.mx = dx / d; out.mz = dz / d; }
    return out;
  }
  // nhắm
  const ax = near.x - p.x, az = near.z - p.z, am = Math.hypot(ax, az) || 1;
  out.ax = ax / am; out.az = az / am; out.fire = true;
  if (opts.aimNoise) { const a = Math.atan2(az, ax) + opts.aimNoise; out.ax = Math.cos(a); out.az = Math.sin(a); }
  // di chuyển: lực đẩy khỏi quái gần + khỏi đạn + khỏi tường + hút về tầm bắn
  let fx = 0, fz = 0;
  for (const e of sim.enemies) {
    const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz) || 1, danger = e.boss ? 6.5 : e.type === 'rogue' ? 5.2 : e.type === 'mage' ? 3 : 4;
    if (d < danger) { const w = (danger - d) / danger * (e.type === 'mage' ? 0.6 : 2.2); fx += dx / d * w; fz += dz / d * w; fx += -dz / d * w * 0.5; fz += dx / d * w * 0.5; }
  }
  if (opts.dodge !== false) for (const b of sim.ebullets) {
    const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || 1;
    if (d < 3.2) { const sp = Math.hypot(b.vx, b.vz); const along = (b.vx * -dx + b.vz * -dz) / (sp * d); if (along > 0.4) { const sx = -b.vz / sp, sz = b.vx / sp; const s = Math.sign(dx * sx + dz * sz) || 1; fx += sx * s * 2.2; fz += sz * s * 2.2; } }
  }
  const mxw = 5 - Math.abs(p.x), mzn = p.z + 8, mzs = 8 - p.z;
  if (mxw < 1.6) fx += Math.sign(-p.x) * (1.6 - mxw) * 1.6;
  if (mzn < 1.8) fz += (1.8 - mzn) * 1.6;
  if (mzs < 1.8) fz -= (1.8 - mzs) * 1.6;
  if (nd > 6.5) { fx += ax / am * 0.6; fz += az / am * 0.6; }
  for (const o of sim.room ? sim.room.obstacles : []) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz); if (d < o.r + 1.4) { fx += dx / d * 1.5; fz += dz / d * 1.5; } }
  const m = Math.hypot(fx, fz);
  if (m > 0.05) { out.mx = fx / m; out.mz = fz / m; }
  return out;
}

export function botChoose(sim, opts = {}) {
  if (sim.phase === 'skillpick') {
    const offers = sim.offers.slice().sort((a, b) => SKILL_PRIORITY.indexOf(a) - SKILL_PRIORITY.indexOf(b));
    sim.chooseSkill(offers[0]); return true;
  }
  if (sim.phase === 'chest') { sim.closeChest(); return true; }
  if (sim.phase === 'shop') {
    const st = sim.shop.stock, hp = sim.p.hp / sim.p.maxHp, want = hp < 0.55 ? ['heal', 'skill', 'chest'] : ['skill', 'heal', 'chest'];
    for (const k of want) { const i = st.findIndex(x => x.kind === k && !x.sold && sim.purse() >= x.cost && !(k === 'heal' && hp > 0.85)); if (i >= 0) { sim.buyShop(i); return true; } }
    sim.leaveShop(); return true;
  }
  if (sim.phase === 'draft') {
    const hp = sim.p.hp / sim.p.maxHp; let best = 0, bs = -1e9;
    sim.draft.forEach((c, i) => {
      let s = 0;
      if (c.reward.kind === 'skill') s += 6 + (c.reward.n > 1 ? 3 : 0);
      if (c.reward.kind === 'heal') s += hp < 0.6 ? 9 : 0;
      if (c.reward.kind === 'chest') s += 3; if (c.reward.kind === 'gold') s += 2;
      if (c.reward.kind === 'shop') s += sim.purse() > 160 ? 7 : 0;
      s -= c.risk * (hp < 0.55 ? 3.5 : opts.brave ? 0.3 : 1.2);
      if (s > bs) { bs = s; best = i; }
    });
    sim.pickCard(best); return true;
  }
  return false;
}

/** Chạy một ván tới hết. Trả về thống kê. */
export function playRun(sim, { maxSec = 2400, revive = 0, brave = false, onPhase } = {}) {
  const dt = 1 / 60; let t = 0, revives = 0, seen = -1;
  const log = [];
  while (t < maxSec) {
    if (botChoose(sim, { brave })) { if (onPhase) { if (sim.phase === 'draft' && seen === sim.run.depth) { /* đã ghi */ } else { if (sim.phase === 'draft') seen = sim.run.depth; onPhase(sim); } } continue; }
    if (sim.phase === 'victory') break;
    if (sim.phase === 'dead') { if (revives < revive) { revives++; sim.revive(); continue; } break; }
    const inp = sim.phase === 'combat' || sim.phase === 'clear' || sim.phase === 'dying' ? botInput(sim) : { mx: 0, mz: 0, fire: false, ax: 0, az: 0 };
    sim.step(dt, inp); t += dt; sim.drain();
    if (onPhase && sim.phase === 'draft' && seen !== sim.run.depth) { seen = sim.run.depth; onPhase(sim); }   // lần rút mở ra ngay trong step (sau thưởng vàng/hồi máu)
  }
  return { phase: sim.phase, depth: sim.run.depth, cleared: sim.run.cleared, kills: sim.run.kills, gold: Math.round(sim.run.gold), xp: Math.round(sim.run.xp), seconds: Math.round(t), hits: sim.run.hitsTaken, skills: { ...sim.skills } };
}

/**
 * "Người chơi khá" cho đo cân bằng (khác bot thần botInput): phản xạ REACT giây mới ra quyết định lại,
 * ngắm lệch ngẫu nhiên ±NOISE độ, và mỗi quyết định chỉ né đạn với xác suất `dodge` (người thật không né hết).
 * Dùng rng riêng để tái lập được. Trả về hàm (sim) => input.
 */
export function makeHuman({ react = 0.16, noise = 11, dodge = 0.6, seed = 1 } = {}) {
  let s = seed >>> 0 || 1; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  let t = -1, out = null;
  return sim => {
    if (out && sim.time - t < react) return out;
    t = sim.time;
    out = botInput(sim, { dodge: rnd() < dodge, aimNoise: (rnd() + rnd() - 1) * noise * Math.PI / 180 });
    return out;
  };
}
